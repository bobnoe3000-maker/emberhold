// Headless proof the sim core has zero DOM deps and is deterministic, now over a
// generated dungeon level (rooms + corridors + walls + abyss).
import { createSim, TICK_DT } from './src/sim/core.js';
import { resourceAt, materialAt, heightAt, isWalkable, propAt, hallGate } from './src/sim/world.js';
import { THEME_KEYS } from './src/sim/level.js';
import { mulberry32, streamSeed, STREAM } from './src/sim/rng.js';
import { rollRecipe } from './src/assetforge/doll.js';
import { statsFor } from './src/sim/party.js';
import { autoAllocate } from './src/sim/attributes.js';
import { makeItem, SLOTS } from './src/sim/items.js';
import { startSession, verifySession, stateHash } from './src/sim/replay.js';

const SEED = 20260807;
const sim = createSim(SEED);
const p = sim.state.player;
console.log('theme:', sim.world.theme, '| rooms:', sim.world.level.rooms.length);
console.log('spawn:', p.x.toFixed(2), p.y.toFixed(2), 'walkable:', isWalkable(sim.world, p.x, p.y));

// walk east for 100 ticks (5 seconds sim time) — the wall/abyss collision holds
const x0 = p.x, y0 = p.y;
for (let i = 0; i < 100; i++) { sim.commands.push({ type: 'move', x: 1, y: 0 }); sim.tick(); }
console.log('after 5s east: dx =', (p.x - x0).toFixed(2), 'dy =', (p.y - y0).toFixed(2), '| still walkable:', isWalkable(sim.world, p.x, p.y));

// find any harvestable in the level and chop it down
let found = null;
for (const k of sim.world.level.cells.keys()) {
  const [tx, ty] = k.split(',').map(Number);
  const kind = resourceAt(sim.world, tx, ty);
  if (kind) { found = { tx, ty, kind }; break; }
}
console.log('a resource:', found);
p.x = found.tx + 1.5; p.y = found.ty + 0.5;
const events = [];
sim.bus.on('harvested', (e) => events.push(e));
for (let i = 0; i < 3; i++) { sim.commands.push({ type: 'harvest', tx: found.tx, ty: found.ty }); sim.tick(); }
console.log('harvest events:', events, 'counters:', sim.state.counters);
console.log('resource gone:', resourceAt(sim.world, found.tx, found.ty) === null);

// determinism: fresh sim, same seed, same script → identical state
const sim2 = createSim(SEED); for (let i = 0; i < 100; i++) { sim2.commands.push({ type: 'move', x: 1, y: 0 }); sim2.tick(); }
const sim3 = createSim(SEED); for (let i = 0; i < 100; i++) { sim3.commands.push({ type: 'move', x: 1, y: 0 }); sim3.tick(); }
console.log('determinism (two runs, same path):', sim2.state.player.x === sim3.state.player.x && sim2.state.player.y === sim3.state.player.y);

// hero recipe stable across boots
const r1 = rollRecipe(mulberry32(streamSeed(SEED, STREAM.RECIPE)));
const r2 = rollRecipe(mulberry32(streamSeed(SEED, STREAM.RECIPE)));
console.log('hero recipe stable:', JSON.stringify(r1) === JSON.stringify(r2));

// save/load round-trip — park the hero on solid floor first (restore relocates
// an off-floor position, which is the whole point of the v2 change)
for (const k of sim.world.level.cells.keys()) { const [tx, ty] = k.split(',').map(Number); if (isWalkable(sim.world, tx + 0.5, ty + 0.5)) { p.x = p.px = tx + 0.5; p.y = p.py = ty + 0.5; break; } }
const snap = sim.snapshot();
const reloaded = createSim(SEED); reloaded.restore(snap);
const rp = reloaded.state.player;
console.log('save round-trip (player + counters):', rp.x === p.x && rp.y === p.y && rp.dir === p.dir && rp.mirror === p.mirror
  && reloaded.state.counters.wood === sim.state.counters.wood && reloaded.state.counters.stone === sim.state.counters.stone);
console.log('save round-trip (harvested stays gone):', resourceAt(reloaded.world, found.tx, found.ty) === null);

// partial-harvest HP survives a save
let res2 = null;
for (const k of sim.world.level.cells.keys()) {
  const [tx, ty] = k.split(',').map(Number);
  if ((tx !== found.tx || ty !== found.ty) && resourceAt(sim.world, tx, ty)) { res2 = { tx, ty }; break; }
}
p.x = res2.tx + 1.5; p.y = res2.ty + 0.5;
sim.commands.push({ type: 'harvest', tx: res2.tx, ty: res2.ty }); sim.tick();   // 1 of 3
const cont = createSim(SEED); cont.restore(sim.snapshot());
cont.state.player.x = res2.tx + 1.5; cont.state.player.y = res2.ty + 0.5;
let destroyed = false; cont.bus.on('harvested', () => { destroyed = true; });
for (let i = 0; i < 2; i++) { cont.commands.push({ type: 'harvest', tx: res2.tx, ty: res2.ty }); cont.tick(); }
console.log('save round-trip (partial harvest resumes):', destroyed);

