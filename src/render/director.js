// @ts-check
// director.js — the camera's own motion (the AAA look, a PROTOTYPE, docs/aaa-look-proposal.md, part `life`; ?look=life).
// Presentation only and pure: it is told where the hero is drawn, whom he fights and what just landed, and gives an offset
// and a push-in; it never reads or writes the sim, and the angle and the lens never change. renderer.js camera() adds the
// offset to the camera and scales this frame by (1 + z): the world, the overlay and every tap read that one camera, so
// nothing on screen can come apart from anything else.
//
//   · lead: the frame runs ahead of a walking hero, up to LEAD_X / LEAD_Y, on a critically damped spring: a reversal glides
//     across in half a second, it never whips with the thumb;
//   · framing: in a fight the frame leans toward the middle of the hero and his foes (so none of them is pushed out of it), re-picked every PICK s so one falling doesn't twitch it;
//   · trauma: blows add up to a shake that dies away, in fractions of a pixel (the shipped jolt was rounded to whole native
//     px: a crit's showed for 9 of its 110 ms), and a heavy one shoves the frame along itself on a spring;
//   · beats: a boss coming on and a boss falling, a short push toward him, one at a time, dropped the moment the stick moves.
// Its clock is real time (renderer.js), so a hit-stop holds the world and the shake goes on through it.
// Lengths are native px (0.975 CSS px on a 390-wide phone).

/** how far each kind of moment (renderer.js FEEL) shakes the frame (0..1 of its trauma) and shoves it along the blow, px */
export const SHOCK = /** @type {Record<string, { t: number, kick: number }>} */ ({
  crit: { t: 0.2, kick: 2.2 }, heavy: { t: 0.32, kick: 3.2 }, heavyCrit: { t: 0.42, kick: 4.6 }, slam: { t: 0.62, kick: 5 },
  struck: { t: 0.26, kick: 2.4 }, struckHeavy: { t: 0.42, kick: 4 }, struckBoss: { t: 0.62, kick: 5.5 }, nova: { t: 0.4, kick: 0 },
  blast: { t: 0.5, kick: 3 }, stamp: { t: 0.5, kick: 0 }, bell: { t: 0.32, kick: 0 }, down: { t: 0.5, kick: 3 }, bossDown: { t: 0.8, kick: 4 }, giant: { t: 0.6, kick: 0 },
});
/** the moments the world itself still holds for (main.js): the rest hold only the two in them (motion.js) */
export const WORLD_STOPS = new Set(['slam', 'down', 'bossDown']);

const LEAD_S = 0.32, LEAD_X = 34, LEAD_Y = 24, OUT_W = 4.6, BACK_W = 3;   // (s of walking ahead; the most, px; the spring out and back, rad/s)
const FIGHT_K = 0.55, FIGHT_LEAD = 0.3, FIGHT_X = 34, FIGHT_Y = 26, PICK = 0.4;
const SUM_X = 50, SUM_Y = 38;                                 // (lead and framing together: the hero stays in the middle 40–54 % of the height, clear of the cards)
const DECAY = 1.9, AMP = 7.5, POW = 1.5;                      // (trauma's fall a second; the shake's most, px; its curve)
const KICK_W = 38, KICK_Z = 0.3, KICK_GAIN = KICK_W / 0.68;   // (the shove's spring: back past and settled in a fifth of a second)
/** the push-ins (a boss's entrance, his fall): in, held and out (s), the scale, how far toward him and at most (px) */
export const BEATS = { enter: { in: 0.3, hold: 0.5, out: 0.6, z: 0.07, k: 0.5, cap: 70 }, fall: { in: 0.14, hold: 0.32, out: 0.7, z: 0.055, k: 0.4, cap: 60 } };
/** the push-in, on with the rest of the part: false leaves the lead, the framing and the shake alone */
export const PUSH_IN = true;

const clamp = (/** @type {number} */ x, /** @type {number} */ m) => (x < -m ? -m : x > m ? m : x);
const ease = (/** @type {number} */ x) => { const t = x < 0 ? 0 : x > 1 ? 1 : x; return t * t * (3 - 2 * t); };
/** a critically damped step toward `want`: [position, speed] @param {number} x @param {number} v @param {number} want @param {number} w @param {number} dt @param {number[]} [into] written into this (the loop's own: no array a frame) */
export function settle(x, v, want, w, dt, into = [0, 0]) { const e = Math.exp(-w * dt), d = x - want, q = (v + w * d) * dt; into[0] = want + (d + q) * e; into[1] = (v - w * q) * e; return into; }

