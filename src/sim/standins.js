// @ts-check
// standins.js — Solmere's stand-ins (docs/solmere-plan.md §8, step C4; solmere-city-proposal.md §6; the owner,
// 2026-11-27: "I do want some fake real players running around in this version"). AI heroes who stand in for players
// until there are players: a roster of 72, who's in the city for each part of the day, each one's routine through the
// city's stations along its streets, an emote now and then, and a pre-written line now and then. Labelled where you
// meet them (the plan's answer 1): the inspect sheet and the Here channel say *stand-in*; that's the UI's.
//
// THE API (what the city's world calls; C1's hook is one line in core.js tick, the plan §12):
//
//   const crowd = createStandins()          // STANDIN_SEED, the game's constant: every player meets the same crowd
//   crowd.at(t, dt)       → Standin[]       // everyone in the city at state.t, where they stand (px/py: at t − dt)
//   crowd.says(t0, t1, ctx) → Say[]         // the lines that start in (t0, t1]: bus.emit('standinSays', say) each
//   crowd.lineAt(t, ctx)  → Say | null      // the line being said at t (its bubble, STANDIN.line.bubble s)
//   crowd.inTown(t)       → string[]        // who's in the city in t's part of the day (roster ids)
//   crowd.hero(id, t)     → member          // that stand-in's hero, as makeRival makes the Bowl's (the inspect sheet)
//   crowd.invite(t, id, at) → ''|reason     // may this stand-in take a raid seat now (in town, within reach of `at`)?
//   rosterOf(id), inTownAt(t), standinsAt(t), lineAt(t, ctx): the same on the default crowd (the plan's names)
//   ROSTER, LINES (ids and tags), STANDIN_NAMES (the raid's pool too), lookOf(id), slotsOf(), openGround(x, y)
//
//   Standin: { id, name, cls, level, x, y, px, py, moving, fx, fy, act: 'walk'|'stand'|'sit'|'queue', station, place,
//              emote, company, standin: true }   ·   Say: { id, line, about, at }   ·   ctx: { ring?: RINGS id }
//
// The rules it keeps (test/standins.test.mjs holds each):
// - **A pure function of the seed and the slot's clock** (state.t), on its own stream (STREAM.STANDINS): nothing here
//   reads the hero, the state or the world, and nothing here is written anywhere. world.standins is rebuilt from t
//   each tick; **runtime only, never in the snapshot**, never a battle's, never `blocked`. A session replays to the same
//   hash with them on and off.
// - **Counts by the part of the day** (npcs.js partOf; plan §8): 30 at dawn, 48 by day, 36 at dusk, 18 at night; never
//   more than 18 within 24 tiles of the Basin. They come in by the coach stand or a gate at their part's start and
//   leave the same way round its end (a stayer into the next part ends where it starts again): nobody appears or vanishes
//   in the open but at the coach or past a gate.
// - **The streets** (solmere.js streetGraph): every walk goes along the city's streets (a little drift across them),
//   from a station straight out to its street; never through a footprint, never over the Basin. They stop at the
//   stations (solmere.js STATIONS: the board, the forge's door, the Muster Yard's posts, the Basin's rim, the coach...)
//   in slots that keep apart on screen (npcs.js apart) and 2+ tiles off every door, one stand-in a slot at a time.
// - **Lines** (content/standins.json, ids and tags mirrored in LINES below; the text is content's and the UI's): one
//   every 30–60 s city-wide (45 s ± 7.5), never two at once, said by a stand-in standing at a station the line is for;
//   a name the only thing filled in (`about`, for a line's {name}).
// - **Fair play:** they grant nothing and take no command. A raid seat named `standin:<id>` (raid.js standIns) is made
//   as any stand-in is, at the hero's level and RAID.grade, with this one's name, class and look.
//
// Pure: no imports from render, UI or the DOM; no clock, no Math.random, no engine-approximated math (AGENTS.md rule 1).

import { CITY, PLACES, STATIONS, GATES, BASIN, STREETS, SIGNPOSTS, streetGraph } from './solmere.js';
import { mulberry32, streamSeed, STREAM } from './rng.js';
import { PART_S, partOf, apart } from './npcs.js';
import { DAY_S, FOUND } from './heroes.js';
import { makeRival } from './rivals.js';
import { makeItem, isTwoHanded } from './items.js';
import { drawAppearance } from './appearance.js';

/** the roster's seed: the game's, not the slot's, so every player meets the same crowd (proposal §6.5) */
export const STANDIN_SEED = 0x5017e5;
export const STANDIN = Object.freeze({
  counts: /** @type {readonly number[]} */ ([30, 48, 36, 18]),   // in the city by the part of the day: dawn · day · dusk · night (plan §8)
  speed: 7,              // tiles a second: a stroll (the hero's 8.8)
  drift: 1.5,            // tiles across a street a walk may wander (each walk its own)
  dwell: [20, 240],      // s at a station (plan §8)
  wander: [15, 60],      // s stood about in a street when no station it likes is free
  hold: [20, 120],       // s a stayer into the next part holds its seat either side of the turn
  arrive: 60,            // s into its part a newcomer arrives by (the coach or a gate)
  leave: [-30, 45],      // s from its part's end a leaver is out of sight at (some before the turn, some into the next part's first minute)
  rim: 10,               // sitting on the Basin's rim at once, at most (the rest of the 18 walk through)
  basin: { r: 24, max: 18 },   // within r tiles of the Basin's middle, at most max (plan §8)
  line: { every: 45, jitter: 7.5, bubble: 4 },   // a line every 45 ± 7.5 s city-wide (30–60 between two), over a head for 4 s
  invite: 8,             // tiles: Invite reaches a stand-in this close (plan §8)
  outside: 10,           // tiles past its gate a walker comes in from or goes out to (behind the walls, out of sight)
});