// a stale save whose position is now void (worldgen changed) relocates to spawn
const stale = createSim(SEED);
stale.restore({ ...sim.snapshot(), player: { x: 0.5, y: 0.5, dir: 'down', mirror: false } });
const relocated = isWalkable(stale.world, stale.state.player.x, stale.state.player.y);
console.log('stale off-floor save relocates to walkable ground:', relocated);

// descent: tapping the stairs regenerates the level one deeper + relocates the hero
const dsim = createSim(SEED);
const droom = dsim.world.level.descentRoom, theme0 = dsim.world.theme;
dsim.state.player.x = droom.cx + 1.2; dsim.state.player.y = droom.cy + 0.5;
dsim.commands.push({ type: 'harvest', tx: droom.cx, ty: droom.cy }); dsim.tick();
const descended = dsim.state.depth === 1 && dsim.world.depth === 1 && dsim.world.level.rooms.length >= 3
  && isWalkable(dsim.world, dsim.state.player.x, dsim.state.player.y);
console.log('descend deepens the level:', descended, '|', theme0, '→', dsim.world.theme);

// loot: tapping a chest grants resources and consumes it
const csim = createSim(SEED);
let chest = null;
for (const [k, v] of csim.world.props) if (v === 'chest') { const [x, y] = k.split(',').map(Number); chest = { x, y }; break; }
let looted = true;
if (chest) {
  csim.state.player.x = chest.x + 1.2; csim.state.player.y = chest.y + 0.5;
  const w0 = csim.state.counters.wood;
  csim.commands.push({ type: 'harvest', tx: chest.x, ty: chest.y }); csim.tick();
  looted = csim.state.counters.wood > w0 && propAt(csim.world, chest.x, chest.y) === null;
}
console.log('chest loots + consumes:', chest ? looted : 'no chest (ok)');

// discovery: rooms reveal as the hero moves, and it survives a save round-trip
const discOK = sim.world.discovered.size >= 1;
const rdisc = createSim(SEED); rdisc.restore(sim.snapshot());
const discPersist = rdisc.world.discovered.size === sim.world.discovered.size;
console.log('discovery tracked + persisted:', discOK, discPersist);

// level terrain: floor/wall/abyss all present, elevation spans, deterministic
const { W, H } = sim.world.level, mix = {};
let zmin = 9, zmax = -1;
for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) {
  const m = materialAt(sim.world, x, y), z = heightAt(sim.world, x, y);
  mix[m] = (mix[m] || 0) + 1; if (z < zmin) zmin = z; if (z > zmax) zmax = z;
}
console.log('material mix:', mix);
console.log('elevation range z:', zmin, '..', zmax);
const w2 = createSim(SEED).world;
let detOk = true;
for (const [x, y] of [[10, 10], [40, 40], [55, 30], [70, 62]]) if (heightAt(w2, x, y) !== heightAt(sim.world, x, y) || materialAt(w2, x, y) !== materialAt(sim.world, x, y)) detOk = false;
console.log('terrain determinism (height + material):', detOk);

// every theme generates a connected, spawn-walkable level
let themesOk = true;
for (const t of THEME_KEYS) { const s = createSim(SEED, t); if (!isWalkable(s.world, s.state.player.x, s.state.player.y) || s.world.level.rooms.length < 3) { themesOk = false; console.log('  BAD theme', t); } }
console.log('all themes spawn-walkable + roomed:', themesOk);

// iso geometry: project → unproject round-trips exactly for all heights
import { project, unproject, screenDirToWorld, resolveTap } from './src/render/iso.js';
let isoOk = true;
for (let h = 0; h <= 2; h++) for (let x = -20; x <= 20; x += 3) for (let y = -20; y <= 20; y += 3) {
  const s = project(x, y, h), w = unproject(s.sx, s.sy, h);
  if (Math.abs(w.x - x) > 1e-9 || Math.abs(w.y - y) > 1e-9) isoOk = false;
}
console.log('iso project/unproject round-trip:', isoOk);
const dr = screenDirToWorld(2, 2), up = screenDirToWorld(0, -2);
console.log('iso drag mapping:', dr.x > 0 && dr.y > 0 && up.x < 0 && up.y < 0);
const snapAt = project(5.9, 5.1, 0);
const snapped = resolveTap(snapAt.sx, snapAt.sy, { heightAt: () => 0, hasResource: (x, y) => x === 5 && y === 5 });
console.log('iso fat-finger snap:', snapped.tx === 5 && snapped.ty === 5);
const lidAt = project(5.5, 5.5, 0), lid = resolveTap(lidAt.sx, lidAt.sy - 10, { heightAt: () => 0, hasResource: (x, y) => x === 5 && y === 5 });
console.log('iso tap on a chest lid:', lid.tx === 5 && lid.ty === 5);
if (snapped.tx !== 5 || snapped.ty !== 5 || lid.tx !== 5 || lid.ty !== 5) isoOk = false;

