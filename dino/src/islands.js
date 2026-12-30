import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as shapes from './shapes.js';
import { mats, tex, time } from './materials.js';
import { SKY_GLSL, env } from './env.js';
import { noise } from './terrain.js';
import { ALTAS } from './places.js';
import { decks } from './util.js';
import { seeded, smooth } from './math.js';

/* Las Altas: islas de roca sobre las nubes. La misma fórmula dibuja la isla y sostiene los pies. */
const rim = (I, a) => I.r * (0.8 + 0.34 * noise(Math.cos(a) * 1.5 + I.x * 0.01 + 20, Math.sin(a) * 1.5 + I.z * 0.01 + 20) + 0.08 * noise(Math.cos(a) * 6 + 9, Math.sin(a) * 6 + I.x));
export function isleTop(I, x, z) {
  const dx = x - I.x, dz = z - I.z, d = Math.hypot(dx, dz), R = rim(I, Math.atan2(dz, dx)); if (d > R) return undefined; const t = d / R, k = Math.min(1, I.r / 45);
  return I.y + k * (7 * (noise(x / 26 + 7, z / 26) - 0.5) + 2.4 * (noise(x / 9, z / 9 + 5) - 0.5)) * (1 - t ** 4) + k * 9 * Math.max(0, noise(x / 38 + 50, z / 38) - 0.62) * 4 * (1 - t) - 2.6 * k * smooth(0.82, 1, t);
}
const depth = (I) => I.r * (1.02 + 0.25 * noise(I.x, I.z));
/** ¿Está este punto dentro de la roca de una isla? Devuelve la isla. */
export function inIsle(p, pad = 0) {
  for (const I of ALTAS) { const dx = p.x - I.x, dz = p.z - I.z, d = Math.hypot(dx, dz); if (d > I.r * 1.2 + pad) continue; const D = depth(I), q = (I.y - p.y) / D; if (q < -0.02 || q > 1) continue; if (d < rim(I, Math.atan2(dz, dx)) * (1 - q ** 0.85) + pad) return I; } return null;
}
function shape(I) {
  const NA = I.r > 30 ? 44 : 20, NT = I.r > 30 ? 9 : 4, ND = I.r > 30 ? 9 : 5, P = [], X = [], D = depth(I), big = I.r > 30;
  const pt = (a, i) => { const A = (a / NA) * Math.PI * 2, R = rim(I, A), c = Math.cos(A), s = Math.sin(A);
    if (i <= NT) { const r = (R * 0.998 * i) / NT, x = I.x + c * r, z = I.z + s * r; return [x - I.x, (isleTop(I, x, z) ?? I.y) - I.y, z - I.z]; }
    const t = (i - NT) / ND, st = t + 0.05 * Math.sin(t * 26 + A * 3), n = noise(c * 3 + st * 5 + I.x, s * 3 + st * 3) - 0.5, m = noise(c * 9 + t * 9, s * 9 + I.z + t * 7) - 0.5, r = R * Math.max(0, (1 - st ** 0.85) * (1 + 0.34 * n) + 0.13 * m * (1 - t)); return [c * r, -2.6 * Math.min(1, I.r / 45) - D * t * (0.86 + 0.5 * noise(c * 2 + 30 + I.z, s * 2)), s * r]; };
  const G = Array.from({ length: NT + ND + 1 }, (_, i) => Array.from({ length: NA }, (_, a) => pt(a, i)));
  for (let i = 0; i < NT + ND; i++) for (let a = 0; a < NA; a++) { const b = (a + 1) % NA; for (const q of [G[i][a], G[i][b], G[i + 1][a], G[i][b], G[i + 1][b], G[i + 1][a]]) P.push(...q); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals();
  const n = g.attributes.normal, p = g.attributes.position; // arriba, normales suaves; en la roca, aristas
  if (big) for (let i = 0; i < p.count; i++) { const x = p.getX(i) + I.x, z = p.getZ(i) + I.z, h = isleTop(I, x, z); if (h !== undefined && Math.abs(h - I.y - p.getY(i)) < 0.4) { const e = 2, q = (a, b) => isleTop(I, a, b) ?? h - 1, v = new THREE.Vector3(q(x - e, z) - q(x + e, z), 2 * e, q(x, z - e) - q(x, z + e)).normalize(); n.setXYZ(i, v.x, v.y, v.z); } }
  return g;
}
export function createIslands(scene) {
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.95 });
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { tG: { value: tex.grass }, tR: { value: tex.rock }, tF: { value: tex.fbm } }, mats.skyU);
    s.vertexShader = 'varying highp vec3 vW; varying vec3 vNw;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vW = (modelMatrix * vec4(position, 1.)).xyz; vNw = normal;');
    s.fragmentShader = 'uniform sampler2D tG, tR, tF; varying highp vec3 vW; varying vec3 vNw;\n' + s.fragmentShader.replace('#include <color_fragment>', `
      vec3 n0 = normalize(vNw), bw = pow(abs(n0), vec3(3.)); bw /= bw.x + bw.y + bw.z; float f1 = texture2D(tF, vW.xz / 70.).r, f2 = texture2D(tF, vec2(vW.x + vW.z, vW.y * 2.) / 90.).g;
      vec3 rk = (texture2D(tR, vW.zy / 11.).rgb * bw.x + texture2D(tR, vW.xz / 11.).rgb * bw.y + texture2D(tR, vW.xy / 11.).rgb * bw.z) * (.55 + .85 * f2) * vec3(1.12, 1.04, .94);
      vec3 g = (texture2D(tG, vW.xz / 4.).rgb + texture2D(tG, vW.xz / 17.).rgb) * .55 * vec3(.66, .78, .42) * mix(.75, 1.2, f1);
      float k = smoothstep(.62, .8, n0.y + (f1 - .5) * .35); diffuseColor.rgb = mix(rk, g, k); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.1, .13, .06) * (.7 + .8 * f1), (1. - k) * smoothstep(-.1, .5, n0.y) * smoothstep(.4, .75, f1) * .7);`);
  };
  const isles = ALTAS.map((I) => { const m = new THREE.Mesh(shape(I), mat); m.position.set(I.x, I.y, I.z); m.castShadow = m.receiveShadow = I.r > 30; m.layers.enable(1); scene.add(m); decks.push({ x: I.x, z: I.z, r: I.r * 1.2, at: (x, z) => isleTop(I, x, z) }); return m; });

  /* Árboles, rocas y matas de cada isla. */
  const r = seeded(5, 9), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), U = new THREE.Vector3(0, 1, 0), S = new THREE.Vector3(), P = new THREE.Vector3(), flora = [];
  for (const I of ALTAS) {
    if (I.r < 13) continue; const put = (make, n, far, s0, s1, sink) => { const at = []; for (let i = 0; i < n * 4 && at.length < n; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * I.r * 0.82, x = I.x + Math.cos(a) * d, z = I.z + Math.sin(a) * d, y = isleTop(I, x, z); if (y === undefined || (I.name === 'Nidal' && Math.hypot(x - I.x, z - I.z) < 26)) continue; at.push([x, y - sink, z, r() * 6.283, s0 + r() * (s1 - s0)]); }
      for (const [k, geo] of make) { const m = new THREE.InstancedMesh(geo, mats[k + 'Isle'] || mats[k], at.length); at.forEach(([x, y, z, ry, s], i) => m.setMatrixAt(i, M.compose(P.set(x, y, z), Q.setFromAxisAngle(U, ry), S.setScalar(s)))); m.computeBoundingSphere(); m.castShadow = true; m.receiveShadow = true; m.userData = { I, far }; scene.add(m); flora.push(m); } };
    const k = (I.r / 60) ** 2; put(shapes.pine(true), Math.round(22 * k) + 2, 900, 0.5, 0.95, 0.4); put(shapes.oak(true), Math.round(7 * k), 900, 0.5, 0.8, 0.3); put(shapes.rock(), Math.round(9 * k) + 1, 420, 0.7, 2.1, 0.5); put(shapes.fern(), Math.round(26 * k) + 2, 150, 0.8, 1.5, 0.1);
  }
  /* Cascadas que caen al vacío. */
  const falls = [], fall = (I, a, w, h) => { const R = rim(I, a), x = I.x + Math.cos(a) * R * 0.99, z = I.z + Math.sin(a) * R * 0.99, y = (isleTop(I, x - Math.cos(a), z - Math.sin(a)) ?? I.y) + 0.3, g = new THREE.PlaneGeometry(w, h, 1, 14).translate(0, -h / 2, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = -p.getY(i) / h; p.setZ(i, 3.4 * Math.sqrt(t) * 2.2); p.setX(i, p.getX(i) * (1 + 1.5 * t)); } g.rotateY(Math.PI / 2 - a).translate(x, y, z); falls.push(g); };
  fall(ALTAS[0], 4.4, 6, 130); fall(ALTAS[2], 3.6, 9, 150); fall(ALTAS[2], 5.3, 4, 110); fall(ALTAS[3], 4.9, 6, 140); fall(ALTAS[6], 4.1, 5, 130);
  const water = new THREE.Mesh(mergeGeometries(falls), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { tF: { value: tex.fbm }, uTime: time },
    vertexShader: 'varying vec2 vU; varying highp vec3 vP; void main() { vU = uv; vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform sampler2D tF; uniform float uTime; varying vec2 vU; varying highp vec3 vP; ${SKY_GLSL}
      void main() { float t = 1. - vU.y, n = texture2D(tF, vec2(vU.x * .35, sqrt(t) * 1.1 - uTime * .16)).g * .6 + texture2D(tF, vec2(vU.x * .9 + .3, sqrt(t) * 2.3 - uTime * .3)).r * .5; float e = smoothstep(0., .22, vU.x) * smoothstep(1., .78, vU.x); float a = e * smoothstep(.28 + t * .3, .75 + t * .2, n + .15) * pow(1. - t, .8) * .95; vec3 v = vP - cameraPosition; float d = length(v); v /= d; vec2 f = airOf(v, d); vec3 c = (uAmb * 1.05 + uLit * .5) * (.75 + .5 * n); gl_FragColor = vec4(mix(c, airColor(v, f), f.x), a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` }));
  water.renderOrder = 3; scene.add(water);
  return { isles, update(cam) { const on = !env.inside; for (const m of isles) m.visible = on; water.visible = on; for (const m of flora) { const { I, far } = m.userData; m.visible = on && Math.hypot(I.x - cam.x, I.y - cam.y, I.z - cam.z) < far; } } };
}
