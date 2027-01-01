import * as THREE from 'three';
import { clamp, damp, lerp, smooth } from './math.js';

/* Hora del día y clima. Todo lo que se dibuja lee de aquí su luz y su niebla. */
const C = (r, g, b) => new THREE.Color().setRGB(r, g, b);

/** Paleta según la altura del sol. `li` = fuerza de la luz directa; `hi` = luz del cielo. */
const KEYS = [
  { e: -0.24, zen: C(0.007, 0.013, 0.036), haze: C(0.028, 0.045, 0.085), hazeS: C(0.05, 0.075, 0.13), light: C(0.5, 0.66, 1), li: 1.5, up: C(0.21, 0.32, 0.6), low: C(0.07, 0.09, 0.12), hi: 1.75, glow: C(0, 0, 0), lo3: [0.86, 0.95, 1.2], hi3: [0.93, 1, 1.12] },
  { e: -0.06, zen: C(0.03, 0.045, 0.12), haze: C(0.13, 0.12, 0.2), hazeS: C(0.5, 0.2, 0.13), light: C(0.7, 0.6, 0.8), li: 0, up: C(0.32, 0.34, 0.55), low: C(0.14, 0.12, 0.12), hi: 2.5, glow: C(0.3, 0.1, 0.04), lo3: [0.92, 0.94, 1.14], hi3: [1.06, 0.98, 0.98] },
  { e: 0.09, zen: C(0.11, 0.17, 0.38), haze: C(0.44, 0.38, 0.42), hazeS: C(1.15, 0.5, 0.2), light: C(1, 0.6, 0.32), li: 3, up: C(0.55, 0.56, 0.75), low: C(0.3, 0.24, 0.18), hi: 1.8, glow: C(1, 0.55, 0.24), lo3: [0.94, 0.94, 1.1], hi3: [1.14, 0.99, 0.82] },
  { e: 0.46, zen: C(0.12, 0.29, 0.63), haze: C(0.47, 0.58, 0.67), hazeS: C(0.98, 0.7, 0.42), light: C(1, 0.71, 0.36), li: 4.5, up: C(0.4, 0.58, 0.88), low: C(0.15, 0.12, 0.04), hi: 2, glow: C(1, 0.72, 0.4), lo3: [0.94, 0.97, 1.09], hi3: [1.1, 1, 0.84] },
  { e: 0.8, zen: C(0.075, 0.24, 0.66), haze: C(0.5, 0.67, 0.83), hazeS: C(0.84, 0.86, 0.84), light: C(1, 0.9, 0.74), li: 4.7, up: C(0.44, 0.64, 0.95), low: C(0.17, 0.16, 0.07), hi: 2.15, glow: C(1, 0.9, 0.7), lo3: [0.97, 1, 1.05], hi3: [1.05, 1.01, 0.93] },
];
export const WEATHER = {
  clear: { name: 'Despejado', cloud: 0.4, grey: 0, mist: 0.35, rain: 0 },
  cloudy: { name: 'Nublado', cloud: 0.85, grey: 0.5, mist: 0.5, rain: 0 },
  mist: { name: 'Niebla', cloud: 0.6, grey: 0.3, mist: 2.6, rain: 0 },
  rain: { name: 'Lluvia', cloud: 1, grey: 0.72, mist: 1.1, rain: 0.65 },
  storm: { name: 'Tormenta', cloud: 1.1, grey: 0.92, mist: 1.3, rain: 1 },
};
const RISE = new THREE.Vector3(-0.62, 0, -0.78), NOON = new THREE.Vector3(0.16, 0.86, -0.48), MOONRISE = new THREE.Vector3(0.75, 0, -0.65);

