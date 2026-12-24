// look-land.test.mjs — the AAA look's `land` part (a PROTOTYPE, docs/aaa-look-proposal.md): the mountains as rock and the
// gust through what grows. Its pure halves: src/render3d/massifland.js and look/massifmath.js. (The shader
// swaps, look/wind.js, stop the page's level build if Luminati's strings moved: swap.)
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSim } from '../src/sim/core.js';
import { convertWorld } from '../src/render3d/convert.js';
import { takeMassifs, HILLS, HID } from '../src/render3d/massifland.js';
import { buildMassif, rockPixels, ROCKS, LEAST } from '../tools/render3d/look/massifmath.js';
import { grown } from '../tools/render3d/look/trees.js';
import { gustAt } from '../tools/render3d/look/gust.js';

const land = (region) => createSim(20260807, undefined, { scene: 'overland', region }).world;
// (settings.js reads the page's address each time it's asked)
const convert = (/** @type {string} */ q) => (/** @type {any} */ w, /** @type {any} */ o) => { const g = /** @type {any} */ (globalThis); g.location = { search: q }; try { return convertWorld(w, o); } finally { delete g.location; } };
const hash = (/** @type {number[]} */ a) => a.reduce((h, x) => (Math.imul(h, 31) + Math.round(x * 1e4)) | 0, 7);

/** a hill by hand: a 6 x 6 dome of tiles in a 10 x 10 field, every cell of it walled but one corner's */
function field() {
  const tiles = Array.from({ length: 10 }, () => Array(10).fill('n')), heights = Array.from({ length: 10 }, () => Array(10).fill('2'));
  for (let j = 2; j < 8; j++) for (let i = 2; i < 8; i++) { tiles[j][i] = 'N'; heights[j][i] = (4 + Math.min(i - 2, 7 - i, j - 2, 7 - j) * 3).toString(36); }
  return { tiles, heights };
}

test('land: a hill comes down to flat ground and is handed over as it stood', () => {
  const { tiles, heights } = field(), out = takeMassifs(tiles, heights, 'N', (i, j, a, b) => !(i === 2 && j === 2 && a === 0 && b === 0));
  assert.equal(out.length, 1);
  const m = out[0]; assert.deepEqual([m.x0, m.z0, m.w, m.d, m.kind], [2, 2, 12, 12, 'snow']);
  assert.equal(m.on[0], '0'); assert.equal([...m.on].filter((c) => c === '1').length, 143);
  assert.equal(m.h[2 * 6 + 2], (10 - 2) / 2);
  assert.ok(heights.every((r) => r.every((h) => h === '2')));
  assert.equal(tiles[4][4], HID); assert.ok([HILLS.N.foot, HILLS.N.scree].includes(tiles[2][2]));   // (no ground under it; its edge the land's own)
  assert.deepEqual(takeMassifs(...Object.values(field()), '?', () => true), []);
});

test('land: the rock never lies over ground the sim walks, stands waist high, and is the same each time', () => {
  for (const kind of Object.keys(ROCKS)) {
    const { tiles, heights } = field(), m = { ...takeMassifs(tiles, heights, 'N', (i, j) => !(i > 4 && j > 5))[0], kind }, g = buildMassif(m);
    assert.ok(g.cells > 6); assert.ok(g.pos.length / 9 < 36 * 46, 'no more triangles than the terraces it stands for');
    assert.equal(hash(g.pos), hash(buildMassif(m).pos));
    let top = 0;
    for (let k = 0; k < g.pos.length; k += 9) {
      // a triangle's corners and middle: each on a walled cell (its corners a hair inside)
      for (const [a, b, c] of [[1, 0, 0], [0, 1, 0], [0, 0, 1], [1 / 3, 1 / 3, 1 / 3]]) {
        const x = a * g.pos[k] + b * g.pos[k + 3] + c * g.pos[k + 6] - m.x0, y = a * g.pos[k + 1] + b * g.pos[k + 4] + c * g.pos[k + 7], z = a * g.pos[k + 2] + b * g.pos[k + 5] + c * g.pos[k + 8] - m.z0;
        if (y > 0.3) assert.equal(m.on[Math.floor(z * 2) * m.w + Math.floor(x * 2)], '1', `${kind}: ${x.toFixed(2)}, ${y.toFixed(2)}, ${z.toFixed(2)}`);
        top = Math.max(top, y);
      }
      const n = Math.hypot(g.nor[k], g.nor[k + 1], g.nor[k + 2]); assert.ok(Math.abs(n - 1) < 1e-6);
    }
    assert.ok(top > LEAST && top < 6.5, `${kind} ${top}`);
    assert.ok(g.cover.every((c) => c >= 0 && c <= 1.2)); assert.ok(g.uv.every(Number.isFinite));
  }
});