// Room battles: the difficulty contract (GDD §7.1, AGENTS.md rule 6; 2026-09-30). One helper puts a
// party (recommended builds, class kit at a chosen item level) in a room of a chosen level and lets it
// autobattle without ever walking out; rooms deepen with distance from the entrance and per floor.
import { STARTER } from './src/sim/items.js';
import { makeHero, makeMember } from './src/sim/party.js';
// The contract is measured against the Ashbound, as it always was: since v1.48 the Barrows' first floor is the Redhand's
// dig (sites.js families), so the visit went down to the Long Gallery, the Ashbound's first floor there. (2026-11-02) The
// Barrows are authored (plans.js): the dead stand up from the Breach on, on the first floor, a large room that isn't a
// hall (the Long Gallery is a gallery now, 78 × 20; the second floor's large room is the Quartermaster's)
const ASHBOUND_FLOOR = 1;
function downStairs(sim) { const t = sim.world.stairsAt, p = sim.state.player; p.x = p.px = t.x + 0.5; p.y = p.py = t.y + 1.5; sim.commands.push({ type: 'harvest', tx: t.x, ty: t.y }); sim.tick(); }
function roomVisit({ seed = 20260807, classes = ['fighter'], lv = 1, rl = lv, gear = lv, rarity = 'common', secs = 300 }) {
  const sim = createSim(seed, undefined, { scene: 'dungeon' });
  while (sim.state.depth < ASHBOUND_FLOOR - 1) downStairs(sim);
  sim.state.trials = { fighter: 1, rogue: 1, mage: 1, cleric: 1, fighter12: 1, rogue12: 1, mage12: 1, cleric12: 1, fighter24: 1, rogue24: 1, mage24: 1, cleric24: 1 };   // the contract's runs assume the class trials done, as they assume gear at level (M5)
  sim.state.party = classes.map((c, i) => {
    const m = i ? makeMember('c' + i, 'C' + i, c, lv) : makeHero({ cls: c }); m.level = lv; m.attrs = null; m.autoAttrs = true; autoAllocate(m);
    for (const sl of Object.keys(m.gear)) if (STARTER[c][sl]) m.gear[sl] = makeItem(STARTER[c][sl], gear, rarity, { uid: `${i}${sl}` });
    m.hp = statsFor(m).maxHp; m.mp = undefined; return m;
  });
  // (a large room: the arena the contract is set for; rooms come in three sizes, level.js ROOM_SIZES, and the room-level harness measures the others: tools/balance/roomlv.mjs --size)
  const L = sim.world.level, r = L.rooms.find((q) => q !== L.entrance && q !== L.descentRoom && q.size === 'large'), p = sim.state.player; sim.world.roomLevels.set(r.id, rl);
  let best = null, bd = 1e9;
  for (const [k, c] of L.cells) { if (c.kind !== 'floor' || c.room !== r.id) continue; const [x, y] = k.split(',').map(Number); const d = Math.hypot(x - r.cx, y - r.cy); if (d < bd && isWalkable(sim.world, x + 0.5, y + 0.5)) { bd = d; best = [x, y]; } }
  p.x = p.px = best[0] + 0.5; p.y = p.py = best[1] + 0.5;
  if (process.env.ARPG) sim.commands.push({ type: 'arpg', on: true });   // ARPG=1: the contract with the Action-RPG rules on (a PROTOTYPE, sim/arpg.js; the replay below stays as it is)
  let waves = 0, defeated = false, fallenEarly = 0, firstWave = 0, xp = 0;
  sim.bus.on('wave', (d) => { if (d.cleared) waves++; else if (d.wave === 1) firstWave = sim.world.enemies.length; });
  sim.bus.on('defeat', () => (defeated = true)); sim.bus.on('fallen', () => { if (waves < 5) fallenEarly++; });
  sim.bus.on('combat', (c) => { if (c.t === 'xp') xp += c.amount; });
  for (let t = 0; t < secs / TICK_DT && !defeated; t++) sim.tick();
  return { waves, defeated, fallenEarly, firstWave, xpMin: xp / (sim.state.t / 60), t: Math.round(sim.state.t) };
}
const FRC = ['fighter', 'rogue', 'cleric'], show = (v) => `${v.waves}w${v.defeated ? ` down@${v.t}s` : ''}`;
// 1. a lone level-1 hero beats level-1 foes (3+ waves), but can't farm them: a visit it never leaves ends by wave 12
const solo1 = [20260807, 777, 4242].map((seed) => roomVisit({ seed, lv: 1, secs: 600 }));
const solo1Ok = solo1.every((v) => v.waves >= 3 && v.defeated && v.waves <= 12);
console.log('a lone L1 hero beats L1 foes, and can\'t farm them:', solo1Ok, solo1.map(show).join(', '));
// 2. from level 4 a same-level room wants company: a lone level-6 hero falls within two waves
const solo6 = [20260807, 777].map((seed) => roomVisit({ seed, lv: 6, secs: 120 }));
const solo6Ok = solo6.every((v) => v.defeated && v.waves <= 2);
console.log('a lone L6 hero needs company at L6:', solo6Ok, solo6.map(show).join(', '));
// 3. the right party (fighter, rogue, cleric) in gear at level holds a same-level room 10+ waves, nobody Fallen in the first five
const right = []; for (const seed of [20260807, 777]) for (const lv of [3, 6, 9]) right.push(roomVisit({ seed, classes: FRC, lv }));
const rightOk = right.every((v) => v.waves >= 10 && !v.fallenEarly);
console.log('the right party holds same-level rooms (L3/6/9):', rightOk, right.map(show).join(', '));
// 4. the wrong party (no healer) at level 6 is worn down on the first climb, before the top (wave 20 since GDD v1.69: the
// climb a nineteenth a wave, 18 waves in five minutes; so seven and a half, and down before wave 20)
const noHeal = [20260807, 777].map((seed) => roomVisit({ seed, classes: ['fighter', 'rogue', 'mage'], lv: 6, secs: 450 }));
const noHealOk = noHeal.every((v) => v.defeated && v.waves < 20);
console.log('a party with no healer is worn down at L6:', noHealOk, noHeal.map(show).join(', '));
// 5. a room three levels up defeats even the right party, within the visit the no-healer party has (GDD v1.81: with no
// penalty for a foe above the hero, the level-9 party in a level-12 room goes down at 318 s, wave 12; it had at 154 s)
const up3 = [roomVisit({ classes: FRC, lv: 6, rl: 9, secs: 450 }), roomVisit({ classes: FRC, lv: 9, rl: 12, secs: 450 })];
const up3Ok = up3.every((v) => v.defeated);
console.log('a room three levels up defeats the right party:', up3Ok, up3.map(show).join(', '));
// 6. companions never make a room harder (the wave is the room's) and a party member earns 80 %+ of a lone hero's XP a minute (a room two below, where solo is short-lived too)
const soloLow = roomVisit({ lv: 6, rl: 4 }), trioLow = roomVisit({ classes: FRC, lv: 6, rl: 4 });
const compOk = soloLow.firstWave === trioLow.firstWave && trioLow.xpMin >= 0.8 * soloLow.xpMin;
console.log('companions add strength (same wave, 80 %+ of the XP a minute):', compOk, `wave ${soloLow.firstWave}/${trioLow.firstWave}, xp/min ${Math.round(soloLow.xpMin)} vs ${Math.round(trioLow.xpMin)}`);
// 7. gear matters: the right party at level 6 in Fine gear at its level holds a room two up longer than in its level-1 kit
const oldKit = roomVisit({ classes: FRC, lv: 6, rl: 8, gear: 1 }), fine = roomVisit({ classes: FRC, lv: 6, rl: 8, rarity: 'fine' });
const gearOk2 = fine.waves > oldKit.waves;
console.log('gear at level holds a room two up longer than a level-1 kit:', gearOk2, `${show(fine)} vs ${show(oldKit)}`);
// (M8, slice 11) the Fens' band: the same contract at 12 and 15 (the right party holds; a lone hero is down within two
// waves; a room three up defeats the right party)
const right15 = []; for (const seed of [20260807, 777]) for (const lv of [12, 15]) right15.push(roomVisit({ seed, classes: FRC, lv }));
const right15Ok = right15.every((v) => v.waves >= 10 && !v.fallenEarly);
console.log('the right party holds same-level rooms (L12/15):', right15Ok, right15.map(show).join(', '));
const solo15 = [12, 15].map((lv) => roomVisit({ lv, secs: 120 })), up15 = [roomVisit({ classes: FRC, lv: 12, rl: 15 }), roomVisit({ classes: FRC, lv: 15, rl: 18 })];
const band15Ok = solo15.every((v) => v.defeated && v.waves <= 2) && up15.every((v) => v.defeated);
console.log('a lone hero is down within 2 waves, and a room 3 up defeats the right party (L12/15):', band15Ok, [...solo15, ...up15].map(show).join(', '));
// (v1.124) the Reach's first band, the Cold Seam: the same contract at 18 and 21
const right21 = []; for (const seed of [20260807, 777]) for (const lv of [18, 21]) right21.push(roomVisit({ seed, classes: FRC, lv }));
const right21Ok = right21.every((v) => v.waves >= 10 && !v.fallenEarly);
console.log('the right party holds same-level rooms (L18/21):', right21Ok, right21.map(show).join(', '));
const solo21 = [18, 21].map((lv) => roomVisit({ lv, secs: 120 })), up21 = [roomVisit({ classes: FRC, lv: 18, rl: 21 }), roomVisit({ classes: FRC, lv: 21, rl: 24 })];
const band21Ok = solo21.every((v) => v.defeated && v.waves <= 2) && up21.every((v) => v.defeated);
console.log('a lone hero is down within 2 waves, and a room 3 up defeats the right party (L18/21):', band21Ok, [...solo21, ...up21].map(show).join(', '));
// (v1.126) the rest of Act III: the Yards, the Forgehall and the Cinderworks, the same contract at 24, 27 and 30
const right30 = []; for (const seed of [20260807, 777]) for (const lv of [24, 27, 30]) right30.push(roomVisit({ seed, classes: FRC, lv }));
const right30Ok = right30.every((v) => v.waves >= 10 && !v.fallenEarly);
console.log('the right party holds same-level rooms (L24/27/30):', right30Ok, right30.map(show).join(', '));
const solo30 = [24, 27, 30].map((lv) => roomVisit({ lv, secs: 120 })), up30 = [24, 27, 30].map((lv) => roomVisit({ classes: FRC, lv, rl: lv + 3 }));
const band30Ok = solo30.every((v) => v.defeated && v.waves <= 2) && up30.every((v) => v.defeated);
console.log('a lone hero is down within 2 waves, and a room 3 up defeats the right party (L24/27/30):', band30Ok, [...solo30, ...up30].map(show).join(', '));
// (v1.150) the Tidemark's first band, the Drowned Mole: the same contract at 33 (docs/tidemark-plan.md; 36–45 as their bands are built)
const right33 = [20260807, 777].map((seed) => roomVisit({ seed, classes: FRC, lv: 33 }));
const right33Ok = right33.every((v) => v.waves >= 10 && !v.fallenEarly);
console.log('the right party holds same-level rooms (L33):', right33Ok, right33.map(show).join(', '));
const solo33 = roomVisit({ lv: 33, secs: 120 }), up33 = roomVisit({ classes: FRC, lv: 33, rl: 36 });
const band33Ok = solo33.defeated && solo33.waves <= 2 && up33.defeated;
console.log('a lone hero is down within 2 waves, and a room 3 up defeats the right party (L33):', band33Ok, [solo33, up33].map(show).join(', '));
// (v1.151) the Tidemark's second band, the Gull Isles (36–40): the contract at 36 and 39
const rightIsles = [36, 39].map((lv) => [20260807, 777].map((seed) => ({ lv, ...roomVisit({ seed, classes: FRC, lv }) }))).flat();
const rightIslesOk = rightIsles.every((v) => v.waves >= 10 && !v.fallenEarly);
console.log('the right party holds same-level rooms (L36, L39):', rightIslesOk, rightIsles.map((v) => `${v.lv}: ${show(v)}`).join(', '));
const bandIsles = [36, 39].map((lv) => [roomVisit({ lv, secs: 120 }), roomVisit({ classes: FRC, lv, rl: lv + 3 })]);
const bandIslesOk = bandIsles.every(([solo, up]) => solo.defeated && solo.waves <= 2 && up.defeated);
console.log('a lone hero is down within 2 waves, and a room 3 up defeats the right party (L36, L39):', bandIslesOk, bandIsles.flat().map(show).join(', '));
// (v1.154) the Tidemark's third band, Highmarch (41–45): the contract at 42 and 45
const rightHigh = [42, 45].map((lv) => [20260807, 777].map((seed) => ({ lv, ...roomVisit({ seed, classes: FRC, lv }) }))).flat();
const rightHighOk = rightHigh.every((v) => v.waves >= 10 && !v.fallenEarly);
console.log('the right party holds same-level rooms (L42, L45):', rightHighOk, rightHigh.map((v) => `${v.lv}: ${show(v)}`).join(', '));
const bandHigh = [42, 45].map((lv) => [roomVisit({ lv, secs: 120 }), roomVisit({ classes: FRC, lv, rl: lv + 3 })]);
const bandHighOk = bandHigh.every(([solo, up]) => solo.defeated && solo.waves <= 2 && up.defeated);
console.log('a lone hero is down within 2 waves, and a room 3 up defeats the right party (L42, L45):', bandHighOk, bandHigh.flat().map(show).join(', '));
// (v1.167) the Greenwood's first band, Hollin Ford Barn (46–50): the contract at 48 (docs/greenwood-plan.md §4a; 51–60 as
// their bands are built)
const right48 = [20260807, 777].map((seed) => roomVisit({ seed, classes: FRC, lv: 48 }));
const right48Ok = right48.every((v) => v.waves >= 10 && !v.fallenEarly);
console.log('the right party holds same-level rooms (L48):', right48Ok, right48.map(show).join(', '));
const solo48 = roomVisit({ lv: 48, secs: 120 }), up48 = roomVisit({ classes: FRC, lv: 48, rl: 51 });
const band48Ok = solo48.defeated && solo48.waves <= 2 && up48.defeated;
console.log('a lone hero is down within 2 waves, and a room 3 up defeats the right party (L48):', band48Ok, [solo48, up48].map(show).join(', '));
// (G4) the Tally-House (51–55): the contract at 51 and 54 (docs/greenwood-plan.md §4c)
const right5154 = [51, 54].flatMap((lv) => [20260807, 777].map((seed) => roomVisit({ seed, classes: FRC, lv })));
const right5154Ok = right5154.every((v) => v.waves >= 10 && !v.fallenEarly);
console.log('the right party holds same-level rooms (L51, L54):', right5154Ok, right5154.map(show).join(', '));
const band5154 = [51, 54].map((lv) => [roomVisit({ lv, secs: 120 }), roomVisit({ classes: FRC, lv, rl: lv + 3 })]);
const band5154Ok = band5154.every(([solo, up]) => solo.defeated && solo.waves <= 2 && up.defeated);
console.log('a lone hero is down within 2 waves, and a room 3 up defeats the right party (L51, L54):', band5154Ok, band5154.flat().map(show).join(', '));
// (G5) the Root Granary (56–60): the contract at 57 and 60, Act V's end (docs/greenwood-plan.md §4d)
const right5760 = [57, 60].flatMap((lv) => [20260807, 777].map((seed) => roomVisit({ seed, classes: FRC, lv })));
const right5760Ok = right5760.every((v) => v.waves >= 10 && !v.fallenEarly);
console.log('the right party holds same-level rooms (L57, L60):', right5760Ok, right5760.map(show).join(', '));
const band5760 = [57, 60].map((lv) => [roomVisit({ lv, secs: 120 }), roomVisit({ classes: FRC, lv, rl: lv + 3 })]);
const band5760Ok = band5760.every(([solo, up]) => solo.defeated && solo.waves <= 2 && up.defeated);
console.log('a lone hero is down within 2 waves, and a room 3 up defeats the right party (L57, L60):', band5760Ok, band5760.flat().map(show).join(', '));
// (H2) the Heights' first band, the Pilgrims' Stair (61–64): the contract at 63 (docs/heights-plan.md §4)
const right63 = [20260807, 777].map((seed) => roomVisit({ seed, classes: FRC, lv: 63 }));
const right63Ok = right63.every((v) => v.waves >= 10 && !v.fallenEarly);
console.log('the right party holds same-level rooms (L63):', right63Ok, right63.map(show).join(', '));
const solo63 = roomVisit({ lv: 63, secs: 120 }), up63 = roomVisit({ classes: FRC, lv: 63, rl: 66 });
const band63Ok = solo63.defeated && solo63.waves <= 2 && up63.defeated;
console.log('a lone hero is down within 2 waves, and a room 3 up defeats the right party (L63):', band63Ok, [solo63, up63].map(show).join(', '));
// (H3) the Heights' second band, the Soulcracks (65–68): the contract at 66 (docs/heights-plan.md §4b)
const right66 = [20260807, 777].map((seed) => roomVisit({ seed, classes: FRC, lv: 66 }));
const right66Ok = right66.every((v) => v.waves >= 10 && !v.fallenEarly);
console.log('the right party holds same-level rooms (L66):', right66Ok, right66.map(show).join(', '));
const solo66 = roomVisit({ lv: 66, secs: 120 }), up66 = roomVisit({ classes: FRC, lv: 66, rl: 69 });
const band66Ok = solo66.defeated && solo66.waves <= 2 && up66.defeated;
console.log('a lone hero is down within 2 waves, and a room 3 up defeats the right party (L66):', band66Ok, [solo66, up66].map(show).join(', '));
// (H4) the Heights' third band, the Praetory (69–72): the contract at 69 and 72 (docs/heights-plan.md §4c)
const right6972 = [69, 72].flatMap((lv) => [20260807, 777].map((seed) => ({ lv, ...roomVisit({ seed, classes: FRC, lv }) })));
const right6972Ok = right6972.every((v) => v.waves >= 10 && !v.fallenEarly);
console.log('the right party holds same-level rooms (L69, L72):', right6972Ok, right6972.map((v) => `L${v.lv} ${show(v)}`).join(', '));
const band6972 = [69, 72].map((lv) => ({ lv, solo: roomVisit({ lv, secs: 120 }), up: roomVisit({ classes: FRC, lv, rl: lv + 3 }) }));
const band6972Ok = band6972.every((b) => b.solo.defeated && b.solo.waves <= 2 && b.up.defeated);
console.log('a lone hero is down within 2 waves, and a room 3 up defeats the right party (L69, L72):', band6972Ok, band6972.map((b) => `L${b.lv} ${show(b.solo)}, ${show(b.up)}`).join('; '));
// (T3, docs/ember-throne-plan.md §4) the finale's band, the Ember Throne (73–75): the contract at 75, the game's top
const right75 = [20260807, 777].map((seed) => ({ lv: 75, ...roomVisit({ seed, classes: FRC, lv: 75 }) }));
const right75Ok = right75.every((v) => v.waves >= 10 && !v.fallenEarly);
console.log('the right party holds same-level rooms (L75):', right75Ok, right75.map((v) => `L${v.lv} ${show(v)}`).join(', '));
const solo75 = roomVisit({ lv: 75, secs: 120 }), up75 = roomVisit({ classes: FRC, lv: 75, rl: 78 });
const band75Ok = solo75.defeated && solo75.waves <= 2 && up75.defeated;
console.log('a lone hero is down within 2 waves, and a room 3 up defeats the right party (L75):', band75Ok, [solo75, up75].map(show).join(', '));
const holdOk = right75Ok && band75Ok && solo1Ok && solo6Ok && rightOk && noHealOk && up3Ok && compOk && gearOk2 && right15Ok && band15Ok && right21Ok && band21Ok && right30Ok && band30Ok && right33Ok && band33Ok && rightIslesOk && bandIslesOk && rightHighOk && bandHighOk && right48Ok && band48Ok && right5154Ok && band5154Ok && right5760Ok && band5760Ok && right63Ok && band63Ok && right66Ok && band66Ok && right6972Ok && band6972Ok;
const rl = createSim(20260807, undefined, { scene: 'dungeon' }).world, rlv = [...rl.roomLevels.values()];
// (2026-11-02, the Vale authored: plans.js) the Old Barrows' first floor: the Cutting and the Breach at 1, the Robbed Tomb
// (the offshoot) and the hall a level up, at 2; the entrance safe
const roomLvOk = rl.roomLevels.get(rl.level.entrance.id) === 0 && rl.roomLevels.get(rl.level.descentRoom.id) === 2
  && rlv.filter((v) => v === 1).length === 2 && rlv.filter((v) => v === 2).length === 2;
