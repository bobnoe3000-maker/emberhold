// figbake.js — what a figure is made of, and how light it should stand, their sums (the AAA look's `figures`, a PROTOTYPE,
// docs/aaa-look-proposal.md). No three.js and no page, so node tests it (test/look-figures.test.mjs); look/figures.js
// writes the first onto the models' vertices and sets the second every frame.
//
// The models carry one matte material and a palette: KayKit paints by swatches, a grid of 8 × 4 gradients, and a vertex's
// UV says which one it sits in. So the swatch says what a thing is (steel, leather, skin, bone, else cloth), and the
// colour it was repainted to (props.js swatches) has the last word: a steel swatch turned red is cloth.

/** what a vertex is, in aFig's fourth channel, 0..255: cloth is what a mesh with no aFig reads (0, 0, 0, 1) */
export const KIND = { bone: 0, skin: 85, leather: 170, cloth: 255 };

// the swatches KayKit paints metal with, a kit: 'column,row'
const STEEL = /** @type {Record<string, Set<string>>} */ ({
  Knight: new Set(['3,0', '4,0', '7,0', '2,1', '3,1', '4,1', '7,1']),
  Barbarian: new Set(['3,0', '4,0', '3,1']),
  Mage: new Set(['3,0', '4,0', '2,1', '3,1']),
  Rogue: new Set(['3,0', '4,0', '2,1', '3,1']),
  Skeleton: new Set(['3,0', '4,0', '3,1', '4,1']),
});
/** which kit a mesh or a model is of @param {string} name */
export const kitOf = (name) => (/Skeleton/.test(name) ? 'Skeleton' : /Knight/.test(name) ? 'Knight' : /Barbarian/.test(name) ? 'Barbarian' : /Mage/.test(name) ? 'Mage' : /Rogue/.test(name) ? 'Rogue' : '');

/** the luminance of an sRGB colour, linear @param {number} r 0..255 @param {number} g @param {number} b */
export const lumOf = (r, g, b) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };

/**
 * what a swatch is, by where it sits and the colour it has now
 * @param {string} kit @param {number} u @param {number} v @param {number} r 0..255 @param {number} g @param {number} b
 * @param {boolean} worn a part of the body itself (skinned), not a thing held or put on
 * @returns {{ metal: boolean, kind: number }}
 */
export function swatchOf(kit, u, v, r, g, b, worn) {
  const c = Math.floor(Math.min(0.999, Math.max(0, u)) * 8), w = Math.floor(Math.min(0.999, Math.max(0, v)) * 4), t = `${c},${w}`;
  const hi = Math.max(r, g, b), lo = Math.min(r, g, b), sat = hi ? (hi - lo) / hi : 0, gold = sat > 0.4 && r >= g && g > b * 1.35 && g > r * 0.55 && hi > 120;
  // (the mage's cuffs and hems sit in the steel's swatch: wool, not plate)
  if (STEEL[kit]?.has(t) && !(kit === 'Mage' && worn) && (sat < 0.3 || (gold && !worn) || (kit === 'Knight' && t === '4,1' && gold))) return { metal: true, kind: KIND.cloth };
  if (t === '0,0' && kit !== 'Skeleton') return { metal: false, kind: KIND.skin };
  if (kit === 'Skeleton' && (w === 1 && (c === 1 || c === 2) || (w === 2 && c === 0))) return { metal: false, kind: KIND.bone };
  if (sat > 0.28 && sat < 0.78 && r > g && g > b && hi < 215 && r < g * 2.2 && (c >= 5 || w >= 2 || c === 3)) return { metal: false, kind: KIND.leather };
  return { metal: false, kind: KIND.cloth };
}

/**
 * how each vertex's surface bends: over its welded edges, the mean of how far the surface falls away from it, > 0 a ridge
 * (a plate's edge, a knuckle), < 0 a crease (under a belt, between a hood and a cheek)
 * @param {ArrayLike<number>} P positions @param {ArrayLike<number>} N normals @param {ArrayLike<number> | null} ix indices
 * @returns {Float32Array} a vertex
 */
