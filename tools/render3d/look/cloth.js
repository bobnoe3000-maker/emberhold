// cloth.js — a cape as cloth (the AAA look, a PROTOTYPE, docs/aaa-look-proposal.md, part `life`). KayKit's cape is one
// sheet of 53–56 vertices, a rigid child of the chest bone: a board. Here a small grid of points hung from its shoulders
// is simulated (Verlet: gravity, the wind, the air it runs through, the body it lies on) and the sheet is bent over it.
//
// Pure and headless (plain arrays, no three): the figure's side is life.js, the test test/look-life.test.mjs. Nothing here
// allocates once a cape is made. Units: the sheet's own space (its mesh's local axes: x across, y up, −z behind the back)
// for the rest shape, the world's for the simulation, so a turn or a stop swings it by itself.

export const COLS = 5, ROWS = 6, N = COLS * ROWS;
const STEP = 1 / 60, MAX_STEPS = 4, FLY = 0.42;
// how hard each row is held to where the rigid board would have it, a step: the shoulders pinned, the hem all but free
const HOLD = [1, 0.16, 0.05, 0.022, 0.012, 0.007];
const PLEAT = 0.05;                                           // (how deep the one big fold it hangs in at the hem, the sheet's units)
const FOLD = 0.052, FOLD_N = 1.55;                            // (its small folds' depth, and how much harder they shade than they stand: at 22 px a unit a true one is a pixel)
const G = 8.6, DAMP = 0.972;                                  // (units/s²; what's kept of a point's speed a step: the air)
/** the distance constraints: [a, b, stiffness] along a column, across a row, the diagonals and every other row (the bend) */
const LINKS = (() => {
  const L = [];
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const i = r * COLS + c;
    if (r + 1 < ROWS) L.push(i, i + COLS, 1);
    if (c + 1 < COLS) L.push(i, i + 1, 0.9);
    if (r + 2 < ROWS) L.push(i, i + 2 * COLS, 0.22);
    if (c + 2 < COLS) L.push(i, i + 2, 0.12);
    if (r + 1 < ROWS && c + 1 < COLS) { L.push(i, i + COLS + 1, 0.3); L.push(i + 1, i + COLS, 0.3); }
  }
  return L;
})();
const NL = LINKS.length / 3;

/** the small folds at (u across, f down), −1..1: none at the collar, three uneven ones by the waist, wandering a little as they fall */
const foldAt = (/** @type {number} */ u, /** @type {number} */ f) => { const a = Math.min(1, f / 0.55), T = Math.PI * 2; return a * a * (3 - 2 * a) * (0.66 * Math.sin(T * (2.05 * u + 0.17 + 0.07 * Math.sin(2.7 * f))) + 0.34 * Math.sin(T * (3.4 * u + 0.45 - 0.1 * f))); };
/**
 * KayKit's sheet with each triangle cut in four (seven points across carry no fold): a cape's own, once a template
 * @param {ArrayLike<number>} pos @param {ArrayLike<number>} nor @param {ArrayLike<number>} uv @param {ArrayLike<number>} ix
 */
export function splitSheet(pos, nor, uv, ix) {
  const P = Array.from(pos), Q = Array.from(nor), U = Array.from(uv), I = [], from = /** @type {number[]} */ ([]), mid = new Map(); let n = P.length / 3;
  const half = (/** @type {number} */ a, /** @type {number} */ b) => {
    const k = a < b ? a * 65536 + b : b * 65536 + a, m = mid.get(k); if (m !== undefined) return m;
    let l = 0; for (let q = 0; q < 3; q++) { P.push((P[a * 3 + q] + P[b * 3 + q]) / 2); const v = Q[a * 3 + q] + Q[b * 3 + q]; Q.push(v); l += v * v; }
    l = Math.sqrt(l) || 1; for (let q = 0; q < 3; q++) Q[n * 3 + q] /= l;
    U.push((U[a * 2] + U[b * 2]) / 2, (U[a * 2 + 1] + U[b * 2 + 1]) / 2); from.push(a, b); mid.set(k, n); return n++;
  };
  for (let t = 0; t < ix.length; t += 3) { const a = ix[t], b = ix[t + 1], c = ix[t + 2], d = half(a, b), e = half(b, c), f = half(c, a); I.push(a, d, f, d, b, e, f, e, c, d, e, f); }
  return { pos: Float32Array.from(P), nor: Float32Array.from(Q), uv: Float32Array.from(U), index: Uint16Array.from(I), from };
}
/**
 * the folds' valleys darkened: KayKit colours by a swatch that runs light to dark down its tile (a quarter of the sheet), so a
 * valley reads a little further down it. The cloth's own, so set once @param {ReturnType<typeof bindCape>} B @param {Float32Array} uv changed in place
 */
