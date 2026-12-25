// @ts-check
// landing.js — where a skill Luminati draws stands (renderer.js spellEvent, spellsNow; world.js placeSpells). A cast is
// told at the wind-up and again as it lands, and the foe it's at walks in between: a Firebolt's flames stood where he'd
// been aimed at, some two tiles from the blast that struck him (the AAA evaluation, 2026-12-24), as did a Frost Nova's
// ice, a Mend's pillar and a Kidney Shot's crack. The sim's landing event says where its blow fell, for every skill: one
// laid on ground (Caltrops, Blizzard, Consecrate, Gather) gives the point it was cast at; a lane (Cutting Wave, Fan of
// Knives) is aimed again as it lands. Flare and Judgement strike a moment after they land, on the foe wherever he's got
// to (battle.js A.delay): their mark goes with him till then. Presentation only: read from the sim, never written.
import { SKILLS } from '../sim/skills.js';

/** the skills whose blow comes after the landing, on the foe where it then stands: id → s (skills.js `delay`) */
export const AFTER = Object.freeze(Object.fromEntries(['flare', 'judgement'].map((id) => [id, Object.values(SKILLS).flat().find((A) => A.id === id)?.delay || 0])));

/** a cast's event with its landing's: the landing's place (kept as lx, ly while a mark moves), the cast's wind-up @param {any} cast @param {any} land */
export const landed = (cast, land) => ({ ...land, wind: cast.wind, lx: land.tx, ly: land.ty });

/** where a delayed blow's mark is now: on its foe till it strikes, then where it struck (battle.js flare: its foe fallen,
 *  the nearest within twice its reach of where it was laid; none, there). null: nothing to move (another skill, or it has
 *  struck and stays) @param {{ e: any, struck?: boolean }} S @param {number | null} L s since it landed
 *  @param {any[]} foes @param {number} a the frame's share of a tick @returns {{ x: number, y: number } | null} */
export function markAt(S, L, foes, a) {
  const e = S.e, D = AFTER[e.id];
  if (!D || L == null || S.struck) return null;
  const up = (/** @type {any} */ o) => !!o && !o.dead && o.hp > 0;
  let T = foes.find((o) => o.id === e.tid);
  if (L >= D) S.struck = true;
  if (!up(T)) {
    if (L < D || e.id !== 'flare') return null;                 // (fallen before the blow: the mark waits where he fell)
    const x0 = e.lx ?? e.tx, y0 = e.ly ?? e.ty; let best = 2 * (e.r || 0); T = null;
    for (const o of foes) { const d = Math.hypot(o.x - x0, o.y - y0); if (up(o) && !(o.spawn > 0) && d < best) { best = d; T = o; } }
    if (!T) return { x: x0, y: y0 };
  }
  return { x: T.px === undefined ? T.x : T.px + (T.x - T.px) * a, y: T.py === undefined ? T.y : T.py + (T.y - T.py) * a };
}
