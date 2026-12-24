// look-life.test.mjs — the AAA look's `life` part (a PROTOTYPE, ?look=life; docs/aaa-look-proposal.md): its pure pieces.
// The cape's cloth (tools/render3d/look/cloth.js), a skeleton's pieces (scatter.js), the gust (gust.js), the camera's
// director (src/render/director.js), and what it asks of the motion prototype (src/render/motion.js { life }): a blow that
// holds the two in it, a fall the way of the blow. Off, the motion's poses are what they were.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bindCape, makeCape, stepCape, drawCape, hemOff, splitSheet, shadeFolds, COLS, ROWS, N } from '../tools/render3d/look/cloth.js';
import { PIECES, throwPieces, stepPieces } from '../tools/render3d/look/scatter.js';
import { gustAt } from '../tools/render3d/look/gust.js';
import { createDirector, settle, BEATS, WORLD_STOPS, SHOCK } from '../src/render/director.js';
import { createMotion, HOLD, octOf, wrap8 } from '../src/render/motion.js';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url));
/** KayKit's own cape, off the shipped Knight */
function knightCape() {
  const b = read('assets/models/Knight.glb'), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n).toString()), bin = b.subarray(28 + n);
  const prim = j.meshes[j.nodes.find((q) => q.name === 'Knight_Cape').mesh].primitives[0];
  const rd = (i) => { const a = j.accessors[i], v = j.bufferViews[a.bufferView], o = (v.byteOffset || 0) + (a.byteOffset || 0), st = v.byteStride || 12, r = new Float32Array(a.count * 3); for (let k = 0; k < a.count; k++) for (let c = 0; c < 3; c++) r[k * 3 + c] = bin.readFloatLE(o + k * st + c * 4); return r; };
  const A = j.accessors[prim.indices], V = j.bufferViews[A.bufferView], o = (V.byteOffset || 0) + (A.byteOffset || 0), ix = Array.from({ length: A.count }, (_, k) => (A.componentType === 5123 ? bin.readUInt16LE(o + k * 2) : A.componentType === 5125 ? bin.readUInt32LE(o + k * 4) : bin.readUInt8(o + k)));
  const T = j.accessors[prim.attributes.TEXCOORD_0], W = j.bufferViews[T.bufferView], w = (W.byteOffset || 0) + (T.byteOffset || 0), uv = Float32Array.from({ length: T.count * 2 }, (_, k) => bin.readFloatLE(w + (k >> 1) * (W.byteStride || 8) + (k & 1) * 4));
  return [rd(prim.attributes.POSITION), rd(prim.attributes.NORMAL), uv, ix];
}
/** a sheet's matrix: turned yaw about y, at (x, 1.4, z) */
const mat = (x, z, yaw = 0) => { const c = Math.cos(yaw), s = Math.sin(yaw); return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, x, 1.4, z, 1]; };
const inv = (x, z, yaw = 0) => { const c = Math.cos(yaw), s = Math.sin(yaw); return [c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0, -(x * c - z * s), -1.4, -(x * s + z * c), 1]; };
const env = (o = {}) => ({ caps: new Float32Array(7), nc: 0, floor: 0, wx: 1, wz: 0, gust: () => 0, breeze: 0, t: 0, seed: 0.3, ...o });

