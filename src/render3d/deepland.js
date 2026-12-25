// @ts-check
// deepland.js — what the converter hands the Deep (part `deep` of the AAA look, a PROTOTYPE: docs/aaa-look-proposal.md;
// tools/render3d/look/deepgeo.js builds it, look/deep.js draws it): a dungeon's tiles as they were laid (what stands, how
// high, in which stone), its fires and lamps, and which kind of place its kit is cut out of. convert.js dungeon() calls it
// at its end, and only with the part on: with it off nothing here runs and the floor goes out as it did.
// Presentation only: read from the level as converted; the sim's ground is never asked or told.

/** the kind of the Deep by a floor's kit (convert.js KIT_LOOK's names; a generated floor's by the look it took), then by
 *  its site where the site says more. None: a floor whose surroundings are its own already (a harbour, a wood) @type {Record<string, string>} */
export const KIND_OF_KIT = {
  // the Vale
  dig: 'barrow', gallery: 'barrow', muster: 'barrow', milestone: 'crypt', cellar: 'cave', nave: 'chapel', cultcut: 'cave', binding: 'crypt', bailey: 'hill', barracks: 'keephall',
  crypt: 'crypt', ossuary: 'crypt', tavern: 'offices', tavern_cellar: 'crypt',
  // the Fens
  mound: 'mire', locks: 'drowned', vats: 'drowned', abbey: 'drowned', fenbrick: 'drowned', fenbones: 'drowned',
  // the Reach
  pithead: 'cave', warren: 'cave', yards: 'yards', quota: 'offices', counting: 'offices', works: 'works', ember: 'works', forge: 'works', lava: 'magma', vault: 'magma', deepforge: 'magma', strongroom: 'yards',
  // the Tidemark (its sea caves, strands, wharves and terraces have a sea or a drop of their own)
  hulk: 'ship', palace: 'crypt', ramparts: 'town',
  // the Greenwood (its glades have the wood)
  granary: 'barns', firstbarn: 'barns', rootvault: 'rootcrypt',
  // the Heights
  pass: 'ledge', glassrim: 'ledge',  frostkeep: 'crag', glasskeep: 'icecrypt', iceossuary: 'icecrypt', glasscrack: 'glass', runeplate: 'throne', runeplate_hall: 'throne', runeplate_pit: 'pit', runeplate_deep: 'pit',
  // a generated floor's themes (THEME_LOOK), where it has no kit
  dread: 'crypt', cave: 'cave', chasm: 'glass', cinder: 'cave', water: 'drowned', sluice: 'drowned', poison: 'drowned', mire: 'mire', desert: 'yards', storehouse: 'roofs',
};
/** @type {Record<string, string>} */
export const KIND_OF_SITE = { tally_house: 'barns', high_ramparts: 'town', 'highmarch:1': 'sea' };   // (the counting house in the Greenwood: the wood's ground and thatch round it)

/** a ledge over the cloud, in the look: the crag under it goes down into the cloud whole (deepgeo.js `ledge`), so the cloud's
 *  flat sheets and the veils hung before each cliff, whose square ends stood in it as panes, go; the cloud a step darker
 *  than the snow it's seen past. Of a cliff only the snow along its lip is left @param {any[]} sprites @param {any} env @returns {number[][]} the rivers frozen down there, which it's cut clear of (deepgeo.js `beds`) */
export function ledgeCloud(sprites, env) {
  for (const q of sprites) if (q.pass) q.pass.pieces = q.pass.pieces.filter((/** @type {any} */ p) => p.k !== 'cloud' && p.k !== 'cloudbank').map((/** @type {any} */ p) => (p.k === 'cliff' ? { ...p, bare: true } : p));
  env.backdrop = '#63749a';
  return sprites.flatMap((q) => (q.pass ? q.pass.pieces.filter((/** @type {any} */ p) => p.k === 'river').map((/** @type {any} */ p) => [p.x0, p.z0, p.x1, p.z1, p.y]) : []));
}
/** @param {any} v a colour, '#rrggbb' or [r, g, b] (0..255) @returns {number[]} linear 0..1 */
const lin = (v) => { const c = Array.isArray(v) ? v.map((q) => (q > 1 ? q / 255 : q)) : [1, 3, 5].map((i) => parseInt(String(v).slice(i, i + 2), 16) / 255); return c.map((q) => Math.pow(Math.max(0, q || 0), 2.2)); };
const FIRE = '#ff9a48';
/** the fires and lamps among a level's objects, as the Deep's baked light takes them @param {any[]} objects */
function lampsOf(objects) {
  const out = [];
  for (const o of objects) {
    const y = 1 + (o.dy ?? 1), z = o.z, x = o.x;
    if (o.type === 'light') { const k = Math.min(1, (o.intensity || 4) / 8); if (k > 0.2) out.push({ x, y, z, c: lin(o.color || FIRE).map((q) => q * k * 0.8), r: Math.min(7, (o.distance || 6) * 0.6) }); }
    else if (o.type === 'wallTorch' || o.type === 'fire' || o.type === 'lamppost' || o.type === 'campfire') { const wall = o.onWall; out.push({ x, y: wall ? 4.6 : y, z, c: lin(FIRE).map((q) => q * (wall ? 0.45 : 0.9)), r: wall ? 2.6 : 5 }); }
  }
  return out;
}

