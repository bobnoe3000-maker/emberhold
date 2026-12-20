// core.js — the headless simulation. Fixed 20 Hz tick, commands in, events out.
// Zero DOM, zero renderer imports. `node smoke-test.mjs` runs this file happily.
//
// The world is one dungeon level; descending the stairs regenerates it deeper
// (harder). Everything the world can't re-derive from (seed, depth) lives in the
// snapshot: player, counters, the mods/HP overlay, and the discovered-room fog.

import { createWorld, isWalkable, hitResource, heightAt, propAt, resourceAt, CONSUMABLE_PROP, gateShutOf, gateUp } from './world.js';
import { findPath } from './path.js';
import { listDestinations, walkSpot } from './travel.js';
import { createOutdoor, oExitAt, oBlock } from './outdoor.js';
import { makeHero } from './party.js';
import { starterKit, refreshItem, isUsable, BASES, HEIRLOOMS } from './items.js';
import { autoAllocate, validBorn } from './attributes.js';
import { validAppearance } from './appearance.js';
import { createLoot } from './loot.js';
import { createSmith } from './smith.js';
import { createHeroes, DAY_S } from './heroes.js';
import { createDev, DEV_LANDS } from './dev.js';
import { hash2, mulberry32, streamSeed } from './rng.js';
import { RANKS, PERKS, TRAIT_PERK, FOUND_PERKS } from './companions.js';
import { createBattle, BOSSES, GOLD_DROP } from './battle.js';
import { placeNpcs, placeFound, placeAfield, createTalk, stepFolk, partOf, NPCS } from './npcs.js';
import { placeRoad, createRoad } from './road.js';
import { createQuests, TRIAL_LEVEL, QS, QUESTS } from './quests.js';
import { LANDS, landId } from './regions.js';
import { DREAM_ARRIVE } from './dream.js';
import { placeById, nearDoor, farLine, CITY_ID } from './city.js';
import { TRIAL_CLASSES } from './skills.js';
import { createBoard } from './board.js';
import { createLore, SET_REVEALS } from './lore.js';
import { siteOf, siteOpen, SITES, SECRET_REST, underAt } from './sites.js';
import { campsFrom } from './camps.js';
import { restoreCount, credit } from './lamps.js';
import { SHRINES, shrineKind, boonsOf, restoreBoons } from './shrines.js';
import { TOWER, towerOf, restoreTower, inTower, bracketOf, BRACKETS } from './tower.js';
import { bowlOf, settleBout, restoreBowl, freshBowl, companyOn, refreshPicks, modeOf, BOWL } from './bowl.js';
import { RAID, freshRaid, restoreRaid, raidOf, raidSites, raidFloors, standIns, cofferOf } from './raid.js';
import { modeOf as playOf } from './modes.js';
import { makeCompany } from './rivals.js';
import { RING, ringOf, restoreRing, paidFor, isWindowId, windowDraw, tierOf, payOf, ringForId } from './ring.js';
import { CAMP_ROOM } from './camps.js';
import { xpToNext, statsFor, gainXp } from './party.js';
import { createExpeditions } from './expeditions.js';
import { createCoach, reachedOf, townOf, COACH } from './coach.js';
import { createStars, starsOf, starRunOf } from './stars.js';
import { createBus, createCommandQueue } from './bus.js';
import { createStandins } from './standins.js';
import { hypot, atan2, sin, cos } from './detmath.js';

export const TICK_HZ = 20;
export const TICK_DT = 1 / TICK_HZ;
// Offline progress (GDD §12 v1.32): the time away, played on the same rules. The page says how long it was away
// (`away` { secs }, wall-clock: offline play is unverified until it syncs) and then ticks the sim through it as fast as
// it can (ui/away.js); the sim counts the ticks down (state.away, runtime only) and says 'awayEnded'. Nothing is given:
// the party fights the room it was left in, or waits in town on retainer (heroes.js: half wages), or stands where it
// was. At most AWAY_MAX counts (the free window); under AWAY_MIN isn't worth a catch-up. `awayStop` ends it early.
export const AWAY_MAX = 4 * 3600, AWAY_MIN = 60;

export const PLAYER_SPEED = 8.8;   // tiles / second (5.8 → 7.0 → 8.0 → 8.8)
// Movement has a VELOCITY (critic pass 3: instant starts, stops and pivots read as stiff):
// speed eases up and down (ACCEL / BRAKE) and the heading turns at TURN_RATE, so a stick
// flick or a path corner becomes a short curve. Tap / compass walks steer at a point LOOK
// tiles ahead along the path (pure pursuit) and brake into the goal instead of stopping dead.
const ACCEL = 60, BRAKE = 85, TURN_RATE = 14, LOOK = 1.1;
const PLAYER_RADIUS = 0.32;   // collision radius in tiles
const REACH = 1.8;            // interact reach (chebyshev-ish, in tiles)

// The level's entrance point, snapped to the nearest walkable tile. Used at fresh
// spawn, on descent, and as the relocation target when a restored position is
// off-floor (a save from an older world model — never strand the player).
function findSpawn(world) {
  if (isWalkable(world, world.spawn.x, world.spawn.y)) return { x: world.spawn.x, y: world.spawn.y };
  const bx = Math.floor(world.spawn.x), by = Math.floor(world.spawn.y);
  for (let r = 1; r < 64; r++)
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      const nx = bx + dx + 0.5, ny = by + dy + 0.5;
      if (isWalkable(world, nx, ny)) return { x: nx, y: ny };
    }
  return { x: world.spawn.x, y: world.spawn.y };
}

