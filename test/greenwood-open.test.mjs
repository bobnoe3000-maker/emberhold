// The Greenwood opens (GDD v1.167; world doc §3.8 v1.82; docs/greenwood-plan.md, step G2): a land once Act IV is done
// (The Seventh Voice), reached down the Tithe Road through Solmere's crossroads (regions.js SOLMERE), its overland the
// clan woods: Hollin Ford on the slow river, the Tithe Road ruled straight west to the Root Granary, Rookstead north of it
// in its ring of stones; Rookstead a town with the five services, no wall, and a coach stop. The Heights move to Act V's
// end, kept by a company that has stood in Frosthold.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSim } from '../src/sim/core.js';
import { QS } from '../src/sim/quests.js';
import { LANDS, SOLMERE } from '../src/sim/regions.js';
import { days, townOf, COACH } from '../src/sim/coach.js';
import { isWalkable } from '../src/sim/world.js';
import { createOutdoor, GREENWOOD, groundAt, G } from '../src/sim/outdoor.js';

const standIn = (sim, e) => { const p = sim.state.player; p.x = p.px = (e.x0 + e.x1) / 2; p.y = p.py = (e.y0 + e.y1) / 2; };
const done = (sim, ...ids) => { for (const id of ids) sim.state.quests[id] = { st: QS.DONE, step: 0, n: [] }; };
/** can you walk from a to b (tiles) on the world's ground @param {any} o */
const walk = (o, a, b) => {
  const seen = new Set(), q = [[Math.floor(a.x), Math.floor(a.y)]];
  while (q.length) {
    const [x, y] = q.shift(), k = x * 1000 + y;
    if (seen.has(k) || !isWalkable(o, x + 0.5, y + 0.5)) continue; seen.add(k);
    if (Math.abs(x - b.x) < 2 && Math.abs(y - b.y) < 2) return true;
    q.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
  }
  return false;
};

test('the Greenwood: shut until Act IV is done, then through Solmere down the Tithe Road and back; Rookstead on the coach', () => {
  assert.equal(LANDS.greenwood.opens, 'ch4_seventh_voice'); assert.equal(LANDS.greenwood.town, 'Rookstead');
  assert.equal(LANDS.heights.opens, 'ch5_paid_in_full', 'the Heights wait for Act V');
  assert.ok(SOLMERE.some((r) => r.land === 'greenwood'));
  const sim = createSim(13, undefined, { scene: 'overland', region: 'tidemark' }); sim.tick(); done(sim, 'ch2_the_last_office', 'ch3_quota');
  const asked = []; sim.bus.on('crossroads', (e) => asked.push(e));
  const west = sim.world.exits.find((e) => e.to === 'solmere');
  standIn(sim, west); for (let i = 0; i < 5; i++) sim.tick();
  assert.ok(!asked.at(-1).lands.some((l) => l.land === 'greenwood'), 'shut before Act IV');
  sim.commands.push({ type: 'solmere', land: 'greenwood' }); sim.tick(); assert.equal(sim.state.region, 'tidemark', 'a shut land: refused');
  done(sim, 'ch4_seventh_voice'); sim.tick(); standIn(sim, { x0: 20, y0: 20, x1: 21, y1: 21 }); for (let i = 0; i < 3; i++) sim.tick();
  standIn(sim, west); for (let i = 0; i < 5; i++) sim.tick();
  assert.ok(asked.at(-1).lands.some((l) => l.land === 'greenwood'), 'open at Act IV\'s end');
  sim.commands.push({ type: 'solmere', land: 'greenwood' }); sim.tick();
  assert.equal(sim.state.region, 'greenwood'); assert.equal(sim.world.name, 'The Greenwood');
  const p = sim.state.player; assert.ok(isWalkable(sim.world, p.x, p.y), 'in on the Tithe Road'); assert.ok(p.x > 248, 'at the land\'s east edge');
  assert.equal(COACH.rookstead.land, 'greenwood'); assert.equal(townOf('greenwood'), 'rookstead'); assert.equal(days('ashgate', 'rookstead'), 3); assert.equal(days('tollhaven', 'rookstead'), 3);
});

