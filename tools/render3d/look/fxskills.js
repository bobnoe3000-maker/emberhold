// fxskills.js — the skills in the AAA look's effects (part `fx`, a PROTOTYPE: docs/aaa-look-proposal.md): one function a
// skill, called each frame it lives in place of world.js placeSpells' own (the quads of a 16-px atlas) and of its moment in
// the light plane (render/skillfx.js, skipped: renderer.js FX_SKILLS). The owner's ideas for each are kept, the sigil, the
// pillar, the glyph, the ice, and drawn again as volumes with a beginning, a blow and something left behind.
// S: the spell (world units; S.r its reach, S.reached where those it took stood, S.own the player's); rec: its pieces, kept
// between frames; L: s since it landed (null: still cast), as the sim says. Returns its light { x, z, k, color }, or null.
// A skill not here is drawn as it shipped.
import { KIND, MARK, COL, H, card, mark, sparks, shards, dust, fire, cut, ring, runRing, tail, crescent, cord, staffAt, alight, count, isLow, isWarned, seedNext, rnd } from './fx.js';
import { loudness } from './fxmath.js';

const smooth = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u)), clamp01 = (u) => (u < 0 ? 0 : u > 1 ? 1 : u);
/** once, as `t` comes round @param {any} rec @param {string} k */
const at = (rec, k, L, t) => { if (L == null || L < t || rec[k]) return false; rec[k] = true; return true; };
const loud = (S) => loudness(S.own ? 'hero' : 'ally', isWarned());
/** held ground gives way to a warning: its light, never its reach */
const calm = () => (isWarned() ? 0.62 : 1);
const riseAt = (u) => (u <= 0 ? 0 : u < 0.55 ? 1.15 * (1 - (1 - u / 0.55) ** 3) : u < 1 ? 1.15 - 0.15 * smooth((u - 0.55) / 0.45) : 1);
/** an element's light on the floor and the people */
const lit = (S, k, color) => ({ x: S.tx, z: S.tz, k, color });
const WARM = [2.0, 0.92, 0.3], COLD = [0.5, 0.95, 1.9], GOLD = [1.9, 1.35, 0.5], GREEN = [0.6, 1.8, 0.5], ARC = [0.6, 0.8, 1.9], TEAL = [0.5, 1.65, 1.4];
const reach = (S, least = 0.6) => Math.max(least, S.r * 0.78);   // (S.r is drawn √2 over the sim's: what's drawn on the floor ends where the skill does, its edge a little past)

/** light drawn in to the head of a staff while a spell is wound */
function wind(S, rec, col, k = 1) {
  if (S.age > 0.46) return;                                    // (let go: a bolt is on its way, its landing not yet told)
  const p = staffAt(S.x, S.z); if (!p) return; const u = smooth(S.age / 0.38);
  card({ hold: true, kind: KIND.glow, x: p[0], y: p[1], z: p[2], s: 0.2 + 0.36 * u * k, heat: 0.3 + 0.36 * u, dens: 0.05, col, bias: 1.2 });
  if (col === COL.fire) for (let i = 0; i < 3; i++) card({ hold: true, kind: KIND.flame, x: p[0] + (i - 1) * 0.07, y: p[1] + 0.16 * u, z: p[2] - (i - 1) * 0.07, s: (0.1 + 0.11 * u) * (i === 1 ? 1.15 : 0.8), as: 1.7, heat: 0.75 + 0.35 * u, dens: 0.5, col, bias: 1.25, seed: i * 1.7, gy: -99 });
  else card({ hold: true, kind: KIND.shell, x: p[0], y: p[1], z: p[2], s: 0.1 + 0.15 * u * k, as: 1, heat: 0.9 * u, dens: 1, col, bias: 1.25, seed: S.age * 2 });
  if (S.age - (rec.w || 0) > (isLow() ? 0.05 : 0.028)) { rec.w = S.age; const s = seedNext(), a = rnd(s, 1) * 6.28, r = 0.45 + 0.3 * rnd(s, 2), h = (rnd(s, 3) - 0.35) * 0.8, li = 0.17;
    card({ kind: KIND.spark, x: p[0] + Math.cos(a) * r, y: p[1] + h, z: p[2] + Math.sin(a) * r, vx: -Math.cos(a) * r / li, vy: -h / li, vz: -Math.sin(a) * r / li, g: 0, drag: 0, life: li, s0: 0.024, s1: 0.014, as: 0.05, heat: 1, col, gy: -99, bias: 1.2 }); }
}
/** a shaft of light on (x, z): h tall, w half-wide, k its strength */
const shaft = (x, z, w, h, k, col, seed = 0, dens = 0.22) => { if (k > 0.01) card({ hold: true, kind: KIND.shaft, x, y: H(x, z) + h * 0.5 * 0.98, z, s: w, as: (h * 0.5) / w, heat: k, dens: dens * Math.min(1, k), col, bias: 0.9, seed }); };
/** light going up off the ground, a few slivers of it, with an end to them */
const lifts = (x, z, n, r, col, up = 2.6, life = 0.6) => { for (let i = 0; i < n; i++) { const s = seedNext(), a = (i / n) * 6.28 + rnd(s, 1), d = r * (0.4 + 0.6 * rnd(s, 2)); card({ kind: KIND.spark, x: x + Math.cos(a) * d, y: H(x, z) + 0.1, z: z + Math.sin(a) * d, vy: up * (0.7 + 0.6 * rnd(s, 3)), g: 0, drag: 2.2, life: life * (0.7 + 0.5 * rnd(s, 4)), delay: 0.12 * rnd(s, 5), s0: 0.026, s1: 0.01, as: 0.1, heat: 0.9, col, bias: 0.9 }); } };
/** the ground burning over a patch r wide: tongues of flame here and there on it, each its own height and its own moment to
 *  go out, a glow under them. (Rows of a hedge, as they were first, read as paper cut out and stood up.) */
