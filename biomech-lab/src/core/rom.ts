/**
 * Análisis a lo largo del recorrido (ROM): muestrea el movimiento y calcula,
 * en cada posición, los ángulos articulares y los momentos de todas las fuerzas.
 */
import type { Id, Scenario } from './model';
import type { Kinematics, PoseResult } from './kinematics';
import { evaluatePose, jointAngles } from './kinematics';
import type { V2 } from './vector';
import { analyzeJoint, jointIds, resolveForces } from './analysis';

export interface RomForceValue {
  Mz: number;
  momentArm: number;
  rLen: number;
  thetaRF: number;
  applicationAngle: number | null;
  F: number;
  included: boolean;
  valid: boolean;
}

export interface RomJointValue {
  anatomical: number | null;
  interior: number | null;
  externalNet: number;
  internalNet: number;
  requiredInternal: number;
  forces: Record<Id, RomForceValue>;
}

export interface RomPoint {
  t: number;
  converged: boolean;
  displayAngle: number | null;
  joints: Record<Id, RomJointValue>;
}

export interface RomData {
  points: RomPoint[];
  poses: Map<Id, V2>[];
  qs: number[][];
  allConverged: boolean;
}

export function computeRom(sc: Scenario, km: Kinematics, n = 121): RomData {
  const points: RomPoint[] = [];
  const poses: Map<Id, V2>[] = [];
  const qs: number[][] = [];
  let warm: number[] | undefined;
  let allConverged = true;
  const joints = jointIds(sc);
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0 : i / (n - 1);
    const pose = evaluatePose(km, t, warm);
    warm = pose.q;
    if (!pose.converged) allConverged = false;
    poses.push(pose.pos);
    qs.push(pose.q);
    points.push(analyzePose(sc, km, pose, t, joints));
  }
  return { points, poses, qs, allConverged };
}

export function analyzePose(sc: Scenario, km: Kinematics, pose: PoseResult, t: number, joints = jointIds(sc)): RomPoint {
  const resolved = resolveForces(sc, km.tree, pose.pos);
  const out: RomPoint = { t, converged: pose.converged, displayAngle: null, joints: {} };
  for (const j of joints) {
    const ja = analyzeJoint(sc, km.tree, pose.pos, resolved, j);
    if (!ja) continue;
    const ang = jointAngles(sc, km, pose.pos, j);
    const forces: Record<Id, RomForceValue> = {};
    for (const f of ja.forces)
      forces[f.forceId] = {
        Mz: f.Mz,
        momentArm: f.momentArm,
        rLen: f.rLen,
        thetaRF: f.thetaRF,
        applicationAngle: f.applicationAngle,
        F: f.F,
        included: f.included,
        valid: f.valid,
      };
    out.joints[j] = {
      anatomical: ang.anatomical,
      interior: ang.interior,
      externalNet: ja.externalNet,
      internalNet: ja.internalNet,
      requiredInternal: ja.requiredInternal,
      forces,
    };
  }
  const dj = sc.motion.displayJointId;
  if (dj && out.joints[dj]) out.displayAngle = out.joints[dj].anatomical;
  return out;
}

/** Pose en t usando como arranque la muestra más próxima del recorrido (continuidad de la solución). */
export function poseAt(km: Kinematics, rom: RomData | null, t: number): PoseResult {
  if (!rom || !rom.qs.length) return evaluatePose(km, t);
  const k = Math.round(Math.min(1, Math.max(0, t)) * (rom.qs.length - 1));
  return evaluatePose(km, t, rom.qs[k]);
}
