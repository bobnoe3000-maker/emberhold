// Spawn points on the overland (GDD §10.3 v1.63, src/sim/camps.js): the Spit's band idles at its fire until the party is
// in reach, then fights as one wave in its arena; cleared, it's empty for its respawn and comes back; walked away from,
// it's back whole; one fill in four has an elite; a nest's one or two come out when you're near; when each is full again
// is saved (v37); Col's and Jory's errands count a clear; the compass lists them; the quests match their JSON and Ink.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createSim } from '../src/sim/core.js';
import { CAMPS, CAMP_BY, bandOf, campsFrom } from '../src/sim/camps.js';
import { QUESTS, QS } from '../src/sim/quests.js';
import { isWalkable } from '../src/sim/world.js';
import { hypot } from '../src/sim/detmath.js';

const SEED = 20260807;
const land = () => { const sim = createSim(SEED, undefined, { scene: 'overland', region: 'vale' }); sim.tick(); return sim; };
const stand = (sim, x, y) => { const p = sim.state.player; p.x = p.px = x; p.y = p.py = y; sim.state.party.forEach((m, i) => { if (i) { m.x = m.px = x + (i === 1 ? -0.9 : 0.9); m.y = m.py = y + 0.9; } }); };
const living = (sim) => (sim.world.enemies || []).filter((e) => !e.idle && !e.dead && e.hp > 0);
const SPIT = CAMP_BY.vale_spit, DITCH = CAMP_BY.vale_ditch;
/** the fight's foes knocked to 1 HP, then ticks until the camp is cleared (or the limit) */

test('the spawn points stand on open ground, their posts and holes walkable, each arena clear of the others', () => {
  for (const region of [...new Set(CAMPS.map((q) => q.region))]) {
  const sim = createSim(SEED, undefined, { scene: 'overland', region }); sim.tick(); const w = sim.world;
  for (const c of CAMPS.filter((q) => q.region === region)) {
    const own = new Set((c.dress || []).map(([, dx, dy]) => `${Math.floor(c.x + dx)},${Math.floor(c.y + dy)}`));
    assert.ok(isWalkable(w, c.x, c.y) || own.has(`${Math.floor(c.x)},${Math.floor(c.y)}`), `${c.id}: its middle is open ground or its own dressing`);
    for (const [kind, dx, dy] of c.dress || []) assert.equal(w.props.get(`${Math.floor(c.x + dx)},${Math.floor(c.y + dy)}`), kind, `${c.id}: its ${kind} stands`);
    const foot = [...(c.posts || []), ...(c.hole ? [c.hole] : [])];
    for (const [dx, dy] of foot) {
      assert.ok(isWalkable(w, c.x + dx, c.y + dy), `${c.id}: a post or hole at ${dx},${dy} is open`);
      assert.ok(!own.has(`${Math.floor(c.x + dx)},${Math.floor(c.y + dy)}`), `${c.id}: nothing of its dressing on a post or hole`);
    }
    assert.ok(c.reach < c.arena, `${c.id}: its reach inside its arena`);
    for (const o of CAMPS) if (o !== c && o.region === c.region) assert.ok(hypot(o.x - c.x, o.y - c.y) > o.arena + c.arena, `${c.id} and ${o.id} apart`);
    for (const e of w.exits) assert.ok(hypot((e.x0 + e.x1) / 2 - c.x, (e.y0 + e.y1) / 2 - c.y) > c.reach, `${c.id}: no way in or out within its reach`);
    for (const a of Object.values(w.arrivals)) assert.ok(hypot(a.x - c.x, a.y - c.y) > c.reach, `${c.id}: nobody arrives into its reach`);
  }
  }
});

