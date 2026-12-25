// groundmath.js — the AAA look's ground and shores, their pure part (a PROTOTYPE, docs/aaa-look-proposal.md; parts
// `ground` and `water`): no three.js and no page, so test/look-ground.test.mjs runs it under node. splat.js draws with it,
// shore.js bends the banks with it.
//
// The one idea both share: a tile map read through a smooth, slightly crooked lens. A point's answer (which material, how
// high) is a vote of the nine tiles round it, weighted by a quadratic B-spline (so a 1:1 staircase of tiles is a straight
// slope and a lone corner a curve), taken at the point pushed aside by a noise of a unit or two (so that slope wanders).
// The shader takes the vote a fragment at a time (splat.js SPLAT_MAP); the banks' heights are taken here, on the terrain's
// own quarter-unit lattice. Both push by the same noise, so the grass's edge follows the lie of the bank under it.

/** a hash of two integers in 0..1 (as Luminati's utils/math.js hash2) @param {number} x @param {number} y */
export function hash2(x, y, seed = 0) {
  let h = Math.imul((x | 0) ^ 0x27d4eb2d, 0x165667b1) ^ Math.imul((y | 0) ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(seed | 0, 0xc2b2ae35);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); h = Math.imul(h ^ (h >>> 12), 0x297a2d39); h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}
/** value noise in 0..1 that repeats every `period` cells @param {number} x @param {number} y */
export function tileNoise(x, y, seed, period) {
  const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), w = (a) => ((a % period) + period) % period;
  const a = hash2(w(i), w(j), seed), b = hash2(w(i + 1), w(j), seed), c = hash2(w(i), w(j + 1), seed), d = hash2(w(i + 1), w(j + 1), seed);
  return (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v;
}

// ── the warp: how far a point is pushed aside before it asks (two channels, x and z) ────────────────────────────────
/** the warp texture: texels a side, units it repeats over (WARP_N / WARP_U = 8 texels a unit) */
export const WARP_N = 256, WARP_U = 32;
/** how far it pushes at most, units (the visual edge stays within half a unit, one sim tile, of the sim's) */
export const WARP_AMP = 0.95;
let warpPx = null;
/** the warp's pixels, RGBA8: r, g the push in x and z (0.5 none); b broad patches, 3 units; a a blade's length, a texel each */
export function warpPixels() {
  if (warpPx) return warpPx;
  const px = new Uint8Array(WARP_N * WARP_N * 4), k = WARP_U / WARP_N;
  const two = (x, z, s) => 0.68 * tileNoise(x / 1.6, z / 1.6, s, WARP_U / 1.6) + 0.32 * tileNoise(x / 0.5, z / 0.5, s + 5, WARP_U / 0.5);
  for (let j = 0; j < WARP_N; j++) for (let i = 0; i < WARP_N; i++) {
    const x = (i + 0.5) * k, z = (j + 0.5) * k, o = (j * WARP_N + i) * 4;
    px[o] = Math.round(255 * two(x, z, 11)); px[o + 1] = Math.round(255 * two(x, z, 23));
    px[o + 2] = Math.round(255 * (0.7 * tileNoise(x / 4, z / 4, 37, WARP_U / 4) + 0.3 * tileNoise(x, z, 41, WARP_U)));
    px[o + 3] = Math.round(255 * hash2(i, j, 53));
  }
  return (warpPx = px);
}
/** the warp at a point, as the shader's linear filter gives it: [dx, dz], units @param {number} x @param {number} z */
export function warpAt(x, z, out = [0, 0]) {
  const px = warpPixels(), s = WARP_N / WARP_U, u = x * s - 0.5, v = z * s - 0.5, i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, m = WARP_N - 1;
  const a = ((j & m) * WARP_N + (i & m)) * 4, b = ((j & m) * WARP_N + ((i + 1) & m)) * 4, c = (((j + 1) & m) * WARP_N + (i & m)) * 4, d = (((j + 1) & m) * WARP_N + ((i + 1) & m)) * 4;
  for (let k = 0; k < 2; k++) out[k] = ((px[a + k] * (1 - f) + px[b + k] * f) * (1 - g) + (px[c + k] * (1 - f) + px[d + k] * f) * g) / 255 * WARP_AMP - WARP_AMP / 2;
  return out;
}

