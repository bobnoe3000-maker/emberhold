// The Unpaid (docs/greenwood-plan.md §4e, G7; sim/ring.js UNPAID): the Greenwood's region boss, at a quarter past the hour
// (the one slot no other land's takes), from 55 and only once Paid in Full is done. The Root Granary's tithe bound into
// one great figure of sheaves, stood up out of the carts' loads at the Charcoal Clearing (camps.js charcoal_carts); the
// Kingstone's shapes, and its own: the rows, the dead rising in lanes across the clearing, all along one line.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSim } from '../src/sim/core.js';
import { CAMP_BY } from '../src/sim/camps.js';
import { statsFor } from '../src/sim/party.js';
import * as items from '../src/sim/items.js';
import * as attrs from '../src/sim/attributes.js';
import { inTell } from '../src/sim/hazards.js';
import { RING, FURNACE, PILGRIM, GRACE, UNPAID, RINGS, isWindowId, windowAt, ringForId, ringByCamp } from '../src/sim/ring.js';
import { BOSSES } from '../src/sim/battle.js';
import { QS } from '../src/sim/quests.js';

const SEED = 20261129, C = CAMP_BY[UNPAID.camp], ID = '2026-11-29T14:15';
/** the right party at `level` on the Greenwood's overland, north of the clearing's arena; Paid in Full done unless `story` is false */
function company(level = 55, story = true) {
  const t = createSim(SEED, undefined, { scene: 'town' }); for (const i of [0, 2]) { t.state.counters.gold = 1e9; t.commands.push({ type: 'hire', idx: i }); t.tick(); }
  const s = createSim(SEED, undefined, { scene: 'overland', region: 'greenwood' });
  s.state.created = true; if (story) s.state.quests.ch5_paid_in_full = { st: QS.DONE, step: 1, n: [] };
  s.state.party.push(...t.state.party.slice(1).map((m) => ({ ...m })));
  s.state.party.forEach((m, i) => { m.cls = ['fighter', 'rogue', 'cleric'][i]; m.level = level; m.xp = 0; m.attrs = null; attrs.autoAllocate(m); m.gear = items.starterKit(m); m.fallen = false; m.down = false; m.hp = statsFor(m).maxHp; m.mp = statsFor(m).maxMp; if (i) { m.perks = []; m.hidden = null; } });
  const p = s.state.player; p.x = p.px = C.x + 0.5; p.y = p.py = C.y - C.reach - 4;
  return s;
}
const enter = (s, id = ID) => { s.commands.push({ type: 'ringOpen', window: id, left: UNPAID.window }); s.tick(); const p = s.state.player; p.x = p.px = C.x + 0.5; p.y = p.py = C.y - C.reach + 2; s.tick(); s.tick(); };

test('its window a quarter past the hour, the slot no other land\'s takes; the four never open at once', () => {
  const at = (h, m) => ({ y: 2026, mo: 11, d: 29, h, m, s: 0 });
  assert.deepEqual(windowAt(at(14, 16), UNPAID), { id: ID, open: true, left: 840, soon: false, until: 0 });
  assert.ok(isWindowId(ID) && !isWindowId('2026-11-29T14:15g'));
  assert.equal(ringForId(ID), UNPAID); assert.equal(ringByCamp('charcoal_carts'), UNPAID); assert.equal(RINGS.the_unpaid, UNPAID);
  for (let m = 0; m < 60; m++) { const open = [RING, FURNACE, PILGRIM, GRACE, UNPAID].filter((R) => windowAt(at(14, m), R).open).map((R) => R.id); assert.ok(open.length <= 2 && !(open.includes('the_unpaid') && open.length > 1), `${m}: ${open}`); }
  const offsets = Object.values(RINGS).filter((R) => R !== UNPAID).map((R) => R.offset); assert.ok(!offsets.includes(UNPAID.offset), 'its quarter free');
  assert.equal(UNPAID.heirloom, 'harvest_home'); assert.equal(items.HEIRLOOMS.harvest_home.name, 'Harvest Home');
  assert.ok(BOSSES.the_unpaid.event && BOSSES.the_unpaid.mech === 'ring');
});

test('it stands up at its hour and fights at 55; not under 55, not before Paid in Full, not in another\'s window', () => {
  const s = company(); enter(s);
  assert.ok(s.battle && s.battle.ring, 'its fight'); assert.equal(s.battle.ring.cfg, UNPAID);
  const k = s.world.enemies.find((e) => e.id === s.battle.ring.boss); assert.equal(k.kind, 'the_unpaid'); assert.equal(k.lvl, 55);
  const f = company(); enter(f, '2026-11-29T14');
  assert.ok(!(f.battle && f.battle.ring), 'the hour\'s top is the Kingstone\'s');
  const lo = company(50), said = []; lo.bus.on('refused', (e) => said.push(e.reason)); enter(lo);
  assert.ok(!(lo.battle && lo.battle.ring)); assert.ok(said.some((r) => /Unpaid/.test(r) && /55/.test(r)), said.join(' | '));
  const early = company(55, false); enter(early);
  assert.ok(!(early.battle && early.battle.ring), 'before Paid in Full the clearing keeps its carters');
});

test('the rows: lanes across the clearing, all along one line, each through one of the companies, landing as told; and the hook\'s sweep', () => {
  const s = company(); enter(s);
  const rows = [], kinds = new Set(), said = []; s.bus.on('tell', (e) => { kinds.add(e.kind); if (e.rows) rows.push({ ...e, at: s.state.t }); }); s.bus.on('ring', (e) => said.push(e.t));
  for (let i = 0; i < 20 * 24 && !(said.includes('rows') && kinds.has('sweep')); i++) s.tick();
  assert.ok(said.includes('rows') && rows.length >= 1, `${rows.length} rows`); assert.ok(kinds.has('sweep'), 'the hook swept');
  const first = rows.filter((r) => Math.abs(r.at - rows[0].at) < 1e-6);
  assert.ok(first.every((r) => Math.abs(r.dir - first[0].dir) < 1e-9), 'one line of the ground');
  assert.ok(first.every((r) => r.lane === UNPAID.rows.lane && Math.abs(r.wind - UNPAID.rows.wind) < 0.06 && r.r === UNPAID.rows.len));
  const t = { x: 0, y: 0, r: UNPAID.rows.len, dir: 0, lane: UNPAID.rows.lane }; assert.ok(inTell(t, 10, 0.9) && !inTell(t, 10, 1.1));
  assert.ok(UNPAID.rows.wind * 3 > UNPAID.rows.lane, 'a member at a run clears a lane in its wind');
});
