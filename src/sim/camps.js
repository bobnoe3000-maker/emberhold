// @ts-check
// camps.js — spawn points on the overland (GDD §10.3, v1.63; the owner, 2026-11-10: "a MVP of some overlap NPC spawn
// points that each map should have"). A land's map has small fights of its own between its town and its dungeons:
//   · a CAMP: a band at a fire, seen before it sees you (idle at its posts while it's full);
//   · a NEST: a burrow, its foes out at the hole while it's full (v1.67: the owner, "the rat nest should have already
//     pre-spawned rats out, like the goblin camp - so its obvious where it is"), on the party when it comes near;
// Each fights its band in an ARENA round it (battle.js fights it the way it fights a dungeon room: walk out and it's
// off, the band back whole). Cleared, it stands empty for its RESPAWN (sim seconds), then fills again, the next band
// coming on as a room's next wave does if the party is still in the arena; one fill
// in ELITE_EVERY has an elite in it. When each is next full is durable: state.camps[id] = { at, n } (save v37), at the
// sim time it fills, n how many times it has been cleared (the elite's draw and the quests count from it).
// Pure data and pure functions: positions in the overland's tiles (outdoor.js), the band's kinds battle.js ENEMIES'.
// Deterministic: a fill's elite and a nest's count are drawn from (seed, camp, n), nothing else.

import { mulberry32, streamSeed } from './rng.js';
import { hypot } from './detmath.js';

/**
 * @typedef {{ id: string, region: string, kind: 'camp' | 'nest' | 'stand', name: string, x: number, y: number, reach: number,
 *   arena: number, level: number, family: string, band: string[], min?: number, elite: number, respawn: number,
 *   posts?: [number, number][], face?: [number, number], hole?: [number, number], dress?: [string, number, number][], ring?: string,
 *   stand?: { waves: number, quest: string, flag: string, from: [number, number], allies: string[] }, meets?: boolean, boss?: string,
 *   over?: number, tough?: [number, number], ramp?: [number, number], gear?: [number, number], again?: string[], callAt?: number }} Camp
 */
// (the owner, 2026-11-10: "increase the chase radius, I have to get right on top, and respawn should be half as fast as
// in the dungeons. Same radius and respawn rate change for the rat nest": reach 7 → 12 and 5 → 10, the arenas with them;
// a band back RESPAWN after it falls, twice a dungeon room's 4 s lull between waves (battle.js LULL), whether the party
// waits in the arena, as in a room, or walks off and comes back)
export const RESPAWN = 8;
/** the reach of each land's spawn points but the Spit's and the burrow's own (v1.68: "similar wider aggro/chase radius"; v1.69,
 * the owner, 2026-11-11: "Reduce the overland aggro radius for the rats, goblins and other NPCs by 20%": every reach 0.8 of
 * what it was, to the tile, 26 → 21; each arena, the leash, 4 past it as before) */
export const REACH_WIDE = 21;
/** (a PROTOTYPE) the Lampdream's spawn points: a village's lawn, not a land's wilds, so a small reach (its lane runs
 *  through all of it); the dread at the middle, its Sleepers either side and a step toward the lane; the Last Word back
 *  a minute after it falls (the others a spawn point's RESPAWN) */
const DREAM_REACH = 6, DREAM_BOSS_BACK = 60;
/** (round 6: "level 59 fights were easy") the dream two levels over its dreamer, and each foe in it tougher (`tough`: [health ×, blows ×]) */
const DREAM_OVER = 2;
/** @type {[number, number][]} */
const DREAM_POSTS = [[0, 0], [-1.8, 1.2], [1.8, 1.2]];
/** every land's spawn points (each region's overland, outdoor.js; the Vale's two: GDD §10.3, world doc §3.1 v1.39)
 * @type {Camp[]} */
