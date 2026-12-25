// fx.js — the AAA look's effects (part `fx`, a PROTOTYPE: docs/aaa-look-proposal.md; drawn with fxgpu.js, the skills in
// fxskills.js). What a fight throws up, as things and not as light laid over the picture: a blow's cut, sparks with weight,
// what the struck is made of; a blade's sweep and a bolt's tail; what someone carries (a ward, ice, rime, poison, fire);
// what stays on the floor. Presentation only: the sim says when, where, how far and on whom, and nothing here answers it.
//
// world.js calls, each frame: fxBegin (the clock, the picture's exposure), fxHand as each figure is posed, fxFrost for its
// materials, the skills' own from placeSpells (fxskills.js), fxEnd (the frame's events, the bolts, what's held, sent).
// How bright: every colour is divided by the picture's exposure (light.js lightExposure), so a fire is as bright at noon
// as in the crypt; what smoke and dust catch is the hour's own light.
//
// Loudness (fxmath.js): a foe's warning is never dimmed and draws over all of this (its rims after the cards: warnOver);
// the company's own effects throw fewer cards while one is up, and none past a share of the screen (a fifth on Quality
// low). Low: half the cards and marks, six ribbons for ten and coarser; the same programs.
import * as THREE from 'three';
import { look } from './flags.js';
import { LIGHT, lightExposure } from './light.js';
import { createFxGpu, fxUniforms as U, KIND, MARK } from './fxgpu.js';
import { madeOf, rakes, loudness, createCover, COVER, between, turned, rnd } from './fxmath.js';

export const FX = look('fx');
export { KIND, MARK, rnd };
/** the elements' colours, linear, the brightest channel 1: fxgpu.js ramp() deepens and pales each */
export const COL = {
  fire: [1, 0.44, 0.1], ember: [1, 0.3, 0.05], frost: [0.36, 0.7, 1], arcane: [0.3, 0.52, 1], holy: [1, 0.74, 0.31], life: [0.34, 1, 0.3], steel: [1, 0.82, 0.58], crimson: [1, 0.1, 0.16],
  verdant: [0.34, 1, 0.46], venom: [0.52, 1, 0.12], spirit: [0.22, 1, 0.82], hex: [0.6, 1, 0.16], violet: [0.6, 0.3, 1], white: [0.95, 0.93, 1],
  dust: [0.62, 0.54, 0.44], stone: [0.45, 0.4, 0.34], bone: [0.92, 0.84, 0.68], ice: [0.62, 0.84, 1], soot: [0.16, 0.14, 0.13], shadow: [0.13, 0.11, 0.2], snow: [0.86, 0.92, 1], web: [0.9, 0.88, 0.8], glass: [0.78, 0.7, 1], wood: [0.42, 0.3, 0.18],
};

let kit = /** @type {any} */ (null), game = /** @type {any} */ (null), T = 0, warned = false, screenU = 100, ppu = 40, low = false, nth = 0, frame = 0;
const cover = createCover(), figs = new Map(), trails = new Map(), carried = new Map(), burning = new Map(), bolts = new Map();
const tune = { gain: 1, amb: 1, load: 0 }; let hero = /** @type {number[] | null} */ (null);
const _c = new THREE.Color(), _v = new THREE.Vector3(), _w = new THREE.Vector3(), _im = new THREE.Matrix4();
let flash = { k: 0, x: 0, z: 0, col: COL.fire };
/** the ground's height @param {number} x @param {number} z */
export const H = (x, z) => game.tileMap.getHeight(x, z);
export const now = () => T;
export const isLow = () => low;
export const isWarned = () => warned;
export const seedNext = () => (nth = (nth + 1) % 997) / 997 + 0.013;

/** the batches in the scene, at the quality they'll be drawn in, and their programs compiled with the level's own (world.js
 *  warmOurs), not in the first fight @param {any} g @param {string} quality */
export function fxWarm(g, quality) { if (!FX) return; game = g; low = quality === 'low'; if (ready()) kit.warm(true); }
function ready() {
  const scene = game?.engine?.scene; if (!scene) return false;
  if (kit && kit.low !== low) { kit.dispose(); kit = null; }
  if (!kit) kit = createFxGpu({ low });
  if (kit.cards.mesh.parent !== scene) kit.add(scene);
  return true;
}
/** a level left: nothing of its fights is drawn in the next */
export function fxClear(crystals) { for (const c of carried.values()) if (c.ice && crystals) for (const q of c.ice) crystals.free(q); if (!kit) return; kit.cards.clear(); kit.marks.clear(); cover.clear(); trails.clear(); carried.clear(); burning.clear(); bolts.clear(); }
/** look-dev (world.js settings({ fx })) @param {any} o */
export function fxTune(o) { Object.assign(tune, o); }

/** @param {any} g @param {{ dt: number, quality: string, ppu: number, warns: any[], tells: any[], hero: number[] | null }} f */
export function fxBegin(g, f) {
  game = g; low = f.quality === 'low'; if (!ready()) return;
  T += Math.max(0, Math.min(0.1, f.dt || 0)); if (T > 3000) { T = 0; fxClear(ices); }   // (a float's seconds stay fine-grained)
  const cam = g.engine.camera, R = g.engine.renderer, E = LIGHT ? lightExposure() : R.toneMappingExposure * (g.postfx?.settings?.grade?.exposure ?? 1), L = g.lighting;
  U.uT.value = T; U.uE.value = tune.gain / Math.max(0.05, E);
  const m = cam.matrixWorld.elements; U.uR.value.set(m[0], m[1], m[2]); U.uU.value.set(m[4], m[5], m[6]); U.uF.value.set(m[8], m[9], m[10]);
  // what a white thing would show in this light: the fill and half the key, and a floor under it (a lamp or the fight's own
  // light is always by), so smoke is never a black hole and never whiter than the ground it's over
  const q = U.uAmb.value; q.setScalar(0.2 / Math.max(0.05, E));
  if (L?.hemi) { _c.copy(L.hemi.color).multiplyScalar(L.hemi.intensity * 0.26); q.x += _c.r; q.y += _c.g; q.z += _c.b; }
  if (L?.sun) { _c.copy(L.sun.color).multiplyScalar(L.sun.intensity * 0.15); q.x += _c.r; q.y += _c.g; q.z += _c.b; }
  { const l = (q.x + q.y + q.z) / 3; q.set(q.x + (l * 1.06 - q.x) * 0.6, q.y + (l - q.y) * 0.6, q.z + (l * 0.92 - q.z) * 0.6); }   // (most of the way to a lamplit grey: a crypt's blue fill alone made every breath of dust indigo)
  q.multiplyScalar(tune.amb);
  screenU = (innerWidth * innerHeight) / (f.ppu * f.ppu); ppu = f.ppu;
  // a warning up near the hero: a heavy blow, a lane, a boss's tell (Lucan's song is no blow)
  const near = (o) => !f.hero || Math.hypot((o.tx ?? o.x) - f.hero[0], (o.tz ?? o.z) - f.hero[1]) < 6;
  warned = (f.warns || []).some((w) => w.heavy && !(w.hit > 0) && near(w)) || (f.tells || []).some((t) => t.kind !== 'canticle' && !(t.hit > 0) && near(t));
  frame++; hero = f.hero; flash.k *= Math.exp(-(f.dt || 0) / 0.09);
}

// ── the pieces every effect is made from ──────────────────────────────────────────────────────────────────────────────
const SOFT = new Set([KIND.fire, KIND.dust]);
/** a card (fxgpu.js card), its smoke and dust left out past the screen's share @param {any} o */
export function card(o) {
  if (!kit) return;
  if (o.gy === undefined) o.gy = H(o.x, o.z);
  if (!o.hold && SOFT.has(o.kind)) { const r = (o.s1 ?? o.s0 ?? o.s) * 0.8; if (!cover.room(T, Math.PI * r * r * 0.7, screenU * COVER[low ? 'low' : 'high'], (o.life || 1) * 0.8)) return; }
  kit.card(o);
}
/** a mark on the floor, a breath over it @param {any} o */
export function mark(o) { if (!kit) return; o.y = H(o.x, o.z) + 0.035; kit.mark(o); }
/** a moment's light on the floor and the people, where no spell holds one (world.js: the spells' light) */
export function flare(x, z, k, col) { if (k > flash.k) flash = { k, x, z, col }; }
/** how many of n, at this loudness and quality (one at least) @param {number} n @param {number} [k] */
export const count = (n, k = 1) => Math.max(1, Math.round(n * k * (low ? 0.6 : 1)));

