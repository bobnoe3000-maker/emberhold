// Solmere, the city in the sim (docs/solmere-plan.md step C1; GDD v1.175 §17): the scene 'city' built from the layout's
// data (src/sim/solmere.js), its walks, the reach rule for its services, the `visit` command, companions held hidden on
// the hero, no fights, the roads in and the gates out (each keeping its land's gate), the coach stop and its fares, the
// Homeward Scroll, the Lamphall's board and roster, and the save (v61).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSim, PLAYER_SPEED } from '../src/sim/core.js';
import { createOutdoor, oExitAt } from '../src/sim/outdoor.js';
import { isWalkable, heightAt } from '../src/sim/world.js';
import { findPath } from '../src/sim/path.js';
import { QS } from '../src/sim/quests.js';
import { campsOf } from '../src/sim/camps.js';
import { COACH, days, fare, trip } from '../src/sim/coach.js';
import { CITY, ARRIVAL, PLACES, GATES, SIGNPOSTS, STATIONS, checkLayout, walkOf } from '../src/sim/solmere.js';
import { CITY_REACH, placeFor, farLine, atService, hasService, placeAt, gateFor, LISTED, SIGNPOST_ROWS } from '../src/sim/city.js';
import { cityBoardLand } from '../src/sim/board.js';
import { makeItem } from '../src/sim/items.js';
import { migrate, SAVE_VERSION } from '../src/persist/save.js';
import { startSession, replaySession } from '../src/sim/replay.js';
import { intoCity, outBy, stepAside } from './fixtures/city.mjs';

const LANDS_DONE = ['ch1_ember_in_the_fist', 'ch2_the_last_office', 'ch3_quota', 'ch4_seventh_voice', 'ch5_paid_in_full'];
const done = (sim, ...ids) => { for (const id of ids) sim.state.quests[id] = { st: QS.DONE, step: 0, n: [] }; };
/** a sim standing in the city, come in from `land`, every land open unless `shut` */
function inCity(seed = 7, land = 'reach', { open = true } = {}) {
  const sim = createSim(seed, undefined, { scene: 'city', region: land }); sim.tick();
  done(sim, ...(open ? LANDS_DONE : LANDS_DONE.slice(0, 2)));
  return sim;
}
const put = (sim, x, y) => { const p = sim.state.player; p.x = p.px = x; p.y = p.py = y; p.path = null; };
const atDoorOf = (sim, P) => put(sim, P.door[0] + 0.5, P.door[1] + 0.5);
const listen = (sim, ...kinds) => { const out = []; for (const k of kinds) sim.bus.on(k, (e) => out.push({ k, ...e })); return out; };
const push = (sim, cmd) => { sim.commands.push(cmd); sim.tick(); };

// the walk test the sim's own walks use (core.js standable: the hero's body, five points)
const R = 0.32 * 0.9;
const standOf = (w) => (x, y, fx, fy) => { const cz = heightAt(w, fx, fy), cx = x + 0.5, cy = y + 0.5;
  return isWalkable(w, cx, cy, cz) && isWalkable(w, cx - R, cy - R, cz) && isWalkable(w, cx + R, cy - R, cz) && isWalkable(w, cx - R, cy + R, cz) && isWalkable(w, cx + R, cy + R, cz); };
/** the sim's walk from a to b as core.js walkTo makes it (out of every exit zone but the goal's), its tiles and nodes */
function simWalk(w, a, b, near) {
  const stand = standOf(w), goal = oExitAt(w, b[0] + 0.5, b[1] + 0.5);
  const clear = (x, y, fx, fy) => { const e = oExitAt(w, x + 0.5, y + 0.5); return (!e || e === goal) && stand(x, y, fx, fy); };
  const stats = {}, path = findPath(a[0] + 0.5, a[1] + 0.5, b[0], b[1], clear, { near, stats });
  if (!path) return { path: null, tiles: Infinity, nodes: stats.nodes };
  let L = 0; for (let i = 1; i < path.length; i++) L += Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]);
  return { path, tiles: L, nodes: stats.nodes };
}
const exitMid = (g) => [Math.floor((g.exit[0] + g.exit[2]) / 2), Math.floor((g.exit[1] + g.exit[3]) / 2)];

