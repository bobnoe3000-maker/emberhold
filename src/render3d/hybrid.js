// @ts-check
// hybrid.js — Luminati drawing the game's world (docs/luminati-port-plan.md: phase 0's trial, then §13 step 1: in the
// game's own page). With the menu's Graphics set to Luminati (or ?renderer=luminati), Luminati's world sits under
// Emberlit's overlay canvas: its engine and world layers and three.js, built as ES modules into
// src/vendor/luminati-80e1aa6/ (tools/render3d/build.mjs, from tools/render3d/world.js), imported here when it's
// chosen. Its canvas takes no pointer, so the taps still reach the game's own canvas and input; its own UI is under a
// hidden element, its input listens to nothing, and its sound never starts (the build's tags). One WebGL context draws:
// Emberlit, made with `external` (render/renderer.js), keeps a 1 × 1 stub and none of its bake's buffers.
//
// Emberlit keeps running as the game's eye (render/renderer.js setExternal): its camera, its animator's choice of clip,
// octant and frame for everyone on screen, and everything drawn over the world and every tap test (the minimap, the
// names, the service plaques, the bars and numbers, npcAt / enemyAt / serviceAt / screenToTile). It skips its own bake
// and light. Each frame it hands this module the figures it would have drawn, and this module hands Luminati:
//   · the camera: the ground point at the middle of the screen and the CSS px a unit, from Emberlit's (iso.js:
//     screen = camera + project(x, y, z), 16 × 8 px a tile); world.js places a 45° / 30° camera on a 1° lens to match,
//     so what Emberlit draws over the world lands on it;
//   · the figures: each one's atlas, frame and octant, and where it stands (Emberlit's screen point turned back into
//     ours, then Luminati's units);
//   · the fights' effects (fx3d.js: what Emberlit's fx.js drew into its light, as Luminati's);
//   · the hour (the sim's clock: its four parts of the day onto Luminati's 24 hours, so dawn on the dial is dawn in the
//     sky) and the weather (rain and snow; Luminati has no fog or wind of its own here).
// When the sim changes world (a town gate, a dungeon's stairs, a load), the new world is converted (convert.js) and built
// behind Emberlit's black; the sim holds still meanwhile (renderer.transiting), as it does for a bake.
// Presentation only: reads the sim, writes nothing to it.
import { convertWorld, GROUND_Y, SIM_FLOOR, ARENA_HOUR } from './convert.js';
const PLAQUE_PITCH = (41.5 * Math.PI) / 180;   // (a house's roof pitch, the middle of Luminati's 38–45°: serviceTop)
import { RINGS, paidFor } from '../sim/ring.js';
import { QS } from '../sim/quests.js';
import { lookOf } from './looks.js';
import { HW, HH, ZH, project } from '../render/iso.js';
import { LAMP_AIR } from '../render/anim.js';
import { DAY_S } from '../sim/heroes.js';
import { PART_S } from '../sim/npcs.js';
import { CAGE_KINDS } from '../sim/lamps.js';
import { weatherNow } from '../render/weatherfx.js';
import { readGraphics, lookPart } from './settings.js';
import { brightAt, brightFor } from './bright.js';
import { buildProps } from '../render/gsprite.js';
import { propAt, gateUp } from '../sim/world.js';
import { SITES } from '../sim/sites.js';
import { createOutdoor } from '../sim/outdoor.js';
import { shrineKind } from '../sim/shrines.js';
import { hash2 } from '../sim/rng.js';
import { WARN_R, fightMoment } from '../render/skillfx.js';
import { PITCH_R, CAGE_AT, CAGE_OPEN } from '../sim/battle.js';

// the sim's four parts of the day (dawn · day · dusk · night, PART_S each) on Luminati's clock: where each part begins
// (dusk is Luminati's golden hour and sunset: Emberlit's dusk is a warm low sun, the game's old fixed look; held across
// Luminati's purple dusk it sat darker than its own night)
const PART_HOURS = [5, 7.5, 17, 19.6, 29];
/** the hour on Luminati's 24-hour clock for t seconds of play @param {number} t */
export function hourOf(t) {
  const s = ((t % DAY_S) + DAY_S) % DAY_S, p = Math.floor(s / PART_S), u = (s - p * PART_S) / PART_S;
  return (PART_HOURS[p] + (PART_HOURS[p + 1] - PART_HOURS[p]) * u) % 24;
}
const NATIVE_PER_UNIT = 16 * Math.SQRT2;                      // (iso.js: a tile's half-width 8 px; two tiles a unit)
const TEAM_RGB = [null, [214, 176, 92], [196, 58, 46], [236, 128, 48]];
/** the kinds whose elite wears what the rest don't (the harvesters' full cage is CAGE_KINDS): the thorn-warden gone to holly
 *  (props.js holly, its Elite_Holly shown on an elite alone, never a boss built on the same kit: world.js placeFigure) */
const ELITE_PARTS = new Set(['thornwarden']);
const GUIDE_RGB = [240, 196, 84];                             // (a quest NPC's ring in a dungeon: the party's gold, brighter)   // (renderer.js: the party's gold, foes' red, the elite's orange)
const CARRY = [0.45, 0, 0.6, 1];                              // the carry light by the part of the day (dawn, day, dusk, night)
// the brightness outdoors, by the part of the day: the shipped look and the player's dial (render3d/bright.js)
export { BRIGHT, brightAt } from './bright.js';
// the Cinder Reach's on top (docs/art-critic-pass-reach.md, round 3): its ground is ash and char, a third darker than
// the desert it was drawn in, and by night its world band fell to a mean luminance of 23 (the Vale's night is the
// owner's 40): night lifted (×1.6 took the Cinderworks' to 31, the open ground by Ashgate's gate only to 21: ×2.3),
// dusk a touch, day and dawn as they are (dawn, day, dusk, night)
const REACH_BRIGHT = { overland: [1.2, 0.68, 1.12, 2.6], town: [1.2, 0.9, 1.25, 1.35] };
/** @param {string} region @param {string} scene @param {number[]} k */
const reachBright = (region, scene, k) => (region === 'reach' && REACH_BRIGHT[scene] ? k.map((v, i) => v * REACH_BRIGHT[scene][i]) : k);

// ── a dungeon's furniture of ours (port step 3: convert.js names it by tile) ──────────────────────────────────────────
// Built as Emberlit builds it (gsprite.js buildProps, the floor's seed), the same variant on the same tile, and the
// same state: an opened chest with its lid back, a used shrine dark, a broken cage empty. Its albedo as a canvas, for
// the world page to stand up facing the camera; lit there by Luminati's lights.
let propSet = null, propSeed = -1;
const propCanvases = new Map();
// (it.kind: a piece the converter stands where the sim has none, the candles on a wall's pier: convert.js ruinWalls)
function propSprite(w, it) {
  if (propSeed !== w.seed) { propSeed = w.seed; propSet = buildProps(w.seed); propCanvases.clear(); }
  const { tx, ty } = it, k = tx + ',' + ty, now = propAt(w, tx, ty), was = !now && w.props.get(k), md = w.mods.get(k);
  const pk = it.kind || now || (was === 'chest' ? 'chestOpen' : was === 'shrine' ? 'shrineSpent' : md && md.cage ? 'cageOpen' : null);
  if (!pk) return null;
  const key = pk === 'shrine' ? 'shrine_' + shrineKind(w, tx, ty) : pk, arr = propSet[key] || propSet.spire;
  const v = arr.length === 1 ? 0 : (hash2(tx, ty, 5) * arr.length) | 0, id = `${key}#${v}`;
  let c = propCanvases.get(id);
  if (!c) {
    const sp = arr[v]; c = document.createElement('canvas'); c.width = sp.w; c.height = sp.h;
    const g = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d')), im = g.createImageData(sp.w, sp.h);
    for (let i = 0; i < sp.w * sp.h; i++) if (sp.mask[i]) { im.data[i * 4] = sp.alb[i * 3]; im.data[i * 4 + 1] = sp.alb[i * 3 + 1]; im.data[i * 4 + 2] = sp.alb[i * 3 + 2]; im.data[i * 4 + 3] = 255; }
    g.putImageData(im, 0, 0); propCanvases.set(id, c);
    Object.assign(c, { ax: sp.ax, ay: sp.ay });
  }
  return { id, x: it.x, z: it.z, canvas: c, ax: /** @type {any} */ (c).ax, ay: /** @type {any} */ (c).ay, flat: !!it.flat };
}
/** the furniture's state, for a change to rebuild it (a chest opened, a shrine used, a cage broken) */
const propState = (w, list) => list.map((it) => propAt(w, it.tx, it.ty) || '-').join('|');

