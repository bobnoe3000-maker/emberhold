// items.js — gear (GDD §8): six slots, class items, rarities, seeded rolls. Pure data and
// formulas; loot.js owns the bag, the drops and the equip commands.
//
// An item is plain JSON, rolled once and stored whole:
//   { uid, base, r, ilv, name, st: { atk: 4, … }, aff: [['crit', 2]], mod?, flav?, up?, rf? }
// up = the smith's upgrade, +1 to +9 (smith.js; +9 since v1.114, upK past +5): each step is UP_STEP more on the base stats (st) and UP_TRAIT
// more on the affixes (v1.76); rf = how many times the smith has reforged it (the next costs double).
// st = the base's stats at that item level and rarity, a pure function of (base, ilv, r): a load
// re-derives it (refreshItem), so a formula change reaches old loot the same as new. What was
// rolled (aff, mod, name, flav) is kept as it fell. aff = rolled affixes (Fine 1, Rare 2);
// mod = a Rare's ability modifier ({ ab, k: 'cost' | 'power', v }).
//
// Gear carries a real share of a hero's power (GDD §7.1, 2026-09-30): an item's stats grow
// GEAR_GROWTH × its base's per-level rate, and the classes grow that much less per level
// themselves (kitGrowth), so a hero in gear at their level has the stats they had before, and
// one in gear five levels old is visibly behind.
// Stat keys: hp, mp, atk, def, crit, dodge (%), hpr, mpr (per second).
// A base belongs to one class (cls), or 'any'; `also` lists other classes that can wear it
// (the cleric can also wear the fighter's shields, plate and sword).

export const SLOTS = ['weapon', 'off', 'helm', 'armor', 'boots', 'trinket'];
export const SLOT_LABEL = { weapon: 'Weapon', off: 'Off-hand', helm: 'Helm', armor: 'Armor', boots: 'Boots', trinket: 'Trinket', use: 'To use' };
export const STAT_LABEL = { hp: 'HP', mp: 'MP', atk: 'ATK', def: 'DEF', crit: 'CRIT', dodge: 'DODGE', hpr: 'HP regen', mpr: 'MP regen' };
/** an item's name as every window shows it: with the smith's +N once it's been upgraded (the owner, 2026-11-19: "add to
 * the name") @param {{ name: string, up?: number }} it */
export const itemTitle = (it) => `${it.name}${it.up > 0 ? ` +${it.up}` : ''}`;
/** an item's lines as the character window lists them, each at what it gives now, upgrade included (itemStats), and the
 * smith's share of it: the base stats, then the affixes, each worked out alone so a shared stat (a helm's HP and its HP
 * affix) shows on its own line @param {any} it @returns {{ k: string, v: number, gain: number, aff: boolean }[]} */
export function itemLines(it) {
  const base = itemStats({ ...it, aff: [] });
  return [...Object.entries(it.st).map(([k, v]) => ({ k, v: base[k], gain: Math.round((base[k] - v) * 10) / 10, aff: false })),
    ...(it.aff || []).map(([k, v]) => { const now = itemStats({ ...it, st: {}, aff: [[k, v]] })[k]; return { k, v: now, gain: Math.round((now - v) * 10) / 10, aff: true }; })];
}
export const RARITIES = ['common', 'fine', 'rare', 'heirloom'];
const RMULT = { common: 1, fine: 1.15, rare: 1.3, heirloom: 1.45 };
export const SALVAGE = { common: 1, fine: 2, rare: 5, heirloom: 12 };        // cinders (✦; counters.embers in the save)
// what salvaging costs, gold a piece (GDD §8 v1.107; the owner, 2026-11-15: "Salvaging for embers should cost 50 gold for
// common and up to 500 for heirloom"): the bag's Salvage, the smith's every-plain-Common, and a drop that finds the bag
// full (salvaged at once if the purse covers it, else left where it fell: a full bag is no way round the fee)
export const SALVAGE_GOLD = { common: 50, fine: 100, rare: 250, heirloom: 500 };
// the smith's +1…+5 (GDD §8; v1.76, the owner, asked: "20% and traits too"): +20 % base stats and +10 % traits a step. At 8 %
// on the base alone a +5 kit held one wave more than none (the right party at 6 in a room one up, 11 → 12); measured at 20 %
// base alone, 15 waves, and two up 3 → 6, a room three up still winning (5 waves).
// (v1.114, the owner: "Lets also go to +9 gear as a top out, increasing current buffs by 150% of the buffs provided at +5"):
// past +5 each step adds an eighth of +5's gain, so +9 is worth UP_TOP × +5's: +150 % base stats, +75 % traits (upK)
export const UP_MAX = 9, UP_STEP = 0.2, UP_TRAIT = 0.1, UP_TOP = 1.5;
/** an upgrade's worth in +1 steps: n to +5, then (UP_TOP − 1) × 5 / 4 a step more @param {number} up */
export const upK = (up) => (up <= 5 ? up : 5 + ((UP_TOP - 1) * 5 * (up - 5)) / 4);
// what each step costs at the smith (smith.js): gold × item level and cinders (v1.75, the owner: "Drop the wood and stone reqs
// for upgrades": from +3 it took 8, 12, 16 of each too)
// (v1.77, the owner: "increase embers required": ×2.5 with the step's 2.5× gain, from 1, 2, 4, 6, 10 = 23 an item to 57; the right
// party at 6 earns ~60 an hour, 48 from elites and ~12 salvaging its drops, so +5 on a piece is about an hour's cinders)
// (v1.174, the owner, 2026-12-02: "Smith upgrades increase the ember use scale. Gold seems right but not embers, should be
// at least 2x at +5 and 3x at 9": each step's cinders ×1 at +1 rising to ×2.6 at +5 and ×3.5 at +9, so the whole climb is
// 2.3× v1.114's to +5 (57 → 130) and 3.0× to +9 (277 → 835). Cinders drop flat at every level, ~85–90 an hour through a
// dungeon (pace.mjs ✦/h), so +5 on a piece is about 1.5 hours' and +9 about 9.5 hours')
export const UP_GOLD = [30, 60, 120, 240, 480, 720, 960, 1280, 1600], UP_CINDERS = [2, 8, 20, 35, 65, 95, 135, 195, 280];
/** each step's cinders before v1.174 (v1.114's): what a piece upgraded then cost, for its salvage */
export const UP_CINDERS_V114 = [2, 5, 10, 15, 25, 35, 45, 60, 80];
/** the cinders an item's upgrades took: what was spent on it (`cin`, kept by the smith since v1.174, failures too), or for
 *  a piece upgraded before, its steps at the prices then (so salvaging an old piece never pays back more than it cost)
 *  @param {any} it */
