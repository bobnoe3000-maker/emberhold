// @ts-check
// dream.js — the Lampdream's preview land, Stillhome (docs/dream-region-proposal.md: a PROTOTYPE, the owner's "a dream
// nightmare region"). What a soul-lamp's kept-back sleepers dream (world doc §2.1, v1.49: "the lamp keeps only a few back,
// unwoken, in the flame"; "the bound keep the last thing they hear"): their own village remembered wrong. Not a land: no
// road, coach or quest leads here; only `?scene=overland&region=dream` builds it (outdoor.js createOutdoor), and no other
// land's generation reads this file.
//
// Pure data: the lane's line, the green, the field, and every uncanny piece the renderer draws (convert.js dreamLand,
// tools/render3d/world.js buildDream), each at its middle in the overland's tiles with the half-footprint the sim walls
// (`foot`: [half width, half depth]; `walk`: drawn flat or lifted clear, never walled). The pieces are the Vale's own
// remembered with one or two things wrong (the proposal's art bible, "almost right").

/** the map's size in tiles (a compact village: the Vale's overland is 260) */
export const DREAM_W = 128, DREAM_H = 120;
/** the lane, west to east (tiles), and the orchard path north off it out on the open ground. (Round 6, the layout review,
 * docs/art-critic-pass-dream.md: Stillhome zoned like a real place. The village gathered at the west end, where you
 * arrive: its cottages, the green and its well, the lamps along the lane. East of it, open ground: the meadow south of the
 * lane, the orchard and its path north, the wheat in the south-east, the lane running on out across it to the Last
 * Word's place at the east end. The big wrong pieces stand out there as landmarks, each against open grass: the tall ones
 * north of the lane (up-screen, where they hide nothing you walk), the low ones in the meadow south of it) */
export const DREAM_LANE = [[-6, 80], [10, 80], [26, 78], [42, 76], [58, 74], [74, 72], [92, 70], [110, 68], [134, 66]];
export const DREAM_PATH = [[86, 71], [90, 58], [96, 46], [98, 30], [98, 10]];
/** the green (grass round the well, in the village) and the wheat in the south-east */
export const DREAM_GREEN = { cx: 22, cy: 64, r: 7 };
export const DREAM_FIELD = { x0: 94, y0: 84, x1: 122, y1: 106 };
export const DREAM_ARRIVE = { x: 6.5, y: 80.5 };   // (round 6: at the village's west end, the lane running in)
/** the way through it, for the plan (tools/worldmap/dream.mjs): the arrival, the village, out across the open ground to
 *  the Last Word's place, its fights along it */
export const DREAM_ROUTE = [[6.5, 80.5], [26, 78], [42, 76], [58, 74], [74, 72], [92, 70], [110, 68], [116, 80]];

/**
 * @typedef {{ k: string, x: number, y: number, foot?: [number, number], round?: boolean, walk?: boolean, seed?: number, turn?: number, n?: number, posts?: [number, number][] }} DreamPiece
 */
