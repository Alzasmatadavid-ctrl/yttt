/**
 * Herramientas que Jarvis puede usar durante una conversación.
 * Todas operan con datos REALES (agenda, citas) y quedan registradas para el control de calidad:
 * así el validador sabe exactamente qué horarios se ofrecieron y puede rechazar cualquier inventado.
 */
import type { HandoffReason, OfferedSlot } from '../../lib/domain.js';
import { HANDOFF_REASONS } from '../../lib/domain.js';
import { AppError, errorMessage } from '../../lib/errors.js';
import { humanSlotLabel } from '../../lib/time.js';
import { bookAppointment, cancelAppointment, getOfferableSlots, rescheduleAppointment, type Appointment } from '../../calendar/calendar.service.js';
import { isExcludedTimeEntry, partOfDay as partOfDayOf, slotStartFromId } from '../../calendar/availability.js';
import { updateConversationState } from '../../crm/conversations.service.js';
import { applyPipelineEvent } from '../../crm/leads.service.js';
import type { ToolDefinition } from '../providers/types.js';
import type { BusinessContext, ConversationRow, LeadContext } from '../context/context.js';

/** Franja del día en palabras (“por la mañana”). */
export const PART_ES: Record<string, string> = { morning: 'por la mañana', afternoon: 'por la tarde', evening: 'por la noche' };

export interface ToolRunRecord {
  name: string;
  input: Record<string, unknown>;
  ok: boolean;
  result: unknown;
}

const HANDOFF_KEYS = Object.keys(HANDOFF_REASONS) as HandoffReason[];

/** Herramientas que dependen del calendario conectado (Google, Calendly). */
const CALENDAR_TOOLS = ['get_available_slots', 'book_call', 'reschedule_call'];

/**
 * Lo que el objetivo del turno permite hacer con la agenda. Lo decide la estrategia, no la IA: así la IA no reserva
 * un horario que el lead aún no ha visto ni cancela una llamada que el lead no ha pedido cancelar.
 */
export interface ToolboxPolicy {
  /**
   * `slotQuery.excludeDates` y `slotQuery.excludeTimes`: días y horas que el lead ha descartado (“el lunes no puedo”, “a
   * las 10 no puedo”): get_available_slots no los ofrece aunque la IA no los pase.
   */
  directive: { kind: string; slotId?: string; slotQuery?: { excludeDates?: string[]; excludeTimes?: string[]; time?: string } };
  /** El lead ha pedido cancelar su llamada de forma explícita (permite cancel_call al moverla). */
  leadAskedToCancel?: boolean;
}

/** ¿Es un intento que la caja de herramientas no permitió en este turno? (no llegó a ejecutarse). */
export function isDeniedRecord(r: ToolRunRecord): boolean {
  return Boolean(r.result && typeof r.result === 'object' && (r.result as { denied?: unknown }).denied);
}

export const SETTER_TOOL_DEFINITIONS: ToolDefinition[] = [
  {
    name: 'get_available_slots',
    description:
      'Consulta la agenda REAL del entrenador y devuelve 2–3 horarios libres para la llamada, con su slot_id y una etiqueta lista para usar en el mensaje. Úsala siempre antes de mencionar cualquier horario.',
    inputSchema: {
      type: 'object',
      properties: {
        date: { anyOf: [{ type: 'string' }, { type: 'null' }], description: 'Día concreto en formato YYYY-MM-DD, o null para los próximos días.' },
        part_of_day: { type: 'string', enum: ['morning', 'afternoon', 'evening', 'any'], description: 'Franja preferida.' },
      },
      required: ['date', 'part_of_day'],
      additionalProperties: false,
    },
  },
  {
    name: 'book_call',
    description: 'Reserva la llamada en un horario que el lead ha elegido. Solo acepta slot_id devueltos por get_available_slots.',
    inputSchema: {
      type: 'object',
      properties: { slot_id: { type: 'string' } },
      required: ['slot_id'],
      additionalProperties: false,
    },
  },
  {
    name: 'reschedule_call',
    description: 'Mueve la llamada ya agendada del lead a un nuevo horario (slot_id de get_available_slots).',
    inputSchema: {
      type: 'object',
      properties: { slot_id: { type: 'string' } },
      required: ['slot_id'],
      additionalProperties: false,
    },
  },
  {
    name: 'cancel_call',
    description: 'Cancela la llamada agendada del lead. Úsala solo si el lead pide cancelar explícitamente y no quiere otro horario.',
    inputSchema: {
      type: 'object',
      properties: { reason: { type: 'string' } },
      required: ['reason'],
      additionalProperties: false,
    },
  },
  {
    name: 'request_human',
    description:
      'Pasa la conversación al entrenador/equipo y detiene a Jarvis en esta conversación. Úsala si el lead pide una persona, está enfadado, hay una cuestión médica relevante, una negociación compleja, un problema técnico o algo fuera de tu alcance.',
    inputSchema: {
      type: 'object',
      properties: {
        reason: { type: 'string', enum: HANDOFF_KEYS },
        detail: { type: 'string', description: 'Resumen breve para el entrenador.' },
      },
      required: ['reason', 'detail'],
      additionalProperties: false,
    },
  },
];

