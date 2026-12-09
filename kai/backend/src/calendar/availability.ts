/**
 * Cálculo de huecos libres REALES.
 * Huecos = horario semanal configurado − citas existentes − ocupado en el calendario externo
 *          − antelación mínima − días bloqueados.
 * Jarvis solo puede ofrecer horarios que salgan de aquí: nunca inventa disponibilidad.
 */
import { DateTime } from 'luxon';
import type { AvailabilityWeek } from '../lib/domain.js';

export interface AvailabilityConfig {
  timezone: string;
  weekly: AvailabilityWeek;
  slotMinutes: number;
  bufferMinutes: number;
  minNoticeMinutes: number;
  maxDaysAhead: number;
  blackoutDates: string[];
}

export interface Interval {
  start: Date;
  end: Date;
}

export interface Slot extends Interval {
  id: string;
}

export const slotId = (start: Date) => `slot_${Math.round(start.getTime() / 60_000)}`;
export const slotStartFromId = (id: string): Date | null => {
  const m = /^slot_(\d{6,})$/.exec(id);
  return m ? new Date(Number(m[1]) * 60_000) : null;
};

function parseHm(hm: string): { hour: number; minute: number } | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hm);
  if (!m) return null;
  const hour = Number(m[1]);
  const minute = Number(m[2]);
  if (hour > 24 || minute > 59) return null;
  return { hour, minute };
}

const overlaps = (a: Interval, b: Interval) => a.start < b.end && b.start < a.end;

/**
 * Rango de búsqueda de huecos recortado a lo que se puede reservar: desde ahora hasta `maxDaysAhead` días.
 * Sin rango, es exactamente ese intervalo. Si el rango pedido queda fuera, `from >= to` (no hay huecos).
 * Así ninguna consulta (tampoco una petición a la API con un rango de años) recorre más días de la cuenta.
 */
export function clampSlotRange(range: { from: Date; to: Date } | undefined, maxDaysAhead: number, now: Date = new Date()): { from: Date; to: Date } {
  const earliest = now.getTime();
  const latest = earliest + maxDaysAhead * 24 * 3600_000;
  const from = Math.max(range?.from.getTime() ?? earliest, earliest);
  const to = Math.min(range?.to.getTime() ?? latest, latest);
  return { from: new Date(from), to: new Date(to) };
}

export function computeFreeSlots(
  cfg: AvailabilityConfig,
  busy: Interval[],
  range: { from: Date; to: Date },
  durationMinutes: number,
  now: Date = new Date(),
): Slot[] {
  const tz = cfg.timezone;
  const earliest = new Date(now.getTime() + cfg.minNoticeMinutes * 60_000);
  const latest = new Date(now.getTime() + cfg.maxDaysAhead * 24 * 3600_000);
  const from = range.from > earliest ? range.from : earliest;
  const to = range.to < latest ? range.to : latest;
  if (from >= to) return [];

  const buffered = busy.map((b) => ({
    start: new Date(b.start.getTime() - cfg.bufferMinutes * 60_000),
    end: new Date(b.end.getTime() + cfg.bufferMinutes * 60_000),
  }));
  const blackout = new Set(cfg.blackoutDates);
  const step = Math.max(5, cfg.slotMinutes);
  const slots: Slot[] = [];

  let day = DateTime.fromJSDate(from).setZone(tz).startOf('day');
  const lastDay = DateTime.fromJSDate(to).setZone(tz).startOf('day');
  let guard = 0;
  while (day <= lastDay && guard++ < 400) {
    const iso = day.toISODate();
    const ranges = cfg.weekly[String(day.weekday) as keyof AvailabilityWeek] ?? [];
    if (iso && !blackout.has(iso)) {
      for (const r of ranges) {
        const s = parseHm(r.start);
        const e = parseHm(r.end);
        if (!s || !e) continue;
        let cursor = day.set({ hour: s.hour, minute: s.minute, second: 0, millisecond: 0 });
        const rangeEnd = e.hour === 24 ? day.plus({ days: 1 }) : day.set({ hour: e.hour, minute: e.minute, second: 0, millisecond: 0 });
        while (cursor.plus({ minutes: durationMinutes }) <= rangeEnd) {
          const start = cursor.toJSDate();
          const end = cursor.plus({ minutes: durationMinutes }).toJSDate();
          const candidate = { start, end };
          // Un hueco que empieza justo ahora ya no se puede reservar (ver slotStillBookable): no se ofrece.
          if (start >= from && start > earliest && start <= to && !buffered.some((b) => overlaps(candidate, b))) {
            slots.push({ id: slotId(start), start, end });
          }
          cursor = cursor.plus({ minutes: step });
        }
      }
    }
    day = day.plus({ days: 1 });
  }
  return slots.sort((a, b) => a.start.getTime() - b.start.getTime());
}

