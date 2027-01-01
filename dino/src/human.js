import * as THREE from 'three';
import { clamp, smooth } from './math.js';
import { SKY } from './env.js';
import { createCape } from './cape.js';
import { bytes } from './bytes.js';
import { body, openBody, part, shape } from './cuerpo.js';
import { build } from './persona.js';
import { PAINTS, cleanLook, defaultLook } from './aspecto.js';
import { TILE } from './sastre.js';
import { createFace } from './rostro.js';
import bin from '../models/body.bin?url';
import skinM from '../textures/skin_m.webp?url';
import skinF from '../textures/skin_f.webp?url';
import maskM from '../textures/skin_mk.webp?url';
import maskF from '../textures/skin_fk.webp?url';
import browT from '../textures/brows.webp?url';
import strandT from '../textures/strands.webp?url';
import clothT from '../textures/cloth.webp?url';
import clothN from '../textures/cloth_n.webp?url';
const sheets = import.meta.glob('../textures/c_*.webp', { query: '?url', import: 'default', eager: true });

export * from './aspecto.js';

/* Personas del juego. Las medidas y la costura se calculan en persona.js (en un hilo aparte cuando se puede); aquí se
   guardan los aspectos posibles, los materiales y el montaje con su esqueleto. */
const T = {}, cache = {}; let worker = null, seq = 0, rest0 = null; const wait = new Map();

/** Una lámina alta con varias texturas una debajo de otra, como capas que se repiten sin costura. */
async function stack(uri, n) { const im = await new THREE.ImageLoader().loadAsync(uri), s = im.width, c = document.createElement('canvas'); c.width = s; c.height = s * n; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0); const t = new THREE.DataArrayTexture(new Uint8Array(x.getImageData(0, 0, s, s * n).data.buffer), s, s, n); t.format = THREE.RGBAFormat; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; }
export async function loadBody() {
  const buf = await bytes(bin); openBody(buf); try { worker = new Worker(new URL('./persona.worker.js', import.meta.url), { type: 'module' }); worker.onmessage = (e) => { const { id, r, error } = e.data, w = wait.get(id); wait.delete(id); if (error) console.warn('Persona:', error); if (w) (r ? w.done(r) : w.fail()); }; worker.onerror = () => { worker = null; const l = [...wait.values()]; wait.clear(); for (const w of l) w.fail(); }; worker.postMessage({ bin: buf }); } catch { worker = null; }
  const l = new THREE.TextureLoader(), one = async (k, uri, srgb) => { const t = await l.loadAsync(uri); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 4; T[k] = t; };
  await Promise.all([one('skinM', skinM, false), one('skinF', skinF, false), one('maskM', maskM, false), one('maskF', maskF, false), one('brow', browT, false), one('strand', strandT, false), stack(clothT, 8).then((t) => { T.cloth = t; }), stack(clothN, 8).then((t) => { T.clothN = t; }), ...Object.entries(sheets).map(([f, uri]) => one(f.match(/(c_\w+)\.webp/)[1], uri, true))]); finas(T.strand);
}
/** Calcula una persona: en el hilo aparte si lo hay, o aquí mismo. */
function make(L, q, cloth, now, done) { if (now || !worker) { done(build(L, q, cloth)); return 0; } const id = ++seq; wait.set(id, { done, fail: () => done(build(L, q, cloth)) }); worker.postMessage({ id, L, q, cloth }); return id; }

