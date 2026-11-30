// The Pilgrims' Stair (docs/heights-plan.md §3–§4, H2): the Heights' first band, 61–64, and it climbs. The prototype made
// its first floor, the Lower Stair (the First Turn's foes the Stair's own, the shrine and the Cloud Ledge a level up, the
// Cloud Ledge's way on the steps cut up the rock); the Upper Stair its second, on the pass kit, the Redhand turning on its
// Bell Ledge, Deacon Sumner (the Cult's rearguard) on the Last Ledge with the cornice under him. Its door at the Frozen
// Hospice's north-east gate; its words up, not down; the Hospice's yard camp; Prior Anselm and Sister Hild; Act VI's two
// chapters. (The prototype's own checks moved here from test/pass.test.mjs with it.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSim } from '../src/sim/core.js';
import { SITES, levelBand, bossAt, siteOpen, familyAt, climbs, floorWords } from '../src/sim/sites.js';
import { PLANS, checkPlan } from '../src/sim/plans.js';
import { ENEMIES, FAMILIES, BOSSES, BOSS_TUNE, ALLY_BANDS, CORNICE_S, CORNICE_WIND, CORNICE_N, CORNICE_LEN, CORNICE_DOWN, CORNICE_HURT } from '../src/sim/battle.js';
import { statsFor } from '../src/sim/party.js';
import { QUESTS, QS } from '../src/sim/quests.js';
import { PAR } from '../src/sim/stars.js';
import { HEIRLOOMS, starterKit } from '../src/sim/items.js';
import { createWorld, isWalkable, FLAT_PROPS, DRESS_PIECES, CORNICE_DEEP, gateShutOf } from '../src/sim/world.js';
import { dressingFaults } from '../src/sim/keepclear.js';
import { lineRuns } from '../src/sim/dresslines.js';
import { autoAllocate } from '../src/sim/attributes.js';
import { HEIGHTS } from '../src/sim/outdoor.js';
import { CAMP_BY, campsOf } from '../src/sim/camps.js';
import { NPCS } from '../src/sim/npcs.js';

const SEEDS = [1, 2, 3, 20260807, 617082301];
const up = (sim) => { const s = sim.world.stairsAt, p = sim.state.player; p.x = p.px = s.x + 0.5; p.y = p.py = s.y + 1.5; sim.commands.push({ type: 'harvest', tx: s.x, ty: s.y }); sim.tick(); };
const kindsIn = (w, part) => {
  const r = w.level.rooms.find((q) => q.part === part), out = {};
  for (const [k, kind] of w.props) { const c = w.level.cells.get(k); if (c && c.room === r.id && kind !== 'block') out[kind] = (out[kind] || 0) + 1; }
  return out;
};
/** a company at a level on a floor of the Stair, the hero in a room's middle (open floor, no prop) @param {number} floor 1 or 2 */
function inRoom(floor, part, lv, { seed = 20260807, party = true } = {}) {
  const sim = createSim(seed, undefined, { scene: 'dungeon', site: 'pilgrims_stair' });
  const H = sim.state.party[0]; H.level = lv; H.attrs = null; autoAllocate(H); H.gear = starterKit(H); H.hp = statsFor(H).maxHp;
  if (!party) sim.state.party.length = 1;
  sim.tick(); if (floor === 2) up(sim);
  const L = sim.world.level, r = L.rooms.find((q) => q.part === part), p = sim.state.player;
  let best = null, bd = 1e9;
  for (const [k, c] of L.cells) { if (c.kind !== 'floor' || c.room !== r.id) continue; const [x, y] = k.split(',').map(Number), d = Math.hypot(x - r.cx, y - r.cy) + (sim.world.props.has(k) ? 99 : 0); if (d < bd && isWalkable(sim.world, x + 0.5, y + 0.5)) { bd = d; best = [x, y]; } }
  p.x = p.px = best[0] + 0.5; p.y = p.py = best[1] + 0.5;
  return { sim, H, r };
}