console.log('room levels (entrance safe; floor 1\'s rooms at 1, its offshoot and hall at 2):', roomLvOk, rlv.join(','));

// Tap to move: tap a far room → the hero paths there; tap a distant chest → walks up and loots it.
const tw = createSim(20260807, undefined, { scene: 'dungeon' }), twp = tw.state.player;
tw.state.gates.add(hallGate(tw.world).id); tw.world.gateShut = null;   // (the floor's gates down: a chest behind one is walked to; the gates are tested below and in test/gate.test.mjs)
const twRoom = tw.world.level.rooms.find((q) => tw.world.roomLevels.get(q.id) === 1);
tw.commands.push({ type: 'tap', tx: twRoom.cx, ty: twRoom.cy });
for (let t = 0; t < 20 * 30 && (t === 0 || twp.path); t++) tw.tick();
const walked = !twp.path && Math.hypot(twp.x - twRoom.cx - 0.5, twp.y - twRoom.cy - 0.5) < 0.6;
let twChest = null; for (const [k, v] of tw.world.props) if (v === 'chest') { twChest = k.split(',').map(Number); break; }
let twLoot = false; tw.bus.on('looted', () => (twLoot = true));
tw.commands.push({ type: 'tap', tx: twChest[0], ty: twChest[1] });
for (let t = 0; t < 20 * 60 && !twLoot; t++) tw.tick();
const tapOk = walked && twLoot;
console.log('tap to move (walk a path; walk up to a chest and loot it):', walked, twLoot);

