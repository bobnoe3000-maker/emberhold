// @ts-check
// motion.js — the ARPG motion prototype (?motion=arpg; docs/arpg-motion-proposal.md; the owner, 2026-12-19: "more like an
// AAA action rpg"). Presentation only: it reads the sim's state and events and decides how each model is POSED, never
// where it is or what happened. Off (the default), nothing here runs and the figures are drawn exactly as before.
//
// The animator (anim.js) stays the authority on what a unit is doing; this re-decides how it looks, per model:
//   · facing: continuous (not the atlases' eight octants), turned at up to TURN_RATE (720°/s) and eased in the last part,
//     the body leaning into its acceleration and banking into a turn;
//   · clips: sampled at the display rate (not stepped baked frames); every change of pose crossfades from the pose it
//     left (world.js holds the last pose and blends out of it: a cut, `mo.cut`, and its length, `mo.fade`);
//   · a swing: time-warped so it winds up, strikes fast and holds, its contact pose landing on the sim's blow (WINDUP's
//     ticks), then recovers; light swings cycled (the actor's two and a third: chop, slice, stab); over running legs
//     (upper body only) when it swings on the move, and broken off once landed when the stick moves the hero on;
//   · a blow taken: a flinch (Hit_A / Hit_B in turn) over whatever else, a lean away from the one who struck, a shove
//     that eases out and back to the sim's spot (never a desync: it ends at zero), a stagger on a heavy blow or a crit;
//   · a death: Death_A / Death_B, thrown along the killing blow, further for a heavy or a crit or a big overkill;
//   · in a fight, a combat stance between blows, an aim before a shot, a channel before a spell, a small shuffle; a
//     skeleton's taunt as it first comes on.
// Per-unit state is in a WeakMap; the pose handed on (`a.mo`) is one object a unit, reused frame to frame (no allocation in
// the loop). The pure pieces (turnToward, swingU, knockAt, flingAt, fadeW) are exported for test/motion.test.mjs.

const TAU = Math.PI * 2;
/** octant units (eight a turn) wrapped to (−4, 4] @param {number} d */
export const wrap8 = (d) => d - 8 * Math.round(d / 8);
/** 0..1 smoothstep @param {number} x */
export const smooth = (x) => { const t = x < 0 ? 0 : x > 1 ? 1 : x; return t * t * (3 - 2 * t); };
const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);

// ── facing ────────────────────────────────────────────────────────────────────────────────────────────────────────────
/** the facing's turn: TURN_RATE octants a second at most (16 = 720°/s), and an exponential ease (EASE /s) toward the end */
export const TURN_RATE = 16, TURN_EASE = 30;
/**
 * a facing turned toward `want` over dt s: limited to `rate` octants/s, eased into the end; the result in [0, 8)
 * @param {number} cur @param {number} want @param {number} dt @param {number} [rate] @param {number} [ease]
 */
export function turnToward(cur, want, dt, rate = TURN_RATE, ease = TURN_EASE) {
  const diff = wrap8(want - cur);
  let step = diff * (1 - Math.exp(-ease * dt));
  const cap = rate * dt; if (step > cap) step = cap; else if (step < -cap) step = -cap;
  const r = cur + step; return ((r % 8) + 8) % 8;
}
/** a heading (sim tiles) as a continuous octant, the animator's screen dir8 space (anim.js) @param {number} hx @param {number} hy */
export const octOf = (hx, hy) => { const a = Math.atan2(hx + hy, hx - hy) / (Math.PI / 4); return ((a % 8) + 8) % 8; };

// ── a swing, time-warped onto the sim's blow ──────────────────────────────────────────────────────────────────────────
// The sim's blow comes WINDUP (0.18 s) after the swing starts, a heavy one WINDUP_HEAVY (0.38), counted down on its 20 Hz
// ticks: battle.js pending, the swing's own tick counting the first. So it lands 3 ticks (0.15 s) or 7 (0.35 s) after the
// swing, and the animator sees both on the same frame after their ticks. The clip's contact (`hit`, motion.json: its hand
// fastest) is put exactly there; its top (`up`) is reached in the first ANTIC of that time, then the strike accelerates
// into contact; held HOLD s; then the rest of the clip over REC s.
export const TICK = 0.05;
/** when a wind-up's blow lands after its swing, on the sim's ticks @param {number} w */
export const hitAfter = (w) => (Math.ceil(w / TICK - 1e-9) - 1) * TICK;
export const SWING = { light: { T: hitAfter(0.18), hold: 0.05, rec: 0.3 }, heavy: { T: hitAfter(0.38), hold: 0.08, rec: 0.45 } };
// (ANTIC 0.6 with a square strike measured as a snap of 50°+ a frame in a bone as the strike met its hold: the strike
// accelerates as t^1.6, its last frame 1.6× the strike's mean speed, not 2×. And the clip's whole raise squeezed into the
// first part of 0.35 s moved the hand faster than the strike, 340 against 200 (fight capture, the knight's heavy chop): the
// swing starts at START of the way up, the crossfade out of the stance carrying it there, and the top is reached at ANTIC)
const ANTIC = 0.6, STRIKE = 1.6, START = 0.5;
/**
 * the clip's moment (a fraction of the whole clip) t s into a swing whose blow lands T s in
 * @param {number} t @param {number} T @param {{ hit: number, up: number, end?: number, hold?: number, rec?: number }} c
 */
