// @ts-check
// save.js — game slots. Browser-only (IndexedDB + lifecycle events); never imported by /sim,
// so the sim stays headless and node-testable.
//
// The player has up to SLOTS game slots. Each is a whole game: its own world seed, main
// character, party and progress (GDD §6.1). A slot is small by design — the world is a pure
// function of its seed, so we store the sim's snapshot (seed + diffs + party + bag + counters),
// never tiles. The slot's `meta` is a summary for the slots window, derived from the snapshot.
//
// Durability: slots live in IndexedDB (async). On pagehide / tab hidden we ALSO write a
// synchronous localStorage backup of the active slot — the OS may kill a backgrounded page
// before an async write lands. On read, the newer of the two wins.
//
// Versions (schema is versioned from day one; migrate() normalizes or refuses):
//   v2: dungeon levels replaced the infinite field (v1 positions no longer land on floor)
//   v3: town + overland + party; one save in localStorage under 'emberhold.save'
//   v4: three game slots in IndexedDB, each { version, savedAt, meta, data }; the v3 save
//       migrates into slot 1
//   v5: M3 heroes — created, bench, temple; per member attrs, autoAttrs, origin, skills, off,
//       prio, stance, fallen, weakUntil, respecs. The shape only grew: v4 data loads as is and
//       the sim's restore() fills the rest (the class build for attributes, created = true).
//   v6: M4 story flags — flags { [name]: number } set by conversations (sim/npcs.js). Only grew:
//       v3–v5 data loads as is with no flags.
//   v7: M4 quests — quests { [id]: [state, step, ...counters] } and tracked (sim/quests.js). Only
//       grew: older data loads with no quests.
//   v8: stairs up on every floor — floors [[depth, { mods, hp, discovered, visited }]], the other
//       floors of the current dungeon visit (core.js). Only grew: older data loads with none.
//   (2026-09-30, no version bump: the shape is the same) an item's st is re-derived from (base, ilv,
//       rarity) on load (sim/items.js refreshItem), so old loot follows the doubled gear growth.
//   v10: the Chronicle — fragments [ids] in the order found (sim/lore.js). Only grew: older data
//       loads with none found.
//   v9: the Lantern Guild's board — board { day, lv } (sim/board.js); board jobs sit in quests under
//       ids board_<day>_<lv>_<slot>. Only grew: older data loads with no board (it goes up in town).
//   v11: M5 sites (sim/sites.js) — site (the dungeon you're in, or last were) and revealed [site ids]
//       (hidden sites found). Only grew: older data loads in the Old Barrows with nothing revealed.
//   v12: M5 bosses — bosses { [id]: times put down } (sim/battle.js BOSSES; a story boss falls once).
//       Only grew: older data loads with none down.
//   v13: M5 class trials — trials [classes] (sim/quests.js; a level-6 ability wants its class's trial).
//       Older data: every class someone in the company had at level 6 counts as done (sim restore), so
//       nobody loses an ability they had.
//   v14: the Lantern Guild's sellswords (sim/companions.js) — per member rank, perks, hidden, bond, owed,
//       retrains; tavern { day, ask }, wageDay, innDay. Older data: a tavern hire is a Wick and its old
//       trait becomes the matching perk, kept for free with wages from the next dawn; Brannoc gets his
//       own perks (sim restore).
//   v15: the hour-long day (sim/heroes.js DAY_S 1440 → 3600 s) — the snapshot says its dayS. Older data
//       (no dayS: a 24-minute day) is retimed by the sim's restore onto the same day number and the same
//       time of that day, so stored days (wages, board jobs, tavern, temple, inn) read as they did; a
//       slot's playtime now counts ticks, which retiming doesn't touch.
//   v16: the board posts at dawn and at dusk — board { day, lv, half } (sim/board.js), and dusk jobs'
//       ids read board_<day>d_<lv>_<slot>. Only grew: older data has no half (a dawn board), and its
//       board jobs rebuild exactly as before.
//   v17: the forge and the shop (sim/smith.js) — items gain up (the smith's +1…+5) and rf (reforges);
//       shop { day, lv, bought } and buyback [items sold, each with what it fetched]. Only grew: older
//       items have no upgrade, and there's no shop until you're next in town.
//   v18: the land you're in (sim/regions.js): region 'vale' | 'fens' (M8). Only grew: older data is in the Vale.
//        board.region: the land whose town's board the posting went up in (M8, Saltmere's); none is the Vale's.
//   v19: the count (sim/lamps.js; GDD §17): count { lamps, souls } and lampsBroken [ids]. Older data starts at nothing,
//       but a save that already put the Standard of the Third Legion down is credited his lamp: one lamp, and the 240
//       souls of the legion's muster it held. (What else it freed before v19 wasn't counted, so isn't.)
//   v20: shrines of three kinds (sim/shrines.js; GDD §3.6 v1.30): boons { atk, def } (until when a red or blue
//       shrine's boon lasts). Older data has none running. And every company carries one Homeward Scroll (GDD §8): a
//       new hero sets out with one (sim heroes.js createHero), and an older save is given one here, once, in its bag
//       (stacked with any it has; left out only if the bag is full and holds none to stack with).
//   v21: the Mere Tower's climb (sim/tower.js; GDD §17 v1.31): tower { wave, best, landing, atLanding, satchel }. Only
//       grew: older data hasn't been up it.
//   v22: expeditions (sim/expeditions.js; GDD §6.3 v1.33): a bench member's exp { kind, from, until } while out on the
//       road. Only grew: older data has nobody out.
//   v23: the Mere Tower's wardens' heirlooms (sim/tower.js, items.js; GDD §17 v1.34): tower.won { [warden]: [brackets] }.
//       Only grew: older data has won none.
//   v24: no two in a company share a name (sim/party.js; the owner, 2026-10-05: "I have 2 Tobins"). The shape is the
//       same; an older company with a name twice has the later one (the party first, then the bench) renamed to the
//       next free name in their class's list (namesFor). The hero keeps theirs.
//   v25: the slower XP curve (sim/party.js; GDD §7 v1.38). Levels are kept; the XP each member had toward their next
//       level becomes the same share of the new table's (xpFor), so a bar three-quarters full stays three-quarters full.
//   v26: the level-12 trials (sim/quests.js; GDD §5 v1.41): trials gains `<cls>12` for a class's second trial. Older
//       data: every class someone in the company had at level 12 counts as done (trials12For), so nobody loses an
//       ability they had (the 12s were unlocked by level until now). The shape is the same.
//   v27: the wave stops growing at 5 foes (sim/battle.js waveSize; GDD §7.1 v1.42), and XP a minute from level 10 fell
//       with it, so the XP table from level 10 is smaller by as much (sim/party.js xpRate). Levels are kept; the XP each
//       member had toward their next level becomes the same share of the new table's (xpFor27), as v25 did.
//   v28: the Guild's coach (sim/coach.js; GDD §10 v1.43): reached [town ids], the towns you've stood in. Older data
//       (reachedFor): Thornwick, and Saltmere too when the save is in the Fens or has been in a Fens site.
//   v29: a shop at every waystation, each with its own shelves (sim/smith.js; GDD §10 v1.44): shops { [town]: { day, lv,
//       bought } } replaces shop. Older data (shopsFor): the one shop it had was Thornwick's.
//   v30: rooms in three sizes and the halls layout for the built sites (sim/level.js, sim/halls.js; GDD §3.1 v1.46). A
//       dungeon's floors are new, so a visit under way can't be read back onto them (its opened chests, its fog, the
//       other floors, where you stood: all keyed by tiles). Older data (visitFor): a save in a dungeon starts the visit
//       again at the site's first floor, in its entrance; the shape is unchanged.
//   v31: one dungeon a level (sim/sites.js; GDD §3 v1.48). The Tithe Mill and the Scrag Warren leave play and the
//       Sickpools become the Canal Locks' third floor; every banded dungeon's floors are new; secret sites seal after
//       they're cleared (secrets { [site]: until }). Older data (bandsFor): a save in a gone site stands in what took its
//       place (the Old Barrows, Wickham Keep, the Canal Locks), a dungeon visit starts again at its first floor, the
//       sites entered follow, and a board job under way is let go (its posting is drawn anew from the new dungeons).
//   v32: the quests re-pointed (GDD §9 v1.49). The shape is unchanged, but three quests under way changed what they
//       count. Older data (questsFor32): The Rolls under way starts again at its first step (the Choir, who counts at
//       once if she's fallen); The Sickpools, ready before the Vatwarden was part of it, goes on to him; Standing Down's
//       waves, held in the Old Barrows, start again in the Binding Crypt. Everything else carries over as it was.
//   v33: the Hollow Vale's dungeons authored (docs/vale-dungeons-plan.md; the owner: "Same layout every visit, Skarn at
//       5, halls 10"): the Old Barrows, Wickham Keep and the Sunken Chapel two floors each, built from their plans, the
//       Ninth Milestone one. The shape is unchanged. Older data (plansFor33): a visit in a Vale dungeon starts again at
//       its first floor's way in (its floors are new; a third floor is gone), and a Vale board job under way is let go
//       (its posting is drawn anew from the new floors). Quests carry over: their floors moved with them.
//   v34: an optional `dev`, a dev game (sim/dev.js). Nothing to migrate.
//   v35: a member's optional `picks` (skills.js: its ability at 15 and at 18, the tiers; GDD §5.1 v1.55). Nothing to
//       migrate: absent reads as the first of each tier's two. A member's `prio` may now hold fewer ids than it carries
//       (priorityOf puts the rest after it).
//   v36: the skill ladder (GDD §5.1 v1.56): a skill every 3 levels, nothing to choose between, passives at 9, 18 and 27
//       with ranks, four abilities taken into a fight (a member's optional `loadout`). Older data (ladderFor36): `picks`
//       dropped (every skill is learned now); ranks kept as they were (a passive's from nothing: rank 1). No loadout
//       set: the first four the member can use, in its order (skills.js inPlay).
//   v37: the overland's spawn points (GDD §10.3 v1.63, sim/camps.js): an optional `camps`, { [id]: { at, n } }, when each
//       is full again and how often it has been cleared. Nothing to migrate: absent reads as every spawn point full.
//   v38: a hero's roll (GDD §6.1 v1.64, sim/party.js rollHero): a main character's optional `born`, the six attribute
//       points it was born with (its trait is a perk, in `perks`). Nothing to migrate: absent is the class table, as before.
//   v39: a member's look (GDD §6.1 v1.65, sim/appearance.js): an optional `appearance`, the face's parts and the build
//       chosen (or a sellsword's own). Nothing to migrate: absent is the look's own face and the class's build, as before.
//   v40: a member's `hideHelm` (GDD §6.1 v1.65, heroes.js showHelm): true, the helm not drawn on the figure. Nothing to
//       migrate: absent is the helm shown, as before.
//   v42: the bosses away (GDD v1.73, sim/battle.js BOSS_BACK): `bossBack`, each boss put down → the game time he's back. Older
//        saves have none, so every boss holds his hall again; restore() reads a missing field as empty, no migration needed.
//   v41: the floors' gates (GDD §3.4 v1.70, sim/world.js gateOf): `gates`, the `site:depth` of each opened (for good). Older
//       data (gatesFor41): a floor's gate is open where its hall's boss is down, and above the floor a save was made on.
//   v43: the painted head (GDD §6.1 v1.79): a look's `frame` (strong, soft) and `expression`. Older data (looksFor43): every
//       appearance in the save (the party's, the bench's, the tavern's) gains the strong frame and a neutral face, so it stays a
//       look the choices allow (restore drops one that isn't).
//   v44: the green shrine is a boon like the red and the blue (GDD §3.6 v1.84: +100 % HP regen for 2 minutes): boons gain
//       `hpr` (until when). Older data has none running: sim/shrines.js restoreBoons reads a missing one as none, so the
//       data needs nothing done to it, only the version moved on.
//   v45: the Bowl (GDD §17 v1.85, sim/bowl.js): `bowl`, the company's rating, marks of the Bowl, the day's bouts and its
//       tourney. Older data has none: restore() reads a missing one as a fresh record (bowl.js restoreBowl), so the data
//       needs nothing done to it.
//   v46: the Bowl's board (GDD §17 v1.86): `bowl.picks` (the five on the board), `bowl.shown` (every team on it today) and `bowl.refresh` (new draws used today).
//       Older data has neither: bowl.js restoreBowl draws the day's five again at the next look (the day's bouts kept).
//   v47: the Bowl's two ladders (GDD §17 v1.88): `bowl.team` and `bowl.solo` (each its rating, record, board and the day's
//       tourney: tw tl td tg), the bracket tourney gone. bowl.js restoreBowl reads a v46 record's rating and record as the
//       Team ladder's (Individual fresh), pays a tourney left open as it stood and redraws the day's boards; nothing is
//       done to the data here.
//   v48: raids (GDD §18 v1.97, sim/raid.js): `raid`, the game day's raids set out, coffers since a Rare, raids won. Older
//       data has none: restore() reads a missing one as a fresh record (raid.js restoreRaid). A raid in progress is never
//       saved (a save made on one is the world it set out from), so nothing else changes.
//   v49: the Greywater Fens' dungeons authored (GDD v1.102, docs/fens-dungeons-audit.md; the owner: "go ahead with
//       recommendations"): Toadking's Mound, the Canal Locks and the Drowned Abbey two floors each, built from their
//       plans (three before). The shape is unchanged. Older data (plansFor49), as v33 did for the Vale: a visit in one of
//       them starts again at its first floor's way in (its floors are new; a third is gone), a Fens board job under way
//       is let go (its posting is drawn anew from the new floors), and a gate opened on a floor below the first is the
//       second floor's (the two lower floors are one now). Quests carry over: their floors moved with them.
//   v50: a lamp holds 16 or 12 souls (GDD v1.104, world doc v1.49; the owner: "should be under 20"): the Third
//       Legion's 240 → 16, the choir-lamp's 312 → 12. The shape is unchanged. Older data (lampsFor50): a count that
//       broke one takes the difference off its souls (never below none), so the Freed reads as if the lamp had always
//       held what it does now. (A v18 or older save is credited at v19 at today's 16 already: lampsFor50 skips it.)
//   v51: the Kingstone (GDD §19 v1.105, world doc v1.50; the owner: "world boss at the top of each hour"): `ring`, the
//       hero's record of it ({ paid: the windows it was paid for, the last 48; won; best }, sim/ring.js). Older data has
//       none and reads as a fresh record (restoreRing); nothing else changes. A save made in the Ring is the world it set
//       out from (as the Bowl's): the levels, HP and MP it walked in with (core.js snapshot), and that window paid.
//   v52: the level-24 trials (sim/skills.js trialKey, GDD v1.126; taught in the Cinder Reach): trials gains `<cls>24`.
//       Older data: every class someone in the company had at level 24 counts as done (trials24For), so nobody loses an
//       ability they had (the 24s were unlocked by level until now), as v26 did for the 12s. The ring record's window
//       ids may end ':30' (Furnace Nine's, sim/ring.js); the shape is the same.
//   v53: `held`, the heirlooms found while the bag was full (sim/loot.js keep/release; GDD v1.127): kept for the company
//       and put in the bag once it has room, never salvaged or left. Absent when none; older data has none.
//   v54: `town`, the town in the land you're in (or last stood in), a coach stop (sim/coach.js COACH; GDD v1.130: Kell's
//       Rest, the Reach's second town, a scene of its own). Older data: the land's own town (townFor54), which is where
//       every town scene was until now; a town that isn't one of the land's stops read as the land's own.
//       Nan Ruddock and Davy Pruett stood in Kell's Rest's square (until v55): no save holds where people stand.
//   v55: one town a land (GDD v1.132): Kell's Rest is the depot on the Reach, not a town. A save in it loads on the Reach's
//       overland by the depot (its `kells_rest` arrival), its `town` the Reach's own; `kells_rest` leaves `reached` (the
//       coach's stops) and `shops` (its shelves); anywhere else, a `town` of Kell's Rest reads as Ashgate (depotFor55).
//   v56: no `town` (GDD v1.133): with one town a land, the town you're in is always the land's own (coach.js townOf), so
//       v54's field said nothing; dropTown56 deletes it (after depotFor55 has read it).

