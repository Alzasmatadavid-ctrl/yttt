/**
 * Lienzo interactivo: dibujo del modelo, herramientas de creación, arrastres,
 * zoom/desplazamiento (rueda, pellizco, arrastre del fondo) y capas.
 *
 * Arrastres con la herramienta Selección:
 * - Un punto que se mueve durante el recorrido: arrastrarlo recorre el movimiento (cambia t).
 *   Con Mayús se edita su geometría.
 * - Un punto fijo: gira alrededor de su articulación padre sin cambiar longitudes.
 *   Mayús: lo mueve libremente con todo lo que cuelga de él. Alt: sólo ese punto.
 * - Fuerza: la punta cambia dirección y magnitud; el cuerpo mueve el punto de aplicación.
 */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { ForceAttachment, Id, RefLine, Scenario, ViewState } from '../../core/model';
import { uid } from '../../core/model';
import type { ResolvedForce } from '../../core/analysis';
import type { RomData } from '../../core/rom';
import { descendants } from '../../core/kinematics';
import { G0 } from '../../core/units';
import type { V2 } from '../../core/vector';
import { add, angleOf, dist, dot, fromAngle, len, lerp, rad, scale, sub } from '../../core/vector';
import { useModel } from '../../state/model';
import { useActiveScenario, useStore, type LayerKey, type Selection, type SelKind } from '../../state/store';
import { addForce, addNode, addSegment, bakePose, modelBounds, nearestNode, nextName, poseDiffers, rotateSubtree } from '../../state/ops';
import { Icon } from '../icons';
import { C, Grid, Label, ModelDrawing, Rulers, TOUCH_HIT, gridSteps, guidesOf, internalArrowCap, toS, toW, useCoarsePointer, type Xf } from './drawing';
import { MediaLayer } from './MediaLayer';
import { canvasRegistry } from './registry';

const ZMIN = 15;
const ZMAX = 30000;
const clampZ = (z: number) => Math.min(ZMAX, Math.max(ZMIN, z));
const DRAG_PX = 4;

interface Target {
  kind: string;
  id: string;
  part?: string;
}

type Track = { kind: 'node'; id: Id } | { kind: 'seg'; a: Id; b: Id; u: number };

type Drag =
  | { kind: 'press'; s0: V2; target: Target | null; shift: boolean; alt: boolean }
  | { kind: 'pan'; s0: V2; view0: ViewState }
  | { kind: 'scrub'; track: Track }
  | { kind: 'rotate'; nodeId: Id; pivot: V2; a0: number; seg0: number; from: Map<Id, V2> }
  | { kind: 'move'; ids: Set<Id>; anchor: Id; w0: V2; from: Map<Id, V2> }
  | { kind: 'forceHead'; id: Id }
  | { kind: 'forceShaft'; id: Id; free: boolean; last: ForceAttachment }
  | { kind: 'ref'; id: Id; part: string; w0: V2; r0: RefLine }
  | { kind: 'guides'; part: string }
  | { kind: 'media'; w0: V2; c0: V2 }
  | { kind: 'newForce'; attach: ForceAttachment; p: V2; s0: V2 }
  | { kind: 'newRef'; a: V2 }
  | { kind: 'calib'; a: V2 };

function targetOf(e: { target: EventTarget | null }): Target | null {
  const el = (e.target as Element | null)?.closest?.('[data-kind]');
  if (!el) return null;
  return { kind: el.getAttribute('data-kind')!, id: el.getAttribute('data-id')!, part: el.getAttribute('data-part') ?? undefined };
}

const SELECTABLE: Record<string, SelKind> = { node: 'node', segment: 'segment', force: 'force', ref: 'ref', angle: 'angle', distance: 'distance', guides: 'guides' };

/** Encuadre que contiene todo el recorrido, las flechas y las referencias. */
export function computeFit(sc: Scenario, rom: RomData | null, pos: Map<Id, V2>, resolved: ResolvedForce[], w: number, h: number, pad = { l: 64, r: 44, t: 84, b: 72 }): ViewState {
  const extra: V2[] = [];
  if (rom) for (let i = 0; i < rom.poses.length; i += 4) for (const v of rom.poses[i].values()) extra.push(v);
  for (const rf of resolved) if (rf.point && rf.dir && rf.known && !rf.force.internal) extra.push(add(rf.point, scale(rf.dir, rf.magnitude * sc.forceScale)));
  let b = modelBounds(sc, pos, extra);
  if (!b && sc.media) {
    const m = sc.media;
    const hw = (m.w * m.mpp) / 2;
    const hh = (m.h * m.mpp) / 2;
    b = { minX: m.cx - hw, maxX: m.cx + hw, minY: m.cy - hh, maxY: m.cy + hh };
  }
  if (!b) return { cx: 0.3, cy: 0.5, zoom: 320 };
  const bw = Math.max(b.maxX - b.minX, 0.25);
  const bh = Math.max(b.maxY - b.minY, 0.25);
  const aw = Math.max(80, w - pad.l - pad.r);
  const ah = Math.max(80, h - pad.t - pad.b);
  const zoom = clampZ(Math.min(aw / bw, ah / bh));
  const midX = (b.minX + b.maxX) / 2;
  const midY = (b.minY + b.maxY) / 2;
  const sx = pad.l + aw / 2;
  const sy = pad.t + ah / 2;
  return { cx: midX - (sx - w / 2) / zoom, cy: midY + (sy - h / 2) / zoom, zoom };
}

const LEGEND: { key: LayerKey; label: string; color?: string }[] = [
  { key: 'segments', label: 'Segmentos', color: C.seg },
  { key: 'forces', label: 'Fuerzas', color: C.force },
  { key: 'arms', label: 'Brazos de momento', color: C.arm },
  { key: 'joints', label: 'Ejes articulares', color: C.joint },
  { key: 'lines', label: 'Líneas de acción', color: C.line },
  { key: 'refs', label: 'Referencias', color: C.ref },
];

function segDirAngle(sc: Scenario, pos: Map<Id, V2>, segId: Id | null | undefined): number | null {
  const s = sc.segments.find((x) => x.id === segId);
  const a = s && pos.get(s.a);
  const b = s && pos.get(s.b);
  if (!a || !b || len(sub(b, a)) < 1e-9) return null;
  return angleOf(sub(b, a));
}

function wrapPi(a: number): number {
  let x = a;
  while (x > Math.PI) x -= 2 * Math.PI;
  while (x <= -Math.PI) x += 2 * Math.PI;
  return x;
}

