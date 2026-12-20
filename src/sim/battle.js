// battle.js — room battles with respawning waves (GDD §3). Headless, deterministic,
// stepped by core.js at 20 Hz.
//
// Enter any dungeon room but the entrance (a sanctuary) and its battle starts: a wave
// spawns away from the party, the party fights on its own, a lull follows each cleared
// wave, then the next wave comes — for as long as you stay. Every room has a fixed
// level (world.roomLevels: deeper from the entrance and deeper floors are harder), and
// its waves rise with a tide, each a little tougher than the last (GDD §3). Enemies are leashed to their
// room. Walk out of the room to end it (the room resets). If the whole party falls,
// you're carried to town.
//
// Control (GDD §3.4): steer the hero and it goes where you say, striking whatever is
// in reach when you stop; let go of the stick for a moment and it fights on its own
// (chasing within the room — it never walks out by itself). Companions always act on
// their own (fighter guards you, rogue hunts the weakest, mage keeps distance and
// casts). Tap an enemy to focus the party on it.
//
// Abilities (skills.js): on its turn a member casts the first ability in its priority order
// that is unlocked, on auto-cast, affordable and worth it under its stance — a guard, heal,
// ward or nova first, else a strike in place of the basic attack. Stances also move the AI:
// Defensive keeps companions near the leader and half the MP in reserve for guards and
// heals; Aggressive lets them chase anything and heals late.
//
// The skill trees' abilities (GDD §5.1 v1.55–v1.56, skills.js): TIER below says when each is worth it and what it does. A
// member casts only the abilities it takes into the fight (skills.js inPlay: its loadout of four); its passives always
// work (passiveVal: Hold the Line, Heavy Hand, Opportunist, Exploit, Frostbite, Lifeline, Devotion, Radiance, Old Ways,
// Ancestral Guard and Deep Hex here; the stat ones in party.js). They bring crowd control (CC below): a stun, a freeze and a knockdown hold a foe
// and cut the blow it's winding up; a root stops its feet; a pull or a knockback moves it, walls stopping it. A boss
// takes half the time and is never moved; after a hold a foe can't be held again for CC_IMMUNE s. What's planted
// (Caltrops, Blizzard, Consecrate, Sanctuary, the Spirit Totem) and Whirling Blades live in battle.planted, runtime (battle.fields is the flow fields' cache).
//
// Death (GDD §3.6): 0 HP is Downed; the Downed rise in the lull when the wave is cleared.
// Downed a second time in one room visit, or still Downed when the party walks out, a
// companion is Fallen: a ghost that follows, doesn't fight and earns nothing until a temple
// or a shrine raises it (heroes.js, core.js). The main character is never Fallen. If nobody stands, it's a wipe: the party wakes at the town temple at 30 % HP,
// Fallen cleared, a quarter of the gold gone, and everyone Weakened for 10 minutes.

import { mulberry32, streamSeed } from './rng.js';
import { statsFor, gainXp } from './party.js';
import { boonK } from './shrines.js';
import { TOWER, WARDENS, towerTough, blockFamily, wardenWave, wardenAt, waveGold, towerOf } from './tower.js';
import { abilityMods, shotOf } from './items.js';
import { has, companyMods, healMod, goldMod, sworn, FIGHT, SWORN_RISE } from './companions.js';
import { DAY_S } from './heroes.js';
import { inPlay, unlocked, autocastOn, rankOf, skillMult, rankCost, stanceOf, passiveVal, HEAL_BONUS, DRAIN_MEND } from './skills.js';
import { WEAK_S } from './heroes.js';
import { hypot, sin, cos, exp, atan2 } from './detmath.js';
import { PREMIUM, premiumOf } from './premium.js';
import { siteOf, bossAt } from './sites.js';
import { gateShutOf, gateUp } from './world.js';
import { LAMPS, lampOf, CAGE_KINDS, CAGE_PICKUP_S, CAGE_REACH, countOf, credit } from './lamps.js';
import { HAZARD, hazardAt, openGround, edgeDistances, ageHazards, tellAt, inTell } from './hazards.js';
import { RING, ringByCamp, hpStepOf } from './ring.js';
import { campsOf, campNear, campUp, campState, campLevel, toughOf, gearOf, bandOf, postOf, clearCamp, CAMP_ROOM } from './camps.js';
import { makeCompany, makeRival } from './rivals.js';
import { BOUT, modeOf, foeHpOf } from './modes.js';
import { ARPG, swingHeld, flankCost, staggerOf, dotN } from './arpg.js';

// class combat traits (stats are in party.js / the GDD tables; abilities in skills.js). v1.47 (the owner: "Ranged
// combat is too close, double the current target range"): every shooter's reach is twice what it was, here, under SHOT
// and among the foes, and BOLT_SPEED with it, so a shot takes as long to land
const CLASS_FIGHT = {
  fighter: { interval: 1.3, range: 3.0, speed: 6.8 },
  rogue:   { interval: 0.9, range: 2.8, speed: 7.5 },
  mage:    { interval: 1.6, range: 14.0,  speed: 6.4, bolt: 'fire' },
  cleric:  { interval: 1.3, range: 3.0, speed: 6.6 },
  shaman:  { interval: 1.5, range: 12.0, speed: 6.5, bolt: 'spirit' },   // (v1.19) a spirit bolt at range; stands off like the mage
};
// A rogue with a bow or crossbow (items.js `shot`) shoots instead of closing in, and backs off what
// comes at them as the mage does. Bows are quick, crossbows hit hard and slow; the longer the reach,
// the slower the shot. Their ATK is the weapon's, so the trade is the reach and the off-hand.
const SHOT = {
  bow:      { interval: 0.95, range: 10.0, bolt: 'arrow', speed: 6.4 },
  longbow:  { interval: 1.1,  range: 13.0, bolt: 'arrow', speed: 6.4 },
  crossbow: { interval: 1.05, range: 10.0, bolt: 'bolt',  keepAway: 2.8, speed: 6.4 },   // the hand crossbow: one hand, the parrying dagger stays
  heavy:    { interval: 1.35, range: 12.0, bolt: 'bolt',  keepAway: 3.2, speed: 6.4 },
};
/** how a party member fights: its class's traits, or its bow's @param {any} m */
export const fightOf = (m) => { const F = CLASS_FIGHT[m.cls], k = m.cls === 'rogue' && shotOf(m); return k ? { ...F, ...SHOT[k] } : F; };
// class bonuses fought out here (GDD §5; the fighter's shield DEF is in party.js):
// the rogue's crits from behind hit BACKSTAB_CRIT harder; the mage's spells deal CLUSTER_ATK
// more to a foe with two or more others within CLUSTER_R; the cleric's heals are HEAL_BONUS stronger
const BACKSTAB_CRIT = 1.25, CLUSTER_ATK = 1.2, CLUSTER_R = 2;
export const ELITE_CINDERS = 1, BOSS_CINDERS = 5;
/** is the attacker in the target's rear half? (a foe faces whoever it's fighting) */
export const behind = (att, tgt) => ((tgt.fx || 0) * (att.x - tgt.x) + (tgt.fy || 0) * (att.y - tgt.y)) < 0;
/** does the target stand in a cluster: two or more other live foes within CLUSTER_R? */
export const clustered = (tgt, foes) => foes.filter((o) => o !== tgt && !o.dead && o.hp > 0 && hypot(o.x - tgt.x, o.y - tgt.y) < CLUSTER_R).length >= 2;
// stance: the HP fraction under which heals / guards go up, and whether MP is held back for them
const STANCE_AI = { aggressive: { low: 0.3, reserve: 0 }, balanced: { low: 0.5, reserve: 0 }, defensive: { low: 0.65, reserve: 0.5 } };
// Time away (core.js `away`, GDD §12 v1.74; the owner, 2026-11-12: two hours away in a level-3 room took a level-4 party to
// level 6, "I would like them to only increase 1 level"): a foe slain while the time away is played through pays this share
// of its XP. Live play's pace is untouched. Measured: the right party at 4 in a level-3 room earns 214 XP a minute (at 5,
// 224), so two hours away now pay ~13,100: level 5 (11,000) and an eighth of the way to 6, where it was 6. Halved again
// (GDD v1.107; the owner, 2026-11-15: "Half offline exp progress again"): a quarter, ~6,550 for those two hours: no level, three-fifths
// of the way from 4 to 5 (11,000).
export const AWAY_XP = 0.25;
const WIPE_HP = 0.3, DEF_LEASH = 5, ROGUE_PICK = 8;
// a room holds for as long as you stay, so "downed twice in one visit" is measured over a
// stretch: stand through WIND waves in a row and a member's downs are forgotten
const WIND = 1;
// Difficulty (GDD §7.1, 2026-09-30). The ROOM sets the wave, not the party: 2 foes to room level 3,
// then 1 + level / 2 (3 at 4–5, 4 at 6–7), 5 from level 8 on. (It went on to 7, at 12: measured in M8, the right party
// held a same-level room 12–14 waves at 9 and 4–8 from 12 to 15, against the contract's 10+. Capped at 5, it holds
// 11–13 to 15, and the foes keep growing with their level: GDD §7.1 v1.42.) (Waves had grown with the party,
// 2 / 5 / 7 for one / two / three: each member faced more foes the more companions they had, and
// companions added nothing.) So a lone hero beats level-1 foes, and from level 4 a same-level room
// wants company. Nothing is free inside a room: the waves of one visit rise with a TIDE and the lull
// between them is a short breath, not a full recovery, so a visit ends when you choose to walk out
// (corridors and towns restore you) or when the room wins. Above level 3 foes carry PREMIUM a level
// more, for the party and the gear a same-level room now expects.
export const waveSize = (lvl) => (lvl <= 3 ? 2 : Math.min(5, 1 + Math.floor(lvl / 2)));
// A room's size (level.js ROOM_SIZES; GDD §3.1 v1.46) caps how many come at once: a small room has no space to spread
// out and kite in, so it holds four at most (the wave's five, from level 8, is four there); a medium or large room
// takes the full wave. Measured with tools/balance/roomlv.mjs --size, the right party at its level over three seeds:
// with five, a small room at 9 held 9.3 waves (the contract wants 10+); one fewer at every level made it the easiest
// room (33 waves at 3 against 24 in a large one, 23 at 6 against 17).
export const SIZE_CAP = { small: 4 };
// (v1.124, the Cinder Reach) past level 18 foes carry PREMIUM_HIGH a level on top: the stat line grows by a fixed step a
// level, so each level is a smaller share of what came before, and three levels up stopped being a wall (measured: the
// right party at 21 held a level-24 room 12 waves standing, against the contract's defeat; at 12 → 15 it fell at wave 6)
// (v1.126) and only to 22, PREMIUM_HIGH_TO: run on to 30 it outgrew the party (the right party at 24 held 7 and 10 waves
// standing, at 30 six; capped at 22 they hold 10–12 from 24 to 30, and a room three up still beats them by wave 8)
// (v1.150, the Tidemark) PREMIUM runs on past 30, and the heroes grow with it from there (party.js liftOf): run on alone
// it outgrew the party (the right party in gear at level, the contract's room over six seeds: 6/6 held at 27 and 30, 2/6
// at 33, 1/6 at 36; a hero's stat line and a foe's grow in step, the premium alone pulled away), and capped at 30 a room
// three up stopped being a wall (the party at 30 held a level-33 room 11 waves). Both: a same-level room as at 30, and
// three up still a wall.
/** a foe's toughness for its level: PREMIUM a level over 3, and PREMIUM_HIGH more a level from 18 to 22 @param {number} lv */
// (v1.151: the curve itself is premium.js, shared with party.js liftOf; PREMIUM_STEEP compounds past 30)
export { PREMIUM, PREMIUM_HIGH, PREMIUM_HIGH_TO, PREMIUM_PAST, PREMIUM_STEEP, premiumOf } from './premium.js';
// The tide (GDD §7.1): each wave of a visit is `step` tougher than the last (HP and ATK), up to a
// top (`cap`: +100 % in an ordinary room, at wave 20: a nineteenth a wave; the owner, 2026-11-11: "Room waves should be
// 20 to reach foes at +100% not 18"). A wave at the top is followed by one back at the start,
// and the climb begins again: a room cycles, so a party strong enough for its top can farm it for as
// long as it likes, and one that isn't is worn down by the first climb. Special rooms keep their own
// profile: a floor's stairs-down hall (its boss room) climbs higher.
/** @type {Record<string, { step: number, cap: number }>} */
export const TIDES = {
  room: { step: 1 / 19, cap: 1.0 },
  hall: { step: 0.06, cap: 1.5 },
};
/** which tide a room keeps: a room may name its own profile (room.tide), a floor's stairs-down hall is a hall @param {any} w @param {number} room */
export const tideOf = (w, room) => { const L = w.level, r = L && L.rooms.find((q) => q.id === room); return TIDES[(r && r.tide) || (L && L.descentRoom && L.descentRoom.id === room ? 'hall' : 'room')] || TIDES.room; };
// a kill's XP to each living member: whole alone, 65 % each for two, 50 % each for three (a party
// clears faster, so each member earns about what they would alone, and the room they can take is higher)
const XP_SHARE = [1, 1, 0.65, 0.5];
// Ashbound archetypes at level 1 (GDD §7: × (1 + 0.14 × (level − 1)); elites on top)
export const ENEMIES = {
  minion:  { hp: 36, atk: 7,   def: 4, crit: 5, dodge: 5,  interval: 1.2, range: 2.8, speed: 3.3, xp: 10, gold: 1 },
  warrior: { hp: 54, atk: 9.5, def: 6, crit: 5, dodge: 3,  interval: 1.4, range: 3.0, speed: 2.9, xp: 14, gold: 2 },
  rogue:   { hp: 36, atk: 8,   def: 3, crit: 10, dodge: 10, interval: 1.6, range: 12.0, speed: 3.5, xp: 12, gold: 2, bolt: 'bolt' },
  mage:    { hp: 34, atk: 10.5, def: 2, crit: 5, dodge: 5,  interval: 2.0, range: 14.0, speed: 2.7, xp: 14, gold: 3, bolt: 'soul' },
};
// The Redhand Company (world doc §8, M5): deserters turned bandits, baked from recoloured hero models.
// Each mirrors an Ashbound role's strength (the difficulty contract holds whoever fills the wave):
// the cutthroat a minion's, quicker and lighter; the brute a warrior's (and their elite, a Sergeant);
// the crossbowman a rogue's. The Cinder Cult's acolyte stands in for the mage in the Sunken Chapel.
Object.assign(ENEMIES, {
  cutthroat: { hp: 33, atk: 7.5, def: 3, crit: 9, dodge: 8, interval: 1.1, range: 2.8, speed: 3.6, xp: 10, gold: 2 },
  brute:     { hp: 58, atk: 9.5, def: 5, crit: 5, dodge: 2,  interval: 1.5, range: 3.0, speed: 2.8, xp: 14, gold: 3 },
  crossbow:  { hp: 36, atk: 9.3, def: 3, crit: 10, dodge: 6, interval: 1.7, range: 13.0, speed: 3.3, xp: 12, gold: 3, bolt: 'bolt' },
  acolyte:   { hp: 34, atk: 10.5, def: 2, crit: 5, dodge: 5, interval: 2.0, range: 14.0, speed: 2.8, xp: 15, gold: 4, bolt: 'fire' },
});
// The hill goblins of the Scrag Warren (world doc §8, v1.19): small, quick and many. The same mirror: the skirmisher
// a minion's strength (lighter, quicker, more dodge), the bruiser a warrior's (their elite), the archer a rogue's
// with a poacher's bow, the hexer a mage's, casting a green hex.
Object.assign(ENEMIES, {
  goblin:  { hp: 31, atk: 7.2, def: 3, crit: 8, dodge: 12, interval: 1.0, range: 2.6, speed: 3.9, xp: 10, gold: 2 },
  bruiser: { hp: 56, atk: 9.5, def: 6, crit: 5, dodge: 3,  interval: 1.5, range: 3.0, speed: 2.9, xp: 14, gold: 3 },
  archer:  { hp: 34, atk: 8.2, def: 3, crit: 10, dodge: 11, interval: 1.6, range: 13.0, speed: 3.6, xp: 12, gold: 2, bolt: 'arrow' },
  hexer:   { hp: 32, atk: 10.5, def: 2, crit: 5, dodge: 6, interval: 2.0, range: 14.0, speed: 2.8, xp: 14, gold: 3, bolt: 'hex' },
});
// The Greywater Fens' own (M8 slice 4; world doc §8 v1.20), the same mirror. The fen ghoul a minion's strength (a
// long-armed scavenger: quick, a long reach, more dodge), the Toadking's reed-cutter a warrior's (a bill-hook: the
// longest reach of the melee), his fowler a rogue's (a fowling crossbow), the bog-witch a mage's (a marsh-light, cast).
// The Cult's harvester carries a lantern-cage on a pole, a warrior's strength (and the Fens' elite). The drowned clergy
// are Ashbound: the brother a minion's, the cantor a mage's, singing a soul-bolt.
Object.assign(ENEMIES, {
  fenghoul:   { hp: 34, atk: 7.4, def: 3, crit: 7, dodge: 9, interval: 1.1, range: 3.0, speed: 3.7, xp: 10, gold: 1 },
  reedcutter: { hp: 56, atk: 9.4, def: 5, crit: 6, dodge: 3, interval: 1.5, range: 3.3, speed: 2.9, xp: 14, gold: 3 },
  fowler:     { hp: 35, atk: 9.0, def: 3, crit: 10, dodge: 7, interval: 1.7, range: 13.0, speed: 3.3, xp: 12, gold: 3, bolt: 'bolt' },
  bogwitch:   { hp: 33, atk: 10.5, def: 2, crit: 5, dodge: 6, interval: 2.0, range: 14.0, speed: 2.7, xp: 15, gold: 3, bolt: 'marsh' },
  harvester:  { hp: 57, atk: 9.5, def: 5, crit: 5, dodge: 3, interval: 1.5, range: 3.4, speed: 2.8, xp: 15, gold: 4 },
  drowned:    { hp: 37, atk: 7, def: 4, crit: 5, dodge: 4, interval: 1.2, range: 2.8, speed: 3.1, xp: 10, gold: 1 },
  cantor:     { hp: 34, atk: 10.5, def: 2, crit: 5, dodge: 5, interval: 2.0, range: 14.0, speed: 2.7, xp: 14, gold: 3, bolt: 'soul' },
});
// The vermin (GDD v1.58, world doc v1.36; docs/creatures-proposal.md): the Vale's first beasts, built in code
// (tools/actor-lab/creatures.js). The same mirror: the grave rat a minion's strength (quicker and lighter, a short reach),
// the giant spider a warrior's (chitin; the cellars' elite), the spinner a rogue's (its web spat at range, damage only),
// and Old Gutter, the biggest grave rat, a warrior's (the Cutting's elite).
Object.assign(ENEMIES, {
  rat:     { hp: 31, atk: 7.2, def: 3, crit: 7, dodge: 12, interval: 1.0, range: 2.4, speed: 4.0, xp: 10, gold: 1 },
  spider:  { hp: 55, atk: 9.5, def: 6, crit: 6, dodge: 4, interval: 1.5, range: 3.0, speed: 3.0, xp: 14, gold: 2 },
  spinner: { hp: 34, atk: 8.4, def: 3, crit: 9, dodge: 9, interval: 1.7, range: 12.0, speed: 3.4, xp: 12, gold: 1, bolt: 'web' },
  gutter:  { hp: 56, atk: 9.6, def: 5, crit: 8, dodge: 7, interval: 1.3, range: 2.8, speed: 3.6, xp: 14, gold: 3 },
});
// The bestiary (GDD v1.59, the owner: "Create new creatures… We can worry about where they go location wise and lore
// later"): built in code (tools/actor-lab/creatures.js), not yet in any family, so no wave fills with them until one is
// given a place. The same mirror: the fire beetle a rogue's (it spits fire at a short range from under its shell),
// the goblin a minion's (quick, hard to hit), the wraith a warrior's (long-armed, hard to pin down) and the golem a
// warrior's (stone: slow, heavy, its DEF high).
Object.assign(ENEMIES, {
  firebeetle: { hp: 38, atk: 8.6, def: 5, crit: 8, dodge: 6,  interval: 1.7, range: 8.0, speed: 3.2, xp: 12, gold: 2, bolt: 'firespit' },
  gob:        { hp: 32, atk: 7.4, def: 3, crit: 8, dodge: 12, interval: 1.0, range: 2.6, speed: 3.9, xp: 10, gold: 3 },
  wraith:     { hp: 50, atk: 10,  def: 4, crit: 6, dodge: 10, interval: 1.5, range: 3.4, speed: 3.1, xp: 15, gold: 2 },
  golem:      { hp: 62, atk: 10.5, def: 9, crit: 3, dodge: 0, interval: 1.9, range: 3.6, speed: 2.3, xp: 16, gold: 3 },
});
// The Toadking's toads (GDD v1.83, world doc v1.43; the owner: "take a strong pass at creating toad NPCs for the toad king
// dungeon"): built in code (tools/actor-lab/creatures.js toad). The same mirror: the mire toad takes the fen ghoul's
// place on the Mound and a minion's strength (more body, less dodge: a toad doesn't get out of the way; slower to bite),
// the gulper the elite's, a warrior's (its tongue thrown across the room: the longest reach of any melee foe, slow to
// throw it again).
Object.assign(ENEMIES, {
  mudtoad: { hp: 40, atk: 7.6, def: 4, crit: 5, dodge: 2, interval: 1.3, range: 2.8, speed: 3.0, xp: 10, gold: 1 },
  gulper:  { hp: 58, atk: 9.8, def: 6, crit: 6, dodge: 1, interval: 1.8, range: 4.6, speed: 2.4, xp: 15, gold: 3 },
  // (the Cinder Reach, GDD v1.124, world doc v1.53: the slag hauler, a big man with a hod of slag on his back, the Cold
  // Seam's elite: a brute's blow, slower to swing and to walk, harder to put down)
  hauler:  { hp: 62, atk: 9.8, def: 6, crit: 5, dodge: 1, interval: 1.7, range: 3.0, speed: 2.6, xp: 15, gold: 3 },
  // (v1.126, the build sheet in docs/reach-plan.md) the Assay's guards and crossbowmen, the Slagborn renegades, the
  // forge-wights (Ashbound in forge leathers), the cinder hounds (fast, light, many), the Cult's furnace-priests
  assay_guard:   { hp: 48, atk: 8.8, def: 6, crit: 6, dodge: 4, interval: 1.3, range: 2.9, speed: 3.2, xp: 13, gold: 3 },
  assay_xbow:    { hp: 34, atk: 9.0, def: 3, crit: 10, dodge: 6, interval: 1.7, range: 13.0, speed: 3.3, xp: 12, gold: 3, bolt: 'bolt' },
  renegade:      { hp: 52, atk: 9.2, def: 5, crit: 6, dodge: 3, interval: 1.4, range: 2.8, speed: 3.0, xp: 13, gold: 3 },
  forgewight:    { hp: 56, atk: 9.4, def: 7, crit: 5, dodge: 2, interval: 1.5, range: 2.9, speed: 2.8, xp: 14, gold: 2 },
  cinderhound:   { hp: 38, atk: 8.2, def: 3, crit: 8, dodge: 10, interval: 0.9, range: 2.4, speed: 4.4, xp: 12, gold: 1 },
  furnacepriest: { hp: 34, atk: 10.4, def: 2, crit: 5, dodge: 5, interval: 2.0, range: 13.5, speed: 2.8, xp: 15, gold: 4, bolt: 'fire' },
  // (v1.150, the Tidemark: docs/tidemark-plan.md's build sheet) the drowned sailors of the imperial fleet, under Lucan's
  // orders (a minion's strength, slow and hard to shift), the Gull Fleet's corsairs (a cutthroat's) and gunners (a
  // crossbowman's, a pistol-crossbow), and the fleet's drowned bosun with his chain (a warrior's: the Mole's elite)
  sailor:  { hp: 40, atk: 7.6, def: 5, crit: 5, dodge: 3, interval: 1.3, range: 2.9, speed: 3.0, xp: 11, gold: 1 },
  corsair: { hp: 36, atk: 8.2, def: 3, crit: 9, dodge: 9, interval: 1.1, range: 2.8, speed: 3.6, xp: 11, gold: 3 },
  gunner:  { hp: 35, atk: 9.4, def: 3, crit: 10, dodge: 6, interval: 1.7, range: 12.5, speed: 3.3, xp: 12, gold: 3, bolt: 'bolt' },
  bosun:   { hp: 60, atk: 9.8, def: 6, crit: 6, dodge: 2, interval: 1.6, range: 3.4, speed: 2.7, xp: 15, gold: 3 },
  // (v1.151, the Gull Isles: the build sheet in docs/tidemark-plan.md) the Gull Fleet's war-hounds, mastiffs kept for
  // boarding (a minion's strength, as the cinder hound: quick and light, a short reach), and its mates with their
  // boarding pikes (a warrior's: the fleet's elite, the pike's long reach)
  warhound: { hp: 39, atk: 8.2, def: 3, crit: 8, dodge: 9, interval: 0.95, range: 2.4, speed: 4.3, xp: 12, gold: 1 },
  mate:     { hp: 60, atk: 9.8, def: 6, crit: 6, dodge: 3, interval: 1.6, range: 3.6, speed: 2.8, xp: 15, gold: 4 },
  // (v1.154, Highmarch: the build sheet in docs/tidemark-plan.md step 6) the march-kingdom's legionaries (a warrior's
  // strength, a little less body for the tower shield, `shield`: a blow from in front glances, SHIELD_K, more where two
  // stand shoulder to shoulder, none while held) and its siege engineers (a mage's, a pot of pitch that burns where it
  // lands: PITCH_*)
  legionary: { hp: 48, atk: 9.2, def: 6, crit: 5, dodge: 2, interval: 1.5, range: 3.0, speed: 2.7, xp: 14, gold: 3, shield: true },
  engineer:  { hp: 34, atk: 10.0, def: 2, crit: 5, dodge: 5, interval: 2.1, range: 12.0, speed: 2.8, xp: 14, gold: 3, bolt: 'pitch' },
});
// (v1.167, the Greenwood: docs/greenwood-plan.md §4a, Hollin Ford Barn) each `like` a kind already measured, for its
// numbers: the wood's wolves the war-hound's (fast, light, a short bite); the Redhand who drive the Cult's carts a brute's
// (an iron kettle hat and a cudgel: the ford's elite); the Cult's buyer the acolyte's (a caster); the barn-wight, the
// stirred tithe, the drowned's undead melee with the body of a family's only melee and elite (between a minion's and a
// warrior's: the barn's waves are barn-wights and tallymen alone); the tallyman, an Ashbound clerk in chains, the gunner's,
// throwing a tally-weight (`bolt` 'tally') whose hit marks the member struck (`tally`: TALLY_K more taken for TALLY_T s)
Object.assign(ENEMIES, {
  wolf:      { ...ENEMIES.warhound },
  carter:    { ...ENEMIES.brute },
  buyer:     { ...ENEMIES.acolyte },
  barnwight: { ...ENEMIES.drowned, hp: 46, atk: 8.3, def: 5, xp: 12 },
  tallyman:  { ...ENEMIES.gunner, bolt: 'tally', tally: true },
});
// (G4–G5, docs/greenwood-plan.md §3, §4c–§4d) the wood's own: the thorn-warden, the reeves' door-wardens, Ashbound and
// grown over by the wood (undead, canon: every family's undead() says so), the Greenwood's one new silhouette (melee, the elite: the warrior's body, a brute's blow), with the Cult's carters at the Antler Stones'
// moot (camps.js antler_moot) and on the Thornway; the boar, the quadruped (the war-hound's trot, a heavier body and blow)
Object.assign(ENEMIES, {
  thornwarden: { ...ENEMIES.warrior, atk: ENEMIES.brute.atk, xp: 15 },
  boar:        { ...ENEMIES.warhound, hp: 48, atk: 9.0, def: 4, interval: 1.2, speed: 3.9, xp: 13 },
});
// (H2, docs/heights-plan.md §3–§4: the Pilgrims' Stair) the Heights' own, each `like` a kind already measured: the frost
// revenant the skeleton warrior (the Ashbound in rime: undead, every family's undead() says so), the snow-wolf the wood's
// wolf (in packs), the Cult's inner priest the furnace-priest (a caster, its fire), the zealot the harvester (the Cult's
// melee, a warrior's strength: the Stair's elite; no cage: lamps.js CAGE_KINDS doesn't name it)
Object.assign(ENEMIES, {
  revenant:     { ...ENEMIES.warrior },
  snowwolf:     { ...ENEMIES.wolf },
  inner_priest: { ...ENEMIES.furnacepriest },
  zealot:       { ...ENEMIES.harvester },
});
// (H3, docs/heights-plan.md §4b: the Soulcracks) the glass-touched, a pilgrim fused with the crater's glass, the Heights'
// one new silhouette: slow, heavy melee, the golem's numbers a little quicker (its blow every 1.7 s, not 1.9; a step
// faster), its blows glass shards. Not undead (glassed, not dead and risen: the revenants are the splits' dead)
Object.assign(ENEMIES, {
  glasstouched: { ...ENEMIES.golem, interval: 1.7, speed: 2.5 },
});
// (H4, docs/heights-plan.md §4c: the Praetory) the Praetorian, the Empress's bound guard: the legion elite's numbers (the
// legionary, his tower shield too), rimed. Bound, so undead in every family that holds him: a broken lamp lays him down
Object.assign(ENEMIES, {
  praetorian: { ...ENEMIES.legionary },
});
// (T2, docs/ember-throne-plan.md §3: the Ember Throne) the rite-risen, the Cult's faithful risen Ashbound by the Rite they
// took: new to it, still in their robes. The skeleton warrior's numbers; undead in every family that holds them (a broken
// vessel lays them down, as a lamp does its bound)
Object.assign(ENEMIES, {
  rite_risen: { ...ENEMIES.warrior },
});
// (a PROTOTYPE, docs/dream-region-proposal.md: the Lampdream's dreads) built in code (tools/actor-lab/creatures.js), in
// no family and no site's waves, so no fight the game has fills with them: the Stage's (?dev&scene=stage&show=fx&foes=…)
// alone. Each a role's mirror, and its tell and the blow it warns of (`dread`: DREAD below, dreadTurn): the Wickwife an
// elite's (a warrior's body, long arms: the snip, a cone that drains MP), the Sheeted a brute's (the rush down a lane), the
// Hush a cutthroat's (quick, hard to hit: the blink and the ring of quiet, no skills while it holds), the Open Door a
// warrior's (the pull down its lane, then the slam: knocked down). The Sleepers the minion's, the Last Word's echoes.
Object.assign(ENEMIES, {
  wickwife: { hp: 64, atk: 10.2, def: 5, crit: 6, dodge: 4, interval: 1.6, range: 3.6, speed: 2.8, xp: 17, gold: 3, dread: 'snip' },
  sheeted:  { hp: 72, atk: 9.6, def: 6, crit: 3, dodge: 0, interval: 1.9, range: 3.0, speed: 2.4, xp: 16, gold: 2, dread: 'rush' },
  hush:     { hp: 36, atk: 8.8, def: 3, crit: 10, dodge: 12, interval: 1.2, range: 2.8, speed: 3.6, xp: 14, gold: 2, dread: 'hush' },
  opendoor: { hp: 54, atk: 9.0, def: 7, crit: 4, dodge: 2, interval: 1.7, range: 3.2, speed: 2.6, xp: 15, gold: 3, dread: 'door' },
  sleeper:  { ...ENEMIES.minion, speed: 2.6 },
});
// (a PROTOTYPE) the dreads' tells (dreadTurn): every `every` s (half that for the first) one winds over `wind` s, its feet
// planted, a shape on the ground filling as the Ring's do (world.js), and lands on whoever of the party is still in it as
// `hurt` of their max HP (roomTells), with its own after it: the snip takes `mp` of their max MP; the rush carries the
// Sheeted down its lane to its end and knocks down (`knock` s); the hush blinks the Hush to the far side of the company's
// back line first, and its ring takes their skills `hushed` s; the door's lane pulls them `pull` tiles toward it, then
// knocks them down; the words raise `echoes` Sleepers along their lane, never more than `max` up. `reach`: how near its
// mark must be for it to start one. The cone's arc is the renderer's (world.js CONE_ARC). `lead`: the heavy clip's wind
// before its impact, so the blow lands with the tell
export const DREAD = {
  snip:  { every: 6, wind: 1.1, reach: 4.5, r: 4.4, arc: (2 * Math.PI) / 3, hurt: 0.16, mp: 0.3, lead: 0.55 },
  rush:  { every: 8, wind: 1.2, reach: 9, r: 9, lane: 2.4, hurt: 0.18, knock: 0.6, lead: 0.5 },
  hush:  { every: 7, wind: 1.0, reach: 14, r: 3.4, hurt: 0.06, hushed: 2.2, lead: 0.4 },
  door:  { every: 8, wind: 1.3, reach: 8, r: 8, lane: 2.2, pull: 3.5, hurt: 0.08, knock: 1.4, lead: 0.45 },
  words: { every: 9, wind: 1.5, reach: 13, r: 12, lane: 2.6, hurt: 0.32, echoes: 2, max: 4, lead: 0.6 },
};
export const ENEMY_KINDS = Object.keys(ENEMIES);
/** (v1.87) the room a melee blow is struck across: every melee reach, the party's and every foe's, is this much longer than
 *  its table says, with the personal space widened to match (SEP_XB), so fighters stand a step apart rather than in each
 *  other. Ranged reaches are as they were. */
export const MELEE_GAP = 0.5;
for (const t of [CLASS_FIGHT, ENEMIES]) for (const e of Object.values(t)) if (!e.bolt) e.range = Math.round((e.range + MELEE_GAP) * 100) / 100;
// Who fills a site's waves (sites.js `family`): the melee pair and the ranged pair a wave draws from
// (the same draws for every family, so the Old Barrows' waves are as they were), the elite's kind,
// and whether they're Ashbound (Turn Undead reaches only those). Wickham Keep's second floor is the
// diggers': Redhand and the Ashbound they dug up. `families`: per floor, where a site's differ.
/** @type {Record<string, { melee: [string, string], ranged: [string, string], elite: string, undead: (k: string) => boolean }>} */
export const FAMILIES = {
  ashbound: { melee: ['minion', 'warrior'], ranged: ['rogue', 'mage'], elite: 'warrior', undead: () => true },
  redhand: { melee: ['cutthroat', 'brute'], ranged: ['crossbow', 'crossbow'], elite: 'brute', undead: () => false },
  diggers: { melee: ['cutthroat', 'minion'], ranged: ['crossbow', 'rogue'], elite: 'brute', undead: (k) => k === 'minion' || k === 'rogue' },
  chapel: { melee: ['minion', 'warrior'], ranged: ['rogue', 'acolyte'], elite: 'warrior', undead: (k) => k !== 'acolyte' },
  goblin: { melee: ['goblin', 'bruiser'], ranged: ['archer', 'hexer'], elite: 'bruiser', undead: () => false },
  // (v1.58) the vermin: Wickham Keep's Old Cellars, gone to the spiders; the Old Barrows' Cutting, the diggers and the grave
  // rats come up with their spoil (the risen minion's place the rat's), Old Gutter leading
  cellar: { melee: ['rat', 'spider'], ranged: ['spinner', 'spinner'], elite: 'spider', undead: () => false },
  cutting: { melee: ['cutthroat', 'rat'], ranged: ['crossbow', 'rogue'], elite: 'gutter', undead: (k) => k === 'rogue' },
  // (v1.60) the Proving Pens (sites.js, a trial site at 4): each of the bestiary in a pen of its own, the vermin together,
  // and all four new together; the wraith undead wherever it stands (Turn Undead reaches it)
  beetles: { melee: ['firebeetle', 'firebeetle'], ranged: ['firebeetle', 'firebeetle'], elite: 'firebeetle', undead: () => false },
  gobs: { melee: ['gob', 'gob'], ranged: ['gob', 'gob'], elite: 'gob', undead: () => false },
  wraiths: { melee: ['wraith', 'wraith'], ranged: ['wraith', 'wraith'], elite: 'wraith', undead: () => true },
  golems: { melee: ['golem', 'golem'], ranged: ['golem', 'golem'], elite: 'golem', undead: () => false },
  vermin: { melee: ['rat', 'spider'], ranged: ['spinner', 'spinner'], elite: 'gutter', undead: () => false },
  bestiary: { melee: ['gob', 'golem'], ranged: ['firebeetle', 'firebeetle'], elite: 'wraith', undead: (k) => k === 'wraith' },
  // the Fens (M8, sites.js): the Toadking's men and the ghouls they keep off; the Cult's harvest with the bound lock-men
  // under it, at the Sickpools with the ghouls and the witches, and among the drowned clergy at the Abbey
  reedmen: { melee: ['fenghoul', 'reedcutter'], ranged: ['fowler', 'bogwitch'], elite: 'reedcutter', undead: () => false },
  // (v1.83) the Mound's own: the Toadking's men with his toads, the mire toad where the ghoul was; on the burying-ground
  // floors below, the reeve gives way to a gulper
  toadmen: { melee: ['mudtoad', 'reedcutter'], ranged: ['fowler', 'bogwitch'], elite: 'reedcutter', undead: () => false },
  boathall: { melee: ['mudtoad', 'reedcutter'], ranged: ['fowler', 'bogwitch'], elite: 'gulper', undead: () => false },
  // the Cold Seam (GDD v1.124): the old pithead, where the haulers work the goblins' shift; then the warren itself
  pithead: { melee: ['gob', 'hauler'], ranged: ['archer', 'hexer'], elite: 'hauler', undead: () => false },
  warren: { melee: ['gob', 'bruiser'], ranged: ['archer', 'hexer'], elite: 'hauler', undead: () => false },
  // (v1.138) the Shuttered Inn: the Redhand's crew in the taproom, knives and cudgels and one crossbow in the gallery
  // (a ranged slot's other half a cutthroat: the Redhand's own two crossbows, at 20 in the inn's open rooms, wiped the
  // right party by wave 7–9 on three seeds in eight; this mix holds 11–14 on nine, tools/balance/roomlv.mjs)
  taproom: { melee: ['cutthroat', 'brute'], ranged: ['crossbow', 'cutthroat'], elite: 'brute', undead: () => false },
  // (v1.126) the Assay Yards, the Forgehall, the Cinderworks and the Magma Vault (the build sheet, docs/reach-plan.md)
  yards: { melee: ['assay_guard', 'cutthroat'], ranged: ['assay_xbow', 'crossbow'], elite: 'brute', undead: () => false },
  quota: { melee: ['assay_guard', 'hauler'], ranged: ['assay_xbow', 'assay_xbow'], elite: 'hauler', undead: () => false },
  forge: { melee: ['forgewight', 'renegade'], ranged: ['mage', 'mage'], elite: 'forgewight', undead: (k) => k !== 'renegade' },
  deepforge: { melee: ['forgewight', 'warrior'], ranged: ['mage', 'mage'], elite: 'forgewight', undead: () => true },
  works: { melee: ['assay_guard', 'cinderhound'], ranged: ['furnacepriest', 'assay_xbow'], elite: 'cinderhound', undead: () => false },
  vault: { melee: ['cinderhound', 'warrior'], ranged: ['furnacepriest', 'furnacepriest'], elite: 'cinderhound', undead: (k) => k === 'warrior' },
  lockcult: { melee: ['minion', 'harvester'], ranged: ['rogue', 'acolyte'], elite: 'harvester', undead: (k) => k === 'minion' || k === 'rogue' },
  harvest: { melee: ['fenghoul', 'harvester'], ranged: ['rogue', 'bogwitch'], elite: 'harvester', undead: (k) => k === 'rogue' },
  drowned: { melee: ['drowned', 'harvester'], ranged: ['rogue', 'cantor'], elite: 'harvester', undead: (k) => k === 'drowned' || k === 'cantor' || k === 'rogue' },
  // (v1.150) the Drowned Mole: the corsairs picking the wharf and the drowned standing up under them; the moles' drowned
  wharf: { melee: ['corsair', 'sailor'], ranged: ['gunner', 'cantor'], elite: 'bosun', undead: (k) => k === 'sailor' || k === 'cantor' || k === 'bosun' },
  mole: { melee: ['sailor', 'drowned'], ranged: ['cantor', 'gunner'], elite: 'bosun', undead: (k) => k !== 'gunner' },
  // (v1.151) the Gull Fleet, living: its corsairs and war-hounds, its gunners and the Redhand crossbowmen on its pay, its
  // mates (the Gull Isles' two floors and the Lamp Fort)
  fleet: { melee: ['corsair', 'warhound'], ranged: ['gunner', 'crossbow'], elite: 'mate', undead: () => false },
  // (v1.151 step 5) the drowned fleet's crews marching on Brine Cross: Gannet's lamp holds them all (camps.js the stand)
  drowned_fleet: { melee: ['sailor', 'drowned'], ranged: ['cantor', 'cantor'], elite: 'bosun', undead: () => true },
  // (v1.154) Highmarch: its walls under siege (the legionaries and their hounds, the engineers and the Redhand's
  // crossbowmen in the march's pay), and the Seventh's Palace (the household's guard and the drowned Lucan keeps)
  siege: { melee: ['legionary', 'warhound'], ranged: ['engineer', 'crossbow'], elite: 'legionary', undead: () => false },
  palace: { melee: ['legionary', 'drowned'], ranged: ['crossbow', 'cantor'], elite: 'legionary', undead: (k) => k === 'drowned' || k === 'cantor' },
  // (v1.167, the Greenwood's first band, docs/greenwood-plan.md §3) Hollin Ford: the wood's wolves and the Cult's carters,
  // its buyers casting; the barn: the stirred tithe and the Ashbound clerks counting it
  ford: { melee: ['wolf', 'carter'], ranged: ['buyer', 'buyer'], elite: 'carter', undead: () => false },
  barn: { melee: ['barnwight', 'barnwight'], ranged: ['tallyman', 'tallyman'], elite: 'barnwight', undead: () => true },
  // (G4, §4c) the Tally-House: its Ashbound clerks in chains and the stirred tithe in the counting-house, the Cult's buyers
  // with them; the Abacus Floor's clerks and buyers (the sheet's: a tallyman in a melee slot is still his own ranged self)
  tally: { melee: ['tallyman', 'barnwight'], ranged: ['buyer', 'buyer'], elite: 'tallyman', undead: (k) => k !== 'buyer' },
  abacus: { melee: ['tallyman', 'tallyman'], ranged: ['buyer', 'buyer'], elite: 'tallyman', undead: (k) => k !== 'buyer' },
  // (G4) the Antler Stones' moot broken up (camps.js antler_moot, a stand): the Cult's carters and the thorn-wardens, buyers
  // casting behind them
  moot: { melee: ['carter', 'thornwarden'], ranged: ['buyer', 'buyer'], elite: 'thornwarden', undead: (k) => k === 'thornwarden' },
  // (G5, §4d) the Root Granary: the Thornway's wood (the thorn-wardens, the wolves, the boars), then the Root Vault (the
  // stirred tithe and the clerks counting it)
  thornway: { melee: ['thornwarden', 'wolf'], ranged: ['boar', 'wolf'], elite: 'thornwarden', undead: (k) => k === 'thornwarden' },
  rootvault: { melee: ['barnwight', 'barnwight'], ranged: ['tallyman', 'tallyman'], elite: 'barnwight', undead: () => true },
  // (H2, docs/heights-plan.md §3) the Pilgrims' Stair: the Lower Stair's frost revenants and snow-wolves, the Cult's inner
  // priests casting behind them; the Upper Stair's revenants and zealots; a zealot the elite of both
  stair: { melee: ['revenant', 'snowwolf'], ranged: ['inner_priest', 'inner_priest'], elite: 'zealot', undead: (k) => k === 'revenant' },
  upper: { melee: ['revenant', 'zealot'], ranged: ['inner_priest', 'inner_priest'], elite: 'zealot', undead: (k) => k === 'revenant' },
  // (H3, docs/heights-plan.md §4b) the Soulcracks: the Split's revenants and the glass-touched, the Cult's inner priests
  // (its lantern-bearers came down on floor 1) behind them, a zealot the elite; the Deep Crack's glass-touched and
  // revenants, the Ashbound's mages, a glass-touched the elite
  split: { melee: ['revenant', 'glasstouched'], ranged: ['inner_priest', 'inner_priest'], elite: 'zealot', undead: (k) => k === 'revenant' },
  deep: { melee: ['glasstouched', 'revenant'], ranged: ['mage', 'mage'], elite: 'glasstouched', undead: (k) => k === 'revenant' || k === 'mage' },
  // (H4, docs/heights-plan.md §4c) the Praetory: the Guard House's Praetorians and the Ashbound's revenants, their mages
  // behind them, a Praetorian the elite; the Glass Keep's glass-touched and Praetorians, the same mages, a Praetorian the
  // elite. (H5) the Hospice Charnel's: the house's dead and the glassed come in out of the cold, the Cult's inner priests
  // among them, a revenant the elite
  praetory: { melee: ['praetorian', 'revenant'], ranged: ['mage', 'mage'], elite: 'praetorian', undead: (k) => k === 'praetorian' || k === 'revenant' || k === 'mage' },
  glasskeep: { melee: ['glasstouched', 'praetorian'], ranged: ['mage', 'mage'], elite: 'praetorian', undead: (k) => k === 'praetorian' || k === 'mage' },
  charnel: { melee: ['revenant', 'glasstouched'], ranged: ['inner_priest', 'inner_priest'], elite: 'revenant', undead: (k) => k === 'revenant' },
  // (T2, docs/ember-throne-plan.md §3) the Ember Throne: the Cult's zealots and the faithful risen by the Rite in its
  // palace, the inner priests behind them, a Praetorian the elite; in the Pit the risen and the Ashbound's revenants, their
  // mages, a zealot the elite. (T5) the Undervaults hold both, by turns
  throne: { melee: ['zealot', 'rite_risen'], ranged: ['inner_priest', 'inner_priest'], elite: 'praetorian', undead: (k) => k === 'rite_risen' || k === 'praetorian' },
  pit: { melee: ['rite_risen', 'revenant'], ranged: ['mage', 'mage'], elite: 'zealot', undead: (k) => k === 'rite_risen' || k === 'revenant' || k === 'mage' },
  // (a PROTOTYPE, docs/dream-region-proposal.md §7) the Lampdream's spawn points (camps.js): a dread and the Sleepers it
  // keeps; remembered, not risen (Turn Undead does nothing to them); no elite drawn (each camp's `elite` 0)
  dream: { melee: ['sleeper', 'sleeper'], ranged: ['sleeper', 'sleeper'], elite: 'wickwife', undead: () => false },
};
// Bosses (M5, docs/m5-plan.md §3): a floor's stairs-down hall (sites.js `bosses`) opens with its boss and
// an escort; once the boss falls the room goes quiet for the visit. A boss is its `like` archetype's
// stats × its own (HP, ATK, DEF) at the hall's level, and has one signature mechanic:
//   call   (Captain Garrow) at 2/3 and 1/3 HP two of his men join him, and he takes half damage while they stand
//   kindle (the Robed Stranger) every KINDLE_S s the last foe slain rises again as an Ashbound minion
//   line   (the Standard of the Third Legion) Ashbound within LINE_R of it take half damage
//   swarm  (Old Skarn, the Scrag Warren) while he stands he drums, and every SWARM_S s two goblins come out of the
//          tunnels at the hall's far side, while fewer than SWARM_MAX of them are up: put him down and the drum stops
// `once`: a story boss falls for good (state.bosses counts kills; his hall then fights as any other).
// Events: 'bossWave' { id, name } · 'bossCall' { id, by, x, y, reached } · 'bossKindle' { id, by, tid, x, y } · 'bossSwarm' { id, by, x, y, n, reached }
// · 'bossMud' { id, by, x, y, n, reached } · 'bossIssue' { id, by, tid, x, y, raised? } · 'bossVespers' { id, by, tid, x, y } · 'bossFlood' { id, by, level, x, y }
// · 'bossDown' { id, name, first, x, y, lvl }. (by: the boss's id; tid / reached: those it raised, called, issued to: the
// renderer's moments, render/skillfx.js, follow them. Presentation only: nothing reads them back.)
// Gold that drops, from a kill or a chest (core.js), is cut to 70 % (2026-10-03, GDD §8), then halved to 35 % (GDD v1.104;
// the owner, 2026-11-15: "Half the gold drops across the board"): quest and board rewards, which are paid, are not.
export const GOLD_DROP = 0.35;
//   (M8.6, GDD §17 v1.36, world doc v1.27: the Fens' four)
//   mud     (the Toadking) every MUD_S s a patch of mud (hazards.js) under each of the party standing
//   cage    (Brother Teague) his lantern-cage stands at his side (an inert foe, CAGE_HP of his HP): while it's lit he mends
//           CAGE_MEND of his HP a second and takes half damage; broken, its soul goes free (a lamp and a soul)
//   vespers (the Drowned Choir) its cantors sing: while one stands every Ashbound foe in the hall mends VESPERS_MEND a
//           second; with fewer than two singing, every VESPERS_S s another stands up out of the stalls
//   bells   (the Abbess Below) every BELL_S s a bell, and the hall floods further in from its walls, FLOOD_STEP of the way
//           to its middle a bell (to FLOOD_MAX bells: about three quarters of the floor; hazards.js); it drains when she
//           falls (her choir-lamp breaks with her: lamps.js)
//   (v1.48, one dungeon a level)
//   issue   (the Quartermaster) every ISSUE_S s the last of his ranks to fall stands up whole where it fell, re-armed
//           (v1.54; none down: the most hurt living one, not himself, is made whole); one he stood up pays nothing again
//   sluice  (the Vatwarden) every SLUICE_S s a strip of the vat's sick water (hazards.js, SLUICE_R patches for SLUICE_T
//           s) runs across the hall through the party's middle, along one axis then the other
//   (v1.124, the Cinder Reach: world doc v1.53)
//   chutes  (the Foreman) every CHUTE_S s he blows the whistle for the shift change, and a load of slag comes down the
//           old chutes onto each chalked cross: a tell (hazards.js inTell) under each of the party standing, CHUTE_R
//           across, landing CHUTE_WIND s later as CHUTE_HURT of the max HP of whoever's still in it. The AI steps out
//           of a tell it's seen, as it does the Kingstone's. Event 'bossChutes' { id, by, x, y, n } and the tells' own.
//   (v1.126, the build sheet: docs/reach-plan.md)
//   scales  (the Weighmaster) every SCALES_S s he weighs the company: a tell under whichever member has the most life
//           left, SCALES_R across, landing SCALES_WIND s later as SCALES_HURT of their max HP: the company that spreads the
//           damage is the one he can't single out. 'bossScales' { id, by, tid, x, y }
//   anvil   (Oruth) every ANVIL_S s he turns to his anvil and forges for ANVIL_T s, not walking or striking; done, one of
//           his escort's kind rises at his side, an elite, re-armed ('bossAnvil' { id, by, tid, x, y }); hit for
//           ANVIL_SPOIL of his max HP while he works and the piece is spoiled ('bossAnvil' { …, spoiled: true })
//   flee    (Morrow Vane) at FLEE_AT of his life he runs: gone from the hall, which counts as his fall (his time away, the
//           story's boss objective; 'bossDown' { …, fled: true }, after 'bossFled' { id, x, y }); he pays as if he fell
//   tide    (the Harbourmaster, v1.150) every TIDE_S s the tide comes in over the mole: told TIDE_WARN s first ('bossTide'
//           { id, by, x, y, coming: true }), then the hall's edge floods TIDE_LEVEL bells' worth in from its walls (the
//           hazards' flooded edge, as the Abbess's) for TIDE_T s, and goes out ('bossFlood' level 0). While it's in,
//           the drowned standing in it mend TIDE_MEND of their HP a second. It drains when he falls.
//   boarding (Admiral Hesk, v1.151) every BOARD_S s two grapples (BOARD_LINES), each told BOARD_WIND s as a line from the
//           hall's edge to where it lands, about BOARD_AT from the company's middle; at the landing BOARD_N of his escort
//           (one: two, and six up, wiped the right party at 40 six seeds of six) swing in, unless one of the company stands within BOARD_R of it (the line cut). BOARD_MAX of his up at most.
//   shieldwall (the Seventh's Champion, v1.154) every WALL_S s (first at WALL_FIRST) he calls his wall: up to WALL_N of his
//           legionaries (those standing, and new ones to make up the line) stand in a line WALL_OUT in front of him across
//           the way to the company, WALL_GAP apart, for WALL_T s, facing out and striking what comes in reach; while two of
//           it stand unheld, a blow on him from in front lands at WALL_K. 'bossWall' { id, by, x, y, n, reached, dir }
//   canticle (Lucan, v1.154) every CANT_S s (first at CANT_FIRST) he sings for CANT_T s, standing still: a ring goes out
//           from him to CANT_R ('tell' kind 'canticle', nothing lands). Hurt CANT_BREAK of his max HP in it and the song
//           breaks; unbroken, up to CANT_N of the hall's fallen (the Quartermaster's list) stand up as his where they fell,
//           paying nothing again ('bossCanticle' { id, by, x, y, broken, reached }). At SPARE_AT of his life he sits down on
//           his steps: beaten, not killed ('bossSpared', then 'bossDown' { …, fled: true, spared: true }); his fall for the
//           story, as Vane's running is; in the story he's put on his steps to be spoken to (npcs.js lucan)
//   mark    (the Reeve's Clerk, v1.167) every MARK_S s he enters a member in his tally: the one with the most HP left, told
//           MARK_WARN s first ('bossMark' { id, by, tid, x, y, coming: true, wind }), then marked ('bossMark' { …, landed:
//           true, t: MARK_T, k: MARK_K }) for MARK_T s, taking MARK_K more from every blow, and struck off ('bossMark' { …,
//           ended: true }) when it runs out or he falls. His tallymen's own hits mark for less (TALLY_K, TALLY_T s: 'combat'
//           { t: 'tally', id, x, y, secs })
//   beads   (the Tally, G4) every BEAD_S s a bead slides on the great frame: told BEAD_WARN s first ('bossBeads' { id, by, x,
//           y, coming: true, wind, n }), then a tallyman steps out of the frame's foot for it ('bossBeads' { id, by, x, y,
//           landed: true, tid, n }: tid null when BEAD_MAX of his are already up; n the beads moved so far). x, y the frame's
//           foot (world.js great_frame), else where he stands
//   roots   (the Green Warden, G5) every ROOTS_S s three rings of marked ground (ROOTS_R across) on the company's feet
//           (made up to three about the hall), told ROOTS_WIND s ('tell' kind 'roots'; 'bossRoots' { id, by, x, y, coming:
//           true, wind, rings: [{ x, y, r }] }), then anyone still in one is rooted ROOTS_T s, feet held, blows still struck
//           ('bossRoots' { id, by, x, y, landed: true, tids }). The AI steps out of the rings it's seen, as of any tell
//   arrears (the Tithe-Reeve, G5) four soul-cages round the hall's edge (world.js soul_cage; else four of its edge cells),
//           a shield on him for each one shut: each cuts what he takes by ARREARS_K. A member standing within CAGE_AT of
//           a shut cage CAGE_OPEN s opens it, and a shield goes ('bossCage' { id: 'tithe_reeve', by, x, y, opened: true,
//           left }); at the fight's start 'bossCage' { id, by, x, y, cages: [{ x, y }], left } says where they stand. One of
//           the company (the rogue, else a companion who isn't the healer) goes to open them while any is shut. His fall
//           puts out the great lamp (lamps.js great_lamp: the lamp breaks, the tithe freed)
//   cornice (the Cult's rearguard, H2: the Pilgrims' Stair's Last Ledge) every CORNICE_S s CORNICE_N stretches of the
//           ledge's open edge (world.js `cornice`, the snow lip over the drop; else the hall's own edge) are marked, each a
//           run CORNICE_LEN tiles along it, the first under whoever of the company stands nearest the edge when one is
//           within CORNICE_NEAR of it. Told CORNICE_WIND s ('bossCornice' { id, by, x, y, coming: true, wind, spans:
//           [{ x0, y0, x1, y1 }] }, a span the tiles x0 ≤ x < x1, y0 ≤ y < y1; 'tell' kind 'cornice', a lane each), then
//           the snow goes over the drop: anyone on a span is knocked down CORNICE_DOWN s (`knocked`: no step, no blow) and
//           takes CORNICE_HURT of max HP ('bossCornice' { …, landed: true, spans, tids }). The AI steps off what it's
//           seen, as of any tell
//   choir   (the Glass Prior, H3: the Soulcracks' Choir) the hall's still rows of fused pilgrims (world.js `choir`:
//           `fused_pilgrim` props, CHOIR_MAX of them in the fight's room, found once a fight; a hall without has none and he
//           fights alone): every CHOIR_S s he wakes CHOIR_N, the still ones nearest him. Told CHOIR_WARN s before ('bossChoir'
//           { id, by, x, y, coming: true, wind, wake: [{ x, y, key }], left }; a 'tell' kind 'choir' each, r 1, harmless),
//           then their props go from world.props (the renderer stops drawing them) and each steps out as a glass-touched
//           ('bossChoir' { …, landed: true, wake: [{ x, y, key, eid }], left }). Finite: once all are woken he fights
//           alone. battle.choir lists them ({ x, y, key, told, woke }); a fight ended with him standing puts the woken back
//           (endBattle), so the next fight's choir is whole; once he falls they stay gone for the visit
//   standing (the guard-lamp, H4: the Praetory's Barracks Chapel) the lamp hangs on its chain over the altar (world.js
//           `guard_lamp`: it opens there) with its guard of four Praetorians round it; while it hangs (`hung`) it can't be
//           struck or hurt, never moves and never strikes ('combat' { t: 'immune' } on a blow). While it burns, a Praetorian
//           who falls lies where he fell (the same unit: hp 0, `lying`, `dead` held, `riseAt`) and stands up again
//           STANDING_S s later, whole ('bossStanding' { id, by, eid, x, y, coming: true, wind, at, n } then { …, landed: true });
//           he pays nothing while he'll stand (no farm). Brother Cobb's key drops the chain LAMP_KEY_S s into the fight, or
//           once a guard has fallen LAMP_TWICE times, told LAMP_WARN s ('bossLampDown' { id, by, x, y, coming: true, wind,
//           why: 'key' | 'twice', cobb } then { …, landed: true, cobb }; battle.cobb the chapel's doorway, where Cobb stands).
//           Down, it's struck as a boss, shielded by every Praetorian standing within LAMP_GUARD_R (`shieldBy`, 'bossShield'
//           { id, by, x, y, ids } when they change): a blow on it is split evenly between it and each, theirs landing on them
//           ('combat' { t: 'shared', x, y, id, by, amount }). Broken (lamps.js guard_lamp), every Praetorian in the fight
//           lies down for good, freed ('lampBroken'; 'bossLampBroken' { id, by, x, y, ids })
//   attention (the Glass Legate, H4: the Glass Keep's last hall) every ATTN_S s he calls the hall to attention, told
//           ATTN_WARN s ('bossAttention' { id, by, x, y, coming: true, wind, hold, ground: { x0, y0, x1, y1 } }: the hall's
//           middle third across its length, tiles, x1 and y1 exclusive); every foe on that ground but him holds its post,
//           rooted, and takes no blow for ATTN_T s ('bossAttention' { …, landed: true, ground, rooted: [ids] } then { …,
//           ended: true, rooted }; `attnUntil`; 'combat' { t: 'immune' } on a blow): the company spends the call on him. Each
//           call brings ATTN_N of his guard out of the frozen ranks onto the ground while fewer than ATTN_MAX Praetorians
//           stand (`called`: [{ id, x, y }] on the landing, among the rooted), so the hall is never his alone
//   verse   (the Vessel, T3: the Ember Throne's Pit, docs/ember-throne-plan.md §4) the finale, its four phases the ending as
//           told. It stands in the Ember Pit's mouth (world.stairwell's front: the pit is the floor's stair down), never
//           moves, never strikes but with its flame lanes: every FLAME_S s a lane of fire from it at one of the company
//           ('bossFlame' { id, by, x, y, tid, n }; a 'tell' kind 'flame' { x, y its own, r, dir, lane FLAME_LANE } FLAME_WIND
//           s, then FLAME_HURT of max HP on whoever's in it: roomTells). battle.kindler { x, y, state: 'preach' | 'walking' |
//           'in', tx, ty } is the Kindler at the pit's rim (a figure, never struck); battle.lucan is Lucan (an ally member,
//           battle.allies: `lucan`, `bound`, `singing`, `verse` 0..1, `standAt`), bound at the rim between his two guards
//           (its escort: zealots with `guardOf`, holding their posts, `wallAt`). 1, the ranks (100 % → VESSEL_LAST): every
//           RANKS_S s a rank of RANKS_N rite-risen walks in from the Ranks' doorway toward the pit, told RANKS_WARN s
//           ('bossRanks' { id, by, x, y, coming: true, wind, n, feed } then { …, landed: true, ids, feed }); a feeder never
//           strikes, and one that reaches the pit's mouth walks in and feeds it RANKS_FEED of its max HP ('bossFed' { id,
//           by, eid, x, y, heal }); one cut down first doesn't. 2, the last rank (at VESSEL_LAST): the Kindler walks in last
//           ('bossKindlerIn' { …, walking: true } then { …, landed: true }); the vessel flares FLARE_T s, its lanes twice as
//           often ('bossFlare' { on }); its ranks after come to fight, not to feed. 3, the last verse (once both guards are
//           down, or at VERSE_AT if they already were): Lucan sings VERSE_T s at his place ('bossVerse' { start, t, n }), and
//           the lanes and every foe go for him; downed, the verse breaks ('bossVerse' { broken, back }) and he stands again
//           VERSE_BACK s on ('bossVerse' { stood }) and starts over. Until it's sung the vessel holds at VESSEL_FLOOR of its
//           life (a blow on it there 'combat' { t: 'immune' }). 4, dark (the verse sung: 'bossVerseDone'): the flame out,
//           battle.dark; the vessel strikes nothing more, every rite-risen stands still (`still`), and it takes DARK_K of
//           every blow. Broken ('bossVesselBroken' { ids }): lamps.js `the_vessel`, its faithful freed; the finale (core.js)
//   vents   (the Stoker) every VENTS_S s the floor glows where slag will vent: a tell under each of the company and
//           VENTS_MORE more about the hall, VENTS_R across, landing VENTS_WIND s later as VENTS_HURT of max HP.
//           'bossVents' { id, by, x, y, n }
/** @type {Record<string, { name: string, like: string, hp: number, atk: number, def: number, speed?: number, xp: number, gold: number, mech: 'call' | 'kindle' | 'line' | 'swarm' | 'mud' | 'cage' | 'vespers' | 'bells' | 'issue' | 'sluice' | 'chutes' | 'scales' | 'anvil' | 'flee' | 'vents' | 'tide' | 'boarding' | 'shieldwall' | 'canticle' | 'mark' | 'beads' | 'roots' | 'arrears' | 'cornice' | 'choir' | 'standing' | 'attention' | 'verse' | 'words', escort: string[], once?: boolean, undead?: boolean, heirloom?: string, dread?: string }>} */
// (the owner, 2026-11-28: "retune the bosses themselves so the right party typically finishes around 30-50 % health and
// someone occasionally goes down"; measured with tools/balance/boss.mjs over every hall: the right party at the hall's
// level had won 76 of 76, its lowest health a median 71 %, someone down in 4 % of fights) every dungeon hall's boss
// strikes and holds this much harder than its own multiples say. Not the region's (event: their windows are tuned on
// their own, tools/balance/regionboss.mjs) nor the Mere Tower's wardens (tower.mjs)
// by: each hall's boss its own [hp, atk] (measured, each to its own: a flat 1.6× wiped the right party in every hall
// under 10 and left the Drowned Choir unbeaten in five minutes); hp, atk: on top of every one, 1 (the harness's knob:
// boss.mjs --tune)
export const BOSS_TUNE = { hp: 1, atk: 1, by: /** @type {Record<string, [number, number]>} */ ({
  quartermaster: [1.05, 1.24], goblin_chief: [1.0, 1.0], redhand_captain: [1.05, 1.12], rat_king: [1.05, 1.09], spider_queen: [1.05, 1.15],
  robed_stranger: [1.05, 1.18], standard: [1.05, 1.33], toadking: [1.05, 1.72], vatwarden: [1.05, 1.6], drowned_choir: [1.0, 1.3],
  abbess_below: [1.05, 1.96], foreman: [1.05, 1.48], weighmaster: [1.05, 1.45], oruth: [1.05, 1.24], stoker: [1.05, 1.54],
  harbourmaster: [1.05, 1.6], hesk: [1.05, 1.45], champion: [1.02, 1.0], lucan: [1.05, 1.27],
  green_warden: [1.05, 1.9], tithe_reeve: [1.05, 1.22],   // (G5: tuned below, docs/greenwood-plan.md §4d as built)
  the_tally: [1.05, 0.9],   // (G4: tuned below, docs/greenwood-plan.md §4c as built)
  reeves_clerk: [1.05, 1.35],   // (v1.167: 12 of 12 won at 50, 100–112 s, lowest 60–70 %; folds at 1.44: docs/greenwood-plan.md §4a as built)
  the_vessel: [1.3, 2.2],   // (T3: boss.mjs ember_throne 75 --floor 3, 12 seeds: see docs/ember-throne-plan.md "The sim as built (T2–T5)")
  guard_lamp: [1, 1.6],   // (H4: the atk its guard's, spawnWave. boss.mjs praetory 70 --floor 1, 12 seeds: won 12 of 12 in 106–149 s, the party's lowest 51–64 %, a median 58 %, the chain down at the second fall 14–19 s in; at [1.1, 1.7] it folds 3 of 12, at [1.15, 1.84] 6 of 12: the hall holds or folds, as the others: docs/heights-plan.md §4c as built)
  glass_legate: [0.85, 2.0],   // (H4: boss.mjs praetory 72 --floor 2, 12 seeds: won 11 of 12 in 152–186 s (the loss a wipe at 116 s), the party's lowest 42–60 %, a median 53 %; at 2.3 it folds 7 of 12; untuned every fight won at 58–66 %)
  glass_prior: [1.1, 2.6],   // (H3: boss.mjs at 68, 12 seeds: won 11 of 12 in 165–178 s (the loss a wipe at 56 s, the choir up round the healer), the party's lowest 51–59 %, a median 56 %, all eight of the choir woken every fight; at 2.7 it folds 3 of 4, at 2.6 none of 4 (1.0–1.5 HP): it holds or folds, as the other halls: docs/heights-plan.md §4b as built)
  rearguard: [1.37, 2.2],   // (H2: boss.mjs at 64, 12 seeds: won 11 of 12 in 134–165 s (the loss a wipe at 34 s, the escort up), the party's lowest 46–69 %, a median 61 %; at 2.4 it folds 2 of 12, as the other halls hold or fold: docs/heights-plan.md §4 as built)
}) };
/** a boss's tuning, its kind and entry (a hall's: BOSS_TUNE; a region's or a warden's: none) @param {string} k @param {any} B */
const tuneOf = (k, B) => { if (!B || B.event || B.tower || k.startsWith('warden_')) return null; const t = BOSS_TUNE.by[k]; return { hp: (t ? t[0] : 1) * BOSS_TUNE.hp, atk: (t ? t[1] : 1) * BOSS_TUNE.atk }; };
export const BOSSES = {
  redhand_captain: { name: 'Captain Garrow', like: 'brute', hp: 22, atk: 2.3, def: 1.6, speed: 3.0, xp: 12, gold: 30, mech: 'call', escort: ['cutthroat', 'crossbow'], once: true, heirloom: 'garrows_due' },
  robed_stranger: { name: 'The Robed Stranger', like: 'acolyte', hp: 38, atk: 2.8, def: 2.5, xp: 12, gold: 25, mech: 'kindle', escort: ['minion', 'minion'], once: true },
  goblin_chief: { name: 'Old Skarn', like: 'bruiser', hp: 26, atk: 2.1, def: 1.5, speed: 2.8, xp: 12, gold: 28, mech: 'swarm', escort: ['goblin', 'archer'], heirloom: 'skarns_drum' },
  standard: { name: 'The Standard of the Third Legion', like: 'warrior', hp: 34, atk: 2.2, def: 1.8, speed: 2.3, xp: 14, gold: 30, mech: 'line', escort: ['warrior', 'minion', 'rogue'], undead: true, heirloom: 'the_relief' },
  toadking: { name: 'The Toadking', like: 'reedcutter', hp: 18, atk: 2.1, def: 1.6, speed: 2.6, xp: 12, gold: 30, mech: 'mud', escort: ['gulper', 'fowler'], heirloom: 'the_last_tooth' },   // (v1.83: his gulper, Dumpling, at his side where a reed-cutter stood)
  // (a PROTOTYPE, docs/dream-region-proposal.md) the Lampdream's: the binder who spoke the order, in no site's hall (the Stage's
  // &boss= alone); its tell and its words a dread's (DREAD.words): no mechanic of a hall's own
  the_last_word: { name: 'The Last Word', like: 'wickwife', hp: 26, atk: 2.0, def: 1.7, speed: 2.2, xp: 14, gold: 30, mech: 'words', escort: ['sleeper', 'sleeper'], dread: 'words' },
  teague: { name: 'Brother Teague', like: 'harvester', hp: 16, atk: 2.1, def: 1.5, speed: 2.8, xp: 12, gold: 28, mech: 'cage', escort: ['drowned', 'rogue'], once: true, heirloom: 'teagues_name' },
  drowned_choir: { name: 'The Drowned Choir', like: 'cantor', hp: 26, atk: 2.0, def: 1.8, xp: 14, gold: 30, mech: 'vespers', escort: ['cantor', 'cantor', 'drowned'], undead: true, heirloom: 'vespers' },
  abbess_below: { name: 'The Abbess Below', like: 'drowned', hp: 36, atk: 2.5, def: 1.9, speed: 2.5, xp: 14, gold: 32, mech: 'bells', escort: ['drowned', 'cantor'], undead: true, heirloom: 'the_last_office' },
  // (v1.48, GDD §17, world doc v1.32) the Old Barrows' Quartermaster, and the Vatwarden at Vat Seven (the Locks' third floor)
  quartermaster: { name: 'The Quartermaster', like: 'warrior', hp: 24, atk: 1.9, def: 1.6, speed: 2.6, xp: 12, gold: 22, mech: 'issue', escort: ['warrior', 'minion'], undead: true },
  // (v1.59, the bestiary's bosses, not yet in any hall: each mirrors the boss whose mechanic it takes, the same HP, ATK
  // and DEF at its level) the Rat King swarms as Old Skarn does, rats in place of goblins; the Spider Queen calls her
  // brood at 2/3 and 1/3 as Captain Garrow calls his men, and hides behind them
  rat_king: { name: 'The Rat King', like: 'gutter', hp: 26, atk: 2.08, def: 1.8, speed: 3.0, xp: 12, gold: 28, mech: 'swarm', escort: ['rat', 'rat'] },
  spider_queen: { name: 'The Spider Queen', like: 'spider', hp: 23.2, atk: 2.3, def: 1.33, speed: 2.8, xp: 12, gold: 30, mech: 'call', escort: ['spider', 'spinner'] },
  // the region boss (GDD §19 v1.105, ring.js): the old stones' centre stone, a stone golem four times a man. Its HP very
  // high (× the companies in the Ring, ring.js hpStepOf), its plain blow slow and long (range: it's huge; body: the
  // ground it stands on, which blows reach across and nobody walks into); what kills is its three tells (ringTells)
  kingstone: { name: 'The Kingstone', like: 'golem', hp: 115, atk: 1.6, def: 1.5, speed: 1.1, xp: 0, gold: 0, mech: 'ring', escort: [], range: 5.5, body: 2.4, event: true },
  // Furnace Nine (v1.126, ring.js FURNACE): the Reach's region boss, the furnace-lamp relit and walking, slag in its belly; its
  // tells are the Kingstone's shapes, and it feeds on the fallen (battle.js ringTick)
  furnace_nine: { name: 'Furnace Nine', like: 'golem', hp: 115, atk: 1.6, def: 1.5, speed: 1.1, xp: 0, gold: 0, mech: 'ring', escort: [], range: 5.5, body: 2.4, event: true },
  // (v1.157) the Grace's master (ring.js GRACE): the Tidemark's region boss, a man's size among the companies, his ship's
  // broadside and her boarders the rest of it (ringTick)
  the_grace: { name: 'The Grace', like: 'bosun', hp: 210, atk: 2.0, def: 1.3, speed: 1.0, xp: 0, gold: 0, mech: 'ring', escort: [], range: 3.6, body: 1.1, event: true },
  // (G7) the Unpaid (ring.js UNPAID): the Greenwood's region boss, the Root Granary's tithe bound into one great figure of
  // sheaves at the Charcoal Clearing; its rows rise in lanes (ringTells)
  the_unpaid: { name: 'The Unpaid', like: 'golem', hp: 230, atk: 3.0, def: 1.5, speed: 1.1, xp: 0, gold: 0, mech: 'ring', escort: [], range: 5.5, body: 2.4, event: true },
  first_pilgrim: { name: 'The First Pilgrim', like: 'golem', hp: 280, atk: 3.9, def: 1.5, speed: 1.1, xp: 0, gold: 0, mech: 'ring', escort: [], range: 5.5, body: 2.4, event: true },   // (v1.147: the Heights' region boss, ring.js PILGRIM; v1.150 hp 115 → 215, atk 1.6 → 3.0: ×1.87, party.js liftOf(75), what the heroes gained at his level)
  // (v1.126, the build sheet: docs/reach-plan.md) the Reach's other four
  weighmaster: { name: 'The Weighmaster', like: 'brute', hp: 21, atk: 2.2, def: 1.7, speed: 2.8, xp: 13, gold: 32, mech: 'scales', escort: ['assay_guard', 'assay_xbow'], heirloom: 'short_weight' },
  oruth: { name: 'Oruth the Forgemaster', like: 'warrior', hp: 24, atk: 2.3, def: 1.8, speed: 2.4, xp: 14, gold: 34, mech: 'anvil', escort: ['forgewight', 'forgewight'], undead: true, heirloom: 'oruths_last_commission' },
  morrow_vane: { name: 'Morrow Vane', like: 'cutthroat', hp: 18, atk: 2.0, def: 1.5, speed: 3.0, xp: 13, gold: 40, mech: 'flee', escort: ['assay_guard', 'assay_xbow'] },
  hesk: { name: 'Admiral Hesk', like: 'mate', hp: 22, atk: 2.4, def: 1.8, speed: 2.8, xp: 15, gold: 40, mech: 'boarding', escort: ['corsair', 'gunner'], heirloom: 'the_letter_of_marque' },   // (v1.151, the Gull Isles' great cabin)
  champion: { name: "The Seventh's Champion", like: 'legionary', hp: 20, atk: 2.7, def: 1.8, speed: 2.5, xp: 15, gold: 42, mech: 'shieldwall', escort: ['legionary', 'engineer'], heirloom: 'the_laurel' },
  lucan: { name: 'Lucan Varro', like: 'cantor', hp: 64, atk: 3.6, def: 2.2, speed: 2.6, xp: 16, gold: 48, mech: 'canticle', escort: ['legionary', 'cantor'], once: true, heirloom: 'the_chapel_box' },
  green_warden: { name: 'The Green Warden', like: 'thornwarden', hp: 42, atk: 2.3, def: 1.8, speed: 2.5, xp: 16, gold: 46, mech: 'roots', escort: ['thornwarden', 'wolf'], undead: true, heirloom: 'the_wardens_thorn' },   // (G5, the Root Granary's Granary Door)
  tithe_reeve: { name: 'The Tithe-Reeve', like: 'barnwight', hp: 75, atk: 2.4, def: 1.9, speed: 2.5, xp: 17, gold: 50, mech: 'arrears', escort: ['barnwight', 'tallyman'], undead: true, heirloom: 'paid_in_full' },   // (G5, the Root Vault's Lamp Hall: Act V's end)
  the_tally: { name: 'The Tally', like: 'tallyman', hp: 84, atk: 1.8, def: 2.1, speed: 2.4, xp: 16, gold: 46, mech: 'beads', escort: ['tallyman', 'buyer'], undead: true, heirloom: 'the_last_bead' },   // (G4, the Tally-House's great frame: the Clerk's like, bigger)
  reeves_clerk: { name: "The Reeve's Clerk", like: 'tallyman', hp: 72, atk: 2.2, def: 2.0, speed: 2.6, xp: 15, gold: 44, mech: 'mark', escort: ['tallyman', 'barnwight'], undead: true, heirloom: 'the_clerks_tally' },   // (v1.167, Hollin Ford Barn's loft)
  // (H2, docs/heights-plan.md §4) the Cult's rearguard on the Pilgrims' Stair's Last Ledge: an inner-circle priest, the inner
  // priest's like and grander, left to hold the Stair while Lucan is taken on up; the cornice under him. Deacon Sumner
  // (world doc v1.85 §3.4, §8); his heirloom the Kindler's Note
  // (H3, docs/heights-plan.md §4b) the Glass Prior: a prior of the Frozen Hospice long ago, who went down into the
  // Soulcracks after the Fall to bring the pilgrims home, sat down among them, and was glassed there with them; the
  // Cult's drawing of the light has woken him. The glass-touched's like, grander; his escort a revenant; his choir.
  // Prior Gervase (world doc v1.86 §3.4); his heirloom Gervase's Key
  glass_prior: { name: 'Prior Gervase', like: 'glasstouched', hp: 44, atk: 2.1, def: 2.0, speed: 2.4, xp: 17, gold: 52, mech: 'choir', escort: ['revenant'], heirloom: 'gervases_key' },
  // (H4, docs/heights-plan.md §4c) the Praetory's two: the guard-lamp, the great pale-iron lamp the Praetorians were bound
  // to, burning on its chain over the Barracks Chapel's altar (it neither moves nor strikes: its guard of four does; its
  // heirloom All Posts Kept); the Glass Legate, the Empress's officer glassed at every joint in her hall, her letter to
  // Livia at his belt (world doc §6; his heirloom the Legate's Case, the letter the Chronicle's)
  guard_lamp: { name: 'The Guard-Lamp', like: 'praetorian', hp: 40, atk: 1, def: 2.0, speed: 0.01, xp: 17, gold: 52, mech: 'standing', escort: ['praetorian', 'praetorian', 'praetorian', 'praetorian'], heirloom: 'all_posts_kept' },
  glass_legate: { name: 'The Glass Legate', like: 'praetorian', hp: 56, atk: 2.2, def: 2.0, speed: 2.6, xp: 17, gold: 52, mech: 'attention', escort: ['praetorian', 'praetorian'], undead: true, heirloom: 'the_legates_case' },
  // (T3, docs/ember-throne-plan.md §4) the finale: the Vessel in the Ember Pit's mouth, the Kindler's voice in it; it never
  // moves or strikes but by its flame lanes (its atk theirs); its escort Lucan's two guards; its heirloom a piece of its rim
  the_vessel: { name: 'The Vessel', like: 'rite_risen', hp: 60, atk: 1.6, def: 2.0, speed: 0.01, xp: 20, gold: 60, mech: 'verse', escort: ['zealot', 'zealot'], heirloom: 'the_vessels_rim' },
  rearguard: { name: 'Deacon Sumner', like: 'inner_priest', hp: 78, atk: 2.2, def: 2.0, speed: 2.6, xp: 17, gold: 50, mech: 'cornice', escort: ['revenant', 'zealot'], heirloom: 'the_kindlers_note' },
  harbourmaster: { name: 'The Harbourmaster', like: 'bosun', hp: 21, atk: 2.3, def: 1.8, speed: 2.5, xp: 14, gold: 36, mech: 'tide', escort: ['sailor', 'bosun'], undead: true, heirloom: 'the_berths_book' },   // (v1.150, the Drowned Mole)
  stoker: { name: 'The Stoker', like: 'furnacepriest', hp: 22, atk: 2.3, def: 1.7, speed: 2.6, xp: 14, gold: 36, mech: 'vents', escort: ['cinderhound', 'furnacepriest'] },
  foreman: { name: 'The Foreman', like: 'bruiser', hp: 20, atk: 2.1, def: 1.6, speed: 2.8, xp: 13, gold: 30, mech: 'chutes', escort: ['hauler', 'archer'], heirloom: 'the_whistle' },   // (Gritch, the Cold Seam's tally cave, v1.124)
  vatwarden: { name: 'The Vatwarden', like: 'harvester', hp: 20, atk: 2.2, def: 1.6, speed: 2.7, xp: 13, gold: 30, mech: 'sluice', escort: ['fenghoul', 'bogwitch'] },
  ...WARDENS,   // the Mere Tower's (tower.js): a warden every tenth wave
};
export const KINDLE_S = 12, LINE_R = 4, SWARM_S = 10, SWARM_MAX = 4;
export const STALL_R = 3, ISSUE_S = 10, FELL_MAX = 6, SLUICE_S = 11, SLUICE_R = 1.5, SLUICE_T = 6, SLUICE_L = 8;
export const CHUTE_S = 12, CHUTE_WIND = 2.4, CHUTE_R = 1.8, CHUTE_HURT = 0.32;
export const SCALES_S = 11, SCALES_WIND = 2.2, SCALES_R = 1.7, SCALES_HURT = 0.45, ANVIL_S = 18, ANVIL_T = 4, ANVIL_SPOIL = 0.05, FLEE_AT = 0.25;
export const VENTS_S = 10, VENTS_WIND = 2.0, VENTS_R = 1.6, VENTS_HURT = 0.3, VENTS_MORE = 3;
export const TIDE_S = 15, TIDE_WARN = 2.5, TIDE_T = 7, TIDE_LEVEL = 2, TIDE_MEND = 0.02;   // (v1.150: the Harbourmaster's tide)
export const STAND_STEP = 0.08, STAND_ELITE = 4, STAND_MORE = 2;   // (v1.152, a stand's waves, camps.js `stand`: two more than a room's, a step up each, an elite every fourth. The right party at 40 with the League holds Brine Cross in 146–161 s; without them it fell at wave 7, two seeds of three)
export const SHIELD_K = 0.6, SHIELD_LOCK = 0.45, LOCK_R = 2.4, SHIELD_FRONT = 0.5, PITCH_R = 1.3, PITCH_T = 5, PITCH_MAX = 3;   // (v1.154: the legionaries' tower shields, the engineers' pitch)
export const WALL_S = 15, WALL_FIRST = 3, WALL_N = 3, WALL_T = 9, WALL_OUT = 2.4, WALL_GAP = 1.6, WALL_K = 0.5;   // (v1.154: the Champion's wall)
export const CANT_S = 16, CANT_FIRST = 6, CANT_T = 5, CANT_R = 7, CANT_BREAK = 0.06, CANT_N = 3, SPARE_AT = 0.1;   // (v1.154: Lucan's Canticle)
export const BEAD_S = 9, BEAD_WARN = 1.5, BEAD_MAX = 4;   // (G4: the Tally's beads)
export const ROOTS_S = 8, ROOTS_WIND = 1.6, ROOTS_T = 2.5, ROOTS_R = 1.8, ROOTS_N = 3;   // (G5: the Green Warden's roots)
export const CAGES_N = 4, ARREARS_K = 0.2, CAGE_AT = 1.8, CAGE_OPEN = 2;   // (G5: the Tithe-Reeve's soul-cages)
// (H2) a room's allies (plans.js `allies`, battle.js roomAllies): who they are (classes at the room's level, a grade, a
// weapon base, the look the renderer draws them in: an actor; `tag` set true on each), the event their turn is told by, and
// the flag the first time sets. The Redhand: two of Nan Ruddock's crossbows (rogues with the heavy crossbow, the Redhand's
// crossbowman's look), on the Pilgrims' Stair's Bell Ledge
export const ALLY_BANDS = { redhand: { name: 'Redhand crossbow', cls: ['rogue', 'rogue'], grade: 'steady', weapon: 'heavybow', actor: 'redhand_crossbow', tag: 'redhand', event: 'redhandTurn', flag: 'redhand_turned' } };
export const STANDING_S = 4, LAMP_KEY_S = 20, LAMP_WARN = 1.5, LAMP_TWICE = 2, LAMP_GUARD_R = 4;   // (H4: the guard-lamp's `standing`)
// (T3: the Vessel's `verse`) its ranks, the Kindler, the flare, its lanes, the verse and the dark
export const RANKS_S = 12, RANKS_WARN = 1.5, RANKS_N = 2, RANKS_FEED = 0.04, RANKS_REACH = 1.8, RANKS_FIRST = 4, VESSEL_LAST = 0.6, KINDLER_SPEED = 1.6, FLARE_T = 10;
export const FLAME_S = 6, FLAME_WIND = 1.6, FLAME_LANE = 1.8, FLAME_HURT = 0.3, FLAME_PAST = 3;
export const RANKS_WALK = 0.6, RANKS_NEAR = 9, RANKS_IN = 4;   // (a rank walks in at this share of its pace: slow enough to be cut down on the way)
export const VERSE_AT = 0.4, VERSE_T = 20, VERSE_BACK = 6, VESSEL_FLOOR = 0.15, DARK_K = 3, LUCAN_GUARD = 1.6, LUCAN_SIDE = 6;
export const ATTN_S = 12, ATTN_WARN = 1.5, ATTN_T = 4, ATTN_N = 2, ATTN_MAX = 4;   // (H4: the Glass Legate's attention, and the guard it calls out of the ranks)
export const CHOIR_S = 10, CHOIR_WARN = 1.5, CHOIR_N = 2, CHOIR_MAX = 8;   // (H3: the Glass Prior's choir)
export const CORNICE_S = 11, CORNICE_WIND = 2, CORNICE_N = 2, CORNICE_LEN = 4, CORNICE_NEAR = 4, CORNICE_DOWN = 1.5, CORNICE_HURT = 0.45;   // (H2: the rearguard's cornice)
export const MARK_S = 10, MARK_WARN = 1.5, MARK_T = 6, MARK_K = 0.4, TALLY_T = 4, TALLY_K = 0.15;   // (v1.167: the Reeve's Clerk's mark, his tallymen's)
/** what more a member takes while marked (v1.167): the Clerk's mark (MARK_K), a tallyman's (TALLY_K), at the sim's time
 *  @param {any} m @param {number} t */
export const markedK = (m, t) => (t < (m.clerkUntil || 0) ? 1 + MARK_K : 1) * (t < (m.tallyUntil || 0) ? 1 + TALLY_K : 1);
export const BOARD_S = 18, BOARD_WIND = 3, BOARD_R = 1.8, BOARD_N = 1, BOARD_LINES = 2, BOARD_MAX = 4, BOARD_AT = 3.5, BOARD_MIN = 4, BOARD_LANE = 0.35;   // (v1.151: Hesk's boarding)
export const MUD_S = 9, MUD_R = 1.8, MUD_T = 6, CAGE_HP = 0.35, CAGE_MEND = 0.025, VESPERS_S = 12, VESPERS_MEND = 0.02, BELL_S = 12, FLOOD_MAX = 4, FLOOD_STEP = 0.12;
/** does a blow on this foe land at half? A boss whose called men still stand; an Ashbound (not a boss)
 * within LINE_R of a standing Standard @param {any} tgt @param {any[]} foes */
export function halved(tgt, foes) {
  const up = (o) => o.hp > 0 && !o.dead;
  if (tgt.boss && tgt.guards && tgt.guards.length && foes.some((o) => tgt.guards.includes(o.id) && up(o))) return true;
  if (tgt.boss && tgt.cage && foes.some((o) => o.id === tgt.cage && up(o))) return true;   // Teague's cage still lit
  if (tgt.undead && !tgt.boss) return foes.some((o) => o.boss === 'standard' && up(o) && hypot(o.x - tgt.x, o.y - tgt.y) < LINE_R);
  return false;
}
/** (v1.154) is `by` in front of `tgt` (within 60° of where it faces, SHIELD_FRONT)? @param {any} tgt @param {any} by */
export const frontOf = (tgt, by) => { const fl = hypot(tgt.fx || 0, tgt.fy || 0), dx = by.x - tgt.x, dy = by.y - tgt.y, d = hypot(dx, dy); return fl > 0.01 && d > 0.01 && ((tgt.fx || 0) * dx + (tgt.fy || 0) * dy) / (fl * d) > SHIELD_FRONT; };
const heldNow = (e) => e.stun > 0 || e.frozen > 0 || e.knocked > 0;
/** what share of a blow from `by` lands on a foe (v1.154): a legionary's tower shield turns one from in front (SHIELD_K,
 *  SHIELD_LOCK shoulder to shoulder with another, within LOCK_R), none while he's held; the Champion's front, while two of
 *  his wall stand unheld (WALL_K) @param {any} tgt @param {any} by @param {any[]} foes */
export function shieldShare(tgt, by, foes) {
  if (!by || by.x === undefined) return 1;
  const up = (o) => o.hp > 0 && !o.dead && !heldNow(o);
  if (tgt.shield && !heldNow(tgt) && frontOf(tgt, by)) return foes.some((o) => o !== tgt && o.shield && up(o) && hypot(o.x - tgt.x, o.y - tgt.y) <= LOCK_R) ? SHIELD_LOCK : SHIELD_K;
  if (tgt.boss && BOSSES[tgt.boss] && BOSSES[tgt.boss].mech === 'shieldwall' && frontOf(tgt, by) && foes.filter((o) => o.wallOf === tgt.id && up(o)).length >= 2) return WALL_K;
  return 1;
}
/** the foes a nova reaches from `m`: within its radius, standing (not rising), and Ashbound only for
 * Turn Undead (`undead`) @param {any} A @param {any[]} foes @param {any} m */
/** where a nova bursts: round the caster, or (a thrown one, Frost Nova: GDD v1.53) on the foe within `reach` with the
 *  most others within its radius, two at least; null when there's no such knot @returns {{ x: number, y: number } | null} */
export function novaCentre(A, foes, m, reach) {
  if (!A.thrown) return novaTargets(A, foes, m).length >= 2 ? m : null;
  let best = null, bn = 1;
  for (const o of foes) { if (o.dead || o.hp <= 0 || o.spawn > 0 || hypot(o.x - m.x, o.y - m.y) > reach) continue; const n = novaTargets(A, foes, o).length; if (n > bn) { bn = n; best = o; } }
  return best;
}
export const novaTargets = (A, foes, m) => foes.filter((o) => !o.dead && o.hp > 0 && !(o.spawn > 0) && (!A.undead || o.undead) && hypot(o.x - m.x, o.y - m.y) < A.radius);
/** the family filling this floor's waves @param {any} w */
/** the foes of a floor, or of one of its rooms: an authored room (plans.js) names its own (the Cutting's diggers, the Keep
 *  Yard's goblins), else the floor's @param {any} w @param {number} [room] */
export const familyOf = (w, room) => {
  const r = room !== undefined && w.level && w.level.plan ? w.level.rooms.find((q) => q.id === room) : null;
  if (r && r.family && FAMILIES[r.family]) return FAMILIES[r.family];
  const S = siteOf(w.site); return FAMILIES[(S.families && S.families[w.depth || 0]) || S.family] || FAMILIES.ashbound;
};
// A boss away (GDD v1.73, the owner: "after the boss is defeated.. regular npcs can still spawn. Show the timer for when
// the boss will reappear"): a boss put down is gone for BOSS_BACK seconds of game time (state.bossBack: id → state.t he's back).
// His room fights on meanwhile as any room does, the floor's own foes in waves (v1.117, the owner, 2026-11-15: "Every Boss
// room, when boss is defeated regular NPCs should still spawn"; it had stood empty), the waves going on straight after he
// falls; his time up, his next wave is his again (spawnWave). A story boss (`once`) comes back too: only his first fall
// counts for the story (state.bosses, bossDown's `first`) and pays his heirloom.
export const BOSS_BACK = 30 * 60;
/** the hall's boss while he's away: { id, left } (seconds), or null @param {any} state @param {string} site @param {number} depth */
export function bossAway(state, site, depth) { return bossGone(state, site && bossAt(site, depth || 0)); }
/** this boss while he's away: { id, left }, or null @param {any} state @param {string | null} id */
export function bossGone(state, id) {
  const at = id && state.bossBack ? state.bossBack[id] : 0;
  return id && at > state.t ? { id, left: at - state.t } : null;
}
/** a room's own boss while he's away (a floor's hall's, or a side room's: sideBoss): { id, left }, or null; the room's
 *  timer (v1.117: the room fights on meanwhile) @param {any} state @param {any} w @param {number} room */
export function roomBossAway(state, w, room) {
  if (!w || w.kind !== 'dungeon' || !w.level || room === undefined || room < 0) return null;
  const hall = !!w.level.descentRoom && w.level.descentRoom.id === room;
  return bossGone(state, hall ? bossAt(w.site, w.depth || 0) : sideBoss(w, room));
}
/** the boss a side room holds (v1.102, the Fens authored: Brother Teague in his cell off the Drowned Abbey's cloister):
 *  an authored floor's offshoot names its own (plans.js `boss`); a floor's hall's is bossAt's. null for any other room
 *  @param {any} w @param {number} room */
export function sideBoss(w, room) {
  const r = w && w.level && w.level.plan ? w.level.rooms.find((q) => q.id === room) : null;
  return r && (r.role === 'offshoot' || r.role === 'room') && r.boss ? r.boss : null;   // (v1.144: or a room: Morrow Vane's furnace hall, the Cinderworks' second floor)
}
const LULL = 4, OUT_OF_BATTLE_REGEN = 5, LULL_REGEN = 1.5, BOLT_SPEED = 26, AUTO_DELAY = 0.5;
// Animation timing the sim honours so hits land on the swing: a blow (or a bolt's release)
// comes WINDUP s after the attack starts (the baked attack clip's impact frame); a slain
// skeleton lies DEATH_T s (death clip, then a fade) before it's cleared.
export const WINDUP = 0.18, WINDUP_HEAVY = 0.38, DEATH_T = 1.1;
// a Vault's landing: s he stays crouched over the blow, the sword in the floor, before he fights on (render/leap.js)
export const LEAP_SETTLE = 0.45;
// Earthshatter's hop and Shadowstep's dash (v1.111, render/moves.js): s he stays down over the slam, she over her stab
export const HOP_SETTLE = 0.35, DASH_SETTLE = 0.3;
// Swings: light attacks alternate two baked clips (A / B); abilities (Cleave, Backstab,
// Firebolt) and every elite blow are HEAVY — a bigger clip whose impact frame comes later,
// so the blow lands WINDUP_HEAVY into it. atkKind tells the renderer which clip to play.
const MAX_SHOVE = 0.3;   // tiles per tick a personal-space push may move a unit
// personal space on screen (px): a 56 px figure with shield and blade spans ~32 px. (v1.87, the owner: "melee players/npc are
// too close when fighting - put a little bit of distance so they aren't on top of each other": the figures are models now,
// broader than the sprites were; 32 × 16 held a blow's two ends 2.8 tiles apart, and they stood in each other. 40 × 20, and
// every melee reach MELEE_GAP longer below, so a blow still lands from where they stand. Between two of a side the space is as
// it was: a pack still bunches, and the skills that wait for a knot of foes still find one)
const SEP_XB = 32, SEP_YB = 16, SEP_X = SEP_XB, SEP_Y = SEP_YB, SEP_FOE = 1.2;
// Melee stations around a target, as SCREEN directions (x right, y down): a 56 px figure is
// far taller than a tile is deep, so fighters stacked along the screen's vertical overlap
// badly while side-by-side ones don't. Attackers take the left/right stations first, then
// the four diagonals; a second ring waits further out when all six are held.
const STATIONS = [[1, 0], [-1, 0], [0.8, 0.6], [-0.8, 0.6], [0.8, -0.6], [-0.8, -0.6]].map(([a, b]) => {
  const wx = (a / 8 + b / 4) / 2, wy = (b / 4 - a / 8) / 2, l = hypot(wx, wy); return [wx / l, wy / l];   // screen → world unit vector
});
// The lull is 4 s at 1.5× regen, a breath (it had waited, at 5× regen, until everyone was back over
// 60 %: every wave started fresh and a room could be held forever). Companions who fell during a
// wave get back up at 25 % HP when it's cleared.
const REVIVE = 0.25, HERO_R = 0.32;   // HERO_R: the hero's collision radius (core.js PLAYER_RADIUS)
// Crowd control (GDD §5.2 v1.55): the holds (a foe in one takes no step, strikes no blow, looses no shot, and the blow it
// was winding up is cut), a boss's share of any hold or root, the breather after a hold, a knockdown's slide (tiles)
export const HOLDS = /** @type {const} */ (['stun', 'frozen', 'knocked']), BOSS_CC = 0.5, CC_IMMUNE = 2, KNOCK_SLIDE = 0.6;
/** how long a hold or a root of s seconds lasts on this foe: a boss half, an elite and the rest the full time; in the Bowl
 *  a company's member its bout's share (ccK, BOUT.cc) @param {any} e @param {number} s */
export const ccTime = (e, s) => (e.boss ? s * BOSS_CC : e.ccK ? s * e.ccK : s);
// (the owner, 2026-11-28, after the boss crowd-control measure: a slow holds a boss as a hold does, half; a slow also
// halves a foe's swings, so a Blizzard under a boss that stands its ground halved what he dealt for its whole span)
/** a slow's span on a foe (a boss half) @param {any} e @param {number} s */
export const slowTime = (e, s) => (e.boss ? s * BOSS_CC : s);
/** a planted field's slow on a foe (a boss feels half of it: 0.5 → 0.75) @param {any} e @param {number} k */
export const fieldSlowOf = (e, k) => (e.boss ? 1 - (1 - k) * BOSS_CC : k);
// The Bowl (GDD §17 v1.85, docs/bowl-arena-proposal.md): a bout's rules, BOUT, live in modes.js with every kind of
// play's (tuned by tools/balance/bowl.mjs: two healers otherwise outlast every clock); re-exported here, as it was
export { BOUT };
// the tiers' kinds that spend MP on damage or control: they wait on the MP a member keeps for its heals and guards (reserve)
const SPENDS = new Set(['leap', 'wave', 'slam', 'blades', 'fan', 'step', 'field', 'flare', 'gather', 'tomb', 'judge', 'roots']);
// Spare MP: a member holding SPARE_MP of its pool or more casts its tiers' damage and control on a single foe too (an area
// on one, a gap closed, a stun struck), spending down to it and no further: foes stand 2.8 apart, round whoever they fight
// (GDD v1.53), so two in an area came seldom, and the tiers' abilities were cast once or twice in a fight (seed 20260807, 18)
export const SPARE_MP = 0.7;
// the passives' reach (GDD v1.56): Hold the Line and Radiance round their member, Ancestral Guard's low
const HOLD_R = 3, GUARD_LOW = 0.3;
const COS_HALF = { 40: 0.9397, 60: 0.8660 };   // cos of half a fan's arc (detmath has no acos; a table, as XP_TABLE)

// The kind of play this fight is (modes.js, docs/shared-play-rules.md §9): the slot's, a spawn point's, the Tower's, a
// bout's or a raid's, and its rules (mode(): story, count, death, fallen, boon, heal, dmg, bossHome, xp, gold, waves, tide).
// A raid (raid.js, GDD §18 v1.97): core.js hands its run in (raidRun: null, or { won: Set 'depth:room', … }). A room holds
// the mode's waves on its tide and is then won, quiet for the run (raidRoom); a hall's boss is always home; a kill pays
// its xp and gold (stand-ins earn no XP: theirs isn't the player's); nobody is Fallen, and a wipe is onRaidLost, without
// a wipe's cost (the owner: "no penalty for loss").
export function createBattle({ state, bus, getWorld, seed, isWalkable, onDefeat, onDrop = () => {}, moveHero, raidRun = () => /** @type {any} */ (null), onRaidLost = () => {},
  ringHere = (/** @type {any} */ _c) => false, onRingReach = (/** @type {any} */ _c, /** @type {number} */ _i) => {} }) {   // (the Kingstone in the map: core.js ringNow, GDD §19)
  const mode = () => modeOf(battle, raidRun());   // (this fight's rules: modes.js)
  let rng = mulberry32(streamSeed(seed, 0xb477));
  let battle = null, nextId = 1, focusId = 0, pending = [], calmT = 0, leadCtl = null;   // leadCtl: your hero Downed, the stick's or a walk's hold on the last standing (steerLead)
  // (a PROTOTYPE, arpg.js) the Action-RPG rules, state.arpg: heroSwing, the hero's swing still winding up ({ tgt, cost,
  // interval, range, cut, done }: the stick can cut it, or plant the hero for it); packN, the last pack a wave was called
  // (its calm and its shared alert). Runtime only, never saved: a replay sends the same commands
  const arpgOn = () => !!state.arpg;
  let heroSwing = null, packN = 0;
    // calmT: seconds with no foe standing (pickCages)   // pending: blows and releases waiting on their wind-up

  // a room tile keeps its room id even where a corridor was carved through it; on the overland, a spawn point's arena
  // is its room (camps.js, GDD §10.3: a fight there is bounded as a room's is)
  const roomAt = (w, x, y) => {
    if (w.kind === 'overland') { const h = campNear(campsOf(w.region), x, y); return h ? CAMP_ROOM(h.i) : -1; }
    const c = w.level && w.level.cells.get(Math.floor(x) + ',' + Math.floor(y)); return c && c.kind === 'floor' && c.room >= 0 ? c.room : -1;
  };
  const hero = () => state.party[0];
  // whose this fight's waves are: the floor's, or in the Mere Tower the block of ten the climb is in (tower.js)
  const fam = (w) => (battle && battle.tower ? FAMILIES[blockFamily(battle.wave || 1)] : battle && battle.camp ? FAMILIES[battle.camp.family] : familyOf(w, battle ? battle.room : undefined));
  const towerK = () => towerTough(Math.max(1, battle ? battle.wave : 1)) * premiumOf(TOWER.level);
  const alive = (u) => u && !u.down && !u.fallen && u.hp > 0;
  // ── sides (the Bowl, GDD v1.85): a member is one of the party or, in a bout, one of the rival company (battle.bout.rivals,
  // listed among w.enemies too, so the party fights them as it fights any foe). A member's allies and foes are asked of it:
  // the party's are state.party and the room's foes, as they always were; a rival's, its own company and the party. A unit
  // with a `cls` is a member (a foe has none): when it's struck its guards, wards and passives count and it goes down,
  // where a foe pays out.
  const NONE = [];
  const rivalsOf = () => (battle && battle.bout ? battle.bout.rivals : NONE);
  const ours = () => (battle && battle.bout ? battle.bout.ours : battle && battle.ring ? battle.ring.all : battle && battle.side ? battle.side : state.party);   // (a stand: the party and the allies with it, battle.side)   // (a bout: the party as fielded, the hero alone or all; the Ring: every company in it)
  const allies = (m) => (m && m.rival ? rivalsOf() : ours());
  const foesOf = (m, w) => (m && m.rival ? ours() : w.enemies);
  const trialsOf = (m) => (m && (m.rival || m.ally) ? m.trials : state.trials);
  const isMember = (u) => !!u && u.cls !== undefined;
  const healK = () => mode().heal;                                                // (a bout's heals land at BOUT.heal)
  const boon = (st) => (mode().boon ? boonK(state, st) : 1);                      // (no shrine's boon carried into the Bowl)
  // stats in the fight: statsFor plus the guards up right now (Shield Wall, Smoke Step)
  // the company a member keeps (companions.js: auras, bonds, a Drinker's dry spell), in a fight
  const company = (m) => companyMods(m, allies(m), { depth: state.depth, innDay: state.innDay, day: Math.floor(state.t / DAY_S) });
  const combatStats = (m) => {
    const s = statsFor(m), b = m.buff, k = company(m);
    s.atk *= k.atk * boon('atk'); s.def *= k.def * boon('def');   // (a red / blue shrine's boon, shrines.js)
    if (b) { if (b.wall > 0) s.def = s.def * (1 + b.wallK); if (b.smoke > 0) s.dodge += b.smokeK; if (b.bless > 0) { s.atk = s.atk * (1 + b.blessK); s.def = s.def * (1 + b.blessK); } if (b.breath > 0) s.atk = s.atk * (1 + b.breathAtk); }
    const holy = fieldAt('consecrate', m.x, m.y, m); if (holy) s.def = s.def * (1 + holy.A.defK);   // (standing on its side's Consecrate)
    s.party = true; s.rival = !!m.rival;                        // (a member's, and whose: resolve's passives' edge)
    return s;
  };

  // runtime fields on party members (positions for companions; the hero is the player)
  function ensureRuntime(w, dt) {
    const p = state.player;
    state.party.forEach((m, i) => {
      if (m.mp === undefined) m.mp = statsFor(m).maxMp;
      if (i === 0) { m.x = p.x; m.y = p.y; }
      // catch up after a jump (travel, stairs, a load) — never mid-fight: a companion chasing
      // across a big room popped back to the hero in one tick (~14 tiles)
      else if (m.x === undefined || (!battle && hypot(m.x - p.x, m.y - p.y) > 14)) [m.x, m.y] = besideHero(w, p.x - 0.8 * i, p.y + 0.8);
      else unstick(m, w, p, dt);
      m.cd = m.cd || 0; m.act = m.act || 0;
    });
  }
  // (v1.175, docs/solmere-plan.md §6) in a solo world (Solmere) the companions are held on the hero's tile, not drawn;
  // every way out is a travel, whose reset places them in formation again in the world it comes to
  function placeCompanions() { const p = state.player, w = getWorld(); state.party.forEach((m, i) => { if (i) { [m.x, m.y] = w.solo ? [p.x, p.y] : besideHero(w, p.x + (i === 1 ? -1 : 1) * 0.9, p.y + 0.9); } }); }

  // Auto-unstick (the owner, 2026-10-04: "companions get stuck in a wall, especially when they flash forward to
  // catch up"). The catch-up and a placement put a companion at a fixed offset from the hero, wall or not, and one
  // inside a wall can't take a step (every step from it lands in the wall too). So: a placement takes the open floor
  // nearest the wanted spot that the hero can see (besideHero); each tick a companion found inside a wall moves to
  // the nearest open floor; and out of a fight, one that hasn't moved for STUCK_S while a wall stands between it and
  // the hero, more than STUCK_D tiles off, comes round to the hero's side. (stuckT is runtime, never saved.)
  const STUCK_S = 2, STUCK_D = 3;
  /** (x, y) if it's open floor, else the open floor nearest it that the hero can see, tile centres out to 3 tiles from the hero, else the hero's own spot */
  function besideHero(w, x, y) {
    const p = state.player;
    if (isWalkable(w, x, y)) return [x, y];                          // (the wanted spot is under a tile from the hero: no wall fits between)
    const hx = Math.floor(p.x), hy = Math.floor(p.y); let best = null, bd = Infinity;
    for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
      const cx = hx + dx + 0.5, cy = hy + dy + 0.5, d = hypot(cx - x, cy - y);
      if (d < bd && (dx || dy) && isWalkable(w, cx, cy) && lineOpen(w, p.x, p.y, cx, cy)) { bd = d; best = [cx, cy]; }
    }
    return best || [p.x, p.y];
  }
  /** the open floor nearest (x, y): tile centres in rings out to 3 tiles, else beside the hero */
  function openNear(w, x, y) {
    const tx = Math.floor(x), ty = Math.floor(y);
    for (let r = 1; r <= 3; r++) {
      let best = null, bd = Infinity;
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const cx = tx + dx + 0.5, cy = ty + dy + 0.5, d = hypot(cx - x, cy - y);
        if (d < bd && isWalkable(w, cx, cy)) { bd = d; best = [cx, cy]; }
      }
      if (best) return best;
    }
    return besideHero(w, x, y);
  }
  function unstick(m, w, p, dt) {
    if (m.fallen) return;
    if (!isWalkable(w, m.x, m.y)) { [m.x, m.y] = openNear(w, m.x, m.y); m.vx = m.vy = 0; m.stuckT = 0; bus.emit('unstuck', { id: m.id, x: m.x, y: m.y }); return; }
    const still = m.px === undefined || hypot(m.x - m.px, m.y - m.py) < 0.02;
    if (battle || m.down || !still || hypot(m.x - p.x, m.y - p.y) <= STUCK_D || lineOpen(w, p.x, p.y, m.x, m.y)) { m.stuckT = 0; return; }
    m.stuckT = (m.stuckT || 0) + dt;
    if (m.stuckT >= STUCK_S) { [m.x, m.y] = besideHero(w, p.x - 0.8, p.y + 0.8); m.vx = m.vy = 0; m.stuckT = 0; bus.emit('unstuck', { id: m.id, x: m.x, y: m.y }); }
  }

  // ── spawning ────────────────────────────────────────────────────────────────
  function spawnWave(w) {
    const b = battle, lvl = b.level;
    // the room's level sets the size, stats and mix (at most a third archers and mages); every fifth
    // wave an elite takes one slot; each wave of the visit rises with the tide
    const eliteWave = (b.wave + 1) % 5 === 0;
    const n = Math.max(1, Math.min(SIZE_CAP[b.size] || 99, waveSize(lvl)) - (eliteWave ? 1 : 0));
    // the tide: a step up from the last wave, to the top; after the top, back to the start
    if (b.wave > 0) {
      const T = mode().tide || tideOf(w, b.room);                // (a raid's rooms climb on its own tide)
      if (b.tide >= T.cap - 1e-9) { if (!T.hold) { b.tide = 0; bus.emit('tideTurned', { room: b.room }); } }   // (a raid's holds at its top: modes.js)
      else b.tide = Math.min(T.cap, b.tide + T.step);
    }
    const tough = (1 + b.tide) * premiumOf(lvl);
    const ranged = Math.max(b.wave % 2, Math.floor(n / 3));   // one in every second wave at least: two melee foes alone never touched a kiting mage
    const F = familyOf(w, b.room);
    const kinds = Array.from({ length: n }, (_, i) => i < ranged ? F.ranged[rng() < 0.5 ? 0 : 1] : F.melee[rng() < 0.55 ? 0 : 1]);
    const cells = b.cells, p = state.player, g = b.grid, reach = field(p.x, p.y);
    const reachable = (c) => reach[(c[1] - g.y0) * g.gw + (c[0] - g.x0)] < 65535;       // never behind a pool or pillar ring
    // a spawn point 9+ tiles off that the party can reach. The draws are as they always were; when none of
    // the 60 fits, the first reachable miss, else the first reachable cell. (It used to keep the
    // last draw, which could be a pool: a foe stood in it for good and the wave never ended; the M5 farm.)
    const spot = () => {
      let fall = null;
      // (and open ground: Brother Teague came up on the stairwell in his hall, a tile no blow reaches, his cage with him)
      const ok = (c) => reachable(c) && isWalkable(w, c[0] + 0.5, c[1] + 0.5);
      for (let t = 0; t < 60; t++) { const c = cells[(rng() * cells.length) | 0], x = c[0] + 0.5, y = c[1] + 0.5; if (!ok(c)) continue; if (hypot(x - p.x, y - p.y) > 9) return [x, y]; if (!fall) fall = [x, y]; }
      if (fall) return fall;
      const c = cells.find(ok) || cells.find(reachable) || [Math.floor(p.x), Math.floor(p.y)]; return [c[0] + 0.5, c[1] + 0.5];
    };
    if (b.tower) { spawnTower(w, b, spot); return; }            // the Mere Tower's own waves (below)
    if (b.camp && b.camp.stand) { spawnStand(w, b); return; }    // a stand's next wave up the road (below)
    if (b.camp) { spawnCamp(w, b); return; }                     // a spawn point's band (below)
    if (!b.boss && b.hallBoss && !raidRun() && !bossGone(state, b.hallBoss)) { b.boss = b.hallBoss; b.bossUp = false; }   // (his time up mid-visit: his wave next, v1.117)
    if (b.boss && !b.bossUp) {                                   // the hall opens with its boss and an escort (no tide yet)
      const B = BOSSES[b.boss], lampAt = B.mech === 'standing' ? propIn(w, b.room, 'guard_lamp') : B.mech === 'verse' ? pitMouth(w, b.room) : null, [bx, by] = lampAt || spot();   // (H4: the guard-lamp opens where it hangs; T3: the Vessel in the Ember Pit's mouth)
      const boss = foe(w, b.boss, lvl, bx, by, premiumOf(lvl), false, F, B);
      if (B.mech === 'verse') vesselOpen(w, boss, lvl, F, B);    // (T3) Lucan bound at the rim between his guards, the Kindler preaching
      else if (B.mech === 'standing') {                                // (H4) its guard of four round it, at the lamp's tune (it strikes nothing itself); Brother Cobb at the chapel's door
        const T = tuneOf(b.boss, B);
        B.escort.forEach((k, i) => { const [ex, ey] = onFloor(w, bx + (i % 2 ? 2.2 : -2.2), by + (i < 2 ? -1.6 : 2.2), bx, by); const u = foe(w, k, lvl, ex, ey, premiumOf(lvl), false, F); if (T) u.atk *= T.atk; });
        battle.cobb = doorwayOf(w, b.room);
      } else B.escort.forEach((k, i) => { const [ex, ey] = onFloor(w, bx + (i % 2 ? 1.4 : -1.4), by + 1 + i * 0.4, bx, by); const u = foe(w, k, lvl, ex, ey, premiumOf(lvl), false, F); if (B.mech === 'vespers' && k === 'cantor') u.singer = boss.id; });
      if (B.mech === 'cage') boss.cage = lantern(w, boss).id;
      b.bossUp = true; b.wave += 1;
      bus.emit('bossWave', { id: b.boss, name: B.name });
      bus.emit('wave', { wave: b.wave, level: lvl, tide: b.tide });
      return;
    }
    for (let i = 0; i < n; i++) {
      const [x, y] = spot(), elite = eliteWave && i === n - 1;
      foe(w, elite ? F.elite : kinds[i], lvl, x, y, tough, elite, F);
    }
    b.wave += 1;
    bus.emit('wave', { wave: b.wave, level: lvl, tide: b.tide, ...(eliteWave ? { elite: F.elite } : {}) });   // (elite: its kind, the HUD's call when it carries a full cage)
  }
  // a spawn point's band (camps.js, GDD §10.3): this fill's kinds at their posts round the fire or at the burrow's hole,
  // where they idled (no rising: already out); an elite in one fill of four, its last foe.
  // Each band a wave: cleared when it falls (step), and the next one after the spawn point's respawn if the party stays
  // a stand's wave (camps.js `stand`): a room's wave at its level, a step tougher each (STAND_STEP), an elite every
  // STAND_ELITE-th, coming in from the road (`from`), spread across it
  function spawnStand(w, b) {
    const c = b.camp, F = FAMILIES[c.family], next = b.wave + 1, eliteWave = next % STAND_ELITE === 0;
    const n = waveSize(b.level) + STAND_MORE - (eliteWave ? 1 : 0), tough = (1 + STAND_STEP * (next - 1)) * premiumOf(b.level), ranged = Math.floor(n / 3);
    b.tide = STAND_STEP * (next - 1);
    const pack = [];
    for (let i = 0; i < n + (eliteWave ? 1 : 0); i++) {
      const elite = eliteWave && i === n, k = elite ? F.elite : i < ranged ? F.ranged[i % F.ranged.length] : F.melee[(i + next) % F.melee.length];
      const y = c.y + c.stand.from[1] + (i - (n - 1) / 2) * 1.6 + (rng() - 0.5), x = c.x + c.stand.from[0] + (i < ranged ? 1.5 : 0) + rng();
      const [ox, oy] = isWalkable(w, x, y) ? [x, y] : openNear(w, x, y);
      pack.push(foe(w, k, b.level, ox, oy, tough, elite, F));
    }
    calmPack(pack);
    b.wave = next;
    bus.emit('wave', { wave: b.wave, level: b.level, tide: b.tide, camp: c.id, of: c.stand.waves });
  }
  function spawnCamp(w, b) {
    const c = b.camp, F = FAMILIES[c.family], band = bandOf(seed, c, campState(state, c.id).n), pack = [];
    band.kinds.forEach((k, i) => {
      const elite = band.elite && i === band.kinds.length - 1, [x, y] = postOf(c, i), [ox, oy] = isWalkable(w, x, y) ? [x, y] : openNear(w, x, y);
      const B = c.boss && k === c.boss ? BOSSES[k] : null;     // (a PROTOTYPE: the Lampdream's Last Word, a boss at its camp: its mechanic and its escort the band's)
      const u = foe(w, elite ? F.elite : k, b.level, ox, oy, premiumOf(b.level), elite, F, B);
      if (c.tough) toughen(u, toughOf(c, b.level, b.gearK));             // (the Lampdream's: its fights a test at the dreamer's level)
      u.spawn = 0;                                             // (already out, at their posts or the hole: no rising)
      if (!B && !c.tough) pack.push(u);                          // (the Lampdream's, a PROTOTYPE of its own, meet you awake)
    });
    calmPack(pack);
    if (c.boss && BOSSES[c.boss]) { b.boss = c.boss; b.bossUp = true; bus.emit('bossWave', { id: c.boss, name: BOSSES[c.boss].name }); }
    b.wave += 1;
    bus.emit('wave', { wave: b.wave, level: b.level, tide: 0, camp: c.id });
  }
  /** (a PROTOTYPE) a Lampdream camp's foe made tougher: [its health ×, its blows ×] (camps.js `tough`) @param {any} u @param {number[]} k */
  function toughen(u, k) { u.hp = u.maxHp = Math.round(u.maxHp * k[0]); u.atk *= k[1]; }
  // (a PROTOTYPE, docs/dream-region-proposal.md §7, round 6: "level 59 fights were easy") a Lampdream camp's dread, under
  // `callAt` of its health, calls its Sleepers back (camps.js `again`): they rise round it, once a fight, at its level and
  // toughness. No draw: where they rise is a ring round the dread
  function campCall(w) {
    const c = battle.camp, d = (w.enemies || []).find((e) => !e.idle && e.kind === c.band[0] && e.hp > 0 && !e.dead);
    if (!d || d.hp > d.maxHp * (c.callAt || 0.5)) return;
    battle.called = true;
    const F = FAMILIES[c.family], came = [];
    c.again.forEach((k, i) => {
      const a = (i / c.again.length) * 2 * Math.PI, [x, y] = onFloor(w, d.x + cos(a) * 2.2, d.y + sin(a) * 2.2, d.x, d.y);
      const u = foe(w, k, battle.level, x, y, premiumOf(battle.level), false, F); if (c.tough) toughen(u, toughOf(c, battle.level, battle.gearK)); came.push({ id: u.id, x: u.x, y: u.y });
    });
    bus.emit('dread', { t: 'call', id: d.dread || d.kind, by: d.id, x: d.x, y: d.y, reached: came });
  }
  // the Mere Tower's next wave (tower.js): a level-12 room's, TOUGH[n] strong, of its block's kind; every tenth a warden
  // and an escort of the block's. Its strength shows on the room pill as a tide would (b.tide).
  function spawnTower(w, b, spot) {
    const next = b.wave + 1, F = FAMILIES[blockFamily(next)], prem = premiumOf(b.level), tough = towerTough(next) * prem;
    b.tide = towerTough(next) - 1;
    if (wardenWave(next)) {
      const id = wardenAt(next), B = BOSSES[id], [bx, by] = spot();
      const u = foe(w, id, b.level, bx, by, tough, false, F, B); u.escort = [F.melee[0], F.ranged[0]];
      u.escort.forEach((k, i) => { const [ex, ey] = onFloor(w, bx + (i % 2 ? 1.4 : -1.4), by + 1 + i * 0.4, bx, by); foe(w, k, b.level, ex, ey, tough, false, F); });
      b.wave = next; b.bossUp = true; b.boss = id;
      bus.emit('bossWave', { id, name: B.name, tower: true });
      bus.emit('wave', { wave: b.wave, level: b.level, tide: b.tide, tower: true });
      return;
    }
    const eliteWave = next % 5 === 0, n = Math.max(1, waveSize(b.level) - (eliteWave ? 1 : 0)), ranged = Math.max(next % 2, Math.floor(n / 3));
    for (let i = 0; i < n; i++) {
      const [x, y] = spot(), elite = eliteWave && i === n - 1;
      foe(w, elite ? F.elite : i < ranged ? F.ranged[rng() < 0.5 ? 0 : 1] : F.melee[rng() < 0.55 ? 0 : 1], b.level, x, y, tough, elite, F);
    }
    b.wave = next;
    bus.emit('wave', { wave: b.wave, level: b.level, tide: b.tide, tower: true });
  }
  /** one foe into the fight: a kind's stats at the room's level × tough (tide and premium); an elite is
   * ×2.5 HP, ×1.3 ATK; a boss (B) its own multiples @param {any} w @param {string} k @param {number} lvl
   * @param {number} x @param {number} y @param {number} tough @param {boolean} elite @param {any} F @param {any} [B] */
  function foe(w, k, lvl, x, y, tough, elite, F, B = null) {
    const scale = 1 + 0.14 * (lvl - 1), atkScale = 1 + 0.12 * (lvl - 1), E = ENEMIES[B ? B.like : k], M = mode();   // (M.foeHp, foeAtk: a raid's tougher foes, modes.js)
    const T = tuneOf(k, B), hp = Math.round(E.hp * scale * tough * (elite ? 2.5 : 1) * (B ? B.hp : 1) * (T ? T.hp : 1) * foeHpOf(M, lvl));
    const u = { id: nextId++, kind: k, undead: B ? !!B.undead : F.undead(k), elite: elite || !!B, lvl, x, y, hp, maxHp: hp,
      atk: E.atk * atkScale * tough * (elite ? 1.3 : 1) * (B ? B.atk : 1) * (T ? T.atk : 1) * M.foeAtk * (B || !state.arpg ? 1 : ARPG.foeAtk), def: E.def * scale * (B ? B.def : 1),
      crit: E.crit, dodge: E.dodge, interval: E.interval, range: B && B.range ? B.range : E.range, speed: B && B.speed ? B.speed : E.speed, bolt: E.bolt, shield: !B && !!E.shield, tally: !B && !!E.tally,
      xp: E.xp * (elite ? 3 : 1) * (B ? B.xp : 1), gold: E.gold * (elite ? 4 : 1) * (B ? B.gold : 1), cd: 0.6 + rng() * 0.8, act: 0, flash: 0, dead: 0, dir: 2, moving: false, spawn: 0.5 };
    { const dr = B ? B.dread : ENEMIES[k] && ENEMIES[k].dread; if (dr) u.dread = dr; }   // (a PROTOTYPE: the Lampdream's dreads, dreadTurn)
    if (B && B.body) { u.body = B.body; u.anchor = true; }   // (the Kingstone: ground it stands on, never shoved)
    if (B) { u.boss = k; u.called = 0; u.guards = []; u.kindleT = 0; u.swarmT = 0; u.mudT = 0; u.vesT = 0; u.bellT = 0; u.issueT = 0; u.sluiceT = 0; u.sluiceN = 0; u.chuteT = 0; u.scalesT = 0; u.anvilT = 0; u.forging = 0; u.ventsT = 0; u.tideT = 0; u.tideIn = 0; u.tideTold = false; u.mend = 0; u.boardT = 0; u.boards = []; u.wallT = WALL_S - WALL_FIRST; u.cantT = CANT_S - CANT_FIRST; u.singing = 0; u.songHp = 0; u.markT = 0; u.markTold = null; u.markOn = null; u.markEnd = 0; u.beadT = 0; u.beadTold = false; u.beads = 0; u.rootsT = 0; u.shields = 0; u.corniceT = 0; u.choirT = 0; }
    if (B && B.mech === 'standing') { u.hung = true; u.lampT = 0; u.lampTold = null; u.lampDue = 0; u.shieldBy = []; u.anchor = true; }   // (H4: up on its chain; once down, ground nobody stands in)
    if (B && B.mech === 'attention') { u.attnT = 0; u.attnTold = null; u.attnOn = null; u.attnEnd = 0; }
    if (B && B.mech === 'verse') { u.anchor = true; u.v = { phase: 1, rankT: RANKS_S - RANKS_FIRST, rankTold: false, flameT: 0, flareUntil: 0, verseT: 0, verseN: 0, guardsEarly: false, aimN: 0, ranks: 0, fed: 0 }; }   // (T3: the Vessel's phases, battle.js `verse`)
    w.enemies.push(u);
    return u;
  }
  // ── the Action-RPG rules' pack (a PROTOTYPE, arpg.js; state.arpg) ──────────────────────────────────────────────────
  /** a spawn point's band (or a stand's wave) called together: it stands calm at its posts, as a pack, till one of it
   *  sees the company or is struck. (Not a room's wave: it rises already come for you. Calm there, the company walked
   *  out to it and split, each to a foe of its own, the fighter one way and the rogue and the cleric another: the right
   *  party at 24 Downed in a room it holds with the rules off, roomlv 24 24, seed 777.) @param {any[]} list */
  function calmPack(list) {
    if (!arpgOn() || !list.length) return;
    const id = ++packN; for (const u of list) { u.calm = ARPG.calmMax; u.pack = id; }
  }
  /** one of a calm pack is roused: the whole pack wakes, each with its aggro beat @param {any} e @param {any} w */
  function wakePack(e, w) {
    const woke = (w.enemies || []).filter((o) => o === e || (o.pack === e.pack && o.calm > 0));   // (the one roused, its own calm run out or not)
    for (const o of woke) { o.calm = 0; o.beat = ARPG.beat; }
    bus.emit('combat', { t: 'alert', id: e.id, x: e.x, y: e.y, pack: woke.map((o) => o.id) });
  }
  /** a calm foe's turn: it stands, its cooldown running, and looks for the company @returns {boolean} true: its turn is spent */
  function calmTurn(e, w, dt, targets) {
    e.calm -= dt; e.moving = false; e.cd = Math.max(0, e.cd - dt);
    if (e.calm <= 0 || targets.some((q) => hypot(q.x - e.x, q.y - e.y) < ARPG.sight)) wakePack(e, w);
    return true;
  }
  /** a member's blow landed on a foe that stands (r its result): a calm pack wakes; a heavy blow or a crit staggers it */
  function foeStruck(e, by, heavy, r, w) {
    if (!isMember(by)) return;
    if (e.calm > 0) wakePack(e, w);
    const s = r.dot ? 0 : staggerOf(e, heavy, !!r.crit, by.level);
    if (!s || e.stagNext > state.t) return;
    e.stag = Math.max(e.stag || 0, s); e.stagNext = state.t + s + ARPG.stagGap;
    bus.emit('combat', { t: 'stagger', id: e.id, x: e.x, y: e.y, secs: s });
  }
  /** melee foes holding a token on member q now (arpg.js: at most ARPG.tokens swing at one at once) */
  const tokensOn = (q, w) => { let n = 0; for (const o of w.enemies) if (o.tokOn === q && o.tokUntil > state.t && o.hp > 0 && !o.dead) n++; return n; };
  // a melee foe with the rules on: it swings only with a token on its target (the rest wait at their stations, and one
  // that has waited goes round to the target's side or back); otherwise as melee() does
  function packMelee(e, t, dt, w, walk) {
    const body = t.body || 0, d = hypot(t.x - e.x, t.y - e.y) - body, free = (e.tokOn === t && e.tokUntil > state.t) || tokensOn(t, w) < ARPG.tokens;
    e.waitT = free ? 0 : (e.waitT || 0) + dt;
    const st = station(e, t, e.range + body, w, e.waitT >= ARPG.flankAfter), inReach = d <= e.range + 0.25;
    if (inReach && e.cd <= 0 && free) { e.moving = false; e.tokOn = t; e.tokUntil = state.t + (e.elite ? WINDUP_HEAVY : WINDUP) + ARPG.tokenHold; attack(e, t, false, w, e); return; }
    if (e.act > 0.12) { e.moving = false; return; }
    const goal = st || t;
    if (hypot(goal.x - e.x, goal.y - e.y) > 0.4 && !(inReach && !st)) walk(goal.x, goal.y);
    else e.moving = false;
  }
  // a ranged foe with the rules on: it shoots whenever its shot is ready and its target in reach, wherever it stands;
  // after a shot it has ARPG.hop s to step back from any member inside ARPG.bandIn (round a wall that's behind it), and
  // it steps off a fellow shooter's lane; else it closes to its reach, as before. (A step back without end had the
  // company's blades chasing shooters round the room, away from their healer: the right party Fallen early at 27–30.)
  function packRanged(e, t, targets, dt, w, walk) {
    const R = e.swarm ? e.range / 2 : e.range, d = hypot(t.x - e.x, t.y - e.y);
    if (e.act > 0.12) { e.moving = false; return; }
    if (d <= R && e.cd <= 0) { e.moving = false; e.hop = ARPG.hop; attack(e, t, false, w, e); return; }
    let px = 0, py = 0, near = Infinity;
    for (const q of targets) { const ex = e.x - q.x, ey = e.y - q.y, de = hypot(ex, ey) || 0.01; near = Math.min(near, de); if (de < ARPG.bandIn) { const k = (ARPG.bandIn - de) / ARPG.bandIn; px += (ex / de) * k; py += (ey / de) * k; } }
    const open = (gx, gy) => isWalkable(w, gx, gy) && roomAt(w, gx, gy) === battle.room;
    if (near < ARPG.bandIn && e.hop > 0) {
      e.hop -= dt;
      const L = hypot(px, py) || 1, ux = px / L, uy = py / L;
      for (const a of FLEE_TURNS) {                                      // away, or round the wall that's behind it
        const c = cos(a), sn = sin(a), gx = e.x + (ux * c - uy * sn) * 2.5, gy = e.y + (ux * sn + uy * c) * 2.5;
        if (open(gx, gy)) { const x0 = e.x, y0 = e.y; walk(gx, gy); if (e.x !== x0 || e.y !== y0) return; }
      }
    }
    const mate = d <= R ? w.enemies.find((o) => o !== e && o.bolt && !o.boss && o.aim === t && o.hp > 0 && !o.dead && hypot(o.x - e.x, o.y - e.y) < ARPG.laneR) : null;
    if (mate) {                                                          // a step aside, off the other's lane, away from it
      const l = d || 1, side = (mate.x - e.x) * (-(t.y - e.y) / l) + (mate.y - e.y) * ((t.x - e.x) / l), k = side > 0 || (side === 0 && e.id < mate.id) ? -1 : 1;
      const gx = e.x - k * ((t.y - e.y) / l) * 1.2, gy = e.y + k * ((t.x - e.x) / l) * 1.2; if (open(gx, gy)) { walk(gx, gy); return; }
    }
    if (d > R) walk(t.x, t.y); else e.moving = false;
  }
  // ── the Action-RPG rules' steering (a PROTOTYPE, arpg.js) ──────────────────────────────────────────────────────────
  /** the hero's swing cut by the stick: the blow won't land, ARPG.cutCd of its cooldown left, a strike's MP back */
  function cutSwing(m, S) {
    S.cut = true; if (heroSwing === S) heroSwing = null;
    m.act = 0; m.cd = Math.min(m.cd, S.interval * ARPG.cutCd); m.cutN = (m.cutN || 0) + 1;
    if (S.cost) m.mp = Math.min(statsFor(m).maxMp, m.mp + S.cost);
    bus.emit('combat', { t: 'cut', id: m.id, x: state.player.x, y: state.player.y });
  }
  /** steered (the stick's push sx, sy) into reach of a foe ahead, a melee hero swings as he arrives */
  function arrive(m, foes, w, F, sx, sy) {
    if (m.cd > 0 || m.act > 0.12 || heroSwing || F.bolt) return;
    const p = state.player; let best = null, bd = Infinity;
    for (const o of foes) { const dx = o.x - p.x, dy = o.y - p.y, d = hypot(dx, dy) - (o.body || 0); if (d > F.range + 0.25 || d >= bd || dotN(sx, sy, dx, dy) < ARPG.aheadDot) continue; bd = d; best = o; }
    if (best) { m.fx = best.x - p.x; m.fy = best.y - p.y; attack(m, best, true, w, F, m.hushed > 0 ? null : pickStrike(m, best)); }
  }

  // Brother Teague's lantern-cage (BOSSES cage): a foe that doesn't fight, carried at his side; it takes blows as any foe
  // (CAGE_HP of his HP, his armour), pays nothing, and breaking it frees its soul (freeing)
  // where the cage hangs: on open ground at his side, his right, else his left, else at his feet (with his back to a wall
  // it was carried into the wall, where nobody could reach it, and while it's lit he mends: seed 4242, a fight that never
  // ended)
  function cageAt(w, o) {
    const k = hypot(o.fx || 0, o.fy || 1) || 1, sx = -((o.fy || 1) / k) * 0.7, sy = ((o.fx || 0) / k) * 0.7;
    return [[o.x + sx, o.y + sy], [o.x - sx, o.y - sy]].find(([x, y]) => isWalkable(w, x, y)) || [o.x, o.y];
  }
  function lantern(w, owner) {
    const hp = Math.round(owner.maxHp * CAGE_HP), [cx, cy] = cageAt(w, owner);
    const u = { id: nextId++, kind: 'lantern', inert: true, owner: owner.id, undead: false, elite: false, lvl: owner.lvl, x: cx, y: cy, hp, maxHp: hp,
      atk: 0, def: owner.def, crit: 0, dodge: 0, interval: 99, range: 0, speed: owner.speed, xp: 0, gold: 0, cd: 99, act: 0, flash: 0, dead: 0, dir: 2, moving: false, spawn: 0.5 };
    w.enemies.push(u);
    return u;
  }
  const hallHere = (w, room) => !!w.level.descentRoom && w.level.descentRoom.id === room;
  function startBattle(w, room) {
    const cells = [];
    for (const [k, c] of w.level.cells) if (c.kind === 'floor' && c.room === room) { const [x, y] = k.split(',').map(Number); cells.push([x, y]); }
    // walkable room grid for the flow fields that route units around pillars and pools
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const [x, y] of cells) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    const gw = x1 - x0 + 1, gh = y1 - y0 + 1, walk = new Uint8Array(gw * gh);
    for (const [x, y] of cells) if (isWalkable(w, x + 0.5, y + 0.5)) walk[(y - y0) * gw + (x - x0)] = 1;
    pending = [];
    heroSwing = null;
    for (const m of state.party) { m.downs = 0; m.stood = 0; m.buff = null; m.ward = 0; m.clerkUntil = 0; m.tallyUntil = 0; m.rooted = 0; m.knocked = 0; }   // a new room visit (v1.167: no mark carried in; G5: no roots; H2: nobody still down on the cornice)
    const hall = w.level.descentRoom && w.level.descentRoom.id === room, bid = hall ? bossAt(w.site, w.depth || 0) : sideBoss(w, room);   // (a side room's own: Teague's cell)
    battle = { room, t0: state.t, lastBlow: null, level: (w.roomLevels && w.roomLevels.get(room)) || 1 + (w.depth || 0), wave: 0, lull: 1.2, cells, grid: { x0, y0, gw, gh, walk }, fields: new Map(),
      tide: 0, boss: bid && (modeOf(null, raidRun()).bossHome || siteOf(w.site).bossEvery || !bossGone(state, bid)) ? bid : null, hallBoss: bid || null, bossUp: false, quiet: false, lastSlain: null,
      hazards: [], flood: 0, edge: null, size: (w.level.rooms.find((r) => r.id === room) || {}).size || 'large' };       // the ground hazard (hazards.js); the room's size (SIZE_CAP)
    if (w.site === TOWER.site) {                                 // the Mere Tower's stair hall: its own climb, carried on where it was (tower.js)
      const T = towerOf(state); Object.assign(battle, { tower: true, level: TOWER.level, wave: T.wave, boss: null, hallBoss: null, quiet: T.atLanding, between: T.wave > 0, tide: towerTough(Math.max(1, T.wave)) - 1 });   // (between: the last wave was paid for already)
    }
    w.enemies = []; w.projectiles = [];
    rng = mulberry32(streamSeed(seed ^ (room * 7919 + (w.depth || 0) * 104729), 0xb477));
    bus.emit('battle', { on: true, room, level: battle.level });
    const R = w.level.rooms.find((r) => r.id === room); if (R && R.allies && !battle.tower && !w.raid) roomAllies(w, R);   // (H2: the Redhand on the Bell Ledge)
  }
  // a spawn point's fight (camps.js): its arena's open tiles, its own flat level, its band up at once
  function startCamp(w, c, i) {
    const cells = [], R = Math.ceil(c.arena);
    for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) { const x = Math.floor(c.x) + dx, y = Math.floor(c.y) + dy; if (hypot(x + 0.5 - c.x, y + 0.5 - c.y) <= c.arena) cells.push([x, y]); }
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const [x, y] of cells) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    const gw = x1 - x0 + 1, gh = y1 - y0 + 1, walk = new Uint8Array(gw * gh);
    for (const [x, y] of cells) if (isWalkable(w, x + 0.5, y + 0.5)) walk[(y - y0) * gw + (x - x0)] = 1;
    pending = [];
    for (const m of state.party) { m.downs = 0; m.stood = 0; m.buff = null; m.ward = 0; }
    const room = CAMP_ROOM(i);
    battle = { room, camp: c, t0: state.t, lastBlow: null, level: campLevel(state, c), wave: 0, lull: 0, cells, grid: { x0, y0, gw, gh, walk }, fields: new Map(),   // (the Lampdream's at the hero's: camps.js campLevel)
      tide: 0, boss: null, bossUp: false, quiet: false, lastSlain: null, hazards: [], flood: 0, edge: null, size: 'large', gearK: c.meets ? gearOf(state.party) : 0 };
    w.enemies = []; w.projectiles = [];
    rng = mulberry32(streamSeed(seed ^ (room * 7919), 0xb477));
    bus.emit('battle', { on: true, room, level: battle.level, camp: c.id, stand: !!c.stand });
    if (c.stand) { standAllies(w, c); spawnStand(w, battle); return; }
    spawnCamp(w, battle);
  }
  // a stand's allies (camps.js `stand.allies`): a company of those classes at the stand's level, `steady` (rivals.js
  // makeCompany, as the Ring's companies are made), whole, at the barricade on the company's side (west of the middle);
  // on the party's side of the fight (battle.side), fought through memberTurn as the Ring's companies are
  function standAllies(w, c) {
    const mk = { id: c.id + '_allies', manner: 'balanced' }, members = makeCompany(mk, c.level, 'steady');
    members.forEach((m, i) => { if (c.stand.allies[i]) m.cls = m.cls || c.stand.allies[i]; });
    joinAllies(w, members, c.x - 3, c.y, { stand: c.id });
  }
  /** members on the party's side of this fight (battle.side), fought through memberTurn as the Ring's companies are: each
   *  whole, in a file across (x, y), 1.6 apart (a stand's at its barricade; a room's where the company came in)
   *  @param {any} w @param {any[]} members @param {number} x @param {number} y @param {Record<string, any>} [tag] */
  function joinAllies(w, members, x, y, tag = {}) {
    members.forEach((m, i) => {
      const s = statsFor(m);
      Object.assign(m, { id: nextId++, ally: true, company: 1, dead: 0, spawn: 0, fallen: false, down: false, downs: 0, downT: 0, dir: 2, moving: false, lvl: m.level,
        hp: s.maxHp, mp: s.maxMp, buff: null, ward: 0, cd: 0.5 + i * 0.3, act: 0, flash: 0, poison: null, drain: null, hex: null, slow: 0, rooted: 0, ccImm: 0, fieldSlow: 1, marks: 0, league: i, ...tag });
      for (const h of HOLDS) m[h] = 0;
      placeAt(m, x, y + (i - (members.length - 1) / 2) * 1.6, w); m.px = m.x; m.py = m.y;
    });
    battle.allies = members; battle.side = [...state.party, ...members]; w.allies = members;
  }
  // a room's allies (plans.js `allies`; H2, docs/heights-plan.md §4: the Redhand on the Pilgrims' Stair's Bell Ledge, Nan
  // Ruddock's crossbows): ALLY_BANDS' members at the room's level, on the party's side as a stand's are (joinAllies),
  // beside the hero as the fight opens. Made once a floor's visit ('redhandTurn' { room, id, x, y, ids, first }: first,
  // the first time in this slot, state.flags[A.flag]); walked out of, they stay where they held (w.posted, endBattle),
  // and the next fight in the room is theirs again, at full health
  function roomAllies(w, R) {
    const A = ALLY_BANDS[R.allies]; if (!A) return;
    const kept = w.posted && w.posted.room === R.id ? w.posted.members : null, p = state.player;
    const members = kept || A.cls.map((cls, i) => { const m = makeRival({ id: `${R.allies}:${i}`, name: A.name, cls, level: battle.level, grade: A.grade, weapon: A.weapon, actor: A.actor }); m[A.tag] = true; return m; });
    joinAllies(w, members, p.x - 1.5, p.y, { roomAlly: R.allies });
    if (kept) return;
    w.posted = { room: R.id, members };
    const first = !(state.flags || {})[A.flag]; (state.flags ||= {})[A.flag] = 1;
    bus.emit(A.event, { room: R.part || '', id: R.id, x: p.x, y: p.y, ids: members.map((m) => m.id), first });
  }
  // a spawn point's band at its posts (a camp's round its fire, a nest's at its hole) while it's full and nobody's fighting
  // it (presentation only: no stats, no AI; battle.js
  // never fights an idle one, startCamp puts the band itself in its place): what the party sees before it's seen
  function idleCamps(w) {
    const list = campsOf(w.region);
    // (in a window the old stones hold the Kingstone, standing at their middle, and not their golems: GDD §19)
    // (Furnace Nine at the Vault's mouth the same, at half past: ring.js RINGS, by the camp)
    const bossKind = (c) => { const G = ringByCamp(c.id); return G ? G.kind : ''; };
    w.enemies = (w.enemies || []).filter((e) => !e.idle || list.some((c) => c.id === e.idle && (ringHere(c) ? e.kind === bossKind(c) : campUp(state, c) && e.kind !== bossKind(c))));
    for (const c of list) {
      if (ringHere(c)) {
        const G = /** @type {typeof RING} */ (ringByCamp(c.id));
        if (!w.enemies.some((e) => e.idle === c.id)) w.enemies.push({ id: nextId++, kind: G.kind, idle: c.id, elite: false, boss: G.id, lvl: G.level, x: c.x, y: c.y, px: c.x, py: c.y, hp: 1, maxHp: 1, dead: 0, spawn: 0, moving: false, fx: 0, fy: 1, dir: 2, flash: 0, body: BOSSES[G.id].body });
        continue;
      }
      if (!campUp(state, c) || w.enemies.some((e) => e.idle === c.id)) continue;   // (a nest's out at its hole too: the owner, "the rat nest should have already pre-spawned rats out, like the goblin camp")
      const band = bandOf(seed, c, campState(state, c.id).n), F = FAMILIES[c.family], [fx, fy] = c.face || [0, 0];
      band.kinds.forEach((k, i) => {
        const [x, y] = postOf(c, i), dx = c.x + fx - x, dy = c.y + fy - y, d = hypot(dx, dy) || 1, elite = band.elite && i === band.kinds.length - 1;
        w.enemies.push({ id: nextId++, kind: elite ? F.elite : k, idle: c.id, elite: elite || k === c.boss, lvl: campLevel(state, c), x, y, px: x, py: y, hp: 1, maxHp: 1, dead: 0, spawn: 0, moving: false, fx: dx / d, fy: dy / d, dir: 2, flash: 0, ...(k === c.boss ? { boss: k, body: BOSSES[k].body } : {}) });
      });
    }
  }
  function endBattle(w, why) {
    if (battle && battle.bout) { endBout(); return; }
    if (battle && battle.ring) { endRing(why === 'left' ? 'left' : null); return; }   // (out of the Ring mid-fight: walked out on)               // (walked off the sand mid-bout: it's lost, nobody's Fallen)
    if (battle && battle.tower && why !== 'defeat') towerOut();
    // (H3) the Glass Prior's choir: a fight ended with him standing puts the woken back in their rows (the next fight's
    // choir whole: walked out on, nothing's gained); once he's fallen they stay gone for the visit
    if (w && battle && battle.choir && battle.choir.some((c) => c.woke) && (w.enemies || []).some((o) => o.boss && BOSSES[o.boss] && BOSSES[o.boss].mech === 'choir' && o.hp > 0 && !o.dead)) {
      for (const c of battle.choir) if (c.woke && !w.props.has(c.key)) w.props.set(c.key, 'fused_pilgrim');
    }
    battle = null; focusId = 0; pending = []; leadCtl = null; heroSwing = null;
    if (w) { w.enemies = []; w.projectiles = []; if (w.allies) w.allies = []; }   // (a stand's allies stay at their barricade: they don't follow the company out)
    if (w && w.posted) { for (const m of w.posted.members) { m.moving = false; m.act = 0; m.down = false; m.hp = statsFor(m).maxHp; for (const h of HOLDS) m[h] = 0; } w.allies = w.posted.members; }   // (H2: the Redhand stay on the Bell Ledge, holding the Stair behind: roomAllies)
    downedOut(why === 'left');
    bus.emit('battle', { on: false, why });
    bus.emit('partyChanged', state.party);
  }
  // ── the Bowl (GDD §17.2 v1.85): a bout, the party against a rival company of members (rivals.js) ─────────────────
  // The rivals are member records (a class, a level, attributes, gear, skills, trials) listed among w.enemies, so the party
  // fights them as any foe and they fight the party through memberTurn, as its companions do. Nothing is carried in or
  // out: everyone starts at full HP and MP, without a shrine's boon or a buff, and leaves with the HP and MP it came in
  // with. Nobody is Fallen. The result is an event (boutEnd); what it pays is bowl.js's.
  /** the open tiles of a room and its walkable grid (the flow fields that route units round pillars) */
  function roomGrid(w, room) {
    const cells = [];
    for (const [k, c] of w.level.cells) if (c.kind === 'floor' && c.room === room) { const [x, y] = k.split(',').map(Number); cells.push([x, y]); }
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const [x, y] of cells) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    const gw = x1 - x0 + 1, gh = y1 - y0 + 1, walk = new Uint8Array(gw * gh);
    for (const [x, y] of cells) if (isWalkable(w, x + 0.5, y + 0.5)) walk[(y - y0) * gw + (x - x0)] = 1;
    return { cells, grid: { x0, y0, gw, gh, walk }, x0, y0, x1, y1 };
  }
  /** start a bout in `room` of w against `rivals` (member records, rivals.js). opts.ours / opts.theirs: each company's
   *  mark (else BOUT.gap apart across the room's long axis, through its middle); opts.alone: the hero alone (the rest of
   *  the party wait at the mark's back); opts.salt: the bout's own draws
   *  @param {any} w @param {number} room @param {any[]} rivals @param {{ ours?: number[], theirs?: number[], salt?: number, id?: string, secs?: number, alone?: boolean }} [opts] */
  function startBout(w, room, rivals, opts = {}) {
    if (battle) endBattle(w, 'left');
    const g = roomGrid(w, room), cx = (g.x0 + g.x1 + 1) / 2, cy = (g.y0 + g.y1 + 1) / 2, wide = g.x1 - g.x0 >= g.y1 - g.y0, h = BOUT.gap / 2;
    const ours = opts.ours || (wide ? [cx - h, cy] : [cx, cy + h]), theirs = opts.theirs || (wide ? [cx + h, cy] : [cx, cy - h]);
    pending = []; focusId = 0;
    const fresh = (m) => {                                        // (nothing carried in)
      const s = statsFor(m); m.hp = s.maxHp; m.mp = s.maxMp; m.down = false; m.downs = 0; m.stood = 0; m.buff = null; m.ward = 0; m.cd = 0; m.act = 0; m.flash = 0;
      m.poison = null; m.drain = null; m.hex = null; m.slow = 0; m.rooted = 0; m.ccImm = 0; m.fieldSlow = 1; m.marks = 0; m.ccK = BOUT.cc; for (const k of HOLDS) m[k] = 0;
    };
    const fielded = state.party.filter((m, i) => !m.fallen && (!opts.alone || i === 0)), waiting = state.party.filter((m) => !fielded.includes(m));
    const kept = state.party.map((m) => ({ m, hp: m.hp, mp: m.mp }));
    battle = { room, t0: state.t, lastBlow: null, level: state.party[0].level, wave: 0, lull: 0, cells: g.cells, grid: g.grid, fields: new Map(),
      tide: 0, boss: null, bossUp: false, quiet: true, lastSlain: null, hazards: [], flood: 0, edge: null, size: 'large',
      bout: { id: opts.id || '', rivals, ours: fielded, alone: !!opts.alone, kept, t: 0, secs: opts.secs || BOUT.secs, call: BOUT.call, over: null, rest: 0 } };
    w.enemies = []; w.projectiles = [];
    rng = mulberry32(streamSeed(seed ^ Math.imul((opts.salt || 0) + 1, 0x9e3779b1), 0xb0e1));   // (a bout's own draws: its salt, from bowl.js)
    // each company at its mark facing the other, mirrored: its first a step ahead, the others behind it to either side
    const dl = hypot(theirs[0] - ours[0], theirs[1] - ours[1]) || 1, dx = (theirs[0] - ours[0]) / dl, dy = (theirs[1] - ours[1]) / dl;
    const spot = (at, face, i) => { const sd = i === 1 ? -1 : 1; return i === 0 ? [at[0] + face * dx * 0.7, at[1] + face * dy * 0.7] : [at[0] - face * dx * 0.7 + sd * -dy * 1.6, at[1] - face * dy * 0.7 + sd * dx * 1.6]; };
    fielded.forEach((m, i) => { fresh(m); const [x, y] = spot(ours, 1, i); placeAt(m, x, y, w); m.fx = dx; m.fy = dy; });
    waiting.forEach((m, i) => { if (m.fallen) return; placeAt(m, ours[0] - dx * 5 + (i ? 1.4 : -1.4) * -dy, ours[1] - dy * 5 + (i ? 1.4 : -1.4) * dx, w); m.moving = false; m.fx = dx; m.fy = dy; });   // (the hero alone: the rest watch from behind)
    rivals.forEach((r, i) => {
      Object.assign(r, { id: nextId++, rival: true, dead: 0, spawn: 0, fallen: false, dir: 2, moving: false, lvl: r.level });
      fresh(r); r.maxHp = r.hp;
      w.enemies.push(r); const [x, y] = spot(theirs, -1, i); placeAt(r, x, y, w); r.px = r.x; r.py = r.y; r.fx = -dx; r.fy = -dy;
    });
    bus.emit('battle', { on: true, room, level: battle.level, bout: true });
    bus.emit('bout', { t: 'call', id: battle.bout.id, secs: battle.bout.secs, call: BOUT.call });
    bus.emit('partyChanged', state.party);
  }
  /** a side's share of its whole HP standing (the Crier's call at the clock) */
  const shareUp = (list) => { let a = 0, t = 0; for (const m of list) { if (m.fallen) continue; t += statsFor(m).maxHp; a += alive(m) ? m.hp : 0; } return t ? a / t : 0; };
  function boutOver(how, why) {
    const b = battle && battle.bout; if (!b || b.over) return;
    b.over = { how, why, t: b.t, ours: shareUp(b.ours), theirs: shareUp(b.rivals) };
    bus.emit('bout', { t: 'over', id: b.id, ...b.over });
  }
  // the bout's clock: the Crier's call, then 2:00, then he calls it; a beat after it's called the sand is cleared
  function boutTick(dt) {
    const b = battle.bout;
    if (b.call > 0) {
      b.call -= dt; if (b.call > 0) return;
      // the call: each member a moment's reaction of its own (a draw, up to BOUT.react s), so neither company opens first
      // every time (the party's turn comes first in a tick: an even bout of mages had gone to it 20 times in 20)
      for (const m of [...b.ours, ...b.rivals]) if (alive(m)) m.cd = rng() * BOUT.react;
      bus.emit('bout', { t: 'go', id: b.id }); return;
    }
    if (b.over) { if ((b.rest += dt) >= BOUT.rest) b.done = true; return; }   // (cleared at the step's end: endBout)
    b.t += dt;
    if (b.t >= b.secs) { const a = shareUp(b.ours), r = shareUp(b.rivals); boutOver(Math.abs(a - r) <= BOUT.draw ? 'draw' : a > r ? 'won' : 'lost', 'time'); }
  }
  /** the bout's end (called, or walked out on: 'lost'): everyone back as they came in, the result out (boutEnd) */
  function endBout(how = null) {
    const b = battle && battle.bout; if (!b) return;
    if (!b.over) boutOver(how || 'lost', how ? 'called' : 'left');
    const w = getWorld(), res = { id: b.id, ...b.over };
    for (const { m, hp, mp } of b.kept) { m.hp = hp; m.mp = mp; m.down = false; m.downs = 0; m.buff = null; m.ward = 0; m.poison = null; m.drain = null; m.hex = null; m.slow = 0; m.rooted = 0; m.ccImm = 0; delete m.ccK; for (const k of HOLDS) m[k] = 0; }
    battle = null; focusId = 0; pending = []; leadCtl = null; heroSwing = null;
    if (w) { w.enemies = []; w.projectiles = []; }
    bus.emit('battle', { on: false, why: 'bout' });
    bus.emit('boutEnd', res);
    bus.emit('partyChanged', state.party);
  }
  // ── the Ring (GDD §19 v1.105, ring.js): the region boss, the Kingstone, against the companies in the Ring ─────────────
  // Every company in it is the party's side (ours(): battle.ring.all), the AI companies fighting through memberTurn as a
  // companion does, each following its own first. The Kingstone stands in the middle and doesn't fight as a hall's boss:
  // its blows are slow, and what kills is its three tells (ringTells), shapes on the ground filling till they land, that
  // the AI steps out of after a moment (RING.react) and the hero you steer is yours to move. Nobody's Fallen and there's
  // no wipe: a Downed member gets up at the ring's edge after RING.respawn s. Each member's part (damage dealt, healing
  // done, time standing) is kept for the tiers (ring.js tierOf); it ends when it falls or the window's time runs out.
  /** start the Ring's fight in `room` of w: the Kingstone at its middle, the AI companies to come at RING.arrive.
   *  @param {any} w @param {number} room @param {{ companies: { id: string, members: any[] }[], secs: number, salt?: number }} opts */
  /** the region boss of the Ring being fought (ring.js RINGS; the Kingstone when none is) */
  const RC = () => /** @type {typeof RING} */ ((battle && battle.ring && battle.ring.cfg) || RING);
  function startRing(w, room, opts) {
    if (battle) endBattle(w, 'left');
    const RG = (opts.camp && ringByCamp(opts.camp.id)) || RING;   // (which region boss: the camp's, ring.js RINGS)
    const g = opts.camp ? campGrid(w, opts.camp) : roomGrid(w, room), cx = opts.camp ? opts.camp.x : (g.x0 + g.x1 + 1) / 2, cy = opts.camp ? opts.camp.y : (g.y0 + g.y1 + 1) / 2;
    pending = []; focusId = 0;
    battle = { room, t0: state.t, lastBlow: null, level: RG.level, wave: 1, lull: 0, cells: g.cells, grid: g.grid, fields: new Map(),
      tide: 0, boss: RG.id, bossUp: true, quiet: true, lastSlain: null, hazards: [], tells: [], flood: 0, edge: null, size: 'large',
      ring: { cfg: RG, cx, cy, R: opts.camp ? opts.camp.arena : Math.min(g.x1 - g.x0 + 1, g.y1 - g.y0 + 1) / 2, t: 0, secs: Math.max(60, opts.secs || RG.window), boss: 0, base: 0,
        coming: opts.companies.slice(0, RG.maxParties - 1).map((c, i) => ({ at: RG.arrive[i], id: c.id, members: c.members, in: false })),
        companies: [], all: [...state.party], part: new Map(), parties: 1, over: null, rest: 0, tellN: 0,
        stampT: 4, sweepT: 7, stonesT: 16, slamT: 2.5, gazeT: RG.gaze ? RG.gaze.first : 1e9, rowsT: RG.rows ? RG.rows.first : 1e9, broadT: RG.broadside ? RG.broadside.first : 1e9, boardT: RG.boarders ? RG.boarders.first : 1e9, markT: 0, mark: null, stonesAt: [...RG.stones.at], cracked: false } };
    w.enemies = []; w.projectiles = []; w.allies = [];
    rng = mulberry32(streamSeed(seed ^ Math.imul((opts.salt || 0) + 1, 0x9e3779b1), 0x41b6));   // (the Ring's own draws: its window's salt)
    const R = battle.ring, k = foe(w, RG.kind, RG.level, cx, cy, premiumOf(RG.level), false, FAMILIES[RG.family], BOSSES[RG.id]);
    k.spawn = 0; k.cd = 1e9; k.face = Math.PI / 2; k.fx = 0; k.fy = 1; R.boss = k.id; R.base = k.maxHp;   // (it never swings a plain blow: every hit is a tell, ringTells)
    for (const m of state.party) { m.down = false; m.downs = 0; m.downT = 0; }
    bus.emit('battle', { on: true, room, level: battle.level, ring: true });
    bus.emit('ring', { t: 'start', secs: R.secs, boss: k.id, hp: k.maxHp });
    bus.emit('bossWave', { id: RG.id, name: BOSSES[RG.id].name });
  }
  /** a spawn point's arena as a fight's ground (startCamp's): its open tiles and walkable grid @param {any} w @param {any} c */
  function campGrid(w, c) {
    const cells = [], R = Math.ceil(c.arena);
    for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) { const x = Math.floor(c.x) + dx, y = Math.floor(c.y) + dy; if (hypot(x + 0.5 - c.x, y + 0.5 - c.y) <= c.arena) cells.push([x, y]); }
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const [x, y] of cells) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    const gw = x1 - x0 + 1, gh = y1 - y0 + 1, walk = new Uint8Array(gw * gh);
    for (const [x, y] of cells) if (isWalkable(w, x + 0.5, y + 0.5)) walk[(y - y0) * gw + (x - x0)] = 1;
    return { cells, grid: { x0, y0, gw, gh, walk }, x0, y0, x1, y1 };
  }
  // ground a member can step out to: the room's, and (the Ring) not inside the Kingstone's body: open ground picked
  // through it, toward what they fight, left them pressed against it in the stamp till it landed (test/ring.test.mjs)
  const standOn = (w, x, y) => { if (!isWalkable(w, x, y) || roomAt(w, x, y) !== battle.room) return false; const k = battle.ring ? ringBoss(w) : null; return !k || hypot(x - k.x, y - k.y) > (k.body || 0) + 0.9; };
  const ringBoss = (w) => battle && battle.ring ? (w.enemies || []).find((e) => e.id === battle.ring.boss) || null : null;
  const posOf = (m) => (m === hero() ? state.player : m);                       // (the hero you steer stands where you do)
  // the Kingstone's own turn (v1.106, the owner: "he moved janky and stayed in 1 spot"): no plain melee (its blows were
  // 5.5 past its body, so it never had to step, and it re-faced the nearest every tick: 64 snaps over 45° a minute). It
  // picks a mark, the thick of the fight, every RING.king.retarget s (sooner if its mark goes down), walks to it at a
  // giant's pace until it's RING.king.keep past its body, keeps RING.king.edge off the ring's edge, and turns at most
  // RING.king.turn a second; while it winds a tell it stands and turns to face it (ringTells: wind)
  function kingTurn(k, w, dt) {
    const R = battle.ring, K = RC().king, live = R.all.filter(alive);
    if (!live.length) { k.moving = false; return; }
    if ((R.markT -= dt) <= 0 || !R.mark || !alive(R.mark)) {
      // (the thick of those it can't reach: the healers and the bows hanging back, so it wades through the fight and drags it
      // round the stones; when everyone's at its feet, the thick of them)
      R.markT = K.retarget; const far = live.filter((m) => { const a = posOf(m); return hypot(a.x - k.x, a.y - k.y) - (k.body || 0) > K.keep + 2; }), pool = far.length ? far : live;
      let best = pool[0], bn = -1;
      for (const m of pool) { const a = posOf(m); let n = 0; for (const o of pool) { const b = posOf(o); if (hypot(a.x - b.x, a.y - b.y) < 5) n++; } if (n > bn) { bn = n; best = m; } }
      R.mark = best;
    }
    const at = posOf(R.mark), want = k.act > 0 && k.windDir !== undefined ? k.windDir : atan2(at.y - k.y, at.x - k.x);   // (facing what it winds, else its mark)
    let d = want - k.face; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
    const step = K.turn * dt; k.face += Math.max(-step, Math.min(step, d)); k.fx = cos(k.face); k.fy = sin(k.face);
    // (it stands for a stamp's or a sweep's wind-up, and for every blow: the owner, 2026-11-16, "The stone king moves too
    // fast for how big and heavy he is". Measured in Luminati on the manual clock, a 20 s stretch of his fight: he swung
    // while walking a third of it, his feet in the blow's pose while his body slid on, a planted foot sliding at 3.4×
    // his own pace. A body that heavy plants to swing)
    if ((k.hold = Math.max(0, (k.hold || 0) - dt)) > 0 || k.rooted > 0 || k.act > 0) { k.moving = false; return; }
    // where it walks: toward its mark, never nearer the edge than K.edge
    let gx = at.x, gy = at.y; const ex = gx - R.cx, ey = gy - R.cy, ed = hypot(ex, ey), lim = R.R - K.edge - (k.body || 0);
    if (ed > lim) { gx = R.cx + (ex / ed) * lim; gy = R.cy + (ey / ed) * lim; }
    if (hypot(gx - k.x, gy - k.y) - (k.body || 0) > K.keep && Math.abs(d) < 0.7) chase(k, gx, gy, k.speed * K.pace, dt, w);   // (and only once it's turned to face it: a giant doesn't crab)
    else k.moving = false;
    k.fx = cos(k.face); k.fy = sin(k.face);                    // (its own facing, not each step's of the path: chase turned it every tick)
  }
  /** a member's part in the Ring (ring.js tierOf): damage dealt, healing done ×1.5, time standing @param {any} m */
  function partOf(m) {
    const R = battle && battle.ring; if (!R || !m || m.id === undefined) return null;
    let q = R.part.get(m.id);
    if (!q) { q = { id: m.id, name: m.name, cls: m.cls, company: m.ally ? m.company : 0, dmg: 0, heal: 0, stood: 0, downs: 0 }; R.part.set(m.id, q); }
    return q;
  }
  const partCredit = (m, k, n) => { const q = partOf(m); if (q) q[k] += n; };
  // a spot at the ring's edge for one getting up or coming in: the north gap's side for the party, spread round for the
  // companies, the nearest open ground to it
  function edgeSpot(w, i) {
    const R = battle.ring, a = -Math.PI / 2 + (i % 2 ? 1 : -1) * (0.35 + 0.42 * Math.floor((i + 1) / 2)), r = R.R - 2.5;
    let x = R.cx + cos(a) * r, y = R.cy + sin(a) * r;
    if (!isWalkable(w, x, y)) { const o = openGround(battle, x, y, R.cx, R.cy, (gx, gy) => isWalkable(w, gx, gy) && roomAt(w, gx, gy) === battle.room); if (o) [x, y] = o; }
    return [x, y];
  }
  // a company walks in (ring.js RING.arrive): whole, at its edge spot; the Kingstone's HP steps up for it, never down
  function ringArrive(w, c) {
    const R = battle.ring, n = R.companies.length + 1, [ex, ey] = edgeSpot(w, n);
    c.members.forEach((m, i) => {
      const s = statsFor(m);
      Object.assign(m, { id: nextId++, ally: true, company: n, dead: 0, spawn: 0, fallen: false, down: false, downs: 0, downT: 0, dir: 2, moving: false, lvl: m.level,
        hp: s.maxHp, mp: s.maxMp, buff: null, ward: 0, cd: 0.5 + i * 0.3, act: 0, flash: 0, poison: null, drain: null, hex: null, slow: 0, rooted: 0, ccImm: 0, fieldSlow: 1, marks: 0 });
      for (const h of HOLDS) m[h] = 0;
      placeAt(m, ex + (i - 1) * 1.4, ey + (i === 1 ? 0 : 0.9), w); m.px = m.x; m.py = m.y;
    });
    R.companies.push(c.members); R.all.push(...c.members); w.allies = R.all.filter((m) => m.ally);
    const k = ringBoss(w);
    if (k) { const was = k.maxHp, to = Math.round(R.base * hpStepOf(n + 1, RC())); if (to > was) { k.maxHp = to; k.hp += to - was; } }
    R.parties = n + 1;
    bus.emit('ring', { t: 'arrive', company: c.id, n: R.parties, hp: k ? k.maxHp : 0 });
  }
  // the Kingstone's three tells (GDD §19.2): each a shape on the ground filling over its wind, landing as a share of max HP
  // on whoever's still in it. Stamp: the biggest knot of the companies. Sweep: a cone at whoever it faces. Stones fall: many
  // small circles across the ring, every 30 s and at 75 / 50 / 25 %. Under half it cracks: stamp and sweep come faster.
  function ringTells(w, k, dt) {
    const R = battle.ring, T = state.t, live = R.all.filter(alive);
    if (!R.cracked && k.hp < k.maxHp * RC().cracked) { R.cracked = true; bus.emit('ring', { t: 'cracked' }); }
    const push = (t) => { t.id = ++R.tellN; t.from = T; battle.tells.push(t); bus.emit('tell', { id: t.id, kind: t.kind, x: t.x, y: t.y, r: t.r, dir: t.dir ?? null, arc: t.arc ?? null, lane: t.lane ?? null, wind: t.at - T, ...(t.sea ? { sea: true } : {}), ...(t.rows ? { rows: true } : {}) }); };   // (sea: the Grace's broadside, from the ship, v1.157; rows: the Unpaid's, G7)
    // (one wind-up at a time: it faces the tell it winds and stands still for it, kingTurn; the swing lands with it)
    const wind = (t, x, y) => { push(t); k.act = t.at - T; k.windDir = atan2(y - k.y, x - k.x); t.swing = t.kind === 'sweep' ? 'b' : t.kind === 'gaze' ? 'cast' : 'heavy'; if (t.kind !== 'slam') k.hold = t.at - T; };   // (it plants its feet for a stamp or a sweep; a slam it throws on the move)
    if (!live.length) return;
    // its blow (v1.106: every hit of its, the plain blow too, 70 % of max HP: a hero at 30 % after one, Downed by a second
    // unhealed, the owner): a slam where whoever's nearest stands, told on the ground as the others are
    if ((R.slamT -= dt) <= 0 && k.act <= 0) {
      const S = RC().slam, t = nearest(k, live.map(posOf));
      if (t && hypot(t.x - k.x, t.y - k.y) - (k.body || 0) < S.reach) { R.slamT = R.cracked ? S.crackedEvery : S.every; wind({ kind: 'slam', x: t.x, y: t.y, r: S.r, at: T + S.wind, hurt: S.hurt }, t.x, t.y); }
      else R.slamT = 0.5;
    }
    if ((R.stampT -= dt) <= 0 && k.act <= 0) {
      const S = RC().stamp; R.stampT = R.cracked ? S.crackedEvery : S.every;
      let best = live[0], bn = -1;
      for (const m of live) { const a = posOf(m); let n = 0; for (const o of live) { const b = posOf(o); if (hypot(a.x - b.x, a.y - b.y) < S.r) n++; } if (n > bn) { bn = n; best = m; } }
      const a = posOf(best); wind({ kind: 'stamp', x: a.x, y: a.y, r: S.r, at: T + S.wind, hurt: S.hurt }, a.x, a.y);
    }
    if ((R.sweepT -= dt) <= 0 && k.act <= 0) {
      const S = RC().sweep; R.sweepT = R.cracked ? S.crackedEvery : S.every;
      const t = nearest(k, live.map(posOf)) || posOf(live[0]), dir = atan2(t.y - k.y, t.x - k.x);
      wind({ kind: 'sweep', x: k.x, y: k.y, r: S.len + (k.body || 0), dir, arc: S.arc, at: T + S.wind, hurt: S.hurt, throw: S.throw }, t.x, t.y);
    }
    // (v1.147) the First Pilgrim's gaze (ring.js PILGRIM): the Ember's light out through his eye in two beams, each a lane
    // from his feet to one of the two furthest of the companies (those hanging back: the bows, the healers), told as the
    // rest are; he stands and looks for its wind
    const GZ = RC().gaze;
    if (GZ && (R.gazeT -= dt) <= 0 && k.act <= 0) {
      R.gazeT = R.cracked ? GZ.crackedEvery : GZ.every;
      const far = live.map((m) => ({ a: posOf(m), d: hypot(posOf(m).x - k.x, posOf(m).y - k.y) })).sort((p, q) => q.d - p.d).slice(0, GZ.n);
      far.forEach(({ a }, i) => {
        const dir = atan2(a.y - k.y, a.x - k.x), t = { kind: 'gaze', x: k.x, y: k.y, r: GZ.len + (k.body || 0), dir, lane: GZ.lane, at: T + GZ.wind, hurt: GZ.hurt, beam: i };
        if (i === 0) wind(t, a.x, a.y); else push(t);
      });
      bus.emit('ring', { t: 'gaze', n: far.length });
    }
    // (v1.157) the Grace's broadside (ring.js GRACE): lanes of shot across the beach from the ship lying off, each from the
    // sea past the arena's edge toward one of the companies, told as the rest are (the ship fires: he doesn't stop for it)
    const BS = RC().broadside;
    if (BS && (R.broadT -= dt) <= 0) {
      R.broadT = R.cracked ? BS.crackedEvery : BS.every;
      const fl = hypot(BS.from[0], BS.from[1]) || 1, ox = R.cx + (BS.from[0] / fl) * (R.R + 4), oy = R.cy + (BS.from[1] / fl) * (R.R + 4);
      const aim = live.slice(); for (let i = aim.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [aim[i], aim[j]] = [aim[j], aim[i]]; }
      const shots = aim.slice(0, BS.n).map((m) => posOf(m));
      for (const a of shots) push({ kind: 'gaze', sea: true, x: ox, y: oy, r: BS.len, dir: atan2(a.y - oy, a.x - ox), lane: BS.lane, at: T + BS.wind, hurt: BS.hurt });
      bus.emit('ring', { t: 'broadside', n: shots.length });
    }
    // (G7) the Unpaid's rows (ring.js UNPAID): the dead rising in lanes across the clearing, all along one line of the
    // ground (a draw), each through one of the companies (up to `n`, the stream's shuffle), told as the rest are
    const RW = RC().rows;
    if (RW && (R.rowsT -= dt) <= 0 && k.act <= 0) {
      R.rowsT = R.cracked ? RW.crackedEvery : RW.every;
      const dir = rng() * Math.PI, ux = cos(dir), uy = sin(dir);
      const aim = live.slice(); for (let i = aim.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [aim[i], aim[j]] = [aim[j], aim[i]]; }
      const rows = aim.slice(0, RW.n).map((m) => posOf(m));
      rows.forEach((a, i) => { const t = { kind: 'gaze', rows: true, x: a.x - ux * RW.len / 2, y: a.y - uy * RW.len / 2, r: RW.len, dir, lane: RW.lane, at: T + RW.wind, hurt: RW.hurt }; if (i === 0) wind(t, a.x, a.y); else push(t); });
      bus.emit('ring', { t: 'rows', n: rows.length });
    }
    // her boarders: a boat's worth of her crew up out of the surf at the arena's seaward edge, never more than `max` up
    const BD = RC().boarders;
    if (BD && (R.boardT -= dt) <= 0) {
      R.boardT = R.cracked ? BD.crackedEvery : BD.every;
      const up = (w.enemies || []).filter((o) => o.boarder && o.hp > 0 && !o.dead).length, n = Math.max(0, Math.min(BD.n, BD.max - up));
      const from = (BS && BS.from) || [0, 1], fl = hypot(from[0], from[1]) || 1, fx = from[0] / fl, fy = from[1] / fl;   // (up from the sea's side)
      let came = 0;
      for (let i = 0; i < n; i++) {
        // (up out of the surf: in from the sea along `from` to the first dry ground, the waterline, a step to either side)
        const side = (rng() - 0.5) * 8;
        for (let d = R.R; d >= 2; d -= 1) {
          const x = R.cx + fx * d - fy * side, y = R.cy + fy * d + fx * side;
          if (!isWalkable(w, x, y)) continue;
          const b = foe(w, BD.kind, RC().level, x, y, premiumOf(RC().level), false, FAMILIES[RC().family]); b.boarder = true; b.xp = 0; b.gold = 0; came++; break;   // (the window pays by tier: ring.js payOf)
        }
      }
      if (came) bus.emit('ring', { t: 'boarders', n: came });
    }
    const share = k.hp / k.maxHp, due = R.stonesAt.length && share <= R.stonesAt[0];
    if ((R.stonesT -= dt) <= 0 || due) {
      const S = RC().stones; R.stonesT = S.every; if (due) R.stonesAt.shift();
      const [lo, hi] = R.cracked ? S.crackedN : S.n, n = lo + Math.floor(rng() * (hi - lo + 1)), cells = battle.cells;
      // half on the companies (where somebody stands, a step off), the rest anywhere in the ring
      for (let i = 0; i < n && cells.length; i++) {
        let x, y;
        if (i % 2 === 0 && live.length) { const a = posOf(live[Math.floor(rng() * live.length)]); x = a.x + (rng() - 0.5) * 3; y = a.y + (rng() - 0.5) * 3; }
        else { const c = cells[Math.floor(rng() * cells.length)]; x = c[0] + 0.5; y = c[1] + 0.5; }
        push({ kind: 'stone', x, y, r: S.r, at: T + S.wind, hurt: S.hurt });
      }
      k.atkN = (k.atkN || 0) + 1; k.atkKind = 'heavy';           // (it stamps, and the stones come down: its swing as they're called)
      bus.emit('ring', { t: 'stones', n });
    }
    // its swing, timed to land as its tell does (RING.swingLead: the heavy clip's wind before its impact frame)
    for (const t of battle.tells) if (t.swing && !t.swung && !t.done && T >= t.at - RC().swingLead) { t.swung = true; k.atkN = (k.atkN || 0) + 1; k.atkKind = t.swing; }
    // landing: whoever's still in it
    for (const t of battle.tells) {
      if (t.done || T < t.at) continue;
      t.done = true; let hit = 0;
      for (const m of R.all) {
        if (!alive(m)) continue;
        const a = posOf(m); if (!inTell(t, a.x, a.y)) continue;
        hit++;
        applyHit(k, m, { dmg: Math.max(1, Math.round(statsFor(m).maxHp * t.hurt)), crit: false, raw: true }, true, w, true);
        if (t.throw && alive(m)) {                                   // the sweep throws you clear of it
          const dx = a.x - k.x, dy = a.y - k.y, d = hypot(dx, dy) || 1, gx = a.x + (dx / d) * t.throw, gy = a.y + (dy / d) * t.throw;
          if (isWalkable(w, gx, gy) && roomAt(w, gx, gy) === battle.room) { if (m === hero()) { state.player.x = gx; state.player.y = gy; } m.x = gx; m.y = gy; }
        }
      }
      bus.emit('tellLand', { id: t.id, kind: t.kind, x: t.x, y: t.y, r: t.r, dir: t.dir ?? null, arc: t.arc ?? null, lane: t.lane ?? null, hit });
    }
    battle.tells = battle.tells.filter((t) => !t.done || T - t.at < 0.6);
  }
  // a room's tells landing (the Foreman's loads, v1.124): whoever of the party is still in one takes its share of their max
  // HP; it falls on the party alone (his men know where to stand)
  function roomTells(w) {
    const T = state.t;
    for (const t of battle.tells) {
      if (!battle) return;                                       // (a landing ended the fight: a lone hero downed by a dread's tell on the overland, its camp let go)
      if (t.done || T < t.at || t.kind === 'board' || t.kind === 'canticle' || t.kind === 'choir') continue;   // (H3: the choir's cracking glass lands nothing: bossMech 'choir')   // (Lucan's song's ring lands nothing: bossMech 'canticle')   // (Hesk's grapples' landings are his to resolve: bossMech 'boarding')
      t.done = true; let hit = 0;
      const by = (w.enemies || []).find((o) => o.id === t.by) || { x: t.x, y: t.y, kind: 'foreman', boss: true };   // (the load still falls after he does)
      for (let i = 0; i < state.party.length; i++) {
        const m = state.party[i]; if (!alive(m)) continue;
        const a = i ? m : state.player, S = t.span;
        if (S ? !(a.x >= S.x0 && a.x < S.x1 && a.y >= S.y0 && a.y < S.y1) : !inTell(t, a.x, a.y)) continue;   // (H2: a cornice's span, its tiles)
        hit++;
        if (t.root) { m.rooted = Math.max(m.rooted || 0, t.root); (t.tids ||= []).push(m.id); continue; }   // (G5: the Green Warden's roots hold the feet, no harm)
        applyHit(by, m, { dmg: Math.max(1, Math.round(statsFor(m).maxHp * t.hurt)), crit: false, raw: true }, true, w, true);
        if (t.knock && alive(m)) { m.knocked = Math.max(m.knocked || 0, t.knock); m.moving = false; }   // (H2: the cornice goes from under them: knocked down)
        if (t.volley) t.volley.tids.push(m.id);
        if (t.dread) dreadOn(t, m);   // (a PROTOTYPE: a dread's own, past the hurt)
      }
      if (t.allies && battle.allies) for (const m of battle.allies) {   // (T3: the Vessel's lanes burn Lucan too, once he's singing)
        if (!alive(m) || m.bound || !inTell(t, m.x, m.y)) continue;
        hit++; applyHit(by, m, { dmg: Math.max(1, Math.round(statsFor(m).maxHp * t.hurt)), crit: false, raw: true }, true, w, true);
      }
      bus.emit('tellLand', { id: t.id, kind: t.kind, x: t.x, y: t.y, r: t.r, dir: t.kind === 'flame' ? t.dir : null, arc: null, ...(t.kind === 'flame' ? { lane: t.lane } : {}), hit });   // (T3: a flame lane says its line)
      if (t.dread) dreadAfter(t, w);
      if (t.root) { const e = (w.enemies || []).find((o) => o.id === t.by); bus.emit('bossRoots', { id: e ? e.boss : 'green_warden', by: t.by, x: t.x, y: t.y, landed: true, tids: t.tids || [] }); }
      if (t.volley && --t.volley.left === 0) { const V = t.volley; bus.emit('bossCornice', { id: V.id, by: V.by, x: V.x, y: V.y, landed: true, spans: V.spans, tids: V.tids }); }   // (H2: the rearguard's cornice, once every span of it has gone)
    }
    if (battle) battle.tells = battle.tells.filter((t) => !t.done || T - t.at < 0.6);
  }
  // the Ring's clock: the companies coming, the Downed getting up, the parts kept; the end at its fall or the window's
  function ringTick(w, dt) {
    const R = battle.ring, k = ringBoss(w);
    if (R.over) { if ((R.rest += dt) >= RC().over) R.done = true; return; }
    R.t += dt;
    for (const c of R.coming) if (!c.in && R.t >= c.at && R.parties < RC().maxParties && (!k || k.hp > k.maxHp * RC().joinUntil)) { c.in = true; ringArrive(w, c); }
    for (const m of R.all) {
      if (alive(m)) { const q = partOf(m); if (q) q.stood += dt; continue; }
      if (!m.down) continue;
      if ((m.downT = (m.downT || 0) + dt) < RC().respawn) continue;
      // (Furnace Nine feeds on the fallen, ring.js FURNACE: one who lay near it and wasn't raised gives it back its share)
      const G = RC(); if (G.feeds && k && k.hp > 0 && hypot(m.x - k.x, m.y - k.y) - (k.body || 0) < G.feedReach) { const n = Math.round(k.maxHp * G.feeds); k.hp = Math.min(k.maxHp, k.hp + n); bus.emit('ring', { t: 'fed', n, x: k.x, y: k.y }); }
      const s = statsFor(m), [ex, ey] = edgeSpot(w, m.ally ? m.company : 0);
      m.down = false; m.downT = 0; m.hp = s.maxHp; m.mp = Math.max(m.mp || 0, s.maxMp * 0.5); m.buff = null; m.poison = null; m.drain = null; m.hex = null; m.slow = 0; m.rooted = 0; for (const h of HOLDS) m[h] = 0;
      if (m === hero()) { const p = state.player; p.x = p.px = ex; p.y = p.py = ey; p.path = null; }
      placeAt(m, ex, ey, w); m.px = m.x; m.py = m.y;
      const q = partOf(m); if (q) q.downs++;
      bus.emit('combat', { t: 'rise', x: m.x, y: m.y, name: m.name });
    }
    if (k && k.hp > 0) ringTells(w, k, dt);
    if (R.t >= R.secs && !R.over) ringOver('lost', 'time');
  }
  function ringOver(how, why) {
    const R = battle && battle.ring; if (!R || R.over) return;
    const parts = [...R.part.values()], stood = parts.filter((q) => q.stood >= RC().tier.bronze), score = (q) => q.dmg + q.heal * 1.5;
    const avg = stood.length ? stood.reduce((a, q) => a + score(q), 0) / stood.length : 0;
    R.over = { how, why, t: Math.round(R.t), parties: R.parties, avg, parts: parts.map((q) => ({ ...q, score: score(q) })) };
    battle.tells = [];
    bus.emit('ring', { t: 'over', how, why, secs: R.over.t, parties: R.parties });
  }
  /** the Ring's end (its fall or its time, or walked out on: 'left'): the party as it came in (core.js syncs the levels back),
   *  the AI companies gone, the result out (ringEnd) */
  function endRing(how = null) {
    const R = battle && battle.ring; if (!R) return;
    if (!R.over) ringOver(how || 'left', how ? 'called' : 'left');
    const w = getWorld(), res = { ...R.over };
    for (const m of state.party) { m.down = false; m.downT = 0; m.downs = 0; m.buff = null; m.ward = 0; m.poison = null; m.drain = null; m.hex = null; m.slow = 0; m.rooted = 0; m.ccImm = 0; for (const k of HOLDS) m[k] = 0; const s = statsFor(m); m.hp = Math.max(1, Math.min(m.hp, s.maxHp)); }
    battle = null; focusId = 0; pending = []; leadCtl = null; heroSwing = null;
    if (w) { w.enemies = []; w.projectiles = []; w.allies = []; }
    bus.emit('battle', { on: false, why: 'ring' });
    bus.emit('ringEnd', res);
    bus.emit('partyChanged', state.party);
  }
  // out of the Mere Tower's hall (walked out, read a scroll, took Wenna home): the climb ends. At a landing the satchel
  // is already banked; mid-climb what's in it is lost (tower.js). Beaten: the same, and no gold besides (defeat).
  function towerOut() {
    const T = towerOf(state), lost = T.atLanding ? null : { ...T.satchel };
    T.wave = 0; T.atLanding = false; T.satchel = { gold: 0, cinders: 0 };
    bus.emit('towerOut', { lost });
  }
  // the fight is over with members still Downed: walked out on, a companion is Fallen (the
  // main character gets up); otherwise they rise at 20 %
  function downedOut(leftThem) {
    for (const m of state.party) {
      m.buff = null; m.ward = 0;
      if (!m.down) continue;
      if (leftThem && !m.main && mode().fallen) fall(m);
      else { m.down = false; m.hp = Math.max(1, Math.round(statsFor(m).maxHp * 0.2)); }
    }
  }
  // Downed with no fight to be Downed in (the owner, 2026-11-26: "2 down, but temple says i dont have anyone down"): a save
  // made mid-fight keeps `down` (MEMBER_KEYS) but not the fight, so a reload left them at 0 HP, out of reach of the
  // temple (it raises the Fallen) and of every fight's end. They get up as a fight's end gets them up, at 20 %.
  function standOrphans() {
    for (const m of state.party) if (m.down && !m.fallen) { m.down = false; m.downT = 0; m.downs = 0; m.hp = Math.max(1, Math.round(statsFor(m).maxHp * 0.2)); }
  }
  function fall(m) {
    m.down = false; m.fallen = true; m.hp = 0; m.buff = null; m.ward = 0; m.moving = false;
    bus.emit('combat', { t: 'fallen', x: m.x, y: m.y, name: m.name });
    bus.emit('fallen', { id: m.id, name: m.name });
  }

  // ── combat ──────────────────────────────────────────────────────────────────
  // a Hexed foe (the shaman's Hex): its ATK when it swings and its DEF when it's struck, cut while the hex lasts
  const hexed = (o) => o.hex && o.hex.t > 0;
  const hexAtk = (e) => (hexed(e) ? { ...e, atk: e.atk * (1 - e.hex.k) } : e);
  const hexDef = (e) => (hexed(e) ? { ...e, def: e.def * (1 - e.hex.k) } : e);
  // a member struck (a rival by the party, the party by a rival): its fight stats, a Hex's cut on them; a member striking,
  // its swing's (a rival's Hex on the party's own)
  const memberDef = (o) => { const st = combatStats(o); return hexed(o) ? { ...st, def: st.def * (1 - o.hex.k) } : st; };
  const memberAtk = (m, st) => (hexed(m) ? { ...st, atk: st.atk * (1 - m.hex.k) } : st);
  const defOf = (o) => (isMember(o) ? memberDef(o) : hexDef(o));               // (where a foe's Hex counted)
  const defRaw = (o) => (isMember(o) ? memberDef(o) : o);                      // (where it didn't: a nova, a splash)
  function resolve(att, def, power, bonusCrit = 0, critMul = 1, sure = false) {   // (sure: a crit that can't miss, Shadowstep's)
    if (!sure && rng() * 100 < Math.min(50, def.dodge)) return { miss: true };
    const partyHits = !!att.src && (!def.party || !!def.rival !== !!att.src.rival);   // (a member's blow on the other side)
    const lvl = att.lvl || att.level || 1, mit = def.def / (def.def + 25 + 5 * lvl);
    if (partyHits) power *= edgeOn(att.src, def);   // (a party member's blow on a foe: its passives' edge)
    let dmg = Math.max(1, att.atk * power * (1 - mit));
    const crit = rng() * 100 < Math.min(60, att.crit + bonusCrit) || sure;
    if (crit) dmg *= 1.75 * critMul;
    return { dmg: Math.round(dmg), crit };
  }
  function applyHit(att, tgt, r, isParty, w, heavy = false) {
    isParty = isParty || !!tgt.rival;                           // (a rival is a member: its guards count, and it goes down)
    if (r.miss) { bus.emit('combat', { t: 'miss', x: tgt.x, y: tgt.y, party: isParty }); return; }
    if (!isParty && (tgt.hung || tgt.attnUntil > state.t)) { bus.emit('combat', { t: 'immune', x: tgt.x, y: tgt.y, id: tgt.id }); return; }   // (H4: the guard-lamp up on its chain; a foe at the Glass Legate's attention)
    if (isParty && tgt.bound) return;                              // (T3: Lucan bound at the rim is nobody's to strike till his verse)
    let dmg = r.dmg;
    { const k = mode().dmg; if (k !== 1) dmg = Math.max(1, Math.round(dmg * k)); }   // (a bout: blows between companies land at BOUT.dmg)
    if (!isParty && battle && guardedHalf(tgt, w)) dmg = Math.max(1, Math.ceil(dmg / 2));   // Garrow's men stand / the Standard holds the line
    if (!isParty && tgt.shields > 0) dmg = Math.max(1, Math.round(dmg * Math.max(0, 1 - ARREARS_K * tgt.shields)));   // (G5: the Tithe-Reeve's soul-cages, a shield each shut)
    if (!isParty && battle && !r.raw && !r.dot) { const k = shieldK(tgt, att.src || att, w); if (k < 1) { dmg = Math.max(1, Math.round(dmg * k)); bus.emit('combat', { t: 'glance', x: tgt.x, y: tgt.y, id: tgt.id }); } }   // (v1.154: a tower shield; the Champion's wall)
    // (the Kingstone's hits, r.raw: a share of max HP as it stands, GDD §19 v1.106; the guards' shares don't thin it: the
    // second hit unhealed came in at a third, its 70 % undone. A ward still soaks it; Lifeline still saves.)
    if (isParty && battle && !r.raw) { const tot = fieldAt('totem', tgt.x, tgt.y, tgt); if (tot) dmg = Math.max(1, Math.round(dmg * (1 - tot.A.guardK))); }   // its side's Spirit Totem's guard
    if (isParty && battle && !r.raw) {                          // the passives that guard: Hold the Line (a fighter near), Ancestral Guard (the low)
      let k = 1; for (const q of allies(tgt)) { if (!alive(q) || q === tgt) continue;
        const hl = passiveVal(q, 'hold_the_line'); if (hl && hypot(q.x - tgt.x, q.y - tgt.y) <= HOLD_R) k *= 1 - hl;
        const ag = passiveVal(q, 'ancestral_guard'); if (ag && tgt.hp < statsFor(tgt).maxHp * GUARD_LOW) k *= 1 - ag; }
      if (k < 1) dmg = Math.max(1, Math.round(dmg * k));
    }
    if (isParty && battle && !r.raw) { const mk = markedK(tgt, state.t); if (mk > 1) dmg = Math.round(dmg * mk); }   // (v1.167: the Reeve's Clerk's mark; a tallyman's)
    if (isParty && tgt.ward > 0) {                              // Arcane Ward soaks it first (spent: it breaks, for the renderer's shatter)
      const a = Math.min(tgt.ward, dmg); tgt.ward -= a; dmg -= a;
      if (!tgt.ward) bus.emit('combat', { t: 'wardBreak', x: tgt.x, y: tgt.y, id: tgt.id });
      if (!dmg) { bus.emit('combat', { t: 'warded', x: tgt.x, y: tgt.y }); return; }
    }
    if (!isParty && battle && tgt.shieldBy && tgt.shieldBy.length && dmg > 1) {   // (H4) the guard-lamp's guard: a blow on it split evenly between it and each Praetorian shielding it
      const gs = tgt.shieldBy.map((id) => (w.enemies || []).find((o) => o.id === id && o.hp > 0 && !o.dead)).filter(Boolean);
      if (gs.length) {
        const share = Math.max(1, Math.floor(dmg / (gs.length + 1))); dmg = Math.max(1, dmg - share * gs.length);
        for (const g of gs) { bus.emit('combat', { t: 'shared', x: g.x, y: g.y, id: g.id, by: tgt.id, amount: share }); applyHit(att, g, { dmg: share, crit: false, raw: true }, false, w); }
      }
    }
    if (!isParty && battle && tgt.v) {                             // (T3) the Vessel: dark, every blow DARK_K; lit, it holds at VESSEL_FLOOR till the verse is sung
      if (tgt.v.phase === 4) dmg = Math.round(dmg * DARK_K);
      else { const fl = Math.ceil(tgt.maxHp * VESSEL_FLOOR); if (tgt.hp <= fl) { bus.emit('combat', { t: 'immune', x: tgt.x, y: tgt.y, id: tgt.id }); return; } dmg = Math.min(dmg, tgt.hp - fl); }
    }
    if (isParty && tgt.main && dmg > 1) {                       // a Bodyguard close by takes a share of what's aimed at the hero
      const g = allies(tgt).find((q) => q !== tgt && alive(q) && has(q, 'bodyguard') && hypot(q.x - tgt.x, q.y - tgt.y) <= FIGHT.bodyguardR);
      if (g) { const share = Math.max(1, Math.round(dmg * FIGHT.bodyguard)); dmg -= share; g.hp = Math.max(1, g.hp - share); g.flash = 0.12; }
    }
    tgt.hp = Math.max(0, tgt.hp - dmg); tgt.flash = 0.12; tgt.hitN = (tgt.hitN || 0) + 1;
    const by = att.src || att;
    if (battle && battle.ring && !isParty && isMember(by)) partCredit(by, 'dmg', dmg);   // (the Ring: each member's part, ring.js tierOf)                                  // the striker (party stats are a copy): where the blow came from, who struck it — hit sparks
    bus.emit('combat', { t: 'hit', x: tgt.x, y: tgt.y, amount: dmg, crit: r.crit, party: isParty, ax: by.x, ay: by.y, src: by.actor || by.cls || by.kind, heavy, boss: !!by.boss });
    const LL = tgt.rival ? 'rlifeline' : 'lifeline';             // (once a visit a side)
    const lifeline = tgt.hp <= 0 && isParty && battle && !battle[LL] ? allies(tgt).find((q) => alive(q) && passiveVal(q, 'lifeline') > 0) : null;
    if (lifeline) {
      tgt.hp = Math.max(1, Math.round(statsFor(tgt).maxHp * passiveVal(lifeline, 'lifeline'))); battle[LL] = true;   // Lifeline: once a room visit, the blow that would down an ally doesn't
      bus.emit('combat', { t: 'lifeline', x: tgt.x, y: tgt.y, name: tgt.name });
    }
    if (tgt.hp <= 0 && isParty && battle && sworn(tgt) && !(battle.sworn || []).includes(tgt.id)) {
      tgt.hp = Math.max(1, Math.round(statsFor(tgt).maxHp * SWORN_RISE)); (battle.sworn ||= []).push(tgt.id);   // Sworn: once a room visit, gets up from it
      bus.emit('combat', { t: 'rise', x: tgt.x, y: tgt.y, name: tgt.name });
    }
    if (tgt.hp <= 0 && tgt.boss && !tgt.fled && (BOSSES[tgt.boss].mech === 'flee' || BOSSES[tgt.boss].mech === 'canticle')) tgt.hp = 1;   // (Vane is never brought down: he runs, bossMech, the next tick; nor Lucan: he sits down, v1.154)
    if (tgt.hp > 0 && !isParty && battle && arpgOn()) foeStruck(tgt, by, heavy, r, w);   // (a PROTOTYPE, arpg.js: the pack wakes; a stagger)
    if (tgt.hp > 0) return;
    if (isParty) {
      if (battle) battle.lastBlow = { kind: by.kind || '', elite: !!by.elite, boss: by.boss || '', on: tgt.name || '' };   // (the defeat recap: who brought them down)
      tgt.down = true; tgt.downs = (tgt.downs || 0) + 1; tgt.stood = 0; tgt.buff = null; tgt.ward = 0;
      bus.emit('combat', { t: 'down', x: tgt.x, y: tgt.y, name: tgt.name, rival: !!tgt.rival });
      if (tgt.rival && focusId === tgt.id) focusId = 0;
      if (tgt.downs >= 2 && !tgt.main && !tgt.lucan && mode().fallen) fall(tgt);      // twice in one room visit (T3: Lucan only ever stands again: his verse) (the main character stays Downed; nobody's Fallen in the Bowl)
      if (battle && battle.ring) { if (focusId === tgt.id) focusId = 0; }      // (the Ring: no wipe, they get up at the edge, ringTick)
      else if (battle && battle.side ? !tgt.ally && !state.party.some(alive) : !allies(tgt).some(alive)) { if (battle && battle.bout) boutOver(tgt.rival ? 'won' : 'lost', 'down'); else defeat(w); }   // (a stand: lost when the party's down, the allies or not; an ally down is only an ally down)
    }
    else if (battle && tgt.kind === 'praetorian' && !tgt.lying && lampUp(w)) lieDown(tgt, lampUp(w));   // (H4: while the guard-lamp burns, he'll stand up again)
    else { tgt.dead = DEATH_T; reward(tgt); if (focusId === tgt.id) focusId = 0; }
  }
  const guardedHalf = (tgt, w) => halved(tgt, w.enemies);
  /** where a spared boss sits down (v1.154): on the open tile in front of his hall's throne (the dais's front row and one
   *  more, world.js 'throne'), else where he stood @returns {[number, number]} */
  function stepsOf(w, e) {
    for (const [k, v] of w.props || []) {
      if (v !== 'throne') continue;
      const [tx, ty] = k.split(',').map(Number);
      for (let d = 2; d <= 4; d++) for (const [dx, dy] of [[0, d], [d, 0], [0, -d], [-d, 0]]) { const x = tx + dx + 0.5, y = ty + dy + 0.5; if (isWalkable(w, x, y) && roomAt(w, x, y) === roomAt(w, e.x, e.y)) return [x, y]; }
    }
    return [e.x, e.y];
  }
  const shieldK = (tgt, by, w) => shieldShare(tgt, by, w.enemies || []);
  function reward(e) {
    if (e.inert) { freeing(e); return; }
    if (e.boss && e.markOn !== null && e.markOn !== undefined) markOff(e);   // (v1.167: the Clerk's mark goes with him)
    if (battle && battle.ring) { if (e.id === battle.ring.boss) ringOver('won', 'fell'); return; }   // (the Ring: nothing pays in the fight; the Kingstone's fall ends it)                         // Teague's cage: no XP, no coin, its soul goes free
    // the Quartermaster's ranks (issue): a fallen one he can stand up again, the last to fall first (FELL_MAX kept);
    // one he already stood up pays nothing again, no XP, coin, souls or count, so a hall he holds is no farm
    if (battle && !e.boss && battle.boss && (BOSSES[battle.boss].mech === 'issue' || BOSSES[battle.boss].mech === 'canticle')) { (battle.fell ||= []).push({ kind: e.kind, x: e.x, y: e.y, elite: !!e.elite }); if (battle.fell.length > FELL_MAX) battle.fell.shift(); }
    if (e.issued) { if (battle) battle.lastSlain = { x: e.x, y: e.y }; return; }
    if (battle && battle.tower) { towerReward(e); return; }
    const living = state.party.filter(alive), M = mode();
    const xp = Math.round(e.xp * e.lvl), share = Math.max(1, Math.round(xp * XP_SHARE[Math.min(3, living.length)] * (state.away ? AWAY_XP : 1) * M.xp));   // (time away: AWAY_XP; a raid: its own)
    const lv = (m) => bus.emit('levelUp', { id: m.id, name: m.name, level: m.level });
    for (const m of living) if (!m.standin) gainXp(m, share, lv);
    // (the bench earns nothing, GDD v1.80: the owner, 2026-11-12, "companions not in my party (benched) are leveling up -
    // they should not be"; it took half before. A benched companion levels on the road: expeditions.js)
    state.counters.gold = (state.counters.gold || 0) + Math.round(e.gold * e.lvl * goldMod(state.party) * GOLD_DROP * M.gold);   // (a Scavenger's or a Greedy sellsword's eye)
    // cinders (✦) from the strong (GDD §8 v1.13): an elite gives ELITE_CINDERS, a boss BOSS_CINDERS, for the smith
    const ci = e.boss ? BOSS_CINDERS : e.elite ? ELITE_CINDERS : 0;
    if (ci) { state.counters.embers = (state.counters.embers || 0) + ci; bus.emit('combat', { t: 'cinders', x: e.x, y: e.y, amount: ci }); }
    bus.emit('countersChanged', { ...state.counters });
    bus.emit('combat', { t: 'xp', x: e.x, y: e.y, amount: share });
    if (e.boss) bossCleared(e);
    if (e.boss && !M.story) { if (battle) battle.quiet = true; bus.emit('bossDown', { id: e.boss, name: BOSSES[e.boss].name, first: false, x: e.x, y: e.y, lvl: e.lvl, raid: true, room: battle ? battle.room : null }); }   // (a raid's: not the story's, no time away)
    else if (e.boss && siteOf(getWorld().site).bossEvery) { if (battle) { battle.boss = null; battle.quiet = true; } bus.emit('bossDown', { id: e.boss, name: BOSSES[e.boss].name, first: false, x: e.x, y: e.y, lvl: e.lvl, deep: true, room: battle ? battle.room : null }); }   // (T5: an Undervaults hall's: not the story's, no time away; its hall quiet)
    else if (e.boss) { const first = !(state.bosses || {})[e.boss]; (state.bosses ||= {})[e.boss] = ((state.bosses || {})[e.boss] || 0) + 1;
      if (e.spared) { const W = getWorld(), at = stepsOf(W, e); if (W.npcs && !W.npcs.some((n) => n.id === e.boss) && !(state.flags || {})[e.boss + '_gone']) W.npcs.push({ id: e.boss, found: true, visitor: true, boss: e.boss, x: at[0], y: at[1], px: at[0], py: at[1] }); }   // (v1.154: Lucan on his steps, to be spoken to: npcs.js)
      if (battle) { battle.boss = null; if ((getWorld().npcs || []).some((n) => n.found && n.boss === e.boss) || BOSSES[e.boss].mech === 'verse') battle.quiet = true; }   // (T3: the Pit falls quiet once the Vessel's broken: the ending)   // (one he held waits there to be spoken to: quiet for that)
      (state.bossBack ||= {})[e.boss] = state.t + BOSS_BACK;   // (gone for BOSS_BACK: his room's waves the floor's own till then, v1.117)
      bus.emit('bossDown', { id: e.boss, name: BOSSES[e.boss].name, first, x: e.x, y: e.y, lvl: e.lvl, ...(e.fled ? { fled: true } : {}), ...(e.spared ? { spared: true } : {}) }); }   // (core.js pays its heirloom / loot; the room fights on; Vane fled, v1.126)
    else if (battle) battle.lastSlain = { x: e.x, y: e.y };
    if (e.elite && !e.boss) onDrop('elite', e.lvl, e.x, e.y);           // elites often carry gear
    bus.emit('slain', { kind: e.kind, elite: !!e.elite, lvl: e.lvl });   // (quests count elites)
    freeing(e);
  }
  // a foe down in the Mere Tower: no XP and no coin (the satchel pays by the wave), a warden's cinders into the satchel,
  // its fall a boss's (state.bosses, core.js pays its drop), and the count as anywhere
  function towerReward(e) {
    if (e.boss) {
      const T = towerOf(state), first = !(state.bosses || {})[e.boss]; T.satchel.cinders += TOWER.wardenCinders;
      (state.bosses ||= {})[e.boss] = ((state.bosses || {})[e.boss] || 0) + 1; battle.quiet = true;
      bus.emit('bossDown', { id: e.boss, name: BOSSES[e.boss].name, first, x: e.x, y: e.y, lvl: e.lvl, tower: true });
    } else battle.lastSlain = { x: e.x, y: e.y };
    bus.emit('slain', { kind: e.kind, elite: !!e.elite, lvl: e.lvl });
    freeing(e);
  }
  function towerCleared() {
    const T = towerOf(state), n = battle.wave;
    T.wave = n; T.best = Math.max(T.best, n); T.satchel.gold += waveGold(n); T.satchel.cinders += TOWER.cinders;
    bus.emit('towerWave', { wave: n, satchel: { ...T.satchel } });
    if (!wardenWave(n)) return;
    const banked = { ...T.satchel };                                // a landing: the satchel is yours, and the hall waits
    state.counters.gold = (state.counters.gold || 0) + banked.gold; state.counters.embers = (state.counters.embers || 0) + banked.cinders;
    T.satchel = { gold: 0, cinders: 0 }; T.atLanding = true; T.landing = Math.max(T.landing, n / TOWER.landing); battle.quiet = true;
    bus.emit('countersChanged', { ...state.counters });
    bus.emit('towerLanding', { wave: n, landing: n / TOWER.landing, banked });
  }
  /** climb on from a landing (the `towerClimb` command; core.js checks you're there) @returns {boolean} */
  function towerClimb() {
    if (!battle || !battle.tower || !towerOf(state).atLanding) return false;
    towerOf(state).atLanding = false; battle.quiet = false; battle.boss = null; battle.bossUp = false; battle.between = true; battle.lull = LULL;
    bus.emit('towerClimb', { wave: battle.wave + 1 }); return true;
  }
  // The count (lamps.js): an Ashbound put down frees its soul; a lamp's keeper falling breaks the lamp, and every bound foe
  // still standing in the room lies down (freed, not beaten: no XP, no coin); a harvester drops its cage where it falls.
  // a boss down: what it called up goes with it (the Toadking's mud, the Abbess's water), and Teague's cage breaks
  function bossCleared(e) {
    if (!battle) return;
    battle.hazards = []; if (battle.flood) { battle.flood = 0; bus.emit('bossFlood', { id: e.boss, level: 0 }); }
    if (e.attnOn) { bus.emit('bossAttention', { id: e.boss, by: e.id, x: e.x, y: e.y, ended: true, rooted: e.attnOn }); e.attnOn = null; }   // (H4: the Legate's call ends with him; its hold runs out by itself)
    const w = getWorld(), c = e.cage && (w.enemies || []).find((o) => o.id === e.cage && o.hp > 0 && !o.dead);
    if (c) { c.hp = 0; c.dead = DEATH_T; if (focusId === c.id) focusId = 0; freeing(c); }
  }
  // the count (lamps.js) is the story's: a raid's cages, lamps and dead free their souls in the fight (the bound still lie
  // down) but write nothing to the slot (GDD §18; docs/shared-play-rules.md §3.5)
  const tally = (o) => { if (mode().count) credit(state, bus, o); };
  function freeing(e) {
    const w = getWorld();
    if (e.kind === 'lantern') {                                     // Teague's cage: a caught soul, as a harvester's cage holds
      tally({ lamps: 1, souls: 1 });
      bus.emit('bossCage', { id: 'teague', x: e.x, y: e.y }); bus.emit('combat', { t: 'freed', x: e.x, y: e.y });
      return;
    }
    // (v1.119, the owner, on the count running to 12,247: "Breaking cages frees too many souls", then "Ill go with your
    // suggestion"): the count is what the company frees by its own hand, a cage broken or a lamp; one of the bound put down
    // goes free by itself (world doc §2.1) and isn't counted, nor the line a broken lamp lays down
    const lamp = e.boss ? lampOf(e.boss) : null;
    if (lamp) {
      const bound = (w.enemies || []).filter((o) => o !== e && o.undead && o.hp > 0 && !o.dead);
      for (const o of bound) { o.hp = 0; o.dead = DEATH_T; if (focusId === o.id) focusId = 0; bus.emit('combat', { t: 'freed', x: o.x, y: o.y }); }
      const broken = countOf(state) && state.lampsBroken, first = mode().count && !broken.includes(lamp);   // (a raid's lamp breaks in the fight, never in the story)
      if (first) broken.push(lamp);
      tally({ lamps: first ? 1 : 0, souls: first ? LAMPS[lamp].souls : 0 });
      bus.emit('lampBroken', { id: lamp, name: LAMPS[lamp].name, first, freed: bound.length, held: first ? LAMPS[lamp].souls : 0, x: e.x, y: e.y });
      if (BOSSES[e.boss].mech === 'verse') bus.emit('bossVesselBroken', { id: e.boss, by: e.id, x: e.x, y: e.y, ids: bound.filter((o) => o.kind === 'rite_risen').map((o) => o.id) });   // (T3: the faithful go free, the Kindler with them)
      if (BOSSES[e.boss].mech === 'standing') {                        // (H4) the guard-lamp broken: its guard lying where they fell stay down too
        const lying = (w.enemies || []).filter((o) => o.lying);
        for (const o of lying) { o.lying = false; o.dead = DEATH_T; }
        bus.emit('bossLampBroken', { id: e.boss, by: e.id, x: e.x, y: e.y, ids: [...bound, ...lying].filter((o) => o.kind === 'praetorian').map((o) => o.id) });
      }
    }
    if (CAGE_KINDS.has(e.kind) && e.elite && w.kind === 'dungeon') {   // the band's elite: its cage, on the floor where it fell (or the nearest free tile)
      const fx = Math.floor(e.x), fy = Math.floor(e.y);
      for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
        const tx = fx + dx, ty = fy + dy, k = tx + ',' + ty;
        if (w.props.has(k) || w.mods.has(k) || !isWalkable(w, tx + 0.5, ty + 0.5)) continue;
        w.mods.set(k, { cage: true }); bus.emit('cageDropped', { tx, ty }); break;
      }
    }
  }
  // A caged soul the party walks past (lamps.js, GDD v1.35): a few seconds with no foe standing and the member nearest
  // each cage near the hero breaks it, as a tap would (mods in insertion order: the same every replay)
  function pickCages(w, p) {
    for (const [k, m] of w.mods) {
      if (!m || !m.cage || m.opened) continue;
      const c = k.indexOf(','), tx = +k.slice(0, c), ty = +k.slice(c + 1), x = tx + 0.5, y = ty + 0.5;
      if (hypot(x - p.x, y - p.y) > CAGE_REACH) continue;
      let by = null, bd = 1e9;
      state.party.forEach((q, i) => { if (!alive(q)) return; const qx = i ? q.x : p.x, qy = i ? q.y : p.y, d = hypot(x - qx, y - qy); if (d < bd) { bd = d; by = q; } });
      w.mods.set(k, { opened: true });
      tally({ lamps: 1, souls: 1 });
      bus.emit('cageBroken', { tx, ty, x, y, by: by ? by.name : '', auto: true });
    }
  }
  // a wipe: wake at the temple — 30 % HP, Fallen cleared, Weakened, a quarter of the gold gone. The
  // 'defeat' event carries a recap for the defeat screen (ui/defeat.js): where, how far in, who struck
  // the last blow, what's left standing. Presentation reads it; nothing in it feeds back into the sim.
  function defeat(w) {
    const M = mode();
    if (M.death === 'none') {                                      // a raid lost: no cost (the owner); everyone up, the run over (core.js)
      endBattle(w, 'defeat');
      for (const m of state.party) { m.down = false; m.fallen = false; m.hp = Math.max(1, m.hp); }
      onRaidLost(); return;
    }
    const b = battle, recap = b ? { site: b.camp ? b.camp.id : w.site || 'barrows', siteName: b.camp ? b.camp.name : siteOf(w.site).name, floor: b.camp ? 0 : (w.depth || 0) + 1, camp: !!b.camp, level: b.level, wave: b.wave,
      secs: Math.round(state.t - (b.t0 ?? state.t)), foesLeft: w.enemies.filter((e) => !e.dead && e.hp > 0).length,
      killer: b.lastBlow ? { ...b.lastBlow, bossName: b.lastBlow.boss && BOSSES[b.lastBlow.boss] ? BOSSES[b.lastBlow.boss].name : '' } : null,
      party: state.party.map((m) => m.name) } : null;
    const tower = M.death === 'satchel'; if (tower) towerOut();    // (the Tower takes the satchel, not a quarter of your gold)
    const lost = tower ? 0 : Math.floor((state.counters.gold || 0) * 0.25);
    state.counters.gold = (state.counters.gold || 0) - lost;
    endBattle(w, 'defeat');
    for (const m of state.party) {
      m.down = false; m.fallen = false; m.weakUntil = state.t + WEAK_S;
      const s = statsFor(m); m.hp = Math.max(1, Math.round(s.maxHp * WIPE_HP)); m.mp = Math.min(m.mp ?? s.maxMp, s.maxMp);
    }
    bus.emit('defeat', { lost, weakS: WEAK_S, recap });
    bus.emit('weakened', { on: true, until: state.t + WEAK_S });
    onDefeat();
  }
  // ── abilities ───────────────────────────────────────────────────────────────
  // an ability's cast: its rank, the Rare gear on the caster and Focus set cost and strength
  function cast(m, A) {
    const r = rankOf(m, A.id), am = abilityMods(m, A.name);
    return { A, cost: Math.max(0, rankCost(A, r) - am.cost), mult: skillMult(r, am.power, statsFor(m).power || 0) };
  }
  // MP a member holds back for its guards, heals, wards and novas (only if it has any):
  // Aggressive nothing; Balanced strikes freely until someone is badly hurt, then keeps enough
  // for the cheapest; Defensive always keeps half the pool
  function reserve(m, s) {
    const stance = stanceOf(m); if (stance === 'aggressive') return 0;
    let low = 1e9; for (const A of inPlay(m, trialsOf(m))) if (A.kind !== 'strike' && !SPENDS.has(A.kind) && unlocked(m, A, trialsOf(m)) && autocastOn(m, A.id)) low = Math.min(low, cast(m, A).cost);
    if (low === 1e9) return 0;
    if (stance === 'balanced') return allies(m).some((q) => alive(q) && q.hp < statsFor(q).maxHp * STANCE_AI.balanced.low) ? low : 0;
    return Math.max(low, s.maxMp * STANCE_AI[stance].reserve);
  }
  const drainCap = (m, A) => A.dmax + passiveVal(m, 'old_ways');   // (Old Ways: more stacks, by rank)
  // the knot a Hex goes on: the foe with the most others (not yet hexed) within its radius, or a lone boss or elite
  function hexCentre(A, foes) {
    let best = null, bn = 0;
    for (const o of foes) { if (o.spawn > 0) continue; const n = foes.filter((q) => !q.dead && q.hp > 0 && !hexed(q) && hypot(q.x - o.x, q.y - o.y) < A.radius).length; if (n > bn || (n === bn && o.boss)) { bn = n; best = o; } }   // (a boss breaks a tie)
    if (best && bn >= 2) return best;
    return foes.find((o) => (o.boss || o.elite) && !hexed(o) && !(o.spawn > 0)) || null;
  }
  // ── the tiers (skills.js; GDD §5.1 v1.55) and the crowd control they bring ────────────────────────────────────
  const up = (o) => !!o && !o.dead && o.hp > 0 && !(o.spawn > 0) && !o.inert;
  const held = (e) => e.stun > 0 || e.frozen > 0 || e.knocked > 0;
  /** hold a foe ('stun', 'frozen', 'knocked') for s seconds (a boss half): no step, no blow, no shot, and the blow it was
   *  winding up is cut; a knockdown slides it KNOCK_SLIDE away from `from`. Refused in the breather after a hold. */
  function hold(e, kind, s, from = null) {
    if (!up(e) || e.ccImm > 0) return false;
    e[kind] = Math.max(e[kind] || 0, ccTime(e, s)); e.moving = false;
    if (e.wind > 0) { e.windN = (e.windN || 0) + 1; e.wind = 0; bus.emit('interrupt', { by: e.id, x: e.x, y: e.y }); }   // (the renderer drops its warning)
    if (kind === 'knocked' && from) shove(e, from.x, from.y, -KNOCK_SLIDE);
    return true;
  }
  /** root a foe's feet for s seconds (a boss half): it still strikes what's in reach, and shoots */
  function root(e, s) { if (!up(e)) return false; e.rooted = Math.max(e.rooted || 0, ccTime(e, s)); return true; }
  /** move a foe d tiles toward (x, y) (away, for d < 0), in steps a wall or the room's edge stops, and a pull no closer
   *  than 0.9 tiles to the point; a boss isn't moved */
  function shove(e, x, y, d) {
    if (!battle || e.boss || !up(e)) return;
    const w = getWorld(), dx = x - e.x, dy = y - e.y, l = hypot(dx, dy); if (l < 1e-3) return;
    const go = d > 0 ? Math.min(d, Math.max(0, l - 0.9)) : d, n = Math.ceil(Math.abs(go) / 0.1); if (!n) return;
    const sx = (dx / l) * (go / n), sy = (dy / l) * (go / n);
    for (let i = 0; i < n; i++) { const nx = e.x + sx, ny = e.y + sy; if (!fits(w, nx, ny, e.rad || 0) || roomAt(w, nx, ny) !== battle.room) break; e.x = nx; e.y = ny; }
    if (e === hero()) { const p = state.player; p.x = e.x; p.y = e.y; }   // (a rival's knockdown moves the hero you steer)
  }
  /** the point within `reach` of `from` with the most foes (`pred`'s) within r of it, a foe's spot or the midpoint of two;
   *  null when fewer than `min` @returns {{x: number, y: number, n: number} | null} */
  function knot(foes, from, reach, r, min, pred = (_o) => true) {
    const fs = foes.filter((o) => up(o) && pred(o)); let best = null, bn = min - 1;
    const at = (x, y) => { if (hypot(x - from.x, y - from.y) > reach) return; let n = 0; for (const o of fs) if (hypot(o.x - x, o.y - y) < r) n++; if (n > bn) { bn = n; best = { x, y, n }; } };
    for (let i = 0; i < fs.length; i++) { at(fs[i].x, fs[i].y); for (let j = i + 1; j < fs.length; j++) if (hypot(fs[i].x - fs[j].x, fs[i].y - fs[j].y) < 2 * r) at((fs[i].x + fs[j].x) / 2, (fs[i].y + fs[j].y) / 2); }
    return best;
  }
  const within = (list, x, y, r) => list.filter((o) => up(o) && hypot(o.x - x, o.y - y) < r);
  const skillStats = (m) => ({ ...statsFor(m), lvl: m.level, src: m });
  const strikeAt = (aS, o, power, w, heavy = true, sure = false) => { if (up(o)) applyHit(aS, o, resolve(aS, defOf(o), power, 0, 1, sure), isMember(o), w, heavy); };
  /** put a member at (x, y), or the open floor of this room nearest it (tile centres out to 3); the hero moves the player */
  function placeAt(m, x, y, w) {
    let at = fits(w, x, y, HERO_R) && roomAt(w, x, y) === battle.room ? [x, y] : null;
    for (let r = 1; r <= 3 && !at; r++) { let bd = 1e9; const tx = Math.floor(x), ty = Math.floor(y);
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue; const cx = tx + dx + 0.5, cy = ty + dy + 0.5, d = hypot(cx - x, cy - y); if (d < bd && fits(w, cx, cy, HERO_R) && roomAt(w, cx, cy) === battle.room) { bd = d; at = [cx, cy]; } } }
    if (!at) return;
    if (m === hero()) { const p = state.player; p.x = at[0]; p.y = at[1]; p.vx = p.vy = 0; }
    m.x = at[0]; m.y = at[1]; m.vx = m.vy = 0; m.moving = false;
  }
  /** a lane from (x, y) along (ux, uy), len long, half either side: the foes in it */
  const lane = (foes, x, y, ux, uy, len, half) => foes.filter((o) => { if (!up(o)) return false; const ox = o.x - x, oy = o.y - y, t = ox * ux + oy * uy; return t >= 0 && t <= len && Math.abs(ox * uy - oy * ux) < half; });
  /** a fan from (x, y) along (ux, uy): within len, and within its arc */
  const fan = (foes, x, y, ux, uy, len, arc) => foes.filter((o) => { if (!up(o)) return false; const ox = o.x - x, oy = o.y - y, d = hypot(ox, oy); return d > 0.01 && d <= len && (ox * ux + oy * uy) / d >= COS_HALF[arc]; });
  /** the way that takes the most: toward each foe in turn @returns {{x: number, y: number, ux: number, uy: number, n: number} | null} */
  function aimBest(m, foes, len, count, min = 2) {
    let best = null; for (const o of foes) { if (!up(o)) continue; const d = hypot(o.x - m.x, o.y - m.y); if (d < 0.01 || d > len) continue;
      const ux = (o.x - m.x) / d, uy = (o.y - m.y) / d, n = count(ux, uy).length; if (n >= min && (!best || n > best.n)) best = { x: m.x + ux * len, y: m.y + uy * len, ux, uy, n }; }
    return best;
  }
  // what's planted, and Whirling Blades: { id, x, y, r, t, A, mult, by, aS, acc, seen }
  const fieldAt = (id, x, y, of = null) => (battle && battle.planted ? battle.planted.find((f) => f.id === id && (!of || !!f.by.rival === !!of.rival) && hypot(x - f.x, y - f.y) < (id === 'totem' ? f.A.guard : f.r)) : null);   // (of: a unit, its own side's only)
  const fieldUp = (id, by = null) => !!(battle && battle.planted && battle.planted.some((f) => f.id === id && (!by || f.by === by)));
  function plant(m, A, mult, x, y, id = A.field) { (battle.planted ||= []).push({ id, x, y, r: A.radius, t: A.dur, A, mult, by: m, aS: skillStats(m), acc: 0, seen: [] }); }
  function tickFields(w, dt) {
    for (const e of w.enemies) e.fieldSlow = 1;
    if (battle.bout) for (const q of state.party) q.fieldSlow = 1;              // (a rival's Caltrops slow the party)
    if (!battle.planted || !battle.planted.length) return;
    for (const f of battle.planted) {
      const A = f.A; f.t -= dt; f.acc += dt;
      if (f.id === 'blades') { if (!alive(f.by)) { f.t = 0; continue; } f.x = f.by.x; f.y = f.by.y; }   // (they circle their fighter)
      const foes = foesOf(f.by, w), friends = allies(f.by);
      if (A.slowK) for (const o of within(foes, f.x, f.y, f.r)) o.fieldSlow = Math.min(o.fieldSlow, fieldSlowOf(o, A.slowK));
      if (f.id === 'sanctuary') for (const q of friends) if (alive(q) && !f.seen.includes(q.id) && hypot(q.x - f.x, q.y - f.y) < f.r) {   // a ward as they step in
        f.seen.push(q.id); const n = Math.round(statsFor(q).maxHp * A.ward * f.mult); if (n > (q.ward || 0)) { q.ward = n; bus.emit('combat', { t: 'ward', x: q.x, y: q.y, amount: n }); }
      }
      const every = A.every || 1;
      while (f.acc >= every - 1e-9 && f.t > -1e-9) {
        f.acc -= every;
        if (f.id === 'sanctuary') {
          for (const q of friends) if (alive(q) && hypot(q.x - f.x, q.y - f.y) < f.r) { const qs = statsFor(q), n = Math.round(qs.maxHp * A.heal * f.mult * HEAL_BONUS * (1 + passiveVal(f.by, 'devotion')) * healMod(f.by, friends) * healK()); if (q.hp < qs.maxHp) { q.hp = Math.min(qs.maxHp, q.hp + n); bus.emit('combat', { t: 'heal', x: q.x, y: q.y, amount: n }); } }
        } else if (f.id === 'totem') for (const o of within(foes, f.x, f.y, f.r)) shove(o, f.x, f.y, A.pull);
        else for (const o of within(foes, f.x, f.y, f.r)) strikeAt(f.aS, o, (f.id === 'consecrate' && o.undead ? A.undeadK : A.power) * f.mult, w, false);
      }
    }
    battle.planted = battle.planted.filter((f) => f.t > 1e-9);
  }
  const hurtF = (q) => q.hp / statsFor(q).maxHp;
  /** a party member's blow on a foe, by its passives (GDD v1.56): Exploit on one held or rooted, Frostbite on one slowed or
   *  frozen, and anyone's on one a Deep Hex shaman hexed @param {any} m @param {any} e */
  function edgeOn(m, e) {
    let k = 1;
    const ex = passiveVal(m, 'exploit'); if (ex && (held(e) || e.rooted > 0)) k *= 1 + ex;
    const fb = passiveVal(m, 'frostbite'); if (fb && (e.slow > 0 || (e.fieldSlow || 1) < 1 || e.frozen > 0)) k *= 1 + fb;
    const dh = e.hex && e.hex.t > 0 && e.hex.by ? passiveVal(e.hex.by, 'deep_hex') : 0; if (dh) k *= 1 + dh;
    return k;
  }
  /** how many it takes: the ability's least (two, `min`), or one while the member has MP to spare */
  const need = (m, A) => (!A.pair && m.mp >= statsFor(m).maxMp * SPARE_MP ? 1 : A.min || 2);   // (`pair`: never worth it on one: Fan of Knives, Binding Roots)
  /** MP a member's strikes leave for the dearest of its tiers' abilities it carries (on auto): so one is there to cast
   *  when it's worth it. (Cleave's 10 a swing had kept a level-18 fighter's 54 under any of them all fight.) */
  function tierKeep(m) { let k = 0; for (const A of inPlay(m, trialsOf(m))) if (SPENDS.has(A.kind) && autocastOn(m, A.id)) k = Math.max(k, cast(m, A).cost); return k; }
  // pick(m, A, foes, w, F): whom or where it's worth casting on now (null: not now); land(m, A, mult, tgt, w): it lands
  const revKey = (m) => (m.rival ? 'rrevived' : 'revived');   // (once a visit a side)
  const TIER = {
    // Vault (v1.99, the owner: "a slower more dramatic jump and attack"): a crouch (A.crouch, the cast's wind-up), then
    // A.air s in the air, the blow landing as he does; he's held (act) through the flight and the landing. In the air
    // he's still where he took off, for the sim: the arc is the renderer's (render/leap.js), from the takeoff's event to
    // the strike's. A foe on foot A.min–A.max off that's striking an ally (not him), or any when nothing's in his reach (never off a boss or an elite); the nearest
    leap: {
      pick: (m, A, foes, _w, F) => {
        const reach = foes.filter((o) => up(o) && hypot(o.x - m.x, o.y - m.y) <= F.range + 0.25), free = !reach.length;   // (nothing in his reach: any gap is worth closing)
        if (reach.some((o) => o.boss || o.elite)) return null;                                                             // (he stays on a boss or an elite)
        return nearest(m, foes, (o) => { const d = hypot(o.x - m.x, o.y - m.y); if (!up(o) || d < A.min || d > A.max) return false; const a = o.aim; return free || (!o.bolt && !!a && a !== m && alive(a) && hypot(a.x - o.x, a.y - o.y) <= (o.range || 1.5) + 0.5); });   // (a foe on foot at an ally: not a shooter, who strikes from anywhere: he left the Drowned Choir for her cantors)
      },
      land(m, A, mult, tgt, w) {
        const air = A.air || 0.3;
        skillEv(A, 'land', m, tgt, false, within(foesOf(m, w), tgt.x, tgt.y, A.sr), false, { air });   // (from where he stood: the arc's start; the takeoff)
        m.act = Math.max(m.act, air + LEAP_SETTLE);
        pending.push({ t: air, fn: () => {
          if (!alive(m) || !battle) return;
          const d = hypot(m.x - tgt.x, m.y - tgt.y) || 1, at = 1.1 + MELEE_GAP; placeAt(m, tgt.x + ((m.x - tgt.x) / d) * at, tgt.y + ((m.y - tgt.y) / d) * at, w);   // (a melee gap off it, v1.87)
          const aS = skillStats(m), hit = within(foesOf(m, w), tgt.x, tgt.y, A.sr), fell = { x: tgt.x, y: tgt.y }; strikeAt(aS, tgt, A.power * mult, w); hold(tgt, 'knocked', A.knock, m);
          for (const o of hit) if (o !== tgt) strikeAt(aS, o, A.splash * mult, w, false);
          m.act = Math.max(m.act, LEAP_SETTLE);
          skillEv(A, 'strike', m, fell, false, hit);   // (the touchdown: the renderer's slam, its sound; where the blow fell, before the knockdown slid it)
          bus.emit('combat', { t: 'heavy', x: tgt.x, y: tgt.y, party: false });
        } });
      },
    },
    // Cutting Wave: the way with two or more in its lane
    wave: {
      pick: (m, A, foes) => aimBest(m, foes, A.len, (ux, uy) => lane(foes, m.x, m.y, ux, uy, A.len, A.half), need(m, A)),
      land(m, A, mult, tgt, w) {
        const a = aimBest(m, foesOf(m, w), A.len, (ux, uy) => lane(foesOf(m, w), m.x, m.y, ux, uy, A.len, A.half), 1) || tgt;                               // (re-aimed as it lands: they moved in the wind-up)
        const hit = lane(foesOf(m, w), m.x, m.y, a.ux, a.uy, A.len, A.half), aS = skillStats(m); tgt = a;
        skillEv(A, 'land', m, { x: m.x + tgt.ux * A.len, y: m.y + tgt.uy * A.len }, false, hit);
        for (const o of hit) strikeAt(aS, o, A.power * mult, w);
      },
    },
    // Earthshatter: two or more round him (foes stand 2.8 apart, round whoever they fight: GDD v1.53). (v1.111, the owner:
    // "the same treatment for other movement skills") a crouch (A.crouch, the wind-up), a hop off the floor (A.hop s, 'go':
    // the renderer's, render/moves.js), and the blow on whoever's round him as his feet and blade come down; held through it
    slam: {
      pick: (m, A, foes) => (within(foes, m.x, m.y, A.radius).length >= need(m, A) ? m : null),
      land(m, A, mult, _t, w) {
        const hop = A.hop || 0;
        const fall = () => {
          if (!alive(m) || !battle) return;
          const hit = within(foesOf(m, w), m.x, m.y, A.radius), aS = skillStats(m); skillEv(A, 'land', m, m, true, hit);
          for (const o of hit) { strikeAt(aS, o, A.power * mult, w); hold(o, 'knocked', A.knock, m); }
          if (hop) m.act = Math.max(m.act, HOP_SETTLE);
          bus.emit('combat', { t: 'heavy', x: m.x, y: m.y, party: false });
          pending.push({ t: 0.4, fn: () => { if (battle) for (const o of within(foesOf(m, w), m.x, m.y, A.radius)) strikeAt(aS, o, A.spikes * mult, w, false); } });   // (the spikes)
        };
        if (!hop) return fall();
        skillEv(A, 'go', m, m, true, [], false, { air: hop }); m.act = Math.max(m.act, hop + HOP_SETTLE);
        pending.push({ t: hop, fn: fall });
      },
    },
    // Whirling Blades: two or more round him, and his blades not already up
    blades: {
      pick: (m, A, foes) => (!fieldUp('blades', m) && within(foes, m.x, m.y, A.radius).length >= need(m, A) ? m : null),
      land(m, A, mult, _t, w) { skillEv(A, 'land', m, m, true, within(foesOf(m, w), m.x, m.y, A.radius)); plant(m, A, mult, m.x, m.y, 'blades'); },
    },
    // Kidney Shot: a foe in reach winding up a heavy blow (an elite's, a boss's) or a shot, with time left to cut it
    kidney: {
      pick: (m, A, foes, _w, F) => nearest(m, foes, (o) => up(o) && o.wind > WINDUP + 0.02 && (o.windHeavy || !!o.bolt) && !(o.ccImm > 0) && hypot(o.x - m.x, o.y - m.y) <= F.range + 0.25),
      // …and in her turn: a stun on an elite or a boss in reach (not one held). (On any foe it took 37 of her swings at a
      // level-18 room, 1.0× each for Backstab's 1.6×: the Drowned Choir outlasted the party's damage, seed 2)
      turn: (m, A, foes, _w, F) => nearest(m, foes, (o) => up(o) && (o.elite || o.boss) && !held(o) && !(o.ccImm > 0) && hypot(o.x - m.x, o.y - m.y) <= F.range + 0.25),
      land(m, A, mult, tgt, w) { if (!up(tgt)) return; skillEv(A, 'land', m, tgt, false); strikeAt(skillStats(m), tgt, A.power * mult, w); hold(tgt, 'stun', A.stun); },
    },
    // Fan of Knives: the way with two or more in its fan
    fan: {
      pick: (m, A, foes) => aimBest(m, foes, A.len, (ux, uy) => fan(foes, m.x, m.y, ux, uy, A.len, A.arc), need(m, A)),
      land(m, A, mult, tgt, w) {
        const a = aimBest(m, foesOf(m, w), A.len, (ux, uy) => fan(foesOf(m, w), m.x, m.y, ux, uy, A.len, A.arc), 1) || tgt;                                // (re-aimed as it lands)
        const hit = fan(foesOf(m, w), m.x, m.y, a.ux, a.uy, A.len, A.arc), aS = skillStats(m); tgt = a;
        skillEv(A, 'land', m, { x: m.x + tgt.ux * A.len, y: m.y + tgt.uy * A.len }, false, hit);
        for (const o of hit) strikeAt(aS, o, A.power * mult, w, false);
      },
    },
    // Shadowstep: the most hurt shooter within reach. (v1.111) A dash: she goes ('go', A.dash s, the way she'll come out
    // behind it fixed as she goes: bx, by; the renderer runs her round it, render/moves.js), and as she comes out behind it
    // the stab; held through the dash and the stab. For the sim she's where she stood until she's there
    step: {
      pick: (m, A, foes) => { let best = null; for (const o of foes) if (up(o) && o.bolt && hypot(o.x - m.x, o.y - m.y) <= A.reach && (!best || o.hp / o.maxHp < best.hp / best.maxHp)) best = o; return best; },
      land(m, A, mult, tgt, w) {
        if (!up(tgt)) return;
        const fl = hypot(tgt.fx || 0, tgt.fy || 0), bx = fl > 0.01 ? -(tgt.fx / fl) : (tgt.x - m.x) / (hypot(tgt.x - m.x, tgt.y - m.y) || 1), by = fl > 0.01 ? -(tgt.fy / fl) : (tgt.y - m.y) / (hypot(tgt.x - m.x, tgt.y - m.y) || 1);
        const out = () => {
          if (!alive(m) || !battle || !up(tgt)) return;
          skillEv(A, 'land', m, tgt, false, [], true);                                 // (from where she stood: the smoke's)
          placeAt(m, tgt.x + bx * 1.0, tgt.y + by * 1.0, w);
          strikeAt(skillStats(m), tgt, A.power * mult, w, true, true);
          if (A.dash) m.act = Math.max(m.act, DASH_SETTLE);
          const b = m.buff || (m.buff = {}); b.smoke = Math.max(b.smoke || 0, A.hide); b.smokeK = b.smokeK || 0;   // (foes lose her)
        };
        if (!A.dash) return out();
        skillEv(A, 'go', m, tgt, false, [], false, { air: A.dash, bx, by }); m.act = Math.max(m.act, A.dash + DASH_SETTLE);
        pending.push({ t: A.dash, fn: out });
      },
    },
    // planted: Caltrops, Blizzard, Consecrate on a knot of foes; Sanctuary under the hurt; the Spirit Totem by the party
    field: {
      pick(m, A, foes, w, F) {
        if (fieldUp(A.field, m)) return null;
        if (A.field === 'sanctuary') {
          const hurt = allies(m).filter((q) => alive(q) && hurtF(q) < 0.8); let best = null, bn = 1;
          for (const h of hurt) { const n = hurt.filter((q) => hypot(q.x - h.x, q.y - h.y) < A.radius).length; if (n > bn || (n === bn && best && hurtF(h) < hurtF(best))) { bn = n; best = h; } }
          return best && bn >= 2 ? { x: best.x, y: best.y } : null;
        }
        if (A.field === 'totem') {
          const live = allies(m).filter(alive); if (!live.length) return null;
          const cx = live.reduce((a, q) => a + q.x, 0) / live.length, cy = live.reduce((a, q) => a + q.y, 0) / live.length;
          if (within(foes, cx, cy, 6).length < need(m, A)) return null;
          const lead = m.rival ? live[0] : hero();
          return isWalkable(w, cx, cy) && roomAt(w, cx, cy) === battle.room ? { x: cx, y: cy } : { x: lead.x, y: lead.y };
        }
        return knot(foes, m, Math.min(A.reach, F.range + 6), A.radius, need(m, A));
      },
      land(m, A, mult, tgt, w) {
        skillEv(A, 'land', m, tgt, A.field === 'sanctuary' || A.field === 'totem', A.field === 'sanctuary' ? allies(m).filter((q) => alive(q) && hypot(q.x - tgt.x, q.y - tgt.y) < A.radius) : within(foesOf(m, w), tgt.x, tgt.y, A.radius));
        plant(m, A, mult, tgt.x, tgt.y);
      },
    },
    // Flare: a knot of two within reach, marked on the foe at its heart; it bursts A.delay s later where that foe stands
    // (foes cross 2–3 tiles in that time: a pillar on the spot it was cast at took nobody, seed 20261108)
    flare: {
      pick: (m, A, foes, _w, F) => { const k = knot(foes, m, F.range, A.radius, need(m, A)); return k ? nearest(k, foes, up) : null; },
      land(m, A, mult, tgt, w) {
        skillEv(A, 'land', m, tgt, false, within(foesOf(m, w), tgt.x, tgt.y, A.radius)); const aS = skillStats(m), at = { x: tgt.x, y: tgt.y };
        pending.push({ t: A.delay, fn: () => {
          if (!battle) return;
          const on = up(tgt) ? tgt : nearest(at, foesOf(m, w), (o) => up(o) && hypot(o.x - at.x, o.y - at.y) < 2 * A.radius);   // (marked one fallen: the nearest left in the knot)
          if (on) { at.x = on.x; at.y = on.y; }
          for (const o of within(foesOf(m, w), at.x, at.y, A.radius)) strikeAt(aS, o, A.power * mult, w); bus.emit('combat', { t: 'heavy', x: at.x, y: at.y, party: false }); } });
      },
    },
    // Gather: two or more within its reach of a knot, one of them out past 2 tiles (worth drawing in)
    gather: {
      pick: (m, A, foes, _w, F) => { const k = knot(foes, m, F.range, A.radius, 2); return k && within(foes, k.x, k.y, A.radius).some((o) => hypot(o.x - k.x, o.y - k.y) > 2) ? k : null; },   // (two at least, always: there's nobody to draw to one)
      land(m, A, mult, tgt, w) {
        const hit = within(foesOf(m, w), tgt.x, tgt.y, A.radius), aS = skillStats(m); skillEv(A, 'land', m, tgt, false, hit);
        for (const o of hit) { shove(o, tgt.x, tgt.y, A.pull); strikeAt(aS, o, A.power * mult, w, false); o.slow = Math.max(o.slow || 0, slowTime(o, A.slow)); }
      },
    },
    // Glacial Tomb: a knot of two within reach, or a boss or elite winding up a heavy blow. Never on ice that hasn't
    // broken: its blow lands only as the ice breaks, and a second tomb before then kept it whole. A lone mage, the rest
    // Downed, froze the last foe again and again for good; it never broke, never struck back and never came on, and the
    // fight never ended (the owner, 2026-11-26: 42 of 103 spawn-point fights left to a lone mage, before)
    tomb: {
      pick: (m, A, foes, _w, F) => { const fresh = foes.filter((o) => !(o.frozen > 0) && !(o.ccImm > 0)); return knot(fresh, m, F.range, A.radius, need(m, A)) || nearest(m, fresh, (o) => up(o) && (o.boss || o.elite) && o.wind > 0.1 && o.windHeavy && hypot(o.x - m.x, o.y - m.y) <= F.range); },
      land(m, A, mult, tgt, w) {
        const hit = within(foesOf(m, w), tgt.x, tgt.y, A.radius), aS = skillStats(m); skillEv(A, 'land', m, tgt, false, hit);
        for (const o of hit) if (!(o.frozen > 0) && hold(o, 'frozen', A.freeze)) o.thaw = { aS, power: A.power * mult };
      },
    },
    // Revive: a member Downed (not the Slain) while the room isn't won; once a room visit
    revive: {
      pick: (m, A, foes) => (foes.length && !battle[revKey(m)] ? allies(m).find((q) => q !== m && q.down && !q.fallen) || null : null),
      land(m, A, mult, tgt) {
        if (!tgt.down || tgt.fallen || battle[revKey(m)]) return;
        battle[revKey(m)] = true; tgt.down = false; tgt.hp = Math.max(1, Math.round(statsFor(tgt).maxHp * A.hp));
        skillEv(A, 'land', m, tgt, true); bus.emit('combat', { t: 'rise', x: tgt.x, y: tgt.y, name: tgt.name });
      },
    },
    // Judgement: a boss or elite within reach, else the foe at the heart of the thickest knot
    judge: {
      pick: (m, A, foes) => { const big = nearest(m, foes, (o) => up(o) && (o.boss || o.elite) && hypot(o.x - m.x, o.y - m.y) <= A.reach); if (big) return big; const k = knot(foes, m, A.reach, A.radius, 1); return k ? nearest(k, foes, up) : null; },   // (the great pillar is one foe's: any will do, the thickest knot first)
      land(m, A, mult, tgt, w) {
        if (!up(tgt)) return;
        const ring = within(foesOf(m, w), tgt.x, tgt.y, A.radius).filter((o) => o !== tgt), aS = skillStats(m); skillEv(A, 'land', m, tgt, false, ring);
        for (const o of ring) strikeAt(aS, o, A.ring * mult * (o.undead ? A.undeadK : 1), w, false);
        pending.push({ t: A.delay, fn: () => { if (battle && up(tgt)) { strikeAt(aS, tgt, A.power * mult * (tgt.undead ? A.undeadK : 1), w); bus.emit('combat', { t: 'heavy', x: tgt.x, y: tgt.y, party: false }); } } });
      },
    },
    // Binding Roots: a knot of two or more foes on foot, one of them closing on someone (within 6 tiles, not yet in reach)
    roots: {
      pick(m, A, foes, _w, F) {
        const foot = (o) => !o.bolt && !(o.rooted > 0), closing = (o) => foot(o) && !!o.aim && alive(o.aim) && ((d) => d > (o.range || 1.5) + 0.3 && d < 6)(hypot(o.aim.x - o.x, o.aim.y - o.y));
        const k = knot(foes, m, F.range, A.radius, need(m, A), foot); return k && within(foes, k.x, k.y, A.radius).some(closing) ? k : null;
      },
      land(m, A, mult, tgt, w) { const hit = within(foesOf(m, w), tgt.x, tgt.y, A.radius), aS = skillStats(m); skillEv(A, 'land', m, tgt, false, hit); for (const o of hit) { root(o, A.root); strikeAt(aS, o, A.power * mult, w, false); } },
    },
    // Thunder Drum: an ally under half HP with two or more foes round them
    drum: {
      pick: (m, A, foes) => allies(m).find((q) => alive(q) && hurtF(q) < 0.5 && within(foes, q.x, q.y, A.radius).length >= 2) || null,
      land(m, A, mult, tgt, w) {
        const hit = within(foesOf(m, w), tgt.x, tgt.y, A.radius), aS = skillStats(m); skillEv(A, 'land', m, tgt, true, hit);
        for (const o of hit) { strikeAt(aS, o, A.power * mult, w, false); shove(o, tgt.x, tgt.y, -A.push); hold(o, 'stun', A.stun); }
      },
    },
  };

  // the strike to swing with (paid for here), or null for a basic attack
  function pickStrike(m, tgt) {
    const s = statsFor(m), keep = Math.max(reserve(m, s), tierKeep(m));
    for (const A of inPlay(m, trialsOf(m))) {
      if (A.kind !== 'strike' || !unlocked(m, A, trialsOf(m)) || !autocastOn(m, A.id)) continue;
      if (A.poison && tgt.poison && tgt.poison.t > 1) continue;                    // Venom: already poisoned
      if (A.drain && tgt.drain && tgt.drain.n >= drainCap(m, A) && tgt.drain.t > 2) continue;   // Spirit Drain: stacked full, still running
      const c = cast(m, A); if (m.mp < c.cost + keep) continue;
      m.mp -= c.cost; return c;
    }
    return null;
  }
  // a guard, heal, ward or nova worth casting now (it takes the member's turn)
  function tryUtility(m, i, foes, w, F) {
    const s = statsFor(m), ai = STANCE_AI[stanceOf(m)], hpf = m.hp / s.maxHp;
    for (const A of inPlay(m, trialsOf(m))) {
      if (A.kind === 'strike' || !unlocked(m, A, trialsOf(m)) || !autocastOn(m, A.id)) continue;
      const c = cast(m, A); if (m.mp < c.cost) continue;
      let target = m;
      if (A.kind === 'guard') {
        const b = m.buff || {}; if ((A.taunt ? b.wall : b.smoke) > 0) continue;
        const near = foes.filter((e) => hypot(e.x - m.x, e.y - m.y) < 3.2).length;
        const guards = A.taunt && allies(m).some((q) => q !== m && alive(q));        // taunting only helps with someone to shield
        if (!(hpf < ai.low || (guards && near >= (stanceOf(m) === 'aggressive' ? 3 : 2)))) continue;
      } else if (A.kind === 'heal') { if (hpf >= ai.low) continue; }
      else if (A.kind === 'ward') {
        target = null; let lo = ai.low + 0.1;
        for (const q of allies(m)) if (alive(q) && !(q.ward > 0)) { const f = q.hp / statsFor(q).maxHp; if (f < lo) { lo = f; target = q; } }
        if (!target) continue;
      } else if (A.kind === 'mend') {                         // the most hurt ally (the healer heals earlier than others guard)
        target = null; let lo = Math.min(0.9, ai.low + 0.15);
        for (const q of allies(m)) if (alive(q)) { const f = q.hp / statsFor(q).maxHp; if (f < lo) { lo = f; target = q; } }
        if (!target) continue;
      } else if (A.kind === 'bless') {
        if (foes.length < 2 || allies(m).some((q) => q.buff && q.buff.bless > 0)) continue;
      } else if (A.kind === 'nova') { target = novaCentre(A, foes, m, F.range); if (!target) continue; }
      else if (A.kind === 'breath') {                          // the party's hurt, and nobody's breathing it already
        if (allies(m).some((q) => q.buff && q.buff.breath > 0)) continue;
        const hurt = allies(m).filter((q) => alive(q) && q.hp < statsFor(q).maxHp * Math.min(0.85, ai.low + 0.25));
        if (!(hurt.length >= 2 || hurt.some((q) => q.hp < statsFor(q).maxHp * ai.low))) continue;
      } else if (A.kind === 'hex') { target = hexCentre(A, foes); if (!target) continue; }
      else if (TIER[A.kind]) {
        if (A.kind === 'kidney') { target = TIER.kidney.turn(m, A, foes, w, F); if (!target) continue; }   // (a wind-up to cut: out of turn, tryInterrupt)
        else {
        if (SPENDS.has(A.kind) && m.mp < c.cost + reserve(m, s)) continue;               // (damage waits on the MP kept for heals)
        target = TIER[A.kind].pick(m, A, foes, w, F); if (!target) continue; }
      }
      begin(m, c, target, w, F);
      return true;
    }
    return false;
  }
  // the cast starts: paid, the wind-up (Kidney Shot's quick, Revive's a kneel), then it lands
  function begin(m, c, target, w, F) {
    const A = c.A, wind = A.kind === 'kidney' ? WINDUP : A.kind === 'revive' ? A.kneel : A.crouch || WINDUP_HEAVY;   // (Vault's crouch)
    m.mp -= c.cost; m.act = Math.max(0.55, wind); m.cd = F.interval; m.atkN = (m.atkN || 0) + 1; m.atkKind = 'heavy'; m.moving = false;
    bus.emit('combat', { t: 'ability', x: m.x, y: m.y, name: A.name });
    skillEv(A, 'cast', m, target, true, [], false, A.crouch ? { wind } : null);
    const tg = target;
    pending.push({ t: wind, fn: () => { if (alive(m)) utility(m, c, tg, w); } });
  }
  // Kidney Shot, out of turn (it needn't wait for the rogue's swing to come round: a wind-up is short)
  function tryInterrupt(m, foes, w, F) {
    for (const A of inPlay(m, trialsOf(m))) {
      if (A.kind !== 'kidney' || !unlocked(m, A, trialsOf(m)) || !autocastOn(m, A.id)) continue;
      const c = cast(m, A); if (m.mp < c.cost) continue;
      const tgt = TIER.kidney.pick(m, A, foes, w, F); if (!tgt) continue;
      begin(m, c, tgt, w, F); return true;
    }
    return false;
  }
  // A skill, for presentation (render/skillfx.js): its cast (the wind-up starting) and where it lands, with who cast it,
  // at whom (a party member or a foe, by id), and those it reached. Events only: nothing here is state, so replays are
  // as they were.
  function skillEv(A, at, by, tgt, ally, reached = [], crit = false, more = null) {   // (tgt may be a point: a field's, a lane's end; more: Old Marks' count)
    bus.emit('skill', { id: A.id, at, cls: by.cls, by: by.id, x: by.x, y: by.y, tid: tgt && tgt.id != null ? tgt.id : null, ally: !!ally, tx: tgt ? tgt.x : by.x, ty: tgt ? tgt.y : by.y, r: A.radius || 0,
      reached: reached.map((o) => ({ id: o.id, x: o.x, y: o.y })), crit: !!crit, ...(more || {}) });
  }
  function utility(m, { A, mult }, tgt, w) {
    if (A.kind === 'guard') {
      const b = m.buff || (m.buff = {});
      if (A.taunt) { b.wall = A.dur + (has(m, 'long_watch') ? FIGHT.wall : 0); b.wallK = A.def * mult; } else { b.smoke = A.dur + (has(m, 'smoke_artist') ? FIGHT.smoke : 0); b.smokeK = A.dodge * mult; }
      bus.emit('combat', { t: 'guard', x: m.x, y: m.y, name: A.name }); skillEv(A, 'land', m, m, true);
    } else if (A.kind === 'heal') {
      const s = statsFor(m), n = Math.round(s.maxHp * A.heal * mult * healMod(m, allies(m)) * healK()); m.hp = Math.min(s.maxHp, m.hp + n);
      bus.emit('combat', { t: 'heal', x: m.x, y: m.y, amount: n }); skillEv(A, 'land', m, m, true); if (battle && battle.ring) partCredit(m, 'heal', n);
    } else if (A.kind === 'mend') {
      if (!alive(tgt)) return;
      const s = statsFor(tgt), n = Math.round(s.maxHp * A.heal * mult * (m.cls === 'cleric' ? HEAL_BONUS : 1) * (1 + passiveVal(m, 'devotion')) * healMod(m, allies(m)) * healK()); tgt.hp = Math.min(s.maxHp, tgt.hp + n);
      bus.emit('combat', { t: 'heal', x: tgt.x, y: tgt.y, amount: n }); skillEv(A, 'land', m, tgt, true); if (battle && battle.ring) partCredit(m, 'heal', n);
    } else if (A.kind === 'bless') {
      for (const q of allies(m)) if (alive(q)) { const b = q.buff || (q.buff = {}); b.bless = A.dur; b.blessK = A.buff * mult; }
      bus.emit('combat', { t: 'guard', x: m.x, y: m.y, name: A.name }); skillEv(A, 'land', m, m, true, allies(m).filter(alive));
    } else if (A.kind === 'ward') {
      if (!alive(tgt)) return;
      tgt.ward = Math.round(statsFor(tgt).maxHp * A.ward * mult);
      bus.emit('combat', { t: 'ward', x: tgt.x, y: tgt.y, amount: tgt.ward }); skillEv(A, 'land', m, tgt, true);
    } else if (A.kind === 'breath') {
      const k = A.hot * mult * healMod(m, allies(m)) * healK();
      for (const q of allies(m)) if (alive(q)) { const b = q.buff || (q.buff = {}); b.breath = A.dur; b.breathK = k; b.breathAtk = A.buff * mult; }
      bus.emit('combat', { t: 'guard', x: m.x, y: m.y, name: A.name }); skillEv(A, 'land', m, m, true, allies(m).filter(alive));
    } else if (A.kind === 'hex') {
      if (!tgt) return;
      const k = Math.min(0.4, A.debuff * mult);
      const hexed = []; for (const o of foesOf(m, w)) if (!o.dead && o.hp > 0 && hypot(o.x - tgt.x, o.y - tgt.y) < A.radius) { o.hex = { t: A.dur, k, by: m }; hexed.push(o); }
      bus.emit('combat', { t: 'hex', x: tgt.x, y: tgt.y, party: false }); skillEv(A, 'land', m, tgt, false, hexed);
    } else if (A.kind === 'nova') {
      const aS = { ...statsFor(m), lvl: m.level, src: m };
      const at = A.thrown && tgt ? { x: tgt.x, y: tgt.y } : m, hit = novaTargets(A, foesOf(m, w), at); skillEv(A, 'land', m, A.thrown ? tgt : m, !A.thrown, hit);   // (a thrown nova bursts where its knot stood when it was thrown)
      for (const o of hit) { applyHit(aS, o, resolve(aS, defRaw(o), A.power * mult), isMember(o), w, true); o.slow = slowTime(o, A.slow); }
      bus.emit('combat', { t: 'heavy', x: m.x, y: m.y, party: false });
    } else if (TIER[A.kind]) TIER[A.kind].land(m, A, mult, tgt, w);
  }
  function attack(att, tgt, isPartyAtt, w, fight, c = null) {
    let power = 1, bonus = 0;
    const ab = c ? c.A : null;
    if (c) { power = ab.power * c.mult; bonus = ab.crit || 0; }
    const heavy = !!ab || (!isPartyAtt && att.elite);
    // (isPartyAtt: the striker is a member, the party's or a rival's; toMember: so is its target. A foe's blow is always on
    // the party; the party's on a foe, or in the Bowl on a rival; a rival's on the party)
    const toMember = isPartyAtt ? !!tgt.rival || !!att.rival : true, theirs = foesOf(att, w);
    att.act = heavy ? 0.55 : 0.35; att.cd = fight.interval * (isPartyAtt ? company(att).pace : 1); att.atkN = (att.atkN || 0) + 1;   // atkN: the renderer starts the attack clip (a Drillmaster's pace)
    att.atkKind = heavy ? 'heavy' : att.atkN % 2 ? 'a' : 'b';
    // (a PROTOTYPE, arpg.js) the hero's own swing, with the rules on: the stick can cut it till its blow lands
    const hs = isPartyAtt && arpgOn() && att === hero() && !att.rival ? (heroSwing = { tgt, cost: c ? c.cost : 0, interval: fight.interval, range: fight.range, cut: false, done: false }) : null;
    const aStats = isPartyAtt ? { ...combatStats(att), lvl: att.level, src: att } : att;   // Bless counts on the swing
    const hit = () => {
      if (!(toMember ? alive(tgt) : tgt.hp > 0 && !tgt.dead)) return;
      let pw = power, critMul = 1;
      if (isPartyAtt && att.cls === 'mage' && clustered(tgt, theirs)) pw *= CLUSTER_ATK;
      if (isPartyAtt && att.cls === 'rogue' && behind(att, tgt)) critMul = BACKSTAB_CRIT;
      if (isPartyAtt) {                                           // a sellsword's way of fighting (companions.js)
        if (has(att, 'skirmisher') && tgt.aim !== att) pw *= FIGHT.skirmisher;
        if (has(att, 'finisher') && tgt.hp < tgt.maxHp / 2) pw *= FIGHT.finisher;
        if (has(att, 'last_stand') && att.hp < statsFor(att).maxHp / 4) pw *= FIGHT.last_stand;
        const dead = !tgt.rival && fam(w).undead(tgt.kind);   // (a rival is nobody's dead)
        if ((has(att, 'grave_warden') && dead) || (has(att, 'redhand_breaker') && !dead)) pw *= FIGHT.warden;
      }
      const r = resolve(isPartyAtt ? memberAtk(att, aStats) : hexAtk(aStats), toMember ? memberDef(tgt) : hexDef(tgt), pw, bonus, critMul);   // the defender's guards count when the blow lands (a Hex: both ways)
      applyHit(aStats, tgt, r, toMember, w, heavy);
      if (!isPartyAtt && att.tally && !r.miss && !tgt.rival && alive(tgt)) { tgt.tallyUntil = state.t + TALLY_T; bus.emit('combat', { t: 'tally', id: tgt.id, x: tgt.x, y: tgt.y, secs: TALLY_T }); }   // (v1.167: a tallyman's weight marks who it struck)
      if (r.crit && isPartyAtt && passiveVal(att, 'opportunist')) att.mp = Math.min(statsFor(att).maxMp, att.mp + passiveVal(att, 'opportunist'));   // Opportunist
      if (heavy) bus.emit('combat', { t: 'heavy', x: tgt.x, y: tgt.y, party: toMember && !tgt.rival });   // the renderer's impact (shake + flash)
      const hh = isPartyAtt && !ab ? passiveVal(att, 'heavy_hand') : 0;   // Heavy Hand: a plain blow strikes those beside the target too
      if (hh) for (const o of theirs) if (o !== tgt && !o.dead && o.hp > 0 && hypot(o.x - tgt.x, o.y - tgt.y) < 1.8) applyHit(aStats, o, resolve(aStats, defOf(o), pw * hh), isMember(o), w);
      const splash = ab ? ab.splash || (ab.id === 'firebolt' && has(att, 'kindler') ? FIGHT.kindle : 0) : 0;   // (a Kindler's Firebolt splashes)
      const splashed = splash ? theirs.filter((o) => o !== tgt && !o.dead && o.hp > 0 && hypot(o.x - tgt.x, o.y - tgt.y) < 1.8) : [];
      const mk = ab && ab.marks && !r.miss ? (tgt.marks || 0) + 1 : 0;           // Old Marks: this strike's mark
      if (ab) skillEv(ab, 'land', att, tgt, false, splashed, r.crit, mk ? { marks: mk } : null);
      for (const o of splashed) applyHit(aStats, o, resolve(aStats, defRaw(o), splash * c.mult), isMember(o), w);
      if (mk && tgt.hp > 0) {                                      // …the third breaks them all
        tgt.marks = mk >= ab.marks ? 0 : mk;
        if (mk >= ab.marks) { applyHit(aStats, tgt, resolve(aStats, defOf(tgt), ab.burst * c.mult), isMember(tgt), w, true); hold(tgt, 'stun', ab.stun); }
      }
      if (ab && ab.poison && tgt.hp > 0) tgt.poison = { t: ab.pdur + (has(att, 'venomous') ? FIGHT.venom : 0), dps: aStats.atk * ab.poison * c.mult, acc: 0, by: att };
      if (ab && ab.drain && tgt.hp > 0) {                          // Spirit Drain: one more stack, and they all run again
        const d = tgt.drain || (tgt.drain = { n: 0, t: 0, acc: 0, dps: 0, by: att });
        d.n = Math.min(drainCap(att, ab), d.n + 1); d.t = ab.ddur + (has(att, 'deep_drinker') ? FIGHT.drink : 0); d.dps = aStats.atk * ab.drain * c.mult; d.by = att;
      }
    };
    if (ab) { bus.emit('combat', { t: 'ability', x: att.x, y: att.y, name: ab.name }); skillEv(ab, 'cast', att, tgt, false); }
    const bolt = isPartyAtt ? fight.bolt : att.bolt;
    // a foe's wind-up is counted (windN) so a hold can cut it: the blow it was winding never lands (CC)
    const wn = isPartyAtt ? 0 : (att.windN = (att.windN || 0) + 1);
    if (!isPartyAtt) { att.wind = heavy ? WINDUP_HEAVY : WINDUP; att.windHeavy = heavy; }
    const standing = () => (isPartyAtt ? !att.down && !(hs && hs.cut) && !(battle && battle.bout && held(att)) : att.hp > 0 && !att.dead && att.windN === wn);   // (a bout: a held member's blow is cut, as a foe's)
    // a foe's warning (the telegraph grammar, docs/combat-fx.md): what's coming and when, for the renderers to mark on the
    // ground (a heavy blow's ring filling under its target, a shot's lane filling to it); an event, no state: the sim's
    // timing is as it was. wind: s to the blow or the release; fly: s the shot takes to land (as the projectile's dur)
    if (!isPartyAtt && (heavy || bolt)) {
      bus.emit('windup', { by: att.id, tid: tgt.id, heavy, bolt: bolt || null, boss: !!att.boss, x: att.x, y: att.y, tx: tgt.x, ty: tgt.y,
        wind: heavy ? WINDUP_HEAVY : WINDUP, fly: bolt ? hypot(tgt.x - att.x, tgt.y - att.y) / BOLT_SPEED : 0 });
    }
    pending.push({ t: heavy ? WINDUP_HEAVY : WINDUP, fn: () => {
      if (hs) { hs.done = true; if (heroSwing === hs) heroSwing = null; }
      if (!standing()) return;                               // cut down mid-swing
      const land = !isPartyAtt && bolt === 'pitch' ? () => { const x = tgt.x, y = tgt.y; hit(); pitchAt(x, y); } : hit;   // (v1.154: the engineers' pitch burns where it lands)
      if (bolt) { const d = hypot(tgt.x - att.x, tgt.y - att.y); w.projectiles.push({ x: att.x, y: att.y, px: att.x, py: att.y, sx: att.x, sy: att.y, tgt, t: 0, dur: d / BOLT_SPEED, kind: ab && att.cls === 'mage' ? 'fire' : bolt, skill: ab ? ab.id : null, hit: land }); }   // (skill: the renderer draws an ability's own bolt)
      else hit();
    } });
  }

  /** a pot of pitch lands (v1.154): a burning patch PITCH_R across for PITCH_T s (hazards.js: slowed in it, the AI steps
   *  out), PITCH_MAX burning at once in a fight @param {number} x @param {number} y */
  function pitchAt(x, y) {
    if (!battle || !battle.hazards) return;
    if (battle.hazards.filter((h) => h.kind === 'pitch' && h.until > state.t).length >= PITCH_MAX) return;
    battle.hazards.push({ kind: 'pitch', x, y, r: PITCH_R, from: state.t, until: state.t + PITCH_T });
  }

  // ── movement ────────────────────────────────────────────────────────────────
  // Units ease into and out of their stride (critic pass 3: instant starts and stops): the
  // speed along the step ramps at STEP_ACC; a unit that hasn't stepped for a couple of ticks
  // starts again from rest.
  const STEP_ACC = 40;
  let stepN = 0;
  function stepToward(u, tx, ty, speed, dt, w, room) {
    const dx = tx - u.x, dy = ty - u.y, d = hypot(dx, dy); if (d < 0.05) { u.moving = false; u.spd = 0; return; }
    if ((u.stepAt ?? -9) < stepN - 2) u.spd = 0;
    u.stepAt = stepN; u.spd = Math.min(speed, (u.spd || 0) + STEP_ACC * dt);
    const s = Math.min(d, u.spd * dt), nx = u.x + (dx / d) * s, ny = u.y + (dy / d) * s;
    const r = u.rad || 0, ok = (x, y) => fits(w, x, y, r) && (room === undefined || roomAt(w, x, y) === room);
    if (ok(nx, ny)) { u.x = nx; u.y = ny; } else if (ok(nx, u.y)) u.x = nx; else if (ok(u.x, ny)) u.y = ny;
    u.moving = true; u.fx = dx; u.fy = dy;
  }
  // Distance field (BFS, 8-way, no corner cutting) to a target cell over the room grid.
  function field(tx, ty) {
    const b = battle, g = b.grid, cx = Math.floor(tx) - g.x0, cy = Math.floor(ty) - g.y0, key = cy * g.gw + cx;
    let f = b.fields.get(key); if (f) return f;
    if (b.fields.size > 48) b.fields.clear();
    f = new Uint16Array(g.gw * g.gh).fill(65535);
    if (cx < 0 || cy < 0 || cx >= g.gw || cy >= g.gh) { b.fields.set(key, f); return f; }
    const q = new Int32Array(g.gw * g.gh); let h = 0, t = 0; f[key] = 0; q[t++] = key;
    while (h < t) {
      const i = q[h++], x = i % g.gw, y = (i / g.gw) | 0, d = f[i] + 1;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= g.gw || ny >= g.gh) continue;
        const j = ny * g.gw + nx; if (!g.walk[j] || f[j] !== 65535) continue;
        if (dx && dy && (!g.walk[y * g.gw + nx] || !g.walk[ny * g.gw + x])) continue;
        f[j] = d; q[t++] = j;
      }
    }
    b.fields.set(key, f); return f;
  }
  // a body of radius r fits at (x, y): its four corners stand on walkable ground (the hero's
  // collision in core.js; other units are points, r = 0)
  const fits = (w, x, y, r) => (r ? isWalkable(w, x - r, y - r) && isWalkable(w, x + r, y - r) && isWalkable(w, x - r, y + r) && isWalkable(w, x + r, y + r) : isWalkable(w, x, y));
  const clearLine = (w, ax, ay, bx, by, room, r = 0) => {
    const d = hypot(bx - ax, by - ay), n = Math.ceil(d / 0.4);
    for (let k = 1; k < n; k++) { const x = ax + ((bx - ax) * k) / n, y = ay + ((by - ay) * k) / n; if (!fits(w, x, y, r) || roomAt(w, x, y) !== room) return false; }
    return true;
  };
  // Back into the fight's room from outside it, along a real way (the owner's pacing check, 2026-11-16, tools/balance/
  // pace.mjs: a rogue knocked or kited out through a door stood in the next room walking straight at its foe through
  // the wall; the foes, leashed to the room, crowded its edge; with the hero and the cleric down, the wave never fell:
  // Toadking's Mound, a fight four hours long). A breadth-first walk over open tiles to the room's nearest, the way
  // kept a moment (u.back: runtime only, never saved), then followed a tile at a time; no way at all: straight, as before.
  const BACK_N = 4000;
  // ── your hero Downed: the first companion standing is yours (the owner, 2026-11-26: "When my main char dies i cannot
  // control my companions movement", "You should let party movement still work if the main char is down"). While the
  // hero lies Downed in a fight (not a bout: the Bowl's sand is fought out), the stick, a tap and the compass (Step out)
  // move the first companion standing as they move the hero: steered, it doesn't fight; a moment after you let go
  // (AUTO_DELAY) it fights on its own again. Walked out of the fight's room or arena, the fight ends as a step-out does,
  // and the hero is carried out with it (step, carryOut). leadCtl, runtime only (never saved; a replay sends the same
  // commands): { vx, vy, at } the stick's last push (at: stepN), or { path } a tap's or the compass's walk, tile centres.
  const steered = () => (battle && !battle.bout && hero().down ? state.party.slice(1).find(alive) || null : null);
  function steerLead(m, w, dt) {
    const C = leadCtl, F = fightOf(m);
    if (C.path) {
      while (C.path.length && hypot(C.path[0][0] - m.x, C.path[0][1] - m.y) < 0.35) C.path.shift();
      if (C.path.length) { stepToward(m, C.path[0][0], C.path[0][1], F.speed, dt, w); return true; }
      leadCtl = { vx: 0, vy: 0, at: stepN };                      // (arrived: it holds a moment, as after the stick)
      m.moving = false; return true;
    }
    if (stepN - C.at <= 1 && (C.vx || C.vy)) { const k = Math.min(1, hypot(C.vx, C.vy)); stepToward(m, m.x + (C.vx / k) * 2, m.y + (C.vy / k) * 2, F.speed * k, dt, w); return true; }
    if ((stepN - C.at) * dt < AUTO_DELAY) { m.moving = false; return true; }
    return false;                                                  // let go: it fights on its own (until the stick again)
  }
  // the fight walked out of by the one you steer: the hero carried out to where it stands (open ground under the
  // hero's body near it), and the fight's end as a step-out's (endBattle 'left': the Downed companions Fallen, the hero up)
  function carryOut(w, m) {
    const p = state.player, H = hero();
    let at = null;
    for (let r = 0; r <= 1.2 && !at; r += 0.3) for (let k = 0; k < 8 && !at; k++) { const x = m.x + r * cos((k * Math.PI) / 4), y = m.y + r * sin((k * Math.PI) / 4); if (fits(w, x, y, HERO_R) && roomAt(w, x, y) !== battle.room) at = [x, y]; }
    const [x, y] = at || [m.x, m.y];
    bus.emit('carriedOut', { by: m.name, name: H.name, x, y });
    endBattle(w, 'left');
    p.x = p.px = H.x = H.px = x; p.y = p.py = H.y = H.py = y; p.vx = p.vy = 0;
  }
  function walkBack(u, tx, ty, speed, dt, w, room) {
    let B = u.back;
    if (!B || B.room !== room || stepN - B.at > 40 || !B.pts.length) {
      const sx = Math.floor(u.x), sy = Math.floor(u.y), prev = new Map([[sx + ',' + sy, '']]), Q = [[sx, sy]]; let end = null;
      for (let h = 0; h < Q.length && h < BACK_N && !end; h++) {
        const [x, y] = Q[h];
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = x + dx, ny = y + dy, k = nx + ',' + ny; if (prev.has(k) || !isWalkable(w, nx + 0.5, ny + 0.5)) continue;
          prev.set(k, x + ',' + y); if (roomAt(w, nx + 0.5, ny + 0.5) === room) { end = k; break; } Q.push([nx, ny]);
        }
      }
      const pts = []; for (let k = end; k && k !== sx + ',' + sy; k = /** @type {string} */ (prev.get(k))) { const c = k.indexOf(','); pts.unshift([+k.slice(0, c) + 0.5, +k.slice(c + 1) + 0.5]); }
      B = u.back = { room, at: stepN, pts };
    }
    if (!B.pts.length) return stepToward(u, tx, ty, speed, dt, w);
    const [px, py] = B.pts[0]; if (hypot(px - u.x, py - u.y) < 0.35) B.pts.shift();
    return stepToward(u, px, py, speed, dt, w);
  }
  // Move toward (tx, ty) inside the battle room: straight when the way is clear, else down the flow field.
  function chase(u, tx, ty, speed, dt, w) {
    const b = battle, room = b.room;
    if (roomAt(w, u.x, u.y) !== room) return w.kind === 'dungeon' ? walkBack(u, tx, ty, speed, dt, w, room) : stepToward(u, tx, ty, speed, dt, w);   // outside it (the doorway, or knocked out): walk back in (out in the open, a spot's ring or the stones', straight in, as before)
    if (clearLine(w, u.x, u.y, tx, ty, room, u.rad || 0)) return stepToward(u, tx, ty, speed, dt, w, room);
    const g = b.grid, f = field(tx, ty), cx = Math.floor(u.x) - g.x0, cy = Math.floor(u.y) - g.y0;
    let best = -1, bd = cx >= 0 && cy >= 0 && cx < g.gw && cy < g.gh ? f[cy * g.gw + cx] : 65535;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const nx = cx + dx, ny = cy + dy; if ((!dx && !dy) || nx < 0 || ny < 0 || nx >= g.gw || ny >= g.gh) continue;
      if (dx && dy && (!g.walk[cy * g.gw + nx] || !g.walk[ny * g.gw + cx])) continue;
      const j = ny * g.gw + nx; if (f[j] < bd) { bd = f[j]; best = j; }
    }
    if (best < 0) return stepToward(u, tx, ty, speed, dt, w, room);
    stepToward(u, g.x0 + (best % g.gw) + 0.5, g.y0 + ((best / g.gw) | 0) + 0.5, speed, dt, w, room);
  }
  // Personal space, measured ON SCREEN: an ellipse SEP_X px wide × SEP_Y px deep (half
  // extents). World-round spacing leaves figures stacked on the screen's vertical (a tile
  // front-to-back is only 4 px), so the push runs in screen space and maps back to the world.
  /** which side a unit is on: the party's (the hero's copy, a member) or the other (a foe, a rival) */
  const sideOf = (u) => (u.rival ? 1 : u.isHero || u.cls !== undefined ? 0 : 1);
  function separate(units, w, SEP_X = SEP_XB, SEP_Y = SEP_YB, stiff = 1, foe = false, rad = 0) {   // stiff < 1: a gentle nudge per tick (walking), not a shove; foe: the fight's (opposing sides kept SEP_FOE further apart); rad: a shove keeps that body on open ground (at ease)
    const ok = (x0, y0, x, y) => shoveOk(w, x0, y0, x, y) && (!rad || (isWalkable(w, x - rad, y - rad) && isWalkable(w, x + rad, y + rad) && isWalkable(w, x - rad, y + rad) && isWalkable(w, x + rad, y - rad)));
    for (let i = 0; i < units.length; i++) for (let j = i + 1; j < units.length; j++) {
      const a = units[i], b = units[j], dx = b.x - a.x, dy = b.y - a.y;
      if (a.anchor || b.anchor) {                                  // the Kingstone's body: nobody stands in it, and it isn't moved
        const A = a.anchor ? a : b, o = a.anchor ? b : a, ox = o.x - A.x, oy = o.y - A.y, d = hypot(ox, oy) || 1e-3, need = (A.body || 0) + 0.6;
        if (d < need && !o.isHero && !o.anchor) { const k = Math.min(MAX_SHOVE, need - d) / d, nx = o.x + ox * k, ny = o.y + oy * k; if (shoveOk(w, o.x, o.y, nx, ny)) { o.x = nx; o.y = ny; } }
        continue;
      }
      const k0 = foe && sideOf(a) !== sideOf(b) ? SEP_FOE : 1, SX = SEP_X * k0, SY = SEP_Y * k0;   // (two of a side: as close as ever; across the line, a step apart)
      let u = ((dx - dy) * 8) / SX, v = ((dx + dy) * 4) / SY, e = hypot(u, v);
      if (e >= 1) continue;
      if (e < 1e-3) { u = (a.id || i) < (b.id || j) ? -1 : 1; v = 0; e = 1; }       // coincident: part sideways
      const k = ((1 - Math.min(1, e)) * (a.isHero || b.isHero ? 1 : 0.5) * stiff) / e, pu = u * k * SX, pv = v * k * SY;   // half the gap each, in px
      let px = (pu / 8 + pv / 4) / 2, py = (pv / 4 - pu / 8) / 2;                     // screen px → world tiles
      // ease it: a screen px of height is a quarter tile of depth, so a small overlap on screen
      // shoved a unit ~1.2 tiles in one tick (a visible pop); overlaps now part over a few ticks
      const pl = hypot(px, py); if (pl > MAX_SHOVE) { px *= MAX_SHOVE / pl; py *= MAX_SHOVE / pl; }
      if (!a.isHero && ok(a.x, a.y, a.x - px, a.y - py)) { a.x -= px; a.y -= py; }
      if (!b.isHero && ok(b.x, b.y, b.x + px, b.y + py)) { b.x += px; b.y += py; }
    }
  }
  // a shove keeps to open ground, and in a fight never carries anyone out of the room (Brother Teague was shoved into the
  // corridor below his hall, the fighter after him, where the rest of the party, leashed to the room, couldn't follow:
  // a fight that never ended, seed 4242)
  const shoveOk = (w, x0, y0, x, y) => isWalkable(w, x, y) && (!battle || roomAt(w, x0, y0) !== battle.room || roomAt(w, x, y) === battle.room);
  const nearest = (u, list, pred = () => true, bias = null) => { let best = null, bd = 1e9; for (const o of list) { if (!pred(o)) continue; const d = hypot(o.x - u.x, o.y - u.y) + (bias ? bias(o) : 0); if (d < bd) { bd = d; best = o; } } return best; };
  // formation (GDD §3.5: front fighter, mid rogue, back mage): foes reach for the front line
  // first — the back line counts as this many tiles further away
  const BACKLINE = { fighter: 0, cleric: 1, rogue: 1, mage: 2.5, shaman: 2.5 }, reach = (q) => BACKLINE[q.cls] || 0;

  // Claim (or keep) a melee station around tgt for u this tick; returns its world point.
  let claims = new Map();
  function station(u, tgt, range, w, flank = false) {   // (flank: arpg.js, one that has waited on a token goes round to the side or back)
    const r = range - 0.25, taken = claims.get(tgt) || claims.set(tgt, new Set()).get(tgt);
    let best = -1, bd = 1e9;
    // the outer ring is a queue for when all six inner stations are HELD (claimed by attackers); an inner
    // one that's only crowded (someone standing by) sends the unit straight at its target instead. (Both
    // sides had waited on outer rings, out of reach of each other, for good: Garrow and a companion, the
    // hero Downed between them, 2026-09-30.)
    const innerHeld = taken.size >= STATIONS.length;
    for (let k = 0; k < STATIONS.length * 2; k++) {
      if (taken.has(k) || (k >= STATIONS.length && !innerHeld)) continue;
      const ring = k < STATIONS.length ? 1 : 1.75, [ux, uy] = STATIONS[k % STATIONS.length];
      const x = tgt.x + ux * r * ring, y = tgt.y + uy * r * ring;
      if (!isWalkable(w, x, y) || roomAt(w, x, y) !== battle.room) continue;
      if (crowded(x, y, u, tgt)) continue;                                   // someone else already stands there (on screen)
      const cost = hypot(x - u.x, y - u.y) + (k % STATIONS.length < 2 ? 0 : 0.8) + (ring > 1 ? 6 : 0) - (u.slotTgt === tgt && u.slotK === k ? 1.5 : 0) + (flank ? flankCost(ux, uy, tgt.fx || 0, tgt.fy || 0) : 0);
      if (cost < bd) { bd = cost; best = k; }
    }
    if (best < 0) return null;
    taken.add(best); u.slotTgt = tgt; u.slotK = best;
    const ring = best < STATIONS.length ? 1 : 1.75, [ux, uy] = STATIONS[best % STATIONS.length];
    return { x: tgt.x + ux * r * ring, y: tgt.y + uy * r * ring, inner: ring === 1 };
  }
  // is (x, y) inside another live unit's on-screen personal space? (u and its target excepted)
  let bodies = [];
  const crowded = (x, y, u, tgt) => bodies.some((o) => o !== u && o !== tgt && o.src !== u && o.src !== tgt && hypot(((o.x - x - (o.y - y)) * 8) / SEP_X, ((o.x - x + (o.y - y)) * 4) / SEP_Y) < 0.9);
  const freeStations = (tgt) => STATIONS.length - ((claims.get(tgt) || { size: 0 }).size);
  // Melee: hold a station beside the target and swing when in reach; never slide mid-swing.
  function melee(u, tgt, F, dt, w, isParty, move) {
    const body = tgt.body || 0, d = hypot(tgt.x - u.x, tgt.y - u.y) - body, st = station(u, tgt, F.range + body, w);   // (a body's edge is in reach: the Kingstone's)
    const inReach = d <= F.range + 0.25;
    if (inReach && u.cd <= 0) { u.moving = false; attack(u, tgt, isParty, w, F, isParty && !(u.hushed > 0) ? pickStrike(u, tgt) : null); return; }
    if (u.act > 0.12) { u.moving = false; return; }                     // finishing the swing
    const goal = st || tgt;
    if (hypot(goal.x - u.x, goal.y - u.y) > 0.4 && !(inReach && !st)) move(goal.x, goal.y);
    else u.moving = false;
  }

  // Ranged: hold a stand-off (2026-10-03: a bow rogue spent 26–29 % of a level-6 fight within 3.5 tiles of a foe, a
  // mage companion 18 %; they backed off only once a foe was within keepAway, 3.0–3.2, and melee reaches 2.8–3).
  // Keep min(KEEP_CLEAR, range − 0.5) tiles from EVERY foe: inside it, step away from the press (each foe pushing by
  // its nearness), round a wall if one's behind; shoot when ready unless a foe is nearly on you, and from wherever you
  // stand when there's nowhere left to go. Otherwise close to the range and shoot.
  const KEEP_CLEAR = 5, FLEE_TURNS = [0, 0.7, -0.7, 1.4, -1.4];
  function ranged(u, tgt, F, foes, w, isParty, move, flee) {
    const d = hypot(tgt.x - u.x, tgt.y - u.y) - (tgt.body || 0), keep = Math.min(KEEP_CLEAR, F.range - 0.5);
    let px = 0, py = 0, near = Infinity;
    for (const e of foes) { const ex = u.x - e.x, ey = u.y - e.y, de = hypot(ex, ey) || 0.01; near = Math.min(near, de); if (de < keep) { const k = (keep - de) / keep; px += (ex / de) * k; py += (ey / de) * k; } }
    if (u.act > 0.12) { u.moving = false; return; }                     // finishing the shot
    const shoot = () => { u.moving = false; if (u.cd <= 0) attack(u, tgt, isParty, w, F, isParty && !(u.hushed > 0) ? pickStrike(u, tgt) : null); };
    if (near < keep) {
      if (d <= F.range && u.cd <= 0 && near > 3.4) { shoot(); return; }   // a shot first, while nothing's in reach of you
      const L = hypot(px, py) || 1, ux = px / L, uy = py / L;
      for (const a of FLEE_TURNS) {                                      // away, or round the wall that's behind you
        const c = cos(a), sn = sin(a), gx = u.x + (ux * c - uy * sn) * 2.5, gy = u.y + (ux * sn + uy * c) * 2.5;
        if (isWalkable(w, gx, gy) && roomAt(w, gx, gy) === battle.room) { const x0 = u.x, y0 = u.y; flee(gx, gy); if (u.x !== x0 || u.y !== y0) return; }
      }
      if (d <= F.range) { shoot(); return; }                             // cornered: stand and shoot
    }
    if (d > F.range) move(tgt.x, tgt.y); else shoot();
  }

  // a unit's statuses tick (a foe's every tick; in a bout a member's too): Venom and Spirit Drain once a second, a Hex, a
  // wind-up, the breather after a hold, a root, and the hold itself. 'gone': its poison put it down; 'held': stunned,
  // frozen or knocked down, nothing this tick; null: it acts
  function statusTick(e, w, dt) {
    const mem = isMember(e);
    if (e.poison) {                                                     // Venom ticks once a second
      e.poison.t -= dt; e.poison.acc += dt;
      while (e.poison && e.poison.acc >= 1 && e.hp > 0) { e.poison.acc -= 1; applyHit(e.poison.by, e, { dmg: Math.max(1, Math.round(e.poison.dps)), crit: false, dot: true }, mem, w); }
      if (e.poison && e.poison.t <= 0) e.poison = null;
      if (e.hp <= 0) return 'gone';
    }
    if (e.drain) {                                                      // Spirit Drain ticks once a second, a stack's worth each
      const d = e.drain; d.t -= dt; d.acc += dt;
      while (e.drain && d.acc >= 1 && e.hp > 0) {
        d.acc -= 1; const n = Math.max(1, Math.round(d.dps * d.n)); applyHit(d.by, e, { dmg: n, crit: false, dot: true }, mem, w);
        let low = null, lo = 1; for (const q of allies(d.by)) if (alive(q)) { const f = q.hp / statsFor(q).maxHp; if (f < lo) { lo = f; low = q; } }
        if (low) { const back = Math.max(1, Math.round(n * DRAIN_MEND * healK())); low.hp = Math.min(statsFor(low).maxHp, low.hp + back); }
        if (passiveVal(d.by, 'old_ways') && !d.by.down) d.by.mp = Math.min(statsFor(d.by).maxMp, d.by.mp + 1);   // Old Ways
      }
      if (e.drain && e.drain.t <= 0) e.drain = null;
      if (e.hp <= 0) return 'gone';
    }
    if (e.hex) { e.hex.t -= dt; if (e.hex.t <= 0) e.hex = null; }
    if (e.wind > 0) e.wind -= dt;
    if (e.ccImm > 0) e.ccImm -= dt;
    if (e.rooted > 0) e.rooted -= dt;
    if (held(e)) {                                                      // stunned, frozen or knocked down: nothing this tick
      for (const k of HOLDS) if (e[k] > 0 && (e[k] -= dt) <= 0) { e[k] = 0; if (k === 'frozen' && e.thaw) { const th = e.thaw; e.thaw = null; applyHit(th.aS, e, resolve(th.aS, defOf(e), th.power), mem, w, true); } }
      if (!held(e)) e.ccImm = CC_IMMUNE;
      e.moving = false; return 'held';
    }
    if (mem && e.slow > 0) e.slow -= dt;                                // (a foe's runs down in its own turn)
    return null;
  }
  /** a unit's pace under Frost Nova (half) and a planted field's slow (Caltrops, Blizzard) */
  const memberSlow = (e) => Math.min(e.slow > 0 ? 0.5 : 1, e.fieldSlow || 1);
  // a member's turn in a fight: the party's (i its place, 0 the hero you steer) and, in a bout, a rival's (i its place + 1,
  // so never the hero's). L is where its company's leader stands (the hero you steer: the player), LU the leader itself.
  /** how long a member takes to see a tell (s): a companion's or an AI company's its own, in RING.react, by its id; the
   *  hero's when you let go RING.heroReact @param {any} m @param {number} i */
  const idHash = (id) => { const t = String(id); let h = 7; for (let k = 0; k < t.length; k++) h = Math.imul(h ^ t.charCodeAt(k), 2654435761); return h >>> 0; };
  const reactOf = (m, i) => { const G = RC(); return i === 0 && !m.ally ? G.heroReact : G.react[0] + (idHash(m.id) % 1000) / 1000 * (G.react[1] - G.react[0]); };
  /** the Tithe-Reeve's soul-cages (G5): while one is shut and he stands, one of the company (the rogue, else the first
   *  standing companion who isn't the healer) goes to the nearest and stands at it till it opens; true while it's at that
   *  @param {any} m @param {any} w @param {number} dt @param {any} F */
  function cageRun(m, w, dt, F) {
    const shut = battle.cages.filter((c) => !c.open), boss = (w.enemies || []).find((o) => o.boss && o.shields !== undefined && BOSSES[o.boss] && BOSSES[o.boss].mech === 'arrears' && o.hp > 0 && !o.dead);
    if (!shut.length || !boss) return false;
    const crew = state.party.slice(1).filter(alive), opener = crew.find((q) => q.cls === 'rogue') || crew.find((q) => q.cls !== 'cleric' && q.cls !== 'shaman');
    if (opener !== m) return false;
    let c = shut[0], cd = Infinity; for (const q of shut) { const d = hypot(q.sx - m.x, q.sy - m.y); if (d < cd) { cd = d; c = q; } }
    if (hypot(c.x - m.x, c.y - m.y) <= CAGE_AT - 0.3) { m.moving = false; return true; }
    chase(m, c.sx, c.sy, F.speed, dt, w);
    return true;
  }
  function memberTurn(m, i, foes, w, dt, L, LU, focus) {
    if (!alive(m)) return;
    if (i > 0 && leadCtl && m === steered() && steerLead(m, w, dt)) return;   // (your hero Downed: the one you steer)
    if (!foes.length) return;
    if (battle.bout && (battle.bout.call > 0 || battle.bout.over)) { m.moving = false; return; }   // (the Crier's call; the bout called)
    if (battle.ring && battle.ring.over) { m.moving = false; return; }                             // (the Ring's over)
    if (battle.bout && statusTick(m, w, dt)) return;              // (a bout: held, as a foe is, or poisoned down)
    if (!battle.bout && m.knocked > 0) { m.moving = false; return; }   // (H2: knocked down off the rearguard's cornice: no step, no blow, till they're up)
    const p = state.player;
    const mx = i ? m.x : p.x, my = i ? m.y : p.y, F0 = fightOf(m), stance = stanceOf(m);
    // (the Kingstone's tells, GDD §19 v1.105: seen after a moment, RING.react, and stepped out of as a patch of mud is; the
    // hero when you let go a little later, RING.heroReact: watching and moving first is better. A tell doesn't slow.)
    const seen = (t) => t.kind !== 'board' && t.kind !== 'canticle' && state.t - t.from >= reactOf(m, i), tells = !!(battle.tells && battle.tells.length);   // (Hesk's grapples' landings hurt nobody: nothing to step out of)
    const tell = tells ? tellAt(battle, mx, my, seen) : null;
    // (and once out, it doesn't walk back in to its station before the blow lands: it holds where it is, and strikes if
    // it's in reach)
    const keepOut = (move) => (tells ? (gx, gy) => { if (tellAt(battle, gx, gy, seen)) { m.moving = false; return; } move(gx, gy); } : move);
    const hz = hazardAt(battle, mx, my) || (tell ? 'tell' : null);
    let F = hz && hz !== 'tell' ? { ...F0, speed: F0.speed * HAZARD.slow } : F0;   // (the ground hazard: half speed in it)
    if (!battle.bout && m.rooted > 0) F = { ...F, speed: 0 };     // (G5: rooted, the Green Warden's: the feet held, the blows still struck)
    if (!battle.bout && battle.cages && i > 0 && cageRun(m, w, dt, F)) return;   // (G5: the Tithe-Reeve's soul-cages: one of the company goes to open them)
    if (battle.bout) {                                            // (a bout: slowed and rooted as a foe is; the other side's Smoke Step loses it, its Shield Wall turns it)
      const k = m.rooted > 0 ? 0 : memberSlow(m); if (k < 1) F = { ...F, speed: F.speed * k };
      const seen = foes.filter((o) => !(o.buff && o.buff.smoke > 0)); if (seen.length) foes = seen;
      const wall = nearest(m, foes, (o) => !!(o.buff && o.buff.wall > 0) && hypot(o.x - m.x, o.y - m.y) < 7); if (wall) focus = wall;
    }
    // Defensive companions fight only what comes near the leader, and fall back to it otherwise
    // (to its edge: the Kingstone's middle is its body away, and a defensive company stood idle beside it, regionboss.mjs)
    const near = i > 0 && stance === 'defensive' && !F.bolt ? foes.filter((e) => hypot(e.x - L.x, e.y - L.y) - (e.body || 0) < DEF_LEASH) : foes;
    // (a companion out of a tell first, whatever it was about: one going back to its leader walked through the stamp)
    if (tell && i > 0) { const o = openGround(battle, m.x, m.y, L.x, L.y, (x, y) => standOn(w, x, y)); if (o) { chase(m, o[0], o[1], F.speed, dt, w); return; } }
    if (!near.length) { if (hypot(L.x - m.x, L.y - m.y) > 2.5) chase(m, L.x, L.y, F.speed, dt, w); else m.moving = false; return; }
    // a fighter guards the leader — while it stands: guarding a Downed hero, one stood idle 45 s
    // on a far station beside two foes hitting it
    const guard = m.cls === 'fighter' && i > 0 && stance !== 'aggressive' && alive(LU) && LU !== m;
    // a rogue picks off the weakest foe it can get at: within 8 tiles, or its bow's reach (v1.47: with shooters standing
    // twice as far back, the weakest anywhere sent a dagger rogue on runs across the room, and the right party held a
    // level-9 room 1.2 waves less)
    const pick = m.cls === 'rogue' ? near.filter((e) => hypot(e.x - m.x, e.y - m.y) < Math.max(ROGUE_PICK, F.range)) : null;
    let tgt = (focus && near.includes(focus) ? focus : null) || (pick ? (pick.length ? pick.reduce((a, b) => (b.hp < a.hp ? b : a)) : nearest(m, near)) : guard ? nearest(LU, near) : nearest(m, near));
    if (!tgt) return;

    const d = hypot(tgt.x - m.x, tgt.y - m.y);
    m.fx = tgt.x - m.x; m.fy = tgt.y - m.y;
    if (i === 0 && state.player.moving) { const W = state.player.want; if (W && arpgOn()) arrive(m, foes, w, F, W.x, W.y); return; }   // the hero is yours while you steer (arpg.js: a swing as he arrives)
    const quiet = m.hushed > 0;                                        // (a PROTOTYPE: the Hush's ring: no skill, a plain blow)
    if (!quiet && m.act <= 0.12 && tryInterrupt(m, foes, w, F)) return;          // (Kidney Shot: whenever a wind-up's there to cut)
    if (!quiet && m.cd <= 0 && m.act <= 0.12 && tryUtility(m, i, foes, w, F)) return;
    if (i === 0) {                                          // …and autobattles when you let go
      if ((p.steer ?? 1e9) < (arpgOn() ? ARPG.handBack : AUTO_DELAY) || !moveHero) { if (d <= F.range + 0.25 && m.cd <= 0) attack(m, tgt, true, w, F, quiet ? null : pickStrike(m, tgt)); return; }
      // autobattle: take a station, leashed to the room (a ranged hero holds its stand-off instead)
      // a probe steps first (the hero's collision decides the real move); it carries the stride
      // ramp (spd, stepAt) across ticks — a fresh probe restarted it every tick, pinning the
      // hero at the first step: 2 tiles/s instead of the fighter's 6.8
      // (with the hero's body: a point probe cut a pillar's corner the real hero couldn't, and the
      // hero stood pressed against it for good while a mage behind it shot it down, seed 4242)
      const heroMove = (step) => (gx, gy) => {
        const q = { x: p.x, y: p.y, spd: m.spd, stepAt: m.stepAt, rad: HERO_R }; step(q, gx, gy);
        m.spd = q.spd; m.stepAt = q.stepAt;
        if (q.x !== p.x || q.y !== p.y) { moveHero(q.x - p.x, q.y - p.y); m.x = p.x; m.y = p.y; }
      };
      const go = heroMove((q, gx, gy) => chase(q, gx, gy, F.speed, dt, w));
      if (hz && (hz !== 'water' || F.bolt || d > F.range + 0.25)) { const o = openGround(battle, p.x, p.y, tgt.x, tgt.y, (x, y) => standOn(w, x, y)); if (o) { go(o[0], o[1]); return; } }   // out of it first
      if (F.bolt) ranged(m, tgt, F, foes, w, true, keepOut(go), keepOut(heroMove((q, gx, gy) => stepToward(q, gx, gy, F.speed, dt, w, battle.room))));
      else melee(m, tgt, F, dt, w, true, keepOut(go));
      return;
    }
    if (hz && (hz !== 'water' || F.bolt || d > F.range + 0.25)) { const o = openGround(battle, m.x, m.y, tgt.x, tgt.y, (x, y) => standOn(w, x, y)); if (o) { chase(m, o[0], o[1], F.speed, dt, w); return; } }   // out of it first: mud always; the water unless it's in reach of what it's fighting
    if (F.bolt) ranged(m, tgt, F, foes, w, true, keepOut((gx, gy) => chase(m, gx, gy, F.speed, dt, w)), keepOut((gx, gy) => stepToward(m, gx, gy, F.speed, dt, w, battle.room)));
    else melee(m, tgt, F, dt, w, true, keepOut((gx, gy) => chase(m, gx, gy, F.speed, dt, w)));
  }

  // ── companions at ease (critic: they huddled on the hero) ────────────────────
  // Formation: a station behind the hero on each side — FORM_BACK tiles back along its heading,
  // FORM_SIDE out to the side, plus a personal offset so the two never mirror each other.
  // Once the hero has stood still a moment they loosen up: each strolls to a spot of its own
  // near its station every few seconds, glances about or fidgets (clips the renderer plays
  // from lookN / fidgetN), and after a longer wait sits down; the hero moving brings them up.
  // The hero fidgets too. Screen-space personal space keeps everyone apart throughout.
  // Stations are laid out in SCREEN pixels (behind the hero's on-screen heading, one to each
  // side) and mapped back to the world: world-space stations put one companion straight
  // above the hero on screen whenever it walked along a world axis.
  const FORM_BACK = 26, FORM_SIDE = 38, EASE_AFTER = 1.5, SIT_AFTER = 15, STROLL = 2.1;
  // on the move (critic pass 3: they stopped and started, and swung across at every turn): each
  // companion matches the hero's velocity plus a spring toward its station (FOLLOW_K per second),
  // eased by FOLLOW_ACC, capped at FOLLOW_MAX; the formation's heading turns over ~FORM_TURN s
  const FOLLOW_K = 2.4, FOLLOW_ACC = 45, FOLLOW_MAX = 12, FORM_TURN = 0.35;
  const formHead = { x: 0.6, y: 0.8 };
  // the hero's breadcrumbs: a companion whose station is round a corner follows these instead
  // of pressing into the wall (and being teleported once it fell far behind)
  const trail = [];
  // a companion's body out of a fight (docs/pathing-audit.md): its middle and the four corners BODY_R round it on open
  // ground, as the hero's are (core.js PLAYER_RADIUS). Its middle alone kept it off a wall's tile, but its body stood a
  // third of a tile into the house or the wall beside it, drawn there (the owner, 2026-11-26: "characters often auto path
  // and walk over or through walls"). One that already stands in one (set down by a travel, shoved) may step out by its middle.
  const BODY_R = 0.3;
  const bodyOn = (w, x, y) => isWalkable(w, x, y) && isWalkable(w, x - BODY_R, y - BODY_R) && isWalkable(w, x + BODY_R, y + BODY_R) && isWalkable(w, x - BODY_R, y + BODY_R) && isWalkable(w, x + BODY_R, y - BODY_R);
  const lineOpen = (w, ax, ay, bx, by) => { const n = Math.ceil(hypot(bx - ax, by - ay) / 0.3);
    for (let i = 1; i <= n; i++) { const x = ax + ((bx - ax) * i) / n, y = ay + ((by - ay) * i) / n; if (!bodyOn(w, x, y)) return false; }
    return true; };
  function moveVel(u, vx, vy, dt, w) {                               // ease u's velocity toward (vx, vy), then move with wall sliding
    const dvx = vx - (u.vx || 0), dvy = vy - (u.vy || 0), dv = hypot(dvx, dvy), a = FOLLOW_ACC * dt;
    if (dv <= a) { u.vx = vx; u.vy = vy; } else { u.vx = (u.vx || 0) + (dvx / dv) * a; u.vy = (u.vy || 0) + (dvy / dv) * a; }
    const sp = hypot(u.vx, u.vy); if (sp < 0.05) { u.vx = u.vy = 0; u.moving = false; return; }
    const nx = u.x + u.vx * dt, ny = u.y + u.vy * dt, stuck = !bodyOn(w, u.x, u.y), ok = (x, y) => bodyOn(w, x, y) || (stuck && isWalkable(w, x, y));
    if (ok(nx, ny)) { u.x = nx; u.y = ny; } else if (ok(nx, u.y)) { u.x = nx; u.vy = 0; } else if (ok(u.x, ny)) { u.y = ny; u.vx = 0; } else { u.vx = u.vy = 0; }
    u.moving = sp > 0.6; if (u.moving) { u.fx = u.vx; u.fy = u.vy; }
  }
  const scr2w = (sx, sy) => [(sx / 8 + sy / 4) / 2, (sy / 4 - sx / 8) / 2];      // screen px → world tiles
  const idleRng = mulberry32(streamSeed(seed, 0x1d1e));
  let heroStill = 0, clock = 0;
  function atEase(dt, w, p, H) {
    clock += dt;
    heroStill = p.moving ? 0 : heroStill + dt;
    const last = trail[trail.length - 1];
    if (!last || hypot(p.x - last[0], p.y - last[1]) > 0.5) { trail.push([p.x, p.y]); if (trail.length > 60) trail.shift(); }
    if (last && hypot(p.x - last[0], p.y - last[1]) > 6) trail.length = 0;   // a jump (travel, stairs): start over
    const wx0 = p.fx ?? 0.7, wy0 = p.fy ?? 0.7;                          // heading, on screen
    let hx = (wx0 - wy0) * 8, hy = (wx0 + wy0) * 4; let hl = hypot(hx, hy) || 1; hx /= hl; hy /= hl;
    if (p.moving) { const k = 1 - exp(-dt / FORM_TURN); formHead.x += (hx - formHead.x) * k; formHead.y += (hy - formHead.y) * k; }
    hl = hypot(formHead.x, formHead.y); if (hl > 0.2) { hx = formHead.x / hl; hy = formHead.y / hl; } else { formHead.x = hx; formHead.y = hy; }
    const px_ = -hy, py_ = hx;
    state.party.forEach((m, i) => {
      if (i === 0) {                                                     // the hero: an occasional fidget or glance when idle
        if (heroStill > 4 && clock >= (H.nextFidget ?? 0)) { H.nextFidget = clock + 7 + idleRng() * 8; if (heroStill > 5) (idleRng() < 0.5 ? (H.fidgetN = (H.fidgetN || 0) + 1) : (H.lookN = (H.lookN || 0) + 1)); }
        if (p.moving) H.nextFidget = clock + 5;
        return;
      }
      // (v1.175) Solmere: the company is with the hero, hidden; still, on the hero's tile, no formation, no stroll
      if (w.solo) { m.x = p.x; m.y = p.y; m.vx = m.vy = 0; m.moving = false; m.sitting = false; m.ease = null; return; }
      if (m.down) return;
      const side = i === 1 ? -1 : 1, j = ((m.id || '').length * 7 + i * 13) % 10 / 10 - 0.5;   // a personal offset, stable per companion
      const [ox, oy] = scr2w(-hx * (FORM_BACK + j * 8) + px_ * side * (FORM_SIDE + j * 6), -hy * (FORM_BACK + j * 8) + py_ * side * (FORM_SIDE + j * 6));
      let sx = p.x + ox, sy = p.y + oy;
      // a station inside a wall (a corridor): pull it in toward the hero until it's open floor, so
      // they fall in behind rather than scraping along the wall
      const open = (x, y) => bodyOn(w, x, y);
      if (!open(sx, sy)) for (const t of [0.8, 0.6, 0.4, 0.2]) { const qx = p.x + ox * t, qy = p.y + oy * t; if (open(qx, qy)) { sx = qx; sy = qy; break; } }
      if (heroStill < EASE_AFTER) {                                      // on the move: keep station
        m.sitting = false; m.ease = null;
        let ex = sx - m.x, ey = sy - m.y, d = hypot(ex, ey);
        let vx = (p.vx || 0) + ex * FOLLOW_K, vy = (p.vy || 0) + ey * FOLLOW_K;
        if (d > 0.8 && !lineOpen(w, m.x, m.y, sx, sy)) {                 // station round a corner: follow the hero's trail
          let c = null; for (let t = trail.length - 1; t >= 0; t--) if (lineOpen(w, m.x, m.y, trail[t][0], trail[t][1])) { c = trail[t]; break; }
          if (c) { ex = c[0] - m.x; ey = c[1] - m.y; const dc = hypot(ex, ey) || 1, sp = hypot(p.vx || 0, p.vy || 0) + 2.5; vx = (ex / dc) * sp; vy = (ey / dc) * sp; }
        }
        const v = hypot(vx, vy); if (v > FOLLOW_MAX) { vx *= FOLLOW_MAX / v; vy *= FOLLOW_MAX / v; }
        if (!p.moving && d < 0.35) { vx = 0; vy = 0; }                   // settled on station
        moveVel(m, vx, vy, dt, w);
        return;
      }
      m.vx = m.vy = 0;
      if (m.sitting) { m.moving = false; return; }
      const e = m.ease || (m.ease = { next: clock + idleRng() * 2, gx: m.x, gy: m.y });
      if (clock >= e.next) {                                             // a new spot, and maybe a gesture
        const [dx, dy] = scr2w((idleRng() - 0.5) * 30, (idleRng() - 0.5) * 16);   // a spot near the station, mostly sideways on screen
        const gx = sx + dx, gy = sy + dy;
        if (bodyOn(w, gx, gy) && lineOpen(w, m.x, m.y, gx, gy)) { e.gx = gx; e.gy = gy; }   // (a spot the body fits, walked to straight)
        e.next = clock + 4 + idleRng() * 6;
        const k = idleRng();
        if (k < 0.3) m.fidgetN = (m.fidgetN || 0) + 1;
        else if (k < 0.6) { m.lookN = (m.lookN || 0) + 1; const la = idleRng() * Math.PI * 2; m.fx = cos(la); m.fy = sin(la); }
        else { m.fx = p.x - m.x; m.fy = p.y - m.y; }                    // turn to the hero
      }
      const d = hypot(e.gx - m.x, e.gy - m.y);
      if (d > 0.3) stepToward(m, e.gx, e.gy, STROLL, dt, w); else m.moving = false;
      if (heroStill > SIT_AFTER + i * 2.5 && !m.moving) { m.sitting = true; m.fx = p.x - m.x; m.fy = p.y - m.y; }   // settle down, facing the hero
    });
    if (!w.solo) separate([{ ...H, x: p.x, y: p.y, isHero: true }, ...state.party.slice(1).filter((m) => !m.down)], w, 36, 24, heroStill < EASE_AFTER ? 0.3 : 1, false, BODY_R);   // roomier than in a melee (and never shoved into a wall: bodyOn)
  }

  // a boss's signature mechanic, each tick it stands
  /** a spot beside someone, on the floor: (x, y) if it's walkable, else the nearest walkable tile within 3,
   * else where they stand (an escort put at a fixed offset could land in a pool, or a wall) */
  function onFloor(w, x, y, fx, fy) {
    if (isWalkable(w, x, y)) return [x, y];
    const tx = Math.floor(x), ty = Math.floor(y);
    for (let d = 1; d <= 3; d++) for (let dy = -d; dy <= d; dy++) for (let dx = -d; dx <= d; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== d) continue;
      if (isWalkable(w, tx + dx + 0.5, ty + dy + 0.5)) return [tx + dx + 0.5, ty + dy + 0.5];
    }
    return [fx, fy];
  }
  // (a PROTOTYPE, docs/dream-region-proposal.md) a dread's turn (DREAD): its tell started when it's due and its mark is in
  // reach, wound with its feet planted (true: nothing else this tick), its heavy clip timed to land with it
  function dreadTurn(e, w, dt, targets) {
    const D = DREAD[e.dread]; if (!D) return false;
    const T = state.t, live = targets.filter(alive);
    if (e.dreadTell && !e.dreadTell.done) {
      const t = e.dreadTell; e.moving = false;
      if (!t.swung && T >= t.at - D.lead) { t.swung = true; e.atkN = (e.atkN || 0) + 1; e.atkKind = 'heavy'; }
      return true;
    }
    e.dreadT = (e.dreadT ?? D.every * (0.35 + 0.5 * ((e.id * 0.618) % 1))) - dt;   // (the first one staggered by who it is: a wave's all at once read as one)
    if (e.dreadT > 0 || !live.length) return false;
    const at = (m) => posOf(m), mk = nearest(e, live.map(at)); if (!mk || hypot(mk.x - e.x, mk.y - e.y) > D.reach) { e.dreadT = 0.5; return false; }
    e.dreadT = D.every;
    if (e.dread === 'hush') {
      // the blink: to the far side of whoever of the company stands furthest back from the fight, a step past them
      const foes = (w.enemies || []).filter((o) => o.hp > 0 && !o.dead), cx = foes.reduce((a, o) => a + o.x, 0) / foes.length, cy = foes.reduce((a, o) => a + o.y, 0) / foes.length;
      const back = live.map(at).reduce((a, b) => (hypot(b.x - cx, b.y - cy) > hypot(a.x - cx, a.y - cy) ? b : a));
      const d = hypot(back.x - cx, back.y - cy) || 1, [bx, by] = onFloor(w, back.x + ((back.x - cx) / d) * 1.6, back.y + ((back.y - cy) / d) * 1.6, e.x, e.y);
      if (roomAt(w, bx, by) === battle.room) { e.x = e.px = bx; e.y = e.py = by; }
    }
    if (!battle.tells) { battle.tells = []; battle.tellN = 0; }
    const dir = atan2(mk.y - e.y, mk.x - e.x), kind = { snip: 'sweep', rush: 'rush', hush: 'hush', door: 'pull', words: 'words' }[e.dread];
    const t = { id: ++battle.tellN, kind, x: e.x, y: e.y, r: D.r, dir, ...(D.arc ? { arc: D.arc } : {}), ...(D.lane ? { lane: D.lane } : {}), from: T, at: T + D.wind, hurt: D.hurt, by: e.id, dread: e.dread };
    battle.tells.push(t); e.dreadTell = t; e.fx = mk.x - e.x; e.fy = mk.y - e.y; e.moving = false;
    e.atkN = (e.atkN || 0) + 1; e.atkKind = 'cast';                  // (its tell: the Cast clip, the flame guttering, the sheet billowing)
    bus.emit('tell', { id: t.id, kind, x: t.x, y: t.y, r: t.r, dir, arc: t.arc ?? null, lane: t.lane ?? null, wind: D.wind });
    bus.emit('dread', { t: 'tell', id: e.dread, by: e.id, x: e.x, y: e.y, tx: mk.x, ty: mk.y });
    return true;
  }
  /** a dread's tell landed on one of the company (roomTells): what it does past the hurt @param {any} t @param {any} m */
  function dreadOn(t, m) {
    const D = DREAD[t.dread], p = m === hero() ? state.player : m;
    if (D.mp) m.mp = Math.max(0, m.mp - statsFor(m).maxMp * D.mp);
    if (D.hushed) m.hushed = Math.max(m.hushed || 0, D.hushed);
    if (D.pull) {   // (drawn toward the door down its lane, a step at a time, a wall stopping them)
      const w = getWorld(), dx = t.x - p.x, dy = t.y - p.y, d = hypot(dx, dy) || 1, go = Math.min(D.pull, Math.max(0, d - 1.4)), n = Math.ceil(go / 0.25);
      for (let k = 0; k < n; k++) { const nx = p.x + (dx / d) * (go / n), ny = p.y + (dy / d) * (go / n); if (!isWalkable(w, nx, ny)) break; p.x = nx; p.y = ny; }
      m.x = p.x; m.y = p.y;
    }
    if (D.knock && alive(m)) { m.knocked = Math.max(m.knocked || 0, D.knock); m.moving = false; }
  }
  /** a dread's tell landed: the Sheeted at its lane's end, the Last Word's echoes risen along its lane @param {any} t @param {any} w */
  function dreadAfter(t, w) {
    const e = (w.enemies || []).find((o) => o.id === t.by && o.hp > 0 && !o.dead), D = DREAD[t.dread]; if (!e) return;
    const ux = cos(t.dir), uy = sin(t.dir);
    if (t.dread === 'rush') {
      let gx = e.x, gy = e.y;
      for (let a = 0.5; a <= t.r; a += 0.5) { const x = t.x + ux * a, y = t.y + uy * a; if (!isWalkable(w, x, y) || roomAt(w, x, y) !== battle.room) break; gx = x; gy = y; }
      e.x = gx; e.y = gy;
    } else if (t.dread === 'words') {
      const up = (w.enemies || []).filter((o) => o.echo === e.id && o.hp > 0 && !o.dead).length, n = Math.max(0, Math.min(D.echoes, D.max - up)), F = fam(w), tough = battle && battle.tower ? towerK() : premiumOf(e.lvl), came = [];
      for (let k = 0; k < n; k++) { const a = t.r * (k + 1) / (n + 1), [x, y] = onFloor(w, t.x + ux * a, t.y + uy * a, e.x, e.y); const u = foe(w, 'sleeper', e.lvl, x, y, tough, false, F); u.echo = e.id; came.push({ id: u.id, x: u.x, y: u.y }); }
      if (came.length) bus.emit('dread', { t: 'echoes', id: 'words', by: e.id, x: e.x, y: e.y, reached: came });
    }
  }
  /** a tell a boss puts on the ground (roomTells lands it) @param {any} e @param {string} kind */
  function tellAt2(e, kind, x, y, r, wind, hurt) {
    if (!battle.tells) { battle.tells = []; battle.tellN = 0; }
    const t = { id: ++battle.tellN, kind, x, y, r, from: state.t, at: state.t + wind, hurt, by: e.id };
    battle.tells.push(t); bus.emit('tell', { id: t.id, kind, x, y, r, dir: null, arc: null, wind });
  }
  /** the great frame's foot in the fight's room (G4: world.js `great_frame`, its anchor on the back wall, a step and a half
   *  toward the room's middle), found once a fight; where the boss stands when the room has none @param {any} w @param {any} e */
  function frameFoot(w, e) {
    if (battle.frame === undefined) {
      battle.frame = null;
      const r = w.level && w.level.rooms ? w.level.rooms.find((q) => q.id === battle.room) : null;
      if (r) for (const [k, v] of w.props || []) {
        if (v !== 'great_frame') continue;
        const c = w.level.cells.get(k); if (!c || c.room !== battle.room) continue;
        const [x, y] = k.split(',').map(Number), dx = r.cx - x, dy = r.cy - y, d = hypot(dx, dy) || 1;
        battle.frame = [x + 0.5 + (dx / d) * 2.5, y + 0.5 + (dy / d) * 2.5]; break;
      }
    }
    return battle.frame || [e.x, e.y];
  }
  /** the cornice's tiles in the fight's room (H2: world.js `cornice`, the snow lip along the Last Ledge's open edge; a room
   *  without one, its own edge: the floor within four of a side with no floor past it, south or east, where the drop is),
   *  found once a fight @param {any} w */
  function corniceCells(w) {
    if (battle.cornice) return battle.cornice;
    const out = [], L = w.level, inRoom = (x, y) => { const c = L.cells.get(x + ',' + y); return !!c && c.kind === 'floor' && c.room === battle.room; };
    for (const [k, v] of w.props || []) { if (v !== 'cornice') continue; const c = L.cells.get(k); if (c && c.room === battle.room) out.push(k.split(',').map(Number)); }
    if (!out.length) {
      const floor = (x, y) => { const c = L.cells.get(x + ',' + y); return !!c && c.kind === 'floor'; };
      for (const [x, y] of battle.cells || []) { let lip = false; for (let d = 1; d <= 4 && !lip; d++) lip = !floor(x, y + d) || !floor(x + d, y); if (inRoom(x, y) && lip) out.push([x, y]); }
    }
    battle.cornice = out;
    return out;
  }
  /** where the rearguard stands (H2): on the cornice, the tile of it nearest the middle of the hall's south edge (the
   *  lip's outer row: canon, world doc §3.4, "stands on a cornice of old snow over the drop"), found once a fight;
   *  null with no cornice @param {any} w @returns {[number, number] | null} */
  function cornicePost(w) {
    if (battle.post !== undefined) return battle.post;
    const r = w.level.rooms.find((q) => q.id === battle.room), cells = r ? corniceCells(w) : [];
    let best = null, bd = Infinity;
    for (const [x, y] of cells) { const d = hypot(x - r.cx, y - r.y1); if (d < bd && isWalkable(w, x + 0.5, y + 0.5)) { bd = d; best = [x + 0.5, y + 0.5]; } }
    battle.post = best;
    return best;
  }
  /** this volley's stretches of the cornice (H2): CORNICE_N runs CORNICE_LEN tiles along it, the first round the tile of it
   *  nearest whoever of the company stands nearest the edge (within CORNICE_NEAR), the rest drawn apart from it
   *  @param {any} w @returns {{ x0: number, y0: number, x1: number, y1: number }[]} */
  function corniceSpans(w) {
    const cells = corniceCells(w); if (!cells.length) return [];
    const on = new Set(cells.map(([x, y]) => x + ',' + y)), has = (x, y) => on.has(x + ',' + y);
    const near = (px, py) => { let best = null, bd = Infinity; for (const c of cells) { const d = hypot(c[0] + 0.5 - px, c[1] + 0.5 - py); if (d < bd) { bd = d; best = c; } } return { c: best, d: bd }; };
    const anchors = [];
    let who = null;
    state.party.forEach((m, i) => { if (!alive(m)) return; const a = i ? m : state.player, n = near(a.x, a.y); if (n.d <= CORNICE_NEAR && (!who || n.d < who.d)) who = n; });
    if (who) anchors.push(who.c);
    for (let k = 0; anchors.length < CORNICE_N && k < 24; k++) {
      const c = cells[Math.floor(rng() * cells.length)];
      if (anchors.every((a) => hypot(a[0] - c[0], a[1] - c[1]) >= CORNICE_LEN + 2) || k >= 20) anchors.push(c);
    }
    return anchors.map(([x, y]) => {
      // which way the lip runs here: along x (a south edge) or along y (an east one), by its tiles either side
      let ax = 0, ay = 0; for (let d = -3; d <= 3; d++) { if (has(x + d, y)) ax++; if (has(x, y + d)) ay++; }
      const h = Math.floor(CORNICE_LEN / 2);
      if (ax >= ay) {
        const x0 = x - h + 1, x1 = x0 + CORNICE_LEN; let y0 = y, y1 = y;
        for (let u = x0; u < x1; u++) for (let d = -4; d <= 4; d++) if (has(u, y + d)) { y0 = Math.min(y0, y + d); y1 = Math.max(y1, y + d); }
        return { x0, y0, x1, y1: y1 + 1 };
      }
      const y0 = y - h + 1, y1 = y0 + CORNICE_LEN; let x0 = x, x1 = x;
      for (let v = y0; v < y1; v++) for (let d = -4; d <= 4; d++) if (has(x + d, v)) { x0 = Math.min(x0, x + d); x1 = Math.max(x1, x + d); }
      return { x0, y0, x1: x1 + 1, y1 };
    });
  }
  // ── the Vessel (T3, docs/ember-throne-plan.md §4): the finale's four phases (`verse`, above) ─────────────────────────
  /** (T3) where the Vessel stands: on the open floor before the Ember Pit's mouth (the floor's stairwell, world.js
   *  `ember_pit`), its front edge's middle two tiles out; a hall without one, null (it stands where a boss would)
   *  @param {any} w @param {number} room @returns {[number, number] | null} */
  function pitMouth(w, room) {
    const W0 = w.stairwell; if (!W0) return null;
    const c = w.level.cells.get(`${Math.floor((W0.x0 + W0.x1) / 2)},${W0.y1}`); if (!c || c.room !== room) return null;
    return onFloor(w, (W0.x0 + W0.x1) / 2, W0.y1 + 2.5, (W0.x0 + W0.x1) / 2, W0.y1 + 4);
  }
  /** (T3) the fight opens: Lucan bound at the pit's rim east of its mouth between his two guards (the Vessel's escort, at
   *  their posts: `wallAt`), the Kindler preaching at the rim west of it; the ranks come in at the hall's doorway from the
   *  Ranks @param {any} w @param {any} e the Vessel @param {number} lvl @param {any} F @param {any} B */
  function vesselOpen(w, e, lvl, F, B) {
    const T = tuneOf(e.boss, B), W0 = w.stairwell, mx = W0 ? (W0.x0 + W0.x1) / 2 : e.x, my = W0 ? W0.y1 : e.y - 2.5;
    const [lx, ly] = onFloor(w, mx + LUCAN_SIDE, my + 1.5, e.x, e.y);
    const L = /** @type {any} */ (makeRival({ id: 'lucan', name: 'Lucan', cls: 'cleric', level: lvl, grade: 'steady', actor: 'lucan_bound' }));
    Object.assign(L, { lucan: true, bound: true, singing: false, verse: 0, standAt: 0 });
    joinAllies(w, [L], lx, ly, { anchor: true });
    battle.lucan = L;
    B.escort.forEach((k, i) => {
      const [gx, gy] = onFloor(w, L.x + (i ? LUCAN_GUARD : -LUCAN_GUARD), L.y + 0.6, L.x, L.y), u = foe(w, k, lvl, gx, gy, premiumOf(lvl), false, F);
      if (T) u.atk *= T.atk;
      Object.assign(u, { guardOf: L.id, lucanGuard: true, wallOf: e.id, wallAt: { x: gx, y: gy, fx: 0, fy: 1 } });
    });
    const [kx, ky] = onFloor(w, mx - LUCAN_SIDE, my + 1.5, e.x, e.y);
    battle.kindler = { x: kx, y: ky, state: 'preach', tx: mx, ty: my - 0.5 };
    const D = doorwayOf(w, battle.room), R = w.level.rooms.find((r) => r.id === battle.room), ix = R ? R.cx - D.x : 0, iy = R ? R.cy - D.y : 0, il = hypot(ix, iy) || 1;
    battle.ranksAt = { x: D.x + (ix / il) * RANKS_IN, y: D.y + (iy / il) * RANKS_IN };   // (a few steps in from the Ranks' doorway: the risen come up out of it onto the hall's floor)
  }
  /** (T3) a lane of fire from the Vessel at one of the company, by turns (or at Lucan while he sings), told FLAME_WIND s
   *  @param {any} e @param {any} w */
  function vesselFlame(e, w) {
    const L = battle.lucan, at = (m) => (m === state.party[0] ? state.player : m);
    let tgt = L && L.singing && alive(L) ? L : null;
    if (!tgt) { const up = state.party.filter(alive); if (!up.length) return; tgt = up[e.v.aimN++ % up.length]; }
    const p = at(tgt), dx = p.x - e.x, dy = p.y - e.y, d = hypot(dx, dy), dir = atan2(dy, dx);
    if (!battle.tells) { battle.tells = []; battle.tellN = 0; }
    const t = { id: ++battle.tellN, kind: 'flame', x: e.x, y: e.y, r: d + FLAME_PAST, dir, lane: FLAME_LANE, from: state.t, at: state.t + FLAME_WIND, hurt: FLAME_HURT, by: e.id, done: false, allies: true };
    battle.tells.push(t);
    bus.emit('tell', { id: t.id, kind: 'flame', x: t.x, y: t.y, r: t.r, dir, arc: null, lane: FLAME_LANE, wind: FLAME_WIND });
    e.atkN = (e.atkN || 0) + 1; e.atkKind = 'heavy';
    bus.emit('bossFlame', { id: e.boss, by: e.id, x: e.x, y: e.y, tid: tgt.id, n: 1 });
  }
  /** (T3) Lucan's verse begins (again) @param {any} e */
  function verseStart(e) {
    const L = battle.lucan; L.bound = false; L.singing = true; L.verse = 0; L.standAt = 0; e.v.verseT = 0; e.v.verseN++;
    bus.emit('bossVerse', { id: e.boss, by: e.id, lucan: L.id, x: L.x, y: L.y, start: true, t: VERSE_T, n: e.v.verseN });
  }
  /** (T3) the Vessel's turn: the Kindler's walk, the ranks feeding it, the phases, the verse, its lanes @param {any} e
   *  @param {any} w @param {number} dt @param {any} F @param {number} tough */
  function vesselMech(e, w, dt, F, tough) {
    const V = e.v, L = battle.lucan, K = battle.kindler, T = tuneOf(e.boss, BOSSES[e.boss]);
    if (K && K.state === 'walking') {
      const dx = K.tx - K.x, dy = K.ty - K.y, d = hypot(dx, dy), st = KINDLER_SPEED * dt;
      if (d <= st) { K.x = K.tx; K.y = K.ty; K.state = 'in'; bus.emit('bossKindlerIn', { id: e.boss, by: e.id, x: K.x, y: K.y, landed: true }); }
      else { K.x += (dx / d) * st; K.y += (dy / d) * st; }
    }
    // a rank at the pit's mouth walks in and feeds it
    for (const o of w.enemies) {
      if (!o.feeder || o.hp <= 0 || o.dead || o.spawn > 0 || hypot(o.x - e.x, o.y - e.y) > RANKS_REACH) continue;
      const heal = V.phase < 4 ? Math.min(e.maxHp - e.hp, Math.round(e.maxHp * RANKS_FEED)) : 0;
      e.hp += heal; V.fed++; o.feeder = false; o.hp = 0; o.dead = 0; o.fed = true; if (focusId === o.id) focusId = 0;
      bus.emit('bossFed', { id: e.boss, by: e.id, eid: o.id, x: o.x, y: o.y, heal });
    }
    if (V.phase === 4) return;                                        // (dark: nothing more)
    const frac = e.hp / e.maxHp, guards = L ? w.enemies.filter((o) => o.guardOf === L.id && o.hp > 0 && !o.dead) : [];
    if (V.phase === 1 && frac <= VESSEL_LAST) {                        // 2: the last rank, the Kindler's own
      V.phase = 2; V.flareUntil = state.t + FLARE_T; V.guardsEarly = !guards.length;
      if (K) { K.state = 'walking'; bus.emit('bossKindlerIn', { id: e.boss, by: e.id, x: K.x, y: K.y, tx: K.tx, ty: K.ty, walking: true }); }
      for (const o of w.enemies) if (o.feeder) o.feeder = false;      // (the ranks still walking turn to fight: the Kindler went in last)
      bus.emit('bossFlare', { id: e.boss, by: e.id, x: e.x, y: e.y, on: true, t: FLARE_T });
    }
    if (V.flareUntil && state.t >= V.flareUntil) { V.flareUntil = 0; bus.emit('bossFlare', { id: e.boss, by: e.id, x: e.x, y: e.y, on: false }); }
    if (V.phase === 2 && L && !guards.length && (!V.guardsEarly || frac <= VERSE_AT)) { V.phase = 3; verseStart(e); }   // 3: the last verse
    if (V.phase === 3 && L) {
      if (L.singing && !alive(L)) {                                   // downed: the verse breaks; he stands again VERSE_BACK s on
        L.singing = false; L.verse = 0; L.standAt = state.t + VERSE_BACK;
        bus.emit('bossVerse', { id: e.boss, by: e.id, lucan: L.id, x: L.x, y: L.y, broken: true, back: VERSE_BACK });
      } else if (!L.singing && L.standAt && state.t >= L.standAt) {
        L.down = false; L.fallen = false; L.hp = statsFor(L).maxHp; for (const h of HOLDS) L[h] = 0;
        bus.emit('combat', { t: 'rise', x: L.x, y: L.y, name: L.name });
        bus.emit('bossVerse', { id: e.boss, by: e.id, lucan: L.id, x: L.x, y: L.y, stood: true });
        verseStart(e);
      } else if (!L.singing && !L.standAt && !alive(L)) L.standAt = state.t + VERSE_BACK;
      else if (L.singing) {
        V.verseT += dt; L.verse = Math.min(1, V.verseT / VERSE_T);
        if (V.verseT >= VERSE_T) {                                    // 4: dark. The flame out; the risen stand still
          V.phase = 4; battle.dark = true; L.singing = false; L.verse = 1;
          for (const o of w.enemies) if (o.kind === 'rite_risen' && o.hp > 0 && !o.dead) { o.still = true; o.feeder = false; o.moving = false; }
          for (const t of battle.tells || []) if (t.kind === 'flame' && !t.done) t.done = true;
          bus.emit('bossVerseDone', { id: e.boss, by: e.id, x: e.x, y: e.y, lucan: L.id });
          return;
        }
      }
    }
    // the ranks: told at the Ranks' doorway, then up out of it, every RANKS_S s
    V.rankT += dt;
    const R = battle.ranksAt || { x: e.x, y: e.y + 8 }, feed = V.phase === 1;
    if (!V.rankTold && V.rankT >= RANKS_S - RANKS_WARN) { V.rankTold = true; bus.emit('bossRanks', { id: e.boss, by: e.id, x: R.x, y: R.y, coming: true, wind: RANKS_WARN, n: RANKS_N, feed }); }
    if (V.rankT >= RANKS_S) {
      V.rankT = 0; V.rankTold = false; V.ranks++; const ids = [];
      for (let i = 0; i < RANKS_N; i++) {
        const [x, y] = onFloor(w, R.x + (i ? 0.9 : -0.9), R.y + (i ? 0.6 : -0.6), e.x, e.y), u = foe(w, 'rite_risen', e.lvl, x, y, tough, false, F);
        if (T) u.atk *= T.atk; u.rank = true; if (feed) u.feeder = true; ids.push(u.id);
      }
      bus.emit('bossRanks', { id: e.boss, by: e.id, x: R.x, y: R.y, landed: true, ids, feed });
    }
    V.flameT += dt * (V.flareUntil ? 2 : 1);
    if (V.flameT >= FLAME_S) { V.flameT = 0; vesselFlame(e, w); }
  }
  /** (T3) what the company goes for in the finale unless you've set them on something: the Vessel in the dark; Lucan's
   *  guards once the Kindler's in; a rank nearing the pit's mouth; else none (each its nearest) @param {any[]} aim */
  function vesselFocus(aim) {
    const v = aim.find((o) => o.v); if (!v) return null;
    if (v.v.phase === 4) return v;
    if (v.v.phase >= 2) { const g = aim.find((o) => o.lucanGuard); if (g) return g; }
    let best = null, bd = RANKS_NEAR; for (const o of aim) if (o.feeder) { const d = hypot(o.x - v.x, o.y - v.y); if (d < bd) { bd = d; best = o; } }
    return best;
  }
  /** (H4) the middle of a prop of this kind in a room (the guard-lamp's spot), or null @param {any} w @param {number} room @param {string} kind */
  function propIn(w, room, kind) {
    for (const [k, v] of w.props || []) { if (v !== kind) continue; const c = w.level && w.level.cells.get(k); if (c && c.room === room) { const [x, y] = k.split(',').map(Number); return [x + 0.5, y + 0.5]; } }
    return null;
  }
  /** (H4) a room's doorway: the middle of its tiles that touch a corridor (the Barracks Chapel has one, from the Guard Hall:
   *  where Brother Cobb stands with his key) @param {any} w @param {number} room @returns {{ x: number, y: number }} */
  function doorwayOf(w, room) {
    let sx = 0, sy = 0, n = 0;
    for (const [x, y] of battle.cells) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const c = w.level.cells.get(`${x + dx},${y + dy}`); if (c && c.kind === 'floor' && c.room < 0) { sx += x + 0.5; sy += y + 0.5; n++; break; } }
    return n ? { x: sx / n, y: sy / n } : { x: battle.cells[0][0] + 0.5, y: battle.cells[0][1] + 0.5 };
  }
  /** (H4) the guard-lamp burning in this fight, or null @param {any} w */
  const lampUp = (w) => (w.enemies || []).find((o) => o.boss && BOSSES[o.boss] && BOSSES[o.boss].mech === 'standing' && o.hp > 0 && !o.dead) || null;
  /** (H4) the chain told: it comes down LAMP_WARN s on @param {any} e the lamp @param {'key' | 'twice'} why */
  function lampTell(e, why) {
    e.lampTold = why; e.lampDue = state.t + LAMP_WARN;
    bus.emit('bossLampDown', { id: e.boss, by: e.id, x: e.x, y: e.y, coming: true, wind: LAMP_WARN, why, cobb: battle.cobb || null });
  }
  /** (H4) a Praetorian fallen while the lamp burns: he lies where he fell, the same unit, and stands up again STANDING_S s
   *  on; nothing paid (he'll stand). His second fall while the lamp hangs tells the chain @param {any} g @param {any} lamp */
  function lieDown(g, lamp) {
    g.hp = 0; g.lying = true; g.dead = STANDING_S + 1; g.riseAt = state.t + STANDING_S; g.lain = (g.lain || 0) + 1;
    g.poison = null; g.drain = null; g.moving = false; g.wind = 0; for (const h of HOLDS) g[h] = 0;
    if (focusId === g.id) focusId = 0;
    bus.emit('bossStanding', { id: lamp.boss, by: lamp.id, eid: g.id, x: g.x, y: g.y, coming: true, wind: STANDING_S, at: g.riseAt, n: g.lain });
    if (lamp.hung && !lamp.lampTold && g.lain >= LAMP_TWICE) lampTell(lamp, 'twice');
  }
  /** (H4) the Glass Legate's ground: the hall's middle third along its length, its whole depth (tiles; x1, y1 exclusive) */
  function attnGround() {
    const g = battle.grid;
    return g.gw >= g.gh ? { x0: g.x0 + Math.round(g.gw / 3), y0: g.y0, x1: g.x0 + Math.round(2 * g.gw / 3), y1: g.y0 + g.gh }
      : { x0: g.x0, y0: g.y0 + Math.round(g.gh / 3), x1: g.x0 + g.gw, y1: g.y0 + Math.round(2 * g.gh / 3) };
  }
  /** the Glass Prior's choir in the fight's room (H3: world.js `choir`, the `fused_pilgrim` props there, CHOIR_MAX at
   *  most, in the props' order), found once a fight: [{ x, y, key, told, woke }] @param {any} w */
  function choirOf(w) {
    if (battle.choir) return battle.choir;
    const out = [];
    for (const [k, v] of w.props || []) {
      if (v !== 'fused_pilgrim' || out.length >= CHOIR_MAX) continue;
      const c = w.level && w.level.cells.get(k); if (!c || c.room !== battle.room) continue;
      const [x, y] = k.split(',').map(Number); out.push({ x: x + 0.5, y: y + 0.5, key: k, told: false, woke: false });
    }
    battle.choir = out;
    return out;
  }
  /** the Clerk's mark struck off (its time out, or he fell) @param {any} e the Clerk */
  function markOff(e) {
    const m = state.party.find((q) => q.id === e.markOn); if (m) m.clerkUntil = 0;
    bus.emit('bossMark', { id: e.boss, by: e.id, tid: e.markOn, x: m ? m.x : e.x, y: m ? m.y : e.y, ended: true });
    e.markOn = null; e.markEnd = 0;
  }
  function bossMech(e, w, dt) {
    const B = BOSSES[e.boss], F = fam(w), tough = battle && battle.tower ? towerK() : premiumOf(e.lvl), esc = e.escort || B.escort;
    if (B.mech === 'call' && e.called < 2 && e.hp < e.maxHp * (2 - e.called) / 3) {
      e.called++;
      const called = esc.map((k, i) => { const [cx, cy] = onFloor(w, e.x + (i ? 1.3 : -1.3), e.y + 0.8, e.x, e.y); return foe(w, k, e.lvl, cx, cy, tough, false, F); });
      e.guards = called.map((u) => u.id);
      bus.emit('bossCall', { id: e.boss, by: e.id, x: e.x, y: e.y, reached: called.map((u) => ({ id: u.id, x: u.x, y: u.y })) });
    } else if (B.mech === 'kindle' && (e.kindleT += dt) >= KINDLE_S) {
      e.kindleT = 0;
      const at = battle && battle.lastSlain;
      if (at) { const u = foe(w, 'minion', e.lvl, at.x, at.y, tough, false, FAMILIES.ashbound); u.undead = true; battle.lastSlain = null; bus.emit('bossKindle', { id: e.boss, by: e.id, tid: u.id, x: at.x, y: at.y }); }
    } else if (B.mech === 'swarm' && (e.swarmT += dt) >= SWARM_S) {
      // out of the tunnels: two of the escort's kinds at the hall cells furthest from him among four draws (the
      // battle's own stream; only this hall draws it), never more than SWARM_MAX of his up at once
      e.swarmT = 0;
      const up = (w.enemies || []).filter((o) => o.swarm === e.id && o.hp > 0 && !o.dead).length, n = Math.min(2, SWARM_MAX - up), cells = battle ? battle.cells : [], came = [];
      for (let i = 0; i < n && cells.length; i++) {
        let best = null, bd = -1;
        for (let t = 0; t < 4; t++) { const c = cells[(rng() * cells.length) | 0], d = hypot(c[0] + 0.5 - e.x, c[1] + 0.5 - e.y); if (d > bd && isWalkable(w, c[0] + 0.5, c[1] + 0.5)) { bd = d; best = c; } }
        if (!best) continue;
        const u = foe(w, esc[i % esc.length], e.lvl, best[0] + 0.5, best[1] + 0.5, tough, false, F); u.swarm = e.id; came.push({ id: u.id, x: u.x, y: u.y });
      }
      if (n > 0) bus.emit('bossSwarm', { id: e.boss, by: e.id, x: e.x, y: e.y, n, reached: came });
    } else if (B.mech === 'chutes' && battle && (e.chuteT += dt) >= CHUTE_S) {
      // the whistle: a load down the old chutes onto a cross chalked under each of the party standing (tells, landing in
      // CHUTE_WIND s: chuteTells)
      e.chuteT = 0;
      if (!battle.tells) { battle.tells = []; battle.tellN = 0; }
      const at = state.party.map((m, i) => (alive(m) ? (i ? [m.x, m.y] : [state.player.x, state.player.y]) : null)).filter(Boolean);
      for (const [x, y] of at) {
        const t = { id: ++battle.tellN, kind: 'load', x, y, r: CHUTE_R, from: state.t, at: state.t + CHUTE_WIND, hurt: CHUTE_HURT, by: e.id };
        battle.tells.push(t); bus.emit('tell', { id: t.id, kind: t.kind, x, y, r: t.r, dir: null, arc: null, wind: CHUTE_WIND });
      }
      e.atkN = (e.atkN || 0) + 1; e.atkKind = 'heavy';            // (he blows: his heavy clip as the whistle goes)
      bus.emit('bossChutes', { id: e.boss, by: e.id, x: e.x, y: e.y, n: at.length });
    } else if (B.mech === 'scales' && battle && (e.scalesT += dt) >= SCALES_S) {
      // he weighs them: the heaviest pays most (whoever has the most life left, as it stands)
      e.scalesT = 0;
      let top = null, ti = -1; state.party.forEach((m, i) => { if (alive(m) && (!top || m.hp > top.hp)) { top = m; ti = i; } });
      if (top) {
        const a = ti ? top : state.player;
        tellAt2(e, 'scales', a.x, a.y, SCALES_R, SCALES_WIND, SCALES_HURT);
        e.atkN = (e.atkN || 0) + 1; e.atkKind = 'heavy';
        bus.emit('bossScales', { id: e.boss, by: e.id, tid: top.id, x: a.x, y: a.y });
      }
    } else if (B.mech === 'anvil' && battle) {
      // he works: at his anvil ANVIL_T s, struck hard enough the piece is spoiled; else one of his wights rises re-armed
      if (e.forging > 0) {
        if ((e.forging -= dt) <= 0) {
          e.forging = 0;
          const spoiled = e.forgeHp - e.hp >= e.maxHp * ANVIL_SPOIL;
          if (!spoiled) { const [x, y] = onFloor(w, e.x + 1.3, e.y + 0.8, e.x, e.y), u = foe(w, esc[0], e.lvl, x, y, tough, false, F); bus.emit('bossAnvil', { id: e.boss, by: e.id, tid: u.id, x: u.x, y: u.y }); }
          else bus.emit('bossAnvil', { id: e.boss, by: e.id, tid: null, x: e.x, y: e.y, spoiled: true });
        }
      } else if ((e.anvilT += dt) >= ANVIL_S) { e.anvilT = 0; e.forging = ANVIL_T; e.forgeHp = e.hp; e.atkN = (e.atkN || 0) + 1; e.atkKind = 'heavy'; bus.emit('bossForge', { id: e.boss, by: e.id, x: e.x, y: e.y, t: ANVIL_T }); }
    } else if (B.mech === 'flee' && battle && !e.fled && e.hp > 0 && e.hp <= e.maxHp * FLEE_AT) {
      // he runs (world doc v1.53: "the company never catches him"): gone from the hall, as good as fallen for the story
      e.fled = true;
      bus.emit('bossFled', { id: e.boss, x: e.x, y: e.y });
      e.hp = 0; e.dead = DEATH_T; reward(e); if (focusId === e.id) focusId = 0;
    } else if (B.mech === 'tide' && battle) {
      // the tide (v1.150): told, then in over the hall's edge for TIDE_T s, the drowned in it mending, then out again
      if (e.tideIn > 0) {
        for (const o of w.enemies || []) if (o.undead && o.hp > 0 && !o.dead && o.hp < o.maxHp && hazardAt(battle, o.x, o.y) === 'water') {
          o.mend = (o.mend || 0) + o.maxHp * TIDE_MEND * dt; const n = Math.floor(o.mend); if (n > 0) { o.mend -= n; o.hp = Math.min(o.maxHp, o.hp + n); }
        }
        if ((e.tideIn -= dt) <= 0) { e.tideIn = 0; battle.flood = 0; bus.emit('bossFlood', { id: e.boss, by: e.id, level: 0, x: e.x, y: e.y }); }
      } else if ((e.tideT += dt) >= TIDE_S) {
        e.tideT = 0; e.tideTold = false; e.tideIn = TIDE_T;
        if (!battle.edge) { battle.edge = edgeDistances(battle.cells); let deep = 1; for (const d of battle.edge.values()) if (d > deep) deep = d; battle.floodStep = Math.max(1, Math.round(deep * FLOOD_STEP)); }
        battle.flood = TIDE_LEVEL;
        bus.emit('bossFlood', { id: e.boss, by: e.id, level: battle.flood, x: e.x, y: e.y });
      } else if (!e.tideTold && e.tideT >= TIDE_S - TIDE_WARN) { e.tideTold = true; bus.emit('bossTide', { id: e.boss, by: e.id, x: e.x, y: e.y, coming: true }); }
    } else if (B.mech === 'boarding' && battle) {
      // boarding (v1.151): every BOARD_S s he calls BOARD_LINES grapples, each told BOARD_WIND s ahead as a line from the
      // hall's edge to where it lands ('tell' kind 'grapple': x, y its edge end, r its length, dir, lane); at its landing
      // BOARD_N of his escort swing in, unless one of the company stands within BOARD_R of it, which cuts the line; never
      // more than BOARD_MAX of his boarders up ('bossBoard' { id, by, x, y, cut, n, reached })
      for (const g of e.boards) {
        if (g.done || state.t < g.at) continue;
        g.done = true; if (g.tell) g.tell.done = true;
        const cut = state.party.some((m, i) => alive(m) && hypot((i ? m.x : state.player.x) - g.x, (i ? m.y : state.player.y) - g.y) <= BOARD_R);
        const up = (w.enemies || []).filter((o) => o.board === e.id && o.hp > 0 && !o.dead).length, n = cut || !(e.hp > 0) ? 0 : Math.max(0, Math.min(BOARD_N, BOARD_MAX - up)), came = [];
        for (let i = 0; i < n; i++) { const [x, y] = onFloor(w, g.x + (i ? 0.9 : -0.9), g.y + (i ? 0.5 : -0.5), g.x, g.y), u = foe(w, esc[i % esc.length], e.lvl, x, y, tough, false, F); u.board = e.id; came.push({ id: u.id, x: u.x, y: u.y }); }
        bus.emit('tellLand', { id: g.id, kind: 'grapple', x: g.ox, y: g.oy, r: g.len, dir: g.dir, arc: null, lane: BOARD_LANE, hit: 0 });
        bus.emit('bossBoard', { id: e.boss, by: e.id, x: g.x, y: g.y, cut, n, reached: came });
      }
      if (e.boards.some((g) => g.done)) e.boards = e.boards.filter((g) => !g.done);
      if ((e.boardT += dt) >= BOARD_S) {
        e.boardT = 0;
        const at = state.party.map((m, i) => (alive(m) ? (i ? [m.x, m.y] : [state.player.x, state.player.y]) : null)).filter(Boolean), cells = battle.cells || [];
        if (at.length && cells.length) {
          const cx = at.reduce((a, q) => a + q[0], 0) / at.length, cy = at.reduce((a, q) => a + q[1], 0) / at.length;
          if (!battle.boardEdge) { battle.boardEdge = []; for (const [k, d] of edgeDistances(cells)) if (d === 1) battle.boardEdge.push(k.split(',').map(Number)); }
          let n = 0;
          for (let l = 0; l < BOARD_LINES; l++) {
            // where it lands: a hall cell about BOARD_AT from the company's middle, the nearest to that of six draws
            let land = null, ld = Infinity;
            for (let t = 0; t < 6; t++) { const c = cells[(rng() * cells.length) | 0], x = c[0] + 0.5, y = c[1] + 0.5, d = Math.abs(hypot(x - cx, y - cy) - BOARD_AT); if (d < ld && isWalkable(w, x, y)) { ld = d; land = [x, y]; } }
            if (!land) continue;
            // where it's thrown from: the hall's edge nearest the landing, at least BOARD_MIN off
            let from = null, fd = Infinity;
            for (const [x, y] of battle.boardEdge) { const d = hypot(x + 0.5 - land[0], y + 0.5 - land[1]); if (d >= BOARD_MIN && d < fd) { fd = d; from = [x + 0.5, y + 0.5]; } }
            if (!from) continue;
            if (!battle.tells) { battle.tells = []; battle.tellN = 0; }
            const g = { id: ++battle.tellN, x: land[0], y: land[1], ox: from[0], oy: from[1], len: fd, dir: atan2(land[1] - from[1], land[0] - from[0]), at: state.t + BOARD_WIND, done: false };
            e.boards.push(g); n++;
            // (its landing drawn as the hall's tells are, a circle filling as it winds: hybrid.js tellsOf; roomTells leaves it be)
            battle.tells.push(g.tell = { id: g.id, kind: 'board', x: g.x, y: g.y, r: BOARD_R, from: state.t, at: g.at, hurt: 0, by: e.id, done: false });
            bus.emit('tell', { id: g.id, kind: 'grapple', x: g.ox, y: g.oy, r: g.len, dir: g.dir, arc: null, lane: BOARD_LANE, wind: BOARD_WIND, land: { x: g.x, y: g.y, r: BOARD_R } });
          }
          if (n) { e.atkN = (e.atkN || 0) + 1; e.atkKind = 'heavy'; bus.emit('bossBoarding', { id: e.boss, by: e.id, x: e.x, y: e.y, n }); }
        }
      }
    } else if (B.mech === 'shieldwall' && battle) {
      // his wall (v1.154): every WALL_S s up to WALL_N of his legionaries (the standing, then new ones) take a line WALL_OUT
      // in front of him across the way to the company's middle, WALL_GAP apart, for WALL_T s (the AI below holds them
      // there); while two stand unheld his front is covered (shieldK)
      if (e.wallUp > 0 && (e.wallUp -= dt) <= 0) { e.wallUp = 0; for (const o of w.enemies || []) if (o.wallOf === e.id) o.wallAt = null; }
      if ((e.wallT += dt) >= WALL_S) {
        e.wallT = 0;
        const at = state.party.map((m, i) => (alive(m) ? (i ? [m.x, m.y] : [state.player.x, state.player.y]) : null)).filter(Boolean);
        if (at.length) {
          const cx = at.reduce((a, q) => a + q[0], 0) / at.length, cy = at.reduce((a, q) => a + q[1], 0) / at.length, d = hypot(cx - e.x, cy - e.y) || 1, nx = (cx - e.x) / d, ny = (cy - e.y) / d;
          const mine = (w.enemies || []).filter((o) => o.wallOf === e.id && o.hp > 0 && !o.dead), reached = [];
          for (let i = 0; i < WALL_N; i++) {
            const off = (i - (WALL_N - 1) / 2) * WALL_GAP, [sx, sy] = onFloor(w, e.x + nx * WALL_OUT - ny * off, e.y + ny * WALL_OUT + nx * off, e.x, e.y);
            let o = mine[i];
            if (!o) { o = foe(w, 'legionary', e.lvl, ...onFloor(w, e.x - nx + (i - 1) * 0.9, e.y - ny + (i - 1) * 0.9, e.x, e.y), tough, false, F); o.wallOf = e.id; }
            o.wallAt = { x: sx, y: sy, fx: nx, fy: ny }; reached.push({ id: o.id, x: sx, y: sy });
          }
          e.wallUp = WALL_T; e.atkN = (e.atkN || 0) + 1; e.atkKind = 'heavy';
          bus.emit('bossWall', { id: e.boss, by: e.id, x: e.x, y: e.y, n: reached.length, reached, dir: atan2(ny, nx) });
        }
      }
    } else if (B.mech === 'canticle' && battle) {
      // the Canticle (v1.154): he sings CANT_T s, standing still, a ring going out from him; hurt CANT_BREAK of his life in
      // it and it breaks, else up to CANT_N of the hall's fallen stand up as his; at SPARE_AT he sits down (his fall)
      if (!e.fled && e.hp > 0 && e.hp <= e.maxHp * SPARE_AT) {
        e.fled = true; e.spared = true; e.singing = 0;
        if (e.song) e.song.done = true;
        bus.emit('bossSpared', { id: e.boss, x: e.x, y: e.y });
        e.hp = 0; e.dead = DEATH_T; reward(e); if (focusId === e.id) focusId = 0;
      } else if (e.singing > 0) {
        if (e.songHp - e.hp >= e.maxHp * CANT_BREAK) { e.singing = 0; if (e.song) e.song.done = true; bus.emit('bossCanticle', { id: e.boss, by: e.id, x: e.x, y: e.y, broken: true, reached: [] }); }
        else if ((e.singing -= dt) <= 0) {
          e.singing = 0; if (e.song) e.song.done = true;
          const reached = [];
          for (let i = 0; i < CANT_N && battle.fell && battle.fell.length; i++) {
            const f = battle.fell.pop(), [x, y] = onFloor(w, f.x, f.y, e.x, e.y), u = foe(w, f.kind, e.lvl, x, y, tough, f.elite, F); u.issued = true; reached.push({ id: u.id, x: u.x, y: u.y });
          }
          bus.emit('bossCanticle', { id: e.boss, by: e.id, x: e.x, y: e.y, broken: false, reached });
        }
      } else if ((e.cantT += dt) >= CANT_S) {
        e.cantT = 0; e.singing = CANT_T; e.songHp = e.hp;
        if (!battle.tells) { battle.tells = []; battle.tellN = 0; }
        // (its ring drawn as the hall's tells are, filling as he sings: hybrid.js tellsOf; roomTells leaves it be)
        battle.tells.push(e.song = { id: ++battle.tellN, kind: 'canticle', x: e.x, y: e.y, r: CANT_R, from: state.t, at: state.t + CANT_T, hurt: 0, by: e.id, done: false });
        bus.emit('tell', { id: e.song.id, kind: 'canticle', x: e.x, y: e.y, r: CANT_R, dir: null, arc: null, wind: CANT_T });
        bus.emit('bossSing', { id: e.boss, by: e.id, x: e.x, y: e.y, t: CANT_T });
      }
    } else if (B.mech === 'mark' && battle) {
      // the Clerk's tally (v1.167): told on whoever has the most HP left MARK_WARN s before, then marked MARK_T s
      if (e.markOn !== null && state.t >= e.markEnd) markOff(e);
      e.markT += dt;
      if (e.markTold === null && e.markT >= MARK_S - MARK_WARN) {
        let top = null; for (const m of state.party) if (alive(m) && (!top || m.hp > top.hp)) top = m;
        if (top) { e.markTold = top.id; bus.emit('bossMark', { id: e.boss, by: e.id, tid: top.id, x: top.x, y: top.y, coming: true, wind: MARK_WARN }); }
      }
      if (e.markT >= MARK_S) {
        e.markT = 0;
        const m = e.markTold !== null ? state.party.find((q) => q.id === e.markTold) : null; e.markTold = null;
        if (m && alive(m)) {
          if (e.markOn !== null) markOff(e);
          m.clerkUntil = state.t + MARK_T; e.markOn = m.id; e.markEnd = state.t + MARK_T; e.atkN = (e.atkN || 0) + 1; e.atkKind = 'heavy';
          bus.emit('bossMark', { id: e.boss, by: e.id, tid: m.id, x: m.x, y: m.y, landed: true, t: MARK_T, k: MARK_K });
        }
      }
    } else if (B.mech === 'beads' && battle) {
      // the Tally's count (G4): a bead told BEAD_WARN s before it slides, then one of his clerks out of the frame's foot
      e.beadT += dt;
      const [fx, fy] = frameFoot(w, e);
      if (!e.beadTold && e.beadT >= BEAD_S - BEAD_WARN) { e.beadTold = true; bus.emit('bossBeads', { id: e.boss, by: e.id, x: fx, y: fy, coming: true, wind: BEAD_WARN, n: e.beads }); }
      if (e.beadT >= BEAD_S) {
        e.beadT = 0; e.beadTold = false; e.beads++;
        const up = (w.enemies || []).filter((o) => o.bead === e.id && o.hp > 0 && !o.dead).length;
        let u = null;
        if (up < BEAD_MAX) { const [x, y] = onFloor(w, fx, fy, e.x, e.y); u = foe(w, 'tallyman', e.lvl, x, y, tough, false, F); u.bead = e.id; }
        e.atkN = (e.atkN || 0) + 1; e.atkKind = 'heavy';
        bus.emit('bossBeads', { id: e.boss, by: e.id, x: fx, y: fy, landed: true, tid: u ? u.id : null, n: e.beads });
      }
    } else if (B.mech === 'roots' && battle && (e.rootsT += dt) >= ROOTS_S) {
      // the Warden's roots (G5): rings of marked ground on the company's feet, made up to ROOTS_N about the hall, told
      // ROOTS_WIND s; then whoever's still in one is rooted ROOTS_T s (roomTells)
      e.rootsT = 0;
      const at = state.party.map((m, i) => (alive(m) ? (i ? [m.x, m.y] : [state.player.x, state.player.y]) : null)).filter(Boolean).slice(0, ROOTS_N), cells = battle.cells || [];
      for (let i = at.length; i < ROOTS_N && cells.length; i++) { const c = cells[Math.floor(rng() * cells.length)]; at.push([c[0] + 0.5, c[1] + 0.5]); }
      if (!battle.tells) { battle.tells = []; battle.tellN = 0; }
      const rings = [];
      for (const [x, y] of at) {
        const t = { id: ++battle.tellN, kind: 'roots', x, y, r: ROOTS_R, from: state.t, at: state.t + ROOTS_WIND, hurt: 0, root: ROOTS_T, by: e.id };
        battle.tells.push(t); bus.emit('tell', { id: t.id, kind: 'roots', x, y, r: ROOTS_R, dir: null, arc: null, wind: ROOTS_WIND }); rings.push({ x, y, r: ROOTS_R });
      }
      e.atkN = (e.atkN || 0) + 1; e.atkKind = 'heavy';
      bus.emit('bossRoots', { id: e.boss, by: e.id, x: e.x, y: e.y, coming: true, wind: ROOTS_WIND, rings });
    } else if (B.mech === 'arrears' && battle) {
      // the Tithe-Reeve's arrears (G5): a shield for each soul-cage shut; one of the company standing at a cage CAGE_OPEN s
      // opens it
      if (!battle.cages) {
        battle.cages = [];
        for (const [k, v] of w.props || []) { if (v !== 'soul_cage') continue; const c = w.level && w.level.cells.get(k); if (!c || c.room !== battle.room) continue; const [x, y] = k.split(',').map(Number); battle.cages.push({ x: x + 0.5, y: y + 0.5 }); }
        if (!battle.cages.length) { const edge = [...edgeDistances(battle.cells || [])].filter(([, d]) => d === 2).map(([k]) => k.split(',').map(Number)); for (let i = 0; i < CAGES_N && edge.length; i++) { const c = edge[Math.floor((i + 0.5) * edge.length / CAGES_N)]; battle.cages.push({ x: c[0] + 0.5, y: c[1] + 0.5 }); } }
        battle.cages = battle.cages.slice(0, CAGES_N);
        for (const c of battle.cages) { c.open = false; c.held = 0; const [sx, sy] = onFloor(w, c.x, c.y, e.x, e.y); const d = hypot(sx - c.x, sy - c.y); c.sx = sx; c.sy = sy; if (d < 0.6) { c.sx = c.x; c.sy = c.y; } }
        bus.emit('bossCage', { id: e.boss, by: e.id, x: e.x, y: e.y, cages: battle.cages.map((c) => ({ x: c.x, y: c.y })), left: battle.cages.length });
      }
      for (const c of battle.cages) {
        if (c.open) continue;
        const near = state.party.some((m, i) => { if (!alive(m)) return false; const a = i ? m : state.player; return hypot(a.x - c.x, a.y - c.y) <= CAGE_AT; });
        c.held = near ? c.held + dt : 0;
        if (c.held >= CAGE_OPEN) { c.open = true; const left = battle.cages.filter((q) => !q.open).length; bus.emit('bossCage', { id: e.boss, by: e.id, x: c.x, y: c.y, opened: true, left }); }
      }
      e.shields = battle.cages.filter((c) => !c.open).length;
    } else if (B.mech === 'verse' && battle) {
      vesselMech(e, w, dt, F, tough);                                 // (T3: the finale's four phases)
    } else if (B.mech === 'standing' && battle) {
      // the guard-lamp (H4): Brother Cobb's key brings the chain down, told; its fallen guard stand up again; down, the
      // Praetorians within LAMP_GUARD_R shield it
      e.lampT += dt;
      if (e.hung && !e.lampTold && e.lampT >= LAMP_KEY_S - LAMP_WARN) lampTell(e, 'key');
      if (e.hung && e.lampTold && state.t >= e.lampDue) { e.hung = false; e.body = 0.5; bus.emit('bossLampDown', { id: e.boss, by: e.id, x: e.x, y: e.y, landed: true, cobb: battle.cobb || null }); }
      for (const o of w.enemies) if (o.lying && state.t >= o.riseAt) {
        o.lying = false; o.dead = 0; o.hp = o.maxHp; o.spawn = 0.5; o.cd = 0.6 + rng() * 0.4; o.moving = false;
        bus.emit('bossStanding', { id: e.boss, by: e.id, eid: o.id, x: o.x, y: o.y, landed: true });
      }
      const ids = e.hung ? [] : w.enemies.filter((o) => o.kind === 'praetorian' && o.hp > 0 && !o.dead && !(o.spawn > 0) && hypot(o.x - e.x, o.y - e.y) <= LAMP_GUARD_R).map((o) => o.id);
      if (ids.length !== e.shieldBy.length || ids.some((id, i) => id !== e.shieldBy[i])) bus.emit('bossShield', { id: e.boss, by: e.id, x: e.x, y: e.y, ids });
      e.shieldBy = ids;
    } else if (B.mech === 'attention' && battle) {
      // the Glass Legate's attention (H4): the hall's middle third told, then every foe on it but him rooted and unhurt
      e.attnT += dt;
      if (e.attnOn && state.t >= e.attnEnd) { bus.emit('bossAttention', { id: e.boss, by: e.id, x: e.x, y: e.y, ended: true, rooted: e.attnOn }); e.attnOn = null; }
      if (!e.attnTold && e.attnT >= ATTN_S - ATTN_WARN) { e.attnTold = attnGround(); bus.emit('bossAttention', { id: e.boss, by: e.id, x: e.x, y: e.y, coming: true, wind: ATTN_WARN, hold: ATTN_T, ground: e.attnTold }); }
      if (e.attnT >= ATTN_S) {
        const g = e.attnTold || attnGround(); e.attnT = 0; e.attnTold = null;
        // his guard out of the frozen ranks onto the ground, two a call while fewer than ATTN_MAX of them stand
        const mine = w.enemies.filter((o) => o.kind === 'praetorian' && o.hp > 0 && !o.dead).length, called = [];
        for (let i = 0; i < Math.min(ATTN_N, ATTN_MAX - mine); i++) {
          const cx = (g.x0 + g.x1) / 2, cy = (g.y0 + g.y1) / 2, [x, y] = onFloor(w, cx + (i ? 1.8 : -1.8), cy + (i ? 1 : -1), cx, cy);
          const u = foe(w, 'praetorian', e.lvl, x, y, tough, false, F); u.attnOf = e.id; u.spawn = 0; called.push({ id: u.id, x: u.x, y: u.y });
        }
        const on = w.enemies.filter((o) => o !== e && o.hp > 0 && !o.dead && !o.rival && !(o.spawn > 0) && o.x >= g.x0 && o.x < g.x1 && o.y >= g.y0 && o.y < g.y1);
        for (const o of on) { o.attnUntil = state.t + ATTN_T; o.rooted = Math.max(o.rooted || 0, ATTN_T); o.moving = false; }
        e.attnOn = on.map((o) => o.id); e.attnEnd = state.t + ATTN_T; e.atkN = (e.atkN || 0) + 1; e.atkKind = 'heavy';
        bus.emit('bossAttention', { id: e.boss, by: e.id, x: e.x, y: e.y, landed: true, ground: g, rooted: e.attnOn, called });
      }
    } else if (B.mech === 'choir' && battle) {
      // the Glass Prior's choir (H3): CHOIR_N of the still rows told CHOIR_WARN s before he wakes them, then each steps out
      // of its glass as a glass-touched; once all are woken, nothing more
      const C = choirOf(w), still = C.filter((c) => !c.woke);
      if (still.length) {
        e.choirT += dt;
        if (!still.some((c) => c.told) && e.choirT >= CHOIR_S - CHOIR_WARN) {
          const pick = still.slice().sort((a, b) => hypot(a.x - e.x, a.y - e.y) - hypot(b.x - e.x, b.y - e.y)).slice(0, CHOIR_N);
          if (!battle.tells) { battle.tells = []; battle.tellN = 0; }
          for (const c of pick) {
            c.told = true;
            battle.tells.push(c.tell = { id: ++battle.tellN, kind: 'choir', x: c.x, y: c.y, r: 1, from: state.t, at: state.t + CHOIR_WARN, hurt: 0, by: e.id, done: false });
            bus.emit('tell', { id: c.tell.id, kind: 'choir', x: c.x, y: c.y, r: 1, dir: null, arc: null, wind: CHOIR_WARN });
          }
          bus.emit('bossChoir', { id: e.boss, by: e.id, x: e.x, y: e.y, coming: true, wind: CHOIR_WARN, wake: pick.map((c) => ({ x: c.x, y: c.y, key: c.key })), left: still.length - pick.length });
        }
        if (e.choirT >= CHOIR_S) {
          e.choirT = 0;
          const wake = [], g = battle.grid;
          for (const c of still) {
            if (!c.told) continue;
            c.told = false; c.woke = true; if (c.tell) c.tell.done = true;
            if (w.props.get(c.key) === 'fused_pilgrim') w.props.delete(c.key);
            const tx = Math.floor(c.x), ty = Math.floor(c.y), j = (ty - g.y0) * g.gw + (tx - g.x0);
            if (tx >= g.x0 && ty >= g.y0 && tx - g.x0 < g.gw && ty - g.y0 < g.gh && isWalkable(w, c.x, c.y)) g.walk[j] = 1;   // (its tile open ground now: the fight's flow fields again)
            const [x, y] = onFloor(w, c.x, c.y, e.x, e.y), u = foe(w, 'glasstouched', e.lvl, x, y, tough, false, F); u.choir = e.id;
            wake.push({ x: c.x, y: c.y, key: c.key, eid: u.id });
          }
          battle.fields.clear();
          if (wake.length) { e.atkN = (e.atkN || 0) + 1; e.atkKind = 'heavy'; bus.emit('bossChoir', { id: e.boss, by: e.id, x: e.x, y: e.y, landed: true, wake, left: C.filter((c) => !c.woke).length }); }
        }
      }
    } else if (B.mech === 'cornice' && battle && (e.corniceT += dt) >= CORNICE_S) {
      // the rearguard's cornice (H2): CORNICE_N stretches of the ledge's open edge marked, the first under whoever stands
      // nearest it when someone's near, told CORNICE_WIND s; then whoever's on one is knocked down (roomTells)
      e.corniceT = 0;
      const spans = corniceSpans(w);
      if (spans.length) {
        if (!battle.tells) { battle.tells = []; battle.tellN = 0; }
        const V = { id: e.boss, by: e.id, x: e.x, y: e.y, left: spans.length, tids: [], spans };
        for (const S of spans) {
          const along = S.x1 - S.x0 >= S.y1 - S.y0, x = along ? S.x0 : (S.x0 + S.x1) / 2, y = along ? (S.y0 + S.y1) / 2 : S.y0, dir = along ? 0 : Math.PI / 2;
          const t = { id: ++battle.tellN, kind: 'cornice', x, y, r: along ? S.x1 - S.x0 : S.y1 - S.y0, dir, lane: along ? S.y1 - S.y0 : S.x1 - S.x0, span: S, from: state.t, at: state.t + CORNICE_WIND, hurt: CORNICE_HURT, knock: CORNICE_DOWN, volley: V, by: e.id };
          battle.tells.push(t); bus.emit('tell', { id: t.id, kind: 'cornice', x, y, r: t.r, dir, arc: null, lane: t.lane, wind: CORNICE_WIND });
        }
        e.atkN = (e.atkN || 0) + 1; e.atkKind = 'heavy';
        bus.emit('bossCornice', { id: e.boss, by: e.id, x: e.x, y: e.y, coming: true, wind: CORNICE_WIND, spans });
      }
    } else if (B.mech === 'vents' && battle && (e.ventsT += dt) >= VENTS_S) {
      // the floor glows where the slag will vent: under each of the company, and VENTS_MORE more about the hall
      e.ventsT = 0;
      const at = state.party.map((m, i) => (alive(m) ? (i ? [m.x, m.y] : [state.player.x, state.player.y]) : null)).filter(Boolean), cells = battle.cells || [];
      for (let i = 0; i < VENTS_MORE && cells.length; i++) { const c = cells[Math.floor(rng() * cells.length)]; at.push([c[0] + 0.5, c[1] + 0.5]); }
      for (const [x, y] of at) tellAt2(e, 'vent', x, y, VENTS_R, VENTS_WIND, VENTS_HURT);
      e.atkN = (e.atkN || 0) + 1; e.atkKind = 'heavy';
      bus.emit('bossVents', { id: e.boss, by: e.id, x: e.x, y: e.y, n: at.length });
    } else if (B.mech === 'mud' && battle && (e.mudT += dt) >= MUD_S) {
      // he stamps: mud comes up under each of the party standing (hazards.js), for MUD_T s
      e.mudT = 0;
      const at = state.party.map((m, i) => (alive(m) ? (i ? [m.x, m.y] : [state.player.x, state.player.y]) : null)).filter(Boolean);
      for (const [x, y] of at) battle.hazards.push({ kind: 'mud', x, y, r: MUD_R, from: state.t, until: state.t + MUD_T });
      bus.emit('bossMud', { id: e.boss, by: e.id, x: e.x, y: e.y, n: at.length, reached: at.map(([x, y]) => ({ id: null, x, y })) });
    } else if (B.mech === 'issue' && battle && (e.issueT += dt) >= ISSUE_S) {
      // he issues (GDD §17 v1.54; world doc §3.1: "the most broken of his ranks stands up whole, re-armed from his
      // racks"): the last of his ranks to fall stands up whole where it fell; none down, the most hurt living one (not
      // himself) is made whole. (Only the living, before v1.54: his escort was down by 9 s, his first issue due at 10,
      // and it never once fired.) One he stood up pays nothing when it falls again (reward: `issued`).
      e.issueT = 0;
      const f = battle.fell && battle.fell.pop();
      if (f) {
        const [x, y] = onFloor(w, f.x, f.y, e.x, e.y), u = foe(w, f.kind, e.lvl, x, y, tough, f.elite, F); u.issued = true;
        bus.emit('bossIssue', { id: e.boss, by: e.id, tid: u.id, x: u.x, y: u.y, raised: true });
      } else {
        let worst = null; for (const o of w.enemies || []) if (o !== e && !o.boss && o.hp > 0 && !o.dead && !(o.spawn > 0) && o.hp < o.maxHp && (!worst || o.hp / o.maxHp < worst.hp / worst.maxHp)) worst = o;
        if (worst) { worst.hp = worst.maxHp; bus.emit('bossIssue', { id: e.boss, by: e.id, tid: worst.id, x: worst.x, y: worst.y }); }
      }
    } else if (B.mech === 'sluice' && battle && (e.sluiceT += dt) >= SLUICE_S) {
      // he opens the sluice: a strip of sick water across the hall through the party's middle, along x, then along y
      e.sluiceT = 0; e.sluiceN++;
      const up = state.party.map((m, i) => (alive(m) ? (i ? [m.x, m.y] : [state.player.x, state.player.y]) : null)).filter(Boolean);
      if (up.length) {
        const cx = up.reduce((a, q) => a + q[0], 0) / up.length, cy = up.reduce((a, q) => a + q[1], 0) / up.length, alongX = e.sluiceN % 2 === 1;
        let n = 0;
        for (let t = -SLUICE_L; t <= SLUICE_L; t += 2.2) {
          const x = alongX ? cx + t : cx, y = alongX ? cy : cy + t;
          if (isWalkable(w, x, y) && roomAt(w, x, y) === battle.room) { battle.hazards.push({ kind: 'sluice', x, y, r: SLUICE_R, from: state.t, until: state.t + SLUICE_T }); n++; }
        }
        bus.emit('bossSluice', { id: e.boss, x: e.x, y: e.y, n });
      }
    } else if (B.mech === 'cage') {
      // his lantern-cage, while it's lit: he mends (in whole points, as blows land)
      const c = e.cage && (w.enemies || []).find((o) => o.id === e.cage && o.hp > 0 && !o.dead);
      if (c && e.hp < e.maxHp) { e.mend += e.maxHp * CAGE_MEND * dt; const n = Math.floor(e.mend); if (n > 0) { e.mend -= n; e.hp = Math.min(e.maxHp, e.hp + n); } }
    } else if (B.mech === 'vespers' && battle) {
      // the Choir's cantors sing: while one stands the hall's Ashbound mend; too few, and another stands up out of the stalls
      const singers = (w.enemies || []).filter((o) => o.singer === e.id && o.hp > 0 && !o.dead && !(o.spawn > 0)).length;
      if (singers) for (const o of w.enemies) if (o.undead && o.hp > 0 && !o.dead && o.hp < o.maxHp) {
        o.mend = (o.mend || 0) + o.maxHp * VESPERS_MEND * dt; const n = Math.floor(o.mend); if (n > 0) { o.mend -= n; o.hp = Math.min(o.maxHp, o.hp + n); }
      }
      if (singers < 2 && (e.vesT += dt) >= VESPERS_S) {
        e.vesT = 0;
        const cells = battle.cells; let best = null, bd = -1;
        for (let t = 0; t < 4 && cells.length; t++) { const c = cells[(rng() * cells.length) | 0], d = hypot(c[0] + 0.5 - state.player.x, c[1] + 0.5 - state.player.y); if (d > bd && isWalkable(w, c[0] + 0.5, c[1] + 0.5)) { bd = d; best = c; } }
        if (best) { const u = foe(w, 'cantor', e.lvl, best[0] + 0.5, best[1] + 0.5, tough, false, F); u.singer = e.id; bus.emit('bossVespers', { id: e.boss, by: e.id, tid: u.id, x: u.x, y: u.y }); }
      } else if (singers >= 2) e.vesT = 0;
    } else if (B.mech === 'bells' && battle && (e.bellT += dt) >= BELL_S) {
      // a bell: the water comes a tile further in from the walls (hazards.js), to FLOOD_MAX
      e.bellT = 0;
      if (!battle.edge) { battle.edge = edgeDistances(battle.cells); let deep = 1; for (const d of battle.edge.values()) if (d > deep) deep = d; battle.floodStep = Math.max(1, Math.round(deep * FLOOD_STEP)); }   // (a bell's worth: a share of the way to the middle)
      if (battle.flood < FLOOD_MAX) battle.flood++;
      bus.emit('bossFlood', { id: e.boss, by: e.id, level: battle.flood, x: e.x, y: e.y });
    }
  }

  // ── the step ────────────────────────────────────────────────────────────────
  function step(dt) {
    stepN++;
    const w = getWorld(), p = state.player, H = hero();
    p.steer = (p.steer ?? 1e9) + dt;
    ensureRuntime(w, dt);
    // (a PROTOTYPE, arpg.js) the stick pushed away from the hero's swing (or its target left far out of reach) cuts it
    if (heroSwing && !heroSwing.done && p.want) { const S = heroSwing, t = S.tgt; if (!swingHeld(p.want.x, p.want.y, t.x - p.x, t.y - p.y, hypot(t.x - p.x, t.y - p.y) - (t.body || 0) - S.range - 0.25)) cutSwing(H, S); }
    // last tick's positions, so the renderer can interpolate every unit between 20 Hz steps
    for (const m of battle && battle.ring ? battle.ring.all : battle && battle.side ? battle.side : state.party) { m.px = m.x; m.py = m.y; }   // (the Ring: its companies' too; a stand: its allies)
    for (const e of w.enemies || []) { e.px = e.x; e.py = e.y; }
    for (const b of w.projectiles || []) { b.px = b.x; b.py = b.y; }
    const inDungeon = w.kind === 'dungeon', onLand = w.kind === 'overland';
    { const L = battle && leadCtl ? steered() : null; if (L && roomAt(w, L.x, L.y) !== battle.room) carryOut(w, L); }   // (your hero Downed, the one you steer walked out)
    const room = inDungeon || (onLand && battle) ? roomAt(w, p.x, p.y) : -1;
    if (battle && room !== battle.room) endBattle(w, 'left');
    // (a hall where a found companion still waits, his captor fallen, is quiet: the Company left him there
    // (npcs.js placeFound); and for the rest of the visit once he's walked out of it with you)
    const R = raidRun();
    // (a boss away no longer empties his room: it fights on with the floor's own foes till he's back, v1.117)
    const waiting = R ? R.won.has(`${w.depth || 0}:${room}`) : hallHere(w, room) && (w.freedHall === room || (w.npcs || []).some((n) => n.found && (state.bosses || {})[n.boss]));
    if (!battle && inDungeon && !w.arena && room >= 0 && w.level.entrance && room !== w.level.entrance.id && alive(H) && !waiting) startBattle(w, room);   // (the Bowl's sand: only a bout, bowl.js)
    if (!battle && onLand && alive(H)) {                            // a spawn point on the overland: within its reach and full (camps.js)
      const list = campsOf(w.region), h = campNear(list, p.x, p.y, 'reach');
      if (h && ringHere(h.c)) onRingReach(h.c, h.i);                 // (the old stones in a window: the Kingstone stands there, core.js ringIn)
      else if (h && campUp(state, h.c)) startCamp(w, h.c, h.i);
    }
    // (the owner, 2026-11-15: "The region boss wont show even if it is time if i am already fighting the stone giant NPCs, i have
    // to exit the ring for the boss to show"): the hour comes while the company fights the old stones' golems: they go back
    // into the stones and the Kingstone stands up among the company, its fight begun where it stands (core.js ringReach)
    if (battle && battle.camp && !battle.ring && onLand && alive(H) && H.level >= (ringByCamp(battle.camp.id) || RING).minLevel && ringHere(battle.camp)) {   // (under its level, 10 or 25: the camp's own fight goes on)
      const c = battle.camp, i = campsOf(w.region).indexOf(c); endBattle(w, 'ring'); if (i >= 0) onRingReach(c, i);
    }
    if (!battle && onLand) idleCamps(w);

    // regen: ×5 out of a fight (corridors, the overland, towns); a room's lulls are a breath (×1.5 for 4 s)
    const calm = !battle, lull = !!battle && battle.between;
    for (const m of battle && battle.bout ? [...state.party, ...battle.bout.rivals] : battle && battle.ring ? battle.ring.all : battle && battle.side ? battle.side : state.party) {   // (a bout: the rivals' too; the Ring: its companies')
      if (m.down || m.fallen) continue;
      const s = statsFor(m), k = calm ? OUT_OF_BATTLE_REGEN : lull ? LULL_REGEN : 1;
      const iron = m.hp < s.maxHp * 0.3 && passiveVal(m, 'iron_hide') ? 2 : 1;                      // Iron Hide
      m.hp = Math.min(s.maxHp, m.hp + s.hpr * k * iron * (battle ? company(m).hpr : 1) * boon('hpr') * dt);   // (an Old Campaigner's regen, in a fight; a green shrine's, v1.84)
      if (battle && has(m, 'field_medic') && (m.medicT = (m.medicT || 0) + dt) >= FIGHT.medicEvery) {   // a Field Medic sees to the most hurt
        m.medicT = 0; let low = null, lo = 1;
        for (const q of allies(m)) if (alive(q)) { const f = q.hp / statsFor(q).maxHp; if (f < lo) { lo = f; low = q; } }
        if (low) { const qs = statsFor(low), n = Math.round(qs.maxHp * FIGHT.medicHeal * healK()); low.hp = Math.min(qs.maxHp, low.hp + n); bus.emit('combat', { t: 'heal', x: low.x, y: low.y, amount: n }); if (battle.ring) partCredit(m, 'heal', n); }
      } m.mp = Math.min(s.maxMp, m.mp + s.mpr * k * dt);   // regen grows with the pool, plus gear regen
      if (m.buff && m.buff.breath > 0) m.hp = Math.min(s.maxHp, m.hp + s.maxHp * m.buff.breathK * healK() * dt);   // Ancestors' Breath
      if (battle) { let rad = 0; for (const q of allies(m)) { const v = alive(q) ? passiveVal(q, 'radiance') : 0; if (v && hypot(q.x - m.x, q.y - m.y) <= HOLD_R) rad = Math.max(rad, v); }
        if (rad) m.hp = Math.min(s.maxHp, m.hp + s.maxHp * rad * healK() * dt); }                                  // Radiance (a cleric near)
      if (m.buff) { m.buff.wall = Math.max(0, (m.buff.wall || 0) - dt); m.buff.smoke = Math.max(0, (m.buff.smoke || 0) - dt); m.buff.bless = Math.max(0, (m.buff.bless || 0) - dt); m.buff.breath = Math.max(0, (m.buff.breath || 0) - dt); }
      const mired = battle && hazardAt(battle, m === H ? p.x : m.x, m === H ? p.y : m.y) ? HAZARD.recover : 1;   // (in the mud or the water: slower to recover)
      m.cd = Math.max(0, m.cd - dt * mired); m.act = Math.max(0, m.act - dt); m.flash = Math.max(0, (m.flash || 0) - dt);
    }
    // companions out of battle: follow in formation, loosen up when the hero stands still
    const foes = battle ? w.enemies.filter((e) => !e.dead && e.hp > 0 && e.spawn <= 0) : [];
    if (!foes.length) atEase(dt, w, p, H);
    calmT = foes.length || (battle && !battle.between && battle.wave > 0) ? 0 : calmT + dt;   // (a wave between its last fall and its lull isn't calm yet)
    if (calmT >= CAGE_PICKUP_S && inDungeon && alive(H)) pickCages(w, p);
    fight: if (battle) {   // (left at once if a tell's landing ends the fight: roomTells)
      ageHazards(battle, state.t);
      if (battle.camp && battle.camp.again && !battle.called) campCall(w);   // (a PROTOTYPE: a dread at half its health calls its Sleepers back)
      // waves (a bout has none: its clock, boutTick)
      if (battle.bout) boutTick(dt);
      else if (battle.ring) ringTick(w, dt);                     // (the Ring has no waves: its clock, its tells, ringTick)
      if (!battle.ring && battle.tells && battle.tells.length) { roomTells(w); if (!battle) break fight; }   // (the Foreman's loads: v1.124; a dread's tell that downs the last of the company ends the fight in it)
      else if (!foes.length && !w.enemies.some((e) => e.dead > 0 || e.spawn > 0)) {
        if (battle.wave > 0 && !battle.between) {               // a wave just fell: start the lull
          battle.between = true; battle.lull = battle.camp ? battle.camp.respawn : LULL;   // (a spawn point's next band after its respawn: twice a room's lull)
          bus.emit('wave', { wave: battle.wave, level: battle.level, cleared: true, room: battle.room, tower: !!battle.tower });
          if (battle.tower) towerCleared();                        // the Mere Tower pays by the wave, and banks at a landing
          else onDrop('wave', battle.level, p.x, p.y);             // now and then a fallen wave leaves something behind
          // the floor's gates (world.js gatesOf, GDD §3.4 v1.70, v1.118): the tenth wave held in one visit of a room before
          // one, and every gate it wins is down, for good in this slot (a raid's are its own: core.js raidRoom)
          if (!battle.camp && !battle.tower && !raidRun() && w.gateShut && w.gates) {
            const won = w.gates.filter((g) => g.rooms.includes(battle.room) && battle.wave >= g.waves && gateUp(w, g));
            for (const g of won) state.gates.add(g.id);
            if (won.length) { w.gateShut = gateShutOf(w.gates, (id) => state.gates.has(id)); w._openCache = null; }   // (the compass's walkable tiles, cached on the floor: travel.js)
            for (const g of won) bus.emit('gateOpened', { id: g.id, room: battle.room, to: g.room, hall: g.hall, cells: g.cells });
          }
          const M = mode(); if (M.waves && !battle.camp && !battle.tower && !battle.boss && battle.wave >= M.waves) {   // a raid's room held: won, quiet for the run
            battle.quiet = true; bus.emit('raidRoom', { room: battle.room, wave: battle.wave });
          }
          if (battle.camp && battle.camp.stand) {                   // a stand: held when its last wave falls (camps.js `stand`)
            const c = battle.camp;
            if (battle.wave >= c.stand.waves) {
              (state.flags ||= {})[c.stand.flag] = 1; battle.quiet = true; clearCamp(state, c);
              bus.emit('standHeld', { id: c.id, name: c.name, waves: battle.wave, x: c.x, y: c.y });   // (Brine Cross: Gannet's lamp broken on the barricade, the drowned lying down)
              bus.emit('campCleared', { id: c.id, kind: c.kind, name: c.name, n: campState(state, c.id).n, at: campState(state, c.id).at });
            }
          } else if (battle.camp) {                                 // a spawn point cleared: empty until its respawn (camps.js)
            clearCamp(state, battle.camp);
            bus.emit('campCleared', { id: battle.camp.id, kind: battle.camp.kind, name: battle.camp.name, n: campState(state, battle.camp.id).n, at: campState(state, battle.camp.id).at });
          }
          if (battle.allies) for (const m of battle.allies) if (m.down && !m.fallen) {   // (a stand's allies get back up in the lull, as the party does)
            m.down = false; m.hp = Math.max(1, Math.round(statsFor(m).maxHp * REVIVE));
            bus.emit('combat', { t: 'rise', x: m.x, y: m.y, name: m.name });
          }
          for (const m of state.party) if (alive(m) && m.downs && (m.stood = (m.stood || 0) + 1) >= WIND) { m.downs = 0; m.stood = 0; }
          for (const m of state.party) if (m.down) {                // the fallen get back up in the lull
            m.down = false; m.hp = Math.max(1, Math.round(statsFor(m).maxHp * REVIVE));
            bus.emit('combat', { t: 'rise', x: m.x, y: m.y, name: m.name });
          }
        }
        battle.lull -= dt;
        if (battle.lull <= 0 && !battle.quiet) { battle.between = false; spawnWave(w); }   // the room doesn't wait for you (but a hall whose boss fell is quiet)
      }
      tickFields(w, dt);
      claims = new Map();
      bodies = [...(alive(H) ? [{ x: p.x, y: p.y, src: H }] : []), ...state.party.slice(1).filter(alive), ...(battle.ring ? battle.ring.all.filter((m) => m.ally && alive(m)) : battle.allies ? battle.allies.filter(alive) : []), ...w.enemies.filter((e) => e.hp > 0 && !e.dead && !(e.spawn > 0) && !e.hung)];   // (the Downed take up no room; H4: the guard-lamp up on its chain, walked under)
      // (H4) what the company can strike: not the guard-lamp up on its chain, nor a foe at the Glass Legate's attention
      const aim = foes.some((e) => e.hung || e.attnUntil > state.t || e.still) ? foes.filter((e) => !e.hung && !(e.attnUntil > state.t) && !e.still) : foes;   // (T3: nor the rite-risen standing still in the dark)
      // (H4) the guard-lamp down off its chain: the company goes for it (its guard stands up again while it burns), unless
      // you've set them on something
      const focus = (focusId && aim.find((e) => e.id === focusId)) || aim.find((e) => e.shieldBy && !e.hung && e.boss) || vesselFocus(aim);   // (T3: the finale's, below)
      // party AI (in a bout the rival company's too, through the same turn: memberTurn, below)
      if (!battle.bout) for (const m of state.party) { if (m.rooted > 0) m.rooted = Math.max(0, m.rooted - dt); if (m.knocked > 0) m.knocked = Math.max(0, m.knocked - dt); }
      for (const m of state.party) if (m.hushed > 0) m.hushed = Math.max(0, m.hushed - dt);   // (a PROTOTYPE: the Hush's quiet runs out)   // (G5: the Green Warden's roots run out; H2: up off the cornice; a bout's are statusTick's)
      state.party.forEach((m, i) => { if (!battle.bout || battle.bout.ours.includes(m)) memberTurn(m, i, aim, w, dt, p, H, focus); });
      if (battle.ring) for (const c of battle.ring.companies) { const lead = c.find(alive); if (lead) c.forEach((m, i) => memberTurn(m, i + 1, aim, w, dt, lead, lead, null)); }
      if (battle.allies) { const lead = battle.allies.find((m) => alive(m) && !m.lucan); if (lead) battle.allies.forEach((m, i) => { if (alive(m) && !m.lucan) memberTurn(m, i + 1, aim, w, dt, lead, lead, null); }); }   // (T3: Lucan never walks or strikes: bound, then singing)   // (a stand's allies: their own first leads them)   // (the Ring: each AI company after its own first)
      // enemy AI (leashed to the room)
      const living = ours().filter((q) => alive(q) && !q.bound);      // (T3: Lucan bound is nobody's to strike)
      const hidden = living.filter((q) => !(q.buff && q.buff.smoke > 0)), sung = battle.lucan && battle.lucan.singing && alive(battle.lucan) ? [battle.lucan] : null;
      const targets = sung || (hidden.length ? hidden : living);   // Smoke Step: foes lose you; (T3) Lucan singing: every foe goes for him
      const taunts = targets.filter((q) => q.buff && q.buff.wall > 0);                                                // Shield Wall: foes turn on you
      const rivals = rivalsOf(), lead = rivals.find(alive);
      for (const e of [...w.enemies]) {
        if (e.rival) { if (lead) memberTurn(e, rivals.indexOf(e) + 1, living, w, dt, lead, lead, null); continue; }   // (a bout: a rival fights as the party does)
        e.act = Math.max(0, e.act - dt); e.flash = Math.max(0, e.flash - dt);
        if (e.spawn > 0) { e.spawn -= dt; continue; }
        if (e.dead > 0 || e.hp <= 0) { e.moving = false; continue; }
        if (e.inert) {                                                       // Teague's cage: carried at his side
          const o = w.enemies.find((q) => q.id === e.owner && q.hp > 0 && !q.dead);
          if (o) { const at = cageAt(w, o); e.x = at[0]; e.y = at[1]; e.fx = o.fx; e.fy = o.fy; e.moving = o.moving; }
          continue;
        }
        if (battle.ring && battle.ring.over) { e.moving = false; continue; }   // (the Ring's over: the Kingstone stands still, fallen or not)
        if (e.boss) bossMech(e, w, dt);
        if (e.boss && (BOSSES[e.boss].mech === 'standing' || BOSSES[e.boss].mech === 'verse')) { statusTick(e, w, dt); e.moving = false; continue; }   // (T3: nor the Vessel: its lanes are bossMech's)   // (H4: the guard-lamp neither moves nor strikes, its guard does; its venom and holds still run down)
        if (statusTick(e, w, dt)) continue;                                  // (Downed by its poison, or held)
        if (e.dread && dreadTurn(e, w, dt, targets)) continue;               // (a PROTOTYPE: a dread winding its tell, feet planted)
        if (e.still) { e.moving = false; continue; }                         // (T3: the flame out, the rite-risen stand still)
        if (e.feeder) { const V = w.enemies.find((o) => o.v && o.hp > 0 && !o.dead); if (V) chase(e, V.x, V.y, e.speed * RANKS_WALK * memberSlow(e), dt, w); else e.moving = false; continue; }   // (T3: a rank walking into the pit, eyes on it)
        if (e.forging > 0) { e.moving = false; continue; }                  // (Oruth at his anvil: v1.126)
        if (e.singing > 0) { e.moving = false; continue; }                  // (Lucan singing: v1.154)
        if (battle.ring && e.id === battle.ring.boss) { kingTurn(e, w, dt); continue; }   // (the Kingstone: its own walk and its tells)
        const pk = arpgOn() && !e.boss;                                       // (a PROTOTYPE, arpg.js: the pack's rules)
        if (pk && e.calm > 0 && calmTurn(e, w, dt, targets)) continue;     // calm till one of its pack sees the company
        if (pk && e.beat > 0) { e.beat -= dt; e.moving = false; e.cd = Math.max(0, e.cd - dt); const q = nearest(e, targets); if (q) { e.fx = q.x - e.x; e.fy = q.y - e.y; } continue; }   // its aggro beat
        if (pk && e.stag > 0) { e.stag -= dt; e.moving = false; continue; }  // staggered: feet and next action held
        const slow = memberSlow(e); if (e.slow > 0) e.slow -= dt;           // Frost Nova; Caltrops, Blizzard
        const walk = (gx, gy) => (e.rooted > 0 ? (e.moving = false) : chase(e, gx, gy, e.speed * slow, dt, w));   // (a root stops its feet, not its blows)
        e.cd = Math.max(0, e.cd - dt * slow);
        const taunt = nearest(e, taunts, (q) => hypot(q.x - e.x, q.y - e.y) < 7);
        // melee skeletons pick the nearest party member with a free station (else the nearest)
        const marked = e.boss && e.markOn !== null && e.markOn !== undefined ? targets.find((q) => q.id === e.markOn) : null;   // (v1.167: the Clerk collects from whom he marked; a Shield Wall still turns him)
        const t = taunt || marked || (e.bolt ? nearest(e, targets, undefined, reach) : nearest(e, targets, (q) => freeStations(q) > 0 || e.slotTgt === q, reach) || nearest(e, targets, undefined, reach));
        if (!t) { e.moving = false; continue; }
        const d = hypot(t.x - e.x, t.y - e.y); e.fx = t.x - e.x; e.fy = t.y - e.y; e.aim = t;   // (who it's fighting: a Skirmisher's opening)
        // (v1.48) a boss's own ranged foes don't hold off at their full reach (v1.47 doubled it, and two halls broke: the
        // Choir 3 of 3 down to 0 of 3 at 14, Old Skarn 3 of 3 to 1 of 3 at 5): the Choir's cantors sing in the stalls, at
        // its side, and what Skarn's drum brings out closes to half its reach before it shoots
        const sing = e.singer ? w.enemies.find((o) => o.id === e.singer && o.hp > 0 && !o.dead) : null;
        const wall = e.wallAt && w.enemies.some((o) => o.id === e.wallOf && o.hp > 0 && !o.dead) ? e.wallAt : null;   // (the Champion's wall: its place in the line, v1.154)
        if (wall) {
          if (hypot(wall.x - e.x, wall.y - e.y) > 0.5) { walk(wall.x, wall.y); if (d <= e.range && e.cd <= 0) attack(e, t, false, w, e); }
          else { e.moving = false; if (d <= e.range) { if (e.cd <= 0) attack(e, t, false, w, e); } else { e.fx = wall.fx; e.fy = wall.fy; } }   // (facing out, shields to the company)
        }
        else if (sing && hypot(sing.x - e.x, sing.y - e.y) > STALL_R) { walk(sing.x, sing.y); if (d <= e.range && e.cd <= 0) attack(e, t, false, w, e); }
        else if (sing) { e.moving = false; if (d <= e.range && e.cd <= 0) attack(e, t, false, w, e); }
        else if (e.boss && BOSSES[e.boss].mech === 'cornice' && cornicePost(w)) {   // (H2: the rearguard keeps to his post on the cornice, and shoots from it: whoever closes on him stands on the snow)
          const [qx, qy] = cornicePost(w);
          if (hypot(qx - e.x, qy - e.y) > 0.8) { walk(qx, qy); if (d <= e.range && e.cd <= 0) attack(e, t, false, w, e); }
          else { e.moving = false; if (d <= e.range && e.cd <= 0) attack(e, t, false, w, e); }
        }
        else if (e.bolt && pk) packRanged(e, t, targets, dt, w, walk);
        else if (e.bolt) { if (d > (e.swarm ? e.range / 2 : e.range)) walk(t.x, t.y); else { e.moving = false; if (e.cd <= 0) attack(e, t, false, w, e); } }
        else if (pk) packMelee(e, t, dt, w, walk);
        else melee(e, t, e, dt, w, false, walk);
      }
      separate([...(alive(H) ? [{ ...H, x: p.x, y: p.y, isHero: true }] : []), ...state.party.slice(1).filter(alive), ...(battle && battle.ring ? battle.ring.all.filter((m) => m.ally && alive(m)) : battle && battle.allies ? battle.allies.filter(alive) : []), ...w.enemies.filter((e) => !e.dead && e.spawn <= 0 && !e.inert && !e.down && !e.hung)], w, SEP_X, SEP_Y, 1, true);   // (a Downed hero shoves nobody: it had held a boss and the last companion apart for good; Teague's cage is carried, not shoved)
    }
    // wind-ups: blows land and bolts leave on the attack clip's impact frame
    if (pending.length) { const due = []; pending = pending.filter((q) => ((q.t -= dt) > 0 ? true : (due.push(q), false))); if (battle) for (const q of due) q.fn(); }
    // projectiles
    if (w.projectiles) for (const b of w.projectiles) { b.t += dt; const k = Math.min(1, b.t / b.dur); b.x = b.sx + (b.tgt.x - b.sx) * k; b.y = b.sy + (b.tgt.y - b.sy) * k; if (k >= 1 && !b.done) { b.done = true; b.hit(); } }
    if (w.projectiles) w.projectiles = w.projectiles.filter((b) => !b.done);
    // the dead fade, then go
    if (w.enemies && battle) for (const e of w.enemies) if (e.dead > 0) e.dead -= dt;
    if (w.enemies && battle) w.enemies = w.enemies.filter((e) => e.rival || !(e.hp <= 0 && e.dead <= 0));   // (a Downed rival lies where it fell)
    if (battle && battle.bout && battle.bout.done) endBout();
    if (battle && battle.ring && battle.ring.done) endRing(battle.ring.over.how);
  }

  return {
    step,
    get battle() { return battle; },
    focus(id) { focusId = id; },
    /** your hero Downed in a fight: the companion you steer (the first standing), else null */
    get lead() { return steered(); },
    /** the stick on the one you steer (a 'move' command's vector, |v| ≤ 1); false when there's nobody to steer */
    steerMove(x, y) { if (!steered()) return false; leadCtl = { vx: x, vy: y, at: stepN }; return true; },
    /** a walk for the one you steer (a tap, the compass): tile centres from core.js's path; false when nobody to steer */
    steerPath(path) { if (!steered()) return false; leadCtl = { path: path.map(([x, y]) => [x, y]), at: stepN }; return true; },
    /** (a PROTOTYPE, arpg.js) is the hero planted for his swing, the stick (wx, wy) held toward its target? core.js integrate
     *  holds his feet till the blow lands; false whenever the rules are off */
    planted(wx, wy) {
      const S = heroSwing, p = state.player; if (!S || S.done || S.cut || !arpgOn()) return false;
      const t = S.tgt; if (!(t.hp > 0) || t.dead || t.down) return false;
      return swingHeld(wx, wy, t.x - p.x, t.y - p.y, hypot(t.x - p.x, t.y - p.y) - (t.body || 0) - S.range - 0.25);
    },
    /** the foe the party is set on (0: none), for presentation to mark */
    get focusId() { return focusId; },
    /** the ground hazard's pull on the party at (x, y): HAZARD.slow in one, else 1 (core.js: the hero you steer) */
    slowAt(x, y) {
      const b = battle && battle.bout, H = hero(), k = b && H ? (b.call > 0 || b.over || held(H) || H.rooted > 0 ? 0 : memberSlow(H)) : battle && H && (H.rooted > 0 || H.knocked > 0) ? 0 : 1;   // (a bout: held, rooted or slowed as a rival is; G5: the Green Warden's roots hold the hero's feet; H2: down on the cornice)
      return battle && hazardAt(battle, x, y) ? HAZARD.slow * k : k;
    },
    reset() { if (battle && battle.bout) endBout(); if (battle && battle.ring) endRing('left'); const was = !!battle; if (battle && battle.tower) towerOut(); battle = null; focusId = 0; pending = []; leadCtl = null; heroSwing = null; calmT = 0; if (was) downedOut(true); else standOrphans(); placeCompanions(); },   // travel mid-fight = walking out (no fight: nobody left Downed, standOrphans)
    placeCompanions,
    standOrphans,
    towerClimb,
    startBout,
    endBout,
    startRing,
    endRing,
  };
}
