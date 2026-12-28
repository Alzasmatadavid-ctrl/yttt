import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import trex from '../models/trex.glb?inline';
import frill from '../models/frill.glb?inline';
import neck from '../models/neck.glb?inline';
import human from '../models/human.glb?inline';

const SOURCES = { trex, frill, neck, human };
const library = {};

function toBuffer(dataUri) {
  const bin = atob(dataUri.slice(dataUri.indexOf(',') + 1));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes.buffer;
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
      library[name] = { scene: gltf.scene, clips, height };
    }),
  );
}

/** Copia lista para usar de un modelo, escalada a `height` metros y teñida con `tint`. */
export function spawnModel(name, height, tint = [1, 1, 1]) {
  const src = library[name];
  const root = new THREE.Group();
  const body = clone(src.scene);
  body.scale.multiplyScalar(height / src.height);
  root.add(body);
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  material.color.setRGB(...tint);
  const bones = {};
  body.traverse((o) => {
    if (o.isMesh) {
      o.material = material;
      o.frustumCulled = false;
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
