// banners.js — a hung cloth that moves in the wind (the AAA look, a PROTOTYPE, docs/aaa-look-proposal.md, part `life`):
// the kit's banners (tools/actor-lab/buildkit.js, the meshes it tags userData.cloth: a flat box on a rod, and what's sewn on it) given rows to
// bend by and a vertex shader that bends them, by the one gust the capes hang in (gust.js). A banner was already a draw
// of its own (its material's), so it costs a few triangles and one program, and no pixel. Off, kitPiece never calls it.
import * as THREE from 'three';
import { globalUniforms } from '../../src/engine/render/GlobalUniforms.js';
import { GUST_GLSL } from './gust.js';

const ROWS = 7;
/**
 * a banner's box in rows, placed as `o` is: its uv.y how far down it hangs (0 at the rod), its uv.x which way is out from
 * its wall (0: +z, 1: +x) @param {THREE.Mesh} o
 */
export function clothGeo(o) {
  const q = /** @type {any} */ (o.geometry).parameters || {}, g = new THREE.BoxGeometry(q.width, q.height, q.depth, 2, ROWS, 1).toNonIndexed();
  const { top, h } = o.userData.cloth, P = g.attributes.position, uv = g.attributes.uv;   // (from its middle up to the rod, the cloth's whole drop: a band sewn on it bends with it)
  const out = new THREE.Vector3(0, 0, 1).transformDirection(o.matrixWorld), side = Math.abs(out.x) > Math.abs(out.z) ? 1 : 0;
  for (let i = 0; i < P.count; i++) uv.setXY(i, side, Math.max(0, Math.min(1.15, (top - P.getY(i)) / h)));
  g.applyMatrix4(o.matrixWorld);
  return g;
}
/** the bend, on a banner's material as kitPiece grades it: the grade's own patch first, then this @param {THREE.Material} m */
export function hangCloth(m) {
  const before = m.onBeforeCompile, key = m.customProgramCacheKey();
  m.onBeforeCompile = (sh, r) => {
    before.call(m, sh, r);
    sh.uniforms.uTime = globalUniforms.uTime; sh.uniforms.uWind = globalUniforms.uWind; sh.uniforms.uWindStrength = globalUniforms.uWindStrength;
    sh.vertexShader = `uniform float uTime; uniform vec2 uWind; uniform float uWindStrength;\n${GUST_GLSL}\n` + sh.vertexShader.replace('#include <begin_vertex>', /* glsl */`#include <begin_vertex>
  {
    float w = uv.y * uv.y * (1.4 - 0.4 * uv.y); vec2 at = (modelMatrix * vec4(position, 1.0)).xz;
    float g = emberGust(at, uTime, uWind) * uWindStrength, a = min(uWindStrength, 1.0), s = dot(at, vec2(1.7, 2.3));
    vec3 o = uv.x > 0.5 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 0.0, 1.0), c = o.zyx;
    float ripple = sin(uTime * 5.2 - uv.y * 4.4 + s) * (0.006 * a + 0.014 * g);
    transformed += o * (0.006 * a + 0.055 * g + ripple) * w + c * sin(uTime * 1.3 + s) * (0.006 * a + 0.012 * g) * w;
    transformed.y += 0.03 * g * w * w;
  }`);
  };
  m.customProgramCacheKey = () => key + '|cloth';
  return m;
}
