// motion.test.mjs — the ARPG motion prototype (?motion=arpg, src/render/motion.js; docs/arpg-motion-proposal.md): its pure
// pieces (the facing's turn, a swing time-warped onto the sim's blow, a blow's shove that always comes back, a body's
// fling), the per-unit poses it hands world.js, and its clips (tools/actor-lab/motion.mjs → assets/motion) as current as
// the cast they're for.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { turnToward, wrap8, octOf, swingU, swingLen, hitAfter, SWING, knockAt, flingAt, fadeW, createMotion, TURN_RATE, fwdOf, dodgeOf } from '../src/render/motion.js';
import { inTell } from '../src/sim/hazards.js';
import { createAnimator } from '../src/render/anim.js';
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
  let mo = fr(); assert.equal(mo.L[0].c, '2H_Melee_Idle', 'a combat stance in a fight'); assert.deepEqual([mo.n, mo.L[1].c, mo.L[1].m], [2, 'Idle', 1], 'its own arms over it');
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
    for (const x of Object.values(a.x || {})) if (typeof x === 'string') assert.ok(F.added.has(x) || F.shipped.has(x), `${name}: ${x} is on ${a.m}`);
    if (a.x && a.x.dodge) for (const d of ['Dodge_Forward', 'Dodge_Backward', 'Dodge_Left', 'Dodge_Right']) assert.ok(F.added.has(d) || F.shipped.has(d), `${name}: ${d} is on ${a.m}`);
    for (const k of Object.values(a.k)) if (/Attack|Shoot|Spellcast/.test(k[0])) assert.ok(m.clips[a.m][k[0]].hit > 0, `${name}: ${k[0]} timed`);
  }
  for (const [model, F] of files) for (const x of F.added) assert.ok(!F.shipped.has(x), `${model}: ${x} only once`);
  for (const [model, F] of files) { const j = glbJson(`assets/motion/${model}.glb`); assert.ok(!j.meshes && !j.skins && !j.images, `${model}: bones and clips alone`); assert.ok(F.added.size > 0); }
});

