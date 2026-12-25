// @ts-check
// fxlook.js — the AAA look's effects, the renderer's half (part `fx`, a PROTOTYPE: docs/aaa-look-proposal.md; ?look=fx).
// What renderer.js and hybrid.js hand the painter in place of the light plane's strokes (tools/render3d/look/fx.js draws
// them): a figure's swing by its style, a bolt's way, a blow, and the rules for the words over a fight. Pure: node checks
// it. Presentation only: read from the sim's state and events, never written back.
import { FX_STYLES } from './fx.js';

/** the skills look/fxskills.js draws whole: their own moment in the light plane (skillfx.js) and the shipped quads stand
 *  aside (test/look-fx.test.mjs holds the two lists to each other) */
export const FX_SKILLS = new Set(['firebolt', 'flare', 'frost_nova', 'arcane_ward', 'gather', 'glacial_tomb', 'blizzard', 'consecrate', 'mend', 'bless', 'turn_undead', 'judgement', 'sanctuary', 'revive',
  'cleave', 'cutting_wave', 'vault', 'earthshatter', 'whirling_blades', 'second_wind', 'backstab', 'kidney_shot', 'smoke_step', 'venom', 'fan_of_knives', 'shadowstep', 'spirit_drain', 'ancestors_breath', 'thunder_drum',
  'old_marks', 'hex', 'binding_roots', 'caltrops', 'shield_wall', 'spirit_totem']);
/** how long each of those not in renderer.js SPELL_LIFE lasts, s (its timing as skillfx.js had it) */
export const FX_LIFE = { arcane_ward: 0.95, second_wind: 1.2, backstab: 0.6, smoke_step: 1.3, venom: 0.8, spirit_drain: 0.9, ancestors_breath: 1.3, earthshatter: 1.5, whirling_blades: 5, glacial_tomb: 1.2, blizzard: 6, hex: 1.6, binding_roots: 2.6 };
/** what skillfx.js leaves on people that this look draws on the body instead */
export const FX_AURAS = ['ward', 'frozen', 'slow', 'poison'];

/** an sRGB triple (fx.js's colours) as the effects' linear one, its brightest channel 1 @param {number[]} c @returns {number[]} */
const linOf = new WeakMap();
export function linear(c) {
  let o = linOf.get(c); if (o) return o;
  const l = c.map((v) => { const s = v / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; }), m = Math.max(l[0], l[1], l[2], 1e-3);
  o = l.map((v) => Math.max(0.03, v / m)); linOf.set(c, o); return o;
}

/** a blade's own colour: its style's, some way to lamplit steel, so a ribbon is a blade's light and not a painted leaf (to a
 *  white steel, half way, a brute's red came out the pink of skin) @param {number[]} c @returns {number[]} */
const steelOf = new WeakMap(), STEEL = [1, 0.88, 0.62];
export function steeled(c) { let o = steelOf.get(c); if (!o) { const l = linear(c); o = l.map((v, i) => v + (STEEL[i] - v) * 0.3); steelOf.set(c, o); } return o; }

/**
 * a figure's swing this frame, for the ribbon its blade leaves: its kind, seconds from the blow (− before it), its wind,
 * whether it's a heavy one, its colour. From the motion's swing (motion.js a.mo) or the atlas's clip (anim.js a.atk).
 * @param {string} name the figure's atlas @param {any} a the animator's pick @param {number} gain
 * @returns {{ k: string, r: number, wind: number, heavy: boolean, col: number[], gain: number, thin: boolean } | null}
 */
export function swingOf(name, a, gain) {
  const st = /** @type {any} */ (FX_STYLES)[name], mo = a && a.mo; if (!st || !a) return null;
  let key, r, wind;
  if (mo) { if (!(mo.st >= 0)) return null; key = mo.sk; r = mo.st - mo.sT; wind = mo.sT; }
  else if (a.atk) { const c = a.atk.clip, imp = c.impact ?? Math.floor(c.len / 2); key = a.atk.key; r = a.atk.t - imp / c.fps; wind = imp / c.fps; } else return null;
  let k = st[key] || st.attack; if (key === 'third' && /Stab/.test(mo?.sc || '')) k = 'stab';
  if (!k) return null;
  const heavy = key === 'heavy';
  return { k, r, wind, heavy, col: k === 'arc' || k === 'stab' ? steeled((heavy && st.heavyCol) || st.col) : linear((heavy && st.heavyCol) || st.col), gain, thin: !!st.thin };
}

/**
 * what a boss's tell leaves as it lands (battle.js 'tellLand'), by its kind: the floor broken, fire let out over it, a lane
 * of it, wood up through it; null: nothing of this look's (a song, a hush, a pull)
 * @param {{ kind: string, r?: number, dir?: number | null, lane?: number | null }} e @returns {{ k: string, r: number, fire?: boolean, wood?: boolean, dir?: number, w?: number } | null}
 */
export function landOf(e) {
  const r = e.r || 1.5;
  if (e.kind === 'flame') return { k: 'lane', r, dir: e.dir || 0, w: e.lane || 1.5, fire: true };
  if (e.kind === 'vent' || e.kind === 'roots') return { k: 'slam', r, fire: e.kind === 'vent', wood: e.kind === 'roots' };
  return ['slam', 'stamp', 'stone', 'sweep', 'scales'].includes(e.kind) ? { k: 'slam', r } : null;
}

// ── the words over a fight ───────────────────────────────────────────────────────────────────────────────────────────
// At most FLOATS_MAX stand within FLOATS_R tiles of one another (over a boss: his tell and his face stay clear), the ones
// that matter most kept. A skill's name is said once in NAME_GAP s, and only the player's own at full size: the company's
// are small, dim and under their feet. (The party cards still say who has what ready.)
export const FLOATS_MAX = 4, FLOATS_R = 2.5, NAME_GAP = 3;
/** what a word is worth: what the player takes, a fall or a raising, a crit, a heal, a plain number, a name, a miss least
 * @param {{ kind: string | null, crit?: boolean, rank?: number, text?: string }} f */
export const rankOf = (f) => f.rank ?? (f.text === 'miss' && !f.kind ? 0 : null) ?? (f.kind === 'hurt' ? 5 : f.kind === 'heal' ? 3 : f.kind === 'dealt' ? (f.crit ? 4 : 2) : 1);
/** which of these floats to let go so no more than FLOATS_MAX stand together round (x, y), the least worth and oldest first; and
 * a miss printed over a number of the same moment, whatever their count
 * @param {{ x: number, y: number, t0: number, kind: string | null, crit?: boolean, rank?: number, text?: string }[]} floats @param {number} x @param {number} y @returns {number} an index, or −1 */
export function crowded(floats, x, y) {
  let n = 0, drop = -1, worth = Infinity, born = Infinity;
  for (let i = 0; i < floats.length; i++) {
    const f = floats[i]; if (Math.hypot(f.x - x, f.y - y) >= FLOATS_R) continue; n++;
    const w = rankOf(f); if (w < worth || (w === worth && f.t0 < born)) { worth = w; born = f.t0; drop = i; }
  }
  if (n > FLOATS_MAX) return drop;
  return floats.findIndex((m) => rankOf(m) === 0 && Math.hypot(m.x - x, m.y - y) < FLOATS_R && floats.some((f) => rankOf(f) >= 2 && Math.abs(f.t0 - m.t0) < 400 && Math.hypot(f.x - m.x, f.y - m.y) < 2));
}
