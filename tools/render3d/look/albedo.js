// albedo.js — how light the ground itself is (the AAA look, a PROTOTYPE, docs/aaa-look-proposal.md): a top's mean albedo as
// it's drawn (the splat's own lift and tint in it: groundmath.js TOPS), and a level's floor's, all its walked tiles'. The
// figures stand a step over it (figures.js), and a pale floor underground asks less of its key (light.js).
import { look } from './flags.js';
import { caveLook, topLook } from './groundmath.js';
import { lumOf } from './figbake.js';

const albs = new WeakMap(), floors = new WeakMap(), sq = (/** @type {number} */ v) => Math.max(0, Math.min(255, v));
const caves = new WeakMap();
/** how a level's floors look: a cave's own (a quarter or more of what's walked is broken rock), or each top's
 *  @param {any} tm Luminati's TileMap @returns {(name: string) => import('./groundmath.js').TopLook} */
export function looksOf(tm) {
  let f = caves.get(tm); if (f) return f; let c = 0, n = 0;
  tm.forEachTile((/** @type {number} */ i, /** @type {number} */ j, /** @type {any} */ t) => { if (t.type.walkable && !t.water && t.type.top) { n++; if (t.type.top === 'crag') c++; } });
  caves.set(tm, (f = c > 0.25 * n ? caveLook : topLook)); return f;
}
/** @param {any} textures Luminati's library @param {string} name @param {(name: string) => import('./groundmath.js').TopLook} [of] the level's looksOf @returns {number} linear, 0..1 */
export function topAlb(textures, name, of = topLook) {
  let B = albs.get(textures); if (!B) albs.set(textures, (B = new Map())); let M = B.get(of); if (!M) B.set(of, (M = new Map()));
  let v = M.get(name); if (v !== undefined) return v;
  try {
    const C = textures.pixels(name).color.data, n = C.length / 4, L = look('ground') ? of(name) : null, T = L?.tint; v = 0;
    let ml = 0; for (let i = 0; i < n; i++) ml += (0.3 * C[i * 4] + 0.59 * C[i * 4 + 1] + 0.11 * C[i * 4 + 2]) / n; ml *= L ? L.lift : 1;
    const tl = T ? 0.3 * T[0] + 0.59 * T[1] + 0.11 * T[2] : 1, k = T ? (L.snow > 0.9 ? Math.max(ml, tl) : ml) / Math.max(1, tl) : 1;
    for (let i = 0; i < n; i++) { const c = [0, 1, 2].map((q) => { const s = C[i * 4 + q] * (L ? L.lift : 1); return sq(T ? s + (T[q] * k - s) * T[3] : s); }); v += lumOf(c[0], c[1], c[2]) / n; }
  } catch { v = 0.15; }
  M.set(name, v); return v;
}
/** a level's floor's: the mean over what's walked @param {any} tm Luminati's TileMap @returns {number} */
export function floorAlb(tm) {
  let v = floors.get(tm); if (v !== undefined) return v; let s = 0, n = 0; const of = looksOf(tm);
  tm.forEachTile((/** @type {number} */ i, /** @type {number} */ j, /** @type {any} */ t) => { if (t.type.walkable && !t.water && t.type.top) { s += topAlb(tm.textures, t.type.top, of); n++; } });
  floors.set(tm, (v = n ? s / n : 0.1)); return v;
}