import * as idb from './idb.js';
import { TICK_HZ } from '../sim/core.js';
import { LAMPS } from '../sim/lamps.js';
import { makeItem } from '../sim/items.js';
import { bagStacks, BAG_SIZE } from '../sim/loot.js';
import { dedupeNames, xpToNext } from '../sim/party.js';
import { reachedOf, townOf } from '../sim/coach.js';
import { REACH } from '../sim/outdoor.js';
import { SITES, bossAt } from '../sim/sites.js';
import { withFrame43 } from '../sim/appearance.js';

export const SAVE_VERSION = 62;   // (v62: the Action-RPG rules, `arpg` (a PROTOTYPE, sim/arpg.js, docs/arpg-motion-proposal.md §7): absent, off; nothing to migrate, a v61 save loads as it is, off; v61: the scene may be 'city', Solmere (docs/solmere-plan.md §11), and state.reached may hold 'solmere'; nothing to migrate, a v60 save loads as it is, and the bump makes a build at 60 refuse a save made in the city (it would build an overland under a city position); v60: an item's cinders put in at the smith, `cin`; absent, its steps at v1.114's prices, what it cost then (items.js cindersIn); nothing to migrate; v59: the Undervaults' best depth, `deep`, and the Ember Throne found for a slot that has taken in Into Her Hand: deepFor59; v58: the Reach in three bands, the Forgehall the Cinderworks' first floor: reachFor58; v57: each dungeon's stars, `stars` and the run under way `starRun` (stars.js): absent, none yet, starsFor57; v56: no `town`, dropTown56; v55: Kell's Rest no town, depotFor55; v54: the town you're in, `town`; v53: held heirlooms; v52: the level-24 trials, trials24For; v51: the Kingstone's record, `ring`; v50: a lamp's souls 16 / 12, the count's difference taken off; v49: the Fens' dungeons authored, two floors each; v48: raids, `raid`; v47: the Bowl's two ladders, bowl.team / bowl.solo; v46: the Bowl's board, bowl.picks / refresh; v45: the Bowl's record, `bowl`; v44: the green shrine's boon, boons.hpr; v43: a look's frame and expression; v42: the bosses away, `bossBack`)
/** v40 and older (v41: the floors' gates): an old save comes back with the gates it has been through open, as far as the save
 * tells: every floor whose hall's boss is down (sites.js bossAt; state.bosses), and every floor above the one it was made
 * on. A generated hall with no boss, passed and left: its gate stands (its twenty waves again). @param {any} data */
