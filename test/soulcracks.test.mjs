// The Soulcracks (docs/heights-plan.md §4b, H3): the Heights' second band, 65–68, down into the splits the Fall left.
// The Split (its rim on the pass's ledges, the First Split, the Pilgrims' Rest, the Lantern Camp, the Narrows) and the
// Deep Crack (the Crack Floor, the Glass Garden, the Pilgrims' Shelf, the Light Seam, the Choir), on the glasscrack kit;
// the glass-touched, the split and deep families; Prior Gervase, the Glass Prior, and his choir of eight; its door at the
// end of the track to the Soulcracks' edge; Prior Anselm's chapter.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSim } from '../src/sim/core.js';
import { SITES, levelBand, bossAt, siteOpen, familyAt, climbs } from '../src/sim/sites.js';
import { PLANS, checkPlan } from '../src/sim/plans.js';
import { ENEMIES, ENEMY_KINDS, FAMILIES, BOSSES, BOSS_TUNE, CHOIR_S, CHOIR_WARN, CHOIR_N, CHOIR_MAX } from '../src/sim/battle.js';
import { statsFor } from '../src/sim/party.js';
import { QUESTS, QS } from '../src/sim/quests.js';
import { PAR } from '../src/sim/stars.js';
import { HEIRLOOMS, starterKit } from '../src/sim/items.js';
import { createWorld, isWalkable, FLAT_PROPS, DRESS_PIECES, DRESS } from '../src/sim/world.js';
import { LIGHT } from '../src/sim/dresscaps.js';
import { dressingFaults } from '../src/sim/keepclear.js';
import { lineRuns } from '../src/sim/dresslines.js';
import { autoAllocate } from '../src/sim/attributes.js';
import { HEIGHTS, CRACKS_DOOR } from '../src/sim/outdoor.js';
import { CAMP_BY } from '../src/sim/camps.js';
import { openLeads } from '../src/ui/storystatus.js';

const SEEDS = [1, 2, 3, 20260807, 617082301];
const down = (sim) => { const s = sim.world.stairsAt, p = sim.state.player; p.x = p.px = s.x + 0.5; p.y = p.py = s.y + 1.5; sim.commands.push({ type: 'harvest', tx: s.x, ty: s.y }); sim.tick(); };
const kindsIn = (w, part) => {
  const r = w.level.rooms.find((q) => q.part === part), out = {};
  for (const [k, kind] of w.props) { const c = w.level.cells.get(k); if (c && c.room === r.id && kind !== 'block') out[kind] = (out[kind] || 0) + 1; }
  return out;
};
const statues = (w, r) => [...w.props].filter(([k, v]) => v === 'fused_pilgrim' && w.level.cells.get(k).room === r.id).map(([k]) => k);
/** a company at a level on a floor of the Soulcracks, the hero in a room's middle (open floor, no prop) @param {number} floor 1 or 2 */
function inRoom(floor, part, lv, { seed = 20260807, party = true } = {}) {
  const sim = createSim(seed, undefined, { scene: 'dungeon', site: 'soulcracks' });
  const H = sim.state.party[0]; H.level = lv; H.attrs = null; autoAllocate(H); H.gear = starterKit(H); H.hp = statsFor(H).maxHp;
  if (!party) sim.state.party.length = 1;
  sim.tick(); if (floor === 2) down(sim);
  const L = sim.world.level, r = L.rooms.find((q) => q.part === part), p = sim.state.player;
  let best = null, bd = 1e9;
  for (const [k, c] of L.cells) { if (c.kind !== 'floor' || c.room !== r.id) continue; const [x, y] = k.split(',').map(Number), d = Math.hypot(x - r.cx, y - r.cy) + (sim.world.props.has(k) ? 99 : 0); if (d < bd && isWalkable(sim.world, x + 0.5, y + 0.5)) { bd = d; best = [x, y]; } }
  p.x = p.px = best[0] + 0.5; p.y = p.py = best[1] + 0.5;
  return { sim, H, r };
}

