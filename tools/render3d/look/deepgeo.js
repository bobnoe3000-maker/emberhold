// deepgeo.js — the Deep (part `deep` of the AAA look, a PROTOTYPE: docs/aaa-look-proposal.md): what lies round a dungeon's
// rooms, as one mesh's plain arrays. Pure: no three.js, no DOM, so node can test it (test/look-deep.test.mjs).
//
// A dungeon's floor stood in an empty black (convert.js: every tile that touches no floor is nothing), a third to a half of
// a phone's frame. Here that nothing is filled by its kit (KINDS): the earth a barrow is dug in, the drowned ruin an abbey
// is one court of, a keep's lower roofs and yard, the black cliffs over a forge's fire, the crater's glass, a hillside.
//
//   · THE RULE. The camera never turns: it looks down 30° from the south-east. Something at height y covers what lies
//     behind it for (y - 1) · 1.2247 tiles along (-1, -1). So over every spot there's a height nothing may pass (`free`):
//     whatever stands in the Deep can't cover a tile of the level, floor, wall or stair. Each face is held to it as it's
//     laid down (put), whoever asked for it.
//   · ONE LIGHT, baked: the dungeon's key (light-table.js DEEP_KEY, from screen left and high), a little of the sky, each
//     fire's and lamp's spill, and the dark it all goes into: by depth to the kit's own hue, by distance to the level's
//     backdrop. Only the faces this camera sees are made.
//   · every choice is a hash of where it stands: the same Deep every visit. No Math.random.

/** how far past the level it goes, tiles */
export const MARGIN = 13;
const S = Math.SQRT1_2, P30 = Math.PI / 6;
/** toward the camera (yaw 45°, pitch 30°) */
export const VIEW = [S * Math.cos(P30), Math.sin(P30), S * Math.cos(P30)];
/** tiles along each axis a unit of height covers behind it */
export const COVER = VIEW[0] / VIEW[1];
const KEY = (() => { const a = (-35 * Math.PI) / 180, e = (55 * Math.PI) / 180; return [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)]; })();