/** sparks thrown from (x, y, z) along (dx, dz), with weight: they fall, bounce once and go out @param {any} o */
export function sparks(o) {
  const s = o.seed ?? seedNext(), l = Math.hypot(o.dx || 0, o.dz || 0), n = o.n;
  for (let i = 0; i < n; i++) {
    const a = l > 1e-3 ? Math.atan2(o.dz, o.dx) + (rnd(s, i) - 0.5) * (o.spread ?? 1.5) : rnd(s, i) * Math.PI * 2, sp = o.speed * (0.45 + 0.75 * rnd(s, i + 20));
    card({ kind: KIND.spark, x: o.x, y: o.y, z: o.z, vx: Math.cos(a) * sp, vy: (o.up ?? 2.4) * (0.4 + 0.9 * rnd(s, i + 40)), vz: Math.sin(a) * sp, g: o.g ?? 13, drag: o.drag ?? 1.4, life: (o.life ?? 0.42) * (0.6 + 0.7 * rnd(s, i + 60)), s0: (o.s ?? 0.034) * (0.7 + 0.6 * rnd(s, i + 80)), s1: 0.012, as: 0.045, heat: o.heat ?? 1, col: o.col, bias: 1.1, seed: s });
  }
}
/** solid pieces thrown, turning over, that bounce and lie a moment @param {any} o */
export function shards(o) {
  const s = o.seed ?? seedNext(), l = Math.hypot(o.dx || 0, o.dz || 0);
  for (let i = 0; i < o.n; i++) {
    const a = l > 1e-3 ? Math.atan2(o.dz, o.dx) + (rnd(s, i + 100) - 0.5) * (o.spread ?? 2) : rnd(s, i + 100) * Math.PI * 2, sp = o.speed * (0.4 + 0.8 * rnd(s, i + 120)), z = (o.s ?? 0.07) * (0.6 + 0.8 * rnd(s, i + 140));
    card({ kind: KIND.shard, x: o.x + Math.cos(a) * 0.14, y: o.y + (rnd(s, i + 260) - 0.5) * 0.35, z: o.z + Math.sin(a) * 0.14, vx: Math.cos(a) * sp, vy: (o.up ?? 2.6) * (0.5 + 0.8 * rnd(s, i + 160)), vz: Math.sin(a) * sp, g: 15, drag: 0.7, life: (o.life ?? 0.75) * (0.7 + 0.6 * rnd(s, i + 180)), s0: z, s1: z * 0.8, as: 1.3 + rnd(s, i + 200), rot: rnd(s, i + 220) * 6.3, spin: (rnd(s, i + 240) - 0.5) * 16, heat: o.heat ?? 0, col: o.col, bias: 1, seed: i });
  }
}
/** thorned roots up out of the floor round (x, z), d from it, leaning in on what's there; k their size, for `life` s
 * @param {number} x @param {number} z @param {number} d @param {number} n @param {number} k @param {number} life @param {number} [delay] */
export function roots(x, z, d, n, k, life, delay = 0) {
  const s = seedNext(), y = H(x, z);
  for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + s * 6, D = d * (0.95 + 0.25 * rnd(s, i)), h = (0.36 + 0.24 * rnd(s, i + 9)) * k, lean = Math.cos(a) * 0.707 - Math.sin(a) * 0.707; card({ kind: KIND.shard, x: x + Math.cos(a) * D, y: y + 0.02, z: z + Math.sin(a) * D, vy: h * 8.5, drag: 9, life, delay: delay + 0.02 * i, s0: h * 0.36, s1: h * 0.38, as: 2.7, rot: lean * 0.55, col: i % 3 === 1 ? [0.3, 0.36, 0.14] : [0.42, 0.29, 0.17], heat: 0.06, bias: 0.5, seed: 0, gy: -99 }); }
}
/** dust: kicked out along (dx, dz), or all round @param {any} o */
export function dust(o) {
  const s = o.seed ?? seedNext(), l = Math.hypot(o.dx || 0, o.dz || 0);
  for (let i = 0; i < o.n; i++) {
    const a = l > 1e-3 ? Math.atan2(o.dz, o.dx) + (rnd(s, i + 300) - 0.5) * 1.4 : ((i + rnd(s, i + 300) * 0.7) / o.n) * Math.PI * 2, sp = (o.speed ?? 1.6) * (0.6 + 0.6 * rnd(s, i + 320)), k = o.r || 0;
    card({ kind: KIND.dust, x: o.x + Math.cos(a) * k, y: o.y ?? H(o.x, o.z) + 0.12, z: o.z + Math.sin(a) * k, vx: Math.cos(a) * sp, vy: (o.up ?? 0.5) * (0.5 + rnd(s, i + 340)), vz: Math.sin(a) * sp, drag: o.drag ?? 3.2, g: o.g ?? -0.25, life: (o.life ?? 0.75) * (0.75 + 0.5 * rnd(s, i + 360)), delay: o.delay,
      s0: (o.s0 ?? 0.12) * (0.8 + 0.4 * rnd(s, i + 380)), s1: (o.s1 ?? 0.42) * (0.75 + 0.5 * rnd(s, i + 400)), rot: 0, dens: o.dens ?? 0.42, heat: o.heat ?? 0, col: o.col || COL.dust, bias: o.bias ?? 0.5, seed: rnd(s, i + 420) * 9 });
  }
}
/** fire that swells, cools and goes up as smoke @param {any} o */
export function fire(o) {
  const s = o.seed ?? seedNext();
  for (let i = 0; i < o.n; i++) {
    const a = ((i + rnd(s, i + 500) * 0.8) / o.n) * Math.PI * 2, sp = (o.speed ?? 2) * (0.35 + 0.8 * rnd(s, i + 520)), r = (o.r ?? 0.2) * rnd(s, i + 540);
    card({ kind: KIND.fire, x: o.x + Math.cos(a) * r, y: o.y + (rnd(s, i + 560) - 0.4) * (o.r ?? 0.2) * 1.4, z: o.z + Math.sin(a) * r, vx: Math.cos(a) * sp, vy: (o.up ?? 1.1) * (0.4 + rnd(s, i + 580)), vz: Math.sin(a) * sp, drag: o.drag ?? 4.2, g: o.g ?? -0.9, life: (o.life ?? 0.95) * (0.75 + 0.5 * rnd(s, i + 600)), delay: (o.stagger ?? 0) * rnd(s, i + 620),
      s0: (o.s0 ?? 0.24) * (0.8 + 0.4 * rnd(s, i + 640)), s1: (o.s1 ?? 0.7) * (0.75 + 0.5 * rnd(s, i + 660)), heat: (o.heat ?? 1) * (0.85 + 0.25 * rnd(s, i + 680)), dens: o.dens ?? 0.8, col: o.col || COL.fire, bias: 1, seed: rnd(s, i + 700) * 9 });
  }
}
/** a cut across someone: one tapered stroke, lying as the blow went @param {any} o */
export function cut(o) {
  const sx = (o.dx || 0) * U.uR.value.x + (o.dz || 0) * U.uR.value.z, sy = (o.dx || 0) * U.uU.value.x + (o.dz || 0) * U.uU.value.z;
  card({ kind: o.claw ? KIND.claw : KIND.streak, x: o.x, y: o.y, z: o.z, life: o.life ?? 0.14, s0: (o.w ?? 0.16), s1: (o.w ?? 0.16) * 1.15, as: (o.len ?? 0.55) / (o.w ?? 0.16), rot: (Math.hypot(sx, sy) > 1e-3 ? Math.atan2(-sx, sy) : 0) + (o.tilt ?? 0), heat: o.heat ?? 1, dens: 0.35, col: o.col, bias: 1.3, delay: o.delay, seed: o.seed ?? 0 });
}
/** a ring running out over the floor, u its way (0..1): held, so its reach is the sim's @param {any} o */
export function ring(o) { mark({ hold: true, kind: MARK.ring, x: o.x, z: o.z, r: o.r, prog: Math.min(1, 1 - (1 - o.u) * (1 - o.u)), amp: (o.amp ?? 1) * (1 - o.u) * (1 - o.u * 0.4), col: o.col, seed: o.seed ?? 0.3, life: 1 }); }