// ── the roster ─────────────────────────────────────────────────────────────────────────────────────────────────────
// 72 (plan §8: the proposal's 42 and 30 more). [id, name, class, home land, band lo, band hi, manner, company, look?].
// The words are content/standins.json's too (the Script Desk's); test/standins.test.mjs keeps the two in step, and holds
// the names against canon (copy-review §8 rule 1): no first name or surname shared with an NPC, a boss, the hire pool,
// the creation suggestions, the Bowl's companies or the world doc; nothing from another work; no Ember, Ash, Cinder or
// Kindle. manner: early (dawn and day, the board and the coach), bowl (the Bowl's office and the slate), raider (the
// Muster Yard and the forge), sitter (the Basin's rim, the steps, the quay). company: the indicator's data only, never
// members: `cls:rank` a sellsword (companions.js RANKS), `found:id` a found companion (heroes.js FOUND). look: barbarian,
// a fighter in the Barbarian's look and kit (as the Bowl's). Ids are API (an Invite names one): rename only with care.
/** @typedef {'early' | 'bowl' | 'raider' | 'sitter'} Manner */
/** @typedef {{ id: string, name: string, cls: string, home: string, band: [number, number], manner: Manner, company: Array<{ cls: string, rank?: string, found?: string }>, look?: string }} RosterRow */
/** @type {Array<[string, string, string, string, number, number, string, string, string?]>} */
const ROWS = [
  ['sidonie_marchbank', 'Sidonie Marchbank', 'cleric', 'vale', 19, 32, 'early', 'fighter:lamp rogue:wick'],
  ['tess_ovington', 'Tess Ovington', 'rogue', 'vale', 19, 28, 'early', 'fighter:wick'],
  ['garnet_selby', 'Garnet Selby', 'fighter', 'reach', 20, 34, 'raider', 'cleric:lamp mage:wick'],
  ['ewan_stockdale', 'Ewan Stockdale', 'shaman', 'reach', 22, 38, 'sitter', 'fighter:lamp'],
  ['hamon_vosk', 'Hamon Vosk', 'fighter', 'reach', 24, 40, 'raider', 'shaman:lantern rogue:lamp', 'barbarian'],
  ['halcy_dunstable', 'Halcy Dunstable', 'mage', 'tidemark', 19, 30, 'bowl', 'fighter:wick cleric:wick'],
  ['cedd_wyndham', 'Cedd Wyndham', 'fighter', 'heights', 45, 70, 'raider', 'cleric:beacon mage:lantern'],
  ['oriel_rimmer', 'Oriel Rimmer', 'cleric', 'tidemark', 21, 36, 'sitter', ''],
  ['thom_ellery', 'Thom Ellery', 'rogue', 'vale', 19, 26, 'bowl', 'fighter:wick found:brannoc'],
  ['isaura_tey', 'Isaura Tey', 'mage', 'fens', 26, 44, 'early', 'found:wren cleric:lamp'],
  ['aylwin_saye', 'Aylwin Saye', 'shaman', 'greenwood', 30, 52, 'sitter', 'fighter:lamp rogue:lamp'],
  ['nim_calloway', 'Nim Calloway', 'rogue', 'fens', 19, 31, 'raider', 'cleric:wick fighter:wick'],
  ['wilmot_lisk', 'Wilmot Lisk', 'fighter', 'fens', 20, 33, 'bowl', 'shaman:wick', 'barbarian'],
  ['oona_grieve', 'Oona Grieve', 'cleric', 'heights', 50, 75, 'early', 'fighter:beacon found:moth'],
  ['hubert_fanshaw', 'Hubert Fanshaw', 'fighter', 'vale', 22, 35, 'sitter', 'cleric:wick'],
  ['avice_stroud', 'Avice Stroud', 'mage', 'reach', 19, 29, 'raider', 'fighter:lamp cleric:lamp'],
  ['crispin_orme', 'Crispin Orme', 'rogue', 'tidemark', 28, 46, 'bowl', 'rogue:lamp shaman:wick'],
  ['juliana_varley', 'Juliana Varley', 'cleric', 'reach', 24, 38, 'raider', 'fighter:lamp mage:wick'],
  ['edwy_mellor', 'Edwy Mellor', 'shaman', 'vale', 19, 27, 'early', ''],
  ['elfreda_gale', 'Elfreda Gale', 'mage', 'heights', 40, 62, 'sitter', 'found:maren fighter:lantern'],
  ['fabian_tull', 'Fabian Tull', 'fighter', 'tidemark', 31, 48, 'raider', 'cleric:lantern rogue:lamp'],
  ['amice_rendle', 'Amice Rendle', 'cleric', 'greenwood', 35, 58, 'bowl', 'fighter:lamp shaman:lamp'],
  ['jago_penrose', 'Jago Penrose', 'rogue', 'tidemark', 19, 34, 'sitter', 'mage:wick'],
  ['ermengard_orcutt', 'Ermengard Orcutt', 'shaman', 'heights', 55, 75, 'early', 'fighter:beacon cleric:lantern'],
  ['matthias_brede', 'Matthias Brede', 'fighter', 'reach', 19, 30, 'early', 'cleric:wick rogue:wick'],
  ['philippa_keel', 'Philippa Keel', 'mage', 'tidemark', 22, 40, 'raider', 'found:tamsin fighter:lamp'],
  ['clemence_spurr', 'Clemence Spurr', 'rogue', 'greenwood', 27, 45, 'sitter', 'shaman:lamp'],
  ['barnaby_quint', 'Barnaby Quint', 'cleric', 'vale', 19, 25, 'bowl', 'fighter:wick rogue:wick'],
  ['prudence_dawe', 'Prudence Dawe', 'shaman', 'fens', 21, 37, 'raider', 'fighter:lamp mage:lamp'],
  ['ansgar_whitlock', 'Ansgar Whitlock', 'fighter', 'heights', 60, 75, 'sitter', 'cleric:beacon found:brannoc'],
  ['saltcod', 'saltcod', 'rogue', 'tidemark', 19, 33, 'bowl', 'fighter:wick'],
  ['thistledown', 'thistledown', 'cleric', 'greenwood', 20, 36, 'early', 'rogue:wick shaman:wick'],
  ['lowtide_ollie', 'lowtide_ollie', 'fighter', 'tidemark', 19, 29, 'sitter', ''],
  ['sixpence', 'sixpence', 'rogue', 'vale', 19, 24, 'raider', 'cleric:wick'],
  ['candlestub', 'candlestub', 'mage', 'fens', 23, 39, 'sitter', 'fighter:lamp'],
  ['oatcake', 'oatcake', 'shaman', 'vale', 19, 28, 'bowl', 'fighter:wick rogue:wick'],
  ['crowfoot', 'crowfoot', 'rogue', 'greenwood', 36, 57, 'raider', 'cleric:lantern fighter:lamp'],
  ['tinpot', 'tinpot', 'fighter', 'reach', 19, 31, 'bowl', 'shaman:wick', 'barbarian'],
  ['slow_heron', 'slow_heron', 'mage', 'fens', 25, 42, 'sitter', ''],
  ['gooseberry', 'gooseberry', 'cleric', 'greenwood', 19, 32, 'early', 'fighter:wick'],
  ['mossback', 'mossback', 'shaman', 'greenwood', 40, 66, 'sitter', 'found:moth fighter:lantern'],
  ['hayseed', 'hayseed', 'fighter', 'vale', 19, 26, 'early', 'cleric:wick mage:wick'],
  ['ancel_hobday', 'Ancel Hobday', 'fighter', 'vale', 21, 34, 'raider', 'cleric:lamp rogue:wick'],
  ['lucetta_ferrand', 'Lucetta Ferrand', 'mage', 'tidemark', 33, 50, 'bowl', 'fighter:lantern shaman:lamp'],
  ['bartram_pinnock', 'Bartram Pinnock', 'cleric', 'reach', 19, 30, 'sitter', 'fighter:wick'],
  ['rowena_slade', 'Rowena Slade', 'rogue', 'reach', 23, 37, 'raider', 'fighter:lamp cleric:lamp'],
  ['ralf_lacey', 'Ralf Lacey', 'shaman', 'tidemark', 20, 32, 'early', 'rogue:wick'],
  ['avelina_hart', 'Avelina Hart', 'cleric', 'heights', 48, 72, 'raider', 'fighter:beacon mage:lantern'],
  ['petronel_agar', 'Petronel Agar', 'mage', 'greenwood', 29, 47, 'early', 'cleric:lamp'],
  ['herrick_pargeter', 'Herrick Pargeter', 'fighter', 'greenwood', 38, 60, 'bowl', 'shaman:lantern rogue:lamp', 'barbarian'],
  ['tibbot_leigh', 'Tibbot Leigh', 'rogue', 'fens', 19, 27, 'sitter', 'fighter:wick'],
  ['juetta_wardle', 'Juetta Wardle', 'shaman', 'reach', 24, 41, 'raider', 'fighter:lamp mage:wick'],
  ['lambert_sowerby', 'Lambert Sowerby', 'cleric', 'vale', 19, 29, 'early', ''],
  ['maisie_bramley', 'Maisie Bramley', 'mage', 'vale', 19, 31, 'bowl', 'fighter:wick cleric:wick'],
  ['ivetta_gosling', 'Ivetta Gosling', 'rogue', 'heights', 52, 75, 'sitter', 'found:wren cleric:beacon'],
  ['randolph_kemp', 'Randolph Kemp', 'fighter', 'tidemark', 26, 43, 'early', 'cleric:lamp rogue:lamp'],
  ['muriel_haverstock', 'Muriel Haverstock', 'cleric', 'fens', 22, 35, 'bowl', 'shaman:wick'],
  ['emmot_pardew', 'Emmot Pardew', 'shaman', 'heights', 44, 68, 'raider', 'fighter:lantern rogue:lantern'],
  ['warin_pegler', 'Warin Pegler', 'fighter', 'fens', 19, 30, 'sitter', 'cleric:wick', 'barbarian'],
  ['alys_merriman', 'Alys Merriman', 'rogue', 'reach', 20, 34, 'early', 'fighter:wick shaman:wick'],
  ['fulke_ramsden', 'Fulke Ramsden', 'mage', 'reach', 27, 43, 'raider', 'found:tamsin fighter:lamp'],
  ['piers_lanyon', 'Piers Lanyon', 'cleric', 'tidemark', 30, 49, 'sitter', 'fighter:lamp rogue:wick'],
  ['wetboots', 'wetboots', 'fighter', 'fens', 19, 28, 'raider', 'cleric:wick'],
  ['pennywhistle', 'pennywhistle', 'shaman', 'vale', 19, 30, 'bowl', ''],
  ['three_ferrets', 'three_ferrets', 'rogue', 'greenwood', 34, 55, 'bowl', 'rogue:lamp cleric:lamp'],
  ['gravelguts', 'gravelguts', 'fighter', 'reach', 22, 38, 'raider', 'shaman:lamp', 'barbarian'],
  ['turnip_jack', 'turnip_jack', 'rogue', 'vale', 19, 25, 'early', 'fighter:wick'],
  ['muddypaws', 'muddypaws', 'shaman', 'fens', 19, 33, 'sitter', 'fighter:wick mage:wick'],
  ['dockleaf', 'dockleaf', 'cleric', 'greenwood', 28, 48, 'early', 'fighter:lamp'],
  ['hedgepig', 'hedgepig', 'mage', 'greenwood', 19, 30, 'raider', 'fighter:wick cleric:wick'],
  ['bilgewater_bo', 'bilgewater_bo', 'fighter', 'tidemark', 24, 40, 'sitter', 'rogue:lamp'],
  ['porridge_pot', 'porridge_pot', 'mage', 'heights', 56, 75, 'bowl', 'fighter:beacon cleric:lantern'],
];
/** @type {ReadonlyArray<RosterRow>} */
export const ROSTER = Object.freeze(ROWS.map((r) => Object.freeze(/** @type {RosterRow} */ ({
  id: r[0], name: r[1], cls: r[2], home: r[3], band: [r[4], r[5]], manner: /** @type {Manner} */ (r[6]),
  company: r[7] ? r[7].split(' ').map((tok) => { const [a, b] = tok.split(':'); return a === 'found' ? { cls: FOUND[b] ? FOUND[b].cls : 'fighter', found: b } : { cls: a, rank: b }; }) : [],
  ...(r[8] ? { look: r[8] } : {}),
}))));
export const ROSTER_IDS = ROSTER.map((r) => r.id);
const BY_ID = new Map(ROSTER.map((r, i) => [r.id, i]));
/** a stand-in's roster row, or null @param {string} id @returns {RosterRow | null} */
export const rosterOf = (id) => (BY_ID.has(id) ? ROSTER[/** @type {number} */ (BY_ID.get(id))] : null);
/** every stand-in's name: the raid's stand-ins draw from these too (raid.js, plan §8: one pool) */
export const STANDIN_NAMES = ROSTER.map((r) => r.name);

