/**
 * Operaciones de edición sobre un escenario (se aplican sobre el borrador de immer
 * dentro de `updateScenario`). Mantienen la coherencia del modelo: al borrar un
 * elemento se eliminan también las referencias que dependen de él.
 */
import type { BNode, Force, Id, NodeKind, Scenario, Segment } from '../core/model';
import { DEFAULT_JOINT, uid } from '../core/model';
import type { Tree } from '../core/kinematics';
import { buildKinematics, buildTree, descendants, jointAngles } from '../core/kinematics';
import type { V2 } from '../core/vector';
import { angleOf, rotateAround, sub, len, add, scale, normalize } from '../core/vector';
import type { Selection } from './store';

// ───────── nombres ─────────
export function nextName(base: string, existing: string[]): string {
  let i = 1;
  const set = new Set(existing);
  while (set.has(`${base} ${i}`)) i++;
  return `${base} ${i}`;
}

export const nodeName = (sc: Scenario, id: Id | null | undefined) => sc.nodes.find((n) => n.id === id)?.name ?? '—';
export const segName = (sc: Scenario, id: Id | null | undefined) => sc.segments.find((s) => s.id === id)?.name ?? '—';
export const forceName = (sc: Scenario, id: Id | null | undefined) => sc.forces.find((f) => f.id === id)?.name ?? '—';

// ───────── pose base ─────────
/** ¿La pose mostrada difiere de la pose base guardada? */
export function poseDiffers(sc: Scenario, pos: Map<Id, V2>, tol = 1e-9): boolean {
  for (const n of sc.nodes) {
    const p = pos.get(n.id);
    if (p && (Math.abs(p[0] - n.x) > tol || Math.abs(p[1] - n.y) > tol)) return true;
  }
  return false;
}

/**
 * Copia la pose mostrada en la pose base. No cambia el movimiento: los drivers fijan
 * los ángulos de sus segmentos, las restricciones se vuelven a resolver y los demás
 * segmentos mantienen el mismo ángulo relativo en todo el recorrido.
 */
export function bakePose(sc: Scenario, pos: Map<Id, V2>): void {
  for (const n of sc.nodes) {
    const p = pos.get(n.id);
    if (p) {
      n.x = p[0];
      n.y = p[1];
    }
  }
}

// ───────── creación ─────────
export function addNode(sc: Scenario, kind: NodeKind, p: V2, name?: string): Id {
  const id = uid(kind === 'joint' ? 'art' : 'pt');
  const node: BNode = {
    id,
    name: name ?? nextName(kind === 'joint' ? 'Articulación' : 'Punto', sc.nodes.map((n) => n.name)),
    kind,
    x: p[0],
    y: p[1],
  };
  if (kind === 'joint') node.joint = { ...DEFAULT_JOINT };
  sc.nodes.push(node);
  if (!sc.rootId) sc.rootId = id;
  if (kind === 'joint' && !sc.analysis.jointId) sc.analysis.jointId = id;
  return id;
}

/** Crea un segmento entre dos nodos (no duplica ni une un nodo consigo mismo). */
export function addSegment(sc: Scenario, a: Id, b: Id, name?: string): Id | null {
  if (a === b) return null;
  if (sc.segments.some((s) => (s.a === a && s.b === b) || (s.a === b && s.b === a))) return null;
  const id = uid('seg');
  const seg: Segment = { id, name: name ?? nextName('Segmento', sc.segments.map((s) => s.name)), a, b };
  sc.segments.push(seg);
  // Un punto que pasa a unir dos segmentos es, por definición, una articulación.
  for (const nid of [a, b]) {
    const n = sc.nodes.find((x) => x.id === nid);
    const degree = sc.segments.filter((s) => s.a === nid || s.b === nid).length;
    if (n && n.kind === 'point' && degree >= 2) {
      n.kind = 'joint';
      n.joint = n.joint ?? { ...DEFAULT_JOINT };
      if (n.name.startsWith('Punto ')) n.name = nextName('Articulación', sc.nodes.map((x) => x.name));
      if (!sc.analysis.jointId) sc.analysis.jointId = n.id;
    }
  }
  return id;
}

export function addForce(sc: Scenario, f: Omit<Force, 'id' | 'name'> & { name?: string }): Id {
  const id = uid('f');
  sc.forces.push({ ...f, id, name: f.name ?? nextName('Fuerza', sc.forces.map((x) => x.name)) });
  if (!sc.analysis.forceId) sc.analysis.forceId = id;
  return id;
}

export function setNodeKind(sc: Scenario, id: Id, kind: NodeKind): void {
  const n = sc.nodes.find((x) => x.id === id);
  if (!n) return;
  n.kind = kind;
  if (kind === 'joint') n.joint = n.joint ?? { ...DEFAULT_JOINT };
  else {
    if (sc.analysis.jointId === id) sc.analysis.jointId = sc.nodes.find((x) => x.kind === 'joint' && x.id !== id)?.id ?? null;
    if (sc.motion.displayJointId === id) sc.motion.displayJointId = null;
  }
}