/** Uniformes compartidos por todos los materiales (se añaden solos). */
export const SKY = {
  uSun: { value: new THREE.Vector3(0.62, 0.46, 0.78).normalize() }, uMoon: { value: new THREE.Vector3(0, 1, 0) }, uDir: { value: new THREE.Vector3(0, 1, 0) },
  uZen: { value: C(0, 0, 0) }, uHaze: { value: C(0, 0, 0) }, uHazeS: { value: C(0, 0, 0) }, uSunC: { value: C(0, 0, 0) }, uLit: { value: C(0, 0, 0) }, uAmb: { value: C(0, 0, 0) },
  uCloudL: { value: C(0, 0, 0) }, uCloudD: { value: C(0, 0, 0) },
  uMistL: { value: -18 }, uMistK: { value: 0.03 }, uAirK: { value: 1 }, uMistC: { value: C(0, 0, 0) }, uNight: { value: 0 }, uCloud: { value: 0.4 }, uMist: { value: 0.3 }, uMistY: { value: -0.9 }, uWet: { value: 0 }, uFlash: { value: 0 }, uSub: { value: 0 }, uSubC: { value: C(0.05, 0.34, 0.36) }, uSubK: { value: 0.055 },
};
export const SUN = SKY.uSun.value;
THREE.Material.prototype.onBeforeCompile = function (s) { Object.assign(s.uniforms, SKY); };

export const SKY_GLSL = /* glsl */ `
  uniform vec3 uSun, uMoon, uDir, uZen, uHaze, uHazeS, uSunC, uLit, uAmb, uCloudL, uCloudD; uniform float uNight, uCloud, uMist, uMistY, uWet, uFlash, uSub, uSubK; uniform vec3 uSubC;
  /* Color del agua mirando desde dentro: más clara hacia arriba. */
  vec3 subColor(vec3 w) { float u = clamp(w.y * .5 + .5, 0., 1.); return uSubC * mix(.16, 1., u * u) * (uAmb * .8 + uLit * max(uDir.y, .12) * .8); }
  vec3 hazeColor(vec3 d) { return mix(uHaze, uHazeS, pow(max(dot(normalize(vec3(d.x, d.y * .5, d.z)), normalize(vec3(uSun.x, max(uSun.y, 0.) * .5, uSun.z))), 0.), 5.) * .85) + uFlash * .5; }
  vec3 skyColor(vec3 d) {
    if (uSub > .5) return subColor(d);
    float h = max(d.y, 0.), s = max(dot(d, uSun), 0.);
    return mix(hazeColor(d), uZen, 1. - exp(-h * 3.4)) + uSunC * (pow(s, 24.) * .35 + pow(s, 220.) * 1.1);
  }
  uniform float uMistL, uMistK, uAirK; uniform vec3 uMistC;
  float airLayer(float y, float L, float h) { return y < L ? y - L : h * (1. - exp(-(y - L) / h)); }
  /* Aire: bruma fina pegada al suelo, transparente en lo alto, y mar de bruma espeso por debajo de su nivel.
     Devuelve (cuánto tapa, qué parte es mar de bruma). w = dirección de la mirada; d = distancia. */
  vec2 airOf(vec3 w, float d) {
    if (uSub > .5) return vec2(1. - exp(-d * uSubK), 0.);
    float y0 = cameraPosition.y, dy = w.y * d, a, m, n = d * .00013;
    if (abs(dy) < .6) { a = (y0 < 0. ? 1. : exp(-y0 / 38.)) * d; m = (y0 < uMistL ? 1. : exp(-(y0 - uMistL) / 3.5)) * d; }
    else { float y1 = y0 + dy, k = 1. / abs(w.y); a = abs(airLayer(y1, 0., 38.) - airLayer(y0, 0., 38.)) * k; m = abs(airLayer(y1, uMistL, 3.5) - airLayer(y0, uMistL, 3.5)) * k; }
    a = a * .0062 * uAirK + n; m *= uMistK; return vec2(1. - exp(-a - m), m / (a + m + 1e-5));
  }
  vec3 airColor(vec3 w, vec2 f) { if (uSub > .5) return subColor(w); return mix(hazeColor(w), uMistC, f.y); }`;

export const env = {
  hour: 9, speed: 1, weather: 'clear', next: 90, auto: true,
  light: new THREE.Color(), power: 0, up: new THREE.Color(), low: new THREE.Color(), fill: 0,
  rain: 0, rays: 1, lo: new THREE.Vector3(1, 1, 1), hi: new THREE.Vector3(1, 1, 1), night: 0, bolt: false,
  far: 1e6, near: 9e5, inside: null, sub: false, rainKind: 'rain', air: 1, mist: -18, cloudy: 0.4,
};
const now = { ...WEATHER.clear }, a = new THREE.Color(), grey = new THREE.Color();
let bolt = 6;