test('phase 2: a facing as a vector and back; a dodge picked by the step against the facing', () => {
  for (const d of [0, 1, 2.5, 4, 6.7]) { const v = fwdOf(d); assert.ok(Math.abs(wrap8(octOf(v.x, v.y) - d)) < 1e-9, `${d}`); }
  assert.equal(dodgeOf(2, 2), 'Dodge_Forward'); assert.equal(dodgeOf(6, 2), 'Dodge_Backward');
  assert.equal(dodgeOf(4, 2), 'Dodge_Right'); assert.equal(dodgeOf(0, 2), 'Dodge_Left');
});
test('phase 2 and 5: a golem barely flinches; a rat is thrown further; a member steps out of a tell with a dodge; a townsperson looks', () => {
  const { sim, M, emit } = rig(), table = read('assets/motion/motion.json');
  const meta = { clips: { idle: { start: 0, len: 8, fps: 7 }, walk: { start: 8, len: 10, fps: 8 }, attack: { start: 18, len: 7, fps: 16 }, hit: { start: 42, len: 4, fps: 14 }, death: { start: 46, len: 8, fps: 12 } } };
  const shove = (name) => { const e = { id: 9, kind: 'x', hp: 10, maxHp: 10, x: 5, y: 5, atkN: 0, hitN: 0 }; sim.world.enemies.push(e); let now = 1000, most = 0;
    const fr = () => { now += 1000 / 60; return M.step(e, { name, meta }, { now, x: e.x, y: e.y, moving: false, facing: true, faceX: 1, faceY: 0 }, { dir: 2, frame: 0, ck: 'idle', cu: 0 }); };
    fr(); emit({ t: 'hit', x: 5, y: 5, ax: 4, ay: 5, amount: 3 }); e.hitN++; for (let i = 0; i < 30; i++) most = Math.max(most, fr().ox); return most; };
  const golem = shove('creature_golem'), rat = shove('vermin_rat'), man = shove('skeleton_minion');
  assert.ok(table.actors.creature_golem.t.flinch < 0.5 && golem < man * 0.2, `the golem ${golem.toFixed(3)} against a skeleton's ${man.toFixed(3)}`);
  assert.ok(rat > man, `a rat ${rat.toFixed(3)} further than a skeleton ${man.toFixed(3)}`);
  // a member in a tell, stepping out east, the tell to its west: it faces the tell and rolls backward
  const M2 = createMotion({ ...sim, battle: { tells: [{ x: 4, y: 5, r: 3, done: false }] } }, table, inTell), m = { id: 'h', cls: 'fighter', hp: 50, x: 5, y: 5, atkN: 0, hitN: 0 };
  sim.state.party = [m]; let now = 1000, mo = null;
  const knight = { name: 'hero_knight', meta };
  for (let i = 0; i < 12; i++) { now += 1000 / 60; m.x += 0.12; mo = M2.step(m, knight, { now, x: m.x, y: m.y, moving: true, stride: 4.5 }, { dir: 2, frame: 8, ck: 'walk', cu: 0 }); }
  assert.ok(mo.L[0].c.startsWith('Dodge_'), `a dodge: ${mo.L[0].c}`);
  assert.equal(mo.L[0].c, 'Dodge_Backward');
  // one running deeper in (a tell laid under it as it goes) doesn't roll
  const m2 = { id: 'g', cls: 'fighter', hp: 50, x: 6.5, y: 5, atkN: 0, hitN: 0 }; sim.state.party = [m2];
  for (let i = 0; i < 12; i++) { now += 1000 / 60; m2.x -= 0.05; mo = M2.step(m2, knight, { now, x: m2.x, y: m2.y, moving: true, stride: 4.5 }, { dir: 6, frame: 8, ck: 'walk', cu: 0 }); assert.ok(!mo.L[0].c.startsWith('Dodge_'), `no dodge running in: ${mo.L[0].c}`); }
  // a townsperson with the hero 3 tiles off: its look comes up; 8 off: none
  sim.state.player = { x: 10, y: 10 }; const n = { seed: 0.3 }; let lo = null;
  for (let i = 0; i < 40; i++) lo = M.step(n, { name: 'npc_maudry', meta }, { now: 2000 + i * 16, x: 13, y: 10, moving: false, facing: true, faceX: -1, faceY: 0 }, { dir: 2, frame: 0, ck: 'idle', cu: 0 });
  assert.ok(lo.hk > 0.9 && lo.hx < 0, `looks (${lo.hk.toFixed(2)})`);
  sim.state.player = { x: 30, y: 30 }; for (let i = 0; i < 60; i++) lo = M.step(n, { name: 'npc_maudry', meta }, { now: 3000 + i * 16, x: 13, y: 10, moving: false, facing: true, faceX: -1, faceY: 0 }, { dir: 2, frame: 0, ck: 'idle', cu: 0 });
  assert.equal(lo.hk, 0);
  // still nobody near: a glance aside now and then, to either side, never the hero's full turn
  let most = 0; const sides = new Set();
  for (let i = 0; i < 500; i++) { lo = M.step(n, { name: 'npc_maudry', meta }, { now: 4000 + i * 32, x: 13, y: 10, moving: false, facing: true, faceX: -1, faceY: 0 }, { dir: 2, frame: 0, ck: 'idle', cu: 0 }); if (lo.hk > 0.3) { most = Math.max(most, lo.hk); sides.add(Math.sign(lo.hz)); } }
  assert.ok(most > 0.5 && most <= 0.8 && sides.size === 2, `glances ${most.toFixed(2)} to ${sides.size} sides`);
});