export class SetterToolbox {
  readonly records: ToolRunRecord[] = [];
  offeredThisTurn: OfferedSlot[] = [];
  booked: Appointment | null = null;
  /** La llamada agendada se canceló en este turno. */
  cancelled = false;
  bookingUrl: string | null = null;
  /** Etiqueta del horario cuyo enlace de reserva (Calendly) ya se dio en este turno. */
  private linkLabel: string | null = null;
  handoff: { reason: HandoffReason; detail: string } | null = null;
  private offeredAll: OfferedSlot[];
  /** Horarios ofrecidos en mensajes anteriores (el lead ya los ha visto y puede haber elegido uno). */
  private readonly offeredBefore: Set<string>;

  constructor(
    private readonly biz: BusinessContext,
    private readonly leadCtx: LeadContext,
    private readonly conversation: ConversationRow,
    /** Sin política (pruebas, herramientas internas), se permite todo. */
    private readonly policy?: ToolboxPolicy,
  ) {
    this.offeredAll = [...(conversation.state.offeredSlots ?? [])];
    this.offeredBefore = new Set(this.offeredAll.map((s) => s.id));
  }

  definitions(): ToolDefinition[] {
    return SETTER_TOOL_DEFINITIONS;
  }

  /** Horarios válidos para mencionar en el mensaje (ofrecidos que aún no han pasado + cita reservada). */
  allowedTimes(): Date[] {
    const now = Date.now();
    const times = [...this.offeredAll, ...this.offeredThisTurn].map((s) => new Date(s.start)).filter((d) => d.getTime() > now);
    if (this.booked) times.push(this.booked.startsAt);
    if (this.leadCtx.upcomingAppointment) times.push(this.leadCtx.upcomingAppointment.startsAt);
    return times;
  }

  allowedUrls(): string[] {
    const urls = [...this.offeredAll, ...this.offeredThisTurn].map((s) => s.bookingUrl).filter((u): u is string => Boolean(u));
    if (this.bookingUrl) urls.push(this.bookingUrl);
    if (this.booked?.meetingUrl) urls.push(this.booked.meetingUrl);
    if (this.leadCtx.upcomingAppointment?.meetingUrl) urls.push(this.leadCtx.upcomingAppointment.meetingUrl);
    return urls;
  }

  async run(name: string, input: Record<string, unknown>): Promise<{ content: string; isError: boolean }> {
    const denied = this.deniedReason(name, input);
    if (denied) {
      this.records.push({ name, input, ok: false, result: { error: denied, denied: true } });
      return { content: JSON.stringify({ error: denied }), isError: true };
    }
    try {
      const result = await this.dispatch(name, input);
      this.records.push({ name, input, ok: true, result });
      return { content: JSON.stringify(result), isError: false };
    } catch (err) {
      const message = err instanceof AppError ? err.message : errorMessage(err);
      // El calendario conectado no responde (token caducado o revocado, servicio caído): Jarvis no puede ofrecer ni
      // reservar horarios. La conversación pasa al entrenador para que alguien le escriba con opciones de verdad
      // (sale en «Pendientes» y no se programa el seguimiento automático).
      const calendarDown = err instanceof AppError && err.code === 'unavailable' && CALENDAR_TOOLS.includes(name);
      if (calendarDown) {
        this.handoff ??= {
          reason: 'technical_issue',
          detail: `${message} Jarvis no ha podido ${name === 'get_available_slots' ? 'ofrecerle horarios' : 'reservarle la llamada'}: revisa la conexión del calendario en Integraciones y escríbele con opciones.`.slice(0, 300),
        };
      }
      const result = calendarDown
        ? {
            error: message,
            calendar_unavailable: true,
            note: 'No se puede consultar la agenda ahora mismo. Dile que lo revisas con el entrenador y que le escribís con opciones; no inventes horarios ni digas que el hueco está ocupado.',
          }
        : { error: message };
      this.records.push({ name, input, ok: false, result });
      return { content: JSON.stringify(result), isError: true };
    }
  }

