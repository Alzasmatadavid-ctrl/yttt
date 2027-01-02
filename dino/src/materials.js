import * as THREE from 'three';
import { MAP, TERRAIN_GLSL } from './terrain.js';
import { SKY, SKY_GLSL } from './env.js';
import { archTex, loadArch } from './arch.js';
import grass from '../textures/grass.webp?url';
import grassN from '../textures/grass_n.webp?url';
import dirt from '../textures/dirt.webp?url';
import rock from '../textures/rock.webp?url';
import rockN from '../textures/rock_n.webp?url';
import bark from '../textures/bark.webp?url';
import barkN from '../textures/bark_n.webp?url';
import wood from '../textures/wood.webp?url';
import woodN from '../textures/wood_n.webp?url';
import skin from '../textures/skin.webp?url';
import clouds from '../textures/clouds.webp?url';
import puff from '../textures/puff.webp?url';
import smoke from '../textures/smoke.webp?url';
import tuft from '../textures/tuft.webp?url';
import brick from '../textures/brick.webp?url';
import brickN from '../textures/brick_n.webp?url';
import pine from '../textures/pine.webp?url';
import palm from '../textures/palm.webp?url';
import fern from '../textures/fern.webp?url';
import crown from '../textures/crown.webp?url';
import banana from '../textures/banana.webp?url';
import vine from '../textures/vine.webp?url';
import leafy from '../textures/leafy.webp?url';

const COLOR = { grass, dirt, rock, bark, wood, brick, smoke, tuft, puff, pine, palm, fern, crown, banana, vine, leafy };
const DATA = { grassN, rockN, barkN, woodN, brickN, skin, clouds };
export const tex = {};

const HOJAS = ['pine', 'palm', 'fern', 'tuft', 'crown', 'banana', 'vine', 'leafy'], CORTE = 0.4;
/** Versiones de lejos de una hoja. Cada una conserva la misma superficie de hoja que la original: sin esto, al alejarse los huecos se cierran y el árbol parece una mancha maciza. */
function leafMips(t) {
  const im = t.image, W = im.naturalWidth || im.width, H = im.naturalHeight || im.height, c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }); c.width = W; c.height = H; g.drawImage(im, 0, 0); const d = g.getImageData(0, 0, W, H).data, out = [im]; let w = W, h = H, n = 0, k = 0; const m = [0, 0, 0]; let a = new Float32Array(W * H * 4);
  for (let i = 0; i < d.length; i += 4) { const q = d[i + 3] / 255; a[i + 3] = q; for (let j = 0; j < 3; j++) a[i + j] = d[i + j] * d[i + j] * q; if (q > CORTE) { n++; for (let j = 0; j < 3; j++) m[j] += d[i + j]; } } const base = n / (W * H); for (let j = 0; j < 3; j++) m[j] /= n || 1;
  while (w > 1 || h > 1) {
    const nw = Math.max(1, w >> 1), nh = Math.max(1, h >> 1), b = new Float32Array(nw * nh * 4), hist = new Uint32Array(257); for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) { const o = (y * nw + x) * 4, x1 = Math.min(w - 1, x * 2 + 1), y1 = Math.min(h - 1, y * 2 + 1), A = (y * 2 * w + x * 2) * 4, B = (y * 2 * w + x1) * 4, C = (y1 * w + x * 2) * 4, D = (y1 * w + x1) * 4; for (let j = 0; j < 4; j++) b[o + j] = (a[A + j] + a[B + j] + a[C + j] + a[D + j]) / 4; hist[Math.round(b[o + 3] * 256)]++; }
    let T = 256, s = 0; const want = base * nw * nh; while (T > 1 && s + hist[T] < want) s += hist[T--]; k = Math.min(4, CORTE / Math.max(0.02, T / 256)); const q = new ImageData(nw, nh), e = q.data; for (let i = 0; i < b.length; i += 4) { const v = b[i + 3]; for (let j = 0; j < 3; j++) e[i + j] = v > 0.004 ? Math.sqrt(b[i + j] / v) : m[j]; e[i + 3] = Math.min(255, v * k * 255); } out.push(q); a = b; w = nw; h = nh;
  }
  t.mipmaps = out; t.generateMipmaps = false; t.needsUpdate = true;
}
export async function loadTextures() {
  const l = new THREE.TextureLoader();
  const one = async (k, uri, space) => {
    const t = await l.loadAsync(uri);
    t.colorSpace = space;
    t.wrapS = t.wrapT = ['pine', 'palm', 'fern', 'puff', 'smoke', 'tuft', 'crown', 'banana', 'vine', 'leafy'].includes(k) ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
    t.anisotropy = 4; if (HOJAS.includes(k)) leafMips(t);
    tex[k] = t;
  };
  await Promise.all([
    loadArch(),
    ...Object.entries(COLOR).map(([k, u]) => one(k, u, THREE.SRGBColorSpace)),
    ...Object.entries(DATA).map(([k, u]) => one(k, u, THREE.NoColorSpace)),
  ]);
}

/* ---------- Niebla: cambia con la hora, el sol y el clima, y se espesa a ras de suelo ---------- */
THREE.ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\n varying vec3 vFogDir;\n#endif';
THREE.ShaderChunk.fog_vertex = '#ifdef USE_FOG\n vFogDir = mvPosition.xyz;\n#endif';
THREE.ShaderChunk.fog_pars_fragment = `#ifdef USE_FOG\n uniform vec3 fogColor; uniform float fogNear; uniform float fogFar; varying vec3 vFogDir;\n ${SKY_GLSL}\n#endif`;
THREE.ShaderChunk.fog_fragment = `#ifdef USE_FOG
  float fogD = length(vFogDir);
  vec3 fogW = normalize((vec4(vFogDir, 0.) * viewMatrix).xyz);
  vec2 fogA = airOf(fogW, fogD); fogA.x = 1. - (1. - fogA.x) * (1. - smoothstep(fogNear, fogFar, fogD));
  gl_FragColor.rgb = mix(gl_FragColor.rgb, airColor(fogW, fogA), fogA.x);
#endif`;

