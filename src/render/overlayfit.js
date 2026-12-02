// @ts-check
// overlayfit.js — two rules for the overlay's text, kept apart from the canvas so node can test them (the final
// critic, docs/art-critic-pass-final.md, UI and HUD):
//   · hits fold: several blows on one target within a beat are one number that grows, not three to five stacked over a
//     boss's head and his tell ("Endgame numbers pile up"). renderer.js keeps the floaters; this says which one a new
//     hit joins and what it then reads.
//   · labels fit: names over heads and place names are kept inside the frame (clear of the notch, a party column held
//     sideways, the top bar) and pushed apart, nearest the hero first; one that can't be set clear of the others within
//     two rows is dropped ("Names at the screen's edge clip and overlap": Ashgate's Widow Pellam cut to "…ow Pellam" and
//     sat on Gunnar Slagg). Fixed boxes (a service's plaque, a door's sign: tapped, placed by their own rules) are
//     obstacles the rest give way to. Every frame lays out again into typed arrays made once: no allocation per frame.

/** how close two hits on one target come to fold (ms between them), and the longest one number gathers (ms from its
 *  first): a boss struck without a gap all fight still shows a fresh number every second or so, not a running total */
export const HIT_BEAT = 500, HIT_SPAN = 1200;

/**
 * @typedef {{ key: any, kind: string | null, x: number, y: number, w0?: number, last?: number }} Foldable
 * A live floater as the renderer keeps it: who it's over (`key`, a unit, or null when the hit couldn't be put on one), its
 * kind ('dealt', 'hurt', 'heal'; null for text that never folds), where it is, when its first and last hit landed.
 */

/** the live floater a new hit on `key` of `kind` at (x, y) folds into, or -1: the same target (or, with no target known,
 *  the same spot within half a tile) and kind, its last hit within a beat and its first within the span
 * @param {ArrayLike<Foldable>} floats @param {any} key @param {string} kind @param {number} x @param {number} y
 * @param {number} now ms @param {number} [beat] @param {number} [span] @returns {number} */
export function foldInto(floats, key, kind, x, y, now, beat = HIT_BEAT, span = HIT_SPAN) {
  for (let i = floats.length - 1; i >= 0; i--) {
    const f = floats[i];
    if (f.kind !== kind || f.last == null || f.w0 == null || now - f.last >= beat || now - f.w0 >= span) continue;
    if (key != null ? f.key === key : f.key == null && Math.abs(f.x - x) < 0.5 && Math.abs(f.y - y) < 0.5) return i;
  }
  return -1;
}

/** what a folded number reads: the sum, short (renderer.js shortNum), a heal with its '+', a crit with its '!'
 * @param {string} kind @param {number} sum @param {boolean} crit @param {(n: number) => string} short @returns {string} */
export function hitText(kind, sum, crit, short) {
  return kind === 'heal' ? '+' + short(sum) : short(sum) + (crit ? '!' : '');
}

/** the colour and size a number takes: the party's own hurt red, a heal green, damage dealt pale, gold and bigger once any
 *  blow in it was a crit (a crit on the party stays red, bigger)
 * @param {string} kind @param {boolean} crit @returns {[string, number]} */
export function hitLook(kind, crit) {
  if (kind === 'heal') return ['#8fe07a', 12];
  if (kind === 'hurt') return ['#ff6a5a', crit ? 15 : 12];
  return [crit ? '#ffd24a' : '#f2ece0', crit ? 15 : 12];
}

/**
 * A frame's labels laid out: add each (its box's centre, size and priority; lower comes first), then fit(), then read
 * cx / cy / ok. Up to `cap` labels a frame; past that, add() returns -1 and the label isn't drawn.
 * @param {number} [cap]
 */
export function createLabelFit(cap = 96) {
  const ax = new Float32Array(cap), ay = new Float32Array(cap), cx = new Float32Array(cap), cy = new Float32Array(cap);
  const w = new Float32Array(cap), h = new Float32Array(cap), pr = new Float32Array(cap), fixed = new Uint8Array(cap), ok = new Uint8Array(cap), order = new Int32Array(cap);
  /** @type {any[]} */ const ref = new Array(cap).fill(null);   // (the caller's: what each label is, kept for the frame)
  let n = 0;
  const clear = (i, cnt) => { const L = cx[i] - w[i] / 2, R = cx[i] + w[i] / 2, T = cy[i] - h[i] / 2, B = cy[i] + h[i] / 2;
    for (let q = 0; q < cnt; q++) { const j = order[q]; if (!ok[j]) continue;
      if (L < cx[j] + w[j] / 2 && R > cx[j] - w[j] / 2 && T < cy[j] + h[j] / 2 && B > cy[j] - h[j] / 2) return false; }
    return true; };
  return {
    ax, ay, cx, cy, w, h, ok, ref,
    get n() { return n; },
    reset() { for (let i = 0; i < n; i++) ref[i] = null; n = 0; },
    /** @param {number} x @param {number} y the box's centre @param {number} bw @param {number} bh @param {number} prio
     *  @param {boolean} [isFixed] stays where it is, and the rest give way to it @param {any} [r] @returns {number} */
    add(x, y, bw, bh, prio, isFixed = false, r = null) {
      if (n >= cap) return -1;
      ax[n] = cx[n] = x; ay[n] = cy[n] = y; w[n] = bw; h[n] = bh; pr[n] = prio; fixed[n] = isFixed ? 1 : 0; ok[n] = 0; ref[n] = r;
      return n++;
    },
    /** keep every label inside [left, right] × [top, bottom] whole and clear of the others: fixed ones first, then by
     *  priority (ties in the order added), each at its place or a row (`step`) up, down, two up, two down, else dropped
     * @param {number} left @param {number} right @param {number} top @param {number} bottom @param {number} step */
    fit(left, right, top, bottom, step) {
      for (let i = 0; i < n; i++) {                     // (insertion sort: a few dozen at most, and no comparator to make)
        let q = i; const fi = fixed[i], p = pr[i];
        while (q > 0) { const j = order[q - 1]; if (fixed[j] > fi || (fixed[j] === fi && pr[j] <= p)) break; order[q] = j; q--; }
        order[q] = i;
      }
      for (let q = 0; q < n; q++) {
        const i = order[q];
        if (fixed[i]) { ok[i] = 1; continue; }
        const hw = w[i] / 2, hh = h[i] / 2;
        cx[i] = right - left < w[i] ? (left + right) / 2 : Math.min(Math.max(ax[i], left + hw), right - hw);
        const y0 = Math.max(ay[i], top + hh);
        ok[i] = 0;
        for (let t = 0; t < 5; t++) {
          const y = y0 + (t === 0 ? 0 : t === 1 ? -step : t === 2 ? step : t === 3 ? -2 * step : 2 * step);
          if (y - hh < top || y + hh > bottom) continue;
          cy[i] = y;
          if (clear(i, q)) { ok[i] = 1; break; }
        }
        if (!ok[i]) cy[i] = y0;
      }
    },
  };
}
