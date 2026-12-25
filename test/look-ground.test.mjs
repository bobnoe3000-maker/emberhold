// The AAA look's ground and shores (a PROTOTYPE, docs/aaa-look-proposal.md): their pure part (tools/render3d/look/
// groundmath.js), the converter's (src/render3d/softland.js), and that Luminati still has the lines the tags stand on.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { topLook, mixes, packTiles, packRing, bend, latticeAt, spline, warpAt, warpPixels, WARP_AMP, WARP_U, BANK_H, NO_LAYER, BENT, LAT, outerEase, seaSpit, DRY } from '../tools/render3d/look/groundmath.js';
import { bentOf, bentSides, softSheet, heightAt } from '../tools/render3d/look/shore.js';
import { settle, softBiome, softLegend, shutPools } from '../src/render3d/softland.js';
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

test('the tile map: a tile asks for the vote only where something it mixes with lies next to it on its own ground', () => {
  const looks = ['grass', 'dirt', 'wood_deck'].map(topLook), at = (rows, hs) => packTiles(rows[0].length, rows.length, (i, j) => (rows[j][i] === ' ' ? null : { layer: +rows[j][i], ground: hs ? +hs[j][i] : 2 }), looks);
  const px = at(['00000001', '00000001'], null), f = (p, i) => p[i * 4 + 2];
  assert.equal(f(px, 0), 0); assert.equal(f(px, 5), 0); assert.equal(f(px, 6) & 1, 1); assert.equal(f(px, 7) & 1, 1);
  const step = at(['0011'], ['2233']); for (let i = 0; i < 4; i++) assert.equal(f(step, i) & 1, 0, 'nothing mixes over a step');
  const deck = at(['0022'], null); assert.equal(f(deck, 1), 0); assert.equal(f(deck, 2), 4);
  const ring = packRing(4, 1, at(['0011'], null)); assert.deepEqual([...ring.slice(12, 24)], [255, 255, 255, 0, 1, 255, 255, 255, 1, 255, 255, 255]); assert.ok(ring.slice(0, 12).every((v) => v === NO_LAYER), 'a tile with nothing else round it has no ring');
  const gap = at(['0 01'], null); assert.equal(gap[4], NO_LAYER);
});

test('two tiles off, another ground weighs less in the vote than the shader draws, so one ring is enough', () => {
  const far = spline(0.5)[2] >= 0 && Math.max(...[-0.5, 0.5 - 1 + WARP_AMP / 2].map((f) => 0.5 * (0.5 + f) * (0.5 + f)));
  assert.ok(far < 0.19, `${far}`);   // (splat.js: B dropped where wa - wb > 0.62)
});

test('a bank gives way to the nearest bare earth: the turf, and the bed above its waterline', () => {
  const looks = ['grass', 'riverbed', 'sand', 'dirt_path'].map(topLook), row = '3002011', px = packTiles(7, 1, (i) => ({ layer: +row[i], ground: 2, bent: i > 0 }), looks), a = (i) => px[i * 4 + 3], f = (i) => px[i * 4 + 2];
  assert.equal(a(0), NO_LAYER, 'level ground asks for none'); assert.equal(f(0) & BENT, 0);
  assert.ok(f(2) & BENT); assert.equal(a(2), 2); assert.equal(a(5), 2); assert.equal(a(1), 3);
});

/** a tile map as Luminati's, enough for the banks: rows of heights in half units, `soft` where the row says so */
const tileMap = (rows, at) => {
  const D = rows.length, W = rows[0].length, tiles = rows.map((r, j) => [...r].map((c, i) => ({ i, j, level: +c, h: +c / 2, water: c === '0', waterSurface: c === '0' ? 0.4 : null, type: at(c) })));
  const proto = { _builder() { return this.made; }, tileAt(i, j) { return tiles[j]?.[i] || null; }, forEachTile(f) { tiles.forEach((r, j) => r.forEach((t, i) => f(i, j, t))); },
    _emitFace(t, F, a0, a1, lo, hi) { const m = this._builder('side'); this.faces.push([m.count, F, t]); for (const a of [a0, a1]) for (const y of [lo, hi]) { m.pos.push(F.dx ? t.i + (F.dx > 0) : t.i + a, y, F.dx ? t.j + a : t.j + (F.dz > 0)); m.count++; } } };
  return Object.assign(Object.create(proto), { width: W, depth: D, waterLevel: 0.4, baseY: -1, made: { pos: [], count: 0 }, faces: [] });
};
test('where bent ground meets a cut edge its face meets it: no gap over any quarter, nothing standing over the ground', () => {
  // (a split, '3' stands for it here: not soft, sunk; an ice stream at half a unit running into it)
  const tm = tileMap(['222222', '222222', '111333', '111333', '222222', '222222'], (c) => (c === '3' ? { top: 'glass_sheet' } : { top: c === '1' ? 'dirt' : 'snow_top', soft: true }));
  tm.forEachTile((i, j, t) => { if (t.level === 3) { t.level = 0; t.h = 0; } });
  const b = bentOf(tm); assert.ok(b); let n = 0;
  tm.forEachTile((i, j, t) => { for (const F of [{ dx: 1, dz: 0 }, { dx: -1, dz: 0 }, { dx: 0, dz: 1 }, { dx: 0, dz: -1 }]) { const c = tm.made.count; if (!t.type.soft || !bentSides(b, tm, t, F)) continue; for (let v = c; v < tm.made.count; v += 2) {
    const x = tm.made.pos[v * 3 + 3], y = tm.made.pos[v * 3 + 4], z = tm.made.pos[v * 3 + 5], g = heightAt(b, tm, t, x, z); n++; assert.ok(Math.abs(y - g) < 0.01, `(${x}, ${z}): the face to ${y}, the ground at ${g}`); } } });
  assert.ok(n > 8); assert.ok(!Object.hasOwn(tm, '_builder'), 'the builder is Luminati\'s again');
  // and at the hole's edge the ground is as level as its tiles
  for (const x of [3, 3.25, 4.5, 6]) assert.ok(Math.abs(heightAt(b, tm, tm.tileAt(Math.min(5, Math.floor(x)), 1), x, 2) - 1) < 0.01);
});

