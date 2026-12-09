/**
 * Cinemática plana: árbol de segmentos desde un nodo raíz, cinemática directa
 * con ángulos relativos, «drivers» (ángulos articulares a lo largo del recorrido)
 * y restricciones resueltas por mínimos cuadrados amortiguados (Levenberg–Marquardt).
 */
import type { Constraint, Driver, Id, JointConvention, Scenario } from './model';
import { DEFAULT_JOINT } from './model';
import type { V2 } from './vector';
import { add, angleBetween, angleOf, cross, fromAngle, normalize, scale, sub, wrapAngle, len } from './vector';

export interface Tree {
  root: Id | null;
  parentNode: Map<Id, Id>;
  parentSeg: Map<Id, Id>;
  segParent: Map<Id, Id>;
  segChild: Map<Id, Id>;
  childSegs: Map<Id, Id[]>;
  /** Segmentos del árbol en orden de anchura (padres antes que hijos). */
  order: Id[];
  inTree: Set<Id>;
  /** Segmentos fuera del árbol (cierran un bucle o están desconectados de la raíz). */
  looseSegs: Id[];
}

export function buildTree(sc: Scenario): Tree {
  const tree: Tree = {
    root: null,
    parentNode: new Map(),
    parentSeg: new Map(),
    segParent: new Map(),
    segChild: new Map(),
    childSegs: new Map(),
    order: [],
    inTree: new Set(),
    looseSegs: [],
  };
  const nodeIds = new Set(sc.nodes.map((n) => n.id));
  const root = sc.rootId && nodeIds.has(sc.rootId) ? sc.rootId : null;
  tree.root = root;
  const adj = new Map<Id, { seg: Id; other: Id }[]>();
  for (const s of sc.segments) {
    if (!nodeIds.has(s.a) || !nodeIds.has(s.b) || s.a === s.b) continue;
    if (!adj.has(s.a)) adj.set(s.a, []);
    if (!adj.has(s.b)) adj.set(s.b, []);
    adj.get(s.a)!.push({ seg: s.id, other: s.b });
    adj.get(s.b)!.push({ seg: s.id, other: s.a });
  }
  const used = new Set<Id>();
  if (root) {
    const queue: Id[] = [root];
    tree.inTree.add(root);
    while (queue.length) {
      const n = queue.shift()!;
      for (const { seg, other } of adj.get(n) ?? []) {
        if (used.has(seg)) continue;
        used.add(seg);
        if (tree.inTree.has(other)) {
          tree.looseSegs.push(seg);
          continue;
        }
        tree.inTree.add(other);
        tree.parentNode.set(other, n);
        tree.parentSeg.set(other, seg);
        tree.segParent.set(seg, n);
        tree.segChild.set(seg, other);
        if (!tree.childSegs.has(n)) tree.childSegs.set(n, []);
        tree.childSegs.get(n)!.push(seg);
        tree.order.push(seg);
        queue.push(other);
      }
    }
  }
  for (const s of sc.segments) if (!tree.segParent.has(s.id) && !tree.looseSegs.includes(s.id)) tree.looseSegs.push(s.id);
  return tree;
}

/** ¿Está `node` por debajo (lado distal) de `ancestor` en el árbol? */
export function isDescendant(tree: Tree, node: Id, ancestor: Id): boolean {
  let cur = tree.parentNode.get(node);
  let guard = 0;
  while (cur !== undefined && guard++ < 10000) {
    if (cur === ancestor) return true;
    cur = tree.parentNode.get(cur);
  }
  return false;
}

/** Conjunto de nodos distales a una articulación. */
export function descendants(tree: Tree, jointId: Id): Set<Id> {
  const out = new Set<Id>();
  const stack = [jointId];
  while (stack.length) {
    const n = stack.pop()!;
    for (const s of tree.childSegs.get(n) ?? []) {
      const c = tree.segChild.get(s)!;
      if (!out.has(c)) {
        out.add(c);
        stack.push(c);
      }
    }
  }
  return out;
}

