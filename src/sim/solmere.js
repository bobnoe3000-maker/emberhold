// @ts-check
// solmere.js — Solmere, the city, as data (docs/solmere-plan.md; world doc §3.9 v1.89; the owner, 2026-12-02: "build the
// solmere capital city. It should be at least 3x the proposed size to fit other players. Services are at diff locations
// not central like the main regions"). The one place the city's lie is written down: its walls and gates, its quarters,
// its streets, every place's footprint and door, the signposts and the stand-ins' stations. The sim builds the city's
// world from it (outdoor.js buildCity, plan step C1), the renderer dresses it, the UI reads its names and walks, the
// tests hold it to the plan's rules (checkLayout), and tools/worldmap/solmere.mjs draws it (docs/img/towns/solmere-plan.jpg),
// so the drawing and the game can't drift apart.
//
// Pure data and pure functions: no imports, no clock, no chance, nothing from render, UI or the DOM (AGENTS.md rule 1).
// Map units are the sim's tiles: x east, y south, north up, the origin the scene's north-west corner (as every outdoor
// map: outdoor.js makeWorld). The camera looks from the south-east, so a door opens on its building's +x or +y face,
// onto the street east or south of it (level-design-rules §1).
//
// Ids are API (a save keeps the scene and the coach stop; the UI and content key on the rest): rename only with a
// migration.

/** the scene and its walls. walls: [x0, y0, x1, y1], 300 × 290 tiles (87,000 tiles², 3.09 × the proposal's 176 × 160) */
export const CITY = Object.freeze({
  id: 'solmere', name: 'Solmere', W: 380, H: 380, PAD: 30,
  walls: /** @type {[number, number, number, number]} */ ([40, 60, 340, 350]),
  speed: 8.8,          // the hero's tiles a second (core.js PLAYER_SPEED)
  bends: 1.15,         // the straight line to the streets' walk (the proposal §2.2's rule of thumb)
  reach: 6,            // tiles from a place's door within which its menu opens and its commands are taken (plan §4)
  proposal: 176 * 160, // the proposal's walled area, tiles²
  thornwick: 102 * 100,
});

/** where the coach sets you down and a Scroll-free arrival lands: the Basin's south-east rim, by the coach stand. Every
 *  walk time in the plan is from here */
export const ARRIVAL = Object.freeze({ x: 206, y: 222 });

/** the Dry Basin: the empire's great fountain at the crossing of the Via and the Cardo, solid (a stepped octagon people
 *  sit round); the square round it is flagged open ground (r: the Basin, plaza: the square's radius) */
export const BASIN = Object.freeze({ x: 196, y: 196, r: 10, plaza: 34 });

/** @typedef {'basin' | 'beacon' | 'palace' | 'mint' | 'canal' | 'archive' | 'aqueduct' | 'empty'} QuarterId */
/** the quarters, each one job (rects: [x0, y0, x1, y1], the plan's and the signposts' grouping; the empty quarters are
 *  scenery, shells and rubble behind closed lanes) */
export const QUARTERS = /** @type {const} */ ([
  { id: 'basin', name: 'the Basin', job: 'where companies meet: the Dry Basin, the Muster Yard, the coach', rects: [[150, 110, 250, 250]] },
  { id: 'beacon', name: 'the Beacon quarter', job: 'the Guild: the Lamphall under the Great Beacon, the Signal Office', rects: [[40, 60, 150, 150]] },
  { id: 'palace', name: 'the Palace quarter', job: 'lodging: the Palace Rooms; the breach and the Long Quay', rects: [[150, 60, 250, 110], [250, 60, 340, 150], [180, 10, 212, 60]] },
  { id: 'mint', name: 'the Mint', job: 'the smith and the money: the Mint Forge, the Exchange, the Old Treasury, the imperial arch', rects: [[250, 150, 340, 250]] },
  { id: 'canal', name: 'the Canal quarter', job: 'the shop: the Guild’s chandlery; the Canal Gate', rects: [[150, 250, 250, 350]] },
  { id: 'archive', name: 'the Archive quarter', job: 'the temple and the lore: the Grey Sisters’ Hospice, the Grand Archive; the Quarry Gate and the Bowl’s office', rects: [[40, 250, 150, 350]] },
  { id: 'aqueduct', name: 'the Aqueduct quarter', job: 'Aqueduct Street (held for crafting); the Tithe Gate; the Clans’ Close', rects: [[40, 150, 150, 250]] },
  { id: 'empty', name: 'the empty quarters', job: 'roofless shells and rubble behind closed lanes (the gangs’ side quests, later)', rects: [[250, 250, 340, 350]] },
]);

