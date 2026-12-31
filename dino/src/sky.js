import * as THREE from 'three';
import { tex, time } from './materials.js';
import { SKY, SKY_GLSL, env } from './env.js';
import { MAP, TERRAIN_GLSL, groundY } from './terrain.js';
import { CLOUDS, VOLCANO } from './places.js';
import { clamp } from './math.js';

const OUT = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';

/** Mar de bruma y capa de nubes: dos superficies que se funden con el terreno. */
function sheets(scene) {
  const g = new THREE.PlaneGeometry(9000, 9000).rotateX(-Math.PI / 2), u = { tC: { value: tex.fbm }, uTime: time, uCov: { value: 0.5 }, ...MAP };
  const vs = 'varying highp vec3 vP; void main() { vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }';
  const mist = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: u, vertexShader: vs,
    fragmentShader: `precision highp float; uniform sampler2D tC; uniform float uTime; varying highp vec3 vP; ${TERRAIN_GLSL} ${SKY_GLSL}
      void main() {
        vec3 v = vP - cameraPosition; float d = length(v); v /= d; vec2 q = mod(vP.xz, 4096.);
        float T = vP.y - groundY(vP.xz); if (T < -4.) discard;
        float k = smoothstep(2600., 300., d), b = texture2D(tC, q / 512. + uTime * vec2(.0011, .0006)).g * .62 + texture2D(tC, q / 146.3 - uTime * vec2(.0021, -.0013)).g * .38 * k + .19 * (1. - k);
        float b2 = texture2D(tC, (q + uDir.xz * 17.) / 512. + uTime * vec2(.0011, .0006)).g * .62 + texture2D(tC, (q + uDir.xz * 17.) / 146.3 - uTime * vec2(.0021, -.0013)).g * .38 * k + .19 * (1. - k); /* un poco más hacia el sol: da relieve */
        float a = smoothstep(-2., 11., T + (b - .5) * 15.) * smoothstep(.3, 5., abs(cameraPosition.y - vP.y));
        a *= mix(.8, .97, smoothstep(.05, .5, 1. - abs(v.y)));
        vec3 c = uMistC * (.7 + .5 * b) * (1. + clamp((b - b2) * 2.4, -.42, .5)) + uSunC * pow(max(dot(v, uSun), 0.), 5.) * .4 * b;
        vec2 f = airOf(v, d); c = mix(c, hazeColor(v), (1. - exp(-d * .00022)) * .85);
        gl_FragColor = vec4(c, a);${OUT}
      }` }));
  const deck = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: u, vertexShader: vs,
    fragmentShader: `precision highp float; uniform sampler2D tC; uniform float uTime, uCov; varying highp vec3 vP; ${TERRAIN_GLSL} ${SKY_GLSL}
      float dens(vec2 q) { return texture2D(tC, q / 3400. + uTime * .0003).r * .55 + texture2D(tC, q / 1150. + uTime * .0005).g * .33 + texture2D(tC, q / 310. + uTime * .0009).g * .14; }
      void main() {
        vec3 v = vP - cameraPosition; float d = length(v); v /= d; vec2 q = vP.xz;
        float n = dens(q), lo = mix(.66, .2, uCov), a = smoothstep(lo, lo + .2, n); if (a < .01) discard;
        float n2 = dens(q + uDir.xz * 48.), sh = clamp((n - n2) * 4.2, -.4, .5), top = step(0., cameraPosition.y - vP.y);
        a *= smoothstep(0., 34., abs(vP.y - groundY(q))) * smoothstep(2., 26., abs(cameraPosition.y - vP.y)) * smoothstep(4300., 1500., d) * mix(.62, .95, a);
        vec3 c = mix(mix(uCloudL, uCloudD, smoothstep(lo + .1, lo + .75, n) * .85), uCloudL * (.8 + .34 * n), top) * (1. + sh * mix(.5, 1., top)) + uSunC * pow(max(dot(v, uSun), 0.), 6.) * .55 * (1.2 - a);
        c = mix(c, hazeColor(v), 1. - exp(-d * .00022)); gl_FragColor = vec4(c + uFlash * .5, a);${OUT}
      }` }));
  deck.position.y = CLOUDS; mist.renderOrder = 3; deck.renderOrder = 4;

  /* Jirones de nube con volumen alrededor de quien vuela a la altura de la capa. */
  const n = 80, s = new THREE.InstancedBufferGeometry(), o = new Float32Array(n * 4).map(() => Math.random());
  s.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); s.setIndex([0, 1, 2, 0, 2, 3]); s.setAttribute('aO', new THREE.InstancedBufferAttribute(o, 4)); s.instanceCount = n;
  const puffs = new THREE.Mesh(s, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...u, tP: { value: tex.puff } },
    vertexShader: `attribute vec4 aO; uniform float uTime; uniform sampler2D tC; uniform float uCov; varying vec2 vU; varying float vA, vS; varying highp vec3 vP;
      void main() {
        const highp vec3 B = vec3(620., 74., 620.); highp vec3 c = vec3(cameraPosition.x, ${CLOUDS.toFixed(1)}, cameraPosition.z), p = aO.xyz * B; p.x += uTime * 2.2;
        p.xz = c.xz + mod(p.xz - c.xz + B.xz * .5, B.xz) - B.xz * .5; p.y = c.y + (aO.y - .5) * B.y;
        float w = 26. + 46. * aO.w, r = aO.w * 6.28 + uTime * .01 * (aO.x - .5), d = distance(p, cameraPosition), n = texture2D(tC, p.xz / 3400. + uTime * .0003).r * .55 + texture2D(tC, p.xz / 1150. + uTime * .0005).g * .33 + texture2D(tC, p.xz / 310. + uTime * .0009).g * .14, lo = mix(.66, .2, uCov);
        vA = smoothstep(9., 46., d) * smoothstep(300., 190., d) * smoothstep(lo - .05, lo + .3, n) * .62; vS = aO.y; vU = vec2(position.x * cos(r) - position.y * sin(r), position.x * sin(r) + position.y * cos(r)) * .5 + .5; vP = p;
        vec4 mv = viewMatrix * vec4(p, 1.); mv.xy += position.xy * w * vec2(1.25, .8); gl_Position = projectionMatrix * mv; if (vA < .01) gl_Position = vec4(2., 2., 2., 1.);
      }`,
    fragmentShader: `uniform sampler2D tP; varying vec2 vU; varying float vA, vS; varying highp vec3 vP; ${SKY_GLSL}
      void main() { vec4 p = texture2D(tP, vU); float a = p.a * vA; if (a < .01) discard; vec3 v = normalize(vP - cameraPosition); vec3 c = mix(uCloudD, uCloudL, clamp(p.g * .55 + vS * .6, 0., 1.)) + uSunC * pow(max(dot(v, uSun), 0.), 6.) * .6 * (1. - p.a * .6); gl_FragColor = vec4(c, a);${OUT} }` }));
  puffs.renderOrder = 5;
  for (const m of [mist, deck, puffs]) { m.frustumCulled = false; scene.add(m); }
  return { mist, deck, puffs, on: true, update(c) { const f = !env.inside && !env.sub && this.on; mist.visible = f; mist.position.set(c.x, env.mist, c.z); deck.visible = f && this.clouds; deck.position.set(c.x, CLOUDS, c.z); puffs.visible = deck.visible && Math.abs(c.y - CLOUDS) < 130; u.uCov.value = clamp(env.cloudy * 0.62, 0, 1); }, clouds: true };
}

