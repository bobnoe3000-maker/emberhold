// motion.test.mjs — the ARPG motion prototype (?motion=arpg, src/render/motion.js; docs/arpg-motion-proposal.md): its pure
// pieces (the facing's turn, a swing time-warped onto the sim's blow, a blow's shove that always comes back, a body's
// fling), the per-unit poses it hands world.js, and its clips (tools/actor-lab/motion.mjs → assets/motion) as current as
// the cast they're for.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { turnToward, wrap8, octOf, swingU, swingLen, hitAfter, SWING, knockAt, flingAt, fadeW, createMotion, TURN_RATE } from '../src/render/motion.js';
import { WINDUP, WINDUP_HEAVY } from '../src/sim/battle.js';

const at = (p) => new URL(`../${p}`, import.meta.url);
const read = (p) => JSON.parse(readFileSync(at(p), 'utf8'));
const glbJson = (p) => { const b = readFileSync(at(p)); const n = b.readUInt32LE(12); return JSON.parse(b.subarray(20, 20 + n).toString('utf8')); };

test('the facing turns the short way at no more than 720°/s, eased into its end, and never overshoots', () => {
  assert.equal(TURN_RATE * 45, 720);
  let d = 0, t = 0; const want = 4;                               // a reversal: 180°
  while (Math.abs(wrap8(want - d)) > 10 / 45 && t < 2) { const n = turnToward(d, want, 1 / 60); assert.ok(Math.abs(wrap8(n - d)) <= TURN_RATE / 60 + 1e-9); d = n; t += 1 / 60; }
  assert.ok(t > 0.24 && t < 0.34, `180° within 10° in ${t.toFixed(3)} s`);
  d = 7.5; for (let i = 0; i < 120; i++) d = turnToward(d, 0.5, 1 / 60);   // across the wrap: the short way, 45°
  assert.ok(Math.abs(wrap8(d - 0.5)) < 1e-3);
  d = 0; for (let i = 0; i < 200; i++) { d = turnToward(d, 2, 1 / 60); assert.ok(d <= 2 + 1e-9); }
  assert.ok(Math.abs(octOf(1, 0) - octOf(0, 1)) > 1.9, 'a quarter turn of heading is two octants');
});

test('a swing is time-warped so its contact pose lands on the sim\'s blow, on the ticks', () => {
  assert.equal(SWING.light.T, hitAfter(WINDUP)); assert.equal(SWING.heavy.T, hitAfter(WINDUP_HEAVY));
  assert.ok(Math.abs(hitAfter(0.18) - 0.15) < 1e-9 && Math.abs(hitAfter(0.38) - 0.35) < 1e-9, 'three ticks, seven ticks');
  const c = { hit: 0.55, up: 0.45, hold: 0.05, rec: 0.3 }, T = 0.15;
  assert.equal(swingU(0, T, c), c.up / 2, 'it starts half way up (the crossfade out of the stance carries it there)');
  assert.ok(Math.abs(swingU(T - 1e-6, T, c) - c.hit) < 1e-3, 'contact at the blow');
  assert.ok(Math.abs(swingU(T * 0.6, T, c) - c.up) < 1e-9, 'the top of the swing reached in the first 60 %');
  let prev = c.up / 2; for (let t = 0; t <= swingLen(T, c) + 0.01; t += 0.005) { const u = swingU(t, T, c); assert.ok(u >= prev - 1e-9, 'never back'); prev = u; }
  assert.ok(Math.abs(swingU(swingLen(T, c), T, c) - 1) < 1e-9, 'ends at the clip\'s end');
  // the strike is fast: the last 40 % of the wind-up covers the clip from the top to contact with its speed rising
  const v = (t) => (swingU(t + 0.001, T, c) - swingU(t, T, c)) / 0.001;
  assert.ok(v(T - 0.002) > v(T * 0.7), 'fastest at contact');
  assert.ok(swingU(T + 0.04, T, c) - c.hit < 0.03, 'held at contact');
});

test('a blow\'s shove eases out and comes back to nothing: the figure ends where the sim has it', () => {
  assert.equal(knockAt(0, 0.4), 0); assert.equal(knockAt(-1, 0.4), 0);
  assert.ok(Math.abs(knockAt(0.07, 0.4) - 0.4) < 1e-9, 'out in 70 ms');
  assert.equal(knockAt(0.43, 0.4), 0); assert.equal(knockAt(5, 0.4), 0);
  let prev = 0.4; for (let t = 0.07; t < 0.43; t += 0.01) { const k = knockAt(t, 0.4); assert.ok(k <= prev + 1e-9 && k >= 0); prev = k; }
  const F = flingAt(10, 0.6, 0.3); assert.ok(Math.abs(F.g - 0.6) < 1e-9 && Math.abs(F.y) < 1e-9, 'a body lands where it was thrown, on the floor');
  assert.ok(flingAt(0.15, 0.6, 0.3).y > 0, 'a heavy blow lifts it');
  assert.equal(fadeW(0, 0.1), 0); assert.equal(fadeW(0.1, 0.1), 1); assert.equal(fadeW(1, 0), 1);
});

