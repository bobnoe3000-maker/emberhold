// @ts-check
// quests.js — quests (quest-lore-system §3–5, §10). Headless: a quest's state, its objectives
// counted from the sim's own events, and its rewards, paid by the sim's own rules. Titles and
// journal text live in content/quests/*.json; the sim keeps its own table of what counts and what
// pays (it can't read JSON files, and must not trust the client's) and a test keeps the two in step.
// Quests made rather than written (the Lantern Guild's board jobs, board.js) come in through
// `extraDef`: a pure function of the id, so the save keeps only ids and counters.
//
// States: 0 available · 1 active · 2 ready (objectives done: go back to the giver) · 3 done;
// −1 locked (its gates fail). Kept per quest in state.quests[id] = { st, step, n } (n: one counter
// per objective of the current step).
//
// Written quests are taken and handed in in conversation: the Ink tags `# quest: accept <id>` and
// `# quest: turnin <id>` arrive as dialogueEffect commands and count only while talking to that
// quest's giver, and only from the right state. Board jobs are taken and handed in at the board
// (board.js). Nothing else grants a quest's rewards: begin() and finish() are the only ways in.
// Commands: track { id | null } · questAbandon { id } (not chapters).
// Events: 'questChanged' { id, state, step, progress } · 'questAccepted' { id } · 'questReward' { id, xp, gold } · 'questTracked' { id }.
// Objective types (quest-lore-system §4.3), each counted in its site:
//   waves   waves cleared (hall: only in a floor's stairs-down hall; floor: on that floor or deeper)
//   loot    chests opened, anywhere in the site (the owner, 2026-11-21: "open 2 chests on any level … to promote
//           exploration": a chest quest names no floor; its Journal says where they're likeliest)
//   elites  elites slain (floor: on that floor or deeper, v1.49)
//   reach   the deepest floor reached (count = the floor, 1 = the first), going down after taking it
//   fragment  Chronicle fragments found (lore.js 'fragmentFound')
//   boss      a named boss put down in its site (battle.js 'bossDown'); one who already fell counts on accept
//   camp      a spawn point on the overland cleared (camps.js, battle.js 'campCleared'), each clear counted
// Chapters and chains (M5): `after` names the quests that must be done first; `turnin` names who takes
// it in (default: its giver); `reveal` names hidden sites its hand-in reveals (sites.js). A found
// companion's chain (Brannoc's) is given and taken in by him (`companion`: only while he's with you, in
// the party or on the bench, talked to from either: npcs.js); `rewards.item` is an heirloom (items.js HEIRLOOMS) paid into the bag.
// (v1.154; the owner, 2026-11-26: "I dont want this for any quest nor should any companion be required for a quest to
// complete") A companion gives or takes in only that companion's own chain: chapters and trials are a townsperson's, so
// none waits on who's in the party (test/questgivers.test.mjs). (v1.155; the owner: "move the companion chains to
// townspeople too") Nor their own chains: Brannoc's is Osric Hale's (the Watch), Wren's Dace Pike's (who writes down what
// everyone owes), Tamsin's Haldor's (the smith); every quest is a townsperson's, the companion or no.
// A class trial (`trial`: the class) is offered while someone of that class in the company (party or
// bench) is level 6 or more and the company hasn't done it; handed in, it teaches that class its
// level-6 ability (state.trials, skills.js), every member of the class, for good. (M8, slice 9) A second trial
// (`trialLv: 12`) teaches the level-12 one, in the Fens: offered once someone of the class is 12 and the class's
// first trial is done; it sets state.trials[cls + '12'] (skills.js trialKey). (v1.54) A third (`trialLv: 24`) in the Reach
// teaches the level-24 one: offered once someone of the class is 24 and its 12 is done; state.trials[cls + '24'].

import { gainXp, levelShare } from './party.js';
import { FRAGMENTS } from './lore.js';
import { NPCS } from './npcs.js';
import { SITES, climbs } from './sites.js';
import { CAMP_BY } from './camps.js';
import { trialKey } from './skills.js';
import { modeOfWorld } from './modes.js';
import { gateFor } from './city.js';