/* ---------- Materiales ---------- */
/** Dónde crece la barba, medido desde la boca: deja libres labios, pómulos y cuello. */
/** Versiones reducidas de los mechones que conservan, fila a fila, cuánto pelo hay: con las normales las puntas finas se borran de lejos y quedan escamas. */
function finas(t) {
  const im = t.image, W = im.naturalWidth || im.width, H = im.naturalHeight || im.height, c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }); c.width = W; c.height = H; g.drawImage(im, 0, 0); const d = g.getImageData(0, 0, W, H).data, out = [im]; let w = W, h = H, a = new Float32Array(W * H * 3), cov = new Float32Array(H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x, q = d[i * 4 + 1] / 255; a[i * 3] = d[i * 4] * q; a[i * 3 + 1] = q; a[i * 3 + 2] = d[i * 4 + 2] * q; if (q > 0.36) cov[y * 4 + ((x * 4 / W) | 0)] += 4 / W; }
  while (w > 4 && h > 1) {
    const nw = w >> 1, nh = h >> 1, fx = w / nw, fy = h / nh, b = new Float32Array(nw * nh * 3), cv = new Float32Array(nh * 4), q = new ImageData(nw, nh), e = q.data, S = nw / 4; for (let y = 0; y < nh; y++) { const y0 = y * fy, y1 = Math.min(h - 1, y0 + fy - 1); for (let s = 0; s < 4; s++) cv[y * 4 + s] = (cov[y0 * 4 + s] + cov[y1 * 4 + s]) / 2; for (let x = 0; x < nw; x++) { const x0 = x * fx, x1 = x0 + fx - 1, o = (y * nw + x) * 3; for (let j = 0; j < 3; j++) b[o + j] = (a[(y0 * w + x0) * 3 + j] + a[(y0 * w + x1) * 3 + j] + a[(y1 * w + x0) * 3 + j] + a[(y1 * w + x1) * 3 + j]) / 4; } for (let s = 0; s < 4; s++) { const v = []; for (let x = 0; x < S; x++) v.push(b[(y * nw + s * S + x) * 3 + 1]); v.sort((m, n) => n - m); const n = cv[y * 4 + s] * S, i = Math.min(S - 1, n | 0), cut = Math.max(0.03, i ? (v[i - 1] + v[i]) / 2 : v[0] / Math.max(0.35, Math.min(1, n))), k = Math.min(6, 0.36 / cut); for (let x = 0; x < S; x++) { const o = y * nw + s * S + x, m = b[o * 3 + 1]; e[o * 4] = m > 0.004 ? b[o * 3] / m : 128; e[o * 4 + 1] = Math.min(255, m * k * 255); e[o * 4 + 2] = m > 0.004 ? b[o * 3 + 2] / m : 128; e[o * 4 + 3] = 255; } } }
    out.push(q); a = b; cov = cv; w = nw; h = nh;
  }
  while (w > 1 || h > 1) { w = Math.max(1, w >> 1); h = Math.max(1, h >> 1); const q = new ImageData(w, h); q.data.fill(150); out.push(q); } t.mipmaps = out; t.generateMipmaps = false; t.needsUpdate = true;
}
const BEARD = `float beard(vec3 p) { float ax = abs(p.x), k = smoothstep(.82, 1.2, length(p.xy / vec2(.0275, .0088))); k = max(k, step(p.z, -.03)); /* del bigote baja a la comisura y sube en curva hasta la patilla */ k *= 1. - smoothstep(mix(-.003, -.013, smoothstep(.024, .04, ax)), .006, p.y - (mix(.0185, .0085, smoothstep(.02, .034, ax)) + .046 * smoothstep(.034, .07, ax))); /* por abajo sigue la mandíbula: sube hacia la oreja */ return k * smoothstep(-.013, .011, p.y + .062 - .62 * max(0., -.026 - p.z)) * smoothstep(-.112, -.098, p.z); }\n`;
const lin = (hex) => new THREE.Color(hex), RIM = '(uAmb.g + uLit.r) * .4';
function skinMat() {
  const u = { tD: { value: null }, tK: { value: null }, uSkin: { value: new THREE.Color() }, uCloth: { value: new THREE.Color() }, uHair: { value: new THREE.Color() }, uPaint: { value: new THREE.Color() }, uK2: { value: new THREE.Vector4() }, uEye: { value: new THREE.Vector3() }, uMouth: { value: new THREE.Vector3() }, uLim: { value: new THREE.Vector4() } }, m = new THREE.MeshStandardMaterial({ roughness: 0.56 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, SKY, u);
    s.vertexShader = 'attribute float aS; varying float vS; varying vec2 vU; varying vec3 vO;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vU = uv; vO = position; vS = aS;');
    s.fragmentShader = `uniform sampler2D tD, tK; uniform vec3 uSkin, uCloth, uHair, uPaint, uEye, uMouth; uniform vec4 uK2, uLim; varying float vS; varying vec2 vU; varying vec3 vO; float cl, skG;\n` + BEARD + s.fragmentShader
      .replace('#include <color_fragment>', `
        vec3 det = texture2D(tD, vU).rgb * 2., k = texture2D(tK, vU).rgb; cl = smoothstep(.3, .6, k.b); skG = det.g;
        vec3 sk = uSkin * det * .9;
        vec3 e = vO - uEye; float ax = abs(vO.x), hd = step(uEye.y - .16, vO.y), p = 0.;
        { /* sangre bajo la piel: mejillas, nariz, orejas y labios */
          vec3 c = vec3(ax - .046, e.y + .036, e.z + .012); float blush = exp(-dot(c, c) * 900.) + .7 * exp(-(dot(vec3(vO.x, e.y + .034, 0.), vec3(vO.x, e.y + .034, 0.))) * 5200.) * step(0., e.z + .01) + .6 * smoothstep(.066, .078, ax) * hd;
          sk *= mix(vec3(1.), vec3(1.13, .87, .84), clamp(blush, 0., 1.) * .75);
          vec2 l = (vO.xy - uMouth.xy) / vec2(.0265, .0105); float lip = (1. - smoothstep(.6, 1.15, dot(l, l))) * step(uMouth.z - .035, vO.z); sk = mix(sk, sk * vec3(1.02, .7, .68), lip * (.55 + uK2.w * .45)); }
        /* Pintura corporal: rayas y dibujos según el lugar del cuerpo. */
        if (uK2.z > .5) {
          float face = hd * step(.0, e.z + .06);
          float w = face * smoothstep(.006, .003, abs(abs(e.y + .032 + ax * .12) - .011)) * step(.022, ax) * step(ax, .064);
          if (uK2.z < 1.5) p = max(w, face * smoothstep(.004, .002, ax) * step(e.y, -.06) * step(-.12, e.y));
          else {
            float tri = face * (step(ax * 1.6, e.y - .02) * step(e.y, .07) * step(.5, fract(e.y * 60.)) + smoothstep(.0035, .0015, abs(e.y + .045 - ax * .4)) * step(.02, ax));
            float arm = step(uLim.x, ax), band = step(.62, sin(vO.y * 95. + sin(ax * 60.) * 1.4)) + step(.86, sin(vO.y * 48. + 1.) * sin(ax * 70.));
            float body = (1. - hd) * (1. - arm) * step(.72, sin(vO.y * 42. + sin(ax * 26.) * 2.6)) * step(.03, ax);
            if (uK2.z < 2.5) p = tri; else if (uK2.z < 3.5) p = arm * band; else p = max(tri, max(arm * band, body));
          }
        }
        sk = mix(sk, uPaint * (.6 + .4 * det.g), clamp(p, 0., 1.) * .82);
        sk = mix(sk, uHair * (.35 + .5 * det.g) * .8, k.r * uK2.x + (uK2.y > 0. ? k.g * uK2.y * (1. - k.r) * beard(vO - uMouth) : 0.));
        sk *= 1. - .45 * uK2.x * smoothstep(.02, .5, k.r); diffuseColor.rgb = mix(sk, uCloth * det, cl) * mix(vec3(.42, .3, .27), vec3(1.), vS);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor + (1. - skG) * .35, .92, cl);')
      .replace('#include <normal_fragment_maps>', `{ vec3 P1 = dFdx(-vViewPosition), P2 = dFdy(-vViewPosition), R1 = cross(P2, normal), R2 = cross(normal, P1); float dt2 = dot(P1, R1); vec2 dh = vec2(dFdx(skG), dFdy(skG)) * .0011; dh = clamp(dh, -length(P1) * .8, length(P1) * .8); normal = normalize(abs(dt2) * normal - sign(dt2) * (dh.x * R1 + dh.y * R2)); }`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        #if NUM_DIR_LIGHTS > 0
        { /* la luz se cuela un poco en la zona de sombra, rojiza */ float nl = dot(normal, directionalLights[0].direction), wr = smoothstep(-.42, .25, nl) * (1. - smoothstep(-.02, .5, nl)); float lit = clamp(max(reflectedLight.directDiffuse.r, 0.) * 6. + .35, 0., 1.); reflectedLight.directDiffuse += diffuseColor.rgb * directionalLights[0].color * vec3(.055, .018, .011) * wr * (1. - cl) * lit * vS; }
        #endif`)
      .replace('#include <emissivemap_fragment>', `{ float rim = pow(1. - max(dot(normalize(vViewPosition), normal), 0.), 3.); totalEmissiveRadiance += diffuseColor.rgb * vec3(.3, .17, .12) * rim * (1. - cl) * ${RIM} * vS; }${LUNA}`);
  };
  m.customProgramCacheKey = () => 'skin-human4'; m.u = u; return m;
}
/** Ojos y, en la misma pieza, dientes y lengua (llevan uv.y = 2). */
const eyeMat = () => {
  const u = { uIris: { value: new THREE.Color() }, uGaze: { value: new THREE.Vector2() }, uMouth: { value: new THREE.Vector3() } }, m = new THREE.MeshStandardMaterial({ roughness: 0.1 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, SKY, u); s.vertexShader = 'varying vec2 vU; varying vec3 vO;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vU = uv; vO = position;');
    s.fragmentShader = 'uniform vec3 uIris, uMouth; uniform vec2 uGaze; varying vec2 vU; varying vec3 vO; float inM = 1.;\n' + s.fragmentShader.replace('#include <color_fragment>', `
      if (vU.y > 1.5) { vec3 o = vO - uMouth; float ax = abs(o.x); inM = smoothstep(-.03, -.0085, o.z) * (1. - .75 * smoothstep(.01, .022, ax)); if (vU.x < .75) { float w = ax < .0082 ? ax / .0082 : 1. + fract((ax - .0082) / .0068), e = abs(fract(w) - .5) * 2., fw = max(fwidth(ax) / .0075, .001); diffuseColor.rgb = vec3(1.25, 1.02, .74) * (1. - .5 * smoothstep(1. - .1 - fw, 1., e) * (1. - smoothstep(.12, .4, fw))); if (vU.x < .25) inM *= mix(.6, 1., smoothstep(.0095, .004, o.y)); else inM *= .72; } else { diffuseColor.rgb = vec3(.5, .17, .14); inM *= .6; } }
      else { vec2 a = vU - vec2(.7075, .7), b = vU - vec2(.2925, .2925), q = dot(a, a) < dot(b, b) ? a : b; float up = q.y; q -= uGaze; float d = length(q), g = atan(q.y, q.x);
        vec3 ir = uIris * (.6 + .7 * smoothstep(.04, .1, d) + .3 * sin(g * 23.) * sin(g * 9.)); ir = mix(ir, uIris * .12, smoothstep(.088, .113, d)); ir *= 1.25 - .5 * smoothstep(-.06, .08, q.y);
        diffuseColor.rgb = mix(mix(vec3(.004), ir, smoothstep(.036, .044, d)), mix(vec3(.66, .63, .6), vec3(.55, .32, .28), smoothstep(.13, .3, length(a.x * a.x + a.y * a.y < .09 ? a : b))), smoothstep(.105, .12, d)) * (1. - .62 * smoothstep(.02, .15, up)); }`).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n if (vU.y > 1.5) roughnessFactor = .5;').replace('#include <aomap_fragment>', 'if (vU.y > 1.5) { vec3 tl = (reflectedLight.indirectDiffuse * 1.1 + reflectedLight.directDiffuse * .28) / max(diffuseColor.rgb, vec3(.02)); reflectedLight.indirectDiffuse = diffuseColor.rgb * dot(tl, vec3(.3, .5, .2)) * mix(vec3(.05, .02, .02), vec3(1.), pow(inM, 1.5)); reflectedLight.directDiffuse = vec3(0.); reflectedLight.indirectSpecular *= .25 * inM; reflectedLight.directSpecular *= .2 * inM; }');
  };
  m.customProgramCacheKey = () => 'eye5'; m.u = u; return m;
};
const FLAT = THREE.ShaderChunk.normal_fragment_begin.replace(/gl_FrontFacing \? 1\.0 : - ?1\.0/, '1.0');
const browMat = () => { const u = { uHair: { value: new THREE.Color() }, tH: { value: T.brow } }, m = new THREE.MeshStandardMaterial({ transparent: true, depthWrite: false, roughness: 0.9, side: THREE.DoubleSide }); m.onBeforeCompile = (s) => { Object.assign(s.uniforms, SKY, u); s.vertexShader = 'varying vec2 vU;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vU = uv;'); s.fragmentShader = 'uniform vec3 uHair; uniform sampler2D tH; varying vec2 vU;\n' + s.fragmentShader.replace('#include <color_fragment>', 'float al = texture2D(tH, vU).r; diffuseColor = vec4(uHair * .5, al * .92);').replace('#include <normal_fragment_begin>', FLAT); }; m.customProgramCacheKey = () => 'brow2'; m.u = u; return m; };
/** Pelo: mechones recortados con dos brillos a lo largo de la hebra, como el pelo de verdad. */
const hairMat = () => {
  const u = { uHair: { value: new THREE.Color() }, tH: { value: T.strand } }, m = new THREE.MeshStandardMaterial({ roughness: 0.78, side: THREE.DoubleSide, alphaTest: 0.36 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, SKY, u); s.vertexShader = 'attribute float aS; varying float vS; varying vec2 vU;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vU = uv; vS = aS;').replace('#include <shadowmap_vertex>', THREE.ShaderChunk.shadowmap_vertex.replace('directionalLightShadows[ i ].shadowNormalBias', '(directionalLightShadows[ i ].shadowNormalBias + .035)')); /* un mechón no se hace sombra a sí mismo */
    s.fragmentShader = 'uniform vec3 uHair; uniform sampler2D tH; varying vec2 vU; varying float vS; vec3 hh;\n' + s.fragmentShader.replace('#include <color_fragment>', 'hh = texture2D(tH, vU).rgb; float hd = min(1., 1. / max(1e-4, length(fwidth(vU)) * 420.)); diffuseColor = vec4((uHair + vec3(.0035)) * mix(.95, .5 + 1.0 * hh.r, hd) * vS, hh.g);').replace('#include <normal_fragment_begin>', FLAT)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        #if NUM_DIR_LIGHTS > 0
        reflectedLight.directSpecular *= .12; reflectedLight.indirectSpecular *= .25;
        { vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition); vec2 s0 = dFdx(vU), s1 = dFdy(vU); vec3 tn = -q0 * s1.x + q1 * s0.x; float tl = length(tn); if (tl > 1e-9) { tn /= tl; vec3 fl = normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz); fl = normalize(fl - normal * dot(fl, normal) + vec3(1e-4)); if (dot(tn, fl) < 0.) tn = -tn; tn = normalize(mix(fl, tn, .3) + normal * (hh.b - .5) * .3); vec3 ld = directionalLights[0].direction, hv = normalize(ld + normalize(vViewPosition)); float a = dot(normalize(tn + normal * .12), hv), b = dot(normalize(tn - normal * .16), hv); float nl = clamp(dot(normal, ld) * .7 + .3, 0., 1.), lit = clamp(reflectedLight.directDiffuse.r / max(diffuseColor.r * directionalLights[0].color.r * .32, 1e-4), 0., 1.); reflectedLight.directSpecular += directionalLights[0].color * nl * lit * vS * (pow(max(0., 1. - a * a), 60.) * vec3(.011) + pow(max(0., 1. - b * b), 22.) * (uHair * .4 + .003)) * (.6 + .8 * hh.r); } }
        #endif`);
  };
  { const f = m.onBeforeCompile; m.onBeforeCompile = (s) => { f(s); s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += (uHair * .22 + .0035) * (uAmb + uLit * .15) * (.6 + .8 * hh.r) * vS * (.55 + .45 * normalize((vec4(normal, 0.) * viewMatrix).xyz).y);' + LUNA); }; }
  m.customProgramCacheKey = () => 'hair6'; m.u = u; return m;
};
/** Pelo corto y barba: capas finas; en cada una solo se ve el corte de los pelos que nacen debajo. */
const furMat = () => {
  const u = { uHair: { value: new THREE.Color() }, tK: { value: null }, uMouth: { value: new THREE.Vector3() } }, m = new THREE.MeshStandardMaterial({ roughness: 0.95 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, SKY, u); s.vertexShader = 'attribute float aS; attribute vec2 aT; attribute vec3 aR; varying float vS, vY; varying vec2 vU, vT; varying vec3 vR;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vU = uv; vS = aS; vT = aT; vR = aR; vY = normal.y;');
    s.fragmentShader = `uniform vec3 uHair, uMouth; uniform sampler2D tK; varying float vS, vY; varying vec2 vU, vT; varying vec3 vR;\n${BEARD}
      float h13(vec3 p) { p = fract(p * vec3(.1031, .1130, .0973)); p += dot(p, p.zyx + 31.3); return fract((p.x + p.y) * p.z); }\n` + s.fragmentShader.replace('#include <color_fragment>', `
        vec3 mk = textureLod(tK, vU, 0.).rgb; if (vT.y < .5 && abs(vR.x) < .007 && vY < .93) mk.r = max(mk.r, textureLod(tK, vU + vec2(.004, 0.), 0.).r); if (vT.y < .5 && abs(vR.x) < .007 && vY < .93) mk.r = max(mk.r, textureLod(tK, vU - vec2(.004, 0.), 0.).r); float den = vT.y > .5 ? mk.g * (1. - mk.r * .5) * beard(vR - uMouth) : mk.r; vec3 p = vR * (vT.y > .5 || vT.y < .25 ? vec3(820.) : vY > .62 ? vec3(900., 300., 75.) : vec3(700., 75., 700.)), c = floor(p), /* peinado: la hebra se alarga en la dirección del peine */ f = fract(p) - .5; float r1 = h13(c), px = max(length(fwidth(p)), 1e-3), dot1 = 1. - length(f - (vec3(r1, fract(r1 * 7.3), fract(r1 * 13.7)) - .5) * .5) * 1.5;
        float hgt = vT.y > .5 ? smoothstep(.04, .95, den) * mix(1., .55, smoothstep(-.014, .008, vR.y - uMouth.y)) : 1.; if (vT.x > hgt + .05) discard; /* se afina hacia los bordes y en el bigote */
        float keep = step(r1 * .8 + .1, den * 1.35) * step(vT.x * .8, dot1), all1 = step(vT.x * .75 + .12, den * (.75 + .25 * r1)); if (mix(keep, all1, smoothstep(.8, 1.7, px)) < .5) discard;
        diffuseColor.rgb = (uHair + vec3(.003)) * (vT.x < .01 ? .84 + .2 * r1 : .72 + .62 * r1) * vS * (vT.y > .5 ? 1. : .92);`)
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n reflectedLight.directSpecular *= .15; reflectedLight.indirectSpecular *= .3;');
  };
  m.customProgramCacheKey = () => 'fur5'; m.u = u; return m;
};
/** Telas, cueros, pieles y metales. aM = (metal, lámina, pliegues, distancia al borde); el color lleva la sombra en su cuarto valor. */
const wearMat = (cape) => {
  const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide }), u = { tC: { value: T.cloth }, tN: { value: T.clothN } };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, SKY, u);
    s.vertexShader = `const float TL[8] = float[8](${TILE.map((v) => v.toFixed(3)).join(', ')}, .2); attribute vec4 aC, aM; ${cape ? 'attribute vec3 aO;' : ''} varying vec4 vC, vM; varying vec2 vU, vF; varying vec3 vO;\n` + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n vC = aC; vM = aM; vU = uv; vF = uv * TL[int(aM.y + .5)] / .44; vO = ${cape ? 'aO' : 'position'};`);
    s.fragmentShader = `uniform mediump sampler2DArray tC, tN; varying vec4 vC, vM; varying vec2 vU, vF; varying vec3 vO; float wR, wA; vec2 wN;\n` + s.fragmentShader
      .replace('#include <color_fragment>', `
        float ly = floor(vM.y + .5), e = vM.w * .1; vec3 a = texture(tC, vec3(vU, ly)).rgb, b = texture(tC, vec3(vF, 7.)).rgb; bool met = vM.x > .5;
        ${cape ? 'if (e < .034 && e < (b.r - .34) * .12 * (1.2 - vC.a * .2) && gl_FragCoord.x > -1.) { float n = fract(sin(floor(vU.x * 7.) * 12.9) * 43758.5); if (e < .006 + .028 * n * n) discard; }' : ''}
        vec3 c = vC.rgb * a.r * 2. * mix(1., .74 + .52 * b.b, vM.z); wR = a.g; wA = vC.a * mix(1., .55 + .45 * smoothstep(.12, .5, a.b), .7);
        if (!met) {
          float grain = a.r - .5; if (ly > 1.5 && ly < 2.5) { float rub = (1. - smoothstep(.0, .014, e)) * smoothstep(-.12, .16, grain) + .35 * smoothstep(.1, .24, grain) * b.b; c = mix(c, c * 1.9 + vec3(.032, .021, .012), clamp(rub, 0., 1.) * .62); float st = smoothstep(.0013, .0005, abs(e - .0068)) * step(.36, fract((vF.x + vF.y) * 62.)) * (1. - smoothstep(.0004, .0016, fwidth(e))); c = mix(c, vec3(.2, .15, .09), st * .6); }
          float dirt = smoothstep(.62, .02, vO.y) * smoothstep(.25, .75, b.g * .4 + b.r * .8 + grain); c = mix(c, vec3(.085, .065, .045), dirt * .42);
        }
        c *= mix(1., .72, uWet); diffuseColor.rgb = c * (gl_FrontFacing ? 1. : .45); wN = (texture(tN, vec3(vU, ly)).rg * 2. - 1.) * vec2(1., -1.) * (met ? .5 : .75) + (texture(tN, vec3(vF, 7.)).rg * 2. - 1.) * vec2(1., -1.) * vM.z * .42;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = clamp(wR * mix(1., .72, uWet), .12, 1.);').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n metalnessFactor = vM.x * .92;')
      .replace('#include <normal_fragment_maps>', `{ vec3 p1 = dFdx(-vViewPosition), p2 = dFdy(-vViewPosition); vec2 d1 = dFdx(vF), d2 = dFdy(vF); vec3 b2 = cross(p2, normal), b1 = cross(normal, p1), t = b2 * d1.x + b1 * d2.x, bb = b2 * d1.y + b1 * d2.y; float im = max(dot(t, t), dot(bb, bb)); if (im > 0.) { im = inversesqrt(im); normal = normalize(t * im * wN.x + bb * im * wN.y + normal); } }`)
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= wA; reflectedLight.indirectSpecular *= wA; reflectedLight.directDiffuse *= mix(.55, 1., wA); reflectedLight.directSpecular *= wA;')
      .replace('#include <emissivemap_fragment>', `{ vec3 vv = normalize(vViewPosition); if (vM.x > .5) { vec3 r = (vec4(reflect(-vv, normal), 0.) * viewMatrix).xyz; float up = smoothstep(-.25, .75, r.y); totalEmissiveRadiance += diffuseColor.rgb * wA * mix(uHaze * .16, mix(uZen, vec3(dot(uZen, vec3(.3, .6, .1))), .82) * .62 + uHazeS * .2, up); } else { float f = pow(1. - max(dot(vv, normal), 0.), 4.); totalEmissiveRadiance += diffuseColor.rgb * f * (vM.y < 1.5 ? .5 : .25) * (uAmb.g + uLit.r) * .5 * wA; } }${LUNA}`);
  };
  m.customProgramCacheKey = () => (cape ? 'cape3' : 'wear3'); return m;
};
/* Borde de luz de luna: de noche la gente se recorta contra el fondo en vez de quedar como una mancha negra. */
const LUNA = ' { float nf = pow(1. - max(dot(normalize(vViewPosition), normal), 0.), 2.2); totalEmissiveRadiance += uAmb * uNight * (nf * .36 + .055) * (.28 + diffuseColor.rgb * 1.6); }';
const clothMat = (map) => new THREE.MeshStandardMaterial({ map, roughness: 0.85, side: THREE.DoubleSide });

