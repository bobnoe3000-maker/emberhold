// @ts-check
// massifland.js — the high ground of a land for the AAA look (a PROTOTYPE, docs/aaa-look-proposal.md; its `land` part,
// tools/render3d/look/massif.js), called by convert.js only while the part is on.
//
// The converter raises a mountain's footprint as a dome of tiles, and a tile map can only draw a dome as a stack of square
// terraces. Here those tiles are taken back down to the ground and the same dome handed over as a massif: which of the
// sim's own walled cells it stands on (half a unit each), and how high it stood over each. look/massif.js builds rock on it:
//   · never on a cell the sim walks (`on` is the sim's `blocked`, cell by cell), and at least waist high over the rest;
//   · the tiles under it left out of the ground (`hid`: they'd be drawn and never seen);
//   · its foot a scree of the land's own loose stone, thinning out over the open ground, which is flat there now.
// Presentation only: the sim's ground is untouched.
import { patches } from './softland.js';

/** what a biome's hills are made of: the converter's tile for them, the rock (look/massifmath.js ROCKS), the ground they
 *  stand on where they come down to it and the loose stone round their foot (convert.js LEGEND letters)
 *  @type {Record<string, { kind: string, foot: string, scree: string }>} */
export const HILLS = {
  N: { kind: 'snow', foot: 'n', scree: 'q' },
  '&': { kind: 'slag', foot: 'H', scree: 'K' },
  x: { kind: 'moor', foot: 'G', scree: 'm' },
};
/** the letter of a tile with a massif over the whole of it (no top, no sides: look/land.tags.mjs) */
export const HID = '▒';

/**
 * @typedef {{ x0: number, z0: number, w: number, d: number, on: string, h: number[], kind: string, seed: number }} Massif
 *   x0, z0: its corner in the level's units; w, d: its cells across (half a unit each); on: '1' a cell it may stand on
 *   (rows run together); h: a tile's dome, units over the ground ((w / 2) × (d / 2) of them, 0 none)
 */

/**
 * The mountains' tiles in a level taken down and given back as massifs, tiles and heights changed in place.
 * @param {string[][]} tiles @param {string[][]} heights @param {string} ch the biome's mountain tile
 * @param {(i: number, j: number, a: number, b: number) => boolean} walled whether the sim walls a tile's cell (a, b: 0 or 1 across it)
 * @returns {Massif[]}
 */
export function takeMassifs(tiles, heights, ch, walled) {
  const L = HILLS[ch], D = tiles.length, W = D ? tiles[0].length : 0; if (!L) return [];
  const hill = (/** @type {number} */ i, /** @type {number} */ j) => i >= 0 && j >= 0 && i < W && j < D && tiles[j][i] === ch && parseInt(heights[j][i], 36) > 2;
  const seen = new Uint8Array(W * D), out = /** @type {Massif[]} */ ([]);
  for (let j = 0; j < D; j++) for (let i = 0; i < W; i++) {
    if (seen[j * W + i] || !hill(i, j)) continue;
    const q = [[i, j]]; seen[j * W + i] = 1; let i0 = i, i1 = i, j0 = j, j1 = j;
    for (let k = 0; k < q.length; k++) {
      const [x, y] = q[k]; i0 = Math.min(i0, x); i1 = Math.max(i1, x); j0 = Math.min(j0, y); j1 = Math.max(j1, y);
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (hill(x + a, y + b) && !seen[(y + b) * W + x + a]) { seen[(y + b) * W + x + a] = 1; q.push([x + a, y + b]); }
    }
    const w = (i1 - i0 + 1) * 2, d = (j1 - j0 + 1) * 2, on = Array(w * d).fill('0'), h = Array((w * d) / 4).fill(0);
    let any = 0;
    for (const [x, y] of q) {
      h[(y - j0) * (w / 2) + x - i0] = (parseInt(heights[y][x], 36) - 2) / 2;
      for (let b = 0; b < 2; b++) for (let a = 0; a < 2; a++) if (walled(x, y, a, b)) { on[((y - j0) * 2 + b) * w + (x - i0) * 2 + a] = '1'; any++; }
    }
    if (any) out.push({ x0: i0, z0: j0, w, d, on: on.join(''), h, kind: L.kind, seed: (i0 * 73 + j0 * 131) % 9973 });
  }
  // the ground: flat, scree about the foot; and no ground at all where the rock stands on every cell for a tile round
  const all = (/** @type {number} */ i, /** @type {number} */ j) => hill(i, j) && walled(i, j, 0, 0) && walled(i, j, 1, 0) && walled(i, j, 0, 1) && walled(i, j, 1, 1);
  const to = /** @type {[number, number, string][]} */ ([]);
  for (let j = 0; j < D; j++) for (let i = 0; i < W; i++) {
    if (!hill(i, j)) continue;
    let under = true; for (let b = -1; b <= 1 && under; b++) for (let a = -1; a <= 1 && under; a++) under = all(i + a, j + b);
    to.push([i, j, under ? HID : 0.6 * patches(i, j, 61, 3) + 0.4 * patches(i, j, 67, 1.5) > 0.56 ? L.scree : L.foot]);
  }
  for (const [i, j, c] of to) { tiles[j][i] = c; heights[j][i] = '2'; }
  return out;
}
