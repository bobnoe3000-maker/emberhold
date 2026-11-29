// The Tally-House (docs/greenwood-plan.md §4c, G4): the Greenwood's second band, 51–55, two authored floors on the quota
// kit (the counting-house; the Abacus Floor, its rails of beads and the great frame), its door at the portico on the Tithe
// Road. The tally and abacus families; the Tally's beads, told, then a tallyman out of the frame's foot for each, four of
// his up at most; Thane Ivo at the Antler Stones; the moot's stand; The Moot of Antlers and The Tally; the curve's step
// past 50.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSim, TICK_DT } from '../src/sim/core.js';
import { SITES, levelBand, bossAt } from '../src/sim/sites.js';
import { PLANS, checkPlan } from '../src/sim/plans.js';
import { ENEMIES, FAMILIES, BOSSES, BOSS_TUNE, BEAD_S, BEAD_WARN, BEAD_MAX, premiumOf } from '../src/sim/battle.js';
import { statsFor, liftOf, makeHero, makeMember } from '../src/sim/party.js';
import { NPCS } from '../src/sim/npcs.js';
import { QUESTS, QS } from '../src/sim/quests.js';
import { CAMP_BY, campUp } from '../src/sim/camps.js';
import { PAR } from '../src/sim/stars.js';
import { HEIRLOOMS, starterKit, makeItem, STARTER } from '../src/sim/items.js';
import { createWorld, isWalkable, DRESS } from '../src/sim/world.js';
import { dressingFaults } from '../src/sim/keepclear.js';
import { lineRuns } from '../src/sim/dresslines.js';
import { autoAllocate } from '../src/sim/attributes.js';
import { PREMIUM_WOOD_FROM, PREMIUM_WOOD } from '../src/sim/premium.js';
import { GREENWOOD } from '../src/sim/outdoor.js';

const SEEDS = [1, 2, 3, 20260807, 617082301];
const down = (sim) => { const s = sim.world.stairsAt, p = sim.state.player; p.x = p.px = s.x + 0.5; p.y = p.py = s.y + 1.5; sim.commands.push({ type: 'harvest', tx: s.x, ty: s.y }); sim.tick(); };
/** the great frame's hall, a hero at its level who'll stand through it, in its middle */
function frameHall(lv = 55, seed = 20260807) {
  const sim = createSim(seed, undefined, { scene: 'dungeon', site: 'tally_house' });
  const H = sim.state.party[0]; H.level = lv; H.attrs = null; autoAllocate(H); H.gear = starterKit(H); H.hp = statsFor(H).maxHp;
  sim.tick(); down(sim);
  const L = sim.world.level, r = L.descentRoom, p = sim.state.player;
  let best = null, bd = 1e9;
  for (const [k, c] of L.cells) { if (c.kind !== 'floor' || c.room !== r.id) continue; const [x, y] = k.split(',').map(Number), d = Math.hypot(x - r.cx, y - r.cy); if (d < bd && isWalkable(sim.world, x + 0.5, y + 0.5)) { bd = d; best = [x, y]; } }
  p.x = p.px = best[0] + 0.5; p.y = p.py = best[1] + 0.5;
  return { sim, H, max: statsFor(H).maxHp };
}
const kindsIn = (w, part) => {
  const r = w.level.rooms.find((q) => q.part === part), out = {};
  for (const [k, kind] of w.props) { const c = w.level.cells.get(k); if (c && c.room === r.id && kind !== 'block') out[kind] = (out[kind] || 0) + 1; }
  return out;
};

test('the Tally-House: a band of five on the Greenwood, its plan to the rules, the counting-house then the Abacus Floor, the Tally on the great frame', () => {
  const S = SITES.tally_house, P = PLANS.tally_house;
  assert.equal(S.region, 'greenwood'); assert.equal(levelBand('tally_house'), '51–55'); assert.ok(S.band && S.plan && !S.parked);
  assert.deepEqual(S.families, ['tally', 'abacus']); assert.deepEqual(S.dress, ['quota', 'quota']);
  assert.equal(bossAt('tally_house', 0), null); assert.equal(bossAt('tally_house', 1), 'the_tally');
  assert.deepEqual(checkPlan(P), []);
  assert.deepEqual(P.floors.map((f) => f.spaces.map((s) => s.id)), [['the_tally_gate', 'the_counting_hall', 'the_ledger_store', 'the_scriveners_room', 'the_bead_stair'],
    ['the_stair_foot', 'the_bead_rows', 'the_reckoning_chest', 'the_clerks_benches', 'the_great_frame']]);
  assert.deepEqual(P.floors.map((f) => [...new Set(f.spaces.map((s) => s.kit))]), [['quota'], ['quota']]);
  assert.equal(P.floors[1].spaces.find((s) => s.boss === 'the_tally').id, 'the_great_frame');
  assert.ok(DRESS.quota); assert.deepEqual(PAR.tally_house, [9, 14]);
});