export function shadeFolds(B, uv) {
  for (let i = 0; i < B.n; i++) { const v = uv[i * 2 + 1], t0 = Math.floor(v * 4 - 1e-4) / 4, q = v - B.fold[i] * 0.055 + 0.014; uv[i * 2 + 1] = Math.max(t0 + 0.012, Math.min(t0 + 0.238, q)); }
}
/**
 * a sheet bound to its grid, once a template: the grid at rest, and each vertex's cell, its place in it and its offset
 * off it (in the cell's own frame, so a fold carries it)
 * @param {ArrayLike<number>} pos the sheet's vertices (x, y, z …) @param {ArrayLike<number>} nor their normals
 */
export function bindCape(pos, nor) {
  const n = pos.length / 3; let top = -Infinity, bot = Infinity;
  for (let i = 0; i < n; i++) { top = Math.max(top, pos[i * 3 + 1]); bot = Math.min(bot, pos[i * 3 + 1]); }
  // its profile, top to bottom: how wide and how far back, by bands
  const B = 9, w = new Array(B).fill(0), z = new Array(B).fill(0), k = new Array(B).fill(0);
  for (let i = 0; i < n; i++) { const b = Math.min(B - 1, Math.floor(((top - pos[i * 3 + 1]) / (top - bot)) * B)); w[b] = Math.max(w[b], Math.abs(pos[i * 3])); z[b] += pos[i * 3 + 2]; k[b]++; }
  for (let b = 0; b < B; b++) if (k[b]) z[b] /= k[b];
  for (let b = 0; b < B; b++) if (!k[b]) { let a = b - 1, c = b + 1; while (a >= 0 && !k[a]) a--; while (c < B && !k[c]) c++; const p = a >= 0 ? a : c, q = c < B ? c : a; w[b] = (w[p] + w[q]) / 2; z[b] = (z[p] + z[q]) / 2; }
  const prof = (A, f) => { const x = Math.max(0, Math.min(B - 1, f * B - 0.5)), i = Math.min(B - 2, Math.floor(x)), t = x - i; return A[i] + (A[i + 1] - A[i]) * t; };
  const rest = new Float32Array(N * 3);
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) { const f = r / (ROWS - 1), i = (r * COLS + c) * 3; rest[i] = ((c / (COLS - 1)) * 2 - 1) * prof(w, f); rest[i + 1] = top + (bot - top) * f; rest[i + 2] = prof(z, f); }
  const cell = new Uint8Array(n), a = new Float32Array(n), b = new Float32Array(n), off = new Float32Array(n * 3), F = new Float32Array(12);
  for (let i = 0; i < n; i++) {
    const f = (top - pos[i * 3 + 1]) / (top - bot) * (ROWS - 1), r = Math.min(ROWS - 2, Math.floor(f));
    const hw = prof(w, f / (ROWS - 1)) || 1, u = Math.max(0, Math.min(1, (pos[i * 3] / hw + 1) / 2)) * (COLS - 1), c = Math.min(COLS - 2, Math.floor(u));
    cell[i] = r * COLS + c; a[i] = u - c; b[i] = f - r;
    frame(rest, cell[i], a[i], b[i], F);
    const dx = pos[i * 3] - F[0], dy = pos[i * 3 + 1] - F[1], dz = pos[i * 3 + 2] - F[2];
    for (let q = 0; q < 3; q++) off[i * 3 + q] = dx * F[3 + q * 3] + dy * F[4 + q * 3] + dz * F[5 + q * 3];
  }
  let s = 0; for (let i = 0; i < n; i++) { frame(rest, cell[i], a[i], b[i], F); s += nor[i * 3] * F[9] + nor[i * 3 + 1] * F[10] + nor[i * 3 + 2] * F[11]; }
  // it hangs straight: KayKit's narrows from the waist to the hem and reads as an egg from behind, the way we see it most
  let wide = 0; for (const x of w) wide = Math.max(wide, x);
  for (let r = 1; r < ROWS; r++) { const f = r / (ROWS - 1), e = Math.max(0, (f - 0.35) / 0.65), hw = Math.max(prof(w, f), wide * (0.94 + 0.12 * e) * (f > 0.35 ? 1 : 0)); for (let c = 0; c < COLS; c++) { const i = (r * COLS + c) * 3; rest[i] = ((c / (COLS - 1)) * 2 - 1) * hw; rest[i + 2] -= 0.04 * e * e; } }
  // it hangs in a fold, out on one side and in on the other, deeper toward the hem: the board has none, and a flat sheet shades as one slab from behind
  for (let r = 1; r < ROWS; r++) for (let c = 0; c < COLS; c++) rest[(r * COLS + c) * 3 + 2] += PLEAT * Math.sqrt(r / (ROWS - 1)) * (Math.sin((c / (COLS - 1)) * Math.PI * 2) - 0.6);
  const len = new Float32Array(NL); for (let i = 0; i < NL; i++) { const p = LINKS[i * 3] * 3, q = LINKS[i * 3 + 1] * 3; len[i] = Math.hypot(rest[p] - rest[q], rest[p + 1] - rest[q + 1], rest[p + 2] - rest[q + 2]); }
  const drop = new Float32Array(N); for (let i = COLS; i < N; i++) { const p = i * 3, q = (i % COLS) * 3; drop[i] = Math.hypot(rest[p] - rest[q], rest[p + 1] - rest[q + 1], rest[p + 2] - rest[q + 2]); }
  const fold = new Float32Array(n), slope = new Float32Array(n);
  for (let i = 0; i < n; i++) { const u = ((cell[i] % COLS) + a[i]) / (COLS - 1), f = (((cell[i] / COLS) | 0) + b[i]) / (ROWS - 1); fold[i] = foldAt(u, f); slope[i] = (foldAt(u + 0.01, f) - foldAt(u - 0.01, f)) / 0.02 / (2 * wide); }
  return { n, rest, cell, a, b, off, len, drop, side: s < 0 ? -1 : 1, fold, slope, wide: rest[(N - 1) * 3] - rest[(N - COLS) * 3] };
}
/** a cell's point and its frame (across, down, out) at (a, b): 12 floats into F */
function frame(g, cell, a, b, F) {
  const i = cell * 3, j = i + 3, k = i + COLS * 3, l = k + 3;
  F[0] = (g[i] * (1 - a) + g[j] * a) * (1 - b) + (g[k] * (1 - a) + g[l] * a) * b;
  F[1] = (g[i + 1] * (1 - a) + g[j + 1] * a) * (1 - b) + (g[k + 1] * (1 - a) + g[l + 1] * a) * b;
  F[2] = (g[i + 2] * (1 - a) + g[j + 2] * a) * (1 - b) + (g[k + 2] * (1 - a) + g[l + 2] * a) * b;
  let ux = (g[j] - g[i]) * (1 - b) + (g[l] - g[k]) * b, uy = (g[j + 1] - g[i + 1]) * (1 - b) + (g[l + 1] - g[k + 1]) * b, uz = (g[j + 2] - g[i + 2]) * (1 - b) + (g[l + 2] - g[k + 2]) * b;
  let vx = (g[k] - g[i]) * (1 - a) + (g[l] - g[j]) * a, vy = (g[k + 1] - g[i + 1]) * (1 - a) + (g[l + 1] - g[j + 1]) * a, vz = (g[k + 2] - g[i + 2]) * (1 - a) + (g[l + 2] - g[j + 2]) * a;
  let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, q = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1; nx /= q; ny /= q; nz /= q;
  q = Math.sqrt(ux * ux + uy * uy + uz * uz) || 1; ux /= q; uy /= q; uz /= q;
  vx = ny * uz - nz * uy; vy = nz * ux - nx * uz; vz = nx * uy - ny * ux;
  F[3] = ux; F[4] = uy; F[5] = uz; F[6] = vx; F[7] = vy; F[8] = vz; F[9] = nx; F[10] = ny; F[11] = nz;
}