/** Elige el siguiente clima; la niebla es cosa de madrugada. */
function pick() {
  const r = Math.random(), dawn = env.hour > 4.5 && env.hour < 9;
  env.weather = env.weather === 'storm' || env.weather === 'rain' ? (r < 0.55 ? 'clear' : r < 0.8 ? 'cloudy' : 'mist') : r < 0.4 ? 'clear' : r < 0.58 ? 'cloudy' : r < (dawn ? 0.86 : 0.68) ? 'mist' : r < 0.9 ? 'rain' : 'storm';
  env.next = 80 + Math.random() * 90;
}
export function setSky(hour, weather, snap) {
  if (Number.isFinite(hour)) env.hour = ((hour % 24) + 24) % 24;
  if (WEATHER[weather]) { env.weather = weather; env.next = 120; }
  if (snap) Object.assign(now, WEATHER[env.weather]);
  updateEnv(0);
}
export const clock = () => `${String(Math.floor(env.hour)).padStart(2, '0')}:${String(Math.floor((env.hour % 1) * 60)).padStart(2, '0')}`;

export function updateEnv(dt) {
  // Un día entero dura 16 minutos: 11 de luz y 5 de noche.
  const day = env.hour > 5.5 && env.hour < 18.7;
  env.hour = (env.hour + (dt * env.speed * (day ? 13.2 / 660 : 10.8 / 300))) % 24;
  if (env.auto && (env.next -= dt) < 0) pick();
  const w = WEATHER[env.weather], k = 1 - Math.exp(-dt / 5);
  for (const n of ['cloud', 'grey', 'mist', 'rain']) now[n] = lerp(now[n], w[n], k);

  const th = ((env.hour - 6) / 12) * Math.PI, U = SKY;
  SUN.copy(RISE).multiplyScalar(Math.cos(th)).addScaledVector(NOON, Math.sin(th)).normalize();
  const tn = (((env.hour + 6) % 24) / 12) * Math.PI;
  U.uMoon.value.copy(MOONRISE).multiplyScalar(Math.cos(tn)).addScaledVector(NOON, Math.max(0.12, Math.sin(tn))).normalize();
  const e = SUN.y;
  let i = 0; while (i < KEYS.length - 2 && e > KEYS[i + 1].e) i++;
  const A = KEYS[i], B = KEYS[i + 1], t = clamp((e - A.e) / (B.e - A.e), 0, 1), g = now.grey, mix = (n, out) => out.copy(A[n]).lerp(B[n], t);
  env.night = 1 - smooth(-0.2, 0.02, e);
  const dir = U.uDir.value.copy(e > -0.06 ? SUN : U.uMoon.value); dir.y = Math.max(dir.y, 0.24); dir.normalize();

  if (env.bolt) env.bolt = false;
  if (env.weather === 'storm' && now.rain > 0.7 && (bolt -= dt) < 0) { bolt = 4 + Math.random() * 11; U.uFlash.value = 1; env.bolt = true; }
  U.uFlash.value = Math.max(0, U.uFlash.value - dt * 3.2);
  const fl = U.uFlash.value;

  /* Con mal tiempo la luz se apaga y el color se va al gris. */
  mix('haze', U.uHaze.value); mix('zen', U.uZen.value); mix('hazeS', U.uHazeS.value); mix('glow', U.uSunC.value);
  const l = U.uHaze.value.r * 0.3 + U.uHaze.value.g * 0.55 + U.uHaze.value.b * 0.15;
  grey.setRGB(l * 0.86, l * 0.92, l);
  U.uHaze.value.lerp(grey, g * 0.85); U.uHazeS.value.lerp(grey, g); U.uZen.value.lerp(a.copy(grey).multiplyScalar(0.62), g * 0.9);
  U.uSunC.value.multiplyScalar(1 - g);
  env.power = lerp(A.li, B.li, t) * (1 - 0.8 * g); mix('light', env.light);
  env.fill = lerp(A.hi, B.hi, t) * (1 - 0.18 * g) + fl * 5; mix('up', env.up); mix('low', env.low);
  a.setRGB(0.62, 0.68, 0.76).multiplyScalar(Math.max(env.up.r, env.up.b) * 1.05); env.up.lerp(a, g * 0.6);
  U.uLit.value.copy(env.light).multiplyScalar(env.power / 3); U.uAmb.value.copy(env.up).multiplyScalar(env.fill * 0.36);
  const b = clamp(l / 0.58, 0.05, 1.05);
  U.uCloudL.value.copy(env.light).lerp(a.setRGB(1, 1, 1), 0.55).multiplyScalar(lerp(1.08, 0.5, g) * b); U.uCloudD.value.setRGB(0.44, 0.5, 0.61).multiplyScalar(lerp(1, 0.42, g) * b);
  U.uNight.value = env.night * (1 - 0.9 * g); U.uCloud.value = now.cloud; U.uMist.value = now.mist * (1 + 0.9 * (1 - smooth(0.05, 0.42, Math.abs(e))));
  env.rain = now.rain; U.uWet.value = clamp(U.uWet.value + (now.rain > 0.25 ? dt / 14 : -dt / 40), 0, 1);
  env.rays = clamp(smooth(-0.02, 0.12, e) * (1 - g * 1.2), 0, 1);
  env.lo.set(...A.lo3.map((v, n) => lerp(v, B.lo3[n], t))); env.hi.set(...A.hi3.map((v, n) => lerp(v, B.hi3[n], t)));
  env.near = 9e5; env.far = 1e6;
  /* El mar de bruma sube de noche y con tormenta. */
  const lv = lerp(-18, 3.2, clamp(env.night * 0.95 + now.rain * 0.8 + (now.mist > 1.5 ? 0.55 : 0), 0, 1)); env.mist = dt ? damp(env.mist, lv, 0.12, dt) : lv;
  U.uMistL.value = env.mist; U.uMistK.value = 0.034; U.uAirK.value = env.air * (0.15 + now.mist * 0.62 + 0.3 * Math.max(0, now.mist - 1) ** 2) * (1 + 0.55 * (1 - smooth(0.05, 0.42, Math.abs(e)))); env.cloudy = now.cloud;
  U.uMistC.value.setRGB(0.8, 0.86, 0.95).multiply(U.uAmb.value).multiplyScalar(0.74).add(a.copy(U.uLit.value).multiplyScalar(0.36 * clamp(U.uDir.value.y + 0.35, 0, 1))).lerp(U.uHaze.value, 0.25);
  if (env.inside) { // dentro de una cueva: ni sol ni cielo, solo el color de la gruta
    const c = env.inside;
    U.uHaze.value.copy(c.haze); U.uHazeS.value.copy(c.haze); U.uZen.value.copy(c.haze); U.uSunC.value.setRGB(0, 0, 0);
    env.power = 0; env.fill = c.fill; env.up.copy(c.up); env.low.copy(c.low); U.uLit.value.setRGB(0, 0, 0); U.uAmb.value.copy(c.up).multiplyScalar(c.fill * 0.36);
    U.uMist.value = 0; U.uAirK.value = 0; U.uMistK.value = 0; U.uFlash.value = 0; U.uWet.value = 0.55; env.rain = 0; env.rays = 0; env.near = 6; env.far = 62; env.lo.set(0.96, 0.98, 1.06); env.hi.set(1.06, 1, 0.94);
  }
}
updateEnv(0);

