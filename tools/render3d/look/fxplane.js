// fxplane.js — the fights' light plane under the AAA look's effects (part `fx`, a PROTOTYPE: docs/aaa-look-proposal.md):
// what fx.js and skillfx.js still stroke there (a boss's moments, an aura, a level gained: some hundred of them) laid over
// the finished picture instead of added to it. Added, every hue ended in white and nothing behind it could go darker;
// here the stroke's brightest channel is rolled off with its hue kept, and what's under it gives way by as much, so a deep
// red reads red on a pale floor. The plane's 3-px texels are read between their corners (two soft taps a side, not the
// one), so no grid shows; the halo's sixteen taps become eight. One quad as before; off, the shader and the blend are its own.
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
