import * as THREE from 'three';
import { tex } from './materials.js';
import { WATER, surfaceY } from './util.js';

/** Polvo, agua, astillas, humo y llamas: una única nube de puntos. */
export function createFx(scene) {
  const MAX = 640;
  const pos = new Float32Array(MAX * 3), col = new Float32Array(MAX * 4), size = new Float32Array(MAX * 3); // tamaño, giro y dibujo (+4 si arde)
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aC', new THREE.BufferAttribute(col, 4));
  geo.setAttribute('aS', new THREE.BufferAttribute(size, 3));
  const scale = { value: 600 };
  /* Lo que arde suma luz y el humo tapa: las dos cosas en una sola pasada. */
  const mesh = new THREE.Points(geo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { t: { value: tex.smoke }, k: scale },
    vertexShader: 'attribute vec4 aC; attribute vec3 aS; uniform float k; varying vec4 c; varying vec4 q; void main(){ c = aC; q = vec4(cos(aS.y), sin(aS.y), mod(aS.z, 4.), step(3.5, aS.z)); vec4 p = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * p; gl_PointSize = min(aS.x * 1.25 * k / max(-p.z, .5), 480.); }',
    fragmentShader: `uniform sampler2D t; varying vec4 c; varying vec4 q; void main(){
      vec2 p = gl_PointCoord - .5; p = vec2(p.x * q.x - p.y * q.y, p.x * q.y + p.y * q.x); if (max(abs(p.x), abs(p.y)) > .5) discard;
      float d = texture2D(t, (p + .5 + vec2(mod(q.z, 2.), floor(q.z * .5 + .01))) * .5).r, a = min(1., c.a * d * 1.55); if (a < .004) discard;
      vec3 v = c.rgb * mix(vec3(1.), mix(vec3(.8, .2, .06), vec3(1.15, 1.3, 1.7), smoothstep(.12, .85, d)), q.w);
      gl_FragColor = vec4(v * a, a * (1. - .75 * q.w));\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`,
  }));
  mesh.frustumCulled = false; mesh.renderOrder = 5;
  scene.add(mesh);
  const ps = Array.from({ length: MAX }, () => ({ life: 0 })), C = new THREE.Color();
  let next = 0;
  /** o: color [r,g,b], tamaño inicial y final, opacidad, vida, gravedad y freno. */
  const emit = (x, y, z, vx, vy, vz, o) => {
    ps[next] = { x, y, z, vx, vy, vz, a: 0.5, s0: 0.3, s1: 1, g: 0, drag: 2, life: 1, r: Math.random() * 6.28, w: (Math.random() - 0.5) * 2.4, k: (Math.random() * 4) | 0, ...o }; const q = ps[next]; q.max = q.life; if (q.hot ?? q.c[0] > 1.8) q.k += 4;
    next = (next + 1) % MAX;
  };
  const r = (a) => (Math.random() - 0.5) * 2 * a;
  /* Alientos por capas: color, opacidad, tamaño, vida, velocidad, peso y qué parte del chorro es cada una. */
  const EMBER = { c: [7, 2.3, 0.35], a: 1, s0: 0.12, s1: 0.05, life: 1, v: 30, g: 6, sp: 0.26, n: 0.1 };
  const BREATH = {
    fire: [{ c: [6.4, 2.9, 0.7], a: 0.8, s0: 0.3, s1: 1.7, life: 0.36, v: 44, g: -1, sp: 0.06, n: 0.34 }, { c: [4.6, 1.3, 0.18], a: 0.62, s0: 0.45, s1: 3.6, life: 0.7, v: 36, g: -2.6, sp: 0.11, n: 0.44 }, { c: [0.075, 0.062, 0.058], a: 0.36, s0: 1, s1: 5.4, life: 1.3, v: 27, g: -2.6, sp: 0.12, n: 0.12 }, EMBER],
    smoke: [{ c: [0.2, 0.15, 0.13], a: 0.6, s0: 0.5, s1: 4.8, life: 1.1, v: 26, g: -1.6, sp: 0.11, n: 0.46 }, { c: [4.8, 1.25, 0.16], a: 0.62, s0: 0.35, s1: 2.7, life: 0.58, v: 32, g: -1.4, sp: 0.08, n: 0.44 }, EMBER],
    frost: [{ c: [1.05, 1.28, 1.5], a: 0.5, s0: 0.35, s1: 3.7, life: 0.85, v: 31, g: 0.8, sp: 0.1, n: 0.74, hot: 0 }, { c: [2.6, 3.2, 3.8], a: 1, s0: 0.1, s1: 0.05, life: 0.9, v: 30, g: 5, sp: 0.2, n: 0.26 }],
    spark: [{ c: [2.2, 4.2, 6], a: 1, s0: 0.13, s1: 0.05, life: 0.32, v: 54, g: 3, sp: 0.22, n: 1 }],
    spray: [{ c: [0.72, 0.86, 0.92], a: 0.5, s0: 0.3, s1: 2.3, life: 0.8, v: 34, g: 7, sp: 0.09, n: 0.72 }, { c: [0.8, 0.92, 0.96], a: 0.9, s0: 0.12, s1: 0.1, life: 0.9, v: 33, g: 12, sp: 0.16, n: 0.28 }],
    ink: [{ c: [0.02, 0.05, 0.09], a: 0.7, s0: 0.4, s1: 4.2, life: 1.2, v: 27, g: 2, sp: 0.1, n: 0.66 }, { c: [0.3, 2.4, 3], a: 0.9, s0: 0.12, s1: 0.08, life: 1, v: 28, g: 1, sp: 0.18, n: 0.34 }],
    leaf: [{ c: [0.14, 0.26, 0.05], a: 1, s0: 0.2, s1: 0.16, life: 0.9, v: 32, g: 3, sp: 0.24, n: 0.62 }, { c: [0.4, 0.32, 0.09], a: 1, s0: 0.17, s1: 0.13, life: 0.9, v: 30, g: 4, sp: 0.26, n: 0.24 }, { c: [0.5, 0.8, 0.3], a: 0.2, s0: 0.5, s1: 3.6, life: 0.7, v: 30, g: 0, sp: 0.12, n: 0.14 }],
    ash: [{ c: [0.16, 0.15, 0.15], a: 0.5, s0: 0.6, s1: 5.6, life: 1.5, v: 24, g: 0.3, sp: 0.15, n: 0.84 }, { c: [3.5, 1, 0.2], a: 0.7, s0: 0.1, s1: 0.04, life: 1, v: 26, g: 1, sp: 0.22, n: 0.16 }],
    crystal: [{ c: [2.2, 1.7, 3.4], a: 1, s0: 0.26, s1: 0.1, life: 0.72, v: 56, g: 2, sp: 0.07, n: 0.7 }, { c: [1.2, 1, 1.7], a: 0.36, s0: 0.3, s1: 2.2, life: 0.6, v: 44, g: 0, sp: 0.08, n: 0.3 }],
    venom: [{ c: [0.34, 0.72, 0.08], a: 0.6, s0: 0.3, s1: 3, life: 0.95, v: 28, g: 5, sp: 0.1, n: 0.62 }, { c: [0.8, 1.4, 0.1], a: 1, s0: 0.14, s1: 0.1, life: 1, v: 28, g: 10, sp: 0.16, n: 0.38 }],
    sun: [{ c: [7, 5, 2], a: 0.7, s0: 0.5, s1: 0.9, life: 0.55, v: 96, g: 0, sp: 0.012, n: 0.8 }, { c: [5, 3, 0.8], a: 0.6, s0: 0.2, s1: 2.2, life: 0.5, v: 50, g: -2, sp: 0.07, n: 0.2 }],
    moon: [{ c: [1.5, 1.9, 3], a: 0.42, s0: 0.4, s1: 3.8, life: 1.2, v: 22, g: -0.4, sp: 0.14, n: 0.6 }, { c: [3, 3.6, 5], a: 1, s0: 0.1, s1: 0.05, life: 1.4, v: 20, g: -0.2, sp: 0.3, n: 0.4 }],
    mud: [{ c: [0.12, 0.09, 0.05], a: 0.95, s0: 0.3, s1: 1.1, life: 1, v: 26, g: 13, sp: 0.12, n: 0.78 }, { c: [0.2, 0.17, 0.09], a: 0.5, s0: 0.4, s1: 2.6, life: 0.8, v: 24, g: 6, sp: 0.12, n: 0.22 }],
    lava: [{ c: [6, 1.9, 0.3], a: 0.95, s0: 0.4, s1: 0.8, life: 0.9, v: 23, g: 14, sp: 0.1, n: 0.6 }, { c: [0.1, 0.08, 0.07], a: 0.5, s0: 0.8, s1: 4, life: 1.2, v: 17, g: -3, sp: 0.12, n: 0.24 }, { c: [5, 1.4, 0.2], a: 0.7, s0: 0.5, s1: 2.6, life: 0.5, v: 26, g: 0, sp: 0.1, n: 0.16 }],
    soul: [{ c: [0.5, 1.8, 1.6], a: 0.36, s0: 0.5, s1: 4.5, life: 1.3, v: 20, g: -0.8, sp: 0.12, n: 0.75 }, { c: [1.2, 3.2, 2.8], a: 0.9, s0: 0.12, s1: 0.05, life: 1.3, v: 20, g: -1, sp: 0.3, n: 0.25 }],
    bolt: [{ c: [6, 4.6, 1.2], a: 1, s0: 0.13, s1: 0.05, life: 0.32, v: 58, g: 3, sp: 0.2, n: 1 }],
    sand: [{ c: [0.55, 0.42, 0.25], a: 0.5, s0: 0.6, s1: 5.2, life: 1.1, v: 32, g: 1, sp: 0.17, n: 0.8 }, { c: [0.7, 0.55, 0.34], a: 1, s0: 0.08, s1: 0.06, life: 0.8, v: 40, g: 4, sp: 0.2, n: 0.2 }],
    snow: [{ c: [1.15, 1.25, 1.4], a: 0.42, s0: 0.6, s1: 5.2, life: 1.2, v: 28, g: 0.6, sp: 0.17, n: 0.6 }, { c: [2, 2.1, 2.3], a: 1, s0: 0.1, s1: 0.08, life: 1.2, v: 28, g: 2, sp: 0.3, n: 0.4 }],
    shard: [{ c: [0.03, 0.03, 0.05], a: 1, s0: 0.22, s1: 0.17, life: 0.5, v: 64, g: 2, sp: 0.16, n: 0.78 }, { c: [1.6, 1.5, 2.2], a: 1, s0: 0.08, s1: 0.03, life: 0.4, v: 60, g: 2, sp: 0.2, n: 0.22 }],
    plume: [{ c: [0.1, 0.5, 0.36], a: 0.95, s0: 0.2, s1: 0.14, life: 0.8, v: 36, g: 1, sp: 0.26, n: 0.35 }, { c: [0.8, 0.9, 0.86], a: 0.22, s0: 0.7, s1: 5, life: 0.6, v: 46, g: 0, sp: 0.18, n: 0.65 }],
    rain: [{ c: [0.6, 0.8, 0.9], a: 0.45, s0: 0.3, s1: 2.8, life: 1, v: 30, g: 5, sp: 0.12, n: 0.6 }, { c: [0.8, 1, 1.1], a: 0.9, s0: 0.1, s1: 0.08, life: 1.1, v: 32, g: 11, sp: 0.2, n: 0.4 }],
    sonic: [{ c: [1.2, 1.1, 1], a: 0.1, s0: 0.5, s1: 7, life: 0.45, v: 72, g: 0, sp: 0.07, n: 1 }],
    coral: [{ c: [0.7, 0.9, 0.95], a: 0.5, s0: 0.3, s1: 2.2, life: 0.9, v: 30, g: 3, sp: 0.1, n: 0.6 }, { c: [1.5, 0.45, 0.36], a: 1, s0: 0.15, s1: 0.1, life: 0.7, v: 44, g: 4, sp: 0.12, n: 0.4 }],
    mist: [{ c: [0.7, 0.76, 0.8], a: 0.34, s0: 0.9, s1: 8, life: 2.6, v: 15, g: -0.1, sp: 0.32, n: 1 }],
    arcane: [{ c: [5, 3.4, 1], a: 0.7, s0: 0.3, s1: 2, life: 0.7, v: 50, g: -1, sp: 0.06, n: 0.5 }, { c: [2.4, 3.4, 4], a: 0.8, s0: 0.2, s1: 1.6, life: 0.7, v: 50, g: -1, sp: 0.07, n: 0.3 }, { c: [6, 4.6, 2], a: 1, s0: 0.1, s1: 0.04, life: 1, v: 42, g: 0, sp: 0.24, n: 0.2 }],
    rock: [{ c: [0.3, 0.28, 0.25], a: 1, s0: 0.6, s1: 0.6, life: 1.15, v: 31, g: 11, sp: 0.16, n: 0.45 }, { c: [0.42, 0.38, 0.32], a: 0.45, s0: 0.9, s1: 4.8, life: 1.1, v: 26, g: 3, sp: 0.17, n: 0.55 }],
    gust: [{ c: [0.8, 0.84, 0.84], a: 0.26, s0: 0.7, s1: 5.4, life: 0.6, v: 48, g: 0, sp: 0.18, n: 1 }],
  };
  /* Rayos: líneas quebradas que siempre miran a la cámara. */
  const BS = 64, bp = new Float32Array(BS * 12), bd = new Float32Array(BS * 12), bw = new Float32Array(BS * 4), bg = new THREE.BufferGeometry(), bi = []; for (let i = 0; i < BS; i++) bi.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3);
  bg.setAttribute('position', new THREE.BufferAttribute(bp, 3)); bg.setAttribute('aD', new THREE.BufferAttribute(bd, 3)); bg.setAttribute('aW', new THREE.BufferAttribute(bw, 1)); bg.setIndex(bi);
  const bolts = new THREE.Mesh(bg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, vertexShader: 'attribute vec3 aD; attribute float aW; varying float s; void main(){ s = sign(aW); vec3 e = normalize(cross(aD, cameraPosition - position)); gl_Position = projectionMatrix * viewMatrix * vec4(position + e * aW, 1.); }', uniforms: { uC: { value: new THREE.Color(0.55, 1.1, 2.6) } }, fragmentShader: 'uniform vec3 uC; varying float s; void main(){ float d = 1. - abs(s); gl_FragColor = vec4(uC * d * 1.6 + vec3(5., 6., 7.) * smoothstep(.62, .95, d), 1.); }' }));
  bolts.frustumCulled = false; bolts.renderOrder = 6; bolts.visible = false; scene.add(bolts); let boltT = 0; const bu = new THREE.Vector3(), bv = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3(), D = new THREE.Vector3();
  return {
    scale, emit,
    /** Chorro de aliento desde la boca p en la dirección d; n partículas. */
    breath(kind, p, d, k, n) { const L = BREATH[kind] || BREATH.smoke, q = Math.sqrt(k); for (let i = 0; i < n; i++) { let u = Math.random(), j = 0; while (j < L.length - 1 && (u -= L[j].n) > 0) j++; const b = L[j], v = b.v * (0.78 + Math.random() * 0.4) * q, w = b.sp * b.v, o = Math.random() * 0.02 * v; emit(p.x + d.x * o + r(0.1), p.y + d.y * o + r(0.1), p.z + d.z * o + r(0.1), d.x * v + r(w), d.y * v + r(w), d.z * v + r(w), { c: b.c, a: b.a, s0: b.s0 * k, s1: b.s1 * k * (0.7 + Math.random() * 0.6), life: b.life * (0.75 + Math.random() * 0.5), g: b.g, drag: 1.1, hot: b.hot }); } },
    /** Descarga desde p hacia d con alcance R. Se repinta varias veces por segundo. */
    bolt(p, d, R, k = 1, warm = false) {
      bolts.material.uniforms.uC.value.setRGB(...(warm ? [2.6, 1.7, 0.4] : [0.55, 1.1, 2.6]));
      let n = 0; bu.set(0, 1, 0).cross(d).normalize(); bv.copy(d).cross(bu); const seg = (a, b, w) => { if (n >= BS) return; D.copy(b).sub(a); for (let j = 0; j < 4; j++) { const q = j < 2 ? a : b, i = n * 12 + j * 3; bp[i] = q.x; bp[i + 1] = q.y; bp[i + 2] = q.z; bd[i] = D.x; bd[i + 1] = D.y; bd[i + 2] = D.z; bw[n * 4 + j] = (j % 2 ? 1 : -1) * w; } n++; };
      const run = (o, dir, L, m, w, amp, fork) => { const a = r(1), b = r(1), P = o.clone(), Q = new THREE.Vector3(); for (let i = 1; i <= m; i++) { const t = i / m; Q.copy(o).addScaledVector(dir, L * t).addScaledVector(bu, (r(1) + a * t * 2.2) * amp * Math.min(1, t * 3)).addScaledVector(bv, (r(1) + b * t * 2.2) * amp * Math.min(1, t * 3)); seg(P, Q, w * (1 - 0.65 * t)); if (fork && i > 2 && Math.random() < 0.3) run(Q, D.copy(dir).addScaledVector(bu, r(0.8)).addScaledVector(bv, r(0.8)).normalize().clone(), L * 0.25, 4, w * 0.45, amp * 0.5, false); P.copy(Q); } };
      for (let i = 0; i < 3; i++) run(A.copy(p), B.copy(d).addScaledVector(bu, r(0.09)).addScaledVector(bv, r(0.09)).normalize(), R * (0.8 + Math.random() * 0.25), 11, (i ? 0.17 : 0.3) * k, 0.75 * k, i < 2);
      bg.setDrawRange(0, n * 6); for (const q in bg.attributes) bg.attributes[q].needsUpdate = true; boltT = 0.07; bolts.visible = true;
    },
    /** Chorro de las ballenas y vaho de los animales marinos al respirar. */
    puff(x, y, z, k = 1) { emit(x + r(0.12 * k), y, z + r(0.12 * k), r(0.5 * k), 1.8 + k * (1.6 + Math.random()), r(0.5 * k), { c: [0.86, 0.92, 0.95], a: 0.42, s0: 0.12 * k, s1: 0.85 * k, life: 1.1, g: 3.2, drag: 0.5 }); },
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
    /** Paja que salta al caer en un montón de heno. */
    hay(x, y, z) { for (let i = 0; i < 26; i++) emit(x + r(0.8), y + 0.3 + Math.random() * 0.5, z + r(0.8), r(3.4), 1.6 + Math.random() * 3.2, r(3.4), { c: [0.62 + Math.random() * 0.2, 0.48, 0.2], a: 0.95, s0: 0.1, s1: 0.05, life: 0.8 + Math.random() * 0.6, g: 8, drag: 1.6 }); for (let i = 0; i < 6; i++) emit(x + r(0.9), y + 0.4, z + r(0.9), r(1.6), 0.9, r(1.6), { c: [0.66, 0.56, 0.36], a: 0.26, s0: 0.6, s1: 2.2, life: 1, g: 0.3 }); },
    fire(x, y, z, k = 1) {
      emit(x + r(0.35 * k), y + 0.4, z + r(0.35 * k), r(0.25 * k), (1.6 + Math.random() * 1.2) * k, r(0.25 * k), { c: [4.6, 1.5 + Math.random(), 0.3], a: 0.75, s0: 1.1 * k, s1: 0.2 * k, life: 0.5 + Math.random() * 0.3, drag: 0.2 });
      if (Math.random() < 0.25) emit(x, y + 1.8 * k, z, 0.5 + r(0.3), 1.6, r(0.3), { c: [0.2, 0.19, 0.18], a: 0.3, s0: 0.7 * k, s1: 3.2 * k, life: 2.2, drag: 0.1 });
    },
    sleep(x, y, z) { emit(x + r(0.4), y, z + r(0.4), r(0.2), 0.9, r(0.2), { c: [0.75, 0.6, 1.5], a: 0.7, s0: 0.25, s1: 0.7, life: 1.5, drag: 0.2 }); },
    heart(x, y, z) { for (let i = 0; i < 9; i++) emit(x + r(1), y + r(0.5), z + r(1), r(0.8), 1.4, r(0.8), { c: [1.6, 1.1, 0.35], a: 0.9, s0: 0.35, s1: 0.1, life: 1.2, drag: 0.5 }); },
    update(dt) {
      bolts.visible = boltT > 0; boltT -= dt;
      for (let i = 0; i < MAX; i++) {
        const p = ps[i];
        if (p.life <= 0) { size[i * 3] = 0; continue; }
        p.life -= dt; p.vy -= p.g * dt;
        const f = Math.max(0, 1 - p.drag * dt); p.vx *= f; p.vz *= f;
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        const t = 1 - Math.max(0, p.life) / p.max;
        pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z;
        size[i * 3] = p.s0 + (p.s1 - p.s0) * Math.sqrt(t); size[i * 3 + 1] = p.r + p.w * t; size[i * 3 + 2] = p.k;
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