export const CAMPS = [
  // the Spit: three of Old Skarn's stragglers round a fire at the Vale's far east, just off the east road, Col's cow
  // dead by it (the owner, 2026-11-11: "move the goblin camp too the far east side of the map just off the road",
  // "triple the agro radius of the goblin camp": 194 tiles from Thornwick's gate, 6 north of the road, so the camera,
  // from the south-east, sees it across the road; they see you from 29 tiles (36, less a fifth: v1.69), 12 before. First on the river above the
  // bridge (75 out), then past the crossroads (112)). Posts round the fire (offsets from x, y), each facing it.
  { id: 'vale_spit', region: 'vale', kind: 'camp', name: 'The Spit', x: 246, y: 142, reach: 29, arena: 33, level: 2,
    family: 'gobs', band: ['gob', 'gob', 'gob'], elite: 0.25, respawn: RESPAWN, posts: [[-2.2, 0.9], [2.1, 1.1], [0.3, -2.3]], face: [0, 0],
    // (its dressing, outdoor.js dressCamps: the fire in the middle, Col's cow dead beside it, a tent of somebody's sacking, what
    // fell off the carts, the bones of the last one; the owner: "it can be a dead cow, next to the fire")
    dress: [['cookfire', 0, 0], ['carcass', 3.2, -2.6], ['tent', -4.2, -3.6], ['sacks', 4.6, 2.4], ['crates', 5.2, 0.2], ['bones', -1.4, 3.6]] },
  // the ditch burrow: grave rats in Thornwick's palisade bank under the south wall's west corner tower, where the midden
  // goes over the wheat; one or two come out of the hole at whoever passes. (Here: the camera looks from the south-east,
  // and by the north and west walls the town stood in front of the fight, by the south wall's middle a grove; the east
  // wall is the compass's way in from the barrows, and the rats stopped every walk to town: level-design-rules.md §1.1)
  { id: 'vale_ditch', region: 'vale', kind: 'nest', name: 'The ditch burrow', x: 23, y: 177, reach: 14, arena: 18, level: 1,
    family: 'vermin', band: ['rat', 'rat'], min: 1, elite: 0.25, respawn: RESPAWN, hole: [0, 1.2], dress: [['burrow', 0, 0], ['bones', 2.2, 1.6]] },
  // ── the rest of each land's (GDD §10.3 v1.68; the owner, 2026-11-11: "each region or overworld map should also have 3
  // or 4 NPC spawn locations … with appropriate site dressing and appropriate NPC difficulty just like the 3 or so
  // dungeons per map … also ensure similar wider aggro/chase radius"). One at each of the land's bands, by the dungeon of
  // that band, well off every road (more than REACH_WIDE from any: a higher band's mustn't ambush a lower band's walk to its
// dungeon, as the first tries did), so each is a fight you choose, as a dungeon is; each sees you from REACH_WIDE, its
// arena 4 past it; none reaches a way in or out, or where anyone arrives.
  // the Redhand picket: three of Garrow's men camped on the hill east of the keep under a red banner, watching the old
  // road (the Keep's band, 4–6: level 5)
  { id: 'vale_picket', region: 'vale', kind: 'camp', name: "Garrow's picket", x: 202, y: 54, reach: REACH_WIDE, arena: REACH_WIDE + 4, level: 5,
    family: 'redhand', band: ['cutthroat', 'crossbow', 'brute'], elite: 0.25, respawn: RESPAWN, posts: [[-2.4, 0.6], [2.2, 1.2], [0.2, -2.4]], face: [0, 0],
    dress: [['cookfire', 0, 0], ['tent', -4.4, -3.4], ['banner', 3.4, -3.8], ['rack', 4.6, 1.8], ['barrels', -4.2, 2.8], ['crates', 5.2, -1.2], ['bedroll', -1.6, 3.8]] },
  // the old picket: Ashbound of the Third Legion still standing a picket at the river's southern bend, where the legion's
  // last picket fell, their standard in the ground ("Standing order 14: the Third Legion holds the Wickham road until
  // relieved"; the Chapel's band, 7–9: level 8)
  { id: 'vale_oldpicket', region: 'vale', kind: 'camp', name: 'The old picket', x: 118, y: 234, reach: REACH_WIDE, arena: REACH_WIDE + 4, level: 8,
    family: 'ashbound', band: ['warrior', 'minion', 'rogue'], elite: 0.25, respawn: RESPAWN, posts: [[-2.4, 0.4], [2.4, 0.6], [0, -2.6]], face: [0, 0],
    dress: [['standard', 0, -0.4], ['bones', -3.6, 2.4], ['bones', 3.2, 3.4], ['spoil', -4.4, -2.2], ['brokenpillar', 4.6, -2.6], ['rack', -1.4, -4.4], ['boulder', 5.4, 1.6]] },
  // the Fens' (10–18): the spinner beds, giant spiders in the reeds south-west of the Canal Locks (the Mound's band,
  // 10–12: level 11); the old stones, stone golems among standing stones north-east of Saltmere (the Locks' band, 13–15:
  // level 14); the drowned graves, graveyard wraiths over the binding clergy's sunk graves east of the Abbey, toward
  // Reedholm (the Abbey's band, 16–18: level 17)
  { id: 'fens_spinners', region: 'fens', kind: 'nest', name: 'The spinner beds', x: 60, y: 166, reach: REACH_WIDE, arena: REACH_WIDE + 4, level: 11,
    family: 'cellar', band: ['spider', 'spinner', 'spider'], min: 2, elite: 0.25, respawn: RESPAWN, hole: [0, 1.2],
    dress: [['reeds', -3.2, -2.4], ['reeds', 3.6, -1.6], ['reeds', -4.2, 2.6], ['boat', 4.4, 3.2], ['bound', -1.8, -4.2], ['bones', 2.4, 4.2], ['bones', -3.6, 0.4]] },
  { id: 'fens_stones', region: 'fens', kind: 'camp', name: 'The old stones', x: 200, y: 40,   // (the Fens' north-east, its clearing dry and open: outdoor.js FENS.stones, STONES_CLEAR; it stood at 126, 80 among meres and carr until 2026-11-15)
    reach: REACH_WIDE, arena: REACH_WIDE + 4, level: 14,
    family: 'golems', band: ['golem', 'golem'], elite: 0.25, respawn: RESPAWN, posts: [[-2.4, 0.4], [2.4, 0.4]], face: [0, 0],
    dress: [['pillar', -4.4, -3.2], ['pillar', 4.2, -3.6], ['brokenpillar', -5.2, 2.2], ['pillar', 4.8, 2.8], ['brokenpillar', 0.4, -5.2], ['boulder', -1.6, 4.6], ['boulder', 2.2, 5.0]] },
  { id: 'fens_graves', region: 'fens', kind: 'camp', name: 'The drowned graves', x: 204, y: 168, reach: REACH_WIDE, arena: REACH_WIDE + 4, level: 17,
    family: 'wraiths', band: ['wraith', 'wraith', 'wraith'], elite: 0.25, respawn: RESPAWN, posts: [[-2.6, 0.4], [2.6, 0.6], [0, -2.8]], face: [0, 0],
    dress: [['saint', 0, -4.6], ['urns', -4.4, -2.4], ['candles', -3.0, 3.2], ['brokenpillar', 4.6, -2.0], ['urns', 4.2, 3.0], ['bones', -1.2, 4.4], ['candles', 2.0, -4.4]] },
  // the Reach's (19–30, v1.126; docs/reach-plan.md): the cinder hounds' den in the old spoil west of Ashgate's wall (the
  // Cold Seam's band, 19–21: level 20); the renegades' camp in the black slag hills, men who walked off the shift and
  // didn't stop (the Yards' band, 22–24: level 23); the haulers' road, bound haulers still pulling their carts on the old
  // south road past the Ashwater's bend, toward a furnace that's cold (the Forgehall's band, 25–27: level 26; by the river
  // first, where the walk in met the water and the fight never started); the Vault's mouth, furnace-priests keeping the
  // way down to Furnace Nine, where it burns again at half past the hour once it's broken (the Cinderworks' band, 28–30:
  // level 29; ring.js FURNACE: on the furnace yard west of the Vault's ruin, its track's end, the one camp a road comes to,
  // as nobody walks that track but to it; under the Cinderworks' stacks first, where its arena was 70 % open ground; at
  // 148, 12 the map's top edge cut its yard in half)
  { id: 'reach_den', region: 'reach', kind: 'nest', name: "The hounds' den", x: 86, y: 158, reach: REACH_WIDE, arena: REACH_WIDE + 4, level: 20,
    family: 'works', band: ['cinderhound', 'cinderhound', 'cinderhound'], min: 2, elite: 0.25, respawn: RESPAWN, hole: [0, 1.2],
    dress: [['burrow', 0, 0], ['bones', 2.4, 1.8], ['bones', -3.2, -1.4], ['spoil', 4.2, -2.6], ['boulder', -4.4, 2.8], ['spoil', -2.2, -4.2]] },
  { id: 'reach_renegades', region: 'reach', kind: 'camp', name: "The renegades' camp", x: 100, y: 32, reach: REACH_WIDE, arena: REACH_WIDE + 4, level: 23,
    family: 'yards', band: ['renegade', 'renegade', 'renegade'], elite: 0.25, respawn: RESPAWN, posts: [[-2.4, 0.6], [2.2, 1.0], [0.2, -2.4]], face: [0, 0],
    dress: [['cookfire', 0, 0], ['tent', -4.4, -3.4], ['bedroll', -1.6, 3.8], ['sacks', 4.6, 2.2], ['rack', 4.4, -2.4], ['boulder', -5.0, 1.8]] },
  { id: 'reach_haulers', region: 'reach', kind: 'camp', name: "The haulers' road", x: 180, y: 212, reach: REACH_WIDE, arena: REACH_WIDE + 4, level: 26,
    family: 'pithead', band: ['hauler', 'hauler', 'hauler'], elite: 0.25, respawn: RESPAWN, posts: [[-2.6, 0.4], [2.6, 0.4], [0, -2.6]], face: [0, 0],
    dress: [['cart', 0, 0], ['cart', -4.2, -3.0], ['chains', 3.8, -3.2], ['spoil', 4.6, 2.6], ['crates', -4.4, 2.6], ['bones', 1.4, 4.2]] },
  { id: 'reach_mouth', region: 'reach', kind: 'camp', name: "The Vault's mouth", x: 150, y: 22, reach: REACH_WIDE, arena: REACH_WIDE + 4, level: 29,
    family: 'works', band: ['furnacepriest', 'cinderhound', 'furnacepriest'], elite: 0.25, respawn: RESPAWN, posts: [[-2.4, 0.6], [2.2, 1.0], [0.2, -2.4]], face: [0, 0],
    ring: 'furnace_nine',   // (Furnace Nine's ground, ring.js FURNACE: at half past, once it's broken, it burns here in their place)
    dress: [['brazier', -4.2, -2.6], ['brazier', 4.4, -2.8], ['chains', 5.0, 1.8], ['bones', -4.8, 2.2], ['spoil', 3.6, 4.6], ['urns', -3.0, -4.6]] },
  // (v1.147) the head of the Pilgrims' Stair under the Lip: the pilgrims who climbed after him and stopped where he did,
  // frozen where they knelt (the Ashbound's), and at half past the First Pilgrim himself (ring.js PILGRIM). A land you
  // walk since v1.148, once Act III is done
  // (v1.148: the Heights open) three more, a land's three or four (v1.68), each a stretch of its band and of its canon
  // (world doc §3.6): the Soulcracks' dead, out of the splits the Fall left; the Praetory's bound guard at their posts;
  // the Glass Keep's golems of crater glass at its gate. Placed on open ground off the tracks, each arena clear of the
  // others' (test/heights-open.test.mjs)
  { id: 'heights_cracks', region: 'heights', kind: 'camp', name: 'The Soulcracks', x: 186, y: 172, reach: REACH_WIDE, arena: REACH_WIDE + 4, level: 64,
    family: 'wraiths', band: ['wraith', 'wraith', 'wraith'], elite: 0.25, respawn: RESPAWN, posts: [[-2.4, 0.6], [2.4, 0.6], [0, -2.4]], face: [0, 0],
    dress: [['bones', -3.8, 2.4], ['urns', 3.6, -2.8], ['bones', 4.4, 2.6], ['boulder', -4.6, -2.6]] },
  { id: 'heights_praetory', region: 'heights', kind: 'camp', name: "The Praetory's watch", x: 220, y: 122, reach: REACH_WIDE, arena: REACH_WIDE + 4, level: 67,
    family: 'ashbound', band: ['warrior', 'warrior', 'rogue'], elite: 0.3, respawn: RESPAWN, posts: [[-2.6, 0.4], [2.6, 0.4], [0, -2.6]], face: [0, 0],
    dress: [['brazier', -4.2, -2.6], ['brazier', 4.4, -2.8], ['chains', 4.8, 2.0], ['bones', -4.4, 2.6]] },
  { id: 'heights_glass', region: 'heights', kind: 'camp', name: "The Glass Keep's gate", x: 214, y: 52, reach: REACH_WIDE, arena: REACH_WIDE + 4, level: 70,
    family: 'golems', band: ['golem', 'golem'], elite: 0.2, respawn: RESPAWN, posts: [[-2.8, 0.4], [2.8, 0.4]], face: [0, 0],
    dress: [['boulder', -4.6, 2.2], ['boulder', 4.4, -2.8], ['bones', 3.8, 3.2], ['boulder', -3.6, -3.8]] },
  { id: 'heights_lip', region: 'heights', kind: 'camp', name: 'The head of the Stair', x: 158, y: 112, reach: REACH_WIDE, arena: REACH_WIDE + 4, level: 72,
    family: 'ashbound', band: ['warrior', 'mage', 'warrior'], elite: 0.25, respawn: RESPAWN, posts: [[-2.4, 0.6], [2.4, 0.6], [0, -2.4]], face: [0, 0],
    ring: 'first_pilgrim',
    dress: [['bones', -4.4, 2.0], ['urns', -5.4, -0.8], ['bones', -2.6, 4.2], ['urns', -3.6, -3.8]] },   // (west of the Stair's track: it runs up through the east side)
  // (H2, docs/heights-plan.md §3–§4) the Cult's camp in the Frozen Hospice's yard: its zealots and an inner priest round
  // the vessel's dray, out past the court's east wall where the carts stood (HEIGHTS.hospice; clear of the Stair's door,
  // the arrivals and the Soulcracks' arena), at the Stair's band's foot, 61. The Frozen Hospice's camp (quests.js)
  { id: 'hospice_yard', region: 'heights', kind: 'camp', name: "The Hospice's yard", x: 194, y: 226, reach: REACH_WIDE, arena: REACH_WIDE + 4, level: 61,
    family: 'upper', band: ['zealot', 'inner_priest', 'zealot'], elite: 0.25, respawn: RESPAWN, posts: [[-2.4, 0.6], [2.4, 0.6], [0, -2.4]], face: [0, 0],
    dress: [['cart', 0, 2.6], ['cookfire', 0, 0], ['crates', 4.4, -2.6], ['sacks', -4.2, -2.4]] },
  // (v1.156, docs/tidemark-plan.md step 7) the Tidemark's four, one at each band and the Mole's two: wreckers stripping a
  // wreck on the beach south-west of Gullwick, the drowned up out of the salt marsh by the pans, Highmarch's outriders'
  // kennels in the fields off its road, its siege lines under the south wall. Each off every road by more than its reach,
  // its arena clear of the others' and of Brine Cross's stand (test/camps.test.mjs)
  { id: 'tide_wreckers', region: 'tidemark', kind: 'camp', name: "The wreckers' beach", x: 161.5, y: 246.5, reach: REACH_WIDE, arena: REACH_WIDE + 4, level: 31,
    family: 'wharf', band: ['corsair', 'sailor', 'corsair'], elite: 0.25, respawn: RESPAWN, posts: [[-2.4, 0.6], [2.4, 0.6], [0, -2.4]], face: [0, 0],
    ring: 'the_grace',   // (v1.157: at the top of the hour the tide brings the Grace in off this beach, ring.js GRACE)
    dress: [['cookfire', 0, 0], ['crates', -4.4, -2.6], ['sacks', 4.4, -2.8], ['chains', 4.6, 2.4], ['bones', -4.2, 2.8]] },
  { id: 'tide_marsh', region: 'tidemark', kind: 'camp', name: 'The salt marsh', x: 132.5, y: 38.5, reach: REACH_WIDE, arena: REACH_WIDE + 4, level: 35,
    family: 'mole', band: ['drowned', 'sailor', 'drowned'], elite: 0.25, respawn: RESPAWN, posts: [[-2.4, 0.6], [2.4, 0.6], [0, -2.4]], face: [0, 0],
    dress: [['bones', -4.2, 2.4], ['chains', 4.4, -2.6], ['bones', 4.2, 2.8], ['urns', -4.4, -2.8]] },
  { id: 'tide_kennels', region: 'tidemark', kind: 'camp', name: "The outriders' kennels", x: 78.5, y: 122.5, reach: REACH_WIDE, arena: REACH_WIDE + 4, level: 39,
    family: 'siege', band: ['warhound', 'crossbow', 'warhound'], elite: 0.25, respawn: RESPAWN, posts: [[-2.4, 0.6], [2.4, 0.6], [0, -2.4]], face: [0, 0],
    dress: [['cookfire', 0, 0], ['tent', -4.6, -3.4], ['chains', 4.4, -2.8], ['bones', 4.4, 2.6], ['crates', -4.4, 2.6]] },
  { id: 'tide_siege', region: 'tidemark', kind: 'camp', name: 'The siege lines', x: 65.5, y: 72.5, reach: REACH_WIDE, arena: REACH_WIDE + 4, level: 43,
    family: 'siege', band: ['engineer', 'legionary', 'engineer'], elite: 0.3, respawn: RESPAWN, posts: [[-2.4, 0.6], [2.4, 0.6], [0, -2.4]], face: [0, 0],
    dress: [['brazier', -4.2, -2.6], ['brazier', 4.4, -2.8], ['cart', 4.6, 2.4], ['spoil', -4.4, 2.6], ['crates', 0.4, 4.4]] },
  // (v1.167, docs/greenwood-plan.md §4a) the Greenwood's first: the Charcoal Clearing south of the Tithe Road (outdoor.js
  // GREENWOOD.clearing), where the Cult's carts are loaded with the clans' charcoal, its carters (the Redhand who drive
  // them) and a buyer at their fire among the carts and the kilns' woodpile (Hollin Ford Barn's band: level 48). Charcoal
  // and Coin's camp (quests.js), Nan Ruddock up its track once Arrears is done (npcs.js `afield`)
  { id: 'charcoal_carts', region: 'greenwood', kind: 'camp', name: 'The Charcoal Clearing', x: 150.5, y: 216.5, reach: REACH_WIDE, arena: REACH_WIDE + 4, level: 48,
    family: 'ford', band: ['carter', 'buyer', 'carter'], elite: 0.25, respawn: RESPAWN, posts: [[-2.4, 0.6], [2.4, 0.6], [0, -2.4]], face: [0, 0],
    ring: 'the_unpaid',   // (G7: at a quarter past, once Paid in Full is done, the Unpaid stands up out of the carts' loads here, ring.js UNPAID)
    dress: [['cookfire', 0, 0], ['sacks', -1.6, 3.8], ['crates', 4.6, -1.4], ['barrels', -4.4, 1.6]] },
  // (G6, docs/greenwood-plan.md §4e) the rest of the Greenwood's, one at each band: the wood's wolves north of the ford
  // (Hollin Ford Barn's band, 46), the boars' wallow in the glades west of the Tally-House (52), and the thorn-wardens in
  // the wood off the Thornway, the reeves' door-wardens grown over (57). Each well off the roads (by more than its reach)
  // and kept clear of the wood's trees (outdoor.js buildGreenwood keepOut)
  { id: 'gw_wolves', region: 'greenwood', kind: 'camp', name: 'The wolf run', x: 214.5, y: 118.5, reach: REACH_WIDE, arena: REACH_WIDE + 4, level: 46,
    family: 'ford', band: ['wolf', 'wolf', 'wolf'], elite: 0.25, respawn: RESPAWN, posts: [[-2.4, 0.6], [2.4, 0.6], [0, -2.4]], face: [0, 0],
    dress: [['carcass', 3.2, -2.6], ['bones', -3.6, 2.4], ['boulder', -4.6, -2.8]] },
  { id: 'gw_boars', region: 'greenwood', kind: 'camp', name: 'The wallow', x: 96.5, y: 174.5, reach: REACH_WIDE, arena: REACH_WIDE + 4, level: 52,
    family: 'thornway', band: ['boar', 'boar', 'boar'], elite: 0.25, respawn: RESPAWN, posts: [[-2.4, 0.6], [2.4, 0.6], [0, -2.4]], face: [0, 0],
    dress: [['spoil', 3.8, -2.6], ['bones', -3.8, 2.6], ['spoil', -4.4, -2.4]] },
  { id: 'gw_thorns', region: 'greenwood', kind: 'camp', name: 'The Thornway', x: 62.5, y: 98.5, reach: REACH_WIDE, arena: REACH_WIDE + 4, level: 57,
    family: 'thornway', band: ['thornwarden', 'wolf', 'thornwarden'], elite: 0.3, respawn: RESPAWN, posts: [[-2.4, 0.6], [2.4, 0.6], [0, -2.4]], face: [0, 0],
    dress: [['bones', -4.2, 2.4], ['urns', 4.4, -2.6], ['boulder', 4.6, 2.8]] },
  // ── a STAND (v1.151 step 5, docs/tidemark-plan.md's build sheet): a held position, not a spawn point. Up only while its
  // chapter is in hand and its flag isn't set; its waves come in from `from` (an offset: the road east), a room's wave at
  // its level a step tougher each time, an elite every fourth, until `waves` have fallen; `allies` (classes) stand with the
  // company (battle.js startCamp, rivals.js makeCompany). Held, the flag is set and it never comes up again. Brine Cross:
  // the bridge's east barricade on the Highmarch road, the drowned fleet's crews marching on it, the League holding it,
  // Old Gannet's lamp broken on it at the end (world doc §3.7).
  { id: 'brine_cross', region: 'tidemark', kind: 'stand', name: 'The east barricade', x: 72, y: 172, reach: 8, arena: 12, level: 40,
    family: 'drowned_fleet', band: ['sailor', 'drowned', 'sailor'], elite: 0, respawn: RESPAWN, posts: [[7, -2], [8, 0.4], [7, 2.6]], face: [-10, 0],
    stand: { waves: 8, quest: 'ch4_brine_cross', flag: 'brine_held', from: [10, 0], allies: ['fighter', 'rogue', 'cleric'] } },
  // (G4, docs/greenwood-plan.md §4c) the Antler Stones: the clans' moot, broken up by the Cult's carters and the
  // thorn-wardens coming up the track from the east (family `moot`, battle.js), the Antlers holding the stones with the
  // company (a fighter, a rogue and a healer: rivals.js makeCompany's balanced three); The Moot of Antlers' stand, then Thane Ivo up the track
  { id: 'antler_moot', region: 'greenwood', kind: 'stand', name: 'The Antler Stones', x: 70.5, y: 40.5, reach: 8, arena: 12, level: 51,
    family: 'moot', band: ['carter', 'thornwarden', 'carter'], elite: 0, respawn: RESPAWN, posts: [[7, -2], [8, 0.4], [7, 2.6]], face: [-10, 0],
    stand: { waves: 8, quest: 'ch5_moot_of_antlers', flag: 'moot_held', from: [10, 0], allies: ['fighter', 'rogue', 'cleric'] } },
  // ── (a PROTOTYPE, docs/dream-region-proposal.md §7) the Lampdream's: its dreads as fights on Stillhome, each where its
  // figure stood, a dread and the Sleepers it keeps, idle at their posts facing the lane until you come near (the owner,
  // 2026-12-19: "make them real fights on Stillhome"). `meets`: the dream meets the dreamer, its level the visiting hero's
  // (campLevel), so any company finds a fair fight in it, a fresh hero or a company of 59. Each well off the lane and the
  // orchard path (its reach clear of both; test/dream.test.mjs), its arena clear of the others', and nothing tall down-screen of it (south or east: the camera's side) to stand between
  // the camera and its fight. The Last Word on the
  // green's north-east edge, its fight a boss's (`boss`: battle.js spawnCamp, its tell, its lane, its Sleepers rising), back a
  // while after it falls. On the dream land alone: no other land's spawn points or generation change.
  { id: 'dream_wickwife', region: 'dream', kind: 'camp', name: 'The Wickwife', x: 82, y: 50, reach: DREAM_REACH, arena: DREAM_REACH + 4, level: 12, meets: true,
    over: DREAM_OVER, tough: [4, 0.8], again: ['sleeper', 'sleeper', 'sleeper'], family: 'dream', band: ['wickwife', 'sleeper', 'sleeper'], elite: 0, respawn: RESPAWN, posts: DREAM_POSTS, face: [0, 4] },
  { id: 'dream_sheeted', region: 'dream', kind: 'camp', name: 'The Sheeted', x: 30, y: 92, reach: DREAM_REACH, arena: DREAM_REACH + 4, level: 12, meets: true,
    over: DREAM_OVER, tough: [5, 1.45], again: ['sleeper', 'sleeper'], family: 'dream', band: ['sheeted', 'sleeper'], elite: 0, respawn: RESPAWN, posts: DREAM_POSTS, face: [0, 4] },
  { id: 'dream_hush', region: 'dream', kind: 'camp', name: 'The Hush', x: 50, y: 90, reach: DREAM_REACH, arena: DREAM_REACH + 4, level: 12, meets: true,
    over: DREAM_OVER, tough: [3.6, 0.72], again: ['sleeper', 'sleeper', 'sleeper'], family: 'dream', band: ['hush', 'sleeper', 'sleeper'], elite: 0, respawn: RESPAWN, posts: DREAM_POSTS, face: [0, 4] },
  { id: 'dream_opendoor', region: 'dream', kind: 'camp', name: 'The Open Door', x: 100, y: 98, reach: DREAM_REACH, arena: DREAM_REACH + 4, level: 12, meets: true,
    over: DREAM_OVER, tough: [5, 1.5], again: ['sleeper', 'sleeper'], family: 'dream', band: ['opendoor', 'sleeper'], elite: 0, respawn: RESPAWN, posts: DREAM_POSTS, face: [0, 4] },
  { id: 'dream_lastword', region: 'dream', kind: 'camp', name: 'The Last Word', x: 116, y: 80, reach: DREAM_REACH, arena: DREAM_REACH + 4, level: 12, meets: true, boss: 'the_last_word',
    over: 0, tough: [1.4, 1.4], ramp: [0.006, 0.0125], gear: [2.8, 0.2], family: 'dream', band: ['the_last_word', 'sleeper', 'sleeper'], elite: 0, respawn: DREAM_BOSS_BACK, posts: DREAM_POSTS, face: [0, 4] },
];
export const CAMP_BY = Object.fromEntries(CAMPS.map((c) => [c.id, c]));
/** a land's spawn points @param {string} region */
export const campsOf = (region) => CAMPS.filter((c) => c.region === region);
/** battle.js's room id for a spawn point (a dungeon's rooms count up from 0: these never meet them) @param {number} i */
export const CAMP_ROOM = (i) => 9000 + i;

