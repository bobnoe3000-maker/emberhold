// @ts-check
// lore.js — the Chronicle of the Fall's fragments (world doc §7, quest-lore-system §7). Headless:
// where each fragment lies, finding it, and what finding it pays. The words (title, text, note)
// live in content/lore/<id>.json; the sim keeps its own table of where and what (it can't read
// JSON files, and must not trust the client's) and a test keeps the two in step.
//
// Placement is deterministic from the world seed (world doc §7: two players find the same truth in
// different places). A fragment names a site, a floor and a kind of holder:
//   chest · shrine   one of that floor's chests or shrines, drawn on the LORE stream; opening the chest
//                    finds the fragment, and so does touching the shrine (used, or kept for later). A floor with none of that kind keeps the fragment in its hall.
//   hall             the floor's stairs-down hall: hold it HALL_WAVES waves in one visit and it's found
//   boss             carried by the floor's boss (sites.js bossAt): found when he falls. A story boss who
//                    fell before this fragment existed (an older save) left it in his hall instead.
// Finding one pays a little XP (LORE_XP × the hero's level, +20 % for a ward of the Grey Sisters,
// ORIGIN_EDGE loreXp) and emits 'fragmentFound' { id, set, order, found, of }; the last of a set
// emits 'setComplete' { set }; a whole set reveals its hidden site (SET_REVEALS, core.js). state.fragments =
// [ids] in the order found (save v10).

import { mulberry32, streamSeed, STREAM } from './rng.js';
import { gainXp, ORIGIN_EDGE, levelShare } from './party.js';
import { bossAt } from './sites.js';
import { BOSSES } from './battle.js';
import { modeOfWorld } from './modes.js';

