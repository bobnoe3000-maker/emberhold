// Hollin Ford Barn (GDD v1.167; docs/greenwood-plan.md §4a, G3): the Greenwood's first band, 46–50, two authored floors
// (the ford on the greenwood kit with the river's pools; the barn inside on the new `granary` kit), its door south of the
// ford on the Greenwood's overland. The ford's and the barn's families; the tallymen's marks; the Reeve's Clerk's mark,
// told, landing and struck off, and what more it costs the marked; Moth freed by him; Arrears and Charcoal and Coin, and
// the Charcoal Clearing's carts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSim } from '../src/sim/core.js';
import { SITES, levelBand, bossAt } from '../src/sim/sites.js';
import { PLANS, checkPlan } from '../src/sim/plans.js';
import { ENEMIES, FAMILIES, BOSSES, BOSS_TUNE, premiumOf, markedK, MARK_S, MARK_WARN, MARK_T, MARK_K, TALLY_T, TALLY_K } from '../src/sim/battle.js';
import { statsFor, liftOf } from '../src/sim/party.js';
import { NPCS } from '../src/sim/npcs.js';
import { FOUND } from '../src/sim/heroes.js';
import { QUESTS, QS } from '../src/sim/quests.js';
import { CAMP_BY } from '../src/sim/camps.js';
import { PAR } from '../src/sim/stars.js';
import { HEIRLOOMS, starterKit } from '../src/sim/items.js';
import { createWorld, isWalkable, DRESS, FLAT_PROPS } from '../src/sim/world.js';
import { dressingFaults } from '../src/sim/keepclear.js';
import { lineRuns } from '../src/sim/dresslines.js';
import { autoAllocate } from '../src/sim/attributes.js';
import { PREMIUM_STEEPEST_FROM, PREMIUM_STEEPEST, PREMIUM_STEEPER } from '../src/sim/premium.js';
import { GREENWOOD } from '../src/sim/outdoor.js';