// ── what Emberlit draws that has no atlas: Teague's lantern-cage held at his side, the bolts and arrows in flight ────
// (the boss pass, docs/combat-fx.md: on Luminati they weren't drawn at all, only the bolts' light). Each sprite of
// Emberlit's (renderer.js boltSprite, arrowSprite, gsprite's cage) as a canvas once, its glowing pixels lifted (Luminati
// lights the canvas as a figure; a bolt is its own light), for the world page to stand up where Emberlit drew it.
const bitCanvases = new WeakMap();
/** the Kingstone's tells for Luminati (battle.js ringTells, GDD §19 v1.105), from the sim's clock: its stamp and the
 *  falling stones a circle, its sweep a fan from its middle toward dir @param {any} sim @param {{ x: number, y: number }} origin */
/** the Tithe-Reeve's arrears (G5, battle.js 'arrears'; world.js draws them): each soul-cage of the fight, shut or opened,
 * its ring where one of the company stands to open it (r, CAGE_AT) and how far they've held it (held, 0..1); and the shields
 * he still has, round his feet */
function cagesOf(sim, origin) {
  const b = sim.battle; if (!b || !b.cages || !b.cages.length) return { cages: null, shields: null };
  const cages = b.cages.map((c) => ({ x: (c.x - origin.x) / 2, z: (c.y - origin.y) / 2, r: CAGE_AT / 2, open: !!c.open, held: Math.min(1, (c.held || 0) / CAGE_OPEN) }));
  const e = (sim.world.enemies || []).find((o) => o.boss && o.shields > 0 && o.hp > 0 && !o.dead);
  return { cages, shields: e ? { x: (e.x - origin.x) / 2, z: (e.y - origin.y) / 2, n: e.shields, of: b.cages.length } : null };
}
/** a stretch of the rearguard's cornice (H2, battle.js 'cornice': sim tiles x0 ≤ x < x1, y0 ≤ y < y1) in Luminati's units,
 *  and which way is out over the drop from it (a stretch along x on the ledge's south edge, along y on its east)
 *  @param {{ x0: number, y0: number, x1: number, y1: number }} S @param {{ x: number, y: number }} origin */
const spanOf = (S, origin) => ({ span: [(S.x0 - origin.x) / 2, (S.y0 - origin.y) / 2, (S.x1 - origin.x) / 2, (S.y1 - origin.y) / 2], out: S.x1 - S.x0 >= S.y1 - S.y0 ? [0, 0.6] : [0.6, 0] });
/** (H3) the glassed pilgrims whose props are gone (the Glass Prior has woken them: battle.js choir), into one array kept
 *  (no allocation a frame) @param {string[]} keys @param {any} w */
const goneBuf = /** @type {string[]} */ ([]);
// (H4, the Barracks Chapel) the guard-lamp as Luminati draws its chain and light: where it stands (Luminati's units), how high
// it hangs (its figure's air: renderer.js lampAir), whether it burns, and the chain shivering while Cobb's key is told (the
// sim's lampDue). None when there's no lamp in the fight; the same object each frame
const lampBuf = { x: 0, z: 0, air: 0, lit: true, shake: 0, hung: true };
/** where a floor's guard-lamp hangs (its prop, sim tiles), found once a world; null on any floor without one */
const lampSpots = new WeakMap();
function lampSpot(w) {
  if (lampSpots.has(w)) return lampSpots.get(w);
  let at = null; for (const [k, v] of w.props || []) if (v === 'guard_lamp') { const [x, y] = k.split(',').map(Number); at = { x: x + 0.5, y: y + 0.5 }; break; }
  lampSpots.set(w, at); return at;
}
const LAMP_BIG = 1.5 * 88 / 114, lampIdle = { name: 'boss_guard_lamp', cw: 114 * LAMP_BIG, col: 0, row: 2, x: 0, z: 0, air: 0, fade: 0, flash: 0, warn: 0, key: 'lamp:still', clipEnd: '' };
const lampBroken = (sim) => (sim.state.lampsBroken || []).includes('guard_lamp');
/** the lamp's stand-in figure while no fight holds it (renderer.js draws the boss while one does) */
function lampStill(sim, origin) {
  const at = lampSpot(sim.world); if (!at || (sim.world.enemies || []).some((o) => o.kind === 'guard_lamp')) return null;
  const out = lampBroken(sim);
  lampIdle.x = (at.x - origin.x) / 2; lampIdle.z = (at.y - origin.y) / 2; lampIdle.air = out ? 0 : LAMP_AIR / 2; lampIdle.clipEnd = out ? 'death' : '';
  lampIdle.col = out ? 0 : Math.floor(performance.now() / 250) % 8;   // (its idle at the atlas's 4 a second)
  return lampIdle;
}
function lampOf(sim, draws, origin) {
  const e = (sim.world.enemies || []).find((o) => o.kind === 'guard_lamp');
  if (!e) { const at = lampSpot(sim.world); if (!at) return null; const out = lampBroken(sim);   // (out of its fight: hung, or broken on the flags)
    lampBuf.x = (at.x - origin.x) / 2; lampBuf.z = (at.y - origin.y) / 2; lampBuf.air = out ? 0 : LAMP_AIR / 2; lampBuf.lit = !out; lampBuf.hung = !out; lampBuf.shake = 0; return lampBuf; }
  const d = draws.find((q) => q.u === e);
  lampBuf.x = (e.x - origin.x) / 2; lampBuf.z = (e.y - origin.y) / 2; lampBuf.air = d && d.air ? d.air / 2 : 0;
  lampBuf.lit = e.hp > 0 && !e.dead; lampBuf.hung = !!e.hung;
  lampBuf.shake = e.hung && e.lampDue ? Math.max(0, Math.min(1, 1 - (e.lampDue - sim.state.t) / 1.5)) : 0;
  return lampBuf;
}
// (T6, the Ember Pit) the vessel as Luminati lights it (burning, flaring, dark) and the Kindler's coat on the rim once he's taken
// it off to walk in: where he stood preaching (kept by the fight: presentation's own); the same object each frame
const vesselBuf = { x: 0, z: 0, lit: true, flare: false, coat: /** @type {{ x: number, z: number } | null} */ (null) }, coatAt = new WeakMap(), flareTo = new WeakMap();
function vesselOf(sim, origin) {
  const B = sim.battle, e = (sim.world.enemies || []).find((o) => o.kind === 'the_vessel'); if (!e) return null;
  vesselBuf.x = (e.x - origin.x) / 2; vesselBuf.z = (e.y - origin.y) / 2; vesselBuf.lit = !(B && B.dark) && e.hp > 0 && !e.dead;
  vesselBuf.flare = !!(B && flareTo.get(B) > sim.state.t);
  const k = B && B.kindler; let c = B ? coatAt.get(B) : null;
  if (k && k.state === 'preach') { if (!c) coatAt.set(B, (c = { x: 0, z: 0 })); c.x = (k.x + 0.6 - origin.x) / 2; c.z = (k.y + 0.4 - origin.y) / 2; vesselBuf.coat = null; }
  else vesselBuf.coat = c || null;
  return vesselBuf;
}
/** the vessel's flare (battle.js bossFlare on, its t), noted by the fight @param {any} sim @param {any} e */
export function vesselFlare(sim, e) { if (sim.battle) flareTo.set(sim.battle, e.on ? sim.state.t + (e.t || 10) : 0); }
function goneOf(keys, w) { goneBuf.length = 0; for (const k of keys) if (w.props && w.props.get(k) !== 'fused_pilgrim') goneBuf.push(k); return goneBuf; }
function tellsOf(sim, origin) {
  const b = sim.battle, T = sim.state.t; if (!b || !b.tells || !b.tells.length) return [];
  return b.tells.map((t) => {
    // (v1.154) Lucan's Canticle: its ring held where it stood when the song ended; ended early (`done` before its time:
    // the song broken, battle.js bossMech 'canticle'), `broke` 1 and it shatters (world.js), else it finishes and fades
    if (t.kind === 'canticle') {
      let end = songEnd.get(t); if (end === undefined && t.done) songEnd.set(t, (end = T));
      const at = end ?? T, broke = end !== undefined && end < t.at - 0.1 ? 1 : 0;
      return { kind: t.kind, x: (t.x - origin.x) / 2, z: (t.y - origin.y) / 2, r: t.r / 2, dx: 1, dz: 0, w: 0, broke,
        p: Math.max(0, Math.min(1, (at - t.from) / Math.max(0.05, t.at - t.from))), hit: end !== undefined ? Math.max(0, 1 - (T - end) / 0.7) : 0, age: T - t.from };
    }
    return { kind: t.kind, x: (t.x - origin.x) / 2, z: (t.y - origin.y) / 2, r: t.r / 2, dx: t.dir == null ? 1 : Math.cos(t.dir), dz: t.dir == null ? 0 : Math.sin(t.dir),
      p: Math.max(0, Math.min(1, (T - t.from) / Math.max(0.05, t.at - t.from))), hit: t.done ? Math.max(0, 1 - (T - t.at) / 0.6) : 0, w: t.lane ? t.lane / 2 : 0,   // (w: a lane's width, the First Pilgrim's gaze, v1.147)
      // (v1.157) the Grace's broadside, a gaze from the sea: its own look in world.js (sea), keyed for its shot, and how long
      // since it landed (land: the cannonade and the shot skipping up the lane)
      ...(t.sea ? { sea: 1, key: `bs:${t.at}:${t.dir}`, land: t.done ? T - t.at : null } : {}), ...(t.rows ? { rows: 1 } : {}), ...(t.span ? spanOf(t.span, origin) : {}) };   // (rows: the Unpaid's, G7; span: the rearguard's cornice, H2)
  });
}
/** the region boss whose window is open here (or whose fight is on), for its set piece (the Grace's ship off the beach):
 *  the renderer's window clock (ui/ring.js, the device's clock), the window not yet paid for @param {any} renderer @param {any} sim */
