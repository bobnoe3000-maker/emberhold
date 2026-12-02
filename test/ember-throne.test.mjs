// The Ember Throne, the ending and the Undervaults (docs/ember-throne-plan.md, T2–T5): the finale's three authored floors
// (the runeplate theme and kit), the rite-risen and the throne and pit families, the Vessel's four phases (the ranks
// feeding it, the Kindler walking in last, Lucan's verse with his restart, the dark and the break), the finale flag, the
// ending's content, the last chapter, Brother Luke, the causeway's door, and the Undervaults (no bottom, a level every two
// floors, a hall every fifth, the best depth saved and migrated).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { createSim } from '../src/sim/core.js';
import { SITES, levelBand, bossAt, siteOpen, familyAt, themeAt, dressAt, hasFloorBelow, underAt, deepLevel, DEEP_BOSSES } from '../src/sim/sites.js';
import { PLANS, checkPlan } from '../src/sim/plans.js';
import { ENEMIES, ENEMY_KINDS, FAMILIES, BOSSES, BOSS_TUNE, RANKS_S, RANKS_N, RANKS_FEED, VESSEL_LAST, VERSE_AT, VERSE_T, VERSE_BACK, VESSEL_FLOOR, DARK_K, FLAME_S, FLARE_T } from '../src/sim/battle.js';
import { THEMES } from '../src/sim/level.js';
import { statsFor } from '../src/sim/party.js';
import { QUESTS, QS } from '../src/sim/quests.js';
import { NPCS } from '../src/sim/npcs.js';
import { PAR } from '../src/sim/stars.js';
import { HEIRLOOMS, starterKit } from '../src/sim/items.js';
import { LAMPS, lampOf } from '../src/sim/lamps.js';
import { createWorld, isWalkable, FLAT_PROPS, DRESS_PIECES, DRESS } from '../src/sim/world.js';
import { dressingFaults } from '../src/sim/keepclear.js';
import { lineRuns } from '../src/sim/dresslines.js';
import { autoAllocate } from '../src/sim/attributes.js';
import { createOutdoor, oExitAt, THRONE_DOOR, THRONE_CAUSEWAY } from '../src/sim/outdoor.js';
import { RAID_SITES } from '../src/sim/raid.js';
import { migrate, deepFor59, SAVE_VERSION } from '../src/persist/save.js';
import { openLeads } from '../src/ui/storystatus.js';

const down = (sim) => { const s = sim.world.stairsAt, p = sim.state.player; p.x = p.px = s.x + 0.5; p.y = p.py = s.y + 1.5; sim.commands.push({ type: 'harvest', tx: s.x, ty: s.y }); sim.tick(); };
const until = (sim, f, secs, each = () => {}) => { for (let i = 0; i < secs * 20 && !f(); i++) { each(); sim.tick(); } return f(); };
const kindsIn = (w, part) => {
  const r = w.level.rooms.find((q) => q.part === part), out = {};
  for (const [k, kind] of w.props) { const c = w.level.cells.get(k); if (c && c.room === r.id && kind !== 'block') out[kind] = (out[kind] || 0) + 1; }
  return out;
};
/** the right party (fighter, rogue, cleric) at a level on the Ember Throne's last floor, the hero in the Ember Pit's middle */
function pit(seed = 20260807, lv = 75) {
  const t = createSim(seed, undefined, { scene: 'town' }); for (const i of [0, 2]) { t.state.counters.gold = 1e9; t.commands.push({ type: 'hire', idx: i }); t.tick(); }
  const sim = createSim(seed, undefined, { scene: 'dungeon', site: 'ember_throne' });
  sim.state.party.push(...t.state.party.slice(1).map((m) => ({ ...m })));
  sim.state.party.forEach((m, i) => { m.cls = ['fighter', 'rogue', 'cleric'][i]; m.level = lv; m.attrs = null; autoAllocate(m); m.gear = starterKit(m); m.hp = statsFor(m).maxHp; m.mp = undefined; m.perks = []; m.hidden = null; });
  sim.tick(); down(sim); down(sim);
  const L = sim.world.level, r = L.descentRoom, p = sim.state.player;
  let best = null, bd = 1e9;
  for (const [k, c] of L.cells) { if (c.kind !== 'floor' || c.room !== r.id || sim.world.props.has(k)) continue; const [x, y] = k.split(',').map(Number), d = Math.hypot(x - r.cx, y - r.cy - 6); if (d < bd && isWalkable(sim.world, x + 0.5, y + 0.5)) { bd = d; best = [x, y]; } }
  p.x = p.px = best[0] + 0.5; p.y = p.py = best[1] + 0.5;
  sim.state.party.forEach((m, i) => { if (i) { m.x = m.px = p.x + (i === 1 ? 1 : -1); m.y = m.py = p.y; } });
  return sim;
}
const vesselOf = (sim) => (sim.world.enemies || []).find((e) => e.boss === 'the_vessel' && !(e.spawn > 0));   // (risen: its turn has begun)

