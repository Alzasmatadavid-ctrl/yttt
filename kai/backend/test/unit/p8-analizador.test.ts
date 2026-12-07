/**
 * Revisión nº8 (analizador del setter, sin IA salvo donde se indica). Cada bloque cubre un hallazgo verificado:
 *  - K1: rechazar la llamada nombrando un día o una franja («No quiero hacer la llamada, mañana te escribo») sigue
 *    siendo rechazarla;
 *  - K2: con la llamada agendada, «Cancela la llamada y apúntame el jueves a las 18» la mueve, no la cancela;
 *  - S1: «ya te diré cuándo», «no sé cuándo tendría tiempo para una llamada» o «¿cuándo tendría que decidirlo?» no
 *    piden la llamada (ni reabren la agenda tras rechazarla);
 *  - S2: «Es a las 5 no» o «La llamada era a las 17:00 no» (sin «?») confirman la cita, no la mueven;
 *  - S3: «a las 7 no puedo entrenar» habla del entreno: no mueve la llamada de las 19:00 ni veta esa hora;
 *  - S4: un lead de otro país que rechaza una hora en la suya («A las 9 no puedo», «A las 9 de mi hora no puedo»)
 *    rechaza la oferta y nunca se le ofrece esa hora;
 *  - S5: «¿nada más tarde?» se mide contra el horario ofrecido de cada día, no contra el más tardío de la oferta;
 *  - S7: «a partir de las 6 estoy con los niños» dice que desde esa hora NO puede.
 */
import { describe, expect, it } from 'vitest';
import type { z } from 'zod';
import { analyzeHeuristically, analyzeWithLLM, type AnalysisSchema } from '../../src/ai/analysis/analyzer.js';
import { decideDirective, type SetterState, type StrategyInput } from '../../src/ai/setter/strategy.js';
import { computeFreeSlots, pickOfferSlots, timeIsExcluded } from '../../src/calendar/availability.js';
import type { LLMProvider } from '../../src/ai/providers/types.js';
import type { MessageRow } from '../../src/ai/context/context.js';
import { MADRID, MEXICO, NOW, hm, local, localStamp, makeAnalysisInput, makeAppointment, makeAvailabilityConfig, makeBusinessContext, makeLead, makeLeadContext, makeMessage, offeredAt } from './factories.js';

/** Mensaje de Jarvis con la directiva con que se envió. */
const kai = (content: string, directive: string) => makeMessage({ direction: 'outbound', content, metadata: { directive } });
const PROPOSAL = kai('Por lo que me cuentas, creo que tendría sentido verlo en una llamada de valoración de 30 minutos con Álex. ¿Te encaja?', 'propose_call');
const PROPOSED: SetterState = { callProposedAt: '2026-10-05T09:00:00.000Z' };
const MEXICAN = '5215512345678';

interface Turn {
  history?: MessageRow[];
  state?: SetterState;
  /** Inicio de la llamada que ya tiene. */
  appt?: Date;
  whatsappId?: string;
}

/** Análisis sin IA del mensaje y directiva que decide la estrategia con él (NOW = lunes 5/10, 12:00 en Madrid). */
function turn(text: string, t: Turn = {}) {
  const lead = makeLead(t.whatsappId ? { whatsappId: t.whatsappId } : {});
  const state = t.state ?? {};
  const analysis = analyzeHeuristically(makeAnalysisInput(text, { history: t.history ?? [], state, lead }));
  return { analysis, directive: decide(analysis, { ...t, state }, lead) };
}

function decide(analysis: StrategyInput['analysis'], t: Turn, lead = makeLead(t.whatsappId ? { whatsappId: t.whatsappId } : {})) {
  return decideDirective({
    biz: makeBusinessContext(),
    leadCtx: makeLeadContext({ lead, upcomingAppointment: t.appt ? makeAppointment({ startsAt: t.appt }) : null }),
    state: t.state ?? {},
    analysis,
    kaiHasSpoken: true,
    now: NOW,
  });
}

/** Oferta reciente (Jarvis la acaba de enviar) con estos horarios. */
function offer(...slots: ReturnType<typeof offeredAt>[]): SetterState {
  return { offeredSlots: slots, lastOfferIds: slots.map((s) => s.id), offeredAt: NOW.toISOString(), callProposedAt: '2026-10-05T09:00:00.000Z' };
}
const offerMsg = (text: string) => kai(text, 'offer_slots');

// ───────────── IA falsa ─────────────

