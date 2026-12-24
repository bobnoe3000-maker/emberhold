// massif.js — the mountains drawn as rock (the AAA look's `land` part, a PROTOTYPE, docs/aaa-look-proposal.md): the blocks
// massifmath.js cuts, in one material. world.js stands them where convert.js hands them over (src/render3d/massifland.js),
// which it does only with the part on: off, nothing here runs and no program is made.
//
// The rock and the land's own cover (its snow, its char, its turf, the splat's very texels, so a ledge's snow is the
// field's) are two layers of one small texture; a fragment chooses between them a texel at a time by how much cover lies
// there (a point's `cover`) and how high the rock stands in its texture, so snow keeps to the hollows and breaks off at a
// lip in flecks, with a line of shade under it. Quality low leaves the rock's own relief out (one fetch a pixel for two).
import * as THREE from 'three';
import { buildMassif, rockPixels } from './massifmath.js';
import { topLook } from './groundmath.js';
import { paint, lookLow } from './splat.js';
import './trees.js';   // (the part's trees: they ask for themselves, land.tags.mjs)

const PX = 64;
/** the cover each rock takes: the top's texture */
const COVER = { snow: 'snow_top', slag: 'ash_drift', moor: 'grass_dark' };
/** (the drifts' ash on a slag heap: greyer and darker than the field's, or the hill is a pile of pale slabs) */
const DULL = { slag: { lift: 0.72, flat: 0.6 } };
const MATS = new Map();

