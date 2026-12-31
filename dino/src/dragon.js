import * as THREE from 'three';
import { bytes } from './bytes.js';
import { SKY } from './env.js';
import { PAL2 } from './linajes.js';

/* Dragón: malla, huesos y piel esculpidos en tools/dragon.py. Aquí se montan, se tiñen y se animan. */
const files = import.meta.glob('../models/dragons/*.{bin,webp}', { query: '?url', import: 'default', eager: true });
const file = (n) => files[`../models/dragons/${n}`];
const lib = {}, jobs = {};
/** Lado máximo de las texturas de dragón: lo fija la calidad elegida. */
export const TEX = { max: 2048 };
const fit = (img) => { const k = TEX.max / Math.max(img.width, img.height); if (k >= 1) return img; const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, c.width, c.height); return c; };
/** Suelta de la tarjeta gráfica los linajes que no se usan. Si vuelven, se suben solos otra vez. */
export function restDragons(keep) { for (const k in lib) if (k[0] !== '$' && !keep.has(k) && !lib[k].rest) { lib[k].rest = true; lib[k].tN.dispose(); lib[k].tM.dispose(); for (const g in lib[k].geos) lib[k].geos[g].dispose(); } }
export const dragonKinds = () => Object.keys(files).filter((k) => k.endsWith('.bin')).map((k) => k.slice(18, -4));

export const hasDragon = (k) => !!lib[k];
export async function loadDragons(kinds = dragonKinds()) {
  const tl = new THREE.TextureLoader(), tex = async (n) => { const t = await tl.loadAsync(file(n)); t.image = fit(t.image); t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4; return t; };
  await Promise.all(kinds.map((k) => (jobs[k] ||= (async () => {
    const buf = await bytes(file(k + '.bin')), n = new DataView(buf).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), off = 4 + n, geos = {};
    const scale = H.hi.map((v, i) => (v - H.lo[i]) / 65535);
    for (const g in H.mesh) {
      const m = H.mesh[g], at = (T, [o, c]) => new T(buf, off + o, c), q = at(Uint16Array, m.p), P = new Float32Array(q.length);
      for (let i = 0; i < q.length; i++) P[i] = q[i] * scale[i % 3] + H.lo[i % 3];
      const G = new THREE.BufferGeometry(), nv = q.length / 3, N = new Int8Array(nv * 4), src = at(Int8Array, m.n);
      for (let i = 0; i < nv; i++) for (let c = 0; c < 3; c++) N[i * 4 + c] = src[i * 3 + c];
      G.setAttribute('position', new THREE.BufferAttribute(P, 3)); G.setAttribute('normal', new THREE.BufferAttribute(N, 4, true));
      let U = at(Uint16Array, m.u); if (m.uk > 1) U = Float32Array.from(U, (v) => (v / 65535) * m.uk);
      G.setAttribute('uv', new THREE.BufferAttribute(U, 2, m.uk === 1)); G.setAttribute('skinIndex', new THREE.BufferAttribute(at(Uint8Array, m.i), 4)); G.setAttribute('skinWeight', new THREE.BufferAttribute(at(Uint8Array, m.w), 4, true));
      G.setAttribute('aP', new THREE.BufferAttribute(at(Uint8Array, m.x), 1)); G.setIndex(new THREE.BufferAttribute(at(Uint16Array, m.t), 1)); geos[g] = G;
    }
    const [tN, tM] = await Promise.all([tex(k + '_n.webp'), tex(k + '_m.webp'), (jobs.$wing ||= tex('wing.webp').then((t) => { lib.$wing = t; }))]); lib[k] = { H, geos, tN, tM };
  })())));
}

