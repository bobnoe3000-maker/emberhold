// light.js — the AAA look's light (part `light`, a PROTOTYPE: docs/aaa-look-proposal.md; the numbers in light-table.js):
//
//   · tone: the hour's exposure goes in before the tone curve, not over the finished picture, so a lamp rolls off to gold
//     where it clipped to white; the grade's black is black, the shade tinted by a multiply (light-grade.js);
//   · the key: one light from screen left at every hour (Luminati's sun was aimed for a camera looking down +Z: at our
//     45° it stood behind the set at dusk, every wall the camera sees in shade), and underground, where the shadow map was
//     drawn every frame for a sun of no strength, that map given a light: a cool key taken out of the room's own fill;
//   · its shadow: the box fitted to the ground in view (it missed 68 % of the screen's bottom fifth by day), 3072 × 1024
//     for 2048 × 2048, and a soft edge of four fixed hardware taps for five turned per pixel; Quality low one bilinear tap.
//
// world.js calls lightPlace at a level's load, lightFrame after the hour is laid out each frame, lightFit after the camera
// is placed. Nothing here runs with the part off, and it changes three's shader chunks only when it's on.
import * as THREE from 'three';
import { LightingSystem } from '../../src/engine/lighting/LightingSystem.js';
import { globalUniforms } from '../../src/engine/render/GlobalUniforms.js';
import { look } from './flags.js';
import { AO, aoNow } from './light-ao.js';
import { arcAt, rowAt, tintOf, fitBox, curveOf, DEEP, DEEP_KEY, KEY, SKY } from './light-table.js';

export const LIGHT = look('light');
/** the outdoor key's own switch (the owner's reference frame is dusk in Thornwick: ?look=light&key=ours|luminati) */
const KEY_ON = LIGHT && !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('key') === 'luminati');
const MAP_W = 3072, MAP_H = 1024, RAD = Math.PI / 180;
// the key's fade down a wall below the floor (floor height, how far down it's gone, the fill's share left there, on): the
// outer faces of a dungeon's near walls stand in the void, and lit they outshone the floor
const FLOOR = { value: new Float32Array([0, -1, 1, 0]) };
let place = '', deep = false, low = false, row = /** @type {any} */ (null), lastE = 1;
/** look-dev's rows over the table's (world.js settings({ light })) */
const tune = /** @type {any} */ ({});

if (LIGHT) install();
function install() {
  // the lamps' and the key's loop (three's lights_fragment_begin): each point's height in the world and the key's fade
  const C = /** @type {any} */ (THREE.ShaderChunk), at = (s, a, b) => { if (!s.includes(a)) throw new Error('look/light: three moved ' + a.trim()); return s.replace(a, b); };
  let s = C.lights_fragment_begin;
  s = at(s, 'vec3 geometryNormal = normal;', `vec3 geometryNormal = normal;
float emberDown = 0.0;
#ifdef USE_SHADOWMAP
emberDown = uKeyFloor.w * ( 1.0 - smoothstep( uKeyFloor.y, uKeyFloor.x, dot( viewMatrix[ 1 ].xyz, geometryPosition - viewMatrix[ 3 ].xyz ) ) ) * ( 1.0 - smoothstep( 0.5, 0.8, abs( dot( viewMatrix[ 1 ].xyz, nonPerturbedNormal ) ) ) );
#endif`);   // (the world alone: the bag's and the cards' figures are lit by a renderer with no shadows)
  const d = s.indexOf('#if ( NUM_DIR_LIGHTS > 0 )'), e = s.indexOf('RE_Direct(', d);
  if (d < 0 || e < 0) throw new Error('look/light: three moved its directional lights');
  s = s.slice(0, e) + 'directLight.color *= 1.0 - emberDown;\n\t\t' + s.slice(e);
  s = at(s, '#ifdef USE_LIGHT_PROBES_GRID', 'irradiance *= 1.0 - emberDown * ( 1.0 - uKeyFloor.z );\n\t#ifdef USE_LIGHT_PROBES_GRID');
  C.lights_fragment_begin = s;
  C.lights_pars_begin = 'uniform vec4 uKeyFloor;\n' + C.lights_pars_begin;
  for (const sh of Object.values(THREE.ShaderLib)) if ('directionalLights' in sh.uniforms) /** @type {any} */ (sh.uniforms).uKeyFloor = FLOOR;
  Object.assign(THREE.UniformsLib.lights, { uKeyFloor: FLOOR });
  // the shadow's edge: four bilinear compares at fixed corners of a turned square (radius 0: one, Quality low)
  let p = C.shadowmap_pars_fragment;
  const a = p.indexOf('vec2 texelSize = vec2( 1.0 ) / shadowMapSize;'), z = p.indexOf(') * 0.2;', a);
  if (a < 0 || z < 0) throw new Error('look/light: three moved its shadow filter');
  p = p.slice(0, a) + `if ( shadowRadius <= 0.0 ) shadow = texture( shadowMap, shadowCoord.xyz );
				else {
					vec2 st = shadowRadius / shadowMapSize;
					shadow = 0.25 * ( texture( shadowMap, vec3( shadowCoord.xy + st * vec2( -0.5, -1.0 ), shadowCoord.z ) ) + texture( shadowMap, vec3( shadowCoord.xy + st * vec2( 1.0, -0.5 ), shadowCoord.z ) )
						+ texture( shadowMap, vec3( shadowCoord.xy + st * vec2( 0.5, 1.0 ), shadowCoord.z ) ) + texture( shadowMap, vec3( shadowCoord.xy + st * vec2( -1.0, 0.5 ), shadowCoord.z ) ) );
				}` + p.slice(z + ') * 0.2;'.length);
  C.shadowmap_pars_fragment = p;
  // the key's direction and the box, in the lighting system's own places (the sky keeps its sun and moon where they are)
  const P = /** @type {any} */ (LightingSystem.prototype), dirs = P._computeDirections;
  P._computeDirections = function () {
    dirs.call(this);
    if (!deep && !KEY_ON) return;
    const [az, el] = deep ? DEEP_KEY : tune.arc || arcAt(this.timeOfDay), c = Math.cos(el * RAD);
    this._lightDir.set(Math.sin(az * RAD) * c, Math.sin(el * RAD), Math.cos(az * RAD) * c);
  };
  const extent = P._applyShadowExtent;
  P._applyShadowExtent = function () { this.sun.shadow.mapSize.set(MAP_W, MAP_H); extent.call(this); };
  P._placeSun = function () { fit(this); };
}