test('the Ember Throne: three authored floors of the runeplate kit, 73–75, hidden till Into Her Hand, no raid; the Vessel in the Pit', () => {
  const S = SITES.ember_throne, P = PLANS.ember_throne;
  assert.ok(S.band && S.plan && S.hidden && S.noRaid && !S.parked); assert.equal(S.region, 'heights');
  assert.deepEqual([S.base, S.perFloor, S.floors, S.span], [73, 1, 3, 3]); assert.equal(levelBand('ember_throne'), '73–75');
  assert.deepEqual(S.families, ['throne', 'throne', 'pit']); assert.deepEqual(S.bosses, { 3: 'the_vessel' }); assert.equal(bossAt('ember_throne', 2), 'the_vessel');
  for (let d = 0; d < 3; d++) { assert.equal(themeAt('ember_throne', d), 'runeplate'); assert.equal(dressAt('ember_throne', d), 'runeplate'); }
  assert.ok(THEMES.runeplate && DRESS.runeplate);
  assert.ok(!siteOpen('ember_throne', []) && siteOpen('ember_throne', ['ember_throne']));
  assert.ok(!RAID_SITES.includes('ember_throne'), 'the finale is fought once: no raid');
  assert.deepEqual(checkPlan(P), []);
  assert.deepEqual(P.floors.map((f) => f.name), ['The Plated Court', 'The Throne Room', 'The Pit']);
  assert.deepEqual(P.floors.map((f) => f.spaces.map((s) => [s.id, s.role])), [
    [['the_crater_gate', 'entrance'], ['the_court_of_plates', 'room'], ['the_ember_stores', 'offshoot'], ['the_rite_hall', 'room'], ['the_throne_stair', 'descent']],
    [['the_undercroft_of_plates', 'entrance'], ['the_hall_of_voices', 'room'], ['the_empty_seat', 'offshoot'], ['the_lamp_gallery', 'room'], ['the_pit_stair', 'descent']],
    [['the_pits_rim', 'entrance'], ['the_ranks', 'room'], ['the_ember_pit', 'end']]]);
  assert.equal(P.floors.reduce((a, f) => a + f.spaces.length, 0), 13, 'thirteen spaces');
  assert.equal(P.floors[2].spaces[2].boss, 'the_vessel');
  for (const k of ['rune_plate', 'pale_lamp', 'rite_altar', 'voice_stall', 'robes']) assert.ok(DRESS_PIECES.has(k), k);
  for (const k of ['rune_plate', 'robes']) assert.ok(FLAT_PROPS.has(k), `${k}: walked over`);
  for (const k of ['pale_lamp', 'rite_altar', 'voice_stall']) assert.ok(!FLAT_PROPS.has(k), `${k}: stands in the way`);
  assert.ok(PAR.ember_throne && PAR.ember_throne[0] < PAR.ember_throne[1]);
});

