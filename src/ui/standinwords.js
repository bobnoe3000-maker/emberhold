// @ts-check
// standinwords.js — the stand-ins' words for the UI (docs/solmere-plan.md §7, §8, step C5): content/standins.json's
// lines and its `sheet` (the inspect sheet's, the emotes' chips, the Here channel's), loaded once; and a line as said, its
// {name} filled with the stand-in it's about (the only thing ever filled in: AGENTS.md rule 5). The sim says who and
// which (standinSays { id, line, about }); the words are content's. sayText is pure (test/others.test.mjs).

import { rosterOf } from '../sim/standins.js';

/** a line's text as said: its {name} the roster name of the one it's about ('' for an unknown line)
 * @param {ReadonlyMap<string, string>} lines line id → text @param {{ line: string, about?: string | null }} say */
export function sayText(lines, say) {
  const t = lines.get(say.line); if (!t) return '';
  const R = say.about ? rosterOf(say.about) : null;
  return t.includes('{name}') ? t.replace(/\{name\}/g, R ? R.name : 'someone') : t;
}

/** @type {Promise<{ lines: Map<string, string>, sheet: any } | null> | null} */
let words = null;
/** content/standins.json, once: { lines: id → text, sheet } (null if it can't be read) */
export function loadStandinWords() {
  return (words ||= fetch('./content/standins.json').then((r) => r.json()).then((d) => ({ lines: new Map(d.lines.map((/** @type {any} */ l) => [l.id, l.text])), sheet: d.sheet })).catch(() => null));
}