export function Canvas() {
  const sc = useActiveScenario();
  const { tree, rom, pose, resolved, ja, km, fmt } = useModel();
  const view = useStore((s) => s.views[sc.id]) ?? null;
  const layers = useStore((s) => s.layers);
  const tool = useStore((s) => s.tool);
  const selection = useStore((s) => s.selection);
  const snap = useStore((s) => s.snap);
  const fitRequest = useStore((s) => s.fitRequest);
  const playing = useStore((s) => s.playing);
  const sideOpen = useStore((s) => s.sideOpen);
  // Con el dedo, los imanes a los puntos y el umbral de arrastre crecen.
  const T = useCoarsePointer() ? TOUCH_HIT : 1;

  const wrapRef = useRef<HTMLDivElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [hover, setHover] = useState<Selection | null>(null);
  const [hoverTarget, setHoverTarget] = useState<Target | null>(null);
  const [ptr, setPtr] = useState<V2 | null>(null);
  const [segFrom, setSegFrom] = useState<Id | null>(null);
  const [picks, setPicks] = useState<Selection[]>([]);
  const [dragKind, setDragKind] = useState<Drag['kind'] | null>(null);
  const drag = useRef<Drag | null>(null);
  const pointers = useRef(new Map<number, V2>());
  const pinch = useRef<{ d0: number; mid0: V2; view0: ViewState } | null>(null);
  const lastFit = useRef<{ req: number; id: Id; w: number; h: number; lh: number } | null>(null);
  const autoView = useRef<ViewState | null>(null);
  // La barra de capas ocupa más filas en lienzos estrechos: se mide al montarse.
  const legendRO = useRef<ResizeObserver | null>(null);
  const [legendH, setLegendH] = useState(60);
  const legendRef = useCallback((el: HTMLDivElement | null) => {
    legendRO.current?.disconnect();
    legendRO.current = null;
    if (!el) return;
    const ro = new ResizeObserver(() => setLegendH(el.offsetHeight));
    ro.observe(el);
    legendRO.current = ro;
  }, []);

  // Tamaño del lienzo
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const r = entries[0].contentRect;
      setSize({ w: Math.round(r.width), h: Math.round(r.height) });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Encuadre automático (escenario sin vista guardada o petición explícita)
  useEffect(() => {
    if (size.w < 40 || size.h < 40) return;
    const pending = !lastFit.current || lastFit.current.req !== fitRequest;
    // Si el lienzo cambia de tamaño y nadie ha movido la vista automática, se vuelve a encuadrar.
    const lf = lastFit.current;
    const stale = !!view && view === autoView.current && (lf?.w !== size.w || lf?.h !== size.h || lf?.lh !== legendH);
    if (view && !pending && !stale) return;
    lastFit.current = { req: fitRequest, id: sc.id, w: size.w, h: size.h, lh: legendH };
    // En pantallas muy estrechas el panel lateral flota sobre el lienzo: el encuadre lo deja libre.
    const overlay = sideOpen && window.matchMedia('(max-width: 760px)').matches;
    const top = 30 + legendH + 14;
    const narrow = size.w < NARROW;
    const pad = { l: 64, r: 44 + (overlay ? Math.min(368, size.w * 0.5) : 0), t: Math.max(84, top), b: narrow ? 116 : 72 };
    const fitted = computeFit(sc, rom, pose.pos, resolved, size.w, size.h, pad);
    autoView.current = fitted;
    useStore.getState().setView(sc.id, fitted);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [size.w, size.h, legendH, view, fitRequest, sc.id]);

  // Al cambiar de herramienta o de escenario se descartan las operaciones a medias.
  useEffect(() => {
    setSegFrom(null);
    setPicks([]);
    setPtr(null);
  }, [tool, sc.id]);

  const xf: Xf | null = view && size.w > 0 ? { cx: view.cx, cy: view.cy, zoom: view.zoom, w: size.w, h: size.h } : null;

  useLayoutEffect(() => {
    canvasRegistry.svg = svgRef.current;
    canvasRegistry.view = view;
    canvasRegistry.width = size.w;
    canvasRegistry.height = size.h;
  });
  useEffect(
    () => () => {
      canvasRegistry.svg = null;
    },
    [],
  );

  // Puntos que se desplazan a lo largo del recorrido (se arrastran para recorrerlo).
  const moving = useMemo(() => {
    const s = new Set<Id>();
    if (!rom || rom.poses.length < 2) return s;
    for (const [id, a] of rom.poses[0]) {
      for (const p of rom.poses) {
        const b = p.get(id);
        if (b && dist(a, b) > 0.002) {
          s.add(id);
          break;
        }
      }
    }
    return s;
  }, [rom]);

  // Zoom con la rueda (oyente no pasivo para poder evitar el desplazamiento de la página).
  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const st = useStore.getState();
      const v = st.views[st.project.activeScenarioId];
      if (!v) return;
      const r = el.getBoundingClientRect();
      const s: V2 = [e.clientX - r.left, e.clientY - r.top];
      const k = e.ctrlKey ? 0.01 : e.deltaMode === 1 ? 0.05 : 0.0015;
      const z2 = clampZ(v.zoom * Math.exp(-e.deltaY * k));
      const x0: Xf = { ...v, w: r.width, h: r.height };
      const wp = toW(x0, s);
      st.setView(st.project.activeScenarioId, { cx: wp[0] - (s[0] - r.width / 2) / z2, cy: wp[1] + (s[1] - r.height / 2) / z2, zoom: z2 });
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [xf !== null]);

  // Teclado: Esc cancela; flechas desplazan el elemento seleccionado.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable)) return;
      const st = useStore.getState();
      if (st.dialog || st.confirm || st.copy || st.calibration) return;
      if (e.key === 'Escape') {
        if (drag.current || segFrom || picks.length) {
          drag.current = null;
          setDragKind(null);
          setSegFrom(null);
          setPicks([]);
          setPtr(null);
        } else if (st.tool !== 'select') st.setTool('select');
        else st.select(null);
        return;
      }
      const dirs: Record<string, V2> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
      const d = dirs[e.key];
      if (!d || !st.selection || e.ctrlKey || e.metaKey) return;
      const step = e.shiftKey ? 0.01 : 0.001;
      const dv = scale(d, step);
      const sel = st.selection;
      if (sel.kind === 'node' || sel.kind === 'ref' || sel.kind === 'force' || sel.kind === 'guides' || sel.kind === 'media') {
        e.preventDefault();
        st.updateScenario((s) => {
          if (sel.kind === 'node') {
            if (poseDiffers(s, pose.pos)) bakePose(s, pose.pos);
            const ids = new Set([sel.id, ...descendants(tree, sel.id)]);
            for (const n of s.nodes)
              if (ids.has(n.id)) {
                n.x += dv[0];
                n.y += dv[1];
              }
          } else if (sel.kind === 'ref') {
            const r = s.refs.find((x) => x.id === sel.id);
            if (r) {
              r.x1 += dv[0];
              r.x2 += dv[0];
              r.y1 += dv[1];
              r.y2 += dv[1];
            }
          } else if (sel.kind === 'force') {
            const f = s.forces.find((x) => x.id === sel.id);
            if (f?.attach.kind === 'free') {
              f.attach.x += dv[0];
              f.attach.y += dv[1];
            } else if (f?.attach.kind === 'segment') f.attach.t = Math.min(1, Math.max(0, f.attach.t + (d[0] + d[1]) * (e.shiftKey ? 0.05 : 0.01)));
          } else if (sel.kind === 'guides') {
            const g = guidesOf(s, pose.pos);
            s.guides = { x: g.c[0] + dv[0], y: g.c[1] + dv[1], angle: g.angle };
          } else if (sel.kind === 'media' && s.media) {
            s.media.cx += dv[0];
            s.media.cy += dv[1];
          }
        });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [segFrom, picks, pose, tree]);

  if (!xf) {
    return (
      <div ref={wrapRef} style={{ position: 'absolute', inset: 0 }}>
        <svg ref={svgRef} className="canvas-svg" />
      </div>
    );
  }

  // ───────────────────────── utilidades ─────────────────────────
  const local = (e: { clientX: number; clientY: number }): V2 => {
    const r = svgRef.current!.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };
  const step = gridSteps(xf.zoom).minor ?? gridSteps(xf.zoom).major / 2;
  const snapPt = (w: V2): V2 => (snap ? [Math.round(w[0] / step) * step, Math.round(w[1] / step) * step] : w);
  const snapAng = (a: number, deg = 5) => (snap ? Math.round(a / rad(deg)) * rad(deg) : a);
  const posOf = (id: Id): V2 | undefined => pose.pos.get(id) ?? (() => {
    const n = sc.nodes.find((x) => x.id === id);
    return n ? ([n.x, n.y] as V2) : undefined;
  })();
  const st = () => useStore.getState();
  const update = (recipe: (s: Scenario) => void) => st().updateScenario(recipe, { history: false });

  /** Prepara una edición geométrica: punto de deshacer y pose mostrada copiada a la base. */
  const beginGeometryEdit = () => {
    st().checkpoint();
    if (poseDiffers(sc, pose.pos)) update((s) => bakePose(s, pose.pos));
  };

  const nearestSegment = (w: V2, tolPx: number): { id: Id; t: number } | null => {
    let best: { id: Id; t: number; d: number } | null = null;
    for (const s of sc.segments) {
      const a = posOf(s.a);
      const b = posOf(s.b);
      if (!a || !b) continue;
      const ab = sub(b, a);
      const L2 = dot(ab, ab);
      if (L2 < 1e-12) continue;
      const t = Math.min(1, Math.max(0, dot(sub(w, a), ab) / L2));
      const d = dist(add(a, scale(ab, t)), w) * xf.zoom;
      if (d <= tolPx && (!best || d < best.d)) best = { id: s.id, t, d };
    }
    return best ? { id: best.id, t: best.t } : null;
  };

  const attachAt = (w: V2, target: Target | null): { attach: ForceAttachment; p: V2 } => {
    if (target?.kind === 'node') return { attach: { kind: 'node', nodeId: target.id }, p: posOf(target.id) ?? w };
    const seg = target?.kind === 'segment' ? nearestSegment(w, 30) : nearestSegment(w, 10);
    if (seg) {
      const s = sc.segments.find((x) => x.id === seg.id)!;
      const t = snap ? Math.round(seg.t * 20) / 20 : seg.t;
      return { attach: { kind: 'segment', segmentId: seg.id, t }, p: lerp(posOf(s.a)!, posOf(s.b)!, t) };
    }
    const nid = nearestNode(sc, pose.pos, w, (10 * T) / xf.zoom);
    if (nid) return { attach: { kind: 'node', nodeId: nid }, p: posOf(nid)! };
    const q = snapPt(w);
    return { attach: { kind: 'free', x: q[0], y: q[1] }, p: q };
  };

  const scrubTo = (track: Track, w: V2) => {
    if (!rom) return;
    const poses = rom.poses;
    const n = poses.length;
    const P = (i: number): V2 | null => {
      const ps = poses[i];
      if (track.kind === 'node') return ps.get(track.id) ?? null;
      const a = ps.get(track.a);
      const b = ps.get(track.b);
      return a && b ? lerp(a, b, track.u) : null;
    };
    const tCur = st().t;
    let best = -1;
    let bestD = Infinity;
    for (let i = 0; i < n; i++) {
      const p = P(i);
      if (!p) continue;
      const d = dist(p, w) + 0.01 * Math.abs(i / (n - 1) - tCur);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    if (best < 0) return;
    let bestT = best / (n - 1);
    let bestQ = Infinity;
    const a = P(best)!;
    for (const j of [best - 1, best + 1]) {
      if (j < 0 || j >= n) continue;
      const b = P(j);
      if (!b) continue;
      const ab = sub(b, a);
      const L2 = dot(ab, ab);
      if (L2 < 1e-14) continue;
      const u = Math.min(1, Math.max(0, dot(sub(w, a), ab) / L2));
      const dq = dist(add(a, scale(ab, u)), w);
      if (dq < bestQ) {
        bestQ = dq;
        bestT = (best + u * (j - best)) / (n - 1);
      }
    }
    st().setT(bestT);
  };

  // ───────────────────────── inicio de un arrastre ─────────────────────────
  const startDrag = (d: Extract<Drag, { kind: 'press' }>) => {
    const t = d.target;
    const w0 = toW(xf, d.s0);
    if (!t) {
      if (selection?.kind === 'media' && sc.media && layers.media) {
        st().checkpoint();
        return { kind: 'media', w0, c0: [sc.media.cx, sc.media.cy] } as Drag;
      }
      return { kind: 'pan', s0: d.s0, view0: view! } as Drag;
    }
    const sel = SELECTABLE[t.kind];
    if (sel) st().select({ kind: sel, id: t.id });
    if (t.kind === 'node' || t.kind === 'segment') {
      let nodeId: Id | null = t.kind === 'node' ? t.id : null;
      let track: Track | null = t.kind === 'node' ? { kind: 'node', id: t.id } : null;
      if (t.kind === 'segment') {
        const s = sc.segments.find((x) => x.id === t.id);
        if (!s) return null;
        const child = tree.segChild.get(s.id) ?? null;
        const parent = tree.segParent.get(s.id) ?? null;
        const a = posOf(s.a)!;
        const b = posOf(s.b)!;
        const ab = sub(b, a);
        const u = dot(ab, ab) > 1e-12 ? Math.min(1, Math.max(0, dot(sub(w0, a), ab) / dot(ab, ab))) : 0.5;
        track = { kind: 'seg', a: s.a, b: s.b, u };
        if (!child || !parent) {
          beginGeometryEdit();
          const from = new Map<Id, V2>([s.a, s.b].map((id) => [id, posOf(id)!]));
          return { kind: 'move', ids: new Set([s.a, s.b]), anchor: s.a, w0, from } as Drag;
        }
        nodeId = child;
      }
      if (!nodeId) return null;
      const movesWithRom = moving.has(nodeId) || (t.kind === 'segment' && track?.kind === 'seg' && (moving.has(track.a) || moving.has(track.b)));
      if (movesWithRom && !d.shift && rom) {
        st().setPlaying(false);
        return { kind: 'scrub', track: track! } as Drag;
      }
      beginGeometryEdit();
      const from = new Map<Id, V2>();
      for (const n of sc.nodes) from.set(n.id, posOf(n.id)!);
      const parent = tree.parentNode.get(nodeId);
      if (parent && !d.shift && !d.alt) {
        const pivot = posOf(parent)!;
        return { kind: 'rotate', nodeId, pivot, a0: angleOf(sub(w0, pivot)), seg0: angleOf(sub(posOf(nodeId)!, pivot)), from } as Drag;
      }
      const ids = d.alt ? new Set([nodeId]) : new Set([nodeId, ...descendants(tree, nodeId)]);
      return { kind: 'move', ids, anchor: nodeId, w0, from } as Drag;
    }
    if (t.kind === 'force') {
      const f = sc.forces.find((x) => x.id === t.id);
      if (!f) return null;
      st().checkpoint();
      if (t.part === 'head') return { kind: 'forceHead', id: f.id } as Drag;
      return { kind: 'forceShaft', id: f.id, free: f.attach.kind === 'free', last: f.attach } as Drag;
    }
    if (t.kind === 'ref') {
      const r = sc.refs.find((x) => x.id === t.id);
      if (!r) return null;
      st().checkpoint();
      return { kind: 'ref', id: r.id, part: t.part ?? 'line', w0, r0: { ...r } } as Drag;
    }
    if (t.kind === 'guides') {
      st().checkpoint();
      if (!sc.guides) {
        const g = guidesOf(sc, pose.pos);
        update((s) => {
          s.guides = { x: g.c[0], y: g.c[1], angle: g.angle };
        });
      }
      return { kind: 'guides', part: t.part ?? 'center' } as Drag;
    }
    return { kind: 'pan', s0: d.s0, view0: view! } as Drag;
  };

  // ───────────────────────── arrastre en curso ─────────────────────────
  const applyDrag = (d: Drag, s: V2, e: { shiftKey: boolean }) => {
    const w = toW(xf, s);
    switch (d.kind) {
      case 'pan': {
        const dx = s[0] - d.s0[0];
        const dy = s[1] - d.s0[1];
        st().setView(sc.id, { cx: d.view0.cx - dx / d.view0.zoom, cy: d.view0.cy + dy / d.view0.zoom, zoom: d.view0.zoom });
        return;
      }
      case 'scrub':
        scrubTo(d.track, w);
        return;
      case 'rotate': {
        let delta = angleOf(sub(w, d.pivot)) - d.a0;
        if (snap) delta = snapAng(d.seg0 + delta) - d.seg0;
        update((sc2) => rotateSubtree(sc2, tree, d.nodeId, d.pivot, delta, d.from));
        return;
      }
      case 'move': {
        let dv = sub(w, d.w0);
        if (snap) {
          const a0 = d.from.get(d.anchor)!;
          dv = sub(snapPt(add(a0, dv)), a0);
        }
        update((sc2) => {
          for (const n of sc2.nodes)
            if (d.ids.has(n.id)) {
              const p0 = d.from.get(n.id)!;
              n.x = p0[0] + dv[0];
              n.y = p0[1] + dv[1];
            }
        });
        return;
      }
      case 'forceHead': {
        const rf = resolved.find((r) => r.force.id === d.id);
        if (!rf?.point) return;
        const v = sub(w, rf.point);
        const L = len(v);
        if (L < 1e-6) return;
        const sign = rf.magnitude < 0 ? -1 : 1;
        update((sc2) => {
          const f = sc2.forces.find((x) => x.id === d.id);
          if (!f) return;
          const ang = snapAng(angleOf(scale(v, sign)));
          if (f.dir.kind === 'absolute') f.dir.angle = ang;
          else if (f.dir.kind === 'relative') {
            const segId = f.dir.segmentId ?? (f.attach.kind === 'segment' ? f.attach.segmentId : rf.segId);
            const base = segDirAngle(sc2, pose.pos, segId);
            if (base !== null) f.dir.angle = wrapPi(ang - base);
          }
          const capped = f.internal && Math.abs(rf.magnitude) * sc2.forceScale * xf.zoom > internalArrowCap(sc2, resolved, xf.zoom);
          if (capped) return;
          const along = f.dir.kind === 'toward' && rf.dir ? Math.max(0, dot(v, rf.dir)) : L;
          const F = along / sc2.forceScale;
          if (f.mag.kind === 'force') f.mag.value = snap ? Math.max(1, Math.round(F)) : F;
          else if (f.mag.kind === 'mass') {
            const m = F / (G0 * (f.mag.factor || 1));
            f.mag.mass = snap ? Math.max(0.5, Math.round(m * 2) / 2) : m;
          }
        });
        return;
      }
      case 'forceShaft': {
        const nid = nearestNode(sc, pose.pos, w, (12 * T) / xf.zoom);
        let attach: ForceAttachment | null = null;
        if (nid) attach = { kind: 'node', nodeId: nid };
        else {
          const seg = nearestSegment(w, 14);
          if (seg) {
            const prev = d.last.kind === 'segment' && d.last.segmentId === seg.id ? d.last.offset : undefined;
            attach = { kind: 'segment', segmentId: seg.id, t: snap ? Math.round(seg.t * 20) / 20 : seg.t, ...(prev ? { offset: prev } : {}) };
          } else if (d.free) {
            const q = snapPt(w);
            attach = { kind: 'free', x: q[0], y: q[1] };
          }
        }
        if (!attach) return;
        d.last = attach;
        const a = attach;
        update((sc2) => {
          const f = sc2.forces.find((x) => x.id === d.id);
          if (f) f.attach = a;
        });
        return;
      }
      case 'ref': {
        update((sc2) => {
          const r = sc2.refs.find((x) => x.id === d.id);
          if (!r) return;
          if (d.part === 'line') {
            let dv = sub(w, d.w0);
            if (snap) dv = sub(snapPt(add([d.r0.x1, d.r0.y1], dv)), [d.r0.x1, d.r0.y1]);
            r.x1 = d.r0.x1 + dv[0];
            r.y1 = d.r0.y1 + dv[1];
            r.x2 = d.r0.x2 + dv[0];
            r.y2 = d.r0.y2 + dv[1];
          } else {
            const fixed: V2 = d.part === 'p1' ? [d.r0.x2, d.r0.y2] : [d.r0.x1, d.r0.y1];
            const q = straighten(fixed, w, snap);
            if (d.part === 'p1') {
              r.x1 = q[0];
              r.y1 = q[1];
            } else {
              r.x2 = q[0];
              r.y2 = q[1];
            }
          }
        });
        return;
      }
      case 'guides': {
        update((sc2) => {
          const g = sc2.guides ?? { x: 0, y: 0, angle: Math.PI / 2 };
          if (d.part === 'rotate') g.angle = snapAng(angleOf(sub(w, [g.x, g.y])), 15);
          else {
            const q = snapPt(w);
            g.x = q[0];
            g.y = q[1];
          }
          sc2.guides = g;
        });
        return;
      }
      case 'media': {
        const dv = sub(w, d.w0);
        update((sc2) => {
          if (!sc2.media) return;
          sc2.media.cx = d.c0[0] + dv[0];
          sc2.media.cy = d.c0[1] + dv[1];
        });
        return;
      }
      case 'newForce':
      case 'newRef':
      case 'calib':
        setPtr(s);
        return;
      default:
        void e;
    }
  };

  // ───────────────────────── fin de un arrastre ─────────────────────────
  const finishDrag = (d: Drag, s: V2) => {
    const w = toW(xf, s);
    if (d.kind === 'newForce') {
      const dragged = dist(s, d.s0) > 10;
      const v = sub(w, d.p);
      const ang = dragged ? snapAng(angleOf(v)) : -Math.PI / 2;
      const F = dragged ? Math.max(1, Math.round(len(v) / sc.forceScale)) : 50;
      let id = '';
      st().updateScenario((sc2) => {
        id = addForce(sc2, { type: 'load', internal: false, attach: d.attach, dir: { kind: 'absolute', angle: ang }, mag: { kind: 'force', value: F }, showLine: true });
        if (!sc2.analysis.forceId) sc2.analysis.forceId = id;
      });
      st().select({ kind: 'force', id });
    } else if (d.kind === 'newRef') {
      const b = straighten(d.a, snapPt(w), snap);
      if (dist(b, d.a) * xf.zoom > 10) {
        const id = uid('ref');
        st().updateScenario((sc2) => {
          sc2.refs.push({ id, name: nextName('Referencia', sc2.refs.map((r) => r.name)), x1: d.a[0], y1: d.a[1], x2: b[0], y2: b[1] });
        });
        st().select({ kind: 'ref', id });
      }
    } else if (d.kind === 'calib') {
      if (dist(w, d.a) * xf.zoom > 10) {
        st().setCalibration({ a: d.a, b: w });
        st().setTool('select');
      }
    }
    setPtr(null);
  };

  // ───────────────────────── clics de herramienta ─────────────────────────
  const click = (s: V2, target: Target | null) => {
    const w = toW(xf, s);
    const S = st();
    if (tool === 'select' || tool === 'pan') {
      if (target && SELECTABLE[target.kind]) S.select({ kind: SELECTABLE[target.kind], id: target.id });
      else S.select(null);
      return;
    }
    if (tool === 'joint' || tool === 'point') {
      if (target?.kind === 'node') {
        S.select({ kind: 'node', id: target.id });
        return;
      }
      const prev = S.selection?.kind === 'node' ? S.selection.id : null;
      const p = snapPt(w);
      let id = '';
      S.updateScenario((sc2) => {
        if (poseDiffers(sc2, pose.pos)) bakePose(sc2, pose.pos);
        id = addNode(sc2, tool === 'joint' ? 'joint' : 'point', p);
        if (prev && sc2.nodes.some((n) => n.id === prev)) addSegment(sc2, prev, id);
      });
      S.select({ kind: 'node', id });
      return;
    }
    if (tool === 'segment') {
      let nodeId = target?.kind === 'node' ? target.id : null;
      if (!nodeId) {
        const p = snapPt(w);
        S.updateScenario((sc2) => {
          if (poseDiffers(sc2, pose.pos)) bakePose(sc2, pose.pos);
          nodeId = addNode(sc2, 'point', p);
          if (segFrom && sc2.nodes.some((n) => n.id === segFrom)) addSegment(sc2, segFrom, nodeId);
        });
        setSegFrom(nodeId);
        if (nodeId) S.select({ kind: 'node', id: nodeId });
        return;
      }
      if (!segFrom) {
        setSegFrom(nodeId);
        return;
      }
      if (nodeId === segFrom) return;
      if (sc.segments.some((x) => (x.a === segFrom && x.b === nodeId) || (x.a === nodeId && x.b === segFrom))) {
        S.toast('Ya existe un segmento entre esos dos puntos.', 'error');
        setSegFrom(nodeId);
        return;
      }
      let segId: Id | null = null;
      const a = segFrom;
      const b = nodeId;
      S.updateScenario((sc2) => {
        if (poseDiffers(sc2, pose.pos)) bakePose(sc2, pose.pos);
        segId = addSegment(sc2, a, b);
      });
      if (segId) S.select({ kind: 'segment', id: segId });
      setSegFrom(nodeId);
      return;
    }
    if (tool === 'angle' || tool === 'distance') {
      if (!target || !['node', 'segment', 'force'].includes(target.kind)) {
        setPicks([]);
        return;
      }
      const item: Selection = { kind: target.kind as SelKind, id: target.id };
      const next = [...picks.filter((p) => !(p.kind === item.kind && p.id === item.id)), item];
      if (tool === 'angle') resolveAnglePicks(next);
      else resolveDistancePicks(next);
    }
  };

  const createMeasure = (kind: 'angle' | 'distance', m: Record<string, unknown>) => {
    const id = uid(kind === 'angle' ? 'ang' : 'dst');
    st().updateScenario((sc2) => {
      if (kind === 'angle') sc2.angles.push({ id, ...m } as Scenario['angles'][number]);
      else sc2.distances.push({ id, ...m } as Scenario['distances'][number]);
    });
    if (!layers.angles) st().setLayer('angles', true);
    st().select({ kind, id });
    setPicks([]);
  };

  const resolveAnglePicks = (p: Selection[]) => {
    const kinds = p.map((x) => x.kind);
    if (kinds.every((k) => k === 'node')) {
      if (p.length === 3) createMeasure('angle', { kind: 'three', a: p[0].id, vertex: p[1].id, b: p[2].id });
      else setPicks(p);
      return;
    }
    if (p.length === 2 && kinds[0] === 'segment' && kinds[1] === 'segment') return createMeasure('angle', { kind: 'segSeg', a: p[0].id, b: p[1].id });
    if (p.length === 2 && kinds.includes('segment') && kinds.includes('force')) {
      const seg = p.find((x) => x.kind === 'segment')!;
      const f = p.find((x) => x.kind === 'force')!;
      return createMeasure('angle', { kind: 'segForce', segmentId: seg.id, forceId: f.id });
    }
    const last = p[p.length - 1];
    setPicks(last.kind === 'force' ? [last] : [last]);
  };

  const resolveDistancePicks = (p: Selection[]) => {
    if (p.length < 2) {
      setPicks(p);
      return;
    }
    const node = p.find((x) => x.kind === 'node');
    const other = p.find((x) => x !== node);
    if (!node || !other) return setPicks([p[p.length - 1]]);
    if (other.kind === 'node') return createMeasure('distance', { kind: 'nodes', a: node.id, b: other.id });
    if (other.kind === 'force') return createMeasure('distance', { kind: 'nodeForceLine', nodeId: node.id, forceId: other.id });
    return createMeasure('distance', { kind: 'nodeSegmentLine', nodeId: node.id, segmentId: other.id });
  };

  // ───────────────────────── eventos de puntero ─────────────────────────
  const onPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    const s = local(e);
    pointers.current.set(e.pointerId, s);
    svgRef.current?.setPointerCapture(e.pointerId);
    if (pointers.current.size === 2) {
      // Pellizco: se abandona cualquier arrastre en curso.
      const [a, b] = [...pointers.current.values()];
      pinch.current = { d0: Math.max(10, dist(a, b)), mid0: lerp(a, b, 0.5), view0: view! };
      drag.current = null;
      setDragKind(null);
      setPtr(null);
      return;
    }
    if (pointers.current.size > 2) return;
    const target = targetOf(e);
    if (e.button === 1 || tool === 'pan') {
      drag.current = { kind: 'pan', s0: s, view0: view! };
      setDragKind('pan');
      return;
    }
    if (e.button !== 0) return;
    const w = toW(xf, s);
    if (tool === 'force') {
      if (target?.kind === 'force' && target.part === 'head') {
        drag.current = { kind: 'press', s0: s, target, shift: e.shiftKey, alt: e.altKey };
        return;
      }
      const { attach, p } = attachAt(w, target);
      drag.current = { kind: 'newForce', attach, p, s0: s };
      setDragKind('newForce');
      setPtr(s);
      return;
    }
    if (tool === 'ref') {
      drag.current = { kind: 'newRef', a: snapPt(w) };
      setDragKind('newRef');
      setPtr(s);
      return;
    }
    if (tool === 'calibrate') {
      drag.current = { kind: 'calib', a: w };
      setDragKind('calib');
      setPtr(s);
      return;
    }
    drag.current = { kind: 'press', s0: s, target, shift: e.shiftKey, alt: e.altKey };
  };

  const onPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const s = local(e);
    if (pointers.current.has(e.pointerId)) pointers.current.set(e.pointerId, s);
    if (pinch.current && pointers.current.size >= 2) {
      const [a, b] = [...pointers.current.values()];
      const p0 = pinch.current;
      const z2 = clampZ(p0.view0.zoom * (dist(a, b) / p0.d0));
      const mid = lerp(a, b, 0.5);
      const wm = toW({ ...p0.view0, w: xf.w, h: xf.h }, p0.mid0);
      st().setView(sc.id, { cx: wm[0] - (mid[0] - xf.w / 2) / z2, cy: wm[1] + (mid[1] - xf.h / 2) / z2, zoom: z2 });
      return;
    }
    const d = drag.current;
    if (!d) {
      const t = targetOf(e);
      const sel = t && SELECTABLE[t.kind] ? { kind: SELECTABLE[t.kind], id: t.id } : null;
      if (sel?.kind !== hover?.kind || sel?.id !== hover?.id) setHover(sel);
      if (t?.kind !== hoverTarget?.kind || t?.id !== hoverTarget?.id || t?.part !== hoverTarget?.part) setHoverTarget(t);
      if (tool === 'segment' && segFrom) setPtr(s);
      return;
    }
    if (d.kind === 'press') {
      if (dist(s, d.s0) < (e.pointerType === 'touch' ? 2 * DRAG_PX : DRAG_PX)) return;
      if (tool !== 'select') {
        // Con las herramientas de creación, arrastrar el fondo desplaza la vista.
        drag.current = d.target?.kind === 'force' && d.target.part === 'head' ? startDrag(d) : { kind: 'pan', s0: d.s0, view0: view! };
      } else drag.current = startDrag(d);
      setDragKind(drag.current?.kind ?? null);
      if (!drag.current) return;
    }
    applyDrag(drag.current!, s, e);
  };

  const endPointer = (e: React.PointerEvent<SVGSVGElement>, cancelled = false) => {
    const s = local(e);
    pointers.current.delete(e.pointerId);
    if (svgRef.current?.hasPointerCapture(e.pointerId)) svgRef.current.releasePointerCapture(e.pointerId);
    if (pinch.current) {
      if (pointers.current.size < 2) pinch.current = null;
      return;
    }
    const d = drag.current;
    drag.current = null;
    setDragKind(null);
    if (!d || cancelled) {
      setPtr(null);
      return;
    }
    if (d.kind === 'press') click(s, d.target);
    else finishDrag(d, s);
  };

  const onDoubleClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (tool !== 'select') return;
    const t = targetOf(e);
    if (!t) return;
    const S = st();
    if (t.kind === 'node' && sc.nodes.find((n) => n.id === t.id)?.kind === 'joint') {
      S.updateScenario((sc2) => {
        sc2.analysis.jointId = t.id;
      });
      S.setTab('analysis');
      S.toast(`Analizando la articulación «${sc.nodes.find((n) => n.id === t.id)?.name}».`);
    } else if (t.kind === 'force') {
      S.updateScenario((sc2) => {
        sc2.analysis.forceId = t.id;
      });
      S.setTab('analysis');
    }
  };

  // ───────────────────────── previsualizaciones ─────────────────────────
  const preview: React.ReactNode[] = [];
  const dcur = drag.current;
  if (tool === 'segment' && segFrom && ptr) {
    const a = posOf(segFrom);
    if (a) {
      const sa = toS(xf, a);
      preview.push(<line key="pv-seg" x1={sa[0]} y1={sa[1]} x2={ptr[0]} y2={ptr[1]} stroke={C.seg} strokeWidth={2.5} strokeDasharray="6 5" strokeLinecap="round" opacity={0.8} />);
    }
  }
  if (dcur?.kind === 'newForce' && ptr) {
    const p = toS(xf, dcur.p);
    const dragged = dist(ptr, dcur.s0) > 10;
    const tip = dragged ? ptr : add(p, [0, 60]);
    const u = sub(tip, p);
    const L = len(u);
    if (L > 4) {
      const n = scale(u, 1 / L);
      const base = sub(tip, scale(n, 10));
      const perp: V2 = [-n[1], n[0]];
      const F = dragged ? Math.max(1, Math.round(len(sub(toW(xf, ptr), dcur.p)) / sc.forceScale)) : 50;
      preview.push(
        <g key="pv-f" opacity={0.85}>
          <line x1={p[0]} y1={p[1]} x2={base[0]} y2={base[1]} stroke={C.force} strokeWidth={3} strokeLinecap="round" />
          <path d={`M${tip[0]},${tip[1]} L${base[0] + perp[0] * 4},${base[1] + perp[1] * 4} L${base[0] - perp[0] * 4},${base[1] - perp[1] * 4} Z`} fill={C.force} />
          <circle cx={p[0]} cy={p[1]} r={4} fill={C.force} />
          <Label x={tip[0] + n[0] * 16} y={tip[1] + n[1] * 16} color={C.force} weight={600}>
            {fmt.force(F)}
          </Label>
        </g>,
      );
    }
  }
  if ((dcur?.kind === 'newRef' || dcur?.kind === 'calib') && ptr) {
    const a = toS(xf, dcur.a);
    const bw = dcur.kind === 'newRef' ? straighten(dcur.a, snapPt(toW(xf, ptr)), snap) : toW(xf, ptr);
    const b = toS(xf, bw);
    const col = dcur.kind === 'newRef' ? C.ref : '#5ad1ff';
    preview.push(
      <g key="pv-l">
        <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={col} strokeWidth={dcur.kind === 'calib' ? 2 : 1.5} strokeDasharray={dcur.kind === 'calib' ? '5 4' : undefined} />
        {dcur.kind === 'calib' && (
          <>
            <circle cx={a[0]} cy={a[1]} r={5} fill="none" stroke={col} strokeWidth={2} />
            <circle cx={b[0]} cy={b[1]} r={5} fill="none" stroke={col} strokeWidth={2} />
          </>
        )}
        <Label x={(a[0] + b[0]) / 2} y={(a[1] + b[1]) / 2 - 12} color={col}>
          {fmt.length(dist(dcur.a, bw))}
        </Label>
      </g>,
    );
  }

  // ───────────────────────── barra de ayuda ─────────────────────────
  const hint = hintText();
  function hintText(): React.ReactNode {
    if (dragKind === 'scrub') return 'Recorriendo el movimiento: suelta para fijar la posición.';
    if (dragKind === 'rotate') return 'Girando alrededor de la articulación (las longitudes no cambian). Mayús: mover libre.';
    if (dragKind === 'move') return 'Moviendo la geometría.';
    if (dragKind === 'forceHead') return 'Dirección y magnitud de la fuerza.';
    if (dragKind === 'forceShaft') return 'Punto de aplicación: acércalo a un punto o a un segmento.';
    switch (tool) {
      case 'select': {
        const h = hoverTarget;
        if (h?.kind === 'node' || h?.kind === 'segment') {
          const nodeId = h.kind === 'node' ? h.id : (tree.segChild.get(h.id) ?? null);
          if (nodeId && rom && moving.has(nodeId)) return 'Arrastra para recorrer el movimiento · Mayús + arrastrar: editar la geometría';
          const parent = nodeId ? tree.parentNode.get(nodeId) : undefined;
          if (parent) return `Arrastra para girar alrededor de «${sc.nodes.find((n) => n.id === parent)?.name}» · Mayús: mover libre · Alt: sólo este punto`;
          if (nodeId && nodeId === sc.rootId) return 'Arrastra para mover todo el modelo · Alt: sólo este punto · Doble clic: analizar esta articulación';
          return 'Arrastra para mover.';
        }
        if (h?.kind === 'force') return h.part === 'head' ? 'Arrastra la punta: dirección y magnitud · Doble clic: analizar esta fuerza' : 'Arrastra el cuerpo para mover el punto de aplicación por el segmento.';
        if (h?.kind === 'guides') return h.part === 'rotate' ? 'Arrastra para orientar las trazas de los planos.' : 'Arrastra para colocar las trazas de los planos.';
        if (selection?.kind === 'media' && sc.media) return 'Arrastra el fondo para colocar la foto o el vídeo. Escala y giro en el panel.';
        return 'Clic: seleccionar · Doble clic en una articulación: analizarla · Arrastrar el fondo: desplazar · Rueda o pellizco: zoom';
      }
      case 'pan':
        return 'Arrastra para desplazar la vista. Rueda o pellizco: zoom.';
      case 'joint':
      case 'point':
        return `Clic: nueva ${tool === 'joint' ? 'articulación' : 'punto'}. Si hay un punto seleccionado, se une a él con un segmento. Esc: empezar otra cadena.`;
      case 'segment':
        return segFrom ? 'Clic en el otro extremo (o en un hueco para crear un punto). Esc: terminar.' : 'Clic en el primer extremo del segmento.';
      case 'force':
        return 'Pulsa sobre un punto o un segmento y arrastra: dirección y magnitud. Un clic crea una fuerza vertical de 50 N.';
      case 'angle':
        if (picks.length === 1 && picks[0].kind === 'segment')
          return (
            <span style={{ pointerEvents: 'auto' }}>
              Clic en otro segmento o en una fuerza, o mide con{' '}
              <button className="btn sm" onClick={() => createMeasure('angle', { kind: 'segRef', segmentId: picks[0].id, ref: 'horizontal' })}>
                la horizontal
              </button>{' '}
              <button className="btn sm" onClick={() => createMeasure('angle', { kind: 'segRef', segmentId: picks[0].id, ref: 'vertical' })}>
                la vertical
              </button>
            </span>
          );
        if (picks.length && picks.every((p) => p.kind === 'node')) return picks.length === 1 ? 'Clic en el vértice del ángulo.' : 'Clic en el tercer punto.';
        return 'Ángulo: tres puntos (el segundo es el vértice), dos segmentos, o un segmento y una fuerza.';
      case 'distance':
        return picks.length ? 'Clic en otro punto, una fuerza (distancia a su línea de acción) o un segmento.' : 'Distancia: clic en un punto.';
      case 'ref':
        return 'Arrastra para trazar una línea de referencia (suelo, banco, vertical). Se ajusta a horizontal y vertical.';
      case 'calibrate':
        return 'Marca dos puntos de la foto cuya distancia real conozcas (p. ej. los extremos de un disco de 45 cm).';
    }
    return null;
  }

  const { major } = gridSteps(xf.zoom);
  const zoomBy = (k: number) => {
    const z2 = clampZ(xf.zoom * k);
    st().setView(sc.id, { cx: xf.cx, cy: xf.cy, zoom: z2 });
  };
  const allPicks = segFrom ? [...picks, { kind: 'node' as SelKind, id: segFrom }] : picks;
  const cursor = tool === 'pan' || dragKind === 'pan' ? (dragKind === 'pan' ? 'grabbing' : 'grab') : tool === 'select' ? 'default' : 'crosshair';

  return (
    <div ref={wrapRef} style={{ position: 'absolute', inset: 0 }}>
      {layers.media && <MediaLayer view={view!} width={xf.w} height={xf.h} />}
      <svg
        ref={svgRef}
        className="canvas-svg"
        width={xf.w}
        height={xf.h}
        role="application"
        aria-label={`Lienzo del escenario ${sc.name}`}
        style={{ cursor }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={(e) => endPointer(e)}
        onPointerCancel={(e) => endPointer(e, true)}
        onPointerLeave={() => {
          if (!drag.current) {
            setHover(null);
            setHoverTarget(null);
          }
        }}
        onDoubleClick={onDoubleClick}
        onContextMenu={(e) => e.preventDefault()}
      >
        {layers.grid && <Grid xf={xf} />}
        <ModelDrawing sc={sc} xf={xf} pos={pose.pos} resolved={resolved} ja={ja} km={km} fmt={fmt} layers={layers} selection={selection} hover={hover} picks={allPicks} interactive reserved={reservedZones(xf.w, xf.h, legendH, layers.rulers, !!hint && !playing)} />
        <g pointerEvents="none">{preview}</g>
        {layers.rulers && (
          <g pointerEvents="none">
            <Rulers xf={xf} fmt={fmt} />
          </g>
        )}
      </svg>

      <div className="legend-bar" role="toolbar" aria-label="Capas" ref={legendRef}>
        {LEGEND.map((l) => (
          <button key={l.key} aria-pressed={layers[l.key]} onClick={() => st().toggleLayer(l.key)} title={`Mostrar u ocultar: ${l.label.toLowerCase()}`}>
            <span className="swatch" style={{ background: l.color }} />
            {l.label}
          </button>
        ))}
        <span className="legend-gap" />
        <button aria-pressed={layers.angles} onClick={() => st().toggleLayer('angles')}>
          <span className="swatch" style={{ background: C.measure }} />
          Medidas
        </button>
        <button aria-pressed={layers.labels} onClick={() => st().toggleLayer('labels')}>
          Etiquetas
        </button>
        {sc.silhouette && (
          <button aria-pressed={layers.silhouette} onClick={() => st().toggleLayer('silhouette')}>
            Silueta
          </button>
        )}
        <button aria-pressed={layers.planes} onClick={() => st().toggleLayer('planes')}>
          <span className="swatch" style={{ background: C.plane }} />
          Planos
        </button>
        {sc.media && (
          <button aria-pressed={layers.media} onClick={() => st().toggleLayer('media')}>
            Foto/vídeo
          </button>
        )}
      </div>

      {sc.nodes.length === 0 && tool === 'select' && (
        <div className="empty-stage">
          <div>
            <h2 style={{ margin: 0, fontSize: 17 }}>Escenario vacío</h2>
            <p>Abre un ejercicio de la biblioteca (está ordenada por planos) o dibuja el modelo: articulaciones, segmentos y fuerzas.</p>
            <div className="row" style={{ gap: 8 }}>
              <button className="btn primary" onClick={() => st().openDialog('library')}>
                Abrir biblioteca
              </button>
              <button className="btn" onClick={() => st().setTool('joint')}>
                Dibujar articulaciones
              </button>
            </div>
          </div>
        </div>
      )}

      {hint && !playing && <div className="hint-bar">{hint}</div>}

      <div className="view-ctrl" role="toolbar" aria-label="Vista">
        <button onClick={() => zoomBy(1 / 1.25)} title="Alejar" aria-label="Alejar">
          <Icon name="minus" />
        </button>
        <span style={{ alignSelf: 'center', padding: '0 6px', fontSize: 12, color: 'var(--cv-ink-2)', fontVariantNumeric: 'tabular-nums' }} title="Tamaño de un cuadro de la cuadrícula">
          □ {fmt.length(major)}
        </span>
        <button onClick={() => zoomBy(1.25)} title="Acercar" aria-label="Acercar">
          <Icon name="plus" />
        </button>
        <button onClick={() => st().requestFit()} title="Encuadrar el modelo (0)" aria-label="Encuadrar el modelo">
          <Icon name="fit" />
        </button>
        <button aria-pressed={layers.grid} onClick={() => st().toggleLayer('grid')} title="Cuadrícula" aria-label="Cuadrícula">
          <Icon name="grid" />
        </button>
        <button aria-pressed={layers.rulers} onClick={() => st().toggleLayer('rulers')} title="Reglas" aria-label="Reglas">
          <Icon name="distance" />
        </button>
        <button aria-pressed={snap} onClick={() => st().setSnap(!snap)} title="Ajustar a la cuadrícula y a ángulos de 5°" aria-label="Ajuste">
          <Icon name="magnet" />
        </button>
      </div>
    </div>
  );
}

