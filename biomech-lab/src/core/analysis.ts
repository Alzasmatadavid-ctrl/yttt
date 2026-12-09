/**
 * Análisis de momentos (torques) respecto a un eje articular en el plano.
 *
 *   r = P − O                (vector posición: del eje al punto de aplicación)
 *   M = r × F = rx·Fy − ry·Fx (componente z; + antihorario)
 *   d⊥ = |r × û|             (brazo de momento: distancia perpendicular del eje a la línea de acción)
 *   |M| = F · d⊥ = |r| · F · sen θ
 *
 * El brazo de momento NO es |r| ni la longitud del segmento: sólo coinciden si F ⟂ r.
 */
import type { Force, Id, JointConvention, Scenario } from './model';
import { FORCE_TYPE_LABEL } from './model';
import type { Kinematics, Tree } from './kinematics';
import { isDescendant, jointConv } from './kinematics';
import type { V2 } from './vector';
import { add, angleBetween, angleOf, cross, distToLine, footOnLine, fromAngle, len, lerp, normalize, perpLeft, scale, sub } from './vector';
import { G0 } from './units';

export type Side = 'distal' | 'proximal' | 'joint' | 'unknown';

export interface ResolvedForce {
  force: Force;
  point: V2 | null;
  dir: V2 | null;
  /** Magnitud en N (si se resuelve por equilibrio puede salir negativa: sentido opuesto al definido). */
  magnitude: number;
  known: boolean;
  status: 'ok' | 'warning' | 'error';
  message?: string;
  /** Ángulo absoluto del segmento sobre el que actúa (si procede). */
  segAngle: number | null;
  /** Segmento usado para el ángulo de aplicación. */
  segId: Id | null;
  equilibrium?: { pivotId: Id; scope: 'subtree' | 'all'; otherMoment: number; unitMoment: number };
}

const EPS = 1e-9;

function segmentDirAngle(pos: Map<Id, V2>, sc: Scenario, segId: Id): number | null {
  const s = sc.segments.find((x) => x.id === segId);
  if (!s) return null;
  const a = pos.get(s.a);
  const b = pos.get(s.b);
  if (!a || !b) return null;
  const d = sub(b, a);
  if (len(d) < EPS) return null;
  return angleOf(d);
}

/** Ángulo del segmento orientado de proximal a distal (del padre al hijo en el árbol). */
function outwardSegAngle(pos: Map<Id, V2>, sc: Scenario, tree: Tree, segId: Id): number | null {
  const p = tree.segParent.get(segId);
  const c = tree.segChild.get(segId);
  if (p && c) {
    const d = sub(pos.get(c)!, pos.get(p)!);
    return len(d) < EPS ? null : angleOf(d);
  }
  return segmentDirAngle(pos, sc, segId);
}

/** Lado de la articulación sobre el que actúa una fuerza (diagrama de sólido libre del lado distal). */
export function forceSide(tree: Tree, sc: Scenario, f: Force, jointId: Id): Side {
  if (!tree.inTree.has(jointId)) return 'unknown';
  const a = f.attach;
  if (a.kind === 'free') return 'unknown';
  if (a.kind === 'node') {
    if (a.nodeId === jointId) return 'joint';
    if (!tree.inTree.has(a.nodeId)) return 'unknown';
    return isDescendant(tree, a.nodeId, jointId) ? 'distal' : 'proximal';
  }
  const seg = sc.segments.find((s) => s.id === a.segmentId);
  if (!seg) return 'unknown';
  const parent = tree.segParent.get(seg.id);
  if (!parent) return 'unknown';
  return parent === jointId || isDescendant(tree, parent, jointId) ? 'distal' : 'proximal';
}

export const includeKey = (jointId: Id, forceId: Id) => `${jointId}|${forceId}`;

export function isIncluded(tree: Tree, sc: Scenario, f: Force, jointId: Id): { included: boolean; auto: boolean; side: Side } {
  const side = forceSide(tree, sc, f, jointId);
  const auto = side !== 'proximal';
  const o = sc.analysis.include[includeKey(jointId, f.id)];
  return { included: o === undefined ? auto : o, auto, side };
}

