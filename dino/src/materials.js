import * as THREE from 'three';
import { TERRAIN_GLSL } from './util.js';
import grass from '../textures/grass.webp?inline';
import grassN from '../textures/grass_n.webp?inline';
import dirt from '../textures/dirt.webp?inline';
import rock from '../textures/rock.webp?inline';
import rockN from '../textures/rock_n.webp?inline';
import bark from '../textures/bark.webp?inline';
import barkN from '../textures/bark_n.webp?inline';
import wood from '../textures/wood.webp?inline';
import woodN from '../textures/wood_n.webp?inline';
import skin from '../textures/skin.webp?inline';
import clouds from '../textures/clouds.webp?inline';
import puff from '../textures/puff.webp?inline';
import pine from '../textures/pine.webp?inline';
import palm from '../textures/palm.webp?inline';
import fern from '../textures/fern.webp?inline';

const COLOR = { grass, dirt, rock, bark, wood, puff, pine, palm, fern };
const DATA = { grassN, rockN, barkN, woodN, skin, clouds };
export const tex = {};

export async function loadTextures() {
  const l = new THREE.TextureLoader();
  const one = async (k, uri, space) => {
    const t = await l.loadAsync(uri);
    t.colorSpace = space;
    t.wrapS = t.wrapT = ['pine', 'palm', 'fern', 'puff'].includes(k) ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
    t.anisotropy = 4;
    tex[k] = t;
  };
  await Promise.all([
    ...Object.entries(COLOR).map(([k, u]) => one(k, u, THREE.SRGBColorSpace)),
    ...Object.entries(DATA).map(([k, u]) => one(k, u, THREE.NoColorSpace)),
  ]);
}

/* ---------- Luz de la tarde, común a cielo, niebla y agua ---------- */
export const SUN = new THREE.Vector3(0.62, 0.46, 0.78).normalize();
const vec = (v) => `vec3(${v.x.toFixed(5)}, ${v.y.toFixed(5)}, ${v.z.toFixed(5)})`;
export const HAZE = new THREE.Color().setRGB(0.46, 0.56, 0.64);
export const HAZE_SUN = new THREE.Color().setRGB(1.0, 0.64, 0.34);
const rgb = (c) => `vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)})`;
export const SKY_GLSL = /* glsl */ `
  const vec3 SUN = ${vec(SUN)};
  vec3 hazeColor(vec3 d) { return mix(${rgb(HAZE)}, ${rgb(HAZE_SUN)}, pow(max(dot(normalize(vec3(d.x, d.y * .5, d.z)), normalize(vec3(SUN.x, SUN.y * .5, SUN.z))), 0.), 5.) * .85); }
  vec3 skyColor(vec3 d) {
    float h = max(d.y, 0.);
    vec3 c = mix(hazeColor(d), vec3(.13, .3, .62), 1. - exp(-h * 3.4));
    float s = max(dot(d, SUN), 0.);
    return c + vec3(1., .72, .4) * (pow(s, 24.) * .35 + pow(s, 220.) * 1.1);
  }`;
export function hazeAt(dir, out) {
  const a = new THREE.Vector3(dir.x, dir.y * 0.5, dir.z).normalize(), b = new THREE.Vector3(SUN.x, SUN.y * 0.5, SUN.z).normalize();
  return out.copy(HAZE).lerp(HAZE_SUN, Math.max(0, a.dot(b)) ** 5 * 0.85);
}
// La niebla se vuelve dorada al mirar hacia el sol.
THREE.ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\n varying vec3 vFogDir;\n#endif';
THREE.ShaderChunk.fog_vertex = '#ifdef USE_FOG\n vFogDir = mvPosition.xyz;\n#endif';
THREE.ShaderChunk.fog_pars_fragment = `#ifdef USE_FOG\n uniform vec3 fogColor; uniform float fogNear; uniform float fogFar; varying vec3 vFogDir;\n ${SKY_GLSL}\n#endif`;
THREE.ShaderChunk.fog_fragment = `#ifdef USE_FOG
  float fogD = length(vFogDir);
  float fogFactor = smoothstep(fogNear, fogFar, fogD); fogFactor = 1. - (1. - fogFactor) * exp(-fogD * .0022);
  vec3 fogW = normalize((vec4(vFogDir, 0.) * viewMatrix).xyz);
  gl_FragColor.rgb = mix(gl_FragColor.rgb, hazeColor(fogW), fogFactor);
#endif`;

export const time = { value: 0 };
export const useTex = { value: 1 };
export const nearFade = { value: 1 }; // a pie la cámara va más cerca
export const mats = {};
const swap = []; // materiales cuyo mapa se quita al apagar "Texturas"

function patch(m, fn, key) { m.onBeforeCompile = fn; m.customProgramCacheKey = () => key; return m; }
const NEAR_FADE = 'transformed *= smoothstep(4.0 * uNear, 9.0 * uNear, distance(instanceMatrix[3].xz, cameraPosition.xz));';
const FLAT_FACE = THREE.ShaderChunk.normal_fragment_begin.replace(/gl_FrontFacing \? 1\.0 : - ?1\.0/, '1.0');