// Compass travel: context-sensitive destinations, and a pick auto-walks the party there.
const cDun = createSim(20260807, undefined, { scene: 'dungeon' }); cDun.tick();
const dd = cDun.destinations(), ids = dd.map((o) => o.id);
// the floor's gates (GDD §3.3b v1.118: a gate a room) stand before its rooms: the compass points at one, and at the
// stairs once they're down (the last hall's gate open opens the floor)
const gateRow = ids.includes('gate') && !ids.includes('stairs-down');
cDun.state.gates.add(hallGate(cDun.world).id); cDun.world.gateShut = null; cDun.world._openCache = null;
const idsOpen = cDun.destinations().map((o) => o.id);
const nextRoom = dd.find((o) => o.id === 'next-room');
cDun.commands.push({ type: 'goto', ...nextRoom });
let reachedRoom = false; for (let t = 0; t < 20 * 40 && !reachedRoom; t++) { cDun.tick(); reachedRoom = !!cDun.battle || !cDun.state.player.path; }
const cOv = createSim(20260807, undefined, { scene: 'overland' }); cOv.tick();
const od = cOv.destinations().map((o) => o.id);
const compassOk = ids.includes('next-room') && ids.includes('exit') && gateRow && idsOpen.includes('stairs-down') && reachedRoom && od.includes('town') && od.includes('site:barrows') && od.includes('site:wickham_keep') && !od.includes('site:tithe_mill') && !od.includes('site:ninth_milestone');   // (v1.48: the Keep open, the Mill gone, the secret shut)
console.log('compass destinations + auto-walk:', compassOk, ids.join(','), '|', od.join(','));

