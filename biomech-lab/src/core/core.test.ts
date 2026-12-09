import { describe, expect, it } from 'vitest';
import { angleBetween, cross, deg, distToLine, footOnLine, rad, wrapAngle, normalize, sub, dot } from './vector';
import { G0, LBF, fmtNum, parseNum, forceTo, torqueTo, lengthTo } from './units';
import type { Force, Scenario } from './model';
import { emptyScenario } from './model';
import { buildKinematics, buildTree, evaluatePose } from './kinematics';
import { analyzeJoint, resolveForces, tendencyLabel } from './analysis';
import { moment3D } from './moment3d';

const close = (a: number, b: number, tol = 1e-9) => expect(Math.abs(a - b)).toBeLessThan(tol);

function arm(handAngleDeg: number, L = 0.3): Scenario {
  const sc = emptyScenario('test');
  const h: [number, number] = [L * Math.cos(rad(handAngleDeg)), L * Math.sin(rad(handAngleDeg))];
  sc.nodes = [
    { id: 'S', name: 'Hombro', kind: 'joint', x: 0, y: 0.3 },
    {
      id: 'E',
      name: 'Codo',
      kind: 'joint',
      x: 0,
      y: 0,
      joint: { positiveLabel: 'Flexión', negativeLabel: 'Extensión', positiveSense: 1, zeroOffset: 0, wrapCenter: 0 },
    },
    { id: 'H', name: 'Mano', kind: 'point', x: h[0], y: h[1] },
  ];
  sc.segments = [
    { id: 'sUA', name: 'Brazo', a: 'S', b: 'E' },
    { id: 'sFA', name: 'Antebrazo', a: 'E', b: 'H' },
  ];
  sc.rootId = 'S';
  sc.forces = [
    {
      id: 'W',
      name: 'Mancuerna',
      type: 'load',
      internal: false,
      attach: { kind: 'node', nodeId: 'H' },
      dir: { kind: 'absolute', angle: -Math.PI / 2 },
      mag: { kind: 'mass', mass: 10, factor: 1 },
      showLine: true,
    },
  ];
  return sc;
}

function analyze(sc: Scenario, joint = 'E') {
  const km = buildKinematics(sc);
  const pose = evaluatePose(km, 0);
  const resolved = resolveForces(sc, km.tree, pose.pos);
  return analyzeJoint(sc, km.tree, pose.pos, resolved, joint)!;
}

describe('vectores', () => {
  it('producto vectorial plano y ángulos', () => {
    close(cross([1, 0], [0, 1]), 1);
    close(cross([0, 1], [1, 0]), -1);
    close(angleBetween([1, 0], [-1, 0]), Math.PI);
    close(angleBetween([1, 0], [1, 1]), Math.PI / 4);
  });
  it('pie de la perpendicular y distancia a una recta', () => {
    const f = footOnLine([0, 0], [1, 1], normalize([0, -1]));
    close(f[0], 1);
    close(f[1], 0);
    close(distToLine([0, 0], [1, 1], normalize([0, -1])), 1);
    // la perpendicular es ortogonal a la dirección
    const u = normalize([2, -1]);
    const ft = footOnLine([0.3, 0.2], [1, 1], u);
    close(dot(sub([0.3, 0.2], ft), u), 0);
  });
  it('normalización de ángulos', () => {
    close(wrapAngle(rad(190)), rad(-170));
    close(wrapAngle(rad(-190)), rad(170));
    close(wrapAngle(rad(181), rad(90)), rad(181));
  });
});

describe('unidades', () => {
  it('conversiones', () => {
    close(forceTo(G0, 'kgf'), 1);
    close(forceTo(LBF, 'lbf'), 1);
    close(LBF, 4.4482216152605, 1e-12);
    close(torqueTo(1.3558179483314004, 'lbf·ft'), 1, 1e-12);
    close(lengthTo(0.0254, 'in'), 1);
  });
  it('formato y lectura con coma decimal', () => {
    expect(fmtNum(-24.819, 2, true)).toBe('−24,82');
    expect(fmtNum(0.0001, 2, true)).toBe('0,00');
    expect(parseNum('12,5')).toBe(12.5);
    expect(parseNum('−3.25')).toBe(-3.25);
    expect(parseNum('abc')).toBeNull();
  });
});