function ringOn(renderer, sim) {
  const w = sim.world; if (!w || w.kind !== 'overland') return null;
  const live = sim.battle && sim.battle.ring && sim.battle.ring.cfg; if (live && live.region === w.region) return live.id;
  const clock = renderer && renderer.ringClock; if (!clock) return null;
  for (const G of Object.values(RINGS)) {
    if (G.region !== w.region) continue;
    if (/** @type {any} */ (G).after && sim.quests && sim.quests.status(/** @type {any} */ (G).after) !== QS.DONE) continue;   // (the Grace comes in once Low Water is done, as the sim has it: core.js ringHeld)
    const c = clock((q) => q === G);
    if (c && c.open && !paidFor(sim.state, c.id)) return G.id;
  }
  return null;
}
/** when a song's tell ended (the sim's clock), by its tell: presentation's own, never on the sim's object */
const songEnd = new WeakMap();
/** the Grace's boarders already seen (each bursts out of the surf once) and the bursts for this frame: presentation's own */
const boarded = new WeakSet(), surfs = /** @type {{ kind: string, x: number, z: number }[]} */ ([]);
// (v1.154) the engineers' pots of pitch in flight (battle.js bolt 'pitch'): each one's own id for Luminati's look (world.js
// placeSpells 'pitch_fly': an arcing pot, its flame and smoke), matched to the bolt Emberlit stood for it (`bits`), which
// isn't drawn: a pot is its own look
const potIds = new WeakMap(); let potN = 0; const pots = [];
/** the pitch pot a bolt drawn at sim (x, y) is: the one whose last step it lies on (its interpolated place), or null */
function potAt(list, x, y) {
  for (const b of list) {
    const ax = b.px ?? b.x, ay = b.py ?? b.y, dx = b.x - ax, dy = b.y - ay, L2 = dx * dx + dy * dy;
    const u = L2 > 1e-6 ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L2)) : 0;
    if (Math.hypot(ax + dx * u - x, ay + dy * u - y) < 0.35) return b;
  }
  return null;
}
// a figure's key, the same each frame (a unit, an NPC's presence, a crowd walker, a picket: renderer.js `u` / `who`), so
// Luminati keeps its model, mid-clip and mid-turn (world.js placeFigure); a draw with none is keyed by order there
const figKeys = new WeakMap(); let figKeyN = 0;
const keyOf = (o) => { if (!o || typeof o !== 'object') return undefined; let k = figKeys.get(o); if (k === undefined) figKeys.set(o, (k = ++figKeyN)); return k; };
// (dev, localhost: a unit's figure key, for the motion captures' traces, tools/capture/motion.mjs)
if (typeof location !== 'undefined' && /[?&]dev\b/.test(location.search) && /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)) globalThis.__figKeyOf = keyOf;
function bitCanvas(sp, glow) {
  let c = bitCanvases.get(sp);
  if (!c) {
    c = document.createElement('canvas'); c.width = sp.w; c.height = sp.h;
    const g = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d')), im = g.createImageData(sp.w, sp.h);
    for (let i = 0; i < sp.w * sp.h; i++) if (sp.mask[i]) {
      const k = glow && sp.emi && sp.emi[i] ? 1.25 : 1;
      im.data[i * 4] = Math.min(255, sp.alb[i * 3] * k); im.data[i * 4 + 1] = Math.min(255, sp.alb[i * 3 + 1] * k); im.data[i * 4 + 2] = Math.min(255, sp.alb[i * 3 + 2] * k); im.data[i * 4 + 3] = 255;
    }
    g.putImageData(im, 0, 0); bitCanvases.set(sp, c);
  }
  return c;
}
// the Abbess's water (battle.js bells: each flooded tile, by its distance from the walls), as tile squares for the world
// page to lay over its floor; built again only when the water comes further in
let waterKey = '', waterCells = /** @type {number[]} */ ([]);
function waterOf(b, origin) {
  if (!(b && b.flood > 0 && b.edge)) { waterKey = ''; waterCells = []; return null; }
  const key = `${b.room}:${b.flood}:${origin.x},${origin.y}`;
  if (key !== waterKey) {
    waterKey = key; waterCells = [];
    const lim = b.flood * (b.floodStep || 1), shoreAt = (b.flood - 1) * (b.floodStep || 1);
    for (const [k, d] of b.edge) { if (d > lim) continue; const c = k.indexOf(','), tx = +k.slice(0, c), ty = +k.slice(c + 1); waterCells.push((tx + 0.5 - origin.x) / 2, (ty + 0.5 - origin.y) / 2, d > shoreAt && d === lim ? 1 : 0); }
  }
  return { id: waterKey, cells: waterCells };
}

