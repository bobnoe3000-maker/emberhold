// the Action-RPG rules (a PROTOTYPE, src/sim/arpg.js, docs/arpg-motion-proposal.md §7 phases 3 and 4): off by default and
// nothing changes; the 'arpg' command validated, saved (v62) and replayed; the stick cuts the hero's wind-up, plants him
// for a swing held toward its target, and lets him swing as he arrives; the pack's tokens, alert, staggers, ranged band
// and spacing
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSim } from '../src/sim/core.js';
import { isWalkable } from '../src/sim/world.js';
import { statsFor } from '../src/sim/party.js';
import { autoAllocate } from '../src/sim/attributes.js';
import { starterKit } from '../src/sim/items.js';
import { fightOf } from '../src/sim/battle.js';
import { skillsOf } from '../src/sim/skills.js';
import { ARPG, swingHeld, flankCost, staggerOf } from '../src/sim/arpg.js';
import { CAMPS } from '../src/sim/camps.js';
import { startSession, verifySession, replaySession, stateHash } from '../src/sim/replay.js';
import { migrate, SAVE_VERSION } from '../src/persist/save.js';

const SEED = 20260807;
/** a lone hero (or more) at a level in the Barrows' large room at a room level, in kit, the rules on or off */
function fight({ lv = 10, rl = 4, cls = 'fighter', on = true, seed = SEED, tough = 1 } = {}) {
  const sim = createSim(seed, undefined, { scene: 'dungeon' }), H = sim.state.party[0], p = sim.state.player;
  H.cls = cls; H.level = lv; H.attrs = null; autoAllocate(H); H.gear = starterKit(H); H.hp = statsFor(H).maxHp; H.mp = undefined;
  const L = sim.world.level, r = L.rooms.find((q) => q !== L.entrance && !(L.plan && q === L.descentRoom) && q.size === 'large'); sim.world.roomLevels.set(r.id, rl);
  let best = null, bd = 1e9;
  for (const [k, c] of L.cells) { if (c.kind !== 'floor' || c.room !== r.id) continue; const [x, y] = k.split(',').map(Number); const d = Math.hypot(x - r.cx, y - r.cy); if (d < bd && isWalkable(sim.world, x + 0.5, y + 0.5)) { bd = d; best = [x, y]; } }
  p.x = p.px = best[0] + 0.5; p.y = p.py = best[1] + 0.5;
  if (on) sim.commands.push({ type: 'arpg', on: true });
  const keep = () => { if (tough > 1) H.hp = Math.max(H.hp, statsFor(H).maxHp * 0.5); };   // (tough: the hero kept standing, so the pack can be watched)
  return { sim, H, p, keep };
}
const up = (sim) => (sim.world.enemies || []).filter((e) => e.hp > 0 && !e.dead && !(e.spawn > 0));
const events = (sim, t) => { const out = []; sim.bus.on('combat', (c) => { if (c.t === t) out.push({ ...c, at: sim.state.t }); }); return out; };

test('pure: the stick holds a swing within 60° of its target and in reach; a boss or a plain blow never staggers', () => {
  assert.equal(swingHeld(1, 0, 2, 0, 0), true);
  assert.equal(swingHeld(1, 0, 1, 1.5, 0), true);                     // 56°
  assert.equal(swingHeld(-1, 0, 2, 0, 0), false);                     // a reversal
  assert.equal(swingHeld(0, 1, 2, 0, 0), false);                      // 90°
  assert.equal(swingHeld(1, 0, 2, 0, ARPG.cutReach + 0.1), false);    // the target far out of reach
  assert.equal(flankCost(0, -1, 0, 1), 0); assert.equal(flankCost(0, 1, 0, 1), ARPG.flankW);   // behind free, in front dear
  assert.equal(staggerOf({ boss: 'rat_king' }, true, true), 0);
  assert.equal(staggerOf({}, false, false), 0);
  assert.equal(staggerOf({}, true, false), ARPG.stagHeavy); assert.equal(staggerOf({}, false, true), ARPG.stagCrit);
  assert.equal(staggerOf({ elite: true }, true, false), ARPG.stagHeavy * ARPG.stagElite);
  assert.equal(staggerOf({ lvl: 9 }, true, false, 9), ARPG.stagHeavy); assert.equal(staggerOf({ lvl: 13 }, true, false, 9), 0, 'four up: none');
  assert.ok(staggerOf({ lvl: 12 }, true, false, 9) < ARPG.stagHeavy * 0.15, 'three up: a sliver');
  assert.ok(Math.abs(staggerOf({ lvl: 10 }, true, false, 9) - ARPG.stagHeavy * (1 - ARPG.stagLv)) < 1e-12);
});

