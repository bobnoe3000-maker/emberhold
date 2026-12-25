// light-ao.js — the AAA look's contact shade (part `light`, its own switch: AO; Quality high alone). One half-size pass over
// the frame's depth, no normals: the camera's lens is a degree wide, so on any flat ground or wall the depths of two
// opposite points average to the middle's and cancel; what's left over is a crease, a foot, a corner. Two sizes: a hand's
// breadth (a crate on the cobbles, a boot) and a wall's foot. It's multiplied into the picture where Luminati copies it
// before the bloom (the depth of field's composite, or the plain copy with it off), so no full-size pass is added, and
// what glows is left out of it. PostFX.js calls it by the build's tags (light.tags.mjs); off, each gives back what it had.
import * as THREE from 'three';
import { globalUniforms } from '../../src/engine/render/GlobalUniforms.js';
import { look } from './flags.js';

/** contact shade on: with the light part, unless ?ao=0 */
export const AO = look('light') && !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('ao') === '0');
/** set by light.js: whether this frame has it (Quality), its strength, the units the screen's height spans, and the height it stops under: a drop's mist is drawn over it and has no depth */
export const aoNow = { on: true, k: 1.15, tall: 38, floor: -1e4 };

const GLSL = `uniform sampler2D tAO; uniform float uAO;
    vec3 emberAO(vec3 c) {
      if (uAO <= 0.0) return c;
      vec2 t = 1.0 / vec2(textureSize(tAO, 0)), p = gl_FragCoord.xy * 0.5 * t;
      float o = 0.25 * (texture2D(tAO, p + t * vec2(-0.5, -1.0)).r + texture2D(tAO, p + t * vec2(1.0, -0.5)).r + texture2D(tAO, p + t * vec2(0.5, 1.0)).r + texture2D(tAO, p + t * vec2(-1.0, 0.5)).r);
      float hot = smoothstep(1.0, 3.0, pfxLuma(c));
      return c * mix(vec3(1.0), vec3(0.20, 0.19, 0.27), clamp(o * uAO, 0.0, 0.85) * (1.0 - hot));
    }
`;
/** the composite's or the copy's shader with the contact shade in it @param {any} shader @param {string} read what it reads the sharp picture by @returns {any} */
export function aoInto(shader, read) {
  if (!AO) return shader;
  const at = 'void main() {', fs = shader.fragmentShader;
  if (!fs.includes(read) || !fs.includes(at)) throw new Error('look/light-ao: ' + shader.name + ' moved');
  return { ...shader, name: shader.name + 'AO', fragmentShader: fs.replace(at, GLSL + '    ' + at).replace(read, `emberAO(${read})`), uniforms: { ...shader.uniforms, tAO: { value: null }, uAO: { value: 0 } } };
}
let rt = null, mat = null;
/** the pass itself, after the scene is drawn @param {any} pf PostFX */
export function aoPass(pf) {
  if (!AO) return;
  const on = aoNow.on && aoNow.k > 0;
  for (const m of [pf._compositeMat, pf._copyMat]) { m.uniforms.uAO.value = on ? aoNow.k : 0; if (!on) m.uniforms.tAO.value = null; }
  if (!on) { if (rt) { rt.dispose(); rt = null; } return; }
  if (!rt) { rt = new THREE.WebGLRenderTarget(1, 1, { format: THREE.RedFormat, type: THREE.UnsignedByteType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false }); rt.texture.name = 'look.ao'; }
  if (!mat) mat = new THREE.ShaderMaterial({ name: 'EmberAO', depthTest: false, depthWrite: false, blending: THREE.NoBlending, toneMapped: false, vertexShader: pf._copyMat.vertexShader,
    uniforms: { tDepth: { value: null }, uNF: { value: new THREE.Vector2() }, uFog: { value: new THREE.Vector2() }, uY: { value: new THREE.Vector4() }, uPx: { value: new THREE.Vector2() } },
    fragmentShader: `uniform highp sampler2D tDepth; uniform vec2 uNF, uPx, uFog; uniform vec4 uY; varying vec2 vUv;
      float zAt(vec2 u) { float d = texture2D(tDepth, u).r; return uNF.x * uNF.y / (uNF.y - d * (uNF.y - uNF.x)) - uNF.x; }
      float ring(vec2 c, float z, float a, float R) {
        float o = 0.0;
        for (int i = 0; i < 4; i++) { float b = a + 0.7854 * float(i); vec2 s = vec2(cos(b), sin(b)) * R * uPx;
          float p = z - zAt(c + s), q = z - zAt(c - s), g = max(abs(p), abs(q));
          o += clamp((p + q) * 0.5 / R - 0.14, 0.0, 1.0) * (1.0 - smoothstep(1.8 * R + 0.5, 3.4 * R + 1.0, g)); }
        return o * 0.25; }
      void main() {
        float z = zAt(vUv), a = 0.7854 * fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715))));
        float o = 0.55 * ring(vUv, z, a, 0.22) + 0.9 * ring(vUv, z, a + 0.39, 0.85);
        float f = max(0.0, z + uNF.x - uFog.x) * uFog.y; o *= exp(-5.0 * f * f);   // (gone with the ground into the fog: over it, it drew hills nobody saw)
        float y = uY.x + (z + uNF.x) * (uY.y + (vUv.y * 2.0 - 1.0) * uY.z); o *= smoothstep(uY.w - 0.9, uY.w - 0.2, y);
        gl_FragColor = vec4(clamp(o, 0.0, 1.0), 0.0, 0.0, 1.0);
      }` });
  const w = Math.max(1, pf._w >> 1), h = Math.max(1, pf._h >> 1); if (rt.width !== w || rt.height !== h) rt.setSize(w, h);
  const cam = pf.camera; mat.uniforms.tDepth.value = pf._depthTexture; mat.uniforms.uNF.value.set(cam.near, cam.far); mat.uniforms.uFog.value.set(globalUniforms.uFogStart.value[0], pf.scene.fog?.density || 0); mat.uniforms.uPx.value.set(1 / (aoNow.tall * cam.aspect), 1 / aoNow.tall);
  // (a point's height: the camera's, and its depth along the view and up the screen)
  const e = cam.matrixWorld.elements; mat.uniforms.uY.value.set(e[13], -e[9], e[5] * Math.tan((cam.fov * Math.PI) / 360), aoNow.floor);
  pf._blit(mat, rt);
  for (const m of [pf._compositeMat, pf._copyMat]) m.uniforms.tAO.value = rt.texture;
}