/**
 * @param {any} o the floor as converted: { W, D, tiles, heights, legend, objects, kit, site, depth, seed, back, walk (the sim's floor, by tile), beds, clear (deepgeo.js DeepIn's) }
 * @returns {any} deepgeo.js's DeepIn, or null: nothing to fill
 */
export function deepOf({ W, D, tiles, heights, legend, objects, kit, site, depth = 0, seed = 0, back, walk = [], beds = [], clear = undefined }) {
  const kind = KIND_OF_SITE[`${site}:${depth}`] || KIND_OF_SITE[site] || KIND_OF_KIT[kit]; if (!kind) return null;
  const y = new Float32Array(W * D).fill(NaN), own = new Uint8Array(W * D), stones = /** @type {{ side: string, top: string }[]} */ ([]), at = new Map();
  for (let j = 0; j < D; j++) for (let i = 0; i < W; i++) {
    const t = tiles[j][i], h = parseInt(heights[j][i], 36); if (t === ' ') continue;
    y[j * W + i] = h * 0.5;
    const L = quietTop(legend[t] || {}), side = L.side || 'stone_brick', top = L.top || 'crag', k = side + '|' + top;
    if (!at.has(k)) { at.set(k, stones.length); stones.push({ side, top }); }
    own[j * W + i] = at.get(k);
  }
  // (what's walked on with no tile under it, a bridge of ice over the drop, a door's sill at the level's edge: as much the
  // level as a floor is, but the Deep goes on under it)
  const span = new Uint8Array(W * D); for (const [i, j] of walk) { const k = j * W + i; if (i >= 0 && j >= 0 && i < W && j < D && y[k] !== y[k]) { y[k] = 1; span[k] = 1; } }
  return { kind, W, D, y, span, own, stones, lamps: lampsOf(objects), seed: seed >>> 0, back, beds, ...(clear ? { clear } : {}) };
}

// ── the rooms' own architecture (environment-p3): what a ruin's plain walls and posts were missing ───────────────────────
/** the stones a room's walls get a plinth and piers in (convert.js LEGEND's sides): built stone with nothing on it yet
 *  (an arcade's, a frame's, a palace's, a barrow's shoring have their own) */
const DRESSED = new Set(['abbey_wall', 'fen_wall', 'sandstone_brick', 'slag_brick', 'forge_stone', 'keep_ashlar', 'stone_brick', 'stone_wall']);
/** walls' tops in a quieter stone: Luminati's crag, blue and white flecks a hand across, was the loudest thing in the room */
const TOPS = /** @type {Record<string, string>} */ ({ crag: 'rampart_top', grass_dark: 'barrow_moss' });   // (and a barrow's turf, emerald under a lamp in a brown room: a moss gone olive in the dark)
/** a letter's top and side for the part, or itself @param {any} L */
export const quietTop = (L) => (L && !L.walkable && TOPS[L.top] ? { ...L, top: TOPS[L.top] } : L);
/** the walls the light's legend names, quieter on top, in a level's own legend @param {any} level */
export function quietTops(level) { for (const k of Object.keys(level.legend)) level.legend[k] = quietTop(level.legend[k]); }

const r2 = (/** @type {number} */ n) => Math.round(n * 100) / 100;
const ROCKY = /cliff|dirt|cut|rock|glass|peat/;
/** a pillar out on the floor in its room's own stone, a man's height (level-design-rules.md §1.1); in a cave a stone left
 *  standing. Where it was Luminati's basalt crag in every kit: a black stick in a pale room
 *  @param {string} kind @param {number} x @param {number} z @param {number} h a hash @param {string} side the stone */
export const pillarOf = (kind, x, z, h, side) => ({ k: 'pillar', x, z, stone: side, rock: kind === 'stalagmite' || ROCKY.test(side), spire: kind === 'stalagmite', broken: kind === 'brokenpillar', seed: h % 997 });

