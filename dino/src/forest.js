import * as THREE from 'three';
import { mats, tex, FAR } from './materials.js';
import { SKY, SKY_GLSL, env } from './env.js';
import { MAP, TERRAIN_GLSL, groundY } from './terrain.js';
import { BIOMES } from './places.js';
import { wrapAngle } from './math.js';

/* Bosque lejano: cada árbol es una imagen de su propio modelo, colocada por la tarjeta gráfica. */
const LIST = ['kapok', 'jungle', 'palm', 'oak', 'pine', 'acacia', 'baobab', 'mangrove'];
const MIX = { selva: [1, 1, 1, 1, 2, 1, 1, 0], bosque: [3, 3, 3, 4, 3, 4, 3, 4], sabana: [5, 5, 5, 6, 5, 5, 5, 5], desierto: [2, 2, 2, 2, 2, 2, 2, 2], pantano: [7, 7, 7, 7, 0, 7, 7, 1], nieve: [4, 4, 4, 4, 4, 4, 4, 4], volcan: [4, 4, 3, 4, 4, 4, 3, 4], laderas: [4, 4, 3, 4, 3, 4, 4, 3], costa: [2, 2, 2, 2, 2, 1, 2, 2] };

/** Retrata cada árbol de lado y desde arriba. */
function bake(renderer, KINDS) {
  const rt = new THREE.WebGLRenderTarget(1024, 512, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), cam = new THREE.OrthographicCamera(), scene = new THREE.Scene(), size = [], el = 1.0;
  rt.texture.anisotropy = 4;
  const auto = renderer.autoClear, was = renderer.getRenderTarget(), cc = new THREE.Color(), ca = renderer.getClearAlpha(), tm = renderer.toneMapping; renderer.getClearColor(cc); renderer.autoClear = false; renderer.toneMapping = THREE.NoToneMapping;
  renderer.setRenderTarget(rt); renderer.setClearColor(0x1c2a12, 0); renderer.clear();
  LIST.forEach((k, i) => {
    const box = new THREE.Box3(), parts = KINDS[k].make(undefined).map(([m, g]) => { g.computeBoundingBox(); box.union(g.boundingBox); return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: mats[m].map, vertexColors: true, alphaTest: 0.4, side: THREE.DoubleSide })); });
    scene.add(...parts); const W = Math.max(box.max.x, -box.min.x, box.max.z, -box.min.z), H = box.max.y;
    const up = H * Math.cos(el) + 2 * W * Math.sin(el); size.push(W, H, up);
    for (const [row, a, h, mid] of [[0, 0.12, H, H / 2], [1, el, up, H / 2]]) {
      cam.left = -W; cam.right = W; cam.top = h / 2; cam.bottom = -h / 2; cam.near = 0; cam.far = 400; cam.position.set(0, mid + Math.sin(a) * 150, Math.cos(a) * 150); cam.lookAt(0, mid, 0); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
      rt.viewport.set(i * 128, row * 256, 128, 256); rt.scissor.copy(rt.viewport); rt.scissorTest = true; renderer.setRenderTarget(rt); renderer.render(scene, cam);
    }
    scene.remove(...parts); for (const p of parts) { p.material.dispose(); p.geometry.dispose(); }
  });
  rt.scissorTest = false; rt.viewport.set(0, 0, 1024, 512); renderer.setRenderTarget(was); renderer.setClearColor(cc, ca); renderer.autoClear = auto; renderer.toneMapping = tm;
  return { tex: rt.texture, size };
}