test('the overland: every arrival on open ground; every place walked to from Rookstead\'s stones; the Tithe Road ruled straight; the ford\'s causeway over the river', () => {
  for (const seed of [1, 7, 31]) {
    const o = createOutdoor(seed, 'overland', 'greenwood');
    for (const [k, a] of Object.entries(o.arrivals)) assert.ok(isWalkable(o, a.x, a.y), `${k} on open ground (seed ${seed})`);
    const A = o.arrivals.rookstead, { hollin, barn, tally, granary, stones, clearing } = GREENWOOD;
    for (const [name, at] of Object.entries({ solmere: o.arrivals.solmere, hollin: { x: hollin[0] - 14, y: hollin[1] }, barn: { x: barn[0], y: barn[1] - 6 }, tally: { x: tally[0], y: tally[1] },
      granary: { x: granary[0] + 7, y: granary[1] }, stones: { x: stones[0] + 8, y: stones[1] + 2 }, clearing: { x: clearing[0] + 4, y: clearing[1] - 4 } }))
      assert.ok(walk(o, A, at), `${name} walked to (seed ${seed})`);
    assert.equal(groundAt(o, hollin[0], hollin[1]).g, G.DECK, 'the causeway over the ford');
  }
});

test('Rookstead: the five services, no wall but a ring of stones, the great oak where the well would be; out between the tall stones and back', () => {
  const t = createOutdoor(1, 'town', 'greenwood');
  assert.equal(t.name, 'Rookstead'); assert.ok(t.unwalled);
  assert.deepEqual(t.services.map((s) => s.name).sort(), ['The Antler', 'The Hedge Shrine', 'The Horn and Hide', 'The Long Hearth', 'The Oak Forge']);
  const ids = t.structs.map((s) => s.id);
  assert.ok(!ids.some((i) => /curtain|tower|gatehouse/.test(i)), 'no wall'); assert.ok(ids.filter((i) => i === 'greenwood_menhir_1').length >= 20, 'the ring of stones');
  assert.ok(ids.includes('greenwood_greatoak_1') && ids.includes('greenwood_mootstone_1') && ids.filter((i) => i === 'greenwood_menhir_2').length === 2);
  const sim = createSim(5, undefined, { scene: 'town', region: 'greenwood' }); sim.tick(); done(sim, 'ch2_the_last_office', 'ch3_quota', 'ch4_seventh_voice');
  assert.equal(sim.world.name, 'Rookstead'); assert.ok(sim.state.reached.has('rookstead'), 'a coach stop once stood in');
  const out = sim.world.exits.find((e) => e.to === 'overland'); standIn(sim, out); for (let i = 0; i < 5; i++) sim.tick();
  assert.equal(sim.world.kind, 'overland'); assert.equal(sim.state.region, 'greenwood');
  const p = sim.state.player; assert.ok(isWalkable(sim.world, p.x, p.y)); assert.ok(Math.abs(p.x - sim.world.arrivals.rookstead.x) < 2, 'out at the stones');
  const gate = sim.world.exits.find((e) => e.to === 'town'); standIn(sim, gate); for (let i = 0; i < 5; i++) sim.tick();
  assert.equal(sim.world.kind, 'town'); assert.equal(sim.world.name, 'Rookstead');
});

test('a save in Rookstead comes back in Rookstead', () => {
  const sim = createSim(9, undefined, { scene: 'town', region: 'greenwood' }); sim.tick(); done(sim, 'ch2_the_last_office', 'ch3_quota', 'ch4_seventh_voice');
  const snap = JSON.parse(JSON.stringify(sim.snapshot())), back = createSim(9, undefined, { scene: 'town' }); back.restore(snap); back.tick();
  assert.equal(back.state.region, 'greenwood'); assert.equal(back.world.name, 'Rookstead');
});