// the floor's gates (sim world.js gatesOf, GDD §3.4 v1.70, v1.118 a gate a room): each one's tiles in Luminati's units and
// how far it has sunk, 0 up, 1 gone. Up while shut; once its tenth wave falls (the sim's gateOpened) it sinks over
// GATE_DROP_MS; one opened before this floor was built isn't drawn at all. Keyed by id, so each is built once.
const GATE_DROP_MS = 1400;
let gateDropAt = new Map();                                    // gate id → when it began to sink (performance.now())
const gateCells = new Map();                                   // gate id → its tiles in Luminati's units (a floor's, built once)
function gatesOf(w, origin, now) {
  const out = []; if (!w || !w.gates || !w.level) return out;
  const L = w.level;
  for (const G of w.gates) {
    const t0 = gateDropAt.get(G.id), up = gateUp(w, G);
    if (!up && t0 === undefined) continue;                      // (down before this floor: nothing to draw)
    const drop = up ? 0 : Math.min(1, (now - t0) / GATE_DROP_MS);
    // each tile with its way into the room it guards (dx, dy): the bars stand on that edge, across the corridor
    const key = `${G.id}|${origin.x},${origin.y}`;
    let cells = gateCells.get(key);
    if (!cells) {
      cells = G.cells.map((k) => {
        const c = k.indexOf(','), x = +k.slice(0, c), y = +k.slice(c + 1);
        let dx = 0, dy = 0; for (const [ax, ay] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = L.cells.get(`${x + ax},${y + ay}`); if (n && n.room === G.room) { dx = ax; dy = ay; break; } }
        return [(x + 0.5 - origin.x) / 2, (y + 0.5 - origin.y) / 2, dx, dy];
      });
      if (gateCells.size > 64) gateCells.clear(); gateCells.set(key, cells);
    }
    out.push({ id: G.id, drop, cells });
  }
  return out;
}

/** who a figure is, for the look of it (the AAA look's `figures`, tools/render3d/look/figbake.js ROLES): the hero, one of the
 * company, a foe, an elite, a boss, or anyone else about @param {any} d renderer.js's draw @param {any} sim */
const roleOf = (d, sim) => (d.foe || d.team > 1 ? (d.u && d.u.boss ? 'boss' : (d.u && d.u.elite) || d.team === 3 ? 'elite' : 'foe') : d.u && !d.who && d.u === sim.state.party[0] ? 'hero' : d.team === 1 ? 'party' : 'town');
/** the bundle (tools/render3d/build.mjs; its folder is named for Luminati's pin) */
export const VENDOR = '../vendor/luminati-80e1aa6/luminati.js';
export { lookOf } from './looks.js';   // (a member's look for the world: looks.js)
const CSS = `#world3d { position: fixed; inset: 0; pointer-events: none; background: #000; overflow: hidden; }
#world3d canvas { display: block; width: 100%; height: 100%; }
#world3d-ui { position: fixed; inset: 0; z-index: -1; visibility: hidden; pointer-events: none; overflow: hidden; }
/* the top bar over Luminati's world (the owner, 2026-11-01: "At the top of the phone screen its a bit blurry washing out
   the town name and gold and ember count"). Emberlit's halls and dusky squares were dark behind it; Luminati's day, and
   its snow, are bright. A dusk-coloured fade behind the bar, drawn as its own backdrop so the bar's size (which places the
   minimap) never changes, and a crisp one-pixel outline round its words (a soft 6 px glow read as smudged on a phone). */
body.world3d #hud { z-index: 0; }
body.world3d #hud::before { content: ''; position: absolute; left: 0; right: 0; top: 0; bottom: -34px; z-index: -1; pointer-events: none;
  background: linear-gradient(to bottom, rgba(12, 9, 18, 0.86) 0%, rgba(12, 9, 18, 0.7) 55%, rgba(12, 9, 18, 0) 100%); }
body.world3d #hud, body.world3d #hud .stat { text-shadow: 0 1px 0 #0d0913, 1px 0 0 #0d0913, -1px 0 0 #0d0913, 0 -1px 0 #0d0913; }
body.world3d #hud .stat { color: #b4b0c6; }`;

// the land a world is drawn as: its own, or a dungeon's site's (sites.js `region`). A dungeon world carries no `region`, and
// the page's ?region= is the Vale's in play (a slot reloads with none), so every dungeon was lit as the Vale's: the final
// critic's H1 (docs/art-critic-pass-final.md). The page's region stays the last resort, for the previews.
/** @param {any} w @param {string} page @returns {string} */
export const regionOfWorld = (w, page) => w.region || (w.site && SITES[w.site]?.region) || page;

/**
 * Put Luminati under the game. Resolves to a small handle (for checks) once Luminati is loaded.
 * @param {{ renderer: any, sim: any, region?: string, vendor?: string }} o
 */
