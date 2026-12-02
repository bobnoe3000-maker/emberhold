// @ts-check
// others.js — other heroes in Solmere, as the renderer draws them (docs/solmere-plan.md §7, §10, step C5;
// solmere-city-proposal.md §4–§5): the rules the renderer and the UI share, kept apart from the canvas so node can test
// them (test/others.test.mjs).
//   · the bands: who of the crowd (sim world.standins) is drawn, and how, nearest the hero first: a model with its
//     shadow (the nearest few within 14 tiles), a model without, a sprite (the far band: one draw, no shadow;
//     performance option 9), or nothing (past the cap or the far edge: a dot on the minimap). A figure already in a band keeps it for a tile and a half more
//     (`keep`), so people walking at an edge don't flick between a model and a sprite.
//   · the nameplates: the nearest `plates` drawn and on screen, within `plateR` tiles.
//   · the sigil chip: one class sigil a companion (a found one double-rimmed), its size; the line heads' abbreviations.
// Pure: no DOM, no canvas; the arrays are the caller's, made once (no allocation a frame).

import { CLASSES } from '../sim/party.js';

/** the crowd's numbers (the plan §8 and §10, as measured: §13d). cap: drawn at once; models: of those, as models (the
 *  rest sprites); modelR: a model only this near; shadows: of the models, how many cast a shadow; shadow: a model's shadow
 *  only this near; far: nobody drawn past it;
 *  keep: the margin an incumbent keeps (tiles); plates, plateR: the nameplates; wave: a stand-in waves as you pass this
 *  near (the plan's reactive emote) */
export const OTHERS = Object.freeze({ cap: 20, models: 6, shadows: 4, modelR: 24, shadow: 14, far: 24, keep: 1.5, plates: 8, plateR: 14, wave: 4 });
/** a figure's band: not drawn, a sprite, a model without its shadow, a model with it */
export const BAND = Object.freeze({ none: 0, sprite: 1, model: 2, full: 3 });

/**
 * The bands for n of the crowd, nearest first. dist[i]: tiles from the hero; prev[i]: last frame's band (0 if new);
 * out[i] the band; order: the indices by distance (an incumbent's less its keep), for platesOf. Returns how many are drawn.
 * @param {number} n @param {ArrayLike<number>} dist @param {ArrayLike<number>} prev @param {Uint8Array} out
 * @param {Int32Array} order @param {Float32Array} key scratch @param {typeof OTHERS} [cfg] @returns {number}
 */
export function bandsOf(n, dist, prev, out, order, key, cfg = OTHERS) {
  for (let i = 0; i < n; i++) key[i] = dist[i] - (prev[i] >= BAND.model ? cfg.keep : prev[i] === BAND.sprite ? cfg.keep / 2 : 0);
  for (let i = 0; i < n; i++) {                       // (insertion sort: 72 at most, and no comparator made)
    let q = i; while (q > 0 && key[order[q - 1]] > key[i]) { order[q] = order[q - 1]; q--; }
    order[q] = i;
  }
  let drawn = 0, models = 0, shadows = 0;
  for (let r = 0; r < n; r++) {
    const i = order[r], d = dist[i], had = prev[i], k = (lim) => (had ? lim + cfg.keep : lim);
    if (drawn >= cfg.cap || d > k(cfg.far)) { out[i] = BAND.none; continue; }
    drawn++;
    if (models < cfg.models && d <= (had >= BAND.model ? cfg.modelR + cfg.keep : cfg.modelR)) {
      models++; out[i] = shadows < cfg.shadows && d <= (had === BAND.full ? cfg.shadow + cfg.keep : cfg.shadow) ? BAND.full : BAND.model;
      if (out[i] === BAND.full) shadows++;
    } else out[i] = BAND.sprite;
  }
  return drawn;
}

/**
 * Who gets a nameplate: the first cfg.plates in `order` that are drawn, on screen (seen[i]) and within cfg.plateR tiles.
 * out[i] 1 for a plate. Returns how many.
 * @param {number} n @param {Int32Array} order @param {ArrayLike<number>} dist @param {ArrayLike<number>} band
 * @param {ArrayLike<number>} seen @param {Uint8Array} out @param {typeof OTHERS} [cfg] @returns {number}
 */
export function platesOf(n, order, dist, band, seen, out, cfg = OTHERS) {
  let k = 0;
  for (let r = 0; r < n; r++) { const i = order[r]; out[i] = 0; if (k < cfg.plates && band[i] && seen[i] && dist[i] <= cfg.plateR) { out[i] = 1; k++; } }
  return k;
}

/** the chip's sigils (proposal §4.2 A): one a companion, at most two, in the company's order; a found one double-rimmed.
 *  None for a hero alone (no chip drawn) @param {ReadonlyArray<{ cls: string, found?: string }> | null | undefined} company
 *  @returns {{ cls: string, found: boolean }[]} */
export function chipOf(company) {
  return (company || []).slice(0, 2).map((c) => ({ cls: CLASSES[c.cls] ? c.cls : 'fighter', found: !!c.found }));
}
/** the chip's measure, CSS px (× k for the canvas): 13 px sigils, 3 apart, 4 in from its ends, 17 tall */
export const CHIP = Object.freeze({ sig: 13, gap: 3, pad: 4, h: 17 });
/** a chip's width for n sigils (0: no chip) @param {number} n @param {number} [k] */
export const chipWidth = (n, k = 1) => (n > 0 ? (CHIP.pad * 2 + n * CHIP.sig + (n - 1) * CHIP.gap) * k : 0);
/** the company as the chip's abbreviations, for a line's head (CLASSES.abbr: "FTR CLR"; '' alone)
 *  @param {ReadonlyArray<{ cls: string }> | null | undefined} company */
export const abbrOf = (company) => chipOf(company).map((c) => CLASSES[c.cls].abbr).join(' ');
/** a stand-in's line head in the Here channel: name, level and the chip's abbreviations (proposal §5.3)
 *  @param {{ name: string, level: number, company?: ReadonlyArray<{ cls: string }> }} s */
export const headOf = (s) => { const a = abbrOf(s.company); return `${s.name} ${s.level}${a ? ' · ' + a : ''}`; };

/** does a stand-in wave as you pass (the plan §8: the renderer's, seeded by the stand-in and the minute)? Once a minute at
 *  most, about a third of the minutes @param {string} id @param {number} t the sim's clock, s */
export function wavesAt(id, t) {
  let h = Math.imul(Math.floor(t / 60) | 0, 2654435761);
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return ((h >>> 0) % 1000) < 340;
}