// Gear and loot (GDD §8): six slots with class kits, seeded drops, equip rules, stats, saves.
const gs = createSim(SEED); gs.tick();
const gh = gs.state.party[0], kitOk = SLOTS.filter((sl) => gh.gear[sl]).length === 5 && statsFor(gh).maxHp === 140 && statsFor(gh).def === 15.4;   // 14 + the fighter's shield (+10 %)
// drops are seeded by the world and a running counter: the same chest sequence twice gives the same items
// (chests are rare-ish since the M5 tune, loot.js DROP: fresh visits of the floor until three have dropped)
const dropRun = () => { const s = createSim(SEED); s.tick(); const got = []; s.bus.on('loot', (l) => got.push(`${l.item.name}/${l.item.r}/${l.item.ilv}`));
  for (let v = 0; v < 40 && got.length < 3; v++) {
    if (v) s.restore({ ...JSON.parse(JSON.stringify(s.snapshot())), mods: [], floors: [] });
    for (const [k, kind] of s.world.props) if (kind === 'chest') { const [tx, ty] = k.split(',').map(Number); s.state.player.x = tx + 0.5; s.state.player.y = ty + 1.5; s.commands.push({ type: 'harvest', tx, ty }); s.tick(); }
  }
  return { s, got }; };
const d1 = dropRun(), d2 = dropRun(), dropsOk = d1.got.length > 0 && d1.got.join('|') === d2.got.join('|');
// equip rules: a greatsword frees the off-hand; a shield then refuses; a mage wand is refused on the fighter
const gb = d1.s, fh = gb.state.party[0]; let refused = 0; gb.bus.on('gearRefused', () => refused++);
gb.state.bag.push(makeItem('greatsword', 3, 'fine', { uid: 't1', aff: [['crit', 3]] }), makeItem('kite', 3, 'common', { uid: 't2' }), makeItem('wand', 3, 'common', { uid: 't3' }));
const atk0 = statsFor(fh).atk;
gb.commands.push({ type: 'equip', member: fh.id, uid: 't1' }); gb.tick();
const twoH = fh.gear.weapon.uid === 't1' && !fh.gear.off && statsFor(fh).atk > atk0 && gb.state.bag.some((it) => it.base === 'roundshield');
gb.commands.push({ type: 'equip', member: fh.id, uid: 't2' }); gb.commands.push({ type: 'equip', member: fh.id, uid: 't3' }); gb.tick();
gb.commands.push({ type: 'unequip', member: fh.id, slot: 'helm' }); gb.tick();
gb.state.counters.gold = Math.max(gb.state.counters.gold || 0, 50);   // (salvage costs 50 gold a Common: GDD v1.107)
const emb0 = gb.state.counters.embers; gb.commands.push({ type: 'salvage', uid: 't3' }); gb.tick();
const rulesOk = twoH && refused === 2 && !fh.gear.helm && gb.state.counters.embers > emb0 && !gb.state.bag.some((it) => it.uid === 't3');
// save / load keeps worn gear, the bag and Embers
const gSnap = JSON.parse(JSON.stringify(gb.snapshot())), gr = createSim(SEED); gr.restore(gSnap);
const saveOk = gr.state.party[0].gear.weapon.uid === 't1' && gr.state.bag.length === gb.state.bag.length && gr.state.counters.embers === gb.state.counters.embers;
const gearOk = kitOk && dropsOk && rulesOk && saveOk;
console.log('gear + loot (kit, seeded drops, 2H/class rules, salvage, save):', gearOk, kitOk, dropsOk, rulesOk, saveOk, `| ${d1.got.length} chest drops, e.g. ${d1.got.slice(0, 3).join(', ')}`);