// ── ribbons ───────────────────────────────────────────────────────────────────────────────────────────────────────────
const SAMPLES = 24, _o = new Float32Array(6);
/** a trail by its key: samples of two edges and when each was taken @param {string} key @param {number} life @param {number[]} col @param {number} gain @param {number} kind 0 a blade, 1 a tail */
export function trail(key, life, col, gain, kind = 0) {
  let t = trails.get(key); if (!t) trails.set(key, (t = { p: new Float32Array(SAMPLES * 6), at: new Float32Array(SAMPLES), n: 0, seed: seedNext() * 7, life, col, gain, kind, w: 1, last: T }));
  t.life = life; t.col = col; t.gain = gain; t.kind = kind; return t;
}
/** its next sample (a cut of the ribbon: the inner side, the outer) */
export function sample(t, ax, ay, az, bx, by, bz) {
  if (t.n && T - t.at[t.n - 1] < 1e-4) t.n--;                  // (a frame of no time: the same sample again)
  if (t.n === SAMPLES) { t.p.copyWithin(0, 6); t.at.copyWithin(0, 1); t.n--; }
  const i = t.n * 6; t.p[i] = ax; t.p[i + 1] = ay; t.p[i + 2] = az; t.p[i + 3] = bx; t.p[i + 4] = by; t.p[i + 5] = bz; t.at[t.n++] = T;
}
/** a tail's sample: a point, its width across its way on the screen */
export function tail(key, x, y, z, w, col, life = 0.16, gain = 1) {
  const t = trail(key, life, col, gain, 1); t.w = w;
  if (t.n) { const i = (t.n - 1) * 6, px = (t.p[i] + t.p[i + 3]) / 2, py = (t.p[i + 1] + t.p[i + 4]) / 2, pz = (t.p[i + 2] + t.p[i + 5]) / 2; _v.set(x - px, y - py, z - pz); if (_v.lengthSq() < 1e-6) return; _w.copy(_v).cross(U.uF.value).normalize().multiplyScalar(w / 2); t.wx = _w.x; t.wy = _w.y; t.wz = _w.z;
    if (t.n === 1) { t.p[0] = px - _w.x; t.p[1] = py - _w.y; t.p[2] = pz - _w.z; t.p[3] = px + _w.x; t.p[4] = py + _w.y; t.p[5] = pz + _w.z; } }
  sample(t, x - (t.wx || 0), y - (t.wy || 0), z - (t.wz || 0), x + (t.wx || 0), y + (t.wy || 0), z + (t.wz || 0));
}
/** a crescent standing now, not a trail: drawn whole this frame, thinning to its horns (a wave run down a lane, a great
 *  blade's sweep at its height), or to its tail alone (trail: a blade going round). About (x, z), `tip` how far its far
 *  side is raised and its near side let down, so it's turned to the eye and is never seen edge on, whichever way it runs;
 *  over: how far toward the eye it's drawn, past whoever stands in it @param {any} o */
export function crescent(o) { if (kit && arcs.length < 5) arcs.push(o); }
/** a cord of light standing now from (ax, ay, az) to (bx, by, bz), wavering, a swell of it going along (at: 0..1) @param {any} o */
export function cord(o) { if (kit && cords.length < 6) cords.push(o); }
const arcs = [], cords = []; let ices = /** @type {any} */ (null);   // (ices: the ice batch fxEnd was last handed)
function buildRibbons() {
  kit.ribbonStart(); let left = low ? 6 : 10; const F = U.uF.value, fl = Math.hypot(F.x, F.z) || 1, fx = -F.x / fl, fz = -F.z / fl;   // (the way off into the picture, on the floor)
  for (const o of arcs) {
    left--; const N = Math.min(kit.SEG, Math.max(8, Math.ceil(o.half * 2 * o.r1 * ppu / (low ? 11 : 8)))), k = 0.001 + Math.min(3.9, o.over ?? 0.5) / 4, tip = o.tip || 0, y0 = o.y;
    for (let i = 0; i < N; i++) { const f = (i / (N - 1)) * 2 - 1, a = o.a + f * o.half, c = Math.cos(a), s = Math.sin(a), w = o.trail ? (1 - (1 - f) / 2) * (f > 0.8 ? (1 - f) * 5 : 1) : 1 - f * f, r1 = o.r1, r0 = r1 - (o.r1 - o.r0) * w, up = (c * fx + s * fz) * tip;
      kit.section(i === 0, o.x + c * r0, y0 + up * r0, o.z + s * r0, o.x + c * r1, y0 + up * r1 + (o.up || 0) * w, o.z + s * r1, Math.min(0.98, (o.age || 0) + 0.06 + (o.trail ? (1 - f) * (o.trail === 1 ? 0.42 : o.trail) : Math.abs(f) * 0.4)), k, 0.31, o.col, o.gain); }
  }
  for (const o of cords) {
    left--; const N = low ? 12 : 20, dx = o.bx - o.ax, dy = o.by - o.ay, dz = o.bz - o.az, l = Math.hypot(dx, dz) || 1;
    const P = (v) => { const e = Math.sin(v * Math.PI), q = Math.sin(v * 7 + o.ph) * o.wob * e; _v.set(o.ax + dx * v - (dz / l) * q, o.ay + dy * v + e * (o.lift || 0) + Math.cos(v * 7 + o.ph) * o.wob * 0.6 * e, o.az + dz * v + (dx / l) * q); return _v; };
    for (let i = 0; i < N; i++) { const v = i / (N - 1); P(Math.min(1, v + 0.02)); const px = _v.x, py = _v.y, pz = _v.z; P(Math.max(0, v - 0.02)); _w.set(px - _v.x, py - _v.y, pz - _v.z).cross(F).normalize().multiplyScalar(o.w / 2); P(v);
      kit.section(i === 0, _v.x - _w.x, _v.y - _w.y, _v.z - _w.z, _v.x + _w.x, _v.y + _w.y, _v.z + _w.z, Math.min(0.92, 0.14 + (o.at === undefined ? 0.2 : Math.min(0.46, Math.abs(v - o.at) * 1.2)) + 0.36 * (1 - Math.min(1, Math.min(v, 1 - v) * 9))), 1.35, o.seed || 0.2, o.col, o.gain); }
  }
  arcs.length = cords.length = 0;
  for (const [key, t] of trails) {
    if (!t.n || T - t.at[t.n - 1] > t.life) { trails.delete(key); continue; }
    if (t.n < 2 || left-- <= 0) continue;
    // (newest first: the hot end is always drawn, the tail is what's let go when it runs out of room. A cut every few
    // pixels its edge ran, so a wide sweep shows no corners and a small one spends little; never more than 12° apart)
    const m = t.n - 1; let all = 0, far = 0; for (let j = m; j > 0; j--) { if (T - t.at[j] > t.life) break; all += turned(t.p, j, j - 1); const a = j * 6 + 3, b = a - 6; far += Math.hypot(t.p[a] - t.p[b], t.p[a + 1] - t.p[b + 1], t.p[a + 2] - t.p[b + 2]); }
    const step = Math.max(Math.min(0.21, (low ? 11 : 8) / Math.max(1, far * ppu / Math.max(0.05, all))), all / (kit.SEG - m - 1)); let n = 0, first = true;
    for (let j = m; j > 0 && n < kit.SEG; j--) { const sub = Math.max(1, Math.ceil(turned(t.p, j, j - 1) / step)); for (let s = 0; s < sub + (j === 1 ? 1 : 0) && n < kit.SEG; s++) {
      const u = s / sub, at = t.at[j] + (t.at[j - 1] - t.at[j]) * u, age = (T - at) / t.life; if (age > 1.02) { j = 0; break; }
      between(t.p, j, j - 1, u, _o, Math.min(m, j + 1), Math.max(0, j - 2)); kit.section(first, _o[0], _o[1], _o[2], _o[3], _o[4], _o[5], Math.min(1, age), t.kind + 0.125, t.seed, t.col, t.gain); first = false; n++;
    } }
  }
  kit.ribbonEnd();
}

