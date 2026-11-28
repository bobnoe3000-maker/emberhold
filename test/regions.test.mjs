// Regions as state (M8 slice 1, sim/regions.js): the land you're in is saved; the canal road south out of the Vale is
// shut, with a word, until Act I is done; then it takes you to the Fens and back; a save from before M8 is in the Vale.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSim } from '../src/sim/core.js';
import { QS } from '../src/sim/quests.js';
import { LANDS, landId } from '../src/sim/regions.js';
import { migrate } from '../src/persist/save.js';

const standAt = (sim, e) => { const p = sim.state.player; p.x = p.px = (e.x0 + e.x1) / 2; p.y = p.py = (e.y0 + e.y1) / 2; };
const actIDone = (sim) => { sim.state.quests.ch1_ember_in_the_fist = { st: QS.DONE, step: 0, n: [] }; };

test('six lands (the Reach since v1.124, the Heights since v1.148, the Tidemark since v1.150, the Greenwood since v1.167); anything else is the Vale', () => {
  assert.deepEqual(Object.keys(LANDS), ['vale', 'fens', 'reach', 'tidemark', 'greenwood', 'heights']);
  assert.equal(landId('heights'), 'heights'); assert.equal(LANDS.heights.opens, 'ch5_paid_in_full');
  assert.equal(landId('greenwood'), 'greenwood'); assert.equal(LANDS.greenwood.opens, 'ch4_seventh_voice');
  assert.equal(landId('tidemark'), 'tidemark'); assert.equal(LANDS.tidemark.opens, 'ch3_quota');
  assert.equal(landId('reach'), 'reach'); assert.equal(LANDS.reach.opens, 'ch2_the_last_office');
  assert.equal(landId('fens'), 'fens'); assert.equal(landId('toString'), 'vale'); assert.equal(landId(undefined), 'vale');
});

test('the canal road is shut until Act I is done: said once, and you stay in the Vale', () => {
  const sim = createSim(20260807, undefined, { scene: 'overland' }); sim.tick();
  const e = sim.world.exits.find((x) => x.region === 'fens'), said = []; sim.bus.on('landShut', (ev) => said.push(ev));
  assert.ok(e, 'the Vale has a way to the Fens');
  assert.equal(sim.landOpen('fens'), false);
  standAt(sim, e); for (let i = 0; i < 5; i++) sim.tick();
  assert.equal(sim.state.region, 'vale'); assert.equal(sim.world.region, 'vale');
  assert.equal(said.length, 1, 'said once'); assert.equal(said[0].region, 'fens'); assert.match(said[0].line, /Sister Ilse/);
});

test('once Act I is done the road takes you to the Fens and back, arriving on the road each way', () => {
  const sim = createSim(20260807, undefined, { scene: 'overland' }); sim.tick(); actIDone(sim);
  assert.equal(sim.landOpen('fens'), true);
  standAt(sim, sim.world.exits.find((x) => x.region === 'fens')); sim.tick();
  assert.equal(sim.state.region, 'fens'); assert.equal(sim.world.kind, 'overland'); assert.equal(sim.world.name, 'The Greywater Fens');
  const p = sim.state.player, a = sim.world.arrivals.vale_road; assert.ok(Math.hypot(p.x - a.x, p.y - a.y) < 1, 'on the canal road at the Fens\' north edge');
  // into Saltmere and out again
  standAt(sim, sim.world.exits.find((x) => x.to === 'town')); sim.tick();
  assert.equal(sim.world.kind, 'town'); assert.equal(sim.world.name, 'Saltmere'); assert.equal(sim.state.region, 'fens');
  assert.deepEqual(sim.world.services.map((s) => s.kind).sort(), ['inn', 'shop', 'smith', 'tavern', 'temple'], 'a waystation: the five services a town has (v1.95)');
  standAt(sim, sim.world.exits.find((x) => x.to === 'overland')); sim.tick();
  assert.equal(sim.world.kind, 'overland'); assert.equal(sim.state.region, 'fens');
  // back north to the Vale
  standAt(sim, sim.world.exits.find((x) => x.region === 'vale')); sim.tick();
  assert.equal(sim.state.region, 'vale'); assert.equal(sim.world.region, 'vale');
  const b = sim.world.arrivals.fens; assert.ok(Math.hypot(p.x - b.x, p.y - b.y) < 1, 'back on the canal road at the Vale\'s south edge');
});

