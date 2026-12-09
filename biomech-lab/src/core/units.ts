/**
 * Sistema de unidades. Internamente todo se calcula en SI:
 * metros, newtons, kilogramos, radianes y N·m.
 */

/** Gravedad estándar (m/s²), valor convencional definido por la CGPM (1901). */
export const G0 = 9.80665;
/** 1 lbf en N (0,45359237 kg × g₀). */
export const LBF = 0.45359237 * G0;

export type LengthUnit = 'm' | 'cm' | 'mm' | 'in';
export type ForceUnit = 'N' | 'kgf' | 'lbf';
export type TorqueUnit = 'N·m' | 'N·cm' | 'kgf·m' | 'kgf·cm' | 'lbf·ft' | 'lbf·in';
export type MassUnit = 'kg' | 'lb';
export type AngleUnit = 'deg' | 'rad';

export interface UnitSystem {
  length: LengthUnit;
  force: ForceUnit;
  torque: TorqueUnit;
  mass: MassUnit;
  angle: AngleUnit;
  decimalComma: boolean;
}

export const LENGTH_TO_M: Record<LengthUnit, number> = { m: 1, cm: 0.01, mm: 0.001, in: 0.0254 };
export const FORCE_TO_N: Record<ForceUnit, number> = { N: 1, kgf: G0, lbf: LBF };
export const MASS_TO_KG: Record<MassUnit, number> = { kg: 1, lb: 0.45359237 };
export const TORQUE_TO_NM: Record<TorqueUnit, number> = {
  'N·m': 1,
  'N·cm': 0.01,
  'kgf·m': G0,
  'kgf·cm': G0 * 0.01,
  'lbf·ft': LBF * 0.3048,
  'lbf·in': LBF * 0.0254,
};

const LENGTH_DIGITS: Record<LengthUnit, number> = { m: 3, cm: 1, mm: 0, in: 2 };
const FORCE_DIGITS: Record<ForceUnit, number> = { N: 1, kgf: 2, lbf: 1 };
const TORQUE_DIGITS: Record<TorqueUnit, number> = {
  'N·m': 2,
  'N·cm': 1,
  'kgf·m': 3,
  'kgf·cm': 1,
  'lbf·ft': 2,
  'lbf·in': 1,
};
const MASS_DIGITS: Record<MassUnit, number> = { kg: 2, lb: 1 };

export interface UnitPreset {
  id: string;
  label: string;
  units: Omit<UnitSystem, 'decimalComma'>;
}

export const UNIT_PRESETS: UnitPreset[] = [
  { id: 'metrico', label: 'Métrico (N, cm, N·m)', units: { length: 'cm', force: 'N', torque: 'N·m', mass: 'kg', angle: 'deg' } },
  { id: 'si', label: 'SI estricto (N, m, N·m)', units: { length: 'm', force: 'N', torque: 'N·m', mass: 'kg', angle: 'deg' } },
  { id: 'tecnico', label: 'Técnico (kgf, cm, kgf·cm)', units: { length: 'cm', force: 'kgf', torque: 'kgf·cm', mass: 'kg', angle: 'deg' } },
  { id: 'imperial', label: 'Imperial (lbf, in, lbf·ft)', units: { length: 'in', force: 'lbf', torque: 'lbf·ft', mass: 'lb', angle: 'deg' } },
];

export const DEFAULT_UNITS: UnitSystem = { ...UNIT_PRESETS[0].units, decimalComma: true };