// ── the figures: where they are, their hands, what's on them ──────────────────────────────────────────────────────────
/** as each is posed (world.js placeFigure): its blade sampled through a swing (a.sw: renderer.js swingOf) @param {any} f @param {any} a @param {any} hand world.js handsOfFig */
export function fxHand(f, a, hand) {
  if (!kit) return;
  let q = figs.get(a.key); if (!q) figs.set(a.key, (q = { a: null, hand: null, n: 0 })); q.a = a; q.hand = hand; q.n = frame;
  if (hand) for (const sl of hand.slots) if (sl.held) { const h = sl.held; _im.copy(sl.bone.matrixWorld).invert().multiply(h.o.matrixWorld); sl.tip.copy(h.a).applyMatrix4(_im); sl.end.copy(h.b).applyMatrix4(_im); }
  const sw = a.sw; if (!sw || !hand) return;
  const a0 = sw.heavy ? -0.17 : -0.11, a1 = sw.heavy ? 0.1 : 0.075;
  if (sw.k !== 'arc' || sw.r < a0 || sw.r > a1) { if (sw.k === 'cast') gather(sw, hand, a); else if (sw.k === 'stab') thrust(sw, hand, a); return; }
  if (hand.slots.length > 1 && low) { /* one blade is enough */ }
  hand.slots.forEach((sl, k) => {
    if (sl.name !== 'r' && (!sw.thin || low)) return;
    tipOf(sl); const t = trail(a.key + ':' + sl.name, sw.heavy ? 0.19 : 0.14, sw.col, sw.gain * (sw.heavy ? 1.35 : 0.95), 0), inn = Math.min(0.92, sw.heavy ? 0.85 : 0.68);   // (how much of the blade, tip to grip, the ribbon takes in)
    sample(t, _v.x + (_w.x - _v.x) * inn, _v.y + (_w.y - _v.y) * inn, _v.z + (_w.z - _v.z) * inn, _v.x + (_v.x - _w.x) * 0.05, _v.y + (_v.y - _w.y) * 0.05, _v.z + (_v.z - _w.z) * 0.05); void k;
  });
}
function tipOf(sl) { _v.copy(sl.tip).applyMatrix4(sl.bone.matrixWorld); _w.setFromMatrixPosition(sl.bone.matrixWorld); }
/** a held thing's two ends in its slot's space, from its longest mesh's own box: tip the one farther from the grip. One that
 *  turns in the hand as the pose does (figure.js plumb: a staff kept upright) is given back, with its ends in its own
 *  space, and they're found again each frame (fxHand): kept as they stood once, a spell gathered beside the hat
 * @param {any} bone @param {THREE.Matrix4} inv the slot's place in the world, undone @param {THREE.Vector3} tip @param {THREE.Vector3} end */
export function fxEnds(bone, inv, tip, end) {
  let best = 0, held = null; const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), s = new THREE.Vector3(), la = new THREE.Vector3(), lb = new THREE.Vector3();
  bone.traverse((/** @type {any} */ o) => {
    if (!o.isMesh || !o.visible || o === bone || !o.geometry.boundingBox) return;
    const B = o.geometry.boundingBox; B.getCenter(c); B.getSize(s); const ax = s.x >= s.y && s.x >= s.z ? 'x' : s.y >= s.z ? 'y' : 'z';
    a.copy(c); b.copy(c); a[ax] = B.max[ax]; b[ax] = B.min[ax]; la.copy(a); lb.copy(b); a.applyMatrix4(o.matrixWorld).applyMatrix4(inv); b.applyMatrix4(o.matrixWorld).applyMatrix4(inv);
    const l = a.distanceTo(b); if (l <= best) return; best = l; const far = a.lengthSq() >= b.lengthSq(); tip.copy(far ? a : b); end.copy(far ? b : a);
    let hung = false; for (let q = o; q && q !== bone; q = q.parent) if (q.userData.hang) hung = true;
    held = hung ? { o, a: (far ? la : lb).clone(), b: (far ? lb : la).clone() } : null;
  });
  return held;
}
/** the head of what a caster holds: a wand's the end far from the hand; a staff, held by its middle, whichever end is up.
 *  A little in from the end: the middle of what's on it. Left in _v */
const _e = new THREE.Vector3();
function headOf(sl) {
  tipOf(sl); const long = sl.end && !sl.held && sl.tip.length() > sl.end.length() * 1.7; _e.copy(sl.end || sl.tip).applyMatrix4(sl.bone.matrixWorld);
  if (!long && _e.y > _v.y + 0.1) { _w.copy(_v); _v.copy(_e); _e.copy(_w); }
  _v.lerp(_e, 0.07);
}
/** a caster's gathering at the head of the staff, and its release: drawn in, never hanging there */
function gather(sw, hand, a) {
  const sl = hand.slots[0]; headOf(sl); const x = _v.x, y = _v.y, z = _v.z;
  if (sw.r < 0) {
    const u = Math.max(0, 1 + sw.r / Math.max(0.12, sw.wind)); card({ hold: true, kind: KIND.glow, x, y, z, s: 0.14 + 0.24 * u * (sw.heavy ? 1.3 : 1), heat: (0.3 + 0.5 * u) * sw.gain, dens: 0.05, col: sw.col, bias: 1.2 });
    const key = 'g' + a.key, last = bolts.get(key) || 0; if (T - last > (low ? 0.09 : 0.055)) { bolts.set(key, T); const s = seedNext(), an = rnd(s, 1) * 6.28, r = 0.3 + 0.25 * rnd(s, 2), li = 0.16;
      card({ kind: KIND.spark, x: x + Math.cos(an) * r, y: y + (rnd(s, 3) - 0.3) * r, z: z + Math.sin(an) * r, vx: -Math.cos(an) * r / li, vy: -(rnd(s, 3) - 0.3) * r / li, vz: -Math.sin(an) * r / li, g: 0, drag: 0, life: li, s0: 0.02, s1: 0.012, as: 0.05, heat: 0.9 * sw.gain, col: sw.col, gy: -99, bias: 1.2 }); }
  } else if (sw.r < 0.12) card({ hold: true, kind: KIND.glow, x, y, z, s: 0.34 + 1.6 * sw.r, heat: 1.2 * sw.gain * (1 - sw.r / 0.12), dens: 0.2, col: sw.col, bias: 1.2 });
}
/** a thrust: the point's own streak, along the blade */
function thrust(sw, hand) {
  if (sw.r < -0.05 || sw.r > 0.1) return; const sl = hand.slots[0]; tipOf(sl); const dx = _v.x - _w.x, dy = _v.y - _w.y, dz = _v.z - _w.z, R = U.uR.value, Uu = U.uU.value, sx = dx * R.x + dy * R.y + dz * R.z, sy = dx * Uu.x + dy * Uu.y + dz * Uu.z;
  card({ hold: true, kind: KIND.streak, age: Math.max(0.12, (sw.r + 0.05) / 0.17), x: _v.x - dx * 0.1, y: _v.y - dy * 0.1, z: _v.z - dz * 0.1, s: 0.1, as: 5.5, rot: Math.atan2(-sx, sy), heat: 0.9 * sw.gain, dens: 0.2, col: sw.col, bias: 0.9 });
}
/** the head of the staff of whoever stands at (x, z), world units, or null @returns {number[] | null} */
export function staffAt(x, z) {
  let best = null, bd = 0.6; for (const q of figs.values()) { const d = Math.hypot(q.a.x - x, q.a.z - z); if (q.n === frame && q.hand && d < bd) { bd = d; best = q; } }
  if (!best) return null; headOf(best.hand.slots[0]); return [_v.x, _v.y, _v.z];
}
/** whoever stands nearest (x, z), within r: its place this frame @returns {any} */
export function bodyAt(x, z, r = 0.5) { let best = null, bd = r; for (const [key, q] of figs) { const d = Math.hypot(q.a.x - x, q.a.z - z); if (q.n === frame && d < bd) { bd = d; best = { key, x: q.a.x, z: q.a.z }; } } return best; }
/** set alight for `s` seconds: flames on the body that go with it (a fire's landing: the sim keeps no burn) */
export function alight(x, z, s = 0.9) { const b = bodyAt(x, z, 0.7); if (b) burning.set(b.key, { until: T + s, from: T, life: s, seed: seedNext() * 5 }); }

