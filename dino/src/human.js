import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, seeded, smooth } from './math.js';
import { SKY } from './env.js';
import { createCape } from './cape.js';
import bin from '../models/body.bin?url';
import skinM from '../textures/skin_m.webp?url';
import skinF from '../textures/skin_f.webp?url';
import maskM from '../textures/skin_mk.webp?url';
import maskF from '../textures/skin_fk.webp?url';
import browT from '../textures/brows.webp?url';
const sheets = import.meta.glob('../textures/{h,c}_*.webp', { query: '?url', import: 'default', eager: true });

/* Persona paramétrica: la malla, los huesos y la ropa se recalculan con cada deslizador. */
let H, buf, off;
const T = {}, cache = {};
const arr = (Type, [o, n]) => new Type(buf, off + o, n);

export async function loadBody() {
  const r = await (await fetch(bin)).arrayBuffer(), h = new Uint8Array(r, 0, 2);
  buf = h[0] === 31 && h[1] === 139 ? await new Response(new Blob([r]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : r;
  const n = new DataView(buf).getUint32(0, true);
  H = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))); off = 4 + n;
  const l = new THREE.TextureLoader(), one = async (k, uri, srgb) => { const t = await l.loadAsync(uri); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 4; T[k] = t; };
  await Promise.all([one('skinM', skinM, false), one('skinF', skinF, false), one('maskM', maskM, false), one('maskF', maskF, false), one('brow', browT, false),
    ...Object.entries(sheets).map(([f, uri]) => { const k = f.match(/([hc]_\w+)\.webp/)[1]; return one(k, uri, k[0] === 'c'); })]);
}

/* ---------- Rasgos ---------- */
/** Deslizadores por apartado: [clave, nombre]. Van de -1 a 1. */
export const SLIDERS = {
  Cabeza: [['headSize', 'Tamaño'], ['headWidth', 'Anchura'], ['headDepth', 'Fondo'], ['headHeight', 'Altura'], ['headShape', 'Ovalada / cuadrada'], ['headFat', 'Relleno'], ['forehead', 'Frente'], ['neckSize', 'Grosor del cuello'], ['neckLength', 'Largo del cuello']],
  Cara: [['eyeSize', 'Tamaño de ojos'], ['eyeHeight', 'Altura de ojos'], ['eyeDist', 'Separación de ojos'], ['eyeTilt', 'Inclinación de ojos'], ['eyeOpen', 'Apertura de ojos'], ['browHeight', 'Altura de cejas'], ['browAngle', 'Ángulo de cejas'], ['noseSize', 'Tamaño de nariz'], ['noseWidth', 'Anchura de nariz'], ['noseHump', 'Puente de la nariz'], ['nosePoint', 'Punta de la nariz'], ['mouthWidth', 'Anchura de boca'], ['mouthHeight', 'Altura de boca'], ['lips', 'Labios'], ['smile', 'Sonrisa'], ['cheekbones', 'Pómulos'], ['cheeks', 'Mejillas'], ['jaw', 'Mandíbula'], ['chinWidth', 'Anchura de barbilla'], ['chinHeight', 'Altura de barbilla'], ['chinOut', 'Barbilla saliente'], ['earSize', 'Tamaño de orejas'], ['earOut', 'Orejas abiertas'], ['earPoint', 'Orejas de punta', 0]],
  Torso: [['chest', 'Pecho'], ['shoulders', 'Hombros'], ['back', 'Dorsales'], ['vshape', 'Forma de V'], ['torsoWidth', 'Anchura'], ['torsoHeight', 'Altura'], ['torsoDepth', 'Fondo'], ['waist', 'Cintura'], ['belly', 'Barriga'], ['hip', 'Cadera'], ['glutes', 'Glúteos']],
  Brazos: [['armLength', 'Largo'], ['deltoid', 'Hombro redondo'], ['upperArm', 'Brazo'], ['lowerArm', 'Antebrazo'], ['hand', 'Manos']],
  Piernas: [['legLength', 'Largo'], ['thigh', 'Muslos'], ['calf', 'Gemelos'], ['foot', 'Pies']],
};
/** Generales, de 0 a 1. */
export const BASICS = [['height', 'Estatura'], ['muscle', 'Músculo'], ['weight', 'Peso'], ['ideal', 'Proporción atlética'], ['age', 'Edad']];
export const HAIRS = [['none', 'Calvo'], ['buzz', 'Rapado'], ['short04', 'Corto'], ['short03', 'Peinado'], ['short02', 'Alborotado'], ['mohawk', 'Cresta'], ['bob02', 'Media melena'], ['long01', 'Melena'], ['ponytail01', 'Coleta'], ['braid01', 'Trenza'], ['afro01', 'Afro']];
export const BEARDS = [['none', 'Sin barba'], ['stubble', 'De tres días'], ['short', 'Corta'], ['long', 'Larga']];
export const PAINTS = [['none', 'Nada'], ['war', 'Rayas de guerra'], ['tribal', 'Tribal'], ['arms', 'Brazos'], ['full', 'Cuerpo entero']];
export const SKINS = ['#f6d7c3', '#eec1a2', '#dba382', '#c98d66', '#a96d48', '#83502f', '#5d3621', '#3c2317', '#8fae7a', '#7f9fc4'];
export const HAIRC = ['#17110e', '#3a2417', '#6b4426', '#a8733c', '#d9b26a', '#efe0b4', '#8c2f16', '#c9552a', '#9aa0a6', '#f1f1ee', '#2b5fae', '#a83a7c', '#3c8f4e'];
export const EYEC = ['#4a2b16', '#7a5128', '#6d7f3a', '#3f7a52', '#3b78a8', '#7fb0d0', '#8a939b', '#c9a23a', '#a82a2a', '#7a4fb0'];
export const CLOTHC = ['#6b4a2e', '#3d2b1e', '#8a7a5a', '#4d5a33', '#2f4a3a', '#2c4a6b', '#7a2320', '#b0742c', '#c9b48a', '#8b8f94', '#26282c', '#e4e0d6', '#5a3a6e', '#c79a2e'];
export const SLOTS = {
  torso: ['Torso', [['none', 'Nada'], ['cloth', 'Túnica'], ['leather', 'Cuero'], ['fur', 'Pieles'], ['plate', 'Placas'], ['leaves', 'Hojas']]],
  legs: ['Piernas', [['none', 'Nada'], ['cloth', 'Tela'], ['leather', 'Cuero'], ['kilt', 'Faldellín'], ['fur', 'Pieles'], ['plate', 'Placas'], ['leaves', 'Hojas']]],
  feet: ['Pies', [['none', 'Descalzo'], ['boots', 'Botas'], ['fur', 'Botas de piel'], ['plate', 'Placas']]],
  hands: ['Manos', [['none', 'Nada'], ['wraps', 'Vendas'], ['gloves', 'Guantes'], ['plate', 'Guanteletes']]],
  head: ['Cabeza', [['none', 'Nada'], ['hood', 'Capucha'], ['helmet', 'Casco'], ['skull', 'Calavera'], ['crown', 'Corona'], ['feathers', 'Plumas']]],
  back: ['Espalda', [['none', 'Nada'], ['cape', 'Capa'], ['pack', 'Mochila'], ['quiver', 'Carcaj']]],
};
/** Ropa de otras épocas: se consigue encontrando a los viajeros del tiempo. */
export const SUITS = { work: 'Mono de mecánico', casual: 'Vaqueros y camisa', casualF: 'Vaqueros y top', sport: 'Ropa deportiva' };