/** Ajusta un extremo para que la línea quede horizontal o vertical si está cerca (o a 15° con el ajuste activo). */
function straighten(a: V2, b: V2, snap: boolean): V2 {
  const v = sub(b, a);
  const L = len(v);
  if (L < 1e-9) return b;
  const ang = angleOf(v);
  const stepA = snap ? rad(15) : rad(90);
  const near = Math.round(ang / stepA) * stepA;
  if (snap || Math.abs(wrapPi(ang - near)) < rad(4)) return add(a, scale(fromAngle(near), L));
  return b;
}

/** Ancho de lienzo por debajo del cual la barra de ayuda pasa encima de los controles de vista (ver app.css). */
const NARROW = 700;

/** Zonas de pantalla tapadas por la interfaz flotante, que las etiquetas del modelo evitan. */
function reservedZones(w: number, h: number, legendH: number, rulers: boolean, hint: boolean): [number, number, number, number][] {
  const zones: [number, number, number, number][] = [[0, 0, w, 30 + legendH + 6]];
  if (rulers) zones.push([0, 0, 24, h]);
  if (w < NARROW) {
    zones.push([0, h - (hint ? 110 : 52), w, h]);
  } else {
    zones.push([w - 300, h - 52, w, h]);
    if (hint) zones.push([0, h - 52, Math.min(w - 300, 700), h]);
  }
  return zones;
}