test('the Soulcracks: a band of four that goes down; the Split then the Deep Crack, the Glass Prior in the Choir', () => {
  const S = SITES.soulcracks, P = PLANS.soulcracks;
  assert.ok(S.band && S.plan && !S.parked && !S.flat && !S.climb && !climbs('soulcracks')); assert.equal(S.region, 'heights'); assert.equal(S.theme, 'chasm');
  assert.equal(S.base, 65); assert.equal(S.perFloor, 2); assert.equal(S.floors, 2); assert.equal(S.span, 4);
  assert.equal(levelBand('soulcracks'), '65–68'); assert.ok(siteOpen('soulcracks', []));
  assert.deepEqual(S.families, ['split', 'deep']); assert.deepEqual(S.bosses, { 2: 'glass_prior' }); assert.equal(bossAt('soulcracks', 1), 'glass_prior'); assert.equal(bossAt('soulcracks', 0), null);
  assert.deepEqual(S.dress, ['glasscrack', 'glasscrack']); assert.ok(DRESS.glasscrack);
  assert.deepEqual(checkPlan(P), []);
  assert.deepEqual(P.floors.map((f) => f.name), ['The Split', 'The Deep Crack']);
  assert.deepEqual(P.floors.map((f) => f.spaces.map((s) => [s.id, s.role, s.lv])), [
    [['the_rim', 'entrance', 0], ['the_first_split', 'room', 0], ['the_pilgrims_rest', 'offshoot', 1], ['the_lantern_camp', 'room', 0], ['the_narrows', 'descent', 1]],
    [['the_crack_floor', 'entrance', 2], ['the_glass_garden', 'room', 2], ['the_pilgrims_shelf', 'offshoot', 3], ['the_light_seam', 'room', 2], ['the_choir', 'end', 3]]]);
  const sp = (f, id) => P.floors[f].spaces.find((s) => s.id === id);
  assert.equal(sp(0, 'the_rim').kit, 'pass', 'the rim on the pass\'s ledges, of a piece with the Stair');
  for (const f of [0, 1]) for (const s of P.floors[f].spaces) if (s.id !== 'the_rim') assert.equal(s.kit, 'glasscrack', s.id);
  for (const f of [0, 1]) for (const s of P.floors[f].spaces) if (s.role !== 'entrance') assert.equal(s.foes, f ? 'deep' : 'split', s.id);
  assert.equal(sp(1, 'the_choir').boss, 'glass_prior');
  for (const k of ['glass_shelf', 'glass_spire', 'fused_pilgrim', 'light_seam', 'lantern_rack']) { assert.ok(DRESS_PIECES.has(k), k); assert.ok(!FLAT_PROPS.has(k), `${k} stands in the way`); }
  assert.ok(LIGHT.has('light_seam'), 'the seam a light: by a wall, capped with the lights');
  assert.ok(PAR.soulcracks && PAR.soulcracks[0] < PAR.soulcracks[1]);
});

test('its foes and families: the glass-touched (the golem\'s numbers, a little quicker), the split above and the deep below', () => {
  const G = ENEMIES.glasstouched, Gm = ENEMIES.golem; assert.ok(ENEMY_KINDS.includes('glasstouched'));
  for (const f of ['hp', 'atk', 'def', 'range', 'xp']) assert.equal(G[f], Gm[f], `glasstouched ${f} as the golem's`);
  assert.ok(G.interval < Gm.interval && G.speed > Gm.speed, 'a little quicker'); assert.ok(!G.bolt, 'melee');
  assert.deepEqual(FAMILIES.split, { ...FAMILIES.split, melee: ['revenant', 'glasstouched'], ranged: ['inner_priest', 'inner_priest'], elite: 'zealot' });
  assert.deepEqual(FAMILIES.deep, { ...FAMILIES.deep, melee: ['glasstouched', 'revenant'], ranged: ['mage', 'mage'], elite: 'glasstouched' });
  assert.ok(FAMILIES.split.undead('revenant') && !FAMILIES.split.undead('glasstouched') && !FAMILIES.split.undead('inner_priest'));
  assert.ok(FAMILIES.deep.undead('revenant') && FAMILIES.deep.undead('mage') && !FAMILIES.deep.undead('glasstouched'));
  assert.equal(familyAt('soulcracks', 0), 'split'); assert.equal(familyAt('soulcracks', 1), 'deep');
  const B = BOSSES.glass_prior;
  assert.equal(B.name, 'Prior Gervase'); assert.equal(B.like, 'glasstouched'); assert.equal(B.mech, 'choir'); assert.deepEqual(B.escort, ['revenant']);
  assert.ok(BOSS_TUNE.by.glass_prior); assert.equal(HEIRLOOMS[B.heirloom].name, "Gervase's Key"); assert.equal(HEIRLOOMS[B.heirloom].base, 'charm');
  // a wave in the First Split is the split's own; the Glass Garden's the deep's
  for (const [f, part, lv, ks] of [[1, 'the_first_split', 65, ['revenant', 'glasstouched', 'inner_priest', 'zealot']], [2, 'the_glass_garden', 67, ['glasstouched', 'revenant', 'mage']]]) {
    const { sim } = inRoom(f, part, lv);
    for (let i = 0; i < 20 * 6 && !(sim.world.enemies || []).length; i++) sim.tick();
    const kinds = (sim.world.enemies || []).map((e) => e.kind);
    assert.ok(kinds.length && kinds.every((k) => ks.includes(k)), `${part}: ${kinds}`);
    assert.ok(sim.world.enemies.every((e) => e.lvl === lv), `${part} at ${lv}`);
  }
});