// ── the lines ──────────────────────────────────────────────────────────────────────────────────────────────────────
// content/standins.json's lines, their ids and tags (the text is content's: the sim never holds a line a player reads).
// [id, where (a place with a station, solmere.js STATIONS `place`, or 'any'), when ('' any part, 'dawn' | 'day' |
// 'dusk' | 'night', or 'ring': only while that region boss's window is on, ctx.ring), ring (its RINGS id), name? (1:
// the line has a {name}, another stand-in in town)]. test/standins.test.mjs keeps this and the content in step.
/** @type {Array<[string, string, string, string?, number?]>} */
const LINE_ROWS = [
  ['muster_cleric', 'muster_yard', ''], ['muster_third', 'muster_yard', ''], ['muster_post', 'muster_yard', ''],
  ['muster_shield', 'muster_yard', ''], ['muster_floor', 'muster_yard', ''], ['muster_dawn', 'muster_yard', 'dawn'],
  ['muster_night', 'muster_yard', 'night'], ['muster_noon', 'muster_yard', 'day'],
  ['basin_fountain', 'dry_basin', ''], ['basin_hat', 'dry_basin', ''], ['basin_chest', 'dry_basin', ''],
  ['basin_carved', 'dry_basin', ''], ['basin_pigeons', 'dry_basin', 'dusk'], ['basin_warm', 'dry_basin', 'night'],
  ['basin_dawn', 'dry_basin', 'dawn'], ['basin_wait', 'dry_basin', '', '', 1],
  ['board_reach', 'lamphall', ''], ['board_goat', 'lamphall', ''], ['board_cut', 'lamphall', ''], ['board_dawn', 'lamphall', 'dawn'],
  ['palace_ceiling', 'palace_rooms', ''], ['palace_sun', 'palace_rooms', ''], ['palace_night', 'palace_rooms', 'night'],
  ['forge_queue', 'mint_forge', ''], ['forge_story', 'mint_forge', ''], ['forge_clock', 'mint_forge', ''], ['forge_coin', 'mint_forge', ''],
  ['exchange_sign', 'exchange', ''], ['exchange_slate', 'exchange', ''], ['exchange_isles', 'exchange', ''], ['exchange_wall', 'exchange', ''],
  ['coach_late', 'coach_stand', ''], ['coach_boots', 'coach_stand', ''], ['coach_dawn', 'coach_stand', 'dawn'],
  ['hospice_twice', 'hospice', ''], ['hospice_arm', 'hospice', ''],
  ['chandlery_all', 'chandlery', ''], ['chandlery_scrolls', 'chandlery', ''],
  ['archive_maps', 'grand_archive', ''], ['archive_family', 'grand_archive', ''],
  ['bowl_crier', 'bowl_office', ''], ['bowl_after', 'bowl_office', ''], ['bowl_slate', 'bowl_office', ''],
  ['quay_wenna', 'long_quay', ''], ['quay_mark', 'long_quay', ''], ['quay_punt', 'long_quay', 'night'],
  ['aqueduct_stops', 'aqueduct_street', ''], ['aqueduct_craft', 'aqueduct_street', ''],
  ['any_cleric', 'any', ''], ['any_canal', 'any', ''], ['any_seen', 'any', 'day', '', 1], ['any_braziers', 'any', 'dusk'],
  ['any_south', 'any', 'night'], ['any_loot', 'any', ''], ['any_kit', 'any', ''],
  ['ring_kingstone', 'any', 'ring', 'kingstone'], ['ring_furnace', 'any', 'ring', 'furnace_nine'], ['ring_grace', 'any', 'ring', 'the_grace'],
  ['ring_unpaid', 'any', 'ring', 'the_unpaid'], ['ring_pilgrim', 'any', 'ring', 'first_pilgrim'],
];
/** @type {ReadonlyArray<{ id: string, where: string, when: string, ring: string, name: boolean }>} */
export const LINES = Object.freeze(LINE_ROWS.map((r) => Object.freeze({ id: r[0], where: r[1], when: r[2], ring: r[3] || '', name: !!r[4] })));
const PARTS = ['dawn', 'day', 'dusk', 'night'];

// ── the ground: the streets as a walk graph, the stations' slots ──────────────────────────────────────────────────
const [WX0, WY0, WX1, WY1] = CITY.walls;
const QUAY = (PLACES.find((p) => p.id === 'long_quay') || { foot: [194, 18, 198, 60] }).foot;
/** footprints a walker never enters: every place but the open ones (the Muster Yard, the quay, the Basin's circle) */
const SOLID = PLACES.filter((p) => p.kind !== 'muster' && p.kind !== 'quay' && p.id !== 'dry_basin').map((p) => p.foot);
const DOORS = PLACES.filter((p) => p.door).map((p) => /** @type {[number, number]} */ (p.door));
const sq = (/** @type {number} */ v) => v * v;
const dist = (/** @type {number} */ ax, /** @type {number} */ ay, /** @type {number} */ bx, /** @type {number} */ by) => Math.sqrt(sq(ax - bx) + sq(ay - by));
/** inside a solid footprint (pad tiles round it) or the Basin @param {number} x @param {number} y @param {number} pad */
const inSolid = (x, y, pad) => {
  if (sq(x - BASIN.x) + sq(y - BASIN.y) < sq(BASIN.r + Math.max(1, pad))) return true;   // (the Basin a tile wide of its round: the sim's is whole tiles)
  for (let i = 0; i < SOLID_F.length; i += 4) if (x > SOLID_F[i] - pad && x < SOLID_F[i + 2] + pad && y > SOLID_F[i + 1] - pad && y < SOLID_F[i + 3] + pad) return true;
  return false;
};
/** within the walls, or out on the quay's boards @param {number} x @param {number} y */
const inCity = (x, y) => (x >= WX0 + 0.5 && x <= WX1 - 0.5 && y >= WY0 + 0.5 && y <= WY1 - 0.5) || (x >= QUAY[0] + 0.5 && x <= QUAY[2] - 0.5 && y >= QUAY[1] && y <= WY0 + 1);
/** within `d` tiles (each axis) of a door tile's middle @param {number} x @param {number} y @param {number} d */
const nearDoor = (x, y, d) => DOORS.some(([dx, dy]) => Math.abs(x - (dx + 0.5)) < d && Math.abs(y - (dy + 0.5)) < d);
/** the open ground the layout leaves between its blocks (the plan §3 rules 4–5; what outdoor.js buildCity keeps open):
 *  the streets and roads, the Basin's square, the open places (the Muster Yard, the quay), each place's forecourt (its
 *  door's face straight out to its street), the coach stand's ring and the step round each signpost. A walker is only
 *  ever on it @param {number} x @param {number} y */
