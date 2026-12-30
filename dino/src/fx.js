import * as THREE from 'three';
import { tex } from './materials.js';
import { WATER, surfaceY } from './util.js';

/** Polvo, agua, astillas, humo y llamas: una única nube de puntos. */
export function createFx(scene) {
  const MAX = 460;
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
  /* Alientos: color, cuánto crece, cuánto pesa y a qué velocidad sale. */
  const BREATH = {
    fire: { c: [5.2, 1.7, 0.28], c2: [3, 0.6, 0.1], a: 0.7, s0: 0.35, s1: 3, life: 0.62, v: 38, g: -2 }, frost: { c: [1.1, 1.4, 1.75], c2: [0.8, 1.05, 1.4], a: 0.5, s0: 0.3, s1: 3.4, life: 0.75, v: 32, g: 1 }, spark: { c: [2.4, 4.4, 5.4], c2: [1.2, 2.6, 4], a: 0.9, s0: 0.32, s1: 0.9, life: 0.4, v: 62, g: 0 },
    spray: { c: [0.72, 0.86, 0.92], c2: [0.5, 0.68, 0.76], a: 0.6, s0: 0.3, s1: 2, life: 0.8, v: 34, g: 9 }, gust: { c: [0.8, 0.84, 0.84], c2: [0.7, 0.72, 0.68], a: 0.22, s0: 0.6, s1: 5, life: 0.55, v: 48, g: 0 }, smoke: { c: [0.16, 0.13, 0.12], c2: [2.2, 0.6, 0.15], a: 0.55, s0: 0.5, s1: 4.2, life: 0.95, v: 26, g: -1.4 },
  };
  return {
    scale, emit,
    /** Chorro de aliento desde la boca p en la dirección d; n partículas. */
    breath(kind, p, d, k, n) { const B = BREATH[kind] || BREATH.smoke; for (let i = 0; i < n; i++) { const sp = kind === 'gust' ? 0.2 : 0.1, v = B.v * (0.75 + Math.random() * 0.4) * Math.sqrt(k); emit(p.x + r(0.12), p.y + r(0.12), p.z + r(0.12), d.x * v + r(sp * B.v), d.y * v + r(sp * B.v), d.z * v + r(sp * B.v), { c: Math.random() < 0.7 ? B.c : B.c2, a: B.a, s0: B.s0 * k, s1: B.s1 * k * (0.7 + Math.random() * 0.6), life: B.life * (0.8 + Math.random() * 0.4), g: B.g, drag: 1.1 }); } },
    smoke(x, y, z) { emit(x + r(0.2), y, z + r(0.2), 0.4 + r(0.2), 1.3, r(0.2), { c: [0.24, 0.23, 0.22], a: 0.34, s0: 0.5, s1: 3, life: 2.6, drag: 0.1, g: -0.1 }); },
    splash(x, y, z, k = 1) { for (let i = 0; i < 9; i++) emit(x + r(0.4 * k), y, z + r(0.4 * k), r(2.4 * k), (1.5 + Math.random() * 3) * k, r(2.4 * k), { c: [0.78, 0.86, 0.9], a: 0.55, s0: 0.12, s1: 0.4 * k, life: 0.55, g: 11, drag: 0.5 }); },
    blood(x, y, z, n = 6) { for (let i = 0; i < n; i++) emit(x + r(0.15), y + r(0.15), z + r(0.15), r(2.2), 1 + Math.random() * 1.6, r(2.2), { c: [0.24, 0.02, 0.015], a: 0.85, s0: 0.1, s1: 0.05, life: 0.5, g: 12, drag: 0.6 }); },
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
    fire(x, y, z, k = 1) {
      emit(x + r(0.35 * k), y + 0.4, z + r(0.35 * k), r(0.25 * k), (1.6 + Math.random() * 1.2) * k, r(0.25 * k), { c: [4.6, 1.5 + Math.random(), 0.3], a: 0.75, s0: 1.1 * k, s1: 0.2 * k, life: 0.5 + Math.random() * 0.3, drag: 0.2 });
      if (Math.random() < 0.25) emit(x, y + 1.8 * k, z, 0.5 + r(0.3), 1.6, r(0.3), { c: [0.2, 0.19, 0.18], a: 0.3, s0: 0.7 * k, s1: 3.2 * k, life: 2.2, drag: 0.1 });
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