const SEEDS = [1, 2, 3, 20260807, 617082301];
const down = (sim) => { const s = sim.world.stairsAt, p = sim.state.player; p.x = p.px = s.x + 0.5; p.y = p.py = s.y + 1.5; sim.commands.push({ type: 'harvest', tx: s.x, ty: s.y }); sim.tick(); };
/** the loft (floor 2's hall), a hero at its level who'll stand through it, in its middle */
function loft(lv = 50, seed = 20260807) {
  const sim = createSim(seed, undefined, { scene: 'dungeon', site: 'hollin_ford_barn' });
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

test('Hollin Ford Barn: a band of five on the Greenwood, its plan to the rules, the ford then the barn, the Clerk in the loft', () => {
  const S = SITES.hollin_ford_barn, P = PLANS.hollin_ford_barn;
  assert.equal(S.region, 'greenwood'); assert.equal(levelBand('hollin_ford_barn'), '46–50'); assert.ok(S.band && S.plan && !S.parked);
  assert.deepEqual(S.families, ['ford', 'barn']); assert.deepEqual(S.dress, ['greenwood', 'granary']);
  assert.equal(bossAt('hollin_ford_barn', 0), null); assert.equal(bossAt('hollin_ford_barn', 1), 'reeves_clerk');
  assert.deepEqual(checkPlan(P), []);
  assert.deepEqual(P.floors.map((f) => f.spaces.map((s) => s.id)), [['the_ford', 'the_alder_carr', 'the_reeves_waymark', 'the_cart_track', 'the_barn_doors'],
    ['the_cart_bay', 'the_threshing_floor', 'the_reeves_desk', 'the_sheaf_bays', 'the_loft']]);
  assert.deepEqual(P.floors.map((f) => [...new Set(f.spaces.map((s) => s.kit))]), [['greenwood'], ['granary']]);
  assert.deepEqual(P.floors.map((f) => [Math.min(...f.spaces.map((s) => s.lv)), Math.max(...f.spaces.map((s) => s.lv))]), [[0, 2], [3, 4]]);
  assert.equal(P.floors[1].spaces.find((s) => s.boss === 'reeves_clerk').id, 'the_loft');
  assert.ok(DRESS.granary, 'the granary kit'); assert.deepEqual(PAR.hollin_ford_barn, [10, 15]);
});

test('its door south of the ford walks into the ford, and the barn doors\' ramp down into the barn; back out by the track', () => {
  const sim = createSim(7, undefined, { scene: 'overland', region: 'greenwood' }); sim.tick();
  const door = sim.world.exits.find((e) => e.site === 'hollin_ford_barn'), p = sim.state.player;
  assert.ok(door && Math.hypot((door.x0 + door.x1) / 2 - GREENWOOD.barn[0], (door.y0 + door.y1) / 2 - GREENWOOD.barn[1]) < 2, 'at GREENWOOD.barn');
  const back = sim.world.arrivals.hollin_ford_barn; assert.ok(back && isWalkable(sim.world, back.x, back.y), 'an arrival off the door');
  p.x = p.px = (door.x0 + door.x1) / 2; p.y = p.py = (door.y0 + door.y1) / 2; for (let i = 0; i < 5; i++) sim.tick();
  assert.equal(sim.world.kind, 'dungeon'); assert.equal(sim.world.site, 'hollin_ford_barn'); assert.equal(sim.state.region, 'greenwood');
  assert.ok(isWalkable(sim.world, p.x, p.y), 'in at the ford');
  down(sim); assert.equal(sim.state.depth, 1, 'down into the barn');
});

test('both floors build on every seed: every space reached, its levels, its dressing as written, nothing lined up or in the way', () => {
  for (const seed of SEEDS) for (const d of [0, 1]) {
    const w = createWorld(seed, undefined, d, 'hollin_ford_barn'), L = w.level, at = `seed ${seed} floor ${d + 1}`;
    assert.equal(L.rooms.length, 5, at);
    // every space reached from the way in, over walkable ground
    const seen = new Set(), q = [[Math.floor(L.spawn.x), Math.floor(L.spawn.y)]], K = (x, y) => x + ',' + y; seen.add(K(...q[0]));
    for (let h = 0; h < q.length; h++) { const [x, y] = q[h]; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = K(x + dx, y + dy); if (!seen.has(k) && isWalkable(w, x + dx + 0.5, y + dy + 0.5)) { seen.add(k); q.push([x + dx, y + dy]); } } }
    for (const r of L.rooms) assert.ok([...L.cells].some(([k, c]) => c.room === r.id && seen.has(k)), `${at}: ${r.part} reached`);
    const lv = L.rooms.filter((r) => r !== L.entrance).map((r) => w.roomLevels.get(r.id));
    assert.deepEqual([Math.min(...lv), Math.max(...lv)], d ? [49, 50] : [46, 48], at);
    assert.deepEqual(dressingFaults(w), [], at);
    assert.deepEqual(lineRuns([...w.props].map(([k, kind]) => { const [x, y] = k.split(',').map(Number); return { kind, x, y }; })), [], at);
    // the fighting rooms' middles open (the stairwell's own is the descent's)
    for (const r of L.rooms.filter((o) => o !== L.entrance && o !== L.descentRoom)) {
      for (const [k, c] of L.cells) {
        if (c.kind !== 'floor' || c.room !== r.id) continue;
        const [x, y] = k.split(',').map(Number), p = w.props.get(k);
        if (p && !FLAT_PROPS.has(p)) assert.ok(!(Math.abs(x - r.cx) <= r.rw * 0.4 && Math.abs(y - r.cy) <= r.rh * 0.4), `${at}: ${p} in ${r.part}'s middle`);
      }
    }
    if (!d) {
      assert.ok(kindsIn(w, 'the_alder_carr').alder >= 2, `${at}: the carr's alders`); assert.equal(kindsIn(w, 'the_reeves_waymark').waymark, 1, `${at}: the waymark`);
      assert.ok(kindsIn(w, 'the_cart_track').cart >= 1, `${at}: a cart in the ruts`); assert.equal(kindsIn(w, 'the_barn_doors').barn_door, 2, `${at}: the barn's two doors`);
      assert.ok([...L.cells].some(([k, c]) => w.pools.has(k) && c.room === L.rooms.find((r) => r.part === 'the_alder_carr').id), `${at}: water standing in the carr`);
    } else {
      const th = kindsIn(w, 'the_threshing_floor'), lf = kindsIn(w, 'the_loft');
      assert.ok(th.sheaf >= 6 && th.barn_post >= 6 && th.flail >= 2, `${at}: the threshing floor ${JSON.stringify(th)}`);
      assert.equal(kindsIn(w, 'the_reeves_desk').tally_desk, 1, `${at}: the reeve's desk`); assert.equal(lf.tithe_lamp, 1, `${at}: the tithe lamp`);
      assert.ok(kindsIn(w, 'the_sheaf_bays').sheaf >= 4, `${at}: the bays' sheaves`); assert.ok(lf.barn_post >= 4 && lf.sheaf >= 4, `${at}: the loft`);
    }
  }
});

