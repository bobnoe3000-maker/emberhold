// The AAA look's effects (part `fx`, a PROTOTYPE: docs/aaa-look-proposal.md): their sums, and that the look's two halves
// (src/render/fxlook.js, tools/render3d/look/fxskills.js) agree on what each draws.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { madeOf, rakes, loudness, createCover, between, turned, rnd, COVER } from '../tools/render3d/look/fxmath.js';
import { noisePixels } from '../tools/render3d/look/fxnoise.js';
import { FX_SKILLS, FX_LIFE, swingOf, linear, crowded, rankOf, landOf, FLOATS_MAX } from '../src/render/fxlook.js';
import { SKILLS } from '../src/sim/skills.js';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('the skills handed over are the ones drawn, and are skills', () => {
  const body = read('tools/render3d/look/fxskills.js').split('export const FXS = {')[1].split('\n};')[0];
  const drawn = new Set([...body.matchAll(/^ {2}(\w+)(?:\(|:)/gm)].map((m) => m[1]).filter((n) => n !== 'firebolt_fly' && !n.startsWith('aura_')));
  assert.deepEqual([...drawn].sort(), [...FX_SKILLS].sort());
  const all = new Set(Object.values(SKILLS).flat().map((s) => s.id));
  for (const id of FX_SKILLS) assert.ok(all.has(id), id);
  for (const id of Object.keys(FX_LIFE)) assert.ok(FX_SKILLS.has(id), id);
});

test('what a foe is made of', () => {
  assert.equal(madeOf('warrior'), 'bone'); assert.equal(madeOf('golem'), 'stone'); assert.equal(madeOf('glass_prior'), 'glass'); assert.equal(madeOf('wraith'), 'spirit');
  assert.equal(madeOf('cutthroat'), 'flesh'); assert.equal(madeOf(''), 'flesh');
  assert.ok(rakes('rat') && rakes('gob') && !rakes('warrior') && !rakes(''));
});

test('no shader of the look raises what may be under nothing: a phone gives no number for it', () => {
  for (const f of ['fxgpu', 'fxplane', 'figures', 'water', 'splat', 'light', 'light-tone', 'massif', 'deep']) {
    const src = read(`tools/render3d/look/${f}.js`).split('\n').filter((l) => !/Math\.pow/.test(l)).join('\n');
    for (const m of src.matchAll(/\bpow\(\s*\(?([\w.]+) - /g)) assert.ok(/^1\.0$|^\(?1$/.test(m[1]), `${f}: ${src.slice(m.index, m.index + 50)}`);
  }
});

test('a miss gives way to a number of the same moment', () => {
  const n = { x: 0, y: 0, t0: 0, kind: 'dealt', text: '28' }, m = { x: 0.5, y: 0, t0: 100, kind: null, text: 'miss' };
  assert.equal(crowded([n, m], 0, 0), 1); assert.equal(crowded([m], 0, 0), -1); assert.equal(crowded([n, { ...m, t0: 900 }], 0, 0), -1);
});

test('a warning is never made quieter, the company gives way to it', () => {
  assert.equal(loudness('tell', true), 1); assert.equal(loudness('boss', true), 1);
  assert.ok(loudness('hero', true) > loudness('ally', true)); assert.ok(loudness('ally', true) < loudness('ally', false));
});

test('live cards never pass their share of the screen, and give it back as they go out', () => {
  const c = createCover(8), cap = 10 * COVER.low;
  assert.ok(c.room(0, 1, cap, 1)); assert.ok(c.room(0, 0.9, cap, 1)); assert.ok(!c.room(0.5, 0.5, cap, 1)); assert.ok(c.room(1.01, 0.5, cap, 1));
  assert.ok(c.sum(1.02) <= cap);
});

test('a blade between two samples is turned, not cut across', () => {
  const P = [0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1], o = [];
  between(P, 0, 1, 0.5, o); assert.ok(Math.abs(Math.hypot(o[3], o[4], o[5]) - 1) < 1e-6, 'as long halfway'); assert.ok(Math.abs(o[3] - o[5]) < 1e-6);
  between(P, 0, 1, 0, o); assert.deepEqual(o.slice(3).map((v) => +v.toFixed(6)), [1, 0, 0]);
  between([0, 0, 0, 1, 0, 0, 1, 0, 0, 2, 0, 0], 0, 1, 0.5, o); assert.deepEqual(o.map((v) => +v.toFixed(6)), [0.5, 0, 0, 1.5, 0, 0]);
});

test('the noise is the same every time, uses its whole range and tiles', () => {
  const a = noisePixels(64), b = noisePixels(64); assert.deepEqual(a, b);
  for (let c = 0; c < 4; c++) { let lo = 255, hi = 0, seam = 0, step = 0; for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { const v = a[(y * 64 + x) * 4 + c]; lo = Math.min(lo, v); hi = Math.max(hi, v); step += Math.abs(v - a[(y * 64 + ((x + 1) % 64)) * 4 + c]) / 4096; if (x === 63) seam += Math.abs(v - a[y * 64 * 4 + c]) / 64; } assert.equal(lo, 0); assert.equal(hi, 255); assert.ok(seam < step * 2.5, `channel ${c}: ${seam} at the seam, ${step} elsewhere`); }
  const r = rnd(0.3, 4); assert.equal(r, rnd(0.3, 4)); assert.ok(r >= 0 && r < 1);
});

test('a swing is read from the motion or the clip', () => {
  const mo = swingOf('hero_barbarian', { mo: { st: 0.3, sT: 0.32, sk: 'heavy', sc: '' } }, 1); assert.equal(mo.k, 'arc'); assert.ok(mo.heavy && Math.abs(mo.r + 0.02) < 1e-9);
  assert.equal(swingOf('hero_barbarian', { mo: { st: -1 } }, 1), null); assert.equal(swingOf('nobody', { mo: { st: 0 } }, 1), null); assert.equal(swingOf('hero_barbarian', { atk: null }, 1), null);
  const at = swingOf('hero_rogue', { atk: { key: 'attack', t: 0.25, clip: { fps: 20, len: 10, impact: 5 } } }, 1); assert.ok(at.thin && Math.abs(at.r) < 1e-9);
  const c = linear([255, 128, 0]); assert.equal(c[0], 1); assert.ok(c[1] > 0.2 && c[1] < 0.23);
});

test('at most four words stand together, and what matters most stays', () => {
  const at = (kind, t0, crit, rank) => ({ x: 0, y: 0, t0, kind, crit, rank }), F = [at('hurt', 0), at('dealt', 1), at(null, 2, false, 1), at('dealt', 3, true), at('dealt', 4)];
  assert.equal(FLOATS_MAX, 4); assert.equal(crowded(F, 0, 0), 2); F.splice(2, 1); assert.equal(crowded(F, 0, 0), -1); F.push(at('heal', 5)); assert.equal(crowded(F, 0, 0), 1);
  assert.equal(crowded(F, 40, 0), -1); assert.ok(rankOf(at('hurt', 0)) > rankOf(at('dealt', 0, true)));
});

test('what a boss’s tell leaves on the floor', () => {
  assert.equal(landOf({ kind: 'slam', r: 3 }).k, 'slam'); assert.equal(landOf({ kind: 'vent', r: 2 }).fire, true); assert.equal(landOf({ kind: 'roots' }).wood, true);
  const f = landOf({ kind: 'flame', r: 8, dir: 1.2, lane: 2 }); assert.equal(f.k, 'lane'); assert.equal(f.dir, 1.2); assert.equal(f.w, 2);
  for (const kind of ['canticle', 'hush', 'pull', 'words', 'cornice']) assert.equal(landOf({ kind }), null, kind);
});

test('with the look off nothing of it is asked for', () => {
  // (each hook in the shared files sits behind the part's own flag, read once as the page loads)
  const W = read('tools/render3d/world.js'), R = read('src/render/renderer.js'), Hy = read('src/render3d/hybrid.js');
  for (const fn of ['fxWarm(', 'fxHand(', 'fxFrost(', 'fxBegin(', 'fxEnd(', 'fxClear(', 'fxTune(', 'FXS[']) for (const line of W.split('\n').filter((l) => l.includes(fn) && !l.startsWith('import'))) assert.ok(/\bFX\b/.test(line), line.slice(0, 120));
  for (const line of R.split('\n').filter((l) => /\bfxTell\(|\bnameFloat\(|\bfloatText\(|\bcrowded\(/.test(l) && !/^import|=> \{$|const fxEv|function floatText/.test(l))) assert.ok(/FXP|fxTell\('/.test(line), line.slice(0, 120));
  assert.ok(Hy.includes("FXP = lookPart('fx')"));
});

test('the light plane is drawn where it is lit', async () => {
  const src = read('tools/render3d/look/fxplane.js'), body = src.slice(src.indexOf('const box'), src.indexOf('const PAD')).replace('export ', '');
  const litBox = new Function(`${body}; return litBox;`)();   // (the module itself wants three.js, which only the bundle has)
  const w = 12, h = 9, a = new Uint32Array(w * h); assert.equal(litBox(a, w, h), null);
  a[3 * w + 4] = 0xff000010; a[6 * w + 9] = 0x00100000; a[5 * w + 2] = 0x01; a[0] = 0xff000000; assert.deepEqual([...litBox(a, w, h)], [2, 3, 9, 6]);
});

test('a blade carried round the body follows the turn', () => {
  const at = (a) => [Math.cos(a), 0, Math.sin(a), 2 * Math.cos(a), 0, 2 * Math.sin(a)], P = [0, 0.9, 1.8, 2.7].flatMap(at), o = [];
  between(P, 1, 2, 0.5, o, 0, 3); const r = Math.hypot(o[0], o[2]), chord = Math.cos(0.45); assert.ok(r > chord + 0.6 * (1 - chord), `the grip at ${r.toFixed(3)} of 1, a chord's middle ${chord.toFixed(3)}`);
});

test('a heavy sweep has no corners: its edge stays on the arc and bends as it goes', () => {
  // (30 fps, 34° a frame, the blade 0.9 out from the grip and the grip carried round the body: a boss's heavy)
  const at = (a) => [0.5 * Math.cos(a), 1, 0.5 * Math.sin(a), 1.4 * Math.cos(a), 1.2, 1.4 * Math.sin(a)], step = 0.6, N = 6, P = Array.from({ length: N }, (_, i) => i * step).flatMap(at), pts = [], o = [];
  for (let j = 0; j < N - 1; j++) { const sub = Math.ceil(turned(P, j, j + 1) / 0.21); assert.ok(sub >= 3, 'cut fine enough on Low'); for (let k = 0; k < sub; k++) { between(P, j, j + 1, k / sub, o, Math.max(0, j - 1), Math.min(N - 1, j + 2)); pts.push([o[3], o[5]]); } }
  let bend = 0; for (let i = 1; i < pts.length - 1; i++) { const a = Math.atan2(pts[i][1] - pts[i - 1][1], pts[i][0] - pts[i - 1][0]), b = Math.atan2(pts[i + 1][1] - pts[i][1], pts[i + 1][0] - pts[i][0]); bend = Math.max(bend, Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a)))); }
  for (const [x, y] of pts) assert.ok(Math.abs(Math.hypot(x, y) - 1.4) < 0.06, `the edge at ${Math.hypot(x, y).toFixed(3)} of 1.4`);
  assert.ok(bend < 0.33, `no corner sharper than ${(bend * 57.3).toFixed(0)}°`);
});

test('what a caster holds upright is followed as it turns in the hand', () => {
  // (figure.js plumb turns a staff in its slot each pose: its ends kept in the slot's space were half a tile off at some facings)
  const src = read('tools/render3d/look/fx.js'); assert.match(src, /userData\.hang/); assert.match(src, /if \(sl\.held\)/); assert.match(read('tools/render3d/world.js'), /held = FX \? fxEnds\(/);
});