test('a cape at rest is KayKit\'s own sheet, near enough: every vertex within a fold of where it was modelled', () => {
  const [pos, nor] = knightCape(), B = bindCape(pos, nor), C = makeCape(B), P = new Float32Array(pos.length), Q = new Float32Array(pos.length);
  assert.equal(B.n, 56); stepCape(C, mat(0, 0), 1 / 60, env()); drawCape(C, inv(0, 0), P, Q);
  let worst = 0; for (let i = 0; i < pos.length; i += 3) worst = Math.max(worst, Math.hypot(P[i] - pos[i], P[i + 1] - pos[i + 1], P[i + 2] - pos[i + 2]));
  assert.ok(worst < 0.2, `${worst.toFixed(3)} of the sheet's own units`);
  let dot = 0; for (let i = 0; i < nor.length; i += 3) { const l = Math.hypot(Q[i], Q[i + 1], Q[i + 2]); assert.ok(Math.abs(l - 1) < 0.35, 'a normal'); dot += nor[i] * Q[i] + nor[i + 1] * Q[i + 1] + nor[i + 2] * Q[i + 2]; }
  assert.ok(dot / B.n > 0.6, 'lit from the side it was');
});
for (const fps of [24, 40, 60]) test(`a cape streams behind a run, swings through a reversal and settles, at ${fps} a second: finite, never stretched, never over the shoulder`, () => {
  const [pos, nor] = knightCape(), B = bindCape(pos, nor), C = makeCape(B); let z = 0, far = 0;
  for (let i = 0; i < 6 * fps; i++) {
    const t = i / fps, v = t < 2 ? 4.4 : t < 4 ? -4.4 : 0, yaw = t < 2 ? 0 : Math.min(1, (t - 2) / 0.27) * Math.PI; z += v / fps;
    stepCape(C, mat(0, z, yaw), 1 / fps, env({ t }));
    for (let k = 0; k < N * 3; k++) assert.ok(Number.isFinite(C.pos[k]));
    for (let k = COLS; k < N; k++) {
      const c = k % COLS, d = Math.hypot(C.pos[k * 3] - C.pos[c * 3], C.pos[k * 3 + 1] - C.pos[c * 3 + 1], C.pos[k * 3 + 2] - C.pos[c * 3 + 2]);
      assert.ok(d < B.drop[k] * 1.12, `row ${(k / COLS) | 0} at ${t.toFixed(2)} s: ${(d / B.drop[k]).toFixed(2)}`); assert.ok(C.pos[k * 3 + 1] <= C.pos[c * 3 + 1] + 0.12, 'under the shoulder');
    }
    if (t > 1 && t < 2) far = Math.max(far, hemOff(C));
  }
  assert.ok(far > 0.12, `it streams (${far.toFixed(2)})`); assert.ok(hemOff(C) < 0.16, `and settles (${hemOff(C).toFixed(2)})`);
});
test('a leg in the way of a cape pushes it, a step elsewhere sets it down', () => {
  const [pos, nor] = knightCape(), C = makeCape(bindCape(pos, nor)), caps = new Float32Array([0, 0.9, -0.42, 0, 0.1, -0.42, 0.17]);
  for (let i = 0; i < 90; i++) stepCape(C, mat(0, 0), 1 / 60, env({ caps, nc: 1 }));
  for (let i = COLS * 3; i < N; i++) { const x = C.pos[i * 3], y = C.pos[i * 3 + 1], q = C.pos[i * 3 + 2] + 0.42; if (y > 0.2 && y < 0.8) assert.ok(Math.hypot(x, q) > 0.12, 'outside the leg'); }
  stepCape(C, mat(40, 9), 1 / 60, env()); assert.ok(hemOff(C) < 1e-6, 'set down whole');
  assert.equal(ROWS * COLS, N);
});
test('the sheet cut finer carries three folds: every triangle in four, its colours kept to their own swatch, a valley darker than a crest', () => {
  const [pos, nor, uv, ix] = knightCape(), S = splitSheet(pos, nor, uv, ix), B = bindCape(S.pos, S.nor);
  assert.equal(S.index.length, ix.length * 4); assert.ok(S.pos.length / 3 < 240, `${S.pos.length / 3} points`); assert.equal(Math.max(...S.index), S.pos.length / 3 - 1);
  const was = S.uv.slice(); shadeFolds(B, S.uv); let hi = 0, lo = 0;
  for (let i = 0; i < B.n; i++) { assert.equal(Math.floor(S.uv[i * 2 + 1] * 4), Math.floor(was[i * 2 + 1] * 4 - 1e-4), 'its own swatch'); hi = Math.max(hi, B.fold[i]); lo = Math.min(lo, B.fold[i]); if (B.fold[i] < -0.6) assert.ok(S.uv[i * 2 + 1] > was[i * 2 + 1], 'darker in the valley'); }
  assert.ok(hi > 0.7 && lo < -0.7); for (let i = 0; i < B.n; i++) if (S.pos[i * 3 + 1] > -0.03) assert.ok(Math.abs(B.fold[i]) < 0.1, 'smooth at the collar');
});
test('a turn never swings the hem out past the room its side has: a shield hung there is clear of it', () => {
  const [pos, nor] = knightCape(), run = (left) => { const C = makeCape(bindCape(pos, nor)); let most = 0;
    for (let i = 0; i < 90; i++) { const yaw = i < 45 ? 0 : Math.min(1, (i - 45) / 10) * Math.PI; stepCape(C, mat(i * 0.07, 0, yaw), 1 / 60, env({ left, right: 0.34 })); const x = Math.cos(yaw), z = -Math.sin(yaw); for (let k = N - COLS; k < N; k++) most = Math.max(most, (C.pos[k * 3] - C.last[k * 3]) * x + (C.pos[k * 3 + 2] - C.last[k * 3 + 2]) * z); } return most; };
  const free = run(1), shield = run(0.07); assert.ok(shield < 0.16, `by the shield ${shield.toFixed(2)}`); assert.ok(free > shield, `${free.toFixed(2)} with nothing there`);
});
test('a skeleton thrown apart: its pieces land on the floor along the blow, lie flat and still, the same every time', () => {
  const n = PIECES.length, p = new Float32Array(n * 3), q = new Float32Array(n * 4), ax = new Float32Array(n * 3);
  [[0, 0.5, 0], [0, 1.6, 0], [0.3, 1.3, 0], [-0.3, 1.3, 0], [0.15, 0.5, 0], [-0.15, 0.5, 0]].forEach((v, i) => { p.set(v, i * 3); q[i * 4 + 3] = 1; ax.set([0, i === 1 ? 0 : i ? -0.6 : 0.6, 0], i * 3); });
  const go = () => { const S = throwPieces(41, p, q, 1, 0, 1, 1, ax); let t = 0, hit = 0; while (S.asleep !== (1 << n) - 1 && t < 4) { hit += stepPieces(S, 1 / 40, () => 0); t += 1 / 40; } return { S, t, hit }; };
  const A = go(), B = go(); assert.deepEqual(A.S.p, B.S.p); assert.ok(A.t < 2.2, `still in ${A.t.toFixed(2)} s`); assert.equal(A.hit, n);
  let mean = 0; for (let i = 0; i < n; i++) { mean += A.S.p[i * 3] / n; assert.ok(Math.abs(A.S.p[i * 3 + 1] - PIECES[i].r) < 1e-3, 'on the floor'); assert.ok(Math.hypot(A.S.p[i * 3], A.S.p[i * 3 + 2]) < 3.4, 'not across the room'); }
  assert.ok(mean > 0.4, `along the blow (${mean.toFixed(2)})`);
  const W = throwPieces(41, p, q, 1, 0, 1, 1, ax); for (let i = 0; i < 200; i++) stepPieces(W, 1 / 40, (x) => (x > 0.9 ? 2 : 0)); for (let i = 0; i < n; i++) assert.ok(W.p[i * 3] < 0.95, 'a wall stops it');
});
test('the gust: 0..1, crosses the land the wind\'s way, and leaves calm between its fronts', () => {
  let calm = 0, hard = 0; for (let i = 0; i < 4000; i++) { const g = gustAt((i % 40) * 0.5, Math.floor(i / 40) * 0.13, i * 0.011, 1, 0); assert.ok(g >= 0 && g <= 1); if (g < 0.05) calm++; if (g > 0.7) hard++; }
  assert.ok(calm > 1200 && hard > 250, `calm ${calm}, hard ${hard}`);
});