/* ---------- Materiales ---------- */
const NOISE = `float h3(vec3 p) { p = fract(p * .3183 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float n3(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y), mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }`;
/** Color de cada individuo: se puede heredar y cambiar sin texturas nuevas. */
export const PALETTES = {
  cantilero: { base: '#47464a', back: '#2a292c', belly: '#625a50', mark: '#726c63', horn: '#8a8072', wing: '#2a2421', glow: '#9a4c22', eye: '#f0a628', rough: 0.52 },
  velo: { base: '#8f8a76', back: '#5d6654', belly: '#cbbd9c', mark: '#3c463c', horn: '#cbbfa4', wing: '#4b5a4a', glow: '#b98a3a', eye: '#7fd0a2', rough: 0.5 },
  fraguon: { base: '#6a2a1d', back: '#351511', belly: '#a0683c', mark: '#1d100e', horn: '#3a322d', wing: '#3a1610', glow: '#d2521a', eye: '#ffb01e', rough: 0.6 },
  nival: { base: '#b9c0c4', back: '#8d99a3', belly: '#e2ddd2', mark: '#5f6e7c', horn: '#6e675f', wing: '#7d8a95', glow: '#9fb4c2', eye: '#8fd8ff', rough: 0.6 },
  marejo: { base: '#2f5c60', back: '#173a44', belly: '#a9b89c', mark: '#0f242c', horn: '#8d9a86', wing: '#1f4a50', glow: '#3fa08c', eye: '#f2d24c', rough: 0.34 },
  tronal: { base: '#4b4f73', back: '#262a48', belly: '#8d88a0', mark: '#c2b6f0', horn: '#b3add0', wing: '#2b2c50', glow: '#6b58c8', eye: '#c9b4ff', rough: 0.42 },
};
Object.assign(PALETTES, PAL2);
const lin = (h) => new THREE.Color(h);
function uniforms(k, c) {
  /* a, b = tintes de plumas, cristal, coral u hojas · lum = luz propia · crack = grietas, neon = luces de la piel, vein = venas del ala, ghost = cuerpo de niebla, irid = reflejo de color. */
  const u = { uT: { value: 0 }, uA: { value: lin(c.a || c.horn) }, uB: { value: lin(c.b || c.mark) }, uLum: { value: lin(c.lum || c.glow) }, uFx: { value: new THREE.Vector4(c.crack || 0, c.neon || 0, c.vein || 0, c.ghost || 0) }, uIrid: { value: c.irid || 0 }, uGain: { value: new THREE.Vector2(c.gain || 1, c.moss || 0) }, tN2: { value: lib[k].tN }, tM2: { value: lib[k].tM }, uBase: { value: lin(c.base) }, uBack: { value: lin(c.back) }, uBelly: { value: lin(c.belly) }, uMark: { value: lin(c.mark) }, uHorn: { value: lin(c.horn) }, uWingC: { value: lin(c.wing) }, uGlow: { value: lin(c.glow) }, uEyeC: { value: lin(c.eye) }, uRough: { value: c.rough }, uHeat: { value: 0 }, uHurt: { value: 0 }, uDust: { value: 0.25 }, uScar: { value: 0 }, tW: { value: lib.$wing }, uBlink: { value: 0 }, uFold: { value: 0 } };
  return u;
}
const OWN = 'uniform vec3 uA, uB, uLum; uniform vec4 uFx; uniform float uT, uIrid; uniform vec2 uGain; float dith() { return fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))); }';
/** Piel: relieve horneado + detalle fino; vientre, lomo, marcas y brasas en la garganta. */
function skinMat(u) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.6, metalness: 0 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, SKY, u);
    s.vertexShader = 'attribute float aP; varying float vP2; varying vec2 vU; varying vec3 vO, vR;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vU = uv; vO = position; vP2 = aP; vR = normal;');
    s.fragmentShader = `uniform sampler2D tN2, tM2; uniform vec3 uBase, uBack, uBelly, uMark, uHorn, uEyeC; uniform float uRough, uHeat, uHurt, uDust, uBlink; varying float vP2; varying vec2 vU; varying vec3 vO, vR; vec3 dN, dM; float hard; ${NOISE} ${OWN} float hz2() { return smoothstep(3.2, 4.2, vO.z); }
      vec3 bumpN(vec3 p, vec3 n, vec3 t) { vec3 a = dFdx(p), b = dFdy(p); vec2 x = dFdx(vU), y = dFdy(vU); vec3 q1 = cross(b, n), q0 = cross(n, a); vec3 T = q1 * x.x + q0 * y.x, B = q1 * x.y + q0 * y.y; float d = max(dot(T, T), dot(B, B)), k = d == 0. ? 0. : inversesqrt(d); return normalize(T * (t.x * k) + B * (t.y * k) + n * t.z); }\n` + s.fragmentShader
      .replace('#include <color_fragment>', `
        dN = texture2D(tN2, vU).rgb; dM = texture2D(tM2, vU).rgb; float mouth = smoothstep(.55, .85, dM.g); dM.g = clamp(dM.g / .45, 0., 1.) * (1. - mouth); hard = mouth;
        float cav = dN.b, up = smoothstep(.1, .8, vR.y), big = n3(vO * 1.7), fine = n3(vO * 21.);
        vec3 c = mix(uBase, uBack, up * .75); c = mix(c, uMark, smoothstep(.25, .85, dM.b) * .7); c = mix(c, uBelly, dM.g * .9);
        c *= .78 + .4 * big; c *= mix(.3, 1.15, smoothstep(.1, .75, cav)); c = mix(c, c * 1.45 + .008, smoothstep(.8, 1., cav) * .5 * (1. - dM.g)); c *= .88 + .24 * fine;
        c = mix(c, vec3(.19, .165, .13), uDust * (1. - smoothstep(.1, 1.3, vO.y + big * .5)) * .75);
        c = mix(c, vec3(.15, .03, .028) * (.6 + .6 * fine), mouth);
        c *= uGain.x; if (uGain.y > 0.) c = mix(c, uA * (.35 + 1.1 * n3(vO * 9.)), uGain.y * smoothstep(.15, .75, vR.y + .5 * (big - .5)) * smoothstep(.38, .62, n3(vO * .95 + 3.)) * (1. - hz2()) );
        float nv = abs(dot(normalize(vViewPosition), normalize(vNormal))); c = mix(c, uB, uIrid * pow(1. - nv, 1.6) * (1. - mouth));
        if (uFx.w > 0.) { float al = mix(1., clamp(.40 + .8 * pow(1. - nv, 1.3) + .5 * smoothstep(2.4, 4.4, vO.z), 0., 1.) * smoothstep(-10.5, -4.5, vO.z + 2. * big) * smoothstep(-.4, 1.3, vO.y + big), uFx.w); if (dith() > al) discard; }
        diffuseColor.rgb = c;`)
      .replace('#include <normal_fragment_maps>', `{ vec2 t = (dN.rg * 2. - 1.) * .85; float f = n3(vO * 46.) - n3(vO * 46. + .35); t += vec2(f, -f) * .16; normal = bumpN(-vViewPosition, normal, vec3(t * faceDirection, sqrt(max(.04, 1. - dot(t, t))))); }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = clamp(uRough + .34 * (1. - dN.b) + .14 * dM.g - .12 * n3(vO * 6.) - .3 * hard, .22, 1.);')
      .replace('#include <aomap_fragment>', 'float ao2 = dM.r; reflectedLight.indirectDiffuse *= ao2; reflectedLight.indirectSpecular *= ao2; reflectedLight.directDiffuse *= .45 + .55 * ao2; reflectedLight.directSpecular *= ao2;')
      .replace('#include <emissivemap_fragment>', `{ vec3 vv = normalize(vViewPosition); float rim = pow(1. - max(dot(vv, normalize(vNormal) * faceDirection), 0.), 4.); vec3 rf = reflect(-vv, normal); float ry = (vec4(rf, 0.) * viewMatrix).y, fr = .03 + .36 * pow(1. - max(dot(vv, normal), 0.), 5.); vec3 sky = mix(uHaze * .6, uZen * 1.1 + uHazeS * .25, smoothstep(-.15, .6, ry)); sky = mix(vec3(dot(sky, vec3(.3, .5, .2))), sky, .45); totalEmissiveRadiance += (sky * fr * (1.25 - roughnessFactor) * smoothstep(-.35, .15, ry) * (1. - .6 * dM.g) + (uZen + uHaze) * .012 * rim) * dM.r * .75;
        totalEmissiveRadiance += vec3(3.4, .8, .12) * uHeat * (1. - dN.b) * smoothstep(.35, .9, dM.g) * smoothstep(1.8, 3.6, vO.z) * 1.4; totalEmissiveRadiance += vec3(.5, .02, .01) * uHurt;
        if (uFx.x > 0.) { float w = n3(vO * 1.15 + vec3(0., 0., uT * .05)), rv = smoothstep(.52, .66, n3(vO * .55 + 3.)), ck = max(pow(1. - smoothstep(0., .34, dN.b), 1.6) * smoothstep(.34, .8, n3(vO * .9 + 7.)) * (1. - .75 * hz2()), (1. - smoothstep(.004, .022, abs(w - .5))) * .9 * rv); totalEmissiveRadiance += uLum * uFx.x * ck * (.45 + .9 * n3(vO * 2.2 + vec3(uT * .35))) * (1. - hard) * (1. - .7 * dM.g); }
        totalEmissiveRadiance += uLum * uFx.y * smoothstep(.4, .85, dM.b) * (.55 + .45 * sin(uT * 1.7 - vO.z * .9)) * (1. - hard); totalEmissiveRadiance += uLum * uFx.w * pow(1. - max(dot(vv, normalize(vNormal) * faceDirection), 0.), 2.2) * .55; }`);
  };
  m.customProgramCacheKey = () => 'dragon-skin'; return m;
}
/** Cuerno, garra, diente, ojo, lengua, placa y dedo del ala: `aP` dice cuál es. */
function hardMat(u, two) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.5, side: two ? THREE.DoubleSide : THREE.FrontSide });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, SKY, u);
    s.vertexShader = 'attribute float aP; uniform float uFold; varying float vP2; varying vec2 vU; varying vec3 vO;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vU = uv; vO = position; vP2 = aP > 16.5 ? aP - (aP > 17.5 ? 5. : 8.) : aP > 14.5 ? (aP > 15.5 ? 13. : 9.) : aP; if (aP > 16.5 ? uFold < .55 : aP > 14.5 && uFold >= .55) transformed = vec3(0., 2., 0.);');
    s.fragmentShader = `uniform vec3 uBase, uBack, uBelly, uMark, uHorn, uEyeC, uWingC; uniform float uHeat, uHurt, uBlink; varying float vP2; varying vec2 vU; varying vec3 vO; float rg; vec3 em; ${NOISE} ${OWN}\n` + s.fragmentShader
      .replace('#include <color_fragment>', `
        vec3 c; em = vec3(0.); float k = floor(vP2 + .5), t = vU.y, g = n3(vO * 19.);
        if (k < 1.5) { c = mix(vec3(.035, .03, .027), vec3(.2, .17, .13), smoothstep(.25, 1., t)) * (.7 + .5 * n3(vec3(vU.x * 26., t * 3., 1.))); rg = .3; }
        else if (k < 2.5) { float ring = .78 + .22 * sin(t * 62. + g * 2.5); c = mix(uBack * 1.3 + .012, uHorn, smoothstep(.05, .75, t)) * ring * (.65 + .5 * n3(vec3(vU.x * 22., t * 5., 3.))); rg = .46; }
        else if (k < 3.5) { c = mix(vec3(.34, .25, .13), vec3(.74, .68, .53), smoothstep(.05, .6, t)) * (.75 + .3 * g); rg = .26; }
        else if (k < 4.5) { vec2 q = vU * 2. - 1.; float d = length(q), sl = abs(q.x) * (2.6 + 5. * abs(q.y)); if (vU.x > 2.) { d = 2.; sl = 2.; } float ir = (1. - smoothstep(.64, .74, d)); c = mix(vec3(.05, .035, .03), uEyeC * (.35 + .75 * n3(vec3(q * 14., 2.))) * (1.25 - d) * (.35 + .65 * smoothstep(.70, .46, d)), ir) * smoothstep(.14, .3, sl); rg = .08; em = uEyeC * ir * smoothstep(.14, .3, sl) * .22; float lid = step(1. - uBlink * 2., q.y); c = mix(c, uBase * .6, lid); em *= 1. - lid; }
        else if (k < 5.5) { c = vec3(.27, .06, .06) * (.7 + .4 * g); rg = .38; }
        else if (k < 6.5) { c = mix(uBack * 1.2, uHorn * .55, smoothstep(.3, 1., t)) * (.5 + .7 * n3(vO * vec3(24., 9., 24.))); rg = .7; }
        else if (k < 7.5) { c = mix(uBase, uBack, .5) * (.55 + .7 * n3(vec3(vU.x * 9., t * 42., 1.))); rg = .62; }
        else if (k < 8.5) { c = mix(mix(uBack, uBase, .4), uBelly, smoothstep(.1, .9, t)) * (.6 + .6 * n3(vec3(vU.x * 14., t * 3., vO.z * 9.))); rg = .92; }
        else if (k < 9.5) { float r = abs(vU.x - .5) * 2.; c = mix(mix(uA, uWingC, smoothstep(.3, 0., t) * .7), uB, smoothstep(.45, 1., t + .22 * r)); c *= .80 + .12 * sin(t * 74. + r * 22.) + .34 * (n3(vec3(vU.x * 5., t * 9., vO.z * 2.)) - .5) - .22 * smoothstep(.55, 1., r); c = mix(c, c * .5 + uHorn * .2, smoothstep(.10, .03, r)); c = mix(c, uLum * .7, uIrid * pow(1. - abs(dot(normalize(vViewPosition), normalize(vNormal))), 1.5)); rg = .6; }
        else if (k < 10.5) { float f = pow(1. - abs(dot(normalize(vViewPosition), normalize(vNormal))), 1.6), g2 = n3(vO * 3.1 + vec3(0., t * 2., 0.)); c = mix(uA, uB, clamp(t * .75 + (g2 - .5) * .8, 0., 1.)) * (.5 + .6 * g2); em = uLum * (.05 + .5 * f) * (.5 + .5 * t) * .8; rg = .1; }
        else if (k < 11.5) { c = mix(uA, uB, smoothstep(.1, .95, t)) * (.5 + .85 * n3(vO * 15.)); rg = .82; }
        else if (k > 13.5) { c = mix(uBack, uBase, .55) * min(uGain.x * .30, .95) * (.62 + .7 * n3(vO * 15.)) * (.35 + .65 * smoothstep(.0, .35, t)); rg = .55; }
        else if (k > 12.5) { float r = abs(vU.x - .5) * 2.; c = mix(mix(uBack, uBase, smoothstep(.0, .5, t)), uMark, smoothstep(.55, 1., t + .2 * r)) * uGain.x * (.84 + .10 * sin(t * 48. + r * 17.) + .4 * (n3(vec3(vU.x * 4., t * 7., vO.z * 3.)) - .5) - .25 * smoothstep(.5, 1., r)); c = mix(c, c * .6, smoothstep(.10, .03, r) * .6); rg = .75; }
        else { c = uLum * .35; em = uLum * (1.25 + .45 * sin(uT * 2.3 + vO.z)) * (.55 + .6 * t); rg = .3; }
        if (uFx.w > 0. && (k < .5 || k > 4.5 || k < 3.5)) { float al = mix(1., .72 * smoothstep(-10.5, -4.5, vO.z + g) * smoothstep(-.3, 1., vO.y), uFx.w); if (dith() > al) discard; em += uLum * .06 * uFx.w; }
        diffuseColor.rgb = c;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = rg;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += em + vec3(.5, .02, .01) * uHurt * step(vP2, 2.5);');
  };
  m.customProgramCacheKey = () => 'dragon-hard'; return m;
}
/** Membrana: deja pasar la luz del sol, con venas, pliegues y bordes gastados. */
function wingMat(u) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.55, side: THREE.DoubleSide, alphaTest: 0.5 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, SKY, u);
    s.vertexShader = 'varying vec2 vU; varying vec3 vO;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vU = uv; vO = position;');
    s.fragmentShader = `uniform sampler2D tW; uniform vec3 uWingC, uGlow, uBase; uniform float uScar, uFold; varying vec2 vU; varying vec3 vO; vec3 dW; ${NOISE} ${OWN}\n` + s.fragmentShader
      .replace('#include <color_fragment>', `
        dW = texture2D(tW, vU).rgb; /* r = grosor y venas, g = pliegues, b = borde */
        float a = dW.b, sc = 0.; if (uScar > .5 && vO.x > 0. && vU.x < .5) { float l = abs(vU.y - .66 - .22 * (vU.x - .25) - .014 * sin(vU.x * 23.)); sc = (1. - smoothstep(.004, .016, l)) * smoothstep(.03, .12, vU.x) * (1. - smoothstep(.36, .47, vU.x)); a = min(a, smoothstep(.2, .3, l * 60. + abs(vU.x - .27) * 14.)); dW.r = max(dW.r, sc); }
        diffuseColor.rgb = mix(uWingC, uBase * .7, dW.r * .7) * (.55 + .6 * dW.g) * (.75 + .4 * n3(vO * 2.6)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.2, .13, .11), sc * .8); if (vU.x > .5 && vU.y > mix(1.01, -.01, smoothstep(.45, .97, uFold))) discard; if (uFx.w > 0. && dith() > mix(1., .28 + .5 * dW.r + .3 * n3(vO * 1.4 + uT * .1), uFx.w)) discard; diffuseColor.a = a;`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += uLum * uFx.z * smoothstep(.5, .95, dW.r) * (.55 + .45 * sin(uT * 1.6 - vU.y * 5.)) + uLum * uFx.w * .05;')
      .replace('#include <normal_fragment_maps>', `{ float e = (texture2D(tW, vU + vec2(.0014, 0.)).g - dW.g) * 3., f = (texture2D(tW, vU + vec2(0., .0014)).g - dW.g) * 3.; vec3 a = dFdx(-vViewPosition), b = dFdy(-vViewPosition); a /= max(length(a), 1e-6); b /= max(length(b), 1e-6); normal = normalize(normal - a * e - b * f + 1e-5); }`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        #if NUM_DIR_LIGHTS > 0
        { vec3 L = directionalLights[0].direction; float back = max(dot(-normal, L), 0.), hot = pow(max(dot(-normalize(vViewPosition), L), 0.), 5.); float thin = (1. - dW.r * .82) * (.55 + .5 * dW.g);
          reflectedLight.directDiffuse += uGlow * directionalLights[0].color * (back * .42 + hot * .5) * thin * .32; reflectedLight.indirectDiffuse += uGlow * (uZen + uHaze) * .055 * thin; }
        #endif`);
  };
  m.customProgramCacheKey = () => 'dragon-wing'; return m;
}

