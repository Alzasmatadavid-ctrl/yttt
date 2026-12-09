import { describe, expect, it } from 'vitest';
import { buildTemplate, TEMPLATES } from './index';
import { buildKinematics, evaluatePose } from '../kinematics';
import { computeRom } from '../rom';
import { analyzeJoint, resolveForces } from '../analysis';
import { G0 } from '../units';
import type { Scenario } from '../model';
import type { V2 } from '../vector';

const g = G0;

function analyzeAt(sc: Scenario, t: number, jointId: string) {
  const km = buildKinematics(sc);
  const pose = evaluatePose(km, t);
  const resolved = resolveForces(sc, km.tree, pose.pos);
  const ja = analyzeJoint(sc, km.tree, pose.pos, resolved, jointId)!;
  return { km, pose, resolved, ja };
}

describe('biblioteca de ejercicios', () => {
  it('las 15 plantillas se construyen, sin problemas de definición y con el recorrido resuelto', () => {
    expect(TEMPLATES).toHaveLength(15);
    for (const t of TEMPLATES) {
      const sc = buildTemplate(t.id);
      const km = buildKinematics(sc);
      expect(km.issues, t.id).toEqual([]);
      expect(km.tree.looseSegs, t.id).toEqual([]);
      const rom = computeRom(sc, km, 61);
      expect(rom.allConverged, t.id).toBe(true);
      for (const pose of rom.poses) for (const p of pose.values()) expect(Number.isFinite(p[0]) && Number.isFinite(p[1]), t.id).toBe(true);
      expect(sc.analysis.jointId, t.id).toBeTruthy();
      expect(sc.analysis.forceId, t.id).toBeTruthy();
    }
  });

  it('curl con mancuerna: a 90° de flexión el brazo de momento es la longitud codo–agarre', () => {
    const sc = buildTemplate('curl-mancuerna', { biceps: 0 });
    const { ja } = analyzeAt(sc, 90 / 140, 'codo');
    const f = ja.forces.find((x) => x.forceId === 'f-carga')!;
    expect(f.momentArm).toBeCloseTo(0.32, 9);
    expect(Math.abs(f.Mz)).toBeCloseTo(10 * g * 0.32, 9);
    // La mancuerna tiende a extender el codo: el momento interno necesario es flexor (positivo).
    expect(f.tendency).toBe('negative');
    expect(ja.requiredInternal).toBeGreaterThan(0);
  });

  it('curl con mancuerna: con el antebrazo vertical el momento es nulo aunque |r| = L', () => {
    const sc = buildTemplate('curl-mancuerna', { biceps: 0 });
    const { ja } = analyzeAt(sc, 0, 'codo');
    const f = ja.forces.find((x) => x.forceId === 'f-carga')!;
    expect(f.rLen).toBeCloseTo(0.32, 9);
    expect(f.momentArm).toBeCloseTo(0, 9);
    expect(f.Mz).toBeCloseTo(0, 9);
  });

  it('curl con mancuerna: el bíceps equivalente equilibra el momento externo', () => {
    const sc = buildTemplate('curl-mancuerna');
    const { ja } = analyzeAt(sc, 0.5, 'codo');
    const b = ja.forces.find((x) => x.forceId === 'f-biceps')!;
    expect(b.F).toBeGreaterThan(0);
    expect(ja.externalNet + ja.internalNet).toBeCloseTo(0, 8);
  });

  it('elevaciones laterales: a 90° el momento en el hombro es W·(Lu + Lf)', () => {
    const sc = buildTemplate('elevaciones-laterales');
    const { ja } = analyzeAt(sc, 1, 'hombro');
    const f = ja.forces.find((x) => x.forceId === 'f-carga')!;
    expect(f.momentArm).toBeCloseTo(0.62, 9);
    expect(Math.abs(f.Mz)).toBeCloseTo(8 * g * 0.62, 9);
    expect(f.tendency).toBe('negative'); // tiende a la aducción
  });

  it('sentadilla: la barra permanece sobre el mediopié y el momento en la rodilla es W·Δx', () => {
    const sc = buildTemplate('sentadilla');
    const km = buildKinematics(sc);
    const rom = computeRom(sc, km, 61);
    for (const pose of rom.poses) expect(pose.get('barra')![0]).toBeCloseTo(0.05, 7);
    const last = rom.poses[rom.poses.length - 1];
    const resolved = resolveForces(sc, km.tree, last);
    const ja = analyzeJoint(sc, km.tree, last, resolved, 'rodilla')!;
    const dx = last.get('barra')![0] - last.get('rodilla')![0];
    expect(Math.abs(ja.externalNet)).toBeCloseTo(80 * g * Math.abs(dx), 7);
    // En el fondo la barra queda por detrás de la rodilla: momento flexor de rodilla.
    expect(dx).toBeLessThan(0);
    expect(ja.forces[0].tendency).toBe('positive');
  });

  it('peso muerto rumano: barra sobre el mediopié y brazos verticales en todo el recorrido', () => {
    const sc = buildTemplate('peso-muerto-rumano');
    const km = buildKinematics(sc);
    const rom = computeRom(sc, km, 61);
    for (const pose of rom.poses) {
      const bar = pose.get('barra')!;
      const sh = pose.get('hombro')!;
      expect(bar[0]).toBeCloseTo(0.05, 7);
      expect(sh[0]).toBeCloseTo(bar[0], 7);
    }
    const first = rom.points[0].joints['cadera'].externalNet;
    const last = rom.points[rom.points.length - 1].joints['cadera'].externalNet;
    expect(Math.abs(last)).toBeGreaterThan(Math.abs(first));
  });

  it('hip thrust: pie fijo y reacción del suelo R = W·x_barra / x_reacción', () => {
    const sc = buildTemplate('hip-thrust');
    const km = buildKinematics(sc);
    const rom = computeRom(sc, km, 41);
    const ankle0 = sc.nodes.find((n) => n.id === 'tobillo')!;
    for (const pose of rom.poses) {
      const a = pose.get('tobillo')!;
      expect(a[0]).toBeCloseTo(ankle0.x, 7);
      expect(a[1]).toBeCloseTo(ankle0.y, 7);
      const resolved = resolveForces(sc, km.tree, pose);
      const R = resolved.find((r) => r.force.id === 'f-suelo')!;
      const bar = pose.get('cadera')!;
      const sup = pose.get('apoyo')!;
      expect(R.magnitude).toBeCloseTo((100 * g * (bar[0] - sup[0])) / (R.point![0] - sup[0]), 7);
    }
    const { ja } = analyzeAt(sc, 0, 'cadera');
    const grf = ja.forces.find((f) => f.forceId === 'f-suelo')!;
    expect(grf.side).toBe('distal');
    expect(grf.tendency).toBe('positive'); // la reacción tiende a flexionar la cadera
  });

  it('press banca y press militar: barra sobre su trayectoria y momento nulo en el bloqueo', () => {
    for (const id of ['press-banca', 'press-militar']) {
      const sc = buildTemplate(id);
      const km = buildKinematics(sc);
      const rom = computeRom(sc, km, 61);
      const c = sc.motion.constraints[0].target as { x1: number; y1: number; x2: number; y2: number };
      for (const pose of rom.poses) {
        const p = pose.get('barra')!;
        const u: V2 = [c.x2 - c.x1, c.y2 - c.y1];
        const L = Math.hypot(u[0], u[1]);
        const crossv = ((p[0] - c.x1) * u[1] - (p[1] - c.y1) * u[0]) / L;
        expect(Math.abs(crossv), id).toBeLessThan(1e-7);
      }
      const end = rom.points[rom.points.length - 1].joints['hombro'].externalNet;
      expect(Math.abs(end), id).toBeLessThan(1e-6);
    }
  });

  it('extensión de rodilla: almohadilla perpendicular (brazo constante) frente a lastre (brazo variable)', () => {
    const machine = buildTemplate('extension-rodilla', { mode: 0 });
    const km = buildKinematics(machine);
    const rom = computeRom(machine, km, 31);
    for (const p of rom.points) expect(p.joints['rodilla'].forces['f-carga'].momentArm).toBeCloseTo(0.4, 9);
    const weightV = buildTemplate('extension-rodilla', { mode: 1 });
    const r2 = computeRom(weightV, buildKinematics(weightV), 31);
    expect(r2.points[0].joints['rodilla'].forces['f-carga'].momentArm).toBeCloseTo(0, 9);
    expect(r2.points[30].joints['rodilla'].forces['f-carga'].momentArm).toBeCloseTo(0.4, 9);
  });

  it('curl femoral con lastre: brazo máximo con la rodilla extendida y nulo a 90°', () => {
    const sc = buildTemplate('curl-femoral', { mode: 1, end: 90 });
    const rom = computeRom(sc, buildKinematics(sc), 31);
    expect(rom.points[0].joints['rodilla'].forces['f-carga'].momentArm).toBeCloseTo(0.4, 9);
    expect(rom.points[30].joints['rodilla'].forces['f-carga'].momentArm).toBeCloseTo(0, 9);
  });

  it('polea: la fuerza apunta a la polea y el momento externo de la extensión de tríceps es flexor', () => {
    const sc = buildTemplate('triceps-polea');
    const { ja, pose } = analyzeAt(sc, 0.3, 'codo');
    const f = ja.forces.find((x) => x.forceId === 'f-cable')!;
    const hand = pose.pos.get('mano')!;
    const pul = pose.pos.get('polea')!;
    const u = [pul[0] - hand[0], pul[1] - hand[1]];
    const L = Math.hypot(u[0], u[1]);
    expect(f.dir[0]).toBeCloseTo(u[0] / L, 9);
    expect(f.dir[1]).toBeCloseTo(u[1] / L, 9);
    expect(f.tendency).toBe('positive');
    expect(f.F).toBeCloseTo(15 * g, 9);
  });

  it('las convenciones articulares dan ángulos anatómicos coherentes en la pose inicial', () => {
    const near = (id: string, joint: string, deg: number, t = 0, digits = 6) => {
      const sc = buildTemplate(id);
      const rom = computeRom(sc, buildKinematics(sc), 21);
      const k = Math.round(t * 20);
      const a = rom.points[k].joints[joint].anatomical!;
      expect((a * 180) / Math.PI, `${id}/${joint}`).toBeCloseTo(deg, digits);
    };
    near('curl-mancuerna', 'codo', 0);
    near('curl-mancuerna', 'codo', 140, 1);
    near('curl-mancuerna', 'hombro', 0);
    near('elevaciones-laterales', 'hombro', 90, 1);
    near('triceps-overhead', 'hombro', 180);
    near('press-militar', 'hombro', 180, 1);
    near('press-banca', 'hombro', 90, 1);
    near('sentadilla', 'tobillo', 35, 1);
    near('sentadilla', 'rodilla', 130, 1);
    near('peso-muerto-rumano', 'cadera', 80, 1);
    near('extension-rodilla', 'rodilla', 90);
    near('curl-femoral', 'rodilla', 120, 1);
    near('hip-thrust', 'tobillo', 0, 1, 1); // con los valores de ejemplo la tibia queda casi vertical arriba
    near('extension-rodilla', 'cadera', 99.1, 0, 1);
    near('jalon-pecho', 'hombro', 47, 1);
    near('rotacion-externa-polea', 'hombro', -40);
    near('rotacion-externa-polea', 'hombro', 70, 1);
    near('aperturas-polea', 'hombro', -15);
    near('aperturas-polea', 'hombro', 85, 1);
  });

  it('jalón al pecho: mano en la vertical del agarre y momento abductor externo constante', () => {
    const sc = buildTemplate('jalon-pecho');
    const km = buildKinematics(sc);
    const rom = computeRom(sc, km, 41);
    const expected = 50 * g * 0.5 * (0.4 - 0.18);
    for (let i = 0; i < rom.poses.length; i++) {
      expect(rom.poses[i].get('mano')![0]).toBeCloseTo(0.4, 7);
      expect(rom.points[i].joints['hombro'].externalNet).toBeCloseTo(expected, 6);
    }
    const { ja } = analyzeAt(sc, 0.5, 'hombro');
    expect(ja.forces.find((f) => f.forceId === 'f-cable')!.tendency).toBe('positive'); // tiende a la abducción
    expect(ja.conv.muscles?.negative?.group).toBe('Aductores del hombro');
  });

  it('plano transversal: el cable tiende a la rotación interna y a la abducción horizontal', () => {
    const er = buildTemplate('rotacion-externa-polea');
    for (const t of [0, 0.5, 1]) {
      const { ja } = analyzeAt(er, t, 'hombro');
      expect(ja.forces[0].tendency).toBe('negative');
      expect(ja.conv.muscles?.positive?.group).toBe('Rotadores externos del hombro');
    }
    const fly = buildTemplate('aperturas-polea');
    const rom = computeRom(fly, buildKinematics(fly), 41);
    for (const p of rom.points) expect(p.joints['hombro'].requiredInternal).toBeGreaterThan(0);
  });
});