const _r = new THREE.Vector3(), _u = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _p = new THREE.Vector3(), _c = new THREE.Vector3();
const pts = Array.from({ length: 8 }, () => [0, 0, 0]);
const FAR_UP = 60;                                            // (units toward the light a caster still counts: a tower at a low sun)
/** the shadow camera round the ground in view: the screen's corners on the ground and a storey over it, in the light's axes
 * @param {any} L */
function fit(L) {
  const cam = L.camera, D = L._lightDir, sh = L.sun.shadow, sc = sh.camera;
  cam.updateWorldMatrix(true, false);
  _r.crossVectors(sc.up, D).normalize(); _u.crossVectors(D, _r);
  const floor = lightFit.y;
  let n = 0;
  for (const x of [-1, 1]) for (const y of [-1, 1]) {
    _a.set(x, y, -1).unproject(cam); _b.set(x, y, 1).unproject(cam);
    if (Math.abs(_b.y - _a.y) < 1e-3) return;
    for (const h of [floor - 1, floor + 5]) { _p.copy(_a).lerp(_b, (h - _a.y) / (_b.y - _a.y)); const q = pts[n++]; q[0] = _p.dot(_r); q[1] = _p.dot(_u); q[2] = _p.dot(D); }
  }
  const F = fitBox(pts, sh.mapSize.x, sh.mapSize.y), dist = L.lightDistance;
  if (!(F.hw > 0) || F.hw > 400) return;                      // (before the game's camera is placed: Luminati's own, near the ground)
  if (sc.right !== F.hw || sc.top !== F.hh) { sc.left = -F.hw; sc.right = F.hw; sc.top = F.hh; sc.bottom = -F.hh; sc.userData.fit = 0; }
  const len = Math.ceil((F.near - F.far + FAR_UP + 4) / 8) * 8;
  if (sc.userData.fit !== len) { sc.userData.fit = len; sc.near = 0.5; sc.far = len + 0.5; sh.bias = -0.034 / len; sh.normalBias = 0.05; sc.updateProjectionMatrix(); }   // (the bias the same in units)
  // (the light stands FAR_UP toward the sun from the nearest ground; its distance along the ray changes nothing else)
  _c.copy(_r).multiplyScalar(F.r).addScaledVector(_u, F.u);
  L.sun.position.copy(_c).addScaledVector(D, F.near + FAR_UP);
  L.sun.target.position.copy(_c).addScaledVector(D, F.near + FAR_UP - dist);
  L.sun.target.updateMatrixWorld(); L.sun.updateMatrixWorld();
}
/** the box again once the frame's camera stands (the lighting system places it a frame behind) @param {any} game @param {number} y the ground's height at the middle of the screen */
export function lightFit(game, y) { lightFit.y = y; if (game?.lighting) game.lighting._placeSun(); }
lightFit.y = 1;