test('the layout holds the plan\'s rules; the city builds in time, the same on every build, a town with the five services, solo, no fights', () => {
  assert.deepEqual(checkLayout(), []);
  const t0 = performance.now(), w = createOutdoor(7, 'city'), ms = performance.now() - t0;
  assert.ok(ms <= 300, `createOutdoor(seed, 'city') in ${ms.toFixed(0)} ms (≤ 300)`);
  assert.equal(w.kind, 'town'); assert.equal(w.city, 'solmere'); assert.equal(w.solo, true); assert.equal(w.region, 'solmere'); assert.equal(w.name, 'Solmere');
  assert.equal(w.W, CITY.W); assert.equal(w.H, CITY.H); assert.equal(w.GW * w.GH, 440 * 440, 'a 440² grid');
  assert.deepEqual(w.services.map((s) => s.kind).sort(), ['inn', 'shop', 'smith', 'tavern', 'temple']);
  for (const s of w.services) { const P = placeFor(s.kind); assert.equal(s.place, P.id); assert.deepEqual(s.door, P.door); assert.equal(s.name, P.name); }
  assert.equal(w.labels.filter((l) => l.service).length, 5, 'a plaque a service, at the town\'s heights');
  assert.deepEqual(Object.keys(w.arrivals).sort(), ['coach', 'default', 'greenwood', 'heights', 'reach', 'tidemark']);
  assert.equal(w.places.length, PLACES.length); assert.equal(w.signposts.length, SIGNPOSTS.length); assert.deepEqual(w.standins, []);
  assert.equal(w.structs.length, 0, 'no baked structs: the kit is the renderer\'s (C2)'); assert.equal(w.props.size, 0);
  assert.deepEqual(campsOf('solmere'), [], 'no spawn points'); assert.equal(w.enemies.length, 0);
  // the same build every time and on every slot's seed: a shared city (its own seed, CITY_SEED)
  const other = createOutdoor(91, 'city');
  assert.ok(other.blocked.every((v, i) => v === w.blocked[i]) && other.tmat.every((v, i) => v === w.tmat[i]), 'the same city on any seed');
  // every door, station, signpost, arrival and gate's inside on open ground; nothing outside the walls but the roads and the quay
  for (const P of PLACES) if (P.door) assert.ok(isWalkable(w, P.door[0] + 0.5, P.door[1] + 0.5), `${P.id}'s door open`);
  for (const s of [...STATIONS, ...SIGNPOSTS]) assert.ok(isWalkable(w, s.x + 0.5, s.y + 0.5), `${s.id} open`);
  for (const g of GATES) assert.ok(isWalkable(w, g.inside[0] + 0.5, g.inside[1] + 0.5), `inside ${g.id}`);
  for (const [k, a] of Object.entries(w.arrivals)) assert.ok(isWalkable(w, a.x, a.y), `arrival ${k}`);
  for (const P of PLACES) if (P.kind !== 'muster' && P.kind !== 'quay' && P.storeys) { const [x0, y0, x1, y1] = P.foot; assert.ok(!isWalkable(w, (x0 + x1) / 2, (y0 + y1) / 2), `${P.id} solid`); }
  assert.ok(!isWalkable(w, 196.5, 196.5), 'the Dry Basin solid'); assert.ok(isWalkable(w, 196.5, 40.5), 'the quay over the mud'); assert.ok(!isWalkable(w, 180.5, 40.5), 'the mud beside it walled');
  assert.ok(!isWalkable(w, CITY.walls[0] + 0.5, 100.5), 'the west wall'); assert.ok(!isWalkable(w, 300.5, CITY.walls[1] + 0.5), 'the north wall');
});

