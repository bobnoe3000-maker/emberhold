// The Greenwood's side work (docs/greenwood-plan.md §4e, G6): its Chronicle set, eight across the three band dungeons, and
// the First Barn it finds (a secret, one floor on the granary kit, the clans' half of the first tally in its vault);
// Rookstead's board; Moth's chain (The Courtesies, Yew's); Lirien at the Antler Stones once Act V is done; the spawn points
// one at each band; the Journal's leads.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSim } from '../src/sim/core.js';
import { SITES, siteOpen } from '../src/sim/sites.js';
import { PLANS, checkPlan } from '../src/sim/plans.js';
import { FRAGMENTS, SETS, SET_REVEALS } from '../src/sim/lore.js';
import { QUESTS, QS } from '../src/sim/quests.js';
import { NPCS } from '../src/sim/npcs.js';
import { CAMPS } from '../src/sim/camps.js';
import { jobOf, offersIn } from '../src/sim/board.js';
import { HEIRLOOMS } from '../src/sim/items.js';
import { PAR } from '../src/sim/stars.js';
import { createWorld, isWalkable } from '../src/sim/world.js';
import { GREENWOOD } from '../src/sim/outdoor.js';
import { openLeads } from '../src/ui/storystatus.js';

test('the Greenwood\'s Chronicle: eight in reading order across its three band dungeons, the bosses carrying theirs; the whole set finds the First Barn', () => {
  const ids = SETS.greenwood;
  assert.deepEqual(ids, ['frag_green_ford_tally', 'frag_green_clerks_rule', 'frag_green_in_kind', 'frag_green_callers_words', 'frag_green_one_bead', 'frag_green_wardens_order', 'frag_green_new_column', 'frag_green_little_ones']);
  assert.deepEqual([...new Set(ids.map((id) => FRAGMENTS[id].site))], ['hollin_ford_barn', 'tally_house', 'root_granary']);
  for (const [id, boss] of [['frag_green_clerks_rule', 'reeves_clerk'], ['frag_green_one_bead', 'the_tally'], ['frag_green_wardens_order', 'green_warden'], ['frag_green_little_ones', 'tithe_reeve']]) assert.equal(FRAGMENTS[id].via, 'boss', `${id}: ${boss}'s`);
  assert.equal(SET_REVEALS.greenwood, 'first_barn');
  const sim = createSim(20260807, undefined, { scene: 'overland', region: 'greenwood' }); sim.tick();
  assert.ok(!sim.state.revealed.has('first_barn'));
  sim.bus.emit('setComplete', { set: 'greenwood' }); assert.ok(sim.state.revealed.has('first_barn'), 'the set finds it');
});

test('the First Barn: a secret at 60, one floor on the granary kit, no boss, its vault the clans\' half; its door in the south-west, shut until found', () => {
  const S = SITES.first_barn, P = PLANS.first_barn;
  assert.ok(S.hidden && S.secret && S.flat && !S.bosses); assert.equal(S.base, 60); assert.equal(S.vault, 'the_clans_half'); assert.ok(HEIRLOOMS.the_clans_half);
  assert.deepEqual(checkPlan(P), []); assert.equal(P.floors.length, 1); assert.ok(P.floors[0].spaces.every((s) => s.kit === 'granary'));
  assert.deepEqual(PAR.first_barn, [4, 6]);
  for (const seed of [1, 2, 20260807]) { const w = createWorld(seed, undefined, 0, 'first_barn'); assert.ok(w.vault && w.props.get(w.vault.key) === 'chest', 'its vault'); assert.equal(w.vault.heirloom, 'the_clans_half'); }
  assert.ok(!siteOpen('first_barn', []) && siteOpen('first_barn', ['first_barn']));
  const sim = createSim(3, undefined, { scene: 'overland', region: 'greenwood' }); sim.tick();
  const door = sim.world.exits.find((e) => e.site === 'first_barn'); assert.ok(door && Math.hypot((door.x0 + door.x1) / 2 - GREENWOOD.firstbarn[0], (door.y0 + door.y1) / 2 - GREENWOOD.firstbarn[1]) < 2);
  assert.ok(isWalkable(sim.world, sim.world.arrivals.first_barn.x, sim.world.arrivals.first_barn.y));
  const p = sim.state.player; p.x = p.px = (door.x0 + door.x1) / 2; p.y = p.py = (door.y0 + door.y1) / 2; for (let i = 0; i < 5; i++) sim.tick();
  assert.equal(sim.world.kind, 'overland', 'shut before the set is whole');
  sim.state.revealed.add('first_barn'); p.x = p.px = sim.world.arrivals.first_barn.x; p.y = p.py = sim.world.arrivals.first_barn.y; for (let i = 0; i < 3; i++) sim.tick();
  p.x = p.px = (door.x0 + door.x1) / 2; p.y = p.py = (door.y0 + door.y1) / 2; for (let i = 0; i < 5; i++) sim.tick();
  assert.equal(sim.world.site, 'first_barn', 'in once found');
});

