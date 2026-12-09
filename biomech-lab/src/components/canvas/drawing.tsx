/**
 * Dibujo del modelo en SVG (sólo representación). Se usa en el lienzo interactivo
 * y en las capturas de la biblioteca. Todo se dibuja en coordenadas de pantalla
 * para que los grosores y los textos no dependan del zoom.
 *
 * Código de color: segmentos azul, fuerzas rojo (continua externa, discontinua interna),
 * brazos de momento amarillo, ejes articulares verde, líneas de acción morado,
 * referencias blanco.
 */
import { useEffect, useState, type ReactNode } from 'react';
import type { Id, Scenario } from '../../core/model';
import { CAMERA_INFO } from '../../core/model';
import type { Kinematics } from '../../core/kinematics';
import type { ForceMoment, JointAnalysis, ResolvedForce } from '../../core/analysis';
import { tendencyLabel } from '../../core/analysis';
import type { Formatter } from '../../core/units';
import type { V2 } from '../../core/vector';
import { add, angleOf, dot, len, normalize, scale, sub } from '../../core/vector';
import { planeTraces } from '../../core/planes';
import type { LayerKey, Selection } from '../../state/store';
import { measureAngle, measureDistance } from '../../state/measures';

export const C = {
  bg: '#1a1e23',
  seg: '#4c9fff',
  force: '#ff5a52',
  arm: '#ffd23f',
  joint: '#3ddc84',
  line: '#b07cff',
  ref: '#f4f6f8',
  measure: '#c9d1d9',
  plane: '#8fa0b3',
  sil: 'rgba(150,168,190,0.17)',
  ink: '#e9ecef',
  ink2: '#9aa4ae',
  sel: '#ffffff',
};

/** Transformación mundo (m, y arriba) ↔ pantalla (px, y abajo). */
export interface Xf {
  cx: number;
  cy: number;
  zoom: number;
  w: number;
  h: number;
}
export const toS = (xf: Xf, p: V2): V2 => [(p[0] - xf.cx) * xf.zoom + xf.w / 2, xf.h / 2 - (p[1] - xf.cy) * xf.zoom];
export const toW = (xf: Xf, s: V2): V2 => [(s[0] - xf.w / 2) / xf.zoom + xf.cx, xf.cy - (s[1] - xf.h / 2) / xf.zoom];
/** Dirección del mundo → dirección en pantalla. */
const sdir = (u: V2): V2 => [u[0], -u[1]];

const f1 = (v: number) => Math.round(v * 10) / 10;
const pt = (p: V2) => `${f1(p[0])},${f1(p[1])}`;

/** Punto donde un rayo (pantalla) sale del rectángulo visible, con margen. */
export function rayExit(s: V2, d: V2, w: number, h: number, m: number): V2 {
  let k = Infinity;
  if (d[0] > 1e-9) k = Math.min(k, (w - m - s[0]) / d[0]);
  if (d[0] < -1e-9) k = Math.min(k, (m - s[0]) / d[0]);
  if (d[1] > 1e-9) k = Math.min(k, (h - m - s[1]) / d[1]);
  if (d[1] < -1e-9) k = Math.min(k, (m - s[1]) / d[1]);
  if (!Number.isFinite(k) || k < 0) k = 0;
  return [s[0] + d[0] * k, s[1] + d[1] * k];
}

/** Texto con halo del color del fondo para que se lea sobre las líneas. */
export function Label({ x, y, children, color = C.ink, size = 11.5, anchor = 'middle', weight = 500, base = 'middle' }: { x: number; y: number; children: ReactNode; color?: string; size?: number; anchor?: 'start' | 'middle' | 'end'; weight?: number; base?: 'middle' | 'auto' | 'hanging' }) {
  return (
    <text
      x={f1(x)}
      y={f1(y)}
      fill={color}
      fontSize={size}
      fontWeight={weight}
      textAnchor={anchor}
      dominantBaseline={base}
      stroke={C.bg}
      strokeWidth={3.5}
      strokeLinejoin="round"
      paintOrder="stroke"
      style={{ fontVariantNumeric: 'tabular-nums' }}
    >
      {children}
    </text>
  );
}

function arrowHead(tip: V2, dirS: V2, size = 10, width = 7): string {
  const u = normalize(dirS);
  const n: V2 = [-u[1], u[0]];
  const b = sub(tip, scale(u, size));
  return `M${pt(tip)} L${pt(add(b, scale(n, width / 2)))} L${pt(add(b, scale(n, -width / 2)))} Z`;
}

/** Arco de circunferencia en pantalla entre dos ángulos del MUNDO (rad), por el giro más corto. */
function arcPath(c: V2, r: number, a0: number, a1: number): string {
  let d = a1 - a0;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  const p0: V2 = [c[0] + r * Math.cos(a0), c[1] - r * Math.sin(a0)];
  const p1: V2 = [c[0] + r * Math.cos(a0 + d), c[1] - r * Math.sin(a0 + d)];
  const sweep = d > 0 ? 0 : 1; // en pantalla el eje y está invertido
  return `M${pt(p0)} A${f1(r)},${f1(r)} 0 0 ${sweep} ${pt(p1)}`;
}

/** Arco con flecha que indica el sentido de giro (sweep > 0 antihorario en el mundo). */
function rotationArc(c: V2, r: number, start: number, sweepRad: number): { path: string; head: string; end: V2 } {
  const steps = 24;
  const pts: V2[] = [];
  for (let i = 0; i <= steps; i++) {
    const a = start + (sweepRad * i) / steps;
    pts.push([c[0] + r * Math.cos(a), c[1] - r * Math.sin(a)]);
  }
  const end = pts[pts.length - 1];
  const prev = pts[pts.length - 3];
  return { path: `M${pts.map(pt).join(' L')}`, head: arrowHead(end, sub(end, prev), 9, 8), end };
}

/**
 * Las fuerzas internas (músculos) suelen ser muchas veces mayores que las cargas: se dibujan a la misma
 * escala hasta un tope y, por encima, acortadas con una marca de corte (la etiqueta da el valor real).
 */