export function gatesFor41(data) {
  if (!data || Array.isArray(data.gates)) return data;
  const gates = new Set(), bosses = data.bosses || {};
  for (const site of Object.keys(SITES)) for (let d = 0; d < 6; d++) { const b = bossAt(site, d); if (b && bosses[b]) gates.add(`${site}:${d}`); }
  if (data.scene === 'dungeon' && SITES[data.site]) for (let d = 0; d < (data.depth || 0); d++) gates.add(`${data.site}:${d}`);
  return { ...data, gates: [...gates] };
}
/** v42 → v43: every appearance in the save gains a frame and an expression (see v43 above) @param {any} data */
export function looksFor43(data) {
  const walk = (o) => {
    if (Array.isArray(o)) return o.map(walk);
    if (!o || typeof o !== 'object') return o;
    const out = {}; for (const [k, v] of Object.entries(o)) out[k] = k === 'appearance' ? withFrame43(v) : walk(v);
    return out;
  };
  return walk(data);
}
export const SLOTS = 3;
const AUTOSAVE_MS = 15000;
const LEGACY_KEY = 'emberhold.save', ACTIVE_KEY = 'emberfall.activeSlot', BACKUP = 'emberfall.backup.slot';
const slotKey = (/** @type {number} */ i) => `slot${i}`;