test('every door, station, signpost and gate reached by the sim\'s own walk from every arrival and signpost, each within its time at the hero\'s speed and its node budget', () => {
  const w = createOutdoor(7, 'city');
  const froms = [['arrival', [ARRIVAL.x, ARRIVAL.y]], ...GATES.filter((g) => g.land).map((g) => [`in ${g.id}`, [g.inside[0], g.inside[1]]]), ...SIGNPOSTS.map((s) => [`signpost ${s.id}`, [s.x, s.y]])];
  const doors = [...PLACES.filter((P) => P.door).map((P) => [P.id, P.door, 1]), ...GATES.map((g) => [g.id, g.exit ? exitMid(g) : g.inside, 0])];
  const spots = [...STATIONS.map((s) => [`station ${s.id}`, [s.x, s.y], 0]), ...SIGNPOSTS.map((s) => [`signpost ${s.id}`, [s.x, s.y], 1])];
  let most = 0, where = '', slowest = 0;
  const check = (fname, from, tname, to, near) => {
    const r = simWalk(w, from, to, near);
    assert.ok(r.path, `${fname} → ${tname}: no way (${r.nodes} nodes)`);
    assert.ok(r.nodes <= 60000, `${fname} → ${tname}: ${r.nodes} nodes, over the tap's budget`);
    const secs = r.tiles / PLAYER_SPEED, budget = walkOf(to, from).budget;
    assert.ok(secs <= budget, `${fname} → ${tname}: ${secs.toFixed(1)} s, over its ${budget} s`);
    if (r.nodes > most) { most = r.nodes; where = `${fname} → ${tname}`; } slowest = Math.max(slowest, secs);
  };
  for (const [fname, from] of froms) for (const [tname, to, near] of doors) check(fname, from, tname, to, near);
  assert.ok(most < 30000, `the most nodes a walk took: ${most} (${where})`);
  slowest = 0; for (const [tname, to, near] of [...doors, ...spots]) check('arrival', [ARRIVAL.x, ARRIVAL.y], tname, to, near);
  assert.ok(slowest <= 30, `the longest walk from the arrival ${slowest.toFixed(1)} s (the plan: the Sol Gate's exit 28 s by the streets)`);
});

test('the compass in the city: one distance field, the five services and the live places nearest first, each walked to its door and visited within its time', () => {
  const sim = inCity(7, 'reach'), rows = sim.destinations();
  for (const id of LISTED) assert.ok(rows.some((r) => r.id === 'place:' + id), id);
  for (const g of GATES.filter((q) => q.exit)) assert.ok(rows.some((r) => r.id === 'gate:' + g.id), g.id);
  assert.ok(rows.find((r) => r.id === 'gate:canal_gate').off, 'the Canal Gate: another day');
  assert.ok(!rows.some((r) => r.id === 'basin'), 'not while you\'re in the Basin'); assert.equal(rows.find((r) => r.id === 'road-out').tx, rows.find((r) => r.id === 'gate:quarry_gate').tx, 'the road out: the Reach\'s gate');
  const live = rows.filter((r) => !r.off && r.id !== 'quest');   // (the quest's row first, then the places by their walk) for (let i = 1; i < live.length; i++) assert.ok(live[i].steps >= live[i - 1].steps, 'nearest first');
  const t0 = performance.now(); for (let i = 0; i < 5; i++) { sim.world._cityField = null; sim.destinations(); }
  assert.ok((performance.now() - t0) / 5 < 60, 'a field, not a search a row');
  for (const id of LISTED) {
    const s = inCity(7, 'reach'), heard = listen(s, 'visited'), row = s.destinations().find((r) => r.id === 'place:' + id);
    s.commands.push({ type: 'goto', tx: row.tx, ty: row.ty, near: row.near, then: row.then, label: row.label });
    let n = 0; while (!heard.length && n < 1200) { s.tick(); n++; }
    const P = PLACES.find((q) => q.id === id), budget = walkOf(P.door).budget;
    assert.equal(heard.length, 1, `${id} visited`); assert.equal(heard[0].place, id);
    assert.ok(n / 20 <= budget, `${id}: ${(n / 20).toFixed(1)} s, over its ${budget} s`);
  }
  // a gate's row walks out on its land's road
  const s = inCity(7, 'reach'), g = s.destinations().find((r) => r.id === 'gate:sol_gate');
  s.commands.push({ type: 'goto', tx: g.tx, ty: g.ty, near: 0, label: g.label }); let n = 0;
  while (s.state.scene === 'city' && n < 1200) { s.tick(); n++; }
  assert.equal(s.state.region, 'heights'); assert.ok(n / 20 <= walkOf(exitMid(GATES.find((q) => q.id === 'sol_gate'))).budget, `the Sol Gate in ${(n / 20).toFixed(1)} s`);
  // the signposts list every live place and gate with its walk, static
  for (const sp of SIGNPOST_ROWS) { assert.ok(sp.rows.length >= LISTED.length + 4); for (const r of sp.rows) assert.ok(Number.isInteger(r.secs) && r.secs >= 0 && r.secs <= 40, `${sp.id}: ${r.id} ${r.secs}`); }
});

