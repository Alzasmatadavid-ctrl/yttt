/** Valores de las medidas de ángulo y distancia en una pose. */
import type { AngleMeasure, DistanceMeasure, Id, Scenario } from '../core/model';
import type { ResolvedForce } from '../core/analysis';
import type { V2 } from '../core/vector';
import { add, angleBetween, angleOf, cross, distToLine, footOnLine, len, normalize, scale, sub } from '../core/vector';

export interface AngleValue {
  /** Valor (rad) o null si no se puede calcular. */
  value: number | null;
  /** Vértice donde se dibuja el arco. */
  at: V2 | null;
  /** Direcciones (rad) de los dos lados del ángulo, para dibujar el arco del menor giro. */
  from: number;
  to: number;
  desc: string;
}

export interface DistanceValue {
  value: number | null;
  p1: V2 | null;
  p2: V2 | null;
  desc: string;
}

const nodeName = (sc: Scenario, id: Id) => sc.nodes.find((n) => n.id === id)?.name ?? '?';
const segOf = (sc: Scenario, id: Id) => sc.segments.find((s) => s.id === id);

function segDir(sc: Scenario, pos: Map<Id, V2>, id: Id): { a: V2; b: V2; u: V2 } | null {
  const s = segOf(sc, id);
  if (!s) return null;
  const a = pos.get(s.a);
  const b = pos.get(s.b);
  if (!a || !b) return null;
  const d = sub(b, a);
  if (len(d) < 1e-12) return null;
  return { a, b, u: normalize(d) };
}

export function measureAngle(sc: Scenario, pos: Map<Id, V2>, resolved: ResolvedForce[], m: AngleMeasure): AngleValue {
  const none = (desc: string): AngleValue => ({ value: null, at: null, from: 0, to: 0, desc });
  if (m.kind === 'three') {
    const A = pos.get(m.a);
    const V = pos.get(m.vertex);
    const B = pos.get(m.b);
    const desc = `${nodeName(sc, m.a)} – ${nodeName(sc, m.vertex)} – ${nodeName(sc, m.b)}`;
    if (!A || !V || !B) return none(desc);
    const u = sub(A, V);
    const w = sub(B, V);
    if (len(u) < 1e-12 || len(w) < 1e-12) return none(desc);
    return { value: angleBetween(u, w), at: V, from: angleOf(u), to: angleOf(w), desc };
  }
  if (m.kind === 'segForce') {
    const sd = segDir(sc, pos, m.segmentId);
    const rf = resolved.find((r) => r.force.id === m.forceId);
    const desc = `${segOf(sc, m.segmentId)?.name ?? '?'} – ${rf?.force.name ?? '?'}`;
    if (!sd || !rf || !rf.point || !rf.dir) return none(desc);
    const fdir = rf.magnitude < 0 ? scale(rf.dir, -1) : rf.dir;
    return { value: angleBetween(sd.u, fdir), at: rf.point, from: angleOf(sd.u), to: angleOf(fdir), desc };
  }
  if (m.kind === 'segRef') {
    const sd = segDir(sc, pos, m.segmentId);
    const desc = `${segOf(sc, m.segmentId)?.name ?? '?'} respecto a la ${m.ref === 'horizontal' ? 'horizontal' : 'vertical'}`;
    if (!sd) return none(desc);
    const ref: V2 = m.ref === 'horizontal' ? [Math.sign(sd.u[0]) || 1, 0] : [0, Math.sign(sd.u[1]) || 1];
    return { value: angleBetween(sd.u, ref), at: sd.a, from: angleOf(ref), to: angleOf(sd.u), desc };
  }
  const s1 = segDir(sc, pos, m.a);
  const s2 = segDir(sc, pos, m.b);
  const desc = `${segOf(sc, m.a)?.name ?? '?'} – ${segOf(sc, m.b)?.name ?? '?'}`;
  if (!s1 || !s2) return none(desc);
  // Vértice: intersección de las dos rectas (si existe y no queda muy lejos); si no, el punto medio del primero.
  let at: V2 = scale(add(s1.a, s1.b), 0.5);
  const den = cross(s1.u, s2.u);
  if (Math.abs(den) > 1e-9) {
    const k = cross(sub(s2.a, s1.a), s2.u) / den;
    const P = add(s1.a, scale(s1.u, k));
    const span = Math.max(len(sub(s1.b, s1.a)), len(sub(s2.b, s2.a)));
    if (len(sub(P, s1.a)) < 3 * span) at = P;
  }
  return { value: angleBetween(s1.u, s2.u), at, from: angleOf(s1.u), to: angleOf(s2.u), desc };
}

export function measureDistance(sc: Scenario, pos: Map<Id, V2>, resolved: ResolvedForce[], m: DistanceMeasure): DistanceValue {
  if (m.kind === 'nodes') {
    const A = pos.get(m.a);
    const B = pos.get(m.b);
    const desc = `${nodeName(sc, m.a)} – ${nodeName(sc, m.b)}`;
    if (!A || !B) return { value: null, p1: null, p2: null, desc };
    return { value: len(sub(B, A)), p1: A, p2: B, desc };
  }
  if (m.kind === 'nodeForceLine') {
    const N = pos.get(m.nodeId);
    const rf = resolved.find((r) => r.force.id === m.forceId);
    const desc = `${nodeName(sc, m.nodeId)} – línea de acción de ${rf?.force.name ?? '?'}`;
    if (!N || !rf?.point || !rf.dir) return { value: null, p1: null, p2: null, desc };
    return { value: distToLine(N, rf.point, rf.dir), p1: N, p2: footOnLine(N, rf.point, rf.dir), desc };
  }
  const N = pos.get(m.nodeId);
  const sd = segDir(sc, pos, m.segmentId);
  const desc = `${nodeName(sc, m.nodeId)} – recta de ${segOf(sc, m.segmentId)?.name ?? '?'}`;
  if (!N || !sd) return { value: null, p1: null, p2: null, desc };
  return { value: distToLine(N, sd.a, sd.u), p1: N, p2: footOnLine(N, sd.a, sd.u), desc };
}