// ── relief: a slow roll in the ground, shading only ─────────────────────────────────────────────────────────────────
/** the relief texture: texels a side, units it repeats over */
export const RELIEF_N = 128, RELIEF_U = 48;
/** its pixels, RGBA8: r, g the slope in x and z (0.5 flat), b the height, a a finer grain for the tint */
export function reliefPixels() {
  const n = RELIEF_N, H = new Float32Array(n * n), k = RELIEF_U / n, px = new Uint8Array(n * n * 4);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = i * k, z = j * k; H[j * n + i] = 0.62 * tileNoise(x / 6, z / 6, 71, 8) + 0.28 * tileNoise(x / 3, z / 3, 73, 16) + 0.1 * tileNoise(x / 1.5, z / 1.5, 79, 32); }
  const at = (i, j) => H[((j + n) % n) * n + ((i + n) % n)];
  let gm = 0; const G = new Float32Array(n * n * 2);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const p = (j * n + i) * 2; G[p] = at(i + 1, j) - at(i - 1, j); G[p + 1] = at(i, j + 1) - at(i, j - 1); gm = Math.max(gm, Math.abs(G[p]), Math.abs(G[p + 1])); }
  for (let p = 0; p < n * n; p++) { px[p * 4] = Math.round(127.5 + 127.5 * G[p * 2] / gm); px[p * 4 + 1] = Math.round(127.5 + 127.5 * G[p * 2 + 1] / gm); px[p * 4 + 2] = Math.round(255 * Math.min(1, Math.max(0, (H[p] - 0.2) / 0.6))); px[p * 4 + 3] = 255; }
  return px;
}