test('the ford\'s and the barn\'s foes: each kind like one measured, the barn\'s all undead, the tallyman\'s weight marks', () => {
  for (const [k, like] of [['wolf', 'warhound'], ['carter', 'brute'], ['buyer', 'acolyte'], ['tallyman', 'gunner']]) for (const s of ['hp', 'atk', 'def', 'interval', 'range', 'speed']) assert.equal(ENEMIES[k][s], ENEMIES[like][s], `${k}.${s} as the ${like}'s`);
  assert.ok(ENEMIES.barnwight.hp > ENEMIES.drowned.hp && ENEMIES.barnwight.hp < ENEMIES.warrior.hp, 'a barn-wight between a minion and a warrior');
  assert.equal(ENEMIES.tallyman.bolt, 'tally'); assert.ok(ENEMIES.tallyman.tally);
  const F = FAMILIES.ford, B = FAMILIES.barn;
  assert.deepEqual([F.melee, F.ranged, F.elite], [['wolf', 'carter'], ['buyer', 'buyer'], 'carter']);
  assert.deepEqual([B.melee, B.ranged, B.elite], [['barnwight', 'barnwight'], ['tallyman', 'tallyman'], 'barnwight']);
  assert.ok(!F.undead('carter') && B.undead('barnwight') && B.undead('tallyman'));
  assert.equal(BOSSES.reeves_clerk.like, 'tallyman'); assert.equal(BOSSES.reeves_clerk.mech, 'mark'); assert.ok(BOSSES.reeves_clerk.undead);
  assert.deepEqual(BOSSES.reeves_clerk.escort, ['tallyman', 'barnwight']); assert.ok(HEIRLOOMS[BOSSES.reeves_clerk.heirloom], 'The Clerk\'s Tally');
  assert.ok(BOSS_TUNE.by.reeves_clerk, 'tuned with the halls');
  // what more a mark costs: the Clerk's, a tallyman's, both, neither (by the sim's clock)
  assert.equal(markedK({}, 10), 1); assert.equal(markedK({ clerkUntil: 12 }, 10), 1 + MARK_K); assert.equal(markedK({ tallyUntil: 12 }, 10), 1 + TALLY_K);
  assert.ok(Math.abs(markedK({ clerkUntil: 12, tallyUntil: 12 }, 10) - (1 + MARK_K) * (1 + TALLY_K)) < 1e-12); assert.equal(markedK({ clerkUntil: 12 }, 12), 1, 'run out');
  assert.deepEqual([MARK_S, MARK_WARN, MARK_T, MARK_K, TALLY_T, TALLY_K], [10, 1.5, 6, 0.4, 4, 0.15]);
});

test('a tallyman\'s hit marks the member struck for TALLY_T s', () => {
  const { sim, H, max } = loft(), marks = [];
  sim.bus.on('combat', (c) => { if (c.t === 'tally') marks.push({ ...c, at: sim.state.t }); });
  for (let i = 0; i < 20 * 30 && !marks.length; i++) { H.hp = max; sim.tick(); }
  assert.ok(marks.length, 'a weight landed'); const m = sim.state.party.find((q) => q.id === marks[0].id);
  assert.ok(Math.abs(m.tallyUntil - (marks[0].at + TALLY_T)) < 0.06, 'for TALLY_T s'); assert.equal(marks[0].secs, TALLY_T);
});

