// look-deep.test.mjs — the AAA look's Deep (a PROTOTYPE, docs/aaa-look-proposal.md; tools/render3d/look/deepgeo.js,
// src/render3d/deepland.js): what fills the nothing round a dungeon's rooms. Held to: off, a floor goes out as it did; on,
// every site has one of its kit's or surroundings of its own; nothing in it can cover a tile of the level from the game's
// camera; the same Deep every visit; its triangles; and the walls' piers never lined up.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createWorld } from '../src/sim/world.js';
import { SITES } from '../src/sim/sites.js';
import { convertWorld, LEGEND } from '../src/render3d/convert.js';
import { lineRuns } from '../src/sim/dresslines.js';
import { deepMesh, COVER, KINDS, MARGIN, rnd, noise, WATER_TEX, LAVA_TEX, CRAG_TEX, EARTH_TEX, SNOW_TEX } from '../tools/render3d/look/deepgeo.js';
import { paint } from '../tools/render3d/look/deeptex.js';
import { KIND_OF_KIT, KIND_OF_SITE } from '../src/render3d/deepland.js';

const SEED = 20260807;
/** a floor converted with a look on (the part's switch is the page's address: settings.js lookPart) */
function floor(site, depth = 0, look = 'deep', seed = SEED) {
  const had = globalThis.location; globalThis.location = /** @type {any} */ ({ search: look ? `?look=${look}` : '' });
  try { return convertWorld(createWorld((seed ^ (depth * 7919)) >>> 0, undefined, depth, site), { region: SITES[site].region }); } finally { globalThis.location = had; }
}
const deepOn = (site, depth, seed) => floor(site, depth, 'deep', seed).sprites.find((q) => q.deep)?.deep;

test('off, a dungeon goes out as it did', () => {
  for (const [site, d] of [['drowned_abbey', 0], ['barrows', 0], ['ember_throne', 0]]) {
    const off = floor(site, d, ''), other = floor(site, d, 'light');
    assert.ok(!off.sprites.some((q) => q.deep || q.deeptrim)); assert.deepEqual(JSON.parse(JSON.stringify(off)), JSON.parse(JSON.stringify(other)));
    for (const [k, v] of Object.entries(off.level.legend)) assert.equal(v, LEGEND[k]);
    const on = floor(site, d); assert.deepEqual(on.level.tiles, off.level.tiles); assert.deepEqual(on.level.heights, off.level.heights);   // (on, the ground is the same ground)
  }
});

// (those with a sea, a wood, a cloud or a drop of their own round them)
const OWN = new Set(['bowl', 'old_eel_wharf', 'lamp_fort', 'drowned_mole']);
test('every site has its Deep, or surroundings of its own', () => {
  for (const k of [...Object.values(KIND_OF_KIT), ...Object.values(KIND_OF_SITE)]) assert.ok(KINDS[k], k);
  for (const [site, s] of Object.entries(SITES)) { if (OWN.has(site) || s.parked) continue; const n = Math.min(3, s.floors || 3); let any = 0; for (let d = 0; d < n; d++) if (deepOn(site, d)) any++; assert.ok(any > 0, site); }
});

test('nothing in it can cover the level from the game\'s camera', () => {
  const all = [['barrows', 0], ['wickham_keep', 0], ['wickham_keep', 1], ['toadking_mound', 0], ['drowned_abbey', 1], ['cold_seam', 0], ['cinderworks', 1], ['tally_house', 0], ['gull_isles', 1], ['root_granary', 1], ['praetory', 0], ['pilgrims_stair', 0], ['pilgrims_stair', 1], ['ember_throne', 2], ['undervaults', 1, 7], ['undervaults', 2, 11]];   // (a floor a mass and more: every kind lays its faces through the one rule)
  for (const [site, d, seed] of all) {
    const D = deepOn(site, d, seed ? SEED + seed : SEED), m = deepMesh(D), at = (x, z) => { const i = Math.floor(x), j = Math.floor(z); return i < 0 || j < 0 || i >= D.W || j >= D.D ? NaN : D.y[j * D.W + i]; };
    let bad = 0, worst = '';
    for (let t = 0; t < m.idx.length; t += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => { const v = m.idx[t + k] * 3; return [m.pos[v], m.pos[v + 1], m.pos[v + 2]]; });
      if (Math.max(a[1], b[1], c[1]) <= 1) continue;
      for (const [u, v] of [[1 / 3, 1 / 3], [0.05, 0.05], [0.9, 0.05], [0.05, 0.9], [0.48, 0.48], [0.48, 0.04], [0.04, 0.48]]) {
        const p = [0, 1, 2].map((k) => a[k] + (b[k] - a[k]) * u + (c[k] - a[k]) * v); if (p[1] <= 1) continue;
        // (down the camera's line behind it, all the way to the floor's height: no tile of the level on it)
        for (let s = 0.08, n = (p[1] - 1) * COVER; s < n; s += 0.1) { const y = at(p[0] - s, p[2] - s); if (y === y) { bad++; worst = `${p.map((q) => q.toFixed(2))} over tile ${Math.floor(p[0] - s)},${Math.floor(p[2] - s)}`; break; } }
      }
    }
    assert.equal(bad, 0, `${site} ${d}: ${bad} points cover the level, e.g. ${worst}`);
  }
});