test('both floors build the same on every seed: each room dressed as written, every space reached, the middles open, nothing on the stairs or in a doorway, nothing lined up', () => {
  for (const seed of SEEDS) for (const d of [0, 1]) {
    const w = createWorld(seed, undefined, d, 'soulcracks'), L = w.level;
    assert.ok(!w.climb);
    assert.deepEqual(L.rooms.map((r) => r.part), PLANS.soulcracks.floors[d].spaces.map((s) => s.id));
    assert.deepEqual([...w.roomLevels.values()], d ? [0, 67, 68, 67, 68] : [0, 65, 66, 65, 66], `floor ${d + 1}'s levels`);
    if (d === 0) {
      assert.ok(kindsIn(w, 'the_rim').pass_post >= 2 && kindsIn(w, 'the_rim').pass_cairn >= 1, `seed ${seed}: the rim's posts and cairns`);
      assert.ok(kindsIn(w, 'the_first_split').glass_shelf >= 1 && kindsIn(w, 'the_first_split').glass_spire >= 2, `seed ${seed}: the First Split's glass`);
      assert.ok(kindsIn(w, 'the_pilgrims_rest').fused_pilgrim >= 3 && kindsIn(w, 'the_pilgrims_rest').chest >= 1, `seed ${seed}: the Rest's pilgrims and chest`);
      assert.ok(kindsIn(w, 'the_lantern_camp').lantern_rack >= 1 && kindsIn(w, 'the_lantern_camp').light_seam >= 1, `seed ${seed}: the camp's racks and its seam`);
      assert.ok(kindsIn(w, 'the_narrows').glass_spire >= 2 && kindsIn(w, 'the_narrows').light_seam >= 1, `seed ${seed}: the Narrows`);
      assert.equal(L.descentRoom.part, 'the_narrows'); assert.ok(w.stairwell, 'the way down');
    } else {
      assert.equal(w.stairwell, undefined, 'the last floor: no way on');
      assert.ok(kindsIn(w, 'the_glass_garden').glass_spire >= 5, `seed ${seed}: the Glass Garden's spires`);
      assert.ok(kindsIn(w, 'the_light_seam').light_seam >= 2 && kindsIn(w, 'the_light_seam').lantern_rack >= 1, `seed ${seed}: the Light Seam`);
      assert.ok(kindsIn(w, 'the_pilgrims_shelf').chest >= 1, `seed ${seed}: the shelf's chest`);
      const C = L.rooms.find((q) => q.part === 'the_choir');
      assert.equal(statues(w, C).length, CHOIR_MAX, `seed ${seed}: the Choir's eight`);
      for (const k of statues(w, C)) { const y = +k.split(',')[1]; assert.ok(y < C.cy - C.rh * 0.4, `${k}: toward the back`); }
    }
    for (const [k, kind] of w.props) if (kind === 'light_seam') { const [x, y] = k.split(',').map(Number); let wall = false; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const c = L.cells.get(`${x + dx},${y + dy}`); if (!c || c.kind !== 'floor') wall = true; } assert.ok(wall, `${k}: a seam by a wall`); }
    for (const q of L.rooms.filter((o) => o.family && o !== L.entrance)) {
      let solid = 0, cells = 0, mid = 0;
      for (const [k, c] of L.cells) {
        if (c.kind !== 'floor' || c.room !== q.id) continue;
        const [x, y] = k.split(',').map(Number), p = w.props.get(k), blocks = !!p && !FLAT_PROPS.has(p) && p !== 'stairwell' && p !== 'stairs' && !w.stairOwn.has(k);   // (the way down's own two lights stand at its well, the room's middle)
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

test('its door at the end of the track to the Soulcracks\' edge, out of the camp\'s arena: in, down to the Deep Crack, back up, out on the track', () => {
  const sim = createSim(7, undefined, { scene: 'overland', region: 'heights' }); sim.tick();
  const door = sim.world.exits.find((e) => e.site === 'soulcracks'), p = sim.state.player, C = CAMP_BY.heights_cracks;
  assert.ok(door && Math.hypot((door.x0 + door.x1) / 2 - HEIGHTS.cracks[0], (door.y0 + door.y1) / 2 - HEIGHTS.cracks[1]) < 24, 'at the Soulcracks');
  assert.ok(door.x0 <= CRACKS_DOOR[0] && CRACKS_DOOR[0] < door.x1 && door.y0 <= CRACKS_DOOR[1] && CRACKS_DOOR[1] < door.y1);
  const back = sim.world.arrivals.soulcracks; assert.ok(isWalkable(sim.world, back.x, back.y)); assert.ok(!(back.x >= door.x0 && back.x < door.x1 && back.y >= door.y0 && back.y < door.y1), 'off the door');
  for (const [x, y] of [[door.x0, door.y0], [door.x1, door.y0], [door.x0, door.y1], [door.x1, door.y1], [back.x, back.y]]) assert.ok(Math.hypot(x - C.x, y - C.y) > C.arena, `${x},${y} outside the camp's arena`);
  const track = sim.world.roads.find((r) => r.surface === 'track' && r.pts.some(([x, y]) => Math.hypot(x - CRACKS_DOOR[0], y - CRACKS_DOOR[1]) < 4));
  assert.ok(track, 'the track runs to it');
  let walk = 0; for (let x = door.x0; x < door.x1; x++) for (let y = door.y0; y < door.y1; y++) if (isWalkable(sim.world, x + 0.5, y + 0.5)) walk++;
  assert.ok(walk >= 12, `the door's ground walkable: ${walk}`);
  p.x = p.px = CRACKS_DOOR[0]; p.y = p.py = CRACKS_DOOR[1]; sim.tick();
  assert.equal(sim.world.site, 'soulcracks'); assert.equal(sim.state.depth, 0); assert.equal(sim.world.level.entrance.part, 'the_rim');
  down(sim); assert.equal(sim.state.depth, 1, 'down to the Deep Crack'); assert.equal(sim.world.level.entrance.part, 'the_crack_floor');
  p.x = p.px = sim.world.exitAt.x; p.y = p.py = sim.world.exitAt.y; sim.tick(); assert.equal(sim.state.depth, 0, 'back up');
  p.x = p.px = sim.world.exitAt.x; p.y = p.py = sim.world.exitAt.y; sim.tick();
  assert.equal(sim.world.kind, 'overland'); assert.ok(Math.hypot(p.x - back.x, p.y - back.y) < 1, 'out on the track');
});

test('the choir: every CHOIR_S s two of the eight told CHOIR_WARN s, then their glass goes and they step out as glass-touched; eight in all, then he fights alone', () => {
  assert.deepEqual([CHOIR_S, CHOIR_WARN, CHOIR_N, CHOIR_MAX], [10, 1.5, 2, 8]);
  const { sim, H, r } = inRoom(2, 'the_choir', 68, { party: false });
  H.hp = 1e7;
  const told = [], landed = [], tells = [];
  sim.bus.on('bossChoir', (e) => (e.coming ? told : e.landed ? landed : []).push({ ...e, t: sim.state.t, at: e.landed ? e.wake.map((q) => { const u = sim.world.enemies.find((o) => o.id === q.eid); return u ? [u.x, u.y] : null; }) : null }));
  sim.bus.on('tell', (e) => { if (e.kind === 'choir') tells.push(e); });
  const eight = statues(sim.world, r); assert.equal(eight.length, CHOIR_MAX);
  for (let i = 0; i < 20 * 4 && !(sim.world.enemies || []).some((e) => e.boss === 'glass_prior'); i++) sim.tick();
  const B = sim.world.enemies.find((e) => e.boss === 'glass_prior'); assert.ok(B, 'Prior Gervase in his hall');
  assert.deepEqual(sim.world.enemies.filter((e) => !e.boss).map((e) => e.kind), ['revenant'], 'his escort');
  const t0 = sim.state.t;
  for (let i = 0; i < 20 * 60; i++) { H.hp = 1e7; for (const e of sim.world.enemies) e.atk = 0; sim.tick(); }
  assert.equal(told.length, CHOIR_MAX / CHOIR_N, 'four wakings'); assert.equal(landed.length, CHOIR_MAX / CHOIR_N, 'and no more: finite');
  assert.equal(tells.length, CHOIR_MAX, 'a tell each');
  const first = told[0].t - t0; assert.ok(first >= CHOIR_S - CHOIR_WARN - 0.06 && first <= CHOIR_S - CHOIR_WARN + 0.6, `the first told ${first.toFixed(2)} s in (once he's up: his rising's half a second)`);
  const woke = new Set();
  told.forEach((T, i) => {
    const Lnd = landed[i];
    assert.equal(T.id, 'glass_prior'); assert.equal(T.wind, CHOIR_WARN); assert.equal(T.wake.length, CHOIR_N);
    assert.ok(Math.abs(Lnd.t - T.t - CHOIR_WARN) < 0.1, `landed ${(Lnd.t - T.t).toFixed(2)} s after its tell`);
    if (i) assert.ok(Math.abs(T.t - told[i - 1].t - CHOIR_S) < 0.1, 'every CHOIR_S s');
    assert.deepEqual(Lnd.wake.map((q) => q.key).sort(), T.wake.map((q) => q.key).sort(), 'the told ones wake');
    assert.equal(Lnd.left, CHOIR_MAX - CHOIR_N * (i + 1));
    Lnd.wake.forEach((q, j) => {
      assert.ok(eight.includes(q.key) && !woke.has(q.key), `${q.key}: one of the eight, once`); woke.add(q.key);
      const u = sim.world.enemies.find((e) => e.id === q.eid); assert.ok(u && u.kind === 'glasstouched' && u.choir === B.id && u.lvl === 68, 'a glass-touched of his');
      assert.ok(Lnd.at[j] && Math.hypot(Lnd.at[j][0] - q.x, Lnd.at[j][1] - q.y) < 1, 'stepped out where it sat');
    });
  });
  assert.equal(statues(sim.world, r).length, 0, 'every statue\'s prop gone: the renderer stops drawing them');
  assert.equal(sim.world.enemies.filter((e) => e.choir === B.id).length, CHOIR_MAX);
  // walked out with him standing: the choir whole again for the next fight, not told again until it's woken again
  const p = sim.state.player, out = sim.world.level.entrance; p.x = p.px = out.cx + 0.5; p.y = p.py = out.cy + 0.5;
  for (let i = 0; i < 40 && sim.battle; i++) sim.tick();
  assert.ok(!sim.battle); assert.deepEqual(statues(sim.world, r).sort(), eight.slice().sort(), 'the eight back in their rows');
});

test('the choir once he\'s fallen: the woken stay gone for the visit; the rest still sit', () => {
  const { sim, H, r } = inRoom(2, 'the_choir', 68, { party: false });
  H.hp = 1e7;
  for (let i = 0; i < 20 * 4 && !(sim.world.enemies || []).some((e) => e.boss === 'glass_prior'); i++) sim.tick();
  let landed = 0; sim.bus.on('bossChoir', (e) => { if (e.landed) landed++; });
  for (let i = 0; i < 20 * 12; i++) { H.hp = 1e7; for (const e of sim.world.enemies) e.atk = 0; sim.tick(); }
  assert.equal(landed, 1); assert.equal(statues(sim.world, r).length, CHOIR_MAX - CHOIR_N);
  let down = 0; sim.bus.on('bossDown', (e) => { if (e.id === 'glass_prior') down++; });
  for (let i = 0; i < 20 * 30 && sim.battle; i++) { H.hp = 1e7; for (const e of sim.world.enemies) { e.atk = 0; e.hp = Math.min(e.hp, 1); } sim.tick(); }
  assert.equal(down, 1, 'he falls'); assert.equal(landed, 1, 'no waking after');
  assert.equal(statues(sim.world, r).length, CHOIR_MAX - CHOIR_N, 'the six still sit; the two stay gone');
  // and a hall without statues: he fights alone, nobody wakes
  const { sim: s2, H: H2, r: r2 } = inRoom(2, 'the_choir', 68, { party: false });
  for (const k of statues(s2.world, r2)) s2.world.props.delete(k);
  H2.hp = 1e7; let n2 = 0; s2.bus.on('bossChoir', () => n2++);
  for (let i = 0; i < 20 * 25; i++) { H2.hp = 1e7; for (const e of s2.world.enemies || []) e.atk = 0; s2.tick(); }
  assert.equal(n2, 0); assert.ok(!(s2.world.enemies || []).some((e) => e.kind === 'glasstouched'));
});

test('Prior Anselm\'s chapter: the dead at the edge, down to the Deep Crack, Prior Gervase; its Journal leads; a save keeps its step', () => {
  const Q = QUESTS.ch6_the_soulcracks;
  assert.deepEqual([Q.kind, Q.giver, Q.turnin, Q.region, Q.level, Q.after], ['chapter', 'prior_anselm', undefined, 'heights', [64, 75], ['ch6_the_pilgrims_stair']]);
  assert.deepEqual(Q.steps.map((s) => s.id), ['rim', 'deep', 'prior']);
  assert.deepEqual(Q.steps.map((s) => s.objectives), [[{ type: 'camp', camp: 'heights_cracks', count: 1 }], [{ type: 'reach', site: 'soulcracks', count: 2 }], [{ type: 'boss', site: 'soulcracks', boss: 'glass_prior', count: 1 }]]);
  assert.equal(Q.rewards.lv, 68); assert.equal(Q.rewards.share, 0.5); assert.ok(Q.rewards.gold > QUESTS.ch6_the_pilgrims_stair.rewards.gold);
  const status = (s) => (id) => s.quests.status(id);
  const sim = createSim(20260807, undefined, { scene: 'dungeon', site: 'soulcracks' }); sim.tick();
  sim.state.quests.ch6_the_soulcracks = { st: QS.ACTIVE, step: 0, n: [0] };
  assert.deepEqual(openLeads(sim.state, status(sim), 'heights').map((l) => l.id), ['cracksedge']);
  sim.state.quests.ch6_the_soulcracks = { st: QS.ACTIVE, step: 1, n: [0] };
  assert.deepEqual(openLeads(sim.state, status(sim), 'heights').map((l) => l.id), ['deepcrack']);
  down(sim); assert.equal(sim.state.quests.ch6_the_soulcracks.step, 2, 'into the Deep Crack');
  assert.deepEqual(openLeads(sim.state, status(sim), 'heights').map((l) => l.id), ['glassprior']);
  // a save between the steps comes back at the same step, on the same floor
  const b = createSim(20260807, undefined, { scene: 'dungeon', site: 'soulcracks' }); b.restore(JSON.parse(JSON.stringify(sim.snapshot()))); b.tick();
  assert.deepEqual(b.state.quests.ch6_the_soulcracks, sim.state.quests.ch6_the_soulcracks); assert.equal(b.state.depth, 1); assert.equal(b.world.site, 'soulcracks');
  assert.equal(statues(b.world, b.world.level.rooms.find((q) => q.part === 'the_choir')).length, CHOIR_MAX, 'the choir as built');
  sim.bus.emit('bossDown', { id: 'glass_prior', first: true }); assert.equal(sim.state.quests.ch6_the_soulcracks.st, QS.READY, 'back to Anselm');
  assert.deepEqual(openLeads(sim.state, status(sim), 'heights'), [{ id: 'heightschronicle', n: 1, of: 8 }], 'the chapter done; his fragment the Heights\' Chronicle\'s fourth (H4)');
});