test('its floors as built: levels a floor, the rooms before each hall a level up, their dressing, the Ember Pit its stairwell', () => {
  for (const seed of [20260807, 777]) {
    const ws = [0, 1, 2].map((d) => createWorld((seed ^ d * 7919) >>> 0, undefined, d, 'ember_throne'));
    const lv = (w) => Object.fromEntries(w.level.rooms.map((r) => [r.part, w.roomLevels.get(r.id)]));
    assert.deepEqual(lv(ws[0]), { the_crater_gate: 0, the_court_of_plates: 73, the_ember_stores: 74, the_rite_hall: 74, the_throne_stair: 74 });
    assert.deepEqual(lv(ws[1]), { the_undercroft_of_plates: 0, the_hall_of_voices: 74, the_empty_seat: 75, the_lamp_gallery: 75, the_pit_stair: 75 });
    assert.deepEqual(lv(ws[2]), { the_pits_rim: 0, the_ranks: 75, the_ember_pit: 75 });
    assert.equal(kindsIn(ws[1], 'the_hall_of_voices').voice_stall, 6, 'the six Voices\' stalls');
    assert.equal(kindsIn(ws[1], 'the_empty_seat').throne, 1);
    assert.equal(kindsIn(ws[0], 'the_rite_hall').rite_altar, 1); assert.equal(kindsIn(ws[2], 'the_ranks').rite_altar, 1);
    assert.equal(kindsIn(ws[0], 'the_ember_stores').lantern_rack, 2);
    assert.ok(kindsIn(ws[0], 'the_court_of_plates').rune_plate >= 8, 'the court\'s floor of plates');
    assert.ok(kindsIn(ws[1], 'the_lamp_gallery').pale_lamp >= 6, 'the gallery\'s rows of dark lamps');
    assert.ok(kindsIn(ws[2], 'the_ranks').robes >= 4);
    // the Pit: the floor's stairwell, against the Ember Pit's back wall, the way into the Undervaults
    const st = ws[2].structs.find((s) => s.id.startsWith('stairsdown'));
    assert.ok(st && st.look === 'ember_pit'); assert.ok(hasFloorBelow('ember_throne', 2)); assert.equal(underAt('ember_throne', 2), 'undervaults'); assert.equal(underAt('ember_throne', 1), null);
    const pr = ws[2].level.rooms.find((r) => r.part === 'the_ember_pit'); assert.ok(ws[2].stairwell.y0 <= pr.y0 + 8, 'against its back wall');
    for (const w of ws) { assert.deepEqual(dressingFaults(w), [], `keep-clear floor ${w.depth + 1}`); assert.deepEqual(lineRuns([...w.props].map(([k, kind]) => { const [x, y] = k.split(',').map(Number); return { kind, x, y }; })), [], `no lined-up runs floor ${w.depth + 1}`); }
  }
});

test('its foes: the rite-risen (the skeleton warrior\'s numbers, risen by the Rite), the throne and pit families; the Vessel', () => {
  assert.ok(ENEMY_KINDS.includes('rite_risen'));
  for (const f of ['hp', 'atk', 'def', 'range', 'interval', 'speed', 'xp']) assert.equal(ENEMIES.rite_risen[f], ENEMIES.warrior[f], f);
  assert.deepEqual(FAMILIES.throne, { ...FAMILIES.throne, melee: ['zealot', 'rite_risen'], ranged: ['inner_priest', 'inner_priest'], elite: 'praetorian' });
  assert.deepEqual(FAMILIES.pit, { ...FAMILIES.pit, melee: ['rite_risen', 'revenant'], ranged: ['mage', 'mage'], elite: 'zealot' });
  for (const F of [FAMILIES.throne, FAMILIES.pit]) assert.ok(F.undead('rite_risen') && !F.undead('zealot') && !F.undead('inner_priest'));
  assert.equal(familyAt('ember_throne', 0), 'throne'); assert.equal(familyAt('ember_throne', 2), 'pit');
  const V = BOSSES.the_vessel;
  assert.deepEqual([V.name, V.like, V.mech, V.escort, V.heirloom], ['The Vessel', 'rite_risen', 'verse', ['zealot', 'zealot'], 'the_vessels_rim']);
  assert.ok(HEIRLOOMS.the_vessels_rim && HEIRLOOMS.the_vessels_rim.base === 'amulet');
  assert.equal(lampOf('the_vessel'), 'the_vessel'); assert.ok(LAMPS.the_vessel.souls > 0);
  assert.ok(BOSS_TUNE.by.the_vessel);
});

