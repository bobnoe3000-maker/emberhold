// Solmere's interface, its pure parts (docs/solmere-plan.md step C3; src/ui/citymenu.js): the walk the hub bar and a
// signpost's row send (the compass's own goto to a door, `then: visit`) takes the hero there through the sim and opens
// the place (`visited`); a held place too; a gate's walk leaves by that gate; every signpost lists every live place and
// open gate with its walk and quarter, a held place saying so, a shut gate greyed; a tap on a signpost finds that post and
// no other; and content/city.json has a sheet for every place that isn't a service, with rows the UI knows.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createSim } from '../src/sim/core.js';
import { QS } from '../src/sim/quests.js';
import { PLACES, GATES, SIGNPOSTS, ARRIVAL } from '../src/sim/solmere.js';
import { LISTED, SIGNPOST_ROWS, quarterName } from '../src/sim/city.js';
import { visitWalk, gateWalk, signpostList, signpostAt, nearestSignpost } from '../src/ui/citymenu.js';

const words = JSON.parse(readFileSync(new URL('../content/city.json', import.meta.url), 'utf8'));
const LANDS_DONE = ['ch1_ember_in_the_fist', 'ch2_the_last_office', 'ch3_quota', 'ch4_seventh_voice', 'ch5_paid_in_full'];
function inCity(open = true) {
  const sim = createSim(7, undefined, { scene: 'city', region: 'reach' }); sim.tick();
  for (const id of open ? LANDS_DONE : LANDS_DONE.slice(0, 2)) sim.state.quests[id] = { st: QS.DONE, step: 0, n: [] };
  return sim;
}
/** run the sim until the walk ends (or a limit), counting seconds */
function walkOut(sim, cmd, secs = 60) {
  sim.commands.push(cmd); sim.tick();
  let t = 0; while (sim.state.player.path && t < secs * 20) { sim.tick(); t++; }
  return t / 20;
}

test('the bar\'s walk (and a signpost row\'s) gets the hero to each place\'s door and the sim opens it there', () => {
  for (const P of PLACES.filter((q) => q.door)) {
    const sim = inCity(), heard = []; sim.bus.on('visited', (e) => heard.push(e.place));
    const cmd = /** @type {any} */ (visitWalk(P.id));
    assert.deepEqual(cmd.then, { type: 'visit', place: P.id }); assert.equal(cmd.near, 1);
    const s = walkOut(sim, cmd);
    assert.deepEqual(heard, [P.id], `${P.id}: visited on arrival (${s.toFixed(1)} s)`);
    if (LISTED.includes(P.id)) assert.ok(s <= 30, `${P.id}: ${s} s`);
  }
  for (const P of PLACES.filter((q) => !q.door)) assert.equal(visitWalk(P.id), null, `${P.id}: a landmark has no walk`);
});

test('a gate\'s walk leaves the city by it while its land is open, and every signpost lists every live place and gate', () => {
  const sim = inCity(), w = sim.world;
  const s = walkOut(sim, /** @type {any} */ (gateWalk(w, 'arch')), 40);
  for (let i = 0; i < 40 && sim.world.city; i++) sim.tick();
  assert.ok(!sim.world.city && sim.world.kind === 'overland' && sim.world.region === 'tidemark', `out by the imperial arch (${s} s)`);
  assert.equal(gateWalk(w, 'breach'), null, 'the breach leads only to the quay');

  const shut = (land) => land === 'reach';   // (every land but the Reach shut, as on the day the city opens)
  for (const post of SIGNPOST_ROWS) {
    const rows = signpostList(post, shut, words.signpost);
    const places = rows.filter((r) => r.place).map((r) => r.place), gates = rows.filter((r) => r.gate).map((r) => r.gate);
    assert.deepEqual([...places].sort(), PLACES.filter((p) => p.door).map((p) => p.id).sort(), `${post.id}: every place with a door`);
    assert.deepEqual([...gates].sort(), GATES.filter((g) => g.exit).map((g) => g.id).sort(), `${post.id}: every gate with a road`);
    for (const r of rows) {
      assert.ok(Number.isInteger(r.secs) && r.secs > 0, `${post.id} ${r.key}: ${r.secs} s`);
      if (r.place) { const P = PLACES.find((p) => p.id === r.place); assert.ok(r.sub.startsWith(quarterName(P.quarter)), `${r.key}: its quarter`); assert.equal(r.off, false); assert.equal(r.sub.includes(words.signpost.held), !P.live, `${r.key}: held or not`); }
    }
    assert.equal(rows.find((r) => r.gate === 'quarry_gate').off, false, 'the Reach\'s gate open');
    assert.ok(rows.find((r) => r.gate === 'arch').off && rows.find((r) => r.gate === 'arch').sub.endsWith(words.signpost.shut), 'the Tidemark\'s shut, saying so');
    assert.ok(rows.find((r) => r.gate === 'canal_gate').off && rows.find((r) => r.gate === 'canal_gate').sub === words.signpost.closed, 'the Canal Gate: another day');
    const live = rows.filter((r) => r.place && !r.sub.includes(words.signpost.held));
    for (let i = 1; i < live.length; i++) assert.ok(live[i].secs >= live[i - 1].secs, `${post.id}: live places nearest first`);
  }
});

test('a tap on a signpost finds that post and no other; the nearest from the arrival is the Basin\'s', () => {
  for (const s of SIGNPOSTS) {
    assert.equal(signpostAt(s.x, s.y)?.id, s.id, `${s.id} at its foot`);
    assert.equal(signpostAt(s.x - 3, s.y - 3)?.id, s.id, `${s.id} up its post`);
    assert.equal(signpostAt(s.x + 4, s.y + 4), null, `${s.id}: off to the south-east is the street`);
  }
  for (let y = 0; y < 400; y++) for (let x = 0; x < 400; x++) { let n = 0; for (const s of SIGNPOSTS) { const dx = x - s.x, dy = y - s.y; if (dx >= -4 && dx <= 1 && dy >= -4 && dy <= 1 && Math.abs(dx - dy) <= 2) n++; } assert.ok(n <= 1, `${x},${y}`); }
  assert.equal(nearestSignpost(ARRIVAL.x, ARRIVAL.y).id, 'basin');
});

test('content/city.json: a sheet for every place that isn\'t a service, rows the UI knows, held ones saying so', () => {
  const others = PLACES.filter((p) => p.door && !p.service).map((p) => p.id).sort();
  assert.deepEqual(Object.keys(words.places).sort(), others);
  for (const [id, W] of Object.entries(words.places)) {
    const P = PLACES.find((p) => p.id === id);
    assert.equal(!!W.held, !P.live, `${id}: held exactly when the place is`);
    for (const a of W.acts || []) assert.ok(['partyup', 'bowl', 'coach', 'tower', 'chronicle', 'wall'].includes(a.do), `${id}: ${a.do}`);
  }
  assert.deepEqual(words.places.muster_yard.acts.map((a) => a.do), ['partyup']);
  assert.deepEqual(words.places.coach_stand.acts.map((a) => a.do), ['coach']);
  assert.deepEqual(words.places.long_quay.acts.map((a) => a.do), ['tower']);
  assert.deepEqual(words.places.bowl_office.acts.map((a) => a.do), ['bowl']);
});
