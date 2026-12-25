// flags.js — the AAA look (a PROTOTYPE, docs/aaa-look-proposal.md), off by default: which of its parts are on for this
// page. The owner, 2026-12-24: "Evaluate the graphics, lighting, assets, models, fx and animations - propose and prototype
// major improvements for AAA quality." Presentation only: nothing here reaches the sim.
//
// On by ?look=aaa (all of it), ?look=ground,light (those parts alone, to judge or time one), ?look=classic (off), else as
// the menu's Developer → Prototypes → AAA look left it on this device (render3d/settings.js lookAaa: the same rule).
// Read once, as the module loads: a part patches materials and levels as they're built, so a change reloads the page.
// With a part off its code must not run at all. (Four faults of the shipped picture were mended with no flag as this was
// built: the sun's shadow box at its 34 units, no bokeh discs, a fire's light on Quality low, Frost Nova where it lands.)

// the parts, each a module (or a few) of this folder:
//   light: tone, the key (outdoors and underground), its shadow · ground: the splat, steady texels, relief · water ·
//   figures: their shader, contact shadow, build · deep: what lies round a dungeon's rooms · land: massifs, the gust on trees
//   and cloth · fx: the fights' effects · life: capes, breath, the camera (and ?motion=arpg with it)
export const PARTS = ['light', 'ground', 'water', 'figures', 'deep', 'land', 'fx', 'life'];

const wanted = (() => {
  if (typeof location === 'undefined') return new Set();
  let v = new URLSearchParams(location.search).get('look');
  if (!v) { try { v = JSON.parse(localStorage.getItem('emberfall.graphics') || '{}')?.look || ''; } catch { v = ''; } }
  if (v === 'aaa') return new Set(PARTS);
  return new Set(v.split(',').filter((p) => PARTS.includes(p)));
})();

/** whether a part of the look is on @param {string} part */
export const look = (part) => wanted.has(part);
/** whether any of it is */
export const LOOK_ANY = wanted.size > 0;
/** the parts on, for the captures' logs */
export const lookParts = () => [...wanted];