function solid(opts, key, flat = 0x555555) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0, vertexColors: true, ...opts });
  swap.push({ m, map: m.map, normalMap: m.normalMap, flat });
  return patch(m, (s) => {
    s.uniforms.uNear = nearFade;
    s.vertexShader = 'uniform float uNear;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n#ifdef USE_INSTANCING\n${key === 'wood' ? '' : NEAR_FADE}\n#endif`);
    if (key === 'wood') s.fragmentShader = 'uniform float uNear;\n' + s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      if (vViewPosition.z < 12.5 * uNear && mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y), 2.) < 1.) discard;
      if (vViewPosition.z < 8. * uNear) discard;`);
  }, 'solid-' + key);
}
function leaf(map, sway) {
  const m = new THREE.MeshLambertMaterial({ map, alphaTest: 0.3, side: THREE.DoubleSide, vertexColors: true });
  return patch(m, (s) => {
    s.uniforms.uTime = time; s.uniforms.uTex = useTex; s.uniforms.uNear = nearFade;
    s.vertexShader = 'uniform float uTime, uNear;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vec2 ip = instanceMatrix[3].xz;
        float w = length(position.xz) * ${sway.toFixed(3)};
        transformed.y += sin(uTime * 1.7 + ip.x * .3 + position.x) * w;
        transformed.x += sin(uTime * 1.1 + ip.y * .2 + position.y * .4) * w * .8;
        ${NEAR_FADE}
      #endif`);
    s.fragmentShader = 'uniform float uTex;\n' + s.fragmentShader
      .replace('#include <normal_fragment_begin>', FLAT_FACE)
      .replace('#include <map_fragment>', '#include <map_fragment>\n if (uTex < .5) diffuseColor.rgb = vec3(.09, .15, .04) * vColor.rgb;')
      .replace('#include <emissivemap_fragment>', `vec3 vd = normalize((vec4(-vViewPosition, 0.) * viewMatrix).xyz);
        totalEmissiveRadiance += diffuseColor.rgb * vec3(1.1, .95, .45) * pow(max(dot(vd, ${vec(SUN)}), 0.), 4.) * .9;`);
  }, 'leaf-' + sway);
}

