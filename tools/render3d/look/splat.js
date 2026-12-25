// splat.js — the ground drawn as one surface instead of a floor of tiles (the AAA look's `ground` part, a PROTOTYPE,
// docs/aaa-look-proposal.md; hooked into Luminati's TileMap.js by ground.tags.mjs, on terrain.js's say).
//
// Luminati gives each tile's top its own flat square of one texture: two materials met in a staircase of diamonds, and
// only grass had an edge of its own (its fringe decals). Here every top of a level is one material: its textures in two
// small arrays (colour with height, slope), a map of which tile holds which (groundmath.js packTiles), and a fragment
// shader that takes the vote of the nine tiles round a point pushed aside by noise. It decides a texel at a time on the
// world's own 16-to-a-unit grid, so the edge is drawn in the same pixels as the textures. A tile with nothing else within
// a tile of it asks once and is done, which is most of the ground.
//   · texels held steady (texel anti-aliasing): a flat middle and a soft edge about half a pixel wide, so cobbles and
//     grass stop crawling as the camera moves, and still read as pixels;
//   · the grass's fringe is in the edge itself: blades of a texel, two or three long, a dark foot, a lit tip;
//   · relief is light alone: a slow roll bent into the normal, no vertex moved, so feet and walls stay true;
//   · trodden stone takes a shine off the lamps, so a dungeon's or a square's floor has them in it;
//   · snow banks up against what stands in it, where the tile map's own shade (its vertex colour) gathers.
// Quality low drops the relief's tap (its roll and its tint) and the lamps' shine (a second loop over every light a pixel: a
// fifth of a dungeon's frame) and votes with four tiles in place of nine; its own program (SPL_LOW). No pass is added at any
// quality.
import * as THREE from 'three';
import { windSheen } from './wind.js';
import { looksOf } from './albedo.js';
import { topLook, packTiles, packRing, warpPixels, reliefPixels, tileNoise, WARP_N, WARP_U, WARP_AMP, RELIEF_N, RELIEF_U, NO_LAYER, MIXED, STONE_BIT, BUILT_BIT, BENT } from './groundmath.js';

/** a texture array's side, and the most tops a level's ground holds (the city's ten the most seen; the shader's own size) */
const PX = 64, MAX = 32;
/** the menu's Quality for the water's and the massifs' shaders: 1 on low (terrain.js lookQuality) */
export const lookLow = { value: 0 };
const live = new Set();
/** and for the ground's, which are compiled for it @param {boolean} low */
export function splatLow(low) { lookLow.value = low ? 1 : 0; for (const m of live) { if (!!m.defines.SPL_LOW === low) continue; if (low) m.defines.SPL_LOW = 1; else delete m.defines.SPL_LOW; m.needsUpdate = true; } }

let shared = null;
const sharedTex = () => {
  if (shared) return shared;
  const make = (px, n) => { const t = new THREE.DataTexture(px, n, n, THREE.RGBAFormat, THREE.UnsignedByteType); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true; return t; };
  return (shared = { warp: make(warpPixels(), WARP_N), relief: make(reliefPixels(), RELIEF_N) });
};

/** whether the splat can draw a top: a square of 64 texels or a part of it (48: soft ground alone, its one seam in 64 lost in the turned cells) */
export function takes(textures, name) {
  if (!name || !textures.has(name)) return false;
  const [w, h] = textures.meta(name).px; if (w !== h || w > PX) return false;
  return PX % w === 0 || topLook(name).kind === 'soft';
}

/** a level's tops, in the order they're met: the splat's layers @returns {Map<string, number>} */
export function layersOf(tm) {
  const m = new Map();
  tm.forEachTile((i, j, t) => { const n = t.type.top; if (!t.stairs && n && !m.has(n) && m.size < MAX && takes(tm.textures, n)) m.set(n, m.size); });
  return m;
}

