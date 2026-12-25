// fxmath.js — the sums behind the AAA look's effects (part `fx`, a PROTOTYPE: docs/aaa-look-proposal.md), kept apart from
// three.js so node can check them: what a foe is made of, how loud an effect may be, a blade's sweep between its samples.

/** what comes off a foe when it's struck, by its kind (battle.js ENEMIES, the bosses' ids): bone splinters, plate sparks,
 *  stone grit, glass, wood, a shell's flakes, nothing solid of a spirit; flesh and cloth give dust alone (no blood: the
 *  owner's to say) */
const MADE = [
  ['glass', /glass|prior|legate/], ['stone', /golem|kingstone|furnace|oruth|sheeted/], ['bone', /^(warrior|minion|rogue|mage)$|skeleton|risen|wight|standard|quartermaster|legionary|praetor|champion|unpaid|bone|ossu|revenant|tally/],
  ['spirit', /wraith|choir|abbess|cantor|drowned|hush|lantern|lamp|vessel|word|grace/], ['shell', /beetle|spider|spinner/], ['wood', /door|thorn|warden|barn/],
  ['plate', /guard|knight|captain|harbour|mate|hesk|lucan|weigh|foreman|hauler/],
];
/** @param {string} [kind] @returns {string} */
export function madeOf(kind) { if (kind) for (const [m, re] of MADE) if (re.test(kind)) return /** @type {string} */ (m); return 'flesh'; }

/** the kinds that strike with teeth, claws and fangs: their blow lands as raked lines, not a blade's cut */
export const rakes = (/** @type {string} */ src) => /rat|spider|spinner|gutter|goblin|gob$|wraith|wolf|hound|toad|gulper|ghoul|beetle|queen|boar|cinder/.test(src || '');

/**
 * How loud an effect is, 0..1, on how many cards it throws (never its size: its reach stays what the sim says). A foe's
 * warning is never cut; the player's own next; the company's give way while a blow is on its way.
 * @param {'tell' | 'hero' | 'boss' | 'ally' | 'plain'} cls @param {boolean} warned a warning is up near by
 */
export function loudness(cls, warned) {
  if (cls === 'tell' || cls === 'boss') return 1;
  if (cls === 'hero') return warned ? 0.8 : 1;
  return (cls === 'ally' ? 0.75 : 0.6) * (warned ? 0.6 : 1);
}

/** the screen's share live cards may cover, by quality: over it new smoke and dust are left out, sparks last */
export const COVER = { high: 0.35, low: 0.2 };
/** a running tally of live cards' area. `room(T, a, cap)`: whether one of area `a` still fits under `cap` */
export function createCover(n = 288) {
  const end = new Float64Array(n), area = new Float32Array(n); let at = 0;
  const sum = (/** @type {number} */ T) => { let s = 0; for (let i = 0; i < n; i++) if (end[i] > T) s += area[i]; return s; };
  return {
    sum,
    /** @param {number} T @param {number} a @param {number} cap @param {number} life */
    room(T, a, cap, life) { if (sum(T) + a > cap) return false; end[at] = T + life; area[at] = a; at = (at + 1) % n; return true; },
    clear() { end.fill(0); },
  };
}

/**
 * a blade between two samples of it: its grip carried straight, the blade itself turned about it, so three samples of a
 * sweep on a slow phone still draw an arc and not a chord,
 * and, given the samples either side (h before i, n after j), both on the curve through all four, so the edge bends through
 * a sample and has no corner at it (a heavy swing turns 30° and more a frame: straight or evenly turned, it was a plank)
 * @param {ArrayLike<number>} P samples, 6 floats each: the grip's side x y z, the tip's x y z @param {number} i @param {number} j @param {number} u 0..1 @param {Float32Array | number[]} o
 * @param {number} [h] @param {number} [n]
 */
