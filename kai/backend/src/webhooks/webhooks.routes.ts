import { TRIAL_DAYS } from '../config/defaults.js';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { env, isProduction } from '../config/env.js';
import { parse } from '../lib/http.js';
import { logError } from '../audit/audit.service.js';
import { verifyMetaSignature } from '../integrations/meta/graph.js';
import { handleMetaWebhook } from './meta.webhook.js';
import { handleCalendlyEvent, verifyCalendlyRequest } from './calendly.webhook.js';
import { businessByPublicKey, ExternalLeadSchema, ingestFromForm, publicFormQuotaExceeded, verifyLeadWebhookAuth } from './leads.webhook.js';
import { listPublicPlans } from '../plans/plans.service.js';
import { businessIdForMetaAccounts } from '../integrations/connections.service.js';
import { AttemptLimiter } from '../lib/throttle.js';

/** Identificadores de cuenta de un aviso de Meta (entry.id y, en WhatsApp, el phone_number_id), solo números y pocos. */
export function metaAccountIds(body: unknown): string[] {
  const ids = new Set<string>();
  const entries = (body as { entry?: unknown })?.entry;
  for (const e of Array.isArray(entries) ? entries.slice(0, 5) : []) {
    const entry = e as { id?: unknown; changes?: unknown };
    if (entry?.id != null) ids.add(String(entry.id));
    for (const c of Array.isArray(entry?.changes) ? entry.changes.slice(0, 5) : []) {
      const phone = (c as { value?: { metadata?: { phone_number_id?: unknown } } })?.value?.metadata?.phone_number_id;
      if (phone != null) ids.add(String(phone));
    }
  }
  return [...ids].filter((id) => /^\d{1,32}$/.test(id)).slice(0, 5);
}

// Avisos con firma no válida: se registran (una vez por hora y cuenta, y como mucho 30 por hora en total) para que
// quien administra Jarvis vea qué cuenta tiene mal la app de Meta, sin que nadie pueda llenar los registros a propósito.
const badSignaturePerAccount = new AttemptLimiter({ max: 1, windowMs: 3600_000, maxKeys: 1000 });
const badSignatureTotal = new AttemptLimiter({ max: 30, windowMs: 3600_000 });

async function logBadMetaSignature(body: unknown, hasSignature: boolean) {
  const accounts = metaAccountIds(body);
  if (badSignaturePerAccount.hit(accounts.join(',') || '-') > 1 || badSignatureTotal.hit('all') > 30) return;
  const businessId = accounts.length ? await businessIdForMetaAccounts(accounts) : null;
  const object = (body as { object?: unknown })?.object;
  await logError(
    'webhook.meta.invalid_signature',
    new Error(
      hasSignature
        ? 'Aviso de Meta rechazado: su firma no coincide con META_APP_SECRET. Esa cuenta está conectada a otra app de Meta (o el secreto del servidor no es el de la app de Jarvis) y sus mensajes no llegan a Jarvis.'
        : 'Aviso de Meta rechazado: llega sin firma (X-Hub-Signature-256).',
    ),
    { object: typeof object === 'string' ? object.slice(0, 40) : null, accounts },
    businessId,
    'warn',
  );
}

