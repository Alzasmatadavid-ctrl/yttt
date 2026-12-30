import * as THREE from 'three';
import { tex, time } from './materials.js';
import { SKY, SKY_GLSL, env } from './env.js';
import { HALF, N, STEP, biome, groundY, height, look, noise } from './terrain.js';
import { BIOMES, VOLCANO } from './places.js';

/* Lo lejano se guarda al fondo del todo: siempre queda detrás de lo cercano. */
const FAR_Z = 'gl_Position.z = (.9990 + .0009 * clamp(length(mv.xyz) / 8000., 0., 1.)) * gl_Position.w;';
const OUT = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';

/** El mapa entero en pequeño: montañas, volcán y costa que se ven desde lejos. */
function horizon() {
  const Q = 12, M = N / Q, P = [], C = [], I = [], c = new THREE.Color(), tint = BIOMES.map((b) => new THREE.Color(b.color)), sand = new THREE.Color('#d8bc88'), snow = new THREE.Color('#eef4fa'), ash = new THREE.Color('#2c2727'), rock = new THREE.Color('#6d655c');
  const H = (i, j) => { let s = 0, n = 0; for (let b = -4; b <= 4; b += 4) for (let a = -4; a <= 4; a += 4) { s += height[Math.min(N - 1, Math.max(0, j * Q + b)) * N + Math.min(N - 1, Math.max(0, i * Q + a))]; n++; } return s / n; };
  for (let j = 0; j <= M; j++) for (let i = 0; i <= M; i++) {
    const k = Math.min(N - 1, j * Q) * N + Math.min(N - 1, i * Q), y = H(i, j), L = k * 4;
    P.push(i * Q * STEP - HALF, y, j * Q * STEP - HALF);
    const steep = Math.hypot(H(i + 1, j) - y, H(i, j + 1) - y) / (Q * STEP);
    c.copy(tint[biome[k]]).multiplyScalar(0.62 + 0.4 * noise(i * 0.7, j * 0.7)).lerp(sand, (look[L] / 255) * 0.5).lerp(ash, (look[L + 3] / 255) * 0.6).lerp(rock, Math.min(0.85, Math.max(0, steep - 0.45) * 1.6)).lerp(snow, (look[L + 1] / 255) * (1 - 0.6 * Math.min(1, Math.max(0, steep - 0.7) * 2)));
    C.push(c.r, c.g, c.b);
    if (i < M && j < M && Math.max(y, H(i + 1, j), H(i, j + 1), H(i + 1, j + 1)) > -2) { const v = j * (M + 1) + i; I.push(v, v + M + 1, v + 1, v + 1, v + M + 1, v + M + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals();
  return new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { tR: { value: tex.rock } },
    vertexShader: `attribute vec3 color; varying vec3 vC, vN; varying highp vec3 vW; void main() { vC = color; vN = normal; vW = position; vec4 mv = viewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mv; ${FAR_Z} }`,
    fragmentShader: `uniform sampler2D tR; varying vec3 vC, vN; varying highp vec3 vW; ${SKY_GLSL}
      void main() {
        vec3 v = vW - cameraPosition; float d = length(v); v /= d; if (d < 96.) discard;
        vec3 n = normalize(vN), c = vC * (.72 + .8 * texture2D(tR, vW.xz / 70.).g) * (uAmb * (.62 + .38 * n.y) + uLit * max(dot(n, uDir), 0.));
        gl_FragColor = vec4(mix(c, hazeColor(v), farHaze(1., v, d)), 1.);${OUT}
      }`,
  }));
}