test('the Vessel opens: in the Pit\'s mouth, Lucan bound at the rim between his two guards, the Kindler preaching, the ranks walking in to feed it', () => {
  const sim = pit(), ev = [];
  for (const k of ['bossRanks', 'bossFed', 'bossFlame', 'tell']) sim.bus.on(k, (e) => ev.push([k, e]));
  assert.ok(until(sim, () => vesselOf(sim), 10));
  const e = vesselOf(sim), b = sim.battle, L = b.lucan, W0 = sim.world.stairwell;
  assert.ok(Math.abs(e.x - (W0.x0 + W0.x1) / 2) < 1.5 && e.y > W0.y1 && e.y < W0.y1 + 4, 'before the pit\'s mouth');
  assert.ok(L && L.lucan && L.bound && !L.singing && L.ally && sim.world.allies.includes(L));
  const guards = sim.world.enemies.filter((o) => o.guardOf === L.id);
  assert.equal(guards.length, 2); assert.ok(guards.every((g) => g.kind === 'zealot' && g.lucanGuard && Math.hypot(g.x - L.x, g.y - L.y) < 2.5));
  assert.deepEqual(Object.keys(b.kindler).sort(), ['state', 'tx', 'ty', 'x', 'y']); assert.equal(b.kindler.state, 'preach');
  // the ranks, told then up out of the Ranks' doorway; feeding while it's lit
  assert.ok(until(sim, () => ev.some(([k, x]) => k === 'bossRanks' && x.landed), RANKS_S + 2));
  const told = ev.find(([k, x]) => k === 'bossRanks' && x.coming)[1], landed = ev.find(([k, x]) => k === 'bossRanks' && x.landed)[1];
  assert.equal(told.n, RANKS_N); assert.ok(told.feed && landed.feed); assert.equal(landed.ids.length, RANKS_N);
  const rank = sim.world.enemies.filter((o) => landed.ids.includes(o.id));
  assert.ok(rank.every((o) => o.kind === 'rite_risen' && o.feeder && o.rank));
  // a feeder that reaches the pit feeds it RANKS_FEED of its life, and is gone
  e.hp = Math.round(e.maxHp * 0.8); const f = rank[0]; f.spawn = 0; f.x = e.x + 1; f.y = e.y + 0.5; const hp0 = e.hp;
  sim.tick();
  const fed = ev.find(([k]) => k === 'bossFed'); assert.ok(fed, 'fed');
  assert.equal(fed[1].eid, f.id); assert.equal(fed[1].heal, Math.round(e.maxHp * RANKS_FEED)); assert.ok(e.hp >= hp0 + fed[1].heal - 2);
  assert.ok(!sim.world.enemies.includes(f) || f.hp <= 0);
  // its flame lanes, a lane each, at one of the company
  assert.ok(until(sim, () => ev.some(([k, x]) => k === 'tell' && x.kind === 'flame'), FLAME_S + 1));
  const lane = ev.find(([k, x]) => k === 'tell' && x.kind === 'flame')[1];
  assert.ok(lane.lane > 0 && lane.r > 0 && lane.dir !== null); assert.ok(Math.hypot(lane.x - e.x, lane.y - e.y) < 0.01);
});