/** Punto de aplicación, dirección y magnitud de todas las fuerzas en una pose (incluye las de equilibrio). */
export function resolveForces(sc: Scenario, tree: Tree, pos: Map<Id, V2>): ResolvedForce[] {
  const out: ResolvedForce[] = sc.forces.map((f) => {
    const r: ResolvedForce = { force: f, point: null, dir: null, magnitude: 0, known: false, status: 'ok', segAngle: null, segId: null };
    // Punto de aplicación
    const a = f.attach;
    if (a.kind === 'node') {
      r.point = pos.get(a.nodeId) ?? null;
      if (!r.point) {
        r.status = 'error';
        r.message = 'El nodo de aplicación no existe.';
      }
      const ps = tree.parentSeg.get(a.nodeId);
      if (ps) r.segId = ps;
    } else if (a.kind === 'segment') {
      const s = sc.segments.find((x) => x.id === a.segmentId);
      const pa = s ? pos.get(s.a) : undefined;
      const pb = s ? pos.get(s.b) : undefined;
      if (!s || !pa || !pb) {
        r.status = 'error';
        r.message = 'El segmento de aplicación no existe.';
      } else {
        let p = lerp(pa, pb, a.t);
        if (a.offset) {
          const d = sub(pb, pa);
          if (len(d) > EPS) p = add(p, scale(perpLeft(normalize(d)), a.offset));
        }
        r.point = p;
        r.segId = s.id;
      }
    } else r.point = [a.x, a.y];
    if (r.segId) r.segAngle = outwardSegAngle(pos, sc, tree, r.segId);
    // Dirección
    const d = f.dir;
    if (d.kind === 'absolute') r.dir = fromAngle(d.angle);
    else if (d.kind === 'toward') {
      const target = pos.get(d.nodeId);
      if (!target) {
        r.status = 'error';
        r.message = 'Falta el nodo hacia el que se dirige la fuerza.';
      } else if (r.point) {
        const v = sub(target, r.point);
        if (len(v) < 1e-6) {
          r.status = 'error';
          r.message = 'El punto de aplicación coincide con el nodo de destino: dirección indefinida.';
        } else r.dir = normalize(v);
      }
    } else {
      const segId = d.segmentId ?? (a.kind === 'segment' ? a.segmentId : r.segId);
      const ang = segId ? segmentDirAngle(pos, sc, segId) : null;
      if (ang === null) {
        r.status = 'error';
        r.message = 'La dirección relativa necesita un segmento de referencia.';
      } else r.dir = fromAngle(ang + d.angle);
    }
    // Magnitud conocida
    if (f.mag.kind === 'force') {
      r.magnitude = f.mag.value;
      r.known = true;
    } else if (f.mag.kind === 'mass') {
      r.magnitude = f.mag.mass * G0 * f.mag.factor;
      r.known = true;
    }
    if (r.known && r.magnitude === 0 && r.status === 'ok') {
      r.status = 'warning';
      r.message = 'Introduce la magnitud de la fuerza.';
    }
    return r;
  });

  const momentAbout = (rf: ResolvedForce, P: V2) =>
    rf.point && rf.dir ? cross(sub(rf.point, P), scale(rf.dir, rf.magnitude)) : 0;

  const solve = (rf: ResolvedForce, P: V2, others: ResolvedForce[], scope: 'subtree' | 'all', pivotId: Id) => {
    if (!rf.point || !rf.dir) return;
    const other = others.reduce((acc, o) => acc + momentAbout(o, P), 0);
    const unit = cross(sub(rf.point, P), rf.dir);
    rf.equilibrium = { pivotId, scope, otherMoment: other, unitMoment: unit };
    if (Math.abs(unit) < 1e-9) {
      if (Math.abs(other) < 1e-9) {
        rf.magnitude = 0;
        rf.known = true;
        rf.status = 'warning';
        rf.message = 'No hay momento que equilibrar en esta posición (F = 0).';
      } else {
        rf.status = 'error';
        rf.message = 'Su línea de acción pasa por el eje: no puede equilibrar el momento (brazo de momento nulo).';
      }
      return;
    }
    rf.magnitude = -other / unit;
    rf.known = true;
    if (rf.magnitude < -1e-9) {
      rf.status = 'warning';
      rf.message =
        rf.force.type === 'muscle'
          ? 'Resultado negativo: el músculo tendría que empujar. Este músculo no puede equilibrar ese momento (actuaría su antagonista).'
          : 'Resultado negativo: la fuerza tendría que actuar en sentido contrario al definido.';
    }
  };

  // Fase B: reacciones (equilibrio de todo el sistema respecto a un pivote).
  for (const rf of out) {
    const m = rf.force.mag;
    if (m.kind !== 'equilibrium' || m.scope !== 'all') continue;
    const P = pos.get(m.pivotNodeId);
    if (!P) {
      rf.status = 'error';
      rf.message = 'Falta el nodo pivote del equilibrio.';
      continue;
    }
    const others = out.filter((o) => o !== rf && o.known && !o.force.internal && o.force.mag.kind !== 'equilibrium');
    solve(rf, P, others, 'all', m.pivotNodeId);
  }
  // Fase C: fuerzas resueltas por equilibrio de la parte distal de una articulación (músculos).
  for (const rf of out) {
    const m = rf.force.mag;
    if (m.kind !== 'equilibrium' || m.scope !== 'subtree') continue;
    const P = pos.get(m.pivotNodeId);
    if (!P) {
      rf.status = 'error';
      rf.message = 'Falta la articulación de referencia del equilibrio.';
      continue;
    }
    const others = out.filter(
      (o) =>
        o !== rf &&
        o.known &&
        !(o.force.mag.kind === 'equilibrium' && o.force.mag.scope === 'subtree') &&
        isIncluded(tree, sc, o.force, m.pivotNodeId).included,
    );
    solve(rf, P, others, 'subtree', m.pivotNodeId);
    const side = forceSide(tree, sc, rf.force, m.pivotNodeId);
    if (side === 'proximal' && rf.status === 'ok') {
      rf.status = 'warning';
      rf.message = 'Esta fuerza se aplica en el lado proximal de la articulación de equilibrio.';
    }
  }
  return out;
}