  /** Motivo por el que esta acción no se permite en este turno (o null si se puede hacer). */
  private deniedReason(name: string, input: Record<string, unknown>): string | null {
    if (!this.policy) return null;
    const { kind, slotId } = this.policy.directive;
    if (name === 'cancel_call') {
      if (kind === 'cancel_booking' || (kind === 'reschedule' && this.policy.leadAskedToCancel)) return null;
      return 'No canceles la llamada: el lead no ha pedido cancelarla. Si duda, pregúntale si prefiere cancelarla o moverla a otro día.';
    }
    if (name !== 'book_call' && name !== 'reschedule_call') return null;
    const slot = this.findOffered(String(input.slot_id ?? ''));
    // Un slot_id que no se ha ofrecido lo rechaza la propia herramienta (con su explicación).
    if (!slot) return null;
    if (kind === 'book_slot') {
      const chosen = slotId ? this.findOffered(slotId) : null;
      return chosen && chosen.id === slot.id ? null : 'Ese no es el horario que ha elegido el lead: reserva solo el que ha elegido.';
    }
    if (kind === 'offer_slots' || kind === 'reschedule') {
      // Solo si ya lo vio en un mensaje anterior: uno ofrecido en este mismo turno todavía no lo ha podido elegir.
      return this.offeredBefore.has(slot.id) ? null : 'No reserves todavía: el lead aún no ha visto este horario. Ofréceselo y espera a que te diga cuál prefiere.';
    }
    return 'No reserves ni muevas la llamada en este mensaje: el lead no ha elegido ningún horario.';
  }