export type PartOfDay = 'morning' | 'afternoon' | 'evening' | 'any';

export function partOfDay(d: Date, tz: string): Exclude<PartOfDay, 'any'> {
  const h = DateTime.fromJSDate(d).setZone(tz).hour;
  if (h < 14) return 'morning';
  if (h < 19) return 'afternoon';
  return 'evening';
}

/**
 * Hora que el lead ha dicho que no puede, ya interpretada. Se escribe como texto (se guarda en el estado de la
 * conversación y la usan la estrategia, la herramienta de agenda y el motor de reglas):
 *  - “HH:mm” (esa hora), “<HH:mm” (no puede antes), “>HH:mm” (no puede después) o “HH:mm-HH:mm” (no puede entre esas
 *    horas; la segunda, sin incluir: “14:00-19:00” es la tarde);
 *  - con “YYYY-MM-DD ” delante, solo ese día (“2026-10-12 10:00”, “2026-10-12 <19:31”);
 *  - con “@Zona/Horaria” detrás, en la hora de esa zona: un lead de otro país que habla de la suya (“09:00@America/Mexico_City”).
 */
export interface ExcludedTime {
  date: string | null;
  kind: 'at' | 'before' | 'after' | 'range';
  time: string;
  /** Fin del rango (sin incluir), solo en `range`. */
  until?: string;
  zone: string | null;
}

const RX_EXCLUDED_TIME =
  /^(?:(\d{4}-\d{2}-\d{2}) )?(?:([<>])(\d{2}:\d{2})|(\d{2}:\d{2})-(\d{2}:\d{2})|(\d{2}:\d{2}))(?:@([A-Za-z_]+(?:\/[A-Za-z0-9_+-]+)*))?$/;

/** Interpreta una entrada de horas descartadas (ver ExcludedTime); null si no tiene un formato válido. */
export function parseExcludedTime(entry: string): ExcludedTime | null {
  const m = RX_EXCLUDED_TIME.exec(entry);
  if (!m) return null;
  const date = m[1] ?? null;
  const zone = m[7] ?? null;
  if (m[2]) return { date, kind: m[2] === '<' ? 'before' : 'after', time: m[3], zone };
  if (m[4]) return { date, kind: 'range', time: m[4], until: m[5], zone };
  return { date, kind: 'at', time: m[6], zone };
}

/** ¿Es una entrada válida de horas descartadas? */
export const isExcludedTimeEntry = (entry: unknown): entry is string => typeof entry === 'string' && parseExcludedTime(entry) !== null;

/**
 * ¿Cae el horario en una hora que el lead ha dicho que no puede? Cada entrada sigue el formato de ExcludedTime: “HH:mm”
 * (esa hora, cualquier día), “YYYY-MM-DD HH:mm” (esa hora, solo ese día), “<HH:mm” (no puede antes de esa hora),
 * “>HH:mm” (no puede después), “HH:mm-HH:mm” (no puede en ese rango), y “@zona” para leerla en otra zona horaria.
 */
