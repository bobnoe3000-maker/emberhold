// Where a skill's look stands (src/render/landing.js; renderer.js spellEvent, spellsNow): where its blow falls, not where
// its foe stood as it was cast. The AAA evaluation, 2026-12-24: a Firebolt's flames burned on empty floor, some two tiles
// from the foe it struck.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { AFTER, landed, markAt } from '../src/render/landing.js';
import { createSkillFX } from '../src/render/skillfx.js';
import { createSim } from '../src/sim/core.js';
import { makeHero, makeMember, statsFor } from '../src/sim/party.js';
import { autoAllocate } from '../src/sim/attributes.js';
import { starterKit } from '../src/sim/items.js';

// a mage in a real fight (skillfx.test.mjs's), her events and where each one's foe stood as it landed
function fight(off) {
  const sim = createSim(20260807, undefined, { scene: 'dungeon' }), casts = new Map(), lands = [];
  sim.state.trials = { mage: 1, mage12: 1, fighter: 1 };
  sim.state.party = ['fighter', 'cleric', 'mage'].map((c, i) => { const m = i ? makeMember('c' + i, 'C' + i, c, 15) : makeHero({ cls: c }); m.level = 15; m.attrs = null; m.autoAttrs = true; autoAllocate(m); m.gear = starterKit(m); m.hp = statsFor(m).maxHp; m.mp = statsFor(m).maxMp; m.auto = { ...(m.auto || {}) }; for (const id of off) m.auto[id] = false; return m; });
  const L = sim.world.level, r = L.rooms.find((q) => q !== L.entrance && q !== L.descentRoom && q.size === 'large'), P = sim.state.player;
  sim.world.roomLevels.set(r.id, 15); P.x = P.px = r.cx + 0.5; P.y = P.py = r.cy + 0.5;
  sim.bus.on('skill', (e) => {
    if (e.at === 'cast') casts.set(e.id + e.by, e);
    else if (e.at === 'land' && casts.has(e.id + e.by)) { const f = sim.world.enemies.find((o) => o.id === e.tid); lands.push({ cast: casts.get(e.id + e.by), e, at: f && { x: f.x, y: f.y } }); }
  });
  for (let t = 0; t < 20 * 90; t++) sim.tick();
  return lands;
}

test('a targeted skill lands on the foe it struck, though he walked on through the cast', () => {
  const lands = fight(['flare']).filter((q) => q.at && ['firebolt', 'frost_nova'].includes(q.e.id));
  assert.ok(lands.length >= 8, `landings: ${lands.length}`);
  let walked = 0;
  for (const q of lands) {
    const S = landed(q.cast, q.e);
    assert.ok(Math.hypot(S.tx - q.at.x, S.ty - q.at.y) < 0.3, `${S.id}: ${Math.hypot(S.tx - q.at.x, S.ty - q.at.y).toFixed(2)} tiles off its foe`);
    if (Math.hypot(q.cast.tx - q.at.x, q.cast.ty - q.at.y) > 1) walked++;
  }
  assert.ok(walked >= 1, 'and some had walked a tile or more since it was cast');
});

test('the renderer keeps the landing\'s place', () => {   // (its spells are a closure's: the line read)
  const src = readFileSync(new URL('../src/render/renderer.js', import.meta.url), 'utf8');
  assert.match(src, /S\.land = now; S\.e = landed\(S\.e, e\)/);
  assert.ok(!/\{ \.\.\.e, tx: S\.e\.tx, ty: S\.e\.ty/.test(src), 'never the cast\'s');
});

test('a Flare\'s mark goes with its foe till it strikes, then stays; its foe fallen, it strikes the nearest left', () => {
  assert.equal(AFTER.flare, 0.7); assert.equal(AFTER.judgement, 0.8);
  const ev = (id) => landed({ id, tx: 0, ty: 0, wind: 0.38 }, { id, tid: 7, tx: 10, ty: 10, r: 2.5 }), foe = (id, x, y, hp = 5) => ({ id, x, y, px: x - 1, py: y, hp });
  let S = { e: ev('flare') };
  assert.equal(markAt(S, null, [foe(7, 12, 10)], 1), null, 'not before it lands');
  assert.deepEqual(markAt(S, 0.3, [foe(7, 12, 10)], 0.5), { x: 11.5, y: 10 });
  assert.deepEqual(markAt(S, 0.71, [foe(7, 13, 10)], 1), { x: 13, y: 10 });
  assert.equal(markAt(S, 0.8, [foe(7, 14, 10)], 1), null, 'struck: it stays');
  S = { e: ev('flare') };
  assert.equal(markAt(S, 0.3, [foe(7, 12, 10, 0)], 1), null);
  assert.deepEqual(markAt(S, 0.7, [foe(7, 12, 10, 0), foe(8, 16, 10), foe(9, 14, 10)], 1), { x: 14, y: 10 }, 'battle.js: the nearest within twice its reach of where it was laid');
  S = { e: ev('flare') };
  assert.deepEqual(markAt(S, 0.7, [foe(8, 30, 10)], 1), { x: 10, y: 10 }, 'none: where it was laid');
  S = { e: ev('firebolt') };
  assert.equal(markAt(S, 0.3, [foe(7, 12, 10)], 1), null, 'a Firebolt\'s flames stay where it burst');
});

test('a Firebolt\'s blast, in our light, stays where it burst as Luminati\'s flames do', () => {
  const xs = [], P = new Proxy({}, { get: (_t, k) => (x) => { if (k === 'disc') xs.push(x); } }), fx = createSkillFX(P);
  const proj = (x, y) => ({ sx: x * 100, sy: 0, h: 0, key: 0 }), at = (x) => [{ u: { id: 7, hp: 5 }, foe: true, sx: x * 100, sy: 0, h: 0, key: 0 }];
  fx.event({ id: 'firebolt', at: 'land', cls: 'mage', by: 1, x: 0, y: 0, tid: 7, tx: 10, ty: 0, r: 0, reached: [] }, 0);
  fx.draw(200, proj, at(13));
  assert.ok(xs.length && xs.every((x) => Math.abs(x - 1000) < 100), `round 1000: ${Math.min(...xs)} to ${Math.max(...xs)}`);
});
