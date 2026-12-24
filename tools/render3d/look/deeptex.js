// deeptex.js — the Deep's own stuffs (part `deep` of the AAA look, a PROTOTYPE: docs/aaa-look-proposal.md), painted as
// pixels in the rooms' own grain (16 texels a unit): black water, what runs under a forge, a broken crag, cut earth. Pure
// (test/look-deep.test.mjs). Each tiles over a square of N texels and is painted once a visit at that size (paint).
//
// Why not Luminati's stones: those are a tile or three across and one side up, made for a wall two units high. On a face
// six units down and twenty along, one's pale stratum came round four times as a road, and a boulder a unit across showed
// a corner of it: a smooth lump beside the rooms' crisp stone.
import { rnd, WATER_TEX, LAVA_TEX, CRAG_TEX, EARTH_TEX, SNOW_TEX } from './deepgeo.js';

const mix = (a, b, u) => a + (b - a) * u, clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
/** noise that tiles over N */
const tiled = (x, y, s, c, N) => { const n = Math.max(1, Math.round(N / c)), u = (x / N) * n, v = (y / N) * n, x0 = Math.floor(u), y0 = Math.floor(v), f = (t) => t * t * (3 - 2 * t), a = f(u - x0), b = f(v - y0), r = (i, j) => rnd(((i % n) + n) % n, ((j % n) + n) % n, s); return mix(mix(r(x0, y0), r(x0 + 1, y0), a), mix(r(x0, y0 + 1), r(x0 + 1, y0 + 1), a), b); };
/** the nearest two of a tiling net of points, `w` × `h` texels a cell: [far off, its x, y, which, the next's far off, x, y] @param {number[]} o */
function cells(x, y, w, h, s, N, o) {
  const nx = Math.max(2, Math.round(N / w)), ny = Math.max(2, Math.round(N / h)), cw = N / nx, ch = N / ny, i0 = Math.floor(x / cw), j0 = Math.floor(y / ch); o[0] = o[4] = 1e9;
  for (let j = j0 - 1; j <= j0 + 1; j++) for (let i = i0 - 1; i <= i0 + 1; i++) {
    const a = ((i % nx) + nx) % nx, b = ((j % ny) + ny) % ny, px = (i + 0.12 + 0.76 * rnd(a, b, s)) * cw, py = (j + 0.12 + 0.76 * rnd(b, a, s + 1)) * ch, dx = (x - px) / cw, dy = (y - py) / ch, d = Math.sqrt(dx * dx + dy * dy);
    if (d < o[0]) { o[4] = o[0]; o[5] = o[1]; o[6] = o[2]; o[0] = d; o[1] = px; o[2] = py; o[3] = a * 97 + b; } else if (d < o[4]) { o[4] = d; o[5] = px; o[6] = py; }
  }
  return o;
}
const put = (out, i, r, g, b, a = 255) => { out[i] = clamp(r, 0, 255); out[i + 1] = clamp(g, 0, 255); out[i + 2] = clamp(b, 0, 255); out[i + 3] = a; };

/** black water: long soft lights along the screen's level on nearly nothing */
function water(out, N) {
  const T = Math.PI * 2;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N, v = y / N, a = u - v, b = u + v;   // (a: across the screen, b: down it)
    const n = Math.sin(T * (6 * b + 0.35 * Math.sin(T * 2 * a) + 0.2 * Math.sin(T * (5 * a + 2 * b)))) * 0.5 + Math.sin(T * (13 * b + 0.5 * Math.sin(T * (3 * a + 1 * b)))) * 0.3 + Math.sin(T * (23 * b + 0.6 * Math.sin(T * 7 * a))) * 0.2;
    const l = 74 + 150 * Math.max(0, n - 0.35) ** 1.2 + 26 * n; put(out, (y * N + x) * 4, l * 0.86, l * 0.98, l * 1.06);
  }
}
/** what runs under a forge: a black crust in plates, each a little apart in tone, and thin seams between them, a few of them
 *  hot, a duller glow about each that shows only where the stretch is hottest. How hot a stretch of it is, is the mesh's (deepgeo.js heat: most of it cold); its glow in the alpha */