test('the command: off by default, a boolean only, never mid-fight; saved only when on (v62) and restored', () => {
  const sim = createSim(SEED, undefined, { scene: 'dungeon' }), said = [];
  sim.bus.on('arpgRules', (e) => said.push(e.on));
  assert.equal(sim.state.arpg, false); assert.ok(!('arpg' in sim.snapshot()), 'no field in an off save: every other save as it was');
  sim.commands.push({ type: 'arpg', on: 'yes' }); sim.commands.push({ type: 'arpg' }); sim.tick();
  assert.equal(sim.state.arpg, false);
  sim.commands.push({ type: 'arpg', on: true }); sim.tick();
  assert.equal(sim.state.arpg, true); assert.deepEqual(said, [true]);
  const snap = JSON.parse(JSON.stringify(sim.snapshot())); assert.equal(snap.arpg, true);
  const back = createSim(SEED, undefined, { scene: 'dungeon' }); back.restore(migrate({ version: SAVE_VERSION, savedAt: 1, data: snap }).data); assert.equal(back.state.arpg, true);
  const old = { ...snap }; delete old.arpg; const was = createSim(SEED, undefined, { scene: 'dungeon' }); was.restore(migrate({ version: 61, savedAt: 1, data: old }).data);
  assert.equal(SAVE_VERSION, 62); assert.equal(was.state.arpg, false, 'a v61 save loads with the rules off');
  // mid-fight: refused, and nothing changes
  const f = fight({ on: false }), refused = []; f.sim.bus.on('refused', (e) => refused.push(e.reason));
  for (let i = 0; i < 20 * 5 && !f.sim.battle; i++) f.sim.tick();
  assert.ok(f.sim.battle, 'a fight under way');
  f.sim.commands.push({ type: 'arpg', on: true }); f.sim.tick();
  assert.equal(f.sim.state.arpg, false); assert.ok(refused.includes('Not in a fight'));
});

test('off: a sim told "off" plays exactly as one never told anything', () => {
  const a = fight({ on: false }), b = fight({ on: false });
  b.sim.commands.push({ type: 'arpg', on: false });
  for (let i = 0; i < 20 * 40; i++) { if (i % 90 === 30) { a.sim.commands.push({ type: 'move', x: 0.6, y: -0.5 }); b.sim.commands.push({ type: 'move', x: 0.6, y: -0.5 }); } a.sim.tick(); b.sim.tick(); }
  assert.equal(stateHash(a.sim.snapshot()), stateHash(b.sim.snapshot()));
  assert.deepEqual(up(a.sim).map((e) => [e.id, e.hp, +e.x.toFixed(6)]), up(b.sim).map((e) => [e.id, e.hp, +e.x.toFixed(6)]));
});

test('a session with the rules on replays exactly, and the rules change it', () => {
  const play = () => {
    const f = fight({ on: false, lv: 6, rl: 6 }), s = startSession(f.sim, { scene: 'dungeon' });
    f.sim.commands.push({ type: 'arpg', on: true });
    for (let i = 0; i < 20 * 45; i++) { if (i % 60 === 20) f.sim.commands.push({ type: 'move', x: (i % 120 ? 0.7 : -0.7), y: 0.4 }); f.sim.tick(); }
    return { f, s, claim: s.claim() };
  };
  const { s, claim, f } = play();
  assert.equal(f.sim.state.arpg, true);
  const r = verifySession(claim, { verified: s.startHash, elapsedMs: claim.ticks * 50 });
  assert.equal(r.ok, true, r.reason); assert.equal(r.hash, claim.endHash);
  assert.equal(play().claim.endHash, claim.endHash, 'the same commands, the same end');
  const without = { ...claim, log: claim.log.map(([t, cmds]) => [t, cmds.filter((c) => c.type !== 'arpg')]).filter(([, c]) => c.length) };
  assert.notEqual(replaySession(without).hash, claim.endHash, 'the same session with the rules off ends elsewhere');
});