// every command of §4's table, each made when it's pushed from the company as it is then, with what it needs to get as far
// as the reach check (a member who's there, one benched, one fallen)
function commands(sim) {
  const S = sim.state, H = () => S.party[0], C = S.counters; C.gold = 1e7; C.embers = 1e4;
  push(sim, { type: 'hire', idx: 0 }); push(sim, { type: 'hire', idx: 1 }); push(sim, { type: 'hire', idx: 2 });   // (two in the party, one benched)
  const comp = () => S.party[1] || S.party[0], benched = () => S.bench.find((m) => !m.exp) || { id: 'x' }, worn = () => Object.values(H().gear || {}).find(Boolean) || { uid: 'x' };
  const perked = () => [...S.party, ...S.bench].find((m) => !m.main && m.perks && m.perks.length);
  return {
    tavern: [() => ({ type: 'boardAccept', id: 'x' }), () => ({ type: 'boardTurnIn', id: 'x' }), () => ({ type: 'hire', idx: 3 }), () => ({ type: 'askAround' }),
      () => (perked() ? { type: 'retrain', id: perked().id, idx: 0 } : null), () => ({ type: 'payWages' })],
    temple: [() => ({ type: 'respec', id: H().id }), () => ({ type: 'restyle', id: H().id, appearance: {} }), () => { comp().fallen = true; return { type: 'resurrect', id: comp().id }; }],
    inn: [() => ({ type: 'rest' }), () => ({ type: 'dismiss', id: S.party[1] ? S.party[1].id : 'x' }), () => ({ type: 'swap', slot: 1, id: benched().id }), () => ({ type: 'release', id: benched().id }),
      () => ({ type: 'expeditionSend', id: benched().id, kind: 'x' })],
    shop: [() => ({ type: 'buy', idx: 0 }), () => ({ type: 'buyScroll' }), () => ({ type: 'sell', uid: 'x' }), () => ({ type: 'buyBack', uid: 'x' })],
    smith: [() => ({ type: 'upgrade', uid: worn().uid }), () => ({ type: 'reforge', uid: worn().uid })],
    coach: [() => ({ type: 'coach', to: 'ashgate' })],
  };
}
/** what a refused command mustn't change */
const business = (sim) => { const s = sim.snapshot(); return JSON.stringify({ c: s.counters, p: s.party, b: s.bench, bag: s.bag.map((i) => i.uid), q: s.quests, tav: s.tavern, sh: s.shops, bb: s.buyback, scene: s.scene, temple: s.temple, inn: s.innDay }); };

test('reach in the city: each service\'s commands refused out of reach of its door, saying where it is, and taken within it', () => {
  const sim = inCity(7, 'reach'); sim.state.created = true; sim.state.reached.add('ashgate');
  atDoorOf(sim, placeFor('tavern'));
  const table = commands(sim);
  assert.equal(sim.state.party.length, 3); assert.equal(sim.state.bench.length, 1); assert.ok(sim.state.party[1].id.startsWith('solmere-'), 'the Lamphall\'s own sellswords');
  let n = 0;
  for (const [kind, cmds] of Object.entries(table)) {
    const P = placeFor(kind), far = farLine(kind);
    assert.equal(far, `${P.name.charAt(0).toUpperCase()}${P.name.slice(1)} is in ${{ tavern: 'the Beacon quarter', temple: 'the Archive quarter', inn: 'the Palace quarter', shop: 'the Canal quarter', smith: 'the Mint', coach: 'the Basin' }[kind]}`);
    for (const make of cmds) {
      const cmd = make(); if (!cmd) continue; n++;
      atDoorOf(sim, kind === 'coach' ? placeFor('tavern') : placeFor('coach'));   // (somewhere else in the city: another place's door)
      if (kind !== 'coach') assert.ok(!atService(sim.world, kind, sim.state.player));
      const before = business(sim), heard = listen(sim, 'refused');
      push(sim, cmd);
      assert.deepEqual(heard.map((e) => e.reason), [far], `${cmd.type} out of reach: refused, saying where`);
      assert.equal(business(sim), before, `${cmd.type} out of reach changes nothing`);
      atDoorOf(sim, P); sim.state.player.x += CITY_REACH - 0.6;   // (at the edge of its reach)
      if (kind !== 'coach') assert.ok(atService(sim.world, kind, sim.state.player));
      const near = listen(sim, 'refused'); push(sim, make() || cmd);
      assert.ok(!near.some((e) => e.reason === far), `${cmd.type} within reach: not refused for it (${near.map((e) => e.reason)})`);
    }
  }
  assert.ok(n >= 20, `${n} commands`);
  assert.equal(sim.world.name, 'Ashgate', 'the coach, taken at the coach stand');
});

