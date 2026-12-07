/**
 * p8, estrategia del setter de extremo a extremo (simulador sin IA, base de datos en memoria, fecha fijada):
 *  - K3: «¿no tienes nada más tarde?» solo vale para esa oferta; un límite que pone el lead («a partir de las 18») se
 *    recuerda, pero lo que pide después (otra hora, otra franja) pesa más; y nunca se le dice que un día no tiene
 *    huecos cuando solo los tiene a horas que ha descartado;
 *  - K4: un compromiso a una hora («Uf, a las 16 tengo dentista», «Mañana tengo médico a las 9») o una hora de otro
 *    tema («Yo como a las 14:00…») nunca hace que se le ofrezca esa hora, ni se le contesta con un «Perfecto»;
 *  - S6: «no puedo por las mañanas» con horarios ya ofrecidos no le repite el de la mañana ni se le olvida en la oferta
 *    siguiente; y si el día que pide solo tiene mañana, se le dice;
 *  - S9: con la llamada HOY, pedir el mismo día de la semana que viene («el lunes que viene») es moverla, no confirmarla.
 * Agenda: de lunes a viernes de 9 a 14 y de 16 a 20; sábado de 10 a 13. La fecha se fija con vi.setSystemTime (solo
 * se simula Date) y los horarios ofrecidos se fijan en el estado de la conversación cuando hace falta.
 */
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { and, desc, eq } from 'drizzle-orm';
import { DateTime } from 'luxon';
import { getDb } from '../../src/database/client.js';
import { appointments, conversations, messages } from '../../src/database/schema.js';
import { slotId } from '../../src/calendar/availability.js';
import { humanSlotLabel } from '../../src/lib/time.js';
import type { SetterState } from '../../src/ai/setter/strategy.js';
import { registerTrainer, setupTestApp, teardownTestApp, type Trainer } from './helpers.js';

const TZ = 'Europe/Madrid';
let app: FastifyInstance;
let T: Trainer;

const WEEKDAY = [
  { start: '09:00', end: '14:00' },
  { start: '16:00', end: '20:00' },
];
const AGENDA = {
  weekly: { '1': WEEKDAY, '2': WEEKDAY, '3': WEEKDAY, '4': WEEKDAY, '5': WEEKDAY, '6': [{ start: '10:00', end: '13:00' }], '7': [] },
  slotMinutes: 30,
  bufferMinutes: 0,
  minNoticeMinutes: 0,
  maxDaysAhead: 14,
  blackoutDates: [] as string[],
};

/** Instante a partir de una hora local de Madrid (“2027-01-11T09:00”). */
const at = (iso: string) => DateTime.fromISO(iso, { zone: TZ }).toJSDate();
/** Domingo 10 de enero de 2027, 10:00. */
const SUNDAY = at('2027-01-10T10:00');

beforeAll(async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(SUNDAY);
  app = await setupTestApp();
  T = await registerTrainer(app, { name: 'Álex Romero', businessName: 'Álex Fit' });
  const res = await T.client.put('/api/agenda/availability', AGENDA);
  expect(res.statusCode, res.body).toBe(200);
});

// Cada test empieza con la agenda libre (todos los leads son del mismo entrenador).
afterEach(async () => {
  await getDb().delete(appointments).where(eq(appointments.businessId, T.businessId));
});

afterAll(async () => {
  await teardownTestApp(app);
  vi.useRealTimers();
});