/** Ruido nuboso en mosaico: R suave · G globoso · B otra capa suave. */
export function cloudNoise(S = 256) {
  const L = new Float32Array(3 * 65536); { let s = 9; for (let i = 0; i < L.length; i++) { s = (s * 16807) % 2147483647; L[i] = s / 2147483647; } }
  const val = (x, y, p, o) => { const i = Math.floor(x), j = Math.floor(y); let a = x - i, b = y - j; a = a * a * a * (a * (a * 6 - 15) + 10); b = b * b * b * (b * (b * 6 - 15) + 10); const h = (u, v) => L[(((v % p) + p) % p) * 256 + (((u % p) + p) % p) + o]; const t = h(i, j) + (h(i + 1, j) - h(i, j)) * a, w = h(i, j + 1) + (h(i + 1, j + 1) - h(i, j + 1)) * a; return t + (w - t) * b; };
  const d = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    let a = 0, b = 0, c = 0, k = 0.5, n = 0; for (let o = 0, p = 4; o < 6; o++, p *= 2, k *= 0.52) { const u = (x / S) * p, v = (y / S) * p; a += k * val(u, v, p, 0); c += k * val(u, v, p, 131072); b += k * (1 - Math.abs(2 * val(u, v, p, 65536) - 1)) ** 1.5; n += k; }
    const q = (y * S + x) * 4; d[q] = 255 * Math.min(1, Math.max(0, (a / n - 0.5) * 1.9 + 0.5)); d[q + 1] = 255 * Math.min(1, b / n * 1.15); d[q + 2] = 255 * Math.min(1, Math.max(0, (c / n - 0.5) * 1.9 + 0.5)); d[q + 3] = 255;
  }
  const t = new THREE.DataTexture(d, S, S, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
export const time = { value: 0 };
export const useTex = { value: 1 };
export const tufted = { value: 1 }; // con hierba, el suelo de entre las matas queda en sombra
export const nearFade = { value: 1 }; // a pie la cámara va más cerca
export const mats = {};
const hojas = [], frond = (o) => { const m = new THREE.MeshLambertMaterial({ alphaTest: CORTE, side: THREE.DoubleSide, vertexColors: true, ...o }); hojas.push(m); return m; };
const swap = []; // materiales cuyo mapa se quita al apagar "Texturas"

function patch(m, fn, key) {
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, SKY, MAP); fn(s); };
  m.customProgramCacheKey = () => key;
  return m;
}
export const FAR = 122; // a partir de aquí los árboles son imágenes
const FAR_FADE = `transformed *= 1. - smoothstep(${FAR - 14}., ${FAR}., distance(instanceMatrix[3].xyz, cameraPosition));`;
const NEAR_FADE = 'transformed *= smoothstep(3.0 * uNear, 6.5 * uNear, distance(instanceMatrix[3].xz, cameraPosition.xz));' + FAR_FADE;
// Los árboles grandes no encogen: se abren a puntitos solo donde tapan al personaje.
const SEE_THROUGH = `
      { vec2 sc = gl_FragCoord.xy / uRes - .5; sc.x *= uRes.x / uRes.y;
        float cut = (1. - smoothstep(.16, .34, length(sc))) * (1. - smoothstep(uCam - 2.6, uCam - 1.2, vViewPosition.z));
        cut = max(cut, 1. - smoothstep(.9, 1.5, vViewPosition.z));
        if (cut > .02) { vec2 g = mod(floor(gl_FragCoord.xy), 4.), h = mod(g, 2.), q = floor(g / 2.);
          float bayer = (mod(h.x * 2. + h.y * 3. , 4.) * 4. + mod(q.x * 2. + q.y * 3., 4.) + .5) / 16.; if (bayer < cut) discard; } }`;
export const view = { uRes: { value: new THREE.Vector2(800, 400) }, uCam: { value: 14 } };
const SEE_PARS = 'uniform vec2 uRes; uniform float uCam;\n';
const FLAT_FACE = THREE.ShaderChunk.normal_fragment_begin.replace(/gl_FrontFacing \? 1\.0 : - ?1\.0/, '1.0');

/* Nieve y ceniza se posan sobre cualquier cosa según la zona donde está. */
const DUST_V = 'varying vec3 vDust;\n', DUST_AT = `
      #ifdef USE_INSTANCING
        vec4 zone = lookAt((modelMatrix * instanceMatrix[3]).xz);
        zone *= 1. - smoothstep(290., 320., (modelMatrix * instanceMatrix[3]).y); vDust = vec3(zone.g, zone.a * step(.5, zone.a), normalize((modelMatrix * instanceMatrix * vec4(NRM, 0.)).xyz).y);
      #else
        vDust = vec3(0.);
      #endif`;
const DUST_F = (k, tip = '1.') => `
      { float up = smoothstep(-.1, .75, vDust.z + (dot(diffuseColor.rgb, vec3(.4)) - .3) * .9) * ${tip};
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * .35 + vec3(.012, .011, .011), vDust.y * ${k});
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.74, .8, .88), smoothstep(.15, .7, vDust.x) * up * ${k}); }`;