/** the streets: axis-aligned runs, w tiles wide, cut through by the grid. surface: flag (the empire's flagstones, weeds in
 *  the joints), deck (the quay's boards over the mud), dirt (the roads out). colonnade: broken columns along both sides
 *  (presentation only, never in the way) */
export const STREETS = /** @type {const} */ ([
  { id: 'via', name: 'the Via Lucerna', w: 10, surface: 'flag', colonnade: true, pts: [[196, 196], [340, 196]] },
  { id: 'aqueduct', name: 'Aqueduct Street', w: 8, surface: 'flag', pts: [[48, 196], [196, 196]] },
  { id: 'cardo', name: 'the Cardo', w: 8, surface: 'flag', pts: [[196, 60], [196, 350]] },
  // the empire's grid: unnamed streets every 40–54 tiles, wall to wall
  { id: 'n110', name: '', w: 6, surface: 'flag', pts: [[40, 110], [340, 110]] },
  { id: 'n150', name: '', w: 6, surface: 'flag', pts: [[40, 150], [340, 150]] },
  { id: 's250', name: '', w: 6, surface: 'flag', pts: [[40, 250], [340, 250]] },
  { id: 's300', name: '', w: 6, surface: 'flag', pts: [[40, 300], [340, 300]] },
  { id: 'w100', name: '', w: 6, surface: 'flag', pts: [[100, 60], [100, 350]] },
  { id: 'w150', name: '', w: 6, surface: 'flag', pts: [[150, 60], [150, 350]] },
  { id: 'e250', name: '', w: 6, surface: 'flag', pts: [[250, 60], [250, 350]] },
  { id: 'e300', name: '', w: 6, surface: 'flag', pts: [[300, 60], [300, 350]] },
  // out through the breach, the quay over the mud to Wenna Pike's punt
  { id: 'quay', name: 'the Long Quay', w: 4, surface: 'deck', pts: [[196, 60], [196, 18]] },
  // the roads out, each to its exit (GATES)
  { id: 'quarry_road', name: 'the Quarry road', w: 6, surface: 'dirt', pts: [[40, 250], [-20, 250]] },
  { id: 'tithe_road', name: 'the Tithe Road', w: 6, surface: 'dirt', pts: [[40, 150], [-20, 150]] },
  { id: 'shore_road', name: 'the shore road', w: 6, surface: 'dirt', pts: [[100, 60], [100, 38], [-20, 38]] },
  { id: 'brine_road', name: 'the Brine Cross road', w: 6, surface: 'dirt', pts: [[340, 196], [400, 196]] },
  { id: 'canal_road', name: 'the canal road', w: 6, surface: 'dirt', pts: [[196, 350], [196, 400]] },
]);

/** the gates, one a land, each where a street meets the wall. land: the overland it leads out to (its `solmere` arrival:
 *  outdoor.js), null for the breach (the quay) and the Canal Gate (shut). exit: the zone on the road out that takes you
 *  through ([x0, y0, x1, y1], 12–20 tiles outside). inside: where you arrive coming in by it. shut: the line when its land
 *  isn't open (a draft for the Script Desk) */
export const GATES = /** @type {const} */ ([
  { id: 'quarry_gate', name: 'the Quarry Gate', side: 'w', x: 40, y: 250, land: 'reach', inside: [52, 250], exit: [16, 244, 24, 256], road: 'west, the Quarry road to Ashgate and the Bowl',
    shut: null },
  { id: 'tithe_gate', name: 'the Tithe Gate', side: 'w', x: 40, y: 150, land: 'greenwood', inside: [52, 150], exit: [16, 144, 24, 156], road: 'west, the Tithe Road to the Greenwood',
    shut: 'The Tithe Road runs west into the clans’ woods. Not open to you yet.' },
  { id: 'sol_gate', name: 'the Sol Gate', side: 'n', x: 100, y: 60, land: 'heights', inside: [100, 72], exit: [94, 34, 106, 42], road: 'north-west, the shore road and up the frozen Sol',
    shut: 'The shore road runs round the Mere and up the frozen Sol. Not open to you yet.' },
  { id: 'arch', name: 'the imperial arch', side: 'e', x: 340, y: 196, land: 'tidemark', inside: [328, 196], exit: [356, 190, 364, 202], road: 'east, the road to Brine Cross',
    shut: 'The Brine Cross road runs east to the coast. Not open to you yet.' },
  { id: 'canal_gate', name: 'the Canal Gate', side: 's', x: 196, y: 350, land: null, inside: [196, 338], exit: [190, 366, 202, 374], road: 'south, the canal road to Saltmere',
    shut: 'The canal road runs south along the dry locks to Saltmere. Another day.' },
  { id: 'breach', name: 'the breach', side: 'n', x: 196, y: 60, land: null, inside: [196, 72], exit: null, road: 'north, out on the Long Quay', shut: null },
]);
/** the gap in the north wall nobody has mended: [x0, x1] along y = walls[1] */
export const BREACH = Object.freeze({ x0: 186, x1: 206 });
/** Wenna Pike's punt at the Long Quay's end: the Mere Tower's way out in person. Not an exit: the Tower is ☰'s from
 *  anywhere (core.js towerGo, since 2026-11-15), and a tap here opens the same sheet */