export function openGround(x, y) {
  if (sq(x - BASIN.x) + sq(y - BASIN.y) <= sq(BASIN.plaza)) return true;
  for (let i = 0; i < OPEN.length; i += 4) if (x >= OPEN[i] && x <= OPEN[i + 2] && y >= OPEN[i + 1] && y <= OPEN[i + 3]) return true;
  return false;
}
/** openGround's rectangles, flat: [x0, y0, x1, y1] each */
const OPEN = (() => {
  const r = [];
  for (const s of STREETS) for (let i = 0; i + 1 < s.pts.length; i++) {
    const [ax, ay] = s.pts[i], [bx, by] = s.pts[i + 1], h = s.w / 2;
    r.push(Math.min(ax, bx) - h, Math.min(ay, by) - h, Math.max(ax, bx) + h, Math.max(ay, by) + h);
  }
  for (const P of PLACES) {
    const [x0, y0, x1, y1] = P.foot;
    if (P.kind === 'muster' || P.kind === 'quay') r.push(x0, y0, x1, y1);
    if (P.kind === 'coach') r.push(x0 - 6, y0 - 6, x1 + 6 - 1e-6, y1 + 6 - 1e-6);
    if (P.face === 'y') r.push(x0, y1, x1 - 1e-6, y1 + 12 - 1e-6);
    if (P.face === 'x') r.push(x1, y0, x1 + 12 - 1e-6, y1 - 1e-6);
  }
  for (const p of SIGNPOSTS) r.push(p.x - 1, p.y - 1, p.x + 2, p.y + 2);
  return Float64Array.from(r);
})();
/** the solid footprints, flat */
const SOLID_F = Float64Array.from(SOLID.flat());
/** cells known to be open ground and a half tile clear of every footprint, whole (1), or not (2): a memo for clear() */
/** @type {Uint8Array} */ let SAFE;
/** is every point of the tile at (cx, cy) open and clear by a half tile? @param {number} cx @param {number} cy */
function safeCell(cx, cy) {
  const k = (cy + 64) * 512 + (cx + 64); SAFE ||= new Uint8Array(512 * 512);
  if (k < 0 || k >= SAFE.length || cx < -64 || cx >= 448) return false;
  if (!SAFE[k]) {
    let open = [[cx, cy], [cx + 1, cy], [cx, cy + 1], [cx + 1, cy + 1]].every(([x, y]) => sq(x - BASIN.x) + sq(y - BASIN.y) <= sq(BASIN.plaza));
    for (let i = 0; i < OPEN.length && !open; i += 4) open = cx >= OPEN[i] && cx + 1 <= OPEN[i + 2] && cy >= OPEN[i + 1] && cy + 1 <= OPEN[i + 3];
    SAFE[k] = open && !inSolid(cx + 0.5, cy + 0.5, 1.25) ? 1 : 2;
  }
  return SAFE[k] === 1;
}
/** a straight line on open ground and clear of every footprint by `pad` (≤ 0.5; sampled every half tile) */
function clear(/** @type {number} */ ax, /** @type {number} */ ay, /** @type {number} */ bx, /** @type {number} */ by, pad = 0.5) {
  const n = Math.max(1, Math.ceil(dist(ax, ay, bx, by) * 2));
  for (let i = 0; i <= n; i++) {
    const x = ax + ((bx - ax) * i) / n, y = ay + ((by - ay) * i) / n;
    if (safeCell(Math.floor(x), Math.floor(y))) continue;
    if (inSolid(x, y, pad) || !openGround(x, y)) return false;
  }
  return true;
}

/** the walk graph: solmere.js's street graph, less any edge that would cross a footprint (the plaza's chords past the
 *  coach stand), its nodes and adjacency, and the shortest ways between every two of its nodes (D, the length; NEXT, the
 *  next node on it), worked out once in array order */
function buildWalk() {
  const { nodes, edges } = streetGraph(), N = nodes.length;
  /** @type {Array<[number, number, number]>} */ const kept = [];
  const D = new Float64Array(N * N).fill(Infinity), NEXT = new Int32Array(N * N).fill(-1);
  for (let a = 0; a < N; a++) { D[a * N + a] = 0; NEXT[a * N + a] = a; }
  for (const [a, b, w] of edges) {
    if (!clear(nodes[a][0], nodes[a][1], nodes[b][0], nodes[b][1], 0.5)) continue;
    kept.push([a, b, w]);
    if (w < D[a * N + b]) { D[a * N + b] = D[b * N + a] = w; NEXT[a * N + b] = b; NEXT[b * N + a] = a; }
  }
  for (let k = 0; k < N; k++) for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const v = D[i * N + k] + D[k * N + j];
    if (v < D[i * N + j] - 1e-9) { D[i * N + j] = v; NEXT[i * N + j] = NEXT[i * N + k]; }
  }
  return { nodes, edges: kept, N, D, NEXT };
}
/** @type {Map<string, { a: number, b: number, x: number, y: number, d: number } | null>} */
const ATTACH = new Map();
/** where a point joins the streets: the nearest point on a kept edge, inside the city, reached straight and clear
 * @param {number} x @param {number} y @returns {{ a: number, b: number, x: number, y: number, d: number } | null} */
function attach(x, y) {
  const key = `${x},${y}`; if (ATTACH.has(key)) return /** @type {any} */ (ATTACH.get(key));
  const { nodes, edges } = WALK;
  /** @type {{ a: number, b: number, x: number, y: number, d: number } | null} */ let best = null;
  for (const [a, b] of edges) {
    const [ax, ay] = nodes[a], [bx, by] = nodes[b], dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy;
    const t = L ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L)) : 0, px = ax + dx * t, py = ay + dy * t;
    if (!inCity(px, py)) continue;
    const d = dist(x, y, px, py);
    if (best && d >= best.d - 1e-9) continue;
    if (!clear(x, y, px, py, 0.25)) continue;
    best = { a, b, x: px, y: py, d };
  }
  ATTACH.set(key, best); return best;
}
/** @type {Map<string, { pts: Array<[number, number]>, len: number }>} */
const PATHS = new Map();
/** the walk between two points by the streets: a polyline (the point, where it joins a street, the crossings, where the
 *  other leaves it, the other point) and its length. Cached: the stations are few
 * @param {[number, number]} p @param {[number, number]} q */
