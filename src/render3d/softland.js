// @ts-check
// softland.js — the open ground's tiles for the AAA look (a PROTOTYPE, docs/aaa-look-proposal.md; its `ground` and `water`
// parts, tools/render3d/look/), called by convert.js only while a part is on.
//   · the turf in patches: the converter threw a die a tile, so a meadow read as camouflage (a third to nine tenths of the
//     lands' patches three tiles or fewer); here a slow noise chooses, and a patch is a field's worth;
//   · lone islands of three tiles or fewer, and single spurs, given to what lies round them (never a road's dirt, a street, a
//     field or water): blended, each would still be a dot;
//   · the natural ground marked `soft` in the level's legend, for the banks that slope into their water (look/shore.js).
// Presentation only: the sim's ground (its tmat, what's walled) is untouched, and every tile stays the height it was.

/** the open ground's own kinds, any of which may give way to another: grass, moss, litter, snow, scree, ash, char, sand */
const LOOSE = new Set([...'gGfdqnhAHKQMLyaersΔΛΨ', 'ᚠ', 'ᚢ']);
/** what bends into a bank or a bed: those, a road's dirt, a bank's mud (the Reach's, Solmere's flats), the beds, the ice, the crater's glass (at its shore: a split's sides, a level down, stay cut, look/shore.js) */
const SOFT = new Set([...LOOSE, '.', 'J', 't', '~', 'o', 'I', 'ჭ']);
/** and on a dungeon's strand (convert.js coastGround): its sands, its shingle and the shallows off it */
const STRAND = new Set([...'ΔΛΠΓ']);

