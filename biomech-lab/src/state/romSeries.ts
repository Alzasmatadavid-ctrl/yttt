/**
 * Series del recorrido (ROM) listas para dibujar: valores por muestra, eje x
 * (ángulo articular mostrado o % del recorrido), máximos, cambios de signo y
 * tramos en los que trabaja cada grupo muscular.
 */
import type { Id, JointConvention, MuscleGroup, Scenario } from '../core/model';
import type { RomData } from '../core/rom';
import type { RomMetric } from './store';
import { jointConv } from '../core/kinematics';

export interface RomSeries {
  id: string;
  label: string;
  /** Una muestra por punto del ROM (null = no disponible en esa posición). */
  values: (number | null)[];
  /** Serie principal (más gruesa). */
  main?: boolean;
  /** Fuerza interna (se dibuja discontinua). */
  internal?: boolean;
}

export type QtyKindForMetric = 'torque' | 'length' | 'angle' | 'force';

export const METRIC_INFO: Record<RomMetric, { label: string; short: string; qty: QtyKindForMetric; help: string }> = {
  external: {
    label: 'Momento externo',
    short: 'M externo',
    qty: 'torque',
    help: 'Momento de cada fuerza externa respecto al eje (M = r × F) y su suma, con signo (+ antihorario).',
  },
  internal: {
    label: 'Momento interno necesario',
    short: 'M interno',
    qty: 'torque',
    help: 'Momento que deben producir los músculos para el equilibrio estático: M interno = −Σ M externos.',
  },
  arm: {
    label: 'Brazo de momento',
    short: 'd⊥',
    qty: 'length',
    help: 'Distancia perpendicular del eje a la línea de acción de cada fuerza.',
  },
  rlen: {
    label: 'Distancia al eje',
    short: '|r|',
    qty: 'length',
    help: 'Distancia del eje al punto de aplicación. No es el brazo de momento salvo que F sea perpendicular a r.',
  },
  theta: {
    label: 'Ángulo r–F',
    short: 'θ',
    qty: 'angle',
    help: 'Ángulo entre el vector posición r y la fuerza F. d⊥ = |r| · sen θ.',
  },
  force: {
    label: 'Fuerza',
    short: 'F',
    qty: 'force',
    help: 'Magnitud de cada fuerza; las resueltas por equilibrio cambian a lo largo del recorrido.',
  },
  angle: {
    label: 'Ángulos articulares',
    short: 'Ángulo',
    qty: 'angle',
    help: 'Ángulo anatómico de cada articulación según su convención.',
  },
};

/** Eje x del gráfico: ángulo de la articulación mostrada si es monótono, o % del recorrido. */
export interface RomAxis {
  kind: 'angle' | 'percent';
  /** Valor x de cada muestra (rad para ángulo; 0..1 para %). */
  x: number[];
  label: string;
}

export function romAxis(sc: Scenario, rom: RomData): RomAxis {
  const pct: RomAxis = { kind: 'percent', x: rom.points.map((p) => p.t), label: 'Recorrido (%)' };
  const jid = sc.motion.displayJointId;
  if (!jid) return pct;
  const xs = rom.points.map((p) => p.joints[jid]?.anatomical ?? null);
  if (xs.some((v) => v === null)) return pct;
  const v = xs as number[];
  // Sólo si el ángulo es estrictamente monótono (si no, el gráfico se plegaría sobre sí mismo).
  const inc = v.every((x, i) => i === 0 || x > v[i - 1] + 1e-9);
  const dec = v.every((x, i) => i === 0 || x < v[i - 1] - 1e-9);
  if (!inc && !dec) return pct;
  const name = sc.nodes.find((n) => n.id === jid)?.name ?? 'Articulación';
  return { kind: 'angle', x: v, label: `${name}: ángulo` };
}

