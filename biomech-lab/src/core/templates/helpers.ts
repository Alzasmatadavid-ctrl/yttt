import type {
  AnatomicalPlane,
  AngleMeasure,
  BNode,
  CameraView,
  Constraint,
  ConstraintTarget,
  Driver,
  Force,
  ForceAttachment,
  ForceDirection,
  ForceMagnitude,
  ForceType,
  Id,
  JointConvention,
  MuscleGroup,
  RefLine,
  Scenario,
} from '../model';
import { emptyScenario, FORCE_TYPE_INTERNAL } from '../model';
import type { V2 } from '../vector';
import { add, dist, fromAngle, rad, scale, sub, len, perpLeft, normalize } from '../vector';
import { G0 } from '../units';

export type ParamKind = 'length' | 'mass' | 'angle' | 'force' | 'ratio' | 'bool' | 'select';

export interface TemplateParam {
  key: string;
  label: string;
  kind: ParamKind;
  /** Valor por defecto en SI (m, kg, N); ángulos en grados. */
  default: number;
  min?: number;
  max?: number;
  step?: number;
  options?: { value: number; label: string }[];
  help?: string;
}

export interface ExerciseTemplate {
  id: string;
  name: string;
  /** Región corporal (Codo, Hombro, Rodilla y cadera…). */
  group: string;
  /** Plano anatómico del análisis. */
  plane: AnatomicalPlane;
  /** Posición de cámara recomendada para grabar o fotografiar el ejercicio. */
  camera: CameraView;
  /** Descripción de la vista del modelo. */
  viewText: string;
  /** Acción articular analizada. */
  action: string;
  /** Grupos musculares implicados. */
  muscles: { primary: string[]; synergists?: string[]; stabilizers?: string[] };
  /** Indicaciones para grabar o fotografiar el ejercicio desde la posición correcta. */
  cameraTips: string[];
  summary: string;
  params: TemplateParam[];
  build: (p: Record<string, number>) => Scenario;
}

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
export type AngleSpec = DistributiveOmit<AngleMeasure, 'id'>;

export const polar = (o: V2, angleDeg: number, L: number): V2 => add(o, scale(fromAngle(rad(angleDeg)), L));

export function conv(
  positiveLabel: string,
  negativeLabel: string,
  positiveSense: 1 | -1,
  zeroDeg: number,
  wrapDeg = 0,
  muscles?: { positive?: MuscleGroup; negative?: MuscleGroup },
): JointConvention {
  const c: JointConvention = { positiveLabel, negativeLabel, positiveSense, zeroOffset: rad(zeroDeg), wrapCenter: rad(wrapDeg) };
  if (muscles) c.muscles = { ...muscles };
  return c;
}

/** Intersección de dos circunferencias; devuelve la solución a la izquierda de c1→c2 si side = 1. */
export function circleIntersect(c1: V2, r1: number, c2: V2, r2: number, side: 1 | -1): V2 | null {
  const d = dist(c1, c2);
  if (d > r1 + r2 + 1e-12 || d < Math.abs(r1 - r2) - 1e-12 || d < 1e-12) return null;
  const a = (r1 * r1 - r2 * r2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, r1 * r1 - a * a));
  const u = normalize(sub(c2, c1));
  const m = add(c1, scale(u, a));
  return add(m, scale(perpLeft(u), side * h));
}

/** Bisección para f(x) = 0 en [a, b]. */
export function bisect(f: (x: number) => number, a: number, b: number, iters = 80): number {
  let fa = f(a);
  for (let i = 0; i < iters; i++) {
    const m = (a + b) / 2;
    const fm = f(m);
    if (fa * fm <= 0) b = m;
    else {
      a = m;
      fa = fm;
    }
  }
  return (a + b) / 2;
}

export const angDeg = (from: V2, to: V2) => (Math.atan2(to[1] - from[1], to[0] - from[0]) * 180) / Math.PI;

export interface ViewSpec {
  plane: AnatomicalPlane;
  camera: CameraView;
  text: string;
}

