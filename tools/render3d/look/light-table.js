// light-table.js — the AAA look's light, its numbers and its sums (part `light`, look/light.js; a PROTOTYPE,
// docs/aaa-look-proposal.md). Pure: no three.js, no DOM, so node can test it (test/look-light.test.mjs).
//
//   · the key's arc: one light from screen left at every hour, the sun's by day and the moon's by night (arcAt);
//   · the look a place and an hour wants: the key, the fill, the shade's tint, the exposure (rowAt);
//   · the shadow box fitted to the ground in view (fitBox).

/** the camera's azimuth, degrees round Y as the light's are: (x, z) = (sin, cos); world.js yawDeg */
export const CAM_AZ = 45;
/** the key by the hour on Luminati's clock: [hour, azimuth, elevation], degrees, toward the light. All of it 55 to 120
 *  degrees left of the camera: left-hand walls lit, right-hand walls in shade, the ground raked to the right. At dusk it
 *  stands lowest and furthest round, so the roofs stay in the blue and the gold only rakes them. It never
 *  crosses the camera, and swings from the moon back to the sun before dawn, when the light is weakest (keyframe 5.25) */
export const ARC = [[0, -58, 44], [4.3, -58, 42], [5.25, -34, 30], [6.3, -14, 22], [8, -20, 36], [12.2, -30, 48], [15, -38, 41], [17.2, -60, 25], [18.45, -72, 18], [19.4, -66, 28], [20.4, -58, 42], [22, -58, 44]];
/** the key underground: 80 degrees left of the camera and high, so a tall wall at screen left shades little floor */
export const DEEP_KEY = [-35, 55];