describe('momento de fuerza en el plano', () => {
  it('antebrazo horizontal: brazo de momento = |r| y M = F·d', () => {
    const a = analyze(arm(0));
    const f = a.forces[0];
    const W = 10 * G0;
    close(f.F, W);
    close(f.rLen, 0.3);
    close(f.momentArm, 0.3);
    close(deg(f.thetaRF), 90, 1e-9);
    close(f.Mz, -0.3 * W);
    close(a.externalNet, -0.3 * W);
    close(a.requiredInternal, 0.3 * W);
    expect(f.tendency).toBe('negative');
    expect(tendencyLabel(a.conv, a.externalNet)).toBe('Extensión');
  });
  it('antebrazo a −45°: d⊥ = L·cos45° ≠ |r| y |M| = |r|·F·sen θ', () => {
    const a = analyze(arm(-45));
    const f = a.forces[0];
    const W = 10 * G0;
    close(f.rLen, 0.3);
    close(f.momentArm, 0.3 * Math.cos(rad(45)));
    close(deg(f.thetaRF), 45, 1e-9);
    close(Math.abs(f.Mz), f.F * f.momentArm);
    close(Math.abs(f.Mz), f.rLen * f.F * Math.sin(f.thetaRF));
    expect(f.momentArm).toBeLessThan(f.rLen);
    close(f.Mz, -W * 0.3 * Math.cos(rad(45)));
  });
  it('antebrazo vertical: la línea de acción pasa por el eje → M = 0', () => {
    const a = analyze(arm(-90));
    close(a.forces[0].momentArm, 0);
    close(a.forces[0].Mz, 0);
    expect(a.forces[0].tendency).toBe('none');
  });
  it('el pie de la perpendicular está sobre la línea de acción y forma 90°', () => {
    const a = analyze(arm(-30));
    const f = a.forces[0];
    close(dot(sub(f.foot, a.O), f.dir), 0);
    close(cross(sub(f.foot, f.point), f.dir), 0);
  });
  it('fuerza de dirección arbitraria: momento antihorario positivo', () => {
    const sc = arm(0);
    sc.forces[0].dir = { kind: 'absolute', angle: rad(90) };
    sc.forces[0].mag = { kind: 'force', value: 50 };
    const f = analyze(sc).forces[0];
    close(f.Mz, 0.3 * 50);
    expect(f.tendency).toBe('positive');
  });
  it('cable hacia una polea: la dirección cambia con la posición', () => {
    const sc = arm(0);
    sc.nodes.push({ id: 'P', name: 'Polea', kind: 'point', x: 0.3, y: -1 });
    sc.forces[0] = { ...sc.forces[0], type: 'cable', dir: { kind: 'toward', nodeId: 'P' } } as Force;
    const f = analyze(sc).forces[0];
    // polea justo debajo de la mano → igual que la gravedad
    close(f.Mz, -0.3 * 10 * G0);
  });
  it('músculo por equilibrio: ΣM = 0 respecto al codo', () => {
    const sc = arm(0);
    sc.forces.push({
      id: 'B',
      name: 'Bíceps',
      type: 'muscle',
      internal: true,
      attach: { kind: 'segment', segmentId: 'sFA', t: 0.05 / 0.3 },
      dir: { kind: 'absolute', angle: rad(90) },
      mag: { kind: 'equilibrium', pivotNodeId: 'E', scope: 'subtree' },
      showLine: true,
    });
    const a = analyze(sc);
    const b = a.forces.find((f) => f.forceId === 'B')!;
    close(b.F, (10 * G0 * 0.3) / 0.05, 1e-7);
    close(a.net, 0, 1e-9);
    close(a.internalNet, -a.externalNet, 1e-9);
  });
  it('las fuerzas del lado proximal no entran en el sólido libre distal (salvo anulación)', () => {
    const sc = arm(0);
    sc.forces.push({
      id: 'X',
      name: 'Empuje en el brazo',
      type: 'custom',
      internal: false,
      attach: { kind: 'segment', segmentId: 'sUA', t: 0.5 },
      dir: { kind: 'absolute', angle: 0 },
      mag: { kind: 'force', value: 100 },
      showLine: true,
    });
    let a = analyze(sc);
    const x = a.forces.find((f) => f.forceId === 'X')!;
    expect(x.side).toBe('proximal');
    expect(x.included).toBe(false);
    close(a.externalNet, -0.3 * 10 * G0);
    sc.analysis.include['E|X'] = true;
    a = analyze(sc);
    // r = (0; 0,15), F = (100; 0) → Mz = rx·Fy − ry·Fx = −15 N·m
    close(a.externalNet, -0.3 * 10 * G0 - 0.15 * 100);
  });
  it('reacción por equilibrio global respecto a un pivote', () => {
    const sc = emptyScenario('puente');
    sc.nodes = [
      { id: 'S', name: 'Apoyo banco', kind: 'joint', x: 0, y: 0 },
      { id: 'H', name: 'Cadera', kind: 'joint', x: 0.4, y: 0 },
      { id: 'A', name: 'Pie', kind: 'point', x: 1, y: 0 },
    ];
    sc.segments = [
      { id: 's1', name: 'Tronco', a: 'S', b: 'H' },
      { id: 's2', name: 'Piernas', a: 'H', b: 'A' },
    ];
    sc.rootId = 'S';
    sc.forces = [
      { id: 'W', name: 'Barra', type: 'load', internal: false, attach: { kind: 'node', nodeId: 'H' }, dir: { kind: 'absolute', angle: -Math.PI / 2 }, mag: { kind: 'force', value: 1000 }, showLine: true },
      { id: 'R', name: 'Suelo', type: 'reaction', internal: false, attach: { kind: 'node', nodeId: 'A' }, dir: { kind: 'absolute', angle: Math.PI / 2 }, mag: { kind: 'equilibrium', pivotNodeId: 'S', scope: 'all' }, showLine: true },
    ];
    const a = analyze(sc, 'H');
    const r = a.forces.find((f) => f.forceId === 'R')!;
    close(r.F, 400, 1e-9);
    // momento de la reacción respecto a la cadera: 400 N × 0,6 m
    close(r.Mz, 400 * 0.6, 1e-9);
  });
});

