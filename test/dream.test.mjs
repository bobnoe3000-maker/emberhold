// The Lampdream (a PROTOTYPE: docs/dream-region-proposal.md): Stillhome builds as a preview land no road, coach or quest
// leads to; its pieces are walled where they're drawn; the dreads are in no family and no site's hall, so no fight the
// game has fills with them; and their tells do what they say (the snip drains, the hush silences, the door pulls and
// knocks down, the rush carries the Sheeted down its lane, the words raise Sleepers).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createOutdoor } from '../src/sim/outdoor.js';
import { isWalkable } from '../src/sim/world.js';
import { DREAM_PIECES, DREAM_ARRIVE, DREAM_LANE } from '../src/sim/dream.js';
import { FAMILIES, BOSSES, ENEMIES, DREAD } from '../src/sim/battle.js';
import { SITES } from '../src/sim/sites.js';
import { CAMPS } from '../src/sim/camps.js';
import { createSim } from '../src/sim/core.js';
import { statsFor } from '../src/sim/party.js';
import { starterKit } from '../src/sim/items.js';
import { autoAllocate } from '../src/sim/attributes.js';

const DREADS = ['wickwife', 'sheeted', 'hush', 'opendoor', 'sleeper'];

test('Stillhome: built on any seed the same, its pieces walled, the lane open from the arrival, no way out or in', () => {
  const o = createOutdoor(1, 'overland', 'dream'), o2 = createOutdoor(99, 'overland', 'dream');
  assert.equal(o.name, 'Stillhome'); assert.equal(o.region, 'dream');
  assert.deepEqual([...o.blocked], [...o2.blocked], 'no draw: the same village on every seed');
  assert.equal(o.exits.length, 0, 'no way out of the preview');
  assert.ok(isWalkable(o, DREAM_ARRIVE.x, DREAM_ARRIVE.y));
  for (const p of DREAM_PIECES) if (p.foot && !p.walk) assert.ok(!isWalkable(o, p.x + 0.2, p.y + 0.2), `${p.k} at ${p.x},${p.y} walled`);
  for (let i = 1; i + 1 < DREAM_LANE.length; i++) { const [x, y] = DREAM_LANE[i]; assert.ok(isWalkable(o, x, y), `the lane at ${x},${y}`); }
  for (const r of ['vale', 'fens', 'reach', 'heights', 'tidemark', 'greenwood']) for (const k of ['overland', 'town']) {
    const w = createOutdoor(1, k, r); assert.ok(!(w.exits || []).some((e) => e.region === 'dream' || e.to === 'dream'), `${r} ${k}: no way to the dream`);
  }
});

test('the dreads: in no family, no camp, no site hall; the Last Word a boss only the Stage places', () => {
  for (const k of DREADS) assert.ok(ENEMIES[k], k);
  for (const [id, F] of Object.entries(FAMILIES)) for (const k of DREADS) assert.ok(!F.melee.includes(k) && !F.ranged.includes(k) && F.elite !== k, `${id} names ${k}`);
  for (const c of CAMPS) for (const k of DREADS) assert.ok(!c.band.includes(k), `${c.id} names ${k}`);
  for (const [id, S] of Object.entries(SITES)) assert.ok(!Object.values(S.bosses || {}).includes('the_last_word'), `${id}'s hall`);
  assert.equal(BOSSES.the_last_word.dread, 'words');
  const cast = JSON.parse(readFileSync('assets/models/cast.json', 'utf8')).actors;
  for (const a of ['creature_wickwife', 'creature_sheeted', 'creature_hush', 'creature_opendoor', 'boss_lastword']) assert.ok(cast[a] && cast[a].clips.cast, `${a}: cast as a creature with its tell's clip`);
});

