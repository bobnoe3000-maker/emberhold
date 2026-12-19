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
/** the lane, west to east (tiles), and the orchard path north off the green */
export const DREAM_LANE = [[-6, 82], [14, 80], [34, 77], [52, 74], [64, 73], [80, 68], [100, 62], [134, 58]];
export const DREAM_PATH = [[62, 72], [60, 60], [58, 44], [58, 26], [60, 12]];
/** the green (grass round the well) and the wheat by the field edge */
export const DREAM_GREEN = { cx: 64, cy: 62, r: 9 };
export const DREAM_FIELD = { x0: 96, y0: 32, x1: 122, y1: 52 };
export const DREAM_ARRIVE = { x: 10.5, y: 81.5 };   // (round 3: the first screen framed by four of the strongest wrongnesses)

/**
 * @typedef {{ k: string, x: number, y: number, foot?: [number, number], round?: boolean, walk?: boolean, seed?: number, turn?: number, n?: number, posts?: [number, number][] }} DreamPiece
 */
// (k: the piece's kind, world.js buildDream; turn: radians about the vertical, 0 its front to the south (+y), toward
// the camera's side; the camera sees a piece's south and east faces)
/** @type {DreamPiece[]} */
export const DREAM_PIECES = [
  // three cottages in a row on the lane, the same cottage three times: the same door, the same crooked shutter, the same
  // pot by the step (repetition)
  { k: 'twin', x: 32, y: 65, foot: [4.5, 3.5], seed: 7 },
  { k: 'twin', x: 43, y: 63, foot: [4.5, 3.5], seed: 7 },
  { k: 'twin', x: 54, y: 61, foot: [4.5, 3.5], seed: 7 },
  // their front gardens' flower beds, every head turned to look at you (wrong attention)
  { k: 'flowers', x: 32, y: 71, walk: true, seed: 3 },
  { k: 'flowers', x: 43, y: 69, walk: true, seed: 3 },
  { k: 'flowers', x: 54, y: 67, walk: true, seed: 3 },
  // (round 3) the arrival's first screen, round the hero as they arrive on the lane: a cottage sunk to its eaves in the
  // lawn, frozen ripples round it (scale, gravity); the kitchen chair the size of a cottage up the lane; a teacup and its
  // saucer the size of a cart, a pair of boots as big as a hay wain, unlaced (scale); a doorway standing alone in the open
  // lawn, its door open on black (logic: the path walks through it to nowhere)
  { k: 'sunkhouse', x: 4, y: 66, foot: [5, 3.5] },
  { k: 'teacup', x: 18, y: 91, foot: [2.6, 2.6] },
  { k: 'boots', x: 31, y: 87, foot: [3, 2] },
  { k: 'doorway', x: 2, y: 92, walk: true, posts: [[-1.4, 0], [1.4, 0]] },
  // a staircase of kitchen chairs, each stood on the last one's seat, up to nothing (scale, gravity)
  { k: 'chairstair', x: 56, y: 92, foot: [4, 2.5] },
  // a lawn bed of flowers in perfect rows, every head turned to you (repetition, attention)
  { k: 'flowergrid', x: 66, y: 84, walk: true },
  // a cottage whose roof has gone soft and run down its walls like warm wax (melting)
  { k: 'waxhouse', x: 50, y: 48, foot: [5, 3.5] },
  // a cottage with its door three times too tall and its windows tiny and high up under the eaves (scale)
  { k: 'tallhouse', x: 76, y: 48, foot: [4.5, 3.5] },
  // a cottage whose chimney smoke has stopped in the air, a grey column you could lean on, and whose windows are dark
  // inside while the light lies on the ground outside them as if it fell in (stillness, wrong light)
  { k: 'smokehouse', x: 92, y: 74, foot: [4.5, 3.5] },
  // the well on the green, with a little front door in its side (logic)
  { k: 'doorwell', x: 64, y: 61, foot: [2, 2] },
  // a kitchen chair the size of a cottage, pulled out from no table (scale)
  { k: 'bigchair', x: 22, y: 70, foot: [4, 4] },
  // a bed in the meadow, made, the pillow dented (wrong place)
  { k: 'bed', x: 34, y: 94, foot: [1.5, 2.6] },
  // (the loop fence: cut in round 3, a scribble at the game's size; the chairs' staircase stands where it was)
  // a garden wall with a cart standing on its face, wheels to the stones (gravity)
  { k: 'wallcart', x: 78, y: 88, foot: [6, 2] },
  // a flight of steps up to nothing (gravity)
  { k: 'stairs', x: 110, y: 78, foot: [2, 4] },
  // lamp posts bent over the lane like reeds, their lamps hanging over the path, toward whoever walks it (drooping)
  { k: 'bentlamp', x: 24, y: 75, foot: [0.6, 0.6], turn: 0.25 },
  { k: 'bentlamp', x: 48, y: 71, foot: [0.6, 0.6], turn: 0.3 },
  { k: 'bentlamp', x: 82, y: 64, foot: [0.6, 0.6], turn: 0.35 },
  { k: 'bentlamp', x: 104, y: 57.5, foot: [0.6, 0.6], turn: 0.2 },
  // the signpost at the green's corner, every arm turned to point at you (wrong attention)
  { k: 'signpost', x: 72, y: 66, foot: [0.6, 0.6] },
  // the same field gate three times up the orchard path, each standing alone, open the same way (repetition)
  { k: 'gate', x: 59, y: 46, foot: [0.5, 0.5], walk: true },
  { k: 'gate', x: 58.5, y: 36, foot: [0.5, 0.5], walk: true },
  { k: 'gate', x: 58.5, y: 26, foot: [0.5, 0.5], walk: true },
  // a haystack up on a kitchen table's legs at the field's edge (scale, logic)
  { k: 'haytable', x: 112, y: 54, foot: [2.5, 2.5] },
  // a washing line, its sheets hanging to the grass and never stirring, faces pressed into them (stillness)
  { k: 'washline', x: 12, y: 56, foot: [5, 0.6] },
  // oaks whose trunks twist up into wrists, their branches long fingers, their roots toes gripping the grass (anatomy)
  { k: 'handoak', x: 38, y: 36, foot: [1.2, 1.2], seed: 5 },
  { k: 'handoak', x: 104, y: 22, foot: [1.2, 1.2], seed: 9, turn: 0.6 },
  { k: 'handoak', x: 8, y: 40, foot: [1.2, 1.2], seed: 13, turn: -0.4 },
  // a man's shadow lying across the lane, long, with nobody standing to cast it (wrong light)
  { k: 'shadow', x: 56, y: 77, walk: true },
];
/** the orchard: one apple tree, the same tree to the leaf, in rows (repetition): world.js stands them as Luminati's own
 * oak with one seed; walled at the trunk */
export const DREAM_ORCHARD = (() => { const a = []; for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) a.push([66 + c * 12, 6 + r * 10]); return a; })();   // (round 1: at 9 apart their crowns ran together, a wood, and the sameness was lost)
/** where the nightmares stand about the village as figures (the renderer's own, never the sim's: hybrid.js decor),
 *  [actor, x, y, row (0..7: its facing, the atlas's row)] */
export const DREAM_FIGURES = [
  // (the dreads themselves are fights now, at their spawn points: camps.js `dream_*`, the sim's own foes idle at their
  // posts; these are the Sleepers who only stand, out of every camp's arena)
  ['npc_sleeper', 25, 95, 3], ['npc_sleeper', 70, 82, 1], ['npc_sleeper', 2, 93.4, 2],   // (round 3: one standing in the lone doorway)
];