test('the indoor sheet: its stepped edge smoothed, in and out both kept', () => {
  const cells = []; for (let j = 0; j < 8; j++) for (let i = 0; i < 8 - j; i++) cells.push([i / 2, j / 2]);   // (a staircase of half-unit cells)
  const pos = [], edge = []; for (const [x, z] of cells) for (const [a, b] of [[0, 0], [0.5, 0], [0.5, 0.5], [0, 0.5]]) { pos.push(x + a, 1, z + b); edge.push(x + a + z + b >= 4 ? 0 : 1); }
  const e = Float32Array.from(edge), w = new Float32Array(e.length); softSheet(Float32Array.from(pos), e, w);
  assert.ok(e.every((v) => v >= 0 && v <= 1)); assert.equal(Math.max(...e), 1); assert.ok(e.some((v) => v > 0.2 && v < 0.8)); assert.ok(e.every((v, k) => edge[k] || v < 0.4)); assert.ok(w.every((v) => v === 0));
});

test('a pool the far edge cuts is closed two tiles short of it; a river runs on', () => {
  const T = () => Array.from({ length: 30 }, () => [...'g'.repeat(20)]), H = () => Array.from({ length: 30 }, () => [...'2'.repeat(20)]), t = T(), h = H();
  for (let j = 0; j < 5; j++) for (let i = 4; i < 8; i++) { t[j][i] = 'o'; h[j][i] = '0'; } for (let j = 0; j < 30; j++) for (let i = 14; i < 16; i++) { t[j][i] = '~'; h[j][i] = '0'; }
  assert.ok(shutPools(t, h) > 0); assert.equal(h[0][5], '2'); assert.equal(h[1][5], '2'); assert.equal(h[2][5], '0'); assert.equal(h[0][14], '0');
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
test('a beach by an edge the sea lies past goes down into it; the ground beside it keeps its height', () => {
  const W = 12, D = 12, S = (i, j) => (i < 5 ? 1 : BANK_H), b = bend(W, D, S, undefined, 0.4, (i, j) => i >= 5), at = (x, z) => { const y = latticeAt(b.h, W, D, x, z); return y === y ? y : BANK_H; };
  assert.ok(at(8, 11.95) < 0.6 && at(8, 11.95) > 0.4 + DRY, `${at(8, 11.95)}`); assert.ok(seaSpit(0.4, 0, 8, 12) > 0.4 && seaSpit(0.4, 3.5, 8, 15) < 0.4, 'and on out under the water'); assert.ok(at(8, 6) > 0.8 && at(8, 9.4) > 0.6, 'three units in it stands as it did'); assert.ok(at(1, 11.9) >= BANK_H, 'turf keeps its edge');
  const dry = bend(W, D, S, undefined, 0.4); assert.ok(latticeAt(dry.h, W, D, 8, 11.95) > 0.7 || Number.isNaN(latticeAt(dry.h, W, D, 8, 11.95)), 'with land past it, nothing changes');
});

test('past the edge: the level\'s light at its edge, the land\'s own twelve units on', () => {
  assert.equal(outerEase(0), 1); assert.equal(outerEase(12), 0); assert.ok(outerEase(4) > outerEase(8));
});

test('Luminati still has the lines the tags stand on, and its water the parts we replace', { skip: !existsSync(SRC) && 'no Luminati checkout here (tools/render3d/build.mjs fetches it)' }, async () => {
  const { default: TAGS } = await import('../tools/render3d/look/ground.tags.mjs');
  for (const [file, from] of TAGS) if (!from.startsWith('globalThis.')) assert.equal(readFileSync(SRC + file, 'utf8').split(from).length, 2, `${file}: ${from.trim()}`);
  const js = readFileSync(SRC + 'engine/world/Water.js', 'utf8'), frag = js.slice(js.indexOf('const WATER_FRAG'), js.indexOf('export class Water')), u = {}, out = waterFragment(frag, u, { value: 0 });
  assert.ok(u.uWatLow && u.uWatSea && out.includes('uniform float uWatLow, uWatSea;') && !out.includes('4-point pixel stars'));
});

test("a cave's earth is held near its rock; a hall's dirt is its own", async () => {
  const { looksOf } = await import('../tools/render3d/look/albedo.js');
  const map = (tops) => ({ forEachTile: (f) => tops.forEach((top, i) => f(i, 0, { type: { top, walkable: true } })) });
  const cave = looksOf(map(['crag', 'crag', 'crag', 'dirt'])), hall = looksOf(map(['dirt', 'dirt', 'flagstone', 'flagstone', 'crag']));
  assert.ok(cave('dirt').lift < 0.8 && cave('dirt').tint); assert.equal(hall('dirt').lift, topLook('dirt').lift);
  assert.deepEqual(cave('crag'), topLook('crag'));
});