/** a figure's own materials under what's on it: ice (k 0..1), a chill, a poison's pallor. After world.js sets its light
 * @param {any} f @param {{ ice?: number, sick?: number } | undefined} st @param {boolean} relit its glow was written this frame */
/* (a figure in the look's own material, look/figures.js, wears its frost and its poison there: uFigSt) */
export function fxFrost(f, st, relit) {
  const ice = st?.ice || 0, sick = st?.sick || 0, key = ice || sick ? Math.round(ice * 20) * 100 + Math.round(sick * 20) : 0;
  if (!relit && (f.fxIce || 0) === key) return; if (!key && !f.fxIce) return; f.fxIce = key;
  for (const q of f.mats) {
    const m = q.m; if (!m.color || m.userData.figAdd) continue; if (!q.fx0) q.fx0 = { c: m.color.clone(), r: m.roughness };
    m.color.copy(q.fx0.c); if (m.roughness !== undefined) m.roughness = q.fx0.r; if (!relit && m.emissive && !q.own && q.base) { m.emissive.copy(q.base); m.emissiveIntensity -= q.fx0.up || 0; } q.fx0.up = 0;   // (its glow as it was before the last frost was laid on it)
    if (ice) { const k = ice * 0.85; m.color.r *= 1 - 0.62 * k; m.color.g *= 1 - 0.12 * k; m.color.b *= 1 + 0.75 * k; if (m.roughness !== undefined) m.roughness += (0.22 - m.roughness) * k; }
    if (sick) { m.color.r *= 1 - 0.3 * sick; m.color.g *= 1 + 0.12 * sick; m.color.b *= 1 - 0.45 * sick; }
    if (ice && m.emissive && !q.own) { m.emissive.lerp(_c.setRGB(0.2, 0.52, 0.95), 0.8 * ice); m.emissiveIntensity += q.fx0.up = 0.3 * ice; }
  }
}