test('within reach a service does its business in the city: rest, hire, a scroll bought, a respec, the coach; a visit', () => {
  const sim = inCity(7, 'reach'); sim.state.created = true; const C = sim.state.counters; C.gold = 5000;
  const heard = listen(sim, 'rested', 'hired', 'traded', 'respec', 'visited', 'refused', 'coach');
  atDoorOf(sim, placeFor('inn')); push(sim, { type: 'rest' });
  atDoorOf(sim, placeFor('tavern')); push(sim, { type: 'hire', idx: 0 });
  atDoorOf(sim, placeFor('shop')); push(sim, { type: 'buyScroll' });
  atDoorOf(sim, placeFor('temple')); push(sim, { type: 'respec', id: sim.state.party[0].id });
  push(sim, { type: 'visit', place: 'hospice' }); push(sim, { type: 'visit', place: 'mint_forge' }); push(sim, { type: 'visit', place: 'dry_basin' }); push(sim, { type: 'visit', place: 'nowhere' });
  assert.deepEqual(heard.map((e) => e.k), ['rested', 'hired', 'traded', 'respec', 'visited', 'refused']);
  assert.deepEqual(heard.find((e) => e.k === 'visited'), { k: 'visited', place: 'hospice', kind: 'service', service: 'temple' });
  assert.equal(heard.at(-1).reason, 'The Mint Forge is in the Mint');
  assert.equal(placeAt(sim.world, sim.state.player.x, sim.state.player.y).id, 'hospice');
  // the coach, from the coach stand: to a town reached, counted from Solmere
  sim.state.reached.add('ashgate'); atDoorOf(sim, placeFor('coach'));
  assert.deepEqual(trip(sim.state, sim.world, 'ashgate'), { from: 'solmere', days: 1, fare: 10, pickup: 0 }); assert.equal(trip(sim.state, sim.world, 'solmere'), null);
  push(sim, { type: 'coach', to: 'ashgate' });
  assert.equal(sim.world.name, 'Ashgate'); assert.equal(heard.at(-1).k, 'coach'); assert.equal(heard.at(-1).from, 'solmere'); assert.equal(heard.at(-1).fare, 10);
});

test('the other towns don\'t change: Thornwick and Saltmere take every service from anywhere in town, and a visit there does nothing', () => {
  for (const region of ['vale', 'fens']) {
    const sim = createSim(7, undefined, { scene: 'town', region }); sim.tick(); done(sim, 'ch1_ember_in_the_fist'); sim.state.created = true;
    assert.equal(sim.world.city, undefined); assert.equal(sim.world.solo, undefined);
    const a = sim.world.arrivals.overland || sim.world.arrivals.default; put(sim, a.x, a.y);   // (by the gate, far from every door)
    for (const kind of ['tavern', 'temple', 'inn', 'shop', 'smith']) assert.equal(atService(sim.world, kind, sim.state.player), hasService(sim.world, kind), `${region} ${kind}`);
    const table = commands(sim), heard = listen(sim, 'refused', 'visited', 'rested');
    for (const [kind, cmds] of Object.entries(table)) for (const make of cmds) { const cmd = make(); if (cmd && kind !== 'coach') push(sim, cmd); }
    push(sim, { type: 'rest' }); push(sim, { type: 'visit', place: 'lamphall' });
    assert.ok(!heard.some((e) => e.k === 'refused' && / is in /.test(e.reason)), `${region}: no reach refusals (${heard.filter((e) => e.k === 'refused').map((e) => e.reason)})`);
    assert.ok(heard.some((e) => e.k === 'rested')); assert.ok(!heard.some((e) => e.k === 'visited'));
  }
});

