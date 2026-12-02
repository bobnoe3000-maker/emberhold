// @ts-check
// board.js — the Lantern Guild's quest board (GDD §9, quest-lore-system §3, §4.2): a few jobs a
// day on the board by the tavern door, built from templates. The sim owns what a job counts and
// what it pays; the words (titles, hooks, who posted it, journal lines) live in
// content/board/<template>.json, and a test keeps the two in step.
//
// Two postings a day (2026-10-01, GDD §9 v1.12): at dawn and at dusk, half an hour of play apart, since
// the day became an hour (it had been one a day, every 24 minutes). Pure offers: a posting's jobs are a
// function of (world seed, in-game day, dawn or dusk, the hero's level when it went up), so a job's id,
// board_<day>_<lv>_<slot> at dawn or board_<day>d_<lv>_<slot> at dusk, is enough to rebuild it (a dawn
// posting draws exactly as the one-a-day board did, so jobs held in older saves rebuild unchanged). The save keeps
// the id and the counters (quests.js), never a job's shape or rewards, and an id the save couldn't
// have earned (a later day, a level above the hero's) rebuilds to nothing.
//
// A posting goes up when you're in a town after it's due: state.board = { day, lv, half } (half 1 =
// dusk; older saves have no half: dawn). Taking and handing in happen at the board, in town:
//   boardAccept { id }   one of today's jobs, not already taken, at most MAX_JOBS open at once
//   boardTurnIn { id }   a job whose objectives are done: paid once (quests.js)
// Events: 'boardChanged' { day, lv }; 'refused' { reason } for the window; quest events from quests.js.
//
// Each town's board posts its own land's jobs (M8): Thornwick's the Old Barrows', Saltmere's the Fens' sites
// (fensOffers). A posting belongs to the town it went up in (state.board.region; older saves: the Vale), and a Fens
// job's id ends _fens, so it rebuilds alone. The Vale's postings draw exactly as they did. (v1.54) Ashgate's posts the
// Reach's (the Cold Seam, the Assay Yards, the Forgehall, the Cinderworks), its ids ending _reach, on a stream of its own.
// (v1.156) Tollhaven's the Tidemark's (the Drowned Mole, the Gull Isles, Highmarch), ending _tidemark; before, it posted
// the Vale's. The Heights' (no band dungeons yet) still the Vale's. (G6, docs/greenwood-plan.md §4e) Rookstead's the
// Greenwood's (Hollin Ford Barn, the Tally-House, the Root Granary), ending _greenwood, on a stream of its own.
/** the lands with a board of their own (the Vale's is boardOffers) */
const LANDS_BOARD = ['fens', 'reach', 'tidemark', 'greenwood'];

import { mulberry32, streamSeed, STREAM } from './rng.js';
import { DAY_S } from './heroes.js';
import { QS } from './quests.js';
import { ROOM_LEVELS_PER_FLOOR } from './world.js';
import { SITES, SITE_IDS, bandTop } from './sites.js';
import { levelShare } from './party.js';
import { hasService, atService, farLine } from './city.js';

export const MAX_JOBS = 3;                 // board jobs open (active or ready) at once
export const KEEP_DONE = 12;               // finished board jobs kept for the Journal's Completed tab
const SITE = 'barrows';                    // (a template's objective names the site its posting picks: landOffers)
const floorLv = (f) => 1 + ROOM_LEVELS_PER_FLOOR * (f - 1);     // a floor's first rooms (world.js rankRooms)
const hallLv = (f) => floorLv(f) + 3;                           // its stairs-down hall comes last: 2–3 higher (measured, 4 seeds × 4 floors)
// No job asks for a place more than two levels above the hero: three above defeats you (GDD balance).

/** A template: which objective it sets, how its sizes are drawn and how much work it is (in
 * same-level waves, the unit rewards are measured in).
 * @typedef {{ n: number, floor: number }} Size
 * @type {Record<string, { min: (lv: number) => boolean, size: (rng: () => number, lv: number) => Size, objective: (s: Size) => any, effort: (s: Size) => number, target: (s: Size, lv: number) => number }>} */
