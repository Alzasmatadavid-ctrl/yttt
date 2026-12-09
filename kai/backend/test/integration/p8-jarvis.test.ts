/**
 * El asistente se llama Jarvis: es el nombre por defecto de cada negocio nuevo (el que usa con los leads y el del
 * asistente personal del entrenador), y el panel saluda al entrenador por su nombre según la hora del negocio.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { openAgenda, registerTrainer, setupTestApp, teardownTestApp } from './helpers.js';

type Greeting = {
  jarvisGreeting: (name: string | null | undefined, hour: number) => string;
  hourIn: (timeZone: string, now?: Date) => number;
};

let app: FastifyInstance;
let jarvisGreeting: Greeting['jarvisGreeting'];
let hourIn: Greeting['hourIn'];
beforeAll(async () => {
  app = await setupTestApp();
  // Código del panel (frontend): se carga aparte, como en p5-plataforma-web, para no mezclar los dos proyectos de TypeScript.
  ({ jarvisGreeting, hourIn } = (await import(fileURLToPath(new URL('../../../frontend/src/lib/greeting.ts', import.meta.url)))) as Greeting);
});
afterAll(async () => {
  await teardownTestApp(app);
});

describe('Jarvis por defecto', () => {
  it('un negocio nuevo tiene a Jarvis como asistente y se presenta así a los leads', async () => {
    const t = await registerTrainer(app);
    const settings = (await t.client.get('/api/settings')).json();
    expect(settings.aiSettings.assistantName).toBe('Jarvis');

    await openAgenda(t.client);
    const { conversationId } = (await t.client.post('/api/simulator/conversations', { leadName: 'Marcos' })).json();
    const r = (await t.client.post(`/api/simulator/conversations/${conversationId}/messages`, { text: 'Hola, quiero perder grasa' })).json();
    expect(r.result.text).toMatch(/Soy Jarvis/);
    expect(r.result.text).not.toMatch(/\bKAI\b/);
  });

  it('la migración cambia también a los negocios que seguían con el nombre anterior', () => {
    const sql = readFileSync(fileURLToPath(new URL('../../src/database/migrations/0004_assistant_jarvis.sql', import.meta.url)), 'utf8');
    expect(sql).toMatch(/SET DEFAULT 'Jarvis'/);
    expect(sql).toMatch(/UPDATE "ai_settings" SET "assistant_name" = 'Jarvis' WHERE "assistant_name" = 'KAI'/);
  });
});

describe('Saludo del panel de Jarvis', () => {
  it.each([
    [8, 'Buenos días, David.'],
    [15, 'Buenas tardes, David.'],
    [22, 'Buenas noches, David.'],
    [3, 'Buenas noches, David.'],
  ])('a las %i h → «%s»', (hour, expected) => {
    expect(jarvisGreeting('David Alzas', hour)).toBe(expected);
  });

  it('sin nombre, solo el saludo', () => {
    expect(jarvisGreeting('', 10)).toBe('Buenos días.');
    expect(jarvisGreeting(undefined, 18)).toBe('Buenas tardes.');
  });

  it('usa la hora de la zona del negocio', () => {
    const noonUtc = new Date('2026-12-02T12:00:00Z');
    expect(hourIn('Europe/Madrid', noonUtc)).toBe(13);
    expect(hourIn('America/Mexico_City', noonUtc)).toBe(6);
  });
});