export function internalArrowCap(sc: Scenario, resolved: ResolvedForce[], zoom: number): number {
  let maxExt = 0;
  for (const rf of resolved) if (!rf.force.internal && rf.known && rf.dir) maxExt = Math.max(maxExt, Math.abs(rf.magnitude) * sc.forceScale * zoom);
  return Math.max(110, 1.6 * maxExt);
}

type Anchor = 'start' | 'middle' | 'end';
interface Cand {
  x: number;
  y: number;
  anchor?: Anchor;
}
interface LabelReq {
  key: string;
  text: string;
  color: string;
  prio: number;
  cands: Cand[];
  size: number;
  weight: number;
}
type Box = [number, number, number, number];

function boxOf(r: LabelReq, c: Cand): Box {
  const W = r.text.length * r.size * 0.56 + 6;
  const H = r.size * 1.35;
  const a = c.anchor ?? 'middle';
  const x0 = a === 'start' ? c.x - 3 : a === 'end' ? c.x - W + 3 : c.x - W / 2;
  return [x0, c.y - H / 2, x0 + W, c.y + H / 2];
}
const overlap = (a: Box, b: Box) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));

/** Coloca las etiquetas por prioridad en la posición candidata con menos solape (con otras etiquetas, puntos y bordes). */
function placeLabels(reqs: LabelReq[], points: V2[], w: number, h: number, reserved: Box[] = []): ReactNode[] {
  const placed: Box[] = [...points.map((p): Box => [p[0] - 8, p[1] - 8, p[0] + 8, p[1] + 8]), ...reserved.map((b): Box => [b[0], b[1], b[2], b[3]])];
  const view: Box = [0, 0, w, h];
  const sorted = [...reqs].sort((a, b) => a.prio - b.prio);
  const out: ReactNode[] = [];
  for (const r of sorted) {
    let best = r.cands[0];
    let bestScore = Infinity;
    let bestOv = 0;
    let bestArea = 1;
    r.cands.forEach((c, i) => {
      const b = boxOf(r, c);
      const area = (b[2] - b[0]) * (b[3] - b[1]);
      let ov = (area - overlap(b, view)) * 3;
      for (const q of placed) ov += overlap(b, q);
      const score = ov + i * 4;
      if (score < bestScore) {
        bestScore = score;
        best = c;
        bestOv = ov;
        bestArea = area;
      }
    });
    // Las etiquetas secundarias que no caben limpias se omiten.
    if (r.prio >= 5 && bestOv > 0.12 * bestArea) continue;
    placed.push(boxOf(r, best));
    out.push(
      <Label key={r.key} x={best.x} y={best.y} color={r.color} size={r.size} weight={r.weight} anchor={best.anchor ?? 'middle'}>
        {r.text}
      </Label>,
    );
  }
  return out;
}

export interface DrawProps {
  sc: Scenario;
  xf: Xf;
  pos: Map<Id, V2>;
  resolved: ResolvedForce[];
  ja: JointAnalysis | null;
  km: Kinematics;
  fmt: Formatter;
  layers: Record<LayerKey, boolean>;
  selection?: Selection | null;
  hover?: Selection | null;
  /** Elementos marcados durante una herramienta de medida. */
  picks?: Selection[];
  /** Añade las zonas sensibles (data-kind/data-id) para la interacción. */
  interactive?: boolean;
  /** Captura: menos etiquetas. */
  compact?: boolean;
  /** Zonas de pantalla tapadas por controles (las etiquetas las evitan). */
  reserved?: [number, number, number, number][];
}

const isSel = (s: Selection | null | undefined, kind: Selection['kind'], id: Id) => !!s && s.kind === kind && s.id === id;

/** Centro y dirección por defecto de las trazas de los planos. */
export function guidesOf(sc: Scenario, pos: Map<Id, V2>): { c: V2; angle: number } {
  if (sc.guides) return { c: [sc.guides.x, sc.guides.y], angle: sc.guides.angle };
  const j = sc.analysis.jointId ? pos.get(sc.analysis.jointId) : undefined;
  return { c: j ?? [0, 0], angle: Math.PI / 2 };
}

