// wind.js — a gust you can watch cross the land (the AAA look's `land` part, a PROTOTYPE, docs/aaa-look-proposal.md): the
// one gust the capes and the banners hang in (gust.js), put into what grows. Luminati's trees are merged into batches that
// stand at the world's origin, so the gust its shader reads there was the same for every tree at once, and its tufts had
// waves of their own. Here:
//   · trees: each leaf card, each point of a trunk asks the gust where it stands: a crown leans over as the front reaches
//     it, shakes, and swings back; between fronts it barely stirs. Its shadow takes the same shader, and goes with it;
//   · tufts, flowers and reeds: laid over by the same front;
//   · turf and grain: light alone, no vertex or texel moved: as the front goes over, blades here and there show their pale
//     side, each at its own moment (the splat's MAP string; Quality low: one even sheen, no fetch), and snow's loose top
//     runs along the ground in wisps (not on low).
// Luminati asks for these at three places (land.tags.mjs); with the part off nothing is there and its own shaders compile.
import { Vector2 } from 'three';
import { look } from './flags.js';
import { globalUniforms } from '../../src/engine/render/GlobalUniforms.js';
import { GUST_GLSL } from './gust.js';

export const WIND = look('land');
/** how far a crown's tip goes, units (one is about 14 phone pixels along the wind): stirring at rest, leaning and shaking in a gust */
export const SWAY = { rest: 0.04, lean: 0.34, shake: 0.06, leaf: 0.01, flutter: 0.036 };
const f = (x) => x.toFixed(4);

/** a string's one piece swapped, or the build that moved it told @param {string} s @param {string | RegExp} a @param {string} b */
export function swap(s, a, b) { const r = s.replace(a, () => b); if (r === s) throw new Error(`look/wind.js: no ${a} to change`); return r; }

/** Luminati's tree wind (props/Wind.js WIND_VERTEX) in the gust @param {string} v */
export function treeWind(v) {
  return swap(v, /float gust = 0\.55[\s\S]*?wDisp\.y = [^\n]*\n/, `
#ifdef FOLIAGE_BILLBOARD
  vec2 wAt = ( modelMatrix * vec4( aCenter, 1.0 ) ).xz;
#else
  vec2 wAt = ( modelMatrix * vec4( position, 1.0 ) ).xz;
#endif
  // (a storm's wind is twice a clear day's: a crown goes half as far again, not twice)
  float gust = uWindStrength > 0.0 ? emberGust( wAt, wT, uWind ) : 0.0, amp = aSway * min( uWindStrength, 0.6 + 0.4 * uWindStrength );
  float sway = sin( wT * 1.21 + wPh ) * 0.62 + sin( wT * 2.37 + wPh * 1.73 ) * 0.38;
  float rock = sin( wT * 3.3 + wPh * 0.7 + dot( wAt, vec2( 0.9, 0.6 ) ) );
  vec3 wDisp = vec3( 0.0 );
  wDisp.xz = wDir * ( sway * ${f(SWAY.rest)} + gust * ( ${f(SWAY.lean)} + ${f(SWAY.shake)} * rock ) ) * amp;
  float leaf = dot( position, vec3( 2.9, 2.1, 1.7 ) ) + wPh * 2.0;
  float flutter = ( sin( wT * 4.3 + leaf ) * ${f(SWAY.leaf)} + sin( wT * 8.9 + leaf * 1.7 ) * ${f(SWAY.flutter)} * gust ) * amp;
  wDisp.xz += vec2( -wDir.y, wDir.x ) * flutter;
  wDisp.y = flutter * 0.7 - gust * gust * 0.05 * amp;
`);
}
/** Luminati's tufts (sprite/Foliage.js) in the gust: a quarter of the size they were made at (ground.js), so bent further for it */
export function tuftWind(v) {
  return swap(swap(v, /float lfWave = [\s\S]*?lfGust = lfGust \* lfGust;/, 'float lfGust = uWindStrength > 0.0 ? emberGust( ( modelMatrix * vec4( lfPos, 1.0 ) ).xz, uTime, uWind ) : 0.0;'),
    '( 0.3 + lfGust * 1.1 + lfFlutter * 0.25 )', '( 0.15 + lfGust * ( 5.5 + lfFlutter * 1.2 ) + lfFlutter * 0.25 )');
}

/** how far toward the sun a crown asks for its shade, units: past its own leaves */
const OWN = 3;
/**
 * A crown's own shadow left off it. Its leaves are cards turned to the camera, and to the sun in the shadow's pass: under a
 * low key from the side the two planes cut each other, and every crown was half lit and half black down one straight line.
 * What stands before it still shades it; and the side turned from the sun is painted darker by its normals, a ball's, so it
 * rounds away instead of breaking off.
 * @param {any} shader
 */
export function crownShade(shader) {
  shader.vertexShader = swap(shader.vertexShader, '#include <color_vertex>', `#include <color_vertex>
#ifdef USE_COLOR
  { float turn = dot( normalize( mat3( modelMatrix ) * normal ), uSunDirection ); vColor.rgb *= mix( 0.42, 1.05, smoothstep( -0.35, 0.8, turn ) ); }
#endif`);
  shader.vertexShader = swap(shader.vertexShader, '#include <shadowmap_vertex>', `
#ifdef USE_SHADOWMAP
  worldPosition.xyz += uSunDirection * ${f(OWN)};
#endif
#include <shadowmap_vertex>`);
}