/** Summary shown on a slot card.
 * @param {any} data a sim snapshot */
export function metaOf(data) {
  const h = (data.party && data.party[0]) || {};
  return {
    name: h.name || 'Hero', cls: h.cls || 'fighter', level: h.level || 1, actor: h.actor || null, origin: h.origin || null,
    party: (data.party || []).length, scene: data.scene || 'town', depth: data.depth || 0, site: data.site || 'barrows', region: data.region || 'vale',
    playtime: Math.round(Number.isFinite(data.tick) && data.tick > 0 ? data.tick / TICK_HZ : data.t || 0),   // seconds played (t is game time, retimed when the day changed length) gold: (data.counters && data.counters.gold) || 0,
  };
}

/** @param {any} raw @returns {any|null} a current-version slot, or null if unusable */
export function migrate(raw) {
  if (!raw || typeof raw !== 'object' || !raw.data) return null;
  if (raw.version === SAVE_VERSION) return raw;
  if (raw.version >= 3 && raw.version < SAVE_VERSION) { let data = raw.version < 19 ? countFrom(raw.data) : raw.data; if (raw.version < 20) data = scrollFor(data); if (raw.version < 24) data = namesFor(data); if (raw.version < 25) data = xpFor(data); if (raw.version < 26) data = trials12For(data); if (raw.version < 27) data = xpFor27(data); if (raw.version < 28) data = reachedFor(data); if (raw.version < 29) data = shopsFor(data); if (raw.version < 30) data = visitFor(data); if (raw.version < 31) data = bandsFor(data); if (raw.version < 32) data = questsFor32(data); if (raw.version < 33) data = plansFor33(data); if (raw.version < 36) data = ladderFor36(data); if (raw.version < 41) data = gatesFor41(data); if (raw.version < 43) data = looksFor43(data); if (raw.version < 49) data = plansFor49(data); if (raw.version >= 19 && raw.version < 50) data = lampsFor50(data); if (raw.version < 52) data = trials24For(data); if (raw.version < 54) data = townFor54(data); if (raw.version < 55) data = depotFor55(data); if (raw.version < 56) data = dropTown56(data); if (raw.version < 57) data = starsFor57(data); if (raw.version < 58) data = reachFor58(data); if (raw.version < 59) data = deepFor59(data); return { version: SAVE_VERSION, savedAt: raw.savedAt || 0, meta: metaOf(data), data }; }
  return null;                       // unknown / newer / un-migratable
}

