// albedo.js — how light the ground itself is (the AAA look, a PROTOTYPE, docs/aaa-look-proposal.md): a top's mean albedo as
// it's drawn (the splat's own lift and tint in it: groundmath.js TOPS), and a level's floor's, all its walked tiles'. The
// figures stand a step over it (figures.js), and a pale floor underground asks less of its key (light.js).
import { look } from './flags.js';
import { topLook } from './groundmath.js';
import { lumOf } from './figbake.js';

const albs = new WeakMap(), floors = new WeakMap(), sq = (/** @type {number} */ v) => Math.max(0, Math.min(255, v));
/** @param {any} textures Luminati's library @param {string} name @returns {number} linear, 0..1 */
export function topAlb(textures, name) {
  let M = albs.get(textures); if (!M) albs.set(textures, (M = new Map()));
  let v = M.get(name); if (v !== undefined) return v;
  try {
    const C = textures.pixels(name).color.data, n = C.length / 4, L = look('ground') ? topLook(name) : null, T = L?.tint; v = 0;
    let ml = 0; for (let i = 0; i < n; i++) ml += (0.3 * C[i * 4] + 0.59 * C[i * 4 + 1] + 0.11 * C[i * 4 + 2]) / n; ml *= L ? L.lift : 1;
    const tl = T ? 0.3 * T[0] + 0.59 * T[1] + 0.11 * T[2] : 1, k = T ? (L.snow > 0.9 ? Math.max(ml, tl) : ml) / Math.max(1, tl) : 1;
    for (let i = 0; i < n; i++) { const c = [0, 1, 2].map((q) => { const s = C[i * 4 + q] * (L ? L.lift : 1); return sq(T ? s + (T[q] * k - s) * T[3] : s); }); v += lumOf(c[0], c[1], c[2]) / n; }
  } catch { v = 0.15; }
  M.set(name, v); return v;
}
/** a level's floor's: the mean over what's walked @param {any} tm Luminati's TileMap @returns {number} */
export function floorAlb(tm) {
  let v = floors.get(tm); if (v !== undefined) return v; let s = 0, n = 0;
  tm.forEachTile((/** @type {number} */ i, /** @type {number} */ j, /** @type {any} */ t) => { if (t.type.walkable && !t.water && t.type.top) { s += topAlb(tm.textures, t.type.top); n++; } });
  floors.set(tm, (v = n ? s / n : 0.1)); return v;
}