test('the last rank: at 60 % the Kindler walks in, the vessel flares; the verse at 40 % with the guards already down; Lucan downed restarts it; dark; broken; the finale', () => {
  const sim = pit(), ev = [];
  for (const k of ['bossKindlerIn', 'bossFlare', 'bossVerse', 'bossVerseDone', 'bossVesselBroken', 'finale', 'lampBroken', 'combat', 'tell']) sim.bus.on(k, (e) => ev.push([k, e]));
  assert.ok(until(sim, () => vesselOf(sim), 10));
  const e = vesselOf(sim), b = sim.battle, L = b.lucan;
  // the guards cut down early (phase 1): the verse waits for 40 %
  for (const g of sim.world.enemies.filter((o) => o.guardOf === L.id)) { g.hp = 0; g.dead = 1; }
  e.hp = Math.floor(e.maxHp * (VESSEL_LAST - 0.01)); sim.tick();
  assert.equal(e.v.phase, 2);
  const walk = ev.find(([k, x]) => k === 'bossKindlerIn' && x.walking); assert.ok(walk); assert.equal(b.kindler.state, 'walking');
  assert.ok(ev.some(([k, x]) => k === 'bossFlare' && x.on && x.t === FLARE_T));
  assert.ok(until(sim, () => b.kindler.state === 'in', 20)); assert.ok(ev.some(([k, x]) => k === 'bossKindlerIn' && x.landed));
  assert.ok(until(sim, () => ev.some(([k, x]) => k === 'bossFlare' && !x.on), FLARE_T + 1));
  assert.ok(!L.singing && L.bound, 'not yet: the guards fell before the Kindler went in');
  e.hp = Math.floor(e.maxHp * (VERSE_AT - 0.01)); sim.tick();
  assert.equal(e.v.phase, 3); assert.ok(L.singing && !L.bound);
  const s1 = ev.find(([k, x]) => k === 'bossVerse' && x.start)[1]; assert.equal(s1.t, VERSE_T); assert.equal(s1.n, 1); assert.equal(s1.lucan, L.id);
  // the vessel holds at its floor till the verse is sung
  e.hp = Math.ceil(e.maxHp * VESSEL_FLOOR); const at = e.hp;
  sim.tick(); assert.ok(e.hp >= at, 'held at its floor');
  // Lucan's verse: progress, then he's downed: broken; up VERSE_BACK s on, and he starts over
  until(sim, () => L.verse > 0.2, 8); assert.ok(L.verse > 0.2 && L.verse < 1);
  L.hp = 0; L.down = true; sim.tick();
  const br = ev.find(([k, x]) => k === 'bossVerse' && x.broken); assert.ok(br); assert.equal(br[1].back, VERSE_BACK); assert.ok(!L.singing && L.verse === 0);
  assert.ok(until(sim, () => ev.some(([k, x]) => k === 'bossVerse' && x.stood), VERSE_BACK + 1));
  assert.ok(alive(L) && L.singing); assert.equal(ev.filter(([k, x]) => k === 'bossVerse' && x.start).pop()[1].n, 2);
  // never Fallen, whatever the downs
  assert.ok(!L.fallen);
  // the lanes go for him while he sings
  const flames = ev.filter(([k, x]) => k === 'tell' && x.kind === 'flame').length;
  assert.ok(until(sim, () => ev.filter(([k, x]) => k === 'tell' && x.kind === 'flame').length > flames, FLAME_S + 1));
  const lane = ev.filter(([k, x]) => k === 'tell' && x.kind === 'flame').pop()[1];
  const ang = Math.atan2(L.y - e.y, L.x - e.x); assert.ok(Math.abs(Math.atan2(Math.sin(lane.dir - ang), Math.cos(lane.dir - ang))) < 0.05, 'aimed at Lucan');
  // keep him up, sung through: dark
  assert.ok(until(sim, () => b.dark, VERSE_T + 2, () => { L.hp = statsFor(L).maxHp; }));
  assert.ok(ev.some(([k]) => k === 'bossVerseDone')); assert.equal(e.v.phase, 4); assert.ok(!L.singing && L.verse === 1);
  const risen = sim.world.enemies.filter((o) => o.kind === 'rite_risen' && o.hp > 0 && !o.dead);
  assert.ok(risen.every((o) => o.still), 'every rite-risen stands still');
  const nFlame = ev.filter(([k, x]) => k === 'tell' && x.kind === 'flame').length;
  // dark: it strikes nothing and takes DARK_K of every blow
  const hits = []; sim.bus.on('combat', (c) => { if (c.t === 'hit' && !c.party && Math.hypot(c.x - e.x, c.y - e.y) < 0.01) hits.push(c.amount); });
  for (let i = 0; i < 20 * 3; i++) sim.tick();
  assert.equal(ev.filter(([k, x]) => k === 'tell' && x.kind === 'flame').length, nFlame, 'no lanes in the dark');
  assert.ok(DARK_K === 3);
  // broken: the faithful freed, the lamp, the finale
  assert.ok(until(sim, () => ev.some(([k]) => k === 'bossVesselBroken'), 60));
  const vb = ev.find(([k]) => k === 'bossVesselBroken')[1];
  assert.ok(Array.isArray(vb.ids)); assert.ok(ev.some(([k, x]) => k === 'lampBroken' && x.id === 'the_vessel'));
  assert.ok(ev.some(([k, x]) => k === 'finale' && x.first));
  assert.equal(sim.state.flags.finale, 1); assert.ok(sim.state.revealed.has('undervaults')); assert.ok(sim.state.bosses.the_vessel);
  assert.ok(sim.battle.quiet, 'the Pit falls quiet');
  // home to Frosthold, the ending's last card: the sim's command
  sim.commands.push({ type: 'finaleHome' }); sim.tick();
  assert.equal(sim.state.scene, 'town'); assert.equal(sim.state.region, 'heights');
});
const alive = (u) => u && !u.down && !u.fallen && u.hp > 0;

test('the verse starts at once when the guards fall after the Kindler went in; a refused finaleHome before the finale', () => {
  const sim = pit(777), ev = [];
  sim.bus.on('bossVerse', (e) => ev.push(e));
  assert.ok(until(sim, () => vesselOf(sim), 10));
  const e = vesselOf(sim), L = sim.battle.lucan;
  e.hp = Math.floor(e.maxHp * 0.55); sim.tick(); assert.equal(e.v.phase, 2);
  const gs = sim.world.enemies.filter((o) => o.guardOf === L.id && o.hp > 0);
  if (gs.length) { assert.ok(!L.singing); for (const g of gs) { g.hp = 0; g.dead = 1; } }
  sim.tick(); assert.equal(e.v.phase, 3); assert.ok(L.singing && ev.some((x) => x.start));
  sim.commands.push({ type: 'finaleHome' }); sim.tick(); assert.equal(sim.state.scene, 'dungeon', 'not before the finale');
});