/** the camera's director over a run of frames @param {any} D @param {number} s @param {(t: number) => any} at */
const play = (D, s, at, dt = 1 / 40) => { const L = []; for (let t = 0; t < s; t += dt) { const o = D.step(dt, { free: 1, x: 0, y: 0, ...at(t) }); L.push({ t, ...o }); } return L; };
test('the camera runs ahead of a walk, glides back through a reversal, and holds still in a square', () => {
  const D = createDirector(), out = play(D, 2, (t) => ({ x: 100 * t, y: 0 }));
  const end = out[out.length - 1]; assert.ok(end.ox > 25 && end.ox <= 34.5, `lead ${end.ox.toFixed(1)} px`); assert.ok(Math.abs(end.oy) < 0.5); assert.equal(end.z, 0);
  let most = 0, last = end.ox; for (const q of play(D, 1.5, (t) => ({ x: 200 - 100 * t }))) { most = Math.max(most, Math.abs(q.ox - last)); last = q.ox; } assert.ok(last < -20 && most < 5, `never whips: ${most.toFixed(1)} px a frame`);
  assert.ok(Math.abs(play(createDirector(), 2, (t) => ({ x: 100 * t, free: 0 })).pop().ox) < 0.01, 'the square\'s own framing kept');
  const [x, v] = settle(10, 0, 0, 5, 10); assert.ok(Math.abs(x) < 1e-6 && Math.abs(v) < 1e-6);
});
test('a crit\'s jolt shows on four frames and more at 40 a second, a heavier one harder, and it dies; the dial and calm quiet it', () => {
  const seen = (/** @type {string} */ k, o = {}, feel = 1) => { const D = createDirector(o); play(D, 0.1, () => ({})); D.shock(k, 0.8, 0.6, feel); const L = play(D, 1.2, () => ({})); assert.ok(Math.hypot(L[L.length - 1].ox, L[L.length - 1].oy) < 0.15, 'dead in 1.2 s'); return { n: L.filter((q) => Math.hypot(q.ox, q.oy) > 0.5).length, most: Math.max(...L.map((q) => Math.hypot(q.ox, q.oy))) }; };
  const crit = seen('crit'), heavy = seen('heavyCrit'), boss = seen('struckBoss');
  assert.ok(crit.n >= 4, `${crit.n} frames`); assert.ok(heavy.most > crit.most && boss.most > crit.most && boss.most < 12, `${crit.most.toFixed(1)} ${heavy.most.toFixed(1)} ${boss.most.toFixed(1)}`);
  assert.equal(seen('crit', {}, 0).n, 0); assert.ok(seen('heavyCrit', { calm: true }).most < heavy.most * 0.4);
  for (const k of WORLD_STOPS) assert.ok(SHOCK[k]);
});
test('a boss\'s entrance pushes in and comes back out by itself, or at once when the stick moves; never zooms out', () => {
  const D = createDirector(); D.beat('enter', 90, -40); const len = BEATS.enter.in + BEATS.enter.hold + BEATS.enter.out, L = play(D, len + 0.2, () => ({}));
  assert.ok(Math.max(...L.map((q) => q.z)) <= BEATS.enter.z + 1e-9 && L.every((q) => q.z >= 0)); assert.ok(Math.max(...L.map((q) => q.ox)) > 30); assert.equal(L[L.length - 1].z, 0); assert.ok(!D.beating);
  const E = createDirector(); E.beat('enter', 90, 0); play(E, 0.5, () => ({})); E.cancel(); play(E, BEATS.enter.out + 0.05, () => ({})); assert.ok(!E.beating, 'dropped');
  const c = createDirector({ calm: true }); c.beat('enter', 90, 0); assert.ok(!c.beating, 'none for anyone who asked for less motion');
});