/** Puntero grueso (dedo): las zonas de pulsación del lienzo crecen. */
export function useCoarsePointer(): boolean {
  const query = '(pointer: coarse)';
  const [coarse, setCoarse] = useState(() => typeof window !== 'undefined' && !!window.matchMedia?.(query).matches);
  useEffect(() => {
    const mq = window.matchMedia?.(query);
    if (!mq) return;
    const on = () => setCoarse(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return coarse;
}

/** Factor de tamaño de las zonas de pulsación con el dedo. */
export const TOUCH_HIT = 1.8;

export function ModelDrawing(props: DrawProps) {
  const { sc, xf, pos, resolved, ja, km, fmt, layers, selection, hover, picks, interactive, compact, reserved } = props;
  const T = useCoarsePointer() ? TOUCH_HIT : 1;
  const S = (p: V2) => toS(xf, p);
  const P = (id: Id): V2 | null => {
    const p = pos.get(id);
    return p ? S(p) : null;
  };
  const diag = Math.hypot(xf.w, xf.h);
  const out: ReactNode[] = [];
  const hits: ReactNode[] = [];
  const analysedForce = sc.analysis.forceId;
  const drivenJoints = new Set(km.drivers.filter((d) => d.driver.mode === 'joint').map((d) => d.jointId));
  const pickHas = (kind: Selection['kind'], id: Id) => !!picks?.some((p) => p.kind === kind && p.id === id);
  // Etiquetas: se colocan al final, por prioridad, eligiendo la posición candidata que menos se solapa.
  const reqs: LabelReq[] = [];
  const req = (key: string, text: string, color: string, prio: number, cands: Cand[], size = 11.5, weight = 500) => reqs.push({ key, text, color, prio, cands, size, weight });

  // ───────── trazas de los planos ─────────
  if (layers.planes) {
    const g = guidesOf(sc, pos);
    const tr = planeTraces(sc.camera, g.angle);
    const c = S(g.c);
    const p = sdir(tr.p);
    const q = sdir(tr.q);
    const L = diag * 2;
    const line = (u: V2, key: string) => (
      <line key={key} x1={c[0] - u[0] * L} y1={c[1] - u[1] * L} x2={c[0] + u[0] * L} y2={c[1] + u[1] * L} stroke={C.plane} strokeWidth={1.25} strokeDasharray="10 6" opacity={0.75} />
    );
    out.push(line(p, 'pl-p'), line(q, 'pl-q'));
    // Direcciones anatómicas en los extremos de cada traza y nombre del plano junto al extremo positivo.
    const inset = compact ? 22 : 40;
    const ends: [V2, string, string | null][] = [
      [p, tr.pPos, tr.traceAlongP],
      [scale(p, -1), tr.pNeg, null],
      [q, tr.qPos, tr.traceAlongQ],
      [scale(q, -1), tr.qNeg, null],
    ];
    const showDirs = !compact || xf.w > 300;
    ends.forEach(([u, dirText, planeText], i) => {
      const e = rayExit(c, u, xf.w, xf.h, inset);
      const horiz = Math.abs(u[0]) > Math.abs(u[1]);
      const anchor = horiz ? (u[0] > 0 ? 'end' : 'start') : 'middle';
      if (showDirs)
        out.push(
          <Label key={`pl-d${i}`} x={e[0]} y={e[1]} color={C.plane} size={compact ? 10 : 11} anchor={anchor} weight={600}>
            {dirText}
          </Label>,
        );
      if (planeText) {
        const off: V2 = horiz ? [0, -15] : [8, u[1] < 0 ? 17 : -17];
        out.push(
          <Label key={`pl-n${i}`} x={e[0] + off[0]} y={e[1] + off[1] + (showDirs ? 0 : -off[1])} color={C.plane} size={compact ? 10 : 11} anchor={horiz ? anchor : 'start'}>
            {planeText}
          </Label>,
        );
      }
    });
    if (interactive) {
      const rh = add(c, scale(p, 72));
      hits.push(
        <g key="gd">
          {T > 1 && <circle cx={c[0]} cy={c[1]} r={10 * T} fill="transparent" data-kind="guides" data-id="guides" data-part="center" />}
          {T > 1 && <circle cx={rh[0]} cy={rh[1]} r={10 * T} fill="transparent" data-kind="guides" data-id="guides" data-part="rotate" />}
          <rect x={c[0] - 6} y={c[1] - 6} width={12} height={12} fill={C.bg} stroke={C.plane} strokeWidth={1.5} data-kind="guides" data-id="guides" data-part="center" style={{ cursor: 'move' }} />
          <circle cx={rh[0]} cy={rh[1]} r={6} fill={C.bg} stroke={C.plane} strokeWidth={1.5} data-kind="guides" data-id="guides" data-part="rotate" style={{ cursor: 'alias' }} />
        </g>,
      );
    }
  }

  // ───────── silueta ─────────
  if (layers.silhouette && sc.silhouette) {
    const sil = sc.silhouette;
    if (sil.ellipse) {
      const c = P(sil.ellipse.nodeId);
      if (c) out.push(<ellipse key="sil-e" cx={c[0]} cy={c[1]} rx={sil.ellipse.rx * xf.zoom} ry={sil.ellipse.ry * xf.zoom} fill={C.sil} />);
    }
    for (const s of sc.segments) {
      const w = sil.widths[s.id];
      const a = P(s.a);
      const b = P(s.b);
      if (!w || !a || !b) continue;
      out.push(<line key={`sil-${s.id}`} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={C.sil} strokeWidth={Math.max(2, w * xf.zoom)} strokeLinecap="round" />);
    }
    if (sil.head) {
      const n = pos.get(sil.head.nodeId);
      if (n) {
        let c = n;
        const away = sil.head.awayFromId ? pos.get(sil.head.awayFromId) : undefined;
        if (away && len(sub(n, away)) > 1e-9) c = add(n, scale(normalize(sub(n, away)), sil.head.dist));
        const s = S(c);
        out.push(<circle key="sil-h" cx={s[0]} cy={s[1]} r={sil.head.r * xf.zoom} fill={C.sil} />);
      }
    }
  }

  // ───────── referencias ─────────
  if (layers.refs) {
    for (const r of sc.refs) {
      const a = S([r.x1, r.y1]);
      const b = S([r.x2, r.y2]);
      const sel = isSel(selection, 'ref', r.id);
      if (sel) out.push(<line key={`refh-${r.id}`} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={C.sel} strokeWidth={7} opacity={0.18} strokeLinecap="round" />);
      out.push(<line key={`ref-${r.id}`} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={C.ref} strokeWidth={1.5} strokeLinecap="round" />);
      if (layers.labels && !compact) {
        const m = a[0] <= b[0] ? a : b;
        req(`refl-${r.id}`, r.name, C.ink2, 7, [{ x: m[0] + 4, y: m[1] - 9, anchor: 'start' }, { x: m[0] + 4, y: m[1] + 11, anchor: 'start' }], 11);
      }
      if (interactive) {
        hits.push(<line key={`refhit-${r.id}`} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke="transparent" strokeWidth={14 * T} data-kind="ref" data-id={r.id} data-part="line" style={{ cursor: 'move' }} />);
        if (sel)
          for (const [k, p] of [['p1', a], ['p2', b]] as const) {
            if (T > 1) hits.push(<circle key={`refpt-t-${r.id}-${k}`} cx={p[0]} cy={p[1]} r={10 * T} fill="transparent" data-kind="ref" data-id={r.id} data-part={k} />);
            hits.push(<circle key={`refpt-${r.id}-${k}`} cx={p[0]} cy={p[1]} r={6} fill={C.bg} stroke={C.ref} strokeWidth={1.5} data-kind="ref" data-id={r.id} data-part={k} style={{ cursor: 'crosshair' }} />);
          }
      }
    }
  }

  // ───────── restricciones (objetivos) ─────────
  for (const c of sc.motion.constraints) {
    if (!c.enabled) continue;
    const t = c.target;
    const st = { stroke: C.ink2, strokeWidth: 1, strokeDasharray: '2 5', opacity: 0.8 };
    if (t.kind === 'x') {
      const x = S([t.x, 0])[0];
      out.push(<line key={`cs-${c.id}`} x1={x} y1={0} x2={x} y2={xf.h} {...st} />);
    } else if (t.kind === 'y') {
      const y = S([0, t.y])[1];
      out.push(<line key={`cs-${c.id}`} x1={0} y1={y} x2={xf.w} y2={y} {...st} />);
    } else if (t.kind === 'point') {
      const p = S([t.x, t.y]);
      out.push(<path key={`cs-${c.id}`} d={`M${p[0] - 5},${p[1] - 5} L${p[0] + 5},${p[1] + 5} M${p[0] - 5},${p[1] + 5} L${p[0] + 5},${p[1] - 5}`} stroke={C.ink2} strokeWidth={1.25} />);
    } else {
      const a = S([t.x1, t.y1]);
      const b = S([t.x2, t.y2]);
      const u = normalize(sub(b, a));
      out.push(<line key={`cs-${c.id}`} x1={a[0] - u[0] * diag} y1={a[1] - u[1] * diag} x2={a[0] + u[0] * diag} y2={a[1] + u[1] * diag} {...st} />);
    }
  }

  // ───────── líneas de acción ─────────
  const O = ja ? S(ja.O) : null;
  if (layers.lines) {
    for (const rf of resolved) {
      if (!rf.force.showLine || !rf.point || !rf.dir) continue;
      const p = S(rf.point);
      const u = sdir(rf.dir);
      const arrowLen = Math.abs(rf.magnitude) * sc.forceScale * xf.zoom;
      const sgn = rf.magnitude < 0 ? -1 : 1;
      let k0 = Math.min(0, sgn * arrowLen);
      let k1 = Math.max(0, sgn * arrowLen);
      if (O) {
        const kf = dot(sub(O, p), u);
        k0 = Math.min(k0, kf);
        k1 = Math.max(k1, kf);
      }
      const m = compact ? 18 : 46;
      const a = add(p, scale(u, k0 - m));
      const b = add(p, scale(u, k1 + m));
      out.push(<line key={`loa-${rf.force.id}`} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={C.line} strokeWidth={1.5} strokeDasharray="7 5" opacity={0.9} />);
    }
  }

  // ───────── segmentos ─────────
  if (layers.segments) {
    for (const s of sc.segments) {
      const a = P(s.a);
      const b = P(s.b);
      if (!a || !b) continue;
      const sel = isSel(selection, 'segment', s.id) || pickHas('segment', s.id);
      const hov = isSel(hover, 'segment', s.id);
      if (sel || hov) out.push(<line key={`segh-${s.id}`} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={C.sel} strokeWidth={10} opacity={sel ? 0.22 : 0.1} strokeLinecap="round" />);
      out.push(<line key={`seg-${s.id}`} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={C.seg} strokeWidth={compact ? 3 : 3.5} strokeLinecap="round" />);
      if (layers.labels && !compact) {
        const m: V2 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        const d = sub(b, a);
        if (len(d) > 70) {
          let n = normalize([-d[1], d[0]]);
          if (n[1] > 0) n = scale(n, -1);
          const u = normalize(d);
          req(`segl-${s.id}`, s.name, C.ink2, 6, [add(m, scale(n, 13)), add(m, scale(n, -13)), add(add(m, scale(u, len(d) * 0.22)), scale(n, 13)), add(add(m, scale(u, -len(d) * 0.22)), scale(n, -13))].map((q) => ({ x: q[0], y: q[1] })), 11);
        }
      }
      if (interactive) hits.push(<line key={`seghit-${s.id}`} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke="transparent" strokeWidth={14 * T} data-kind="segment" data-id={s.id} style={{ cursor: 'move' }} />);
    }
  } else if (interactive) {
    for (const s of sc.segments) {
      const a = P(s.a);
      const b = P(s.b);
      if (a && b) hits.push(<line key={`seghit-${s.id}`} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke="transparent" strokeWidth={14 * T} data-kind="segment" data-id={s.id} />);
    }
  }

  // ───────── brazos de momento y vector r ─────────
  if (layers.arms && ja && O) {
    const fms = ja.forces.filter((f) => f.included && f.valid && Math.abs(f.F) > 1e-9);
    const sorted = [...fms].sort((a, b) => (a.forceId === analysedForce ? 1 : 0) - (b.forceId === analysedForce ? 1 : 0));
    for (const f of sorted) out.push(...momentArm(f, f.forceId === analysedForce));
  }

  function momentArm(f: ForceMoment, main: boolean): ReactNode[] {
    const nodes: ReactNode[] = [];
    const o = O!;
    const foot = S(f.foot);
    const arm = sub(foot, o);
    const dpx = len(arm);
    const op = main ? 1 : 0.55;
    if (dpx < 2) {
      nodes.push(<circle key={`arm0-${f.forceId}`} cx={o[0]} cy={o[1]} r={13} fill="none" stroke={C.arm} strokeWidth={1.5} strokeDasharray="3 3" opacity={op} />);
      if (main && layers.labels) req(`arml-${f.forceId}`, 'd⊥ = 0', C.arm, 2, [{ x: o[0] + 18, y: o[1] + 18, anchor: 'start' }, { x: o[0] - 18, y: o[1] + 18, anchor: 'end' }, { x: o[0] + 18, y: o[1] - 18, anchor: 'start' }]);
      return nodes;
    }
    nodes.push(<line key={`arm-${f.forceId}`} x1={o[0]} y1={o[1]} x2={foot[0]} y2={foot[1]} stroke={C.arm} strokeWidth={main ? 2.75 : 1.75} strokeLinecap="round" opacity={op} />);
    // Marca de ángulo recto en el pie de la perpendicular.
    const u = normalize(sdir(f.dir));
    const back = normalize(scale(arm, -1));
    const sz = Math.min(9, dpx * 0.4);
    const along = dot(u, sub(S(f.point), foot)) >= 0 ? u : scale(u, -1);
    const c1 = add(foot, scale(back, sz));
    const c2 = add(c1, scale(along, sz));
    const c3 = add(foot, scale(along, sz));
    nodes.push(<path key={`armr-${f.forceId}`} d={`M${pt(c1)} L${pt(c2)} L${pt(c3)}`} fill="none" stroke={C.arm} strokeWidth={1.25} opacity={op} />);
    if (layers.labels && (main ? true : !compact && dpx > 60)) {
      const mid: V2 = [(o[0] + foot[0]) / 2, (o[1] + foot[1]) / 2];
      let n = normalize([-arm[1], arm[0]]);
      if (n[1] > 0) n = scale(n, -1);
      const ua = normalize(arm);
      req(
        `arml-${f.forceId}`,
        `d⊥ ${fmt.length(f.momentArm)}`,
        C.arm,
        main ? 1 : 5,
        [add(mid, scale(n, 14)), add(mid, scale(n, -14)), add(add(mid, scale(ua, dpx * 0.25)), scale(n, 14)), add(add(mid, scale(ua, dpx * 0.25)), scale(n, -14)), add(mid, scale(n, 28))].map((q) => ({ x: q[0], y: q[1] })),
        11.5,
        main ? 650 : 500,
      );
    }
    if (main && !compact) {
      // Vector posición r (del eje al punto de aplicación) y ángulo θ entre r y F.
      const pS = S(f.point);
      const rv = sub(pS, o);
      if (len(rv) > 18) {
        nodes.push(<line key={`r-${f.forceId}`} x1={o[0]} y1={o[1]} x2={pS[0]} y2={pS[1]} stroke={C.measure} strokeWidth={1.25} strokeDasharray="2 4" opacity={0.9} />);
        const rm: V2 = [(o[0] + pS[0]) / 2, (o[1] + pS[1]) / 2];
        let n = normalize([-rv[1], rv[0]]);
        if (n[1] < 0) n = scale(n, -1);
        if (layers.labels) {
          const ur = normalize(rv);
          req(`rl-${f.forceId}`, `r ${fmt.length(f.rLen)}`, C.measure, 6, [add(rm, scale(n, 12)), add(rm, scale(n, -12)), add(add(rm, scale(ur, len(rv) * 0.25)), scale(n, 12)), add(add(rm, scale(ur, len(rv) * 0.25)), scale(n, -12))].map((q) => ({ x: q[0], y: q[1] })), 11);
        }
        if (layers.angles && f.thetaRF > 1e-3) {
          const aR = angleOf(f.r);
          const aF = angleOf(f.Fvec);
          nodes.push(<path key={`th-${f.forceId}`} d={arcPath(pS, 20, aR, aF)} fill="none" stroke={C.measure} strokeWidth={1.25} />);
          const bis = aR + ((((aF - aR + 3 * Math.PI) % (2 * Math.PI)) - Math.PI) / 2);
          if (layers.labels) req(`thl-${f.forceId}`, `θ ${fmt.angle(f.thetaRF)}`, C.measure, 6, [34, 50, -34].map((k) => ({ x: pS[0] + k * Math.cos(bis), y: pS[1] - k * Math.sin(bis) })), 11);
        }
      }
    }
    return nodes;
  }

  // ───────── medidas ─────────
  if (layers.angles) {
    for (const m of sc.angles) {
      const v = measureAngle(sc, pos, resolved, m);
      if (v.value === null || !v.at) continue;
      const c = S(v.at);
      const sel = isSel(selection, 'angle', m.id);
      const r = 24;
      out.push(<path key={`ang-${m.id}`} d={arcPath(c, r, v.from, v.to)} fill="none" stroke={sel ? C.sel : C.measure} strokeWidth={sel ? 2 : 1.25} />);
      let d = v.to - v.from;
      while (d > Math.PI) d -= 2 * Math.PI;
      while (d < -Math.PI) d += 2 * Math.PI;
      const bis = v.from + d / 2;
      const lp: V2 = [c[0] + (r + 16) * Math.cos(bis), c[1] - (r + 16) * Math.sin(bis)];
      req(`angl-${m.id}`, fmt.angle(v.value), sel ? C.sel : C.measure, 4, [r + 16, r + 32, -(r + 16)].map((k) => ({ x: c[0] + k * Math.cos(bis), y: c[1] - k * Math.sin(bis) })));
      if (interactive) {
        hits.push(<path key={`anghit-${m.id}`} d={arcPath(c, r, v.from, v.to)} fill="none" stroke="transparent" strokeWidth={12 * T} data-kind="angle" data-id={m.id} />);
        hits.push(<circle key={`anghit2-${m.id}`} cx={lp[0]} cy={lp[1]} r={12 * T} fill="transparent" data-kind="angle" data-id={m.id} />);
      }
    }
    for (const m of sc.distances) {
      const v = measureDistance(sc, pos, resolved, m);
      if (v.value === null || !v.p1 || !v.p2) continue;
      const a = S(v.p1);
      const b = S(v.p2);
      const sel = isSel(selection, 'distance', m.id);
      const col = sel ? C.sel : C.measure;
      const d = sub(b, a);
      const L = len(d);
      if (L < 1) continue;
      const n = normalize([-d[1], d[0]]);
      const t = 5;
      out.push(
        <path
          key={`dst-${m.id}`}
          d={`M${pt(a)} L${pt(b)} M${pt(add(a, scale(n, t)))} L${pt(add(a, scale(n, -t)))} M${pt(add(b, scale(n, t)))} L${pt(add(b, scale(n, -t)))}`}
          stroke={col}
          strokeWidth={sel ? 1.75 : 1.25}
          fill="none"
        />,
      );
      const mid: V2 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      const off = n[1] > 0 ? scale(n, -12) : scale(n, 12);
      req(`dstl-${m.id}`, fmt.length(v.value), col, 4, [add(mid, off), sub(mid, off), add(mid, scale(off, 2.2))].map((q) => ({ x: q[0], y: q[1] })));
      if (interactive) hits.push(<line key={`dsthit-${m.id}`} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke="transparent" strokeWidth={12 * T} data-kind="distance" data-id={m.id} />);
    }
  }

  // ───────── fuerzas ─────────
  const cap = internalArrowCap(sc, resolved, xf.zoom);
  if (layers.forces) {
    for (const rf of resolved) {
      if (!rf.point) continue;
      const p = S(rf.point);
      const sel = isSel(selection, 'force', rf.force.id) || pickHas('force', rf.force.id);
      const hov = isSel(hover, 'force', rf.force.id);
      const id = rf.force.id;
      const bad = rf.status === 'error' || !rf.dir || !rf.known;
      if (bad || Math.abs(rf.magnitude) < 1e-9) {
        out.push(<circle key={`f0-${id}`} cx={p[0]} cy={p[1]} r={5} fill="none" stroke={C.force} strokeWidth={1.5} strokeDasharray="2 2" />);
        if (!compact && layers.labels)
          req(`fl-${id}`, `${rf.force.name}: ${bad ? 'sin resolver' : fmt.force(0)}`, C.force, 3, [{ x: p[0] + 9, y: p[1] - 10, anchor: 'start' }, { x: p[0] - 9, y: p[1] - 10, anchor: 'end' }, { x: p[0] + 9, y: p[1] + 12, anchor: 'start' }], 11);
        if (interactive) hits.push(<circle key={`fhit-${id}`} cx={p[0]} cy={p[1]} r={10 * T} fill="transparent" data-kind="force" data-id={id} data-part="head" />);
        continue;
      }
      let v = sdir(scale(rf.dir!, rf.magnitude * sc.forceScale * xf.zoom));
      let L = len(v);
      const capped = rf.force.internal && L > cap;
      if (capped) {
        v = scale(v, cap / L);
        L = cap;
      }
      const tip = add(p, v);
      const u = L > 1e-9 ? scale(v, 1 / L) : ([1, 0] as V2);
      const headLen = Math.min(11, Math.max(6, L * 0.35));
      const shaftEnd = sub(tip, scale(u, headLen * 0.8));
      if (sel || hov) out.push(<line key={`fh-${id}`} x1={p[0]} y1={p[1]} x2={tip[0]} y2={tip[1]} stroke={C.sel} strokeWidth={10} opacity={sel ? 0.2 : 0.1} strokeLinecap="round" />);
      out.push(
        <line key={`fs-${id}`} x1={p[0]} y1={p[1]} x2={shaftEnd[0]} y2={shaftEnd[1]} stroke={C.force} strokeWidth={compact ? 2.5 : 3} strokeDasharray={rf.force.internal ? '7 4' : undefined} strokeLinecap="round" />,
        <path key={`fa-${id}`} d={arrowHead(tip, u, headLen, headLen * 0.75)} fill={C.force} />,
        <circle key={`fp-${id}`} cx={p[0]} cy={p[1]} r={2.75} fill={C.force} />,
      );
      if (capped) {
        // Marca de corte: la flecha no está a escala.
        const m = add(p, scale(u, L * 0.55));
        const n: V2 = [-u[1], u[0]];
        const o = scale(u, 3);
        const mk = (c: V2) => `M${pt(add(add(c, scale(n, -7)), scale(u, -2.5)))} L${pt(add(add(c, scale(n, 7)), scale(u, 2.5)))}`;
        out.push(
          <path key={`fcut-bg-${id}`} d={`M${pt(sub(m, scale(u, 5)))} L${pt(add(m, scale(u, 5)))}`} stroke={C.bg} strokeWidth={6} />,
          <path key={`fcut-${id}`} d={`${mk(sub(m, o))} ${mk(add(m, o))}`} stroke={C.force} strokeWidth={1.6} fill="none" />,
        );
      }
      if (layers.labels && (!compact || rf.force.id === analysedForce)) {
        const lp = add(tip, scale(u, 14));
        const nrm: V2 = [-u[1], u[0]];
        const anc = (w: V2): Anchor => (w[0] > 0.35 ? 'start' : w[0] < -0.35 ? 'end' : 'middle');
        req(
          `fl-${id}`,
          compact ? fmt.force(Math.abs(rf.magnitude)) : `${rf.force.name} ${fmt.force(Math.abs(rf.magnitude))}${capped ? ' (no a escala)' : ''}`,
          C.force,
          1,
          [
            { x: lp[0], y: lp[1], anchor: anc(u) },
            { x: tip[0] + nrm[0] * 14, y: tip[1] + nrm[1] * 14, anchor: anc(nrm) },
            { x: tip[0] - nrm[0] * 14, y: tip[1] - nrm[1] * 14, anchor: anc(scale(nrm, -1)) },
            ...[0.7, 0.45, 0.25].flatMap((k) => {
              const q = add(p, scale(u, L * k));
              return [
                { x: q[0] + nrm[0] * 12, y: q[1] + nrm[1] * 12, anchor: anc(nrm) },
                { x: q[0] - nrm[0] * 12, y: q[1] - nrm[1] * 12, anchor: anc(scale(nrm, -1)) },
              ];
            }),
            { x: p[0] - u[0] * 14, y: p[1] - u[1] * 14, anchor: anc(scale(u, -1)) },
          ],
          11.5,
          600,
        );
      }
      if (interactive) {
        hits.push(<line key={`fshit-${id}`} x1={p[0]} y1={p[1]} x2={shaftEnd[0]} y2={shaftEnd[1]} stroke="transparent" strokeWidth={14 * T} data-kind="force" data-id={id} data-part="shaft" style={{ cursor: 'move' }} />);
        hits.push(<circle key={`fhhit-${id}`} cx={tip[0]} cy={tip[1]} r={11 * T} fill="transparent" data-kind="force" data-id={id} data-part="head" style={{ cursor: 'crosshair' }} />);
      }
    }
  }

  // ───────── articulaciones y puntos ─────────
  const rootId = sc.rootId;
  for (const n of sc.nodes) {
    const p = P(n.id);
    if (!p) continue;
    const sel = isSel(selection, 'node', n.id) || pickHas('node', n.id);
    const hov = isSel(hover, 'node', n.id);
    const isAnalysed = n.id === sc.analysis.jointId;
    if (n.id === rootId && !compact) {
      // Apoyo fijo (raíz del modelo).
      const y0 = p[1] + 11;
      out.push(
        <path key={`root-${n.id}`} d={`M${p[0] - 10},${y0} L${p[0] + 10},${y0} M${p[0] - 8},${y0} l-4,6 M${p[0] - 2},${y0} l-4,6 M${p[0] + 4},${y0} l-4,6 M${p[0] + 10},${y0} l-4,6`} stroke={C.ink2} strokeWidth={1.25} fill="none" />,
      );
    }
    if (sel || hov) out.push(<circle key={`nh-${n.id}`} cx={p[0]} cy={p[1]} r={14} fill={C.sel} opacity={sel ? 0.2 : 0.1} />);
    if (n.kind === 'joint' && layers.joints) {
      if (isAnalysed) out.push(<circle key={`na-${n.id}`} cx={p[0]} cy={p[1]} r={compact ? 9 : 11} fill="none" stroke={C.joint} strokeWidth={1.25} opacity={0.6} />);
      out.push(
        <circle key={`n-${n.id}`} cx={p[0]} cy={p[1]} r={compact ? 5.5 : 6.5} fill={C.bg} stroke={C.joint} strokeWidth={2} />,
        <circle key={`nd-${n.id}`} cx={p[0]} cy={p[1]} r={1.9} fill={C.joint} />,
      );
      if (drivenJoints.has(n.id) && !compact) {
        const a = rotationArc(p, 16, (3 * Math.PI) / 4, -Math.PI / 2);
        out.push(<path key={`drv-${n.id}`} d={a.path} fill="none" stroke={C.joint} strokeWidth={1.5} opacity={0.85} />, <path key={`drvh-${n.id}`} d={a.head} fill={C.joint} opacity={0.85} />);
      }
    } else {
      out.push(<circle key={`n-${n.id}`} cx={p[0]} cy={p[1]} r={n.kind === 'joint' ? 4 : 3.5} fill={n.kind === 'joint' ? C.joint : C.ink} stroke={C.bg} strokeWidth={1.5} />);
    }
    if (layers.labels && !compact) {
      req(
        `nl-${n.id}`,
        n.name,
        n.kind === 'joint' ? C.ink : C.ink2,
        isAnalysed ? 1.5 : n.kind === 'joint' ? 3 : 5,
        [
          { x: p[0] + 11, y: p[1] - 12, anchor: 'start' },
          { x: p[0] - 11, y: p[1] - 12, anchor: 'end' },
          { x: p[0] + 12, y: p[1] + 13, anchor: 'start' },
          { x: p[0] - 12, y: p[1] + 13, anchor: 'end' },
          { x: p[0], y: p[1] - 21, anchor: 'middle' },
          { x: p[0], y: p[1] + 22, anchor: 'middle' },
          { x: p[0] + 15, y: p[1], anchor: 'start' },
          { x: p[0] - 15, y: p[1], anchor: 'end' },
        ],
        11.5,
        isAnalysed ? 650 : 500,
      );
    }
    if (interactive) hits.push(<circle key={`nhit-${n.id}`} cx={p[0]} cy={p[1]} r={11 * T} fill="transparent" data-kind="node" data-id={n.id} style={{ cursor: 'grab' }} />);
  }

  // ───────── momentos externo e interno en la articulación analizada ─────────
  if (ja && O && layers.forces && Math.abs(ja.externalNet) > 1e-6) {
    // Los arcos se colocan en el lado libre de la articulación (lejos de sus segmentos).
    const jid = ja.jointId;
    let avg: V2 = [0, 0];
    for (const s of sc.segments) {
      const other = s.a === jid ? s.b : s.b === jid ? s.a : null;
      const q = other ? pos.get(other) : undefined;
      if (q && len(sub(q, ja.O)) > 1e-9) avg = add(avg, normalize(sub(q, ja.O)));
    }
    const free = len(avg) > 1e-6 ? angleOf(scale(avg, -1)) : Math.PI / 2;
    const ext = ja.externalNet;
    const sweep = (Math.PI * 0.9) * Math.sign(ext);
    const a1 = rotationArc(O, compact ? 22 : 30, free - sweep / 2, sweep);
    out.push(<path key="mext" d={a1.path} fill="none" stroke={C.force} strokeWidth={2} />, <path key="mexth" d={a1.head} fill={C.force} />);
    if (!compact) {
      const a2 = rotationArc(O, 42, free + sweep / 2, -sweep);
      out.push(<path key="mint" d={a2.path} fill="none" stroke={C.force} strokeWidth={1.75} strokeDasharray="5 4" opacity={0.85} />, <path key="minth" d={a2.head} fill={C.force} opacity={0.85} />);
      if (layers.labels) {
        // Posiciones alrededor del arco, empezando por el lado libre; las dos líneas comparten posición.
        const spots = [0, 0.5, -0.5, 1, -1, 1.6, -1.6, Math.PI].map((d) => {
          const a = free + d;
          const anchor: Anchor = Math.cos(a) > 0.3 ? 'start' : Math.cos(a) < -0.3 ? 'end' : 'middle';
          return { x: O[0] + 58 * Math.cos(a), y: O[1] - 58 * Math.sin(a), anchor };
        });
        req('mextl', `M ext ${fmt.torque(ext)}`, C.force, 0, spots.map((p) => ({ ...p, y: p.y - 8 })), 11.5, 650);
        req('mintl', `M int ${fmt.torque(ja.requiredInternal)} · ${tendencyLabel(ja.conv, ja.requiredInternal).toLowerCase()}`, C.ink2, 0, spots.map((p) => ({ ...p, y: p.y + 8 })), 11);
      }
    }
  }

  const labels = placeLabels(reqs, sc.nodes.map((n) => P(n.id)).filter((q): q is V2 => !!q), xf.w, xf.h, reserved);
  return (
    <g>
      {out}
      {labels}
      {interactive && <g>{hits}</g>}
    </g>
  );
}

/** Cuadrícula métrica (pasos «redondos» según el zoom). */
export function gridSteps(zoom: number): { major: number; minor: number | null } {
  const steps = [0.001, 0.002, 0.005, 0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20];
  const major = steps.find((s) => s * zoom >= 70) ?? 20;
  const minor5 = major / 5;
  const minor = minor5 * zoom >= 9 ? minor5 : (major / 2) * zoom >= 9 ? major / 2 : null;
  return { major, minor };
}

export function Grid({ xf }: { xf: Xf }) {
  const { major, minor } = gridSteps(xf.zoom);
  const w0 = toW(xf, [0, xf.h]);
  const w1 = toW(xf, [xf.w, 0]);
  const lines = (step: number, skipMajor: boolean) => {
    let d = '';
    const x0 = Math.ceil(w0[0] / step);
    const x1 = Math.floor(w1[0] / step);
    for (let i = x0; i <= x1 && i - x0 < 600; i++) {
      if (skipMajor && Math.abs((i * step) / major - Math.round((i * step) / major)) < 1e-6) continue;
      const sx = toS(xf, [i * step, 0])[0];
      d += `M${f1(sx)},0V${xf.h}`;
    }
    const y0 = Math.ceil(w0[1] / step);
    const y1 = Math.floor(w1[1] / step);
    for (let i = y0; i <= y1 && i - y0 < 600; i++) {
      if (skipMajor && Math.abs((i * step) / major - Math.round((i * step) / major)) < 1e-6) continue;
      const sy = toS(xf, [0, i * step])[1];
      d += `M0,${f1(sy)}H${xf.w}`;
    }
    return d;
  };
  return (
    <g>
      {minor && <path d={lines(minor, true)} stroke="rgba(255,255,255,0.045)" strokeWidth={1} />}
      <path d={lines(major, false)} stroke="rgba(255,255,255,0.1)" strokeWidth={1} />
    </g>
  );
}

/** Reglas superior e izquierda, en la unidad de longitud elegida. */
export function Rulers({ xf, fmt }: { xf: Xf; fmt: Formatter }) {
  const { major, minor } = gridSteps(xf.zoom);
  const B = 22;
  const w0 = toW(xf, [0, xf.h]);
  const w1 = toW(xf, [xf.w, 0]);
  const unit = fmt.units.length;
  const factor = { m: 1, cm: 100, mm: 1000, in: 1 / 0.0254 }[unit];
  const label = (v: number) => {
    const x = v * factor;
    const digits = Math.abs(x - Math.round(x)) < 1e-6 ? 0 : Math.abs(x * 10 - Math.round(x * 10)) < 1e-6 ? 1 : 2;
    return fmt.num(x, digits);
  };
  const ticks: ReactNode[] = [];
  const sub = minor ?? major;
  const xa = Math.ceil(w0[0] / sub);
  const xb = Math.floor(w1[0] / sub);
  for (let i = xa; i <= xb && i - xa < 800; i++) {
    const v = i * sub;
    const sx = toS(xf, [v, 0])[0];
    if (sx < B) continue;
    const isMajor = Math.abs(v / major - Math.round(v / major)) < 1e-6;
    ticks.push(<line key={`tx${i}`} x1={sx} y1={isMajor ? 9 : 15} x2={sx} y2={B} stroke={C.ink2} strokeWidth={1} />);
    if (isMajor)
      ticks.push(
        <text key={`lx${i}`} x={sx + 3} y={9} fill={C.ink2} fontSize={10.5} dominantBaseline="middle" style={{ fontVariantNumeric: 'tabular-nums' }}>
          {label(v)}
        </text>,
      );
  }
  const ya = Math.ceil(w0[1] / sub);
  const yb = Math.floor(w1[1] / sub);
  for (let i = ya; i <= yb && i - ya < 800; i++) {
    const v = i * sub;
    const sy = toS(xf, [0, v])[1];
    if (sy < B) continue;
    const isMajor = Math.abs(v / major - Math.round(v / major)) < 1e-6;
    ticks.push(<line key={`ty${i}`} x1={isMajor ? 9 : 15} y1={sy} x2={B} y2={sy} stroke={C.ink2} strokeWidth={1} />);
    if (isMajor)
      ticks.push(
        <text key={`ly${i}`} x={9} y={sy - 3} fill={C.ink2} fontSize={10.5} textAnchor="middle" transform={`rotate(-90 9 ${f1(sy - 3)})`} dominantBaseline="middle" style={{ fontVariantNumeric: 'tabular-nums' }}>
          {label(v)}
        </text>,
      );
  }
  return (
    <g>
      <rect x={0} y={0} width={xf.w} height={B} fill="rgba(17,20,24,0.94)" />
      <rect x={0} y={0} width={B} height={xf.h} fill="rgba(17,20,24,0.94)" />
      <line x1={0} y1={B} x2={xf.w} y2={B} stroke="rgba(255,255,255,0.14)" />
      <line x1={B} y1={0} x2={B} y2={xf.h} stroke="rgba(255,255,255,0.14)" />
      {ticks}
      <rect x={0} y={0} width={B} height={B} fill="rgba(17,20,24,1)" />
      <text x={B / 2} y={B / 2 + 0.5} fill={C.ink} fontSize={10} fontWeight={600} textAnchor="middle" dominantBaseline="middle">
        {unit}
      </text>
    </g>
  );
}

/** Etiqueta de vista de cámara (capturas). */
export function CameraBadge({ sc, x, y }: { sc: Scenario; x: number; y: number }) {
  const text = CAMERA_INFO[sc.camera].label;
  const w = text.length * 6.3 + 16;
  return (
    <g>
      <rect x={x} y={y} width={w} height={20} rx={10} fill="rgba(17,20,24,0.85)" stroke="rgba(255,255,255,0.14)" />
      <text x={x + w / 2} y={y + 10.5} fill={C.ink} fontSize={11} textAnchor="middle" dominantBaseline="middle">
        {text}
      </text>
    </g>
  );
}