function pathOf(p, q) {
  const key = `${p[0]},${p[1]}|${q[0]},${q[1]}`, hit = PATHS.get(key); if (hit) return hit;
  const A = attach(p[0], p[1]), B = attach(q[0], q[1]), { nodes, N, D, NEXT } = WALK;
  /** @type {Array<[number, number]>} */ let pts;
  if (!A || !B) pts = [p, q];
  else if ((A.a === B.a && A.b === B.b) || (A.a === B.b && A.b === B.a)) pts = [p, [A.x, A.y], [B.x, B.y], q];
  else {
    let best = Infinity, u0 = -1, v0 = -1;
    for (const u of [A.a, A.b]) for (const v of [B.a, B.b]) {
      const c = dist(A.x, A.y, nodes[u][0], nodes[u][1]) + D[u * N + v] + dist(nodes[v][0], nodes[v][1], B.x, B.y);
      if (c < best - 1e-9) { best = c; u0 = u; v0 = v; }
    }
    /** @type {Array<[number, number]>} */ const mid = [];
    for (let u = u0, k = 0; u >= 0 && k <= N; k++) { mid.push([nodes[u][0], nodes[u][1]]); if (u === v0) break; u = NEXT[u * N + v0]; }
    pts = [p, [A.x, A.y], ...mid, [B.x, B.y], q];
  }
  // (repeated points out: a station on its street joins it where it stands)
  /** @type {Array<[number, number]>} */ const out = [];
  for (const v of pts) if (!out.length || dist(out[out.length - 1][0], out[out.length - 1][1], v[0], v[1]) > 1e-6) out.push(v);
  let len = 0; for (let i = 1; i < out.length; i++) len += dist(out[i - 1][0], out[i - 1][1], out[i][0], out[i][1]);
  const r = { pts: out, len }; PATHS.set(key, r); return r;
}
/** a walk's polyline drifted `d` tiles across its streets: each street corner moved by the miter of its two sides, the
 *  ends (a station, a gate, the coach) where they are; a corner that would come near a door or off the open ground stays
 *  on the street's middle, and a way that would then cut a corner keeps to the middles @param {Array<[number, number]>} pts @param {number} d */
function drifted(pts, d) {
  if (!d || pts.length < 3) return pts;
  const n = (/** @type {number} */ i) => { const [ax, ay] = pts[i], [bx, by] = pts[i + 1], L = dist(ax, ay, bx, by) || 1; return [-(by - ay) / L, (bx - ax) / L]; };
  /** @type {Array<[number, number]>} */ const out = [pts[0]];
  for (let i = 1; i + 1 < pts.length; i++) {
    const [x, y] = pts[i], a = n(i - 1), b = n(i), dot = a[0] * b[0] + a[1] * b[1];
    const m = dot > -0.3 ? [(a[0] + b[0]) / (1 + dot), (a[1] + b[1]) / (1 + dot)] : b;
    const q = /** @type {[number, number]} */ ([x + m[0] * d, y + m[1] * d]);
    out.push(nearDoor(q[0], q[1], 2.5) || inSolid(q[0], q[1], 1) || !inCity(q[0], q[1]) || !openGround(q[0], q[1]) ? [x, y] : q);
  }
  out.push(pts[pts.length - 1]);
  // (a drifted way that would cut a corner of anything walks the streets' middles instead)
  for (let i = 1; i < out.length; i++) if (!clear(out[i - 1][0], out[i - 1][1], out[i][0], out[i][1], 0.25)) return pts;
  return out;
}

/** the drifts a walker keeps to (a few, so the ways drifted are few and kept: ROUTES) */
const DRIFTS = [-STANDIN.drift, -STANDIN.drift / 2, 0, STANDIN.drift / 2, STANDIN.drift];
/** @type {Map<string, Array<[number, number]>>} */
const ROUTES = new Map();
/** the walk between two points as walked: the streets' way, drifted d @param {[number, number]} p @param {[number, number]} q @param {number} d */
function routeOf(p, q, d) {
  const k = `${p[0]},${p[1]}|${q[0]},${q[1]}|${d}`; let r = ROUTES.get(k);
  if (!r) ROUTES.set(k, (r = drifted(pathOf(p, q).pts, d)));
  return r;
}
/** the stations' slots: each station's places to stand, `cap` of them (STATIONS), the station's own spot first, then
 *  three tiles along the screen's row each way (npcs.js apart: told apart by a tap), all 2+ tiles off every door, clear of
 *  every footprint and the Basin, in the city (on the quay's boards out there), and joined to a street. slot: { x, y,
 *  st: its station's index, place, act } */
function buildSlots() {
  const OFF = [[0, 0], [3, -3], [-3, 3], [0, 6], [6, 0], [0, -6], [-6, 0], [6, -6], [-6, 6], [3, 3], [-3, -3]];
  /** @type {Array<{ x: number, y: number, st: number, place: string, act: string }>} */ const out = [];
  STATIONS.forEach((s, st) => {
    const mine = [];
    for (const [ox, oy] of OFF) {
      if (mine.length >= s.cap) break;
      const x = s.x + ox + 0.5, y = s.y + oy + 0.5, q = { x, y };
      if (!inCity(x, y) || inSolid(x, y, 0.75) || !openGround(x, y) || nearDoor(x, y, 2) || !attach(x, y)) continue;
      if (!mine.every((o) => apart(o, q)) || out.some((o) => dist(o.x, o.y, x, y) < 2)) continue;
      mine.push(q); out.push({ x, y, st, place: s.place, act: s.act });
    }
  });
  return Object.freeze(out);
}
/** where the coach sets a stand-in down and takes one up: by the coach stand, on the Basin's flags */
export const COACH_STEP = Object.freeze({ x: 219.5, y: 220.5 });
/** where a stand-in with no free station to go to stands about a while instead: the middle of each street between two
 *  crossings, inside the walls, off the Basin's square (it has its own crowd) and away from every door */
function buildWander() {
  /** @type {Array<[number, number]>} */ const out = [];
  for (const [a, b, w] of WALK.edges) {
    const [ax, ay] = WALK.nodes[a], [bx, by] = WALK.nodes[b], x = (ax + bx) / 2, y = (ay + by) / 2;
    if (w >= 12 && x > WX0 + 4 && x < WX1 - 4 && y > WY0 + 4 && y < WY1 - 4 && dist(x, y, BASIN.x, BASIN.y) > BASIN.plaza + 4 && !nearDoor(x, y, 4)) out.push([x, y]);
  }
  return out;
}
// the ground's pieces, worked out the first time a crowd is made (not when the sim loads: raid.js imports the roster)
/** @type {ReturnType<typeof buildWalk>} */ let WALK;
/** @type {ReadonlyArray<{ x: number, y: number, st: number, place: string, act: string }>} */ let SLOTS;
/** @type {Record<string, number[]>} */ let SLOTS_AT;
/** @type {Set<number>} */ let RIM;
/** @type {Array<[number, number]>} */ let WANDER;
function ready() {
  if (WALK) return;
  WALK = buildWalk(); SLOTS = buildSlots(); SLOTS_AT = {};
  SLOTS.forEach((s, i) => (SLOTS_AT[s.place] ||= []).push(i));
  RIM = new Set(SLOTS.map((s, i) => (s.place === 'dry_basin' ? i : -1)).filter((i) => i >= 0));
  WANDER = buildWander();
}
/** the stations' slots (buildSlots), for the tests and the tools */
export const slotsOf = () => { ready(); return SLOTS; };
/** the ways in and out: the coach, and each open gate (its tile inside, the gate, and STANDIN.outside tiles out on its
 *  road, behind the wall); the Canal Gate is shut and the breach goes only to the quay */
const WAYS = (() => {
  /** @type {Record<string, { id: string, pts: Array<[number, number]> }>} */ const w = { coach: { id: 'coach', pts: [[COACH_STEP.x, COACH_STEP.y]] } };
  for (const g of GATES) {
    if (!g.land) continue;
    const o = STANDIN.outside, out = g.side === 'w' ? [g.x - o, g.y] : g.side === 'e' ? [g.x + o, g.y] : g.side === 'n' ? [g.x, g.y - o] : [g.x, g.y + o];
    w[g.land] = { id: g.id, pts: [/** @type {[number, number]} */ ([g.inside[0], g.inside[1]]), [g.x, g.y], /** @type {[number, number]} */ (out)] };
  }
  return w;
})();
/** a land's way in: its gate, or the coach (the Vale's and the Fens' come by the Quarry road or the coach) */
const homeWay = (/** @type {string} */ home) => WAYS[home] || (home === 'vale' ? WAYS.reach : WAYS.coach);