  private async dispatch(name: string, input: Record<string, unknown>): Promise<unknown> {
    const { business } = this.biz;
    const lead = this.leadCtx.lead;
    switch (name) {
      case 'get_available_slots': {
        const date = typeof input.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input.date) ? input.date : undefined;
        const pod = input.part_of_day;
        const partOfDay = pod === 'morning' || pod === 'afternoon' || pod === 'evening' ? pod : 'any';
        // Solo los usa el motor de reglas al mover la llamada (“una hora más tarde”, “un poco antes”).
        const instant = (v: unknown) => (typeof v === 'string' && !Number.isNaN(Date.parse(v)) ? new Date(v) : undefined);
        const shift = { after: instant(input.later_than), before: instant(input.earlier_than) };
        // Días que el lead ha dicho que no puede (o cuyos horarios acaba de rechazar): no se le vuelven a ofrecer, la
        // pida la IA o el motor de reglas (este los pasa también en `exclude_dates`).
        const excludeDates = [...(this.policy?.directive.slotQuery?.excludeDates ?? []), ...(Array.isArray(input.exclude_dates) ? input.exclude_dates : [])].filter(
          (d): d is string => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d),
        );
        // Horas que el lead ha dicho que no puede (“a las 10 no puedo”, “no puedo antes de las 18:00”, “2026-10-12 <19:31”,
        // “09:00@America/Mexico_City” si habla de su hora): tampoco se le ofrecen.
        const excludeTimes = [...(this.policy?.directive.slotQuery?.excludeTimes ?? []), ...(Array.isArray(input.exclude_times) ? input.exclude_times : [])].filter(
          isExcludedTimeEntry,
        );
        // Hora concreta que pide el lead (“a las 10”): primero los huecos más cercanos a ella.
        const nearRaw = typeof input.near_time === 'string' ? input.near_time : this.policy?.directive.slotQuery?.time;
        const nearTime = nearRaw && /^\d{1,2}:\d{2}$/.test(nearRaw) ? nearRaw : undefined;
        let { offered } = await getOfferableSlots(business.id, lead, { date, partOfDay, count: 2, ...shift, excludeDates, excludeTimes, nearTime });
        let note: string | undefined;
        // Franjas en las que ese día sí quedan huecos, pero a horas que el lead ha dicho que no puede.
        let dayFreeParts: string[] = [];
        if (offered.length === 0 && date) {
          // ¿El día está completo o solo quedan huecos a horas que ha descartado? Decirle que no hay huecos sería falso.
          if (excludeTimes.length) {
            const blocked = await getOfferableSlots(business.id, lead, { date, count: 5, ...shift, excludeDates });
            dayFreeParts = [...new Set(blocked.offered.map((s) => partOfDayOf(new Date(s.start), blocked.timezone)))];
          }
          ({ offered } = await getOfferableSlots(business.id, lead, { partOfDay, count: 2, ...shift, excludeDates, excludeTimes, nearTime }));
          note = dayFreeParts.length
            ? `Ese día solo quedan huecos ${dayFreeParts.map((p) => PART_ES[p]).join(' y ')}, a horas que el lead ha dicho que no puede: díselo (no le digas que ese día no hay huecos). Estas son las alternativas más cercanas.`
            : 'No hay huecos ese día; estas son las alternativas más cercanas.';
        }
        if (offered.length === 0) {
          // Si no queda nada solo por lo que ha descartado o pedido (días, horas, «más tarde»), la agenda no está vacía:
          // se le dice y se le pregunta por otro día u otra hora, sin avisar al entrenador de que no hay huecos.
          const narrowed = excludeDates.length > 0 || excludeTimes.length > 0 || Boolean(shift.after || shift.before);
          if (narrowed && (await getOfferableSlots(business.id, lead, { count: 1 })).offered.length > 0) {
            return {
              slots: [],
              narrowed: true,
              note: 'No quedan huecos que encajen con lo que ha pedido o descartado el lead, pero la agenda sí tiene otros horarios. Díselo con naturalidad y pregúntale si le vendría bien otro día u otra hora; no le digas que la agenda está llena y no inventes horarios.',
            };
          }
          return { slots: [], note: 'No hay huecos libres en los próximos días. Dile que lo revisas con el entrenador y que le escribís con opciones; no inventes horarios.' };
        }
        this.offeredThisTurn.push(...offered);
        const merged = [...this.offeredAll.filter((s) => !offered.some((o) => o.id === s.id)), ...offered].slice(-8);
        this.offeredAll = merged;
        await updateConversationState(business.id, this.conversation.id, {
          offeredSlots: merged,
          lastOfferIds: offered.map((o) => o.id),
          offeredAt: new Date().toISOString(),
          callProposedAt: this.conversation.state.callProposedAt ?? new Date().toISOString(),
        });
        await applyPipelineEvent(business.id, lead.id, 'call_proposed');
        return {
          slots: offered.map((s) => ({ slot_id: s.id, label: s.label, ...(s.bookingUrl ? { booking_url: s.bookingUrl } : {}) })),
          ...(note ? { note } : {}),
          ...(dayFreeParts.length ? { day_free_parts: dayFreeParts } : {}),
          ...(this.biz.calendarProvider === 'calendly' ? { how_to_book: 'Cuando elija, llama a book_call y envíale el enlace de reserva que devuelva.' } : {}),
        };
      }
      case 'book_call': {
        // Idempotente: si ya se reservó en este turno (p. ej. la IA lo reintenta o el motor de reglas toma el relevo
        // tras un borrador fallido), se devuelve la misma reserva en vez de intentar ocupar otra vez el hueco.
        const already = this.existingBooking();
        if (already) return already;
        // Una cita por lead: si ya tiene una agendada, elegir otro horario es moverla.
        if (this.leadCtx.upcomingAppointment && !this.cancelled) {
          const moved = (await this.dispatch('reschedule_call', input)) as Record<string, unknown>;
          return { ...moved, rescheduled: true };
        }
        const slot = this.findOffered(String(input.slot_id ?? ''));
        if (!slot) throw new AppError(400, 'slot_not_offered', 'Ese slot_id no se ha ofrecido en esta conversación. Consulta get_available_slots primero.');
        if (this.biz.calendarProvider === 'calendly') {
          if (!slot.bookingUrl) throw new AppError(400, 'no_link', 'No hay enlace de reserva para ese horario.');
          this.bookingUrl = slot.bookingUrl;
          this.linkLabel = humanSlotLabel(slot.start, business.timezone, new Date(), this.leadTime());
          return { mode: 'link', label: this.linkLabel, booking_url: slot.bookingUrl, instructions: 'Envía este enlace al lead para que confirme la reserva en un clic. Aún NO está confirmada.' };
        }
        const appt = await bookAppointment({
          businessId: business.id,
          leadId: lead.id,
          conversationId: this.conversation.id,
          start: new Date(slot.start),
          bookedBy: 'kai',
          actor: { type: 'kai' },
          confirmationAlreadySent: true,
        });
        this.booked = appt;
        await updateConversationState(business.id, this.conversation.id, { offeredSlots: [], lastOfferIds: [], callAccepted: true });
        return { ok: true, confirmed: true, label: humanSlotLabel(appt.startsAt, business.timezone, new Date(), this.leadTime()), meeting_url: appt.meetingUrl ?? null };
      }
      case 'reschedule_call': {
        const already = this.existingBooking();
        if (already) return already;
        const upcoming = this.leadCtx.upcomingAppointment;
        if (!upcoming) throw new AppError(400, 'no_appointment', 'El lead no tiene ninguna llamada agendada.');
        const slot = this.findOffered(String(input.slot_id ?? ''));
        if (!slot) throw new AppError(400, 'slot_not_offered', 'Ese slot_id no se ha ofrecido. Consulta get_available_slots primero.');
        if (this.biz.calendarProvider === 'calendly') {
          this.bookingUrl = slot.bookingUrl ?? null;
          this.linkLabel = humanSlotLabel(slot.start, business.timezone, new Date(), this.leadTime());
          return { mode: 'link', label: this.linkLabel, booking_url: slot.bookingUrl, instructions: 'Envíale el enlace para reservar el nuevo horario y dile que puede cancelar la anterior desde el email de Calendly.' };
        }
        const appt = await rescheduleAppointment(business.id, upcoming.id, new Date(slot.start), { type: 'kai' }, 'kai');
        this.booked = appt;
        await updateConversationState(business.id, this.conversation.id, { offeredSlots: [], lastOfferIds: [] });
        return { ok: true, confirmed: true, label: humanSlotLabel(appt.startsAt, business.timezone, new Date(), this.leadTime()), meeting_url: appt.meetingUrl ?? null };
      }
      case 'cancel_call': {
        if (this.cancelled) return { ok: true, cancelled: true, already_cancelled: true };
        const upcoming = this.leadCtx.upcomingAppointment;
        if (!upcoming) throw new AppError(400, 'no_appointment', 'El lead no tiene ninguna llamada agendada.');
        if (upcoming.calendarProvider === 'calendly') return { ok: false, note: 'Las citas de Calendly se cancelan desde el enlace del email de confirmación de Calendly.' };
        await cancelAppointment(business.id, upcoming.id, { type: 'kai' }, String(input.reason ?? ''));
        this.cancelled = true;
        return { ok: true, cancelled: true };
      }
      case 'request_human': {
        const reason = HANDOFF_KEYS.includes(input.reason as HandoffReason) ? (input.reason as HandoffReason) : 'exceptional_request';
        this.handoff = { reason, detail: String(input.detail ?? '').slice(0, 300) };
        return { ok: true, note: 'La conversación pasará al entrenador después de este mensaje. Despídete brevemente.' };
      }
      default:
        throw new AppError(400, 'unknown_tool', `Herramienta desconocida: ${name}`);
    }
  }

  /** Reserva (o enlace de reserva) ya hecha en este turno, con el mismo formato que devuelve book_call. */
  private existingBooking(): Record<string, unknown> | null {
    const tz = this.biz.business.timezone;
    if (this.booked) {
      return { ok: true, confirmed: true, already_booked: true, label: humanSlotLabel(this.booked.startsAt, tz, new Date(), this.leadTime()), meeting_url: this.booked.meetingUrl ?? null };
    }
    if (this.bookingUrl && this.linkLabel) {
      return { mode: 'link', already_sent: true, label: this.linkLabel, booking_url: this.bookingUrl, instructions: 'Ya tienes el enlace de reserva de este turno: envíaselo al lead. Aún NO está confirmada.' };
    }
    return null;
  }

  /** Etiquetas de horarios que lee el lead: si escribe desde otro país, también con su hora (ver humanSlotLabel). */
  private leadTime(): { leadPhone: string | null } {
    const lead = this.leadCtx.lead;
    return { leadPhone: lead.whatsappId ?? lead.phone };
  }

  private findOffered(id: string): OfferedSlot | null {
    const found = [...this.offeredThisTurn, ...this.offeredAll].find((s) => s.id === id);
    if (found) return found;
    // Tolerancia: si el modelo cita un slot por su hora exacta y coincide con uno ofrecido.
    const start = slotStartFromId(id);
    if (!start) return null;
    return [...this.offeredThisTurn, ...this.offeredAll].find((s) => new Date(s.start).getTime() === start.getTime()) ?? null;
  }
}
