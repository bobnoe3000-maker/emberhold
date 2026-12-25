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
import { floorAlb } from './albedo.js';
import { arcAt, rowAt, tintOf, fitBox, curveOf, deepAt, emberOf, DEEP_KEY, KEY, SKY, BLOOM, paleK } from './light-table.js';

export const LIGHT = look('light');
/** the bloom a level gets with the part on (world.js skyFor; the Lampdream keeps its own) */
export const LIGHT_BLOOM = LIGHT ? BLOOM : {};
/** the outdoor key's own switch (the owner's reference frame is dusk in Thornwick: ?look=light&key=ours|luminati) */
const KEY_ON = LIGHT && !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('key') === 'luminati');
const MAP_W = 3072, MAP_H = 1024, RAD = Math.PI / 180;
// the key's fade down a wall below the floor (floor height, how far down it's gone, the fill's share left there, on): the
// outer faces of a dungeon's near walls stand in the void, and lit they outshone the floor
const FLOOR = { value: new Float32Array([0, -1, 1, 0]) };
// the sun through broken cloud, outdoors: broad soft patches of the key drifting over the ground (their offset in x and z,
// how deep, none: 0). Six sines a lit pixel, no texture; the shade between them is the fill's, so nothing goes black
const SUNNY = { value: new Float32Array([0, 0, 0, 0]) };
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
if ( uSunny.z > 0.0 ) {
	vec3 wp = geometryPosition - viewMatrix[ 3 ].xyz; vec2 q = vec2( dot( viewMatrix[ 0 ].xyz, wp ), dot( viewMatrix[ 2 ].xyz, wp ) ) * 0.2 + uSunny.xy;
	float n = sin( q.x + 1.3 * sin( q.y * 0.71 + 0.4 ) ) + sin( q.y * 0.87 + 1.1 * sin( q.x * 0.63 + 1.7 ) ) + 0.5 * sin( ( q.x - q.y ) * 1.9 + 0.8 * sin( q.y * 1.3 ) );
	emberDown = uSunny.z * ( 1.0 - 1.35 * smoothstep( -0.9, 0.8, n ) );
}
else emberDown = uKeyFloor.w * ( 1.0 - smoothstep( uKeyFloor.y, uKeyFloor.x, dot( viewMatrix[ 1 ].xyz, geometryPosition - viewMatrix[ 3 ].xyz ) ) ) * ( 1.0 - smoothstep( 0.5, 0.8, abs( dot( viewMatrix[ 1 ].xyz, nonPerturbedNormal ) ) ) );
#endif`);   // (the world alone: the bag's and the cards' figures are lit by a renderer with no shadows)
  const d = s.indexOf('#if ( NUM_DIR_LIGHTS > 0 )'), e = s.indexOf('RE_Direct(', d);
  if (d < 0 || e < 0) throw new Error('look/light: three moved its directional lights');
  s = s.slice(0, e) + 'directLight.color *= 1.0 - emberDown;\n\t\t' + s.slice(e);
  s = at(s, '#ifdef USE_LIGHT_PROBES_GRID', 'irradiance *= 1.0 - emberDown * ( 1.0 - uKeyFloor.z ) * uKeyFloor.w;\n\t#ifdef USE_LIGHT_PROBES_GRID');
  C.lights_fragment_begin = s;
  C.lights_pars_begin = 'uniform vec4 uKeyFloor, uSunny;\n' + C.lights_pars_begin;
  for (const sh of Object.values(THREE.ShaderLib)) if ('directionalLights' in sh.uniforms) Object.assign(sh.uniforms, { uKeyFloor: FLOOR, uSunny: SUNNY });
  Object.assign(THREE.UniformsLib.lights, { uKeyFloor: FLOOR, uSunny: SUNNY });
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
    const [az, el] = deep ? DEEP_KEY : tune.arc || arcNow(this.timeOfDay), c = Math.cos(el * RAD);
    this._lightDir.set(Math.sin(az * RAD) * c, Math.sin(el * RAD), Math.cos(az * RAD) * c);
  };
  const extent = P._applyShadowExtent;
  P._applyShadowExtent = function () { this.sun.shadow.mapSize.set(MAP_W, MAP_H); extent.call(this); };
  P._placeSun = function () { fit(this); };
}