test('the Stair: un-parked, a band of four that climbs; the Lower Stair then the Upper Stair, the rearguard on the Last Ledge', () => {
  const S = SITES.pilgrims_stair, P = PLANS.pilgrims_stair;
  assert.ok(S.band && S.plan && !S.parked && !S.flat && S.climb); assert.equal(S.region, 'heights');
  assert.equal(S.base, 61); assert.equal(S.perFloor, 2); assert.equal(S.floors, 2); assert.equal(S.span, 4);
  assert.equal(levelBand('pilgrims_stair'), '61–64'); assert.ok(siteOpen('pilgrims_stair', []));
  assert.deepEqual(S.families, ['stair', 'upper']); assert.deepEqual(S.bosses, { 2: 'rearguard' }); assert.equal(bossAt('pilgrims_stair', 1), 'rearguard'); assert.equal(bossAt('pilgrims_stair', 0), null);
  assert.deepEqual(checkPlan(P), []);
  assert.deepEqual(P.floors.map((f) => f.spaces.map((s) => [s.id, s.role, s.lv])), [
    [['the_stair_foot', 'entrance', 0], ['the_first_turn', 'room', 0], ['the_wayside_shrine', 'offshoot', 1], ['the_red_gully', 'room', 0], ['the_cloud_ledge', 'descent', 1]],
    [['the_switchbacks', 'entrance', 2], ['the_bell_ledge', 'room', 2], ['the_pilgrims_cache', 'offshoot', 3], ['the_long_bridge', 'room', 2], ['the_last_ledge', 'end', 3]]]);
  const sp = (f, id) => P.floors[f].spaces.find((s) => s.id === id);
  assert.equal(sp(0, 'the_first_turn').foes, 'stair', 'the First Turn the Stair\'s own'); assert.equal(sp(1, 'the_bell_ledge').allies, 'redhand'); assert.equal(sp(1, 'the_last_ledge').boss, 'rearguard');
  assert.deepEqual(P.floors.map((f) => [...new Set(f.spaces.map((s) => s.kit))].sort()), [['gully', 'pass'], ['gully', 'pass']]); assert.equal(sp(1, 'the_pilgrims_cache').kit, 'gully');
  assert.deepEqual(P.floors[0].halls.filter((h) => h.bridge).map((h) => [h.to, h.bridge]), [['the_red_gully', 'river'], ['the_cloud_ledge', 'cloud']], 'floor 1: over the river, over the cloud');
  assert.deepEqual(P.floors[1].halls.filter((h) => h.bridge).map((h) => [h.to, h.bridge]), [['the_long_bridge', 'cloud']], 'floor 2: the Long Bridge\'s');
  for (const [part, d] of [['the_cloud_ledge', 0], ['the_switchbacks', 1]]) assert.ok(P.floors[d].spaces.find((s) => s.id === part).dress.includes('cut_stair'), part);
  for (const k of ['bell_post', 'cornice']) assert.ok(DRESS_PIECES.has(k), k);
  assert.ok(FLAT_PROPS.has('cornice'), 'the cornice is stood on');
  assert.deepEqual(PAR.pilgrims_stair, [9, 14]);
});

test('its foes and families: frost revenants (undead), snow-wolves, the inner priests, the zealots; the stair below, the upper above', () => {
  for (const [k, like] of [['revenant', 'warrior'], ['snowwolf', 'wolf'], ['inner_priest', 'furnacepriest'], ['zealot', 'harvester']]) {
    assert.ok(ENEMIES[k], k); for (const f of ['hp', 'atk', 'def', 'interval', 'range', 'speed', 'xp']) assert.equal(ENEMIES[k][f], ENEMIES[like][f], `${k} ${f} as the ${like}'s`);
  }
  assert.equal(ENEMIES.inner_priest.bolt, 'fire'); assert.ok(!ENEMIES.zealot.bolt);
  assert.deepEqual(FAMILIES.stair, { ...FAMILIES.stair, melee: ['revenant', 'snowwolf'], ranged: ['inner_priest', 'inner_priest'], elite: 'zealot' });
  assert.deepEqual(FAMILIES.upper, { ...FAMILIES.upper, melee: ['revenant', 'zealot'], ranged: ['inner_priest', 'inner_priest'], elite: 'zealot' });
  for (const F of [FAMILIES.stair, FAMILIES.upper]) { assert.ok(F.undead('revenant')); for (const k of ['snowwolf', 'inner_priest', 'zealot']) assert.ok(!F.undead(k), k); }
  assert.equal(familyAt('pilgrims_stair', 0), 'stair'); assert.equal(familyAt('pilgrims_stair', 1), 'upper');
  const B = BOSSES.rearguard;
  assert.equal(B.name, 'Deacon Sumner'); assert.equal(B.like, 'inner_priest'); assert.equal(B.mech, 'cornice'); assert.deepEqual(B.escort, ['revenant', 'zealot']);
  assert.ok(BOSS_TUNE.by.rearguard); assert.equal(HEIRLOOMS[B.heirloom].name, "The Kindler's Note"); assert.equal(HEIRLOOMS[B.heirloom].base, 'charm');
  // a wave on the First Turn is the Stair's own
  const { sim } = inRoom(1, 'the_first_turn', 61);
  for (let i = 0; i < 20 * 6 && !(sim.world.enemies || []).length; i++) sim.tick();
  const kinds = (sim.world.enemies || []).map((e) => e.kind);
  assert.ok(kinds.length && kinds.every((k) => ['revenant', 'snowwolf', 'inner_priest', 'zealot'].includes(k)), `the Stair's: ${kinds}`);
  assert.ok(sim.world.enemies.filter((e) => e.kind === 'revenant').every((e) => e.undead));
});