export interface ResolvedDriver {
  driver: Driver;
  segId: Id;
  jointId: Id;
  conv: JointConvention;
}

export interface Kinematics {
  tree: Tree;
  base: Map<Id, V2>;
  L: Map<Id, number>;
  phi0: Map<Id, number>;
  rel0: Map<Id, number>;
  drivers: ResolvedDriver[];
  constraints: Constraint[];
  adjust: Id[];
  hasMotion: boolean;
  /** Problemas detectados en la definición del movimiento. */
  issues: string[];
}

export function jointConv(sc: Scenario, jointId: Id | null | undefined): JointConvention {
  const n = jointId ? sc.nodes.find((x) => x.id === jointId) : undefined;
  return n?.joint ?? DEFAULT_JOINT;
}

export function buildKinematics(sc: Scenario, tree: Tree = buildTree(sc)): Kinematics {
  const base = new Map<Id, V2>();
  for (const n of sc.nodes) base.set(n.id, [n.x, n.y]);
  const L = new Map<Id, number>();
  const phi0 = new Map<Id, number>();
  const rel0 = new Map<Id, number>();
  for (const s of tree.order) {
    const p = base.get(tree.segParent.get(s)!)!;
    const c = base.get(tree.segChild.get(s)!)!;
    const d = sub(c, p);
    L.set(s, len(d));
    phi0.set(s, angleOf(d));
  }
  for (const s of tree.order) {
    const p = tree.segParent.get(s)!;
    const ps = tree.parentSeg.get(p);
    rel0.set(s, ps ? phi0.get(s)! - phi0.get(ps)! : phi0.get(s)!);
  }
  const issues: string[] = [];
  const drivers: ResolvedDriver[] = [];
  for (const d of sc.motion.drivers) {
    if (!tree.segParent.has(d.segmentId)) {
      issues.push('Un driver usa un segmento que no está conectado a la raíz.');
      continue;
    }
    if (d.keys.length < 1) continue;
    const jointId = tree.segParent.get(d.segmentId)!;
    drivers.push({ driver: d, segId: d.segmentId, jointId, conv: jointConv(sc, jointId) });
  }
  const driven = new Set(drivers.map((d) => d.segId));
  const constraints = sc.motion.constraints.filter((c) => c.enabled && base.has(c.nodeId));
  const adjust: Id[] = [];
  for (const c of constraints)
    for (const s of c.adjust) if (tree.segParent.has(s) && !driven.has(s) && !adjust.includes(s)) adjust.push(s);
  if (constraints.length && !adjust.length) issues.push('Hay restricciones sin segmentos ajustables.');
  return {
    tree,
    base,
    L,
    phi0,
    rel0,
    drivers,
    constraints,
    adjust,
    hasMotion: drivers.length > 0,
    issues,
  };
}

/** Valor de un driver en t (interpolación lineal entre claves; constante fuera del intervalo). */
export function driverValue(d: Driver, t: number): number {
  const keys = [...d.keys].sort((a, b) => a.t - b.t);
  if (!keys.length) return 0;
  if (t <= keys[0].t) return keys[0].angle;
  const last = keys[keys.length - 1];
  if (t >= last.t) return last.angle;
  for (let i = 0; i < keys.length - 1; i++) {
    const k0 = keys[i];
    const k1 = keys[i + 1];
    if (t >= k0.t && t <= k1.t) {
      const u = k1.t === k0.t ? 0 : (t - k0.t) / (k1.t - k0.t);
      return k0.angle + (k1.angle - k0.angle) * u;
    }
  }
  return last.angle;
}