test('its door at the portico on the Tithe Road: in, down the bead stair, and back out onto the road', () => {
  const sim = createSim(7, undefined, { scene: 'overland', region: 'greenwood' }); sim.tick();
  const door = sim.world.exits.find((e) => e.site === 'tally_house'), p = sim.state.player;
  assert.ok(door && Math.hypot((door.x0 + door.x1) / 2 - GREENWOOD.tally[0], (door.y0 + door.y1) / 2 - GREENWOOD.tally[1]) < 2, 'at GREENWOOD.tally');
  const back = sim.world.arrivals.tally_house; assert.ok(back && isWalkable(sim.world, back.x, back.y) && back.y > door.y1, 'out on the road, south of the portico');
  const label = sim.world.labels.find((l) => l.text === 'The Tally-House'); assert.ok(label && Math.hypot(label.x - GREENWOOD.tallyhouse[0], label.y - GREENWOOD.tallyhouse[1]) < 3);
  p.x = p.px = (door.x0 + door.x1) / 2; p.y = p.py = (door.y0 + door.y1) / 2; for (let i = 0; i < 5; i++) sim.tick();
  assert.equal(sim.world.kind, 'dungeon'); assert.equal(sim.world.site, 'tally_house'); assert.ok(isWalkable(sim.world, p.x, p.y));
  down(sim); assert.equal(sim.state.depth, 1, 'down the bead stair');
});

test('both floors build on every seed: every space reached, its levels, its dressing as written, nothing lined up or in the way', () => {
  for (const seed of SEEDS) for (const d of [0, 1]) {
    const w = createWorld(seed, undefined, d, 'tally_house'), L = w.level, at = `seed ${seed} floor ${d + 1}`;
    assert.equal(L.rooms.length, 5, at);
    const seen = new Set(), q = [[Math.floor(L.spawn.x), Math.floor(L.spawn.y)]], K = (x, y) => x + ',' + y; seen.add(K(...q[0]));
    for (let h = 0; h < q.length; h++) { const [x, y] = q[h]; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = K(x + dx, y + dy); if (!seen.has(k) && isWalkable(w, x + dx + 0.5, y + dy + 0.5)) { seen.add(k); q.push([x + dx, y + dy]); } } }
    for (const r of L.rooms) assert.ok([...L.cells].some(([k, c]) => c.room === r.id && seen.has(k)), `${at}: ${r.part} reached`);
    const lv = L.rooms.filter((r) => r !== L.entrance).map((r) => w.roomLevels.get(r.id));
    assert.deepEqual([Math.min(...lv), Math.max(...lv)], d ? [54, 55] : [51, 53], at);
    assert.deepEqual(dressingFaults(w), [], at);
    assert.deepEqual(lineRuns([...w.props].map(([k, kind]) => { const [x, y] = k.split(',').map(Number); return { kind, x, y }; })), [], at);
    if (!d) { assert.equal(kindsIn(w, 'the_counting_hall').tally_rack, 2, at); assert.equal(kindsIn(w, 'the_ledger_store').tally_rack, 2, at); assert.equal(kindsIn(w, 'the_counting_hall').desk, 2, at); }
    else {
      assert.equal(kindsIn(w, 'the_great_frame').great_frame, 1, `${at}: the great frame`);
      assert.ok(kindsIn(w, 'the_bead_rows').abacus_rail >= 2 && kindsIn(w, 'the_bead_rows').bead_heap >= 1, `${at}: the bead rows`);
      assert.ok(kindsIn(w, 'the_reckoning_chest').bead_heap >= 1, at);
    }
  }
});