/** v18 → v19: the count, crediting the Standard's lamp if he fell (see v19 above) @param {any} data */
export function countFrom(data) {
  if (data.count) return data;
  const L = LAMPS.third_legion, fell = !!(data.bosses && data.bosses[L.keeper] > 0);
  return { ...data, count: { lamps: fell ? 1 : 0, souls: fell ? L.souls : 0 }, lampsBroken: fell ? ['third_legion'] : [] };
}

/** v23 → v24: no two in a company share a name (the owner, 2026-10-05: "I have 2 Tobins"); the later one, in the
 * party then on the bench, takes the next free name (party.js freeName) @param {any} data */
export function namesFor(data) {
  if (!Array.isArray(data.party)) return data;
  const party = data.party.map((m) => ({ ...m })), bench = (Array.isArray(data.bench) ? data.bench : []).map((m) => ({ ...m }));
  dedupeNames([...party, ...bench]);
  return { ...data, party, bench };
}

// the XP table before v25 (3 × round(100 × L^1.6)), kept here only to carry a save's progress over (xpFor)
const XP_BEFORE_25 = [100, 303, 580, 919, 1313, 1758, 2250, 2786, 3363, 3981, 4637, 5330, 6058, 6820, 7616, 8445, 9305, 10196, 11117, 12068,
  13048, 14056, 15093, 16156, 17247, 18364, 19507, 20675, 21869, 23088, 24332, 25600, 26892, 28208, 29547, 30909, 32294, 33702, 35132, 36584,
  38059, 39555, 41072, 42611, 44171, 45752, 47354, 48976, 50619, 52282, 53965, 55668, 57391, 59133, 60895, 62676, 64476, 66296, 68134, 69991].map((v) => 3 * v);
// the XP table from level 10 before v27 (the same as now below it), kept here only to carry a save's progress over (xpFor27)
const XP_BEFORE_27 = { 10: 69700, 11: 89400, 12: 114000, 13: 144000, 14: 180000, 15: 225000, 16: 280000, 17: 346000, 18: 427000, 19: 525000,
  20: 643000, 21: 786000, 22: 959000, 23: 1170000, 24: 1420000, 25: 1720000, 26: 2080000, 27: 2510000, 28: 3030000, 29: 3650000, 30: 4390000 };
/** v26 → v27: each member at level 10+ keeps the same share of the way to their next level @param {any} data */
export function xpFor27(data) {
  const carry = (m) => {
    if (!m || !Number.isInteger(m.level) || !XP_BEFORE_27[m.level]) return m;
    const share = Math.max(0, Math.min(1, (Number(m.xp) || 0) / XP_BEFORE_27[m.level]));
    return { ...m, xp: Math.min(xpToNext(m.level) - 1, Math.floor(share * xpToNext(m.level))) };
  };
  return { ...data, party: (data.party || []).map(carry), bench: (data.bench || []).map(carry) };
}