export const PUNT = Object.freeze({ x: 196, y: 18 });

/** @typedef {'tavern' | 'temple' | 'shop' | 'inn' | 'smith'} ServiceKind */
/**
 * every place with a job or a name. kind: a service (one of the town's five, its menu the same as in every town), a
 * place with a sheet of its own (muster, exchange, archive, coach, bowl, quay), one held for a later system (treasury,
 * signal, aqueduct, embassy: a sheet that says so), or a landmark (nothing to open). foot: the building's footprint
 * [x0, y0, x1, y1] (solid; a yard's is open ground). face: the side its door is on (+x or +y). door: the open tile just
 * outside its door, where its reach is measured from and a walk to it ends. storeys: its height in storeys, for the art
 * and the visibility rule (tall at the back). live: its sheet works in this build.
 * @type {ReadonlyArray<{ id: string, name: string, quarter: QuarterId, kind: string, service?: ServiceKind, foot: [number, number, number, number],
 *   face: 'x' | 'y' | null, door: [number, number] | null, storeys: number, live: boolean, job: string }>}
 */
export const PLACES = [
  // the Basin
  { id: 'dry_basin', name: 'the Dry Basin', quarter: 'basin', kind: 'landmark', foot: [186, 186, 206, 206], face: null, door: null, storeys: 0, live: false,
    job: 'the empire’s great fountain, dry since the aqueduct broke: people sit on its rim' },
  { id: 'muster_yard', name: 'the Muster Yard', quarter: 'basin', kind: 'muster', foot: [164, 118, 228, 160], face: 'y', door: [208, 161], storeys: 0, live: true,
    job: 'Party Up’s raids in person: groups gather at the numbered posts; the lobby' },
  { id: 'coach_stand', name: 'the coach stand', quarter: 'basin', kind: 'coach', foot: [212, 210, 222, 216], face: 'y', door: [216, 218], storeys: 1, live: true,
    job: 'the Guild’s coach to every town you’ve walked to' },
  // the Beacon quarter
  { id: 'lamphall', name: 'The Lamphall', quarter: 'beacon', kind: 'service', service: 'tavern', foot: [110, 114, 144, 140], face: 'y', door: [127, 142], storeys: 3, live: true,
    job: 'the tavern: the Guild’s board, hiring, rumours, the Guild’s coach list; Mabry Cole’s hammer over the board' },
  { id: 'great_beacon', name: 'the Great Beacon', quarter: 'beacon', kind: 'landmark', foot: [76, 86, 94, 104], face: null, door: null, storeys: 10, live: false,
    job: 'the landmark: straight up the screen from the Basin, the tallest thing in any scene; its door is the Lamphall’s back stair' },
  { id: 'signal_office', name: 'the Signal Office', quarter: 'beacon', kind: 'signal', foot: [56, 90, 72, 104], face: 'y', door: [64, 106], storeys: 2, live: false,
    job: 'letters (held: the mailbox comes with online play)' },
  // the Palace quarter
  { id: 'palace_rooms', name: 'The Palace Rooms', quarter: 'palace', kind: 'service', service: 'inn', foot: [256, 112, 296, 140], face: 'y', door: [276, 142], storeys: 4, live: true,
    job: 'the inn: rest, the party and bench, expeditions; lodgings in the Solmeres’ town palace' },
  { id: 'long_quay', name: 'the Long Quay', quarter: 'palace', kind: 'quay', foot: [194, 18, 198, 60], face: null, door: [196, 22], storeys: 0, live: true,
    job: 'Wenna Pike’s punt to the Mere Tower, at the quay’s end over the mud' },
  { id: 'highmarch_quarter', name: 'Highmarch’s quarter', quarter: 'palace', kind: 'embassy', foot: [304, 116, 334, 140], face: 'y', door: [319, 142], storeys: 3, live: false,
    job: 'the Seventh’s envoys (held: opens with the Tidemark’s renown)' },
  // the Mint
  { id: 'mint_forge', name: 'The Mint Forge', quarter: 'mint', kind: 'service', service: 'smith', foot: [256, 206, 290, 236], face: 'x', door: [292, 221], storeys: 2, live: true,
    job: 'the smith: upgrade, reforge, salvage; the empire’s mint, where they struck the sun on the coin' },
  { id: 'exchange', name: 'the Exchange', quarter: 'mint', kind: 'exchange', foot: [256, 158, 294, 186], face: 'y', door: [275, 189], storeys: 3, live: true,
    job: 'the city’s notices: the Bowl’s slate, the Wall, the raid groups posted; its sign still says Reopening' },
  { id: 'old_treasury', name: 'the Old Treasury', quarter: 'mint', kind: 'treasury', foot: [306, 158, 334, 186], face: 'y', door: [320, 189], storeys: 3, live: false,
    job: 'storage (held: a strongbox shared by your hero slots is its own proposal)' },
  { id: 'league_quarter', name: 'the League’s quarter', quarter: 'mint', kind: 'embassy', foot: [306, 206, 334, 240], face: 'y', door: [320, 243], storeys: 2, live: false,
    job: 'Tollhaven’s factors (held: opens with the Tidemark’s renown)' },
  // the Canal quarter
  { id: 'chandlery', name: 'The Guild’s Chandlery', quarter: 'canal', kind: 'service', service: 'shop', foot: [162, 306, 188, 330], face: 'x', door: [190, 318], storeys: 1, live: true,
    job: 'the shop: plain arms and armour at your level, a fair price, a Homeward Scroll on the shelf' },
  // the Archive quarter
  { id: 'hospice', name: 'The Grey Sisters’ Hospice', quarter: 'archive', kind: 'service', service: 'temple', foot: [106, 258, 140, 286], face: 'x', door: [143, 272], storeys: 2, live: true,
    job: 'the temple: raise the slain, respec, a new look, blessings, the Chronicle' },
  { id: 'grand_archive', name: 'the Grand Archive', quarter: 'archive', kind: 'archive', foot: [54, 306, 92, 340], face: 'x', door: [95, 323], storeys: 3, live: true,
    job: 'lore: the Chronicle’s fragments read again; half burned and half lived in' },
  { id: 'bowl_office', name: 'the Bowl’s office', quarter: 'archive', kind: 'bowl', foot: [48, 234, 62, 244], face: 'y', door: [55, 246], storeys: 1, live: true,
    job: 'the Bowl: bouts, the slate, Ma Gorrie’s ladder (the Bowl’s sheet, as ☰ opens it); the Quarry road out to the sand' },
  { id: 'charter_quarter', name: 'the Charter’s quarter', quarter: 'archive', kind: 'embassy', foot: [50, 258, 90, 290], face: 'x', door: [93, 274], storeys: 2, live: false,
    job: 'the Reach’s embassy (held: opens with the Reach’s renown)' },
  // the Aqueduct quarter
  { id: 'aqueduct_street', name: 'Aqueduct Street', quarter: 'aqueduct', kind: 'aqueduct', foot: [44, 186, 94, 190], face: null, door: [96, 200], storeys: 2, live: false,
    job: 'where the aqueduct runs into a street: held for crafting (none beyond the smith today); its piers along the street’s north side' },
  { id: 'clans_close', name: 'the Clans’ Close', quarter: 'aqueduct', kind: 'embassy', foot: [46, 156, 94, 186], face: 'y', door: [70, 190], storeys: 0, live: false,
    job: 'a green kept inside the walls, the clans’ embassy (held: opens with the Greenwood’s renown)' },
];