// ---------- conversión ----------
export const lengthTo = (m: number, u: LengthUnit) => m / LENGTH_TO_M[u];
export const lengthFrom = (v: number, u: LengthUnit) => v * LENGTH_TO_M[u];
export const forceTo = (n: number, u: ForceUnit) => n / FORCE_TO_N[u];
export const forceFrom = (v: number, u: ForceUnit) => v * FORCE_TO_N[u];
export const massTo = (kg: number, u: MassUnit) => kg / MASS_TO_KG[u];
export const massFrom = (v: number, u: MassUnit) => v * MASS_TO_KG[u];
export const torqueTo = (nm: number, u: TorqueUnit) => nm / TORQUE_TO_NM[u];
export const torqueFrom = (v: number, u: TorqueUnit) => v * TORQUE_TO_NM[u];
export const angleTo = (r: number, u: AngleUnit) => (u === 'deg' ? (r * 180) / Math.PI : r);
export const angleFrom = (v: number, u: AngleUnit) => (u === 'deg' ? (v * Math.PI) / 180 : v);

// ---------- formato ----------
const MINUS = '−';

/** Formatea un número con separador decimal configurable y signo menos tipográfico. */
export function fmtNum(v: number, digits: number, decimalComma = true): string {
  if (!Number.isFinite(v)) return '—';
  let s = Math.abs(v) < 0.5 * Math.pow(10, -digits) ? (0).toFixed(digits) : v.toFixed(digits);
  if (s.startsWith('-')) s = MINUS + s.slice(1);
  return decimalComma ? s.replace('.', ',') : s;
}

/** Número para campos editables (sin signo tipográfico; con el separador elegido). */
export function fmtInput(v: number, digits: number, decimalComma = true): string {
  if (!Number.isFinite(v)) return '';
  const fixed = Number(v.toFixed(digits));
  const s = String(Object.is(fixed, -0) ? 0 : fixed);
  return decimalComma ? s.replace('.', ',') : s;
}

/** Interpreta texto numérico aceptando coma o punto y el signo menos tipográfico. */
export function parseNum(text: string): number | null {
  const s = text.trim().replace(/−/g, '-').replace(/\s/g, '').replace(',', '.');
  if (s === '' || s === '-' || s === '.') return null;
  if (!/^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(s)) return null;
  const v = Number(s);
  return Number.isFinite(v) ? v : null;
}

export const angleSymbol = (u: AngleUnit) => (u === 'deg' ? '°' : ' rad');

export function makeFormatter(units: UnitSystem) {
  const dc = units.decimalComma;
  return {
    units,
    num: (v: number, d = 2) => fmtNum(v, d, dc),
    length: (m: number, withUnit = true) =>
      fmtNum(lengthTo(m, units.length), LENGTH_DIGITS[units.length], dc) + (withUnit ? ` ${units.length}` : ''),
    force: (n: number, withUnit = true) =>
      fmtNum(forceTo(n, units.force), FORCE_DIGITS[units.force], dc) + (withUnit ? ` ${units.force}` : ''),
    torque: (nm: number, withUnit = true) =>
      fmtNum(torqueTo(nm, units.torque), TORQUE_DIGITS[units.torque], dc) + (withUnit ? ` ${units.torque}` : ''),
    mass: (kg: number, withUnit = true) =>
      fmtNum(massTo(kg, units.mass), MASS_DIGITS[units.mass], dc) + (withUnit ? ` ${units.mass}` : ''),
    angle: (r: number, withUnit = true) =>
      fmtNum(angleTo(r, units.angle), units.angle === 'deg' ? 1 : 3, dc) + (withUnit ? angleSymbol(units.angle) : ''),
    /** Longitud en metros con más precisión (para mostrar sustituciones en fórmulas). */
    meters: (m: number) => fmtNum(m, 4, dc) + ' m',
    newtons: (n: number) => fmtNum(n, 2, dc) + ' N',
    newtonMeters: (nm: number) => fmtNum(nm, 2, dc) + ' N·m',
    lengthDigits: LENGTH_DIGITS[units.length],
    forceDigits: FORCE_DIGITS[units.force],
    torqueDigits: TORQUE_DIGITS[units.torque],
    massDigits: MASS_DIGITS[units.mass],
  };
}
export type Formatter = ReturnType<typeof makeFormatter>;