/** v53 → v54: the town you're in is the land's own (see v54 above) @param {any} data */
export function townFor54(data) { return { ...data, town: townOf(data && typeof data.region === 'string' ? data.region : 'vale') }; }
/** v54 → v55: Kell's Rest is no town (see v55 above) @param {any} data */
export function depotFor55(data) {
  if (!data) return data;
  const out = { ...data };
  if (Array.isArray(out.reached)) out.reached = out.reached.filter((k) => k !== 'kells_rest');
  if (out.shops && typeof out.shops === 'object' && 'kells_rest' in out.shops) { const { kells_rest, ...rest } = out.shops; void kells_rest; out.shops = rest; }
  if (out.town === 'kells_rest') {
    out.town = townOf('reach');
    if (out.scene === 'town') { const k = REACH.kells; out.scene = 'overland'; out.region = 'reach'; out.depth = 0; out.player = { ...(out.player || {}), x: k[0] + 10.5, y: k[1] + 4.5 }; }
  }
  return out;
}
/** v55 → v56: no `town` (see v56 above) @param {any} data */
/** v57 → v58 (GDD v1.144): the Reach in three bands of four. The Forgehall is the Cinderworks' first floor now: a save in it
 * stands at the Cinderworks' door (its floors are new), a save anywhere in the Reach's three stands at its dungeon's first
 * floor's spawn (their levels moved), and the gates held in the old Forgehall and the Cinderworks are held again (their
 * rooms are new) @param {any} data */
export function reachFor58(data) {
  if (!data || typeof data !== 'object') return data;
  const to = (/** @type {string} */ id) => (id === 'forgehall' ? 'cinderworks' : id);
  const out = { ...data, site: to(data.site || 'barrows'), sitesEntered: [...new Set((data.sitesEntered || []).map(to))],
    gates: (data.gates || []).filter((/** @type {any} */ g) => typeof g === 'string' && !/^(forgehall|cinderworks):/.test(g)) };
  return data.scene === 'dungeon' && ['forgehall', 'cinderworks', 'cold_seam', 'assay_yards'].includes(data.site) ? visitFor(out) : out;
}
/** v58 → v59 (T5, docs/ember-throne-plan.md §6): no depth in the Undervaults yet (`deep`: { best: 0 }); and (T2) a slot that
 * has already taken in Into Her Hand (ch6_the_glass_keep) finds the Ember Throne, as its hand-in now reveals it @param {any} data */
export function deepFor59(data) {
  if (!data || typeof data !== 'object') return data;
  const q = data.quests && data.quests.ch6_the_glass_keep, done = Array.isArray(q) && q[0] === 3;   // (quests.js QS.DONE)
  const revealed = Array.isArray(data.revealed) ? data.revealed : [];
  return { ...data, deep: data.deep && Number.isInteger(data.deep.best) ? data.deep : { best: 0 }, ...(done && !revealed.includes('ember_throne') ? { revealed: [...revealed, 'ember_throne'] } : {}) };
}
/** v56 → v57: no stars yet, no run under way (stars.js) @param {any} data */
export function starsFor57(data) { return data && typeof data === 'object' ? { ...data, stars: data.stars || {}, starRun: data.starRun || null } : data; }
export function dropTown56(data) { if (!data || typeof data !== 'object' || !('town' in data)) return data; const { town, ...rest } = data; void town; return rest; }

/** v27 → v28: the towns reached (see v28 above) @param {any} data */
export function reachedFor(data) { return { ...data, reached: reachedOf({ ...data, reached: undefined }, SITES) }; }

/** v29 → v30: a visit under way starts again at the site's first floor, in its entrance (see v30 above) @param {any} data */
export function visitFor(data) {
  if (!data || data.scene !== 'dungeon') return { ...data, floors: [] };
  return { ...data, depth: 0, mods: [], hp: [], discovered: [], visited: [], floors: [], player: { ...(data.player || {}), x: -1, y: -1 } };   // (off every floor: restore stands you at the spawn)
}

/** v30 → v31: one dungeon a level (see v31 above) @param {any} data */
export function bandsFor(data) {
  if (!data || typeof data !== 'object') return data;
  const to = (id) => GONE_SITES[id] || id, site = to(data.site || 'barrows');
  const quests = { ...(data.quests || {}) };
  for (const [k, v] of Object.entries(quests)) if (/^board_/.test(k) && !(Array.isArray(v) && v[0] === 3)) delete quests[k];   // (3: done)
  const out = { ...data, site, region: data.scene === 'dungeon' && SITES[site] ? SITES[site].region : data.region, secrets: data.secrets || {}, quests,
    sitesEntered: [...new Set((data.sitesEntered || []).map(to))] };
  return data.scene === 'dungeon' ? visitFor(out) : out;
}
/** v31 → v32: the quests whose steps changed, under way (see v32 above). A quest is [state, step, ...counters];
 * 1 active, 2 ready, 3 done @param {any} data */