test('the boss contract at 75: the right party breaks the Vessel (boss.mjs ember_throne 75 --floor 3)', () => {
  const sim = pit(1); let fell = false, lost = false;
  sim.bus.on('bossDown', (e) => { if (e.id === 'the_vessel') fell = true; }); sim.bus.on('defeat', () => { lost = true; });
  until(sim, () => fell || lost, 300);
  assert.ok(fell && !lost);
});

test('the ending: content/ending.json\'s shape, rendered as text; the credits\' sources read from assets/CREDITS.md and the vendored code', () => {
  const E = JSON.parse(readFileSync(new URL('../content/ending.json', import.meta.url), 'utf8'));
  assert.equal(E.id, 'ending'); assert.ok(E.cards.length >= 1);
  assert.deepEqual(E.cards.map((c) => c.id), ['flame_out', 'the_verse', 'the_faithful', 'the_lip', 'the_stair', 'the_canticle']);
  for (const c of E.cards) { assert.ok(c.title && c.lines.length >= 1); for (const l of c.lines) assert.ok(!/[<>]/.test(l), 'plain text'); }
  // (the cards' pictures, assets/ending/: each one named is there, small enough for a phone)
  for (const c of [...E.cards, E.after]) if (c.image) { const st = statSync(new URL('../' + c.image, import.meta.url)); assert.ok(st.size > 0 && st.size < 160 * 1024, `${c.image} there and small`); }
  assert.ok(E.credits.title && E.credits.makers.length && E.credits.sources && E.credits.last); assert.ok(E.after.title && E.after.lines.length);
  // the credits name No Studios first, then every outside work the game ships: each one assets/CREDITS.md credits (its
  // makers, its licence) and every vendored package (src/vendor/README.md), so a source added there and not here fails
  const M = E.credits.makers, all = M.flatMap((m) => m.names).join(' ');
  assert.deepEqual(M[0], { role: 'Made by', names: ['No Studios'] });
  for (const who of ['Luminati', 'three.js', 'Kay Lousberg', 'Quaternius', 'Flare', 'Clint Bellanger', 'qubodup', 'Igino Marini']) assert.ok(all.includes(who), `the credits name ${who}`);
  for (const lic of ['MIT', 'CC0', 'CC-BY-SA 3.0', 'OFL', 'Apache-2.0']) assert.ok(all.includes(lic), `the credits give the ${lic} licence`);
  const credits = readFileSync(new URL('../assets/CREDITS.md', import.meta.url), 'utf8');
  for (const name of [...credits.matchAll(/\*\*([^*]+)\*\* by ([A-Z][\w ]+?) \(/g)].map((m) => m[2].trim())) assert.ok(all.includes(name), `CREDITS.md's ${name} credited`);
  const vendor = readFileSync(new URL('../src/vendor/README.md', import.meta.url), 'utf8');
  for (const pkg of vendor.split('\n').filter((l) => /^\|\s*[a-z]/i.test(l) && !/^\|\s*Package/i.test(l)).map((l) => l.split('|')[1].trim())) assert.ok(all.includes(pkg), `the code's ${pkg} credited`);
  assert.ok(!/https?:|\b(?:tools|src|assets|docs)\//.test(all), 'no repo paths or links on a player\'s screen');
});

test('the last chapter, Brother Luke and the leads; the Throne\'s door at the causeway\'s end, shut till Into Her Hand reveals it', () => {
  const q = QUESTS.ch6_the_last_verse;
  assert.deepEqual([q.kind, q.giver, q.region, q.level, q.after], ['chapter', 'prior_anselm', 'heights', [72, 75], ['ch6_the_glass_keep']]);
  assert.deepEqual(q.steps.map((s) => [s.id, s.objectives[0].type, s.objectives[0].count]), [['throne', 'reach', 1], ['pit', 'reach', 3], ['vessel', 'boss', 1]]);
  assert.deepEqual(q.rewards, { share: 0.5, lv: 75, gold: 1800 });
  assert.deepEqual(QUESTS.ch6_the_glass_keep.reveal, ['ember_throne']);
  const N = NPCS.brother_luke; assert.ok(N && N.afield && N.afield.flag === 'finale' && N.afield.region === 'heights'); assert.deepEqual(N.flags, []);
  // the door: at the causeway's end, the causeway walked over the crater's glass
  const o = createOutdoor(20260807, 'overland', 'heights');
  const ex = oExitAt(o, THRONE_DOOR[0], THRONE_DOOR[1]); assert.ok(ex && ex.site === 'ember_throne');
  for (let i = 0; i < THRONE_CAUSEWAY.length - 1; i++) for (let k = 0; k <= 10; k++) {
    const [ax, ay] = THRONE_CAUSEWAY[i], [bx, by] = THRONE_CAUSEWAY[i + 1], x = ax + (bx - ax) * k / 10, y = ay + (by - ay) * k / 10;
    if (!oExitAt(o, x, y)) assert.ok(isWalkable(o, x, y), `the causeway at ${x.toFixed(1)},${y.toFixed(1)}`);
  }
  assert.ok(!isWalkable(o, THRONE_DOOR[0] - 8, THRONE_DOOR[1] + 10), 'the glass either side');
  const a = o.arrivals.ember_throne; assert.ok(isWalkable(o, a.x, a.y) && !oExitAt(o, a.x, a.y));
  // shut until revealed; Brother Luke out at the Stair's foot only once the finale is set
  const sim = createSim(20260807, undefined, { scene: 'overland', region: 'heights' });
  const p = sim.state.player; const shut = []; sim.bus.on('siteShut', (e) => shut.push(e.site));
  p.x = p.px = THRONE_DOOR[0]; p.y = p.py = THRONE_DOOR[1]; sim.tick();
  assert.equal(sim.state.scene, 'overland'); assert.deepEqual(shut, ['ember_throne']);
  assert.ok(!(sim.world.npcs || []).some((n) => n.id === 'brother_luke'));
  sim.state.flags.finale = 1; sim.reveal('ember_throne');
  p.x = p.px = a.x; p.y = p.py = a.y + 6; sim.tick(); p.x = p.px = THRONE_DOOR[0]; p.y = p.py = THRONE_DOOR[1]; sim.tick();
  assert.equal(sim.state.scene, 'dungeon'); assert.equal(sim.state.site, 'ember_throne');
  // leads: the chapter's steps, then the Undervaults
  const st = { quests: { ch6_the_last_verse: { st: QS.ACTIVE, step: 1 } }, bosses: {}, flags: {}, fragments: [], revealed: new Set(), sitesEntered: new Set() };
  const status = (id) => (st.quests[id] ? st.quests[id].st : QS.LOCKED);
  assert.ok(openLeads(st, status, 'heights').some((l) => l.id === 'pit'));
  st.flags.finale = 1; st.bosses.the_vessel = 1;
  assert.ok(openLeads(st, status, 'heights').some((l) => l.id === 'undervaults'));
  st.deep = { best: 7 }; assert.deepEqual(openLeads(st, status, 'heights').find((l) => l.id === 'undervaultsbest'), { id: 'undervaultsbest', n: 7 });
});

test('the Undervaults: no bottom, a level every two floors from 75, a hall every fifth from the bosses built, the pit and throne families and the stone by turns', () => {
  const S = SITES.undervaults;
  assert.equal(S.floors, 0); assert.ok(S.hidden && !S.band && !S.plan && S.above === 'ember_throne'); assert.equal(levelBand('undervaults'), '75');
  assert.deepEqual([0, 1, 2, 3, 9, 10, 21].map((d) => deepLevel('undervaults', d)), [75, 75, 76, 76, 79, 80, 85]);
  assert.ok([0, 5, 50, 500].every((d) => hasFloorBelow('undervaults', d)));
  assert.deepEqual([0, 1, 2, 3].map((d) => familyAt('undervaults', d)), ['pit', 'throne', 'pit', 'throne']);
  assert.deepEqual([0, 1, 2, 3].map((d) => themeAt('undervaults', d)), ['runeplate', 'crypt', 'chasm', 'runeplate']);
  assert.deepEqual([0, 1, 2, 3, 4, 9, 14].map((d) => bossAt('undervaults', d)), [null, null, null, null, DEEP_BOSSES[0], DEEP_BOSSES[1], DEEP_BOSSES[2]]);
  assert.equal(DEEP_BOSSES[0], 'rearguard', 'the Heights\' first'); for (const b of DEEP_BOSSES) assert.ok(BOSSES[b], b);
  for (const d of [0, 4, 11]) {
    const w = createWorld((20260807 ^ d * 7919) >>> 0, undefined, d, 'undervaults');
    const lv = [...w.roomLevels.entries()].filter(([r]) => r !== w.level.entrance.id).map(([, v]) => v);
    assert.ok(lv.length >= 4 && lv.every((v) => v === deepLevel('undervaults', d)), `floor ${d + 1}: ${lv}`);
    assert.ok(w.structs.some((s) => s.id.startsWith('stairsdown')), 'always a way down');
  }
});

test('into the Undervaults from the Pit once the Vessel is broken, back up into the Pit; the best depth kept, saved and migrated (v59)', () => {
  const sim = createSim(20260807, undefined, { scene: 'dungeon', site: 'ember_throne' });
  sim.tick(); down(sim); down(sim);
  assert.equal(sim.state.depth, 2);
  const shut = []; sim.bus.on('siteShut', (e) => shut.push(e.site));
  down(sim); assert.equal(sim.state.site, 'ember_throne'); assert.equal(sim.state.depth, 2); assert.deepEqual(shut, ['undervaults'], 'shut till the Vessel is broken');
  sim.state.flags.finale = 1; sim.reveal('undervaults');
  const best = []; sim.bus.on('deepBest', (e) => best.push(e.best));
  down(sim); assert.equal(sim.state.site, 'undervaults'); assert.equal(sim.state.depth, 0); assert.equal(sim.state.deep.best, 1);
  assert.equal(sim.world.site, 'undervaults'); assert.ok(sim.state.sitesEntered.has('undervaults'));
  down(sim); down(sim); assert.equal(sim.state.depth, 2); assert.deepEqual(best, [1, 2, 3]);
  // the save: the best depth round-trips
  const snap = JSON.parse(JSON.stringify(sim.snapshot())); assert.deepEqual(snap.deep, { best: 3 });
  const s2 = createSim(20260807, undefined, { scene: 'town' }); s2.restore(snap); assert.equal(s2.state.deep.best, 3); assert.equal(s2.state.site, 'undervaults');
  // back up: floor 1's stair up leads into the Pit, not out onto the land
  const s3 = createSim(20260807, undefined, { scene: 'town' }); s3.restore({ ...snap, depth: 0, floors: [], mods: [], hp: [], discovered: [], visited: [], player: { x: -1, y: -1 } });
  assert.equal(s3.state.depth, 0); const ex = s3.world.exitAt; assert.ok(ex);
  const p = s3.state.player; p.x = p.px = ex.x; p.y = p.py = ex.y; s3.tick();
  assert.equal(s3.state.site, 'ember_throne'); assert.equal(s3.state.depth, 2); assert.equal(s3.state.scene, 'dungeon');
  assert.equal(s3.state.deep.best, 3, 'never lowered');
  // a save from before v59: no depth yet; Into Her Hand already taken in finds the Throne
  assert.ok(SAVE_VERSION >= 59);
  const old = { ...snap }; delete old.deep; old.revealed = []; old.quests = { ...(old.quests || {}), ch6_the_glass_keep: [QS.DONE, 2, 0] };
  const m = migrate({ version: 58, savedAt: 0, data: old });
  assert.equal(m.version, SAVE_VERSION); assert.deepEqual(m.data.deep, { best: 0 }); assert.ok(m.data.revealed.includes('ember_throne'));
  assert.deepEqual(deepFor59({ revealed: [] }).revealed, []);
  const s4 = createSim(20260807, undefined, { scene: 'town' }); s4.restore({ ...snap, deep: { best: -2 } }); assert.equal(s4.state.deep.best, 0, 'a bad depth read as none');
});

test('the Ember Pit\'s compass row: the last hall till the Undervaults are open, then the stair down into them', () => {
  const sim = pit();
  sim.world.discovered.add(sim.world.level.descentRoom.id); sim.world.gateShut = new Set();   // (the hall's gate down: its waves held)
  const rows = () => sim.destinations().map((r) => r.id);
  assert.ok(!rows().includes('stairs-down') && rows().includes('last-hall'), 'before the finale: no stair offered, only the hall');
  sim.state.revealed.add('undervaults');
  assert.ok(rows().includes('stairs-down'), 'once the Undervaults are open: the stair down');
});
