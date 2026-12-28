import * as THREE from 'three';
import { tex } from './materials.js';
import { WATER, surfaceY } from './util.js';

/** Polvo, agua, astillas, humo y llamas: una única nube de puntos. */
export function createFx(scene) {
  const MAX = 260;
  const pos = new Float32Array(MAX * 3), col = new Float32Array(MAX * 4), size = new Float32Array(MAX);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aC', new THREE.BufferAttribute(col, 4));
  geo.setAttribute('aS', new THREE.BufferAttribute(size, 1));
  const scale = { value: 600 };
  const mesh = new THREE.Points(geo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { t: { value: tex.puff }, k: scale },
    vertexShader: 'attribute vec4 aC; attribute float aS; uniform float k; varying vec4 c; void main(){ c = aC; vec4 p = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * p; gl_PointSize = min(aS * k / max(-p.z, .5), 400.); }',
    fragmentShader: 'uniform sampler2D t; varying vec4 c; void main(){ gl_FragColor = vec4(c.rgb, c.a * texture2D(t, gl_PointCoord).a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
  }));
  mesh.frustumCulled = false; mesh.renderOrder = 5;
  scene.add(mesh);
  const ps = Array.from({ length: MAX }, () => ({ life: 0 })), C = new THREE.Color();
  let next = 0;
  /** o: color [r,g,b], tamaño inicial y final, opacidad, vida, gravedad y freno. */
  const emit = (x, y, z, vx, vy, vz, o) => {
    ps[next] = { x, y, z, vx, vy, vz, a: 0.5, s0: 0.3, s1: 1, g: 0, drag: 2, life: 1, ...o }; ps[next].max = ps[next].life;
    next = (next + 1) % MAX;
  };
  const r = (a) => (Math.random() - 0.5) * 2 * a;
  return {
    scale,
    dust(x, z, power) {
      const y = surfaceY(x, z), n = 3 + Math.round(power * 5);
      if (y < WATER - 0.1) { // en el río, la pisada salpica
        for (let i = 0; i < n * 2; i++) emit(x + r(0.8), WATER + 0.1, z + r(0.8), r(2.6), 2 + Math.random() * 3.5 * power, r(2.6), { c: [0.75, 0.82, 0.84], a: 0.6, s0: 0.25, s1: 0.8, life: 0.55 + Math.random() * 0.3, g: 11, drag: 0.6 });
        return;
      }
      for (let i = 0; i < n; i++) emit(x + r(0.7), y + 0.2, z + r(0.7), r(2.2), 0.4 + Math.random() * 1.1 * power, r(2.2), { c: [0.5, 0.42, 0.31], a: 0.2 + 0.22 * power, s0: 0.5, s1: 1.7 + 1.6 * power, life: 0.9 + Math.random() * 0.8, g: 0.3 });
    },
    burst(x, y, z, color, n = 10) {
      const c = C.set(color).toArray();
      for (let i = 0; i < n; i++) emit(x + r(0.5), y + r(0.6), z + r(0.5), r(4.5), 1.5 + Math.random() * 4, r(4.5), { c, a: 1, s0: 0.28, s1: 0.16, life: 0.6 + Math.random() * 0.35, g: 13, drag: 0.8 });
      for (let i = 0; i < n / 3; i++) emit(x + r(0.5), y, z + r(0.5), r(1.4), 0.5, r(1.4), { c, a: 0.22, s0: 0.7, s1: 2.4, life: 0.9 });
    },
    fire(x, y, z) {
      emit(x + r(0.35), y + 0.4, z + r(0.35), r(0.25), 1.6 + Math.random() * 1.2, r(0.25), { c: [4.6, 1.5 + Math.random(), 0.3], a: 0.75, s0: 1.1, s1: 0.2, life: 0.5 + Math.random() * 0.3, drag: 0.2 });
      if (Math.random() < 0.25) emit(x, y + 1.8, z, 0.5 + r(0.3), 1.6, r(0.3), { c: [0.2, 0.19, 0.18], a: 0.3, s0: 0.7, s1: 3.2, life: 2.2, drag: 0.1 });
    },
    sleep(x, y, z) { emit(x + r(0.4), y, z + r(0.4), r(0.2), 0.9, r(0.2), { c: [0.75, 0.6, 1.5], a: 0.7, s0: 0.25, s1: 0.7, life: 1.5, drag: 0.2 }); },
    heart(x, y, z) { for (let i = 0; i < 9; i++) emit(x + r(1), y + r(0.5), z + r(1), r(0.8), 1.4, r(0.8), { c: [1.6, 1.1, 0.35], a: 0.9, s0: 0.35, s1: 0.1, life: 1.2, drag: 0.5 }); },
    update(dt) {
      for (let i = 0; i < MAX; i++) {
        const p = ps[i];
        if (p.life <= 0) { size[i] = 0; continue; }
        p.life -= dt; p.vy -= p.g * dt;
        const f = Math.max(0, 1 - p.drag * dt); p.vx *= f; p.vz *= f;
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        const t = 1 - Math.max(0, p.life) / p.max;
        pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z;
        size[i] = p.s0 + (p.s1 - p.s0) * Math.sqrt(t);
        col.set(p.c, i * 4); col[i * 4 + 3] = p.a * Math.min(1, t * 10) * (1 - t);
      }
      for (const k in geo.attributes) geo.attributes[k].needsUpdate = true;
    },
  };
}

/** Sombra de contacto muy barata bajo cada animal (se nota cuando las sombras están apagadas). */
const blobGeo = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
let blobMat;
export function blob(w, l) {
  blobMat ??= new THREE.MeshBasicMaterial({ map: tex.puff, color: 0x0a0f06, transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 });
  const m = new THREE.Mesh(blobGeo, blobMat);
  m.scale.set(w * 1.5, 1, l * 1.4); m.position.y = 0.14; m.renderOrder = 1;
  return m;
}