/** the right party at 12 in a Barrows room of one dread kind (or the Last Word in its hall), `secs` played */
function fight(kind, secs, seed = 1) {
  const town = createSim(seed, undefined, { scene: 'town' }); for (const i of [1, 3]) { town.state.counters.gold = 1e9; town.commands.push({ type: 'hire', idx: i }); town.tick(); }
  const sim = createSim(seed, undefined, { scene: 'dungeon', site: 'barrows' });
  sim.state.party.push(...town.state.party.slice(1).map((m) => ({ ...m })));
  for (const m of sim.state.party) { m.level = 12; m.attrs = null; autoAllocate(m); m.gear = starterKit(m); m.hp = statsFor(m).maxHp; m.mp = statsFor(m).maxMp; }
  const L = sim.world.level, boss = kind === 'boss', S = SITES[sim.world.site], was = S.bosses;
  if (boss) S.bosses = { ...(was || {}), [(sim.world.depth || 0) + 1]: 'the_last_word' };
  const r = boss ? L.descentRoom : L.rooms.find((q) => q !== L.entrance && q !== L.descentRoom);
  sim.world.roomLevels.set(r.id, 12);
  if (!boss) { /** @type {any} */ (FAMILIES).__dreadtest = { melee: [kind, kind], ranged: [kind, kind], elite: kind, undead: () => false }; r.family = '__dreadtest'; }
  let best = null, bd = 1e9; for (const [k, c] of L.cells) { if (c.kind !== 'floor' || c.room !== r.id) continue; const [x, y] = k.split(',').map(Number); const d = Math.hypot(x - r.cx, y - r.cy); if (d < bd && isWalkable(sim.world, x + 0.5, y + 0.5)) { bd = d; best = [x, y]; } }
  const p = sim.state.player; p.x = p.px = best[0] + 0.5; p.y = p.py = best[1] + 0.5;
  const seen = { tells: 0, hits: 0, hushed: 0, knocked: 0, drained: 0, echoes: 0, moved: 0 };
  sim.bus.on('dread', (e) => { if (e.t === 'tell') seen.tells++; if (e.t === 'echoes') seen.echoes += e.reached.length; });
  sim.bus.on('tellLand', (e) => { seen.hits += e.hit; if (e.kind === 'sweep') seen.drained += e.hit; });
  for (let t = 0; t < 20 * secs; t++) {
    const pos = new Map((sim.world.enemies || []).map((e) => [e.id, [e.x, e.y]]));
    sim.tick();
    for (const m of sim.state.party) { if (m.hushed > 2) seen.hushed++; if (m.knocked > 0.5) seen.knocked++; }
    for (const e of sim.world.enemies || []) { const q = pos.get(e.id); if (q && Math.hypot(e.x - q[0], e.y - q[1]) > 2) seen.moved++; }   // (a rush, a blink: more than a walk in a tick)
  }
  if (boss) S.bosses = was;
  delete /** @type {any} */ (FAMILIES).__dreadtest;
  return seen;
}

test('the dreads\' tells land as they say', () => {
  assert.ok(DREAD.snip.mp > 0 && DREAD.hush.hushed > 0 && DREAD.door.pull > 0 && DREAD.words.echoes > 0);
  const w = fight('wickwife', 40); assert.ok(w.tells > 0 && w.drained > 0, `the snip: ${JSON.stringify(w)}`);
  const h = fight('hush', 40); assert.ok(h.tells > 0 && h.hushed > 0 && h.moved > 0, `the hush and its blink: ${JSON.stringify(h)}`);
  const d = fight('opendoor', 40); assert.ok(d.tells > 0 && d.knocked > 0, `the door: ${JSON.stringify(d)}`);
  const s = fight('sheeted', 40); assert.ok(s.tells > 0 && s.moved > 0, `the rush: ${JSON.stringify(s)}`);
  const b = fight('boss', 40); assert.ok(b.tells > 0 && b.echoes > 0, `the words: ${JSON.stringify(b)}`);
});

test('a hushed member strikes plainly: no skill while the quiet holds', () => {
  const sim = createSim(3, undefined, { scene: 'dungeon', site: 'barrows' }), skills = [];
  sim.bus.on('skill', (e) => { if (sim.state.party[0].hushed > 0 && e.by === sim.state.party[0].id) skills.push(e.id); });
  sim.state.party[0].hushed = 1e9;
  for (let t = 0; t < 400; t++) sim.tick();
  assert.deepEqual(skills, []);
});