/* ---------- Montaje ---------- */
const geo = (g, more) => { const o = new THREE.BufferGeometry(), A = (k, a, n) => o.setAttribute(k, new THREE.BufferAttribute(a, n)); A('position', g.pos, 3); A('normal', g.nor, 3); A('uv', g.uv, 2); A('skinIndex', g.si, 4); A('skinWeight', g.sw, 4); if (more) more(A); o.setIndex(new THREE.BufferAttribute(g.idx, 1)); return o; };
function joints0() { if (rest0) return rest0; const H = body(), L = defaultLook(1), P = shape(L), names = [...H.bones, ...H.extra], J = new Float32Array(names.length * 3); H.joints.forEach((l, i) => { for (const v of l) for (let c = 0; c < 3; c++) J[i * 3 + c] += P[v * 3 + c] / l.length; }); const g = J[names.indexOf('ground') * 3 + 1] || 0; for (let i = 1; i < J.length; i += 3) J[i] -= g; return (rest0 = J); }
/** Crea una persona. o: q (0 lejos, 1 normal, 2 protagonista), cloth (la capa se mueve de verdad), now (sin esperar al hilo). */
export function createHuman(look, o = {}) {
  let q = o.q ?? 1; const H = body(), names = [...H.bones, ...H.extra], root = new THREE.Group(), bones = H.bones.map((n) => { const b = new THREE.Bone(); b.name = n; return b; }), byName = Object.fromEntries(bones.map((b) => [b.name, b]));
  H.parent.forEach((p, i) => (p < 0 ? root : bones[p]).add(bones[i]));
  const mats = { skin: skinMat(), eye: eyeMat(), brow: browMat(), hair: hairMat(), fur: furMat(), wear: (cache.wear ||= wearMat(false)) }, meshes = {}, me = { root, bones: byName, meshes, q, look: null, height: 1.8, joints: null, ready: false, set, dispose, sheath, gone: false }; let skeleton = null, token = 0, hilt = 0, armed = false; me.face = createFace(me); me.gaze = (x, y) => mats.eye.u.uGaze.value.set(x * 0.052, y * 0.045);
  function put(k, g, m, shadow = true) {
    let s = meshes[k]; if (!g) { if (s) s.visible = false; return null; }
    if (!s) { s = meshes[k] = new THREE.SkinnedMesh(g, m); s.frustumCulled = false; s.castShadow = shadow; s.receiveShadow = true; s.layers.enable(1); root.add(s); } else { s.geometry.dispose(); s.geometry = g; s.material = m; } s.visible = true; return s;
  }
  function frame(Ja) { const J = names.map((_, i) => new THREE.Vector3().fromArray(Ja, i * 3)); names.forEach((n, i) => { J[n] = J[i]; }); H.parent.forEach((p, i) => { bones[i].position.copy(J[i]); if (p >= 0) bones[i].position.sub(J[p]); bones[i].quaternion.identity(); }); me.joints = J; me.height = J.top.y; { const w = me.look?.wear; me.wide = w && (w.over === 'coat' || ['dress', 'robe'].includes(w.torso) || w.legs === 'skirt') ? 0.115 : w && w.torso === 'plate' ? 0.13 : 0.075; } me.eyeY = J.eyeL.y; me.eyeZ = J.eyeL.z; return J; }
  function set(L, now) { me.look = L = cleanLook(L); const t = ++token; make(L, q, !!o.cloth, now ?? o.now, (r) => { if (t === token && !me.gone) wearIt(L, r); }); return me; }
  function wearIt(L, r) {
    const J = frame(r.J), F = L.sex < 0.5, ao = (g) => (A) => A('aS', g.ao || new Float32Array(g.pos.length / 3).fill(1), 1); if (o.cloth) for (const k of ['face', 'eyes', 'brow']) void k;
    put('face', geo(r.face, ao(r.face)), mats.skin); put('body', r.body.idx.length ? geo(r.body, ao(r.body)) : null, mats.skin); put('eyes', geo(r.eyes), mats.eye, false); put('brow', geo(r.brow), mats.brow, false);
    put('hair', r.hair && geo(r.hair, ao(r.hair)), mats.hair, false); put('fur', r.fur && r.fur.idx.length ? geo(r.fur, (A) => { A('aS', r.fur.ao, 1); A('aT', r.fur.lay, 2); A('aR', r.fur.root, 3); }) : null, mats.fur, false); put('wear', r.wear && geo(r.wear, (A) => { A('aC', r.wear.col, 4); A('aM', r.wear.m, 4); }), mats.wear); hilt = r.wear ? r.wear.hilt : 0; put('suit', r.suit && geo(r.suit), r.suit && (cache['m' + L.wear.suit] ||= clothMat(T['c_' + L.wear.suit]))); put('shoes', r.shoes && geo(r.shoes), r.shoes && (cache.mshoes ||= clothMat(T.c_shoes)));
    const u = mats.skin.u; u.tD.value = F ? T.skinF : T.skinM; u.tK.value = F ? T.maskF : T.maskM; { /* la piel clara de verdad refleja menos de lo que parece en la paleta: así no se quema al sol */ const c = u.uSkin.value.copy(lin(L.skin)), v = smooth(0.12, 0.72, c.r * 0.35 + c.g * 0.5 + c.b * 0.15); c.r *= 1 - 0.3 * v; c.g *= 1 - 0.38 * v; c.b *= 1 - 0.43 * v; } u.uCloth.value.copy(lin(L.under)); u.uHair.value.copy(lin(L.hairc)); u.uPaint.value.copy(lin(L.paintc)); u.uEye.value.set(0, J.eyeL.y, J.eyeL.z); u.uMouth.value.copy(J.mouth); u.uLim.value.x = J.upperarm_l.x + 0.02;
    u.uK2.value.set(L.hair === 'none' ? 0 : L.hair === 'buzz' || L.hair === 'cresta' ? 0.78 : L.hair === 'lateral' ? 0.92 : 0.95, { none: 0, stubble: 0.42, short: 0.8, long: 0.92 }[L.beard], PAINTS.findIndex(([k]) => k === L.paint), L.lipc);
    mats.eye.u.uIris.value.copy(lin(L.eye)); mats.eye.u.uMouth.value.set(0, r.seam[0], r.seam[1]); mats.hair.u.uHair.value.copy(lin(L.hairc)); mats.fur.u.uHair.value.copy(lin(L.hairc)); mats.fur.u.tK.value = F ? T.maskF : T.maskM; mats.fur.u.uMouth.value.copy(J.mouth); mats.brow.u.uHair.value.copy(lin(L.hairc));
    root.updateMatrixWorld(true); const inv = bones.map((b, i) => new THREE.Matrix4().makeTranslation(-J[i].x, -J[i].y, -J[i].z)); skeleton?.dispose(); skeleton = new THREE.Skeleton(bones, inv); for (const k in meshes) meshes[k].bind(skeleton, new THREE.Matrix4());
    me.face.bind(r); root.updateMatrixWorld(true); me.rest?.(); me.cape?.dispose(); me.cape = r.cape ? createCape(me, r.cape, (cache.cape ||= wearMat(true))) : null; sheath(armed); if (me.fine === false) { me.fine = undefined; me.detail(false); } const first = !me.ready; me.ready = true; if (first) o.ready?.(me); me.onset?.(me); void smooth;
  }
  /** Cambia el nivel de detalle: se rehace aparte y se sustituye al terminar. */
  me.lod = (n) => { if (n === q || me.gone) return; q = me.q = n; if (me.look) set(me.look, false); };
  /** De lejos no se dibujan ojos, cejas ni el vello corto. */
  me.detail = (on) => { if (me.fine === on) return; me.fine = on; for (const k of ['eyes', 'brow', 'fur']) if (meshes[k] && meshes[k].geometry.index?.count) meshes[k].visible = on; };
  /** La empuñadura de la espalda desaparece cuando la espada está en la mano. */
  function sheath(out) { armed = !!out; const g = meshes.wear?.geometry; if (g) g.setDrawRange(0, armed && hilt ? hilt : Infinity); }
  function dispose() { me.gone = true; token++; for (const k in meshes) meshes[k].geometry.dispose(); for (const k of ['skin', 'eye', 'brow', 'hair', 'fur']) mats[k].dispose(); me.cape?.dispose(); skeleton?.dispose(); root.removeFromParent(); }
  frame(joints0()); set(look); return me;
}
export { part };