export async function webhookRoutes(app: FastifyInstance) {
  // ───────────── Meta (WhatsApp, Instagram, Lead Ads) ─────────────
  // Verificación de la suscripción (Meta llama con GET al configurar el webhook).
  app.get('/webhooks/meta', async (request, reply) => {
    const q = request.query as Record<string, string | undefined>;
    if (q['hub.mode'] === 'subscribe' && env.META_VERIFY_TOKEN && q['hub.verify_token'] === env.META_VERIFY_TOKEN) {
      return reply.type('text/plain').send(q['hub.challenge'] ?? '');
    }
    return reply.code(403).send({ error: 'verify_token_mismatch' });
  });

  app.post('/webhooks/meta', { config: { rateLimit: { max: 600, timeWindow: '1 minute' } } }, async (request, reply) => {
    const signature = request.headers['x-hub-signature-256'] as string | undefined;
    if (env.META_APP_SECRET) {
      if (!verifyMetaSignature(request.rawBody, signature)) {
        await logBadMetaSignature(request.body, Boolean(signature)).catch(() => undefined);
        return reply.code(401).send({ error: 'invalid_signature' });
      }
    } else if (isProduction()) {
      return reply.code(503).send({ error: 'META_APP_SECRET no configurado' });
    }
    let failed = 0;
    try {
      ({ failed } = await handleMetaWebhook(request.body as Parameters<typeof handleMetaWebhook>[0]));
    } catch (err) {
      failed = 1;
      await logError('webhook.meta.handler', err);
    }
    // Si algo no se ha podido procesar, Meta debe reenviar el aviso (reintenta durante horas). Es seguro:
    // los mensajes se deduplican por su id de Meta y los leads de Lead Ads por su leadgen_id.
    if (failed > 0) return reply.code(500).send({ ok: false, error: 'processing_failed' });
    return { ok: true };
  });

  // ───────────── Calendly ─────────────
  app.post('/webhooks/calendly/:businessId', async (request, reply) => {
    const { businessId } = parse(z.object({ businessId: z.string().uuid() }), request.params);
    const conn = await verifyCalendlyRequest(businessId, request.rawBody, request.headers['calendly-webhook-signature'] as string | undefined);
    if (!conn) return reply.code(401).send({ error: 'invalid_signature' });
    try {
      return await handleCalendlyEvent(businessId, conn.id, request.body as Parameters<typeof handleCalendlyEvent>[2]);
    } catch (err) {
      await logError('webhook.calendly', err, {}, businessId);
      return reply.code(500).send({ error: 'processing_failed' });
    }
  });

  // ───────────── Leads externos (servidor a servidor) ─────────────
  app.post('/webhooks/leads/:publicKey', { config: { rateLimit: { max: 120, timeWindow: '1 minute' } } }, async (request, reply) => {
    const { publicKey } = parse(z.object({ publicKey: z.string().max(80) }), request.params);
    const business = await businessByPublicKey(publicKey);
    if (!business) return reply.code(404).send({ error: 'not_found' });
    const ok = verifyLeadWebhookAuth(business, request.rawBody, request.headers['x-kai-key'] as string | undefined, request.headers['x-kai-signature'] as string | undefined);
    if (!ok) return reply.code(401).send({ error: 'unauthorized' });
    const data = parse(ExternalLeadSchema, request.body);
    if (!data.name && !data.email && !data.phone && !data.instagram) return reply.code(400).send({ error: 'Se necesita al menos nombre, email, teléfono o Instagram.' });
    const result = await ingestFromForm(business, data, 'webhook');
    return { ok: true, leadId: result.lead.id, created: result.created };
  });

  // ───────────── Formularios web públicos (desde el navegador) ─────────────
  app.options('/public/forms/:publicKey', async (_request, reply) => {
    reply.header('Access-Control-Allow-Origin', '*').header('Access-Control-Allow-Methods', 'POST, OPTIONS').header('Access-Control-Allow-Headers', 'Content-Type').code(204).send();
  });

  app.post('/public/forms/:publicKey', { config: { rateLimit: { max: 20, timeWindow: '1 minute' } } }, async (request, reply) => {
    reply.header('Access-Control-Allow-Origin', '*');
    const { publicKey } = parse(z.object({ publicKey: z.string().max(80) }), request.params);
    const business = await businessByPublicKey(publicKey);
    if (!business) return reply.code(404).send({ error: 'not_found' });
    const data = parse(ExternalLeadSchema, request.body);
    if (data.website) return { ok: true }; // trampa anti-bots: se ignora en silencio
    if (!data.phone && !data.email) return reply.code(400).send({ error: 'Indica un teléfono o un email.' });
    if (await publicFormQuotaExceeded(business.id)) {
      return reply
        .code(429)
        .send({ error: 'rate_limited', message: 'Ahora mismo no podemos recibir más solicitudes desde este formulario. Inténtalo de nuevo más tarde.' });
    }
    await ingestFromForm(business, { ...data, source: 'landing' }, 'landing');
    return { ok: true };
  });

  app.get('/public/plans', async () => ({ plans: await listPublicPlans(), trialDays: TRIAL_DAYS }));
}