test('Rookstead\'s board posts the Greenwood\'s own jobs, its ids ending _greenwood and rebuilt from them', () => {
  for (const lv of [46, 52, 58]) {
    const jobs = offersIn(20260807, 3, lv, 0, 'greenwood');
    assert.ok(jobs.length >= 3);
    for (const j of jobs) { assert.match(j.id, /_greenwood$/); assert.equal(SITES[j.site].region, 'greenwood'); assert.deepEqual(jobOf(20260807, j.id), j); }
  }
});

test('Moth\'s chain, The Courtesies: Yew\'s to give and take in, in order, the last paying Sloe\'s Cord; Lirien at the Stones once Act V is done', () => {
  const ids = ['moth_bread_and_salt', 'moth_the_charms', 'moth_by_your_leave'];
  for (const id of ids) { assert.equal(QUESTS[id].giver, 'grandmother_yew'); assert.equal(QUESTS[id].region, 'greenwood'); }
  assert.deepEqual(QUESTS.moth_the_charms.after, ['moth_bread_and_salt']); assert.deepEqual(QUESTS.moth_by_your_leave.after, ['moth_the_charms', 'ch5_the_thornway']);
  assert.equal(QUESTS.moth_by_your_leave.rewards.item, 'sloes_cord'); assert.ok(HEIRLOOMS.sloes_cord);
  assert.deepEqual(NPCS.lirien.afield.after, 'ch5_paid_in_full'); assert.equal(NPCS.lirien.knot, 'lirien_hub');
  const land = (done) => { const s = createSim(20260807, undefined, { scene: 'overland', region: 'greenwood' }); if (done) s.state.quests.ch5_paid_in_full = { st: QS.DONE, step: 1, n: [1] }; const snap = JSON.parse(JSON.stringify(s.snapshot())); const b = createSim(20260807, undefined, { scene: 'overland', region: 'greenwood' }); b.restore(snap); b.tick(); return b; };
  assert.ok(!land(false).world.npcs.some((n) => n.id === 'lirien'));
  const l = land(true).world.npcs.find((n) => n.id === 'lirien'); assert.ok(l && Math.hypot(l.x - GREENWOOD.stones[0], l.y - GREENWOOD.stones[1]) < 16, 'at the Stones');
});

test('the Greenwood\'s spawn points: the wolf run (46), the carts (48), the wallow (52), the Thornway\'s wardens (57); off the roads, on open ground', () => {
  const mine = CAMPS.filter((c) => c.region === 'greenwood' && c.kind !== 'stand');
  assert.deepEqual(mine.map((c) => [c.id, c.level]), [['charcoal_carts', 48], ['gw_wolves', 46], ['gw_boars', 52], ['gw_thorns', 57]]);
  for (const seed of [1, 7, 20260807]) { const sim = createSim(seed, undefined, { scene: 'overland', region: 'greenwood' }); for (const c of mine) for (const [dx, dy] of c.posts) assert.ok(isWalkable(sim.world, c.x + dx, c.y + dy), `${c.id} seed ${seed}`); }
});

test('the Journal\'s Greenwood leads: the moot while it\'s in hand, then each boss in turn; the courtesies; the Chronicle; the First Barn; Lirien; the board', () => {
  const S = { party: [{ id: 'h', level: 55 }], bench: [], bosses: { reeves_clerk: 1 }, flags: {}, fragments: [], revealed: new Set(), sitesEntered: new Set(), quests: {} };
  const st = (q) => (S.quests[q] ? S.quests[q].st : QS.AVAILABLE), ids = () => openLeads(S, st, 'greenwood').map((l) => l.id);
  assert.deepEqual(ids(), ['moth', 'greenboard']);
  S.party.push({ id: 'moth' }); assert.deepEqual(ids(), ['courtesies', 'greenboard']);
  S.quests.moth_bread_and_salt = { st: QS.ACTIVE };
  S.quests.ch5_moot_of_antlers = { st: QS.ACTIVE }; assert.deepEqual(ids(), ['moot', 'greenboard']);
  S.quests.ch5_moot_of_antlers = { st: QS.DONE }; assert.deepEqual(ids(), ['thetally', 'greenboard']);
  S.bosses.the_tally = 1; assert.deepEqual(ids(), ['greenwarden', 'greenboard']);
  S.bosses.green_warden = 1; S.fragments = ['frag_green_ford_tally']; assert.deepEqual(ids(), ['tithereeve', 'greenchronicle', 'greenboard']);
  S.bosses.tithe_reeve = 1; S.revealed.add('first_barn'); S.quests.ch5_paid_in_full = { st: QS.DONE };
  assert.deepEqual(ids(), ['firstbarn', 'lirien', 'greenboard']);
  S.flags.met_lirien = 1; S.sitesEntered.add('first_barn'); assert.deepEqual(ids(), ['greenboard']);
});