const _r = new THREE.Vector3(), _u = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _p = new THREE.Vector3(), _c = new THREE.Vector3();
const box = /** @type {any} */ ({}), pts = Array.from({ length: 8 }, () => [0, 0, 0]);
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
  const F = fitBox(pts, sh.mapSize.x, sh.mapSize.y, 2, box), dist = L.lightDistance;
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

/** the key's place at an hour, worked out again only as the hour moves (a thousandth of one) */
let arcH = NaN, arcV = [0, 45];
function arcNow(h) { if (!(Math.abs(h - arcH) < 1e-3)) { arcH = h; arcV = arcAt(h); } return arcV; }

/** the level shown: which of the table's places it is @param {any} env the level's environment @param {string} region */
export function lightPlace(env, region) {
  deep = !!env.interior;
  place = env.dream ? 'dream' : env.pass ? 'pass' : env.greenwood ? 'wood' : deep ? 'deep' : region === 'solmere' ? 'solmere' : env.border === 'none' && env.climate === 'arid' ? 'arena' : `${region}:${env.godRays ? 'town' : 'land'}`;
}
/** Quality low: the shadow's one tap @param {string} q */
export function lightQuality(q) { low = q === 'low'; }
/** look-dev: rows over the table's, e.g. { e: [1, 1, 1, 1] }, or { reset: true } @param {any} o */
export function lightTune(o) { rowH = NaN; if (o.reset) for (const k in tune) delete tune[k]; Object.assign(tune, o, o.deep ? { deep: { ...tune.deep, ...o.deep } } : {}); }
/** the figures' self-light under this light: the shipped glow filled what the light left, and would whiten them again
 * @param {number} g @returns {number} */
export const lightGlow = (g) => (row ? row.fig : 1) * g;

const _col = new THREE.Color(), _sky = new THREE.Color(), KEYS = KEY.map((c) => new THREE.Color(c)), SKIES = SKY.map((c) => new THREE.Color(c)), MOONLIT = new THREE.Color('#9db2dc');
const lum = (c) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
/** the row in force: worked out again only when the hour has moved, the level changed or look-dev spoke (this runs every
 *  frame: nothing is allocated in between) @param {any} L @param {any} amb @returns {any} */
let rowH = NaN, rowOf = '', shadeV = [1, 1, 1], curveV = [1, 0, 1];
function rowNow(L, amb) {
  const h = deep ? (amb ? emberOf(amb.sky) * (amb.sun ? 0.25 : 1) : 0) : L.timeOfDay ?? 12;
  if (row && rowOf === place && Math.abs(h - rowH) < 2e-3) return row;
  rowH = h; rowOf = place; row = deep ? deepAt(h, tune.deep) : rowAt(place, h, tune);
  shadeV = tintOf(row.shade); curveV = curveOf(row.ct);
  return row;
}
/** after the hour is laid out (world.js gradeByHour, the room's ambient): the key, the fill, the exposure, the tone
 * @param {any} game @param {{ sun: number, sky: number[] } | null} amb the room's ambient (convert.js ambientOf), or null outdoors */