test("a higher band's spawn point is off every road by more than its reach: a walk to a lower band's dungeon never meets it", () => {
  for (const region of ['vale', 'fens', 'reach', 'tidemark', 'greenwood']) {
    const w = createSim(SEED, undefined, { scene: 'overland', region }).world, low = Math.min(...CAMPS.filter((c) => c.region === region).map((c) => c.level));
    const dseg = (px, py, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy, t = L ? Math.max(0, Math.min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / L)) : 0; return Math.hypot(px - a[0] - t * dx, py - a[1] - t * dy); };
    for (const c of CAMPS.filter((q) => q.region === region && q.level > low + 2 && !q.ring && q.kind !== 'stand')) {   // (a region boss's ground: its own track's end, ring.js; a stand holds the road: Brine Cross)
      let d = 1e9; for (const r of w.roads) for (let i = 1; i < r.pts.length; i++) d = Math.min(d, dseg(c.x, c.y, r.pts[i - 1], r.pts[i]) - r.w / 2);
      assert.ok(d > c.reach, `${c.id} (level ${c.level}): ${d.toFixed(1)} tiles from a road, its reach ${c.reach}`);
    }
  }
});

test("every land has three or four, each at one of its dungeons' bands (GDD §10.3 v1.68)", async () => {
  const { SITES } = await import('../src/sim/sites.js');
  for (const region of ['vale', 'fens', 'reach', 'tidemark', 'greenwood']) {
    const mine = CAMPS.filter((c) => c.region === region && c.kind !== 'stand'); assert.ok(mine.length >= 3 && mine.length <= 4, `${region}: ${mine.length}`);   // (a stand isn't a spawn point: camps.js)
    const bases = Object.values(SITES).filter((s) => s.region === region && s.band === true).map((s) => s.base).sort((a, b) => a - b);
    const bandOf = (lv) => bases.findLastIndex((b) => lv >= b);   // (a band runs from its dungeon's base to the next's)
    for (const c of mine) assert.ok(bandOf(c.level) >= 0, `${c.id} (level ${c.level}) in one of ${region}'s bands from ${bases.join(', ')}`);
    assert.equal(new Set(mine.map((c) => bandOf(c.level))).size, bases.length, `${region}: one at each band (${bases.join(', ')})`);
  }
});

test('the Spit: three goblins idle at the fire, a fight of level 2 in reach, cleared and quiet, back after its respawn', () => {
  const sim = land(), ev = [];
  for (const k of ['battle', 'campCleared', 'wave']) sim.bus.on(k, (d) => ev.push({ k, ...d }));
  stand(sim, SPIT.x - SPIT.arena - 4, SPIT.y); sim.tick();
  const idle = sim.world.enemies.filter((e) => e.idle === 'vale_spit');
  assert.equal(idle.length, 3, 'three round the fire'); assert.ok(idle.every((e) => e.kind === 'gob'), 'goblins');
  assert.equal(sim.battle, null, 'no fight before it sees you');
  stand(sim, SPIT.x - SPIT.reach + 0.5, SPIT.y); sim.tick();
  assert.ok(sim.battle && sim.battle.camp === SPIT, 'in reach: the fight is on');
  assert.equal(living(sim).length, 3); assert.ok(living(sim).every((e) => e.lvl === 2), 'level 2');
  assert.equal(sim.world.enemies.filter((e) => e.idle).length, 0, 'the idle band gave way to the fighting one');
  for (let i = 0; i < 20 * 60 && !ev.some((e) => e.k === 'campCleared'); i++) { for (const e of living(sim)) e.hp = Math.min(e.hp, 1); for (const m of sim.state.party) m.hp = 9999; sim.tick(); }
  const c = ev.find((e) => e.k === 'campCleared'); assert.ok(c, 'cleared'); assert.equal(c.id, 'vale_spit'); assert.equal(c.n, 1);
  assert.equal(ev.filter((e) => e.k === 'wave' && !e.cleared).length, 1, 'one wave, no more');
  assert.ok(Math.abs(sim.state.camps.vale_spit.at - (sim.state.t + SPIT.respawn)) < 2, 'empty for its respawn');
  stand(sim, SPIT.x - SPIT.arena - 4, SPIT.y); sim.tick();
  assert.equal(sim.battle, null, 'walked out: over'); assert.equal(sim.world.enemies.filter((e) => e.idle === 'vale_spit' || !e.idle).length, 0, 'nobody at the fire');
  stand(sim, SPIT.x + 1, SPIT.y + 3); sim.tick(); assert.equal(sim.battle, null, 'nothing to fight while it is empty');
  stand(sim, SPIT.x - SPIT.arena - 4, SPIT.y); sim.state.t = sim.state.camps.vale_spit.at + 1; sim.tick();
  assert.equal(sim.world.enemies.filter((e) => e.idle === 'vale_spit').length, 3, 'back after its respawn');
});

