// shore.js — banks that slope into their water (the AAA look's `water` part, a PROTOTYPE, docs/aaa-look-proposal.md).
//
// A river in Luminati's terms is a trench of tiles: the ground a unit up, one row of sand half a unit up, the bed at
// nothing, each step a sheer face, so every bank was a zigzag of square slabs with a black lip. The converter marks the
// open ground's natural tiles `soft` (convert.js, src/render3d/softland.js); where soft tiles of different heights meet,
// the vertices the tile map already has are lifted onto one bent surface (groundmath.js bend) and the sheer faces between
// them are left out. The water's plane then cuts that slope along a curve, with no new mesh or draw. Quays, decks, walls
// and streets aren't soft: their faces stand as they were.
// The water spreads a tile onto its banks, under the sand, so the curve may wander either side of the tiles' edge, and the
// shore's own texture (WaterShore.js: how far the bank, how deep) is baked from the same surface.
import { bend, latticeAt, LAT, BANK_H } from './groundmath.js';

/** (a bank, or a beach's wet sand, lies at BANK_H: a slope of its own down to the water) ground that lies level whatever its neighbours do: frozen water */
const LEVEL = /^(ice_top|glass_sheet)$/;
/** @typedef {{ h: Float32Array, on: Uint8Array, flat: Float32Array, wet: Uint8Array }} Bent */

/** a level's bent ground, or null @param {any} tm Luminati's TileMap @returns {Bent | null} */
export function bentOf(tm) {
  const W = tm.width, D = tm.depth, flat = new Float32Array(W * D).fill(NaN), strand = tm.waterLevel > 0.6; let water = false;   // (strand: a dungeon's, its water a hand under its floor: each tile at its own height)
  tm.forEachTile((i, j, t) => {
    if (!t.type.soft || t.stairs || t.level > 2 || (t.level === 0 && LEVEL.test(t.type.top))) return;
    flat[j * W + i] = !strand && !t.water && !LEVEL.test(t.type.top) && (t.level === 1 || t.type.top === 'wet_sand') ? BANK_H : t.h; water ||= t.water;
  });
  // (a hole's tile: ground sunk below what lies round it that doesn't bend, a split's)
  const cut = new Uint8Array(W * D);
  tm.forEachTile((i, j, t) => { const k = j * W + i; if (flat[k] === flat[k] || t.stairs || t.water) return; for (const [a, c] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = flat[(j + c) * W + i + a]; if (i + a >= 0 && i + a < W && n > t.h + 0.05) { cut[k] = 1; break; } } });
  const b = bend(W, D, (i, j) => flat[j * W + i], (i, j) => cut[j * W + i] === 1, tm.waterLevel, (i, j) => !!tm.tileAt(i, j)?.type.sea && flat[j * W + i] === flat[j * W + i]); if (!b) return null;
  // (wet: within two tiles of water, whose waterline darkens the sand)
  const wet = new Uint8Array(W * D);
  if (water) tm.forEachTile((i, j, t) => { if (t.water && b.on[j * W + i]) for (let y = Math.max(0, j - 2); y <= Math.min(D - 1, j + 2); y++) for (let x = Math.max(0, i - 2); x <= Math.min(W - 1, i + 2); x++) wet[y * W + x] = 1; });
  return { ...b, flat, wet };
}
/** a soft tile's height at a point; its own where it isn't soft */
export function heightAt(b, tm, t, x, z) {
  const k = t.j * tm.width + t.i; if (!b.on[k]) return b.flat[k] === b.flat[k] ? b.flat[k] : t.h;
  // (held inside the tile: at its far edge the lattice's next cell may belong to a tile that doesn't bend)
  const y = latticeAt(b.h, tm.width, tm.depth, Math.max(t.i, Math.min(t.i + 1 - 1e-3, x)), Math.max(t.j, Math.min(t.j + 1 - 1e-3, z)));
  return y === y ? y : t.h;
}

/** how much of its slope a bank shows the light: all of it, those turned from a low sun were black bands (the owner: nothing darker) */
const LEAN = 0.5;
/** a tile's top on the bent ground, its lattice's vertices written by `put(x, y, z, nx, ny, nz)` */
export function bentTop(b, tm, t, put) {
  const W = tm.width, D = tm.depth, LW = LAT * W + 1, LH = LAT * D + 1, at = (i, j, y) => { const v = b.h[Math.max(0, Math.min(LH - 1, j)) * LW + Math.max(0, Math.min(LW - 1, i))]; return v === v ? v : y; };
  for (let r = 0; r <= LAT; r++) for (let c = 0; c <= LAT; c++) {
    const i = t.i * LAT + c, j = t.j * LAT + r, y = at(i, j, t.h), dx = (at(i + 1, j, y) - at(i - 1, j, y)) * LAT / 2 * LEAN, dz = (at(i, j + 1, y) - at(i, j - 1, y)) * LAT / 2 * LEAN, l = Math.hypot(dx, 1, dz);
    put(t.i + c / LAT, y, t.j + r / LAT, -dx / l, 1 / l, -dz / l);
  }
}