// ── the tops: what each does at an edge ─────────────────────────────────────────────────────────────────────────────
// kind: 'soft' ground (earth, grass, snow, sand, litter) meets anything along a crooked line; 'stone' (cobbles, flags,
// slabs, a ploughed field) is crept over by soft ground but keeps its own cut against other stone; 'built' (planks, a
// deck) keeps the tile's straight edge against everything. over: who lies over whom (snow over grass over earth).
// rim: the dark at the foot of its edge; blade: its edge in blades (grass), texels; roll: the relief; ns: its texture's
// relief kept; flat: how much of its own contrast it keeps (1 all); lift: brightness; tint: toward a colour
// shore: on a bank, 'turf' gives way to bare earth as the slope steepens, a 'bed' to it above the waterline (its pebbles
// stood out of the water as blue confetti), and 'bank' is what it gives way to
/** @typedef {{ kind: 'soft'|'stone'|'built', over: number, rim: number, blade: number, roll: number, turn: boolean, ns: number, flat: number, lift: number, snow: number, shore: ''|'turf'|'bed'|'bank', tint?: [number, number, number, number] }} TopLook */
const SOFT = { kind: 'soft', over: 2, rim: 0.12, blade: 0, roll: 0.5, turn: true, ns: 1, flat: 1, lift: 1, snow: 0, shore: '' };
const STONE = { kind: 'stone', over: 1, rim: 0, blade: 0, roll: 0.15, turn: false, ns: 0.8, flat: 0.85, lift: 1, snow: 0, shore: '' };
const GRASS = { ...SOFT, over: 6, rim: 0.36, blade: 1, roll: 0.55, flat: 0.86, shore: 'turf' };
/** @type {Record<string, Partial<TopLook>>} */
const TOPS = {
  // (the bright grass a step toward the dark: in fields, not single tiles, the two read as mown and unmown)
  grass: { ...GRASS, over: 6.1, tint: [68, 96, 54, 0.55] }, grass_dark: { ...GRASS, over: 6.3 }, grass_flowers: { ...GRASS, over: 6, tint: [68, 96, 54, 0.55] }, dry_grass: { ...GRASS, over: 5.9 }, drowned_turf: { ...GRASS, over: 5.8 },
  dream_lawn: { ...GRASS, turn: false }, ash_scrub: { ...GRASS, over: 4.6, rim: 0.2, blade: 0.6, flat: 0.8 },
  wood_moss: { shore: 'turf', over: 5, rim: 0.26, blade: 0.35 }, wood_litter: { shore: 'turf', over: 4.4, rim: 0.24, flat: 0.8 }, wood_ground: { shore: 'turf', over: 4.2, rim: 0.2 },
  // (snow: one light value, its blotches and its blue wind lines quieted: the relief and the drifts make its form)
  snow_top: { over: 8, rim: 0.06, roll: 2, flat: 0.26, lift: 0.91, ns: 0.55, snow: 1, tint: [236, 240, 248, 0.3] }, snow_path: { over: 7.6, rim: 0.06, roll: 1, turn: false, flat: 0.34, ns: 0.5, snow: 0.35, lift: 1.14, tint: [206, 216, 236, 0.45] },
  pass_snow: { over: 8, rim: 0.2, roll: 0.9, snow: 0.8, flat: 0.8 }, pass_scour: { over: 7, rim: 0.12, roll: 0.5, snow: 0.3 },
  ice_top: { over: 0.4, rim: 0, roll: 0.3, flat: 0.5, ns: 0.7, lift: 1.12, tint: [104, 138, 160, 0.62] }, glass_sheet: { over: 0.3, rim: 0, roll: 0.1 },
  // (scree in snow: its yellow and black pebbles were the loudest thing in the Heights)
  scree: { over: 3, rim: 0.12, roll: 0.3, flat: 0.45, ns: 0.6, lift: 1.25, tint: [120, 124, 134, 0.6] },
  // (the shore's sands keep the wind's and the tide's ripples running one way: turned, they swirled)
  sand: { shore: 'bank', over: 2.4, rim: 0.1, roll: 0.8 }, wet_sand: { shore: 'bank', over: 2.2, rim: 0.06, roll: 0.7, turn: false }, strand_sand: { shore: 'bank', over: 2.6, rim: 0.08, roll: 0.8, turn: false }, dune_sand: { shore: 'bank', over: 2.8, rim: 0.12, roll: 1, turn: false }, red_sand: { shore: 'bank', over: 2.4, roll: 0.8 },
  dirt: { shore: 'bank', over: 2, rim: 0.1 }, dirt_path: { shore: 'bank', over: 2.1, rim: 0.1, roll: 0.35 }, riverbed: { shore: 'bed', over: 0.6, rim: 0, roll: 0.4, flat: 0.4, ns: 0.6, lift: 1.35, tint: [122, 116, 94, 0.7] },   // (its blue and white pebbles lay in the shallows like broken glass)
 
  ash_drift: { over: 4, rim: 0.16, roll: 0.9, flat: 0.85 }, scorched: { over: 3.2, rim: 0.12, flat: 0.8 }, cinder_earth: { over: 2, rim: 0.1, flat: 0.72, ns: 0.8 }, basalt: { over: 1.6, rim: 0.05, flat: 0.8 },
  rust_rock: { over: 2.6, rim: 0.1, flat: 0.8 }, rust_mud: { shore: 'bank', over: 2.3, rim: 0.1 }, barrow_earth: { over: 3, rim: 0.12 }, keep_mud: { shore: 'bank', over: 3, rim: 0.12 }, fen_mud: { shore: 'bank', over: 3, rim: 0.12 }, root_earth: { shore: 'bank', over: 3, rim: 0.14 },
  moss_stone: { over: 1.8, rim: 0.1, flat: 0.85 }, sol_dust: { over: 1.5, rim: 0.05 },
  // (a cave's floor of broken rock: facets that all lie one way, kept so (turned, a heap of shards), and quiet: it was as light
  // as the hero and louder than the fight)
  crag: { over: 1.4, rim: 0.05, turn: false, flat: 0.42, ns: 0.45, lift: 0.76, tint: [86, 82, 80, 0.55] },
  // (a barrow's own turf, from under it: convert.js's wall tops, deepland.js quietTop)
  barrow_moss: { ...GRASS, over: 6.3, rim: 0.2, flat: 0.7 }, magma_floor: { over: 0.8, rim: 0 }, pool_bed: { shore: 'bed', over: 0.7, rim: 0 }, sea_shingle: { shore: 'bank', over: 2, rim: 0.1 }, sea_rock_top: { over: 1.6, rim: 0.05 },
  // (Thornwick's cobbles, 0.90 of their own mean at dusk against the hero's 0.62: people sank into them, as the foes did
  // on the ramparts before those got a quieter copy, world.js rampart_cobble)
  cobblestone: { flat: 0.52, lift: 1.08, ns: 0.5 }, frost_cobble: { flat: 0.6, ns: 0.6 }, cinder_cobble: { flat: 0.75, ns: 0.7 }, farmland: { over: 1.2, rim: 0.05, flat: 0.9, ns: 1 },
};
const STONEY = /cobble|flag|slab|tiles|ledger|paver|farmland|sandstone|limestone|rune_inlay|redrock/, BUILT = /deck|plank|board|straw|thatch|_cap$|_top$|_top_ice$|glass_floor/;
/** what a top does at an edge @param {string} name @returns {TopLook} */
export function topLook(name) {
  const own = TOPS[name], stone = STONEY.test(name), built = !own && BUILT.test(name);
  return /** @type {TopLook} */ ({ ...(stone || built ? STONE : SOFT), ...(built ? { kind: 'built', roll: 0, flat: 1, ns: 1 } : null), ...(own || null) });
}
/** earth among a cave's broken rock: brown slate, not ochre (2.4 times the quieted rock beside it, its patches were the
 *  brightest marks round a dark boss) @param {string} name @returns {TopLook} */