test("stay in the arena and the next band comes on after the respawn, twice a dungeon room's lull; reach and arena wider", async () => {
  const { RESPAWN } = await import('../src/sim/camps.js');
  assert.equal(RESPAWN, 8, "twice the dungeon's 4 s lull (the owner: half as fast as in the dungeons)");
  assert.equal(SPIT.reach, 29, 'the Spit sees you from 29 tiles (the owner: triple the agro radius, 12 → 36; then a fifth less, v1.69)'); assert.equal(DITCH.reach, 14, 'the burrow from 14 (18, a fifth less)');
  for (const c of CAMPS) if (c.id !== 'vale_spit' && c.id !== 'vale_ditch' && !c.stand && c.region !== 'dream') assert.equal(c.reach, 21, `${c.id}: 21 (26, a fifth less)`);   // (the Lampdream's, a PROTOTYPE: a village's lawn, reach 6, its own rules in test/dream.test.mjs)
  assert.ok(hypot(SPIT.x - 52, SPIT.y - 150) > 180 && SPIT.x > 240, "the Spit at the Vale's far east");
  const sim = land(), ev = [];
  for (const k of ['campCleared', 'wave']) sim.bus.on(k, (d) => ev.push({ k, t: sim.state.t, ...d }));
  stand(sim, SPIT.x - SPIT.reach + 0.5, SPIT.y); sim.tick();
  for (let i = 0; i < 20 * 120 && ev.filter((e) => e.k === 'campCleared').length < 2; i++) { for (const e of living(sim)) e.hp = Math.min(e.hp, 1); for (const m of sim.state.party) m.hp = 9999; sim.tick(); }
  const cl = ev.filter((e) => e.k === 'campCleared'), waves = ev.filter((e) => e.k === 'wave' && !e.cleared);
  assert.equal(cl.length, 2, 'cleared twice without leaving'); assert.equal(waves.length, 2, 'a second band came on');
  const gap = waves[1].t - cl[0].t; assert.ok(gap >= RESPAWN - 0.1 && gap <= RESPAWN + 0.2, `the next band ${gap.toFixed(2)} s after the last fell`);
  assert.equal(cl[1].n, 2, 'counted');
});

test('walked away from mid-fight, the band is back whole at its posts', () => {
  const sim = land();
  stand(sim, SPIT.x - SPIT.reach + 0.5, SPIT.y); sim.tick();
  living(sim)[0].hp = 1; sim.tick();
  stand(sim, SPIT.x - SPIT.arena - 4, SPIT.y); sim.tick(); sim.tick();
  assert.equal(sim.battle, null); assert.equal(sim.state.camps.vale_spit, undefined, 'not cleared');
  const idle = sim.world.enemies.filter((e) => e.idle === 'vale_spit'); assert.equal(idle.length, 3, 'all three back');
});

test('one fill in four has an elite; a nest sends one or two; both drawn from the seed and the clears', () => {
  let elites = 0; const counts = new Set();
  for (let n = 0; n < 400; n++) { if (bandOf(SEED, SPIT, n).elite) elites++; counts.add(bandOf(SEED, DITCH, n).kinds.length); }
  assert.ok(elites > 70 && elites < 130, `about a quarter: ${elites} of 400`);
  assert.deepEqual([...counts].sort(), [1, 2], 'the burrow: one or two');
  assert.deepEqual(bandOf(SEED, SPIT, 7), bandOf(SEED, SPIT, 7), 'the same fill, the same band');
  const n = [...Array(40).keys()].find((k) => bandOf(SEED, SPIT, k).elite), sim = land();
  sim.state.camps = { vale_spit: { at: 0, n } };
  stand(sim, SPIT.x - SPIT.reach + 0.5, SPIT.y); sim.tick();
  const el = living(sim).filter((e) => e.elite); assert.equal(el.length, 1, 'the elite in its fill'); assert.ok(el[0].maxHp > living(sim).find((e) => !e.elite).maxHp * 2, '×2.5 HP');
});