export function defaultLook(sex = 1) {
  const s = {}; for (const g of Object.values(SLIDERS)) for (const [k] of g) s[k] = 0;
  return { sex, height: 0.5, muscle: sex > 0.5 ? 0.72 : 0.6, weight: 0.46, ideal: 0.7, age: 0.1, race: [0.1, 0.1, 0.8], s, skin: '#c98d66', hair: sex > 0.5 ? 'short04' : 'ponytail01', hairc: '#3a2417', brow: 1, beard: sex > 0.5 ? 'stubble' : 'none', eye: '#7a5128', paint: 'none', paintc: '#7a2320', under: '#6f6a5e', lipc: 0,
    wear: { torso: 'leather', legs: 'leather', feet: 'boots', hands: 'wraps', head: 'none', back: 'cape', suit: 'none', shoes: false }, c1: '#4a3323', c2: '#6f6350', c3: '#2a2e33' };
}
const HEX = /^#[0-9a-f]{6}$/i, has = (l, v, d) => (l.some(([k]) => k === v) ? v : d), num = (v, a, b, d) => (Number.isFinite(v) ? clamp(v, a, b) : d);
/** Limpia un aspecto que venga de fuera (partida guardada u otra persona). */
export function cleanLook(q) {
  const d = defaultLook(num(q?.sex, 0, 1, 1)); if (!q || typeof q !== 'object') return d;
  for (const [k] of BASICS) d[k] = num(q[k], 0, 1, d[k]);
  if (Array.isArray(q.race)) d.race = d.race.map((v, i) => num(q.race[i], 0, 1, v));
  for (const k in d.s) d.s[k] = num(q.s?.[k], -1, 1, 0);
  for (const k of ['skin', 'hairc', 'eye', 'paintc', 'under', 'c1', 'c2', 'c3']) if (HEX.test(q[k])) d[k] = q[k]; if (!HEX.test(q.c3) && HEX.test(q.c1)) d.c3 = q.c1;
  d.hair = has(HAIRS, q.hair, d.hair); d.beard = has(BEARDS, q.beard, 'none'); d.paint = has(PAINTS, q.paint, 'none'); d.brow = num(q.brow, 0, 3, 1) | 0; d.lipc = num(q.lipc, 0, 1, 0);
  for (const k in SLOTS) d.wear[k] = has(SLOTS[k][1], q.wear?.[k], 'none');
  d.wear.suit = SUITS[q.wear?.suit] ? q.wear.suit : 'none'; d.wear.shoes = !!q.wear?.shoes;
  return d;
}
export function randomLook(r = Math.random, sex = r() < 0.5 ? 0 : 1) {
  const d = defaultLook(sex), pick = (l) => l[(r() * l.length) | 0];
  d.height = 0.3 + r() * 0.45; d.muscle = 0.35 + r() * 0.6; d.weight = 0.25 + r() * 0.5; d.ideal = 0.4 + r() * 0.5; d.age = r() * r() * 0.9;
  const a = r(), b = r(), c = r(), t = a + b + c; d.race = [a / t, b / t, c / t];
  for (const k in d.s) d.s[k] = +((r() + r() + r() - 1.5) * 0.45).toFixed(2); d.s.earPoint = 0; d.s.belly = Math.min(0.1, d.s.belly);
  d.skin = SKINS[(r() * 8) | 0]; d.hairc = HAIRC[(r() * 10) | 0]; d.eye = pick(EYEC.slice(0, 7)); d.brow = (r() * 4) | 0;
  d.hair = sex > 0.5 ? pick(['buzz', 'short02', 'short03', 'short04', 'short04', 'mohawk', 'none', 'afro01']) : pick(['bob02', 'long01', 'ponytail01', 'braid01', 'afro01', 'long01']); d.beard = sex > 0.5 ? pick(BEARDS)[0] : 'none';
  return d;
}