test('the tally and abacus families, and the moot\'s: the sheet\'s kinds; the thorn-warden and the boar each like one measured', () => {
  const T = FAMILIES.tally, A = FAMILIES.abacus, M = FAMILIES.moot;
  assert.deepEqual([T.melee, T.ranged, T.elite], [['tallyman', 'barnwight'], ['buyer', 'buyer'], 'tallyman']);
  assert.deepEqual([A.melee, A.ranged, A.elite], [['tallyman', 'tallyman'], ['buyer', 'buyer'], 'tallyman']);
  assert.ok(T.undead('tallyman') && T.undead('barnwight') && !T.undead('buyer'));
  assert.deepEqual([M.melee, M.ranged, M.elite], [['carter', 'thornwarden'], ['buyer', 'buyer'], 'thornwarden']);
  for (const s of ['hp', 'def', 'interval', 'range', 'speed']) assert.equal(ENEMIES.thornwarden[s], ENEMIES.warrior[s]);
  assert.equal(ENEMIES.thornwarden.atk, ENEMIES.brute.atk); assert.ok(!ENEMIES.thornwarden.bolt && !ENEMIES.boar.bolt);
  const B = BOSSES.the_tally;
  assert.deepEqual([B.like, B.mech, B.undead, B.heirloom], ['tallyman', 'beads', true, 'the_last_bead']); assert.ok(HEIRLOOMS.the_last_bead);
  assert.ok(B.hp > BOSSES.reeves_clerk.hp, 'bigger than the Clerk'); assert.ok(BOSS_TUNE.by.the_tally);
  assert.deepEqual([BEAD_S, BEAD_WARN, BEAD_MAX], [9, 1.5, 4]);
});

test('the Tally\'s beads: told BEAD_WARN s ahead at the frame\'s foot, then a tallyman out of it for each, never more than BEAD_MAX of his up', () => {
  const { sim, H, max } = frameHall(), ev = [];
  sim.bus.on('bossBeads', (e) => ev.push({ ...e, at: sim.state.t }));
  for (let i = 0; i < 20 * (BEAD_S * 7 + 2); i++) { H.hp = max; sim.tick(); }
  const told = ev.filter((e) => e.coming), landed = ev.filter((e) => e.landed);
  assert.ok(told.length >= 6 && landed.length >= 6, `${told.length} told, ${landed.length} landed`);
  for (const e of ev) assert.equal(e.id, 'the_tally');
  assert.ok(Math.abs(landed[0].at - told[0].at - BEAD_WARN) < 0.11, 'lands BEAD_WARN after it\'s told');
  assert.equal(told[0].wind, BEAD_WARN); assert.ok(Math.abs(landed[1].at - landed[0].at - BEAD_S) < 0.11, 'every BEAD_S s');
  assert.deepEqual(landed.map((e) => e.n), landed.map((_, i) => i + 1), 'each bead counted');
  // out of the frame's foot: by the great frame on the hall's back wall
  const w = sim.world, [fk] = [...w.props].find(([, v]) => v === 'great_frame'), [fx, fy] = fk.split(',').map(Number);
  assert.ok(Math.hypot(landed[0].x - fx, landed[0].y - fy) < 5, 'at the frame');
  const first = w.enemies.find((o) => o.id === landed[0].tid); assert.ok(first && first.kind === 'tallyman', 'a tallyman steps out');
  const out = landed.filter((e) => e.tid !== null).length; assert.ok(out >= BEAD_MAX, `${out} came out`);
  assert.ok(w.enemies.filter((o) => o.bead && o.hp > 0 && !o.dead).length <= BEAD_MAX, 'four of his up at most');
  assert.ok(landed.some((e) => e.tid === null), 'a bead moved with four up: nobody more');
});

