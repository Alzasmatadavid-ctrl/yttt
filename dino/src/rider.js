import * as THREE from 'three';
import { spawnModel } from './models.js';
import { mats } from './materials.js';
import { boxUV, paint } from './shapes.js';

const X = [1, 0, 0], Z = [0, 0, 1];
function human() {
  const m = spawnModel('human', 1.9), q = new THREE.Quaternion(), pq = new THREE.Quaternion();
  m.body.rotation.y -= Math.PI / 2;
  m.root.updateMatrixWorld(true);
  /** Gira un hueso alrededor de un eje del mundo. */
  const bend = (name, axis, angle) => {
    const b = m.bones[name];
    b.parent.getWorldQuaternion(pq);
    q.setFromAxisAngle(new THREE.Vector3(...axis), angle);
    b.quaternion.premultiply(pq.clone().invert().multiply(q).multiply(pq));
    b.updateWorldMatrix(true, true);
  };
  return { m, bend };
}
const SIDES = [['Left', 1], ['Right', -1]];

/** Silla con el jinete sentado, lista para engancharla a cualquier lomo. */
export function createSeat() {
  const { m, bend } = human(), seat = new THREE.Group();
  const arch = (a, b, l, tint) => {
    const g = paint(boxUV(new THREE.CylinderGeometry(a, b, l, 14, 3, false, 0, Math.PI).rotateX(-Math.PI / 2).scale(1, 0.55, 1), 0.7), () => 1, tint);
    g.computeVertexNormals();
    const o = new THREE.Mesh(g, mats.leather); o.castShadow = o.receiveShadow = true; return o;
  };
  const saddle = arch(0.42, 0.5, 0.95, [0.5, 0.22, 0.09]), cloth = arch(0.72, 0.8, 0.75, [0.42, 0.06, 0.035]);
  cloth.position.y = -0.24; saddle.position.y = -0.02;
  for (const [s, k] of SIDES) {
    bend(s + 'UpLeg', X, -1.15); bend(s + 'UpLeg', [0, 1, 0], 0.65 * k); bend(s + 'Leg', X, 1.25);
    bend(s + 'Arm', Z, -1.15 * k); bend(s + 'Arm', X, -0.75); bend(s + 'ForeArm', X, -0.55);
  }
  m.root.position.y = -0.86;
  seat.add(saddle, cloth, m.root);
  return { seat, rider: m.root, material: m.material };
}
/** Engancha la silla justo encima del hueso del torso, medido sobre la propia malla. */
export function strap(scene, seat, model, bone, yaw, back = 0) {
  const b = model.bones[bone];
  model.root.updateMatrixWorld(true);
  const at = b.getWorldPosition(new THREE.Vector3());
  at.x -= Math.sin(yaw) * back; at.z -= Math.cos(yaw) * back;
  model.body.traverse((o) => { if (o.isSkinnedMesh) { o.boundingSphere = null; o.boundingBox = null; o.skeleton.update(); } });
  const ray = new THREE.Raycaster(new THREE.Vector3(at.x, at.y + 12, at.z), new THREE.Vector3(0, -1, 0));
  const y = ray.intersectObject(model.body, true)[0]?.point.y ?? at.y + 0.5;
  seat.removeFromParent(); scene.add(seat);
  seat.scale.setScalar(1); seat.position.set(at.x, y - 0.22, at.z); seat.rotation.set(0, yaw, 0);
  seat.updateMatrixWorld(true);
  b.attach(seat);
}