test('the Reeve\'s Clerk\'s mark: told on whoever has the most HP left, then landing 1.5 s on for 6 s, the marked taking 40 % more, then struck off', () => {
  const { sim, H, max } = loft(), ev = [];
  const comp = { ...H, id: 'c1', name: 'C1', main: false, cls: 'cleric', level: 50, gear: null }; comp.gear = starterKit(comp); comp.hp = Math.round(statsFor(comp).maxHp * 0.3);
  sim.state.party.push(comp); comp.x = comp.px = sim.state.player.x + 1; comp.y = comp.py = sim.state.player.y;
  sim.bus.on('bossMark', (e) => ev.push({ ...e, at: sim.state.t }));
  let up = null; sim.bus.on('bossWave', () => { up = sim.state.t; });
  let during = null;
  for (let i = 0; i < 20 * (MARK_S + MARK_T + 3) && !ev.some((e) => e.ended); i++) {
    H.hp = max; comp.hp = Math.max(comp.hp, 1); sim.tick();
    if (!during && ev.some((e) => e.landed)) during = { k: markedK(H, sim.state.t), until: H.clerkUntil, t: sim.state.t };
  }
  const told = ev.find((e) => e.coming), land = ev.find((e) => e.landed), end = ev.find((e) => e.ended);
  assert.ok(told && land && end, JSON.stringify(ev.map((e) => [e.coming, e.landed, e.ended])));
  assert.equal(told.tid, H.id, 'the one with the most HP left'); assert.equal(land.tid, told.tid); assert.equal(end.tid, told.tid);
  const by = told.at - up; assert.ok(by >= MARK_S - MARK_WARN && by <= MARK_S - MARK_WARN + 1, `told ${by.toFixed(2)} s after he came on (his rising first)`); assert.equal(told.wind, MARK_WARN);
  assert.ok(Math.abs(land.at - told.at - MARK_WARN) < 0.11, 'lands MARK_WARN after'); assert.equal(land.t, MARK_T); assert.equal(land.k, MARK_K);
  assert.ok(Math.abs(end.at - land.at - MARK_T) < 0.11, 'struck off MARK_T after');
  assert.ok(during && during.k >= 1 + MARK_K - 1e-9, `marked: ${during && during.k}× taken`);
  assert.ok(markedK(H, sim.state.t) < 1 + MARK_K, 'off again');
  for (const e of ev) assert.equal(e.id, 'reeves_clerk');
});

test('a marked member takes more of the same blow', () => {
  // the same fight twice to the first blow on the hero after the mark lands: once as it is, once with the mark wiped
  const firstHit = (wipe) => {
    const { sim, H, max } = loft(); let landed = false, got = null;
    sim.bus.on('bossMark', (e) => { if (e.landed) landed = true; });
    sim.bus.on('combat', (c) => { if (landed && !got && c.t === 'hit' && c.party && c.boss && Math.abs(c.x - H.x) < 1e-6 && Math.abs(c.y - H.y) < 1e-6) got = c.amount; });
    for (let i = 0; i < 20 * (MARK_S + MARK_T) && got === null; i++) { H.hp = max; if (wipe && landed) H.clerkUntil = 0; sim.tick(); }
    return got;
  };
  const a = firstHit(false), b = firstHit(true);
  assert.ok(a !== null && b !== null, `${a} ${b}`);
  assert.ok(Math.abs(a / b - (1 + MARK_K)) < 0.03, `marked ${a} against ${b}`);
});