export const caveLook = (name) => (name === 'dirt' ? { ...topLook(name), flat: 0.6, ns: 0.7, lift: 0.74, tint: [92, 84, 76, 0.5] } : topLook(name));
/** whether two tops at one height mix along a crooked edge (else each keeps its tile) @param {TopLook} a @param {TopLook} b */
export const mixes = (a, b) => a === b || (a.kind !== 'built' && b.kind !== 'built' && !(a.kind === 'stone' && b.kind === 'stone'));

// ── the tile map the shader reads ───────────────────────────────────────────────────────────────────────────────────
/** a tile that never mixes: void, a stair, a top the splat doesn't draw; and, in alpha, no bank to give way to */
export const NO_LAYER = 255;
/** the flags in the tile map's blue: something next to it differs (else the shader asks once and is done); stone; built; bent (a bank's or a bed's slope, shore.js) */
export const MIXED = 1, STONE_BIT = 2, BUILT_BIT = 4, BENT = 8;
/**
 * The tile-id texture, RGBA8, a texel a tile: r the layer, g the ground it lies in (only tiles of one ground mix: its
 * height, or the banks' and beds' one bent ground, shore.js), b flags, a the layer of bare earth a bank shows (the
 * nearest within three tiles, else the level's first).
 * MIXED reads a tile's own ring alone: the warp pushes a point half a unit at most, where a tile two away weighs 0.11 of
 * the vote, under what the shader draws (splat.js: 0.19).
 * @param {number} W @param {number} D
 * @param {(i: number, j: number) => { layer: number, ground: number, bent?: boolean } | null} at
 * @param {TopLook[]} looks by layer
 */
export function packTiles(W, D, at, looks) {
  const px = new Uint8Array(W * D * 4), cell = [], first = looks.findIndex((l) => l.shore === 'bank');
  for (let j = 0; j < D; j++) for (let i = 0; i < W; i++) {
    const c = at(i, j), o = (j * W + i) * 4; cell.push(c);
    px[o] = c ? c.layer : NO_LAYER; px[o + 1] = c ? c.ground : NO_LAYER; px[o + 3] = NO_LAYER;
  }
  for (let j = 0; j < D; j++) for (let i = 0; i < W; i++) {
    const c = cell[j * W + i], o = (j * W + i) * 4; if (!c) continue;
    const me = looks[c.layer]; let f = me.kind === 'stone' ? STONE_BIT : me.kind === 'built' ? BUILT_BIT : 0;
    if (me.kind !== 'built') out: for (let y = Math.max(0, j - 1); y <= Math.min(D - 1, j + 1); y++) for (let x = Math.max(0, i - 1); x <= Math.min(W - 1, i + 1); x++) {
      const n = cell[y * W + x]; if (n && n.layer !== c.layer && n.ground === c.ground && mixes(me, looks[n.layer])) { f |= MIXED; break out; }
    }
    if (c.bent) {
      f |= BENT; let near = 99, to = first;
      for (let y = Math.max(0, j - 3); y <= Math.min(D - 1, j + 3); y++) for (let x = Math.max(0, i - 3); x <= Math.min(W - 1, i + 3); x++) {
        const n = cell[y * W + x], d = Math.abs(x - i) + Math.abs(y - j); if (n && d < near && n.ground === c.ground && looks[n.layer].shore === 'bank') { near = d; to = n.layer; }
      }
      if (to >= 0) px[o + 3] = to;
    }
    px[o + 2] = f;
  }
  return px;
}

/**
 * Who votes round each tile, RGBA8, three texels a tile (3W × D): the layers of the eight round it row by row, NO_LAYER
 * for one that has none (another ground, a deck, a stone against a stone), then the three layers other than its own met
 * most among them. So the shader's vote is four fetches and a few dot products, with no loop.
 * @param {number} W @param {number} D @param {Uint8Array} px packTiles' @returns {Uint8Array}
 */