/** Lo que cae del cielo según la zona: velocidad, tamaño, viento y color. */
const FALL = { rain: [24, 0, 3, [1, 1, 1]], snow: [2.6, 1, 2.2, [1.5, 1.55, 1.65]], ash: [1.7, 1, 1.2, [0.32, 0.3, 0.3]], sand: [3, 1, 26, [1.5, 1.05, 0.6]] };
/** Lluvia, nieve, ceniza o arena en una caja que acompaña a la cámara, todo en la tarjeta gráfica. */
export function createRain(scene) {
  const N = 900, g = new THREE.InstancedBufferGeometry(), o = new Float32Array(N * 4);
  for (let i = 0; i < o.length; i++) o[i] = Math.random();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 0, 1, 0], 3));
  g.setAttribute('aO', new THREE.InstancedBufferAttribute(o, 4));
  const u = { uT: { value: 0 }, uAt: { value: new THREE.Vector3() }, uA: { value: 0 }, uK: { value: new THREE.Vector3(24, 0, 3) }, uC: { value: new THREE.Color(1, 1, 1) } };
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: u,
    vertexShader: `attribute vec4 aO; uniform float uT; uniform vec3 uK; uniform highp vec3 uAt; varying float vA; varying vec2 vQ;
      void main() {
        const highp vec3 B = vec3(34., 20., 34.);
        highp vec3 p = aO.xyz * B; p.y -= uT * uK.x * (.85 + aO.w * .3); p.x += uT * uK.z; vQ = vec2(position.x, position.y * 2. - 1.) * uK.y;
        p += vec3(sin(uT * 1.3 + aO.w * 40.), 0., cos(uT * 1.1 + aO.x * 40.)) * .7 * uK.y;
        p = uAt + mod(p - uAt + B * .5, B) - B * .5;
        vec3 d = normalize(vec3(-.13, 1., 0.)), v = normalize(p - cameraPosition), s = normalize(cross(d, v));
        if (uK.y > .5) { vec3 t = cross(v, s); p += (s * position.x + t * (position.y * 2. - 1.)) * (.035 + .03 * aO.w); } else p += s * position.x * .011 + d * position.y * (.75 + aO.w * .5);
        vA = smoothstep(17., 6., distance(p, cameraPosition)) * smoothstep(.5, 2.5, distance(p, cameraPosition));
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
      }`,
    fragmentShader: `uniform float uA; uniform vec3 uHaze, uC; uniform vec3 uK; varying float vA; varying vec2 vQ; void main() { gl_FragColor = vec4((uHaze * 1.5 + .06) * uC, vA * uA * mix(.5, .9, uK.y) * (1. - smoothstep(.2, 1., length(vQ))));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  }));
  m.frustumCulled = false; m.renderOrder = 6; scene.add(m);

  /* Luciérnagas: solo de noche y sin lluvia. */
  const F = 60, fp = new Float32Array(F * 4).map(() => Math.random()), fg = new THREE.BufferGeometry();
  fg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(F * 3), 3)); fg.setAttribute('aO', new THREE.BufferAttribute(fp, 4));
  const fu = { uT: u.uT, uAt: u.uAt, uA: { value: 0 }, uS: { value: 600 } };
  const f = new THREE.Points(fg, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: fu,
    vertexShader: `attribute vec4 aO; uniform float uT, uS; uniform highp vec3 uAt; varying float vA;
      void main() {
        const highp vec3 B = vec3(46., 5., 46.);
        highp vec3 p = aO.xyz * B + vec3(sin(uT * .5 + aO.w * 40.), sin(uT * .8 + aO.x * 30.) * .4, cos(uT * .4 + aO.y * 50.)) * 1.6;
        p = uAt + mod(p - uAt + B * .5, B) - B * .5;
        vA = pow(.5 + .5 * sin(uT * (1.2 + aO.w) + aO.z * 40.), 3.);
        vec4 q = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * q; gl_PointSize = min(uS * .16 / max(-q.z, 1.), 26.);
      }`,
    fragmentShader: 'uniform float uA; varying float vA; void main() { float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vec3(2.2, 2.6, .5) * pow(max(1. - d, 0.), 2.), vA * uA); }',
  }));
  f.frustumCulled = false; f.renderOrder = 6; scene.add(f);
  return {
    update(dt, camera, scale) {
      u.uT.value = (u.uT.value + dt) % 1000; u.uAt.value.copy(camera.position);
      const f3 = FALL[env.rainKind] || FALL.rain; u.uK.value.set(f3[0], f3[1], f3[2]); u.uC.value.setRGB(...f3[3]);
      u.uA.value = env.rain; m.visible = env.rain > 0.03 && !env.roof; g.instanceCount = Math.ceil(N * clamp(env.rain, 0, 1));
      fu.uA.value = env.night * (1 - clamp(env.rain * 3, 0, 1)); f.visible = fu.uA.value > 0.03 && !env.roof; fu.uS.value = scale;
    },
  };
}
/** Entrar o salir del agua con la cámara: cambia el color y lo lejos que se ve. */
export function dive(on, kind) { env.sub = on; SKY.uSub.value = on ? 1 : 0; if (!on) return; const [c, k] = { mar: [[0.045, 0.33, 0.37], 0.05], pantano: [[0.1, 0.13, 0.05], 0.15], selva: [[0.09, 0.2, 0.11], 0.11] }[kind] || [[0.06, 0.27, 0.24], 0.085]; SKY.uSubC.value.setRGB(...c); SKY.uSubK.value = k; }