/** the signposts: one at the arrival and one at each quarter's crossing; a tap lists the places with their walks from it */
export const SIGNPOSTS = /** @type {const} */ ([
  { id: 'basin', quarter: 'basin', x: 200, y: 224 },
  { id: 'beacon', quarter: 'beacon', x: 104, y: 154 },
  { id: 'palace', quarter: 'palace', x: 254, y: 146 },
  { id: 'mint', quarter: 'mint', x: 304, y: 202 },
  { id: 'canal', quarter: 'canal', x: 202, y: 304 },
  { id: 'archive', quarter: 'archive', x: 146, y: 254 },
  { id: 'aqueduct', quarter: 'aqueduct', x: 104, y: 202 },
]);

/** the stand-ins' stations (plan §6): where a routine stops, how many at once, and what they do there (stand, sit,
 *  queue). Off every door tile and apart from each other; the Basin's rim seats are the first crowd you see */
export const STATIONS = /** @type {const} */ ([
  ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => ({ id: `rim${i}`, place: 'dry_basin', act: 'sit', cap: 2,
    x: Math.round(196 + 15 * [1, 0.71, 0, -0.71, -1, -0.71, 0, 0.71][i]), y: Math.round(196 + 15 * [0, 0.71, 1, 0.71, 0, -0.71, -1, -0.71][i]) })),
  ...[0, 1, 2, 3, 4, 5].map((i) => ({ id: `post${i + 1}`, place: 'muster_yard', act: 'stand', cap: 3, x: 172 + (i % 3) * 22, y: i < 3 ? 126 : 142 })),
  { id: 'board', place: 'lamphall', act: 'queue', cap: 3, x: 121, y: 145 },
  { id: 'palace_steps', place: 'palace_rooms', act: 'sit', cap: 2, x: 270, y: 145 },
  { id: 'forge_door', place: 'mint_forge', act: 'queue', cap: 3, x: 295, y: 214 },
  { id: 'notices', place: 'exchange', act: 'stand', cap: 3, x: 268, y: 190 },
  { id: 'coach', place: 'coach_stand', act: 'queue', cap: 2, x: 222, y: 220 },
  { id: 'hospice_door', place: 'hospice', act: 'stand', cap: 2, x: 145, y: 266 },
  { id: 'chandlery_door', place: 'chandlery', act: 'queue', cap: 2, x: 191, y: 312 },
  { id: 'archive_steps', place: 'grand_archive', act: 'sit', cap: 2, x: 96, y: 330 },
  { id: 'bowl_office', place: 'bowl_office', act: 'queue', cap: 3, x: 62, y: 248 },
  { id: 'quay_end', place: 'long_quay', act: 'stand', cap: 2, x: 196, y: 26 },
  { id: 'aqueduct_end', place: 'aqueduct_street', act: 'sit', cap: 2, x: 92, y: 199 },
]);