export function createForest(scene, renderer, KINDS) {
  const b = bake(renderer, KINDS), sz = []; for (let i = 0; i < 8; i++) sz.push(new THREE.Vector3(b.size[i * 3], b.size[i * 3 + 1], b.size[i * 3 + 2]));
  const mix = BIOMES.flatMap((z) => { const m = MIX[z.id]; return [new THREE.Vector4(...m.slice(0, 4)), new THREE.Vector4(...m.slice(4))]; });
  const rings = [{ S: 11, n: 38, i: 9, near: FAR - 14, near2: FAR, far: 372, far2: 414, grow: 1.12 }, { S: 31, n: 48, i: 11, near: 352, near2: 398, far: 1300, far2: 1480, grow: 1.75 }], parts = [];
  for (const R of rings) {
    const by = Array.from({ length: 8 }, () => []);
    for (let j = -R.n; j <= R.n; j++) for (let i = -R.n; i <= R.n; i++) { const d = Math.hypot(i, j); if (d > R.n || d < R.i - 1.5) continue; by[((Math.floor((Math.atan2(i, j) + Math.PI) / (Math.PI / 4)) % 8) + 8) % 8].push(i, j); }
    const mat = new THREE.ShaderMaterial({
      uniforms: { tA: { value: b.tex }, uSz: { value: sz }, uMix: { value: mix }, uS: { value: R.S }, uR: { value: new THREE.Vector4(R.near, R.near2, R.far, R.far2) }, uGrow: { value: R.grow }, ...MAP },
      vertexShader: `attribute vec2 aI; uniform sampler2D uVeg; uniform vec3 uSz[8]; uniform vec4 uMix[${mix.length}]; uniform float uS, uGrow; uniform vec4 uR; varying vec2 vU; varying vec3 vT; varying float vH, vE; varying highp vec3 vP; ${TERRAIN_GLSL}
        float h1(highp vec2 p) { highp vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
        void main() {
          highp vec2 c = floor(cameraPosition.xz / uS) + aI; float a = h1(c), e = h1(c + 17.3), f = h1(c - 9.1); highp vec2 q = (c + .5 + (vec2(a, e) - .5) * .92) * uS;
          vec4 g = texture2D(uVeg, mapUV(q)); gl_Position = vec4(2., 2., 2., 1.); if (g.r < f + .02) return;
          highp vec3 p = vec3(q.x, groundY(q) - .4, q.y), w = p - cameraPosition; float d = length(w); w /= d;
          float s = smoothstep(uR.x, uR.y, d) * (1. - smoothstep(uR.z, uR.w, length(w.xz) * d)); if (s < .02) return;
          int z = int(g.g * 255. / 25. + .5) * 2, k = int(h1(c + 41.7) * 7.999); vec4 m = uMix[z + k / 4]; int kk = k - (k / 4) * 4; float sp = kk == 0 ? m.x : kk == 1 ? m.y : kk == 2 ? m.z : m.w;
          vec3 S = uSz[int(sp)] * (.82 + .42 * e) * s; float top = step(.4 + .2 * a, -w.y), sx = a > .5 ? 1. : -1.;
          vec3 rt = normalize(vec3(-w.z, 0., w.x)), up = top > .5 ? normalize(cross(rt, w)) : vec3(0., 1., 0.); if (top > .5 && up.y < 0.) up = -up;
          p.y += S.y * .5; p += rt * position.x * S.x * uGrow + up * position.y * (top > .5 ? S.z : S.y) * .5 * mix(1., uGrow, .35);
          vU = vec2((sp + .5 + position.x * sx * .49) / 8., (top + .5 + position.y * .49) * .5); vH = position.y * .5 + .5; vE = top;
          vT = mix(vec3(.72, .86, .8), vec3(1.25, 1.12, .8), f) * mix(vec3(1.), vec3(1.55, 1.12, .7), lookAt(q).b * .75) * mix(1.12, .74, g.b); vP = p;
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); vS2 = lookAt(q).g;
        }`.replace('varying float vH, vE;', 'varying float vH, vE, vS2;'),
      fragmentShader: `uniform sampler2D tA; varying vec2 vU; varying vec3 vT; varying float vH, vE, vS2; varying highp vec3 vP; ${SKY_GLSL}
        void main() {
          vec4 t = texture2D(tA, vU); if (t.a < .4) discard; vec3 w = vP - cameraPosition; float d = length(w); w /= d; vec3 rt = normalize(vec3(-w.z, 0., w.x)); float x = fract(vU.x * 8.) * 2. - 1.;
          vec3 n = normalize(rt * x * 1.1 + vec3(0., .35 + .8 * vH, 0.) - w * .65), c = t.rgb / max(t.a, .4) * vT; c = mix(c, vec3(.74, .8, .88), smoothstep(.15, .7, vS2) * smoothstep(.2, .9, vH) * .8);
          c *= (uAmb * (.55 + .45 * n.y) * mix(.5, 1.05, vH) + uLit * (max(dot(n, uDir), 0.) * .85 + .12) * mix(.6, 1.05, vH)) + uLit * pow(max(dot(w, uDir), 0.), 4.) * .5 * vH;
          vec2 f = airOf(w, d); gl_FragColor = vec4(mix(c, airColor(w, f), f.x), 1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`, side: THREE.DoubleSide });
    by.forEach((list, k) => {
      const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('aI', new THREE.InstancedBufferAttribute(new Float32Array(list), 2)); g.instanceCount = list.length / 2;
      const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.layers.enable(1); scene.add(m); parts.push({ m, a: (k + 0.5) * (Math.PI / 4) - Math.PI, far: R !== rings[0] });
    });
  }
  return {
    on: true, wide: true, atlas: b.tex,
    /** Solo se dibujan los sectores que mira la cámara. */
    update(yaw, half, pitch) { for (const p of parts) p.m.visible = this.on && !env.inside && (this.wide || !p.far) && (pitch < -0.75 || Math.abs(wrapAngle(p.a - yaw)) < half + 0.42 + Math.max(0, -pitch) * 0.7); },
  };
}
