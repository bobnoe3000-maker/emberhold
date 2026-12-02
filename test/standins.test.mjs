// Solmere's stand-ins (docs/solmere-plan.md §8, step C4; src/sim/standins.js): a pure function of the seed and the slot's
// clock; the counts by the part of the day; on the city's open ground, off every door, apart at their stations; lines
// only from content, one every 30–60 s; nothing granted and nothing saved (a session replays to the same hash with them
// on and off); the raid's Invite seat; and the roster's names against canon (copy-review.md §8 rule 1).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createStandins, ROSTER, LINES, slotsOf, STANDIN, STANDIN_SEED, COACH_STEP, STANDIN_NAMES, openGround, rosterOf, inTownAt, standinsAt, lineAt } from '../src/sim/standins.js';
import { PLACES, STATIONS, BASIN, CITY, GATES } from '../src/sim/solmere.js';
import { standIns, RAID } from '../src/sim/raid.js';
import { BOSSES } from '../src/sim/battle.js';
import { createOutdoor } from '../src/sim/outdoor.js';
import { isWalkable } from '../src/sim/world.js';
import { createSim, TICK_DT } from '../src/sim/core.js';
import { startSession, replaySession, stateHash } from '../src/sim/replay.js';
import { DAY_S } from '../src/sim/heroes.js';
import { partOf } from '../src/sim/npcs.js';

const CONTENT = JSON.parse(readFileSync(new URL('../content/standins.json', import.meta.url), 'utf8'));
const WORLD = readFileSync(new URL('../docs/emberfall-world.md', import.meta.url), 'utf8');
const crowd = createStandins(), SLOTS = slotsOf();
const DOORS = PLACES.filter((p) => p.door).map((p) => p.door);
const SOLID = PLACES.filter((p) => p.kind !== 'muster' && p.kind !== 'quay' && p.id !== 'dry_basin');
const onDoor = (s) => DOORS.some(([dx, dy]) => Math.floor(s.x) === dx && Math.floor(s.y) === dy);
const inFoot = (s) => SOLID.find((p) => s.x > p.foot[0] && s.x < p.foot[2] && s.y > p.foot[1] && s.y < p.foot[3]) || null;
const [WX0, WY0, WX1, WY1] = CITY.walls;
const outside = (s) => s.x < WX0 || s.x > WX1 || s.y > WY1 || (s.y < WY0 && Math.abs(s.x - 196) > 3);   // (past a gate, on its road; the quay is the city's)
const near = (a, b, d) => Math.hypot(a.x - b.x, a.y - b.y) <= d;
/** sample t over a span @param {number} from @param {number} to @param {number} step */
function* times(from, to, step) { for (let t = from; t < to; t += step) yield t; }

test('a pure function of the seed and the clock: the same crowd, where it stands, what it says', () => {
  const a = createStandins(), b = createStandins(STANDIN_SEED);
  for (const t of [0, 12.5, 450, 899.95, 900, 1777.3, 3599, 3600 * 7 + 1234.5, 86400 + 5]) {
    assert.deepEqual(a.at(t), b.at(t), `t ${t}`);
    assert.deepEqual(a.inTown(t), b.inTown(t));
  }
  // the order queried doesn't matter (the caches are only caches)
  const c = createStandins(), late = c.at(3600 * 9 + 300); c.at(10);
  assert.deepEqual(late, createStandins().at(3600 * 9 + 300));
  assert.deepEqual(a.says(0, 3600), b.says(0, 3600));
  assert.deepEqual(standinsAt(450), a.at(450), 'the module\'s names run the default crowd');
  assert.deepEqual(inTownAt(450), a.inTown(450));
  const other = createStandins(STANDIN_SEED + 1);
  assert.notDeepEqual(other.inTown(450), a.inTown(450), 'another seed, another crowd');
  // the renderer's interpolation: px/py where it stood a tick before
  for (const s of a.at(1200.05, TICK_DT)) { const was = a.at(1200, 0).find((q) => q.id === s.id); if (was) { assert.ok(Math.abs(was.x - s.px) < 1e-9 && Math.abs(was.y - s.py) < 1e-9, s.id); } }
});