test('the ditch burrow: its rats out at the hole while it is full (seen from afar, as the Spit is), on you in reach, level 1', () => {
  const sim = land();
  stand(sim, DITCH.x, DITCH.y - DITCH.arena - 3); sim.tick();
  const idle = sim.world.enemies.filter((e) => e.idle === 'vale_ditch');
  assert.ok(idle.length >= 1 && idle.length <= 2, "one or two rats waiting out at the hole: it's plain where it is");
  assert.ok(idle.every((e) => Math.abs(e.x - DITCH.x) < 2.5 && Math.abs(e.y - DITCH.y) < 3), 'by the hole');
  stand(sim, DITCH.x, DITCH.y - DITCH.reach + 0.5); sim.tick();
  const f = living(sim); assert.equal(f.length, idle.length, 'the ones waiting are the ones that fight'); assert.ok(f.every((e) => ['rat', 'gutter'].includes(e.kind) && e.lvl === 1));
  assert.ok(f.every((e) => !(e.spawn > 0)), 'already out: no rising');
});

test('when each is full again is saved (v37), and a bad entry is dropped', () => {
  const sim = land(); sim.state.camps = { vale_spit: { at: 1234.5, n: 3 } };
  const snap = JSON.parse(JSON.stringify(sim.snapshot())); assert.deepEqual(snap.camps, { vale_spit: { at: 1234.5, n: 3 } });
  const b = land(); b.restore(snap); assert.deepEqual(b.state.camps, { vale_spit: { at: 1234.5, n: 3 } });
  assert.deepEqual(campsFrom({ nowhere: { at: 1, n: 1 }, vale_ditch: { at: 'x', n: 1 }, vale_spit: { at: 5, n: -1 } }), {});
  const old = land(); const s2 = JSON.parse(JSON.stringify(old.snapshot())); delete s2.camps; old.restore(s2); assert.deepEqual(old.state.camps, {}, 'absent: every spawn point full');
});

test("Col's errand counts a clear of the Spit; Jory's the burrow; the compass leads there", () => {
  const sim = land(), ev = []; sim.bus.on('questChanged', (d) => ev.push(d));
  sim.state.party[0].level = 3;
  for (const id of ['vale_bramble', 'vale_the_ditch']) sim.state.quests[id] = { st: QS.ACTIVE, step: 0, n: [0] };
  sim.state.tracked = 'vale_bramble';
  const rows = sim.destinations ? sim.destinations() : null;
  if (rows) { const r = rows.find((q) => q.id === 'quest'); assert.ok(r && r.tx !== undefined, 'the compass has a way'); assert.ok(rows.some((q) => q.id === 'camp:vale_spit'), 'the Spit on the compass'); }
  stand(sim, SPIT.x - SPIT.reach + 0.5, SPIT.y); sim.tick();
  for (let i = 0; i < 20 * 60 && sim.state.quests.vale_bramble.st !== QS.READY; i++) { for (const e of living(sim)) e.hp = Math.min(e.hp, 1); for (const m of sim.state.party) m.hp = 9999; sim.tick(); }
  assert.equal(sim.state.quests.vale_bramble.st, QS.READY, 'the Spit cleared: back to Col');
  assert.equal(sim.state.quests.vale_the_ditch.st, QS.ACTIVE, 'the burrow is its own');
});

test('the errands match their JSON and their Ink knots', () => {
  for (const id of ['vale_bramble', 'vale_the_ditch']) {
    const j = JSON.parse(readFileSync(new URL(`../content/quests/${id}.json`, import.meta.url), 'utf8')), q = QUESTS[id];
    assert.equal(j.giver, q.giver); assert.deepEqual(j.level, q.level); assert.deepEqual(j.rewards, q.rewards);
    assert.deepEqual(j.steps.map((s) => s.objectives.map(({ label: _l, ...o }) => o)), q.steps.map((s) => s.objectives));
    for (const o of q.steps[0].objectives) assert.ok(CAMP_BY[o.camp], `${id}: ${o.camp} is a spawn point`);
    const ink = readFileSync(new URL(`../content/dialogue/${j.dialogue.file}.ink`, import.meta.url), 'utf8');
    for (const k of [j.dialogue.offer, j.dialogue.turnin]) assert.ok(ink.includes(`== ${k} ==`), `${id}: knot ${k}`);
    assert.ok(ink.includes(`# quest: accept ${id}`) && ink.includes(`# quest: turnin ${id}`));
  }
});

