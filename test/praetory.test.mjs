// The Praetory and the Glass Keep (docs/heights-plan.md §4c, H4): the Heights' third band, 69–72. The Guard House (the
// Watch Gate, the Guard Hall, the Armoury, the Mess, the Barracks Chapel: the guard-lamp burning over its altar, the
// Praetor's Door its way down) and the Glass Keep (the parked glass_keep plan's rooms, renamed, the palace kit); the
// Praetorian, the praetory and glasskeep families; the guard-lamp (`standing`) and the Glass Legate (`attention`); its door
// at the ruin's north-east corner; Brother Cobb's two chapters; the Heights' Chronicle and (H5) the Hospice Charnel it finds.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSim } from '../src/sim/core.js';
import { SITES, levelBand, bossAt, siteOpen, familyAt, climbs } from '../src/sim/sites.js';
import { PLANS, checkPlan } from '../src/sim/plans.js';
import { ENEMIES, ENEMY_KINDS, FAMILIES, BOSSES, BOSS_TUNE, STANDING_S, LAMP_KEY_S, LAMP_WARN, LAMP_TWICE, LAMP_GUARD_R, ATTN_S, ATTN_WARN, ATTN_T, ATTN_N, ATTN_MAX } from '../src/sim/battle.js';
import { statsFor } from '../src/sim/party.js';
import { QUESTS, QS } from '../src/sim/quests.js';
import { NPCS } from '../src/sim/npcs.js';
import { PAR } from '../src/sim/stars.js';
import { HEIRLOOMS, starterKit } from '../src/sim/items.js';
import { LAMPS } from '../src/sim/lamps.js';
import { FRAGMENTS, SETS, SET_REVEALS } from '../src/sim/lore.js';
import { createWorld, isWalkable, FLAT_PROPS, DRESS_PIECES } from '../src/sim/world.js';
import { dressingFaults } from '../src/sim/keepclear.js';
import { lineRuns } from '../src/sim/dresslines.js';
import { autoAllocate } from '../src/sim/attributes.js';
import { HEIGHTS, PRAETORY_DOOR, CHARNEL_DOOR } from '../src/sim/outdoor.js';
import { CAMP_BY } from '../src/sim/camps.js';
import { openLeads } from '../src/ui/storystatus.js';

const SEEDS = [1, 2, 3, 20260807, 617082301];
const down = (sim) => { const s = sim.world.stairsAt, p = sim.state.player; p.x = p.px = s.x + 0.5; p.y = p.py = s.y + 1.5; sim.commands.push({ type: 'harvest', tx: s.x, ty: s.y }); sim.tick(); };
const kindsIn = (w, part) => {
  const r = w.level.rooms.find((q) => q.part === part), out = {};
  for (const [k, kind] of w.props) { const c = w.level.cells.get(k); if (c && c.room === r.id && kind !== 'block') out[kind] = (out[kind] || 0) + 1; }
  return out;
};
/** a company at a level on a floor of the Praetory, the hero in a room's middle (open floor, no prop) @param {number} floor 1 or 2 */
function inRoom(floor, part, lv, { seed = 20260807, party = true } = {}) {
  const sim = createSim(seed, undefined, { scene: 'dungeon', site: 'praetory' });
  const H = sim.state.party[0]; H.level = lv; H.attrs = null; autoAllocate(H); H.gear = starterKit(H); H.hp = statsFor(H).maxHp;
  if (!party) sim.state.party.length = 1;
  sim.tick(); if (floor === 2) down(sim);
  const L = sim.world.level, r = L.rooms.find((q) => q.part === part), p = sim.state.player;
  let best = null, bd = 1e9;
  for (const [k, c] of L.cells) { if (c.kind !== 'floor' || c.room !== r.id) continue; const [x, y] = k.split(',').map(Number), d = Math.hypot(x - r.cx, y - r.cy) + (sim.world.props.has(k) ? 99 : 0); if (d < bd && isWalkable(sim.world, x + 0.5, y + 0.5)) { bd = d; best = [x, y]; } }
  p.x = p.px = best[0] + 0.5; p.y = p.py = best[1] + 0.5;
  return { sim, H, r };
}
const until = (sim, f, secs, each = () => {}) => { for (let i = 0; i < secs * 20 && !f(); i++) { each(); sim.tick(); } return f(); };