/** the level shown: which of the table's places it is @param {any} env the level's environment @param {string} region */
export function lightPlace(env, region) {
  deep = !!env.interior;
  place = env.dream ? 'dream' : env.pass ? 'pass' : env.greenwood ? 'wood' : deep ? 'deep' : region === 'solmere' ? 'solmere' : env.border === 'none' && env.climate === 'arid' ? 'arena' : `${region}:${env.godRays ? 'town' : 'land'}`;
}
/** Quality low: the shadow's one tap @param {string} q */
export function lightQuality(q) { low = q === 'low'; }
/** look-dev: rows over the table's, e.g. { e: [1, 1, 1, 1] }, or { reset: true } @param {any} o */
export function lightTune(o) { if (o.reset) for (const k in tune) delete tune[k]; Object.assign(tune, o, o.deep ? { deep: { ...tune.deep, ...o.deep } } : {}); }
/** the figures' self-light under this light: the shipped glow filled what the light left, and would whiten them again
 * @param {number} g @returns {number} */
export const lightGlow = (g) => (deep ? tune.deep?.fig ?? DEEP.fig : row ? row.fig : 1) * g;

const _col = new THREE.Color(), _sky = new THREE.Color();
const lum = (c) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
/** after the hour is laid out (world.js gradeByHour, the room's ambient): the key, the fill, the exposure, the tone
 * @param {any} game @param {{ sun: number } | null} amb the room's ambient (convert.js ambientOf), or null outdoors */
export function lightFrame(game, amb) {
  const L = game?.lighting, G = game?.postfx?.settings?.grade, U = game?.postfx?._gradeMat?.uniforms, R = game?.engine?.renderer; if (!L || !G || !U?.uShade) return;
  const sun = L.sun, hemi = L.hemi, sh = sun.shadow, D = tune.deep ? { ...DEEP, ...tune.deep } : DEEP;
  sh.radius = low ? 0 : 1.15;
  if (AO) { const c = L.camera; aoNow.on = !low && tune.ao !== 0; aoNow.k = tune.ao || 1.15; aoNow.floor = deep || place === 'pass' ? lightFit.y : -1e4; aoNow.tall = 2 * Math.tan(c.fov * RAD / 2) * (c.far - 600); }   // (world.js placeCamera: far is 600 past the middle of the screen)
  let Lk;
  if (deep) {
    Lk = D; row = null;
    if (!amb || !amb.sun) {                                   // (a kit with a sun of its own keeps it: a bailey, a rim)
      const k = lum(hemi.color) * hemi.intensity;
      _col.copy(hemi.color).multiplyScalar(1 / Math.max(1e-3, lum(hemi.color))).lerp(_sky.set('#9db2dc').multiplyScalar(1.6), D.cool);
      sun.color.copy(_col); sun.intensity = Math.pow(k, 0.3) * D.key;   // (hardly by the room's fill: a dark kit isn't lost, a bright one not washed)
      hemi.intensity *= D.fill; sh.intensity = 0.92;
      globalUniforms.uSunDirection.value.copy(L._lightDir); globalUniforms.uSunColor.value.copy(_col).multiplyScalar(sun.intensity / 3.5);
    }
    FLOOR.value[0] = lightFit.y + 0.5; FLOOR.value[1] = lightFit.y - 0.25; FLOOR.value[2] = 0.3; FLOOR.value[3] = 1;
    lastE = R.toneMappingExposure *= D.e * G.exposure;
  } else {
    Lk = row = rowAt(place, L.timeOfDay ?? 12, tune);
    const { i, u } = row, j = (i + 1) % 4;
    _col.set(KEY[i]).lerp(_sky.set(KEY[j]), u); lean(sun.color, _col, row.warm);
    _col.set(SKY[i]).lerp(_sky.set(SKY[j]), u); lean(hemi.color, _col, row.cool);
    sun.intensity *= row.key; hemi.intensity *= row.fill; globalUniforms.uSunColor.value.copy(sun.color).multiplyScalar(sun.intensity / 3.5);
    FLOOR.value[3] = 0;
    if (row.lamps !== 1) for (const h of L._pointLights) h.light.intensity *= row.lamps;   // (written afresh every update)
    lastE = R.toneMappingExposure *= row.e * G.exposure;
  }
  const t = tintOf(Lk.shade); U.uShade.value.set(t[0], t[1], t[2]);
  const li = Lk.lift; U.uLift.value.set(li[0], li[1], li[2]);
  const c = curveOf(Lk.ct); U.uCurve.value.set(c[0], c[1], c[2]);
  U.uSatK.value = Lk.sat;
}
/** a light's colour leant toward another's hue, its luminance kept @param {any} c @param {any} to @param {number} k */
function lean(c, to, k) { const a = lum(c); c.lerp(to.multiplyScalar(a / Math.max(1e-4, lum(to))), k); }
/** (for checks) what the light is doing now */
export const lightStats = (game) => { const L = game?.lighting; return { place, deep, e: +lastE.toFixed(3), key: L && +L.sun.intensity.toFixed(3), dir: L && L._lightDir.toArray().map((v) => +v.toFixed(3)), box: L && [L.sun.shadow.camera.right, L.sun.shadow.camera.top, L.sun.shadow.camera.far] }; };