// the owner, 2026-11-11: "Step out does nothing in the overland when in combat with NPCs in the ring". The button
// (ui/stepout.js) walks to the compass's 'step-out' row, which only a dungeon room had; a spawn point's fight now
// has one too, a tile past the edge of its arena, and walking there ends the fight.
test('Step out in a spawn point\'s fight: the compass has the way out of the arena, and the walk there ends the fight', () => {
  for (const camp of [SPIT, DITCH, CAMP_BY.vale_picket]) {
    const sim = land(); stand(sim, camp.x - camp.reach + 0.5, camp.y); sim.tick();
    assert.ok(sim.battle && sim.battle.camp === camp, `${camp.id}: the fight is on`);
    const row = sim.destinations().find((r) => r.id === 'step-out');
    assert.ok(row, `${camp.id}: a Step out row`);
    assert.ok(hypot(row.tx + 0.5 - camp.x, row.ty + 0.5 - camp.y) > camp.arena, `${camp.id}: it leads past the arena's edge`);
    sim.commands.push({ type: 'goto', tx: row.tx, ty: row.ty, near: row.near, then: null, label: 'Step out' });
    let t = 0; for (; t < 20 * 30 && sim.battle; t++) { for (const m of sim.state.party) m.hp = 9999; sim.tick(); }
    assert.equal(sim.battle, null, `${camp.id}: walked out, the fight is over (${t} ticks)`);
  }
});

test("Glacial Tomb never freezes ice that hasn't broken: a lone mage, the rest Downed, can't hold the last foe frozen for good", async () => {
  // (the owner, 2026-11-26: the hero Downed, one companion left and the fight never ending. Before, a lone mage froze the
  // last foe again before its ice broke, every time, and never loosed a bolt: even the Spit's level-2 goblin stood
  // frozen in front of a level-60 mage for good. 42 of 103 spawn-point fights left to a lone mage never ended)
  const { makeHero, makeMember, statsFor } = await import('../src/sim/party.js');
  const { autoAllocate } = await import('../src/sim/attributes.js'), { starterKit } = await import('../src/sim/items.js');
  const c = SPIT, sim = createSim(1000, undefined, { scene: 'overland', region: c.region }); sim.tick();
  const ms = ['fighter', 'shaman', 'mage'].map((cls, i) => (i ? makeMember(`c${i}`, `Mate${i}`, cls, 60) : makeHero({ cls, name: 'Hero' })));
  ms.forEach((m, i) => { m.level = i ? 60 : c.level; m.attrs = null; autoAllocate(m); m.gear = starterKit(m); m.hp = statsFor(m).maxHp; m.mp = undefined; });
  sim.state.party.splice(0, sim.state.party.length, ...ms); sim.state.created = true;
  const a = (2 * Math.PI) / 8; stand(sim, c.x + Math.cos(a) * (c.reach - 0.5), c.y + Math.sin(a) * (c.reach - 0.5));
  let over = false, refroze = 0, downed = false; sim.bus.on('defeat', () => (over = true)); sim.bus.on('campCleared', () => (over = true));
  sim.bus.on('skill', (d) => { if (d.id === 'glacial_tomb' && d.at === 'cast') for (const e of living(sim)) if (e.frozen > 0 && hypot(e.x - d.tx, e.y - d.ty) < 3) refroze++; });
  for (let t = 0; t < 20 * 240 && !over; t++) {
    sim.tick();
    if (sim.battle && !downed) { for (const q of ms.slice(0, 2)) { q.hp = 0; q.down = true; } downed = true; }
  }
  assert.equal(refroze, 0, 'no tomb cast on a foe still frozen');
  assert.ok(over, 'the fight ends, won or lost, inside four minutes');
});
