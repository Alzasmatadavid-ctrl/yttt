import * as THREE from 'three';
import { HAZE, SKY_GLSL, SUN, hazeAt, tex, time } from './materials.js';
import { clamp, seeded } from './util.js';

/** Cielo con nubes, sierra y volcán humeante. Todo acompaña a la cámara. */
export function createSky(scene) {
  const g = new THREE.Group();
  const dome = new THREE.Mesh(new THREE.SphereGeometry(520, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false,
    uniforms: { tC: { value: tex.clouds }, uTime: time },
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform sampler2D tC; uniform float uTime; varying vec3 d; ${SKY_GLSL}
      void main() {
        vec3 v = normalize(d); vec3 c = skyColor(v);
        if (v.y > .02) {
          vec2 p = v.xz / (v.y + .22);
          vec3 k = texture2D(tC, p * .13 + vec2(uTime * .0012, 0.)).rgb;
          float a = k.r * smoothstep(.02, .22, v.y) * .85, s = pow(max(dot(v, SUN), 0.), 4.);
          c = mix(c, mix(vec3(.42, .47, .58), vec3(1.05, .97, .88) + vec3(.7, .35, .08) * s, k.g), a);
        }
        float sd = dot(v, SUN); c += vec3(9., 6.5, 3.6) * smoothstep(.9993, .9997, sd);
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  dome.renderOrder = -10;
  g.add(dome);

  /* Montañas: relieve real con luz y bruma ya calculadas. */
  const rnd = seeded(5, 9), noise = Array.from({ length: 256 }, rnd);
  const n1 = (x) => { const i = Math.floor(x), f = x - i, s = f * f * (3 - 2 * f); return noise[((i % 256) + 256) % 256] * (1 - s) + noise[(((i + 1) % 256) + 256) % 256] * s; };
  const ridge = (x, y) => 1 - Math.abs(2 * n1(x + 7.3 * Math.floor(y) + n1(y * 1.7) * 1.5) - 1);
  function relief(cols, rows, at, rock, low, haze) {
    const P = [], C = [], I = [], v = [], a = new THREE.Vector3(), b = new THREE.Vector3(), nn = new THREE.Vector3(), c = new THREE.Color(), hz = new THREE.Color();
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) v.push(at(i / cols, j / rows, i, j));
    const V = (i, j) => v[clamp(j, 0, rows) * (cols + 1) + clamp(i, 0, cols)];
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
      const p = V(i, j); P.push(p.x, p.y, p.z);
      a.subVectors(V(i + 1, j), V(i - 1, j)); b.subVectors(V(i, j + 1), V(i, j - 1)); nn.crossVectors(b, a).normalize();
      if (nn.dot(p) > 0) nn.negate();
      const lit = 0.32 + 1.5 * Math.max(0, nn.dot(SUN)), h = p.y;
      c.copy(low).lerp(rock, clamp(h / 45, 0, 1)); if (haze < 0.6) c.lerp(new THREE.Color(0.95, 0.97, 1), clamp((h - 92 + nn.y * 20) / 14, 0, 0.9) * (rock.r < 0.12 ? 0 : 1));
      c.multiplyScalar(lit); c.g *= 0.97; c.b *= 0.95;
      hazeAt(p.clone().normalize(), hz);
      c.lerp(hz, clamp(haze + 0.8 * Math.exp(-Math.max(h, 0) / 34), 0, 1)).toArray(C, C.length);
      if (i < cols && j < rows) { const k = j * (cols + 1) + i; I.push(k, k + 1, k + cols + 1, k + 1, k + cols + 2, k + cols + 1); }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); geo.setIndex(I);
    return new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide }));
  }
  const ring = (dist, h, cols, haze, seed, rock, low) => relief(cols, 9, (u, t) => {
    const a = u * Math.PI * 2, w = (u % 1) * 40, r = dist + t * 70;
    const env = h * (0.45 + 0.75 * n1((w * 0.55 + seed) % 40));
    const y = -14 + env * Math.pow(t, 0.85) * (0.55 + 0.6 * ridge(w * 2.2 + seed, t * 3)) + (t > 0 ? n1(w * 6 + t * 31) * 9 : 0);
    return new THREE.Vector3(Math.sin(a) * r, y, Math.cos(a) * r);
  }, rock, low, haze);
  const far = ring(390, 118, 150, 0.4, 3, new THREE.Color(0.3, 0.29, 0.3), new THREE.Color(0.14, 0.19, 0.12));
  const near = ring(270, 46, 130, 0.2, 17, new THREE.Color(0.15, 0.17, 0.09), new THREE.Color(0.07, 0.12, 0.04));
  far.renderOrder = -8; near.renderOrder = -6;

  const VX = -150, VZ = 330;
  const volcano = relief(64, 14, (u, t) => {
    const a = u * Math.PI * 2, gully = ridge(u * 26 + 3, 0) * 9 * Math.sin(Math.min(1, t * 1.1) * Math.PI);
    const inner = t > 0.93, r = inner ? 15 : 150 * Math.pow(1 - t, 1.55) + 21 + gully * 0.8;
    return new THREE.Vector3(VX + Math.sin(a) * r, inner ? 128 : -12 + 158 * Math.pow(t / 0.93, 1.15) - gully * 0.4 + (t > 0.85 ? n1(u * 14) * 7 : 0), VZ + Math.cos(a) * r);
  }, new THREE.Color(0.085, 0.07, 0.07), new THREE.Color(0.1, 0.13, 0.07), 0.3);
  volcano.renderOrder = -7;
  g.add(far, volcano, near);

  const smoke = Array.from({ length: 16 }, (_, i) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex.puff, fog: false, depthWrite: false, transparent: true }));
    s.userData.t = i / 16; s.renderOrder = -5; g.add(s); return s;
  });
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex.puff, fog: false, depthWrite: false, blending: THREE.AdditiveBlending, color: new THREE.Color(3.2, 0.7, 0.12) }));
  glow.position.set(VX, 150, VZ); glow.scale.set(62, 34, 1); g.add(glow);
  g.traverse((o) => { o.frustumCulled = false; o.layers.enable(1); });
  scene.add(g);

  /* Sol con sombras que siguen al jugador. */
  const sun = new THREE.DirectionalLight(0xffd9a0, 4.4), hemi = new THREE.HemisphereLight(0xa9c8f0, 0x6b6238, 2.0);
  sun.castShadow = true; sun.shadow.mapSize.set(1536, 1536);
  Object.assign(sun.shadow.camera, { left: -38, right: 38, top: 38, bottom: -38, near: 1, far: 150 });
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.12; sun.shadow.intensity = 0.92;
  sun.layers.enable(1); hemi.layers.enable(1);
  scene.add(sun, sun.target, hemi);
  scene.fog = new THREE.Fog(HAZE, 58, 134);

  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), SUN), qi = q.clone().invert(), v = new THREE.Vector3();
  return {
    group: g, sun,
    update(dt, camera, focus, yaw) {
      g.position.set(camera.position.x, 0, camera.position.z);
      for (const s of smoke) {
        const t = (s.userData.t = (s.userData.t + dt * 0.022) % 1), w = 26 + t * 95;
        s.position.set(VX + t * t * 120 + Math.sin(t * 9 + s.id) * 7, 146 + t * 145, VZ + 8 * Math.cos(s.id));
        s.scale.set(w, w, 1); s.material.rotation = s.id + t * 1.5;
        s.material.opacity = Math.min(1, t * 9) * Math.pow(1 - t, 1.2) * 0.8;
        s.material.color.setRGB(0.3 + t * 0.5 + (t < 0.1 ? 0.7 : 0), 0.27 + t * 0.45, 0.27 + t * 0.42);
      }
      glow.material.opacity = 0.65 + 0.2 * Math.sin(time.value * 2.3) + 0.1 * Math.sin(time.value * 7.1);
      // El encuadre de la sombra salta de píxel en píxel para que no tiemble.
      const px = 76 / sun.shadow.mapSize.x;
      v.set(focus.x + Math.sin(yaw) * 16, focus.y, focus.z + Math.cos(yaw) * 16).applyQuaternion(qi);
      v.x = Math.round(v.x / px) * px; v.y = Math.round(v.y / px) * px;
      v.applyQuaternion(q);
      sun.target.position.copy(v); sun.position.copy(v).addScaledVector(SUN, 80);
    },
  };
}
