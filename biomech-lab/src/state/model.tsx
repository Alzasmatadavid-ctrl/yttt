/**
 * Cálculos derivados del escenario activo, memorizados y compartidos por contexto:
 * árbol cinemático, recorrido (ROM), pose en la posición t, fuerzas resueltas y
 * análisis de la articulación seleccionada.
 */
import { createContext, useContext, useDeferredValue, useMemo, type ReactNode } from 'react';
import type { Id, Scenario } from '../core/model';
import type { Kinematics, PoseResult, Tree } from '../core/kinematics';
import { buildKinematics, buildTree } from '../core/kinematics';
import type { JointAnalysis, ResolvedForce } from '../core/analysis';
import { analyzeJoint, resolveForces } from '../core/analysis';
import type { RomData } from '../core/rom';
import { computeRom, poseAt } from '../core/rom';
import type { Formatter } from '../core/units';
import { makeFormatter } from '../core/units';
import { useActiveScenario, useStore } from './store';

export const ROM_SAMPLES = 121;

export interface ModelState {
  sc: Scenario;
  tree: Tree;
  km: Kinematics;
  /** Recorrido muestreado (null si el escenario no tiene movimiento). */
  rom: RomData | null;
  /** El ROM se está recalculando para una versión más reciente del escenario. */
  romStale: boolean;
  t: number;
  pose: PoseResult;
  resolved: ResolvedForce[];
  /** Análisis de la articulación seleccionada en sc.analysis.jointId. */
  ja: JointAnalysis | null;
  fmt: Formatter;
  /** Análisis de cualquier articulación en la pose actual. */
  analyze: (jointId: Id) => JointAnalysis | null;
}

const Ctx = createContext<ModelState | null>(null);

export function hasMotion(km: Kinematics): boolean {
  return km.hasMotion || km.constraints.length > 0;
}

export function computeModel(sc: Scenario) {
  const tree = buildTree(sc);
  const km = buildKinematics(sc, tree);
  return { tree, km };
}

export function ModelProvider({ children }: { children: ReactNode }) {
  const sc = useActiveScenario();
  const t = useStore((s) => s.t);
  const units = useStore((s) => s.project.units);
  const { tree, km } = useMemo(() => computeModel(sc), [sc]);
  // El recorrido completo se calcula con la versión diferida para no bloquear los arrastres.
  const deferredSc = useDeferredValue(sc);
  const romModel = useMemo(() => {
    const m = deferredSc === sc ? { tree, km } : computeModel(deferredSc);
    return hasMotion(m.km) ? computeRom(deferredSc, m.km, ROM_SAMPLES) : null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deferredSc]);
  const romStale = deferredSc !== sc;
  const pose = useMemo(() => poseAt(km, romStale ? null : romModel, t), [km, romModel, romStale, t]);
  const resolved = useMemo(() => resolveForces(sc, tree, pose.pos), [sc, tree, pose]);
  const ja = useMemo(
    () => (sc.analysis.jointId ? analyzeJoint(sc, tree, pose.pos, resolved, sc.analysis.jointId) : null),
    [sc, tree, pose, resolved],
  );
  const fmt = useMemo(() => makeFormatter(units), [units]);
  const value = useMemo<ModelState>(
    () => ({
      sc,
      tree,
      km,
      rom: romModel,
      romStale,
      t,
      pose,
      resolved,
      ja,
      fmt,
      analyze: (jointId: Id) => analyzeJoint(sc, tree, pose.pos, resolved, jointId),
    }),
    [sc, tree, km, romModel, romStale, t, pose, resolved, ja, fmt],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useModel(): ModelState {
  const v = useContext(Ctx);
  if (!v) throw new Error('useModel fuera de ModelProvider');
  return v;
}