/** Cinemática directa con ángulos relativos/absolutos dados. */
export function forwardKinematics(
  km: Kinematics,
  rel: Map<Id, number>,
  abs: Map<Id, number>,
): Map<Id, V2> {
  const pos = new Map(km.base);
  const phi = new Map<Id, number>();
  const { tree } = km;
  for (const s of tree.order) {
    const p = tree.segParent.get(s)!;
    const c = tree.segChild.get(s)!;
    let ph: number;
    if (abs.has(s)) ph = abs.get(s)!;
    else {
      const ps = tree.parentSeg.get(p);
      const r = rel.has(s) ? rel.get(s)! : km.rel0.get(s)!;
      ph = ps ? phi.get(ps)! + r : r;
    }
    phi.set(s, ph);
    pos.set(c, add(pos.get(p)!, scale(fromAngle(ph), km.L.get(s)!)));
  }
  return pos;
}

function residuals(km: Kinematics, pos: Map<Id, V2>): number[] {
  const out: number[] = [];
  for (const c of km.constraints) {
    const p = pos.get(c.nodeId);
    if (!p) continue;
    const t = c.target;
    if (t.kind === 'x') out.push(p[0] - t.x);
    else if (t.kind === 'y') out.push(p[1] - t.y);
    else if (t.kind === 'point') out.push(p[0] - t.x, p[1] - t.y);
    else {
      const d = sub([t.x2, t.y2], [t.x1, t.y1]);
      if (len(d) < 1e-12) out.push(p[0] - t.x1, p[1] - t.y1);
      else out.push(cross(sub(p, [t.x1, t.y1]), normalize(d)));
    }
  }
  return out;
}

/** Resuelve A x = b (sistema denso pequeño) por eliminación gaussiana con pivoteo parcial. */
export function solveLinear(A: number[][], b: number[]): number[] | null {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]]);
  for (let c = 0; c < n; c++) {
    let piv = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[piv][c])) piv = r;
    if (Math.abs(M[piv][c]) < 1e-14) return null;
    [M[c], M[piv]] = [M[piv], M[c]];
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const f = M[r][c] / M[c][c];
      for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k];
    }
  }
  return M.map((row, i) => row[n] / row[i]);
}

export interface PoseResult {
  pos: Map<Id, V2>;
  /** Solución de las restricciones (ángulos relativos de km.adjust). */
  q: number[];
  residual: number;
  converged: boolean;
  driverAngles: Map<Id, number>;
}

/** Pose del modelo en la posición t (0..1) del recorrido. */
export function evaluatePose(km: Kinematics, t: number, warm?: number[]): PoseResult {
  const driverAngles = new Map<Id, number>();
  if (!km.hasMotion && !km.constraints.length) {
    return { pos: new Map(km.base), q: [], residual: 0, converged: true, driverAngles };
  }
  const rel = new Map<Id, number>();
  const abs = new Map<Id, number>();
  for (const d of km.drivers) {
    const v = driverValue(d.driver, t);
    driverAngles.set(d.driver.id, v);
    if (d.driver.mode === 'absolute') abs.set(d.segId, v);
    else rel.set(d.segId, d.conv.zeroOffset + d.conv.positiveSense * v);
  }
  const n = km.adjust.length;
  let q = km.adjust.map((s, i) => (warm && warm.length === n ? warm[i] : km.rel0.get(s)!));
  const evalQ = (qq: number[]) => {
    const r2 = new Map(rel);
    km.adjust.forEach((s, i) => r2.set(s, qq[i]));
    return forwardKinematics(km, r2, abs);
  };
  if (!n || !km.constraints.length) {
    const pos = forwardKinematics(km, rel, abs);
    return { pos, q, residual: 0, converged: true, driverAngles };
  }
  let pos = evalQ(q);
  let res = residuals(km, pos);
  let norm = Math.hypot(...res);
  let lambda = 1e-3;
  const h = 1e-7;
  for (let iter = 0; iter < 80 && norm > 1e-11; iter++) {
    const m = res.length;
    const J: number[][] = Array.from({ length: m }, () => new Array(n).fill(0));
    for (let j = 0; j < n; j++) {
      const qp = [...q];
      const qm = [...q];
      qp[j] += h;
      qm[j] -= h;
      const rp = residuals(km, evalQ(qp));
      const rm = residuals(km, evalQ(qm));
      for (let i = 0; i < m; i++) J[i][j] = (rp[i] - rm[i]) / (2 * h);
    }
    const JtJ = Array.from({ length: n }, (_, a) =>
      Array.from({ length: n }, (_, b) => J.reduce((acc, row) => acc + row[a] * row[b], 0)),
    );
    const Jtr = Array.from({ length: n }, (_, a) => J.reduce((acc, row, i) => acc + row[a] * res[i], 0));
    let improved = false;
    for (let tries = 0; tries < 12 && !improved; tries++) {
      const A = JtJ.map((row, a) => row.map((v, b) => (a === b ? v + lambda * (1 + v) : v)));
      const delta = solveLinear(
        A,
        Jtr.map((v) => -v),
      );
      if (!delta) {
        lambda *= 10;
        continue;
      }
      const qn = q.map((v, i) => v + delta[i]);
      const posN = evalQ(qn);
      const resN = residuals(km, posN);
      const normN = Math.hypot(...resN);
      if (normN < norm) {
        q = qn;
        pos = posN;
        res = resN;
        norm = normN;
        lambda = Math.max(lambda / 3, 1e-9);
        improved = true;
      } else lambda *= 4;
    }
    if (!improved) break;
  }
  return { pos, q, residual: norm, converged: norm < 1e-6, driverAngles };
}

