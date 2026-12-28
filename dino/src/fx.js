import * as THREE from 'three';
import { groundY } from './util.js';

/** Nubecillas de polvo, astillas y destellos: una sola malla repetida. */
export function createFx(scene) {
  const MAX = 90;
  const mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshBasicMaterial(), MAX);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  scene.add(mesh);
  const ps = Array.from({ length: MAX }, () => ({ life: 0 }));
  const M = new THREE.Matrix4(), Z = new THREE.Matrix4().makeScale(0, 0, 0), C = new THREE.Color();
  for (let i = 0; i < MAX; i++) { mesh.setMatrixAt(i, Z); mesh.setColorAt(i, C); }
  let next = 0;
  const emit = (x, y, z, vx, vy, vz, size, life, color, g) => {
    const i = next; next = (next + 1) % MAX;
    ps[i] = { x, y, z, vx, vy, vz, size, life, max: life, g };
    mesh.setColorAt(i, C.set(color)); mesh.instanceColor.needsUpdate = true;
  };
  const r = (a) => (Math.random() - 0.5) * 2 * a;
  return {
    dust(x, z, power) {
      const n = 3 + Math.round(power * 4), y = groundY(x, z);
      for (let i = 0; i < n; i++) emit(x + r(0.6), y + 0.15, z + r(0.6), r(2.4), 0.6 + Math.random() * 1.6 * power, r(2.4), 0.18 + Math.random() * 0.34 * power, 0.55 + Math.random() * 0.35, 0xf0e2bd, 1.5);
    },
    burst(x, y, z, color, n = 10) {
      for (let i = 0; i < n; i++) emit(x + r(0.4), y + r(0.5), z + r(0.4), r(5), 2 + Math.random() * 4, r(5), 0.12 + Math.random() * 0.16, 0.6 + Math.random() * 0.3, color, 14);
    },
    update(dt) {
      for (let i = 0; i < MAX; i++) {
        const p = ps[i];
        if (p.life <= 0) continue;
        p.life -= dt;
        if (p.life <= 0) { mesh.setMatrixAt(i, Z); continue; }
        p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        p.vx *= 1 - 2 * dt; p.vz *= 1 - 2 * dt;
        const t = p.life / p.max, s = p.size * Math.sin(Math.min(1, (1 - t) * 4 + 0.3) * 1.57) * Math.min(1, t * 2);
        mesh.setMatrixAt(i, M.makeScale(s, s, s).setPosition(p.x, p.y, p.z));
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

/** Sombra redonda muy barata bajo cada animal. */
const blobGeo = new THREE.CircleGeometry(1, 14).rotateX(-Math.PI / 2);
const blobMat = new THREE.MeshBasicMaterial({ color: 0x1c3a1a, transparent: true, opacity: 0.24, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 });
export function blob(w, l) {
  const m = new THREE.Mesh(blobGeo, blobMat);
  m.scale.set(w, 1, l);
  m.position.y = 0.12;
  return m;
}

/** Cielo degradado, sol y montañas lejanas. Todo sigue a la cámara. */
export function createSky(scene) {
  const g = new THREE.Group();
  const dome = new THREE.SphereGeometry(500, 20, 12);
  const col = [], top = new THREE.Color(0x3f9fe0), low = new THREE.Color(0xd5ece6), c = new THREE.Color();
  for (let i = 0; i < dome.attributes.position.count; i++) c.copy(low).lerp(top, Math.min(1, Math.max(0, dome.attributes.position.getY(i) / 330))).toArray(col, i * 3);
  dome.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const basic = (o) => new THREE.MeshBasicMaterial({ fog: false, depthWrite: false, ...o });
  const sky = new THREE.Mesh(dome, basic({ vertexColors: true, side: THREE.BackSide }));
  sky.renderOrder = -3;
  const sun = new THREE.Mesh(new THREE.CircleGeometry(24, 24), basic({ color: 0xfff6d0 }));
  sun.position.set(200, 230, 330); sun.lookAt(0, 0, 0); sun.renderOrder = -2;
  g.add(sky, sun);
  for (const [dist, h, color, n] of [[420, 95, 0xa9cfd4, 26], [340, 58, 0x8fbfb4, 30]]) {
    const pos = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, w = (Math.PI * 2 / n) * 0.95, k = h * (0.55 + 0.45 * Math.sin(i * 2.7) * Math.cos(i * 1.3));
      const at = (b, y) => [Math.sin(b) * dist, y, Math.cos(b) * dist];
      pos.push(...at(a - w, -20), ...at(a + 0.02 * Math.sin(i), k), ...at(a + w, -20));
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const m = new THREE.Mesh(geo, basic({ color, side: THREE.DoubleSide }));
    m.renderOrder = -1;
    g.add(m);
  }
  g.traverse((o) => { o.frustumCulled = false; });
  scene.add(g);
  return g;
}
