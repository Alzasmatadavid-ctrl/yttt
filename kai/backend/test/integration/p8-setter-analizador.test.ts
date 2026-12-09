/**
 * Analizador del setter de extremo a extremo (simulador sin IA, base de datos en memoria y la fecha fijada):
 *  - K1: «No quiero hacer la llamada, mañana te escribo» tras proponerla es un rechazo: se guarda y no se le ofrecen
 *    horarios; S1: después, «Si algún día me animo con la llamada ya te diré cuándo» no reabre la agenda;
 *  - S4: un lead de México que dice «A las 9 no puedo» (la oferta le daba las 09:00 de México) recibe otros horarios,
 *    nunca las 09:00 de México;
 *  - S5: «¿No tienes nada más tarde?» con un horario que ya es el último del día le ofrece lo que queda más tarde, sin
 *    decir que no hay huecos ni avisar al entrenador de que no tiene disponibilidad.
 * Los horarios ofrecidos y la propuesta se fijan en el estado de la conversación para no depender de la agenda real.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { and, desc, eq } from 'drizzle-orm';
import { DateTime } from 'luxon';
import { getDb } from '../../src/database/client.js';
import { alerts, conversations, leads, messages } from '../../src/database/schema.js';
import { slotId } from '../../src/calendar/availability.js';
import { humanSlotLabel } from '../../src/lib/time.js';
import type { SetterState } from '../../src/ai/setter/strategy.js';
import { registerTrainer, setupTestApp, teardownTestApp, type Trainer } from './helpers.js';

const TZ = 'Europe/Madrid';
const MX = 'America/Mexico_City';
let app: FastifyInstance;
let T: Trainer;

/** L-V de 9 a 14 y de 16 a 20, sábado de 10 a 13. */
const AGENDA = {
  weekly: {
    '1': [{ start: '09:00', end: '14:00' }, { start: '16:00', end: '20:00' }],
    '2': [{ start: '09:00', end: '14:00' }, { start: '16:00', end: '20:00' }],
    '3': [{ start: '09:00', end: '14:00' }, { start: '16:00', end: '20:00' }],
    '4': [{ start: '09:00', end: '14:00' }, { start: '16:00', end: '20:00' }],
    '5': [{ start: '09:00', end: '14:00' }, { start: '16:00', end: '20:00' }],
    '6': [{ start: '10:00', end: '13:00' }],
    '7': [],
  },
  slotMinutes: 30,
  bufferMinutes: 0,
  minNoticeMinutes: 0,
  maxDaysAhead: 14,
  blackoutDates: [] as string[],
};

const at = (iso: string) => DateTime.fromISO(iso, { zone: TZ }).toJSDate();
/** Lunes 11 de enero de 2027, 10:05 en Madrid (las 03:05 en México: 7 horas menos). */
const MONDAY = at('2027-01-11T10:05');

beforeAll(async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(MONDAY);
  app = await setupTestApp();
  T = await registerTrainer(app, { name: 'Álex Romero', businessName: 'Álex Fit' });
  const res = await T.client.put('/api/agenda/availability', AGENDA);
  expect(res.statusCode, res.body).toBe(200);
});

afterAll(async () => {
  await teardownTestApp(app);
  vi.useRealTimers();
});

let leadCounter = 0;
async function start(whatsappId?: string) {
  const res = await T.client.post('/api/simulator/conversations', { leadName: `Lead analizador ${++leadCounter}` });
  expect(res.statusCode).toBe(200);
  const { conversationId, leadId } = res.json() as { conversationId: string; leadId: string };
  if (whatsappId) await getDb().update(leads).set({ whatsappId }).where(eq(leads.id, leadId));
  const say = async (text: string) => {
    // Con el reloj congelado todos los mensajes tendrían el mismo createdAt y el orden sería aleatorio.
    vi.setSystemTime(new Date(Date.now() + 5_000));
    const r = await T.client.post(`/api/simulator/conversations/${conversationId}/messages`, { text });
    expect(r.statusCode, r.body).toBe(200);
    const out = r.json().result as { status: string; directive?: string; text?: string };
    expect(out.status, JSON.stringify(out)).toBe('sent');
    return out as { status: string; directive: string; text: string };
  };
  const state = async () => (await getDb().select().from(conversations).where(eq(conversations.id, conversationId)))[0].state as SetterState;
  /** Horarios de la última oferta. */
  const offered = async () => {
    const s = await state();
    return (s.lastOfferIds ?? []).map((id) => DateTime.fromISO(s.offeredSlots!.find((o) => o.id === id)!.start));
  };
  const lastOutbound = async () =>
    (
      await getDb()
        .select()
        .from(messages)
        .where(and(eq(messages.conversationId, conversationId), eq(messages.direction, 'outbound')))
        .orderBy(desc(messages.createdAt))
        .limit(1)
    )[0];
  /** Sustituye la última oferta por estos horarios (y el último mensaje de Jarvis por uno que los nombra). */
  const forceOffer = async (starts: Date[]) => {
    const slots = starts.map((s) => ({
      id: slotId(s),
      start: s.toISOString(),
      end: new Date(s.getTime() + 30 * 60_000).toISOString(),
      label: humanSlotLabel(s, TZ, new Date(), { leadPhone: whatsappId }),
    }));
    const s = await state();
    await getDb()
      .update(conversations)
      .set({ state: { ...s, offeredSlots: slots, lastOfferIds: slots.map((x) => x.id), offeredAt: new Date().toISOString() } })
      .where(eq(conversations.id, conversationId));
    await getDb()
      .update(messages)
      .set({ content: `Perfecto. Tengo ${slots.map((x) => x.label).join(' o ')}. ¿Cuál te viene mejor?` })
      .where(eq(messages.id, (await lastOutbound()).id));
  };
  /** El último mensaje de Jarvis pasa a ser la propuesta de la llamada (sin horarios todavía). */
  const forceProposal = async () => {
    const s = await state();
    await getDb()
      .update(conversations)
      .set({ state: { ...s, callProposedAt: new Date().toISOString() } })
      .where(eq(conversations.id, conversationId));
    const last = await lastOutbound();
    await getDb()
      .update(messages)
      .set({
        content: 'Creo que tendría sentido que lo vierais en una llamada de valoración de 20 minutos con Álex Romero. ¿Te encaja?',
        metadata: { ...last.metadata, directive: 'propose_call' },
      })
      .where(eq(messages.id, last.id));
  };
  const noAvailabilityAlerts = async () =>
    (await getDb().select().from(alerts).where(and(eq(alerts.leadId, leadId), eq(alerts.type, 'no_availability')))).length;
  return { say, state, offered, forceOffer, forceProposal, noAvailabilityAlerts };
}