/** Cielo con nubes, luna y estrellas, horizonte real y volcán humeante. */
export function createSky(scene) {
  const g = new THREE.Group();
  const dome = new THREE.Mesh(new THREE.SphereGeometry(520, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false,
    uniforms: { tC: { value: tex.clouds }, uTime: time },
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform sampler2D tC; uniform float uTime; varying vec3 d; ${SKY_GLSL}
      void main() {
        vec3 v = normalize(d), c = skyColor(v);
        if (uNight > .01 && v.y > 0.) {
          vec3 q = v * 170., i = floor(q); float h = fract(sin(dot(i, vec3(12.99, 78.23, 37.72))) * 43758.5);
          c += vec3(.8, .9, 1.15) * step(.9955, h) * smoothstep(.5, .12, length(fract(q) - .5)) * (.6 + .4 * sin(uTime * 2.3 + h * 900.)) * uNight * smoothstep(0., .22, v.y);
          float m = dot(v, uMoon); vec3 e = normalize(cross(uMoon, vec3(0., 1., .1)));
          c += uNight * (vec3(1.25, 1.3, 1.4) * smoothstep(.9988, .9991, m) * (.72 + .28 * sin(dot(v, e) * 260.) * sin(v.y * 190.)) + vec3(.1, .14, .24) * pow(max(m, 0.), 70.));
        }
        if (v.y > .02) {
          vec3 k = texture2D(tC, v.xz / (v.y + .22) * .13 + vec2(uTime * .0012, 0.)).rgb;
          float a = clamp(k.r * (.5 + uCloud * .8) + max(uCloud - .65, 0.) * 1.7, 0., 1.) * smoothstep(.02, .22, v.y);
          c = mix(c, mix(uCloudD, uCloudL + uSunC * .55 * pow(max(dot(v, uSun), 0.), 4.), k.g), a) + uFlash * .7 * k.g;
        }
        c += uSunC * 9. * smoothstep(.9993, .9997, dot(v, uSun));
        gl_FragColor = vec4(c, 1.);${OUT}
      }`,
  }));
  dome.renderOrder = -10; g.add(dome);
  const land = horizon(); land.renderOrder = -8;

  /* Humo y resplandor del volcán, en un solo dibujo. */
  const puffs = 18, s = new THREE.InstancedBufferGeometry();
  s.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); s.setIndex([0, 1, 2, 0, 2, 3]);
  s.setAttribute('aI', new THREE.InstancedBufferAttribute(Float32Array.from({ length: puffs + 1 }, (_, i) => i - 1), 1)); s.instanceCount = puffs + 1;
  const top = groundY(VOLCANO.x + VOLCANO.crater * 0.9, VOLCANO.z);
  const smoke = new THREE.Mesh(s, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: { tP: { value: tex.puff }, uTime: time, uO: { value: new THREE.Vector3(VOLCANO.x, top - 14, VOLCANO.z) } },
    vertexShader: `attribute float aI; uniform float uTime; uniform vec3 uO; varying vec2 vU; varying float vT;
      void main() {
        float t = aI < 0. ? 0. : fract(aI / ${puffs}. + uTime * .013), w = aI < 0. ? 105. : 48. + t * 250., r = aI + t * 1.4;
        vT = aI < 0. ? -1. : t; vU = vec2(position.x * cos(r) - position.y * sin(r), position.x * sin(r) + position.y * cos(r)) * .5 + .5; if (aI < 0.) vU = position.xy * .5 + .5;
        vec3 o = uO + (aI < 0. ? vec3(0., 6., 0.) : vec3(-t * t * 330. + sin(t * 9. + aI) * 16., 12. + t * 390., cos(aI * 2.) * 16. + t * 90.));
        vec4 mv = viewMatrix * vec4(o, 1.); mv.xy += position.xy * w * (aI < 0. ? vec2(1., .55) : vec2(1.)); gl_Position = projectionMatrix * mv; ${FAR_Z} gl_Position.z -= .00004 * gl_Position.w;
      }`,
    fragmentShader: `uniform sampler2D tP; uniform float uTime; varying vec2 vU; varying float vT; ${SKY_GLSL}
      void main() {
        vec4 p = texture2D(tP, vU);
        if (vT < 0.) { gl_FragColor = vec4(vec3(3.2, .7, .12) * p.a * (.55 + .25 * sin(uTime * 2.3) + .5 * uNight), 0.); }
        else { float a = p.a * min(1., vT * 9.) * pow(1. - vT, 1.2) * .82; vec3 c = p.rgb * mix(vec3(.3, .27, .27), vec3(.85, .8, .78), vT) * (uAmb + uLit * .45) + vec3(1.6, .35, .06) * smoothstep(.14, 0., vT); gl_FragColor = vec4(c * a, a); }${OUT}
      }`,
  }));
  smoke.renderOrder = -6;
  const back = new THREE.Group(); back.add(g, land, smoke);
  back.traverse((o) => { o.frustumCulled = false; o.layers.enable(1); });
  scene.add(back);

  /* Sol (o luna) con sombras que siguen al jugador. */
  const sun = new THREE.DirectionalLight(0xffffff, 4), hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 2);
  sun.castShadow = true; sun.shadow.mapSize.set(1536, 1536);
  Object.assign(sun.shadow.camera, { left: -38, right: 38, top: 38, bottom: -38, near: 1, far: 170 });
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.12; sun.shadow.intensity = 0.92;
  sun.layers.enable(1); hemi.layers.enable(1);
  scene.add(sun, sun.target, hemi);
  scene.fog = new THREE.Fog(0xffffff, 58, 134);
  const q = new THREE.Quaternion(), qi = new THREE.Quaternion(), v = new THREE.Vector3(), dir = new THREE.Vector3(), F = new THREE.Vector3(0, 0, 1);
  let t = 0;
  return {
    group: back, sun, shadows: true,
    update(dt, camera, focus, yaw) {
      back.visible = !env.inside;
      g.position.set(camera.position.x, camera.position.y - 6, camera.position.z);
      if ((t -= dt) < 0 || dir.dot(SKY.uDir.value) < 0.998) { t = 1.5; dir.copy(SKY.uDir.value); q.setFromUnitVectors(F, dir); qi.copy(q).invert(); }
      sun.color.copy(env.light); sun.intensity = env.power; hemi.color.copy(env.up); hemi.groundColor.copy(env.low); hemi.intensity = env.fill;
      sun.castShadow = this.shadows && !env.inside && env.power > 0.25;
      scene.fog.near = env.near; scene.fog.far = env.far;
      // El encuadre de la sombra salta de píxel en píxel para que no tiemble.
      const px = 76 / sun.shadow.mapSize.x;
      v.set(focus.x + Math.sin(yaw) * 16, focus.y, focus.z + Math.cos(yaw) * 16).applyQuaternion(qi);
      v.x = Math.round(v.x / px) * px; v.y = Math.round(v.y / px) * px;
      v.applyQuaternion(q);
      sun.target.position.copy(v); sun.position.copy(v).addScaledVector(dir, 90);
    },
  };
}
