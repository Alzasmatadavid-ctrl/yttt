import * as THREE from 'three';
import { env } from './env.js';
import { tex, time } from './materials.js';

/* Fuego: todas las llamas del mundo en una sola pasada. Cada una son láminas que miran a la cámara, con lenguas
   que suben, se parten y se apagan. No hay vídeo ni figuras: se calcula con el mismo ruido que usan las nubes. */
const MAX = 420, LIVE = 12, FAR = 170, TAU = Math.PI * 2;
export function createFlames(scene) {
  const geo = new THREE.InstancedBufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); geo.setIndex([0, 1, 2, 0, 2, 3]);
  const P = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4), Q = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3); for (const a of [P, Q]) a.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('aP', P); geo.setAttribute('aQ', Q); geo.instanceCount = 0;
  const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { tF: { value: tex.fbm }, uTime: time },
    vertexShader: `attribute vec4 aP; attribute vec3 aQ; varying vec2 vU; varying vec3 vQ; void main() {
      vec3 f = cameraPosition - aP.xyz; float d = max(length(f), .01); f /= d; vec3 h = normalize(vec3(f.x, 0., f.z) + vec3(1e-4, 0., 0.)), r = vec3(h.z, 0., -h.x), up = normalize(mix(vec3(0., 1., 0.), cross(f, r), .5));
      float s = aP.w; vec3 p = aP.xyz + r * position.x * s * aQ.x + up * (position.y * 1.12 - .07) * s + f * min(.18 * s + .03, d * .3);
      vU = position.xy; vQ = aQ; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
    fragmentShader: `uniform sampler2D tF; uniform float uTime; varying vec2 vU; varying vec3 vQ; void main() {
      float y = vU.y, t = uTime * (.9 + .35 * fract(vQ.y * 7.31)) + vQ.y * 31.;
      float a = texture2D(tF, vec2(vU.x * .12 + vQ.y, y * .17 - t * .27)).r - .5, b = texture2D(tF, vec2(vU.x * .3 - vQ.y * 1.7 + a * .1, y * .42 - t * .6)).b - .5, e = texture2D(tF, vec2(vU.x * .62 + vQ.y * 2.3 + a * .2, y * .8 - t * 1.05)).r - .5;
      float x = vU.x + a * 1.5 * y + sin(t * 2.3 + y * 3.2) * .09 * y, w = mix(.82, .26, smoothstep(0., 1., y)) * smoothstep(-.12, .2, y);
      float v = 1. - pow(abs(x) / max(w, .03), 1.5) + (b * 1.3 + e * .8) * (.35 + 1.5 * y) - y * y * .55, al = smoothstep(0., .5, v) * smoothstep(1., .72, y) * smoothstep(1., .8, abs(vU.x)); if (al < .012) discard;
      float hot = clamp(v * .6 - y * .38 + b * .9 + e * .35 + .04, 0., 1.);
      vec3 c = mix(vec3(.42, .03, .006), vec3(1.25, .2, .014), smoothstep(0., .3, hot)); c = mix(c, vec3(1.9, .66, .07), smoothstep(.25, .6, hot)); c = mix(c, vec3(2.5, 1.6, .5), smoothstep(.6, 1., hot));
      gl_FragColor = vec4(c * al * vQ.z, al * .62);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`,
  }));
  mesh.frustumCulled = false; mesh.renderOrder = 6; mesh.userData.keep = true; scene.add(mesh);
  const sets = new Map(), live = new Map(), at = new THREE.Vector3(1e9); let dirty = true, fixed = 0, inside = false;
  const put = (i, x, y, z, s, w, seed, k) => { P.setXYZW(i, x, y, z, s); Q.setXYZ(i, w, seed, k); };
  /** Una hoguera son varias láminas a distinta profundidad: al rodearla se nota que tiene cuerpo. */
  const spread = (i, top, f) => { const k = f.k, w = f.w || 1, n = k < 0.3 ? 1 : Math.min(7, Math.round(3 * w)), r = (((f.x * 7.13 + f.z * 3.71) % 1) + 1) % 1; for (let j = 0; j < n && i < top; j++) { const a = r * TAU + (j * TAU) / Math.max(1, n - 1), e = j ? 0.15 * k * w : 0; put(i++, f.x + Math.sin(a) * e, f.y, f.z + Math.cos(a) * e, k * (j ? 0.6 + 0.24 * ((r * 9 + j * 0.37) % 1) : 1), 0.42, (r + j * 0.29) % 1, f.i ?? 1); } return i; };
  return {
    mesh, sets, get count() { return geo.instanceCount; },
    /** Llamas fijas de un grupo: [{x, y, z, k: altura en metros, w: anchura, i: brillo}]. */
    set(key, list) { if (!list?.length && !sets.has(key)) return; if (list?.length) sets.set(key, list); else sets.delete(key); dirty = true; },
    /** Llama que se mueve: antorcha en la mano. Hay que llamarla cada fotograma. */
    live(id, x, y, z, k = 0.4) { const f = live.get(id) || {}; f.x = x; f.y = y; f.z = z; f.k = k; f.t = 2; live.set(id, f); },
    update(cam) {
      if (env.inside !== inside) { inside = env.inside; dirty = true; } if (dirty || at.distanceToSquared(cam) > 64) { dirty = false; at.copy(cam); const L = []; for (const [key, l] of sets) if ((key === 'cueva') === !!inside) for (const f of l) { const d = (f.x - cam.x) ** 2 + (f.y - cam.y) ** 2 + (f.z - cam.z) ** 2; if (d < (FAR * Math.min(1, 0.25 + f.k)) ** 2) L.push([d, f]); } L.sort((a, b) => a[0] - b[0]); fixed = 0; for (const [, f] of L) { if (fixed >= MAX - LIVE) break; fixed = spread(fixed, MAX - LIVE, f); } P.needsUpdate = Q.needsUpdate = true; }
      let n = fixed; for (const [id, f] of live) { if (f.t-- <= 0) { live.delete(id); continue; } if (n < MAX) { put(n++, f.x, f.y, f.z, f.k, 0.36, 0.37, 1); P.needsUpdate = Q.needsUpdate = true; } } geo.instanceCount = n; mesh.visible = n > 0;
    },
  };
}