/** a frame of motion for a unit: the animator's pick as anim.js returns it */
function rig() {
  const ev = []; const sim = { bus: { on: (k, fn) => ev.push(fn) }, state: { party: [] }, world: { enemies: [] }, battle: { on: true } };
  const table = read('assets/motion/motion.json'), M = createMotion(sim, table);
  const atlas = { name: 'skeleton_minion', meta: { clips: { idle: { start: 0, len: 8, fps: 7 }, walk: { start: 8, len: 10, fps: 8 }, attack: { start: 18, len: 7, fps: 16 }, attack2: { start: 25, len: 7, fps: 16 }, heavy: { start: 32, len: 10, fps: 13 }, hit: { start: 42, len: 4, fps: 14 }, death: { start: 46, len: 8, fps: 12 } } } };
  return { sim, M, atlas, emit: (e) => ev.forEach((f) => f(e)) };
}
test('a foe\'s poses: a light swing cycles chop, slice, stab; a blow shoves it from the striker and lets it go; a death throws it', () => {
  const { sim, M, atlas, emit } = rig();
  const e = { id: 7, kind: 'minion', hp: 10, maxHp: 10, x: 5, y: 5, atkN: 0, hitN: 0 }; sim.world.enemies.push(e);
  let now = 1000; const fr = (o = {}) => { now += 1000 / 60; const a = { dir: 2, frame: 0, ck: 'idle', cu: 0, ...o.a }; return M.step(e, atlas, { now, x: e.x, y: e.y, moving: false, facing: true, faceX: 1, faceY: 0, ...o }, a); };
  let mo = fr(); assert.equal(mo.L[0].c, '2H_Melee_Idle', 'a combat stance in a fight'); assert.equal(mo.n, 1);
  const seen = [];
  for (let k = 0; k < 3; k++) { e.atkN++; e.atkKind = k % 2 ? 'b' : 'a'; mo = fr({ a: { ck: 'attack', frame: 18 } }); seen.push(mo.L[0].c); for (let i = 0; i < 50; i++) fr(); }
  assert.deepEqual(seen, ['1H_Melee_Attack_Slice_Horizontal', '1H_Melee_Attack_Chop', '1H_Melee_Attack_Stab']);
  // struck from the west: shoved east, then back to its spot
  emit({ t: 'hit', x: 5, y: 5, ax: 4, ay: 5, amount: 3, crit: false, heavy: false }); e.hitN++;
  let most = 0; for (let i = 0; i < 40; i++) { mo = fr(); most = Math.max(most, mo.ox); assert.ok(mo.ox >= -1e-9 && Math.abs(mo.oz) < 0.03, 'along the blow'); }
  assert.ok(most > 0.05, `shoved ${most}`); assert.ok(Math.abs(mo.ox) < 0.03, 'back where the sim has it');
  emit({ t: 'hit', x: 5, y: 5, ax: 5, ay: 4, amount: 9, crit: true, heavy: true }); e.hitN++; e.hp = 0;
  for (let i = 0; i < 60; i++) mo = fr({ dead: true, deadT: i / 60, a: { ck: 'death', frame: 46, cu: Math.min(1, i / 60) } });
  assert.ok(mo.oz > 0.2 && Math.abs(mo.ox) < 0.05, `thrown along the killing blow (${mo.ox.toFixed(2)}, ${mo.oz.toFixed(2)})`);
  assert.ok(['Death_C_Skeletons', 'Death_B'].includes(mo.L[0].c));
});
test('a pose the renderer chose itself (a frame outside the animator\'s clip) is left to the old path', () => {
  const { M, atlas } = rig();
  assert.equal(M.step({ id: 1, hp: 1, kind: 'x' }, atlas, { now: 0, x: 0, y: 0 }, { dir: 2, frame: 50, ck: 'idle', cu: 0 }), null);
  assert.equal(M.step({ id: 1 }, { name: 'nobody', meta: atlas.meta }, { now: 0, x: 0, y: 0 }, { dir: 2, frame: 0, ck: 'idle', cu: 0 }), null);
});

test('assets/motion is current: every actor of the cast, each added clip in its model\'s file and not in the shipped one', () => {
  const cast = read('assets/models/cast.json'), m = read('assets/motion/motion.json');
  assert.deepEqual(Object.keys(m.actors).sort(), Object.keys(cast.actors).sort());
  const files = new Map();
  for (const [name, a] of Object.entries(m.actors)) {
    const c = cast.actors[name];
    for (const [k, v] of Object.entries(a.k)) assert.equal(v[0], c.clips[k].clip, `${name}: ${k}`);
    if (!a.m) { assert.ok(c.v.creature, `${name}: no model only for a creature`); continue; }
    assert.equal(a.m, c.v.model);
    if (!files.has(a.m)) files.set(a.m, { added: new Set(glbJson(`assets/motion/${a.m}.glb`).animations.map((x) => x.name)), shipped: new Set(glbJson(`assets/models/${a.m}.glb`).animations.map((x) => x.name)) });
    const F = files.get(a.m);
    for (const x of Object.values(a.x || {})) assert.ok(F.added.has(x) || F.shipped.has(x), `${name}: ${x} is on ${a.m}`);
    for (const k of Object.values(a.k)) if (/Attack|Shoot|Spellcast/.test(k[0])) assert.ok(m.clips[a.m][k[0]].hit > 0, `${name}: ${k[0]} timed`);
  }
  for (const [model, F] of files) for (const x of F.added) assert.ok(!F.shipped.has(x), `${model}: ${x} only once`);
  for (const [model, F] of files) { const j = glbJson(`assets/motion/${model}.glb`); assert.ok(!j.meshes && !j.skins && !j.images, `${model}: bones and clips alone`); assert.ok(F.added.size > 0); }
});
