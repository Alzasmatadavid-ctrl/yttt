/**
 * p7-resto-respuestas (revisión nº5 de regresiones, motor de reglas y control de calidad):
 *  - answerTo: «¿Me repites cuánto dura la llamada?» se contesta con la duración (pedir que repita un dato no es pedir
 *    que repita la pregunta), y una pregunta con «a las» que no habla de horas («¿El plan se adapta a las personas que
 *    trabajan a turnos?») recibe la respuesta honesta en vez de quedarse sin contestar;
 *  - el validador vuelve a rechazar los importes en singular escritos con letras («menos de un euro al día»), salvo la
 *    negación enfática «ni un euro».
 * Sin base de datos.
 */
import { describe, expect, it } from 'vitest';
import { RuleBasedSetterAgent } from '../../src/ai/setter/agents.js';
import type { Directive } from '../../src/ai/setter/strategy.js';
import { validateReply, type ValidationContext } from '../../src/ai/validation/output-validator.js';
import type { MessageRow } from '../../src/ai/context/context.js';
import { inbound, makeAppointment, makeBusinessContext, makeConversation, makeLead, makeLeadContext, makeValidationContext, NOW, outbound } from './factories.js';

const ASK_PROBLEM: Directive = { kind: 'ask_qualification', instruction: '', questionKey: 'problem', question: '¿Y qué crees que te está impidiendo conseguirlo ahora?' };
const UNSURE = /Eso te lo (?:puede concretar mejor|concreta) Álex(?: en la llamada de valoración)?; prefiero no decirte nada inexacto\./;

/** El lead escribe varios mensajes seguidos y Jarvis (motor de reglas) responde a cada uno con la misma directiva. */
async function talk(leadSays: string[], directive: Directive = ASK_PROBLEM, booked = false) {
  const history: MessageRow[] = [outbound('Hola, ¿qué tal?')];
  const replies: string[] = [];
  for (const said of leadSays) {
    const msg = inbound(said);
    history.push(msg);
    const out = await new RuleBasedSetterAgent().respond({
      biz: makeBusinessContext(),
      leadCtx: makeLeadContext({ lead: makeLead({ name: 'Pedro' }), upcomingAppointment: booked ? makeAppointment() : null }),
      convCtx: { conversation: makeConversation(), history: [...history], pendingInbound: [msg], kaiHasSpoken: true },
      state: {},
      directive,
      now: NOW,
      feedback: [],
      toolbox: null,
      mode: 'reply',
    });
    replies.push(out.text);
    history.push(outbound(out.text));
  }
  return replies;
}

describe('p7-resto · answerTo: pedir que repita un dato', () => {
  it('«¿Cuánto dura la llamada?» y después «¿Me repites cuánto dura la llamada?»: las dos veces con la duración', async () => {
    const [first, again] = await talk(['¿Cuánto dura la llamada?', '¿Me repites cuánto dura la llamada?']);
    expect(first).toMatch(/^La llamada de valoración dura 30 minutos\. ¿Y qué crees que te está impidiendo conseguirlo ahora\?$/);
    // La segunda vez se le recuerda con otras palabras (no el mismo texto con un «Vale.» delante).
    expect(again).toMatch(/^La llamada de valoración dura 30 minutos, como te decía\./);
  });

  it.each([
    ['¿Me repites cuánto dura la llamada?', /^La llamada de valoración dura 30 minutos\./],
    ['¿Me puedes repetir cuánto dura la llamada?', /^La llamada de valoración dura 30 minutos\./],
    ['¿Me repites si es online?', /^Es online\./],
    ['¿Me repites con quién es la llamada?', /^La llamada de valoración es con Álex\./],
    ['¿Me repites cuánto dura el programa?', /^Programa Transformación 12 semanas dura 12 semanas\.|dura 12 semanas\./],
  ])('«%s» → se contesta el dato', async (q, rx) => {
    const [text] = await talk([q]);
    expect(text).toMatch(rx);
    expect(text).not.toMatch(UNSURE);
  });

  it.each(['¿Me repites la pregunta?', '¿Me lo repites?', '¿Me puedes repetir la pregunta?', '¿Me repites qué me has preguntado?'])(
    '«%s» sigue siendo una aclaración: se le vuelve a plantear la pregunta, sin «eso te lo concreta Álex»',
    async (q) => {
      const [text] = await talk([q]);
      expect(text).not.toMatch(UNSURE);
      expect(text).toMatch(/¿Y qué crees que te está impidiendo conseguirlo ahora\?$/);
    },
  );
});

describe('p7-resto · answerTo: «a las» sin hora no es una pregunta de horarios', () => {
  it.each(['¿El plan se adapta a las personas que trabajan a turnos?', '¿Se adapta a las comidas que hago en el trabajo?'])(
    '«%s» → respuesta honesta (no se queda sin contestar)',
    async (q) => {
      const [text] = await talk([q]);
      expect(text).toMatch(UNSURE);
      expect(text).toMatch(/¿Y qué crees que te está impidiendo conseguirlo ahora\?$/);
    },
  );

  it.each(['¿La llamada es a las 18:00?', '¿Es a las 18:00?', '¿La llamada era a las seis?'])(
    'con la llamada agendada, «%s» sigue siendo una pregunta de hora (sin «prefiero no decirte nada inexacto»)',
    async (q) => {
      const [text] = await talk([q], { kind: 'post_booking', instruction: '' }, true);
      expect(text).not.toMatch(/prefiero no decirte nada inexacto/);
      expect(text).toMatch(/pasado mañana a las 18:00/);
    },
  );
});

describe('p7-resto · validador: importes en singular escritos con letras', () => {
  const ctx = (): ValidationContext => makeValidationContext({ factsText: 'Graduado en CAFYD.', allowedPricesCents: [14900], currencies: ['EUR'], leadText: '' });
  const ok = (text: string) => expect(validateReply(text, ctx()), text).toEqual({ ok: true, issues: [] });
  const rejectsPrice = (text: string) =>
    expect(
      validateReply(text, ctx()).issues.some((i) => /no coincide con ningún precio|moneda distinta a la configurada/.test(i)),
      text,
    ).toBe(true);

  it.each(['El programa te sale por menos de un euro al día.', 'Es menos de lo que gastas en un café: un euro al día.', 'Te sale a un dólar al día.', 'Te sale a cinco euros al día.', 'No te cuesta ni cinco euros al día.'])(
    '«%s» → importe no configurado',
    (text) => rejectsPrice(text),
  );

  it.each(['La llamada no te cuesta ni un euro. ¿Te encaja?', 'No te va a costar ni un dólar. ¿Te encaja?', 'Lo importante es llegar a un peso saludable. ¿Te encaja?'])(
    '«%s» → no es un importe',
    (text) => ok(text),
  );
});
