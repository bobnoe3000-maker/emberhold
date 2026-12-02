// The Root Granary (docs/greenwood-plan.md §4d, G5): the Greenwood's last band, 56–60, the prototype's glades under the
// great oaks made its first floor (the Thornway's wood, the Green Warden in the Granary Door), the Root Vault its second
// (the `rootvault` kit, the Tithe-Reeve under his great lamp, his soul-cages round the Lamp Hall). The Warden's roots;
// the Reeve's arrears, a shield a shut cage, a member at a cage opening it; Act V's chapters walked through to the
// Heights' opening.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSim } from '../src/sim/core.js';
import { SITES, levelBand, bossAt, siteOpen } from '../src/sim/sites.js';
import { PLANS, checkPlan } from '../src/sim/plans.js';
import { ENEMIES, FAMILIES, BOSSES, BOSS_TUNE, ROOTS_S, ROOTS_WIND, ROOTS_T, ROOTS_N, CAGES_N, ARREARS_K, CAGE_OPEN, CAGE_AT } from '../src/sim/battle.js';
import { statsFor } from '../src/sim/party.js';
import { QUESTS, QS } from '../src/sim/quests.js';
import { LANDS } from '../src/sim/regions.js';
import { LAMPS, lampOf } from '../src/sim/lamps.js';
import { PAR } from '../src/sim/stars.js';
import { HEIRLOOMS, starterKit } from '../src/sim/items.js';
import { createWorld, isWalkable, DRESS, FLAT_PROPS } from '../src/sim/world.js';
import { dressingFaults } from '../src/sim/keepclear.js';
import { lineRuns } from '../src/sim/dresslines.js';
import { autoAllocate } from '../src/sim/attributes.js';
import { GREENWOOD } from '../src/sim/outdoor.js';

const SEEDS = [1, 2, 3, 20260807, 617082301];
const down = (sim) => { const s = sim.world.stairsAt, p = sim.state.player; p.x = p.px = s.x + 0.5; p.y = p.py = s.y + 1.5; sim.commands.push({ type: 'harvest', tx: s.x, ty: s.y }); sim.tick(); };
/** a floor's hall, a hero at its level who'll stand through it, in its middle @param {number} floor 1 or 2 */
function hall(floor, lv, seed = 20260807) {
  const sim = createSim(seed, undefined, { scene: 'dungeon', site: 'root_granary' });
  const H = sim.state.party[0]; H.level = lv; H.attrs = null; autoAllocate(H); H.gear = starterKit(H); H.hp = statsFor(H).maxHp;
  sim.tick(); if (floor === 2) down(sim);
  const L = sim.world.level, r = L.descentRoom, p = sim.state.player;
  let best = null, bd = 1e9;
  for (const [k, c] of L.cells) { if (c.kind !== 'floor' || c.room !== r.id) continue; const [x, y] = k.split(',').map(Number), d = Math.hypot(x - r.cx, y - r.cy) + (sim.world.props.has(k) ? 99 : 0); if (d < bd && isWalkable(sim.world, x + 0.5, y + 0.5)) { bd = d; best = [x, y]; } }
  p.x = p.px = best[0] + 0.5; p.y = p.py = best[1] + 0.5;
  return { sim, H, max: statsFor(H).maxHp };
}
const kindsIn = (w, part) => {
  const r = w.level.rooms.find((q) => q.part === part), out = {};
  for (const [k, kind] of w.props) { const c = w.level.cells.get(k); if (c && c.room === r.id && kind !== 'block') out[kind] = (out[kind] || 0) + 1; }
  return out;
};

test('the Root Granary: un-parked, a band of five, the Thornway\'s glades then the Root Vault; the Warden in the Granary Door, the Reeve in the Lamp Hall', () => {
  const S = SITES.root_granary, P = PLANS.root_granary;
  assert.ok(S.band && S.plan && !S.parked && !S.flat); assert.equal(levelBand('root_granary'), '56–60'); assert.ok(siteOpen('root_granary', []));
  assert.deepEqual(S.families, ['thornway', 'rootvault']); assert.deepEqual(S.dress, ['greenwood', 'rootvault']);
  assert.equal(bossAt('root_granary', 0), 'green_warden'); assert.equal(bossAt('root_granary', 1), 'tithe_reeve');
  assert.deepEqual(checkPlan(P), []);
  assert.deepEqual(P.floors.map((f) => f.spaces.map((s) => s.id)), [['the_tithe_road', 'the_great_oaks', 'the_falls', 'the_arcade', 'the_granary_door'],
    ['under_the_oak', 'the_sheaf_rows', 'the_reeves_desk_vault', 'the_root_arcade', 'the_lamp_hall']]);
  assert.equal(P.floors[0].spaces.find((s) => s.boss === 'green_warden').role, 'descent'); assert.equal(P.floors[1].spaces.find((s) => s.boss === 'tithe_reeve').role, 'end');
  assert.deepEqual(P.floors.map((f) => [...new Set(f.spaces.map((s) => s.kit))]), [['greenwood'], ['rootvault']]);
  assert.ok(DRESS.rootvault); assert.deepEqual(PAR.root_granary, [11, 16]);
});