export const BOARD = {
  hold: {                                  // hold N waves in any room of the site
    min: () => true,
    size: (rng) => ({ n: 3 + ((rng() * 4) | 0), floor: 0 }),
    objective: (s) => ({ type: 'waves', site: SITE, count: s.n }),
    effort: (s) => s.n, target: (s, lv) => lv,
  },
  retrieve: {                              // open N of its chests
    min: () => true,
    size: (rng) => ({ n: 1 + ((rng() * 3) | 0), floor: 0 }),
    objective: (s) => ({ type: 'loot', site: SITE, count: s.n }),
    effort: (s) => 2 * s.n, target: (s, lv) => lv,
  },
  bounty: {                                // slay N elites (one comes every fifth wave)
    min: () => true,
    size: (rng) => ({ n: 1 + ((rng() * 2) | 0), floor: 0 }),
    objective: (s) => ({ type: 'elites', site: SITE, count: s.n }),
    effort: (s) => 5 * s.n, target: (s, lv) => lv,
  },
  delve: {                                 // reach floor F
    min: (lv) => floorLv(2) <= lv + 2,
    size: (rng, lv) => { let top = 2; while (floorLv(top + 1) <= lv + 2 && top < 6) top++; return { n: 0, floor: 2 + ((rng() * (top - 1)) | 0) }; },
    objective: (s) => ({ type: 'reach', site: SITE, count: s.floor }),
    effort: (s) => 3 * (s.floor - 1) + 1, target: (s) => floorLv(s.floor),
  },
  warden: {                                // hold N waves in the stairs-down hall of floor F or deeper
    min: (lv) => hallLv(1) <= lv + 2,
    size: (rng, lv) => { let top = 1; while (hallLv(top + 1) <= lv + 2 && top < 6) top++; return { n: 2 + ((rng() * 2) | 0), floor: 1 + ((rng() * top) | 0) }; },
    objective: (s) => ({ type: 'waves', site: SITE, count: s.n, hall: true, floor: s.floor }),
    effort: (s) => s.n + 2 * (s.floor - 1) + 1, target: (s) => hallLv(s.floor),
  },
};
export const TEMPLATES = Object.keys(BOARD);
/** a job that sends you into a room a lone hero can't hold (GDD §7.1: from room level 4 a room at
 * your level or near it wants company; well below you, you're fine alone): a Warden's hall or a Delve
 * floor of level 4+ that's no more than a level under yours */
export const companyFor = (tpl, target, lv) => (tpl === 'warden' || tpl === 'delve') && target >= 4 && target >= lv - 1;
/** 1 easy · 2 fair · 3 hard: the job's own level against the hero's (GDD §9) */
export const skullsFor = (target, lv) => (target - lv <= 0 ? 1 : target - lv <= 2 ? 2 : 3);
const round5 = (v) => Math.max(5, Math.round(v / 5) * 5);
// A job pays on top of what its fighting earns: gold a little more than the fighting's again, more for skulls; and
// (GDD §9 v1.39, with the slower curve) XP as a share of a level at the job's level, 2 % an effort, so a fair job of
// five efforts is about a tenth of a level. (It was 12 XP × level × effort, sized for the old curve: ~5 % of a level
// at 3, under 1 % at 17.)
export const BOARD_SHARE = 0.02;
export const rewardFor = (effort, lv, skulls) => {
  const k = 1 + 0.25 * (skulls - 1);
  return { xp: round5(levelShare(lv, BOARD_SHARE * effort * k)), gold: round5(effort * (3 + 2 * lv) * k) };
};