/** Ángulo relativo actual (distal − proximal) del segmento s en una pose. */
export function relativeAngle(km: Kinematics, pos: Map<Id, V2>, segId: Id): number | null {
  const { tree } = km;
  const p = tree.segParent.get(segId);
  const c = tree.segChild.get(segId);
  if (!p || !c) return null;
  const phi = angleOf(sub(pos.get(c)!, pos.get(p)!));
  const ps = tree.parentSeg.get(p);
  if (!ps) return phi;
  const pp = tree.parentNode.get(p)!;
  const phiP = angleOf(sub(pos.get(p)!, pos.get(pp)!));
  return phi - phiP;
}

/** Segmento distal de referencia de una articulación (el del driver si existe). */
export function primaryChildSeg(sc: Scenario, km: Kinematics, jointId: Id): Id | null {
  const d = km.drivers.find((x) => x.jointId === jointId && x.driver.mode === 'joint');
  if (d) return d.segId;
  const kids = km.tree.childSegs.get(jointId) ?? [];
  if (!kids.length) return null;
  // Preferimos el segmento distal que no sea «hoja» decorativa: el primero creado.
  const order = sc.segments.map((s) => s.id);
  return [...kids].sort((a, b) => order.indexOf(a) - order.indexOf(b))[0];
}

export interface JointAngleInfo {
  /** Ángulo anatómico según la convención de la articulación (rad). */
  anatomical: number | null;
  /** Ángulo interno entre los dos segmentos que concurren (rad, 0..π). */
  interior: number | null;
}

export function jointAngles(sc: Scenario, km: Kinematics, pos: Map<Id, V2>, jointId: Id): JointAngleInfo {
  const seg = primaryChildSeg(sc, km, jointId);
  if (!seg) return { anatomical: null, interior: null };
  const conv = jointConv(sc, jointId);
  const rel = relativeAngle(km, pos, seg);
  const anatomical = rel === null ? null : wrapAngle(conv.positiveSense * (rel - conv.zeroOffset), conv.wrapCenter);
  const pp = km.tree.parentNode.get(jointId);
  const c = km.tree.segChild.get(seg)!;
  const J = pos.get(jointId)!;
  const interior = pp ? angleBetween(sub(pos.get(pp)!, J), sub(pos.get(c)!, J)) : null;
  return { anatomical, interior };
}