// (the final critic pass, docs/art-critic-pass-final.md: floor 1 had been drawn on the template Hollin Ford's floor 1 is,
// both in the greenwood kit, so the two built the same glades in the same places and their first fights looked alike, 1.6 %
// of the frame apart. Its own shape now: the Tithe Road run east through three glades, the door under the last two)
test('the Root Granary\'s first floor is its own, not Hollin Ford Barn\'s: no glade in the same place, the built ground mostly apart', () => {
  const rect = (s) => `${s.x},${s.y},${s.w},${s.h}`, mine = PLANS.root_granary.floors[0], barn = PLANS.hollin_ford_barn.floors[0];
  const theirs = new Set(barn.spaces.map(rect));
  for (const s of mine.spaces) assert.ok(!theirs.has(rect(s)), `${s.id} stands where one of the Barn's glades does (${rect(s)})`);
  const first = (f) => f.spaces.find((s) => s.role === 'room');
  assert.notEqual(`${first(mine).w}x${first(mine).h}`, `${first(barn).w}x${first(barn).h}`, 'the first fighting glades a different size');
  assert.notDeepEqual(mine.halls.map((h) => [h.from, h.to].map((id) => mine.spaces.findIndex((s) => s.id === id))),
    barn.halls.map((h) => [h.from, h.to].map((id) => barn.spaces.findIndex((s) => s.id === id))), 'the glades joined another way');
  // the floors as built, each lined up on its entrance's corner: under 60 % of the ground in common (the twins: all of it)
  const ground = (site) => { const L = createWorld(1, undefined, 0, site).level, e = L.entrance, out = new Set(); for (const [k, c] of L.cells) if (c.kind === 'floor') { const [x, y] = k.split(',').map(Number); out.add(`${x - e.x0},${y - e.y0}`); } return out; };
  const a = ground('root_granary'), b = ground('hollin_ford_barn'); let both = 0; for (const k of a) if (b.has(k)) both++;
  assert.ok(both / (a.size + b.size - both) < 0.6, `${(100 * both / (a.size + b.size - both)).toFixed(0)} % of the ground in common`);
  // and no two of the Greenwood's floors drawn in one kit share their glades' places
  const gw = Object.values(PLANS).filter((p) => SITES[p.site] && SITES[p.site].region === 'greenwood').flatMap((p) => p.floors.map((f, i) => ({ at: `${p.site} floor ${i + 1}`, kits: new Set(f.spaces.map((s) => s.kit)), shape: f.spaces.map(rect).join(' ') })));
  for (const [i, f] of gw.entries()) for (const g of gw.slice(i + 1)) if ([...f.kits].some((k) => g.kits.has(k))) assert.notEqual(f.shape, g.shape, `${f.at} and ${g.at}: one kit, one shape`);
});


test('its door under the oldest oak at the Thornway\'s end: in, down through the Granary Door, back out on the road', () => {
  const sim = createSim(7, undefined, { scene: 'overland', region: 'greenwood' }); sim.tick();
  const door = sim.world.exits.find((e) => e.site === 'root_granary'), p = sim.state.player;
  assert.ok(door && Math.hypot((door.x0 + door.x1) / 2 - GREENWOOD.granary[0], (door.y0 + door.y1) / 2 - GREENWOOD.granary[1]) < 2);
  const back = sim.world.arrivals.root_granary; assert.ok(isWalkable(sim.world, back.x, back.y));
  p.x = p.px = (door.x0 + door.x1) / 2; p.y = p.py = (door.y0 + door.y1) / 2; for (let i = 0; i < 5; i++) sim.tick();
  assert.equal(sim.world.site, 'root_granary'); assert.equal(sim.state.region, 'greenwood');
  down(sim); assert.equal(sim.state.depth, 1, 'down into the Root Vault');
});