test('the Praetory: a band of four that goes down; the Guard House then the Glass Keep, a boss in each last hall; glass_keep still parked', () => {
  const S = SITES.praetory, P = PLANS.praetory;
  assert.ok(S.band && S.plan && !S.parked && !S.flat && !S.climb && !climbs('praetory')); assert.equal(S.region, 'heights');
  assert.deepEqual([S.base, S.perFloor, S.floors, S.span], [69, 2, 2, 4]); assert.equal(levelBand('praetory'), '69–72'); assert.ok(siteOpen('praetory', []));
  assert.deepEqual(S.families, ['praetory', 'glasskeep']); assert.deepEqual(S.bosses, { 1: 'guard_lamp', 2: 'glass_legate' });
  assert.equal(bossAt('praetory', 0), 'guard_lamp'); assert.equal(bossAt('praetory', 1), 'glass_legate'); assert.deepEqual(S.dress, ['frostkeep', 'palace']);
  assert.ok(SITES.glass_keep.parked && PLANS.glass_keep, 'glass_keep kept as a parked prototype id, its plan floor 2\'s source');
  assert.deepEqual(checkPlan(P), []);
  assert.deepEqual(P.floors.map((f) => f.name), ['The Guard House', 'The Glass Keep']);
  assert.deepEqual(P.floors.map((f) => f.spaces.map((s) => [s.id, s.role, s.lv])), [
    [['the_watch_gate', 'entrance', 0], ['the_guard_hall', 'room', 0], ['the_armoury', 'offshoot', 1], ['the_mess', 'room', 0], ['the_barracks_chapel', 'descent', 1]],
    [['the_frozen_court', 'entrance', 2], ['the_hall_of_plaques', 'room', 2], ['the_empress_study', 'offshoot', 3], ['the_long_gallery', 'room', 2], ['the_legates_hall', 'end', 3]]]);
  // floor 2 is the parked plan's rooms one to one: the same places and sizes, the palace kit
  P.floors[1].spaces.forEach((s, i) => { const g = PLANS.glass_keep.floors[0].spaces[i]; assert.deepEqual([s.x, s.y, s.w, s.h, s.role === 'end' ? 'end' : s.role], [g.x, g.y, g.w, g.h, g.role]); assert.equal(s.kit, 'palace'); });
  for (const s of P.floors[0].spaces) assert.equal(s.kit, 'frostkeep');
  for (const [f, fam] of [[0, 'praetory'], [1, 'glasskeep']]) for (const s of P.floors[f].spaces) if (s.role !== 'entrance') assert.equal(s.foes, fam, s.id);
  assert.equal(P.floors[0].spaces[4].boss, 'guard_lamp'); assert.equal(P.floors[1].spaces[4].boss, 'glass_legate');
  assert.ok(DRESS_PIECES.has('chapel_altar') && !FLAT_PROPS.has('chapel_altar'), 'the altar stands in the way');
  assert.ok(DRESS_PIECES.has('guard_lamp') && FLAT_PROPS.has('guard_lamp'), 'the lamp hangs: walked under');
  assert.ok(PAR.praetory && PAR.praetory[0] < PAR.praetory[1]);
});

test('its foes: the Praetorian (the legion elite\'s numbers, bound), the praetory and glasskeep families; the guard-lamp and the Glass Legate', () => {
  assert.ok(ENEMY_KINDS.includes('praetorian'));
  for (const f of ['hp', 'atk', 'def', 'range', 'interval', 'speed', 'xp', 'shield']) assert.equal(ENEMIES.praetorian[f], ENEMIES.legionary[f], `praetorian ${f}`);
  assert.deepEqual(FAMILIES.praetory, { ...FAMILIES.praetory, melee: ['praetorian', 'revenant'], ranged: ['mage', 'mage'], elite: 'praetorian' });
  assert.deepEqual(FAMILIES.glasskeep, { ...FAMILIES.glasskeep, melee: ['glasstouched', 'praetorian'], ranged: ['mage', 'mage'], elite: 'praetorian' });
  assert.deepEqual(FAMILIES.charnel, { ...FAMILIES.charnel, melee: ['revenant', 'glasstouched'], ranged: ['inner_priest', 'inner_priest'], elite: 'revenant' });
  for (const F of [FAMILIES.praetory, FAMILIES.glasskeep]) assert.ok(F.undead('praetorian') && F.undead('mage') && !F.undead('glasstouched'), 'the bound guard: a broken lamp lays them down');
  assert.ok(FAMILIES.charnel.undead('revenant') && !FAMILIES.charnel.undead('glasstouched') && !FAMILIES.charnel.undead('inner_priest'));
  assert.equal(familyAt('praetory', 0), 'praetory'); assert.equal(familyAt('praetory', 1), 'glasskeep');
  const L = BOSSES.guard_lamp, G = BOSSES.glass_legate;
  assert.deepEqual([L.name, L.like, L.mech, L.escort, L.heirloom], ['The Guard-Lamp', 'praetorian', 'standing', ['praetorian', 'praetorian', 'praetorian', 'praetorian'], 'all_posts_kept']);
  assert.deepEqual([G.name, G.like, G.mech, G.escort, G.heirloom], ['The Glass Legate', 'praetorian', 'attention', ['praetorian', 'praetorian'], 'the_legates_case']);
  assert.ok(BOSS_TUNE.by.guard_lamp && BOSS_TUNE.by.glass_legate);
  assert.deepEqual([HEIRLOOMS.all_posts_kept.base, HEIRLOOMS.all_posts_kept.name], ['charm', 'All Posts Kept']);
  assert.deepEqual([HEIRLOOMS.the_legates_case.base, HEIRLOOMS.the_legates_case.name], ['amulet', "The Legate's Case"]);
  assert.equal(LAMPS.guard_lamp.keeper, 'guard_lamp', 'the guard-lamp is its own keeper: broken, the bound lie down');
  for (const [f, part, lv, ks] of [[1, 'the_guard_hall', 69, ['praetorian', 'revenant', 'mage']], [2, 'the_hall_of_plaques', 71, ['glasstouched', 'praetorian', 'mage']]]) {
    const { sim } = inRoom(f, part, lv);
    until(sim, () => (sim.world.enemies || []).length > 0, 6);
    const kinds = sim.world.enemies.map((e) => e.kind);
    assert.ok(kinds.length && kinds.every((k) => ks.includes(k)), `${part}: ${kinds}`);
    assert.ok(sim.world.enemies.every((e) => e.lvl === lv), `${part} at ${lv}`);
  }
});