/**
 * A plinth along the back walls' feet and piers up their faces, at no even beat (level-design-rules.md §4.6: never four
 * at one spacing), over the wall's own faces only: nothing in a doorway, by a stair or behind a lamp.
 * @param {{ W: number, D: number, tiles: string[][], heights: string[][], legend: any, open: (i: number, j: number) => boolean,
 *   clear: { x: number, z: number, r: number }[], hash: (...v: any[]) => number }} o
 */
export function wallTrim({ W, D, tiles, heights, legend, open, clear, hash }) {
  const out = /** @type {any[]} */ ([]), piers = /** @type {any[]} */ ([]), busy = (/** @type {number} */ x, /** @type {number} */ z, r = 0) => clear.some((c) => Math.abs(x - c.x) < c.r + r && Math.abs(z - c.z) < c.r + r);
  for (const ax of [0, 1]) for (let c = 0; c < (ax ? W : D) - 1; c++) for (let t = 0, n = ax ? D : W; t < n; t++) {
    // (ax 0: a wall with floor to its south, its face at z = c + 1; ax 1: floor to its east, its face at x = c + 1)
    const side = (/** @type {number} */ q) => { const [i, j] = ax ? [c, q] : [q, c]; if (q >= n || open(i, j) || !(ax ? open(i + 1, j) : open(i, j + 1)) || tiles[j][i] === ' ' || parseInt(heights[j][i], 36) < 5) return ''; const s = legend[tiles[j][i]]?.side; return DRESSED.has(s) ? s : ''; };
    const s = side(t); if (!s) continue; let e = t; while (side(e + 1) === s) e++;
    const P = (/** @type {number} */ u) => (ax ? [c + 1, u] : [u, c + 1]), key = hash('dt', ax, c, t);
    // the plinth, broken where something stands
    let a = t; for (let q = t; q <= e + 1; q++) { const [x, z] = P(q + 0.5); if (q === e + 1 || busy(x, z)) { if (q - a >= 1) { const [x0, z0] = P(a), [x1, z1] = P(q); out.push({ k: 'plinth', stone: s, n: ax ? 'x' : 'z', x0, z0, x1, z1 }); } a = q + 1; } }
    // the piers: a step of its own each time, the last three never alike; none on a short length (a round hall's wall steps
    // every tile or two: they stood in each other's corners), none within two tiles of another whichever wall it's on
    if (e - t < 3) { t = e; continue; }
    let u = t + 0.5 + (key % 3) * 0.5, last = 0, twin = 0;
    for (let k = 0; u <= e + 0.75; k++) {
      const [x, z] = P(u), w = Math.min(n - 1, Math.floor(u)), hy = parseInt((ax ? heights[w][c] : heights[c][w]), 36) * 0.5;
      if (!busy(x, z, 0.3) && !piers.some((q) => Math.abs(q.x - x) + Math.abs(q.z - z) < 2.2)) { const q = { k: 'pier', stone: s, n: ax ? 'x' : 'z', x: r2(x), z: r2(z), top: hy, seed: hash('dp', ax, c, k) % 997 }; piers.push(q); out.push(q); }
      let st = [2.5, 3, 3.5, 4, 5][hash('ds', ax, c, k, t) % 5]; if (st === last && ++twin >= 2) { st += 0.5; twin = 0; } else if (st !== last) twin = 0; last = st; u += st;
    }
    t = e;
  }
  return out;
}

/** the Throne's glass pools (convert.js runeDress: the floor's tiles gone to it, 'ᚃ') edged with the plates' broken lip:
 *  dark glass beside dark rock, a pool read as a hole in the floor @param {string[][]} tiles @param {number} W @param {number} D
 *  @param {(...v: any[]) => number} hash @param {{ x: number, z: number, r: number }[]} clear */
export function poolLips(tiles, W, D, hash, clear) {
  const out = /** @type {any[]} */ ([]), plate = (/** @type {number} */ i, /** @type {number} */ j) => 'ᚁᚂ'.includes(tiles[j]?.[i] || '!');
  for (let j = 0; j < D; j++) for (let i = 0; i < W; i++) {
    if (tiles[j][i] !== 'ᚃ') continue;
    for (const [di, dj] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) { if (!plate(i + di, j + dj)) continue; const h = hash('pl', i, j, di, dj), x = i + 0.5 + di * 0.5, z = j + 0.5 + dj * 0.5; if (h % 7 === 0 || clear.some((c) => Math.abs(x - c.x) < c.r && Math.abs(z - c.z) < c.r)) continue; out.push({ k: 'lip', stone: 'rune_cap', n: dj ? 'z' : 'x', out: -(di + dj), x, z, seed: h % 997 }); }
  }
  return out;
}