/** Cielo con nubes, luna y estrellas, horizonte real y volcán humeante. */
export function createSky(scene) {
  const g = new THREE.Group();
  const dome = new THREE.Mesh(new THREE.SphereGeometry(5000, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false,
    uniforms: { tC: { value: tex.clouds }, uTime: time },
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform sampler2D tC; uniform float uTime; varying vec3 d; ${SKY_GLSL}
      void main() {
        vec3 v = normalize(d), c = skyColor(v);
        if (uSub < .5 && uNight > .01 && v.y > 0.) {
          vec3 q = v * 170., i = floor(q); float h = fract(sin(dot(i, vec3(12.99, 78.23, 37.72))) * 43758.5);
          c += vec3(.8, .9, 1.15) * step(.9955, h) * smoothstep(.5, .12, length(fract(q) - .5)) * (.6 + .4 * sin(uTime * 2.3 + h * 900.)) * uNight * smoothstep(0., .22, v.y);
          float m = dot(v, uMoon); vec3 e = normalize(cross(uMoon, vec3(0., 1., .1)));
          c += uNight * (vec3(1.25, 1.3, 1.4) * smoothstep(.9988, .9991, m) * (.72 + .28 * sin(dot(v, e) * 260.) * sin(v.y * 190.)) + vec3(.1, .14, .24) * pow(max(m, 0.), 70.));
        }
        if (uSub < .5 && v.y > .02) {
          vec3 k = texture2D(tC, v.xz / (v.y + .22) * .13 + vec2(uTime * .0012, 0.)).rgb;
          float a = clamp(k.r * (.5 + uCloud * .8) + max(uCloud - .65, 0.) * 1.7, 0., 1.) * smoothstep(.02, .22, v.y) * .75;
          c = mix(c, mix(uCloudD, uCloudL + uSunC * .55 * pow(max(dot(v, uSun), 0.), 4.), k.g), a) + uFlash * .7 * k.g;
        }
        c += (1. - uSub) * uSunC * 9. * smoothstep(.9993, .9997, dot(v, uSun));
        gl_FragColor = vec4(c, 1.);${OUT}
      }`,
  }));
  dome.renderOrder = -10; g.add(dome);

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
        vec4 mv = viewMatrix * vec4(o, 1.); mv.xy += position.xy * w * (aI < 0. ? vec2(1., .55) : vec2(1.)); gl_Position = projectionMatrix * mv; 
      }`,
    fragmentShader: `uniform sampler2D tP; uniform float uTime; varying vec2 vU; varying float vT; ${SKY_GLSL}
      void main() {
        vec4 p = texture2D(tP, vU);
        if (vT < 0.) { gl_FragColor = vec4(vec3(3.2, .7, .12) * p.a * (.55 + .25 * sin(uTime * 2.3) + .5 * uNight), 0.); }
        else { float a = p.a * min(1., vT * 9.) * pow(1. - vT, 1.2) * .82; vec3 c = p.rgb * mix(vec3(.3, .27, .27), vec3(.85, .8, .78), vT) * (uAmb + uLit * .45) + vec3(1.6, .35, .06) * smoothstep(.14, 0., vT); gl_FragColor = vec4(c * a, a); }${OUT}
      }`,
  }));
  smoke.renderOrder = 2;
  const back = new THREE.Group(); back.add(g, smoke);
  back.traverse((o) => { o.frustumCulled = false; o.layers.enable(1); });
  scene.add(back);

  const sheet = sheets(scene);

  /* Sol (o luna) con sombras que siguen al jugador. */
  const sun = new THREE.DirectionalLight(0xffffff, 4), hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 2);
  sun.castShadow = true; sun.shadow.mapSize.set(1536, 1536);
  Object.assign(sun.shadow.camera, { left: -38, right: 38, top: 38, bottom: -38, near: 1, far: 230 });
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.12; sun.shadow.intensity = 0.92;
  sun.layers.enable(1); hemi.layers.enable(1);
  scene.add(sun, sun.target, hemi);
  scene.fog = new THREE.Fog(0xffffff, 58, 134);
  const q = new THREE.Quaternion(), qi = new THREE.Quaternion(), v = new THREE.Vector3(), dir = new THREE.Vector3(), F = new THREE.Vector3(0, 0, 1);
  let t = 0;
  return {
    group: back, sun, shadows: true, sheet,
    update(dt, camera, focus, yaw) {
      back.visible = !env.inside; sheet.update(camera.position);
      g.position.set(camera.position.x, camera.position.y - 60, camera.position.z);
      if ((t -= dt) < 0 || dir.dot(SKY.uDir.value) < 0.998) { t = 1.5; dir.copy(SKY.uDir.value); q.setFromUnitVectors(F, dir); qi.copy(q).invert(); }
      sun.color.copy(env.light); sun.intensity = env.power; hemi.color.copy(env.up); hemi.groundColor.copy(env.low); hemi.intensity = env.fill;
      sun.castShadow = this.shadows && !env.inside && env.power > 0.25;
      scene.fog.near = env.near; scene.fog.far = env.far;
      // El encuadre de la sombra salta de píxel en píxel para que no tiemble.
      const px = 76 / sun.shadow.mapSize.x;
      v.set(focus.x + Math.sin(yaw) * 16, focus.y, focus.z + Math.cos(yaw) * 16).applyQuaternion(qi);
      v.x = Math.round(v.x / px) * px; v.y = Math.round(v.y / px) * px;
      v.applyQuaternion(q);
      sun.target.position.copy(v); sun.position.copy(v).addScaledVector(dir, 120);
    },
  };
}