function weapons() {
  const part = (w, h, d, x, y, z, c, ry = 0) => paint(boxUV(new THREE.BoxGeometry(w, h, d).rotateY(ry).translate(x, y, z), 0.5), () => 1, c);
  const make = (list) => { const g = new THREE.Group(); for (const p of list) { const o = new THREE.Mesh(p, mats.plain); o.castShadow = true; g.add(o); } return g; };
  const wood = [0.2, 0.1, 0.045], iron = [0.09, 0.09, 0.1], bone = [0.6, 0.52, 0.38];
  return {
    crossbow: make([part(0.07, 0.09, 0.95, 0, 0, 0, wood), part(0.62, 0.05, 0.06, 0.27, 0.03, 0.33, bone, 0.45), part(0.62, 0.05, 0.06, -0.27, 0.03, 0.33, bone, -0.45), part(0.05, 0.16, 0.06, 0, -0.1, -0.2, iron)]),
    rifle: make([part(0.08, 0.13, 0.5, 0, -0.03, -0.35, wood), part(0.05, 0.05, 1.05, 0, 0.03, 0.35, iron), part(0.07, 0.06, 0.45, 0, -0.03, 0.12, wood), part(0.04, 0.05, 0.25, 0, 0.1, 0, iron)]),
  };
}
/** La persona a pie: anda, corre, nada, golpea y empuña el arma. */
export function createWalker(scene) {
  const { m, bend } = human(), pq = new THREE.Quaternion(), q = new THREE.Quaternion();
  const root = new THREE.Group(); root.add(m.root); scene.add(root); root.visible = false;
  for (const [s, k] of SIDES) bend(s + 'Arm', Z, -1.32 * k);
  const J = {};
  for (const n of ['Hips', 'Spine1', ...SIDES.flatMap(([s]) => [s + 'UpLeg', s + 'Leg', s + 'Arm', s + 'ForeArm'])]) {
    const b = m.bones[n], inv = b.parent.getWorldQuaternion(pq).invert();
    J[n] = { b, q: b.quaternion.clone(), x: new THREE.Vector3(...X).applyQuaternion(inv), y: new THREE.Vector3(0, 1, 0).applyQuaternion(inv) };
  }
  const set = (n, ax, ay = 0) => { const j = J[n]; j.b.quaternion.copy(j.q).premultiply(q.setFromAxisAngle(j.x, ax)); if (ay) j.b.quaternion.premultiply(q.setFromAxisAngle(j.y, ay)); };
  const guns = weapons();
  for (const k in guns) { guns[k].position.set(-0.06, 1.33, 0.5); guns[k].visible = false; root.add(guns[k]); }
  let ph = 0, t = 0, kick = 0;
  return {
    root, material: m.material,
    recoil() { kick = 1; },
    update(dt, speed, swim, hit, gun, dead) {
      t += dt; kick = Math.max(0, kick - dt * 5);
      const run = Math.min(1, speed / 6), move = Math.min(1, speed / 1.5);
      ph += dt * (swim ? 5 : 3.2 + speed * 1.45);
      const a = move * (0.42 + 0.45 * run), s = Math.sin(ph);
      for (const [n, k] of SIDES) {
        set(n + 'UpLeg', -s * k * a - 0.12 * run); set(n + 'Leg', move * (0.25 + 0.75 * run) * (1 + Math.cos(ph + (k > 0 ? 0 : Math.PI) + 0.4)) * 0.75);
        if (gun) { set(n + 'Arm', -0.95, -0.28 * k); set(n + 'ForeArm', -0.75, -0.3 * k); } else { set(n + 'Arm', s * k * a * 0.9 - (k < 0 ? hit * 2 : 0)); set(n + 'ForeArm', -0.25 - run * 1.1); }
      }
      set('Spine1', 0.1 * run + 0.35 * hit + Math.sin(t * 1.8) * 0.015, s * 0.12 * move);
      m.root.position.y = Math.abs(Math.cos(ph)) * 0.05 * move - (1 - move) * 0;
      for (const k in guns) { guns[k].visible = gun === k; guns[k].position.z = 0.5 - kick * 0.14 + hit * 0.35; guns[k].rotation.x = -kick * 0.12; }
      root.rotation.x += ((dead ? -1.5 : swim ? 0.75 : 0) - root.rotation.x) * Math.min(1, dt * 7);
    },
  };
}