/** a cape's own state @param {ReturnType<typeof bindCape>} bind */
export function makeCape(bind) {
  return { bind, pos: new Float32Array(N * 3), prev: new Float32Array(N * 3), tgt: new Float32Array(N * 3), last: new Float32Array(N * 3), pin: new Float32Array(N * 3), acc: 0, live: false, nor: new Float32Array(N * 3), loc: new Float32Array(N * 3) };
}
const at = (m, x, y, z, out, o) => { out[o] = m[0] * x + m[4] * y + m[8] * z + m[12]; out[o + 1] = m[1] * x + m[5] * y + m[9] * z + m[13]; out[o + 2] = m[2] * x + m[6] * y + m[10] * z + m[14]; };

/**
 * a cape stepped dt s of the render's clock
 * @param {ReturnType<typeof makeCape>} C
 * @param {ArrayLike<number>} m the sheet's matrix to the world this frame, column-major
 * @param {number} dt
 * @param {{ caps: Float32Array, nc: number, floor: number, wx: number, wz: number, gust: (x: number, z: number) => number, breeze: number, t: number, seed: number, iters?: number, left?: number, right?: number }} o
 *   caps: the body's capsules, 7 floats each (from, to, radius); floor: the ground's height; wx, wz: the wind's way;
 *   left, right: how far the hem may swing out to that hand's side (the sheet's units: less where a shield hangs);
 *   gust: a front at a point, 0..1; breeze: the air's strength here (0 underground: still)
 */
