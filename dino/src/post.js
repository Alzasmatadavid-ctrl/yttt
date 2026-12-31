import * as THREE from 'three';
import { SUN, env } from './env.js';

/** Efectos de cámara: brillo (bloom), rayos de sol y color de atardecer, en una sola pasada final. */
export function createPost(renderer) {
  const fx = { bloom: true, rays: true, sunset: true };
  const rt = (o = {}) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, ...o });
  const main = rt({ depthBuffer: true, samples: 4 }), bright = rt(), a = rt(), b = rt(), rays = rt();
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), scene = new THREE.Scene();
  quad.frustumCulled = false; scene.add(quad);
  const mat = (uniforms, fragmentShader, toneMapped = false) => new THREE.ShaderMaterial({
    uniforms, toneMapped, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'varying vec2 v;\n' + fragmentShader,
  });
  const mBright = mat({ t: { value: main.texture }, px: { value: new THREE.Vector2() } }, `uniform sampler2D t; uniform vec2 px;
    void main(){ vec3 c = min((texture2D(t, v + px).rgb + texture2D(t, v - px).rgb + texture2D(t, v + vec2(px.x, -px.y)).rgb + texture2D(t, v + vec2(-px.x, px.y)).rgb) * .25, vec3(6.));
      float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(.95, 1.7, l), 1.); }`);
  const mBlur = mat({ t: { value: null }, d: { value: new THREE.Vector2() } }, `uniform sampler2D t; uniform vec2 d;
    void main(){ vec3 c = texture2D(t, v).rgb * .204; c += (texture2D(t, v + d * 1.41).rgb + texture2D(t, v - d * 1.41).rgb) * .304; c += (texture2D(t, v + d * 3.29).rgb + texture2D(t, v - d * 3.29).rgb) * .094; gl_FragColor = vec4(c, 1.); }`);
  const mRays = mat({ t: { value: bright.texture }, s: { value: new THREE.Vector2() } }, `uniform sampler2D t; uniform vec2 s;
    void main(){ vec2 d = (s - v) / 18. * .8; vec2 p = v + d * fract(sin(dot(gl_FragCoord.xy, vec2(12.9, 78.2))) * 43758.5); vec3 c = vec3(0.); float k = 1.;
      for (int i = 0; i < 18; i++) { c += min(texture2D(t, p).rgb, vec3(1.6)) * k; k *= .93; p += d; } gl_FragColor = vec4(c / 18., 1.); }`);
  const u = { t: { value: main.texture }, tB: { value: a.texture }, tR: { value: rays.texture }, kB: { value: 0 }, kR: { value: 0 }, kS: { value: 0 }, uLo: { value: env.lo }, uHi: { value: env.hi }, uSunC: { value: null } };
  const mOut = mat(u, `uniform sampler2D t, tB, tR; uniform float kB, kR, kS; uniform vec3 uLo, uHi;
    void main(){
      vec3 c = texture2D(t, v).rgb;
      if (kB > 0.) c += texture2D(tB, v).rgb * kB;
      if (kR > 0.) c += texture2D(tR, v).rgb * vec3(1., .8, .52) * kR;
      gl_FragColor = vec4(c, 1.);
      #include <tonemapping_fragment>
      vec3 g = gl_FragColor.rgb; float l = dot(g, vec3(.2126, .7152, .0722));
      vec3 w = g * mix(uLo, uHi, smoothstep(.02, .55, l));
      w = mix(vec3(dot(w, vec3(.2126, .7152, .0722))), w, 1.12);
      w *= 1. - .34 * dot(v - .5, v - .5) * 2.;
      gl_FragColor.rgb = mix(g, max(w, 0.), kS);
      #include <colorspace_fragment>
    }`, true);
  const pass = (m, to) => { quad.material = m; renderer.setRenderTarget(to); renderer.render(scene, cam); };
  const p = new THREE.Vector3(), f = new THREE.Vector3(), size = new THREE.Vector2();
  return {
    get main() { return main; },
    fx,
    resize() {
      renderer.getDrawingBufferSize(size);
      main.setSize(size.x, size.y);
      const w = Math.max(2, size.x >> 2), h = Math.max(2, size.y >> 2);
      for (const t of [bright, a, b]) t.setSize(w, h);
      rays.setSize(w >> 1, h >> 1);
      mBright.uniforms.px.value.set(1 / size.x, 1 / size.y);
    },
    render(world, camera) {
      if (!fx.bloom && !fx.rays && !fx.sunset) { renderer.setRenderTarget(null); renderer.render(world, camera); return; }
      renderer.setRenderTarget(main); renderer.render(world, camera);
      const info = { ...renderer.info.render };
      p.copy(SUN).multiplyScalar(400).add(camera.position); camera.getWorldDirection(f);
      const facing = f.dot(SUN); p.project(camera);
      const kR = fx.rays && facing > 0.3 && env.rays > 0.03 ? 1.4 * env.rays * Math.min(1, (facing - 0.3) * 2.2) : 0;
      if (fx.bloom || kR) pass(mBright, bright);
      if (fx.bloom) {
        const w = a.width, h = a.height;
        let src = bright;
        for (const s of [1, 2.6]) {
          mBlur.uniforms.t.value = src.texture; mBlur.uniforms.d.value.set(s / w, 0); pass(mBlur, b);
          mBlur.uniforms.t.value = b.texture; mBlur.uniforms.d.value.set(0, s / h); pass(mBlur, a);
          src = a;
          if (s === 1) { mBlur.uniforms.t.value = a.texture; }
        }
      }
      if (kR) { mRays.uniforms.s.value.set(p.x * 0.5 + 0.5, p.y * 0.5 + 0.5); pass(mRays, rays); }
      u.kB.value = fx.bloom ? 0.42 : 0; u.kR.value = kR; u.kS.value = fx.sunset ? 1 : 0;
      pass(mOut, null);
      renderer.info.render.calls = info.calls; renderer.info.render.triangles = info.triangles;
    },
  };
}