if (WIND) Object.assign(globalThis, { __emberWind: { pars: GUST_GLSL, tree: treeWind, tuft: tuftWind, crown: crownShade } });

/**
 * a stand of grain (a baked card, world.js placeEnv: two triangles) bowed over as the front goes through it
 * @param {any} sprite Luminati's Sprite3D
 */
export function windCard(sprite) {
  const { mesh, material } = sprite, g = mesh.geometry; g.computeBoundingBox(); const foot = g.boundingBox.min.y, high = Math.max(0.1, g.boundingBox.max.y - foot);
  const before = material.onBeforeCompile, key = material.customProgramCacheKey();
  material.onBeforeCompile = (/** @type {any} */ sh, /** @type {any} */ r) => {
    before.call(material, sh, r);
    Object.assign(sh.uniforms, { uTime: globalUniforms.uTime, uWind: globalUniforms.uWind, uWindStrength: globalUniforms.uWindStrength, uCardY: { value: new Vector2(foot, high) } });
    sh.vertexShader = swap(`uniform float uTime; uniform vec2 uWind; uniform float uWindStrength; uniform vec2 uCardY;\n${GUST_GLSL}\n${sh.vertexShader}`, '#include <begin_vertex>', `#include <begin_vertex>
  { vec2 at = modelMatrix[ 3 ].xz; float up = clamp( ( position.y - uCardY.x ) / uCardY.y, 0.0, 1.0 ), g = uWindStrength > 0.0 ? emberGust( at, uTime, uWind ) : 0.0;
    transformed.x += up * uCardY.y * min( uWindStrength, 1.4 ) * ( 0.012 * sin( uTime * 1.3 + at.x * 1.7 + at.y * 2.3 ) + g * ( 0.16 + 0.04 * sin( uTime * 4.1 + at.x + at.y ) ) ); }`);
  };
  material.customProgramCacheKey = () => key + '|grain';
}

// ── the turf's sheen, in the splat's own shader (splat.js asks for it: windSheen gives its strings back as they were with the part off) ──
/** the most a gust lights the turf (linear: about 7 % as seen) */
export const SHEEN = 0.15;
const SHEEN_V = `  vGust = uWindStrength > 0.0 ? emberGust( vSplW.xz, uTime, uWind ) * min( uWindStrength, 1.4 ) : 0.0;\n`;
const SHEEN_MAP = /* glsl */ `
    // a gust over the turf: its blades' pale side, each texel's at its own moment (low: one even sheen)
    if ( vGust > 0.01 && uSplL[A].z > 0.1 ) {
      if ( uSplLow > 0.5 ) col.rgb *= 1.0 + ${f(SHEEN)} * vGust;
      else { float up = texelFetch( uSplW, ivec2( mod( vec2( px.x - px.y, floor( ( px.x + px.y ) / 3.0 ) ), ${'${WARP_N}'}.0 ) ), 0 ).a;
        col.rgb *= 1.0 + 0.34 * smoothstep( 0.0, 0.3, vGust * 0.62 - up ); }
    }
    // and over snow, its loose top blown along the ground in long low wisps (low: none)
    else if ( vGust > 0.01 && uSplM[A].y > 0.5 && uSplLow < 0.5 ) {
      vec2 d = normalize( uWind + vec2( 1e-4, 0.0 ) ); float along = dot( vSplW.xz, d ), over = vSplW.z * d.x - vSplW.x * d.y;
      float wisp = textureLod( uSplW, vec2( along * 0.5 - uTime * 3.4, over * 3.2 + 0.7 * sin( along * 0.5 ) ) / ${'${WARP_U}'}, 0.0 ).b;
      col.rgb = mix( col.rgb, vec3( 0.8, 0.86, 0.95 ), 0.22 * vGust * smoothstep( 0.5, 0.8, wisp ) );
    }
`;
/**
 * the splat's shader with the gust in it; as it was with the part off
 * @param {any} s three's shader as onBeforeCompile hands it, the splat's own strings already in @param {number} warpN the warp noise's side @param {number} warpU and the units it repeats over
 */
export function windSheen(s, warpN, warpU) {
  if (!WIND) return s;
  Object.assign(s.uniforms, { uTime: globalUniforms.uTime, uWind: globalUniforms.uWind, uWindStrength: globalUniforms.uWindStrength });
  s.vertexShader = swap(`uniform float uTime; uniform vec2 uWind; uniform float uWindStrength; varying float vGust;\n${GUST_GLSL}\n${s.vertexShader}`, 'vSplT = uv;', `vSplT = uv;\n${SHEEN_V}`);
  s.fragmentShader = 'varying float vGust; uniform float uTime; uniform vec2 uWind;\n' + swap(s.fragmentShader, '    splS += n;\n    diffuseColor.rgb *= col.rgb;', `${SHEEN_MAP.replace('${WARP_N}', String(warpN)).replace('${WARP_U}', warpU.toFixed(1))}    splS += n;\n    diffuseColor.rgb *= col.rgb;`);
  return s;
}