/** the five heights along a tile's edge `F` on the bent ground, or null where the tile isn't soft */
function edge(b, tm, t, F) {
  const k = t.j * tm.width + t.i; if (b.flat[k] !== b.flat[k]) return null;
  if (!b.on[k]) return [b.flat[k], b.flat[k], b.flat[k], b.flat[k], b.flat[k]];
  const LW = LAT * tm.width + 1, i = t.i * LAT, j = t.j * LAT;
  return Array.from({ length: 5 }, (_, s) => b.h[F.dx ? (j + s) * LW + i + (F.dx > 0 ? LAT : 0) : (j + (F.dz > 0 ? LAT : 0)) * LW + i + s]);
}
/**
 * The faces on one edge of a tile where bent ground is on either side: none between two soft tiles; against anything else
 * a face down to (or up from) the slope. Returns false where nothing bends: Luminati's own faces then.
 */
export function bentSides(b, tm, t, F) {
  const n = tm.tileAt(t.i + F.dx, t.j + F.dz), a = edge(b, tm, t, F), c = n ? edge(b, tm, n, { dx: -F.dx, dz: -F.dz }) : null;
  if (!a && !c) return false;
  if (a && c) return true;
  if (t.stairs || (n && n.stairs)) return false;
  const top = a || [t.h, t.h, t.h, t.h, t.h], foot = c || (n ? [n.h, n.h, n.h, n.h, n.h] : [tm.baseY, tm.baseY, tm.baseY, tm.baseY, tm.baseY]);
  if (top.every((v) => v === t.h) && foot.every((v) => v === (n ? n.h : tm.baseY))) return false;
  // (each quarter from the higher of its top's ends down past the lower of its foot's; then, where the top slopes, what
  // stands over the slope laid down onto it: cut level at the lower end, a sliver of the sky showed over every quarter)
  const made = new Map(), slopes = !!a && top.some((v) => v !== top[0]);
  if (slopes) tm._builder = (key, q, uv1) => { const m = Object.getPrototypeOf(tm)._builder.call(tm, key, q, uv1); if (!made.has(m)) made.set(m, m.count); return m; };
  for (let s = 0; s < 4; s++) {
    const hi = a ? Math.max(top[s], top[s + 1]) : t.h, lo = c ? Math.min(foot[s], foot[s + 1]) : foot[0];
    if (hi > lo + 1e-3) tm._emitFace(t, F, s / 4, (s + 1) / 4, lo, hi, !n, n && n.water ? n.waterSurface : null);
  }
  if (slopes) {
    delete tm._builder;
    for (const [m, from] of made) for (let v = from; v < m.count; v++) {
      const u = Math.max(0, Math.min(4, (F.dx ? m.pos[v * 3 + 2] - t.j : m.pos[v * 3] - t.i) * 4)), s = Math.min(3, Math.floor(u)), y = top[s] + (top[s + 1] - top[s]) * (u - s);
      if (m.pos[v * 3 + 1] > y) m.pos[v * 3 + 1] = y;
    }
  }
  return true;
}

/** the water spread a tile onto its bent banks (Water.js _readTiles) @param {Bent} b @param {any} water */
export function spreadWater(b, water) {
  const tm = water.tileMap, W = tm.width, D = tm.depth, add = [];
  for (const t of water.tiles) {
    if (!b.on[t.j * W + t.i]) continue;
    for (let j = Math.max(0, t.j - 1); j <= Math.min(D - 1, t.j + 1); j++) for (let i = Math.max(0, t.i - 1); i <= Math.min(W - 1, t.i + 1); i++) {
      const k = j * W + i, q = tm.tileAt(i, j); if (!q || q.water || !b.on[k] || water._surf[k] === water._surf[k]) continue;
      const s = t.j * W + t.i; add.push([k, q, water._surf[s], water._flow[s * 2], water._flow[s * 2 + 1]]); water._surf[k] = water._surf[s];
    }
  }
  for (const [k, q, , fx, fz] of add) { water._flow[k * 2] = fx * 0.5; water._flow[k * 2 + 1] = fz * 0.5; water._bed[k] = q.h; water.tiles.push(q); }
}

/**
 * The shin-deep sheet indoors (world.js buildShallows): how near each of its corners is to dry floor, smoothed over the
 * corners round it, so its edge, drawn along that, is a curve where it went round half-unit cells. In place.
 * @param {Float32Array} pos four corners a cell, x y z @param {Float32Array} edge 0 on dry floor, 1 in the water
 * @param {Float32Array} wall 1 against a wall: the pale line there, smoothed too
 */
export function softSheet(pos, edge, wall) {
  const key = (x, z) => Math.round(x * 2) * 8192 + Math.round(z * 2), at = new Map();
  for (let v = 0; v < edge.length; v++) { const k = key(pos[v * 3], pos[v * 3 + 2]); at.set(k, Math.min(edge[v], at.get(k) ?? 1)); }
  const wet = new Map(); for (let v = 0; v < wall.length; v++) { const k = key(pos[v * 3], pos[v * 3 + 2]); wet.set(k, Math.max(wall[v], wet.get(k) ?? 0)); }
  for (let v = 0; v < edge.length; v++) {
    const x = pos[v * 3], z = pos[v * 3 + 2], dry = at.get(key(x, z)) === 0; let s = 0, w = 0, q = 0, n = 0;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const e = at.get(key(x + a / 2, z + b / 2)), k = (a ? 1 : 2) * (b ? 1 : 2), u = wet.get(key(x + a / 2, z + b / 2)); if (u !== undefined) { q += u * k; n += k; } if (e === undefined && !dry) continue; s += (e || 0) * k; w += k; }
    edge[v] = Math.max(0, Math.min(1, (s / w - 0.25) / 0.75));   // (0.25: a corner on a straight edge)
    wall[v] = n ? Math.min(1, (q / n) * 1.2) : wall[v];
  }
}