/** Constructor cómodo de escenarios para las plantillas. */
export class ScenarioBuilder {
  sc: Scenario;
  private ids = new Map<string, Id>();
  private P = new Map<string, V2>();
  constructor(name: string, view: ViewSpec, templateId: string, params: Record<string, number>) {
    this.sc = emptyScenario(name);
    this.sc.plane = view.text;
    this.sc.motionPlane = view.plane;
    this.sc.camera = view.camera;
    this.sc.templateId = templateId;
    this.sc.templateParams = { ...params };
  }
  id(key: string): Id {
    const v = this.ids.get(key);
    if (!v) throw new Error(`Clave desconocida: ${key}`);
    return v;
  }
  pos(key: string): V2 {
    return this.P.get(key)!;
  }
  private addNode(key: string, n: Omit<BNode, 'id'>): Id {
    const id = `${key}`;
    this.ids.set(key, id);
    this.P.set(key, [n.x, n.y]);
    this.sc.nodes.push({ id, ...n });
    return id;
  }
  joint(key: string, name: string, p: V2, joint?: JointConvention): Id {
    return this.addNode(key, { name, kind: 'joint', x: p[0], y: p[1], joint });
  }
  point(key: string, name: string, p: V2): Id {
    return this.addNode(key, { name, kind: 'point', x: p[0], y: p[1] });
  }
  seg(key: string, name: string, a: string, b: string): Id {
    const id = `s-${key}`;
    this.ids.set(`seg:${key}`, id);
    this.sc.segments.push({ id, name, a: this.id(a), b: this.id(b) });
    return id;
  }
  segId(key: string): Id {
    return this.id(`seg:${key}`);
  }
  force(
    key: string,
    name: string,
    type: ForceType,
    attach: ForceAttachment,
    dir: ForceDirection,
    mag: ForceMagnitude,
  ): Id {
    const id = `f-${key}`;
    this.ids.set(`force:${key}`, id);
    const f: Force = { id, name, type, internal: FORCE_TYPE_INTERNAL[type], attach, dir, mag, showLine: true };
    this.sc.forces.push(f);
    return id;
  }
  forceId(key: string): Id {
    return this.id(`force:${key}`);
  }
  driver(segKey: string, mode: Driver['mode'], keys: [number, number][]): void {
    this.sc.motion.drivers.push({
      id: `d-${segKey}`,
      segmentId: this.segId(segKey),
      mode,
      keys: keys.map(([t, a]) => ({ t, angle: rad(a) })),
    });
  }
  constraint(name: string, nodeKey: string, target: ConstraintTarget, adjust: string[]): void {
    const c: Constraint = {
      id: `c-${nodeKey}`,
      name,
      nodeId: this.id(nodeKey),
      target,
      adjust: adjust.map((k) => this.segId(k)),
      enabled: true,
    };
    this.sc.motion.constraints.push(c);
  }
  ref(name: string, a: V2, b: V2): void {
    const r: RefLine = { id: `r-${this.sc.refs.length + 1}`, name, x1: a[0], y1: a[1], x2: b[0], y2: b[1] };
    this.sc.refs.push(r);
  }
  angle(m: AngleSpec): void {
    this.sc.angles.push({ id: `a-${this.sc.angles.length + 1}`, ...m } as AngleMeasure);
  }
  /** Silueta orientativa: grosor por segmento (m) y cabeza. */
  silhouette(
    widths: Record<string, number>,
    head?: { node: string; awayFrom?: string; dist: number; r: number },
    ellipse?: { node: string; rx: number; ry: number },
  ): void {
    const w: Record<Id, number> = {};
    for (const [k, v] of Object.entries(widths)) w[this.segId(k)] = v;
    this.sc.silhouette = {
      widths: w,
      head: head ? { nodeId: this.id(head.node), awayFromId: head.awayFrom ? this.id(head.awayFrom) : undefined, dist: head.dist, r: head.r } : undefined,
      ellipse: ellipse ? { nodeId: this.id(ellipse.node), rx: ellipse.rx, ry: ellipse.ry } : undefined,
    };
  }
  finish(opts: {
    root: string;
    analysisJoint: string;
    analysisForce?: string;
    displayJoint?: string | null;
    startLabel: string;
    endLabel: string;
    mainLoadN: number;
    notes: string;
    /** Dirección en la imagen del eje corporal principal (°): superior, o anterior en la vista cenital. */
    guideAngle?: number;
  }): Scenario {
    const sc = this.sc;
    sc.rootId = this.id(opts.root);
    sc.analysis.jointId = this.id(opts.analysisJoint);
    sc.analysis.forceId = opts.analysisForce ? this.forceId(opts.analysisForce) : sc.forces[0]?.id ?? null;
    sc.motion.displayJointId = opts.displayJoint ? this.id(opts.displayJoint) : null;
    sc.motion.startLabel = opts.startLabel;
    sc.motion.endLabel = opts.endLabel;
    sc.forceScale = opts.mainLoadN > 0 ? 0.22 / opts.mainLoadN : 0.002;
    sc.notes = opts.notes;
    const j = this.pos(opts.analysisJoint);
    sc.guides = { x: j[0], y: j[1], angle: rad(opts.guideAngle ?? 90) };
    return sc;
  }
}

export const weight = (kg: number) => kg * G0;
export const onSeg = (segmentId: Id, t: number, offset = 0): ForceAttachment => ({ kind: 'segment', segmentId, t, offset });
export const atNode = (nodeId: Id): ForceAttachment => ({ kind: 'node', nodeId });
export const DOWN: ForceDirection = { kind: 'absolute', angle: -Math.PI / 2 };
export const UP: ForceDirection = { kind: 'absolute', angle: Math.PI / 2 };
export const mass = (kg: number, factor = 1): ForceMagnitude => ({ kind: 'mass', mass: kg, factor });
export const vlen = len;