// what each manner likes to stop at (by place), and how much
const LIKES = /** @type {Record<Manner, Record<string, number>>} */ ({
  early: { lamphall: 5, coach_stand: 3, mint_forge: 3, chandlery: 3, muster_yard: 2, dry_basin: 1, exchange: 1, hospice: 1 },
  bowl: { bowl_office: 5, exchange: 3, dry_basin: 2, mint_forge: 2, hospice: 1, muster_yard: 1, chandlery: 1, lamphall: 1 },
  raider: { muster_yard: 6, mint_forge: 3, hospice: 2, exchange: 2, lamphall: 2, dry_basin: 2, chandlery: 1 },
  sitter: { dry_basin: 5, palace_rooms: 3, grand_archive: 3, long_quay: 3, aqueduct_street: 2, lamphall: 1, exchange: 1 },
});
// who's about at each part of the day, by manner (× 2 at a stand-in's own regular part)
const WHEN = /** @type {Record<Manner, number[]>} */ ({ early: [3, 2, 1, 0.3], bowl: [0.6, 2.5, 2, 0.5], raider: [1, 2, 2.5, 1.5], sitter: [0.8, 1.5, 2, 2.5] });
const EMOTES = ['wave', 'bow', 'cheer', 'point', 'shrug'];

const hashId = (/** @type {string} */ s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
/** a position-stable draw in [0, 1) from (a, b, c) */
const h3 = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ c) => {
  let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 974634679);
  h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296;
};
const ID_HASH = ROSTER.map((r) => hashId(r.id));

/** @typedef {{ a: number, b: number, kind: 'walk', pts: Array<[number, number]>, cum: number[] } | { a: number, b: number, kind: 'stay', x: number, y: number, slot: number, act: string }} Leg */

/**
 * the crowd: everything about the stand-ins as a pure function of (seed, t)
 * @param {number} [seed] the roster's seed (STANDIN_SEED) @param {{ count?: number }} [opts] count: everyone's parts held
 *   at that many (?dev&standins=N, for figperf)
 */