// ── the frame's own: events, bolts, what's carried ────────────────────────────────────────────────────────────────────
const WORLD_UP = 0.98;
const EVENT = {
  /** a blow lands: a cut lying as it went, sparks off it, and what the struck is made of. A heavy one shakes the floor */
  hit(e) {
    let dx = e.x - e.ax, dz = e.z - e.az; const l = Math.hypot(dx, dz); if (l > 1e-3) { dx /= l; dz /= l; } else { dx = 0.7; dz = 0.7; }
    const k = loudness(e.party ? 'boss' : e.own ? 'hero' : 'plain', warned && !e.party), big = e.big || 1, s = seedNext(), y0 = H(e.x, e.z), y = y0 + 0.92 * big, x = e.x - dx * 0.16, z = e.z - dz * 0.16, strong = e.heavy || e.crit, tilt = (e.far ? 0 : (rnd(s, 1) < 0.5 ? -1 : 1) * (0.65 + 0.5 * rnd(s, 2)));   // (across the blow, aslant)
    const claw = !e.far && rakes(e.src);
    const mine = e.party ? 0.75 : 1;                            // (what the company takes: a shorter mark, its red in the number and the figure's flinch)
    if (!e.far || strong) cut({ x, y, z, dx, dz, tilt: claw ? 0.6 : tilt, claw, col: e.col, len: (e.heavy ? 0.95 : e.crit ? 0.8 : 0.46) * (claw ? 0.7 : 1) * mine, w: (e.heavy ? 0.2 : e.crit ? 0.16 : 0.1) * (claw ? 2.1 : 1), life: e.heavy ? 0.17 : e.crit ? 0.15 : 0.1, heat: (strong ? 1.15 : 0.75) * (0.7 + 0.3 * k) * mine });
    if (e.heavy && e.crit) cut({ x, y, z, dx, dz, tilt: tilt + 1.2, col: e.col, len: 0.75, w: 0.13, life: 0.18, delay: 0.03, heat: 1 });
    const made = madeOf(e.kind), hard = made === 'plate' || made === 'stone' || made === 'bone' || made === 'glass';
    sparks({ x, y, z, dx, dz, n: count((e.heavy ? 11 : e.crit ? 8 : 4) * (hard ? 1.2 : 0.8), k), speed: e.heavy ? 4.6 : 3.4, up: e.heavy ? 3 : 2.3, col: made === 'plate' || made === 'bone' ? COL.steel : e.col, heat: 0.95, seed: s });
    if (made === 'bone') shards({ x, y, z, dx, dz, n: count(strong ? 5 : 2, k), speed: 2.6, col: COL.bone, s: 0.05 });
    else if (made === 'stone') shards({ x, y, z, dx, dz, n: count(strong ? 6 : 3, k), speed: 2, col: COL.stone, s: 0.075 });
    else if (made === 'glass') shards({ x, y, z, dx, dz, n: count(strong ? 8 : 4, k), speed: 2.8, col: COL.glass, heat: 0.5, s: 0.07 });
    else if (made === 'wood') shards({ x, y, z, dx, dz, n: count(strong ? 5 : 2, k), speed: 2.2, col: COL.wood, s: 0.07 });
    else if (made === 'shell') shards({ x, y, z, dx, dz, n: count(strong ? 4 : 2, k), speed: 2, col: COL.soot, s: 0.05 });
    if (!hard || strong) dust({ x, y: y - 0.1, z, dx, dz, n: count(strong ? 3 : 1, k), speed: 1.3, s0: 0.1, s1: 0.34, dens: made === 'spirit' ? 0.2 : 0.34, heat: made === 'spirit' ? 0.25 : 0, col: made === 'spirit' ? COL.spirit : COL.dust, life: 0.5, bias: 1.1 });
    if (e.heavy) {
      const bx = e.x + dx * 0.25, bz = e.z + dz * 0.25;
      dust({ x: e.x, z: e.z, n: count(6, k), speed: 2.1, r: 0.2, s0: 0.12, s1: 0.46, dens: 0.4 });
      if (e.quake) { mark({ kind: MARK.crack, x: e.x, z: e.z, r: 0.95 * big, rot: rnd(s, 5) * 6, col: e.col, life: 4.5, fade: 2.5, seed: s * 9 }); shards({ x: e.x, y: y0 + 0.1, z: e.z, n: count(7, k), speed: 2.4, up: 3.4, col: COL.stone, s: 0.07 }); }
      else if (!e.far) mark({ kind: MARK.gouge, x: bx, z: bz, r: 0.46, r2: 0.2, rot: Math.atan2(dz, dx) + Math.PI / 2 + tilt * 0.3, col: e.col, life: 6, fade: 3, seed: s * 9 });
      flare(e.x, e.z, 0.75 * k, e.col);
    } else if (e.crit) flare(e.x, e.z, 0.4 * k, e.col);
  },
  /** a bolt lands */
  burst(e) {
    const y = H(e.x, e.z) + WORLD_UP * 0.95;
    if (e.fire) { fire({ x: e.x, y: y - 0.15, z: e.z, n: count(4, loudness('ally', warned) * 1.3), r: 0.14, speed: 1.5, s0: 0.16, s1: 0.42, life: 0.7, col: COL.fire }); sparks({ x: e.x, y, z: e.z, n: count(8), speed: 3, up: 3, col: COL.fire }); mark({ kind: MARK.scorch, x: e.x, z: e.z, r: 0.5, col: COL.fire, amp: 0.8, life: 5, fade: 3, seed: seedNext() * 9 }); alight(e.x, e.z, 0.5); flare(e.x, e.z, 1.1, COL.fire); }
    else if (e.kind === 'web') { mark({ kind: MARK.goo, x: e.x, z: e.z, r: 0.55, col: COL.web, life: 5, fade: 2, seed: seedNext() * 9 }); shards({ x: e.x, y, z: e.z, n: count(5), speed: 1.6, up: 1.8, s: 0.05, col: COL.web }); dust({ x: e.x, y, z: e.z, n: 2, speed: 0.8, s0: 0.1, s1: 0.32, col: COL.web, dens: 0.4 }); }
    else if (e.dull) { sparks({ x: e.x, y, z: e.z, n: count(3), speed: 1.8, up: 1.6, col: e.col, heat: 0.8 }); dust({ x: e.x, y: y - 0.1, z: e.z, n: 1, speed: 0.6, s0: 0.08, s1: 0.26, life: 0.45, bias: 1.1 }); }
    else { card({ kind: KIND.glow, x: e.x, y, z: e.z, life: 0.16, s0: 0.25, s1: 0.6, heat: 0.95, dens: 0.3, col: e.col, bias: 1.2 }); sparks({ x: e.x, y, z: e.z, n: count(7), speed: 2.8, up: 2, g: 9, col: e.col }); dust({ x: e.x, y, z: e.z, n: 2, speed: 0.9, s0: 0.12, s1: 0.4, col: e.col, heat: 0.22, dens: 0.18, life: 0.45, bias: 1.1 }); flare(e.x, e.z, 0.55, e.col); }
  },
  /** a foe goes out: it comes apart in its own dust, a breath of its light going up out of it */
  death(e) {
    const y0 = H(e.x, e.z), made = madeOf(e.kind), b = e.big ? 1.6 : 1, sp = made === 'spirit';
    dust({ x: e.x, z: e.z, y: y0 + 0.35, n: count(e.big ? 7 : 4), r: 0.15, speed: 1.2, up: 0.8, s0: 0.2 * b, s1: 0.55 * b, dens: 0.42, life: 0.95, col: sp ? COL.shadow : COL.dust, bias: 0.9 });
    dust({ x: e.x, z: e.z, y: y0 + 0.6, n: e.big ? 3 : 1, r: 0.05, speed: 0.25, up: 1.6, s0: 0.14 * b, s1: 0.4 * b, dens: 0.12, heat: 0.4, life: 0.9, col: e.col, bias: 1.1 });
    const c = { bone: COL.bone, stone: COL.stone, glass: COL.glass, wood: COL.wood, shell: COL.soot, plate: COL.stone }[made]; if (c) shards({ x: e.x, y: y0 + 0.6, z: e.z, n: count(e.big ? 10 : 5), speed: 1.7, up: 2.4, col: c, s: 0.065 * b });
  },
  /** a blow into the ground: a boss's stamp, slam or stone (r: its reach), or fire let out of it */
  slam(e) {
    const r = Math.max(0.8, Math.min(3, e.r || 1.4)), y0 = H(e.x, e.z), s = seedNext();
    if (e.fire) { mark({ kind: MARK.scorch, x: e.x, z: e.z, r: r * 1.05, col: COL.fire, life: 8, fade: 4, seed: s * 9 }); fire({ x: e.x, y: y0 + 0.35, z: e.z, n: count(7), r: r * 0.45, speed: 1.8, up: 2.6, s0: 0.24, s1: 0.66 }); sparks({ x: e.x, y: y0 + 0.4, z: e.z, n: count(14), speed: 3.6, up: 4.5, col: COL.fire, life: 0.6 }); flare(e.x, e.z, 1.9, COL.fire); return; }
    if (e.wood) { roots(e.x, e.z, r * 0.62, low ? 7 : 11, 1.7, 2.4); roots(e.x, e.z, 0.3, low ? 3 : 5, 1.3, 2.4); shards({ x: e.x, y: y0 + 0.1, z: e.z, n: count(14), speed: 2.4, up: 4.6, s: 0.09, col: COL.wood }); dust({ x: e.x, z: e.z, n: count(10), r: r * 0.4, speed: r * 1.6, s0: 0.2, s1: 0.65, dens: 0.5 }); mark({ kind: MARK.crack, x: e.x, z: e.z, r: r * 0.9, col: COL.hex, life: 5, fade: 3, seed: s * 9 }); return; }
    mark({ kind: MARK.crack, x: e.x, z: e.z, r: r * 0.95, rot: s * 20, col: e.col || COL.steel, life: 4.5, fade: 2.5, seed: s * 9 });
    rings.push({ x: e.x, z: e.z, r: r * 1.25, from: T, life: 0.42, col: COL.dust, amp: -1.1, seed: s });
    dust({ x: e.x, z: e.z, n: count(15), r: r * 0.35, speed: r * 2.6, drag: 2.8, s0: 0.24, s1: 0.9, dens: 0.55, life: 1.1 }); dust({ x: e.x, z: e.z, n: count(5), r: 0.3, speed: 0.8, up: 2.6, s0: 0.2, s1: 0.7, dens: 0.45, life: 1.1 }); shards({ x: e.x, y: y0 + 0.1, z: e.z, n: count(18), speed: 3.4, up: 5, col: COL.stone, s: 0.1, life: 0.95 }); flare(e.x, e.z, 1.5, COL.steel);
  },
  /** fire run down a lane (the Ember Pit's vessel): it goes up along it one after another, and leaves it black */
  lane(e) {
    const dx = Math.cos(e.dir), dz = Math.sin(e.dir), n = low ? 5 : 8;
    for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, x = e.x + dx * e.r * u, z = e.z + dz * e.r * u; fire({ x, y: H(x, z) + 0.3, z, n: low ? 1 : 2, r: e.w * 0.3, speed: 0.9, up: 2.4, s0: 0.2, s1: 0.58, life: 0.8, stagger: 0.12 }); if (i % 2) mark({ kind: MARK.scorch, x, z, r: Math.max(0.6, e.w * 0.7), rot: i, col: COL.fire, life: 6, fade: 3, seed: seedNext() * 9 }); }
    flare(e.x + dx * e.r * 0.4, e.z + dz * e.r * 0.4, 1.6, COL.fire);
  },
  /** mud, thrown up and lying */
  splash(e) { mark({ kind: MARK.goo, x: e.x, z: e.z, r: e.r || 0.8, col: [0.3, 0.22, 0.12], life: 5, fade: 3, seed: seedNext() * 9 }); shards({ x: e.x, y: H(e.x, e.z) + 0.1, z: e.z, n: count(9), speed: 1.7, up: 3.6, s: 0.07, col: [0.3, 0.22, 0.13] }); dust({ x: e.x, z: e.z, n: count(3), r: 0.2, speed: 1, s0: 0.14, s1: 0.4, dens: 0.35, col: [0.4, 0.32, 0.22] }); },
  warded(e) { const c = carried.get(near(e)); if (c) { c.hitAt = T; const foe = foeNear(e); c.hitA = foe ? Math.atan2((foe.x - e.x) * U.uU.value.x + (foe.z - e.z) * U.uU.value.z, (foe.x - e.x) * U.uR.value.x + (foe.z - e.z) * U.uR.value.z) : 0; } },
  wardbreak(e) { const y = H(e.x, e.z) + 0.9; shards({ x: e.x, y, z: e.z, n: count(14), speed: 2.6, up: 2, s: 0.08, col: COL.arcane, heat: 0.9, life: 0.6 }); card({ kind: KIND.glow, x: e.x, y, z: e.z, life: 0.2, s0: 0.5, s1: 0.95, heat: 1, dens: 0.2, col: COL.arcane, bias: 1.3 }); rings.push({ x: e.x, z: e.z, r: 1.1, from: T, life: 0.35, col: COL.arcane, amp: 1.1, seed: 0.4 }); flare(e.x, e.z, 0.9, COL.arcane); },
};
const near = (e) => { let k = '', d0 = 0.8; for (const [key, c] of carried) { const d = Math.hypot(c.x - e.x, c.z - e.z); if (c.ward && d < d0) { d0 = d; k = key; } } return k; };
const foeNear = (e) => { let b = null, d0 = 3; for (const q of figs.values()) if (q.n === frame && q.a.st0 === 'foe') { const d = Math.hypot(q.a.x - e.x, q.a.z - e.z); if (d < d0) { d0 = d; b = q.a; } } return b; };
/** rings that run out by themselves (a slam's dust, a ward's end) */
const rings = [];
export const runRing = (o) => rings.push({ from: T, seed: seedNext(), ...o });