export function bendOf(P, N, ix) {
  const n = P.length / 3, id = new Int32Array(n), at = new Map(), T = ix ? ix.length : n;
  let lo = Infinity, hi = -Infinity; for (let i = 0; i < P.length; i++) { if (P[i] < lo) lo = P[i]; if (P[i] > hi) hi = P[i]; }
  const q = 1 / Math.max(1e-6, (hi - lo) * 1e-4); let m = 0;
  for (let i = 0; i < n; i++) { const k = `${Math.round(P[i * 3] * q)},${Math.round(P[i * 3 + 1] * q)},${Math.round(P[i * 3 + 2] * q)}`; let w = at.get(k); if (w === undefined) at.set(k, (w = m++)); id[i] = w; }
  const nn = new Float32Array(m * 3), pp = new Float32Array(m * 3), sum = new Float32Array(m), cnt = new Uint16Array(m);
  for (let i = 0; i < n; i++) { const w = id[i] * 3; for (let k = 0; k < 3; k++) { nn[w + k] += N[i * 3 + k]; pp[w + k] = P[i * 3 + k]; } }
  for (let w = 0; w < m * 3; w += 3) { const l = Math.hypot(nn[w], nn[w + 1], nn[w + 2]) || 1; nn[w] /= l; nn[w + 1] /= l; nn[w + 2] /= l; }
  const edge = (a, b) => { if (a === b) return; const A = a * 3, B = b * 3, x = pp[B] - pp[A], y = pp[B + 1] - pp[A + 1], z = pp[B + 2] - pp[A + 2], l = Math.hypot(x, y, z) || 1; sum[a] -= (x * nn[A] + y * nn[A + 1] + z * nn[A + 2]) / l; cnt[a]++; };
  for (let t = 0; t + 2 < T; t += 3) { const a = id[ix ? ix[t] : t], b = id[ix ? ix[t + 1] : t + 1], c = id[ix ? ix[t + 2] : t + 2]; edge(a, b); edge(b, a); edge(b, c); edge(c, b); edge(c, a); edge(a, c); }
  const out = new Float32Array(n); for (let i = 0; i < n; i++) { const w = id[i]; out[i] = cnt[w] ? sum[w] / cnt[w] : 0; } return out;
}
/** how much of a ridge's wear a vertex keeps, 0..1, by how far its edges run: a box has only its corners, and wear held on
 * each would be laid over the whole of its faces (a hammer's head went white, a blade was a card)
 * @param {ArrayLike<number>} P @param {ArrayLike<number> | null} ix @returns {Float32Array} a vertex */
export function fineOf(P, ix) {
  const n = P.length / 3, sum = new Float32Array(n), cnt = new Uint16Array(n), T = ix ? ix.length : n;
  const edge = (a, b) => { const l = Math.hypot(P[a * 3] - P[b * 3], P[a * 3 + 1] - P[b * 3 + 1], P[a * 3 + 2] - P[b * 3 + 2]); sum[a] += l; sum[b] += l; cnt[a]++; cnt[b]++; };
  for (let t = 0; t + 2 < T; t += 3) { const a = ix ? ix[t] : t, b = ix ? ix[t + 1] : t + 1, c = ix ? ix[t + 2] : t + 2; edge(a, b); edge(b, c); edge(c, a); }
  for (let i = 0; i < n; i++) sum[i] = cnt[i] ? clamp01(0.15 * cnt[i] / Math.max(1e-6, sum[i])) ** 2 : 1;
  return sum;
}
const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
/** a ridge's wear and a crease's shade, 0..1 each, from the bend @param {number} b */
export const ridge = (b) => clamp01((b - 0.22) * 2.6);
export const crease = (b) => clamp01(-b * 4);

// ── the waist (its own switch: figures.js FIG_TAPER) ────────────────────────────────────────────────────────────────
/** how far each build is taken in at the waist (a share of its girth): the fighters', the light-footed's more; the
 *  brutes' and the townsfolk's hardly, so a belly is a townsman's; a figure's own heavy build keeps its own
 * @param {string} name the actor @param {any} v its variant @param {any} [look] a member's own look */
export function waistOf(name, v, look) {
  if (!v || v.creature || /Skeleton/.test(v.model || '')) return 0;
  const k = /^npc_/.test(name) ? (/dace|gunnar|haldor|ivo|lucan|villager_[13]/.test(name) ? 0.1 : 0.05) : /brute|bruiser|weighmaster|toadking|foreman|hauler|gathere?r/.test(name) ? 0.08
    : /Rogue/.test(v.model) ? 0.22 : /Knight/.test(v.model) ? 0.19 : /Mage/.test(v.model) ? 0.15 : 0.16;
  const b = look && look.appearance && look.appearance.build;
  return b === 'heavy' ? k * 0.3 : b === 'broad' ? k * 0.8 : k;
}
/** a point of a torso taken in: its girth's and its depth's share kept at height y, between the hips and the chest
 * @param {number} y @param {number} hips @param {number} chest @param {number} top @param {number} k waistOf @returns {[number, number]} */
export function taperAt(y, hips, chest, top, k) {
  const h = chest - hips, d = (y - (hips + 0.45 * h)) / (0.9 * h), w = Math.exp(-d * d), u = clamp01((y - chest) / Math.max(1e-3, top - chest)), s = u * u * (3 - 2 * u);
  return [1 - k * w + 0.05 * s * (k > 0.1 ? 1 : k * 10), 1 - 1.25 * k * w];
}