export interface ForceMoment {
  forceId: Id;
  name: string;
  typeLabel: string;
  internal: boolean;
  included: boolean;
  autoIncluded: boolean;
  side: Side;
  status: ResolvedForce['status'];
  message?: string;
  valid: boolean;
  /** Magnitud (N). */
  F: number;
  Fvec: V2;
  point: V2;
  dir: V2;
  /** Vector posición r = P − O (m). */
  r: V2;
  /** Distancia del eje al punto de aplicación |r| (m). */
  rLen: number;
  /** Brazo de momento d⊥ (m). */
  momentArm: number;
  /** Pie de la perpendicular desde el eje sobre la línea de acción. */
  foot: V2;
  /** Ángulo entre r y F (rad, 0..π). */
  thetaRF: number;
  /** Momento con signo (N·m), r × F. */
  Mz: number;
  /** Ángulo entre la fuerza y el eje longitudinal del segmento de aplicación (rad, 0..π). */
  applicationAngle: number | null;
  /** Hacia qué acción tiende el momento: 'positive' | 'negative' | 'none'. */
  tendency: 'positive' | 'negative' | 'none';
  equilibrium?: ResolvedForce['equilibrium'];
}

export interface JointAnalysis {
  jointId: Id;
  O: V2;
  conv: JointConvention;
  forces: ForceMoment[];
  externalNet: number;
  internalNet: number;
  net: number;
  /** Momento interno necesario para el equilibrio estático: −Σ M externos. */
  requiredInternal: number;
}

export function analyzeJoint(
  sc: Scenario,
  tree: Tree,
  pos: Map<Id, V2>,
  resolved: ResolvedForce[],
  jointId: Id,
): JointAnalysis | null {
  const O = pos.get(jointId);
  if (!O) return null;
  const conv = jointConv(sc, jointId);
  const forces: ForceMoment[] = [];
  for (const rf of resolved) {
    const inc = isIncluded(tree, sc, rf.force, jointId);
    const valid = !!(rf.point && rf.dir && rf.known && rf.status !== 'error');
    const point = rf.point ?? O;
    const dir = rf.dir ?? [1, 0];
    const F = valid ? rf.magnitude : 0;
    const Fvec = scale(dir, F);
    const r = sub(point, O);
    const rLen = len(r);
    const Mz = valid ? cross(r, Fvec) : 0;
    const momentArm = distToLine(O, point, dir);
    const foot = footOnLine(O, point, dir);
    const thetaRF = rLen > 1e-9 && Math.abs(F) > 1e-12 ? angleBetween(r, Fvec) : 0;
    const applicationAngle = rf.segAngle !== null && Math.abs(F) > 1e-12 ? angleBetween(fromAngle(rf.segAngle), Fvec) : null;
    let tendency: ForceMoment['tendency'] = 'none';
    if (Math.abs(Mz) > 1e-9) {
      const s = Math.sign(Mz) * conv.positiveSense * (inc.side === 'proximal' ? -1 : 1);
      tendency = s > 0 ? 'positive' : 'negative';
    }
    forces.push({
      forceId: rf.force.id,
      name: rf.force.name,
      typeLabel: FORCE_TYPE_LABEL[rf.force.type],
      internal: rf.force.internal,
      included: inc.included,
      autoIncluded: inc.auto,
      side: inc.side,
      status: rf.status,
      message: rf.message,
      valid,
      F,
      Fvec,
      point,
      dir,
      r,
      rLen,
      momentArm,
      foot,
      thetaRF,
      Mz,
      applicationAngle,
      tendency,
      equilibrium: rf.equilibrium,
    });
  }
  const used = forces.filter((f) => f.included && f.valid);
  const externalNet = used.filter((f) => !f.internal).reduce((a, f) => a + f.Mz, 0);
  const internalNet = used.filter((f) => f.internal).reduce((a, f) => a + f.Mz, 0);
  return {
    jointId,
    O,
    conv,
    forces,
    externalNet,
    internalNet,
    net: externalNet + internalNet,
    requiredInternal: -externalNet,
  };
}

/** Etiqueta anatómica del sentido de un momento aplicado sobre la parte distal. */
export function tendencyLabel(conv: JointConvention, Mz: number): string {
  if (Math.abs(Mz) < 1e-9) return 'Sin tendencia de giro';
  const positive = Math.sign(Mz) * conv.positiveSense > 0;
  return positive ? conv.positiveLabel : conv.negativeLabel;
}

/** Sentido geométrico de un momento plano. */
export function rotationLabel(Mz: number): string {
  if (Math.abs(Mz) < 1e-9) return 'nulo';
  return Mz > 0 ? 'antihorario (+z, saliente del plano)' : 'horario (−z, entrante en el plano)';
}

export function jointIds(sc: Scenario): Id[] {
  return sc.nodes.filter((n) => n.kind === 'joint').map((n) => n.id);
}

export type { Kinematics };