function lava(out, N) {
  const o = [0, 0, 0, 0, 0, 0, 0], q = [0, 0, 0, 0, 0, 0, 0];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const wx = x + 9 * (tiled(x, y, 3, 24, N) - 0.5) + 4 * (tiled(x, y, 4, 9, N) - 0.5), wy = y + 9 * (tiled(x, y, 5, 24, N) - 0.5) + 4 * (tiled(x, y, 6, 9, N) - 0.5);
    cells(wx, wy, 32, 26, 21, N, o); cells(wx, wy, 13, 11, 25, N, q);
    const e = o[4] - o[0], f = q[4] - q[0], seam = clamp(1 - e / 0.13, 0, 1), fine = clamp(1 - f / 0.12, 0, 1) * (rnd(o[3], 3, 27) < 0.45 ? 0.55 : 0.12), hot = clamp(Math.max(seam * seam * (0.55 + 0.6 * tiled(x, y, 8, 40, N)), fine), 0, 1);
    const wide = 0.42 * clamp(1 - e / 0.5, 0, 1) ** 2.2, h2 = Math.max(hot, wide), crust = 34 + 20 * rnd(o[3], 7, 28) + 14 * (tiled(x, y, 9, 5, N) - 0.5) + 10 * rnd(q[3], 9, 29);
    put(out, (y * N + x) * 4, mix(crust * 1.08, 236, h2), mix(crust * 0.86, 104 * h2 + 20, h2), mix(crust * 0.82, 26 * h2, h2), Math.round(255 * (1 - h2 * 0.95)));
  }
}
/** the highest of a tiling net of tilted planes at a spot: [its height, its slope across, down, which, the next one's height] @param {number[]} o */
function planes(x, y, w, h, s, N, tilt, o) {
  const nx = Math.max(2, Math.round(N / w)), ny = Math.max(2, Math.round(N / h)), cw = N / nx, ch = N / ny, i0 = Math.floor(x / cw), j0 = Math.floor(y / ch); o[0] = o[4] = -1e9;
  for (let j = j0 - 1; j <= j0 + 1; j++) for (let i = i0 - 1; i <= i0 + 1; i++) {
    const a = ((i % nx) + nx) % nx, b = ((j % ny) + ny) % ny, dx = x / cw - i - 0.15 - 0.7 * rnd(a, b, s), dy = y / ch - j - 0.15 - 0.7 * rnd(b, a, s + 1), gx = (rnd(a, b, s + 2) - 0.5) * tilt, gy = (rnd(a, b, s + 3) - 0.6) * tilt;
    const v = rnd(a, b, s + 4) * 0.5 + gx * dx + gy * dy - 1.15 * Math.max(Math.abs(dx), Math.abs(dy), 0.7 * Math.abs(dx + dy)) ; if (v > o[0]) { o[4] = o[0]; o[0] = v; o[1] = gx; o[2] = gy; o[3] = a * 97 + b; o[5] = dx; o[6] = dy; } else if (v > o[4]) o[4] = v;
  }
  return o;
}
/** a broken crag, in greys (each kind's own colour laid on it: KINDS `rk`): the rock parted along its planes, big ones and
 *  the smaller breaks across them, each lit by how it lies; a crack where two meet here and there, ledges catching light */
