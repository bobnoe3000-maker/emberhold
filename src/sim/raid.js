// @ts-check
// raid.js — Raids (GDD §18 v1.97; docs/party-up-raids-proposal.md, the owner's decisions 2026-11-14). A raid is one of
// the band dungeons run with an end by three main heroes, no companions: each room holds RAID.waves waves and is then
// won, quiet for the run; the gate before a floor's hall drops when the room before it is won; the band's boss, in the
// last floor's hall, ends it. It pays better than the farm (RAID_DROP, the XP and gold below, a coffer at the end)
// and a hero sets out on three a day.
//
// Stage 1 (the owner: "start with what we have"): offline, the two other seats filled by stand-ins, AI heroes built as
// the Bowl's rivals are (rivals.js makeRival), named from a list of made-up players until real players take their seats.
// They follow the hero and fight on their own, as companions do. What they find is never the player's; what the hero
// finds is rolled for the hero's class alone.
//
// This module is the rules and the record: what a hero may set out on, the stand-ins, the coffer. Pure functions of
// the state and the seed; the run itself (rooms won, the gates, the end) is core.js's and battle.js's, runtime only:
// a save made in a raid is the world the hero set out from (core.js snapshot), so a reload ends the run.
//
// The owner's decisions (2026-11-14): three a hero a day; spent on setting out; the dungeons as they are (the farm's
// levels); no penalty for a loss (no gold lost, not Weakened, nobody Fallen); "Raid" is the word.

import { mulberry32, streamSeed } from './rng.js';
import { SITES, siteOf, siteOpen, bandTop, bossAt } from './sites.js';
import { BOSSES } from './battle.js';
import { HEIRLOOMS } from './items.js';
import { makeRival } from './rivals.js';
import { drawAppearance } from './appearance.js';
import { DAY_S } from './heroes.js';
import { MODES } from './modes.js';
import { STANDIN_NAMES, rosterOf, lookOf } from './standins.js';

export const RAID = {
  perDay: 3,            // raids a hero sets out on in a game day (the owner: "3 per hero")
  // a room won after this many waves held, its climb (+1/4 a wave, +100 % at the fifth and held: v1.129), a kill's XP and gold: the
  // raid's row in modes.js, which the fight reads (kept here too for what reads RAID: the harness, the tests)
  waves: MODES.raid.waves, tide: MODES.raid.tide, xp: MODES.raid.xp, gold: MODES.raid.gold,
  cofferGold: 25,       // × the band's top level (50 before GDD v1.104: half the drops)
  cofferCinders: 10,
  coffer: { heirloom: 0.03, rare: 0.27 },   // the rest Fine
  dry: 0.05,            // each coffer without a Rare adds this to the next one's Rare
  grade: 'seasoned',    // the stand-ins' kit and skills (rivals.js GRADES)
  floors: 2,            // a raid runs two floors at most, as every dungeon should (the owner, 2026-11-14): a three-floor one's last two
  minLevel: 1,
};
/** the floors a raid on this dungeon runs (RAID.floors at most: the owner, "Raid dungeon no more than 2 floors like our
 *  overall dungeon rules"): its last ones, so the run still ends at the dungeon's last boss; top: the depth it sets out on
 *  (its way up leads out of the raid), n: how many @param {string} site */
export const raidFloors = (site) => { const all = SITES[site].floors, n = Math.min(RAID.floors, all); return { top: all - n, n }; };
export const RAID_CLASSES = ['fighter', 'rogue', 'mage', 'cleric', 'shaman'];
const HEALERS = new Set(['cleric', 'shaman']);
// made-up players for the stand-ins' seats (stage 1): Solmere's stand-ins' roster (standins.js, docs/solmere-plan.md §8:
// one pool for the raid and the city, checked against canon; the raid's own list, with its canon clashes, went with C4)
export { STANDIN_NAMES };

/** a fresh record: the game day it counts, raids set out that day, all-time set out (the coffers' and stand-ins' draws), coffers since a Rare, won */
export const freshRaid = () => ({ day: -1, used: 0, n: 0, dry: 0, won: 0 });
/** a saved record, made whole (v47 and older: none) @param {any} r */
export function restoreRaid(r) {
  const f = freshRaid(), n = (v, lo = 0) => (Number.isFinite(v) && v >= lo ? Math.floor(v) : null);
  if (!r || typeof r !== 'object') return f;
  return { day: n(r.day, -1) ?? f.day, used: Math.min(RAID.perDay, n(r.used) ?? 0), n: n(r.n) ?? 0, dry: n(r.dry) ?? 0, won: n(r.won) ?? 0 };
}
/** the record, rolled over to today (a new game day: three again) @param {any} state */
export function raidOf(state) {
  const r = state.raid || (state.raid = freshRaid()), d = Math.floor(state.t / DAY_S);
  if (r.day !== d) { r.day = d; r.used = 0; }
  return r;
}
/** raids left today @param {any} state */
export const raidsLeft = (state) => RAID.perDay - raidOf(state).used;

/** the dungeons a raid can go to: the band dungeons (sites.js `band`), in band order; never the finale (`noRaid`: the Ember Throne, T2) */
export const RAID_SITES = Object.keys(SITES).filter((id) => SITES[id].band && !SITES[id].noRaid).sort((a, b) => SITES[a].base - SITES[b].base);