/** the most a spawn point meeting its dreamer can be (the hero's level past it: this) */
const MEET_MAX = 99;
/** a spawn point's level: its own; one that `meets` its dreamer (the Lampdream's) the visiting hero's and its `over`, so
 *  any company finds a fight in it (deterministic: the hero's level, nothing else) @param {any} state @param {Camp} c */
export const campLevel = (state, c) => {
  if (!c.meets) return c.level;
  const lv = state && state.party && state.party[0] && state.party[0].level;
  return Number.isInteger(lv) && lv >= 1 ? Math.min(MEET_MAX, lv + (c.over || 0)) : c.level;
};
/** (a PROTOTYPE) a Lampdream camp's foes made tougher at a level: its `tough` [health ×, blows ×], each a little more past
 *  level 12 (`ramp`: [health, blows] a level, the camps' 0.2 % and 0.3 %, the Last Word's its own), and more for a company
 *  in better kit (`gear` × `g`, gearOf) (a strong company's kit and skills outgrow the dreads' plain scaling: at 59 the
 *  right party held them a third longer than at 12 with the same `tough`) @param {Camp} c @param {number} lv
 *  @param {number} [g] the company's kit, gearOf @returns {[number, number]} */
export const toughOf = (c, lv, g = 0) => { const t = c.tough || [1, 1], r = c.ramp || [0.002, 0.003], k = c.gear || GEAR_K, up = Math.max(0, lv - 12); return [t[0] * (1 + r[0] * up) * (1 + k[0] * g), t[1] * (1 + r[1] * up) * (1 + k[1] * g)]; };
/** how a company's worn kit runs past a plain kit at its level, 0 (common, never bettered) to 1: each worn piece its rarity
 *  (fine 1, rare and heirloom 2) and its smith's steps (four of them a rarity), over 4, the company's mean. The dream meets its dreamer's
 *  kit as well as its level (round 6: the owner's company of 58 in rare +5–9 held the dreads half as long as a party in
 *  plain kit) @param {any[]} party */