describe('cinemática', () => {
  it('sin drivers la pose es la base', () => {
    const sc = arm(-30);
    const km = buildKinematics(sc);
    const p = evaluatePose(km, 0.5).pos;
    close(p.get('H')![0], sc.nodes[2].x);
  });
  it('un driver de ángulo articular gira el subárbol conservando longitudes', () => {
    const sc = arm(-90);
    sc.motion.drivers = [
      { id: 'd1', segmentId: 'sFA', mode: 'joint', keys: [{ t: 0, angle: 0 }, { t: 1, angle: rad(90) }] },
    ];
    const km = buildKinematics(sc);
    const mid = evaluatePose(km, 0.5).pos.get('H')!;
    close(Math.hypot(mid[0], mid[1]), 0.3);
    // a mitad del recorrido: flexión 45° → antebrazo a −45°
    close(Math.atan2(mid[1], mid[0]), rad(-45), 1e-9);
    const end = evaluatePose(km, 1).pos.get('H')!;
    close(end[0], 0.3, 1e-9);
    close(end[1], 0, 1e-9);
  });
  it('restricción: mantiene un nodo en una x fija ajustando otra articulación', () => {
    const sc = emptyScenario('sentadilla');
    sc.nodes = [
      { id: 'A', name: 'Tobillo', kind: 'joint', x: 0, y: 0 },
      { id: 'K', name: 'Rodilla', kind: 'joint', x: 0, y: 0.43 },
      { id: 'H', name: 'Cadera', kind: 'joint', x: 0, y: 0.86 },
      { id: 'B', name: 'Barra', kind: 'point', x: 0, y: 1.36 },
    ];
    sc.segments = [
      { id: 'sh', name: 'Pierna', a: 'A', b: 'K' },
      { id: 'th', name: 'Muslo', a: 'K', b: 'H' },
      { id: 'tr', name: 'Tronco', a: 'H', b: 'B' },
    ];
    sc.rootId = 'A';
    sc.motion.drivers = [
      { id: 'd1', segmentId: 'sh', mode: 'absolute', keys: [{ t: 0, angle: rad(90) }, { t: 1, angle: rad(55) }] },
      { id: 'd2', segmentId: 'th', mode: 'absolute', keys: [{ t: 0, angle: rad(90) }, { t: 1, angle: rad(185) }] },
    ];
    sc.motion.constraints = [{ id: 'c1', name: 'Barra sobre el mediopié', nodeId: 'B', target: { kind: 'x', x: 0.04 }, adjust: ['tr'], enabled: true }];
    const km = buildKinematics(sc);
    for (const t of [0, 0.25, 0.5, 0.75, 1]) {
      const r = evaluatePose(km, t);
      expect(r.converged).toBe(true);
      close(r.pos.get('B')![0], 0.04, 1e-7);
    }
    // valores del caso analítico del fondo
    const bottom = evaluatePose(km, 1).pos;
    close(bottom.get('K')![0], 0.43 * Math.cos(rad(55)), 1e-9);
  });
  it('restricción de punto con dos grados de libertad (cadena cerrada)', () => {
    const sc = emptyScenario('hip thrust');
    sc.nodes = [
      { id: 'S', name: 'Hombro', kind: 'joint', x: 0, y: 0.5 },
      { id: 'H', name: 'Cadera', kind: 'joint', x: 0.5, y: 0.5 },
      { id: 'K', name: 'Rodilla', kind: 'joint', x: 0.93, y: 0.5 },
      { id: 'A', name: 'Tobillo', kind: 'joint', x: 0.93, y: 0.07 },
    ];
    sc.segments = [
      { id: 'tr', name: 'Tronco', a: 'S', b: 'H' },
      { id: 'th', name: 'Muslo', a: 'H', b: 'K' },
      { id: 'sh', name: 'Pierna', a: 'K', b: 'A' },
    ];
    sc.rootId = 'S';
    sc.motion.drivers = [{ id: 'd', segmentId: 'tr', mode: 'absolute', keys: [{ t: 0, angle: rad(-40) }, { t: 1, angle: 0 }] }];
    sc.motion.constraints = [{ id: 'c', name: 'Pie fijo', nodeId: 'A', target: { kind: 'point', x: 0.93, y: 0.07 }, adjust: ['th', 'sh'], enabled: true }];
    const km = buildKinematics(sc);
    let warm: number[] | undefined;
    for (let i = 0; i <= 10; i++) {
      const r = evaluatePose(km, i / 10, warm);
      warm = r.q;
      expect(r.converged).toBe(true);
      close(r.pos.get('A')![0], 0.93, 1e-7);
      close(r.pos.get('A')![1], 0.07, 1e-7);
      // la rodilla queda por encima (solución continua)
      expect(r.pos.get('K')![1]).toBeGreaterThan(0.3);
    }
    const t = buildTree(sc);
    expect(t.order).toEqual(['tr', 'th', 'sh']);
  });
});

describe('momento 3D', () => {
  it('M = r × F y proyección sobre un eje', () => {
    const m = moment3D([0, 0, 0], [0.3, 0, 0], [0, 0, -10], [0, 1, 0]);
    close(m.M[0], 0);
    close(m.M[1], 3);
    close(m.M[2], 0);
    close(m.Mmag, 3);
    close(m.dPerp, 0.3);
    close(m.Maxis!, 3);
    close(m.dAxis!, 0.3);
    // eje paralelo a la fuerza: no hay momento respecto a ese eje
    const m2 = moment3D([0, 0, 0], [0.3, 0, 0], [0, 0, -10], [0, 0, 1]);
    close(m2.Maxis!, 0);
  });
  it('fuerza oblicua: |M| = |r|·|F|·sen θ', () => {
    const m = moment3D([0.1, 0.2, 0], [0.4, -0.1, 0.25], [12, -30, 5]);
    close(m.Mmag, m.rLen * m.F * Math.sin(m.theta), 1e-9);
  });
});