/**
 * each band dungeon, and whether this hero can raid it now: its land open, the way in found, the hero's level reaching
 * its base (the owner: "the dungeon as is": its own levels)
 * @param {any} state @param {(region: string) => boolean} landOpen
 */
export function raidSites(state, landOpen) {
  const H = state.party[0];
  return RAID_SITES.map((id) => {
    const s = SITES[id], top = bandTop(s), last = bossAt(id, s.floors - 1);
    // (v1.149, the owner: "once a player has defeated a quest/dungeon boss, then they can join raids for that dungeon"):
    // a raid is a dungeon run again for its pay; the first time through is the dungeon's own, its boss down in play
    const why = !landOpen(s.region) ? 'land' : !siteOpen(id, state.revealed) ? 'shut' : H.level < s.base ? 'level' : last && !((state.bosses || {})[last] > 0) ? 'boss' : '';
    return { id, name: s.name, region: s.region, base: s.base, top, floors: raidFloors(id).n, boss: last, bossName: last && BOSSES[last] ? BOSSES[last].name : '', ok: !why, why };
  });
}

/**
 * the two stand-ins for a raid: the classes asked for each open seat ('any' or one of RAID_CLASSES), an 'any' made
 * to round the three out (a healer if none, then a front line, then a striker), at the hero's level, kit and skills
 * by RAID.grade; each a name from STANDIN_NAMES and a face of its own. A pure function of the seed and the raid's number.
 * A seat may name a stand-in met in Solmere (`standin:<id>`, its Invite: docs/solmere-plan.md §8): that seat is that one,
 * its name, class and look, made exactly as any other (core.js checks it's in the city and in reach before it sets out).
 * @param {number} seed @param {number} n the raid's number (raid.n) @param {any} hero @param {string[]} seats
 */
export function standIns(seed, n, hero, seats) {
  const rng = mulberry32(streamSeed((seed ^ Math.imul(n + 1, 0x9e3779b1)) >>> 0, 0x2a1d));
  const asked = [0, 1].map((i) => (typeof seats[i] === 'string' && seats[i].startsWith('standin:') && !(i === 1 && seats[1] === seats[0]) ? rosterOf(seats[i].slice(8)) : null));   // (one stand-in, one seat)
  const want = [0, 1].map((i) => (asked[i] ? asked[i].cls : RAID_CLASSES.includes(seats[i]) ? seats[i] : 'any'));
  const have = [hero.cls, ...want.filter((c) => c !== 'any')];
  const cls = want.map((c) => {
    if (c !== 'any') return c;
    const pick = !have.some((x) => HEALERS.has(x)) ? (rng() < 0.6 ? 'cleric' : 'shaman') : !have.includes('fighter') ? 'fighter' : rng() < 0.5 ? 'rogue' : 'mage';
    have.push(pick); return pick;
  });
  const taken = new Set([hero.name, ...asked.filter((R) => R).map((R) => R.name)]);
  return cls.map((c, i) => {
    const R = asked[i];
    let name = STANDIN_NAMES[Math.floor(rng() * STANDIN_NAMES.length)];   // (drawn for an invited seat too: the other seat's draw doesn't move)
    if (R) name = R.name;
    else for (let k = 0; taken.has(name) && k < STANDIN_NAMES.length; k++) name = STANDIN_NAMES[(STANDIN_NAMES.indexOf(name) + 1) % STANDIN_NAMES.length];
    taken.add(name);
    const id = `raid${n}:${i}`, m = /** @type {any} */ (makeRival({ id, name, cls: c, level: hero.level, grade: RAID.grade, manner: 'balanced',
      actor: R && R.look === 'barbarian' ? 'hero_barbarian' : undefined, appearance: R ? lookOf(R.id) : drawAppearance(0x2a1d, id) }));
    m.standin = true; m.rival = false;
    if (R) m.invited = R.id;
    return m;
  });
}

/**
 * the coffer at a won raid's end, the hero's: gold (RAID.cofferGold × the band's top), cinders, and one piece for the
 * hero's class: an heirloom of the dungeon's own bosses the company doesn't already hold (RAID.coffer.heirloom), a Rare
 * (RAID.coffer.rare, + RAID.dry for each coffer since the last Rare), else a Fine. Rolled on its own stream from the
 * raid's number, so a reload can't fish it.
 * @param {number} seed @param {number} n @param {string} site @param {number} dry @param {(name: string) => boolean} holds
 * @returns {{ gold: number, cinders: number, ilv: number, rarity: 'fine' | 'rare' | 'heirloom', heirloom: string | null }}
 */
export function cofferOf(seed, n, site, dry, holds) {
  const s = siteOf(site), top = bandTop(s), rng = mulberry32(streamSeed((seed ^ Math.imul(n + 1, 0x85ebca6b)) >>> 0, 0xc0ff));
  const q = rng(), own = Object.values(s.bosses || {}).map((b) => BOSSES[b] && BOSSES[b].heirloom).filter((h) => h && HEIRLOOMS[h] && !holds(HEIRLOOMS[h].name));
  const heirloom = q < RAID.coffer.heirloom && own.length ? own[Math.floor(rng() * own.length)] : null;
  const rarity = heirloom ? 'heirloom' : q < RAID.coffer.heirloom + RAID.coffer.rare + RAID.dry * dry ? 'rare' : 'fine';
  return { gold: RAID.cofferGold * top, cinders: RAID.cofferCinders, ilv: top, rarity, heirloom };
}