export const cindersIn = (it) => it.cin ?? UP_CINDERS_V114.slice(0, Math.max(0, Math.min(UP_MAX, it.up || 0))).reduce((x, y) => x + y, 0);
/** what salvaging it gives: its rarity's cinders and half of what its upgrades took @param {any} it */
export const salvageOf = (it) => SALVAGE[it.r] + Math.floor(cindersIn(it) / 2);

// stat value at item level: a + b × ilv + (GEAR_GROWTH − 1) × b × (ilv − 1), × rarity (item level 1
// is as it was: a fresh character in their kit has exactly the GDD numbers)
export const GEAR_GROWTH = 2;
// kind: the line in the item card ("Weapon · two-handed", "Armor · plate")
export const BASES = {
  // ── fighter
  sword:       { name: 'Sword', slot: 'weapon', cls: 'fighter', also: ['cleric'], hands: 1, icon: 'sword_1h', kind: 'sword', st: { atk: [1, 0.35], crit: [1, 0.03] }, metal: true },
  axe:         { name: 'Axe', slot: 'weapon', cls: 'fighter', hands: 1, icon: 'axe_1h', kind: 'axe', st: { atk: [1.2, 0.4] }, metal: true },
  greatsword:  { name: 'Greatsword', slot: 'weapon', cls: 'fighter', hands: 2, icon: 'sword_2h', kind: 'greatsword', st: { atk: [1.8, 0.6], crit: [1, 0.05] }, metal: true },
  greataxe:    { name: 'Great-axe', slot: 'weapon', cls: 'fighter', hands: 2, icon: 'axe_2h', kind: 'great-axe', st: { atk: [2, 0.65] }, metal: true },
  falx:        { name: 'Ashbound Falx', slot: 'weapon', cls: 'fighter', hands: 1, icon: 'skel_blade', kind: 'sword', st: { atk: [1, 0.35], crit: [2, 0.06] } },
  cleaver:     { name: 'Ashbound Cleaver', slot: 'weapon', cls: 'fighter', hands: 2, icon: 'skel_axe', kind: 'great-axe', st: { atk: [2.1, 0.7] } },
  roundshield: { name: 'Round Shield', slot: 'off', cls: 'fighter', also: ['cleric'], icon: 'shield_round', kind: 'shield', st: { def: [1, 0.3] } },
  kite:        { name: 'Kite Shield', slot: 'off', cls: 'fighter', also: ['cleric'], icon: 'shield_badge', kind: 'shield', st: { def: [1.2, 0.32] }, metal: true },
  tower:       { name: 'Tower Shield', slot: 'off', cls: 'fighter', also: ['cleric'], icon: 'shield_rect', kind: 'shield', st: { def: [1.5, 0.4], dodge: [-1, 0] }, metal: true },
  spiked:      { name: 'Spiked Shield', slot: 'off', cls: 'fighter', icon: 'shield_spike', kind: 'shield', st: { def: [0.8, 0.25], atk: [0.5, 0.12] }, metal: true },
  targe:       { name: 'Targe', slot: 'off', cls: 'fighter', icon: 'shield_barb', kind: 'shield', st: { def: [0.9, 0.28], dodge: [1, 0.03] } },
  bonebuckler: { name: 'Ashbound Buckler', slot: 'off', cls: 'fighter', icon: 'skel_shield', kind: 'shield', st: { def: [1, 0.3], hp: [3, 0.8] } },
  greathelm:   { name: 'Great Helm', slot: 'helm', cls: 'fighter', also: ['cleric'], icon: 'helm_plate', kind: 'plate', st: { def: [0.5, 0.15], hp: [3, 1.2] }, metal: true },
  furhood:     { name: 'Bear Hood', slot: 'helm', cls: 'fighter', icon: 'hat_barb', kind: 'fur', st: { def: [0.4, 0.12], hp: [4, 1.5] } },
  plate:       { name: 'Plate Harness', slot: 'armor', cls: 'fighter', also: ['cleric'], icon: 'armor_plate', kind: 'plate', st: { def: [1, 0.35], hp: [5, 2] }, metal: true },
  furmail:     { name: 'Fur Mail', slot: 'armor', cls: 'fighter', icon: 'armor_fur', kind: 'fur', st: { def: [0.8, 0.3], hp: [6, 2.4] } },
  sabatons:    { name: 'Sabatons', slot: 'boots', cls: 'fighter', also: ['cleric'], icon: 'boots_plate', kind: 'plate', st: { def: [0.5, 0.15] }, metal: true },
  furboots:    { name: 'Fur Boots', slot: 'boots', cls: 'fighter', icon: 'boots_fur', kind: 'fur', st: { def: [0.4, 0.1], hp: [2, 0.8] } },
  // ── rogue
  dagger:      { name: 'Dagger', slot: 'weapon', cls: 'rogue', hands: 1, icon: 'knife', kind: 'dagger', st: { atk: [0.9, 0.32], crit: [1, 0.05] }, metal: true },
  // the rogue's bows and crossbows shoot (battle.js SHOT: their range and pace by `shot`)
  handbow:     { name: 'Hand Crossbow', slot: 'weapon', cls: 'rogue', hands: 1, icon: 'crossbow_1h', kind: 'crossbow', shot: 'crossbow', st: { atk: [1.1, 0.36] } },
  heavybow:    { name: 'Heavy Crossbow', slot: 'weapon', cls: 'rogue', hands: 2, icon: 'crossbow_2h', kind: 'heavy crossbow', shot: 'heavy', st: { atk: [1.8, 0.62], crit: [1, 0.04] } },
  bonebow:     { name: 'Ashbound Arbalest', slot: 'weapon', cls: 'rogue', hands: 2, icon: 'skel_crossbow', kind: 'heavy crossbow', shot: 'heavy', st: { atk: [1.7, 0.6], crit: [2, 0.06] } },
  huntbow:     { name: 'Hunting Bow', slot: 'weapon', cls: 'rogue', hands: 2, icon: 'bow_hunting', kind: 'bow', shot: 'bow', st: { atk: [1.4, 0.5], crit: [1, 0.04] } },
  longbow:     { name: 'Yew Longbow', slot: 'weapon', cls: 'rogue', hands: 2, icon: 'bow_long', kind: 'longbow', shot: 'longbow', st: { atk: [1.8, 0.6], crit: [1, 0.05] } },
  offdagger:   { name: 'Parrying Dagger', slot: 'off', cls: 'rogue', icon: 'knife_off', kind: 'off-hand dagger', st: { atk: [0.5, 0.15], dodge: [1, 0.04] }, metal: true },
  hood:        { name: 'Hood', slot: 'helm', cls: 'rogue', icon: 'hood_rogue', kind: 'leather', st: { def: [0.3, 0.1], dodge: [1, 0.04] } },
  leathers:    { name: 'Leathers', slot: 'armor', cls: 'rogue', icon: 'armor_leather', kind: 'leather', st: { def: [0.6, 0.22], dodge: [1, 0.05] } },
  softboots:   { name: 'Soft Boots', slot: 'boots', cls: 'rogue', icon: 'boots_leather', kind: 'leather', st: { def: [0.3, 0.08], dodge: [1, 0.05] } },
  // ── mage
  wand:        { name: 'Wand', slot: 'weapon', cls: 'mage', hands: 1, icon: 'wand', kind: 'wand', st: { atk: [1, 0.36], mp: [3, 1] } },
  staff:       { name: 'Staff', slot: 'weapon', cls: 'mage', hands: 2, icon: 'staff', kind: 'staff', st: { atk: [1.7, 0.6], mp: [5, 1.6] } },
  bonestaff:   { name: 'Ashbound Staff', slot: 'weapon', cls: 'mage', hands: 2, icon: 'skel_staff', kind: 'staff', st: { atk: [1.8, 0.62], mpr: [0.1, 0.02] } },
  tome:        { name: 'Tome', slot: 'off', cls: 'mage', icon: 'tome', kind: 'tome', st: { mp: [4, 1.4], atk: [0.3, 0.1] } },
  witchhat:    { name: 'Witch Hat', slot: 'helm', cls: 'mage', icon: 'hat_mage', kind: 'robes', st: { def: [0.3, 0.08], mp: [3, 1.1] } },
  robes:       { name: 'Robes', slot: 'armor', cls: 'mage', icon: 'armor_robe', kind: 'robes', st: { def: [0.5, 0.18], mp: [4, 1.6] } },
  slippers:    { name: 'Slippers', slot: 'boots', cls: 'mage', icon: 'boots_mage', kind: 'robes', st: { def: [0.2, 0.06], mpr: [0.1, 0.02] } },
  // ── cleric (plus the fighter's sword, shields, great helm, plate and sabatons). The kit the
  // model wears (mace, psalter, vestments, pilgrim boots) carries the same stats the old
  // sword-and-plate kit did, so the class's numbers didn't move when its look changed.
  mace:        { name: 'Mace', slot: 'weapon', cls: 'cleric', hands: 1, icon: 'mace', kind: 'mace', st: { atk: [0.9, 0.32], mp: [2, 0.8] }, metal: true },
  psalter:     { name: 'Chained Psalter', slot: 'off', cls: 'cleric', icon: 'psalter', kind: 'prayer book', st: { def: [1.2, 0.32] } },
  vestments:   { name: 'Vestments', slot: 'armor', cls: 'cleric', icon: 'armor_vestments', kind: 'robes', st: { def: [1, 0.35], hp: [5, 2] } },
  coif:        { name: 'Chapel Coif', slot: 'helm', cls: 'cleric', icon: 'coif', kind: 'cloth', st: { def: [0.5, 0.15], hp: [3, 1.2] } },   // (GDD v1.65: the Great Helm's numbers, the Sisters' own look)
  pilgrimboots: { name: 'Pilgrim Boots', slot: 'boots', cls: 'cleric', icon: 'boots_mage', kind: 'leather', st: { def: [0.5, 0.15] } },
  chapelsword: { name: 'Chapel Sword', slot: 'weapon', cls: 'cleric', hands: 1, icon: 'sword_chapel', kind: 'sword', st: { atk: [0.9, 0.32], mp: [2, 0.8] }, metal: true },
  hours:       { name: 'Book of Hours', slot: 'off', cls: 'cleric', icon: 'book_hours', kind: 'prayer book', st: { mp: [4, 1.4], def: [0.3, 0.1] } },
  // ── shaman (v1.19, the hedge-callers): a staff hung with bones, or a rod and a fetish; undyed wool and hide
  spiritstaff: { name: 'Spirit Staff', slot: 'weapon', cls: 'shaman', hands: 2, icon: 'staff_spirit', kind: 'staff', st: { atk: [1.6, 0.58], mp: [4, 1.4] } },
  antlerrod:   { name: 'Antler Rod', slot: 'weapon', cls: 'shaman', hands: 1, icon: 'rod_antler', kind: 'rod', st: { atk: [1, 0.36], mp: [3, 1] } },
  fetish:      { name: 'Bone Fetish', slot: 'off', cls: 'shaman', icon: 'fetish', kind: 'fetish', st: { mp: [3, 1.2], def: [0.4, 0.12] } },
  hidecowl:    { name: 'Hide Cowl', slot: 'helm', cls: 'shaman', icon: 'cowl_hide', kind: 'hide', st: { def: [0.3, 0.1], mp: [2, 0.8] } },
  hiderobes:   { name: 'Hide Robes', slot: 'armor', cls: 'shaman', icon: 'armor_leather', kind: 'hide', st: { def: [0.6, 0.2], hp: [3, 1.2], mp: [2, 0.8] } },
  wrapboots:   { name: 'Wrapped Boots', slot: 'boots', cls: 'shaman', icon: 'boots_leather', kind: 'hide', st: { def: [0.3, 0.08], mpr: [0.1, 0.02] } },
  // ── trinkets (any class)
  ring:        { name: 'Ring', slot: 'trinket', cls: 'any', icon: 'ring', kind: 'ring', st: { atk: [0.5, 0.15] } },
  amulet:      { name: 'Amulet', slot: 'trinket', cls: 'any', icon: 'amulet', kind: 'amulet', st: { hp: [3, 1.5] } },
  charm:       { name: 'Charm', slot: 'trinket', cls: 'any', icon: 'charm', kind: 'charm', st: { crit: [1, 0.08] } },
  // ── things you use, not wear (GDD §8.3, 2026-10-03): no gear slot, so never worn, rolled, upgraded or reforged;
  //    `use` names what reading one does (core.js useItem). The Homeward Scroll: once, back to the nearest town's square.
  homeward:    { name: 'Homeward Scroll', slot: 'use', cls: 'none', icon: 'scroll', kind: 'scroll', st: {}, use: 'homeward' },
};
/** a thing you use (a scroll), not gear @param {any} it */
export const isUsable = (it) => !!(it && BASES[it.base] && BASES[it.base].use);
export const SCROLL_PRICE = 300;                          // Wendel's, always in stock (smith.js buyScroll)
// how often a Homeward Scroll turns up besides the gear (loot.js), by source: rare loot, on its own stream. (The owner,
// 2026-11-16: "Reduce the drop rate of home scrolls to 20% of current": chest 0.03, elite 0.04, boss 0.15, a boss
// again 0.05, each a fifth now; Wendel's still sells them, SCROLL_PRICE)
export const SCROLL_DROP = { chest: 0.006, elite: 0.008, boss: 0.03, bossAgain: 0.01 };
// what each class starts in (Common, item level = the member's level) — the kit the model wears
export const STARTER = {
  fighter: { weapon: 'sword', off: 'roundshield', helm: 'greathelm', armor: 'plate', boots: 'sabatons' },
  rogue: { weapon: 'dagger', off: 'offdagger', helm: 'hood', armor: 'leathers', boots: 'softboots' },
  mage: { weapon: 'staff', helm: 'witchhat', armor: 'robes', boots: 'slippers' },
  cleric: { weapon: 'mace', off: 'psalter', armor: 'vestments', boots: 'pilgrimboots' },   // bareheaded, off-white vestments (a Grey Sister's cleric)
  shaman: { weapon: 'spiritstaff', armor: 'hiderobes', boots: 'wrapboots' },                    // bareheaded, undyed wool and hide (a hedge-caller)
};
// Every class: a drop that isn't for the party (rollItem's other 20 %) rolls between them, the shaman's gear the
// same as anyone's (the owner, 2026-10-03).
export const CLASS_IDS = ['fighter', 'rogue', 'mage', 'cleric', 'shaman'];
/** the classes that can wear a base ([] = any) @param {any} B */
export const classesOf = (B) => (B.cls === 'any' || B.cls === 'none' ? [] : [B.cls, ...(B.also || [])]);   // ('none': a scroll, anyone reads it)
export const AFFIX = { atk: [0.5, 0.2], def: [0.5, 0.22], hp: [3, 1.6], mp: [3, 1.2], crit: [1, 0.08], dodge: [1, 0.06], hpr: [0.1, 0.02], mpr: [0.1, 0.02] };
// Rare ability modifiers: each class's ability costs less or hits harder (battle.js applies them)
export const ABILITY_OF = { fighter: 'Cleave', rogue: 'Backstab', mage: 'Firebolt', cleric: 'Mend', shaman: 'Spirit Drain' };
const FINE_WORDS = ['Tempered', 'Ashwarden', 'Emberforged', 'Grim', 'Barrow-hewn', 'Oakheart', 'Tallowmere', 'Cinderbrand', 'Hollow', 'Gravewatch', 'Black-iron', 'Moss-bound', 'Wickham', 'Pilgrim\'s', 'Lantern-lit'];
const RARE_WORDS = ['the Last Hearth', 'Embers', 'the Barrows', 'Ash', 'the Long Dark', 'Saint Ilse', 'the Drowned Bell', 'Cinders', 'the Hollow King', 'Thornwick', 'Kindling', 'the Pale Road'];
const FLAVOUR = [
  'Forged in Thornwick the winter the wells went black.', 'Heavier than it looks. It was meant to be.', 'Someone scratched a tally of eleven into it.',
  'Still smells of pitch and old smoke.', 'Taken from a barrow. The barrow did not object.', 'The stitching is careful. The bloodstains are not.',
  '"Kept lit through the Long Dark." The metal is still warm.', 'Blessed once. Nobody remembers by whom.', 'It hums when the Ashbound are near.',
  'Bought for a song; the singer never came back for it.', 'The last owner fell holding it. It did not fall.', 'A pilgrim\'s mark is pressed into the leather.',
];