/** the camera's motion for one renderer @param {{ calm?: boolean }} [o] calm: prefers-reduced-motion (a quarter of the shake, no push-in) */
export function createDirector(o = {}) {
  const still = o.calm ? 0.25 : 1, out = { ox: 0, oy: 0, z: 0 }, sv = [0, 0];
  let lx = 0, ly = 0, vx = 0, vy = 0, hx = 0, hy = 0, sx = 0, sy = 0, seen = false;
  let trauma = 0, t = 0, kx = 0, ky = 0, kvx = 0, kvy = 0, fx = 0, fy = 0, pickAt = -1;
  let beat = /** @type {null | { B: { in: number, hold: number, out: number, z: number, k: number, cap: number }, t: number, dx: number, dy: number }} */ (null);
  return {
    /** a moment landed near the hero, its way on screen (0, 0: none) @param {string} kind @param {number} ux @param {number} uy @param {number} [k] the menu's Hit feel */
    shock(kind, ux, uy, k = 1) {
      const S = SHOCK[kind]; if (!S || !(k > 0)) return;
      trauma = Math.min(1, Math.max(trauma, S.t * k) + Math.min(trauma, S.t * k) * 0.35);   // (a flurry builds, it doesn't stack to the top)
      const q = S.kick * KICK_GAIN * k * still; kvx = clamp(kvx + ux * q, 6 * KICK_GAIN); kvy = clamp(kvy + uy * q * 0.75, 6 * KICK_GAIN);
    },
    /** a boss's entrance or his fall, him (dx, dy) px from the hero on screen @param {'enter' | 'fall'} kind @param {number} dx @param {number} dy */
    beat(kind, dx, dy) { if (!PUSH_IN || o.calm || (beat && kind === 'enter')) return; beat = { B: BEATS[kind], t: 0, dx, dy }; },
    /** drop the beat in hand (the stick) */
    cancel() { if (beat && beat.t < beat.B.in + beat.B.hold) beat.t = beat.B.in + beat.B.hold + beat.B.out * (1 - Math.min(1, beat.t / beat.B.in)); },
    /** a new scene: everything still */
    reset() { lx = ly = vx = vy = sx = sy = trauma = kx = ky = kvx = kvy = fx = fy = 0; pickAt = -1; seen = false; beat = null; },
    /**
     * this frame's offset (px the frame moves toward: subtract it from the camera's) and push-in
     * @param {number} dt real s @param {{ x: number, y: number, free: number, foes?: { x: number, y: number }[] | null, fight?: boolean, ticks?: number }} f
     *   x, y: the hero on the ground's screen plane, px (no camera); free: 0 where the camera holds a fixed frame (a square);
     *   foes: the living ones near him, px from him; fight: a fight is on; ticks: the world's own time this frame, s (0 while it's held)
     */
    step(dt, f) {
      dt = Math.max(0, Math.min(0.1, dt)); t += dt;
      const wt = f.ticks ?? dt, dx = f.x - hx, dy = f.y - hy; hx = f.x; hy = f.y;
      // (his speed on screen, smoothed: the draw runs in 20 Hz ticks; a jump, a door or a scene, is no speed)
      if (!seen || Math.hypot(dx, dy) > 60) { seen = true; } else if (wt > 0.0005) { const e = 1 - Math.exp(-wt * 9); sx += (dx / wt - sx) * e; sy += (dy / wt - sy) * e; }
      if (f.foes && f.foes.length) { if (pickAt < 0 || t - pickAt >= PICK) { pickAt = t; let x0 = 0, x1 = 0, y0 = 0, y1 = 0; for (const q of f.foes) { x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); } fx = clamp(((x0 + x1) / 2) * FIGHT_K, FIGHT_X); fy = clamp(((y0 + y1) / 2) * FIGHT_K, FIGHT_Y); } }
      else { fx = fy = 0; pickAt = -1; }
      const lk = f.fight ? FIGHT_LEAD : 1;                      // (in a fight the hero steps about by himself: the frame doesn't chase each step)
      const wx = clamp(clamp(sx * LEAD_S, LEAD_X) * lk + fx, SUM_X) * f.free, wy = clamp(clamp(sy * LEAD_S, LEAD_Y) * lk + fy, SUM_Y) * f.free;
      const w = Math.hypot(wx, wy) >= Math.hypot(lx, ly) ? OUT_W : BACK_W;
      settle(lx, vx, wx, w, dt, sv); lx = sv[0]; vx = sv[1]; settle(ly, vy, wy, w, dt, sv); ly = sv[0]; vy = sv[1];
      // the shake and the shove
      trauma = Math.max(0, trauma - DECAY * dt * (0.35 + 0.65 * trauma));
      const a = Math.pow(trauma, POW) * AMP * still;
      for (let left = dt; left > 1e-6;) { const h = Math.min(1 / 120, left); left -= h; kvx += (-KICK_W * KICK_W * kx - 2 * KICK_Z * KICK_W * kvx) * h; kvy += (-KICK_W * KICK_W * ky - 2 * KICK_Z * KICK_W * kvy) * h; kx += kvx * h; ky += kvy * h; }
      let ox = lx + a * (Math.sin(t * 43) * 0.65 + Math.sin(t * 71 + 1.7) * 0.35) + kx, oy = ly + a * 0.75 * (Math.sin(t * 51 + 2.1) * 0.65 + Math.sin(t * 83 + 0.4) * 0.35) + ky, z = 0;
      if (beat) {
        beat.t += dt; const B = beat.B, q = beat.t, e = q < B.in ? ease(q / B.in) : q < B.in + B.hold ? 1 : 1 - ease((q - B.in - B.hold) / B.out);
        if (q >= B.in + B.hold + B.out) beat = null;
        else { z = B.z * e; const l = Math.hypot(beat.dx, beat.dy) || 1, d = Math.min(l * B.k, B.cap); ox = ox + ((beat.dx / l) * d - lx) * e; oy = oy + ((beat.dy / l) * d - ly) * e; }   // (the beat in the lead's place, never on top of it)
      }
      out.ox = ox; out.oy = oy; out.z = z;
      return out;
    },
    /** (for checks) how much it shakes */
    get trauma() { return trauma; },
    get beating() { return !!beat; },
  };
}