export function between(P, i, j, u, o, h = i, n = j) {
  const a = i * 6, b = j * 6; let ax = P[a + 3] - P[a], ay = P[a + 4] - P[a + 1], az = P[a + 5] - P[a + 2], bx = P[b + 3] - P[b], by = P[b + 4] - P[b + 1], bz = P[b + 5] - P[b + 2];
  const la = Math.hypot(ax, ay, az) || 1e-6, lb = Math.hypot(bx, by, bz) || 1e-6; ax /= la; ay /= la; az /= la; bx /= lb; by /= lb; bz /= lb;
  const c = Math.max(-1, Math.min(1, ax * bx + ay * by + az * bz)), th = Math.acos(c), s = Math.sin(th), p = s > 1e-3 ? Math.sin((1 - u) * th) / s : 1 - u, q = s > 1e-3 ? Math.sin(u * th) / s : u, l = la + (lb - la) * u;
  const e = h * 6, f = n * 6, u2 = u * u, u3 = u2 * u;
  // (an end's missing neighbour: the way on as it was going)
  const cr = (/** @type {number} */ p0, /** @type {number} */ p1, /** @type {number} */ p2, /** @type {number} */ p3) => 0.5 * (2 * p1 + (p2 - p0) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u2 + (3 * p1 - p0 - 3 * p2 + p3) * u3), curve = h !== i || n !== j;
  for (let k = 0; k < 3; k++) { const p1 = P[a + k], p2 = P[b + k]; o[k] = curve ? cr(h === i ? 2 * p1 - p2 : P[e + k], p1, p2, n === j ? 2 * p2 - p1 : P[f + k]) : p1 + (p2 - p1) * u; }
  if (curve && c > -0.4) {
    const dir = (/** @type {number} */ s, /** @type {number} */ k, /** @type {number} */ L) => (P[s + 3 + k] - P[s + k]) / L, L0 = Math.hypot(P[e + 3] - P[e], P[e + 4] - P[e + 1], P[e + 5] - P[e + 2]) || 1e-6, L3 = Math.hypot(P[f + 3] - P[f], P[f + 4] - P[f + 1], P[f + 5] - P[f + 2]) || 1e-6;
    const dx = cr(h === i ? 2 * ax - bx : dir(e, 0, L0), ax, bx, n === j ? 2 * bx - ax : dir(f, 0, L3)), dy = cr(h === i ? 2 * ay - by : dir(e, 1, L0), ay, by, n === j ? 2 * by - ay : dir(f, 1, L3)), dz = cr(h === i ? 2 * az - bz : dir(e, 2, L0), az, bz, n === j ? 2 * bz - az : dir(f, 2, L3)), m = l / (Math.hypot(dx, dy, dz) || 1e-6);
    o[3] = o[0] + dx * m; o[4] = o[1] + dy * m; o[5] = o[2] + dz * m; return;
  }
  o[3] = o[0] + (ax * p + bx * q) * l; o[4] = o[1] + (ay * p + by * q) * l; o[5] = o[2] + (az * p + bz * q) * l;
}

/** how far the blade turns, or its grip travels (as much again as a turn), from sample i to j: radians
 * @param {ArrayLike<number>} P @param {number} i @param {number} j */
export function turned(P, i, j) {
  const a = i * 6, b = j * 6, ax = P[a + 3] - P[a], ay = P[a + 4] - P[a + 1], az = P[a + 5] - P[a + 2], bx = P[b + 3] - P[b], by = P[b + 4] - P[b + 1], bz = P[b + 5] - P[b + 2], l = Math.hypot(ax, ay, az) * Math.hypot(bx, by, bz) || 1e-6;
  return Math.max(Math.acos(Math.max(-1, Math.min(1, (ax * bx + ay * by + az * bz) / l))), Math.hypot(P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]) * 0.6);
}

/** a small deterministic scatter: the k-th number of a seed, 0..1 (a capture draws the same twice) @param {number} s @param {number} k */
export const rnd = (s, k) => { let h = (Math.imul((s * 8192) | 0, 374761393) + Math.imul(k + 7, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