/** one top's pixels into the arrays: its contrast, brightness and tint as groundmath.js TOPS has them, its height in alpha */
export function paint(textures, name, look, alb, nrm, at) {
  const p = textures.pixels(name), w = p.color.width, h = p.color.height, C = p.color.data, N = p.normal?.data, H = p.height, mean = [0, 0, 0];
  for (let k = 0; k < w * h; k++) for (let c = 0; c < 3; c++) mean[c] += C[k * 4 + c] / (w * h);
  const lumOf = (r, g, b) => 0.3 * r + 0.59 * g + 0.11 * b, ml = Math.max(1, lumOf(mean[0], mean[1], mean[2])), T = look.tint, tl = T ? Math.max(1, lumOf(T[0], T[1], T[2])) : 1, ns = (p.normalScale || 0.6) * look.ns;
  let lo = 1, hi = 0; if (H) for (let k = 0; k < w * h; k++) { lo = Math.min(lo, H[k]); hi = Math.max(hi, H[k]); }
  for (let y = 0; y < PX; y++) for (let x = 0; x < PX; x++) {
    const s = ((y % h) * w + (x % w)), o = (at + y * PX + x) * 4, c = [0, 0, 0];
    for (let k = 0; k < 3; k++) c[k] = (mean[k] + (C[s * 4 + k] - mean[k]) * look.flat) * look.lift;
    if (T) { const l = lumOf(c[0], c[1], c[2]) / ml, target = Math.max(ml, look.snow > 0.9 ? tl : ml) / tl; for (let k = 0; k < 3; k++) c[k] += (T[k] * target * l - c[k]) * T[3]; }
    for (let k = 0; k < 3; k++) alb[o + k] = Math.max(0, Math.min(255, Math.round(c[k])));
    alb[o + 3] = H ? Math.round(255 * (H[s] - lo) / Math.max(1e-3, hi - lo)) : 128;
    let sx = 0, sz = 0;
    if (N) { const nz = Math.max(0.2, N[s * 4 + 2] / 127.5 - 1); sx = (N[s * 4] / 127.5 - 1) * ns / nz; sz = -(N[s * 4 + 1] / 127.5 - 1) * ns / nz; }   // (the array lies as the canvas does, its rows down the world's z: no flip)
    nrm[o] = Math.round(127.5 + 127.5 * Math.max(-1, Math.min(1, sx))); nrm[o + 1] = Math.round(127.5 + 127.5 * Math.max(-1, Math.min(1, sz))); nrm[o + 2] = 0; nrm[o + 3] = 255;
  }
}

const arrayTex = (px, n, srgb) => {
  const t = new THREE.DataArrayTexture(px, PX, PX, n); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
};

