// massifmath.js — a mountain as rock instead of a stack of tiles (the AAA look's `land` part, a PROTOTYPE,
// docs/aaa-look-proposal.md): its pure half, no three.js and no page (test/look-land.test.mjs runs it under node).
// massif.js draws what this builds; src/render3d/massifland.js says where one stands and how high.
//
// A dome cut into blocks and broken: seeds scattered on the ground the sim walls, a Voronoi cell each, cells gathered into
// blocks two to four units across. A block is one piece of rock: a top dipping one way (every block of a hill the same way,
// give or take, as bedding does), sides that lean in as they go up and step out over a ledge, and a crack between it and
// the next. Its height is the dome's there, broken: a few stand proud, a few have fallen in. So the outline is broken, no
// two ledges run together, and the light finds three or four planes in every rock.
//   · the outermost cells end short of the ground the sim walks: they're cut against its cells, and pulled in where a
//     corner would still lie over one;
//   · loose stone lies in the strip that leaves, and out over the scree (never knee high where the party walks);
//   · each point carries how much of the land's own cover lies there (snow on tops and ledges, turf, ash): the shader
//     breaks its edge a texel at a time.
import { hash2, tileNoise } from './groundmath.js';

/** cell: a cell's size, block: a block's, units; dip: how steep the tops, and [x, z] the way they fall; lean: how far a side
 *  leans in a unit of height; crack: how deep between two blocks; break: how uneven the blocks' heights; horn: how much
 *  the high ones rise to a point; cover: how much lies on a top; ledge: and on a ledge; shed:
 *  how much of it a steep top lets go */
export const ROCKS = {
  snow: { cell: 1.35, block: 3.3, dip: 0.36, way: [-0.55, 0.85], lean: 0.14, crack: 0.5, break: 0.42, horn: 0.6, cover: 1, ledge: 0.55, shed: 0.9 },
  slag: { cell: 1.45, block: 3.0, dip: 0.44, way: [0.35, 0.95], lean: 0.12, crack: 0.6, break: 0.5, horn: 0.5, cover: 0.76, ledge: 0.2, shed: 2.4 },
  moor: { cell: 1.4, block: 3.4, dip: 0.26, way: [-0.3, 0.95], lean: 0.13, crack: 0.45, break: 0.42, horn: 0.2, cover: 0.95, ledge: 0.5, shed: 1.6 },
};

const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
/** the least a rock stands over the ground, units: over a figure's waist, so what's walled reads as walled */
export const LEAST = 1.0;

/**
 * A massif's rock: triangles, flat faced. Positions in the level's units, y over the ground (0).
 * @param {{ x0: number, z0: number, w: number, d: number, on: string, h: number[], kind: string, seed: number }} m
 * @returns {{ pos: number[], nor: number[], uv: number[], shade: number[], cover: number[], cells: number, open: number }}
 *   uv: a texel's place on the face (units, its row the height on a side); shade: light held back in cracks (1 none), a little given to the faces turned to the key, screen left;
 *   cover: 0..1; cells: how many; open: the least distance kept from a walked cell (tests)
 */
