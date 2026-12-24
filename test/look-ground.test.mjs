// The AAA look's ground and shores (a PROTOTYPE, docs/aaa-look-proposal.md): their pure part (tools/render3d/look/
// groundmath.js), the converter's (src/render3d/softland.js), and that Luminati still has the lines the tags stand on.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { topLook, mixes, packTiles, bend, latticeAt, spline, warpAt, warpPixels, WARP_AMP, WARP_U, BANK_H, NO_LAYER, LAT } from '../tools/render3d/look/groundmath.js';
import { settle, softBiome, softLegend } from '../src/render3d/softland.js';
import { waterFragment } from '../tools/render3d/look/water.js';
import { createSim } from '../src/sim/core.js';
import { convertWorld, BIOMES } from '../src/render3d/convert.js';

test('the warp stays within half a tile, repeats over its texture, and is the same every time', () => {
  for (let k = 0; k < 500; k++) {
    const x = k * 0.377, z = k * 0.191, a = warpAt(x, z).slice(), b = warpAt(x + WARP_U, z - WARP_U).slice();
    assert.ok(Math.abs(a[0]) <= WARP_AMP / 2 + 1e-9 && Math.abs(a[1]) <= 0.5);
    assert.ok(Math.abs(a[0] - b[0]) < 1e-6 && Math.abs(a[1] - b[1]) < 1e-6);
  }
  assert.equal(warpPixels(), warpPixels());
  for (const f of [-0.5, -0.2, 0, 0.31, 0.5]) assert.ok(Math.abs(spline(f).reduce((p, q) => p + q) - 1) < 1e-12);
});

test('which tops mix: soft ground with anything but planks, stone never with other stone', () => {
  const T = topLook, m = (a, b) => mixes(T(a), T(b));
  assert.ok(m('grass', 'dirt_path') && m('snow_top', 'scree') && m('barrow_earth', 'barrow_slab') && m('grass_dark', 'cobblestone'));
  assert.ok(!m('palace_flag', 'crypt_flag') && !m('sand', 'wood_deck') && !m('dirt', 'barn_boards'));
  assert.ok(T('snow_top').over > T('grass').over && T('grass').over > T('dirt').over, 'snow over grass over earth');
});

test('the tile map: a tile asks for the vote only where something it mixes with lies within two tiles on its own ground', () => {
  const looks = ['grass', 'dirt', 'wood_deck'].map(topLook), at = (rows, hs) => packTiles(rows[0].length, rows.length, (i, j) => (rows[j][i] === ' ' ? null : { layer: +rows[j][i], ground: hs ? +hs[j][i] : 2 }), looks);
  const px = at(['00000001', '00000001'], null), f = (p, i) => p[i * 4 + 2];
  assert.equal(f(px, 0), 0); assert.equal(f(px, 4), 0); assert.equal(f(px, 5) & 1, 1); assert.equal(f(px, 7) & 1, 1);
  const step = at(['0011'], ['2233']); for (let i = 0; i < 4; i++) assert.equal(f(step, i) & 1, 0, 'nothing mixes over a step');
  const deck = at(['0022'], null); assert.equal(f(deck, 1), 0); assert.equal(f(deck, 2), 4);
  const gap = at(['0 01'], null); assert.equal(gap[4], NO_LAYER);
});

test('the banks: a slope from the ground to the bed, whole between tiles; walls and flat ground untouched', () => {
  const W = 12, D = 8, H = (i) => (i < 5 ? 1 : i === 5 ? BANK_H : 0), b = bend(W, D, (i, j) => (i === 0 && j === 0 ? NaN : H(i)));
  assert.ok(b); assert.equal(b.on[3 * W + 0], 0, 'flat ground, far from the bank'); assert.equal(b.on[3 * W + 5], 1);
  for (let z = 1.5; z < 6.5; z += 0.25) {
    const cut = []; let last = 2;
    for (let x = 3.1; x < 7.9; x += 0.05) { const y = latticeAt(b.h, W, D, x, z); assert.ok(y <= 1.06 && y >= -0.06, `${y}`); if (last > 0.4 && y <= 0.4) cut.push(x); last = y; }
    assert.equal(cut.length, 1, 'one waterline'); assert.ok(Math.abs(cut[0] - 6) < 0.95, `the waterline within a tile of the tiles' own: ${cut[0]}`);
  }
  assert.equal(bend(4, 4, () => 1), null, 'level ground bends nowhere');
  assert.equal(b.h.length, (LAT * W + 1) * (LAT * D + 1));
});