// (k: the piece's kind, world.js buildDream; turn: radians about the vertical, 0 its front to the south (+y), toward
// the camera's side; the camera sees a piece's south and east faces)
/** @type {DreamPiece[]} */
export const DREAM_PIECES = [
  // ── the village, at the west end
  // three cottages in a row on the lane, the same cottage three times: the same door, the same crooked shutter, the same
  // pot by the step (repetition); their front gardens' flower beds, every head turned to look at you (wrong attention)
  { k: 'twin', x: 38, y: 66, foot: [4.5, 3.5], seed: 7 },
  { k: 'twin', x: 48, y: 65, foot: [4.5, 3.5], seed: 7 },
  { k: 'twin', x: 58, y: 64, foot: [4.5, 3.5], seed: 7 },
  { k: 'flowers', x: 38, y: 72, walk: true, seed: 3 },
  { k: 'flowers', x: 48, y: 71, walk: true, seed: 3 },
  { k: 'flowers', x: 58, y: 70, walk: true, seed: 3 },
  // the back row: a cottage whose roof has gone soft and run down its walls like warm wax (melting); one with its door
  // drawn up through the thatch (scale); one whose chimney smoke has stopped in the air and whose windows are dark while
  // their light lies on the grass outside (stillness, wrong light). North of the green and the twins: their height and the
  // still smoke stand up-screen of the village, over nothing you walk
  { k: 'waxhouse', x: 14, y: 52, foot: [5, 3.5] },
  { k: 'tallhouse', x: 30, y: 50, foot: [4.5, 3.5] },
  { k: 'smokehouse', x: 46, y: 54, foot: [4.5, 3.5] },
  // the green's well, with a front door in its side (logic); the signpost at the green's corner on the lane, every arm
  // turned to point back the way you came (wrong attention); the washing line behind the green (stillness)
  { k: 'doorwell', x: 22, y: 63, foot: [2, 2] },
  { k: 'signpost', x: 28, y: 71, foot: [0.6, 0.6] },
  { k: 'washline', x: 8, y: 60, foot: [5, 0.6] },
  // a garden wall at the village's back, south of the lane, a cart standing on its face (gravity)
  { k: 'wallcart', x: 18, y: 92, foot: [6, 2] },
  // the lane's lamp posts bent over it like reeds, their lamps hanging over the path (drooping)
  { k: 'bentlamp', x: 16, y: 75.5, foot: [0.6, 0.6], turn: 0.25 },
  { k: 'bentlamp', x: 32, y: 73.5, foot: [0.6, 0.6], turn: 0.3 },
  { k: 'bentlamp', x: 46, y: 72, foot: [0.6, 0.6], turn: 0.35 },
  { k: 'bentlamp', x: 62, y: 70, foot: [0.6, 0.6], turn: 0.2 },
  // a man's shadow lying across the lane in the village, long, with nobody standing to cast it (wrong light)
  { k: 'shadow', x: 36, y: 77, walk: true },
  { k: 'handoak', x: 6, y: 44, foot: [1.2, 1.2], seed: 13, turn: -0.4 },
  // ── the open ground, east of the village: its landmarks, each against open grass
  // north of the lane (the tall ones): a staircase of kitchen chairs up to nothing (scale, gravity); a kitchen chair the size
  // of a cottage, pulled out from no table (scale); a flight of steps up to nothing (gravity)
  { k: 'chairstair', x: 66, y: 48, foot: [4, 2.5] },
  { k: 'bigchair', x: 114, y: 60, foot: [4, 4] },   // (round 6: at 106, 58 it stood on the camera's line to the orchard path and hid it whole)
  { k: 'stairs', x: 120, y: 50, foot: [2, 4] },
  // the orchard path's gates, the same gate three times, each alone, open the same way (repetition)
  { k: 'gate', x: 91.5, y: 55, foot: [0.5, 0.5], walk: true },
  { k: 'gate', x: 96.5, y: 42, foot: [0.5, 0.5], walk: true },
  { k: 'gate', x: 98, y: 28, foot: [0.5, 0.5], walk: true },
  // oaks whose trunks twist up into wrists, their branches fingers (anatomy): one past the chairs, one by the wheat
  { k: 'handoak', x: 66, y: 30, foot: [1.2, 1.2], seed: 5 },
  { k: 'handoak', x: 108, y: 113, foot: [1.2, 1.2], seed: 9, turn: 0.6 },
  // a haystack up on a kitchen table's legs at the wheat's edge (scale, logic)
  { k: 'haytable', x: 90, y: 88, foot: [2.5, 2.5] },
  // the meadow south of the lane (the low ones): a teacup the size of a cart; a crowd of flowers in perfect rows; boots the
  // size of a hay wain; a bed, made; a cottage sunk to its eaves, the grass rippled round it; a doorway alone in the grass,
  // open on black (scale, repetition, wrong place, gravity, logic)
  { k: 'teacup', x: 60, y: 86, foot: [2.6, 2.6] },
  { k: 'flowergrid', x: 74, y: 84, walk: true },
  { k: 'boots', x: 84, y: 94, foot: [3, 2] },
  { k: 'bed', x: 62, y: 104, foot: [1.5, 2.6] },
  { k: 'sunkhouse', x: 78, y: 108, foot: [5, 3.5] },
  { k: 'doorway', x: 90, y: 114, walk: true, posts: [[-1.4, 0], [1.4, 0]] },
];
/** the orchard: one apple tree, the same tree to the leaf, in rows (repetition): world.js stands them as Luminati's own
 * oak with one seed; walled at the trunk. Round 6: out on the open ground north of the lane, the path between its rows */
export const DREAM_ORCHARD = (() => { const a = []; for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) a.push([92 + c * 12, 10 + r * 10]); return a; })();
/** where the nightmares stand about the village as figures (the renderer's own, never the sim's: hybrid.js decor),
 *  [actor, x, y, row (0..7: its facing, the atlas's row)] */
export const DREAM_FIGURES = [
  // (the dreads themselves are fights, at their spawn points: camps.js `dream_*`, the sim's own foes idle at their posts;
  // these are the Sleepers who only stand, out of every camp's arena)
  ['npc_sleeper', 38, 100, 3], ['npc_sleeper', 12, 68, 1], ['npc_sleeper', 90, 115.4, 2],   // (one standing in the lone doorway)
];