export function packRing(W, D, px) {
  const out = new Uint8Array(W * D * 12).fill(NO_LAYER);
  for (let j = 0; j < D; j++) for (let i = 0; i < W; i++) {
    const o = (j * W + i) * 4, at = o * 3; if (!(px[o + 2] & MIXED)) continue;
    /** @type {Map<number, number>} */ const met = new Map(); let n = 0;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
      if (!a && !b) continue; const x = i + a, y = j + b, q = (y * W + x) * 4, k = at + n++;
      if (x < 0 || y < 0 || x >= W || y >= D || px[q + 1] !== px[o + 1] || px[q + 2] & BUILT_BIT || (px[q] !== px[o] && px[q + 2] & px[o + 2] & STONE_BIT)) continue;
      out[k] = px[q]; if (px[q] !== px[o]) met.set(px[q], (met.get(px[q]) || 0) + (a && b ? 1 : 2));
    }
    [...met].sort((p, q) => q[1] - p[1]).slice(0, 3).forEach(([l], k) => { out[at + 8 + k] = l; });
  }
  return out;
}

// ── past the level's edge (terrain.js lookOuter) ───────────────────────────────────────────────────────────────────
/** how far under the edge Luminati lays the land round a level (Scenery.js makeOuterHeight) */
export const PAST_LIFT = 0.04;
/** how much of the level's own light a point d units past its edge takes: all of it at the edge, none 12 units on @param {number} d */
export const outerEase = (d) => { const u = Math.max(0, Math.min(1, 1 - (d - 1) / 11)); return u * u * (3 - 2 * u); };

// ── the bent ground: banks that slope into their water ──────────────────────────────────────────────────────────────
/** a bank's height read as this (Luminati's units): its own 0.5 put the waterline (0.4) inside the walked bank tile */
export const BANK_H = 0.84;
/** the lowest a land tile's inside lies over the waterline: a hair, so no one stands wading where the sim has dry land
 *  (tools/capture/pathing.mjs `sunk`); the waterline may wander over its rim alone */
export const DRY = 0.025;
/** how far in from the level's edge a beach begins to go down to the sea past it, units */
export const OUT = 2;
/** how far over the water it stands there, and how it goes on out past the edge into the sea: a spit a unit to three long, `d`
 *  units past the edge at (x, z) (the outer ground's height, world.js seaAir) */
export const SPIT = 0.12;
/** @param {number} level @param {number} d @param {number} x @param {number} z */
export const seaSpit = (level, d, x, z) => { const R = 0.7 + 2.4 * tileNoise(x / 2.7, z / 2.7, 89, 997); return level + SPIT * (1 - d / R) - 0.3 * Math.max(0, d - R); };
/** lattice steps a tile (Luminati's TileMap SUB) */
export const LAT = 4;
/** the quadratic B-spline's three weights at f in -0.5..0.5 of the middle one @param {number} f */
export const spline = (f) => [0.5 * (0.5 - f) * (0.5 - f), 0.75 - f * f, 0.5 * (0.5 + f) * (0.5 + f)];
/**
 * The ground's height on the quarter-unit lattice, (4W + 1) × (4D + 1), where a level's soft tiles lie at different
 * heights: their vote (above), so a bank is a slope and its waterline a curve. NaN where nothing bends (the tile's own
 * height stands). A tile that isn't soft (a wall, a deck, a quay, a cobbled street) has no vote and stays as it is.
 * @param {number} W @param {number} D
 * @param {(i: number, j: number) => number} soft a soft tile's height, NaN for any other
 * @param {(i: number, j: number) => boolean} [cut] a hole's tile (a split's, the ground cut sheer down into it): the ground
 *   comes level again over the last unit before it, so the hole's wall and its cap still meet the ground
 * @param {number} [level] the water's
 * @param {(i: number, j: number) => boolean} [sea] a beach's tile with the sea past the level's edge: over its last units (OUT) it goes down
 *   under the water (cut off square, it stood in the bay as a slice of cake)
 * @returns {{ h: Float32Array, on: Uint8Array } | null} on: a flag a tile; null when no tile bends
 */