function rig(o) {
  const ev = [], sim = { bus: { on: (k, fn) => ev.push(fn) }, state: { party: [] }, world: { enemies: [] }, battle: { on: true } }, M = createMotion(sim, JSON.parse(read('assets/motion/motion.json').toString()), null, o);
  const meta = { clips: { idle: { start: 0, len: 8, fps: 7 }, walk: { start: 8, len: 10, fps: 8 }, attack: { start: 18, len: 7, fps: 16 }, attack2: { start: 25, len: 7, fps: 16 }, heavy: { start: 32, len: 9, fps: 14 }, hit: { start: 42, len: 4, fps: 14 }, death: { start: 46, len: 10, fps: 12 } } };
  return { sim, M, atlas: { name: 'skeleton_minion', meta }, hero: { name: 'hero_knight', meta }, emit: (e) => ev.forEach((f) => f(e)) };
}
test('a heavy blow holds the two in it, not the world: the swing stops at its contact and catches up; off, nothing holds', () => {
  const run = (/** @type {any} */ o) => {
    const { sim, M, hero, emit } = rig(o), h = { id: 'h', cls: 'fighter', hp: 50, maxHp: 50, x: 4, y: 5, atkN: 0, hitN: 0 }; sim.state.party.push(h); let now = 1000, mo = null; const us = [];
    const fr = () => { now += 1000 / 60; mo = M.step(h, hero, { now, x: h.x, y: h.y, moving: false, facing: true, faceX: 1, faceY: 0 }, { dir: 2, frame: 32, ck: 'heavy', cu: 0 }); return mo; };
    fr(); h.atkN++; h.atkKind = 'heavy'; for (let i = 0; i < 70; i++) { if (i === 21) emit({ t: 'hit', x: 5, y: 5, ax: 4, ay: 5, amount: 9, heavy: true }); us.push(fr().st); } return us; };
  const off = run({}), on = run({ life: true }), at = (/** @type {number[]} */ a) => a[21 + Math.ceil(HOLD.heavy * 60)];
  assert.ok(at(off) - at(on) > HOLD.heavy * 0.8, `held ${(at(off) - at(on)).toFixed(3)} s`);
  assert.ok(off[20] === on[20], 'the blow itself on time');
  const k = 50; assert.ok(on[k] < 0 || off[k] - on[k] < 0.05, 'caught up');
});
test('a body falls the way it was struck; a skeleton under a heavy blow is thrown in pieces, a light one falls whole; none without the part', () => {
  const fall = (/** @type {any} */ o, /** @type {number[]} */ from, heavy = false) => {
    const { sim, M, atlas, emit } = rig(o), e = { id: 7, kind: 'minion', hp: 10, maxHp: 10, x: 5, y: 5, atkN: 0, hitN: 0 }; sim.world.enemies.push(e); let now = 1000, mo = null;
    const fr = (q = {}, a = {}) => { now += 1000 / 60; return M.step(e, atlas, { now, x: e.x, y: e.y, moving: false, facing: true, faceX: 1, faceY: 0, ...q }, { dir: 2, frame: 0, ck: 'idle', cu: 0, ...a }); };
    for (let i = 0; i < 30; i++) fr(); emit({ t: 'hit', x: 5, y: 5, ax: from[0], ay: from[1], amount: 4, heavy }); e.hitN++; e.hp = 0;
    for (let i = 0; i < 40; i++) mo = fr({ dead: true, deadT: i / 60 }, { ck: 'death', frame: 46, cu: Math.min(1, i / 40) }); return mo; };
  // struck from in front (it faces +x): on its back, facing the blow; from behind: on its face, facing away; from the side: turned to it
  const f = fall({ life: true }, [6, 5]); assert.notEqual(f.L[0].c, 'Death_B'); assert.ok(Math.abs(wrap8(f.d - octOf(1, 0))) < 0.15);
  const b = fall({ life: true }, [4, 5]); assert.equal(b.L[0].c, 'Death_B'); assert.ok(Math.abs(wrap8(b.d - octOf(1, 0))) < 0.15);
  const s = fall({ life: true }, [5.3, 4]); const w = octOf(0.3, -1); assert.ok(Math.abs(wrap8((s.L[0].c === 'Death_B' ? s.d + 4 : s.d) - w)) < 0.2, 'along the blow');
  assert.equal(f.bt, -1); assert.ok(fall({ life: true }, [6, 5], true).bt > 0.3); assert.equal(fall({}, [6, 5], true).bt, -1);
});
test('a boss come on shouts once, not while he rises, and drops it to swing; a rank foe never, nor anyone without the part', () => {
  const run = (/** @type {any} */ o, /** @type {any} */ u) => { const { sim, M, atlas } = rig(o), e = { id: 9, kind: 'quartermaster', hp: 90, maxHp: 90, x: 5, y: 5, atkN: 0, hitN: 0, spawn: 0.2, ...u }; sim.world.enemies.push(e); let now = 1000; const R = [];
    for (let i = 0; i < 180; i++) { now += 1000 / 60; e.spawn = Math.max(0, e.spawn - 1 / 60); if (u.swings && i === 40) e.atkN++; R.push(M.step(e, atlas, { now, x: 5, y: 5, moving: false, facing: true, faceX: 1, faceY: 0 }, { dir: 2, frame: 0, ck: 'idle', cu: 0 }).roar); } return R; };
  const b = run({ life: true }, { boss: 'quartermaster' }); assert.equal(b[5], 0, 'rising'); assert.ok(b[60] > 0.4 && b[60] < 0.8); assert.ok(b.slice(110).every((x) => x === 0), 'once');
  assert.ok(run({ life: true }, { boss: 'quartermaster', swings: 1 }).slice(42).every((x) => x === 0));
  assert.ok(run({ life: true }, {}).every((x) => x === 0)); assert.ok(run({}, { boss: 'quartermaster' }).every((x) => x === 0));
});
test('the switch: off by default; on by its name in the list or with the whole look, the motion prototype with it unless the page says classic', async () => {
  const { lookPart, motionArpg } = await import('../src/render3d/settings.js'), at = (/** @type {string} */ s) => { /** @type {any} */ (globalThis).location = { search: s }; return [lookPart('life'), motionArpg()]; };
  try {
    assert.deepEqual(at(''), [false, false]); assert.deepEqual(at('?look=classic'), [false, false]); assert.deepEqual(at('?look=ground,light'), [false, false]);
    assert.deepEqual(at('?look=life'), [true, true]); assert.deepEqual(at('?look=light,life'), [true, true]); assert.deepEqual(at('?look=aaa'), [true, true]);
    assert.deepEqual(at('?look=aaa&motion=classic'), [true, false]); assert.deepEqual(at('?look=classic&motion=arpg'), [false, true]);
  } finally { delete (/** @type {any} */ (globalThis)).location; }
});
