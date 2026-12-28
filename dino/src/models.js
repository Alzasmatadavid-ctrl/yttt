import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { skinMaterial } from './materials.js';
import trex from '../models/trex.glb?inline';
import frill from '../models/frill.glb?inline';
import neck from '../models/neck.glb?inline';
import trike from '../models/trike.glb?inline';
import ptero from '../models/ptero.glb?inline';
import human from '../models/human.glb?inline';

const SOURCES = { trex, frill, neck, trike, ptero, human };
const library = {};

function toBuffer(dataUri) {
  const bin = atob(dataUri.slice(dataUri.indexOf(',') + 1));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes.buffer;
}

/** Redondea un modelo de caras planas: normales suaves y, si hace falta, cada cara dividida en cuatro. */
function refine(src, levels) {
  const get = (a, i, n) => Array.from({ length: n }, (_, k) => a.getComponent(i, k));
  const A = src.attributes, idx = src.index;
  let tris = [];
  for (let i = 0; i < idx.count; i += 3) tris.push([0, 1, 2].map((k) => {
    const v = idx.getX(i + k);
    return { p: get(A.position, v, 3), c: get(A.color, v, 3), j: get(A.skinIndex, v, 4), w: get(A.skinWeight, v, 4) };
  }));
  src.computeBoundingSphere();
  const eps = 1e4 / src.boundingSphere.radius, key = (p) => p.map((x) => Math.round(x * eps)).join();
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const normals = () => {
    const sum = new Map();
    for (const t of tris) {
      a.fromArray(t[0].p); b.fromArray(t[1].p).sub(a); c.fromArray(t[2].p).sub(a); b.cross(c);
      for (const v of t) { const k = key(v.p); const n = sum.get(k); if (n) n.add(b); else sum.set(k, b.clone()); }
    }
    for (const n of sum.values()) n.normalize();
    for (const t of tris) for (const v of t) v.n = sum.get(key(v.p));
  };
  normals();
  const half = (u, v) => {
    const p = u.p.map((x, i) => (x + v.p[i]) / 2);
    // Punto medio empujado hacia la curva que marcan las normales.
    const du = p.reduce((s, x, i) => s + (x - u.p[i]) * u.n.getComponent(i), 0), dv = p.reduce((s, x, i) => s + (x - v.p[i]) * v.n.getComponent(i), 0);
    const q = p.map((x, i) => x - 0.32 * (du * u.n.getComponent(i) + dv * v.n.getComponent(i)));
    const m = {};
    for (const e of [u, v]) e.j.forEach((j, i) => { if (e.w[i]) m[j] = (m[j] || 0) + e.w[i] / 2; });
    const top = Object.entries(m).sort((x, y) => y[1] - x[1] || x[0] - y[0]).slice(0, 4), s = top.reduce((x, y) => x + y[1], 0) || 1;
    while (top.length < 4) top.push([0, 0]);
    return { p: q, c: u.c.map((x, i) => (x + v.c[i]) / 2), j: top.map((x) => +x[0]), w: top.map((x) => x[1] / s) };
  };
  for (let l = 0; l < levels; l++) {
    tris = tris.flatMap(([x, y, z]) => { const k = half(x, y), m = half(y, z), n = half(z, x); return [[x, k, n], [k, y, m], [n, m, z], [k, m, n]]; });
    normals();
  }
  const flat = tris.flat(), g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(flat.flatMap((v) => v.p), 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(flat.flatMap((v) => v.n.toArray()), 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(flat.flatMap((v) => v.c), 3));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(flat.flatMap((v) => v.j), 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(flat.flatMap((v) => v.w), 4));
  return mergeVertices(g, 1e-5);
}

export async function loadModels() {
  const loader = new GLTFLoader();
  await Promise.all(
    Object.entries(SOURCES).map(async ([name, uri]) => {
      const gltf = await loader.parseAsync(toBuffer(uri), '');
      gltf.scene.updateMatrixWorld(true);
      const height = new THREE.Box3().setFromObject(gltf.scene, true).max.y;
      const clips = {};
      for (const c of gltf.animations) clips[c.name] = c;
      let top = 1;
      gltf.scene.traverse((o) => {
        if (!o.isMesh) return;
        const n = o.geometry.index.count / 3;
        o.geometry = refine(o.geometry, name === 'human' || name === 'ptero' ? 0 : n < 450 ? 2 : 1);
        o.geometry.computeBoundingBox();
        top = o.geometry.boundingBox.max.y;
      });
      library[name] = { scene: gltf.scene, clips, height, top };
    }),
  );
}

/** Copia lista para usar de un modelo, escalada a `height` metros y con su piel. */
export function spawnModel(name, height, skin = {}) {
  const src = library[name];
  const root = new THREE.Group();
  const body = clone(src.scene);
  body.scale.multiplyScalar(height / src.height);
  root.add(body);
  const material = name === 'human'
    ? new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 })
    : skinMaterial({ scale: 1.5, ...skin, size: src.top / height, top: src.top });
  const bones = {};
  body.traverse((o) => {
    if (o.isMesh) {
      o.material = material;
      o.frustumCulled = false;
      o.castShadow = o.receiveShadow = true;
      o.layers.enable(1);
    }
    if (o.isBone) bones[o.name] = o;
  });
  return { root, body, bones, material, clips: src.clips };
}

/** Parte de una animación: solo las pistas de los huesos que cumplen `test`. */
export function subClip(clip, suffix, test) {
  return new THREE.AnimationClip(
    clip.name + suffix,
    clip.duration,
    clip.tracks.filter((t) => test(t.name.slice(0, t.name.lastIndexOf('.')))),
  );
}