const round = (k, v) => (k === 'hpr' || k === 'mpr' ? Math.max(0.1, Math.round(v * 10) / 10) : v < 0 ? Math.round(v) : Math.max(1, Math.round(v)));
const pick = (rng, a) => a[Math.floor(rng() * a.length)];

// (Low-level common metal was "Worn …", which read as "the one you're wearing" in the bag.)
/** @param {string} base @param {number} ilv @param {string} [r] @param {{ uid?: string, aff?: any[], mod?: any, name?: string, flav?: string }} [o] */
export function makeItem(base, ilv, r = 'common', { uid, aff = [], mod = null, name, flav } = {}) {
  const B = BASES[base], st = {};
  for (const [k, [a, b]] of Object.entries(B.st)) st[k] = round(k, (a + b * ilv + (GEAR_GROWTH - 1) * b * Math.max(0, ilv - 1)) * (a < 0 ? 1 : RMULT[r]));
  const it = { uid, base, r, ilv, name: name || (r === 'common' && B.metal && ilv <= 2 ? 'Battered ' + B.name : B.name), st, aff };
  if (mod) it.mod = mod;
  if (flav) it.flav = flav;
  return it;
}

// roll a drop: classes = the party's classes (80 % of drops are for one of them)
export function rollItem(rng, { ilv, rarity, classes, uid, own = false }) {
  const slot = pick(rng, SLOTS);
  const cls = slot === 'trinket' ? 'any' : own && classes.length ? pick(rng, classes) : rng() < 0.8 && classes.length ? pick(rng, classes) : pick(rng, CLASS_IDS);   // (own: always the classes given, a raid's)
  const pool = Object.keys(BASES).filter((k) => BASES[k].slot === slot && (BASES[k].cls === cls || (BASES[k].also || []).includes(cls)));
  const base = pick(rng, pool.length ? pool : Object.keys(BASES).filter((k) => BASES[k].slot === slot));
  const n = rarity === 'rare' ? 2 : rarity === 'fine' ? 1 : 0, aff = [], keys = Object.keys(AFFIX);
  for (let i = 0; i < n; i++) {
    let k = pick(rng, keys); if (aff.some((a) => a[0] === k)) k = pick(rng, keys.filter((q) => !aff.some((a) => a[0] === q)));
    const [a, b] = AFFIX[k]; aff.push([k, round(k, (a + b * ilv) * (0.8 + rng() * 0.4))]);
  }
  let mod = null;
  if (rarity === 'rare') {
    const c = cls === 'any' ? pick(rng, CLASS_IDS) : cls;
    mod = rng() < 0.5 ? { ab: ABILITY_OF[c], k: 'cost', v: 3 } : { ab: ABILITY_OF[c], k: 'power', v: 0.15 };
  }
  const B = BASES[base];
  const name = rarity === 'rare' ? `${B.name} of ${pick(rng, RARE_WORDS)}` : rarity === 'fine' ? `${pick(rng, FINE_WORDS)} ${B.name.replace(/^Ashbound /, '')}` : undefined;
  const flav = rarity !== 'common' ? pick(rng, FLAVOUR) : undefined;
  return makeItem(base, ilv, rarity, { uid, aff, mod, name, flav });
}

