// gust.js — one wind for the things that hang (the AAA look, a PROTOTYPE, docs/aaa-look-proposal.md, part `life`): the
// same field written twice, in JS for what's simulated (the capes: cloth.js) and in GLSL for what's bent on the GPU (the
// banners: banners.js; any later part's trees or turf). Fronts about seven units deep cross a phone's view (12 units) in
// about three seconds, with calm between them; the wind's way and strength are Luminati's own (globalUniforms uWind,
// uWindStrength, so rain and snow raise it and the Lampdream's stillness stops it). Smooth sines, no hash and no texture:
// the two agree to the last pixel on any phone's precision. Pure: no imports.

/** how hard a front blows at a point (0 calm .. 1), t s in. (dx, dz): the wind's way, unit length
 * @param {number} x @param {number} z @param {number} t @param {number} dx @param {number} dz */
export function gustAt(x, z, t, dx, dz) {
  const s = x * dx + z * dz, c = z * dx - x * dz;
  const n = 0.62 * Math.sin(s * 0.44 - t * 1.75 + 1.2 * Math.sin(c * 0.23 + t * 0.11)) + 0.38 * Math.sin(s * 0.19 - t * 0.63 + c * 0.12);
  const e = Math.max(0, Math.min(1, (n - 0.12) / 0.7));
  return e * e * (3 - 2 * e);
}
/** the same in GLSL: float emberGust(vec2 xz, float t, vec2 wind) (wind: uWind, any length) */
export const GUST_GLSL = /* glsl */`
float emberGust(vec2 p, float t, vec2 w) {
  float l = length(w); vec2 d = l > 1e-4 ? w / l : vec2(1.0, 0.0);
  float s = dot(p, d), c = p.y * d.x - p.x * d.y;
  float n = 0.62 * sin(s * 0.44 - t * 1.75 + 1.2 * sin(c * 0.23 + t * 0.11)) + 0.38 * sin(s * 0.19 - t * 0.63 + c * 0.12);
  return smoothstep(0.12, 0.82, n);
}
`;