export function lightFrame(game, amb) {
  const L = game?.lighting, G = game?.postfx?.settings?.grade, U = game?.postfx?._gradeMat?.uniforms, R = game?.engine?.renderer; if (!L || !G || !U?.uShade) return;
  const sun = L.sun, hemi = L.hemi, sh = sun.shadow, K = rowNow(L, amb);
  sh.radius = low ? 0 : 1.15;
  if (AO) { const c = L.camera; aoNow.on = !low && tune.ao !== 0; aoNow.k = tune.ao || 1.15; aoNow.floor = deep || place === 'pass' ? lightFit.y : -1e4; aoNow.tall = 2 * Math.tan(c.fov * RAD / 2) * (c.far - 600); }   // (world.js placeCamera: far is 600 past the middle of the screen)
  if (deep) {
    if (!amb || !amb.sun) {                                   // (a kit with a sun of its own keeps it: a bailey, a rim)
      const k = lum(hemi.color) * hemi.intensity;
      _col.copy(hemi.color).multiplyScalar(1 / Math.max(1e-3, lum(hemi.color))).lerp(_sky.copy(MOONLIT).multiplyScalar(1.6), K.cool);
      _col.g = Math.max(_col.g, 0.5 * (_col.r + _col.b) * 0.98);   // (never a violet: Emberlit's old fill leans to one, and pale cobbles took it whole)
      sun.color.copy(_col); sun.intensity = Math.pow(k, 0.3) * K.key * paleK(floorAlb(game.tileMap));   // (hardly by the room's fill: a dark kit isn't lost, a bright one not washed)
      hemi.intensity *= K.fill; sh.intensity = K.shadow ?? 0.76;
      globalUniforms.uSunDirection.value.copy(L._lightDir); globalUniforms.uSunColor.value.copy(_col).multiplyScalar(sun.intensity / 3.5);
    } else {                                                  // (a yard's low sun raked every stone of it to brick: the warmth left to its braziers)
      const l = lum(sun.color), w = 0.62 * Math.max(0, Math.min(1, (sun.color.r / Math.max(1e-3, sun.color.b) - 1.4) / 1.2)); if (w > 0) sun.color.lerp(_col.setRGB(1.12 * l, 0.98 * l, 0.84 * l), w);
    }
    FLOOR.value[0] = lightFit.y + 0.5; FLOOR.value[1] = lightFit.y - 0.25; FLOOR.value[2] = 0.3; FLOOR.value[3] = 1; SUNNY.value[2] = 0;
    U.uVigCap.value = 0.5;
  } else {
    const { i, u } = K, j = (i + 1) % 4;
    _col.copy(KEYS[i]).lerp(KEYS[j], u); lean(sun.color, _col, K.warm);
    if (K.bounce > 0) { const g = hemi.groundColor; lean(g, _col.copy(KEYS[i]).lerp(KEYS[j], u), K.bounce); g.multiplyScalar(1 + K.bounce); }
    _col.copy(SKIES[i]).lerp(SKIES[j], u); lean(hemi.color, _col, K.cool);
    sun.intensity *= K.key; hemi.intensity *= K.fill; globalUniforms.uSunColor.value.copy(sun.color).multiplyScalar(sun.intensity / 3.5);
    FLOOR.value[3] = 0;
    const t = (globalUniforms.uTime?.value || 0) * 0.012; SUNNY.value[0] = 5.8 + t; SUNNY.value[1] = 9.5 - 0.6 * t; SUNNY.value[2] = K.sun;   // (where a town's square stands in the light as the game opens)
    U.uVigCap.value = K.vig;
    if (K.lamps !== 1) { const P = L._pointLights; if (Array.isArray(P)) for (let n = 0; n < P.length; n++) P[n].light.intensity *= K.lamps; else for (const p of P) p.light.intensity *= K.lamps; }   // (written afresh every update)
  }
  lastE = R.toneMappingExposure *= K.e * G.exposure;
  U.uShade.value.set(shadeV[0], shadeV[1], shadeV[2]); U.uLift.value.set(K.lift[0], K.lift[1], K.lift[2]); U.uCurve.value.set(curveV[0], curveV[1], curveV[2]);
  U.uSatK.value = K.sat; U.uTop.value = K.top ?? 0.64;
}
/** what the finished picture is multiplied by before the tone curve (the exposure): an effect that wants a set brightness
 *  on the screen whatever the hour divides its own by this @returns {number} */
export const lightExposure = () => lastE;
/** the grade's tint on what stands in the shade now (light-table.js `shade`): steel is given some of it back beforehand, figures.js @returns {number[]} */
export const lightShade = () => shadeV;
/** a light's colour leant toward another's hue, its luminance kept @param {any} c @param {any} to @param {number} k */
function lean(c, to, k) { const a = lum(c); c.lerp(to.multiplyScalar(a / Math.max(1e-4, lum(to))), k); }
/** (for checks) what the light is doing now */
export const lightStats = (game) => { const L = game?.lighting; return { place, deep, e: +lastE.toFixed(3), key: L && +L.sun.intensity.toFixed(3), dir: L && L._lightDir.toArray().map((v) => +v.toFixed(3)), floor: game?.tileMap ? +floorAlb(game.tileMap).toFixed(3) : 0, box: L && [L.sun.shadow.camera.right, L.sun.shadow.camera.top, L.sun.shadow.camera.far] }; };