/** the city's blocks between the grid's streets, and what fills each (the sim's buildCity, plan step C1): tenement
 *  (four storeys, grand stone below, patched timber above), shell (roofless, solid in this build), low (one storey:
 *  workshops, sheds, stalls; in front of the Basin and its approaches), green (the Clans' Close), place (a named place
 *  stands there; the block's rest filled as `rest`). The empire's grid lines, x and y */
export const GRID = Object.freeze({ x: [40, 100, 150, 196, 250, 300, 340], y: [60, 110, 150, 196, 250, 300, 350] });
/** a block's fill by its column and row in GRID (c 0–5 west to east, r 0–5 north to south) */
export const BLOCK_FILL = /** @type {Record<string, 'tenement' | 'shell' | 'low' | 'green' | 'yard'>} */ ({
  '0,0': 'tenement', '1,0': 'shell', '2,0': 'tenement', '3,0': 'tenement', '4,0': 'tenement', '5,0': 'shell',
  '0,1': 'tenement', '1,1': 'tenement', '2,1': 'yard', '3,1': 'yard', '4,1': 'tenement', '5,1': 'tenement',
  '0,2': 'green', '1,2': 'low', '2,2': 'low', '3,2': 'low', '4,2': 'tenement', '5,2': 'tenement',
  '0,3': 'tenement', '1,3': 'shell', '2,3': 'low', '3,3': 'low', '4,3': 'low', '5,3': 'low',
  '0,4': 'tenement', '1,4': 'tenement', '2,4': 'low', '3,4': 'low', '4,4': 'shell', '5,4': 'shell',
  '0,5': 'tenement', '1,5': 'shell', '2,5': 'low', '3,5': 'shell', '4,5': 'shell', '5,5': 'shell',
});

/** the city's blocks: each the open ground between the grid's streets (their half-widths off), with its fill
 * @returns {Array<{ c: number, r: number, x0: number, y0: number, x1: number, y1: number, fill: string }>} */
export function blocks() {
  const half = (/** @type {'x' | 'y'} */ ax, /** @type {number} */ v) => {
    const s = STREETS.find((q) => q.pts.length === 2 && (ax === 'x' ? q.pts[0][0] === v && q.pts[1][0] === v : q.pts[0][1] === v && q.pts[1][1] === v));
    return s ? s.w / 2 : 0;
  };
  const out = [];
  for (let r = 0; r < GRID.y.length - 1; r++) for (let c = 0; c < GRID.x.length - 1; c++) {
    const a = GRID.x[c], b = GRID.x[c + 1], u = GRID.y[r], v = GRID.y[r + 1];
    out.push({ c, r, x0: a + (c ? half('x', a) : 1), y0: u + (r ? half('y', u) : 1), x1: b - (c < GRID.x.length - 2 ? half('x', b) : 1), y1: v - (r < GRID.y.length - 2 ? half('y', v) : 1), fill: BLOCK_FILL[`${c},${r}`] || 'tenement' });
  }
  return out;
}

// ── walking: the streets as a graph ────────────────────────────────────────────────────────────────────────────────
// The city's streets as a graph of their crossings, for walk times (the plan's table, the signposts' lists) and for the
// stand-ins' routines (sim/standins.js walks them along the streets, never through a wall). A point off the streets joins
// the graph at the nearest point on a street inside the walls (its door straight out to its street). Distances in tiles;
// relaxed in array order, so the answer is the same on every engine.

