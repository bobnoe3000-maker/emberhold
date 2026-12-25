// ground.tags.mjs — where Luminati's ground and water ask the AAA look (look/terrain.js; a PROTOTYPE, docs/aaa-look-
// proposal.md). Each asks for a global that's there only with the part on: without it, Luminati's own line runs.
const T = 'engine/world/TileMap.js', W = 'engine/world/Water.js', S = 'engine/world/WaterShore.js';
export default [
  // a tile's top, its sides, the grass's fringes, the one ground material
  [T, '  _emitTop(t) {\n', '  _emitTop(t) {\n    if (globalThis.__emberTops?.top(this, t)) return;\n'],
  [T, '  _emitSides(t, F) {\n', '  _emitSides(t, F) {\n    if (globalThis.__emberTops?.sides(this, t, F)) return;\n'],
  [T, '  _emitFringesAt(i, j, t) {\n', '  _emitFringesAt(i, j, t) {\n    if (globalThis.__emberTops?.splat) return;\n'],
  [T, '  _terrainMaterial(name, variation = false) {\n', "  _terrainMaterial(name, variation = false) {\n    if (name === '~splat') return globalThis.__emberTops.material(this);\n"],
  // the ground's height where the banks bend
  [T, '    return t.stairs ? this._stairRamp(t, x - i, z - j) : t.h;\n', '    return t.stairs ? this._stairRamp(t, x - i, z - j) : this._emberH ? this._emberH(t, x, z) : t.h;\n'],
  [T, '    if (!t.stairs) return t.h;\n    const k = Math.min(STAIR_STEPS', '    if (!t.stairs) return this._emberH ? this._emberH(t, t.i + lx, t.j + lz) : t.h;\n    const k = Math.min(STAIR_STEPS'],
  // the water: its shader, its tiles, its shore's bake (and how far it measures)
  [W, '      maxDistance = 2,\n', '      maxDistance = globalThis.__emberShore?.reach ?? 2,\n'],
  [W, '      fragmentShader: WATER_FRAG,\n', '      fragmentShader: globalThis.__emberWater ? globalThis.__emberWater(WATER_FRAG, this.uniforms) : WATER_FRAG,\n'],
  [W, '    this.maxFlow = mf;\n  }\n', '    this.maxFlow = mf;\n    globalThis.__emberShore?.spread(this);\n  }\n'],
  [W, '      width: tm.width, depth: tm.depth, R: this.resolution,\n', '      width: tm.width, depth: tm.depth, R: this.resolution, ...globalThis.__emberShore?.input(tm, copy),\n'],
  // (the bake runs in a worker too, with no globals: `lat`, the bent ground's lattice, comes with its input or doesn't)
  [S, '      if (blocked) continue;\n', '      if (blocked) continue;\n      const bent = input.lat ? emberBed(input, x, z) : NaN; if (bent > s - 0.012) continue;\n'],
  [S, '      depth[p] = Math.max(0, s - bedT[k]);\n', '      depth[p] = Math.max(0, s - (bent === bent ? bent : bedT[k]));\n'],
  [S, '  blur(depth, W, H, Math.max(1, R >> 1), 2, null);\n', '  blur(depth, W, H, input.lat ? 1 : Math.max(1, R >> 1), input.lat ? 1 : 2, null);\n'],
  [S, 'Math.round(clamp(depth[p] / maxDepth) * 255)', 'Math.round(clamp((input.lat ? depth[p] + Math.max(0, dist[p] - 0.7) * 0.5 : depth[p]) / maxDepth) * 255)'],
  [S, 'const EMPTY = [];\n', `const EMPTY = [];

/** The bent ground's height at a point (tools/render3d/look/groundmath.js latticeAt), NaN where it doesn't bend. */
function emberBed(input, x, z) {
  const h = input.lat, L = 4 * input.width + 1, u = x * 4, v = z * 4, i = Math.min(4 * input.width - 1, Math.floor(u)), j = Math.min(4 * input.depth - 1, Math.floor(v)), f = u - i, g = v - j, p = j * L + i;
  return (h[p] * (1 - f) + h[p + 1] * f) * (1 - g) + (h[p + L] * (1 - f) + h[p + L + 1] * f) * g;
}
`],
  // the ground cover stood on it (the first tag's own call, vite.config.mjs: ours over it)
  ['game/GroundDetail.js', 'globalThis.__emberGround.foliage(list)', 'globalThis.__emberGround.foliage(((l) => (globalThis.__emberTops ? globalThis.__emberTops.cover(tileMap, l) : l))(globalThis.__emberShore ? globalThis.__emberShore.stand(tileMap, list) : list))'],
];