// Heirlooms (world doc §9–10): named, with a line of history, found once — a boss's first fall, a
// companion's chain, a hidden vault. Fixed affixes (a Rare's two and one more), rolled at their item
// level like any affix (no dice: an heirloom is the same for everyone).
/** @type {Record<string, { base: string, name: string, flav: string, aff: string[] }>} */
export const HEIRLOOMS = {
  garrows_due: { base: 'ring', name: "Garrow's Due", flav: 'He collected. Everyone paid.', aff: ['crit', 'atk', 'hp'] },
  the_relief: { base: 'amulet', name: 'The Relief', flav: 'Somebody finally came.', aff: ['def', 'hpr', 'hp'] },
  broken_chain: { base: 'charm', name: 'The Broken Chain', flav: 'He kept one link.', aff: ['def', 'hp', 'atk'] },
  last_order: { base: 'amulet', name: 'The Last Order', flav: "It says: hold. It doesn't say for how long.", aff: ['atk', 'def', 'mpr'] },
  skarns_drum: { base: 'charm', name: "Skarn's Drum", flav: 'It still keeps time. Nobody comes out any more.', aff: ['atk', 'hp', 'crit'] },
  // the Fens' bosses (world doc v1.27 §3.2, §10.2)
  short_weight: { base: 'ring', name: 'Short Weight', flav: 'He was never once out by a grain. Not in your favour.', aff: ['crit', 'atk', 'dodge'] },   // (the Weighmaster, v1.126)
  oruths_last_commission: { base: 'amulet', name: "Oruth's Last Commission", flav: 'Ordered three hundred years ago. Delivered.', aff: ['atk', 'def', 'hp'] },   // (Oruth, v1.126)
  the_berths_book: { base: 'charm', name: "The Berths' Book", flav: 'Every ship that came in. None that left.', aff: ['def', 'hp', 'hpr'] },   // (the Harbourmaster, v1.150)
  the_laurel: { base: 'amulet', name: 'The Laurel', flav: 'Gilt, for the day in the capital. He polished it every night.', aff: ['def', 'hp', 'atk'] },   // (the Seventh's Champion, v1.154)
  // (the Greenwood's, G4–G7, docs/greenwood-plan.md §3; the words the story's)
  the_last_bead: { base: 'charm', name: 'The Last Bead', flav: 'The last soul on the count. It was still sliding when the frame stopped.', aff: ['mp', 'crit', 'mpr'] },   // (the Tally, G4)
  the_wardens_thorn: { base: 'amulet', name: "The Warden's Thorn", flav: "Broken off the Warden at the Granary Door. It's still putting out leaves.", aff: ['atk', 'crit', 'hp'] },   // (the Green Warden, G5)
  paid_in_full: { base: 'amulet', name: 'Quittance', flav: "The Reeve's last page, every line struck through. The wood owes nothing.", aff: ['def', 'hp', 'hpr'] },   // (the Tithe-Reeve, G5: named Quittance, the chapter being Paid in Full)
  the_clans_half: { base: 'charm', name: "The Clans' Half", flav: 'The short half of the first tally. The empire kept the long one.', aff: ['hp', 'mp', 'def'] },   // (the First Barn's keepsake, G6)
  harvest_home: { base: 'amulet', name: 'Harvest Home', flav: 'Counted, at last, and let go.', aff: ['hp', 'def', 'atk'] },   // (the Unpaid, G7)
  sloes_cord: { base: 'charm', name: "Sloe's Cord", flav: 'Moth asked her leave to give it you. Nothing said no.', aff: ['mp', 'hpr', 'def'] },   // (Moth's chain's last, By Your Leave, G6)
  the_vessels_rim: { base: 'amulet', name: "The Vessel's Rim", flav: "Pale iron off the vessel's rim, cold through. The Guild will want it sunk in deep water. It can wait.", aff: ['atk', 'crit', 'hp'] },   // (the Vessel, the Ember Throne's Pit, T3)
  all_posts_kept: { base: 'charm', name: 'All Posts Kept', flav: "The watch's word, round the lamp's rim. They kept it longer than anyone asked.", aff: ['def', 'hp', 'hpr'] },   // (the guard-lamp, the Praetory's Barracks Chapel, H4)
  the_legates_case: { base: 'amulet', name: "The Legate's Case", flav: "For the Lady Livia, into her hand and no one else's. You were the nearest.", aff: ['crit', 'atk', 'mp'] },   // (the Glass Legate, the Glass Keep, H4)
  the_quiet_sisters_slate: { base: 'charm', name: "The Quiet Sister's Slate", flav: 'Wiped every evening but one corner. In the corner, in chalk: A.', aff: ['mp', 'mpr', 'hp'] },   // (the Hospice Charnel's keepsake, H5)
  gervases_key: { base: 'charm', name: "Gervase's Key", flav: 'To the first cell in the long corridor. He meant to be back by supper.', aff: ['hp', 'def', 'mpr'] },   // (Prior Gervase, the Glass Prior, the Soulcracks' Choir, H3)
  the_kindlers_note: { base: 'charm', name: "The Kindler's Note", flav: "'Friend, someone must hold the Stair.' He had folded it very small.", aff: ['mp', 'def', 'hp'] },   // (Deacon Sumner, the Pilgrims' Stair's rearguard, H2)
  the_clerks_tally: { base: 'charm', name: "The Clerk's Tally", flav: 'A notch for every soul owed. Yours is on the end, not yet cut.', aff: ['crit', 'mp', 'def'] },   // (the Reeve's Clerk, v1.167)
  the_chapel_box: { base: 'charm', name: 'The Box from the Chapel', flav: 'Inside the lid, in her hand: never open it.', aff: ['mp', 'crit', 'mpr'] },   // (Lucan, v1.154)
  the_letter_of_marque: { base: 'charm', name: 'The Letter of Marque', flav: 'Signed Lucanus. Paid in advance.', aff: ['crit', 'atk', 'hp'] },   // (Admiral Hesk, v1.151)
  the_graces_manifest: { base: 'amulet', name: "The Grace's Manifest", flav: 'Twenty children and a box. She crossed out the box.', aff: ['hp', 'def', 'hpr'] },   // (the Sister's Cabin, v1.156)
  the_name_bell: { base: 'charm', name: 'The Name Bell', flav: "Rung once for every name. The rope's been replaced four times.", aff: ['mp', 'hpr', 'crit'] },   // (The Names, Josse Wether's, v1.156)
  // (v1.151, the owner: "Yes to the keepsake") a side vault's keepsake, left in its end room's chest by whoever sent you
  // there (sites.js `side`, `vault`): the Lamp Fort's from Old Gannet, the Haddow Crypt's from Sister Ilse, the Shuttered Inn's from Hob
  gannets_spare_wick: { base: 'charm', name: "Gannet's Spare Wick", flav: 'Trimmed, and never lit. He kept it for the night the lamp went out.', aff: ['hpr', 'mp', 'def'] },
  the_haddow_roll: { base: 'amulet', name: 'The Haddow Roll', flav: 'Every name in the crypt, in her hand. She left room at the bottom.', aff: ['mp', 'mpr', 'hpr'] },
  hobs_spare_key: { base: 'ring', name: "Hob's Spare Key", flav: "It opens something. He wouldn't say what.", aff: ['crit', 'atk', 'hp'] },
  the_quota_ledgers: { base: 'charm', name: 'The Quota Ledgers', flav: 'Every soul the furnaces were owed, in a clerk\'s fair hand.', aff: ['mp', 'mpr', 'crit'] },   // (the Ninth Vault, v1.126)
  quota: { base: 'amulet', name: 'Quota', flav: 'It always asked for more.', aff: ['atk', 'hp', 'crit'] },   // (Furnace Nine, the Reach's region boss: world doc §10.2)
  the_whistle: { base: 'charm', name: 'The Whistle', flav: 'Blow it, and somebody somewhere goes back to work.', aff: ['atk', 'crit', 'hp'] },   // (the Foreman, the Cold Seam: v1.124)
  the_last_tooth: { base: 'charm', name: 'The Last Tooth', flav: "A boat for every one he'd lost. This one he kept.", aff: ['hp', 'atk', 'def'] },
  teagues_name: { base: 'ring', name: "Teague's Name", flav: 'He gave it to everyone he took.', aff: ['crit', 'atk', 'mp'] },
  vespers: { base: 'charm', name: 'Vespers', flav: 'Sung in water, heard in bone.', aff: ['mp', 'mpr', 'hpr'] },
  the_last_office: { base: 'amulet', name: 'The Last Office', flav: 'Said every night, by the dead, for the living.', aff: ['def', 'hp', 'hpr'] },
  // the Kingstone's (GDD §19 v1.105, world doc v1.50 §3.2): a Gold-tier chance in the Ring, once a hero
  kingstones_ember: { base: 'charm', name: "The Kingstone's Ember", flav: 'Still warm. It was warm when the Empire found it.', aff: ['hp', 'def', 'atk'] },
  until_recalled: { base: 'amulet', name: 'Until Recalled', flav: 'Nobody did.', aff: ['def', 'hp', 'mpr'] },   // (the Grace, the Tidemark's region boss: world doc §10.2, v1.157)
  first_light: { base: 'ring', name: 'First Light', flav: 'It was beautiful. That was the trouble.', aff: ['crit', 'atk', 'mp'] },   // (the First Pilgrim, the Heights' region boss: world doc §10.2, v1.147)
  // the Fens set's vault, the Reedholm Undercroft (world doc v1.30 §7)
  the_fair_copy: { base: 'charm', name: 'The Fair Copy', flav: 'Every name, in a better hand than it was ever written in.', aff: ['mp', 'mpr', 'def'] },
  // Wren's chain, What's Owed (world doc v1.29 §5)
  the_receipt: { base: 'ring', name: 'The Receipt', flav: 'She kept it. Of course she kept it.', aff: ['crit', 'dodge', 'atk'] },
  // the Mere Tower's wardens (sim tower.js; world doc v1.25 §12): a slot, not a base: each is made for a class in the
  // company when it drops (wardenBase), at the top of the bracket it was won in
  doorwards_visor: { slot: 'helm', name: "The Doorward's Visor", flav: 'It only ever looked one way: in.', aff: ['def', 'hp', 'hpr'] },
  mudlarks_boots: { slot: 'boots', name: "The Mudlark's Wading-Boots", flav: 'Dry inside. Nobody knows how.', aff: ['dodge', 'hp', 'def'] },
  bell_tongue: { slot: 'off', name: 'The Bell-Tongue', flav: 'It rang the hours for a town under the water.', aff: ['mp', 'mpr', 'def'] },
  lensmans_eye: { slot: 'weapon', name: "The Lensman's Eye", flav: 'Ground from a lamp-glass. It still sees in the dark.', aff: ['crit', 'atk', 'dodge'] },
  the_hush: { slot: 'armor', name: 'The Hush', flav: 'Not a sound. Not even a heartbeat.', aff: ['dodge', 'def', 'hp'] },
  twins_ring: { slot: 'trinket', name: "One of the Twins' Rings", flav: 'Its pair is somewhere above you.', aff: ['atk', 'crit', 'hp'] },
  hounds_collar: { slot: 'trinket', name: "The Hound's Collar", flav: 'The name on it is worn smooth.', aff: ['hp', 'hpr', 'def'] },
  gatherers_hook: { slot: 'weapon', name: "The Gatherer's Hook", flav: 'It brought in a harvest nobody planted.', aff: ['atk', 'hp', 'crit'] },
  watchers_hood: { slot: 'helm', name: "The Watcher's Hood", flav: "You'd swear something looks out of it.", aff: ['mp', 'crit', 'mpr'] },
  the_star_cut: { slot: 'weapon', name: 'The Star-Cut', flav: 'One point on its guard is cut deeper than the rest, with a line under it.', aff: ['atk', 'def', 'crit'] },
};
/** the base a slot-heirloom takes for a class: the first of that slot the class can use (a trinket: anyone's)
 * @param {string} id @param {string} cls */