let leadCounter = 0;
async function start() {
  const res = await T.client.post('/api/simulator/conversations', { leadName: `Lead ${++leadCounter}` });
  expect(res.statusCode).toBe(200);
  const { conversationId, leadId } = res.json() as { conversationId: string; leadId: string };
  const say = async (text: string) => {
    // El reloj está parado (fecha fijada): sin avanzarlo, todos los mensajes tendrían la misma hora y su orden sería
    // aleatorio (como si el lead hubiera escrito antes que Jarvis). Unos segundos entre mensaje y mensaje, como en la vida real.
    vi.setSystemTime(new Date(Date.now() + 5_000));
    const r = await T.client.post(`/api/simulator/conversations/${conversationId}/messages`, { text });
    expect(r.statusCode, r.body).toBe(200);
    const out = r.json().result as { status: string; directive?: string; text?: string };
    expect(out.status, JSON.stringify(out)).toBe('sent');
    return out as { status: string; directive: string; text: string };
  };
  const state = async () => (await getDb().select().from(conversations).where(eq(conversations.id, conversationId)))[0].state as SetterState;
  /** Horarios de la última oferta, en hora de Madrid. */
  const offered = async () => {
    const s = await state();
    return (s.lastOfferIds ?? []).map((id) => DateTime.fromISO(s.offeredSlots!.find((o) => o.id === id)!.start).setZone(TZ));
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
    const slots = starts.map((start) => ({
      id: slotId(start),
      start: start.toISOString(),
      end: new Date(start.getTime() + 30 * 60_000).toISOString(),
      label: humanSlotLabel(start, TZ, new Date()),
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
  const appts = async () => getDb().select().from(appointments).where(eq(appointments.leadId, leadId));
  return { say, state, offered, forceOffer, forceProposal, appts };
}

const hm = (d: DateTime) => d.toFormat('HH:mm');
const day = (d: DateTime) => d.toISODate();
const stamp = (d: DateTime) => `${day(d)} ${hm(d)}`;
/** El texto dice que un día no tiene huecos. */
const SAYS_DAY_FULL = /no me quedan huecos|lo tengo completo|no me queda nada libre/;

// ───────────── K3: límites de horario recordados ─────────────

describe('K3: lo que pide el lead pesa más que un límite anterior', () => {
  it('«¿No tienes nada más tarde?» solo vale para esa oferta: después el sábado (y su mañana) se le ofrecen', async () => {
    vi.setSystemTime(SUNDAY);
    const sim = await start();
    await sim.say('Hola, quiero hacer la llamada');
    await sim.forceOffer([at('2027-01-11T09:00'), at('2027-01-11T16:30')]);

    const later = await sim.say('¿No tienes nada más tarde?');
    expect(later.directive).toBe('offer_slots');
    const laterSlots = await sim.offered();
    expect(laterSlots.length).toBeGreaterThan(0);
    // Más tarde que lo ofrecido ese día (las 16:30 del lunes) y, otro día, que lo más temprano de la oferta.
    for (const d of laterSlots) expect(hm(d) > (day(d) === '2027-01-11' ? '16:30' : '09:00'), `ofrece ${stamp(d)}`).toBe(true);
    // Ese «más tarde» es respecto a esa oferta: no se recuerda como límite.
    expect((await sim.state()).rejectedTimes ?? []).toEqual([]);

    const saturday = await sim.say('¿Y el sábado?');
    expect(saturday.directive).toBe('offer_slots');
    expect(saturday.text).not.toMatch(SAYS_DAY_FULL);
    const sat = await sim.offered();
    expect(sat.length).toBeGreaterThan(0);
    for (const d of sat) expect(day(d)).toBe('2027-01-16');

    const satMorning = await sim.say('¿El sábado por la mañana no tienes nada?');
    expect(satMorning.text).not.toMatch(SAYS_DAY_FULL);
    for (const d of await sim.offered()) {
      expect(day(d)).toBe('2027-01-16');
      expect(d.hour).toBeLessThan(14);
    }
  });

  it('tras «¿no tienes nada más tarde?», «Mejor por la mañana» le ofrece mañanas (no un «Perfecto» con las 17:00)', async () => {
    vi.setSystemTime(SUNDAY);
    const sim = await start();
    await sim.say('Hola, quiero hacer la llamada');
    await sim.forceOffer([at('2027-01-11T09:00'), at('2027-01-11T16:30')]);
    await sim.say('¿No tienes nada más tarde?');

    const morning = await sim.say('Mejor por la mañana');
    expect(morning.directive).toBe('offer_slots');
    const times = await sim.offered();
    expect(times.length).toBeGreaterThan(0);
    for (const d of times) expect(d.hour, morning.text).toBeLessThan(14);
  });

  it('«a partir de las 18» se recuerda (también para otro día), pero «el lunes a las 10» o «el martes a las 11» pesan más', async () => {
    vi.setSystemTime(SUNDAY);
    const sim = await start();
    await sim.say('Hola, quiero hacer la llamada, a partir de las 18');
    for (const d of await sim.offered()) expect(hm(d) >= '18:00').toBe(true);
    expect((await sim.state()).rejectedTimes).toContain('<18:00');

    // Otro día sin decir hora: el límite sigue valiendo.
    await sim.say('¿Y el jueves?');
    const thursday = await sim.offered();
    expect(thursday.length).toBeGreaterThan(0);
    for (const d of thursday) {
      expect(day(d)).toBe('2027-01-14');
      expect(hm(d) >= '18:00', hm(d)).toBe(true);
    }

    const monday = await sim.say('¿me podéis llamar el lunes a las 10?');
    expect(monday.directive).toBe('offer_slots');
    const mon = await sim.offered();
    expect(mon.map(stamp), monday.text).toContain('2027-01-11 10:00');
    for (const d of mon) expect(day(d)).toBe('2027-01-11');

    const tuesday = await sim.say('El martes a las 11 me va bien');
    expect(tuesday.directive).toBe('offer_slots');
    expect((await sim.offered()).map(stamp), tuesday.text).toContain('2027-01-12 11:00');
  });

  it('con «a partir de las 18», el sábado (solo abre de 10 a 13) no se da por completo: se le dice que solo hay mañana', async () => {
    vi.setSystemTime(SUNDAY);
    const sim = await start();
    await sim.say('Hola, quiero hacer la llamada, a partir de las 18');
    const saturday = await sim.say('¿Y el sábado?');
    expect(saturday.directive).toBe('offer_slots');
    expect(saturday.text).not.toMatch(SAYS_DAY_FULL);
    expect(saturday.text).toMatch(/solo me quedan huecos por la mañana/);
    expect(saturday.text).not.toMatch(/^(?:Perfecto|Genial)/);
    for (const d of await sim.offered()) expect(hm(d) >= '18:00', hm(d)).toBe(true);
  });
});

// ───────────── S9: mover la llamada de hoy a la semana que viene ─────────────

describe('S9: con la llamada hoy, «el lunes que viene» es moverla', () => {
  it.each([
    ['16:00', '¿Y si la hacemos el lunes que viene?', null],
    ['17:00', '¿Podríamos hacerla el lunes de la semana que viene a las 17?', '17:00'],
    ['18:00', 'Vale, entonces la llamada el lunes que viene a las 18', '18:00'],
    ['19:00', '¿Y si la hacemos el próximo lunes?', null],
    ['16:30', '¿Y si la hacemos el lunes 18?', null],
  ])('llamada hoy a las %s; «%s» → le ofrece el lunes 18', async (time, text, wanted) => {
    vi.setSystemTime(at('2027-01-11T09:10')); // lunes
    const sim = await start();
    await sim.say('Hola, quiero hacer la llamada');
    await sim.forceOffer([at(`2027-01-11T${time}`), at('2027-01-12T10:00')]);
    expect((await sim.say('La primera')).directive).toBe('book_slot');

    const r = await sim.say(text);
    expect(r.directive, r.text).toBe('reschedule');
    expect(r.text).not.toMatch(/como estaba|mantenemos|sigue en pie/);
    const next = await sim.offered();
    expect(next.length).toBeGreaterThan(0);
    for (const d of next) expect(day(d)).toBe('2027-01-18');
    if (wanted) expect(next.map(hm)).toContain(wanted);
    // Todavía no se ha movido: espera a que elija.
    const [appt] = (await sim.appts()).filter((a) => a.status === 'scheduled');
    expect(DateTime.fromJSDate(appt.startsAt).setZone(TZ).toFormat('yyyy-MM-dd HH:mm')).toBe(`2027-01-11 ${time}`);
  });

  it('«Vale, el lunes» dicho el lunes con la llamada hoy sigue siendo confirmar la de hoy', async () => {
    vi.setSystemTime(at('2027-01-11T09:10'));
    const sim = await start();
    await sim.say('Hola, quiero hacer la llamada');
    await sim.forceOffer([at('2027-01-11T16:00'), at('2027-01-12T10:00')]);
    await sim.say('La primera');
    const r = await sim.say('Vale, el lunes a las 16');
    expect(r.directive, r.text).toBe('post_booking');
  });
});

// ───────────── S6: «no puedo por las mañanas» ─────────────

describe('S6: la franja que no puede no se le vuelve a ofrecer', () => {
  const MONDAY = at('2027-01-11T08:00');

  it('con «hoy a las 09:00 o a las 16:00», «No puedo por las mañanas, trabajo» no le repite las 09:00, ni el jueves', async () => {
    vi.setSystemTime(MONDAY);
    const sim = await start();
    await sim.say('Hola, quiero hacer la llamada');
    await sim.forceOffer([at('2027-01-11T09:00'), at('2027-01-11T16:00')]);
    const r = await sim.say('No puedo por las mañanas, trabajo');
    expect(r.text).not.toMatch(/09:00/);
    for (const d of await sim.offered()) expect(d.hour, r.text).toBeGreaterThanOrEqual(14);

    const thursday = await sim.say('¿Y el jueves?');
    const thu = await sim.offered();
    expect(thu.length).toBeGreaterThan(0);
    for (const d of thu) {
      expect(day(d)).toBe('2027-01-14');
      expect(d.hour, thursday.text).toBeGreaterThanOrEqual(14);
    }
  });

  it('con «mañana a las 10:00 o pasado mañana a las 17:00», «Por la mañana no puedo, trabajo» no le repite las 10:00', async () => {
    vi.setSystemTime(MONDAY);
    const sim = await start();
    await sim.say('Hola, quiero hacer la llamada');
    await sim.forceOffer([at('2027-01-12T10:00'), at('2027-01-13T17:00')]);
    const r = await sim.say('Por la mañana no puedo, trabajo');
    expect(r.text).not.toMatch(/10:00/);
    for (const d of await sim.offered()) expect(d.hour, r.text).toBeGreaterThanOrEqual(14);
  });

  it('tras proponer la llamada, «no puedo por las mañanas. ¿El sábado tienes algo?» (solo abre de mañana) → se le dice', async () => {
    vi.setSystemTime(MONDAY);
    const sim = await start();
    await sim.say('Hola, quiero perder grasa');
    await sim.forceProposal();
    const r = await sim.say('Vale, pero no puedo por las mañanas. ¿El sábado tienes algo?');
    expect(r.directive).toBe('offer_slots');
    expect(r.text).not.toMatch(SAYS_DAY_FULL);
    expect(r.text).toMatch(/solo me quedan huecos por la mañana/);
    const next = await sim.offered();
    expect(next.length).toBeGreaterThan(0);
    for (const d of next) expect(d.hour, r.text).toBeGreaterThanOrEqual(14);
  });
});

// ───────────── K4: compromisos y horas de otro tema ─────────────

describe('K4: un compromiso a una hora (o una hora de otro tema) no es la hora que pide', () => {
  it('«Uf, a las 16 tengo dentista» con «mañana a las 10:00 o pasado mañana a las 17:00»: sin las 16:00 y sin «Perfecto»', async () => {
    vi.setSystemTime(SUNDAY);
    const sim = await start();
    await sim.say('Hola, quiero hacer la llamada');
    await sim.forceOffer([at('2027-01-11T10:00'), at('2027-01-12T17:00')]);
    const r = await sim.say('Uf, a las 16 tengo dentista');
    expect(r.text).not.toMatch(/16:00/);
    expect(r.text).not.toMatch(/^(?:¡?Perfecto|¡?Genial)/);
    for (const d of await sim.offered()) expect(hm(d)).not.toBe('16:00');
    // Sigue hablando de los horarios que tiene delante (no cambia de tema).
    expect(r.directive, r.text).toBe('clarify_slot');
  });

  it('«Uf, a las 16 tengo dentista» con «mañana a las 09:00 o a las 16:00»: se le ofrecen otros, nunca las 16:00', async () => {
    vi.setSystemTime(SUNDAY);
    const sim = await start();
    await sim.say('Hola, quiero hacer la llamada');
    await sim.forceOffer([at('2027-01-11T09:00'), at('2027-01-11T16:00')]);
    const r = await sim.say('Uf, a las 16 tengo dentista');
    expect(r.text).not.toMatch(/16:00/);
    expect(r.text).not.toMatch(/^(?:¡?Perfecto|¡?Genial)/);
    const next = await sim.offered();
    expect(next.length).toBeGreaterThan(0);
    for (const d of next) expect(hm(d)).not.toBe('16:00');
  });

  it('«Mañana tengo médico a las 9» con «mañana a las 09:00 o pasado mañana a las 17:00»: nunca mañana a las 09:00', async () => {
    vi.setSystemTime(SUNDAY);
    const sim = await start();
    await sim.say('Hola, quiero hacer la llamada');
    await sim.forceOffer([at('2027-01-11T09:00'), at('2027-01-12T17:00')]);
    const r = await sim.say('Mañana tengo médico a las 9');
    expect(r.text).not.toMatch(/^(?:¡?Perfecto|¡?Genial)/);
    for (const d of await sim.offered()) expect(stamp(d), r.text).not.toBe('2027-01-11 09:00');
  });

  it('«Yo como a las 14:00, ¿la dieta se adapta?» no busca huecos a las 14:00 y responde a su pregunta', async () => {
    vi.setSystemTime(SUNDAY);
    const sim = await start();
    await sim.say('Hola, quiero hacer la llamada');
    await sim.forceOffer([at('2027-01-11T10:00'), at('2027-01-12T17:00')]);
    const r = await sim.say('Yo como a las 14:00, ¿la dieta se adapta?');
    expect(r.directive).not.toBe('offer_slots');
    expect(r.text).not.toMatch(/14:00/);
    expect(r.text).not.toMatch(/^(?:¡?Perfecto|¡?Genial)/);
    expect((await sim.offered()).map(stamp)).toEqual(['2027-01-11 10:00', '2027-01-12 17:00']);
  });
});