/** a bolt's colours by its kind (render/fx.js BOLT_RGB) */
const BOLT = { fire: COL.fire, soul: [0.52, 0.34, 1], hex: COL.hex, spirit: COL.spirit, marsh: [0.55, 1, 0.66], bolt: [0.86, 0.9, 1], arrow: [1, 0.94, 0.8], web: [1, 0.97, 0.88], firespit: COL.ember, pitch: COL.fire, tally: [1, 0.74, 0.36], frost: COL.frost };
function flyBolts(list) {
  for (const b of list) {
    const key = 'b' + b.id, gy = H(b.x, b.z), y = gy + 0.92, col = BOLT[b.kind] || BOLT.bolt, was = bolts.get(key) || { x: b.x - b.dx * 0.1, z: b.z - b.dz * 0.1, puff: T }, big = b.skill === 'firebolt';
    if (b.kind === 'arrow' || b.kind === 'bolt' || b.kind === 'tally') { tail(key, b.x, y, b.z, 0.07, col, 0.11, 0.55); bolts.set(key, { x: b.x, z: b.z, puff: T, at: T }); continue; }
    const hot = b.kind === 'fire' || b.kind === 'firespit' || b.kind === 'pitch', sx = b.dx * U.uR.value.x + b.dz * U.uR.value.z, sy = b.dx * U.uU.value.x + b.dz * U.uU.value.z, w = big ? 0.3 : 0.19;
    tail(key, b.x, y, b.z, w * (hot ? 1.5 : 1.1), col, hot ? 0.2 : 0.17, big ? 1.1 : 0.8);
    if (hot) {
      card({ hold: true, kind: KIND.flame, x: b.x - b.dx * w * 1.1, y: y + 0.02, z: b.z - b.dz * w * 1.1, s: w, as: 2.1, rot: Math.atan2(sx, -sy), heat: 1.15, dens: 0.8, col, bias: 1.1, seed: (b.id % 13) * 0.7, gy });
      card({ hold: true, kind: KIND.glow, x: b.x, y, z: b.z, s: w * 1.9, heat: 0.75, dens: 0.05, col, bias: 1, gy });
      // (its smoke let go by the way it's come, not by the clock, so a slow frame leaves no beads)
      const gap = low ? 0.34 : 0.2, gone = Math.hypot(b.x - (was.px ?? b.x), b.z - (was.pz ?? b.z)); if (was.px === undefined) { was.px = b.x; was.pz = b.z; }
      if (gone > gap) { const s = seedNext(), n = Math.min(6, Math.floor(gone / gap)); for (let i = 1; i <= n; i++) { const X = was.px + b.dx * gap * i, Z = was.pz + b.dz * gap * i; card({ kind: KIND.fire, x: X, y: y + (rnd(s, i) - 0.5) * 0.08, z: Z, vx: b.dx * 0.5, vy: 0.3, vz: b.dz * 0.5, drag: 2, g: -0.7, life: 0.26 + 0.12 * rnd(s, i + 9), s0: w * 0.95, s1: w * 0.4, heat: 0.5, dens: 0.2, col, seed: rnd(s, i + 3) * 9, bias: 0.9, gy });
        if (big && i % 2 === 0) card({ kind: KIND.dust, x: X, y: y + 0.04, z: Z, vx: b.dx * 0.3, vy: 0.4, vz: b.dz * 0.3, drag: 1.5, g: -0.4, life: 0.65, delay: 0.1, s0: w * 0.4, s1: w * 1.3, dens: 0.3, col: COL.soot, seed: rnd(s, i + 5) * 9, bias: 0.8, gy }); } was.px += b.dx * gap * n; was.pz += b.dz * gap * n; if (big) sparks({ x: b.x, y, z: b.z, dx: -b.dx, dz: -b.dz, n: 1, speed: 1.4, up: 0.8, g: 7, life: 0.35, col, seed: s }); }
    } else {
      card({ hold: true, kind: KIND.glow, x: b.x, y, z: b.z, s: w * 1.35, heat: 1.05, dens: 0.35, col, bias: 1.1, gy });
      if (T - was.puff > 0.07) { was.puff = T; card({ kind: KIND.dust, x: b.x, y, z: b.z, vx: b.dx * 0.6, vy: 0.1, vz: b.dz * 0.6, drag: 2, life: 0.34, s0: 0.07, s1: 0.2, heat: 0.35, dens: 0.12, col, bias: 0.9, seed: seedNext() * 9, gy }); }
    }
    mark({ hold: true, kind: MARK.pool, x: b.x, z: b.z, r: w * 4.2, col, amp: hot ? 0.34 : 0.22, prog: 0, life: 1 });
    was.x = b.x; was.z = b.z; was.at = T; bolts.set(key, was);
  }
  for (const [k, q] of bolts) if (T - (q.at ?? q) > 1) bolts.delete(k);
}

/** what someone carries, read off the sim's state each frame (hybrid.js), told apart by shape: a ward a round shell of
 *  glass; ice a jagged crust to the waist, the body gone blue and still; a chill mist about the feet; a poison drops
 *  falling into a slick; fire tongues going up */