export function questsFor32(data) {
  if (!data || typeof data !== 'object' || !data.quests) return data;
  const quests = { ...data.quests }, under = (v) => Array.isArray(v) && (v[0] === 1 || v[0] === 2);
  if (under(quests.ch2_the_rolls)) quests.ch2_the_rolls = [1, 0, 0];
  if (Array.isArray(quests.ch2_the_sickpools) && quests.ch2_the_sickpools[0] === 2 && quests.ch2_the_sickpools[1] === 0) quests.ch2_the_sickpools = [1, 1, 0];
  if (Array.isArray(quests.brannoc_standing_down) && quests.brannoc_standing_down[0] === 1) quests.brannoc_standing_down = [1, 0, 0];
  return { ...data, quests };
}
/** v35 → v36: the skill ladder (see v36 above): a member's `picks` dropped @param {any} data */
export function ladderFor36(data) {
  const drop = (m) => { if (m && m.picks !== undefined) { const { picks: _p, ...rest } = m; return rest; } return m; };
  return { ...data, party: (data.party || []).map(drop), ...(data.bench ? { bench: data.bench.map(drop) } : {}) };
}
/** v32 → v33: the Vale's dungeons authored (see v33 above) @param {any} data */
export function plansFor33(data) {
  if (!data || typeof data !== 'object') return data;
  const quests = { ...(data.quests || {}) };
  for (const [k, v] of Object.entries(quests)) if (/^board_/.test(k) && !/_fens$/.test(k) && !(Array.isArray(v) && v[0] === 3)) delete quests[k];   // (3: done)
  const out = { ...data, quests };
  return data.scene === 'dungeon' && SITES[data.site || 'barrows'] && SITES[data.site || 'barrows'].plan ? visitFor(out) : out;
}
/** the Fens' band dungeons, authored in v49 (see v49 above) */
export const FENS49 = ['toadking_mound', 'canal_locks', 'drowned_abbey'];
/** what each lamp held before v50 @type {Record<string, number>} */
export const LAMP_SOULS_49 = { third_legion: 240, choir_lamp: 312 };
/** v49 → v50: a broken lamp's souls as it holds them now (see v50 above) @param {any} data */
export function lampsFor50(data) {
  if (!data || typeof data !== 'object' || !data.count || !Array.isArray(data.lampsBroken)) return data;
  let off = 0; for (const id of data.lampsBroken) if (LAMP_SOULS_49[id] && LAMPS[id]) off += LAMP_SOULS_49[id] - LAMPS[id].souls;
  const souls = Number.isInteger(data.count.souls) ? Math.max(0, data.count.souls - off) : data.count.souls;
  return { ...data, count: { ...data.count, souls } };
}
/** v48 → v49: the Fens' dungeons authored (see v49 above) @param {any} data */
export function plansFor49(data) {
  if (!data || typeof data !== 'object') return data;
  const quests = { ...(data.quests || {}) };
  for (const [k, v] of Object.entries(quests)) if (/^board_.*_fens$/.test(k) && !(Array.isArray(v) && v[0] === 3)) delete quests[k];   // (3: done)
  const gates = Array.isArray(data.gates) ? [...new Set(data.gates.map((g) => { const [site, d] = String(g).split(':'); return FENS49.includes(site) && +d > 1 ? `${site}:1` : g; }))] : data.gates;
  const out = { ...data, quests, ...(gates !== undefined ? { gates } : {}) };
  return data.scene === 'dungeon' && FENS49.includes(data.site) ? visitFor(out) : out;
}
/** sites gone in v31, and what took their place @type {Record<string, string>} */
export const GONE_SITES = { tithe_mill: 'barrows', scrag_warren: 'wickham_keep', sickpools: 'canal_locks' };

/** v28 → v29: the one shop's shelves were Thornwick's (see v29 above) @param {any} data */
export function shopsFor(data) { if (data.shops) return data; const { shop, ...rest } = data; return { ...rest, shops: shop ? { thornwick: shop } : {} }; }

/** v24 → v25: each member's XP toward their next level, as the same share of the new table's @param {any} data */
export function xpFor(data) {
  const carry = (m) => {
    if (!m || !Number.isInteger(m.level)) return m;
    const L = Math.max(1, Math.min(60, m.level)), was = XP_BEFORE_25[L - 1], share = Math.max(0, Math.min(1, (Number(m.xp) || 0) / was));
    const to = XP_BEFORE_27[L] || xpToNext(L);                     // (v25's table: xpFor27 carries it on to today's)
    return { ...m, xp: Math.min(to - 1, Math.floor(share * to)) };
  };
  return { ...data, party: (data.party || []).map(carry), bench: (data.bench || []).map(carry) };
}

/** v25 → v26: a class anyone in the company had at 12 keeps its level-12 ability (see v26 above). A save from before
 * the first trials (v12, no list) has its 6s worked out here too, as the sim would have. @param {any} data */