export function swingU(t, T, c) {
  const end = c.end ?? 1, hold = c.hold ?? 0.05, rec = c.rec ?? 0.3, up = Math.min(c.up, c.hit);
  const u0 = up * START;
  if (t <= 0) return u0;
  if (t < T) {
    const x = t / T;
    if (x < ANTIC) return u0 + (up - u0) * smooth(x / ANTIC);
    const y = (x - ANTIC) / (1 - ANTIC); return up + (c.hit - up) * Math.pow(y, STRIKE);   // (accelerating: fastest at contact)
  }
  const creep = Math.min(0.02, (end - c.hit) * 0.25);
  if (t < T + hold) return c.hit + creep * ((t - T) / hold);
  const r = clamp01((t - T - hold) / rec), e = 1 - (1 - r) * (1 - r);
  return c.hit + creep + (end - c.hit - creep) * e;
}
/** a swing's whole length, s @param {number} T @param {{ hold?: number, rec?: number }} c */
export const swingLen = (T, c) => T + (c.hold ?? 0.05) + (c.rec ?? 0.3);

// ── a blow taken, a death ─────────────────────────────────────────────────────────────────────────────────────────────
/**
 * the shove of a blow, `dist` at its most: out in OUT s (eased), back to nothing over BACK s; exactly 0 outside
 * @param {number} t @param {number} dist @param {number} [out] @param {number} [back]
 */
export function knockAt(t, dist, out = 0.07, back = 0.36) {
  if (t <= 0 || t >= out + back) return 0;
  if (t < out) { const x = 1 - t / out; return dist * (1 - x * x); }
  return dist * (1 - smooth((t - out) / back));
}
/** a body thrown by its killing blow: how far along it (tiles, eased out over SLIDE s) and how high (a hop for a heavy one) */
export const SLIDE = 0.42;
/** @param {number} t @param {number} dist @param {number} lift */
export function flingAt(t, dist, lift) {
  const x = clamp01(t / SLIDE), g = 1 - (1 - x) * (1 - x) * (1 - x), hx = clamp01(t / (SLIDE * 0.8));
  return { g: dist * g, y: lift * 4 * hx * (1 - hx) };
}
/** a crossfade's weight s into it @param {number} t @param {number} dur */
export const fadeW = (t, dur) => (dur <= 0 ? 1 : smooth(t / dur));

// the crossfades' lengths (s): into a swing over half its wind-up (swingIn × the time to the blow: at 0.06 s, then 0.12, the
// hand whipped out of the stance faster than the strike itself, 272 and 280 against 200 and 246; the swing begins half way
// up its raise, START), out of it slower
export const FADE = { start: 0.1, stop: 0.14, swingIn: 0.55, swingOut: 0.16, idle: 0.2, death: 0.08, own: 0.12 };
const LEAN_MAX = 0.16, LEAN_K = 0.0026, HIT_LEAN = 0.22, STAGGER_LEAN = 0.34;   // radians; LEAN_K a tile/s² of acceleration
// (phase 2) the company's dodge out of a tell: DODGE_S long (KayKit's rolls are 0.4 s, played a little quick: the AI's step
// out is two to five ticks), once in DODGE_GAP s at most, when the unit is in a tell and its step carries it out of it within
// DODGE_LOOK s (a unit merely running when a tell is laid under it doesn't roll)
const DODGE_S = 0.36, DODGE_GAP = 1.0, DODGE_LOOK = 0.4;
// (phase 2) a townsperson's look at the hero passing within LOOK_R tiles: the head first (world.js lookFigure), the body
// after it at NPC_TURN octants a second (180°/s, eased: the head leads)
const LOOK_R = 4.5, NPC_TURN = 4, NPC_EASE = 5;
const GLANCE_S = 1.8, GLANCE_EVERY = 7, GLANCE_A = 1.1, GLANCE_W = 0.8;   // (idle, nobody near: a glance aside)
// (the Action-RPG rules, sim/arpg.js: a pack woken turns its heads to the company together, ALERT_S long; a cut swing
// blends out over CUT_FADE s)
const ALERT_S = 1.1, CUT_FADE = 0.1;
// (phase 2) a shooter's aim and a caster's channel from READY_FAR s before its next shot (a melee stance's ready from 0.45)
const READY_NEAR = 0.45, READY_FAR = 0.9;
const NO_TUNE = Object.freeze({});
// (life: the AAA look's) a blow's hold on the two in it, s, and the most a figure's clock may fall behind; how fast it
// catches up; how fast a body turns to fall the way it was struck (octants a second)
export const HOLD = { crit: 0.05, heavy: 0.075, heavyCrit: 0.095, boss: 0.11, most: 0.13 };
const SHOUT_S = 1.35, CATCH_UP = 0.3, FALL_TURN = 24;
/** a facing (continuous octant, anim.js's screen dir8 space) as a unit vector in the sim's x, y @param {number} d */
export function fwdOf(d) { const a = (d * Math.PI) / 4, u = Math.cos(a), v = Math.sin(a), x = (u + v) / 2, y = (v - u) / 2, l = Math.hypot(x, y) || 1; return { x: x / l, y: y / l }; }
/** which of KayKit's four dodges for a step `moveOct` while facing `faceOct` (a quarter turn clockwise on screen is the
 *  unit's right) @param {number} moveOct @param {number} faceOct */