export function buildMassif(m) {
  const R = ROCKS[m.kind] || ROCKS.moor, W = m.w, D = m.d, S = m.seed, H2 = (i, j, k) => hash2(i, j, S + k);
  const on = (i, j) => i >= 0 && j >= 0 && i < W && j < D && m.on[j * W + i] === '1';
  // the dome, smoothed over its tiles' steps (x, z in units from its corner)
  const tile = (i, j) => (i < 0 || j < 0 || i >= W / 2 || j >= D / 2 ? 0 : m.h[j * (W / 2) + i]);
  const round = (x, z) => { const u = x - 0.5, v = z - 0.5, i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j; return lerp(lerp(tile(i, j), tile(i + 1, j), f), lerp(tile(i, j + 1), tile(i + 1, j + 1), f), g); };
  // and a ridge through it: high along a crooked line, its shoulders let down, so no hill is a dome (the top as high as it was)
  const spine = (x, z) => { const u = (x + m.x0) / 8.5, v = (z + m.z0) / 8.5; return 1 - Math.abs(2 * (0.72 * tileNoise(u, v, 401, 64) + 0.28 * tileNoise(u * 2.3, v * 2.3, 403, 128)) - 1); };
  const dome = (x, z) => round(x, z) * (0.5 + 0.68 * Math.min(1, spine(x, z) * 1.15));
  // how far each cell's middle is from one the sim walks (units, to 2.5): the seeds keep clear of the edge by it
  const off = [], REACH = 5;
  for (let b = -REACH; b <= REACH; b++) for (let a = -REACH; a <= REACH; a++) off.push([a, b, Math.hypot(a, b) / 2]);
  off.sort((p, q) => p[2] - q[2]);
  const far = new Float32Array(W * D), out = [];
  for (let j = 0; j < D; j++) for (let i = 0; i < W; i++) if (on(i, j)) { let r = 2.6; for (const [a, b, l] of off) if (!on(i + a, j + b)) { r = l; break; } far[j * W + i] = r; }
  for (let j = -3; j < D + 3; j++) for (let i = -3; i < W + 3; i++) if (!on(i, j)) { let n = false; for (let k = 0; k < off.length && off[k][2] <= 1.6 && !n; k++) n = on(i + off[k][0], j + off[k][1]); if (n) out.push([(i + 0.5) / 2, (j + 0.5) / 2]); }
  // the blocks' seeds: one a square of a jittered grid
  const B = R.block, blocks = new Map();
  const blockAt = (x, z) => {
    const I = Math.floor(x / B), J = Math.floor(z / B); let best = null, bd = 1e9;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
      const i = I + a, j = J + b, k = i * 4096 + j; let q = blocks.get(k);
      if (!q) { q = { x: (i + 0.12 + 0.76 * H2(i, j, 1)) * B, z: (j + 0.12 + 0.76 * H2(i, j, 2)) * B, id: k, i, j, a: H2(i, j, 3), b: H2(i, j, 4), c: H2(i, j, 5) }; blocks.set(k, q); }
      const dd = Math.hypot(x - q.x, (z - q.z) * 1.15) * (0.85 + 0.3 * q.a); if (dd < bd) { bd = dd; best = q; }
    }
    return best;
  };
  // the cells' seeds: a ring of them round the edge first, close to it, then the inside, none nearer another than its cell
  const cand = [];
  for (let j = 0; j < D; j++) for (let i = 0; i < W; i++) { const f = far[j * W + i]; if (f >= 0.7) cand.push([(i + 0.2 + 0.6 * H2(i, j, 11)) / 2, (j + 0.2 + 0.6 * H2(i, j, 12)) / 2, f < 1.05 ? H2(i, j, 13) : 1 + H2(i, j, 13), f]); }
  cand.sort((p, q) => p[2] - q[2]);
  /** @type {{ x: number, z: number, b: any, far: number }[]} */ const cells = [], G = new Map(), key = (x, z) => Math.floor(x / 2) * 4096 + Math.floor(z / 2);
  const near = (x, z, r, fn) => { for (let b = Math.floor((z - r) / 2); b <= Math.floor((z + r) / 2); b++) for (let a = Math.floor((x - r) / 2); a <= Math.floor((x + r) / 2); a++) for (const q of G.get(a * 4096 + b) || []) fn(q); };
  const put = (q) => { const k = key(q.x, q.z); if (!G.has(k)) G.set(k, []); G.get(k).push(q); };
  for (const [x, z, , f] of cand) { const s = R.cell * (f < 1.05 ? 0.84 : 1); let ok = true; near(x, z, s, (q) => { if (Math.hypot(q.x - x, q.z - z) < s) ok = false; }); if (ok) { const q = { x, z, b: blockAt(x, z), far: f }; cells.push(q); put(q); } }
  for (const [x, z] of out) put({ x, z, b: null, far: 0 });
  // a block's top: the dome over its middle, broken, on a plane that dips (one of a single cell stands low: high, it was a fin)
  const lie = (b) => {
    if (b.lie) return b.lie;
    let n = 0, cx = 0, cz = 0; for (const q of cells) if (q.b === b) { cx += q.x; cz += q.z; n++; } cx /= n || 1; cz /= n || 1; const hi = dome(cx, cz);
    const k = 1 - R.break * (b.b < 0.16 ? 1.05 : b.b < 0.55 ? 0.6 * b.a : 0.1 * b.a) + (b.b > 0.9 ? 0.12 : 0), lone = n < 2, an = Math.atan2(R.way[1], R.way[0]) + (b.c - 0.5) * 1.5, st = R.dip * (0.45 + 1.1 * b.a) * (hi < 2 ? 0.55 : 1);
    return (b.lie = { x: cx, z: cz, h: Math.max(LEAST + 0.15, hi * (lone ? Math.min(k, 0.72) : k)), dx: -Math.cos(an) * st, dz: -Math.sin(an) * st, horn: hi > 3.2 && !lone && b.c > 0.42 ? R.horn * (0.5 + b.a) : 0, cov: R.cover * (0.8 + 0.3 * b.a) });
  };
  const topAt = (b, x, z) => { const l = lie(b); return Math.max(LEAST, Math.min(dome(x, z) + 1.1, l.h + l.dx * (x - l.x) + l.dz * (z - l.z))) + (l.horn ? l.horn * Math.max(0, 1 - Math.hypot(x - l.x, z - l.z) / 1.4) : 0); };

  const pos = [], nor = [], uv = [], shade = [], cover = []; let open = 9;
  const tri = (a, b, c, side) => {
    const ux = b.x - a.x, uy = b.y - a.y, uz = b.z - a.z, vx = c.x - a.x, vy = c.y - a.y, vz = c.z - a.z; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz); if (l < 1e-5) return;
    nx /= l; ny /= l; nz /= l; const hl = Math.hypot(nx, nz) || 1;
    for (const p of [a, b, c]) { pos.push(p.x + m.x0, p.y, p.z + m.z0); nor.push(nx, ny, nz); shade.push(p.s * (1 + (side ? 0.13 : 0.07) * (nz - nx))); cover.push(side ? p.c : p.c * clamp(1.1 - (1 - ny) * R.shed, 0.5, 1.05)); if (side) uv.push((p.x * nz - p.z * nx) / hl + side, -p.y); else uv.push(p.x + m.x0, p.z + m.z0); }
  };
  const clear = (x, z) => {   // (how far a point is from a walked cell, units; 9: none beside it)
    let r = 9; const i = Math.floor(x * 2), j = Math.floor(z * 2);
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (!on(i + a, j + b)) { const ex = Math.max((i + a) / 2 - x, x - (i + a + 1) / 2, 0), ez = Math.max((j + b) / 2 - z, z - (j + b + 1) / 2, 0); r = Math.min(r, Math.hypot(ex, ez)); }
    return r;
  };
  const pull = (x, z, qx, qz) => {   // (a corner over a walked cell brought back toward its own seed until it's clear)
    for (let k = 0; k < 12; k++) {
      const r = clear(x, z); if (r >= 0.05) return [x, z, r];
      x = lerp(x, qx, 0.14); z = lerp(z, qz, 0.14);
    }
    return [x, z, 0.04];
  };
  for (const q of cells) {
    // its cell: a square cut by the halves of the seeds round it; each edge knows which seed lies across it
    let P = [[q.x - 3, q.z - 3], [q.x + 3, q.z - 3], [q.x + 3, q.z + 3], [q.x - 3, q.z + 3]].map(([x, z]) => ({ x, z, n: null }));
    const N = []; near(q.x, q.z, 3.6, (o) => { if (o !== q) N.push([Math.hypot(o.x - q.x, o.z - q.z), o]); }); N.sort((a, b) => a[0] - b[0] || a[1].x - b[1].x || a[1].z - b[1].z);
    for (const [dd, o] of N) {
      const nx = (o.x - q.x) / dd, nz = (o.z - q.z) / dd, c = nx * (o.x + q.x) / 2 + nz * (o.z + q.z) / 2, next = [];
      for (let k = 0; k < P.length; k++) {
        const a = P[k], b = P[(k + 1) % P.length], da = nx * a.x + nz * a.z - c, db = nx * b.x + nz * b.z - c;
        if (da <= 0) next.push(a);
        if (da <= 0 !== db <= 0) { const t = da / (da - db); next.push({ x: lerp(a.x, b.x, t), z: lerp(a.z, b.z, t), n: da <= 0 ? o : a.n }); }
      }
      P = next; if (P.length < 3) break;
    }
    if (P.length < 3) continue;
    // (an edge that cuts over the corner of a walked cell bent round it: a corner more, pulled in as the others are)
    P = P.flatMap((a, k) => {
      const b = P[(k + 1) % P.length]; if (!a.n || a.n.b) return [a];
      let t0 = 0, n = 0; for (let i = 1; i < 12; i++) { const x = lerp(a.x, b.x, i / 12), z = lerp(a.z, b.z, i / 12); if (clear(x, z) < 0.05) { t0 += i / 12; n++; } }
      return n ? [a, { x: lerp(a.x, b.x, t0 / n), z: lerp(a.z, b.z, t0 / n), n: a.n }] : [a];
    });
    // its corners: who meets there, what they share. A corner inside a block is on its top; one on a block's edge has a foot
    // in the crack, a ledge and a lip, the same three for every cell of the block that meets there
    const V = P.map((p) => {
      const about = []; near(p.x, p.z, 3.2, (o) => about.push([Math.hypot(o.x - p.x, o.z - p.z), o])); let dm = 9; for (const r of about) dm = Math.min(dm, r[0]);
      const meet = about.filter((r) => r[0] < dm + 2e-3).map((r) => r[1]), mine = meet.filter((o) => o.b === q.b), out0 = meet.some((o) => !o.b), h = topAt(q.b, p.x, p.z);
      let ax = 0, az = 0; for (const o of mine) { ax += o.x; az += o.z; } ax /= mine.length || 1; az /= mine.length || 1; if (!mine.length) { ax = q.x; az = q.z; }
      if (mine.length === meet.length) return { in: true, top: { x: p.x, y: h, z: p.z, s: 1, c: lie(q.b).cov } };
      let [bx, bz, r] = out0 ? pull(p.x, p.z, ax, az) : [p.x, p.z, 9]; open = Math.min(open, r);
      const K = (n) => hash2(Math.round(p.x * 50), Math.round(p.z * 50), S + n), KB = (n) => hash2(Math.round(p.x * 50) + (q.b.id % 997), Math.round(p.z * 50), S + n);
      let low = h; for (const o of meet) low = Math.min(low, o.b ? topAt(o.b, p.x, p.z) : -0.1);
      const by = out0 ? -0.12 : Math.max(0, low - R.crack * (0.5 + K(21))), up = h - by, l = Math.hypot(ax - bx, az - bz) || 1, wx = (ax - bx) / l, wz = (az - bz) / l;
      const inn = Math.min(l * 0.55, R.lean * up * (0.6 + 0.8 * KB(22)) + 0.07), step = up > 1.1 ? 0.04 + 0.2 * KB(23) : 0, t = 0.38 + 0.3 * KB(24);
      const lip = { x: bx + wx * inn, y: h - 0.1 - 0.1 * KB(25), z: bz + wz * inn, s: 0.98, c: 0.6 * R.cover }, mx = lerp(bx, lip.x, t), mz = lerp(bz, lip.z, t), bs = clamp(0.5 + (out0 ? 0.1 : 0) - up * 0.02, 0.4, 0.62);
      // the ledge: the side below it stands out by `step`, the side above goes on from behind it
      const od = Math.min(step, out0 ? Math.max(0, r - 0.04) : 0.24);
      return { top: { x: bx + wx * (inn + 0.13), y: h + 0.02, z: bz + wz * (inn + 0.13), s: 1.04, c: 0.9 * lie(q.b).cov }, lip, led: { x: mx - wx * od * 0.4, y: lerp(by, lip.y, t), z: mz - wz * od * 0.4, s: 0.86, c: R.ledge * (0.3 + 0.7 * KB(26)) }, back: { x: mx + wx * step, y: lerp(by, lip.y, t) + 0.07, z: mz + wz * step, s: 0.72, c: R.ledge * (0.5 + 0.5 * KB(26)) }, foot: { x: bx, y: by, z: bz, s: bs, c: out0 ? 0 : 0.16 * R.cover }, up };
    });
    const mid = { x: q.x, y: 0, z: q.z, s: 1.0, c: lie(q.b).cov }; mid.y = topAt(q.b, q.x, q.z) + 0.05 + 0.12 * H2(Math.round(q.x * 40), Math.round(q.z * 40), 31);
    const side = 0.37 * ((q.b.id % 64) + 64);
    for (let k = 0; k < P.length; k++) {
      const a = V[k], b = V[(k + 1) % P.length], n = P[k].n, solid = n && n.b === q.b;   // (the edge from a corner to the next lies against the seed its corner was cut by)
      tri(mid, b.top, a.top, 0);
      if (solid || a.in || b.in) { if (!solid && (a.in || b.in)) { /* (a corner inside the block never bounds an open edge) */ } continue; }
      tri(a.top, b.top, b.lip, 0); tri(a.top, b.lip, a.lip, 0);
      if (a.up > 1.1 || b.up > 1.1) {
        tri(a.lip, b.lip, b.back, side); tri(a.lip, b.back, a.back, side); tri(a.back, b.back, b.led, side); tri(a.back, b.led, a.led, side); tri(a.led, b.led, b.foot, side); tri(a.led, b.foot, a.foot, side);
      } else { tri(a.lip, b.lip, b.foot, side); tri(a.lip, b.foot, a.foot, side); }
    }
    // between two cells of a block whose shared edge runs out to its side, the lips meet at the same corner: nothing to close
  }
  scree(m, on, far, tri, H2);
  return { pos, nor, uv, shade, cover, cells: cells.length, open };
}

