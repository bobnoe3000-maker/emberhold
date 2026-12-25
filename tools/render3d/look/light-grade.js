// light-grade.js — the AAA look's tone (part `light`): Luminati's grade shader with the hour's exposure taken out (it goes
// in before the tone curve, light.js), a contrast that leaves black and white where they are, and the shadows tinted by a
// multiply. The shipped grade adds (-0.04, 0.05, 0.15) to every near-black: the dungeons' void, authored #040306, read
// (0, 12, 36), and warm stone in the shade had no red in it at all. PostFX makes its grade material from what this returns:
// with the part off, the very shader it was given.
import { Vector3 } from 'three';
import { look } from './flags.js';

const swap = (src, from, to) => { if (!src.includes(from)) throw new Error('look/light-grade: the grade no longer has ' + from.trim()); return src.replace(from, to); };

/** @param {any} shader Luminati's GradeShader @returns {any} */
export function lightGrade(shader) {
  if (!look('light')) return shader;
  let fs = shader.fragmentShader;
  fs = swap(fs, 'uniform float uExposure;', 'uniform float uSatK, uVigCap, uTop;\n    uniform vec3 uShade, uLift, uCurve;');
  fs = swap(fs, 'col *= uExposure;', '');
  // (light-table.js curveOf: x^a / (b x^a + c), through 0, a dark grey and 1)
  fs = swap(fs, 'col = (col - 0.5) * uContrast + 0.5;', 'col = pow(max(col, vec3(0.0)), vec3(uCurve.x)); col /= uCurve.y * col + uCurve.z;');
  fs = swap(fs, 'mix(vec3(l), col, uSaturation)', 'mix(vec3(l), col, uSaturation * mix(uSatK, 1.06, smoothstep(0.22, 0.5, l) * smoothstep(1.1, 1.6, col.r / max(col.b, 0.02)) * smoothstep(1.1, 0.96, col.g / max(col.r, 0.02))))');   // (firelight keeps its own: the place\'s drained colours are the shade\'s and the stone\'s; and turf\'s, which in the sun has as little blue in it as a flame and went lime)
  // the split: the shade multiplied toward its tint; at black only the lift (a deep near-black, a little coloured)
  fs = swap(fs, 'float ws = (1.0 - l) * (1.0 - l);', '');
  fs = swap(fs, 'col += uShadowsTint * ws + uHighlightsTint * wh;', `col *= mix(vec3(1.0), uShade, 1.0 - smoothstep(0.05, uTop, l));
      col *= 1.0 + uHighlightsTint * wh;
      col += uLift * (1.0 - smoothstep(0.0, 0.14, l));`);
  fs = swap(fs, 'clamp(uVignette * v * 1.35, 0.0, 1.0)', 'clamp(min(uVignette, uVigCap) * v * 1.35, 0.0, 1.0)');
  return { ...shader, name: 'LuminatiGradeLight', fragmentShader: fs,
    uniforms: { ...shader.uniforms, uSatK: { value: 1 }, uVigCap: { value: 0.5 }, uTop: { value: 0.64 }, uShade: { value: new Vector3(1, 1, 1) }, uLift: { value: new Vector3() }, uCurve: { value: new Vector3(1, 0, 1) } } };
}
