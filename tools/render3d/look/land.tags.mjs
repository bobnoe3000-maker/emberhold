// land.tags.mjs — where Luminati asks the AAA look's `land` part (a PROTOTYPE, docs/aaa-look-proposal.md). Each does what
// Luminati did while the part is off: no level has a hidden tile, and without __emberWind (look/wind.js) and
// __emberTree (look/trees.js) its own shaders compile and its own trees grow.
const T = 'engine/world/TileMap.js', W = 'engine/world/props/Wind.js', F = 'engine/sprite/Foliage.js';
export default [
  // a tile with a massif over the whole of it draws neither top nor sides (src/render3d/massifland.js HID)
  [T, '  _emitTop(t) {\n', '  _emitTop(t) {\n    if (t.type.hid) return;\n'],
  [T, '  _emitSides(t, F) {\n', '  _emitSides(t, F) {\n    if (t.type.hid) return;\n'],
  // the trees (and their shadows) and the tufts in the one gust
  [W, '`${defines}#include <common>\\n${WIND_PARS}`', "`${defines}#include <common>\\n${WIND_PARS}${globalThis.__emberWind?.pars ?? ''}`"],
  [W, "'#include <begin_vertex>', WIND_VERTEX)", "'#include <begin_vertex>', globalThis.__emberWind ? globalThis.__emberWind.tree(WIND_VERTEX) : WIND_VERTEX)"],
  [W, '    bindWindUniforms(shader, defines);\n    if (foliage) {\n', '    bindWindUniforms(shader, defines);\n    if (billboard) globalThis.__emberWind?.crown(shader);\n    if (foliage) {\n'],
  [F, '\\n${GLSL_FOLIAGE_PARS}`', "\\n${GLSL_FOLIAGE_PARS}${globalThis.__emberWind?.pars ?? ''}`"],
  [F, "'#include <begin_vertex>', GLSL_FOLIAGE_BEGIN)", "'#include <begin_vertex>', globalThis.__emberWind ? globalThis.__emberWind.tuft(GLSL_FOLIAGE_BEGIN) : GLSL_FOLIAGE_BEGIN)"],
  // a broadleaf's crown, each its own (look/trees.js)
  ['engine/world/props/Trees.js', 'yaw, opts, K = KINDS[kind]) {', 'yaw, opts, K = globalThis.__emberTree ? globalThis.__emberTree(KINDS[kind], x, z) : KINDS[kind]) {'],
];