// Verified progression (anti-cheat, development plan §2.13): a recorded session replays headless
// to the identical state; edited memory, spawned items, edited saves and sped-up clocks are rejected.
const vs = createSim(SEED, undefined, { scene: 'dungeon' });
{ const L = vs.world.level, r = L.rooms.find((q) => vs.world.roomLevels.get(q.id) === 1), c = [...L.cells].find(([k, v]) => v.kind === 'floor' && v.room === r.id && isWalkable(vs.world, +k.split(',')[0] + 0.5, +k.split(',')[1] + 0.5));
  const [x, y] = c[0].split(',').map(Number); vs.state.player.x = vs.state.player.px = x + 0.5; vs.state.player.y = vs.state.player.py = y + 0.5; }
const vses = startSession(vs, { scene: 'dungeon' }), verifiedStart = vses.startHash;
for (let t = 0; t < 20 * 150; t++) { if (t % 400 === 100) vs.commands.push({ type: 'move', x: 0.7, y: -0.4 }); vs.tick(); }
const vclaim = vses.claim(), vh = vs.state.party[0];
const honest = verifySession(vclaim, { verified: verifiedStart, elapsedMs: vclaim.ticks * 50 });
const tamper = (edit) => { const t = createSim(SEED, undefined, { scene: 'dungeon' }), ss = startSession(t, { scene: 'dungeon' }); for (let i = 0; i < 300; i++) { if (i === 150) edit(t); t.tick(); } return verifySession(ss.claim(), { verified: ss.startHash, elapsedMs: 1e9 }); };
const tLevel = tamper((t) => { t.state.party[0].level = 30; t.state.party[0].xp = 99999; });
const tItem = tamper((t) => t.state.bag.push(makeItem('greatsword', 30, 'rare', { uid: 'forged' })));
const tGold = tamper((t) => { t.state.counters.gold += 5000; });
const es = createSim(SEED, undefined, { scene: 'dungeon' }), esHash = stateHash(es.snapshot()), bad = es.snapshot(); bad.party[0].level = 25; es.restore(bad);
const tSave = verifySession(startSession(es).claim(), { verified: esHash, elapsedMs: 1e9 });
const tSpeed = verifySession(vclaim, { verified: verifiedStart, elapsedMs: vclaim.ticks * 5 });
// the Guild's coach (sim/coach.js): an honest trip verifies; a town marked reached by hand mid-session doesn't
const coachRun = (edit) => { const t = createSim(SEED, undefined, { scene: 'town' }); t.state.quests.ch1_ember_in_the_fist = { st: 3, step: 0, n: [] }; t.state.counters.gold = 100;
  const h = t.world.hub; t.state.player.x = t.state.player.px = h.x + 0.5; t.state.player.y = t.state.player.py = h.y + 4.5; if (!edit) t.state.reached.add('saltmere');
  const ss = startSession(t, { scene: 'town' }); for (let i = 0; i < 40; i++) { if (i === 5 && edit) t.state.reached.add('saltmere'); if (i === 10) t.commands.push({ type: 'coach', to: 'saltmere' }); t.tick(); }
  return { v: verifySession(ss.claim(), { verified: ss.startHash, elapsedMs: 1e9 }), where: t.world.name, gold: t.state.counters.gold }; };
const cHonest = coachRun(false), cTamper = coachRun(true);
const coachOk = cHonest.v.ok && cHonest.where === 'Saltmere' && cHonest.gold === 90 && !cTamper.v.ok;
const cheatOk = honest.ok && !tLevel.ok && !tItem.ok && !tGold.ok && !tSave.ok && !tSpeed.ok && coachOk;
console.log('verified progression (honest replays; level / item / gold / save / speed / coach tampering rejected):', cheatOk, honest.ok, tLevel.ok, tItem.ok, tGold.ok, tSave.ok, tSpeed.ok, coachOk,
  `| ${vclaim.ticks} ticks, L${vh.level} ${vh.xp}xp ${vs.state.counters.gold}g, hash ${honest.hash}`);

const ok = cheatOk && gearOk && compassOk && tapOk && holdOk && roomLvOk && found && res2 && destroyed && relocated && descended && looted && discOK && discPersist
  && detOk && themesOk && isoOk && zmax - zmin >= 5 && Object.keys(mix).length >= 3;
console.log(ok ? 'SMOKE_OK' : 'SMOKE_FAIL');
if (!ok) process.exit(1);