test('both floors build the same on every seed: each room dressed as written, every space reached, the middles open, nothing on the stairs or in a doorway, nothing lined up', () => {
  for (const seed of SEEDS) for (const d of [0, 1]) {
    const w = createWorld(seed, undefined, d, 'pilgrims_stair'), L = w.level;
    assert.ok(w.climb, 'a climbing floor');
    assert.deepEqual(L.rooms.map((r) => r.part), PLANS.pilgrims_stair.floors[d].spaces.map((s) => s.id));
    assert.deepEqual([...w.roomLevels.values()], d ? [0, 63, 64, 63, 64] : [0, 61, 62, 61, 62], `floor ${d + 1}'s levels`);
    if (d === 0) {
      assert.equal(kindsIn(w, 'the_red_gully').pass_icefall, 1, `seed ${seed}: the gully's frozen fall`);
      assert.equal(kindsIn(w, 'the_wayside_shrine').pass_shrine, 1, `seed ${seed}: the shrine`);
      assert.ok((kindsIn(w, 'the_first_turn').pass_ice || 0) >= 12, `seed ${seed}: the First Turn's frozen pool`);
      for (const part of ['the_first_turn', 'the_cloud_ledge', 'the_red_gully']) assert.ok(kindsIn(w, part).pass_crystals >= 1 && kindsIn(w, part).pass_pine >= 1, `seed ${seed}: ${part}'s crystals and pines`);
      assert.ok(kindsIn(w, 'the_stair_foot').pass_post >= 2 && kindsIn(w, 'the_stair_foot').pass_cairn >= 1, `seed ${seed}: the pilgrims' posts and cairns`);
      // the way on: the cut steps up the rock at the Cloud Ledge's back (the stairs' struct's look), the way back the plain stair
      const dn = w.structs.find((s) => s.id === 'stairsdown_0'), upS = w.structs.find((s) => s.id.startsWith('stairsup'));
      assert.equal(dn.look, 'cut_stair'); assert.equal(upS.look, undefined);
      const C = L.descentRoom; assert.equal(C.part, 'the_cloud_ledge'); assert.ok(w.stairwell.y0 - C.y0 <= 8, 'against the ledge\'s back');
    } else {
      assert.equal(w.stairwell, undefined, 'the last floor: no way on'); assert.equal(w.structs.find((s) => s.id.startsWith('stairsup')).look, 'cut_stair', 'the way back down, the cut steps');
      assert.equal(kindsIn(w, 'the_bell_ledge').bell_post, 1, `seed ${seed}: the bell`);
      assert.ok(kindsIn(w, 'the_pilgrims_cache').chest >= 1, `seed ${seed}: the cache's chest`);
      assert.equal(kindsIn(w, 'the_last_ledge').pass_shrine, 1);
      // the cornice: the Last Ledge's south and east rows, CORNICE_DEEP deep, all but a doorway's mouth; nowhere else
      const r = L.rooms.find((q) => q.part === 'the_last_ledge'); let n = 0;
      for (const [k, kind] of w.props) {
        if (kind !== 'cornice') continue; n++;
        const [x, y] = k.split(',').map(Number), c = L.cells.get(k);
        assert.equal(c.room, r.id); assert.ok(y > r.y1 - CORNICE_DEEP || x > r.x1 - CORNICE_DEEP, `${k} on the edge`);
      }
      assert.ok(n >= 180, `${n} tiles of cornice`);
    }
    for (const q of L.rooms.filter((o) => o.family && o !== L.entrance)) {
      let solid = 0, cells = 0, mid = 0;
      for (const [k, c] of L.cells) {
        if (c.kind !== 'floor' || c.room !== q.id) continue;
        const [x, y] = k.split(',').map(Number), p = w.props.get(k), blocks = !!p && !FLAT_PROPS.has(p) && p !== 'stairwell' && p !== 'stairs';
        cells++; if (blocks) solid++;
        if (blocks && Math.abs(x - q.cx) <= q.rw * 0.4 && Math.abs(y - q.cy) <= q.rh * 0.4) mid++;
      }
      assert.equal(mid, 0, `seed ${seed} floor ${d + 1}: ${q.name}'s middle is open`);
      assert.ok(solid / cells < 0.15, `seed ${seed} floor ${d + 1}: ${q.name} ${(100 * solid / cells).toFixed(0)} %`);
    }
    assert.deepEqual(dressingFaults(w), [], `seed ${seed} floor ${d + 1}`);
    assert.deepEqual(lineRuns([...w.props].map(([k, kind]) => { const [x, y] = k.split(',').map(Number); return { kind, x, y }; })), [], `seed ${seed} floor ${d + 1}: nothing lined up`);
    const K = (x, y) => `${x},${y}`, s = [Math.floor(L.spawn.x), Math.floor(L.spawn.y)], seen = new Set([K(...s)]), q = [s], reached = new Set();
    while (q.length) {
      const [x, y] = q.pop(), c = L.cells.get(K(x, y)); if (c && c.room >= 0) reached.add(c.room);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = K(x + dx, y + dy); if (!seen.has(k) && isWalkable(w, x + dx + 0.5, y + dy + 0.5)) { seen.add(k); q.push([x + dx, y + dy]); } }
    }
    assert.equal(reached.size, L.rooms.length, `seed ${seed} floor ${d + 1}: every space reached`);
  }
});