export function dodgeOf(moveOct, faceOct) {
  const r = wrap8(moveOct - faceOct);
  return Math.abs(r) <= 1 ? 'Dodge_Forward' : Math.abs(r) >= 3 ? 'Dodge_Backward' : r > 0 ? 'Dodge_Right' : 'Dodge_Left';
}
const KNOCK = 0.16, KNOCK_HEAVY = 0.42;   // tiles
const DEATH_B = 0.75;                     // s Death_B's last 70 % is played over
const CORPSE_SINK = 1.0;                  // s a body takes to sink into the floor at the end of its linger (renderer.js corpses)

/**
 * The prototype's motion, for one renderer.
 * @param {{ bus: { on: (ev: string, fn: (e: any) => void) => void }, state: any, world: any, battle?: any }} sim
 * @param {any} table assets/motion/motion.json
 * @param {any} [inTell] sim/hazards.js's: whether a point is in a tell @param {{ life?: boolean, feel?: () => number }} [o] feel: the menu's Hit feel (0..1); life: the AAA look's
 *   (docs/aaa-look-proposal.md, ?look=life): a blow holds the two in it instead of the world, a body falls the way it was
 *   struck, a skeleton comes apart under a heavy one, and the pose says who is standing still for life.js to breathe
 */
export function createMotion(sim, table, inTell = null, { life = false, feel = () => 1 } = {}) {
  const st = new WeakMap();
  const hits = [];                       // the last blows (the sim's 'hit' events): where, from where, how hard
  let lastNow = 0;
  // (the Action-RPG rules' events, sim/arpg.js, with them on: a swing the stick cut, a foe staggered, a pack woken; each
  // kept by the unit's id until its next pose reads it)
  const cuts = new Map(), stags = new Map(), alerts = new Map();
  sim.bus.on('combat', (e) => {
    if (e.t === 'cut') { cuts.set(e.id, lastNow); return; }
    if (e.t === 'stagger') { stags.set(e.id, e.secs || 0); return; }
    if (e.t === 'alert') { if (alerts.size > 64) alerts.clear(); if (e.pack) for (const id of e.pack) alerts.set(id, lastNow); return; }
    if (e.t !== 'hit') return;
    if (life && e.ax !== undefined) holdStriker(e);
    hits.push({ x: e.x, y: e.y, ax: e.ax, ay: e.ay, crit: !!e.crit, heavy: !!e.heavy, boss: !!e.boss, amount: e.amount || 0, at: lastNow });
    if (hits.length > 48) hits.splice(0, hits.length - 48);
  });
  // (life) how long a blow holds the one who struck it and the one struck, s; the struck shivers in it
  const holdOf = (h) => feel() * (h.boss ? HOLD.boss : h.heavy ? (h.crit ? HOLD.heavyCrit : HOLD.heavy) : h.crit ? HOLD.crit : 0);
  function holdStriker(e) {
    const w = holdOf(e); if (!w) return;
    const at = (u) => { const s = st.get(u); if (s && s.atk && Math.hypot(u.x - e.ax, u.y - e.ay) < 0.6 && Math.abs((lastNow - s.lag * 1000 - s.atk.t0) / 1000 - s.atk.T) < 0.13) { s.hold = Math.max(s.hold, w); return true; } return false; };
    for (const u of sim.state.party) if (at(u)) return;
    for (const u of sim.world.enemies || []) if (at(u)) return;
  }
  /** the blow that just landed on u (at its spot, the last half second) */
  const blowOn = (u) => {
    let best = null, bd = 1.2;
    for (let i = hits.length - 1; i >= 0; i--) { const h = hits[i]; if (lastNow - h.at > 500) break; const d = Math.hypot(h.x - u.x, h.y - u.y); if (d < bd) { bd = d; best = h; } }
    return best;
  };
  /** the company's nearest standing member to u */
  const nearestOf = (u) => { let best = null, bd = 1e9; for (const m of sim.state.party) { if (m.dead || m.down) continue; const d = Math.hypot(m.x - u.x, m.y - u.y); if (d < bd) { bd = d; best = m; } } return best; };
  const partyHas = (u) => { for (const m of sim.state.party) if (m === u) return true; for (const m of sim.world.allies || []) if (m === u) return true; return false; };

  /** a unit's state, made once */
  function stOf(u, o) {
    let s = st.get(u);
    if (!s) {
      const L = []; for (let i = 0; i < 5; i++) L.push({ c: '', u: 0, w: 0, m: 0 });
      s = { now: o.now, x: o.x, y: o.y, vx: 0, vy: 0, ax: 0, ay: 0, dir: null, ph: 0, atkN: u.atkN || 0, atk: null, swingN: 0, hitN: u.hitN || 0, hit: null, hitV: 0, kn: null,
        shout: 0, death: null, lastBlow: null, cutKey: '', cut: 0, cutT: 0, fade: 0, roared: false, roar: null, dodge: null, dodgeAt: -1e9, look: 0, hold: 0, wait: 0, lag: 0, fall: null,
        // (sk, st, sT, sc: the swing in hand, for the weapon's trail drawn from the model's hand, fx.js; hk, hx, hz: where a
        // townsperson looks and how much, for world.js lookFigure)
        mo: { d: 0, lx: 0, lz: 0, ox: 0, oz: 0, oy: 0, n: 0, L, cut: 0, ft: 0, fade: 0, sk: '', st: -1, sT: 0, sc: '', hk: 0, hx: 0, hz: 0, still: 0, fight: false, hurt: 0, bt: -1, bx: 0, by: 0, bk: 1, bid: 0, sink: 0, fell: -1, roar: 0 } };   // (still, fight, hurt; bt …: a skeleton in pieces, s since, the blow: life)
      st.set(u, s);
    }
    return s;
  }
  /** a clip's timing (motion.json clips), or the bake's impact for one built in code */
  const timingOf = (A, k) => {
    const T = A.m && table.clips[A.m] && table.clips[A.m][k[0]];
    if (T && T.hit != null) return { hit: Math.max(k[1], Math.min(T.hit, k[2])), up: Math.max(k[1], Math.min(T.up, T.hit)), end: k[2] };
    const h = k[3] != null ? k[3] : k[1] + (k[2] - k[1]) * 0.45;
    return { hit: h, up: k[1] + (h - k[1]) * 0.6, end: k[2] };
  };
  /** a whole clip by name, as a key's entry [clip, from, to, impact] */
  const whole = (c) => [c, 0, 1, null];

  /**
   * a unit's pose this frame: `a` is the animator's pick (anim.js, with ck/cu), `o` what it was given
   * @param {any} u @param {{ name: string, meta: any }} atlas @param {any} o @param {any} a
   * @returns {any} the pose for world.js (a.mo), or null: drawn as before
   */
  function step(u, atlas, o, a) {
    const A = table.actors[atlas.name]; if (!A || !a.ck || !A.k[a.ck]) return null;
    const C = atlas.meta.clips[a.ck]; if (!C || a.frame < C.start || a.frame >= C.start + C.len) return null;   // (a frame the renderer chose itself: as before)
    const now = o.now; lastNow = now;
    const s = stOf(u, o), mo = s.mo;
    const dt = Math.max(0, Math.min(0.1, (now - s.now) / 1000)); s.now = now;
    // (life) the figure's own clock: held by a blow, then a quarter quicker till it has caught the world's up. Everything
    // timed on its pose reads `loc`; where it stands is the sim's
    if (s.wait > 0) s.wait -= dt; else if (s.hold > 0) { const h = Math.min(dt, s.hold); s.hold -= h; s.lag += h; } else if (s.lag > 0) s.lag = Math.max(0, s.lag - dt * CATCH_UP);
    const loc = now - s.lag * 1000;
    const party = partyHas(u), foe = !party && u.hp !== undefined && (u.kind !== undefined || u.rival), fight = !!sim.battle && (party || foe), civil = !party && !foe;
    const T = A.t || NO_TUNE, tk = (k) => T[k] ?? 1;                // (its own tuning: motion.json, tools/actor-lab/motion.mjs TUNE_*)
    // velocity (tiles/s, smoothed: the draw is interpolated between 20 Hz ticks) and its change, for the lean
    let hx = 0, hy = 0;
    if (dt > 0) {
      const dx = o.x - s.x, dy = o.y - s.y, jump = Math.hypot(dx, dy) > 3;
      if (!jump) { hx = dx; hy = dy; }
      const vx = jump ? 0 : dx / dt, vy = jump ? 0 : dy / dt, k = 1 - Math.exp(-dt * 14), px = s.vx, py = s.vy;
      s.vx += (vx - s.vx) * k; s.vy += (vy - s.vy) * k;
      const ka = 1 - Math.exp(-dt * 10); s.ax += ((s.vx - px) / dt - s.ax) * ka; s.ay += ((s.vy - py) / dt - s.ay) * ka;
      if (o.moving && !jump) s.ph += Math.hypot(dx, dy) / (o.stride || 4.5);
    }
    s.x = o.x; s.y = o.y;
    const sp = Math.hypot(s.vx, s.vy);
    // facing: the way it runs, else whom it faces; continuous, turned at TURN_RATE
    let want = null;
    // (the heading from this frame's own step, as the animator takes it: the draw runs straight between ticks, so it holds
    // steady a tick at a time, and a smoothed velocity's lag, 70 ms, read as the body turning late)
    if (o.moving && sp > 0.6 && hx * hx + hy * hy > 1e-8) want = octOf(hx, hy);
    else if (o.moving && sp > 0.6) want = octOf(s.vx, s.vy);
    else if (o.faceX !== undefined && o.facing && (o.faceX || o.faceY)) want = octOf(o.faceX, o.faceY);
    // (the company stepping out of a tell, phase 2: it faces the tell as it goes, and rolls the way it steps: a dodge)
    // (a swing whose blow is in gives way to the roll: the AI steps out mid-recovery as often as not)
    const landed = !s.atk || (loc - s.atk.t0) / 1000 > s.atk.T;
    if (party && A.x && A.x.dodge && inTell && !o.dead && landed && sim.battle && sim.battle.tells && sim.battle.tells.length && o.moving && sp > 1 && now - s.dodgeAt > DODGE_GAP * 1000) {
      const ex = u.x + s.vx * DODGE_LOOK, ey = u.y + s.vy * DODGE_LOOK;
      for (const t of sim.battle.tells) if (!t.done && inTell(t, u.x, u.y) && !inTell(t, ex, ey)) { s.dodge = { t0: now, tx: t.x, ty: t.y, clip: '' }; s.dodgeAt = now; s.atk = null; break; }
    }
    if (s.dodge && (now - s.dodge.t0) / 1000 > DODGE_S) s.dodge = null;
    if (s.dodge && (s.dodge.tx !== u.x || s.dodge.ty !== u.y)) want = octOf(s.dodge.tx - u.x, s.dodge.ty - u.y);
    if (s.dir === null) s.dir = want ?? a.dir;
    else if (want !== null && !o.dead) s.dir = civil ? turnToward(s.dir, want, dt, NPC_TURN, NPC_EASE) : turnToward(s.dir, want, dt);
    // (the roll by the step against the way it's turning to face, the tell: not its facing this frame, still mid-turn)
    if (s.dodge && !s.dodge.clip) s.dodge.clip = dodgeOf(hx * hx + hy * hy > 1e-8 ? octOf(hx, hy) : octOf(s.vx, s.vy), want ?? s.dir);
    // events: a swing begun, a blow taken, a death
    if ((u.atkN || 0) !== s.atkN) {
      s.atkN = u.atkN || 0;
      const heavy = u.atkKind === 'heavy', cast = u.atkKind === 'cast';
      let k = heavy ? A.k.heavy : cast ? A.k.cast || A.k.heavy : null;
      if (!k) { const opts = [A.k.attack, A.k.attack2, A.x && A.x.third ? whole(A.x.third) : null].filter(Boolean); k = opts[s.swingN++ % opts.length]; }
      if (k) { const sw = heavy || cast ? SWING.heavy : SWING.light; s.hold = s.lag = s.wait = 0; s.atk = { t0: now, k, T: sw.T, tm: { ...timingOf(A, k), hold: sw.hold, rec: sw.rec } }; }
    }
    if (cuts.size && cuts.has(u.id)) { cuts.delete(u.id); if (s.atk) { s.atk = null; s.cutFade = true; } }
    if ((u.hitN || 0) !== s.hitN) {
      s.hitN = u.hitN || 0;
      const h = blowOn(u); let dx = 0, dy = 0;
      if (h) { dx = u.x - h.ax; dy = u.y - h.ay; }
      const F = fwdOf(s.dir), l = Math.hypot(dx, dy); if (l > 1e-3) { dx /= l; dy /= l; } else { dx = -F.x; dy = -F.y; }   // (no striker found: from in front)
      const big = !!(h && (h.heavy || h.crit || h.boss)), size = u.boss ? 0.25 : u.elite ? 0.6 : 1;
      // (a creature's second flinch is its first mirrored: chosen by the side the blow pushes it to, not by turns)
      const side = F.x * dy - F.y * dx > 0 ? 1 : 0;
      s.hit = { t0: now, dx, dy, big, v: A.x && A.x.mirror ? side : (s.hitV ^= 1) };
      s.kn = { t0: now, dx, dy, dist: (big ? KNOCK_HEAVY : KNOCK) * size * tk('knock') };
      s.lastBlow = { dx, dy, big, over: h && u.maxHp ? h.amount / u.maxHp : 0 };
      if (life && h) { const w = holdOf(h); if (w) { s.hold = Math.max(s.hold, Math.min(w, HOLD.most - s.lag)); s.wait = 0.045; } }   // (held a moment into the flinch, not before it)
    }
    if (stags.size && stags.has(u.id)) {
      const secs = stags.get(u.id); stags.delete(u.id);
      if (!o.dead && secs > 0) {
        if (!s.hit || now - s.hit.t0 > 200) { const F = fwdOf(s.dir); s.hit = { t0: now, dx: -F.x, dy: -F.y, big: true, v: s.hitV ^= 1 }; }
        s.hit.big = true; s.hit.hold = Math.max(0.55, secs);
      }
    }
    if (o.dead && !s.death) {
      const b = s.lastBlow, size = (u.boss ? 0.15 : u.elite ? 0.6 : 1) * tk('fling'), F = fwdOf(s.dir);
      const dx = b ? b.dx : -F.x, dy = b ? b.dy : -F.y;
      const k = b ? (b.big ? 1 : 0.45) + Math.min(0.8, b.over || 0) : 0.3;
      // (Death_B by turns; a creature's mirrored fall by the side the killing blow throws it to)
      const B = !!(A.x && A.x.deathB) && (A.x.mirror ? F.x * dy - F.y * dx > 0 : ((u.id ?? 0) + (s.hitV || 0)) % 2 === 1);
      s.death = { t0: loc, dx, dy, dist: foe ? 0.55 * k * size : 0, lift: foe && b && b.big ? 0.35 * size : 0, B, spin: (((u.id ?? 3) * 7) % 5 - 2) * 0.12 };
      s.atk = null; s.hit = null; s.fall = null;
      if (life && !(A.x && A.x.mirror)) {
        // the way it was struck: KayKit's Death_A goes over on its back, Death_B on its face (measured: head less feet at the
        // clip's end, −z and +z), so the one that goes the blow's way, and the body turned the rest of it (never over a quarter)
        const on = F.x * dx + F.y * dy;
        s.death.B = !!(A.x && A.x.deathB) && on > 0; s.death.spin = 0;
        if (b) s.fall = octOf(s.death.B ? dx : -dx, s.death.B ? dy : -dy);
        s.death.bones = /^Skeleton_/.test(A.m || '') && foe && !u.boss && !u.lying && !!b && (b.big || b.over > 0.6);
      }
    }
    if (!o.dead && s.death) s.death = null;                       // (got up: a member revived)
    if (life && fight && foe && u.boss && !s.roared && !o.dead && !(u.spawn > 0)) { s.roared = true; s.shout = now; }   // (a boss come on: he shouts, life.js roar, as the frame pushes in on him)
    if (fight && foe && !s.roared && !o.dead && (o.moving || s.atk)) { s.roared = true; if (A.x && A.x.taunt && !s.atk) s.roar = { t0: now }; }

    // ── the pose: a base, then what's laid over it ──
    let n = 0; const L = mo.L;
    const put = (k, uu, w, m) => { const l = L[n++]; l.c = k; l.u = uu; l.w = w; l.m = m; };
    const span = (k, x) => k[1] + (k[2] - k[1]) * clamp01(x);
    let key, fade, ox = 0, oz = 0, oy = 0, lx = 0, lz = 0;
    if (o.dead) {
      const D = s.death, t = Math.max(0, (loc - D.t0) / 1000), deadT = Math.max(0, (o.deadT ?? t) - s.lag), cu = a.ck === 'death' ? (s.lag > 0 ? Math.max(0, a.cu - s.lag * C.fps / C.len) : a.cu) : 1;
      if (s.fall !== null) s.dir = turnToward(s.dir, s.fall, dt, FALL_TURN, 18);
      // (Death_B: a stagger, then the fall from 55 % to 65 % of its 2.63 s, then lying. Its first 30 % left out and the
      // rest played over DEATH_B s, so the body is down 0.25–0.35 s after the blow, as Death_A's is (0.28–0.52 s); at a
      // flat 1.7× it was still staggering, upright, half a second after it died. Death_A at the bake's own pace)
      if (D.B && A.x.mirror) put(A.x.deathB, A.k.death[1] + (A.k.death[2] - A.k.death[1]) * cu, 1, 0);   // (a creature's own fall, mirrored: at its own pace)
      else if (D.B) put(A.x.deathB, 0.3 + 0.7 * clamp01(deadT / DEATH_B), 1, 0);
      else put(A.k.death[0], span(A.k.death, cu), 1, 0);
      const F = flingAt(t, D.dist, D.lift); ox = D.dx * F.g; oz = D.dy * F.g; oy = F.y;
      if (o.sink > 0) oy -= o.sink;                                 // (a corpse at the end of its linger: renderer.js)
      key = 'death'; fade = FADE.death;
      s.dir += D.spin * dt * (t < SLIDE ? 1 : 0);
    } else if (a.ck === 'spawn' || a.ck === 'sit' || a.ck === 'sitdown' || a.ck === 'fidget' || a.ck === 'look') {
      put(A.k[a.ck][0], span(A.k[a.ck], a.cu), 1, 0); key = a.ck; fade = a.ck === 'spawn' ? 0 : FADE.own;
    } else {
      const moving = !!o.moving && sp > 0.3;
      const swing = s.atk, ts = swing ? (loc - swing.t0) / 1000 : 0, len = swing ? swingLen(swing.T, swing.tm) : 0;
      // (the hero breaking off a landed swing when the stick moves him on: steer-only, so the stick always wins once the blow is in)
      const broke = swing && moving && ts > swing.T + swing.tm.hold && u === sim.state.party[0];
      if (swing && (ts >= len || broke)) s.atk = null;
      const walkK = A.k.walk, idleK = A.k.idle;
      if (s.dodge && A.x.dodge) {                                   // (phase 2: out of a tell, rolling the way it steps)
        put(s.dodge.clip, clamp01((now - s.dodge.t0) / 1000 / DODGE_S), 1, 0); key = `dodge:${s.dodge.t0}`; fade = 0.06;
      } else if (s.atk) {
        const uu = swingU(ts, swing.T, swing.tm);
        if (moving && walkK) { put(walkK[0], span(walkK, ((s.ph % 1) + 1) % 1), 1, 0); put(swing.k[0], uu, 1, 1); key = `swing+walk:${s.atkN}`; }
        else { put(swing.k[0], uu, 1, 0); key = `swing:${s.atkN}`; }
        fade = swing.T * FADE.swingIn;                              // (the crossfade out of the stance is the wind-up's first half)
      } else if (moving && walkK) {
        put(walkK[0], span(walkK, ((s.ph % 1) + 1) % 1), 1, 0); key = 'walk'; fade = s.lastKey && s.lastKey.startsWith('swing') ? FADE.swingOut : FADE.start;
      } else {
        // between blows: a combat stance; ready (an aim, a channel) as its next blow comes due
        const ready = fight && A.x && A.x.ready && u.cd !== undefined && u.cd < (A.s === 'ranged1h' || A.s === 'ranged2h' || A.s === 'caster' ? READY_FAR : READY_NEAR) && !u.down;
        const c = ready ? A.x.ready : fight && A.x && A.x.stance ? A.x.stance : null;
        const t = loc / 1000 + (o.seed || 0) * 3;
        if (c) { const d = (table.clips[A.m] && table.clips[A.m][c]?.d) || 1; put(c, (t / d) % 1, 1, 0); key = `idle:${c}`;
          // (one hand's weapon, a pair of blades: the stance's legs under the Idle's own arms, and a guard laid over them; KayKit's
          // stance is a two-hander's and brought the sword and the shield together into one grey wedge, 2026-12-24)
          if (A.x.arms) { const q = (table.clips[A.m] && table.clips[A.m][idleK[0]]?.d) || 1; put(idleK[0], span(idleK, (t * 1.25 / q) % 1), 1, 1); if (A.x.guard) { const g = (table.clips[A.m] && table.clips[A.m][A.x.guard]?.d) || 1; put(A.x.guard, (t / g) % 1, A.x.gw || 0.4, 1); } } }
        else { const d = (table.clips[A.m] && table.clips[A.m][idleK[0]]?.d) || 1; put(idleK[0], span(idleK, (t * (fight ? 1.25 : 1) / d) % 1), 1, 0); key = 'idle'; }
        fade = s.lastKey && s.lastKey.startsWith('swing') ? FADE.swingOut : s.lastKey === 'walk' ? FADE.stop : FADE.idle;
        if (fight) { const sh = Math.sin(t * 1.3 + (o.seed || 0) * 9); s.dir += sh * 0.05 * dt * 4; ox += 0.025 * sh * Math.cos(t * 0.7); oz += 0.025 * sh * Math.sin(t * 0.7); }   // (the shuffle)
      }
      // a skeleton's taunt as it first comes on: over the legs, the first 0.8 s
      if (s.roar) { const t = (now - s.roar.t0) / 1000; if (t > 0.8 || s.atk) s.roar = null; else put(A.x.taunt, clamp01(t / 0.9), Math.min(1, t / 0.1, (0.8 - t) / 0.15), moving ? 1 : 0); }
      // a blow taken: the flinch over everything (the upper body while it runs or swings), a stagger for a heavy one
      if (s.hit) {
        const H = s.hit, t = (loc - H.t0) / 1000, dur = H.hold || (H.big ? 0.55 : 0.34);
        if (t > dur) s.hit = null;
        else {
          const hk = H.v && A.x && A.x.hitB ? whole(A.x.hitB) : A.k.hit;
          // (a stagger, the rules': the flinch up to its peak, held there, then out over its last quarter second)
          const hu = H.hold ? (t < dur - 0.25 ? 0.45 * Math.min(1, t / 0.15) : 0.45 + 0.55 * clamp01((t - dur + 0.25) / 0.25)) : t / dur;
          if (hk) put(hk[0], span(hk, hu), Math.min(1, t / 0.06, (dur - t) / 0.14) * (s.atk ? 0.45 : 1) * Math.min(1, tk('flinch')), moving || s.atk ? 1 : 0);   // (in over 60 ms: at 40, a bone jumped 87° in a frame)
          const lean = (H.big ? STAGGER_LEAN : HIT_LEAN) * tk('lean') * Math.min(1, t / 0.05) * (1 - smooth((t - 0.05) / (dur - 0.05)));
          lx += H.dx * lean; lz += H.dy * lean;
        }
      }
      if (s.kn) { const K = s.kn, t = (loc - K.t0) / 1000, d = knockAt(t, K.dist); if (t > 0.5) s.kn = null; ox += K.dx * d; oz += K.dy * d; }
      // leaning into the acceleration (forward as it sets off, back as it stops, in toward a turn)
      const ax = s.ax * LEAN_K, ay = s.ay * LEAN_K, al = Math.hypot(ax, ay), cap = al > LEAN_MAX ? LEAN_MAX / al : 1;
      lx += ax * cap; lz += ay * cap;
    }
    if (n === 0) return null;
    if (life) {
      if (s.hold > 0 && s.wait <= 0 && s.hit && !o.dead) { const q = Math.sin(now * 0.19) * 0.045 * Math.min(1, s.hold / 0.05); ox -= s.hit.dy * q; oz += s.hit.dx * q; }   // (the struck shivers in its hold, across the blow)
      if (s.shout) { const x = (now - s.shout) / 1000 / SHOUT_S; if (x >= 1 || o.dead || s.atk) s.shout = 0; mo.roar = s.shout ? x : 0; } else mo.roar = 0;
      const D = s.death, up = !o.dead && !s.atk && !o.moving && !s.dodge && !s.hit;
      mo.still = up && key.startsWith('idle') ? 1 : 0; mo.fight = fight; mo.hurt = !o.dead && u.maxHp > 0 && u.hp > 0 ? clamp01((0.4 - u.hp / u.maxHp) / 0.15) : 0;
      mo.bt = o.dead && D && D.bones ? Math.max(0, (loc - D.t0) / 1000) : -1; mo.sink = (o.sink || 0) / 2; mo.fell = o.dead && D ? Math.max(0, (loc - D.t0) / 1000) : -1;
      if (mo.bt >= 0) { mo.bx = D.dx; mo.by = D.dy; mo.bk = Math.min(1.5, 0.8 + 0.5 * (s.lastBlow ? s.lastBlow.over : 0)); mo.bid = u.id ?? 1; }
    }
    if (s.cutFade) { s.cutFade = false; fade = Math.min(fade, CUT_FADE); }
    if (key !== s.cutKey) { s.cutKey = key; s.cut++; s.cutT = now; s.fade = s.cut === 1 ? 0 : fade; }
    s.lastKey = key;
    mo.d = ((s.dir % 8) + 8) % 8; mo.n = n; mo.lx = lx; mo.lz = lz; mo.ox = ox / 2; mo.oz = oz / 2; mo.oy = oy / 2;   // (Luminati's units: half a tile)
    mo.cut = s.cut; mo.ft = (now - s.cutT) / 1000; mo.fade = s.fade;
    // the swing in hand, for its trail and glint drawn from the model's own hand (fx.js weaponHand)
    const sw = !o.dead && s.atk;
    if (sw) { mo.sk = sw.k === A.k.heavy ? 'heavy' : A.k.cast && sw.k === A.k.cast ? 'cast' : sw.k === A.k.attack2 ? 'attack2' : sw.k === A.k.attack ? 'attack' : 'third';
      mo.st = (loc - sw.t0) / 1000; mo.sT = sw.T; mo.sc = sw.k[0]; } else { mo.sk = ''; mo.st = -1; }
    // a townsperson's look at the hero going by (the head turned by world.js, the body after it, slower)
    const P = sim.state.player, near = civil && !o.moving && !o.dead && P && Math.hypot(P.x - o.x, P.y - o.y) < LOOK_R;
    s.look += ((near ? 1 : 0) - s.look) * (1 - Math.exp(-dt * 6));
    mo.hk = s.look > 0.01 ? s.look : 0; if (mo.hk) { mo.hx = (P.x - o.x) / 2; mo.hz = (P.y - o.y) / 2; }
    // (a pack woken, the rules': every one of it turns its head to the nearest of the company, together)
    else if (alerts.size && alerts.has(u.id) && !o.dead) {
      const t = (now - alerts.get(u.id)) / 1000, M = nearestOf(u);
      if (t > ALERT_S || !M) alerts.delete(u.id);
      else { mo.hk = Math.sin(Math.PI * clamp01(t / ALERT_S) ** 0.7); mo.hx = (M.x - o.x) / 2; mo.hz = (M.y - o.y) / 2; }
    }
    // (nobody near: a glance aside now and then, GLANCE_S long every GLANCE_EVERY s, each on its own beat by its seed, to
    // either side by turns: the head alone, the body staying put)
    else if (civil && !o.moving && !o.dead) {
      const q = now / 1000 + ((o.seed || 0) % 1) * GLANCE_EVERY, n = Math.floor(q / GLANCE_EVERY), ph = q - n * GLANCE_EVERY;
      if (ph < GLANCE_S) {
        const F = fwdOf(s.dir), r = n & 1 ? GLANCE_A : -GLANCE_A, c = Math.cos(r), sn = Math.sin(r);
        mo.hk = GLANCE_W * Math.sin((Math.PI * ph) / GLANCE_S); mo.hx = F.x * c - F.y * sn; mo.hz = F.x * sn + F.y * c;
      }
    }
    return mo;
  }
  return { step };
}
/** a corpse's sink (tiles under the floor), `t` s into its last CORPSE_SINK s @param {number} t */
export const sinkAt = (t) => 1.8 * smooth(t / CORPSE_SINK);
export { CORPSE_SINK, TAU };
