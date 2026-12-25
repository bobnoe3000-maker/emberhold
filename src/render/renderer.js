// renderer.js — the game's eye over Luminati's world (docs/luminati-only-cleanup.md; A17, A21). The sim doesn't know
// this file exists. Luminati draws the world and the people (src/render3d/hybrid.js, the painter: setExternal); this
// keeps everything around it, as Emberlit had it:
//   · the camera (iso.js): it follows the hero, eases onto a town square's framing, jolts with a blow (the feel pass);
//   · each frame's figures (`draws`): who stands where, with the clip, frame and facing the animator chose (anim.js), for
//     the painter to pose its models from;
//   · the fights' light (fx.js, skillfx.js): weapon trails, sparks, the skills' moments, drawn into an emissive plane on
//     black that the painter lays over its world; and the state of what it draws in its own looks (spells, warnings,
//     blasts);
//   · the overlay canvas: the minimaps, names, plaques, stair and shrine signs, the goal ring, battle bars and numbers,
//     the banner, the weather's fog and wind, the stick;
//   · the taps: npcAt, enemyAt, doorAt, propAt, serviceAt, screenToTile.
// Emberlit's own painting of the world (its G-buffer bake, tiles, stamping and WebGL light passes) was removed in the
// cleanup's step 4; git history has it, and docs/emberlit-tdd.md describes it.

import { materialAt, heightAt, resourceAt, propAt, isWalkable, gateUp } from '../sim/world.js';
import { ELIT } from './palette.js';
import { skyAt, makeSky, mixSky, holdT } from './daylight.js';
import { weatherNow, weatherLight, drawWeather, lightOf } from './weatherfx.js';
import { beastOf, beastFrame } from './beasts.js';
import { TW, HW, HH, ZH, project, resolveTap } from './iso.js';
import { buildProps } from './gsprite.js';
import { createAnimator, LAMP_AIR, LAMP_FALL } from './anim.js';
import { createMotion, sinkAt, CORPSE_SINK } from './motion.js';
import { inTell } from '../sim/hazards.js';
import { motionArpg, lookPart } from '../render3d/settings.js';
import { FX_SKILLS, FX_LIFE, FX_AURAS, linear, swingOf, crowded, landOf, NAME_GAP } from './fxlook.js';   // (the AAA look's effects, a PROTOTYPE)
import { createDirector, WORLD_STOPS } from './director.js';
import { leapAt } from './leap.js';
import { landed, markAt } from './landing.js';
import { hopAt, dashAt, dashPoint } from './moves.js';
import { createFX, styleOfSrc, raisedLook, BOLT_RGB } from './fx.js';
import { createSkillFX, LUM_LOOKS, LUM_HOLDS, FORGE_BEAT, FORGE_AT } from './skillfx.js';
import { foldInto, hitText, hitLook, createLabelFit } from './overlayfit.js';
import { siteOpen, bossAt, floorWords } from '../sim/sites.js';
import { shrineKind } from '../sim/shrines.js';
import { WARDENS } from '../sim/tower.js';
import { familyOf, BOSSES, halved, roomBossAway, BOSS_BACK } from '../sim/battle.js';
import { DEATH_T } from '../sim/battle.js';
import { statsFor } from '../sim/party.js';
import { shotOf, abilityMods } from '../sim/items.js';
import { healsLeft } from '../sim/skills.js';
import { campsOf, campUp, CAMP_BY } from '../sim/camps.js';
import { RINGS, ringByCamp, paidFor } from '../sim/ring.js';
import { OTHERS, BAND, bandsOf, platesOf, chipOf, chipWidth, CHIP, wavesAt } from './others.js';
import { DAY_S, FOUND } from '../sim/heroes.js';
import { classSvg } from '../ui/classicons.js';

const INTERACT = new Set(['chest', 'shrine', 'stairs', 'stairwell']);   // props a tap can target
// Actor atlases (tools/actor-lab/bake.cjs) store one row per screen octant:
// 0=E, 1=SE, 2=S (toward the camera), 3=SW, 4=W, 5=NW, 6=N, 7=NE.
const SKELETONS = ['skeleton_warrior', 'skeleton_minion', 'skeleton_rogue', 'skeleton_mage'];
// every enemy kind's baked look (battle.js ENEMIES and the bosses): the Ashbound, the Redhand Company, the
// Cinder Cult. The Ashbound load with the game; the others when a floor that has them loads.
const ENEMY_ACTOR = { warrior: 'skeleton_warrior', minion: 'skeleton_minion', rogue: 'skeleton_rogue', mage: 'skeleton_mage',
  cutthroat: 'redhand_cutthroat', brute: 'redhand_brute', crossbow: 'redhand_crossbow', acolyte: 'cinder_acolyte',
  goblin: 'goblin_skirmisher', bruiser: 'goblin_bruiser', archer: 'goblin_archer', hexer: 'goblin_hexer',
  fenghoul: 'fen_ghoul', reedcutter: 'reed_cutter', fowler: 'reed_fowler', bogwitch: 'bog_witch', harvester: 'cult_harvester', drowned: 'drowned_brother', cantor: 'drowned_cantor',
  rat: 'vermin_rat', spider: 'vermin_spider', spinner: 'vermin_spinner', gutter: 'vermin_gutter',   // (v1.58) the vermin, built in code (tools/actor-lab/creatures.js)
  redhand_captain: 'boss_garrow', robed_stranger: 'boss_stranger', standard: 'boss_standard', goblin_chief: 'boss_skarn',
  toadking: 'boss_toadking', teague: 'boss_teague', drowned_choir: 'boss_choir', abbess_below: 'boss_abbess',   // (M8.6: the Fens' four)
  quartermaster: 'boss_quartermaster', vatwarden: 'boss_vatwarden',   // (v1.48)
  firebeetle: 'creature_firebeetle', gob: 'creature_goblin', wraith: 'creature_wraith', golem: 'creature_golem',   // (v1.59) the bestiary, built in code
  mudtoad: 'creature_toad', gulper: 'creature_gulper',   // (v1.83) the Toadking's toads, built in code
  wickwife: 'creature_wickwife', sheeted: 'creature_sheeted', hush: 'creature_hush', opendoor: 'creature_opendoor', sleeper: 'npc_sleeper', the_last_word: 'boss_lastword',   // (a PROTOTYPE: the Lampdream's dreads, built in code; docs/dream-region-proposal.md)
  rat_king: 'boss_ratking', spider_queen: 'boss_spiderqueen',
  kingstone: 'creature_golem',
  hauler: 'enemy_hauler', foreman: 'boss_foreman',
  // (the rest of Act III, reach-plan.md "The build sheet": the Assay's men, the Slagborn renegades, the forge-wights, the
  // cinder hounds (built in code), the Cult's furnace-priests; the Reach's bosses, and Furnace Nine, the region boss)
  assay_guard: 'enemy_assay_guard', assay_xbow: 'enemy_assay_xbow', renegade: 'enemy_renegade', forgewight: 'enemy_forgewight',
  cinderhound: 'creature_cinderhound', furnacepriest: 'enemy_furnacepriest',
  weighmaster: 'boss_weighmaster', oruth: 'boss_oruth', morrow_vane: 'boss_morrow_vane', stoker: 'boss_stoker', furnace_nine: 'boss_furnace_nine', first_pilgrim: 'boss_first_pilgrim',
  // (v1.150, the Drowned Mole: docs/tidemark-plan.md's build sheet; tools/actor-lab variants TM1–TM4, TB1) the drowned
  // sailors in tarred canvas and tarpaulin hats, the Gull Fleet's corsairs (a cutlass, the fleet's yellow headscarf and
  // sash) and gunners (a pistol-crossbow, a tricorne), the drowned bosun with his chain, the Harbourmaster with his book
  sailor: 'enemy_sailor', corsair: 'enemy_corsair', gunner: 'enemy_gunner', bosun: 'enemy_bosun', harbourmaster: 'boss_harbourmaster',
  // (v1.151, the Gull Isles and the Lamp Fort: tidemark-plan.md step 4's build sheet; tools/actor-lab variants CR13, TM5,
  // TB2) the Gull Fleet's war-hounds (a mastiff in a spiked collar and studded barding, built in code on the hound's
  // bones), its mates (the barbarian in the fleet's sea-grey and yellow, a watch-cap, a boarding pike), and Admiral Hesk
  // (a dark-blue coat in tarnished gold, epaulettes, a plumed hat, a gilt hanger, his commission at his belt)
  warhound: 'enemy_warhound', mate: 'enemy_mate', hesk: 'boss_hesk',
  // (v1.154, Highmarch: tidemark-plan.md step 6's build sheet; tools/actor-lab variants TM6, TM7, TB3, TB4) the march's
  // legionaries (the knight in oxblood and bronze, a crested helm, a tower shield carried in front: new silhouette 1), its
  // siege engineers (the barbarian in a leather apron, a lit pot of pitch), the Seventh's Champion (gilt harness, a crest
  // worn side to side, the Laurel round his helm) and Lucan Varro (light plate under a black long coat, a gilt circlet)
  legionary: 'enemy_legionary', engineer: 'enemy_engineer', champion: 'boss_champion', lucan: 'boss_lucan',
  // (v1.157, the Tidemark's region boss: tools/actor-lab variant TB5) the Grace's master, her drowned captain, a man's size
  // as the Tidemark's bosses are baked (73 px), not the Kingstone's giant's
  the_grace: 'boss_grace',
  // (Hollin Ford Barn, docs/greenwood-plan.md §3, §4a; tools/actor-lab variants GW1–GW5, GWB1) the wood's wolves (built in
  // code on the hound's bones), the Redhand carters (a kettle hat, a cudgel, the carts' rope), the Cult's buyers (hooded,
  // a purse, the ember rod), the barn-wights (the tithe bound in straw, drawn half seen: GHOSTLY), the tallymen (Ashbound
  // clerks in chains, a tally-weight on its chain) and the Reeve's Clerk (the ledger, the tally-stick)
  wolf: 'enemy_wolf', carter: 'enemy_carter', buyer: 'enemy_buyer', barnwight: 'enemy_barnwight', tallyman: 'enemy_tallyman', reeves_clerk: 'boss_reeves_clerk',
  // (the rest of the Greenwood, greenwood-plan.md §4c–§4e; variants GW6, GW7, GWB2–GWB5) the Thornway's wild boar (built in code
  // on the hound's bones) and the thorn-wardens (the reeves' Ashbound door-wardens, the wood grown over them); the Tally
  // chained to his great frame, the Green Warden under his branches, the Tithe-Reeve with his ledger and hook; the Unpaid,
  // the Greenwood's region boss, the Root Granary's host bound as one great sheaf
  boar: 'enemy_boar', thornwarden: 'enemy_thornwarden', the_tally: 'boss_the_tally', green_warden: 'boss_green_warden', tithe_reeve: 'boss_tithe_reeve', the_unpaid: 'boss_unpaid',
  // (the Pilgrims' Stair, docs/heights-plan.md §3, §4; variants PS1–PS4, PSB1) the frost revenants (the Ashbound warrior rimed,
  // ice on the bone), the snow-wolves (the wood's wolf in a white coat, a blue-grey saddle), the Cult's inner circle (the
  // furnace-priest in coal-red and gold under black bearskin, a censer), its zealots (hooded, the ember-edged brand) and the
  // rearguard on the Last Ledge (the inner priest grown grand, the iron crown tipped in embers, the great censer)
  revenant: 'enemy_revenant', snowwolf: 'enemy_snowwolf', inner_priest: 'enemy_inner_priest', zealot: 'enemy_zealot', rearguard: 'boss_rearguard',
  // (the Soulcracks, heights-plan.md §4b; variants GS1, GSB1) the glass-touched (a pilgrim in an undyed habit and hood, the
  // crater's glass grown up his left side, the staff's head gone to glass: the Heights' one new silhouette) and the Glass
  // Prior in the Choir (the house's dark wool, more glass than man, a mantle of prisms behind his head)
  glasstouched: 'enemy_glasstouched', glass_prior: 'boss_glass_prior',
  // (the Praetory and the Glass Keep, heights-plan.md §4c; variants PR1, PRB1, PRB2) the Praetorians (Highmarch's legion in the
  // Guard's purple-black and gilt, a pale iron mask lit the lamp's violet-white, rimed), the guard-lamp (a great lantern of pale iron,
  // built in code: creatures.js guardlamp; it hangs on its chain till Cobb's key, LAMP_AIR) and the Glass Legate (an Ashbound
  // officer of the old harness, glassed at every joint, the sealed letter-case at his hip)
  praetorian: 'enemy_praetorian', guard_lamp: 'boss_guard_lamp', glass_legate: 'boss_glass_legate',
  // (the Ember Throne, docs/ember-throne-plan.md §3, §4; variants TR1, TRB1) the rite-risen (the Cult's faithful risen Ashbound
  // by the Rite: the charcoal robe and its ember trim, the skin ash, the vessel's light at the breast) and the vessel (pale iron
  // the size of a cart, burning in the pit's mouth: built in code, creatures.js vessel; dark, it rimes over: VESSEL_KIND)
  rite_risen: 'enemy_rite_risen', the_vessel: 'boss_the_vessel' };   // (v1.53) the Cold Seam's: a slag hauler, the hod on his back; Gritch, a goblin in a dead foreman's lamp-hat   // (v1.105) the Kingstone: the golem drawn twice its size (BIG), four times a man
// the Mere Tower's wardens (sim tower.js): baked tall as the bosses are (tools/actor-lab variants W1–W10), named on the boss bar
for (const id of Object.keys(WARDENS)) ENEMY_ACTOR[id] = 'boss_' + id.slice('warden_'.length);
/** a stand's banners (camps.js `stand`), by its camp: its first wave's call, each wave's sub after, and when it's held (and
 *  whether souls go up then: Brine Cross's drowned laid down) */
const STAND_LINES = /** @type {Record<string, { first?: string[], wave?: string, held: string[], after: string, souls?: boolean }>} */ ({
  brine_cross: { first: ['Hold the east barricade', 'the drowned march on the bridge · hold eight waves'], wave: 'another crew comes up the road, in step',
    held: ['Old Gannet breaks his lamp', '“Sixty years. Somebody might have said.”'], after: 'The drowned lie down in the road', souls: true },
  // (v1.167, Greenwood G4: the moot at the Antler Stones, camps.js antler_moot)
  antler_moot: { held: ['Thane Ivo blows the moot-horn', '“Back to your stones. We\'re not finished.”'], after: 'The carters and the wardens go back into the trees' },
});
const BIG = /** @type {Record<string, number>} */ ({ kingstone: 2, furnace_nine: 1.54, first_pilgrim: 1.5, the_unpaid: 1.9, the_vessel: 1 });   // (the vessel: 1, not a dungeon boss's 1.16, VESSEL_DY)   // (the Unpaid: the Root Granary's host as one, baked a boss's 1.2 men, drawn twice a man's height and more on its land)   // (v1.147 the First Pilgrim: baked 2.7 men, drawn four)   // (Furnace Nine: baked tall as a boss, 2.6 men, drawn to the Kingstone's four)   // a kind drawn larger than its actor's model (hybrid.js: the figure's scale)
// every other boss drawn twice its size (the owner, 2026-11-28: "The Grace should be 2x taller or bigger so its an obvious
// boss. Same for all, at least 2x"): baked a third taller than a man (73 px), drawn 2.6 men, twice anything in its hall;
// the region's giants keep their own (BIG, four men). Presentation only: the sim's reach, footprint and blows are its own
// (the owner, 2026-11-28, after: "Overland bosses are probably the right size but bosses in dungeons like lucan should be
// more like 1.5x the size of normal players") out on the land a boss keeps BOSS_BIG; indoors (a dungeon's hall, the Mere
// Tower's landings) he's drawn half again a man's height (DUNGEON_BOSS men): his atlas's cell against a man's (MAN_CW, the
// party's 88 px cell; a boss's is 114, baked a third taller), so 1.16 for a boss baked at 73 px; never smaller than baked
const BOSS_BIG = 2, DUNGEON_BOSS = 1.5, MAN_CW = 88;
/** how much larger than its model a foe is drawn @param {any} e @param {any} [atl] his atlas @param {any} [w] the world */
// an elite of these kinds drawn bigger (the thorn-warden gone to holly, the owner: "bigger and heavier than the plain one"; its
// holly hybrid.js ELITE_PARTS); its bar kept as an elite's, over its head
const ELITE_BIG = /** @type {Record<string, number>} */ ({ thornwarden: 1.22 });
// (the AAA look's `figures`, a PROTOTYPE: every elite a size up, its bar, its stride and its taps following as the thorn-warden's
// do; the names and plaques quieter, dimmer by night: PLATE)
const FIG_LOOK = lookPart('figures'), ELITE_K = FIG_LOOK ? 1.15 : 0;
const bigOf = (e, atl, w) => BIG[e.kind] || (e.elite && !e.boss && (ELITE_BIG[e.kind] || ELITE_K)) || (!e.boss ? 0 : w && w.kind !== 'overland' ? Math.max(1, DUNGEON_BOSS * MAN_CW / ((atl && atl.meta && atl.meta.cw) || 114)) : BOSS_BIG);
const UNDEAD_LOOK = new Set(SKELETONS.concat(['enemy_forgewight', 'boss_oruth', 'boss_standard', 'boss_quartermaster', 'drowned_brother', 'drowned_cantor', 'boss_bellringer', 'boss_hush', 'boss_watcher', 'boss_starroom', 'boss_choir', 'boss_abbess', 'enemy_sailor', 'enemy_bosun', 'boss_harbourmaster', 'enemy_barnwight', 'enemy_tallyman', 'boss_reeves_clerk', 'enemy_thornwarden', 'boss_the_tally', 'boss_green_warden', 'boss_tithe_reeve', 'boss_unpaid', 'enemy_revenant']));   // (they rise from the ground and shamble)
// (the Soulcracks, heights-plan.md §4b) a kind that plays its `spawn` clip as it comes in, as the Ashbound rise, but walks
// at its own stride: the glass-touched stand up out of the glass they sat in (Sit_Floor_StandUp), a choir statue woken too
const RISE_LOOK = new Set(['enemy_glasstouched', 'enemy_rite_risen']);   // (T6: the faithful get up off the floor where they lay down for the Rite, Lie_StandUp)
// (the Ember Throne, T6) the vessel: dark once Lucan's verse is sung (battle.dark), it gutters and rimes over (its sitdown and sit
// clips, as a figure sits); a rank of the faithful still on the floor then falls still where it stands (e.still: held in its
// idle's first frame). Lucan an ally (battle.lucan): bound, then singing, then sitting on the rim, his hands tied throughout
// (the story's); the Kindler a point (battle.kindler) preaching at the rim, then walking in in his shirtsleeves
const VESSEL_KIND = 'the_vessel';
const STILL_FPS = 6;   // (the faithful lying back down once the flame's out: their stand-up backwards, slower than they rose)
// (the final pass, the throne critic: the vessel, a cart wide in front of the Pit's mouth, hid the hole from the camera in
// the south-east) drawn further out from the mouth (the sim's spot, battle.js pitMouth, 2.5 tiles south of it) and a step
// smaller (BIG: 1, a boss's 1.16), so the mouth's far half and its kerb read over it
const VESSEL_DY = 2;
// (the Praetory, H4) the guard-lamp hung on its chain over the Barracks Chapel (battle.js e.hung, till Brother Cobb's key):
// drawn LAMP_AIR over the floor (anim.js; the figure's air, hybrid.js), and coming down in LAMP_FALL s when the chain
// goes; a Praetorian who fell while it burns lies where he fell (e.lying) and stands up again (Lie_StandUp, his spawn
// clip) when the lamp's light has gathered in him
const LAMP_KIND = 'guard_lamp';
// (Hollin Ford Barn, greenwood-plan.md §3: the barn-wights in "the ghost look the Fallen have") a kind drawn half seen,
// the room through it: its model's opacity 1 − this, as a Fallen member's is (hybrid.js fade). Its team ring stays
const GHOSTLY = /** @type {Record<string, number>} */ ({ enemy_barnwight: 0.32 });
// walk-cycle length in tiles (one full loop of the baked walk clip): frames advance with
// distance, so this sets the stride — hero/companion run (Running_A), skeleton shamble
const STRIDE = { hero: 4.5, skel: 3.2, walk: 2.2 };   // tiles a cycle, from the baked feet: the party's run ~50 px of screen travel, the Ashbound's shuffle ~36 px;
// a Walking_A figure (townsfolk, the Redhand, the robes) carries its own measured `stride` in its atlas JSON (actor-lab
// lab.js strideOf, art pass 6: 1.97–2.33), 2.2 when it has none. They had the run's 4.5, so their feet skated 2×. The
// goblins run (Running_A/B, measured the same way: 3.0–3.2): their short legs barely parted in a walk, and read as skating.
const strideOf = (atl, fallback) => (atl && atl.meta.stride) || (atl && ACTOR_STRIDE[atl.name]) || fallback;
// a model built in code carries no measured stride (the bake measures the KayKit walks only, actor-lab lab.js strideOf), so
// it took a man's 2.2: the golem stands twice a man's height, so its legs cycled twice as fast as its body moved, and the
// Kingstone drawn twice the golem's size (BIG) shuffled at 2.4 steps a second, its planted feet sliding at 7× its walk
// (the owner, 2026-11-16: "The stone king moves too fast for how big and heavy he is"; measured in Luminati, its foot
// bones on the manual clock). Its stride at its height: twice a man's
const ACTOR_STRIDE = /** @type {Record<string, number>} */ ({ creature_golem: 4.4, boss_furnace_nine: 5.7, boss_first_pilgrim: 5.0 });   // (Furnace Nine on the golem's walk, 2.6 men tall as baked)
const NO_WEATHER = Object.freeze({ kind: 'clear', k: 0 });
// a marsh world's marsh-lights: one over each mere big enough to hold one, at its middle, with its own phase (fx.wisps)
const WISPS = new WeakMap();
const wispsOf = (w) => { let l = WISPS.get(w); if (!l) { l = (w.pools || []).filter((p) => p.rx >= 6 && p.ry >= 5).map((p, i) => ({ x: p.cx, y: p.cy, ph: i * 2.39 })); WISPS.set(w, l); } return l; };

// A scene change (town ↔ overland, stairs, a load): black until the painter has the new scene built, then a fade in
const TRANSIT_FADE = 320;
// the quest markers' colours (quests.js markKinds): a side quest's gold, the main story's blue, any quest done green
const QUEST_SIDE = '#ffc840', QUEST_MAIN = '#6fb4ff', QUEST_DONE = '#8fe07a';
const VIEW_TILES = 25;             // tiles across the screen (was ~16, then 20; each step zooms out 20%)
/** a number over a fighter's head, short (the final critic: endgame hits ran to 5–7 digits, three to five stacked over a
 *  boss, unreadable and over his tell): as it is under 10,000, then 12.3k / 123k, then 1.23M / 12.3M
 *  @param {number} n @returns {string} */
export function shortNum(n) {
  const a = Math.abs(n), s = n < 0 ? '-' : '';
  if (a < 1e4) return '' + n;
  const [d, u] = a < 1e6 ? [1e3, 'k'] : [1e6, 'M'], v = a / d;
  return s + (v < 10 ? (Math.floor(v * 100) / 100) : v < 100 ? (Math.floor(v * 10) / 10) : Math.floor(v)) + u;
}

/** the player's zoom range, a factor on the default (pinch, the wheel, Graphics): a third and more each way */
export const ZOOM_MIN = 0.67, ZOOM_MAX = 1.5;
const PHONE_CSS = 390 / (VIEW_TILES * 16); // an iPhone 13 upright: CSS px per native px (≈ 0.98), the size of things elsewhere


/**
 * @param {HTMLCanvasElement} canvas  the taps' surface (never drawn: Luminati draws the world, src/render3d/hybrid.js
 *   setExternal) @param {any} sim @param {any} input
 */