test('Moth waits in the loft and is freed by the Clerk: joins only once he has fallen', () => {
  assert.deepEqual([FOUND.moth.cls, FOUND.moth.actor, FOUND.moth.freedBy], ['shaman', 'hero_moth', 'reeves_clerk']);
  assert.deepEqual(NPCS.moth.found, { site: 'hollin_ford_barn', depth: 1, boss: 'reeves_clerk' }); assert.equal(NPCS.moth.region, 'greenwood');
  assert.equal(NPCS.grandmother_yew.region, 'greenwood'); assert.equal(NPCS.grandmother_yew.knot, 'yew_hub');
  const { sim } = loft(), moth = sim.world.npcs.find((n) => n.id === 'moth');
  assert.ok(moth, 'in the loft'); assert.equal(sim.world.level.cells.get(`${Math.floor(moth.x)},${Math.floor(moth.y)}`).room, sim.world.level.descentRoom.id);
  const p = sim.state.player, talk = () => { p.x = p.px = moth.x + 1; p.y = p.py = moth.y - 1; sim.commands.push({ type: 'talk', npc: 'moth' }); sim.tick(); sim.commands.push({ type: 'dialogueEffect', tag: 'companion', args: ['join'] }); sim.tick(); sim.commands.push({ type: 'endTalk' }); sim.tick(); };
  for (const e of sim.world.enemies) { e.hp = 0; e.dead = 1; }
  talk(); assert.ok(![...sim.state.party, ...sim.state.bench].some((m) => m.id === 'moth'), 'not while the Clerk stands');
  sim.state.bosses.reeves_clerk = 1; talk();
  assert.ok([...sim.state.party, ...sim.state.bench].some((m) => m.id === 'moth' && m.cls === 'shaman'), 'with you once he\'s down');
});

test('Grandmother Yew under Rookstead\'s oak; Arrears then Charcoal and Coin, after The Seventh Voice; the clearing\'s carts; Nan out there once Arrears is done', () => {
  const t = createSim(20260807, undefined, { scene: 'town', region: 'greenwood' }); t.tick();
  assert.ok(t.world.npcs.some((n) => n.id === 'grandmother_yew'), 'in the square');
  const A = QUESTS.ch5_arrears, C = QUESTS.ch5_charcoal_and_coin;
  assert.deepEqual([A.giver, A.region, A.after, C.giver, C.after], ['grandmother_yew', 'greenwood', ['ch4_seventh_voice'], 'grandmother_yew', ['ch5_arrears']]);
  assert.deepEqual(A.steps.map((s) => s.id), ['barn', 'clerk']); assert.deepEqual(C.steps.map((s) => s.id), ['carts', 'nan']);
  assert.deepEqual(A.steps[1].objectives[0], { type: 'boss', site: 'hollin_ford_barn', boss: 'reeves_clerk', count: 1 });
  assert.deepEqual(C.steps[0].objectives[0], { type: 'camp', camp: 'charcoal_carts', count: 1 });
  assert.deepEqual(C.steps[1].objectives[0], { type: 'meet', npc: 'nan_ruddock', region: 'greenwood', count: 1 });
  const camp = CAMP_BY.charcoal_carts;
  assert.equal(camp.region, 'greenwood'); assert.ok(Math.hypot(camp.x - GREENWOOD.clearing[0], camp.y - GREENWOOD.clearing[1]) < 2, 'at the clearing');
  assert.ok(camp.level >= 46 && camp.level <= 50, 'at the band\'s level'); assert.equal(camp.family, 'ford'); assert.ok(camp.band.includes('carter') && camp.band.includes('buyer'));
  // Arrears: down into the barn, then the Clerk; a step at a time
  const sim = createSim(20260807, undefined, { scene: 'dungeon', site: 'hollin_ford_barn' }); sim.tick();
  sim.state.quests.ch5_arrears = { st: QS.ACTIVE, step: 0, n: [0] };
  down(sim); assert.equal(sim.state.quests.ch5_arrears.step, 1, 'into the barn');
  sim.bus.emit('bossDown', { id: 'reeves_clerk', first: true }); assert.equal(sim.state.quests.ch5_arrears.st, QS.READY, 'the Clerk down: back to Yew');
  // Nan at the clearing, outside the carts' reach, only once Arrears is done
  const land = (done) => { const s = createSim(20260807, undefined, { scene: 'overland', region: 'greenwood' }); if (done) s.state.quests.ch5_arrears = { st: QS.DONE, step: 1, n: [1] }; const snap = JSON.parse(JSON.stringify(s.snapshot())); const b = createSim(20260807, undefined, { scene: 'overland', region: 'greenwood' }); b.restore(snap); b.tick(); return b; };
  assert.ok(!land(false).world.npcs.some((n) => n.id === 'nan_ruddock'), 'not before');
  const b = land(true), nan = b.world.npcs.find((n) => n.id === 'nan_ruddock');
  assert.ok(nan, 'there after'); assert.ok(Math.hypot(nan.x - camp.x, nan.y - camp.y) > camp.arena, 'out of the carts\' fight');
  // a word with her counts Charcoal and Coin's last step
  b.state.quests.ch5_charcoal_and_coin = { st: QS.ACTIVE, step: 1, n: [0] };
  const p = b.state.player; p.x = p.px = nan.x + 1; p.y = p.py = nan.y; b.commands.push({ type: 'talk', npc: 'nan_ruddock' }); b.tick();
  assert.equal(b.state.quests.ch5_charcoal_and_coin.st, QS.READY);
});