type LlmResult = z.infer<typeof AnalysisSchema>;
function llmResult(flags: Partial<LlmResult['flags']> = {}): LlmResult {
  return {
    qualification_updates: [],
    signals: { urgency: null, commitment: null, budget: null, fit: null, sentiment: null, intent: null },
    memories: [],
    flags: {
      human_request: false,
      asks_if_bot: false,
      medical_issue: false,
      angry: false,
      opt_out: false,
      asks_price: false,
      wants_call: false,
      declines_call: false,
      complex_negotiation: false,
      out_of_scope: false,
      technical_issue: false,
      wants_reschedule: false,
      wants_cancel: false,
      asks_question: false,
      ...flags,
    },
    objection_key: null,
    lead_name: null,
    goal_summary: null,
    preferred_date: null,
    preferred_part_of_day: null,
    selected_slot_id: null,
    summary: 'IA falsa',
  };
}
function fakeProvider(result: LlmResult): LLMProvider {
  return {
    id: 'fake',
    describe: () => ({ provider: 'fake', mainModel: 'fake', fastModel: 'fake' }),
    chat: async () => {
      throw new Error('no se usa');
    },
    structured: (async () => result) as LLMProvider['structured'],
  };
}

// ───────────── K1. Rechazar la llamada nombrando un día o una franja ─────────────

describe('K1 · rechazar la llamada aunque nombre un día o una franja', () => {
  const proposed = { history: [PROPOSAL], state: PROPOSED };

  it.each([
    'No quiero hacer la llamada, mañana te escribo',
    'Paso de llamadas, por la tarde trabajo',
    'Que no, prefiero seguir por escrito, por las mañanas trabajo',
    'No me interesa la llamada, el lunes te digo algo',
  ])('«%s» tras proponerla: la rechaza y no se le ofrecen horarios', (text) => {
    const { analysis, directive } = turn(text, proposed);
    expect(analysis.flags.declinesCall).toBe(true);
    expect(analysis.flags.wantsCall).toBe(false);
    expect(directive.kind).toBe('continue_without_call');
    expect(directive.justDeclined).toBe(true);
    expect(directive.needsSlots).toBeFalsy();
  });

  it('«Mañana te confirmo» tras proponerla: no se le ofrecen horarios de mañana', () => {
    const { analysis, directive } = turn('Mañana te confirmo', proposed);
    expect(analysis.flags.wantsCall).toBe(false);
    expect(directive.kind).toBe('reassure_call');
  });

  it('acotar cuándo puede sigue sin ser un rechazo («no puedo hacer llamadas en horario de trabajo, ¿podría ser por la tarde?»)', () => {
    const { analysis, directive } = turn('No puedo hacer llamadas en horario de trabajo, ¿podría ser por la tarde?', proposed);
    expect(analysis.flags.declinesCall).toBe(false);
    expect(directive.kind).toBe('offer_slots');
    expect(turn('No tengo tiempo para llamadas antes de las 18:00', proposed).analysis.flags.declinesCall).toBe(false);
  });
});

// ───────────── K2. Cancelar y pedir otro horario a la vez ─────────────

describe('K2 · «Cancela la llamada y apúntame el jueves a las 18» mueve la llamada', () => {
  const booking = { appt: local('2026-10-07T18:00'), state: { callProposedAt: NOW.toISOString(), callAccepted: true } as SetterState };

  it('«Cancela la llamada y apúntame el jueves a las 18» → busca el jueves cerca de las 18:00 (no cancela)', () => {
    const { analysis, directive } = turn('Cancela la llamada y apúntame el jueves a las 18', booking);
    expect(analysis.flags.wantsReschedule).toBe(true);
    expect(directive.kind).toBe('reschedule');
    expect(directive.slotQuery?.date).toBe('2026-10-08');
    expect(directive.slotQuery?.time).toBe('18:00');
  });

  it('«Cancela la llamada de mañana y dame otra el lunes» → busca el lunes', () => {
    const { directive } = turn('Cancela la llamada de mañana y dame otra el lunes', booking);
    expect(directive.kind).toBe('reschedule');
    expect(directive.slotQuery?.date).toBe('2026-10-12');
  });

  it('cancelar a secas sigue cancelando', () => {
    expect(turn('Cancela la llamada', booking).directive.kind).toBe('cancel_booking');
    expect(turn('Al final no voy a poder, tengo que cancelar la llamada', booking).directive.kind).toBe('cancel_booking');
  });
});