test('both floors build on every seed: every space reached, its levels, the Root Vault\'s dressing, nothing lined up or in the way', () => {
  for (const seed of SEEDS) for (const d of [0, 1]) {
    const w = createWorld(seed, undefined, d, 'root_granary'), L = w.level, at = `seed ${seed} floor ${d + 1}`;
    const seen = new Set(), q = [[Math.floor(L.spawn.x), Math.floor(L.spawn.y)]], K = (x, y) => x + ',' + y; seen.add(K(...q[0]));
    for (let h = 0; h < q.length; h++) { const [x, y] = q[h]; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = K(x + dx, y + dy); if (!seen.has(k) && isWalkable(w, x + dx + 0.5, y + dy + 0.5)) { seen.add(k); q.push([x + dx, y + dy]); } } }
    for (const r of L.rooms) assert.ok([...L.cells].some(([k, c]) => c.room === r.id && seen.has(k)), `${at}: ${r.part} reached`);
    const lv = L.rooms.filter((r) => r !== L.entrance).map((r) => w.roomLevels.get(r.id));
    assert.deepEqual([Math.min(...lv), Math.max(...lv)], d ? [59, 60] : [56, 58], at);
    assert.deepEqual(dressingFaults(w), [], at);
    assert.deepEqual(lineRuns([...w.props].map(([k, kind]) => { const [x, y] = k.split(',').map(Number); return { kind, x, y }; })), [], at);
    if (d) {
      const lamp = kindsIn(w, 'the_lamp_hall'); assert.equal(lamp.soul_cage, CAGES_N, `${at}: the four soul-cages`); assert.equal(lamp.great_lamp, 1, `${at}: the great lamp`);
      assert.ok(kindsIn(w, 'the_root_arcade').root_curtain >= 2 && kindsIn(w, 'the_root_arcade').root >= 2, at);
      assert.ok(kindsIn(w, 'the_sheaf_rows').sheaf >= 6, at); assert.equal(kindsIn(w, 'the_reeves_desk_vault').tally_desk, 1, at);
    }
  }
  assert.ok(FLAT_PROPS.has('great_lamp'), 'the great lamp hangs: walked under');
});

test('the Thornway\'s and the Root Vault\'s families; the Warden and the Reeve, their heirlooms, tuned with the halls; the great lamp is the Reeve\'s', () => {
  const T = FAMILIES.thornway, R = FAMILIES.rootvault;
  assert.deepEqual([T.melee, T.ranged, T.elite], [['thornwarden', 'wolf'], ['boar', 'wolf'], 'thornwarden']);
  assert.ok(T.undead('thornwarden') && !T.undead('wolf') && !T.undead('boar'), 'the thorn-wardens Ashbound, grown over');
  assert.deepEqual([R.melee, R.ranged, R.elite], [['barnwight', 'barnwight'], ['tallyman', 'tallyman'], 'barnwight']);
  for (const s of ['interval', 'range']) assert.equal(ENEMIES.boar[s] === undefined, false, s);
  const W = BOSSES.green_warden, V = BOSSES.tithe_reeve;
  assert.deepEqual([W.like, W.mech, W.heirloom, V.mech, V.heirloom], ['thornwarden', 'roots', 'the_wardens_thorn', 'arrears', 'paid_in_full']);
  assert.ok(HEIRLOOMS.the_wardens_thorn && HEIRLOOMS.paid_in_full.name === 'Quittance'); assert.ok(BOSS_TUNE.by.green_warden && BOSS_TUNE.by.tithe_reeve);
  assert.equal(lampOf('tithe_reeve'), 'great_lamp'); assert.ok(LAMPS.great_lamp.souls < 20);
});