test('how many by the part of the day: 30 at dawn, 48 by day, 36 at dusk, 18 at night; never more than 18 round the Basin', () => {
  for (let P = 0; P < 12; P++) {
    const t0 = P * 900, want = STANDIN.counts[P % 4];
    assert.equal(crowd.inTown(t0 + 1).length, want, `part ${P}`);
    assert.equal(new Set(crowd.inTown(t0 + 1)).size, want);
    for (const t of [t0 + 150, t0 + 450, t0 + 700]) assert.equal(crowd.at(t).length, want, `everyone in by mid-part (t ${t})`);
  }
  assert.deepEqual([0, 1, 2, 3].map((k) => partOf(k * 900 + 1)), [0, 1, 2, 3], 'dawn · day · dusk · night (npcs.js partOf)');
  let most = 0, everyone = 0;
  for (const t of times(0, DAY_S * 2, 2)) {
    const a = crowd.at(t); everyone = Math.max(everyone, a.length);
    most = Math.max(most, a.filter((s) => near(s, BASIN, STANDIN.basin.r)).length);
  }
  assert.ok(most <= 18, `at most 18 within 24 tiles of the Basin (${most})`);
  assert.ok(most >= 6, `and the Basin has its crowd (${most})`);
  assert.ok(everyone <= 48 + 24, `a turn's leavers on their way out and its newcomers on their way in (${everyone})`);
  // ?dev&standins=N: everyone's parts held at N (figperf)
  const held = createStandins(STANDIN_SEED, { count: 24 });
  assert.equal(held.inTown(100).length, 24); assert.equal(held.inTown(1000).length, 24); assert.equal(held.at(450).length, 24);
});

test('on the city\'s open ground, off every door, never in a footprint or over the Basin; the stations\' slots kept apart', () => {
  for (const q of SLOTS) {
    assert.ok(openGround(q.x, q.y) && !inFoot(q), `slot at ${q.x},${q.y}`);
    assert.ok(DOORS.every(([dx, dy]) => Math.abs(q.x - (dx + 0.5)) >= 2 || Math.abs(q.y - (dy + 0.5)) >= 2), `slot ${q.x},${q.y} 2+ tiles off every door`);
  }
  for (const st of STATIONS) assert.ok(SLOTS.some((q) => STATIONS[q.st].id === st.id), `${st.id} has a slot`);
  const city = createOutdoor(20260807, 'city');
  for (const q of SLOTS) assert.ok(isWalkable(city, q.x, q.y), `slot ${q.x},${q.y} walkable in the sim's city`);
  const bad = [];
  for (const t of times(0, DAY_S, 1.5)) {
    const a = crowd.at(t, 0), seated = new Map();
    for (const s of a) {
      if (onDoor(s)) bad.push(`${t}: ${s.id} on a door`);
      const f = inFoot(s); if (f) bad.push(`${t}: ${s.id} in ${f.id}`);
      if (Math.hypot(s.x - BASIN.x, s.y - BASIN.y) < BASIN.r + 0.5) bad.push(`${t}: ${s.id} on the Basin`);
      if (!outside(s) && !openGround(s.x, s.y)) bad.push(`${t}: ${s.id} off the open ground at ${s.x.toFixed(1)},${s.y.toFixed(1)}`);
      if (!isWalkable(city, s.x, s.y)) bad.push(`${t}: ${s.id} where the sim's city is solid, ${s.x.toFixed(1)},${s.y.toFixed(1)}`);
      if (s.station) { const k = `${s.x},${s.y}`; if (seated.has(k)) bad.push(`${t}: ${s.id} and ${seated.get(k)} in one slot`); seated.set(k, s.id); }
    }
    if (bad.length > 5) break;
  }
  assert.deepEqual(bad, []);
});

test('they walk the streets at a stroll, and come and go only by the coach or past a gate', () => {
  const c = createStandins(), dt = 0.25, step = STANDIN.speed * dt + 1e-6;
  let was = new Map(c.at(0, 0).map((s) => [s.id, s]));
  const pops = [];
  for (const t of times(dt, DAY_S / 2, dt)) {
    const now = new Map(c.at(t, 0).map((s) => [s.id, s]));
    for (const [id, s] of now) {
      const p = was.get(id);
      if (p) assert.ok(Math.hypot(s.x - p.x, s.y - p.y) <= step, `${id} at ${t}: a step of ${Math.hypot(s.x - p.x, s.y - p.y).toFixed(2)}`);
      else pops.push(s);
    }
    for (const [id, p] of was) if (!now.has(id)) pops.push(p);
    was = now;
  }
  assert.ok(pops.length > 50, 'the crowd turns over');
  const ways = [COACH_STEP, ...GATES.filter((g) => g.land).map((g) => g)];
  for (const s of pops) assert.ok(near(s, COACH_STEP, STANDIN.speed * dt + 0.01) || outside(s), `${s.id} came or went at ${s.x.toFixed(1)},${s.y.toFixed(1)}`);
  assert.ok(ways.length === 5);
  // they stop where their manner likes, and stand, sit or queue as the station says
  const a = c.at(3600 + 1350);
  const acts = new Set(a.map((s) => s.act));
  for (const act of ['walk', 'sit', 'stand', 'queue']) assert.ok(acts.has(act) || act === 'queue', `someone at ${act}`);
  assert.ok(a.filter((s) => s.station).length >= a.length / 2, 'most are at a station');
  for (const s of a) if (s.station) assert.equal(s.act, STATIONS.find((q) => q.id === s.station).act);
});