export async function attachLuminati({ renderer, sim, region = 'vale', vendor = VENDOR }) {
  const style = document.createElement('style'); style.textContent = CSS; document.head.appendChild(style);
  const box = document.createElement('div'); box.id = 'world3d'; box.setAttribute('aria-hidden', 'true');
  const ui = document.createElement('div'); ui.id = 'world3d-ui'; ui.setAttribute('aria-hidden', 'true');
  // (straight after the game's canvas, unstacked, as it is: so the vignette, the top bar and everything after them stay over
  // the world. At z-index 1 the world covered the top bar, the ☰ and the vignette, none of which carry a z-index.)
  const game = document.getElementById('game');
  if (game) game.after(box); else document.body.prepend(box);
  document.body.append(ui);
  document.body.classList.add('world3d');                      // (the top bar's backdrop: CSS above)
  // the level next door (a town's overland, an overland's town), built ahead once this one has been up a while (AHEAD_S):
  // the world as the sim would build it (createOutdoor, pure: the same land, seed and region; a found companion or a
  // townsman don't reach the converted level), converted and handed to Luminati to build in slices (world.js prepare).
  // A trip there then skips its build; if the sim's world converts to anything else, it's built as before.
  const AHEAD_S = 1.5;
  let aheadFor = null, builtAt = 0;
  let api = null, built = null, building = null, last = 0, origin = { x: 0, y: 0 }, lastC = null, ours = [], kept = [], fused = /** @type {string[]} */ ([]), oursState = '', oursCheck = 0, fleetCheck = 0, houses = [], cityBoxes = /** @type {any[]} */ ([]), ambient = null, held = null;   // (held: a level's own hour, the pass's day: convert.js)
  /** the Seventh Tower's fleet lit: Lucan's song still holding them (not sat down, not spared, not gone north) @param {any} w */
  /** the Root Vault's great lamp lit: not yet broken (G5, sim lamps.js: it breaks when the Tithe-Reeve falls) */
  const greatLit = () => !(sim.state.lampsBroken || []).includes('great_lamp');
  const fleetLit = (w) => !(sim.state.flags?.lucan_gone || (w.npcs || []).some((n) => n.id === 'lucan') || (w.enemies || []).some((e) => e.boss === 'lucan' && e.spared));
  // (the boatmen stood in the Tidemark's waiting boats: convert.js BOATS, decor, never the sim's; the world they were made for)
  let decor = /** @type {{ name: string, x: number, z: number, air: number, row: number }[]} */ ([]), decorFor = null;
  const FXP = lookPart('fx'), KIND_BIG = /** @type {any} */ ({ golem: 1.25, kingstone: 2 });   // (the AAA look's effects, a PROTOTYPE: what each carries, the blows and the bolts handed on)
  const state = { level: null, sprites: 0, loads: 0, failed: '', timing: { convert: 0, sprites: 0, load: 0 } };
  sim.bus.on('gateOpened', (e) => { gateDropAt.set(e.id, last || performance.now()); });
  // (G4) the Tally's count: each bead he moves slides one on the great frame (world.js stepAbacus)
  let beadN = 0; sim.bus.on('bossBeads', (e) => { if (e.landed) beadN++; });
  sim.bus.on('bossFlare', (e) => vesselFlare(sim, e));   // (T6: the vessel's light up while it flares)
  // (v1.154, Highmarch) the walls' and the palace's moments in the fights' light (skillfx.js, the boss pass's pattern: a
  // moment from the one it starts from to those it reaches): a tower shield turning a blow, the Champion's wall called,
  // Lucan's song begun, broken or sung out, and his sitting down
  const mom = (id, e, more = {}) => fightMoment({ id, by: e.by ?? null, foeBy: true, tid: e.tid ?? e.by ?? null, ally: false, x: e.x, y: e.y, tx: e.tx ?? e.x, ty: e.ty ?? e.y, reached: [], ...more });
  sim.bus.on('combat', (c) => { if (c.t === 'glance') mom('glance', { by: c.id, x: c.x, y: c.y }); });
  sim.bus.on('bossWall', (e) => mom('boss_wall', e, { reached: (e.reached || []).map((o) => ({ x: o.x, y: o.y })), dir: e.dir }));   // (the places in the line, not the men walking to them)
  sim.bus.on('bossSing', (e) => mom('boss_sing', e, { life: 1.1 }));
  sim.bus.on('bossCanticle', (e) => mom(e.broken ? 'boss_song_broken' : 'boss_song_sung', e, { reached: e.reached || [] }));
  sim.bus.on('bossSpared', (e) => mom('boss_spared', { x: e.x, y: e.y }));   // (it sinks from the frame it fell on: the frames' clock)   // (timing: the last load's parts, ms, for checks)
  /** the Solmere place whose building is drawn under a tap (its footprint up to its height, through Luminati's camera; the
   *  nearest the camera of those under the finger), or null @param {number} sx @param {number} sy CSS px */
  function cityPlaceAt(sx, sy) {
    let best = null, bk = -Infinity;
    for (const q of cityBoxes) {
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (const [dx, dz] of [[-q.w / 2, -q.d / 2], [q.w / 2, -q.d / 2], [-q.w / 2, q.d / 2], [q.w / 2, q.d / 2]]) for (const y of [GROUND_Y, GROUND_Y + q.h]) {
        const p = api.project(q.x + dx, y, q.z + dz); if (!p) return null;
        x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]);
      }
      if (sx >= x0 && sx <= x1 && sy >= y0 && sy <= y1 && q.x + q.z > bk) { best = q; bk = q.x + q.z; }
    }
    return best;
  }
  /** (look `fx`) what a figure carries, for the look's own drawing of it on the body, and its swing @param {any} d @param {number} x @param {number} z @param {any[]} holds */
  function fxOf(d, x, z, holds) {
    const u = d.u, o = /** @type {any} */ ({ sw: d.sw || null, st0: d.foe ? 'foe' : '' }); if (!u || u.dead || u.down || !(u.hp > 0)) return o;
    const frozen = u.frozen > 0 ? u.frozen : 0, slow = u.slow > 0 ? u.slow : 0, poison = u.poison && u.poison.t > 0 ? u.poison.t : 0, ward = u.ward > 0 ? 1 : 0;
    if (frozen || slow || poison || ward) holds.push({ key: keyOf(u), x, z, frozen, slow, poison, ward, air: (d.air || 0) / 2, big: u.boss ? 1.3 : KIND_BIG[u.kind] || 1 });
    if (frozen || slow || poison) o.st = { ice: frozen ? Math.min(1, frozen / 0.25) : slow ? 0.32 * Math.min(1, slow / 0.6) : 0, sick: poison ? 0.7 * Math.min(1, poison / 0.6) : 0 };
    return o;
  }
  renderer.setExternal({
    // (?motion=arpg, phase 2) a unit's weapon hands as Luminati last posed them (world.js hands): the tip and grip of each
    // slot over its last frames, CSS px from the foot point, for the trails drawn from the model's hand (fx.js weaponHand)
    handsOf: (u) => (api && api.hands && u ? api.hands(keyOf(u)) : null),
    // a tap on a service's building, as Luminati draws it (renderer.js serviceAt): each named house's box (its footprint,
    // its walls and roof) through Luminati's camera, the nearest of those under the finger
    serviceAt: (sx, sy) => {
      if (!api || built !== sim.world) return null;
      let best = null;
      if (cityBoxes.length) { const q = cityPlaceAt(sx, sy); return q && q.sv ? q.sv : null; }   // (Solmere: a service's building; the rest are placeAt's)
      for (const { o, sv } of houses) {
        const hw = o.opts.width / 2, hd = o.opts.depth / 2, top = GROUND_Y + 2.4 * (o.opts.stories || 1) + 2;
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        for (const [dx, dz] of [[-hw, -hd], [hw, -hd], [-hw, hd], [hw, hd]]) for (const y of [GROUND_Y, top]) {
          const q = api.project(o.x + dx, y, o.z + dz); if (!q) return null;
          x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]);
        }
        if (sx >= x0 && sx <= x1 && sy >= y0 && sy <= y1 && (!best || o.x + o.z > best.k)) best = { sv, k: o.x + o.z };
      }
      return best ? best.sv : null;
    },
    // (C5, the C3 leftover) Solmere's other places, a tap on its building as drawn: the place's id (the Exchange, the quay,
    // the Muster Yard, the Archive, the coach stand, the embassies…), or null (a service's building is serviceAt's)
    placeAt: (sx, sy) => { if (!api || built !== sim.world || !cityBoxes.length) return null; const q = cityPlaceAt(sx, sy); return q && !q.sv ? q.id : null; },
    // (the final pass, pass 19 / luminati-port-plan step 4: the service plaques hung at Emberlit's sprite heights, near
    // Luminati's roofs, not on them) where a service's plaque hangs as Luminati builds its house: on the front of its roof
    // just under the ridge (House.js: plinth 0.5, a storey 3, an upper storey 2 jettied 0.25, the roof pitched ~41.5°),
    // CSS px, or null (no such house drawn)
    serviceTop: (kind) => {
      if (!api || built !== sim.world) return null;
      const hq = houses.find((q) => q.sv.kind === kind); if (!hq) return null;
      const { o } = hq, op = o.opts, two = (op.stories || 1) > 1, D = op.gableFront ? op.width : op.depth, hs = D / 2 + (two ? 0.25 : 0);
      const E = (op.plinthHeight ?? 0.5) + (op.storyHeight ?? 3) + (two ? 2 : 0), R = hs * Math.tan(PLAQUE_PITCH);
      return api.project(o.x, GROUND_Y + E + R * 0.72, o.z + hs * 0.28);   // (on the near slope, a little under the ridge)
    },
    ready: (w) => {
      if (!api) return false;
      if (built === w) return true;
      if (building !== w) {                                   // a new world: convert it and build it behind black
        building = w;
        const t0 = performance.now();
        const r = convertWorld(w, { lampsOut: sim.state.lampsBroken || [], region: regionOfWorld(w, region), stairs: new URLSearchParams(location.search).get('stairs') || '', walls: new URLSearchParams(location.search).get('walls') || '' });   // (?stairs=plain: the stairs before their arches, docs/dungeon-stairs-proposal.md)
        const t1 = performance.now(); state.timing = { convert: Math.round(t1 - t0), load: 0, sprites: 0 };
        origin = r.origin; state.level = `${r.level.width}×${r.level.depth}`; state.sprites = r.sprites.length; state.loads++;
        fused = r.sprites.filter((q) => q.glass).flatMap((q) => q.glass.pieces.filter((p) => p.k === 'fused').map((p) => p.key));   // (H3: the choir's statues, by their sim tiles)
        ours = r.sprites.filter((q) => q.prop); kept = r.sprites.filter((q) => !q.prop).map((q) => (q.fleet ? { fleet: { ...q.fleet, lit: fleetLit(w) } } : q.greatlamp ? { greatlamp: { ...q.greatlamp, lit: greatLit() } } : q)); oursState = propState(w, ours); ambient = r.ambient || null; held = r.hour ?? null;
        decor = r.figures || []; decorFor = w;
        houses = r.level.objects.filter((o) => o.type === 'house' && o.name).map((o) => ({ o, sv: (w.services || []).find((v) => v.name === o.name) })).filter((q) => q.sv);
        // (Solmere, docs/solmere-plan.md C2: its places are the kit's, merged by cell, not Luminati's houses: their boxes from
        // the converter, a service's or a live place's, for the taps; their plaques hang at the town's heights, the
        // renderer's own, over each door: plan §3 rule 11)
        // (C5: every place with a door, the live and the held, so a tap on any of its buildings opens its sheet: placeAt)
        // (an open place, the Muster Yard or the Long Quay, is ground you walk on: its box is round its door, 4 units a side and
        // a man's height, so a tap inside the yard still walks there)
        cityBoxes = (r.places || []).map((q) => {
          const P = (w.places || []).find((o) => o.id === q.id), open = P && P.door && (P.kind === 'muster' || P.kind === 'quay');
          return { ...q, ...(open ? { x: (P.door[0] + 0.5 - origin.x) / 2, z: (P.door[1] + 0.5 - origin.y) / 2, w: 4, d: 4, h: 2.4 } : {}), sv: q.service ? (w.services || []).find((v) => v.place === q.id) : null, door: !!(P && P.door) };
        }).filter((q) => q.sv || q.door);
        const sprites = [...kept, ...ours.map((q) => propSprite(w, q))].filter(Boolean), t2 = performance.now();
        state.timing.sprites = Math.round(t2 - t1);
        api.load(r.level, sprites, regionOfWorld(w, region)).then((ok) => { state.timing.load = Math.round(performance.now() - t2); if (ok && building === w) { built = w; builtAt = performance.now(); } })
          .catch((err) => { state.failed = String(err?.message || err); console.error('[luminati]', err); built = w; });
      }
      return false;
    },
    frame: (draws, c) => {
      if (!api || built !== sim.world) return;
      lastC = c;
      if (aheadFor !== built && performance.now() - builtAt > AHEAD_S * 1000) {   // the level next door, built ahead
        const w = built; aheadFor = w;
        const to = w.city ? '' : w.kind === 'town' ? 'overland' : w.kind === 'overland' ? 'town' : '';   // (Solmere: four gates to four lands, none next door; plan §10)
        if (to && w.region && api.prepare) {
          try {
            const r = convertWorld(createOutdoor(w.seed, to, w.region), { region: w.region, stairs: new URLSearchParams(location.search).get('stairs') || '', walls: new URLSearchParams(location.search).get('walls') || '' });
            api.prepare(r.level, w.region);
          } catch (err) { console.warn('[luminati] the level next door:', err); }
        }
      }
      // (the Seventh Tower: the drowned fleet's lanterns go out as Lucan sits down, and stay out: convert.js fleetPieces)
      { const i = kept.findIndex((q) => q.greatlamp); if (i >= 0 && kept[i].greatlamp.lit !== greatLit()) { kept[i] = { greatlamp: { ...kept[i].greatlamp, lit: greatLit() } }; api.sprites([...kept, ...ours.map((q) => propSprite(sim.world, q)).filter(Boolean)]); } }   // (G5: the great lamp broken as the Tithe-Reeve falls; the art pass's round 2: looked for every frame, its light out the frame it breaks, not up to a third of a second on)
      if (++fleetCheck % 20 === 0) { const i = kept.findIndex((q) => q.fleet); if (i >= 0 && kept[i].fleet.lit !== fleetLit(sim.world)) { kept[i] = { fleet: { ...kept[i].fleet, lit: !kept[i].fleet.lit } }; api.sprites([...kept, ...ours.map((q) => propSprite(sim.world, q)).filter(Boolean)]); } }
      if (ours.length && ++oursCheck % 20 === 0) {                 // (a chest opened, a shrine used: its prop as it is now)
        const st = propState(sim.world, ours);
        // (with the rest it was placed with: alone, a chest opening took the kit's models and the stairs' arches away)
        if (st !== oursState) { oursState = st; api.sprites([...kept, ...ours.map((q) => propSprite(sim.world, q)).filter(Boolean)]); }
      }
      const now = c.now, dt = last ? Math.min(0.1, (now - last) / 1000) : 1 / 60; last = now;
      // the ground point at the middle of the screen (iso.js unproject at the floor's height), in Luminati's units
      const cx = c.vw / (2 * c.S), cy = c.vh / (2 * c.S);
      const a = (cx - c.rx) / HW, b = (cy - c.ry + SIM_FLOOR * ZH) / HH;
      const mx = (a + b) / 2, my = (b - a) / 2;
      const ppu = (NATIVE_PER_UNIT * c.S) / c.k;              // CSS px a unit
      const actors = [], rings = [], beasts = [], bits = [], holds = [];
      let mark = null;
      pots.length = 0; for (const b of sim.world.projectiles || []) if (b.kind === 'pitch') pots.push(b);
      const potsNow = [];
      for (const d of draws) {
        if (FXP && d.own) continue;                              // (a bolt of light: the look's own, below)
        if (d.lift !== undefined && d.sp && !d.atl) {             // a held or flying piece (Teague's cage, a bolt): its ground point, lifted
          const u = (d.fx - c.ox) / HW, v = (d.fy - c.oy + d.h) / HH, x = (u + v) / 2, y = (v - u) / 2;
          const pot = pots.length ? potAt(pots, x, y) : null;
          if (pot) {                                               // a pot of pitch: Luminati's look, from its own flight (world.js)
            let id = potIds.get(pot); if (!id) potIds.set(pot, (id = ++potN));
            const sx = pot.sx ?? pot.x, sy = pot.sy ?? pot.y, tx = pot.tgt ? pot.tgt.x : pot.x, ty = pot.tgt ? pot.tgt.y : pot.y, done = Math.hypot(x - sx, y - sy), left = Math.hypot(tx - x, ty - y);
            potsNow.push({ key: 'pot:' + id, id: 'pitch_fly', seed: id, age: pot.t || 0, land: null, x: (x - origin.x) / 2, z: (y - origin.y) / 2, tx: (tx - origin.x) / 2, tz: (ty - origin.y) / 2,
              fx: (sx - origin.x) / 2, fz: (sy - origin.y) / 2, r: 0, k: done / Math.max(0.01, done + left), reached: [] });
            continue;
          }
          bits.push({ canvas: bitCanvas(d.sp, !!d.glow), ax: d.sp.ax, ay: d.sp.ay, x: (x - origin.x) / 2, z: (y - origin.y) / 2, lift: d.lift, glow: d.glow ? 1 : 0, flash: (d.look && d.look.flash) || 0 });
          continue;
        }
        if (d.env && !d.atl) {                                  // a farm beast, in the frame Emberlit chose (render/beasts.js)
          const u = (d.fx - c.ox) / HW, v = (d.fy - c.oy + d.h) / HH;
          beasts.push({ id: d.env, x: ((u + v) / 2 - origin.x) / 2, z: ((v - u) / 2 - origin.y) / 2 }); continue;
        }
        if (!d.atl || !d.a || !d.atl.name) continue;
        // the figure's ground point: Emberlit drew it at (fx, fy) = camera + project(x, y, z), z·ZH in d.h
        const u = (d.fx - c.ox) / HW, v = (d.fy - c.oy + d.h) / HH, x = (u + v) / 2, y = (v - u) / 2;
        const fade = d.look ? Math.max(d.look.fade || 0, d.look.dissolve || 0, d.look.ghost ? 0.55 : 0) : 0;
        const X = (x - origin.x) / 2, Z = (y - origin.y) / 2;
        const lk = d.u ? lookOf(d.u) : null;                   // (GDD v1.65: a member's own face and build)
        if (d.u && d.u.boarder && !boarded.has(d.u)) { boarded.add(d.u); surfs.push({ kind: 'surf', x: X, z: Z }); }   // (v1.157: the Grace's boarders up out of the surf)
        actors.push({ name: d.atl.name, cw: d.atl.meta.cw * (d.big || 1), col: d.a.frame, row: d.a.dir, x: X, z: Z, fade, flash: (d.look && d.look.flash) || 0, warn: (d.look && d.look.warn) || 0, key: keyOf(d.u || d.who), look: lk && lk.a, lk: lk ? lk.k : '', role: roleOf(d, sim), see: !!c.rings, ...(d.u && d.foe && CAGE_KINDS.has(d.u.kind) && !d.u.elite ? { empty: true } : {}), ...(d.u && d.foe && d.u.elite && !d.u.boss && ELITE_PARTS.has(d.u.kind) ? { eliteParts: true } : {}), ...(d.mv ? { air: (d.air || 0) / 2, mv: d.mv } : d.air ? { air: d.air / 2 } : {}), ...(d.lod === 1 ? { far: 1 } : d.lod === 2 ? { shadow: 0 } : {}), ...(d.a.mo ? { mo: d.a.mo } : {}), ...(FXP ? fxOf(d, X, Z, holds) : {}) });   // (mo: ?motion=arpg's pose, render/motion.js)   // (H4: the guard-lamp hung on its chain: its air alone)   // (cw: as drawn, a boss 1.3×; key: the same figure each frame, its model's)
        // a named person met in a dungeon (Wren in the Toadking's Mound…): a gold ring at their feet, fight or no fight
        const who = actors[actors.length - 1].key;              // (a ring waits for the one it's under: world.js, his model or his sheet still being fetched)
        if (d.guide) rings.push({ x: X, z: Z, col: GUIDE_RGB, a: 0.9, who });
        // in a fight, a ring at each fighter's feet in its side's colour (Emberlit's footMark), on the ground in 3D
        if (c.rings && d.team !== undefined && TEAM_RGB[d.team] && !(d.look && (d.look.ghost || d.look.dissolve))) {
          rings.push({ x: X, z: Z, col: TEAM_RGB[d.team], a: sim.world.arena || held != null ? 0.9 : 0.55, who, two: d.team === 3 });   // (and on the pass's snow)   // (on the Bowl's sunlit sand a ring at 0.55 all but vanished)
          if (d.uid && d.uid === sim.focusId) mark = { x: X, z: Z };   // the foe a tap set the party on (battle.js focus)
        }
      }
      // the boatmen, idling in their boats (an NPC's idle: eight frames from the atlas's first column, at its 7 a second)
      if (decorFor === built && decor.length) { const fr = Math.floor(now / 143) % 8; decor.forEach((f, i) => actors.push({ name: f.name, col: fr, row: f.row, x: f.x, z: f.z, air: f.air, fade: 0, flash: 0, warn: 0, key: `decor:${i}:${f.name}` })); }
      // the ground a fight churns (battle.js hazards: the Toadking's mud, the Vatwarden's sluice), welling up and sinking away
      const hazards = [];
      for (const hz of (c.battle && c.battle.hazards) || []) {
        if (hz.until <= sim.state.t) continue;
        const fade = Math.max(0, Math.min(1, (hz.until - sim.state.t) / 0.8, (sim.state.t - (hz.from ?? -1e9)) / 0.4));
        // (v1.154: the engineers' pitch, burning: drawn at the size it slows, PITCH_R, a tar-black pool and an ember rim,
        // its flames Luminati's: world.js placePitch; age, key: its splash as it lands, its flames kept by the patch)
        if (hz.kind === 'pitch') { hazards.push({ kind: 'pitch', key: `${hz.from}:${hz.x}:${hz.y}`, age: sim.state.t - (hz.from ?? 0), x: (hz.x - origin.x) / 2, z: (hz.y - origin.y) / 2, r: (hz.r || PITCH_R) / 2, col: [16, 10, 6], rim: [255, 120, 36], a: fade }); continue; }
        hazards.push({ x: (hz.x - origin.x) / 2, z: (hz.y - origin.y) / 2, r: (hz.r * Math.SQRT2) / 2, col: hz.kind === 'sluice' ? [24, 40, 14] : [26, 20, 14], rim: hz.kind === 'sluice' ? [104, 132, 52] : [128, 104, 64], a: fade });
      }
      // (H4) the guard-lamp out of its fight: the boss's own model stood in, hung on its chain over the altar (its idle), or,
      // broken (the sim's lampsBroken), lying on the flags where it fell (its fall's last frame); lampOf draws its chain
      { const st = lampStill(sim, origin); if (st) actors.push(st); }
      state.actors = actors.length; state.rings = rings.length; state.pots = potsNow.length;   // (dev: what this frame stood up)
      const p = sim.state.player, wx = sim.world.kind === 'dungeon' ? null : weatherNow(sim);
      const arena = !!sim.world.arena;                       // (the Bowl's Quarry Ring: a bright day, whatever the hour, convert.js arena)
      api.frame({ dt, focus: [(mx - origin.x) / 2, GROUND_Y, (my - origin.y) / 2], ppu, hour: arena ? ARENA_HOUR : held ?? hourOf(c.t ?? sim.state.t),
        weather: wx && wx.k > 0.3 && (wx.kind === 'rain' || wx.kind === 'snow') ? wx.kind : 'clear',
        fog: wx && wx.kind === 'fog' ? wx.k : 0,                    // (Luminati has no fog weather: its air thickened; Emberlit's overlay drifts the banks)
        hero: [(p.x - origin.x) / 2, (p.y - origin.y) / 2], actors, rings, hazards, beasts, mark, ambient, bits, water: waterOf(c.battle, origin), gates: gatesOf(sim.world, origin, now),
        // Frost Nova and Turn Undead in Luminati's looks (renderer.js spellsNow): their reach at Emberlit's size, as the warnings
        spells: (c.spells || []).map((S) => ({ key: S.key, id: S.id, seed: S.seed, age: S.age, land: S.land, x: (S.x - origin.x) / 2, z: (S.y - origin.y) / 2,
          tx: (S.tx - origin.x) / 2, tz: (S.ty - origin.y) / 2, r: (S.r * Math.SQRT2) / 2, k: S.k || 0, ...(FXP ? { own: !!S.own } : {}), reached: S.reached.map((o) => ({ x: (o.x - origin.x) / 2, z: (o.y - origin.y) / 2 })),
          fx: ((S.fx ?? S.x) - origin.x) / 2, fz: ((S.fy ?? S.y) - origin.y) / 2, air: S.air || 0, hit: S.hit ?? null })).concat(potsNow),   // (fx, fz: where a leap or a dash began; the pitch pots in flight, above)
        // a foe's warning (renderer.js warnsNow): a heavy blow's ring at Emberlit's size (its circles drawn ×√2), a shot's lane
        warns: (c.warns || []).map((w) => ({ x: (w.x - origin.x) / 2, z: (w.y - origin.y) / 2, tx: (w.tx - origin.x) / 2, tz: (w.ty - origin.y) / 2,
          r: ((w.boss ? WARN_R.boss : WARN_R.heavy) * Math.SQRT2) / 2, w: ((w.heavy ? 0.6 : 0.4) * Math.SQRT2) / 2, p: w.p, hit: w.hit, heavy: w.heavy, lane: w.lane })),
        // the Kingstone's tells (battle.js ringTells: battle.tells), each its share wound (p) and, landed, its flash fading
        // (hit), at the size it hits (a sim tile is half a unit: no ×√2, what's drawn is what's hit)
        tells: tellsOf(sim, origin),
        glassGone: fused.length ? goneOf(fused, sim.world) : null,   // (H3: a glassed pilgrim the Glass Prior has woken: its prop gone, its statue too)
        lamp: lampOf(sim, draws, origin),                       // (H4: the guard-lamp's chain and its light, the Barracks Chapel)
        vessel: vesselOf(sim, origin),                          // (T6: the vessel's fire and the Kindler's coat, the Ember Pit)
        ...cagesOf(sim, origin),                                // (the Tithe-Reeve's soul-cages and his shields, G5)
        cagesFree: !greatLit(),                                 // (his lamp broken, every soul-cage stands open out of a fight)
        ringOn: ringOn(renderer, sim),
        beads: beadN,   // (the Tally's beads moved: world.js stepAbacus)   // (a region boss whose window is open in this land: its set piece stands, world.js)
        // (the Reach's bosses, renderer.js puffs: a burst of Luminati's particles each, once: Oruth's hammer's sparks, a
        // wight re-armed, a spoiled piece's smoke, a vent's slag)
        puffs: (c.puffs && c.puffs.length) || surfs.length ? (c.puffs || []).map((q) => ({ kind: q.kind, x: (q.x - origin.x) / 2, z: (q.y - origin.y) / 2, ...(q.span ? spanOf(q.span, origin) : {}) })).concat(surfs.splice(0)) : null,   // (H2: a cornice's stretch, its lip to break away and the powder off its edge)
        ...(FXP ? { holds, fxev: (c.fxEv || []).map((e) => ({ ...e, x: (e.x - origin.x) / 2, z: (e.y - origin.y) / 2, ...(e.r !== undefined ? { r: e.r / 2, w: (e.w || 0) / 2 } : {}), ...(e.ax !== undefined ? { ax: (e.ax - origin.x) / 2, az: (e.ay - origin.y) / 2 } : {}) })), bolts: (c.fxBolts || []).map((b) => ({ id: b.id, kind: b.kind, skill: b.skill, x: (b.x - origin.x) / 2, z: (b.y - origin.y) / 2, dx: b.dx, dz: b.dy })) } : {}),
        blast: c.blast ? { x: (c.blast.x - origin.x) / 2, z: (c.blast.y - origin.y) / 2, k: c.blast.k } : null,   // (a fire landing's light: renderer.js blasts)
        bright: sim.world.kind === 'dungeon' || arena ? 1 : brightAt(reachBright(sim.world.region || 'vale', sim.state.scene, brightFor(sim.world.region || 'vale', sim.state.scene, dial)), c.t ?? sim.state.t),   // (bright.js: the shipped look × the player's dial)
        draw: globalThis.__lumDraw !== false,                   // (dev, tools/capture/rig.mjs: frames stepped and not drawn while a shot settles)
        // the fights' light: Emberlit's fx.js drawn on black into its emissive plane (native px), for Luminati to lay over its
        // picture as light, placed as Emberlit composites its window (CSS px: the plane's origin and a native px's size).
        // In Luminati's own render, not as page layers blended over it: those (plus-lighter, a CSS blur) left the top bar's
        // words soft on a phone's Safari.
        // Its alpha holds each effect's owner's depth key (fx.js flush): Luminati dims an effect where a wall, a prop or
        // a figure nearer the camera stands over it, as Emberlit's own depth plane did (key: a sim x + y, from base by step)
        light: c.emi ? { emi: c.emi, w: c.nvw, h: c.nvh, x: (c.rx - c.ox) * (c.S / c.k), y: (c.ry - c.oy) * (c.S / c.k), px: c.S / c.k,
          key: c.key ? { base: c.key.base, step: c.key.step, origin: origin.x + origin.y } : null } : null,
        // the hero's ember-wisp (Emberlit's carry light): a light at the shoulder, strong underground and by night, gone by day
        carry: arena || held != null ? 0 : sim.world.kind === 'dungeon' ? 1 : CARRY[Math.floor((((c.t ?? sim.state.t) % DAY_S) + DAY_S) % DAY_S / PART_S)] });
    },
  });
  // (the bundle's entry at its build's version, version.json asked for afresh: a browser that kept an old entry built the
  // people from old code against a fresh cast.json, tools/render3d/build.mjs; without it, the entry as it is)
  const at = new URL(vendor, import.meta.url), ver = await fetch(new URL('version.json', at), { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  const mod = await import(ver && ver.v ? `${at.href}?v=${ver.v}` : vendor);
  api = mod.createWorld({ container: box, uiRoot: ui, assets: new URL('../../assets/', import.meta.url).href });
  api.settings({ dof: readGraphics().dof, res: readGraphics().res, quality: readGraphics().quality, figures: new URLSearchParams(location.search).get('figures') === 'sprites' ? 'sprites' : 'models',
    landmarks: ['doors', 'all', 'sprites'].includes(new URLSearchParams(location.search).get('landmarks')) ? new URLSearchParams(location.search).get('landmarks') : 'chosen' });   // (?landmarks=doors|all|sprites: which of our kit's pieces stand in 3D, docs/vale-landmarks-proposal.md §8)   // (?figures=sprites: the atlases, as before the models: docs/dungeon-kit-proposal.md §9)
  let dial = readGraphics().bright;                              // (the menu's Brightness tray: a percentage a part, ui/brightness.js)
  return {
    box, state,
    /** (for checks) the level's origin: a sim point x is Luminati's (x − origin.x) / 2 */
    get origin() { return origin; },
    /** the menu's depth of field, applied at once @param {'soft'|'off'} dof */
    setDof: (dof) => api && api.settings({ dof }),
    /** the menu's resolution, applied at once @param {'sharp'|'balanced'|'fast'} res */
    setRes: (res) => api && api.settings({ res }),
    /** the menu's quality, applied at once @param {'high'|'low'} quality */
    setQuality: (quality) => api && api.settings({ quality }),
    /** the menu's Brightness dial, applied at once @param {import('./settings.js').Bright} b percentages by part (100: as shipped) */
    setBright: (b) => { dial = b; },
    get world() { return api; },
    /** (for checks) a ground point of ours on the screen, CSS px: where Emberlit puts it (its overlay, its taps) and where
     * Luminati draws it; the two should agree to a pixel or two @param {number} x @param {number} y */
    /** (for checks: docs/level-design-rules.md §5) how much of someone standing at a point of ours (sim tiles) the world
     * hides from the camera: six points up a man's height (feet, waist and head, either side), each hidden or not; the
     * share in view and what hid the rest @param {number} x @param {number} y @param {number} [tall] units (a man ≈ 1.75) */
    sees(x, y, tall = 1.75) {
      if (!api || !api.occluded) return null;
      const lx = (x - origin.x) / 2, lz = (y - origin.y) / 2, g = api.ground(lx, lz) ?? GROUND_Y, pts = [];
      for (const h of [0.25, 0.5, 0.9]) for (const s of [-0.18, 0.18]) pts.push([lx + s, g + h * tall, lz + s * 0.3]);
      const hid = api.occluded(pts), n = hid.filter((q) => q === null).length;
      return { seen: n / pts.length, by: [...new Set(hid.filter(Boolean))] };
    },
    probe(x, y) {
      if (!lastC || !api) return null;
      const q = project(x, y, SIM_FLOOR), k = lastC.S / lastC.k;
      return { emberlit: [(lastC.rx + q.sx) * k, (lastC.ry + q.sy) * k], luminati: api.project((x - origin.x) / 2, GROUND_Y, (y - origin.y) / 2) };
    },
  };
}