/** @typedef {{ id: string, tpl: string, day: number, half: number, lv: number, slot: number, n: number, floor: number, skulls: number, company: boolean, pick: [number, number], kind: 'board', giver: string, region: string, site?: string, level: [number, number], steps: { id: string, objectives: any[] }[], rewards: { xp: number, gold: number } }} Job */
const cache = new Map();
/** A posting's jobs. @param {number} seed @param {number} day @param {number} lv @param {number} [half] 0 dawn · 1 dusk @returns {Job[]} */
export function boardOffers(seed, day, lv, half = 0) {
  const key = `${seed}_${day}_${lv}_${half}`; if (cache.has(key)) return cache.get(key);
  const jobs = landOffers(seed, day, lv, half, 'vale'); if (cache.size > 64) cache.clear(); cache.set(key, jobs); return jobs;
}
// ── a land's board (v1.48, one dungeon a level: GDD §3) ──────────────────────────────────────────────
// Each job picks the land's dungeon whose band holds the hero's level (the one below it, now and then, for an easier
// job; the land's last if the hero is past them all), and asks for its waves, chests or elites, a floor of it, or a
// floor's stair hall. A floor's and a hall's level are the dungeon's own (sites.js roomLevelAt: a band's floor is its
// base + floor − 1, and the hall keeps its floor's level). The Vale's posting keeps its stream and its ids; Saltmere's
// has its own (M8), so nothing one land draws moves the other's.
// (2026-11-02) an authored band (sites.js `plan`, plans.js) spans three levels over two floors: a floor's first rooms at
// base + floor − 1, its hall a level up (floor 1's hall base + 1, floor 2's the band's top)
const siteFloorLv = (S, f) => (S.band ? S.base + (S.perFloor || 1) * (f - 1) : S.base + S.perFloor * (f - 1));   // (v1.144: the Reach's bands two levels a floor)
const siteHallLv = (S, f) => (S.plan && S.band ? siteFloorLv(S, f) + 1 : S.band ? siteFloorLv(S, f) : siteFloorLv(S, f) + Math.floor(((S.rooms ? S.rooms[1] : 6) - 2) / 2));
const landSites = (region) => SITE_IDS.filter((id) => SITES[id].region === region && SITES[id].band && !SITES[id].hidden && !SITES[id].parked).sort((a, b) => SITES[a].base - SITES[b].base);   // (by band: the Reach's sites aren't listed in order, v1.54)
/** @type {Record<string, (S: any, rng: () => number, lv: number) => ({ s: Size, target: number } | null)>} */
const LAND_SIZE = {
  hold: (S, rng, lv) => ({ s: { n: 3 + ((rng() * 4) | 0), floor: 0 }, target: Math.max(S.base, Math.min(lv, siteHallLv(S, S.floors))) }),
  retrieve: (S, rng, lv) => ({ s: { n: 1 + ((rng() * 3) | 0), floor: 0 }, target: Math.max(S.base, Math.min(lv, siteHallLv(S, S.floors))) }),
  bounty: (S, rng, lv) => ({ s: { n: 1 + ((rng() * 2) | 0), floor: 0 }, target: Math.max(S.base, Math.min(lv, siteHallLv(S, S.floors))) }),
  delve: (S, rng, lv) => { let top = 1; while (top < S.floors && siteFloorLv(S, top + 1) <= lv + 2) top++; if (top < 2) return null; const f = 2 + ((rng() * (top - 1)) | 0); return { s: { n: 0, floor: f }, target: siteFloorLv(S, f) }; },
  // (a boss's hall goes quiet once he falls, so a Warden job holds a hall with no boss in it)
  warden: (S, rng, lv) => { const ok = []; for (let f = 1; f <= S.floors && siteHallLv(S, f) <= lv + 2; f++) if (!(S.bosses && S.bosses[f])) ok.push(f); if (!ok.length) return null; const f = ok[(rng() * ok.length) | 0]; return { s: { n: 2 + ((rng() * 2) | 0), floor: f }, target: siteHallLv(S, f) }; },
};
const LAND_EFFORT = { hold: (s) => s.n, retrieve: (s) => 2 * s.n, bounty: (s) => 5 * s.n, delve: (s) => 3 * (s.floor - 1) + 1, warden: (s) => s.n + 2 * (s.floor - 1) + 1 };
/** a land's posting @param {number} seed @param {number} day @param {number} lv @param {number} half @param {string} region @returns {Job[]} */
function landOffers(seed, day, lv, half, region) {
  const fens = region === 'fens', reach = region === 'reach', tide = region === 'tidemark', green = region === 'greenwood', tail = fens ? '_fens' : reach ? '_reach' : tide ? '_tidemark' : green ? '_greenwood' : '';
  const rng = mulberry32(streamSeed(seed ^ Math.imul(day + 1, 0x9e3779b1) ^ (half ? 0x5d0c4e17 : 0) ^ (fens ? 0x7e55 : reach ? 0x2eac4 : tide ? 0x71de : green ? 0x6ee0d : 0), STREAM.BOARD));
  const all = landSites(region), at = all.findIndex((id) => SITES[id].base <= lv && lv <= bandTop(SITES[id]));
  const yours = at >= 0 ? at : lv < SITES[all[0]].base ? 0 : all.length - 1, sites = yours > 0 ? [all[yours], all[yours], all[yours - 1]] : [all[yours]];
  const pool = [...TEMPLATES];
  for (let i = pool.length - 1; i > 0; i--) { const j = (rng() * (i + 1)) | 0; [pool[i], pool[j]] = [pool[j], pool[i]]; }
  const jobs = [];
  for (const tpl of pool) {
    if (jobs.length >= (lv >= 4 ? 4 : 3)) break;
    const site = sites[(rng() * sites.length) | 0], S = SITES[site], got = LAND_SIZE[tpl](S, rng, lv); if (!got) continue;
    const { s, target } = got, slot = jobs.length, skulls = skullsFor(target, lv), company = companyFor(tpl, target, lv) || ((fens || reach || tide || green) && target >= lv - 1);
    /** @type {[number, number]} */ const pick = [rng(), rng()];
    const objective = { ...BOARD[tpl].objective(s), site };
    jobs.push({ id: `board_${day}${half ? 'd' : ''}_${lv}_${slot}${tail}`, tpl, day, half, lv, slot, n: s.n, floor: s.floor, skulls, company, pick,
      kind: /** @type {'board'} */ ('board'), giver: 'lantern_guild', region, site, level: /** @type {[number, number]} */ ([lv, lv]),
      steps: [{ id: 'job', objectives: [objective] }], rewards: rewardFor(LAND_EFFORT[tpl](s), lv, skulls) });
  }
  return jobs;
}
/** a land's posting @param {number} seed @param {number} day @param {number} lv @param {number} half @param {string} [region] */
export function offersIn(seed, day, lv, half, region = 'vale') {
  if (!LANDS_BOARD.includes(region)) return boardOffers(seed, day, lv, half);
  const key = `${seed}_${day}_${lv}_${half}_${region}`; if (cache.has(key)) return cache.get(key);
  const jobs = landOffers(seed, day, lv, half, region); if (cache.size > 64) cache.clear(); cache.set(key, jobs); return jobs;
}
const ID = /^board_(\d+)(d?)_(\d+)_(\d)(?:_(fens|reach|tidemark|greenwood))?$/;
/** a job from its id alone (null if it isn't one) @param {number} seed @param {string} id */
export function jobOf(seed, id) {
  const m = ID.exec(String(id)); if (!m) return null;
  return offersIn(seed, +m[1], +m[3], m[2] ? 1 : 0, m[5] || 'vale')[+m[4]] || null;
}