describe('K1 y S1: rechazar la llamada nombrando un día', () => {
  it('«No quiero hacer la llamada, mañana te escribo» se guarda como rechazo; «ya te diré cuándo» no reabre la agenda', async () => {
    const sim = await start();
    await sim.say('Hola, quiero perder unos 8 kilos');
    await sim.forceProposal();

    const no = await sim.say('No quiero hacer la llamada, mañana te escribo');
    expect(no.directive).toBe('continue_without_call');
    expect(no.text).not.toMatch(/\d{1,2}:\d{2}/);
    const declinedAt = (await sim.state()).callDeclinedAt;
    expect(declinedAt).toBeTruthy();

    const later = await sim.say('Si algún día me animo con la llamada ya te diré cuándo');
    expect(later.directive).not.toBe('offer_slots');
    expect(later.text).not.toMatch(/\d{1,2}:\d{2}/);
    expect((await sim.state()).callDeclinedAt).toBe(declinedAt);
  });
});

describe('S4: lead de México que rechaza una hora en la suya', () => {
  it.each([
    ['A las 9 no puedo', '5215512345601'],
    ['A las 9 de mi hora no puedo', '5215512345602'],
  ])('«%s» con la oferta a las 09:00 de México: otros horarios, nunca las 09:00 de México', async (text, whatsappId) => {
    const sim = await start(whatsappId);
    expect((await sim.say('Hola, quiero hacer la llamada')).directive).toBe('offer_slots');
    // Mañana y pasado mañana a las 16:00 en España: las 09:00 en México.
    await sim.forceOffer([at('2027-01-12T16:00'), at('2027-01-13T16:00')]);

    const r = await sim.say(text);
    expect(r.directive).toBe('offer_slots');
    expect(r.text).not.toMatch(/^Perfecto/);
    const next = await sim.offered();
    expect(next.length).toBeGreaterThan(0);
    for (const s of next) expect(s.setZone(MX).toFormat('HH:mm')).not.toBe('09:00');
  });
});

describe('S5: «¿nada más tarde?» con un horario que ya es el último del día', () => {
  it('oferta «mañana 19:00 o pasado mañana 19:30» + «¿No tienes nada más tarde?»: le ofrece mañana a las 19:30, sin aviso de agenda vacía', async () => {
    const sim = await start();
    await sim.say('Hola, quiero hacer la llamada');
    await sim.forceOffer([at('2027-01-12T19:00'), at('2027-01-13T19:30')]);

    const r = await sim.say('¿No tienes nada más tarde?');
    expect(r.directive).toBe('offer_slots');
    expect(r.text).not.toMatch(/no me quedan|no hay huecos/);
    const next = (await sim.offered()).map((d) => d.setZone(TZ));
    expect(next.map((d) => d.toFormat('yyyy-MM-dd HH:mm'))).toContain('2027-01-12 19:30');
    for (const d of next) expect(d.toFormat('HH:mm') > '19:00').toBe(true);
    expect(await sim.noAvailabilityAlerts()).toBe(0);
  });

  it('oferta «mañana 13:30 o pasado mañana 19:30» + «Mejor algo más tarde si puede ser»: mañana por la tarde', async () => {
    const sim = await start();
    await sim.say('Hola, quiero hacer la llamada');
    await sim.forceOffer([at('2027-01-12T13:30'), at('2027-01-13T19:30')]);

    const r = await sim.say('Mejor algo más tarde si puede ser');
    expect(r.directive).toBe('offer_slots');
    expect(r.text).not.toMatch(/no me quedan|no hay huecos/);
    const next = (await sim.offered()).map((d) => d.setZone(TZ));
    expect(next.length).toBeGreaterThan(0);
    for (const d of next) {
      expect(d.toFormat('HH:mm') > '13:30').toBe(true);
      // Pasado mañana no queda nada después de las 19:30.
      expect(d.toISODate()).not.toBe('2027-01-13');
    }
    expect(await sim.noAvailabilityAlerts()).toBe(0);
  });

  it('oferta «mañana 19:30 o pasado mañana 19:30» (los últimos de cada día) + «¿No tienes nada más tarde?»: se le pregunta por otro día u hora, sin aviso de agenda vacía', async () => {
    const sim = await start();
    await sim.say('Hola, quiero hacer la llamada');
    await sim.forceOffer([at('2027-01-12T19:30'), at('2027-01-13T19:30')]);

    const r = await sim.say('¿No tienes nada más tarde?');
    // La agenda no está vacía: solo no hay nada más tarde de las 19:30.
    expect(r.text).not.toMatch(/no (?:veo|me aparecen) huecos libres|agenda (?:está )?(?:llena|completa)/);
    expect(r.text).toMatch(/otro día u otra hora/);
    expect(await sim.noAvailabilityAlerts()).toBe(0);
  });
});