/* ---------- Forma ---------- */
function shape(L) {
  const n = H.n * 3, P = new Float32Array(n), base = arr(Int16Array, H.base), q = 1 / H.q;
  for (let i = 0; i < n; i++) P[i] = base[i] * q;
  const add = (k, w) => { if (w < 0.004) return; const [o, c, s, wide] = H.macro[k], d = arr(wide ? Int16Array : Int8Array, [o, c]), f = s * w; for (let i = 0; i < n; i++) P[i] += d[i] * f; };
  const tri = (v) => ({ mi: v < 0.5 ? 1 - v * 2 : 0, av: 1 - Math.abs(v * 2 - 1), ma: v > 0.5 ? v * 2 - 1 : 0 }), M = tri(L.muscle), W = tri(L.weight), rs = L.race[0] + L.race[1] + L.race[2] || 1;
  for (const [g, gw] of [['f', 1 - L.sex], ['m', L.sex]]) if (gw > 0.004) {
    for (const m in M) for (const w in W) add(g + m + w, gw * M[m] * W[w]);
    ['af', 'as', 'ca'].forEach((r, i) => add(`${g}_${r}`, (gw * L.race[i]) / rs));
    add(g + 'hmin', gw * Math.max(0, 1 - L.height * 2)); add(g + 'hmax', gw * Math.max(0, L.height * 2 - 1)); add(g + 'ideal', gw * L.ideal);
  }
  const bend = (k, v) => { const t = H.sl[k + (v < 0 ? '-' : '+')]; if (!t || Math.abs(v) < 0.01) return; const ix = arr(Uint16Array, t[0]), d = arr(Int8Array, t[1]), f = t[2] * Math.abs(v); for (let i = 0; i < ix.length; i++) { const o = ix[i] * 3; P[o] += d[i * 3] * f; P[o + 1] += d[i * 3 + 1] * f; P[o + 2] += d[i * 3 + 2] * f; } };
  for (const k in L.s) bend(k, L.s[k]);
  bend('age', L.age);
  for (let i = 0; i < n; i++) P[i] *= 0.1; // decímetros -> metros
  return P;
}
/** Vértices propios de cada pieza y sus huesos (no dependen de la forma). */
function part(k) {
  if (cache[k]) return cache[k];
  const p = H.parts[k], r = arr(Uint16Array, p.r), w = arr(Int16Array, p.w), n = r.length / 3, si = arr(Uint8Array, H.si), sw = arr(Uint8Array, H.sw), J = new Uint8Array(n * 4), K = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const m = {}; for (let c = 0; c < 3; c++) for (let q = 0; q < 4; q++) { const v = r[i * 3 + c] * 4 + q, x = sw[v] * Math.max(0, w[i * 3 + c]); if (x) m[si[v]] = (m[si[v]] || 0) + x; }
    const t = Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, 4), s = t.reduce((a, b) => a + b[1], 0) || 1; t.forEach(([b, x], c) => { J[i * 4 + c] = +b; K[i * 4 + c] = x / s; }); if (!t.length) K[i * 4] = 1;
  }
  return (cache[k] = { r, w, d: arr(Int16Array, p.d), n, J, K, map: arr(Uint16Array, p.map), uv: Float32Array.from(arr(Uint16Array, p.uv), (v) => v / 65535), idx: arr(Uint16Array, p.idx), sc: p.sc, hideM: p.hideM && arr(Uint16Array, p.hideM), hideF: p.hideF && arr(Uint16Array, p.hideF) });
}
function fit(p, P) {
  const O = new Float32Array(p.n * 3), s = [0, 1, 2].map((a) => (p.sc[a] ? Math.abs(P[p.sc[a][0] * 3 + a] - P[p.sc[a][1] * 3 + a]) / p.sc[a][2] : 0.1));
  for (let i = 0; i < p.n; i++) for (let a = 0; a < 3; a++) O[i * 3 + a] = (P[p.r[i * 3] * 3 + a] * p.w[i * 3] + P[p.r[i * 3 + 1] * 3 + a] * p.w[i * 3 + 1] + P[p.r[i * 3 + 2] * 3 + a] * p.w[i * 3 + 2]) / 4000 + (p.d[i * 3 + a] / 4000) * s[a];
  return O;
}
function normals(O, idx, map) {
  const N = new Float32Array(O.length), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i < idx.length; i += 3) {
    const [x, y, z] = [map[idx[i]] * 3, map[idx[i + 1]] * 3, map[idx[i + 2]] * 3];
    a.fromArray(O, x); b.fromArray(O, y).sub(a); c.fromArray(O, z).sub(a); b.cross(c);
    for (const v of [x, y, z]) { N[v] += b.x; N[v + 1] += b.y; N[v + 2] += b.z; }
  }
  for (let i = 0; i < N.length; i += 3) { const l = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1; N[i] /= l; N[i + 1] /= l; N[i + 2] /= l; }
  return N;
}
function geo(p, O, N, skip) {
  const g = new THREE.BufferGeometry(), n = p.map.length, A = new Float32Array(n * 3), B = new Float32Array(n * 3), J = new Uint8Array(n * 4), K = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { const v = p.map[i]; for (let c = 0; c < 3; c++) { A[i * 3 + c] = O[v * 3 + c]; B[i * 3 + c] = N[v * 3 + c]; } for (let c = 0; c < 4; c++) { J[i * 4 + c] = p.J[v * 4 + c]; K[i * 4 + c] = p.K[v * 4 + c]; } }
  g.setAttribute('position', new THREE.BufferAttribute(A, 3)); g.setAttribute('normal', new THREE.BufferAttribute(B, 3)); g.setAttribute('uv', new THREE.BufferAttribute(p.uv, 2)); g.setAttribute('skinIndex', new THREE.BufferAttribute(J, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(K, 4));
  let I = p.idx;
  if (skip) { I = []; for (let i = 0; i < p.idx.length; i += 3) if (!(skip[p.map[p.idx[i]]] && skip[p.map[p.idx[i + 1]]] && skip[p.map[p.idx[i + 2]]])) I.push(p.idx[i], p.idx[i + 1], p.idx[i + 2]); I = new Uint16Array(I); }
  g.setIndex(new THREE.BufferAttribute(I, 1));
  return g;
}

/* ---------- Materiales ---------- */
const lin = (hex) => new THREE.Color(hex);
function skinMat() {
  const u = { tD: { value: null }, tK: { value: null }, uSkin: { value: new THREE.Color() }, uCloth: { value: new THREE.Color() }, uHair: { value: new THREE.Color() }, uPaint: { value: new THREE.Color() }, uK2: { value: new THREE.Vector4() }, uEye: { value: new THREE.Vector3() }, uLim: { value: new THREE.Vector4() } };
  const m = new THREE.MeshStandardMaterial({ roughness: 0.62 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, SKY, u);
    s.vertexShader = 'varying vec2 vU; varying vec3 vO;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vU = uv; vO = position;');
    s.fragmentShader = `uniform sampler2D tD, tK; uniform vec3 uSkin, uCloth, uHair, uPaint, uEye; uniform vec4 uK2, uLim; varying vec2 vU; varying vec3 vO; float cl;\n` + s.fragmentShader
      .replace('#include <color_fragment>', `
        vec3 det = texture2D(tD, vU).rgb * 2., k = texture2D(tK, vU).rgb; cl = smoothstep(.3, .6, k.b);
        vec3 sk = uSkin * det;
        vec3 e = vO - uEye; float ax = abs(vO.x), hd = step(uEye.y - .16, vO.y), p = 0.;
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
        sk = mix(sk, uHair * (.35 + .5 * det.g) * .8, k.r * uK2.x + k.g * uK2.y * (1. - k.r));
        diffuseColor.rgb = mix(sk, uCloth * det, cl);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, .92, cl);')
      .replace('#include <emissivemap_fragment>', `{ float rim = pow(1. - max(dot(normalize(vViewPosition), normal), 0.), 3.); totalEmissiveRadiance += diffuseColor.rgb * vec3(.55, .2, .12) * rim * (1. - cl) * (uAmb.g + uLit.r) * .4; }`);
  };
  m.customProgramCacheKey = () => 'skin-human'; m.u = u;
  return m;
}
const eyeMat = () => {
  const u = { uIris: { value: new THREE.Color() } }, m = new THREE.MeshStandardMaterial({ roughness: 0.12 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, SKY, u);
    s.vertexShader = 'varying vec2 vU;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vU = uv;');
    s.fragmentShader = 'uniform vec3 uIris; varying vec2 vU;\n' + s.fragmentShader.replace('#include <color_fragment>', `
      vec2 a = vU - vec2(.7075, .7), b = vU - vec2(.2925, .2925), q = dot(a, a) < dot(b, b) ? a : b; float d = length(q), g = atan(q.y, q.x);
      vec3 ir = uIris * (.55 + .5 * smoothstep(.04, .1, d) + .25 * sin(g * 23.) * sin(g * 9.)); ir = mix(ir, uIris * .15, smoothstep(.09, .116, d));
      diffuseColor.rgb = mix(mix(vec3(.004), ir, smoothstep(.036, .044, d)), vec3(.72, .69, .66) * (1. - 1.6 * max(0., d - .16)), smoothstep(.108, .122, d));`);
  };
  m.customProgramCacheKey = () => 'eye'; m.u = u; return m;
};
const hairMat = (map, brow) => {
  const u = { uHair: { value: new THREE.Color() } }, m = new THREE.MeshStandardMaterial(brow ? { transparent: true, depthWrite: false, roughness: 0.9, side: THREE.DoubleSide } : { roughness: 0.5, side: THREE.DoubleSide, alphaTest: 0.38 });
  u.tH = { value: map };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, SKY, u);
    s.vertexShader = 'varying vec2 vU;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vU = uv;');
    s.fragmentShader = 'uniform vec3 uHair; uniform sampler2D tH; varying vec2 vU;\n' + s.fragmentShader.replace('#include <color_fragment>', brow ? 'float al = texture2D(tH, vU).r; diffuseColor = vec4(uHair * .5, al * .9);' : 'vec2 hh = texture2D(tH, vU).rg; diffuseColor = vec4(uHair * hh.r * 1.9 + hh.r * hh.r * .02, hh.g);');
  };
  m.customProgramCacheKey = () => (brow ? 'brow' : 'hair'); m.u = u; return m;
};
/** Tela, cuero, metal, piel y hojas en un solo material: `aM` = (metal, rugosidad, dibujo). */
const wearMat = (cape) => {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, SKY);
    s.vertexShader = `attribute vec3 aM; ${cape ? 'attribute vec3 aO;' : ''} varying vec3 vM, vO;\n` + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n vM = aM; vO = ${cape ? 'aO' : 'position'};`);
    s.fragmentShader = `varying vec3 vM, vO;
      float h3(vec3 p) { p = fract(p * .3183 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float n3(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y), mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }\n` + s.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        float big = n3(vO * 26.), fine;
        if (vM.z < .5) fine = .86 + .14 * sin(vO.x * 900.) * sin(vO.y * 900.) + .12 * (big - .5);                       // tela
        else if (vM.z < 1.5) fine = .72 + .5 * big * n3(vO * 95.) + .1 * n3(vO * 240.);                                   // cuero
        else if (vM.z < 2.5) fine = .8 + .22 * n3(vec3(vO.x * 40., vO.y * 400., vO.z * 40.)) + .1 * (big - .5);          // metal cepillado
        else if (vM.z < 3.5) fine = .45 + .9 * n3(vec3(vO.x * 210., vO.y * 46., vO.z * 210.));                            // pelo
        else fine = 1.;
        diffuseColor.rgb *= fine${cape ? ' * (gl_FrontFacing ? 1. : .5)' : ''};`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = vM.y;').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n metalnessFactor = vM.x;')
      .replace('#include <emissivemap_fragment>', 'if (vM.x > .4) { vec3 r = reflect(-normalize(vViewPosition), normal); totalEmissiveRadiance += diffuseColor.rgb * mix(uHaze * .5, uZen * 1.6 + uHazeS * .3, smoothstep(-.2, .7, (vec4(r, 0.) * viewMatrix).y)); }');
  };
  m.customProgramCacheKey = () => (cape ? 'cape' : 'wear'); return m;
};
const clothMat = (map) => new THREE.MeshStandardMaterial({ map, roughness: 0.85, side: THREE.DoubleSide });

/* ---------- Ropa a medida ---------- */
const CLOTH = [0, 0.95, 0], LEATHER = [0, 0.62, 1], METAL = [0.85, 0.34, 2], FUR = [0, 1, 3], LEAF = [0, 0.85, 4];
/** Convierte la forma actual en prendas: capas sobre la piel, cinturones, hombreras, casco, capa… */
function dress(L, body, O, N, J, P, cloth) {
  let cape = null; const over = L.wear.back === 'cape';
  const out = [], hide = new Uint8Array(body.n), B = H.bones, bi = (b) => B.indexOf(b), jv = (b) => J[bi(b)], v = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();
  const c1 = lin(L.c1), c2 = lin(L.c2), c3 = lin(L.c3 || L.c1), steel = new THREE.Color(0.5, 0.52, 0.55), bone = new THREE.Color(0.7, 0.62, 0.47), gold = new THREE.Color(0.95, 0.62, 0.16), dark = (c, k) => c.clone().multiplyScalar(k), W = L.wear;
  /* Dónde está cada vértice: brazo (0 hombro, 1 codo, 2 muñeca), pierna (0 cadera, 1 rodilla, 2 tobillo), torso (0 cadera, 1 cuello) o cabeza. */
  const zone = new Array(body.n), hipY = jv('thigh_l').y, neckY = jv('neck_01').y;
  const along = (i, p, q) => { a.copy(q).sub(p); return v.fromArray(O, i * 3).sub(p).dot(a) / a.lengthSq(); };
  for (let i = 0; i < body.n; i++) {
    const nm = B[body.J[i * 4]], s = nm.slice(-2), y = O[i * 3 + 1];
    if (/upperarm|lowerarm|hand|thumb|index/.test(nm)) { const u = along(i, jv('upperarm' + s), jv('lowerarm' + s)), l = along(i, jv('lowerarm' + s), jv('hand' + s)); zone[i] = ['arm', /hand|thumb|index/.test(nm) ? 2 + Math.max(0, l - 1) : nm.startsWith('upper') ? Math.min(u, 1) : 1 + Math.max(0, l)]; }
    else if (/thigh|calf|foot|ball/.test(nm)) { const u = along(i, jv('thigh' + s), jv('calf' + s)), l = along(i, jv('calf' + s), jv('foot' + s)); zone[i] = ['leg', /foot|ball/.test(nm) ? 2 + Math.max(0, l - 1) : nm.startsWith('thigh') ? u : 1 + Math.max(0, l)]; }
    else zone[i] = nm === 'head' ? ['head', y] : ['torso', (y - hipY) / (neckY - hipY)];
  }
  const inside = (i, R) => { const [z, t] = zone[i], r = R[z]; return !!r && t >= r[0] && t <= r[1]; };
  const push = (pos, nor, si, sw, idx, col, M) => {
    const g = new THREE.BufferGeometry(), n = pos.length / 3, C = new Float32Array(n * 3), Q = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const c = typeof col === 'function' ? col(i) : col; C[i * 3] = c.r; C[i * 3 + 1] = c.g; C[i * 3 + 2] = c.b; Q.set(M, i * 3); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setAttribute('aM', new THREE.BufferAttribute(Q, 3)); g.setIndex(idx); out.push(g);
  };
  /** Prenda pegada al cuerpo. `R` = zonas que cubre; `d` = grosor. */
  const shell = (R, d, col, M, o = {}) => {
    const id = new Map(), pos = [], nor = [], si = [], sw = [], idx = [], ins = new Uint8Array(body.n), edge = new Uint8Array(body.n), T3 = [];
    for (let i = 0; i < body.n; i++) ins[i] = inside(i, R) ? 1 : 0;
    for (let i = 0; i < body.idx.length; i += 3) { const t = [body.map[body.idx[i]], body.map[body.idx[i + 1]], body.map[body.idx[i + 2]]]; if (t.every((q) => ins[q])) T3.push(t); else for (const q of t) edge[q] = 1; }
    const get = (q) => { if (id.has(q)) return id.get(q); const k = pos.length / 3; id.set(q, k); const e = d * (edge[q] ? 1 + (o.flare || 0.25) : 1) + (o.lump ? o.lump * (Math.sin(O[q * 3] * 60 + O[q * 3 + 1] * 47) * Math.sin(O[q * 3 + 2] * 53 + O[q * 3 + 1] * 31)) : 0); for (let c = 0; c < 3; c++) { pos.push(O[q * 3 + c] + N[q * 3 + c] * e); nor.push(N[q * 3 + c]); } for (let c = 0; c < 4; c++) { si.push(body.J[q * 4 + c]); sw.push(body.K[q * 4 + c]); } return k; };
    for (const t of T3) idx.push(...t.map(get));
    if (!o.keep) for (let i = 0; i < body.n; i++) if (ins[i] && !edge[i]) hide[i] = 1;
    const at = [...id.keys()]; if (idx.length) push(pos, nor, si, sw, idx, o.paint ? (k) => o.paint(at[k], zone[at[k]]) : col, M);
    return at;
  };
  /** Corte del cuerpo por un plano: devuelve el contorno ordenado. */
  const slice = (c, ax, R, n = 26, side = 0) => {
    const e1 = new THREE.Vector3(1, 0, 0); if (Math.abs(ax.x) > 0.8) e1.set(0, 0, 1); e1.addScaledVector(ax, -e1.dot(ax)).normalize(); const e2 = new THREE.Vector3().crossVectors(ax, e1), rad = new Float32Array(n);
    for (let i = 0; i < body.idx.length; i += 3) for (let k = 0; k < 3; k++) {
      const p = body.map[body.idx[i + k]], q = body.map[body.idx[i + ((k + 1) % 3)]]; if (R && !(inside(p, R) && inside(q, R))) continue; if (side && (O[p * 3] * side < 0 || O[q * 3] * side < 0)) continue;
      a.fromArray(O, p * 3).sub(c); b.fromArray(O, q * 3).sub(c); const da = a.dot(ax), db = b.dot(ax); if (da * db > 0 || da === db) continue;
      a.lerp(b, da / (da - db)); const x = a.dot(e1), y = a.dot(e2), r = Math.hypot(x, y), g = ((Math.atan2(y, x) / 6.2832) * n + n) % n, i0 = Math.floor(g); for (const j of [i0, (i0 + 1) % n]) rad[j] = Math.max(rad[j], r);
    }
    for (let i = 0; i < n; i++) if (!rad[i]) { let s = 0, m = 0; for (let k = 1; k < n && m < 2; k++) for (const j of [(i + k) % n, (i - k + n) % n]) if (rad[j] > 0) { s += rad[j]; m++; } rad[i] = m ? s / m : 0.05; }
    return Array.from({ length: n }, (_, i) => { const g = (i / n) * 6.2832; return { d: new THREE.Vector3().addScaledVector(e1, Math.cos(g)).addScaledVector(e2, Math.sin(g)), r: rad[i] }; });
  };
  const wOf = (bones) => { const e = Object.entries(bones).slice(0, 4); while (e.length < 4) e.push(['pelvis', 0]); return [e.map(([k]) => bi(k)), e.map(([, x]) => x)]; };
  /** Banda alrededor del cuerpo: cinturones, correas y muñequeras. */
  const band = (c, ax, h, d, col, M, bones, R, th = 0.008) => {
    ax = ax.clone().normalize(); const l = slice(c, ax, R, 26, Math.abs(c.x) > 0.03 ? Math.sign(c.x) : 0), n = l.length, pos = [], nor = [], si = [], sw = [], idx = [], [bj, bw] = wOf(bones);
    for (let i = 0; i <= n; i++) { const { d: q, r } = l[i % n]; for (const [e, y] of [[0, -h], [th, -h * 0.8], [th, h * 0.8], [0, h]]) { const s = r + d + e; pos.push(c.x + q.x * s + ax.x * y, c.y + q.y * s + ax.y * y, c.z + q.z * s + ax.z * y); nor.push(q.x, q.y, q.z); si.push(...bj); sw.push(...bw); } }
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { const p = i * 4 + k; idx.push(p, p + 4, p + 1, p + 1, p + 4, p + 5); }
    push(pos, nor, si, sw, idx, col, M); return l;
  };
  /** Pieza rígida sujeta a un hueso. */
  const rigid = (g, col, M, bone) => { g = g.index ? g : g; if (!g.attributes.normal) g.computeVertexNormals(); const n = g.attributes.position.count, si = [], sw = [], k = bi(bone); for (let i = 0; i < n; i++) { si.push(k, 0, 0, 0); sw.push(1, 0, 0, 0); } push([...g.attributes.position.array], [...g.attributes.normal.array], si, sw, g.index ? [...g.index.array] : [...Array(n).keys()], col, M); };
  const Y = new THREE.Vector3(0, 1, 0), SID = [['_l', 1], ['_r', -1]], tY = (t) => hipY + (neckY - hipY) * t, core = (t) => { const y = tY(t); let z0 = 9, z1 = -9; for (let i = 0; i < body.n; i++) if (zone[i][0] === 'torso' && Math.abs(O[i * 3 + 1] - y) < 0.05 && Math.abs(O[i * 3]) < 0.06) { z0 = Math.min(z0, O[i * 3 + 2]); z1 = Math.max(z1, O[i * 3 + 2]); } return new THREE.Vector3(0, y, z0 < 9 ? (z0 + z1) / 2 : jv('spine_02').z); };
  const mid = (p, q, t) => p.clone().lerp(q, t), dir = (p, q) => q.clone().sub(p).normalize(), shoulderPad = (s, k, r, col, M, layers = 1, drop = 0.35) => { const p = jv('upperarm' + s); for (let q = 0; q < layers; q++) rigid(new THREE.SphereGeometry(r * (1 - q * 0.08), 12, 6, 0, 6.2832, 0, 1.45).scale(1.05, 0.8, 1.15).rotateZ(-k * (drop + q * 0.42)).translate(p.x + k * (0.012 + q * 0.03), p.y + 0.005 - q * 0.035, p.z), q % 2 ? dark(col, 0.8) : col, M, 'upperarm' + s); };
  const belt = (t, col, M, buckle = gold) => { const c = core(t), l = band(c, Y, 0.024, 0.016, col, M, { pelvis: 0.5, spine_01: 0.5 }, { torso: [-0.3, 0.6] }); let f = 0; for (const e of l) if (e.d.z > 0.95) f = Math.max(f, e.r); rigid(new THREE.BoxGeometry(0.055, 0.045, 0.012).translate(0, c.y, c.z + f + 0.026), buckle, METAL, 'pelvis'); for (const s of [-1, 1]) { const e = l.find((q) => q.d.x * s > 0.9) || l[0]; rigid(new THREE.BoxGeometry(0.05, 0.085, 0.08).translate(s * (e.r + 0.036), c.y - 0.04, c.z + 0.02), dark(c1, 0.75), LEATHER, 'pelvis'); } };
  const strapX = (col) => { const c = core(0.62); band(c, new THREE.Vector3(0.62, 0.78, 0.05), 0.019, 0.016, col, LEATHER, { spine_02: 0.4, spine_03: 0.6 }, { torso: [-0.1, 1.02] }); };
  const hem = (s) => band(mid(jv('lowerarm' + s), jv('hand' + s), 0.86), dir(jv('lowerarm' + s), jv('hand' + s)), 0.02, 0.012, dark(c2, 0.8), LEATHER, { ['lowerarm' + s]: 1 }, { arm: [1, 2.05] });
  const suit = W.suit !== 'none';

  if (!suit) {
    /* Torso */
    if (W.torso === 'cloth') { shell({ torso: [0.02, 0.99], arm: [-1, 0.62] }, 0.013, c1, CLOTH, { flare: 0.9 }); belt(0.17, dark(c2, 0.6), LEATHER); }
    if (W.torso === 'leather') { shell({ torso: [0.0, 0.985], arm: [-1, 0.2] }, 0.013, c1, LEATHER, { paint: (i, z) => (Math.abs(O[i * 3]) < 0.035 || z[1] > 0.93 ? dark(c1, 0.6) : c1) }); shell({ arm: [0.05, 0.9] }, 0.009, c2, CLOTH, { flare: 0.6 }); belt(0.15, dark(c1, 0.45), LEATHER); strapX(dark(c1, 0.45)); if (!over) for (const [s, k] of SID) shoulderPad(s, k, 0.076, dark(c1, 0.8), LEATHER, 2, 0.5); }
    if (W.torso === 'fur') { shell({ torso: [-0.03, 0.99], arm: [-1, 1.55] }, 0.03, c1, FUR, { lump: 0.008, flare: 0.3 }); belt(0.17, dark(c2, 0.5), LEATHER); const c = core(0.985); rigid(new THREE.TorusGeometry(0.115, 0.045, 7, 16).rotateX(Math.PI / 2 - 0.25).scale(1.25, 1, 1).translate(c.x, c.y + 0.01, c.z), dark(c2, 1.15), FUR, 'spine_03'); for (const [s, k] of SID) shoulderPad(s, k, 0.098, c2, FUR, 1, 0.4); }
    if (W.torso === 'plate') { shell({ arm: [0.0, 1.95] }, 0.008, dark(c1, 0.7), CLOTH); shell({ torso: [0.02, 0.98] }, 0.02, steel, METAL, { paint: (i, z) => (z[1] > 0.88 || Math.abs(z[1] - 0.32) < 0.04 ? c1 : steel) }); belt(0.13, dark(c1, 0.6), LEATHER); for (const [s, k] of SID) { shoulderPad(s, k, 0.09, steel, METAL, 3, 0.4); shell({ arm: [1.12, 1.9] }, 0.018, steel, METAL, { keep: true }); break; } shoulderPad('_r', -1, 0.112, steel, METAL, 3, 0.25); }
    /* Piernas */
    if (W.legs === 'cloth') shell({ leg: [-2, 1.88], torso: [-1, 0.2] }, 0.013, c2, CLOTH, { flare: 0.7 });
    if (W.legs === 'leather') { shell({ leg: [-2, 1.9], torso: [-1, 0.2] }, 0.01, dark(c2, 0.75), LEATHER); for (const [s] of SID) { band(mid(jv('thigh' + s), jv('calf' + s), 0.42), dir(jv('thigh' + s), jv('calf' + s)), 0.018, 0.012, dark(c1, 0.5), LEATHER, { ['thigh' + s]: 1 }, { leg: [0, 1.05] }); rigid(new THREE.SphereGeometry(0.058, 10, 6, 0, 6.2832, 0, 1.4).rotateX(1.5).scale(1, 1.15, 0.7).translate(jv('calf' + s).x, jv('calf' + s).y + 0.01, jv('calf' + s).z + 0.034), dark(c1, 0.8), LEATHER, 'calf' + s); } }
    if (W.legs === 'fur') shell({ leg: [-2, 1.7], torso: [-1, 0.2] }, 0.024, c1, FUR, { lump: 0.006 });
    if (W.legs === 'plate') { shell({ leg: [-2, 1.95], torso: [-1, 0.2] }, 0.008, dark(c1, 0.6), CLOTH); shell({ leg: [0.28, 0.86] }, 0.019, steel, METAL, { keep: true }); shell({ leg: [1.1, 1.92] }, 0.019, steel, METAL, { keep: true }); for (const [s] of SID) rigid(new THREE.SphereGeometry(0.066, 10, 6, 0, 6.2832, 0, 1.4).rotateX(1.5).scale(1, 1.2, 0.8).translate(jv('calf' + s).x, jv('calf' + s).y + 0.01, jv('calf' + s).z + 0.034), steel, METAL, 'calf' + s); }
    if (W.legs === 'kilt' || W.torso === 'cloth') { // faldellín o vuelo de la túnica
      const c = core(0.1), l = slice(c, Y, { torso: [-0.5, 0.5], leg: [-2, 0.4] }, 28), n = l.length, len = W.legs === 'kilt' ? 0.36 : 0.2, pos = [], nor = [], si = [], sw = [], idx = [], K = W.legs === 'kilt';
      for (let i = 0; i <= n; i++) for (let k = 0; k <= 4; k++) { const { d, r } = l[i % n], t = k / 4, s = r + 0.02 + t * (K ? 0.075 : 0.055) + (i % 2) * 0.012 * t, w = clamp(t * 0.75, 0, 0.75), L1 = clamp(0.5 + d.x * 1.6, 0, 1); pos.push(c.x + d.x * s, c.y + 0.02 - len * t, c.z + d.z * s); nor.push(d.x, 0.15, d.z); si.push(bi('pelvis'), bi('thigh_l'), bi('thigh_r'), 0); sw.push(1 - w, w * L1, w * (1 - L1), 0); }
      for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) { const p = i * 5 + k; idx.push(p, p + 1, p + 5, p + 1, p + 6, p + 5); }
      push(pos, nor, si, sw, idx, K ? (i) => (Math.floor(i / 5) % 4 < 2 ? c2 : dark(c2, 0.7)) : c1, K ? LEATHER : CLOTH);
      if (K && W.torso !== 'cloth') belt(0.12, dark(c1, 0.5), LEATHER);
    }
    if (W.torso === 'leaves' || W.legs === 'leaves') { // traje de camuflaje
      const R = {}; if (W.torso === 'leaves') { R.torso = [0, 0.99]; R.arm = [-1, 1.85]; } if (W.legs === 'leaves') { R.leg = [-2, 1.88]; R.torso = [R.torso ? -1 : -1, R.torso ? 0.99 : 0.2]; }
      const g1 = new THREE.Color(0.09, 0.13, 0.04), at = shell(R, 0.014, g1, CLOTH), r = seeded(9, 9), pos = [], nor = [], si = [], sw = [], idx = [], tone = [];
      for (let q = 0; q < 620; q++) { const i = at[(r() * at.length) | 0], x = O[i * 3], y = O[i * 3 + 1], z = O[i * 3 + 2], nx = N[i * 3], ny = N[i * 3 + 1], nz = N[i * 3 + 2], s = 0.035 + r() * 0.05, g = r() * 6.28, k = pos.length / 3, tx = Math.cos(g) * 0.5, tz = Math.sin(g) * 0.5, c = new THREE.Color().setRGB(0.1 + r() * 0.13, 0.16 + r() * 0.17, 0.03 + r() * 0.04);
        for (const [e, f, h] of [[0, 0, 0.012], [0.5, 0.45, 0.03], [-0.5, 0.45, 0.03], [0, 1.15, 0.045]]) { pos.push(x + nx * (0.012 + h) + tz * e * s * 2 + tx * f * s, y + ny * (0.012 + h) - f * s * 0.95, z + nz * (0.012 + h) - tx * e * s * 2 + tz * f * s); nor.push(nx, ny * 0.6 + 0.4, nz); for (let c4 = 0; c4 < 4; c4++) { si.push(body.J[i * 4 + c4]); sw.push(body.K[i * 4 + c4]); } tone.push(c); }
        idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
      push(pos, nor, si, sw, idx, (i) => tone[i], LEAF);
    }
    if (!W.shoes) {
      if (W.feet === 'boots') { shell({ leg: [1.42, 9] }, 0.014, dark(c1, 0.62), LEATHER, { flare: 0.6 }); for (const [s] of SID) band(mid(jv('calf' + s), jv('foot' + s), 0.56), dir(jv('calf' + s), jv('foot' + s)), 0.02, 0.02, dark(c2, 0.8), LEATHER, { ['calf' + s]: 1 }, { leg: [1, 2.1] }); }
      if (W.feet === 'fur') shell({ leg: [1.3, 9] }, 0.026, c2, FUR, { lump: 0.006 });
      if (W.feet === 'plate') shell({ leg: [1.72, 9] }, 0.018, steel, METAL);
    }
  }
  if (W.hands === 'wraps') for (const [s] of SID) { shell({ arm: [1.45, 2.12] }, 0.006, dark(c2, 1.1), CLOTH, { keep: true }); hem(s); if (s === '_l') { hem('_r'); break; } }
  if (W.hands === 'gloves') shell({ arm: [1.55, 9] }, 0.007, dark(c1, 0.7), LEATHER, { flare: 1.2 });
  if (W.hands === 'plate') { shell({ arm: [1.5, 2.3] }, 0.016, steel, METAL, { keep: true, flare: 0.7 }); shell({ arm: [1.9, 9] }, 0.006, dark(c1, 0.6), LEATHER); }

  /* Cabeza */
  const top = J.top, eye = J.eyeL, hc = new THREE.Vector3(0, (top.y + eye.y) / 2 + 0.005, 0); let zf = -9, zb = 9, hw = 0; for (let i = 0; i < body.n; i++) if (zone[i][0] === 'head' && O[i * 3 + 1] > eye.y - 0.02) { zf = Math.max(zf, O[i * 3 + 2]); zb = Math.min(zb, O[i * 3 + 2]); if (O[i * 3 + 1] > eye.y + 0.035) hw = Math.max(hw, Math.abs(O[i * 3])); }
  hc.z = (zf + zb) / 2 - 0.008; const hd = (zf - zb) / 2, hh = top.y - eye.y, dome = (e, cut, y = 0) => new THREE.SphereGeometry(1, 22, 12, 0, 6.2832, 0, cut).scale(hw + e, hh * 0.86 + e, hd + e).translate(hc.x, eye.y + hh * 0.24 + y, hc.z);
  if (W.head === 'helmet') { rigid(dome(0.026, 1.62), steel, METAL, 'head'); rigid(new THREE.TorusGeometry(1, 0.075, 6, 26).rotateX(Math.PI / 2).scale(hw + 0.026, 0.14, hd + 0.026).translate(hc.x, eye.y + hh * 0.22, hc.z), c1, LEATHER, 'head'); rigid(new THREE.BoxGeometry(0.022, 0.1, 0.012).translate(0, eye.y - 0.005, hc.z + hd + 0.026), steel, METAL, 'head'); for (const s of [-1, 1]) rigid(new THREE.SphereGeometry(0.058, 8, 6).scale(0.35, 1.25, 0.9).translate(s * (hw + 0.018), eye.y - 0.03, hc.z), steel, METAL, 'head'); rigid(new THREE.TorusGeometry(hh * 0.86 + 0.03, 0.014, 6, 16, 2.6).rotateY(Math.PI / 2).rotateX(-0.25).scale(1, 1, (hd + 0.03) / (hh * 0.86 + 0.03)).translate(0, eye.y + hh * 0.24, hc.z), c1, METAL, 'head'); }
  if (W.head === 'skull') { rigid(dome(0.03, 1.5), bone, CLOTH, 'head'); rigid(new THREE.SphereGeometry(1, 12, 8, 0, 6.2832, 0, 1.7).scale(hw * 0.72, 0.075, 0.115).rotateX(0.22).translate(0, eye.y + 0.045, hc.z + hd + 0.045), bone, CLOTH, 'head'); for (const s of [-1, 1]) { rigid(new THREE.ConeGeometry(0.026, 0.23, 8).translate(0, 0.115, 0).rotateZ(-s * 0.95).rotateX(-0.25).translate(s * (hw * 0.78), eye.y + hh * 0.72, hc.z), dark(bone, 0.6), CLOTH, 'head'); rigid(new THREE.SphereGeometry(0.02, 8, 6).translate(s * 0.045, eye.y + 0.075, hc.z + hd + 0.085), new THREE.Color(0.02, 0.015, 0.01), CLOTH, 'head'); for (let i = 0; i < 4; i++) rigid(new THREE.ConeGeometry(0.0085, 0.034, 5).rotateX(Math.PI).translate(s * (0.018 + i * 0.013), eye.y + 0.012 + i * 0.004, hc.z + hd + 0.14 - i * 0.024), dark(bone, 1.2), CLOTH, 'head'); } }
  if (W.head === 'crown') { const y = eye.y + hh * 0.5, k = 0.92; rigid(new THREE.CylinderGeometry(1.04, 1, 0.042, 28, 1, true).scale((hw + 0.014) * k * 1.06, 1, (hd + 0.014) * k * 1.06).rotateX(-0.12).translate(0, y, hc.z), gold, METAL, 'head'); for (let i = 0; i < 9; i++) { const g = (i / 9) * 6.2832 + 1.5708, x = Math.cos(g) * (hw + 0.012), z = Math.sin(g) * (hd + 0.012), h = i ? 0.055 : 0.085; rigid(new THREE.ConeGeometry(0.02, h, 4).translate(x, y + 0.018 + h / 2 - Math.sin(g) * -0.012, hc.z + z), gold, METAL, 'head'); rigid(new THREE.OctahedronGeometry(i ? 0.009 : 0.015).translate(x * 1.06, y + 0.004 + Math.sin(g) * 0.014, hc.z + z * 1.06), i % 2 ? new THREE.Color(0.1, 0.35, 0.7) : new THREE.Color(0.75, 0.03, 0.05), METAL, 'head'); } }
  /** Lámina de tela a partir de filas de puntos [x, y, z, peso de la cabeza]. */
  const sheet = (rows, col, low = 'spine_03') => { const pos = [], si = [], sw = [], idx = [], n = rows[0].length; for (const r of rows) for (const [x, y, z, w] of r) { pos.push(x, y, z); si.push(bi('head'), bi('neck_01'), bi(low), 0); const k = clamp(w, 0, 1), m = (1 - k) * k * 1.6; sw.push(k * (1 - m * 0.5), m * 0.5 + 0, (1 - k) * (1 - m * 0.5) + m * 0.5 * 0, 0); const q = sw.length - 4, t = sw[q] + sw[q + 1] + sw[q + 2]; for (let e = 0; e < 3; e++) sw[q + e] /= t; } for (let j = 0; j + 1 < rows.length; j++) for (let i = 0; i + 1 < n; i++) { const p = j * n + i; idx.push(p, p + n, p + 1, p + 1, p + n, p + n + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); push(pos, [...g.attributes.normal.array], si, sw, idx, col, CLOTH); };
  const nk = core(0.99), hoodC = over ? c3 : c1;
  if (W.head === 'hood') { // capucha: del borde de la cara a la nuca, y de la coronilla a los hombros
    const A0 = 2.3, W0 = hw + 0.05, T0 = top.y - eye.y + 0.05, yc = eye.y - 0.012, bot = neckY + 0.012, rows = []; for (let j = -1; j <= 13; j++) { const s = Math.max(0, j) / 13, f = Math.sqrt(Math.max(0, 1 - s ** 2.4)), row = []; for (let i = 0; i <= 26; i++) { const a = ((i / 26) * 2 - 1) * A0, up = Math.cos(a), sd = Math.sign(a), v = clamp((Math.abs(a) - Math.PI / 2) / (A0 - Math.PI / 2), 0, 1), low = Math.abs(a) > Math.PI / 2, wob = 1 + 0.035 * Math.sin(s * 11 + Math.abs(a) * 2.2), x = (low ? sd * (W0 + (0.112 - W0) * v ** 1.3) : Math.sin(a) * W0) * f * wob, y = low ? yc + (bot - yc) * v : yc + up * T0 * (0.14 + 0.86 * f) - 0.02 * s * up, zf1 = (low ? zf - 0.012 - 0.075 * v : zf - 0.012 + 0.04 * up), zb1 = low ? zb - 0.05 + (nk.z - 0.115 - zb + 0.05) * v : zb - 0.05 - 0.035 * up, z = zf1 + (zb1 - zf1) * s ** 0.85; row.push(j < 0 ? [x * 0.9, y - (low ? 0 : 0.016 * up), z - 0.03, 1 - v] : [x, y, z, 1 - v]); } rows.push(row); } sheet(rows, hoodC);
  }
  if (W.head === 'feathers') { const y = eye.y + hh * 0.42; rigid(new THREE.CylinderGeometry(1, 1, 0.034, 24, 1, true).scale(hw + 0.013, 1, hd + 0.013).rotateX(-0.1).translate(0, y, hc.z), c1, LEATHER, 'head'); for (let i = 0; i < 9; i++) { const t = (i - 4) / 4, h = 0.24 - Math.abs(t) * 0.07; rigid(new THREE.CylinderGeometry(0.016, 0.005, h, 5).scale(1, 1, 0.25).translate(0, h / 2, 0).rotateX(-0.35).rotateZ(-t * 1.05).translate(Math.sin(t * 1.4) * (hw + 0.01), y, hc.z + Math.cos(t * 1.4) * (hd + 0.005) * 0.6), i % 3 === 0 ? c2 : i % 3 === 1 ? new THREE.Color(0.75, 0.7, 0.6) : c1, CLOTH, 'head'); } }
  /* Espalda */
  const bk = core(0.72); let back = 9; for (let i = 0; i < body.n; i++) if (zone[i][0] === 'torso' && zone[i][1] > 0.35) back = Math.min(back, O[i * 3 + 2]);
  if (over) {
    const w0c = Math.abs(jv('upperarm_l').x), plate = W.torso === 'plate' || W.torso === 'fur'; if (!plate) shell({ torso: [0.7, 1.04], arm: [-1, 0.34] }, 0.03, c3, CLOTH, { keep: true, flare: 0.45, lump: 0.0035 });
    if (W.head !== 'hood') { // capucha caída sobre la espalda
      const rows = []; for (let i = 0; i <= 22; i++) { const g = ((i / 22) * 2 - 1) * 2.55, b = Math.max(0, Math.cos(g * 0.6)), r = 0.019 + 0.04 * b ** 1.7, row = []; for (let k = 0; k <= 11; k++) { const a = (k / 11) * 6.2832, q = 1 + 0.16 * Math.sin(a * 3 + g * 3.1) * b, o = Math.cos(a) * r * q, h = Math.sin(a) * r * (1 + 0.85 * b ** 3) * q, R = 0.098 + 0.012 * Math.abs(Math.sin(g)); row.push([Math.sin(g) * (R + o), neckY + 0.018 + h - 0.052 * b ** 4 - 0.03 * (1 - b), nk.z - Math.cos(g) * (R * 0.92 + o) - 0.022 * b ** 3, 0.12]); } rows.push(row); } sheet(rows, dark(c3, 0.92));
    }
    { const f = core(0.93); let zf2 = -9; for (let i = 0; i < body.n; i++) if (zone[i][0] === 'torso' && Math.abs(O[i * 3 + 1] - f.y) < 0.03 && Math.abs(O[i * 3]) < 0.03) zf2 = Math.max(zf2, O[i * 3 + 2]); rigid(new THREE.CylinderGeometry(0.021, 0.024, 0.012, 14).rotateX(1.35).translate(0, f.y, zf2 + 0.042), gold, METAL, 'spine_03'); rigid(new THREE.SphereGeometry(0.011, 9, 6).scale(1, 1, 0.6).translate(0, f.y + 0.001, zf2 + 0.049), new THREE.Color(0.35, 0.02, 0.03), METAL, 'spine_03'); }
    if (cloth) { let rw = 0; for (let i = 0; i < body.n; i++) if (zone[i][0] === 'torso' && zone[i][1] > 0.45 && zone[i][1] < 0.8) rw = Math.max(rw, Math.abs(O[i * 3])); const m = core(0.6), s2 = jv('spine_02'); cape = { w: w0c * 1.02, y: neckY - 0.012, len: neckY - 0.14, back, rw: rw + 0.02, rd: m.z - back + 0.045, cz: m.z - s2.z, k: 1, c1: c3, trim: dark(c3, 0.72), M: CLOTH, joints: { sp3: jv('spine_03').clone(), sp2: s2.clone(), hip: hipY } }; }
    else {
      const n = 10, m = 9, pos = [], nor = [], si = [], sw = [], idx = [], w0 = Math.abs(jv('upperarm_l').x), y0 = neckY + 0.02, len = y0 - 0.16;
      for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const u = (i / n) * 2 - 1, t = j / m, w = w0 * (0.92 + 0.55 * t); pos.push(u * w, y0 - len * t - u * u * 0.045 * (1 - t), back - 0.035 - 0.11 * Math.sin(Math.min(1, t * 1.4) * 1.57) + u * u * 0.075 * (1 - t * 0.4) + Math.sin(u * 9) * 0.016 * t); nor.push(u * 0.4, 0.15, -1); const k = smooth(0.1, 0.75, t); si.push(bi('spine_03'), bi('pelvis'), u > 0 ? bi('thigh_l') : bi('thigh_r'), 0); sw.push(1 - k, k * (1 - 0.35 * t), k * 0.35 * t, 0); }
      for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const p = j * (n + 1) + i; idx.push(p, p + 1, p + n + 1, p + 1, p + n + 2, p + n + 1); }
      push(pos, nor, si, sw, idx, (i) => (Math.floor(i / (n + 1)) >= m - 1 ? dark(c3, 0.7) : c3), CLOTH); for (const s of [-1, 1]) rigid(new THREE.SphereGeometry(0.02, 8, 6).translate(s * w0 * 0.55, neckY - 0.02, bk.z + 0.08), gold, METAL, 'spine_03');
    }
  }
  if (W.back === 'pack') { rigid(new THREE.BoxGeometry(0.27, 0.34, 0.15, 3, 3, 2).translate(0, bk.y - 0.05, back - 0.09), c1, LEATHER, 'spine_03'); rigid(new THREE.CylinderGeometry(0.058, 0.058, 0.34, 12).rotateZ(Math.PI / 2).translate(0, bk.y + 0.165, back - 0.085), c2, CLOTH, 'spine_03'); for (const s of [-1, 1]) { rigid(new THREE.BoxGeometry(0.1, 0.12, 0.05).translate(s * 0.07, bk.y - 0.1, back - 0.185), dark(c1, 0.75), LEATHER, 'spine_03'); rigid(new THREE.TorusGeometry(0.012, 0.004, 5, 8).translate(s * 0.07, bk.y - 0.09, back - 0.213), gold, METAL, 'spine_03'); } strapX(dark(c1, 0.6)); }
  if (W.back === 'quiver') { rigid(new THREE.CylinderGeometry(0.052, 0.04, 0.46, 10, 1, true).rotateZ(-0.42).translate(0.03, bk.y - 0.02, back - 0.06), c1, LEATHER, 'spine_03'); for (let i = 0; i < 5; i++) rigid(new THREE.CylinderGeometry(0.004, 0.004, 0.2, 4).translate((i % 3) * 0.018 - 0.018, 0.3, (i % 2) * 0.02 - 0.01).rotateZ(-0.42).translate(0.03, bk.y - 0.02, back - 0.06), i % 2 ? c2 : new THREE.Color(0.75, 0.7, 0.6), CLOTH, 'spine_03'); strapX(dark(c1, 0.6)); }
  /* Barba larga y cresta */
  const hair = lin(L.hairc);
  if (L.beard === 'long') { const m = J.mouth, g = new THREE.SphereGeometry(1, 12, 9).scale(0.05, 0.085, 0.036), p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) < 0) { p.setX(i, p.getX(i) * (1 + p.getY(i) * 5)); p.setZ(i, p.getZ(i) * (1 + p.getY(i) * 3)); } g.computeVertexNormals(); rigid(g.translate(0, m.y - 0.078, m.z - 0.022), dark(hair, 0.95), FUR, 'head'); }
  if (L.hair === 'mohawk') { const list = []; for (let i = 0; i < 13; i++) { const g = -0.75 + (i / 12) * 2.75, h = 0.075 * Math.sin((i / 12) * 2.6 + 0.35) + 0.018; list.push(new THREE.ConeGeometry(0.021, h * 1.6, 5).scale(0.75, 1, 1.5).translate(0, h * 0.7, 0).rotateX(-g).translate(0, eye.y + hh * 0.2 + Math.cos(g) * hh * 0.78, hc.z - Math.sin(g) * hd * 0.97)); } rigid(mergeGeometries(list), hair, FUR, 'head'); }
  return { geometry: out.length ? mergeGeometries(out) : null, hide, cape };
}

/* ---------- Montaje ---------- */
/** Crea una persona. `lod` = versión ligera para habitantes. `cloth` = la capa se mueve de verdad. */
export function createHuman(look, lod = false, cloth = false) {
  const root = new THREE.Group(), bones = H.bones.map((n) => { const b = new THREE.Bone(); b.name = n; return b; }), byName = Object.fromEntries(bones.map((b) => [b.name, b]));
  H.parent.forEach((p, i) => (p < 0 ? root : bones[p]).add(bones[i]));
  const mats = { skin: skinMat(), eye: eyeMat(), brow: hairMat(T.brow, true), hair: hairMat(null), wear: wearMat() }, meshes = {}, me = { root, bones: byName, meshes, look: null, height: 1.8, joints: null, set, dispose };
  let skeleton = null;
  function put(k, g, m, shadow = true) {
    let o = meshes[k];
    if (!g) { if (o) { o.visible = false; } return; }
    if (!o) { o = meshes[k] = new THREE.SkinnedMesh(g, m); o.frustumCulled = false; o.castShadow = shadow; o.receiveShadow = true; o.layers.enable(1); root.add(o); } else { o.geometry.dispose(); o.geometry = g; o.material = m; }
    o.visible = true; return o;
  }
  function set(L) {
    me.look = L = cleanLook(L); const P = shape(L), F = L.sex < 0.5, bk = lod ? 'bodyL' : F ? 'bodyF' : 'bodyM', body = part(bk), O = fit(body, P);
    let low = 1e9; for (let i = 1; i < O.length; i += 3) low = Math.min(low, O[i]);
    for (let i = 1; i < P.length; i += 3) P[i] -= low; for (let i = 1; i < O.length; i += 3) O[i] -= low;
    const J = H.joints.map((l) => { const v = new THREE.Vector3(); for (const i of l) v.add(new THREE.Vector3().fromArray(P, i * 3)); return v.divideScalar(l.length); });
    H.extra.forEach((n, i) => { J[n] = J[H.bones.length + i]; });
    const N = normals(O, body.idx, body.map), D = dress(L, body, O, N, J, P, cloth), suit = L.wear.suit !== 'none' ? part(L.wear.suit) : null, shoes = L.wear.shoes ? part('shoes') : null;
    for (const s of [suit, shoes]) if (s && !lod) for (const i of (F ? s.hideF : s.hideM) || []) D.hide[i] = 1;
    H.parent.forEach((p, i) => { bones[i].position.copy(J[i]); if (p >= 0) bones[i].position.sub(J[p]); bones[i].quaternion.identity(); });
    const piece = (k) => { const p = part(k), o = fit(p, P); return geo(p, o, normals(o, p.idx, p.map)); };
    put('body', geo(body, O, N, D.hide), mats.skin); put('eyes', piece('eyes'), mats.eye, false);
    { // cejas y pestañas comparten lámina
      const a = piece('brow' + ['001', '004', '007', '010'][L.brow]), b = piece('lashes'), U = (g, x, y, w, h) => { const u = g.attributes.uv.clone(); for (let i = 0; i < u.count; i++) u.setXY(i, x + u.getX(i) * w, y + u.getY(i) * h); g.setAttribute('uv', u); return g; };
      put('brow', mergeGeometries([U(a, L.brow * 0.25, 0.5, 0.25, 0.5), U(b, 0, 0, 0.25, 0.5)]), mats.brow, false);
    }
    const cover = ['helmet', 'hood'].includes(L.wear.head), h3 = H.parts[L.hair] && !cover ? L.hair : null; put('hair', h3 && piece(h3), mats.hair); if (h3) mats.hair.u.tH.value = T['h_' + h3];
    put('wear', D.geometry, mats.wear); put('suit', suit && piece(L.wear.suit), suit && (cache['m' + L.wear.suit] ||= clothMat(T['c_' + L.wear.suit]))); put('shoes', shoes && piece('shoes'), shoes && (cache.mshoes ||= clothMat(T.c_shoes)));
    const u = mats.skin.u; u.tD.value = F ? T.skinF : T.skinM; u.tK.value = F ? T.maskF : T.maskM; u.uSkin.value.copy(lin(L.skin)); u.uCloth.value.copy(lin(L.under)); u.uHair.value.copy(lin(L.hairc)); u.uPaint.value.copy(lin(L.paintc)); u.uEye.value.set(0, J.eyeL.y, J.eyeL.z); u.uLim.value.x = J[H.bones.indexOf('upperarm_l')].x + 0.02;
    u.uK2.value.set(L.hair === 'none' ? 0 : L.hair === 'buzz' || L.hair === 'mohawk' ? 0.78 : 0.9, { none: 0, stubble: 0.42, short: 0.85, long: 0.95 }[L.beard], PAINTS.findIndex(([k]) => k === L.paint), 0);
    mats.eye.u.uIris.value.copy(lin(L.eye)); mats.hair.u.uHair.value.copy(lin(L.hairc)); mats.brow.u.uHair.value.copy(lin(L.hairc));
    root.updateMatrixWorld(true); const inv = root.matrixWorld.clone().invert(), was = root.matrixWorld.clone(); root.matrixWorld.identity(); // enlace en postura de reposo
    const bi2 = bones.map((b, i) => new THREE.Matrix4().makeTranslation(-J[i].x, -J[i].y, -J[i].z)); root.matrixWorld.copy(was); void inv;
    skeleton?.dispose(); skeleton = new THREE.Skeleton(bones, bi2); for (const k in meshes) { meshes[k].bind(skeleton, new THREE.Matrix4()); }
    me.joints = J; me.height = J.top.y; me.eyeY = J.eyeL.y; me.eyeZ = J.eyeL.z; root.updateMatrixWorld(true); me.rest?.(); me.cape?.dispose(); me.cape = D.cape ? createCape(me, D.cape, (cache.cape ||= wearMat(true))) : null;
    return me;
  }
  function dispose() { for (const k in meshes) meshes[k].geometry.dispose(); me.cape?.dispose(); skeleton?.dispose(); root.removeFromParent(); }
  set(look);
  return me;
}
