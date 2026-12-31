import * as THREE from 'three';
import { tex, time } from './materials.js';
import { SKY_GLSL, env } from './env.js';
import { MAP, TERRAIN_GLSL, groundY } from './terrain.js';
import { WATER } from './util.js';

/** Distancia aproximada al agua más cercana. */
export function waterDist(x, z, r) {
  if (groundY(x, z) < WATER) return 0;
  for (let d = 12; d <= r; d += 16) for (let a = 0, n = Math.ceil(d / 6); a < n; a++) if (groundY(x + Math.sin((a / n) * 6.283) * d, z + Math.cos((a / n) * 6.283) * d) < WATER) return d;
  return 1e9;
}
/** Agua: refleja el cielo siempre y, con "Reflejo" activado, también árboles y montañas. */
export function createWater(scene) {
  const target = new THREE.WebGLRenderTarget(320, 512, { type: THREE.HalfFloatType });
  const mirror = new THREE.PerspectiveCamera();
  mirror.layers.set(1);
  const u = { tN: { value: tex.rockN }, tR: { value: target.texture }, uTime: time, uM: { value: new THREE.Matrix4() }, uReal: { value: 0 }, uFar: { value: 132 }, ...MAP };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(7200, 7200).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: u,
    vertexShader: `uniform mat4 uM; varying highp vec3 vP; varying vec4 vR;
      void main(){ vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; vR = uM * w; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `precision highp float; uniform sampler2D tN, tR, uVeg; uniform float uTime, uReal, uFar; varying highp vec3 vP; varying vec4 vR;
      ${TERRAIN_GLSL} ${SKY_GLSL}
      void main() {
        float depth = ${WATER.toFixed(2)} - groundY(vP.xz);
        if (depth < 0. || texture2D(uVeg, mapUV(vP.xz)).a > .5) discard; /* en los cañones no hay agua, sino bruma */
        vec3 v = vP - cameraPosition; float dist = length(v); v /= dist;
        vec2 p = mod(vP.xz, 90.);
        vec2 n = (texture2D(tN, p / 9. + vec2(uTime * .035, uTime * .01)).xy + texture2D(tN, p / 15. - vec2(uTime * .02, uTime * -.017)).xy - 1.) * .42 * smoothstep(150., 10., dist) ;
        if (cameraPosition.y < ${WATER.toFixed(2)}) { /* desde dentro: un disco de cielo sobre la cabeza y el resto, espejo */
          vec3 M = normalize(vec3(n.x * 2.2, 1., n.y * 2.2)); float cu = max(dot(v, M), 0.), win = smoothstep(.58, .78, cu); vec3 up = mix(uHaze, uZen, .45) * 1.15 + uSunC * 3. * pow(max(dot(normalize(vec3(v.x * 1.33, v.y, v.z * 1.33)), uDir), 0.), 40.) + uAmb * .12;
          vec3 c = mix(subColor(vec3(v.x, .55, v.z)) * (1.25 + 1.6 * abs(n.x + n.y)), up, win); vec2 af = airOf(v, dist); gl_FragColor = vec4(mix(c, subColor(v), af.x), 1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          return;
        }
        vec3 N = normalize(vec3(n.x, 1., n.y));
        vec3 r = reflect(v, N); r.y = abs(r.y);
        vec3 refl = skyColor(r);
        if (uReal > .5) { vec2 q = vR.xy / vR.w + n * .07; refl = texture2D(tR, clamp(q, .002, .998)).rgb; }
        float f = .04 + .96 * pow(1. - max(dot(-v, N), 0.), 5.); f = clamp(f * 1.15 + .06, 0., 1.);
        vec4 L = lookAt(vP.xz); float sea = L.r * smoothstep(.2, .7, L.b);
        vec3 body = mix(mix(mix(vec3(.2, .24, .14), vec3(.16, .13, .06), L.a), vec3(.2, .62, .58), sea), mix(mix(vec3(.03, .1, .1), vec3(.05, .06, .03), L.a), vec3(.015, .12, .2), sea), smoothstep(0., mix(1.6, 5., sea), depth));
        body *= uAmb * .75 + uLit * max(uDir.y, 0.) * .8;
        vec3 c = mix(body, refl, f);
        c += uLit * 4.2 * pow(max(dot(r, uDir), 0.), 260.) * (1. - uWet * .6);
        float foam = smoothstep(.22, .0, depth + (n.x + n.y) * .35) * .5;
        c = mix(c, vec3(.8, .8, .76) * (uAmb * .8 + uLit * .6), foam);
        float a = mix(smoothstep(0., .5, depth) * .62 + .3, 1., f);
        vec2 af = airOf(v, dist); c = mix(c, airColor(v, af), af.x);
        gl_FragColor = vec4(c, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  mesh.frustumCulled = false; mesh.renderOrder = 2;
  scene.add(mesh);
  const look = new THREE.Vector3(), bias = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  const clip = new THREE.Plane(), plane = new THREE.Vector4();
  let odd = 0, ax = 1e9, az = 1e9, dist = 0;
  return {
    mesh, planar: true,
    update(x, z) {
      mesh.position.set(0, WATER, 0);
      if (Math.hypot(x - ax, z - az) > 7) { ax = x; az = z; dist = waterDist(x, z, 150); }
      mesh.visible = !env.inside;
    },
    render(renderer, camera) {
      const on = this.planar && mesh.visible && dist < 95 && !env.sub;
      u.uReal.value = on ? 1 : 0;
      if (!on || (odd ^= 1)) return;
      const e = camera.matrixWorld.elements;
      mirror.position.set(camera.position.x, 2 * WATER - camera.position.y, camera.position.z);
      mirror.up.set(e[4], -e[5], e[6]);
      look.set(-e[8], e[9], -e[10]).add(mirror.position);
      mirror.lookAt(look);
      mirror.projectionMatrix.copy(camera.projectionMatrix); mirror.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
      mirror.updateMatrixWorld(); 
      u.uM.value.copy(bias).multiply(mirror.projectionMatrix).multiply(mirror.matrixWorldInverse);
      /* Plano cercano inclinado sobre el agua: lo que está sumergido no sale en el reflejo. */
      clip.setComponents(0, 1, 0, -WATER + 0.02).applyMatrix4(mirror.matrixWorldInverse); const m = mirror.projectionMatrix.elements, c4 = plane.set(clip.normal.x, clip.normal.y, clip.normal.z, clip.constant), qx = (Math.sign(c4.x) + m[8]) / m[0], qy = (Math.sign(c4.y) + m[9]) / m[5], qw = (1 + m[10]) / m[14]; c4.multiplyScalar(2 / (c4.x * qx + c4.y * qy - c4.z + c4.w * qw)); m[2] = c4.x; m[6] = c4.y; m[10] = c4.z + 1; m[14] = c4.w; mirror.projectionMatrixInverse.copy(mirror.projectionMatrix).invert();
      const auto = renderer.shadowMap.autoUpdate, back = renderer.getRenderTarget();
      renderer.shadowMap.autoUpdate = false; mesh.visible = false;
      renderer.setRenderTarget(target); renderer.clear(); renderer.render(scene, mirror); renderer.setRenderTarget(back);
      renderer.shadowMap.autoUpdate = auto; mesh.visible = true;
    },
  };
}