export function romSeries(sc: Scenario, rom: RomData, jointId: Id, metric: RomMetric): RomSeries[] {
  const out: RomSeries[] = [];
  const pts = rom.points;
  if (metric === 'angle') {
    for (const n of sc.nodes.filter((x) => x.kind === 'joint')) {
      out.push({ id: n.id, label: n.name, values: pts.map((p) => p.joints[n.id]?.anatomical ?? null), main: n.id === jointId });
    }
    return out;
  }
  if (metric === 'internal') {
    out.push({ id: 'internal', label: 'Momento interno necesario', values: pts.map((p) => p.joints[jointId]?.requiredInternal ?? null), main: true });
    return out;
  }
  const forces = sc.forces.filter((f) => pts.some((p) => p.joints[jointId]?.forces[f.id]?.included));
  for (const f of forces) {
    const values = pts.map((p) => {
      const v = p.joints[jointId]?.forces[f.id];
      if (!v || !v.valid || !v.included) return null;
      switch (metric) {
        case 'external':
          return v.Mz;
        case 'arm':
          return v.momentArm;
        case 'rlen':
          return v.rLen;
        case 'theta':
          return v.thetaRF;
        case 'force':
          return v.F;
        default:
          return null;
      }
    });
    if (metric === 'external' && f.internal) continue;
    out.push({ id: f.id, label: f.name, values, internal: f.internal });
  }
  if (metric === 'external') {
    out.unshift({ id: 'net', label: 'Momento externo neto', values: pts.map((p) => p.joints[jointId]?.externalNet ?? null), main: true });
  }
  return out;
}

export interface Extreme {
  index: number;
  value: number;
}

/** Máximo del valor absoluto de una serie. */
export function absMax(values: (number | null)[]): Extreme | null {
  let best: Extreme | null = null;
  values.forEach((v, i) => {
    if (v === null) return;
    if (!best || Math.abs(v) > Math.abs(best.value)) best = { index: i, value: v };
  });
  return best;
}

/** Posiciones (índice fraccionario interpolado) donde la serie cambia de signo. */
export function zeroCrossings(values: (number | null)[], eps = 1e-6): number[] {
  const out: number[] = [];
  for (let i = 1; i < values.length; i++) {
    const a = values[i - 1];
    const b = values[i];
    if (a === null || b === null) continue;
    if ((a > eps && b < -eps) || (a < -eps && b > eps)) out.push(i - 1 + a / (a - b));
  }
  return out;
}

export interface MuscleBand {
  /** Índices de muestra inicial y final (inclusive). */
  from: number;
  to: number;
  /** Signo del momento interno necesario en el tramo. */
  sign: 1 | -1;
  /** Acción que debe producir la musculatura (según la convención de la articulación). */
  action: string;
  group: MuscleGroup | null;
}

/**
 * Tramos del recorrido según el grupo muscular que debe generar el momento interno.
 * El momento interno actúa sobre la parte distal, así que su acción anatómica es la
 * del signo de Mint · sentido positivo de la articulación.
 */
export function muscleBands(sc: Scenario, rom: RomData, jointId: Id): MuscleBand[] {
  const conv: JointConvention = jointConv(sc, jointId);
  const bands: MuscleBand[] = [];
  let cur: MuscleBand | null = null;
  rom.points.forEach((p, i) => {
    const m = p.joints[jointId]?.requiredInternal ?? 0;
    if (Math.abs(m) < 1e-6) {
      cur = null;
      return;
    }
    const positive = Math.sign(m) * conv.positiveSense > 0;
    const sign: 1 | -1 = positive ? 1 : -1;
    if (cur && cur.sign === sign && cur.to === i - 1) cur.to = i;
    else {
      cur = {
        from: i,
        to: i,
        sign,
        action: positive ? conv.positiveLabel : conv.negativeLabel,
        group: (positive ? conv.muscles?.positive : conv.muscles?.negative) ?? null,
      };
      bands.push(cur);
    }
  });
  return bands;
}