// Scenes: 'town' (Thornwick), 'overland' (the Hollow Vale) and 'dungeon' (a site: sites.js — the Old
// Barrows, the Tithe Mill, …; depth 0…n). Walking into an exit zone or tapping the Barrows stairs /
// the dungeon's way up travels between them. (v1.175) And 'city': Solmere (outdoor.js buildCity, city.js), a town to
// every town rule, whatever land you came in from (state.region stays that land: the Scroll's home, the coach's last).
export function createSim(seed, theme, { scene = 'dungeon', region = 'vale', site = 'barrows' } = {}) {
  let curRegion = LANDS[region] ? landId(region) : region;   // the land you're in (regions.js), saved; a preview of another region's town keeps its id
  const baseSeed = seed >>> 0;
  const override = theme;                                  // fixed theme (preview) or undefined
  // a floor's seed: the world's, the site's own mix (the Old Barrows' is 0: its floors are as they were) and the depth
  const levelSeed = (d) => (baseSeed ^ Math.imul(siteOf(curSite).mix, 0x9e3779b1) ^ Math.imul(d >>> 0, 2654435761)) >>> 0;
  let curScene = scene, curSite = SITES[site] ? site : 'barrows';
  if (curScene === 'dungeon') curRegion = SITES[curSite].region;   // a site's floors are in its land (a ?site= preview, a test)
  /** @type {any} */ let clock = null;                     // the state, once made: a town is built with its people where the hour has them
  // the floors' gates this slot has opened (world.js gatesOf; v41, v1.118 a gate a room): once open, open for good. A
  // floor's are shut as it's built unless they're here (world.gateShut: isWalkable). The same Set is state.gates, so
  // restore() fills it in place.
  const gatesOpen = new Set();
  /** @type {any} */ let raidOn = null;   // a raid being run (raid.js; below): { site, rules, party (the company as it was), hp, mp (the hero's at setting out), stand, won: Set 'depth:room', gates: Set gate id, t0, rooms, done, n }
  const shutGate = (w) => { w.gateShut = gateShutOf(w.gates, (id) => gatesOpen.has(id)); return w; };
  // a raid's floor (raid.js): nobody met there (the found, the people at the mouth: a run isn't the story), its gate shut
  // till the run wins the room before it, whatever the slot has opened
  const raidFloor = (w, d) => { if (!raidOn || curScene !== 'dungeon') return w; w.npcs = []; w.raid = true; w.raidTop = raidOn.top; w.gateShut = gateShutOf(w.gates, (id) => raidOn.gates.has(id)); return w; };
  // (v1.167) someone out on a land once their quest is done (npcs.js `afield`: Nan Ruddock at the Charcoal Clearing)
  const afieldOk = (id) => { const A = NPCS[id].afield; if (A && A.flag) return !!(clock && clock.flags && clock.flags[A.flag]); const q = clock && clock.quests && A ? clock.quests[A.after] : null; return !!q && q.st === 3; };   // (quests.js QS.DONE; T4: or a flag the sim set, Brother Luke's `finale`)
  const buildWorld = (d) => raidFloor(shutGate(placeRoad(placeAfield(placeFound(placeNpcs(curScene === 'dungeon' ? createWorld(levelSeed(d), override, d, curSite) : createOutdoor(baseSeed, curScene, curRegion), isWalkable, oBlock, clock ? partOf(clock.t) : 0),
    isWalkable, (id) => !!clock && !(NPCS[id].found.after && !(clock.bosses || {})[NPCS[id].found.boss]) && (NPCS[id].visitor ? !(clock.flags || {})[NPCS[id].visitor] : ![...clock.party, ...clock.bench].some((m) => m.id === id))), isWalkable, oBlock, afieldOk), clock)), d);   // (`after`: only once his boss has fallen, Lucan, v1.154)   // a found companion waits in his hall until he joins, a visitor until he's gone (npcs.js); the dead hold the barrows road (road.js)

  let world = buildWorld(0);
  const bus = createBus();
  const commands = createCommandQueue();

  const spawn = findSpawn(world);
  const state = {
    t: 0, tick: 0, depth: 0, get scene() { return curScene; }, get site() { return curSite; }, get region() { return curRegion; },   // tick: integer tick count (replay.js keys commands by it); site: the dungeon you're in (or last were)
    player: {
      x: spawn.x, y: spawn.y, px: spawn.x, py: spawn.y,
      dir: 'down', mirror: false, moving: false, frame: 0, frameAcc: 0,
    },
    counters: { wood: 0, stone: 0, gold: 0, embers: 0, lootN: 0, uidN: 0 },
    bag: [],                          // the party bag (loot.js): items not worn, shared by everyone
    held: [],                         // heirlooms found with the bag full, held till it has room (loot.js release; v53)
    sitesEntered: new Set(),          // dungeon sites ever entered (compass: "nearest unexplored")
    revealed: new Set(),              // hidden sites found (sites.js): a chapter's reward, or the Chronicle's
    secrets: {},                      // (v31) a secret site's seal: { [site]: sealed until state.t } (sites.js SECRET_REST)
    stars: {},                        // (v57) each dungeon's best: { [site]: { n 0..3, best secs, clean, runs } } (stars.js)
    starRun: null,                    // (v57) the run under way: { site, t0, downs } (stars.js)
    camps: {},                        // (v37) the overland's spawn points: { [id]: { at: full again at state.t, n: times cleared } } (camps.js)
    gates: gatesOpen,                 // (v41) the floors' gates opened, by `site:depth` (world.js gateOf): open for good
    party: [makeHero()],                                   // [your main character, …up to two companions]
    bench: [],                        // recruited companions waiting at the inn (heroes.js)
    created: false,                   // has this game's main character been made? (createHero, once)
    temple: { freeDay: -1 },          // the in-game day the temple last raised someone for free
    flags: {},                        // story flags set by conversations (npcs.js): { [name]: number }
    bosses: {},                       // bosses put down: { [id]: times } (battle.js BOSSES; a story boss's first fall is the story's)
    bossBack: {},                     // a boss put down is away till then: { [id]: state.t he's back } (battle.js BOSS_BACK, v1.73)
    count: { lamps: 0, souls: 0 },    // lamps broken and souls freed (lamps.js; only its rules add to it)
    lampsBroken: [],                  // the lamps broken, once each (lamps.js LAMPS)
    away: null,                       // the time away being played through (offline progress, above): runtime only
    boons: { atk: 0, def: 0, hpr: 0 },   // a shrine's boon: until when on the sim's clock (shrines.js; hpr the green's, v1.84)
    tower: { wave: 0, best: 0, landing: 0, atLanding: false, satchel: { gold: 0, cinders: 0 }, won: {} },   // the Mere Tower's climb and the heirlooms won (tower.js)
    bowl: freshBowl(),                // (v45, v47) the Bowl: marks, the day's bouts, a ladder each for Team and Individual (bowl.js)
    raid: freshRaid(),                // (v48) raids: the day's count, coffers since a Rare, raids won (raid.js)
    ring: { paid: [], won: 0, best: 0 },   // (v51) the Kingstone's windows stood in, its falls, the fastest (ring.js)
    trials: {},                       // class trials the company has done: { [cls]: 1 } for the 6s, { [cls + '12']: 1 } for the 12s, { [cls + '24']: 1 } the 24s (quests.js; skills.js unlocks)
    reached: new Set(['thornwick']),  // the towns you've stood in (coach.js): where the Guild's coach will take you
    deep: { best: 0 },                // (v59, T5) the Undervaults: the deepest floor reached (1 its first; docs/ember-throne-plan.md §6)
    arpg: false,                      // (v62, a PROTOTYPE) the Action-RPG rules (arpg.js): the 'arpg' command, from the device's setting
  };
  clock = state;
  if (curScene === 'overland') placeRoad(world, state);   // (the first build ran before the state existed)

  // gear drops, the bag and the equip commands (loot.js)
  const loot = createLoot({ state, bus, seed: baseSeed });
  // a drop where you are: in a raid at a raid's odds (loot.js DROP raid*) and for the hero's class alone (raid.js);
  // a stand-in's class is never rolled for (what it would find isn't the player's)
  const RAID_SRC = /** @type {Record<string, string>} */ ({ wave: 'raidWave', elite: 'raidElite', chest: 'raidChest', boss: 'raidBoss', bossAgain: 'raidBoss' });
  const modeNow = () => playOf(battle.battle, raidOn);   // (the rules of what's going on: modes.js)
  const dropHere = (/** @type {string} */ src, /** @type {any} */ o) => (modeNow().loot === 'raid' && RAID_SRC[src] ? loot.drop(RAID_SRC[src], { ...o, own: state.party[0].cls }) : loot.drop(src, o));
  const expeditions = createExpeditions({ state, bus, getWorld: () => world, seed: baseSeed, give: (it, src) => loot.give(it, src) });   // the bench's road work (expeditions.js)
  // creation, points, skills, stance, the bench, the temple and the inn (heroes.js)
  const heroes = createHeroes({ state, bus, getWorld: () => world, seed: baseSeed, waiting: () => (raidOn ? raidOn.party.slice(1) : []) });   // (a raid: the company waiting is still paid at dawn)
  const dev = createDev({ state, bus });                  // the menu's Developer tools: they mark the game a dev game (dev.js)
  // room battles (battle.js): waves, party AI, damage, XP / gold, defeat → back to town
  const battle = createBattle({ state, bus, getWorld: () => world, seed: baseSeed, isWalkable, onDefeat: () => travel('town', 'temple'),
    onDrop: (src, ilv, x, y) => dropHere(src, { ilv, x, y }),
    raidRun: () => raidOn, onRaidLost: () => leaveRaid('wipe'),
    ringHere: (c) => ringHeld(c), onRingReach: (c, i) => ringReach(c, i),
    moveHero: (dx, dy) => { const p = state.player; tryMove(p, dx, dy); const l = hypot(dx, dy) || 1; p.moving = true; p.fx = dx / l; p.fy = dy / l; p.vx = p.vy = 0; face(p, dx, dy); } });

  // the Guild's coach between the towns (coach.js): from a square, to a town reached, for its fare
  // (v1.175) Solmere's stop sets the company down at the coach stand by the Basin, the land it came from kept
  const coach = createCoach({ state, bus, getWorld: () => world, landOpen: (id) => landOpen(id), inBattle: () => !!battle.battle, busy: () => !!(raidOn || ringOn),
    go: (to) => (COACH[to].scene === 'city' ? travel('city', 'coach') : travel('town', 'default', undefined, COACH[to].land)) });
  // a dungeon's stars (stars.js, GDD v1.143): a run from the door to the end, its time and its downs; a record, never a reward
  const stars = createStars({ state, bus, site: () => curSite, depth: () => state.depth, counts: () => curScene === 'dungeon' && !raidOn && !away,
    endRoom: (tx, ty) => { const L = world.level, c = L && L.cells.get(`${tx},${ty}`), r = c && L.rooms.find((q) => q.id === c.room); return !!r && r.role === 'end'; } });
  if (curScene === 'town' && LANDS[curRegion]) state.reached.add(townOf(curRegion));
  if (curScene === 'city') state.reached.add(CITY_ID);   // (a ?scene=city preview: the coach stops here)

  // the Chronicle: a whole set reveals its hidden site (lore.js SET_REVEALS); a vault's chest holds its heirloom, once (sites.js `vault`)
  bus.on('setComplete', (e) => { if (SET_REVEALS[e.set]) reveal(SET_REVEALS[e.set]); });
  bus.on('looted', (e) => {
    const v = world.vault, flag = 'vault_' + curSite;
    if (e.kind !== 'chest' || !v || v.key !== `${e.tx},${e.ty}` || state.flags[flag]) return;
    state.flags[flag] = 1; loot.grant(v.heirloom, { ilv: Math.max(state.party[0].level, siteOf(curSite).base), x: e.tx + 0.5, y: e.ty + 0.5, src: 'vault' });
    bus.emit('vaultOpened', { site: curSite, heirloom: v.heirloom });
  });
  // (v1.48) a secret site seals itself once its vault is opened, every time: SECRET_REST of play, then it can be walked
  // again on a fresh floor (its heirloom came once, above; its vault keeps an ordinary find after). (v1.151) A side vault
  // (`side`: its keepsake) seals the same way, unless an errand still sends the company there: its seal waits for that.
  const sentThere = (site) => Object.entries(state.quests || {}).some(([id, q]) => q.st === QS.ACTIVE && QUESTS[id] && QUESTS[id].steps.some((st) => st.objectives.some((o) => o.site === site)));
  bus.on('looted', (e) => {
    const v = world.vault, S = SITES[curSite];
    if (e.kind !== 'chest' || !v || v.key !== `${e.tx},${e.ty}` || !S || !(S.secret || (S.side && !sentThere(curSite)))) return;
    state.secrets[curSite] = state.t + SECRET_REST;
    bus.emit('secretSealed', { site: curSite, until: state.secrets[curSite] });
  });
  // a boss down: its heirloom and a Fine-or-better drop the first time (items.js HEIRLOOMS); later falls roll for one (loot.js DROP)
  // (T4, docs/ember-throne-plan.md §5) the Vessel broken the first time: the finale (state.flags.finale, saved), the
  // Undervaults found under the Pit; the ending is the UI's ('finale' { first })
  bus.on('bossDown', (e) => { if (e.id !== 'the_vessel' || e.raid || e.deep) return; const first = !state.flags.finale; state.flags.finale = 1; reveal('undervaults'); bus.emit('finale', { first }); });
  bus.on('bossDown', (e) => { const B = BOSSES[e.id]; if (e.deep) { loot.drop('bossAgain', { ilv: e.lvl, x: e.x, y: e.y }); return; } if (e.raid) { raidBoss(e); return; } if (e.tower) wardenHeirloom(e, B); else if (e.first && B.heirloom) loot.grant(B.heirloom, { ilv: e.lvl, x: e.x, y: e.y, src: 'boss' }); loot.drop(e.first ? 'boss' : 'bossAgain', { ilv: e.lvl, x: e.x, y: e.y }); });
  // a Mere Tower warden's heirloom (tower.js): the first fall in each bracket of the hero's level, at the bracket's top
  // item level, made for a class in the party (drawn on its own stream from the warden and the bracket)
  function wardenHeirloom(e, B) {
    const T = towerOf(state), b = bracketOf(state.party[0].level), got = T.won[e.id] || (T.won[e.id] = []);
    if (got.includes(b) || !B.heirloom) return;
    got.push(b);
    const classes = [...new Set(state.party.filter((m) => !m.fallen).map((m) => m.cls))];
    let h = 7; for (const c of e.id) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    const cls = classes[Math.floor(mulberry32(streamSeed((baseSeed ^ h ^ Math.imul(b + 1, 0x9e3779b1)) >>> 0, 0x4e1f))() * classes.length)] || state.party[0].cls;
    loot.grant(B.heirloom, { ilv: BRACKETS[b][1], x: e.x, y: e.y, src: 'boss', cls });
  }

  // named NPCs and conversations (npcs.js); walkTo is hoisted, standable is called only later
  // quests (quests.js), counted from this sim's events; the Lantern Guild's board jobs (board.js) are quests built from their ids
  /** @type {any} */ let board = null;
  const quests = createQuests({ state, bus, getWorld: () => world, extraDef: (id) => (board ? board.def(id) : null), reveal: (id) => reveal(id),
    grant: (item) => loot.grant(item, { ilv: state.party[0].level, x: state.player.x, y: state.player.y, src: 'quest' }),
    drop: (src) => loot.drop(src, { ilv: state.party[0].level, x: state.player.x, y: state.player.y }) });
  board = createBoard({ state, bus, getWorld: () => world, seed: baseSeed, quests, landOpen: (id) => landOpen(id) });   // (landOpen: the Lamphall's board, the land whose band holds the hero)
  const lore = createLore({ state, bus, getWorld: () => world, seed: baseSeed });
  const smith = createSmith({ state, bus, getWorld: () => world, seed: baseSeed });   // the forge and the shop (in town)
  const road = createRoad({ state, bus, getWorld: () => world });              // the dead on the barrows road (road.js)   // the Chronicle's fragments (lore.js)
  // (Ink may read the count too, count_lamps and count_souls: lamps.js; Ilse keeps it)
  // (T4: flag_finale, the finale, read-only for every NPC: never an NPC's `flags`, which Ink can set; deep_best the Undervaults')
  const talk = createTalk({ state, bus, getWorld: () => world, walkTo, canStand: (x, y) => standable(x, y, x, y), moreVars: (id) => ({ ...quests.varsFor(id), ...lore.varsFor(), ...bossVars(), road_ranks: road.held(), count_lamps: state.count.lamps, count_souls: state.count.souls, flag_finale: state.flags.finale ? 1 : 0, deep_best: state.deep.best || 0 }), effect: (id, args) => quests.effect(id, args), join: (id) => heroes.join(id) });
  function bossVars() { /** @type {Record<string, number>} */ const v = {}; for (const k of Object.keys(BOSSES)) v['boss_' + k] = state.bosses[k] ? 1 : 0; return v; }   // Ink: has he fallen?

  function tryMove(p, dx, dy) {
    const cz = heightAt(world, Math.floor(p.x), Math.floor(p.y));
    const probe = (nx, ny) =>
      isWalkable(world, nx - PLAYER_RADIUS, ny - PLAYER_RADIUS, cz) &&
      isWalkable(world, nx + PLAYER_RADIUS, ny - PLAYER_RADIUS, cz) &&
      isWalkable(world, nx - PLAYER_RADIUS, ny + PLAYER_RADIUS, cz) &&
      isWalkable(world, nx + PLAYER_RADIUS, ny + PLAYER_RADIUS, cz);
    if (probe(p.x + dx, p.y)) p.x += dx;
    if (probe(p.x, p.y + dy)) p.y += dy;
  }

  // ── tap to move (GDD §3.1): walk a path to a tapped spot; tap a chest / shrine / stairs /
  // growth out of reach and the hero walks up to it and uses it. The stick cancels it.
  const standable = (x, y, fx, fy) => {
    const cz = heightAt(world, fx, fy), cx = x + 0.5, cy = y + 0.5, r = PLAYER_RADIUS * 0.9;
    return isWalkable(world, cx, cy, cz) && isWalkable(world, cx - r, cy - r, cz) && isWalkable(world, cx + r, cy - r, cz) && isWalkable(world, cx - r, cy + r, cz) && isWalkable(world, cx + r, cy + r, cz);
  };
  // opts.label (compass): names the destination for the walking chip; opts.corridors keeps a
  // dungeon walk to corridors, crossing other rooms only when there's no other way.
  function walkTo(tx, ty, then = null, opts = {}) {
    const p = state.player, target = standable(tx, ty, tx, ty);
    const near = opts.near ?? (target && !then ? 0 : 1);
    let weight = null;
    if (opts.corridors && world.kind === 'dungeon') {
      const cells = world.level.cells, c0 = cells.get(Math.floor(p.x) + ',' + Math.floor(p.y)), r0 = c0 ? c0.room : -1, cg = cells.get(tx + ',' + ty), rg = cg ? cg.room : -1;
      const wm = new Map();                                   // per walk, like stand() below: a string-keyed cell lookup per tile searched was most of a long compass walk's cost
      weight = (x, y) => { const k = (x + 4096) * 8192 + (y + 4096); let v = wm.get(k);
        if (v === undefined) { const c = cells.get(x + ',' + y); v = c && c.room >= 0 && !c.corridor && c.room !== r0 && c.room !== rg ? 3 : 0; wm.set(k, v); } return v; };
    }
    // standable() probes five points (walls, hazard, props, climb) and the search asks it up to 24
    // times a node; memoised for this walk — by tile and the height stepped up from, the only
    // thing (fx, fy) changes — a long or unreachable tap no longer stalls the tick (0.2–0.6 s
    // on a laptop, seconds on a phone). The answers, and so the path, are unchanged.
    const memo = new Map(), stand = (x, y, fx, fy) => {
      const hz = heightAt(world, fx, fy), k = (x + 4096) * 8192 + (y + 4096);
      let m = memo.get(hz); if (!m) memo.set(hz, (m = new Map()));
      let v = m.get(k); if (v === undefined) { v = standable(x, y, fx, fy); m.set(k, v); } return v;
    };
    // outdoors, a walk keeps out of every exit zone but the one it's heading for: leaving the
    // barrows for town, the straight line north ran back through the barrows' mouth. (A walk that
    // can only be made through one still goes, and takes it: below.)
    const goalZone = world.kind !== 'dungeon' ? oExitAt(world, tx + 0.5, ty + 0.5) : null;
    const clear = (x, y, fx, fy) => { const e = oExitAt(world, x + 0.5, y + 0.5); return (!e || e === goalZone) && stand(x, y, fx, fy); };
    const path = (world.kind !== 'dungeon' && world.exits.length && findPath(p.x, p.y, tx, ty, clear, { near, weight })) || findPath(p.x, p.y, tx, ty, stand, { near, weight });
    if (!path) { bus.emit('noPath', { tx, ty }); return false; }
    // a walk that could only be made through an exit zone goes through it (the owner, 2026-11-10: "walking towards
    // thornwick and through the gates from the main map, did not take me to the thornwick map": a tap inside the walls
    // walked the overland's model of the town, the gate's zone passed by); the first zone on the path is the one taken.
    // (The path's points are tile centres already: read half a tile on, a path along a zone's west or north edge took that
    // zone as its own, and the walk went through it: across the Greenwood, past Rookstead's way in, into Rookstead.)
    let zone = goalZone;
    if (!zone && world.kind !== 'dungeon') for (const [x, y] of path) { const e = oExitAt(world, x, y); if (e) { zone = e; break; } }
    p.path = path.slice(1); p.goal = { x: tx + 0.5, y: ty + 0.5 }; p.then = then; p.pathStuck = 0; p.goalZone = zone;
    p.dest = opts.label ? { label: opts.label, tx, ty, then, near, room: opts.room ?? -1, fromRoom: battle.battle ? battle.battle.room : -1 } : null;   // fromRoom: a fight you're walking out of doesn't stop you
    if (!p.path.length) arrive();
    return true;
  }
  function stopWalk() { const p = state.player; p.path = null; p.goal = null; p.then = null; p.dest = null; p.goalZone = null; }
  function arrive() { const p = state.player, then = p.then; stopWalk(); if (then) applyCommand(then); }
  // can the hero walk straight from a to b? (outdoors, never into an exit zone but the walk's own, `zone`: the path keeps
  // out of the rest, and a corner cut across one, stopped there, took it)
  const lineClear = (ax, ay, bx, by, zone = null) => {
    const d = hypot(bx - ax, by - ay), n = Math.ceil(d / 0.25), cz = heightAt(world, Math.floor(ax), Math.floor(ay)), r = PLAYER_RADIUS, out = world.kind !== 'dungeon' && world.exits.length > 0;
    for (let i = 1; i <= n; i++) { const x = ax + ((bx - ax) * i) / n, y = ay + ((by - ay) * i) / n;
      if (!isWalkable(world, x - r, y - r, cz) || !isWalkable(world, x + r, y - r, cz) || !isWalkable(world, x - r, y + r, cz) || !isWalkable(world, x + r, y + r, cz)) return false;
      if (out) { const e = oExitAt(world, x, y); if (e && e !== zone) return false; } }
    return true;
  };
  // tap / compass walks: string-pull the path, then steer at a point LOOK tiles ahead along it
  // (a corner becomes an arc), slowing only to brake into the goal
  function followPath() {
    const p = state.player;
    if (!p.path || p.want || state.party[0].down) return;
    let k = 0; for (let j = Math.min(p.path.length - 1, 10); j > 0; j--) if (lineClear(p.x, p.y, p.path[j][0], p.path[j][1], p.goalZone)) { k = j; break; }
    if (k) p.path.splice(0, k);
    while (p.path.length > 1 && hypot(p.path[0][0] - p.x, p.path[0][1] - p.y) < LOOK * 0.5) p.path.shift();   // passed it
    const [lx, ly] = p.path[p.path.length - 1];
    let left = 0, ax = p.x, ay = p.y; for (const [wx, wy] of p.path) { left += hypot(wx - ax, wy - ay); ax = wx; ay = wy; }
    if (left < 0.12 || (p.path.length === 1 && hypot(lx - p.x, ly - p.y) < 0.12)) { p.vx *= 0.3; p.vy *= 0.3; arrive(); return; }
    // the carrot: LOOK tiles along the remaining path
    let cx = p.path[0][0], cy = p.path[0][1], need = LOOK; ax = p.x; ay = p.y;
    for (const [wx, wy] of p.path) { const d = hypot(wx - ax, wy - ay); if (d >= need) { cx = ax + ((wx - ax) * need) / d; cy = ay + ((wy - ay) * need) / d; break; } need -= d; ax = wx; ay = wy; cx = wx; cy = wy; }
    if (!lineClear(p.x, p.y, cx, cy, p.goalZone)) { cx = p.path[0][0]; cy = p.path[0][1]; }
    const dx = cx - p.x, dy = cy - p.y, d = hypot(dx, dy) || 1;
    const sp = Math.min(PLAYER_SPEED, Math.sqrt(2 * BRAKE * 0.7 * left) + 0.6);    // brake into the goal
    p.want = { x: (dx / d) * sp, y: (dy / d) * sp };
  }
  // integrate the hero's velocity toward p.want (null = stop): speed eases, the heading turns at
  // TURN_RATE (a hard reversal brakes first), collisions slide along walls and kill that axis
  function integrate() {
    const p = state.player, w = p.want;
    let sp = hypot(p.vx || 0, p.vy || 0), hd = sp > 0.05 ? atan2(p.vy, p.vx) : null;
    const ts = w && !battle.planted(w.x, w.y) ? hypot(w.x, w.y) * battle.slowAt(p.x, p.y) : 0, th = ts > 0.05 ? atan2(w.y, w.x) : hd;   // (half speed in the mud or the water: hazards.js)
    let target = ts;
    if (th !== null) {
      if (hd === null || sp < 1) hd = th;                                   // from a standstill: set off facing the way you want
      else {
        let da = th - hd; da -= 2 * Math.PI * Math.round(da / (2 * Math.PI));
        const turn = TURN_RATE * TICK_DT; hd += Math.max(-turn, Math.min(turn, da));
        if (Math.abs(da) > 2.1) target = Math.min(target, sp * 0.4);        // a hard reversal: brake through it
      }
    }
    sp += Math.max(-BRAKE * TICK_DT, Math.min(ACCEL * TICK_DT, target - sp));
    if (sp < 0.05 || hd === null) { p.vx = p.vy = 0; return; }
    p.vx = cos(hd) * sp; p.vy = sin(hd) * sp;
    const ox = p.x, oy = p.y; tryMove(p, p.vx * TICK_DT, p.vy * TICK_DT);
    if (Math.abs(p.x - ox) < 1e-6) p.vx = 0; if (Math.abs(p.y - oy) < 1e-6) p.vy = 0;   // blocked on that axis
    const moved = hypot(p.x - ox, p.y - oy) / TICK_DT;
    if (moved > 0.6) { p.moving = true; p.fx = (p.x - ox) / (moved * TICK_DT); p.fy = (p.y - oy) / (moved * TICK_DT); face(p, p.fx, p.fy); }
    if (p.path && w) { p.pathStuck = moved < 0.2 ? (p.pathStuck || 0) + 1 : 0; if (p.pathStuck > 10) stopWalk(); }   // blocked (a unit in the way): give up rather than grind
  }

  function face(p, dx, dy) {
    if (Math.abs(dx) > Math.abs(dy)) { p.dir = 'side'; p.mirror = dx < 0; }
    else p.dir = dy < 0 ? 'up' : 'down';
  }

  // Floors, one at a time (GDD §3.1): the stairs down go one floor deeper, arriving at the foot of
  // that floor's stair up; the stair up climbs one floor, arriving in the corridor by that floor's
  // stairs down (the first floor's leads out to the surface instead). A site remembers each floor
  // you've been on for the visit — chests opened, growths cut, the fog lifted — so going up and
  // down can't refill them; leaving the site forgets them, as re-entering always has.
  /** @type {Map<number, { mods: any[], hp: any[], discovered: any[], visited: any[] }>} */
  let floors = new Map();
  /** @type {any} */ let shut = null;                          // the shut way in you're standing at (runtime: 'siteShut' once per arrival)
  const overlayOf = (w) => ({ mods: [...w.mods.entries()], hp: [...w.hp.entries()], discovered: [...w.discovered], visited: [...(w.visited || [])] });
  function applyOverlay(w, o) {
    w.mods.clear(); for (const e of o.mods ?? []) Array.isArray(e) ? w.mods.set(e[0], e[1]) : w.mods.set(e, { cleared: true });
    w.hp.clear(); for (const [k, n] of o.hp ?? []) w.hp.set(k, n);
    w.discovered.clear(); for (const id of o.discovered ?? []) w.discovered.add(id);
    w.visited = new Set(o.visited ?? []);
  }
  function changeFloor(d, arrive) {
    stopWalk(); state.player.resume = null;
    floors.set(state.depth, overlayOf(world));
    const up = d < state.depth;
    state.depth = d;
    world = buildWorld(d);
    if (floors.has(d)) applyOverlay(world, floors.get(d));
    const a = arrive(world), s = a && isWalkable(world, a.x, a.y) ? a : findSpawn(world);
    const p = state.player;
    p.x = p.px = s.x; p.y = p.py = s.y; p.moving = false; p.vx = p.vy = 0; p.frame = 0; p.frameAcc = 0;
    battle.reset();
    bus.emit('levelChanged', { depth: state.depth, theme: world.theme, ...(up ? { up: true } : {}) });
    deepMark();
    journeyOn();
  }
  // (T5, docs/ember-throne-plan.md §6) a site's last floor whose stair goes on down into another (sites.js `under`: the Ember
  // Pit into the Undervaults), and back up out of that one's first floor into the floor above it (`above`). The way down is
  // shut till the other is found (the Undervaults: the Vessel broken): 'siteShut' { site }
  const descend = () => { const u = underAt(curSite, state.depth); if (u) siteFloor(u, 0, (w) => w.stairArrive); else changeFloor(state.depth + 1, (w) => w.stairArrive); };
  const ascend = () => { const A = SITES[curSite] && SITES[curSite].above; if (A && state.depth === 0) siteFloor(A, SITES[A].floors - 1, (w) => w.stairsDownArrive); else changeFloor(state.depth - 1, (w) => w.stairsDownArrive); };
  /** (T5) is the way down from here shut (an `under` site not yet found)? emits 'siteShut' once a tap @returns {boolean} */
  const underShut = () => { const u = underAt(curSite, state.depth); if (!u || siteOpen(u, state.revealed)) return false; bus.emit('siteShut', { site: u }); return true; };
  /** (T5) onto another site's floor without the land between (the Ember Pit's stair, the Undervaults' first stair up): a new
   *  visit of that site, as travel() makes one @param {string} site @param {number} d @param {(w: any) => any} arrive */
  function siteFloor(site, d, arrive) {
    stopWalk(); state.player.resume = null;
    floors = new Map(); curSite = site; curRegion = SITES[site].region; state.sitesEntered.add(site); state.depth = d;
    stars.begin(d === 0 ? site : null);   // (a run starts at a site's door: back up into the Pit is no fresh run of the Throne)
    world = buildWorld(d);
    const a = arrive(world), s = a && isWalkable(world, a.x, a.y) ? a : findSpawn(world), p = state.player;
    p.x = p.px = s.x; p.y = p.py = s.y; p.moving = false; p.vx = p.vy = 0; p.frame = 0; p.frameAcc = 0;
    battle.reset();
    bus.emit('levelChanged', { depth: d, theme: world.theme, scene: curScene, site });
    deepMark();
    journeyOn();
  }
  /** (T5) the Undervaults' best depth (state.deep.best: floors, 1 its first), raised as the company stands on a deeper
   *  floor; never in a raid ('deepBest' { best }) */
  function deepMark() {
    if (curScene !== 'dungeon' || curSite !== 'undervaults' || raidOn) return;
    const n = state.depth + 1; if (n > (state.deep.best || 0)) { state.deep.best = n; bus.emit('deepBest', { best: n }); }
  }

  // Travel to another scene and arrive at a named spot (or its default spawn). Into a dungeon: which site; across
  // to another land's overland: which land (regions.js). A land has one town (GDD v1.132), so into a town is into its.
  function travel(to, arrive, site = 'barrows', region = null) {
    stopWalk(); state.player.resume = null;
    if (raidOn) leaveRaid('left');                                         // (out of a raid by any other road, a scroll: it ends; the company back)
    if (away) { battle.reset(); away = null; boutOn = null; }              // (out of the Bowl by any other road: a bout walked out on is lost)
    if (region && LANDS[region]) curRegion = landId(region);
    floors = new Map();                                    // a new visit: the site's floors are fresh
    if (to === 'dungeon') { curSite = SITES[site] ? site : 'barrows'; curRegion = SITES[curSite].region; state.sitesEntered.add(curSite); }
    curScene = to; state.depth = 0;
    stars.begin(to === 'dungeon' ? curSite : null);     // (stars.js: a fresh visit starts a run; anywhere else ends one)
    world = buildWorld(0);
    if (to === 'town' && LANDS[curRegion]) { const k = townOf(curRegion); if (!state.reached.has(k)) { state.reached.add(k); bus.emit('townReached', { town: k, name: COACH[k].name }); } }   // the coach stops here now
    if (to === 'city' && !state.reached.has(CITY_ID)) { state.reached.add(CITY_ID); bus.emit('townReached', { town: CITY_ID, name: COACH[CITY_ID].name }); }   // (v1.175: Solmere, the first time on foot)
    const a = (world.arrivals && (world.arrivals[arrive] || world.arrivals.default)) || world.stairArrive || null;
    const p = state.player;
    const s = a && isWalkable(world, a.x, a.y) ? a : findSpawn(world);
    p.x = p.px = s.x; p.y = p.py = s.y; p.moving = false; p.vx = p.vy = 0; p.frame = 0; p.frameAcc = 0;
    battle.reset();
    bus.emit('levelChanged', { depth: 0, theme: world.theme, scene: curScene });
    journeyOn();
  }

  // ── the Bowl (bowl.js): a pocket trip. The world you were in is kept as it stood (its floor, its mods, where you
  // stood) while the company is on the Sand, and given back as it was; a save made there is the world you came from.
  /** @type {any} */ let away = null;                          // in the Bowl: { world, scene, site, region, depth, floors, x, y }
  /** @type {any} */ let boutOn = null;                        // the bout as started: { mode, id, grade, rating, rd, alone }
  function boutIn(on) {
    const p = state.player;
    if (!away) {
      stopWalk(); p.resume = null; p.journey = null;
      away = { world, scene: curScene, site: curSite, region: curRegion, depth: state.depth, floors, x: p.x, y: p.y };
      curScene = 'dungeon'; curSite = 'bowl'; state.depth = 0; floors = new Map();
      world = buildWorld(0);
      const a = world.stairArrive || findSpawn(world); p.x = p.px = a.x; p.y = p.py = a.y; p.moving = false; p.vx = p.vy = 0;
      battle.reset();
      bus.emit('levelChanged', { depth: 0, theme: world.theme, scene: curScene, bowl: true });
    }
    boutOn = on;
    const H = state.party[0], rivals = makeCompany(on.id, H.level, on.grade);
    battle.startBout(world, world.level.descentRoom.id, on.alone ? rivals.slice(0, 1) : rivals, { id: on.id, salt: state.tick, alone: on.alone });
  }
  function leaveBowl() {
    if (!away || raidOn || battle.battle) return;              // (not mid-bout; a raid leaves by leaveRaid)
    giveBack();
  }
  /** the world the company left for the Bowl or the Tower, given back as it stood */
  function giveBack() {
    const p = state.player, a = away;
    world = a.world; curScene = a.scene; curSite = a.site; curRegion = a.region; state.depth = a.depth; floors = a.floors;
    p.x = p.px = a.x; p.y = p.py = a.y; p.moving = false; p.vx = p.vy = 0;
    away = null; boutOn = null;
    battle.reset();
    bus.emit('levelChanged', { depth: state.depth, theme: world.theme, scene: curScene });
  }
  // ── the Mere Tower (tower.js; the owner, 2026-11-15: "put the Mere Tower entrance just on the main menu - like party
  // up and arena. Move it off of the actual map"): from ☰ (`towerGo`), Wenna Pike's punt takes the company out to it from
  // wherever it is, a pocket trip as the Bowl's is: the world it left kept as it stood, and given back when it comes home
  // (Home with Wenna at a landing, or the stair down out of the hall; walked out mid-climb, the satchel's lost as ever).
  // A save made up there is the world it came from (snapAway); the climb is the state's, and carries on next time.
  function towerIn() {
    const p = state.player;
    stopWalk(); p.resume = null; p.journey = null;
    away = { world, scene: curScene, site: curSite, region: curRegion, depth: state.depth, floors, x: p.x, y: p.y };
    battle.reset();
    curScene = 'dungeon'; curSite = TOWER.site; curRegion = SITES[TOWER.site].region; state.depth = 0; floors = new Map(); state.sitesEntered.add(curSite);
    world = buildWorld(0);
    const a = world.stairArrive && isWalkable(world, world.stairArrive.x, world.stairArrive.y) ? world.stairArrive : findSpawn(world);
    p.x = p.px = a.x; p.y = p.py = a.y; p.moving = false; p.vx = p.vy = 0;
    battle.reset();
    bus.emit('levelChanged', { depth: 0, theme: world.theme, scene: curScene, tower: true });
  }
  /** home from the Tower: to where the company set out from (a trip from ☰), or Saltmere (a save from before v1.112) */
  const leaveTower = () => { if (away) { battle.reset(); giveBack(); } else travel('overland', curSite); };

  // ── the Kingstone (ring.js, GDD §19 v1.105–v1.106): the region boss, standing in the Fens' own map at the old stones in
  // a window (v1.106, the owner: "Can we spawn the region boss directly in the map?"; it was a pocket trip to a Ring of its
  // own). The sim keeps no clock, so the UI says when a window is on (ringOpen: its id, the seconds it has left); while it
  // is, and the hero hasn't stood in it, the stones hold the Kingstone and not their golems (battle.js idleCamps), and
  // walking into their reach starts its fight there (battle.js startRing on the camp's arena), as any spawn point's does.
  // The company fights at the Ring's level (level sync: each member's level, HP and MP held aside and given back at the
  // end, before the pay); the window is spent as it's entered (once a window a hero, as a raid is on setting out). Out of
  // the stones' arena mid-fight is walking out on it: no pay. The pay is at its end, by the hero's tier (ring.js payOf),
  // at the hero's own level.
  /** @type {{ id: string, until: number, told?: boolean } | null} */ let ringNow = null;   // the window the UI says is on (runtime: the page says it again after a load)
  /** @type {any} */ let ringOn = null;                        // { id, salt, levels: [member, level, hp, mp][], t0, ended }
  const ringLive = () => !!(ringNow && state.t < ringNow.until);
  /** do the old stones hold the Kingstone now? (battle.js: who stands there, and what walking in starts) @param {any} c */
  // (v1.126: and Furnace Nine at the Vault's mouth at half past, once the company has broken it: the window's id says
  // whose it is, ring.js ringForId)
  const ringBoss = () => (ringNow ? ringForId(ringNow.id) : RING);
  let crowd = createStandins(), heardTo = -1;   // (C4, docs/solmere-plan.md §8) Solmere's stand-ins: runtime only, a pure function of state.t
  function ringHeld(c) {
    const G = ringBoss(); if (!ringLive() || c.id !== G.camp || curScene !== 'overland' || curRegion !== G.region || paidFor(state, ringNow.id) || ringOn) return false;
    if (G.after && quests.status(G.after) !== QS.DONE) return false;   // (v1.157: the Grace comes in once Low Water is done)
    return !G.lamp || (state.lampsBroken || []).includes(G.lamp);   // (Furnace Nine burns again only once it's been broken: the Stoker's lamp)
  }
  /** walked into its reach: the fight, if the company may (else said once a window) @param {any} c @param {number} i */
  function ringReach(c, i) {
    const H = state.party[0], no = (reason) => { if (!ringNow.told) { ringNow.told = true; bus.emit('refused', { reason }); } };
    if (!state.created || H.down || H.fallen || state.away || raidOn || away) return;
    const G = ringBoss();
    if (H.level < G.minLevel) { no(`${G.name} doesn’t stir for a company under level ${G.minLevel}`); return; }
    ringIn(ringNow.id, Math.max(30, Math.min(G.window, ringNow.until - state.t)), c, i);
  }
  function ringIn(id, secs, c, i) {
    const D = windowDraw(baseSeed, id), r = ringOf(state), G = ringForId(id);
    ringOn = { id, G, salt: D.salt, levels: state.party.map((m) => [m, m.level, m.hp, m.mp]), t0: state.t, ended: false };
    r.paid = [...r.paid.filter((q) => q !== id), id].slice(-G.PAID_KEEP);
    for (const m of state.party) { m.syncFrom = m.level; m.level = G.level; if (!m.fallen) { const s = statsFor(m); m.hp = s.maxHp; m.mp = s.maxMp; m.down = false; } }   // (syncFrom: runtime, not saved; points are earned at it, attributes.js)
    const companies = D.ids.map((cid) => ({ id: cid, members: makeCompany(cid, G.level, 'seasoned') }));
    battle.startRing(world, CAMP_ROOM(i), { companies, secs, salt: D.salt, camp: c });
    bus.emit('ringStarted', { window: id, secs, coming: D.n });
    bus.emit('partyChanged', state.party);
  }
  // the levels and HP given back (once): at the end, before the pay, so XP lands on the hero's own level
  function ringSyncBack() {
    if (!ringOn || ringOn.ended) return;
    ringOn.ended = true;
    for (const [m, lv, hp, mp] of ringOn.levels) { m.level = lv; m.hp = hp; m.mp = mp; m.down = false; delete m.syncFrom; }
  }
  bus.on('ringEnd', (res) => {
    if (!ringOn) return;
    ringSyncBack();
    const H = state.party[0], q = res.parts.find((x) => x.id === H.id), r = ringOf(state), G = ringOn.G || RING;
    const co = new Map(); for (const x of res.parts) co.set(x.company, (co.get(x.company) || 0) + x.score);   // (each company's score, ring.js tierOf)
    const avg = co.size ? [...co.values()].reduce((a, b) => a + b, 0) / co.size : 0;
    const tier = res.how === 'left' || !q ? null : tierOf({ score: co.get(0) || 0, stood: q.stood }, avg, G);
    let pay = null;
    if (tier) {
      const P = payOf(tier, H.level, xpToNext(H.level), baseSeed, ringOn.salt ^ (H.id | 0), res.how === 'won', G);
      for (const m of state.party) if (!m.fallen) gainXp(m, Math.round(xpToNext(m.level) * G.pay[P.tier].xp), () => bus.emit('levelUp', { id: m.id, name: m.name, level: m.level }));
      state.counters.gold = (state.counters.gold || 0) + P.gold; state.counters.embers = (state.counters.embers || 0) + P.cinders;
      const owned = [...state.bag, ...(state.held || []), ...[...state.party, ...state.bench].flatMap((m) => Object.values(m.gear || {}))].some((it) => it && it.r === 'heirloom' && it.name === HEIRLOOMS[G.heirloom].name);
      const p = state.player, item = P.heirloom && !owned ? loot.grant(G.heirloom, { ilv: G.level, x: p.x, y: p.y, src: 'ring', cls: H.cls })
        : P.item ? loot.drop('raidCoffer', { ilv: G.level, x: p.x, y: p.y, own: H.cls, rarity: P.item }) : null;
      pay = { tier: P.tier, xp: P.xp, gold: P.gold, cinders: P.cinders, item: item ? { name: item.name, r: item.r, base: item.base, ilv: item.ilv } : null };
      bus.emit('countersChanged', { ...state.counters });
    }
    if (res.how === 'won') { r.won++; r.best = r.best ? Math.min(r.best, res.t) : res.t; }
    const ranked = [...res.parts].sort((a, b) => b.score - a.score).map((x) => ({ id: x.id, name: x.name, cls: x.cls, company: x.company, score: Math.round(x.score), dmg: Math.round(x.dmg), heal: Math.round(x.heal), stood: Math.round(x.stood), downs: x.downs }));
    bus.emit('ringResult', { window: ringOn.id, boss: G.id, name: G.name, how: res.how, why: res.why, secs: res.t, parties: res.parties, tier: pay ? pay.tier : null, pay, parts: ranked, you: H.id });
    ringOn = null;
    bus.emit('partyChanged', state.party);
  });
  bus.on('boutEnd', (res) => { if (!boutOn) return; const on = boutOn; boutOn = null; bus.emit('bowlResult', settleBout(state, on, res)); });

  // ── Raids (raid.js, GDD §18 v1.97): a pocket trip as the Bowl's is (the world you were in kept as it stood, given back
  // as it was), into one of the band dungeons with the hero and two stand-ins; the company waits where it was. The run is
  // runtime only: a save made on one is the world and the company it set out from (snapshot), so a reload ends it.
  const PARTY_CMDS = new Set(['hire', 'swap', 'dismiss', 'release', 'askAround', 'retrain', 'payWages', 'expeditionSend']);
  const RING_CMDS = new Set(['spendPoint', 'setAutoAttrs', 'respec', 'rankSkill', 'restyle', 'resurrect', 'rest', 'away']);   // (a build changed at the Ring's level: not there)   // (the company's own business: not on a raid)
  function raidOut(site, seats) {
    const p = state.player, H = state.party[0], r = raidOf(state);
    stopWalk(); p.resume = null; p.journey = null;
    r.used++; r.n++;
    const stand = standIns(baseSeed, r.n, H, seats);
    const top = raidFloors(site).top;   // (its first floor: a three-floor dungeon's second, RAID.floors)
    raidOn = { site, rules: RAID, party: state.party, hp: H.hp, mp: H.mp, stand, won: new Set(), gates: new Set(), t0: state.t, rooms: 0, done: false, n: r.n, top };
    away = { world, scene: curScene, site: curSite, region: curRegion, depth: state.depth, floors, x: p.x, y: p.y };
    battle.reset();
    state.party = [H, ...stand];
    curScene = 'dungeon'; curSite = site; curRegion = SITES[site].region; state.depth = top; floors = new Map();
    world = buildWorld(top);
    const a = world.stairArrive && isWalkable(world, world.stairArrive.x, world.stairArrive.y) ? world.stairArrive : findSpawn(world);
    p.x = p.px = a.x; p.y = p.py = a.y; p.moving = false; p.vx = p.vy = 0;
    battle.reset();
    bus.emit('raidStarted', { site, name: SITES[site].name, left: RAID.perDay - r.used, stand: stand.map((m) => ({ id: m.id, name: m.name, cls: m.cls, level: m.level })) });
    bus.emit('levelChanged', { depth: top, theme: world.theme, scene: curScene, raid: true });
    bus.emit('partyChanged', state.party);
  }
  /** back where the hero set out from, the company as it was; the hero's HP and MP as it set out (a run's wounds aren't
   *  carried: no penalty, the owner), never Downed. why: 'won' (after the coffer), 'wipe', 'left' (walked out, read a scroll) */
  function leaveRaid(why) {
    if (!raidOn) return;
    const R = raidOn, p = state.player, H = state.party[0], a = away;
    if (!R.done) bus.emit('raidEnd', { won: false, why, site: R.site, name: SITES[R.site].name, secs: Math.round(state.t - R.t0), rooms: R.rooms });
    raidOn = null; away = null;
    battle.reset();
    state.party = [H, ...R.party.slice(1)];
    H.hp = R.hp; H.mp = R.mp; H.down = false; H.fallen = false;
    world = a.world; curScene = a.scene; curSite = a.site; curRegion = a.region; state.depth = a.depth; floors = a.floors;
    p.x = p.px = a.x; p.y = p.py = a.y; p.moving = false; p.vx = p.vy = 0;
    battle.reset();
    bus.emit('raidLeft', { why });
    bus.emit('levelChanged', { depth: state.depth, theme: world.theme, scene: curScene });
    bus.emit('partyChanged', state.party);
  }
  // a room won (battle.js: its RAID.waves held): quiet for the run; the gates it wins open for the run
  bus.on('raidRoom', (e) => {
    if (!raidOn) return;
    raidOn.won.add(`${state.depth}:${e.room}`); raidOn.rooms++;
    const won = (world.gates || []).filter((g) => g.rooms.includes(e.room) && gateUp(world, g));
    for (const g of won) raidOn.gates.add(g.id);
    if (won.length) { world.gateShut = gateShutOf(world.gates, (id) => raidOn.gates.has(id)); world._openCache = null; }
    for (const g of won) bus.emit('gateOpened', { id: g.id, room: e.room, to: g.room, hall: g.hall, cells: g.cells, raid: true });
  });
  // a boss down on a raid: a raid's drop (Fine or better), and on the last floor the run won and the coffer opened
  function raidBoss(e) {
    if (!raidOn) return;
    dropHere('boss', { ilv: e.lvl, x: e.x, y: e.y });
    if (e.room != null) raidOn.won.add(`${state.depth}:${e.room}`);   // (his room won for the run: a side room's boss, Teague's, isn't there to fall twice)
    if (state.depth < SITES[raidOn.site].floors - 1 || raidOn.done) return;
    const R = raidOn, r = raidOf(state), H = state.party[0];
    const holds = (name) => [...state.bag, ...(state.held || []), ...[...R.party, ...state.bench].flatMap((m) => Object.values(m.gear || {}))].some((it) => it && it.r === 'heirloom' && it.name === name);
    const c = cofferOf(baseSeed, R.n, R.site, r.dry, holds);
    state.counters.gold = (state.counters.gold || 0) + c.gold; state.counters.embers = (state.counters.embers || 0) + c.cinders;
    const item = c.heirloom ? loot.grant(c.heirloom, { ilv: c.ilv, x: e.x, y: e.y, src: 'coffer', cls: H.cls }) : loot.drop('raidCoffer', { ilv: c.ilv, x: e.x, y: e.y, own: H.cls, rarity: c.rarity });
    r.dry = c.rarity === 'fine' ? r.dry + 1 : 0; r.won++;
    R.done = true;
    bus.emit('countersChanged', { ...state.counters });
    bus.emit('raidEnd', { won: true, site: R.site, name: SITES[R.site].name, secs: Math.round(state.t - R.t0), rooms: R.rooms,
      coffer: { gold: c.gold, cinders: c.cinders, item: item ? { name: item.name, r: item.r, base: item.base, ilv: item.ilv } : null } });
  }

  // A journey (a compass pick whose row carries `journey`) outlasts the scene change it walks
  // into: out of town, into the barrows, down a floor, it picks its next leg where it arrives and
  // walks on. 'quest' follows the tracked quest's row; 'delve' makes for the nearest dungeon, then
  // its next unexplored room (or the room at your level). It ends where a leg ends in the same
  // scene, in a fight (resumable, as any compass walk), on the stick, or on ✕. Runtime only; the
  // legs are picked from state, so a replay walks the same way.
  const JOURNEYS = new Set(['quest', 'delve']), MAX_LEGS = 8;
  function journeyOn() {
    const p = state.player, j = p.journey; if (!j) return;
    if (++j.legs > MAX_LEGS || state.party[0].down) { p.journey = null; return; }
    const rows = destinations(), pick = (...ids) => ids.map((k) => rows.find((r) => r.id === k && !r.off)).find(Boolean);
    const r = j.kind === 'quest' ? rows.find((x) => x.id === 'quest' && x.quest === j.quest && !x.off)   // (the tracked quest's row, or the next chapter's giver: quests.js nextChapter)
      : world.kind === 'dungeon' ? pick('next-room', 'farm-room') : world.kind === 'town' ? pick('road-out') : (j.site ? pick('site:' + j.site) : rows.find((r) => r.id.startsWith('site:')));
    const label = j.kind === 'quest' || !r || !(r.id === 'next-room' || r.id === 'farm-room') ? j.label : `${r.label} (LV ${r.level})`;
    if (!r || !walkTo(r.tx, r.ty, r.then || null, { near: r.near, label, corridors: true, room: r.room })) p.journey = null;
  }

  // your hero Downed in a fight: a tap or the compass walks the first companion standing there (battle.js steerLead)
  function leadWalk(tx, ty, near) {
    const L = battle.lead; if (!L || !Number.isFinite(tx) || !Number.isFinite(ty)) return;
    const path = findPath(L.x, L.y, Math.floor(tx), Math.floor(ty), standable, { near: Math.max(0, Math.min(3, Math.floor(near) || 0)) });
    if (path) battle.steerPath(path.slice(1).map(([x, y]) => [x + 0.5, y + 0.5]));
  }

  function applyCommand(cmd) {
    const p = state.player;
    if (!cmd || typeof cmd !== 'object') return;
    // a raid's stand-ins (raid.js) aren't the player's: nothing is given them, nothing is taken, nobody is benched on a raid
    if (raidOn && (raidOn.stand.some((m) => m.id === cmd.member || m.id === cmd.id) || PARTY_CMDS.has(cmd.type))) { bus.emit('refused', { reason: 'Not on a raid' }); return; }
    if (ringOn && (PARTY_CMDS.has(cmd.type) || RING_CMDS.has(cmd.type))) { bus.emit('refused', { reason: 'Not in the Ring' }); return; }   // (the levels are the Ring's while you're in it)
    if (loot.command(cmd)) return;                         // equip / unequip / salvage
    if (smith.command(cmd)) return;                        // upgrade / reforge / salvageCommons / buy / buyScroll / sell / buyBack
    if (cmd.type === 'useItem') {                          // a thing in the bag you read once (items.js `use`)
      const i = state.bag.findIndex((it) => it && it.uid === cmd.uid), it = state.bag[i];
      if (i < 0 || !isUsable(it)) return;
      if (BASES[it.base].use === 'homeward') {             // the Homeward Scroll: back to the square of the region's town (the
        // nearest: each region has one). Read mid-fight, it's walking out, as a step-out is (battle.reset).
        // (v1.175) In Solmere it works: home to the land's town you came in from (the city isn't "in town")
        if (world.kind === 'town' && !world.city) { bus.emit('refused', { reason: 'You are already in town' }); return; }
        // (your hero Downed, anyone standing reads it: the owner, 2026-11-26, "Scroll home also will not work in this
        // scenario". Read mid-fight it's walking out, as above: the Downed companions Fallen, the hero up)
        if (!state.party.some((m) => !m.down && !m.fallen)) return;
        state.bag.splice(i, 1);
        bus.emit('itemUsed', { uid: it.uid, base: it.base });
        travel('town', 'default');
        bus.emit('gearChanged', { member: null });
      }
      return;
    }
    if (expeditions.command(cmd)) return;                  // expeditionSend (an inn)
    if (coach.command(cmd)) return;                        // coach (a town's square: coach.js)
    if (heroes.command(cmd)) return;                       // hero, party, bench, temple and inn commands
    if (dev.command(cmd)) return;                          // devUnlockSkills / devLevel (the menu's Developer tools; state.dev)
    if (board.command(cmd)) return;                        // boardAccept / boardTurnIn (town)
    if (quests.command(cmd)) return;                       // track / questAbandon
    if (talk.command(cmd)) return;                         // talk / dialogueEffect / endTalk
    if (cmd.type === 'focus') { battle.focus(cmd.id); return; }
    // (a PROTOTYPE, docs/arpg-motion-proposal.md §7 phases 3 and 4) the Action-RPG rules on or off (arpg.js): the page sends
    // it as it loads, from the device's setting (the menu's Developer → Prototypes); never mid-fight
    if (cmd.type === 'arpg') {
      if (typeof cmd.on !== 'boolean') return;
      if (battle.battle) { bus.emit('refused', { reason: 'Not in a fight' }); return; }
      if (!!state.arpg !== cmd.on) { state.arpg = cmd.on; bus.emit('arpgRules', { on: cmd.on }); }
      return;
    }
    if (cmd.type === 'move') {
      if (state.party[0].down) { const len = hypot(cmd.x, cmd.y); if (len >= 0.12 && Number.isFinite(len)) battle.steerMove(cmd.x / Math.max(1, len), cmd.y / Math.max(1, len)); return; }   // your hero Downed: the stick moves the first standing (battle.js steerLead)
      const len = hypot(cmd.x, cmd.y);
      if (len < 0.12) return;
      if (p.path || p.resume) { stopWalk(); p.resume = null; }  // the stick takes over from a tap / compass walk
      p.journey = null;
      const nx = cmd.x / Math.max(1, len), ny = cmd.y / Math.max(1, len);
      p.want = { x: nx * PLAYER_SPEED, y: ny * PLAYER_SPEED }; p.steer = 0;
      return;
    }
    if (cmd.type === 'goto') {                             // compass: auto-walk to a picked destination
      if (state.party[0].down) { leadWalk(cmd.tx, cmd.ty, cmd.near); return; }   // (your hero Downed: the one you steer walks it: Step out)
      p.resume = null; p.journey = null;
      if (walkTo(cmd.tx, cmd.ty, cmd.then || null, { near: cmd.near, label: cmd.label, corridors: true, room: cmd.room }) && JOURNEYS.has(cmd.journey) && p.path)
        p.journey = { kind: cmd.journey, quest: cmd.journey === 'quest' ? ((destinations().find((r) => r.id === 'quest') || {}).quest || state.tracked) : state.tracked, label: String(cmd.label || ''), legs: 0, site: SITES[cmd.site] ? cmd.site : null };   // site: a picked site's row keeps to that site
      return;
    }
    if (cmd.type === 'resume') {                           // continue a compass walk a fight interrupted
      const r = p.resume; p.resume = null;
      if (r && !state.party[0].down) walkTo(r.tx, r.ty, r.then, { near: r.near, label: r.label, corridors: true, room: r.room });
      return;
    }
    if (cmd.type === 'cancelWalk') { stopWalk(); p.resume = null; p.journey = null; return; }
    if (cmd.type === 'tap') {                              // tap on the ground: use what's there if in reach, else walk to it
      if (state.party[0].down) { leadWalk(cmd.tx, cmd.ty, 0); return; }          // (your hero Downed: the one you steer walks there)
      const dx = cmd.tx + 0.5 - p.x, dy = cmd.ty + 0.5 - p.y, inReach = Math.max(Math.abs(dx), Math.abs(dy)) <= REACH;
      const thing = propAt(world, cmd.tx, cmd.ty) || resourceAt(world, cmd.tx, cmd.ty);
      p.journey = null;                                    // a tap on the way is a new plan
      if (thing === 'stairwell' && !inReach && world.stairsAt) { applyCommand({ ...cmd, tx: world.stairsAt.x, ty: world.stairsAt.y }); return; }   // the middle of the hole: walk to its top step
      if (thing && inReach) { stopWalk(); applyCommand({ type: 'harvest', tx: cmd.tx, ty: cmd.ty }); return; }
      walkTo(cmd.tx, cmd.ty, thing ? { type: 'harvest', tx: cmd.tx, ty: cmd.ty } : null);
      return;
    }
    if (cmd.type === 'away') {                              // the time away (see AWAY_MAX): once at a time, a whole number of seconds
      const secs = Math.floor(Number(cmd.secs));
      if (!state.created || state.away || !(secs >= AWAY_MIN)) return;
      const n = Math.min(secs, AWAY_MAX); state.away = { left: n * TICK_HZ, secs: n };
      bus.emit('awayStarted', { secs: n, asked: secs }); return;
    }
    if (cmd.type === 'awayStop') { if (state.away) { const done = state.away.secs - state.away.left / TICK_HZ; state.away = null; bus.emit('awayEnded', { secs: Math.round(done), stopped: true }); } return; }
    // the Mere Tower (tower.js): at a landing, climb on, or go home with Wenna and keep everything (the punt: out at the jetty)
    // the Bowl (bowl.js, GDD §17 v1.85, v1.88): a bout with one of the day's picks on a ladder (Team: the company;
    // Individual: the hero alone), five new faces for gold, and back to where you were. From the menu, from level 6,
    // never mid-fight. A bout enters you in that ladder's tourney for the day (bowl.js tourneyOf).
    if (cmd.type === 'bowlOpen') { bowlOf(state); return; }                   // the board looked at: the day rolled over, its fives drawn
    if (cmd.type === 'bowlRefresh') {                                          // five new faces, for 100, 250, 500 gold
      if (!state.created || state.party[0].level < BOWL.minLevel || (cmd.mode !== 'team' && cmd.mode !== 'solo')) return;
      const paid = refreshPicks(state, cmd.mode);
      if (paid === 'none') bus.emit('refused', { reason: `No more new faces today (${BOWL.refreshes} a day)` });
      else if (paid === 'gold') bus.emit('refused', { reason: 'Not enough gold for new faces' });
      else bus.emit('countersChanged', { ...state.counters });
      return;
    }
    if (cmd.type === 'bowlBout') {
      const H = state.party[0], no = (reason) => bus.emit('refused', { reason });
      if (!state.created || H.level < BOWL.minLevel) { no(`The Bowl takes companies from level ${BOWL.minLevel}`); return; }
      if (raidOn) { no('Not on a raid'); return; }
      if (battle.battle) { no('Not in the middle of a fight'); return; }
      if (H.down || H.fallen) return;
      const b = bowlOf(state), mode = modeOf(cmd.mode === undefined && cmd.alone ? 'solo' : cmd.mode), L = b[mode];   // (`alone`: v1.85's word for the hero alone)
      if (!L.picks.includes(cmd.id)) { no(mode === 'solo' ? 'That hero isn’t on the board' : 'That company isn’t on the board'); return; }
      if (b.paid >= BOWL.fights) { no(`That’s your ${BOWL.fights} bouts for today. The Bowl opens again tomorrow`); return; }
      const c = companyOn(cmd.id, b.day, mode);
      b.paid++; L.picks = L.picks.filter((id) => id !== cmd.id);           // (one try a player a day on a ladder; a bout walked out on is lost)
      boutIn({ mode, id: c.id, grade: c.grade, rating: c.rating, rd: c.rd, alone: mode === 'solo' });
      return;
    }
    if (cmd.type === 'bowlLeave') { leaveBowl(); return; }
    // the Kingstone's window (ring.js, GDD §19 v1.106): the UI's clock says one is on, its id and the seconds it has left
    // (anywhere; the sim only remembers it, and the old stones hold the Kingstone while it lasts: ringHeld)
    if (cmd.type === 'ringOpen') {
      if (!isWindowId(cmd.window)) return;
      const left = Math.floor(Number(cmd.left)); if (!(left > 0 && left <= ringForId(cmd.window).window)) return;
      if (!ringNow || ringNow.id !== cmd.window) ringNow = { id: cmd.window, until: state.t + left };
      return;
    }
    // Raids (raid.js, GDD §18 v1.97): set out on one of the band dungeons with two stand-ins, what each open seat wants
    // ('any' or a class); anywhere out of a fight, three a day; spent on setting out (the owner). raidLeave: back from one
    if (cmd.type === 'raidOut') {
      const H = state.party[0], no = (reason) => bus.emit('refused', { reason });
      if (!state.created || H.down || H.fallen || state.away) return;
      if (raidOn || away) { no('Not from here'); return; }
      if (battle.battle) { no('Not in the middle of a fight'); return; }
      const row = raidSites(state, landOpen).find((q) => q.id === cmd.site);
      if (!row) return;
      if (!row.ok) { no(row.why === 'level' ? `${row.name} wants a hero of level ${row.base}` : row.why === 'land' ? 'That land isn’t open to you yet' : row.why === 'boss' ? `Beat ${row.bossName.replace(/^The /, 'the ')} in ${row.name} first` : 'You haven’t found the way in yet'); return; }   // (boss: v1.149)
      if (raidOf(state).used >= RAID.perDay) { no(`That’s your ${RAID.perDay} raids for today`); return; }
      const seats = Array.isArray(cmd.seats) ? cmd.seats.slice(0, 2).map(String) : [];
      // (C4) a stand-in invited by name: only in Solmere, from near enough, one seat each (standins.js invite)
      for (const st of seats) if (st.startsWith('standin:')) { const why = world.city ? crowd.invite(state.t, st.slice(8), state.player) : 'Invite stand-ins in Solmere'; if (why) { no(why); return; } }
      if (seats[0] && seats[0].startsWith('standin:') && seats[0] === seats[1]) { no('One seat each'); return; }
      raidOut(row.id, [seats[0] || 'any', seats[1] || 'any']);
      return;
    }
    if (cmd.type === 'raidLeave') { if (raidOn && (raidOn.done || !battle.battle || battle.battle.quiet)) leaveRaid(raidOn.done ? 'won' : 'left'); return; }   // (never mid-fight, unless it's won)
    if (cmd.type === 'towerClimb') { if (inTower(world)) battle.towerClimb(); return; }
    // (T4, docs/ember-throne-plan.md §5) the ending's last card: the company home to Frosthold from the broken Vessel's Pit.
    // Only with the finale set, standing in the Ember Throne's last floor, its hall quiet (the Vessel broken), not on a raid
    if (cmd.type === 'finaleHome') {
      const S = SITES[curSite];
      if (!state.flags.finale || curScene !== 'dungeon' || curSite !== 'ember_throne' || !S || state.depth !== S.floors - 1 || raidOn || away) return;
      if (battle.battle && !battle.battle.quiet) return;
      travel('town', 'temple', undefined, 'heights'); return;
    }
    // (v1.175, docs/solmere-plan.md §4) a place in Solmere visited: the city, a place with a door, the hero within reach
    // of it (city.js). Changes nothing; the UI opens its sheet on 'visited' (the hub bar's and the compass's walks end in it)
    if (cmd.type === 'visit') {
      const P = world.city && typeof cmd.place === 'string' ? placeById(cmd.place) : null;
      if (!P || !P.door) return;
      if (!nearDoor(P, p)) { bus.emit('refused', { reason: farLine(P.service || P.kind) || `${P.name} is further on` }); return; }
      bus.emit('visited', { place: P.id, kind: P.kind, service: P.service || null }); return;
    }
    if (cmd.type === 'towerLeave') { if (inTower(world) && towerOf(state).atLanding && battle.battle && battle.battle.tower) leaveTower(); return; }
    if (cmd.type === 'towerGo') {                          // ☰ → The Mere Tower: Wenna rows the company out from wherever it is
      const H = state.party[0], no = (reason) => bus.emit('refused', { reason });
      if (!state.created || H.down || H.fallen || state.away || inTower(world)) return;
      if (raidOn || away) { no('Not from here'); return; }
      if (battle.battle && !battle.battle.quiet) { no('Not in the middle of a fight'); return; }
      if (!landOpen(SITES[TOWER.site].region)) { no('That land isn’t open to you yet'); return; }
      if (H.level < (SITES[TOWER.site].minLevel || 0)) { bus.emit('siteLevel', { site: TOWER.site, need: SITES[TOWER.site].minLevel }); return; }
      towerIn();
      return;
    }
    if (cmd.type === 'useShrine') {                        // the shrine popup's Use (ui/shrine.js): unspent, in reach, and needed
      const dx = cmd.tx + 0.5 - p.x, dy = cmd.ty + 0.5 - p.y;
      if (propAt(world, cmd.tx, cmd.ty) !== 'shrine') return;
      if (Math.max(Math.abs(dx), Math.abs(dy)) > REACH) { bus.emit('outOfReach', { tx: cmd.tx, ty: cmd.ty }); return; }
      const kind = shrineKind(world, cmd.tx, cmd.ty);
      if (!shrineNeeded(kind)) { bus.emit('shrine', { tx: cmd.tx, ty: cmd.ty, kind, did: 'none' }); return; }   // kept for later
      face(p, dx, dy);
      world.mods.set(cmd.tx + ',' + cmd.ty, { opened: true });
      shrine(cmd.tx, cmd.ty, kind);
      bus.emit('looted', { tx: cmd.tx, ty: cmd.ty, kind: 'shrine' });
      bus.emit('countersChanged', { ...state.counters });
      return;
    }
    if (cmd.type === 'harvest') {                          // tap-to-interact
      const dx = cmd.tx + 0.5 - p.x, dy = cmd.ty + 0.5 - p.y;
      const inReach = Math.max(Math.abs(dx), Math.abs(dy)) <= REACH;
      const prop = propAt(world, cmd.tx, cmd.ty);
      if (prop) {
        if (!inReach) { bus.emit('outOfReach', { tx: cmd.tx, ty: cmd.ty }); return; }
        face(p, dx, dy);
        if (prop === 'stairs' && world.kind === 'overland') { travel('dungeon', undefined, 'barrows'); return; }   // into the Old Barrows
        if (prop === 'exit' && raidOn) { leaveRaid(raidOn.done ? 'won' : 'left'); return; }            // a raid's way out: back to where you set out from
        if (prop === 'exit' && away && inTower(world)) { leaveTower(); return; }                        // the Tower's stair down: home with Wenna
        if (prop === 'exit' && away) { leaveBowl(); return; }                                         // the Dust Gate's stair: back to where you were
        if (prop === 'exit') { travel('overland', curSite); return; }                                  // back up to the surface
        if (prop === 'stairs' || prop === 'stairwell') { if (underShut()) return; bus.emit('descend', { depth: state.depth + 1 }); descend(); return; }   // any tile of the stairwell (T5: the Ember Pit's, shut till the Vessel's broken)
        if (prop === 'shrine') {                           // a touch reads it and offers its blessing; using it is its own command (useShrine)
          bus.emit('shrineTouched', { tx: cmd.tx, ty: cmd.ty });   // what's written on it is read either way (lore.js)
          bus.emit('shrineOffer', { tx: cmd.tx, ty: cmd.ty, ...shrineWould(shrineKind(world, cmd.tx, cmd.ty)) });
          return;
        }
        if (prop === 'cage') {                              // a harvester's lantern-cage (lamps.js): a touch breaks it, and its soul goes free
          world.mods.set(cmd.tx + ',' + cmd.ty, { opened: true });
          if (modeNow().count) credit(state, bus, { lamps: 1, souls: 1 });   // (counted first: what it says reads the count; a raid's never: the story's)
          bus.emit('cageBroken', { tx: cmd.tx, ty: cmd.ty, x: cmd.tx + 0.5, y: cmd.ty + 0.5 });
          return;
        }
        if (CONSUMABLE_PROP.has(prop)) {
          world.mods.set(cmd.tx + ',' + cmd.ty, { opened: true });
          if (prop === 'chest') { state.counters.wood += 4 + state.depth; state.counters.stone += 3 + state.depth; }
          else { state.counters.wood += 2; state.counters.stone += 2; }
          bus.emit('looted', { tx: cmd.tx, ty: cmd.ty, kind: prop });
          if (prop === 'chest') {                          // gold, always, and maybe gear: item level = its room's level (the hero's outdoors)
            const c = world.level && world.level.cells.get(cmd.tx + ',' + cmd.ty), rl = c && world.roomLevels && world.roomLevels.get(c.room);
            const ilv = rl || Math.max(1, world.kind === 'dungeon' ? state.depth + 1 : state.party[0].level);
            const gold = Math.round((CHEST_GOLD[0] + CHEST_GOLD[1] * ilv) * (0.8 + 0.4 * hash2(cmd.tx, cmd.ty, world.seed + 77)) * GOLD_DROP);
            state.counters.gold = (state.counters.gold || 0) + gold;
            const item = dropHere('chest', { ilv, x: cmd.tx + 0.5, y: cmd.ty + 0.5 });
            bus.emit('chestOpened', { tx: cmd.tx, ty: cmd.ty, x: cmd.tx + 0.5, y: cmd.ty + 0.5, gold, item: item ? { name: item.name, r: item.r } : null });   // what it held (or that it held no gear): ui/hud.js
          }
          bus.emit('countersChanged', { ...state.counters });
        }
        return;                                            // decor props: nothing to interact
      }
      if (!inReach) { bus.emit('outOfReach', { tx: cmd.tx, ty: cmd.ty }); return; }
      const hit = hitResource(world, cmd.tx, cmd.ty);
      if (!hit) return;
      face(p, dx, dy);
      bus.emit('hit', { tx: cmd.tx, ty: cmd.ty, kind: hit.kind, destroyed: hit.destroyed });
      if (hit.destroyed) {
        if (hit.kind === 'tree') state.counters.wood += 3;
        if (hit.kind === 'rock') state.counters.stone += 2;
        bus.emit('harvested', { tx: cmd.tx, ty: cmd.ty, kind: hit.kind });
        bus.emit('countersChanged', { ...state.counters });
      }
    }
  }

  // A site shrine (one use each, GDD §3.6), of three kinds (v1.30, shrines.js: its tile's, by the floor's seed). A
  // green one (mend) gives the whole party +100 % HP regen for 2 minutes and raises the first Fallen member at 50 % HP
  // (v1.84: it had filled HP and MP at once); a red one (might) and a blue one (ward) give the whole party +25 % ATK /
  // DEF for 2 minutes. A touch (harvest) only offers
  // it: 'shrineOffer' { tx, ty, kind, will: 'raise' | 'mend' | 'might' | 'ward' | 'none', name?, secs?, k? } and the
  // popup (ui/shrine.js) shows the blessing with Use or Close. `useShrine { tx, ty }` uses it, and only when it would
  // do something: any one with nobody standing (and, a green one, nobody Fallen) stays lit for later. Events: 'shrine' { tx, ty, kind, did: 'raised' | 'mended' | 'might' | 'ward' | 'none', name?, secs?, k? }.
  const standing = () => state.party.some((m) => !m.down && !m.fallen);
  const shrineNeeded = (kind) => (kind === 'mend' ? state.party.some((m) => m.fallen) || standing() : standing());
  const shrineWould = (kind) => {
    const S = SHRINES[kind];
    if (kind !== 'mend') return { kind, will: standing() ? kind : 'none', secs: S.secs, k: S.k };
    const f = state.party.find((m) => m.fallen); return f ? { kind, will: 'raise', name: f.name, secs: S.secs, k: S.k } : { kind, will: shrineNeeded(kind) ? 'mend' : 'none', secs: S.secs, k: S.k };
  };
  function shrine(tx, ty, kind) {
    const S = SHRINES[kind], f = kind === 'mend' ? state.party.find((m) => m.fallen) : null;
    if (f) { heroes.raise(f, 0.5); bus.emit('resurrected', { id: f.id, name: f.name, how: 'shrine', cost: 0 }); }
    boonsOf(state)[S.stat] = state.t + S.secs;
    bus.emit('shrine', { tx, ty, kind, did: f ? 'raised' : kind === 'mend' ? 'mended' : kind, ...(f ? { name: f.name } : {}), secs: S.secs, k: S.k });
    bus.emit('boonsChanged', { ...state.boons });
    bus.emit('partyChanged', state.party);
  }

  // Reveal rooms the hero has entered or drawn near (minimap fog of war).
  function updateDiscovery() {
    const p = state.player;
    if (!world.visited) world.visited = new Set();
    const hc = world.level.cells.get(Math.floor(p.x) + ',' + Math.floor(p.y));
    if (hc && hc.kind === 'floor' && hc.room >= 0 && !hc.corridor) world.visited.add(hc.room);   // stood inside it (compass: "unexplored")
    if (battle.battle) world.visited.add(battle.battle.room);   // or fought it: a walk stops at the doorway when the fight starts, and the
                                                                // compass would send you back to that doorway as "unexplored" forever
    for (const r of world.level.rooms) {
      if (world.discovered.has(r.id)) continue;
      const dx = Math.max(Math.abs(p.x - r.cx) - r.rw, 0), dy = Math.max(Math.abs(p.y - r.cy) - r.rh, 0);
      if (dx * dx + dy * dy <= 36) world.discovered.add(r.id);       // within ~6 tiles of the room
    }
  }

  function tick() {
    const p = state.player;
    p.px = p.x; p.py = p.y;
    p.moving = false; p.want = null;
    const cmds = commands.drain();
    if (cmds.length) bus.emit('commands', { tick: state.tick, cmds });   // the session recorder (replay.js) logs these
    for (const cmd of cmds) applyCommand(cmd);
    if (state.held && state.held.length) loot.release();   // (a held heirloom into the bag once it has room: loot.js)
    followPath();
    if (p.want || p.path) p.steer = 0;
    if (!state.party[0].down) integrate(); else p.vx = p.vy = 0;
    battle.step(TICK_DT);
    // a compass walk that runs into a fight stops there; unless the fight IS the destination
    // room, the chip can resume it (the resumed walk won't stop for that room again)
    if (p.path && p.dest && battle.battle && battle.battle.room !== p.dest.fromRoom) {
      const d = p.dest; stopWalk();
      if (d.room !== battle.battle.room) p.resume = d;
    }                                   // may walk the hero (autobattle while you're not steering)
    if (p.moving) {
      p.frameAcc += TICK_DT;
      if (p.frameAcc >= 1 / 8) { p.frameAcc -= 1 / 8; p.frame = (p.frame + 1) % 4; }
    } else { p.frame = 0; p.frameAcc = 0; }
    updateDiscovery();
    heroes.tick();
    expeditions.tick();                                    // the bench back from the road
    board.tick();                                          // a new day's board goes up in town
    smith.tick();                                          // and the shop's stock
    talk.tick();
    road.tick();
    stepFolk(world, state.t, isWalkable, talk.talking, TICK_DT, state.player);   // townsfolk keep their routine
    // (C4, docs/solmere-plan.md §8) the city's stand-ins: world.standins (outdoor.js buildCity: []) rebuilt from state.t
    // alone by sim/standins.js, runtime only, never in the snapshot, nothing in it reading the hero; their lines as events
    if (world.city) {
      world.standins = crowd.at(state.t, TICK_DT);
      for (const s of crowd.says(heardTo < 0 || heardTo > state.t ? state.t - TICK_DT : heardTo, state.t, { ring: ringLive() ? ringBoss().id : null })) bus.emit('standinSays', s);
      heardTo = state.t;
    } else heardTo = -1;
    // an exit zone takes you through unless you're walking a path to somewhere else (a corner cut
    // on the way past); the stick, or a walk that ends in it, goes through
    if (world.kind !== 'dungeon') {
      const ex = oExitAt(world, p.x, p.y);
      if (ex && ex.to === 'dungeon' && !siteOpen(ex.site, state.revealed)) { if (shut !== ex) { shut = ex; bus.emit('siteShut', { site: ex.site }); } }   // not found yet: its way in stays shut
      else if (ex && ex.to === 'dungeon' && (state.secrets[ex.site] || 0) > state.t) { if (shut !== ex) { shut = ex; bus.emit('siteSealed', { site: ex.site, mins: Math.ceil((state.secrets[ex.site] - state.t) / 60) }); } }   // a secret site resting after it was cleared
      else if (ex && ex.to === 'dungeon' && SITES[ex.site].minLevel && state.party[0].level < SITES[ex.site].minLevel) { if (shut !== ex) { shut = ex; bus.emit('siteLevel', { site: ex.site, need: SITES[ex.site].minLevel }); } }   // not yet: the Mere Tower takes a company from 12
      else if (ex && ex.region && !landOpen(ex.region)) { if (shut !== ex) { shut = ex; bus.emit('landShut', { region: ex.region, line: ex.shut || '' }); } }   // a land not yet opened (regions.js)
      else if (ex && ex.closed) { if (shut !== ex) { shut = ex; bus.emit('landShut', { region: '', line: ex.shut || '' }); } }   // a road out to a land not built yet (the Reach's, the Heights': outdoor.js)
      else if (ex && !(p.path && p.goalZone !== ex)) travel(ex.to, ex.arrive, ex.site, ex.region);
      if (!ex) shut = null;
    }
    else if (world.exitAt && hypot(p.x - world.exitAt.x, p.y - world.exitAt.y) < 1.6) { if (away && !raidOn && inTower(world)) leaveTower(); else if (away && !raidOn) leaveBowl(); else if (state.depth > (raidOn ? raidOn.top : 0) || (!raidOn && SITES[curSite] && SITES[curSite].above)) ascend(); else if (raidOn) leaveRaid(raidOn.done ? 'won' : 'left'); else travel('overland', curSite); }   // (the Bowl's gate: back where you were, never the land)   // walk up the stair: a floor up, or out
    if (p.journey && !p.path && !p.resume) p.journey = null;   // arrived (a leg that changed scenes has already walked on), or stopped
    state.t += TICK_DT; state.tick += 1;
    if (state.away && --state.away.left <= 0) { const secs = state.away.secs; state.away = null; bus.emit('awayEnded', { secs, stopped: false }); }
  }

  // a party member's durable fields; runtime ones (position, velocity, cooldowns, melee-station
  // links to enemies — which made the snapshot circular mid-battle, so autosave silently failed)
  // are rebuilt on load by battle.ensureRuntime
  // (M3: attributes, auto, origin, skill ranks, auto-cast off-list, priority, stance, Fallen,
  // Weakened-until and respec count; v14: a sellsword's rank, perks, hidden perk, loyalty bond,
  // wages owed and retrains, companions.js)
  // a chest's gold: (a + b × its room level) × 0.8–1.2 by where it stands (GDD §8, 2026-10-01), × GOLD_DROP (0.7, 2026-10-03; 0.35, v1.104)
  const CHEST_GOLD = [10, 5];
  const MEMBER_KEYS = ['id', 'name', 'cls', 'level', 'xp', 'trait', 'hp', 'mp', 'gear', 'actor', 'main', 'down',
    'attrs', 'autoAttrs', 'origin', 'skills', 'off', 'prio', 'stance', 'fallen', 'weakUntil', 'respecs',
    'rank', 'perks', 'hidden', 'bond', 'owed', 'retrains', 'exp', 'loadout', 'born', 'appearance', 'hideHelm'];   // (exp: out on an expedition, v22; loadout: the abilities taken into a fight, v36; born: the hero's roll, v38)
  const persistMember = (m) => { const o = {}; for (const k of MEMBER_KEYS) if (m[k] !== undefined) o[k] = m[k]; return o; };
  // a save made in the Bowl is the world you came from, and the company as it came in (a bout's HP isn't carried)
  function snapshot() {
    if (raidOn) {                                       // (on a raid: the world and the company it set out from, the hero as it set out)
      const R = raidOn, p = state.player, here = { world, scene: curScene, site: curSite, region: curRegion, depth: state.depth, floors, x: p.x, y: p.y }, a = away, H = state.party[0], now = [H.hp, H.mp, H.down], party = state.party;
      world = a.world; curScene = a.scene; curSite = a.site; curRegion = a.region; state.depth = a.depth; floors = a.floors; p.x = a.x; p.y = a.y;
      state.party = [H, ...R.party.slice(1)]; H.hp = R.hp; H.mp = R.mp; H.down = false;
      try { return snap(); } finally { world = here.world; curScene = here.scene; curSite = here.site; curRegion = here.region; state.depth = here.depth; floors = here.floors; p.x = here.x; p.y = here.y; state.party = party; [H.hp, H.mp, H.down] = now; }
    }
    const lv = ringOn && !ringOn.ended ? ringOn.levels.map(([m, l, hp, mp]) => ({ m, l, hp, mp, now: [m.level, m.hp, m.mp, m.down] })) : [];   // (fighting the Kingstone: the levels and HP as it came in)
    for (const k of lv) { k.m.level = k.l; k.m.hp = k.hp; k.m.mp = k.mp; k.m.down = false; }
    try { return away ? snapAway() : snap(); } finally { for (const k of lv) [k.m.level, k.m.hp, k.m.mp, k.m.down] = k.now; }
  }
  function snapAway() {
    const p = state.player, here = { world, scene: curScene, site: curSite, region: curRegion, depth: state.depth, floors, x: p.x, y: p.y };
    const kept = battle.battle && battle.battle.bout ? battle.battle.bout.kept.map(({ m, hp, mp }) => ({ m, hp, mp, now: [m.hp, m.mp, m.down] })) : [];
    const put = (o) => { world = o.world; curScene = o.scene; curSite = o.site; curRegion = o.region; state.depth = o.depth; floors = o.floors; p.x = o.x; p.y = o.y; };
    put(away); for (const k of kept) { k.m.hp = k.hp; k.m.mp = k.mp; k.m.down = false; }
    try { return snap(); } finally { put(here); for (const k of kept) [k.m.hp, k.m.mp, k.m.down] = k.now; }
  }
  function snap() {
    const p = state.player;
    return {
      seed: baseSeed, scene: curScene, site: curSite, region: curRegion, depth: state.depth, t: state.t, tick: state.tick, dayS: DAY_S,
      player: { x: p.x, y: p.y, dir: p.dir, mirror: p.mirror },
      counters: { ...state.counters },
      party: state.party.map(persistMember),
      bench: state.bench.map(persistMember),
      created: state.created, temple: { ...state.temple },
      ...(state.dev ? { dev: true } : {}),   // (v34) a dev game: the menu's Developer tools were used (dev.js); absent otherwise, so no other save changes
      ...(state.arpg ? { arpg: true } : {}),   // (v62) the Action-RPG rules on (arpg.js, a PROTOTYPE); absent: off, so no other save changes
      tavern: { ...state.tavern }, wageDay: state.wageDay, innDay: state.innDay,   // asked around (and when), the last dawn paid, the last inn night
      bag: state.bag.map((it) => ({ ...it })),
      ...(state.held && state.held.length ? { held: state.held.map((it) => ({ ...it })) } : {}),   // (v53: absent when none, so no other save changes)
      mods: [...world.mods.entries()],   // [ "x,y", {cleared}|{opened} ]
      hp: [...world.hp.entries()],
      discovered: [...world.discovered],
      visited: [...(world.visited || [])],
      sitesEntered: [...state.sitesEntered],
      revealed: [...state.revealed],
      secrets: { ...state.secrets },     // (v31)
      stars: JSON.parse(JSON.stringify(state.stars || {})), starRun: state.starRun ? { ...state.starRun } : null,   // (v57) stars.js
      camps: Object.fromEntries(Object.entries(state.camps || {}).map(([k, v]) => [k, { at: v.at, n: v.n }])),   // (v37) camps.js
      gates: [...gatesOpen],             // (v41) the floors' gates opened (v1.118: `site:depth` the hall's, `site:depth:room` another's)
      flags: { ...state.flags },
      bosses: { ...state.bosses },
      bossBack: { ...state.bossBack },
      count: { ...state.count }, lampsBroken: [...state.lampsBroken],   // (v19)
      boons: { ...boonsOf(state) },     // (v20)
      tower: JSON.parse(JSON.stringify(towerOf(state))),   // (v21)
      bowl: JSON.parse(JSON.stringify(state.bowl || freshBowl())),   // (v45) bowl.js
      raid: { ...raidOf(state) },        // (v48) raid.js
      ring: { ...ringOf(state), paid: [...ringOf(state).paid] },   // (v51) ring.js
      deep: { best: state.deep.best || 0 },   // (v59) the Undervaults' best depth (T5)
      trials: Object.keys(state.trials),
      reached: [...state.reached],       // (v28)
      floors: [...floors.entries()],     // the other floors of this visit: [depth, { mods, hp, discovered, visited }]
      ...quests.snapshot(),              // quests: { [id]: [state, step, ...counters] }, tracked
      ...board.snapshot(),               // board: { day, lv } (today's jobs are rebuilt from them)
      ...lore.snapshot(),                // fragments: [ids] in the order found
      ...smith.snapshot(),               // shop: { day, lv, bought }, buyback: [items sold, newest first]
    };
  }

  // a companion as v14 keeps it (companions.js): v13 and older, a tavern hire is a Wick whose old
  // trait is now the perk it always claimed to be (grandfathered: no fee, the wage from the next dawn);
  // a found one has its own perks. Anything unknown is dropped, never half-read.
  function sellsword(m) {
    if (FOUND_PERKS[m.id]) { m.rank = 'found'; m.perks = [...FOUND_PERKS[m.id]]; }
    else if (!Object.prototype.hasOwnProperty.call(RANKS, m.rank)) { m.rank = 'wick'; const t = Array.isArray(m.trait) ? TRAIT_PERK[m.trait[0]] : null; m.perks = t ? [t] : []; delete m.trait; }
    m.perks = (Array.isArray(m.perks) ? m.perks : []).filter((id) => Object.prototype.hasOwnProperty.call(PERKS, id));
    m.hidden = typeof m.hidden === 'string' && Object.prototype.hasOwnProperty.call(PERKS, m.hidden) ? m.hidden : null;
    m.bond = Number.isInteger(m.bond) && m.bond > 0 ? m.bond : 0;
    m.owed = Number.isFinite(m.owed) && m.owed > 0 ? Math.round(m.owed) : 0;
    m.retrains = Number.isInteger(m.retrains) && m.retrains > 0 ? m.retrains : 0;
  }
  // a save kept on a day of another length (v14 and older: 24 minutes) is retimed onto this one: the same
  // day number and the same time of that day, so every stored day (wages, the board and its job ids,
  // the tavern, the temple, the inn) still reads as it did; what was counting down (Weakened) keeps the
  // seconds it had left
  function retime(data) {
    const was = Number.isFinite(data.dayS) && data.dayS > 0 ? data.dayS : 1440, t = Number.isFinite(data.t) ? data.t : 0;
    if (was === DAY_S) return data;
    const t2 = Math.floor(t / was) * DAY_S + (t % was) * (DAY_S / was), shift = (/** @type {any} */ m) => (m.weakUntil > 0 ? { ...m, weakUntil: m.weakUntil - t + t2 } : m);
    return { ...data, t: t2, dayS: DAY_S, party: Array.isArray(data.party) ? data.party.map(shift) : data.party, bench: Array.isArray(data.bench) ? data.bench.map(shift) : data.bench };
  }
  function restore(raw, into = '') {
    stopWalk();
    const data = retime(raw);
    state.t = data.t ?? 0; state.tick = data.tick ?? 0;
    state.depth = data.depth ?? 0;
    curScene = data.scene ?? 'dungeon';
    curSite = SITES[data.site] ? data.site : 'barrows';     // v10 and older: the Old Barrows were the only site
    curRegion = into || landId(data.region);                // v17 and older: the Vale was the only land; `into`: dreamIn's
    state.counters.wood = data.counters?.wood ?? 0;
    state.counters.stone = data.counters?.stone ?? 0;
    state.counters.gold = data.counters?.gold ?? 0;
    for (const k of ['embers', 'lootN', 'uidN']) state.counters[k] = data.counters?.[k] ?? 0;
    if (Array.isArray(data.party) && data.party.length) state.party = data.party.map((m) => ({ ...m }));
    state.bench = (data.bench ?? []).map((m) => ({ ...m }));
    for (const m of state.bench) if (m.down) m.down = false;   // (benched is never Downed: heroes.js bench)
    state.created = data.created ?? true;                   // saves from before creation already had their hero
    state.dev = data.dev === true;                          // (v34) a dev game (dev.js)
    state.arpg = data.arpg === true;                        // (v62) the Action-RPG rules (arpg.js): absent, off
    state.temple = { freeDay: data.temple?.freeDay ?? -1 };
    for (const m of [...state.party, ...state.bench]) {
      if (!m.gear) m.gear = starterKit(m);                  // saves from before gear: the class kit
      if (!m.attrs) { m.autoAttrs = !m.main; autoAllocate(m); }   // saves from before attributes: the class build (same stats as then)
      if (m.born !== undefined && !(m.main && validBorn(m.born))) delete m.born;   // (v38) only a hero's, and only a spread the roll could make
      if (m.appearance !== undefined && !validAppearance(m.appearance)) delete m.appearance;   // (v39) a look the choices allow, or the look's own
      if (m.hideHelm !== undefined && m.hideHelm !== true) delete m.hideHelm;                   // (v40) true, or absent: the helm shown
      if (!m.main) sellsword(m);
    }
    state.tavern = { day: data.tavern?.day ?? 0, ask: data.tavern?.ask ?? 0 };
    const today = Math.floor(state.t / DAY_S);
    state.wageDay = Number.isInteger(data.wageDay) ? data.wageDay : today;     // v13 and older: wages start at the next dawn
    state.innDay = Number.isFinite(data.innDay) ? data.innDay : -1e9;
    state.bag = (data.bag ?? []).map((it) => refreshItem({ ...it }));
    state.held = (Array.isArray(data.held) ? data.held : []).filter((it) => it && it.r === 'heirloom').map((it) => refreshItem({ ...it }));   // (v53: heirlooms only)
    for (const m of [...state.party, ...state.bench]) for (const s of Object.keys(m.gear || {})) if (m.gear[s]) m.gear[s] = refreshItem({ ...m.gear[s] });   // st from (base, ilv, rarity): the current formula
    state.sitesEntered = new Set((data.sitesEntered ?? []).filter((k) => SITES[k]));
    state.secrets = {}; for (const [k, v] of Object.entries(data.secrets ?? {})) if (SITES[k] && (SITES[k].secret || SITES[k].side) && Number.isFinite(v)) state.secrets[k] = v;   // (v31)
    state.camps = campsFrom(data.camps);                                    // (v37) absent: every spawn point full
    state.stars = starsOf(data); state.starRun = starRunOf(data);          // (v57) stars.js: absent, none yet
    gatesOpen.clear(); for (const g of Array.isArray(data.gates) ? data.gates : []) if (typeof g === 'string' && /^[a-z_]+:\d+(:\d+)?$/.test(g)) gatesOpen.add(g);   // (v41) absent: none open (save.js opens an old save's floors already passed)
    state.revealed = new Set((data.revealed ?? []).filter((k) => SITES[k] && SITES[k].hidden));
    state.flags = {}; for (const [k, v] of Object.entries(data.flags ?? {})) if (typeof v === 'number') state.flags[k] = v;   // v5 and older: none yet
    state.bosses = {}; for (const [k, v] of Object.entries(data.bosses ?? {})) if (BOSSES[k] && Number.isInteger(v) && v > 0) state.bosses[k] = v;   // v11 and older: none yet
    state.bossBack = {}; for (const [k, v] of Object.entries(data.bossBack ?? {})) if (BOSSES[k] && Number.isFinite(v) && v > 0) state.bossBack[k] = v;   // v41 and older: none away (save v42)
    { const r = restoreCount(data); state.count = r.count; state.lampsBroken = r.lampsBroken; }   // v18 and older: migrated (persist/save.js)
    state.boons = restoreBoons(data);   // v19 and older: none
    state.tower = restoreTower(data);   // v20 and older: no climb
    state.bowl = restoreBowl(data.bowl);  // v44 and older: a fresh record (bowl.js)
    state.raid = restoreRaid(data.raid);  // v47 and older: a fresh record (raid.js)
    state.ring = restoreRing(data.ring);  // v50 and older: a fresh record (ring.js)
    state.deep = { best: Number.isInteger(data.deep && data.deep.best) && data.deep.best > 0 ? data.deep.best : 0 };   // (v59) v58 and older: none yet (persist/save.js deepFor59)
    away = null; boutOn = null; raidOn = null;
    state.away = null;                  // (a catch-up is never saved: ui/away.js holds the autosave while one runs)
    // v12 and older, from before the trials: a class anyone in the company had at level 6 keeps its level-6 ability
    state.trials = {};
    const tr = Array.isArray(data.trials) ? data.trials : [...state.party, ...state.bench].filter((m) => m.level >= TRIAL_LEVEL).map((m) => m.cls);
    for (const c of tr) if (TRIAL_CLASSES.includes(c) || (/(12|24)$/.test(c) && TRIAL_CLASSES.includes(c.slice(0, -2)))) state.trials[c] = 1;   // (cls12: the level-12 trial, M8; v25 and older: persist/save.js trials12For; cls24: the Reach's, v1.54)
    state.reached = new Set(reachedOf(data, SITES));        // v27 and older: worked out (coach.js; persist/save.js reachedFor)
    quests.restore(data);                                  // v6 and older: none yet
    board.restore(data);                                   // v8 and older: none yet
    lore.restore(data);                                    // v9 and older: none yet
    quests.settleAll();                                    // a quest taken after its fragment was found (quests.js settle)
    smith.restore(data);                                   // v16 and older: none yet
    floors = new Map();                                    // v7 and older: none (only the floor you're on)
    for (const e of Array.isArray(data.floors) ? data.floors : []) if (Array.isArray(e) && Number.isInteger(e[0]) && e[0] >= 0 && e[0] !== state.depth && e[1] && typeof e[1] === 'object') floors.set(e[0], e[1]);
    // the level, last: what's built on it can depend on the state just read back (who waits in a hall,
    // which ranks of the dead still hold the barrows road)
    world = buildWorld(state.depth);                       // rebuild the saved level
    const p = state.player;
    p.x = p.px = data.player.x; p.y = p.py = data.player.y;
    if (!isWalkable(world, p.x, p.y)) { const s = findSpawn(world); p.x = p.px = s.x; p.y = p.py = s.y; }
    p.dir = data.player.dir ?? 'down';
    p.mirror = !!data.player.mirror;
    p.moving = false; p.vx = p.vy = 0; p.frame = 0; p.frameAcc = 0;
    world.mods.clear();
    for (const e of data.mods ?? []) Array.isArray(e) ? world.mods.set(e[0], e[1]) : world.mods.set(e, { cleared: true });
    world.hp.clear();
    for (const [k, n] of data.hp ?? []) world.hp.set(k, n);
    world.discovered.clear();
    for (const id of data.discovered ?? []) world.discovered.add(id);
    world.visited = new Set(data.visited ?? []);
    bus.emit('levelChanged', { depth: state.depth, theme: world.theme, scene: curScene });   // renderer resets caches
    bus.emit('questChanged', { id: null });                // the journal repaints
    battle.reset();
    bus.emit('countersChanged', { ...state.counters });
    bus.emit('partyChanged', state.party);
  }

  /** (a PROTOTYPE, docs/dream-region-proposal.md §7: "take your own company in") a slot's snapshot read back as a save
   *  is (restore: every field checked, nothing taken on trust), then the company put on Stillhome where anyone arrives:
   *  the overland's scene, the dream's land, no floors, the hero at the arrival. Only the preview calls it (main.js), and
   *  a preview never writes a slot: what the company does in the dream is never kept. @param {any} data */
  function dreamIn(data) {
    restore({ ...data, scene: 'overland', depth: 0, floors: [], mods: [], hp: [], discovered: [], visited: [], player: { x: DREAM_ARRIVE.x, y: DREAM_ARRIVE.y, dir: 'down' } }, 'dream');
    return curScene === 'overland' && curRegion === 'dream' && world.region === 'dream';
  }
  // compass destinations for where you are now (read-only; see travel.js)
  function destinations({ inSquare = false } = {}) {
    const L = battle.lead, st = L ? { ...state, player: { ...state.player, x: L.x, y: L.y } } : state;   // (your hero Downed: the ways from the one you steer)
    return quests.compass(listDestinations({ world, state: st, standable, heroLevel: state.party[0].level, sitesEntered: state.sitesEntered, inSquare, battleRoom: battle.battle ? battle.battle.room : -1, landOpen }), world, battle.battle);   // the tracked quest's next place first
  }
  /** the World map's tap on open ground: the nearest spot to stand on and the walk there (read-only; travel.js) @param {number} tx @param {number} ty */
  function spotNear(tx, ty) { return walkSpot({ world, state, standable }, tx, ty); }
  /** is this land open to you? (regions.js: its chapter done) @param {string} id */
  function landOpen(id) { const L = LANDS[landId(id)]; return !L.opens || !!(state.flags && state.flags[DEV_LANDS]) || (state.quests && state.quests[L.opens] && state.quests[L.opens].st === QS.DONE) || (!!L.kept && state.reached.has(L.kept)) || false; }   // (kept, v1.150: a land already stood in stays open when its gate moves)
  /** a hidden site found (a chapter's reward, the Chronicle): its way in opens on the Vale @param {string} id */
  function reveal(id) { if (SITES[id] && SITES[id].hidden && !state.revealed.has(id)) { state.revealed.add(id); bus.emit('siteRevealed', { site: id, name: SITES[id].name }); } }
  return { standinsHeld: (/** @type {number} */ n) => { crowd = createStandins(undefined, { count: n }); },
    // (C5, docs/solmere-plan.md §7) for presentation, read only: a stand-in's hero as the inspect sheet and the world draw
    // it (standins.js hero: its class, look, kit and company at state.t), and whether Invite would take it now ('' or the
    // refusal the raid's seat would give: the sim checks again when the raid sets out)
    standinHero: (/** @type {string} */ id) => crowd.hero(id, state.t),
    standinInvite: (/** @type {string} */ id) => (world.city ? crowd.invite(state.t, id, state.player) : 'Invite stand-ins in Solmere'),
    state, bus, commands, tick, snapshot, restore, dreamIn, destinations, spotNear, heroes, quests, board, lore, smith, reveal, landOpen, seed: baseSeed, get world() { return world; }, get battle() { return battle.battle; }, get focusId() { return battle.focusId; }, get lead() { return battle.lead; },
    /** the raid being run (raid.js), for presentation: null, or { site, name, depth, floors, rooms, done, wave, waves, boss, t0, from } */
    get raid() { if (!raidOn) return null; const b = battle.battle; return { site: raidOn.site, name: SITES[raidOn.site].name, depth: state.depth - raidOn.top, floors: raidFloors(raidOn.site).n, rooms: raidOn.rooms, done: raidOn.done, wave: b && !b.boss ? b.wave : 0, waves: RAID.waves, boss: !!(b && b.boss), t0: raidOn.t0, from: away ? away.scene : '' }; },   // (from: the scene it set out from)
    /** the band dungeons and whether the hero can raid each now (raid.js) */
    raidSites: () => raidSites(state, landOpen) };
}