// (v1.95, the owner: "Add a smith in saltmere.. all services in Every town") the Tidewater Forge upgrades as Thornwick's does
test('Saltmere has a forge: an upgrade there is done, not refused', () => {
  const sim = createSim(20260807, undefined, { scene: 'town', region: 'fens' }); sim.tick();
  sim.commands.push({ type: 'createHero', cls: 'fighter', look: 'hero_knight', origin: 'thornwick_born', name: 'Ada' }); sim.tick();
  const why = []; sim.bus.on('refused', (e) => why.push(e.reason));
  const it = sim.state.party[0].gear.weapon, up0 = it.up || 0; for (const k of Object.keys(sim.state.counters)) if (typeof sim.state.counters[k] === 'number') sim.state.counters[k] = 1e6;
  const done = []; sim.bus.on('forged', (e) => done.push(e));
  sim.state.bag.push({ ...it, uid: 'offer1' });   // (v1.114: an upgrade takes a piece of gear too)
  sim.commands.push({ type: 'upgrade', uid: it.uid, offer: 'offer1' }); sim.tick();
  assert.ok(!why.some((r) => /no forge/.test(r)), why.join(' | '));
  assert.equal(done.length, 1, 'the Tidewater Forge did the work'); assert.equal(done[0].was, up0);
});

// (v1.44, the owner: "there should at least be a shop, and small tavern at these way stations… a reason to be there")
test('Saltmere has a shop, Rushlight\'s Chandlery, with shelves of its own: not Thornwick\'s, and they keep through a save', async () => {
  const { shopStock } = await import('../src/sim/smith.js');
  const sim = createSim(20260807, undefined, { scene: 'town', region: 'fens' }); sim.state.counters.gold = 1e6; sim.tick();
  const shop = sim.world.services.find((s) => s.kind === 'shop'); assert.equal(shop.name, 'Rushlight\'s Chandlery');
  const here = sim.smith.stock(), there = shopStock(sim.seed, sim.state.shops.saltmere.day, sim.state.shops.saltmere.lv, [...new Set(sim.state.party.map((m) => m.cls))], 'thornwick');
  assert.equal(here.length, 4); assert.notDeepEqual(here.map((it) => it.base + it.ilv + JSON.stringify(it.st)), there.map((it) => it.base + it.ilv + JSON.stringify(it.st)), 'its own roll');
  sim.commands.push({ type: 'buy', idx: 2 }); sim.tick();
  assert.deepEqual(sim.state.shops.saltmere.bought, [2]); assert.equal(sim.state.shops.thornwick, undefined, 'Thornwick\'s shelves untouched');
  const why = []; sim.bus.on('refused', (e) => why.push(e.reason));
  sim.state.bag.push({ ...sim.state.bag[sim.state.bag.length - 1], uid: 'h1', r: 'heirloom' }); sim.commands.push({ type: 'sell', uid: 'h1' }); sim.tick();
  assert.deepEqual(why, ['Pim won\'t take an heirloom']);
  const r = createSim(20260807); r.restore(JSON.parse(JSON.stringify(sim.snapshot()))); assert.deepEqual(r.state.shops.saltmere.bought, [2]);
  assert.ok(r.world.npcs.some((n) => n.id === 'pim_rushlight' && Math.hypot(n.x - shop.x, n.y - shop.y) < 12), 'Pim at his door');
});

// (2026-10-05, the owner: "Saltmere needs an inn for party mgt") the Stilt House: a night's rest, the bench, swaps
test('Saltmere\'s inn, the Stilt House: rest there, bench a companion and swap them back', () => {
  const sim = createSim(20260807, undefined, { scene: 'town', region: 'fens' }); sim.state.counters.gold = 1e6; sim.tick();
  const inn = sim.world.services.find((s) => s.kind === 'inn'); assert.equal(inn.name, 'The Stilt House');
  const why = []; sim.bus.on('refused', (e) => why.push(e.reason));
  for (const idx of [0, 1, 2]) { sim.commands.push({ type: 'hire', idx }); sim.tick(); }
  assert.equal(sim.state.party.length, 3); assert.equal(sim.state.bench.length, 1);
  const out = sim.state.party[1], waiting = sim.state.bench[0];
  sim.state.party[0].hp = 1; sim.commands.push({ type: 'rest' }); sim.tick(); assert.ok(sim.state.party[0].hp > 1, 'rested');
  sim.commands.push({ type: 'swap', slot: 1, id: waiting.id }); sim.tick();
  assert.equal(sim.state.party[1], waiting); assert.ok(sim.state.bench.includes(out), 'swapped at the inn');
  sim.commands.push({ type: 'dismiss', id: waiting.id }); sim.tick(); assert.ok(sim.state.bench.includes(waiting), 'benched at the inn');
  assert.deepEqual(why, []);
});

test('the land round-trips through a save, and a save from before M8 loads in the Vale', () => {
  const sim = createSim(20260807, undefined, { scene: 'town', region: 'fens' }); sim.tick();
  const snap = JSON.parse(JSON.stringify(sim.snapshot())); assert.equal(snap.region, 'fens');
  const back = createSim(1); back.restore(snap);
  assert.equal(back.state.region, 'fens'); assert.equal(back.world.name, 'Saltmere');
  const old = JSON.parse(JSON.stringify(createSim(20260807, undefined, { scene: 'town' }).snapshot())); delete old.region;
  const m = migrate({ version: 17, savedAt: 1, data: old }); assert.ok(m);
  const r = createSim(1); r.restore(m.data);
  assert.equal(r.state.region, 'vale'); assert.equal(r.world.name, 'Thornwick');
});