test('Thane Ivo at the Antler Stones once Charcoal and Coin is done; the moot\'s stand while The Moot of Antlers is in hand; Ivo takes it in, gives The Tally', () => {
  assert.equal(NPCS.thane_ivo.region, 'greenwood'); assert.equal(NPCS.thane_ivo.knot, 'ivo_hub'); assert.equal(NPCS.thane_ivo.afield.after, 'ch5_charcoal_and_coin');
  const M = QUESTS.ch5_moot_of_antlers, T = QUESTS.ch5_the_tally;
  assert.deepEqual([M.giver, M.turnin, M.after, T.giver, T.after], ['grandmother_yew', 'thane_ivo', ['ch5_charcoal_and_coin'], 'thane_ivo', ['ch5_moot_of_antlers']]);
  assert.deepEqual(M.steps[0].objectives[0], { type: 'camp', camp: 'antler_moot', count: 1 });
  assert.deepEqual(T.steps.map((s) => s.id), ['house', 'tally']); assert.deepEqual(T.steps[1].objectives[0], { type: 'boss', site: 'tally_house', boss: 'the_tally', count: 1 });
  const C = CAMP_BY.antler_moot;
  assert.equal(C.kind, 'stand'); assert.ok(Math.hypot(C.x - GREENWOOD.stones[0], C.y - GREENWOOD.stones[1]) < 2, 'at the stones'); assert.ok(C.level >= 50 && C.level <= 53);
  assert.equal(C.family, 'moot'); assert.equal(C.stand.quest, 'ch5_moot_of_antlers');
  const land = (done) => { const s = createSim(20260807, undefined, { scene: 'overland', region: 'greenwood' }); if (done) s.state.quests.ch5_charcoal_and_coin = { st: QS.DONE, step: 1, n: [1] }; const snap = JSON.parse(JSON.stringify(s.snapshot())); const b = createSim(20260807, undefined, { scene: 'overland', region: 'greenwood' }); b.restore(snap); b.tick(); return b; };
  assert.ok(!land(false).world.npcs.some((n) => n.id === 'thane_ivo'), 'not before');
  const b = land(true), ivo = b.world.npcs.find((n) => n.id === 'thane_ivo');
  assert.ok(ivo, 'there after'); assert.ok(Math.hypot(ivo.x - C.x, ivo.y - C.y) > C.arena, 'out of the moot\'s fight');
  assert.equal(campUp(b.state, C), false, 'no stand before the chapter');
  b.state.quests.ch5_moot_of_antlers = { st: QS.ACTIVE, step: 0, n: [0] }; assert.equal(campUp(b.state, C), true);
  // a town of Rookstead has no Ivo in it (he's the land's)
  const t = createSim(20260807, undefined, { scene: 'town', region: 'greenwood' }); t.tick(); assert.ok(!t.world.npcs.some((n) => n.id === 'thane_ivo'));
});

test('the moot held: eight waves of carters and thorn-wardens up the track, the Antlers beside the company; the chapter counts it', () => {
  const sim = createSim(1, undefined, { scene: 'overland', region: 'greenwood' }); sim.tick();
  sim.state.trials = { fighter: 1, rogue: 1, mage: 1, cleric: 1, fighter12: 1, rogue12: 1, mage12: 1, cleric12: 1, fighter24: 1, rogue24: 1, mage24: 1, cleric24: 1 };
  sim.state.party = ['fighter', 'rogue', 'cleric'].map((c, i) => {
    const m = i ? makeMember('c' + i, 'C' + i, c, 51) : makeHero({ cls: c }); m.level = 51; m.attrs = null; m.autoAttrs = true; autoAllocate(m);
    for (const sl of Object.keys(m.gear)) if (STARTER[c][sl]) m.gear[sl] = makeItem(STARTER[c][sl], 51, 'common', { uid: `${i}${sl}` });
    m.hp = statsFor(m).maxHp; return m;
  });
  sim.state.quests.ch5_moot_of_antlers = { st: QS.ACTIVE, step: 0, n: [0] };
  const C = CAMP_BY.antler_moot, held = [], kinds = new Set(); sim.bus.on('standHeld', (e) => held.push(e));
  const p = sim.state.player; p.x = p.px = C.x - 2.5; p.y = p.py = C.y + 0.5; sim.tick();
  assert.ok(sim.battle && sim.battle.camp === C, 'the stand begun'); assert.deepEqual(sim.battle.allies.map((m) => m.cls), C.stand.allies);
  for (let i = 0; i < 400 / TICK_DT && !held.length; i++) { sim.tick(); for (const e of sim.world.enemies || []) kinds.add(e.kind); }
  assert.equal(held.length, 1, 'held'); assert.ok(kinds.has('carter') && kinds.has('thornwarden'), [...kinds].join());
  assert.equal(sim.state.flags.moot_held, 1); assert.equal(sim.state.quests.ch5_moot_of_antlers.st, QS.READY);
});

test('(G4) past 50 the premium compounds PREMIUM_WOOD a level: a room three up stays a wall at 51–60; the lift reads it', () => {
  assert.deepEqual([PREMIUM_WOOD_FROM, PREMIUM_WOOD], [50, 1.19]);
  const line = (L) => 1 + 0.05 * (L - 3) + 0.06 * 4;
  for (const L of [51, 55, 60]) assert.ok(Math.abs((premiumOf(L) / line(L)) / (premiumOf(L - 1) / line(L - 1)) - PREMIUM_WOOD) < 1e-9, `${L}`);
  for (const L of [51, 55, 60, 75]) assert.ok(Math.abs(liftOf(L) / premiumOf(L) - liftOf(45) / premiumOf(45)) < 1e-9, `${L}: the heroes lifted in step`);
});