function carry(list, crystals) {
  const wards = list.reduce((n, h) => n + (h.ward > 0 ? 1 : 0), 0);
  for (const h of list) {
    let c = carried.get(h.key); if (!c) carried.set(h.key, (c = { from: T, x: h.x, z: h.z, seed: seedNext() * 7, hitAt: -9, hitA: 0, drip: T, ice: null, ward: 0, wardAt: 0 }));
    c.seen = T; c.x = h.x; c.z = h.z; const y0 = H(h.x, h.z) + (h.air || 0), big = h.big || 1;
    if (h.ward > 0) {
      if (!c.ward) c.wardAt = T; c.ward = h.ward; const t = T - c.wardAt, grow = Math.min(1, t / 0.16), pop = Math.exp(-Math.max(0, t - 0.12) / 0.16) * (t > 0.1 ? 1 : t / 0.1), hit = Math.min(1, (T - c.hitAt) / 0.34);
      card({ hold: true, kind: KIND.shell, x: h.x, y: y0 + 0.98 * big, z: h.z, s: (0.8 + 0.06 * (1 - grow)) * big, as: 1.36, heat: (0.8 / Math.sqrt(Math.max(1, wards * 0.7)) + 0.8 * pop) * (warned ? 0.8 : 1) * (0.35 + 0.65 * grow), dens: hit, seed: c.hitA, col: COL.arcane, bias: 1.4, gy: y0 });
      mark({ hold: true, kind: MARK.pool, x: h.x, z: h.z, r: 0.66 * big, col: COL.arcane, amp: 0.34 + 0.8 * pop, prog: 1, age: t, life: 1 });
    } else c.ward = 0;
    if (h.frozen > 0) {
      if (!c.ice && crystals) { c.ice = []; const n = low ? 4 : 6; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + c.seed, d = 0.34 * big, x = h.x + Math.cos(a) * d, z = h.z + Math.sin(a) * d, q = crystals.spawn({ x, y: H(x, z) - 0.03, z, height: (0.8 + 0.6 * rnd(c.seed, i)) * big, radius: 0.19 * big, yaw: a, tiltX: Math.cos(a) * 0.24, tiltZ: Math.sin(a) * 0.24, seed: c.seed + i * 11 }); if (q >= 0) c.ice.push(q); }
        c.iceAt = T; dust({ x: h.x, z: h.z, y: y0 + 0.3, n: 4, r: 0.2, speed: 0.9, s0: 0.16, s1: 0.45, col: COL.ice, dens: 0.4, heat: 0.06 }); }
      if (c.ice) { const u = Math.min(1, (T - c.iceAt) / 0.14), rise = u < 1 ? 1.12 * (1 - (1 - u) ** 3) : 1; for (const q of c.ice) crystals.set(q, { rise, crack: h.frozen < 0.3 ? 1 - h.frozen / 0.3 : 0, glint: 0.35, glow: 0.5 }); }
      if (!(c.rimeAt > T - 3)) { c.rimeAt = T; mark({ kind: MARK.frost, x: h.x, z: h.z, r: 0.75 * big, col: COL.ice, amp: 0.9, prog: 1, life: Math.max(0.5, h.frozen), fade: 2, seed: c.seed }); }
    } else if (c.ice) thaw(c, crystals);
    if (h.slow > 0 && T - c.drip > (low ? 0.34 : 0.2)) { c.drip = T; const s = seedNext(), a = rnd(s, 1) * 6.28; card({ kind: KIND.dust, x: h.x + Math.cos(a) * 0.18, y: y0 + 0.16, z: h.z + Math.sin(a) * 0.18, vx: Math.cos(a) * 0.5, vy: 0.08, vz: Math.sin(a) * 0.5, drag: 1.6, life: 0.85, s0: 0.12, s1: 0.32, dens: 0.34, heat: 0.05, col: COL.ice, seed: s * 9, bias: 0.7, gy: y0 }); }
    if (h.slow > 0 && !(c.rimeAt > T - 1.1)) { c.rimeAt = T; mark({ kind: MARK.frost, x: h.x, z: h.z, r: 0.42 * big, col: COL.ice, amp: 0.55, prog: 1, life: 0.5, fade: 1.6, seed: seedNext() * 9 }); }
    if (h.poison > 0) {
      if (T - (c.dripP || 0) > (low ? 0.22 : 0.13)) { c.dripP = T; const s = seedNext(), a = rnd(s, 1) * 6.28; card({ kind: KIND.shard, x: h.x + Math.cos(a) * 0.17, y: y0 + (0.55 + 0.65 * rnd(s, 2)) * big, z: h.z + Math.sin(a) * 0.17, vx: Math.cos(a) * 0.15, vy: -0.2, vz: Math.sin(a) * 0.15, g: 6, life: 0.55, s0: 0.062, s1: 0.05, as: 1.9, heat: 0.9, col: [0.3, 0.7, 0.05], bias: 1.1, seed: 0, gy: y0 }); }
      if (!(c.gooAt > T - 1.6)) { c.gooAt = T; mark({ kind: MARK.goo, x: h.x, z: h.z, r: 0.42 * big, col: [0.26, 0.5, 0.06], amp: 0.8, life: 1.2, fade: 1.4, seed: seedNext() * 9 }); }
    }
  }
  for (const [k, c] of carried) if (c.seen !== T) { if (c.ice) thaw(c, crystals); carried.delete(k); }
  for (const [k, b] of burning) {
    const q = figs.get(k); if (!q || q.n !== frame || T > b.until) { burning.delete(k); continue; }
    const f = Math.min(1, (b.until - T) / (b.life * 0.6)), y0 = H(q.a.x, q.a.z); for (let i = 0; i < (low ? 2 : 3); i++) { const a = i * 2.1 + b.seed; card({ hold: true, kind: KIND.flame, x: q.a.x + Math.cos(a) * 0.16, y: y0 + 0.5 + 0.3 * i, z: q.a.z + Math.sin(a) * 0.16, s: 0.19 * (0.5 + 0.5 * f), as: 1.6, heat: 0.95 * f, dens: 0.6 * f, col: COL.fire, bias: 0.9, seed: b.seed + i * 1.7, gy: y0 }); }
    if (T - (b.puff || 0) > 0.13) { b.puff = T; card({ kind: KIND.dust, x: q.a.x, y: y0 + 1.25, z: q.a.z, vy: 0.9, drag: 1, life: 0.8, s0: 0.1, s1: 0.32, dens: 0.4 * f, col: COL.soot, bias: 1, seed: seedNext() * 9, gy: y0 }); }
  }
}
function thaw(c, crystals) { for (const q of c.ice) crystals.free(q); c.ice = null; const y = H(c.x, c.z) + 0.55; shards({ x: c.x, y, z: c.z, n: count(10), speed: 2, up: 2.2, s: 0.085, col: COL.ice, heat: 0.35, life: 0.7 }); dust({ x: c.x, y, z: c.z, n: 2, speed: 0.7, s0: 0.15, s1: 0.45, col: COL.ice, dens: 0.34 }); }

/** the Frame test's row (render3d/frametest.js 'fight'; settings({ fx: { load: 1 } })): what a fight's peak asks of the
 *  screen, held round the hero while it's timed: fire over a fifth of it, three wards, holy ground, rime and four blades */
function rehearse(x, z) {
  const y = H(x, z), R = Math.sqrt(screenU * COVER.low / (Math.PI * 8 * 0.7));
  for (let i = 0; i < 8; i++) { const a = i * 0.785; card({ hold: true, kind: i % 3 ? KIND.fire : KIND.dust, x: x + Math.cos(a) * 1.6, y: y + 1, z: z + Math.sin(a) * 1.6, s: R / 0.9, age: (T * 0.7 + i * 0.13) % 0.8, life: 1, heat: i % 3 ? 1 : 0, dens: 0.6, col: i % 3 ? COL.fire : COL.dust, seed: i * 1.3 }); }
  for (let i = 0; i < 3; i++) card({ hold: true, kind: KIND.shell, x: x + i - 1, y: y + 1, z: z - i + 1, s: 0.8, as: 1.36, heat: 0.8, dens: 1, col: COL.arcane, bias: 1.4 });
  mark({ hold: true, kind: MARK.glyph, x, z, r: 2, col: COL.holy, amp: 0.6, age: T % 60, life: 1 }); mark({ hold: true, kind: MARK.frost, x: x + 1.5, z, r: 2, col: COL.ice, amp: 1, age: 1, life: 1, seed: 1 });
  for (let i = 0; i < 4; i++) crescent({ x, z, y: y + 0.6 + 0.2 * i, a: T * 6 + i * 1.57, half: 1.2, r0: 0.9, r1: 1.8, col: COL.steel, gain: 1.2 });
}

/** the frame's end. Returns a light for the floor and the people when no spell holds one: { x, z, k, color } or null
 * @param {{ ev?: any[], bolts?: any[], holds?: any[] }} f @param {any} crystals Luminati's ice, the spells' own batch (or null before the first fight) */
export function fxEnd(f, crystals) {
  if (!kit) return null; ices = crystals;
  for (const e of f.ev || []) EVENT[e.k]?.(e);
  if ((f.bolts && f.bolts.length) || bolts.size) flyBolts(f.bolts || []);
  if ((f.holds && f.holds.length) || carried.size || burning.size) carry(f.holds || [], crystals);
  for (let i = rings.length - 1; i >= 0; i--) { const r = rings[i], u = (T - r.from) / r.life; if (u >= 1 || u < 0) { rings.splice(i, 1); continue; } ring({ ...r, u }); }
  if (tune.load && hero) rehearse(hero[0], hero[1]);
  buildRibbons(); kit.flush();
  if (figs.size > 160 || !(frame % 600)) for (const [k, q] of figs) if (q.n !== frame) figs.delete(k);
  return flash.k > 0.03 ? { x: flash.x, z: flash.z, k: flash.k, color: [flash.col[0] * 1.9, flash.col[1] * 1.9, flash.col[2] * 1.9] } : null;
}
/** (for checks) what's live */
export const fxStats = () => (kit ? { cards: kit.cards.live, marks: kit.marks.live, ribbons: kit.ribbon.visible, trails: trails.size, cover: +(cover.sum(T) / screenU).toFixed(3), warned } : null);