export function gearOf(party) {
  let n = 0, k = 0;
  for (const m of party || []) for (const it of Object.values((m && m.gear) || {})) { if (!it) continue; n++; k += Math.min(1, ((it.r === 'fine' ? 1 : it.r === 'rare' || it.r === 'heirloom' ? 2 : 0) + (Number.isFinite(it.up) ? it.up : 0) / 4) / 4); }
  return n ? k / n : 0;
}
/** a camp's health and blows × (1 + this × gearOf): its `gear`, else these */
const GEAR_K = [1.2, 0.8];
/** a spawn point's saved state (absent: full) @param {any} state @param {string} id */
export const campState = (state, id) => (state.camps && state.camps[id]) || { at: 0, n: 0 };
/** is it full (its band there to fight) at the sim's time? @param {any} state @param {Camp} c */
export const campUp = (state, c) => state.t >= campState(state, c.id).at && (!c.stand || standOn(state, c));
/** a stand's up: its chapter in hand (quests.js ACTIVE, 1), its flag not yet set @param {any} state @param {Camp} c */
export const standOn = (state, c) => !!c.stand && !(state.flags && state.flags[c.stand.flag]) && !!(state.quests && state.quests[c.stand.quest] && state.quests[c.stand.quest].st === 1);
/** this fill's band: its kinds, the elite (one in four fills, by the clear count) and a nest's one or two
 * @param {number} seed @param {Camp} c @param {number} n the times it has been cleared */
