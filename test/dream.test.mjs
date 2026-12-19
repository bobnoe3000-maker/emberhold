// The Lampdream (a PROTOTYPE: docs/dream-region-proposal.md): Stillhome builds as a preview land no road, coach or quest
// leads to; its pieces are walled where they're drawn; the dreads are in no family and no site's hall, so no fight the
// game has fills with them; and their tells do what they say (the snip drains, the hush silences, the door pulls and
// knocks down, the rush carries the Sheeted down its lane, the words raise Sleepers).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createOutdoor } from '../src/sim/outdoor.js';
import { isWalkable } from '../src/sim/world.js';
import { DREAM_PIECES, DREAM_ARRIVE, DREAM_LANE, DREAM_PATH, DREAM_FIGURES } from '../src/sim/dream.js';
import { FAMILIES, BOSSES, ENEMIES, DREAD } from '../src/sim/battle.js';
import { SITES } from '../src/sim/sites.js';
import { CAMPS, campsOf, campLevel, postOf, CAMP_BY, gearOf, toughOf } from '../src/sim/camps.js';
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

test('the dreads: in no family but the dream\'s, no camp but Stillhome\'s, no site hall; the Last Word a boss only the Stage and Stillhome place', () => {
  for (const k of DREADS) assert.ok(ENEMIES[k], k);
  for (const [id, F] of Object.entries(FAMILIES)) if (id !== 'dream') for (const k of DREADS) assert.ok(!F.melee.includes(k) && !F.ranged.includes(k) && F.elite !== k, `${id} names ${k}`);
  for (const c of CAMPS) if (c.region !== 'dream') for (const k of [...DREADS, 'the_last_word']) assert.ok(!c.band.includes(k) && c.boss !== k, `${c.id} names ${k}`);
  for (const S of Object.values(SITES)) assert.notEqual(S.family, 'dream');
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

// ── (round 5, docs/dream-region-proposal.md §7) the dreads as fights on Stillhome: spawn points (camps.js) that meet their
// dreamer, the Last Word a boss at its camp, and the preview with the company of the slot it was opened from

const segD = (px, py, [x0, y0], [x1, y1]) => { const dx = x1 - x0, dy = y1 - y0, t = Math.max(0, Math.min(1, ((px - x0) * dx + (py - y0) * dy) / (dx * dx + dy * dy))); return Math.hypot(px - x0 - t * dx, py - y0 - t * dy); };
const lineD = (L, x, y) => { let d = 1e9; for (let i = 0; i + 1 < L.length; i++) d = Math.min(d, segD(x, y, L[i], L[i + 1])); return d; };

test('Stillhome has its dreads\' camps, one a kind and the Last Word, and no other land has them', () => {
  const list = campsOf('dream'), o = createOutdoor(1, 'overland', 'dream');
  assert.deepEqual(list.map((c) => c.band[0]).sort(), ['hush', 'opendoor', 'sheeted', 'the_last_word', 'wickwife']);
  assert.equal(list.filter((c) => c.boss).map((c) => c.boss).join(), 'the_last_word');
  for (const c of CAMPS) if (c.region !== 'dream') assert.ok(!c.meets && !c.boss, `${c.id}: no other land's spawn point meets its dreamer or holds a boss`);
  for (const r of ['vale', 'fens', 'reach', 'heights', 'tidemark', 'greenwood']) assert.ok(campsOf(r).every((c) => c.family !== 'dream'), r);
  for (const c of list) {
    assert.ok(c.meets && c.family === 'dream', c.id);
    c.band.forEach((_, i) => { const [x, y] = postOf(c, i); assert.ok(isWalkable(o, x, y), `${c.id}'s post ${i} on open ground`); });
    assert.ok(lineD(DREAM_LANE, c.x, c.y) > c.reach + 2, `${c.id}: the lane clear of its reach`);
    assert.ok(lineD(DREAM_PATH, c.x, c.y) > c.reach + 2, `${c.id}: the orchard path clear of its reach`);
    assert.ok(Math.hypot(c.x - DREAM_ARRIVE.x, c.y - DREAM_ARRIVE.y) > c.arena + 4, `${c.id}: the arrival clear of its arena`);
    for (const q of list) if (q !== c) assert.ok(Math.hypot(c.x - q.x, c.y - q.y) > c.reach + q.arena, `${c.id}'s reach clear of ${q.id}'s arena`);
    for (const [name, x, y] of DREAM_FIGURES) assert.ok(Math.hypot(x - c.x, y - c.y) > c.arena, `${name} at ${x},${y}: a figure that only stands, out of ${c.id}'s arena`);
  }
  assert.ok(!DREAM_FIGURES.some(([n]) => /creature_/.test(n)), 'the dreads stand as foes now, not figures');
});

test('a spawn point meeting its dreamer is at the hero\'s level and its `over`; every other at its own', () => {
  const st = (lv) => ({ party: [{ level: lv }] });
  for (const c of campsOf('dream')) for (const lv of [1, 12, 59]) assert.equal(campLevel(st(lv), c), lv + (c.over || 0));
  for (const c of CAMPS) if (c.region !== 'dream') assert.equal(campLevel(st(59), c), c.level, c.id);
  assert.equal(campLevel({ party: [] }, CAMP_BY.dream_hush), CAMP_BY.dream_hush.level, 'no hero: its own');
});

/** a company at `lv` (fighter, rogue, cleric) made in a town, carried into the dream as the preview carries a slot's */
function company(lv, seed = 1) {
  const town = createSim(seed, undefined, { scene: 'town' }); town.state.counters.gold = 1e9;
  for (const i of [1, 3]) { town.commands.push({ type: 'hire', idx: i }); town.tick(); }
  for (const m of town.state.party) { m.level = lv; m.attrs = null; autoAllocate(m); m.gear = starterKit(m); m.hp = statsFor(m).maxHp; m.mp = statsFor(m).maxMp; }
  return JSON.parse(JSON.stringify(town.snapshot()));
}

test('the preview takes a slot\'s company in: read back as a save is, put on Stillhome\'s lane, the copy untouched', () => {
  const snap = company(59), keep = JSON.stringify(snap), sim = createSim(7, undefined, { scene: 'overland', region: 'dream' });
  assert.equal(sim.dreamIn(snap), true);
  assert.equal(sim.world.region, 'dream'); assert.equal(sim.world.kind, 'overland');
  assert.deepEqual(sim.state.party.map((m) => [m.cls, m.level]), [['fighter', 59], ['rogue', 59], ['cleric', 59]]);
  assert.ok(Math.hypot(sim.state.player.x - DREAM_ARRIVE.x, sim.state.player.y - DREAM_ARRIVE.y) < 1, 'at the arrival');
  assert.equal(JSON.stringify(snap), keep, 'the slot\'s copy is read, never written');
});

test('walking into each of Stillhome\'s camps starts its fight at the hero\'s level (and its `over`)', () => {
  for (const lv of [1, 12, 59]) {
    const sim = createSim(3, undefined, { scene: 'overland', region: 'dream' }); sim.dreamIn(company(lv));
    for (const c of campsOf('dream')) {
      let got = null, boss = null; const off = sim.bus.on('battle', (b) => { if (b.on && b.camp === c.id) got = b.level; });
      const ob = sim.bus.on('bossWave', (b) => { boss = b.id; });
      const p = sim.state.player; p.x = p.px = c.x; p.y = p.py = c.y + c.reach - 0.8;
      for (let t = 0; t < 10 && got === null; t++) sim.tick();
      const want = lv + (c.over || 0);
      assert.equal(got, want, `${c.id} at ${lv}`);
      assert.ok((sim.world.enemies || []).some((e) => !e.idle && e.kind === c.band[0] && e.lvl === want), `${c.id}: its dread in the fight at ${want}`);
      if (c.boss) assert.equal(boss, c.boss);
      if (typeof off === 'function') off(); if (typeof ob === 'function') ob();
      p.x = p.px = DREAM_ARRIVE.x; p.y = p.py = DREAM_ARRIVE.y; for (let t = 0; t < 20; t++) sim.tick();   // (walked off: the fight's let go)
      assert.equal(sim.battle, null, `${c.id}: walked out of`);
    }
  }
});

test('the Last Word on the green: the right party at 12 holds it, its words landing and its Sleepers rising', () => {
  const sim = createSim(5, undefined, { scene: 'overland', region: 'dream' }); sim.dreamIn(company(12));
  const c = CAMP_BY.dream_lastword, seen = { tells: 0, echoes: 0, down: false, cleared: false, lost: false };
  sim.bus.on('dread', (e) => { if (e.t === 'tell' && e.id === 'words') seen.tells++; if (e.t === 'echoes') seen.echoes += e.reached.length; });
  sim.bus.on('bossDown', (e) => { if (e.id === 'the_last_word') seen.down = true; });
  sim.bus.on('campCleared', (e) => { if (e.id === c.id) seen.cleared = true; });
  sim.bus.on('defeat', () => (seen.lost = true));
  const p = sim.state.player; p.x = p.px = c.x; p.y = p.py = c.y + c.reach - 0.8;
  for (let t = 0; t < 20 * 240 && !seen.cleared && !seen.lost; t++) sim.tick();
  assert.ok(seen.down && seen.cleared && !seen.lost, JSON.stringify(seen));
  assert.ok(seen.tells > 0 && seen.echoes > 0, `its words and its Sleepers: ${JSON.stringify(seen)}`);
});

test('(round 6) a dread at half its health calls its Sleepers back; the dream meets its dreamer\'s kit as well as its level', () => {
  const sim = createSim(5, undefined, { scene: 'overland', region: 'dream' }); sim.dreamIn(company(12));
  const c = CAMP_BY.dream_wickwife; let call = null;
  sim.bus.on('dread', (e) => { if (e.t === 'call') call = e; });
  const p = sim.state.player; p.x = p.px = c.x; p.y = p.py = c.y + c.reach - 0.8;
  for (let t = 0; t < 20 * 90 && !call; t++) sim.tick();
  assert.ok(call && call.reached.length === c.again.length, `the Wickwife called her Sleepers back: ${JSON.stringify(call)}`);
  assert.ok(sim.world.enemies.filter((e) => !e.idle && e.kind === 'sleeper').length >= c.again.length, 'they stand in the fight');
  // the kit: a plain one counts nothing, a better one more; never past 1; and the camps' toughness rises with both
  const plain = company(59).party, fine = plain.map((m) => ({ ...m, gear: Object.fromEntries(Object.entries(m.gear).map(([k, it]) => [k, it && { ...it, r: 'rare', up: 6 }])) }));
  assert.equal(gearOf(plain), 0); assert.ok(gearOf(fine) > 0.8 && gearOf(fine) <= 1, String(gearOf(fine)));
  for (const q of campsOf('dream')) { const a = toughOf(q, 12, 0), b2 = toughOf(q, 59, 0), g = toughOf(q, 59, 1); assert.ok(b2[0] >= a[0] && b2[1] >= a[1] && g[0] > b2[0] && g[1] >= b2[1], q.id); }
  for (const q of CAMPS) if (q.region !== 'dream') assert.ok(!q.tough && !q.again && !q.over, `${q.id}: no other land's spawn point made tougher`);
});