test('its door at the Frozen Hospice\'s north-east gate, off the track to the Lip: in, up the cut steps, back down, out by the Hospice', () => {
  const sim = createSim(7, undefined, { scene: 'overland', region: 'heights' }); sim.tick();
  const door = sim.world.exits.find((e) => e.site === 'pilgrims_stair'), p = sim.state.player;
  assert.ok(door && Math.hypot((door.x0 + door.x1) / 2 - HEIGHTS.hospice[0], (door.y0 + door.y1) / 2 - HEIGHTS.hospice[1]) < 26, 'at the Hospice');
  assert.ok((door.y0 + door.y1) / 2 < HEIGHTS.hospice[1] && (door.x0 + door.x1) / 2 > HEIGHTS.hospice[0], 'its north-east');
  const track = sim.world.roads.find((r) => r.surface === 'track' && r.pts.some(([x, y]) => Math.hypot(x - HEIGHTS.lip[0], y - HEIGHTS.lip[1]) < 8));
  for (let i = 0; i + 1 < track.pts.length; i++) for (let t = 0; t <= 20; t++) {
    const x = track.pts[i][0] + (track.pts[i + 1][0] - track.pts[i][0]) * t / 20, y = track.pts[i][1] + (track.pts[i + 1][1] - track.pts[i][1]) * t / 20;
    assert.ok(!(x >= door.x0 && x < door.x1 && y >= door.y0 && y < door.y1), `the track to the Lip at ${x.toFixed(1)},${y.toFixed(1)} runs through the door`);
  }
  const back = sim.world.arrivals.pilgrims_stair; assert.ok(isWalkable(sim.world, back.x, back.y)); assert.ok(!(back.x >= door.x0 && back.x < door.x1 && back.y >= door.y0 && back.y < door.y1), 'off the door');
  p.x = p.px = (door.x0 + door.x1) / 2; p.y = p.py = (door.y0 + door.y1) / 2; sim.tick();
  assert.equal(sim.world.site, 'pilgrims_stair'); assert.equal(sim.state.depth, 0);
  up(sim); assert.equal(sim.state.depth, 1, 'up the cut steps to the Upper Stair'); assert.equal(sim.world.level.entrance.part, 'the_switchbacks');
  p.x = p.px = sim.world.exitAt.x; p.y = p.py = sim.world.exitAt.y; sim.tick(); assert.equal(sim.state.depth, 0, 'back down');
  p.x = p.px = sim.world.exitAt.x; p.y = p.py = sim.world.exitAt.y; sim.tick();
  assert.equal(sim.world.kind, 'overland'); assert.ok(Math.hypot(p.x - back.x, p.y - back.y) < 1, 'out by the Hospice');
});