const INSIDE = (/** @type {number} */ x, /** @type {number} */ y) => x >= CITY.walls[0] && x <= CITY.walls[2] && y >= CITY.walls[1] - 44 && y <= CITY.walls[3];
/** @type {{ nodes: Array<[number, number]>, adj: Array<Array<[number, number]>> } | null} */
let G = null;
function graph() {
  if (G) return G;
  /** @type {Array<[number, number, number, number]>} */ const segs = [];
  for (const s of STREETS) for (let i = 0; i + 1 < s.pts.length; i++) {
    const [x0, y0] = s.pts[i], [x1, y1] = s.pts[i + 1];
    if (!INSIDE(x0, y0) && !INSIDE(x1, y1)) continue;
    segs.push([Math.max(-20, x0), y0, x1, y1]);
  }
  /** @type {Array<[number, number]>} */ const nodes = [];
  const id = (/** @type {number} */ x, /** @type {number} */ y) => { const k = nodes.findIndex((n) => n[0] === x && n[1] === y); if (k >= 0) return k; nodes.push([x, y]); return nodes.length - 1; };
  // every crossing and end on every segment: the segment's own points split there
  const cuts = segs.map(([x0, y0, x1, y1]) => [[x0, y0], [x1, y1]]);
  for (let i = 0; i < segs.length; i++) for (let j = i + 1; j < segs.length; j++) {
    const a = segs[i], b = segs[j], av = a[0] === a[2], bv = b[0] === b[2];
    if (av === bv) continue;
    const [v, h] = av ? [a, b] : [b, a], x = v[0], y = h[1];
    if (x >= Math.min(h[0], h[2]) && x <= Math.max(h[0], h[2]) && y >= Math.min(v[1], v[3]) && y <= Math.max(v[1], v[3])) { cuts[i].push([x, y]); cuts[j].push([x, y]); }
  }
  /** @type {Array<Array<[number, number]>>} */ const adj = [];
  const link = (/** @type {number} */ p, /** @type {number} */ q, /** @type {number} */ d) => { (adj[p] ||= []).push([q, d]); (adj[q] ||= []).push([p, d]); };
  cuts.forEach((pts, i) => {
    const s = segs[i], vert = s[0] === s[2];
    const sorted = pts.slice().sort((p, q) => (vert ? p[1] - q[1] : p[0] - q[0]));
    for (let k = 0; k + 1 < sorted.length; k++) { const p = id(sorted[k][0], sorted[k][1]), q = id(sorted[k + 1][0], sorted[k + 1][1]); if (p !== q) link(p, q, Math.abs(sorted[k + 1][0] - sorted[k][0]) + Math.abs(sorted[k + 1][1] - sorted[k][1])); }
  });
  // the square round the Basin is open flagstones and the Basin itself solid: the four arms end on a ring of eight points
  // inside the square's edge, and a walk crosses the square straight from ring point to ring point, never over the Basin
  // (no chord between opposite points: it would cross it)
  const c = id(BASIN.x, BASIN.y), R = BASIN.plaza - 4, ring = [];
  for (let k = 0; k < 8; k++) { const a = [1, 0.7071, 0, -0.7071, -1, -0.7071, 0, 0.7071]; ring.push(id(Math.round((BASIN.x + R * a[k]) * 10) / 10, Math.round((BASIN.y + R * a[(k + 6) % 8]) * 10) / 10)); }
  const CHORD = [0, 0.38268, 0.70711, 0.92388];   // (sin of an eighth, a quarter, three eighths of a half-turn)
  for (let k = 0; k < 8; k++) for (let s = 1; s <= 3; s++) link(ring[k], ring[(k + s) % 8], 2 * R * CHORD[s]);
  // the crossing's node is dropped: its four arms end on the ring instead
  for (const [q, d] of adj[c] || []) {
    const [qx, qy] = nodes[q], k = qx > BASIN.x ? 0 : qx < BASIN.x ? 4 : qy > BASIN.y ? 2 : 6;
    link(q, ring[k], Math.max(0, d - R));
    adj[q] = adj[q].filter(([t]) => t !== c);
  }
  adj[c] = [];
  for (let i = 0; i < nodes.length; i++) adj[i] ||= [];
  return (G = { nodes, adj });
}
/** the nearest point on the street graph's edges to (x, y), inside the walls or on the quay: [node a, node b, the point, its distance]
 * @param {number} x @param {number} y */