test('(v1.167) past 45 the premium compounds PREMIUM_STEEPEST a level, so a room three up stays a wall at 48; the lift reads it, so a same-level room doesn\'t move', () => {
  assert.deepEqual([PREMIUM_STEEPEST_FROM, PREMIUM_STEEPEST], [45, 1.13]);
  const line = (L) => 1 + 0.05 * (L - 3) + 0.06 * 4;   // (premium.js's straight line past 22, under the compounding)
  assert.ok(Math.abs((premiumOf(45) / line(45)) / (premiumOf(44) / line(44)) - PREMIUM_STEEPER) < 1e-9, '45 as it was');
  for (const L of [46, 48, 50]) assert.ok(Math.abs((premiumOf(L) / line(L)) / (premiumOf(L - 1) / line(L - 1)) - PREMIUM_STEEPEST) < 1e-9, `${L}`);
  assert.ok(premiumOf(50) / premiumOf(47) > 1.4, 'three up past 45: more than 40 % a stat');   // (past 50 steeper still: test/tally-house.test.mjs)
  for (const L of [46, 48, 50, 60]) assert.ok(Math.abs(liftOf(L) / premiumOf(L) - liftOf(45) / premiumOf(45)) < 1e-9, `${L}: the heroes lifted in step`);
});

test('(G3b) the barn on the land: the way in at the cart track\'s mouth off the Tithe Road, the barn itself past the fen, labelled, never a door', () => {
  const { barn, tithebarn, hollin } = GREENWOOD;
  for (const seed of [1, 7, 31]) {
    const o = createSim(seed, undefined, { scene: 'overland', region: 'greenwood' }).world;
    const door = o.exits.find((e) => e.site === 'hollin_ford_barn');
    assert.ok(Math.abs((door.y0 + door.y1) / 2 - hollin[1]) < 14 && Math.abs((door.x0 + door.x1) / 2 - barn[0]) < 2, 'the way in by the road on the ford\'s east bank');
    assert.ok((door.x0 + door.x1) / 2 > hollin[0] + 4, 'east of the river');
    assert.ok(!o.exits.some((e) => Math.hypot((e.x0 + e.x1) / 2 - tithebarn[0], (e.y0 + e.y1) / 2 - tithebarn[1]) < 8), 'the barn itself is not a door');
    const label = o.labels.find((l) => l.text === 'Hollin Ford Barn');
    assert.ok(label && Math.hypot(label.x - tithebarn[0], label.y - tithebarn[1]) < 8, 'its label on the barn');
    assert.ok(Math.hypot(tithebarn[0] - barn[0], tithebarn[1] - barn[1]) > 20, 'the barn stands off past the fen');
    const back = o.arrivals.hollin_ford_barn; assert.ok(isWalkable(o, back.x, back.y) && back.y < door.y0, 'back out onto the track, toward the road');
    // the barn's piece, once its art is baked (envfoot.js): placed and walled, as a building is
    const s = o.structs.find((q) => q.id === 'greenwood_tithebarn_1');
    if (s) { let shut = 0; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (!isWalkable(o, s.x + dx, s.y + dy)) shut++; assert.ok(shut >= 10, `blocked (${shut} of 25)`); }
  }
});
