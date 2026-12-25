// terrain.js — the AAA look's ground and water, put in Luminati's reach (a PROTOTYPE, docs/aaa-look-proposal.md; parts
// `ground` and `water`, look/flags.js). Luminati's TileMap.js, Water.js and WaterShore.js ask globalThis for these at a few
// places (ground.tags.mjs); with a part off they aren't there, and Luminati builds, compiles and draws what it did.
// world.js imports this once, and tells it the menu's Quality (lookQuality).
import { addSnowCover } from '../../src/game/SnowCover.js';
import { look } from './flags.js';
import { splatMaterial, outerMaterial, takes, layersOf, lookLow, splatLow } from './splat.js';
import { Color } from 'three';
import { PAST_LIFT, outerEase, topLook, tileNoise, hash2 } from './groundmath.js';
import { bentOf, bentTop, bentSides, heightAt, spreadWater } from './shore.js';
import { waterFragment, waterAir, waterSea, REACH } from './water.js';
export { waterSea };

const GROUND = look('ground'), WATER = look('water');
/** the menu's Quality for the two shaders @param {string} q */
export const lookQuality = (q) => splatLow(q === 'low');

/** a land's or a town's own water, over Luminati's blue (world.js, as its airs are set) @param {any} world @param {string} region */
export const lookWater = (world, region) => { if (WATER) waterAir(world?.water?.uniforms, region); };

/**
 * The land round the level (Luminati's OuterGround: a plain texture, laid a hand's breadth under the edge and darkened
 * toward it) in the splat too, once a level: its rim brought up to the edge tiles' height, its colour and its slope eased
 * in from theirs, what each edge tile wears run on into it. world.js calls it once the level's airs have named its texture
 * @param {any} world @param {any} tm
 */
export function lookOuter(world, tm) {
  const og = world?.outerGround; if (!GROUND || !og || !tm || og.userData.splat) return;
  const name = String(og.material?.name || '').replace(/^luminati:/, ''); if (!takes(tm.textures, name)) return;
  og.userData.splat = true; const m = outerMaterial(tm, name); og.material = m; addSnowCover(m, 'ground');
  const g = og.geometry, P = g.attributes.position, C = g.attributes.color, T = g.attributes.uv, W = tm.width, D = tm.depth, past = m.userData.past;
  g.addEventListener('dispose', () => m.dispose());
  for (let k = 0; k < P.count; k++) {
    const x = P.getX(k), z = P.getZ(k), d = Math.hypot(Math.max(0, -x, x - W), Math.max(0, -z, z - D)), e = outerEase(d);
    T.setXY(k, Math.max(0.5, Math.min(W + 2 * past - 0.5, x + past)), Math.max(0.5, Math.min(D + 2 * past - 0.5, z + past)));   // (which tile it is, as the tops' own: held at the map's last past it, the land's own top)
    if (e <= 0) continue;
    P.setY(k, P.getY(k) + PAST_LIFT * e);
    const t = tm._tint(x, z, 1); C.setXYZ(k, C.getX(k) + (t[0] - C.getX(k)) * e, C.getY(k) + (t[1] - C.getY(k)) * e, C.getZ(k) + (t[2] - C.getZ(k)) * e);
  }
  P.needsUpdate = C.needsUpdate = T.needsUpdate = true; outerFlat(og, tm);
}
/** its slope eased to the level at the edge (again after its heights are worked over: world.js seaAir) @param {any} og @param {any} tm */
export function outerFlat(og, tm) {
  if (!og?.userData.splat) return; const P = og.geometry.attributes.position, N = og.geometry.attributes.normal, W = tm.width, D = tm.depth;
  for (let k = 0; k < P.count; k++) { const x = P.getX(k), z = P.getZ(k), e = outerEase(Math.hypot(Math.max(0, -x, x - W), Math.max(0, -z, z - D))); if (e <= 0) continue; const nx = N.getX(k) * (1 - e), nz = N.getZ(k) * (1 - e), ny = N.getY(k) * (1 - e) + e, l = Math.hypot(nx, ny, nz) || 1; N.setXYZ(k, nx / l, ny / l, nz / l); }
  N.needsUpdate = true;
}

/** what we keep of each tile map: its bent ground (or null), its splat's layers @type {WeakMap<any, { bent: import('./shore.js').Bent | null, layers: Map<string, number>, ground: (t: any) => number, isBent: (t: any) => boolean, open: Uint8Array }>} */
const KEPT = new WeakMap();
/** the tiles with nothing near enough and high enough to shade them (Luminati's _aoTop looks AO_RANGE, two units, round each of a
 *  tile's 25 corners, eight ways: a third of a land's build, and most of a land is open): their shade is 1, unasked
 * @param {any} tm @param {any} bent @returns {Uint8Array} */