export function wardenBase(id, cls) {
  const H = HEIRLOOMS[id]; if (H.base) return H.base;
  return Object.keys(BASES).find((b) => BASES[b].slot === H.slot && (classesOf(BASES[b]).length === 0 || classesOf(BASES[b]).includes(cls))) || 'charm';
}
/** an heirloom at an item level (a warden's: made for `cls`) @param {string} id @param {number} ilv @param {string} uid @param {string} [cls] */
export function makeHeirloom(id, ilv, uid, cls = 'fighter') {
  const H = HEIRLOOMS[id];
  return makeItem(H.base || wardenBase(id, cls), ilv, 'heirloom', { uid, name: H.name, flav: H.flav, aff: H.aff.map((k) => { const [a, b] = AFFIX[k]; return [k, round(k, (a + b * ilv) * 1.1)]; }) });
}

export const modText = (m) => (m.k === 'cost' ? `${m.ab} costs ${m.v} less MP` : `${m.ab} hits ${Math.round(m.v * 100)}% harder`);

/** a fresh roll of one affix at an item level, not one of `taken` (the smith's reforge: smith.js)
 * @param {() => number} rng @param {number} ilv @param {string[]} taken @returns {[string, number]} */
export function rollAffix(rng, ilv, taken, lo = 0.8) {   // lo: the bottom of its size, × the usual (a reforge's: 1.0, v1.76)
  const keys = Object.keys(AFFIX).filter((k) => !taken.includes(k)), k = pick(rng, keys), [a, b] = AFFIX[k];
  return [k, round(k, (a + b * ilv) * (lo + rng() * (1.2 - lo)))];
}