export function bandOf(seed, c, n) {
  const r = mulberry32(streamSeed(seed ^ (n * 2654435761 >>> 0), 0xca3b + c.id.length * 131 + c.x * 7 + c.y));
  const count = c.min ? c.min + Math.floor(r() * (c.band.length - c.min + 1)) : c.band.length;
  const elite = r() < c.elite;
  return { kinds: c.band.slice(0, count), elite };
}
/** where a band's foe i stands (a camp: its post round the fire; a nest: at the hole, a little apart) @param {Camp} c @param {number} i */
export function postOf(c, i) {
  if (c.posts) { const [dx, dy] = c.posts[i % c.posts.length]; return [c.x + dx, c.y + dy]; }
  const [hx, hy] = c.hole || [0, 0]; return [c.x + hx + (i ? 0.8 * (i % 2 ? 1 : -1) : 0), c.y + hy + 0.4 * i];
}
/** the spawn point whose arena holds (x, y) on this land, or null @param {Camp[]} list @param {number} x @param {number} y @param {'reach' | 'arena'} [by] */
export function campNear(list, x, y, by = 'arena') {
  for (let i = 0; i < list.length; i++) { const c = list[i]; if (hypot(x - c.x, y - c.y) <= c[by]) return { c, i }; }
  return null;
}
/** cleared now: empty until its respawn @param {any} state @param {Camp} c */
export function clearCamp(state, c) {
  const s = campState(state, c.id);
  (state.camps ||= {})[c.id] = { at: state.t + c.respawn, n: s.n + 1 };
}
/** the saved map, cleaned: only spawn points that exist, finite times @param {any} data */
export function campsFrom(data) {
  const out = {};
  for (const [k, v] of Object.entries(data || {})) if (CAMP_BY[k] && v && Number.isFinite(v.at) && Number.isInteger(v.n) && v.n >= 0) out[k] = { at: v.at, n: v.n };
  return out;
}