export function bend(W, D, soft, cut, level = 0.4, sea = undefined) {
  const S = new Float32Array(W * D), on = new Uint8Array(W * D); let any = false;
  for (let j = 0; j < D; j++) for (let i = 0; i < W; i++) S[j * W + i] = soft(i, j);
  for (let j = 0; j < D; j++) for (let i = 0; i < W; i++) {
    const s = S[j * W + i]; if (s !== s) continue;
    let bent = !!sea && Math.min(i, j, W - 1 - i, D - 1 - j) < OUT && sea(i, j);
    for (let y = Math.max(0, j - 2); y <= Math.min(D - 1, j + 2) && !bent; y++) for (let x = Math.max(0, i - 2); x <= Math.min(W - 1, i + 2); x++) { const n = S[y * W + x]; if (n === n && Math.abs(n - s) > 1e-3) { bent = true; break; } }
    if (bent) { on[j * W + i] = 1; any = true; }
  }
  if (!any) return null;
  const LW = LAT * W + 1, h = new Float32Array(LW * (LAT * D + 1)).fill(NaN), o = [0, 0];
  for (let j = 0; j < D; j++) for (let i = 0; i < W; i++) {
    if (!on[j * W + i]) continue;
    for (let r = 0; r <= LAT; r++) for (let c = 0; c <= LAT; c++) {
      const p = (j * LAT + r) * LW + i * LAT + c; if (h[p] === h[p]) continue;
      const x = i + c / LAT, z = j + r / LAT; warpAt(x, z, o);
      const gx = x + o[0], gz = z + o[1], ci = Math.floor(gx), cj = Math.floor(gz), wx = spline(gx - ci - 0.5), wz = spline(gz - cj - 0.5);
      let sum = 0, w = 0, lo = 1e9, hi = -1e9;
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
        const q = ci + a, t = cj + b; if (q < 0 || t < 0 || q >= W || t >= D) continue;
        const v = S[t * W + q]; if (v !== v) continue;
        const k = wx[a + 1] * wz[b + 1]; sum += v * k; w += k; if (v < lo) lo = v; if (v > hi) hi = v;
      }
      if (w < 1e-4) { h[p] = S[j * W + i]; continue; }
      const y = sum / w, k = hi - lo > 1e-3 ? (y - lo) / (hi - lo) : 0;
      h[p] = y + 4 * k * (1 - k) * (tileNoise(x / 0.7, z / 0.7, 97, 997) - 0.5) * 0.1 * Math.min(1, hi - lo);   // (a few lumps on the slope)
      if (r % LAT && c % LAT && S[j * W + i] > level && h[p] < level + DRY) h[p] = level + DRY;
      // (at the level's edge the ground beyond stands on the tiles' own heights: the bend dies out over the last unit)
      let e = Math.min(x, z, W - x, D - z);
      if (cut) for (let q = Math.floor(z) - 1; q <= Math.floor(z) + 1; q++) for (let t = Math.floor(x) - 1; t <= Math.floor(x) + 1; t++) if (t >= 0 && q >= 0 && t < W && q < D && cut(t, q)) e = Math.min(e, Math.hypot(Math.max(t - x, 0, x - t - 1), Math.max(q - z, 0, z - q - 1)));
      if (sea && sea(i, j) && Math.min(x, z, W - x, D - z) < OUT) {
        // (down to a hand over the water at the edge, never under it: no one stands wading. seaSpit takes it on from there)
        const d = Math.min(x, z, W - x, D - z), n = tileNoise(x / 1.3, z / 1.3, 83, 997), u = Math.max(0, Math.min(1, (d - 0.3 - 0.5 * n) / (OUT - 0.8))), low = level + SPIT;
        h[p] = Math.max(low, low + (h[p] - low) * u * u * (3 - 2 * u)); e = Math.max(e, 1);
      }
      if (e < 1) {
        let own = -1e9; for (const q of [x - 0.01, x + 0.01]) for (const t of [z - 0.01, z + 0.01]) { const v = q >= 0 && t >= 0 && q < W && t < D ? S[Math.floor(t) * W + Math.floor(q)] : NaN; if (v > own) own = v; }
        if (own > -1e8) h[p] = own + (h[p] - own) * e * e * (3 - 2 * e);
      }
    }
  }
  return { h, on };
}
/** a lattice's height at a point, NaN where it doesn't bend @param {Float32Array} h @param {number} W @param {number} D @param {number} x @param {number} z */
export function latticeAt(h, W, D, x, z) {
  const LW = LAT * W + 1, u = Math.max(0, Math.min(LAT * W - 1e-3, x * LAT)), v = Math.max(0, Math.min(LAT * D - 1e-3, z * LAT)), i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, p = j * LW + i;
  return (h[p] * (1 - f) + h[p + 1] * f) * (1 - g) + (h[p + LW] * (1 - f) + h[p + LW + 1] * f) * g;
}