test('land: the rock on every hill of the Heights, the Reach and the Tidemark; off, the level as it was', () => {
  const on = convert('?look=land'), off = convert('?look=ground,water,light,life,figures,deep,fx'), plain = convert('?look=classic');
  for (const [region, n] of [['heights', 10], ['reach', 10], ['tidemark', 3]]) {
    const w = land(region), a = on(w, { region }), b = off(w, { region }), c = plain(w, { region });
    const ms = a.sprites.flatMap((/** @type {any} */ s) => s.massif || []); assert.equal(ms.length, n);
    assert.ok(!b.sprites.some((/** @type {any} */ s) => s.massif) && !c.sprites.some((/** @type {any} */ s) => s.massif)); assert.ok(!JSON.stringify(c.level).includes(HID));
    // nothing shin high over a cell the sim walks
    const walked = (x, z) => { const gx = a.origin.x + Math.floor(x * 2) + w.PAD, gy = a.origin.y + Math.floor(z * 2) + w.PAD; return w.blocked[gy * w.GW + gx] !== 1; };
    let over = 0; for (const m of ms) { const g = buildMassif(m); for (let k = 0; k < g.pos.length; k += 3) if (g.pos[k + 1] > 0.3 && walked(g.pos[k], g.pos[k + 2])) over++; }
    assert.equal(over, 0, region);
  }
});

test('land: the rock\'s face repeats, and is never black', () => {
  for (const kind of Object.keys(ROCKS)) { const px = rockPixels(kind, 64); assert.equal(px.length, 64 * 64 * 4); let l = 0; for (let k = 0; k < px.length; k += 4) l += 0.3 * px[k] + 0.59 * px[k + 1] + 0.11 * px[k + 2]; assert.ok(l / 4096 > 32, `${kind} ${l / 4096}`); }
});

test('land: a gust crosses, with calm between', () => {
  const d = 1 / Math.hypot(1, 0.35), s = []; for (let t = 0; t < 60; t += 0.1) s.push(gustAt(40, 60, t, d, 0.35 * d));
  assert.ok(Math.max(...s) > 0.9); assert.ok(s.filter((g) => g < 0.05).length / s.length > 0.3);
});

test('land: each broadleaf its own crown, as tall as it was and about as light', () => {
  const K = { leaves: 'leaves', crown: 0.44, flat: 0.8, tint: [1, 1, 1] }, seen = new Set(); let l = 0;
  for (let k = 0; k < 400; k++) {
    const g = grown(K, 3.5 + (k % 20) * 5, 2.5 + Math.floor(k / 20) * 5); assert.deepEqual(g, grown(K, 3.5 + (k % 20) * 5, 2.5 + Math.floor(k / 20) * 5));
    assert.ok(Math.abs((g.crown * g.flat) / (K.crown * K.flat) - 1) < 0.02); assert.ok(g.crown > 0.39 && g.crown < 0.52); assert.equal(g.leaves, 'leaves');
    seen.add(g.crown.toFixed(3)); l += (0.3 * g.tint[0] + 0.59 * g.tint[1] + 0.11 * g.tint[2]) / 400;
  }
  assert.ok(seen.size > 40); assert.ok(Math.abs(l - 1) < 0.05, String(l)); assert.deepEqual(K.tint, [1, 1, 1]);
});