export function createStandins(seed = STANDIN_SEED, { count } = {}) {
  ready();
  const S = seed >>> 0, held = Number.isFinite(count) ? Math.max(0, Math.min(ROSTER.length, Math.floor(/** @type {number} */ (count)))) : -1;
  const rngOf = (/** @type {number} */ salt, /** @type {number} */ P) => mulberry32(streamSeed((S ^ Math.imul(P + 1, 0x9e3779b1) ^ salt) >>> 0, STREAM.STANDINS));
  /** @type {Map<number, number[]>} */ const sets = new Map();
  /** the roster indices in the city in absolute part P (floor(t / PART_S)), in roster order @param {number} P */
  function setOf(P) {
    const hit = sets.get(P); if (hit) return hit;
    const part = ((P % 4) + 4) % 4, n = held >= 0 ? held : STANDIN.counts[part], rng = rngOf(0x5e7, P);
    const w = ROSTER.map((r, i) => WHEN[r.manner][part] * ((ID_HASH[i] & 3) === part ? 2 : 1));
    const pick = new Set(), left = ROSTER.map((_, i) => i);
    for (let k = 0; k < n && left.length; k++) {
      let tot = 0; for (const i of left) tot += w[i];
      let r = rng() * tot, j = 0;
      for (; j < left.length - 1; j++) { r -= w[left[j]]; if (r < 0) break; }
      pick.add(left[j]); left.splice(j, 1);
    }
    const out = ROSTER.map((_, i) => i).filter((i) => pick.has(i));
    if (sets.size > 8) sets.delete(/** @type {number} */ (sets.keys().next().value));
    sets.set(P, out); return out;
  }
  /** the stand-ins in the city in parts P and P + 1 both, and the slot each ends P in and starts P + 1 in: e, the s it
   *  holds it before the turn; s, after. A function of P alone, so both parts' routines agree @param {number} P */
  function endsOf(P) {
    const next = new Set(setOf(P + 1)), rng = rngOf(0xe4d, P), taken = new Set(), out = new Map();
    let rim = 0;
    for (const i of setOf(P)) {
      if (!next.has(i)) continue;
      const likes = LIKES[ROSTER[i].manner];
      let slot = -1;
      for (let k = 0; k < 6 && slot < 0; k++) {
        const place = pickPlace(rng, likes, ''), free = (SLOTS_AT[place] || []).filter((q) => !taken.has(q) && !(RIM.has(q) && rim >= STANDIN.rim));
        if (free.length) slot = free[Math.floor(rng() * free.length)];
      }
      if (slot < 0) slot = SLOTS.findIndex((_, q) => !taken.has(q) && !RIM.has(q));
      if (slot < 0) continue;                                      // (no seat left: it leaves and comes back)
      taken.add(slot); if (RIM.has(slot)) rim++;
      out.set(i, { slot, e: span(rng, STANDIN.hold), s: span(rng, STANDIN.hold) });
    }
    return out;
  }
  /** @type {Map<number, { P: number, people: Array<{ i: number, legs: Leg[] }> }>} */ const plans = new Map();
  /** every stand-in's routine through part P: legs (walk or stay) from when it comes in (or is there at the turn) to
   *  when it's gone (or holds its seat over the turn) @param {number} P */
  function planOf(P) {
    const hit = plans.get(P); if (hit) return hit;
    const t0 = P * PART_S, t1 = t0 + PART_S, ins = endsOf(P - 1), outs = endsOf(P);
    /** @type {number[][][]} */ const res = SLOTS.map(() => []);   // slot → [a, b] held
    /** @type {number[][]} */ const rimRes = [];
    const free = (/** @type {number} */ q, /** @type {number} */ a, /** @type {number} */ b) => res[q].every(([x, y]) => b + 1 <= x || a >= y + 1)
      && (!RIM.has(q) || rimRes.filter(([x, y]) => !(b <= x || a >= y)).length < STANDIN.rim);
    const hold = (/** @type {number} */ q, /** @type {number} */ a, /** @type {number} */ b) => { res[q].push([a, b]); if (RIM.has(q)) rimRes.push([a, b]); };
    for (const i of setOf(P)) { const I = ins.get(i), O = outs.get(i); if (I) hold(I.slot, t0, t0 + I.s); if (O) hold(O.slot, t1 - O.e, t1); }
    const people = [];
    for (const i of setOf(P)) {
      const R = ROSTER[i], rng = rngOf(ID_HASH[i], P), likes = LIKES[R.manner], drift = DRIFTS[Math.floor(rng() * DRIFTS.length)];
      /** @type {Leg[]} */ const legs = [];
      const len = (/** @type {Array<[number, number]>} */ pts) => { let L = 0; for (let k = 1; k < pts.length; k++) L += dist(pts[k - 1][0], pts[k - 1][1], pts[k][0], pts[k][1]); return L; };
      /** its walk between two points: the streets' way, drifted its own way across them @param {[number, number]} p @param {[number, number]} q */
      const route = (p, q) => routeOf(p, q, drift);
      const secs = (/** @type {[number, number]} */ p, /** @type {[number, number]} */ q) => len(route(p, q)) / STANDIN.speed;
      /** a walk along pts (as walked) from a, at a stroll; when it ends */
      const walk = (/** @type {Array<[number, number]>} */ pts, /** @type {number} */ a) => {
        const cum = [0]; for (let k = 1; k < pts.length; k++) cum.push(cum[k - 1] + dist(pts[k - 1][0], pts[k - 1][1], pts[k][0], pts[k][1]));
        const b = a + cum[cum.length - 1] / STANDIN.speed; if (b > a) legs.push({ a, b, kind: 'walk', pts, cum }); return b;
      };
      const stay = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ a, /** @type {number} */ b, slot = -1) => { if (b > a) legs.push({ a, b, kind: 'stay', x, y, slot, act: slot >= 0 ? SLOTS[slot].act : 'stand' }); return b; };
      // in: holding its seat from the turn, or by its way (a gate's road, or the coach) a little after it
      const I = ins.get(i), O = outs.get(i);
      /** @type {[number, number]} */ let at; let t, place = '';
      if (I) { const q = SLOTS[I.slot]; at = [q.x, q.y]; t = stay(q.x, q.y, t0, t0 + I.s, I.slot); place = q.place; }
      else {
        const way = rng() < 0.5 ? WAYS.coach : homeWay(R.home), come = t0 + rng() * STANDIN.arrive;
        at = way.pts[0];
        t = way.pts.length === 1 ? come : walk([way.pts[2], way.pts[1], way.pts[0]], come);   // (through its gate on the road's middle)
      }
      // out: to its seat over the turn, or its way out by its part's end
      /** @type {[number, number]} */ let fin; let by; /** @type {Array<[number, number]>} */ let beyond = [];
      if (O) { const q = SLOTS[O.slot]; fin = [q.x, q.y]; by = t1 - O.e; }
      else {
        const way = rng() < 0.5 ? WAYS.coach : homeWay(R.home), gone = t1 - span(rng, STANDIN.leave);
        fin = way.pts[0];
        if (way.pts.length > 1) beyond = [way.pts[0], way.pts[1], way.pts[2]];
        by = gone - len(beyond) / STANDIN.speed;
      }
      // the stops between: a station its manner likes, a free slot there, as long as it can still make its way out
      for (let guard = 0; guard < 40; guard++) {
        let made = false;
        for (let k = 0; k < 5 && !made; k++) {
          const P2 = pickPlace(rng, likes, place), opts = SLOTS_AT[P2] || [];
          if (!opts.length) continue;
          const q = opts[Math.floor(rng() * opts.length)], spot = /** @type {[number, number]} */ ([SLOTS[q].x, SLOTS[q].y]);
          const there = t + secs(at, spot), back = secs(spot, fin);
          let d = span(rng, STANDIN.dwell);
          if (there + d + back > by) d = by - back - there;
          if (d < STANDIN.dwell[0] || !free(q, there, there + d)) continue;
          hold(q, there, there + d);
          walk(route(at, spot), t); t = stay(spot[0], spot[1], there, there + d, q); at = spot; place = SLOTS[q].place; made = true;
        }
        if (!made) {                                               // (nowhere free to go: a stroll to a street nearby, and a while stood there)
          const near = WANDER.filter((w) => dist(w[0], w[1], at[0], at[1]) < 70), w = near.length ? near[Math.floor(rng() * near.length)] : null;
          if (!w) break;
          const spot = /** @type {[number, number]} */ ([w[0] + drift, w[1] - drift]), there = t + secs(at, spot), back = secs(spot, fin);
          const d = Math.min(span(rng, STANDIN.wander), by - back - there);
          if (d < STANDIN.wander[0]) break;
          walk(route(at, spot), t); t = stay(spot[0], spot[1], there, there + d); at = spot; place = '';
        }
      }
      // the way out, timed to arrive just when it must; the time over spent where its last stop meets the street
      const way = route(at, fin), late = Math.max(t, by - len(way) / STANDIN.speed);
      if (late > t + 0.5 && way.length > 2) {
        const stop = way[1], first = dist(way[0][0], way[0][1], stop[0], stop[1]) / STANDIN.speed;
        walk([way[0], stop], t); stay(stop[0], stop[1], t + first, late + first); walk(way.slice(1), late + first);
      } else walk(way, late);
      const end = late + len(way) / STANDIN.speed;
      if (O) stay(fin[0], fin[1], end, t1, O.slot);
      else if (beyond.length) walk(beyond, end);
      people.push({ i, legs });
    }
    const plan = { P, people };
    if (plans.size > 4) plans.delete(/** @type {number} */ (plans.keys().next().value));
    plans.set(P, plan); return plan;
  }
  /** where a routine has its stand-in at t: null when it isn't in the city @param {Leg[]} legs @param {number} t */
  function posOn(legs, t) {
    if (!legs.length || t < legs[0].a || t >= legs[legs.length - 1].b) return null;
    let lo = 0, hi = legs.length - 1;
    while (lo < hi) { const m = (lo + hi + 1) >> 1; if (legs[m].a <= t) lo = m; else hi = m - 1; }
    const L = legs[lo];
    if (L.kind === 'stay') return { x: L.x, y: L.y, moving: false, act: L.act, slot: L.slot, fx: 0, fy: 0 };
    const tot = L.cum[L.cum.length - 1], s = L.b > L.a ? ((t - L.a) / (L.b - L.a)) * tot : tot;
    let k = 1; while (k < L.cum.length - 1 && L.cum[k] < s) k++;
    const [ax, ay] = L.pts[k - 1], [bx, by] = L.pts[k], seg = L.cum[k] - L.cum[k - 1], u = seg > 0 ? Math.max(0, Math.min(1, (s - L.cum[k - 1]) / seg)) : 1;
    return { x: ax + (bx - ax) * u, y: ay + (by - ay) * u, moving: true, act: 'walk', slot: -1, fx: bx - ax, fy: by - ay };
  }
  /** roster index → its legs in the part holding t @param {number} t */
  const legsAt = (t) => {
    const P = Math.floor(t / PART_S), m = new Map();
    for (const p of planOf(P).people) m.set(p.i, p.legs);
    // (the last part's leavers still on their way out, into this one's first minute: one routine a stand-in, the one that has it here now)
    if (t - P * PART_S < STANDIN.leave[1] + 1) for (const p of planOf(P - 1).people) if (posOn(p.legs, t) && !(m.has(p.i) && posOn(m.get(p.i), t))) m.set(p.i, p.legs);
    return m;
  };

  /** everyone in the city at t, where they are (and were at t − dt, for the renderer's interpolation)
   * @param {number} t state.t @param {number} [dt] the tick (core.js TICK_DT) */
  function at(t, dt = 0.05) {
    const day = Math.floor(t / DAY_S), before = dt > 0 ? legsAt(t - dt) : null, out = [];
    for (const [i, legs] of legsAt(t)) {
      const q = posOn(legs, t); if (!q) continue;
      const R = ROSTER[i], pl = before && before.get(i), was = pl ? posOn(pl, t - dt) : null;
      let fx = q.fx, fy = q.fy;
      if (!q.moving) {                                             // standing: towards its station's door; sat on the rim, out from the Basin
        const s = q.slot >= 0 ? SLOTS[q.slot] : null, pl2 = s ? PLACES.find((p) => p.id === s.place) : null;
        if (s && s.place === 'dry_basin') { fx = q.x - BASIN.x; fy = q.y - BASIN.y; }
        else if (pl2 && pl2.door) { fx = pl2.door[0] + 0.5 - q.x; fy = pl2.door[1] + 0.5 - q.y; }
        else { fx = 1; fy = 1; }
      }
      // an emote now and then while it stands (presentation only: a chip over the name for 2 s), from the stand-in and the minute
      const m = Math.floor(t / 60), e = h3(ID_HASH[i], m, S), from = m * 60 + h3(ID_HASH[i], m, S + 1) * 55;
      const emote = !q.moving && e < 0.12 && t >= from && t < from + 2 ? EMOTES[Math.floor(h3(ID_HASH[i], m, S + 2) * EMOTES.length)] : '';
      const st = q.slot >= 0 ? SLOTS[q.slot] : null;
      out.push({ id: R.id, name: R.name, cls: R.cls, level: levelOf(i, day), x: q.x, y: q.y, px: was ? was.x : q.x, py: was ? was.y : q.y,
        moving: q.moving, fx, fy, act: q.act, station: st ? STATIONS[st.st].id : '', place: st ? st.place : '', emote, company: R.company, standin: true });
    }
    return out;
  }
  /** a stand-in's level on a game day: up its band a step every few days, the same face a little stronger each time it comes back
   * @param {number} i @param {number} day */
  function levelOf(i, day) { const R = ROSTER[i], pace = 3 + (ID_HASH[i] % 6); return Math.min(R.band[1], R.band[0] + Math.floor(Math.max(0, day) / pace)); }

  // ── lines ──
  /** @type {Map<number, Array<{ k: number, at: number, i: number, line: number, about: number }>>} */ const blocks = new Map();
  const EVERY = STANDIN.line.every, PER = PART_S / EVERY;
  /** line k's moment: 45 s apart ± 7.5 @param {number} k */
  const momentOf = (k) => k * EVERY + (h3(k, S, 0x11e) - 0.5) * 2 * STANDIN.line.jitter;
  /** the lines of block P (k from P × 20): who says which, none twice in a block, each where its line is for @param {number} P */
  function blockOf(P) {
    const hit = blocks.get(P); if (hit) return hit;
    const rng = rngOf(0x11e5, P), used = new Set(), out = [];
    for (let k = P * PER; k < (P + 1) * PER; k++) {
      const tl = momentOf(k); if (tl <= 0) continue;
      const part = partOf(tl), when = PARTS[part], legs = legsAt(tl);
      /** @type {Array<[number, number, number]>} */ const pairs = [];   // [speaker, line, weight]
      /** @type {number[]} */ const walkers = [];
      for (const [i, L] of legs) {
        const q = posOn(L, tl); if (!q) continue;
        if (q.moving) { walkers.push(i); continue; }
        const place = q.slot >= 0 ? SLOTS[q.slot].place : '';
        LINES.forEach((ln, j) => { if (ln.when === 'ring' || (ln.when && ln.when !== when) || used.has(j)) return; if (ln.where === place) pairs.push([i, j, 3]); else if (ln.where === 'any') pairs.push([i, j, 1]); });
      }
      if (!pairs.length) for (const i of walkers) LINES.forEach((ln, j) => { if (ln.where === 'any' && !ln.when) pairs.push([i, j, 1]); });
      if (!pairs.length) continue;
      let tot = 0; for (const p of pairs) tot += p[2];
      let r = rng() * tot, pick = pairs[pairs.length - 1];
      for (const p of pairs) { r -= p[2]; if (r < 0) { pick = p; break; } }
      used.add(pick[1]);
      const others = [...legs.keys()].filter((i) => i !== pick[0] && posOn(/** @type {Leg[]} */ (legs.get(i)), tl));
      const about = LINES[pick[1]].name && others.length ? others[Math.floor(rng() * others.length)] : -1;
      if (LINES[pick[1]].name && about < 0) continue;
      out.push({ k, at: tl, i: pick[0], line: pick[1], about });
    }
    if (blocks.size > 4) blocks.delete(/** @type {number} */ (blocks.keys().next().value));
    blocks.set(P, out); return out;
  }
  /** a line as said: while a region boss's window is on, now and then its line in place of the block's (pure of k)
   * @param {{ k: number, at: number, i: number, line: number, about: number }} b @param {{ ring?: string | null }} ctx */
  function sayOf(b, ctx) {
    const ring = ctx && ctx.ring ? LINES.findIndex((l) => l.when === 'ring' && l.ring === ctx.ring) : -1;
    const line = ring >= 0 && b.k % 10 === 3 ? ring : b.line;   // (twice a window's quarter hour, about)
    return { id: ROSTER[b.i].id, line: LINES[line].id, about: LINES[line].name && b.about >= 0 ? ROSTER[b.about].id : null, at: b.at };
  }
  /** the lines that start in (t0, t1], in order @param {number} t0 @param {number} t1 @param {{ ring?: string | null }} [ctx] */
  function says(t0, t1, ctx = {}) {
    const out = [], J = STANDIN.line.jitter;
    for (let P = Math.floor((t0 - J) / PART_S); P <= Math.floor((t1 + J) / PART_S); P++) for (const b of blockOf(P)) if (b.at > t0 && b.at <= t1) out.push(sayOf(b, ctx));
    return out.sort((a, b) => a.at - b.at);
  }
  /** the line being said at t (its bubble), or null @param {number} t @param {{ ring?: string | null }} [ctx] */
  function lineAt(t, ctx = {}) { const s = says(t - STANDIN.line.bubble, t + 1e-9, ctx); return s.length ? s[s.length - 1] : null; }

  /** who's in the city in t's part (roster ids) @param {number} t */
  const inTown = (t) => setOf(Math.floor(t / PART_S)).map((i) => ROSTER[i].id);
  /** a stand-in's hero at t, made as the Bowl's rivals are (rivals.js makeRival): its class and look, its level on that
   *  day, its kit at the grade its level would carry (Seasoned, Hardened from 30, Champion from 50) and a Rare or two from
   *  35; its company as the indicator's data. Never a party member, never the player's
   * @param {string} id @param {number} t */
  function hero(id, t) {
    const R = rosterOf(id); if (!R) return null;
    const i = /** @type {number} */ (BY_ID.get(id)), level = levelOf(i, Math.floor(t / DAY_S));
    const grade = level >= 50 ? 'champion' : level >= 30 ? 'hardened' : 'seasoned';
    const m = /** @type {any} */ (makeRival({ id: `standin:${id}`, name: R.name, cls: R.cls, level, grade, manner: 'balanced', actor: R.look === 'barbarian' ? 'hero_barbarian' : undefined, appearance: lookOf(id) }));
    const rares = (level >= 60 ? 2 : level >= 35 ? 1 : 0), slots = Object.keys(m.gear).filter((k) => m.gear[k]);
    for (let r = 0; r < rares && r < slots.length; r++) {
      const slot = slots[(ID_HASH[i] + r * 3) % slots.length], it = m.gear[slot], n = makeItem(it.base, it.ilv, 'rare', { uid: it.uid }); if (it.up) n.up = it.up;
      m.gear[slot] = n;
    }
    if (m.gear.weapon && isTwoHanded(m.gear.weapon)) m.gear.off = null;
    m.standin = true; m.rival = false;
    m.company = R.company.map((c, k) => ({ ...c, level: Math.max(1, level - 1 - ((ID_HASH[i] >> (k * 3)) & 3)) }));
    return m;
  }
  /** may this stand-in take a raid seat now (plan §8: in the roster, in the city at t, within STANDIN.invite tiles of
   *  `p`)? '' when it may, else the refusal @param {number} t @param {string} id @param {{ x: number, y: number }} p */
  function invite(t, id, p) {
    const R = rosterOf(id); if (!R) return 'Nobody by that name here';
    const me = at(t, 0).find((s) => s.id === id);
    if (!me) return `${R.name} has left the city`;
    if (dist(me.x, me.y, p.x, p.y) > STANDIN.invite) return `Walk over to ${R.name} first`;
    return '';
  }
  return { at, says, lineAt, inTown, hero, invite, setOf: (/** @type {number} */ P) => setOf(P).map((i) => ROSTER[i].id), levelOf: (/** @type {string} */ id, /** @type {number} */ t) => (BY_ID.has(id) ? levelOf(/** @type {number} */ (BY_ID.get(id)), Math.floor(t / DAY_S)) : 0) };
}
/** a draw in [lo, hi] @param {() => number} rng @param {readonly number[]} r */
function span(rng, r) { return r[0] + rng() * (r[1] - r[0]); }
/** a place by its weight in `likes`, not `not` (the one it stands at) @param {() => number} rng @param {Record<string, number>} likes @param {string} not */
function pickPlace(rng, likes, not) {
  let tot = 0; for (const [p, w] of Object.entries(likes)) if (p !== not) tot += w;
  let r = rng() * tot;
  for (const [p, w] of Object.entries(likes)) { if (p === not) continue; r -= w; if (r < 0) return p; }
  return Object.keys(likes).find((p) => p !== not) || not;
}
/** a stand-in's face: its own, the same in the city, a raid seat and the inspect sheet @param {string} id */
export const lookOf = (id) => drawAppearance(STREAM.STANDINS, id);

// the plan's names, on the default crowd (the game's seed)
/** @type {ReturnType<typeof createStandins> | null} */ let CROWD = null;
const crowd = () => (CROWD ||= createStandins());
/** who's in the city at t (roster ids) @param {number} t */
export const inTownAt = (t) => crowd().inTown(t);
/** everyone in the city at t, where @param {number} t @param {number} [dt] */
export const standinsAt = (t, dt) => crowd().at(t, dt);
/** the line being said at t @param {number} t @param {{ ring?: string | null }} [ctx] */
export const lineAt = (t, ctx) => crowd().lineAt(t, ctx);