export const QS = { LOCKED: -1, AVAILABLE: 0, ACTIVE: 1, READY: 2, DONE: 3 };
// What a quest pays in XP (GDD §9 v1.39; the owner, 2026-10-05, with the slower curve): a share of a level, at the level
// the quest is written for (rewards.lv), or a member's own if they're under it. So a chapter is about half a level to
// whoever it was meant for, an underlevelled companion catches up, and an old errand doesn't hand a high-level company
// a third of its level. (They were fixed numbers sized for the old curve: a chapter fell from ~25 % to ~3 % of a level.)
/** @param {{ share?: number, lv?: number }} r @param {number} level the member's */
export const questXp = (r, level) => levelShare(Math.min(level, r.lv), r.share);
// (M8, Act II) two more kinds: `meet` (a conversation opened with `npc`: in a town of `region`, or in a dungeon at `site`)
// and `cages` (full lantern-cages broken at `site`, lamps.js); `loot` can want a floor too
/** @typedef {{ type: 'waves' | 'loot' | 'elites' | 'reach' | 'fragment' | 'boss' | 'meet' | 'cages' | 'camp', site?: string, count: number, hall?: boolean, floor?: number, boss?: string, npc?: string, region?: string, camp?: string }} Objective */
/** @typedef {{ kind: string, giver: string, region: string, level: [number, number], steps: { id: string, objectives: Objective[] }[], rewards: { share?: number, lv?: number, xp?: number, gold: number, item?: string }, turnin?: string, after?: string[], reveal?: string[], companion?: string, trial?: string, trialLv?: number }} QuestDef */
/** @type {Record<string, QuestDef>} */
export const QUESTS = {
  vale_long_way_round: {
    kind: 'errand', giver: 'maudry_fenn', region: 'vale', level: [1, 9],
    steps: [{ id: 'barrows', objectives: [{ type: 'waves', site: 'barrows', count: 4, floor: 2 }, { type: 'loot', site: 'barrows', count: 1 }] }],   // (v1.49: among the dead, the Long Gallery; the Barrow Mouth is the Redhand's)
    rewards: { share: 0.25, lv: 2, gold: 40 },
  },
  vale_captains_ledger: {                            // Osric's bounty (world doc §5, v1.6): the bright-eyed ones lead every fifth wave
    kind: 'bounty', giver: 'osric_hale', region: 'vale', level: [2, 9],
    steps: [{ id: 'barrows', objectives: [{ type: 'elites', site: 'barrows', count: 3, floor: 2 }] }],   // (v1.49: the dead's, on the second floor or deeper)
    rewards: { share: 0.3, lv: 3, gold: 60 },
  },
  // (v1.49) Tobin Hask's errand at the barrow mouth (world doc v1.33 §3.1): the Quartermaster still issues, and the Long
  // Gallery's dead keep standing up whole; put him down
  tobin_last_chit: {
    kind: 'errand', giver: 'tobin_hask', region: 'vale', level: [3, 30],
    steps: [{ id: 'muster', objectives: [{ type: 'boss', site: 'barrows', boss: 'quartermaster', count: 1 }] }],
    rewards: { share: 0.3, lv: 3, gold: 60 },
  },
  vale_first_page: {                                 // Sister Ilse's errand (world doc §7, v1.6): bring her the first line of the Vale's Chronicle
    kind: 'errand', giver: 'sister_ilse', region: 'vale', level: [1, 9],
    steps: [{ id: 'barrows', objectives: [{ type: 'fragment', site: 'barrows', count: 1 }] }],
    rewards: { share: 0.2, lv: 1, gold: 25 },
  },
  vale_bramble: {                                    // Col's errand (world doc §3.1 v1.39, GDD §10.3): the Spit's goblins have his cow
    kind: 'errand', giver: 'col', region: 'vale', level: [2, 30],
    steps: [{ id: 'spit', objectives: [{ type: 'camp', camp: 'vale_spit', count: 1 }] }],
    rewards: { share: 0.25, lv: 2, gold: 35 },
  },
  vale_the_ditch: {                                  // Jory's errand (world doc §3.1 v1.39, GDD §10.3): the rats in the palisade bank
    kind: 'errand', giver: 'jory', region: 'vale', level: [1, 30],
    steps: [{ id: 'burrow', objectives: [{ type: 'camp', camp: 'vale_ditch', count: 1 }] }],
    rewards: { share: 0.2, lv: 1, gold: 20 },
  },
  vale_hens_under_the_hill: {                        // Hedda's errand (world doc §5, v1.19): the goblins have her hens; tell their chief
    kind: 'errand', giver: 'hedda', region: 'vale', level: [4, 30],   // (v1.48: Old Skarn sells them to the Redhand in the Keep's bailey)
    steps: [{ id: 'bailey', objectives: [{ type: 'boss', site: 'wickham_keep', boss: 'goblin_chief', count: 1 }] }],
    rewards: { share: 0.3, lv: 5, gold: 70 },   // (2026-11-02: Old Skarn at 5, the Keep Yard, floor 1's hall a level up)
  },
  // Act I, Smoke over the Vale (world doc §6, v1.7; docs/m5-plan.md §4): the Redhand's dig at the barrow mouth for
  // Maudry (v1.48: it was the Tithe Mill), then Wickham Keep and Captain Garrow for Osric, then the Sunken Chapel, where
  // the Robed Stranger dies with an ember-shard in his fist, which goes to Sister Ilse.
  ch1_smoke_over_the_vale: {
    kind: 'chapter', giver: 'maudry_fenn', turnin: 'osric_hale', region: 'vale', level: [1, 30],
    steps: [{ id: 'barrows', objectives: [{ type: 'waves', site: 'barrows', count: 4, floor: 1 }] }],
    rewards: { share: 0.35, lv: 2, gold: 60 },
  },
  ch1_the_diggers: {
    kind: 'chapter', giver: 'osric_hale', region: 'vale', level: [4, 30], after: ['ch1_smoke_over_the_vale'],
    steps: [{ id: 'keep', objectives: [{ type: 'reach', site: 'wickham_keep', count: 2 }] },   // (2026-11-02: the Old Cellars are the Keep's second floor, its last)
      { id: 'captain', objectives: [{ type: 'boss', site: 'wickham_keep', boss: 'redhand_captain', count: 1 }] }],
    rewards: { share: 0.45, lv: 6, gold: 150 },
  },
  ch1_ember_in_the_fist: {
    kind: 'chapter', giver: 'osric_hale', turnin: 'sister_ilse', region: 'vale', level: [7, 30], after: ['ch1_the_diggers'],
    steps: [{ id: 'chapel', objectives: [{ type: 'boss', site: 'sunken_chapel', boss: 'robed_stranger', count: 1 }] }],
    rewards: { share: 0.55, lv: 8, gold: 200 },
  },
  // (v1.49, world doc v1.33 §6) Act I's fourth: Ilse knows the shard for a spark cut out of one of the bound, and near the
  // bound a spark stirs them; the robed men dug down to the Third Legion's binding under the chapel. Break the Standard's
  // lamp and the legion lies down (and the barrows road opens: road.js, on the Standard's fall).
  ch1_the_standard: {
    kind: 'chapter', giver: 'sister_ilse', region: 'vale', level: [9, 30], after: ['ch1_ember_in_the_fist'],
    steps: [{ id: 'standard', objectives: [{ type: 'boss', site: 'sunken_chapel', boss: 'standard', count: 1 }] }],   // (one who fell before counts: settle)
    rewards: { share: 0.55, lv: 9, gold: 240 },
  },
  // Brannoc's chain, Chains of the Redhand (world doc §5, v1.7; docs/m5-plan.md §5): the debts he owes the
  // Company, the Paymaster's box, and a last stand with the legion that never deserted anything
  brannoc_old_debts: {   // (v1.155: after Garrow's fall, when Brannoc was found, as it opened before it was Osric's)
    kind: 'errand', giver: 'osric_hale', region: 'vale', level: [1, 30], after: ['ch1_the_diggers'],
    steps: [{ id: 'keep', objectives: [{ type: 'elites', site: 'wickham_keep', count: 3 }] }],
    rewards: { share: 0.35, lv: 6, gold: 90 },
  },
  brannoc_paymasters_box: {
    kind: 'errand', giver: 'osric_hale', region: 'vale', level: [1, 30], after: ['brannoc_old_debts'],
    steps: [{ id: 'strongroom', objectives: [{ type: 'loot', site: 'wickham_keep', count: 2 }] }],
    rewards: { share: 0.3, lv: 6, gold: 120 },
  },
  brannoc_standing_down: {
    kind: 'errand', giver: 'osric_hale', region: 'vale', level: [1, 30], after: ['brannoc_paymasters_box'],
    steps: [{ id: 'crypt', objectives: [{ type: 'waves', site: 'sunken_chapel', count: 5, floor: 2 }] }],   // (v1.49: among the bound in the Binding Crypt, any room: the Standard's hall goes quiet once he falls; 2026-11-02: the Chapel's second floor, its last)
    rewards: { share: 0.45, lv: 9, gold: 100, item: 'broken_chain' },
  },
  // the class trials (world doc §5 v1.7; docs/m5-plan.md §6): at level 6, from Thornwick's people
  trial_hold_the_keep_gate: {
    kind: 'trial', giver: 'osric_hale', trial: 'fighter', region: 'vale', level: [1, 30],
    steps: [{ id: 'keep', objectives: [{ type: 'waves', site: 'wickham_keep', count: 8 }] }],
    rewards: { share: 0.3, lv: 6, gold: 60 },
  },
  trial_quiet_feet: {
    kind: 'trial', giver: 'nell_tolley', trial: 'rogue', region: 'vale', level: [1, 30],
    steps: [{ id: 'keep', objectives: [{ type: 'elites', site: 'wickham_keep', count: 3 }] }],
    rewards: { share: 0.3, lv: 6, gold: 60 },
  },
  trial_cold_weather: {
    kind: 'trial', giver: 'hedda', trial: 'mage', region: 'vale', level: [1, 30],
    steps: [{ id: 'chapel', objectives: [{ type: 'waves', site: 'sunken_chapel', count: 6 }] }],
    rewards: { share: 0.3, lv: 6, gold: 60 },
  },
  trial_old_roads: {                                 // (v1.19) Col teaches the hedge-callers' breath (v1.48: on the old road under the Keep)
    kind: 'trial', giver: 'col', trial: 'shaman', region: 'vale', level: [1, 30],
    steps: [{ id: 'keep', objectives: [{ type: 'waves', site: 'wickham_keep', count: 6 }] }],
    rewards: { share: 0.3, lv: 6, gold: 60 },
  },
  trial_last_rites: {
    kind: 'trial', giver: 'sister_ilse', trial: 'cleric', region: 'vale', level: [1, 30],
    steps: [{ id: 'chapel', objectives: [{ type: 'waves', site: 'haddow_crypt', count: 5 }] }],   // (v1.145: the Haddows' names, said in their crypt at 6, the trial's level; it was the Nave's last hall, the Barrows' before that)
    rewards: { share: 0.3, lv: 6, gold: 60 },
  },
  // Act II, The Drowned Abbey (world doc v1.29 §6; docs/m8-plan.md slice 7): Ilse sends the company south to Dace Pike;
  // the Toadking has Wren, who reads his berth-book; the Kindler at the Locks; the Sickpools' cages; Teague at the
  // choir's door; the rolls off the Abbey's lowest floor to Mother Agnes; the Abbess, and back to Ilse with the ledger
  ch2_fog_on_the_canal: {
    kind: 'chapter', giver: 'sister_ilse', turnin: 'dace_pike', region: 'fens', level: [10, 30], after: ['ch1_the_standard'],
    steps: [{ id: 'dace', objectives: [{ type: 'meet', npc: 'dace_pike', region: 'fens', count: 1 }] },
      { id: 'toadking', objectives: [{ type: 'boss', site: 'toadking_mound', boss: 'toadking', count: 1 }] },
      { id: 'wren', objectives: [{ type: 'meet', npc: 'wren', site: 'toadking_mound', count: 1 }] }],
    rewards: { share: 0.35, lv: 12, gold: 220 },
  },
  ch2_the_locks: {
    kind: 'chapter', giver: 'dace_pike', region: 'fens', level: [13, 30], after: ['ch2_fog_on_the_canal'],
    steps: [{ id: 'kindler', objectives: [{ type: 'meet', npc: 'kindler', site: 'canal_locks', count: 1 }] },
      { id: 'sluice', objectives: [{ type: 'waves', site: 'canal_locks', count: 5, hall: true, floor: 1 }] }],
    rewards: { share: 0.4, lv: 14, gold: 260 },
  },
  ch2_the_sickpools: {
    kind: 'chapter', giver: 'pim_rushlight', region: 'fens', level: [15, 30], after: ['ch2_the_locks'],
    steps: [{ id: 'cages', objectives: [{ type: 'cages', site: 'canal_locks', count: 3 }] },   // (v1.48: Vat Seven, the Locks' third floor)
      { id: 'vatwarden', objectives: [{ type: 'boss', site: 'canal_locks', boss: 'vatwarden', count: 1 }] }],   // (v1.49: then the man who fills them)
    rewards: { share: 0.4, lv: 15, gold: 280 },
  },
  ch2_the_bells: {
    kind: 'chapter', giver: 'sister_orla', region: 'fens', level: [16, 30], after: ['ch2_the_sickpools'],
    steps: [{ id: 'teague', objectives: [{ type: 'boss', site: 'drowned_abbey', boss: 'teague', count: 1 }] }],
    rewards: { share: 0.45, lv: 16, gold: 300 },
  },
  ch2_the_rolls: {
    kind: 'chapter', giver: 'sister_orla', turnin: 'mother_agnes', region: 'fens', level: [17, 30], after: ['ch2_the_bells'],
    steps: [{ id: 'choir', objectives: [{ type: 'boss', site: 'drowned_abbey', boss: 'drowned_choir', count: 1 }] },   // (v1.49: caught on the way up, under the Choir)
      { id: 'rolls', objectives: [{ type: 'loot', site: 'drowned_abbey', count: 2 }] }],
    rewards: { share: 0.45, lv: 17, gold: 320 },
  },
  ch2_the_last_office: {
    kind: 'chapter', giver: 'mother_agnes', turnin: 'sister_ilse', region: 'fens', level: [18, 30], after: ['ch2_the_rolls'],
    steps: [{ id: 'abbess', objectives: [{ type: 'boss', site: 'drowned_abbey', boss: 'abbess_below', count: 1 }] }],
    rewards: { share: 0.55, lv: 18, gold: 400 },
  },
  // Act III, Quota (world doc v1.53 §3.3, §6; docs/reach-plan.md "The story: Act III"), its first two as the Reach's
  // first slice is built (v1.124): Ilse reads the buyer's mark as the Kell Assay's and sends the company north by the
  // Wickham road to Ashgate's Charter-Reeve (a word with Dagny, who takes it in); then Dagny's niece in the Cold Seam,
  // held by the Foreman in the tally cave (Tamsin is freed with him: npcs.js `found`, heroes.js FOUND)
  ch3_the_wickham_road: {
    kind: 'chapter', giver: 'sister_ilse', turnin: 'dagny_coalbrook', region: 'reach', level: [18, 60], after: ['ch2_the_last_office'],
    steps: [{ id: 'dagny', objectives: [{ type: 'meet', npc: 'dagny_coalbrook', region: 'reach', count: 1 }] }],
    rewards: { share: 0.35, lv: 19, gold: 420 },
  },
  ch3_short_shift: {
    kind: 'chapter', giver: 'dagny_coalbrook', region: 'reach', level: [19, 60], after: ['ch3_the_wickham_road'],
    steps: [{ id: 'foreman', objectives: [{ type: 'boss', site: 'cold_seam', boss: 'foreman', count: 1 }] }],   // (one who fell before counts: settle)
    rewards: { share: 0.5, lv: 22, gold: 480 },
  },
  // (v1.54, world doc §6 "As told") the rest of Act III: Hob's way into the Yards (a word with the Assay's clerk at the gate,
  // then the Weighmaster; the rolls go to Dagny); Mother Coke's ancestor put back to sleep; Morrow Vane, who runs (his
  // fall, for the story: battle.js `fled`); and Tamsin's: the Stoker, Furnace Nine's lamp, the empty mould, back to Dagny.
  // (Act III runs to 60, the XP table's end: a company past 30 can still finish what it started; Acts I and II stop at 30.)
  ch3_paid_by_weight: {
    kind: 'chapter', giver: 'hob', turnin: 'dagny_coalbrook', region: 'reach', level: [23, 60], after: ['ch3_short_shift'],
    steps: [{ id: 'pass', objectives: [{ type: 'meet', npc: 'assay_clerk', site: 'assay_yards', count: 1 }] },   // (v1.145: and last, Hob's price, his box in the Shuttered Inn: below)
      { id: 'weighmaster', objectives: [{ type: 'boss', site: 'assay_yards', boss: 'weighmaster', count: 1 }] },
      { id: 'price', objectives: [{ type: 'loot', site: 'shuttered_inn', count: 1 }] }],
    rewards: { share: 0.45, lv: 26, gold: 520 },
  },
  ch3_gone_back_to_work: {
    kind: 'chapter', giver: 'mother_coke', region: 'reach', level: [27, 60], after: ['ch3_paid_by_weight'],
    steps: [{ id: 'oruth', objectives: [{ type: 'boss', site: 'cinderworks', boss: 'oruth', count: 1 }] }],   // (v1.144: the Forgehall, the Cinderworks' first floor)
    rewards: { share: 0.5, lv: 28, gold: 580 },
  },
  ch3_night_shift: {
    kind: 'chapter', giver: 'dagny_coalbrook', region: 'reach', level: [29, 60], after: ['ch3_gone_back_to_work'],
    steps: [{ id: 'vane', objectives: [{ type: 'boss', site: 'cinderworks', boss: 'morrow_vane', count: 1 }] }],
    rewards: { share: 0.5, lv: 29, gold: 620 },
  },
  ch3_quota: {
    kind: 'chapter', giver: 'dagny_coalbrook', region: 'reach', level: [30, 60], after: ['ch3_night_shift'],   // (v1.154: Dagny's; the owner, 2026-11-26: "nor should any companion be required for a quest")
    steps: [{ id: 'stoker', objectives: [{ type: 'boss', site: 'cinderworks', boss: 'stoker', count: 1 }] }],
    rewards: { share: 0.6, lv: 30, gold: 700 },
  },
  // (v1.150) Act IV, The Seventh Voice (world doc §6, docs/tidemark-plan.md): Ilse reads Morrow Vane's ledger, the vessel
  // consigned by the Solmere road to Brine Cross, "freight paid at Tollhaven"; Hester Quaile there, whose quays the Mole's
  // drowned are walking up; the Harbourmaster on the outer mole, and Maren out of his office. (To 75, as Act III runs on.)
  ch4_consigned: {
    kind: 'chapter', giver: 'sister_ilse', turnin: 'hester_quaile', region: 'tidemark', level: [30, 75], after: ['ch3_quota'],
    steps: [{ id: 'quaile', objectives: [{ type: 'meet', npc: 'hester_quaile', region: 'tidemark', count: 1 }] }],
    rewards: { share: 0.35, lv: 31, gold: 720 },
  },
  ch4_low_water: {
    kind: 'chapter', giver: 'hester_quaile', region: 'tidemark', level: [31, 75], after: ['ch4_consigned'],
    steps: [{ id: 'harbourmaster', objectives: [{ type: 'boss', site: 'drowned_mole', boss: 'harbourmaster', count: 1 }] }],   // (one who fell before counts: settle)
    rewards: { share: 0.5, lv: 35, gold: 780 },
  },
  // (v1.151, docs/tidemark-plan.md step 4) the Gull Fleet's commission (Hesk in the Gull Isles' great cabin; his wardroom's
  // commission signed Lucanus), and Old Gannet's light held against the fleet at the Lamp Fort (the side vault)
  ch4_letters_of_marque: {
    kind: 'chapter', giver: 'hester_quaile', region: 'tidemark', level: [36, 75], after: ['ch4_low_water'],
    steps: [{ id: 'hesk', objectives: [{ type: 'boss', site: 'gull_isles', boss: 'hesk', count: 1 }] }],
    rewards: { share: 0.5, lv: 40, gold: 860 },
  },
  ch4_keepers_light: {
    kind: 'chapter', giver: 'old_gannet', region: 'tidemark', level: [36, 75], after: ['ch4_low_water'],
    steps: [{ id: 'hold', objectives: [{ type: 'waves', site: 'lamp_fort', count: 6 }] }],
    rewards: { share: 0.35, lv: 38, gold: 640 },
  },
  // (v1.151 step 5) Brine Cross: the drowned fleet's crews march on the bridge and the League holds it; the company stands
  // at the east barricade (camps.js the stand) until Old Gannet breaks his lamp on it
  ch4_brine_cross: {
    kind: 'chapter', giver: 'hester_quaile', region: 'tidemark', level: [40, 75], after: ['ch4_letters_of_marque', 'ch4_keepers_light'],
    steps: [{ id: 'hold', objectives: [{ type: 'camp', camp: 'brine_cross', count: 1 }] }],
    rewards: { share: 0.5, lv: 40, gold: 900 },
  },
  // (v1.154 step 6) The Seventh Voice, Act IV's end: Hester's; Highmarch stormed, the Champion on the walls,
  // Lucan in his palace, beaten, not killed, and a word with him on his steps (npcs.js lucan); Hester takes it in, and the
  // Heights open (regions.js)
  ch4_seventh_voice: {
    kind: 'chapter', giver: 'hester_quaile', region: 'tidemark', level: [41, 75], after: ['ch4_brine_cross'],
    steps: [{ id: 'champion', objectives: [{ type: 'boss', site: 'highmarch', boss: 'champion', count: 1 }] },
      { id: 'lucan', objectives: [{ type: 'boss', site: 'highmarch', boss: 'lucan', count: 1 }] },
      { id: 'letters', objectives: [{ type: 'meet', npc: 'lucan', site: 'highmarch', count: 1 }] }],
    rewards: { share: 0.6, lv: 45, gold: 1000 },
  },
  // (v1.167) Act V, the Greenwood (world doc §3.8, docs/greenwood-plan.md §3, §4a): Grandmother Yew's chapters. Arrears:
  // down through Hollin Ford into the barn the clans keep shut, the Reeve's Clerk in its loft and Moth out of it. Charcoal
  // and Coin: the Cult's carts at the Charcoal Clearing (camps.js charcoal_carts), then a word with Nan Ruddock there, who
  // followed the money out of the Reach (npcs.js `afield`). (To 75, as Act IV's run on.)
  ch5_arrears: {
    kind: 'chapter', giver: 'grandmother_yew', region: 'greenwood', level: [45, 75], after: ['ch4_seventh_voice'],
    steps: [{ id: 'barn', objectives: [{ type: 'reach', site: 'hollin_ford_barn', count: 2 }] },
      { id: 'clerk', objectives: [{ type: 'boss', site: 'hollin_ford_barn', boss: 'reeves_clerk', count: 1 }] }],   // (one who fell before counts: settle)
    rewards: { share: 0.5, lv: 49, gold: 1040 },   // (the Clerk falls at 50: questfix.test.mjs, within a level)
  },
  ch5_charcoal_and_coin: {
    kind: 'chapter', giver: 'grandmother_yew', region: 'greenwood', level: [48, 75], after: ['ch5_arrears'],
    steps: [{ id: 'carts', objectives: [{ type: 'camp', camp: 'charcoal_carts', count: 1 }] },
      { id: 'nan', objectives: [{ type: 'meet', npc: 'nan_ruddock', region: 'greenwood', count: 1 }] }],
    rewards: { share: 0.45, lv: 50, gold: 960 },
  },
  // (G4, docs/greenwood-plan.md §4c) The Moot of Antlers: Grandmother Yew sends the company to the Antler Stones, where the
  // clans' moot is broken up by the Cult's carters and the thorn-wardens (camps.js antler_moot, a stand, the Antlers beside
  // the company); Thane Ivo takes it in there (npcs.js `afield`). The Tally: Ivo's, the Tally-House on the Tithe Road, down
  // to its Abacus Floor and the Tally on his great frame
  ch5_moot_of_antlers: {
    kind: 'chapter', giver: 'grandmother_yew', turnin: 'thane_ivo', region: 'greenwood', level: [50, 75], after: ['ch5_charcoal_and_coin'],
    steps: [{ id: 'moot', objectives: [{ type: 'camp', camp: 'antler_moot', count: 1 }] }],
    rewards: { share: 0.45, lv: 51, gold: 1080 },
  },
  ch5_the_tally: {
    kind: 'chapter', giver: 'thane_ivo', region: 'greenwood', level: [53, 75], after: ['ch5_moot_of_antlers'],
    steps: [{ id: 'house', objectives: [{ type: 'reach', site: 'tally_house', count: 2 }] },
      { id: 'tally', objectives: [{ type: 'boss', site: 'tally_house', boss: 'the_tally', count: 1 }] }],   // (one who fell before counts: settle)
    rewards: { share: 0.5, lv: 55, gold: 1160 },   // (the Tally falls at 55)
  },
  // (G5, docs/greenwood-plan.md §4d) The Thornway: Yew's, the Tithe Road's last mile to the Root Granary and the Green
  // Warden in its door. Paid in Full, Act V's end: down into the Root Vault, the Tithe-Reeve under his great lamp; handed in,
  // the Heights open (regions.js LANDS.heights.opens)
  ch5_the_thornway: {
    kind: 'chapter', giver: 'grandmother_yew', region: 'greenwood', level: [55, 75], after: ['ch5_the_tally'],
    steps: [{ id: 'warden', objectives: [{ type: 'boss', site: 'root_granary', boss: 'green_warden', count: 1 }] }],
    rewards: { share: 0.5, lv: 57, gold: 1160 },   // (the Warden falls at 58)
  },
  ch5_paid_in_full: {
    kind: 'chapter', giver: 'grandmother_yew', region: 'greenwood', level: [57, 75], after: ['ch5_the_thornway'],
    steps: [{ id: 'vault', objectives: [{ type: 'reach', site: 'root_granary', count: 2 }] },
      { id: 'reeve', objectives: [{ type: 'boss', site: 'root_granary', boss: 'tithe_reeve', count: 1 }] }],
    rewards: { share: 0.6, lv: 60, gold: 1300 },
  },
  // (H2, docs/heights-plan.md §3–§4) Act VI, the Pale Heights. The Frozen Hospice: Prior Anselm's, out of Frosthold to the
  // Hospice at the Stair's foot, the Cult's camp round the vessel's dray in its yard broken (camps.js hospice_yard), taken
  // in by Sister Hild there (npcs.js `afield`), as the Moot is by Thane Ivo. The Pilgrims' Stair: Hild's, up the cut steps
  // into the Upper Stair, and Deacon Sumner, the Cult's rearguard, down on the Last Ledge. (To 75, as Act V's run on.)
  ch6_the_frozen_hospice: {
    kind: 'chapter', giver: 'prior_anselm', turnin: 'sister_hild', region: 'heights', level: [60, 75], after: ['ch5_paid_in_full'],
    steps: [{ id: 'yard', objectives: [{ type: 'camp', camp: 'hospice_yard', count: 1 }] }],
    rewards: { share: 0.45, lv: 61, gold: 1340 },
  },
  ch6_the_pilgrims_stair: {
    kind: 'chapter', giver: 'sister_hild', region: 'heights', level: [62, 75], after: ['ch6_the_frozen_hospice'],
    steps: [{ id: 'upper', objectives: [{ type: 'reach', site: 'pilgrims_stair', count: 2 }] },
      { id: 'rearguard', objectives: [{ type: 'boss', site: 'pilgrims_stair', boss: 'rearguard', count: 1 }] }],   // (one who fell before counts: settle)
    rewards: { share: 0.5, lv: 64, gold: 1440 },   // (the rearguard falls at 64)
  },
  // (H3, docs/heights-plan.md §4b) The Soulcracks: Prior Anselm's, given and taken in at Frosthold's chapel once the Stair is
  // done. Since the Cult went down into the splits to fill their lanterns from the light in the rock, the house's
  // pilgrims fused in the glass have begun to walk and the dead have come up out of the cracks: the dead at the edge laid
  // (camps.js heights_cracks), down into the Deep Crack, and the Glass Prior in his Choir
  ch6_the_soulcracks: {
    kind: 'chapter', giver: 'prior_anselm', region: 'heights', level: [64, 75], after: ['ch6_the_pilgrims_stair'],
    steps: [{ id: 'rim', objectives: [{ type: 'camp', camp: 'heights_cracks', count: 1 }] },
      { id: 'deep', objectives: [{ type: 'reach', site: 'soulcracks', count: 2 }] },
      { id: 'prior', objectives: [{ type: 'boss', site: 'soulcracks', boss: 'glass_prior', count: 1 }] }],   // (one who fell before counts: settle)
    rewards: { share: 0.5, lv: 68, gold: 1570 },   // (the Glass Prior falls at 68; the gold on the Act's curve, about 33 a level)
  },
  // (H4, docs/heights-plan.md §4c) The Praetory: Brother Cobb's, a Praetorian's grandson who keeps the barracks' keys, given
  // and taken in at Frosthold by the barracks' old door. The Night Key: into the Guard House, and the guard-lamp broken (his
  // key brings its chain down); Into Her Hand: down into the Glass Keep, and the Glass Legate (Aurelle's letter in his
  // case: the Chronicle's last, found as he falls, lore.js)
  ch6_the_praetory: {
    kind: 'chapter', giver: 'brother_cobb', region: 'heights', level: [68, 75], after: ['ch6_the_soulcracks'],
    steps: [{ id: 'guardhouse', objectives: [{ type: 'reach', site: 'praetory', count: 1 }] },
      { id: 'lamp', objectives: [{ type: 'boss', site: 'praetory', boss: 'guard_lamp', count: 1 }] }],
    rewards: { share: 0.5, lv: 70, gold: 1640 },   // (the guard-lamp breaks at 70)
  },
  ch6_the_glass_keep: {
    kind: 'chapter', giver: 'brother_cobb', region: 'heights', level: [70, 75], after: ['ch6_the_praetory'],
    steps: [{ id: 'keep', objectives: [{ type: 'reach', site: 'praetory', count: 2 }] },
      { id: 'legate', objectives: [{ type: 'boss', site: 'praetory', boss: 'glass_legate', count: 1 }] }],
    rewards: { share: 0.5, lv: 72, gold: 1700 },   // (the Glass Legate falls at 72)
    reveal: ['ember_throne'],   // (T2: its hand-in opens the Ember Throne's gate at the causeway's end)
  },
  // (T4, docs/ember-throne-plan.md §5) the last chapter, Prior Anselm's: up the causeway into the Ember Throne, down to the
  // Pit, and the Vessel broken (the finale: core.js 'finale'); taken in at Frosthold's chapel
  ch6_the_last_verse: {
    kind: 'chapter', giver: 'prior_anselm', region: 'heights', level: [72, 75], after: ['ch6_the_glass_keep'],
    steps: [{ id: 'throne', objectives: [{ type: 'reach', site: 'ember_throne', count: 1 }] },
      { id: 'pit', objectives: [{ type: 'reach', site: 'ember_throne', count: 3 }] },
      { id: 'vessel', objectives: [{ type: 'boss', site: 'ember_throne', boss: 'the_vessel', count: 1 }] }],
    rewards: { share: 0.5, lv: 75, gold: 1800 },   // (the Vessel breaks at 75)
  },
  // (G6, §4e) Moth's chain, The Courtesies: Grandmother Yew's to give and take in (v1.155: no companion gives a quest), as
  // Josse Wether does Maren's. The barn's bays held while Moth says the courtesies; two chests out of the Tally-House for
  // the clans' charms; the Root Vault's rows held, and Sloe's Cord at the end
  moth_bread_and_salt: {
    kind: 'errand', giver: 'grandmother_yew', region: 'greenwood', level: [48, 75], after: ['ch5_arrears'],
    steps: [{ id: 'bays', objectives: [{ type: 'waves', site: 'hollin_ford_barn', count: 5, floor: 2 }] }],
    rewards: { share: 0.35, lv: 49, gold: 820 },
  },
  moth_the_charms: {
    kind: 'errand', giver: 'grandmother_yew', region: 'greenwood', level: [52, 75], after: ['moth_bread_and_salt'],
    steps: [{ id: 'chests', objectives: [{ type: 'loot', site: 'tally_house', count: 2 }] }],
    rewards: { share: 0.4, lv: 52, gold: 900 },   // (a chest quest names no floor: done at the house's first, 51)
  },
  moth_by_your_leave: {
    kind: 'errand', giver: 'grandmother_yew', region: 'greenwood', level: [57, 75], after: ['moth_the_charms', 'ch5_the_thornway'],
    steps: [{ id: 'rows', objectives: [{ type: 'waves', site: 'root_granary', count: 5, floor: 2 }] }],
    rewards: { share: 0.45, lv: 59, gold: 1000, item: 'sloes_cord' },
  },
  // (v1.156, docs/tidemark-plan.md step 7) Tollhaven's side work. Mistress Fane, the harbour mage, keeps the ward on the
  // harbour chain: the drowned bosuns' whistles off the Mole foul it, and the Gull Fleet's signal powder would call the
  // drowned. Josse Wether, the Quay Chapel's sexton, keeps the book of names Sister Maren reads out: Maren's own chain,
  // The Names, his to give and take in (v1.155: no companion gives a quest), the last paying The Name Bell
  fane_the_chain_ward: {
    kind: 'errand', giver: 'fane', region: 'tidemark', level: [33, 60], after: ['ch4_low_water'],
    steps: [{ id: 'mole', objectives: [{ type: 'elites', site: 'drowned_mole', count: 3 }] }],
    rewards: { share: 0.35, lv: 34, gold: 500 },
  },
  fane_signal_powder: {
    kind: 'errand', giver: 'fane', region: 'tidemark', level: [37, 60], after: ['fane_the_chain_ward'],
    steps: [{ id: 'isles', objectives: [{ type: 'loot', site: 'gull_isles', count: 2 }] }],
    rewards: { share: 0.3, lv: 37, gold: 560 },
  },
  maren_the_harbour_roll: {
    kind: 'errand', giver: 'josse_wether', region: 'tidemark', level: [33, 60], after: ['ch4_low_water'],
    steps: [{ id: 'office', objectives: [{ type: 'loot', site: 'drowned_mole', count: 2 }] }],   // (a chest quest names no floor: the harbour office's on the second are likeliest)
    rewards: { share: 0.35, lv: 35, gold: 520 },
  },
  maren_the_prize_crews: {
    kind: 'errand', giver: 'josse_wether', region: 'tidemark', level: [37, 60], after: ['maren_the_harbour_roll'],
    steps: [{ id: 'hulks', objectives: [{ type: 'waves', site: 'gull_isles', count: 6, floor: 2 }] }],
    rewards: { share: 0.4, lv: 40, gold: 600 },
  },
  maren_said_aloud: {
    kind: 'errand', giver: 'josse_wether', region: 'tidemark', level: [42, 60], after: ['maren_the_prize_crews'],
    steps: [{ id: 'palace', objectives: [{ type: 'waves', site: 'highmarch', count: 5, floor: 2 }] }],
    rewards: { share: 0.45, lv: 45, gold: 700, item: 'the_name_bell' },
  },
  // Tamsin's chain, Showing Off (world doc v1.54 §5): the Assay's stamps off the Yards' guard-captains, the imperial
  // patterns in the Forgehall's pattern store, the Cult's spare moulds cracked on the Magma Vault's floor
  tamsin_the_stamp: {
    kind: 'errand', giver: 'haldor', region: 'reach', level: [23, 60],
    steps: [{ id: 'yards', objectives: [{ type: 'elites', site: 'assay_yards', count: 3 }] }],
    rewards: { share: 0.35, lv: 24, gold: 260 },
  },
  tamsin_the_patterns: {
    kind: 'errand', giver: 'haldor', region: 'reach', level: [27, 60], after: ['tamsin_the_stamp'],
    steps: [{ id: 'patterns', objectives: [{ type: 'loot', site: 'cinderworks', count: 2 }] }],
    rewards: { share: 0.3, lv: 27, gold: 300 },
  },
  tamsin_spoiled_casting: {
    kind: 'errand', giver: 'haldor', region: 'reach', level: [29, 60], after: ['tamsin_the_patterns'],
    steps: [{ id: 'vault', objectives: [{ type: 'waves', site: 'cinderworks', count: 5, floor: 2 }] }],
    rewards: { share: 0.45, lv: 29, gold: 360 },
  },
  // Gunnar Slagg's shame (world doc v1.54 §3.3): the lease out of the Assay's counting house; the Slagborn who went over to
  // the Forgehall, their leaders put down so the rest can come home
  gunnar_the_lease: {
    kind: 'errand', giver: 'gunnar_slagg', region: 'reach', level: [23, 60],
    steps: [{ id: 'counting', objectives: [{ type: 'loot', site: 'assay_yards', count: 2 }] }],
    rewards: { share: 0.3, lv: 23, gold: 240 },
  },
  gunnar_the_row: {
    kind: 'errand', giver: 'gunnar_slagg', region: 'reach', level: [27, 60], after: ['gunnar_the_lease'],
    steps: [{ id: 'renegades', objectives: [{ type: 'elites', site: 'cinderworks', count: 3 }] }],
    rewards: { share: 0.35, lv: 27, gold: 300 },
  },
  // Old Brannagh's shrine (world doc v1.54 §3.3): the Cold Seam's last wages out of the pay office; the Flame carried down
  // to the night pens and held while the shift comes out
  brannagh_last_wages: {
    kind: 'errand', giver: 'old_brannagh', region: 'reach', level: [19, 60],
    steps: [{ id: 'pay_office', objectives: [{ type: 'loot', site: 'cold_seam', count: 2 }] }],
    rewards: { share: 0.3, lv: 19, gold: 200 },
  },
  brannagh_counted_in: {
    kind: 'errand', giver: 'old_brannagh', region: 'reach', level: [28, 60], after: ['brannagh_last_wages'],
    steps: [{ id: 'pens', objectives: [{ type: 'waves', site: 'cinderworks', count: 6, floor: 1 }] }],
    rewards: { share: 0.4, lv: 28, gold: 320 },
  },
  // the level-12 trials (world doc v1.30 §5; docs/m8-plan.md slice 9): in the Fens, at 12, after the class's first
  trial_the_long_watch: {                            // Osric: a fighter holds a hall ten waves, as the Watch holds a post
    kind: 'trial', giver: 'osric_hale', trial: 'fighter', trialLv: 12, region: 'fens', level: [1, 30],
    steps: [{ id: 'mound', objectives: [{ type: 'waves', site: 'toadking_mound', count: 10, hall: true, floor: 1 }] }],   // (v1.102: the Toad Pens, the first floor's hall, 11; the second floor's before, 11; the Sluice before that, 14)
    rewards: { share: 0.3, lv: 12, gold: 120 },
  },
  trial_dead_water: {                                // Wren: the harvesters' leaders at the vats, unseen (v1.48: the Locks')
    kind: 'trial', giver: 'dace_pike', trial: 'rogue', trialLv: 12, region: 'fens', level: [1, 30],   // (v1.154: Dace's, at the Drowned Eel: a trial never waits on a companion with you, the owner)
    steps: [{ id: 'vats', objectives: [{ type: 'elites', site: 'canal_locks', count: 5 }] }],
    rewards: { share: 0.3, lv: 12, gold: 120 },
  },
  trial_lamp_oil: {                                  // Pim: a mage learns what burns in the lock halls' oil stores
    kind: 'trial', giver: 'pim_rushlight', trial: 'mage', trialLv: 12, region: 'fens', level: [1, 30],
    steps: [{ id: 'locks', objectives: [{ type: 'waves', site: 'canal_locks', count: 8 }] }],   // (v1.49: the Locks from their first floor, 13; it was Vat Seven, 15)
    rewards: { share: 0.3, lv: 12, gold: 120 },
  },
  trial_vigil: {                                     // Mother Agnes: a cleric keeps a vigil on the Toadking's island, its burying-ground
    kind: 'trial', giver: 'mother_agnes', trial: 'cleric', trialLv: 12, region: 'fens', level: [1, 30],
    steps: [{ id: 'mound', objectives: [{ type: 'waves', site: 'toadking_mound', count: 6, floor: 2 }] }],   // (v1.102: the Mound's second floor, by its burying-ground, 11–12; its third before, 12; the Abbey before that, 16+)
    rewards: { share: 0.3, lv: 12, gold: 120 },
  },
  trial_the_old_water: {                             // Col: a shaman quiets the Toadking's island, where his grandmother wouldn't go
    kind: 'trial', giver: 'col', trial: 'shaman', trialLv: 12, region: 'fens', level: [1, 30],
    steps: [{ id: 'mound', objectives: [{ type: 'waves', site: 'toadking_mound', count: 8, floor: 2 }] }],
    rewards: { share: 0.3, lv: 12, gold: 120 },
  },
  // Wren's chain, What's Owed (world doc v1.29 §5): her marker off the Locks' harvesters, her caches in the Sickpools,
  // and the Cult's boat at the Abbey burned while the company holds the first floor's hall
  // the level-24 trials (world doc v1.54 §3.3; the owner: "Yes a class trial at 24 in the reach"): taught in Ashgate,
  // fought in the Assay Yards (22–24) and the Forgehall's first floor (25), once the class's 12 is done
  trial24_fighter: {                                 // Haldor: a blade's tempered by holding; the counting house, ten waves
    kind: 'trial', giver: 'haldor', trial: 'fighter', trialLv: 24, region: 'reach', level: [1, 60],
    steps: [{ id: 'counting', objectives: [{ type: 'waves', site: 'assay_yards', count: 10, hall: true, floor: 1 }] }],
    rewards: { share: 0.3, lv: 24, gold: 240 },
  },
  trial24_rogue: {                                   // Hob: five of the guard-captains' passes, lifted
    kind: 'trial', giver: 'hob', trial: 'rogue', trialLv: 24, region: 'reach', level: [1, 60],
    steps: [{ id: 'yards', objectives: [{ type: 'elites', site: 'assay_yards', count: 5 }] }],
    rewards: { share: 0.3, lv: 24, gold: 240 },
  },
  trial24_mage: {                                    // Tamsin: by the assay furnace, ask the iron
    kind: 'trial', giver: 'dagny_coalbrook', trial: 'mage', trialLv: 24, region: 'reach', level: [1, 60],   // (v1.154: Dagny's, from her niece's notes)
    steps: [{ id: 'furnace', objectives: [{ type: 'waves', site: 'assay_yards', count: 8, floor: 2 }] }],
    rewards: { share: 0.3, lv: 24, gold: 240 },
  },
  trial24_cleric: {                                  // Old Brannagh: the cage store, the night shift counted out
    kind: 'trial', giver: 'old_brannagh', trial: 'cleric', trialLv: 24, region: 'reach', level: [1, 60],
    steps: [{ id: 'cages', objectives: [{ type: 'waves', site: 'assay_yards', count: 6, floor: 2 }] }],
    rewards: { share: 0.3, lv: 24, gold: 240 },
  },
  trial24_shaman: {                                  // Mother Coke: the fortieth verse, sung over the clans' ore in the Yards
    kind: 'trial', giver: 'mother_coke', trial: 'shaman', trialLv: 24, region: 'reach', level: [1, 60],
    steps: [{ id: 'forge', objectives: [{ type: 'waves', site: 'assay_yards', count: 6, floor: 1 }] }],   // (v1.144: the Forgehall is 27 now; the verse is sung in the Yards' ore sheds, over the clans' own ore)
    rewards: { share: 0.3, lv: 24, gold: 240 },
  },
  wren_the_marker: {   // (v1.155: once Fog on the Canal is done, Wren out of the Mound, as it opened before it was Dace's)
    kind: 'errand', giver: 'dace_pike', region: 'fens', level: [1, 30], after: ['ch2_fog_on_the_canal'],
    steps: [{ id: 'locks', objectives: [{ type: 'elites', site: 'canal_locks', count: 3 }] }],
    rewards: { share: 0.35, lv: 13, gold: 150 },
  },
  wren_night_boats: {
    kind: 'errand', giver: 'dace_pike', region: 'fens', level: [1, 30], after: ['wren_the_marker'],
    steps: [{ id: 'vats', objectives: [{ type: 'loot', site: 'canal_locks', count: 2 }] }],
    rewards: { share: 0.3, lv: 14, gold: 180 },   // (14: since 2026-11-21 its chests can be the Locks' first floor's, at 13)
  },
  wren_settled: {                                   // (after The Bells: the hall she wants held is Brother Teague's until he falls)
    kind: 'errand', giver: 'dace_pike', region: 'fens', level: [1, 30], after: ['wren_night_boats', 'ch2_the_bells'],
    steps: [{ id: 'abbey', objectives: [{ type: 'waves', site: 'drowned_abbey', count: 5, floor: 1 }] }],
    rewards: { share: 0.45, lv: 16, gold: 200, item: 'the_receipt' },
  },
};
export const TRIAL_LEVEL = 6;
const target = (o) => o.count;