/** @type {Record<string, { set: string, order: number, site: string, floor: number, via: 'chest' | 'shrine' | 'hall' | 'boss' }>} */
export const FRAGMENTS = {
  frag_vale_standing_order: { set: 'vale', order: 1, site: 'barrows', floor: 1, via: 'chest' },
  frag_vale_muster_roll: { set: 'vale', order: 2, site: 'barrows', floor: 2, via: 'shrine' },
  frag_vale_centurion_tablet: { set: 'vale', order: 3, site: 'barrows', floor: 2, via: 'hall' },
  // the rest of the Vale set (world doc §7, v1.7)
  frag_vale_tithe_ledger: { set: 'vale', order: 4, site: 'wickham_keep', floor: 2, via: 'chest' },   // (v1.48: in the Keep's strongroom, with the paymaster's box; it was the Mill's)
  frag_vale_gate_warden_note: { set: 'vale', order: 5, site: 'wickham_keep', floor: 1, via: 'shrine' },
  frag_vale_last_dispatch: { set: 'vale', order: 6, site: 'wickham_keep', floor: 2, via: 'boss' },        // Garrow had it, sealed (v1.48: he holds the Old Cellars; 2026-11-02: the cave under them, the Keep's second floor)
  frag_vale_chaplains_prayer: { set: 'vale', order: 7, site: 'sunken_chapel', floor: 1, via: 'chest' },
  frag_vale_binding_rite: { set: 'vale', order: 8, site: 'sunken_chapel', floor: 2, via: 'shrine' },
  frag_vale_chaplains_last_page: { set: 'vale', order: 9, site: 'sunken_chapel', floor: 1, via: 'boss' },  // under the Stranger's feet (2026-11-02: at the Chancel, the first floor's hall)
  frag_vale_standards_ribbon: { set: 'vale', order: 10, site: 'sunken_chapel', floor: 2, via: 'boss' },   // taken from the Standard (v1.48: over the binding in the Chapel's crypt; 2026-11-02: its second floor)
  // the Fens set (world doc §7, v1.30; M8 slice 10): the lock-men, the vats, the Abbey, and the night the canal broke
  frag_fens_lock_tally: { set: 'fens', order: 1, site: 'canal_locks', floor: 1, via: 'chest' },
  frag_fens_canal_order: { set: 'fens', order: 2, site: 'canal_locks', floor: 1, via: 'shrine' },
  frag_fens_sluice_book: { set: 'fens', order: 3, site: 'canal_locks', floor: 1, via: 'hall' },          // in the Sluice (v1.102: the first floor's hall)
  frag_fens_reed_stick: { set: 'fens', order: 4, site: 'toadking_mound', floor: 1, via: 'chest' },
  frag_fens_tithe_plate: { set: 'fens', order: 5, site: 'toadking_mound', floor: 2, via: 'boss' },       // it hung in the Toadking's Boat Hall (v1.102: the Mound's second floor, its last)
  frag_fens_vat_ledger: { set: 'fens', order: 6, site: 'canal_locks', floor: 2, via: 'chest' },   // (v1.102: Vat Seven, the Locks' second floor; the third before, the Sickpools' before that)
  frag_fens_drain_order: { set: 'fens', order: 7, site: 'canal_locks', floor: 2, via: 'shrine' },
  frag_fens_novice_letter: { set: 'fens', order: 8, site: 'drowned_abbey', floor: 1, via: 'chest' },
  frag_fens_day_book: { set: 'fens', order: 9, site: 'drowned_abbey', floor: 1, via: 'hall' },           // in the Choir (v1.102: the first floor's hall)
  frag_fens_last_hour: { set: 'fens', order: 10, site: 'drowned_abbey', floor: 2, via: 'boss' },         // the Abbess Below's
  // the Reach set (world doc §7, v1.54): twelve, from the four band dungeons; the charter, the quota, the forge, the furnace
  frag_reach_charter_roll: { set: 'reach', order: 1, site: 'cold_seam', floor: 1, via: 'chest' },        // (the pay office's)
  frag_reach_lamp_tally: { set: 'reach', order: 2, site: 'cold_seam', floor: 1, via: 'shrine' },
  frag_reach_chute_plate: { set: 'reach', order: 3, site: 'cold_seam', floor: 2, via: 'boss' },          // the Foreman's, off the tally cave's wall
  frag_reach_weigh_ticket: { set: 'reach', order: 4, site: 'assay_yards', floor: 1, via: 'chest' },
  frag_reach_quota_order: { set: 'reach', order: 5, site: 'assay_yards', floor: 1, via: 'hall' },        // in the counting house, the first floor's hall
  frag_reach_throne_weight: { set: 'reach', order: 6, site: 'assay_yards', floor: 2, via: 'boss' },      // the Weighmaster's
  // (v1.144: the Forgehall is the Cinderworks' first floor; Vane holds a room on its second, so his ledger is in a chest there)
  frag_reach_binding_of_oruth: { set: 'reach', order: 7, site: 'cinderworks', floor: 1, via: 'chest' },
  frag_reach_pattern_shelf: { set: 'reach', order: 8, site: 'cinderworks', floor: 1, via: 'shrine' },
  frag_reach_apron_plate: { set: 'reach', order: 9, site: 'cinderworks', floor: 1, via: 'boss' },          // Oruth's, when he lies down
  frag_reach_night_rota: { set: 'reach', order: 10, site: 'cinderworks', floor: 1, via: 'hall' },
  frag_reach_vanes_ledger: { set: 'reach', order: 11, site: 'cinderworks', floor: 2, via: 'chest' },      // left when he runs (his fall, for the story: battle.js `fled`)
  frag_reach_renewal: { set: 'reach', order: 12, site: 'cinderworks', floor: 2, via: 'boss' },           // the Stoker's, in the Magma Vault
  // the Tidemark set (world doc §7, v1.74; docs/tidemark-plan.md step 7): the Lady Aurelle's letters to her sister Livia,
  // four in each band dungeon, girlhood to the year before the Fall; the last, Lucan's, finds the Sister's Cabin
  frag_tide_first_letter: { set: 'tidemark', order: 1, site: 'drowned_mole', floor: 1, via: 'chest' },
  frag_tide_the_harbour: { set: 'tidemark', order: 2, site: 'drowned_mole', floor: 1, via: 'shrine' },
  frag_tide_the_wedding: { set: 'tidemark', order: 3, site: 'drowned_mole', floor: 2, via: 'chest' },
  frag_tide_the_toll: { set: 'tidemark', order: 4, site: 'drowned_mole', floor: 2, via: 'boss' },          // the Harbourmaster's
  frag_tide_the_ship: { set: 'tidemark', order: 5, site: 'gull_isles', floor: 1, via: 'chest' },
  frag_tide_the_lamps: { set: 'tidemark', order: 6, site: 'gull_isles', floor: 1, via: 'shrine' },
  frag_tide_the_children: { set: 'tidemark', order: 7, site: 'gull_isles', floor: 2, via: 'chest' },
  frag_tide_the_commission: { set: 'tidemark', order: 8, site: 'gull_isles', floor: 2, via: 'boss' },     // Hesk's, in the great cabin
  frag_tide_the_chapel: { set: 'tidemark', order: 9, site: 'highmarch', floor: 1, via: 'chest' },
  frag_tide_the_voices: { set: 'tidemark', order: 10, site: 'highmarch', floor: 1, via: 'boss' },         // the Champion's, on the great bastion
  frag_tide_the_box: { set: 'tidemark', order: 11, site: 'highmarch', floor: 2, via: 'shrine' },
  frag_tide_take_the_grace: { set: 'tidemark', order: 12, site: 'highmarch', floor: 2, via: 'boss' },      // Lucan's, when he sits down (spared: battle.js `canticle`)
  // the Greenwood set (docs/greenwood-plan.md §4e, G6): eight, across the three band dungeons; the whole set finds the First
  // Barn (SET_REVEALS)
  frag_green_ford_tally: { set: 'greenwood', order: 1, site: 'hollin_ford_barn', floor: 1, via: 'chest' },
  frag_green_clerks_rule: { set: 'greenwood', order: 2, site: 'hollin_ford_barn', floor: 2, via: 'boss' },     // the Reeve's Clerk's
  frag_green_in_kind: { set: 'greenwood', order: 3, site: 'tally_house', floor: 1, via: 'chest' },
  frag_green_callers_words: { set: 'greenwood', order: 4, site: 'tally_house', floor: 1, via: 'shrine' },
  frag_green_one_bead: { set: 'greenwood', order: 5, site: 'tally_house', floor: 2, via: 'boss' },            // the Tally's
  frag_green_wardens_order: { set: 'greenwood', order: 6, site: 'root_granary', floor: 1, via: 'boss' },      // the Green Warden's
  frag_green_new_column: { set: 'greenwood', order: 7, site: 'root_granary', floor: 2, via: 'chest' },
  frag_green_little_ones: { set: 'greenwood', order: 8, site: 'root_granary', floor: 2, via: 'boss' },        // the Tithe-Reeve's
  // the Heights set (docs/heights-plan.md §4c, H4): eight, across the Heights' three band dungeons, two to a site and the last
  // two in the Glass Keep; the last, the Glass Legate's, is Aurelle's last letter (world doc §6). The whole set finds the
  // Hospice Charnel (SET_REVEALS)
  frag_heights_pilgrims_slip: { set: 'heights', order: 1, site: 'pilgrims_stair', floor: 1, via: 'shrine' },     // (the Wayside Shrine's)
  frag_heights_lip_rule: { set: 'heights', order: 2, site: 'pilgrims_stair', floor: 2, via: 'boss' },           // Deacon Sumner's
  frag_heights_under_the_lip: { set: 'heights', order: 3, site: 'soulcracks', floor: 1, via: 'chest' },          // (the Pilgrims' Rest's)
  frag_heights_pull_up_the_rope: { set: 'heights', order: 4, site: 'soulcracks', floor: 2, via: 'boss' },        // Prior Gervase's
  frag_heights_watch_book: { set: 'heights', order: 5, site: 'praetory', floor: 1, via: 'chest' },
  frag_heights_chain_plate: { set: 'heights', order: 6, site: 'praetory', floor: 1, via: 'boss' },               // the guard-lamp's
  frag_heights_to_my_legate: { set: 'heights', order: 7, site: 'praetory', floor: 2, via: 'chest' },             // (the Empress's Study's)
  frag_heights_let_them: { set: 'heights', order: 8, site: 'praetory', floor: 2, via: 'boss' },                  // the Glass Legate's letter-case: Aurelle's letter
};
/** a whole set reveals its hidden site (sites.js; world doc §7) */
export const SET_REVEALS = { vale: 'ninth_milestone', fens: 'reedholm_undercroft', reach: 'ninth_vault', tidemark: 'sisters_cabin', greenwood: 'first_barn', heights: 'hospice_charnel' };
/** the fragments of each set, in reading order */
export const SETS = /** @type {Record<string, string[]>} */ ({});
for (const [id, f] of Object.entries(FRAGMENTS)) (SETS[f.set] ||= []).push(id);
for (const k of Object.keys(SETS)) SETS[k].sort((a, b) => FRAGMENTS[a].order - FRAGMENTS[b].order);
export const HALL_WAVES = 3, LORE_SHARE = 0.05;   // (GDD §9 v1.39: a fragment is 5 % of a level, each finder's own; it was 20 XP × the hero's level)
const hashId = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };

/** where a fragment lies on this world, if this is its floor: { via, key?, boss? } (key = 'x,y' of its
 * chest or shrine) or null @param {number} seed @param {string} id @param {any} world
 * @param {Record<string, number>} [bosses] state.bosses: a story boss who already fell left his in the hall */
export function holderOf(seed, id, world, bosses = {}) {
  const f = FRAGMENTS[id];
  if (!f || world.kind !== 'dungeon' || (world.site || 'barrows') !== f.site || (world.depth || 0) + 1 !== f.floor) return null;
  if (f.via === 'hall') return { via: 'hall' };
  if (f.via === 'boss') { const b = bossAt(f.site, f.floor - 1); return b && !(BOSSES[b].once && bosses[b]) ? { via: 'boss', boss: b } : { via: 'hall' }; }
  const keys = [...world.props].filter(([, v]) => v === f.via).map(([k]) => k).sort();
  if (!keys.length) return { via: 'hall' };                        // (no such holder on this floor: it waits in the hall)
  const rng = mulberry32(streamSeed(seed ^ hashId(id), STREAM.LORE));
  return { via: f.via, key: keys[Math.floor(rng() * keys.length)] };
}

/** @param {{ state: any, bus: any, getWorld: () => any, seed: number }} o */
export function createLore({ state, bus, getWorld, seed }) {
  if (!state.fragments) state.fragments = [];
  let hallWaves = 0;                                                 // waves held in this floor's hall, this visit (runtime)
  const has = (id) => state.fragments.includes(id);
  function found(id) {
    if (has(id)) return;
    state.fragments.push(id);
    const f = FRAGMENTS[id], h = state.party[0], edge = ORIGIN_EDGE[h.origin]?.kind === 'loreXp' ? ORIGIN_EDGE[h.origin].value : 0;
    const xpOf = (m) => levelShare(m.level, LORE_SHARE * (1 + edge)), xp = xpOf(h), lv = (m) => bus.emit('levelUp', { id: m.id, name: m.name, level: m.level });
    for (const m of state.party) if (!m.fallen) gainXp(m, xpOf(m), lv);
    const got = SETS[f.set].filter(has).length;
    bus.emit('fragmentFound', { id, set: f.set, order: f.order, found: got, of: SETS[f.set].length, xp });
    bus.emit('partyChanged', state.party);
    if (got === SETS[f.set].length) bus.emit('setComplete', { set: f.set });
  }
  const unfound = () => Object.keys(FRAGMENTS).filter((id) => !has(id));
  const read = (kind) => (e) => {
    const w = getWorld(), key = `${e.tx},${e.ty}`;
    for (const id of unfound()) { const h = holderOf(seed, id, w, state.bosses); if (h && h.key === key && h.via === kind) found(id); }
  };
  bus.on('looted', (e) => { if (e.kind === 'chest') read('chest')(e); });
  bus.on('shrineTouched', read('shrine'));             // a shrine's words are read at a touch, used or kept for later (core.js)
  bus.on('battle', (e) => { if (e.on) hallWaves = 0; });
  bus.on('wave', (e) => {
    if (!e.cleared) return;
    const w = getWorld(), L = w.level; if (!modeOfWorld(w).story || !L || !L.descentRoom || e.room !== L.descentRoom.id) return;
    hallWaves++;
    for (const id of unfound()) { const h = holderOf(seed, id, w, state.bosses); if (h && h.via === 'hall' && hallWaves >= HALL_WAVES) found(id); }
  });
  // a boss down on his floor: what he carried (his count is already up, so this asks the table, not holderOf)
  bus.on('bossDown', (e) => {
    const w = getWorld(); if (e.raid) return;                // (a raid's boss isn't the story's: raid.js)
    for (const id of unfound()) { const f = FRAGMENTS[id]; if (f.via === 'boss' && (w.site || 'barrows') === f.site && (w.depth || 0) + 1 === f.floor && bossAt(f.site, f.floor - 1) === e.id) found(id); }
  });
  /** what Ink may read: frag_<id> (0 / 1) and frag_<set>_count */
  function varsFor() {
    /** @type {Record<string, number>} */
    const v = {};
    for (const id of Object.keys(FRAGMENTS)) v[id] = has(id) ? 1 : 0;
    for (const [set, ids] of Object.entries(SETS)) v[`frag_${set}_count`] = ids.filter(has).length;
    return v;
  }
  const snapshot = () => ({ fragments: state.fragments.slice() });
  function restore(data) {
    state.fragments = [];                                            // v9 and older: none yet
    for (const id of Array.isArray(data?.fragments) ? data.fragments : []) if (FRAGMENTS[id] && !has(id)) state.fragments.push(id);
  }
  return { varsFor, snapshot, restore, has, holder: (/** @type {string} */ id) => holderOf(seed, id, getWorld(), state.bosses) };
}