// an item's stats: base (+ the smith's upgrade on it) + affixes
export function itemStats(it) {
  const up = Math.max(0, Math.min(UP_MAX, it.up || 0)), s = { ...it.st };
  // (rounded: on a small piece a step's gain can round away. Rounding up instead let a +5 level-3 kit hold
  // a room three levels up for 300 s, against the balance contract; the forge says when a gain won't show)
  const n = upK(up);
  if (up) for (const k of Object.keys(s)) if (s[k] > 0) s[k] = round(k, s[k] * (1 + UP_STEP * n));
  for (const [k, v] of it.aff || []) s[k] = Math.round(((s[k] || 0) + (v > 0 ? v * (1 + UP_TRAIT * n) : v)) * 10) / 10;   // (a trait: UP_TRAIT a step)
  return s;
}
export const canWear = (m, it) => { const B = BASES[it.base]; return B.cls === 'any' || B.cls === m.cls || (B.also || []).includes(m.cls); };
export const isTwoHanded = (it) => !!it && BASES[it.base].hands === 2;
/** how the member's weapon shoots ('bow', 'longbow', 'crossbow', 'heavy'), or null for one that doesn't @param {any} m */
export const shotOf = (m) => { const w = m && m.gear && m.gear.weapon; return (w && BASES[w.base] && BASES[w.base].shot) || null; };