function crag(out, N) {
  const o = [0, 0, 0, 0, 0, 0, 0], q = [0, 0, 0, 0, 0, 0, 0], RAMP = [26, 42, 56, 69, 81, 94, 109, 128, 146];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const wx = x + 10 * (tiled(x, y, 31, 34, N) - 0.5) + 3 * (tiled(x, y, 34, 8, N) - 0.5), wy = y + 8 * (tiled(x, y, 32, 30, N) - 0.5) + 3 * (tiled(x, y, 36, 7, N) - 0.5); planes(wx, wy, 44, 30, 33, N, 1.5, o); planes(wx, wy, 14, 9, 45, N, 1.3, q);
    let t = 3.6 - o[1] * 1.3 - o[2] * 2.2 - q[1] * 0.9 - q[2] * 1.3 + 1.6 * (tiled(x, y, 44, 64, N) - 0.5) + 0.8 * (tiled(x, y, 41, 4, N) - 0.5);
    const e = o[0] - o[4], f = q[0] - q[4]; if (e < 0.07 && rnd(o[3], 1, 37) < 0.7) t -= 2.4; else if (e < 0.16 && o[6] < 0) t += 1.1; if (f < 0.09) t += q[6] < 0 ? 0.7 : -0.9;
    if (rnd(x, y, 42) > 0.95) t += 0.8;
    const v = RAMP[clamp(Math.round(t), 0, 8)]; put(out, (y * N + x) * 4, v, v * 0.985, v * (1.04 - v / 2600));
  }
}
/** cut earth: soft clods, stones left in it, the threads of old roots; no band of it paler than the rest */
function earth(out, N) {
  const q = [0, 0, 0, 0, 0, 0, 0], o = [0, 0, 0, 0, 0, 0, 0], R = [[38, 29, 22], [52, 40, 30], [64, 49, 36], [76, 59, 43], [88, 69, 51], [101, 81, 61]], ST = [[62, 57, 51], [84, 78, 70], [104, 97, 87], [122, 115, 103]];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const wx = x + 6 * (tiled(x, y, 51, 20, N) - 0.5), wy = y + 6 * (tiled(x, y, 52, 20, N) - 0.5); cells(((wx % N) + N) % N, ((wy % N) + N) % N, 14, 11, 53, N, q); cells(wx, wy, 8, 5, 55, N, o);
    const stone = rnd(q[3], 1, 56) < 0.2, dx = (wx - q[1]) / 14, dy = (wy - q[2]) / 11; let c;
    if (stone && q[0] < 0.36) c = ST[clamp(Math.round(1.6 - dy * 4 - dx * 1.5 + rnd(q[3], 2, 57) - 0.5), 0, 3)];
    else if (stone && q[0] < 0.45) c = R[0];
    else { let t = 1.4 + 2.4 * tiled(x, y, 58, 34, N) + 1.2 * (tiled(x, y, 59, 9, N) - 0.5) + 0.9 * (rnd(o[3], 3, 60) - 0.5); if (o[4] - o[0] < 0.1) t -= 1; if (Math.abs(tiled(x, y * 0.45, 61, 22, N) - 0.5) < 0.012) t -= 1.6; c = R[clamp(Math.round(t), 0, 5)]; }
    put(out, (y * N + x) * 4, c[0], c[1], c[2]);
  }
}
/** old snow: broad soft drifts, the wind's fine ribs across them, a stone's back worn through here and there */
function snow(out, N) {
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const n = tiled(x, y, 71, 40, N) * 0.6 + tiled(x, y, 72, 14, N) * 0.28 + tiled(x, y, 73, 5, N) * 0.12, slope = n - (tiled((x + 2) % N, (y + 3) % N, 71, 40, N) * 0.6 + tiled((x + 2) % N, (y + 3) % N, 72, 14, N) * 0.28 + 0.06), rib = tiled(x, (y * 3 + x) % N, 74, 9, N);
    let t = 3 + 9 * slope + 1.6 * (n - 0.5) + 0.8 * (rib - 0.5); const q = clamp(Math.round(t), 0, 5), S = [[88, 104, 130], [104, 121, 148], [121, 138, 163], [137, 153, 176], [152, 167, 187], [168, 181, 198]][q], bare = n < 0.24;
    put(out, (y * N + x) * 4, bare ? 74 : S[0], bare ? 82 : S[1], bare ? 98 : S[2]);
  }
}
const PAINT = /** @type {Record<string, (out: Uint8Array, N: number) => void>} */ ({ [WATER_TEX]: water, [LAVA_TEX]: lava, [CRAG_TEX]: crag, [EARTH_TEX]: earth, [SNOW_TEX]: snow });
const done = new Map();
/** one of them at N texels a side: painted once, then kept (RGBA; alpha 255 less its own glow), or null: not one of these
 *  @param {string} name @param {number} N @returns {Uint8Array | null} */
export function paint(name, N) {
  const f = PAINT[name]; if (!f) return null; const k = name + N; let a = done.get(k); if (!a) { a = new Uint8Array(N * N * 4); f(a, N); done.set(k, a); }
  return a;
}