test('companions in the city: in the party and the snapshot, held on the hero, still; back in formation at every way out', () => {
  const ways = [['the Quarry Gate', (s) => outBy(s, 'quarry_gate')], ['the coach', (s) => { atDoorOf(s, placeFor('coach')); push(s, { type: 'coach', to: 'thornwick' }); }],
    ['the Scroll', (s) => { const it = s.state.bag.find((q) => q.base === 'homeward'); push(s, { type: 'useItem', uid: it.uid }); }]];
  for (const [name, leave] of ways) {
    const sim = createSim(7, undefined, { scene: 'town', region: 'vale' }); sim.tick(); done(sim, ...LANDS_DONE);
    sim.commands.push({ type: 'createHero', cls: 'fighter', look: 'hero_knight', origin: 'thornwick_born', name: 'Aldric' }); sim.tick();
    sim.state.counters.gold = 1e6; push(sim, { type: 'hire', idx: 0 }); push(sim, { type: 'hire', idx: 1 });
    const ids = sim.state.party.map((m) => m.id); assert.equal(ids.length, 3);
    // into the city by the Reach's road (the coach would do as well)
    sim.state.reached.add('ashgate'); sim.state.reached.add('solmere'); push(sim, { type: 'coach', to: 'solmere' });
    assert.equal(sim.state.scene, 'city'); assert.equal(sim.state.region, 'vale', 'the land you came from');
    const p = sim.state.player; assert.ok(Math.hypot(p.x - sim.world.arrivals.coach.x, p.y - sim.world.arrivals.coach.y) < 1, 'set down at the coach stand');
    const row = sim.destinations().find((r) => r.id === 'place:mint_forge'); sim.commands.push({ type: 'goto', tx: row.tx, ty: row.ty, near: 1 });
    for (let i = 0; i < 80; i++) { sim.tick(); for (const m of sim.state.party.slice(1)) { assert.equal(m.x, p.x); assert.equal(m.y, p.y); assert.ok(!m.moving); } }
    assert.deepEqual(sim.state.party.map((m) => m.id), ids, 'in the party');
    assert.deepEqual(JSON.parse(JSON.stringify(sim.snapshot())).party.map((m) => m.id), ids, 'in the snapshot');
    stepAside(sim); leave(sim);
    assert.notEqual(sim.state.scene, 'city', `out by ${name}`);
    const q = sim.state.player;
    for (const m of sim.state.party.slice(1)) { const d = Math.hypot(m.x - q.x, m.y - q.y); assert.ok(d > 0.3 && d < 6, `${name}: ${m.name} in formation (${d.toFixed(2)})`); assert.ok(isWalkable(sim.world, m.x, m.y)); }
    for (let i = 0; i < 40; i++) sim.tick();
    assert.ok(sim.state.party.slice(1).some((m) => m.x !== q.x || m.y !== q.y), `${name}: walking with the hero again`);
  }
});

test('no fights in the city: no camps, no road, no foes, nobody met; a walk through it never starts a fight', () => {
  const sim = inCity(5, 'tidemark'), heard = listen(sim, 'battleStart', 'wave');
  assert.deepEqual(sim.world.npcs, []); assert.deepEqual(sim.world.pickets || [], []);
  for (const id of ['place:long_quay', 'place:chandlery']) { const r = sim.destinations().find((q) => q.id === id); sim.commands.push({ type: 'goto', tx: r.tx, ty: r.ty, near: 1 }); for (let i = 0; i < 600; i++) sim.tick(); }
  assert.equal(sim.battle, null); assert.equal(heard.length, 0); assert.equal(sim.world.enemies.length, 0);
});