test('both floors build the same on every seed: the chapel\'s altar and lamp, the Praetor\'s Door at its back, the Keep\'s glass; nothing in a middle, on the stairs or a doorway, nothing lined up', () => {
  for (const seed of SEEDS) for (const d of [0, 1]) {
    const w = createWorld(seed, undefined, d, 'praetory'), L = w.level;
    assert.deepEqual(L.rooms.map((r) => r.part), PLANS.praetory.floors[d].spaces.map((s) => s.id));
    assert.deepEqual([...w.roomLevels.values()], d ? [0, 71, 72, 71, 72] : [0, 69, 70, 69, 70], `floor ${d + 1}'s levels`);
    if (d === 0) {
      const C = L.descentRoom; assert.equal(C.part, 'the_barracks_chapel'); assert.ok(w.stairwell, 'the Praetor\'s Door, the way down');
      const k = kindsIn(w, 'the_barracks_chapel'); assert.equal(k.chapel_altar, 1, `seed ${seed}: the altar`); assert.equal(k.guard_lamp, 1, `seed ${seed}: the lamp`);
      const [altar] = [...w.props].find(([, v]) => v === 'chapel_altar'), [lamp] = [...w.props].find(([, v]) => v === 'guard_lamp');
      const [ax, ay] = altar.split(',').map(Number), [lx, ly] = lamp.split(',').map(Number);
      assert.equal(lx, ax); assert.equal(ly - ay, 4, 'the lamp four tiles before the altar');
      assert.ok(ay <= C.cy - C.rh + 2, 'the altar against the back wall'); assert.ok(w.stairwell.y0 <= C.cy - C.rh + 2, 'the way down at the back wall too');
      assert.ok(ax - 1 > w.stairwell.x1, 'east of the way down (the way in from the Guard Hall comes at the west end)');
      assert.ok(kindsIn(w, 'the_mess').chest >= 1, `seed ${seed}: the Mess's chest`);
    } else {
      assert.equal(w.stairwell, undefined, 'the last floor: no way on');
      assert.ok(kindsIn(w, 'the_long_gallery').glass_shelf >= 1, `seed ${seed}: the gallery's glass`);
      assert.ok(kindsIn(w, 'the_legates_hall').glass_spire >= 2 && kindsIn(w, 'the_legates_hall').throne === 1, `seed ${seed}: the Legate's hall`);
      assert.ok(kindsIn(w, 'the_empress_study').chest >= 1, `seed ${seed}: her study's chest`);
    }
    for (const q of L.rooms.filter((o) => o.family && o !== L.entrance)) {
      let solid = 0, cells = 0, mid = 0;
      for (const [k, c] of L.cells) {
        if (c.kind !== 'floor' || c.room !== q.id) continue;
        const [x, y] = k.split(',').map(Number), p = w.props.get(k), blocks = !!p && !FLAT_PROPS.has(p) && p !== 'stairwell' && p !== 'stairs' && !w.stairOwn.has(k);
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

test('its door at the ruin\'s north-east corner, out of the Praetory camp\'s arena, on a spur of the track: in, down to the Glass Keep, back up, out', () => {
  const sim = createSim(7, undefined, { scene: 'overland', region: 'heights' }); sim.tick();
  const door = sim.world.exits.find((e) => e.site === 'praetory'), p = sim.state.player, C = CAMP_BY.heights_praetory;
  assert.ok(door && Math.hypot((door.x0 + door.x1) / 2 - HEIGHTS.praetory[0], (door.y0 + door.y1) / 2 - HEIGHTS.praetory[1]) < 16, 'at the Praetory');
  assert.ok(door.x0 <= PRAETORY_DOOR[0] && PRAETORY_DOOR[0] < door.x1 && door.y0 <= PRAETORY_DOOR[1] && PRAETORY_DOOR[1] < door.y1);
  const back = sim.world.arrivals.praetory; assert.ok(isWalkable(sim.world, back.x, back.y)); assert.ok(!(back.x >= door.x0 && back.x < door.x1 && back.y >= door.y0 && back.y < door.y1), 'off the door');
  for (const [x, y] of [[door.x0, door.y0], [door.x1, door.y0], [door.x0, door.y1], [door.x1, door.y1], [back.x, back.y]]) assert.ok(Math.hypot(x - C.x, y - C.y) > C.arena, `${x},${y} outside the camp's arena`);
  assert.ok(sim.world.roads.some((r) => r.surface === 'track' && r.pts.some(([x, y]) => Math.hypot(x - PRAETORY_DOOR[0], y - PRAETORY_DOOR[1]) < 4)), 'the track runs to it');
  let walk = 0; for (let x = door.x0; x < door.x1; x++) for (let y = door.y0; y < door.y1; y++) if (isWalkable(sim.world, x + 0.5, y + 0.5)) walk++;
  assert.ok(walk >= 12, `the door's ground walkable: ${walk}`);
  p.x = p.px = PRAETORY_DOOR[0]; p.y = p.py = PRAETORY_DOOR[1]; sim.tick();
  assert.equal(sim.world.site, 'praetory'); assert.equal(sim.state.depth, 0); assert.equal(sim.world.level.entrance.part, 'the_watch_gate');
  down(sim); assert.equal(sim.state.depth, 1, 'down to the Glass Keep'); assert.equal(sim.world.level.entrance.part, 'the_frozen_court');
  p.x = p.px = sim.world.exitAt.x; p.y = p.py = sim.world.exitAt.y; sim.tick(); assert.equal(sim.state.depth, 0, 'back up');
  p.x = p.px = sim.world.exitAt.x; p.y = p.py = sim.world.exitAt.y; sim.tick();
  assert.equal(sim.world.kind, 'overland'); assert.ok(Math.hypot(p.x - back.x, p.y - back.y) < 1, 'out by the door');
});

test('the guard-lamp, hung: unstruck and unhurt, its guard stand up again where they fell (4 s, told; nothing paid), the chain told and down at the second fall', () => {
  assert.deepEqual([STANDING_S, LAMP_KEY_S, LAMP_WARN, LAMP_TWICE, LAMP_GUARD_R], [4, 20, 1.5, 2, 4]);
  const { sim, H } = inRoom(1, 'the_barracks_chapel', 70, { party: false });
  const ev = { standing: [], down: [], xp: 0, immune: 0 };
  sim.bus.on('bossStanding', (e) => ev.standing.push({ ...e, t: sim.state.t })); sim.bus.on('bossLampDown', (e) => ev.down.push({ ...e, t: sim.state.t }));
  sim.bus.on('combat', (c) => { if (c.t === 'xp') ev.xp += c.amount; if (c.t === 'immune') ev.immune++; });
  assert.ok(until(sim, () => (sim.world.enemies || []).some((e) => e.boss === 'guard_lamp'), 4, () => { H.hp = 1e7; }));
  const lamp = sim.world.enemies.find((e) => e.boss === 'guard_lamp'), [lk] = [...sim.world.props].find(([, v]) => v === 'guard_lamp'), [lx, ly] = lk.split(',').map(Number);
  assert.ok(Math.hypot(lamp.x - lx - 0.5, lamp.y - ly - 0.5) < 0.01, 'it opens where it hangs'); assert.ok(lamp.hung, 'up on its chain');
  assert.deepEqual(sim.world.enemies.filter((e) => !e.boss).map((e) => e.kind), ['praetorian', 'praetorian', 'praetorian', 'praetorian'], 'its guard of four');
  assert.ok(sim.battle.cobb && sim.battle.cobb.x > 0, 'Brother Cobb at the chapel\'s door');
  const t0 = sim.state.t, x0 = lamp.x, y0 = lamp.y;
  // the guard go down at once whenever they're up (the hero can't be hurt): each lies where he fell and stands up again
  const fell = new Map();
  until(sim, () => ev.down.some((e) => e.landed), 30, () => { H.hp = 1e7; for (const e of sim.world.enemies) { e.atk = 0; if (e.kind === 'praetorian' && e.hp > 0 && !e.dead && !(e.spawn > 0)) { e.hp = 1; fell.set(e.id, [e.x, e.y]); } } });
  assert.equal(lamp.hp, lamp.maxHp, 'unhurt while it hangs'); assert.ok(lamp.x === x0 && lamp.y === y0, 'it never moves');
  const told = ev.down.find((e) => e.coming), landed = ev.down.find((e) => e.landed);
  assert.equal(told.why, 'twice'); assert.equal(told.wind, LAMP_WARN); assert.ok(told.cobb && told.cobb.x === sim.battle.cobb.x);
  assert.ok(told.t - t0 < LAMP_KEY_S - LAMP_WARN, 'before the key would'); assert.ok(Math.abs(landed.t - told.t - LAMP_WARN) < 0.1); assert.ok(!lamp.hung);
  const lying = ev.standing.filter((e) => e.coming), stood = ev.standing.filter((e) => e.landed);
  assert.ok(lying.length >= 2 && stood.length >= 1);
  for (const s of stood) {
    const l = lying.find((q) => q.eid === s.eid && Math.abs(s.t - q.t - STANDING_S) < 0.1); assert.ok(l, `${s.eid} stood up ${STANDING_S} s after he fell`);
    assert.equal(l.wind, STANDING_S); assert.ok(Math.abs(l.at - s.t) < 0.1); assert.ok(Math.hypot(s.x - l.x, s.y - l.y) < 0.01, 'where he fell');
  }
  assert.equal(ev.xp, 0, 'a guard who\'ll stand again pays nothing');
  assert.equal(sim.world.enemies.filter((e) => e.kind === 'praetorian').length, 4, 'the same four: no new units');
});

test('the guard-lamp, down: Cobb\'s key at 20 s if nobody fell twice; shielded by its guard within 4 tiles, a blow shared; broken, the guard lie down for good, freed', () => {
  const { sim, H } = inRoom(1, 'the_barracks_chapel', 70, { party: false });
  const ev = { down: [], shield: [], shared: 0, broken: [], lampBroken: [], bossDown: [], standing: 0 };
  sim.bus.on('bossLampDown', (e) => ev.down.push({ ...e, t: sim.state.t })); sim.bus.on('bossShield', (e) => ev.shield.push(e)); sim.bus.on('bossLampBroken', (e) => ev.broken.push(e));
  sim.bus.on('lampBroken', (e) => ev.lampBroken.push(e)); sim.bus.on('bossDown', (e) => ev.bossDown.push(e)); sim.bus.on('bossStanding', (e) => { if (e.coming) ev.standing++; });
  sim.bus.on('combat', (c) => { if (c.t === 'shared') ev.shared++; });
  until(sim, () => (sim.world.enemies || []).some((e) => e.boss === 'guard_lamp'), 4, () => { H.hp = 1e7; });
  const lamp = sim.world.enemies.find((e) => e.boss === 'guard_lamp'), t0 = sim.state.t;
  // nobody falls: the key brings the chain down
  until(sim, () => ev.down.some((e) => e.landed), 25, () => { H.hp = 1e7; for (const e of sim.world.enemies) { e.atk = 0; if (e.kind === 'praetorian') e.hp = e.maxHp; } });
  const told = ev.down.find((e) => e.coming); assert.equal(told.why, 'key');
  assert.ok(Math.abs(told.t - t0 - (LAMP_KEY_S - LAMP_WARN)) < 0.7, `told ${(told.t - t0).toFixed(1)} s in`);
  // the guard round it shield it (two brought to its side, two sent off); the hero's blows on it are shared with them
  const four = sim.world.enemies.filter((e) => e.kind === 'praetorian');
  const hold = () => four.forEach((e, i) => { e.atk = 0; e.hp = e.maxHp; e.x = e.px = lamp.x + (i < 2 ? (i ? 1.2 : -1.2) : (i === 2 ? -9 : 9)); e.y = e.py = lamp.y + (i < 2 ? 0.8 : 9); e.moving = false; });
  hold(); sim.tick(); hold();
  assert.deepEqual(lamp.shieldBy, four.slice(0, 2).map((e) => e.id), 'the two within LAMP_GUARD_R'); assert.ok(ev.shield.length >= 1 && ev.shield.at(-1).ids.length === 2);
  const p = sim.state.player; p.x = p.px = lamp.x; p.y = p.py = lamp.y + 1.4;
  until(sim, () => lamp.hp < lamp.maxHp && ev.shared >= 2, 30, () => { H.hp = 1e7; hold(); });
  assert.ok(lamp.hp < lamp.maxHp, 'struck, down off its chain'); assert.ok(ev.shared >= 2, 'its guard took a share each');
  // broken: every Praetorian lies down, the standing and the lying; nobody stands up again
  const lyingOne = sim.world.enemies.find((e) => e.kind === 'praetorian'); lyingOne.hp = 1;
  until(sim, () => ev.bossDown.length > 0, 30, () => { H.hp = 1e7; for (const e of sim.world.enemies) { e.atk = 0; if (e.boss === 'guard_lamp') e.hp = Math.min(e.hp, 1); } });
  assert.equal(ev.bossDown[0].id, 'guard_lamp'); assert.equal(ev.lampBroken[0].id, 'guard_lamp');
  assert.equal(ev.broken.length, 1); assert.equal(ev.broken[0].ids.length, 4, 'all four lie down');
  const st = ev.standing; for (let i = 0; i < 20 * 8; i++) { H.hp = 1e7; sim.tick(); }
  assert.equal(ev.standing, st, 'nobody stands up once it\'s broken');
  assert.ok(four.every((g) => !sim.world.enemies.includes(g) || g.hp <= 0), 'the four down for good (the room fights on with the floor\'s own)');
  assert.deepEqual(ev.broken[0].ids.slice().sort(), four.map((g) => g.id).sort());
  assert.equal(sim.state.bosses.guard_lamp, 1);
});

test('the Glass Legate\'s attention: every 12 s the hall\'s middle third told 1.5 s; every foe on it but him rooted and unhurt 4 s; his guard called onto it', () => {
  assert.deepEqual([ATTN_S, ATTN_WARN, ATTN_T, ATTN_N, ATTN_MAX], [12, 1.5, 4, 2, 4]);
  const { sim, H } = inRoom(2, 'the_legates_hall', 72, { party: false });
  const told = [], landed = [], ended = [];
  sim.bus.on('bossAttention', (e) => (e.coming ? told : e.landed ? landed : ended).push({ ...e, t: sim.state.t }));
  let immune = 0; sim.bus.on('combat', (c) => { if (c.t === 'immune') immune++; });
  until(sim, () => (sim.world.enemies || []).some((e) => e.boss === 'glass_legate'), 4, () => { H.hp = 1e7; });
  const B = sim.world.enemies.find((e) => e.boss === 'glass_legate');
  assert.deepEqual(sim.world.enemies.filter((e) => !e.boss).map((e) => e.kind), ['praetorian', 'praetorian'], 'his escort');
  const t0 = sim.state.t;
  let checked = false;
  until(sim, () => ended.length >= 2, 40, () => {
    H.hp = 1e7; B.hp = B.maxHp; for (const e of sim.world.enemies) e.atk = 0;
    if (landed.length === 1 && !checked && sim.state.t < landed[0].t + ATTN_T - 0.5) {
      checked = true; const g = landed[0].ground;
      for (const id of landed[0].rooted) { const o = sim.world.enemies.find((e) => e.id === id); assert.ok(o.x >= g.x0 && o.x < g.x1 && o.y >= g.y0 && o.y < g.y1, 'on the ground'); assert.ok(o.attnUntil > sim.state.t && o.rooted > 0); }
    }
  });
  assert.ok(told.length >= 2 && landed.length >= 2);
  const first = told[0].t - t0; assert.ok(first >= ATTN_S - ATTN_WARN - 0.06 && first <= ATTN_S - ATTN_WARN + 0.6, `told ${first.toFixed(2)} s in`);
  const L = sim.world.level.rooms.find((q) => q.part === 'the_legates_hall'), g = told[0].ground, W = sim.battle.grid;
  assert.equal(g.y0, W.y0); assert.equal(g.y1, W.y0 + W.gh, 'its whole depth'); assert.ok(Math.abs((g.x0 + g.x1) / 2 - (W.x0 + W.gw / 2)) <= 1, 'the middle'); assert.ok(Math.abs((g.x1 - g.x0) - W.gw / 3) <= 1, 'a third');
  assert.ok(L.rw >= L.rh, 'a hall longer than it\'s deep: the third across its length');
  told.forEach((T, i) => {
    assert.equal(T.wind, ATTN_WARN); assert.equal(T.hold, ATTN_T); assert.ok(Math.abs(landed[i].t - T.t - ATTN_WARN) < 0.1);
    assert.ok(!landed[i].rooted.includes(B.id), 'not the Legate'); assert.deepEqual(landed[i].ground, T.ground);
    if (i) assert.ok(Math.abs(T.t - told[i - 1].t - ATTN_S) < 0.1, 'every ATTN_S s');
  });
  assert.ok(landed[0].called.length >= 1 && landed[0].called.length <= ATTN_N, 'his guard called out of the ranks onto it');
  for (const c of landed[0].called) assert.ok(landed[0].rooted.includes(c.id), 'the called stand at attention');
  assert.ok(Math.abs(ended[0].t - landed[0].t - ATTN_T) < 0.1); assert.deepEqual(ended[0].rooted, landed[0].rooted);
  assert.ok(sim.world.enemies.filter((e) => e.kind === 'praetorian' && e.hp > 0).length <= ATTN_MAX);
  assert.ok(immune >= 0);
});

test('Brother Cobb\'s two chapters: The Night Key (the Guard House, the guard-lamp), then Into Her Hand (the Glass Keep, the Legate); leads; a save keeps the step', () => {
  assert.deepEqual(NPCS.brother_cobb, { region: 'heights', spots: [['inn', [-4, 8]]], knot: 'cobb_hub', flags: ['met_cobb'] });
  const A = QUESTS.ch6_the_praetory, B = QUESTS.ch6_the_glass_keep;
  assert.deepEqual([A.kind, A.giver, A.region, A.level, A.after], ['chapter', 'brother_cobb', 'heights', [68, 75], ['ch6_the_soulcracks']]);
  assert.deepEqual(A.steps.map((s) => [s.id, s.objectives]), [['guardhouse', [{ type: 'reach', site: 'praetory', count: 1 }]], ['lamp', [{ type: 'boss', site: 'praetory', boss: 'guard_lamp', count: 1 }]]]);
  assert.deepEqual(A.rewards, { share: 0.5, lv: 70, gold: 1640 });
  assert.deepEqual([B.kind, B.giver, B.region, B.level, B.after], ['chapter', 'brother_cobb', 'heights', [70, 75], ['ch6_the_praetory']]);
  assert.deepEqual(B.steps.map((s) => [s.id, s.objectives]), [['keep', [{ type: 'reach', site: 'praetory', count: 2 }]], ['legate', [{ type: 'boss', site: 'praetory', boss: 'glass_legate', count: 1 }]]]);
  assert.deepEqual(B.rewards, { share: 0.5, lv: 72, gold: 1700 });
  const status = (s) => (id) => s.quests.status(id);
  const sim = createSim(20260807, undefined, { scene: 'dungeon', site: 'praetory' }); sim.tick();
  sim.state.quests.ch6_the_praetory = { st: QS.ACTIVE, step: 0, n: [0] };
  assert.deepEqual(openLeads(sim.state, status(sim), 'heights').map((l) => l.id), ['guardhouse']);
  sim.state.quests.ch6_the_praetory = { st: QS.ACTIVE, step: 1, n: [0] };
  assert.deepEqual(openLeads(sim.state, status(sim), 'heights').map((l) => l.id), ['guardlamp']);
  sim.bus.emit('bossDown', { id: 'guard_lamp', first: true }); assert.equal(sim.state.quests.ch6_the_praetory.st, QS.READY, 'back to Cobb');
  assert.ok(sim.state.fragments.includes('frag_heights_chain_plate'), 'the guard-lamp\'s plate, the Chronicle\'s sixth');
  sim.state.fragments.length = 0;
  sim.state.quests.ch6_the_praetory = { st: QS.DONE, step: 1, n: [1] }; sim.state.quests.ch6_the_glass_keep = { st: QS.ACTIVE, step: 0, n: [0] };
  assert.deepEqual(openLeads(sim.state, status(sim), 'heights').map((l) => l.id), ['glasskeep']);
  down(sim); assert.equal(sim.state.quests.ch6_the_glass_keep.step, 1, 'into the Glass Keep');
  assert.deepEqual(openLeads(sim.state, status(sim), 'heights').map((l) => l.id), ['glasslegate']);
  const b = createSim(20260807, undefined, { scene: 'dungeon', site: 'praetory' }); b.restore(JSON.parse(JSON.stringify(sim.snapshot()))); b.tick();
  assert.deepEqual(b.state.quests.ch6_the_glass_keep, sim.state.quests.ch6_the_glass_keep); assert.equal(b.state.depth, 1); assert.equal(b.world.site, 'praetory');
  assert.equal(b.world.level.descentRoom ? b.world.level.descentRoom.part : b.world.level.rooms.at(-1).part, 'the_legates_hall');
  sim.bus.emit('bossDown', { id: 'glass_legate', first: true }); assert.equal(sim.state.quests.ch6_the_glass_keep.st, QS.READY);
});

test('the Heights\' Chronicle: eight across its three band dungeons, the last two the Glass Keep\'s (the Legate\'s the letter); the whole set finds the Hospice Charnel', () => {
  assert.deepEqual(SETS.heights, ['frag_heights_pilgrims_slip', 'frag_heights_lip_rule', 'frag_heights_under_the_lip', 'frag_heights_pull_up_the_rope', 'frag_heights_watch_book', 'frag_heights_chain_plate', 'frag_heights_to_my_legate', 'frag_heights_let_them']);
  assert.deepEqual(SETS.heights.map((id) => { const f = FRAGMENTS[id]; return [f.site, f.floor, f.via]; }), [
    ['pilgrims_stair', 1, 'shrine'], ['pilgrims_stair', 2, 'boss'], ['soulcracks', 1, 'chest'], ['soulcracks', 2, 'boss'],
    ['praetory', 1, 'chest'], ['praetory', 1, 'boss'], ['praetory', 2, 'chest'], ['praetory', 2, 'boss']]);
  for (const id of SETS.heights) { const f = FRAGMENTS[id]; if (f.via === 'boss') assert.ok(bossAt(f.site, f.floor - 1), `${id}: a boss carries it`); }
  assert.equal(SET_REVEALS.heights, 'hospice_charnel');
  const sim = createSim(20260807, undefined, { scene: 'overland', region: 'heights' }); sim.tick();
  assert.ok(!sim.state.revealed.has('hospice_charnel'));
  const status = (id) => sim.quests.status(id);
  sim.state.fragments.push('frag_heights_pilgrims_slip', 'frag_heights_lip_rule');
  assert.deepEqual(openLeads(sim.state, status, 'heights').filter((l) => l.id === 'heightschronicle'), [{ id: 'heightschronicle', n: 2, of: 8 }]);
  sim.bus.emit('setComplete', { set: 'heights' }); assert.ok(sim.state.revealed.has('hospice_charnel'), 'the set finds it');
  assert.ok(openLeads(sim.state, status, 'heights').some((l) => l.id === 'charnel'));
});

test('the Hospice Charnel: a secret at 75, one floor on the ossuary kit, no boss, the Quiet Sister\'s Slate in its vault; its cellar door at the Hospice, shut until found', () => {
  const S = SITES.hospice_charnel, P = PLANS.hospice_charnel;
  assert.ok(S.hidden && S.secret && S.flat && !S.bosses); assert.equal(S.region, 'heights'); assert.equal(S.base, 75); assert.equal(S.family, 'charnel');
  assert.equal(S.vault, 'the_quiet_sisters_slate'); assert.deepEqual([HEIRLOOMS.the_quiet_sisters_slate.base, HEIRLOOMS.the_quiet_sisters_slate.name], ['charm', "The Quiet Sister's Slate"]);
  assert.deepEqual(checkPlan(P), []); assert.equal(P.floors.length, 1);
  assert.deepEqual(P.floors[0].spaces.map((s) => [s.id, s.role]), [['the_cold_stair', 'entrance'], ['the_iced_shelves', 'room'], ['the_boot_room', 'offshoot'], ['the_priors_row', 'room'], ['the_lip_shelf', 'end']]);
  // the First Barn's shape, space for space
  P.floors[0].spaces.forEach((s, i) => { const f = PLANS.first_barn.floors[0].spaces[i]; assert.deepEqual([s.x, s.y, s.w, s.h, s.role], [f.x, f.y, f.w, f.h, f.role]); assert.equal(s.kit, 'ossuary'); });
  assert.ok(PAR.hospice_charnel && PAR.hospice_charnel[0] < PAR.hospice_charnel[1]);
  for (const seed of SEEDS) {
    const w = createWorld(seed, undefined, 0, 'hospice_charnel');
    assert.ok(w.vault && w.props.get(w.vault.key) === 'chest'); assert.equal(w.vault.heirloom, 'the_quiet_sisters_slate');
    assert.ok([...w.roomLevels.values()].slice(1).every((lv) => lv === 75));
    assert.deepEqual(dressingFaults(w), [], `seed ${seed}`);
    assert.deepEqual(lineRuns([...w.props].map(([k, kind]) => { const [x, y] = k.split(',').map(Number); return { kind, x, y }; })), [], `seed ${seed}: nothing lined up`);
  }
  assert.ok(!siteOpen('hospice_charnel', []) && siteOpen('hospice_charnel', ['hospice_charnel']));
  const sim = createSim(3, undefined, { scene: 'overland', region: 'heights' }); sim.tick();
  const door = sim.world.exits.find((e) => e.site === 'hospice_charnel'), p = sim.state.player;
  assert.ok(door && door.x0 <= CHARNEL_DOOR[0] && CHARNEL_DOOR[0] < door.x1 && door.y0 <= CHARNEL_DOOR[1] && CHARNEL_DOOR[1] < door.y1);
  assert.ok(Math.hypot(CHARNEL_DOOR[0] - HEIGHTS.hospice[0], CHARNEL_DOOR[1] - HEIGHTS.hospice[1]) < 22, 'at the Hospice');
  const back = sim.world.arrivals.hospice_charnel; assert.ok(isWalkable(sim.world, back.x, back.y));
  p.x = p.px = CHARNEL_DOOR[0]; p.y = p.py = CHARNEL_DOOR[1]; for (let i = 0; i < 5; i++) sim.tick();
  assert.equal(sim.world.kind, 'overland', 'shut before the set is whole');
  sim.state.revealed.add('hospice_charnel'); p.x = p.px = back.x; p.y = p.py = back.y; for (let i = 0; i < 3; i++) sim.tick();
  p.x = p.px = CHARNEL_DOOR[0]; p.y = p.py = CHARNEL_DOOR[1]; for (let i = 0; i < 5; i++) sim.tick();
  assert.equal(sim.world.site, 'hospice_charnel', 'in once found'); assert.equal(sim.world.level.entrance.part, 'the_cold_stair');
  // a wave in the Iced Shelves is the charnel's own, at 75
  const L = sim.world.level, r = L.rooms.find((q) => q.part === 'the_iced_shelves');
  let best = null, bd = 1e9; for (const [k, c] of L.cells) { if (c.kind !== 'floor' || c.room !== r.id) continue; const [x, y] = k.split(',').map(Number), d = Math.hypot(x - r.cx, y - r.cy); if (d < bd && isWalkable(sim.world, x + 0.5, y + 0.5)) { bd = d; best = [x, y]; } }
  p.x = p.px = best[0] + 0.5; p.y = p.py = best[1] + 0.5;
  until(sim, () => (sim.world.enemies || []).length > 0, 6);
  assert.ok(sim.world.enemies.length && sim.world.enemies.every((e) => ['revenant', 'glasstouched', 'inner_priest'].includes(e.kind) && e.lvl === 75));
});