export function trials12For(data) {
  const company = [...(Array.isArray(data.party) ? data.party : []), ...(Array.isArray(data.bench) ? data.bench : [])].filter((m) => m && typeof m.cls === 'string');
  const had = (lv) => [...new Set(company.filter((m) => m.level >= lv).map((m) => m.cls))];
  const trials = Array.isArray(data.trials) ? [...data.trials] : had(6);
  for (const c of had(12)) if (!trials.includes(c + '12')) trials.push(c + '12');
  return { ...data, trials };
}

/** v51 → v52: a class anyone in the company had at 24 keeps its level-24 ability (see v52 above) @param {any} data */
export function trials24For(data) {
  const company = [...(Array.isArray(data.party) ? data.party : []), ...(Array.isArray(data.bench) ? data.bench : [])].filter((m) => m && typeof m.cls === 'string');
  const trials = Array.isArray(data.trials) ? [...data.trials] : [];
  for (const c of new Set(company.filter((m) => m.level >= 24).map((m) => m.cls))) if (!trials.includes(c + '24')) trials.push(c + '24');
  return { ...data, trials };
}

/** v19 → v20: one Homeward Scroll in the bag (see v20 above) @param {any} data */
export function scrollFor(data) {
  const bag = Array.isArray(data.bag) ? data.bag : [], uidN = ((data.counters && data.counters.uidN) || 0) + 1;
  const it = makeItem('homeward', 1, 'common', { uid: 'i' + uidN });
  if (bagStacks(bag).length >= BAG_SIZE && bagStacks([...bag, it]).length > BAG_SIZE) return data;   // full, nothing to stack with
  return { ...data, bag: [...bag, it], counters: { ...(data.counters || {}), uidN } };
}

// one-time: the v3 single save (localStorage) becomes slot 1
export async function migrateLegacy() {
  let raw;
  try { raw = JSON.parse(localStorage.getItem(LEGACY_KEY) || 'null'); } catch (e) { return false; }
  if (!raw) return false;
  const slot = migrate(raw);
  if (slot && !(await readSlot(1))) { if (!(await idb.set(slotKey(1), slot))) return false; }
  try { localStorage.removeItem(LEGACY_KEY); } catch (e) { /* ignore */ }
  return !!slot;
}

/** @param {number} i 1..SLOTS */
export async function readSlot(i) {
  let a, b;
  try { a = migrate(await idb.get(slotKey(i))); } catch (e) { a = null; }
  try { b = migrate(JSON.parse(localStorage.getItem(BACKUP + i) || 'null')); } catch (e) { b = null; }
  if (a && b) return b.savedAt > a.savedAt ? b : a;
  return a || b;
}
/** @returns {Promise<Array<any|null>>} meta per slot (null = empty) */
export async function listSlots() {
  const out = [];
  for (let i = 1; i <= SLOTS; i++) { const s = await readSlot(i); out.push(s ? { ...s.meta, savedAt: s.savedAt } : null); }
  return out;
}
/** @param {number} i @param {any} sim */
function payloadOf(i, sim) { const data = sim.snapshot(); return { version: SAVE_VERSION, savedAt: Date.now(), meta: metaOf(data), data }; }
/** @param {number} i @param {any} sim */
export async function writeSlot(i, sim) {
  try { return await idb.set(slotKey(i), payloadOf(i, sim)); } catch (e) { return false; }
}
/** synchronous backup (pagehide): localStorage only
 * @param {number} i @param {any} sim */
export function writeBackup(i, sim) {
  try { localStorage.setItem(BACKUP + i, JSON.stringify(payloadOf(i, sim))); return true; } catch (e) { return false; }
}
/** @param {number} i */
export async function deleteSlot(i) {
  await idb.del(slotKey(i));
  try { localStorage.removeItem(BACKUP + i); } catch (e) { /* ignore */ }
}

export function activeSlot() {
  let n = 1; try { n = +(localStorage.getItem(ACTIVE_KEY) || 1); } catch (e) { /* ignore */ }
  return n >= 1 && n <= SLOTS ? n : 1;
}
/** @param {number} i */
export function setActiveSlot(i) { try { localStorage.setItem(ACTIVE_KEY, String(i)); } catch (e) { /* ignore */ } }

// Autosave the active slot: a steady interval (IndexedDB) plus the mobile lifecycle moments
// that matter — tab hidden, page hidden — when a synchronous backup is written as well.
/** @param {any} sim @param {number} slot */
export function createAutosave(sim, slot, { intervalMs = AUTOSAVE_MS } = {}) {
  // held while the time away is played through (ui/away.js): a page closed half-way keeps its old save and savedAt,
  // so the whole window plays again next time rather than half of it twice
  let held = false;
  const save = () => (held ? Promise.resolve(false) : writeSlot(slot, sim));
  const urgent = () => { if (held) return; writeBackup(slot, sim); save(); };
  const timer = setInterval(save, intervalMs);
  const onHide = () => { if (document.hidden) urgent(); };
  document.addEventListener('visibilitychange', onHide);
  window.addEventListener('pagehide', urgent);
  return {
    save, urgent,
    /** @param {boolean} on */ hold(on) { held = !!on; },
    stop() { clearInterval(timer); document.removeEventListener('visibilitychange', onHide); window.removeEventListener('pagehide', urgent); },
  };
}