/** @param {{ state: any, bus: any, getWorld: () => any, extraDef?: (id: string) => QuestDef | null, reveal?: (site: string) => void, grant?: (item: string) => void, drop?: (src: string) => void }} o
 * grant: an heirloom reward; drop: a chapter's guaranteed Fine (loot.js DROP.chapter) */
export function createQuests({ state, bus, getWorld, extraDef = () => null, reveal = () => {}, grant = () => {}, drop = () => {} }) {
  if (!state.quests) state.quests = {};
  if (state.tracked === undefined) state.tracked = null;
  /** @param {string} id @returns {QuestDef | null} */
  const defOf = (id) => (Object.prototype.hasOwnProperty.call(QUESTS, id) ? QUESTS[id] : extraDef(id));
  const inst = (id) => state.quests[id] || null;
  const withUs = (id) => [...state.party, ...(state.bench || [])].some((m) => m.id === id);
  // a trial's rung: not done, the rung below done (the 12 after the 6, the 24 after the 12), someone of the class at its level
  const trialOpen = (cls, lv = TRIAL_LEVEL) => { const T = state.trials || {}, below = lv >= 24 ? trialKey(cls, 12) : cls; return !T[trialKey(cls, lv)] && (lv <= TRIAL_LEVEL || !!T[below]) && [...state.party, ...(state.bench || [])].some((m) => m.cls === cls && m.level >= lv); };
  const gates = (id) => { const d = QUESTS[id], lv = state.party[0].level; return !!d && lv >= d.level[0] && lv <= d.level[1] && (d.after || []).every((a) => inst(a) && inst(a).st === QS.DONE) && (!d.companion || withUs(d.companion)) && (!d.trial || trialOpen(d.trial, d.trialLv)); };
  const takerOf = (d) => d.turnin || d.giver;         // who hands out the reward
  /** @param {string} id */
  const status = (id) => (inst(id) ? inst(id).st : gates(id) ? QS.AVAILABLE : QS.LOCKED);
  const changed = (id) => { const q = inst(id); bus.emit('questChanged', { id, state: q ? q.st : status(id), step: q ? q.step : 0, progress: q ? q.n.slice() : [] }); };
  const siteHere = (site) => { const w = getWorld(); return w.kind === 'dungeon' && (w.site || 'barrows') === site; };
  const floorHere = () => (getWorld().depth || 0) + 1;
  const hallHere = (room) => { const L = getWorld().level; return !!L && !!L.descentRoom && L.descentRoom.id === room; };

  // count an event into every active quest's current step, then advance any step that's done
  function count(fn) {
    if (!modeOfWorld(getWorld()).story) return;             // (a raid's floors aren't the story: modes.js, GDD §18)
    for (const id of Object.keys(state.quests)) {
      const q = state.quests[id], d = defOf(id); if (q.st !== QS.ACTIVE || !d) continue;
      const objs = d.steps[q.step].objectives; let moved = false;
      objs.forEach((o, i) => { const v = Math.min(target(o), fn(o, q.n[i])); if (v !== q.n[i]) { q.n[i] = v; moved = true; } });
      if (!moved) continue;
      if (objs.every((o, i) => q.n[i] >= target(o))) {
        if (q.step + 1 < d.steps.length) { q.step += 1; q.n = d.steps[q.step].objectives.map(() => 0); settle(id); }
        else q.st = QS.READY;
      }
      changed(id);
    }
  }
  /** does a quest under way ask for waves in this floor's hall? (battle.js: a boss away leaves his hall empty, but
   * not while you've taken on holding it: Wren's Settled, after Brother Teague; GDD v1.73) @param {string} site @param {number} depth */
  function wantsHall(site, depth) {
    for (const id of Object.keys(state.quests)) {
      const q = state.quests[id], d = defOf(id); if (q.st !== QS.ACTIVE || !d) continue;
      if (d.steps[q.step].objectives.some((o, i) => o.type === 'waves' && o.hall && o.site === site && (!o.floor || depth + 1 >= o.floor) && (q.n[i] || 0) < target(o))) return true;
    }
    return false;
  }
  bus.on('wave', (e) => { if (e.cleared) count((o, n) => (o.type === 'waves' && siteHere(o.site) && (!o.hall || hallHere(e.room)) && (!o.floor || floorHere() >= o.floor) ? n + 1 : n)); });
  bus.on('looted', (e) => { if (e.kind === 'chest') count((o, n) => (o.type === 'loot' && siteHere(o.site) && (!o.floor || floorHere() >= o.floor) ? n + 1 : n)); });
  bus.on('dialogue', (e) => count((o, n) => (o.type === 'meet' && o.npc === e.npc ? n + 1 : n)));          // (M8) a word with someone
  bus.on('cageBroken', () => count((o, n) => (o.type === 'cages' && siteHere(o.site) ? n + 1 : n)));      // (M8) a full cage broken, by a tap or the company
  bus.on('slain', (e) => { if (e.elite) count((o, n) => (o.type === 'elites' && siteHere(o.site) && (!o.floor || floorHere() >= o.floor) ? n + 1 : n)); });
  bus.on('fragmentFound', () => count((o, n) => (o.type === 'fragment' && siteHere(o.site) ? Math.max(n + 1, heldAt(o.site)) : n)));
  bus.on('bossDown', (e) => count((o, n) => (o.type === 'boss' && o.boss === e.id && siteHere(o.site) ? n + 1 : n)));
  bus.on('campCleared', (e) => count((o, n) => (o.type === 'camp' && o.camp === e.id ? n + 1 : n)));   // (v1.63) a spawn point on the overland cleared (camps.js)
  // a floor change inside a site (arriving from the overland or loading a save carry a scene, and don't count)
  bus.on('levelChanged', (e) => { if (!('scene' in e)) count((o, n) => (o.type === 'reach' && siteHere(o.site) ? Math.max(n, floorHere()) : n)); });

  function pay(id) {
    const r = /** @type {QuestDef} */ (defOf(id)).rewards, lv = (m) => bus.emit('levelUp', { id: m.id, name: m.name, level: m.level });
    const xpOf = (m) => (r.xp !== undefined ? r.xp : questXp(r, m.level)), heroXp = xpOf(state.party[0]);   // (a board job's is a number: board.js)
    for (const m of state.party) if (!m.fallen) gainXp(m, xpOf(m), lv);
    // (the bench takes nothing, as in battle: GDD v1.80)
    state.counters.gold = (state.counters.gold || 0) + r.gold;
    if (r.item) grant(r.item);
    if (/** @type {QuestDef} */ (defOf(id)).kind === 'chapter') drop('chapter');                 // (GDD §8: a chapter pays a Fine too)
    bus.emit('questReward', { id, xp: heroXp, gold: r.gold, ...(r.item ? { item: r.item } : {}) });
    bus.emit('countersChanged', { ...state.counters }); bus.emit('partyChanged', state.party);
  }
  const nextTracked = () => Object.keys(state.quests).find((k) => state.quests[k].st === QS.ACTIVE || state.quests[k].st === QS.READY) || null;

  /** take a quest (the caller has checked where and whether) @param {string} id */
  function begin(id) {
    const d = defOf(id); if (!d || inst(id)) return;
    state.quests[id] = { st: QS.ACTIVE, step: 0, n: d.steps[0].objectives.map(() => 0) };
    if (!state.tracked) state.tracked = id;
    settle(id);
    changed(id);
    bus.emit('questAccepted', { id });                  // (the dialogue window says so where you took it)
  }
  // what was done before the quest was taken counts, where it can't be done again: a story boss who already fell
  // (he won't come back to be counted), and a Chronicle fragment already found at the site (it's found once; Ilse's
  // errand asked for one from the barrows, and a hero who'd opened the first floor's chest first had none left to find)
  const heldAt = (site) => (state.fragments || []).filter((f) => FRAGMENTS[f] && FRAGMENTS[f].site === site).length;
  function settle(id) {
    const q = state.quests[id], d = defOf(id); if (!q || !d) return;
    for (;;) {
      const objs = d.steps[q.step].objectives;
      objs.forEach((o, i) => {
        if (o.type === 'boss' && (state.bosses || {})[o.boss]) q.n[i] = target(o);
        if (o.type === 'fragment') q.n[i] = Math.max(q.n[i], Math.min(target(o), heldAt(o.site)));
        if (o.type === 'meet' && NPCS[o.npc] && NPCS[o.npc].visitor && (state.flags || {})[NPCS[o.npc].visitor]) q.n[i] = target(o);   // (the Kindler, met and gone before the chapter: he won't be back)
        if (o.type === 'meet' && NPCS[o.npc] && NPCS[o.npc].found && withUs(o.npc)) q.n[i] = target(o);   // (Wren, freed before the chapter asked: she's already told you)
      });
      if (!objs.every((o, i) => q.n[i] >= target(o))) return;
      if (q.step + 1 < d.steps.length) { q.step += 1; q.n = d.steps[q.step].objectives.map(() => 0); } else { q.st = QS.READY; return; }
    }
  }
  /** hand one in: done, paid once @param {string} id */
  function finish(id) {
    if (status(id) !== QS.READY) return;
    state.quests[id].st = QS.DONE;
    pay(id);
    for (const s of /** @type {QuestDef} */ (defOf(id)).reveal || []) reveal(s);
    const cls = /** @type {QuestDef} */ (defOf(id)).trial;
    const tlv = /** @type {QuestDef} */ (defOf(id)).trialLv || TRIAL_LEVEL, key = cls ? trialKey(cls, tlv) : '';
    if (cls && !(state.trials ||= {})[key]) { state.trials[key] = 1; bus.emit('trialDone', { cls, id, lv: tlv }); bus.emit('partyChanged', state.party); }
    if (state.tracked === id) state.tracked = nextTracked();
    changed(id);
  }
  /** an Ink `# quest: <verb> <id>` tag, from a conversation with `talking` (null: none open) */
  function effect(talking, args) {
    const [verb, id] = Array.isArray(args) ? args : [], d = QUESTS[id];
    if (!talking || !d) return;
    if (verb === 'accept' && d.giver === talking && status(id) === QS.AVAILABLE) begin(id);      // only its giver, in conversation
    else if (verb === 'turnin' && takerOf(d) === talking) finish(id);                             // only whoever takes it in
  }
  function command(cmd) {
    if (cmd.type === 'track') {
      const id = cmd.id ?? null;
      if (id === null || status(id) === QS.ACTIVE || status(id) === QS.READY) { state.tracked = id; bus.emit('questTracked', { id }); }
      return true;
    }
    if (cmd.type === 'questAbandon') {
      const id = cmd.id, d = defOf(id);
      if (d && d.kind !== 'chapter' && (status(id) === QS.ACTIVE || status(id) === QS.READY)) {
        delete state.quests[id]; if (state.tracked === id) state.tracked = nextTracked(); changed(id);
      }
      return true;
    }
    return false;
  }
  /** what Ink may read about the quests an NPC gives: q_<id> = its status @param {string} npc */
  function varsFor(npc) {
    /** @type {Record<string, number>} */
    const v = {};
    for (const [id, d] of Object.entries(QUESTS)) if (d.giver === npc || takerOf(d) === npc || d.steps.some((s) => s.objectives.some((o) => o.npc === npc))) { v['q_' + id] = status(id); v['s_' + id] = inst(id) ? inst(id).step : 0; }   // (s_: the step it's on, M8: who's met along the way reads where it stands)
    v.chapters_done = Object.keys(QUESTS).filter((id) => QUESTS[id].kind === 'chapter' && status(id) === QS.DONE).length;   // (anyone may say where the story's got to: 4 = Act I over, 10 = Act II)
    return v;
  }
  /** the tracked quest's next place, as a compass row made from one of the rows already listed
   * (travel.js): back to the giver (or the board, in the square) when ready; else into its site,
   * down its stairs, to a chest or the hall it wants. None while the fight it wants is the one
   * you're in. @param {any[]} rows @param {any} world @param {any} battle the fight on, or null */
  function compass(rows, world, battle = null) {
    const id = state.tracked, q = id && inst(id), d = id && defOf(id);
    const pick = (...ids) => ids.map((k) => rows.find((r) => r.id === k && !r.off)).find(Boolean);
    let base = null;
    // (M8) somewhere in another land: out of town, out of the dungeon, or along the road to it (travel.js land:<id>)
    const here = world.region || state.region || 'vale', regionOf = (o) => (o.site && SITES[o.site] ? SITES[o.site].region : o.camp && CAMP_BY[o.camp] ? CAMP_BY[o.camp].region : o.region || (NPCS[o.npc] || {}).region || here);
    const away = (r) => (world.city ? pick('gate:' + gateFor(r)) || pick('road-out') : world.kind === 'town' ? pick('road-out') : world.kind === 'dungeon' ? pick('exit') : pick('land:' + r));   // (v1.175: out of Solmere by that land's gate)
    const talkTo = (npc) => { const n = (world.npcs || []).find((x) => x.id === npc); return n ? { tx: Math.floor(n.x), ty: Math.floor(n.y), near: 1, then: { type: 'talk', npc: n.id }, sub: world.kind === 'town' ? 'in town' : 'here', steps: 0 } : null; };
    if (!q || !d || (q.st !== QS.ACTIVE && q.st !== QS.READY)) return battle ? rows : nextChapter(rows, world, pick, here, away, talkTo);   // (not in a fight: Step out leads there)
    const takerRegion = (NPCS[takerOf(d)] || {}).region;
    const tk = NPCS[takerOf(d)], kept = tk && tk.found && !tk.visitor && !withUs(takerOf(d)) ? tk.found : null;   // (v1.49: a keeper by a dungeon's way in, Tobin: back to him there)
    if (q.st === QS.READY && d.kind !== 'board' && !(d.companion && withUs(d.companion)) && takerRegion && takerRegion !== here) base = away(takerRegion);
    else if (q.st === QS.READY && kept) {
      if (world.kind === 'dungeon' && siteHere(kept.site) && floorHere() === kept.depth + 1) base = talkTo(takerOf(d));
      else if (world.kind === 'dungeon') base = pick('exit');                                 // (a deeper floor's exit is its stairs up)
      else if (world.kind === 'town') base = pick('road-out');
      else base = pick('site:' + kept.site);
    } else if (q.st === QS.READY && tk && tk.afield && tk.afield.region === here && !(d.companion && withUs(d.companion))) {
      base = world.kind === 'overland' ? talkTo(takerOf(d)) : world.kind === 'dungeon' ? pick('exit') : pick('road-out');   // (H2: a taker out on the land, Sister Hild at the Frozen Hospice; Thane Ivo at the Stones)
    } else if (q.st === QS.READY) {
      if (d.companion && withUs(d.companion)) return rows;           // he's with you: hand it in from his card
      if (world.kind === 'town') {
        if (d.kind === 'board') base = world.city ? pick('place:lamphall') : pick('square');   // the board is in the tavern, off the square (none once you're there); in Solmere the Lamphall
        else { const n = (world.npcs || []).find((x) => x.id === takerOf(d)); if (n) base = { tx: Math.floor(n.x), ty: Math.floor(n.y), near: 1, then: { type: 'talk', npc: n.id }, sub: 'in town', steps: 0 }; }
      } else base = world.kind === 'dungeon' ? pick('exit') : pick('town');
    } else {
      const objs = d.steps[q.step].objectives, owe = objs.filter((o, i) => q.n[i] < o.count);
      const inSite = owe.some((o) => siteHere(o.site));
      if (battle && inSite && owe.some((o) => (o.type === 'waves' && (!o.hall || hallHere(battle.room)) && (!o.floor || floorHere() >= o.floor)) || o.type === 'elites')) return rows;
      const there = owe.find((o) => siteHere(o.site)) || owe.find((o) => regionOf(o) === here) || owe[0], site = there ? there.site : null;
      if (there && regionOf(there) !== here) base = away(regionOf(there));
      else if (there && there.type === 'meet' && !there.site && NPCS[there.npc] && NPCS[there.npc].afield && NPCS[there.npc].afield.region === here) base = world.kind === 'overland' ? talkTo(there.npc) : world.kind === 'dungeon' ? pick('exit') : pick('road-out');   // (v1.167: someone out on the land: Nan at the Charcoal Clearing)
      else if (there && there.type === 'meet' && !there.site) base = world.kind === 'town' ? talkTo(there.npc) : world.kind === 'dungeon' ? pick('exit') : pick('town');   // (someone in town)
      else if (there && there.type === 'meet' && inSite && NPCS[there.npc] && NPCS[there.npc].found && floorHere() >= NPCS[there.npc].found.depth + 1) base = talkTo(there.npc) || pick('next-room');   // (someone in the dungeon: on their floor)
      else if (there && there.type === 'meet' && inSite) base = pick('stairs-down') || pick('next-room');
      else if (world.kind === 'town') base = pick('road-out');
      else if (there && there.type === 'camp') base = world.kind === 'dungeon' ? pick('exit') : pick('camp:' + there.camp);   // (v1.63) a spawn point on the land (camps.js)
      else if (world.kind !== 'dungeon') base = site ? pick('site:' + site) : null;           // the site it wants (sites.js)
      else if (!inSite) base = pick('exit');                                                  // the wrong dungeon: out first
      else {
        const o = there, down = pick('stairs-down'), last = pick('last-hall');                // (a site's last floor: its hall, no stairs)
        if (!o) base = null;
        else if (o.type === 'reach' || (o.floor && floorHere() < o.floor)) base = down || pick('next-room');
        else if (o.hall) base = down ? { ...down, then: null, label: climbs(world.site) ? 'The hall at the climb' : 'The stairs-down hall', sub: down.sub.replace(/^to (depth|floor) \d+ · /, '') } : last || pick('next-room');   // (H2: a climbing site's)
        // chests only count (travel.js); a floor seen through with none left, the next floor down has more
        else if (o.type === 'loot') base = pick('loot', 'next-room', 'stairs-down', 'farm-room');
        else if (o.type === 'fragment') base = pick('loot', 'shrine', 'next-room', 'farm-room');
        else base = pick('next-room', 'farm-room', 'loot');
      }
    }
    if (!base) return rows;
    return [{ ...base, id: 'quest', icon: 'quest', quest: id, label: base.label || '', off: false, journey: 'quest' }, ...rows];   // it walks on through each scene change (core.js)
  }
  /** (the owner, 2026-12-07: "How do i figure out where to get the next quest to progress?", with the Journal's next card
   * saying Thane Ivo is out at the Antler Stones and nothing on the compass saying which row that was) with no quest in
   * hand to follow, the next chapter's giver as the compass's quest row: walk to him and talk, as a quest that's ready
   * walks back to its taker. Out on this land (npcs.js `afield`), in this land's town, or the road to another land; a
   * giver met in a dungeon or a found companion's card is left to the Journal's words.
   * @param {any[]} rows @param {any} world @param {(...ids: string[]) => any} pick @param {string} here
   * @param {(r: string) => any} away @param {(npc: string) => any} talkTo */
  function nextChapter(rows, world, pick, here, away, talkTo) {
    const id = Object.keys(QUESTS).find((k) => QUESTS[k].kind === 'chapter' && status(k) !== QS.DONE);
    if (!id || status(id) !== QS.AVAILABLE) return rows;
    const d = defOf(id), N = NPCS[d.giver]; if (!N || N.found) return rows;
    const R = N.afield ? N.afield.region : N.region || d.region || 'vale';
    let base;
    if (R !== here) base = away(R);
    else if (N.afield) base = world.kind === 'overland' ? talkTo(d.giver) : world.kind === 'dungeon' ? pick('exit') : world.city ? pick('gate:' + gateFor(R)) || pick('road-out') : pick('road-out');
    else if (world.city) base = pick('gate:' + gateFor(R)) || pick('road-out');
    else base = world.kind === 'town' ? talkTo(d.giver) : world.kind === 'dungeon' ? pick('exit') : pick('town');
    if (!base) return rows;
    return [{ ...base, id: 'quest', icon: 'quest', quest: id, label: '', sub: `the next chapter · ${base.then && base.then.type === 'talk' ? 'talk to its giver' : base.sub || ''}`, off: false, journey: 'quest', next: true }, ...rows];
  }
  /** @returns {{ quests: Record<string, number[]>, tracked: string|null }} */
  function snapshot() {
    /** @type {Record<string, number[]>} */
    const quests = {};
    for (const [id, q] of Object.entries(state.quests)) quests[id] = [q.st, q.step, ...q.n];
    return { quests, tracked: state.tracked };
  }
  // read back only what makes sense: known quests, real states and steps, counters within bounds
  // (the party is restored first: a board job above the hero's level rebuilds to nothing)
  function restore(data) {
    state.quests = {}; state.tracked = null;
    for (const [id, t] of Object.entries(data?.quests || {})) {
      const d = defOf(id); if (!d || !Array.isArray(t)) continue;
      const [st, step, ...n] = t;
      if (![QS.ACTIVE, QS.READY, QS.DONE].includes(st) || !(step >= 0 && step < d.steps.length)) continue;
      const objs = d.steps[step].objectives;
      state.quests[id] = { st, step, n: objs.map((o, i) => Math.max(0, Math.min(target(o), Math.floor(+n[i]) || 0))) };
    }
    const tr = data?.tracked; if (tr && state.quests[tr] && state.quests[tr].st !== QS.DONE) state.tracked = tr;
  }
  /** who has something for you, by NPC id (the marker over their head, renderer.js): 'ready' for a quest to
   * hand in to them, else 'new' for one they'd give you now. The same gates as their conversation's choices
   * (status: level, the quests before it, a companion with you, a trial still to do); board jobs are the
   * board's. @returns {Record<string, 'new'|'ready'>} */
  function marks() {
    const out = {};
    for (const id of Object.keys(QUESTS)) {
      const d = QUESTS[id], st = status(id);
      if (st === QS.READY) out[takerOf(d)] = 'ready';
      else if (st === QS.AVAILABLE && !out[d.giver]) out[d.giver] = 'new';
    }
    return out;
  }
  /** the markers as the renderer draws them (the owner, 2026-11-11: "Quest indicators.. stay yellow for non main quests.
   * Change to blue for open or in progress main quests. Keep the green color for any type of completed quests"): by NPC
   * id, what the marker says and whether it's the main story's (a chapter quest). 'ready' a quest to hand in to them, any
   * kind; 'new' one they'd give you now; 'going' a main quest under way that they'll take in. One a person, in that
   * order: a hand-in first, then a new main quest, a new side quest, a main quest under way.
   * @returns {Record<string, { mark: 'new'|'ready'|'going', main: boolean }>} */
  function markKinds() {
    const out = {}, rank = (q) => (q.mark === 'ready' ? 4 : q.mark === 'new' ? (q.main ? 3 : 2) : 1);
    const put = (id, q) => { if (id && (!out[id] || rank(q) > rank(out[id]))) out[id] = q; };
    for (const id of Object.keys(QUESTS)) {
      const d = QUESTS[id], st = status(id), main = d.kind === 'chapter';
      if (st === QS.READY) put(takerOf(d), { mark: 'ready', main });
      else if (st === QS.AVAILABLE) put(d.giver, { mark: 'new', main });
      else if (st === QS.ACTIVE && main) put(takerOf(d), { mark: 'going', main });
    }
    return out;
  }
  /** after a load (lore restored after quests: core.js): settle every active quest against what's held now */
  function settleAll() { for (const id of Object.keys(state.quests)) if (state.quests[id].st === QS.ACTIVE) { settle(id); changed(id); } }
  return { command, effect, begin, finish, varsFor, compass, snapshot, restore, settleAll, status, marks, markKinds, wantsHall, def: defOf };
}
