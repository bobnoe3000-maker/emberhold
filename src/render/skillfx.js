// @ts-check
// skillfx.js — each class skill's own effect (docs/combat-fx.md; the owner, 2026-11-07: "Unique effects for each spell
// and skill. AAA quality"). Before, a skill was its name floating up and the class's ordinary swing or cast: Bless,
// Hex, Arcane Ward, Shield Wall and Smoke Step drew nothing, Frost Nova and Turn Undead were a screen shake.
//
// Drawn as light into the emissive plane with fx.js's primitives (AGENTS.md: effects reuse the primitives, no new
// passes), so both renderers show them: Emberlit lights its window with them, Luminati lays the plane over its world.
//
// Two halves:
//   · moments: the sim's 'skill' event (battle.js skillEv: a cast and where it lands, caster, target, those reached)
//     starts a timed effect, drawn each frame from its age; caster and target are followed by id while they move;
//   · auras: what a skill leaves on someone for its duration, read off the sim's state every frame (a Shield Wall, a
//     Smoke Step, Bless, Ancestors' Breath, an Arcane Ward, a Hex, Venom, Spirit Drain's stacks, Frost Nova's chill).
//
// Each class has its colour language, each skill its shape and timing (anticipation, impact, decay):
//   fighter — warm steel and amber: Cleave a crescent swept round the blade; Shield Wall a war-cry ring and the lines
//             of the foes it turns, a shield of light, a ring of plates at the feet; Second Wind a whirl of wind rising.
//   rogue   — verdant, and a crimson cut: Backstab a shadow's streak and a crossed slash; Smoke Step a ring of smoke
//             thrown out, wisps about them after; Venom a green splash, bubbles rising off the poisoned.
//   mage    — arcane blue, fire and frost: Firebolt a roaring head with embers and an explosion that scorches the
//             floor; Frost Nova thrown onto a knot of foes, a ring of frost running out there and ice spikes standing up
//             along it, rime on the chilled;
//             Arcane Ward runes drawn in and a dome of light while it holds.
//   cleric  — gold (Mend's light green, the owner's): Mend a beam from above and a mark rising; Bless a rune circle and halos settling; Turn Undead a
//             sunburst, its rays running out over the floor, the dead it reaches flaring.
//   shaman  — spirit teal, hex green and violet: Spirit Drain a tether drawing motes from the foe, its stacks circling
//             them; Ancestors' Breath a breath going out over the party and leaves spiralling up them; Hex a sigil drawn
//             on the floor under the knot, a mark under each hexed foe.
// The fight's other moments, in the same way (the boss pass, docs/combat-fx.md): a ward breaking, a level gained, and each
// boss's mechanic (battle.js bossMech: the Quartermaster issuing, Garrow's call, the Stranger kindling, Skarn's drum, the
// Choir raising a singer, the Abbess's bells, the Toadking's stamp); and what holds through a boss fight, read off its
// state: the Standard's line, Teague's lit cage mending him, Garrow's men shielding him, the Choir's singing.
// Presentation only: it reads the sim, never writes it. Math.random is fine here (not in the sim); each moment's
// scatter comes from its own small hash so a replayed frame draws the same.
import { LINE_R } from '../sim/battle.js';

/** screen px per tile of world radius: a world circle is an ellipse of these semi-axes (iso.js HW, HH: 8, 4, × √2) */
const EX = 11.31, EY = 5.66;
const TAU = Math.PI * 2;
// saturated on purpose, as fx.js's: bloom and the tonemap wash light toward white
const C = {
  cleave: [255, 190, 100], cleaveHot: [255, 236, 190], wall: [255, 210, 130], taunt: [255, 84, 56], wind: [110, 255, 120], windHot: [200, 255, 190],
  stab: [255, 52, 84], shadow: [110, 255, 165], smoke: [196, 186, 240], venom: [150, 255, 50],
  fire: [255, 116, 28], fireHot: [255, 214, 130], ember: [220, 60, 18], frost: [140, 210, 255], frostHot: [230, 248, 255], ward: [110, 150, 255], wardHot: [190, 215, 255],
  mend: [255, 230, 150], mendG: [110, 255, 140], bless: [255, 210, 110], turn: [255, 246, 210], drain: [110, 240, 210], breath: [140, 255, 190], hex: [160, 255, 70], hexV: [190, 110, 255],
  // (the boss pass) each boss in the colours fx.js gives his weapon, a level's gold
  lvl: [255, 214, 120], lvlHot: [255, 246, 214], issue: [235, 196, 130], issueHot: [255, 238, 196], call: [255, 92, 70], callHot: [255, 196, 168],
  kindle: [255, 128, 34], kindleHot: [255, 214, 140], drum: [255, 170, 90], dust: [200, 168, 120], sing: [130, 225, 235], singHot: [214, 248, 255],
  bell: [170, 205, 255], bellHot: [226, 238, 255], mud: [214, 170, 96], line: [236, 214, 150], cage: [190, 150, 255], cageHot: [236, 220, 255],
  // (the Reach's, docs/art-critic-pass-reach-fx.md) the Weighmaster's brass; Oruth's forge, his work white-hot, a spoiled
  // piece's dull smoke (light can't darken: the smoke as the forge's last glow catches it); the Stoker's slag
  brass: [240, 196, 100], brassHot: [255, 240, 196], forge: [255, 120, 30], forgeHot: [255, 222, 150], soot: [140, 112, 92], slag: [255, 104, 24], slagHot: [255, 214, 130],
  // a foe's warning: Luminati's enemy marker (its rim 2.6, 0.34, 0.12), and white as the blow lands
  warn: [255, 70, 28], warnHot: [255, 236, 214],
  // the proposed statuses: the stun's stars, a root's green, a knocked-down figure's dust
  stun: [255, 236, 150], root: [130, 230, 90],
  // (v1.154, Highmarch; docs/art-critic-pass-palace.md) a tower shield's glance, white steel; the Champion's wall in his
  // laurel's gilt and the shields' steel; Lucan's song a pale gold, never the warnings' red (nothing lands where it goes)
  // (Hollin Ford Barn, v1.167) the Reeve's Clerk's tally: the tithe-lamp's amber, a ledger's ink-brass
  tally: [255, 176, 70], tallyHot: [255, 232, 180],
  // (H3) the crater's glass, violet-white, and the Ember's light in it
  glass: [190, 160, 255], glassHot: [240, 232, 255],
  // (H4, the Praetory) the guard-lamp's light, the Soulcracks' violet-white it burns (the Praetorians' masks are lit with it:
  // the story's), and the Legate's order in the old harness's gilt
  lamp: [196, 172, 255], lampHot: [244, 238, 255], attn: [255, 200, 110], attnHot: [255, 240, 200],
  // (T6, the Ember Pit) the vessel's fire, the Ember's orange-gold; Lucan's voice, the verse, a clear silver-white; the
  // souls' violet-white as they go free; the cold the flame leaves behind it
  vessel: [255, 128, 40], vesselHot: [255, 226, 160], verse: [214, 226, 255], verseHot: [255, 255, 255], soul: [196, 176, 255], soulHot: [244, 238, 255], cold: [176, 200, 230],
  // (the Pilgrims' Stair, H2) the cornice's snow catching the cold sun, its spindrift; the Redhand's red turned friendly
  snow: [200, 232, 255], snowHot: [246, 252, 255], redhand: [255, 110, 80],
  // (the rest of the Greenwood: the wood's green for the Warden's roots, the great lamp's gold for the Tithe-Reeve's cages)
  rootHot: [210, 255, 170], bark: [120, 90, 50], tithe: [255, 206, 110], titheHot: [255, 244, 210],
  glance: [214, 226, 255], glanceHot: [255, 250, 236], gilt: [255, 206, 110], steel: [190, 210, 240], song: [255, 222, 150], songHot: [255, 246, 220],
};
/** how long each moment lasts, s */
const LIFE = { shield_wall: 0.95, second_wind: 1.2, backstab: 0.6, smoke_step: 1.3, venom: 0.8, firebolt: 1.3,
  arcane_ward: 0.95, spirit_drain: 0.8, ancestors_breath: 1.3, hex: 1.4 };
const RAIL0 = 58, RAIL_STEP = 9;   // (the Tally-House's great frame: its first rail over the foot and the step between rails, native px: boss_beads)
/** the fight's other moments: a foe's warning, a ward breaking, a level gained, each boss's mechanic (a warning's life is
 *  its own: to the blow or the shot's landing, and a flash) */
const MORE = { warn: 0.6, ward_break: 0.7, level_up: 1.8, boss_issue: 1.3, boss_call: 1.1, boss_kindle: 1.4, boss_swarm: 1.2, boss_vespers: 1.3, boss_bells: 1.6, boss_mud: 0.8,
  // (the Reach's: Oruth at his anvil for the event's own t (battle.js ANVIL_T), a wight re-armed, a piece spoiled; the
  // Weighmaster weighing, his pan landing; the Stoker's slag venting)
  boss_forge: 4, boss_arm: 1.3, boss_spoil: 1.5, boss_scales: 0.9, boss_pan: 0.8, boss_vent: 0.7,
  // (Highmarch's, v1.154: a tower shield's glance; the Champion's wall called; Lucan's song begun, broken, sung out; his
  // sitting down)
  glance: 0.26, boss_wall: 1.2, boss_sing: 1.1, boss_song_broken: 0.9, boss_song_sung: 1.5, boss_spared: 2.6,
  // (Hollin Ford Barn, v1.167: the Reeve's Clerk's mark told on a member (its wind), then held on them (its t), struck off
  // early by 'bossMark' ended; a tallyman's weight's small mark on the one it struck, for its secs)
  boss_mark_told: 1.5, boss_mark: 6, tally_mark: 4,
  // (the rest of the Greenwood, §4c–§4d: the Tally's bead told and moved, the Green Warden's roots told and taken, the
  // Tithe-Reeve's cage opened)
  boss_beads_told: 1.5, boss_beads: 1.0, boss_roots_told: 1.6, boss_roots: 1.1, boss_cage: 1.3,
  // (H2, the Pilgrims' Stair: the rearguard's cornice told (its wind) and going over the drop; the snow kicked up round one
  // knocked down off it; a Redhand crossbow turning to the company's side on the Bell Ledge)
  boss_cornice_told: 2, boss_cornice: 1.4, knock_dust: 1.0, ally_join: 1.2,
  // (H3, the Soulcracks' Choir: the glass cracking on a statue the Glass Prior wakes (its wind), and the pilgrim stepping out)
  boss_choir_told: 1.5, boss_choir: 1.3,
  // (H4, the Praetory: a fallen Praetorian's lamp-light gathering (its wind, 4 s) and his standing; the chain told and the
  // lamp landing; a guard's share of a blow; the lamp broken and each of the guard lying down; the Glass Legate's ground
  // told and held (its hold))
  boss_standing_told: 4, boss_standing: 0.9, boss_lamp_told: 1.5, boss_lamp: 1.2, boss_share: 0.4, boss_lamp_broken: 1.6, guard_lie: 1.6,
  boss_attention_told: 1.5, boss_attention: 4.3, praetor_step: 1.1,
  // (T6, the Ember Pit: a rank told at its doorway (its wind); a rank walking into the fire; the vessel's flare (its 10 s); the
  // Kindler walking in last; Lucan's verse begun, broken; the flame out; the vessel broken; one of the faithful freed)
  boss_ranks_told: 1.5, boss_fed: 1.4, boss_flare: 10, boss_kindler_in: 2.2, boss_verse_start: 1.2, boss_verse_broken: 1.0, boss_verse_done: 2.6, boss_vessel_broken: 2.4, rite_freed: 1.8 };
/** a blast stays where it went off: it's not carried off by the foe it struck (Luminati's flames stand there too:
 *  landing.js), as a mark or a wound is */
const BURNS_THERE = new Set(['firebolt']);
/** the most glances drawn at once (a line of tower shields turns a blow every few frames: the oldest goes) */
const GLANCE_MAX = 6;
export const FIGHT_MOMENTS = Object.freeze(Object.keys(MORE));
/** the tiers' moments (GDD §5.1 v1.55, docs/skill-trees-proposal.md: the owner reviewed them on the page), life s */
const PROPOSED = { earthshatter: 1.0, whirling_blades: 5, glacial_tomb: 0.9, blizzard: 6, binding_roots: 0.7 };
export const PROPOSED_MOMENTS = Object.freeze(Object.keys(PROPOSED));
/** the skills Luminati draws in its own looks (tools/render3d/world.js placeSpells; renderer.js hands it their state):
 *  the owner's review, 2026-11-08 (Frost Nova's ice, Turn Undead's, Mend's and Bless's holy light, Cleave's blades) and
 *  the tiers' looks he chose, skill by skill ("Tier Looks", tools/capture/tiers.mjs, final 2026-11-09). Their Emberlit
 *  moments went with Emberlit's painting (docs/luminati-only-cleanup.md step 4). (Firebolt and Shield Wall are drawn in
 *  both: their moments stay, with Luminati's pieces beside them.) */
export const LUM_LOOKS = Object.freeze(['frost_nova', 'turn_undead', 'mend', 'bless', 'cleave',
  'vault', 'cutting_wave', 'kidney_shot', 'fan_of_knives', 'shadowstep', 'caltrops', 'flare', 'gather', 'sanctuary', 'consecrate', 'revive', 'judgement', 'old_marks', 'thunder_drum', 'spirit_totem']);
/** the holds on foes Luminati draws (a stun's or a knockdown's stars); a freeze's shell and a root's grip are drawn here */
export const LUM_HOLDS = Object.freeze(['stun']);
/** the skills with a moment of their own here (for checks: with LUM_LOOKS, every class skill has one) */
export const SKILL_MOMENTS = Object.freeze([...Object.keys(LIFE), ...Object.keys(PROPOSED)]);
/** Oruth's hammer at his anvil (boss_forge): the first blow this far into his work, then one every `every` s. The
 *  renderer lights the room on the same beat and Luminati throws its sparks (renderer.js forgeBeat) */