function solid(opts, key, flat = 0x555555) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0, vertexColors: true, ...opts });
  swap.push({ m, map: m.map, normalMap: m.normalMap, flat });
  const see = key === 'trunk' || key === 'wood', shrink = !see && key !== 'plain2';
  return patch(m, (s) => {
    s.uniforms.uNear = nearFade; Object.assign(s.uniforms, view);
    s.vertexShader = 'uniform float uNear;\n' + DUST_V + TERRAIN_GLSL + '\n' + s.vertexShader
      .replace('#include <begin_vertex>', `#include <begin_vertex>${DUST_AT.replace('NRM', 'normal')}\n#ifdef USE_INSTANCING\n${shrink ? NEAR_FADE : key === 'trunk' ? FAR_FADE : ''}\n#endif`);
    s.fragmentShader = SEE_PARS + DUST_V + s.fragmentShader
      .replace('#include <map_fragment>', '#include <map_fragment>' + (see ? SEE_THROUGH : ''))
      .replace('#include <color_fragment>', '#include <color_fragment>' + DUST_F('.9'))
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor *= 1. - .45 * uWet;');
  }, 'solid-' + key);
}
function leaf(map, sway, big = false, flower = false, isle = false) {
  const m = frond({ map });
  return patch(m, (s) => {
    s.uniforms.uTime = time; s.uniforms.uTex = useTex; s.uniforms.uNear = nearFade; Object.assign(s.uniforms, view);
    s.vertexShader = 'uniform float uTime, uNear; varying vec4 vFl;\n' + DUST_V + TERRAIN_GLSL + '\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>${DUST_AT.replace('NRM', 'normal')}
      #ifdef USE_INSTANCING
        vec2 ip = (modelMatrix * instanceMatrix[3]).xz;
        float w = length(position.xz) * ${sway.toFixed(3)};
        transformed.y += sin(uTime * 1.7 + ip.x * .3 + position.x) * w;
        transformed.x += sin(uTime * 1.1 + ip.y * .2 + position.y * .4) * w * .8;
        ${big ? 'float tone = fract(sin(dot(floor(ip), vec2(12.99, 78.23))) * 437.5); vColor.rgb *= mix(vec3(.72, .86, .8), vec3(1.25, 1.12, .8), tone);' + (isle ? '' : FAR_FADE) : NEAR_FADE}
        vColor.rgb = mix(vColor.rgb, vColor.rgb * vec3(1.55, 1.12, .7), zone.b * .75);
        vFl = vec4(0.);
        ${flower ? 'if (tone > .93 && zone.b < .4) vFl = vec4(fract(tone * 91.7) > .5 ? vec3(2.6, 1.9, .3) : vec3(2.3, .75, 1.7), .85);' : ''}
      #else
        vFl = vec4(0.);
      #endif`);
    s.fragmentShader = 'uniform float uTex; varying vec4 vFl;\n' + SEE_PARS + DUST_V + s.fragmentShader
      .replace('#include <normal_fragment_begin>', FLAT_FACE)
      .replace('#include <map_fragment>', '#include <map_fragment>' + (big ? SEE_THROUGH : '') + '\n if (uTex < .5) diffuseColor.rgb = vec3(.09, .15, .04) * vColor.rgb;\n diffuseColor.rgb = mix(diffuseColor.rgb, dot(diffuseColor.rgb, vec3(.5, .9, .2)) * vFl.rgb, vFl.a);')
      .replace('#include <color_fragment>', '#include <color_fragment>' + DUST_F('.8', 'smoothstep(.34, 1.02, vColor.g)'))
      .replace('#include <emissivemap_fragment>', `vec3 vd = normalize((vec4(-vViewPosition, 0.) * viewMatrix).xyz);
        /* La hoja deja pasar la luz: brilla a contraluz y nunca queda negra del todo. */
        totalEmissiveRadiance += diffuseColor.rgb * (uLit * (pow(max(dot(vd, uDir), 0.), 4.) * .8 + .05 * max(uDir.y, 0.)) + uAmb * .16);`);
  }, 'leaf-' + sway + big + flower + isle);
}

/** Arquitectura: una sola textura con 16 capas; la nieve cuaja en lo que mira al cielo y las ventanas se encienden de noche. */
/** Luces de interior: hasta cuatro lámparas u hogares cercanos (posición y fuerza). */
export const hearth = { uHear: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) } };
/* Piedra con años: churretes verticales y musgo que sube desde el suelo en las zonas húmedas. */
const MOSSY = `
      if (la < 1.5 || la == 9.) { bool top = abs(vDust.z) > .7; vec2 q = top ? vWa.xz : vec2(vWa.x + vWa.z * .83, vWa.y * 1.25); float g = texture2D(tF, q / 23.).r * .6 + texture2D(tF, q / 5.3 + .37).b * .4;
        diffuseColor.rgb *= mix(.76, 1.16, texture2D(tF, top ? q / 8.7 : vec2(q.x / 9., q.y / 74.)).b); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.68, .84, .46), smoothstep(.5, .78, g + (top ? .03 : .2 * exp(-max(vMoss.y, 0.) * .42))) * vMoss.x * .85); }`;