test('the climb\'s words: the way on says Climb, to floor 2; the way back down says so; every other site still goes down', () => {
  assert.ok(climbs('pilgrims_stair')); assert.ok(!climbs('root_granary')); assert.ok(!climbs(null));
  assert.deepEqual([floorWords('pilgrims_stair').floor, floorWords('pilgrims_stair').on, floorWords('pilgrims_stair').up], ['floor', 'Climb', true]);
  assert.deepEqual([floorWords('root_granary').floor, floorWords('root_granary').on, floorWords('root_granary').up], ['depth', 'Stairs down', false]);
  const sim = createSim(20260807, undefined, { scene: 'dungeon', site: 'pilgrims_stair' }); sim.tick();
  const openAll = (s) => { for (const r of s.world.level.rooms) s.world.discovered.add(r.id); for (const g of s.world.gates || []) s.state.gates.add(g.id); s.world.gateShut = gateShutOf(s.world.gates, () => true); };   // (every room seen, every gate won)
  openAll(sim);
  const rows = sim.destinations(), on = rows.find((o) => o.id === 'stairs-down');
  assert.equal(on.label, 'Climb'); assert.match(on.sub, /^to floor 2 · \d+ steps/); assert.equal(on.icon, 'exit');
  assert.ok(!rows.some((o) => /down/i.test(o.label + ' ' + (o.sub || '')) && o.id !== 'exit'), 'nothing on the first floor says down');
  up(sim); openAll(sim);
  const back = sim.destinations().find((o) => o.id === 'exit'), last = sim.destinations().find((o) => o.id === 'last-hall');
  assert.equal(back.label, 'Steps down'); assert.match(back.sub, /^to floor 1 /); assert.equal(back.icon, 'down');
  assert.match(last.sub, /no way on up/);
  const R = createSim(20260807, undefined, { scene: 'dungeon', site: 'root_granary' }); R.tick(); openAll(R);
  const d = R.destinations().find((o) => o.id === 'stairs-down'); assert.equal(d.label, 'Stairs down'); assert.match(d.sub, /^to depth 2 /);
  assert.ok(!R.world.climb);
});