// ───────────── S1. “Cuándo” que no pregunta ─────────────

describe('S1 · «cuándo» sin preguntar no pide la llamada', () => {
  const declined: Turn = {
    history: [PROPOSAL, makeMessage({ direction: 'inbound', content: 'No quiero hacer la llamada' }), kai('Sin problema, lo vamos hablando por aquí.', 'continue_without_call')],
    state: { ...PROPOSED, callDeclinedAt: '2026-10-05T09:30:00.000Z' },
  };

  it.each(['Si algún día me animo con la llamada ya te diré cuándo', 'Es que no sé cuándo tendría tiempo para una llamada, trabajo a turnos'])(
    'tras rechazarla, «%s» no reabre la agenda',
    (text) => {
      const { analysis, directive } = turn(text, declined);
      expect(analysis.flags.wantsCall).toBe(false);
      expect(directive.kind).not.toBe('offer_slots');
      expect(directive.needsSlots).toBeFalsy();
    },
  );

  it.each(['No sé cuándo podré hacer la llamada, esta semana voy fatal', '¿Cuándo tendría que decidirlo?'])('justo tras proponerla, «%s» no recibe horarios', (text) => {
    const { analysis, directive } = turn(text, { history: [PROPOSAL], state: PROPOSED });
    expect(analysis.flags.wantsCall).toBe(false);
    expect(directive.kind).toBe('reassure_call');
  });

  it('justo tras proponerla, «Si algún día me animo con la llamada ya te diré cuándo» tampoco la acepta', () => {
    const { analysis, directive } = turn('Si algún día me animo con la llamada ya te diré cuándo', { history: [PROPOSAL], state: PROPOSED });
    expect(analysis.flags.wantsCall).toBe(false);
    expect(directive.needsSlots).toBeFalsy();
  });

  it('preguntar cuándo sería la llamada sí la pide (también tras haberla rechazado)', () => {
    expect(turn('Y cuándo sería', { history: [PROPOSAL], state: PROPOSED }).directive.kind).toBe('offer_slots');
    expect(turn('¿Cuándo sería la llamada?', { history: [PROPOSAL], state: PROPOSED }).directive.kind).toBe('offer_slots');
    expect(turn('¿Cuándo sería?', { history: [PROPOSAL], state: PROPOSED }).directive.kind).toBe('offer_slots');
    expect(turn('Bueno, ¿cuándo podríamos hacer la llamada?', declined).analysis.flags.wantsCall).toBe(true);
  });
});

// ───────────── S2. Coletilla de confirmación sin “?” ─────────────

describe('S2 · «Es a las 5 no» confirma la cita, no la mueve', () => {
  const tomorrow17 = { appt: local('2026-10-06T17:00'), state: { callProposedAt: NOW.toISOString(), callAccepted: true } as SetterState };

  it.each(['Vale. Es a las 5 no', 'La llamada era a las 17:00 no', 'Es mañana no'])('«%s» → la llamada sigue en pie y esa hora no queda vetada', (text) => {
    const { analysis, directive } = turn(text, tomorrow17);
    expect(directive.kind).not.toBe('reschedule');
    expect(analysis.rejectedTimes ?? []).toEqual([]);
    expect(analysis.excludedDate ?? null).toBeNull();
  });

  it('con IA (no pide moverla), tampoco se mueve', async () => {
    const analysis = await analyzeWithLLM(fakeProvider(llmResult()), makeAnalysisInput('Vale. Es a las 5 no', { state: tomorrow17.state }));
    expect(analysis.rejectedTimes ?? []).toEqual([]);
    expect(decide(analysis, tomorrow17).kind).not.toBe('reschedule');
  });

  it('decir que a esa hora no puede sí la mueve', () => {
    expect(turn('A las 5 no puedo', tomorrow17).directive.kind).toBe('reschedule');
    expect(turn('Es que a las 5 no', tomorrow17).directive.kind).toBe('reschedule');
    expect(turn('Mañana no, mejor el jueves', tomorrow17).directive.kind).toBe('reschedule');
  });
});

// ───────────── S3. Una hora que no puede para entrenar ─────────────