test('lines: content\'s, one every 30–60 s and never two at once, said where they belong and when', () => {
  const ids = new Set(CONTENT.lines.map((l) => l.id)), says = crowd.says(0, DAY_S * 2);
  assert.ok(says.length >= (DAY_S * 2) / 60 && says.length <= (DAY_S * 2) / 30 + 1, `${says.length} lines in two days`);
  for (let i = 1; i < says.length; i++) {
    const gap = says[i].at - says[i - 1].at;
    assert.ok(gap >= 30 && gap <= 60, `a gap of ${gap.toFixed(1)} s at ${says[i].at.toFixed(0)}`);
    assert.ok(gap > STANDIN.line.bubble, 'never two at once');
  }
  for (const s of says) {
    assert.ok(ids.has(s.line), s.line);
    const L = LINES.find((l) => l.id === s.line), who = crowd.at(s.at, 0).find((q) => q.id === s.id);
    assert.ok(who, `${s.id} is in the city to say ${s.line}`);
    if (L.where !== 'any') assert.equal(who.place, L.where, `${s.line} said at ${L.where}`);
    if (L.when) assert.equal(['dawn', 'day', 'dusk', 'night'][partOf(s.at)], L.when, `${s.line} at ${L.when}`);
    assert.notEqual(L.when, 'ring', 'a region boss\'s line only in its window');
    if (L.name) { assert.ok(s.about && rosterOf(s.about) && s.about !== s.id); assert.ok(crowd.inTown(s.at).includes(s.about) || crowd.at(s.at, 0).some((q) => q.id === s.about)); }
    else assert.equal(s.about, null);
  }
  assert.ok(new Set(says.map((s) => s.line)).size >= LINES.length - 10, 'most of the lines get said');
  // the bubble: the line said at t, for its 4 s
  const s0 = says[3];
  assert.deepEqual(crowd.lineAt(s0.at + 1), s0); assert.deepEqual(lineAt(s0.at + 3.9), s0);
  assert.equal(crowd.lineAt(s0.at + STANDIN.line.bubble + 0.1), null);
  // a region boss's window: now and then its line, the rest as before
  const ring = crowd.says(0, 3600, { ring: 'kingstone' }), plain = crowd.says(0, 3600);
  const told = ring.filter((s) => s.line === 'ring_kingstone').length;
  assert.ok(told >= 4 && told <= 12, `${told} in an hour`);
  assert.deepEqual(ring.map((s) => [s.id, s.at]), plain.map((s) => [s.id, s.at]), 'the same speakers at the same moments');
});

