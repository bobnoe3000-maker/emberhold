// trees.js — no two crowns the same (the AAA look's `land` part, a PROTOTYPE, docs/aaa-look-proposal.md). Luminati's
// broadleaves were one round crown on one trunk, sized and never shaped: a wood was a row of the same ball. A crown is
// made of the same clumps either way, so its shape and its leaf's colour cost nothing: by where it stands, one tree grows
// tall and narrow, another low and wide, one a sallow green, one a deep one, their light the same between them.
// Asked for by land.tags.mjs (props/Trees.js buildBroadleaf); the great oaks and the season's trees keep their own.
import { look } from './flags.js';
import { hash2 } from './groundmath.js';

/** a crown's greens: sallow, as it was, blue and deep, dusty (multiplied into its leaf's tint); each about as light as the leaf */
const LEAF = [[1.12, 0.98, 0.8], [1.0, 0.95, 0.95], [0.86, 0.93, 1.16], [1.1, 0.95, 1.12]];
/**
 * a kind of tree as this one grows
 * @template {{ crown: number, flat: number, tint: number[] }} T
 * @param {T} K Luminati's kind @param {number} x @param {number} z where it stands @returns {T}
 */
export function grown(K, x, z) {
  const i = Math.round(x * 8), j = Math.round(z * 8), w = hash2(i, j, 501), c = LEAF[Math.floor(hash2(i, j, 502) * LEAF.length)], l = 0.93 + 0.14 * hash2(i, j, 503);
  const wide = 0.84 + 0.3 * w;   // (no taller than it was, or its lowest leaves hang in the way of who walks under: a narrow crown stands, a wide one lies low)
  return { ...K, crown: K.crown * wide, flat: K.flat * (1.02 - 0.5 * (wide - 0.84)) / wide, tint: K.tint.map((t, k) => t * c[k] * l) };
}
if (look('land')) Object.assign(globalThis, { __emberTree: grown });