// ── how light a figure stands against its ground ────────────────────────────────────────────────────────────────────
/** the part each plays: `step` its step over the ground (× the hero's), `rim` its edge light, `sat` its colour's strength,
 *  `ring` its ring's, `see` whether it shows through a wall that hides it */
export const ROLES = /** @type {Record<string, { step: number, rim: number, sat: number, ring: number, see: number }>} */ ({
  hero: { step: 1.3, rim: 1, sat: 1.06, ring: 1, see: 1 },
  party: { step: 1, rim: 0.8, sat: 1, ring: 0.6, see: 0 },
  town: { step: 1.28, rim: 0.5, sat: 0.95, ring: 0.7, see: 0 },
  foe: { step: 0.95, rim: 0.85, sat: 1, ring: 0.8, see: 1 },
  elite: { step: 1.02, rim: 1.35, sat: 1.08, ring: 1, see: 1 },
  boss: { step: 1.04, rim: 1.5, sat: 1.06, ring: 1, see: 1 },
});
const smooth = (a, b, x) => { const u = clamp01((x - a) / (b - a)); return u * u * (3 - 2 * u); };
/** a radiance as the eye meets it, 0..1 (exposed, before the tone curve's shoulder), and back @param {number} l @param {number} e the exposure */
export const seen = (l, e) => Math.pow(Math.max(0, l * e), 1 / 2.2);
export const unseen = (d, e) => Math.pow(Math.max(0, d), 2.2) / Math.max(1e-3, e);
/** the step a figure should stand over its ground: near twice a dark floor, a little over a bright one @param {number} d the ground, as seen */
export const stepOver = (d) => 1.8 - 0.5 * smooth(0.12, 0.5, d);

/** how much of a great thing it is, 0 (a man) to 1 (a golem), by its half width and depth in units @param {number} w @param {number} d */
export const bulkOf = (w, d) => smooth(0.55, 1.05, Math.min(w, d * 1.5));
/** a great thing is seen by its size: it stands hardly over its ground, or it's the lightest and the largest thing there @param {number} b bulkOf */
export const bulkStep = (b) => 1 - 0.36 * b;
/** the dimmest a figure may be seen at: underground the hero no lower than he stood before this look, whatever the floor is
 * outdoors at night a foe is lifted off ground near black: a camp read as rubble till you stood in it
 * @param {string} role @param {boolean} deep @param {number} [late] how dark the hour is, 0..1 */
export const leastOf = (role, deep, late = 0) => (deep ? (role === 'hero' ? 0.63 : role === 'party' ? 0.46 : 0.3) : role === 'foe' || role === 'elite' || role === 'boss' ? 0.27 + 0.16 * late : 0.27);
/**
 * the fill a figure is given so it stands its step over the ground, and what it's held to if the light alone puts it over
 * @param {{ ground: number, own: number, alb: number, amb: number, e: number, step: number, least?: number }} o  ground: the
 *   ground's radiance under it; own: the figure's by the light alone; alb: its mean albedo; amb: the ambient's irradiance;
 *   e: the exposure; step: its role's; least: the dimmest it may be seen at (0..1)
 * @param {{ fill: number, gain: number, want: number }} [out] written over and given back
 * @returns {{ fill: number, gain: number, want: number }} fill: times its own albedo; gain: ×; want: the radiance it's meant to stand at
 * However strong a light is on it, a share of the fill stays (KEEP): with none, every side turned from a near fire went black.
 */
export function lightFor(o, out = { fill: 0, gain: 1, want: 0 }) {
  const g = seen(o.ground, o.e), want = Math.max((o.least ?? 0.27) * Math.min(1, o.step), Math.min(0.76, g * stepOver(g) * o.step)), T = unseen(want, o.e), hi = unseen(want * 1.36, o.e);
  out.want = T;
  if (o.own > hi) { const f = KEEP * T / Math.max(0.03, o.alb); out.gain = Math.max(0.7, hi / (o.own + f * o.alb)); out.fill = Math.min(1.3 * o.amb, f); return out; }
  // (a dark robe stays a dark robe: as much again as the sky gives it, no more, or enough to be seen by)
  const top = Math.max(1.3 * o.amb, unseen(0.62, o.e) / 0.14);
  // (half the way by lifting the light that's on it, which keeps its form; the rest by the fill)
  const gain = out.gain = Math.max(1, Math.min(1.45, Math.sqrt(T / Math.max(1e-4, o.own))));
  out.fill = Math.min(top, Math.max(KEEP * T, T / gain - o.own) / Math.max(0.03, o.alb)); return out;
}
/** the least share of its step a figure's fill is worth */
export const KEEP = 0.3;