const smooth = (u) => u * u * (3 - 2 * u), lerp = (a, b, u) => a + (b - a) * u;
/** the key's [azimuth, elevation] at an hour, degrees @param {number} h */
export function arcAt(h) {
  h = ((h % 24) + 24) % 24;
  let i = ARC.length - 1; while (i > 0 && ARC[i][0] > h) i--;
  const a = ARC[i], b = ARC[(i + 1) % ARC.length], span = (b[0] - a[0] + 24) % 24 || 24, u = smooth(((h - a[0] + 24) % 24) / span);
  return [lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
}

// the sim's parts of the day on Luminati's clock (src/render3d/hybrid.js PART_HOURS) and their middles: a row's four
// columns are the look at each middle, eased to the next (bright.js brightAt: the same clock, so the fits hold between)
const PART_HOURS = [5, 7.5, 17, 19.6, 29];
/** the hour as a part of the day, 0 at dawn's middle, 1 at day's, 2 dusk's, 3 night's, 4 dawn's again @param {number} h */
export function partAt(h) {
  h = ((h % 24) + 24) % 24; if (h < 5) h += 24;
  let p = 0; while (p < 3 && h >= PART_HOURS[p + 1]) p++;
  const x = p + (h - PART_HOURS[p]) / (PART_HOURS[p + 1] - PART_HOURS[p]);
  return (x + 3.5) % 4;
}
/** the hour at the middle of each part (dawn, day, dusk, night) */
export const PART_MID = [6.25, 12.25, 18.3, 24.3];

/**
 * A look: `e` the exposure before the tone curve (× the hour's own and × what the shipped grade multiplied the finished
 * picture by, so the owner's brightness and the player's dial still turn it); `key`, `fill` the sun's or moon's and the
 * sky's strength against the hour's; `warm`, `cool` how far the key's colour goes to KEY and the sky's to SKY; `shade`
 * the shadows' tint, a multiply (its luminance taken out, so it colours and doesn't darken); `ct` the contrast about a
 * dark grey; `sat` the saturation × (the shade's and the stone's: firelight keeps its own, light-grade.js); `fig` the
 * figures' self-light ×; `lamps` the lamps ×; `lift` what black is lifted to; `bounce` how much of the sunlit ground's
 * light comes back up onto the walls in shade (the sky's underside warmed toward KEY and raised by it); `sun` how far the
 * cloud's broken edge parts the key into broad soft patches (0: even); `vig` the most the
 * picture's corners darken; `top` how light a thing may be and still take the shade's tint (by day less: sunlit stone is the sun's).
 * Each [dawn, day, dusk, night].
 */
const BASE = {
  e: [1, 1, 1, 1],
  key: [1, 1.65, 0.92, 1.8],
  fill: [0.8, 0.8, 0.62, 0.85],
  warm: [0.3, 0.5, 0.6, 0], cool: [0.45, 0.6, 0.68, 0.2],
  shade: [[0.7, 0.96, 1.5], [0.8, 0.98, 1.38], [0.76, 0.94, 1.5], [0.7, 0.96, 1.52]],
  ct: [1.16, 1.03, 1.46, 1.3], sat: [1, 0.86, 1, 0.85], fig: [0.7, 1.7, 0.7, 0.8],
  lamps: [1.5, 1, 2, 1.4],
  lift: [[0.004, 0.005, 0.01], [0.004, 0.005, 0.01], [0.004, 0.005, 0.012], [0.004, 0.006, 0.014]],
  bounce: [0.1, 0.4, 0, 0], sun: [0.2, 0.68, 0.15, 0], vig: [0.5, 0.25, 0.5, 0.5],
  top: [0.6, 0.45, 0.64, 0.64],
};
/** Luminati's bloom under this light: only what's truly hot, and half as much. Its own (0.55 over 0.82) was set for a picture
 *  exposed after the tone curve: with the exposure ahead of it, every lamp and fire laid a beige milk over the square */
export const BLOOM = { strength: 0.3, threshold: 1 };
/** what the key's and the sky's colours lean to, a part */
export const KEY = ['#ffc79a', '#ffe4b0', '#ffa860', '#9db4e8'], SKY = ['#7f8cc0', '#86a2de', '#465cb4', '#4a62ac'];
/** the places that differ from BASE: a land's towns and its open ground apart, as the shipped looks are */
const VALE = { key: [1, 1.6, 1.15, 1.8], cool: [0.45, 0.6, 0.55, 0.2], shade: [[0.72, 0.97, 1.45], [0.8, 0.98, 1.38], [0.82, 0.98, 1.27], [0.78, 0.99, 1.26]], warm: [0.3, 0.5, 0.52, 0], sat: [1, 0.82, 1, 0.8] };
const FENS = { shade: [[0.82, 1, 1.24], [0.84, 1, 1.22], [0.72, 1, 1.22], [0.78, 1, 1.25]], cool: [0.4, 0.5, 0.45, 0.2], key: [1, 1.5, 0.95, 1.8], warm: [0.3, 0.42, 0.6, 0], sat: [1, 0.84, 1, 0.9] };
const REACH = { shade: [[0.84, 0.98, 1.25], [0.88, 0.99, 1.2], [0.8, 0.99, 1.2], [0.78, 0.98, 1.3]], cool: [0.4, 0.5, 0.5, 0.2], key: [1, 1.3, 1, 1.8], fill: [0.8, 0.85, 0.62, 0.85], warm: [0.3, 0.35, 0.6, 0], bounce: [0.1, 0.3, 0, 0], sat: [1, 0.86, 0.92, 0.85] };
const TIDEMARK = { shade: [[0.78, 0.98, 1.36], [0.84, 0.99, 1.28], [0.76, 0.99, 1.26], [0.78, 0.99, 1.26]], cool: [0.4, 0.6, 0.4, 0.15], key: [1, 1.4, 1, 1.8], fill: [0.8, 0.85, 0.62, 0.85], warm: [0.3, 0.25, 0.6, 0], sat: [0.86, 0.66, 0.88, 0.84] };
const GREENWOOD = { shade: [[0.82, 1, 1.25], [0.86, 1, 1.16], [0.74, 1, 1.25], [0.78, 1, 1.28]], cool: [0.4, 0.45, 0.45, 0.2], key: [1, 1.45, 0.95, 1.8], warm: [0.3, 0.25, 0.6, 0], bounce: [0.1, 0.3, 0, 0], sat: [1, 0.72, 0.95, 1] };
// (snow takes the shade's colour whole, and its sky is violet already at dusk: a grey blue, not a stage's)
const HEIGHTS = { shade: [[0.88, 0.99, 1.13], [0.92, 1, 1.12], [0.8, 0.99, 1.2], [0.84, 0.99, 1.2]], cool: [0.1, 0.15, 0.45, 0.15], key: [1, 2, 0.85, 1.8], fill: [0.8, 0.72, 0.62, 0.85], warm: [0.3, 0.6, 0.6, 0], sat: [0.9, 0.9, 0.68, 0.95],
  lift: [[0.004, 0.008, 0.024], [0.004, 0.007, 0.018], [0.004, 0.017, 0.062], [0.004, 0.012, 0.04]] };   // (its slate a blue mass against the lamps, as it was: at true black it read brown)
export const PLACES = /** @type {Record<string, any>} */ ({
  'vale:town': { ct: [1.16, 1.03, 1.6, 1.38] }, 'vale:land': { ...VALE },
  'fens:town': { ...FENS }, 'fens:land': { ...FENS },
  'reach:town': { ...REACH }, 'reach:land': { ...REACH },
  'tidemark:town': { ...TIDEMARK }, 'tidemark:land': { ...TIDEMARK },
  'greenwood:town': { ...GREENWOOD }, 'greenwood:land': { ...GREENWOOD },
  'heights:town': { ...HEIGHTS }, 'heights:land': { ...HEIGHTS },
  // (Solmere's pale stone takes any tint whole: its shade a smoke grey-blue, the owner's dust and amber kept in the key)
  solmere: { shade: [[0.9, 0.98, 1.15], [0.9, 0.99, 1.12], [0.82, 0.98, 1.24], [0.93, 0.99, 1.08]], cool: [0.2, 0.2, 0.3, 0], key: [1, 1.35, 0.95, 1], fill: [0.8, 0.85, 0.62, 2], warm: [0.3, 0.12, 0.6, 0], bounce: [0.1, 0.3, 0, 0], sat: [1, 0.82, 0.95, 0.72], ct: [1.16, 1.03, 1.46, 1.1] },
  // (the Lampdream: its own bruise in the shade and at black, its even light kept: world.js DREAM_GRADE)
  dream: { key: [1, 1, 1, 1], fill: [1, 1, 1, 1], shade: [[1.12, 0.93, 1.3], [1.12, 0.93, 1.3], [1.14, 0.92, 1.35], [1.14, 0.9, 1.5]], cool: [0, 0, 0, 0], warm: [0, 0, 0, 0], ct: [1, 1, 1, 1], lamps: [1, 1, 1, 1], bounce: [0, 0, 0, 0], sun: [0, 0, 0, 0],
    lift: [[0.034, 0.008, 0.045], [0.03, 0.006, 0.04], [0.036, 0.008, 0.048], [0.042, 0.01, 0.06]] },
  arena: { ...REACH }, pass: { ...HEIGHTS, key: [1.2, 1.2, 1.2, 1.2], fill: [0.95, 0.95, 0.95, 0.95], warm: [0.3, 0.3, 0.3, 0.3], cool: [0.1, 0.1, 0.1, 0.1], sun: [0.25, 0.25, 0.25, 0.25], top: [0.5, 0.5, 0.5, 0.5], shade: [[0.86, 0.98, 1.2], [0.86, 0.98, 1.2], [0.86, 0.98, 1.2], [0.86, 0.98, 1.2]], sat: [1, 1.1, 1.1, 1] }, wood: { ...GREENWOOD },
});
/** underground (no hour's sun): the key takes its colour from the room's own fill, cooled, and part of the fill's place */
export const DEEP = { e: 1.2, key: 1.85, fill: 0.36, cool: 0.45, shade: [0.88, 0.99, 1.26], ct: 1.1, sat: 0.88, fig: 0.6, lift: [0.016, 0.018, 0.034] };
/** and where the room's own fill is firelight (a forge, the magma, a lamplit barn): an ember-grey key, weaker, so the
 *  flow and the fires still lead; more of the fill left; the shade and the dark brown, not blue */
export const EMBER = { e: 1.24, key: 1, fill: 0.66, cool: 0.04, shade: [1.1, 0.96, 0.96], ct: 1.12, sat: 0.98, fig: 0.6, lift: [0.03, 0.019, 0.018] };
/** the key's share a floor asks for by its own albedo: a pale one (the mint's tiles, a frozen hall) less, or it came up to the
 *  people on it and the fight was a smear of near white; a dark one all of it. The fill is left: nothing falls under the shipped picture @param {number} a */
export const paleK = (a) => Math.max(0.3, Math.min(1, Math.pow(0.1 / Math.max(0.01, a), 0.52)));
/** how much a room is lit by fire, 0 to 1, by its fill's sky colour (convert.js ambientOf: the crypts 1.3 red over blue,
 *  the inn 1.46, a forge 1.57, the Cinderworks 1.8, the Magma Vault 2.5) @param {number[]} sky */
export const emberOf = (sky) => { const u = Math.min(1, Math.max(0, (sky[0] / Math.max(1e-3, sky[2]) - 1.35) / 0.3)); return smooth(u); };
/** the row between the two @param {number} k emberOf @param {Record<string, any>} [t] look-dev's over it */
export function deepAt(k, t) {
  const out = /** @type {any} */ ({});
  for (const q in DEEP) { const a = DEEP[q], b = EMBER[q]; out[q] = Array.isArray(a) ? a.map((v, i) => lerp(v, b[i], k)) : lerp(a, b, k); }
  return t ? Object.assign(out, t) : out;
}

/** the exposure before the tone curve each place and hour needs for the mean the owner set or signed off (the world band,
 *  y 60 to 710 of 844), fitted by captures against the shipped frames at each part's middle */
export const FIT = /** @type {Record<string, number[]>} */ ({
  'vale:town': [1.17, 0.96, 1.16, 1.303],
  'vale:land': [1.26, 0.895, 1.118, 0.965],
  'fens:town': [1.13, 0.932, 1.121, 1.296],
  'fens:land': [1.15, 0.875, 1.229, 1.048],
  'reach:town': [1.16, 1.13, 1.102, 1.287],
  'reach:land': [1.22, 1.04, 1.38, 1.365],
  'tidemark:town': [1.11, 0.972, 1, 1.172],
  'tidemark:land': [1.3, 0.8, 1.22, 1.114],
  'greenwood:town': [1.07, 0.948, 1.028, 1.252],
  'greenwood:land': [1.13, 0.983, 1.229, 0.942],
  'heights:town': [1.09, 0.924, 1.045, 1.131],
  'heights:land': [1.25, 1.055, 1.382, 1.094],
  solmere: [1.41, 1.3, 1.087, 1.208],
  pass: [1.2, 1.2, 1.2, 1.2],
  wood: [1.45, 1.45, 1.45, 1.45],
  dream: [1.27, 1.27, 1.17, 1.65],
});

/** @param {any} v @param {number} i @param {number} u @param {boolean} log */
const at = (v, i, u, log) => { const a = v[i], b = v[(i + 1) % 4]; return Array.isArray(a) ? a.map((q, k) => lerp(q, b[k], u)) : log ? Math.exp(lerp(Math.log(a), Math.log(b), u)) : lerp(a, b, u); };
/** the look of a place at an hour (its numbers between the parts' middles) @param {string} place @param {number} hour
 *  @param {Record<string, any>} [tune] look-dev's own rows over it */
export function rowAt(place, hour, tune) {
  const P = PLACES[place] || {}, x = partAt(hour), i = Math.floor(x) % 4, u = x - Math.floor(x), out = /** @type {any} */ ({ i, u });
  for (const k in BASE) out[k] = at((tune && tune[k]) || (k === 'e' && FIT[place]) || P[k] || BASE[k], i, u, k === 'e');
  return out;
}
/** a tint with its luminance taken out: it colours the shade, it doesn't darken it @param {number[]} c */
export function tintOf(c) { const l = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; return [c[0] / l, c[1] / l, c[2] / l]; }

/**
 * The shadow map's box round the ground in view, in the light's own axes: the points' extent in (r, u), its size stepped
 * up to a quantum so it doesn't breathe as the hour or the camera moves, its middle snapped to the map's texels so the
 * shadows' edges don't crawl. @param {number[][]} pts points as [r, u, d] (d: toward the light) @param {number} mw
 * @param {number} mh the map, texels @param {number} [q] the quantum, units
 * @param {any} [out] written into, if given (it runs every frame)
 * @returns {{ r: number, u: number, hw: number, hh: number, near: number, far: number }} the middle, the half sizes, the
 *   depths of the points nearest to and furthest from the light
 */
export function fitBox(pts, mw, mh, q = 2, out = /** @type {any} */ ({})) {
  let r0 = Infinity, r1 = -Infinity, u0 = Infinity, u1 = -Infinity, d0 = Infinity, d1 = -Infinity;
  for (let i = 0; i < pts.length; i++) { const r = pts[i][0], u = pts[i][1], d = pts[i][2]; if (r < r0) r0 = r; if (r > r1) r1 = r; if (u < u0) u0 = u; if (u > u1) u1 = u; if (d < d0) d0 = d; if (d > d1) d1 = d; }
  const hw = (Math.ceil((r1 - r0 + 1) / q) * q) / 2, hh = (Math.ceil((u1 - u0 + 1) / q) * q) / 2, tr = (2 * hw) / mw, tu = (2 * hh) / mh;
  out.r = Math.round((r0 + r1) / 2 / tr) * tr; out.u = Math.round((u0 + u1) / 2 / tu) * tu; out.hw = hw; out.hh = hh; out.near = d1; out.far = d0;
  return out;
}
/** the grade's contrast curve x^a / (b x^a + c): 0, `mid` and 1 stay where they are, steeper through the darks for a > 1.
 *  @param {number} a @param {number} [mid] @returns {number[]} a, b, c */
export function curveOf(a, mid = 0.24) { const p = Math.pow(mid, a), c = p === 1 ? 1 : (p / mid - p) / (1 - p); return [a, 1 - c, c]; }