const PARS = /* glsl */ `
uniform highp sampler2DArray uSplA;
uniform highp sampler2DArray uSplN;
uniform highp sampler2D uSplId;
uniform highp sampler2D uSplB;
uniform highp sampler2D uSplW;
uniform highp sampler2D uSplR;
uniform vec4 uSplL[${MAX}];
uniform vec4 uSplM[${MAX}];
#ifdef SPL_LOW
const float uSplLow = 1.0;
#else
const float uSplLow = 0.0;
#endif
uniform float uSplWl;
uniform vec2 uSplO;
varying highp vec3 vSplW;
varying highp vec2 vSplT;
// a layer at a point: soft ground turned and mirrored by unit cells with crooked borders (as Luminati's lmVariedUv), its
// texels' edges held about half a pixel wide; at: where in the arrays, and its mip; M: how it's turned (splSlope)
vec4 splTex( int l, vec2 w, vec2 pw, vec2 o, vec2 dx, vec2 dy, out vec4 at, out mat2 M ) {
  M = mat2( 1.0 ); vec2 c = vec2( 0.0 );
  if ( uSplM[l].x > 0.5 ) {
    vec2 cell = floor( pw + o * 1.1 );
    float h = texelFetch( uSplW, ivec2( mod( cell * vec2( 7.0, 13.0 ), ${WARP_N}.0 ) ), 0 ).a;
    float r = floor( h * 3.99 ), f = fract( h * 31.0 ) < 0.5 ? 1.0 : -1.0;
    vec2 e = r < 0.5 ? vec2( 1.0, 0.0 ) : r < 1.5 ? vec2( 0.0, 1.0 ) : r < 2.5 ? vec2( -1.0, 0.0 ) : vec2( 0.0, -1.0 );
    M = mat2( e * f, vec2( -e.y, e.x ) ); c = cell + 0.5;
  }
  vec2 p = ( M * ( w - c ) + c ) * 16.0, gx = M * dx * 16.0, gy = M * dy * 16.0;
  vec2 fw = clamp( sqrt( gx * gx + gy * gy ) * 0.8, 1e-4, 1.0 ), s = floor( p + 0.5 );
  vec3 uv = vec3( ( s + clamp( ( p - s ) / fw, -0.5, 0.5 ) ) / ${PX}.0, float( l ) );
  // (its own mip, from the unbroken gradients: one plain fetch, where a gradient fetch costs a phone two or four)
  float lod = max( 0.0, 0.5 * log2( max( dot( gx, gx ), dot( gy, gy ) ) ) - 0.4 );
  at = vec4( uv, lod );
  return textureLod( uSplA, uv, lod );
}
// its slope there, in the world's x and z (asked of the one that's drawn alone)
vec2 splSlope( vec4 at, mat2 M ) { return ( textureLod( uSplN, at.xyz, at.w ).xy * 2.0 - 1.0 ) * M; }
`;
const MAP = /* glsl */ `
  vec2 splS = vec2( 0.0 ); float splF = 0.0, splG = 0.0;
  {
    vec4 own = floor( texelFetch( uSplId, ivec2( vSplT ), 0 ) * 255.0 + 0.5 );
    int A = int( own.r ), B = -1, fl = int( own.b ), bk = int( own.a );
    bool mixed = ( fl & ${MIXED} ) != 0, bent = ( fl & ${BENT} ) != 0;
    // on a bank the texels are laid along the slope, not down through it: seen from above, a steep one's stretched into dashes
    float y = vSplW.y, lay = bent ? 0.6 * ( 1.0 - y ) : 0.0;
    vec2 w = vSplW.xz + lay, px = floor( w * 16.0 ), pw = ( px + 0.5 ) / 16.0, dx = dFdx( w ), dy = dFdy( w );
    vec3 o3 = mixed || bent || uSplM[A].x > 0.5 ? textureLod( uSplW, pw / ${WARP_U}.0, 0.0 ).rgb - 0.5 : vec3( 0.0 );
    vec2 o = o3.rg;
    // a bed above its waterline is the bank's bare earth (one drawn line of texels to it)
    float fleck = bent ? texelFetch( uSplW, ivec2( mod( px, ${WARP_N}.0 ) ), 0 ).a : 0.5;
    bool dry = bent && bk < ${NO_LAYER} && y > uSplWl - 0.05 + 0.05 * fleck;
    float wa = 1.0, wb = 0.0;
    if ( dry && uSplM[A].w > 1.5 ) A = bk;
    if ( mixed ) {
      // the votes of the nine tiles round it (low: of four), by layer; its own tile's where the push leaves its ground
      bool four = uSplLow > 0.5;
      vec2 g = pw - lay + o * ${WARP_AMP} + uSplO, c = floor( g ), oc = floor( vSplT ); vec4 t = own;
      if ( c != oc ) {
        t = floor( texelFetch( uSplId, clamp( ivec2( c ), ivec2( 0 ), textureSize( uSplId, 0 ) - 1 ), 0 ) * 255.0 + 0.5 );
        if ( t.g != own.g || t.r == ${NO_LAYER}.0 || ( int( t.b ) & ${BUILT_BIT} ) != 0 || ( t.r != own.r && ( fl & int( t.b ) & ${STONE_BIT} ) != 0 ) ) { t = own; c = oc; g = clamp( g, c + 0.001, c + 0.999 ); }
      }
      if ( ( int( t.b ) & ${MIXED} ) == 0 ) { A = int( t.r ); if ( dry && uSplM[A].w > 1.5 ) A = bk; }
      else {
      ivec2 at = ivec2( int( c.x ) * 3, int( c.y ) );
      vec4 r1 = floor( texelFetch( uSplB, at, 0 ) * 255.0 + 0.5 ), r2 = floor( texelFetch( uSplB, at + ivec2( 1, 0 ), 0 ) * 255.0 + 0.5 );
      vec4 id = vec4( t.r, floor( texelFetch( uSplB, at + ivec2( 2, 0 ), 0 ).rgb * 255.0 + 0.5 ) ), vote;
      vec2 f = g - c - 0.5, lo2 = 0.5 - f, hi2 = 0.5 + f;
      vec2 w0 = four ? max( - f, 0.0 ) : 0.5 * lo2 * lo2, w1 = four ? 1.0 - abs( f ) : 0.75 - f * f, w2 = four ? max( f, 0.0 ) : 0.5 * hi2 * hi2;
      vec4 v1 = vec4( vec3( w0.x, w1.x, w2.x ) * w0.y, w0.x * w1.y ), v2 = vec4( w2.x * w1.y, vec3( w0.x, w1.x, w2.x ) * w2.y );
      vote.x = w1.x * w1.y + dot( v1, vec4( equal( r1, id.xxxx ) ) ) + dot( v2, vec4( equal( r2, id.xxxx ) ) );
      vote.y = dot( v1, vec4( equal( r1, id.yyyy ) ) ) + dot( v2, vec4( equal( r2, id.yyyy ) ) );
      vote.z = dot( v1, vec4( equal( r1, id.zzzz ) ) ) + dot( v2, vec4( equal( r2, id.zzzz ) ) );
      vote.w = dot( v1, vec4( equal( r1, id.wwww ) ) ) + dot( v2, vec4( equal( r2, id.wwww ) ) );
      vote *= vec4( lessThan( id, vec4( ${NO_LAYER}.0 ) ) );
      if ( dry ) {
        // (a bed's votes are the bank's here)
        float K = float( bk ); vec4 bed = vec4( uSplM[int( id.x )].w > 1.5, id.y < ${MAX}.0 && uSplM[int( id.y )].w > 1.5, id.z < ${MAX}.0 && uSplM[int( id.z )].w > 1.5, id.w < ${MAX}.0 && uSplM[int( id.w )].w > 1.5 );
        id = mix( id, vec4( K ), bed );
        if ( id.y == id.x ) { vote.x += vote.y; vote.y = 0.0; }
        if ( id.z == id.x ) { vote.x += vote.z; vote.z = 0.0; } else if ( id.z == id.y ) { vote.y += vote.z; vote.z = 0.0; }
        if ( id.w == id.x ) { vote.x += vote.w; vote.w = 0.0; } else if ( id.w == id.y ) { vote.y += vote.w; vote.w = 0.0; } else if ( id.w == id.z ) { vote.z += vote.w; vote.w = 0.0; }
      }
      // the two heaviest, A the heavier
      if ( vote.z > vote.x ) { id.xz = id.zx; vote.xz = vote.zx; }
      if ( vote.w > vote.y ) { id.yw = id.wy; vote.yw = vote.wy; }
      if ( vote.y > vote.x ) { id.xy = id.yx; vote.xy = vote.yx; }
      if ( vote.z > vote.y ) { id.y = id.z; vote.y = vote.z; }
      float s = max( vote.x + vote.y, 1e-4 ); A = int( id.x ); wa = vote.x / s; wb = vote.y / s;
      if ( wa - wb <= 0.62 ) B = int( id.y );
      }
    }
    // turf holds on a bank's shoulder and breaks off down it: bare earth between the grass and the water
    if ( dry && uSplM[A].w == 1.0 && A != bk ) {
      float k = clamp( 0.5 + ( y - 0.74 - o3.b * 0.2 ) * 2.6, 0.0, 1.0 );
      if ( k < 0.8 ) { if ( B != bk ) { B = bk; wa = k; } else wa = min( wa, k ); wb = 1.0 - wa; if ( wb > wa ) { int q = A; A = B; B = q; float r = wa; wa = wb; wb = r; } if ( wa - wb > 0.62 ) B = -1; }
    }
    vec4 col, nAt; mat2 nM;
    if ( B < 0 ) col = splTex( A, w, pw, o, dx, dy, nAt, nM );
    else {
      // U lies over D: grass over earth, snow over grass (groundmath.js over)
      bool up = uSplL[A].x >= uSplL[B].x; int U = up ? A : B, D = up ? B : A; float wu = up ? wa : wb;
      vec4 dAt, cu = splTex( U, w, pw, o, dx, dy, nAt, nM ); mat2 dM; vec4 cd = splTex( D, w, pw, o, dx, dy, dAt, dM );
      // blades: a texel wide, upright on the screen (its up is the world's -x-z)
      float col1 = px.x - px.y, row = floor( ( px.x + px.y ) / 14.0 );
      float bl = texelFetch( uSplW, ivec2( mod( vec2( col1, row * 5.0 + 3.0 ), ${WARP_N}.0 ) ), 0 ).a; bl = max( 0.0, bl - 0.45 ) * uSplL[U].z;
      float m = 2.0 * wu - 1.0 + ( cu.a - 0.5 ) * 0.16 - ( cd.a - 0.5 ) * ( uSplM[D].z > 0.5 ? 0.6 : 0.22 ) + bl * 0.36;
      // snow thins out at its edge in flecks, and the ground under it lies in its bank's soft shade; on ice or glass, which
      // it only lies on, a clean lip with a line of shade under it (its flecks there read as torn paper)
      float sn = uSplM[U].y; bool lip = sn > 0.3 && uSplL[D].x < 1.0;
      if ( sn > 0.0 ) m += ( texelFetch( uSplW, ivec2( mod( px, ${WARP_N}.0 ) ), 0 ).a - 0.5 ) * ( lip ? 0.1 : 0.42 ) * sn;
      // and past the edge a few loose bits of each in the other: a stone out of the snow, a tuft out on the earth
      float bit = texelFetch( uSplW, ivec2( mod( floor( ( px + vec2( 0.0, mod( floor( px.x * 0.5 ), 2.0 ) ) ) * 0.5 ) + 91.0, ${WARP_N}.0 ) ), 0 ).a, far = abs( m );
      if ( ! lip && far > 0.14 && far < 0.8 && bit > 0.9 + 0.12 * far ) m = -0.3 * sign( m );
      if ( m > 0.0 ) { col = cu; if ( uSplL[U].z > 0.1 && m < 0.12 ) col.rgb *= bl > 0.1 ? 1.22 : 0.86; else if ( lip && m < 0.12 ) col.rgb *= 1.1; }
      else { col = cd; nAt = dAt; nM = dM; col.rgb *= 1.0 - ( lip ? 0.34 : uSplL[U].y ) * ( m > -0.13 ? 1.0 : m > -0.26 ? 0.5 : 0.0 ) - 0.16 * sn * smoothstep( -0.75, -0.1, m ); A = D; }
    }
    vec2 n = splSlope( nAt, nM );
    // the roll of the ground (low: none; stone: its colour alone, in broad patches), its hollows a touch darker
    float worn = 0.4, stone = uSplM[A].z;
    if ( uSplLow < 0.5 ) {
      vec4 r = textureLod( uSplR, w / ${RELIEF_U}.0, 0.0 ); float roll = uSplL[A].w;
      if ( roll > 0.2 ) splS -= ( r.rg - 0.5 ) * roll * 0.46;
      col.rgb *= 1.0 + ( r.b - 0.5 ) * ( stone > 0.5 ? vec3( 0.34, 0.28, 0.2 ) : vec3( 0.16 * roll ) );
      worn = smoothstep( 0.34, 0.7, r.b );
    }
    // trodden stone takes a shine off the lamps (below), its faces, not its joints, more where it's worn
    splG = stone * ( 0.3 + 0.7 * worn ) * smoothstep( 0.25, 0.5, col.a );
    // wet at the waterline: a drawn band of dark sand, no darker than wet, and the bed under the water
    if ( bent && uSplL[A].x > 0.5 ) { float wt = y + ( fleck - 0.5 ) * 0.05 - uSplWl; col.rgb *= wt < -0.09 ? vec3( 0.96 ) : wt < 0.05 ? vec3( 0.7, 0.72, 0.74 ) : wt < 0.12 ? vec3( 0.84, 0.85, 0.86 ) : vec3( 1.0 ); splF = smoothstep( 1.0, 0.8, y ); }
    #ifdef USE_COLOR
      // snow banked up where the shade gathers: against walls, rocks, a step's foot
      float dr = uSplM[A].y * smoothstep( 0.97, 0.72, vColor.g ); col.rgb = mix( col.rgb, vec3( 0.74, 0.79, 0.88 ), dr * 0.6 ); n *= 1.0 - dr * 0.8;
    #endif
    splS += n;
    diffuseColor.rgb *= col.rgb;
  }
`;
const NORMAL = /* glsl */ `
  normal = normalize( normal + ( viewMatrix * vec4( splS.x, 0.0, splS.y, 0.0 ) ).xyz );
`;
// the lamps' shine on trodden stone; and a bank's light off the water beside it: its slope turned from a low sun was a black band (the owner: nothing darker)
const FILL = /* glsl */ `#include <lights_fragment_end>
  reflectedLight.indirectDiffuse *= 1.0 + 0.6 * splF;
  #if NUM_POINT_LIGHTS > 0 && ! defined( SPL_LOW )
  if ( splG > 0.02 ) {
    vec3 eye = normalize( vViewPosition ), sum = vec3( 0.0 ); IncidentLight il;
    for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) {
      getPointLightInfo( pointLights[i], - vViewPosition, il );
      float h = max( dot( normal, normalize( il.direction + eye ) ), 0.0 ); h *= h; h *= h; h *= h; h *= h;   // (to the 16th)
      sum += il.color * h;
    }
    reflectedLight.directDiffuse += min( sum * RECIPROCAL_PI * splG * 0.9, vec3( 0.5 ) );
  }
  #endif
`;