test('the content and the sim agree: every stand-in, every line, its tags', () => {
  assert.equal(CONTENT.roster.length, 72); assert.equal(ROSTER.length, 72);
  assert.deepEqual(CONTENT.roster.map((r) => [r.id, r.name, r.cls, r.home, r.band, r.manner, r.company.map((c) => c.found ? `found:${c.found}` : `${c.cls}:${c.rank}`), r.look || '']),
    ROSTER.map((r) => [r.id, r.name, r.cls, r.home, r.band, r.manner, r.company.map((c) => c.found ? `found:${c.found}` : `${c.cls}:${c.rank}`), r.look || '']));
  assert.deepEqual(CONTENT.lines.map((l) => [l.id, l.where, l.when || '', l.ring || '', /\{name\}/.test(l.text)]), LINES.map((l) => [l.id, l.where, l.when, l.ring, l.name]));
  assert.ok(CONTENT.lines.length >= 40);
  for (const l of CONTENT.lines) {
    assert.ok(!/\{(?!name\})/.test(l.text), `${l.id}: a name the only thing filled in`);
    assert.ok(!/\b(level|levels|xp|upgrade|dice|lol|ok|okay|gg)\b/i.test(l.text), `${l.id}: no mechanics or shorthand (copy-voice.md)`);
    assert.ok(!/\bforty\b/i.test(l.text) && !/^(Nobody|Somebody)/.test(l.text), `${l.id}: the style sheet's budgets (copy-review.md §8)`);
    const first = l.text.split(/[ ,.']/)[0];   // players' talk, lowercase: a capital only on a name (one the world doc writes mid-sentence)
    assert.ok(l.text[0] === l.text[0].toLowerCase() || new RegExp(`[a-z,] ${first}\\b`).test(WORLD), `${l.id}: players' talk, lowercase`);
  }
  const places = new Set(STATIONS.map((s) => s.place));
  for (const l of LINES) assert.ok(l.where === 'any' || places.has(l.where), l.id);
  for (const p of places) assert.ok(LINES.some((l) => l.where === p), `${p} has lines of its own`);
  for (const ring of ['kingstone', 'furnace_nine', 'first_pilgrim', 'the_grace', 'the_unpaid']) assert.ok(LINES.some((l) => l.ring === ring), ring);
  assert.equal(new Set(ROSTER.map((r) => r.id)).size, 72); assert.deepEqual(STANDIN_NAMES, ROSTER.map((r) => r.name));
  for (const r of ROSTER) assert.ok(r.band[0] >= 19 && r.band[1] <= 75 && r.band[0] < r.band[1], `${r.id}'s band`);
  assert.ok(ROSTER.filter((r) => r.band[0] <= 26).length >= 36, 'most where most players will be (19–40)');
});

test('the names clash with no canon name, nothing from another work, no Ember, Ash, Cinder or Kindle', () => {
  const words = (s) => String(s).split(/[^A-Za-z']+/).filter((w) => /^[A-Z]/.test(w) && w.length > 1).map((w) => w.replace(/'s$/, ''));
  const canon = new Map(), add = (src, s) => { for (const w of words(s)) if (!canon.has(w)) canon.set(w, src); };
  for (const f of readdirSync(new URL('../content/npcs/', import.meta.url))) add(`npc ${f}`, JSON.parse(readFileSync(new URL(`../content/npcs/${f}`, import.meta.url), 'utf8')).name);
  for (const [id, b] of Object.entries(BOSSES)) add(`boss ${id}`, b.name);
  const party = readFileSync(new URL('../src/sim/party.js', import.meta.url), 'utf8').match(/const NAMES = \{([\s\S]*?)\n\};/);
  assert.ok(party, 'party.js NAMES'); for (const m of party[1].matchAll(/'([^']+)'/g)) add('the hire pool', m[1]);
  const cr = JSON.parse(readFileSync(new URL('../content/creation.json', import.meta.url), 'utf8'));
  for (const list of Object.values(cr.names)) for (const n of list) add('creation', n);
  const ar = JSON.parse(readFileSync(new URL('../content/arena.json', import.meta.url), 'utf8'));
  for (const c of ar.companies) { add(`the Bowl ${c.id}`, c.player); for (const m of c.members) add(`the Bowl ${c.id}`, m.name); }
  const people = new Set(canon.keys());                            // (a handle's words are checked against people's names; a name's against the world doc's every one too)
  add('the world doc', WORLD);
  const DENY = /garruk|thrain|elric|coldharbour|wat tyler|tallowmere|ember|\bash|ash\b|cinder|kindl/i;
  const firsts = new Map();
  for (const r of ROSTER) {
    assert.ok(!DENY.test(r.name) && !/ash/i.test(r.name), `${r.name}: the deny list and the motif`);
    const parts = r.name.includes(' ') ? r.name.split(' ') : r.name.split('_').map((w) => w[0].toUpperCase() + w.slice(1));
    for (const w of parts) if (r.name.includes(' ') ? canon.has(w) : people.has(w)) assert.fail(`${r.name}: "${w}" is canon's (${canon.get(w)})`);
    if (r.name.includes(' ')) {
      const k = r.name.slice(0, 4);
      assert.ok(!firsts.has(k), `${r.name} and ${firsts.get(k)} too close`); firsts.set(k, r.name);
    }
  }
  assert.equal(new Set(ROSTER.map((r) => r.name)).size, 72);
});

test('nothing granted, nothing saved: a session in the city replays to the same hash with the stand-ins on and off', () => {
  const run = (on) => {
    const sim = createSim(20260807, undefined, { scene: 'city' }), ses = startSession(sim, { scene: 'city' }), c = createStandins();
    assert.equal(sim.world.city, 'solmere');
    const heard = [];
    if (on) sim.bus.on('standinSays', (s) => heard.push(s));
    for (let i = 0; i < 1600; i++) {
      if (i % 120 === 10) sim.commands.push({ type: 'move', x: [1, 0, -1, 0][(i / 120 | 0) % 4], y: [0, -1, 0, 1][(i / 120 | 0) % 4] });
      if (i === 900) sim.commands.push({ type: 'move', x: 0, y: 0 });
      const t0 = sim.state.t;
      sim.tick();
      if (on) {                                                    // (the C1 hook's one line, from outside: the world's crowd and its lines)
        sim.world.standins = c.at(sim.state.t, TICK_DT);
        for (const s of c.says(t0, sim.state.t, {})) sim.bus.emit('standinSays', s);
        c.hero(sim.world.standins[0].id, sim.state.t); c.invite(sim.state.t, sim.world.standins[0].id, sim.state.player);
      } else sim.world.standins = [];
      assert.equal(sim.battle, null, 'never a fight in the city');
    }
    const claim = ses.claim(), snap = sim.snapshot();
    return { hash: claim.endHash, replay: replaySession(claim).hash, snap, sim, heard };
  };
  const on = run(true), off = run(false);
  assert.equal(on.hash, off.hash, 'the same end hash with them on and off');
  assert.equal(on.replay, on.hash, 'and the replay (no stand-ins in it) agrees');
  assert.equal(stateHash(on.snap), stateHash(off.snap));
  assert.ok(on.sim.world.standins.length > 10 && on.heard.length >= 1, 'they were there, and talking');
  const json = JSON.stringify(on.snap);
  for (const r of ROSTER.slice(0, 72)) assert.ok(!json.includes(`"${r.name}"`) || r.name.length < 4, `${r.name} isn't in the save`);
  assert.ok(!json.includes('standin'), 'world.standins is runtime only');
  assert.deepEqual(on.snap.counters, off.snap.counters); assert.deepEqual(on.snap.bag, off.snap.bag);
  assert.deepEqual(on.snap.party.map((m) => [m.id, m.xp, m.level]), off.snap.party.map((m) => [m.id, m.xp, m.level]));
  for (const s of on.sim.world.standins) assert.ok(!on.sim.state.party.includes(s) && s.standin && !('hp' in s), 'a walker, never a member');
});

test('Invite: a stand-in in the city and in reach takes a raid seat, made as any stand-in is', () => {
  const t = 3600 + 450, here = crowd.at(t, 0), who = here.find((s) => s.station) || here[0];
  assert.equal(crowd.invite(t, who.id, { x: who.x + 3, y: who.y }), '');
  assert.match(crowd.invite(t, who.id, { x: who.x + 30, y: who.y }), /Walk over to/);
  const away = ROSTER.find((r) => !crowd.inTown(t).includes(r.id));
  assert.match(crowd.invite(t, away.id, { x: 0, y: 0 }), /has left the city/);
  assert.match(crowd.invite(t, 'nobody_at_all', { x: who.x, y: who.y }), /Nobody/);
  const H = { cls: 'fighter', level: 30, name: 'Ada' };
  const plain = standIns(9, 4, H, ['any', 'any']), asked = standIns(9, 4, H, [`standin:${who.id}`, 'any']);
  assert.equal(asked[0].name, who.name); assert.equal(asked[0].cls, who.cls); assert.equal(asked[0].invited, who.id);
  assert.ok(asked.every((m) => m.level === H.level && m.grade === RAID.grade && m.standin), 'the hero\'s level, the raid\'s grade: nothing new');
  assert.notEqual(asked[1].name, asked[0].name);
  assert.equal(plain.length, 2);
  const twice = standIns(9, 4, H, [`standin:${who.id}`, `standin:${who.id}`]);
  assert.notEqual(twice[1].name, who.name, 'one stand-in, one seat');
  assert.deepEqual(standIns(9, 4, H, ['bogus:x', 'any']).map((m) => m.cls), plain.map((m) => m.cls), 'a seat that names nobody is an Any');
  for (const m of standIns(9, 5, H, ['rogue', 'any'])) assert.ok(STANDIN_NAMES.includes(m.name), 'the raid draws from the one pool');
});

test('a stand-in\'s hero: its class, a level up its band, kit at the grade its level carries, its company for the indicator', () => {
  for (const r of ROSTER) {
    const h = crowd.hero(r.id, 0), later = crowd.hero(r.id, DAY_S * 400);
    assert.equal(h.cls, r.cls); assert.equal(h.name, r.name);
    assert.equal(h.level, r.band[0]); assert.equal(later.level, r.band[1], 'up its band with the days');
    assert.ok(h.standin && !h.rival && h.company.length === r.company.length);
    for (const c of h.company) assert.ok(c.level >= 1 && c.level <= h.level);
  }
  const top = crowd.hero('ansgar_whitlock', DAY_S * 400);
  assert.ok(Object.values(top.gear).filter((g) => g && g.r === 'rare').length >= 1, 'a Rare or two up high');
  assert.deepEqual(crowd.hero('tinpot', 5000), createStandins().hero('tinpot', 5000));
  assert.equal(crowd.hero('nobody', 0), null);
});
