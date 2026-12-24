// fxplane.js — the fights' light plane under the AAA look's effects (part `fx`, a PROTOTYPE: docs/aaa-look-proposal.md):
// what fx.js and skillfx.js still stroke there (a boss's moments, an aura, a level gained: some hundred of them) laid over
// the finished picture instead of added to it. Added, every hue ended in white and nothing behind it could go darker;
// here the stroke's brightest channel is rolled off with its hue kept, and what's under it gives way by as much, so a deep
// red reads red on a pale floor. The plane's 3-px texels are read between their corners (two soft taps a side, not the
// one), so no grid shows; the halo's sixteen taps become eight. One quad, cut to what's lit; off, the shader and the blend are its own.
import * as THREE from 'three';
import { look } from './flags.js';

/** the light quad's material parameters over its shipped ones, or none @param {string} fs LIGHT_FS @returns {object} */
export function planeOf(fs) {
  if (!look('fx')) return {};
  const at = (s, a, b) => { if (!s.includes(a)) throw new Error('look/fxplane: LIGHT_FS moved: ' + a); return s.replace(a, b); };
  let s = at(fs, 'vec4 e = texture2D(tEmi, vUv); vec3 c = e.rgb * 2.4, g = vec3(0.0); float own = e.a;',
    `vec2 h = uTexel * 0.5; vec4 e = texture2D(tEmi, vUv); vec3 c = (e.rgb + texture2D(tEmi, vUv + h).rgb + texture2D(tEmi, vUv - h).rgb + texture2D(tEmi, vUv + vec2(h.x, -h.y)).rgb + texture2D(tEmi, vUv + vec2(-h.x, h.y)).rgb) * 0.48, g = vec3(0.0); float own = e.a;`);
  s = at(s, 'for (int i = 0; i < 8; i++) { float a = float(i) * 0.785398;', 'for (int i = 0; i < 4; i++) { float a = float(i) * 1.570796 + 0.4;');
  s = at(s, 'g += n.rgb + f.rgb * 0.6;', 'g += (n.rgb + f.rgb * 0.6) * 2.0;');
  s = at(s, 'gl_FragColor = vec4((c + g * 0.12) * k, 1.0);',
    `vec3 L = (c + g * 0.12) * k; float m = max(L.r, max(L.g, L.b)); if (m < 0.004) discard;
  float lo = min(L.r, min(L.g, L.b)), v = 0.9 * (1.0 - exp(-1.15 * m)); L = pow(L / m, vec3(1.35 - 0.55 * smoothstep(0.6, 3.0, m)));
  gl_FragColor = vec4(L * v, v * (0.5 + 0.25 * (1.0 - lo / m)));`);
  return { fragmentShader: s, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };
}

/** where the plane is lit: the first and last column and row with any light in them, or null (none). Its quad is cut to it,
 *  so a halo over one head no longer runs the shader over the whole screen (Quality low's to save, most of all)
 * @param {Uint32Array} words the plane, RGBA8 a word @param {number} w @param {number} h @returns {number[] | null} x0, y0, x1, y1 */
const box = [0, 0, 0, 0];
export function litBox(words, w, h) {
  let x0 = w, x1 = -1, y0 = -1, y1 = -1;
  for (let y = 0, i = 0; y < h; y++) {
    const row = i; i += w; let a = -1; for (let x = 0; x < w; x++) if (words[row + x] & 0x00ffffff) { a = x; break; }
    if (a < 0) continue;
    if (y0 < 0) y0 = y; y1 = y; if (a < x0) x0 = a; for (let x = w - 1; x > x1; x--) if (words[row + x] & 0x00ffffff) { x1 = x; break; }
  }
  if (y0 < 0) return null;
  box[0] = x0; box[1] = y0; box[2] = x1; box[3] = y1; return box;
}
const PAD = 6;                                                 // (texels: the halo's reach)
/** the quad's corners over the lit box (its uv is its place: world.js LIGHT_VS) @param {any} mesh @param {number[]} b @param {number} w @param {number} h */
export function cutTo(mesh, b, w, h) {
  const p = mesh.geometry.attributes.position, x0 = Math.max(0, b[0] - PAD) / w, y0 = Math.max(0, b[1] - PAD) / h, x1 = Math.min(w, b[2] + 1 + PAD) / w, y1 = Math.min(h, b[3] + 1 + PAD) / h;
  p.setXY(0, x0, y0); p.setXY(1, x1, y0); p.setXY(2, x0, y1); p.setXY(3, x1, y1); p.needsUpdate = true;
}