/** wait for the hero's own swing (a blow or a strike, not a guard or a leap: battle.js begin) to start; true when it has */
function nextSwing(f, skip = 20 * 60) {
  if (!f.cast) { const kind = Object.fromEntries(skillsOf(f.H.cls).map((A) => [A.id, A.kind])); f.cast = { k: null }; f.sim.bus.on('skill', (e) => { if (e.at === 'cast' && e.by === f.H.id) f.cast.k = kind[e.id] || '?'; }); }
  for (let i = 0; i < skip; i++) { const n = f.H.atkN || 0; f.cast.k = null; f.sim.tick(); if ((f.H.atkN || 0) !== n && (!f.cast.k || f.cast.k === 'strike')) return true; }
  return false;
}
test('steering: the stick pushed away mid-swing cuts it on the tick it is taken (no blow, a short cooldown); off, the blow lands', () => {
  for (const on of [true, false]) {
    const f = fight({ on }), cuts = events(f.sim, 'cut'), blows = [];
    f.sim.bus.on('combat', (c) => { if ((c.t === 'hit' || c.t === 'miss') && !c.party) blows.push(f.sim.state.t); });
    let tried = 0, cut = 0, landed = 0, cdOk = true;
    while (tried < 6 && nextSwing(f)) {
      const l = Math.hypot(f.H.fx, f.H.fy); if (l < 1e-6) continue;
      tried++; const t0 = f.sim.state.t, n = cuts.length, b = blows.length;
      f.sim.commands.push({ type: 'move', x: -f.H.fx / l, y: -f.H.fy / l }); f.sim.tick();
      if (cuts.length > n) { cut++; assert.ok(cuts[cuts.length - 1].at - t0 <= 0.051, 'cut on the tick the push is taken'); if (f.H.cd > fightOf(f.H).interval * ARPG.cutCd + 1e-9) cdOk = false; }
      for (let k = 0; k < 12; k++) { f.sim.commands.push({ type: 'move', x: -f.H.fx / l, y: -f.H.fy / l }); f.sim.tick(); }
      if (blows.length > b && blows[b] - t0 < 0.4) landed++;
      for (let k = 0; k < 20; k++) f.sim.tick();
    }
    assert.ok(tried >= 4, `swings tried ${tried}`);
    if (on) { assert.equal(cut, tried, 'every swing cut'); assert.equal(landed, 0, 'no blow lands'); assert.ok(cdOk, 'its cooldown short'); }
    else { assert.equal(cut, 0); assert.ok(landed >= tried - 1, `off: the blows land (${landed} of ${tried})`); }
  }
});
test('steering: the stick held toward the swing\'s target plants the hero until the blow lands', () => {
  const f = fight({ on: true }), blows = []; f.sim.bus.on('combat', (c) => { if ((c.t === 'hit' || c.t === 'miss') && !c.party) blows.push(f.sim.state.t); });
  assert.ok(nextSwing(f));
  const l = Math.hypot(f.H.fx, f.H.fy), x0 = f.p.x, y0 = f.p.y, b = blows.length;
  for (let k = 0; k < 3; k++) { f.sim.commands.push({ type: 'move', x: f.H.fx / l, y: f.H.fy / l }); f.sim.tick(); }
  assert.ok(Math.hypot(f.p.x - x0, f.p.y - y0) < 1e-6, 'planted');
  for (let k = 0; k < 6; k++) { f.sim.commands.push({ type: 'move', x: f.H.fx / l, y: f.H.fy / l }); f.sim.tick(); }
  assert.ok(blows.length > b, 'the blow landed');
});
test('steering: steered at a foe, the hero swings as he comes into reach without letting go (off: not while steered)', () => {
  for (const on of [true, false]) {
    const f = fight({ on }); assert.ok(nextSwing(f));
    { const l = Math.hypot(f.H.fx, f.H.fy); for (let k = 0; k < 14; k++) { f.sim.commands.push({ type: 'move', x: -f.H.fx / l, y: -f.H.fy / l }); f.sim.tick(); } }   // (off out of reach, the cooldown run down)
    let swung = null, reach = null; const n = f.H.atkN, R = fightOf(f.H).range + 0.25;
    const nearest = () => up(f.sim).sort((a, b) => Math.hypot(a.x - f.p.x, a.y - f.p.y) - Math.hypot(b.x - f.p.x, b.y - f.p.y))[0];
    for (let k = 0; k < 40 && swung === null; k++) {
      const e = nearest(); if (!e) break;
      const dx = e.x - f.p.x, dy = e.y - f.p.y, d = Math.hypot(dx, dy);
      f.sim.commands.push({ type: 'move', x: dx / d, y: dy / d }); f.sim.tick();
      const q = nearest(); if (reach === null && q && Math.hypot(q.x - f.p.x, q.y - f.p.y) - (q.body || 0) <= R) reach = k;
      if (f.H.atkN !== n) swung = k;
    }
    if (on) { assert.ok(swung !== null, 'a swing while steered'); assert.ok(reach !== null && swung - reach <= 1, `in reach at ${reach}, swung at ${swung}`); }
    else assert.equal(swung, null);
  }
});