/** loose stone in the strip the rock leaves at its foot: broken blocks, knee high where the sim walls the ground */
function scree(m, on, far, tri, H2) {
  const W = m.w, D = m.d;
  for (let j = 0; j < D; j++) for (let i = 0; i < W; i++) {
    const f = far[j * W + i]; if (!on(i, j) || f > 0.6) continue;
    if (H2(i, j, 41) > 0.86) continue;
    const x = (i + 0.5) / 2 + (H2(i, j, 42) - 0.5) * 0.24, z = (j + 0.5) / 2 + (H2(i, j, 43) - 0.5) * 0.24, s = 0.2 + 0.2 * H2(i, j, 44) * H2(i, j, 45) + (f > 0.55 ? 0.05 : 0), a0 = H2(i, j, 46) * 6.28, h = Math.max(0.33, s * (0.9 + 1.1 * H2(i, j, 47))), n = 5, lo = [], hi = [];
    // (its corners, and the edges between them, never out over a walked cell)
    const rs = Array.from({ length: n }, (_, k) => s * (0.9 + 0.55 * H2(i * 7 + k, j, 48))), at = (k, r) => { const a = a0 + (k / n) * 6.283; return [x + Math.cos(a) * r, z + Math.sin(a) * r]; };
    for (let q = 0; q < 8; q++) { let ok = true; for (let k = 0; k < n; k++) { const e = (k + 1) % n, A = at(k, rs[k] + 0.03), E = at(e, rs[e] + 0.03); for (let t = 0; t < 4; t++) if (!on(Math.floor(2 * lerp(A[0], E[0], t / 4)), Math.floor(2 * lerp(A[1], E[1], t / 4)))) { rs[k] *= 0.84; rs[e] *= 0.84; ok = false; break; } } if (ok) break; }
    for (let k = 0; k < n; k++) { const [lx, lz] = at(k, rs[k]), [tx, tz] = at(k, rs[k] * 0.62); lo.push({ x: lx, y: -0.05, z: lz, s: 0.55, c: 0 }); hi.push({ x: tx, y: h * (0.7 + 0.5 * H2(i, j * 7 + k, 49)), z: tz, s: 0.95, c: 0.35 }); }
    const c = { x, y: h * 1.08, z, s: 1, c: 0.55 };
    for (let k = 0; k < n; k++) { const b = (k + 1) % n; tri(c, hi[b], hi[k], 0); tri(hi[k], hi[b], lo[b], 0.7); tri(hi[k], lo[b], lo[k], 0.7); }
  }
}