function burnt(x, z, r, g, seed) {
  const n = isLow() ? 5 : 9;
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + rnd(seed, i) * 1.2, d = r * Math.sqrt((i + 0.35) / n) * 0.95, big = (0.55 + 0.75 * rnd(seed, i + 20)) * (1.15 - 0.5 * d / r), on = clamp01((g - 0.55 * rnd(seed, i + 40)) / 0.4); if (on < 0.03) continue;
    const s = r * 0.36 * big * (0.55 + 0.45 * on), as = 1.45 + 0.7 * rnd(seed, i + 60), px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
    card({ hold: true, kind: KIND.flame, x: px, y: H(px, pz) + s * as * 0.8, z: pz, s, as, heat: 0.7 + 0.4 * on, dens: 0.6 * on, col: COL.fire, bias: 0.15, seed: i * 1.37 + seed });
  }
  mark({ hold: true, kind: MARK.pool, x, z, r: r * 1.7, col: COL.fire, amp: 0.55 * g, prog: 0, age: 0, life: 1 });
}
export const FXS = {
  // ── MAGE ──────────────────────────────────────────────────────────────────────────────────────────────────────────
  /** fire drawn in to the staff; the bolt (fx.js flyBolts); where it lands, a flash of a frame or two, the fireball
   *  swelling gold to red and going up as smoke, embers with weight, flames at the foot, the struck man alight, the floor
   *  left black */
  firebolt(S, rec, L) {
    if (L == null) { wind(S, rec, COL.fire); return null; }
    const x = S.tx, z = S.tz, y = H(x, z), k = loud(S);
    if (at(rec, 'boom', L, 0)) {
      const s = seedNext(); alight(x, z, 1.1);
      card({ kind: KIND.glow, x, y: y + 0.75, z, life: 0.12, s0: 1.15, s1: 1.8, heat: 2.1, dens: 0.2, col: COL.fire, bias: 1.5 });
      fire({ x, y: y + 0.7, z, n: count(6, k), r: 0.3, speed: 3.6, up: 1.9, s0: 0.46, s1: 1.15, life: 1.2, heat: 1.25, seed: s });
      dust({ x, z, y: y + 0.75, n: count(3, k), r: 0.15, speed: 1.6, up: 1.9, s0: 0.3, s1: 0.85, life: 1.5, delay: 0.16, dens: 0.55, g: -0.6, col: COL.soot, bias: 0.8 });
      fire({ x, y: y + 0.35, z, n: count(4, k), r: 0.3, speed: 1.5, up: 2.8, s0: 0.24, s1: 0.75, life: 1.7, heat: 0.9, stagger: 0.14, dens: 0.72 });
      dust({ x, z, n: count(9, k), r: 0.35, speed: 3.6, drag: 3.4, up: 0.35, s0: 0.14, s1: 0.5, dens: 0.34, life: 0.7 });
      sparks({ x, y: y + 0.7, z, n: count(20, k), speed: 4.6, up: 4.2, col: COL.fire, life: 0.62, s: 0.03 });
      mark({ kind: MARK.scorch, x, z, r: 1.05, rot: s * 6, col: COL.fire, life: 4.5, fade: 2.5, seed: s * 9 });
    }
    if (L < 0.3) ring({ x, z, r: 1.7, u: L / 0.3, col: COL.fire, amp: 0.95, seed: 0.2 });
    const g = smooth(L / 0.1) * (1 - smooth((L - 0.45) / 0.6));
    if (g > 0.02) burnt(x, z, 0.62, g, rec.seed % 7);
    return lit(S, 3.1 * Math.exp(-L / 0.13) + 0.85 * Math.exp(-L / 0.42), WARM);
  },
  firebolt_fly: (S) => ({ x: S.x, z: S.z, k: 0.5, color: WARM }),
  /** her sigil under the foe filling as it charges; a column of fire up out of it, tapering, that ends in smoke */
  flare(S, rec, L) {
    if (L == null) { wind(S, rec, COL.fire); return null; }
    const x = S.tx, z = S.tz, y = H(x, z), D = 0.7, p = L - D, k = loud(S), r = reach(S);
    if (p < 0.14) mark({ hold: true, kind: MARK.sigil, x, z, r, col: COL.fire, amp: (0.8 + 0.5 * smooth(L / D)) * (p > 0 ? 1 - p / 0.14 : smooth(L / 0.12)) * (p < -0.1 ? calm() : 1), prog: clamp01(L / D), age: L, life: 1, seed: 0.4 });
    if (p < 0 && L - (rec.d || 0) > 0.05) { rec.d = L; const s = seedNext(), a = rnd(s, 1) * 6.28, d = r * 0.9, li = 0.3; card({ kind: KIND.spark, x: x + Math.cos(a) * d, y: y + 0.06, z: z + Math.sin(a) * d, vx: -Math.cos(a) * d / li, vy: 0.5, vz: -Math.sin(a) * d / li, g: 0, drag: 0, life: li, s0: 0.026, s1: 0.012, as: 0.05, heat: 0.8, col: COL.fire, bias: 0.3 }); }
    if (at(rec, 'boom', L, D)) {
      const s = seedNext(); alight(x, z, 1.2);
      for (let i = 0, n = count(9, k); i < n; i++) card({ kind: KIND.fire, x: x + (rnd(s, i) - 0.5) * 0.3, y: y + 0.2 + 0.1 * i, z: z + (rnd(s, i + 9) - 0.5) * 0.3, vx: (rnd(s, i + 18) - 0.5) * 0.7, vy: 2.4 + 7.4 * (i / n), vz: (rnd(s, i + 27) - 0.5) * 0.7, drag: 2.1, g: -0.3, life: 0.75 + 0.5 * (i / n), s0: 0.46 - 0.2 * (i / n), s1: 0.98 - 0.3 * (i / n), heat: 1.12, dens: 0.6, col: COL.fire, bias: 1.1, seed: rnd(s, i + 40) * 9 });
      fire({ x, y: y + 0.3, z, n: count(5, k), r: r * 0.35, speed: 2.4, up: 0.9, s0: 0.2, s1: 0.52, life: 0.9, dens: 0.5 });
      sparks({ x, y: y + 0.5, z, n: count(18, k), speed: 2.8, up: 6.4, g: 11, col: COL.fire, life: 0.8, s: 0.03 }); dust({ x, z, n: count(8, k), r: r * 0.4, speed: 3, s0: 0.14, s1: 0.46, dens: 0.34 });
      mark({ kind: MARK.scorch, x, z, r: r * 1.02, rot: s * 6, col: COL.fire, life: 4.5, fade: 2.5, seed: s * 9 });
    }
    if (p > 0) {
      const g = smooth(p / 0.06) * (1 - smooth((p - 0.22) / 0.42)), up = smooth(p / 0.12), w = 0.62 + 0.3 * up;
      if (p < 0.12) card({ hold: true, kind: KIND.shaft, x, y: y + 1.5, z, s: 0.75, as: 2, heat: 1.6 * (1 - up), dens: 0.1, col: COL.fire, bias: 0.9, seed: 0.4 });
      if (g > 0.02) { card({ hold: true, kind: KIND.flame, x, y: y + w * (1.2 + 1.1 * up) * 0.9, z, s: w * (0.6 + 0.4 * g), as: 1.35 + 0.95 * up, heat: 1.15 * g + 0.15, dens: 0.82 * g, col: COL.fire, bias: 0.75, seed: 2.2 });
        burnt(x, z, r * 0.62, g, 3.1); }
      if (p < 0.3) ring({ x, z, r: r * 1.35, u: p / 0.3, col: COL.fire, amp: 1, seed: 0.6 });
    }
    return lit(S, p > 0 ? 3.3 * Math.exp(-p / 0.16) + 0.8 * Math.exp(-p / 0.45) : 0.5 * smooth(L / D), WARM);
  },
  /** rime creeps from the middle as she casts; it bursts: the floor whitens out to its reach in needles, a cold breath
   *  rolls out along it, ice stands up out of it, tall under those it took */
  frost_nova(S, rec, L, K) {
    const x = S.tx, z = S.tz, r = reach(S), k = loud(S);
    if (L == null) { wind(S, rec, COL.frost); mark({ hold: true, kind: MARK.frost, x, z, r, col: COL.ice, amp: 0.9, prog: 0.05 + 0.22 * smooth(S.age / 0.38), age: 0.2, life: 1, seed: rec.seed % 9 }); return lit(S, 0.3 * smooth(S.age / 0.38), COLD); }
    if (L < 0.4) mark({ hold: true, kind: MARK.frost, x, z, r, col: COL.ice, amp: 1, prog: 0.27 + 0.73 * smooth(L / 0.3), age: L, life: 1, seed: rec.seed % 9 });
    if (at(rec, 'laid', L, 0.4)) mark({ kind: MARK.frost, x, z, r, col: COL.ice, amp: 1, prog: 1, life: 3, fade: 3.5, seed: rec.seed % 9 });
    if (at(rec, 'boom', L, 0)) {
      rec.spikes = []; const N = isLow() ? 6 : 9, s = seedNext();
      for (let i = 0; i < N; i++) { const a = (i / N) * 6.283 + (rec.seed % 7) * 0.13, d = r * (0.62 + 0.24 * rnd(s, i)); rec.spikes.push({ x: x + Math.cos(a) * d, z: z + Math.sin(a) * d, height: 0.7 + 0.55 * rnd(s, i + 9), radius: 0.19, yaw: a, tilt: 0.3, a, start: 0.05 + 0.14 * (d / r) }); }
      for (const o of S.reached.slice(0, 4)) for (let j = 0; j < 2; j++) { const a = j * 2.7 + rnd(s, 40) * 6; rec.spikes.push({ x: o.x + Math.cos(a) * 0.24, z: o.z + Math.sin(a) * 0.24, height: j ? 0.75 : 1.15, radius: 0.2, yaw: a, tilt: 0.2, a, start: 0.04 }); }
      for (const sp of rec.spikes) { sp.h = K.crystals.spawn({ x: sp.x, y: H(sp.x, sp.z) - 0.02, z: sp.z, height: sp.height, radius: sp.radius, yaw: sp.yaw, tiltX: Math.cos(sp.a) * sp.tilt, tiltZ: Math.sin(sp.a) * sp.tilt, seed: rec.seed + sp.x * 7 }); if (sp.h >= 0) rec.crystals.push(sp.h); }
      dust({ x, z, n: count(12, k), r: 0.25, speed: r * 3.1, drag: 3.1, up: 0.25, s0: 0.2, s1: 0.62, life: 0.95, dens: 0.46, heat: 0.07, col: COL.ice, g: 0 });
      shards({ x, y: H(x, z) + 0.25, z, n: count(16, k), speed: 3.4, up: 4, s: 0.075, col: COL.ice, heat: 0.4, life: 0.75 });
      card({ kind: KIND.glow, x, y: H(x, z) + 0.4, z, life: 0.12, s0: 0.7, s1: 1.2, heat: 0.7, dens: 0.05, col: COL.frost, bias: 1.2 });
    }
    if (L < 0.32) ring({ x, z, r: r * 1.12, u: L / 0.32, col: COL.frost, amp: 0.85, seed: 0.7 });
    if (at(rec, 'gone', L, 0.92)) for (const sp of rec.spikes || []) if (rnd(sp.x, 3) < (isLow() ? 0.4 : 0.8)) shards({ x: sp.x, y: H(sp.x, sp.z) + 0.35, z: sp.z, n: 3, speed: 1.4, up: 2, s: 0.07, col: COL.ice, heat: 0.25, life: 0.6 });
    for (const sp of rec.spikes || []) { if (sp.h < 0) continue; const crack = smooth((L - 0.62) / 0.3), sink = smooth((L - 0.92) / 0.22); K.crystals.set(sp.h, { rise: riseAt((L - sp.start) / 0.13) * (1 - sink), crack, glint: smooth((L - 0.08 - sp.start) / 0.38), glow: 0.8 + 0.5 * Math.exp(-Math.max(0, L - sp.start) / 0.12) + 0.4 * crack }); }
    return lit(S, 1.9 * Math.exp(-L / 0.16) + 0.5 * (1 - smooth((L - 0.5) / 0.7)), COLD);
  },
  /** light drawn in round the ally and closed over them (the shell itself is held: fx.js carry) */
  arcane_ward(S, rec, L) {
    if (L == null) { wind(S, rec, COL.arcane); return null; }
    const x = S.tx, z = S.tz, y = H(x, z) + 0.9;
    if (at(rec, 'in', L, 0)) { const s = seedNext(), n = count(16); for (let i = 0; i < n; i++) { const a = (i / n) * 6.283, d = 1.15 + 0.35 * rnd(s, i), h = (rnd(s, i + 20) - 0.35) * 1.5, li = 0.2 + 0.08 * rnd(s, i + 40); card({ kind: KIND.spark, x: x + Math.cos(a) * d, y: y + h, z: z + Math.sin(a) * d, vx: -Math.cos(a + 0.5) * d / li * 0.85, vy: -h / li * 0.8, vz: -Math.sin(a + 0.5) * d / li * 0.85, g: 0, drag: 0, life: li, s0: 0.034, s1: 0.02, as: 0.06, heat: 1.05, col: COL.arcane, bias: 1.2, gy: -99 }); } }
    if (at(rec, 'shut', L, 0.17)) card({ kind: KIND.glow, x, y, z, life: 0.24, s0: 0.85, s1: 1.35, heat: 0.42, dens: 0.05, col: COL.arcane, bias: 1.5 });
    if (L < 0.45) ring({ x, z, r: 1.15, u: L / 0.45, col: COL.arcane, amp: 1.1, seed: 0.1 });
    return lit(S, 1.3 * Math.exp(-Math.abs(L - 0.17) / 0.2), ARC);
  },
  /** a whirl on the floor drawing in, the floor dark under it, dust dragged along the ground and each foe scuffed in */
  gather(S, rec, L) {
    if (L == null) { wind(S, rec, COL.arcane); return null; }
    const x = S.tx, z = S.tz, r = reach(S), g = smooth(L / 0.1) * (1 - smooth((L - 0.5) / 0.35)), k = loud(S);
    if (g > 0.02) mark({ hold: true, kind: MARK.swirl, x, z, r: r * (1 - 0.35 * smooth(L / 0.6)), col: COL.arcane, amp: 1.4 * g, age: L, life: 1, seed: 0.3 });
    if (L < 0.4 && L - (rec.d ?? -1) > (isLow() ? 0.08 : 0.045)) { rec.d = L; const s = seedNext(); for (let i = 0; i < 2; i++) { const a = rnd(s, i) * 6.283, d = r * (0.65 + 0.35 * rnd(s, i + 5)), v = 3.4; card({ kind: KIND.dust, x: x + Math.cos(a) * d, y: H(x, z) + 0.14, z: z + Math.sin(a) * d, vx: -Math.cos(a + 0.75) * v, vy: 0.15, vz: -Math.sin(a + 0.75) * v, drag: 1.6, life: 0.55, s0: 0.12, s1: 0.32, dens: 0.4 * k, heat: 0.06, col: COL.dust, bias: 0.4, seed: rnd(s, i + 9) * 9 }); } }
    S.reached.slice(0, isLow() ? 3 : 5).forEach((o, i) => { const u = smooth(L / 0.4); if (u < 1) tail(`gather:${S.key}:${i}`, o.x + (x - o.x) * 0.55 * u, H(o.x, o.z) + 0.35, o.z + (z - o.z) * 0.55 * u, 0.4, COL.arcane, 0.26, 0.5); });
    if (at(rec, 'shut', L, 0.42)) { ringOnce(x, z, r * 0.5, COL.arcane, 0.3); sparks({ x, y: H(x, z) + 0.3, z, n: count(9, k), speed: 1.8, up: 3.2, col: COL.arcane }); }
    return lit(S, 1.3 * g, ARC);
  },
  /** each foe it takes shut in standing ice (the ice and the blue body are held with the freeze: fx.js carry), rime over the
   *  knot; it breaks */
  glacial_tomb(S, rec, L) {
    const x = S.tx, z = S.tz, r = reach(S);
    if (L == null) { wind(S, rec, COL.frost); mark({ hold: true, kind: MARK.frost, x, z, r, col: COL.ice, amp: 0.8, prog: 0.25 * smooth(S.age / 0.38), age: 0.2, life: 1, seed: rec.seed % 9 }); return lit(S, 0.3, COLD); }
    if (L < 0.4) mark({ hold: true, kind: MARK.frost, x, z, r, col: COL.ice, amp: 1, prog: 0.25 + 0.75 * smooth(L / 0.25), age: L, life: 1, seed: rec.seed % 9 });
    if (at(rec, 'laid', L, 0.4)) mark({ kind: MARK.frost, x, z, r, col: COL.ice, amp: 1, prog: 1, life: 3, fade: 3, seed: rec.seed % 9 });
    if (at(rec, 'boom', L, 0)) { for (const o of S.reached.slice(0, 5)) { dust({ x: o.x, z: o.z, y: H(o.x, o.z) + 0.7, n: count(3), r: 0.1, speed: 1.2, s0: 0.2, s1: 0.5, col: COL.ice, dens: 0.42, heat: 0.08, life: 0.6 }); shards({ x: o.x, y: H(o.x, o.z) + 0.3, z: o.z, n: count(5), speed: 1.8, up: 3, s: 0.07, col: COL.ice, heat: 0.4 }); } }
    if (L < 0.3) ring({ x, z, r: r * 1.1, u: L / 0.3, col: COL.frost, amp: 1, seed: 0.7 });
    return lit(S, 0.35 + 1.8 * Math.exp(-L / 0.18), COLD);
  },
  /** snow driven slantwise across its ground, whole streaks of it, a cold murk low over rime */
  blizzard(S, rec, L) {
    if (L == null) { wind(S, rec, COL.frost); return null; }
    const x = S.tx, z = S.tz, r = reach(S), on = smooth(L / 0.4) * (1 - smooth((L - 5.4) / 0.6)), y = H(x, z), q = calm();
    mark({ hold: true, kind: MARK.frost, x, z, r, col: COL.ice, amp: 0.85 * on, prog: 0.3 + 0.7 * smooth(L / 0.7), age: 0.4 + L, life: 1, seed: rec.seed % 9 });
    if (on > 0.2 && L - (rec.d ?? -1) > (isLow() ? 0.06 : 0.032)) { rec.d = L; for (let i = 0; i < (isLow() ? 2 : 3); i++) { const s = seedNext(), a = rnd(s, 1) * 6.283, d = r * Math.sqrt(rnd(s, 2)), px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d, li = 0.36; card({ kind: KIND.spark, x: px + 0.75, y: y + 2.1, z: pz - 0.75, vx: -0.75 / li, vy: -2.05 / li, vz: 0.75 / li, g: 0, drag: 0, life: li * 0.98, s0: 0.032, s1: 0.03, as: 0.05, heat: 0.7 * q, col: COL.snow, bias: 0.8 }); } }
    if (on > 0.2 && L - (rec.m ?? -1) > (isLow() ? 0.3 : 0.16)) { rec.m = L; const s = seedNext(), a = rnd(s, 1) * 6.283, d = r * 0.7 * Math.sqrt(rnd(s, 2)); card({ kind: KIND.dust, x: x + Math.cos(a) * d, y: y + 0.3, z: z + Math.sin(a) * d, vx: -0.7, vy: 0.05, vz: 0.7, drag: 0.6, life: 1.1, s0: 0.3, s1: 0.85, dens: 0.42 * q, heat: 0.05, col: COL.ice, bias: 0.6, seed: s * 9 }); }
    return lit(S, 0.65 * on, COLD);
  },
  // ── CLERIC ────────────────────────────────────────────────────────────────────────────────────────────────────────
  /** holy ground: the glyph drawn round in one stroke and lit as it closes, then held low for as long as it lasts, a soft
   *  shaft going up here and there off its rim */
  consecrate(S, rec, L) {
    if (L == null) return null;
    const x = S.tx, z = S.tz, r = reach(S), on = smooth(L / 0.2) * (1 - smooth((L - 7.4) / 0.6)), land = Math.exp(-Math.max(0, L - 0.4) / 0.35) * smooth(L / 0.4), q = calm();
    mark({ hold: true, kind: MARK.glyph, x, z, r, col: COL.holy, amp: on * (0.5 * q + 0.85 * land), prog: smooth(L / 0.42), age: L, life: 1, seed: 0 });
    shaft(x, z, r * 0.55, 2.6, 1.05 * land, COL.holy, 0.4);
    const n = isLow() ? 2 : 4; for (let i = 0; i < n; i++) { const ph = (L * 0.22 + i / n) % 1, a = (i + Math.floor(L * 0.22 + i / n) * 0.37) * 2.4, w = Math.sin(ph * Math.PI); shaft(x + Math.cos(a) * r * 0.62, z + Math.sin(a) * r * 0.62, 0.26, 1.5, 0.42 * w * on * q * smooth((L - 0.5) / 0.4), COL.holy, i * 0.31, 0.12); }
    if (at(rec, 'boom', L, 0.4)) { ringOnce(x, z, r * 1.2, COL.holy, 0.4); lifts(x, z, count(9), r * 0.8, COL.holy); }
    return lit(S, 0.75 * on + 1.2 * land, GOLD);
  },
  /** three of her lights thrown to the ally, each on its own thread; where they meet, green light up round them */
  mend(S, rec, L) {
    if (L == null) return null;
    const p = L - 0.3, x = S.tx, z = S.tz;
    if (L < 0.4) { const y0 = H(S.x, S.z) + 1.2, y1 = H(x, z) + 0.9; for (let i = 0; i < 3; i++) { const u = clamp01((L - i * 0.05) / 0.3); if (u <= 0 || u >= 1) continue; const b = (i - 1) * 0.5 * Math.sin(u * Math.PI), dx = x - S.x, dz = z - S.z, l = Math.hypot(dx, dz) || 1, px = S.x + dx * u - dz / l * b, pz = S.z + dz * u + dx / l * b, py = y0 + (y1 - y0) * u + Math.sin(u * Math.PI) * 0.6; tail(`mend:${S.key}:${i}`, px, py, pz, 0.3, COL.life, 0.26, 1.35); } }
    if (p > 0 && p < 0.65) { const g = smooth(p / 0.08) * (1 - smooth((p - 0.18) / 0.45)); shaft(x, z, 0.62, 2.7, 1.15 * g, COL.life, 0.2); mark({ hold: true, kind: MARK.pool, x, z, r: 0.95, col: COL.life, amp: 0.95 * g, prog: 1, age: p, life: 1 }); }
    if (at(rec, 'on', L, 0.3)) { lifts(x, z, count(9), 0.42, COL.life, 3); ringOnce(x, z, 1.1, COL.life, 0.38, 0.85); }
    return lit(S, p > 0 ? 2.3 * Math.exp(-p / 0.22) : 0.3, GREEN);
  },
  /** her glyph opens under her and gold comes down over each of the party */
  bless(S, rec, L) {
    if (L == null) return null;
    const g = smooth(L / 0.25) * (1 - smooth((L - 0.7) / 0.6)); mark({ hold: true, kind: MARK.glyph, x: S.x, z: S.z, r: 1.35, col: COL.holy, amp: 1.0 * g, prog: smooth(L / 0.3), age: L, life: 1, seed: 0 });
    S.reached.slice(0, 4).forEach((o, i) => { const t = L - 0.15 - i * 0.05; if (t > 0 && t < 0.7) shaft(o.x, o.z, 0.72, 3.1, 0.95 * smooth(t / 0.08) * (1 - smooth((t - 0.15) / 0.5)), COL.holy, i * 0.3); if (at(rec, 'l' + i, L, 0.18 + i * 0.05)) lifts(o.x, o.z, count(5), 0.35, COL.holy, 2.2); });
    return { x: S.x, z: S.z, k: 1.1 * Math.exp(-L / 0.35), color: GOLD };
  },
  /** the dead turned: her glyph drawn as she casts, gold out over the floor to its reach, a shaft on each it takes */
  turn_undead(S, rec, L) {
    const r = Math.max(0.6, S.r * 0.78), g = L == null ? smooth(S.age / 0.38) : 1, out = L == null ? 1 : 1 - smooth((L - 0.3) / 0.6);
    if (out > 0.01) mark({ hold: true, kind: MARK.glyph, x: S.x, z: S.z, r: r * (0.4 + 0.6 * g), col: COL.holy, amp: (L == null ? 0.7 : 1.15) * out * g, prog: g, age: S.age, life: 1, seed: 0 });
    if (L == null) return { x: S.x, z: S.z, k: 0.4 * g, color: GOLD };
    if (L < 0.36) ring({ x: S.x, z: S.z, r: r * 1.15, u: L / 0.36, col: COL.holy, amp: 1.35, seed: 0.5 });
    S.reached.slice(0, isLow() ? 4 : 6).forEach((o, i) => { const d = Math.hypot(o.x - S.x, o.z - S.z), t = L - 0.06 - 0.12 * Math.min(1, d / r); if (t > 0 && t < 0.6) shaft(o.x, o.z, 0.55, 3, 1.35 * smooth(t / 0.04) * (1 - smooth((t - 0.1) / 0.4)), COL.holy, i * 0.27); if (at(rec, 'd' + i, L, 0.1 + 0.12 * Math.min(1, d / r))) { sparks({ x: o.x, y: H(o.x, o.z) + 0.8, z: o.z, n: count(6), speed: 2, up: 3, col: COL.holy }); dust({ x: o.x, z: o.z, y: H(o.x, o.z) + 0.6, n: 2, speed: 0.6, up: 1.2, s0: 0.15, s1: 0.42, col: COL.soot, dens: 0.4 }); } });
    return { x: S.x, z: S.z, k: 0.4 + 2.8 * Math.exp(-L / 0.18), color: GOLD };
  },
  /** her glyph under the foe closing while the sentence is read, then the one great shaft */
  judgement(S, rec, L) {
    if (L == null) return null;
    const x = S.tx, z = S.tz, r = reach(S), p = L - 0.8, pre = p < 0 ? smooth(L / 0.4) : 1 - smooth((p - 0.3) / 0.5), hit = p > 0 ? smooth(p / 0.04) * (1 - smooth((p - 0.14) / 0.45)) : 0;
    if (pre > 0.01) mark({ hold: true, kind: MARK.glyph, x, z, r: r * (p < 0 ? 1 : 1), col: COL.holy, amp: pre * (p < 0 ? 0.75 * calm() : 1.2), prog: clamp01(L / 0.7), age: L, life: 1, seed: 0 });
    for (let i = 0; i < (isLow() ? 3 : 6); i++) { const t = L - 0.1 - i * 0.09, a = i * 1.047 + 0.2; if (t > 0 && t < 0.4) shaft(x + Math.cos(a) * r * 0.78, z + Math.sin(a) * r * 0.78, 0.22, 2, 0.75 * smooth(t / 0.05) * (1 - smooth((t - 0.08) / 0.3)), COL.holy, i * 0.3); }
    if (hit > 0.01) { shaft(x, z, 1.35, 5.6, 1.5 * hit, COL.holy, 0.7, 0.3); shaft(x, z, 0.42, 5.6, 1.0 * hit, COL.holy, 0.2, 0.3); }
    if (p > 0 && p < 0.35) ring({ x, z, r: r * 1.3, u: p / 0.35, col: COL.holy, amp: 1.4, seed: 0.2 });
    if (at(rec, 'boom', L, 0.8)) { sparks({ x, y: H(x, z) + 0.3, z, n: count(16, loud(S)), speed: 3.6, up: 4, col: COL.holy, life: 0.55 }); dust({ x, z, n: count(9), r: 0.3, speed: 3, s0: 0.15, s1: 0.5, dens: 0.4 }); mark({ kind: MARK.crack, x, z, r: r * 0.62, rot: rec.seed, col: COL.holy, life: 7, fade: 3, seed: rec.seed % 9 }); }
    return lit(S, p > 0 ? 3.0 * Math.exp(-p / 0.2) : 0.7 * smooth(L / 0.3), GOLD);
  },
  /** a garden of green light held round them, each of the party in its edge */
  sanctuary(S, rec, L) {
    if (L == null) return null;
    const x = S.tx, z = S.tz, r = reach(S), on = smooth(L / 0.3) * (1 - smooth((L - 3.5) / 0.5)), land = Math.exp(-L / 0.4);
    mark({ hold: true, kind: MARK.glyph, x, z, r, col: COL.life, amp: on * (0.52 * calm() + 0.7 * land), prog: smooth(L / 0.4), age: L, life: 1, seed: 0 });
    if (L - (rec.d ?? -1) > (isLow() ? 0.24 : 0.13) && on > 0.3) { rec.d = L; const s = seedNext(), a = rnd(s, 1) * 6.283, d = r * (0.3 + 0.6 * rnd(s, 2)); lifts(x + Math.cos(a) * d, z + Math.sin(a) * d, 1, 0.05, COL.life, 2.1, 0.7); }
    S.reached.slice(0, 3).forEach((o, i) => { const t = L - 0.1 * i; if (t > 0 && t < 0.7) shaft(o.x, o.z, 0.45, 2.2, 0.8 * smooth(t / 0.1) * (1 - smooth((t - 0.2) / 0.5)), COL.life, i * 0.4); });
    return lit(S, 0.8 * on + 0.8 * land, GREEN);
  },
  /** gold down on the fallen, long enough to stand in */
  revive(S, rec, L) {
    if (L == null) return null;
    const x = S.tx, z = S.tz, g = smooth(L / 0.12) * (1 - smooth((L - 0.7) / 0.7)); shaft(x, z, 0.85, 4.4, 1.2 * g, COL.holy, 0.3, 0.26); shaft(x, z, 0.36, 4.4, 1.1 * g, COL.holy, 0.8, 0.26);
    if (g > 0.01) mark({ hold: true, kind: MARK.glyph, x, z, r: 1.25, col: COL.holy, amp: 1.05 * g, prog: smooth(L / 0.3), age: L, life: 1, seed: 0 });
    if (at(rec, 'a', L, 0.05)) { ringOnce(x, z, 1.6, COL.holy, 0.45); lifts(x, z, count(8), 0.5, COL.holy, 3); } if (at(rec, 'b', L, 0.45)) lifts(x, z, count(6), 0.5, COL.holy, 3);
    return lit(S, 2.2 * Math.exp(-L / 0.55), GOLD);
  },
  // ── FIGHTER ───────────────────────────────────────────────────────────────────────────────────────────────────────
  /** one wide sweep of the great blade round him toward the foe and past, dust off its edge, a gouge where it came through */
  cleave(S, rec, L) {
    if (L == null) return null;
    const a0 = Math.atan2(S.tz - S.z, S.tx - S.x), y = H(S.x, S.z) + 0.8, head = smooth(L / 0.09), out = 1 - smooth((L - 0.2) / 0.2);   // (round in 0.09 s, stood whole to 0.2, gone by 0.4)
    if (out > 0.01) {
      const from = a0 - 1.55, half = Math.max(0.08, 1.55 * head), mid = from + half, thin = 0.5 * (1 - out), trail = 0.42 * (1 - 0.75 * smooth((L - 0.07) / 0.05));
      crescent({ x: S.x, z: S.z, y, tip: 0.42, a: mid, half, r0: 0.7 + 0.75 * thin, r1: 2.0 + 0.1 * smooth(L / 0.3), age: 0.7 * (1 - out), trail: head < 1 ? trail : 0, col: COL.steel, gain: 2.45 * out, over: 1.7 });
      crescent({ x: S.x, z: S.z, y: y - 0.4, tip: 0.2, a: mid - 0.12, half: half * 0.92, r0: 1.0, r1: 1.72, age: 0.12 + 0.8 * (1 - out), trail: head < 1 ? 0.5 : 0, col: COL.steel, gain: 1.3 * out, over: 0.2 });
    }
    if (at(rec, 'dust', L, 0.05)) { const k = loud(S), s = seedNext(); for (let i = 0, n = count(8, k); i < n; i++) { const a = a0 - 1.3 + 2.6 * (i / (n - 1 || 1)), x = S.x + Math.cos(a) * 1.7, z = S.z + Math.sin(a) * 1.7; dust({ x, z, dx: Math.cos(a + 0.7), dz: Math.sin(a + 0.7), n: 1, speed: 2.1, s0: 0.13, s1: 0.44, dens: 0.42, delay: 0.012 * i }); if (i % 2) sparks({ x, y: y - 0.2, z, dx: Math.cos(a + 1.2), dz: Math.sin(a + 1.2), n: 2, speed: 4.6, up: 1.8, col: COL.steel, seed: rnd(s, i) }); }
      const x = S.x + Math.cos(a0) * 1.65, z = S.z + Math.sin(a0) * 1.65; mark({ kind: MARK.gouge, x, z, r: 0.75, r2: 0.28, rot: a0 + Math.PI / 2, col: COL.steel, life: 6, fade: 3, seed: rec.seed % 9 });
      for (const o of S.reached.slice(0, 4)) cut({ x: o.x, y: H(o.x, o.z) + 0.9, z: o.z, dx: -Math.sin(a0), dz: Math.cos(a0), len: 0.8, w: 0.15, life: 0.17, delay: 0.02, col: COL.steel, heat: 1.2 }); }
    return { x: S.tx, z: S.tz, k: 1.2 * Math.exp(-Math.max(0, L - 0.06) / 0.13), color: [1.7, 1.35, 0.85] };
  },
  /** the cut that leaves the blade: a standing crescent run down its lane, tearing the floor as it goes */
  cutting_wave(S, rec, L) {
    if (L == null) return null;
    const dx = S.tx - S.fx, dz = S.tz - S.fz, l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l, len = Math.min(3, l), run = len * smooth(L / 0.38), out = 1 - smooth((L - 0.33) / 0.2), x = S.fx + ux * run, z = S.fz + uz * run, y = H(x, z);
    if (out > 0.02) {                                          // (turned to the eye whichever way its lane runs, thinning to its lip as it's spent)
      const a = Math.atan2(uz, ux), bx = x - ux * 1.2, bz = z - uz * 1.2, spent = smooth((L - 0.18) / 0.32), age = 0.5 * spent, in0 = smooth(L / 0.05);
      crescent({ x: bx, z: bz, y: y + 0.55, tip: 0.62, a, half: 1.2, r0: 0.5 + 0.55 * spent, r1: 1.35, age, col: COL.steel, gain: 2.6 * out * in0, over: 0.7 });
      crescent({ x: bx - ux * 0.38, z: bz - uz * 0.38, y: y + 0.42, tip: 0.5, a, half: 1.0, r0: 0.75 + 0.3 * spent, r1: 1.28, age: age + 0.22, col: COL.steel, gain: 1.3 * out * in0, over: 0.5 });
    }
    if (L < 0.36 && run - (rec.d ?? -1) > (isLow() ? 0.7 : 0.42)) { rec.d = run; mark({ kind: MARK.gouge, x, z, r: 0.42, r2: 0.12, rot: Math.atan2(uz, ux), col: COL.steel, life: 5, fade: 3, seed: run * 3 }); dust({ x, z, dx: ux, dz: uz, n: 2, speed: 1.3, s0: 0.12, s1: 0.38, dens: 0.4 }); sparks({ x, y: y + 0.12, z, dx: ux, dz: uz, n: 2, speed: 3, up: 2.6, col: COL.steel }); }
    return { x, z, k: 1.1 * out, color: [1.7, 1.4, 0.9] };
  },
  /** he springs: dust; the floor under the foe lights as he comes; he lands: it breaks, and what broke is thrown */
  vault(S, rec, L) {
    if (L == null) return null;
    const x = S.tx, z = S.tz, A = S.air || 0.3, P = S.hit != null ? S.hit : L >= A + 0.25 ? L - A : null, g = smooth(L / A);
    if (at(rec, 'up', L, 0)) dust({ x: S.fx, z: S.fz, n: count(6), r: 0.15, speed: 1.8, s0: 0.14, s1: 0.45, dens: 0.42 });
    if (P == null) { mark({ hold: true, kind: MARK.pool, x, z, r: 1.5 - 0.6 * g, col: COL.steel, amp: 0.25 + 0.6 * g, prog: 1, age: L, life: 1 }); return lit(S, 0.4 * g, [1.6, 1.3, 0.8]); }
    if (!rec.down) { rec.down = true; const y = H(x, z), s = seedNext(), k = loud(S);
      mark({ kind: MARK.crack, x, z, r: 1.45, rot: s * 6, col: COL.steel, life: 4.5, fade: 2.5, seed: s * 9 }); runRing({ x, z, r: 2.1, life: 0.42, col: COL.dust, amp: -1.1 });
      cut({ x, y: y + 0.85, z, len: 1.5, w: 0.24, life: 0.2, col: COL.steel, heat: 1.25, tilt: 0.1 }); dust({ x, z, n: count(12, k), r: 0.4, speed: 4, drag: 3, s0: 0.2, s1: 0.62, dens: 0.5, life: 0.95 });
      shards({ x, y: y + 0.1, z, n: count(14, k), speed: 3, up: 4.4, s: 0.09, col: COL.stone }); sparks({ x, y: y + 0.3, z, n: count(12, k), speed: 5, up: 3, col: COL.steel }); }
    return lit(S, 2.4 * Math.exp(-P / 0.18), [1.9, 1.5, 0.8]);
  },
  /** the floor goes out from under them: cracks, and the rock itself up through it (Luminati's spikes, as they were) */
  earthshatter(S, rec, L, K) {
    if (L == null) return null;
    const x = S.x, z = S.z, y = H(x, z), r = reach(S);
    if (!rec.rocks) { rec.rocks = []; rec.spec = []; for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283 + (rec.seed % 9) * 0.07, d = 0.5 + 0.9 * (((i * 37 + rec.seed) % 7) / 6), px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d, h = K.rocks.spawn({ x: px, y: H(px, pz) - 0.02, z: pz, height: 0.55 + 0.45 * (((i * 53 + rec.seed) % 5) / 4), radius: 0.3, yaw: a, tiltX: Math.cos(a) * 0.2, tiltZ: Math.sin(a) * 0.2, seed: rec.seed + i * 11, aspect: 0.7 }); if (h >= 0) { rec.rocks.push(h); rec.spec.push({ h, start: 0.05 + 0.02 * (i % 4) }); } } }
    for (const sp of rec.spec) K.rocks.set(sp.h, { rise: riseAt((L - sp.start) / 0.14) * (1 - smooth((L - 1.0) / 0.35)), crack: smooth((L - 0.65) / 0.3) });
    if (at(rec, 'boom', L, 0)) { const s = seedNext(), k = loud(S); mark({ kind: MARK.crack, x, z, r: r * 1.1, rot: s * 6, col: COL.fire, amp: 1.15, life: 5, fade: 2.5, seed: s * 9 }); runRing({ x, z, r: r * 1.3, life: 0.5, col: COL.dust, amp: -1.4 }); runRing({ x, z, r: r * 1.1, life: 0.3, col: COL.steel, amp: 1.2 });
      dust({ x, z, n: count(16, k), r: 0.5, speed: r * 2.6, drag: 2.6, s0: 0.24, s1: 0.85, dens: 0.55, life: 1.2 }); dust({ x, z, n: count(7, k), r: 0.7, speed: 0.9, up: 2.7, s0: 0.2, s1: 0.75, dens: 0.5, life: 1.3, delay: 0.05 }); shards({ x, y: y + 0.1, z, n: count(20, k), speed: 3.4, up: 5.4, s: 0.11, col: COL.stone, life: 0.95 }); sparks({ x, y: y + 0.2, z, n: count(14, k), speed: 4.6, up: 3.6, col: COL.fire }); }
    const gl = smooth(L / 0.05) * Math.exp(-L / 0.4); if (gl > 0.03) mark({ hold: true, kind: MARK.pool, x, z, r: r * 0.95, col: COL.fire, amp: 1.0 * gl, prog: 0, age: L, life: 1 });
    return { x, z, k: 2.6 * Math.exp(-L / 0.3), color: [1.9, 1.15, 0.5] };
  },
  /** two blades' sweeps going round him while it lasts, dust drawn off the floor after them */
  whirling_blades(S, rec, L) {
    if (L == null) return null;
    const on = smooth(L / 0.25) * (1 - smooth((L - 4.6) / 0.4)), y = H(S.x, S.z) + 0.72; if (on < 0.02) return null;
    for (let i = 0; i < 2; i++) crescent({ x: S.x, z: S.z, y: y + 0.1 * Math.sin(L * 7 + i * 3), tip: 0.2, over: 0.9, a: L * 9.5 + i * Math.PI, half: 1.5, r0: 0.7, r1: 1.75, age: 0.06, trail: 1, col: COL.steel, gain: 3.4 * on * calm() });
    if (L - (rec.d ?? -1) > (isLow() ? 0.2 : 0.11)) { rec.d = L; const a = L * 9.5; dust({ x: S.x + Math.cos(a) * 1.05, z: S.z + Math.sin(a) * 1.05, dx: -Math.sin(a), dz: Math.cos(a), n: 1, speed: 1.6, s0: 0.1, s1: 0.34, dens: 0.32, life: 0.55 }); }
    return { x: S.x, z: S.z, k: 0.6 * on, color: [1.6, 1.4, 1.0] };
  },
  /** his second breath: wind up round him in long strands, green, and the floor breathing out (the owner: brighter) */
  second_wind(S, rec, L) {
    if (L == null) return null;
    const g = smooth(L / 0.12) * (1 - smooth((L - 0.65) / 0.5)), y0 = H(S.x, S.z); if (g > 0.01) { for (let i = 0; i < (isLow() ? 2 : 3); i++) { const a = L * 9 + i * 2.094, h = 0.1 + 1.75 * clamp01(L / 0.75), r = 0.62 - 0.18 * clamp01(L / 0.75); tail(`wind:${S.key}:${i}`, S.x + Math.cos(a) * r, y0 + h, S.z + Math.sin(a) * r, 0.26, COL.life, 0.3, 1.5 * g); } shaft(S.x, S.z, 0.6, 2.6, 1.1 * g, COL.life, 0.5); mark({ hold: true, kind: MARK.pool, x: S.x, z: S.z, r: 1.05, col: COL.life, amp: 1.2 * g, prog: 1, age: L, life: 1 }); }
    if (at(rec, 'a', L, 0)) { runRing({ x: S.x, z: S.z, r: 1.5, life: 0.42, col: COL.life, amp: 1.3 }); lifts(S.x, S.z, count(10), 0.5, COL.life, 3.2); }
    return { x: S.x, z: S.z, k: 1.9 * Math.exp(-L / 0.4), color: GREEN };
  },
  // ── ROGUE ─────────────────────────────────────────────────────────────────────────────────────────────────────────
  /** two cuts crossing, the second a breath after the first, long and red (the owner: brighter), out of a shadow's rush */
  backstab(S, rec, L) {
    if (L == null) return null;
    const x = S.tx, z = S.tz, y = H(x, z) + 0.95; if (at(rec, 'a', L, 0)) { cut({ x, y, z, len: 1.1, w: 0.2, life: 0.42, col: COL.crimson, heat: 1.9, tilt: 0.75 }); cut({ x, y, z, len: 1.1, w: 0.2, life: 0.44, col: COL.crimson, heat: 2, tilt: -0.75, delay: 0.045 }); card({ kind: KIND.glow, x, y, z, life: 0.16, s0: 0.35, s1: 0.75, heat: 1.05, dens: 0.1, col: COL.crimson, bias: 1.3 }); const dx = x - S.x, dz = z - S.z; dust({ x: S.x, z: S.z, y: H(S.x, S.z) + 0.6, dx, dz, n: count(3), speed: 2.4, s0: 0.18, s1: 0.45, col: COL.shadow, dens: 0.55, life: 0.45 }); sparks({ x, y, z, dx, dz, n: count(8), speed: 3.6, up: 2.6, col: COL.crimson }); }
    return lit(S, 1.6 * Math.exp(-L / 0.14), [1.9, 0.4, 0.45]);
  },
  kidney_shot(S, rec, L) {
    if (L == null) return null;
    const x = S.tx, z = S.tz, y = H(x, z) + 0.75; if (at(rec, 'a', L, 0)) { cut({ x, y, z, len: 0.85, w: 0.2, life: 0.2, col: COL.crimson, heat: 1.4, tilt: 1.5 }); card({ kind: KIND.glow, x, y, z, life: 0.14, s0: 0.25, s1: 0.6, heat: 1, dens: 0.1, col: COL.crimson, bias: 1.3 }); dust({ x, z, y: y - 0.2, n: count(5), r: 0.1, speed: 1.7, s0: 0.12, s1: 0.38, dens: 0.42 }); sparks({ x, y, z, n: count(7), speed: 2.8, up: 2.4, col: COL.steel }); }
    return lit(S, 1.0 * Math.exp(-L / 0.13), [1.8, 0.5, 0.5]);
  },
  /** gone in a rush of dark smoke that hangs about her while it lasts */
  smoke_step(S, rec, L) {
    if (L == null) return null;
    if (at(rec, 'a', L, 0)) { dust({ x: S.x, z: S.z, y: H(S.x, S.z) + 0.4, n: count(11), r: 0.15, speed: 2.1, up: 1.1, s0: 0.24, s1: 0.7, life: 1.3, dens: 0.72, col: [0.36, 0.35, 0.41], bias: 1.1 }); dust({ x: S.x, z: S.z, y: H(S.x, S.z) + 0.9, n: count(4), r: 0.1, speed: 0.7, up: 1.3, s0: 0.2, s1: 0.5, life: 1, dens: 0.6, col: [0.5, 0.49, 0.56], bias: 1.2 }); }
    return null;
  },
  /** a phial's worth thrown: gobs of it off the struck man, the floor wet (what he carries after is held: fx.js carry) */
  venom(S, rec, L) {
    if (L == null) return null;
    const x = S.tx, z = S.tz, y = H(x, z) + 0.95; if (at(rec, 'a', L, 0)) { cut({ x, y, z, len: 0.6, w: 0.14, life: 0.15, col: COL.venom, heat: 1.1 }); shards({ x, y, z, n: count(12), speed: 1.9, up: 2.6, s: 0.055, col: [0.32, 0.66, 0.08], heat: 0.55, life: 0.8 }); dust({ x, y, z, n: 2, speed: 0.7, s0: 0.14, s1: 0.42, col: [0.34, 0.6, 0.1], dens: 0.34, heat: 0.1, bias: 1.1 }); mark({ kind: MARK.goo, x, z, r: 0.62, col: [0.28, 0.54, 0.07], life: 4, fade: 2, seed: seedNext() * 9 }); }
    return lit(S, 0.7 * Math.exp(-L / 0.2), [0.9, 1.7, 0.3]);
  },
  /** five knives, each a thread of light, and a cut where one finds someone */
  fan_of_knives(S, rec, L) {
    if (L == null) return null;
    const a0 = Math.atan2(S.tz - S.z, S.tx - S.x), run = 3 * smooth(L / 0.28), y = H(S.x, S.z) + 0.75;
    if (L < 0.3) for (let i = 0; i < 5; i++) { if (isLow() && i % 2) continue; const a = a0 + (i - 2) * 0.26; tail(`fan:${S.key}:${i}`, S.x + Math.cos(a) * (0.35 + run), y, S.z + Math.sin(a) * (0.35 + run), 0.13, COL.verdant, 0.13, 1.1); }
    S.reached.slice(0, 5).forEach((o, i) => { const d = Math.hypot(o.x - S.x, o.z - S.z); if (at(rec, 'h' + i, L, 0.04 + 0.07 * d)) { cut({ x: o.x, y: H(o.x, o.z) + 0.9, z: o.z, dx: o.x - S.x, dz: o.z - S.z, len: 0.5, w: 0.12, life: 0.14, col: COL.verdant, heat: 1.05 }); sparks({ x: o.x, y: H(o.x, o.z) + 0.9, z: o.z, dx: o.x - S.x, dz: o.z - S.z, n: count(4), speed: 3, col: COL.verdant }); } });
    return null;
  },
  /** smoke where she was, smoke where she comes out, and the cut between */
  shadowstep(S, rec, L) {
    if (L == null) return null;
    const A = S.air || 0, P = S.hit != null ? S.hit : L >= A + 0.25 ? L - A : null, x = S.tx, z = S.tz, smoke = (px, pz, up) => { dust({ x: px, z: pz, y: H(px, pz) + 0.5, n: count(9), r: 0.15, speed: 2.1, up, s0: 0.28, s1: 0.85, life: 1.05, dens: 0.8, col: [0.17, 0.155, 0.2], bias: 1 }); dust({ x: px, z: pz, y: H(px, pz) + 0.8, n: 2, r: 0.05, speed: 0.6, up: 1.4, s0: 0.2, s1: 0.5, life: 0.6, dens: 0.1, heat: 0.45, col: COL.violet, bias: 1.2 }); };
    if (at(rec, 'go', L, 0)) smoke(S.fx, S.fz, 1.2);
    if (P == null && L < 0.6) { const u = smooth(L / Math.max(0.1, A)), px = S.fx + (x - S.fx) * u, pz = S.fz + (z - S.fz) * u; tail(`step:${S.key}`, px, H(px, pz) + 0.75, pz, 0.62, COL.violet, 0.24, 1.1); if (L - (rec.s ?? -1) > 0.045) { rec.s = L; dust({ x: px, z: pz, y: H(px, pz) + 0.6, n: 1, speed: 0.4, up: 0.4, s0: 0.24, s1: 0.5, life: 0.7, dens: 0.75, col: [0.17, 0.155, 0.2], bias: 0.9 }); } }
    if (P != null && !rec.hitD) { rec.hitD = true; smoke(x, z, 0.8); const y = H(x, z) + 0.95; cut({ x, y, z, len: 1.55, w: 0.25, life: 0.27, col: COL.crimson, heat: 1.9, tilt: 0.6 }); cut({ x, y, z, len: 1.3, w: 0.22, life: 0.27, col: COL.crimson, heat: 1.9, tilt: -0.8, delay: 0.05 }); card({ kind: KIND.glow, x, y, z, life: 0.18, s0: 0.4, s1: 0.9, heat: 1.1, dens: 0.1, col: COL.crimson, bias: 1.3 }); sparks({ x, y, z, n: count(12), speed: 4, up: 3, col: COL.crimson }); }
    return P != null ? lit(S, 2.0 * Math.exp(-P / 0.17), [1.9, 0.4, 0.5]) : null;
  },
  // ── SHAMAN ────────────────────────────────────────────────────────────────────────────────────────────────────────
  /** a cord of it drawn out of the foe into the shaman, wavering, two strands about each other (the owner: brighter) */
  spirit_drain(S, rec, L) {
    if (L == null) return null;
    const y0 = H(S.tx, S.tz) + 1, p = staffAt(S.x, S.z) || [S.x, H(S.x, S.z) + 1.2, S.z], dx = p[0] - S.tx, dz = p[2] - S.tz, u = clamp01(L / 0.42), k = loud(S), on = smooth(L / 0.05) * (1 - smooth((L - 0.5) / 0.25));
    // (two cords stood between them, winding, a swell going up each; the foe's end burning while it's drawn, the staff's after)
    if (on > 0.02) for (let i = 0; i < 2; i++) cord({ ax: S.tx, ay: y0, az: S.tz, bx: p[0], by: p[1], bz: p[2], w: 0.46 * (0.6 + 0.4 * on), wob: 0.24, lift: 0.22, ph: L * -11 + i * Math.PI, at: (L * 2.3 + i * 0.35) % 1.25 - 0.12, col: COL.spirit, gain: 2.1 * on, seed: 0.3 + i * 0.4 });
    const foe = smooth(L / 0.04) * (1 - smooth((L - 0.34) / 0.3)), me = smooth((L - 0.3) / 0.12) * (1 - smooth((L - 0.55) / 0.3));
    if (foe > 0.02) { card({ hold: true, kind: KIND.glow, x: S.tx, y: y0, z: S.tz, s: 0.85 - 0.25 * u, heat: 1.7 * foe, dens: 0.05, col: COL.spirit, bias: 1.5 }); card({ hold: true, kind: KIND.glow, x: S.tx, y: y0, z: S.tz, s: 0.34, heat: 1.5 * foe, dens: 0.05, col: COL.spirit, bias: 1.6 }); mark({ hold: true, kind: MARK.pool, x: S.tx, z: S.tz, r: 0.95, col: COL.spirit, amp: 0.9 * foe, prog: 1, age: L, life: 1 }); }
    if (me > 0.02) card({ hold: true, kind: KIND.glow, x: p[0], y: p[1], z: p[2], s: 0.62, heat: 1.6 * me, dens: 0.05, col: COL.spirit, bias: 1.5 });
    if (L < 0.4 && L - (rec.d ?? -1) > (isLow() ? 0.09 : 0.05)) { rec.d = L; const s = seedNext(), a = rnd(s, 1) * 6.28, r = 0.3, li = 0.4; card({ kind: KIND.spark, x: S.tx + Math.cos(a) * r, y: y0 + (rnd(s, 2) - 0.5) * 0.8, z: S.tz + Math.sin(a) * r, vx: (dx - Math.cos(a) * r) / li, vy: (p[1] - y0) / li, vz: (dz - Math.sin(a) * r) / li, g: 0, drag: 0, life: li, s0: 0.032, s1: 0.016, as: 0.05, heat: 1, col: COL.spirit, gy: -99, bias: 1.2 }); }
    if (at(rec, 'a', L, 0)) dust({ x: S.tx, z: S.tz, y: y0, dx, dz, n: count(3, k), speed: 1.2, s0: 0.16, s1: 0.42, col: COL.spirit, heat: 0.45, dens: 0.12, life: 0.5, bias: 1 });
    return { x: S.tx + dx * smooth((L - 0.3) / 0.2), z: S.tz + dz * smooth((L - 0.3) / 0.2), k: 1.9 * (1 - smooth((L - 0.45) / 0.35)), color: TEAL };
  },
  /** a breath out over the floor and long leaves of light up each of them (the owner: brighter) */
  ancestors_breath(S, rec, L) {
    if (L == null) return null;
    if (at(rec, 'a', L, 0)) { runRing({ x: S.x, z: S.z, r: 3, life: 0.6, col: COL.spirit, amp: 1.5 }); S.reached.slice(0, 5).forEach((o) => { lifts(o.x, o.z, count(9), 0.45, COL.verdant, 2.9, 0.8); }); }
    const g = smooth(L / 0.15) * (1 - smooth((L - 0.6) / 0.6)); if (g > 0.01) S.reached.slice(0, 4).forEach((o, i) => { shaft(o.x, o.z, 0.52, 2.5, 1.15 * g, COL.verdant, i * 0.3); mark({ hold: true, kind: MARK.pool, x: o.x, z: o.z, r: 0.85, col: COL.verdant, amp: 1.05 * g, prog: 1, age: L, life: 1 }); if (L < 0.8) { const a = L * 9 + i; tail(`breath:${S.key}:${i}`, o.x + Math.cos(a) * 0.5, H(o.x, o.z) + 0.1 + 2 * L, o.z + Math.sin(a) * 0.5, 0.22, COL.verdant, 0.3, 1.3 * g); } });
    return { x: S.x, z: S.z, k: 1.9 * Math.exp(-L / 0.45), color: GREEN };
  },
  thunder_drum(S, rec, L) {
    if (L == null) return null;
    const x = S.tx, z = S.tz, r = reach(S); if (at(rec, 'a', L, 0)) { runRing({ x, z, r: r * 1.15, life: 0.4, col: COL.spirit, amp: 1.5 }); runRing({ x, z, r: r * 1.1, life: 0.55, col: COL.dust, amp: -0.9 }); dust({ x, z, n: count(12), r: 0.3, speed: r * 2.4, drag: 2.8, s0: 0.18, s1: 0.56, dens: 0.44 }); mark({ kind: MARK.crack, x, z, r: 0.8, rot: rec.seed, col: COL.spirit, life: 5, fade: 3, seed: rec.seed % 9 }); S.reached.slice(0, 5).forEach((o) => sparks({ x: o.x, y: H(o.x, o.z) + 0.8, z: o.z, dx: o.x - x, dz: o.z - z, n: count(4), speed: 3.4, col: COL.spirit })); }
    return lit(S, 1.5 * Math.exp(-L / 0.2), TEAL);
  },
  /** a tally cut in the air over the foe, a stroke a mark; the third breaks them, and him, in violet */
  old_marks(S, rec, L) {
    if (L == null) return null;
    const x = S.tx, z = S.tz, y = H(x, z), n = Math.max(1, Math.min(3, S.k || 1)), brk = n >= 3, col = brk ? COL.violet : COL.spirit, on = smooth(L / 0.05) * (1 - smooth((L - (brk ? 0.14 : 0.5)) / 0.22)), R = (i) => (i - (n - 1) / 2) * 0.19;
    if (on > 0.02) for (let i = 0; i < n; i++) card({ hold: true, kind: KIND.streak, age: 0.24, life: 1, x: x + R(i) * 0.707, y: y + 2.3 + 0.08 * L, z: z - R(i) * 0.707, s: 0.12 + 0.05 * Math.exp(-L / 0.08), as: 3.1, rot: 0.24 + 0.1 * (i % 2), heat: (i === n - 1 ? 1.9 : 1.25) * on, dens: 0.3, col, bias: 1.6 });
    if (at(rec, 'a', L, 0)) { cut({ x, y: y + 0.95, z, len: 0.8, w: 0.15, life: 0.18, col, heat: 1.3, tilt: 0.3 }); sparks({ x, y: y + 1, z, n: count(6), speed: 2.6, up: 2.4, col }); }
    if (brk && at(rec, 'b', L, 0.12)) { shards({ x, y: y + 1.75, z, n: count(12), speed: 3, up: 2, s: 0.07, col: COL.violet, heat: 0.9, life: 0.6 }); card({ kind: KIND.glow, x, y: y + 1, z, life: 0.2, s0: 0.6, s1: 1.15, heat: 1.4, dens: 0.1, col: COL.violet, bias: 1.4 }); ringOnce(x, z, 1.15, COL.violet, 0.34); mark({ kind: MARK.crack, x, z, r: 0.7, rot: rec.seed, col: COL.violet, life: 4, fade: 2.5, seed: rec.seed % 9 }); }
    return lit(S, (brk ? 1.9 : 0.7) * Math.exp(-Math.max(0, L - (brk ? 0.12 : 0)) / 0.2), brk ? [1.2, 0.5, 1.9] : TEAL);
  },
  /** her sigil drawn on the floor under the knot, a thread of violet out to each foe it takes, and the green sunk into them */
  hex(S, rec, L) {
    if (L == null) return null;
    const x = S.tx, z = S.tz, r = Math.max(1.05, reach(S)), on = smooth(L / 0.1) * (1 - smooth((L - 1.0) / 0.5));
    mark({ hold: true, kind: MARK.sigil, x, z, r, col: COL.hex, amp: 0.92 * on * calm(), prog: smooth(L / 0.4), age: L * 0.35, life: 1, seed: 0.2 });
    const g = smooth((L - 0.2) / 0.12) * (1 - smooth((L - 0.55) / 0.3)); S.reached.slice(0, isLow() ? 2 : 4).forEach((o, i) => { if (g > 0.02) cord({ ax: x, ay: H(x, z) + 0.08, az: z, bx: o.x, by: H(o.x, o.z) + 0.7, bz: o.z, w: 0.26, wob: 0.14, lift: 0.5, ph: L * 9 + i * 2, at: (L - 0.2) * 2.6, col: COL.violet, gain: 1.4 * g, seed: i * 0.21 });
      if (at(rec, 'h' + i, L, 0.42)) { dust({ x: o.x, z: o.z, y: H(o.x, o.z) + 1.3, n: 3, r: 0.16, speed: 0.3, up: -1.2, g: 0.4, s0: 0.14, s1: 0.36, dens: 0.24, heat: 0.3, life: 0.8, col: [0.4, 0.75, 0.12], bias: 1.1 }); mark({ kind: MARK.goo, x: o.x, z: o.z, r: 0.45, col: [0.26, 0.4, 0.08], amp: 0.8, life: 1.5, fade: 1.5, seed: seedNext() * 9 }); } });
    return lit(S, 1.3 * on * Math.exp(-L / 0.6), [0.9, 1.8, 0.4]);
  },
  /** the floor split under each foe and thorned roots up out of it, gripping, as long as they hold */
  binding_roots(S, rec, L) {
    if (L == null) return null;
    if (at(rec, 'a', L, 0)) {
      S.reached.slice(0, isLow() ? 4 : 6).forEach((o, q) => {
        const s = seedNext(), y = H(o.x, o.z); mark({ kind: MARK.crack, x: o.x, z: o.z, r: 0.62, rot: s * 6, col: COL.hex, life: 3, fade: 2, seed: s * 9 }); dust({ x: o.x, z: o.z, n: count(3), r: 0.2, speed: 1.2, s0: 0.12, s1: 0.4, dens: 0.42 });
        shards({ x: o.x, y: y + 0.1, z: o.z, n: count(4), speed: 1.6, up: 2.8, s: 0.06, col: COL.wood });
        // (rooted: they rise and stay, leaning in on him; written once, moved by their shader, gone with the hold)
        for (let i = 0, n = isLow() ? 4 : 6; i < n; i++) { const a = (i / n) * 6.283 + s * 6, d = 0.26 + 0.06 * rnd(s, i), h = 0.36 + 0.24 * rnd(s, i + 9), lean = Math.cos(a) * 0.707 - Math.sin(a) * 0.707; card({ kind: KIND.shard, x: o.x + Math.cos(a) * d, y: y + 0.02, z: o.z + Math.sin(a) * d, vy: h * 8.5, drag: 9, life: 2.5, delay: 0.02 * i + 0.03 * q, s0: h * 0.36, s1: h * 0.38, as: 2.7, rot: lean * 0.55, col: i % 3 === 1 ? [0.3, 0.36, 0.14] : [0.42, 0.29, 0.17], heat: 0.06, bias: 0.5, seed: 0, gy: -99 }); }
      });
      ringOnce(S.tx, S.tz, reach(S), COL.hex, 0.4);
    }
    return lit(S, 1.1 * Math.exp(-L / 0.3), [0.8, 1.7, 0.4]);
  },
  /** a handful of iron points thrown over the knot: they bounce, lie and catch the light, a thin red edge to their ground */
  caltrops(S, rec, L) {
    if (L == null) return null;
    const x = S.tx, z = S.tz, r = reach(S), on = smooth(L / 0.3) * (1 - smooth((L - 5.4) / 0.6));
    if (at(rec, 'a', L, 0)) { const s = seedNext(), y = H(x, z); for (let i = 0, n = isLow() ? 14 : 26; i < n; i++) { const a = i * 2.4 + rnd(s, i), d = r * 0.9 * Math.sqrt((i + 0.5) / n), li = 0.32 + 0.1 * rnd(s, i + 30), k = (1 - Math.exp(-0.7 * li)) / 0.7, X = x + Math.cos(a) * d * 0.25, Z = z + Math.sin(a) * d * 0.25; card({ kind: KIND.shard, x: X, y: y + 1.5, z: Z, vx: Math.cos(a) * d * 0.75 / k * 0.9, vy: 0.8, vz: Math.sin(a) * d * 0.75 / k * 0.9, g: 15, drag: 3.2, life: 6, s0: 0.062, s1: 0.06, as: 1.5, rot: rnd(s, i + 60) * 6.28, spin: 0, heat: 0.12 + 0.25 * rnd(s, i + 90), col: [0.75, 0.76, 0.82], bias: 0.3, seed: i }); } dust({ x, z, n: count(5), r: r * 0.5, speed: 0.8, s0: 0.12, s1: 0.34, dens: 0.3, delay: 0.3 }); }
    mark({ hold: true, kind: MARK.pool, x, z, r, col: COL.crimson, amp: 0.42 * on * calm(), prog: 1, age: L * 0.4, life: 1 });
    return null;
  },
  /** the war cry: a red ring out over the floor, a snap of it at each foe it turns, a wall of light up before him (the dome
   *  that stands after is Luminati's own: aura_wall) */
  shield_wall(S, rec, L) {
    if (L == null) return null;
    const x = S.x, z = S.z, y = H(x, z), g = smooth(L / 0.06) * (1 - smooth((L - 0.3) / 0.45));
    if (at(rec, 'a', L, 0)) { runRing({ x, z, r: 2.9, life: 0.5, col: COL.crimson, amp: 1.5 }); runRing({ x, z, r: 1.5, life: 0.36, col: COL.dust, amp: -1 }); dust({ x, z, n: count(7), r: 0.3, speed: 2.6, s0: 0.14, s1: 0.46, dens: 0.42 }); }
    if (g > 0.02) card({ hold: true, kind: KIND.shell, x, y: y + 0.95, z, s: 1.05 - 0.12 * g, as: 1.12, heat: 0.95 * g, dens: 1, col: COL.steel, bias: 1.5, seed: 0.3, gy: y });
    S.reached.slice(0, isLow() ? 4 : 7).forEach((o, i) => { const d = Math.hypot(o.x - x, o.z - z); if (at(rec, 's' + i, L, 0.05 + 0.09 * d)) { ringOnce(o.x, o.z, 0.6, COL.crimson, 0.34, 1.5); cut({ x: o.x, y: H(o.x, o.z) + 1.75, z: o.z, dx: x - o.x, dz: z - o.z, len: 0.5, w: 0.12, life: 0.26, col: COL.crimson, heat: 1.4 }); } });
    return { x, z, k: 1.5 * Math.exp(-L / 0.25), color: [1.9, 0.85, 0.45] };
  },
  /** the bellwarden's bell hung over its ground (Luminati's own, as it was): each toll a ring of it drawn in along the floor,
   *  the ground it guards edged under it */
  spirit_totem(S, rec, L, K) {
    if (L == null) return null;
    const x = S.tx, z = S.tz, y = H(x, z), on = smooth(L / 0.4) * (1 - smooth((L - 7.4) / 0.6)), toll = (L % 1.5) / 1.5, q = calm(), n = Math.floor(L / 1.5);
    if (!rec.bells) rec.bells = [K.bells.spawn({ x, y: -500, z, height: 1.4, palette: 0, seed: rec.seed })];
    if (rec.bells[0] >= 0) K.bells.set(rec.bells[0], { x, y: y + 2.3, z, swing: 0.35 * Math.sin(toll * Math.PI * 2) * Math.exp(-toll * 2), swingX: 1, swingZ: 0, spin: L * 0.3, dissolve: 1 - on, dissolveDir: 1, ghost: 0.15, glow: 1.2, strike: Math.exp(-toll * 6) });
    mark({ hold: true, kind: MARK.pool, x, z, r: 1.3, col: COL.spirit, amp: 0.75 * on * q, prog: 1, age: L * 0.5, life: 1 });
    if (toll < 0.55) mark({ hold: true, kind: MARK.ring, x, z, r: 2.05, prog: 1 - smooth(toll / 0.55) * 0.9, amp: 1.0 * on * q * smooth(toll / 0.08) * (1 - smooth((toll - 0.35) / 0.2)), col: COL.spirit, seed: 0.3, life: 1 });
    shaft(x, z, 0.4, 2.4, 0.5 * on * q * (0.35 + 0.65 * Math.exp(-toll * 5)), COL.spirit, 0.6, 0.08);
    if (rec.n !== n) { rec.n = n; const s = seedNext(); for (let i = 0; i < count(7); i++) { const a = (i / 7) * 6.283 + rnd(s, i), d = 1.7 + 0.3 * rnd(s, i + 9); card({ kind: KIND.dust, x: x + Math.cos(a) * d, y: H(x, z) + 0.14, z: z + Math.sin(a) * d, vx: -Math.cos(a) * 2.4, vy: 0.1, vz: -Math.sin(a) * 2.4, drag: 1.6, life: 0.7, s0: 0.12, s1: 0.34, dens: 0.36 * q, heat: 0.08, col: COL.spirit, bias: 0.4, seed: rnd(s, i + 20) * 9 }); } }
    return lit(S, (0.5 + 1.3 * Math.exp(-toll * 5)) * on, TEAL);
  },
  // ── what holds, drawn from the state by fx.js carry: the shipped ring and shell stand aside ───────────────────────
  aura_ward: () => null,
};
const ringOnce = (x, z, r, col, life, amp = 1.1) => runRing({ x, z, r, life, col, amp });
/** the skills whose moment in the light plane and whose Luminati pieces this look draws itself */
export const FX_DRAWN = Object.keys(FXS);