test('the cornice: every CORNICE_S s two stretches of the Last Ledge\'s edge told CORNICE_WIND s, then the snow goes: whoever\'s on one knocked down and struck', () => {
  assert.deepEqual([CORNICE_S, CORNICE_WIND, CORNICE_N, CORNICE_DOWN], [11, 2, 2, 1.5]);
  const { sim, H, r } = inRoom(2, 'the_last_ledge', 64, { party: false });
  const max = statsFor(H).maxHp;
  H.hp = max * 50;   // (a hero who'll stand through it: the test is the mechanic, not the fight)
  const p = sim.state.player, told = [], landed = [], tells = [];
  sim.bus.on('bossCornice', (e) => (e.coming ? told : e.landed ? landed : []).push({ ...e, t: sim.state.t }));
  sim.bus.on('tell', (e) => { if (e.kind === 'cornice') tells.push(e); });
  for (let i = 0; i < 20 * 4 && !(sim.world.enemies || []).some((e) => e.boss === 'rearguard'); i++) sim.tick();
  const B = sim.world.enemies.find((e) => e.boss === 'rearguard'); assert.ok(B, 'Deacon Sumner in his hall');
  // the hero stands still on the cornice, the boss's blows and his men's held off, until the first's told
  for (const e of sim.world.enemies) { e.atk = 0; if (!e.boss) e.hp = 1e9; }
  const edge = [...sim.world.props].filter(([k, v]) => v === 'cornice' && sim.world.level.cells.get(k).room === r.id).map(([k]) => k.split(',').map(Number));
  const [cx, cy] = edge.reduce((a, c) => (Math.hypot(c[0] - r.cx, c[1] - r.y1) < Math.hypot(a[0] - r.cx, a[1] - r.y1) ? c : a));
  const hold = () => { p.x = p.px = cx + 0.5; p.y = p.py = cy - 1.5; p.steer = 0; };   // (on the lip, a step in from its outer row)
  for (let i = 0; i < 20 * (CORNICE_S + 1) && !told.length; i++) { hold(); sim.commands.push({ type: 'move', x: 0, y: 0 }); sim.tick(); }
  assert.equal(told.length, 1, 'told'); const T = told[0];
  assert.equal(T.id, 'rearguard'); assert.equal(T.wind, CORNICE_WIND); assert.equal(T.spans.length, CORNICE_N); assert.equal(tells.length, CORNICE_N, 'a tell each');
  for (const s of T.spans) {
    assert.ok(Math.max(s.x1 - s.x0, s.y1 - s.y0) === CORNICE_LEN, `a run ${CORNICE_LEN} long: ${JSON.stringify(s)}`);
    let on = 0, all = 0; for (let y = s.y0; y < s.y1; y++) for (let x = s.x0; x < s.x1; x++) { all++; if (sim.world.props.get(`${x},${y}`) === 'cornice') on++; }
    assert.ok(on / all >= 0.75, 'along the cornice');
  }
  const S0 = T.spans[0]; assert.ok(p.x >= S0.x0 && p.x < S0.x1 && p.y >= S0.y0 && p.y < S0.y1, 'the first under the hero, who stands on the edge');
  const hp0 = H.hp;
  // the hero holds still on it (as one who doesn't step off would): the snow goes
  for (let i = 0; i < 20 * (CORNICE_WIND + 0.2) && !landed.length; i++) { hold(); sim.tick(); }
  assert.equal(landed.length, 1, 'landed'); assert.ok(landed[0].t - T.t >= CORNICE_WIND - 0.06 && landed[0].t - T.t <= CORNICE_WIND + 0.1, `${(landed[0].t - T.t).toFixed(2)} s after`);
  assert.deepEqual(landed[0].tids, [H.id], 'the hero knocked down'); assert.deepEqual(landed[0].spans, T.spans);
  assert.ok(H.knocked > CORNICE_DOWN - 0.1, `knocked ${H.knocked}`);
  assert.ok(hp0 - H.hp >= Math.round(max * CORNICE_HURT) - 1, `struck ${hp0 - H.hp} of ${max}`);
  // down: no step while it lasts; up after it
  const x0 = p.x; for (let i = 0; i < 10; i++) { sim.commands.push({ type: 'move', x: -1, y: -1 }); sim.tick(); }
  assert.ok(Math.abs(p.x - x0) < 0.01, 'held where it fell'); assert.ok(H.knocked > 0);
  for (let i = 0; i < 20 * 1.2; i++) sim.tick(); assert.equal(H.knocked, 0, 'up again');
  // off the edge the next time: told, but nobody on it
  const far = () => { p.x = p.px = r.cx + 0.5; p.y = p.py = r.cy + 0.5 - 8; };
  for (let i = 0; i < 20 * (CORNICE_S + 3) && landed.length < 2; i++) { far(); sim.tick(); }
  assert.equal(landed.length, 2); assert.deepEqual(landed[1].tids, [], 'nobody on it, nobody down');
});