/**
 * The one material of a level's ground: its arrays, its tile map (their own, freed with it), the shared noises.
 * @param {any} tm Luminati's TileMap @param {{ layers: Map<string, number>, ground: (t: any) => number, isBent: (t: any) => boolean }} st terrain.js's of it
 */
export function splatMaterial(tm, st) {
  return material(tm, [...st.layers.keys()], tm.width, tm.depth, (i, j) => { const t = tm.tileAt(i, j), l = t && !t.stairs ? st.layers.get(t.type.top) : undefined; return l === undefined ? null : { layer: l, ground: st.ground(t), bent: st.isBent(t) }; }, 0);
}
/** tiles past the level's edge the land round it knows of */
const PAST = 8;
/**
 * The same for the land past the level's edges (Luminati's OuterGround, terrain.js lookOuter): one top, and into it a few
 * tiles of whatever each edge tile wears run on and give out, so the level doesn't end in a ruled line. The one program.
 * @param {any} tm @param {string} name its own top
 */
export function outerMaterial(tm, name) {
  const W = tm.width, D = tm.depth, names = [name], near = (i, j) => { const t = tm.tileAt(Math.max(0, Math.min(W - 1, i)), Math.max(0, Math.min(D - 1, j))), n = t && !t.stairs && !t.water ? t.type.top : ''; if (!n || topLook(n).kind === 'built' || !takes(tm.textures, n)) return 0; let l = names.indexOf(n); if (l < 0 && names.length < MAX) l = names.push(n) - 1; return Math.max(0, l); };
  const at = (i, j) => { i -= PAST; j -= PAST; const d = Math.max(-i, i - W + 1, -j, j - D + 1), run = 1 + (PAST - 3) * tileNoise(i / 3.3, j / 3.3, 61, 997); return { layer: d < -1 ? 0 : d <= run ? near(i, j) : 0, ground: 2 }; };
  for (let j = 0; j < D + 2 * PAST; j++) for (let i = 0; i < W + 2 * PAST; i++) at(i, j);   // (its tops met, so the arrays are made whole)
  return material(tm, names, W + 2 * PAST, D + 2 * PAST, at, PAST);
}
/** @param {any} tm @param {string[]} names the tops by layer @param {number} W @param {number} D the tile map's size @param {any} at groundmath.js packTiles' @param {number} past how far it starts before the level's corner */
function material(tm, names, W, D, at, past) {
  const looks = names.map(looksOf(tm)), n = Math.max(1, names.length), alb = new Uint8Array(PX * PX * n * 4), nrm = new Uint8Array(PX * PX * n * 4);
  names.forEach((name, k) => paint(tm.textures, name, looks[k], alb, nrm, k * PX * PX));
  const ids = packTiles(W, D, at, looks);
  const A = arrayTex(alb, n, true), N = arrayTex(nrm, n, false), id = new THREE.DataTexture(ids, W, D, THREE.RGBAFormat, THREE.UnsignedByteType);
  const ring = new THREE.DataTexture(packRing(W, D, ids), W * 3, D, THREE.RGBAFormat, THREE.UnsignedByteType); ring.magFilter = ring.minFilter = THREE.NearestFilter; ring.generateMipmaps = false; ring.needsUpdate = true;
  id.magFilter = id.minFilter = THREE.NearestFilter; id.generateMipmaps = false; id.needsUpdate = true;
  const L = Array.from({ length: MAX }, (_, k) => { const q = looks[k]; return q ? new THREE.Vector4(q.over + k * 1e-3, q.rim, q.blade, q.roll) : new THREE.Vector4(); });
  const M = Array.from({ length: MAX }, (_, k) => { const q = looks[k]; return q ? new THREE.Vector4(q.turn ? 1 : 0, q.snow, q.kind === 'stone' ? 1 : 0, q.shore === 'turf' ? 1 : q.shore === 'bed' ? 2 : 0) : new THREE.Vector4(); });
  const { warp, relief } = sharedTex(), m = new THREE.MeshLambertMaterial({ vertexColors: true });
  m.name = 'TileMap:~splat'; m.userData.past = past;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uSplA: { value: A }, uSplN: { value: N }, uSplId: { value: id }, uSplB: { value: ring }, uSplW: { value: warp }, uSplR: { value: relief }, uSplL: { value: L }, uSplM: { value: M }, uSplWl: { value: tm.waterLevel }, uSplO: { value: new THREE.Vector2(past, past) } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying highp vec3 vSplW;\nvarying highp vec2 vSplT;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n  vSplW = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz; vSplT = uv;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${PARS}`).replace('#include <map_fragment>', MAP).replace('#include <normal_fragment_maps>', NORMAL).replace('#include <lights_fragment_end>', FILL);
    windSheen(s, WARP_N, WARP_U);   // (the `land` part's gust over the turf: wind.js; off, the shader as it is)
  };
  m.customProgramCacheKey = () => 'ember-splat';
  m.defines = lookLow.value ? { SPL_LOW: 1 } : {}; live.add(m);
  m.addEventListener('dispose', () => { live.delete(m); A.dispose(); N.dispose(); id.dispose(); ring.dispose(); });
  return m;
}