test('the Green Warden\'s roots: three rings on the company\'s ground, told, then whoever\'s in one rooted ROOTS_T s, the feet held', () => {
  const { sim, H, max } = hall(1, 58), ev = [], tells = [];
  sim.bus.on('bossRoots', (e) => ev.push({ ...e, at: sim.state.t })); sim.bus.on('tell', (e) => { if (e.kind === 'roots') tells.push(e); });
  const p = sim.state.player; let held = null;
  for (let i = 0; i < 20 * (ROOTS_S * 3 + 4) && !held; i++) {
    H.hp = max; p.steer = 0; const before = { x: p.x, y: p.y }; sim.tick();   // (your hand on the hero, standing still: no autobattle stepping out)
    if (ev.some((e) => e.landed && e.tids.includes(H.id)) && H.rooted > 0) held = { x: p.x, y: p.y, t: H.rooted, before };
  }
  const told = ev.find((e) => e.coming); assert.ok(told, 'told'); assert.equal(told.rings.length, ROOTS_N); assert.equal(told.wind, ROOTS_WIND);
  assert.equal(tells.length >= ROOTS_N, true); assert.ok(tells.every((t) => Math.abs(t.wind - ROOTS_WIND) < 1e-9));
  const land = ev.find((e) => e.landed); assert.ok(land && Math.abs(land.at - told.at - ROOTS_WIND) < 0.11, 'lands ROOTS_WIND after');
  // stood still in a ring (the hero you steer, not moving): held, and can't walk while it lasts
  assert.ok(held, 'the hero rooted'); assert.ok(held.t <= ROOTS_T + 1e-9);
  sim.commands.push({ type: 'move', x: 1, y: 0 }); for (let i = 0; i < 10; i++) { H.hp = max; sim.tick(); }
  assert.ok(Math.hypot(p.x - held.x, p.y - held.y) < 0.05, 'held where it stood');
  for (let i = 0; i < 20 * ROOTS_T; i++) { H.hp = max; sim.tick(); }
  assert.equal(H.rooted, 0, 'and let go');
});

test('the Tithe-Reeve\'s arrears: four cages, a shield each shut; a member standing at one CAGE_OPEN s opens it; the company goes to them', () => {
  const { sim, H, max } = hall(2, 60), ev = [];
  sim.bus.on('bossCage', (e) => ev.push({ ...e, at: sim.state.t }));
  for (let i = 0; i < 20 * 4 && !ev.length; i++) { H.hp = max; sim.tick(); }
  const start = ev.find((e) => e.cages); assert.ok(start, 'where they stand'); assert.equal(start.cages.length, CAGES_N); assert.equal(start.left, CAGES_N); assert.equal(start.id, 'tithe_reeve');
  const reeve = sim.world.enemies.find((e) => e.boss === 'tithe_reeve'); assert.equal(reeve.shields, CAGES_N);
  // what a blow on him lands for, four shut against none
  assert.ok(Math.abs(1 - ARREARS_K * CAGES_N) < 0.21, 'four shut: a fifth');
  // stand the hero at a cage: it opens after CAGE_OPEN s, a shield goes
  const c = start.cages[0], p = sim.state.player, b = sim.battle.cages[0];
  p.x = p.px = b.sx; p.y = p.py = b.sy; assert.ok(Math.hypot(p.x - c.x, p.y - c.y) <= CAGE_AT, 'at the cage');
  let opened = null; for (let i = 0; i < 20 * (CAGE_OPEN + 1) && !opened; i++) { H.hp = max; p.x = p.px = b.sx; p.y = p.py = b.sy; sim.tick(); opened = ev.find((e) => e.opened); }
  assert.ok(opened, 'opened'); assert.equal(opened.left, CAGES_N - 1); assert.ok(Math.abs(opened.at - start.at - CAGE_OPEN) < 0.6 || opened.at - start.at >= CAGE_OPEN - 0.06);
  assert.equal(reeve.shields, CAGES_N - 1);
});

test('in the right party\'s fight the rogue opens the cages, and the Reeve falls; his lamp breaks', () => {
  const sim = createSim(5, undefined, { scene: 'dungeon', site: 'root_granary' });
  const t = createSim(5, undefined, { scene: 'town' }); for (const i of [0, 2]) { t.state.counters.gold = 1e9; t.commands.push({ type: 'hire', idx: i }); t.tick(); }
  sim.state.party.push(...t.state.party.slice(1).map((m) => ({ ...m, perks: [], hidden: null })));
  sim.state.trials = { fighter: 1, rogue: 1, cleric: 1, fighter12: 1, rogue12: 1, cleric12: 1, fighter24: 1, rogue24: 1, cleric24: 1 };
  sim.state.party.forEach((m, i) => { m.cls = ['fighter', 'rogue', 'cleric'][i]; m.level = 60; m.attrs = null; autoAllocate(m); m.gear = starterKit(m); m.hp = statsFor(m).maxHp; m.mp = undefined; });
  sim.tick(); down(sim);
  const r = sim.world.level.descentRoom, p = sim.state.player; let best = null, bd = 1e9;
  for (const [k, c] of sim.world.level.cells) { if (c.kind !== 'floor' || c.room !== r.id) continue; const [x, y] = k.split(',').map(Number), d = Math.hypot(x - r.cx, y - r.cy); if (d < bd && isWalkable(sim.world, x + 0.5, y + 0.5) && !sim.world.props.has(k)) { bd = d; best = [x, y]; } }
  p.x = p.px = best[0] + 0.5; p.y = p.py = best[1] + 0.5;
  sim.state.party.forEach((m, i) => { if (i) { m.x = m.px = p.x + i; m.y = m.py = p.y; } });
  let fell = false, lamp = null; const opened = []; sim.bus.on('bossDown', (e) => { if (e.id === 'tithe_reeve') fell = true; }); sim.bus.on('lampBroken', (e) => { lamp = e.id; }); sim.bus.on('bossCage', (e) => { if (e.opened) opened.push(e); });
  for (let i = 0; i < 20 * 240 && !fell; i++) sim.tick();
  assert.ok(opened.length >= 2, `${opened.length} cages opened`); assert.ok(fell, 'the Reeve falls'); assert.equal(lamp, 'great_lamp');
});