test('the roads in: each land\'s road comes in at its own gate, the city open with the Reach; the gates out keep their lands\' gates, the Canal Gate shut', () => {
  for (const land of ['reach', 'tidemark', 'greenwood', 'heights']) {
    const sim = createSim(3, undefined, { scene: 'overland', region: land }); sim.tick(); done(sim, 'ch1_ember_in_the_fist', 'ch2_the_last_office');
    const heard = listen(sim, 'townReached', 'landShut');
    const e = sim.world.exits.find((q) => q.to === 'city'); assert.equal(e.arrive, land); assert.ok(!e.shut && !e.closed && !e.region, 'always open: you\'re on that land');
    intoCity(sim);
    assert.equal(sim.state.scene, 'city'); assert.equal(sim.state.region, land);
    const g = GATES.find((q) => q.land === land), p = sim.state.player;
    assert.ok(Math.hypot(p.x - (g.inside[0] + 0.5), p.y - (g.inside[1] + 0.5)) < 1, `${land}: in by ${g.name}`);
    assert.deepEqual(heard.filter((q) => q.k === 'townReached').map((q) => q.town), ['solmere']); assert.ok(sim.state.reached.has('solmere'));
    // each gate on: shut with its land, with its line; the Canal Gate always
    for (const G of GATES.filter((q) => q.exit)) {
      stepAside(sim); outBy(sim, G.id);
      const open = G.land && sim.landOpen(G.land);
      if (open) { assert.equal(sim.state.region, G.land, G.id); assert.equal(sim.world.kind, 'overland'); assert.ok(Math.hypot(sim.state.player.x - sim.world.arrivals.solmere.x, sim.state.player.y - sim.world.arrivals.solmere.y) < 2, `${G.id}: out at the land's Solmere road`); intoCity(sim); }
      else { assert.equal(sim.state.scene, 'city', `${G.id} shut`); assert.equal(heard.filter((q) => q.k === 'landShut').at(-1).line, G.shut); }
    }
    assert.ok(sim.landOpen('reach'));
  }
  assert.equal(gateFor('vale'), 'quarry_gate'); assert.equal(gateFor('fens'), 'quarry_gate'); assert.equal(gateFor('heights'), 'sol_gate');
});

test('the tracked quest\'s row leads out of the city by its land\'s gate; a board job back to the Lamphall', () => {
  const sim = inCity(7, 'greenwood');
  sim.state.quests.ch5_arrears = { st: QS.ACTIVE, step: 0, n: [0] }; sim.state.tracked = 'ch5_arrears';
  const q = sim.destinations()[0]; assert.equal(q.id, 'quest');
  const tithe = sim.destinations().find((r) => r.id === 'gate:tithe_gate'); assert.equal(q.tx, tithe.tx); assert.equal(q.ty, tithe.ty);
  assert.equal(cityBoardLand(25, () => true), 'reach'); assert.equal(cityBoardLand(40, (r) => r !== 'tidemark'), 'reach'); assert.equal(cityBoardLand(3, () => true), 'vale');
  sim.state.party[0].level = 25; atDoorOf(sim, placeFor('tavern')); sim.tick();
  assert.equal(sim.state.board.region, 'reach', 'the Lamphall posts the land whose band holds the hero');
  const job = sim.board.offers()[0]; assert.ok(job && job.region === 'reach');
  put(sim, ARRIVAL.x + 0.5, ARRIVAL.y + 0.5); const no = listen(sim, 'refused'); push(sim, { type: 'boardAccept', id: job.id });
  assert.deepEqual(no.map((e) => e.reason), ['The Lamphall is in the Beacon quarter']);
  atDoorOf(sim, placeFor('tavern')); push(sim, { type: 'boardAccept', id: job.id }); assert.equal(sim.state.quests[job.id].st, QS.ACTIVE);
  sim.state.quests[job.id].st = QS.READY; sim.state.tracked = job.id; put(sim, ARRIVAL.x + 0.5, ARRIVAL.y + 0.5);
  const back = sim.destinations()[0], lamp = sim.destinations().find((r) => r.id === 'place:lamphall'); assert.equal(back.id, 'quest'); assert.equal(back.tx, lamp.tx);
});

test('the coach: Solmere a stop once stood in, open with the Reach; the city counts its trips from itself', () => {
  assert.deepEqual(COACH.solmere, { name: 'Solmere', land: 'reach', scene: 'city' });
  assert.equal(days('frosthold', 'tollhaven'), 4); assert.equal(fare('frosthold', 'rookstead'), 40); assert.equal(days('thornwick', 'solmere'), 3);
  const sim = createSim(7, undefined, { scene: 'town', region: 'vale' }); sim.tick(); sim.state.counters.gold = 500;
  const no = listen(sim, 'refused'); push(sim, { type: 'coach', to: 'solmere' }); assert.deepEqual(no.map((e) => e.reason), ['The road there is shut']);
  done(sim, 'ch1_ember_in_the_fist', 'ch2_the_last_office'); push(sim, { type: 'coach', to: 'solmere' }); assert.equal(no.at(-1).reason, 'You haven’t been there yet');
  sim.state.reached.add('solmere'); push(sim, { type: 'coach', to: 'solmere' });
  assert.equal(sim.state.scene, 'city'); assert.equal(sim.state.counters.gold, 470, 'three days'); assert.equal(sim.state.region, 'vale');
  push(sim, { type: 'coach', to: 'solmere' }); assert.equal(sim.state.scene, 'city', 'not to the city you\'re in');
  put(sim, 100.5, 152.5); push(sim, { type: 'coach', to: 'thornwick' }); assert.equal(no.at(-1).reason, 'The coach stand is in the Basin');
  atDoorOf(sim, placeFor('coach')); push(sim, { type: 'coach', to: 'thornwick' }); assert.equal(sim.world.name, 'Thornwick'); assert.equal(sim.state.counters.gold, 440);
});