// ───────── borrado en cascada ─────────
function removeForces(sc: Scenario, pred: (f: Force) => boolean) {
  const gone = new Set(sc.forces.filter(pred).map((f) => f.id));
  if (!gone.size) return;
  sc.forces = sc.forces.filter((f) => !gone.has(f.id));
  sc.angles = sc.angles.filter((a) => !(a.kind === 'segForce' && gone.has(a.forceId)));
  sc.distances = sc.distances.filter((d) => !(d.kind === 'nodeForceLine' && gone.has(d.forceId)));
  if (sc.analysis.forceId && gone.has(sc.analysis.forceId)) sc.analysis.forceId = sc.forces[0]?.id ?? null;
  for (const k of Object.keys(sc.analysis.include)) if (gone.has(k.split('|')[1])) delete sc.analysis.include[k];
}

function removeSegments(sc: Scenario, ids: Set<Id>) {
  if (!ids.size) return;
  sc.segments = sc.segments.filter((s) => !ids.has(s.id));
  removeForces(
    sc,
    (f) => (f.attach.kind === 'segment' && ids.has(f.attach.segmentId)) || (f.dir.kind === 'relative' && !!f.dir.segmentId && ids.has(f.dir.segmentId)),
  );
  sc.angles = sc.angles.filter(
    (a) => !((a.kind === 'segForce' || a.kind === 'segRef') && ids.has(a.segmentId)) && !(a.kind === 'segSeg' && (ids.has(a.a) || ids.has(a.b))),
  );
  sc.distances = sc.distances.filter((d) => !(d.kind === 'nodeSegmentLine' && ids.has(d.segmentId)));
  sc.motion.drivers = sc.motion.drivers.filter((d) => !ids.has(d.segmentId));
  for (const c of sc.motion.constraints) c.adjust = c.adjust.filter((s) => !ids.has(s));
  if (sc.silhouette) for (const id of ids) delete sc.silhouette.widths[id];
}

export function deleteNode(sc: Scenario, id: Id): void {
  const node = sc.nodes.find((n) => n.id === id);
  if (!node) return;
  const neighbours = sc.segments.filter((s) => s.a === id || s.b === id).map((s) => (s.a === id ? s.b : s.a));
  removeSegments(sc, new Set(sc.segments.filter((s) => s.a === id || s.b === id).map((s) => s.id)));
  removeForces(
    sc,
    (f) =>
      (f.attach.kind === 'node' && f.attach.nodeId === id) ||
      (f.dir.kind === 'toward' && f.dir.nodeId === id) ||
      (f.mag.kind === 'equilibrium' && f.mag.pivotNodeId === id),
  );
  sc.nodes = sc.nodes.filter((n) => n.id !== id);
  sc.angles = sc.angles.filter((a) => !(a.kind === 'three' && (a.a === id || a.vertex === id || a.b === id)));
  sc.distances = sc.distances.filter((d) => !((d.kind === 'nodes' && (d.a === id || d.b === id)) || (d.kind !== 'nodes' && d.nodeId === id)));
  sc.motion.constraints = sc.motion.constraints.filter((c) => c.nodeId !== id);
  if (sc.rootId === id) sc.rootId = neighbours.find((n) => sc.nodes.some((x) => x.id === n)) ?? sc.nodes[0]?.id ?? null;
  if (sc.analysis.jointId === id) sc.analysis.jointId = sc.nodes.find((n) => n.kind === 'joint')?.id ?? null;
  if (sc.motion.displayJointId === id) sc.motion.displayJointId = null;
  if (sc.silhouette?.head?.nodeId === id || sc.silhouette?.head?.awayFromId === id) delete sc.silhouette.head;
  if (sc.silhouette?.ellipse?.nodeId === id) delete sc.silhouette.ellipse;
}

export function deleteSelection(sc: Scenario, sel: Selection): void {
  switch (sel.kind) {
    case 'node':
      return deleteNode(sc, sel.id);
    case 'segment':
      return removeSegments(sc, new Set([sel.id]));
    case 'force':
      return removeForces(sc, (f) => f.id === sel.id);
    case 'angle':
      sc.angles = sc.angles.filter((a) => a.id !== sel.id);
      return;
    case 'distance':
      sc.distances = sc.distances.filter((d) => d.id !== sel.id);
      return;
    case 'ref':
      sc.refs = sc.refs.filter((r) => r.id !== sel.id);
      return;
    case 'constraint':
      sc.motion.constraints = sc.motion.constraints.filter((c) => c.id !== sel.id);
      return;
    case 'driver':
      sc.motion.drivers = sc.motion.drivers.filter((d) => d.id !== sel.id);
      return;
    case 'media':
      sc.media = null;
      return;
    case 'guides':
      sc.guides = null;
      return;
  }
}