const PARS = /* glsl */`
uniform highp sampler2DArray uRockA;
uniform highp sampler2DArray uRockN;
uniform float uSplLow;
varying highp vec2 vRockT;
varying highp float vRockC;
varying vec3 vRockN;
`;
const MAP = /* glsl */`
  vec2 rockS = vec2( 0.0 );
  {
    vec2 p = vRockT * 16.0, dx = dFdx( p ), dy = dFdy( p ), fw = clamp( sqrt( dx * dx + dy * dy ) * 0.8, 1e-4, 1.0 ), s = floor( p + 0.5 );
    vec2 uv = ( s + clamp( ( p - s ) / fw, -0.5, 0.5 ) ) / ${PX}.0;
    float lod = max( 0.0, 0.5 * log2( max( dot( dx, dx ), dot( dy, dy ) ) ) - 0.4 );
    vec4 r = textureLod( uRockA, vec3( uv, 0.0 ), lod );
    float bit = fract( sin( dot( floor( p ), vec2( 12.9898, 78.233 ) ) ) * 437.585 ), k = vRockC + ( 0.62 - r.a ) * 0.4 + ( bit - 0.5 ) * 0.1 - 0.5;
    float layer = k > 0.0 ? 1.0 : 0.0;
    if ( k > 0.0 ) r = textureLod( uRockA, vec3( uv, 1.0 ), lod );
    r.rgb *= k > 0.0 ? ( k < 0.05 ? 1.07 : 1.0 ) : k > -0.07 ? 0.66 : k > -0.14 ? 0.84 : 1.0;
    if ( uSplLow < 0.5 ) rockS = ( textureLod( uRockN, vec3( uv, layer ), lod ).xy * 2.0 - 1.0 );
    diffuseColor.rgb *= r.rgb;
  }
`;
// (the relief along the face: a side's texture runs along it and down it, a top's is the world's x and z)
const NORMAL = /* glsl */`
  { vec3 wn = normalize( vRockN ); float flat_ = step( 0.62, wn.y ); vec2 h = normalize( wn.xz + vec2( 1e-4 ) );
    vec3 bend = mix( vec3( h.y * rockS.x, -rockS.y, -h.x * rockS.x ), vec3( rockS.x, 0.0, rockS.y ), flat_ );
    normal = normalize( normal + ( viewMatrix * vec4( bend, 0.0 ) ).xyz ); }
`;
function arrayTex(px, srgb) {
  const t = new THREE.DataArrayTexture(px, PX, PX, 2); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
/** a rock's material, one a kind, kept for the page (its two textures are 40 KB) */
function material(kind, textures) {
  let m = MATS.get(kind); if (m) return m;
  const alb = new Uint8Array(PX * PX * 8), nrm = new Uint8Array(PX * PX * 8), rock = rockPixels(kind, PX), top = textures.has(COVER[kind]) ? COVER[kind] : 'grass';
  alb.set(rock); paint(textures, top, { ...topLook(top), ...(DULL[kind] || null) }, alb, nrm, PX * PX);
  const H = (x, y) => rock[(((y + PX) % PX) * PX + ((x + PX) % PX)) * 4 + 3] / 255;
  for (let y = 0; y < PX; y++) for (let x = 0; x < PX; x++) { const o = (y * PX + x) * 4; nrm[o] = 127.5 + 127.5 * Math.max(-1, Math.min(1, (H(x - 1, y) - H(x + 1, y)) * 0.75)); nrm[o + 1] = 127.5 + 127.5 * Math.max(-1, Math.min(1, (H(x, y - 1) - H(x, y + 1)) * 0.75)); nrm[o + 3] = 255; }
  const A = arrayTex(alb, true), N = arrayTex(nrm, false);
  m = new THREE.MeshLambertMaterial({ vertexColors: true }); m.name = `ember:massif:${kind}`;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uRockA: { value: A }, uRockN: { value: N }, uSplLow: lookLow });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float cover;\nvarying highp vec2 vRockT;\nvarying highp float vRockC;\nvarying vec3 vRockN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n  vRockT = uv; vRockC = cover; vRockN = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${PARS}`).replace('#include <map_fragment>', MAP).replace('#include <normal_fragment_maps>', NORMAL);
  };
  m.customProgramCacheKey = () => 'ember-massif';
  MATS.set(kind, m); return m;
}

/** a level's massifs, a mesh each (a big one in quarters, so the camera and the shadow pass leave out what's off screen)
 *  @param {import('../../src/render3d/massifland.js').Massif[]} list @param {any} tm Luminati's TileMap */
export function massifs(list, tm) {
  const g = new THREE.Group(); g.name = 'ember:massifs';
  for (const m of list) {
    const b = buildMassif(m), mat = material(m.kind, tm.textures), n = b.pos.length / 9, parts = new Map(), SPAN = 16;
    for (let t = 0; t < n; t++) { const k = m.w > 2 * SPAN || m.d > 2 * SPAN ? `${Math.floor((b.pos[t * 9] - m.x0) / SPAN)},${Math.floor((b.pos[t * 9 + 2] - m.z0) / SPAN)}` : ''; if (!parts.has(k)) parts.set(k, []); parts.get(k).push(t); }
    for (const T of parts.values()) {
      const P = new Float32Array(T.length * 9), N = new Int8Array(T.length * 12), U = new Float32Array(T.length * 6), C = new Uint8Array(T.length * 12), K = new Uint8Array(T.length * 3);
      T.forEach((t, i) => { for (let v = 0; v < 3; v++) {
        const s = t * 3 + v, o = i * 3 + v;
        for (let c = 0; c < 3; c++) { P[o * 3 + c] = b.pos[s * 3 + c] + (c === 1 ? 1 : 0); N[o * 4 + c] = Math.round(127 * b.nor[s * 3 + c]); C[o * 4 + c] = Math.round(Math.min(1, b.shade[s] * (c === 2 ? 0.97 : 0.95)) * 255); }
        U[o * 2] = b.uv[s * 2]; U[o * 2 + 1] = b.uv[s * 2 + 1]; C[o * 4 + 3] = 255; K[o] = Math.round(Math.max(0, Math.min(1, b.cover[s])) * 255);
      } });
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); geo.setAttribute('uv', new THREE.BufferAttribute(U, 2));
      geo.setAttribute('color', new THREE.BufferAttribute(C, 4, true)); geo.setAttribute('cover', new THREE.BufferAttribute(K, 1, true));
      const q = new THREE.Mesh(geo, mat); q.name = `ember:massif:${m.kind}`; q.castShadow = q.receiveShadow = true; q.matrixAutoUpdate = false; g.add(q);
    }
  }
  g.userData.dispose = () => { for (const q of g.children) /** @type {any} */ (q).geometry.dispose(); };
  return g;
}