export const FORGE_BEAT = Object.freeze({ first: 0.35, every: 0.6 });
/** where his work is from where he stands (tiles): a step toward the camera, in front of him, never behind him */
export const FORGE_AT = Object.freeze({ dx: 0.7, dy: 0.5 });
/** a heavy blow's warning ring, tiles (Emberlit's, and Luminati's from it: hybrid.js) */
export const WARN_R = Object.freeze({ heavy: 1.4, boss: 1.7 });
/** a cornice's stretch where none was handed: four tiles along x at the moment's place (H2) @param {any} e */
const spanAt = (e) => ({ x0: e.x - 2, y0: e.y, x1: e.x + 2, y1: e.y + 1 });
/** the Legate's marked ground where none was handed: a band eight tiles by four round the moment's place (H4) @param {any} e */
const groundAt = (e) => ({ x0: e.x - 4, y0: e.y - 2, x1: e.x + 4, y1: e.y + 2 });
const ease = (u) => 1 - (1 - u) * (1 - u), clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
/** a small deterministic scatter: the k-th number of a moment */
const rnd = (seed, k) => { const x = Math.sin(seed * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };

/**
 * @param {{ depth: Function, mark: Function, flush: Function, disc: Function, seg: Function, star: Function }} P fx.js primitives
 * @param {{ skip?: string[] }} [o] skip: what's carried that another drew (the AAA look's fx: fxlook.js FX_AURAS)
 */
export function createSkillFX(P, { skip = [] } = {}) {
  const { depth, mark, disc, seg, star } = P;
  // (the light's strength: at fx.js's own gain the first pass read as dotted outlines beside the weapons' arcs)
  // (the boss pass: a boss's moment and what holds through his fight are drawn in a melee, the party over them; at the
  // skills' strength they read in the art review and were lost in a real fight: tools/capture/bosses.mjs)
  const BOOST = 1.7, BOSS = 1.6; let gainK = 1;
  const flush = (col, g = 1) => P.flush(col, g * BOOST * gainK);
  /** @type {{ e: any, t0: number, seed: number, lock?: any }[]} */
  const live = [];
  let n = 0;
  // ── shapes, on the screen (the iso ground's 2:1 built in) ───────────────────────────────────────────────────────
  // q: a point { sx, sy, h, key }; under the figures (the floor) or over them
  const under = (q) => depth(q.key - 0.25, q.sy, q.h), over = (q, k = 0.6) => depth(q.key + k, q.sy, q.h);
  /** a ring on the floor of world radius R tiles, lifted `lift` px, from angle a0 to a1 */
  /** an ellipse's length, px (Ramanujan's), for stepping a stroke a pixel at a time: a ring stepped more coarsely read dotted */
  const perim = (rx, ry) => Math.PI * (3 * (rx + ry) - Math.sqrt((3 * rx + ry) * (rx + 3 * ry)));
  function ring(q, R, a, w = 1.5, lift = 0, a0 = 0, a1 = TAU) {
    if (a <= 0.01 || R <= 0) return;
    const m = Math.max(12, Math.ceil(perim(R * EX, R * EY) * (a1 - a0) / TAU * 1.1));
    for (let i = 0; i <= m; i++) { const t = a0 + (a1 - a0) * (i / m); disc(q.sx + Math.cos(t) * R * EX, q.sy - lift + Math.sin(t) * R * EY, w, a, 1); }
  }
  /** a soft filled ellipse on the floor (a glow, a mist), brightest at its middle */
  function pool(q, R, a, lift = 0, p = 1.6) {
    if (a <= 0.01) return;
    const rx = R * EX, ry = R * EY;
    for (let dy = -Math.ceil(ry); dy <= ry; dy++) for (let dx = -Math.ceil(rx); dx <= rx; dx++) { const e = (dx * dx) / (rx * rx) + (dy * dy) / (ry * ry); if (e < 1) mark(q.sx + dx, q.sy - lift + dy, a * Math.pow(1 - e, p)); }
  }
  /** a point on the floor ellipse round q at angle t, radius R tiles, lifted */
  const on = (q, R, t, lift = 0) => [q.sx + Math.cos(t) * R * EX, q.sy - lift + Math.sin(t) * R * EY];
  /** a vertical column of light standing on (x, y), h tall, w half-wide, brightest at the foot */
  function column(x, y, h, w, a) { for (let yy = 0; yy < h; yy++) { const f = yy / h, ww = w * (1 - f * 0.4), aa = a * Math.pow(1 - f, 0.7); for (let xx = -Math.ceil(ww); xx <= ww; xx++) mark(x + xx, y - yy, aa * Math.max(0, 1 - Math.abs(xx) / (ww + 0.5))); } }
  /** an ellipse standing up (a dome, a shield's outline): centre, semi-axes in px, from angle a0 to a1 */
  function oval(x, y, rx, ry, a, w = 1.2, a0 = 0, a1 = TAU) { const m = Math.max(12, Math.ceil(perim(rx, ry) * (a1 - a0) / TAU * 1.1)); for (let i = 0; i <= m; i++) { const t = a0 + (a1 - a0) * (i / m); disc(x + Math.cos(t) * rx, y + Math.sin(t) * ry, w, a, 1); } }

  // ── where the people in it stand now (followed by id while they move), else where they were ───────────────────
  /** @param {Map<string, any>} at @param {boolean} foe @param {any} id @param {number} x @param {number} y @param {Function} proj */
  const find = (at, foe, id, x, y, proj) => (id != null && at.get((foe ? 'e' : 'p') + id)) || proj(x, y);

  // ── the moments ───────────────────────────────────────────────────────────────────────────────────────────────
  // each draws from t (s since it began), k (1 → 0 over its life), Cq/Tq (caster, target), R (those reached)
  const MOMENT = {
    // the war cry: a red ring thrown out over the floor, a line from each foe it turns, then a shield of light standing
    // before the fighter
    shield_wall(ctx) {
      const { t, Cq, foes } = ctx;
      if (ctx.at === 'cast') {
        const u = clamp01(t / 0.4); if (u >= 1) return;
        under(Cq); ring(Cq, 0.4 + 2.9 * ease(u), 1.1 * (1 - u), 1.6); ring(Cq, 0.2 + 2.2 * ease(u), 0.5 * (1 - u), 1); flush(C.taunt);
        over(Cq, 0.3);
        for (const f of foes) { const d = Math.hypot((f.sx - Cq.sx) / EX, (f.sy - Cq.sy) / EY); if (d > 4.2) continue; const g = 0.75 * (1 - u) * (1 - d / 4.2);
          for (let s = 0; s < 3; s++) { const a = clamp01(u * 3 - s * 0.5); const x0 = f.sx + (Cq.sx - f.sx) * a, y0 = f.sy - 26 + (Cq.sy - f.sy) * a; disc(x0, y0, 1.8, g, 1); }
          seg(f.sx, f.sy - 26, Cq.sx, Cq.sy - 26, g * 0.15, g * 0.5); }
        flush(C.taunt);
        return;
      }
      const rise = clamp01(t / 0.16), k = t < 0.55 ? 1 : 1 - (t - 0.55) / 0.4, x = Cq.sx, y = Cq.sy - 6 - 22 * rise;
      over(Cq, 0.7);
      for (let yy = -16; yy <= 16; yy++) { const half = 11 * Math.sqrt(1 - Math.pow(Math.max(0, yy - 4) / 13, 2)); disc(x - half, y + yy, 1.1, 1.2 * k * rise, 1); disc(x + half, y + yy, 1.1, 1.2 * k * rise, 1); }   // the shield's rim
      for (let yy = -16; yy <= 4; yy += 4) seg(x - 9, y + yy, x + 9, y + yy, 0.18 * k * rise, 0.18 * k * rise);   // its face
      seg(x, y - 16, x, y + 16, 0.6 * k, 0.2 * k); star(x, y - 16, 6, k * rise);
      flush(C.wall, 1.05);
    },
    // a whirl of wind rising round the fighter, three strands, and a ring at the feet
    second_wind(ctx) {
      const { t, k, Cq } = ctx; if (ctx.at !== 'land') return;
      over(Cq, 0.3);
      for (let s = 0; s < 3; s++) for (let j = 0; j < 14; j++) {
        const u = j / 13, hgt = u * 54 * clamp01(t / 0.35 + 0.2), ang = t * 9 + s * 2.094 + u * 5.5, r = 11 * (1 - u * 0.35);
        disc(Cq.sx + Math.cos(ang) * r, Cq.sy - hgt + Math.sin(ang) * r * 0.4, 2, 1.25 * k * (1 - u * 0.6) * (Math.sin(ang) > 0 ? 1 : 0.55), 1);
      }
      flush(C.wind, 1.5);
      over(Cq, 0.2); column(Cq.sx, Cq.sy, 58 * clamp01(t / 0.3 + 0.2), 6, 0.55 * k); if (t < 0.3) star(Cq.sx, Cq.sy - 30, 10, 1.1 * (1 - t / 0.3)); flush(C.windHot, 1.2);   // (the owner, 2026-11-08: "brighter green lights")
      under(Cq); ring(Cq, 0.3 + 1.1 * ease(clamp01(t / 0.5)), 1.2 * k, 1.6); pool(Cq, 0.8, 0.55 * k); flush(C.wind, 1.4);
    },
    // a shadow's streak from where the rogue stood, then two cuts crossing on the target, crimson; a crit a star
    backstab(ctx) {
      const { t, Cq, Tq, e } = ctx; if (ctx.at !== 'land') return;
      if (t < 0.25) { over(Tq, 0.2); seg(Cq.sx, Cq.sy - 20, Tq.sx, Tq.sy - 22, 0, 0.95 * (1 - t / 0.25), 1.3); flush(C.shadow, 1.4); }   // (the owner, 2026-11-08: "brighter")
      const x = Tq.sx, y = Tq.sy - 24, k = t < 0.12 ? 1 : 1 - (t - 0.12) / 0.48;
      const s1 = clamp01(t / 0.05), s2 = clamp01((t - 0.04) / 0.05);
      over(Tq, 0.9);
      seg(x - 10, y - 10, x - 10 + 20 * s1, y - 10 + 20 * s1, 1.5 * k, 1.5 * k, 1.3);
      if (s2 > 0) seg(x + 10, y - 10, x + 10 - 20 * s2, y - 10 + 20 * s2, 1.5 * k, 1.5 * k, 1.3);
      if (e.crit) star(x, y, 11 + 7 * (1 - k), 1.6 * k);
      flush(C.stab, 1.7);
      if (t < 0.2) { over(Tq, 0.95); disc(x, y, 6 + 6 * (t / 0.2), 0.9 * (1 - t / 0.2), 1.2); flush(C.stab, 1.3); }
    },
    // smoke thrown out in a ring at the feet, billowing and rising, pale lilac in the dark
    smoke_step(ctx) {
      const { t, k, Cq, seed } = ctx; if (ctx.at !== 'land') return;
      over(Cq, 0.5);
      for (let i = 0; i < 16; i++) { const ang = (i / 16) * TAU + rnd(seed, i) * 0.4, u = ease(clamp01(t / 0.6)), R = 0.3 + 1.2 * u * (0.7 + 0.3 * rnd(seed, i + 30));
        const [x, y] = on(Cq, R, ang, 4 + 14 * u * rnd(seed, i + 60)); disc(x, y, 4.5 + 6 * u, 0.5 * k, 2); }
      for (let i = 0; i < 5; i++) { const ang = t * 3 + i * 1.26; disc(Cq.sx + Math.cos(ang) * 8, Cq.sy - 20 - t * 14 + Math.sin(ang) * 6, 1.8, 1.1 * k, 1); }
      flush(C.smoke, 1.4);   // (the owner, 2026-11-08: "brighter"; and the smoke stays for the buff: the aura)
    },
    // a green splash off the struck: drops thrown out and falling, a ring of it at their feet
    venom(ctx) {
      const { t, k, Tq, seed } = ctx; if (ctx.at !== 'land') return;
      over(Tq, 0.7);
      for (let i = 0; i < 12; i++) { const a = rnd(seed, i) * TAU, sp = 26 + 30 * rnd(seed, i + 9), x = Tq.sx + Math.cos(a) * sp * t, y = Tq.sy - 22 + Math.sin(a) * sp * 0.5 * t - 40 * t + 110 * t * t;
        disc(x, y, 1.3, k * 1.1, 1); }
      star(Tq.sx, Tq.sy - 22, 6 * k + 2, 0.9 * k);
      flush(C.venom); under(Tq); ring(Tq, 0.25 + 0.6 * ease(clamp01(t / 0.4)), 0.8 * k, 1.2); flush(C.venom);
    },
    // where the firebolt lands, an explosion (the owner, 2026-11-08: "The mage fireball needs more explosion fx on hit"),
    // staged as a blast reads: a white core flash; the fireball billowing out and cooling white → orange → red as it
    // grows; a fast shock ring and a slower one over the floor; flame tongues standing up round its edge; burning debris
    // flung out on arcs, trailing, bouncing once; smoke-light going up; the floor left glowing and cooling. (The renderer
    // adds the light it throws on the room, and a harder jolt: renderer.js blasts.)
    firebolt(ctx) {
      const { t, k, Tq, seed } = ctx; if (ctx.at !== 'land') return;
      const X = Tq.sx, Y = Tq.sy - 18;
      // the core: white, gone in a tenth of a second
      if (t < 0.12) { const f = 1 - t / 0.12; over(Tq, 0.9); disc(X, Y, 9 + 10 * (1 - f), 1.8 * f, 0.9); star(X, Y, 22 + 8 * (1 - f), 1.5 * f); flush(C.fireHot, 1.2); }
      // the fireball: lobes round a growing middle, hot inside and cooling outward and with age
      const b = clamp01(t / 0.42); if (b < 1) {
        const R = 6 + 16 * ease(b), fade = 1 - b;
        over(Tq, 0.8); disc(X, Y - 4 * b, R * 0.55, 1.4 * fade * fade, 1.2); flush(b < 0.3 ? C.fireHot : C.fire, 1.15);
        over(Tq, 0.75);
        for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + rnd(seed, i + 50) * 0.7, rr = R * (0.45 + 0.35 * rnd(seed, i + 60)); disc(X + Math.cos(a) * rr, Y - 4 * b + Math.sin(a) * rr * 0.75 - 6 * b * rnd(seed, i + 70), R * (0.32 + 0.12 * rnd(seed, i + 80)), 0.9 * fade, 1.5); }
        flush(b < 0.5 ? C.fire : C.ember, 1.05);
      }
      // the shock: a fast bright ring over the floor, then a slower, wider one
      under(Tq); { const u = clamp01(t / 0.2); if (u < 1) ring(Tq, 0.3 + 2.2 * ease(u), 1.5 * (1 - u), 2); const v = clamp01((t - 0.06) / 0.5); if (v > 0 && v < 1) ring(Tq, 0.3 + 1.6 * ease(v), 0.8 * (1 - v), 1.4); } flush(C.fireHot);
      // flame tongues round the blast's edge, licking up and dying down
      if (t > 0.05 && t < 0.8) { const g = clamp01((t - 0.05) / 0.1) * (1 - clamp01((t - 0.35) / 0.45)); over(Tq, 0.6);
        for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU + rnd(seed, i + 90) * 0.5, [x, y] = on(Tq, 0.9 + 0.4 * rnd(seed, i + 91), a), h = (10 + 14 * rnd(seed, i + 92)) * g * (0.75 + 0.25 * Math.sin(t * 30 + i * 2));
          for (let j = 0; j <= 7; j++) { const v = j / 7; disc(x + Math.sin(t * 22 + i + v * 5) * 2 * v, y - v * h, 1.5 * (1 - v * 0.6), 1.1 * g * (1 - v * 0.7), 1); } }
        flush(C.fire, 1.05); }
      // burning debris: out on arcs, a trail behind each, a bounce where it meets the floor
      over(Tq, 0.7);
      for (let i = 0; i < 26; i++) {
        const a = rnd(seed, i) * TAU, sp = 50 + 90 * rnd(seed, i + 7), life = 0.55 + 0.5 * rnd(seed, i + 3); if (t > life) continue;
        const vx = Math.cos(a) * sp, vy = Math.sin(a) * sp * 0.5 - 80 - 50 * rnd(seed, i + 11), g = 340, f = 1 - t / life;
        const pos = (tt) => { let y = Y + vy * tt + 0.5 * g * tt * tt; const floor = Tq.sy + Math.sin(a) * sp * 0.5 * tt * 0.4; if (y > floor) y = floor - (y - floor) * 0.3; return [X + vx * tt, y]; };
        const [x1, y1] = pos(t), [x0, y0] = pos(Math.max(0, t - 0.05)); seg(x0, y0, x1, y1, 0.2 * f, 1.2 * f, i % 4 ? 0 : 0.5);
      }
      flush(C.fire, 1.1);
      // smoke-light going up off it
      for (let i = 0; i < 8; i++) { const v = clamp01((t - 0.12 - i * 0.04) / 0.9); if (v <= 0 || v >= 1) continue; disc(X + Math.sin(i * 2.1 + t * 3) * (4 + 6 * v), Y - 8 - v * 46, 3 + 4 * v, 0.32 * (1 - v), 1.6); }
      flush(C.ember, 0.9);
      // the floor: a scorch glowing and cooling
      under(Tq); pool(Tq, 1.1, 0.75 * k * k, 0, 1.3); ring(Tq, 0.95, 0.5 * k, 1.4); flush(t < 0.4 ? C.fire : C.ember);
    },
    // runes drawn in round the ally, then the dome closes over them with a flash (the dome itself is the aura)
    arcane_ward(ctx) {
      const { t, k, Tq } = ctx; if (ctx.at !== 'land') return;
      over(Tq, 0.8);
      // (the owner, 2026-11-08: "Brighter": bigger runes and their trails, a heavier dome, a flash and a ring underfoot)
      if (t < 0.35) { const u = t / 0.35; for (let i = 0; i < 6; i++) { const a = i * 1.047 + t * 6, r = 24 - 13 * u; disc(Tq.sx + Math.cos(a) * r, Tq.sy - 22 + Math.sin(a) * r * 0.55, 2.4, 1.5, 1.2); seg(Tq.sx + Math.cos(a) * r, Tq.sy - 22 + Math.sin(a) * r * 0.55, Tq.sx + Math.cos(a + 0.5) * r, Tq.sy - 22 + Math.sin(a + 0.5) * r * 0.55, 1.1, 0.2, 0.8); } }
      else { const u = (t - 0.35) / 0.6; oval(Tq.sx, Tq.sy - 22, 13 + 4 * (1 - u), 21 + 4 * (1 - u), 1.7 * (1 - u), 1.8); if (u < 0.3) star(Tq.sx, Tq.sy - 30, 14, 1.5 * (1 - u / 0.3)); }
      flush(C.wardHot, 1.5);
      under(Tq); ring(Tq, 0.5 + 0.3 * ease(clamp01(t / 0.4)), 1.1 * k * (1 - clamp01((t - 0.5) / 0.45)), 1.5); pool(Tq, 0.55, 0.45 * k); flush(C.ward, 1.4);
    },
    // the tether: motes drawn along a wavering line from the foe to the shaman, the line itself faint
    spirit_drain(ctx) {
      const { t, k, Cq, Tq } = ctx; if (ctx.at !== 'land') return;
      const x0 = Tq.sx, y0 = Tq.sy - 24, x1 = Cq.sx, y1 = Cq.sy - 26, dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
      over(Tq, 0.3);
      for (let i = 0; i <= 40; i++) { const u = i / 40, w = Math.sin(u * Math.PI * 3 - t * 18) * 4 * Math.sin(u * Math.PI); disc(x0 + dx * u + nx * w, y0 + dy * u + ny * w, 0.9, 0.8 * k, 1); }
      for (let i = 0; i < 9; i++) { const u = (t * 1.8 + i / 9) % 1, w = Math.sin(u * Math.PI * 3 - t * 18) * 4 * Math.sin(u * Math.PI); disc(x0 + dx * u + nx * w, y0 + dy * u + ny * w, 2.3, 1.5 * k, 1); }
      star(x0, y0, 8, 1.2 * k); star(x1, y1, 6, 0.9 * k);
      flush(C.drain, 1.5);   // (the owner, 2026-11-08: "brighter fx")
    },
    // a breath going out over the floor from the shaman, and leaves of spirit-light spiralling up each of the party
    ancestors_breath(ctx) {
      const { t, k, Cq, R } = ctx; if (ctx.at !== 'land') return;
      under(Cq); const u = ease(clamp01(t / 0.45)); if (u < 1) { ring(Cq, 0.3 + 2.8 * u, 1.3 * (1 - u), 2); ring(Cq, 0.2 + 2.2 * u, 0.7 * (1 - u), 1.3); } flush(C.breath, 1.4);   // (the owner, 2026-11-08: "brighter lighting")
      for (const q of R) { under(q); pool(q, 0.7, 0.5 * k); flush(C.breath, 1.2); over(q, 0.5);
        for (let i = 0; i < 10; i++) { const v = clamp01(t * 1.1 - i * 0.05), a = v * 9 + i * 0.8; if (v <= 0 || v >= 1) continue;
          disc(q.sx + Math.cos(a) * 10 * (1 - v * 0.3), q.sy - 4 - v * 50 + Math.sin(a) * 3.5, 2, k * (1 - v) * 1.5, 1); }
        flush(C.breath, 1.5); }
    },
    // a sigil drawn on the floor under the knot: two rings and a five-pointed star, stroke by stroke; a violet line out
    // to each foe it takes
    hex(ctx) {
      const { t, k, Tq, R } = ctx; if (ctx.at !== 'land') return;
      const draw = clamp01(t / 0.35), RR = 2.1;   // (the owner, 2026-11-08: "Bigger FX": 1.35 → 2.1 tiles, heavier strokes)
      under(Tq);
      ring(Tq, RR, 1.2 * k, 1.7, 0, -Math.PI / 2, -Math.PI / 2 + TAU * draw); ring(Tq, RR * 0.82, 0.8 * k, 1.3, 0, Math.PI / 2, Math.PI / 2 + TAU * draw);
      const pts = []; for (let i = 0; i < 5; i++) pts.push(on(Tq, RR * 0.82, -Math.PI / 2 + i * TAU / 5));
      for (let i = 0; i < 5; i++) { const s = clamp01(draw * 5 - i); if (s <= 0) break; const a = pts[(i * 2) % 5], b = pts[(i * 2 + 2) % 5]; seg(a[0], a[1], a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s, 1.2 * k, 1.2 * k, 0.8); }
      flush(C.hex, 1.4);
      under(Tq); pool(Tq, 1.1, 0.6 * k); flush(C.hexV, 1.2);
      if (t > 0.2 && t < 0.9) { over(Tq, 0.2); const g = 1.0 * (1 - (t - 0.2) / 0.7); for (const q of R) { seg(Tq.sx, Tq.sy, q.sx, q.sy - 4, g, g * 0.4, 0.8); star(q.sx, q.sy - 24, 6, g); } flush(C.hexV, 1.3); }
    },

    // FIGHTER · Earthshatter: the slam cracks the floor out from him, a shock ring; then a ring of stone spikes thrown up, crumbling
    earthshatter(ctx) {
      const { t, k, Cq, seed } = ctx; if (ctx.at !== 'land') return;
      const u = ease(clamp01(t / 0.22)), RR = 3;
      under(Cq); for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU + rnd(seed, i) * 0.4; let [x, y] = on(Cq, 0.3, a); const n = 6; for (let j = 1; j <= n; j++) { const [x2, y2] = on(Cq, 0.3 + (RR - 0.3) * u * (j / n), a + (rnd(seed, i * 7 + j) - 0.5) * 0.35); seg(x, y, x2, y2, 1.1 * k, 1.1 * k, 0.5); x = x2; y = y2; } } flush(C.mud, 1.4);
      under(Cq); { const v = clamp01(t / 0.3); if (v < 1) ring(Cq, 0.4 + (RR + 0.4) * ease(v), 1.4 * (1 - v), 2.2); } pool(Cq, 1.2, 0.5 * k); flush(C.wall, 1.3);
      const s = clamp01((t - 0.14) / 0.12), fall = clamp01((t - 0.55) / 0.35); if (s > 0) { over(Cq, 0.3);
        for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU + rnd(seed, i + 40) * 0.3, r0 = 1.4 + 2.2 * rnd(seed, i + 50), [x, y] = on(Cq, r0, a), h = (8 + 9 * rnd(seed, i + 60)) * s * (1 - fall); if (h < 1) continue; seg(x - 2, y, x, y - h, 0.9, 1.3, 0.7); seg(x + 2, y, x, y - h, 0.6, 1.0); } flush(C.dust, 1.5);
        if (fall > 0) { for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU + rnd(seed, i + 40) * 0.3, [x, y] = on(Cq, 1.4 + 2.2 * rnd(seed, i + 50), a); disc(x + (rnd(seed, i + 70) - 0.5) * 8 * fall, y - 4 + 10 * fall * fall, 1.6, 0.8 * (1 - fall), 1); } flush(C.dust); } }
    },
    // FIGHTER · Whirling Blades: three blades of light circle him while it lasts, a cut flashing round them every 0.6 s
    whirling_blades(ctx) {
      const { t, Cq } = ctx; if (ctx.at !== 'land') return;
      const life = 5, f = Math.min(1, t / 0.2) * Math.min(1, (life - t) / 0.4); if (f <= 0) return;
      over(Cq, 0.5);
      for (let b = 0; b < 3; b++) { const a = t * 4.2 + b * TAU / 3; for (let j = 0; j < 9; j++) { const aa = a - j * 0.08, g = f * (1 - j / 9), [x, y] = on(Cq, 1.7, aa, 18); const [x2, y2] = on(Cq, 0.95, aa, 15); seg(x2, y2, x, y, 0.8 * g, 1.6 * g, j ? 0.4 : 1.4); }
        const [hx, hy] = on(Cq, 1.7, a, 18); star(hx, hy, 6, 1.2 * f); }
      flush(C.cleaveHot, 1.6);
      under(Cq); ring(Cq, 1.6, 0.35 * f, 1.4); const p = (t % 0.6) / 0.6; if (p < 0.35) ring(Cq, 1.2 + 1.0 * p / 0.35, 1.2 * f * (1 - p / 0.35), 2); flush(C.cleave, 1.4);
    },
    // MAGE · Glacial Tomb: the frost glyph drawn under the knot, then ice stands up round each foe in it (the freeze: the aura)
    glacial_tomb(ctx) {
      const { t, k, Tq, R } = ctx; if (ctx.at !== 'land') return;
      const RR = 2.4, d = clamp01(t / 0.3);
      under(Tq); ring(Tq, RR, 1.0 * k, 1.5, 0, 0, TAU * d); ring(Tq, RR * 0.7, 0.7 * k, 1.1, 0, 0, TAU * d); for (let i = 0; i < 6; i++) { const a = i * TAU / 6, [x1, y1] = on(Tq, RR * d, a); seg(Tq.sx, Tq.sy, x1, y1, 0.9 * k, 0.4 * k, 0.4); const [bx, by] = on(Tq, RR * 0.55 * d, a); const [b1x, b1y] = on(Tq, RR * 0.75 * d, a + 0.25), [b2x, b2y] = on(Tq, RR * 0.75 * d, a - 0.25); seg(bx, by, b1x, b1y, 0.7 * k, 0.4 * k); seg(bx, by, b2x, b2y, 0.7 * k, 0.4 * k); } flush(C.frost, 1.3);
      const s = clamp01((t - 0.25) / 0.15); if (s > 0) { over(Tq, 0.3); for (const q of R) { for (let i = 0; i < 5; i++) { const a = i * TAU / 5 + 0.3, [x, y] = on(q, 0.45, a), h = (24 + 10 * (i % 2)) * s; seg(x - 2, y, x, y - h, 0.8 * k, 1.3 * k, 0.8); seg(x + 2, y, x, y - h, 0.5 * k, 1.0 * k); } if (t < 0.6) star(q.sx, q.sy - 30, 9, 1.3 * (1 - (t - 0.25) / 0.35)); } flush(C.frostHot, 1.3); }
    },
    // MAGE · Blizzard: a storm settles on the knot while it lasts: snow driven round in circles, a cold mist, its edge on the floor
    blizzard(ctx) {
      const { t, Tq, seed } = ctx; if (ctx.at !== 'land') return;
      const life = 6, f = Math.min(1, t / 0.4) * Math.min(1, (life - t) / 0.6), RR = 1.5; if (f <= 0) return;
      under(Tq); ring(Tq, RR, 0.7 * f, 1.3); pool(Tq, RR, 0.3 * f, 0, 0.8); flush(C.frost, 1.2);
      over(Tq, 0.5); for (let i = 0; i < 34; i++) { const a = rnd(seed, i) * TAU + t * (2.2 + rnd(seed, i + 5)), r = RR * Math.sqrt(rnd(seed, i + 9)), hh = ((t * (30 + 20 * rnd(seed, i + 13)) + rnd(seed, i + 17) * 50) % 50); const [x, y] = on(Tq, r, a, 50 - hh); disc(x, y, 1.2, 0.9 * f, 1); if (i % 4 === 0) seg(x, y, x - 4, y - 1, 0.6 * f, 0); } flush(C.frostHot, 1.2);
    },
    // SHAMAN · Binding Roots: green roots wind up out of the floor round each foe in the knot (the root itself: the aura)
    binding_roots(ctx) {
      const { t, k, Tq, R, seed } = ctx; if (ctx.at !== 'land') return;
      const u = ease(clamp01(t / 0.35));
      under(Tq); ring(Tq, 1.25 * u, 0.8 * k, 1.3); flush(C.hex, 1.2);
      over(Tq, 0.3); for (const q of R) for (let i = 0; i < 5; i++) { const a = i * TAU / 5 + rnd(seed, i) * 0.6, [x, y] = on(q, 0.42, a); let px = x, py = y; const h = 26 * u; for (let j = 1; j <= 6; j++) { const v = j / 6, nx = x + Math.sin(v * 7 + i + t * 3) * 4 * v, ny = y - h * v; seg(px, py, nx, ny, 1.1 * k, 1.1 * k * (1 - v * 0.5), 0.6); px = nx; py = ny; } } flush(C.hex, 1.4);
    },

    // ── the fight's other moments ─────────────────────────────────────────────────────────────────────────────────
    // a foe's warning ('windup', battle.js attack: the telegraph grammar, docs/combat-fx.md), Luminati's markers drawn in
    // our light. A heavy blow (an elite's, a boss's): a ring on the floor under the one it's meant for, its fill running
    // out to the rim as the blow comes, the rim going white as it lands. A shot: a lane on the floor from the shooter to
    // its mark, filling toward the mark until the shot lands; it follows both until the release, then its start holds
    // (locked: its edges flash) while the end stays on the mark, as the bolt does. A light shot's lane is thinner and
    // fainter, so a room of archers doesn't paint the floor; a light blow has none (Luminati marks nothing that small).
    warn(ctx) {
      const { t, Cq, Tq, e, mem } = ctx, wind = e.wind || 0.38, T = wind + (e.fly || 0), hit = t >= T, out = hit ? 1 - (t - T) / 0.16 : 1;
      if (out <= 0) return;
      const p = clamp01(t / T), g = e.heavy ? 1 : 0.62;
      if (!e.bolt) {
        const RR = e.boss ? WARN_R.boss : WARN_R.heavy, f = RR * ease(p);   // (wider than the feet's rings: at 0.95 a melee's figures hid it)
        under(Tq); pool(Tq, f, (0.24 + 0.36 * p) * out, 0, 0.45); ring(Tq, f, 0.7 * out, 1.2); flush(C.warn);
        under(Tq); ring(Tq, RR, (0.6 + 0.5 * p) * out, 1.8); flush(hit ? C.warnHot : C.warn, hit ? 1.5 : 1.1);
        return;
      }
      if (t >= wind && !mem.lock) mem.lock = { sx: Cq.sx, sy: Cq.sy, h: Cq.h, key: Cq.key };
      const A = mem.lock || Cq, B = Tq, dx = B.sx - A.sx, dy = B.sy - A.sy;
      const wl = Math.hypot(dx / EX, dy / EY); if (wl < 0.3) return;
      const hw = (e.heavy ? 0.3 : 0.2), nx = (-dy / EY / wl) * hw * EX, ny = (dx / EX / wl) * hw * EY, w = Math.max(1, Math.hypot(nx, ny) - 0.5);
      const lock = mem.lock && t - wind < 0.09, N = 8;
      for (let i = 0; i < N; i++) {                              // in pieces, each at its own depth along the floor
        const u0 = i / N, u1 = (i + 1) / N, x0 = A.sx + dx * u0, y0 = A.sy + dy * u0, x1 = A.sx + dx * u1, y1 = A.sy + dy * u1;
        depth(A.key + (B.key - A.key) * (u0 + u1) / 2 - 0.25, A.sy + dy * (u0 + u1) / 2, A.h + (B.h - A.h) * (u0 + u1) / 2);
        if (u0 < p) { const s = Math.min(1, (p - u0) * N), a = (0.14 + 0.3 * p) * g * out; seg(x0, y0, x0 + (x1 - x0) * s, y0 + (y1 - y0) * s, a, a, w); }
        flush(C.warn);
        seg(x0 + nx, y0 + ny, x1 + nx, y1 + ny, 0.5 * g * out); seg(x0 - nx, y0 - ny, x1 - nx, y1 - ny, 0.5 * g * out);
        flush(lock || hit ? C.warnHot : C.warn, lock ? 1.3 : 1);
      }
      if (p < 1) { const hx = A.sx + dx * p, hy = A.sy + dy * p; depth(A.key + (B.key - A.key) * p - 0.2, hy, A.h); disc(hx, hy, 2.2, 0.9 * g, 1); flush(C.warnHot); }   // the fill's front
      under(B); ring(B, e.heavy ? 0.6 : 0.42, (hit ? 1.2 : 0.35 + 0.4 * p) * g * out, 1.2); flush(hit ? C.warnHot : C.warn);   // the mark, white as it lands
    },
    // a ward spent (battle.js 'wardBreak'): the dome flashes and shatters, its shards thrown out and falling, a ring at
    // the feet (it went out with nothing before: docs/combat-fx.md's notes)
    ward_break(ctx) {
      const { t, k, Tq, seed } = ctx;
      over(Tq, 0.8);
      if (t < 0.12) { const f = 1 - t / 0.12; oval(Tq.sx, Tq.sy - 22, 13 + 3 * (1 - f), 21 + 3 * (1 - f), 1.4 * f, 1.3); star(Tq.sx, Tq.sy - 30, 11, 1.3 * f); }
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * TAU + rnd(seed, i) * 0.35, sp = 42 + 46 * rnd(seed, i + 5), x0 = Tq.sx + Math.cos(a) * 13, y0 = Tq.sy - 22 + Math.sin(a) * 21;
        const x = x0 + Math.cos(a) * sp * t, y = y0 + Math.sin(a) * sp * 0.6 * t + 130 * t * t, sp2 = 1.2 + rnd(seed, i + 9), tw = Math.abs(Math.sin(t * 22 * sp2 + i));
        seg(x, y, x - Math.cos(a + 1.3) * 4, y - Math.sin(a + 1.3) * 4, (0.6 + 0.6 * tw) * k, 0.3 * k, 0.5);
      }
      flush(C.wardHot, 1.1);
      under(Tq); ring(Tq, 0.45 + 0.9 * ease(clamp01(t / 0.3)), 0.8 * k, 1.3); flush(C.ward);
    },
    // a level gained ('levelUp'): a column of gold going up from the feet, two rings out over the floor, motes spiralling
    // up the column and a star breaking over the head (it was a banner and a sound)
    level_up(ctx) {
      const { t, k, Tq } = ctx, up = clamp01(t / 0.25), hold = t < 0.25 ? 1 : 1 - (t - 0.25) / 1.55;
      over(Tq, 0.4); column(Tq.sx, Tq.sy, 86 * up, 4.5, 1.3 * hold); flush(C.lvl);
      under(Tq); for (const d of [0, 0.35]) { const u = clamp01((t - d) / 0.65); if (u > 0 && u < 1) ring(Tq, 0.3 + 1.4 * ease(u), 1.1 * (1 - u), 1.6); } pool(Tq, 0.7, 0.5 * k); flush(C.lvl);
      over(Tq, 0.7);
      for (let i = 0; i < 14; i++) { const v = clamp01(t * 0.9 - i * 0.04); if (v <= 0 || v >= 1) continue; const a = v * 10 + (i * TAU) / 14; disc(Tq.sx + Math.cos(a) * 12 * (1 - v * 0.5), Tq.sy - 6 - v * 72 + Math.sin(a) * 4, 1.5, 1.1 * (1 - v), 1); }
      if (t > 0.22 && t < 0.72) { const f = 1 - (t - 0.22) / 0.5; star(Tq.sx, Tq.sy - 64, 4 + 12 * f, 1.3 * f); }
      flush(C.lvlHot);
    },
    // the Quartermaster issues ('bossIssue'): a brass streak from him to the most broken of his ranks, three blades of
    // light closing on the man, a rack-light standing over him and a ring at his feet: he stands up whole
    boss_issue(ctx) {
      const { t, k, Cq, Tq } = ctx;
      if (t < 0.3 && Math.hypot(Cq.sx - Tq.sx, Cq.sy - Tq.sy) > 6) {
        const f = 1 - t / 0.3, u = clamp01(t / 0.18); over(Tq, 0.3);
        seg(Cq.sx, Cq.sy - 32, Cq.sx + (Tq.sx - Cq.sx) * u, Cq.sy - 32 + (Tq.sy - 26 - (Cq.sy - 32)) * u, 0.2 * f, 1.0 * f, 0.8); star(Cq.sx, Cq.sy - 32, 6, 0.9 * f); flush(C.issueHot);
      }
      const s = clamp01((t - 0.15) / 0.2); if (s <= 0) return;
      over(Tq, 0.6);
      for (let i = 0; i < 3; i++) { const a = -Math.PI / 2 + (i - 1) * 1.15, r = 28 * (1 - s), x = Tq.sx + Math.cos(a) * r, y = Tq.sy - 26 + Math.sin(a) * r * 0.8; seg(x, y, x + Math.cos(a) * 9, y + Math.sin(a) * 7, 1.1 * k, 0.2 * k, 0.6); }
      if (s >= 1 && t < 0.62) star(Tq.sx, Tq.sy - 26, 11, 1.3 * (1 - (t - 0.35) / 0.27));
      flush(C.issueHot);
      over(Tq, 0.4); column(Tq.sx, Tq.sy, 50 * s, 3, 0.95 * k); flush(C.issue);
      under(Tq); ring(Tq, 0.3 + 0.8 * ease(s), 0.95 * k, 1.4); pool(Tq, 0.5, 0.45 * k); flush(C.issue);
    },
    // Garrow calls his men ('bossCall'): the call thrown out in red rings from him, a line to each man, and each one
    // standing in a red flash at his post
    boss_call(ctx) {
      const { t, k, Cq, R } = ctx;
      under(Cq); for (const d of [0, 0.18]) { const u = clamp01((t - d) / 0.5); if (u > 0 && u < 1) ring(Cq, 0.4 + 2.4 * ease(u), 1.2 * (1 - u), 1.6); } flush(C.call);
      if (t < 0.45) { over(Cq, 0.5); star(Cq.sx, Cq.sy - 40, 9, 1.2 * (1 - t / 0.45)); flush(C.callHot); }
      for (const q of R) {
        const s = clamp01((t - 0.12) / 0.2); if (s <= 0) continue;
        over(q, 0.3); if (t < 0.6) seg(Cq.sx, Cq.sy - 30, q.sx, q.sy - 24, 0.5 * (1 - t / 0.6), 0.15 * (1 - t / 0.6), 0.5);
        column(q.sx, q.sy, 40 * s, 3, 0.9 * k); flush(C.call);
        under(q); ring(q, 0.25 + 0.6 * ease(s), 1.0 * k, 1.3); flush(C.callHot);
      }
    },
    // the Stranger kindles ('bossKindle'): a streak of fire from him to where the last of them fell, and a minion
    // kindled there: a ring of fire on the floor, flames standing up, cinders going up the column
    boss_kindle(ctx) {
      const { t, k, Cq, Tq, seed } = ctx;
      if (t < 0.3 && Math.hypot(Cq.sx - Tq.sx, Cq.sy - Tq.sy) > 6) { const f = 1 - t / 0.3, u = clamp01(t / 0.2); over(Tq, 0.3); seg(Cq.sx, Cq.sy - 34, Cq.sx + (Tq.sx - Cq.sx) * u, Cq.sy - 34 + (Tq.sy - 6 - (Cq.sy - 34)) * u, 0.2 * f, 1.1 * f, 0.9); flush(C.kindleHot); }
      const s = clamp01((t - 0.15) / 0.3); if (s <= 0) return;
      under(Tq); ring(Tq, 0.7 * ease(s), 1.1 * k, 1.6); pool(Tq, 0.75 * s, 0.55 * k); flush(C.kindle);
      over(Tq, 0.5);
      for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU + rnd(seed, i) * 0.6, [x, y] = on(Tq, 0.55 * s, a), h = (10 + 12 * rnd(seed, i + 3)) * s * (0.7 + 0.3 * Math.sin(t * 20 + i)); for (let j = 0; j <= 6; j++) { const v = j / 6; disc(x + Math.sin(t * 16 + i + v * 4) * 1.5, y - v * h, 1.2, 0.9 * k * (1 - v * 0.8), 1); } }
      flush(C.kindle, 1.05);
      for (let i = 0; i < 10; i++) { const v = (t * 0.9 + i / 10) % 1; disc(Tq.sx + Math.sin(i * 2.4 + t * 5) * 7 * (1 - v), Tq.sy - 4 - v * 56 * s, 1.3, 1.1 * k * (1 - v), 1); }
      flush(C.kindleHot);
    },
    // Skarn drums ('bossSwarm'): three beats thrown out over the floor from him, and dust going up where the goblins come
    // out of the tunnels
    boss_swarm(ctx) {
      const { t, k, Cq, R, seed } = ctx;
      under(Cq); for (const d of [0, 0.28, 0.56]) { const u = clamp01((t - d) / 0.42); if (u > 0 && u < 1) ring(Cq, 0.4 + 2.2 * ease(u), 1.15 * (1 - u), 1.7); } flush(C.drum);
      over(Cq, 0.5); for (const d of [0, 0.28, 0.56]) { const u = (t - d) / 0.16; if (u > 0 && u < 1) star(Cq.sx, Cq.sy - 44, 8, 1.1 * (1 - u)); } flush(C.drum);
      for (const q of R) {
        const s = clamp01((t - 0.25) / 0.6); if (s <= 0 || s >= 1) continue;
        over(q, 0.3); for (let i = 0; i < 9; i++) { const a = rnd(seed, i) * TAU, r = (0.3 + 0.7 * s) * (0.6 + 0.4 * rnd(seed, i + 4)), [x, y] = on(q, r, a, 6 + 18 * s * rnd(seed, i + 8)); disc(x, y, 3 + 3 * s, 0.32 * (1 - s), 2.2); }
        flush(C.dust);
      }
      void k;
    },
    // the Choir raises another singer ('bossVespers'): a pale column where she stands up out of the stalls, a ring, and
    // a thread of song from the Choir to her
    boss_vespers(ctx) {
      const { t, k, Cq, Tq } = ctx, s = clamp01(t / 0.3);
      if (t < 0.7 && Math.hypot(Cq.sx - Tq.sx, Cq.sy - Tq.sy) > 6) { over(Tq, 0.2); const g = 0.5 * (1 - t / 0.7), dx = Tq.sx - Cq.sx, dy = Tq.sy - Cq.sy;
        for (let i = 0; i <= 36; i++) { const u = i / 36, w = Math.sin(u * Math.PI * 4 - t * 14) * 3; mark(Cq.sx + dx * u - dy / 60 * w, Cq.sy - 30 + dy * u + dx / 60 * w - 6 * Math.sin(u * Math.PI), g); } flush(C.sing); }
      over(Tq, 0.4); column(Tq.sx, Tq.sy, 70 * s, 3.5, 1.1 * k); flush(C.sing);
      under(Tq); ring(Tq, 0.3 + 0.9 * ease(s), 1.0 * k, 1.4); pool(Tq, 0.55, 0.45 * k); flush(C.singHot);
    },
    // the Abbess's bell ('bossFlood'): a bell's shape flashing over her, and its toll in three pale rings going out over
    // the floor (the water comes in after it)
    boss_bells(ctx) {
      const { t, k, Cq } = ctx;
      if (t < 0.5) { const f = 1 - t / 0.5, sw = Math.sin(t * 26) * 3 * f; over(Cq, 0.6); oval(Cq.sx + sw, Cq.sy - 58, 7, 8, 1.1 * f, 1, Math.PI, TAU); seg(Cq.sx - 8 + sw, Cq.sy - 58, Cq.sx + 8 + sw, Cq.sy - 58, 1.1 * f, 1.1 * f); star(Cq.sx + sw, Cq.sy - 52, 8, 1.2 * f); flush(C.bellHot); }
      under(Cq); for (const d of [0, 0.25, 0.5]) { const u = clamp01((t - d) / 1.0); if (u > 0 && u < 1) ring(Cq, 0.5 + 4.5 * ease(u), 1.05 * (1 - u), 1.5); } flush(C.bell);
      void k;
    },
    // the Toadking stamps ('bossMud'): a ring off his foot, and one welling up under each of the party where the mud comes
    boss_mud(ctx) {
      const { t, k, Cq, R } = ctx;
      under(Cq); { const u = ease(clamp01(t / 0.35)); ring(Cq, 0.4 + 1.8 * u, 1.1 * (1 - u), 1.8); } flush(C.mud);
      for (const q of R) { const u = ease(clamp01((t - 0.1) / 0.5)); if (u <= 0) continue; under(q); ring(q, 0.4 + 1.2 * u, 0.8 * k, 1.3); flush(C.mud); }
    },

    // ── the Reach's (docs/art-critic-pass-reach-fx.md) ───────────────────────────────────────────────────────────────
    // Oruth at his anvil ('bossForge', for its t): the forge's glow on the floor where he works and up his front, the anvil
    // drawn in its heat (its face, horn, heel and waist), the piece on it white-hot and cooling between blows; a blow every
    // FORGE_BEAT.every s, a flash and a spray of sparks thrown up off the face, falling; heat going up off it. Followed while
    // he works, and ended early when the work is (renderer.js 'bossAnvil'). Luminati lights the room and throws sparks of
    // its own on the same beat (renderer.js forgeBeat).
    boss_forge(ctx) {
      const { t, Cq, seed, e } = ctx, life = e.life || MORE.boss_forge, g = clamp01(t / 0.3) * clamp01((life - t) / 0.3);
      if (g <= 0) return;
      const A = anvilOf(Cq), ax = A.sx, ay = A.sy, fy = ay - 11;              // (fy: the anvil's face, a knee high)
      const n = t < FORGE_BEAT.first ? -1 : Math.floor((t - FORGE_BEAT.first) / FORGE_BEAT.every), since = n < 0 ? 9 : t - FORGE_BEAT.first - n * FORGE_BEAT.every;
      const heat = 0.5 + 0.5 * Math.exp(-since * 4), flick = 0.9 + 0.1 * Math.sin(t * 23 + seed);
      under(A); pool(A, 1.15, 0.5 * g * heat * flick, 0, 1.1); ring(A, 0.75, 0.35 * g * heat, 1.2); flush(C.forge, 1.1);
      over(Cq, 0.35); disc(Cq.sx + 3, Cq.sy - 26, 15, 0.22 * g * heat, 1.8); flush(C.forge);   // his front, lit by his work
      over(A, 0.2);
      seg(ax - 8, fy, ax + 6, fy, 0.75 * g, 0.75 * g, 0.7); seg(ax + 6, fy, ax + 12, fy + 2, 0.6 * g, 0.15 * g, 0.4);   // its face and horn
      seg(ax - 9, fy + 1, ax - 7, fy + 3, 0.5 * g, 0.3 * g);                                                           // its heel
      seg(ax - 2, fy + 2, ax - 2, ay - 2, 0.4 * g, 0.2 * g, 0.9); seg(ax - 6, ay - 1, ax + 3, ay - 1, 0.35 * g, 0.35 * g, 0.5);   // its waist, its foot
      flush(C.forge, 1.2);
      over(A, 0.3); disc(ax - 1, fy - 1, 3.4, 1.4 * g * heat, 1); seg(ax - 5, fy - 1, ax + 3, fy - 1, 1.1 * g * heat, 1.1 * g * heat, 0.6); flush(C.forgeHot, 1.2);   // the piece
      if (n >= 0 && since < 0.16) { const u = since / 0.16; over(A, 0.4); star(ax - 1, fy - 2, 9 + 6 * u, 1.5 * (1 - u)); disc(ax - 1, fy - 2, 6 * (1 - u) + 2, 1.1 * (1 - u), 1.2); flush(C.forgeHot, 1.3); }
      over(A, 0.5);                                                            // the sparks of this blow and the one before
      for (let b = n - 1; b <= n; b++) {
        if (b < 0) continue;
        const tb = t - FORGE_BEAT.first - b * FORGE_BEAT.every, sd = seed + b * 31;
        for (let i = 0; i < 12; i++) {
          const life2 = 0.35 + 0.35 * rnd(sd, i + 5); if (tb > life2) continue;
          const a = -Math.PI / 2 + (rnd(sd, i) - 0.5) * 2.6, sp = 60 + 70 * rnd(sd, i + 9), vx = Math.cos(a) * sp, vy = Math.sin(a) * sp * 0.8, f = 1 - tb / life2, t0 = Math.max(0, tb - 0.04);
          const x1 = ax - 1 + vx * tb, y1 = fy - 2 + vy * tb + 260 * tb * tb; if (y1 > ay + 4) continue;
          seg(ax - 1 + vx * t0, fy - 2 + vy * t0 + 260 * t0 * t0, x1, y1, 0.25 * f, 1.25 * f);
        }
      }
      flush(C.forgeHot, 1.1);
      over(A, 0.3); for (let i = 0; i < 5; i++) { const v = (t * 0.8 + i / 5) % 1; disc(ax - 1 + Math.sin(i * 2.3 + t * 2) * 4 * v, fy - 4 - v * 26, 1.3, 0.7 * g * (1 - v) * heat, 1); } flush(C.forge);   // the heat going up
    },
    // the work done ('bossAnvil'): a streak of the forge's heat from his anvil to where a wight rises re-armed, and there a
    // column of forge-fire, flames round its feet, a ring out over the floor, its new blade's glint, sparks thrown off
    boss_arm(ctx) {
      const { t, k, Cq, Tq, seed } = ctx, A = anvilOf(Cq), ax = A.sx, ay = A.sy - 12;
      if (t < 0.32 && Math.hypot(ax - Tq.sx, ay - Tq.sy) > 6) { const f = 1 - t / 0.32, u = clamp01(t / 0.2), hx = ax + (Tq.sx - ax) * u, hy = ay + (Tq.sy - 20 - ay) * u; over(Tq, 0.3); seg(ax, ay, hx, hy, 0.2 * f, 1.2 * f, 1); disc(hx, hy, 3, 1.2 * f, 1); flush(C.forgeHot); }
      const s = clamp01((t - 0.12) / 0.25); if (s <= 0) return;
      under(Tq); ring(Tq, 0.3 + 1.1 * ease(s), 1.1 * k, 1.6); pool(Tq, 0.7 * s, 0.6 * k, 0, 1.2); flush(C.forge, 1.1);
      over(Tq, 0.4); column(Tq.sx, Tq.sy, 58 * s, 4, 1.1 * k); flush(C.forge, 1.05);
      over(Tq, 0.5);
      for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + rnd(seed, i) * 0.5, [x, y] = on(Tq, 0.5 * s, a), h = (10 + 10 * rnd(seed, i + 3)) * s * (0.7 + 0.3 * Math.sin(t * 22 + i)); for (let j = 0; j <= 6; j++) { const v = j / 6; disc(x + Math.sin(t * 17 + i + v * 4) * 1.5, y - v * h, 1.3, 1.0 * k * (1 - v * 0.8), 1); } }
      flush(C.forge, 1.1);
      if (t > 0.3 && t < 0.7) { const f = 1 - (t - 0.3) / 0.4; over(Tq, 0.8); star(Tq.sx + 9, Tq.sy - 30, 8 + 6 * f, 1.4 * f); flush(C.forgeHot, 1.3); }   // the blade, new from the anvil
      over(Tq, 0.6);
      for (let i = 0; i < 14; i++) {
        const a = rnd(seed, i + 20) * TAU, sp = 40 + 60 * rnd(seed, i + 30), tt = t - 0.15, life2 = 0.5 + 0.4 * rnd(seed, i + 40); if (tt <= 0 || tt > life2) continue;
        const f = 1 - tt / life2, x = Tq.sx + Math.cos(a) * sp * tt, y = Tq.sy - 18 + Math.sin(a) * sp * 0.5 * tt - 70 * tt + 220 * tt * tt; seg(x - Math.cos(a) * 3, y + 2, x, y, 0.2 * f, 1.1 * f);
      }
      flush(C.forgeHot);
    },
    // the piece spoiled ('bossAnvil' spoiled): a dull crack of red off the anvil, a puff of smoke going up, caught in the
    // forge's last glow and dimming, the piece's embers falling dead (Luminati's own dark smoke goes up with it: renderer.js
    // puffs)
    boss_spoil(ctx) {
      const { t, k, Cq, seed } = ctx, A = anvilOf(Cq), ax = A.sx, ay = A.sy, fy = ay - 11;
      if (t < 0.2) { const f = 1 - t / 0.2; over(A, 0.4); disc(ax, fy, 9 + 8 * (1 - f), 1.1 * f, 1.3); seg(ax - 7, fy - 3, ax + 6, fy + 2, 0.9 * f, 0.4 * f, 0.5); flush(C.forge, 1.1); }
      over(A, 0.6);
      for (let i = 0; i < 12; i++) {
        const v = clamp01((t - i * 0.03) / 1.25); if (v <= 0 || v >= 1) continue; const a = rnd(seed, i) * TAU, r = 3 + 10 * v * rnd(seed, i + 4);
        disc(ax + Math.cos(a) * r + Math.sin(t * 2 + i) * 2, fy - 4 - v * (30 + 14 * rnd(seed, i + 8)) + Math.sin(a) * r * 0.4, 4 + 8 * v, 0.5 * (1 - v) * (1 - v * 0.4), 2);
      }
      flush(C.soot, 1.2);
      over(A, 0.4);
      for (let i = 0; i < 8; i++) { const tt = t - 0.05, life2 = 0.6 + 0.5 * rnd(seed, i + 12); if (tt <= 0 || tt > life2) continue; const f = 1 - tt / life2; disc(ax + (rnd(seed, i + 14) - 0.5) * 14 + (rnd(seed, i + 15) - 0.5) * 20 * tt, fy + 60 * tt * tt + 10 * tt, 1.2, 0.9 * f * f, 1); }
      flush(C.ember);
      under(A); ring(A, 0.35 + 0.7 * ease(clamp01(t / 0.5)), 0.5 * k, 1.3); flush(C.soot, 0.8);
    },
    // the Weighmaster weighs ('bossScales'): his pan raised, a brass glint over him, the weighing thrown in a thread of
    // brass to the one with the most life left, and a balance's beam over their head, tipping (the pan itself comes down in
    // Luminati, over the tell: world.js placePans)
    boss_scales(ctx) {
      const { t, k, Cq, Tq } = ctx;
      if (t < 0.4) { const f = 1 - t / 0.4; over(Cq, 0.8); star(Cq.sx + 6, Cq.sy - 58, 8 + 4 * f, 1.3 * f); flush(C.brassHot, 1.2); }
      if (t < 0.6 && Math.hypot(Cq.sx - Tq.sx, Cq.sy - Tq.sy) > 6) {
        const f = 1 - t / 0.6, u = clamp01(t / 0.3); over(Tq, 0.3);
        for (let i = 0; i <= 30; i++) { const v = (i / 30) * u; disc(Cq.sx + 6 + (Tq.sx - Cq.sx - 6) * v, Cq.sy - 56 + (Tq.sy - 54 - (Cq.sy - 56)) * v - 22 * Math.sin(v * Math.PI), 0.9, 0.7 * f, 1); }
        flush(C.brass, 1.1);
      }
      const s = clamp01((t - 0.15) / 0.2); if (s <= 0) return;
      const x = Tq.sx, y = Tq.sy - 62, tip = Math.sin(t * 7) * 2.5 * k, a = k * s;   // the beam over them, tipping
      over(Tq, 0.9); seg(x, y - 6, x, y, 0.9 * a, 0.9 * a); seg(x - 9, y + tip, x + 9, y - tip, 1.0 * a, 1.0 * a, 0.5);
      for (const [px, py] of [[x - 9, y + tip], [x + 9, y - tip]]) { seg(px, py, px, py + 5, 0.6 * a, 0.6 * a); seg(px - 3, py + 6, px + 3, py + 6, 0.9 * a, 0.9 * a); }
      flush(C.brassHot, 1.1);
    },
    // the pan lands ('tellLand' scales): a brass flash off its rim, a ring thrown out over the floor from the pan's edge,
    // dust kicked up round it
    boss_pan(ctx) {
      const { t, k, Tq, e, seed } = ctx, RR = e.r || 1.7;
      if (t < 0.18) { const f = 1 - t / 0.18; over(Tq, 0.7); star(Tq.sx + RR * EX * 0.7, Tq.sy - 6, 12 + 6 * (1 - f), 1.5 * f); disc(Tq.sx, Tq.sy - 4, 10, 0.5 * f, 1.5); flush(C.brassHot, 1.3); }
      under(Tq); { const u = ease(clamp01(t / 0.35)); ring(Tq, RR * (0.95 + 0.6 * u), 1.2 * (1 - u), 1.8); } ring(Tq, RR * 0.95, 0.7 * k, 1.3); flush(C.brass, 1.2);
      over(Tq, 0.5);
      for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU + rnd(seed, i) * 0.4, u = ease(clamp01(t / 0.6)), [x, y] = on(Tq, RR * (1 + 0.35 * u), a, 3 + 9 * u * rnd(seed, i + 7)); disc(x, y, 2.5 + 3 * u, 0.3 * k, 2); }
      flush(C.dust, 1.1);
    },
    // a vent lets go ('tellLand' vent): slag spurts up out of the floor, a ring of it, gobs thrown up and falling back
    // ── Hollin Ford Barn's (v1.167) ─────────────────────────────────────────────────────────────────────────────────
    // the Reeve's Clerk enters a member in his tally ('bossMark' coming): a thread of amber off his tally-stick to the one
    // with the most life left, and a ring closing on their feet as the mark comes, five notches round it filling one by one
    boss_mark_told(ctx) {
      const { t, Cq, Tq, e } = ctx, life = e.life || MORE.boss_mark_told, u = clamp01(t / life);
      if (t < 0.5 && Math.hypot(Cq.sx - Tq.sx, Cq.sy - Tq.sy) > 6) {
        const f = 1 - t / 0.5, v0 = clamp01(t / 0.25); over(Cq, 0.8); star(Cq.sx + 8, Cq.sy - 60, 7 + 4 * f, 1.2 * f); flush(C.tallyHot, 1.1);
        over(Tq, 0.3); for (let i = 0; i <= 28; i++) { const v = (i / 28) * v0; disc(Cq.sx + 8 + (Tq.sx - Cq.sx - 8) * v, Cq.sy - 58 + (Tq.sy - 40 - (Cq.sy - 58)) * v - 18 * Math.sin(v * Math.PI), 0.9, 0.75 * f, 1); }
        flush(C.tally, 1.1);
      }
      under(Tq); const R = 1.9 - 1.05 * ease(u), a = 0.7 + 0.7 * u;   // (round 1: from 0.35 it was lost on the boards for its first half second)
      ring(Tq, R, a, 1.8); pool(Tq, R * 0.8, 0.18 * u); flush(C.tally, 1.3);
      under(Tq); const n = Math.min(5, Math.floor(u * 6));
      for (let i = 0; i < 5; i++) { const th = -Math.PI / 2 + (i / 5) * TAU + t * 0.8, [x0, y0] = on(Tq, R - 0.18, th), [x1, y1] = on(Tq, R + 0.22, th); seg(x0, y0, x1, y1, i < n ? 1.1 : 0.3, i < n ? 1.1 : 0.3, 0.6); }
      flush(C.tallyHot, 1.1);
    },
    // the mark held ('bossMark' landed): a ring at their feet, beating slow, and over their head the tally's gate, four
    // strokes and the fifth across them, so the marked one is plain to the whole party
    boss_mark(ctx) {
      const { t, Tq, e } = ctx, life = e.life || MORE.boss_mark, inn = clamp01(t / 0.2), out = clamp01((life - t) / 0.35), k = inn * out, beat = 0.75 + 0.25 * Math.sin(t * 5.5);
      if (t < 0.3) { const f = 1 - t / 0.3; under(Tq); ring(Tq, 0.8 + 1.2 * ease(t / 0.3), 1.2 * f, 1.8); flush(C.tallyHot, 1.2); }
      under(Tq); ring(Tq, 0.82, 1.05 * k * beat, 1.6); ring(Tq, 0.6, 0.45 * k, 1); pool(Tq, 0.7, 0.22 * k); flush(C.tally, 1.1);
      const x = Tq.sx, y = Tq.sy - 66; over(Tq, 0.9);
      for (let i = 0; i < 4; i++) seg(x - 6 + i * 4, y - 5, x - 6 + i * 4, y + 5, 1.0 * k, 1.0 * k, 0.5);
      seg(x - 9, y + 4, x + 9, y - 4, 1.1 * k, 1.1 * k, 0.5);
      flush(C.tallyHot, 1.1);
    },
    // ── the Tally-House's (G4) ──────────────────────────────────────────────────────────────────────────────────────
    // the Tally calls a bead ('bossBeads' coming, at the great frame's foot): a thread of amber up the frame from its foot
    // to the rail the bead will slide on, a tick of light there, and the foot's dark way ringed, the ring closing as the
    // bead comes (where the tallyman will step out)
    // (RAIL0, RAIL_STEP: the frame's rails over its foot, native px; the final pass set the frame 0.7 lower, its rails closer)
    boss_beads_told(ctx) {
      const { t, Tq, e, seed } = ctx, life = e.life || MORE.boss_beads_told, u = clamp01(t / life), rail = RAIL0 + (seed % 5) * RAIL_STEP;
      // (the art pass's round 2, captured at the great frame on the Abacus Floor: a hair of light up it and a ring at its foot
      // read as a lamp's glint, the frame half under the boss's bar. Now the tallymen's way at its foot lights from inside, a
      // broad column climbs the frame to the rail with a bead of light riding it, and the ring at the foot is wider, closing,
      // a pool filling it)
      over(Tq, 0.6); const up = ease(clamp01(t / 0.45)); column(Tq.sx, Tq.sy - 6, rail * up, 4.5, 0.55 * (1 - u * 0.3)); seg(Tq.sx, Tq.sy - 8, Tq.sx, Tq.sy - 8 - rail * up, 1.6, 0.9, 0.9); flush(C.tally, 1.2);
      over(Tq, 0.7); disc(Tq.sx, Tq.sy - 8 - rail * up, 4.5, 1.2, 1); if (t > 0.4) star(Tq.sx + 10 * Math.sin(t * 3), Tq.sy - 10 - rail, 7 + 3 * Math.sin(t * 9), 1.3); flush(C.tallyHot, 1.3);
      over(Tq, 0.5); for (let yy = 0; yy < 14; yy++) { const A = (0.35 + 0.45 * u) * (1 - yy / 16); seg(Tq.sx - 11, Tq.sy - 2 - yy, Tq.sx + 11, Tq.sy - 2 - yy, A, A, 0.6); } flush(C.tally, 1.2);   // (the tallymen's way at its foot, lit)
      under(Tq); const R = 2.2 - 1.2 * ease(u); ring(Tq, R, 0.8 + 0.6 * u, 2.4); pool(Tq, R * 0.8, 0.12 + 0.3 * u); flush(C.tally, 1.3);
    },
    // the bead moves ('bossBeads' landed): a clack of light where it lands on the frame, and at the foot a puff of the frame's
    // dust and a ring thrown out as a tallyman steps out of the dark way (none comes when four are up: the ring alone)
    boss_beads(ctx) {
      const { t, Tq, e, seed } = ctx, rail = RAIL0 + (seed % 5) * RAIL_STEP;
      if (t < 0.3) { const f = 1 - t / 0.3; over(Tq, 0.7); star(Tq.sx - 14, Tq.sy - 10 - rail, 12 * f + 4, 1.4 * f); star(Tq.sx, Tq.sy - 8, 14 * f + 4, 1.3 * f); flush(C.tallyHot, 1.4); }   // (round 2: the clack at the rail and a flash out of the way at its foot)
      under(Tq); const u = ease(clamp01(t / 0.5)); ring(Tq, 0.5 + 2.0 * u, 1.3 * (1 - u), 2.4); pool(Tq, 0.6 + 0.8 * u, 0.4 * (1 - u)); flush(C.tally, 1.3);
      if (e.landedTid != null) { over(Tq, 0.4); for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + seed, d = 6 + 22 * u; disc(Tq.sx + Math.cos(a) * d, Tq.sy - 4 + Math.sin(a) * d * 0.5 - 10 * u, 2.4 * (1 - u) + 0.5, 0.5 * (1 - u), 1); } flush(C.dust, 1.0); }
    },
    // ── the Root Granary's (G5) ─────────────────────────────────────────────────────────────────────────────────────
    // the Green Warden marks the ground ('bossRoots' coming): a ring of the wood's green on each marked place (e.reached, else
    // where it lands), its rim thickening and thorny shoots pricking up round it as the roots come
    boss_roots_told(ctx) {
      const { t, e, R, Tq } = ctx, life = e.life || MORE.boss_roots_told, u = clamp01(t / life), at = R.length ? R : [Tq], r0 = e.r || 1.4;
      for (const q of at) {
        under(q); ring(q, r0, 0.5 + 0.8 * u, 1.4 + u); pool(q, r0 * 0.9, 0.12 + 0.18 * u); flush(C.root, 1.1);
        under(q); const n = Math.floor(u * 8); for (let i = 0; i < n; i++) { const th = (i / 8) * TAU + 0.3, [x0, y0] = on(q, r0 - 0.1, th); seg(x0, y0, x0, y0 - 5 - 4 * u, 0.9, 0.9, 0.5); } flush(C.rootHot, 1.0);
      }
    },
    // the roots take ('bossRoots' landed): out of each ring the roots burst up and close, a knot of them, the ring flaring
    boss_roots(ctx) {
      const { t, e, R, Tq, seed } = ctx, at = R.length ? R : [Tq], r0 = e.r || 1.4, u = ease(clamp01(t / 0.3)), k = clamp01((MORE.boss_roots - t) / 0.5);
      for (const [j, q] of at.entries()) {
        under(q); ring(q, r0 * (1 + 0.15 * u), 1.4 * k, 2); flush(C.rootHot, 1.2);
        over(q, 0.4); for (let i = 0; i < 7; i++) { const th = (i / 7) * TAU + seed + j, [x0, y0] = on(q, r0 * (0.4 + 0.5 * ((i * 3) % 5) / 5), th), h = 14 + 10 * ((i * 7) % 4) / 4; seg(x0, y0, x0 + Math.cos(th) * 3, y0 - h * u, 1.6 * k, 0.6 * k, 0.6); } flush(C.root, 1.1);
      }
    },
    // a soul-cage opened ('bossCage' at it): the cage's bars spring out, a soul goes up out of it in the great lamp's gold,
    // and over the Tithe-Reeve a shield of his breaks (a ring round him flashing and falling apart)
    boss_cage(ctx) {
      const { t, Tq, Cq, seed } = ctx, u = ease(clamp01(t / 0.4)), k = clamp01((MORE.boss_cage - t) / 0.5);
      over(Tq, 0.5); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + seed, d = 6 + 16 * u; seg(Tq.sx + Math.cos(a) * 5, Tq.sy - 14 + Math.sin(a) * 4, Tq.sx + Math.cos(a) * d, Tq.sy - 14 + Math.sin(a) * d * 0.6, 1.0 * k, 0.4 * k, 0.6); } flush(C.tithe, 1.1);
      over(Tq, 0.8); column(Tq.sx, Tq.sy - 10, 60 * u, 3.0, 1.2 * k); star(Tq.sx, Tq.sy - 10 - 60 * u, 6 * k + 2, 1.2 * k); flush(C.titheHot, 1.2);
      if (Cq && Math.hypot(Cq.sx - Tq.sx, Cq.sy - Tq.sy) > 4) { under(Cq); ring(Cq, 1.1 + 0.6 * u, 1.3 * k, 1.8); flush(C.tithe, 1.2); over(Cq, 0.6); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU, d = 18 + 14 * u; disc(Cq.sx + Math.cos(a) * d, Cq.sy - 40 + Math.sin(a) * d * 0.5 + 8 * u, 2.2 * k, 0.8 * k, 1); } flush(C.titheHot, 1.1); }
    },
    // ── the Pilgrims' Stair's (H2) ──────────────────────────────────────────────────────────────────────────────────
    // the rearguard marks a stretch of the cornice ('bossCornice' coming, e.span: tiles x0 ≤ x < x1, y0 ≤ y < y1): the snow
    // along it glints cold as it loosens, the glints thickening and running together as it comes, and spindrift
    // lifting off its edge (the cracks and the lip's shiver are Luminati's: world.js cornice)
    boss_cornice_told(ctx) {
      const { t, e, P, seed } = ctx, life = e.life || MORE.boss_cornice_told, u = clamp01(t / life), S = e.span || spanAt(e);
      const a = P(S.x0 + 0.5, S.y0 + 0.5), b = P(S.x1 - 0.5, S.y1 - 0.5), n = 18;
      over(a, 0.1);
      for (let i = 0; i <= n; i++) { const v = i / n, x = a.sx + (b.sx - a.sx) * v, y = a.sy + (b.sy - a.sy) * v, on1 = rnd(seed, i) < 0.35 + 0.65 * u, tw = 0.5 + 0.5 * Math.sin(t * 9 + i * 1.7);
        if (on1) disc(x, y - 1, 1.2 + 1.4 * u, (0.35 + 0.65 * u) * tw, 1); }
      flush(C.snowHot, 1.1);
      over(a, 0.3);
      for (let i = 0; i < 8; i++) { const v = (t * 0.7 + i / 8) % 1, w = rnd(seed, i + 9), x = a.sx + (b.sx - a.sx) * w, y = a.sy + (b.sy - a.sy) * w; disc(x + 10 * v, y - 4 - 14 * v, 2 + 3 * v, 0.4 * u * (1 - v), 1.6); }
      flush(C.snow, 1.0);
    },
    // it goes ('bossCornice' landed): a flash along the stretch, and the snow off its edge pouring down past it into the
    // drop in streaks and lumps (Luminati breaks the lip away and throws its powder: world.js)
    boss_cornice(ctx) {
      const { t, e, P, seed } = ctx, S = e.span || spanAt(e);
      const a = P(S.x0 + 0.5, S.y0 + 0.5), b = P(S.x1 - 0.5, S.y1 - 0.5);
      if (t < 0.25) { const f = 1 - t / 0.25; over(a, 0.2); for (let i = 0; i <= 12; i++) { const v = i / 12; disc(a.sx + (b.sx - a.sx) * v, a.sy + (b.sy - a.sy) * v - 2, 3 + 3 * (1 - f), 1.1 * f, 1.4); } flush(C.snowHot, 1.3); }
      over(a, 0.4);
      for (let i = 0; i < 16; i++) {
        const w = rnd(seed, i), d = 0.05 * rnd(seed, i + 3), tt = t - d; if (tt <= 0) continue;
        const life2 = 0.9 + 0.4 * rnd(seed, i + 5); if (tt > life2) continue;
        const f = 1 - tt / life2, x = a.sx + (b.sx - a.sx) * w + 8 * tt, y = a.sy + (b.sy - a.sy) * w + 30 * tt + 160 * tt * tt;
        seg(x, y - 6 - 10 * tt, x, y, 0.3 * f, 0.9 * f, 1.4); disc(x, y, 1.6, 0.7 * f, 1);
      }
      flush(C.snow, 1.1);
    },
    // one knocked down off it ('bossCornice' tids): the snow kicked up round them in a ring and a puff, settling
    knock_dust(ctx) {
      const { t, Tq, seed } = ctx, u = ease(clamp01(t / 0.45)), k = clamp01((MORE.knock_dust - t) / 0.6);
      under(Tq); ring(Tq, 0.35 + 0.9 * u, 0.9 * k, 1.8); pool(Tq, 0.5 + 0.5 * u, 0.25 * k); flush(C.snow, 1.1);
      over(Tq, 0.3); for (let i = 0; i < 10; i++) { const th = (i / 10) * TAU + seed, [x, y] = on(Tq, 0.3 + 0.7 * u, th, 4 + 10 * u * rnd(seed, i)); disc(x, y, 2 + 3 * u, 0.4 * k, 2); } flush(C.snowHot, 1.0);
    },
    // (H3, the Choir: battle.js 'bossChoir' coming, a statue in e.x, e.y) the glass cracks on a glassed pilgrim the Prior
    // wakes: bright cracks running up over it from its foot, branching as they climb, faster as it comes, a cold glow
    // gathering in it and a ring of light on the floor round it (it shivers and its glass burns up: world.js glassFrame)
    boss_choir_told(ctx) {
      const { t, e, P, seed } = ctx, life = e.life || MORE.boss_choir_told, u = clamp01(t / life), a = P(e.x, e.y);
      under(a); ring(a, 0.55, 0.5 + 0.7 * u, 1.4); pool(a, 0.6, 0.2 + 0.35 * u * u); flush(C.glass, 1.0);
      over(a, 0.4);
      for (let i = 0; i < 6; i++) {
        const x0 = a.sx + (rnd(seed, i) - 0.5) * 14, hgt = (10 + 26 * rnd(seed, i + 7)) * clamp01(u * 1.4 - i * 0.08), steps = 6;
        let x = x0, y = a.sy - 2;
        for (let s2 = 0; s2 < steps; s2++) { const nx = x + (rnd(seed, i * 13 + s2) - 0.5) * 6, ny = y - hgt / steps; seg(x, y, nx, ny, 0.5 + 0.5 * u, 0.5 + 0.5 * u, 0.6); x = nx; y = ny; }
      }
      if (u > 0.6) { const f = (u - 0.6) / 0.4; disc(a.sx, a.sy - 16, 6 + 6 * f, 0.6 * f, 2); }
      flush(C.glassHot, 1.2);
    },
    // he steps out ('bossChoir' landed): a white flash where the statue stood, the glass bursting off him in shards thrown
    // out and falling, a ring running out over the floor
    boss_choir(ctx) {
      const { t, e, P, seed } = ctx, a = P(e.x, e.y), k = clamp01((MORE.boss_choir - t) / 0.8);
      if (t < 0.2) { const f = 1 - t / 0.2; over(a, 0.5); disc(a.sx, a.sy - 16, 10 + 8 * (1 - f), 1.4 * f, 2); column(a.sx, a.sy, 46, 5, 0.8 * f); flush(C.glassHot, 1.4); }
      under(a); ring(a, 0.4 + 1.6 * ease(clamp01(t / 0.5)), 0.9 * k, 1.6); flush(C.glass, 1.1);
      over(a, 0.45);
      for (let i = 0; i < 14; i++) {
        const th = rnd(seed, i) * TAU, sp = 26 + 40 * rnd(seed, i + 3), tt = Math.min(t, 0.9), L = 2 + 3 * rnd(seed, i + 5);
        const x = a.sx + Math.cos(th) * sp * tt, y = Math.min(a.sy + 4, a.sy - 18 + Math.sin(th) * sp * tt * 0.5 - 40 * tt + 120 * tt * tt), r2a = th + t * 12;
        seg(x - Math.cos(r2a) * L, y - Math.sin(r2a) * L * 0.6, x + Math.cos(r2a) * L, y + Math.sin(r2a) * L * 0.6, 0.9 * k + 0.1, 0.9 * k + 0.1, 0.7);
      }
      flush(C.glassHot, 1.1);
    },
    // ── the Ember Pit's (T6, docs/ember-throne-plan.md §4) ──────────────────────────────────────────────────────────────
    // a rank told ('bossRanks' coming, at the doorway from the Ranks): the vessel's light gathering on the floor where they'll
    // get up, a ring closing and two embers kindling side by side, two abreast
    boss_ranks_told(ctx) {
      const { t, e, P, seed } = ctx, life = e.life || MORE.boss_ranks_told, u = clamp01(t / life), a = P(e.x, e.y);
      under(a); ring(a, 1.6 - 0.9 * ease(u), 0.4 + 0.8 * u, 1.5); pool(a, 1.1, 0.12 + 0.3 * u); flush(C.vessel, 1.0);
      over(a, 0.4); for (const s of [-1, 1]) { const x = a.sx + s * 9, y = a.sy - 6; disc(x, y, 2 + 3 * u, (0.4 + 0.9 * u) * (0.8 + 0.2 * Math.sin(t * 9 + s)), 1.4);
        for (let i = 0; i < 3; i++) { const q = (t * 0.8 + rnd(seed, i + (s > 0 ? 5 : 0))) % 1; disc(x + Math.sin(q * 7 + i) * 3, y - q * 26 * u, 1.3, u * Math.sin(q * Math.PI), 1); } }
      flush(C.vesselHot, 1.1);
    },
    // a rank walks into the fire ('bossFed', at the pit's mouth; tx, ty the vessel): a soul's mote drawn up out of where it
    // went in and down into the flame, the flame flaring, a ring of its fire thrown over the floor
    boss_fed(ctx) {
      const { t, e, P } = ctx, a = P(e.x, e.y), v = P(e.tx ?? e.x, e.ty ?? e.y), u = clamp01(t / 0.6), k = clamp01((MORE.boss_fed - t) / 0.6);
      over(v, 0.8); for (let i = 0; i < 4; i++) { const w = Math.max(0, u - i * 0.1), x = a.sx + (v.sx - a.sx) * w, y = a.sy - 30 + (v.sy - 50 - (a.sy - 30)) * w - Math.sin(w * Math.PI) * 18; disc(x, y, 2.8 - i * 0.5, (1.4 - i * 0.3) * (1 - u * 0.4), 1); } flush(C.soulHot, 1.1);
      if (t > 0.5) { const f = clamp01((t - 0.5) / 0.9); over(v, 0.5); column(v.sx, v.sy - 30, 70 * (1 - f * 0.5), 6 * (1 - f), 1.0 * (1 - f)); disc(v.sx, v.sy - 50, 12 * (1 - f) + 4, 1.2 * (1 - f), 2); flush(C.vesselHot, 1.3); }
      under(v); ring(v, 0.6 + 2.2 * ease(clamp01((t - 0.5) / 0.9)), 1.0 * k * (t > 0.5 ? 1 : 0), 1.8); flush(C.vessel, 1.1);
    },
    // the vessel flaring for its 10 s ('bossFlare' on, ended by 'off'): a ring of fire breathing round its foot, sparks thrown up
    boss_flare(ctx) {
      const { t, e, P, seed } = ctx, life = e.life || MORE.boss_flare, a = P(e.x, e.y), k = clamp01(t / 0.3) * clamp01((life - t) / 0.6), br = 0.8 + 0.2 * Math.sin(t * 7);
      under(a); ring(a, 1.7 + 0.2 * Math.sin(t * 5), 1.0 * k * br, 2.0); ring(a, 2.4 + ((t * 1.2) % 1) * 1.2, 0.6 * k * (1 - ((t * 1.2) % 1)), 1.4); pool(a, 1.6, 0.25 * k); flush(C.vessel, 1.1);
      over(a, 0.5); for (let i = 0; i < 10; i++) { const q = (t * (0.7 + rnd(seed, i) * 0.6) + rnd(seed, i + 11)) % 1, th = rnd(seed, i + 3) * TAU; disc(a.sx + Math.cos(th) * (14 + 10 * q), a.sy - 40 - q * 50, 1.4, 1.2 * k * Math.sin(q * Math.PI), 1); } flush(C.vesselHot, 1.1);
    },
    // the Kindler walks in last ('bossKindlerIn' landed, at the vessel): the fire standing up in a column out of its mouth,
    // a flash, a ring of it running out over the whole floor
    boss_kindler_in(ctx) {
      const { t, e, P } = ctx, a = P(e.x, e.y), u = ease(clamp01(t / 1.2)), k = clamp01((MORE.boss_kindler_in - t) / 0.8);
      if (t < 0.4) { const f = 1 - t / 0.4; over(a, 0.6); disc(a.sx, a.sy - 50, 16 + 10 * (1 - f), 1.5 * f, 2); flush(C.vesselHot, 1.4); }
      over(a, 0.5); column(a.sx, a.sy - 30, 110 * k, 7 * k + 2, 1.0 * k); flush(C.vessel, 1.2);
      under(a); ring(a, 0.8 + 5 * u, 1.1 * k, 2.2); flush(C.vessel, 1.1);
    },
    // Lucan begins the verse ('bossVerse' start, at him): a breath of clear light drawn in round him, a ring and a star at his head
    boss_verse_start(ctx) {
      const { t, Tq } = ctx, u = clamp01(t / 0.6), k = clamp01((MORE.boss_verse_start - t) / 0.5);
      under(Tq); ring(Tq, 1.6 - 1.0 * ease(u), 1.0 * k, 1.6); flush(C.verse, 1.1);
      over(Tq, 0.6); star(Tq.sx, Tq.sy - 42, 6 + 5 * u, 1.1 * k); flush(C.verseHot, 1.2);
    },
    // his breath breaks ('bossVerse' broken, at him): the verse's ring at his feet cracking into arcs thrown out and turning
    boss_verse_broken(ctx) {
      const { t, Tq, seed } = ctx, u = ease(clamp01(t / 0.7)), k = clamp01((MORE.boss_verse_broken - t) / 0.6);
      under(Tq); for (let i = 0; i < 7; i++) { const a0 = rnd(seed, i) * TAU, L = 0.5 + rnd(seed, i + 7) * 0.5, R = 0.8 + 1.6 * u + rnd(seed, i + 3) * 0.4; ring(Tq, R, 1.1 * k, 1.4, 4 * u, a0 + u * 1.5, a0 + L + u * 1.5); } flush(C.verse, 1.1);
    },
    // the flame goes out ('bossVerseDone', at the vessel): a last flash, the flame's column sinking into its mouth, the
    // warm ring drawn in and gone, and the cold after it, a pale ring going out over the floor
    boss_verse_done(ctx) {
      const { t, e, P, seed } = ctx, a = P(e.x, e.y), u = clamp01(t / 1.0), k = clamp01((MORE.boss_verse_done - t) / 1.0);
      if (t < 0.25) { const f = 1 - t / 0.25; over(a, 0.6); disc(a.sx, a.sy - 50, 18 + 8 * (1 - f), 1.4 * f, 2); flush(C.verseHot, 1.4); }
      over(a, 0.5); column(a.sx, a.sy - 30, 80 * (1 - u), 6 * (1 - u) + 1, 1.0 * (1 - u)); flush(C.vessel, 1.2);
      under(a); ring(a, 2.6 - 2.2 * ease(u), 0.9 * (1 - u), 2.0); flush(C.vessel, 1.0);
      if (t > 0.6) { const w = ease(clamp01((t - 0.6) / 1.6)); under(a); ring(a, 0.8 + 6 * w, 0.8 * k, 1.6); flush(C.cold, 1.0);
        over(a, 0.4); for (let i = 0; i < 8; i++) { const th = rnd(seed, i) * TAU; star(a.sx + Math.cos(th) * 18, a.sy - 30 + Math.sin(th) * 8, 3, 0.6 * k * (0.5 + 0.5 * Math.sin(t * 8 + i))); } flush(C.cold, 1.1); }
    },
    // the vessel broken ('bossVesselBroken', at it): a white flash, its iron flying in pieces, a ring over the whole floor, and
    // the souls' light standing up out of it in a column, the faithful who walked in and the Kindler with them
    boss_vessel_broken(ctx) {
      const { t, e, P, seed } = ctx, a = P(e.x, e.y), k = clamp01((MORE.boss_vessel_broken - t) / 0.9);
      if (t < 0.3) { const f = 1 - t / 0.3; over(a, 0.6); disc(a.sx, a.sy - 34, 18 + 10 * (1 - f), 1.5 * f, 2); flush(C.soulHot, 1.4); }
      under(a); ring(a, 0.6 + 6 * ease(clamp01(t / 1.2)), 1.1 * k, 2.2); flush(C.soul, 1.1);
      over(a, 0.5); for (let i = 0; i < 16; i++) { const th = rnd(seed, i) * TAU, sp = 30 + 46 * rnd(seed, i + 3), tt = Math.min(t, 0.9), L = 3 + 3 * rnd(seed, i + 5);
        const x = a.sx + Math.cos(th) * sp * tt, y = Math.min(a.sy + 4, a.sy - 28 + Math.sin(th) * sp * tt * 0.5 - 40 * tt + 140 * tt * tt), r2a = th + t * 10;
        seg(x - Math.cos(r2a) * L, y - Math.sin(r2a) * L * 0.6, x + Math.cos(r2a) * L, y + Math.sin(r2a) * L * 0.6, 0.9 * k + 0.1, 0.9 * k + 0.1, 0.8); }
      flush(C.cold, 1.0);
      if (t > 0.3) { const f = clamp01((t - 0.3) / 2.1); over(a, 0.6); column(a.sx, a.sy - 20, 60 + 90 * f, 5, 1.0 * (1 - f * 0.7)); for (let i = 0; i < 8; i++) { const q = (f * 1.4 + rnd(seed, i + 20)) % 1; disc(a.sx + (rnd(seed, i + 30) - 0.5) * 30, a.sy - 30 - q * 120, 2, 1.2 * (1 - q), 1); } flush(C.soulHot, 1.2); }
    },
    // one of the faithful freed ('bossVesselBroken' ids, at each): the vessel's light going out of his breast and his own going
    // up, a mote of violet-white rising off him, a faint ring as he lies down
    rite_freed(ctx) {
      const { t, Tq } = ctx, u = ease(clamp01(t / 1.4)), k = clamp01((MORE.rite_freed - t) / 0.5);
      over(Tq, 0.6); for (let i = 0; i < 3; i++) { const v = Math.max(0, u - i * 0.08); disc(Tq.sx + (i - 1) * 2, Tq.sy - 30 - 60 * v, 2.6 - 1.2 * v - i * 0.4, (1.3 - i * 0.35) * (1 - v * 0.6) * k, 1); } flush(C.soulHot, 1.1);
      under(Tq); ring(Tq, 0.3 + 0.8 * u, 0.5 * (1 - u) * k, 1.2); flush(C.soul, 1.0);
    },
    // ── the Praetory's (H4, docs/heights-plan.md §4c) ───────────────────────────────────────────────────────────────
    // a Praetorian fallen while the guard-lamp burns ('bossStanding' coming, its wind the 4 s he lies, e.tid his id): the
    // lamp's violet-white gathering in him, motes rising off where he lies, few and slow at first, thicker and higher as he
    // comes, a ring on the floor closing in on him, and in its last half second a column standing up out of him
    boss_standing_told(ctx) {
      const { t, e, Tq, seed } = ctx, life = e.life || MORE.boss_standing_told, u = clamp01(t / life);
      // (round 1, in a melee: the motes alone were lost in the fight's numbers and flashes; a column of the light now stands
      // over him from the first, thin and faint, thickening and climbing as he comes, above the melee where it reads)
      under(Tq); ring(Tq, 1.3 - 0.75 * ease(u), 0.5 + 0.9 * u, 1.6); pool(Tq, 0.75, 0.15 + 0.35 * u * u); flush(C.lamp, 1.1);
      over(Tq, 0.5); column(Tq.sx, Tq.sy, 30 + 40 * u, 1.5 + 2.5 * u, 0.25 + 0.55 * u); flush(C.lamp, 1.0);
      over(Tq, 0.55); const n = 4 + Math.floor(u * 8);
      for (let i = 0; i < n; i++) { const s = (t * (0.35 + 0.5 * u) + rnd(seed, i)) % 1, x = Tq.sx + (rnd(seed, i + 9) - 0.5) * 22 + Math.sin(t * 2 + i) * 2, y = Tq.sy - 4 - s * (30 + 40 * u); disc(x, y, 1.8 + 0.8 * u, (0.6 + 0.8 * u) * Math.sin(s * Math.PI), 1); }
      if (u > 0.85) { const f = (u - 0.85) / 0.15; column(Tq.sx, Tq.sy, 70 * f, 4, 1.0 * f); star(Tq.sx, Tq.sy - 30, 8 * f, f); }
      flush(C.lampHot, 1.2);
      // (the final pass, the Praetory critic: in a melee at a phone's size a stood Praetorian was read by the banner, not his
      // light: the party's numbers rise over the floor round him. A beacon of the lamp's light now beats over the numbers'
      // height from the first, quickening as he comes, so where he'll stand reads above the fight)
      const pb = 0.55 + 0.45 * Math.sin(t * (5 + 7 * u)), by = Tq.sy - 66 - 6 * u;
      over(Tq, 0.6); seg(Tq.sx, Tq.sy - 40, Tq.sx, by + 4, 0.3 + 0.4 * u, 0.25 + 0.35 * u, 0.6 + 0.6 * u); disc(Tq.sx, by, 3 + 2.5 * u, (0.55 + 0.6 * u) * pb, 1); star(Tq.sx, by, 6 + 5 * u, (0.45 + 0.7 * u) * pb); flush(C.lampHot, 1.35);
    },
    // he stands ('bossStanding' landed): a flash at his mask, a star, a ring thrown out over the floor
    boss_standing(ctx) {
      const { t, Tq } = ctx, u = ease(clamp01(t / 0.45)), k = clamp01((MORE.boss_standing - t) / 0.5);
      if (t < 0.25) { const f = 1 - t / 0.25; over(Tq, 0.6); disc(Tq.sx, Tq.sy - 32, 6 + 6 * (1 - f), 1.3 * f, 2); star(Tq.sx, Tq.sy - 36, 9 * f + 3, 1.2 * f); flush(C.lampHot, 1.3); }
      under(Tq); ring(Tq, 0.4 + 1.3 * u, 1.0 * k, 1.6); flush(C.lamp, 1.1);
    },
    // Brother Cobb's key ('bossLampDown' coming, e.cobb the door he stands in, e.lift px the lamp hangs over its floor): a glint
    // of his key at the door, sparks running down the chain over the lamp as it shivers and pays out, and the floor under it
    // marked, a ring closing and filling where it will stand
    boss_lamp_told(ctx) {
      const { t, e, P, seed } = ctx, life = e.life || MORE.boss_lamp_told, u = clamp01(t / life), a = P(e.x, e.y), L = e.lift || 30;
      if (e.cobb) { const c = P(e.cobb.x, e.cobb.y); over(c, 0.9); const tw = 0.6 + 0.4 * Math.sin(t * 14); star(c.sx + 6, c.sy - 22, 5 + 3 * tw, 1.2 * tw * (1 - u * 0.5)); disc(c.sx + 6, c.sy - 22, 3, 1.0 * tw, 1); flush(C.lampHot, 1.2); }
      under(a); ring(a, 1.6 - 0.8 * ease(u), 0.5 + 0.8 * u, 1.6); pool(a, 0.9, 0.1 + 0.25 * u); flush(C.lamp, 1.1);
      over(a, 1.2); const top = a.sy - L - 70;
      for (let i = 0; i < 6; i++) { const s = (t * (0.9 + 0.8 * u) + rnd(seed, i)) % 1, x = a.sx + Math.sin(t * 40 + i) * (0.8 + 1.4 * u), y = top + s * 70; disc(x, y, 1.4, 1.1 * Math.sin(s * Math.PI), 1); }
      seg(a.sx, top, a.sx, a.sy - L - 4, 0.15 + 0.25 * u, 0.3 + 0.4 * u, 0.5); flush(C.lampHot, 1.0);
    },
    // it lands ('bossLampDown' landed): a flash at its foot, a ring of dust thrown out over the floor, sparks off the iron
    boss_lamp(ctx) {
      const { t, e, P, seed } = ctx, a = P(e.x, e.y), u = ease(clamp01(t / 0.5)), k = clamp01((MORE.boss_lamp - t) / 0.7);
      if (t < 0.2) { const f = 1 - t / 0.2; over(a, 0.6); disc(a.sx, a.sy - 8, 10 + 8 * (1 - f), 1.2 * f, 2); flush(C.lampHot, 1.3); }
      under(a); ring(a, 0.6 + 2.0 * u, 1.2 * k, 2.2); pool(a, 0.8 + 1.0 * u, 0.3 * k); flush(C.dust, 1.0);
      over(a, 0.5); for (let i = 0; i < 12; i++) { const th = rnd(seed, i) * TAU, sp = 24 + 40 * rnd(seed, i + 3), tt = Math.min(t, 0.7); const x = a.sx + Math.cos(th) * sp * tt, y = Math.min(a.sy + 3, a.sy - 6 + Math.sin(th) * sp * 0.5 * tt - 60 * tt + 200 * tt * tt); disc(x, y, 1.2, 1.1 * k, 1); } flush(C.lampHot, 1.0);
    },
    // a guard's share of a blow on the lamp ('combat' shared: e.x, e.y the lamp, e.tx, e.ty the guard): a bead of the lamp's
    // gold run down the thread to him, a small ring at his feet as it reaches him
    boss_share(ctx) {
      const { t, Cq, Tq } = ctx, u = clamp01(t / 0.25), k = clamp01((MORE.boss_share - t) / 0.2);
      over(Tq, 0.8);
      for (let i = 0; i < 4; i++) { const v = Math.max(0, u - i * 0.12), x = Cq.sx + (Tq.sx - Cq.sx) * v, y = (Cq.sy - 40) + ((Tq.sy - 30) - (Cq.sy - 40)) * v - Math.sin(v * Math.PI) * 8; disc(x, y, 2.6 - i * 0.5, (1.4 - i * 0.3) * k, 1); if (!i) star(x, y, 4, 0.8 * k); }   // (the bead and its trail)
      flush(C.lampHot, 1.1);
      under(Tq); ring(Tq, 0.55, (u >= 1 ? 1.0 : 0.3 * u) * k, 1.3); flush(C.lamp, 1.0);
    },
    // the lamp broken ('bossLampBroken', at the lamp): a white-gold flash, its glass bursting out in shards, a ring running out
    // over the whole chapel floor (the light going out of the guard)
    boss_lamp_broken(ctx) {
      const { t, e, P, seed } = ctx, a = P(e.x, e.y), k = clamp01((MORE.boss_lamp_broken - t) / 0.8);
      if (t < 0.3) { const f = 1 - t / 0.3; over(a, 0.6); disc(a.sx, a.sy - 30, 14 + 10 * (1 - f), 1.5 * f, 2); column(a.sx, a.sy, 70, 6, 0.9 * f); flush(C.lampHot, 1.4); }
      under(a); ring(a, 0.5 + 5.5 * ease(clamp01(t / 1.0)), 1.1 * k, 2); flush(C.lamp, 1.1);
      over(a, 0.5);
      for (let i = 0; i < 18; i++) { const th = rnd(seed, i) * TAU, sp = 30 + 50 * rnd(seed, i + 3), tt = Math.min(t, 0.9), L = 2 + 3 * rnd(seed, i + 5);
        const x = a.sx + Math.cos(th) * sp * tt, y = Math.min(a.sy + 4, a.sy - 30 + Math.sin(th) * sp * tt * 0.5 - 40 * tt + 140 * tt * tt), r2a = th + t * 12;
        seg(x - Math.cos(r2a) * L, y - Math.sin(r2a) * L * 0.6, x + Math.cos(r2a) * L, y + Math.sin(r2a) * L * 0.6, 0.9 * k + 0.1, 0.9 * k + 0.1, 0.7); }
      flush(C.lampHot, 1.1);
    },
    // one of the guard lying down at his post ('bossLampBroken' ids, at each): the light going out of his mask, a mote of the
    // lamp's light sinking from his head to the floor and a faint ring as it goes out
    guard_lie(ctx) {
      const { t, Tq } = ctx, u = ease(clamp01(t / 1.0)), k = clamp01((MORE.guard_lie - t) / 0.5);
      over(Tq, 0.6); for (let i = 0; i < 3; i++) { const v = Math.max(0, u - i * 0.08); disc(Tq.sx + (i - 1) * 2, Tq.sy - 34 + 30 * v, 2.4 - 1.2 * v - i * 0.4, (1.3 - i * 0.35) * (1 - v * 0.7) * k, 1); } flush(C.lampHot, 1.0);   // (the mote and its fading trail)
      under(Tq); ring(Tq, 0.3 + 0.7 * u, (u > 0.8 ? 0.7 * (1 - (u - 0.8) / 0.2) : 0.25 * u) * k, 1.2); flush(C.lamp, 0.9);
    },
    // the Glass Legate calls the hall to attention ('bossAttention' coming, e.ground the marked tiles x0 ≤ x < x1, y0 ≤ y < y1):
    // the ground's edge drawn round it in the old harness's gilt, brightening, and chevrons running in from its two long
    // edges to its middle line as the call comes
    boss_attention_told(ctx) {
      const { t, e, P, seed } = ctx, life = e.life || MORE.boss_attention_told, u = clamp01(t / life), G = e.ground || groundAt(e);
      const c = [P(G.x0, G.y0), P(G.x1, G.y0), P(G.x1, G.y1), P(G.x0, G.y1)];
      under(c[2]); for (let i = 0; i < 4; i++) { const p = c[i], q = c[(i + 1) % 4], n = Math.ceil(Math.hypot(q.sx - p.sx, q.sy - p.sy) / 3); for (let j = 0; j <= n; j++) { const v = j / n, tw = (j + Math.floor(t * 18)) % 4 < 2 ? 1 : 0.45; disc(p.sx + (q.sx - p.sx) * v, p.sy + (q.sy - p.sy) * v, 1.4, (0.35 + 0.75 * u) * tw, 1); } }
      flush(C.attn, 1.1);
      const wide = Math.abs(G.x1 - G.x0) >= Math.abs(G.y1 - G.y0), mid = wide ? (G.y0 + G.y1) / 2 : (G.x0 + G.x1) / 2;
      under(c[2]); const N = 7;
      for (let i = 0; i < N; i++) { const along = (i + 0.5) / N, s = ((t * 0.8 + rnd(seed, i)) % 1) * u;
        for (const side of [0, 1]) {
          const x = wide ? G.x0 + (G.x1 - G.x0) * along : side ? G.x1 - (G.x1 - G.x0) / 2 * s : G.x0 + (G.x1 - G.x0) / 2 * s;
          const y = wide ? (side ? G.y1 - (G.y1 - G.y0) / 2 * s : G.y0 + (G.y1 - G.y0) / 2 * s) : G.y0 + (G.y1 - G.y0) * along;
          const q = P(x, y); disc(q.sx, q.sy, 2.0, 0.8 * u * Math.sin(Math.max(0.01, s) * Math.PI), 1.4); } }
      flush(C.attnHot, 1.0);
      void mid;
    },
    // the call held ('bossAttention' landed, its life the hold; e.reached those held): the ground's edge steady and bright, a
    // thin wash over it breathing, and on each held foe a gilt ring and a post of light up through him (ended early by 'ended')
    boss_attention(ctx) {
      const { t, e, P, R } = ctx, life = e.life || MORE.boss_attention, G = e.ground || groundAt(e);
      const k = clamp01(t / 0.15) * clamp01((life - t) / 0.4), br = 0.85 + 0.15 * Math.sin(t * 4);
      const c = [P(G.x0, G.y0), P(G.x1, G.y0), P(G.x1, G.y1), P(G.x0, G.y1)];
      if (t < 0.25) { const f = 1 - t / 0.25; under(c[2]); for (let i = 0; i < 4; i++) { const p = c[i], q = c[(i + 1) % 4]; seg(p.sx, p.sy, q.sx, q.sy, 1.5 * f, 1.5 * f, 1.6); } flush(C.attnHot, 1.3); }
      under(c[2]); for (let i = 0; i < 4; i++) { const p = c[i], q = c[(i + 1) % 4]; seg(p.sx, p.sy, q.sx, q.sy, 1.0 * k * br, 1.0 * k * br, 1.1); } flush(C.attn, 1.1);
      for (const q of R) { under(q); ring(q, 0.6, 1.0 * k * br, 1.4); flush(C.attn, 1.1); over(q, 0.5); column(q.sx, q.sy, 40, 2.2, 0.35 * k * br); flush(C.attnHot, 1.0); }
    },
    // a Praetorian called out of the frozen ranks onto the ground ('bossAttention' called): the rime cracking off him, white
    // flakes thrown out and falling, a gilt ring at his feet (he steps out standing)
    praetor_step(ctx) {
      const { t, Tq, seed } = ctx, u = ease(clamp01(t / 0.4)), k = clamp01((MORE.praetor_step - t) / 0.5);
      if (t < 0.2) { const f = 1 - t / 0.2; over(Tq, 0.6); disc(Tq.sx, Tq.sy - 24, 8 + 6 * (1 - f), 1.1 * f, 2); flush(C.snowHot, 1.3); }
      under(Tq); ring(Tq, 0.4 + 1.1 * u, 1.0 * k, 1.5); flush(C.attn, 1.1);
      over(Tq, 0.5); for (let i = 0; i < 12; i++) { const th = rnd(seed, i) * TAU, sp = 18 + 26 * rnd(seed, i + 3), tt = Math.min(t, 0.8); const x = Tq.sx + Math.cos(th) * sp * tt, y = Math.min(Tq.sy + 3, Tq.sy - 26 + Math.sin(th) * sp * 0.5 * tt - 30 * tt + 120 * tt * tt); disc(x, y, 1.3, 1.0 * k, 1); } flush(C.snowHot, 1.0);
    },
    // a Redhand crossbow turns to the company's side ('redhandTurn'): the Company's red flaring at their feet and gone
    // into a friend's ring (their ring is the party's after)
    ally_join(ctx) {
      const { t, Tq } = ctx, u = ease(clamp01(t / 0.4)), k = clamp01((MORE.ally_join - t) / 0.6);
      under(Tq); ring(Tq, 1.3 - 0.6 * u, 1.1 * k, 1.8); pool(Tq, 0.7, 0.25 * k); flush(C.redhand, 1.1);
      if (t < 0.5) { const f = 1 - t / 0.5; over(Tq, 0.5); column(Tq.sx, Tq.sy, 50 * u, 3, 0.7 * f); flush(C.redhand, 1.0); }
    },
    // a tallyman's weight strikes home ('combat' tally): a smaller mark on who it struck while it holds, a thin ring and
    // three notches, dimmer than the Clerk's own (he marks for more)
    tally_mark(ctx) {
      const { t, Tq, e } = ctx, life = e.life || MORE.tally_mark, k = clamp01(t / 0.12) * clamp01((life - t) / 0.4);
      if (t < 0.22) { const f = 1 - t / 0.22; over(Tq, 0.5); star(Tq.sx, Tq.sy - 26, 6 * f + 2, 1.0 * f); flush(C.tallyHot); }
      under(Tq); ring(Tq, 0.6, 0.6 * k, 1.1);
      for (let i = 0; i < 3; i++) { const th = -Math.PI / 2 - 0.5 + i * 0.5, [x0, y0] = on(Tq, 0.5, th), [x1, y1] = on(Tq, 0.75, th); seg(x0, y0, x1, y1, 0.8 * k, 0.8 * k, 0.4); }
      flush(C.tally, 0.9);
    },
    boss_vent(ctx) {
      const { t, k, Tq, seed } = ctx, s = clamp01(t / 0.12);
      over(Tq, 0.4); column(Tq.sx, Tq.sy, 34 * s * (1 - clamp01((t - 0.25) / 0.45)), 3.5, 1.2 * k); flush(C.slag, 1.1);
      under(Tq); ring(Tq, 0.4 + 1.1 * ease(clamp01(t / 0.35)), 1.1 * k, 1.6); pool(Tq, 0.9, 0.5 * k * k, 0, 1.2); flush(C.slag);
      over(Tq, 0.6);
      for (let i = 0; i < 10; i++) { const a = rnd(seed, i) * TAU, sp = 20 + 30 * rnd(seed, i + 3), tt = t - 0.04; if (tt <= 0) continue;
        const x = Tq.sx + Math.cos(a) * sp * tt, y = Tq.sy - 6 + Math.sin(a) * sp * 0.5 * tt - 90 * tt + 240 * tt * tt; if (y > Tq.sy + 4) continue; disc(x, y, 1.4, 1.2 * k, 1); }
      flush(C.slagHot, 1.1);
    },

    // ── Highmarch's (v1.154, docs/art-critic-pass-palace.md) ─────────────────────────────────────────────────────────
    // a blow turned by a tower shield ('combat' glance): a short white spark off the shield's face, four glints thrown off
    // it, and a ring of struck metal going out round it; small and quick, as it fires often in a shield wall
    glance(ctx) {
      const { t, Tq, seed } = ctx, u = clamp01(t / 0.22), x = Tq.sx + 7 + (rnd(seed, 1) - 0.5) * 4, y = Tq.sy - 20 + (rnd(seed, 2) - 0.5) * 6;
      over(Tq, 0.95);
      if (t < 0.09) { const f = 1 - t / 0.09; star(x, y, 4 + 5 * (1 - f), 1.6 * f); disc(x, y, 2.4, 1.2 * f, 1); }
      for (let i = 0; i < 4; i++) { const a = -Math.PI / 2 + (rnd(seed, i + 3) - 0.5) * 2.4, d0 = 2 + 10 * ease(u), d1 = d0 + 3 * (1 - u); seg(x + Math.cos(a) * d0, y + Math.sin(a) * d0 + 20 * t * t, x + Math.cos(a) * d1, y + Math.sin(a) * d1 + 20 * t * t, 0.2 * (1 - u), 1.2 * (1 - u)); }
      flush(C.glanceHot, 1.2);
      over(Tq, 0.9); oval(x, y, 3 + 8 * ease(u), 4 + 9 * ease(u), 0.8 * (1 - u), 1); flush(C.glance);
    },
    // the Champion calls his wall ('bossWall'): two gilt rings off him; the line drawn on the floor out from its middle
    // through the places he calls them to; at each place a tower shield's outline standing up in steel and a ring at its
    // foot, one after another along the line
    boss_wall(ctx) {
      const { t, k, Cq, R } = ctx;
      under(Cq); for (const d of [0, 0.16]) { const u = clamp01((t - d) / 0.45); if (u > 0 && u < 1) ring(Cq, 0.4 + 1.9 * ease(u), 1.15 * (1 - u), 1.6); } flush(C.gilt);
      if (t < 0.4) { over(Cq, 0.6); star(Cq.sx, Cq.sy - 50, 9, 1.2 * (1 - t / 0.4)); flush(C.gilt); }
      if (R.length > 1) {
        const s = ease(clamp01((t - 0.08) / 0.3)), m = (R.length - 1) / 2, g = k;
        for (let i = 0; i < R.length - 1; i++) {
          const a = R[i], b = R[i + 1], lo = Math.abs(i + 0.5 - m) / (m + 0.5); if (s <= lo) continue;
          const f = clamp01((s - lo) * (m + 0.5)); depth((a.key + b.key) / 2 - 0.25, (a.sy + b.sy) / 2, a.h);
          const cx = (a.sx + b.sx) / 2, cy = (a.sy + b.sy) / 2; seg(cx - (cx - a.sx) * f, cy - (cy - a.sy) * f, cx + (b.sx - cx) * f, cy + (b.sy - cy) * f, 1.4 * g, 1.4 * g, 1.8);   // (round 1: heavier, gilt on lit cobbles was lost)
          flush(C.gilt);
        }
      }
      R.forEach((q, i) => {
        const s = clamp01((t - 0.12 - i * 0.07) / 0.18); if (s <= 0) return;
        const f = k * (s < 1 ? s : 1), x = q.sx, y0 = q.sy - 4, y1 = q.sy - 4 - 30 * s;
        over(q, 0.55); seg(x - 8, y0, x - 8, y1, 1.0 * f, 1.0 * f, 0.9); seg(x + 8, y0, x + 8, y1, 1.0 * f, 1.0 * f, 0.9); seg(x - 8, y0, x + 8, y0, 0.8 * f, 0.8 * f, 0.9);
        oval(x, y1, 8, 3.5, 1.0 * f, 1, Math.PI, TAU); seg(x, y0 - 3, x, y1 + 2, 0.35 * f, 0.35 * f, 0.6);
        if (t - 0.12 - i * 0.07 < 0.3) star(x, (y0 + y1) / 2, 7, 1.2 * (1 - (t - 0.12 - i * 0.07) / 0.3));
        flush(C.steel, 1.2);
        under(q); ring(q, 0.35 + 0.35 * ease(s), 0.9 * f, 1.3); flush(C.gilt);
      });
    },
    // Lucan lifts his voice ('bossSing'): a thin pale column of song up from him, five notes rising off it, a ring
    // breathing out at his feet (his singing holds while it lasts: bossAuras; the ring going out: Luminati, world.js)
    boss_sing(ctx) {
      const { t, k, Cq } = ctx, s = clamp01(t / 0.25);
      over(Cq, 0.4); column(Cq.sx, Cq.sy, 74 * s, 2.6, 0.85 * k); flush(C.song);
      over(Cq, 0.75);
      for (let i = 0; i < 5; i++) { const v = clamp01(t * 1.3 - i * 0.12); if (v <= 0 || v >= 1) continue; const x = Cq.sx + Math.sin(i * 2.1 + v * 4) * 11, y = Cq.sy - 50 - v * 40; disc(x, y, 1.9, 1.4 * (1 - v), 1); seg(x + 1.9, y, x + 1.9, y - 7, 1.0 * (1 - v), 0.4 * (1 - v)); }
      flush(C.songHot, 1.2);
      under(Cq); { const u = clamp01(t / 0.55); ring(Cq, 0.4 + 1.3 * ease(u), 1.1 * (1 - u), 1.5); } flush(C.song);
    },
    // the song broken ('bossCanticle' broken: hurt enough while he sang, his breath goes): a dull crack of gold off him,
    // shards of it thrown out and falling, the notes dropping dark
    boss_song_broken(ctx) {
      const { t, k, Cq, seed } = ctx;
      if (t < 0.16) { const f = 1 - t / 0.16; over(Cq, 0.8); star(Cq.sx, Cq.sy - 44, 10 + 6 * (1 - f), 1.4 * f); disc(Cq.sx, Cq.sy - 44, 7, 0.8 * f, 1.4); flush(C.songHot, 1.2); }
      over(Cq, 0.7);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU + rnd(seed, i) * 0.4, sp = 34 + 40 * rnd(seed, i + 5), x0 = Cq.sx + Math.cos(a) * 8, y0 = Cq.sy - 44 + Math.sin(a) * 10;
        const x = x0 + Math.cos(a) * sp * t, y = y0 + Math.sin(a) * sp * 0.6 * t + 140 * t * t; seg(x, y, x - Math.cos(a + 1.2) * 4, y - Math.sin(a + 1.2) * 4, 0.9 * k, 0.3 * k, 0.6);
      }
      flush(C.song, 1.1);
      under(Cq); ring(Cq, 0.5 + 0.6 * ease(clamp01(t / 0.3)), 0.7 * k, 1.3); flush(C.song, 0.8);
    },
    // the song sung out ('bossCanticle' unbroken): the hall's fallen stand up as his where they fell, each in a pale gold
    // column with a ring at its feet, a wavering thread of the song from him to each
    boss_song_sung(ctx) {
      const { t, k, Cq, R } = ctx, s = clamp01(t / 0.3);
      for (const q of R) {
        if (t < 0.8 && Math.hypot(Cq.sx - q.sx, Cq.sy - q.sy) > 6) { over(q, 0.2); const g = 0.55 * (1 - t / 0.8), dx = q.sx - Cq.sx, dy = q.sy - Cq.sy;
          for (let i = 0; i <= 36; i++) { const u = i / 36, w = Math.sin(u * Math.PI * 4 - t * 14) * 3; mark(Cq.sx + dx * u - (dy / 60) * w, Cq.sy - 36 + dy * u + (dx / 60) * w - 8 * Math.sin(u * Math.PI), g); } flush(C.song); }
        over(q, 0.4); column(q.sx, q.sy, 64 * s, 3.4, 1.1 * k); flush(C.song);
        under(q); ring(q, 0.3 + 0.9 * ease(s), 1.0 * k, 1.4); pool(q, 0.55, 0.4 * k); flush(C.songHot);
      }
    },
    // Lucan sits down ('bossSpared'): quiet. No flash, no flourish: the song's last light settling, a few motes drifting
    // down round him, a faint ring drawing in to his feet
    boss_spared(ctx) {
      const { t, k, Cq, seed } = ctx, g = clamp01(t / 0.4) * k;
      over(Cq, 0.5);
      for (let i = 0; i < 9; i++) { const v = ((t * 0.35) + rnd(seed, i)) % 1, a = rnd(seed, i + 9) * TAU, r = 6 + 10 * rnd(seed, i + 17); disc(Cq.sx + Math.cos(a) * r, Cq.sy - 60 + v * 56 + Math.sin(a) * 3, 1.3, 0.55 * g * Math.sin(v * Math.PI), 1); }
      flush(C.song, 0.8);
      under(Cq); ring(Cq, 1.6 - 1.2 * ease(clamp01(t / 2.2)), 0.45 * g, 1.2); flush(C.song, 0.7);
    },
  };
  /** Oruth's anvil on the screen, from where he stands (FORGE_AT: in front of him; its depth a sim x + y, as a figure's) */
  const anvilOf = (Cq) => ({ sx: Cq.sx + (FORGE_AT.dx - FORGE_AT.dy) * 8, sy: Cq.sy + (FORGE_AT.dx + FORGE_AT.dy) * 4, h: Cq.h, key: Cq.key + FORGE_AT.dx + FORGE_AT.dy });
  // the firebolt in flight: a roaring head over the ordinary bolt's trail, embers shed behind it (renderer boltFx)
  function fireHead(pts, key, footY, baseH, now) {
    const h = pts[pts.length - 1]; if (!h) return;
    depth(key + 0.25, footY, baseH);
    disc(h.sx, h.sy, 11 + Math.sin(now / 40) * 1.5, 0.85, 1.7); disc(h.sx, h.sy, 4.2, 1.8, 0.8);   // (larger than the plain bolt's: in a real fight at first it passed for one)
    const p = pts[0], dx = h.sx - p.sx, dy = h.sy - p.sy;
    for (let i = 0; i < 10; i++) { const u = ((now / 260) + i / 10) % 1, wob = Math.sin(now / 50 + i * 2) * 3; disc(h.sx - dx * u * 1.6 + wob * 0.5, h.sy - dy * u * 1.6 + wob - u * 6, 1.4, 1.3 * (1 - u), 1); }
    flush(C.fire, 1.1);
    depth(key + 0.3, footY, baseH); star(h.sx, h.sy, 6, 0.9); flush(C.fireHot);
  }

  // ── the auras: what a skill leaves on someone while it lasts (the sim's state, read every frame) ───────────────
  const not = (/** @type {string} */ k) => !skip.includes(k);
  function auras(now, units) {
    const t = now / 1000;
    for (const v of units) {
      const u = v.u; if (!u) continue;
      const q = v;
      if (!v.foe) {
        const b = u.buff || {};
        if (b.wall > 0) { const f = Math.min(1, b.wall / 0.8); under(q);   // a ring of plates at the fighter's feet, turning slowly, a pulse going out
          for (let i = 0; i < 6; i++) { const a0 = i * TAU / 6 + t * 0.6; ring(q, 0.66, 0.9 * f, 1.6, 0, a0, a0 + TAU / 6 - 0.22); const [x, y] = on(q, 0.66, a0 + 0.2); seg(x, y, x, y - 7, 0.8 * f, 0.1 * f); }
          const p = (t % 1.2) / 1.2; ring(q, 0.66 + p * 0.7, 0.6 * f * (1 - p), 1.2); flush(C.wall); }
        if (b.smoke > 0) { const f = Math.min(1, b.smoke / 0.8);   // a cloud of smoke round them while it lasts (the owner, 2026-11-08: "smoke lingers for the duration of the buff, brighter")
          under(q); pool(q, 0.85, 0.32 * f, 0, 0.9); flush(C.smoke, 1.2); over(q, 0.4);
          for (let i = 0; i < 9; i++) { const a = t * 1.3 + i * 0.7, rr = 9 + 4 * Math.sin(t * 0.9 + i); disc(q.sx + Math.cos(a) * rr, q.sy - 8 - ((t * 8 + i * 5) % 34) + Math.sin(a) * 4, 4.6, 0.36 * f, 2); }
          flush(C.smoke); }
        if (b.bless > 0) { const f = Math.min(1, b.bless / 0.8); over(q, 0.8); oval(q.sx, q.sy - 52, 7.5, 2.6, (0.85 + 0.25 * Math.sin(t * 4)) * f, 1.1); flush(C.bless); }   // the halo
        if (b.breath > 0) { const f = Math.min(1, b.breath / 0.8); over(q, 0.5);   // leaves going up them
          for (let i = 0; i < 3; i++) { const v2 = ((t / 1.4) + i / 3) % 1, a = v2 * 8 + i * 2; disc(q.sx + Math.cos(a) * 9, q.sy - 4 - v2 * 46 + Math.sin(a) * 3, 1.3, 0.85 * f * (1 - v2), 1); }
          flush(C.breath); }
        if (u.ward > 0 && not('ward')) { over(q, 0.7);   // the dome, a light running round it
          const s = (t * 0.9) % 1; oval(q.sx, q.sy - 22, 13, 21, 0.22, 1); oval(q.sx, q.sy - 22, 13, 21, 0.6, 1.1, -Math.PI / 2 + s * TAU, -Math.PI / 2 + s * TAU + 0.9); oval(q.sx, q.sy - 4, 12, 4, 0.3, 1);   // (held quiet: on two or three of the party at once, brighter read as a wall of ovals)
          for (let i = 0; i < 3; i++) { const tw = Math.max(0, Math.sin(t * 5 + i * 2.2)); if (tw > 0.6) star(q.sx + Math.cos(i * 2.1) * 8, q.sy - 22 + Math.sin(i * 2.1) * 13, 3, (tw - 0.6) * 2); }
          flush(C.ward); }
      } else {
        if (u.dead || u.hp <= 0) continue;
        // (the proposed statuses, docs/skill-trees-proposal.md §2: drawn from the state once the sim keeps them)
        if (u.frozen > 0 && not('frozen')) { const f = Math.min(1, u.frozen / 0.3); over(q, 0.95); oval(q.sx, q.sy - 22, 12, 24, 0.9 * f, 1.3); for (let i = 0; i < 4; i++) { const tw = 0.5 + 0.5 * Math.sin(t * 6 + i * 2); star(q.sx - 8 + i * 5, q.sy - 40 + (i % 2) * 22, 3, tw * f); } flush(C.frostHot, 1.2); under(q); pool(q, 0.55, 0.45 * f); ring(q, 0.55, 0.8 * f, 1.3); flush(C.frost, 1.2); }
        if (u.rooted > 0) { const f = Math.min(1, u.rooted / 0.3); under(q); ring(q, 0.45, 0.8 * f, 1.3); flush(C.root, 1.2); over(q, 0.4); for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + 0.4, [x, y] = on(q, 0.4, a); seg(x, y, x + Math.sin(t * 2 + i) * 3, y - 14, 1.0 * f, 0.3 * f, 0.5); } flush(C.root, 1.2); }
        if (u.slow > 0 && not('slow')) { const f = Math.min(1, u.slow / 0.6); under(q); ring(q, 0.45, 0.6 * f, 1.1); pool(q, 0.4, 0.25 * f); flush(C.frost);   // rime at the feet, snow falling on them
          over(q, 0.5); for (let i = 0; i < 5; i++) { const v2 = ((t * 0.7) + i / 5) % 1, x = q.sx - 9 + i * 4.5 + Math.sin(t * 2 + i) * 2.5, y = q.sy - 48 + v2 * 40;   // snowflakes falling on them, big enough to read (the owner, 2026-11-08: "bigger falling snow flakes")
            star(x, y, 2.6, 0.9 * f * (1 - v2 * 0.7)); disc(x, y, 1.2, 0.9 * f * (1 - v2 * 0.7), 1); } flush(C.frostHot, 1.2); }
        if (u.poison && u.poison.t > 0 && not('poison')) { const f = Math.min(1, u.poison.t / 0.6); over(q, 0.5);   // bubbles going up off them, a sick glow under
          for (let i = 0; i < 3; i++) { const v2 = ((t * 1.1) + i / 3) % 1; disc(q.sx - 5 + i * 5, q.sy - 30 - v2 * 18, 1.2 + v2, 0.8 * f * (1 - v2), 1); }
          flush(C.venom); under(q); pool(q, 0.35, 0.35 * f); flush(C.venom); }
        if (u.drain && u.drain.n > 0 && u.drain.t > 0) { over(q, 0.6);   // the stacks: a mote apiece circling them
          for (let i = 0; i < u.drain.n; i++) { const a = t * 3.2 + i * TAU / u.drain.n; disc(q.sx + Math.cos(a) * 10, q.sy - 26 + Math.sin(a) * 4, 1.4, 1.0, 1); }
          flush(C.drain); }
        if (u.hex && u.hex.t > 0) { const f = Math.min(1, u.hex.t / 0.6); under(q);   // a mark under them, and the life sinking out
          ring(q, 0.42, 0.6 * f, 1); for (let i = 0; i < 3; i++) { const a = t * 0.8 + i * TAU / 3, [x, y] = on(q, 0.42, a); disc(x, y, 1.3, 0.9 * f, 1); } flush(C.hex);
          over(q, 0.5); for (let i = 0; i < 2; i++) { const v2 = ((t * 0.7) + i / 2) % 1; disc(q.sx + (i ? 4 : -4), q.sy - 40 + v2 * 30, 1.3, 0.7 * f * (1 - v2), 1); } flush(C.hexV); }
      }
    }
  }

  // ── what holds through a boss fight (the sim's state, every frame) ──────────────────────────────────────────────
  //   the Standard's line: a ring of its reach turning on the floor round it, and over each of the Ashbound it covers
  //     (battle.js halved: they take half) a small shield of its light, a thread back to it;
  //   Teague's lit cage: the lantern burning, and while he's hurt its light drawn along a thread into him (he mends);
  //   Garrow's men: while they stand, a red thread from each to him and a shield over him (he takes half);
  //   the Choir's singing: notes going up off each singer, and the hall's dead mending in their light (motes rising).
  function bossAuras(now, units, at) {
    const t = now / 1000, up = (o) => o && o.u && o.u.hp > 0 && !o.u.dead;
    const foes = units.filter((v) => v.foe && up(v));
    for (const v of foes) {
      const u = v.u;
      if (u.boss === 'standard') {
        under(v); for (let i = 0; i < 12; i++) { const a0 = (i * TAU) / 12 + t * 0.25; ring(v, LINE_R, 0.8, 1.4, 0, a0, a0 + TAU / 24); } flush(C.line);
        for (const o of foes) {
          if (o === v || o.u.boss || !o.u.undead || Math.hypot(o.u.x - u.x, o.u.y - u.y) >= LINE_R) continue;
          over(o, 0.7); const y = o.sy - 50, x = o.sx, pu = 0.75 + 0.25 * Math.sin(t * 3 + o.u.id);
          oval(x, y, 5, 6, 1.3 * pu, 1.1, -0.15, Math.PI + 0.15); seg(x - 5, y, x + 5, y, 1.3 * pu, 1.3 * pu, 0.5); seg(x, y - 1, x, y + 6, 0.9 * pu, 0.9 * pu);   // a small shield
          seg(v.sx, v.sy - 56, o.sx, o.sy - 46, 0.45, 0.15, 0.4); flush(C.line);
        }
      }
      if (u.kind === 'lantern') {
        const owner = at.get('e' + u.owner);
        over(v, 0.9); const b = 0.8 + 0.2 * Math.sin(t * 7) * Math.sin(t * 3.1); disc(v.sx, v.sy - 14, 11, 0.8 * b, 1.6); disc(v.sx, v.sy - 14, 3, 1.6 * b, 0.8); star(v.sx, v.sy - 14, 6, 0.7 * b); flush(C.cage);
        if (up(owner)) {
          const hurt = owner.u.hp < owner.u.maxHp, x0 = v.sx, y0 = v.sy - 14, x1 = owner.sx, y1 = owner.sy - 30;
          over(owner, 0.9); seg(x0, y0, x1, y1, 0.45, 0.3, 0.4);
          for (let i = 0; i < 6; i++) { const s = (t * (hurt ? 1.2 : 0.4) + i / 6) % 1; disc(x0 + (x1 - x0) * s, y0 + (y1 - y0) * s - Math.sin(s * Math.PI) * 6, 1.6, (hurt ? 1.3 : 0.5) * Math.sin(s * Math.PI), 1); }   // (faster and brighter while he mends)
          if (hurt) { const p = (t % 0.9) / 0.9; oval(x1, y1 + 8, 9 + 6 * p, 12 + 6 * p, 0.9 * (1 - p), 1); }
          flush(C.cageHot);
        }
      }
      if (u.boss && u.guards && u.guards.length) {
        const g = u.guards.map((id) => at.get('e' + id)).filter(up);
        if (g.length) {
          over(v, 0.3); for (const o of g) { const f = 0.3 + 0.12 * Math.sin(t * 4 + o.u.id); seg(o.sx, o.sy - 26, v.sx, v.sy - 34, f, f * 0.5, 0.3); }
          const x = v.sx, y = v.sy - 66, pu = 0.8 + 0.2 * Math.sin(t * 5);
          oval(x, y, 6, 7.5, 1.4 * pu, 1.1, -0.15, Math.PI + 0.15); seg(x - 6, y, x + 6, y, 1.4 * pu, 1.4 * pu, 0.5); flush(C.call);
        }
      }
      if (u.singer != null && !(u.spawn > 0) && up(at.get('e' + u.singer))) {
        over(v, 0.6); for (let i = 0; i < 4; i++) { const s = (t * 0.55 + i / 4) % 1, x = v.sx + Math.sin(s * 9 + i) * 7, y = v.sy - 40 - s * 38; disc(x, y, 1.8, 1.4 * Math.sin(s * Math.PI), 1); seg(x + 1.8, y, x + 1.8, y - 6, 1.1 * Math.sin(s * Math.PI), 0.4 * Math.sin(s * Math.PI)); }
        flush(C.singHot); under(v); { const p = (t % 1.4) / 1.4; ring(v, 0.4 + 0.9 * p, 0.9 * (1 - p), 1.3); } flush(C.sing);   // (her song going out over the floor)
      }
    }
    // (v1.154) Lucan singing (battle.js e.singing, the Canticle): notes going up off him while he sings, a slow breath of
    // gold out over the floor at his feet; the Champion while his wall holds (two or more of it standing unheld: battle.js
    // shieldK): a gilt thread from each of the wall to him and a shield over him, his front covered
    for (const v of foes) {
      const u = v.u; if (!u.boss) continue;
      if (u.singing > 0) {
        over(v, 0.6); for (let i = 0; i < 4; i++) { const s = (t * 0.6 + i / 4) % 1, x = v.sx + Math.sin(s * 8 + i * 1.7) * 9, y = v.sy - 52 - s * 40; disc(x, y, 1.8, 1.3 * Math.sin(s * Math.PI), 1); seg(x + 1.8, y, x + 1.8, y - 6, 1.0 * Math.sin(s * Math.PI), 0.4 * Math.sin(s * Math.PI)); }
        flush(C.songHot); under(v); { const p = (t % 1.2) / 1.2; ring(v, 0.5 + 1.0 * p, 0.8 * (1 - p), 1.3); } flush(C.song);
      }
      if (u.wallUp > 0) {
        const wall = foes.filter((o) => o.u.wallOf === u.id && !(o.u.stun > 0 || o.u.frozen > 0 || o.u.knocked > 0));
        if (wall.length >= 2) {
          over(v, 0.3); for (const o of wall) { const f = 0.3 + 0.12 * Math.sin(t * 4 + o.u.id); seg(o.sx, o.sy - 26, v.sx, v.sy - 34, f, f * 0.5, 0.3); }
          const x = v.sx, y = v.sy - 68, pu = 0.8 + 0.2 * Math.sin(t * 5);
          oval(x, y, 6, 7.5, 1.4 * pu, 1.1, -0.15, Math.PI + 0.15); seg(x - 6, y, x + 6, y, 1.4 * pu, 1.4 * pu, 0.5); flush(C.gilt);
        }
      }
    }
    // (H4) the guard-lamp down, its guard shielding it (battle.js e.shieldBy: the Praetorians standing within 4 tiles take a
    // share of every blow on it): a thread of its light from the lamp to each and a small shield over each of them; and the
    // Glass Legate's held (renderer's `held`: e.attnUntil not yet past), a gilt ring at their feet, their post
    for (const v of foes) {
      const u = v.u;
      if (u.kind === 'guard_lamp' && !u.hung && u.shieldBy && u.shieldBy.length) {
        const g = u.shieldBy.map((id) => at.get('e' + id)).filter(up);
        if (g.length) {
          over(v, 0.3); for (const o of g) { const f = 0.35 + 0.15 * Math.sin(t * 4 + o.u.id); seg(o.sx, o.sy - 30, v.sx, v.sy - 40, f, f * 0.6, 0.35);
            const x = o.sx, y = o.sy - 58, pu = 0.8 + 0.2 * Math.sin(t * 5 + o.u.id); oval(x, y, 5, 6, 1.2 * pu, 1.1, -0.15, Math.PI + 0.15); seg(x - 5, y, x + 5, y, 1.2 * pu, 1.2 * pu, 0.5); }
          flush(C.lamp);
        }
      }
      if (v.held) { under(v); ring(v, 0.55, 0.9 + 0.1 * Math.sin(t * 6), 1.3); flush(C.attn, 1.0); }
    }
    // (T6, the Ember Pit) Lucan singing the last verse (battle.lucan: an ally, u.lucan, singing, verse 0..1): the voice made
    // visible. Its share sung a ring at his feet filling round him (the time left reads as the gap); his breath going out from
    // him in arcs of clear light toward the vessel, more of them and further as the verse goes on, each fading where it reaches;
    // motes going up off him. Bound before it, a dim cord of the zealots' fire from each guard to him
    for (const v of units) {
      const u = v.u; if (!u || !u.lucan || v.foe || u.down) continue;
      const ves = foes.find((o) => o.u.kind === 'the_vessel');
      if (u.singing) {
        const p = clamp01(u.verse || 0), br = 0.85 + 0.15 * Math.sin(t * 6);
        // (round 1: at 0.95 and its arcs a pixel and a half, the voice was lost in the melee round the vessel: wider, brighter,
        // and a column of it standing over him)
        under(v); ring(v, 1.25, 0.45, 1.4); ring(v, 1.25, 1.4 * br, 2.4, 0, -Math.PI / 2, -Math.PI / 2 + TAU * p); flush(C.verse, 1.3);
        over(v, 0.5); column(v.sx, v.sy - 10, 46 + 30 * p, 2 + 2 * p, 0.35 + 0.35 * p); flush(C.verseHot, 1.1);
        if (ves) { over(v, 0.5); const n = 2 + Math.floor(p * 4), dx = ves.sx - v.sx, dy = (ves.sy - 40) - (v.sy - 44), L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
          for (let i = 0; i < n; i++) { const q = (t * (0.45 + 0.25 * p) + i / n) % 1, reach = 0.35 + 0.65 * p; if (q > reach) continue; const cx = v.sx + dx * q, cy = v.sy - 44 + dy * q, w = 6 + 10 * q, a = (1.1 - 0.7 * q / reach) * (0.6 + 0.6 * p);
            for (let j = -6; j <= 6; j++) { const f = j / 6, x = cx + nx * w * f + (dx / L) * (1 - f * f) * 5, y = cy + ny * w * f + (dy / L) * (1 - f * f) * 5; disc(x, y, 3.0, 1.15 * a * (1 - Math.abs(f) * 0.5), 1); disc(x, y, 1.3, 1.6 * a * (1 - Math.abs(f) * 0.6), 1); } }
          // (the final pass, the throne critic: the arcs read thin with the party's numbers over them: each a broad glow with a
          // hot core now, and a thread of the voice from him to the vessel under them, so its line reads between the arcs)
          seg(v.sx, v.sy - 44, v.sx + dx * (0.35 + 0.65 * p), v.sy - 44 + dy * (0.35 + 0.65 * p), 0.5 + 0.3 * p, 0.15, 0.8 + 0.6 * p);
          flush(C.verseHot, 1.1); }
        over(v, 0.6); for (let i = 0; i < 4; i++) { const q = (t * 0.6 + i / 4) % 1, x = v.sx + Math.sin(q * 8 + i * 1.7) * 8, y = v.sy - 48 - q * 36; disc(x, y, 1.6, 1.2 * Math.sin(q * Math.PI), 1); } flush(C.verse, 1.0);
      } else if (u.bound) {
        for (const o of foes) { if (o.u.guardOf !== u.id) continue; over(o, 0.3); const f = 0.25 + 0.1 * Math.sin(t * 4 + o.u.id); seg(o.sx, o.sy - 26, v.sx, v.sy - 26, f, f * 0.5, 0.35); flush(C.vessel, 0.9); }
      }
    }
    // the dead mending while one sings
    const singing = foes.some((v) => v.u.singer != null && !(v.u.spawn > 0) && up(at.get('e' + v.u.singer)));
    if (singing) for (const v of foes) {
      if (!v.u.undead || v.u.hp >= v.u.maxHp) continue;
      over(v, 0.5); for (let i = 0; i < 4; i++) { const s = (t * 0.7 + i / 4 + v.u.id * 0.13) % 1; disc(v.sx + (i - 1.5) * 5, v.sy - 6 - s * 38, 1.5, 1.1 * (1 - s), 1); } flush(C.sing);
    }
  }

  const api = {
    /** a skill's moment begins (the sim's 'skill' event) @param {any} e @param {number} now (−1: when it's first drawn) */
    event(e, now) {
      if (!MOMENT[e.id]) return;
      if (e.id === 'glance') { let g = 0; for (let i = live.length - 1; i >= 0; i--) if (live[i].e.id === 'glance' && ++g >= GLANCE_MAX) live.splice(i, 1); }
      live.push({ e, t0: now, seed: (n++ % 997) + 1 }); if (live.length > 40) live.shift();
    },
    /** the fight's other moments (a ward breaking, a level gained, a boss's mechanic): the renderer hands its event as a
     *  moment's { id: 'ward_break' | 'level_up' | 'boss_…', by, foeBy (the one it starts from is a foe), tid, ally, x, y,
     *  tx, ty, reached } @param {any} e @param {number} now */
    moment(e, now) { this.event(e, now); },
    /** a moment ended before its time (Oruth's work, done or spoiled: 'bossAnvil') @param {string} id @param {number} by */
    end(id, by) { for (let i = live.length - 1; i >= 0; i--) if (live[i].e.id === id && live[i].e.by === by) live.splice(i, 1); },
    /** every moment of these kinds ended, whoever's (a fight over: the Reeve's Clerk's mark has nothing to strike it
     *  off when the party walks out, v1.167) @param {string[]} ids */
    endAll(ids) { for (let i = live.length - 1; i >= 0; i--) if (ids.includes(live[i].e.id)) live.splice(i, 1); },
    /** a foe's wind-up cut (battle.js 'interrupt': a stun, a freeze, a knockdown): its warning goes, the blow never comes @param {number} by */
    cut(by) { for (let i = live.length - 1; i >= 0; i--) if (live[i].e.id === 'warn' && live[i].e.by === by) live.splice(i, 1); },
    /** every moment under way and every aura, this frame. units: the figures drawn ({ u, foe, sx, sy, h, key }), for
     *  following who's in it and drawing what they carry @param {number} now @param {Function} proj @param {any[]} units */
    draw(now, proj, units) {
      const at = new Map(); for (const v of units) if (v.u && v.u.id != null) at.set((v.foe ? 'e' : 'p') + v.u.id, v);
      const foes = units.filter((v) => v.foe && v.u && !v.u.dead && v.u.hp > 0);
      auras(now, units); gainK = BOSS; bossAuras(now, units, at); gainK = 1;
      for (let i = live.length - 1; i >= 0; i--) {
        const L = live[i]; if (L.t0 < 0) L.t0 = now;   // (a moment from outside the renderer: fightMoment, its clock from its first frame)
        const e = L.e, t = (now - L.t0) / 1000, life = e.life || LIFE[e.id] || MORE[e.id] || PROPOSED[e.id] || 1;
        if (t >= life) { live.splice(i, 1); continue; } if (t < 0) continue;
        const Cq = find(at, !!e.foeBy, e.by, e.x, e.y, proj), Tq = find(at, !e.ally, BURNS_THERE.has(e.id) && e.at === 'land' ? null : e.tid, e.tx, e.ty, proj);
        const R = (e.reached || []).map((o) => find(at, e.id !== 'bless' && e.id !== 'ancestors_breath', o.id, o.x, o.y, proj));
        gainK = e.id.startsWith('boss_') ? BOSS : 1;
        MOMENT[e.id]({ t, k: 1 - t / life, Cq, Tq, R, e, at: e.at, foes, seed: L.seed, mem: L, P: proj });
        gainK = 1;
      }
    },
    fireHead,
    /** (for checks) the moments under way */
    get live() { return live.length; },
  };
  current = api;
  return api;
}
/** the renderer's skill effects, the one made last (fightMoment hands it moments) */
let current = null;
/**
 * a fight's moment from outside the renderer (render3d/hybrid.js: Highmarch's shield glances, the Champion's wall, Lucan's
 * song and his sitting down), drawn as the renderer's own are; its clock starts at the next frame drawn. Shapes as
 * renderer.js moment()'s: { id, by, foeBy, tid, ally, x, y, tx, ty, reached, life? } @param {any} e
 */
export function fightMoment(e) { if (current) current.event(e, -1); }