// ───────── geometría de la pose base ─────────
/** Gira un nodo y todo lo que cuelga de él alrededor de `pivot` (en la pose base). */
export function rotateSubtree(sc: Scenario, tree: Tree, nodeId: Id, pivot: V2, angle: number, from?: Map<Id, V2>): void {
  const ids = new Set([nodeId, ...descendants(tree, nodeId)]);
  for (const n of sc.nodes) {
    if (!ids.has(n.id)) continue;
    const p0 = from?.get(n.id) ?? ([n.x, n.y] as V2);
    const p = rotateAround(p0, pivot, angle);
    n.x = p[0];
    n.y = p[1];
  }
}

/** Traslada un nodo y todo lo que cuelga de él (en la pose base). */
export function translateSubtree(sc: Scenario, tree: Tree, nodeId: Id, d: V2): void {
  const ids = new Set([nodeId, ...descendants(tree, nodeId)]);
  for (const n of sc.nodes)
    if (ids.has(n.id)) {
      n.x += d[0];
      n.y += d[1];
    }
}

/** Cambia la longitud de un segmento desplazando su extremo distal con todo lo que cuelga de él. */
export function setSegmentLength(sc: Scenario, segId: Id, L: number): void {
  const tree = buildTree(sc);
  const seg = sc.segments.find((s) => s.id === segId);
  if (!seg || !(L > 0)) return;
  const parent = tree.segParent.get(segId) ?? seg.a;
  const child = tree.segChild.get(segId) ?? seg.b;
  const P = sc.nodes.find((n) => n.id === parent)!;
  const C = sc.nodes.find((n) => n.id === child)!;
  const d = sub([C.x, C.y], [P.x, P.y]);
  const cur = len(d);
  const u: V2 = cur > 1e-12 ? normalize(d) : [1, 0];
  const target = add([P.x, P.y], scale(u, L));
  const delta = sub(target, [C.x, C.y]);
  if (tree.segChild.has(segId)) translateSubtree(sc, tree, child, delta);
  else {
    C.x += delta[0];
    C.y += delta[1];
  }
}

/** Fija el ángulo absoluto de un segmento (rad, desde +x) girando su parte distal. */
export function setSegmentAngle(sc: Scenario, segId: Id, angle: number): void {
  const tree = buildTree(sc);
  const seg = sc.segments.find((s) => s.id === segId);
  if (!seg) return;
  const parent = tree.segParent.get(segId) ?? seg.a;
  const child = tree.segChild.get(segId) ?? seg.b;
  const P = sc.nodes.find((n) => n.id === parent)!;
  const C = sc.nodes.find((n) => n.id === child)!;
  const cur = angleOf(sub([C.x, C.y], [P.x, P.y]));
  if (tree.segChild.has(segId)) rotateSubtree(sc, tree, child, [P.x, P.y], angle - cur);
  else {
    const p = rotateAround([C.x, C.y], [P.x, P.y], angle - cur);
    C.x = p[0];
    C.y = p[1];
  }
}

/**
 * Fija el ángulo anatómico de una articulación (rad, según su convención) girando el
 * segmento distal principal. Devuelve false si no hay segmento distal.
 */
export function setJointAngle(sc: Scenario, jointId: Id, anatomical: number): boolean {
  const km = buildKinematics(sc);
  const pos = new Map<Id, V2>(sc.nodes.map((n) => [n.id, [n.x, n.y] as V2]));
  const info = jointAngles(sc, km, pos, jointId);
  if (info.anatomical === null) return false;
  const conv = sc.nodes.find((n) => n.id === jointId)?.joint ?? DEFAULT_JOINT;
  const kids = km.tree.childSegs.get(jointId) ?? [];
  const drv = km.drivers.find((d) => d.jointId === jointId && d.driver.mode === 'joint');
  const seg = drv?.segId ?? [...kids].sort((a, b) => sc.segments.findIndex((s) => s.id === a) - sc.segments.findIndex((s) => s.id === b))[0];
  if (!seg) return false;
  const child = km.tree.segChild.get(seg)!;
  const J = pos.get(jointId)!;
  rotateSubtree(sc, km.tree, child, J, conv.positiveSense * (anatomical - info.anatomical));
  return true;
}

/** Nodo más cercano a un punto (en metros) dentro de una tolerancia. */
export function nearestNode(sc: Scenario, pos: Map<Id, V2>, p: V2, tol: number, exclude?: Id): Id | null {
  let best: Id | null = null;
  let bd = tol;
  for (const n of sc.nodes) {
    if (n.id === exclude) continue;
    const q = pos.get(n.id) ?? [n.x, n.y];
    const d = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (d <= bd) {
      bd = d;
      best = n.id;
    }
  }
  return best;
}

/** Caja que contiene el modelo (pose dada), las referencias y las puntas de las fuerzas. */
export function modelBounds(sc: Scenario, pos: Map<Id, V2>, extra: V2[] = []): { minX: number; minY: number; maxX: number; maxY: number } | null {
  const pts: V2[] = [];
  for (const n of sc.nodes) pts.push(pos.get(n.id) ?? [n.x, n.y]);
  for (const r of sc.refs) pts.push([r.x1, r.y1], [r.x2, r.y2]);
  pts.push(...extra);
  if (!pts.length) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const [x, y] of pts) {
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
  }
  return { minX, minY, maxX, maxY };
}