test('the Homeward Scroll works in the city: home to the town of the land you came in from', () => {
  for (const [land, town] of [['tidemark', 'Tollhaven'], ['reach', 'Ashgate'], ['vale', 'Thornwick']]) {
    const sim = inCity(7, land), it = makeItem('homeward', 1, 'common', { uid: 'scroll1' });
    sim.state.bag.push(it); push(sim, { type: 'useItem', uid: 'scroll1' });
    assert.equal(sim.state.scene, 'town'); assert.equal(sim.world.name, town); assert.ok(!sim.state.bag.some((q) => q.uid === 'scroll1'));
  }
});

test('the save: v61 (or later), a save made in the city comes back in the city where the hero stood; a v60 save loads as it is; a newer one is refused', () => {
  assert.ok(SAVE_VERSION >= 61);   // (v62: the Action-RPG rules' flag, arpg.test.mjs)
  const sim = inCity(9, 'tidemark'); sim.state.counters.gold = 300; put(sim, 270.5, 145.5); sim.tick();
  const snap = JSON.parse(JSON.stringify(sim.snapshot()));
  assert.equal(snap.scene, 'city'); assert.equal(snap.region, 'tidemark'); assert.ok(snap.reached.includes('solmere'));
  assert.ok(!('standins' in snap) && !('signposts' in snap) && !('solo' in snap), 'nothing of the city\'s runtime saved');
  const m = migrate({ version: SAVE_VERSION, savedAt: 1, data: snap }), back = createSim(9); back.restore(m.data); back.tick();
  assert.equal(back.state.scene, 'city'); assert.equal(back.world.city, 'solmere'); assert.equal(back.state.region, 'tidemark');
  assert.ok(Math.abs(back.state.player.x - 270.5) < 0.01 && Math.abs(back.state.player.y - 145.5) < 0.01, 'where the hero stood');
  assert.ok(back.state.reached.has('solmere'));
  assert.equal(JSON.stringify(back.snapshot().party), JSON.stringify(snap.party));
  // a v60 save (no city in it) loads as it is: no migration
  const old = JSON.parse(JSON.stringify(createSim(9, undefined, { scene: 'town', region: 'vale' }).snapshot()));
  const m60 = migrate({ version: 60, savedAt: 2, data: old }); assert.equal(m60.version, SAVE_VERSION); assert.deepEqual(m60.data, old);
  const r = createSim(9); r.restore(m60.data); assert.equal(r.state.scene, 'town'); assert.equal(r.world.name, 'Thornwick');
  // a build reads only its own version or older: the next one is refused, as a build at 60 refuses a v61
  assert.equal(migrate({ version: SAVE_VERSION + 1, savedAt: 3, data: snap }), null);
});

test('determinism: a session in the city replays to the same end hash, and two runs of it are the same', () => {
  const run = () => {
    const sim = inCity(11, 'reach'); sim.state.counters.gold = 2000;
    const ss = startSession(sim, { scene: 'city', region: 'reach' });
    for (const id of ['place:lamphall', 'place:mint_forge', 'place:coach_stand']) {
      const r = sim.destinations().find((q) => q.id === id); sim.commands.push({ type: 'goto', tx: r.tx, ty: r.ty, near: r.near, then: r.then });
      for (let i = 0; i < 400; i++) sim.tick();
      if (id === 'place:lamphall') { sim.commands.push({ type: 'hire', idx: 0 }); sim.tick(); }
    }
    return ss.stop();
  };
  const a = run(), b = run();
  assert.equal(a.endHash, b.endHash);
  assert.equal(replaySession(a).hash, a.endHash);
});