function attach(x, y) {
  const { nodes, adj } = graph();
  /** @type {[number, number, [number, number], number] | null} */ let best = null;
  for (let a = 0; a < nodes.length; a++) for (const [b] of adj[a]) {
    if (b < a) continue;
    const [ax, ay] = nodes[a], [bx, by] = nodes[b], dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy;
    const t = L ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L)) : 0, px = ax + dx * t, py = ay + dy * t;
    if (!INSIDE(px, py)) continue;
    const d = Math.sqrt((x - px) * (x - px) + (y - py) * (y - py));
    if (!best || d < best[3] - 1e-9) best = [a, b, [px, py], d];
  }
  return best;
}
/** the walk between two points by the streets, in tiles (each point joins its nearest street straight; Dijkstra on the
 *  graph between) @param {[number, number]} from @param {[number, number]} to @returns {number} */
export function walkTiles(from, to) {
  const { nodes, adj } = graph(), A = attach(from[0], from[1]), B = attach(to[0], to[1]);
  if (!A || !B) return Infinity;
  const dist = (/** @type {[number, number]} */ p, /** @type {[number, number]} */ q) => Math.sqrt((p[0] - q[0]) * (p[0] - q[0]) + (p[1] - q[1]) * (p[1] - q[1]));
  // the same edge: along it
  if ((A[0] === B[0] && A[1] === B[1]) || (A[0] === B[1] && A[1] === B[0])) return A[3] + dist(A[2], B[2]) + B[3];
  const d = new Array(nodes.length).fill(Infinity), done = new Array(nodes.length).fill(false);
  for (const n of [A[0], A[1]]) d[n] = Math.min(d[n], A[3] + dist(A[2], nodes[n]));
  for (;;) {
    let u = -1; for (let i = 0; i < nodes.length; i++) if (!done[i] && d[i] < Infinity && (u < 0 || d[i] < d[u])) u = i;
    if (u < 0) break; done[u] = true;
    for (const [v, w] of adj[u]) if (d[u] + w < d[v]) d[v] = d[u] + w;
  }
  return Math.min(d[B[0]] + dist(nodes[B[0]], B[2]), d[B[1]] + dist(nodes[B[1]], B[2])) + B[3];
}
/** the street graph's nodes and edges, for the drawing and the stand-ins @returns {{ nodes: Array<[number, number]>, edges: Array<[number, number, number]> }} */
export function streetGraph() {
  const { nodes, adj } = graph(), edges = [];
  for (let a = 0; a < nodes.length; a++) for (const [b, w] of adj[a]) if (b > a) edges.push(/** @type {[number, number, number]} */ ([a, b, w]));
  return { nodes: nodes.map((n) => /** @type {[number, number]} */ ([n[0], n[1]])), edges };
}

/** a place's walks from the arrival: the straight line, the plan's stated seconds (× bends, at the hero's speed), the
 *  walk by the streets and its seconds, and the budget the sim's own walk is held to (test/city.test.mjs: its path,
 *  at PLAYER_SPEED, within this) @param {[number, number]} to @param {[number, number]} [from] */
export function walkOf(to, from = [ARRIVAL.x, ARRIVAL.y]) {
  const straight = Math.sqrt((to[0] - from[0]) * (to[0] - from[0]) + (to[1] - from[1]) * (to[1] - from[1]));
  const streets = walkTiles(from, to), stated = (straight * CITY.bends) / CITY.speed, byStreets = streets / CITY.speed;
  return { straight, stated, streets, byStreets, budget: Math.ceil(Math.max(stated, byStreets) * 1.1 + 0.5) };
}

/** the plan's rules for the layout, each broken one a line (empty: it holds). The sim's test runs it, and the drawing
 *  prints it @returns {string[]} */