describe('S3 · «a las 7 no puedo entrenar» no mueve la llamada de las 19:00', () => {
  const text = 'Por cierto, a las 7 no puedo entrenar, entro a currar pronto. ¿El plan se puede hacer por la tarde?';

  it('con la llamada a las 19:00: sigue en pie y esa hora no se veta', () => {
    const { analysis, directive } = turn(text, { appt: local('2026-10-07T19:00'), state: { callProposedAt: NOW.toISOString(), callAccepted: true } });
    expect(analysis.rejectedTimes ?? []).toEqual([]);
    expect(directive.kind).toBe('post_booking');
  });

  it('con IA (no pide moverla), tampoco', async () => {
    const state = { callProposedAt: NOW.toISOString(), callAccepted: true };
    const analysis = await analyzeWithLLM(fakeProvider(llmResult({ asks_question: true })), makeAnalysisInput(text, { state }));
    expect(analysis.rejectedTimes ?? []).toEqual([]);
    expect(decide(analysis, { appt: local('2026-10-07T19:00'), state }).kind).not.toBe('reschedule');
  });

  it('«a las 7 no puedo» a secas (de la llamada) sí la mueve', () => {
    const { directive } = turn('A las 7 no puedo', { appt: local('2026-10-07T19:00'), state: { callProposedAt: NOW.toISOString(), callAccepted: true } });
    expect(directive.kind).toBe('reschedule');
  });
});

// ───────────── S4. Lead de otro país que rechaza una hora en la suya ─────────────

describe('S4 · lead de México que rechaza una hora en la suya', () => {
  // Lunes 5/10: Madrid va 8 horas por delante de Ciudad de México (17:00 en España = 09:00 en México).
  const TUE_17 = offeredAt('2026-10-06T17:00');
  const WED_17 = offeredAt('2026-10-07T17:00');
  const at17 = {
    history: [offerMsg('Tengo mañana a las 17:00 (hora de España; en México, a las 09:00) o pasado mañana a las 17:00 (hora de España; en México, a las 09:00). ¿Cuál te viene mejor?')],
    state: offer(TUE_17, WED_17),
    whatsappId: MEXICAN,
  };

  it('«A las 9 no puedo» rechaza la oferta: se buscan otros horarios y nunca las 09:00 de México', () => {
    const { analysis, directive } = turn('A las 9 no puedo', at17);
    expect(analysis.rejectsOffer).toBe(true);
    expect(directive.kind).toBe('offer_slots');
    expect(directive.afterRejection).toBe(true);
    expect(timeIsExcluded(TUE_17.start, MADRID, directive.slotQuery?.excludeTimes ?? [])).toBe(true);
  });

  it('«A las 9 de mi hora no puedo» rechaza la oferta y no es su preferencia', () => {
    const { analysis, directive } = turn('A las 9 de mi hora no puedo', at17);
    expect(analysis.rejectsOffer).toBe(true);
    expect(analysis.preferredTime ?? null).toBeNull();
    expect(directive.kind).toBe('offer_slots');
    expect(directive.slotQuery?.time).toBeUndefined();
    expect(timeIsExcluded(WED_17.start, MADRID, directive.slotQuery?.excludeTimes ?? [])).toBe(true);
  });

  it('«Las 10 hora de México no me va bien» (oferta a las 18:00 de España) rechaza la oferta y no busca a esa hora', () => {
    const TUE_18 = offeredAt('2026-10-06T18:00');
    const WED_18 = offeredAt('2026-10-07T18:00');
    const { analysis, directive } = turn('Las 10 hora de México no me va bien', {
      history: [offerMsg('Tengo mañana a las 18:00 (hora de España; en México, a las 10:00) o pasado mañana a las 18:00 (hora de España; en México, a las 10:00). ¿Cuál te viene mejor?')],
      state: offer(TUE_18, WED_18),
      whatsappId: MEXICAN,
    });
    expect(analysis.rejectsOffer).toBe(true);
    expect(analysis.preferredTime ?? null).toBeNull();
    expect(directive.slotQuery?.time).toBeUndefined();
    expect(timeIsExcluded(TUE_18.start, MADRID, directive.slotQuery?.excludeTimes ?? [])).toBe(true);
    expect(hm(local('2026-10-06T10:00', MEXICO))).toBe('18:00');
  });
});

// ───────────── S5. «¿Nada más tarde?» por día ─────────────