export function stepCape(C, m, dt, o) {
  const { pos, prev, tgt, last, pin, bind } = C, R = bind.rest, k = Math.sqrt(m[0] * m[0] + m[1] * m[1] + m[2] * m[2]) || 1;
  for (let i = 0; i < N; i++) at(m, R[i * 3], R[i * 3 + 1], R[i * 3 + 2], tgt, i * 3);
  const mx = tgt[0] - last[0], my = tgt[1] - last[1], mz = tgt[2] - last[2];
  if (!C.live || mx * mx + my * my + mz * mz > 2.2) { pos.set(tgt); prev.set(tgt); last.set(tgt); C.acc = 0; C.live = true; return; }   // (first seen, or set down elsewhere)
  C.acc = Math.min(C.acc + dt, MAX_STEPS * STEP);
  const steps = Math.floor(C.acc / STEP + 1e-6); C.acc -= steps * STEP;
  // behind the back: the board's own outward way (−z of the sheet)
  const bx = -m[8] / k, by = -m[9] / k, bz = -m[10] / k, upright = m[5] / k > 0.45;
  const S2 = STEP * STEP, iters = o.iters || 3, xx = m[0] / k, xy = m[1] / k, xz = m[2] / k, left = (o.left ?? 0.4) * k, right = (o.right ?? 0.4) * k;
  for (let s = 0; s < steps; s++) {
    const w = (s + 1) / steps; for (let i = 0; i < N * 3; i++) pin[i] = last[i] + (tgt[i] - last[i]) * w;   // (the shoulders carried between the frames, so 24 a second hangs as 60 does)
    const T = o.t - (steps - 1 - s) * STEP;
    for (let i = 0; i < N; i++) {
      const p = i * 3, r = (i / COLS) | 0, c = i % COLS;
      if (r === 0) { prev[p] = pos[p] = pin[p]; prev[p + 1] = pos[p + 1] = pin[p + 1]; prev[p + 2] = pos[p + 2] = pin[p + 2]; continue; }
      const vx = (pos[p] - prev[p]) * DAMP, vy = (pos[p + 1] - prev[p + 1]) * DAMP, vz = (pos[p + 2] - prev[p + 2]) * DAMP;
      prev[p] = pos[p]; prev[p + 1] = pos[p + 1]; prev[p + 2] = pos[p + 2];
      const f = r / (ROWS - 1), g = o.breeze * (0.5 + 2.5 * o.gust(pos[p], pos[p + 2])), air = Math.min(1, (Math.abs(vx) + Math.abs(vz)) / STEP / 5);
      // the flutter: a wave running down it, out and in, harder in moving air and in a gust
      const wave = Math.sin(T * 9.5 - r * 1.25 + c * 0.85 + o.seed * 6.3) * f * (4.4 * g + 17 * air), side = Math.sin(T * 6.6 - r * 0.8 + o.seed * 11) * f * f * (1.8 * g + 9 * air);   // (and from side to side, slower)
      pos[p] += vx + (o.wx * g * 3.2 * f + bx * wave + (m[0] / k) * side) * S2;
      pos[p + 1] += vy + (-G + by * wave + (m[1] / k) * side) * S2;
      pos[p + 2] += vz + (o.wz * g * 3.2 * f + bz * wave + (m[2] / k) * side) * S2;
      const h = HOLD[r]; pos[p] += (pin[p] - pos[p]) * h; pos[p + 1] += (pin[p + 1] - pos[p + 1]) * h; pos[p + 2] += (pin[p + 2] - pos[p + 2]) * h;
    }
    for (let it = 0; it < iters; it++) {
      for (let j = 0; j < NL; j++) {
        const ia = LINKS[j * 3], ib = LINKS[j * 3 + 1], a = ia * 3, b = ib * 3, wa = ia < COLS ? 0 : 1, wb = ib < COLS ? 0 : 1; if (wa + wb === 0) continue;
        const dx = pos[b] - pos[a], dy = pos[b + 1] - pos[a + 1], dz = pos[b + 2] - pos[a + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6;
        const q = ((d - bind.len[j] * k) / d) * LINKS[j * 3 + 2] / (wa + wb);
        if (wa) { pos[a] += dx * q; pos[a + 1] += dy * q; pos[a + 2] += dz * q; }
        if (wb) { pos[b] -= dx * q; pos[b + 1] -= dy * q; pos[b + 2] -= dz * q; }
      }
      for (let j = 0; j < o.nc; j++) {                        // the legs and the back it lies on
        const c = o.caps, q = j * 7, ax = c[q], ay = c[q + 1], az = c[q + 2], ex = c[q + 3] - ax, ey = c[q + 4] - ay, ez = c[q + 5] - az, rr = c[q + 6], ll = ex * ex + ey * ey + ez * ez || 1e-6;
        for (let i = COLS; i < N; i++) {
          const p = i * 3; let u = ((pos[p] - ax) * ex + (pos[p + 1] - ay) * ey + (pos[p + 2] - az) * ez) / ll; u = u < 0 ? 0 : u > 1 ? 1 : u;
          const nx = pos[p] - ax - ex * u, ny = pos[p + 1] - ay - ey * u, nz = pos[p + 2] - az - ez * u, d2 = nx * nx + ny * ny + nz * nz; if (d2 >= rr * rr) continue;
          const d = Math.sqrt(d2) || 1e-6, push = (rr - d) / d;
          pos[p] += nx * push; pos[p + 1] += ny * push; pos[p + 2] += nz * push;
        }
      }
      for (let i = COLS; i < N; i++) {
        const p = i * 3, r = (i / COLS) | 0, c3 = (i % COLS) * 3;
        // never through to the front: at most a little inside where the board hung
        const inn = (pos[p] - pin[p]) * bx + (pos[p + 1] - pin[p + 1]) * by + (pos[p + 2] - pin[p + 2]) * bz, lim = -k * (0.03 + 0.022 * r);
        if (inn < lim) { pos[p] += bx * (lim - inn); pos[p + 1] += by * (lim - inn); pos[p + 2] += bz * (lim - inn); }
        // nor out to the side past the arm's own room (a turn swung it through the shield)
        const sd = (pos[p] - pin[p]) * xx + (pos[p + 1] - pin[p + 1]) * xy + (pos[p + 2] - pin[p + 2]) * xz, rf = r / (ROWS - 1), over = sd > left * rf ? sd - left * rf : sd < -right * rf ? sd + right * rf : 0;
        if (over) { pos[p] -= xx * over; pos[p + 1] -= xy * over; pos[p + 2] -= xz * over; }
        // never longer than it was sewn
        const dx = pos[p] - pos[c3], dy = pos[p + 1] - pos[c3 + 1], dz = pos[p + 2] - pos[c3 + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz), mxl = bind.drop[i] * k * 1.04;
        if (d > mxl) { const q = mxl / d; pos[p] = pos[c3] + dx * q; pos[p + 1] = pos[c3 + 1] + dy * q; pos[p + 2] = pos[c3 + 2] + dz * q; }
        // never over the shoulder: it streams at most FLY of the way up from hanging (a reversal threw it round the head)
        if (upright) { const top = pos[c3 + 1] - FLY * bind.drop[i] * k; if (pos[p + 1] > top) pos[p + 1] = top; }
        if (pos[p + 1] < o.floor) { pos[p + 1] = o.floor; prev[p] += (pos[p] - prev[p]) * 0.4; prev[p + 2] += (pos[p + 2] - prev[p + 2]) * 0.4; }
      }
    }
  }
  if (steps) last.set(tgt);
}
/**
 * the sheet over its grid: positions and normals in the sheet's own space
 * @param {ReturnType<typeof makeCape>} C @param {ArrayLike<number>} inv the world to the sheet, column-major
 * @param {Float32Array} P the position attribute's array @param {Float32Array} Q the normal's
 */
export function drawCape(C, inv, P, Q) {
  const { pos, loc, nor, bind } = C;
  for (let i = 0; i < N; i++) at(inv, pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2], loc, i * 3);
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {   // (smoothed over the grid: a fold shades, it doesn't flicker)
    const i = (r * COLS + c) * 3, l = c ? i - 3 : i, q = c + 1 < COLS ? i + 3 : i, u = r ? i - COLS * 3 : i, d = r + 1 < ROWS ? i + COLS * 3 : i;
    const ax = loc[q] - loc[l], ay = loc[q + 1] - loc[l + 1], az = loc[q + 2] - loc[l + 2], bx = loc[d] - loc[u], by = loc[d + 1] - loc[u + 1], bz = loc[d + 2] - loc[u + 2];
    let x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx; const n = (Math.sqrt(x * x + y * y + z * z) || 1) * bind.side;
    nor[i] = x / n; nor[i + 1] = y / n; nor[i + 2] = z / n;
  }
  // (the small folds: deeper where the hem is gathered, shallower where it's pulled wide)
  const h0 = (N - COLS) * 3, h1 = (N - 1) * 3, gx = loc[h1] - loc[h0], gy = loc[h1 + 1] - loc[h0 + 1], gz = loc[h1 + 2] - loc[h0 + 2], g = Math.max(0.55, Math.min(1.5, 1 + 1.6 * (1 - Math.sqrt(gx * gx + gy * gy + gz * gz) / bind.wide))) * FOLD;
  for (let v = 0; v < bind.n; v++) {
    const a = bind.a[v], b = bind.b[v], i = bind.cell[v] * 3, j = i + 3, k = i + COLS * 3, l = k + 3, w0 = (1 - a) * (1 - b), w1 = a * (1 - b), w2 = (1 - a) * b, w3 = a * b, o = v * 3;
    frame(loc, bind.cell[v], a, b, _F);
    const ox = bind.off[o], oy = bind.off[o + 1], oz = bind.off[o + 2];
    const h = bind.fold[v] * g * bind.side, s = bind.slope[v] * g * FOLD_N; let len = 0;
    for (let q = 0; q < 3; q++) { P[o + q] = _F[q] + ox * _F[3 + q] + oy * _F[6 + q] + (oz + h) * _F[9 + q]; const y = nor[i + q] * w0 + nor[j + q] * w1 + nor[k + q] * w2 + nor[l + q] * w3 - s * _F[3 + q]; Q[o + q] = y; len += y * y; }
    len = 1 / (Math.sqrt(len) || 1); Q[o] *= len; Q[o + 1] *= len; Q[o + 2] *= len;
  }
}
const _F = new Float32Array(12);
/** the hem's middle off the rigid board's, in the world's units (a measure: tools/capture/motion.mjs, the test) @param {ReturnType<typeof makeCape>} C */
export function hemOff(C) { const p = ((ROWS - 1) * COLS + (COLS >> 1)) * 3; return Math.hypot(C.pos[p] - C.last[p], C.pos[p + 1] - C.last[p + 1], C.pos[p + 2] - C.last[p + 2]); }