/** (v1.175, docs/solmere-plan.md §4) the land whose jobs the Lamphall's board in Solmere posts: of the open lands with a
 * board, the one whose dungeons' bands hold the hero's level (the first that does), else the highest that starts at or
 * under it, else the Vale @param {number} lv @param {(id: string) => boolean} landOpen @returns {string} */
export function cityBoardLand(lv, landOpen) {
  let pick = 'vale';
  for (const r of ['vale', ...LANDS_BOARD]) {
    const ids = landSites(r); if (!ids.length || !landOpen(r)) continue;
    const lo = Math.min(...ids.map((id) => SITES[id].base)), hi = Math.max(...ids.map((id) => bandTop(SITES[id])));
    if (lv >= lo && lv <= hi) return r;
    if (lv >= lo) pick = r;
  }
  return pick;
}

/** @param {{ state: any, bus: any, getWorld: () => any, seed: number, quests: any, landOpen?: (id: string) => boolean }} o */
export function createBoard({ state, bus, getWorld, seed, quests, landOpen = () => true }) {
  if (!state.board) state.board = { day: -1, lv: 1, half: 0, region: 'vale' };
  const here = () => { const w = getWorld(), r = w.region; return w.city ? cityBoardLand(state.party[0].level, landOpen) : LANDS_BOARD.includes(r) ? r : 'vale'; };
  const day = () => Math.floor(state.t / DAY_S);
  const half = () => ((state.t % DAY_S) >= DAY_S / 2 ? 1 : 0);                 // dusk starts the day's second half
  const inTown = () => hasService(getWorld(), 'tavern');   // (the board hangs in the tavern: a waystation's too, M8; posted on this alone)
  // (v1.175) a job taken or handed in at the board: in Solmere within reach of the Lamphall's door (city.js)
  const atBoard = () => atService(getWorld(), 'tavern', state.player);
  const notAt = (away) => (inTown() && getWorld().city ? farLine('tavern') : away);
  const refuse = (reason) => { bus.emit('refused', { reason }); return true; };
  const today = () => (state.board.day >= 0 ? offersIn(seed, state.board.day, state.board.lv, state.board.half || 0, state.board.region || 'vale') : []);
  const open = () => Object.keys(state.quests).filter((k) => ID.test(k) && (state.quests[k].st === QS.ACTIVE || state.quests[k].st === QS.READY)).length;
  /** a job the save could have earned: not from a posting to come, not above the hero's level @param {string} id */
  const def = (id) => { const j = jobOf(seed, id); return j && (j.day < day() || (j.day === day() && j.half <= half())) && j.lv <= state.party[0].level ? j : null; };

  // a new posting goes up the first time you're in a town after it's due (dawn and dusk), or in another land's town
  function tick() {
    if ((state.board.day === day() && (state.board.half || 0) === half() && (state.board.region || 'vale') === here()) || !inTown()) return;
    state.board = { day: day(), lv: state.party[0].level, half: half(), region: here() };
    bus.emit('boardChanged', { ...state.board });
  }
  function command(cmd) {
    if (cmd.type === 'boardAccept') {
      if (!atBoard()) return refuse(notAt('Jobs are taken at the board in town'));
      const j = today().find((x) => x.id === cmd.id); if (!j) return true;
      if (state.quests[j.id]) return true;                                   // taken already (or done)
      if (open() >= MAX_JOBS) return refuse(`You can hold ${MAX_JOBS} jobs at a time`);
      quests.begin(j.id);
      return true;
    }
    if (cmd.type === 'boardTurnIn') {
      if (!atBoard()) return refuse(notAt('Hand jobs in at the board in town'));
      if (!ID.test(String(cmd.id)) || quests.status(cmd.id) !== QS.READY) return true;
      quests.finish(cmd.id);
      const done = Object.keys(state.quests).filter((k) => ID.test(k) && state.quests[k].st === QS.DONE);
      for (const k of done.slice(0, Math.max(0, done.length - KEEP_DONE))) delete state.quests[k];   // the oldest go first
      return true;
    }
    return false;
  }
  /** today's jobs, each with its status (available, or its quest state) */
  const offers = () => today().map((j) => ({ ...j, status: state.quests[j.id] ? state.quests[j.id].st : QS.AVAILABLE }));
  const snapshot = () => ({ board: { ...state.board } });
  function restore(data) {
    const b = data?.board, d = b && Number.isInteger(b.day) ? b.day : -1, lv = b && Number.isInteger(b.lv) ? b.lv : 1, h = b && b.half === 1 ? 1 : 0;   // v15 and older: no half (dawn)
    const due = d >= 0 && (d < day() || (d === day() && h <= half()));
    const region = b && LANDS_BOARD.includes(b.region) ? b.region : 'vale';   // (M8; before, every posting was the Vale's; v1.54 the Reach's; v1.156 the Tidemark's; G6 the Greenwood's)
    state.board = due && lv >= 1 && lv <= state.party[0].level ? { day: d, lv, half: h, region } : { day: -1, lv: 1, half: 0, region: 'vale' };   // v8 and older: none yet
  }
  const nextDawn = () => DAY_S - (state.t % DAY_S);                          // seconds of play until the next dawn (the wage)
  /** the next posting: 'dawn' or 'dusk', and the seconds of play until it */
  const nextPosting = () => { const s = state.t % DAY_S; return s < DAY_S / 2 ? { at: 'dusk', secs: DAY_S / 2 - s } : { at: 'dawn', secs: DAY_S - s }; };
  return { tick, command, offers, def, open, snapshot, restore, nextDawn, nextPosting };
}