/** 0..1, by two whole numbers and a stream */
export function rnd(a, b, s = 0) { let h = Math.imul((a | 0) ^ 0x27d4eb2d, 0x165667b1) ^ Math.imul((b | 0) ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul((s | 0) + 7, 0xc2b2ae35); h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); h = Math.imul(h ^ (h >>> 12), 0x297a2d39); return ((h ^ (h >>> 15)) >>> 0) / 4294967296; }
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), mix = (a, b, u) => a + (b - a) * u, sm = (a, b, v) => { const u = clamp((v - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
/** smooth noise, 0..1, a step every `cell` */
export function noise(x, y, s, cell) {
  x /= cell; y /= cell; const x0 = Math.floor(x), y0 = Math.floor(y), u = sm(0, 1, x - x0), v = sm(0, 1, y - y0);
  const a = rnd(x0, y0, s), b = rnd(x0 + 1, y0, s), c = rnd(x0, y0 + 1, s), d = rnd(x0 + 1, y0 + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

/**
 * The kinds: what a kit's rooms are cut out of or stand in. `mass` the lie of it (rock: earth or rock closed round the
 * rooms, falling away before them and rising behind; ruin: the rest of the same building, roofless, its walls in the
 * rooms' own stone; roofs: neighbouring roofs behind, the yard before; chasm: cliffs down into the dark). `top`, `side`
 * its ground's textures ('own': the nearest wall's). `floor` how far down it goes, `water` black water at that height.
 * `amb`, `key` the light on it, `tint` its colour; `hue` what the depths go to (linear), `mist` the bank in them (High);
 * `glow` a texture's own fire. `set` what stands about in it, each its odds a tile.
 * @type {Record<string, any>}
 */
export const KINDS = {
  // the Vale's barrows: the mound's own earth, its roots and field stones, a slab or two of an older grave
  barrow: { mass: 'rock', top: 'barrow_earth', side: 'barrow_cut', amb: 0.09, key: 0.23, tint: [1, 0.9, 0.8], hue: [0.0026, 0.0021, 0.0018], mist: [0.008, 0.0068, 0.0058], rise: 3.6, drop: 2.6, amp: 1.1, set: { root: 0.1, boulder: 0.12, slab: 0.04 } },
  cave: { mass: 'rock', top: 'cinder_earth', side: 'barrow_cut', amb: 0.1, key: 0.25, tint: [0.88, 0.88, 0.94], hue: [0.0019, 0.0020, 0.0025], mist: [0.0062, 0.0065, 0.0075], rise: 4.2, drop: 3.4, amp: 1.5, set: { spire: 0.1, boulder: 0.12, root: 0.03, stake: 0.01 } },
  mire: { mass: 'rock', gain: 0.9, top: 'fen_peat_top', side: 'fen_peat', amb: 0.1, key: 0.24, tint: [0.95, 1, 0.86], hue: [0.0016, 0.0027, 0.0022], mist: [0.005, 0.0082, 0.0066], rise: 2.6, drop: 3.0, amp: 1.0, water: -2.3, set: { root: 0.08, reeds: 0.1, stake: 0.03, boulder: 0.05 } },
  // the Fens' drowned stone, and any hall under water: the rest of its cloister, arcades and stumps in black water
  drowned: { mass: 'ruin', gain: 0.8, top: 'own', side: 'own', amb: 0.078, key: 0.2, tint: [0.78, 0.94, 1.12], hue: [0.0012, 0.0029, 0.0038], mist: [0.0042, 0.0088, 0.0108], water: -4, rise: 2.4, set: { stump: 0.04, block: 0.012 } },
  chapel: { mass: 'ruin', top: 'own', side: 'own', amb: 0.075, key: 0.18, tint: [0.72, 0.86, 1.06], hue: [0.0014, 0.0030, 0.0032], mist: [0.0046, 0.0088, 0.0094], water: -4, rise: 2.4, set: { stump: 0.04, block: 0.012 } },
  crypt: { mass: 'ruin', top: 'own', side: 'own', earth: 'barrow_earth', cut: 'barrow_cut', amb: 0.075, key: 0.19, tint: [1, 0.94, 0.86], hue: [0.0023, 0.0021, 0.0021], mist: [0.0076, 0.0068, 0.0062], floor: -3, rise: 2.4, set: { stump: 0.03, block: 0.05, slab: 0.015, root: 0.02 } },
  // (the Hospice, the Glass Keep: the same under three hundred winters)
  icecrypt: { mass: 'ruin', flat: 0.95, top: 'own', side: 'own', earth: 'pass_cap', cut: 'pass_rock', amb: 0.06, key: 0.13, tint: [0.8, 0.92, 1.12], hue: [0.0018, 0.0026, 0.0046], mist: [0.0056, 0.0074, 0.0112], floor: -3, rise: 2.4, set: { stump: 0.03, block: 0.05, spire: 0.015 } },
  rootcrypt: { mass: 'ruin', gain: 0.5, top: 'own', side: 'own', earth: 'root_earth', cut: 'root_earth', amb: 0.085, key: 0.2, tint: [1, 0.93, 0.8], hue: [0.0026, 0.0022, 0.0016], mist: [0.0076, 0.0068, 0.0052], floor: -2.6, rise: 2.2, set: { root: 0.16, block: 0.04, stump: 0.02 } },
  // under a roof by night: the neighbours' roofs behind, the yard before, falling off to lower ones
  roofs: { mass: 'roofs', roof: ['roof_slate', 'roof_oldtile'], top: 'dirt', side: 'dirt_side', amb: 0.075, key: 0.2, tint: [0.9, 0.93, 1.0], hue: [0.0017, 0.0019, 0.0028], mist: [0.0056, 0.0062, 0.0084], rise: 2.6, drop: 2.4, amp: 0.5, set: { boulder: 0.03, stake: 0.03, block: 0.02 } },
  offices: { mass: 'roofs', roof: ['roof_slate', 'roof_oldtile'], top: 'cinder_cobble', side: 'rust_rock', amb: 0.08, key: 0.21, tint: [0.94, 0.94, 1.0], hue: [0.0019, 0.0019, 0.0025], mist: [0.0062, 0.0062, 0.0078], rise: 2.6, drop: 1.6, amp: 0.45, set: { boulder: 0.02, stake: 0.03, block: 0.04 } },
  barns: { mass: 'roofs', roof: ['roof_thatch', 'roof_turf'], top: 'wood_ground', side: 'wood_bank', amb: 0.085, key: 0.21, tint: [1, 0.94, 0.8], hue: [0.0022, 0.0021, 0.0015], mist: [0.007, 0.0066, 0.005], rise: 2.6, drop: 1.8, amp: 0.7, set: { boulder: 0.04, stake: 0.05, root: 0.04, reeds: 0.03 } },
  // Wickham Keep's hall over its cellars: its lower roofs behind, the crag it stands on before
  keephall: { mass: 'roofs', gain: 0.52, roof: ['roof_slate', 'roof_slate'], top: 'cinder_earth', side: 'barrow_cut', amb: 0.1, key: 0.25, tint: [0.76, 0.86, 1.0], hue: [0.0021, 0.0021, 0.0025], mist: [0.007, 0.007, 0.0078], rise: 3.4, drop: 3.6, amp: 1.5, set: { boulder: 0.1, spire: 0.04 } },
  // the Reach: the works go on, brick and slag, its spill still running under it
  works: { mass: 'ruin', gain: 1, top: 'own', side: 'own', earth: 'cinder_earth', cut: 'slag_brick', flow: 0.075, amb: 0.085, key: 0.18, tint: [1, 0.9, 0.84], hue: [0.0036, 0.0021, 0.0016], mist: [0.0105, 0.006, 0.0044], up: [0.055, 0.016, 0.004], glow: 0.1, floor: -4, rise: 2.8, set: { stack: 0.02, boulder: 0.07, block: 0.03 } },
  yards: { mass: 'ruin', gain: 0.95, top: 'own', side: 'own', earth: 'cinder_earth', cut: 'rust_rock', amb: 0.09, key: 0.21, tint: [0.94, 0.92, 0.96], hue: [0.0022, 0.0020, 0.0024], mist: [0.0072, 0.0066, 0.0074], floor: -3, rise: 2.8, set: { stack: 0.02, boulder: 0.08, block: 0.03 } },
  magma: { mass: 'chasm', gain: 0.5, top: 'cinder_earth', side: 'rust_rock', flow: 0.11, amb: 0.1, key: 0.2, tint: [1, 0.88, 0.82], hue: [0.0065, 0.0022, 0.001], mist: [0.016, 0.0058, 0.0026], up: [0.13, 0.034, 0.006], glow: 0.22, floor: -5.4, fog1: -15, rise: 4, amp: 1.5, set: { spire: 0.07, boulder: 0.09 } },
  // the crater: the Soulcracks' black glass, and the Throne on its piers over the ember that made it
  glass: { mass: 'chasm', gain: 1.9, top: 'basalt', side: 'glass_basalt', amb: 0.08, key: 0.22, tint: [0.92, 0.88, 1.1], hue: [0.0034, 0.0019, 0.0068], mist: [0.0084, 0.0052, 0.0156], up: [0.03, 0.012, 0.075], floor: -9, fog1: -13, rise: 3.6, amp: 1.7, set: { shard: 0.1, spire: 0.05, boulder: 0.05 } },
  throne: { mass: 'piers', gain: 1.35, top: 'rune_cap', side: 'rune_cap', rock: 'glass_basalt', amb: 0.1, key: 0.24, tint: [0.95, 0.92, 1.05], hue: [0.0034, 0.0022, 0.0052], mist: [0.0088, 0.006, 0.0124], up: [0.012, 0.006, 0.022], floor: -10, fog1: -14, rise: 3.4, amp: 1.4, set: { shard: 0.05, boulder: 0.03 } },
  pit: { mass: 'piers', gain: 1.25, top: 'rune_cap', side: 'rune_cap', rock: 'basalt_cliff', flow: 0.085, amb: 0.1, key: 0.22, tint: [1, 0.9, 0.86], hue: [0.0068, 0.0020, 0.0012], mist: [0.0165, 0.0054, 0.003], up: [0.08, 0.018, 0.005], glow: 0.2, floor: -6.5, fog1: -16, rise: 3.4, amp: 1.4, set: { shard: 0.02, boulder: 0.05 } },
  // in the open: Wickham's hill, its pines under it; the Heights' crag in snow
  hill: { mass: 'rock', top: 'grass_dark', side: 'barrow_cut', amb: 0.16, key: 0.24, tint: [0.88, 0.95, 1.05], hue: [0.0085, 0.011, 0.020], mist: [0.016, 0.02, 0.034], rise: -4.5, drop: 6, amp: 1.6, fog0: 1, fog1: -11, set: { pine: 0.12, boulder: 0.05 } },
  crag: { mass: 'rock', flat: 0.94, top: 'pass_cap', side: 'pass_rock', amb: 0.05, key: 0.11, tint: [0.8, 0.92, 1.15], hue: [0.0020, 0.0028, 0.0052], mist: [0.006, 0.008, 0.013], rise: 4.2, drop: 5, amp: 1.7, fog1: -10, set: { spire: 0.04, boulder: 0.1 } },
  // a ship's timbers round her decks, and black water under them; a tower's foot in the sea
  ship: { mass: 'ship', top: 'wood_planks_dark', side: 'wood_planks_dark', amb: 0.09, key: 0.22, tint: [1, 0.92, 0.82], hue: [0.0014, 0.0022, 0.0032], mist: [0.0048, 0.0068, 0.0092], water: -3, rise: 2, set: {} },
// (the Seventh Tower over the drowned fleet's own sea: her outworks standing in it, broken)
  sea: { mass: 'ruin', bare: true, gain: 0.62, top: 'own', side: 'own', amb: 0.09, key: 0.18, tint: [0.84, 0.94, 1.1], hue: [0.0052, 0.0088, 0.019], mist: [0.010, 0.016, 0.030], floor: -6.1, fog1: -12, rise: 1, set: {} },
  // a town on its hill under the ramparts, by night: its lower streets' roofs going down into the haze
  town: { mass: 'roofs', gain: 1, below: [-3.6, 4.5], many: 0.3, front: true, roof: ['roof_slate', 'roof_slate', 'roof_red'], top: 'cobblestone', side: 'rampart_wall', amb: 0.12, key: 0.24, tint: [0.86, 0.94, 1.1], glow: 0.5, hue: [0.0095, 0.0135, 0.0225], mist: [0.018, 0.0245, 0.038], floor: -10, fog0: -2, fog1: -15, rise: 0, amp: 0.4, set: {} },
};
/** the light's textures are made of these, whatever the kind: painted by deep.js */
export const WATER_TEX = 'deep:water', LAVA_TEX = 'deep:lava';

/**
 * @typedef {{ kind: string, W: number, D: number, y: Float32Array, own: Uint8Array, stones: { side: string, top: string }[],
 *   lamps: { x: number, y: number, z: number, c: number[], r: number }[], seed: number, back: string }} DeepIn
 *   the level's tiles: `y` each one's top (units; NaN: nothing there), `own` its stone in `stones`; `back` the backdrop's colour
 */

/** @param {DeepIn} D @param {{ low?: boolean }} [o] */
export function deepMesh(D, o = {}) {
  const K = KINDS[D.kind], low = !!o.low, M = MARGIN, W = D.W, H = D.D, GX = W + 2 * M, GZ = H + 2 * M, seed = D.seed | 0;
  // ── the lie of the level ──
  const lvY = new Float32Array(GX * GZ).fill(NaN), nx = new Int16Array(GX * GZ).fill(9999), nz = new Int16Array(GX * GZ).fill(9999);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const y = D.y[j * W + i]; if (y === y) { const c = (j + M) * GX + i + M; lvY[c] = y; nx[c] = 0; nz[c] = 0; } }
  const isLv = (i, j) => { i += M; j += M; return i >= 0 && j >= 0 && i < GX && j < GZ && lvY[j * GX + i] === lvY[j * GX + i]; };
  // each spot's nearest tile of the level (its offset), two passes and back
  const near = (c, d, ox, oz) => { const ax = nx[d] + ox, az = nz[d] + oz; if (nx[d] !== 9999 && (nx[c] === 9999 || ax * ax + az * az < nx[c] * nx[c] + nz[c] * nz[c])) { nx[c] = ax; nz[c] = az; } };
  for (let j = 0; j < GZ; j++) {
    for (let i = 0; i < GX; i++) { const c = j * GX + i; if (i) near(c, c - 1, 1, 0); if (j) { near(c, c - GX, 0, 1); if (i) near(c, c - GX - 1, 1, 1); if (i < GX - 1) near(c, c - GX + 1, -1, 1); } }
    for (let i = GX - 2; i >= 0; i--) near(j * GX + i, j * GX + i + 1, -1, 0);
  }
  for (let j = GZ - 1; j >= 0; j--) {
    for (let i = GX - 1; i >= 0; i--) { const c = j * GX + i; if (i < GX - 1) near(c, c + 1, -1, 0); if (j < GZ - 1) { near(c, c + GX, 0, -1); if (i < GX - 1) near(c, c + GX + 1, -1, -1); if (i) near(c, c + GX - 1, 1, -1); } }
    for (let i = 1; i < GX; i++) near(j * GX + i, j * GX + i - 1, 1, 0);
  }
  const cellAt = (x, z) => clamp(Math.floor(z) + M, 0, GZ - 1) * GX + clamp(Math.floor(x) + M, 0, GX - 1);
  /** from a point: [how far the level's nearest tile is, how much it lies toward the camera from here (1: we're behind it), its cell] */
  const at = (x, z) => {
    const c = cellAt(x, z); if (nx[c] === 9999) return [99, 0, -1];
    const ti = (c % GX) - nx[c], tj = ((c / GX) | 0) - nz[c], px = clamp(x + M, ti, ti + 1) - M, pz = clamp(z + M, tj, tj + 1) - M, dx = px - x, dz = pz - z, d = Math.hypot(dx, dz);
    return [d, d > 1e-3 ? ((dx + dz) * S) / d : 0, tj * GX + ti];
  };
  /** the height nothing may pass here: 1 and what the tiles behind it, down the camera's line, leave it */
  const free = (x, z) => {
    let t = 0.04; for (; t < 14; t += t < 1 ? 0.08 : 0.2) { const i = Math.floor(x - t), j = Math.floor(z - t), w = Math.min(0.2, t * 0.6); if (i < -M && j < -M) return 99; if (isLv(i, j) || isLv(Math.floor(x - t + w), Math.floor(z - t - w)) || isLv(Math.floor(x - t - w), Math.floor(z - t + w))) break; }
    return t >= 14 ? 99 : 1 + Math.max(0, t - 0.2) / COVER;
  };

  // ── the mesh ──
  const pos = /** @type {number[]} */ ([]), uv = /** @type {number[]} */ ([]), col = /** @type {number[]} */ ([]), fx = /** @type {number[]} */ ([]), idx = /** @type {number[]} */ ([]);
  const tex = /** @type {string[]} */ ([]), layer = (n) => { let i = tex.indexOf(n); if (i < 0) i = tex.push(n) - 1; return i; };
  const lamps = D.lamps, T = K.tint;
  let dropped = 0;
  /** a point's light and dark: pushed with it */
  const shade = (x, y, z, a, b, c, ao, t) => {
    const [d, bk] = at(x, z); if (bk > 0) ao *= mix(1, mix(0.35, 1, sm(0.2, 2.6, d)), sm(0, 0.4, bk));   // (darkest close behind a room's back wall, so its top stands clear of it)
    const k = Math.max(0, a * KEY[0] + b * KEY[1] + c * KEY[2]), l = (K.amb * (0.55 + 0.45 * b) + K.key * k) * ao;
    let r = l * T[0] * t[0], g = l * T[1] * t[1], bl = l * T[2] * t[2];
    if (K.up) { const q = (1 - sm(K.floor + 0.5, -0.5, y)) * (0.55 - 0.45 * b); r += K.up[0] * q; g += K.up[1] * q; bl += K.up[2] * q; }   // (the fire under it, on what hangs over)
    for (const q of lamps) { const dx = q.x - x, dz = q.z - z, R = q.r * 1.5; if (dx > R || dx < -R || dz > R || dz < -R) continue; const dy = q.y - y, d2 = dx * dx + dy * dy + dz * dz; if (d2 > R * R) continue;
      const d = Math.sqrt(d2), n = 0.35 + 0.65 * Math.max(0, (a * dx + b * dy + c * dz) / Math.max(0.2, d)), f = 1 - d / R, p = (f * f * n * ao) / (0.6 + 0.22 * d2); r += q.c[0] * p * t[0]; g += q.c[1] * p * t[1]; bl += q.c[2] * p * t[2]; }
    const R1 = MARGIN - 2.5, edge = Math.max(sm(3.5, R1, d + (bk > 0 ? 0 : -1)), sm(4.2, 8.5, y)), deep = sm(K.fog0 ?? 0.5, K.fog1 ?? -9, y);
    const e = (v) => Math.round(255 * Math.sqrt(clamp(v, 0, 1)));
    col.push(e(r), e(g), e(bl), Math.round(255 * edge)); return deep;
  };
  /** a face, its corners round it (seen from the camera: anticlockwise), `lay` its texture, ao a corner each, `t` a tint.
   *  Not laid at all if it faces away, or breaks the rule @returns {boolean} */
  const put = (pts, lay, ao = 1, t = [1, 1, 1], flag = 0) => {
    const [p, q, , ] = pts, r = pts[pts.length - 1];
    let ax = (q[1] - p[1]) * (r[2] - p[2]) - (q[2] - p[2]) * (r[1] - p[1]), ay = (q[2] - p[2]) * (r[0] - p[0]) - (q[0] - p[0]) * (r[2] - p[2]), az = (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
    const L = Math.hypot(ax, ay, az); if (L < 1e-6) return false; ax /= L; ay /= L; az /= L;
    if (ax * VIEW[0] + ay * VIEW[1] + az * VIEW[2] < 0.02) return false;
    let mx = 0, my = -99, mz = 0; for (const v of pts) { mx += v[0]; mz += v[2]; if (v[1] > my) my = v[1]; if (v[1] > 0.95 && v[1] > free(v[0], v[2]) - 0.02) { dropped++; return false; } }
    if (my > 0.95) { const n = pts.length; for (let i = 0; i < n; i++) { const A = pts[i], B = pts[(i + 1) % n], y = (A[1] + B[1]) / 2; if (y > 0.95 && y > free((A[0] + B[0]) / 2, (A[2] + B[2]) / 2)) { dropped++; return false; } } const cx = mx / n, cz = mz / n; let cy = 0; for (const v of pts) cy += v[1] / n; if (cy > free(cx, cz)) { dropped++; return false; }
      for (const v of pts) { const y = mix(v[1], cy, 0.15); if (y > 0.95 && y > free(mix(v[0], cx, 0.15), mix(v[2], cz, 0.15))) { dropped++; return false; } } }
    const n0 = pos.length / 3, up = ay > 0.62, sx = Math.abs(ax) > Math.abs(az);
    pts.forEach((v, i) => {
      pos.push(v[0], v[1], v[2]); uv.push(up ? v[0] : sx ? -v[2] : v[0], up ? v[2] : -v[1]);
      const deep = shade(v[0], v[1], v[2], ax, ay, az, Array.isArray(ao) ? ao[i] : ao, t); fx.push(lay, Math.round(255 * deep), flag, 0);
    });
    for (let i = 2; i < pts.length; i++) idx.push(n0, n0 + i - 1, n0 + i);
    return true;
  };
  /** a block: its middle, its foot and top, its size; turned by `yaw`; the faces the camera sees. ao at its foot */
  const box = (x, z, y0, y1, w, d, side, top, { yaw = 0, t = [1, 1, 1], foot = 0.45, tt = null } = {}) => {
    const c = Math.cos(yaw), s = Math.sin(yaw), q = (u, v) => [x + u * c + v * s, z - u * s + v * c], a = w / 2, b = d / 2, P = [q(-a, -b), q(a, -b), q(a, b), q(-a, b)];
    put([[P[3][0], y1, P[3][1]], [P[2][0], y1, P[2][1]], [P[1][0], y1, P[1][1]], [P[0][0], y1, P[0][1]]], top, 1, tt || t);
    for (let i = 0; i < 4; i++) { const A = P[i], B = P[(i + 1) % 4]; put([[B[0], y0, B[1]], [A[0], y0, A[1]], [A[0], y1, A[1]], [B[0], y1, B[1]]], side, [foot, foot, 1, 1], t); }
  };
  /** a lump of rock: a squashed, broken ball of few faces */
  const lump = (x, y, z, r, h, side, top, sd, t = [1, 1, 1]) => {
    const n = 6, ring = (k, rr, yy) => Array.from({ length: n }, (_, i) => { const a = ((i + 0.5 * k) / n) * 2 * Math.PI + sd, j = 0.75 + 0.5 * rnd(i, k, sd * 999); return [x + Math.cos(a) * rr * j, yy + (rnd(k, i, sd * 77) - 0.5) * h * 0.25, z + Math.sin(a) * rr * j]; });
    const A = ring(0, r, y - h * 0.25), B = ring(1, r * 0.92, y + h * 0.45), C = [x + r * 0.1, y + h * 0.92, z - r * 0.1];
    for (let i = 0; i < n; i++) { const i1 = (i + 1) % n; put([A[i1], A[i], B[i]], side, [0.4, 0.4, 0.9], t); put([A[i1], B[i], B[i1]], side, [0.4, 0.9, 0.9], t); put([B[i1], B[i], C], top, 1, t); }
  };
  /** a stick from a to b, r thick at each end: the three sides seen */
  const stick = (a, b, r0, r1, side, t = [1, 1, 1], ao = [1, 1]) => {
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = Math.hypot(dx, dy, dz) || 1, D3 = [dx / l, dy / l, dz / l];
    // (across it, seen from the camera; and toward the camera)
    let u = [D3[1] * VIEW[2] - D3[2] * VIEW[1], D3[2] * VIEW[0] - D3[0] * VIEW[2], D3[0] * VIEW[1] - D3[1] * VIEW[0]]; const ul = Math.hypot(...u) || 1; u = u.map((v) => v / ul);
    const w = [u[1] * D3[2] - u[2] * D3[1], u[2] * D3[0] - u[0] * D3[2], u[0] * D3[1] - u[1] * D3[0]], sg = w[0] * VIEW[0] + w[1] * VIEW[1] + w[2] * VIEW[2] < 0 ? -1 : 1;
    const P = (o, r, k, f) => [o[0] + u[0] * r * k + w[0] * sg * r * f, o[1] + u[1] * r * k + w[1] * sg * r * f, o[2] + u[2] * r * k + w[2] * sg * r * f];
    for (const [k0, f0, k1, f1] of [[-1, 0, 0, 0.9], [0, 0.9, 1, 0]]) { const q = [P(a, r0, k0, f0), P(a, r0, k1, f1), P(b, r1, k1, f1), P(b, r1, k0, f0)]; if (!put(q, side, [ao[0], ao[0], ao[1], ao[1]], t)) put(q.reverse(), side, [ao[1], ao[1], ao[0], ao[0]], t); }
  };

  const C = { D, K, thatch: K.roof?.includes('roof_thatch') ? layer('roof_thatch') : -1, low, M, W, H, GX, GZ, seed, isLv, at, free, lvY, layer, put, box, lump, stick, stone: (c) => D.stones[c >= 0 ? D.own[(((c / GX) | 0) - M) * W + (c % GX) - M] : 0] || D.stones[0] };
  ({ rock, ruin, roofs, chasm: rock, piers, ship })[K.mass](C);
  skirts(C); setPieces(C);
  return { pos: new Float32Array(pos), uv: new Float32Array(uv), col: new Uint8Array(col), fx: new Uint8Array(fx), idx: new Uint32Array(idx), tex, tris: idx.length / 3, dropped };
}

/** the ground's own mesh: a jittered grid over everything that isn't the level, `h(x, z, i, j)` its height; each square's
 *  texture by how steep it is; a square whole under `floor` is left out where there's water */
function sheet(C, h, texOf, { ao = 0.5, skip = null } = {}) {
  const { GX, GZ, M, isLv, at, free, seed } = C, X = new Float32Array((GX + 1) * (GZ + 1)), Y = new Float32Array((GX + 1) * (GZ + 1)), Z = new Float32Array((GX + 1) * (GZ + 1));
  for (let j = 0; j <= GZ; j++) for (let i = 0; i <= GX; i++) {
    const a = i - M, b = j - M, v = j * (GX + 1) + i, on = [isLv(a - 1, b - 1), isLv(a, b - 1), isLv(a - 1, b), isLv(a, b)], edge = on.some(Boolean);
    X[v] = a + (edge ? 0 : (rnd(a, b, seed) - 0.5) * 0.66); Z[v] = b + (edge ? 0 : (rnd(b, a, seed + 1) - 0.5) * 0.66);
    // (a corner on the level's own edge takes the lie of the ground beside it, half a tile off)
    let ox = 0, oz = 0; if (edge) for (const [k, di, dj] of [[0, -1, -1], [1, 1, -1], [2, -1, 1], [3, 1, 1]]) if (!on[k]) { ox += di * 0.4; oz += dj * 0.4; }
    let y = h(X[v] + clamp(ox, -0.4, 0.4), Z[v] + clamp(oz, -0.4, 0.4));
    if (edge) { let lo = 99; for (const [k, di, dj] of [[0, -1, -1], [1, 0, -1], [2, -1, 0], [3, 0, 0]]) if (on[k]) lo = Math.min(lo, C.lvY[(b + dj + M) * GX + a + di + M]); y = Math.min(y, lo - 0.06); }
    Y[v] = Math.min(y, free(X[v], Z[v]) - 0.3);
  }
  const reach = M - 2.5;
  for (let j = 0; j < GZ; j++) for (let i = 0; i < GX; i++) {
    const a = i - M, b = j - M; if (isLv(a, b)) continue;
    const [d, , c] = at(a + 0.5, b + 0.5); if (d > reach) continue;
    const v = [(j + 1) * (GX + 1) + i, (j + 1) * (GX + 1) + i + 1, j * (GX + 1) + i + 1, j * (GX + 1) + i];
    if (skip && v.every((q) => Y[q] < skip)) continue;
    const P = v.map((q) => [X[q], Y[q], Z[q]]), mean = (P[0][1] + P[1][1] + P[2][1] + P[3][1]) / 4;
    // (shade in the hollows: how far each corner lies under what's round it)
    const A = v.map((q) => { let m = 0; for (const n of [q - 1, q + 1, q - GX - 1, q + GX + 1]) m += Y[n] ?? Y[q]; return clamp(1 - ao * Math.max(-0.2, m / 4 - Y[q]), 0.25, 1.15); });
    const lay = texOf(P, c, mean), t = 0.86 + 0.28 * rnd(a, b, 5), tt = [t, t, t], k = rnd(a, b, 9) < 0.5 ? 0 : 1;
    for (const f of k ? [[0, 1, 2], [0, 2, 3]] : [[0, 1, 3], [1, 2, 3]]) C.put(f.map((q) => P[q]), lay(f.map((q) => P[q])), f.map((q) => A[q]), tt);
  }
}
/** @type {any} */
const steep = (P) => { const a = P[0], b = P[1], c = P[2], x = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), y = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), z = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); return Math.abs(y) / (Math.hypot(x, y, z) || 1) < (steep.k || 0.62); };

/** earth or rock, the rooms cut out of it: it stands to the back walls' tops and climbs away behind them; before a room it
 *  falls off its foot to a gully, or (a chasm) to the fire or the dark far under it, what runs there running in it */
function rock(C, { top = C.K.top, side = C.K.side, back = true } = {}) {
  steep.k = C.K.flat;
  const { K, at, layer, seed } = C, T1 = layer(top), S1 = layer(side), chasm = K.mass === 'chasm' || K.mass === 'piers' || !!K.front, flow = K.flow ? layer(LAVA_TEX) : -1, bed = K.floor ?? -99;
  sheet(C, (x, z) => {
    const [d, bk, c] = at(x, z), hw = c >= 0 ? C.lvY[c] : 1, n = noise(x, z, seed + 3, 3.1) * 0.65 + noise(x, z, seed + 4, 1.4) * 0.35 - 0.5;
    const up = hw - 0.35 + K.rise * sm(0.8, 6, d) + n * 2 * K.amp * sm(0, 1.5, d), down = chasm ? -1.2 - (-bed - 1.2) * sm(0.1, 2.6 + 2 * noise(x, z, seed + 8, 4), d) + n * 1.6 * K.amp * (1 - 0.7 * sm(1, 3, d)) : -0.5 - K.drop * sm(0.2, 3.2, d) + n * K.amp, u = back ? sm(-0.25, 0.35, bk) * (chasm && C.free(x, z) < 8 ? 1 - sm(0.9, 2.4, d) : 1) : 0;   // (a gap between two rooms goes down, whichever it's nearer)
    let y = mix(down, up, u); const st = 1.15, q = Math.round(y / st + (rnd(Math.floor(x / 3), Math.floor(z / 3), seed) - 0.5) * 0.4) * st; y = mix(y, q, 0.55);   // (in ledges, as earth and rock lie)
    if (K.front) return bed;
    if (flow >= 0) { const v = Math.min(Math.abs(noise(x, z, seed + 12, 5) - 0.5) / K.flow, chasm ? Math.abs(d - 2.6 - 1.2 * noise(x, z, seed + 13, 4)) / 0.7 + (bk > 0.2 && u > 0.5 ? 9 : 0) : 9); y = mix(Math.min(y, bed - 0.1), y, Math.max(u, sm(0.8, 2.6, v))); }   // (what runs there has cut its own bed)
    return Math.max(y, flow >= 0 ? bed - 0.1 : bed);
  }, () => (P) => {
    if (flow >= 0 && P.every((p) => p[1] < bed + 0.35)) return flow;
    return steep(P) ? S1 : T1;
  }, { skip: K.water });
  if (K.water !== undefined) water(C, K.water);
}

/** black water at a height, wherever the level isn't */
function water(C, y) {
  const { GX, GZ, M, isLv, at, put, layer } = C, w = layer(WATER_TEX);
  for (let j = 0; j < GZ; j += 1) for (let i = 0; i < GX; i += 1) { const a = i - M, b = j - M; if (isLv(a, b)) continue; const d = at(a + 0.5, b + 0.5)[0]; if (d > M - 2.5) continue; put([[a, y, b + 1], [a + 1, y, b + 1], [a + 1, y, b], [a, y, b]], w, 1, [1, 1, 1], 255); }
}

/** a length of wall, seen from the side the camera sees: n 'z' (its face to the south, along x) or 'x' (to the east, along
 *  z); u to the right along it, v out from its face. Its opening, if it has one, an arch: [middle, half its width, its
 *  springing's height, its crown's] */
function wall(C, n, x0, z0, len, y0, y1, thick, S1, T1, { open = null, t = [1, 1, 1], foot = 0.35, rag = 0 } = {}) {
  const { put, seed } = C, P = n === 'z' ? (u, v, y) => [x0 + u, y, z0 + v] : (u, v, y) => [x0 + v, y, z0 - u];
  const face = (u0, u1, a0, a1, b0, b1, f0 = foot) => put([P(u0, 0, a0), P(u1, 0, a1), P(u1, 0, b1), P(u0, 0, b0)], S1, [f0, f0, 1, 1], t);
  // its top, broken in steps
  const N = Math.max(1, Math.round(len / 1.5)), tops = Array.from({ length: N }, (_, i) => y1 - (rag ? Math.floor(rnd(Math.round(x0 * 2) + i, Math.round(z0 * 2), seed + 41) * 3) * rag : 0)), topAt = (u) => tops[Math.min(N - 1, Math.max(0, Math.floor((u / len) * N)))];
  const cuts = [0, ...Array.from({ length: N - 1 }, (_, i) => ((i + 1) / N) * len), len];
  const arc = open ? (u) => { const q = Math.min(1, Math.abs(u - open[0]) / open[1]); return open[2] + (open[3] - open[2]) * Math.sqrt(Math.max(0, 1 - Math.pow(q, 1.55))); } : null;
  if (open) { const [m, h] = open; for (let i = 0; i <= 6; i++) cuts.push(m - h + (i / 6) * 2 * h); cuts.sort((a, b) => a - b); }
  for (let i = 0; i + 1 < cuts.length; i++) {
    const a = cuts[i], b = cuts[i + 1]; if (b - a < 1e-3) continue; const m = (a + b) / 2, yt = topAt(m), hole = open && m > open[0] - open[1] && m < open[0] + open[1];
    if (hole) { const ya = Math.min(yt, arc(a)), yb = Math.min(yt, arc(b)); face(a, b, ya, yb, yt, yt, 0.8);
      put([P(a, 0, ya), P(a, -thick, ya), P(b, -thick, yb), P(b, 0, yb)], S1, 0.45, t); }   // (under the arch, where it's seen)
    else face(a, b, y0, y0, yt, yt);
    put([P(a, 0, yt), P(b, 0, yt), P(b, -thick, yt), P(a, -thick, yt)], T1, 1, t);
    if (i + 2 === cuts.length || topAt((cuts[i + 1] + cuts[i + 2]) / 2) < yt - 0.01) put([P(b, 0, i + 2 === cuts.length ? y0 : topAt(b + 0.01)), P(b, -thick, i + 2 === cuts.length ? y0 : topAt(b + 0.01)), P(b, -thick, yt), P(b, 0, yt)], S1, [foot, foot, 1, 1], t);
  }
  if (open) { const u = open[0] - open[1]; put([P(u, 0, y0), P(u, -thick, y0), P(u, -thick, open[2]), P(u, 0, open[2])], S1, [0.3, 0.3, 0.6, 0.6], t); }   // (its near reveal)
}
/** the rest of the same building, roofless: its cross walls in the rooms' stone, arcades of them, broken down low before
 *  the rooms and standing taller behind; between them black water, or the earth it's choked with */
function ruin(C) {
  const { K, GX, GZ, M, isLv, at, free, layer, box, seed, stone } = C, y0 = K.water ?? K.floor;
  if (K.water !== undefined) water(C, K.water);
  else if (!K.bare) {
    steep.k = K.flat; const e = layer(K.earth), cut = layer(K.cut), flow = K.flow ? layer(LAVA_TEX) : -1;
    sheet(C, (x, z) => { const [d, bk] = at(x, z), n = noise(x, z, seed + 3, 2.6), h = y0 + n * 1.5 + 1.6 * (1 - sm(0, 1.6, d)) + (bk > 0.2 ? 3.2 * sm(0.2, 0.6, bk) * (1 - sm(0, 3, d) * 0.4) : 0), y = flow < 0 || bk > 0.2 ? 1 : sm(0.8, 2.8, Math.abs(noise(x, z, seed + 12, 5) - 0.5) / K.flow); return mix(y0 - 0.1, h, y); },
      () => (P) => (flow >= 0 && P.every((p) => p[1] < y0 + 0.3) ? flow : steep(P) ? cut : e));
  }
  // the walls' lines, four to seven tiles apart; between two crossings a length of wall is an arcade, a broken wall, or gone
  const lines = (n, s) => { const o = []; for (let v = 1 + Math.floor(rnd(s, 1, seed) * 3); v < n; v += 4 + Math.floor(rnd(v, s, seed) * 3.6)) o.push(v); return o; }, lx = lines(GX, 11), lz = lines(GZ, 12), TH = 0.7;
  const top = (xs) => { // the height a length of wall may stand to: low before a room, taller behind it, never over the level
    let cap = 99, far = 99, bkS = 0, c0 = -1, hw = 1;
    for (const [x, z] of xs) { if (isLv(Math.floor(x), Math.floor(z))) return null; const [d, bk, c] = at(x, z); if (d < far) { far = d; c0 = c; hw = c >= 0 ? C.lvY[c] : 1; } bkS += bk / xs.length; cap = Math.min(cap, free(x, z) - 0.35); }
    if (far > M - 4) return null; return { cap, d: far, u: sm(-0.2, 0.4, bkS), c: c0, hw };
  };
  const span = (n, i0, j0, len, k) => {
    const x0 = i0 - M + 0.5, z0 = j0 - M + 0.5, pts = []; for (let q = 0; q <= len; q += 0.5) pts.push(n === 'z' ? [x0 + q, z0] : [x0, z0 - q]);
    const q = top(pts); if (!q) return; const r = rnd(k, i0 * 7 + j0, seed + 21); if (r < mix(0.4, 0.24, q.u)) return;
    const st = stone(q.c), h = rnd(j0, i0, seed + 6), y1 = Math.min(q.cap, mix(-0.55 - 1.1 * h, q.hw + 0.2 + K.rise * (0.25 + h) * sm(0.5, 4, q.d), q.u)); if (y1 < y0 + 0.8) return;
    const S1 = layer(st.side), T1 = layer(st.side), g = (0.88 + 0.2 * h) * mix(0.8, 1, q.u), t = [g, g, g], arch = r > mix(0.47, 0.42, q.u) && len >= 3, n1 = arch ? Math.max(1, Math.round(len / 3.6)) : 1, L = len / n1;
    for (let a = 0; a < n1; a++) { const o = arch ? [L / 2, L / 2 - 0.55, mix(y0, y1, 0.45), y1 - 0.4] : null; wall(C, n, n === 'z' ? x0 + a * L : x0 + TH / 2, n === 'z' ? z0 + TH / 2 : z0 - a * L, L, y0, y1, TH, S1, T1, { open: o, t, rag: arch ? 0.25 : 0.5 }); }
  };
  for (const j of lz) for (let k = 0; k + 1 < lx.length; k++) span('z', lx[k], j, lx[k + 1] - lx[k], k);
  for (const i of lx) for (let k = 0; k + 1 < lz.length; k++) span('x', i, lz[k + 1], lz[k + 1] - lz[k], k + 99);
  landmarks(C, y0);
  // the crossings' piers, a little prouder than what they carried
  for (const i of lx) for (const j of lz) { const x = i - M + 0.5, z = j - M + 0.5; if (rnd(i, j, seed + 23) < 0.25) continue; const q = top([[x, z], [x + 0.45, z + 0.45], [x - 0.45, z - 0.45], [x + 0.45, z - 0.45], [x - 0.45, z + 0.45]]); if (!q) continue;
    const h = rnd(i, j, seed + 24), y1 = Math.min(q.cap, mix(-0.4 - h, q.hw + 0.5 + K.rise * (0.4 + h) * sm(0.5, 4, q.d), q.u)), st = stone(q.c); if (y1 < y0 + 0.6) continue;
    const S1 = layer(st.side); box(x, z, y0, y1, 1.02, 1.02, S1, S1, { foot: 0.35 }); box(x, z, y0, y0 + 0.5, 1.4, 1.4, S1, S1, { foot: 0.5 }); }
}

/** what stands over the back of a big room, out of its middle: the gable of a hall gone to ruin, its window tall and
 *  pointed, a cold light behind it; as high as the rule lets it, or not at all */
function landmarks(C, y0) {
  const { K, W, H, M, GX, isLv, free, lvY, layer, seed, stone, put, stick } = C;
  for (const ax of [0, 1]) for (let c = 0; c < (ax ? W : H); c++) for (let t = 0, n = ax ? H : W; t < n; t++) {
    const is = (q) => (ax ? isLv(c, q) && !isLv(c - 1, q) : isLv(q, c) && !isLv(q, c - 1)); if (!is(t)) continue; let e = t; while (e + 1 < n && is(e + 1)) e++;
    const len = e - t + 1, cc = ax ? (t + M) * GX + c + M : (c + M) * GX + t + M, hw = lvY[cc]; const from = t; t = e; if (len < 7 || hw < 2.4) continue;
    const L = 5 + (rnd(c, from, seed + 95) * 2.5), u0 = from + (len - L) * (0.3 + 0.4 * rnd(from, c, seed + 96)), v = c - 2.2, st = stone(cc), S1 = layer(st.side); let cap = 99;
    for (let u = 0; u <= L; u += 0.5) for (const o of [0, -0.8]) { const x = ax ? v + o : u0 + u, z = ax ? u0 + u : v + o; if (isLv(Math.floor(x), Math.floor(z))) cap = 0; cap = Math.min(cap, free(x, z) - 0.4); }
    const y1 = Math.min(cap, hw + 3.4 + rnd(c, from, seed + 97)); if (y1 < hw + 2.2) continue;
    const x0 = ax ? v : u0, z0 = ax ? u0 + L : v, N = ax ? 'x' : 'z', m = L * (0.42 + 0.16 * rnd(from, c, seed + 98)), w = 1.05, P = (u, o, y) => (ax ? [x0 + o, y, z0 - u] : [x0 + u, y, z0 + o]);
    wall(C, N, x0, z0, L, y0, y1, 0.8, S1, S1, { open: [m, w, hw + 0.9, y1 - 0.5], rag: 0.5 });
    // (its light: a pale face well behind it, seen through the window alone; two mullions and a bar)
    const W2 = layer(WATER_TEX); put([P(m - w - 0.9, -1.4, hw - 0.6), P(m + w - 0.2, -1.4, hw - 0.6), P(m + w - 0.2, -1.4, y1 - 0.7), P(m - w - 0.9, -1.4, y1 - 0.7)], W2, [1.5, 1.5, 0.5, 0.5], K.up ? [1.6, 1.3, 1.1] : [1.5, 1.8, 2.1]);
    for (const q of [-0.35, 0.35]) stick(P(m + q, -0.35, hw - 0.6), P(m + q * 0.8, -0.35, y1 - 0.95), 0.07, 0.06, S1); stick(P(m - w, -0.33, hw + 0.8), P(m + w, -0.33, hw + 0.8), 0.06, 0.06, S1);
    for (const q of [-0.45, L - 0.35]) { const [bx, , bz] = P(q + 0.4, 0.3, 0); C.box(bx, bz, y0, y1 - 1.1, 0.7, 0.7, S1, S1); }
  }
}
/** a roof the camera looks on: from its eave up to its ridge and the gable at its right-hand end, its wall under it */
function gable(C, n, x0, z0, len, run, ye, yr, yb, roofT, wallT) {
  const { put, stick, layer, seed } = C, P = n === 'z' ? (u, v, y) => [x0 + u, y, z0 + v] : (u, v, y) => [x0 + v, y, z0 - u], N = Math.max(1, Math.round(len / 2)), sag = 0.12, W1 = layer('wood_planks_dark'), dim = roofT === C.thatch ? 0.42 : 1;   // (thatch is pale)
  for (let i = 0; i < N; i++) for (let r = 0; r < 2; r++) {
    const a = (i / N) * len, b = ((i + 1) / N) * len, v0 = 0.3 - (run + 0.3) * (r / 2), v1 = 0.3 - (run + 0.3) * ((r + 1) / 2), y = (v, u) => mix(ye, yr, (0.3 - v) / (run + 0.3)) - (r === 0 && v < 0.2 ? sag : 0) - sag * Math.sin((u / len) * Math.PI), k = (0.86 + 0.26 * rnd(i + Math.round(x0), r + Math.round(z0), seed + 44)) * dim;
    put([P(a, v0, y(v0, a)), P(b, v0, y(v0, b)), P(b, v1, y(v1, b)), P(a, v1, y(v1, a))], roofT, r ? [0.85, 0.85, 1, 1] : [0.6, 0.6, 0.85, 0.85], [k, k, k]);
  }
  put([P(0, 0, yb), P(len, 0, yb), P(len, 0, ye), P(0, 0, ye)], wallT, [0.3, 0.3, 0.45, 0.45]);
  put([P(len - 0.15, 0, ye), P(len - 0.15, -2 * run, ye), P(len - 0.15, -run, yr - 0.1)], wallT, [0.6, 0.6, 0.9]); put([P(len - 0.15, 0, yb), P(len - 0.15, -2 * run, yb), P(len - 0.15, -2 * run, ye), P(len - 0.15, 0, ye)], wallT, [0.3, 0.3, 0.6, 0.6]);
  if (C.K.front) { const G = layer('window'), y = Math.floor(ye - 1.3); for (let k = 0; k < 3; k++) { const h = rnd(Math.round(x0) + k, Math.round(z0), seed + 45); if (h < 0.45) continue; const u = 0.7 + ((k + 0.3 * h) * (len - 1.6)) / 2.4, [wx, , wz] = P(u, 0, 0), a = n === 'z' ? Math.round(wx) - x0 : z0 - Math.round(wz); if (a > 0.1 && a < len - 1.1) put([P(a, 0.03, y), P(a + 1, 0.03, y), P(a + 1, 0.03, y + 1), P(a, 0.03, y + 1)], G, 0.5); } }   // (someone still up)
  stick(P(len, 0.35, ye - 0.05), P(len, -run, yr + 0.02), 0.1, 0.1, W1); stick(P(-0.05, -run, yr + 0.03), P(len + 0.05, -run, yr + 0.03), 0.1, 0.1, W1);   // (the verge and the ridge)
}
/** under a roof by night: the ground round it, the neighbours' roofs standing up behind, and lower ones before */
function roofs(C) {
  const { K, W, H, GX, GZ, M, isLv, at, free, layer, box, seed, stone, lvY } = C;
  rock(C, { back: false });
  const taken = [], clash = (a, b, c, d) => taken.some((q) => a < q[2] && c > q[0] && b < q[3] && d > q[1]);
  const place = (n, x0, z0, len, run, ye, c, k) => {   // (x0, z0: its eave's left end; its ground the rectangle behind)
    const q = n === 'z' ? [x0, z0 - 2 * run, x0 + len, z0] : [x0 - 2 * run, z0 - len, x0, z0]; if (clash(...q)) return false;
    let cap = 99, ce = 99; for (let u = 0; u <= len; u += 0.5) for (const v of [0, -run]) { const x = n === 'z' ? x0 + u : x0 + v, z = n === 'z' ? z0 + v : z0 - u; if (isLv(Math.floor(x), Math.floor(z)) || isLv(Math.floor(x - (v ? 0 : 0.5)), Math.floor(z - (v ? 0 : 0.5)))) return false; if (v) cap = Math.min(cap, free(x, z) - 0.4); else ce = Math.min(ce, free(x, z) - 0.4); }
    const e = Math.min(ye, ce), yr = Math.min(e + run * 0.82, cap); if (yr < e + run * 0.42) return false;
    taken.push(q); gable(C, n, x0, z0, len, run, e, yr, Math.min(e - 1.5, -3.5), layer(K.roof[k % K.roof.length]), layer(stone(c).side));
    if (k % 2 === 0) { const u = len * 0.3, x = n === 'z' ? x0 + u : x0 - run * 0.8, z = n === 'z' ? z0 - run * 0.8 : z0 - u, y1 = Math.min(yr + 0.9, free(x, z) - 0.4); if (y1 > yr) box(x, z, e, y1, 0.8, 0.7, layer('chimney_stone'), layer('chimney_stone')); }
    return true;
  };
  // behind: along each back wall, a roof or two, their eaves about its top
  if (!K.front) for (const ax of [0, 1]) for (let c = 0; c < (ax ? W : H); c++) for (let t = 0, n = ax ? H : W; t < n; t++) {
    const is = (q) => (ax ? isLv(c, q) && !isLv(c - 1, q) : isLv(q, c) && !isLv(q, c - 1)); if (!is(t)) continue; let e = t; while (e + 1 < n && is(e + 1)) e++;
    const len = e - t + 1, cc = ax ? (t + M) * GX + c + M : (c + M) * GX + t + M, hw = lvY[cc];
    if (hw > 2.4) for (let u = 0, k = 0; u < len - 2.5; k++) { const h = rnd(t + u, c, seed + 61), l = Math.min(len - u, 5 + Math.floor(h * 6)); if (l < 3) break; const off = 0.9 + (h * 7) % 1.2, run = 2.6 + ((h * 13) % 1) * 1.3, ye = hw - 0.5 - ((h * 5) % 1) * 0.8;
      if (ax) place('x', c - off, e + 1 - u, l, run, ye, cc, k + c); else place('z', t + u, c - off, l, run, ye, cc, k + c); u += l + (h > 0.6 ? 1.5 : 0.3); }
    t = e;
  }
  // before: lower roofs down the slope, their ridges under the room's floor
  for (let j = 2; j < GZ - 2; j += 1) for (let i = 2; i < GX - 2; i += 1) {
    if (rnd(i, j, seed + 62) > (K.many ?? 0.05)) continue; const x = i - M, z = j - M, [d, bk, c] = at(x, z); if (isLv(x, z) || bk > -0.1 || d < 1.5 || d > M - 5) continue;
    const h = rnd(j, i, seed + 63), run = 1.9 + h * 0.8; place(h < 0.5 ? 'z' : 'x', x, z, 4 + Math.floor(h * 9) % 4, run, (K.below ? K.below[0] - ((h * 7) % 1) * K.below[1] : -1.1 - h * 1.2) - run * 0.8, c, i);
  }
}

/** the Throne: rooms on piers of the empire's plates over the crater, others of them standing about in the dark, broken */
function piers(C) {
  const { K, GX, GZ, M, isLv, at, free, layer, box, seed } = C, S1 = layer(K.side), T1 = layer(K.top);
  rock(C, { top: K.rock, side: K.rock });
  for (let j = 2; j < GZ - 2; j++) for (let i = 2; i < GX - 2; i++) {
    if (rnd(i, j, seed + 71) > 0.055) continue; const x = i - M + 0.5, z = j - M + 0.5, h = rnd(j, i, seed + 72), w = 1.4 + h * 1.5, [d, bk, c] = at(x, z); if (d < w * 0.8 || d > M - 4 || isLv(Math.floor(x), Math.floor(z))) continue;
    let cap = 99; for (const [a, b] of [[0, 0], [1, 1], [-1, 1], [1, -1]]) cap = Math.min(cap, free(x + (a * w) / 2, z + (b * w) / 2) - 0.4);
    const hw = c >= 0 ? C.lvY[c] : 1, y = Math.min(cap, bk > 0.1 ? hw + 0.5 + h * 3.6 : -0.6 - h * 3.4), y0 = bk > 0.1 ? 0 : K.floor;
    box(x, z, y0, y, w, w, S1, T1, { foot: 0.6 }); box(x, z, y - 0.9, y - 0.5, w + 0.3, w + 0.3, S1, T1, { foot: 0.8 });
    if (h > 0.5) box(x - w * 0.12, z - w * 0.12, y, Math.min(cap, y + 0.6), w * 0.55, w * 0.6, S1, T1, { yaw: 0 });
  }
}

/** a ship's outside: her ribs and strakes going up behind the cabins into the dark, black water round her, her broken
 *  spars standing in it */
function ship(C) {
  const { K, W, H, isLv, layer, stick, seed, M, GX, lvY, free, at } = C, R = layer(K.side), y0 = K.water; water(C, y0);
  for (const ax of [0, 1]) for (let c = 0; c < (ax ? W : H); c++) for (let t = 0, n = ax ? H : W; t < n; t++) {
    const is = (q) => (ax ? isLv(c, q) && !isLv(c - 1, q) : isLv(q, c) && !isLv(q, c - 1)); if (!is(t)) continue; let e = t; while (e + 1 < n && is(e + 1)) e++;
    const cc = ax ? (t + M) * GX + c + M : (c + M) * GX + t + M, hw = lvY[cc], P = ax ? (u, v, y) => [c + v, y, u] : (u, v, y) => [u, y, c + v];
    if (e - t >= 2 && hw > 2) {
      // the tumblehome: planks curving up and back from the wall's top, a rib every two tiles or so, the bulwark along it
      const Y = [hw - 0.1, hw + 0.7, hw + 1.6], V = [-0.1, -0.45, -1.2]; let cap = 99; for (let u = t; u <= e + 1; u++) cap = Math.min(cap, free(P(u, V[2], 0)[0], P(u, V[2], 0)[2]) - 0.4);
      if (cap > Y[2]) { for (let u = t; u <= e; u++) for (let r = 0; r < 2; r++) { const k = 0.8 + 0.3 * rnd(u, r + c, seed), q = [P(u, V[r], Y[r]), P(u + 1, V[r], Y[r]), P(u + 1, V[r + 1], Y[r + 1]), P(u, V[r + 1], Y[r + 1])]; if (ax) q.reverse(); C.put(q, R, r ? 0.9 : [0.5, 0.5, 0.8, 0.8], [k, k, k]); }
        for (let u = t + 0.5 + rnd(t, c, seed + 2); u < e + 1; u += 1.7 + rnd(Math.round(u * 3), c, seed + 3) * 0.9) { stick(P(u, V[0] + 0.12, Y[0]), P(u, V[1] + 0.12, Y[1]), 0.12, 0.12, R); stick(P(u, V[1] + 0.12, Y[1]), P(u, V[2] + 0.1, Y[2] + 0.35), 0.12, 0.09, R); }
        stick(P(t, V[2], Y[2]), P(e + 1, V[2], Y[2]), 0.13, 0.13, R); }
    }
    t = e;
  }
  for (let j = 2; j < C.GZ - 2; j++) for (let i = 2; i < GX - 2; i++) {
    if (rnd(i, j, seed + 81) > 0.03) continue; const x = i - M + 0.5, z = j - M + 0.5, [d, bk] = at(x, z), h = rnd(j, i, seed + 82); if (isLv(i - M, j - M) || d < 1 || d > M - 4) continue;
    const y = Math.min(free(x, z) - 0.5, bk > 0 ? 3 + h * 3 : -1.2 - h * 0.6), b = [x + (h - 0.5) * 1.2, y, z + 0.3 * h]; stick([x, y0, z], b, 0.17, 0.13, R, [1, 1, 1], [0.4, 1]);
    if (h > 0.4) stick([b[0] - 0.8, y - 0.5, b[2] + 0.2], [b[0] + 0.8, y - 0.3, b[2] - 0.2], 0.09, 0.07, R);
  }
}

/** what the rooms' fronts stand on, under the level's own faces: a footing of courses and buttresses in the rooms' stone,
 *  or the rock they're cut in, down to the ground before them */
function skirts(C) {
  const { K, W, H, isLv, layer, box, lump, stone, M, GX, seed } = C, y0 = K.water ?? K.floor ?? -3.4;
  for (const ax of [0, 1]) for (let c = 0; c < (ax ? W : H); c++) {
    // (a run of tiles with nothing before them: ax 0 their south faces, 1 their east)
    const is = (t) => (ax ? isLv(c, t) && !isLv(c + 1, t) : isLv(t, c) && !isLv(t, c + 1)), n = ax ? H : W;
    for (let t = 0; t < n; t++) {
      if (!is(t)) continue; let e = t; while (e + 1 < n && is(e + 1)) e++;
      const st = stone((ax ? t + M : c + M) * GX + (ax ? c + M : t + M)), rocky = K.mass === 'rock' || K.mass === 'chasm', own = K.mass === 'piers' ? K.side : st.side, s1 = layer(rocky ? K.side : own), t1 = layer(rocky ? K.top : own);
      if (!rocky) {
        // a footing two steps out, and buttresses at no even beat
        const len = e - t + 1, at = (u, v) => (ax ? [c + 1 + v, u] : [u, c + 1 + v]), sz = (l, d) => (ax ? [d, l] : [l, d]);
        const [fx0, fz0] = at(t + len / 2, 0.16), [fw, fd] = sz(len, 0.32); box(fx0, fz0, y0, -1.15, fw, fd, s1, t1, { foot: 0.4 });
        for (let u = t + 0.5 + rnd(t, c, seed + 31) * 1.4, k = 0; u < e + 0.9; u += 2.4 + rnd(k, c * 7 + t, seed + 32) * 2.6, k++) {
          const hgt = -0.1 - rnd(k, c, seed + 33) * 0.5, [bx, bz] = at(u, 0.36), [bw, bd] = sz(0.62, 0.72); box(bx, bz, y0, hgt - 0.5, bw, bd, s1, t1, { foot: 0.35 });
          const [cx, cz] = at(u, 0.22), [cw, cd] = sz(0.62, 0.44); box(cx, cz, hgt - 0.5, hgt, cw, cd, s1, t1, { foot: 0.9 });
        }
      } else for (let u = t + rnd(t, c, seed + 31) * 0.8, k = 0; u < e + 1; u += 0.9 + rnd(k, c * 7 + t, seed + 32) * 1.5, k++) {
        const r = 0.45 + rnd(k, c + t, seed + 34) * 0.55, y = -0.9 - rnd(k, c, seed + 35) * 1.1, [x, z] = ax ? [c + 1 + r * 0.45, u] : [u, c + 1 + r * 0.45];
        lump(x, y, z, r, r * 1.3, s1, t1, rnd(k, c, 36) * 6);
        if (K.mass === 'chasm') for (let q = 1; q < 4; q++) { const rr = r * (1 + 0.25 * q), o = 0.4 * q + 0.5 * rnd(k, q, c + t); lump(ax ? c + 1 + o : u, y - 1.6 * q, ax ? u : c + 1 + o, rr, rr * 1.7, s1, t1, rnd(k + q, c, 37) * 6); }
      }
      t = e;
    }
  }
}

/** what stands about in it */
function setPieces(C) {
  const { K, GX, GZ, M, isLv, at, free, layer, lump, box, stick, seed, low, stone } = C, set = Object.entries(K.set || {}), k0 = low ? 0.6 : 1, y0 = K.water ?? K.floor ?? -3;
  for (let j = 1; j < GZ - 1; j++) for (let i = 1; i < GX - 1; i++) {
    const a = i - M, b = j - M; if (isLv(a, b)) continue;
    let r = rnd(i, j, seed + 50); const [d, bk, c] = at(a + 0.5, b + 0.5); if (d > M - 4) continue;
    const kind = set.find(([, p]) => (r -= p * k0) < 0)?.[0]; if (!kind) continue;
    const x = a + 0.2 + 0.6 * rnd(i, j, 51), z = b + 0.2 + 0.6 * rnd(i, j, 52), h = rnd(i, j, 53), hw = c >= 0 ? C.lvY[c] : 1, ground = bk > 0.1 ? hw - 0.5 + (K.rise || 0) * sm(0.6, 6, d) : K.water ?? -0.8 - (K.drop || 2.2) * sm(0.2, 3.2, d), cap = free(x, z) - 0.6, st = stone(c), own = K.side === 'own';
    const s1 = layer(own ? st.side : K.side), t1 = layer(own ? st.top : K.top);
    if (kind === 'boulder') lump(x, Math.min(ground, cap - 0.7), z, 0.5 + h * 0.8, 0.7 + h, s1, t1, h * 6, [0.74, 0.74, 0.74]);
    else if (kind === 'block') { const y = Math.min(ground + 0.2 + h * 0.3, cap); box(x, z, y - 0.8, y, 0.7 + h * 0.6, 0.5 + 0.3 * h, s1, t1, { yaw: h * 5 }); }
    else if (kind === 'slab') { const y = Math.min(ground + 0.9 + h, cap), w = layer(st.side); box(x, z, y - 2, y, 0.9 + h * 1.4, 0.34, w, w, { yaw: (h - 0.5) * 0.9 + (h > 0.5 ? Math.PI / 2 : 0) }); }
    else if (kind === 'spire') { const y1 = Math.min(ground + 1.2 + h * 2.6, cap), w = 0.4 + h * 0.4, n = 5; if (y1 < ground + 0.5) continue; for (let q = 0; q < n; q++) { const A = (q / n) * 2 * Math.PI + h * 6, B = ((q + 1) / n) * 2 * Math.PI + h * 6, m = mix(ground - 0.8, y1, 0.5), p = (g, rr, y) => [x + Math.cos(g) * rr, y, z + Math.sin(g) * rr]; C.put([p(B, w, ground - 0.8), p(A, w, ground - 0.8), p(A, w * 0.55, m), p(B, w * 0.55, m)], s1, [0.4, 0.4, 0.9, 0.9]); C.put([p(B, w * 0.55, m), p(A, w * 0.55, m), [x + 0.1, y1, z]], s1, [0.9, 0.9, 1.1]); } }
    else if (kind === 'stump') { const y1 = Math.min(bk > 0.1 ? hw + h * 2 : y0 + 0.8 + h * 1.6, cap); for (const [w, ya, yb] of [[0.9, y0, y0 + 0.5], [0.62, y0 + 0.5, y1]]) if (yb > ya) box(x, z, ya, yb, w, w, layer(st.side), layer(st.top), { yaw: 0, foot: 0.5 }); }
    else if (kind === 'root') { const R = layer('bark'); let p = [x, Math.min(ground + 0.7, cap), z], w = 0.16 + h * 0.12; for (let q = 0; q < 5; q++) { const g = [p[0] + 0.45 * (rnd(i, j, 60 + q) - 0.3), p[1] - 0.15 - 0.55 * rnd(i, j, 70 + q), p[2] + 0.45 * (rnd(j, i, 60 + q) - 0.3)]; stick(p, g, w, w * 0.78, R); p = g; w *= 0.78; } }
    else if (kind === 'reeds') { const R = layer('hay'); for (let q = 0; q < 4; q++) { const g = [x + (rnd(q, i, 61) - 0.5) * 0.7, K.water ?? ground, z + (rnd(q, j, 62) - 0.5) * 0.7], hh = 0.8 + rnd(q, i + j, 63) * 0.9; if (g[1] + hh < cap) stick(g, [g[0] + 0.15 * (h - 0.5), g[1] + hh, g[2]], 0.05, 0.02, R, [0.5, 0.6, 0.4]); } }
    else if (kind === 'stake' || kind === 'prop') { const R = layer('wood_planks_dark'), y1 = Math.min(ground + 1.4 + h * 1.6, cap); stick([x, ground - 0.6, z], [x + 0.25 * (h - 0.5), y1, z + 0.1], 0.12, 0.1, R); }
    else if (kind === 'shard') { const y1 = Math.min(ground + 1 + h * 2.4, cap), G1 = layer('glass_sheet'); for (let q = 0; q < 3; q++) { const o = rnd(q, i, 64) - 0.5, p = rnd(q, j, 65) - 0.5, y = mix(ground, y1, q ? 0.6 : 1); if (y > ground) { const A = [x + o * 0.5, ground - 0.7, z + p * 0.5], B = [x + o * 1.3, y, z + p * 1.3]; stick(A, mixP(A, B, 0.75), 0.22, 0.26, G1, [1, 1, 1], [0.4, 1.1]); stick(mixP(A, B, 0.75), B, 0.26, 0.02, G1, [1, 1, 1], [1.1, 1.6]); } } }
    else if (kind === 'pine') { const R = layer('pine'), hh = 3 + h * 2.6, base = Math.min(ground, cap - hh); if (base < -9) continue; for (let q = 0; q < 4; q++) cone(C, x, z, base + hh * (0.14 + q * 0.2), base + hh * (0.46 + q * 0.18), (1.25 - q * 0.26) * (0.8 + h * 0.3), R, h * 6 + q, 0.72 + 0.12 * q); }
    else if (kind === 'stack') { const y1 = Math.min(bk > 0.1 ? hw + 3 + h * 2 : -0.7, cap), w = 0.9 + h * 0.5; if (y1 < ground + 1.5) continue; box(x, z, Math.min(ground, y0), y1, w, w, s1, t1, { foot: 0.4 }); box(x, z, y1 - 0.5, y1 - 0.2, w + 0.25, w + 0.25, s1, t1, { foot: 0.8 }); }
    else if (kind === 'bones') lump(x, Math.min(ground + 0.1, cap), z, 0.28, 0.4, layer('crypt_wall'), layer('crypt_wall'), h * 6);
  }
}
const mixP = (a, b, u) => [mix(a[0], b[0], u), mix(a[1], b[1], u), mix(a[2], b[2], u)];
/** a tier of a pine: a cone of few sides, ragged at its hem */
function cone(C, x, z, y0, y1, r, lay, turn, k) {
  const n = 7; for (let q = 0; q < n; q++) { const A = (q / n) * 2 * Math.PI + turn, B = ((q + 1) / n) * 2 * Math.PI + turn, p = (g, i) => [x + Math.cos(g) * r * (0.85 + 0.3 * rnd(i, Math.round(turn * 9), 91)), y0 - 0.2 * rnd(i, 3, 92), z + Math.sin(g) * r * (0.85 + 0.3 * rnd(i, Math.round(turn * 9), 91))]; C.put([p(B, (q + 1) % n), p(A, q), [x, y1, z]], lay, [0.75 * k, 0.75 * k, 1.1 * k]); }
}