/** smooth value noise in 0..1 @param {number} i @param {number} j @param {number} s a stream @param {number} cell tiles a step */
export function patches(i, j, s, cell) {
  const x = i / cell, y = j / cell, x0 = Math.floor(x), y0 = Math.floor(y), sm = (/** @type {number} */ t) => t * t * (3 - 2 * t), u = sm(x - x0), v = sm(y - y0);
  const f = (/** @type {number} */ a, /** @type {number} */ b) => { let h = Math.imul(a ^ 0x27d4eb2d, 0x165667b1) ^ Math.imul(b ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(s, 0xc2b2ae35); h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); h = Math.imul(h ^ (h >>> 12), 0x297a2d39); return ((h ^ (h >>> 15)) >>> 0) / 4294967296; };
  const a = f(x0, y0), b = f(x0 + 1, y0), c = f(x0, y0 + 1), d = f(x0 + 1, y0 + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
/** two grasses in fields, `dark` of it the dark one, its flowers in a patch here and there @param {number} i @param {number} j @param {number} dark */
const meadow = (i, j, dark) => (0.7 * patches(i, j, 3, 9) + 0.3 * patches(i, j, 5, 4) < dark ? 'G' : patches(i, j, 7, 5) > 0.8 ? 'f' : 'g');
/** the turf of a biome (convert.js BIOMES) in patches; one that has its own noise keeps it @type {Record<string, (h: number, i: number, j: number) => string>} */
const TURF = {
  vale: (h, i, j) => meadow(i, j, 0.54),
  grassland: (h, i, j) => meadow(i, j, 0.36),
  snow: (h, i, j) => (0.7 * patches(i, j, 9, 8) + 0.3 * patches(i, j, 11, 4) > 0.86 ? 'h' : 'n'),
};
/** a biome with its turf in patches @template T @param {T} b @param {string} name @param {boolean} town @returns {T} */
export function softBiome(b, name, town) {
  if (name === 'greenwood') { const own = /** @type {any} */ (b).turf; return { ...b, turf: (/** @type {number} */ h, /** @type {number} */ i, /** @type {number} */ j) => { const t = town ? 'g' : own(0, i, j); return /[gGf]/.test(t) ? meadow(i, j, 0.62) : t; } }; }
  return TURF[name] ? { ...b, turf: TURF[name] } : b;
}

/** the islands of three tiles or fewer, and spurs a tile wide, given to their neighbours, in place
 *  @param {string[][]} tiles @param {string[][]} heights @returns {number} how many tiles changed */
export function settle(tiles, heights) {
  const D = tiles.length, W = D ? tiles[0].length : 0, N8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]; let n = 0;
  const same = (/** @type {number} */ i, /** @type {number} */ j, /** @type {string} */ h) => i >= 0 && j >= 0 && i < W && j < D && heights[j][i] === h;
  /** the loose kind most met round some tiles @param {number[][]} cells @param {string} not */
  const round = (cells, not) => {
    /** @type {Map<string, number>} */ const c = new Map();
    for (const [i, j] of cells) for (const [a, b] of N8) if (same(i + a, j + b, heights[j][i])) { const t = tiles[j + b][i + a]; if (t !== not && LOOSE.has(t)) c.set(t, (c.get(t) || 0) + (a && b ? 1 : 2)); }
    return [...c].sort((p, q) => q[1] - p[1])[0];
  };
  for (let pass = 0; pass < 2; pass++) {
    const seen = new Uint8Array(W * D);
    for (let j = 0; j < D; j++) for (let i = 0; i < W; i++) {
      if (seen[j * W + i] || !LOOSE.has(tiles[j][i])) continue;
      const ch = tiles[j][i], cells = [[i, j]]; seen[j * W + i] = 1;
      for (let k = 0; k < cells.length; k++) for (const [a, b] of N8) { const x = cells[k][0] + a, y = cells[k][1] + b; if (same(x, y, heights[j][i]) && !seen[y * W + x] && tiles[y][x] === ch) { seen[y * W + x] = 1; cells.push([x, y]); } }
      if (cells.length > 3) continue;
      const to = round(cells, ch); if (!to) continue;
      for (const [x, y] of cells) { tiles[y][x] = to[0]; n++; }
    }
    for (let j = 1; j < D - 1; j++) for (let i = 1; i < W - 1; i++) {
      const ch = tiles[j][i]; if (!LOOSE.has(ch)) continue;
      let own = 0; for (const [a, b] of N8) if (tiles[j + b][i + a] === ch) own++;
      if (own > 2) continue; const to = round([[i, j]], ch); if (to && to[1] >= 7) { tiles[j][i] = to[0]; n++; }
    }
  }
  return n;
}
/** a pool the land's far edge (north or west, the camera's far side) cuts through, closed two tiles short of it: past the
 *  edge the ground stands at its own height, and the pool ended on a pale wedge of sky (the Tidemark's salt marsh)
 *  @param {string[][]} tiles @param {string[][]} heights @returns {number} how many tiles changed */
export function shutPools(tiles, heights) {
  const D = tiles.length, W = D ? tiles[0].length : 0, wet = (/** @type {number} */ i, /** @type {number} */ j) => heights[j]?.[i] === '0' && /[~o]/.test(tiles[j][i]), seen = new Uint8Array(W * D); let n = 0;
  for (let j = 0; j < D; j++) for (let i = 0; i < W; i++) {
    if (!wet(i, j) || seen[j * W + i]) continue;
    const q = [[i, j]]; seen[j * W + i] = 1; let cut = false;
    for (let k = 0; k < q.length; k++) { const [x, y] = q[k]; cut ||= !x || !y; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (wet(x + a, y + b) && !seen[(y + b) * W + x + a]) { seen[(y + b) * W + x + a] = 1; q.push([x + a, y + b]); } }
    if (!cut || q.length > 40) continue;   // (a river or the sea runs on)
    for (const [x, y] of q) if (x < 2 || y < 2) for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const X = x + a, Y = y + b; if ((X < 2 || Y < 2) && X >= 0 && Y >= 0 && X < W && Y < D && (wet(X, Y) || heights[Y][X] === '1')) { tiles[Y][X] = 'g'; heights[Y][X] = '2'; n++; } }
  }
  return n;
}
/** sand, by an edge of the level that the sea lies past (the Tidemark's: world.js seaAir) */
const BEACH = new Set([...'sΔΛΨ']);
/** a level's legend with its natural ground marked soft @param {any} level @param {boolean} [strand] a dungeon's strand alone @param {boolean} [sea] the sea runs on past its edges: its beaches go down into it there */
export function softLegend(level, strand = false, sea = false) {
  const SET = strand ? STRAND : SOFT;
  level.legend = Object.fromEntries(Object.entries(level.legend).map(([ch, d]) => [ch, SET.has(ch) ? { .../** @type {any} */ (d), soft: true, ...(sea && BEACH.has(ch) ? { sea: true } : {}) } : d]));
  return level;
}
