// fxnoise.js — the AAA look's effects (part `fx`, a PROTOTYPE: docs/aaa-look-proposal.md): the one small texture they are
// all cut from, made in code as the page loads (no asset, no flipbook): 128 × 128, tiling. Pure, so node can check it.
//   R: soft billows · G: finer billows · B: cells (0 at a cell's middle, 1 at its edge) · A: the lines between cells
//      (1 on a line: cracks, frost's needles)

/** a small deterministic hash, 0..1 @param {number} x @param {number} y @param {number} s */
const hash = (x, y, s) => { let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1442695041)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** smooth value noise that tiles every `p` cells @param {number} x @param {number} y @param {number} p @param {number} s */
function value(x, y, p, s) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w = (n) => ((n % p) + p) % p;
  const a = hash(w(xi), w(yi), s), b = hash(w(xi + 1), w(yi), s), c = hash(w(xi), w(yi + 1), s), d = hash(w(xi + 1), w(yi + 1), s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
/** @param {number} [N] the side, px @returns {Uint8Array} RGBA */
export function noisePixels(N = 128) {
  const o = new Uint8Array(N * N * 4), F = new Float32Array(N * N * 4), lo = [9, 9, 9, 9], hi = [-9, -9, -9, -9], CELLS = 7;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N, v = y / N, i = (y * N + x) * 4;
    let r = 0, g = 0, a = 0.5;
    for (let k = 0, p = 4; k < 3; k++, p *= 2, a *= 0.5) r += a * value(u * p, v * p, p, 11 + k);
    a = 0.5; for (let k = 0, p = 8; k < 3; k++, p *= 2, a *= 0.55) g += a * value(u * p, v * p, p, 31 + k);
    // the cells: the nearest and the second nearest of a jittered grid's points
    const cx = Math.floor(u * CELLS), cy = Math.floor(v * CELLS); let d1 = 9, d2 = 9;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const gx = cx + dx, gy = cy + dy, wx = ((gx % CELLS) + CELLS) % CELLS, wy = ((gy % CELLS) + CELLS) % CELLS;
      const px = gx + 0.15 + 0.7 * hash(wx, wy, 71) - u * CELLS, py = gy + 0.15 + 0.7 * hash(wx, wy, 72) - v * CELLS, d = Math.sqrt(px * px + py * py);
      if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
    }
    F[i] = r; F[i + 1] = g; F[i + 2] = d1; F[i + 3] = 1 - Math.min(1, (d2 - d1) / 0.32);
    for (let c = 0; c < 4; c++) { lo[c] = Math.min(lo[c], F[i + c]); hi[c] = Math.max(hi[c], F[i + c]); }
  }
  for (let i = 0; i < F.length; i++) { const c = i & 3; o[i] = Math.round(255 * (F[i] - lo[c]) / (hi[c] - lo[c])); }
  return o;
}