export function timeIsExcluded(start: Date | string, tz: string, excludeTimes: string[]): boolean {
  const instant = typeof start === 'string' ? DateTime.fromISO(start) : DateTime.fromJSDate(start);
  return excludeTimes.some((t) => {
    const p = parseExcludedTime(t);
    if (!p) return false;
    const local = instant.setZone(p.zone ?? tz);
    if (!local.isValid) return false;
    if (p.date && p.date !== local.toISODate()) return false;
    const time = local.toFormat('HH:mm');
    if (p.kind === 'before') return time < p.time;
    if (p.kind === 'after') return time > p.time;
    if (p.kind === 'range') return time >= p.time && time < p.until!;
    return time === p.time;
  });
}

/**
 * Elige pocos huecos variados para ofrecer (no una lista enorme): por defecto 2–3,
 * repartidos en días/franjas distintas para que el lead elija fácil.
 */
export function pickOfferSlots(
  slots: Slot[],
  tz: string,
  opts: { date?: string; partOfDay?: PartOfDay; count?: number; after?: Date; before?: Date; excludeDates?: string[]; excludeTimes?: string[]; nearTime?: string } = {},
): Slot[] {
  const count = Math.min(Math.max(opts.count ?? 2, 1), 5);
  let pool = slots;
  if (opts.date) pool = pool.filter((s) => DateTime.fromJSDate(s.start).setZone(tz).toISODate() === opts.date);
  // Días que el lead ha dicho que no puede (“el lunes no puedo”) o cuyos horarios acaba de rechazar.
  if (opts.excludeDates?.length) pool = pool.filter((s) => !opts.excludeDates!.includes(DateTime.fromJSDate(s.start).setZone(tz).toISODate() ?? ''));
  // Horas que ha dicho que no puede (“a las 10 no puedo”, “no puedo antes de las 18:00”).
  if (opts.excludeTimes?.length) pool = pool.filter((s) => !timeIsExcluded(s.start, tz, opts.excludeTimes!));
  // «Una hora más tarde» / «un poco antes» que la llamada que ya tiene: solo horarios posteriores (o anteriores).
  if (opts.after) pool = pool.filter((s) => s.start.getTime() > opts.after!.getTime());
  if (opts.before) pool = pool.filter((s) => s.start.getTime() < opts.before!.getTime());
  if (opts.partOfDay && opts.partOfDay !== 'any') {
    const filtered = pool.filter((s) => partOfDay(s.start, tz) === opts.partOfDay);
    if (filtered.length) pool = filtered;
  }
  // Pide una hora concreta (“¿me podéis llamar a las 10?”): primero los huecos más cercanos a esa hora (y, a igual
  // distancia, los más próximos en el calendario).
  const near = /^(\d{1,2}):(\d{2})$/.exec(opts.nearTime ?? '');
  if (near) {
    const target = Number(near[1]) * 60 + Number(near[2]);
    const distance = (s: Slot) => {
      const local = DateTime.fromJSDate(s.start).setZone(tz);
      return Math.abs(local.hour * 60 + local.minute - target);
    };
    pool = [...pool].sort((a, b) => distance(a) - distance(b) || a.start.getTime() - b.start.getTime());
  }
  if (pool.length <= count) return near ? pool.sort((a, b) => a.start.getTime() - b.start.getTime()) : pool;
  const chosen: Slot[] = [];
  const seenKeys = new Set<string>();
  // 1ª pasada: franjas distintas (día + parte del día).
  for (const s of pool) {
    const key = `${DateTime.fromJSDate(s.start).setZone(tz).toISODate()}-${partOfDay(s.start, tz)}`;
    if (!seenKeys.has(key)) {
      seenKeys.add(key);
      chosen.push(s);
      if (chosen.length === count) break;
    }
  }
  // 2ª pasada: completar con huecos separados al menos 60 minutos.
  for (const s of pool) {
    if (chosen.length >= count) break;
    if (chosen.every((c) => Math.abs(c.start.getTime() - s.start.getTime()) >= 60 * 60_000)) chosen.push(s);
  }
  return chosen.sort((a, b) => a.start.getTime() - b.start.getTime());
}
