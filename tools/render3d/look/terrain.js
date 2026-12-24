// terrain.js — the AAA look's ground and water, put in Luminati's reach (a PROTOTYPE, docs/aaa-look-proposal.md; parts
// `ground` and `water`, look/flags.js). Luminati's TileMap.js, Water.js and WaterShore.js ask globalThis for these at a few
// places (ground.tags.mjs); with a part off they aren't there, and Luminati builds, compiles and draws what it did.
// world.js imports this once, and tells it the menu's Quality (lookQuality).
import { look } from './flags.js';
import { splatMaterial, layersOf, lookLow } from './splat.js';
import { bentOf, bentTop, bentSides, heightAt, spreadWater } from './shore.js';
import { waterFragment, waterAir, REACH } from './water.js';

const GROUND = look('ground'), WATER = look('water');
/** the menu's Quality for the two shaders @param {string} q */
export const lookQuality = (q) => { lookLow.value = q === 'low' ? 1 : 0; };

/** a land's or a town's own water, over Luminati's blue (world.js, as its airs are set) @param {any} world @param {string} region */
export const lookWater = (world, region) => { if (WATER) waterAir(world?.water?.uniforms, region); };

/** what we keep of each tile map: its bent ground (or null), its splat's layers @type {WeakMap<any, { bent: import('./shore.js').Bent | null, layers: Map<string, number>, ground: (t: any) => number, isBent: (t: any) => boolean }>} */
const KEPT = new WeakMap();
function kept(tm) {
  let k = KEPT.get(tm); if (k) return k;
  const bent = WATER ? bentOf(tm) : null, W = tm.width;
  // (a tile's ground: the bent ground is one, at the open ground's height, 2; anything else its own height)
  k = { bent, isBent: (t) => !!bent && bent.on[t.j * W + t.i] === 1, layers: GROUND ? layersOf(tm) : new Map(), ground: (t) => (bent && bent.flat[t.j * W + t.i] === bent.flat[t.j * W + t.i] ? 2 : t.level) };
  KEPT.set(tm, k);
  if (bent) tm._emberH = (t, x, z) => heightAt(bent, tm, t, x, z);   // (Luminati's own answers, getHeight and _topAt, from it: feet, props, shade)
  return k;
}

/** a tile's top in Luminati's own shade (its _aoTop, _tint, _wetness), on the bent ground or flat, for the splat or its own material */
function top(tm, t) {
  const name = t.type.top; if (!name) return true;
  const k = kept(tm), b = k.bent, at = t.j * tm.width + t.i, on = !!b && b.on[at] === 1, layer = k.layers.get(name);
  if (layer === undefined && !on && !(b && b.flat[at] === b.flat[at] && b.flat[at] !== t.h)) return false;
  const units = tm.textures.meta(name).units, m = tm._builder(layer === undefined ? `${t.type.uvVariation === false ? 'topX' : 'top'}:${name}` : 'top:~splat', t), uv = tm._tmpUV, base = m.count, tintAmt = t.water ? 0.4 : 1, wl = tm.waterLevel;
  const put = (x, y, z, nx, ny, nz) => {
    if (layer === undefined) tm._topUV(t, x, z, units, uv); else { uv.u = t.i + 0.5; uv.v = t.j + 0.5; }   // (the splat finds its texels by the world; its uv says which tile it is, the same at every corner)
    const ao0 = tm._aoTop(x, z, y), ao = on ? 1 - (1 - ao0) * 0.3 : ao0, tint = tm._tint(x, z, tintAmt);
    let wet = t.water || on ? 0 : tm._wetness(x, z, t.h) * 0.2;
    if (on && layer === undefined && b.wet[at]) wet = 0.24 * Math.max(0, Math.min(1, (wl + 0.24 - y) / 0.16));   // (a dark wet band just over the waterline, and all below it; the splat draws its own, a texel at a time)
    m.v(x, y, z, nx, ny, nz, uv.u, uv.v, tint[0] * Math.pow(ao, 1.08) * (1 - wet * 1.1), tint[1] * ao * (1 - wet), tint[2] * Math.pow(ao, 0.9) * (1 - wet * 0.6));
  };
  if (on) bentTop(b, tm, t, put);
  else { const y = b && b.flat[at] === b.flat[at] ? b.flat[at] : t.h; for (let r = 0; r <= 4; r++) for (let c = 0; c <= 4; c++) put(t.i + c / 4, y, t.j + r / 4, 0, 1, 0); }
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) { const a = base + r * 5 + c; m.quad(a, a + 5, a + 6, a + 1); }
  return true;
}

if (GROUND || WATER) Object.assign(globalThis, {
  __emberTops: {
    /** the grass's fringe decals left out: the splat's own edge has the blades */
    splat: GROUND,
    top,
    sides: (tm, t, F) => { const b = kept(tm).bent; return !!b && bentSides(b, tm, t, F); },
    material(tm) { let m = tm._materials.get('terrain:~splat'); if (!m) tm._materials.set('terrain:~splat', (m = splatMaterial(tm, kept(tm)))); return m; },
  },
});
if (WATER) Object.assign(globalThis, {
  __emberWater: (frag, uniforms) => waterFragment(frag, uniforms, lookLow),
  __emberShore: {
    reach: REACH,
    /** the water's own tiles read: spread onto the bent banks */
    spread(water) { const b = kept(water.tileMap).bent; if (b) spreadWater(b, water); },
    /** the bent ground for the shore's bake (a worker's: a copy goes with it) */
    input(tm, copy) { const b = kept(tm).bent; return b ? { lat: copy ? b.h.slice() : b.h } : null; },
    /** the ground cover (tufts, reeds, pebbles) stood on the bent ground, none left under the water */
    stand(tm, list) {
      const b = kept(tm).bent; if (!b) return list; const out = [];
      for (const it of list) { const t = tm.tileAt(Math.floor(it.x), Math.floor(it.z)); if (!t || !(it.y >= 0)) { out.push(it); continue; } const y = heightAt(b, tm, t, it.x, it.z); if (b.wet[t.j * tm.width + t.i] && y < tm.waterLevel - 0.06) continue; out.push(y === it.y ? it : { ...it, y }); }
      return out;
    },
  },
});