test('the animator plays a swing: a new atkN starts its clip, light, heavy and b (fixed 2026-12-20: a comment had swallowed it since v1.147)', () => {
  const pick = createAnimator(), clips = { idle: { start: 0, len: 8, fps: 7 }, attack: { start: 8, len: 7, fps: 16, impact: 3 }, attack2: { start: 15, len: 7, fps: 16, impact: 3 }, heavy: { start: 22, len: 10, fps: 13, impact: 5 } };
  const atlas = { meta: { clips } }, u = { atkN: 0, atkKind: 'a' };
  pick(u, atlas, { now: 0, x: 0, y: 0, moving: false });
  for (const [kind, key] of [['a', 'attack'], ['b', 'attack2'], ['heavy', 'heavy']]) {
    u.atkN++; u.atkKind = kind; const t0 = u.atkN * 2000;
    const a = pick(u, atlas, { now: t0, x: 0, y: 0, moving: false }), b = pick(u, atlas, { now: t0 + 100, x: 0, y: 0, moving: false });
    assert.ok(a.atk && a.atk.key === key && b.ck === key, `${kind}: its clip plays (${b.ck})`);
    assert.ok(b.frame >= clips[key].start && b.frame < clips[key].start + clips[key].len);
  }
});

test('the Action-RPG rules\' events, drawn: a cut swing blends out at once; a stagger holds the flinch; a woken pack looks at the company', () => {
  const { sim, M, atlas, emit } = rig();
  const h = { id: 'you', cls: 'fighter', hp: 50, x: 5, y: 5, atkN: 0, hitN: 0 }; sim.state.party = [h];
  const knight = { name: 'hero_knight', meta: atlas.meta };
  let now = 1000; const fr = (u, at, a = { dir: 2, frame: 0, ck: 'idle', cu: 0 }) => { now += 1000 / 60; return M.step(u, at, { now, x: u.x, y: u.y, moving: false, facing: true, faceX: 1, faceY: 0 }, a); };
  fr(h, knight); h.atkN++; h.atkKind = 'heavy'; let mo = null; for (let i = 0; i < 5; i++) mo = fr(h, knight);
  assert.ok(/Attack/.test(mo.L[0].c), `swinging: ${mo.L[0].c}`); const c0 = mo.cut;
  emit({ t: 'cut', id: 'you', x: 5, y: 5 }); mo = fr(h, knight);
  assert.ok(!/Attack/.test(mo.L[0].c) && mo.cut === c0 + 1 && mo.fade <= 0.1, `cut: ${mo.L[0].c}, fade ${mo.fade}`);
  // a stagger of 1.2 s: the flinch still on (held) a second in, where a plain heavy flinch is over at 0.55 s
  const e = { id: 4, kind: 'minion', hp: 10, maxHp: 10, x: 7, y: 5, atkN: 0, hitN: 0 }; sim.world.enemies.push(e);
  fr(e, atlas); emit({ t: 'hit', x: 7, y: 5, ax: 5, ay: 5, amount: 3, heavy: true }); e.hitN++; emit({ t: 'stagger', id: 4, x: 7, y: 5, secs: 1.2 });
  let held = 0; for (let i = 0; i < 66; i++) { mo = fr(e, atlas); if (i > 50 && mo.L.slice(0, mo.n).some((l) => /Hit/.test(l.c) && l.w > 0.5)) held++; }
  assert.ok(held > 10, `held ${held} frames past 0.85 s`);
  // a woken pack: its head turned to the hero, then let go
  emit({ t: 'alert', id: 4, x: 7, y: 5, pack: [4] }); let most = 0;
  for (let i = 0; i < 40; i++) { mo = fr(e, atlas); if (mo.hk > most) { most = mo.hk; assert.ok(mo.hx < 0); } }
  assert.ok(most > 0.9, `looks ${most.toFixed(2)}`);
  for (let i = 0; i < 60; i++) mo = fr(e, atlas); assert.equal(mo.hk, 0);
});
