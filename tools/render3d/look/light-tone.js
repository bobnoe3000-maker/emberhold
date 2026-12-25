// light-tone.js — the AAA look's tone curve (part `light`): ACES as Luminati has it, with a flame's own colour kept as it
// brightens. ACES mixes the channels before it rolls them off, so an orange at three times white comes out cream; the
// shipped picture hid that by multiplying the finished image, which clipped a lamp to white and its rim back to orange.
// Here what is both bright and strongly coloured (a flame, a lit window, a lamp's pool, a spell) is rolled off by its
// brightest channel with its hue held, paling only as it gets very bright: gold, then a pale core. Greys, and anything
// under about a third of white, are ACES untouched. The same single pass; PostFX makes its output pass through this
// (light.tags.mjs), and with the part off gets it back as it came.
import { Vector2 } from 'three';
import { look } from './flags.js';

/** how much of a flame's hue is kept (x), and how far its colour runs, from deeper than its own at the glow's edge to pale
 *  in its core (y), as a hot thing's does: ember, orange, gold, near white */
export const toneFire = { value: new Vector2(0.9, 1) };

/** @param {any} pass three's OutputPass @returns {any} the same */
export function lightTone(pass) {
  if (!look('light')) return pass;
  const m = pass.material, at = 'gl_FragColor.rgb = ACESFilmicToneMapping( gl_FragColor.rgb );', main = 'void main() {';
  if (!m.fragmentShader.includes(at) || !m.fragmentShader.includes(main)) throw new Error('look/light-tone: the output pass moved');
  pass.uniforms.uFire = toneFire; m.name = 'OutputShaderLight';
  m.fragmentShader = m.fragmentShader.replace(at, 'gl_FragColor.rgb = emberTone( gl_FragColor.rgb );').replace(main, `uniform vec2 uFire;
    #ifdef ACES_FILMIC_TONE_MAPPING
    vec3 emberTone(vec3 c) {
      vec3 a = ACESFilmicToneMapping(c);
      float hi = max(c.r, max(c.g, c.b)), lo = min(c.r, min(c.g, c.b)), v = hi * toneMappingExposure;
      float w = uFire.x * smoothstep(0.3, 0.75, 1.0 - lo / max(hi, 1e-4)) * smoothstep(0.22, 1.1, v);
      if (w <= 0.0) return a;
      float x = v / 0.6, pk = clamp((x * (x + 0.0245786) - 0.000090537) / (x * (0.983729 * x + 0.4329510) + 0.238081), 0.0, 1.0);
      // (the middle channel comes up first: orange goes by way of gold, not of peach; a blue flame by way of cyan)
      float t = uFire.y * smoothstep(-1.2, 2.0, log2(max(v, 0.01)));
      vec3 k = mix(vec3(1.3 - 0.95 * t), vec3(1.6 - 1.5 * t), smoothstep(vec3(0.0), vec3(0.35), (c - lo) / (hi - lo)));
      vec3 h = pk * pow(max(c, vec3(0.0)) / hi, k);
      return mix(a, h, w);
    }
    #endif
    ` + main);
  return pass;
}