// ?motion=arpg: the ARPG motion prototype (docs/arpg-motion-proposal.md), presentation only; CORPSE_S: how long one of
// the slain lies once the sim has let it go, the last CORPSE_SINK of it sinking; at most CORPSE_MAX at once
// (on by the URL or the menu's Developer → Prototypes: render3d/settings.js motionArpg)
const ARPG = typeof location !== 'undefined' && motionArpg();
// (the AAA look's `life`, a PROTOTYPE, docs/aaa-look-proposal.md: the camera's own motion, render/director.js, and a blow that
// holds the two in it, not the world, render/motion.js; off, the camera and its jolt are as they shipped)
const LIFE = typeof location !== 'undefined' && lookPart('life');
// (the AAA look's `fx`, a PROTOTYPE: blows, bolts, blades and the skills in fxlook.js handed to the painter as things, not
// stroked into the light plane; off, all of it as it shipped)
const FXP = typeof location !== 'undefined' && lookPart('fx');
const CORPSE_S = 3.5, BOSS_CORPSE_S = 7, CORPSE_MAX = 10;
// (dev, localhost: each swing's blade as the effects drew it this frame, from the foot point: tools/capture/motion.mjs)
const DEV_BLADES = typeof location !== 'undefined' && /[?&]dev\b/.test(location.search) && /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
export function createRenderer(canvas, sim, input) {
  /** @type {(() => any) | null} */ let ringClock = null;   // the Kingstone's hour (ui/ring.js: the device's clock), for the minimap's old stones

  // the overlay: the minimap, names, bars, numbers, the banner and the joystick, over the painter's world
  const overlay = document.createElement('canvas');
  overlay.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:2;';
  document.body.appendChild(overlay);
  const octx = overlay.getContext('2d');

  let S = 3, baseS = 3, zoom = 1, vw = 0, vh = 0, nvw = 0, nvh = 0;
  // the time of day outdoors (daylight.js): the sim's clock, or a held look (the title's dusk, ?dev&tod=);
  // a change of hold eases over SKY_EASE ms instead of cutting
  const sky = makeSky(), skyNow = makeSky(), skyFrom = makeSky(), SKY_EASE = 1500;
  let skyHoldT = /** @type {number|null} */ (null), skyEase0 = -1e9, lastNow = 0;
  let sEMI;                                          // the window's emissive plane: the effects' light (native px)
  let terrValid = false;                             // the painter has this scene built (render: ext.ready)

  function resize() {
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    vw = Math.floor(window.innerWidth * dpr);
    vh = Math.floor(window.innerHeight * dpr);
    canvas.style.width = window.innerWidth + 'px'; canvas.style.height = window.innerHeight + 'px';
    overlay.width = vw; overlay.height = vh;
    overlay.style.width = window.innerWidth + 'px'; overlay.style.height = window.innerHeight + 'px';
    // CSS px per native px. A phone held upright fits VIEW_TILES across (the owner: on an iPhone 13 it's right). Any
    // other screen keeps things about that size and shows more world, instead of blowing the same 25 tiles up to fill
    // a desktop window (the owner, 2026-10-03: "too zoomed in" there): the phone's own size on a touch screen (so
    // turning a phone sideways keeps the figures' size), a quarter larger with a mouse (a desk is viewed from further).
    const cw = window.innerWidth, fit = cw / (VIEW_TILES * TW);
    const touch = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches), upright = touch && cw <= 500;
    const css = upright ? fit : Math.min(fit, PHONE_CSS * (touch ? 1 : 1.25));
    // Device px per native px: fractional; never under one. (Its floor
    // was 1.5, from when 25 tiles filled any window: on a 1× desktop that overrode the cap, 1.5 for 1.22, owner 2026-10-04.)
    baseS = Math.max(1, css * dpr);
    scaleTo();
  }
  // the player's zoom (the owner, 2026-11-10: "let me zoom in and out by the current default camera zoom by at least
  // 33%"): a factor on the scale, ZOOM_MIN..ZOOM_MAX of the default; Luminati's camera, the overlay and every tap follow S
  function scaleTo() {
    S = baseS * zoom;
    nvw = Math.ceil(vw / S) + 2; nvh = Math.ceil(vh / S) + 2;
    if (!sEMI || sEMI.length !== nvw * nvh * 4) sEMI = new Uint8Array(nvw * nvh * 4);   // (the fights' light, on black, for the painter to lay over its world: hybrid.js)
    terrValid = false;
  }
  window.addEventListener('resize', resize); resize();
  // The HUD row's bottom edge, in CSS px: it sits under the phone's safe area (an iPhone's camera island
  // pushes it ~60 px down), so everything drawn along the top (minimap, room pill, boss bar, labels)
  // keys off it rather than a fixed height that fit a desktop and overlapped on a phone.
  let hudB = 50, hudL1 = 30;   // (hudL1: the bar's line 1, which the minimap hangs under: docs/hud-mockup.html)
  // ...and the party's column down the left on a phone held sideways (ui/party.js sets --party-side, CSS px; 0 when
  // the cards sit along the bottom): the camera centres the hero in the rest of the screen
  // and the notch's inset on the right, if it's there (ui/safearea.js's probe): the minimap and the room pill keep clear of it
  let sideL = 0, safeR = 0, safeL = 0;
  const measureHud = () => {
    const h = typeof document !== 'undefined' && document.getElementById('hud'); if (h) hudB = Math.max(40, h.getBoundingClientRect().bottom);
    const l1 = typeof document !== 'undefined' && document.getElementById('hudL1'); hudL1 = l1 ? Math.max(24, l1.getBoundingClientRect().bottom) : hudB - 24;
    if (typeof document !== 'undefined') {
      sideL = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--party-side')) || 0;
      const pr = document.getElementById('safeProbe'), ps = pr && getComputedStyle(pr); safeR = ps ? parseFloat(ps.paddingRight) || 0 : 0; safeL = ps ? parseFloat(ps.paddingLeft) || 0 : 0;
    }
  };
  measureHud(); window.addEventListener('resize', () => { measureHud(); requestAnimationFrame(measureHud); }); setInterval(measureHud, 1000);
  const MM_CSS = 96, MM_PAD = 6, MM_RIGHT = 12;                // the minimap's size and margins (CSS px; + the notch's inset, safeR): its frame's
  // right edge lines up with the bar's gold and cinders and the compass and Journal (12 px in)
  const mmTop = () => hudL1 + 6 + MM_PAD;                        // the map's top edge (CSS px): its frame 6 px under the bar's line 1, which
  // leaves line 2 and 3's left column clear (they stop 118 px short); the buttons hang under the frame (compass.js, journal.js: --hud-l1 + 122 / + 174)

  /* ── load-time bakes: props ─────────────────────────────────────────────── */
  let props = buildProps(sim.world.seed);


  // ── Actor atlases (tools/actor-lab/bake.cjs): only their JSON here, the clips' columns and rows, the cell size, the
  // weapon anchors and the walk's stride, which the animator (anim.js) and the weapons' effects (fx.js) read. The painter
  // draws the people (as models, or from the same atlas's albedo: tools/render3d/world.js); this never decodes it (it
  // did, every atlas into per-frame sprites, for Emberlit's painting: docs/luminati-only-cleanup.md step 4). Until its
  // JSON is in, a figure isn't drawn.
  let heroAtlas = null, outMap = null;
  const pickAnim0 = createAnimator();                  // per-unit clip playback (anim.js)
  // ?motion=arpg (a PROTOTYPE, docs/arpg-motion-proposal.md): the models posed by motion.js over the animator's pick (a.mo:
  // continuous facing, crossfades, time-warped swings, flinches, falls; world.js poseMotion), the slain kept a while; off,
  // the animator alone, as before
  let motion = null;
  if (ARPG) fetch('./assets/motion/motion.json').then((r) => r.json()).then((t) => { motion = createMotion(sim, t, inTell, { life: LIFE, feel: () => feelMul }); }).catch((e) => console.warn('[motion]', e));
  const pickAnim = !ARPG ? pickAnim0 : (u, atl, o) => { const a = pickAnim0(u, atl, o); if (motion) a.mo = motion.step(u, atl, o, a); return a; };
  const corpses = new Map();                           // (?motion=arpg) a slain foe the sim has let go: its last draw, kept CORPSE_S

  const fx = createFX();                               // weapon trails / glints / cast shimmer + hit sparks (fx.js)
  const sfx = createSkillFX(fx.primitives, FXP ? { skip: FX_AURAS } : {});            // each class skill's own effect, and what it leaves on people (skillfx.js)
  const skelAtlases = [], enemyAtlases = new Map();   // actor name → atlas, or a promise while it loads
  const actorAtlas = (name) => {                       // any actor's atlas by name, loaded on first ask (null until it's in)
    const a = enemyAtlases.get(name);
    if (a === undefined) enemyAtlases.set(name, loadActorAtlas(name, name.startsWith('boss_') ? 1.3 : 1).then((x) => { enemyAtlases.set(name, x); return x; }).catch(() => { enemyAtlases.set(name, null); }));
    return a && a.meta ? a : null;
  };
  const enemyAtlas = (kind) => actorAtlas(ENEMY_ACTOR[kind] || 'skeleton_minion');
  // a floor's family, loaded before its first wave (battle.js FAMILIES): no enemy pops in undrawn
  const preloadFamily = () => { const w = sim.world; if (w.kind === 'overland') { for (const q of w.pickets || []) enemyAtlas(q.kind); return; } if (w.kind !== 'dungeon') return; for (const id of [undefined, ...(w.level && w.level.plan ? w.level.rooms.map((r) => r.id) : [])]) { const F = familyOf(w, id); for (const k of [...F.melee, ...F.ranged, F.elite]) enemyAtlas(k); } const b = bossAt(w.site, w.depth || 0); if (b) enemyAtlas(b); };   // (an authored floor's rooms each their own foes)
  // An atlas is a JSON of rects plus PNGs, and a re-bake moves the rects. A browser (or host) that
  // cached one half and not the other slices from the wrong place: a stairwell drawn blank. So the
  // small JSON is always revalidated, and the PNGs are asked for at a version hashed from it.
  const atlasMeta = (url) => fetch(url, { cache: 'no-cache' }).then((r) => r.text()).then((t) => {
    let h = 0x811c9dc5; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 0x01000193);
    return { meta: JSON.parse(t), v: (h >>> 0).toString(36) };
  });
  // scale: how tall against a man (a boss 1.3×). The bake makes the bosses tall (73 px; art pass 9), so their atlas
  // comes as it is; one baked smaller (88-px cells at 56 px) has its cell, foot point and weapon anchors scaled up to it
  async function loadActorAtlas(name, scale = 1) {
    const { meta: m0 } = await atlasMeta(`./assets/actors/${name}.json`), k = scale * 88 / m0.cw;
    return { name, meta: Math.abs(k - 1) > 0.04 ? scaledMeta(m0, k) : m0 };
  }
  const scaledMeta = (m, k) => ({ ...m, cw: Math.round(m.cw * k), ch: Math.round(m.ch * k), ax: Math.round(m.ax * k), ay: Math.round(m.ay * k),
    ...(m.anchors ? { anchors: Object.fromEntries(Object.entries(m.anchors).map(([sl, A]) => [sl, A.map((n) => Math.round(n * k))])) } : {}) });
  const firstLoads = [];                               // what the boot's loading screen waits for (`ready`)
  firstLoads.push(loadActorAtlas('hero_knight').then((a) => { heroAtlas = a; partyAtlases.hero_knight = a; }).catch(() => {}));   // the default look; a created hero's own look loads via partyAtlas
  SKELETONS.forEach((n, i) => firstLoads.push(loadActorAtlas(n).then((a) => { skelAtlases[i] = a; enemyAtlases.set(n, a); }).catch(() => {})));

  // ── Environment atlases (tools/actor-lab/bake-env.cjs): only their JSON here, each sprite's rect, foot and size, for
  // the outdoor minimap's structures, a service's building under a tap and the farm beasts' frames. The painter stands
  // the sprites it keeps from the albedo itself (tools/render3d/world.js placeEnv). Two are live at a time: the shared
  // base ('env': trees, rocks, props) and the current region's town buildings ('town-<region>').
  let envMeta = null;                                  // { sprites: id → meta (+ .atlas) } merged across loaded atlases
  let envGen = 0;                                      // bumped as each atlas lands (the beasts' list is rebuilt)
  const envAtlases = new Set();
  function loadAtlas(name) {
    if (envAtlases.has(name)) return null;
    envAtlases.add(name);
    return atlasMeta(`./assets/env/${name}.json`).then(({ meta: m }) => {
      envMeta = envMeta || { sprites: {} };
      for (const [id, sm] of Object.entries(m.sprites)) envMeta.sprites[id] = { ...sm, atlas: name };
      outMap = null; envGen++;
    }).catch(() => envAtlases.delete(name));
  }
  const wantAtlases = () => [loadAtlas('env'), sim.world.kind !== 'dungeon' && !sim.world.city ? loadAtlas('town-' + (sim.world.region || 'vale')) : null];   // env carries the dungeon's stair too (Solmere has no cards: its kit is merged in 3D, docs/solmere-plan.md C2)
  firstLoads.push(...wantAtlases());
  // bolts: tiny emissive sprites (firebolt ember, soul-bolt violet, a goblin's hex green, crossbow quarrel steel)
  const bolts = {};
  function boltSprite(kind) {
    if (bolts[kind]) return bolts[kind];
    const w = 7, h = 7, sp = { w, h, ax: 3, ay: 3, mask: new Uint8Array(w * h), alb: new Uint8Array(w * h * 3), nrm: new Uint8Array(w * h * 3), emi: new Uint8Array(w * h) };
    const col = kind === 'tally' ? [196, 168, 112] : kind === 'fire' ? [255, 170, 80] : kind === 'soul' ? [190, 150, 255] : kind === 'hex' ? [160, 235, 110] : kind === 'spirit' ? [150, 235, 215] : kind === 'marsh' ? [200, 240, 205] : kind === 'web' ? [232, 230, 214] : kind === 'firespit' ? [255, 120, 40] : [210, 210, 220], glow = kind === 'fire' || kind === 'firespit' ? 5 : kind === 'soul' ? 2 : kind === 'hex' ? 1 : kind === 'spirit' ? 8 : kind === 'marsh' ? 10 : 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      // a round orb, a hot core in a coloured rim (a 2.9 radius took the whole 5 × 5 square and read as a square tile at
      // any zoom: art critic pass 16, the effects' strips)
      const d = Math.hypot(x - 3, y - 3); if (d > (kind === 'bolt' ? 1.6 : kind === 'tally' ? 2.1 : 2.5)) continue;
      const j = y * w + x, hot = kind !== 'bolt' && kind !== 'tally' && d < 1.2, c = hot ? [col[0] + (255 - col[0]) * 0.6, col[1] + (255 - col[1]) * 0.6, col[2] + (255 - col[2]) * 0.6] : col;
      sp.mask[j] = 1; sp.alb.set(c, j * 3); sp.nrm.set([127, 160, 250], j * 3); sp.emi[j] = d < (kind === 'fire' ? 2.6 : 1.8) ? glow : 0;   // (fire: the whole orb burns, lava-hot; with ember at its core it read a dull tan at night)
    }
    return (bolts[kind] = sp);
  }
  // an arrow: a short line along its flight on screen (q of 16 headings), steel head forward, pale
  // fletching behind, both glinting; baked once per heading
  // (the final pass, art critic pass 16: the crossbow's quarrel was a 3-pixel dot) a quarrel: the same line, short and
  // stubby (7 px, not 13), a dark shaft, a broad steel head glinting, two stiff vanes; q of 16 headings
  function arrowSprite(q, quarrel = false) {
    const key = (quarrel ? 'quarrel' : 'arrow') + q; if (bolts[key]) return bolts[key];
    const w = 15, h = 15, sp = { w, h, ax: 7, ay: 7, mask: new Uint8Array(w * h), alb: new Uint8Array(w * h * 3), nrm: new Uint8Array(w * h * 3), emi: new Uint8Array(w * h) };
    const a = (q / 16) * Math.PI * 2, dx = Math.cos(a), dy = Math.sin(a), L = quarrel ? 3 : 6;
    for (let t = -L; t <= L; t++) for (const o of quarrel && t >= L - 1 ? [-0.5, 0.5] : [0]) {   // (a quarrel's head two pixels broad)
      const x = Math.round(7 + dx * t - dy * o), y = Math.round(7 + dy * t + dx * o), j = y * w + x;
      sp.mask[j] = 1; sp.alb.set(t >= L - 1 ? [215, 220, 230] : t <= -L + (quarrel ? 0 : 1) ? [240, 232, 214] : quarrel ? [120, 92, 64] : [196, 146, 90], j * 3); sp.nrm.set([127, 160, 250], j * 3);
      if (t >= L - 1 || t <= -L + (quarrel ? 0 : 1)) sp.emi[j] = 7;               // a frost glint at the head and the fletching: it reads in the dark
    }
    return (bolts[key] = sp);
  }
  // companions (hired party members) — atlases load on first use
  const partyAtlases = {};
  let cast = {};                                      // content/npcs/*.json by id (setCast): each NPC's look and name
  const npcPres = new Map();                          // NPC id → its animation state (never on the sim's objects)
  // The crowd (critic pass 11f, scored against the owner's reference: its village is busy with people at work,
  // ten or more a frame; ours had its nine named townsfolk). Unnamed villagers (npc_villager_1–4) stroll from one
  // open spot of the square or the high street to another, wait a while, and go on. Presentation only: the sim
  // knows nothing of them, they're never tapped or saved, and their walk is the renderer's own (a seeded LCG).
  const CROWD_N = 8, CROWD_SPEED = 1.3, crowds = new WeakMap(), CROWD_LOOK = { flash: 0, dissolve: 0 };
  // (v1.53) a town's passers-by in its region's people: Ashgate's miners and mill-hands in the Reach, villagers elsewhere
  const crowdLook = (world) => (world.region === 'reach' ? 'npc_miner_' : 'npc_villager_');   // passers-by never x-ray through a wall: a hidden one is just out of sight
  function crowdOf(world) {
    let c = crowds.get(world); if (c) return c;
    c = [];
    if (world.kind === 'town' && world.hub && !world.city) {   // (not Solmere's: its crowd is its stand-ins, C5; no Solmere people, plan §2)
      let s = (world.seed ^ 0x9e3779b9) >>> 0; const rnd = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
      const H = world.hub, spots = [];
      for (let t = 0; t < 400 && spots.length < 48; t++) {          // open spots: the square, and the high street to the gate
        const onStreet = rnd() < 0.3, x = onStreet ? 84 + rnd() * 24 : H.x + (rnd() - 0.5) * H.r * 1.6, y = onStreet ? 77 + rnd() * 6 : H.y + (rnd() - 0.5) * H.r * 1.6;
        if (!onStreet && Math.hypot(x - H.x, y - H.y) > H.r - 3) continue;
        if (isWalkable(world, x, y) && isWalkable(world, x + 0.6, y) && isWalkable(world, x, y + 0.6)) spots.push([x, y]);
      }
      for (let i = 0; i < CROWD_N && spots.length > 2; i++) { const [x, y] = spots[(rnd() * spots.length) | 0];
        c.push({ x, y, tx: x, ty: y, wait: rnd() * 4000, look: crowdLook(world) + (1 + (i % 4)), fx: 0, fy: 1, moving: false, u: { fidgetN: 0, lookN: 0, h: i * 977, seed: rnd(), next: 1e15, near: false } }); }
      c.spots = spots; c.rnd = rnd; c.last = 0;
    } else if (world.arena) {
      // the Bowl's crowd (the Quarry Ring, convert.js arena): on the far ledges, still, facing the sand; on the near side
      // nobody, the camera's side kept clear (docs/level-design-rules.md §1.1)
      let s = 0xb0e1; const rnd = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
      const r = world.level.descentRoom, A = (r.x1 - r.x0 + 1) / 2, B = (r.y1 - r.y0 + 1) / 2, mx = (r.x0 + r.x1 + 1) / 2, my = (r.y0 + r.y1 + 1) / 2;
      for (const [past, n] of [[5, 7], [11, 6], [17, 5]]) for (let i = 0; i < n; i++) {
        const t = -Math.PI * 0.97 + ((i + 0.5 + (rnd() - 0.5) * 0.5) / n) * Math.PI * 0.95, k = 1 + past / ((A + B) / 2);   // (the far half, west round to north-east)
        if (Math.abs(t + Math.PI / 2) < 0.22) continue;                                                                         // (not over the gate)
        const x = mx + Math.cos(t) * A * k, y = my + Math.sin(t) * B * k;
        c.push({ x, y, tx: x, ty: y, wait: 1e15, look: 'npc_villager_' + (1 + (c.length % 4)), fx: mx - x, fy: my - y, moving: false, u: { fidgetN: 0, lookN: 0, h: c.length * 977, seed: rnd(), next: 1e15, near: false } });
      }
      c.spots = []; c.rnd = rnd; c.last = 0;
    }
    crowds.set(world, c); return c;
  }
  const clearWalk = (world, ax, ay, bx, by) => { const n = Math.ceil(Math.hypot(bx - ax, by - ay) / 0.5); for (let k = 1; k <= n; k++) if (!isWalkable(world, ax + (bx - ax) * k / n, ay + (by - ay) * k / n)) return false; return true; };
  function stepCrowd(world, c, now) {
    const dt = Math.min(0.1, c.last ? (now - c.last) / 1000 : 0); c.last = now;
    for (const v of c) {
      const dx = v.tx - v.x, dy = v.ty - v.y, d = Math.hypot(dx, dy);
      if (d > 0.05) { const st = Math.min(d, CROWD_SPEED * dt); v.x += dx / d * st; v.y += dy / d * st; v.fx = dx; v.fy = dy; v.moving = true; continue; }
      v.moving = false; v.wait -= dt * 1000;
      if (v.wait > 0) continue;
      for (let t = 0; t < 8; t++) {                                   // the next spot: near enough, and a clear walk to it
        const [x, y] = c.spots[(c.rnd() * c.spots.length) | 0];
        if (Math.hypot(x - v.x, y - v.y) < 18 && clearWalk(world, v.x, v.y, x, y)) { v.tx = x; v.ty = y; break; }
      }
      v.wait = 1500 + c.rnd() * 5000;
    }
  }
  // the person you're talking to (sim 'dialogue' … 'talkEnded'): they turn to you, greet you and talk with their
  // hands; you turn to them (art pass 6: both stood as they were, often back to back)
  let talkingTo = null, greet = null;
  sim.bus.on('dialogue', ({ npc }) => { talkingTo = greet = npc; });
  sim.bus.on('talkEnded', () => { talkingTo = greet = null; });
  // each townsperson's own beat: an idle phase and a gesture rhythm from their id, so the square doesn't
  // breathe and wave in unison (it did: every NPC had seed 0.61 and the same fidget schedule)
  const idHash = (id) => { let h = 0x811c9dc5; for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 0x01000193); return h >>> 0; };
  // farm beasts at their ease (beasts.js): a struct with idle frames baked beside it leaves the static bake, all but its
  // ground shadow, and is stamped each frame instead, on a timeline of its own
  const isBeast = (id) => !!(envMeta && envMeta.sprites[id + '~tl']);
  let beasts = [], beastWorld = null, beastGen = -1;
  function beastList() {
    if (beastWorld === sim.world && beastGen === envGen) return beasts;
    beastWorld = sim.world; beastGen = envGen;
    return (beasts = (sim.world.structs || []).filter((st) => isBeast(st.id)).map(beastOf));
  }
  // a rogue is drawn with what they shoot with (sim items.js `shot`; the atlases: actor-lab bake.json),
  // in their dagger look until that atlas has loaded
  const RANGED_LOOK = { bow: '_bow', longbow: '_longbow', crossbow: '_hxbow', heavy: '_xbow' };
  // (Wren, the Fens' found rogue, has hers too: baked as the rogue's, from her own look; tools/actor-lab CP2B/L/X/H)
  const memberAtlas = (m, base) => { const k = (base === 'hero_rogue' || base === 'hero_wren') && shotOf(m); return (k && partyAtlas(base + RANGED_LOOK[k])) || partyAtlas(base); };
  const partyPending = new Map();                     // name → its load, for `ready` (the restored party's looks load behind the loading screen)
  const partyAtlas = (name) => { if (!(name in partyAtlases)) { partyAtlases[name] = null; partyPending.set(name, loadActorAtlas(name).then((a) => { partyAtlases[name] = a; }).catch(() => {})); } return partyAtlases[name]; };
  const MEMBER_LOOK = { fighter: 'hero_barbarian', rogue: 'hero_rogue', mage: 'hero_mage', cleric: 'hero_cleric', shaman: 'hero_shaman' };

  const fol = [];                                     // smoothed companion draw positions

  // (C5, docs/solmere-plan.md §7, §10) Solmere's other heroes, the stand-ins (sim world.standins): their presentation by id
  // (the animator's state, the band they're drawn in, where they were drawn, an emote's chip, their hero for the day), never
  // on the sim's objects; and the frame's arrays for others.js, made once
  const othersPres = new Map(), OMAX = 96, oList = /** @type {any[]} */ ([]);
  const oDist = new Float32Array(OMAX), oPrev = new Uint8Array(OMAX), oBand = new Uint8Array(OMAX), oOrder = new Int32Array(OMAX), oKey = new Float32Array(OMAX), oSeen = new Uint8Array(OMAX), oPlate = new Uint8Array(OMAX);
  const OTHER_LOOK = { flash: 0, fade: 0 }, OWN_CHIP = { own: true }, EMOTE_MS = 2000;
  let otherWords = /** @type {any} */ (null), heroWave = -1e9, heroEmoteUntil = 0, waveBack = /** @type {{ id: string, at: number } | null} */ (null);
  let bubble = /** @type {{ id: string, text: string, until: number, lines: string[] | null, px: number } | null} */ (null);
  const oStats = { n: 0, drawn: 0, models: 0, full: 0, sprites: 0, plates: 0 };
  /** an emote on a stand-in: its gesture (the figures' fidget, or their look for a shrug: no wave clip in the bake) and the
   *  one-word chip over its name for two seconds @param {any} u @param {string} kind @param {number} now */
  const setEmote = (u, kind, now) => { u.emote = kind; u.emoteUntil = now + EMOTE_MS; if (kind === 'shrug' || kind === 'point') u.lookN++; else u.fidgetN++; };
  /** the class sigils as images, cream on the chip's dark (ui/classicons.js), made once each */
  const sigils = /** @type {Record<string, HTMLImageElement>} */ ({});
  const sigilOf = (cls) => { let im = sigils[cls]; if (!im) { im = sigils[cls] = new Image(); im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(classSvg(cls, '#efe4cf')); } return im.complete && im.naturalWidth ? im : null; };
  // the city's minimap (tools/worldmap/minimap.mjs: assets/maps/minimap-solmere.png, its .json the tile at its corner)
  let cityMap = /** @type {{ img: HTMLImageElement, x0: number, y0: number, px: number, w: number, h: number } | null | false} */ (null);


  // The Abbess's water under another painter (hybrid.js lays it as tile squares; the boss pass): the glints paintHazards
  // puts in the bake's emissive, here as the effects' light, a few a frame where the water lies
  const GLINT = [70, 170, 200];
  function floodGlints(b, proj, now) {
    const t = Math.floor(now / 500), lim = b.flood * (b.floodStep || 1), P = fx.primitives;
    for (const [k, d] of b.edge) {
      if (d > lim) continue;
      const c = k.indexOf(','), tx = +k.slice(0, c), ty = +k.slice(c + 1);
      if (((tx * 31 + ty * 17 + t * 7) % 23 + 23) % 23) continue;
      const q = proj(tx + 0.25 + ((tx * 7 + t) % 5) * 0.12, ty + 0.25 + ((ty * 3 + t) % 5) * 0.12);
      if (q.sx < -8 || q.sy < -8 || q.sx > nvw + 8 || q.sy > nvh + 8) continue;
      P.depth(q.key - 0.3, q.sy, q.h); P.disc(q.sx, q.sy, 1.8, 0.9, 1); P.mark(q.sx, q.sy, 1.2); P.flush(GLINT);
    }
  }

  let transit = null;                                  // { fadeFrom }: a scene change, black until the painter has built it, then a fade in

  // the render clock (dev slow motion runs it slow, ?dev&manual steps it): everything timed on screen reads this, so a
  // capture on the manual clock is the same pixels every run (the numbers and the camera's jolt read the wall clock
  // once, and came out at random in captures: art-review.md)
  let clockNow = 0;
  const clock = () => clockNow || performance.now();
  // descending / restoring rebuilds the world — rebuild seed-keyed props + re-bake.
  const withExit = (p) => ({ ...p, exit: p.stairs });          // the dungeon's way back up reuses the stair sprite
  props = withExit(props);
  let banner = null;
  let bannerNext = null;   // (a banner that follows the one up when it's done, on the renderer's clock: Brine Cross's two, v1.152)
  const sceneTitle = () => (sim.world.kind === 'dungeon' ? `${sim.world.siteName || 'The Old Barrows'} · ${floorWords(sim.world.site).floor} ${sim.state.depth + 1}` : sim.world.name);   // (H2: a climbing site's floors are floors, not depths)
  const hiddenHere = (L) => !!L.site && !siteOpen(L.site, sim.state.revealed || []);   // a site not found yet has no name on the Vale
  sim.bus.on('levelChanged', () => { liveBolts.clear(); transit = { fadeFrom: 0 }; fol.length = 0; props = withExit(buildProps(sim.world.seed)); terrValid = false; outMap = null; wantAtlases(); preloadFamily(); banner = { text: sceneTitle(), until: clock() + 2600 }; });
  preloadFamily();
  banner = { text: sceneTitle(), until: clock() + 2600 };

  // v1.47 (the owner: "fx should be a bit more dynamic visually like an arpg"): a bolt streaks (its last few points),
  // bursts where it lands, and a fallen foe's light goes up. Presentation only, keyed by the sim's own objects.
  const trails = new WeakMap(), gone = new WeakSet();
  // (H4, the Barracks Chapel) the guard-lamp on its chain: how high it hangs now (LAMP_AIR while e.hung; the chain let go, it
  // drops in LAMP_FALL s, falling as a weight does); the guard lying and standing (the enemy loop); Brother Cobb's figure's
  // own playback; the chain's telling (bossLampDown coming), for his key and the chain's shiver (hybrid.js lampOf)
  const lampWas = new WeakMap(), lainAt = new WeakMap(), stood = new WeakSet(), cobbPres = new WeakMap();
  // (T6, the Ember Pit) the Kindler's figure's own playback, by the fight; Lucan down and up again; the vessel of the fight; which
  // of the Kindler's lines from the rim have been said this fight
  const kindPres = new WeakMap(), lucanDown = new WeakMap(), lucanUp = new WeakMap(), saidIn = new WeakMap(), vesselDarkAt = new WeakMap(), stillAt = new WeakMap();   // (stillAt: when one of the faithful fell still, the final pass)
  const vesselOf = (S) => (S.world.enemies || []).find((o) => o.kind === VESSEL_KIND) || null;
  function finaleLines(e) {
    const B = sim.battle; let said = saidIn.get(B); if (!said) saidIn.set(B, (said = new Set()));
    const say = (k, text, sub) => { if (said.has(k)) return; said.add(k); bannerNext = { text, sub, for: 3400, small: true }; };
    if (e.rank && e.kind === 'rite_risen' && B.kindler.state === 'preach') say('rank', 'The Kindler, from the rim', FINALE_LINES.rankCut);
    if (e.lucanGuard && B.kindler.state === 'preach') say('guard', 'The Kindler, from the rim', FINALE_LINES.guardDown);
  }
  /** @type {{ at: number, id: number, wind: number } | null} */ let lampTurn = null;
  function lampAir(e, now) {
    let s = lampWas.get(e); if (!s) lampWas.set(e, (s = { hung: !!e.hung, drop: e.hung ? null : -1e9 }));
    if (e.hung) { s.hung = true; s.drop = null; return LAMP_AIR; }
    if (s.drop == null) s.drop = now;
    const f = Math.min(1, (now - s.drop) / 1000 / LAMP_FALL); return LAMP_AIR * (1 - f * f);
  }
  // fire landing (the owner, 2026-11-08: "more explosion fx on hit"): a moment of light thrown on the room round it, in
  // the lighting pass's third slot while it lasts (the nearer lamp keeps the second), and on Luminati one of its own lights
  const blasts = [];
  function blast(x, y, now, life, amp) { blasts.push({ x, y, t0: now, life, amp }); if (blasts.length > 6) blasts.shift(); }
  /** the brightest blast now, with its strength 0..amp, or null */
  function blastNow(now) {
    let best = null, bk = 0;
    for (let i = blasts.length - 1; i >= 0; i--) { const b = blasts[i], a = (now - b.t0) / 1000 / b.life; if (a >= 1) { blasts.splice(i, 1); continue; } if (a < 0) continue; const k = b.amp * (1 - a) * (1 - a); if (k > bk) { bk = k; best = b; } }
    return best ? { x: best.x, y: best.y, k: bk } : null;
  }
  // (the Reach's, docs/art-critic-pass-reach-fx.md) the moments the painter answers in its own pieces: a burst of its
  // particles a puff ({ kind, x, y }, sim tiles: 'strike' Oruth's hammer on his anvil, 'arm' a wight rising re-armed,
  // 'spoil' a spoiled piece's smoke, 'vent' slag let go), handed on with the next frame and gone
  const puffs = [];
  // Oruth at his anvil ('bossForge' for its t): each blow on the beat skillfx.js draws (FORGE_BEAT) lights the room a
  // moment (a blast, the fire landing's light) and throws the painter's sparks, at his anvil wherever he stands now
  const forges = [];
  // (look `fx`) the frame's blows and landings for the painter's own effects (hybrid.js, look/fx.js), and the bolts in flight
  const fxEv = [], fxBolts = [], fxName = new Map(); const fxTell = (/** @type {string} */ k, /** @type {number} */ x, /** @type {number} */ y, /** @type {any} */ o = {}) => { fxEv.push({ k, x, y, ...o }); if (fxEv.length > 48) fxEv.shift(); };
  function forgeBeat(now) {
    for (let i = forges.length - 1; i >= 0; i--) {
      const f = forges[i], s = (now - f.t0) / 1000; if (s >= f.T) { forges.splice(i, 1); continue; }
      const e = (sim.world.enemies || []).find((o) => o.id === f.by); if (!e || e.hp <= 0) { forges.splice(i, 1); continue; }
      for (; s >= FORGE_BEAT.first + f.n * FORGE_BEAT.every && FORGE_BEAT.first + f.n * FORGE_BEAT.every < f.T; f.n++) {
        const x = e.x + FORGE_AT.dx, y = e.y + FORGE_AT.dy;
        blast(x, y, now, 0.28, 0.85); puffs.push({ kind: 'strike', x, y });
      }
    }
  }
  // the warnings under way, for another painter's ground (Luminati's markers): where each is now, followed by id while the
  // shooter and its mark move, the shot's start held from its release (as skillfx.js draws it)
  const warns = [];
  const foeById = (id) => (sim.world.enemies || []).find((q) => q.id === id) || null;
  const memberById = (id) => { const i = sim.state.party.findIndex((q) => q.id === id); return i < 0 ? null : i === 0 ? sim.state.player : sim.state.party[i]; };
  /** @param {number} now @returns {{ x: number, y: number, tx: number, ty: number, p: number, hit: number, heavy: boolean, lane: boolean, boss: boolean }[]} */
  function warnsNow(now) {
    const out = [];
    for (let i = warns.length - 1; i >= 0; i--) {
      const W = warns[i], e = W.e, t = (now - W.t0) / 1000, T = e.wind + e.fly;
      if (t >= W.life) { warns.splice(i, 1); continue; } if (t < 0) continue;
      const a = foeById(e.by), b = memberById(e.tid);
      if (t >= e.wind && !W.lock) W.lock = a ? { x: a.x, y: a.y } : { x: e.x, y: e.y };
      const A = W.lock || (a ? { x: a.x, y: a.y } : { x: e.x, y: e.y }), B = b && b.x !== undefined ? b : { x: e.tx, y: e.ty };
      out.push({ x: A.x, y: A.y, tx: B.x, ty: B.y, p: Math.min(1, t / T), hit: t >= T ? 1 - (t - T) / 0.16 : 0, heavy: !!e.heavy, lane: !!e.bolt, boss: !!e.boss });
    }
    return out;
  }
  // the skills Luminati draws in its own looks (skillfx.js LUM_LOOKS: world.js placeSpells), from the cast (Frost Nova's
  // frost painted, Turn Undead's glyph drawn) to the landing and after; Firebolt and Shield Wall in its pieces beside our
  // light (LUM_ALSO: Shield Wall's dome and Arcane Ward's ring follow the state, auras below); and the holds it draws on
  // foes (LUM_HOLDS: a stun's or a knockdown's stars). The owner's picks, final (2026-11-09: the ?tierlooks review went)
  const LUM_SPELLS = new Set(LUM_LOOKS), LUM_ALSO = new Set(['firebolt', 'shield_wall']), lumHolds = new Set(LUM_HOLDS);
  const SPELL_LIFE = { frost_nova: 2.7, turn_undead: 1.2, mend: 1.0, bless: 1.4, cleave: 0.8, firebolt: 1.2, shield_wall: 0.9,
    vault: 1.8, cutting_wave: 0.9, kidney_shot: 0.8, fan_of_knives: 0.7, shadowstep: 1.3, caltrops: 6, flare: 1.4, gather: 0.9,
    sanctuary: 4, consecrate: 8, revive: 1.7, judgement: 1.7, old_marks: 0.8, spirit_totem: 8, thunder_drum: 0.9, ...(FXP ? FX_LIFE : {}) }, spells = [];
  const boltIds = new WeakMap(); let boltN = 0;
  let spellN = 0;
  function spellEvent(e, now) {
    if (e.at === 'cast') { spells.push({ e, key: `${e.id}:${++spellN}`, seed: (spellN * 7919) % 8192, t0: now, land: null }); if (spells.length > 12) spells.shift(); return; }
    if (e.id === 'shield_wall') e = { ...e, reached: (sim.world.enemies || []).filter((f) => f.hp > 0 && !f.dead && Math.hypot(f.x - e.x, f.y - e.y) < 7).map((f) => ({ id: f.id, x: f.x, y: f.y })) };   // (the foes it turns: battle.js taunt, 7 tiles)
    if (e.id === 'shadowstep' && (e.at === 'go' || e.at === 'land')) {   // (v1.111: her dash's start is its look's landing, her coming out its strike)
      const D = [...spells].reverse().find((q) => q.e.id === e.id && q.e.by === e.by && q.hit == null);
      if (e.at === 'go') { if (D) { D.land = now; D.e = { ...D.e, air: e.air }; } else spells.push({ e, key: `${e.id}:${++spellN}`, seed: (spellN * 7919) % 8192, t0: now, land: now }); }
      else if (D && D.land != null) { D.hit = now; D.e = { ...D.e, tx: e.tx, ty: e.ty }; }
      else spells.push({ e, key: `${e.id}:${++spellN}`, seed: (spellN * 7919) % 8192, t0: now, land: now, hit: now });   // (no dash heard: it came out at once)
      return;
    }
    if (e.at === 'strike') {                                    // a Vault's touchdown (battle.js TIER.leap): the slam, now
      const V = [...spells].reverse().find((q) => q.e.id === e.id && q.e.by === e.by && q.land != null && q.hit == null);
      if (V) { V.hit = now; V.hitAt = { x: e.tx, y: e.ty }; }   // (where the blow fell: its crack and flash there)
      jolt('slam', e.tx, e.ty, e.x, e.y);
      return;
    }
    const S = [...spells].reverse().find((q) => q.e.id === e.id && q.e.by === e.by && q.land == null);
    if (S) { S.land = now; S.e = landed(S.e, e); } else spells.push({ e, key: `${e.id}:${++spellN}`, seed: (spellN * 7919) % 8192, t0: now, land: now });
  }
  // a Vault in flight (render/leap.js): for the member who leapt, where he's drawn (null: where the sim has him: the
  // crouch, and once he's landed), how high, the way he faces and his pose. In the air until the sim's strike says he's
  // down (a held frame can't land him short of where the sim will put him)
  const LEAP_GAP = 1.1 + 0.5; let alphaNow = 1;                                     // (battle.js: a melee gap off the target, 1.1 + MELEE_GAP)
  /** @param {any} m @param {number} now */
  function leapOf(m, now) {
    if (!m || m.id == null) return null;
    let S = null; for (let i = spells.length - 1; i >= 0; i--) if (spells[i].e.id === 'vault' && spells[i].e.by === m.id) { S = spells[i]; break; }
    if (!S) return null;
    const e = S.e, air = e.air || 0.8, age = (now - S.t0) / 1000;
    const airT = S.land == null ? null : S.hit != null ? air + (now - S.hit) / 1000 : Math.min(air - 0.001, (now - S.land) / 1000);
    const T = foeById(e.tid), ip = (u, k) => (u['p' + k] === undefined ? u[k] : u['p' + k] + (u[k] - u['p' + k]) * alphaNow), tx = T ? ip(T, 'x') : e.tx, ty = T ? ip(T, 'y') : e.ty;
    const dx = tx - e.x, dy = ty - e.y, d = Math.hypot(dx, dy) || 1, ex = tx - (dx / d) * LEAP_GAP, ey = ty - (dy / d) * LEAP_GAP;
    const L = leapAt({ wind: e.wind, air, crouchT: S.land == null ? age : null, airT }, Math.hypot(ex - e.x, ey - e.y));
    if (!L) return null;
    return { at: L.phase === 'air' ? { x: e.x + (ex - e.x) * L.g, y: e.y + (ey - e.y) * L.g } : null, lift: L.lift, pose: L.pose, fx: dx, fy: dy };
  }
  // Earthshatter's hop and Shadowstep's dash (render/moves.js): from the cast (the hop's crouch), the sim's 'go' (off the
  // floor, away) and its 'land' (the blow). By member id; what moveOf gives is leapOf's, and a dash's fade
  const goes = new Map(), MOVERS = new Set(['earthshatter', 'shadowstep']);
  /** @returns {boolean} the event is the move's alone (no moment of its own) */
  function goEvent(e, now) {
    if (!MOVERS.has(e.id) || !e.cls) return false;
    if (e.at === 'cast') goes.set(e.by, { e, t0: now, go: null, land: null });
    else if (e.at === 'go') { const G = goes.get(e.by); goes.set(e.by, { e: { ...e, wind: G ? G.e.wind : 0 }, t0: G ? G.t0 : now, go: now, land: null }); return true; }
    else if (e.at === 'land') { const G = goes.get(e.by); if (G && G.go != null) G.land = now; }
    return false;
  }
  /** @param {any} m @param {number} now */
  function moveOf(m, now) {
    if (!m || m.id == null) return null;
    const G = goes.get(m.id); if (!G) return null;
    const e = G.e, air = e.air || 0.3;
    if (e.id === 'earthshatter') {
      const airT = G.go == null ? null : G.land != null ? air + (now - G.land) / 1000 : Math.min(air - 0.001, (now - G.go) / 1000);
      const L = hopAt({ wind: e.wind, air: e.air || 0.42, crouchT: G.go == null ? (now - G.t0) / 1000 : null, airT });
      if (!L) { if (G.go != null || (now - G.t0) > 1500) goes.delete(m.id); return null; }
      return { at: null, lift: L.lift, pose: L.pose, fx: m.fx, fy: m.fy, fade: 0 };
    }
    if (G.go == null) { if (now - G.t0 > 1500) goes.delete(m.id); return null; }   // (Shadowstep's wind-up: her own heavy clip)
    const t = G.land != null ? air + (now - G.land) / 1000 : Math.min(air - 0.001, (now - G.go) / 1000), D = dashAt({ air, t });
    if (!D) { goes.delete(m.id); return null; }
    const T = foeById(e.tid), ip = (u, k) => (u['p' + k] === undefined ? u[k] : u['p' + k] + (u[k] - u['p' + k]) * alphaNow);
    const tx = T ? ip(T, 'x') : e.tx, ty = T ? ip(T, 'y') : e.ty, bx = tx + (e.bx || 0), by = ty + (e.by || 0);
    if (D.phase === 'stab') return { at: null, lift: 0, pose: D.pose, fx: tx - bx, fy: ty - by, fade: 0 };
    // round the shooter, not through it: the curve swung out on the side away from it
    const dx = bx - e.x, dy = by - e.y, l = Math.hypot(dx, dy) || 1, side = (dx * (ty - (e.y + by) / 2) - dy * (tx - (e.x + bx) / 2)) / l;
    const bend = Math.abs(side) > 1.2 ? 0 : (side > 0 ? -1 : 1) * (1.3 - Math.abs(side));
    const P = dashPoint(e.x, e.y, bx, by, D.g, bend), Q = dashPoint(e.x, e.y, bx, by, Math.min(1, D.g + 0.05), bend);
    return { at: P, lift: 0, pose: D.pose, fx: Q.x - P.x || dx, fy: Q.y - P.y || dy, fade: D.fade };
  }
  /** @param {number} now */
  function spellsNow(now) {
    const out = [];
    for (let i = spells.length - 1; i >= 0; i--) {
      const S = spells[i], age = (now - S.t0) / 1000, L = S.land == null ? null : (now - S.land) / 1000;
      if ((L ?? 0) >= SPELL_LIFE[S.e.id] || (L == null && age > 1.2)) { spells.splice(i, 1); continue; }   // (over, or cut down mid-cast)
      const by = S.e.cls ? memberById(S.e.by) : null;
      // a Vault's mark follows the foe he's leaping at (it moves in the crouch and the flight), then stays where he struck
      if (S.e.id === 'vault') { const T = S.hitAt ? null : foeById(S.e.tid), at = S.hitAt || (T ? { x: T.px === undefined ? T.x : T.px + (T.x - T.px) * alphaNow, y: T.py === undefined ? T.y : T.py + (T.y - T.py) * alphaNow } : null); if (at) S.e = { ...S.e, tx: at.x, ty: at.y }; }
      { const at = markAt(S, L, sim.world.enemies || [], alphaNow); if (at) S.e = { ...S.e, tx: at.x, ty: at.y }; }   // (a Flare's and a Judgement's goes with its foe till it strikes: landing.js)
      out.push({ key: S.key, id: S.e.id, seed: S.seed, age, land: L, air: S.e.air || 0, hit: S.hit == null ? null : (now - S.hit) / 1000, x: by && by.x !== undefined ? by.x : S.e.x, y: by && by.y !== undefined ? by.y : S.e.y, fx: S.e.x, fy: S.e.y, tx: S.e.tx, ty: S.e.ty, r: S.e.r, k: S.e.marks || 0, reached: S.e.reached || [], ...(FXP ? { own: S.e.by === sim.state.party[0]?.id } : {}) });   // (fx, fy: where it was cast from: a leap's, a dash's start)
    }
    // what holds, from the state: Shield Wall's dome over each walled member, Arcane Ward's ring under each warded one
    sim.state.party.forEach((m, i) => {
      const u = i === 0 ? sim.state.player : m; if (!u || u.x === undefined || m.down || (i && ((sim.battle && sim.battle.bout && sim.battle.bout.alone) || sim.world.solo))) return;   // (and in Solmere's solo world: plan §6)
      const b = m.buff || {};
      if (b.wall > 0) out.push({ key: 'aura:wall:' + m.id, id: 'aura_wall', seed: 0, age: 0, land: null, x: u.x, y: u.y, tx: u.x, ty: u.y, r: 0, k: b.wall, reached: [] });
      if (m.ward > 0) out.push({ key: 'aura:ward:' + m.id, id: 'aura_ward', seed: 0, age: 0, land: null, x: u.x, y: u.y, tx: u.x, ty: u.y, r: 0, k: m.ward, reached: [] });
      if (m.knocked > 0 && lumHolds.has('stun')) out.push({ key: 'aura:knock:' + m.id, id: 'aura_stun', seed: i + 1, age: 0, land: null, x: u.x, y: u.y, tx: u.x, ty: u.y, r: 0, k: m.knocked, reached: [] });   // (H2: knocked down off the rearguard's cornice, the knockdown's stars as a foe's)
    });
    // what holds on foes (battle.js crowd control), in Luminati's pieces with the tiers' looks: a stun's or a knockdown's
    // stars, a freeze's ice shell, a root's grip
    for (const f of sim.world.enemies || []) {
      if (f.dead || f.hp <= 0) continue;
      const k = f.frozen > 0 ? 'frozen' : f.stun > 0 || f.knocked > 0 ? 'stun' : f.rooted > 0 ? 'root' : null; if (!k || !lumHolds.has(k)) continue;
      out.push({ key: `aura:${k}:${f.id}`, id: 'aura_' + k, seed: f.id, age: 0, land: null, x: f.x, y: f.y, tx: f.x, ty: f.y, r: 0, k: f.frozen || f.stun || f.knocked || f.rooted || 0, reached: [] });
    }
    // a Firebolt in flight: Luminati's ember bolt riding it
    for (const b of sim.world.projectiles || []) if (b.skill === 'firebolt') {
      let id = boltIds.get(b); if (!id) boltIds.set(b, (id = ++boltN));
      out.push({ key: 'fly:' + id, id: 'firebolt_fly', seed: id, age: b.t || 0, land: null, x: b.x, y: b.y, tx: b.x, ty: b.y, r: 0, reached: [] });
    }
    return out;
  }
  // the wind-up glow (Luminati's wind-up highlight, Enemy.js: 0.45 ↔ 0.9 at 8 Hz): a foe winding up a heavy blow or shot
  // pulses on its figure until it strikes, so the ring on the floor reads with the one making it. By foe id, each frame
  const windGlow = new Map();
  function windGlowNow(now) {
    windGlow.clear();
    for (let i = warns.length - 1; i >= 0; i--) {
      const W = warns[i], e = W.e, t = (now - W.t0) / 1000;
      if (t >= W.life) { if (!ext) warns.splice(i, 1); continue; }   // (another painter's frame prunes its own: warnsNow)
      if (!e.heavy || t < 0 || t >= e.wind) continue;
      windGlow.set(e.by, Math.max(windGlow.get(e.by) || 0, (0.45 + 0.45 * (0.5 + 0.5 * Math.sin(t * Math.PI * 16))) * Math.min(1, t / 0.06 + 0.3)));
    }
  }
  let liveBolts = new Set(), nextBolts = new Set();
  function boltFx(b, bx, by, kind, proj) {
    let t = trails.get(b); if (!t) trails.set(b, t = []);
    t.push(bx, by); if (t.length > 14) t.splice(0, 2);
    if (FXP) {                                                  // (look `fx`: its head and its tail the painter's)
      let id = boltIds.get(b); if (!id) boltIds.set(b, (id = ++boltN)); const X = b.tgt ? b.tgt.x - b.sx : 1, Y = b.tgt ? b.tgt.y - b.sy : 0, l = Math.hypot(X, Y) || 1;
      fxBolts.push({ id, kind, skill: b.skill || '', x: bx, y: by, dx: X / l, dy: Y / l }); nextBolts.add(b); return;
    }
    const P = proj(bx, by), pts = [];
    for (let k = 0; k < t.length; k += 2) { const q = proj(t[k], t[k + 1]); pts.push({ sx: q.sx, sy: q.sy - 18 }); }
    fx.trail(pts, BOLT_RGB[kind] || BOLT_RGB.bolt, P.key, P.sy, P.h, kind === 'arrow' || kind === 'tally');   // (a tally-weight's flight a thin streak, an iron thing, not a bolt of light)
    if (b.skill === 'firebolt') sfx.fireHead(pts, P.key, P.sy, P.h, clock());   // (the Firebolt's own head: skillfx.js)
    nextBolts.add(b);
  }
  function boltsLand(now) {                                     // a bolt gone since the last frame has landed: burst where it was
    for (const b of liveBolts) if (!nextBolts.has(b)) {
      const t = trails.get(b); if (!t || !t.length) continue;
      const small = b.kind === 'arrow' || b.kind === 'bolt' || b.kind === 'tally';
      if (FXP) { if (b.skill !== 'firebolt') fxTell('burst', t[t.length - 2], t[t.length - 1], { kind: b.kind, fire: b.kind === 'fire' || b.kind === 'firespit', dull: small, col: linear(BOLT_RGB[b.kind] || BOLT_RGB.bolt) }); continue; }
      fx.burst(t[t.length - 2], t[t.length - 1], BOLT_RGB[b.kind] || BOLT_RGB.bolt, { now, size: small ? 0.55 : 1, ember: b.kind === 'fire', thud: b.kind === 'arrow' });   // (an arrow's a thud of dust, a quarrel's the steel ring: the final pass)
      if (b.kind === 'fire' && b.skill !== 'firebolt') blast(t[t.length - 2], t[t.length - 1], now, 0.3, 0.9);   // (a Firebolt's own: its 'skill' event)
    }
    const o = liveBolts; liveBolts = nextBolts; nextBolts = o; nextBolts.clear();
  }

  // Camera: follows the hero, but in a town square (world.hub) it eases onto the square's
  // fixed framing, so the square sits still like a home screen while the hero moves in it.
  let camT = 0, leadT = 0, shake = null;             // shake: a blow's short camera jolt (jolt below)
  // The feel of a hit (the feel pass, docs/combat-fx.md; Luminati's hit-stop and shake tables, combat-catalog.md §F): each
  // kind of moment its hold (ms of the world held still: main.js) and its jolt (px of the native window, ms). A blow's
  // jolt is thrown along it, from the one who struck, then settles; the rest shake in place. Only near the hero (14
  // tiles: on screen), and × the menu's Hit feel (feelK: full 1, light 0.5, off 0). A stronger jolt running is kept.
  const FEEL = {
    crit: { stop: 35, amp: 0.9, ms: 110 },            // our crit on a foe
    heavy: { stop: 50, amp: 1.6, ms: 160 },           // our heavy blow (an ability)
    heavyCrit: { stop: 75, amp: 2.0, ms: 170 },
    slam: { stop: 95, amp: 2.8, ms: 260 },            // a Vault coming down (render/leap.js)
    struck: { stop: 0, amp: 1.2, ms: 120 },           // a foe's crit on one of us
    struckHeavy: { stop: 65, amp: 2.2, ms: 180 },     // an elite's heavy blow on one of us
    struckBoss: { stop: 90, amp: 3.0, ms: 240 },      // a boss's
    nova: { stop: 45, amp: 1.8, ms: 170 },            // Frost Nova, Turn Undead bursting
    blast: { stop: 60, amp: 2.8, ms: 220 },           // the Firebolt's explosion
    stamp: { stop: 0, amp: 2.4, ms: 260 },            // the Toadking's stamp
    bell: { stop: 0, amp: 1.4, ms: 420 },             // the Abbess's bell
    down: { stop: 110, amp: 2.4, ms: 220 },           // one of us falls
    bossDown: { stop: 140, amp: 3.2, ms: 320 },       // a boss falls
    giant: { stop: 40, amp: 2.1, ms: 300 },           // a region boss's blow landing on the ground (the Kingstone's slam, stamp and sweep, a gaze, a
                                                      // stone): a boss's struck jolt scaled for its 70 % hit, the ground shaken whether or not it caught anyone
  };
  const GIANT_LANDS = new Set(['slam', 'stamp', 'sweep', 'gaze', 'stone']);   // (battle.js the Ring's tells, landed: tellLand)
  let feelMul = 1, stopMs = 0;
  /** a moment's feel at (x, y), its blow from (ax, ay) when it has one @param {keyof FEEL} kind */
  function jolt(kind, x, y, ax = null, ay = null) {
    const F = FEEL[kind], pl = sim.state.player;
    if (!F || !feelMul || Math.hypot(x - pl.x, y - pl.y) > 14) return;
    if (!LIFE || WORLD_STOPS.has(kind)) stopMs = Math.max(stopMs, F.stop * feelMul);
    const amp = F.amp * feelMul, now = clock();
    if (shake) { const a = (now - shake.t0) / shake.ms; if (a < 1 && shake.amp * (1 - a) * (1 - a) >= amp) return; }
    let ux = 0, uy = 0;
    if (ax != null) { const dx = x - ax, dy = y - ay, sx = dx - dy, sy = (dx + dy) / 2, l = Math.hypot(sx, sy); if (l > 0.01) { ux = sx / l; uy = sy / l; } }   // (the blow's way on screen: iso)
    if (director) { director.shock(kind, ux, uy, feelMul); return; }
    shake = { t0: now, amp, ms: F.ms, ux, uy };
  }
  // (look `life`) the director: told each frame where the hero is on the ground's screen plane, the living foes near him, the
  // real time gone and the world's (a hit-stop holds the one, not the other); its offset is the camera's (camera below), its
  // push-in this frame's scale: S itself, so Luminati, the overlay and every tap until the next frame read the one camera
  const director = LIFE ? createDirector({ calm: !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) }) : null;
  let dirAt = 0, dirNow = 0, dirOut = { ox: 0, oy: 0, z: 0 }, entering = '', dirWorld = null; const nearFoes = [], foeSpots = [], dirIn = { x: 0, y: 0, free: 1, foes: nearFoes, fight: false, ticks: 0 };   // (foeSpots: the pool nearFoes is filled from: no allocation a frame)
  const FRAME_X = 210, FRAME_Y = 280;                          // (native px: a phone's frame and a little over)
  function direct(ix, iy, pz, now, real) {
    if (!director) return;
    if (dirWorld !== sim.world) { dirWorld = sim.world; director.reset(); entering = ''; }
    const C = project(ix, iy, pz), dt = dirAt ? (real - dirAt) / 1000 : 0, ticks = Math.max(0, (now - dirNow) / 1000); dirAt = real; dirNow = now;
    nearFoes.length = 0;
    const foes = sim.battle && !sim.world.arena ? sim.world.enemies || [] : [];
    for (const e of foes) {                                      // (by where they'd stand on the screen, not by tiles: ten tiles up it is half as far as ten across)
      if (!(e.hp > 0) || e.hung || e.spawn > 0) continue;
      const q = project(e.x, e.y, pz), dx = q.sx - C.sx, dy = q.sy - C.sy; if (Math.abs(dx) > FRAME_X || Math.abs(dy) > FRAME_Y) continue;
      const o = foeSpots[nearFoes.length] || (foeSpots[nearFoes.length] = { x: 0, y: 0 }); o.x = dx; o.y = dy; nearFoes.push(o);
    }
    if (entering) { const e = (sim.world.enemies || []).find((o) => o.boss && o.hp > 0); if (e) { entering = ''; const q = project(e.x, e.y, pz); if (Math.hypot(e.x - ix, e.y - iy) < 16) director.beat('enter', q.sx - C.sx, q.sy - C.sy); } }
    if (director.beating && input.joystick()) director.cancel();
    const t = camT * camT * (3 - 2 * camT), l = leadT * leadT * (3 - 2 * leadT);
    dirIn.x = C.sx; dirIn.y = C.sy; dirIn.free = (sim.world.hub ? 1 - t : 1) * (sim.world.lead ? 1 - l : 1); dirIn.foes = nearFoes; dirIn.fight = !!sim.battle; dirIn.ticks = ticks;
    dirOut = director.step(dt, dirIn);
    S = baseS * zoom * (1 + dirOut.z);
  }
  if (director) {
    sim.bus.on('bossWave', () => { if (!sim.raid) entering = 'boss'; });
    sim.bus.on('bossDown', (e) => { if (e.spared || e.fled || e.x === undefined) return; const p = sim.state.player, a = project(p.x, p.y, 0), b = project(e.x, e.y, 0); if (Math.hypot(e.x - p.x, e.y - p.y) < 16) director.beat('fall', b.sx - a.sx, b.sy - a.sy); });
  }
  function camera(ix, iy, pz) {
    const hub = sim.world.hub;
    let cx = ix, cy = iy;
    if (hub) {
      const d = Math.hypot(ix - hub.x, iy - hub.y), want = d < hub.r - 6 ? 1 : d > hub.r ? 0 : (hub.r - d) / 6;
      camT += (want - camT) * 0.08;
      const t = camT * camT * (3 - 2 * camT);
      cx = ix + (hub.focus.x - ix) * t; cy = iy + (hub.focus.y - iy) * t;
    } else camT = 0;
    // On a town's approach road the camera leads toward the gate, so the gate is in the frame from the arrival on
    // (world.lead: the road's zone, the point to lead toward, and how far, 0..1; docs/town-layout-proposal.md)
    const lead = sim.world.lead;
    if (lead) {
      const inZone = ix > lead.x0 && ix < lead.x1 && iy > lead.y0 && iy < lead.y1;
      leadT += ((inZone ? 1 : 0) - leadT) * 0.05;
      const e = leadT * leadT * (3 - 2 * leadT) * lead.k;
      cx += (lead.x - ix) * e; cy += (lead.y - iy) * e;
    } else leadT = 0;
    const C = project(cx, cy, pz), t = camT * camT * (3 - 2 * camT);
    const anchor = (sideL ? 0.52 : 0.47) + (0.56 - 0.47) * t;   // hero sits higher (party cards below; level with no cards there); the square keeps its framing
    let jx = 0, jy = 0;
    if (shake) {
      const a = (clock() - shake.t0) / shake.ms;
      if (a >= 1) shake = null;
      else {
        const k = shake.amp * (1 - a) * (1 - a), push = Math.cos(a * Math.PI * 3);   // (thrown along the blow, back past, settling)
        jx = Math.round(shake.ux ? shake.ux * k * push + Math.sin(a * 37) * k * 0.3 : Math.sin(a * 37) * k);
        jy = Math.round(shake.ux || shake.uy ? shake.uy * k * push * 0.7 + Math.cos(a * 29) * k * 0.25 : Math.cos(a * 29) * k * 0.6);
      }
    }
    // SUB-PIXEL SCROLL (critic pass 3: the world stepped in whole native pixels — 3 CSS px — in
    // an uneven 1-1-2 cadence, a judder over the whole screen). The window is rendered at the
    // camera rounded UP (ox, oy) and PASS B shifts the upscaled image back by the fraction
    // (rx − ox, a value in (−1, 0]), so the world glides; figures land on the nearest pixel.
    if (director) {   // (the window's middle where it was whatever the push-in: S is this frame's, nvw and nvh the scale's own)
      const z = 1 + dirOut.z, rx = (nvw / 2) / z + ((sideL - safeR) * vw) / (2 * window.innerWidth * S) - C.sx - dirOut.ox, ry = (nvh * anchor) / z - C.sy - dirOut.oy;
      return { ox: Math.ceil(rx), oy: Math.ceil(ry), rx, ry };
    }
    const rx = nvw / 2 + ((sideL - safeR) * vw) / (2 * window.innerWidth * S) - C.sx + jx, ry = nvh * anchor - C.sy + jy;
    return { ox: Math.ceil(rx), oy: Math.ceil(ry), rx, ry };
  }
  // another world painter (src/render3d/hybrid.js: Luminati, the port plan's trial): it draws the world and the figures
  // behind this renderer's overlay, from this camera and this frame's draws; here the bake, the stamping and the light
  // passes are skipped, and everything over the world (the minimap, names, plaques, bars, numbers, the banner, the
  // stick) and every tap test stay as they are. null: Emberlit draws the world itself.
  /** @type {null | { ready: (world: any) => boolean, frame: (draws: any[], cam: any) => void }} */
  let ext = null;
  // dev: the Stage's lineup (src/dev/stage.js, ?dev&scene=stage&show=cast|fx): a function of the render clock giving
  // figures to draw as any actor at a clip and a moment, through the same draws as the game's own people (only: the
  // game's own not drawn)
  /** @type {null | ((now: number) => { only?: boolean, figures: { actor: string, x: number, y: number, dir?: number, clip?: string, t?: number, at?: number, seed?: number, team?: number }[] })} */
  let stageFn = null;
  // Melee spread (the owner, 2026-11-15: "melee combats still sit very close - put a little bit more default buffer/
  // distance between - there should be no real change to combat effects or outcomes.. its just visual distance"): a
  // fighter and the foes at its blade are DRAWN apart, each pushed back along the line between them by up to SPREAD_K a
  // tile while they stand within SPREAD_R (the sim keeps them ~3.4 apart: drawn ~4.2), eased in and out, the sum held
  // to SPREAD_MAX. Presentation only: the sim's places, reaches and blows are untouched (WeakMap by unit, never on it).
  const SPREAD_R = 4.2, SPREAD_K = 0.4, SPREAD_MAX = 0.6, spread = new WeakMap(); let spreadT = 0;
  /** this frame's spread: the party's side (u, x, y) against the foes' @param {any[]} ours @param {any[]} theirs @param {number} now */
  function spreadFrame(ours, theirs, now) {
    const dt = spreadT ? Math.min(0.1, Math.max(0, (now - spreadT) / 1000)) : 0.016; spreadT = now;
    const want = new Map();
    for (const a of ours) for (const b of theirs) {
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy); if (d >= SPREAD_R || d < 0.01) continue;
      const k = Math.min(SPREAD_K, (SPREAD_R - d) * 0.5), ux = dx / d, uy = dy / d;
      const wa = want.get(a.u) || { x: 0, y: 0 }, wb = want.get(b.u) || { x: 0, y: 0 };
      wa.x -= ux * k; wa.y -= uy * k; wb.x += ux * k; wb.y += uy * k; want.set(a.u, wa); want.set(b.u, wb);
    }
    const ease = 1 - Math.exp(-dt * 6);
    for (const q of [...ours, ...theirs]) {
      const w = want.get(q.u) || { x: 0, y: 0 }, l = Math.hypot(w.x, w.y); if (l > SPREAD_MAX) { w.x *= SPREAD_MAX / l; w.y *= SPREAD_MAX / l; }
      const o = spread.get(q.u) || { x: 0, y: 0 }; o.x += (w.x - o.x) * ease; o.y += (w.y - o.y) * ease; spread.set(q.u, o);
    }
  }
  /** a unit's drawn offset from where the sim has it (0 when it has none) @param {any} u */
  const spreadOf = (u) => (u && spread.get(u)) || { x: 0, y: 0 };
  let camWho = null, camAt = null, camFrom = null;   // (who the camera follows: the hero, or the companion you steer while the hero is Downed; render)
  const CAM_SWAP = 450;
  let lastCam = { ox: 0, oy: 0, rx: 0, ry: 0 }, lastDrawn = 0;   // (lastDrawn: the frame's clock, so npcAt knows a drawn position is current)
  /** @type {((draws: any[], view: { hx: number, hy: number, nvw: number, ix: number, iy: number }) => void) | null} */
  let heard = null;                                   // a listener for each frame's figures (the sound); reads, never writes

  /** (C5) the stand-ins this frame: each one's place between the sim's ticks, its band (others.js bandsOf: the nearest
   *  OTHERS.models as models, those within OTHERS.shadow with their shadows, the rest of the cap as sprites, the rest not
   *  drawn), its emote, and its figure in `draws` as a hero (its look and kit, sim standinHero) with the band for the
   *  painter (lod 3 model and shadow, 2 model, 1 sprite) */
  function othersFrame(draws, ix, iy, ox, oy, now, alpha) {
    const L = sim.world.city ? sim.world.standins : null; oList.length = 0;
    if (waveBack && now > waveBack.at + 3000) waveBack = null;   // (one who'd walked off screen doesn't wave back later)
    oStats.n = oStats.drawn = oStats.models = oStats.full = oStats.sprites = 0;
    if (!L || !L.length) return;
    const n = Math.min(L.length, OMAX), t = sim.state.t, day = Math.floor(t / DAY_S);
    for (let i = 0; i < n; i++) {
      const s = L[i]; let u = othersPres.get(s.id);
      if (!u) { const h = idHash(s.id); othersPres.set(s.id, (u = { id: s.id, seed: (h % 997) / 997, band: 0, fidgetN: 0, lookN: 0, hero: null, day: -1, x: 0, y: 0, z: 0, drawn: -1, near: false, emote: '', emoteUntil: 0, simEmote: '', s, plate: '', plateLv: -1 })); }
      u.s = s; u.x = s.px + (s.x - s.px) * alpha; u.y = s.py + (s.y - s.py) * alpha;
      oDist[i] = Math.hypot(u.x - ix, u.y - iy); oPrev[i] = u.band; oList.push(u);
    }
    oStats.n = n; oStats.drawn = bandsOf(n, oDist, oPrev, oBand, oOrder, oKey);
    for (let i = 0; i < n; i++) {
      const u = oList[i], s = u.s; u.band = oBand[i]; oSeen[i] = 0;
      if (!u.band) continue;
      // (its body as drawn: its own look and kit, each piece as made, without its rarity's and the smith's glow: a lit piece
      // keeps materials of its own that the figure's build can't merge, ~39 draws a figure against ~7 (measured, §13d);
      // the sheet says the rarity in words, as a stranger's kit is read)
      if (!u.hero || u.day !== day) { u.hero = sim.standinHero ? sim.standinHero(s.id) : null; u.day = day; u.body = u.hero ? { ...u.hero, gear: Object.fromEntries(Object.entries(u.hero.gear || {}).map(([k, it]) => [k, it ? { ...it, r: 'common', up: 0 } : null])) } : null; }
      const H = u.body; if (!H) continue;
      const atl = memberAtlas(H, H.actor || MEMBER_LOOK[H.cls]); if (!atl) continue;
      const z = heightAt(sim.world, Math.floor(u.x), Math.floor(u.y)), P = project(u.x, u.y, z), sx = ox + P.sx, sy = oy + P.sy;
      if (sx < -60 || sx > nvw + 60 || sy < -40 || sy > nvh + 120) continue;
      oSeen[i] = 1; u.z = z; u.drawn = now;
      // its emote (the sim's, two seconds while it stands), a wave as you pass (others.js wavesAt: the plan's reactive one),
      // a wave back to yours
      if (s.emote && u.simEmote !== s.emote) setEmote(u, s.emote, now);
      u.simEmote = s.emote;
      const near = oDist[i] <= OTHERS.wave; if (near && !u.near && !s.moving && wavesAt(s.id, t)) setEmote(u, 'wave', now); u.near = near;
      if (waveBack && waveBack.id === s.id && now >= waveBack.at) { setEmote(u, 'wave', now); waveBack = null; }
      const a = pickAnim(u, atl, { now, x: u.x, y: u.y, moving: s.moving, faceX: s.fx, faceY: s.fy, facing: !s.moving, sit: s.act === 'sit' && !s.moving, stride: STRIDE.hero, seed: u.seed });
      const lod = u.band === BAND.full ? 3 : u.band === BAND.model ? 2 : 1;
      if (lod === 1) oStats.sprites++; else { oStats.models++; if (lod === 3) oStats.full++; }
      draws.push({ d: u.x + u.y, fx: sx, fy: sy, h: z * ZH, k: u.x + u.y, look: OTHER_LOOK, team: undefined, atl, a, u: H, who: u, lod });
    }
  }

  function render(alpha, now, real = now) {
    clockNow = now; alphaNow = alpha;
    const p = sim.state.player;
    let ix = p.px + (p.x - p.px) * alpha, iy = p.py + (p.y - p.py) * alpha;
    const hLeap = leapOf(sim.state.party[0], now) || moveOf(sim.state.party[0], now);   // (a Vault in flight, a hop, a dash: the camera rides it with him)
    if (hLeap && hLeap.at) { ix = hLeap.at.x; iy = hLeap.at.y; }
    const pz = heightAt(sim.world, Math.floor(ix), Math.floor(iy));
    const P = project(ix, iy, pz);
    // (your hero Downed in a fight: the camera follows the companion you steer, sim.lead, easing across in CAM_SWAP ms
    // when the one followed changes, and back to the hero when it's up)
    const Ld = sim.lead, who = Ld || p;
    let cx = Ld ? Ld.px + (Ld.x - Ld.px) * alpha : ix, cy = Ld ? Ld.py + (Ld.y - Ld.py) * alpha : iy;
    if (who !== camWho) { if (camWho && camAt) camFrom = { x: camAt.x, y: camAt.y, t: now }; camWho = who; }
    if (camFrom) { const a = Math.min(1, (now - camFrom.t) / CAM_SWAP), e = a * a * (3 - 2 * a); cx = camFrom.x + (cx - camFrom.x) * e; cy = camFrom.y + (cy - camFrom.y) * e; if (a >= 1) camFrom = null; }
    camAt = { x: cx, y: cy };
    const cz = Ld || camFrom ? heightAt(sim.world, Math.floor(cx), Math.floor(cy)) : pz;
    if (LIFE) direct(cx, cy, cz, now, real);
    const { ox, oy } = (lastCam = camera(cx, cy, cz)); lastDrawn = now;

    const t0 = performance.now();
    windGlowNow(clock());
    {                                                              // (the painter's level built is the scene's being ready)
      const ok = !!ext && ext.ready(sim.world);                    // (before the painter's module is in, or its level built: black)
      if (!ok && !terrValid && !transit) transit = { fadeFrom: 0 };
      if (ok && !terrValid) { terrValid = true; if (transit) transit.fadeFrom = t0; }
      if (!ok) terrValid = false;
    }
    if (transit && !terrValid) {                                   // the new scene is still building: the scene's name
      octx.clearRect(0, 0, vw, vh); drawBanner(now);
      return;
    }

    // this frame's figures, depth-sorted by (x+y) so nearer ones come after farther ones: the painter's to draw
    const draws = [], party = sim.state.party, H = party[0];
    const lerp = (u, k) => (u['p' + k] === undefined ? u[k] : u['p' + k] + (u[k] - u['p' + k]) * alpha);   // between 20 Hz steps
    const lookOf = (u, fade = 0) => ({ flash: u.flash > 0 ? 0.32 : 0, fade });
    const GHOST = { ghost: 1 };
    // the melee spread (above): who stands at whose blade this frame, drawn apart a little
    if (sim.battle) {
      const ours = [], theirs = [], out = (u) => !u || u.down || u.dead || u.hp <= 0 || u.x === undefined;
      if (!out(H) && !hLeap) ours.push({ u: H, x: ix, y: iy });
      if (!(sim.battle.bout && sim.battle.bout.alone)) party.slice(1).forEach((m) => { if (!out(m) && !leapOf(m, now) && !moveOf(m, now)) ours.push({ u: m, x: lerp(m, 'x'), y: lerp(m, 'y') }); });
      for (const m of sim.world.allies || []) if (!out(m)) ours.push({ u: m, x: lerp(m, 'x'), y: lerp(m, 'y') });
      for (const e of sim.world.enemies || []) if (!out(e) && e.kind !== 'lantern') theirs.push({ u: e, x: lerp(e, 'x'), y: lerp(e, 'y') });
      spreadFrame(ours, theirs, now);
    } else spreadT = 0;
    // the hero
    const hAtl = H.actor && H.actor !== 'hero_knight' ? memberAtlas(H, H.actor) : heroAtlas;
    if (hAtl) {                                       // (until its atlas is in, the hero isn't drawn, as a companion isn't: the old paper doll read as a pink stand-in)
      const heroAtlas = hAtl;
      const tn = talkingTo && !p.moving && (sim.world.npcs || []).find((n) => n.id === talkingTo);   // in a conversation: face them
      const a = pickAnim(H, heroAtlas, { now, x: ix, y: iy, moving: p.moving && !hLeap, faceX: hLeap ? hLeap.fx : tn ? tn.x - ix : H.fx, faceY: hLeap ? hLeap.fy : tn ? tn.y - iy : H.fy, facing: H.act > 0 || !!tn || !!hLeap, dead: H.down, stride: STRIDE.hero });
      const hs = hLeap ? { x: 0, y: 0 } : spreadOf(H), HP = hs.x || hs.y ? project(ix + hs.x, iy + hs.y, pz) : P;   // (drawn apart at a blade; the camera stays on the sim's place)
      if (now - heroWave < 2200 && !p.moving) { const c = heroAtlas.meta.clips.fidget; if (c) { const f = Math.floor(((now - heroWave) / 1000) * c.fps); if (f < c.len) { a.frame = c.start + f; a.atk = null; } } }   // (C5: your Wave, from the inspect sheet: the fidget's gesture, presentation only)
      draws.push({ d: ix + hs.x + iy + hs.y + 0.01, fx: ox + HP.sx, fy: oy + HP.sy, h: pz * ZH, k: ix + hs.x + iy + hs.y, look: lookOf(H, H.down ? 0.35 : hLeap && hLeap.fade ? hLeap.fade : 0), team: 1, atl: heroAtlas, a, u: H, ...(hLeap ? { air: hLeap.lift, mv: hLeap.pose } : {}) });
    }
    // companions: their sim positions (they follow you, or fight on their own). Not in a bout in the Bowl the hero fights
    // alone: they're off the sand, as the rival's own company is (the owner, 2026-11-14: "Individual fights we should hide
    // my companions just like the opponent"); the sim keeps them where they stand, out of it
    // (docs/solmere-plan.md §6: in Solmere, world.solo, the hero is drawn alone too; the sim holds the companions on the
    // hero's tile, battle.js atEase, and the overlay shows them as chips)
    const benched = !!(sim.battle && sim.battle.bout && sim.battle.bout.alone) || !!sim.world.solo;
    party.slice(1).forEach((m, i) => {
      if (benched) return;
      const atl = memberAtlas(m, m.actor || MEMBER_LOOK[m.cls]); if (!atl || m.x === undefined) return;
      const lp = leapOf(m, now) || moveOf(m, now);                 // (a Vault in flight: render/leap.js; a hop, a dash: render/moves.js)
      const ms = lp ? { x: 0, y: 0 } : spreadOf(m), mx = lp && lp.at ? lp.at.x : lerp(m, 'x') + ms.x, my = lp && lp.at ? lp.at.y : lerp(m, 'y') + ms.y, f = fol[i] || (fol[i] = {}); f.x = mx; f.y = my;
      const cz = heightAt(sim.world, Math.floor(mx), Math.floor(my)), cp = project(mx, my, cz);
      const a = pickAnim(m, atl, { now, x: mx, y: my, moving: m.moving && !lp, faceX: lp ? lp.fx : m.fx, faceY: lp ? lp.fy : m.fy, facing: m.act > 0 || !m.moving || !!lp, dead: m.down, sit: m.sitting && !m.moving, stride: STRIDE.hero, seed: 0.37 * (i + 1) });
      const up = raisedAt.get(m), rl = raisedLook(up === undefined ? undefined : (now - up) / 1000);   // just raised (fx.js)
      const look = m.fallen || rl === 'ghost' ? GHOST : rl !== null ? { flash: rl, fade: 0 } : lookOf(m, m.down ? 0.35 : lp && lp.fade ? lp.fade : 0);
      draws.push({ d: mx + my, fx: ox + cp.sx, fy: oy + cp.sy, h: cz * ZH, k: mx + my, look, team: m.fallen ? undefined : 1, atl, a, u: m.fallen ? null : m, ...(lp ? { air: lp.lift, mv: lp.pose } : {}) });
    });
    // the Kingstone's other companies (battle.js startRing: sim world.allies): people on our side, each its own look and
    // kit, as the Bowl's rivals are drawn but ringed as friends
    for (const m of sim.world.allies || []) {
      // (T6) Lucan at the Ember Pit's rim: bound between his guards (npc_lucan_bound, his tied hands before him, head down), then
      // singing the last verse with his hands still tied (npc_lucan_sing), and once it's sung, sitting on the rim (its sit);
      // downed mid-verse he lies, and gets up again (Lie_StandUp) when the sim stands him (standAt)
      const lucan = !!m.lucan, atl = lucan ? partyAtlas(m.bound && !m.singing ? 'npc_lucan_bound' : 'npc_lucan_sing') : memberAtlas(m, m.actor || MEMBER_LOOK[m.cls]); if (!atl || m.x === undefined) continue;
      const as = spreadOf(m), rx = lerp(m, 'x') + as.x, ry = lerp(m, 'y') + as.y, rz = heightAt(sim.world, Math.floor(rx), Math.floor(ry)), rp = project(rx, ry, rz);
      let up = undefined; if (lucan) { const was = lucanDown.get(m); if (was && !m.down) lucanUp.set(m, now); lucanDown.set(m, !!m.down); const t0 = lucanUp.get(m); if (t0 !== undefined && now - t0 < 700) up = (now - t0) / 700; }
      const v = lucan ? vesselOf(sim) : null;
      const a = pickAnim(m, atl, { now, x: rx, y: ry, moving: m.moving, faceX: v ? v.x - rx : m.fx, faceY: v ? v.y - ry : m.fy, facing: lucan || m.act > 0 || !m.moving, dead: m.down, stride: STRIDE.hero, seed: (m.id * 0.37) % 1,
        sit: lucan && !!(sim.battle && sim.battle.dark), spawnP: up });
      draws.push({ d: rx + ry, fx: ox + rp.sx, fy: oy + rp.sy, h: rz * ZH, k: rx + ry, look: lookOf(m, m.down ? 0.35 : 0), team: m.down ? 0 : 1, atl, a, uid: m.id, u: m, ...(lucan ? { guide: true } : {}) });   // (T6: Lucan on a gold ring, someone you've come down for)
    }
    othersFrame(draws, ix, iy, ox, oy, now, alpha);
    // named townsfolk (sim world.npcs): idle where they stand, turning to you as you come near, with a
    // gesture now and then. Their playback state is presentation-only, kept here by NPC id.
    // (townsfolk walk a routine, world doc §5 v1.6: interpolated like everyone else, walking where they're headed)
    for (const n of sim.world.npcs || []) {
      const def = cast[n.id], atl = def && partyAtlas(def.look); if (!atl) continue;
      const qx = n.folk ? lerp(n, 'x') : n.x, qy = n.folk ? lerp(n, 'y') : n.y;
      const nz = heightAt(sim.world, Math.floor(qx), Math.floor(qy)), np = project(qx, qy, nz), nx = ox + np.sx, ny = oy + np.sy;
      if (nx < -60 || nx > nvw + 60 || ny < -40 || ny > nvh + 120) continue;
      let u = npcPres.get(n.id);
      if (!u) { const h = idHash(n.id); npcPres.set(n.id, (u = { fidgetN: 0, lookN: 0, h, seed: (h % 997) / 997, next: now + 2500 + (h % 6000), near: false })); }
      u.qx = qx; u.qy = qy; u.qz = nz; u.drawn = now;                   // where they're drawn, for a tap (npcAt)
      const near = Math.hypot(ix - n.x, iy - n.y) < 7, talking = talkingTo === n.id;
      if (greet === n.id) { greet = null; u.fidgetN++; u.next = now + 2600; }   // a greeting as the conversation opens
      else if (near && !u.near && !talking) u.lookN++;                  // she looks up as you come over
      else if (now > u.next) {                                         // a gesture: often in a conversation, now and then otherwise
        if (talking && u.fidgetN % 2) u.lookN++; else u.fidgetN++;
        const r = Math.imul(u.fidgetN + u.lookN + 1, 2654435761) ^ u.h;
        u.next = now + (talking ? 2800 + (r >>> 0) % 2400 : 7000 + (r >>> 0) % 6000);
      }
      u.near = near;
      const walking = !!n.moving;
      const a = pickAnim(u, atl, { now, x: qx, y: qy, moving: walking, faceX: walking ? n.fx : near || talking ? ix - qx : -1, faceY: walking ? n.fy : near || talking ? iy - qy : 1, facing: true, dir0: 2, stride: strideOf(atl, STRIDE.walk), seed: u.seed });
      // (the owner, 2026-11-14: "Wren was hard to see in the toadking dungeon.. put a gold ring on the ground around these
      // types of quest NPCs if they are in the dungeon"): someone you've come down to meet stands on a gold ring (hybrid.js)
      draws.push({ d: qx + qy, fx: nx, fy: ny, h: nz * ZH, k: qx + qy, look: lookOf(n), team: 0, atl, a, id: n.id, who: u, guide: sim.world.kind === 'dungeon' });
    }
    // the crowd (pass 11f): no id, so a tap never picks one
    { const crowd = crowdOf(sim.world); if (crowd.length) stepCrowd(sim.world, crowd, now);
      for (const v of crowd) {
        const atl = partyAtlas(v.look); if (!atl) continue;
        const vz = heightAt(sim.world, Math.floor(v.x), Math.floor(v.y)), vp = project(v.x, v.y, vz), vx = ox + vp.sx, vy = oy + vp.sy;
        if (vx < -60 || vx > nvw + 60 || vy < -40 || vy > nvh + 120) continue;
        const a = pickAnim(v.u, atl, { now, x: v.x, y: v.y, moving: v.moving, faceX: v.fx, faceY: v.fy, facing: true, dir0: 2, stride: strideOf(atl, STRIDE.walk), seed: v.u.seed });
        draws.push({ d: v.x + v.y, fx: vx, fy: vy, h: vz * ZH, k: v.x + v.y, look: CROWD_LOOK, team: 0, atl, a, noXray: true, who: v.u });
      } }
    // the dead on the barrows road (sim road.js; world doc §3.1 v1.9): ranks standing at ease, facing north
    // up the road for the relief that never came. No ring, no bar: they aren't in a fight with you.
    for (const q of sim.world.pickets || []) {
      const atl = enemyAtlas(q.kind); if (!atl) continue;
      const qz = heightAt(sim.world, Math.floor(q.x), Math.floor(q.y)), qp = project(q.x, q.y, qz), qx = ox + qp.sx, qy = oy + qp.sy;
      if (qx < -60 || qx > nvw + 60 || qy < -40 || qy > nvh + 120) continue;
      const a = pickAnim(q, atl, { now, x: q.x, y: q.y, moving: false, faceX: -0.25, faceY: -1, facing: true, dir0: 2, stride: STRIDE.skel, seed: (q.x * 0.37 + q.y * 0.11) % 1 });
      draws.push({ d: q.x + q.y, fx: qx, fy: qy, h: qz * ZH, k: q.x + q.y, look: { flash: 0, dissolve: 0 }, team: 0, atl, a, who: q });
    }
    // the farm beasts, at their ease (beastFrame): no ring, no tap; the painter stands the frame's sprite (env)
    for (const bst of beastList()) {
      const st = bst.st, bz = heightAt(sim.world, Math.floor(st.x), Math.floor(st.y)), bp = project(st.x, st.y, bz), bxs = ox + bp.sx, bys = oy + bp.sy;
      if (bxs < -60 || bxs > nvw + 60 || bys < -40 || bys > nvh + 80) continue;
      const fid = st.id + beastFrame(bst, now), env = envMeta.sprites[fid] ? fid : envMeta.sprites[st.id] ? st.id : null; if (!env) continue;
      draws.push({ d: st.x + st.y, fx: bxs, fy: bys, h: bz * ZH, k: st.x + st.y, look: null, env });   // (env: the frame's sprite id, for the painter)
    }
    // (H4) Brother Cobb at the Barracks Chapel's door from the Guard Hall, with his key, while its fight is on (battle.js
    // battle.cobb: a point, not a party member), looking toward the lamp
    { const B = sim.battle, cb = B && B.cobb, atl = cb && partyAtlas('npc_brother_cobb');
      if (atl) { const lamp = (sim.world.enemies || []).find((o) => o.kind === LAMP_KIND), cz = heightAt(sim.world, Math.floor(cb.x), Math.floor(cb.y)), cp = project(cb.x, cb.y, cz);
        let u = cobbPres.get(B); if (!u) cobbPres.set(B, (u = { fidgetN: 0, lookN: 0, seed: 0.37 }));
        if (lamp && lampTurn && lampTurn.at > now - 1600 && u.turned !== lampTurn.at) { u.turned = lampTurn.at; u.fidgetN++; }   // (he turns the key as the chain's told)
        const a = pickAnim(u, atl, { now, x: cb.x, y: cb.y, moving: false, faceX: lamp ? lamp.x - cb.x : 0, faceY: lamp ? lamp.y - cb.y : -1, facing: true, dir0: 2, stride: STRIDE.walk, seed: u.seed });
        draws.push({ d: cb.x + cb.y, fx: ox + cp.sx, fy: oy + cp.sy, h: cz * ZH, k: cb.x + cb.y, look: null, team: 0, atl, a, who: u, guide: true }); } }
    // (T6) the Kindler at the Ember Pit's rim (battle.kindler: a point, never struck): preaching with his arms up to his faithful
    // (npc_kindler_rite), then, his coat off and laid on the rim (hybrid.js coatOf), walking in in his shirtsleeves to the pit's
    // mouth (npc_kindler_walk); 'in', nothing
    { const B = sim.battle, kd = B && B.kindler;
      if (kd && kd.state !== 'in') { const walking = kd.state === 'walking', atl = partyAtlas(walking ? 'npc_kindler_walk' : 'npc_kindler_rite');
        if (atl) { let u = kindPres.get(B); if (!u) kindPres.set(B, (u = { fidgetN: 0, lookN: 0, seed: 0.61, at: { x: kd.x, y: kd.y } }));
          if (!walking) { u.at.x = kd.x; u.at.y = kd.y; }
          const v = vesselOf(sim), kz = heightAt(sim.world, Math.floor(kd.x), Math.floor(kd.y)), kp = project(kd.x, kd.y, kz);
          const a = pickAnim(u, atl, { now, x: kd.x, y: kd.y, moving: walking, faceX: walking ? kd.tx - kd.x : 0.4, faceY: walking ? kd.ty - kd.y : 1, facing: true, dir0: 2, stride: strideOf(atl, STRIDE.walk), seed: u.seed });
          draws.push({ d: kd.x + kd.y, fx: ox + kp.sx, fy: oy + kp.sy, h: kz * ZH, k: kd.x + kd.y, look: null, team: undefined, atl, a, who: u });
          void v; } } }
    // enemies: one atlas per kind (ENEMY_ACTOR); the Ashbound rise from the ground, and the slain collapse, lie, then fade
    for (const e of sim.world.enemies || []) {
      if (e.kind === 'lantern') {                                                 // Brother Teague's lit cage (battle.js): the harvester's cage, held up at his side
        const lx = lerp(e, 'x'), ly = lerp(e, 'y'), lz = heightAt(sim.world, Math.floor(lx), Math.floor(ly)), lp = project(lx, ly, lz), sp = props.cage && props.cage[0];
        if (!sp || e.hp <= 0) continue;
        draws.push({ d: lx + ly + 0.05, sp, fx: ox + lp.sx, fy: oy + lp.sy - 12, h: lz * ZH + 12, k: lx + ly + 0.05, look: { flash: e.flash > 0 ? 0.36 : 0 }, uid: e.id, u: e, foe: true, lift: 12 });   // (lift: another painter stands it at his side, held up: hybrid.js)
        continue;
      }
      if (e.rival) {                                                              // a rival company's member (the Bowl, battle.js startBout): a person, its own look and kit
        const atl = memberAtlas(e, e.actor || MEMBER_LOOK[e.cls]); if (!atl) continue;
        const es = spreadOf(e), rx = lerp(e, 'x') + es.x, ry = lerp(e, 'y') + es.y, rz = heightAt(sim.world, Math.floor(rx), Math.floor(ry)), rp = project(rx, ry, rz);
        const a = pickAnim(e, atl, { now, x: rx, y: ry, moving: e.moving, faceX: e.fx, faceY: e.fy, facing: e.act > 0 || !e.moving, dead: e.down, stride: STRIDE.hero, seed: (e.id * 0.37) % 1 });
        draws.push({ d: rx + ry, fx: ox + rp.sx, fy: oy + rp.sy, h: rz * ZH, k: rx + ry, look: lookOf(e, e.down ? 0.35 : 0), team: e.down ? 0 : 2, atl, a, uid: e.id, u: e, foe: true });
        continue;
      }
      const skelAtlas = enemyAtlas(e.kind);
      if (!skelAtlas) continue;
      const undead = UNDEAD_LOOK.has(skelAtlas.name), rises = undead || RISE_LOOK.has(skelAtlas.name);
      const es = spreadOf(e), exi = lerp(e, 'x') + es.x, eyi = lerp(e, 'y') + es.y + (e.kind === VESSEL_KIND ? VESSEL_DY : 0);   // (the melee spread: drawn apart from the blade at it)
      const ez = heightAt(sim.world, Math.floor(exi), Math.floor(eyi));
      const ep = project(exi, eyi, ez), ex = ox + ep.sx, ey = oy + ep.sy;
      if (ex < -60 || ex > nvw + 60 || ey < -40 || ey > nvh + 120) continue;      // offscreen
      if (e.fled) continue;                                                      // (Vane ran: gone, no body, battle.js 'flee')
      const dead = e.hp <= 0, lying = dead && e.lying;
      // (H4: one of the guard lying where he fell while the lamp burns: his fall played from when it began, held there, never
      // faded; when he stands, his stand-up as a rise)
      if (lying && !lainAt.has(e)) lainAt.set(e, now); else if (!lying && lainAt.has(e)) { lainAt.delete(e); stood.add(e); }
      const deadT = lying ? Math.min(DEATH_T - 0.5, (now - lainAt.get(e)) / 1000) : dead ? DEATH_T - Math.max(0, e.dead || 0) : 0;
      const up2 = rises || (stood.has(e) && e.spawn > 0);
      // (T6: the faithful's first rank cut down, the first of Lucan's guards down while the Kindler preaches: his lines, once)
      if (dead && sim.battle && sim.battle.kindler) finaleLines(e);
      const a = pickAnim(e, skelAtlas, { now, x: exi, y: eyi, moving: e.moving && !e.still, faceX: e.fx, faceY: e.fy, facing: true, dead, deadT, dir0: 2, sit: e.kind === VESSEL_KIND && !!(sim.battle && sim.battle.dark),
        spawnP: e.spawn > 0 && up2 ? 1 - e.spawn / 0.5 : undefined, stride: (undead ? STRIDE.skel : strideOf(skelAtlas, STRIDE.walk)) * (bigOf(e, skelAtlas, sim.world) || 1), seed: (e.id * 0.37) % 1 });   // (a figure drawn BIG strides as far for each step: the Kingstone's feet slid at the golem's)
      if (stood.has(e) && !(e.spawn > 0)) stood.delete(e);
      // (T6: the flame out, the faithful fall still. The final pass, the throne critic: they stood in their idle's first frame;
      // now they lie back down where they stood, their stand-up (Lie_StandUp, the spawn clip they rose by) played backwards
      // at STILL_FPS and held lying; a kind with no spawn clip still holds its idle)
      if (e.still && !dead) { const Cl = skelAtlas.meta.clips; if (!stillAt.has(e)) stillAt.set(e, now);
        if (Cl.spawn) { const k = Math.floor(((now - stillAt.get(e)) / 1000) * STILL_FPS); a.frame = Cl.spawn.start + Math.max(0, Cl.spawn.len - 1 - k); a.atk = null; }
        else if (Cl.idle) a.frame = Cl.idle.start; } else if (stillAt.has(e)) stillAt.delete(e);
      // (T6: the vessel dark: its guttering, then dark and rimed, whatever strikes it: its Hit clip relit the flame for its 0.4 s)
      if (e.kind === VESSEL_KIND && !dead) { const Cl = skelAtlas.meta.clips, dk = !!(sim.battle && sim.battle.dark);
        if (dk && !vesselDarkAt.has(e)) vesselDarkAt.set(e, now); if (!dk) vesselDarkAt.delete(e);
        if (dk && Cl.sit && Cl.sitdown) { const t = (now - vesselDarkAt.get(e)) / 1000; a.frame = t < Cl.sitdown.len / Cl.sitdown.fps ? Cl.sitdown.start + Math.min(Cl.sitdown.len - 1, Math.floor(t * Cl.sitdown.fps)) : Cl.sit.start; a.atk = null; } }
      const kept = ARPG && dead && !lying && !!a.mo && e.kind !== VESSEL_KIND;    // (?motion=arpg: a body lies where it fell, a boss's too; the vessel is no body)
      const fade = dead && !lying && !kept ? Math.max(0, (deadT - (DEATH_T - 0.35)) / 0.35) : 0;   // (?motion=arpg: no dissolve; the body lies, then sinks: corpses)
      if (kept) corpses.set(e, { atl: skelAtlas, x: exi, y: eyi, big: bigOf(e, skelAtlas, sim.world) || undefined, gone: 0, w: sim.world, s: e.boss ? BOSS_CORPSE_S : CORPSE_S });
      const air = e.kind === LAMP_KIND ? lampAir(e, now) : 0;
      draws.push({ d: exi + eyi, fx: ex, fy: ey - air * ZH, h: ez * ZH + air * ZH, k: exi + eyi, look: { flash: e.flash > 0 ? 0.36 : 0, warn: dead ? 0 : windGlow.get(e.id) || 0, dissolve: dead ? fade : !up2 && e.spawn > 0 ? e.spawn / 0.5 : 0, fade: GHOSTLY[skelAtlas.name] || 0 }, team: dead || e.hung ? (e.hung ? undefined : 0) : e.elite ? 3 : 2, atl: skelAtlas, a, uid: e.id, u: e, foe: true, big: bigOf(e, skelAtlas, sim.world) || undefined, ...(air ? { air, hung: true } : {}) });   // (the living walk in out of the dark: a fade, not a rise)   // (air: the lamp on its chain, over the floor; no ring under it while it hangs)
    }
    // (?motion=arpg) the slain the sim has let go: lying where they fell (thrown), CORPSE_S, the last CORPSE_SINK sinking
    if (corpses.size) {
      let live = null, extra = corpses.size - CORPSE_MAX;               // (too many: the oldest, first in the map, sink at once)
      for (const [e, c] of corpses) {
        if (!c.gone) { if (!live) live = new Set(sim.world.enemies || []); if (live.has(e) && e.hp <= 0) continue; if (live.has(e)) { corpses.delete(e); continue; } c.gone = now; }
        const age = (now - c.gone) / 1000, over = extra-- > 0 ? c.s - CORPSE_SINK : 0;
        if (age + over >= c.s || c.w !== sim.world) { corpses.delete(e); continue; }
        if (over) c.gone = Math.min(c.gone, now - over * 1000);
        const sink = sinkAt(Math.max(0, (now - c.gone) / 1000 - (c.s - CORPSE_SINK)));
        const cz = heightAt(sim.world, Math.floor(c.x), Math.floor(c.y)), cp = project(c.x, c.y, cz);
        const a = pickAnim(e, c.atl, { now, x: c.x, y: c.y, moving: false, dead: true, deadT: DEATH_T + (now - c.gone) / 1000, sink, facing: false, dir0: 2, stride: STRIDE.walk, seed: (e.id * 0.37) % 1 });
        if (!a.mo) { corpses.delete(e); continue; }
        draws.push({ d: c.x + c.y, fx: ox + cp.sx, fy: oy + cp.sy, h: cz * ZH, k: c.x + c.y, look: { flash: 0, warn: 0, dissolve: 0, fade: GHOSTLY[c.atl.name] || 0 }, atl: c.atl, a, uid: e.id, u: e, foe: true, big: c.big });
      }
    }
    // bolts in flight: small glowing sprites, a little above the ground
    for (const b of sim.world.projectiles || []) {
      if (!b.kind) continue;
      const bx = lerp(b, 'x'), by = lerp(b, 'y'), bz = heightAt(sim.world, Math.floor(bx), Math.floor(by)), bp = project(bx, by, bz);
      let sp;
      if (b.kind === 'arrow' || b.kind === 'bolt') { const vx = b.tgt.x - b.sx, vy = b.tgt.y - b.sy, a = Math.atan2((vx + vy) * HH, (vx - vy) * HW); sp = arrowSprite(((Math.round(a / (Math.PI / 8)) % 16) + 16) % 16, b.kind === 'bolt'); }   // (a quarrel too, short: the final pass)
      else sp = boltSprite(b.kind);
      draws.push({ d: bx + by + 0.2, sp, fx: ox + bp.sx, fy: oy + bp.sy - 18, h: bz * ZH + 18, k: bx + by + 1.5, lift: 18, glow: b.kind !== 'arrow' && b.kind !== 'bolt' && b.kind !== 'tally', ...(FXP && b.kind !== 'arrow' && b.kind !== 'bolt' && b.kind !== 'tally' && b.kind !== 'pitch' ? { own: true } : {}) });   // (lift, glow: hybrid.js stands it in Luminati's world, lit by its own light)
    }
    if (globalThis.__trace) globalThis.__trace.push({ t: now, ox, oy, rx: lastCam.rx, ry: lastCam.ry, ix, iy, mv: p.moving,   // dev: motion trace (per rendered frame)
      party: draws.filter((d) => d.team === 1 && d.a).map((d) => [d.fx, d.fy, d.a.frame, d.a.dir]),
      foes: draws.filter((d) => d.team >= 2 && d.a && d.atl).map((d) => [d.fx, d.fy, d.a.frame, d.a.dir, d.atl.name, d.uid]) });
    if (heard) heard(draws, { hx: ox + P.sx, hy: oy + P.sy, nvw, ix, iy });   // the sound's listener (audio/listen.js): steps, swings, who's where
    if (stageFn) {                                                 // dev: the Stage's figures (after the sound's listener: they make none)
      const S0 = stageFn(now);
      if (S0.only) draws.length = 0;
      for (const q of S0.figures) {
        const atl = actorAtlas(q.actor); if (!atl) continue;
        const C = atl.meta.clips, c = C[q.clip || 'idle'] || C.idle, held = q.t !== undefined || q.at !== undefined, t = q.at !== undefined ? q.at * (c.len / c.fps) : q.t ?? (now / 1000 + (q.seed || 0) * (c.len / c.fps));
        const frame = c.start + (held || c.once ? Math.min(c.len - 1, Math.max(0, Math.floor(t * c.fps))) : Math.floor(t * c.fps) % c.len);
        const z = heightAt(sim.world, Math.floor(q.x), Math.floor(q.y)), pp = project(q.x, q.y, z);
        draws.push({ d: q.x + q.y, fx: ox + pp.sx, fy: oy + pp.sy, h: z * ZH, k: q.x + q.y, look: { flash: 0, fade: 0 }, team: q.team, atl, a: { dir: q.dir ?? 2, frame, atk: null }, u: q });
      }
    }
    if (globalThis.__noactors) draws.length = 0;   // dev: tools/actor-lab backdrop capture
    draws.sort((a, b) => a.d - b.d);
    // the fight's ground (its hazards, the team rings) is the painter's, from the battle (ext.frame below)
    const hb = sim.battle, rings = !!sim.battle;
    sEMI.fill(0);
    const fxKey = { base: Math.floor(ix + iy) - 64, step: 0.5 };   // (the painter tests the effects' depth itself: fx.js flush)
    {
    // the effects alone, on black (the EMISSIVE plane), for the painter to lay over its world as light: weapon effects
    // over the figures, then the hit sparks
    fx.target({ EMI: sEMI, W: nvw, H: nvh, KEY: fxKey });
    // (?motion=arpg, phase 2: a swing's trail and glint from the model's own hand and the motion's swing, fx.js weaponHand;
    // without the flag, or a figure with no held piece, from the atlas's anchors as before)
    const kc = S / (vw / window.innerWidth), blades = DEV_BLADES ? (globalThis.__fxBlades ||= new Map()) : null; if (blades) blades.clear();
    for (const dr of draws) {
      if (!dr.atl) continue;
      const mo = dr.a && dr.a.mo, H = ARPG && mo && mo.st >= 0 && ext && ext.handsOf ? ext.handsOf(dr.u) : null;
      // (a swing the motion gave up, a dodge's: no trail from the atlas's swing that still runs under it)
      if (FXP) dr.sw = swingOf(dr.atl.name, dr.a, dr.foe ? 0.85 : dr.u === sim.state.party[0] || dr.u === sim.state.player ? 1.1 : 0.8);   // (its blade's ribbon the painter's)
      const b = FXP ? null : H ? fx.weaponHand(dr.atl, mo, H, dr.fx, dr.fy, dr.h, dr.k, kc) : dr.a.atk && !(ARPG && mo && mo.st < 0) ? fx.weapon(dr.atl, dr.a, dr.fx, dr.fy, dr.h, dr.k) : null;
      if (blades && b && dr.u) blades.set(dr.u, b);
    }
    const fxProj = (x, y) => { const z = heightAt(sim.world, Math.floor(x), Math.floor(y)), q = project(x, y, z); return { sx: ox + q.sx, sy: oy + q.sy, h: z * ZH, key: x + y }; };
    for (const b of sim.world.projectiles || []) if (b.kind) boltFx(b, lerp(b, 'x'), lerp(b, 'y'), b.kind, fxProj);
    boltsLand(clock());
    for (const e of sim.world.enemies || []) if (e.dead && !gone.has(e) && e.kind !== 'lantern') {   // a foe goes out
      gone.add(e); const fs = styleOfSrc(e.kind, true, ENEMY_ACTOR);
      if (FXP) { fxTell('death', e.x, e.y, { kind: e.kind, big: !!(e.boss || e.elite), col: linear((fs && fs.spark) || [220, 220, 235]) }); continue; }
      fx.soul(e.x, e.y, (fs && fs.spark) || [220, 220, 235], { now: clock(), big: !!(e.boss || e.elite) });
    }
    fx.particles(now, fxProj);
    if (hb && hb.flood > 0 && hb.edge) floodGlints(hb, fxProj, now);   // (the painter lays the water itself: its sparse glints as light)
    sfx.draw(now, fxProj, draws.filter((dr) => dr.u).map((dr) => ({ u: dr.u, foe: !!dr.foe, sx: dr.fx, sy: dr.fy, h: dr.h, key: dr.k, held: dr.foe && dr.u.attnUntil > sim.state.t })));   // the skills' moments and auras (skillfx.js)
    // the Fens' marsh-lights over the meres, as the lamps come up (dusk, night): presentation only, one a mere, kept off the world
    if (sim.world.marsh) fx.wisps(now, fxProj, wispsOf(sim.world), Math.min(1.2, Math.max(0, (sky.lamp - 0.4) / 0.6)));

    }
    // the painter's frame: the figures, the camera, the effects' light (EMI, native px) and the fight's ground
    if (forges.length) forgeBeat(clock());
    if (ext) ext.frame(draws, { ox, oy, rx: lastCam.rx, ry: lastCam.ry, S, k: vw / window.innerWidth, vw, vh, nvw, nvh, pz, now, t: skyHoldT ?? sim.state.t, emi: sEMI, key: fxKey, battle: hb, rings, blast: blastNow(clock()), warns: warnsNow(clock()), spells: spellsNow(clock()), puffs, ...(FXP ? { fxEv, fxBolts } : {}) });   // (t: the held look's, the title's dusk; blast: a fire landing's light; puffs: the painter's bursts, once)
    puffs.length = 0; if (FXP) { fxEv.length = 0; fxBolts.length = 0; }
    if (globalThis.__rstats) globalThis.__rstats.cpu.push(performance.now() - t0);
    const outdoor = sim.world.kind !== 'dungeon';
    skyAt(skyHoldT ?? sim.state.t, skyNow); lastNow = now;
    const ease = Math.min(1, (now - skyEase0) / SKY_EASE); mixSky(sky, skyFrom, skyNow, ease * ease * (3 - 2 * ease));
    const wx = outdoor ? weatherNow(sim) : NO_WEATHER, wLight = lightOf(sky); weatherLight(sky, wx);   // rain, fog, snow: mostly in the light (weatherfx.js)

    // the overlay (above the painter's world): the minimap, names, bars, numbers, the banner, the floating joystick
    octx.clearRect(0, 0, vw, vh);
    // (under the minimap and labels; with another painter, its own rain and snow fall in its world, so ours don't: they
    // doubled up, and fell over the top bar's words, this canvas being above it)
    if (wx.k && !(wx.kind === 'rain' || wx.kind === 'snow')) drawWeather(octx, wx, { vw, vh, S, camX: -lastCam.rx, camY: -lastCam.ry, now, light: wLight });
    if (sim.world.kind === 'dungeon') { drawShrines(lastCam.rx, lastCam.ry, ix, iy); doorRects.length = 0; drawNames(lastCam.rx, lastCam.ry, ix, iy); drawMinimap(ix, iy); } else { if (camT < 0.5) drawOutdoorMinimap(ix, iy); drawLabels(lastCam.rx, lastCam.ry, ix, iy); if (sim.world.kind === 'overland') drawCampRings(lastCam.rx, lastCam.ry, ix, iy, now); }   // no minimap on the town's home screen
    drawGoal(lastCam.rx, lastCam.ry, now);                 // overlays use the exact camera: glued to the gliding world
    drawBattle(lastCam.rx, lastCam.ry, ix, iy, pz, now);
    if (!sim.battle) drawHallAway();
    if (transit) {                                                 // fading in from the scene change
      const a = 1 - (t0 - transit.fadeFrom) / TRANSIT_FADE;
      if (a <= 0) transit = null; else { octx.fillStyle = `rgba(0,0,0,${a.toFixed(3)})`; octx.fillRect(0, 0, vw, vh); }
    }
    drawBanner(now);
    const j = input.joystick();
    if (j) {
      const k = vw / window.innerWidth;                            // (the stick in CSS px, onto this overlay's own pixels)
      octx.strokeStyle = 'rgba(200,220,180,0.25)'; octx.lineWidth = 2;
      octx.beginPath(); octx.arc(j.bx * k, j.by * k, 46 * k, 0, Math.PI * 2); octx.stroke();
      octx.fillStyle = 'rgba(240,165,0,0.5)'; octx.beginPath(); octx.arc(j.kx * k, j.ky * k, 18 * k, 0, Math.PI * 2); octx.fill();
    }
  }

  // Fog-of-war minimap, top-right: discovered rooms in the theme tint, corridors
  // that lead out of them (so unexplored exits are visible), and the hero marker.
  // Outdoor minimap: the whole map pre-rendered once per scene (ground, water, roads,
  // structures), shown top-down like the dungeon's, with the hero dot.
  function drawOutdoorMinimap(ix, iy) {
    const w = sim.world, k = vw / window.innerWidth, MM = 96 * k, pad = 6 * k;
    const bx = vw - MM - pad - (MM_RIGHT + safeR) * k, by = mmTop() * k, x0 = -12, y0 = -12, span = Math.max(w.W, w.H) + 24;
    if (w.city) { cityMinimap(ix, iy, bx, by, MM, pad, k); return; }
    if (!outMap) {
      const N = 128, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'), img = x.createImageData(N, N);
      const COL = [[46, 64, 42], [96, 80, 60], [104, 98, 104], [40, 86, 118], [70, 60, 48], [128, 110, 60], [112, 100, 86], [196, 202, 208], [40, 86, 118], [184, 168, 128]];
      for (let py = 0; py < N; py++) for (let px = 0; px < N; px++) {
        const tx = x0 + (px + 0.5) * span / N, ty = y0 + (py + 0.5) * span / N, m = materialAt(w, tx, ty), i = (py * N + px) * 4;
        const turf = w.region === 'reach' ? [58, 54, 48] : w.region === 'heights' ? [74, 82, 78] : COL[0];   // (the ash scrub and frost-bitten turf, scree and snow: the Reach's and the Heights')
        const cc = m === 'grass' ? turf : COL[['grass', 'dirt', 'cobble', 'water', 'bank', 'field', 'scree', 'snow', 'pool', 'sand'].indexOf(m)] || COL[0];
        img.data[i] = cc[0]; img.data[i + 1] = cc[1]; img.data[i + 2] = cc[2]; img.data[i + 3] = 235;
      }
      x.putImageData(img, 0, 0);
      for (const st of w.structs) {
        const f = envMeta && envMeta.sprites[st.id]; if (!f) continue;
        if (st.id.startsWith('ug_')) continue;                   // (the undergrowth isn't mapped: a tuft isn't a landmark)
        const tree = /pine|oak|autumn|dead|grove|alder|willow|carr|mountain|rock/.test(st.id), sx = (st.x - x0) * N / span, sy = (st.y - y0) * N / span;
        x.fillStyle = /mountain/.test(st.id) ? 'rgba(120,118,128,0.9)' : tree ? 'rgba(24,44,28,0.9)' : 'rgba(170,86,70,0.95)';
        const r = tree ? (/grove|mountain/.test(st.id) ? 3 : 1.3) : 2.2; x.fillRect(sx - r, sy - r, r * 2, r * 2);
      }
      outMap = c;
    }
    octx.fillStyle = 'rgba(10,8,16,0.60)'; octx.fillRect(bx - pad, by - pad, MM + 2 * pad, MM + 2 * pad);
    octx.imageSmoothingEnabled = true; octx.drawImage(outMap, bx, by, MM, MM);
    octx.strokeStyle = 'rgba(130,120,160,0.35)'; octx.lineWidth = Math.max(1, k); octx.strokeRect(bx - pad, by - pad, MM + 2 * pad, MM + 2 * pad);
    // places of note: diamonds (the Barrows violet — the way down; Thornwick gold; others pale)
    for (const L of w.labels || []) {
      if (L.service || hiddenHere(L)) continue;
      const mx = bx + (L.x - x0) / span * MM, my = by + (L.y - y0) / span * MM, r = Math.max(2.5, 3.2 * k);
      octx.fillStyle = /Barrows/.test(L.text) ? '#b48cff' : /Thornwick|Saltmere|Ashgate|Frosthold/.test(L.text) ? '#e0b060' : 'rgba(220,210,190,0.85)';
      octx.beginPath(); octx.moveTo(mx, my - r); octx.lineTo(mx + r, my); octx.lineTo(mx, my + r); octx.lineTo(mx - r, my); octx.closePath(); octx.fill();
      octx.strokeStyle = 'rgba(0,0,0,0.55)'; octx.lineWidth = Math.max(1, 0.8 * k); octx.stroke();
    }
    // the old stones (GDD §19 v1.105): a ring, lit and pulsing while the Kingstone stands, warm when it's about to (ui/ring.js's clock)
    // (v1.126: and the Vault's mouth while Furnace Nine burns, ring.js RINGS)
    for (const G of Object.values(RINGS)) if (w.region === G.region) {
      const C = CAMP_BY[G.camp], c = ringClock ? ringClock((/** @type {any} */ q) => q === G) : null, live = !!(c && c.open && !paidFor(sim.state, c.id)), soon = !!(c && c.soon);
      const mx = bx + (C.x - x0) / span * MM, my = by + (C.y - y0) / span * MM, r = Math.max(3, 3.6 * k), t = performance.now() / 1000;
      if (live) { octx.fillStyle = `rgba(255,122,42,${(0.25 + 0.2 * Math.sin(t * 4.5)).toFixed(3)})`; octx.beginPath(); octx.arc(mx, my, r * 2.2, 0, Math.PI * 2); octx.fill(); }
      octx.fillStyle = live ? '#ff7a2a' : soon ? '#f0c890' : 'rgba(200,184,154,0.85)'; octx.beginPath(); octx.arc(mx, my, r, 0, Math.PI * 2); octx.fill();
      octx.strokeStyle = live ? '#fff0d8' : soon ? '#ff9a50' : 'rgba(60,24,12,0.9)'; octx.lineWidth = Math.max(1.2, 1.4 * k); octx.stroke();
      octx.beginPath(); octx.arc(mx, my, r * 0.4, 0, Math.PI * 2); octx.fillStyle = 'rgba(40,20,12,0.85)'; octx.fill();
    }
    octx.fillStyle = '#f0a500'; octx.beginPath(); octx.arc(bx + (ix - x0) / span * MM, by + (iy - y0) / span * MM, Math.max(2, 2.6 * k), 0, Math.PI * 2); octx.fill();
    octx.strokeStyle = 'rgba(0,0,0,0.6)'; octx.stroke();
  }
  // (C5, the C2 leftover) Solmere's minimap: its own map drawn from the sim (tools/worldmap/minimap.mjs, the streets and
  // blocks, the walls, the places), a window of CITY_MM tiles round the hero (the whole city at 96 px would be a quarter
  // pixel a tile); the stand-ins a dot each (past the drawn band, the minimap is where they are: plan §8), you gold
  const CITY_MM = 140;
  function cityMinimap(ix, iy, bx, by, MM, pad, k) {
    if (cityMap === null) {
      cityMap = false;
      fetch('./assets/maps/minimap-solmere.json').then((r) => r.json()).then((m) => { const img = new Image(); img.onload = () => { cityMap = { img, x0: m.x0, y0: m.y0, px: m.px, w: img.naturalWidth / m.px, h: img.naturalHeight / m.px }; }; img.src = './assets/maps/minimap-solmere.png'; }).catch(() => {});
    }
    octx.fillStyle = 'rgba(10,8,16,0.60)'; octx.fillRect(bx - pad, by - pad, MM + 2 * pad, MM + 2 * pad);
    const M = cityMap || null, span = CITY_MM;
    const mx0 = M ? Math.min(Math.max(ix - span / 2, M.x0), M.x0 + M.w - span) : ix - span / 2, my0 = M ? Math.min(Math.max(iy - span / 2, M.y0), M.y0 + M.h - span) : iy - span / 2;
    if (M) { octx.imageSmoothingEnabled = true; octx.drawImage(M.img, (mx0 - M.x0) * M.px, (my0 - M.y0) * M.px, span * M.px, span * M.px, bx, by, MM, MM); }
    octx.strokeStyle = 'rgba(130,120,160,0.35)'; octx.lineWidth = Math.max(1, k); octx.strokeRect(bx - pad, by - pad, MM + 2 * pad, MM + 2 * pad);
    const at = (x, y) => [bx + ((x - mx0) / span) * MM, by + ((y - my0) / span) * MM];
    octx.fillStyle = 'rgba(239,228,207,0.92)'; octx.strokeStyle = 'rgba(14,12,20,0.7)'; octx.lineWidth = Math.max(1, 0.6 * k);
    for (const s of sim.world.standins || []) {
      if (s.x < mx0 || s.x > mx0 + span || s.y < my0 || s.y > my0 + span) continue;
      const [qx, qy] = at(s.x, s.y); octx.beginPath(); octx.arc(qx, qy, Math.max(1.5, 1.7 * k), 0, Math.PI * 2); octx.fill(); octx.stroke();
    }
    const [hx, hy] = at(ix, iy); octx.fillStyle = '#f0a500'; octx.beginPath(); octx.arc(hx, hy, Math.max(2, 2.6 * k), 0, Math.PI * 2); octx.fill();
    octx.strokeStyle = 'rgba(0,0,0,0.6)'; octx.stroke();
  }
  // Place names float over nearby landmarks (the tavern, the guild hall, the keep…).
  // a door label's plaque as last drawn (canvas px), for a tap (doorAt): a way somewhere, tapped to walk there
  const doorRects = [], plaqueRects = [];   // (plaqueRects: the square's service plaques as last drawn, canvas px: a test reads them)
  // The place names and the names over heads are laid out together each frame (overlayfit.js, the final critic: names cut
  // by the frame's edge and sat on each other in Ashgate's square): kept inside the frame and clear of the notch, the
  // top bar, the minimap and the buttons down the right, and pushed a row apart, nearest the hero first, the farthest
  // dropped if there's no room; a plaque or a door's sign stays where it hangs and the rest give way to it. labA / labK:
  // each label's alpha and kind (0 a place, 1 a person) for the frame; npcFit: each person's label, for the quest mark
  // over it to follow.
  const labFit = createLabelFit(96), labA = new Float32Array(96), labK = new Uint8Array(96);
  let npcFit = new Int32Array(64), labPx = 0;
  const labW = new Map();                                      // (each text's width at the labels' size: measured once)
  const textW = (t, px) => { if (px !== labPx) { labW.clear(); labPx = px; } let v = labW.get(t); if (v === undefined) { v = octx.measureText(t).width; labW.set(t, v); } return v; };
  // a label's anchor kept off what's drawn over the right of the frame: the minimap (a dungeon's, a town's or the land's
  // when it shows) and the compass, Journal and World map buttons under it (as a service's plaque is)
  const labelX = (sx, y, tw, k) => {
    const mm = sim.world.kind === 'dungeon' || camT < 0.5, mmB = (mmTop() + MM_CSS + MM_PAD + 4) * k;
    if (mm && y < mmB) return Math.min(sx, vw - tw / 2 - (MM_CSS + 2 * MM_PAD + MM_RIGHT + safeR + 4) * k);
    if (y > (hudL1 + 114) * k && y - 14 * k < (hudL1 + 288) * k) return Math.min(sx, vw - tw / 2 - (62 + safeR) * k);
    return sx;
  };
  // (the AAA look's: parchment for gold, and lower as the lamps come up, so a name is read and doesn't outshine a window)
  const plateK = () => (sim.world.kind === 'dungeon' ? 0.86 : 1 - 0.11 * Math.max(0, Math.min(1, sky.lamp))), PLATE = (/** @type {number} */ a) => { const q = plateK(); return `rgba(${Math.round(232 * q)},${Math.round(212 * q)},${Math.round(170 * q)},${a})`; };
  function drawLabels(ox, oy, ix, iy) {
    const k = vw / window.innerWidth, z = heightAt(sim.world, 0, 0);
    doorRects.length = 0; plaqueRects.length = 0; labFit.reset();
    octx.font = `600 ${Math.round(11 * k)}px Georgia, 'Times New Roman', serif`; octx.textAlign = 'center';
    for (const L of sim.world.labels || []) {
      const d = Math.hypot(L.x - ix, L.y - iy); if (d > (L.service && camT > 0.5 ? 90 : L.door ? 70 : 60) || hiddenHere(L)) continue;   // (on the home screen every service's plaque, however far: the temple heads the square)
      const top = (L.top ? L.top * 9.8 : (envMeta && L.id && envMeta.sprites[L.id]) ? envMeta.sprites[L.id].top * 9.8 : 100) * (L.door ? 0.62 : 1);   // (a door's sign hangs on it, at its beam; a service's plaque at its set height, sim outdoor.js SIGN_TOP)
      const P = project(L.x, L.y, z), hung = L.service && ext && ext.serviceTop ? ext.serviceTop(L.service) : null;   // (the final pass: a service's plaque on its roof as Luminati builds it, hybrid.js serviceTop; else at its set height)
      const sy0 = hung ? hung[1] * k + 8 * k : (oy + P.sy - top - 10) * S; let sx = hung ? hung[0] * k : (ox + P.sx) * S;
      if (L.service ? (sx < -vw * 0.3 || sx > vw * 1.3 || sy0 < -vh * 0.4 || sy0 > vh) : (sx < 0 || sx > vw || sy0 < -40 * k || sy0 > vh)) continue;
      const sy = Math.max(sy0, (hudB + 22) * k);               // never under the top HUD: a tall spire's label slides down below it
      const a = L.service && camT > 0.5 ? 1 : Math.max(0, Math.min(1, (60 - d) / 20));   // on the home screen every service reads
      if (L.service) {                                              // service plaques: tappable-looking signs
        const tw = octx.measureText(L.text).width + 14 * k, th = 17 * k, ax = sx;   // (ax: where it hangs, before it's kept on screen)
        sx = Math.min(Math.max(sx, tw / 2 + 4 * k), vw - tw / 2 - 4 * k);      // a service at the frame's edge keeps its plaque on screen
        if (sy > (hudL1 + 114) * k && sy - th < (hudL1 + 288) * k) sx = Math.min(sx, vw - tw / 2 - (62 + safeR) * k);   // ...and clear of the compass, journal and world map buttons on the right (ui/compass.js, ui/journal.js, ui/worldmap.js: right 12, 44 wide, from 122 to 284 under the bar's line 1)
        octx.fillStyle = FIG_LOOK ? `rgba(14,11,18,${0.62 * a})` : `rgba(16,12,22,${0.78 * a})`; octx.strokeStyle = FIG_LOOK ? `rgba(196,164,112,${0.3 * a * plateK()})` : `rgba(214,170,98,${0.55 * a})`; octx.lineWidth = Math.max(1, k);
        octx.beginPath(); octx.roundRect(sx - tw / 2, sy - th + 4 * k, tw, th, 5 * k); octx.fill(); octx.stroke();
        plaqueRects.push({ kind: L.service, ax, x0: sx - tw / 2, y0: sy - th + 4 * k, x1: sx + tw / 2, y1: sy + 4 * k });
        octx.fillStyle = FIG_LOOK ? PLATE(a) : `rgba(240,200,128,${a})`; octx.fillText(L.text, sx, sy);
        labFit.add(sx, sy - th / 2 + 4 * k, tw, th, 0, true);
        continue;
      }
      if (L.door) {                                                 // a way somewhere (the Mere Tower's punt): a sign with a ›, tapped to walk there
        const t = L.text + '  ›', tw = octx.measureText(t).width + 16 * k, th = 19 * k, y0 = sy - th + 5 * k;
        sx = Math.min(Math.max(sx, tw / 2 + 4 * k), vw - tw / 2 - 4 * k);       // (kept on screen whole, as a service's is)
        octx.fillStyle = FIG_LOOK ? `rgba(14,11,18,${0.68 * a})` : `rgba(16,12,22,${0.82 * a})`; octx.strokeStyle = FIG_LOOK ? `rgba(206,172,114,${0.55 * a * plateK()})` : `rgba(232,190,110,${0.85 * a})`; octx.lineWidth = FIG_LOOK ? Math.max(1, k) : Math.max(1.5, 1.5 * k);
        octx.beginPath(); octx.roundRect(sx - tw / 2, y0, tw, th, 6 * k); octx.fill(); octx.stroke();
        octx.fillStyle = FIG_LOOK ? PLATE(a) : `rgba(250,214,140,${a})`; octx.fillText(t, sx, sy);
        if (a > 0.3) doorRects.push({ x0: sx - tw / 2, y0, x1: sx + tw / 2, y1: y0 + th, L });
        labFit.add(sx, y0 + th / 2, tw, th, 0, true);
        continue;
      }
      const tw = textW(L.text, Math.round(11 * k)) + 2 * k, j = labFit.add(labelX(sx, sy, tw, k), sy - 3.5 * k, tw, 13 * k, d, false, L.text);   // (drawn with the names, once they're laid out)
      if (j >= 0) { labA[j] = a; labK[j] = 0; }
    }
    drawNames(ox, oy, ix, iy, true);
  }
  // named people: their name over their head as you come near (tap them to talk); in a dungeon too (the owner, 2026-11-12,
  // of Brannoc chained in Wickham Keep's hall: "seems to be a stuck NPC in the wall. I cant attack and he isnt attacking":
  // a found companion with no name over him read as a foe that wouldn't fight)
  function drawNames(ox, oy, ix, iy, laid = false) {
    const k = vw / window.innerWidth, px = Math.round(11 * k), npcs = sim.world.npcs || [];
    if (!laid) labFit.reset();                                   // (in a dungeon there are no place names before them)
    octx.font = `600 ${px}px Georgia, 'Times New Roman', serif`; octx.textAlign = 'center';
    if (npcFit.length < npcs.length) npcFit = new Int32Array(npcs.length * 2);
    for (let i = 0; i < npcs.length; i++) {
      const n = npcs[i], d = Math.hypot(n.x - ix, n.y - iy), def = cast[n.id]; npcFit[i] = -1; if (d > 12 || !def) continue;
      const a = Math.max(0, Math.min(1, (12 - d) / 4)), nz = heightAt(sim.world, Math.floor(n.x), Math.floor(n.y)), P = project(n.x, n.y, nz);
      const sx = (ox + P.sx) * S, sy = (oy + P.sy - 62) * S;
      if (sx < -24 * k || sx > vw + 24 * k || sy < -40 * k || sy > vh) continue;   // (someone at the frame's edge keeps their name in it; off it, none)
      const tw = textW(def.name, px) + 2 * k, j = labFit.add(labelX(sx, sy, tw, k), sy - 3.5 * k, tw, 13 * k, d, false, def.name);
      if (j >= 0) { labA[j] = a; labK[j] = 1; npcFit[i] = j; }
    }
    if (sim.world.city) cityPlates(ox, oy, ix, iy, k, px);
    labFit.fit((Math.max(sideL, safeL) + 4) * k, vw - (safeR + 4) * k, (hudB + 8) * k, vh, 14 * k);
    for (let j = 0; j < labFit.n; j++) {
      if (!labFit.ok[j] || labFit.ref[j] == null) continue;     // (dropped for room, or a plaque: drawn already)
      if (labK[j] >= 2) { drawPlate(j, k, px); continue; }       // (C5: a hero's nameplate and chip, or the chip over your own)
      const t = labFit.ref[j], a = labA[j], x = labFit.cx[j], y = labFit.cy[j] + 3.5 * k;
      if (FIG_LOOK) {                                           // (one style, a soft dark edge for a hard shadow)
        octx.lineJoin = 'round'; octx.lineWidth = 2.6 * k; octx.strokeStyle = `rgba(10,8,14,${0.5 * a})`; octx.strokeText(t, x, y); octx.fillStyle = PLATE(a * (labK[j] ? 1 : 0.86)); octx.fillText(t, x, y); continue;
      }
      octx.fillStyle = `rgba(8,5,14,${(labK[j] ? 0.75 : 0.7) * a})`; octx.fillText(t, x + k, y + k);
      octx.fillStyle = labK[j] ? `rgba(255,226,160,${a})` : `rgba(236,214,170,${0.92 * a})`; octx.fillText(t, x, y);
    }
    // who has a quest for you (sim quests.js markKinds), bobbing over their head and seen from across the square: a "!"
    // for one to take, a "?" for one to hand in, the symbol saying which, not just the colour (the owner, 2026-11-11:
    // "stay yellow for non main quests. Change to blue for open or in progress main quests. Keep the green color for any
    // type of completed quests"):
    //   · a side quest to take: gold "!"     · a main quest to take: blue "!"   · a main quest under way: blue "?" at who
    //     takes it in, dimmer               · any quest to hand in: green "?"
    // A main quest's diamond is doubled (an inner outline), so main and side differ by shape as well as colour.
    const QM = sim.quests && sim.quests.markKinds ? sim.quests.markKinds() : {}, bob = Math.sin(clock() / 380) * 2;
    for (let i = 0; i < npcs.length; i++) {
      const n = npcs[i], q = QM[n.id], d = Math.hypot(n.x - ix, n.y - iy); if (!q || d > 40 || !cast[n.id]) continue;
      const nz = heightAt(sim.world, Math.floor(n.x), Math.floor(n.y)), P = project(n.x, n.y, nz), j = npcFit[i];
      const set = j >= 0 && labFit.ok[j], r = 12 * k;   // (over the name when it shows, where the name was set: 18 px over its line)
      const sx = set ? labFit.cx[j] : (ox + P.sx) * S, sy = set ? labFit.cy[j] + 3.5 * k + (bob - 18) * S : (oy + P.sy - (d <= 12 ? 80 : 68) + bob) * S;
      if (sx < -20 * k || sx > vw + 20 * k || sy < (hudB + 14) * k || sy > vh) continue;
      const col = q.mark === 'ready' ? QUEST_DONE : q.main ? QUEST_MAIN : QUEST_SIDE, going = q.mark === 'going';
      const diamond = (rr) => { octx.beginPath(); octx.moveTo(sx, sy - rr * 1.25); octx.lineTo(sx + rr, sy); octx.lineTo(sx, sy + rr * 1.25); octx.lineTo(sx - rr, sy); octx.closePath(); };
      octx.globalAlpha = (going ? 0.72 : 1) * (FIG_LOOK ? 0.4 + 0.6 * plateK() : 1);
      diamond(r); octx.shadowColor = col; octx.shadowBlur = FIG_LOOK ? 0 : (going ? 4 : 8) * k; octx.fillStyle = FIG_LOOK ? 'rgba(14,11,18,0.78)' : 'rgba(16,12,22,0.9)'; octx.fill(); octx.shadowBlur = 0;
      octx.lineWidth = FIG_LOOK ? Math.max(1.4, 1.4 * k) : Math.max(2, 2 * k); octx.strokeStyle = col; octx.stroke();
      if (q.main) { diamond(r * 0.74); octx.lineWidth = Math.max(1, 1.1 * k); octx.stroke(); }
      octx.font = `800 ${Math.round((q.main ? 15 : 17) * k)}px Georgia, 'Times New Roman', serif`; octx.textAlign = 'center'; octx.textBaseline = 'middle';
      octx.fillStyle = col; octx.fillText(q.mark === 'new' ? '!' : '?', sx, sy + 0.5 * k);
      octx.textBaseline = 'alphabetic'; octx.globalAlpha = 1;
    }
    if (sim.world.city) cityChips(ox, oy, ix, iy, k);
  }
  // ── (C5, docs/solmere-plan.md §7; proposal §4–§5) other heroes over the world: nameplates, the sigil chip, emotes, a line
  // said. Laid out with the place names and the townsfolk's (overlayfit.js): a plate is a label two rows tall (the name and
  // level, the chip under it), kept in the frame and off the others, the nearest first. Drawn in the overlay: no draws.
  /** the plates (the nearest OTHERS.plates drawn, on screen, within OTHERS.plateR) and your own chip, into the layout */
  function cityPlates(ox, oy, ix, iy, k, px) {
    oStats.plates = platesOf(oList.length, oOrder, oDist, oBand, oSeen, oPlate);
    // your own: the chip of your companions' classes over your head, no name (proposal §4.3), laid out first
    const own = chipOf(sim.state.party.slice(1).filter(Boolean).map((m) => ({ cls: m.cls, found: FOUND[m.id] ? m.id : undefined })));
    if (own.length) {
      const P = project(ix, iy, heightAt(sim.world, Math.floor(ix), Math.floor(iy))), cw = chipWidth(own.length, k), ch = CHIP.h * k;
      OWN_CHIP.list = own;
      const j = labFit.add((ox + P.sx) * S, (oy + P.sy - 62) * S - 4 * k, cw, ch, -1, false, OWN_CHIP); if (j >= 0) { labA[j] = 1; labK[j] = 3; }
    }
    for (let i = 0; i < oList.length; i++) {
      if (!oPlate[i]) continue;
      const u = oList[i], s = u.s, d = oDist[i];
      if (u.plateLv !== s.level) { u.plate = `${s.name} · ${s.level}`; u.plateLv = s.level; u.chip = chipOf(s.company); }
      const P = project(u.x, u.y, u.z), hx = (ox + P.sx) * S, hy = (oy + P.sy - 62) * S;
      const tw = textW(u.plate, px) + 2 * k, cw = chipWidth(u.chip.length, k), bw = Math.max(tw, cw), bh = (u.chip.length ? 13 + 2 + CHIP.h : 13) * k;
      const cy = hy - 10 * k + bh / 2, j = labFit.add(labelX(hx, cy, bw, k), cy, bw, bh, d, false, u);
      if (j >= 0) { labA[j] = d <= OTHERS.plateR - 2 ? 1 : Math.max(0.6, 1 - (0.4 * (d - OTHERS.plateR + 2)) / 2); labK[j] = 2; }   // (read whole to 12 tiles, a little fainter to 14)
    }
  }
  /** the sigil chip at (cx, top), canvas px: a dark rounded chip, one 13 px sigil a companion, a found one double-rimmed */
  function drawChip(cx, top, list, k, a) {
    const w = chipWidth(list.length, k), h = CHIP.h * k, x0 = cx - w / 2, sg = CHIP.sig * k;
    octx.fillStyle = `rgba(14,12,20,${(0.86 * a).toFixed(3)})`; octx.beginPath(); octx.roundRect(x0, top, w, h, 5 * k); octx.fill();
    for (let q = 0; q < list.length; q++) {
      const sx = x0 + (CHIP.pad + q * (CHIP.sig + CHIP.gap)) * k, sy = top + (h - sg) / 2, im = sigilOf(list[q].cls);
      octx.globalAlpha = a; if (im) octx.drawImage(im, sx, sy, sg, sg); octx.globalAlpha = 1;
      if (list[q].found) {                                       // (a found companion: a double rim round its sigil)
        octx.strokeStyle = `rgba(239,228,207,${a.toFixed(3)})`; octx.lineWidth = Math.max(1, 0.8 * k);
        for (const r of [sg * 0.62, sg * 0.78]) { octx.beginPath(); octx.arc(sx + sg / 2, sy + sg / 2, r, 0, Math.PI * 2); octx.stroke(); }
      }
    }
  }
  /** a laid-out plate (labK 2: name and level, the chip under) or your own chip (labK 3) @param {number} j */
  function drawPlate(j, k, px) {
    const r = labFit.ref[j], a = labA[j], x = labFit.cx[j], top = labFit.cy[j] - labFit.h[j] / 2;
    if (labK[j] === 3) { drawChip(x, top, r.list, k, a); r.top = top; r.x = x; return; }
    octx.font = `600 ${px}px Georgia, 'Times New Roman', serif`; octx.textAlign = 'center';
    if (FIG_LOOK) { octx.lineJoin = 'round'; octx.lineWidth = 2.6 * k; octx.strokeStyle = `rgba(10,8,14,${0.5 * a})`; octx.strokeText(r.plate, x, top + 10 * k); octx.fillStyle = PLATE(a); octx.fillText(r.plate, x, top + 10 * k); }
    else { octx.fillStyle = `rgba(8,5,14,${0.8 * a})`; octx.fillText(r.plate, x + k, top + 10 * k + k);
    octx.fillStyle = `rgba(239,228,207,${a})`; octx.fillText(r.plate, x, top + 10 * k); }
    if (r.chip.length) drawChip(x, top + 15 * k, r.chip, k, a);
    r.px0 = x - labFit.w[j] / 2; r.px1 = x + labFit.w[j] / 2; r.py0 = top; r.py1 = top + labFit.h[j]; r.plateAt = clockNow;   // (for a tap on the plate: standinAt)
  }
  /** an emote's one-word chip over a name (two seconds), yours too; and a line said, over its speaker's head (four
   *  seconds, one at a time: the sim never has two at once) */
  function cityChips(ox, oy, ix, iy, k) {
    const W = otherWords && otherWords.emotes, now = clockNow;
    const pill = (text, cx, bottom) => {
      octx.font = `600 ${Math.round(11 * k)}px Georgia, 'Times New Roman', serif`; octx.textAlign = 'center';
      const w = octx.measureText(text).width + 12 * k, h = 16 * k, x = Math.min(Math.max(cx, w / 2 + 4 * k), vw - w / 2 - 4 * k), y = Math.max(bottom - h, (hudB + 8) * k);
      octx.fillStyle = 'rgba(40,30,16,0.9)'; octx.strokeStyle = 'rgba(232,190,110,0.85)'; octx.lineWidth = Math.max(1, k);
      octx.beginPath(); octx.roundRect(x - w / 2, y, w, h, 8 * k); octx.fill(); octx.stroke();
      octx.fillStyle = '#f6dca0'; octx.fillText(text, x, y + 11.5 * k);
      return y;
    };
    const headTop = (u) => (u.plateAt === clockNow ? u.py0 : (oy + project(u.x, u.y, u.z).sy - 66) * S);
    const headX = (u) => (u.plateAt === clockNow ? (u.px0 + u.px1) / 2 : (ox + project(u.x, u.y, u.z).sx) * S);
    if (W && now < heroEmoteUntil) { const P = project(ix, iy, heightAt(sim.world, Math.floor(ix), Math.floor(iy))); pill(W.wave, (ox + P.sx) * S, OWN_CHIP.list && OWN_CHIP.top !== undefined ? OWN_CHIP.top - 3 * k : (oy + P.sy - 66) * S); }
    let said = null;
    for (const u of oList) {
      if (u.drawn !== now) continue;
      if (bubble && bubble.id === u.id) said = u;
      if (W && u.emoteUntil > now && W[u.emote]) u.emoteTop = pill(W[u.emote], headX(u), headTop(u) - 3 * k); else u.emoteTop = undefined;
    }
    if (bubble && now >= bubble.until) bubble = null;
    if (!bubble || !said) return;
    // the line, wrapped to 200 CSS px, in a speech box over the head (over its emote's chip when it has one)
    const fpx = Math.round(11 * k); octx.font = `${fpx}px Georgia, 'Times New Roman', serif`; octx.textAlign = 'left';
    if (!bubble.lines || bubble.px !== fpx) {
      bubble.px = fpx; bubble.lines = []; let line = '';
      for (const w of bubble.text.split(' ')) { const t = line ? line + ' ' + w : w; if (line && octx.measureText(t).width > 200 * k) { bubble.lines.push(line); line = w; } else line = t; }
      if (line) bubble.lines.push(line);
    }
    const lh = 14 * k, pad = 7 * k, w = Math.max(...bubble.lines.map((l) => octx.measureText(l).width)) + 2 * pad, h = bubble.lines.length * lh + 2 * pad - 3 * k;
    const cx = headX(said), bottom = (said.emoteTop !== undefined ? said.emoteTop : headTop(said)) - 8 * k;
    const x = Math.min(Math.max(cx - w / 2, 4 * k), vw - w - 4 * k), y = Math.max(bottom - h, (hudB + 8) * k);
    const fade = Math.min(1, (bubble.until - now) / 300);
    octx.globalAlpha = fade; octx.fillStyle = 'rgba(244,236,220,0.96)'; octx.strokeStyle = 'rgba(60,44,28,0.7)'; octx.lineWidth = Math.max(1, k);
    octx.beginPath(); octx.roundRect(x, y, w, h, 7 * k); octx.fill(); octx.stroke();
    const tx = Math.min(Math.max(cx, x + 10 * k), x + w - 10 * k);
    octx.beginPath(); octx.moveTo(tx - 5 * k, y + h - 0.5); octx.lineTo(tx, y + h + 6 * k); octx.lineTo(tx + 5 * k, y + h - 0.5); octx.closePath(); octx.fill();
    octx.fillStyle = '#2a2018'; bubble.lines.forEach((l, q) => octx.fillText(l, x + pad, y + pad + 9 * k + q * lh));
    octx.globalAlpha = 1; octx.textAlign = 'center';
  }
  // The props a tap can use (a chest, a shrine, the stairs gate), each matched against its sprite as drawn
  // rather than the floor tile under the finger: a chest stands twice its old height and a shrine three
  // times, so a tap on the lid or the orb landed on the tile behind and only walked there (2026-10-01).
  // Within 3 native px of a drawn pixel counts; the nearest the camera wins. (nx, ny) are native px from
  // the camera origin.
  const USABLE = new Set(['chest', 'shrine', 'stairs', 'cage']);
  function propUnder(nx, ny) {
    const w = sim.world; if (!w.props) return null;
    let best = null;
    const dropped = [...w.mods].filter(([, m]) => m && m.cage && !m.opened).map(([k]) => [k, 'cage']);   // (a harvester's cage, where it fell: lamps.js)
    for (const [key, kind] of dropped.length ? [...w.props, ...dropped] : w.props) {
      if (!USABLE.has(kind) || (kind === 'stairs' && w.stairwell)) continue;
      const c = key.indexOf(','), tx = +key.slice(0, c), ty = +key.slice(c + 1);
      if (propAt(w, tx, ty) !== kind || (best && tx + ty <= best.tx + best.ty)) continue;
      const sp = props[kind] && props[kind][0]; if (!sp) continue;
      const P = project(tx + 0.5, ty + 0.5, heightAt(w, tx, ty)), lx = Math.floor(nx - (P.sx - sp.ax)), ly = Math.floor(ny - (P.sy - sp.ay));
      if (lx < -3 || ly < -3 || lx >= sp.w + 3 || ly >= sp.h + 3) continue;
      let hit = false;
      for (let dy = -3; dy <= 3 && !hit; dy++) for (let dx = -3; dx <= 3; dx++) { const X = lx + dx, Y = ly + dy; if (X >= 0 && Y >= 0 && X < sp.w && Y < sp.h && sp.mask[Y * sp.w + X]) { hit = true; break; } }
      if (hit) best = { tx, ty, kind };
    }
    return best;
  }
  // An unused shrine says what it is from across the room, and what it does as you come near (GDD §3.6):
  // its orb's colour, never the colour alone (v1.30: the name says which of the three, sim shrines.js). A used one
  // goes dark and unlabelled.
  const SHRINE_LABEL = {
    mend: { name: 'Shrine of Mending', rgb: '150,236,170', does: '+100 % HP regen for 2 min, and raises one of the slain · once' },
    might: { name: 'Shrine of Might', rgb: '255,150,130', does: 'the party strikes harder: +25 % ATK for 2 minutes · once' },
    ward: { name: 'Shrine of Warding', rgb: '150,214,244', does: 'the party stands firmer: +25 % DEF for 2 minutes · once' },
  };
  function drawShrines(ox, oy, ix, iy) {
    const w = sim.world, sp = props.shrine && props.shrine[0]; if (!w.props || !sp) return;
    const k = vw / window.innerWidth;
    for (const [key, kind] of w.props) {
      if (kind !== 'shrine') continue;
      const c = key.indexOf(','), tx = +key.slice(0, c), ty = +key.slice(c + 1), d = Math.hypot(tx + 0.5 - ix, ty + 0.5 - iy);
      if (d > 14 || propAt(w, tx, ty) !== 'shrine') continue;
      const P = project(tx + 0.5, ty + 0.5, heightAt(w, tx, ty)), sx = (ox + P.sx) * S, sy = (oy + P.sy - sp.ay - 4) * S;
      if (sx < -60 * k || sx > vw + 60 * k || sy < (hudB + 14) * k || sy > vh) continue;
      const a = Math.max(0, Math.min(1, (14 - d) / 4)), sk = shrineKind(w, tx, ty), L = SHRINE_LABEL[sk];
      octx.textAlign = 'center'; octx.font = `700 ${Math.round(12 * k)}px Georgia, 'Times New Roman', serif`;
      octx.fillStyle = `rgba(6,10,14,${0.8 * a})`; octx.fillText(L.name, sx + k, sy + k);
      octx.fillStyle = `rgba(${L.rgb},${a})`; octx.fillText(L.name, sx, sy);
      if (d <= 6) {
        const b = Math.max(0, Math.min(1, (6 - d) / 2)), t2 = L.does;
        octx.font = `${Math.round(11 * k)}px Georgia, 'Times New Roman', serif`;
        octx.fillStyle = `rgba(6,10,14,${0.8 * b})`; octx.fillText(t2, sx + k, sy + 14 * k + k);
        octx.fillStyle = `rgba(200,236,240,${b})`; octx.fillText(t2, sx, sy + 14 * k);
      }
    }
  }
  // (The ways up and down were signed here, "▲ Way out", "▲ Stairs up", "▼ Stairs down": GDD v1.51. The owner,
  // 2026-11-13: "we can remove the stairs up and stairs down labels - the stairways are clear enough on thier own with the
  // arches and colors": the arches and their glow say it now, GDD v1.89.)
  // ── battle overlay: HP bars, floating numbers, ability callouts, the room-level · wave pill ──
  const floats = [];
  // numbers fan out: each new float near a recent one steps sideways/up so a melee doesn't stack them into mush
  // (key, kind: who a hit's number is over and which, for hitFloat; text that never folds has neither)
  // (more: what the caller knows of it before it takes its place, look `fx`; the float given back, whether or not it was kept)
  const addFloat = (x, y, text, color, size = 12, rise = 22, key = null, kind = null, more = /** @type {any} */ (null)) => {
    const t0 = clock(), busy = floats.filter((f) => t0 - f.t0 < 450 && Math.hypot(f.x - x, f.y - y) < 1.5).length;
    const f = { x, y, text, color, size, rise, t0, jx: ((busy % 3) - 1) * 11 + (busy ? 0 : 0), jy: Math.floor(busy / 3) * 9 + (busy % 2) * 4, key, kind, w0: t0, last: t0, sum: 0, crit: false, base: 0, pop: 0, ...more };
    floats.push(f); if (floats.length > 40) floats.shift();
    if (FXP) for (let i; (i = crowded(floats, x, y)) >= 0;) floats.splice(i, 1);   // (look `fx`: at most four together, over a boss or anyone: fxlook.js)
    return f;
  };
  // who a blow or a heal landed on: the event carries where they stood, at once (the bus is synchronous), so the one there
  // (the party first for what the party took or was given, the foes first for what was dealt); null if nobody is
  const unitAt = (x, y, partyFirst) => {
    const A = partyFirst ? sim.state.party : sim.world.enemies, B = partyFirst ? sim.world.enemies : sim.state.party;
    if (A) for (const u of A) if (u.x === x && u.y === y) return u;
    if (B) for (const u of B) if (u.x === x && u.y === y) return u;
    return null;
  };
  // a hit's number (the final critic: three to five stacked over a boss, over his tell): blows on one target within a beat
  // fold into one number that grows, rising on from where it was, its life begun again and a short swell to say it took
  // another (overlayfit.js foldInto); what the party took (red), what it dealt and heals each their own
  const hitFloat = (kind, x, y, amount, crit) => {
    const now = clock(), key = unitAt(x, y, kind !== 'dealt'), i = foldInto(floats, key, kind, x, y, now);
    if (i < 0) { const [col, size] = hitLook(kind, crit); addFloat(x, y, hitText(kind, amount, crit, shortNum), col, size, kind === 'heal' ? 20 : 22, key, kind, { sum: amount, crit, ...(FXP ? { jx: kind === 'dealt' ? 0 : kind === 'heal' ? -20 : 20, base: key && key.boss ? 30 : key && key.elite ? 12 : 0 } : {}) }); return; }   // (look `fx`: a lane a kind, so a heal never sits on a crit; over a boss's head, not his face)
    const f = floats[i]; f.base += f.rise * Math.min(1, (now - f.t0) / 900);
    f.t0 = f.last = f.pop = now; f.x = x; f.y = y; f.sum += amount; f.crit = f.crit || crit;
    f.text = hitText(kind, f.sum, f.crit, shortNum); const L = hitLook(kind, f.crit); f.color = L[0]; f.size = L[1];
  };
  // (look `fx`) a skill's name: under the feet of the one who used it, the player's gold, the company's small and dim, and
  // no name again within NAME_GAP s
  const nameFloat = (x, y, name) => {
    const t0 = clock(), p = sim.state.player, own = Math.hypot(x - p.x, y - p.y) < 0.01; if (t0 - (fxName.get(name) ?? -1e9) < NAME_GAP * 1000) return; fxName.set(name, t0);
    addFloat(x, y, name, own ? '#f0c070' : '#a89c86', own ? 12 : 11, 0, null, null, { foot: true, dim: own ? 1 : 0.85, jx: 0, rank: own ? 1.5 : 1 });
  };
  // a chest's gold rises off it, gilt; gear follows as its own beam and card (sheet.js)
  sim.bus.on('chestOpened', (c) => addFloat(c.x, c.y, '+' + c.gold + ' gold', '#ffd070', 11, 32));
  sim.bus.on('combat', (c) => {
    if (c.t === 'hit') {                                                          // sparks fly off the struck, away from the striker
      const st = styleOfSrc(c.src, c.party, ENEMY_ACTOR), a = project(c.ax ?? c.x, c.ay ?? c.y, 0), b = project(c.x, c.y, 0);
      let dx = b.sx - a.sx, dy = b.sy - a.sy; const l = Math.hypot(dx, dy); if (l > 1e-3) { dx /= l; dy /= l; } else { dx = 0; dy = -1; }
      const sc = (st && ((c.heavy && st.heavySpark) || st.spark)) || [255, 232, 200];
      if (FXP) {                                                 // (look `fx`: the blow the painter's, by what was struck)
        const s = unitAt(c.x, c.y, c.party), by = unitAt(c.ax, c.ay, !c.party);
        fxTell('hit', c.x, c.y, { ax: c.ax ?? c.x, ay: c.ay ?? c.y, heavy: !!c.heavy, crit: !!c.crit, party: !!c.party, src: String(c.src || ''), kind: c.party ? '' : (s && s.kind) || '', big: s && s.boss ? 1.3 : 1, quake: !!(st && st.quake), far: Math.hypot((c.ax ?? c.x) - c.x, (c.ay ?? c.y) - c.y) > 5.5, own: !c.party && !!by && (by === sim.state.party[0] || by === sim.state.player), col: linear(sc) });
        if (st && st.quake && c.heavy) jolt('stamp', c.x, c.y);
      } else {
      fx.impact(c.x, c.y, dx, dy, sc, { heavy: c.heavy, crit: c.crit, now: clock(), shards: !!(st && st.shards) });
      if (c.heavy || c.crit) fx.shock(c.x, c.y, sc, { now: clock(), big: !!(c.heavy && c.crit) || !!(st && st.quake && c.heavy) });   // (v1.47) the blow thumps the ground
      if (st && st.quake && c.heavy) jolt('stamp', c.x, c.y);                // (v1.59) a golem's heavy blow shakes the room
      if (st && st.burn) blast(c.x, c.y, clock(), 0.22, 1.3);                // (v1.59) a fire beetle's spit bursts into light where it lands
      }
    }
    if (c.t === 'hit') {
      hitFloat(c.party ? 'hurt' : 'dealt', c.x, c.y, c.amount, !!c.crit);
      const kind = c.party ? (c.boss ? 'struckBoss' : c.heavy ? 'struckHeavy' : c.crit ? 'struck' : null) : c.heavy ? (c.crit ? 'heavyCrit' : 'heavy') : c.crit ? 'crit' : null;
      if (kind) jolt(kind, c.x, c.y, c.ax, c.ay);
    }
    else if (c.t === 'miss') addFloat(c.x, c.y, 'miss', '#9a93a8', 10);
    else if (c.t === 'xp') addFloat(c.x, c.y, '+' + shortNum(c.amount) + ' xp', '#c8a0ff', 10, 30);
    else if (c.t === 'cinders') addFloat(c.x, c.y, '+' + c.amount + ' ✦', '#ff9440', 11, 36);   // an elite's or a boss's cinders, for the smith
    else if (c.t === 'ability' && FXP) nameFloat(c.x, c.y, c.name);
    else if (c.t === 'ability') addFloat(c.x, c.y, c.name, '#ffb060', 11, 16);
    else if (c.t === 'down') { addFloat(c.x, c.y, c.name + ' falls', '#ff6a5a', 12, 26); jolt('down', c.x, c.y); }
    else if (c.t === 'rise') addFloat(c.x, c.y, c.name + ' rises', '#8fd08f', 12, 26);
    else if (c.t === 'fallen') addFloat(c.x, c.y, c.name + ' is slain', '#b8c4d8', 12, 30);
    else if (c.t === 'heal') hitFloat('heal', c.x, c.y, c.amount, false);
    else if (c.t === 'ward') addFloat(c.x, c.y, 'ward ' + shortNum(c.amount), '#8fc8ff', 11, 20);
    else if (c.t === 'warded') { addFloat(c.x, c.y, 'warded', '#8fc8ff', 10); if (FXP) fxTell('warded', c.x, c.y); }
    else if (c.t === 'wardBreak' && FXP) fxTell('wardbreak', c.x, c.y);
    else if (c.t === 'wardBreak') moment('ward_break', { by: c.id, tid: c.id, x: c.x, y: c.y }, { foeBy: false, ally: true });   // a ward spent: it shatters (skillfx.js)
    else if (c.t === 'hex') addFloat(c.x, c.y, 'hexed', '#b8e070', 11, 20);
    else if (c.t === 'tally') moment('tally_mark', { by: null, tid: c.id, x: c.x, y: c.y }, { foeBy: false, ally: true, life: c.secs || undefined });   // (v1.167: a tallyman's weight marks who it struck)
    else if (c.t === 'freed') fx.beam(c.x, c.y, SOUL_FREE, { now: clock(), life: 1.4 });   // a bound foe laid down by its lamp's breaking: its soul goes up
    else if (c.t === 'shared') { const L = (sim.world.enemies || []).find((o) => o.id === c.by); moment('boss_share', { x: L ? L.x : c.x, y: L ? L.y : c.y, tx: c.x, ty: c.y, by: c.by, tid: c.id }, { lift: 0 }); }   // (H4: a blow on the lamp, a guard's share of it: a bead of the lamp's light down the thread to him)
    else if (c.t === 'immune') addFloat(c.x, c.y, 'at attention', '#e8dcb0', 10, 18);   // (H4: a foe held by the Legate's call takes nothing)
    else if (c.t === 'lifeline') addFloat(c.x, c.y, 'Lifeline', '#f0e0a0', 12, 24);
  });
  const LOOT_RGB = { common: [220, 208, 185], fine: [120, 235, 110], rare: [90, 160, 255], heirloom: [255, 165, 50] };
  sim.bus.on('skill', (e) => {                                  // a skill's moment (battle.js skillEv)
    if (goEvent(e, clock()) && e.id !== 'shadowstep') return;   // (a hop's start: the figure's alone; a dash's is its look's too)
    if (LUM_SPELLS.has(e.id) || (FXP && FX_SKILLS.has(e.id))) spellEvent(e, clock());   // (these skills in Luminati's own looks: tools/render3d/world.js)
    else { sfx.event(e, clock()); if (LUM_ALSO.has(e.id)) spellEvent(e, clock()); }   // (and these with its pieces beside our light)
    if (e.id === 'firebolt' && e.at === 'land') {                // an explosion: its light on the room, and a harder jolt than a heavy blow's
      blast(e.tx, e.ty, clock(), 0.55, 2.4);
      jolt('blast', e.tx, e.ty);
    }
    if ((e.id === 'frost_nova' || e.id === 'turn_undead') && e.at === 'land') jolt('nova', e.tx, e.ty);
  });
  // the fight's other moments (skillfx.js, the boss pass): each boss's mechanic, from the boss (by) to those it raised,
  // called or issued to (tid, reached), followed by id while they move; and a level gained, at the member who gained it
  function moment(id, ev, more = {}) { sfx.moment({ id, by: ev.by ?? null, foeBy: true, tid: ev.tid ?? null, ally: false, x: ev.x, y: ev.y, tx: ev.tx ?? ev.x, ty: ev.ty ?? ev.y, reached: ev.reached || [], ...more }, clock()); }
  // a foe's warning (battle.js 'windup': the telegraph grammar): a heavy blow's ring, a shot's lane, in the light on both
  // painters (skillfx.js warn), and kept here for another painter to lay on its own ground (warnsNow)
  sim.bus.on('windup', (e) => {
    const life = e.wind + e.fly + 0.16;
    moment('warn', e, { foeBy: true, ally: true, life, wind: e.wind, fly: e.fly, heavy: e.heavy, bolt: e.bolt, boss: e.boss });
    warns.push({ e, t0: clock(), life, lock: null }); if (warns.length > 24) warns.shift();   // (another painter's markers; both painters' wind-up glow)
  });
  // a wind-up cut (battle.js 'interrupt', GDD v1.55: a stun, a freeze, a knockdown): its warning goes with it, on both painters
  sim.bus.on('interrupt', (e) => { sfx.cut(e.by); for (let i = warns.length - 1; i >= 0; i--) if (warns[i].e.by === e.by) warns.splice(i, 1); });
  sim.bus.on('bossIssue', (e) => moment('boss_issue', e));
  sim.bus.on('bossCall', (e) => moment('boss_call', e));
  sim.bus.on('bossKindle', (e) => moment('boss_kindle', e));
  sim.bus.on('bossSwarm', (e) => moment('boss_swarm', e));
  sim.bus.on('bossVespers', (e) => moment('boss_vespers', e));
  sim.bus.on('bossScales', ({ id }) => { banner = { text: `${bossName(id)} weighs you`, sub: bossLine.scales[1], until: clock() + 1800, small: true }; });
  sim.bus.on('bossForge', ({ id }) => { banner = { text: `${bossName(id)} goes to his anvil`, sub: bossLine.anvil[1], until: clock() + 2000, small: true }; });
  sim.bus.on('bossAnvil', ({ id, spoiled }) => { banner = { text: spoiled ? 'The piece is spoiled' : `${bossName(id)} arms a wight`, until: clock() + 1600, small: true }; });
  // (the Reach's, docs/art-critic-pass-reach-fx.md) the Weighmaster's weighing, his pan coming down (Luminati: world.js),
  // landing; Oruth at his anvil, and the work's end, a wight re-armed or the piece spoiled; the Stoker's slag let go
  sim.bus.on('bossScales', (e) => moment('boss_scales', e, { ally: true }));
  sim.bus.on('bossForge', (e) => { moment('boss_forge', e, { life: e.t }); forges.push({ by: e.by, t0: clock(), T: e.t, n: 0 }); });
  sim.bus.on('bossAnvil', (e) => {
    sfx.end('boss_forge', e.by); for (let i = forges.length - 1; i >= 0; i--) if (forges[i].by === e.by) forges.splice(i, 1);
    const o = (sim.world.enemies || []).find((q) => q.id === e.by), x = (o ? o.x : e.x) + FORGE_AT.dx, y = (o ? o.y : e.y) + FORGE_AT.dy;
    if (e.spoiled) { moment('boss_spoil', e); puffs.push({ kind: 'spoil', x, y }); }
    else { moment('boss_arm', e, { x: o ? o.x : e.x, y: o ? o.y : e.y }); puffs.push({ kind: 'arm', x: e.x, y: e.y }); blast(e.x, e.y, clock(), 0.45, 1.6); }
  });
  sim.bus.on('tellLand', (e) => {
    if (FXP) { const g = landOf(e); if (g) fxTell(g.k, e.x, e.y, g); }   // (look `fx`: what a boss's tell does to the floor, on top of its own marks: fxlook.js)
    if (e.kind === 'scales') { moment('boss_pan', e, { r: e.r }); jolt('stamp', e.x, e.y); }
    else if (e.kind === 'vent') { moment('boss_vent', e); puffs.push({ kind: 'vent', x: e.x, y: e.y }); }
    else if (GIANT_LANDS.has(e.kind)) jolt('giant', e.x, e.y);   // (the region bosses' landings: kingstone-critic-pass §4)
  });
  sim.bus.on('bossBoarding', ({ id }) => { banner = { text: `${bossName(id)} calls away boarders`, sub: bossLine.boarding[1], until: clock() + 1800, small: true }; });   // (v1.151)
  sim.bus.on('bossBoard', (e) => { if (e.cut) banner = { text: 'A line cut', sub: 'nobody comes along that one', until: clock() + 1400, small: true }; });   // (the effects pass gives a cut line its own look)
  sim.bus.on('bossWall', ({ id }) => { banner = { text: `${bossName(id)} calls his wall`, sub: bossLine.shieldwall[1], until: clock() + 1800, small: true }; });   // (v1.154)
  sim.bus.on('bossSing', ({ id }) => { banner = { text: `${bossName(id)} sings`, sub: bossLine.canticle[1], until: clock() + 1800, small: true }; });
  sim.bus.on('bossCanticle', ({ broken, reached }) => { banner = broken ? { text: 'His breath goes', sub: 'the song breaks', until: clock() + 1500, small: true } : reached.length ? { text: 'The fallen get up', sub: 'his now', until: clock() + 1500, small: true } : banner; });
  sim.bus.on('bossSpared', ({ id }) => { banner = { text: `${bossName(id)} sits down`, sub: 'on his own steps: beaten, not killed', until: clock() + 3200 }; });
  sim.bus.on('bossFled', ({ id }) => { banner = { text: `${bossName(id)} runs`, sub: 'out by the back stair, and gone', until: clock() + 2600 }; });
  sim.bus.on('bossVents', ({ id }) => { banner = { text: `${bossName(id)} opens the vents`, sub: bossLine.vents[1], until: clock() + 1800, small: true }; });
  if (FXP) sim.bus.on('bossMud', (e) => { for (const q of e.reached || []) fxTell('splash', q.x, q.y, { r: 1.6 }); });
  if (FXP) sim.bus.on('bossKindle', (e) => fxTell('slam', e.x, e.y, { r: 1.6, fire: true }));
  sim.bus.on('bossMud', (e) => { moment('boss_mud', e); jolt('stamp', e.x, e.y); });
  // (Hollin Ford Barn, v1.167) the Reeve's Clerk's mark (battle.js 'bossMark'): told on its member for its wind, held on
  // them for its t, struck off early when it runs out or he falls; a tallyman's weight's own small mark ('combat' tally)
  sim.bus.on('bossMark', (e) => {
    if (e.coming) moment('boss_mark_told', e, { ally: true, life: e.wind || undefined });
    else if (e.landed) { sfx.end('boss_mark_told', e.by); moment('boss_mark', e, { ally: true, life: e.t || undefined }); banner = { text: `${bossName(e.id)} ${bossLine.mark[0]}`, sub: bossLine.mark[1], until: clock() + 1800, small: true }; }
    else if (e.ended) sfx.end('boss_mark', e.by);
  });
  // (G4) the Tally's beads (battle.js 'bossBeads'): told at the great frame's foot for its wind, then the bead moved and a
  // tallyman out of the frame (world.js stepAbacus slides it on the frame itself)
  sim.bus.on('bossBeads', (e) => {
    if (e.coming) moment('boss_beads_told', { ...e, tid: null }, { ally: true, life: e.wind || undefined });
    else if (e.landed) { sfx.end('boss_beads_told', e.by); moment('boss_beads', { ...e, tid: null }, { ally: true, tid: null, landedTid: e.tid }); }
  });
  // (G5) the Green Warden's roots (battle.js 'bossRoots'): the marked places told for their wind, then the roots up out of
  // them (`reached`: the rings, else the one at x, y)
  sim.bus.on('bossRoots', (e) => {
    const reached = (e.rings || e.at || []).map((q) => ({ x: q.x ?? q[0], y: q.y ?? q[1] }));
    const r = (e.r ?? e.rings?.[0]?.r ?? 1.8) * Math.SQRT2;   // (a sim tile's reach drawn ×√2, as the warnings' circles)
    if (e.coming) moment('boss_roots_told', { ...e, tid: null, reached }, { ally: true, life: e.wind || undefined, r });
    else if (e.landed) { sfx.end('boss_roots_told', e.by); moment('boss_roots', { ...e, tid: null, reached }, { ally: true, r }); }   // (once a ring)
  });
  sim.bus.on('battle', (b) => { if (!b.on) sfx.endAll(['boss_mark_told', 'boss_mark', 'tally_mark', 'boss_beads_told', 'boss_roots_told']); });   // (nothing strikes the mark off when the party walks out of the room)
  sim.bus.on('bossFlood', (e) => { if (e.level > 0) { moment('boss_bells', e); jolt('bell', e.x ?? sim.state.player.x, e.y ?? sim.state.player.y); } });
  // (H2, the Pilgrims' Stair's Last Ledge: battle.js 'bossCornice') the rearguard marks stretches of the cornice: told for
  // its wind (the cracks run along them and the snow shivers: world.js, from the sim's tells), then they go over the drop,
  // the snow breaking away into the cloud (world.js), and whoever stood on one is knocked down in a burst of it
  sim.bus.on('bossCornice', (e) => {
    const spans = e.spans || [];
    if (e.coming) { banner = { text: `${bossName(e.id)} ${bossLine.cornice[0]}`, sub: bossLine.cornice[1], until: clock() + 1800, small: true }; for (const s of spans) moment('boss_cornice_told', { x: (s.x0 + s.x1) / 2, y: (s.y0 + s.y1) / 2, span: s }, { ally: true, life: e.wind || undefined }); return; }
    if (!e.landed) return;
    banner = { text: 'The cornice gives way', sub: 'the snow goes over the drop', until: clock() + 1600, small: true };
    for (const s of spans) { const x = (s.x0 + s.x1) / 2, y = (s.y0 + s.y1) / 2; moment('boss_cornice', { x, y, span: s }, { ally: true }); puffs.push({ kind: 'cornice', x, y, span: s }); jolt('stamp', x, y); }
    for (const tid of e.tids || []) { const m = sim.state.party.find((q) => q.id === tid), i = sim.state.party.indexOf(m), a = i === 0 ? sim.state.player : m; if (a) { moment('knock_dust', { by: tid, tid, x: a.x, y: a.y }, { ally: true }); puffs.push({ kind: 'knock', x: a.x, y: a.y }); } }
  });
  // (H3, the Soulcracks' Choir: battle.js 'bossChoir') the Glass Prior wakes two of his glassed pilgrims: the glass cracks
  // on them for its wind (skillfx boss_choir_told; the statue shivers and burns: world.js glassFrame, from the sim's 'choir'
  // tells), then they step out of it, the glass bursting off them (boss_choir; the statue gone with its prop: hybrid.js
  // glassGone; the glass-touched stand up out of it, renderer RISE_LOOK). Once the last of the eight is up, he stands alone
  sim.bus.on('bossChoir', (e) => {
    const wake = e.wake || [];
    if (e.coming) { banner = { text: `${bossName(e.id)} ${bossLine.choir[0]}`, sub: bossLine.choir[1], until: clock() + 1800, small: true }; for (const s of wake) moment('boss_choir_told', { x: s.x, y: s.y }, { ally: true, life: e.wind || undefined }); return; }
    if (!e.landed) return;
    for (const s of wake) { moment('boss_choir', { x: s.x, y: s.y }, { ally: true }); puffs.push({ kind: 'choir', x: s.x, y: s.y }); jolt('stamp', s.x, s.y); }
    if (e.left === 0) bannerNext = { text: 'His choir is all standing', sub: 'no more in the rows: he stands alone', for: 2200, small: true };   // (after the wake's own banner: the story agent's)
  });
  // (H4, the Barracks Chapel: battle.js 'standing') a Praetorian fallen while the guard-lamp burns lies where he fell, the
  // lamp's violet-white gathering in him for the 4 s (boss_standing_told, the motes rising off him, the column standing up out
  // of him at the last), and he stands (boss_standing; his stand-up, the enemy loop's `stood`)
  sim.bus.on('bossStanding', (e) => {
    if (e.coming) { moment('boss_standing_told', { ...e, tid: e.eid }, { life: e.wind || undefined }); return; }
    if (e.landed) { moment('boss_standing', { ...e, tid: e.eid }); if (!banner || banner.until < clock()) banner = { text: LAMP_LINES.stands[0], sub: LAMP_LINES.stands[1], until: clock() + 1400, small: true }; }
  });
  // Brother Cobb's key brings the chain down: told for its wind (the key's glint at the door, the chain shivering and
  // running, the floor under the lamp marked: boss_lamp_told; the chain's shiver Luminati's, hybrid.js lampOf), then the
  // lamp drops (lampAir) and lands burning on the chapel floor (boss_lamp, a jolt, the dust)
  sim.bus.on('bossLampDown', (e) => {
    if (e.coming) {
      lampTurn = { at: clock(), id: e.by, wind: (e.wind || 1.5) * 1000 };
      banner = { text: LAMP_LINES.told[0], sub: LAMP_LINES.told[1], until: clock() + 2400, small: true }; bannerNext = { text: LAMP_LINES.cobb, for: 2600, small: true };
      moment('boss_lamp_told', e, { ally: true, life: e.wind || undefined, cobb: e.cobb || null, lift: LAMP_AIR * ZH });
      return;
    }
    if (!e.landed) return;
    moment('boss_lamp', e, { ally: true }); jolt('stamp', e.x, e.y); puffs.push({ kind: 'lampfall', x: e.x, y: e.y }); blast(e.x, e.y, clock(), 0.4, 1.2);
  });
  // the lamp broken (after its own fall and bossDown): its glass bursting and the light going out of every Praetorian as he
  // lies down at his post (guard_lie at each, the light sinking out of his mask)
  sim.bus.on('bossLampBroken', (e) => {
    moment('boss_lamp_broken', e, { ally: true }); jolt('stamp', e.x, e.y); puffs.push({ kind: 'lampbreak', x: e.x, y: e.y });
    for (const id of e.ids || []) { const g = (sim.world.enemies || []).find((o) => o.id === id); if (g) moment('guard_lie', { x: g.x, y: g.y, tid: id }); }
    bannerNext = { text: LAMP_LINES.broken[0], sub: LAMP_LINES.broken[1], for: 3400 };
  });
  // (the Glass Keep's hall: battle.js 'attention') the Glass Legate calls the hall to attention: the marked ground told for
  // its wind (its edge drawn and filling, chevrons running in: boss_attention_told), then lit while it holds, every foe on
  // it held at its post (boss_attention; each held one ringed, battle.js e.attnUntil: skillfx's bossAuras), and gone
  sim.bus.on('bossAttention', (e) => {
    if (e.coming) { banner = { text: `${bossName(e.id)} ${bossLine.attention[0]}`, sub: bossLine.attention[1], until: clock() + 1800, small: true }; moment('boss_attention_told', e, { ally: true, life: e.wind || undefined, ground: e.ground }); return; }
    if (e.landed) { moment('boss_attention', e, { ally: true, life: (e.hold || 4) + 0.3, ground: e.ground, reached: (e.rooted || []).map((id) => { const g = (sim.world.enemies || []).find((o) => o.id === id); return g ? { id, x: g.x, y: g.y } : null; }).filter(Boolean) }); jolt('stamp', e.x, e.y);
      for (const c of e.called || []) { moment('praetor_step', { x: c.x, y: c.y, tid: c.id }); puffs.push({ kind: 'frostcrack', x: c.x, y: c.y }); }   // (a Praetorian stepped out of the frozen ranks onto the ground: the rime cracking off him)
      return; }
    if (e.ended) sfx.end('boss_attention', e.by);
  });
  sim.bus.on('battle', (b) => { if (!b.on) { sfx.endAll(['boss_attention', 'boss_attention_told', 'boss_standing_told', 'boss_lamp_told', 'boss_ranks_told', 'boss_flare']); lampTurn = null; } });
  // ── the Ember Pit (T6; battle.js 'verse'; docs/ember-throne-plan.md §4): the vessel's fight as the ending is told ───────────
  // the ranks walking up out of the Ranks two by two (told at the doorway they come through: boss_ranks_told; they get up off
  // the floor, RISE_LOOK); one that reaches the pit's mouth walks into the fire (boss_fed: its light drawn into the flame, the
  // flame flaring); the Kindler walking in last (his coat on the rim: hybrid.js coatOf), the vessel flaring for 10 s
  // (boss_flare round its foot); Lucan's verse (an aura of its own while he sings: skillfx.js verseAura; broken, the voice
  // shattering, boss_verse_broken); the flame going out (boss_verse_done, the vessel guttering into its dark, rimed); the
  // vessel broken (boss_vessel_broken, its iron flying, and the faithful going free: their light up out of each, freed)
  sim.bus.on('bossRanks', (e) => {
    if (e.coming) { moment('boss_ranks_told', e, { ally: true, life: e.wind || undefined }); if (!banner || banner.until < clock()) banner = { text: e.feed ? 'A rank of the faithful walks up' : 'A rank of the faithful comes', sub: e.feed ? 'cut them down before they reach the pit' : 'they fight now: the Kindler has gone in', until: clock() + 1800, small: true }; }
  });
  sim.bus.on('bossFed', (e) => {
    const v = vesselOf(sim); moment('boss_fed', { ...e, tx: v ? v.x : e.x, ty: v ? v.y : e.y }, { ally: true }); puffs.push({ kind: 'vesselfed', x: v ? v.x : e.x, y: v ? v.y : e.y }); blast(v ? v.x : e.x, v ? v.y : e.y, clock(), 0.4, 1.4);
    banner = { text: FINALE_LINES.fed[0], sub: FINALE_LINES.fed[1], until: clock() + 2200, small: true };
  });
  sim.bus.on('bossFlare', (e) => { if (e.on) moment('boss_flare', e, { ally: true, life: e.t || 10 }); else sfx.end('boss_flare', e.by); });
  sim.bus.on('bossKindlerIn', (e) => {
    if (e.walking) { banner = { text: FINALE_LINES.kindler[0], sub: FINALE_LINES.kindler[1], until: clock() + 3400 }; return; }
    if (e.landed) { const v = vesselOf(sim); moment('boss_kindler_in', { ...e, x: v ? v.x : e.x, y: v ? v.y : e.y }, { ally: true }); jolt('stamp', e.x, e.y); blast(e.x, e.y, clock(), 0.6, 1.6); puffs.push({ kind: 'vesselfed', x: v ? v.x : e.x, y: v ? v.y : e.y }); }
  });
  sim.bus.on('bossVerse', (e) => {
    if (e.start) { banner = { text: FINALE_LINES.verse[0], sub: FINALE_LINES.verse[1], until: clock() + 3200 }; moment('boss_verse_start', { ...e, tid: e.lucan }, { ally: true, foeBy: false }); return; }
    if (e.broken) { moment('boss_verse_broken', { ...e, tid: e.lucan }, { ally: true, foeBy: false }); banner = { text: FINALE_LINES.broken[0], sub: FINALE_LINES.broken[1], until: clock() + 2600, small: true }; }
  });
  sim.bus.on('bossVerseDone', (e) => {
    const v = vesselOf(sim); moment('boss_verse_done', { ...e, x: v ? v.x : e.x, y: v ? v.y : e.y }, { ally: true }); jolt('bossDown', v ? v.x : e.x, v ? v.y : e.y); puffs.push({ kind: 'vesseldark', x: v ? v.x : e.x, y: v ? v.y : e.y });
    sfx.endAll(['boss_flare', 'boss_ranks_told']);
    banner = { text: FINALE_LINES.dark[0], sub: FINALE_LINES.dark[1], until: clock() + 3200 }; bannerNext = { text: FINALE_LINES.mute[0], sub: FINALE_LINES.mute[1], for: 3000, small: true };
  });
  sim.bus.on('bossVesselBroken', (e) => {
    moment('boss_vessel_broken', e, { ally: true }); jolt('bossDown', e.x, e.y); puffs.push({ kind: 'vesselbreak', x: e.x, y: e.y }); blast(e.x, e.y, clock(), 0.8, 2);
    for (const id of e.ids || []) { const g = (sim.world.enemies || []).find((o) => o.id === id); if (g) { moment('rite_freed', { x: g.x, y: g.y, tid: id }); fx.rise(g.x, g.y, { now: clock(), life: 2.2, col: SOUL_FREE }); } }
    fx.rise(e.x, e.y, { now: clock(), life: 3.2, col: SOUL_FREE });   // (the Kindler with them, and every one that walked in)
    bannerNext = { text: FINALE_LINES.free[0], sub: FINALE_LINES.free[1], for: 4200 };
  });
  // the fight's first words: the Kindler from the rim, Lucan bound (the story agent's)
  sim.bus.on('bossWave', ({ id }) => { if (id === VESSEL_KIND) bannerNext = { text: 'The Kindler, from the rim', sub: FINALE_LINES.welcome, for: 4200, small: true, then: { text: 'Lucan, bound', sub: FINALE_LINES.lucan, for: 3800, small: true } }; });
  // (H2, the Bell Ledge: battle.js roomAllies 'redhandTurn') Nan Ruddock's crossbows turn and fight beside the company (the
  // story agent's lines); with Brannoc along, his line after; when the room's fight is done, they stay holding the Stair
  let posted = null;
  sim.bus.on('redhandTurn', (e) => {
    // (after the fight's first wave's banner, which the same moment raises: queued, not shown over it)
    const brannoc = sim.state.party.some((m) => m.id === 'brannoc') ? { text: 'Brannoc: \u201cExcuse me staring. They never did that when I was in.\u201d', for: 3400, small: true } : null;
    bannerNext = { text: 'Nan Ruddock\u2019s crossbows turn', sub: '\u201cContract\'s broken. Face up the Stair, lads.\u201d', for: 3600, then: brannoc };
    for (const id of e.ids || []) { const m = (sim.world.allies || []).find((q) => q.id === id); if (m) moment('ally_join', { by: id, tid: id, x: m.x, y: m.y }, { ally: true }); }
    posted = { room: e.id, said: false };
  });
  sim.bus.on('battle', (b) => {
    if (b.on || !posted || posted.said || b.why === 'defeat' || b.why === 'left' || !sim.world.posted || sim.world.posted.room !== posted.room) return;
    posted.said = true; banner = { text: 'The Redhand hold the Stair behind you', sub: '\u201cFirst job we ever did for free. Don\'t tell anyone.\u201d', until: clock() + 4200 };
  });
  sim.bus.on('levelChanged', () => { posted = null; });
  sim.bus.on('levelUp', (l) => {
    const i = sim.state.party.findIndex((q) => q.id === l.id), m = sim.state.party[i]; if (!m) return;   // (one on the bench isn't drawn)
    const u = i === 0 ? sim.state.player : m; if (u.x === undefined) return;
    moment('level_up', { by: l.id, tid: l.id, x: u.x, y: u.y }, { foeBy: false, ally: true });
  });
  sim.bus.on('loot', (l) => { if (!l.salvaged) fx.beam(l.x, l.y, LOOT_RGB[l.item.r] || LOOT_RGB.common, { now: clock() }); });   // a drop: a column of light where it fell
  sim.bus.on('wave', (w) => {
    // (v1.152) a stand's waves (camps.js `stand`: Brine Cross): its first the stand's own banner, each after under its wave's number
    // (each stand's own lines: STAND_LINES; one with none of its own, its waves' numbers alone)
    const SL = STAND_LINES[w.camp];
    if (w.of && !w.cleared && w.wave === 1 && SL?.first) { banner = { text: SL.first[0], sub: SL.first[1], until: clock() + 3200 }; return; }
    banner = { text: w.cleared ? `Wave ${w.wave} cleared` : w.of ? `Wave ${w.wave} of ${w.of}` : `Wave ${w.wave}`, sub: w.of && !w.cleared ? SL?.wave : undefined, until: clock() + (w.cleared ? 1600 : 1300), small: true };
  });
  // (v1.152) Brine Cross held: Old Gannet breaks his lamp on the barricade, the drowned lie down (battle.js standHeld)
  // (Greenwood G4, docs/greenwood-plan.md §4c: the Antler Stones' moot held, Thane Ivo's horn; the story agent's lines)
  sim.bus.on('standHeld', (e) => {
    const SL = STAND_LINES[e.id] || STAND_LINES.brine_cross;
    banner = { text: SL.held[0], sub: SL.held[1], until: clock() + 4200 };
    if (SL.souls) fx.rise(e.x, e.y, { now: clock(), life: 3.2, col: SOUL_FREE });
    bannerNext = { text: SL.after, for: 3000, small: true };
  });
  // bosses (battle.js): who stands in the hall, what it does, and its fall
  // (H4) the guard-lamp's chain and its breaking, a Praetorian standing, the Legate's fall (the story agent's)
  const LAMP_LINES = { told: ['The guard-lamp comes down on its chain', 'strike the lamp: its guard close round it take a share of every blow'],
    cobb: 'Brother Cobb: \u201cStand clear! That is, mind your heads.\u201d', stands: ['A Praetorian stands up again', 'while the lamp burns'],
    broken: ['The guard-lamp is broken', 'the Empress\u2019s guard lie down at their posts'], legate: ['The Glass Legate holds out his case', 'for the Lady Livia, into her hand'] };
  // (T6, the Ember Pit: the story agent's lines)
  const FINALE_LINES = { fed: ['A rank walks into the fire', 'the vessel burns brighter'],
    kindler: ['The Kindler walks in last', '\u201cMost of them volunteered.\u201d The vessel flares: keep out of its fire'],
    verse: ['Lucan sings the last verse', 'everything in the pit turns on him: keep him standing till it\u2019s sung'],
    broken: ['Lucan\u2019s breath breaks', 'he\u2019ll get up and start the verse again'],
    dark: ['The flame goes out', 'the vessel is dark and cold: break it'], mute: ['Lucan stops singing', 'he tries to speak, and nothing comes'],
    free: ['The vessel is broken', 'the faithful go free, the Kindler with them'],
    welcome: '\u201cCome in, friends, come in. After tonight nobody need ever be tired again. Isn\u2019t that worth the climb?\u201d',
    rankCut: '\u201cMust you, friend? They walked all this way. Let them walk the last of it.\u201d',
    guardDown: '\u201cLeave Luke be, friend. He\u2019ll sing for us once it\u2019s lit. He has the voice for it. Everyone always said so.\u201d',
    lucan: '\u201cCut me loose when you can. I know the verse. I\u2019d like to finish something.\u201d' };
  const bossLine = {
    // (the Greenwood's, greenwood-plan.md §4c, §4d: the Tally's beads, the Green Warden's roots, the Tithe-Reeve's arrears)
    beads: ['moves a bead', 'every bead it moves brings a tallyman out of the frame: put it down fast'],
    roots: ['puts down roots', 'the ground it marks goes green: step off it or the roots hold you'],
    arrears: ['collects', 'a shield for every soul he holds: stand at a cage to open it'], call: ['calls his men to him', 'he stands behind them until they fall'], kindle: ['kindles the dead', 'the last one down gets back up'], line: ['holds the line', 'the dead near it take half: knock it down first'], swarm: ['drums', 'while he drums, more come out of the tunnels: put him down'],
    words: ['draws breath', 'the hood draws in, then it speaks down a line: step out of it, and put down what gets up'],   // (a PROTOTYPE: the Last Word's)
    mud: ['stamps', 'mud comes up round your feet: step out of it'], cage: ['carries a lit cage', 'while his cage burns he mends: break it first'],
    vespers: ['sings', 'while a cantor sings, the drowned mend: silence them'], bells: ['rings the bells', 'the water comes in from the walls: keep to the middle'],
    issue: ['issues arms', 'the most broken of his ranks stands up whole: put him down first'], sluice: ['opens the sluice', 'the vat runs across the floor: step out of it'],
    ring: ['stands', 'red on the ground: get out of it before it lands'],   // (the Kingstone, GDD §19 v1.105)
    chutes: ['blows the whistle', 'the shift\'s load comes down on the crosses: step off them'],
    scales: ['weighs you', 'the one with the most life left pays: step off the pan'], anvil: ['goes to his anvil', 'strike him while he works, or a wight rises re-armed'],
    flee: ['will not be taken', 'he runs before he falls'], vents: ['opens the vents', 'the floor glows where the slag comes up: step off it'],
    tide: ['calls the tide in', 'the drowned mend in the water: keep to the middle'],
    boarding: ['calls away boarders', 'stand where a grapple lands and cut its line'],
    shieldwall: ['calls his wall', 'shields turn blows from the front: go round, or knock one down'],   // (the Seventh's Champion, v1.154)
    canticle: ['sings the Canticle', 'hurt him while he sings, or the fallen get up'],
    mark: ['enters you in his tally', 'the one he marks takes more: keep them out of it till the mark lifts'],
    cornice: ['cracks the cornice', 'the marked snow goes over the drop: get back from the edge'],
    choir: ['wakes his choir', 'where the glass cracks, a pilgrim steps out to fight'],
    standing: ['burns over the altar', 'while it burns, its guard get up again: hold them till Brother Cobb\'s key'],
    attention: ['calls the hall to attention', 'his guard on the marked ground can\'t be hurt: strike the Legate'],
    verse: ['burns in the pit\'s mouth', 'cut the faithful down before they reach it; free Lucan and keep him standing while he sings'] };   // (T6: the story agent's)   // (H4: the story agent's)   // (Prior Gervase, H3: the story agent's)   // (the rearguard, H2: the story agent's)   // (the Reeve's Clerk, v1.167)   // (Lucan, v1.154)   // (Admiral Hesk, v1.151)   // (the Harbourmaster, v1.150)   // (the Foreman, v1.124)
  sim.bus.on('bossWave', ({ id, name }) => { const B = BOSSES[id]; banner = { text: name, sub: (bossLine[B.mech] || ['', ''])[1], until: clock() + 3200 }; });   // (a mechanic with no line yet: the name alone, never a throw)
  // (named from the boss: the Mere Tower's wardens call, drum and kindle too)
  const bossName = (id) => ({ redhand_captain: 'Garrow', goblin_chief: 'Skarn', robed_stranger: 'The Stranger' })[id] || (BOSSES[id] ? BOSSES[id].name : 'The warden');
  sim.bus.on('bossCall', ({ id }) => { banner = { text: `${bossName(id)} calls ${id === 'redhand_captain' ? 'his men' : id === 'spider_queen' ? 'her brood' : 'for help'}`, sub: bossLine.call[1], until: clock() + 2200, small: true }; });
  sim.bus.on('bossSwarm', ({ id }) => { banner = { text: id === 'goblin_chief' ? 'Skarn drums: goblins pour out' : id === 'rat_king' ? 'The knot squeals: rats pour out' : `${bossName(id)} calls more out of the dark`, sub: bossLine.swarm[1], until: clock() + 2000, small: true }; });
  sim.bus.on('bossIssue', ({ id }) => { banner = { text: `${bossName(id)} issues arms`, sub: 'one of his ranks stands up whole', until: clock() + 1800, small: true }; });
  sim.bus.on('bossSluice', ({ id }) => { banner = { text: `${bossName(id)} opens the sluice`, sub: bossLine.sluice[1], until: clock() + 1800, small: true }; });
  sim.bus.on('bossChutes', ({ id }) => { banner = { text: `${bossName(id)} blows the whistle`, sub: bossLine.chutes[1], until: clock() + 1800, small: true }; });
  sim.bus.on('bossMud', ({ id }) => { banner = { text: `${bossName(id)} stamps`, sub: bossLine.mud[1], until: clock() + 1800, small: true }; });
  sim.bus.on('bossCage', (e) => {
    if (e.id === 'teague') { banner = { text: "Teague's cage breaks", sub: "a soul goes free · he's only a man now", until: clock() + 2400, small: true }; return; }
    if (e.opened) { moment('boss_cage', { ...e, tid: null }, { ally: true }); banner = { text: 'A soul-cage opens', sub: e.left ? `a soul goes free · ${e.left} ${e.left === 1 ? 'cage' : 'cages'} still shut` : 'a soul goes free · his last shield is gone', until: clock() + 2000, small: true }; }   // (G5: a Tithe-Reeve's soul-cage opened, a shield of his gone: skillfx.js; the art pass's round 2: the opening read as nothing in the fight, a banner as Teague's cage has; the fight's first, his cages counted, draws nothing)
  });
  sim.bus.on('bossVespers', () => { banner = { text: 'Another sister stands to sing', sub: bossLine.vespers[1], until: clock() + 2000, small: true }; });
  sim.bus.on('bossFlood', ({ level }) => { banner = level ? { text: 'A bell · the water rises', sub: bossLine.bells[1], until: clock() + 2000, small: true } : { text: 'The water goes down', until: clock() + 1800, small: true }; });
  sim.bus.on('bossKindle', ({ id }) => { banner = { text: `${bossName(id)} kindles the dead`, sub: bossLine.kindle[1], until: clock() + 2000, small: true }; });
  sim.bus.on('bossDown', (e) => { if (e.spared) return; if (e.x !== undefined) jolt('bossDown', e.x, e.y); else jolt('bossDown', sim.state.player.x, sim.state.player.y); });
  // (Vane runs, Lucan sits down: their own banners stand, v1.154)
  sim.bus.on('bossDown', ({ id, name, raid, fled, spared }) => { if (!fled && !spared && !raid && id === 'glass_legate') bannerNext = { text: LAMP_LINES.legate[0], sub: LAMP_LINES.legate[1], for: 3400 }; });   // (H4: the Legate falls holding out his case: the story agent's)
  sim.bus.on('bossDown', ({ name, first, tower, raid, fled, spared }) => { if (fled || spared) return; if (raid) { banner = { text: `${name} falls`, until: clock() + 2600 }; return; } const back = `back in ${Math.round(BOSS_BACK / 60)} min · the room fights on`; banner = { text: `${name} falls`, sub: tower ? `a landing · the satchel is banked${first ? ' · something was left behind' : ''}` : first ? `${back} · something was left behind` : back, until: clock() + 3200 }; });
  sim.bus.on('tideTurned', () => { banner = { text: 'The room falls back', sub: 'the tide turns: the next climb starts here', until: clock() + 2200, small: true }; });
  sim.bus.on('battle', (b) => { if (b.on && sim.raid) { const R = sim.raid; banner = { text: sim.battle && sim.battle.boss ? bossName(sim.battle.boss) : `Level ${b.level} room`, sub: sim.battle && sim.battle.boss ? 'a raid' : gateRoom() ? `a raid · hold ${R.waves} waves to drop the gate` : `a raid · hold ${R.waves} waves`, until: clock() + 1800 }; return; }
    if (b.on) banner = sim.world.site === 'mere_tower' ? { text: 'The Mere Tower', sub: `the stair hall · wave ${(sim.state.tower || {}).wave + 1}`, until: clock() + 1600 } : { text: `Level ${b.level} room`, sub: gateRoom() ? `${dangerWord(b.level)} · hold ${gateRoom().waves} waves to drop the gate` : dangerWord(b.level), until: clock() + (gateRoom() ? 2200 : 1100) }; });
  // the floor's gates (sim world.js gatesOf, GDD §3.4 v1.70, v1.118 a gate a room): the one this room's waves win while
  // it's up (the room's first, if it wins two); down, a banner
  const gateRoom = () => { const w = sim.world, bt = sim.battle; return bt && w.gateShut && !bt.camp && !bt.tower ? (w.gates || []).find((g) => g.rooms.includes(bt.room) && gateUp(w, g)) || null : null; };
  sim.bus.on('gateOpened', (e) => { banner = { text: 'The gate is down', sub: e.hall ? 'it sinks into the floor · the way to the hall is open' : 'it sinks into the floor · the way on is open', until: clock() + 3200 }; });
  sim.bus.on('levelUp', (l) => { banner = { text: `${l.name} reaches level ${l.level}`, until: clock() + 2200, small: true }; });
  sim.bus.on('defeat', (d) => { banner = { text: 'Your party is beaten', sub: `you wake at the temple · Weakened${d.lost ? ` · lost ${d.lost} gold` : ''}`, until: clock() + 3600 }; });
  // one of the slain raised: the column of holy light over them where they stand (fx.rise), and their ghost turning solid
  // (raisedAt, keyed by the member: presentation only). One on the bench isn't drawn, so only the banner says it.
  const raisedAt = new WeakMap();
  sim.bus.on('resurrected', (r) => {
    const m = sim.state.party.find((q) => q.id === r.id), now = clock(); if (!m) return;
    raisedAt.set(m, now);
    const u = m === sim.state.party[0] ? sim.state.player : m; if (u.x !== undefined) fx.rise(u.x, u.y, { now });
  });
  // the count (sim lamps.js): a lamp breaks with its keeper, its souls going up in a violet column; a cage breaks underfoot
  const SOUL_FREE = [200, 180, 255];
  sim.bus.on('lampBroken', (l) => {
    if (l.id === VESSEL_KIND) { fx.rise(l.x, l.y, { now: clock(), life: 2.6, col: SOUL_FREE }); return; }   // (T6: the vessel's own banners, bossVesselBroken)
    banner = { text: `${l.name} breaks`, sub: l.first ? `${l.held} souls go free · its line lies down` : 'its line lies down', until: clock() + 3600 };
    fx.rise(l.x, l.y, { now: clock(), life: 2.6, col: SOUL_FREE });
  });
  sim.bus.on('cageBroken', (c) => fx.rise(c.x, c.y, { now: clock(), life: 1.6, col: SOUL_FREE }));
  sim.bus.on('resurrected', (r) => { banner = { text: `${r.name} is raised`, sub: r.how === 'shrine' ? 'back on their feet · the shrine’s light fades' : 'back on their feet · the temple’s grace', until: clock() + 3000 }; });
  // How a room's level reads against your hero's: at or below → gold, +1 → amber, +2 → orange, +3 or more → red.
  const DANGER = [['#f0c880', 'even match'], ['#ffc060', 'a step up'], ['#ff9a50', 'dangerous'], ['#ff5a4a', 'deadly']];
  const dangerOf = (lv) => DANGER[Math.max(0, Math.min(3, lv - sim.state.party[0].level))];
  const dangerColor = (lv) => dangerOf(lv)[0], dangerWord = (lv) => dangerOf(lv)[1];
  // a boss away (sim battle.js roomBossAway, GDD v1.73): in his room, who holds it and when he's back, a game-time clock (it
  // stands still while the game is closed); under the wave pill while the room fights on (v1.117), else a pill of its own
  function hallAway() {
    const w = sim.world; if (!w || w.kind !== 'dungeon' || !w.level || sim.raid) return null;   // (a raid's bosses are always home)
    const pl = sim.state.player, c = sim.battle ? null : w.level.cells.get(Math.floor(pl.x) + ',' + Math.floor(pl.y));
    const a = roomBossAway(sim.state, w, sim.battle ? sim.battle.room : c ? c.room : -1); if (!a) return null;
    const s = Math.ceil(a.left), m = Math.floor(s / 60);
    return { name: BOSSES[a.id].name, clock: `${m}:${String(s % 60).padStart(2, '0')}` };
  }
  function drawHallAway() {
    const A = hallAway(); if (!A) return;
    const k = vw / window.innerWidth, txt = `${A.name.toUpperCase()}  ·  BACK IN ${A.clock}`, dc = '#c8b8a0';
    octx.font = `700 ${Math.round(11 * k)}px ui-monospace, Menlo, monospace`; octx.textAlign = 'center';
    const tw = octx.measureText(txt).width + 18 * k, mmL = vw - (MM_CSS + 2 * MM_PAD + MM_RIGHT + safeR + 8) * k;
    const px = Math.max(tw / 2 + 10 * k, Math.min(vw / 2, mmL - tw / 2)), py = (hudB + 16) * k;
    octx.fillStyle = 'rgba(14,10,18,0.82)'; octx.strokeStyle = dc; octx.lineWidth = Math.max(1, k);
    octx.beginPath(); octx.roundRect(px - tw / 2, py - 13 * k, tw, 19 * k, 9 * k); octx.fill(); octx.stroke();
    octx.fillStyle = dc; octx.fillText(txt, px, py + 1 * k);
  }
  function drawBattle(ox, oy, ix, iy, pz, now) {
    const k = vw / window.innerWidth, w = sim.world, b = sim.battle, party = sim.state.party;
    const scr = (x, y, lift = 0) => { const z = heightAt(w, Math.floor(x), Math.floor(y)), P = project(x, y, z); return [(ox + P.sx) * S, (oy + P.sy - lift) * S]; };
    const bar = (x, y, frac, col, wide = 18) => {
      const [sx, sy] = scr(x, y, 62), bw = wide * S * 0.9, bh = Math.max(3, 3.2 * k);
      if (FIG_LOOK) {                                           // (thinner, no black box: a dark line under a lit one; one of ours unhurt, faint)
        const h = Math.max(2, 2.4 * k), f = Math.max(0, Math.min(1, frac)); octx.globalAlpha = frac >= 0.999 && col !== '#d24a3c' && col !== '#ff9a3a' ? 0.5 : 0.94;
        octx.fillStyle = 'rgba(10,8,14,0.66)'; octx.beginPath(); octx.roundRect(sx - bw / 2 - 0.7 * k, sy - 0.7 * k, bw + 1.4 * k, h + 1.4 * k, 1.6 * k); octx.fill();
        octx.fillStyle = col; octx.fillRect(sx - bw / 2, sy, bw * f, h); octx.fillStyle = 'rgba(255,240,214,0.22)'; octx.fillRect(sx - bw / 2, sy, bw * f, Math.max(1, h * 0.38)); octx.globalAlpha = 1; return;
      }
      octx.fillStyle = 'rgba(8,6,12,0.8)'; octx.fillRect(sx - bw / 2 - k, sy - k, bw + 2 * k, bh + 2 * k);
      octx.fillStyle = col; octx.fillRect(sx - bw / 2, sy, bw * Math.max(0, Math.min(1, frac)), bh);
    };
    if (b) {
      for (const e of w.enemies || []) if (e.hp > 0 && !(e.spawn > 0) && (!bigOf(e, null, w) || (e.elite && !e.boss && (ELITE_BIG[e.kind] || (ELITE_K && !BIG[e.kind]))))) bar(e.x, e.y, e.hp / e.maxHp, e.elite ? '#ff9a3a' : '#d24a3c', e.elite || e.rival ? 24 : 18);   // (a rival's as long as a party member's)
      for (const m of w.allies || []) if (!m.down && m.hp > 0) bar(m.x, m.y, m.hp / maxHpOf(m), '#4f8f74', 14);   // (the Ring's other companies: a cooler green, shorter)
      party.forEach((m, i) => { if (m.down || m.fallen || (i && b.bout && b.bout.alone)) return; const x = i ? (fol[i - 1] || m).x : ix, y = i ? (fol[i - 1] || m).y : iy; const s = sim.state.party[i]; const mx = maxHpOf(s); bar(x, y, s.hp / mx, '#5aa35c', 16); });
      // the room-level · wave pill under the HUD, tinted by how far the room is above you
      // …and, from the second wave, how far the tide has lifted the foes (GDD §7.1: each wave of a visit is tougher)
      const T = b.tower && sim.state.tower, sat = T ? `  ·  ${T.satchel.gold}g ${T.satchel.cinders}✦` : '';   // (the Mere Tower: its wave, its strength, the satchel at risk)
      const G = gateRoom(), held = G ? Math.min(G.waves, b.between ? b.wave : Math.max(0, b.wave - 1)) : 0;   // (the gate: waves held this visit)
      const A = !T && !b.boss ? hallAway() : null;   // (his room's boss away: his timer under the pill, v1.73 / v1.117)
      const R = sim.raid;   // (a raid: its own count, raid.js)
      // the party's endurance (the owner, 2026-11-15, mana's step 2): the heals its healers can still pay for, ♥ ×N, while a
      // wave is on; nothing when nobody has a heal in play (skills.js healsLeft)
      let hl = -1; for (const m of sim.state.party) { if (m.down || m.fallen) continue; const n = healsLeft(m, sim.state.trials, (q, a) => abilityMods(q, a.name).cost); if (n >= 0) hl = Math.max(0, hl) + n; }
      const heals = hl >= 0 && !b.quiet && !b.between ? `  ·  ♥ ×${hl}` : '';
      const txt = R ? (b.boss ? `RAID  ·  ${bossName(b.boss).toUpperCase()}` : b.quiet ? `RAID  ·  ROOM WON  ·  ${R.rooms} WON` : `RAID  ·  ROOM LV ${b.level}  ·  WAVE ${b.wave}/${R.waves}${b.tide > 0.005 ? `  ·  FOES +${Math.round(b.tide * 100)}%` : ''}${heals}`)
        : `${T ? 'MERE TOWER' : `ROOM LV ${b.level}`}  ·  WAVE ${b.wave}${b.tide > 0.005 ? `  ·  FOES +${Math.round(b.tide * 100)}%` : ''}${G ? `  ·  GATE ${held}/${G.waves}` : ''}${sat}${heals}`, dc = T ? '#c8b0ff' : dangerColor(b.level);
      octx.font = `700 ${Math.round(11 * k)}px ui-monospace, Menlo, monospace`; octx.textAlign = 'center';
      // under the HUD row (hudB: the phone's safe area included), centred, but never under the minimap
      const tw = octx.measureText(txt).width + 18 * k, mmL = vw - (MM_CSS + 2 * MM_PAD + MM_RIGHT + safeR + 8) * k;
      const px = Math.max(tw / 2 + 10 * k, Math.min(vw / 2, mmL - tw / 2)), py = (hudB + 16) * k;
      if (!b.bout && !b.ring) {                          // (a bout's clock and shares are its own bar: ui/bowl.js; the Ring's too, ui/ring.js)
      octx.fillStyle = 'rgba(14,10,18,0.82)'; octx.strokeStyle = dc; octx.lineWidth = Math.max(1, k);
      octx.beginPath(); octx.roundRect(px - tw / 2, py - 13 * k, tw, 19 * k, 9 * k); octx.fill(); octx.stroke();
      octx.fillStyle = dc; octx.fillText(txt, px, py + 1 * k);
      }
      // a boss's bar under the pill: its name, its health, and a shield while it's guarded (battle.js BOSSES)
      const boss = (w.enemies || []).find((e) => e.boss && e.hp > 0 && !e.dead);
      if (A && !boss && !b.bout && !b.ring) {                // (or, while he's away, when he's back: the room fights on, v1.117)
        const t2 = `${A.name}  ·  back in ${A.clock}`;
        octx.font = `600 ${Math.round(12 * k)}px Georgia, 'Times New Roman', serif`;
        octx.fillStyle = 'rgba(0,0,0,0.7)'; octx.fillText(t2, px + k, py + 21 * k + k);
        octx.fillStyle = '#e8d8b8'; octx.fillText(t2, px, py + 21 * k);
      }
      if (boss && !b.ring) {
        const bw = Math.min(vw * 0.38, 150 * k, 2 * (mmL - px)), bh = 7 * k, bx0 = px - bw / 2, by0 = py + 24 * k, f = boss.hp / boss.maxHp;   // (clear of the minimap on the right)
        const guarded = halved(boss, w.enemies || []);
        octx.font = `600 ${Math.round(12 * k)}px Georgia, 'Times New Roman', serif`; octx.fillStyle = 'rgba(0,0,0,0.7)'; octx.fillText(BOSSES[boss.boss].name, px + k, by0 - 3 * k + k);
        octx.fillStyle = '#f0c880'; octx.fillText(BOSSES[boss.boss].name + (guarded ? '  ⛨' : ''), px, by0 - 3 * k);
        octx.fillStyle = 'rgba(14,10,18,0.85)'; octx.fillRect(bx0 - k, by0 + 2 * k, bw + 2 * k, bh + 2 * k);
        octx.fillStyle = guarded ? '#8a93a8' : '#c8402c'; octx.fillRect(bx0, by0 + 3 * k, bw * f, bh);
        octx.strokeStyle = 'rgba(240,200,128,0.6)'; octx.lineWidth = Math.max(1, k); octx.strokeRect(bx0 - k, by0 + 2 * k, bw + 2 * k, bh + 2 * k);
      }
    }
    // floating numbers
    const t = clock();
    for (let i = floats.length - 1; i >= 0; i--) {
      const f = floats[i], a = (t - f.t0) / 900; if (a >= 1) { floats.splice(i, 1); continue; }
      const [sx0, sy0] = scr(f.x, f.y, 56 + (f.jy || 0) + f.base + f.rise * a), sx = sx0 + (f.jx || 0) * S, sy = sy0;
      const swell = f.pop ? 1 + 0.28 * Math.max(0, 1 - (t - f.pop) / 150) : 1;   // (a folded number swells as it takes another blow)
      if (FXP) { floatText(f, a, sx, sy, swell, k, scr); continue; }
      octx.font = `800 ${Math.round(f.size * swell * k)}px ui-monospace, Menlo, monospace`; octx.textAlign = 'center';
      octx.globalAlpha = a < 0.7 ? 1 : 1 - (a - 0.7) / 0.3;
      octx.fillStyle = 'rgba(0,0,0,0.75)'; octx.fillText(f.text, sx + k, sy + k);
      octx.fillStyle = f.color; octx.fillText(f.text, sx, sy);
      octx.globalAlpha = 1;
    }
  }
  // (look `fx`) the words over a fight in one hand, the names' and the labels' own (Georgia), a thin dark edge for a drop
  // shadow; a number settles as it's born and goes; a skill's name stands under the feet and is gone in two thirds the time
  function floatText(f, a, sx, sy, swell, k, scr) {
    if (f.foot) { if (a > 0.67) return; [, sy] = scr(f.x, f.y, -13); a = a / 0.67; }
    const born = Math.min(1, a / 0.07), z = Math.round(f.size * (f.foot ? 1 : swell * (1.35 - 0.35 * born)) * k);
    octx.font = `${f.foot ? 600 : 700} ${z}px Georgia, 'Times New Roman', serif`; octx.textAlign = 'center'; octx.lineJoin = 'round';
    octx.globalAlpha = (a < 0.6 ? 1 : 1 - (a - 0.6) / 0.4) * (f.dim ?? (f.kind === 'dealt' && !f.crit ? 0.88 : 1));
    octx.strokeStyle = 'rgba(12,8,14,0.8)'; octx.lineWidth = Math.max(2, 2.6 * k); octx.strokeText(f.text, sx, sy); octx.fillStyle = f.color; octx.fillText(f.text, sx, sy);
    octx.globalAlpha = 1;
  }
  // the sim's own max HP (class, level, attributes, gear, Weakened). A separate class table here
  // had no cleric: the first HP bar drawn in a fight threw, and the frame loop stopped (a freeze).
  const maxHpOf = (m) => statsFor(m).maxHp;
  function drawBanner(now) {
    if (bannerNext && (!banner || now > banner.until)) { banner = { text: bannerNext.text, sub: bannerNext.sub, until: now + bannerNext.for, small: bannerNext.small }; bannerNext = bannerNext.then || null; }   // (then: a banner after it, H2's Redhand turn and Brannoc's line)
    if (!banner || now > banner.until) return;
    const k = vw / window.innerWidth, a = Math.min(1, (banner.until - now) / 600);
    const size = banner.small ? 16 : 20, y = (hudB + (banner.small ? 68 : 100)) * k;   // (under the room pill and a boss's bar)
    // beside the minimap it keeps to the room left of it, centred there and wrapped, as the room pill does (the final
    // critic: "The Seventh's Champion calls his wall" and the Kindler's lines ran across the map)
    const mmL = vw - (MM_CSS + 2 * MM_PAD + MM_RIGHT + safeR + 8) * k, mmB = (mmTop() + MM_CSS + MM_PAD + 4) * k;
    const beside = (sim.world.kind === 'dungeon' || camT < 0.5) && y - size * k < mmB, cx = beside ? mmL / 2 + 4 * k : vw / 2, max = beside ? mmL - 20 * k : vw - 28 * k;
    const wrap = (text) => { const out = []; let cur = ''; for (const w of text.split(' ')) { const t = cur ? cur + ' ' + w : w; if (cur && octx.measureText(t).width > max) { out.push(cur); cur = w; } else cur = t; } out.push(cur); return out; };
    octx.font = `600 ${Math.round(size * k)}px Georgia, 'Times New Roman', serif`; octx.textAlign = 'center';
    const heads = wrap(banner.text), lh = (size + 4) * k;
    heads.forEach((l, i) => { octx.fillStyle = `rgba(8,5,14,${0.75 * a})`; octx.fillText(l, cx + 1.5 * k, y + i * lh + 1.5 * k); octx.fillStyle = `rgba(240,200,130,${a})`; octx.fillText(l, cx, y + i * lh); });
    // (T6: a spoken line longer than the screen is wide, the Kindler's from the rim, wraps onto a second and third line)
    if (banner.sub) { octx.font = `${Math.round(12 * k)}px Georgia, serif`; octx.fillStyle = `rgba(200,190,176,${a})`;
      const y0 = y + (heads.length - 1) * lh;
      wrap(banner.sub).forEach((l, i) => octx.fillText(l, cx, y0 + (22 + 15 * i) * k)); }
  }
  // Tap-to-move destination: a small gold iso ring that pulses in, with a faint dot trail
  // along the remaining path; gone the moment the hero arrives or the stick takes over.
  let goalT0 = 0, lastGoal = null;
  const partyH = () => { const el = document.getElementById('party'); return el ? el.getBoundingClientRect().height : 0; };
  // a spawn point's edge as a dashed ring on the ground (GDD §10.3 v1.68; the owner: "show as a dotted line when
  // encountered"): coming up on a full one, its reach (where it sees you: amber dashes, fading in from 14 tiles out); in its
  // fight, its arena (where it'll chase you to: red; out past it and the fight's off). Each dot on the ground's height.
  function drawCampRings(ox, oy, hx, hy, now) {
    const b = sim.battle, k = vw / window.innerWidth;
    for (const c of campsOf(sim.world.region)) {
      // (the old stones in a window hold the Kingstone, GDD §19: its reach ringed in ember, its fight's arena as a camp's is)
      const G = ringByCamp(c.id), king = !!G && (!!(b && b.ring) || (sim.world.enemies || []).some((e) => e.idle === c.id && e.kind === G.kind));   // (Furnace Nine's mouth the same, v1.126)
      const fighting = b && (b.camp === c || (king && b.ring)), d = Math.hypot(hx - c.x, hy - c.y);
      const r = fighting ? c.arena : c.reach, a = fighting ? 0.7 : campUp(sim.state, c) || king ? Math.max(king ? 0.35 : 0, Math.min(1, (c.reach + 14 - d) / 10)) * 0.75 : 0;
      if (a <= 0.02) continue;
      const n = Math.max(64, Math.round(2 * Math.PI * r / 0.8)), sp = now / 4000;   // (a point every 0.8 tile round it, the dashes creeping slowly)
      octx.beginPath();
      for (let i = 0; i <= n; i++) {
        const t = (i / n) * Math.PI * 2, x = c.x + Math.cos(t) * r, y = c.y + Math.sin(t) * r;
        const P = project(x, y, heightAt(sim.world, Math.floor(x), Math.floor(y))), sx = (ox + P.sx) * S, sy = (oy + P.sy) * S;
        if (i) octx.lineTo(sx, sy); else octx.moveTo(sx, sy);
      }
      octx.save(); octx.setLineDash([9 * k, 7 * k]); octx.lineDashOffset = -(sp % 1) * 16 * k; octx.lineCap = 'round';
      octx.lineWidth = 4.5 * k; octx.strokeStyle = `rgba(12,8,4,${(0.5 * a).toFixed(3)})`; octx.stroke();   // (a dark edge under it, as the goal ring has: it reads on grass and on road)
      octx.lineWidth = 2.4 * k; octx.strokeStyle = fighting ? `rgba(232,96,66,${a.toFixed(3)})` : king ? `rgba(255,140,60,${a.toFixed(3)})` : `rgba(242,198,112,${a.toFixed(3)})`; octx.stroke();
      octx.restore();
    }
  }
  function drawGoal(ox, oy, now) {
    const p = sim.state.player, g = p.goal;
    if (!g || !p.path) { lastGoal = null; return; }
    if (g !== lastGoal) { lastGoal = g; goalT0 = now; }
    const k = vw / window.innerWidth, t = Math.min(1, (now - goalT0) / 220), pulse = 1 + 0.08 * Math.sin(now / 160);
    const at = (x, y) => { const z = heightAt(sim.world, Math.floor(x), Math.floor(y)), P = project(x, y, z); return [(ox + P.sx) * S, (oy + P.sy) * S]; };
    octx.fillStyle = 'rgba(240,200,120,0.35)';
    for (const [x, y] of p.path.slice(0, -1)) { const [sx, sy] = at(x, y); octx.beginPath(); octx.arc(sx, sy, 1.6 * k, 0, Math.PI * 2); octx.fill(); }
    const [sx, sy] = at(g.x, g.y), rx = 11 * S * (1.6 - 0.6 * t) * pulse, ry = rx / 2;
    // off-screen destination: the trail ends in a chevron at the screen edge, pointing at it
    const m = 26 * k, top = 70 * k, bottom = vh - (partyH ? partyH() * k : 0) - 16 * k;
    if (sx < m || sx > vw - m || sy < top || sy > bottom) {
      const cx = vw / 2, cy = (top + bottom) / 2, dx = sx - cx, dy = sy - cy;
      const s2 = Math.min((vw / 2 - m) / Math.max(1e-6, Math.abs(dx)), ((bottom - top) / 2) / Math.max(1e-6, Math.abs(dy)));
      const ex = cx + dx * s2, ey = cy + dy * s2, a = Math.atan2(dy, dx), L = 11 * k;
      octx.save(); octx.translate(ex, ey); octx.rotate(a);
      octx.lineWidth = Math.max(2, 2.6 * k); octx.lineJoin = 'round';
      octx.strokeStyle = 'rgba(20,12,6,0.6)'; octx.beginPath(); octx.moveTo(-L, -L + k); octx.lineTo(k, k); octx.lineTo(-L, L + k); octx.stroke();
      octx.strokeStyle = `rgba(240,196,110,${0.6 + 0.3 * Math.sin(now / 200)})`; octx.beginPath(); octx.moveTo(-L, -L); octx.lineTo(0, 0); octx.lineTo(-L, L); octx.stroke();
      octx.restore();
      return;
    }
    octx.lineWidth = Math.max(1.5, 2 * k);
    octx.strokeStyle = `rgba(20,12,6,${0.55 * t})`; octx.beginPath(); octx.ellipse(sx, sy + k, rx, ry, 0, 0, Math.PI * 2); octx.stroke();
    octx.strokeStyle = `rgba(240,196,110,${0.9 * t})`; octx.beginPath(); octx.ellipse(sx, sy, rx, ry, 0, 0, Math.PI * 2); octx.stroke();
  }
  function drawMinimap(ix, iy) {
    const lvl = sim.world.level, rooms = lvl.rooms, discovered = sim.world.discovered;
    if (!rooms.length) return;
    const k = vw / window.innerWidth, MM = 96 * k, pad = 6 * k;
    const bx = vw - MM - pad - (MM_RIGHT + safeR) * k, by = mmTop() * k;     // top-right, under the HUD
    // panel
    octx.fillStyle = 'rgba(10,8,16,0.60)';
    octx.fillRect(bx - pad, by - pad, MM + 2 * pad, MM + 2 * pad);
    octx.strokeStyle = 'rgba(130,120,160,0.35)'; octx.lineWidth = Math.max(1, k);
    octx.strokeRect(bx - pad, by - pad, MM + 2 * pad, MM + 2 * pad);
    // fit all rooms into the square, centered, preserving aspect
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const r of rooms) { x0 = Math.min(x0, r.cx - r.rw); x1 = Math.max(x1, r.cx + r.rw); y0 = Math.min(y0, r.cy - r.rh); y1 = Math.max(y1, r.cy + r.rh); }
    const span = Math.max(x1 - x0, y1 - y0) || 1, s = MM / span;
    const mx = (tx) => bx + (tx - x0) * s + (MM - (x1 - x0) * s) / 2;
    const my = (ty) => by + (ty - y0) * s + (MM - (y1 - y0) * s) / 2;
    // corridors leading out of any discovered room
    octx.strokeStyle = 'rgba(150,140,180,0.45)'; octx.lineWidth = Math.max(1, 1.5 * k);
    for (const [a, b] of lvl.edges) {
      if (!discovered.has(a) && !discovered.has(b)) continue;
      octx.beginPath(); octx.moveTo(mx(rooms[a].cx), my(rooms[a].cy)); octx.lineTo(mx(rooms[b].cx), my(rooms[b].cy)); octx.stroke();
    }
    // discovered rooms, in the theme's floor tint
    const rc = ELIT[lvl.th.floors[0]][3] || [90, 80, 110];
    octx.fillStyle = `rgba(${rc[0]},${rc[1]},${rc[2]},0.9)`;
    for (const r of rooms) {
      if (!discovered.has(r.id)) continue;
      const w = Math.max(3 * k, r.rw * 2 * s), h = Math.max(3 * k, r.rh * 2 * s);
      octx.fillRect(mx(r.cx) - w / 2, my(r.cy) - h / 2, w, h);
    }
    // each discovered room's level (GDD §3.2: rooms show their threat before you commit)
    const levels = sim.world.roomLevels;
    if (levels) {
      octx.font = `700 ${Math.round(8 * k)}px ui-monospace, Menlo, monospace`; octx.textAlign = 'center'; octx.textBaseline = 'middle';
      for (const r of rooms) {
        const lv = levels.get(r.id); if (!lv || !discovered.has(r.id) || r === lvl.descentRoom) continue;
        octx.fillStyle = 'rgba(0,0,0,0.7)'; octx.fillText(String(lv), mx(r.cx) + k, my(r.cy) + k);
        octx.fillStyle = dangerColor(lv); octx.fillText(String(lv), mx(r.cx), my(r.cy));
      }
      octx.textBaseline = 'alphabetic';
    }
    // descent gate marker, once its room is known (a violet diamond → the way down; H2, a climbing site's way on up the rock:
    // a pale gold arrowhead pointing up, the daylight of the steps' head, not the well's violet)
    const dr = lvl.descentRoom;
    if (dr && discovered.has(dr.id)) {
      const r = Math.max(2.5, 3 * k), cx = mx(dr.cx), cy = my(dr.cy);
      if (sim.world.climb) { octx.fillStyle = '#ffe6b0'; octx.beginPath(); octx.moveTo(cx, cy - r * 1.2); octx.lineTo(cx + r, cy + r * 0.8); octx.lineTo(cx - r, cy + r * 0.8); octx.closePath(); octx.fill(); octx.strokeStyle = 'rgba(0,0,0,0.55)'; octx.lineWidth = Math.max(1, k * 0.7); octx.stroke(); }
      else { octx.fillStyle = '#b48cff'; octx.beginPath(); octx.moveTo(cx, cy - r); octx.lineTo(cx + r, cy); octx.lineTo(cx, cy + r); octx.lineTo(cx - r, cy); octx.closePath(); octx.fill(); }
    }
    // hero marker
    octx.fillStyle = '#f0a500';
    octx.beginPath(); octx.arc(mx(ix), my(iy), Math.max(2, 2.6 * k), 0, Math.PI * 2); octx.fill();
    octx.strokeStyle = 'rgba(0,0,0,0.6)'; octx.lineWidth = Math.max(1, k); octx.stroke();
  }

  return {
    render, resize,
    /** (main.js) the Kingstone's hour, from ui/ring.js: the minimap lights the old stones while it stands */
    set ringClock(f) { ringClock = f; },
    /** (hybrid.js) the same clock, for Luminati's set pieces that stand only in a window (the Grace off the beach) */
    get ringClock() { return ringClock; },
    /** (for checks and tools/capture/feel.mjs) the camera's jolt now (native px) and the foes glowing as they wind up */
    get feel() { return { jx: lastCam ? lastCam.rx : 0, jy: lastCam ? lastCam.ry : 0, shaking: !!shake, glow: windGlow.size }; },
    /** the hit-stop asked for since the last call, ms (main.js holds the world) */
    takeHitStop() { const h = stopMs; stopMs = 0; return h; },
    /** the menu's Hit feel: hit-stop and jolt × k (0 off) @param {number} k */
    setFeel(k) { feelMul = k; },
    /** hold the outdoor light at a look (a part's name or a fraction of the day, daylight.js holdT), or
     * null to follow the sim's clock; a change eases in. The title holds dusk; ?dev&tod= holds any. */
    holdSky(v) {
      const t = holdT(v); if (t === skyHoldT) return;
      mixSky(skyFrom, sky, sky, 0); skyEase0 = lastNow; skyHoldT = t;
    },
    /** true while a scene change is still baking behind black (main.js holds the sim still meanwhile) */
    get transiting() { return !!transit && !terrValid; },
    /** settles once the first actor and environment atlases have loaded (or failed), and every member of the party and the
     * bench has their own look: the loading screen's cue. Read after the save is restored (main.js), so a created hero (a
     * cleric, say) is in before the first frame; before, only the knight was, and the rest showed the pink paper doll. */
    /** after the time away was played through with the bus quiet (ui/away.js): re-bake the floor (cages, chests) */
    refresh() { terrValid = false; banner = null; },
    get ready() {
      for (const m of [...sim.state.party, ...sim.state.bench]) memberAtlas(m, m.actor && m.actor !== 'hero_knight' ? m.actor : m.main ? 'hero_knight' : MEMBER_LOOK[m.cls]);
      return Promise.allSettled([...firstLoads.filter(Boolean), ...partyPending.values()]);
    },
    /** (for captures) a ground point of the sim's on the screen, CSS px, through this frame's camera @param {number} x @param {number} y */
    screenAt(x, y) { const z = heightAt(sim.world, Math.floor(x), Math.floor(y)), P = project(x, y, z), k = S / (vw / window.innerWidth); return [(lastCam.rx + P.sx) * k, (lastCam.ry + P.sy) * k]; },
    enemyAt(sxPx, syPx) {                                  // the enemy under (or nearest to) a tap, for focus
      const w = sim.world; if (!w.enemies || !w.enemies.length) return null;
      const dpr = vw / window.innerWidth, nx = (sxPx * dpr) / S, ny = (syPx * dpr) / S;
      let best = null, bd = 26;
      for (const e of w.enemies) { if (e.hp <= 0) continue; const o = spreadOf(e), z = heightAt(w, Math.floor(e.x), Math.floor(e.y)), P = project(e.x + o.x, e.y + o.y, z);   // (where it's drawn: the melee spread)
        const d = Math.hypot(lastCam.rx + P.sx - nx, lastCam.ry + P.sy - 24 - ny); if (d < bd) { bd = d; best = e; } }
      return best;
    },
    /** the named NPCs' content defs (content/npcs/*.json), by id: until they load, nobody stands there */
    setCast(c) { cast = c || {}; },
    npcAt(sxPx, syPx) {                                    // the named person under a tap: their whole drawn figure, a thumb wide
      // (the owner, 2026-10-04: "Col is pretty hard to click on". The test was a 28 × 40 px oval round the chest, at
      // the sim's stepped position for one walking a routine: now a box round the figure where it's drawn, at least
      // 44 CSS px wide, from the feet to over the head; the nearest body centre wins where two overlap.)
      const w = sim.world; if (!w.npcs || !w.npcs.length) return null;
      const dpr = vw / window.innerWidth, k = S / dpr, nx = (sxPx * dpr) / S, ny = (syPx * dpr) / S;
      const hw = Math.max(13, 22 / k), up = Math.max(54, 60 / k), dn = Math.max(6, 8 / k);   // native px: half-width, above and below the foot
      let best = null, bd = Infinity;
      for (const n of w.npcs) {
        if (!cast[n.id]) continue;
        const u = npcPres.get(n.id), fresh = u && u.drawn !== undefined && lastDrawn - u.drawn < 500;
        const qx = fresh ? u.qx : n.x, qy = fresh ? u.qy : n.y, z = fresh ? u.qz : heightAt(w, Math.floor(n.x), Math.floor(n.y)), P = project(qx, qy, z);
        const dx = nx - (lastCam.rx + P.sx), dy = ny - (lastCam.ry + P.sy);
        if (Math.abs(dx) > hw || dy < -up || dy > dn) continue;
        const d = Math.hypot(dx, dy + up * 0.45); if (d < bd) { bd = d; best = n; }
      }
      return best;
    },
    /** the minimap's frame as drawn this frame (CSS px), or null when there's none (the town's home screen; a test) */
    get minimapRect() {
      const w = sim.world; if (!w || (w.kind !== 'dungeon' && camT >= 0.5) || (w.kind === 'dungeon' && !w.level.rooms.length)) return null;
      const r = window.innerWidth - (MM_RIGHT + safeR), t = mmTop() - MM_PAD;
      return { l: r - MM_CSS - 2 * MM_PAD, t, r, b: t + MM_CSS + 2 * MM_PAD };
    },
    /** the square's service plaques as last drawn (CSS px): the town's menu, the same in every town (a test) */
    get plaques() { const k = vw / window.innerWidth; return plaqueRects.map((r) => ({ kind: r.kind, ax: r.ax / k, l: r.x0 / k, t: r.y0 / k, r: r.x1 / k, b: r.y1 / k })); },
    /** the door label (a plaque with a ›) under a tap, a thumb's reach round it (44 CSS px tall at least), or null */
    doorAt(sxPx, syPx) {
      const k = vw / window.innerWidth, x = sxPx * k, y = syPx * k;
      for (const r of doorRects) { const pad = Math.max(0, (44 * k - (r.y1 - r.y0)) / 2); if (x >= r.x0 - 6 * k && x <= r.x1 + 6 * k && y >= r.y0 - pad && y <= r.y1 + pad) return r.L; }
      return null;
    },
    /** (C5) the stand-in under a tap in Solmere: its drawn figure (a thumb wide, feet to over the head: 44 × 68 CSS px at
     *  least) or its nameplate; the nearest wins. Its id and name, or null */
    standinAt(sxPx, syPx) {
      if (!sim.world.city || !oList.length) return null;
      const dpr = vw / window.innerWidth, k = S / dpr, nx = (sxPx * dpr) / S, ny = (syPx * dpr) / S, cx = sxPx * dpr, cy = syPx * dpr;
      const hw = Math.max(13, 22 / k), up = Math.max(54, 60 / k), dn = Math.max(6, 8 / k);
      let best = null, bd = Infinity;
      for (const u of oList) {
        if (u.drawn !== lastDrawn) continue;
        if (u.plateAt === lastDrawn && cx >= u.px0 - 4 * dpr && cx <= u.px1 + 4 * dpr && cy >= u.py0 - 4 * dpr && cy <= u.py1 + 4 * dpr) return { id: u.id, name: u.s.name };
        const P = project(u.x, u.y, u.z), dx = nx - (lastCam.rx + P.sx), dy = ny - (lastCam.ry + P.sy);
        if (Math.abs(dx) > hw || dy < -up || dy > dn) continue;
        const d = Math.hypot(dx, dy + up * 0.45); if (d < bd) { bd = d; best = u; }
      }
      return best ? { id: best.id, name: best.s.name } : null;
    },
    /** (C5, the C3 leftover) the Solmere place (not a service) whose building is drawn under a tap: its id, or null */
    placeAt(sxPx, syPx) { return sim.world.city && ext && ext.placeAt ? ext.placeAt(sxPx, syPx) : null; },
    /** (C5) your Wave (the inspect sheet): your hero's gesture and its chip; the one waved at waves back @param {string} [id] */
    wave(id) { const now = clockNow; heroWave = now; heroEmoteUntil = now + EMOTE_MS; waveBack = id ? { id, at: now + 700 } : null; },
    /** (C5) a stand-in's line over its head (the Here channel's, four seconds; a new one takes its place) @param {string} id @param {string} text */
    say(id, text) { bubble = { id, text, until: clockNow + 4000, lines: null, px: 0 }; },
    /** (C5) the stand-ins' words (content/standins.json `sheet`: the emotes' chips) @param {any} w */
    setOtherWords(w) { otherWords = w || null; },
    /** (C5, for checks and figperf) the crowd this frame: in the city, drawn, as models (with shadows), as sprites, plates */
    get others() { const k = vw / window.innerWidth; return { ...oStats, said: bubble ? bubble.id : '', waved: heroEmoteUntil > clockNow, own: OWN_CHIP.top !== undefined ? [OWN_CHIP.x / k, OWN_CHIP.top / k] : null }; },
    serviceAt(sxPx, syPx) {
      const w = sim.world; if (!w.services || !w.services.length) return null;
      if (ext && ext.serviceAt) return ext.serviceAt(sxPx, syPx);   // (another painter's buildings: the one drawn under the tap)
      if (!envMeta) return null;
      const dpr = vw / window.innerWidth, nx = (sxPx * dpr) / S, ny = (syPx * dpr) / S, z = heightAt(w, 0, 0);
      let best = null;
      for (const sv of w.services) {
        const m = envMeta.sprites[sv.id]; if (!m) continue;
        const P = project(sv.x, sv.y, z), x0 = lastCam.rx + P.sx - m.ax, y0 = lastCam.ry + P.sy - m.ay;
        if (nx >= x0 && nx < x0 + m.w && ny >= y0 && ny < y0 + m.h * 0.85 && (!best || sv.x + sv.y > best.x + best.y)) best = sv;
      }
      return best;
    },
    /** the chest, shrine or stairs drawn under a tap (its whole sprite, not its floor tile), or null */
    /** dev: the Stage's lineup (src/dev/stage.js), or null @param {typeof stageFn} fn */
    setStage(fn) { stageFn = fn || null; },
    /** the sound's listener: called each frame with the figures drawn (audio/listen.js) @param {any} fn */
    onFrame(fn) { heard = fn; },
    propAt(sxPx, syPx) { const dpr = vw / window.innerWidth; return propUnder((sxPx * dpr) / S - lastCam.rx, (syPx * dpr) / S - lastCam.ry); },
    /** another painter for the world (src/render3d/hybrid.js), or null for Emberlit's own; the world is drawn by it from
     * the next frame, behind black until its level is built */
    setExternal(e) { ext = e || null; terrValid = false; transit = { job: null, fadeFrom: 0 }; },
    /** dev: how many native px of the window's emissive plane are lit (with another painter: the fights' light it lays over its world) */
    get emiLit() { let n = 0; if (sEMI) for (let i = 0; i < sEMI.length; i += 4) if (sEMI[i] | sEMI[i + 1] | sEMI[i + 2]) n++; return n; },
    /** dev: the floating numbers on screen now (they live 900 ms of the render clock: browser test §15c2) */
    get floatCount() { return floats.length; },
    /** the live hit and heal numbers over one unit (a capture's count: tools, docs/art-critic-pass-final.md) */
    floatsOn(u) { let n = 0; for (const f of floats) if (f.key === u) n++; return n; },
    /** dev: the native view size (px) */
    get view() { return { w: nvw, h: nvh, S }; },
    /** the player's zoom, a factor on the default scale (clamped to ZOOM_MIN..ZOOM_MAX) @param {number} z @returns {number} */
    setZoom(z) { const k = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, +z || 1)); if (k !== zoom) { zoom = k; scaleTo(); } return zoom; },
    get zoom() { return zoom; },
    screenToTile(sxPx, syPx, alpha) {
      const { rx: ox, ry: oy } = lastCam;
      const dpr = vw / window.innerWidth;
      return resolveTap((sxPx * dpr) / S - ox, (syPx * dpr) / S - oy, {
        heightAt: (tx, ty) => heightAt(sim.world, tx, ty),
        // snap to harvestables AND interactable props (chest / shrine / stairs)
        hasResource: (tx, ty) => !!resourceAt(sim.world, tx, ty) || INTERACT.has(propAt(sim.world, tx, ty)),
        heights: [7, 6, 5, 4, 3, 2, 1, 0],
      });
    },
  };

}