describe('S5 · «¿nada más tarde?» se mide contra el horario ofrecido de cada día', () => {
  // L-V de 9 a 14 y de 16 a 20, sábado de 10 a 13: todo libre.
  const cfg = makeAvailabilityConfig({
    weekly: {
      '1': [{ start: '09:00', end: '14:00' }, { start: '16:00', end: '20:00' }],
      '2': [{ start: '09:00', end: '14:00' }, { start: '16:00', end: '20:00' }],
      '3': [{ start: '09:00', end: '14:00' }, { start: '16:00', end: '20:00' }],
      '4': [{ start: '09:00', end: '14:00' }, { start: '16:00', end: '20:00' }],
      '5': [{ start: '09:00', end: '14:00' }, { start: '16:00', end: '20:00' }],
      '6': [{ start: '10:00', end: '13:00' }],
      '7': [],
    },
  });
  const free = computeFreeSlots(cfg, [], { from: NOW, to: new Date(NOW.getTime() + 14 * 86_400_000) }, 30, NOW);
  /** Lo que ofrecería la herramienta de agenda con la consulta de la directiva. */
  const nextOffer = (query: NonNullable<ReturnType<typeof decide>['slotQuery']>) =>
    pickOfferSlots(free, MADRID, { date: query.date ?? undefined, partOfDay: query.partOfDay, excludeDates: query.excludeDates, excludeTimes: query.excludeTimes, nearTime: query.time });

  it('oferta «mañana 13:30 o pasado mañana 19:30» + «Mejor algo más tarde si puede ser»: mañana por la tarde sigue libre', () => {
    const TUE = offeredAt('2026-10-06T13:30');
    const WED = offeredAt('2026-10-07T19:30');
    const { directive } = turn('Mejor algo más tarde si puede ser', {
      history: [offerMsg('Tengo mañana a las 13:30 o pasado mañana a las 19:30. ¿Cuál te viene mejor?')],
      state: offer(TUE, WED),
    });
    expect(directive.kind).toBe('offer_slots');
    const next = nextOffer(directive.slotQuery!);
    expect(next.length).toBeGreaterThan(0);
    // Más tarde que el ofrecido ese día (pasado mañana no queda nada después de las 19:30) y, los demás días, que las 13:30.
    for (const s of next) {
      expect(hm(s.start) > '13:30').toBe(true);
      expect(localStamp(s.start).startsWith('2026-10-07')).toBe(false);
    }
    expect(next.some((s) => localStamp(s.start).startsWith('2026-10-06'))).toBe(true);
  });

  it('oferta «mañana 19:00 o pasado mañana 19:30» + «¿No tienes nada más tarde?»: le queda mañana a las 19:30', () => {
    const TUE = offeredAt('2026-10-06T19:00');
    const WED = offeredAt('2026-10-07T19:30');
    const { analysis, directive } = turn('¿No tienes nada más tarde?', {
      history: [offerMsg('Tengo mañana a las 19:00 o pasado mañana a las 19:30. ¿Cuál te viene mejor?')],
      state: offer(TUE, WED),
    });
    expect(analysis.rejectsOffer).toBe(true);
    const next = nextOffer(directive.slotQuery!);
    expect(next.map((s) => s.id)).toContain(offeredAt('2026-10-06T19:30').id);
    for (const s of next) expect(hm(s.start) > '19:00').toBe(true);
  });
});

// ───────────── S7. «A partir de las 6 estoy con los niños» ─────────────

describe('S7 · desde esa hora está ocupado: no se le ofrece a partir de ella', () => {
  it.each([
    ['Es que a partir de las 6 estoy con los niños', '2026-10-06T16:00', '2026-10-07T17:00', '18:00'],
    ['Yo a partir de las 7 entro a trabajar, tengo turno de noche', '2026-10-06T16:00', '2026-10-07T19:00', '19:00'],
  ])('«%s»: nunca se le ofrece desde esa hora', (text, a, b, busy) => {
    const A = offeredAt(a);
    const B = offeredAt(b);
    const { analysis, directive } = turn(text, { history: [offerMsg(`Tengo mañana a las ${hm(local(a))} o pasado mañana a las ${hm(local(b))}. ¿Cuál te viene mejor?`)], state: offer(A, B) });
    const excluded = directive.slotQuery?.excludeTimes ?? analysis.rejectedTimes ?? [];
    expect(timeIsExcluded(local(`2026-10-08T${busy}`), MADRID, excluded)).toBe(true);
    expect(timeIsExcluded(local('2026-10-08T16:00'), MADRID, excluded)).toBe(false);
    expect(directive.slotQuery?.time).not.toBe(busy);
  });

  it('«a partir de las 6 puedo» sigue siendo desde cuándo puede', () => {
    const { analysis } = turn('A partir de las 6 puedo', { history: [PROPOSAL], state: PROPOSED });
    expect(analysis.rejectedTimes).toEqual(['<18:00']);
  });
});