test('the pack: never more than ARPG.tokens melee foes hold a token on one member, and the rest wait', () => {
  const f = fight({ lv: 15, rl: 15, tough: 2 }); let most = 0, waited = 0;
  for (let i = 0; i < 20 * 40; i++) {
    f.sim.tick(); f.keep();
    const es = up(f.sim); let n = 0; for (const e of es) if (e.tokOn === f.H && e.tokUntil > f.sim.state.t) n++;
    most = Math.max(most, n); if (es.some((e) => e.waitT > 0)) waited++;
  }
  assert.ok(most >= 1 && most <= ARPG.tokens, `most holding a token on the hero: ${most}`);
  assert.ok(waited > 0, 'a foe waited on a token');
});
test('the pack: a spawn point\'s band stands calm at its posts and wakes together, each with its beat; a room\'s wave never stands calm', () => {
  const sim = createSim(SEED, undefined, { scene: 'overland', region: 'vale' }), c = CAMPS.find((q) => q.id === 'vale_picket'), H = sim.state.party[0], p = sim.state.player;
  sim.commands.push({ type: 'arpg', on: true }); sim.tick();
  H.level = c.level; H.attrs = null; autoAllocate(H); H.gear = starterKit(H); H.hp = statsFor(H).maxHp; sim.state.created = true;
  let at = null; for (let k = 0; k < 16 && !at; k++) { const a = k * Math.PI / 8, x = c.x + Math.cos(a) * (c.reach - 0.5), y = c.y + Math.sin(a) * (c.reach - 0.5); if (isWalkable(sim.world, x, y)) at = [x, y]; }
  p.x = p.px = at[0]; p.y = p.py = at[1];
  const alerts = events(sim, 'alert'), band = new Set(); let calm = 0, beat = 0, fought = false;
  for (let i = 0; i < 20 * 10; i++) { sim.tick(); fought ||= !!(sim.battle && sim.battle.camp); const es = up(sim).filter((e) => !e.idle && e.pack); for (const e of es) band.add(e.id); if (es.some((e) => e.calm > 0)) calm++; if (es.some((e) => e.beat > 0)) beat++; }
  assert.ok(fought, 'the spot\'s fight'); assert.ok(calm > 0, 'the band stood calm'); assert.ok(beat > 0, 'a beat');
  assert.equal(alerts.length, 1, 'one alert: the whole band at once');
  assert.ok(band.size >= 2 && [...band].every((id) => alerts[0].pack.includes(id)), JSON.stringify({ band: [...band], alert: alerts[0].pack }));
  const f = fight({ lv: 6, rl: 6 }); let roomCalm = 0; for (let i = 0; i < 20 * 20; i++) { f.sim.tick(); if (up(f.sim).some((e) => e.calm > 0)) roomCalm++; }
  assert.equal(roomCalm, 0);
});
test('the pack: a member\'s heavy blow or crit staggers a foe (its feet and next action held); a boss never', () => {
  const f = fight({ lv: 12, rl: 12, tough: 2 }), st = events(f.sim, 'stagger'); let held = 0;
  for (let i = 0; i < 20 * 60; i++) {
    const before = new Map(up(f.sim).filter((e) => e.stag > 0.06).map((e) => [e.id, [e.x, e.y, e.cd]]));
    f.sim.tick(); f.keep();
    for (const e of up(f.sim)) { const b = before.get(e.id); if (b && !(e.stun > 0 || e.frozen > 0 || e.knocked > 0)) { held++; assert.ok(Math.hypot(e.x - b[0], e.y - b[1]) < 0.31, 'feet held (a shove aside)'); assert.ok(e.cd >= b[2] - 1e-9, 'its cooldown held'); } }
  }
  assert.ok(st.length > 0 && held > 0, `staggers ${st.length}, ticks held ${held}`);
  for (const s of st) { const e = (f.sim.world.enemies || []).find((q) => q.id === s.id); if (e) assert.ok(!e.boss); }
});
test('the pack: ranged foes keep a band (fewer inside 3.5 tiles of the company) and no two foes stand within 0.9 tiles', () => {
  const near = (on) => {
    const f = fight({ lv: 6, rl: 6, on, tough: 2 }); let n = 0, inside = 0, pairs = 0;
    for (let i = 0; i < 20 * 90; i++) {
      f.sim.tick(); f.keep(); if (i % 10) continue;
      const es = up(f.sim);
      for (const e of es) if (e.bolt) { n++; if (Math.hypot(e.x - f.p.x, e.y - f.p.y) < 3.5) inside++; }
      for (let a = 0; a < es.length; a++) for (let b = a + 1; b < es.length; b++) if (Math.hypot(es[a].x - es[b].x, es[a].y - es[b].y) < 0.9) pairs++;
    }
    return { share: inside / Math.max(1, n), pairs };
  };
  const off = near(false), on = near(true);
  assert.ok(on.share < off.share, `inside 3.5: on ${(100 * on.share).toFixed(0)} % vs off ${(100 * off.share).toFixed(0)} %`);
  assert.equal(on.pairs, 0);
});