function openOf(tm, bent) {
  const W = tm.width, D = tm.depth, H = new Float32Array(W * D).fill(-1e9), R = 2, row = new Float32Array(W * D), out = new Uint8Array(W * D);
  tm.forEachTile((i, j, t) => { const k = j * W + i; H[k] = t.stairs ? 1e9 : bent && bent.on[k] ? 1e9 : bent && bent.flat[k] === bent.flat[k] ? bent.flat[k] : t.h; });
  for (let j = 0; j < D; j++) for (let i = 0; i < W; i++) { let m = -1e9; for (let x = Math.max(0, i - R); x <= Math.min(W - 1, i + R); x++) m = Math.max(m, H[j * W + x]); row[j * W + i] = m; }
  for (let j = 0; j < D; j++) for (let i = 0; i < W; i++) { let m = -1e9; for (let y = Math.max(0, j - R); y <= Math.min(D - 1, j + R); y++) m = Math.max(m, row[y * W + i]); out[j * W + i] = m <= H[j * W + i] + 0.02 && m < 1e8 ? 1 : 0; }
  return out;
}
function kept(tm) {
  let k = KEPT.get(tm); if (k) return k;
  const bent = WATER ? bentOf(tm) : null, W = tm.width;
  // (a tile's ground: the bent ground is one, at the open ground's height, 2; anything else its own height)
  k = { bent, isBent: (t) => !!bent && bent.on[t.j * W + t.i] === 1, layers: GROUND ? layersOf(tm) : new Map(), ground: (t) => (bent && bent.flat[t.j * W + t.i] === bent.flat[t.j * W + t.i] ? 2 : t.level) };
  k.open = openOf(tm, bent);
  KEPT.set(tm, k);
  if (bent) tm._emberH = (t, x, z) => heightAt(bent, tm, t, x, z);   // (Luminati's own answers, getHeight and _topAt, from it: feet, props, shade)
  return k;
}

/** a tile's top in Luminati's own shade (its _aoTop, _tint, _wetness), on the bent ground or flat, for the splat or its own material */
function top(tm, t) {
  const name = t.type.top; if (!name) return true;
  const k = kept(tm), b = k.bent, at = t.j * tm.width + t.i, on = !!b && b.on[at] === 1, layer = k.layers.get(name);
  if (layer === undefined && !on && !(b && b.flat[at] === b.flat[at] && b.flat[at] !== t.h)) return false;
  const units = tm.textures.meta(name).units, m = tm._builder(layer === undefined ? `${t.type.uvVariation === false ? 'topX' : 'top'}:${name}` : 'top:~splat', t), uv = tm._tmpUV, base = m.count, clear = k.open[at] === 1, tintAmt = t.water ? 0.4 : 1, wl = tm.waterLevel;
  const put = (x, y, z, nx, ny, nz) => {
    if (layer === undefined) tm._topUV(t, x, z, units, uv); else { uv.u = t.i + 0.5; uv.v = t.j + 0.5; }   // (the splat finds its texels by the world; its uv says which tile it is, the same at every corner)
    const ao0 = clear ? 1 : tm._aoTop(x, z, y), ao = on ? 1 - (1 - ao0) * 0.3 : ao0, tint = tm._tint(x, z, tintAmt);
    let wet = t.water || on ? 0 : tm._wetness(x, z, t.h) * 0.2;
    if (on && layer === undefined && b.wet[at]) wet = 0.24 * Math.max(0, Math.min(1, (wl + 0.24 - y) / 0.16));   // (a dark wet band just over the waterline, and all below it; the splat draws its own, a texel at a time)
    m.v(x, y, z, nx, ny, nz, uv.u, uv.v, tint[0] * Math.pow(ao, 1.08) * (1 - wet * 1.1), tint[1] * ao * (1 - wet), tint[2] * Math.pow(ao, 0.9) * (1 - wet * 0.6));
  };
  if (on) bentTop(b, tm, t, put);
  else { const y = b && b.flat[at] === b.flat[at] ? b.flat[at] : t.h; for (let r = 0; r <= 4; r++) for (let c = 0; c <= 4; c++) put(t.i + c / 4, y, t.j + r / 4, 0, 1, 0); }
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) { const a = base + r * 5 + c; m.quad(a, a + 5, a + 6, a + 1); }
  return true;
}

/** the ground cover on turf gathered into clumps with bare lawn between, and held to the turf's own value: one pale tuft to a
 *  tile, everywhere, read as confetti once the splat had quieted what it lay on @param {any} tm @param {any[]} list */
function cover(tm, list) {
  if (!GROUND) return list; const out = [];
  for (const it of list) {
    const t = tm.tileAt(Math.floor(it.x), Math.floor(it.z)); if (!t || !t.type.top || topLook(t.type.top).blade < 0.5) { out.push(it); continue; }
    if (tileNoise(it.x / 2.6, it.z / 2.6, 101, 997) * 0.75 + hash2(Math.round(it.x * 16), Math.round(it.z * 16), 103) * 0.25 < 0.52) continue;
    const c = new Color(it.tint ?? 0xffffff); out.push({ ...it, tint: c.setRGB(c.r * 0.56, c.g * 0.64, c.b * 0.54) });
  }
  return out;
}

if (GROUND || WATER) Object.assign(globalThis, {
  __emberTops: {
    /** the grass's fringe decals left out: the splat's own edge has the blades */
    splat: GROUND,
    top,
    cover,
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