test('the turf in patches: lone islands of three tiles or fewer down by four fifths, roads and water left alone', () => {
  const lone = (tiles, heights) => { const D = tiles.length, W = tiles[0].length, seen = new Set(); let n = 0;
    for (let j = 0; j < D; j++) for (let i = 0; i < W; i++) { const k = j * W + i; if (seen.has(k) || heights[j][i] !== '2') continue; const q = [k]; seen.add(k);
      for (let c = 0; c < q.length; c++) { const x = q[c] % W, y = (q[c] / W) | 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const p = x + a, r = y + b, m = r * W + p; if (p >= 0 && r >= 0 && p < W && r < D && !seen.has(m) && heights[r][p] === '2' && tiles[r][p] === tiles[j][i]) { seen.add(m); q.push(m); } } }
      if (q.length <= 3 && /[gGfqnh]/.test(tiles[j][i])) n++; } return n; };
  const w = createSim(20260807, undefined, { scene: 'overland', region: 'heights' }).world, lv = convertWorld(w, { region: 'heights' }).level;
  const hs = lv.heights.map((r) => [...r]), before = lone(lv.tiles.map((r) => [...r]), hs), B = softBiome(BIOMES.snow, 'snow', false);
  const t = lv.tiles.map((r, j) => [...r].map((c, i) => (hs[j][i] === '2' && /[nh]/.test(c) ? B.turf(0, i, j) : c))), was = t.map((r) => r.slice());
  settle(t, hs); const after = lone(t, hs);
  assert.ok(before > 300 && after < before * 0.2, `${before} -> ${after}`);
  for (let j = 0; j < t.length; j++) for (let i = 0; i < t[j].length; i++) if (/[.cF~IobkR]/.test(was[j][i])) assert.equal(t[j][i], was[j][i]);
  const L = softLegend({ legend: { g: { top: 'grass' }, c: { top: 'cobblestone' }, '~': { top: 'riverbed', water: true } } }).legend;
  assert.ok(L.g.soft && L['~'].soft && !L.c.soft);
});

test('off (no page, no ?look): the converter hands on what it always did', () => {
  const w = createSim(20260807, undefined, { scene: 'overland', region: 'vale' }).world, lv = convertWorld(w, { region: 'vale' }).level;
  assert.ok(!Object.values(lv.legend).some((d) => d.soft));
});

const SRC = fileURLToPath(new URL('../tools/render3d/.work/luminati/src/', import.meta.url));
test('Luminati still has the lines the tags stand on, and its water the parts we replace', { skip: !existsSync(SRC) && 'no Luminati checkout here (tools/render3d/build.mjs fetches it)' }, async () => {
  const { default: TAGS } = await import('../tools/render3d/look/ground.tags.mjs');
  for (const [file, from] of TAGS) if (!from.startsWith('globalThis.')) assert.equal(readFileSync(SRC + file, 'utf8').split(from).length, 2, `${file}: ${from.trim()}`);
  const js = readFileSync(SRC + 'engine/world/Water.js', 'utf8'), frag = js.slice(js.indexOf('const WATER_FRAG'), js.indexOf('export class Water')), u = {}, out = waterFragment(frag, u, { value: 0 });
  assert.ok(u.uWatLow && out.includes('uniform float uWatLow;') && !out.includes('4-point pixel stars'));
});