// what the member's gear adds, summed
export function gearStats(m) {
  const s = { hp: 0, mp: 0, atk: 0, def: 0, crit: 0, dodge: 0, hpr: 0, mpr: 0 };
  for (const it of Object.values(m.gear || {})) if (it) for (const [k, v] of Object.entries(itemStats(it))) s[k] += v;
  s.hpr = Math.round(s.hpr * 10) / 10; s.mpr = Math.round(s.mpr * 10) / 10;
  return s;
}
// the Rare ability modifiers a member wears, for their own ability
export function abilityMods(m, ab) {
  const out = { cost: 0, power: 0 };
  for (const it of Object.values(m.gear || {})) if (it && it.mod && it.mod.ab === ab) out[it.mod.k] += it.mod.v;
  return out;
}

/** an item's st re-derived from what it is (a load: saves before a formula change) @param {any} it */
export function refreshItem(it) { if (it && BASES[it.base] && Number.isFinite(it.ilv)) it.st = makeItem(it.base, it.ilv, it.r in RMULT ? it.r : 'common').st; return it; }
/** per level, what the class's starting kit adds beyond the one-× rate (the class grows that much
 * less itself: statsFor) @param {string} cls @returns {{ hp: number, mp: number, atk: number, def: number }} */
export function kitGrowth(cls) {
  const g = { hp: 0, mp: 0, atk: 0, def: 0 };
  for (const base of Object.values(STARTER[cls] || {})) for (const [k, [a, b]] of Object.entries(BASES[base].st)) if (k in g && a >= 0) g[k] += (GEAR_GROWTH - 1) * b;
  return g;
}
// (GDD §6.1 v1.65) a look with a kit of its own: the Barbarian sets out as a barbarian, now that what's worn is what's
// seen (the knight's helm and plate on him otherwise). Fair either way: the axe hits harder where the sword finds a
// crit, the fur holds more HP where plate holds more DEF.
export const STARTER_LOOK = { hero_barbarian: { weapon: 'axe', off: 'targe', helm: 'furhood', armor: 'furmail', boots: 'furboots' } };
export function starterKit(m) {
  const g = {}, kit = (m.actor && STARTER_LOOK[m.actor]) || STARTER[m.cls] || {};
  for (const s of SLOTS) g[s] = kit[s] ? makeItem(kit[s], Math.max(1, m.level), 'common', { uid: `${m.id}:${s}` }) : null;
  return g;
}