export function checkLayout() {
  const bad = [], [wx0, wy0, wx1, wy1] = CITY.walls, area = (wx1 - wx0) * (wy1 - wy0);
  if (area < 3 * CITY.proposal) bad.push(`the walls hold ${area} tiles², under 3 × the proposal's ${CITY.proposal}`);
  const onStreet = (/** @type {number} */ x, /** @type {number} */ y, slack = 0) => STREETS.some((s) => s.pts.some((p, i) => i + 1 < s.pts.length && (() => {
    const q = s.pts[i + 1], h = s.w / 2 + slack;
    return x >= Math.min(p[0], q[0]) - h && x <= Math.max(p[0], q[0]) + h && y >= Math.min(p[1], q[1]) - h && y <= Math.max(p[1], q[1]) + h;
  })()) || ((x - BASIN.x) * (x - BASIN.x) + (y - BASIN.y) * (y - BASIN.y) <= BASIN.plaza * BASIN.plaza && (x - BASIN.x) * (x - BASIN.x) + (y - BASIN.y) * (y - BASIN.y) > BASIN.r * BASIN.r));
  const inFoot = (/** @type {number} */ x, /** @type {number} */ y, /** @type {string} */ but) => PLACES.some((p) => p.id !== but && p.kind !== 'muster' && p.kind !== 'quay' && x > p.foot[0] && x < p.foot[2] && y > p.foot[1] && y < p.foot[3]);
  const inQuarter = (/** @type {string} */ q, /** @type {number} */ x, /** @type {number} */ y) => (QUARTERS.find((Q) => Q.id === q)?.rects || []).some((r) => x >= r[0] - 4 && x <= r[2] + 4 && y >= r[1] - 4 && y <= r[3] + 4);
  const svc = PLACES.filter((p) => p.service);
  if (svc.length !== 5 || new Set(svc.map((p) => p.service)).size !== 5) bad.push('the five services, once each');
  if (new Set(svc.map((p) => p.quarter)).size !== 5) bad.push('each service in a quarter of its own');
  if (svc.some((p) => p.quarter === 'basin')) bad.push('no service in the Basin (the owner: not central)');
  for (let i = 0; i < svc.length; i++) for (let j = i + 1; j < svc.length; j++) {
    const a = /** @type {[number, number]} */ (svc[i].door), b = /** @type {[number, number]} */ (svc[j].door), d = Math.sqrt((a[0] - b[0]) * (a[0] - b[0]) + (a[1] - b[1]) * (a[1] - b[1]));
    if (d < 60) bad.push(`${svc[i].id} and ${svc[j].id} only ${d.toFixed(0)} tiles apart (60+)`);
  }
  for (const p of PLACES) {
    const [x0, y0, x1, y1] = p.foot;
    if (!(x0 >= wx0 && x1 <= wx1 && y0 >= wy0 && y1 <= wy1) && p.kind !== 'quay') bad.push(`${p.id} outside the walls`);
    if (p.kind !== 'quay' && p.kind !== 'muster' && p.kind !== 'aqueduct' && p.kind !== 'embassy' && p.id !== 'dry_basin' && p.kind !== 'coach' && onStreet((x0 + x1) / 2, (y0 + y1) / 2)) bad.push(`${p.id} stands on a street`);
    if (!inQuarter(p.quarter, (x0 + x1) / 2, (y0 + y1) / 2) && p.kind !== 'bowl') bad.push(`${p.id} isn't in ${p.quarter}`);
    if (!p.door) continue;
    const [dx, dy] = p.door;
    if (p.face === 'x' && !(dx > x1 && dy > y0 && dy < y1)) bad.push(`${p.id}'s door isn't on its +x face`);
    if (p.face === 'y' && !(dy > y1 && dx > x0 && dx < x1)) bad.push(`${p.id}'s door isn't on its +y face`);
    if (inFoot(dx, dy, p.id)) bad.push(`${p.id}'s door inside another place`);
    // from the door straight out to its street: open (no other footprint across it), within 8 tiles
    let k = 0, ok = false;
    for (; k <= 8; k++) { const x = p.face === 'x' ? dx + k : dx, y = p.face === 'y' ? dy + k : dy; if (inFoot(x, y, p.id)) break; if (onStreet(x, y) || p.kind === 'quay') { ok = true; break; } }
    if (!ok && p.face) bad.push(`${p.id}'s door has no open way to a street within 8 tiles`);
    if (p.service && walkOf(p.door).stated > 15) bad.push(`${p.id} more than 15 s from the arrival (${walkOf(p.door).stated.toFixed(1)})`);
  }
  for (const g of GATES) if (!((g.side === 'w' && g.x === wx0) || (g.side === 'e' && g.x === wx1) || (g.side === 'n' && g.y === wy0) || (g.side === 's' && g.y === wy1))) bad.push(`${g.id} isn't on its wall`);
  for (const s of SIGNPOSTS) { if (!inQuarter(s.quarter, s.x, s.y)) bad.push(`signpost ${s.id} isn't in its quarter`); if (!onStreet(s.x, s.y, 3) && s.id !== 'basin') bad.push(`signpost ${s.id} off its street`); }
  for (const t of STATIONS) {
    if (PLACES.some((p) => p.door && Math.abs(p.door[0] - t.x) + Math.abs(p.door[1] - t.y) < 2)) bad.push(`station ${t.id} on a door`);
    if (inFoot(t.x, t.y, '')) bad.push(`station ${t.id} inside a building`);
  }
  for (let i = 0; i < STATIONS.length; i++) for (let j = i + 1; j < STATIONS.length; j++) if (Math.abs(STATIONS[i].x - STATIONS[j].x) + Math.abs(STATIONS[i].y - STATIONS[j].y) < 3) bad.push(`stations ${STATIONS[i].id} and ${STATIONS[j].id} on top of each other`);
  return bad;
}