/* ---------- Montaje ---------- */
/** Crea un dragón. `size` multiplica su tamaño adulto; `pal` cambia sus colores. */
export function createDragon(kind, { size = 1, pal = {}, scar = false } = {}) {
  lib[kind].rest = false; const { H, geos } = lib[kind], root = new THREE.Group(), body = new THREE.Group(), u = uniforms(kind, { ...(PALETTES[kind] || PALETTES.cantilero), ...pal }); u.uScar.value = scar ? 1 : 0;
  const bones = H.bones.map((n) => { const b = new THREE.Bone(); b.name = n; return b; }), B = Object.fromEntries(bones.map((b) => [b.name, b])), rest = {};
  H.parent.forEach((p, i) => { const j = H.joints[i], q = p < 0 ? [0, 0, 0] : H.joints[p]; bones[i].position.set(j[0] - q[0], j[1] - q[1], j[2] - q[2]); (p < 0 ? body : bones[p]).add(bones[i]); rest[H.bones[i]] = new THREE.Vector3(...j); });
  root.add(body); body.scale.setScalar(size);
  const skeleton = new THREE.Skeleton(bones, H.joints.map((j) => new THREE.Matrix4().makeTranslation(-j[0], -j[1], -j[2]))), mats = { skin: skinMat(u), hard: hardMat(u, H.plumas), wing: wingMat(u) }, M = {};
  const add = (k, g, m, shadow = true) => { const o = new THREE.SkinnedMesh(geos[g], m); o.frustumCulled = false; o.castShadow = shadow; o.receiveShadow = true; o.layers.enable(1); o.bind(skeleton, new THREE.Matrix4()); body.add(o); M[k] = o; return o; };
  for (let i = 0; i < 3; i++) if (geos['body' + i]) add('body' + i, 'body' + i, mats.skin).visible = !i;
  for (let i = 0; i < 3; i++) if (geos['hard' + i]) add('hard' + i, 'hard' + i, mats.hard).visible = !i;
  if (geos.skin) add('skin', 'skin', mats.wing); mats.wing.shadowSide = THREE.DoubleSide;
  if (H.twin) for (const n of ['head', 'jaw', ...Array.from({ length: H.necks }, (_, i) => 'neck' + (i + 1))]) { B[n] = B[n + '_l']; rest[n] = rest[n + '_l'].clone().setX(0); } // el resto del juego habla con «la cabeza»
  return { kind, H, root, body, bones: B, rest, u, meshes: M, size, lod(n) { for (const k in M) { const l = +k.slice(-1); if (l >= 0) M[k].visible = l === n; } }, dispose() { for (const m of Object.values(mats)) m.dispose(); skeleton.dispose(); root.removeFromParent(); } };
}