test('the Redhand on the Bell Ledge: two crossbows turn and fight beside the company, told once; they stay when the fight is walked out of', () => {
  const A = ALLY_BANDS.redhand; assert.deepEqual(A.cls, ['rogue', 'rogue']); assert.equal(A.weapon, 'heavybow'); assert.equal(A.event, 'redhandTurn'); assert.equal(A.actor, 'redhand_crossbow');
  assert.ok(NPCS.nan_ruddock.flags.includes('redhand_turned'));
  const { sim, r } = inRoom(2, 'the_bell_ledge', 63), turned = [], ally = [];
  sim.bus.on('redhandTurn', (e) => turned.push(e)); sim.bus.on('combat', (c) => { if (c.t === 'hit' && !c.party && c.src === 'redhand_crossbow') ally.push(c); });
  for (let i = 0; i < 20 * 40; i++) sim.tick();
  assert.equal(turned.length, 1); assert.equal(turned[0].room, 'the_bell_ledge'); assert.equal(turned[0].id, r.id); assert.ok(turned[0].first); assert.equal(turned[0].ids.length, 2);
  assert.ok(sim.state.flags.redhand_turned, 'the flag Nan\'s Ink reads');
  const al = sim.world.allies; assert.equal(al.length, 2); assert.ok(al.every((m) => m.ally && m.redhand && m.cls === 'rogue' && m.gear.weapon.base === 'heavybow' && m.actor === 'redhand_crossbow'));
  assert.ok(al.every((m) => m.level === 63), 'at the room\'s level');
  assert.ok(ally.length >= 5, `their bolts land: ${ally.length}`);
  assert.ok(!sim.state.party.some((m) => m.redhand), 'not in the company: no XP share, nothing saved');
  // walked out: the fight ends, they stay where they held; back in, theirs again, not told again
  const p = sim.state.player, out = sim.world.level.entrance; p.x = p.px = out.cx + 0.5; p.y = p.py = out.cy + 0.5;
  for (let i = 0; i < 40 && sim.battle; i++) sim.tick();
  assert.ok(!sim.battle, 'out of the fight'); assert.equal(sim.world.allies.length, 2, 'still on the ledge');
  p.x = p.px = r.cx + 0.5; p.y = p.py = r.cy + 0.5; for (let i = 0; i < 20 * 3; i++) sim.tick();
  assert.equal(turned.length, 1, 'told once a visit'); assert.ok(sim.battle && sim.battle.allies && sim.battle.allies.length === 2);
  // nowhere else: the Long Bridge's fight is the company's own
  const { sim: s2 } = inRoom(2, 'the_long_bridge', 63), t2 = []; s2.bus.on('redhandTurn', (e) => t2.push(e));
  for (let i = 0; i < 20 * 5; i++) s2.tick();
  assert.equal(t2.length, 0); assert.ok(s2.battle && !s2.battle.allies);
});

test('the Hospice\'s yard: the Cult\'s camp at 61, zealots and an inner priest round the dray, clear of the door and the arrivals', () => {
  const C = CAMP_BY.hospice_yard; assert.ok(C && C.region === 'heights' && C.kind === 'camp'); assert.equal(C.level, 61);
  assert.deepEqual(C.band, ['zealot', 'inner_priest', 'zealot']); assert.ok(C.dress.some(([k]) => k === 'cart'), 'the vessel\'s dray');
  assert.ok(campsOf('heights').includes(C));
  const sim = createSim(20260807, undefined, { scene: 'overland', region: 'heights' }); sim.tick();
  const door = sim.world.exits.find((e) => e.site === 'pilgrims_stair');
  for (const [x, y] of [[(door.x0 + door.x1) / 2, (door.y0 + door.y1) / 2], [sim.world.arrivals.pilgrims_stair.x, sim.world.arrivals.pilgrims_stair.y], [sim.world.arrivals.hospice.x, sim.world.arrivals.hospice.y]]) assert.ok(Math.hypot(x - C.x, y - C.y) > C.reach, `${x},${y} outside its reach`);
  assert.ok(Math.hypot(C.x - HEIGHTS.hospice[0], C.y - HEIGHTS.hospice[1]) < 50, 'by the Hospice');
  // broken by the right party at its level: counted for The Frozen Hospice
  sim.state.quests.ch5_paid_in_full = { st: QS.DONE, step: 1, n: [1] }; sim.quests.begin('ch6_the_frozen_hospice');
  const H = sim.state.party[0]; H.level = 61; H.attrs = null; autoAllocate(H); H.gear = starterKit(H); H.hp = statsFor(H).maxHp;
  const p = sim.state.player; p.x = p.px = C.x - C.reach + 0.5; p.y = p.py = C.y; sim.tick();
  assert.ok(sim.battle && sim.battle.camp === C, 'in reach: the fight is on');
  const living = () => (sim.world.enemies || []).filter((e) => !e.idle && !e.dead && e.hp > 0);
  assert.equal(living().length, 3); assert.ok(living().every((e) => e.kind === 'zealot' || e.kind === 'inner_priest'), 'its band (an elite fill\'s last a zealot too, the family\'s)');
  assert.ok(living().every((e) => e.lvl === 61), 'at 61');
  let cleared = 0; sim.bus.on('campCleared', (e) => { if (e.id === 'hospice_yard') cleared++; });
  for (let i = 0; i < 20 * 60 && !cleared; i++) { for (const e of living()) e.hp = Math.min(e.hp, 1); for (const m of sim.state.party) m.hp = 9999; sim.tick(); }
  assert.ok(cleared, 'broken'); assert.equal(sim.state.quests.ch6_the_frozen_hospice.st, QS.READY, 'the chapter\'s step done: back to Sister Hild');
});

