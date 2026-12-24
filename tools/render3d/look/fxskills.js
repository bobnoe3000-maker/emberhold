// fxskills.js — the skills in the AAA look's effects (part `fx`, a PROTOTYPE: docs/aaa-look-proposal.md): one function a
// skill, called each frame it lives in place of world.js placeSpells' own (the quads of a 16-px atlas) and of its moment in
// the light plane (render/skillfx.js, skipped: renderer.js FX_SKILLS). The owner's ideas for each are kept, the sigil, the
// pillar, the glyph, the ice, and drawn again as volumes with a beginning, a blow and something left behind.
// S: the spell (world units; S.r its reach, S.reached where those it took stood, S.own the player's); rec: its pieces, kept
// between frames; L: s since it landed (null: still cast), as the sim says. Returns its light { x, z, k, color }, or null.
// A skill not here is drawn as it shipped.
import { KIND, MARK, COL, H, card, mark, sparks, shards, dust, fire, cut, ring, runRing, tail, trail, sample, crescent, staffAt, alight, count, isLow, isWarned, seedNext, rnd } from './fx.js';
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
  card({ hold: true, kind: KIND.glow, x: p[0], y: p[1], z: p[2], s: 0.16 + 0.34 * u * k, heat: 0.45 + 0.5 * u, dens: 0.05, col, bias: 1.2 });
  if (S.age - (rec.w || 0) > (isLow() ? 0.05 : 0.028)) { rec.w = S.age; const s = seedNext(), a = rnd(s, 1) * 6.28, r = 0.45 + 0.3 * rnd(s, 2), h = (rnd(s, 3) - 0.35) * 0.8, li = 0.17;
    card({ kind: KIND.spark, x: p[0] + Math.cos(a) * r, y: p[1] + h, z: p[2] + Math.sin(a) * r, vx: -Math.cos(a) * r / li, vy: -h / li, vz: -Math.sin(a) * r / li, g: 0, drag: 0, life: li, s0: 0.024, s1: 0.014, as: 0.05, heat: 1, col, gy: -99, bias: 1.2 }); }
}
/** a shaft of light on (x, z): h tall, w half-wide, k its strength */
const shaft = (x, z, w, h, k, col, seed = 0, dens = 0.22) => { if (k > 0.01) card({ hold: true, kind: KIND.shaft, x, y: H(x, z) + h * 0.5 * 0.98, z, s: w, as: (h * 0.5) / w, heat: k, dens: dens * Math.min(1, k), col, bias: 0.9, seed }); };
/** light going up off the ground, a few slivers of it, with an end to them */
const lifts = (x, z, n, r, col, up = 2.6, life = 0.6) => { for (let i = 0; i < n; i++) { const s = seedNext(), a = (i / n) * 6.28 + rnd(s, 1), d = r * (0.4 + 0.6 * rnd(s, 2)); card({ kind: KIND.spark, x: x + Math.cos(a) * d, y: H(x, z) + 0.1, z: z + Math.sin(a) * d, vy: up * (0.7 + 0.6 * rnd(s, 3)), g: 0, drag: 2.2, life: life * (0.7 + 0.5 * rnd(s, 4)), delay: 0.12 * rnd(s, 5), s0: 0.026, s1: 0.01, as: 0.1, heat: 0.9, col, bias: 0.9 }); } };
/** the ground burning over a patch r wide: two or three low hedges of flame, one behind another */
function burnt(x, z, r, g, seed) { const V = [-0.707, -0.707]; for (let i = 0; i < (isLow() ? 2 : 3); i++) { const d = (i - 1) * r * 0.42; card({ hold: true, kind: KIND.flame, x: x + V[0] * d + (i - 1) * 0.1, y: H(x, z) + r * 0.5 * (0.5 + 0.5 * g), z: z + V[1] * d - (i - 1) * 0.1, s: r * (i === 1 ? 1 : 0.78), as: 0.62 * (0.45 + 0.55 * g), heat: 0.55 + 0.5 * g, dens: 0.72 * g, col: COL.fire, bias: 0.12, seed: i * 1.37 + seed }); } }
/** a blade's sweep where the figure's own has none long enough (Cleave, Whirling Blades): a ribbon turned about (x, z) */
function sweep(key, x, z, y, a, r0, r1, col, life, gain, tilt = 0) {
  const c = Math.cos(a), s = Math.sin(a), t = trail(key, life, col, gain, 0), dy = tilt * Math.sin(a * 1 + 0.8); sample(t, x + c * r0, y + dy * r0, z + s * r0, x + c * r1, y + dy * r1, z + s * r1);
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
      fire({ x, y: y + 0.7, z, n: count(8, k), r: 0.28, speed: 3.2, up: 1.7, s0: 0.42, s1: 0.95, life: 1.15, heat: 1.2, seed: s });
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
      const g = smooth(p / 0.06) * (1 - smooth((p - 0.22) / 0.42));
      if (g > 0.02) { card({ hold: true, kind: KIND.flame, x, y: y + 1.75 * (0.6 + 0.4 * g), z, s: 0.92 * (0.45 + 0.55 * g), as: 2.3, heat: 1.15 * g + 0.15, dens: 0.82 * g, col: COL.fire, bias: 0.75, seed: 2.2 });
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
    if (at(rec, 'shut', L, 0.17)) card({ kind: KIND.glow, x, y, z, life: 0.24, s0: 0.85, s1: 1.35, heat: 0.6, dens: 0.05, col: COL.arcane, bias: 1.5 });
    if (L < 0.45) ring({ x, z, r: 1.15, u: L / 0.45, col: COL.arcane, amp: 1.1, seed: 0.1 });
    return lit(S, 1.9 * Math.exp(-Math.abs(L - 0.17) / 0.2), ARC);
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
    S.reached.slice(0, 4).forEach((o, i) => { const t = L - 0.15 - i * 0.05; if (t > 0 && t < 0.7) shaft(o.x, o.z, 0.5, 2.5, 0.95 * smooth(t / 0.08) * (1 - smooth((t - 0.15) / 0.5)), COL.holy, i * 0.3); if (at(rec, 'l' + i, L, 0.18 + i * 0.05)) lifts(o.x, o.z, count(5), 0.35, COL.holy, 2.2); });
    return { x: S.x, z: S.z, k: 1.6 * Math.exp(-L / 0.35), color: GOLD };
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
    if (hit > 0.01) { shaft(x, z, 1.25, 5.6, 1.7 * hit, COL.holy, 0.7, 0.3); shaft(x, z, 0.5, 5.6, 1.4 * hit, COL.holy, 0.2, 0.3); }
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
    const a0 = Math.atan2(S.tz - S.z, S.tx - S.x), y = H(S.x, S.z) + 0.85, u = L / 0.17;
    if (L < 0.32) { crescent({ x: S.x, z: S.z, y: y - 0.12, up: 0.25, a: a0 - 0.6 + 1.2 * smooth(L / 0.2), half: 1.25, r0: 0.95, r1: 2.05, age: 0.02 + 1.9 * Math.max(0, L - 0.05), col: COL.steel, gain: 2.1 * smooth(L / 0.04) }); crescent({ x: S.x, z: S.z, y: y - 0.45, up: 0, a: a0 - 0.8 + 1.2 * smooth(L / 0.2), half: 1.1, r0: 1.1, r1: 1.75, age: 0.2 + 1.9 * L, col: COL.steel, gain: 1.0 }); }
    if (u < 1.25) sweep(`cleave:${S.key}`, S.x, S.z, y, a0 - 1.55 + 3.1 * smooth(Math.min(1, u)), 0.75, 1.9, COL.steel, 0.24, 1.35, 0.16);
    if (at(rec, 'dust', L, 0.06)) { for (let i = 0, n = count(6, loud(S)); i < n; i++) { const a = a0 - 1.1 + 2.2 * (i / (n - 1 || 1)), x = S.x + Math.cos(a) * 1.7, z = S.z + Math.sin(a) * 1.7; dust({ x, z, dx: Math.cos(a), dz: Math.sin(a), n: 1, speed: 1.7, s0: 0.12, s1: 0.4, dens: 0.4, delay: 0.02 * i }); }
      const x = S.x + Math.cos(a0) * 1.65, z = S.z + Math.sin(a0) * 1.65; mark({ kind: MARK.gouge, x, z, r: 0.62, r2: 0.26, rot: a0 + Math.PI / 2, col: COL.steel, life: 6, fade: 3, seed: rec.seed % 9 });
      sparks({ x, y: y - 0.1, z, dx: Math.cos(a0 + 1), dz: Math.sin(a0 + 1), n: count(7, loud(S)), speed: 4.4, up: 2, col: COL.steel }); }
    return { x: S.tx, z: S.tz, k: 0.8 * Math.exp(-L / 0.12), color: [1.7, 1.35, 0.85] };
  },
  /** the cut that leaves the blade: a standing crescent run down its lane, tearing the floor as it goes */
  cutting_wave(S, rec, L) {
    if (L == null) return null;
    const dx = S.tx - S.fx, dz = S.tz - S.fz, l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l, len = Math.min(3, l), run = len * smooth(L / 0.38), out = 1 - smooth((L - 0.36) / 0.24), x = S.fx + ux * run, z = S.fz + uz * run, y = H(x, z);
    if (out > 0.02) {
      const a = Math.atan2(uz, ux), bx = x - ux * 1.05, bz = z - uz * 1.05, age = 0.35 * (1 - out);
      crescent({ x: bx, z: bz, y: y + 0.12, up: 0.75, a, half: 1.1, r0: 0.95, r1: 1.4, age, col: COL.steel, gain: 2.4 * out }); crescent({ x: bx - ux * 0.4, z: bz - uz * 0.4, y: y + 0.1, up: 0.3, a, half: 1, r0: 1.0, r1: 1.3, age: age + 0.2, col: COL.steel, gain: 1.6 * out });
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
    if (at(rec, 'boom', L, 0)) { const s = seedNext(), k = loud(S); mark({ kind: MARK.crack, x, z, r: r * 0.95, rot: s * 6, col: COL.steel, life: 5, fade: 2.5, seed: s * 9 }); runRing({ x, z, r: r * 1.25, life: 0.45, col: COL.dust, amp: -1.1 }); dust({ x, z, n: count(14, k), r: 0.5, speed: r * 2, drag: 2.6, s0: 0.22, s1: 0.7, dens: 0.5, life: 1.1 }); shards({ x, y: y + 0.1, z, n: count(18, k), speed: 3.2, up: 4.6, s: 0.1, col: COL.stone }); }
    return { x, z, k: 1.7 * Math.exp(-L / 0.22), color: [1.7, 1.3, 0.8] };
  },
  /** two blades' sweeps going round him while it lasts, dust drawn off the floor after them */
  whirling_blades(S, rec, L) {
    if (L == null) return null;
    const on = smooth(L / 0.25) * (1 - smooth((L - 4.6) / 0.4)), y = H(S.x, S.z) + 0.72; if (on < 0.02) return null;
    for (let i = 0; i < 2; i++) crescent({ x: S.x, z: S.z, y: y + 0.1 * Math.sin(L * 7 + i * 3), up: 0.12, a: L * 9.5 + i * Math.PI, half: 1.5, r0: 0.7, r1: 1.75, age: 0.06, trail: 1, col: COL.steel, gain: 3.4 * on * calm() });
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
    const A = S.air || 0, P = S.hit != null ? S.hit : L >= A + 0.25 ? L - A : null, x = S.tx, z = S.tz, smoke = (px, pz) => dust({ x: px, z: pz, y: H(px, pz) + 0.55, n: count(6), r: 0.12, speed: 1.4, up: 0.9, s0: 0.24, s1: 0.58, life: 0.85, dens: 0.7, col: [0.25, 0.23, 0.3], bias: 1 });
    if (at(rec, 'go', L, 0)) smoke(S.fx, S.fz);
    if (P != null && !rec.hitD) { rec.hitD = true; smoke(x, z); const y = H(x, z) + 0.95; cut({ x, y, z, len: 1.05, w: 0.19, life: 0.22, col: COL.crimson, heat: 1.6, tilt: 0.6 }); cut({ x, y, z, len: 0.9, w: 0.17, life: 0.22, col: COL.crimson, heat: 1.6, tilt: -0.8, delay: 0.05 }); sparks({ x, y, z, n: count(8), speed: 3.4, up: 2.6, col: COL.crimson }); }
    return P != null ? lit(S, 1.4 * Math.exp(-P / 0.16), [1.8, 0.4, 0.5]) : null;
  },
  // ── SHAMAN ────────────────────────────────────────────────────────────────────────────────────────────────────────
  /** a cord of it drawn out of the foe into the shaman, wavering, two strands about each other (the owner: brighter) */
  spirit_drain(S, rec, L) {
    if (L == null) return null;
    const y0 = H(S.tx, S.tz) + 1, p = staffAt(S.x, S.z) || [S.x, H(S.x, S.z) + 1.2, S.z], dx = p[0] - S.tx, dz = p[2] - S.tz, dy = p[1] - y0, l = Math.hypot(dx, dz) || 1, u = clamp01(L / 0.42);
    for (let i = 0; i < 2; i++) { const v = clamp01((L - i * 0.09) / 0.42); if (v <= 0 || v >= 1) continue; const w = Math.sin(v * Math.PI * 3 + i * Math.PI) * 0.26 * Math.sin(v * Math.PI); tail(`drain:${S.key}:${i}`, S.tx + dx * v - dz / l * w, y0 + dy * v + Math.abs(w) * 0.6, S.tz + dz * v + dx / l * w, 0.34, COL.spirit, 0.4, 1.9); }
    if (at(rec, 'a', L, 0)) { card({ kind: KIND.glow, x: S.tx, y: y0, z: S.tz, life: 0.22, s0: 0.65, s1: 0.25, heat: 1.3, dens: 0.1, col: COL.spirit, bias: 1.3 }); dust({ x: S.tx, z: S.tz, y: y0, dx, dz, n: 2, speed: 1.2, s0: 0.14, s1: 0.36, col: COL.spirit, heat: 0.4, dens: 0.12, life: 0.5, bias: 1 }); }
    if (at(rec, 'b', L, 0.42)) card({ kind: KIND.glow, x: p[0], y: p[1], z: p[2], life: 0.24, s0: 0.25, s1: 0.6, heat: 1.3, dens: 0.1, col: COL.spirit, bias: 1.3 });
    return { x: S.tx + (S.x - S.tx) * u, z: S.tz + (S.z - S.tz) * u, k: 1.2 * (1 - smooth((L - 0.4) / 0.4)), color: TEAL };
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
    return lit(S, 1.9 * Math.exp(-L / 0.2), TEAL);
  },
  // ── what holds, drawn from the state by fx.js carry: the shipped ring and shell stand aside ───────────────────────
  aura_ward: () => null,
};
const ringOnce = (x, z, r, col, life, amp = 1.1) => runRing({ x, z, r, life, col, amp });
/** the skills whose moment in the light plane and whose Luminati pieces this look draws itself */
export const FX_DRAWN = Object.keys(FXS);
