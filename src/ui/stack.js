// @ts-check
// stack.js — the band over the party cards (the owner, 2026-12-07: "The continue next room overlaps the step out button.
// Make sure no dialogue or buttons overlap"). Several pieces stand there, each placed by its own module on its own frame
// loop: the chat dock's page dots (chatdock.js), the service bar (townmenu.js), the tracked quest (journal.js), Step out
// (stepout.js), the Bowl's pace (bowl.js) and the walk chip (compass.js). Each used to reckon its height from the cards
// alone, plus whichever neighbours its author knew of, so the walk chip stood on Step out in a fight and three of them
// covered the dots. Now each asks clearOf for its bottom: never under the cards (its own base), and above every piece
// shown below it that shares any of its columns. The order below is fixed (each lists only the pieces before it), so
// nothing chases anything else; a piece off to one side keeps its place.
//   the dots → the service bar (hubBar) → the tracked quest (questTrack) → Step out (stepOut), the Bowl's pace (boutSpeed)
//   → the walk chip (walkChip)
// The browser suite's overlap sweep holds it (test/browser/run.mjs: the band over the cards overlaps nothing).

export const GAP = 6;
/** @param {Element} e */
const shown = (e) => { for (let a = /** @type {Element | null} */ (e); a && a !== document.body; a = a.parentElement) { const c = getComputedStyle(a); if (c.display === 'none' || c.visibility === 'hidden') return false; } return true; };
/** the pieces below a piece of the band, by id, in the order above */
export const UNDER = {
  hubBar: ['dockDots'],
  questTrack: ['dockDots', 'hubBar'],
  stepOut: ['dockDots', 'hubBar', 'questTrack'],
  boutSpeed: ['dockDots', 'hubBar', 'questTrack'],
  walkChip: ['dockDots', 'hubBar', 'questTrack', 'stepOut', 'boutSpeed'],
};
/**
 * the bottom (CSS px up from the window's foot) at which `el` stands clear of each shown piece in `under` that shares
 * any of its columns, and never lower than `base`
 * @param {HTMLElement} el @param {number} base @param {string[]} under the ids of the pieces it must stand above
 */
export function clearOf(el, base, under) {
  const r = el.getBoundingClientRect(), vh = window.innerHeight; let b = base;
  if (r.width < 1) return Math.round(b);                      // (not laid out yet: placed on its next frame)
  for (const id of under) {
    const o = document.getElementById(id); if (!o || o === el || !shown(o)) continue;
    const q = o.getBoundingClientRect(); if (q.width < 1 || q.height < 1) continue;
    if (q.right <= r.left + 1 || q.left >= r.right - 1) continue;   // to one side: no matter how high
    b = Math.max(b, vh - q.top + GAP);
  }
  return Math.round(b);
}