// how much better an item is for this member than what they wear (stat-weighted; > 0 = upgrade)
const WEIGHT = {
  // (MP's weights, the owner 2026-11-15, mana's step 2: the rogue is short of its cheapest ability for half a fight and more,
  // tools/balance/roomlv.mjs MP=1, so MP and its regen are worth near what they are to a caster; the fighter, short a tenth
  // of the time, a little more than before. Only what's called an upgrade changes: nothing here is the fight's)
  fighter: { atk: 1, def: 0.8, hp: 0.08, mp: 0.03, crit: 0.45, dodge: 0.4, hpr: 1.2, mpr: 0.6 },
  rogue: { atk: 1, def: 0.55, hp: 0.07, mp: 0.06, crit: 0.6, dodge: 0.6, hpr: 1, mpr: 1.6 },
  mage: { atk: 1.1, def: 0.45, hp: 0.06, mp: 0.08, crit: 0.4, dodge: 0.35, hpr: 0.8, mpr: 2 },
  cleric: { atk: 0.8, def: 0.9, hp: 0.08, mp: 0.06, crit: 0.3, dodge: 0.3, hpr: 1.2, mpr: 1.6 },
  shaman: { atk: 1, def: 0.6, hp: 0.07, mp: 0.07, crit: 0.4, dodge: 0.35, hpr: 1, mpr: 1.8 },
};
const score = (cls, it) => { if (!it) return 0; const w = WEIGHT[cls], s = itemStats(it); let v = 0; for (const k in s) v += (w[k] || 0) * s[k]; return v + (it.mod && it.mod.ab === ABILITY_OF[cls] ? 1.5 : 0); };
export function upgradeScore(m, it) {
  if (!canWear(m, it)) return -Infinity;
  const slot = BASES[it.base].slot, g = m.gear || {};
  let worn = score(m.cls, g[slot]);
  if (isTwoHanded(it)) worn += score(m.cls, g.off);                                  // a 2H weapon also frees the off-hand
  if (slot === 'off' && isTwoHanded(g.weapon)) return -Infinity;                     // can't hold it with a 2H weapon
  return score(m.cls, it) - worn;
}