// ── the rock's own face ─────────────────────────────────────────────────────────────────────────────────────────────
/** each rock's tones, dark to light, its seam's colour and how much of it, and how its beds lie (their thickness, texels) */
const FACES = {
  snow: { ramp: ['#2c303b', '#3a3f4b', '#4a505e', '#5e6472', '#757b88', '#8f949e'], seam: '#6b6a68', seams: 0.12, bed: 11 },
  slag: { ramp: ['#1b181b', '#262226', '#332d30', '#433a3b', '#564947', '#6b5a54'], seam: '#5e3626', seams: 0.13, bed: 9 },
  moor: { ramp: ['#3b3f3c', '#4b4f49', '#5e6158', '#74756a', '#8c8b7d', '#a5a292'], seam: '#5c6242', seams: 0.3, bed: 12 },
};
const rgb = (h) => [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16));
/**
 * a rock's texture, a square of n texels that repeats: angular plates set in beds, a dark joint between them, each lit along
 * its upper left; RGBA8, a its height
 * @param {string} kind @param {number} n
 */
export function rockPixels(kind, n = 64) {
  const F = FACES[kind] || FACES.moor, R = F.ramp.map(rgb), SEAM = rgb(F.seam), px = new Uint8Array(n * n * 4), rows = Math.round(n / F.bed), bh = n / rows, pts = [];
  for (let j = 0; j < rows; j++) { const m = 3 + Math.floor(2.4 * hash2(j, 1, 311)), o = hash2(j, 2, 312); for (let i = 0; i < m; i++) pts.push({ x: (((i + o + 0.5 * hash2(i, j, 313)) / m) % 1) * n, y: (j + 0.25 + 0.5 * hash2(i, j, 314)) * bh, t: hash2(i, j, 315), g: hash2(i, j, 316) - 0.5 }); }
  const wrap = (d) => d - n * Math.round(d / n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    let d1 = 1e9, d2 = 1e9, q = pts[0], ex = 0, ey = 0; const wob = (hash2(x >> 2, y >> 2, 317) - 0.5) * 1.6;
    for (const p of pts) { const dx = wrap(x + 0.5 - p.x), dy = wrap(y + 0.5 - p.y + dx * 0.12), d = Math.abs(dx) * 0.62 + Math.abs(dy) * 1.25 + 0.25 * Math.abs(dx + dy) + wob * 0.3; if (d < d1) { d2 = d1; d1 = d; q = p; ex = dx; ey = dy; } else if (d < d2) d2 = d; }
    const e = d2 - d1, o = (y * n + x) * 4, grain = hash2(x, y, 318), streak = hash2(x >> 1, y >> 3, 319);
    let t = 0.44 + (q.t - 0.5) * 0.34 + (-ex * 0.5 - ey) / bh * 0.2 + q.g * ex / n + (grain - 0.5) * 0.1 + (streak - 0.5) * 0.08, h = 0.55 + 0.3 * q.t + (grain - 0.5) * 0.1;
    if (e < 1.1) { t = 0.02 + 0.1 * grain; h = 0.1; } else if (e < 2.6) { t += ey < 0 || ex < -2 ? 0.15 : -0.12; h -= 0.12; }
    const c = R[Math.max(0, Math.min(R.length - 1, Math.round(t * (R.length - 1))))], sm = q.t < F.seams && e > 1.1 ? 0.55 : 0;
    for (let k = 0; k < 3; k++) px[o + k] = Math.round(c[k] + (SEAM[k] * (0.6 + 0.8 * t) - c[k]) * sm);
    px[o + 3] = Math.round(255 * clamp(h, 0, 1));
  }
  return px;
}