test('Act V walked through: Arrears to Paid in Full, each chapter after the last; Paid in Full done opens the Heights', () => {
  const chain = ['ch5_arrears', 'ch5_charcoal_and_coin', 'ch5_moot_of_antlers', 'ch5_the_tally', 'ch5_the_thornway', 'ch5_paid_in_full'];
  for (let i = 1; i < chain.length; i++) assert.deepEqual(QUESTS[chain[i]].after, [chain[i - 1]], chain[i]);
  assert.deepEqual(QUESTS.ch5_the_thornway.steps.map((s) => s.id), ['warden']); assert.deepEqual(QUESTS.ch5_paid_in_full.steps.map((s) => s.id), ['vault', 'reeve']);
  assert.deepEqual(QUESTS.ch5_paid_in_full.steps[1].objectives[0], { type: 'boss', site: 'root_granary', boss: 'tithe_reeve', count: 1 });
  assert.equal(LANDS.heights.opens, 'ch5_paid_in_full');
  // the crossroads at Solmere, walked into from the Greenwood's road: the Heights on it once Paid in Full is done
  const sim = createSim(13, undefined, { scene: 'overland', region: 'greenwood' }); sim.tick(); sim.state.party[0].level = 60;
  for (const id of ['ch2_the_last_office', 'ch3_quota', 'ch4_seventh_voice']) sim.state.quests[id] = { st: QS.DONE, step: 0, n: [] };
  const asked = []; sim.bus.on('crossroads', (e) => asked.push(e));
  const east = sim.world.exits.find((e) => e.to === 'solmere'), p = sim.state.player;
  const walkIn = () => { p.x = p.px = 240.5; p.y = p.py = 168.5; for (let i = 0; i < 3; i++) sim.tick(); p.x = p.px = (east.x0 + east.x1) / 2; p.y = p.py = (east.y0 + east.y1) / 2; for (let i = 0; i < 5; i++) sim.tick(); };
  for (const id of chain) {
    assert.notEqual(sim.state.quests[id] && sim.state.quests[id].st, QS.DONE, `${id} not done before its turn`);
    walkIn(); assert.ok(!asked.at(-1).lands.some((l) => l.land === 'heights'), `the Heights shut with ${id} to do`);
    sim.state.quests[id] = { st: QS.DONE, step: QUESTS[id].steps.length - 1, n: [] };
  }
  walkIn(); assert.ok(asked.at(-1).lands.some((l) => l.land === 'heights'), 'Act V done: the Heights open');
});

test('Paid in Full\'s last step: the Reeve\'s fall makes it ready to hand in to Yew', () => {
  const sim = createSim(20260807, undefined, { scene: 'dungeon', site: 'root_granary' }); sim.tick();
  sim.state.quests.ch5_paid_in_full = { st: QS.ACTIVE, step: 0, n: [0] };
  down(sim); assert.equal(sim.state.quests.ch5_paid_in_full.step, 1, 'into the Root Vault');
  sim.bus.emit('bossDown', { id: 'tithe_reeve', first: true }); assert.equal(sim.state.quests.ch5_paid_in_full.st, QS.READY);
  sim.state.quests.ch5_the_thornway = { st: QS.ACTIVE, step: 0, n: [0] }; sim.bus.emit('bossDown', { id: 'green_warden', first: true }); assert.equal(sim.state.quests.ch5_the_thornway.st, QS.READY);
});