function arch(cut = true) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.93, metalness: 0 });
  return patch(m, (s) => {
    Object.assign(s.uniforms, view, archTex, { uTime: time }, cut ? { tF: { value: tex.fbm } } : hearth);
    s.vertexShader = (cut ? 'varying vec3 vWa; varying vec2 vMoss;\n' : 'varying vec3 vWP;\n') + 'attribute vec2 aU; attribute vec4 aC; uniform float uTime; varying vec3 vA; varying vec3 vT; varying float vFlag;\n' + DUST_V + TERRAIN_GLSL + '\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vT = aC.rgb * aC.rgb * (2. / 65025.); vFlag = floor(aC.a / 16. + .01); vA = vec3(aU, aC.a - vFlag * 16.);
      #ifdef USE_INSTANCING
        vec4 wp = modelMatrix * instanceMatrix * vec4(transformed, 1.); float wn = normalize((modelMatrix * instanceMatrix * vec4(normal.xyz, 0.)).xyz).y;
      #else
        vec4 wp = modelMatrix * vec4(transformed, 1.); float wn = normal.y;
      #endif
      vec4 zone = lookAt(wp.xz); ${cut ? 'vWa = wp.xyz; vMoss = vec2((1. - zone.g) * (1. - zone.a) * (1. - zone.b), wp.y - groundY(wp.xz));' : 'vWP = wp.xyz;'} zone *= 1. - smoothstep(290., 320., wp.y); vDust = vec3(zone.g, zone.a * step(.5, zone.a), wn);
      if (vFlag > 2.5) { float sw = sin(uTime * 2.3 + wp.x * .7 + wp.z * .5) * .5 + sin(uTime * 3.7 + wp.x * 1.9 + wp.y) * .3; transformed.x += sw * .12 * aU.y; transformed.z += sw * .16 * aU.y; }`);
    s.fragmentShader = (cut ? 'varying vec3 vWa; varying vec2 vMoss; uniform sampler2D tF;\n' : 'varying vec3 vWP; uniform vec4 uHear[4];\n') + 'uniform mediump sampler2DArray uArch; uniform mediump sampler2DArray uArchN; varying vec3 vA; varying vec3 vT; varying float vFlag;\n' + SEE_PARS + DUST_V + s.fragmentShader
      .replace('#include <map_fragment>', (cut ? SEE_THROUGH : '') + `
      float la = floor(vA.z + .5); vec3 nt = texture(uArchN, vec3(vA.xy, la)).xyz; diffuseColor.rgb = texture(uArch, vec3(vA.xy, la)).rgb * vT;${cut ? MOSSY : ''}`)
      .replace('#include <color_fragment>', DUST_F('.92', 'step(vFlag, .5)'))
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = la == 12. ? .28 : la == 13. ? .5 : .93; roughnessFactor *= 1. - .45 * uWet;')
      .replace('#include <normal_fragment_maps>', `{ vec3 ep = -vViewPosition, q0 = dFdx(ep), q1 = dFdy(ep), Nn = normal; vec2 s0 = dFdx(vA.xy), s1 = dFdy(vA.xy); vec3 q1p = cross(q1, Nn), q0p = cross(Nn, q0), Tn = q1p * s0.x + q0p * s1.x, Bn = q1p * s0.y + q0p * s1.y; float dt = max(dot(Tn, Tn), dot(Bn, Bn)), sc = dt == 0. ? 0. : inversesqrt(dt); vec2 nx = (nt.xy * 2. - 1.) * 1.15; normal = normalize(Tn * (nx.x * sc) + Bn * (nx.y * sc) + Nn * sqrt(max(.05, 1. - min(.95, dot(nx, nx))))); }`)
      .replace('#include <emissivemap_fragment>', `{ float lit = (la == 10. || la == 12.) ? smoothstep(.12, .7, nt.z) * step(.55, vT.r) : 0.; totalEmissiveRadiance += vec3(2.7, 1.2, .34) * lit * smoothstep(.25, .8, uNight + .1) * (vFlag > .5 ? 0. : 1.);
        if (vFlag > .5 && vFlag < 1.5) totalEmissiveRadiance += diffuseColor.rgb * mix(vec3(2.6, 2.7, 2.9), vec3(.1, .13, .22), uNight) + vec3(.62, .68, .74) * nt.z * (1. - uNight) * .9; if (vFlag > 1.5 && vFlag < 2.5) totalEmissiveRadiance += diffuseColor.rgb * 2.2; }${cut ? '' : ' { vec3 N = inverseTransformDirection(normal, viewMatrix), q = vec3(0.); for (int i = 0; i < 4; i++) { vec3 l = uHear[i].xyz - vWP; float d = dot(l, l); q += vec3(1., .56, .24) * uHear[i].w * (max(dot(N, l) * inversesqrt(d + .01), 0.) * .8 + .2) / (1. + d * .3); } totalEmissiveRadiance += diffuseColor.rgb * q * 1.5; diffuseColor.rgb *= .72; }'}`);
  }, 'arch-' + cut);
}

export function createMaterials() {
  tex.fbm = cloudNoise(); mats.arch = arch(true); mats.archIn = arch(false);
  const n = (v) => new THREE.Vector2(v, v);
  mats.rock = solid({ map: tex.rock, normalMap: tex.rockN, normalScale: n(1.2), roughness: 0.9 }, 'rock');
  mats.bark = solid({ map: tex.bark, normalMap: tex.barkN, normalScale: n(1.3) }, 'bark', 0x8a6f4a);
  mats.trunk = solid({ map: tex.bark, normalMap: tex.barkN, normalScale: n(1.3) }, 'trunk', 0x8a6f4a);
  mats.post = solid({ map: tex.bark, normalMap: tex.barkN, normalScale: n(1.3) }, 'wood', 0x8a6f4a);
  mats.wood = solid({ map: tex.wood, normalMap: tex.woodN, normalScale: n(1), roughness: 0.85 }, 'wood', 0x6e4c30);
  mats.stone = solid({ map: tex.rock, normalMap: tex.rockN, normalScale: n(1.2) }, 'wood');
  mats.mason = solid({ map: tex.brick, normalMap: tex.brickN, normalScale: n(1.15), roughness: 0.93 }, 'wood'); // sillares
  mats.plain = solid({ roughness: 0.6 }, 'plain');
  mats.solid = solid({ roughness: 0.75 }, 'plain2'); // color liso que no encoge de cerca
  mats.straw = solid({ map: tex.bark, normalMap: tex.barkN, normalScale: n(1.6), roughness: 1 }, 'plain2'); mats.cloth = solid({ roughness: 0.95, side: THREE.DoubleSide }, 'plain2');
  /* Ventanas: se encienden al caer la noche. */
  mats.window = patch(new THREE.MeshStandardMaterial({ color: 0x0b0a0a, roughness: 0.4 }), (s) => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vec3(2.6, 1.15, .32) * smoothstep(.25, .8, uNight + .12);'); }, 'window');
  mats.leather = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, side: THREE.DoubleSide, normalMap: tex.barkN, normalScale: n(0.35) });
  mats.glow = new THREE.MeshBasicMaterial({ vertexColors: true });
  mats.crystal = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.18, metalness: 0.1, transparent: false }), (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * (.55 + 1.1 * pow(1. - max(dot(normalize(vViewPosition), normal), 0.), 2.));');
  }, 'crystal');
  mats.pine = leaf(tex.pine, 0.02, true);
  mats.pineIsle = leaf(tex.pine, 0.02, true, false, true); mats.leafyIsle = leaf(tex.leafy, 0.012, true, false, true); mats.fernIsle = leaf(tex.fern, 0.05); mats.skyU = SKY;
  mats.trunkIsle = solid({ map: tex.bark, normalMap: tex.barkN, normalScale: n(1.3) }, 'plain2', 0x8a6f4a); mats.rockIsle = solid({ map: tex.rock, normalMap: tex.rockN, normalScale: n(1.2), roughness: 0.9 }, 'plain2');
  mats.palm = leaf(tex.palm, 0.045);
  mats.fern = leaf(tex.fern, 0.05);
  mats.crown = leaf(tex.crown, 0.012, true, true);
  mats.leafy = leaf(tex.leafy, 0.012, true);
  mats.vine = leaf(tex.vine, 0.03, true);
  mats.banana = leaf(tex.banana, 0.04);

  /* Suelo: hierba, tierra, arena, nieve, ceniza y roca según la zona y la pendiente. */
  const ground = (far) => patch(new THREE.MeshStandardMaterial({ roughness: 0.97 }), (s) => {
    Object.assign(s.uniforms, { tG: { value: tex.grass }, tD: { value: tex.dirt }, tN: { value: tex.grassN }, tR: { value: tex.rock }, tRN: { value: tex.rockN }, tF: { value: tex.fbm }, uTex: useTex, uTuft: tufted });
    s.vertexShader = 'varying highp vec3 vW; varying vec3 vN;\n' + TERRAIN_GLSL + '\n' + s.vertexShader
      .replace('#include <beginnormal_vertex>', `highp vec2 gp = (modelMatrix * vec4(position, 1.)).xz; float cs = modelMatrix[0].x, e = max(4., cs * .55);
        vec3 objectNormal = normalize(vec3(groundY(gp - vec2(e, 0.)) - groundY(gp + vec2(e, 0.)), e * 2., groundY(gp - vec2(0., e)) - groundY(gp + vec2(0., e)))); vN = objectNormal;`)
      .replace('#include <begin_vertex>', `float gh = groundY(gp); vW = vec3(gp.x, gh, gp.y); gh -= (cs - 3.) * .05; ${far === 2 ? 'vec2 gd = abs(gp - cameraPosition.xz); gh -= 500. * (1. - smoothstep(1480., 1610., max(gd.x, gd.y)));' : ''}
        vec3 transformed = vec3(position.x, gh, position.z);`);
    s.fragmentShader = (far ? '#define FAR\n' : '') + 'uniform sampler2D tG, tD, tN, tR, tRN, uVeg, tF; uniform float uTex, uTuft; varying highp vec3 vW; varying vec3 vN; float gWet, gRock; vec3 gRn;\n' + TERRAIN_GLSL + '\n' + s.fragmentShader
      .replace('#include <color_fragment>', `
        vec4 L = lookAt(vW.xz); vec4 mc = texture2D(tF, vW.xz / 420.), mf = texture2D(tF, vW.xz / 61.);
        vec3 g8 = texture2D(tG, vW.xz / 8.).rgb, wn0 = normalize(vN); float nz = g8.r - .3;
        vec3 g = (texture2D(tG, vW.xz / 4.).rgb + texture2D(tG, vW.xz / 16.).rgb) * .55 * mix(vec3(.5, .6, .34), vec3(1.34, .94, .44), L.b);
        g *= .56 + .9 * texture2D(tF, vW.xz / 23.).g; vec3 dd = texture2D(tD, vW.xz / 4.).rgb;
        vec3 soil = dd * mix(vec3(1.), g8.ggg * 2.2, .35) * vec3(.95, .82, .66);
        float rip = sin(vW.x * 1.7 + vW.z * 2.6 + sin(vW.x * .31) * 2.4 + sin(vW.z * .23) * 1.9) * .5 + .5;
        soil = mix(soil, vec3(.72, .53, .33) * (.62 + 1.15 * dd.g) * (.9 + .12 * rip), smoothstep(.35, .85, L.b));
        #ifndef FAR
        g *= mix(vec3(1.), mix(vec3(.46, .5, .4), vec3(1.), smoothstep(12., 35., distance(vW.xz, cameraPosition.xz))), uTuft);
        #endif
        g = mix(vec3(.13, .17, .05), g, uTex); soil = mix(vec3(.36, .27, .16), soil, uTex);
        float ash = smoothstep(.5, .85, L.a + nz * .4), mud = L.a * (1. - ash);
        g *= mix(vec3(1.), vec3(.62, .6, .5), mud); soil *= mix(vec3(1.), vec3(.5, .44, .38), mud * 1.6);
        vec3 col = mix(g, soil, smoothstep(.3, .7, L.r + nz * .9));
        col = mix(col, vec3(.085, .078, .078) * (.55 + 2.2 * dd.g), ash);
        /* En las cuestas asoma la roca. */
        gRock = smoothstep(.84, .68, wn0.y + nz * .3 + (mf.g - .5) * .22) * (1. - .75 * smoothstep(.4, .8, L.b) * step(vW.y, 14.));
        /* Roca en capas: dibujo fino, dibujo grande y estratos horizontales. */
        bool ax = abs(wn0.x) * (.84 + .32 * mf.r) > abs(wn0.z); vec2 q2 = ax ? vW.zy : vW.xy, qx = ax ? dFdx(vW.zy) : dFdx(vW.xy), qy = ax ? dFdy(vW.zy) : dFdy(vW.xy); const vec2 sm = vec2(1., 1.5) / 44., sl = vec2(1. / 170.);
        vec3 m3 = textureGrad(tR, q2 * sm, qx * sm, qy * sm).rgb; float mac = m3.g, st = smoothstep(.36, .64, texture2D(tF, vec2((vW.x - vW.z) / 760., vW.y / 34. + mf.r * .1)).g);
        #ifdef FAR
        vec3 rk = m3 * .72 + textureGrad(tR, q2 * sl, qx * sl, qy * sl).rgb * .5; gRn = textureGrad(tRN, q2 * sm, qx * sm, qy * sm).xyz * 2. - 1. + (textureGrad(tRN, q2 * sl, qx * sl, qy * sl).xyz * 2. - 1.) * .8;
        #else
        vec2 bw = pow(abs(wn0.xz), vec2(3.)) + 1e-4, u1 = vW.zy / 6., u2 = vW.xy / 6.; bw /= bw.x + bw.y;
        vec3 rk = (texture2D(tR, u1).rgb * bw.x + texture2D(tR, u2).rgb * bw.y) * (.52 + 1.75 * mac); gRn = (texture2D(tRN, u1).xyz * bw.x + texture2D(tRN, u2).xyz * bw.y) * 2. - 1.;
        float fn = smoothstep(22., 85., distance(vW, cameraPosition)); rk = mix(rk, m3 * 1.25, fn); gRn = mix(gRn, textureGrad(tRN, q2 * sm, qx * sm, qy * sm).xyz * 2. - 1., fn);
        #endif
        rk *= mix(.72, 1.26, st) * mix(vec3(1.1, 1.06, 1.), vec3(1.9, 1.3, .85), smoothstep(.4, .9, L.b));
        rk = mix(rk, rk * vec3(.74, .86, .52) + g * .25, smoothstep(.5, .78, mf.b + wn0.y * .22) * .75 * (1. - smoothstep(.25, .6, L.b)) * (1. - smoothstep(.05, .3, L.g))); // musgo
        col = mix(col, rk * mix(1., .5, ash), gRock);
        float snow = smoothstep(.28, .62, L.g + nz * .7) * smoothstep(.55, .78, wn0.y + nz * .2 + (mac - .3) * .55); gRock *= 1. - snow * .8;
        col = mix(col, vec3(.72, .78, .87) * (.86 + .5 * g8.g), snow);
        gWet = max(clamp((-.15 - vW.y) / .7, 0., 1.), uWet * .8 * (1. - snow) * (1. - smoothstep(.5, 1., L.b)));
        col *= mix(.74, 1.22, mc.r) * mix(.86, 1.12, mf.b) * mix(1., .52, gWet); col = mix(col, col * vec3(1.16, 1.0, .72), smoothstep(.45, .8, mc.b) * .7 * (1. - snow));
        #ifdef FAR
        { float fd = distance(vW, cameraPosition); vec4 vg = texture2D(uVeg, mapUV(vW.xz)); col = mix(col, vec3(.052, .085, .03) * (.55 + .9 * vg.b) * mix(vec3(1.), vec3(1.5, 1.1, .7), L.b), vg.r * smoothstep(900., 1700., fd) * .85 * (1. - gRock)); }
        #endif
        diffuseColor.rgb = col;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, .38, gWet * (1. - gRock * .5));')
      .replace('#include <normal_fragment_maps>', `
        #ifdef FAR
        vec3 wn = wn0;
        #else
        vec3 gn = texture2D(tN, vW.xz / 4.).xyz * 2. - 1.;
        vec3 wn = normalize(wn0 + vec3(gn.x, 0., -gn.y) * .75 * uTex);
        #endif
        { vec3 T = normalize(vec3(wn0.z + 1e-3, 0., -wn0.x)), B = cross(wn0, T); wn = normalize(mix(wn, normalize(wn0 + (T * gRn.x + B * gRn.y) * 1.15), gRock)); }
        normal = normalize((viewMatrix * vec4(wn, 0.)).xyz);`);
  }, 'ground' + far);
  mats.ground = ground(0); mats.ground1 = ground(1); mats.ground2 = ground(2);

  /* Mieses y huerta: matas en hileras que se mueven con el viento. */
  mats.crop = patch(frond({ map: tex.tuft }), (s) => {
    s.uniforms.uTime = time; s.vertexShader = 'uniform float uTime;\n' + s.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0., 1., 0.);').replace('#include <begin_vertex>', `#include <begin_vertex>
        { vec2 ip = instanceMatrix[3].xz + position.xz; float b = position.y * position.y; transformed.x += (sin(uTime * 1.7 + ip.x * .2 + ip.y * .13) * .5 + .3 + sin(uTime * 3.1 + ip.x * .9) * .14) * b * .2; transformed.z += sin(uTime * 2.2 + ip.y * .31) * b * .08; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', FLAT_FACE).replace('#include <emissivemap_fragment>', `vec3 vd = normalize((vec4(-vViewPosition, 0.) * viewMatrix).xyz);
        totalEmissiveRadiance += diffuseColor.rgb * uLit * pow(max(dot(vd, uDir), 0.), 3.) * .6;`);
  }, 'crop');
  /* Hierba: toda en la tarjeta gráfica, siempre alrededor de la cámara. */
  mats.grassAt = { value: new THREE.Vector2() };
  mats.grass = patch(frond({ map: tex.tuft }), (s) => {
    s.uniforms.uTime = time; s.uniforms.uAt = mats.grassAt;
    s.vertexShader = `uniform float uTime; uniform highp vec2 uAt; attribute vec4 aOff;\n ${TERRAIN_GLSL}\n` + s.vertexShader
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0., 1., 0.);')
      .replace('#include <color_vertex>', `#include <color_vertex>
        const highp float R = ${GRASS_R.toFixed(1)};
        highp vec2 gb = aOff.xy + floor((uAt - aOff.xy) / R + .5) * R;
        vec4 L = lookAt(gb);
        vColor.rgb *= .7 + .5 * fract(aOff.w * 7.3); vColor.r *= .74 + .5 * fract(aOff.w * 3.1);
        vColor.rgb = mix(vColor.rgb, vColor.rgb * vec3(1.95, 1.32, .8), L.b * .9);
        vColor.rgb = mix(vColor.rgb, vec3(2.2, 2.4, 2.8) * (.5 + position.y), smoothstep(.1, .5, L.g)) * (1. - .6 * L.a);`)
      .replace('#include <begin_vertex>', `
        float gy = groundY(gb), far = distance(gb, uAt);
        float k = (1. - smoothstep(R * .34, R * .5, far)) * step(L.r, .4 + aOff.w * .3) * step(L.g, .15 + aOff.w * .5) * step(L.a, .5 + aOff.w * .35) * step(${'-0.75'}, gy) * (.5 + aOff.w * .7) * (1. + .8 * L.b);
        float c = cos(aOff.z), si = sin(aOff.z);
        vec3 q = vec3(position.x * c - position.z * si, position.y, position.x * si + position.z * c) * k;
        float gv = groundY(gb + q.xz); // cada esquina se apoya en su propio punto del suelo: en cuesta, la mata no queda cortada en línea recta
        float bend = position.y * position.y;
        q.x += (sin(uTime * 1.9 + gb.x * .22 + gb.y * .1) * .5 + .25) * bend * .34 * k;
        q.z += sin(uTime * 2.6 + gb.y * .4) * bend * .1 * k;
        vec3 transformed = vec3(gb.x + q.x, gv + q.y - .03, gb.y + q.z);`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <normal_fragment_begin>', FLAT_FACE)
      .replace('#include <emissivemap_fragment>', `vec3 vd = normalize((vec4(-vViewPosition, 0.) * viewMatrix).xyz);
        totalEmissiveRadiance += diffuseColor.rgb * uLit * pow(max(dot(vd, uDir), 0.), 3.) * .65;`);
  }, 'grass');
}
export const GRASS_R = 72, COVER_R = 84;
/** Matas del sotobosque: el sombreador las coloca en el terreno y las esconde donde no toca (caminos, nieve, ceniza y arena). */
export const lush = { value: 0 }, bloomy = { value: 0 };
/** Flores: salen en manchas de un solo color, solo donde hay prado. */
export function flowerMaterial() {
  return patch(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, vertexColors: true }), (s) => {
    s.uniforms.uTime = time; s.uniforms.uAt = mats.grassAt; s.uniforms.uBloomy = bloomy;
    s.vertexShader = `uniform float uTime, uBloomy; uniform highp vec2 uAt; attribute vec4 aOff;\n ${TERRAIN_GLSL}\n` + s.vertexShader
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0., 1., 0.);')
      .replace('#include <color_vertex>', `#include <color_vertex>
        const highp float R = 62.; highp vec2 gb = aOff.xy + floor((uAt - aOff.xy) / R + .5) * R; vec4 L = lookAt(gb);
        float tint = fract(floor(sin(gb.x * .052 + 1.7) * 2. + cos(gb.y * .047) * 2.4 + 9.) * .377);
        vec3 fc = tint < .3 ? vec3(.2, .2, .72) : tint < .52 ? vec3(.86, .84, .78) : tint < .76 ? vec3(.88, .6, .07) : vec3(.5, .13, .5);
        vColor.rgb = mix(vColor.rgb, fc * (.72 + .5 * fract(aOff.w * 9.1)), step(.95, min(color.r, color.b)));`)
      .replace('#include <begin_vertex>', `
        float gy = groundY(gb), far = distance(gb, uAt), patch_ = .5 + .5 * sin(gb.x * .13 + sin(gb.y * .09) * 2.6) * cos(gb.y * .12 + 2.);
        float k = step(aOff.w, uBloomy * smoothstep(.45, .8, patch_)) * step(L.r, .3) * step(L.g, .1) * step(L.a, .2) * step(-.3, gy) * (.8 + .7 * fract(aOff.w * 5.7)) * (1. - smoothstep(R * .38, R * .5, far));
        float c = cos(aOff.z), si = sin(aOff.z); vec3 q = vec3(position.x * c - position.z * si, position.y * 1.35, position.x * si + position.z * c) * k; q.x += sin(uTime * 2.1 + gb.x) * position.y * position.y * .12 * k;
        vec3 transformed = vec3(gb.x + q.x, gy + q.y - .02, gb.y + q.z);`);
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', FLAT_FACE);
  }, 'flowers');
}
export function coverMaterial(map, id, sway = 0.05) {
  const m = frond({ map });
  return patch(m, (s) => {
    s.uniforms.uTime = time; s.uniforms.uAt = mats.grassAt; s.uniforms.uLush = lush; s.uniforms.uNear = nearFade;
    s.vertexShader = `uniform float uTime, uLush, uNear; uniform highp vec2 uAt; attribute vec4 aOff;\n ${TERRAIN_GLSL}\n` + s.vertexShader
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(normal.x * cos(aOff.z) - normal.z * sin(aOff.z), normal.y, normal.x * sin(aOff.z) + normal.z * cos(aOff.z));')
      .replace('#include <color_vertex>', '#include <color_vertex>\n float tone = fract(aOff.w * 17.3); vColor.rgb *= mix(vec3(.6, .78, .62), vec3(1.2, 1.12, .8), tone);')
      .replace('#include <begin_vertex>', `
        const highp float R = ${COVER_R.toFixed(1)}; highp vec2 gb = aOff.xy + floor((uAt - aOff.xy) / R + .5) * R; vec4 L = lookAt(gb); float gy = groundY(gb), far = distance(gb, uAt);
        float clump = .5 + .5 * sin(gb.x * .17 + ${id.toFixed(1)} + sin(gb.y * .11) * 2.1) * cos(gb.y * .15 - ${id.toFixed(1)});
        float k = step(aOff.w, uLush * (.35 + .9 * clump)) * step(L.r, .28) * step(L.g, .1) * step(L.a, .2) * step(L.b, .45) * step(-.4, gy) * (.55 + .85 * fract(aOff.w * 5.7));
        k *= (1. - smoothstep(R * .4, R * .5, far)) * smoothstep(.9 * uNear, 2.4 * uNear, distance(gb, cameraPosition.xz));
        float c = cos(aOff.z), si = sin(aOff.z), w = length(position.xz) * ${sway.toFixed(3)}; vec3 q = vec3(position.x * c - position.z * si, position.y, position.x * si + position.z * c) * k; q.y += sin(uTime * 1.6 + gb.x) * w * k;
        vec3 transformed = vec3(gb.x + q.x, groundY(gb + q.xz) + q.y - .04, gb.y + q.z);`);
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', FLAT_FACE).replace('#include <emissivemap_fragment>', `vec3 vd = normalize((vec4(-vViewPosition, 0.) * viewMatrix).xyz);
        totalEmissiveRadiance += diffuseColor.rgb * (uLit * (pow(max(dot(vd, uDir), 0.), 4.) * .8 + .05 * max(uDir.y, 0.)) + uAmb * .16);`);
  }, 'cover-' + id);
}

/** Piel de animal: escamas o pelo con relieve, vientre claro y dibujo en el lomo (franjas, manchas o liso). */
export function skinMaterial({ tint = [1, 1, 1], scale = 1, size = 1, top = 1, stripe = 0.5, gloss = 0.66, sat = 1, fur = 0, spots = 0, mark = [0.4, 0.4, 0.4], bands = 26 }) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: fur ? 0.9 : gloss });
  m.color.setRGB(...tint);
  const u = { tS: { value: tex.skin }, uTex: useTex, uK: { value: new THREE.Vector4(1 / (scale * size), sat, top, stripe) }, uF: { value: new THREE.Vector3(fur, spots, bands) }, uMark: { value: new THREE.Vector3(...mark) } };
  return patch(m, (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = 'varying vec3 vO, vON;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vO = position; vON = normal;');
    s.fragmentShader = `uniform sampler2D tS; uniform float uTex; uniform vec4 uK; uniform vec3 uF, uMark; varying vec3 vO, vON;
      vec3 scales(vec3 p, vec3 w) { return texture2D(tS, p.zy).rgb * w.x + texture2D(tS, p.xz).rgb * w.y + texture2D(tS, p.xy).rgb * w.z; }
      vec3 hash3(vec3 p) { p = fract(p * vec3(.1031, .103, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
      /* Rosetas de jaguar: anillos alrededor de puntos repartidos al azar. */
      float rosette(vec3 p) { vec3 i = floor(p), f = fract(p); float d = 9.; for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) { vec3 g = vec3(float(x), float(y), float(z)); vec3 r = g + hash3(i + g) * .8 - f; d = min(d, dot(r, r)); } d = sqrt(d); return smoothstep(.2, .27, d) * (1. - smoothstep(.36, .43, d)); }\n` + s.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 bw = pow(abs(normalize(vON)), vec3(4.)); bw /= bw.x + bw.y + bw.z;
        vec3 q = vO * uK.x;
        vec3 sc = scales(mix(q, q * vec3(2.6, 1.2, .5), uF.x), bw), big = scales(q * .23, bw);
        float hy = vO.y / uK.z;
        float band = smoothstep(.35, .75, sin(vO.z / uK.z * uF.z + big.b * 7.) * .5 + .5) * smoothstep(.4, .75, hy) * uK.w;
        if (uF.y > 0.) band = max(band, rosette(vO / uK.z * uF.y) * smoothstep(.2, .45, hy));
        diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(.3, .6, .1))), diffuseColor.rgb, uK.y);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * uMark, band);
        diffuseColor.rgb *= mix(1.35, .8, smoothstep(.2, .85, normalize(vON).y * .5 + .5));
        diffuseColor.rgb *= mix(1., mix((.45 + .75 * sc.r) * (.75 + .5 * sc.g) * (.7 + .6 * big.b), (.72 + .5 * sc.g) * (.8 + .4 * big.b), uF.x), uTex);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, clamp(roughnessFactor + .25 - sc.r * .22, .5, 1.), uTex) * (1. - .3 * uWet);')
      .replace('#include <normal_fragment_maps>', `{
        float kk = .03 * (1. - .6 * uF.x) * uTex * smoothstep(45., 14., vViewPosition.z);
        float hx = (scales((vO + dFdx(vO)) * uK.x, bw).r - sc.r) * kk, hy2 = (scales((vO + dFdy(vO)) * uK.x, bw).r - sc.r) * kk;
        vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx);
        float det = dot(sx, r1);
        vec3 gr = sign(det) * (hx * r1 + hy2 * r2);
        normal = normalize(abs(det) * normal - gr);
      }`);
  }, 'skin');
}

/** Borde suave en las hojas: solo en calidad alta y ultra (cuesta cerca de un 15 % más al dibujar un bosque). */
export function setLeafEdges(on) { for (const m of hojas) if (m.alphaToCoverage !== on) { m.alphaToCoverage = on; m.needsUpdate = true; } }
export function setTextures(on) {
  useTex.value = on ? 1 : 0;
  for (const { m, map, normalMap, flat } of swap) {
    if (!map) continue;
    m.map = on ? map : null; m.normalMap = on ? normalMap : null;
    m.color.set(on ? 0xffffff : flat);
    m.needsUpdate = true;
  }
}