test('all the sim walks on is the level to it, a bridge with no tile under it too', () => {
  for (const [site, d] of [['pilgrims_stair', 0], ['pilgrims_stair', 1], ['soulcracks', 0], ['ember_throne', 2]]) {
    const had = globalThis.location; globalThis.location = /** @type {any} */ ({ search: '?look=deep' }); let w, r; try { w = createWorld((SEED ^ (d * 7919)) >>> 0, undefined, d, site); r = convertWorld(w, { region: SITES[site].region }); } finally { globalThis.location = had; }
    const D = r.sprites.find((q) => q.deep).deep; assert.ok(D.span.some(Boolean), site);
    for (const k of w.level.cells.keys()) { const [a, b] = k.split(',').map(Number), y = D.y[Math.floor((b + 0.5 - r.origin.y) / 2) * D.W + Math.floor((a + 0.5 - r.origin.x) / 2)]; assert.ok(y === y, `${site} ${d}: ${k}`); }
  }
});

test('the same Deep every visit, within its budget', () => {
  for (const [site, d] of [['drowned_abbey', 0], ['barrows', 0], ['ember_throne', 1]]) { const a = deepMesh(deepOn(site, d)), b = deepMesh(deepOn(site, d)); assert.deepEqual(a.pos, b.pos); assert.deepEqual(a.col, b.col); }
  let k = 0; for (const [site, s] of Object.entries(SITES)) {
    if (s.parked) continue; const d = k++ % Math.min(3, s.floors || 3), D = deepOn(site, d); if (!D) continue; const m = deepMesh(D), low = deepMesh(D, { low: true });
    assert.ok(m.tex.length <= 16, `${site} ${d}: ${m.tex.length} textures`); assert.ok(low.tris <= m.tris);
    // (a phone's frame at the widest zoom, 18 units across and 77 deep, round any lamp of the floor)
    let most = 0; for (const l of D.lamps.filter((_, i) => i % 5 === 0)) { let n = 0; for (let t = 0; t < m.idx.length; t += 3) { const v = m.idx[t] * 3, x = m.pos[v] - l.x, z = m.pos[v + 2] - l.z; if (Math.abs(x - z) < 9 * 1.415 && Math.abs(x + z) < 38 * 1.415) n++; } most = Math.max(most, n); }
    assert.ok(most <= 14000, `${site} ${d}: ${most} triangles in a frame`); assert.ok(m.tris <= 30000, `${site} ${d}: ${m.tris} in all`);
  }
});

test('the walls\' piers and the pillars: in their own stone, never four at one spacing', () => {
  for (const [site, d] of [['drowned_abbey', 0], ['drowned_abbey', 1], ['canal_locks', 0], ['sunken_chapel', 0], ['cinderworks', 0], ['assay_yards', 0], ['ninth_milestone', 0], ['mere_tower', 0], ['undervaults', 1]]) {
    const T = floor(site, d).sprites.find((q) => q.deeptrim)?.deeptrim.pieces || []; assert.ok(T.length, site);
    assert.deepEqual(lineRuns(T.filter((q) => q.k === 'pier').map((q) => ({ kind: 'dpier', x: q.x * 2, y: q.z * 2 })), { all: true, slack: 0.3 }), [], site);
    for (const q of T) assert.ok(q.stone, q.k);
    const P = T.filter((q) => q.k === 'pier'); for (let i = 0; i < P.length; i++) for (let j = 0; j < i; j++) assert.ok(Math.abs(P[i].x - P[j].x) + Math.abs(P[i].z - P[j].z) >= 2.2, `${site}: two piers in one corner`);
    assert.ok(!T.some((q) => q.k !== 'pillar' && /ossuary/.test(q.stone)), site);   // (skulls cut to a pier's size are rubble)
  }
});

test('its noise is even and in range', () => { let s = 0; for (let i = 0; i < 4000; i++) { const v = rnd(i, i * 7, 3), n = noise(i * 0.37, i * 0.11, 2, 3); assert.ok(v >= 0 && v < 1 && n >= 0 && n <= 1); s += v; } assert.ok(Math.abs(s / 4000 - 0.5) < 0.03); assert.ok(MARGIN > 8); });

test('its own stuffs: the same every time, no seam round the tile, a forge\'s run mostly cold', () => {
  const N = 96, at = (a, x, y) => a[(y * N + x) * 4] + a[(y * N + x) * 4 + 1];
  for (const n of [WATER_TEX, LAVA_TEX, CRAG_TEX, EARTH_TEX, SNOW_TEX]) {
    const a = paint(n, N); assert.equal(a.length, N * N * 4); assert.equal(paint(n, N), a);
    // (the step across the seam no greater than the steps beside it, on the whole)
    let seam = 0, in_ = 0; for (let i = 0; i < N; i++) { seam += Math.abs(at(a, N - 1, i) - at(a, 0, i)) + Math.abs(at(a, i, N - 1) - at(a, i, 0)); in_ += Math.abs(at(a, N - 2, i) - at(a, N - 1, i)) + Math.abs(at(a, i, 0) - at(a, i, 1)) + Math.abs(at(a, 47, i) - at(a, 48, i)) + Math.abs(at(a, i, 47) - at(a, i, 48)); }
    assert.ok(seam < in_ * 0.5 * 1.7 + 40, `${n}: ${seam} across the seam, ${in_ / 2} inside`);
  }
  assert.equal(paint('crypt_wall', N), null);
  const m = deepMesh(deepOn('cinderworks', 1)), L = m.tex.indexOf(LAVA_TEX); let n = 0, hot = 0; for (let i = 0; i < m.fx.length; i += 4) if (m.fx[i] === L) { n++; if (m.fx[i + 3] > 140) hot++; } assert.ok(n > 200 && hot > 0 && hot / n < 0.3, `${hot} of ${n}`);
});
