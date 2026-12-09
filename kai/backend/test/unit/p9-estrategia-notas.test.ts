/**
 * p9, notas que dejó el carril del analizador para la estrategia:
 *  - las horas descartadas se le explican a la IA en palabras («entre las 14:00 y las 19:00», «(hora de México)»),
 *    nunca con el formato interno («14:00-19:00», «@America/Mexico_City»);
 *  - con IA, que la hora (o la franja) que dice que no puede coincida con la de su llamada solo es moverla si la IA
 *    también entiende que pide moverla («es a las 5 no», «a las 7 no puedo entrenar» no lo son); sin IA, como siempre.
 */
import { describe, expect, it } from 'vitest';
import { decideDirective, type SetterState, type StrategyInput } from '../../src/ai/setter/strategy.js';
import { zonePlace } from '../../src/lib/time.js';
import { MEXICO, NOW, local, makeAnalysis, makeAppointment, makeBusinessContext, makeLead, makeLeadContext } from './factories.js';

function decide(analysis: StrategyInput['analysis'], state: SetterState = {}, appt?: Date) {
  return decideDirective({
    biz: makeBusinessContext(),
    leadCtx: makeLeadContext({ lead: makeLead(), upcomingAppointment: appt ? makeAppointment({ startsAt: appt }) : null }),
    state,
    analysis,
    kaiHasSpoken: true,
    now: NOW,
  });
}

describe('horas descartadas explicadas en palabras', () => {
  it('rango, otra zona horaria y un día concreto: en palabras, sin el formato interno', () => {
    const state: SetterState = {
      callProposedAt: '2026-10-05T09:00:00.000Z',
      rejectedTimes: ['14:00-19:00', '09:00@America/Mexico_City', '2026-10-07 <19:31', '>20:00'],
    };
    const d = decide(makeAnalysis({ flags: { wantsCall: true } }), state);
    expect(d.kind).toBe('offer_slots');
    expect(d.instruction).toContain('entre las 14:00 y las 19:00');
    expect(d.instruction).toContain(`a las 09:00 (hora de ${zonePlace(MEXICO)})`);
    expect(d.instruction).toContain('el miércoles 7 antes de las 19:31');
    expect(d.instruction).toContain('después de las 20:00');
    expect(d.instruction).not.toMatch(/\d{2}:\d{2}-\d{2}:\d{2}/);
    expect(d.instruction).not.toContain('@');
  });
});

describe('con IA, la hora de su llamada que «no puede» solo es moverla si pide moverla', () => {
  const appt = local('2026-10-07T17:00');

  it('IA sin pedir moverla + «17:00» descartada (la de su llamada): no se mueve', () => {
    const d = decide(makeAnalysis({ engine: 'llm', rejectedTimes: ['17:00'] }), {}, appt);
    expect(d.kind).not.toBe('reschedule');
  });

  it('IA sin pedir moverla + la tarde descartada (su llamada es por la tarde): no se mueve', () => {
    const d = decide(makeAnalysis({ engine: 'llm', rejectedPartOfDay: 'afternoon' }), {}, appt);
    expect(d.kind).not.toBe('reschedule');
  });

  it('IA que sí pide moverla + «17:00» descartada: se mueve', () => {
    const d = decide(makeAnalysis({ engine: 'llm', rejectedTimes: ['17:00'], flags: { wantsReschedule: true } }), {}, appt);
    expect(d.kind).toBe('reschedule');
  });

  it('sin IA, «17:00» descartada (la de su llamada) sigue siendo moverla', () => {
    const d = decide(makeAnalysis({ rejectedTimes: ['17:00'] }), {}, appt);
    expect(d.kind).toBe('reschedule');
  });
});
