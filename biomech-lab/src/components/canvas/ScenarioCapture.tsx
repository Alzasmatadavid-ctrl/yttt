/**
 * Captura estática de un escenario (biblioteca, comparación): el modelo en la pose pedida,
 * encuadrado en el tamaño dado y dibujado con el mismo código que el lienzo.
 */
import { useMemo } from 'react';
import type { Id, Scenario } from '../../core/model';
import { analyzeJoint, resolveForces } from '../../core/analysis';
import { evaluatePose } from '../../core/kinematics';
import { computeRom } from '../../core/rom';
import type { V2 } from '../../core/vector';
import { makeFormatter } from '../../core/units';
import { computeModel, hasMotion } from '../../state/model';
import { DEFAULT_LAYERS, useStore, type LayerKey } from '../../state/store';
import { CameraBadge, Grid, ModelDrawing } from './drawing';
import { computeFit } from './Canvas';

export interface CaptureProps {
  sc: Scenario;
  width: number;
  height: number;
  /** 'max': pose de máximo momento externo en la articulación analizada; 'start' | 'end' | t (0..1). */
  at?: 'max' | 'start' | 'end' | number;
  /** Dibujar las trazas de los planos anatómicos. */
  planes?: boolean;
  /** Mostrar la etiqueta de la vista de cámara en una esquina. */
  showCamera?: boolean;
}

interface Prepared {
  t: number;
  pos: Map<Id, V2>;
  model: ReturnType<typeof computeModel>;
  poses: Map<Id, V2>[];
}

const cache = new WeakMap<Scenario, Map<string, Prepared>>();

function prepare(sc: Scenario, at: CaptureProps['at']): Prepared {
  const key = String(at ?? 'max');
  let m = cache.get(sc);
  if (!m) {
    m = new Map();
    cache.set(sc, m);
  }
  const hit = m.get(key);
  if (hit) return hit;
  const model = computeModel(sc);
  let t = 0.5;
  let poses: Map<Id, V2>[] = [];
  if (hasMotion(model.km)) {
    if (at === 'start') t = 0;
    else if (at === 'end') t = 1;
    else if (typeof at === 'number') t = Math.min(1, Math.max(0, at));
    const rom = computeRom(sc, model.km, 41);
    poses = rom.poses;
    if (at === undefined || at === 'max') {
      const j = sc.analysis.jointId;
      let best = -1;
      rom.points.forEach((p) => {
        const v = j ? Math.abs(p.joints[j]?.externalNet ?? 0) : 0;
        if (v > best + 1e-9) {
          best = v;
          t = p.t;
        }
      });
    }
  }
  const pose = evaluatePose(model.km, t);
  const out = { t, pos: pose.pos, model, poses };
  m.set(key, out);
  return out;
}

export function ScenarioCapture({ sc, width, height, at = 'max', planes = false, showCamera = false }: CaptureProps) {
  const data = useMemo(() => {
    const p = prepare(sc, at);
    const resolved = resolveForces(sc, p.model.tree, p.pos);
    const ja = sc.analysis.jointId ? analyzeJoint(sc, p.model.tree, p.pos, resolved, sc.analysis.jointId) : null;
    const rom = p.poses.length ? { points: [], poses: p.poses, qs: [], allConverged: true } : null;
    const pad = { l: 14, r: 14, t: showCamera ? 34 : 14, b: 14 };
    const view = computeFit(sc, rom, p.pos, resolved, width, height, pad);
    return { ...p, resolved, ja, view };
  }, [sc, at, width, height, showCamera]);

  const units = useStore((s) => s.project.units);
  const fmt = useMemo(() => makeFormatter(units), [units]);
  const layers: Record<LayerKey, boolean> = { ...DEFAULT_LAYERS, planes, labels: true, angles: false, grid: true, rulers: false, media: false };
  const xf = { cx: data.view.cx, cy: data.view.cy, zoom: data.view.zoom, w: width, h: height };

  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`Captura: ${sc.name}`} style={{ display: 'block', background: '#1a1e23', borderRadius: 8 }}>
      <Grid xf={xf} />
      <ModelDrawing sc={sc} xf={xf} pos={data.pos} resolved={data.resolved} ja={data.ja} km={data.model.km} fmt={fmt} layers={layers} compact />
      {showCamera && <CameraBadge sc={sc} x={8} y={8} />}
    </svg>
  );
}