test('Act VI\'s two chapters: The Frozen Hospice (Prior Anselm\'s, Sister Hild\'s to take in), then The Pilgrims\' Stair (Hild\'s): up into the Upper Stair, the rearguard down', () => {
  const F = QUESTS.ch6_the_frozen_hospice, P = QUESTS.ch6_the_pilgrims_stair;
  assert.deepEqual([F.kind, F.giver, F.turnin, F.region, F.level, F.after], ['chapter', 'prior_anselm', 'sister_hild', 'heights', [60, 75], ['ch5_paid_in_full']]);
  assert.deepEqual(F.steps.map((s) => s.id), ['yard']); assert.deepEqual(F.steps[0].objectives, [{ type: 'camp', camp: 'hospice_yard', count: 1 }]);
  assert.deepEqual([P.kind, P.giver, P.turnin, P.region, P.level, P.after], ['chapter', 'sister_hild', undefined, 'heights', [62, 75], ['ch6_the_frozen_hospice']]);
  assert.deepEqual(P.steps.map((s) => s.id), ['upper', 'rearguard']);
  assert.deepEqual(P.steps[0].objectives, [{ type: 'reach', site: 'pilgrims_stair', count: 2 }]); assert.deepEqual(P.steps[1].objectives, [{ type: 'boss', site: 'pilgrims_stair', boss: 'rearguard', count: 1 }]);
  assert.deepEqual([F.rewards, P.rewards], [{ share: 0.45, lv: 61, gold: 1340 }, { share: 0.5, lv: 64, gold: 1440 }]);
  // the people: Anselm at Frosthold's chapel; Hild out at the Hospice once the Heights open
  assert.deepEqual(NPCS.prior_anselm.spots[0][0], 'temple'); assert.deepEqual(NPCS.prior_anselm.flags, ['met_anselm']);
  assert.deepEqual(NPCS.sister_hild.afield, { region: 'heights', at: NPCS.sister_hild.afield.at, after: 'ch5_paid_in_full', place: 'the Frozen Hospice' }); assert.deepEqual(NPCS.sister_hild.kin, ['brannoc']);
  const land = (done) => { const s = createSim(20260807, undefined, { scene: 'overland', region: 'heights' }); if (done) s.state.quests.ch5_paid_in_full = { st: QS.DONE, step: 1, n: [1] }; const b = createSim(20260807, undefined, { scene: 'overland', region: 'heights' }); b.restore(JSON.parse(JSON.stringify(s.snapshot()))); b.tick(); return b; };
  assert.ok(!land(false).world.npcs.some((n) => n.id === 'sister_hild'));
  const h = land(true).world.npcs.find((n) => n.id === 'sister_hild'); assert.ok(h && Math.hypot(h.x - HEIGHTS.hospice[0], h.y - HEIGHTS.hospice[1]) < 14, 'at the Hospice');
  // The Pilgrims' Stair's steps: up the cut steps, then Deacon Sumner's fall
  const sim = createSim(20260807, undefined, { scene: 'dungeon', site: 'pilgrims_stair' }); sim.tick();
  sim.state.quests.ch6_the_pilgrims_stair = { st: QS.ACTIVE, step: 0, n: [0] };
  up(sim); assert.equal(sim.state.quests.ch6_the_pilgrims_stair.step, 1, 'into the Upper Stair');
  sim.bus.emit('bossDown', { id: 'rearguard', first: true }); assert.equal(sim.state.quests.ch6_the_pilgrims_stair.st, QS.READY);
});