export function createMaterials() {
  const n = (v) => new THREE.Vector2(v, v);
  mats.rock = solid({ map: tex.rock, normalMap: tex.rockN, normalScale: n(1.2), roughness: 0.9 }, 'rock');
  mats.bark = solid({ map: tex.bark, normalMap: tex.barkN, normalScale: n(1.3) }, 'bark', 0x8a6f4a);
  mats.post = solid({ map: tex.bark, normalMap: tex.barkN, normalScale: n(1.3) }, 'wood', 0x8a6f4a);
  mats.wood = solid({ map: tex.wood, normalMap: tex.woodN, normalScale: n(1), roughness: 0.85 }, 'wood', 0x6e4c30);
  mats.stone = solid({ map: tex.rock, normalMap: tex.rockN, normalScale: n(1.2) }, 'wood');
  mats.plain = solid({ roughness: 0.6 }, 'plain');
  mats.leather = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, side: THREE.DoubleSide, normalMap: tex.barkN, normalScale: n(0.35) });
  mats.pine = leaf(tex.pine, 0.02);
  mats.palm = leaf(tex.palm, 0.045);
  mats.fern = leaf(tex.fern, 0.05);

  /* Suelo: mezcla de hierba y tierra según el terreno. */
  mats.offset = { value: new THREE.Vector2() };
  mats.ground = patch(new THREE.MeshStandardMaterial({ roughness: 0.97, vertexColors: true }), (s) => {
    Object.assign(s.uniforms, { uOff: mats.offset, tG: { value: tex.grass }, tD: { value: tex.dirt }, tN: { value: tex.grassN }, uTex: useTex });
    s.vertexShader = 'uniform vec2 uOff; varying vec2 vW;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vW = position.xz + uOff;');
    s.fragmentShader = 'uniform sampler2D tG, tD, tN; uniform float uTex; varying vec2 vW;\n' + s.fragmentShader
      .replace('#include <color_fragment>', `
        vec3 g = texture2D(tG, vW / 4.).rgb * .55 + texture2D(tG, vW / 16.).rgb * .55;
        g *= vec3(.62, .74, .42);
        vec3 dd = texture2D(tD, vW / 4.).rgb * mix(vec3(1.), texture2D(tG, vW / 8.).ggg * 2.2, .35) * vec3(.95, .82, .66);
        float edge = smoothstep(.3, .7, vColor.r + (texture2D(tG, vW / 8.).r - .3) * .9);
        diffuseColor.rgb = mix(mix(vec3(.13, .17, .05), g, uTex), mix(vec3(.36, .27, .16), dd, uTex), edge) * vColor.g;
        diffuseColor.rgb *= mix(1., .5, vColor.b);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, .45, vColor.b);')
      .replace('#include <normal_fragment_maps>', `
        vec3 gn = texture2D(tN, vW / 4.).xyz * 2. - 1.;
        vec3 wn = normalize((vec4(normal, 0.) * viewMatrix).xyz);
        wn = normalize(wn + vec3(gn.x, 0., -gn.y) * .75 * uTex);
        normal = normalize((viewMatrix * vec4(wn, 0.)).xyz);`);
  }, 'ground');

  /* Hierba: toda en la tarjeta gráfica, siempre alrededor de la cámara. */
  mats.grassAt = { value: new THREE.Vector2() };
  mats.grass = patch(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, vertexColors: true }), (s) => {
    s.uniforms.uTime = time; s.uniforms.uAt = mats.grassAt;
    s.vertexShader = `uniform float uTime; uniform highp vec2 uAt; attribute vec4 aOff;\n ${TERRAIN_GLSL}\n` + s.vertexShader
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0., 1., 0.);')
      .replace('#include <color_vertex>', '#include <color_vertex>\n vColor.rgb *= .75 + .5 * fract(aOff.w * 7.3); vColor.r *= .85 + .6 * fract(aOff.w * 3.1);')
      .replace('#include <begin_vertex>', `
        const highp float R = ${GRASS_R.toFixed(1)};
        highp vec2 b = aOff.xy + floor((uAt - aOff.xy) / R + .5) * R;
        float far = distance(b, uAt);
        float k = (1. - smoothstep(R * .32, R * .5, far)) * step(dirtAt(b), .45 + aOff.w * .3) * (.55 + aOff.w * .75);
        float c = cos(aOff.z), si = sin(aOff.z);
        vec3 q = vec3(position.x * c - position.z * si, position.y, position.x * si + position.z * c) * k;
        float bend = position.y * position.y;
        q.x += (sin(uTime * 1.9 + b.x * .22 + b.y * .1) * .5 + .25) * bend * .34 * k;
        q.z += sin(uTime * 2.6 + b.y * .4) * bend * .1 * k;
        vec3 transformed = vec3(b.x + q.x, groundY(b) + q.y - .04, b.y + q.z);`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <normal_fragment_begin>', FLAT_FACE)
      .replace('#include <emissivemap_fragment>', `vec3 vd = normalize((vec4(-vViewPosition, 0.) * viewMatrix).xyz);
        totalEmissiveRadiance += diffuseColor.rgb * vec3(1.1, .95, .4) * pow(max(dot(vd, ${vec(SUN)}), 0.), 3.) * .7;`);
  }, 'grass');
}
export const GRASS_R = 84;

/** Piel de reptil: escamas con relieve, vientre claro y franjas en el lomo. */
export function skinMaterial({ tint = [1, 1, 1], scale = 1, size = 1, top = 1, stripe = 0.5, gloss = 0.66, sat = 1 }) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: gloss });
  m.color.setRGB(...tint);
  const u = { tS: { value: tex.skin }, uTex: useTex, uK: { value: new THREE.Vector4(1 / (scale * size), sat, top, stripe) } };
  return patch(m, (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = 'varying vec3 vO, vON;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vO = position; vON = normal;');
    s.fragmentShader = `uniform sampler2D tS; uniform float uTex; uniform vec4 uK; varying vec3 vO, vON;
      vec3 scales(vec3 p, vec3 w) { return texture2D(tS, p.zy).rgb * w.x + texture2D(tS, p.xz).rgb * w.y + texture2D(tS, p.xy).rgb * w.z; }\n` + s.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 bw = pow(abs(normalize(vON)), vec3(4.)); bw /= bw.x + bw.y + bw.z;
        vec3 sc = scales(vO * uK.x, bw), big = scales(vO * uK.x * .23, bw);
        float hy = vO.y / uK.z;
        float band = smoothstep(.35, .75, sin(vO.z / uK.z * 26. + big.b * 7.) * .5 + .5) * smoothstep(.45, .8, hy) * uK.w;
        diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(.3, .6, .1))), diffuseColor.rgb, uK.y);
        diffuseColor.rgb *= 1. - band * .6;
        diffuseColor.rgb *= mix(1.35, .8, smoothstep(.2, .85, normalize(vON).y * .5 + .5));
        diffuseColor.rgb *= mix(1., (.45 + .75 * sc.r) * (.75 + .5 * sc.g) * (.7 + .6 * big.b), uTex);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, clamp(roughnessFactor + .25 - sc.r * .22, .5, 1.), uTex);')
      .replace('#include <normal_fragment_maps>', `{
        float kk = .03 * uTex * smoothstep(45., 14., vViewPosition.z);
        float hx = (scales((vO + dFdx(vO)) * uK.x, bw).r - sc.r) * kk, hy2 = (scales((vO + dFdy(vO)) * uK.x, bw).r - sc.r) * kk;
        vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx);
        float det = dot(sx, r1);
        vec3 gr = sign(det) * (hx * r1 + hy2 * r2);
        normal = normalize(abs(det) * normal - gr);
      }`);
  }, 'skin');
}

export function setTextures(on) {
  useTex.value = on ? 1 : 0;
  for (const { m, map, normalMap, flat } of swap) {
    if (!map) continue;
    m.map = on ? map : null; m.normalMap = on ? normalMap : null;
    m.color.set(on ? 0xffffff : flat);
    m.needsUpdate = true;
  }
}
