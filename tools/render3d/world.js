// world.js — Luminati drawing Emberfall's world, in the game's own page (docs/luminati-port-plan.md §13 step 1; it was
// phase 0's frame, lumina/world.html). Built by tools/render3d/build.mjs with Luminati's engine and world layers and
// three.js into src/vendor/luminati-80e1aa6/luminati.js, which src/render3d/hybrid.js imports: `createWorld()`.
//
// It boots Luminati's Game on a level the game converted from the sim (src/render3d/convert.js), with none of
// Luminati's play: no title, no HUD (its UI root is a hidden element of ours), no input (its keys and pointer listen to
// a detached target, tagged by the build, so the game's own keys and taps never reach it), no sound (its audio never
// unlocks), its player hidden and its loop stopped. The game steps it once a frame. What it draws is the game's:
//   · the camera: Emberlit's own, exactly (hybrid.js works out the ground point at the middle of the screen and how many
//     CSS px a unit is; the camera here is placed to match: yaw 45°, pitch 30°, a 1° lens at the distance that gives
//     that scale, near enough orthographic that Emberlit's labels, minimap, names, bars and taps line up);
//   · the people: the sprites Emberlit chose this frame (its animator: the clip, the octant, the frame), drawn from our
//     atlases as Luminati sprites facing the camera, lit by its sun and lamps, with its shadows;
//   · the hour and the weather: the sim's;
//   · our own art where the converter kept it (a mill, a ruin, the Fens' stilts): stood as a sprite at its foot;
//   · the fights' effects (fx.js below).
// The depth of field is the menu's (Graphics: soft or off).
import * as THREE from 'three';
import { Game } from '../src/game/Game.js';
import { LightPool } from '../src/engine/lighting/LightPool.js';
import { MAX_POINT_LIGHTS } from '../src/game/World.js';
import { normalizeLevel } from '../src/engine/level/LevelFormat.js';
import { setLang } from '../src/engine/i18n/I18n.js';
import { registerCoreStrings } from '../src/engine/i18n/strings/index.js';
import { loadContentTables } from '../src/engine/i18n/ContentText.js';
import { startFonts } from '../src/engine/ui/FontLoader.js';
import { artScale } from '../src/engine/ui/UiScale.js';
import { Sprite3D } from '../src/engine/sprite/Sprite3D.js';
import { IceCrystals } from '../src/engine/fx/IceCrystals.js';
import { GroundFrost } from '../src/engine/fx/GroundFrost.js';
import { FxQuads } from '../src/engine/fx/FxQuads.js';
import { WardDome } from '../src/engine/fx/WardDome.js';
import { SpectralBlades } from '../src/engine/fx/SpectralBlades.js';
import { RockSpikes } from '../src/engine/fx/RockSpikes.js';
import { SpectralBells } from '../src/engine/fx/SpectralBells.js';
import { createFxAtlas } from '../src/engine/pixel/FxSprites.js';
import { registerPresets } from '../src/engine/fx/Particles.js';
import { globalUniforms } from '../src/engine/render/GlobalUniforms.js';
import { DEFAULT_KEYFRAMES } from '../src/engine/lighting/LightingSystem.js';
import { ARID_KEYFRAMES } from '../src/game/Climate.js';
import { registerTextureSet, TextureLibrary } from '../src/engine/pixel/Textures.js';
import { setFogStart } from '../src/game/AtmosphereFog.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { makeBuilding } from './buildkit.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { makeShadowOnly } from '../src/engine/world/ShadowCasters.js';   // (Solmere's cells: a depth-only proxy a cell, buildCity)
import { rockGeom } from '../src/engine/world/props/SmallProps.js';   // (the pass's faceted rock: buildPass)
import { buildBroadleaf } from '../src/engine/world/props/Trees.js';   // (Rookstead's great oak: buildGreatOak)
import { loadSetPieceKit } from '../src/engine/world/SetPieceKit.js';   // (the Lampdream's broken wall and its cart: buildDream)
import ENV_LIST from './env.json';
import TOWN_SETS from './town.json';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { build as buildFigure, fitPpu, pose as poseFigure, compact, findNode, applyHeroic, applyFrame, applyLook, plumb } from './figure.js';
import { applyFit } from './creatures.js';
import { setFaceStyle, forgetFace } from './faces.js';
// (GDD v1.79: every face is the painted head, faces.js paintedFace; ?faces=mesh the 3D parts, as before, for a comparison)
if (typeof location !== 'undefined' && new URLSearchParams(location.search).get('faces') === 'mesh') setFaceStyle('mesh');
import './ground.js';
import { lookQuality, lookWater, lookOuter, outerFlat, waterSea } from './look/terrain.js';   // (the AAA look's ground and water, a PROTOTYPE)
import { look as lookOn, LOOK_ANY } from './look/flags.js';
import { softSheet } from './look/shore.js';
import { seaSpit } from './look/groundmath.js';
import { createShelf } from './shelf.js';
import { LIGHT, lightPlace, lightFrame, lightFit, lightQuality, lightGlow, lightTune, lightStats, LIGHT_BLOOM } from './look/light.js';   // (the AAA look's light, a PROTOTYPE: ?look=light)
import { DEEP, buildDeep, deepQuality, deepTune, deepStats, seaOf } from './look/deep.js';   // (the AAA look's `deep`, a PROTOTYPE: what lies round a dungeon's rooms)
import { buildTrim, trimHero } from './look/deeptrim.js';
import { LIFE as ALIVE, KEEP_APART, lifeFrame, lifeMake, lifeDrop, lifeHeld, lifeBody, lifeAfter, lifeStats } from './look/life.js';
import { FIGS, figDress, figArms, figHung, figBody, figPaint, figUniforms, figMake, figDrop, figFrame, figLight, figRing, figFlush, figQuality, figStudio, figTune, figSkip, figStats } from './look/figures.js';   // (the AAA look's people, a PROTOTYPE: ?look=figures; off, none of it runs)
import { FX, fxWarm, fxBegin, fxHand, fxEnds, fxFrost, fxEnd, fxClear, fxTune, fxStats } from './look/fx.js';   // (the AAA look's `fx`, a PROTOTYPE: ?look=fx)
import { FXS } from './look/fxskills.js';
import { planeOf, litBox, cutTo } from './look/fxplane.js';
import { clothGeo, hangCloth } from './look/banners.js';   // (the AAA look's `life`, a PROTOTYPE: capes, breath, bones; off, none of it runs)
import { massifs } from './look/massif.js';   // (the AAA look's `land`, a PROTOTYPE: mountains of rock, where convert.js hands them over)
import { WIND, windCard } from './look/wind.js';   // (and its gust, through the trees, the tufts, the turf and the grain; off, none of it runs)

let ASSETS = '';                                              // (the game's assets/: createWorld's `assets`)
const FOV = 1;                                                // (degrees: near enough orthographic, see above)
const PIXEL_RATIO = 3;                                        // (the most of the device's pixel ratio Luminati draws at: boot)
const NATIVE_PER_UNIT = 16 * Math.SQRT2;                      // Emberlit's native px a unit: a tile's half-width 8 px, two tiles a unit
const SPRITE_OPTS = { billboard: 'spherical', normalUp: 0.6, wrap: 0.6, roundness: 0.35, emissive: '#ffe9d2', emissiveIntensity: 0.2 };   // (0.12: a figure outside a lamp's pool went to a black silhouette underground; Emberlit's always read)

let lang = 'en', fonts = null, tables = null, container = null, uiRoot = null;

let game = null, building = null, levelId = 0, dof = 'soft', res = 'sharp', resSet = 'sharp', yawDeg = 45, pitchDeg = 30;
// The menu's Quality (render3d/settings.js; the owner, 2026-11-12: "lets package into a high and low graphics setting
// option. high is current, low is with your recommendations without sacrificing much of the looks"). Low, from the owner's
// phone's Frame tests in Thornwick's square at dusk (docs/performance-options.md): the sun's shadow sharp-edged (one tap
// of its map, not PCF's five: 2.4 ms of 27); the lamp pool LOW_LAMPS lights, the nearest (the pool ranks them), and of
// Luminati's four effect lights only the hero's wisp and the spells' light shown (every point light is in every lit
// shader: 4 in all saved 2.7 ms of 16's, 8 only 0.8); the grade's sharpen, grain and colour fringe off (unseen at play's
// size). High: all of it as it was.
let quality = 'high', lampsSet = 0, gradeKeep = null, wispSlots = [];
const LOW_LAMPS = LIGHT ? 5 : 3;                              // (the look's light: two more, about a fiftieth of a dungeon's frame in software; the menu's Frame test times them, frametest.js lights3)
const lampsFor = () => (quality === 'low' ? LOW_LAMPS : MAX_POINT_LIGHTS);
// The levels set aside on leaving (Luminati's swapLevel `keep`), by their content (levelKey): going back re-attaches
// one, its programs compiled and its buffers on the GPU, instead of building it again (the owner, 2026-11-11: "Load
// times from town to the main map takes up to 5-6 seconds"). Each with our art stood in it (its env sprites and kit
// models), kept out of the scene meanwhile. Two at most: the overland, a town and a dungeon's floor are the round trips.
// The shelf (shelf.js) runs the swaps one at a time and files each level left under its own key: two loads overlapping
// (a restore while a level built) once filed the High Ramparts' world under Wickham Keep's key (shelf.js's header).
const ASIDE_MAX = 2;
const shelf = createShelf({ max: ASIDE_MAX, release: (/** @type {any} */ v) => { game.disposeKept(v.kept); dropEnv(v.env, v.made); } });
const CALM_FLICKER = 0.12;                                    // (frame(): underground, no light flickers more than this)
let curEnvKey = '', loading = false, lastWay = '';   // (lastWay: how the last level came: 'built', 'ahead', 'kept')
// The level next door built ahead (api.prepare: a town's overland, an overland's town), in slices (PREP_MS of work, then
// PREP_GAP ms for the frames) while this one plays, as Luminati builds a campaign's next level (prepareWorld, buildSteps
// paced); a swap to it takes it (swapLevel `prepared`), so the first trip there skips the build too. One at a time. Its
// own timer, not the frames': a slow frame (a phone's busy square) mustn't starve it.
let prep = null;
const PREP_MS = 5, PREP_GAP = 10;
function prepPump() { if (!prep || prep.done) return; prepStep(PREP_MS); setTimeout(prepPump, prep?.wait || loading ? 60 : PREP_GAP); }
function dropPrep() { if (!prep) return; try { prep.world.dispose(); } catch (err) { console.warn('[luminati] a level built ahead:', err); } prep = null; }
/** a slice of the level built ahead: its steps for about ms, or until it waits on its worker */
function prepStep(ms) {
  const p = prep;
  if (!p || p.done || p.wait || loading) return;
  const end = performance.now() + ms;
  try {
    for (;;) {
      const r = p.steps.next();
      if (r.done) { p.done = true; return; }
      if (r.value && 'wait' in r.value) { p.wait = r.value.wait; const off = () => { p.wait = null; }; p.wait.then(off, off); return; }
      if (performance.now() >= end) return;
    }
  } catch (err) { console.warn('[luminati] building a level ahead:', err); if (prep === p) prep = null; }
}
/** what a swap takes of a level built ahead: its world, its level, and its last steps run */
const preparedOf = (p) => ({ world: p.world, level: p.level, async finish() {
  for (;;) {
    if (p.wait) await p.wait;
    if (p.done) return;
    const r = p.steps.next();
    if (r.done) { p.done = true; return; }
    if (r.value && 'wait' in r.value) await r.value.wait;
  }
} });
const images = new Map(), metas = new Map();
const image = (url) => { let p = images.get(url); if (!p) { p = new Promise((res, rej) => { const i = new Image(); i.decoding = 'async'; i.onload = () => res(i); i.onerror = rej; i.src = url; }); images.set(url, p); } return p; };
// An atlas is a JSON of rects plus a PNG, and a re-bake moves the rects: a browser (or host) that cached one and not the
// other cuts from the wrong place (a stairwell drawn blank, 3494747). So the JSON is always revalidated, and its PNG is
// asked for at a version hashed from its text (`_v`): renderer.js's atlasMeta, here since Luminati loads the images.
const fnv = (t) => { let h = 0x811c9dc5; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 0x01000193); return (h >>> 0).toString(36); };
const json = (url) => { let p = metas.get(url); if (!p) { p = fetch(url, { cache: 'no-cache' }).then((r) => (r.ok ? r.text() : null)).then((t) => { if (!t) return null; const m = JSON.parse(t); Object.defineProperty(m, '_v', { value: fnv(t) }); return m; }).catch(() => null); metas.set(url, p); } return p; };

// ── the actors: one texture an atlas (each frame a UV rectangle: nothing cut), a pool of sprites an atlas ───────────
const atlases = new Map();                                    // name → { sheet, meta } | null while loading | false (failed)
function atlas(name) {
  if (atlases.has(name)) return atlases.get(name);
  atlases.set(name, null);
  json(`${ASSETS}actors/${name}.json`).then((meta) => (meta ? image(`${ASSETS}actors/${name}.alb.png?v=${meta._v}`).then((img) => [meta, img]) : [null, null])).then(([meta, img]) => {
    if (!meta) { atlases.set(name, false); return; }
    const tex = new THREE.Texture(img);
    tex.magFilter = tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false; tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping; tex.needsUpdate = true; tex.name = `ember-actor:${name}`;
    atlases.set(name, { meta, tex, sheets: new Map() });
  }).catch(() => atlases.set(name, false));
  return null;
}
/** the sheet for an atlas at a drawn size (a boss is drawn 1.3×: its own pixels per unit) */
function sheetOf(A, k) {
  const key = k.toFixed(3); let s = A.sheets.get(key);
  if (!s) {
    const m = A.meta;
    s = { texture: A.tex, frameWidth: m.cw, frameHeight: m.ch, columns: m.frames, rows: m.dirs, pixelsPerUnit: NATIVE_PER_UNIT / k,
      anchor: [m.ax / m.cw, 0], animations: { idle_down: { frames: [{ col: 0, row: 0 }], fps: 1, loop: false } }, name: A.tex.name };
    A.sheets.set(key, s);
  }
  return s;
}
const pools = new Map();                                      // sheet → Sprite3D[]
/** an atlas's sheet for the far band (C5: Solmere's crowd past the nearest few): the same frames, its own pool of sprites
 *  made without a shadow or a blob (bitFor's), one draw each @param {any} A @param {number} k */
const farSheets = new Set(), FAR_LIFT = 0.25;
function farSheetOf(A, k) {
  const key = 'far:' + k.toFixed(3); let s = A.sheets.get(key);
  if (!s) { s = { ...sheetOf(A, k) }; A.sheets.set(key, s); farSheets.add(s); }
  return s;
}
/** the actors' sprites let go at a level's change (load): every pool of an atlas's sheets, near and far, its sprites
 *  disposed and its sheets forgotten (made again as the next level wants them). A sprite draws a copy of its atlas's
 *  texture, and the atlas is on the GPU while any copy is: a hero's atlas is 23 MB (7392 × 816), and Solmere's crowd
 *  (the far band, and a stand-in drawn as its atlas while its model builds) brought another one or two to the GPU on
 *  every visit and kept them for good (memwalk.mjs --city: hero_cleric, _rogue, _barbarian, _mage … a round trip each).
 *  The atlas itself (its picture and texture, `atlases`) stays: a copy made again uploads it again. */
function dropActorPools() {
  for (const A of atlases.values()) {
    if (!A) continue;
    for (const sh of A.sheets.values()) {
      const p = pools.get(sh); if (!p) continue;
      for (const sp of p) { game.engine.scene.remove(sp); sp.dispose(); }
      pools.delete(sh); farSheets.delete(sh);
    }
    A.sheets.clear();
  }
}
function spriteFor(sheet, n) {
  let p = pools.get(sheet); if (!p) pools.set(sheet, (p = []));
  while (p.length <= n) { const s = new Sprite3D(sheet, { ...SPRITE_OPTS }); s.visible = false; game.engine.scene.add(s); p.push(s); }
  return p[n];
}
// the foot of a sprite drawn at Emberlit's anchor: the plane's bottom row stands nearer the camera, by the pixels under
// the anchor, so the anchor lands where Emberlit drew it (a ground step toward the camera moves the screen half its
// length down: pitch 30°)
function standAt(s, X, Z, belowPx, ppu) {
  const back = (2 * belowPx) / ppu / Math.SQRT2;
  const tm = game.tileMap, x = X + back, z = Z + back;
  s.position.set(x, tm.getHeight(X, Z), z);
}

// ── the people as models (docs/dungeon-kit-proposal.md §9, 4b; the owner, 2026-11-09: "Lets do just the character and
// npc model change to 4b at 3x") ──────────────────────────────────────────────────────────────────────────────────────
// Each figure Emberlit draws is stood here as its variant's KayKit model, built by the bake's own code (figure.js: the
// same loadout, face, gear, repaint and heroic proportions as its atlas), at the atlas's size (the bake's pixels a unit),
// posed at the clip and frame Emberlit's animator chose, played on smoothly between the baked frames, and turned smoothly
// toward its octant. The animator stays the authority: when a swing lands, when a walk steps, which way they face. The
// models come from assets/models (tools/actor-lab/models.mjs). A figure whose model isn't in yet, or ?figures=sprites
// (settings figures), is drawn as its sprite, as before.
let FIGURES = 'models';
const _camDir = new THREE.Vector3();
const FILL = 0.4;                                             // (the share of the sprites' self-light a model gets: the owner's 4b; it catches the room's light as a card can't)
let cast = null, castAsked = false;                           // assets/models/cast.json: the actors' variants, sizes and clips
let figErr = '';                                              // (the first model that failed, and why: the menu's Graphics says so, for a phone we can't see)
const castOf = (name) => {
  if (!castAsked) { castAsked = true; json(`${ASSETS}models/cast.json`).then((c) => { cast = c || false; if (!c) figErr ||= 'models/cast.json unreadable'; }); }
  return cast ? cast.actors[name] || false : cast === false ? false : null;
};
const gltfLoader = new GLTFLoader(), gltfs = new Map();
// the bake's paths (./models/<file>) to the game's assets, at cast.json's version (a model re-made with the cast, so a
// browser's old copy of a .glb isn't used against the new cast; cast.json itself is always revalidated, json above); each
// build gets its own copy of the scene (bones, meshes), sharing geometry, textures and clips
const loadModel = (u) => {
  const url = `${ASSETS}models/${u.replace('./models/', '')}${cast && cast._v ? `?v=${cast._v}` : ''}`;
  let p = gltfs.get(url); if (!p) { p = gltfLoader.loadAsync(url); gltfs.set(url, p); }
  return p.then((g) => ({ scene: cloneSkinned(g.scene), animations: g.animations }));
};
const metaOf = new Map();                                     // atlas name → its JSON (the clips' columns), once in
const templates = new Map();                                  // atlas name → { root, clips, frame, ppu, minY } | null (building) | false
/** a variant as a member wears it: their face and build (appearance), what they have equipped (gear) @param {any} v @param {any} look */
// (bare: a member's helm hidden, GDD v1.65: the model's own Helmet, Hat or Hood off too, as the creation preview's bare is; the
// owner, 2026-11-16, "hiding helm on rogue does not work": the rogue's hood is the KayKit model's Rogue_Hooded, not a worn helm)
const BARE = /Helmet|Hat|Hood/;
const withLook = (v, look) => (!look ? v : { ...v, ...(look.appearance ? { appearance: look.appearance } : {}), ...(look.gear ? { gear: look.gear } : {}),
  ...(look.bare && v.show ? { show: v.show.filter((n) => !BARE.test(n)) } : {}),
  ...(look.bare && /_Hooded$/.test(v.model || '') ? { model: v.model.replace(/_Hooded$/, '') } : {}) });   // (the rogue's hood is the whole model, Rogue_Hooded: bare, KayKit's own Rogue, the same rig)
// (GDD v1.65) a member with a look of their own (a.look: its appearance, a.lk its key) has a template of its own, its
// atlas's clips and size, its face and build its own: one build a look, its copies sharing it as any figure's do
function templateOf(name, def, look = null, lk = '') {
  const tk = lk ? `${name}#${lk}` : name, t = templates.get(tk); if (t !== undefined) return t;
  templates.set(tk, null);
  if (!metaOf.has(name)) json(`${ASSETS}actors/${name}.json`).then((m) => metaOf.set(name, m));
  buildFigure(withLook(def.v, look), { far: false, load: loadModel, faces: async () => cast.faces, lod: 'play' }).then((c) => {   // (the head as play draws it: faces.js LOD)
    const fig = FIGS ? figDress(c, name, def.v, look) : null;   // (look `figures`: what each vertex is made of, the waist)
    const rest = []; c.root.traverse((b) => { if (b.isBone) rest.push([b, b.position.clone(), b.quaternion.clone(), b.scale.clone()]); });
    poseFigure(c, 'Idle', 0, true);                           // (sized from the heroic idle, as the bake fits it)
    const { box, ppu } = fitPpu(c.root, def.v, def.px);
    for (const [b, p, q, s] of rest) { b.position.copy(p); b.quaternion.copy(q); b.scale.copy(s); }
    if (fig) figArms(c.root, def.v);
    const cut = compact(c.root, mergeGeometries, KEEP_APART);              // (once a figure: its copies share the merged parts)
    if (fig) { figHung(c.root); const B = figBody(c.root); fig.w = B.w; fig.d = B.d; }   // (its one body, for the shadow map and through walls)
    templates.set(tk, { root: c.root, clips: c.clips, frame: c.frame, creature: c.creature || null, look: c.look || null, ppu, minY: box.min.y, meshes: cut, ...(fig ? { fig } : null) });
  }).catch((e) => { console.warn('[luminati] figure', tk, e); figErr ||= `${tk}: ${e?.message || e}`; templates.set(tk, false); });
  return null;
}
// (an heirloom's flourish, embers drifting up round a figure wearing one, was here from 2026-11-10; the owner, 2026-11-12:
// "Stop adding the sparkles around a character when they wear Heirloom items". An heirloom shows as its piece does, and by
// its amber frame in the bag.)

const HEAD_SHADOW = typeof location !== 'undefined' && new URLSearchParams(location.search).get('headshadow') === '1';
// the view's frustum, for a figure's sphere (placeFigure): set once a frame from the camera, before the people are stood
const _frustum = new THREE.Frustum(), _vp = new THREE.Matrix4(), _figSphere = new THREE.Sphere(new THREE.Vector3(), 1);
let frustumOn = false, figCulled = 0;
const absent = new Set();                                     // the keys of those this frame neither a model nor a sheet yet: no ring under them
const figs = new Map();                                       // a figure's key (hybrid.js) → its model, posed
let figSeen = 0, figNow = 0;   // (figNow: the frame's clock, ms: the sweep goes by time too, v1.146 perf pass: a slow phone's minute was three by frames)
// the halo round a full cage's soul (figureFor): one additive sprite material, a soft violet disc, made once
let haloMat = null;
function soulHalo() {
  if (haloMat) return haloMat;
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(225,210,255,0.95)'); r.addColorStop(0.25, 'rgba(170,140,255,0.55)'); r.addColorStop(1, 'rgba(120,80,230,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  haloMat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  return haloMat;
}
function figureFor(key, name, T) {
  let f = figs.get(key);
  if (f && f.name !== name) { dropFigure(f); figs.delete(key); f = null; }
  if (f) return f;
  const root = cloneSkinned(T.root), mats = [], meshes = [], figU = FIGS ? figUniforms() : null;
  root.traverse((o) => {
    if (!o.isMesh) return;
    if (o.userData.figOne) { o.onBeforeShadow = freshDepth; return; }   // (look `figures`: the one body, its own material: figures.js)
    meshes.push(o);
    o.castShadow = (!o.userData.face || HEAD_SHADOW) && !o.userData.figIn; o.receiveShadow = true; o.frustumCulled = false;   // (the head out of the shadow pass: the body's shadow is the figure's)
    o.onBeforeShadow = freshDepth;   // (its depth program at its first shadow draw: freshDepth)
    o.material = o.material.clone();
    // matte, as the atlases are (they're baked unlit): KayKit's sheen took the hero's carry light, a light at the shoulder,
    // as a white blaze on the helmet
    if (o.material.isMeshStandardMaterial) { o.material.metalness = 0; o.material.roughness = Math.max(o.material.roughness ?? 1, 0.92); }
    // (the skeletons' eyes and a lantern's glass keep their own glow; an unlit material, a prop's MeshBasicMaterial, has
    // no emissive: given one, three's uniforms threw mid-render)
    const own = /Eyes/.test(o.name) || (!!o.userData.glow && !o.material.userData.rarity) || !o.material.emissive;
    if (!own) { o.material.emissive = o.material.map ? new THREE.Color(0xffe9d2) : o.material.color.clone(); if (o.material.map) o.material.emissiveMap = o.material.map; }
    // a compacted face (figure.js compact) is coloured by vertex: its fill is too, or every part of it glowed one white
    if (figU && !own) figPaint(o.material, figU, o.material.userData.rarity || 0);
    else if (!own && o.material.vertexColors) {
      o.material.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n#ifdef USE_COLOR\n\ttotalEmissiveRadiance *= vColor.rgb;\n#endif'); };
      o.material.customProgramCacheKey = () => 'ember-figure-vc';
    }
    mats.push({ m: o.material, own, base: o.material.emissive ? o.material.emissive.clone() : null, add: o.material.userData.rarity || 0, shine: !!o.material.userData.shine });   // (add: a piece's rarity, its own colours lit over the fill: gear.js lookOn)
  });
  const bones = []; root.traverse((b) => { if (b.isBone) bones.push([b, b.position.clone(), b.quaternion.clone(), b.scale.clone()]); });
  // (creature: a creature keeps its own proportions, figure.js pose, and one on KayKit's rig its joints; without it the
  // heroes' heroic pass shrank a creature's head to 0.62 in the world, the atlases had it as built)
  // a Cult harvester's caught soul (props.js cagepole Cage_Soul): lit only in a cage that holds one (a.empty: the lot's
  // empty cages, dark; the leader's full one burns, the one the Sickpools want broken: lamps.js)
  const souls = []; root.traverse((o) => { if (o.name === 'Cage_Soul') souls.push(o); });
  // an elite's own parts (props.js `Elite_`: the thorn-warden's holly), hidden but on an elite (a.eliteParts: hybrid.js ELITE_PARTS)
  const elite = []; root.traverse((o) => { if (/^Elite_/.test(o.name)) elite.push(o); });
  for (const s of souls) { const h = new THREE.Sprite(soulHalo()); h.scale.setScalar(0.9 / Math.max(1e-3, s.scale.x)); h.renderOrder = 2; s.add(h); s.scale.multiplyScalar(1.3); }   // (a halo three times the soul, so a full cage reads at a phone's size)
  f = { name, root, mixer: new THREE.AnimationMixer(root), clips: T.clips, frame: T.frame, creature: T.creature, look: T.look, bones, mats, shines: mats.some((q) => q.shine), yaw: null, key: '', fpos: 0, seen: 0, lit: '', souls, elite, meshes, sh: true,
    stack: T.creature === 'furnace' ? stackOf(root) : null, puff: 0, puffN: 0, eye: T.creature === 'pilgrim' ? eyeOf(root) : null, figU };
  if (FIGS) figMake(f, T);
  if (ALIVE) lifeMake(f, key);                                       // (look `life`: its cape's cloth, its bones to breathe with)
  game.engine.scene.add(root); figs.set(key, f);
  return f;
}
/** (the AAA look's light: its exposure ahead of the tone curve drew the old halo's faint skirt as a flat tan disc with a rim) a lamp's
 *  halo with no edge to it: amber, a third of the size it was to the eye, gone by the cube of the way out */
function lampHalo() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d')), im = g.createImageData(64, 64);
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { const r = Math.min(1, Math.hypot(x - 31.5, y - 31.5) / 31), k = (1 - r) ** 3.4 * 0.34, o = (y * 64 + x) * 4; im.data[o] = 255; im.data[o + 1] = 168; im.data[o + 2] = 78; im.data[o + 3] = Math.round(255 * k); }
  g.putImageData(im, 0, 0); return new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
}
/** a figure let go: out of the scene, with what its copy made for itself, its materials (figureFor clones them) and its
 *  skeletons' bone textures (cloneSkinned makes a skeleton a copy: each a float texture on the GPU, never freed when a
 *  figure was only taken out of the scene: memwalk.mjs --city, a dozen a round trip to Solmere) */
function dropFigure(f) {
  game.engine.scene.remove(f.root);
  f.mixer.stopAllAction(); f.mixer.uncacheRoot(f.root);
  if (ALIVE) lifeDrop(f);
  if (FIGS) figDrop(f);
  for (const q of f.mats) q.m.dispose();
  f.root.traverse((o) => { if (o.isSkinnedMesh) o.skeleton?.dispose(); });
}
// ── Furnace Nine's stack smoke (docs/art-critic-pass-reach-fx.md; the owner: "has smoke as solid geometry that doesn't
// drift") ──────────────────────────────────────────────────────────────────────────────────────────────────────────────
// Its smoke was two grey blobs over its stack, carried round with its head (creatures.js furnace). Now the stack breathes
// it: a puff of Luminati's lit smoke particles every STACK_EVERY s from the fire at its lip, each left where it was let go
// to rise, swell, thin and go with the wind (a burst each, in world space: an emitter's particles go wherever it goes), and
// now and then a spark. The lip is the highest point of its fire (the glow mesh, 'Eyes': the stack's fire disc over its
// mouth and eyes), found once, skinned each frame.
const STACK_EVERY = 0.14, STACK_SPARK = 5;                    // (a puff a seventh of a second; a spark every fifth)
registerPresets({
  // (H2, the Pilgrims' Stair's Last Ledge) the cornice going over the drop: a pour of snow powder off the edge, falling and
  // spreading into the cloud, and lumps of it tumbling; a burst of snow kicked up round one knocked down off it
  emberCornicePowder: { mode: 'burst', motion: 'emit', texture: 'smoke', blending: 'normal', variants: 1, lit: 1, pulse: 0, tumble: 0, aspect: 1, streak: 0, fade: [0.02, 0.55], twinkle: 0, blink: 0, nightVisibility: 0,
    count: 26, life: [1.4, 2.4], size: [0.5, 0.9], sizeEnd: 3.2, spawnSize: [1.6, 0.2, 1.6], burstSpeed: [0.3, 1.0], burstUp: [0.4, 1.4], gravity: -3.2, drag: 0.9, windInfluence: 0.5, spin: [0.2, 0.7],
    color: '#f6faff', colorEnd: '#b8cce4', alpha: 0.9 },
  emberCorniceLumps: { mode: 'burst', motion: 'emit', texture: 'smoke', blending: 'normal', variants: 1, lit: 1, pulse: 0, tumble: 0, aspect: 1, streak: 0, fade: [0, 0.4], twinkle: 0, blink: 0, nightVisibility: 0,
    count: 10, life: [0.8, 1.4], size: [0.16, 0.28], sizeEnd: 0.4, spawnSize: [1.6, 0.1, 1.6], burstSpeed: [0.4, 1.2], burstUp: [0.6, 1.6], gravity: -10, drag: 0.3,
    color: '#ffffff', colorEnd: '#dce8f6', alpha: 1 },
  emberKnockSnow: { mode: 'burst', motion: 'emit', texture: 'smoke', blending: 'normal', variants: 1, lit: 1, pulse: 0, tumble: 0, aspect: 1, streak: 0, fade: [0.02, 0.5], twinkle: 0, blink: 0, nightVisibility: 0,
    count: 12, life: [0.6, 1.1], size: [0.3, 0.5], sizeEnd: 1.3, spawnSize: [0.6, 0.1, 0.6], burstSpeed: [0.8, 1.8], burstUp: [0.8, 1.8], gravity: -4, drag: 1.4, windInfluence: 0.2, spin: [0.2, 0.6],
    color: '#f4f8ff', colorEnd: '#a8bcd8', alpha: 0.92 },
  // (H3, the Soulcracks' Choir) a glassed pilgrim stepping out (renderer.js puffs 'choir'): shards of the violet-white glass
  // thrown off him, glinting as they tumble and fall, and the glass's dust hanging after
  emberGlassShards: { mode: 'burst', motion: 'emit', texture: 'streak', blending: 'additive', variants: 1, lit: 0, pulse: 0, tumble: 1, aspect: 2.2, streak: 0, fade: [0, 0.35], twinkle: 0.5, blink: 0, nightVisibility: 0,
    count: 22, life: [0.6, 1.1], size: [0.08, 0.14], sizeEnd: 0.1, spawnSize: [0.5, 0.8, 0.5], burstSpeed: [1.4, 3.0], burstUp: [1.4, 3.2], gravity: -9, drag: 0.4,
    colors: ['#f4eeff', '#cbb8ff', '#9a80ff'], alpha: 1 },
  emberGlassDust: { mode: 'burst', motion: 'emit', texture: 'smoke', blending: 'normal', variants: 1, lit: 1, pulse: 0, tumble: 0, aspect: 1, streak: 0, fade: [0.02, 0.5], twinkle: 0, blink: 0, nightVisibility: 0,
    count: 12, life: [0.8, 1.4], size: [0.3, 0.5], sizeEnd: 1.2, spawnSize: [0.6, 0.6, 0.6], burstSpeed: [0.4, 1.0], burstUp: [0.4, 1.0], gravity: -1, drag: 1.4, windInfluence: 0.1, spin: [0.2, 0.5],
    color: '#d8ccf4', colorEnd: '#6a5c8c', alpha: 0.7 },
  // (v1.157) the Grace's boarders up out of the surf (hybrid.js: a boarder first seen): a burst of white water about
  // their knees, falling back, and a few drops thrown higher
  emberSurf: { mode: 'burst', motion: 'emit', texture: 'smoke', blending: 'normal', variants: 1, lit: 1, pulse: 0, tumble: 0, aspect: 1, streak: 0, fade: [0.02, 0.5], twinkle: 0, blink: 0, nightVisibility: 0,
    count: 20, life: [0.7, 1.3], size: [0.45, 0.8], sizeEnd: 1.4, spawnSize: [0.9, 0.1, 0.9], burstSpeed: [0.8, 2.0], burstUp: [1.6, 3.2], gravity: -5, drag: 1.2, windInfluence: 0.2, spin: [0.2, 0.8],
    color: '#f4fbff', colorEnd: '#7fa6b8', alpha: 0.95 },   // (round 1, 0.25–0.45 near-white: unseen against the sand)
  emberSurfDrops: { mode: 'burst', motion: 'emit', texture: 'streak', blending: 'normal', variants: 1, lit: 1, pulse: 0, tumble: 0, aspect: 3, streak: 0.03, fade: [0, 0.3], twinkle: 0, blink: 0, nightVisibility: 0,
    count: 16, life: [0.5, 0.9], size: [0.06, 0.09], sizeEnd: 0.3, spawnSize: [0.4, 0.1, 0.4], burstSpeed: [0.8, 2.0], burstUp: [2.5, 4.0], gravity: -9, drag: 0.6,
    colors: ['#ffffff', '#d8ecf0', '#b0ccd4'], alpha: 0.9 },
  // the stack's smoke: grey, lit by the world, its colour white-balanced as it's let go (greyPuff); rising, swelling and
  // leaning off downwind (a burst, as Luminati's deathPoof: its pool and program)
  emberStackSmoke: { mode: 'burst', motion: 'emit', texture: 'smoke', blending: 'normal', variants: 1, lit: 1, pulse: 0, tumble: 0, aspect: 1, streak: 0, fade: [0.05, 0.6], twinkle: 0, blink: 0, nightVisibility: 0,
    count: 1, life: [3.6, 5.2], size: [0.55, 0.85], sizeEnd: 3.8, spawnSize: [0.3, 0.05, 0.3], velocity: [0.1, 1.45, 0.05], velocityVariance: [0.16, 0.2, 0.16],
    burstSpeed: [0.05, 0.25], burstUp: [0, 0.2], gravity: 0.12, drag: 0.35, windInfluence: 0.85, spin: [0.1, 0.4], color: '#7e7974', alpha: 0.64 },
  // a spark up out of it (Luminati's hitSpark's pool: a streak)
  emberStackSpark: { mode: 'burst', motion: 'emit', texture: 'streak', blending: 'additive', variants: 1, lit: 0, pulse: 0, tumble: 0, aspect: 4, streak: 0.04, fade: [0, 0.3], twinkle: 0, blink: 0, nightVisibility: 0,
    count: 1, life: [0.5, 1.0], size: [0.04, 0.06], sizeEnd: 0.4, spawnSize: [0.18, 0.05, 0.18], burstSpeed: [0.2, 0.6], burstUp: [1.6, 2.6], gravity: -1.5, drag: 0.6, windInfluence: 0.3,
    colors: ['#ffd27a', '#ff9a3c', '#ff6a1e'], hdr: 3, alpha: 1 },
  // the rest (renderer.js puffs): Oruth's hammer on his anvil, sparks thrown up off its face and falling
  emberForgeSparks: { mode: 'burst', motion: 'emit', texture: 'streak', blending: 'additive', variants: 1, lit: 0, pulse: 0, tumble: 0, aspect: 4, streak: 0.04, fade: [0, 0.3], twinkle: 0, blink: 0, nightVisibility: 0,
    count: 12, life: [0.3, 0.75], size: [0.04, 0.07], sizeEnd: 0.5, spawnSize: [0.15, 0.05, 0.15], burstSpeed: [1.2, 3.4], burstUp: [1.8, 3.6], gravity: -9, drag: 1.2,
    colors: ['#fff4c8', '#ffd27a', '#ff9a3c'], hdr: 4, alpha: 1 },
  // a spoiled piece: a puff of dark smoke off the anvil, slow, and the piece's embers falling dead
  emberSpoilSmoke: { mode: 'burst', motion: 'emit', texture: 'smoke', blending: 'normal', variants: 1, lit: 1, pulse: 0, tumble: 0, aspect: 1, streak: 0, fade: [0.05, 0.6], twinkle: 0, blink: 0, nightVisibility: 0,
    count: 16, life: [1.6, 2.6], size: [0.4, 0.7], sizeEnd: 3.6, spawnSize: [0.6, 0.3, 0.6], burstSpeed: [0.3, 0.9], burstUp: [0.8, 1.6], gravity: 0.25, drag: 1.4, windInfluence: 0.3, spin: [0.2, 0.8],
    color: '#4e4641', colorEnd: '#76716c', alpha: 0.72 },
  emberSpoilEmbers: { mode: 'burst', motion: 'emit', texture: 'streak', blending: 'additive', variants: 1, lit: 0, pulse: 0, tumble: 0, aspect: 4, streak: 0.04, fade: [0, 0.3], twinkle: 0, blink: 0, nightVisibility: 0,
    count: 8, life: [0.5, 1.0], size: [0.035, 0.05], sizeEnd: 0.3, spawnSize: [0.3, 0.1, 0.3], burstSpeed: [0.3, 1.0], burstUp: [0.2, 0.9], gravity: -6, drag: 1,
    colors: ['#ff7a2a', '#c8401a', '#7a2a14'], hdr: 1.8, alpha: 1 },
  // a wight risen re-armed: a column of forge-sparks up round it
  emberArmSparks: { mode: 'burst', motion: 'emit', texture: 'streak', blending: 'additive', variants: 1, lit: 0, pulse: 0, tumble: 0, aspect: 4, streak: 0.04, fade: [0, 0.3], twinkle: 0, blink: 0, nightVisibility: 0,
    count: 22, life: [0.5, 1.1], size: [0.045, 0.075], sizeEnd: 0.4, spawnSize: [0.7, 0.3, 0.7], burstSpeed: [0.4, 1.6], burstUp: [2.2, 4.4], gravity: -4, drag: 1.1,
    colors: ['#fff0c0', '#ffc060', '#ff7a2a'], hdr: 3.6, alpha: 1 },
  // a vent letting go: slag thrown up and falling back, and a breath of its smoke
  emberVentSlag: { mode: 'burst', motion: 'emit', texture: 'streak', blending: 'additive', variants: 1, lit: 0, pulse: 0, tumble: 0, aspect: 4, streak: 0.04, fade: [0, 0.3], twinkle: 0, blink: 0, nightVisibility: 0,
    count: 12, life: [0.4, 0.8], size: [0.05, 0.08], sizeEnd: 0.5, spawnSize: [0.5, 0.05, 0.5], burstSpeed: [0.4, 1.4], burstUp: [2.4, 4.2], gravity: -10, drag: 0.8,
    colors: ['#ffe08a', '#ff8a2a', '#ff4a12'], hdr: 3.4, alpha: 1 },
  emberVentSmoke: { mode: 'burst', motion: 'emit', texture: 'smoke', blending: 'normal', variants: 1, lit: 1, pulse: 0, tumble: 0, aspect: 1, streak: 0, fade: [0.05, 0.6], twinkle: 0, blink: 0, nightVisibility: 0,
    count: 4, life: [1.2, 2.0], size: [0.3, 0.45], sizeEnd: 3, spawnSize: [0.5, 0.1, 0.5], burstSpeed: [0.1, 0.4], burstUp: [0.8, 1.4], gravity: 0.2, drag: 1.4, windInfluence: 0.4, spin: [0.2, 0.6],
    color: '#3a302a', colorEnd: '#625a54', alpha: 0.5 },
  // (T6, the Ember Pit) the vessel's fire thrown up as a rank walks in (and the Kindler last): sparks of the Ember's orange high
  // over its mouth; the flame going out, its last embers falling dead and a breath of cold mist; the vessel broken, its pale
  // iron in shards and the soul-light thrown out of it
  emberVesselSparks: { mode: 'burst', motion: 'emit', texture: 'streak', blending: 'additive', variants: 1, lit: 0, pulse: 0, tumble: 0, aspect: 4, streak: 0.05, fade: [0, 0.3], twinkle: 0.2, blink: 0, nightVisibility: 0,
    count: 26, life: [0.6, 1.3], size: [0.05, 0.09], sizeEnd: 0.4, spawnSize: [0.6, 0.2, 0.6], burstSpeed: [0.8, 2.4], burstUp: [3.0, 5.6], gravity: -5, drag: 0.8,
    colors: ['#fff4c8', '#ffc060', '#ff7a2a'], hdr: 4, alpha: 1 },
  emberVesselCold: { mode: 'burst', motion: 'emit', texture: 'smoke', blending: 'normal', variants: 1, lit: 1, pulse: 0, tumble: 0, aspect: 1, streak: 0, fade: [0.05, 0.6], twinkle: 0, blink: 0, nightVisibility: 0,
    count: 16, life: [1.4, 2.4], size: [0.4, 0.7], sizeEnd: 2.4, spawnSize: [1.2, 0.3, 1.2], burstSpeed: [0.2, 0.7], burstUp: [0.4, 1.2], gravity: -0.2, drag: 1.4, windInfluence: 0.2, spin: [0.2, 0.5],
    color: '#c8d4e2', colorEnd: '#5a626c', alpha: 0.45 },
  emberVesselIron: { mode: 'burst', motion: 'emit', texture: 'streak', blending: 'normal', variants: 1, lit: 1, pulse: 0, tumble: 1, aspect: 1.6, streak: 0, fade: [0, 0.3], twinkle: 0, blink: 0, nightVisibility: 0,
    count: 20, life: [0.7, 1.2], size: [0.1, 0.2], sizeEnd: 0.9, spawnSize: [1.0, 0.6, 1.0], burstSpeed: [1.6, 3.6], burstUp: [1.8, 3.8], gravity: -10, drag: 0.4,
    colors: ['#dcdad2', '#b4b2aa', '#8a8882'], alpha: 1 },
});
/** the furnace's stack lip: its fire's highest vertex, as { mesh, idx } (null if it has none) @param {THREE.Object3D} root */
function stackOf(root) {
  let best = null, by = -Infinity;
  root.traverse((o) => {
    if (!o.isSkinnedMesh || !o.userData.glow) return;
    const P = o.geometry.attributes.position;
    for (let i = 0; i < P.count; i++) if (P.getY(i) > by) { by = P.getY(i); best = { mesh: o, idx: i }; }
  });
  return best;
}
const _stack = new THREE.Vector3();
// Smoke grey under any light (docs/art-critic-pass-reach-fx.md, rounds 4–7). The smoke is lit: Luminati's particle
// shader takes its colour × (amb + sun × 0.75), amb its own grey-blue by the night. Underground that "sun" is the rooms'
// warm key ((1.1, 0.56, 0.52) in the Old Barrows): the smoke went red-brown, the room's violet air over it, and it read
// purple. Each puff is let go white-balanced against the light it's let go in: STACK_GREY of the light's hue taken off
// (a quarter kept, so at dusk it takes the dusk as the works' chimney smoke beside it does), its brightness kept (Rec. 709
// luma), so it sits dark in a dark room and dims at night as everything round it does, but stays smoke. Its colour is a
// burst's own, written as it's let go (Particles.burst: the resolved preset's _color, cached per preset), so the cached
// config's colour is set before each puff: nothing made, no program (STACK_GAIN: no channel more than doubled under a
// light that has next to none of it).
const STACK_GREY = 0.75, STACK_GAIN = 2, NO_OVERRIDES = Object.freeze({});
let stackP = null, stackCfg = null, stackBase = null;
const greyGain = (t, L) => (t > 1e-3 ? Math.min(STACK_GAIN, 1 + STACK_GREY * (L / t - 1)) : 1);
function greyPuff(P) {
  if (stackP !== P) { stackP = P; stackCfg = P._burstConfig ? P._burstConfig('emberStackSmoke', NO_OVERRIDES) : null; stackBase = stackCfg ? stackCfg._color.clone() : null; }
  if (!stackCfg) return;
  const s = globalUniforms.uSunColor.value, n = globalUniforms.uNight.value;   // (the shader's own: Particles.js, a lit burst)
  const r = 0.42 - 0.36 * n + s.r * 0.75, g = 0.45 - 0.37 * n + s.g * 0.75, b = 0.52 - 0.37 * n + s.b * 0.75, L = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  stackCfg._color.setRGB(stackBase.r * greyGain(r, L), stackBase.g * greyGain(g, L), stackBase.b * greyGain(b, L));
}
/** the stack breathing, dt s of it (placeFigure, a furnace stood this frame) */
function puffStack(f, dt) {
  const P = game?.particles; if (!P || !f.stack) return;
  f.puff += dt; if (f.puff < STACK_EVERY) return;
  greyPuff(P);
  const { mesh, idx } = f.stack;
  _stack.fromBufferAttribute(mesh.geometry.attributes.position, idx); mesh.applyBoneTransform(idx, _stack); _stack.applyMatrix4(mesh.matrixWorld);
  for (; f.puff >= STACK_EVERY; f.puff -= STACK_EVERY) { P.burst('emberStackSmoke', _stack, 1); if (++f.puffN % STACK_SPARK === 0) P.burst('emberStackSpark', _stack, 1); }
}
/** the bosses' moments in Luminati's particles (renderer.js puffs, hybrid.js), each a burst where it happens */
const _puff = new THREE.Vector3();
// (H2, the Pilgrims' Stair's Last Ledge) the cornice's lip (buildPass 'cornice'): its instanced lumps, where each sits, and
// the stretches gone over the drop. A stretch marked (a 'cornice' tell, its span) shivers and sags as it winds; landed
// (renderer.js puffs 'cornice'), its lumps fall away tumbling into the cloud, are gone a while, and drift back (the sim's
// cornice is still there to be marked again: nothing is taken off the ledge, only its look)
let cornice = /** @type {any} */ (null);
const CORNICE_FALL = 1.6, CORNICE_GONE = 6, CORNICE_BACK = 0.9;
const _cm = new THREE.Matrix4(), _cp = new THREE.Vector3(), _cs = new THREE.Vector3(), _cq = new THREE.Quaternion(), _cr = new THREE.Quaternion(), _ce = new THREE.Euler();
const inSpan = (b, S) => b.cx >= S[0] && b.cx < S[2] + 0.001 && b.cz >= S[1] && b.cz < S[3] + 0.001;
/** a stretch of the cornice goes over the drop (placePuffs) @param {number[]} span Luminati's units */
function corniceFall(span) { if (cornice) cornice.falls.push({ span, t: 0 }); }
/** the cornice's lumps this frame: a marked stretch shivering, a fallen one falling, gone, coming back @param {any[]} tells @param {number} dt */
function corniceFrame(tells, dt) {
  const C = cornice; if (!C || !C.im.parent) return;
  for (const F of C.falls) F.t += Math.min(0.1, dt);
  C.falls = C.falls.filter((F) => F.t < CORNICE_GONE + CORNICE_BACK);
  const marks = (tells || []).filter((t) => t.kind === 'cornice' && t.span && !(t.hit > 0));
  if (!marks.length && !C.falls.length && !C.shiver) return;
  const now = performance.now() * 0.001;
  C.base.forEach((b, i) => {
    const F = C.falls.find((q) => inSpan(b, q.span)), M = marks.find((t) => inSpan(b, t.span));
    _cp.copy(b.p); _cq.copy(b.q); _cs.copy(b.s);
    if (F) {
      if (F.t < CORNICE_FALL) {
        const u = F.t, d = 0.08 * b.k;   // (the curl under goes first, the top last)
        const v = Math.max(0, u - d);
        _cp.x += b.out[0] * (0.6 * v + 0.2 * v * v); _cp.z += b.out[1] * (0.6 * v + 0.2 * v * v); _cp.y -= 6 * v * v;
        _ce.set(b.out[1] * v * 2.2, 0, -b.out[0] * v * 2.2); _cr.setFromEuler(_ce); _cq.premultiply(_cr);
        _cs.multiplyScalar(Math.max(0.05, 1 - 0.35 * v));
      } else if (F.t < CORNICE_GONE) _cs.setScalar(0);
      else _cs.multiplyScalar(Math.min(1, (F.t - CORNICE_GONE) / CORNICE_BACK));
    } else if (M) {
      const p = M.p, j = Math.sin(now * 38 + i * 1.7) * 0.014 * p;
      _cp.y -= 0.05 * p * p + j; _cp.x += b.out[0] * (0.04 * p + j); _cp.z += b.out[1] * (0.04 * p - j);
      _ce.set(b.out[1] * 0.16 * p, 0, -b.out[0] * 0.16 * p); _cr.setFromEuler(_ce); _cq.premultiply(_cr);
    }
    _cm.compose(_cp, _cq, _cs); C.im.setMatrixAt(i, _cm);
  });
  C.im.instanceMatrix.needsUpdate = true; C.shiver = marks.length > 0 || C.falls.length > 0;
}
const PUFFS = { surf: [['emberSurf', 20, 0.15], ['emberSurfDrops', 16, 0.2]], strike: [['emberForgeSparks', 12, 0.55]], arm: [['emberArmSparks', 22, 0.3]], spoil: [['emberSpoilSmoke', 14, 0.6], ['emberSpoilEmbers', 8, 0.55]], vent: [['emberVentSlag', 12, 0.1], ['emberVentSmoke', 4, 0.2]],
  cornice: [['emberCornicePowder', 26, 0.1], ['emberCorniceLumps', 12, 0.2]], knock: [['emberKnockSnow', 12, 0.1]],
  choir: [['emberGlassShards', 22, 0.6], ['emberGlassDust', 12, 0.3]],   // (H3: a glassed pilgrim steps out of the glass)
  // (H4, the Barracks Chapel: the guard-lamp landing on the flags, its glass bursting when it's broken; a Praetorian called out
  // of the frozen ranks, the rime cracking off him)
  lampfall: [['emberCornicePowder', 18, 0.1], ['emberGlassDust', 8, 0.7]], lampbreak: [['emberGlassShards', 26, 1.2], ['emberGlassDust', 14, 0.9]], frostcrack: [['emberKnockSnow', 14, 0.9]],
  // (T6, the Ember Pit: a rank walking into the vessel's fire, the Kindler last; its flame out; it broken)
  vesselfed: [['emberVesselSparks', 26, 1.6]], vesseldark: [['emberSpoilEmbers', 14, 1.4], ['emberVesselCold', 16, 0.8]], vesselbreak: [['emberVesselIron', 22, 0.8], ['emberGlassShards', 20, 1.2], ['emberVesselCold', 10, 0.6]] };
function placePuffs(list) {
  const P = game?.particles; if (!P || !list) return;
  for (const q of list) {
    if (q.kind === 'cornice' && q.span) corniceFall(q.span);   // (H2: the lip itself breaks away: corniceFrame)
    const B = PUFFS[q.kind]; if (!B) continue;
    // (the cornice's: off the lip's outer edge, half a tile out over the drop, a little below the floor)
    const ox = q.out ? q.out[0] : 0, oz = q.out ? q.out[1] : 0;
    for (const [preset, n, lift] of B) { _puff.set(q.x + ox, game.tileMap.getHeight(q.x, q.z) + lift, q.z + oz); P.burst(preset, _puff, n); }
  }
}
const WARN_EMI = new THREE.Color(1, 0.45, 0.15);
/** stand, pose and light a figure as a model: false while its model is still coming (draw the sprite) */
/** a kind's ceiling on the figures' self-light (figureGlow rises as the hour's light goes: at night a pale body went near
 *  white): Furnace Nine's pale iron read cream at the Vault's mouth at night (the final pass, art-critic-pass-reach-fx) */
const GLOW_CAP = /** @type {Record<string, number>} */ ({ boss_furnace_nine: 0.45, creature_sheeted: 0.25 });   // (the Sheeted: at the figures' own glow its pale sheet read as a lit lamp, round 3)
function placeFigure(a, key, dt, camAz) {
  if (FIGURES !== 'models') return false;
  const def = castOf(a.name); if (!def) return false;
  const T = templateOf(a.name, def, a.look || null, a.lk || ''), meta = metaOf.get(a.name); if (!T || !meta) return false;
  T.used = figSeen; T.usedAt = figNow;
  if (a.clipEnd && meta.clips[a.clipEnd]) a.col = meta.clips[a.clipEnd].start + meta.clips[a.clipEnd].len - 1;   // (H4: a figure held at a clip's last frame: the guard-lamp broken, lying)
  // the clip and frame Emberlit chose: the atlas column's clip, its frame within it
  let ck = null; for (const k in meta.clips) { const c = meta.clips[k]; if (a.col >= c.start && a.col < c.start + c.len) { ck = k; break; } }
  const d = ck && def.clips[ck]; if (!d) return false;
  const f = figureFor(key, a.lk ? `${a.name}#${a.lk}` : a.name, T), mc = meta.clips[ck], n = d.frames, fr = a.col - mc.start;   // (a new look: a new figure)
  // (performance option 8, docs/solmere-plan.md §10, C5) a figure out of the camera's view is neither posed nor drawn: a
  // sphere from its root, big enough for any clip (a raised staff, a boss drawn big, a leap's height), against the view's
  // frustum (last frame's camera: it moves a few px a frame, and the sphere's margin is units). Kept, as one drawn is.
  { const big = a.cw && meta.cw ? Math.max(1, a.cw / meta.cw) : 1, gy = game.tileMap.getHeight(a.x, a.z) + (a.air || 0);
    _figSphere.center.set(a.x, gy + 1.1 * big, a.z); _figSphere.radius = 2.6 * big;
    // (never before it's been drawn once: its programs compile with the figure, as before, not later when it walks into view)
    if (frustumOn && f.drawn && !_frustum.intersectsSphere(_figSphere)) { if (f.root.visible) f.root.visible = false; f.seen = figSeen; f.seenAt = figNow; figCulled++; return true; } }
  f.drawn = true;
  // (C5) a figure out of the shadow pass (Solmere's crowd past the nearest few: hybrid.js `shadow: 0`), its meshes' casting
  // set only when it changes (and, in the look's light, nobody's while they fade in or out: the shadow stood there before them)
  { const sh = a.shadow !== 0 && !(LIGHT && a.fade > 0.2); if (f.sh !== sh) { f.sh = sh; for (const o of f.meshes) o.castShadow = sh && (!o.userData.face || HEAD_SHADOW) && !o.userData.figIn; } }
  // played on between the baked frames: the frame Emberlit chose is the floor, the next its ceiling (a walk, stepped by
  // distance, waits there; a figure far off its frame is put back on it)
  if (f.key !== ck) { f.key = ck; f.fpos = fr; }
  else if (d.once) f.fpos = Math.min(Math.max(f.fpos + dt * mc.fps, fr), Math.min(fr + 0.999, n - 1));
  else {
    const p = f.fpos + dt * mc.fps, c = (((p - fr) % n) + n) % n;
    f.fpos = c < 1 ? ((p % n) + n) % n : c > n / 2 ? fr : fr + 0.999;
  }
  const a0 = d.from ?? 0, a1 = d.to ?? 1, u = d.once ? a0 + (a1 - a0) * (f.fpos / Math.max(1, n - 1)) : a0 + (a1 - a0) * (f.fpos / n);
  const mo = MOTION && a.mo && !(a.mv && def.moves) ? a.mo : null;
  const held = ALIVE && lifeHeld(f, a, mo);                     // (look `life`: far down a crowd, posed every other frame)
  if (!held) for (const [b, p, q, s] of f.bones) { b.position.copy(p); b.quaternion.copy(q); b.scale.copy(s); }
  // facing: the octant's yaw as the bake turns it (135° − 45° a step, its camera at 45°), on the camera's yaw here
  // (?motion=arpg: a.mo.d, the facing as a continuous octant, already turned and eased: render/motion.js)
  const want = (135 - 45 * (mo ? mo.d : a.row)) * Math.PI / 180 + camAz - Math.PI / 4;
  if (mo || f.yaw === null || f.seen < figSeen - 1) f.yaw = want;
  else { let df = want - f.yaw; df -= 2 * Math.PI * Math.round(df / (2 * Math.PI)); f.yaw += df * (1 - Math.exp(-dt * 16)); }
  f.root.rotation.y = f.yaw;
  if (MOTION) { if (f.root.rotation.order !== 'YXZ') f.root.rotation.order = 'YXZ'; leanFigure(f, mo); }
  for (const s of f.souls) s.visible = !a.empty;
  for (const s of f.elite) s.visible = !!a.eliteParts;
  // a Vault in flight (src/render/leap.js): its pose, the chop over the jump's legs, on a model that carries the clips
  if (held) { /* the pose it has */ } else if (a.mv && def.moves) poseFigure(f, a.mv.clip, Math.min(0.999, a.mv.t), true, a.mv.legs ? { clip: a.mv.legs.clip, t: Math.min(0.999, a.mv.legs.t) } : null);
  else if (!(mo && poseMotion(f, mo, def.v.model))) { const t0 = DEV_FIGS ? performance.now() : 0; poseFigure(f, d.clip, Math.min(0.999, u), true); if (DEV_FIGS) { oldN++; oldMs += performance.now() - t0; } }
  if (f.mb && (!mo || (a.mv && def.moves))) f.mb.has = false;   // (posed another way this frame: the next motion pose starts from itself)
  const k = (a.cw && meta.cw ? a.cw / meta.cw : 1) * T.ppu / NATIVE_PER_UNIT;
  const L = T.look; if (L) f.root.scale.set(k * L.w, k * L.h, k * L.w); else f.root.scale.setScalar(k);   // (a build's girth, a height's stature)
  f.root.position.set(a.x, game.tileMap.getHeight(a.x, a.z) - T.minY * k * (L ? L.h : 1) + (a.air || 0), a.z);   // (air: a leap's height)
  if (FIGS && mo && mo.fell > 0.8 && f.fig.bulk > 0.4 && a.role !== 'boss') { const u = Math.min(1, (mo.fell - 0.8) / 0.8); f.root.position.y -= u * u * (3 - 2 * u) * 2.2 * k; }   // (look `figures`: a golem's body goes into the floor at once: it lay four seconds over the fight and what was laid under it)
  if (mo) { f.root.position.x += mo.ox; f.root.position.y += mo.oy; f.root.position.z += mo.oz; }   // (a shove, a body thrown, a corpse sinking: presentation's own)
  if (ALIVE) lifeBody(f, mo, ck, dt, held);                     // (look `life`: breath, weight, its own way of standing)
  f.root.updateMatrixWorld(true);
  if (mo && mo.hk > 0 && !held) lookFigure(f, mo);                     // (a townsperson's head turned to the hero going by)
  if (ALIVE) lifeAfter(f, a, mo, dt, k);                        // (look `life`: its cape, what hangs from its hands, a skeleton coming apart)
  if (FX) fxHand(f, a, handsOfFig(f));
  if (MOTION || DEV_FIGS) handFigure(f, a);                   // (the weapon hand's tip and grip on the screen: the trails, fx.js)
  if (DEV_FIGS) { f.dbx = a.x; f.dbz = a.z; f.dmo = mo; }       // (dev: where the sim has it and the motion's pose, for tools/capture/motion.mjs)
  // its light: a share of the sprites' self-light, a hit's white flash, a wind-up's ember glow (as the sprites' tint)
  const fl = a.flash || 0, wn = fl ? 0 : Math.round((a.warn || 0) * 20) / 20, op = 1 - (a.fade || 0);
  if (f.stack && op > 0.5) puffStack(f, dt);                   // (Furnace Nine's stack smoke: while it stands, not as it goes out)
  const glow = GLOW_CAP[a.name] !== undefined ? Math.min(figGlow, GLOW_CAP[a.name]) : figGlow;   // (a kind's own ceiling on the night's self-light: GLOW_CAP)
  if (FIGS) figLight(f, a, { k, fl, wn, op, top: GLOW_CAP[a.name], hit: FX ? 0.6 : 1 });   // (look `figures`: its value against its ground, its edge light, its feet's shadow; the fill below is its shader's)
  const lit = FIGS ? `${wn}|${op.toFixed(2)}` : `${glow}|${fl}|${wn}|${op.toFixed(2)}`, relit = f.lit !== lit;
  if (relit) {
    f.lit = lit;
    for (const q of f.mats) {
      if (!q.own) { if (wn) q.m.emissive.copy(q.base).lerp(WARN_EMI, Math.min(1, wn)); else q.m.emissive.copy(q.base); if (!FIGS) q.m.emissiveIntensity = glow * FILL + q.add + fl * HIT_LIT + wn * 0.9; }
      const tr = op < 0.999; if (q.m.transparent !== tr) { q.m.transparent = tr; q.m.needsUpdate = true; } q.m.opacity = op;
    }
  }
  if (f.shines) { const br = 0.75 + 0.25 * Math.sin(performance.now() * 0.0026 + f.root.id);   // (an heirloom's light pulses: gear.js)
    for (const q of f.mats) if (q.shine) { if (FIGS) q.m.userData.figAdd.value = q.add * br; else q.m.emissiveIntensity = glow * FILL + q.add * br + fl * HIT_LIT + wn * 0.9; } }
  if (FX) fxFrost(f, a.st, relit || !!f.shines);
  f.root.visible = true; f.seen = figSeen; f.seenAt = figNow;
  return true;
}
// ── ?motion=arpg (a PROTOTYPE, docs/arpg-motion-proposal.md): the figures posed by src/render/motion.js's layers ─────────
// Off (the default) none of this runs. On: each figure's pose is its layers (a.mo.L: a clip by name, how far through it,
// its weight, the whole body or the upper body alone) sampled and blended in the clip's own space, then crossfaded out of
// the pose it last showed when the pose changes (a.mo.cut: inertial, from the snapshot, no second sample), then the
// heroic pass and the rest as figure.js pose does. The clips the prototype adds (a second flinch and fall, a stance, an
// aim, a third swing) come from assets/motion/<Model>.glb (tools/actor-lab/motion.mjs), loaded with the first figure of
// that model; until they're in, a layer that wants one is left out.
// On by ?motion=arpg, off by ?motion=classic, else as the menu's Developer → Prototypes left it on this device (the
// owner, 2026-12-20: "I want to access this via the dev menu"; src/render3d/settings.js motionArpg, the same rule)
const MOTION = (() => {
  if (typeof location === 'undefined') return false;
  const q = new URLSearchParams(location.search).get('motion');
  if (q) return q === 'arpg';
  if (ALIVE) return true;                                       // (the AAA look's `life` is built over it: src/render3d/settings.js motionArpg, the same rule)
  try { return JSON.parse(localStorage.getItem('emberfall.graphics') || '{}')?.motion === 'arpg'; } catch { return false; }
})();
const motionClips = new Map();                                // model → its added clips by name (null while loading)
let moSamples = 0, moMs = 0, oldN = 0, oldMs = 0;                                  // (dev: the clips sampled and the ms they took, figperf's ?motion=arpg)
function extrasOf(model) {
  if (!model) return null;
  let m = motionClips.get(model); if (m !== undefined) return m;
  motionClips.set(model, null);
  gltfLoader.loadAsync(`${ASSETS}motion/${model}.glb${cast && cast._v ? `?v=${cast._v}` : ''}`).then((g) => motionClips.set(model, new Map(g.animations.map((c) => [c.name, c]))))
    .catch((e) => { console.warn('[luminati] motion clips', model, e); motionClips.set(model, new Map()); });
  return null;
}
/** the figure's buffers: each bone's position, rotation and scale (10 floats), the blend, a sample, the last pose shown, the pose it crossfades from */
function moBufs(f) {
  if (f.mb) return f.mb;
  const N = f.bones.length, upper = new Uint8Array(N);
  f.bones.forEach(([b], i) => { for (let q = b; q; q = q.parent) if (q.name === 'spine') { upper[i] = 1; break; } });
  const byName = new Map(); for (const c of f.clips) byName.set(c.name, c);
  return (f.mb = { N, upper, byName, acc: new Float32Array(N * 10), tmp: new Float32Array(N * 10), out: new Float32Array(N * 10), from: new Float32Array(N * 10), cut: -1, has: false, src: false });
}
function readBones(f, buf) {
  const B = f.bones; for (let i = 0, o = 0; i < B.length; i++, o += 10) { const b = B[i][0], p = b.position, q = b.quaternion, s = b.scale;
    buf[o] = p.x; buf[o + 1] = p.y; buf[o + 2] = p.z; buf[o + 3] = q.x; buf[o + 4] = q.y; buf[o + 5] = q.z; buf[o + 6] = q.w; buf[o + 7] = s.x; buf[o + 8] = s.y; buf[o + 9] = s.z; }
}
const LIN = [0, 1, 2, 7, 8, 9];                               // (a bone's position and scale in its 10 floats)
/** b = lerp(b, a, w) over the bones `mask` allows (null: all); rotations by normalised lerp the short way round */
function blendInto(b, a, w, N, mask) {
  for (let i = 0, o = 0; i < N; i++, o += 10) {
    if (mask && !mask[i]) continue;
    for (let j = 0; j < 6; j++) { const k = o + LIN[j]; b[k] += (a[k] - b[k]) * w; }
    const sg = b[o + 3] * a[o + 3] + b[o + 4] * a[o + 4] + b[o + 5] * a[o + 5] + b[o + 6] * a[o + 6] < 0 ? -1 : 1;
    let x = b[o + 3] + (a[o + 3] * sg - b[o + 3]) * w, y = b[o + 4] + (a[o + 4] * sg - b[o + 4]) * w, z = b[o + 5] + (a[o + 5] * sg - b[o + 5]) * w, ww = b[o + 6] + (a[o + 6] * sg - b[o + 6]) * w;
    const l = Math.hypot(x, y, z, ww) || 1; b[o + 3] = x / l; b[o + 4] = y / l; b[o + 5] = z / l; b[o + 6] = ww / l;
  }
}
/** a figure posed by its motion layers: false when its base clip isn't on it (posed as before) */
function poseMotion(f, mo, model) {
  const M = moBufs(f), X = model && !f.creature ? extrasOf(model) : null, t0 = DEV_FIGS ? performance.now() : 0;
  let first = true;
  for (let i = 0; i < mo.n; i++) {
    const l = mo.L[i], clip = M.byName.get(l.c) || (X && X.get(l.c)) || null; if (!clip || (!first && l.w <= 0.001)) continue;
    if (first && i > 0) return false;                         // (its base isn't on this figure: as before)
    for (const [b, p, q, s] of f.bones) { b.position.copy(p); b.quaternion.copy(q); b.scale.copy(s); }
    f.mixer.stopAllAction(); f.mixer.clipAction(clip).play(); f.mixer.setTime(Math.max(0, Math.min(0.9995, l.u)) * clip.duration); moSamples++;
    if (first) { readBones(f, M.acc); first = false; }
    else { readBones(f, M.tmp); blendInto(M.acc, M.tmp, Math.min(1, l.w), M.N, l.m === 1 ? M.upper : null); }
  }
  if (first) return false;
  // the crossfade: out of the pose shown when this one began, over mo.fade s
  // (one made half way through a crossfade has no pose to come out of: it blended out of an empty buffer, all its bones at
  // nought, and a boss come on was gone for two frames and grew back)
  if (mo.cut !== M.cut) { if (M.has) { M.from.set(M.out); M.src = true; } M.cut = mo.cut; } if (!M.has) M.src = false;
  if (M.has && M.src && mo.fade > 0 && mo.ft < mo.fade) { const x = Math.max(0, mo.ft / mo.fade), w = x * x * (3 - 2 * x); M.tmp.set(M.acc); M.acc.set(M.from); blendInto(M.acc, M.tmp, w, M.N, null); }
  M.out.set(M.acc); M.has = true;
  const A = M.acc; for (let i = 0, o = 0; i < M.N; i++, o += 10) { const b = f.bones[i][0]; b.position.set(A[o], A[o + 1], A[o + 2]); b.quaternion.set(A[o + 3], A[o + 4], A[o + 5], A[o + 6]); b.scale.set(A[o + 7], A[o + 8], A[o + 9]); }
  if (f.creature) applyFit(f.root);
  else applyHeroic(f.root);
  if (f.frame) applyFrame(f.root, f.frame);
  if (f.look && !f.creature) applyLook(f.root, f.look);
  f.root.updateMatrixWorld(true);
  plumb(f.root);
  if (DEV_FIGS) moMs += performance.now() - t0;
  return true;
}
// ── (phase 2) the weapon's tip and grip from the model's own hand, for the trails and glints (fx.js weaponHand) ─────
// Each hand slot's held mesh (a blade, a staff, a crossbow) measured once in the slot's own space: its tip the far end of
// its longest side. Every frame each slot's tip and grip go into a ring of the last HAND_N frames, as CSS px from the
// figure's foot point on the screen (through this frame's camera) and the tip's depth toward the camera (units: in front
// of the body > 0), so the renderer draws a swing's ribbon where the model's blade actually went, not where the atlas's
// eight baked facings had it. A figure with no held mesh has no slots (the effects keep the atlas's anchors).
const HIT_LIT = FX ? 0.95 : 2.6;                              // (a hit's white over the figure; under the look's `fx` the cut and the sparks say it, and three struck at once stay three figures)
const HAND_N = 12, HAND_F = 5;                                // (frames kept; floats a slot a frame: tx, ty, gx, gy, z)
const _hv = new THREE.Vector3(), _hg = new THREE.Vector3(), _hf = new THREE.Vector3(), _hm = new THREE.Matrix4(), _hb = new THREE.Box3(), _hc = new THREE.Vector3(), _hs = new THREE.Vector3();
function handsOfFig(f) {
  if (f.hand !== undefined) return f.hand;
  const slots = [];
  for (const nm of ['handslot.r', 'handslot.l']) {
    const bone = findNode(f.root, nm); if (!bone) continue;
    f.root.updateMatrixWorld(true); _hm.copy(bone.matrixWorld).invert(); _hb.makeEmpty();
    bone.traverse((o) => { if (!o.isMesh || !o.visible || o === bone) return; const g = o.geometry; if (!g.boundingBox) g.computeBoundingBox();
      for (let i = 0; i < 8; i++) { _hv.set(i & 1 ? g.boundingBox.max.x : g.boundingBox.min.x, i & 2 ? g.boundingBox.max.y : g.boundingBox.min.y, i & 4 ? g.boundingBox.max.z : g.boundingBox.min.z).applyMatrix4(o.matrixWorld).applyMatrix4(_hm); _hb.expandByPoint(_hv); } });
    if (_hb.isEmpty()) continue;
    _hb.getCenter(_hc); _hb.getSize(_hs);
    const ax = _hs.x >= _hs.y && _hs.x >= _hs.z ? 'x' : _hs.y >= _hs.z ? 'y' : 'z', tip = _hc.clone();
    tip[ax] = Math.abs(_hb.max[ax]) >= Math.abs(_hb.min[ax]) ? _hb.max[ax] : _hb.min[ax];
    const end = tip.clone(), held = FX ? fxEnds(bone, _hm, tip, end) : null;   // (the longest piece by its own length, not the box round it; and what turns in the hand, a staff kept upright, followed: look/fx.js)
    slots.push({ name: nm.endsWith('r') ? 'r' : 'l', bone, tip, end, held });
  }
  f.hand = slots.length ? { slots, N: HAND_N, buf: new Float32Array(slots.length * HAND_N * HAND_F), n: 0, i: 0, frame: 0 } : null;
  return f.hand;
}
function handFigure(f, a) {
  const H = handsOfFig(f); if (!H) return;
  const cam = game.engine.camera, w = innerWidth / 2, h = innerHeight / 2;
  _hf.set(a.x, game.tileMap.getHeight(a.x, a.z), a.z).project(cam); const fx0 = _hf.x, fy0 = _hf.y;
  const i = H.i; H.i = (H.i + 1) % HAND_N; H.n = Math.min(HAND_N, H.n + 1); H.frame = figSeen;
  H.slots.forEach((sl, k) => {
    _hv.copy(sl.tip).applyMatrix4(sl.bone.matrixWorld); _hg.setFromMatrixPosition(sl.bone.matrixWorld);
    const z = (_hv.x - a.x) * -_camDir.x + (_hv.z - a.z) * -_camDir.z;   // (toward the camera: in front of the body)
    _hv.project(cam); _hg.project(cam);
    const o = (k * HAND_N + i) * HAND_F, B = H.buf;
    B[o] = (_hv.x - fx0) * w; B[o + 1] = -(_hv.y - fy0) * h; B[o + 2] = (_hg.x - fx0) * w; B[o + 3] = -(_hg.y - fy0) * h; B[o + 4] = z;
  });
}
// ── (phase 2) a townsperson's head turned to the hero going by (a.mo.hk: how far, hx, hz: the hero from its feet, units):
// the chest a third of it, the head the rest, about the world's up, at most LOOK_MAX either side of where the body faces
const LOOK_MAX = 1.2, LOOK_SHARE = [0.3, 0.7], LOOK_ONE = [1], _lq = new THREE.Quaternion(), _lp = new THREE.Quaternion(), _lr = new THREE.Quaternion(), _ly = new THREE.Vector3(0, 1, 0);
function lookFigure(f, mo) {
  if (f.lookBones === undefined) f.lookBones = [findNode(f.root, 'chest'), findNode(f.root, 'head')].filter(Boolean);
  if (!f.lookBones.length || f.creature) return;
  const want = Math.atan2(mo.hx, mo.hz);                        // (the model faces +z, turned by its yaw)
  let d = want - f.yaw; d -= 2 * Math.PI * Math.round(d / (2 * Math.PI));
  const turn = Math.max(-LOOK_MAX, Math.min(LOOK_MAX, d)) * mo.hk, share = f.lookBones.length > 1 ? LOOK_SHARE : LOOK_ONE;
  f.lookBones.forEach((b, k) => {
    b.parent.getWorldQuaternion(_lp); _lq.setFromAxisAngle(_ly, turn * share[k]);
    b.quaternion.premultiply(_lr.copy(_lp).invert().multiply(_lq).multiply(_lp));
    b.updateMatrixWorld(true);
  });
}
/** the body's lean (a.mo.lx, lz: a tilt toward that way on the floor, radians) as the root's pitch and roll about its feet */
function leanFigure(f, mo) {
  if (!mo) { f.root.rotation.x = 0; f.root.rotation.z = 0; return; }
  const sy = Math.sin(f.yaw), cy = Math.cos(f.yaw);
  f.root.rotation.x = mo.lx * sy + mo.lz * cy;                // (forward: the model faces +z, turned by its yaw)
  f.root.rotation.z = -(mo.lx * cy - mo.lz * sy);
}
// (dev, localhost: the figures for the motion captures, tools/capture/motion.mjs)
const DEV_FIGS = typeof location !== 'undefined' && /[?&]dev\b/.test(location.search) && /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
if (DEV_FIGS) globalThis.__lumFigs = { figs, motion: MOTION, stats: () => ({ samples: moSamples, ms: moMs, oldN, oldMs, ...(ALIVE ? { life: lifeStats() } : {}) }) };
/** the figures not drawn this frame hidden; one unseen for a minute let go */
function sweepFigures() {
  for (const [k, f] of figs) {
    if (f.seen === figSeen) continue;
    if (f.root.visible) f.root.visible = false;
    if (figSeen - f.seen > 3600 || figNow - (f.seenAt ?? figNow) > 60000) { dropFigure(f); figs.delete(k); }
  }
  // a member's look nobody wears any more (a restyle, a piece taken off: GDD v1.65) let go after two minutes, with the
  // geometry its build merged for itself (the models' own are shared, and stay) and the pictures it painted for itself
  // (its face, a variant's recoloured sheet) once no look left wears them; so a long evening at the smith, or a day's
  // walk past a hundred townsfolk each with their own face, doesn't grow the page (the owner, 2026-11-17: "Every now and
  // again the game will crash and relaunch": a 512² face a passer-by, a megabyte each, were never let go). A template a
  // frame: the check is a counter and a map's size.
  if (figSeen % 120 === 0) for (const [tk, T] of templates) {
    if (!T || !tk.includes('#') || (figSeen - (T.used || 0) < 7200 && figNow - (T.usedAt || 0) < 120000)) continue;
    let worn = false; for (const f of figs.values()) if (f.name === tk) { worn = true; break; }
    if (worn) continue;
    for (const g of T.root.userData.ownGeos || []) g.dispose();
    templates.delete(tk);
    const mine = ownTextures(T.root);
    if (mine.size) { for (const U of templates.values()) if (U) for (const t of ownTextures(U.root)) mine.delete(t); for (const t of mine) forgetFace(t); }
    break;   // (one a sweep: the rest wait for the next)
  }
}
/** the pictures a figure's build painted for itself (faces.js facePicture, figure.js recolor): those it may let go */
function ownTextures(root) {
  const out = new Set();
  root.traverse((o) => { if (!o.isMesh) return; for (const m of Array.isArray(o.material) ? o.material : [o.material]) for (const k of ['map', 'emissiveMap']) { const t = m?.[k]; if (t && (t.userData?.faceKey || t.userData?.own)) out.add(t); } });
  return out;
}

// ── our own art kept by the converter: our building kit's models stood in 3D, or a sprite each from the env atlases ───
// Every piece the converter keeps (Luminati has no match for it) is a model of our own kit, tools/actor-lab/buildkit.js,
// that the bake turns into a sprite (bake-env.cjs, its entry in env.json or town.json). Stood here as itself instead:
// the same design, lit and shadowed by the world (docs/vale-landmarks-proposal.md; the owner, 2026-11-10: "the old
// design for the Keep actually looks OK - can we keep this, and are those tile assets re-usable for our overall asset
// catalogue?" — one catalogue). One kit unit is ten of our tiles, five of Luminati's units. Which pieces (?landmarks=):
//   'chosen' (the default, the owner's choices: the proposal's §8): every kit piece but the ones convert.js marks `card`
//     (Thornwick's palisade, towers and gatehouse seen from inside the town). Every region's since the buildings' art
//     pass (2026-11-15, docs/buildings-art-pass.md): the Fens' doors and Saltmere's stilts were cards till then;
//   'doors': the Vale's three dungeon doors alone, the Keep, the Old Barrows and the Sunken Chapel;
//   'all': every kit piece, cards and all;
//   'sprites': the baked sprites, as before.
let envSprites = [], LANDMARKS = 'chosen';
/** our kit's pieces that stand only while a region boss's window is open (convert.js `ring`: the Grace off the beach) */
const ringPieces = [];
const KIT_UNIT = 5, KIT_LIFT = 1.3, KIT = new Map();
let KIT_MADE = new Map();   // (a level's: set aside with it, load())
for (const e of ENV_LIST) if (e.build) KIT.set(e.id, e);
for (const list of Object.values(TOWN_SETS)) for (const e of list) if (e.build) KIT.set(e.id, e);
// (the Cinder Reach's own pieces, docs/art-critic-pass-reach.md: Ashgate's pithead wheel over its gate, the Cinderworks'
// furnace hall and stacks, the Cold Seam's headframe, the other sites' doors, the slag heaps round Furnace Nine's yard,
// stood by convert.js on the sim's footprints, are town.json's reach_gatewheel … reach_slagheap: in 3D as the rest, and
// since docs/art-critic-pass-reach-fx.md baked as cards too, for ?landmarks=sprites; `nofoot`, no footprint of their own)
const DOORS = new Set(['vale_keep_1', 'ruin', 'chapelruin_0']);
/** a kit piece as one mesh a material (its many boxes merged: a phone draws a few calls, not sixty), lit windows in the
 * world's own glass (they light at dusk with the town's) */
function kitPiece(e, x, y, z) {
  // (one model an id a scene, its geometry shared by every copy: Thornwick's palisade is the same few pieces many times)
  const hit = KIT_MADE.get(e.id);
  if (hit) { const c = hit.clone(); c.position.set(x, y, z); return c; }
  const src = makeBuilding(e.build, e.style, e.seed || 1, !!e.faceX);
  if (e.rotY) src.rotation.y = e.rotY * Math.PI / 180;
  if (e.scale) src.scale.multiplyScalar(e.scale);
  src.updateMatrixWorld(true);
  const glass = game.world?.glassMaterial || null, by = new Map(), g = new THREE.Group();
  // the bake's grade (envlab.js: toward the luma by desat, the warm tint) on the albedo, in the shader, so the piece
  // takes its card's palette; not the bake's gain, which answers the bake's own bright lights: the world lights it
  // here, and an albedo lift (KIT_LIFT) brings it to its card's brightness (Wickham Keep at dusk: luma 40 at the gain,
  // 51 lifted, its card 64.5; saturation 0.59 → 0.57, the card 0.36)
  // (The slate roofs' blue at dusk is the world's dusk light and air, not their albedo: a stronger desaturation or a warm
  // tint on a roof moved Thornwick's gatehouse roof, blue over red 1.90, not at all; Luminati's own roofs take it too.)
  const desat = e.desat ?? 0.3, gain = KIT_LIFT, tint = e.tint || [0.95, 0.92, 1.0], gkey = `kitgrade:${desat},${gain},${tint}`;
  const grade = (m) => {
    const c = m.clone();
    c.onBeforeCompile = (sh) => {
      sh.uniforms.uGrade = { value: new THREE.Vector4(desat, gain * tint[0], gain * tint[1], gain * tint[2]) };
      sh.fragmentShader = 'uniform vec4 uGrade;\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n  { float L = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(L), uGrade.x) * uGrade.yzw; }');
    };
    c.customProgramCacheKey = () => gkey;
    return c;
  };
  src.traverse((o) => {
    if (!o.isMesh || o.userData.mask || o.userData.bakeOnly) return;   // (bakeOnly: what the world draws itself, the chapel's water)
    const m = o.userData.glow && glass ? glass : o.material;
    if (ALIVE && o.userData.cloth) { const key = `cloth|${m.uuid}`; if (!by.has(key)) by.set(key, { m, geos: [], cloth: true }); by.get(key).geos.push(clothGeo(o)); return; }   // (look `life`: a banner in rows, to hang in the wind)
    let geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    geo.applyMatrix4(o.matrixWorld);
    if (!geo.attributes.normal) geo.computeVertexNormals();
    if (!geo.attributes.uv) geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2));
    for (const k of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k) || (k === 'color' && !m.vertexColors)) geo.deleteAttribute(k);
    // (the kit's vertex-coloured pieces, rocks and turf, each made its own material: one shared for all of them)
    const key = m.vertexColors ? `vc|${m.flatShading}` : m.uuid;
    if (!by.has(key)) by.set(key, { m, geos: [] });
    by.get(key).geos.push(geo);
  });
  for (const { m, geos, cloth } of by.values()) {
    const merged = geos.length > 1 ? mergeGeometries(geos) : geos[0];
    if (!merged) continue;
    for (const q of geos) if (q !== merged) q.dispose();
    const mesh = new THREE.Mesh(merged, m === glass ? m : cloth ? hangCloth(grade(m)) : grade(m)); mesh.castShadow = mesh.receiveShadow = true; g.add(mesh);
  }
  g.name = `ember:kit:${e.id}`; g.scale.setScalar(KIT_UNIT); KIT_MADE.set(e.id, g);
  const c = g.clone(); c.position.set(x, y, z); return c;
}
// ── Solmere's buildings, merged by cell (docs/solmere-plan.md §10, step C2) ──────────────────────────────────────────
// The city is too big for a model a piece: some 600 pieces of the kit (buildkit.js SOL) would be 600 × their materials
// in draws wherever any of them stood in view. So each piece is made once (its meshes merged by material, in kit units),
// and every piece in a cell of CITY_CELL units (64 of our tiles) is laid into that cell's one mesh a material: a cell is a
// draw a material, culled whole by three.js against the camera and the sun's shadow camera (its bounds its own). The
// pieces share one set of materials (SOL), so a cell holds a handful. a piece: { id, x, y, z, sx, sz, sy?, rot? } (sx, sz:
// its footprint in kit units along x and z, as drawn; rot a quarter turn or none)
const CITY_CELL = 32;
const cityTpl = new Map();
/** a part's family: the glass (the world's, lit at dusk), the forge's fire, a texture (all its tints one material: each
 *  part's colour in its vertices), or flat colour (one material for every untextured part) */
const famOf = (m, glow) => (glow ? 'glass' : m.emissive && (m.emissive.r + m.emissive.g + m.emissive.b) > 0 && m.emissiveIntensity > 0 ? 'fire' : m.map ? 'map:' + m.map.uuid : 'flat');
// (a piece laid with x and z swapped, `swap`: a lot's dressed face to the east; a place turned a quarter is built
// `mirror`ed, town.json, so its dressed side comes round to the south: both turn the piece inside out, so each triangle's
// winding is put back, or the lit side would shade as its back)
const SHADOW_MIN = 0.045;   // (kit units: 0.22 of Luminati's)
const _cswap = new THREE.Matrix4().set(0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1), _cmirror = new THREE.Matrix4().makeScale(-1, 1, 1);
function cityTemplate(e, swap = false) {
  const tk = e.id + (swap ? '|swap' : ''); let t = cityTpl.get(tk); if (t) return t;
  const src = makeBuilding(e.build, e.style, e.seed || 1, false, e.size || null); src.updateMatrixWorld(true);
  const flip = swap ? _cswap : e.mirror ? _cmirror : null;
  const by = new Map(), cast = [], smoke = [];
  src.traverse((o) => {
    if (!o.isMesh || o.userData.mask || o.userData.bakeOnly) return;
    const glow = !!o.userData.glow, m = o.material;
    let geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    geo.applyMatrix4(o.matrixWorld);
    // (round 2) a chimney's mouth: where its smoke rises from (its top's middle; 2 a forge's stack)
    if (o.userData.smoke) { geo.computeBoundingBox(); const b = geo.boundingBox, p = new THREE.Vector3((b.min.x + b.max.x) / 2, b.max.y, (b.min.z + b.max.z) / 2); if (flip) p.applyMatrix4(flip); smoke.push({ p, k: o.userData.smoke }); }
    if (!geo.attributes.normal) geo.computeVertexNormals();
    if (!geo.attributes.uv) geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2));
    for (const k of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv'].includes(k)) geo.deleteAttribute(k);
    if (flip) { geo.applyMatrix4(flip); for (const a of Object.values(geo.attributes)) { const v = a.array, s = a.itemSize; for (let i = 0; i + 2 < a.count; i += 3) for (let k = 0; k < s; k++) { const t1 = v[(i + 1) * s + k]; v[(i + 1) * s + k] = v[(i + 2) * s + k]; v[(i + 2) * s + k] = t1; } } }
    const n = geo.attributes.position.count, col = new Float32Array(n * 3), c = m.color || { r: 1, g: 1, b: 1 };
    for (let v = 0; v < n; v++) { col[v * 3] = c.r; col[v * 3 + 1] = c.g; col[v * 3 + 2] = c.b; }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    const key = famOf(m, glow);
    if (!by.has(key)) by.set(key, { key, m, geos: [] });
    by.get(key).geos.push(geo);
    // (round 2) the sun's pass: the city's masses, positions alone. Not the glass, nor what lies flat on its wall (buildkit.js
    // pane: its shadow is the wall's), nor the trim: a part whose two lesser sides are both under SHADOW_MIN kit units (a
    // sill, a window's head and reveal, a baluster, a pot, a crate: their shadows a few texels of the sun's map, an
    // eighth of a figure). The walls, roofs, cornices, balconies, columns and stacks cast as before
    if (key !== 'glass' && !o.userData.flat) { geo.computeBoundingBox(); const b = geo.boundingBox, sz = [b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z].sort((p, q) => p - q);
      if (sz[1] >= SHADOW_MIN) { const pg = new THREE.BufferGeometry(); pg.setAttribute('position', geo.attributes.position); cast.push(pg); } }
  });
  t = [...by.values()].map(({ key, m, geos }) => { const geo = geos.length > 1 ? mergeGeometries(geos) : geos[0]; for (const q of geos) if (q !== geo) q.dispose(); return { key, m, geo }; }).filter((q) => q.geo);
  t.cast = cast.length > 1 ? mergeGeometries(cast) : cast[0] || null; t.smoke = smoke;
  cityTpl.set(tk, t); return t;
}
const _ctm = new THREE.Matrix4(), _ctq = new THREE.Quaternion(), _cts = new THREE.Vector3(), _ctp = new THREE.Vector3(), _cty = new THREE.Vector3(0, 1, 0);
function buildCity(pieces) {
  const root = new THREE.Group(); root.name = 'ember:city';
  const glass = game.world?.glassMaterial || null, mats = new Map(), cells = new Map(), shadows = new Map(), made = [];
  // a family's material: its texture under the parts' vertex colours, graded as a kit piece is (kitPiece), both faces (the
  // kit's roofs and gable ends are single sheets)
  const famMat = (q) => {
    if (q.key === 'glass' && glass) return glass;
    let m = mats.get(q.key); if (m) return m;
    m = q.key === 'fire' ? q.m.clone() : new THREE.MeshStandardMaterial({ map: q.m.map || null, vertexColors: true, roughness: q.m.roughness ?? 1, metalness: q.m.metalness ?? 0, side: THREE.DoubleSide });
    if (q.key !== 'fire') { m.onBeforeCompile = (sh) => { sh.uniforms.uGrade = { value: new THREE.Vector4(0.22, KIT_LIFT * 0.97, KIT_LIFT * 0.94, KIT_LIFT * 0.9) };
      sh.fragmentShader = 'uniform vec4 uGrade;\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n  { float L = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(L), uGrade.x) * uGrade.yzw; }'); };
      m.customProgramCacheKey = () => 'kitgrade:city'; }
    made.push(m); mats.set(q.key, m); return m;
  };
  let tris = 0, casts = 0; const smoke = [];
  for (const p of pieces) {
    const e = KIT.get(p.id); if (!e) continue;
    const turn = Math.abs(Math.sin(p.rot || 0)) > 0.5 || !!e.faceX, rot = (p.rot || 0) + (e.faceX ? Math.PI / 2 : 0);
    _ctp.set(p.x, p.y ?? GROUND_Y_CITY, p.z); _ctq.setFromAxisAngle(_cty, rot); const nw = e.size ? e.size[0] : 1, nd = e.size ? e.size[1] : 1;   // (a piece built to its own size: scaled only by what's left)
    _cts.set((KIT_UNIT * (turn ? p.sz : p.sx)) / nw, KIT_UNIT * (p.sy || 1), (KIT_UNIT * (turn ? p.sx : p.sz)) / nd);
    _ctm.compose(_ctp, _ctq, _cts);
    const ck = `${Math.floor(p.x / CITY_CELL)},${Math.floor(p.z / CITY_CELL)}`, T = cityTemplate(e, !!p.swap);
    for (const q of T) {
      const k = ck + '#' + q.key; let b = cells.get(k); if (!b) cells.set(k, (b = { q, geos: [] }));
      const g = q.geo.clone(); g.applyMatrix4(_ctm); b.geos.push(g); tris += g.attributes.position.count / 3;
    }
    if (T.cast) { let sh = shadows.get(ck); if (!sh) shadows.set(ck, (sh = [])); const pg = T.cast.clone(); pg.applyMatrix4(_ctm); sh.push(pg); casts += pg.attributes.position.count / 3; }
    // (round 2) the lived-in roofs' smoke: a share of the chimneys (a hash of where each stands: the city is lived in by a
    // twenty-fifth of the people it was built for), every forge stack
    for (const s of T.smoke) { _csm.copy(s.p).applyMatrix4(_ctm); const h = ((Math.floor(_csm.x * 7.3) * 73856093) ^ (Math.floor(_csm.z * 5.1) * 19349663)) >>> 0;
      if (s.k === 2 || h % 100 < SMOKE_SHARE) smoke.push(_csm.x, _csm.y, _csm.z, -((h % 89) / 89) * (s.k === 2 ? SMOKE_FORGE : SMOKE_EVERY), s.k); }   // (each its own beat)
  }
  citySmoke = smoke.length ? new Float32Array(smoke) : null;
  for (const [k, { q, geos }] of cells) {
    const geo = geos.length > 1 ? mergeGeometries(geos) : geos[0]; for (const g of geos) if (g !== geo) g.dispose(); if (!geo) continue;
    const mesh = new THREE.Mesh(geo, famMat(q)); mesh.castShadow = false; mesh.receiveShadow = true; mesh.name = `ember:city:${k}`; root.add(mesh);
  }
  // the shadows: one depth-only proxy a cell, every part's positions merged (Luminati's own way, ShadowCasters.js): a draw a
  // cell in the sun's pass, not one a material
  const proxyMat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }); made.push(proxyMat);
  for (const [ck, list] of shadows) {
    const geo = list.length > 1 ? mergeGeometries(list) : list[0]; if (!geo) continue;
    const mesh = new THREE.Mesh(geo, proxyMat); mesh.castShadow = true; mesh.receiveShadow = false; mesh.name = `ember:cityshadow:${ck}`;
    makeShadowOnly(mesh, [game.lighting.sun]); root.add(mesh);
  }
  root.userData.stats = { pieces: pieces.length, cells: shadows.size, meshes: root.children.length - shadows.size, tris: Math.round(tris), casts: Math.round(casts), smoke: citySmoke ? citySmoke.length / 5 : 0 };
  root.userData.dispose = () => { for (const o of root.children) o.geometry.dispose(); for (const m of made) m.dispose(); };
  cityStats = root.userData.stats;
  return root;
}
const GROUND_Y_CITY = 1;   // (convert.js GROUND_Y: the city's ground, a unit up)
let cityStats = null;
// ── the city's chimney smoke (docs/art-critic-pass-solmere.md, round 2) ─────────────────────────────────────────────
// A town house's chimney smokes (Luminati's House.js: a continuous emitter, a draw each); the city's roofs had their stacks
// and no smoke. Here a share of them (SMOKE_SHARE in a hundred) and every forge stack breathe a puff of Luminati's lit smoke
// every SMOKE_EVERY s (the forge's SMOKE_FORGE, darker), as Furnace Nine's stack does: bursts into one pool, so all the
// city's smoke is one draw, its particles two triangles each; only the chimneys near the camera's middle (SMOKE_NEAR
// units) and in its view, so the CPU walks a few dozen a frame. citySmoke: [x, y, z, timer, kind] a chimney
const SMOKE_SHARE = 55, SMOKE_EVERY = 0.45, SMOKE_FORGE = 0.3, SMOKE_NEAR = 30;
let citySmoke = /** @type {Float32Array | null} */ (null);
const _csm = new THREE.Vector3();
registerPresets({
  // a hearth's smoke off a roof: pale, thin, rising and leaning off with the wind (the towns' chimneys' look, Luminati's
  // `smoke`, a little smaller: the city's stacks are many and close); the pool emberStackSmoke's (the same pool fields)
  emberChimneySmoke: { mode: 'burst', motion: 'emit', texture: 'smoke', blending: 'normal', variants: 1, lit: 1, pulse: 0, tumble: 0, aspect: 1, streak: 0, fade: [0.05, 0.6], twinkle: 0, blink: 0, nightVisibility: 0,
    count: 1, life: [3.6, 5.4], size: [0.32, 0.48], sizeEnd: 3.4, spawnSize: [0.12, 0.04, 0.12], velocity: [0, 0.75, 0], velocityVariance: [0.08, 0.15, 0.08],
    burstSpeed: [0.02, 0.1], burstUp: [0, 0.1], gravity: 0.06, drag: 0.3, windInfluence: 0.3, spin: [0.1, 0.4], color: '#c8c2ba', alpha: 0.5 },
  // the Mint's stacks: the forge's, darker and fuller
  emberForgeStackSmoke: { mode: 'burst', motion: 'emit', texture: 'smoke', blending: 'normal', variants: 1, lit: 1, pulse: 0, tumble: 0, aspect: 1, streak: 0, fade: [0.05, 0.6], twinkle: 0, blink: 0, nightVisibility: 0,
    count: 1, life: [4, 6], size: [0.5, 0.75], sizeEnd: 3.8, spawnSize: [0.2, 0.05, 0.2], velocity: [0, 1.0, 0], velocityVariance: [0.1, 0.2, 0.1],
    burstSpeed: [0.02, 0.12], burstUp: [0, 0.15], gravity: 0.1, drag: 0.32, windInfluence: 0.35, spin: [0.1, 0.4], color: '#6e6864', alpha: 0.55 },
});
/** the city's chimneys breathing, dt s of it (frame, after the figures: _frustum is this frame's) */
function puffCity(dt) {
  const P = game?.particles, S = citySmoke; if (!P || !S || !(dt > 0)) return;
  for (let i = 0; i < S.length; i += 5) {
    const dx = S[i] - cam.x, dz = S[i + 2] - cam.z; if (dx * dx + dz * dz > SMOKE_NEAR * SMOKE_NEAR) continue;
    if ((S[i + 3] += dt) < 0) continue;
    _csm.set(S[i], S[i + 1] + 1.2, S[i + 2]); if (frustumOn && !_frustum.containsPoint(_csm)) { S[i + 3] = 0; continue; }   // (its smoke a little over it in view)
    _csm.y = S[i + 1]; const forge = S[i + 4] === 2;
    P.burst(forge ? 'emberForgeStackSmoke' : 'emberChimneySmoke', _csm, 1); S[i + 3] -= forge ? SMOKE_FORGE : SMOKE_EVERY; if (cityStats) cityStats.puffs = (cityStats.puffs || 0) + 1;   // (counted: stats().city)
  }
}
/** The stairs under arches (GDD v1.57, docs/dungeon-stairs-proposal.md option A; the owner, 2026-11-10: "the up and down
 * stairs are too narrow - make them wider and add an arch that slightly glows so its more obvious", then "Option A with
 * the current brightness"; ?stairs=plain the stairs before them): a stone arch over
 * a floor's way up (at its head, against the wall, a dark doorway in it) or its way down (over the well's far edge),
 * in the floor's own wall stone (Luminati's builder: its textures and ambient occlusion), its inner edge a soft glow in
 * the way's own light (warm up, violet down: GDD §3.1), the world's bloom giving it a halo.
 * a: { kind, x, z (Luminati's units: the arch's middle on its face), rot, span (tiles across), level, glow, stone } */
const ARCH_GLOW = 1.7;   // (the glow's colour over 1: bloom's halo picks it up; a lamp's glass reads about 2.4)
function buildArch(a) {
  const f = game.world.factory, b = f.builder(), W = a.span, PH = a.kind === 'up' ? 1.55 : 1.35, PW = 0.42, D = 0.5, R = W / 2 + PW / 2;
  const stone = a.stone || 'stone_brick', dark = [0.05, 0.045, 0.06];
  for (const sx of [-1, 1]) {                                     // the piers, a plinth and an impost each
    b.box(stone, [PW + 0.1, 0.22, D + 0.1], { at: [sx * R, 0.11, 0] });
    b.box(stone, [PW, PH, D], { at: [sx * R, PH / 2, 0] });
    b.box(stone, [PW + 0.12, 0.12, D + 0.08], { at: [sx * R, PH - 0.06, 0] });
  }
  const N = 9;                                                     // the voussoirs round the half circle, the keystone proud
  for (let k = 0; k < N; k++) {
    const t = ((k + 0.5) / N) * Math.PI, key = k === (N - 1) / 2, c = Math.cos(t), sn = Math.sin(t);
    b.box(stone, [key ? 0.52 : 0.42, (Math.PI * R) / N * 0.96, key ? D + 0.1 : D], { at: [c * R, PH + sn * R, 0], rot: [0, 0, t] });
  }
  if (a.kind === 'up') b.tinted(dark, () => b.box(stone, [W, PH + R * 0.92, 0.3], { at: [0, (PH + R * 0.92) / 2, -0.2] }));   // the doorway's dark, into the wall
  const g = f.finish(b, `ember:arch:${a.kind}`, a.x, a.level * 0.5, a.z + (a.kind === 'up' ? 0.25 : 0), a.rot || 0);
  // the glow: a thin band round the opening's inner edge, up the piers and over the arch, unlit, a little over white
  const col = new THREE.Color(a.glow).multiplyScalar(ARCH_GLOW), m = new THREE.MeshBasicMaterial({ color: col, fog: false });
  const ri = R - PW / 2 - 0.02, band = new THREE.Mesh(new THREE.TorusGeometry(ri, 0.045, 5, 28, Math.PI), m);
  band.position.set(0, PH, D / 2 + 0.02); g.add(band);
  for (const sx of [-1, 1]) { const s = new THREE.Mesh(new THREE.BoxGeometry(0.09, PH - 0.22, 0.09), m); s.position.set(sx * ri, 0.22 + (PH - 0.22) / 2, D / 2 + 0.02); g.add(s); }
  g.traverse((o) => { if (o.isMesh) { o.castShadow = o.material !== m; o.receiveShadow = true; } });
  g.dispose = () => g.traverse((o) => { if (o.isMesh && o.material === m) o.geometry.dispose(); });
  return g;
}
/** The Shuttered Inn's frame, what hangs on its walls and its furniture (convert.js tavernDress, TAVERN_3D;
 * docs/tavern-dungeon.md): every piece built, then merged a material at a time, so the whole inn's dressing costs a draw
 * a material however many tables it has. Pieces in Luminati's units, world positions:
 *   post {x, z, n: 'z'|'x' (the face's normal: +z a north wall's, +x a west wall's), end}; beam {x0, z0, x1, z1, n, y};
 *   shield {x, z, n, y, look}; lantern {x, z, n, y}; board {x, z, n, y, seed}; logs {x, z, n, y, seed}; web {x, z, y};
 *   furn {type (a Luminati builder: table, bench, counter, shelf), x, z, rot, s (its scale), opts} */
const OAK = [0.5, 0.37, 0.27], OAK_LIT = [0.68, 0.5, 0.36],   // (round 5: the frame smoke-dark, a step under the furniture's worn oak, so the two part)
  TAV_IRON = [0.32, 0.3, 0.3];   // (round 3: the oak a step lighter, a warm mid-brown, and its top edge lit: near black, the frame was lost at a phone's size)
const SHIELD_LOOKS = [['quilt_ochre', [0.95, 0.9, 0.85]],   // (round 8: no bright red, a red disc and its boss read as an eye)
  ['quilt_blue', [0.9, 0.95, 1.1]], ['furniture_wood', [1, 0.9, 0.8]], ['quilt_green', [0.9, 1, 0.9]], ['cloth_red', [1.05, 0.95, 0.9]]];
let PATCH_TEX = null;
/** where the shaft lands: a soft oval, four darker stripes across it (the grate's bars' shadows) */
function barPatch() {
  if (PATCH_TEX) return PATCH_TEX;
  const c = document.createElement('canvas'); c.width = 64; c.height = 64;
  const g = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d')), img = g.createImageData(64, 64);
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
    const dx = x / 63 - 0.5, dy = y / 63 - 0.5, r = Math.sqrt(dx * dx * 4 + dy * dy * 4), d = Math.min(...[0.2, 0.4, 0.6, 0.8].map((b) => Math.abs(x / 63 - b))), bar = 1 - 0.55 * Math.exp(-(d * d) / 0.0012);   // (round 13: soft bars, a feathered edge: hard ones read as scratches)
    const k = Math.round(255 * Math.pow(Math.max(0, 1 - r), 1.6) * bar), o = (y * 64 + x) * 4; img.data[o] = img.data[o + 1] = img.data[o + 2] = k; img.data[o + 3] = 255;
  }
  g.putImageData(img, 0, 0); PATCH_TEX = new THREE.CanvasTexture(c); PATCH_TEX.colorSpace = THREE.SRGBColorSpace;
  return PATCH_TEX;
}
const DOCK_WL = 0.84;   // (the harbour's surface: convert.js DOCK_WL)
const WET_WL = 0.62;    // (a channel's water indoors: convert.js WET_WL, docs/water-indoors.md)
const DOCK_WOOD = [0.62, 0.55, 0.48], DOCK_WOOD_DARK = [0.38, 0.35, 0.32], DOCK_ROPE = [0.62, 0.47, 0.29], DOCK_HULL = [0.34, 0.28, 0.23];   // (round 1: the rope tan hemp, not grey rings; the hull dark)   // (a wharf's timbers, grey with salt and wet: docs/docks-dungeon.md)
const BONE_TINT = [1.06, 0.99, 0.83];   // (the dead's bones: old ivory, gone yellow-grey; round 6, a quarter down, they were the whitest thing on screen)   // (the dead's bones: old ivory, gone yellow-grey)
let cryptDark = null, cryptDamp = null, cryptPatch = null, cryptGold = null, cryptOx = null, cryptSky = null, cryptBrass = null, dockGlint = null, dockMist = null, rampFog = null, dockPost = null, dockHalo = null, dockCrane = null;
/** a skull on its frame p (a wall's, or {n: 'z'} facing the camera), at u along it and y, s its size, v out of the wall */
function skull(b, p, u, y, s, v) {
  const on = (q, uu, yy, vv) => (q.n === 'z' ? [q.x + uu, yy, q.z + vv] : [q.x + vv, yy, q.z + uu]), sz = (q, w, h, d) => (q.n === 'z' ? [w, h, d] : [d, h, w]);
  b.tinted(BONE_TINT, () => {
    b.lathe('linen', [{ y: -0.45 * s, r: 0.5 * s }, { y: 0, r: 1.0 * s }, { y: 0.55 * s, r: 0.85 * s }, { y: 0.9 * s, r: 0 }], { segments: 10, at: on(p, u, y, v), capTop: true });
    b.box('linen', sz(p, 1.2 * s, 0.55 * s, 0.9 * s), { at: on(p, u, y - 0.55 * s, v + 0.25 * s) });   // (the face and the jaw)
  });
  cryptDark ||= new THREE.MeshBasicMaterial({ color: '#0d0a08' });
  for (const sg of [-1, 1]) b.box(cryptDark, sz(p, 0.36 * s, 0.34 * s, 0.05 * s), { at: on(p, u + sg * 0.3 * s, y - 0.12 * s, v + 0.72 * s) });   // (the eyes)
  b.box(cryptDark, sz(p, 0.16 * s, 0.24 * s, 0.05 * s), { at: on(p, u, y - 0.48 * s, v + 0.72 * s) });   // (the nose)
}
let countGlass = null;   // (the counting house's cool lamp glass: buildTavern clamp)
let fleetWater = null, fleetHaze = null;   // (the Seventh Tower's sea and its haze: buildTavern 'fleetsea')
let barnSlit = null, greatGlass = null, cageIron = null, cageSoul = null;   // (cageIron, cageSoul: the Root Vault's soul-cages' doors and souls, cageLive)   // (greatGlass: the Root Vault's great tithe-lamp, G5)
// (G4, the Tally-House's great frame: convert.js COUNT_3D great_frame) its beads, live: each rail's left count and the bead
// sliding over to it. Every few seconds one slides on its own (the count never stops), and one each time the Tally moves a
// bead (hybrid.js hands the count, 'bossBeads' landed). Only a frame in the scene steps (a level set aside keeps its own)
/** @type {any[]} */ const abacusLive = [];
// (G5, the art pass's round 2) the Root Vault's soul-cages, live: their doors and the souls in them (buildTavern 'soulcage')
/** @type {any[]} */ const cageLive = [];
const ABACUS_SLIDE = 0.45, _abM = new THREE.Matrix4();
/** lay a frame's beads for this moment; dt its step, beads the Tally's count (null: none) */
function stepAbacus(L, dt, beads) {
  L.clock += dt;
  const slide = () => { const free = L.rails.map((r, k) => k).filter((k) => L.rails[k].from < 0); if (!free.length) return; const k = free[Math.floor(((Math.imul(L.seed + Math.floor(L.clock * 7), 0x9e3779b1) >>> 0) % 1000) / 1000 * free.length)]; const r = L.rails[k]; if (r.left >= L.NB) { r.left = 0; return; } r.from = r.left; r.t = 0; };
  if (beads != null && beads !== L.seen) { if (L.seen >= 0) slide(); L.seen = beads; }
  if ((L.next -= dt) <= 0) { slide(); L.next = 2.4 + ((Math.imul(L.seed + Math.floor(L.clock * 3), 0x85ebca6b) >>> 0) % 1000) / 1000 * 2.2; }
  const step = (2 * L.HW) / (L.NB + 3), at = L.at;
  L.rails.forEach((r, k) => {
    if (r.from >= 0) { r.t += dt / ABACUS_SLIDE; if (r.t >= 1) { r.left = r.from + 1; r.from = -1; } }
    for (let q = 0; q < L.NB; q++) {
      const home = q < r.left ? -L.HW + q * step : L.HW - (L.NB - 1 - q) * step;
      let lx = home; if (q === r.from) { const e = r.t * r.t * (3 - 2 * r.t); lx = (L.HW - (L.NB - 1 - q) * step) + ((-L.HW + q * step) - (L.HW - (L.NB - 1 - q) * step)) * e; }
      const [x, , z] = at(lx, 0, 0.02); _abM.makeTranslation(x, r.y, z); L.inst.setMatrixAt(k * L.NB + q, _abM);
    }
  });
  L.inst.instanceMatrix.needsUpdate = true;
}   // (the tithe barn's slit of night between the boards, v1.167)
let tavernGlass = null, tavernWeb = null, tavernWebFill = null, tavernEmber = null, tavernNight = null, tavernNightHi = null, tavernStar = null, tavernGrime = null;
// the Seventh's Palace's cloth (docs/art-critic-pass-palace.md), tints on its pale weave: the household's blue (a march
// kingdom's, gold on it), then the legions' in the hall of banners, every one the empire raised and some it never did:
// crimson, ochre, green, black, purple; the runner a deeper blue than the banners, so it reads under the figures' rings
const PAL_BANNER = [[0.26, 0.34, 0.86], [0.78, 0.16, 0.13], [0.86, 0.6, 0.18], [0.2, 0.44, 0.24], [0.2, 0.18, 0.2], [0.46, 0.2, 0.52]];
const PAL_RUNNER = [0.2, 0.26, 0.66];
// its windows' glass: the hour's sky (frame() sets it from the sim's clock: palaceSkyAt), the yard's lit warm from inside;
// the patch their light lays on the floor
let palaceSky = null, palaceLit = null, palacePatch = null, palaceHour = -1;
const palaceSkyMat = () => (palaceSky ||= new THREE.MeshBasicMaterial({ color: new THREE.Color('#8fa6c8'), fog: false }));
/** the sky through a palace window at an hour of Luminati's clock (hybrid.js hourOf): dawn rose, a pale gold day, an amber
 *  dusk, a deep blue night; the floor's patch the same light, weaker by night @type {[number, string, number][]} [hour, sky, patch strength] */
const PALACE_SKY = [[0, '#26334f', 0.12], [5.5, '#3a4466', 0.14], [7, '#e8b49a', 0.3], [9, '#f2e4c2', 0.42], [16.5, '#f0dcb0', 0.42], [18.4, '#ffb070', 0.38], [20, '#8a5a70', 0.22], [21.5, '#2c3858', 0.12], [24, '#26334f', 0.12]];
const PALACE_SKY_C = PALACE_SKY.map(([, c]) => new THREE.Color(c)), _palSky = { col: new THREE.Color(), k: 0 };
function palaceSkyAt(h) {
  const T = PALACE_SKY; let i = 0; while (i < T.length - 2 && h >= T[i + 1][0]) i++;
  const u = Math.max(0, Math.min(1, (h - T[i][0]) / Math.max(1e-3, T[i + 1][0] - T[i][0])));
  _palSky.col.copy(PALACE_SKY_C[i]).lerp(PALACE_SKY_C[i + 1], u); _palSky.k = T[i][2] + (T[i + 1][2] - T[i][2]) * u;
  return _palSky;
}
function buildTavern(pieces, ice = false) {
  let bFlat = null;
  const f = game.world.factory, b0 = f.builder(), FL = 1.0, TOP = FL + TAV_H, furn = [], webTris = [], loose = [], own = [];   // (loose: kept whole, never merged: a sprite; own: this build's own materials and textures, gone with it)
  tavernGlass ||= new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffb45e').multiplyScalar(2.2), fog: false });
  cryptDark ||= new THREE.MeshBasicMaterial({ color: '#0d0a08' });
  tavernWeb ||= new THREE.MeshBasicMaterial({ color: '#cfc9bf', transparent: true, opacity: 0.45, depthWrite: false });   // (round 3: grey-white, a third opaque)
  tavernWebFill ||= new THREE.MeshBasicMaterial({ color: '#e2dccf', transparent: true, opacity: 0.1, depthWrite: false, side: THREE.DoubleSide });   // (a film: at 0.28 a bay's web read as a white pennant, round 3)
  // (local frame per piece: u along the wall, v out of it into the room; a point on the face at (x, z))
  const on = (p, u, y, v) => (p.n === 'z' ? [p.x + u, y, p.z + v] : [p.x + v, y, p.z + u]);
  const sz = (p, w, h, d) => (p.n === 'z' ? [w, h, d] : [d, h, w]);
  const tilt = (p, a) => (p.n === 'z' ? [0, 0, -a] : [a, 0, 0]);   // (leaning toward +u by a radians, in the wall's plane)
  const STORY_S = new Set(['shelf', 'antlers', 'pegs', 'slate', 'herbs']);
  // (the Reedholm Undercroft's arcade, docs/art-critic-pass-stone.md: the crypt's own pieces, marked `fen` by convert.js,
  // built in the reed town's brick and lime in place of the crypt's limestone: the same builder, its materials renamed)
  const fenB = new Proxy(b0, { get: (t, k) => { const v = t[k]; if (typeof v !== 'function') return v; return FEN_DRAWS.has(k) ? (m, ...a) => v.call(t, FEN_MAT[m] || m, ...a) : v.bind(t); } });
  // (H4: a frozen floor, the Glass Keep and the Hospice Charnel: every piece in its stone's rimed twin, ICE_MAT)
  const iceB = ice ? new Proxy(b0, { get: (t, k) => { const v = t[k]; if (typeof v !== 'function') return v; return FEN_DRAWS.has(k) ? (m, ...a) => v.call(t, (typeof m === 'string' && ICE_MAT.has(m)) ? m + '_ice' : m, ...a) : v.bind(t); } }) : null;
  for (const p of pieces) {
    const b = p.fen && FEN_KINDS.has(p.k) ? fenB : iceB || b0;
    const big = STORY_S.has(p.k) || p.k === 'plaque' || p.k === 'saint' || p.k === 'mourner' || p.k === 'greattomb' || p.k === 'hatchment';   // (the bay's story items built half again as big about their anchor: round 6, "dark specks")
    if (big) { const S = p.k === 'plaque' ? 1.8 : p.k === 'saint' ? 1.45 : p.k === 'mourner' ? 1.38 : p.k === 'greattomb' ? 1.3 : p.k === 'hatchment' ? 1.3 : 1.95, A = p.k === 'plaque' ? on(p, 0, FL + 1.7, 0) : p.k === 'saint' || p.k === 'mourner' || p.k === 'greattomb' ? [p.x, FL, p.z] : on(p, 0, p.y, 0);   // (round 6: the founder's canopy 1.3×, the vault's showpiece; the hatchments 1.8 across)
      b.pushMatrix(new THREE.Matrix4().makeTranslation(A[0], A[1], A[2]).multiply(new THREE.Matrix4().makeScale(S, S, S)).multiply(new THREE.Matrix4().makeTranslation(-A[0], -A[1], -A[2]))); }   // (the crypt's tablet half again as big: round 1)
    if (p.k === 'post') b.tinted(OAK, () => {
      const u = p.end * 0.13;
      b.box('furniture_wood', sz(p, 0.28, TAV_H, 0.2), { at: on(p, u, FL + TAV_H / 2, 0.1) });
      b.box('furniture_wood', sz(p, 0.42, 0.16, 0.28), { at: on(p, u, FL + 0.08, 0.14) });   // (a footing)
      b.box('furniture_wood', sz(p, 0.26, 0.26, 1.05), { at: on(p, u, TOP - 0.3, 0.52) });   // (a joist's end jutting into the room: the floor above)
      if (!p.end) for (const sg of [-1, 1]) b.box('furniture_wood', sz(p, 0.14, 0.95, 0.14), { at: on(p, sg * 0.36, TOP - 0.62, 0.09), rot: tilt(p, sg * 0.72) });   // (knee braces up to the beam)
    });
    else if (p.k === 'beam') b.tinted(OAK, () => {
      const len = Math.hypot(p.x1 - p.x0, p.z1 - p.z0), q = { ...p, x: (p.x0 + p.x1) / 2, z: (p.z0 + p.z1) / 2 };
      b.box('furniture_wood', sz(q, len, 0.3, 0.2), { at: on(q, 0, p.y, 0.1) });
      b.tinted(OAK_LIT, () => b.box('furniture_wood', sz(q, len, 0.04, 0.22), { at: on(q, 0, p.y + 0.17, 0.11) }));
      b.box('furniture_wood', sz(q, len, 0.12, 0.14), { at: on(q, 0, FL + 1.05, 0.07) });   // (a rail at the dado: the frame's middle course)
    });
    else if (p.k === 'shield') {
      const [mat, tint] = SHIELD_LOOKS[p.look % SHIELD_LOOKS.length], rot = p.n === 'z' ? [Math.PI / 2, 0, 0] : [0, 0, -Math.PI / 2], R = 0.46, at = on(p, 0, p.y, 0.03);
      if (p.look % 3 === 0) b.tinted([0.36, 0.36, 0.39], () => {   // (crossed blades behind one in three, dull steel: round 4, "white pinwheels")
        for (const sg of [-1, 1]) { b.box('metal', sz(p, 0.07, 1.5, 0.03), { at: on(p, 0, p.y - 0.05, 0.02), rot: tilt(p, sg * 0.7) }); b.box('metal', sz(p, 0.3, 0.06, 0.05), { at: on(p, sg * 0.5, p.y - 0.58, 0.03), rot: tilt(p, sg * 0.7) }); }
      });
      b.tinted(tint, () => b.lathe(mat, [{ y: 0, r: 0 }, { y: 0.03, r: R }, { y: 0.07, r: R }, { y: 0.09, r: 0 }], { segments: 16, at, rot }));
      b.tinted([0.6, 0.56, 0.52], () => {
        b.lathe('metal', [{ y: 0.03, r: R + 0.05 }, { y: 0.03, r: R - 0.03 }, { y: 0.1, r: R - 0.03 }, { y: 0.1, r: R + 0.05 }, { y: 0.03, r: R + 0.05 }], { segments: 16, at, rot });   // the rim
        b.lathe('metal', [{ y: 0.08, r: 0.13 }, { y: 0.15, r: 0.1 }, { y: 0.19, r: 0 }], { segments: 10, at, rot });   // the boss
      });
    } else if (p.k === 'lantern') {
      const v = 0.85, y = p.y - 0.75;   // (an iron arm out from the wall, the lantern on a chain below it)
      b.tinted(TAV_IRON, () => {
        b.box('metal', sz(p, 0.06, 0.06, v + 0.05), { at: on(p, 0, p.y, v / 2) });
        b.box('metal', sz(p, 0.05, 0.4, 0.05), { at: on(p, 0, p.y - 0.18, 0.04) });
        b.box('metal', sz(p, 0.05, 0.05, 0.5), { at: on(p, 0, p.y - 0.18, 0.2), rot: p.n === 'z' ? [0.6, 0, 0] : [0, 0, -0.6] });
        b.box('metal', sz(p, 0.025, 0.42, 0.025), { at: on(p, 0, p.y - 0.21, v) });
        b.box('metal', sz(p, 0.34, 0.05, 0.34), { at: on(p, 0, y + 0.23, v) });
        b.box('metal', sz(p, 0.2, 0.08, 0.2), { at: on(p, 0, y + 0.28, v) });
        b.box('metal', sz(p, 0.3, 0.05, 0.3), { at: on(p, 0, y - 0.22, v) });
        for (const [du, dv] of [[-0.13, -0.13], [0.13, -0.13], [-0.13, 0.13], [0.13, 0.13]]) b.box('metal', sz(p, 0.03, 0.44, 0.03), { at: on(p, du, y, v + dv) });
      });
      b.box(tavernGlass, sz(p, 0.22, 0.38, 0.22), { at: on(p, 0, y, v) });
    } else if (p.k === 'board') {
      // the notice board: a timber frame and a header, cork-dark boards, the notices pinned askew, red wax on most
      b.tinted(OAK, () => { b.box('furniture_wood', sz(p, 3.4, 1.75, 0.1), { at: on(p, 0, p.y, 0.05) }); });
      b.tinted([1.02, 0.8, 0.55], () => { b.box('furniture_wood', sz(p, 3.8, 0.32, 0.18), { at: on(p, 0, p.y + 1.0, 0.09) }); for (const sg of [-1, 1]) b.box('furniture_wood', sz(p, 0.32, 0.46, 0.2), { at: on(p, sg * 1.95, p.y + 1.05, 0.1) }); b.box('furniture_wood', sz(p, 0.7, 0.2, 0.2), { at: on(p, 0, p.y + 1.24, 0.1) }); });   // (the header a step lighter, its ends carved up: round 4)
      b.tinted(OAK, () => { b.box('furniture_wood', sz(p, 2.7, 0.12, 0.2), { at: on(p, 0, p.y - 0.9, 0.1) }); });
      b.tinted([0.72, 0.6, 0.48], () => b.box('wood_planks', sz(p, 3.15, 1.5, 0.04), { at: on(p, 0, p.y, 0.11) }));
      const R = (k) => ((Math.imul(p.seed + k * 977, 0x9e3779b1) >>> 0) % 1000) / 1000;
      for (let k = 0; k < 15; k++) {
        const col = k % 5, row = (k / 5) | 0; if (col === 2 && row < 2) continue;   // (the wanted poster's place)
        const u = -1.3 + col * 0.65 + (R(k) - 0.5) * 0.12, y = p.y + 0.45 - row * 0.46 + (R(k + 9) - 0.5) * 0.08, w = 0.36 + R(k + 3) * 0.12, h = 0.36 + R(k + 5) * 0.08, a = (R(k + 7) - 0.5) * 0.35;
        b.tinted(R(k + 13) < 0.3 ? [0.95, 0.86, 0.66] : [1.02, 0.96, 0.8], () => b.box('linen', sz(p, w, h, 0.012), { at: on(p, u, y, 0.14), rot: tilt(p, a) }));
        if (R(k + 11) < 0.7) b.tinted([1.1, 0.22, 0.18], () => b.box('cloth_red', sz(p, 0.09, 0.09, 0.025), { at: on(p, u + (R(k + 15) - 0.5) * 0.1, y + h * 0.34, 0.155) }));
      }
      // the wanted poster: bigger, a face in charcoal, the reward in red; and a note pinned by a knife
      b.tinted([1.05, 0.95, 0.74], () => b.box('linen', sz(p, 0.9, 1.15, 0.014), { at: on(p, 0, p.y + 0.12, 0.14), rot: tilt(p, 0.04) }));
      b.tinted([0.1, 0.09, 0.09], () => b.lathe('linen', [{ y: 0, r: 0.24 }, { y: 0.012, r: 0.24 }], { segments: 12, at: on(p, 0, p.y + 0.3, 0.152), rot: p.n === 'z' ? [Math.PI / 2, 0, 0] : [0, 0, -Math.PI / 2], scale: [1, 1, 1.3] }));
      b.tinted([1.2, 0.2, 0.16], () => b.box('cloth_red', sz(p, 0.62, 0.1, 0.016), { at: on(p, 0, p.y - 0.22, 0.152) }));
      b.tinted([0.55, 0.55, 0.58], () => b.box('metal', sz(p, 0.05, 0.34, 0.03), { at: on(p, 1.25, p.y - 0.42, 0.2), rot: tilt(p, -0.6) }));
      b.tinted([0.4, 0.28, 0.2], () => b.box('furniture_wood', sz(p, 0.07, 0.14, 0.06), { at: on(p, 1.37, p.y - 0.3, 0.22), rot: tilt(p, -0.6) }));
    } else if (p.k === 'logs') {
      // split logs stacked against the wall, three, two, one, their cut ends to the room
      b.tinted([0.85, 0.75, 0.65], () => {
        for (const [row, n] of [[0, 4], [1, 3], [2, 2], [3, 1]]) for (let c = 0; c < n; c++) {
          const u = (c - (n - 1) / 2) * 0.3, y = p.y + 0.14 + row * 0.25;
          b.tube('bark', on(p, u, y, 0.06), on(p, u, y, 0.95), 0.14, 0.13, { segments: 7, capTop: 'furniture_wood', capBottom: 'furniture_wood' });
        }
      });
    } else if (p.k === 'web' || p.k === 'web2') {
      // a web across a high corner: threads from the corner out, rings across them, a film between. 'web': where a north
      // wall meets a west one; 'web2': in a bay, where a post meets the beam, across the wall's face (round 3: bigger, paler)
      let C, ends;
      if (p.k === 'web') {
        const S = 1.5; C = [p.x + 0.03, p.y, p.z + 0.03]; ends = [[C[0] + S, C[1], C[2]]];
        for (let q = 1; q <= 3; q++) { const t = (q / 4) * (Math.PI / 2); ends.push([C[0] + Math.cos(t) * S * 0.8, C[1] - Math.sin(t) * S * 0.95, C[2] + Math.sin(t) * Math.cos(t) * S * 0.9]); }
        ends.push([C[0], C[1] - S * 1.05, C[2]]); ends.push([C[0], C[1], C[2] + S]);
      } else {
        const S = p.size || 0.8, sg = p.side, u0 = sg * -1.85;   // (the post two tiles off, the web in its corner under the beam, spreading into the bay)
        C = on(p, u0, p.y, 0.06); ends = [];
        for (let q = 0; q <= 4; q++) { const t = (q / 4) * (Math.PI / 2); ends.push(on(p, u0 + sg * Math.cos(t) * S, p.y - Math.sin(t) * S, 0.06 + Math.sin(t * 2) * 0.2 * S)); }
      }
      const pt = (e, k) => [C[0] + (e[0] - C[0]) * k, C[1] + (e[1] - C[1]) * k, C[2] + (e[2] - C[2]) * k];
      for (const e of ends) b.tube(tavernWeb, C, e, 0.018, 0.014, { segments: 3 });
      for (const k of [0.28, 0.5, 0.72, 0.95]) for (let q = 0; q < ends.length - 1; q++) b.tube(tavernWeb, pt(ends[q], k), pt(ends[q + 1], k), 0.012, 0.012, { segments: 3 });
      for (let q = 0; q < ends.length - 1; q++) webTris.push(...C, ...ends[q], ...ends[q + 1]);
    } else if (p.k === 'surround') {
      // the common room's hearth in a stone surround: piers to the beam either side, an oak mantel across with its jugs
      const half = p.w / 2 + 0.36, my = FL + 1.85;
      for (const sg of [-1, 1]) {
        b.box('tavern_wall', sz(p, 0.72, TAV_H, 1.2), { at: on(p, sg * half, FL + TAV_H / 2, 0.6) });
        b.box('tavern_wall', sz(p, 0.86, 0.2, 1.32), { at: on(p, sg * half, FL + 0.1, 0.66) });   // (its plinth)
      }
      { const h1 = TOP - my; b.tinted([1.12, 1.07, 0.98], () => b.box('tavern_wall', sz(p, p.w * 0.82, h1, 1.05), { at: on(p, 0, my + h1 / 2, 0.52) }));   // (the breast to the beam, lighter stone)
        b.tinted([0.82, 0.77, 0.7], () => b.box('tavern_wall', sz(p, p.w * 0.66, 0.8, 0.85), { at: on(p, 0, TOP + 0.4, 0.42) }));   // (above it the stack, narrower, soot-dark)
        b.tinted([0.6, 0.56, 0.52], () => b.box('tavern_wall', sz(p, p.w * 0.74, 0.16, 0.97), { at: on(p, 0, TOP + 0.86, 0.45) }));
        b.tinted([1.35, 1.25, 1.1], () => b.box('tavern_wall', sz(p, p.w * 0.76, 0.04, 0.99), { at: on(p, 0, TOP + 0.95, 0.45) })); }   // (its top edge lit, so the stack reads against the dark: round 7)   // (its cap course, projecting: round 6, "reads as a stack of crates")   // (the chimney breast from the mantel up through the beam, lighter stone, the room's tallest mass: round 5)
      b.tinted(OAK, () => b.box('furniture_wood', sz(p, p.w + 1.6, 0.26, 0.34), { at: on(p, 0, my, 1.12) }));
      for (const [u, kind] of [[-1.5, 'jug'], [-0.9, 'pot'], [0.6, 'jug'], [1.35, 'pot'], [-2.3, 'jug'], [2.25, 'jug']]) {
        const at = on(p, u, my + 0.13, 1.12);
        if (kind === 'jug') b.tinted([0.95, 0.72, 0.52], () => b.lathe('furniture_wood', [{ y: 0, r: 0.08 }, { y: 0.1, r: 0.12 }, { y: 0.22, r: 0.09 }, { y: 0.3, r: 0.05 }, { y: 0.34, r: 0.06 }], { segments: 9, capTop: true, at }));
        else b.tinted([0.5, 0.48, 0.46], () => b.lathe('metal', [{ y: 0, r: 0.1 }, { y: 0.14, r: 0.13 }, { y: 0.18, r: 0.12 }], { segments: 9, capTop: true, at }));
      }
    } else if (p.k === 'apron') {
      // on the hearthstones: a log fallen half out of the fire and a spill of embers, glowing (the fire reads past the lintel)
      b.tinted([0.7, 0.55, 0.45], () => b.tube('bark', on(p, -0.5, FL + 0.1, 1.15), on(p, 0.35, FL + 0.1, 1.45), 0.1, 0.09, { segments: 7, capTop: 'furniture_wood', capBottom: 'furniture_wood' }));
      const R = (k) => ((Math.imul(p.seed + k * 977, 0x9e3779b1) >>> 0) % 1000) / 1000;
      for (let k = 0; k < 9; k++) b.box(tavernEmber ||= new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff6a1e').multiplyScalar(1.6), fog: false }), [0.07, 0.04, 0.07], { at: on(p, (R(k) - 0.5) * 1.6, FL + 0.02, 1.1 + R(k + 5) * 0.55), rot: [0, R(k + 9) * 3, 0] });
    } else if (p.k === 'tableware') {
      // tankards along the table, wood and pewter, and a candle in its dish in the middle (Luminati's plates beside them)
      const c = Math.cos(p.rot || 0), sn = Math.sin(p.rot || 0), W = (lx, lz) => [p.x + lx * c + lz * sn, p.z - lx * sn + lz * c];
      const R = (k) => ((Math.imul(p.seed + k * 977, 0x9e3779b1) >>> 0) % 1000) / 1000, y = FL + (p.y - TAV_FLOOR) ;
      for (let k = 0; k < 5; k++) {
        const [tx, tz] = W(-1.15 + k * 0.55 + (R(k) - 0.5) * 0.2, (R(k + 7) < 0.5 ? -1 : 1) * (0.32 + R(k + 3) * 0.1));
        if (Math.abs(-1.15 + k * 0.55) < 0.2) continue;   // (the candle's place)
        const pewter = R(k + 11) < 0.4, mat = pewter ? 'metal' : 'furniture_wood';
        b.tinted(pewter ? [0.75, 0.74, 0.72] : [0.85, 0.62, 0.42], () => {
          b.lathe(mat, [{ y: 0, r: 0.085 }, { y: 0.2, r: 0.075 }, { y: 0.22, r: 0.08 }], { segments: 8, capTop: true, at: [tx, y, tz] });
          b.box(mat, [0.03, 0.12, 0.08], { at: [tx + 0.1, y + 0.1, tz] });   // (its handle)
        });
      }
      const [cx, cz] = W(0, 0);
      b.tinted([0.5, 0.48, 0.46], () => b.lathe('metal', [{ y: 0, r: 0.13 }, { y: 0.03, r: 0.13 }, { y: 0.035, r: 0 }], { segments: 10, at: [cx, y, cz] }));
      b.tinted([1.2, 1.15, 1.0], () => b.lathe('linen', [{ y: 0.03, r: 0.045 }, { y: 0.26, r: 0.04 }], { segments: 7, capTop: true, at: [cx, y, cz] }));
      b.box(tavernGlass, [0.05, 0.1, 0.05], { at: [cx, y + 0.33, cz] });
    } else if (p.k === 'cauldron') {
      // the kitchen's pot hung low in the fire's mouth on an iron crane, black against the flames, the stew bright on top
      b.tinted([0.12, 0.11, 0.11], () => {
        b.box('metal', sz(p, 0.12, 1.7, 0.12), { at: on(p, -1.05, FL + 0.85, 0.85) });
        b.box('metal', sz(p, 1.1, 0.1, 0.1), { at: on(p, -0.5, FL + 1.55, 0.85) });
        b.box('metal', sz(p, 0.05, 0.55, 0.05), { at: on(p, 0, FL + 1.25, 0.85) });
        b.lathe('metal', [{ y: 0, r: 0.14 }, { y: 0.12, r: 0.34 }, { y: 0.36, r: 0.42 }, { y: 0.52, r: 0.37 }, { y: 0.56, r: 0.4 }], { segments: 14, at: on(p, 0, FL + 0.4, 0.85) });
      });
      b.box(tavernEmber ||= new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff6a1e').multiplyScalar(1.6), fog: false }), sz(p, 0.6, 0.02, 0.6), { at: on(p, 0, FL + 0.95, 0.85) });
    } else if (p.k === 'window') {
      // a shuttered window: a pale dressed-stone surround (lintel, jambs), a sill board with a candle, two weathered plank
      // shutters rimmed cool where the night leaks round them, a black iron bar across, the crack a soft glow, not a line
      // (round 7: "the crack is many times brighter than everything else in the window")
      const W = 1.3, H = 1.55;
      b.tinted([1.5, 1.44, 1.32], () => { b.box('tavern_wall', sz(p, W + 1.0, 0.4, 0.4), { at: on(p, 0, p.y + H / 2 + 0.2, 0.2) }); for (const sg of [-1, 1]) b.box('tavern_wall', sz(p, 0.4, H + 0.2, 0.36), { at: on(p, sg * (W / 2 + 0.2), p.y, 0.18) }); });
      b.tinted(OAK_LIT, () => b.box('furniture_wood', sz(p, W + 1.1, 0.12, 0.48), { at: on(p, 0, p.y - H / 2 - 0.06, 0.24) }));
      // the right shutter shut and barred, the left swung open into the room on its hinge, the night dark-blue behind it
      // (round 8: the crack and the rims read as two blue strips; one open shutter reads as a window at a glance)
      const A = 1.1, ajar = p.n === 'z' ? [0, -A, 0] : [0, A, 0];
      b.tinted([0.82, 0.72, 0.6], () => { b.box('wood_planks', sz(p, W / 2 - 0.05, H, 0.06), { at: on(p, W / 4 + 0.03, p.y, 0.06) }); b.box('wood_planks', sz(p, W / 2 - 0.1, 0.1, 0.03), { at: on(p, W / 4 + 0.03, p.y - 0.45, 0.1) }); });
      // (the open shutter warm in the sill candle's light, its face to the room, against the dark: round 9)
      b.tinted([1.3, 1.08, 0.72], () => { b.box('wood_planks', sz(p, W / 2 - 0.05, H, 0.08), { at: on(p, -W / 2 + Math.cos(A) * W / 4, p.y, 0.1 + Math.sin(A) * W / 4), rot: ajar }); b.box('wood_planks', sz(p, W / 2 - 0.1, 0.1, 0.05), { at: on(p, -W / 2 + Math.cos(A) * W / 4 + (p.n === 'z' ? 0.03 : 0.05), p.y - 0.45, 0.1 + Math.sin(A) * W / 4 + (p.n === 'z' ? 0.05 : 0.03)), rot: ajar }); });
      b.tinted([0.1, 0.1, 0.1], () => { b.box('metal', sz(p, W / 2 + 0.3, 0.12, 0.07), { at: on(p, W / 4 + 0.05, p.y + 0.12, 0.13) }); b.box('metal', sz(p, 0.08, 0.2, 0.1), { at: on(p, W / 2 + 0.27, p.y + 0.12, 0.12) }); });
      // the night through the open half: a hole, darker than the stone, a touch lighter at its top, two faint stars (round
      // 9: a lit royal-blue panel read as a banner)
      b.box(tavernNight ||= new THREE.MeshBasicMaterial({ color: new THREE.Color('#0b1019'), fog: false }), sz(p, W / 2 - 0.04, H - 0.04, 0.02), { at: on(p, -W / 4, p.y, 0.03) });
      b.box(tavernNightHi ||= new THREE.MeshBasicMaterial({ color: new THREE.Color('#141c2e'), fog: false }), sz(p, W / 2 - 0.04, H * 0.3, 0.02), { at: on(p, -W / 4, p.y + H * 0.33, 0.035) });
      for (const [du, dv] of [[-0.42, 0.55], [-0.2, 0.3]]) b.box(tavernStar ||= new THREE.MeshBasicMaterial({ color: new THREE.Color('#8c97b4'), fog: false }), sz(p, 0.035, 0.035, 0.01), { at: on(p, du, p.y + dv, 0.042) });
      // a candle on the sill board, the window's own warm light
      b.tinted([1.2, 1.15, 1.0], () => b.lathe('linen', [{ y: 0, r: 0.05 }, { y: 0.22, r: 0.045 }], { segments: 7, capTop: true, at: on(p, W / 2 - 0.15, p.y - H / 2, 0.3) }));
      b.box(tavernGlass, [0.05, 0.09, 0.05], { at: on(p, W / 2 - 0.15, p.y - H / 2 + 0.28, 0.3) });
    } else if (p.k === 'grime') {
      // grime at the wall's foot: a darkened band, soft at its top
      const len = Math.hypot(p.x1 - p.x0, p.z1 - p.z0), q = { ...p, x: (p.x0 + p.x1) / 2, z: (p.z0 + p.z1) / 2 };
      b.box(tavernGrime ||= new THREE.MeshBasicMaterial({ color: '#0e0a08', transparent: true, opacity: 0.34, depthWrite: false }), sz(q, len, 0.42, 0.01), { at: on(q, 0, FL + 0.21, 0.012) });
      b.box(tavernGrime, sz(q, len, 0.28, 0.01), { at: on(q, 0, FL + 0.56, 0.012) });
    } else if (p.k === 'shelf') {
      // a plate shelf: a board on brackets, plates stood on edge, jugs between
      b.tinted(OAK, () => { b.box('furniture_wood', sz(p, 1.5, 0.07, 0.3), { at: on(p, 0, p.y, 0.15) }); for (const sg of [-1, 1]) b.box('furniture_wood', sz(p, 0.06, 0.28, 0.24), { at: on(p, sg * 0.6, p.y - 0.17, 0.12) }); b.box('furniture_wood', sz(p, 1.5, 0.04, 0.04), { at: on(p, 0, p.y + 0.12, 0.27) }); });
      for (const u of [-0.55, -0.2, 0.3]) b.tinted([1.5, 1.48, 1.45], () => b.lathe('linen', [{ y: 0, r: 0 }, { y: 0.01, r: 0.17 }, { y: 0.03, r: 0.17 }, { y: 0.04, r: 0 }], { segments: 12, at: on(p, u, p.y + 0.2, 0.08), rot: p.n === 'z' ? [Math.PI / 2 - 0.2, 0, 0] : [0, 0, -Math.PI / 2 + 0.2] }));
      for (const u of [0.05, 0.6]) b.tinted([0.9, 0.62, 0.42], () => b.lathe('furniture_wood', [{ y: 0, r: 0.07 }, { y: 0.09, r: 0.1 }, { y: 0.2, r: 0.07 }, { y: 0.26, r: 0.04 }], { segments: 8, capTop: true, at: on(p, u, p.y + 0.035, 0.15) }));
    } else if (p.k === 'antlers') {
      // a stag's antlers on a shield-shaped plaque
      b.tinted([0.2, 0.14, 0.1], () => b.box('furniture_wood', sz(p, 0.42, 0.55, 0.06), { at: on(p, 0, p.y + 0.2, 0.03) }));   // (a walnut plaque, near black, so the tines stand out: round 9)
      b.tinted([1.6, 1.52, 1.34], () => {
        for (const sg of [-1, 1]) {
          b.box('linen', sz(p, 0.07, 0.6, 0.07), { at: on(p, sg * 0.25, p.y + 0.55, 0.1), rot: tilt(p, -sg * 0.6) });
          b.box('linen', sz(p, 0.06, 0.45, 0.06), { at: on(p, sg * 0.52, p.y + 0.85, 0.1), rot: tilt(p, sg * 0.15) });
          for (const [du, dy, a] of [[0.33, 0.68, -0.1], [0.62, 1.02, 0.5], [0.44, 0.98, -0.4], [0.18, 0.5, 0.9], [0.58, 1.2, -0.2]]) b.box('linen', sz(p, 0.065, 0.3, 0.065), { at: on(p, sg * du, p.y + dy, 0.1), rot: tilt(p, -sg * a) });
        }
      });
    } else if (p.k === 'pegs') {
      // a peg rail with a cloak hung on it and a hat on the next peg
      b.tinted(OAK, () => { b.box('furniture_wood', sz(p, 1.4, 0.1, 0.06), { at: on(p, 0, p.y + 0.4, 0.03) }); for (const u of [-0.45, 0, 0.45]) b.box('furniture_wood', sz(p, 0.05, 0.05, 0.14), { at: on(p, u, p.y + 0.4, 0.1) }); });
      b.tinted([0.85, 1.05, 0.8], () => { b.box('quilt_green', sz(p, 0.5, 1.05, 0.1), { at: on(p, -0.42, p.y - 0.15, 0.1) }); b.box('quilt_green', sz(p, 0.6, 0.4, 0.12), { at: on(p, -0.42, p.y - 0.62, 0.11) }); });
      b.tinted([0.45, 0.35, 0.28], () => { b.lathe('leather', [{ y: 0, r: 0.24 }, { y: 0.02, r: 0.24 }, { y: 0.03, r: 0.13 }, { y: 0.2, r: 0.11 }, { y: 0.21, r: 0 }], { segments: 10, at: on(p, 0.45, p.y + 0.18, 0.18), rot: p.n === 'z' ? [Math.PI / 2 - 0.3, 0, 0] : [0, 0, -Math.PI / 2 + 0.3] }); });
    } else if (p.k === 'slate') {
      // the slate by the bar: a framed dark board, tallies in chalk
      b.tinted(OAK_LIT, () => b.box('furniture_wood', sz(p, 0.9, 0.7, 0.06), { at: on(p, 0, p.y, 0.03) }));
      b.tinted([0.22, 0.23, 0.25], () => b.box('metal', sz(p, 0.78, 0.58, 0.02), { at: on(p, 0, p.y, 0.065) }));
      b.tinted([1.7, 1.7, 1.65], () => { for (let r = 0; r < 3; r++) for (let k = 0; k < 4 + r; k++) b.box('linen', sz(p, 0.018, 0.1, 0.01), { at: on(p, -0.3 + k * 0.07 + (k > 3 ? 0.06 : 0), p.y + 0.16 - r * 0.15, 0.078) }); });
    } else if (p.k === 'herbs') {
      // herbs drying from a pole: bunches hung head down
      b.tinted(OAK, () => b.box('furniture_wood', sz(p, 1.5, 0.06, 0.06), { at: on(p, 0, p.y + 0.55, 0.28) }));
      for (let k = 0; k < 5; k++) b.tinted(k % 2 ? [0.75, 1.0, 0.5] : [1.0, 0.88, 0.5], () => b.lathe('leaves', [{ y: -0.4, r: 0.02 }, { y: -0.28, r: 0.1 }, { y: -0.05, r: 0.06 }, { y: 0, r: 0.02 }], { segments: 6, capTop: true, at: on(p, -0.6 + k * 0.3, p.y + 0.52, 0.28) }));
    } else if (p.k === 'niche') {
      // a cellar's niche: a dark recess in the rubble, a stone sill, candles in it
      b.tinted([0.18, 0.15, 0.13], () => b.box('tavern_rubble', sz(p, 0.6, 0.7, 0.06), { at: on(p, 0, p.y + 0.3, 0.02) }));
      b.tinted([1.05, 1.0, 0.92], () => { b.box('tavern_rubble', sz(p, 0.8, 0.12, 0.26), { at: on(p, 0, p.y - 0.06, 0.12) }); b.box('tavern_rubble', sz(p, 0.8, 0.14, 0.16), { at: on(p, 0, p.y + 0.72, 0.08) }); });
      for (const [u, h] of [[-0.15, 0.24], [0.05, 0.34], [0.2, 0.18]]) {
        b.tinted([1.2, 1.15, 1.0], () => b.lathe('linen', [{ y: 0, r: 0.045 }, { y: h, r: 0.04 }], { segments: 7, capTop: true, at: on(p, u, p.y, 0.12) }));
        b.box(tavernGlass, [0.04, 0.08, 0.04], { at: on(p, u, p.y + h + 0.06, 0.12) });
      }
    } else if (p.k === 'ham') {
      // on a hook from the vault: a ham in its cloth, or a string of onions
      b.tinted(TAV_IRON, () => b.box('metal', sz(p, 0.03, 0.35, 0.03), { at: on(p, 0, p.y + 0.2, 0.3) }));
      if (p.look) b.tinted([0.85, 0.55, 0.4], () => b.lathe('linen', [{ y: -0.62, r: 0.04 }, { y: -0.52, r: 0.17 }, { y: -0.25, r: 0.2 }, { y: -0.06, r: 0.1 }, { y: 0, r: 0.03 }], { segments: 9, capTop: true, at: on(p, 0, p.y, 0.3) }));
      else for (let k = 0; k < 6; k++) b.tinted([1.0, 0.78, 0.45], () => b.lathe('linen', [{ y: -0.07, r: 0.02 }, { y: -0.04, r: 0.07 }, { y: 0.02, r: 0.06 }, { y: 0.05, r: 0.01 }], { segments: 7, at: on(p, (k % 2 ? 0.05 : -0.05), p.y - 0.1 - k * 0.1, 0.3) }));
    } else if (p.k === 'casks') {
      // two casks on a cradle against the wall, their heads to the room, a third laid on them
      b.tinted(OAK, () => { for (const du of [-0.5, 0.5]) b.box('furniture_wood', sz(p, 1.9, 0.16, 0.14), { at: on(p, 0, FL + 0.08, 0.35 + du) }); });
      for (const [du, dy] of [[-0.5, 0.06], [0.5, 0.06], [0, 0.8]]) {
        const [cx, , cz] = on(p, du, 0, 0.12), o = f.barrel(cx, FL + dy, cz, { lying: true, height: 1.25, radius: 0.46, rotation: p.n === 'z' ? 0 : Math.PI / 2, seed: p.seed + du * 10 }).object;
        if (o) { o.updateMatrixWorld(true); furn.push(o); }
      }
    } else if (p.k === 'pier') {
      // ── the crypt (convert.js cryptRun, docs/crypt-dungeon.md): a pier of the blind arcade, its base and its capital
      // where the arches spring, on up to the cornice
      const u = p.end * 0.2, PH = (p.top || TOP) - FL;
      if (p.pal) {
        // (the palace's: a marble pilaster on a porphyry base, its capital gilt where the arches spring, a gilt astragal
        // under it; the shaft a step paler than the wall so the bays read, docs/art-critic-pass-palace.md)
        b.tinted([1.12, 1.1, 1.06], () => b.box('palace_cap', sz(p, 0.62, PH, 0.36), { at: on(p, u, FL + PH / 2, 0.18) }));
        b.tinted([0.96, 0.95, 0.94], () => b.box('palace_cap', sz(p, 0.4, PH - 0.9, 0.04), { at: on(p, u, FL + 0.45 + (PH - 0.9) / 2, 0.37) }));   // (its sunk panel)
        b.box('palace_porphyry', sz(p, 0.78, 0.5, 0.46), { at: on(p, u, FL + 0.25, 0.23) });
        b.tinted([1.25, 1.22, 1.15], () => b.box('palace_cap', sz(p, 0.82, 0.06, 0.5), { at: on(p, u, FL + 0.53, 0.25) }));
        b.box('palace_gilt', sz(p, 0.78, 0.2, 0.48), { at: on(p, u, CR_SPRING + 0.1, 0.24) });
        b.box('palace_gilt', sz(p, 0.66, 0.06, 0.42), { at: on(p, u, CR_SPRING - 0.1, 0.21) });
        b.tinted([1.2, 1.18, 1.12], () => b.box('palace_cap', sz(p, 0.86, 0.1, 0.52), { at: on(p, u, CR_SPRING + 0.25, 0.26) }));
        continue;
      }
      b.tinted([1.02, 1.0, 0.97], () => b.box('crypt_wall', sz(p, 0.6, PH, 0.34), { at: on(p, u, FL + PH / 2, 0.17) }));
      b.tinted([0.92, 0.9, 0.88], () => b.box('crypt_cap', sz(p, 0.74, 0.32, 0.42), { at: on(p, u, FL + 0.16, 0.21) }));
      b.tinted([1.18, 1.15, 1.08], () => { b.box('crypt_cap', sz(p, 0.72, 0.16, 0.44), { at: on(p, u, CR_SPRING + 0.08, 0.22) }); b.box('crypt_cap', sz(p, 0.62, 0.1, 0.38), { at: on(p, u, CR_SPRING - 0.05, 0.19) }); });
    } else if (p.k === 'cornice' || p.k === 'plinth') {
      const len = Math.hypot(p.x1 - p.x0, p.z1 - p.z0), q = { ...p, x: (p.x0 + p.x1) / 2, z: (p.z0 + p.z1) / 2 };
      if (p.pal) {
        // (the palace's: a marble cornice, a gilt fillet along it; at the foot a porphyry dado to a figure's knee, a marble
        // rail over it: the room's darkest band, so the floor's edge reads)
        if (p.k === 'cornice') {
          b.tinted([1.12, 1.1, 1.04], () => b.box('palace_cap', sz(q, len, 0.3, 0.36), { at: on(q, 0, p.y, 0.18) }));
          b.box('palace_gilt', sz(q, len, 0.05, 0.38), { at: on(q, 0, p.y - 0.17, 0.19) });
          b.tinted([1.3, 1.26, 1.18], () => b.box('palace_top', sz(q, len, 0.12, 0.58), { at: on(q, 0, p.y + 0.21, 0.0) }));
        } else {
          b.box('palace_porphyry', sz(q, len, 0.62, 0.08), { at: on(q, 0, FL + 0.31, 0.04) });
          b.tinted([1.18, 1.15, 1.08], () => b.box('palace_cap', sz(q, len, 0.07, 0.13), { at: on(q, 0, FL + 0.65, 0.065) }));
        }
        continue;
      }
      if (p.k === 'cornice') {
        b.tinted([1.05, 1.02, 0.97], () => b.box('crypt_cap', sz(q, len, 0.28, 0.32), { at: on(q, 0, p.y, 0.16) }));
        b.tinted([1.3, 1.26, 1.18], () => b.box('crypt_cap', sz(q, len, 0.04, 0.36), { at: on(q, 0, p.y + 0.15, 0.18) }));   // (its top edge lit, so the wall's line reads)
        b.tinted([1.25, 1.2, 1.1], () => b.box('crypt_top', sz(q, len, 0.12, 0.55), { at: on(q, 0, p.y + 0.21, 0.0) }));   // (the coping over the wall's top, proud of its face: round 4, "the cut tops look unfinished")
      } else {
        b.tinted([0.86, 0.84, 0.82], () => b.box('crypt_cap', sz(q, len, 0.26, 0.14), { at: on(q, 0, FL + 0.13, 0.07) }));
        b.box(cryptDamp ||= new THREE.MeshBasicMaterial({ color: '#14120e', transparent: true, opacity: 0.36, depthWrite: false }), sz(q, len, 0.4, 0.01), { at: on(q, 0, FL + 0.46, 0.012) });   // (damp rising up the wall's foot)
      }
    } else if (p.k === 'arcade') {
      // a blind arch between two piers, a depressed one (the walls stand three units: a round arch over a four-tile bay
      // would rise past the cornice): the bay's back a shade darker, the arch's voussoirs over it from the capitals, a
      // keystone at its crown
      const R = p.w / 2 - 0.05, RV = Math.min(R, (p.top || TOP) - 0.42 - CR_SPRING), N = 13, pt = (th, k) => [Math.cos(th) * (R + k), CR_SPRING + Math.sin(th) * (RV + k)];
      const WT = p.pal ? 'palace_wall' : 'crypt_wall', CT = p.pal ? 'palace_cap' : 'crypt_cap';   // (the palace's in its own stone)
      // (the palace's bay back a smooth warm plaster, round 1: its ashlar turned round the arch's head read as a barrel's end)
      b.tinted(p.pal ? [0.86, 0.78, 0.66] : [0.42, 0.36, 0.3], () => {
        b.box(p.pal ? 'palace_top' : WT, sz(p, 2 * R, CR_SPRING - FL - 0.26, 0.02), { at: on(p, 0, (CR_SPRING + FL + 0.26) / 2, 0.01) });
        b.lathe(p.pal ? 'palace_top' : WT, [{ y: 0, r: 0 }, { y: 0.001, r: R }, { y: 0.02, r: R }, { y: 0.021, r: 0 }], { segments: 20, at: on(p, 0, CR_SPRING, 0.0), rot: p.n === 'z' ? [Math.PI / 2, 0, 0] : [0, 0, -Math.PI / 2], scale: p.n === 'z' ? [1, 1, RV / R] : [RV / R, 1, 1] });
      });
      b.tinted(p.pal ? [1.2, 1.17, 1.1] : [1.52, 1.46, 1.34], () => {
        for (let k = 0; k < N; k++) {
          const t0 = (k / N) * Math.PI, t1 = ((k + 1) / N) * Math.PI, [u0, y0] = pt(t0, 0.11), [u1, y1] = pt(t1, 0.11);
          b.box(CT, sz(p, Math.hypot(u1 - u0, y1 - y0) + 0.03, 0.3, 0.4), { at: on(p, (u0 + u1) / 2, (y0 + y1) / 2, 0.2), rot: tilt(p, -Math.atan2(y1 - y0, u1 - u0)) });
        }
      });
      if (p.pal) b.box('palace_gilt', sz(p, 0.34, 0.5, 0.44), { at: on(p, 0, CR_SPRING + RV + 0.14, 0.22) });   // (its keystone gilt)
      else b.tinted([1.62, 1.55, 1.42], () => b.box('crypt_cap', sz(p, 0.36, 0.52, 0.44), { at: on(p, 0, CR_SPRING + RV + 0.14, 0.22) }));   // (the keystone)
    } else if (p.k === 'loculi') {
      // the burial shelves: two tiers of two, most sealed with a slab and a name; one open on a shroud, one on a skull
      const R = (k) => ((Math.imul(p.seed + k * 977, 0x9e3779b1) >>> 0) % 1000) / 1000;
      for (let row = 0; row < 3; row++) for (let col = 0; col < 3; col++) {   // (round 1: three across and bigger, the bay filled: two read as specks; round 2, three high in the taller bay)
        const k = row * 3 + col, u = (col - 1) * 1.0, y = FL + 0.62 + row * 0.76, open = R(k) < 0.3;
        b.tinted([1.1, 1.07, 1.0], () => b.box('crypt_cap', sz(p, 0.96, 0.1, 0.24), { at: on(p, u, y - 0.36, 0.1) }));   // (its sill)
        if (open) {
          b.box(cryptDark, sz(p, 0.86, 0.6, 0.02), { at: on(p, u, y, 0.03) });
          if (R(k + 5) < 0.5) b.tinted([1.15, 1.1, 0.98], () => b.lathe('linen', [{ y: -0.32, r: 0.02 }, { y: -0.26, r: 0.1 }, { y: 0.2, r: 0.12 }, { y: 0.3, r: 0.07 }, { y: 0.34, r: 0.0 }], { segments: 9, at: on(p, u, y - 0.16, 0.1), rot: p.n === 'z' ? [0, 0, Math.PI / 2] : [Math.PI / 2, 0, 0], scale: [1.3, 1.3, 1.3] }));   // (a shroud laid along the shelf)
          else skull(b, p, u, y - 0.14, 0.14, 0.75);
        } else {
          const askew = R(k + 11) < 0.2 ? (R(k + 13) - 0.5) * 0.5 : 0;   // (one in five cracked or askew: round 3)
          b.box(cryptDark, sz(p, 0.9, 0.62, 0.02), { at: on(p, u, y, 0.03) });   // (a thin dark joint round each slab: round 6, "bright white logs"; round 14, a wide one read as a grille)
          b.tinted([1.18 + (R(k + 7) - 0.5) * 0.14, 1.13, 1.04], () => b.box('crypt_cap', sz(p, 0.85, 0.57, 0.04), { at: on(p, u, y, 0.05 + Math.abs(askew) * 0.1), rot: tilt(p, askew) }));
          b.tinted([0.78, 0.73, 0.66], () => b.box('crypt_cap', sz(p, 0.3 + R(k + 1) * 0.16, 0.025, 0.01), { at: on(p, u, y + 0.04, 0.075) }));   // (a name cut in it, one line: round 15, three read as a louvre)
        }
      }
    } else if (p.k === 'plaque') {
      // a memorial tablet: a framed slab with lines cut in it under a little pediment, a skull and an hourglass under it
      const y = FL + 1.75;
      b.tinted([1.05, 1.02, 0.96], () => { b.box('crypt_cap', sz(p, 1.2, 0.95, 0.1), { at: on(p, 0, y, 0.06) }); b.box('crypt_cap', sz(p, 1.4, 0.12, 0.16), { at: on(p, 0, y + 0.53, 0.08) }); b.box('crypt_cap', sz(p, 1.3, 0.1, 0.14), { at: on(p, 0, y - 0.52, 0.07) }); });
      b.tinted([1.5, 1.44, 1.3], () => { b.box('crypt_cap', sz(p, 0.96, 0.72, 0.04), { at: on(p, 0, y, 0.12) }); for (const sg of [-1, 1]) b.box('crypt_cap', sz(p, 0.6, 0.1, 0.12), { at: on(p, sg * 0.27, y + 0.66, 0.08), rot: tilt(p, sg * 0.42) }); });
      b.tinted([0.8, 0.75, 0.68], () => { for (let k = 0; k < 4; k++) { const w = k === 0 ? 0.36 : 0.58 - (k % 2) * 0.14; b.box('crypt_cap', sz(p, w, 0.025, 0.01), { at: on(p, -0.29 + w / 2, y + 0.2 - k * 0.13, 0.145) }); } });   // (round 15: four lines, mid-tone and left-aligned like a text: five black slashes read as a vent)
      skull(b, p, -0.22, y - 0.78, 0.09, 1);
      b.tinted([0.9, 0.86, 0.8], () => { b.lathe('crypt_cap', [{ y: 0, r: 0.07 }, { y: 0.06, r: 0.02 }, { y: 0.12, r: 0.07 }], { segments: 8, capTop: true, at: on(p, 0.22, y - 0.86, 0.1) }); });   // (the hourglass)
    } else if (p.k === 'saint') {
      // a saint in a round-headed niche on a corbel, hands at his breast, a candle at his feet (unlit: the sconces light it)
      const y = FL + 0.7;   // (under the arch's crown: the niche's head at 2.4 over the floor)
      b.box(cryptDark, sz(p, 0.76, 1.2, 0.02), { at: on(p, 0, y + 0.7, 0.03) });
      b.lathe(cryptDark, [{ y: 0, r: 0 }, { y: 0.001, r: 0.38 }, { y: 0.02, r: 0.38 }, { y: 0.021, r: 0 }], { segments: 14, at: on(p, 0, y + 1.3, 0.03), rot: p.n === 'z' ? [Math.PI / 2, 0, 0] : [0, 0, -Math.PI / 2] });
      b.tinted([1.12, 1.08, 1.0], () => { b.box('crypt_cap', sz(p, 0.7, 0.16, 0.38), { at: on(p, 0, y + 0.02, 0.19) }); b.box('crypt_cap', sz(p, 0.5, 0.18, 0.28), { at: on(p, 0, y - 0.14, 0.14) }); });
      cryptGold ||= new THREE.MeshBasicMaterial({ color: new THREE.Color('#d4a640').multiplyScalar(0.85) });
      b.tinted([0.8, 0.7, 0.45], () => b.lathe('crypt_cap', [{ y: 0, r: 0 }, { y: 0.001, r: 0.34 }, { y: 0.02, r: 0.34 }, { y: 0.021, r: 0 }], { segments: 20, at: on(p, 0, y + 1.2, 0.035), rot: p.n === 'z' ? [Math.PI / 2, 0, 0] : [0, 0, -Math.PI / 2] }));   // (its rim, a shade darker)
      b.tinted([1.85, 1.62, 1.0], () => b.lathe('crypt_cap', [{ y: 0, r: 0 }, { y: 0.001, r: 0.3 }, { y: 0.02, r: 0.3 }, { y: 0.021, r: 0 }], { segments: 20, at: on(p, 0, y + 1.2, 0.045), rot: p.n === 'z' ? [Math.PI / 2, 0, 0] : [0, 0, -Math.PI / 2] }));   // (a halo of pale gilt stone flat on the niche's back, the head over its foot: round 10; round 12, a saturated disc behind the head read as a banana)
      b.tinted([1.28, 1.25, 1.2], () => b.lathe('crypt_cap', [{ y: 0, r: 0.24 }, { y: 0.3, r: 0.22 }, { y: 0.78, r: 0.17 }, { y: 0.98, r: 0.16 }, { y: 1.04, r: 0 }], { segments: 12, capTop: true, at: on(p, 0, y + 0.1, 0.2) }));   // (the robe a step darker, his face and hands pale: round 10)
      b.tinted([1.75, 1.72, 1.68], () => {   // (round 14: the face and hands the brightest stone in the bay)
        b.lathe('crypt_cap', [{ y: 0, r: 0.08 }, { y: 0.1, r: 0.12 }, { y: 0.22, r: 0.1 }, { y: 0.27, r: 0 }], { segments: 10, at: on(p, 0, y + 1.12, 0.22) });   // (his hooded head, bowed)
        b.box('crypt_cap', sz(p, 0.16, 0.2, 0.12), { at: on(p, 0, y + 0.72, 0.4), rot: tilt(p, 0) });   // (hands at the breast)
      });
      b.tinted([1.2, 1.15, 1.0], () => b.lathe('linen', [{ y: 0, r: 0.04 }, { y: 0.16, r: 0.036 }], { segments: 7, capTop: true, at: on(p, 0.26, y + 0.1, 0.3) }));
      b.box(tavernGlass, [0.04, 0.07, 0.04], { at: on(p, 0.26, y + 0.31, 0.3) });
    } else if (p.k === 'sconce') {
      // an iron sconce on a pier: a plate, an arm, a dish with three candles burning (the palace's gilt)
      b.tinted(p.gilt ? [1, 1, 1] : TAV_IRON, () => { const M = p.gilt ? 'palace_gilt' : 'metal'; b.box(M, sz(p, 0.2, 0.42, 0.04), { at: on(p, 0, p.y, 0.32) }); b.box(M, sz(p, 0.05, 0.05, 0.42), { at: on(p, 0, p.y - 0.12, 0.52) }); b.lathe(M, [{ y: 0, r: 0.05 }, { y: 0.03, r: 0.2 }, { y: 0.06, r: 0.21 }], { segments: 10, at: on(p, 0, p.y - 0.12, 0.72) }); });
      for (const [du, dv, h] of [[-0.1, 0, 0.22], [0.08, -0.04, 0.3], [0.02, 0.09, 0.17]]) {
        b.tinted([1.2, 1.15, 1.0], () => b.lathe('linen', [{ y: 0, r: 0.04 }, { y: h, r: 0.036 }], { segments: 7, capTop: true, at: on(p, du, p.y - 0.06, 0.72 + dv) }));
        b.box(tavernGlass, [0.065, 0.13, 0.065], { at: on(p, du, p.y - 0.06 + h + 0.08, 0.72 + dv) });
      }
    } else if (p.k === 'lightwell') {
      // a light-well: a barred grate high in the bay, the night's cold light down through it in a shaft
      b.box(cryptSky ||= new THREE.MeshBasicMaterial({ color: new THREE.Color('#6f8296'), fog: false }), sz(p, 1.0, 0.62, 0.02), { at: on(p, 0, p.y, 0.03) });   // (round 14: the opening lit cold, the bars dark against it: on black they were lost)
      b.tinted([1.5, 1.62, 1.8], () => b.box('crypt_cap', sz(p, 1.3, 0.14, 0.32), { at: on(p, 0, p.y - 0.38, 0.14) }));   // (its sill, lit cold)
      b.tinted([1.6, 1.54, 1.42], () => { b.box('crypt_cap', sz(p, 1.3, 0.14, 0.22), { at: on(p, 0, p.y + 0.38, 0.1) }); });
      b.tinted([0.06, 0.06, 0.07], () => { for (const u of [-0.36, -0.12, 0.12, 0.36]) b.box('metal', sz(p, 0.05, 0.64, 0.05), { at: on(p, u, p.y, 0.08) }); b.box('metal', sz(p, 1.0, 0.05, 0.05), { at: on(p, 0, p.y, 0.08) }); });
      // the shaft: one plane leaning from the grate into the room, 1.2 wide at the top and 1.8 on the floor, brightest at
      // the grate and gone by the floor (round 5: crossed planes read as a white sheet); the patch where it lands striped
      // with the bars' shadows, so the light has its cause
      cryptPatch ||= new THREE.MeshBasicMaterial({ color: new THREE.Color('#a9b8c8'), map: barPatch(), transparent: true, opacity: 0.42, depthWrite: false, fog: false, blending: THREE.AdditiveBlending });
      // (round 9: the shaft dropped, it read as smoke; the barred patch carries the light)
      const C0 = on(p, -1.0, FL + 0.02, 0.5), C1 = on(p, 1.0, FL + 0.02, 0.5), C2 = on(p, 1.0, FL + 0.02, 2.7), C3 = on(p, -1.0, FL + 0.02, 2.7);   // (round 14: nearer the wall, under its grate)   // (round 10: bigger, so it's seen)
      b.quad(cryptPatch, p.n === 'z' ? [C3, C2, C1, C0] : [C0, C1, C2, C3], p.n === 'z' ? [[0, 0], [1, 0], [1, 1], [0, 1]] : [[0, 1], [1, 1], [1, 0], [0, 0]]);
    } else if (p.k === 'skullniche') {
      // ── the ossuary: an arched niche heaped with skulls, three and two and one, a candle on the heap
      const y = FL + 0.55;
      b.box(cryptDark, sz(p, 1.1, 1.0, 0.02), { at: on(p, 0, y + 0.5, 0.03) });
      b.lathe(cryptDark, [{ y: 0, r: 0 }, { y: 0.001, r: 0.55 }, { y: 0.02, r: 0.55 }, { y: 0.021, r: 0 }], { segments: 14, at: on(p, 0, y + 1.0, 0.03), rot: p.n === 'z' ? [Math.PI / 2, 0, 0] : [0, 0, -Math.PI / 2] });
      b.tinted([1.12, 1.08, 1.0], () => { b.box('crypt_cap', sz(p, 1.3, 0.12, 0.34), { at: on(p, 0, y - 0.02, 0.17) }); for (const sg of [-1, 1]) b.box('crypt_cap', sz(p, 0.14, 1.1, 0.14), { at: on(p, sg * 0.62, y + 0.55, 0.07) }); });
      for (const [u, dy] of [[-0.3, 0], [0, 0], [0.3, 0], [-0.15, 0.24], [0.15, 0.24], [0, 0.48]]) skull(b, p, u, y + 0.15 + dy, 0.12, 0.3);
      b.tinted([1.2, 1.15, 1.0], () => b.lathe('linen', [{ y: 0, r: 0.04 }, { y: 0.18, r: 0.036 }], { segments: 7, capTop: true, at: on(p, 0.42, y + 0.04, 0.32) }));
      b.box(tavernGlass, [0.04, 0.08, 0.04], { at: on(p, 0.42, y + 0.28, 0.32) });
    } else if (p.k === 'boneshelf') {
      // a stone shelf lined with skulls, two long bones crossed under it
      const y = FL + 1.45;
      b.tinted([1.1, 1.06, 0.98], () => { b.box('crypt_cap', sz(p, 1.5, 0.1, 0.36), { at: on(p, 0, y, 0.18) }); for (const sg of [-1, 1]) b.box('crypt_cap', sz(p, 0.1, 0.24, 0.26), { at: on(p, sg * 0.6, y - 0.16, 0.13) }); });
      for (let k = 0; k < 5; k++) skull(b, p, -0.56 + k * 0.28, y + 0.13, 0.11, 0.2);
      b.tinted(BONE_TINT, () => { for (const sg of [-1, 1]) b.tube('linen', on(p, -0.38 * sg, y - 0.65, 0.1), on(p, 0.38 * sg, y - 0.22, 0.1), 0.045, 0.045, { segments: 6 }); });
    } else if (p.k === 'tomb' || p.k === 'greattomb') {
      // a tomb chest: a plinth, the chest with its panels, the lid, and the likeness on it, hands together, a cushion
      // under the head, a sword on one in three; the founder's in a canopy on four columns, a gable over
      const G = p.k === 'greattomb', L0 = G ? 2.9 : 2.4, W0 = G ? 1.4 : 1.15, H0 = G ? 0.95 : 0.78, base = G ? 0.32 : 0.16;
      const c = Math.cos(p.rot || 0), sn = Math.sin(p.rot || 0), at = (lx, y, lz) => [p.x + lx * c + lz * sn, y, p.z - lx * sn + lz * c], ry = [0, p.rot || 0, 0];
      const R = (k) => ((Math.imul(p.seed + k * 977, 0x9e3779b1) >>> 0) % 1000) / 1000;
      b.tinted([0.86, 0.85, 0.84], () => { b.box('crypt_cap', [L0 + 0.3, base, W0 + 0.3], { at: at(0, FL + base / 2, 0), rot: ry }); if (G) b.box('crypt_cap', [L0 + 0.7, 0.16, W0 + 0.7], { at: at(0, FL + 0.08, 0), rot: ry }); });
      b.tinted([1.32, 1.3, 1.27], () => b.box('crypt_cap', [L0, H0, W0], { at: at(0, FL + base + H0 / 2, 0), rot: ry }));
      b.tinted([1.02, 1.0, 0.98], () => { for (const sg of [-1, 1]) for (let k = 0; k < 3; k++) b.box('crypt_cap', [L0 / 3 - 0.16, H0 - 0.24, 0.02], { at: at((k - 1) * L0 / 3, FL + base + H0 / 2, sg * (W0 / 2 + 0.005)), rot: ry }); });   // (the chest's panels)
      b.tinted([0.92, 0.9, 0.88], () => b.box('crypt_cap', [L0 + 0.04, 0.15, W0 + 0.04], { at: at(0, FL + base + 0.075, 0), rot: ry }));   // (a dark band at the chest's foot: round 4)
      b.tinted([1.32, 1.26, 1.15], () => { for (const sg of [-1, 1]) { b.box('crypt_cap', [0.36, 0.42, 0.06], { at: at(0, FL + base + H0 / 2 + 0.03, sg * (W0 / 2 + 0.04)), rot: ry }); b.box('crypt_cap', [0.26, 0.14, 0.065], { at: at(0, FL + base + H0 / 2 - 0.22, sg * (W0 / 2 + 0.04)), rot: [0, p.rot || 0, 0.78] }); } });   // (proud and lighter: round 6)   // (a shield on each long side, its point below: not the treasure chest)
      b.tinted([1.38, 1.33, 1.22], () => b.box('crypt_cap', [L0 + 0.2, 0.04, W0 + 0.2], { at: at(0, FL + base + H0 + 0.13, 0), rot: ry }));   // (a lit bevel round the lid: round 9)
      b.tinted([1.2, 1.16, 1.08], () => b.box('crypt_cap', [L0 + 0.12, 0.12, W0 + 0.12], { at: at(0, FL + base + H0 + 0.06, 0), rot: ry }));
      const top = FL + base + H0 + 0.12 + (G ? 0.22 : 0.1), E = G ? 1.12 : 1;   // (round 1: the likeness raised off the lid, paler, so it reads from above)
      b.tinted([0.85, 0.8, 0.74], () => b.box('crypt_cap', [L0 * 0.86, 0.08, 0.66 * E], { at: at(0.05, top - 0.05, 0), rot: ry }));   // (the slab he lies on)
      // (round 5: one clean figure, not a heap: a head on a darker pillow, the robed body, a ridge for the folded hands, the feet)
      b.tinted([0.95, 0.9, 0.84], () => b.box('crypt_cap', [0.44 * E, 0.14, 0.6 * E], { at: at(-L0 * 0.37, top + 0.07, 0), rot: ry }));   // (a bigger, squarer pillow: round 6)
      b.tinted(G ? [2.1, 2.04, 1.92] : [1.78, 1.72, 1.62], () => {   // (round 14: the founder's paler still, under his canopy)
        b.lathe('crypt_cap', [{ y: 0, r: 0.09 }, { y: 0.1, r: 0.15 * E }, { y: 0.22, r: 0.13 * E }, { y: 0.28, r: 0 }], { segments: 12, at: at(-L0 * 0.36 + 0.06, top + 0.3, 0), rot: [0, p.rot || 0, Math.PI / 2] });   // (the head, a shade off the pillow)
        b.box('crypt_cap', [L0 * 0.6, 0.3, 0.5 * E], { at: at(0.12, top + 0.15, 0), rot: ry });                                  // (the robed body)
        b.box('crypt_cap', [0.3, 0.1, 0.22], { at: at(-0.18, top + 0.29, 0), rot: ry });                                         // (the folded hands)
        for (const sg of [-1, 1]) b.box('crypt_cap', [0.14, 0.22, 0.13], { at: at(L0 * 0.42, top + 0.13, sg * 0.12), rot: ry });   // (the feet, apart)
        if (G) { b.box('crypt_cap', [0.3, 0.22, 0.42], { at: at(L0 * 0.46, top + 0.11, 0), rot: ry }); b.box('crypt_cap', [0.16, 0.16, 0.18], { at: at(L0 * 0.46 - 0.02, top + 0.28, 0.14), rot: ry }); }   // (a lion couchant at the founder's feet: round 15)
      });
      if (!G && R(3) < 0.5) { b.tinted([1.2, 1.15, 1.0], () => b.lathe('linen', [{ y: 0, r: 0.045 }, { y: 0.2, r: 0.04 }], { segments: 7, capTop: true, at: at(L0 / 2 - 0.1, top - 0.1, W0 / 2 - 0.12) })); b.box(tavernGlass, [0.05, 0.09, 0.05], { at: at(L0 / 2 - 0.1, top + 0.17, W0 / 2 - 0.12) }); }   // (a candle on a corner of the lid, on half of them)
      if (!G && R(1) < 0.34) b.tinted([0.8, 0.8, 0.82], () => { b.box('crypt_cap', [1.3, 0.05, 0.08], { at: at(0.2, top + 0.32, 0.12), rot: ry }); b.box('crypt_cap', [0.05, 0.05, 0.3], { at: at(-0.38, top + 0.32, 0.12), rot: ry }); });   // (a sword laid on him)
      if (G) {
        // the canopy (round 17): stone that stays open, so the camera above sees him under it. Four limestone piers with
        // a plinth and a capital, a round arch on every face in the arcade's voussoirs, an entablature ring over them,
        // two ribs crossing over him to a boss; the pediment on the back, against the wall, a reredos framing him. (A lid
        // and lead roof hid him whole, rounds 2-15; four bare posts and beams read as a timber pergola, round 16)
        const cx = L0 / 2 + 0.25, cz = W0 / 2 + 0.3, SY = FL + 2.05, RV = 0.62, EY = SY + RV + 0.22;   // (round 18: the arches sprung higher, the front open over him)
        const STONE = [1.3, 1.32, 1.38];   // (round 18: the walls' cool pale limestone: warmer, it read as sandstone)
        b.tinted(STONE, () => {
          for (const sx of [-1, 1]) for (const sz2 of [-1, 1]) {
            b.box('crypt_cap', [0.36, SY - FL, 0.36], { at: at(sx * cx, (SY + FL) / 2, sz2 * cz), rot: ry });
            b.box('crypt_cap', [0.48, 0.2, 0.48], { at: at(sx * cx, FL + 0.1, sz2 * cz), rot: ry });
            b.box('crypt_cap', [0.48, 0.16, 0.48], { at: at(sx * cx, SY - 0.02, sz2 * cz), rot: ry });
            b.box('crypt_cap', [0.36, EY - SY, 0.36], { at: at(sx * cx, (SY + EY) / 2, sz2 * cz), rot: ry });   // (the pier on up to the entablature, the arch's haunch)
          }
          // the entablature ring: a fascia and a projecting cornice
          for (const sg of [-1, 1]) {
            b.box('crypt_cap', [2 * cx + 0.42, sg > 0 ? 0.16 : 0.26, 0.36], { at: at(0, EY + (sg > 0 ? 0.18 : 0.13), sg * cz), rot: ry });   // (the front beam slimmer) b.box('crypt_cap', [0.36, 0.26, 2 * cz + 0.42], { at: at(sg * cx, EY + 0.13, 0), rot: ry });
          }
        });
        b.tinted([1.55, 1.52, 1.46], () => { for (const sg of [-1, 1]) { b.box('crypt_cap', [2 * cx + 0.64, 0.1, 0.5], { at: at(0, EY + 0.31, sg * cz), rot: ry }); b.box('crypt_cap', [0.5, 0.1, 2 * cz + 0.64], { at: at(sg * cx, EY + 0.31, 0), rot: ry }); } });   // (the cornice, the palest line)
        // an arch on every face, its voussoirs from cap to cap, the keystone at the crown, the spandrels filled
        const arch = (span, place) => { const R = span / 2 - 0.18, N = 11, pt = (th) => [Math.cos(th) * (R + 0.1), SY + Math.sin(th) * (RV + 0.1)];
          for (let k = 0; k < N; k++) { const t0 = (k / N) * Math.PI, t1 = ((k + 1) / N) * Math.PI, [u0, y0] = pt(t0), [u1, y1] = pt(t1); place((u0 + u1) / 2, (y0 + y1) / 2, Math.hypot(u1 - u0, y1 - y0) + 0.03, -Math.atan2(y1 - y0, u1 - u0)); }
          return R; };
        b.tinted([1.02, 1.02, 1.04], () => {   // (round 18: the voussoirs a step under the piers, so the round arches read)
          const Rf = arch(2 * cx, (u, y, len, a) => { for (const sg of [-1, 1]) b.box('crypt_cap', [len, 0.22, 0.3], { at: at(u, y, sg * cz), rot: [0, p.rot || 0, a] }); });
          const Rs = arch(2 * cz, (u, y, len, a) => { for (const sg of [-1, 1]) b.box('crypt_cap', [0.3, 0.22, len], { at: at(sg * cx, y, u), rot: [-a, p.rot || 0, 0] }); });
          for (const sg of [-1, 1]) { b.box('crypt_cap', [0.3, 0.4, 0.34], { at: at(0, SY + RV + 0.12, sg * cz), rot: ry }); b.box('crypt_cap', [0.34, 0.4, 0.3], { at: at(sg * cx, SY + RV + 0.12, 0), rot: ry }); }   // (the keystones)
          void Rf; void Rs;
        });
        b.tinted([1.18, 1.16, 1.12], () => {   // (the spandrels, a step under the arch's ring)
          for (const sg of [-1, 1]) for (const sx of [-1, 1]) { if (sg < 0) b.box('crypt_cap', [cx * 0.42, (EY - SY) * 0.55, 0.2], { at: at(sx * cx * 0.78, EY - (EY - SY) * 0.27, sg * cz), rot: ry });   // (no spandrels on the face to the camera: they hid him)
 b.box('crypt_cap', [0.2, (EY - SY) * 0.55, cz * 0.42], { at: at(sg * cx, EY - (EY - SY) * 0.27, sx * cz * 0.78), rot: ry }); }
        });
        // the ribs crossing over him to a boss: thin, so he's seen between them
        b.tinted([1.4, 1.38, 1.32], () => { const d = Math.hypot(2 * cx, 2 * cz), a = Math.atan2(2 * cz, 2 * cx); for (const sg of [-1, 1]) b.box('crypt_cap', [d, 0.12, 0.14], { at: at(0, EY + 0.08, 0), rot: [0, (p.rot || 0) + sg * a, 0] }); });
        cryptBrass ||= new THREE.MeshBasicMaterial({ color: new THREE.Color('#a8853f') });
        b.lathe(cryptBrass, [{ y: 0, r: 0.16 }, { y: 0.1, r: 0.18 }, { y: 0.18, r: 0 }], { segments: 10, at: at(0, EY + 0.12, 0) });   // (the boss, gilt)
        // the pediment on the back, against the wall: a reredos over his head, its tympanum pale, the family's fleece in it
        const yb = EY + 0.36, ya = yb + 1.0, zb = -cz - 0.1;
        b.tinted([1.42, 1.4, 1.34], () => { b.poly('crypt_top', [at(-cx - 0.3, yb, zb), at(cx + 0.3, yb, zb), at(0, ya, zb)], { uAxis: [1, 0, 0], vAxis: [0, 1, 0] }); });
        b.tinted([1.6, 1.56, 1.48], () => { for (const sg of [-1, 1]) b.box('crypt_cap', [Math.hypot(cx + 0.3, ya - yb) + 0.1, 0.12, 0.18], { at: at(sg * (cx + 0.3) / 2, (yb + ya) / 2 + 0.04, zb + 0.06), rot: [0, p.rot || 0, -sg * Math.atan2(ya - yb, cx + 0.3)] }); });
        b.lathe('crypt_cap', [{ y: 0, r: 0.12 }, { y: 0.18, r: 0.16 }, { y: 0.34, r: 0.0 }], { segments: 9, at: at(0, ya, zb + 0.04) });   // (the finial on its apex)
        cryptGold ||= new THREE.MeshBasicMaterial({ color: new THREE.Color('#d4a640').multiplyScalar(0.85) });
        b.box(cryptGold, [0.5, 0.2, 0.04], { at: at(0, yb + 0.3, zb + 0.06), rot: ry }); b.box(cryptGold, [0.04, 0.2, 0.04], { at: at(0, yb + 0.46, zb + 0.06), rot: ry });   // (the fleece hung in it)
        // his cushion red and his sword brass, so the likeness reads from above
        cryptOx ||= new THREE.MeshBasicMaterial({ color: new THREE.Color('#6e1e20') });
        b.box(cryptOx, [0.5 * E, 0.15, 0.66 * E], { at: at(-L0 * 0.37, top + 0.075, 0), rot: ry });
        b.box(cryptBrass, [1.4, 0.06, 0.09], { at: at(0.22, top + 0.33, 0.2), rot: ry }); b.box(cryptBrass, [0.06, 0.06, 0.34], { at: at(-0.42, top + 0.33, 0.2), rot: ry });
      }
    } else if (p.k === 'mourner') {
      // a stone mourner on a plinth: the robe flaring to the ground, narrow shoulders, a head on its neck under the hood's
      // lip, bowed; hands folded at the breast (round 7: a cone read as a stalagmite)
      b.tinted([0.98, 0.95, 0.9], () => { b.box('crypt_cap', [0.8, 0.5, 0.8], { at: [p.x, FL + 0.25, p.z] }); b.box('crypt_cap', [0.9, 0.15, 0.9], { at: [p.x, FL + 0.08, p.z] }); });
      b.tinted([0.5, 0.48, 0.45], () => b.box('crypt_cap', [0.84, 0.05, 0.84], { at: [p.x, FL + 0.505, p.z] }));   // (a darker top edge to the plinth)
      b.tinted([1.34, 1.32, 1.28], () => b.lathe('crypt_cap', [{ y: 0, r: 0.36 }, { y: 0.35, r: 0.28 }, { y: 0.95, r: 0.19 }, { y: 1.12, r: 0.15 }, { y: 1.16, r: 0.08 }, { y: 1.18, r: 0 }], { segments: 14, capTop: true, at: [p.x, FL + 0.5, p.z] }));   // (round 8: mid limestone, a step under the canopy; round 10, the robe darker, face and hands pale)
      b.tinted([1.7, 1.68, 1.64], () => {
        b.lathe('crypt_cap', [{ y: 0, r: 0.06 }, { y: 0.06, r: 0.07 }], { segments: 8, at: [p.x, FL + 1.66, p.z + 0.03] });                         // (the neck)
        b.lathe('crypt_cap', [{ y: 0, r: 0.1 }, { y: 0.08, r: 0.15 }, { y: 0.2, r: 0.14 }, { y: 0.3, r: 0 }], { segments: 12, at: [p.x, FL + 1.72, p.z + 0.07], rot: [0.4, 0, 0] });   // (the head, bowed)
        b.lathe('crypt_cap', [{ y: 0, r: 0.2 }, { y: 0.04, r: 0.21 }, { y: 0.24, r: 0.17 }, { y: 0.36, r: 0 }], { segments: 12, at: [p.x, FL + 1.7, p.z - 0.02], rot: [0.4, 0, 0] });   // (the hood, its lip over the face)
        b.box('crypt_cap', [0.42, 0.2, 0.22], { at: [p.x, FL + 1.32, p.z + 0.24] });   // (the sleeves and hands, folded: round 14, a pawn without them)
      });
      b.tinted([0.52, 0.47, 0.4], () => b.box('crypt_cap', [0.22, 0.2, 0.04], { at: [p.x, FL + 1.8, p.z + 0.17], rot: [0.4, 0, 0] }));   // (the hood's dark inside, round the face)
    } else if (p.k === 'hatchment') {
      // the family's arms in a diamond hatchment, 1.4 across: a black field, a gilt rim, a golden fleece filling it (round 5)
      cryptGold ||= new THREE.MeshBasicMaterial({ color: new THREE.Color('#d4a640').multiplyScalar(0.85) });   // (gold that reads in the dark: round 6)
      b.tinted([1.3, 1.25, 1.14], () => b.box('crypt_cap', sz(p, 1.12, 1.12, 0.04), { at: on(p, 0, p.y, 0.04), rot: tilt(p, Math.PI / 4) }));   // (a pale stone frame: round 9)
      b.box(cryptGold, sz(p, 0.98, 0.98, 0.05), { at: on(p, 0, p.y, 0.06), rot: tilt(p, Math.PI / 4) });
      cryptOx ||= new THREE.MeshBasicMaterial({ color: new THREE.Color('#6e1e20') });   // (an oxblood field: a black one in a gold rim read as a hazard sign, round 7)
      b.box(cryptOx, sz(p, 0.92, 0.92, 0.02), { at: on(p, 0, p.y, 0.095), rot: tilt(p, Math.PI / 4) });
      b.box(cryptGold, sz(p, 0.6, 0.26, 0.03), { at: on(p, 0, p.y - 0.02, 0.11) });                   // (the fleece's body, hung by the middle)
      b.box(cryptGold, sz(p, 0.18, 0.16, 0.03), { at: on(p, 0.34, p.y + 0.02, 0.11), rot: tilt(p, -0.4) });   // (its head, hanging)
      b.box(cryptGold, sz(p, 0.05, 0.3, 0.03), { at: on(p, 0, p.y + 0.24, 0.11) });                   // (the ring's band)
      for (const du of [-0.22, -0.12, 0.1, 0.2]) b.box(cryptGold, sz(p, 0.05, 0.18, 0.03), { at: on(p, du, p.y - 0.22, 0.11) });   // (its legs)
    } else if (p.k === 'ledger') {
      // a ledger stone let into the floor, one unit by two along the room: lighter than the flags, a border cut round it,
      // a small brass cross at its head, the lines of a name (round 5)
      const c = Math.cos(p.rot || 0), sn = Math.sin(p.rot || 0), at = (lx, lz) => [p.x + lx * c + lz * sn, FL + 0.022, p.z - lx * sn + lz * c], ry = [0, p.rot || 0, 0];
      b.tinted([1.3, 1.24, 1.13], () => b.box('crypt_cap', [2.0, 0.04, 1.0], { at: at(0, 0), rot: ry }));   // (round 6: lighter, raised a little so its edge catches; round 9 a touch nearer the flags)
      b.tinted([0.66, 0.62, 0.56], () => { for (const sg of [-1, 1]) { b.box('crypt_cap', [1.86, 0.045, 0.06], { at: at(0, sg * 0.42), rot: ry }); b.box('crypt_cap', [0.06, 0.045, 0.9], { at: at(sg * 0.92, 0), rot: ry }); } });   // (round 14: a narrow border a step under the floor, not near-black: a wide dark one read as a trapdoor)
      b.tinted([0.92, 0.88, 0.8], () => { for (const [lx, w] of [[0.3, 0.6], [0.46, 0.5], [0.62, 0.56]]) b.box('crypt_cap', [0.025, 0.045, w], { at: at(lx, 0), rot: ry }); });   // (the name and dates cut under the cross)
      cryptBrass ||= new THREE.MeshBasicMaterial({ color: new THREE.Color('#a8853f') }); b.box(cryptBrass, [0.95, 0.05, 0.08], { at: at(-0.4, 0), rot: ry }); b.box(cryptBrass, [0.08, 0.05, 0.6], { at: at(-0.6, 0), rot: ry });   // (round 16: the reliquary's brass, the arm wider: lit metal read as dark scratches)   // (round 14: an upright Latin cross at the head, the stem half the slab, the arm a third down)   // (round 13: dull brass, no glow: three or four lit crosses a room read as pickups)   // (round 11: the arm half the shaft, a third down: short and high it read as a sword's hilt)   // (a long thin brass cross, softly self-lit: round 7, a gold blob read as dropped loot; round 10, unseen at play size)
    } else if (p.k === 'dockedge' || p.k === 'dockrail') {
      // ── a wharf (docs/docks-dungeon.md): a deck's edge, its fascia board down toward the water, the waterline dark and
      // slimed; along a back edge a rail on its piles, two timbers at a man's waist and his knee
      const len = Math.hypot(p.x1 - p.x0, p.z1 - p.z0), q = { n: p.n, x: (p.x0 + p.x1) / 2, z: (p.z0 + p.z1) / 2 }, o = p.out;
      if (p.k === 'dockedge') {
        b.tinted(DOCK_WOOD_DARK, () => b.box('furniture_wood', sz(q, len, 0.3, 0.1), { at: on(q, 0, FL - 0.13, o * 0.05) }));
        b.tinted([0.74, 0.64, 0.52], () => b.box('furniture_wood', sz(q, len, 0.08, 0.2), { at: on(q, 0, FL + 0.03, -o * 0.08) }));   // (the edge beam along the deck's lip: round 4)
        b.tinted([0.42, 0.5, 0.36], () => b.box('furniture_wood', sz(q, len, 0.07, 0.12), { at: on(q, 0, DOCK_WL + 0.02, o * 0.04) }));   // (the weed at the waterline)
      } else b.tinted(DOCK_WOOD, () => { for (const y of [FL + 0.95, FL + 0.5]) b.box('furniture_wood', sz(q, len + 0.1, 0.1, 0.1), { at: on(q, 0, y, o * 0.12) }); });
    } else if (p.k === 'wtrunk' || p.k === 'wsnag') {
      // ── the greenwood (convert.js woodDress; docs/greenwood-dungeon.md) ───────────────────────────────────────────────
      // a trunk: tall and straight, or an old twisted oak swathed in moss; its bole in sections, each leaning on from the
      // last, moss at its foot (all of an oak's), the bark going into the gloom toward its top (the canopy is out of the
      // frame: the trunks rise into the green dark); buttress roots, and roots down the bank toward the glade (`to`). A
      // snag: a broken trunk where a tall one would hide a fight, its top splintered
      const R = woodRnd(p.seed), oak = p.kind === 'oak', snag = p.k === 'wsnag', H = p.h, r = p.r, y0 = p.y, far = (p.far || 0) > 4.2 ? 1.0 : 1.35;   // (round 1: the trunks read as black posts; lighter, the moss green)
      const n = snag ? 2 : oak ? 4 : 5; let px = p.x, pz = p.z, py = y0 - 0.3, rad = r * (oak ? 1.18 : 1.06), dx = p.lean || 0, dz = (R(1) - 0.5) * (oak ? 0.4 : 0.06);
      for (let k = 0; k < n; k++) {
        const fr = (k + 1) / n, ny = y0 + H * fr, step = (H / n) * (oak ? 1 : 0.35), nx = px + dx * step, nz = pz + dz * step, r1 = r * (oak ? 1 - 0.36 * fr : 1 - 0.3 * fr);
        const moss = p.alder ? k === 0 : snag || (oak ? k < 2 || R(k + 20) < 0.4 : k < Math.ceil(n / 2)), g = snag ? 1 : 1 - 0.62 * Math.max(0, fr - 0.3) / 0.7;   // (the bark into the gloom, toward its top; an alder's, v1.167, grey and smooth, moss only at its foot)
        b.tinted(moss ? [1.12 * g * far, 1.3 * g * far, 1.0 * g * far] : p.alder ? [0.92 * g * far, 0.9 * g * far, 0.86 * g * far] : [0.86 * g * far, 0.84 * g * far, 0.76 * g * far], () => b.tube(moss ? 'wood_mossbark' : 'bark', [px, py, pz], [nx, ny, nz], rad, r1, { segments: oak ? 9 : 7 }));
        px = nx; pz = nz; py = ny; rad = r1;
        if (oak) { dx += (R(k + 3) - 0.5) * 0.3; dz += (R(k + 7) - 0.5) * 0.3; }   // (round 1: a twist, not a wander: at 0.7 a bole walked three units off its roots)
      }
      if (snag) b.tinted([0.5, 0.46, 0.4], () => { for (let k = 0; k < 4; k++) { const a = (k / 4) * 6.28 + R(k + 30), hh = 0.3 + R(k + 34) * 0.6; b.lathe('bark', [{ y: 0, r: rad * 0.45 }, { y: hh, r: 0 }], { segments: 5, at: [px + Math.cos(a) * rad * 0.45, py, pz + Math.sin(a) * rad * 0.45] }); } });   // (its top splintered)
      else if (oak) b.tinted([0.62 * far, 0.72 * far, 0.56 * far], () => {   // (an oak's great limbs, out and up into the dark, moss along them)
        for (let k = 0; k < 3; k++) { const a = (k / 3) * 6.28 + R(k + 40) * 1.5, L = 2.2 + R(k + 44) * 1.8; b.tube('wood_mossbark', [px, py - 0.4, pz], [px + Math.cos(a) * L, py + 0.8 + R(k + 48) * 1.6, pz + Math.sin(a) * L], rad * 0.7, rad * 0.18, { segments: 6 }); }
      });
      // buttress roots, swathed in moss
      b.tinted([0.92 * far, 1.0 * far, 0.84 * far], () => { const m = oak ? 6 : 4; for (let k = 0; k < m; k++) { const a = (k / m) * 6.28 + R(k + 50) * 0.8, o = r * (oak ? 2.7 : 2.0) * (0.8 + R(k + 54) * 0.4);
        b.tube('wood_mossbark', [p.x + Math.cos(a) * r * 0.45, y0 + r * (oak ? 1.0 : 0.7), p.z + Math.sin(a) * r * 0.45], [p.x + Math.cos(a) * o, y0 - 0.08, p.z + Math.sin(a) * o], r * 0.4, r * 0.08, { segments: 6 }); } });
      // roots down the bank toward the glade, over its lip and onto the floor's edge
      if (p.to) b.tinted([0.82, 0.86, 0.72], () => { const [ux, uz, t] = p.to, m = oak ? 3 : 2; for (let k = 0; k < m; k++) {
        const sp = (k - (m - 1) / 2) * 0.45 + (R(k + 60) - 0.5) * 0.2, cx = ux * Math.cos(sp) - uz * Math.sin(sp), cz = ux * Math.sin(sp) + uz * Math.cos(sp), L = t + 0.25;
        const A = [p.x + cx * r * 0.8, y0 + 0.4, p.z + cz * r * 0.8], B = [p.x + cx * L * 0.55, y0 + 0.22, p.z + cz * L * 0.55], C = [p.x + cx * (L + 0.7), 1.02, p.z + cz * (L + 0.7)];   // (round 10: over the lip and spreading onto the glade's edge)
        b.tube('wood_mossbark', A, B, r * 0.24, r * 0.15, { segments: 5 }); b.tube('bark', B, C, r * 0.15, 0.05, { segments: 5 });
      } });
    } else if (p.k === 'wbank') {
      // a root-bank along a glade's lip (round 10): a long low heap of moss over the roots, a root or two breaking out of it
      const R = woodRnd(p.seed), rot = [0, p.rot || 0, 0], hh = p.h, L = 1.2 + R(1) * 0.6, lump = (i, j, a) => 1 + 0.14 * Math.sin(a * 3 + R(2) * 6);
      b.tinted([0.86, 0.94, 0.76], () => b.lathe('wood_moss', [{ y: 0, r: 1 }, { y: hh * 0.5, r: 0.82 }, { y: hh * 0.9, r: 0.4 }, { y: hh, r: 0 }], { segments: 8, at: [p.x, p.y - 0.06, p.z], rot, scale: [L, 1, 0.7], radiusFn: lump }));
      b.tinted([0.72, 0.62, 0.46], () => { for (let k = 0; k < 2; k++) { const a = (p.rot || 0) + (R(k + 3) - 0.5) * 1.2, c = Math.cos(a), sn = Math.sin(a); b.tube('bark', [p.x - c * L * 0.8, p.y + hh * 0.3, p.z + sn * L * 0.8], [p.x + c * L * 0.9, p.y - 0.1, p.z - sn * L * 0.9], 0.11, 0.05, { segments: 5 }); } });
    } else if (p.k === 'wboulder') {
      // a boulder swathed in moss (forest-1's foreground): grey rock, lumpy, half sunk, a thick cap of moss over its top
      const R = woodRnd(p.seed), S = p.s, rot = [0, R(2) * 6.28, 0], sc = [1 + R(4) * 0.4, 0.75 + R(5) * 0.3, 0.9 + R(6) * 0.2], lump = (i, j, a) => 1 + 0.16 * Math.sin(a * 3 + R(7) * 6) + 0.08 * Math.sin(a * 5 + i);
      b.tinted([1.05, 1.12, 1.0], () => b.lathe('cliff', [{ y: 0, r: 0.5 * S }, { y: 0.22 * S, r: 0.56 * S }, { y: 0.45 * S, r: 0.46 * S }, { y: 0.6 * S, r: 0.2 * S }, { y: 0.63 * S, r: 0 }], { segments: 8, at: [p.x, p.y - 0.12, p.z], rot, scale: sc, radiusFn: lump }));
      b.tinted([1.05, 1.18, 0.9], () => b.lathe('wood_moss', [{ y: 0, r: 0.58 * S }, { y: 0.14 * S, r: 0.5 * S }, { y: 0.26 * S, r: 0.26 * S }, { y: 0.3 * S, r: 0 }], { segments: 8, at: [p.x, p.y - 0.12 + 0.34 * S * sc[1], p.z], rot, scale: sc, radiusFn: lump }));
    } else if (p.k === 'wroots') {
      // a root-mound where a trunk would stand in front of a fight: roots arching over the bank, a hump of moss
      const R = woodRnd(p.seed);
      b.tinted([0.9, 1.0, 0.82], () => b.lathe('wood_moss', [{ y: 0, r: 0.95 }, { y: 0.22, r: 0.8 }, { y: 0.38, r: 0.45 }, { y: 0.44, r: 0 }], { segments: 9, at: [p.x, p.y - 0.04, p.z] }));
      b.tinted([0.66, 0.6, 0.5], () => { const [ux, uz, t] = p.to || [1, 0, 1.5]; for (let k = 0; k < 3; k++) { const sp = (k - 1) * 0.6 + (R(k) - 0.5) * 0.3, cx = ux * Math.cos(sp) - uz * Math.sin(sp), cz = ux * Math.sin(sp) + uz * Math.cos(sp);
        b.tube('bark', [p.x - cx * 0.6, p.y + 0.1, p.z - cz * 0.6], [p.x + cx * 0.4, p.y + 0.32, p.z + cz * 0.4], 0.13, 0.11, { segments: 5 }); b.tube('bark', [p.x + cx * 0.4, p.y + 0.32, p.z + cz * 0.4], [p.x + cx * (t + 0.2), 1.02, p.z + cz * (t + 0.2)], 0.11, 0.04, { segments: 5 }); } });
    } else if (p.k === 'wfern') {
      // a fern: fronds out from its crown, arching up and over, each a strip of three (both faces: seen from above)
      const R = woodRnd(p.seed), S = p.s, n = 7 + Math.floor(R(1) * 3), c = R(2);
      b.tinted([0.62 + c * 0.2, 0.86 + c * 0.1, 0.44], () => { for (let k = 0; k < n; k++) {
        const a = (k / n) * 6.283 + R(k + 3) * 0.6, L = S * (0.55 + R(k + 5) * 0.35), up = S * (0.32 + R(k + 9) * 0.2), wv = 0.1 * S, ca = Math.cos(a), sa = Math.sin(a), qx = -sa, qz = ca;
        const pts = [[0, 0.03], [0.35, up * 0.9], [0.7, up], [1.0, up * 0.5]].map(([t, h]) => [p.x + ca * L * t, p.y + h, p.z + sa * L * t]), Wf = [wv * 0.5, wv * 1.1, wv * 0.8, 0.012];
        for (let q = 0; q < 3; q++) { const A = pts[q], B = pts[q + 1], wa = Wf[q], wb = Wf[q + 1];
          const Q = [[A[0] - qx * wa, A[1], A[2] - qz * wa], [A[0] + qx * wa, A[1], A[2] + qz * wa], [B[0] + qx * wb, B[1], B[2] + qz * wb], [B[0] - qx * wb, B[1], B[2] - qz * wb]];
          b.quad('leaves', Q, [[0, 0], [1, 0], [1, 1], [0, 1]]); b.quad('leaves', [Q[1], Q[0], Q[3], Q[2]], [[1, 0], [0, 0], [0, 1], [1, 1]]); }
      } });
    } else if (p.k === 'woodmist') {
      // the wood's mist: a sheet a little over the ground, clear over the glades and thick from five units out (its alpha
      // by each tile's distance from a glade: convert.js woodDress), run far past the level; a second, higher and further
      // out, so the trunks go into it in layers
      const PD = 40, W = p.W, D = p.D, GW = W + 2 * PD, GD = D + 2 * PD;
      for (const [y, from, top, col, edge] of [[p.y, 1.2, 0.42, '#3c4430', false], [p.y + 2.4, 4, 0.34, '#424a34', false], [p.y + 0.3, 99, 0, '#14170c', true]]) {   // (round 6: where the wood's ground stops, a dark sheet of its own: a pale one there lay over the frame's foot as a fog bank; dark, the wood's foot goes into shadow as forest-2's does)   // (round 1: a pale sheet read as snow; the wood's own dark green, the backdrop's)
        const c = document.createElement('canvas'); c.width = GW; c.height = GD;
        const g2 = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d')), img = g2.createImageData(GW, GD);
        for (let j = 0; j < GD; j++) for (let i = 0; i < GW; i++) { const li = i - PD, lj = j - PD, inl = li >= 0 && lj >= 0 && li < W && lj < D, d = (inl ? +p.rows[lj][li] : 9) * 1.2, a = edge ? (inl ? (+p.fade[lj][li] / 9) * 0.96 : 0.96) : inl ? Math.max(0, Math.min(1, (d - from) / 5)) * top * (1 - +p.fade[lj][li] / 9) : 0   /* (past the level's edge, thicker to near opaque: the edge melts into the backdrop) */, o = (j * GW + i) * 4; img.data[o] = img.data[o + 1] = img.data[o + 2] = Math.round(255 * a); img.data[o + 3] = 255; }
        g2.putImageData(img, 0, 0); const tex = new THREE.CanvasTexture(c); tex.magFilter = tex.minFilter = THREE.LinearFilter;
        const mat = new THREE.MeshBasicMaterial({ color: col, alphaMap: tex, transparent: true, depthWrite: false }); own.push(mat, tex); WOOD_UNLIT.add(mat);
        const mist = new THREE.Mesh(new THREE.PlaneGeometry(GW, GD), mat); mist.rotation.x = -Math.PI / 2; mist.position.set(W / 2, y, D / 2); mist.updateMatrixWorld(true); furn.push(mist);
      }
    } else if (p.k === 'wshaft') {
      // a shaft of light down through the canopy: a broad soft beam and two thin ones beside it, slanting from the screen's
      // top left, turned broadside to the camera (it never moves); a pale green pool where it lands; motes in it (convert.js)
      // (round 10: one soft beam and a faint thin one, each its own width and slant (p.tilt, p.side), the light in its pool)
      woodShaftMat ||= (() => { const m = new THREE.MeshBasicMaterial({ color: new THREE.Color('#eef0c8').multiplyScalar(0.17), alphaMap: woodShaftTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }); WOOD_UNLIT.add(m); return m; })();
      woodPoolMat ||= (() => { const m = new THREE.MeshBasicMaterial({ color: new THREE.Color('#f0eabc').multiplyScalar(0.3), alphaMap: woodPoolTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }); WOOD_UNLIT.add(m); return m; })();
      const R = woodRnd(p.seed), H = 11, CD = [-0.612, -0.5, -0.612];
      const T = p.tilt ?? 0.28, sd = p.side ?? 1;
      for (const [off, wk, hk] of [[0, 1, 1], [0.9 * sd, 0.3, 0.75 + R(2) * 0.25]]) {
        const w = p.w * wk, bx = p.x + off * p.w * 0.7, bz = p.z - off * p.w * 0.7, top = [bx - T * H * hk * sd, p.y + H * hk, bz + T * H * hk * sd], bot = [bx, p.y + 0.02, bz];
        const ax = [top[0] - bot[0], top[1] - bot[1], top[2] - bot[2]], al = Math.hypot(...ax); ax[0] /= al; ax[1] /= al; ax[2] /= al;
        let sx = ax[1] * CD[2] - ax[2] * CD[1], sy = ax[2] * CD[0] - ax[0] * CD[2], szz = ax[0] * CD[1] - ax[1] * CD[0]; const sl = Math.hypot(sx, sy, szz); sx /= sl; sy /= sl; szz /= sl;
        const wb = w * 0.75, wt = w * 0.5;
        b.quad(woodShaftMat, [[bot[0] - sx * wb, bot[1] - sy * wb, bot[2] - szz * wb], [bot[0] + sx * wb, bot[1] + sy * wb, bot[2] + szz * wb], [top[0] + sx * wt, top[1] + sy * wt, top[2] + szz * wt], [top[0] - sx * wt, top[1] - sy * wt, top[2] - szz * wt]], [[0, 0], [1, 0], [1, 1], [0, 1]]);
      }
      const pr = p.w * 1.5; b.quad(woodPoolMat, [[p.x - pr, p.y + 0.03, p.z - pr * 0.75], [p.x - pr, p.y + 0.03, p.z + pr * 0.75], [p.x + pr, p.y + 0.03, p.z + pr * 0.75], [p.x + pr, p.y + 0.03, p.z - pr * 0.75]], [[0, 0], [0, 1], [1, 1], [1, 0]]);
    } else if (p.k === 'waylamp') {
      // a waymark of the Tithe Road: a squared stone post, a bronze arm off its head, the lamp hung from it lit
      // (`low`, v1.167: a stair's lamps either side of its way down, the post cut to knee height and the lamp on it: at a
      // man's height the one before the way down stood between the camera and the room, Hollin Ford's Barn Doors)
      const y0 = p.y, L = p.low ? 1.0 : 0, y = y0 - L;
      b.tinted([0.95, 0.95, 0.92], () => { b.box('wood_ashlar', [0.36, 1.9 - L, 0.36], { at: [p.x, y0 + (1.9 - L) / 2, p.z] }); b.box('wood_ashlar', [0.5, 0.16, 0.5], { at: [p.x, y + 1.95, p.z] }); b.box('wood_ashlar', [0.56, 0.22, 0.56], { at: [p.x, y0 + 0.11, p.z] }); });
      b.tinted([1, 1, 1], () => { b.box('wood_verdigris', [0.07, 0.07, 0.6], { at: [p.x, y + 1.82, p.z + 0.36] }); b.box('wood_verdigris', [0.26, 0.04, 0.26], { at: [p.x, y + 1.6, p.z + 0.6] }); b.box('wood_verdigris', [0.28, 0.05, 0.28], { at: [p.x, y + 1.24, p.z + 0.6] }); for (const [ex, ez] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.box('wood_verdigris', [0.03, 0.36, 0.03], { at: [p.x + ex * 0.11, y + 1.42, p.z + 0.6 + ez * 0.11] }); b.box('wood_verdigris', [0.02, 0.2, 0.02], { at: [p.x, y + 1.72, p.z + 0.6] }); });
      b.box(tavernGlass, [0.18, 0.3, 0.18], { at: [p.x, y + 1.42, p.z + 0.6] });
      dockHalo ||= LIGHT ? lampHalo() : (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g2 = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d')), gr = g2.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,190,120,0.55)'); gr.addColorStop(0.35, 'rgba(255,170,90,0.18)'); gr.addColorStop(1, 'rgba(255,160,80,0)'); g2.fillStyle = gr; g2.fillRect(0, 0, 64, 64); return new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }); })();
      { const hs = new THREE.Sprite(dockHalo); hs.position.set(p.x, y + 1.42, p.z + 0.6); hs.scale.setScalar(1.6); loose.push(hs); }
    } else if (p.k === 'bplate' || p.k === 'bwpost' || p.k === 'bslit' || p.k === 'haybay' || p.k === 'sheafstack' || p.k === 'toolrack') {
      // ── the tithe barn's back walls (v1.167, convert.js barnRun; docs/greenwood-plan.md §4a) ──────────────────────────
      const R = woodRnd(p.seed || 7);
      if (p.k === 'bplate') {
        // the wall plate along the top, and off it every two units a rafter's foot rising into the room and up into the
        // roof's dark (the roof itself out of the frame: the rafters going black toward their tops), a dark board behind
        const len = Math.hypot(p.x1 - p.x0, p.z1 - p.z0), q = { ...p, x: (p.x0 + p.x1) / 2, z: (p.z0 + p.z1) / 2 };
        b.tinted(OAK, () => b.box('furniture_wood', sz(q, len, 0.34, 0.3), { at: on(q, 0, p.y, 0.15) }));
        b.tinted(OAK_LIT, () => b.box('furniture_wood', sz(q, len, 0.04, 0.32), { at: on(q, 0, p.y + 0.19, 0.16) }));
        b.tinted([0.2, 0.15, 0.11], () => b.box('barn_wall', sz(q, len, 0.05, 2.4), { at: on(q, 0, p.y + 1.35, 1.1), rot: p.n === 'z' ? [-0.86, 0, 0] : [0, 0, 0.86] }));   // (the roof's underside, going up into the dark)
        const n = Math.max(1, Math.floor(len / 2));
        for (let k = 0; k <= n; k++) {
          const u = -len / 2 + (k * len) / n;
          b.tinted([0.42, 0.32, 0.24], () => b.box('furniture_wood', sz(q, 0.2, 0.24, 2.6), { at: on(q, u, p.y + 1.15, 1.0), rot: p.n === 'z' ? [-0.86, 0, 0] : [0, 0, 0.86] }));
        }
      } else if (p.k === 'bwpost') {
        // an oak post up the wall to the plate, a stone pad under it, knee braces up to the plate either side
        const u = p.end * 0.14, H = p.top - FL;
        b.tinted(OAK, () => {
          b.box('furniture_wood', sz(p, 0.34, H, 0.26), { at: on(p, u, FL + H / 2, 0.13) });
          if (!p.end) for (const sg of [-1, 1]) b.box('furniture_wood', sz(p, 0.16, 1.4, 0.16), { at: on(p, sg * 0.5, p.top - 0.85, 0.12), rot: tilt(p, sg * 0.75) });
        });
        b.tinted([0.62, 0.6, 0.56], () => b.box('tavern_wall', sz(p, 0.5, 0.22, 0.42), { at: on(p, u, FL + 0.11, 0.2) }));
      } else if (p.k === 'bslit') {
        // a slit between the boards, high up: a thin cold line of the night through it
        barnSlit ||= new THREE.MeshBasicMaterial({ color: new THREE.Color('#a6b6d0').multiplyScalar(1.3), fog: false });
        b.box(barnSlit, sz(p, 0.12, 2.2, 0.04), { at: on(p, 0, p.y, 0.02) });
        b.tinted(OAK, () => { for (const sg of [-1, 1]) b.box('furniture_wood', sz(p, 0.1, 2.5, 0.1), { at: on(p, sg * 0.14, p.y, 0.05) }); });
      } else if (p.k === 'haybay') {
        // hay heaped against the boards to shoulder height, a low board either side of the bay holding it in
        b.tinted([1.0, 0.92, 0.78], () => b.lathe('barn_sheaf', [{ y: 0, r: 1 }, { y: 0.45, r: 0.86 }, { y: 0.8, r: 0.5 }, { y: 0.95, r: 0 }], { segments: 10, at: on(p, (R(1) - 0.5) * 0.4, FL - 0.02, 0.35), scale: p.n === 'z' ? [1.45, 1.4 + R(2) * 0.3, 0.75] : [0.75, 1.4 + R(2) * 0.3, 1.45] }));
        b.tinted(OAK_LIT, () => { for (const sg of [-1, 1]) b.box('furniture_wood', sz(p, 0.08, 0.9, 1.3), { at: on(p, sg * 1.75, FL + 0.45, 0.65) }); });
      } else if (p.k === 'sheafstack') {
        // sheaves of the year's grain stood against the boards, leaning, their ears up (real grain: the Unpaid lie on the floor)
        const m = 3 + Math.floor(R(1) * 3);
        for (let k = 0; k < m; k++) {
          const u = (k - (m - 1) / 2) * 0.46 + (R(k + 2) - 0.5) * 0.1, lean = (R(k + 8) - 0.5) * 0.2, at = on(p, u, FL, 0.32 + R(k + 5) * 0.1);
          b.tinted([0.95 + R(k + 11) * 0.15, 0.9 + R(k + 11) * 0.12, 0.78], () => b.lathe('barn_sheaf', [{ y: 0, r: 0.17 }, { y: 0.55, r: 0.15 }, { y: 0.7, r: 0.12 }, { y: 1.05, r: 0.24 }, { y: 1.25, r: 0.08 }], { segments: 8, at, rot: [p.n === 'z' ? -0.12 : 0, 0, p.n === 'z' ? lean : 0.12] }));
          b.tinted([0.45, 0.32, 0.2], () => b.lathe('furniture_wood', [{ y: 0.66, r: 0.135 }, { y: 0.74, r: 0.135 }], { segments: 8, at, rot: [p.n === 'z' ? -0.12 : 0, 0, p.n === 'z' ? lean : 0.12] }));
        }
      } else {
        // the threshers' tools against the boards: two pitchforks and a rake, leaning
        for (const [u, a, fork] of [[-0.5, 0.12, 1], [0.05, -0.08, 0], [0.55, 0.16, 1]]) {
          b.tinted([0.8, 0.62, 0.44], () => b.box('furniture_wood', sz(p, 0.06, 2.2, 0.06), { at: on(p, u, FL + 1.1, 0.2), rot: tilt(p, a) }));
          const top = on(p, u - Math.sin(a) * 1.1, FL + 2.2, 0.2);
          if (fork) b.tinted([0.4, 0.38, 0.38], () => { for (const d of [-0.07, 0, 0.07]) b.box('metal', sz(p, 0.03, 0.4, 0.03), { at: [top[0] + (p.n === 'z' ? d : 0), top[1] + 0.18, top[2] + (p.n === 'z' ? 0 : d)] }); });
          else b.tinted([0.8, 0.62, 0.44], () => b.box('furniture_wood', sz(p, 0.5, 0.08, 0.08), { at: [top[0], top[1] + 0.02, top[2]] }));
        }
      }
    } else if (p.k === 'gsheaf') {
      // one of the Unpaid, laid like a sheaf (world doc §3.8): a bundle of straw the length of a body, bound at the ankles,
      // the waist and the neck with twine, the ears flaring at its head; lying along the wall it was laid by
      const R = woodRnd(p.seed);
      b.push([p.x, p.y + 0.27, p.z], [0, p.rot || 0, 0]);
      const prof = [{ y: 0, r: 0.12 }, { y: 0.1, r: 0.2 }, { y: 0.32, r: 0.24 }, { y: 0.8, r: 0.3 }, { y: 1.15, r: 0.28 }, { y: 1.3, r: 0.2 }, { y: 1.42, r: 0.27 }, { y: 1.62, r: 0.33 }, { y: 1.72, r: 0.12 }];
      b.tinted([0.92 + R(1) * 0.12, 0.86 + R(1) * 0.1, 0.72], () => b.lathe('barn_sheaf', prof, { segments: 10, at: [-0.86, 0, 0], rot: [0, 0, -Math.PI / 2], scale: [1, 1, 0.82] }));
      b.tinted([0.4, 0.28, 0.18], () => { for (const y of [0.3, 0.85, 1.3]) b.lathe('furniture_wood', [{ y: y - 0.04, r: 0.01 }, { y: y - 0.039, r: (y < 0.5 ? 0.255 : y < 1 ? 0.31 : 0.215) }, { y: y + 0.04, r: (y < 0.5 ? 0.255 : y < 1 ? 0.31 : 0.215) }, { y: y + 0.041, r: 0.01 }], { segments: 10, at: [-0.86, 0, 0], rot: [0, 0, -Math.PI / 2], scale: [1, 1, 0.82] }); });
      b.pop();
    } else if (p.k === 'gflail') {
      // a flail where a thresher dropped it: the long handle, the swingle off its end at an angle, the thong between
      b.push([p.x, p.y + 0.045, p.z], [0, p.rot || 0, 0]);
      b.tinted([0.9, 0.7, 0.5], () => b.box('furniture_wood', [1.4, 0.08, 0.08], { at: [-0.3, 0, 0] }));
      b.tinted([0.7, 0.54, 0.38], () => b.box('furniture_wood', [0.7, 0.1, 0.1], { at: [0.7, 0.01, 0.22], rot: [0, -0.7, 0] }));
      b.tinted([0.35, 0.24, 0.16], () => b.box('furniture_wood', [0.16, 0.05, 0.05], { at: [0.42, 0.01, 0.04], rot: [0, -0.35, 0] }));
      b.pop();
    } else if (p.k === 'gpost') {
      // one of the barn's great oak posts, square, on a stone pad, rising into the roof's dark; its braces at the top
      const H = p.top - p.y, R = woodRnd(p.seed);
      b.tinted([0.62, 0.6, 0.56], () => b.box('tavern_wall', [0.66, 0.24, 0.66], { at: [p.x, p.y + 0.12, p.z] }));
      b.tinted([OAK[0] * 1.1, OAK[1] * 1.1, OAK[2] * 1.1], () => b.box('furniture_wood', [0.4, H, 0.4], { at: [p.x, p.y + H / 2, p.z], rot: [0, (R(1) - 0.5) * 0.1, 0] }));
      b.tinted(OAK_LIT, () => b.box('furniture_wood', [0.56, 0.2, 0.56], { at: [p.x, p.top - 0.1, p.z] }));   // (its cap: round 1, braced up into the dark, the posts read as dead trees)
    } else if (p.k === 'gdesk') {
      // the reeve's desk on its dais (`tally_desk`): a plank dais, a sloped writing desk on it, a high stool, the day's
      // ledger open, his candle; behind it the tally sticks in their rack, every notch a soul owed
      const R = woodRnd(p.seed), y = p.y;
      b.tinted([0.95, 0.78, 0.6], () => b.box('wood_planks', [2.7, 0.22, 1.8], { at: [p.x, y + 0.11, p.z] }));
      b.tinted(OAK, () => {
        for (const [dx, dz] of [[-0.6, -0.3], [0.6, -0.3], [-0.6, 0.3], [0.6, 0.3]]) b.box('furniture_wood', [0.1, 1.0, 0.1], { at: [p.x + dx, y + 0.72, p.z + dz] });
        b.box('furniture_wood', [1.4, 0.08, 0.8], { at: [p.x, y + 1.24, p.z + 0.02], rot: [0.3, 0, 0] });
        b.box('furniture_wood', [0.42, 0.06, 0.42], { at: [p.x + 0.1, y + 0.98, p.z + 0.78] });   // the stool's seat
        for (const [dx, dz] of [[-0.15, -0.15], [0.15, -0.15], [-0.15, 0.15], [0.15, 0.15]]) b.box('furniture_wood', [0.05, 0.76, 0.05], { at: [p.x + 0.1 + dx, y + 0.6, p.z + 0.78 + dz] });
      });
      b.tinted([0.24, 0.2, 0.16], () => { for (const sg of [-1, 1]) b.box('furniture_wood', [0.36, 0.035, 0.5], { at: [p.x + sg * 0.19, y + 1.3, p.z + 0.02], rot: [0.3, 0, sg * -0.05] }); });   // the ledger's boards
      b.tinted([1.25, 1.18, 1.0], () => { for (const sg of [-1, 1]) b.box('linen', [0.32, 0.03, 0.44], { at: [p.x + sg * 0.17, y + 1.32, p.z + 0.02], rot: [0.3, 0, sg * -0.05] }); });   // its pages
      b.tinted([1.2, 1.15, 1.0], () => b.box('linen', [0.06, 0.18, 0.06], { at: [p.x + 0.58, y + 1.38, p.z - 0.2] }));
      b.box(tavernGlass, [0.05, 0.08, 0.05], { at: [p.x + 0.58, y + 1.52, p.z - 0.2] });
      // the rack behind: a frame, the sticks stood in it, notched
      b.tinted(OAK, () => { b.box('furniture_wood', [1.9, 0.1, 0.12], { at: [p.x, y + 1.9, p.z - 0.85] }); b.box('furniture_wood', [1.9, 0.1, 0.12], { at: [p.x, y + 0.6, p.z - 0.85] }); for (const sg of [-1, 1]) b.box('furniture_wood', [0.1, 1.75, 0.12], { at: [p.x + sg * 0.95, y + 1.1, p.z - 0.85] }); });
      for (let k = 0; k < 14; k++) b.tinted([1.15 - R(k) * 0.25, 0.96 - R(k) * 0.2, 0.7], () => b.box('furniture_wood', [0.05, 1.15 + R(k + 20) * 0.3, 0.05], { at: [p.x - 0.82 + k * 0.126, y + 1.2, p.z - 0.82], rot: [0, 0, (R(k + 40) - 0.5) * 0.08] }));
    } else if (p.k === 'tithelamp') {
      // the tithe lamp (world doc §3.8): hung from the loft's great beam on its chain over the back third, a great iron
      // lantern, lit; the beam a stub of the roof's frame going off into the dark either way
      const y = p.y, ly = y + 2.55;
      b.tinted([0.36, 0.27, 0.2], () => b.box('furniture_wood', [5.2, 0.42, 0.42], { at: [p.x, p.beam, p.z] }));
      b.tinted(TAV_IRON, () => {
        b.box('metal', [0.04, p.beam - ly - 0.55, 0.04], { at: [p.x, (p.beam + ly + 0.55) / 2, p.z] });
        b.lathe('metal', [{ y: 0, r: 0.38 }, { y: 0.06, r: 0.38 }, { y: 0.28, r: 0.1 }, { y: 0.34, r: 0 }], { segments: 8, at: [p.x, ly + 0.42, p.z] });
        b.lathe('metal', [{ y: 0, r: 0.3 }, { y: 0.08, r: 0.34 }, { y: 0.1, r: 0 }], { segments: 8, at: [p.x, ly - 0.48, p.z] });
        for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; b.box('metal', [0.05, 0.9, 0.05], { at: [p.x + Math.cos(a) * 0.32, ly, p.z + Math.sin(a) * 0.32] }); }
      });
      b.box(tavernGlass, [0.44, 0.7, 0.44], { at: [p.x, ly, p.z] });
      dockHalo ||= LIGHT ? lampHalo() : (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g2 = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d')), gr = g2.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,190,120,0.55)'); gr.addColorStop(0.35, 'rgba(255,170,90,0.18)'); gr.addColorStop(1, 'rgba(255,160,80,0)'); g2.fillStyle = gr; g2.fillRect(0, 0, 64, 64); return new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }); })();
      { const hs = new THREE.Sprite(dockHalo); hs.position.set(p.x, ly, p.z); hs.scale.setScalar(3.4); loose.push(hs); }
    } else if (p.k === 'barnlamp') {
      // a lantern on an oak post (the barn's lamps): the post on its stone, an iron arm, the lantern hung off it lit
      const y = p.y, ly = y + 1.65;
      b.tinted([0.62, 0.6, 0.56], () => b.box('tavern_wall', [0.44, 0.18, 0.44], { at: [p.x, y + 0.09, p.z] }));
      b.tinted(OAK, () => b.box('furniture_wood', [0.24, 2.4, 0.24], { at: [p.x, y + 1.2, p.z] }));
      b.tinted(TAV_IRON, () => {
        b.box('metal', [0.05, 0.05, 0.5], { at: [p.x, y + 2.15, p.z + 0.3] });
        b.box('metal', [0.02, 0.2, 0.02], { at: [p.x, y + 2.03, p.z + 0.52] });
        b.box('metal', [0.26, 0.05, 0.26], { at: [p.x, ly + 0.25, p.z + 0.52] }); b.box('metal', [0.22, 0.05, 0.22], { at: [p.x, ly - 0.2, p.z + 0.52] });
        for (const [du, dv] of [[-0.1, -0.1], [0.1, -0.1], [-0.1, 0.1], [0.1, 0.1]]) b.box('metal', [0.025, 0.42, 0.025], { at: [p.x + du, ly, p.z + 0.52 + dv] });
      });
      b.box(tavernGlass, [0.17, 0.32, 0.17], { at: [p.x, ly, p.z + 0.52] });
      dockHalo ||= LIGHT ? lampHalo() : (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g2 = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d')), gr = g2.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,190,120,0.55)'); gr.addColorStop(0.35, 'rgba(255,170,90,0.18)'); gr.addColorStop(1, 'rgba(255,160,80,0)'); g2.fillStyle = gr; g2.fillRect(0, 0, 64, 64); return new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }); })();
      { const hs = new THREE.Sprite(dockHalo); hs.position.set(p.x, ly, p.z + 0.52); hs.scale.setScalar(1.5); loose.push(hs); }
    } else if (p.k === 'tiltcart') {
      // one of the Cult's carts (Hollin Ford, the barn's cart bay): a plank bed on two big wheels, its shafts down on the
      // ground, a tilt of soot-grey canvas over hoops with the Cult's ember daubed on it, a load showing at its tail
      const R = woodRnd(p.seed);
      b.push([p.x, p.y, p.z], [0, p.rot || 0, 0]); b.pushMatrix(new THREE.Matrix4().makeScale(1.3, 1.3, 1.3));   // (round 1: at a man's size it read as a crate)
      b.tinted([1.1, 0.92, 0.74], () => { b.box('furniture_wood', [2.3, 0.16, 1.24], { at: [0, 0.66, 0] }); for (const sg of [-1, 1]) b.box('wood_planks', [2.3, 0.34, 0.06], { at: [0, 0.9, sg * 0.6] }); b.box('wood_planks', [0.06, 0.34, 1.2], { at: [-1.13, 0.9, 0] }); });
      b.tinted([0.95, 0.78, 0.6], () => { for (const sg of [-1, 1]) b.box('furniture_wood', [1.9, 0.1, 0.1], { at: [1.95, 0.36, sg * 0.42], rot: [0, 0, -0.32] }); });   // the shafts, down
      b.tinted([0.62, 0.5, 0.38], () => { for (const sg of [-1, 1]) {
        b.lathe('furniture_wood', [{ y: 0, r: 0 }, { y: 0.001, r: 0.56 }, { y: 0.1, r: 0.56 }, { y: 0.101, r: 0 }], { segments: 14, at: [-0.15, 0.56, sg * 0.66 - (sg < 0 ? 0.1 : 0)], rot: [Math.PI / 2, 0, 0] });
      } });
      b.tinted([0.32, 0.3, 0.3], () => { for (const sg of [-1, 1]) b.lathe('metal', [{ y: 0, r: 0 }, { y: 0.001, r: 0.14 }, { y: 0.16, r: 0.14 }, { y: 0.161, r: 0 }], { segments: 8, at: [-0.15, 0.56, sg * 0.7 - (sg < 0 ? 0.16 : 0)], rot: [Math.PI / 2, 0, 0] }); });
      // the tilt: canvas laid in strips round the hoops, a half-round over the bed
      const TR = 0.64, cy = 1.02;
      b.tinted([0.78, 0.74, 0.68], () => { for (let k = 0; k < 9; k++) { const a = (k + 0.5) / 9 * Math.PI, y = cy + Math.sin(a) * TR, zz = Math.cos(a) * TR; b.box('linen', [1.9, 0.05, 0.24], { at: [0.1, y, zz], rot: [a - Math.PI / 2, 0, 0] }); } });
      b.tinted([0.3, 0.22, 0.16], () => { for (const x of [-0.8, 0.1, 1.0]) for (let k = 0; k < 9; k++) { const a = (k + 0.5) / 9 * Math.PI; b.box('furniture_wood', [0.06, 0.06, 0.25], { at: [x, cy + Math.sin(a) * (TR + 0.03), Math.cos(a) * (TR + 0.03)], rot: [a - Math.PI / 2, 0, 0] }); } });   // the hoops
      b.tinted([1.6, 0.55, 0.2], () => { for (const sg of [-1, 1]) b.lathe('cloth_red', [{ y: 0, r: 0 }, { y: 0.001, r: 0.2 }, { y: 0.02, r: 0.2 }, { y: 0.021, r: 0 }], { segments: 10, at: [0.15, cy + 0.3, sg * (TR * 0.85)], rot: [sg * (Math.PI / 2 - 0.5), 0, 0] }); });   // the Cult's ember, daubed
      b.tinted([0.95, 0.88, 0.72], () => { for (let k = 0; k < 2; k++) b.lathe('barn_sheaf', [{ y: 0, r: 0.16 }, { y: 0.4, r: 0.18 }, { y: 0.55, r: 0.24 }, { y: 0.62, r: 0.06 }], { segments: 8, at: [-1.05, 0.98 + k * 0.12, -0.2 + k * 0.38 + R(k) * 0.05], rot: [0, 0, Math.PI / 2 + 0.15] }); });   // (what's under the tilt, at its tail)
      b.pop(); b.pop();
    } else if (p.k === 'barndoor') {
      // one of the barn's great doors (`barn_doors`), either side of the way down: a tall oak doorpost, its leaf hung off it
      // swung back into the barn's dark, broken open from inside; ledged and braced, iron strap hinges; by one of them the
      // clans' bar, snapped in two on the ground
      const y = p.y, side = p.side || 1, A = 1.05, dx = side * Math.cos(A), dz = -Math.sin(A);
      b.tinted([0.78, 0.72, 0.62], () => { b.box('bark', [0.48, 3.7, 0.48], { at: [p.x, y + 1.85, p.z] }); b.box('bark', [1.4, 0.4, 0.5], { at: [p.x - side * 0.5, y + 3.6, p.z] }); });   // (round 1: in the furniture's oak the posts read as red brick; the lintel's ends over the way down)
      b.tinted([0.62, 0.6, 0.56], () => b.box('tavern_wall', [0.66, 0.26, 0.66], { at: [p.x, y + 0.13, p.z] }));
      b.push([p.x + dx * 0.24, y, p.z + dz * 0.24], [0, Math.atan2(-dz, dx), 0]);
      b.tinted([0.95, 0.78, 0.6], () => b.box('barn_wall', [2.1, 3.0, 0.12], { at: [1.05, 1.55, 0] }));
      b.tinted(OAK, () => { for (const yy of [0.5, 1.55, 2.6]) b.box('furniture_wood', [2.0, 0.18, 0.08], { at: [1.05, yy, 0.09] }); b.box('furniture_wood', [2.3, 0.16, 0.08], { at: [1.05, 1.03, 0.1], rot: [0, 0, 0.45] }); b.box('furniture_wood', [2.3, 0.16, 0.08], { at: [1.05, 2.08, 0.1], rot: [0, 0, 0.45] }); });
      b.tinted([0.36, 0.34, 0.34], () => { for (const yy of [0.5, 2.6]) b.box('metal', [0.9, 0.08, 0.04], { at: [0.45, yy, 0.15] }); });
      b.pop();
      if (p.bar) b.tinted(OAK_LIT, () => { b.box('furniture_wood', [1.4, 0.2, 0.2], { at: [p.x - side * 1.2, y + 0.1, p.z + 0.9], rot: [0, 0.4, 0] }); b.box('furniture_wood', [1.0, 0.2, 0.2], { at: [p.x - side * 0.6, y + 0.1, p.z + 1.7], rot: [0, -0.8, 0.05] }); });
    } else if (p.k === 'bgable') {
      // the barn's gable end over the way down (G3b, docs/greenwood-plan.md §4b; convert.js barnGable): weatherboarding on
      // a footing of the empire's stone, oak corner posts and the tie beam at the eaves, the bargeboards up to the peak and a
      // course of the barn's mossed slates going back off them into the gloom; the great doors' opening (the sim's two
      // `barn_door`, posts and leaves, are its doorway) dark, the barn's lamps far in, its inner edge the way down's violet.
      // Each plank stands as high as `prof` lets it (what's behind on the camera's line): past that broken off, ragged.
      // `solid` 0 (room floor behind the way down): the boarding only a skirt, the oak cruck frame standing over the doors
      const R = woodRnd(p.seed || 9), y = p.y, zf = p.z - 0.12, HW = p.w / 2, E = 3.4, RG = 5.9, DOOR = 1.75, DH = 3.6, slope = Math.atan2(RG - E, HW + 0.3);
      const shape = (u) => E + (RG - E) * (1 - Math.min(1, Math.abs(u) / HW));
      b.tinted([0.62, 0.6, 0.56], () => { for (const sg of [-1, 1]) b.box('wood_ashlar', [HW - DOOR, 0.5, 0.5], { at: [p.x + sg * (DOOR + (HW - DOOR) / 2), y + 0.25, zf - 0.12] }); });
      p.prof.forEach((lim0, k) => {
        const u = -HW + k * 0.5, lim = p.solid ? lim0 : Math.min(lim0, 1.3), want = shape(u), cut = lim < want, top = cut ? Math.max(0.7, lim - R(k + 3) * 0.45) : want;
        const bot = Math.abs(u) < DOOR ? DH + 0.3 : 0.5; if (top <= bot + 0.05 || k === 0 || k === p.prof.length - 1) return;
        b.tinted([0.92 + R(k) * 0.12, 0.88 + R(k) * 0.1, 0.84], () => b.box('barn_wall', [0.52, top - bot, 0.22], { at: [p.x + u, y + (top + bot) / 2, zf - 0.11] }));
        if (!cut && top > E + 0.05) {                                                  // the bargeboard and the slates going back off it
          const s = u < 0 ? 1 : -1;
          b.tinted(OAK, () => b.box('furniture_wood', [0.56, 0.2, 0.12], { at: [p.x + u, y + top + 0.08, zf + 0.06], rot: [0, 0, s * slope] }));
          b.tinted([0.6, 0.68, 0.52], () => b.box('roof_slate', [0.56, 0.1, 1.5], { at: [p.x + u, y + top + 0.16, zf - 0.7], rot: [0, 0, s * slope] }));
        }
      });
      // the frame: corner posts, the posts either side of the doors' bays, the tie beam at the eaves where it may run
      b.tinted(OAK, () => {
        for (const u of [-HW + 0.3, -3.7, 3.7, HW - 0.3]) { const lim = p.prof[Math.round((u + HW) / 0.5)] ?? 0, h = Math.min(E, p.solid ? lim : 1.3); if (h > 0.8) b.box('furniture_wood', [0.36, h - 0.5, 0.34], { at: [p.x + u, y + 0.5 + (h - 0.5) / 2, zf + 0.04] }); }
        const ok = p.prof.map((l) => (p.solid ? l : 0) >= E + 0.2); const a0 = ok.indexOf(true), a1 = ok.lastIndexOf(true);
        if (a0 >= 0 && a1 > a0) b.box('furniture_wood', [(a1 - a0) * 0.5 + 0.3, 0.3, 0.3], { at: [p.x - HW + ((a0 + a1) / 2) * 0.5, y + E, zf + 0.04] });
        b.box('furniture_wood', [DOOR * 2 + 0.5, 0.34, 0.34], { at: [p.x, y + DH + 0.17, zf + 0.06] });   // (the doors' lintel)
      });
      if (!p.solid) for (const sg of [-1, 1]) {                                        // the cruck blades, from the ground by the doors to the peak
        const pts = [[sg * (DOOR + 1.1), 0], [sg * (DOOR + 1.0), 2.2], [sg * (DOOR + 0.5), 4.0], [sg * 0.9, 5.4], [0, 5.9]];
        b.tinted([0.82, 0.74, 0.62], () => { for (let q = 0; q + 1 < pts.length; q++) b.tube('bark', [p.x + pts[q][0], y + pts[q][1], zf], [p.x + pts[q + 1][0], y + pts[q + 1][1], zf], 0.26 - q * 0.03, 0.23 - q * 0.03, { segments: 7 }); });
        b.tinted(OAK, () => b.box('furniture_wood', [DOOR * 2 + 2.4, 0.24, 0.24], { at: [p.x, y + 4.0, zf], rot: [0, 0, 0] }));
      }
      // the dark in the doors, and their edge in the way down's light (as an arch's band: GDD §3.1)
      cryptDark ||= new THREE.MeshBasicMaterial({ color: '#0d0a08' });
      b.box(cryptDark, [DOOR * 2, DH + 2.6, 0.1], { at: [p.x, y + DH / 2 - 1.3, zf - 1.6] });
      for (const sg of [-1, 1]) b.box(cryptDark, [0.1, DH + 2.6, 1.6], { at: [p.x + sg * DOOR, y + DH / 2 - 1.3, zf - 0.8] });
      const gm = new THREE.MeshBasicMaterial({ color: new THREE.Color(p.glow || '#a274ff').multiplyScalar(1.7), fog: false }); own.push(gm);
      for (const sg of [-1, 1]) b.box(gm, [0.09, DH - 0.25, 0.09], { at: [p.x + sg * (DOOR - 0.27), y + 0.2 + (DH - 0.25) / 2, zf + 0.3] });
      b.box(gm, [DOOR * 2 - 0.45, 0.09, 0.09], { at: [p.x, y + DH - 0.05, zf + 0.3] });
      // the clans' ochre ring daubed over the doors, where the boards stand to take it
      if (p.solid && (p.prof[Math.round(HW / 0.5)] ?? 0) > DH + 1.4) b.tinted([1.05, 0.66, 0.24], () => b.lathe('linen', [{ y: 0, r: 0.24 }, { y: 0.001, r: 0.38 }, { y: 0.03, r: 0.38 }, { y: 0.031, r: 0.24 }], { segments: 16, at: [p.x, y + DH + 0.95, zf + 0.02], rot: [Math.PI / 2, 0, 0] }));
    } else if (p.k === 'vroot' || p.k === 'vwroot' || p.k === 'vfall' || p.k === 'vcurtain' || p.k === 'greatlamp' || p.k === 'soulcage') {
      // ── the Root Vault's (G5, docs/greenwood-plan.md §4d; convert.js ROOT_3D, rootRun) ─────────────────────────────────
      const R = woodRnd(p.seed || 5), BARK = [1.45, 1.22, 0.98], EARTH = [1.1, 1.0, 0.92];   // (round 2: the falls in the wood's moss read as a green glowing mound: the vault's own earth)   // (round 1: in the bark's own dark the roots were lost on the crypt's stone: an oak root's pale grey-brown)
      const root = (pts, r0, r1, seg = 6) => { for (let q = 0; q + 1 < pts.length; q++) { const t0 = q / (pts.length - 1), t1 = (q + 1) / (pts.length - 1); b.tube('bark', pts[q], pts[q + 1], r0 + (r1 - r0) * t0, r0 + (r1 - r0) * t1, { segments: seg }); } };
      if (p.k === 'vroot') {
        // a great root heaved up out of the floor in an arch and back down, rootlets off it, the slabs it broke tipped
        b.push([p.x, p.y, p.z], [0, p.rot || 0, 0]);
        const L2 = 1.6 + R(1) * 0.8, Hh = 0.55 + R(2) * 0.35, pts = []; for (let q = 0; q <= 6; q++) { const t = q / 6; pts.push([-L2 + 2 * L2 * t, -0.15 + Hh * Math.sin(Math.PI * t) + (R(q + 3) - 0.5) * 0.12, (R(q + 9) - 0.5) * 0.3]); }
        b.tinted(BARK, () => { root(pts, 0.36, 0.24, 8); for (let q = 1; q < 6; q += 2) { const a = pts[q], sg = R(q + 20) < 0.5 ? -1 : 1; root([a, [a[0] + 0.3, a[1] - 0.15, a[2] + sg * 0.5], [a[0] + 0.45, -0.05, a[2] + sg * 0.9]], 0.08, 0.03, 5); } });
        b.tinted([0.92, 0.88, 0.8], () => { for (const sg of [-1, 1]) b.box('crypt_flag', [0.9, 0.12, 0.7], { at: [sg * (L2 * 0.4), 0.12, sg * 0.45], rot: [sg * 0.35, R(5), sg * 0.2] }); });
        b.tinted(EARTH, () => b.lathe('root_earth', [{ y: 0, r: L2 * 0.7 }, { y: 0.08, r: L2 * 0.55 }, { y: 0.12, r: 0 }], { segments: 9, at: [0, 0, 0], scale: [1, 1, 0.55] }));   // (the earth heaved up with it)
        b.pop();
      } else if (p.k === 'vwroot') {
        // a root come through the arcade: out of the wall high up, down the face and over the plinth into the floor, a
        // second thinner one beside it, the stone cracked round where it came through
        const top = (p.top || TOP) - 0.6 - R(1) * 1.0, u0 = (R(2) - 0.5) * 0.6;
        const pts = [on(p, u0, top, 0.05), on(p, u0 + 0.15, top - 0.8, 0.22), on(p, u0 - 0.1, FL + 1.2, 0.18), on(p, u0 + 0.05, FL + 0.35, 0.3), on(p, u0 + 0.2, FL + 0.02, 0.85)];
        b.tinted(BARK, () => { root(pts, 0.3, 0.17, 7); const q2 = pts.map((v, i) => [v[0] + (p.n === 'z' ? 0.35 + i * 0.03 : 0), v[1] - (i ? 0 : 0.4), v[2] + (p.n === 'z' ? 0 : 0.35 + i * 0.03)]); root(q2, 0.14, 0.07, 5); });
        b.tinted([0.22, 0.18, 0.15], () => b.box('crypt_wall', sz(p, 0.7, 0.5, 0.03), { at: on(p, u0, top, 0.01) }));   // (the stone broken where it came through)
      } else if (p.k === 'vfall') {
        // an earth fall: where the vault has given, a cone of earth down the wall and spread over the floor, roots through
        // it, a broken slab of the vault on it
        b.tinted(EARTH, () => { b.lathe('root_earth', [{ y: 0, r: 1.8 }, { y: 0.45, r: 1.2 }, { y: 1.0, r: 0.5 }, { y: 1.3, r: 0 }], { segments: 10, at: on(p, 0, FL - 0.05, 0.6), scale: p.n === 'z' ? [1.2, 1, 0.8] : [0.8, 1, 1.2] }); b.box('crypt_wall', sz(p, 1.5, 2.6, 0.2), { at: on(p, 0, FL + 1.3, 0.12) }); });
        b.tinted(BARK, () => { for (let q = 0; q < 3; q++) root([on(p, -0.6 + q * 0.6, (p.top || TOP) - 0.3, 0.1), on(p, -0.4 + q * 0.5, FL + 1.6, 0.5), on(p, -0.5 + q * 0.6, FL + 0.4, 1.3 + q * 0.2)], 0.08, 0.04, 5); });
        b.tinted([0.92, 0.88, 0.8], () => b.box('crypt_flag', sz(p, 1.0, 0.14, 0.8), { at: on(p, 0.4, FL + 0.55, 1.0), rot: p.n === 'z' ? [0.4, 0.3, 0.2] : [0.2, 0.3, 0.4] }));
      } else if (p.k === 'vcurtain') {
        // a root curtain hung between the arches: roots down through the vault to the floor, thin, swaying a little,
        // earth caught in them
        b.push([p.x, p.y, p.z], [0, p.rot || 0, 0]);
        const top = (p.top || TOP) - p.y;
        b.tinted(BARK, () => { for (let q = 0; q < 16; q++) { const u = -1.4 + q * 0.19 + (R(q) - 0.5) * 0.1, len = top * (0.55 + R(q + 30) * 0.45), w2 = (R(q + 60) - 0.5) * 0.3, pts = [[u, top, 0], [u + w2 * 0.5, top - len * 0.4, 0.05 + R(q + 5) * 0.1], [u + w2, top - len, 0.08 + R(q + 7) * 0.15]]; root(pts, 0.07, 0.02, 4); } });
        b.tinted(EARTH, () => { for (let q = 0; q < 5; q++) b.lathe('root_earth', [{ y: -0.12, r: 0 }, { y: 0, r: 0.12 }, { y: 0.1, r: 0 }], { segments: 6, at: [-1.1 + q * 0.55, top * (0.55 + R(q + 90) * 0.3), 0.1] }); });
        b.pop();
      } else if (p.k === 'greatlamp') {
        // the great tithe-lamp: an iron lantern twice a man's height hung on four chains from the vault, its glass lit gold,
        // a ring of iron spikes round its crown, the tithe's tally cut round its cap
        const top = p.top || TOP + 0.8, ly = FL + 2.6;
        b.tinted(TAV_IRON, () => {
          for (const [dx, dz] of [[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]]) b.tube('metal', [p.x + dx * 0.55, ly + 1.0, p.z + dz * 0.55], [p.x + dx * 1.6, top, p.z + dz * 1.6], 0.035, 0.035, { segments: 4 });
          b.lathe('metal', [{ y: 0, r: 0.75 }, { y: 0.1, r: 0.78 }, { y: 0.45, r: 0.3 }, { y: 0.6, r: 0.12 }, { y: 0.66, r: 0 }], { segments: 10, at: [p.x, ly + 0.8, p.z] });
          b.lathe('metal', [{ y: 0, r: 0.2 }, { y: 0.15, r: 0.6 }, { y: 0.24, r: 0.62 }, { y: 0.26, r: 0 }], { segments: 10, at: [p.x, ly - 0.95, p.z] });
          for (let k2 = 0; k2 < 8; k2++) { const a = (k2 / 8) * Math.PI * 2; b.box('metal', [0.07, 1.8, 0.07], { at: [p.x + Math.cos(a) * 0.6, ly - 0.05, p.z + Math.sin(a) * 0.6] }); b.tube('metal', [p.x + Math.cos(a) * 0.74, ly + 0.9, p.z + Math.sin(a) * 0.74], [p.x + Math.cos(a) * 0.95, ly + 1.15, p.z + Math.sin(a) * 0.95], 0.04, 0.005, { segments: 4 }); }
        });
        // (broken, `lit` false: its glass dark and starred, the shards and the spilled oil on the slabs under it, no halo)
        greatGlass ||= new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffc458').multiplyScalar(2.2), fog: false });
        if (p.lit === false) {
          b.tinted([0.16, 0.14, 0.13], () => b.lathe('metal', [{ y: -0.85, r: 0.3 }, { y: -0.4, r: 0.55 }, { y: 0.4, r: 0.55 }, { y: 0.8, r: 0.25 }], { segments: 10, at: [p.x, ly, p.z] }));
          b.tinted([1.4, 1.3, 1.0], () => { for (let k2 = 0; k2 < 12; k2++) { const a = k2 * 2.4, d = 0.4 + (k2 % 4) * 0.35; b.box('linen', [0.18, 0.02, 0.1], { at: [p.x + Math.cos(a) * d, FL + 0.02, p.z + Math.sin(a) * d], rot: [0, a, 0] }); } });
          b.tinted([0.1, 0.08, 0.06], () => b.lathe('metal', [{ y: 0, r: 1.3 }, { y: 0.01, r: 0 }], { segments: 12, at: [p.x, FL + 0.005, p.z], scale: [1, 1, 0.7] }));
        } else {
        b.lathe(greatGlass, [{ y: -0.85, r: 0.3 }, { y: -0.4, r: 0.55 }, { y: 0.4, r: 0.55 }, { y: 0.8, r: 0.25 }], { segments: 10, at: [p.x, ly, p.z] });
        dockHalo ||= LIGHT ? lampHalo() : (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g2 = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d')), gr = g2.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,190,120,0.55)'); gr.addColorStop(0.35, 'rgba(255,170,90,0.18)'); gr.addColorStop(1, 'rgba(255,160,80,0)'); g2.fillStyle = gr; g2.fillRect(0, 0, 64, 64); return new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }); })();
        { const hs = new THREE.Sprite(dockHalo); hs.position.set(p.x, ly, p.z); hs.scale.setScalar(5.5); hs.name = 'ember:greatlamp:halo'; loose.push(hs); }
        }
      } else {
        // a soul-cage: an iron gibbet-cage on its post and foot, its bars in a hoop at the top, a sheaf bound inside it
        b.push([p.x, p.y, p.z], [0, p.rot || 0, 0]);
        b.tinted([0.62, 0.6, 0.56], () => b.box('crypt_flag', [1.1, 0.2, 1.1], { at: [0, 0.1, 0] }));
        b.tinted(TAV_IRON, () => {
          b.box('metal', [0.12, 3.0, 0.12], { at: [-0.62, 1.5, -0.3] }); b.box('metal', [0.8, 0.1, 0.1], { at: [-0.25, 2.95, -0.3] });   // the post and its arm
          const cy = 1.25, H2 = 1.8; for (let k2 = 2; k2 < 9; k2++) { const a = (k2 / 10) * Math.PI * 2; b.box('metal', [0.04, H2, 0.04], { at: [Math.cos(a) * 0.42, cy, Math.sin(a) * 0.42] }); }   // (its door's three bars built live below)
          const hp = (k2, y) => [Math.cos((k2 / 10) * Math.PI * 2) * 0.44, y, Math.sin((k2 / 10) * Math.PI * 2) * 0.44];
          for (const y of [cy - H2 / 2, cy, cy + H2 / 2]) for (let k2 = 2; k2 < 8; k2++) b.tube('metal', hp(k2, y), hp(k2 + 1, y), 0.03, 0.03, { segments: 4 });   // (its hoops open where the door is)
          b.lathe('metal', [{ y: 0, r: 0.44 }, { y: 0.3, r: 0.2 }, { y: 0.38, r: 0 }], { segments: 10, at: [0, cy + H2 / 2, 0] });
          b.box('metal', [0.04, 0.6, 0.04], { at: [0, cy + H2 / 2 + 0.6, 0] });
        });
        b.tinted([0.66 + R(1) * 0.08, 0.6, 0.5], () => b.lathe('barn_sheaf', [{ y: 0, r: 0.12 }, { y: 0.2, r: 0.24 }, { y: 0.9, r: 0.28 }, { y: 1.3, r: 0.2 }, { y: 1.5, r: 0.27 }, { y: 1.62, r: 0.08 }], { segments: 9, at: [0, 0.4, 0] }));
        b.tinted([0.4, 0.28, 0.18], () => { for (const y of [0.7, 1.2, 1.7]) b.lathe('furniture_wood', [{ y: -0.03, r: 0.29 }, { y: 0.03, r: 0.29 }], { segments: 9, at: [0, y, 0] }); });
        b.pop();
        // (the art pass's round 2: an opened cage read no different from a shut one, and the sheaf lit gold read as a lantern)
        // its door, three bars and their straps on a hinge at the fourth, swung out when one of the company opens it
        // (hybrid.js `cages`), and the one held in it, a pale soul in the sheaf (the harvester's caged souls' violet,
        // props.js Cage_Soul), gone up and out then: cageLive, stepped in frame()
        cageIron ||= new THREE.MeshStandardMaterial({ color: '#2a2622', roughness: 0.6, metalness: 0.6 });
        cageSoul ||= (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g2 = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d')), gr = g2.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(232,224,255,0.85)'); gr.addColorStop(0.3, 'rgba(184,160,255,0.32)'); gr.addColorStop(1, 'rgba(160,130,255,0)'); g2.fillStyle = gr; g2.fillRect(0, 0, 64, 64); return new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }); })();
        const g = new THREE.Group(); g.position.set(p.x, p.y, p.z); g.rotation.y = p.rot || 0; g.name = 'ember:soulcage';
        const ha = (2 / 10) * Math.PI * 2, hinge = new THREE.Group(); hinge.position.set(Math.cos(ha) * 0.42, 1.25, Math.sin(ha) * 0.42); g.add(hinge);
        const bar = (x, z, w, h, d, y = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), cageIron); m.position.set(x - hinge.position.x, y, z - hinge.position.z); m.castShadow = true; hinge.add(m); return m; };
        for (const k2 of [-1, 0, 1]) { const a = (k2 / 10) * Math.PI * 2; bar(Math.cos(a) * 0.42, Math.sin(a) * 0.42, 0.045, 1.8, 0.045); }
        for (const y of [-0.9, 0, 0.9]) for (const k2 of [-1, 0, 1]) { const a0 = (k2 / 10) * Math.PI * 2, a1 = ((k2 + 1) / 10) * Math.PI * 2, x0 = Math.cos(a0) * 0.44, z0 = Math.sin(a0) * 0.44, x1 = Math.cos(a1) * 0.44, z1 = Math.sin(a1) * 0.44, m = bar((x0 + x1) / 2, (z0 + z1) / 2, Math.hypot(x1 - x0, z1 - z0) + 0.03, 0.06, 0.06, y); m.rotation.y = -Math.atan2(z1 - z0, x1 - x0); }
        const soul = new THREE.Sprite(cageSoul); soul.position.set(0, 1.25, 0); soul.scale.set(1.0, 1.7, 1); g.add(soul);
        loose.push(g); cageLive.push({ g, hinge, soul, x: p.x, z: p.z, open: 0, want: 0 });
      }
    } else if (p.k === 'wmark') {
      // the reeve's waymark: the empire's milestone for the tithe, a squat column on a square plinth, the miles to the
      // Granary cut round it, its cap mossed, a band of bronze gone green
      const y = p.y;
      b.push([p.x, y, p.z], [0, p.rot || 0, 0], [1.45, 1.45, 1.45]);   // (round 2: at a man's height it was lost in the glade's shaft of light: half again)
      // (round 1: turned as a lathe its stone took the ashlar sheet's warm corner and read as an orange bale: dressed square,
      // its corners chamfered, as the waymarks' lamp posts are)
      b.tinted([0.95, 0.95, 0.92], () => { b.box('wood_ashlar', [1.0, 0.3, 1.0], { at: [0, 0.15, 0] }); b.box('wood_ashlar', [0.62, 1.45, 0.62], { at: [0, 1.02, 0] }); b.box('wood_ashlar', [0.5, 1.45, 0.5], { at: [0, 1.02, 0], rot: [0, Math.PI / 4, 0] }); b.box('wood_ashlar', [0.76, 0.2, 0.76], { at: [0, 1.82, 0] }); });
      b.tinted([1, 1, 1], () => b.box('wood_verdigris', [0.66, 0.1, 0.66], { at: [0, 1.42, 0] }));
      b.tinted([0.95, 1.05, 0.85], () => b.box('wood_moss', [0.7, 0.08, 0.7], { at: [0, 1.96, 0] }));
      b.tinted([0.3, 0.3, 0.3], () => { for (let k = 0; k < 4; k++) b.box('wood_ashlar', [0.05, 0.36, 0.03], { at: [-0.16 + k * 0.08, 1.0, 0.32] }); b.box('wood_ashlar', [0.42, 0.05, 0.03], { at: [-0.04, 1.0, 0.325], rot: [0, 0, 0.5] }); for (let k = 0; k < 2; k++) b.box('wood_ashlar', [0.05, 0.26, 0.03], { at: [-0.06 + k * 0.1, 0.6, 0.325] }); });   // (the miles, cut as the empire's tallies)
      b.pop();
    } else if (p.k === 'wblock') {
      // a block of the empire's ashlar down in the moss, tilted where it fell, moss on its top, a chip of it beside
      const R = woodRnd(p.seed);
      b.push([p.x, p.y + 0.3, p.z], [(R(1) - 0.5) * 0.2, p.rot || 0, (R(2) - 0.5) * 0.25]);
      b.tinted([0.95, 0.95, 0.92], () => b.box('wood_ashlar', [1.45, 0.78, 0.95], { at: [0, 0, 0] }));
      b.tinted([0.95, 1.05, 0.85], () => b.box('wood_moss', [1.3, 0.08, 0.82], { at: [0.04, 0.42, -0.02] }));
      b.pop();
      if (R(3) < 0.7) b.tinted([0.9, 0.9, 0.88], () => b.box('wood_ashlar', [0.5, 0.36, 0.44], { at: [p.x + 0.95, p.y + 0.14, p.z + 0.5], rot: [0.2, R(4) * 2, 0.15] }));
    } else if (p.k === 'wpillar') {
      // a broken column of the empire's: its plinth, two drums still standing, the top snapped off, a drum fallen beside it
      const R = woodRnd(p.seed);
      b.tinted([0.95, 0.95, 0.92], () => {
        b.box('wood_ashlar', [1.0, 0.32, 1.0], { at: [p.x, p.y + 0.16, p.z] });
        b.lathe('wood_ashlar', [{ y: 0, r: 0.4 }, { y: 0.08, r: 0.36 }, { y: 0.62, r: 0.35 }], { segments: 12, at: [p.x, p.y + 0.32, p.z] });
        b.lathe('wood_ashlar', [{ y: 0, r: 0.35 }, { y: 0.4 + R(1) * 0.3, r: 0.34 }, { y: 0.6 + R(1) * 0.3, r: 0.12 }], { segments: 12, at: [p.x, p.y + 0.95, p.z], rot: [0.08, 0, -0.06] });
        b.tube('wood_ashlar', [p.x + 0.7, p.y + 0.3, p.z + 0.55], [p.x + 1.35, p.y + 0.3, p.z + 0.95], 0.32, 0.32, { segments: 12, capTop: true, capBottom: true });
      });
      b.tinted([0.95, 1.05, 0.85], () => b.lathe('wood_moss', [{ y: 0, r: 0.37 }, { y: 0.06, r: 0.3 }, { y: 0.08, r: 0 }], { segments: 10, at: [p.x, p.y + 0.92, p.z] }));
    } else if (p.k === 'warcade') {
      // the empire's arcade (forest-1): a run of pointed arches along the glade's back in dark grey stone, a clustered pier
      // between each, two lancets and a roundel in each arch's head, the spandrels solid, an entablature over all and the
      // bronze cresting along its top gone green; one bay fallen, its stones in the moss; moss on every ledge, ivy hanging
      const R = woodRnd(p.seed), n = p.bays, bw = (p.x1 - p.x0) / n, z = p.z, y = p.y, SP = 2.9, ys = y + 0.4 + SP + 0.18, s = bw - 0.46, yt = ys + s * 0.87 + 0.32;   // (round 3: taller, the arches read at a phone's size)
      const fallen = 1 + Math.floor(R(1) * (n - 2)), dark = [1.08, 1.1, 1.08];
      const seg = (A, B, t, d) => { const L = Math.hypot(B[0] - A[0], B[1] - A[1]); b.box('wood_ashlar', [L + 0.04, t, d], { at: [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2, z], rot: [0, 0, Math.atan2(B[1] - A[1], B[0] - A[0])] }); };
      const arc = (xl, xr, yb, rr, k0 = 7) => { const L = [], Rr = []; for (let q = 0; q <= k0; q++) { const th = (q / k0) * (Math.PI / 3); L.push([xr - rr * Math.cos(th), yb + rr * Math.sin(th)]); Rr.push([xl + rr * Math.cos(th), yb + rr * Math.sin(th)]); } return [L, Rr]; };
      for (let k = 0; k <= n; k++) {
        const x = p.x0 + k * bw, low = k === fallen + 1 ? 1.1 + R(2) * 0.5 : 0;
        b.tinted(dark, () => {
          b.box('wood_ashlar', [0.74, 0.4, 0.82], { at: [x, y + 0.2, z] });
          b.box('wood_ashlar', [0.46, low || SP, 0.56], { at: [x, y + 0.4 + (low || SP) / 2, z] });
          if (!low) { for (const sx of [-1, 1]) b.tube('wood_ashlar', [x + sx * 0.25, y + 0.4, z + 0.3], [x + sx * 0.25, ys - 0.18, z + 0.3], 0.07, 0.07, { segments: 6 }); b.box('wood_ashlar', [0.66, 0.18, 0.72], { at: [x, ys - 0.09, z] }); }
        });
        if (low) b.tinted([0.95, 1.05, 0.85], () => b.box('wood_moss', [0.5, 0.06, 0.6], { at: [x, y + 0.4 + low + 0.03, z] }));
      }
      for (let k = 0; k < n; k++) {
        const xl = p.x0 + k * bw + 0.23, xr = xl + s, xm = (xl + xr) / 2;
        if (k === fallen) {   // (its stones in the moss before it)
          b.tinted(dark, () => { for (let q = 0; q < 4; q++) b.box('wood_ashlar', [0.5 + R(q + 3) * 0.4, 0.32, 0.42], { at: [xm + (R(q + 5) - 0.5) * 1.6, y - 0.32 + 0.16 + (q > 2 ? 0.3 : 0), z + 1.0 + R(q + 7) * 1.0], rot: [R(q + 9) * 0.4, R(q + 11) * 3, R(q + 13) * 0.4] }); });
          continue;
        }
        const [L, Rr] = arc(xl, xr, ys, s);
        b.tinted(dark, () => {
          for (let q = 0; q < L.length - 1; q++) { seg(L[q], L[q + 1], 0.26, 0.48); seg(Rr[q], Rr[q + 1], 0.26, 0.48); }
          // the spandrels: fans from the bay's top corners over the arch's curve, a hand behind its face
          const zf = z - 0.05, TL = [xl - 0.23, yt], TR = [xr + 0.23, yt], AP = L[L.length - 1], tri = (A, B, C) => { b.tri('wood_ashlar', [A[0], A[1], zf], [B[0], B[1], zf], [C[0], C[1], zf], [A[0] * 0.5, A[1] * 0.5], [B[0] * 0.5, B[1] * 0.5], [C[0] * 0.5, C[1] * 0.5]); b.tri('wood_ashlar', [A[0], A[1], zf], [C[0], C[1], zf], [B[0], B[1], zf], [A[0] * 0.5, A[1] * 0.5], [C[0] * 0.5, C[1] * 0.5], [B[0] * 0.5, B[1] * 0.5]); };
          for (let q = 0; q < L.length - 1; q++) { tri(TL, L[q], L[q + 1]); tri(TR, Rr[q + 1], Rr[q]); }
          tri(TL, AP, [xm, yt]); tri(TR, [xm, yt], AP);
          tri([xl - 0.23, ys], L[0], TL);
          // two lancets under it, a mullion between, a roundel in the head
          b.box('wood_ashlar', [0.12, ys - y - 0.4, 0.2], { at: [xm, (y + 0.4 + ys) / 2, z] });
          const s2 = s / 2 - 0.08; for (const [a0, a1] of [[xl + 0.04, xm - 0.06], [xm + 0.06, xr - 0.04]]) { const [l2, r2] = arc(a0, a1, ys, s2, 4); for (let q = 0; q < l2.length - 1; q++) { seg(l2[q], l2[q + 1], 0.1, 0.22); seg(r2[q], r2[q + 1], 0.1, 0.22); } }
          const cy = ys + s * 0.58, rr = Math.min(0.3, s * 0.15); for (let q = 0; q < 10; q++) { const a0 = (q / 10) * 6.283, a1 = ((q + 1) / 10) * 6.283; seg([xm + Math.cos(a0) * rr, cy + Math.sin(a0) * rr], [xm + Math.cos(a1) * rr, cy + Math.sin(a1) * rr], 0.08, 0.22); }
        });
        // the entablature over this bay (round 10: its bronze cresting went, it never read at a phone's size)
        b.tinted(dark, () => b.box('wood_ashlar', [bw + 0.02, 0.36, 0.66], { at: [xm, yt + 0.18, z] }));
        b.tinted([0.95, 1.05, 0.85], () => b.box('wood_moss', [bw * (0.5 + R(k + 20) * 0.5), 0.07, 0.6], { at: [xm + (R(k + 22) - 0.5) * bw * 0.3, yt + 0.39, z] }));
        b.tinted([0.6, 0.82, 0.42], () => { for (let q = 0; q < 3; q++) { if (R(k * 7 + q) < 0.4) continue; const x = xm + (R(k * 7 + q + 30) - 0.5) * bw, L = 0.6 + R(k * 7 + q + 40) * 1.2; b.quad('leaves', [[x - 0.1, yt - L, z + 0.34], [x + 0.1, yt - L, z + 0.34], [x + 0.13, yt, z + 0.34], [x - 0.13, yt, z + 0.34]], [[0, 0], [1, 0], [1, 1], [0, 1]]); } });   // (ivy hanging off it)
      }
    } else if (p.k === 'wgate') {
      // the Root Granary's door (forest-2): a broken gateway of the empire's in under the roots, facing east into the glade;
      // five steps up out of the glade to its sill, the opening round-headed and black inside, the tithe-lamp a glint in
      // its dark; one jamb's top broken away; a great oak's roots over it and down its sides; a broken pillar by the steps
      // (`s`: its scale; the Greenwood's land has it there too, a little smaller, outdoor.js GRANARY_DOOR)
      const R = woodRnd(p.seed), X = p.x, Z = p.z, F = p.y, SC = p.s ?? 1.45, top = F + 1.4, gx0 = X - 2.1, gx1 = X - 4.8, gx = (gx0 + gx1) / 2, dep = gx0 - gx1, half = 1.3, jw = 1.5, ys = top + 2.1, yT = ys + half + 0.46;
      b.pushMatrix(new THREE.Matrix4().makeTranslation(X, F, Z).multiply(new THREE.Matrix4().makeScale(SC, SC, SC)).multiply(new THREE.Matrix4().makeTranslation(-X, -F, -Z)));   // (round 10: half again as big, to read at a phone's size)
      b.tinted([1.3, 1.3, 1.22], () => {   // (round 10: the steps pale, each tread's edge clear)
        for (let k = 0; k < 5; k++) { const yk = F + 0.28 * (k + 1); b.box('wood_ashlar', [0.42, yk - (F - 0.25), 3.4], { at: [X - 0.21 - 0.42 * k, (yk + F - 0.25) / 2, Z] }); }   // (the steps)
        b.box('wood_ashlar', [2.6, top - (F - 0.25), 3.6], { at: [X - 2.1 - 1.3 + 0.84, (top + F - 0.25) / 2, Z] });   // (the sill's landing, run in under the gate)
        for (const sg of [-1, 1]) b.box('wood_ashlar', [2.4, 1.2, 0.5], { at: [X - 1.2, F + 0.6, Z + sg * 1.95] });   // (cheek walls either side of the steps)
      });
      b.tinted([1.15, 1.17, 1.14], () => {
        for (const sg of [-1, 1]) { const brk = sg > 0 && R(1) < 0.8, hh = brk ? 2.6 : 3.8; b.box('wood_ashlar', [dep, hh, jw], { at: [gx, top + hh / 2, Z + sg * (half + jw / 2)] }); if (brk) for (let q = 0; q < 3; q++) b.box('wood_ashlar', [dep * (0.9 - q * 0.25), 0.5, jw * (0.8 - q * 0.2)], { at: [gx - q * 0.2, top + hh + 0.25 + q * 0.5, Z + sg * (half + jw / 2) - sg * q * 0.12] }); }
        // the round head, its voussoirs through the gate's depth
        for (let q = 0; q < 9; q++) { const a0 = (q / 9) * Math.PI, a1 = ((q + 1) / 9) * Math.PI, rr = half + 0.18, A = [Z + Math.cos(a0) * rr, ys + Math.sin(a0) * rr], B = [Z + Math.cos(a1) * rr, ys + Math.sin(a1) * rr], L = Math.hypot(B[0] - A[0], B[1] - A[1]);
          b.box('wood_ashlar', [dep + 0.1, 0.36, L + 0.04], { at: [gx, (A[1] + B[1]) / 2, (A[0] + B[0]) / 2], rot: [-Math.atan2(B[1] - A[1], B[0] - A[0]), 0, 0] }); }
        // the spandrels' face, the lintel course over the arch, the cornice; the right end's top fallen
        const xf = gx0 + 0.02, tri = (A, Bp, C) => { b.tri('wood_ashlar', [xf, A[1], A[0]], [xf, Bp[1], Bp[0]], [xf, C[1], C[0]], [A[0] * 0.5, A[1] * 0.5], [Bp[0] * 0.5, Bp[1] * 0.5], [C[0] * 0.5, C[1] * 0.5]); b.tri('wood_ashlar', [xf, A[1], A[0]], [xf, C[1], C[0]], [xf, Bp[1], Bp[0]], [A[0] * 0.5, A[1] * 0.5], [C[0] * 0.5, C[1] * 0.5], [Bp[0] * 0.5, Bp[1] * 0.5]); };
        const rr = half + 0.36, pts = []; for (let q = 0; q <= 8; q++) { const a = (q / 8) * Math.PI; pts.push([Z + Math.cos(a) * rr, ys + Math.sin(a) * rr]); }
        for (let q = 0; q < 4; q++) tri([Z + rr, yT], pts[q], pts[q + 1]); for (let q = 4; q < 8; q++) tri([Z - rr, yT], pts[q], pts[q + 1]);
        tri([Z + rr, yT], pts[4], [Z, yT]); tri([Z - rr, yT], [Z, yT], pts[4]);
        b.box('wood_ashlar', [dep, 0.7, 2 * (half + jw) - 0.8], { at: [gx, yT + 0.35, Z - 0.4] });
        b.box('wood_ashlar', [dep + 0.3, 0.22, 2 * (half + jw) - 1.3], { at: [gx + 0.05, yT + 0.81, Z - 0.65] });
      });
      cryptDark ||= new THREE.MeshBasicMaterial({ color: '#0d0a08' });
      b.box(cryptDark, [dep - 0.2, ys - top + half, 2 * half], { at: [gx - 0.2, (top + ys + half) / 2, Z] });   // (the dark inside, under the roots)
      // (round 10: and the opening's own black face just inside the ring, its round head and all, so it reads as a doorway
      // into the dark from any angle)
      { const xo = gx0 - 0.12, f = (A, Bq, C) => { b.tri(cryptDark, [xo, A[1], A[0]], [xo, Bq[1], Bq[0]], [xo, C[1], C[0]], [0, 0], [1, 0], [0, 1]); b.tri(cryptDark, [xo, A[1], A[0]], [xo, C[1], C[0]], [xo, Bq[1], Bq[0]], [0, 0], [0, 1], [1, 0]); };
        f([Z - half, top], [Z + half, top], [Z + half, ys]); f([Z - half, top], [Z + half, ys], [Z - half, ys]);
        for (let q = 0; q < 10; q++) { const a0 = (q / 10) * Math.PI, a1 = ((q + 1) / 10) * Math.PI; f([Z, ys], [Z + Math.cos(a0) * half, ys + Math.sin(a0) * half], [Z + Math.cos(a1) * half, ys + Math.sin(a1) * half]); } }
      b.box(tavernGlass, [0.14, 0.22, 0.14], { at: [gx0 - 1.5, top + 0.5, Z + 0.6] });   // (the tithe-lamp, still burning in there)
      // moss on its ledges; the oak behind it and its roots over the top and down the sides
      b.tinted([0.95, 1.05, 0.85], () => { b.box('wood_moss', [dep - 0.1, 0.08, 2 * (half + jw) - 1.4], { at: [gx, yT + 0.96, Z - 0.6] }); b.box('wood_moss', [2.4, 0.06, 3.3], { at: [X - 2.4, top + 0.04, Z] }); });
      b.tinted([0.62, 0.62, 0.56], () => b.tube('bark', [gx1 - 1.6, F + 0.2, Z + 0.4], [gx1 - 2.0, F + 6.5, Z + 0.9], 1.5, 1.0, { segments: 10 }));
      b.tinted([0.9, 1.0, 0.82], () => { for (let q = 0; q < 6; q++) { const zz = Z + (q - 2.5) * 0.9 + (R(q + 3) - 0.5) * 0.3, A = [gx1 - 1.4, yT + 1.6 + R(q + 5) * 0.8, zz * 0.3 + (Z + 0.4) * 0.7], Bq = [gx, yT + 1.0, zz], Cq = [gx0 + 0.15, yT - 0.2 - R(q + 9) * 0.6, zz + (R(q + 11) - 0.5) * 0.4];
        b.tube('wood_mossbark', A, Bq, 0.26, 0.18, { segments: 6 }); b.tube('wood_mossbark', Bq, Cq, 0.18, 0.06, { segments: 5 }); }
        for (const sg of [-1, 1]) { const zz = Z + sg * (half + jw + 0.1); b.tube('wood_mossbark', [gx1 - 1.2, yT + 0.8, zz - sg * 0.6], [gx, yT, zz], 0.3, 0.24, { segments: 6 }); b.tube('wood_mossbark', [gx, yT, zz], [gx0 + 0.3, F + 0.1, zz + sg * 0.5], 0.24, 0.08, { segments: 6 }); } });
      // a broken pillar by the steps, a fallen block
      b.tinted([0.92, 0.94, 0.9], () => { b.box('wood_ashlar', [0.8, 0.3, 0.8], { at: [X - 0.6, F + 0.15, Z + 2.9] }); b.lathe('wood_ashlar', [{ y: 0, r: 0.3 }, { y: 1.5, r: 0.28 }, { y: 1.9, r: 0.08 }], { segments: 10, at: [X - 0.6, F + 0.3, Z + 2.9], rot: [0, 0, 0.08] }); b.box('wood_ashlar', [1.1, 0.6, 0.7], { at: [X + 0.4, F + 0.22, Z - 2.9], rot: [0.12, 0.5, 0.1] }); });
      b.pop();
    } else if (p.k === 'wfalls') {
      // the falls past a glade's back corner (forest-1, behind the arcade): a face of dark rock stepping up and back under
      // moss, turned to the camera (local x along it, +z toward the camera), the water down a cleft in its middle in two
      // falls, a dark pool and its foam at the foot, the spray (convert.js: Luminati's mist emitter)
      const R = woodRnd(p.seed), w = p.w, FT = 7.2;
      b.push([p.x, p.y, p.z], Math.PI / 4);
      b.tinted([0.82, 0.84, 0.72], () => { for (let q = 0; q < 30; q++) { const tier = q % 3, u = (R(q) - 0.5) * (w - tier * 1.5), hh = 1.8 + R(q + 30) * 2.4 + tier * 0.6, ww = 1.4 + R(q + 60) * 1.6; if (Math.abs(u) < 0.9 + ww / 2 && tier < 2) continue;
        b.box('cliff', [ww, hh, 1.8 + R(q + 90) * 1.2], { at: [u, -0.4 + tier * 2.3 + hh / 2, -0.8 - tier * 1.3], rot: [(R(q + 180) - 0.5) * 0.2, (R(q + 120) - 0.5) * 0.5, (R(q + 150) - 0.5) * 0.2] }); }
        for (let q = 0; q < 3; q++) b.box('cliff', [2.4, 2.2, 1.6], { at: [(q - 1) * 1.6, 5.6 + q % 2 * 0.6, -4.2], rot: [0, R(q + 210) - 0.5, 0] }); });   // (the lip the water comes over)
      b.tinted([0.95, 1.08, 0.85], () => { for (let q = 0; q < 14; q++) { const tier = q % 3, u = (R(q + 200) - 0.5) * w; if (Math.abs(u) < 1.2) continue; b.box('wood_moss', [1.5 + R(q + 230) * 0.8, 0.14, 1.1], { at: [u, 1.6 + tier * 2.3 + R(q + 260) * 0.5, -0.5 - tier * 1.3] }); } });
      // (round 10: a falling sheet, not a card: it curls over the lip and drops, wider at its foot, its edges soft and torn,
      // white water streaming down it; foam heaped at its foot over a dark pool with its rings)
      woodFallTex ||= (() => { const c = document.createElement('canvas'); c.width = 32; c.height = 128; const g2 = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d')); g2.fillStyle = '#8eaaa2'; g2.fillRect(0, 0, 32, 128); for (let k = 0; k < 90; k++) { const xx = (k * 37) % 32, yy = (k * 53) % 128, L = 12 + (k % 5) * 9; g2.fillStyle = k % 3 ? 'rgba(244,250,246,0.7)' : 'rgba(58,80,74,0.5)'; g2.fillRect(xx, yy, 1 + (k % 2), L); g2.fillRect(xx, yy - 128, 1 + (k % 2), L); } const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 2); return t; })();
      woodFallMat ||= (() => {
        const c = document.createElement('canvas'); c.width = 32; c.height = 64; const g2 = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d')), img = g2.createImageData(32, 64);
        for (let j = 0; j < 64; j++) for (let i = 0; i < 32; i++) { const u = Math.abs((i + 0.5) / 32 - 0.5) * 2, torn = 0.78 + 0.18 * Math.sin(j * 0.9 + i * 0.3) * Math.sin(j * 0.37), a = Math.max(0, Math.min(1, (torn - u) / 0.22)) * (j < 3 ? j / 3 : 1), o = (j * 32 + i) * 4; img.data[o] = img.data[o + 1] = img.data[o + 2] = Math.round(255 * a); img.data[o + 3] = 255; }
        g2.putImageData(img, 0, 0); const at = new THREE.CanvasTexture(c);
        const m = new THREE.MeshBasicMaterial({ map: woodFallTex, alphaMap: at, color: '#dce8e2', transparent: true, depthWrite: false, side: THREE.DoubleSide }); WOOD_UNLIT.add(m); return m; })();
      { const path = [[0, FT + 0.15, -3.9], [0, FT + 0.3, -3.4], [0, FT - 0.4, -2.9], [0, FT - 2.2, -2.5], [0, 3.2, -1.9], [0, 1.2, -1.1], [0, 0.2, -0.4]], wAt = (k) => 1.0 + (k / (path.length - 1)) * 0.9;
        for (const [ux, sc] of [[0, 1], [-0.95, 0.42]]) for (let k = 0; k < path.length - 1; k++) { const A = path[k], B = path[k + 1], wa = wAt(k) * sc, wb = wAt(k + 1) * sc, va = 1 - k / (path.length - 1), vb = 1 - (k + 1) / (path.length - 1);
          if (sc < 1 && k < 2) continue;
          b.quad(woodFallMat, [[ux - wb / 2, B[1], B[2]], [ux + wb / 2, B[1], B[2]], [ux + wa / 2, A[1], A[2]], [ux - wa / 2, A[1], A[2]]], [[0, vb], [1, vb], [1, va], [0, va]]); } }
      woodPoolDark ||= (() => { const m = new THREE.MeshBasicMaterial({ color: '#1c2a22' }); WOOD_UNLIT.add(m); return m; })();
      woodFoam ||= (() => { const m = new THREE.MeshBasicMaterial({ color: '#e8f0ea', transparent: true, opacity: 0.55, depthWrite: false }); WOOD_UNLIT.add(m); return m; })();
      b.lathe(woodPoolDark, [{ y: 0, r: 0 }, { y: 0.001, r: 2.3 }], { segments: 20, at: [0, 0.04, 1.0], scale: [1.5, 1, 0.85] });
      b.tinted([0.9, 1.0, 0.95], () => b.lathe('wood_moss', [{ y: 0, r: 2.5 }, { y: 0.12, r: 2.3 }, { y: 0.13, r: 2.2 }], { segments: 20, at: [0, 0.0, 1.0], scale: [1.5, 1, 0.85] }));   // (its mossy lip)
      for (const [r0, y] of [[0.6, 0.06], [1.15, 0.055], [1.7, 0.05]]) { const N = 18; for (let q = 0; q < N; q++) { const a0 = (q / N) * 6.283, a1 = ((q + 1) / N) * 6.283; b.tube(woodFoam, [Math.cos(a0) * r0 * 1.5, y, 0.3 + Math.sin(a0) * r0 * 0.85], [Math.cos(a1) * r0 * 1.5, y, 0.3 + Math.sin(a1) * r0 * 0.85], 0.03, 0.03, { segments: 3 }); } }   // (its rings, out from the foot)
      for (let q = 0; q < 6; q++) b.lathe(woodFoam, [{ y: 0, r: 0.4 + R(q + 300) * 0.25 }, { y: 0.2 + R(q + 310) * 0.2, r: 0.25 }, { y: 0.32 + R(q + 310) * 0.2, r: 0 }], { segments: 8, at: [(R(q + 320) - 0.5) * 1.6, 0.03, -0.2 + R(q + 330) * 0.6] });   // (the foam heaped at its foot)
      b.pop();
    } else if (p.k === 'wlog') {
      // a fallen trunk along the wood's floor, half sunk, moss along its top, a broken end and a root-plate at the other
      const R = woodRnd(p.seed), c = Math.cos(p.rot || 0), s2 = Math.sin(p.rot || 0), L = p.len / 2, A = [p.x - c * L, p.y + p.r * 0.55, p.z - s2 * L], Bq = [p.x + c * L, p.y + p.r * 0.45, p.z + s2 * L];
      b.tinted([1.0, 1.1, 0.9], () => b.tube('wood_mossbark', A, Bq, p.r, p.r * 0.8, { segments: 8 }));
      b.tinted([0.95, 1.05, 0.85], () => b.tube('wood_moss', [A[0], A[1] + p.r * 0.55, A[2]], [Bq[0], Bq[1] + p.r * 0.45, Bq[2]], p.r * 0.55, p.r * 0.45, { segments: 6 }));
      b.tinted([0.6, 0.56, 0.5], () => { for (let k = 0; k < 5; k++) { const a = (k / 5) * 6.28 + R(k), rr = p.r * (1.6 + R(k + 5) * 0.8); b.tube('bark', A, [A[0] - c * 0.3 + Math.cos(a) * rr * 0.3, A[1] + Math.sin(a) * rr, A[2] - s2 * 0.3 + Math.cos(a) * rr * 0.9], p.r * 0.25, 0.05, { segments: 4 }); } });   // (the root-plate torn up with it)
    } else if (p.k === 'pile') {
      // a pile: a round post driven into the harbour bed, its head carried up as the rail's post on a back edge, a turn of
      // rope round it; on a near edge only its head, proud of the deck
      const top = p.back ? FL + 1.12 : FL + 0.62, at0 = on(p, 0, 0, p.out * 0.12), R = (k) => ((Math.imul(p.seed + k * 977, 0x9e3779b1) >>> 0) % 1000) / 1000;
      b.tinted(DOCK_WOOD_DARK, () => b.tube('furniture_wood', [at0[0], -0.4, at0[2]], [at0[0], top, at0[2]], p.back ? 0.16 : 0.13, p.back ? 0.15 : 0.12, { segments: 8 }));
      b.tinted([0.36, 0.42, 0.34], () => b.tube('furniture_wood', [at0[0], DOCK_WL - 0.2, at0[2]], [at0[0], DOCK_WL + 0.06, at0[2]], 0.145, 0.14, { segments: 8 }));   // (green with weed where the tide wets it)
      b.tinted(DOCK_WOOD, () => b.lathe('furniture_wood', [{ y: 0, r: 0.13 }, { y: 0.04, r: 0.1 }, { y: 0.06, r: 0 }], { segments: 8, at: [at0[0], top, at0[2]] }));
      if (p.back ? R(1) < 0.4 : R(1) < 0.75) b.tinted(DOCK_ROPE, () => { for (const y of p.back ? [FL + 0.62] : [FL + 0.3, FL + 0.44]) b.lathe('linen', [{ y: 0, r: 0.15 }, { y: 0.08, r: 0.155 }], { segments: 8, at: [at0[0], y, at0[2]] }); });   // (two turns of rope on a near pile's head)
    } else if (p.k === 'bollard') {
      // an iron bollard at a near edge, a mooring line's turns on it
      b.tinted(TAV_IRON, () => { b.lathe('metal', [{ y: 0, r: 0.2 }, { y: 0.06, r: 0.16 }, { y: 0.3, r: 0.13 }, { y: 0.36, r: 0.19 }, { y: 0.42, r: 0.17 }, { y: 0.44, r: 0 }], { segments: 10, at: on(p, 0, FL, -p.out * 0.3) }); });
      b.tinted(DOCK_ROPE, () => b.lathe('linen', [{ y: 0, r: 0.16 }, { y: 0.1, r: 0.16 }], { segments: 10, at: on(p, 0, FL + 0.12, -p.out * 0.3) }));
    } else if (p.k === 'lamppost') {
      // a lamp on its post: a squared timber a man and a half high, an arm out at the top, the lantern hung on it, lit
      dockPost ||= new THREE.MeshBasicMaterial({ color: '#2a2019' });   // (round 4: unlit, its own lamp a hand from it lit the post orange its length)
      b.box(dockPost, [0.2, 2.75, 0.2], { at: [p.x, FL + 1.375, p.z] });
      b.box(dockPost, [0.34, 0.3, 0.34], { at: [p.x, FL + 0.15, p.z] });
      b.box(dockPost, [0.12, 0.12, 0.85], { at: [p.x, FL + 2.62, p.z + 0.38] });
      b.box(dockPost, [0.08, 0.5, 0.08], { at: [p.x, FL + 2.38, p.z + 0.2], rot: [0.75, 0, 0] });   // (its brace)
      dockHalo ||= LIGHT ? lampHalo() : (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g2 = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d')), gr = g2.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,190,120,0.55)'); gr.addColorStop(0.35, 'rgba(255,170,90,0.18)'); gr.addColorStop(1, 'rgba(255,160,80,0)'); g2.fillStyle = gr; g2.fillRect(0, 0, 64, 64); return new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }); })();
      { const h = new THREE.Sprite(dockHalo); h.position.set(p.x, FL + 2.17, p.z + 0.68); h.scale.setScalar(1.9); loose.push(h); }   // (a soft halo in the damp air round the lantern: round 4)
      b.tinted(TAV_IRON, () => { b.box('metal', [0.3, 0.04, 0.3], { at: [p.x, FL + 2.36, p.z + 0.68] }); b.box('metal', [0.32, 0.05, 0.32], { at: [p.x, FL + 1.98, p.z + 0.68] }); for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.box('metal', [0.03, 0.38, 0.03], { at: [p.x + dx * 0.14, FL + 2.17, p.z + 0.68 + dz * 0.14] }); b.lathe('metal', [{ y: 0, r: 0.18 }, { y: 0.12, r: 0.05 }, { y: 0.2, r: 0 }], { segments: 8, at: [p.x, FL + 2.37, p.z + 0.68] }); b.box('metal', [0.02, 0.14, 0.02], { at: [p.x, FL + 2.55, p.z + 0.68] }); });
      b.box(tavernGlass, [0.24, 0.34, 0.24], { at: [p.x, FL + 2.17, p.z + 0.68] });
    } else if (p.k === 'fishcrate') {
      // a crate of the catch: low, open, silver fish packed in it head to tail, two fallen out on the boards
      const R = (k) => ((Math.imul(p.seed + k * 977, 0x9e3779b1) >>> 0) % 1000) / 1000, c = Math.cos(p.rot || 0), sn = Math.sin(p.rot || 0), at = (lx, y, lz) => [p.x + lx * c + lz * sn, y, p.z - lx * sn + lz * c], ry = [0, p.rot || 0, 0];
      b.tinted(DOCK_WOOD, () => { b.box('furniture_wood', [1.1, 0.06, 0.72], { at: at(0, FL + 0.04, 0), rot: ry }); for (const sg of [-1, 1]) { b.box('furniture_wood', [1.1, 0.3, 0.06], { at: at(0, FL + 0.17, sg * 0.33), rot: ry }); b.box('furniture_wood', [0.06, 0.3, 0.72], { at: at(sg * 0.52, FL + 0.17, 0), rot: ry }); } });
      b.tinted([1.25, 1.32, 1.4], () => { for (let k = 0; k < 7; k++) { const lx = -0.36 + (k % 4) * 0.24 + (R(k) - 0.5) * 0.06, lz = (k < 4 ? -0.13 : 0.13) + (R(k + 9) - 0.5) * 0.06; b.lathe('metal', [{ y: -0.2, r: 0.0 }, { y: -0.12, r: 0.06 }, { y: 0.08, r: 0.07 }, { y: 0.2, r: 0.0 }], { segments: 7, at: at(lx, FL + 0.27, lz), rot: [Math.PI / 2, (p.rot || 0) + (R(k + 3) - 0.5) * 0.6, 0] }); } });
      b.tinted([1.2, 1.28, 1.36], () => { for (let k = 0; k < 2; k++) b.lathe('metal', [{ y: -0.2, r: 0.0 }, { y: -0.12, r: 0.06 }, { y: 0.08, r: 0.07 }, { y: 0.2, r: 0.0 }], { segments: 7, at: at(0.7 + k * 0.2, FL + 0.06, 0.45 - k * 0.3), rot: [0, 0, Math.PI / 2 + R(k + 20) * 1.2] }); });
    } else if (p.k === 'rope') {
      // a coil of rope on the boards, three turns flat, its end trailing
      b.tinted([0.86, 0.66, 0.4], () => {
        for (const [r, y] of [[0.46, 0.07], [0.31, 0.07], [0.42, 0.18]]) { const N = 18;   // (round 3: a flat spiral, its rings apart, one turn over: a raised stack read as a straw hat; round 4 thicker, warmer)
 for (let q = 0; q < N; q++) { const a0 = (q / N) * Math.PI * 2, a1 = ((q + 1) / N) * Math.PI * 2; b.tube('linen', [p.x + Math.cos(a0) * r, FL + y, p.z + Math.sin(a0) * r], [p.x + Math.cos(a1) * r, FL + y, p.z + Math.sin(a1) * r], 0.085, 0.085, { segments: 6 }); } }
        b.tube('linen', [p.x + 0.46, FL + 0.06, p.z], [p.x + 1.0, FL + 0.05, p.z + 0.42], 0.06, 0.06, { segments: 5 });
      });
      b.tinted([0.36, 0.27, 0.17], () => { const N = 14; for (let q = 0; q < N; q++) { const a0 = (q / N) * Math.PI * 2, a1 = ((q + 1) / N) * Math.PI * 2; b.tube('linen', [p.x + Math.cos(a0) * 0.17, FL + 0.06, p.z + Math.sin(a0) * 0.17], [p.x + Math.cos(a1) * 0.17, FL + 0.06, p.z + Math.sin(a1) * 0.17], 0.075, 0.075, { segments: 6 }); } });   // (the inner turn, in the coil's shadow)
    } else if (p.k === 'net') {
      // a net heaped on the boards to dry: its mesh in a low mound, the cork floats along its edge
      const c = Math.cos(p.rot || 0), sn = Math.sin(p.rot || 0), hgt = (lx, lz) => { const d = Math.hypot(lx / 0.78, lz / 0.58); return Math.max(0, 1 - d) * (0.42 + 0.1 * Math.sin(lx * 9 + lz * 4)) + Math.max(0, 1 - d) * 0.06 * Math.sin(lz * 14); }, at = (lx, lz) => [p.x + lx * c + lz * sn, FL + 0.03 + hgt(lx, lz), p.z - lx * sn + lz * c];   // (round 4: heaped in folds, not a mat)
      b.tinted([0.3, 0.25, 0.19], () => { const G = 6, pt = (a, k) => at((a / G) * 0.78, (k / G) * 0.58); for (let a = -G; a < G; a++) for (let k = -G; k < G; k++) { const q = [pt(a, k), pt(a + 1, k), pt(a + 1, k + 1), pt(a, k + 1)].map((v) => [v[0], v[1] - 0.025, v[2]]); b.quad('linen', q, [[0, 0], [1, 0], [1, 1], [0, 1]]); } });   // (the heap's body, tarred dark under the mesh)
      b.tinted([0.66, 0.56, 0.4], () => {   // (round 1: a tarred mesh, not grey hatching; round 3, a mid grey-brown so it's seen)
        for (let k = -4; k <= 4; k++) { const lz = k * 0.13; for (let a = -6; a < 6; a++) b.tube('linen', at(a * 0.13, lz), at((a + 1) * 0.13, lz), 0.012, 0.012, { segments: 3 }); }
        for (let a = -6; a <= 6; a++) { const lx = a * 0.13; for (let k = -4; k < 4; k++) b.tube('linen', at(lx, k * 0.13), at(lx, (k + 1) * 0.13), 0.012, 0.012, { segments: 3 }); }
      });
      b.tinted([1.3, 0.98, 0.56], () => { for (let a = -6; a <= 6; a += 2) b.lathe('furniture_wood', [{ y: 0, r: 0.07 }, { y: 0.06, r: 0.085 }, { y: 0.13, r: 0 }], { segments: 6, at: at(a * 0.13, 0.55) }); });   // (the cork floats, bigger)
    } else if (p.k === 'rowboat') {
      // a boat tied up off the deck's edge, sitting in the water: a flat bottom, raked sides, a thwart, the oars shipped
      const c = Math.cos(p.rot || 0), sn = Math.sin(p.rot || 0), at = (lx, y, lz) => [p.x + lx * c + lz * sn, y + DOCK_WL - 0.44, p.z - lx * sn + lz * c], ry = [0, p.rot || 0, 0];   // (afloat at the harbour's level)
      b.tinted([0.22, 0.18, 0.15], () => {   // (round 4: darker, she read pale and flat)
        b.box('furniture_wood', [2.4, 0.08, 0.7], { at: at(0, 0.36, 0), rot: ry });
        for (const sg of [-1, 1]) b.box('furniture_wood', [2.6, 0.36, 0.07], { at: at(0, 0.55, sg * 0.42), rot: [sg * 0.35, p.rot || 0, 0] });
        b.box('furniture_wood', [0.07, 0.38, 0.86], { at: at(-1.28, 0.56, 0), rot: [0, p.rot || 0, 0.45] });   // (the transom)
        for (const sg of [-1, 1]) b.box('furniture_wood', [0.9, 0.38, 0.07], { at: at(1.5, 0.58, sg * 0.24), rot: [sg * 0.3, (p.rot || 0) - sg * 0.5, 0] });   // (her bow, drawn to a point)
        b.box('furniture_wood', [0.1, 0.5, 0.1], { at: at(1.9, 0.68, 0), rot: [0, p.rot || 0, -0.4] });   // (the stem)
      });
      b.tinted([0.5, 0.42, 0.34], () => { for (const lx of [-0.8, -0.3, 0.2, 0.7]) b.box('furniture_wood', [0.06, 0.06, 0.8], { at: at(lx, 0.44, 0), rot: ry }); });   // (her ribs)
      b.tinted([0.86, 0.74, 0.56], () => { b.box('furniture_wood', [2.66, 0.06, 0.08], { at: at(0, 0.75, 0.5), rot: ry }); b.box('furniture_wood', [2.66, 0.06, 0.08], { at: at(0, 0.75, -0.5), rot: ry }); b.box('furniture_wood', [0.24, 0.05, 0.84], { at: at(0.1, 0.62, 0), rot: ry }); });   // (the gunwales lit, the thwart)
      b.tinted(DOCK_WOOD, () => { for (const sg of [-1, 1]) b.box('furniture_wood', [2.0, 0.04, 0.06], { at: at(-0.1, 0.66, sg * 0.18), rot: [0, (p.rot || 0) + sg * 0.06, 0] }); });   // (the oars shipped)
      b.tinted(DOCK_ROPE, () => b.tube('linen', at(-1.3, 0.72, 0), at(-1.9, FL + 0.6 - DOCK_WL, 0), 0.03, 0.03, { segments: 4 }));   // (her painter up to the deck)
    } else if (p.k === 'crane') {
      // the wharf's derrick: a squared mast on a crib of timbers, its jib out over the water, a load hung in a net
      dockCrane ||= new THREE.MeshBasicMaterial({ color: '#3a3029' });   // (round 4: plain dark timber, unlit: lamps by it read it as a glowing red tower)
      b.box(dockPost || (dockPost = new THREE.MeshBasicMaterial({ color: '#2a2019' })), [1.4, 0.36, 1.4], { at: [p.x, FL + 0.18, p.z] }); b.box(dockPost, [1.0, 0.24, 1.0], { at: [p.x, FL + 0.48, p.z] });
      b.box(dockCrane, [0.3, 4.4, 0.3], { at: [p.x, FL + 2.5, p.z] });
      b.box(dockCrane, [0.2, 0.2, 3.4], { at: [p.x, FL + 4.3, p.z - 1.05], rot: [-0.32, 0, 0] });   // (the jib, out over the water behind)
      for (const sg of [-1, 1]) b.box(dockCrane, [0.1, 1.5, 0.1], { at: [p.x + sg * 0.32, FL + 1.1, p.z + 0.32], rot: [0.35, 0, sg * 0.25] });   // (its stays)
      b.tinted(DOCK_ROPE, () => { b.tube('linen', [p.x, FL + 4.76, p.z - 2.55], [p.x, FL + 1.6, p.z - 2.55], 0.03, 0.03, { segments: 4 }); b.tube('linen', [p.x, FL + 4.2, p.z], [p.x, FL + 4.76, p.z - 2.55], 0.025, 0.025, { segments: 4 }); });
      b.tinted([0.46, 0.42, 0.36], () => b.lathe('linen', [{ y: 0, r: 0.1 }, { y: 0.22, r: 0.48 }, { y: 0.6, r: 0.42 }, { y: 0.78, r: 0.1 }, { y: 0.8, r: 0 }], { segments: 10, at: [p.x, FL + 0.8, p.z - 2.55] }));   // (the load in its net, swung out over the water)
    } else if (p.k === 'merlons') {
      // ── the ramparts (docs/ramparts-dungeon.md): the parapet's crenellations, a merlon a tile, kept low (a hand over the
      // coping) so a figure at the parapet is never hidden; the coping's lit edge
      const len = Math.hypot(p.x1 - p.x0, p.z1 - p.z0), q = { n: p.n, x: (p.x0 + p.x1) / 2, z: (p.z0 + p.z1) / 2 }, TOPY = 1.5;
      b.tinted([1.08, 1.08, 1.1], () => b.box('rampart_wall', sz(q, len, 0.08, 1.06), { at: on(q, 0, TOPY + 0.04, 0.5) }));
      b.tinted([0.95, 0.95, 0.98], () => { for (let t = 0.5; t < len; t += 1.5) b.box('rampart_wall', sz(q, 0.7, 0.46, 0.8), { at: on(q, t - len / 2, TOPY + 0.31, 0.55) }); });   // (round 2: a hand taller)
    } else if (DEEP && p.k === 'walldrop') {   // (the AAA look's `deep`: its own wall's face, and a town under it)
    } else if (p.k === 'walldrop') {
      // the town wall's face going down from the parapet into the mist: sheer ashlar, a buttress every four tiles, and the
      // mist closing over it from below (a hanging sheet a tile out, clear at the top and thick at the bottom)
      const len = Math.hypot(p.x1 - p.x0, p.z1 - p.z0), q = { n: p.n, x: (p.x0 + p.x1) / 2, z: (p.z0 + p.z1) / 2 }, LOW = -14;
      b.tinted([0.82, 0.84, 0.88], () => { b.box('rampart_wall', sz(q, len, -LOW, 1.0), { at: on(q, 0, LOW / 2, 0.5) }); for (let t = 2; t < len - 1; t += 4) b.box('rampart_wall', sz(q, 0.9, -LOW - 0.6, 0.7), { at: on(q, t - len / 2, LOW / 2 - 0.3, 1.3) }); });
      b.tinted([1.12, 1.12, 1.14], () => { b.box('rampart_wall', sz(q, len, 0.22, 0.22), { at: on(q, 0, -0.9, 1.08) }); b.box('rampart_wall', sz(q, len, 0.16, 0.16), { at: on(q, 0, -4.2, 1.05) }); });   // (round 2: two string courses, lit along their tops)
      cryptDark ||= new THREE.MeshBasicMaterial({ color: '#0d0a08' });
      for (let t = 4; t < len - 1; t += 4) for (const y of [-2.4, -6.2]) b.box(cryptDark, sz(q, 0.14, 0.7, 0.04), { at: on(q, t - len / 2, y, 1.01) });   // (arrow slits between the buttresses)
      rampFog ||= (() => { const c = document.createElement('canvas'); c.width = 4; c.height = 64; const g2 = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d')), gr = g2.createLinearGradient(0, 0, 0, 64); gr.addColorStop(0, '#000'); gr.addColorStop(0.07, '#555'); gr.addColorStop(0.25, '#ddd'); gr.addColorStop(1, '#fff'); g2.fillStyle = gr; g2.fillRect(0, 0, 4, 64); const t = new THREE.CanvasTexture(c); t.magFilter = t.minFilter = THREE.LinearFilter; return new THREE.MeshBasicMaterial({ color: '#7a8a9e', alphaMap: t,   // (round 2: a pale fog the wall fades into within its top quarter, not a dark stone run to the frame's edge)
 transparent: true, depthWrite: false, side: THREE.DoubleSide }); })();
      const o = on(q, 0, 0, 2.2), y0 = LOW, y1 = 0.9, h2 = len / 2 + 2;
      const C = q.n === 'z' ? [[o[0] - h2, y1, o[2]], [o[0] + h2, y1, o[2]], [o[0] + h2, y0, o[2]], [o[0] - h2, y0, o[2]]] : [[o[0], y1, o[2] - h2], [o[0], y1, o[2] + h2], [o[0], y0, o[2] + h2], [o[0], y0, o[2] - h2]];
      b.quad(rampFog, C, [[0, 1], [1, 1], [1, 0], [0, 0]]);
    } else if (p.k === 'fartower') {
      // a tower of the town's wall standing up out of the mist, far off: a round shaft from far below, a crenellated
      // crown, a conical slate roof, a lit slit or two
      const S = p.s || 1, R0 = 2.2 * S, base = -22, top = p.low ? -2.2 - S : 2.6 * S + 1.4, R = (k) => ((Math.imul(p.seed + k * 977, 0x9e3779b1) >>> 0) % 1000) / 1000;
      const F = p.low ? 1.25 : 1;   // (a low one out in the drop paler, in the mist)
      b.tinted([0.78 * F, 0.8 * F, 0.86 * F], () => { b.lathe('rampart_wall', [{ y: 0, r: R0 * 1.12 }, { y: 0.4, r: R0 }, { y: top - base, r: R0 }, { y: top - base + 0.01, r: 0 }], { segments: 16, at: [p.x, base, p.z] }); });
      b.tinted([0.86, 0.88, 0.92], () => { b.lathe('rampart_wall', [{ y: 0, r: R0 }, { y: 0.3, r: R0 * 1.14 }, { y: 0.9, r: R0 * 1.14 }, { y: 0.91, r: 0 }], { segments: 16, at: [p.x, top, p.z] }); for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2; b.box('rampart_wall', [0.6, 0.6, 0.5], { at: [p.x + Math.cos(a) * R0 * 1.08, top + 1.2, p.z + Math.sin(a) * R0 * 1.08], rot: [0, -a, 0] }); } });
      b.tinted([0.62, 0.66, 0.76], () => b.lathe('roof_slate', [{ y: 0, r: R0 * 1.02 }, { y: R0 * 1.9, r: 0.08 }, { y: R0 * 2.0, r: 0 }], { segments: 16, at: [p.x, top + 0.9, p.z] }));
      for (let k = 0; k < 2; k++) { const a = (0.25 + R(k) * 0.5) * Math.PI, y = top - 1.5 - k * 2.4; b.box(tavernGlass, [0.18, 0.5, 0.12], { at: [p.x + Math.cos(a) * R0, y, p.z + Math.sin(a) * R0] }); }
    } else if (p.k === 'torchpole') {
      // a torch on an iron pole at a terrace's corner, its basket burning
      b.tinted(TAV_IRON, () => { b.tube('metal', [p.x, FL, p.z], [p.x, FL + 2.1, p.z], 0.05, 0.04, { segments: 6 }); b.lathe('metal', [{ y: 0, r: 0.22 }, { y: 0.06, r: 0.2 }, { y: 0.08, r: 0 }], { segments: 8, at: [p.x, FL, p.z] }); b.lathe('metal', [{ y: 0, r: 0.06 }, { y: 0.18, r: 0.17 }, { y: 0.3, r: 0.19 }], { segments: 8, at: [p.x, FL + 2.08, p.z] }); });
      b.box(tavernGlass, [0.22, 0.3, 0.22], { at: [p.x, FL + 2.48, p.z] }); b.box(tavernGlass, [0.12, 0.2, 0.12], { at: [p.x + 0.04, FL + 2.7, p.z - 0.02] });
    } else if (p.k === 'oven') {
      // a bakers' oven built out into the street (round 1: "a fire between crates"): a stone footing, the brick dome a man's
      // height, an arched mouth glowing deep inside, a chimney stub, split logs stacked beside it, loaves on a board
      b.tinted([0.92, 0.9, 0.88], () => b.box('rampart_wall', [2.4, 0.7, 2.0], { at: [p.x, FL + 0.35, p.z] }));
      b.tinted([1.18, 0.72, 0.52], () => b.lathe('rampart_wall', [{ y: 0, r: 1.05 }, { y: 0.45, r: 1.0 }, { y: 0.85, r: 0.78 }, { y: 1.12, r: 0.42 }, { y: 1.22, r: 0 }], { segments: 16, at: [p.x, FL + 0.7, p.z] }));
      cryptDark ||= new THREE.MeshBasicMaterial({ color: '#0d0a08' });
      b.lathe(cryptDark, [{ y: 0, r: 0 }, { y: 0.001, r: 0.38 }, { y: 0.02, r: 0.38 }, { y: 0.021, r: 0 }], { segments: 12, at: [p.x, FL + 1.05, p.z + 0.99], rot: [Math.PI / 2, 0, 0] });
      b.box(cryptDark, [0.76, 0.36, 0.02], { at: [p.x, FL + 0.88, p.z + 0.99] });   // (the arched mouth)
      tavernEmber ||= new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff6a20').multiplyScalar(1.6), fog: false });
      b.box(tavernEmber, [0.62, 0.22, 0.03], { at: [p.x, FL + 0.8, p.z + 0.98] }); b.box(tavernEmber, [0.42, 0.16, 0.03], { at: [p.x - 0.06, FL + 0.98, p.z + 0.98] });   // (round 2: the mouth bright)
      b.tinted([0.86, 0.52, 0.4], () => b.box('rampart_wall', [0.36, 0.5, 0.36], { at: [p.x + 0.35, FL + 2.0, p.z - 0.3] }));   // (its chimney stub)
      b.tinted([0.62, 0.48, 0.34], () => { for (let r = 0; r < 3; r++) for (let k = 0; k < 4 - r; k++) b.tube('furniture_wood', [p.x + 1.45, FL + 0.14 + r * 0.24, p.z - 0.5 + k * 0.26 + r * 0.13], [p.x + 2.4, FL + 0.14 + r * 0.24, p.z - 0.5 + k * 0.26 + r * 0.13], 0.12, 0.12, { segments: 6 }); });   // (split logs)
      b.tinted([0.76, 0.6, 0.42], () => b.box('furniture_wood', [1.1, 0.06, 0.5], { at: [p.x - 1.75, FL + 0.9, p.z + 0.3] }));
      b.tinted([1.05, 0.72, 0.42], () => { for (let k = 0; k < 4; k++) b.lathe('linen', [{ y: 0, r: 0.14 }, { y: 0.08, r: 0.13 }, { y: 0.12, r: 0 }], { segments: 8, at: [p.x - 2.15 + k * 0.26, FL + 0.93, p.z + 0.3] }); });   // (the loaves on their board)
    } else if (p.k === 'fleetsea') {
      // (v1.166, the Seventh Tower's roof: docs/highmarch-floor2-proposal.md §6) the salt marsh at high water far below the
      // tower, the drowned fleet riding in it: one dark sheet at p.y over the whole floor and well past it (the void past
      // the roof's parapet shows it), a breath of the walls' mist a little over it
      const PD = 60, W = p.W, D = p.D;
      fleetWater ||= new THREE.MeshStandardMaterial({ color: '#16222e', roughness: 0.32, metalness: 0.1 });
      const sea = new THREE.Mesh(new THREE.PlaneGeometry(W + 2 * PD, D + 2 * PD), fleetWater); sea.rotation.x = -Math.PI / 2; sea.position.set(W / 2, p.y, D / 2); sea.receiveShadow = true; sea.castShadow = false; if (DEEP) own.push(...seaOf(sea, W + 2 * PD, D + 2 * PD)); sea.updateMatrixWorld(true); loose.push(sea);   // (loose: whole, no shadow of its own)
      fleetHaze ||= new THREE.MeshBasicMaterial({ color: '#3c4a5a', transparent: true, opacity: 0.32, depthWrite: false });
      const haze = new THREE.Mesh(new THREE.PlaneGeometry(W + 2 * PD, D + 2 * PD), fleetHaze); haze.rotation.x = -Math.PI / 2; haze.position.set(W / 2, p.y + 1.6, D / 2); haze.castShadow = haze.receiveShadow = false; haze.updateMatrixWorld(true); loose.push(haze);
    } else if (p.k === 'fleethull') {
      // one of the drowned fleet's ships riding below the tower (`lit`: her stern-lantern burning, as long as the song
      // holds them; out once Lucan sits down, hybrid.js): a tarred hull with a raised stern, two masts with their yards,
      // rags of sail, the lantern on its post at the taffrail. In her own frame (x stern-ward), turned p.ry, scaled p.s
      const S = p.s || 1, c = Math.cos(p.ry || 0), sn = Math.sin(p.ry || 0);
      b.pushMatrix(new THREE.Matrix4().makeTranslation(p.x, p.y, p.z).multiply(new THREE.Matrix4().makeRotationY(p.ry || 0)).multiply(new THREE.Matrix4().makeScale(S, S, S)));
      b.tinted([0.5, 0.44, 0.38], () => {   // (round 1: at a third of the wood's own tone the hulls went to black on the black water)
        b.box('furniture_wood', [4.4, 1.1, 1.3], { at: [0, 0.15, 0] });   // (her body, low in the water)
        b.box('furniture_wood', [1.1, 0.7, 0.9], { at: [-2.6, 0.32, 0], rot: [0, 0, 0.18] });   // (the bow running up and in)
        b.box('furniture_wood', [1.3, 0.8, 1.36], { at: [1.65, 0.95, 0] });   // (the stern castle)
      });
      b.tinted([0.5, 0.46, 0.4], () => { b.box('furniture_wood', [4.2, 0.06, 1.18], { at: [-0.1, 0.66, 0] }); b.box('furniture_wood', [1.24, 0.06, 1.24], { at: [1.65, 1.36, 0] }); });   // (her decks, salt-grey)
      b.tinted([0.4, 0.36, 0.32], () => {
        for (const [x, h] of [[-0.9, 3.4], [0.5, 2.6]]) { b.tube('furniture_wood', [x, 0.66, 0], [x, 0.66 + h, 0], 0.07, 0.05, { segments: 6 }); b.box('furniture_wood', [0.08, 0.08, 1.7 * (h / 3.4)], { at: [x, 0.66 + h * 0.82, 0] }); }
        b.tube('furniture_wood', [-2.9, 0.62, 0], [-3.9, 1.1, 0], 0.05, 0.03, { segments: 5 });   // (the bowsprit)
      });
      b.tinted([0.56, 0.6, 0.56], () => { b.box('linen', [0.04, 1.1, 1.2], { at: [-0.9, 3.0, 0.05], rot: [0.12, 0, 0] }); b.box('linen', [0.04, 0.7, 0.8], { at: [0.5, 2.5, -0.04], rot: [-0.1, 0, 0] }); });   // (rags of sail)
      b.tinted(TAV_IRON, () => b.tube('metal', [2.32, 1.36, 0], [2.32, 2.2, 0], 0.035, 0.03, { segments: 5 }));
      b.box(p.lit ? (tavernGlass ||= new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffb45e').multiplyScalar(2.2), fog: false })) : cryptDark, [0.26, 0.32, 0.26], { at: [2.32, 2.34, 0] });   // (the stern-lantern)
      b.pop();
      if (p.lit) { const L = new THREE.PointLight('#ffb060', 3.2, 6.5, 2); L.position.set(p.x + c * 2.32 * S, p.y + 2.5 * S, p.z - sn * 2.32 * S); loose.push(L); }   // (its pool on the water and the hull)
    } else if (p.k === 'harbourmist') {
      // the harbour's mist: one sheet over the water at a hand over its surface, clear at the decks' edges and thick from
      // six tiles out (its alpha by each tile's distance from a deck: convert.js docksDress), faded out at the sheet's own
      // edges (round 3: a hard wedge)
      const PD = 40, W = p.W, D = p.D, GW = W + 2 * PD, GD = D + 2 * PD, c = document.createElement('canvas'); c.width = GW; c.height = GD;   // (round 4: the sheet runs far past the level, thick there: the level's edge showed as a wedge of bare plane)
      const g2 = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d')), img = g2.createImageData(GW, GD);
      for (let j = 0; j < GD; j++) for (let i = 0; i < GW; i++) { const li = i - PD, lj = j - PD, inl = li >= 0 && lj >= 0 && li < W && lj < D, d = inl ? +p.rows[lj][li] : 9, a = Math.max(0, Math.min(1, (d - 0.6) / 6)) * (p.coast ? (inl ? 0.36 : 0) : lookOn('water') ? 0.24 : 0.62), o = (j * GW + i) * 4; img.data[o] = img.data[o + 1] = img.data[o + 2] = Math.round(255 * a); img.data[o + 3] = 255; }
      g2.putImageData(img, 0, 0); const tex = new THREE.CanvasTexture(c); tex.magFilter = tex.minFilter = THREE.LinearFilter;
      const mat = dockMist = new THREE.MeshBasicMaterial({ color: p.coast ? COAST_MIST : '#46566a', alphaMap: tex, transparent: true, depthWrite: false }); own.push(mat, tex);   // (the perf pass: a level's own, disposed with it)
      const mist = new THREE.Mesh(new THREE.PlaneGeometry(GW, GD), mat); mist.rotation.x = -Math.PI / 2; mist.position.set(W / 2, DOCK_WL + 0.08, D / 2); mist.updateMatrixWorld(true);
      furn.push(mist);
      // and the harbour's far water under it, past the level's edges, at the surface's level and in its body's tone
      // (the coast's: the level's own water past its edges, as the Tidemark overland's sea sheet is (seaAir: its material's
      // copy, every uniform the level's, its shore one texel of open deep water), a frame round the level so the water in it
      // isn't laid twice; the perf pass: the coast's sea in tiles to a wide margin cost a third of its triangles)
      const wm = p.coast || lookOn('water') ? game?.world?.water?.material : null;   // (the AAA look's water: a wharf's and a mole's too, where the sea ended in a white line two tiles out and flat mist began)
      if (wm) {
        const fm = wm.clone(); for (const k of Object.keys(wm.uniforms)) fm.uniforms[k] = wm.uniforms[k];
        seaDeep ||= Object.assign(new THREE.DataTexture(new Uint8Array([255, 255, 128, 128]), 1, 1), { needsUpdate: true });
        fm.uniforms.uShore = { value: seaDeep }; fm.uniforms.uShoreRect = { value: new THREE.Vector4(0, 0, 0, 0) }; waterSea(wm.uniforms, fm.uniforms); own.push(fm);
        const pos = [], y = DOCK_WL, q4 = (x0, z0, x1, z1) => pos.push(x0, y, z0, x0, y, z1, x1, y, z1, x0, y, z0, x1, y, z1, x1, y, z0);
        q4(-PD, -PD, W + PD, 0); q4(-PD, D, W + PD, D + PD); q4(-PD, 0, 0, D); q4(W, 0, W + PD, D);
        const g2 = new THREE.BufferGeometry(); g2.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        g2.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(pos.length).map((_, k) => (k % 3 === 1 ? 1 : 0)), 3));
        g2.setAttribute('aTop', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3).fill(1), 1));
        const sheet = new THREE.Mesh(g2, fm); sheet.name = 'ember:coastsea'; sheet.frustumCulled = false; sheet.renderOrder = game.world.water.object?.renderOrder ?? 0; sheet.receiveShadow = true; loose.push(sheet);
      } else {
      const farMat = new THREE.MeshBasicMaterial({ color: p.coast ? COAST_FAR : '#141b22' }); own.push(farMat);
      const far = new THREE.Mesh(new THREE.PlaneGeometry(GW, GD), farMat); far.rotation.x = -Math.PI / 2; far.position.set(W / 2, DOCK_WL - 0.03, D / 2); far.updateMatrixWorld(true);
      furn.push(far);
      }
    } else if (p.k === 'lampglint') {
      // a lamp's light broken on the water past the deck's edge: six warm streaks across the line of sight, shorter and
      // fainter going out from the edge (p.out: which way the water lies)
      dockGlint ||= new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffb060').multiplyScalar(0.55), transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
      const R = (k) => ((Math.imul(p.seed + k * 977, 0x9e3779b1) >>> 0) % 1000) / 1000;
      for (let k = 0; k < 6; k++) {
        const w = 0.55 - k * 0.06 + R(k) * 0.2, d = k * 0.3 + R(k + 7) * 0.08, s2 = (R(k + 3) - 0.5) * 0.3;
        b.box(dockGlint, p.along ? [w, 0.01, 0.07] : [0.07, 0.01, w], { at: p.along ? [p.x + s2, DOCK_WL + 0.03, p.z + p.out * d] : [p.x + p.out * d, DOCK_WL + 0.03, p.z + s2] });
      }
    } else if (p.k === 'reeds') {
      // a clump of reeds against the back piles, standing out of the water
      const R = (k) => ((Math.imul(p.seed + k * 977, 0x9e3779b1) >>> 0) % 1000) / 1000;
      b.tinted([0.24, 0.28, 0.16], () => { for (let k = 0; k < 34; k++) { const a = R(k) * 6.28, r = R(k + 11) * 0.5, x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r, hh = 1.1 + R(k + 5) * 0.8, lean = (R(k + 9) - 0.5) * 0.5; b.tube('leaves', [x, DOCK_WL - 0.05, z], [x + lean, DOCK_WL + hh, z + lean * 0.5], 0.032, 0.008, { segments: 3 }); } });   // (round 4: taller, darker, more: unseen against the water)   // (thin dark blades: round 2, round ones read as cabbages)
      b.tinted([0.55, 0.42, 0.28], () => { for (let k = 0; k < 3; k++) { const x = p.x + (R(k + 20) - 0.5) * 0.4, z = p.z + (R(k + 23) - 0.5) * 0.4; b.lathe('linen', [{ y: 0, r: 0.03 }, { y: 0.16, r: 0.035 }, { y: 0.2, r: 0 }], { segments: 5, at: [x, DOCK_WL + 0.6 + R(k + 26) * 0.35, z] }); } });   // (bulrush heads)
    } else if (p.k === 'bonering') {
      // the ossuary's floor (round 18): a square panel of the floor's flags, a tenth paler, laid square to the room inside a
      // pale limestone kerb, a ledger with a brass cross at its middle. (Every round thing read as something else: a
      // crosshatch as wicker, a dashed ring as a spell circle, joint rings as a coin or a manhole cover, wedges ringed by
      // bone ends as a summoning circle beside the foes' red rings)
      const H = (p.r || 1.5) + 0.2, y = FL + 0.016;
      b.tinted([0.36, 0.34, 0.32], () => b.box('crypt_cap', [2 * H, 0.012, 2 * H], { at: [p.x, FL + 0.006, p.z] }));   // (the joints: a dark bed under the flags)
      const cells = 3, w = (2 * H - 0.08) / cells;
      for (let a = 0; a < cells; a++) for (let c = 0; c < cells; c++) {
        if (a === 1 && c === 1) continue;
        const tone = 1.06 + (((a * 5 + c * 3) % 4) * 0.025);
        b.tinted([tone, tone, tone], () => b.box('crypt_flag', [w - 0.06, 0.03, w - 0.06], { at: [p.x - H + 0.04 + w * (a + 0.5), y, p.z - H + 0.04 + w * (c + 0.5)] }));
      }
      b.tinted([1.32, 1.3, 1.24], () => b.box('crypt_cap', [w - 0.06, 0.035, w - 0.06], { at: [p.x, y + 0.002, p.z] }));   // (the ledger at its middle)
      cryptBrass ||= new THREE.MeshBasicMaterial({ color: new THREE.Color('#a8853f') });
      b.box(cryptBrass, [0.07, 0.03, 0.62], { at: [p.x, y + 0.02, p.z + 0.02] }); b.box(cryptBrass, [0.36, 0.03, 0.07], { at: [p.x, y + 0.02, p.z - 0.14] });
      b.tinted([1.42, 1.4, 1.36], () => { for (const sg of [-1, 1]) { b.box('crypt_cap', [2 * H + 0.4, 0.06, 0.2], { at: [p.x, FL + 0.03, p.z + sg * (H + 0.1)] }); b.box('crypt_cap', [0.2, 0.06, 2 * H + 0.4], { at: [p.x + sg * (H + 0.1), FL + 0.03, p.z] }); } });   // (the kerb, pale limestone)
    } else if (p.k === 'skullpile') {
      // a pyramid of skulls stacked against the wall's foot: four, three, two, one
      let q = 0;
      for (const [n, y] of [[4, 0.12], [3, 0.34], [2, 0.56], [1, 0.78]]) for (let k = 0; k < n; k++) skull(b, p, (k - (n - 1) / 2) * 0.26, FL + y, 0.13, 0.28 + (q++ % 2) * 0.04);
    } else if (p.k === 'rood') {
      // the chantry's cross over its altar, a unit and a fifth tall, dull gilt on a dark board
      b.tinted([0.3, 0.22, 0.16], () => b.box('furniture_wood', sz(p, 1.0, 1.4, 0.05), { at: on(p, 0, p.y, 0.04) }));   // (a dark panel behind it: round 9)
      cryptBrass ||= new THREE.MeshBasicMaterial({ color: new THREE.Color('#a8853f') });
      b.tinted([0.42, 0.33, 0.2], () => { b.box('metal', sz(p, 0.24, 1.28, 0.04), { at: on(p, 0, p.y, 0.075) }); b.box('metal', sz(p, 0.88, 0.24, 0.04), { at: on(p, 0, p.y + 0.24, 0.075) }); });   // (its dark edge)
      b.box(cryptBrass, sz(p, 0.17, 1.2, 0.05), { at: on(p, 0, p.y, 0.09) }); b.box(cryptBrass, sz(p, 0.8, 0.17, 0.05), { at: on(p, 0, p.y + 0.24, 0.09) });   // (round 14: brass, not a flat gold: it read as UI; round 15, lit brass went dark, unseen)
    } else if (p.k === 'footcandles') {
      // at the bay's foot: candle stubs left burning, in their own wax
      const R = (k) => ((Math.imul(p.seed + k * 977, 0x9e3779b1) >>> 0) % 1000) / 1000;
      b.tinted([1.05, 1.0, 0.92], () => b.box('crypt_cap', sz(p, 0.95, 0.12, 0.42), { at: on(p, 0, FL + 0.06, 0.3) }));   // (a stone step, the stubs on it in their wax: round 5, loose ones read as sparkle)
      for (let k = 0; k < 4; k++) {
        const u = -0.33 + k * 0.22 + (R(k) - 0.5) * 0.06, v = 0.24 + R(k + 3) * 0.12, h = 0.1 + R(k + 5) * 0.18;
        b.tinted([1.15, 1.1, 0.96], () => { b.lathe('linen', [{ y: 0, r: 0.08 }, { y: 0.02, r: 0.06 }, { y: 0.03, r: 0 }], { segments: 8, at: on(p, u, FL + 0.12, v) }); b.lathe('linen', [{ y: 0, r: 0.045 }, { y: h, r: 0.04 }], { segments: 7, capTop: true, at: on(p, u, FL + 0.12, v) }); });
        b.box(tavernGlass, [0.04, 0.07, 0.04], { at: on(p, u, FL + 0.12 + h + 0.05, v) });
      }
    } else if (p.k === 'footbones') {
      // a few of the dead's bones swept to the wall's foot, a skull among them
      b.tinted([0.8, 0.75, 0.66], () => { for (const [u0, u1, v0, v1] of [[-0.3, 0.12, 0.2, 0.42], [-0.22, 0.2, 0.42, 0.22], [-0.05, 0.3, 0.3, 0.34]]) b.tube('linen', on(p, u0, FL + 0.06, v0), on(p, u1, FL + 0.08, v1), 0.05, 0.045, { segments: 6 }); });   // (round 5: toned to old bone; round 8, one tight heap against the wall's foot)
      skull(b, p, 0.28, FL + 0.14, 0.15, 0.3);
    } else if (p.k === 'fallenslab') {
      // a slab fallen from a shelf, leaning on the wall, its name to the room
      b.tinted([1.25, 1.2, 1.1], () => b.box('crypt_cap', sz(p, 0.82, 0.58, 0.07), { at: on(p, 0.1, FL + 0.27, 0.22), rot: p.n === 'z' ? [-0.32, 0, 0] : [0, 0, 0.32] }));
      b.tinted([0.32, 0.31, 0.3], () => { for (const dy of [0.1, 0, -0.1]) b.box('crypt_cap', sz(p, 0.44, 0.03, 0.01), { at: on(p, 0.1, FL + 0.27 + dy, 0.26 - dy * 0.32) , rot: p.n === 'z' ? [-0.32, 0, 0] : [0, 0, 0.32] }); });
    } else if (p.k === 'candlestand') {
      // a low iron pricket by the altar, three candles on it
      b.tinted(TAV_IRON, () => { b.tube('metal', [p.x, FL, p.z], [p.x, FL + 0.9, p.z], 0.04, 0.03, { segments: 6 }); b.lathe('metal', [{ y: 0, r: 0.2 }, { y: 0.03, r: 0.2 }, { y: 0.04, r: 0 }], { segments: 10, at: [p.x, FL, p.z] }); b.lathe('metal', [{ y: 0, r: 0.05 }, { y: 0.03, r: 0.2 }, { y: 0.06, r: 0.21 }], { segments: 10, at: [p.x, FL + 0.9, p.z] }); });
      for (const [du, dv, h] of [[-0.1, 0, 0.24], [0.08, -0.05, 0.32], [0.03, 0.09, 0.18]]) {
        b.tinted([1.2, 1.15, 1.0], () => b.lathe('linen', [{ y: 0, r: 0.04 }, { y: h, r: 0.036 }], { segments: 7, capTop: true, at: [p.x + du, FL + 0.95, p.z + dv] }));
        b.box(tavernGlass, [0.065, 0.13, 0.065], { at: [p.x + du, FL + 0.95 + h + 0.08, p.z + dv] });
      }
    } else if (p.k === 'candelabra') {
      // an iron candle-stand, a man's height: three feet, the stem, a bar across with five candles burning (the palace's
      // gilt, a knop on its stem and its feet scrolled out wider)
      b.tinted(p.gilt ? [1, 1, 1] : TAV_IRON, () => {
        const M = p.gilt ? 'palace_gilt' : 'metal';
        for (let k = 0; k < 3; k++) { const a = (k / 3) * Math.PI * 2; b.box(M, [p.gilt ? 0.46 : 0.36, 0.05, 0.06], { at: [p.x + Math.cos(a) * 0.15, FL + 0.03, p.z + Math.sin(a) * 0.15], rot: [0, -a, 0] }); }
        b.tube(M, [p.x, FL, p.z], [p.x, FL + 1.85, p.z], 0.045, 0.035, { segments: 6 });
        if (p.gilt) for (const y of [0.55, 1.25]) b.lathe(M, [{ y: -0.06, r: 0.04 }, { y: 0, r: 0.1 }, { y: 0.06, r: 0.04 }], { segments: 8, at: [p.x, FL + y, p.z] });
        b.box(M, [1.0, 0.05, 0.05], { at: [p.x, FL + 1.85, p.z] });
        for (const u of [-0.45, -0.22, 0, 0.22, 0.45]) b.lathe(M, [{ y: 0, r: 0.03 }, { y: 0.04, r: 0.08 }, { y: 0.06, r: 0.08 }], { segments: 8, at: [p.x + u, FL + 1.87, p.z] });
      });
      for (const [u, h] of [[-0.45, 0.2], [-0.22, 0.28], [0, 0.34], [0.22, 0.26], [0.45, 0.18]]) {
        b.tinted([1.2, 1.15, 1.0], () => b.lathe('linen', [{ y: 0, r: 0.035 }, { y: h, r: 0.032 }], { segments: 7, capTop: true, at: [p.x + u, FL + 1.92, p.z] }));
        b.box(tavernGlass, [0.065, 0.13, 0.065], { at: [p.x + u, FL + 1.92 + h + 0.08, p.z] });   // (round 10: half again as big, the light's source at a phone's size)
      }
    } else if (p.k === 'urns') {
      // the family's urns: two or three, their own shapes, lidded
      const R = (k) => ((Math.imul(p.seed + k * 977, 0x9e3779b1) >>> 0) % 1000) / 1000, n = 2 + (R(1) < 0.5 ? 1 : 0);
      for (let k = 0; k < n; k++) {
        // (round 2: squat and buff, a dark mouth: thin dark ones read as little figures)
        const a = R(k + 3) * 6.28, d = k ? 0.42 : 0, ux = p.x + Math.cos(a) * d, uz = p.z + Math.sin(a) * d, H = 0.42 + R(k + 5) * 0.2, W = 0.27 + R(k + 9) * 0.06;
        b.tinted(R(k + 7) < 0.5 ? [1.38, 1.08, 0.74] : [1.28, 1.12, 0.88], () => b.lathe('crypt_cap', [{ y: 0, r: W * 0.55 }, { y: 0.05, r: W * 0.7 }, { y: H * 0.45, r: W }, { y: H * 0.85, r: W * 0.62 }, { y: H, r: W * 0.66 }], { segments: 12, at: [ux, FL, uz] }));
        b.tinted([1.2, 1.12, 0.98], () => b.lathe('crypt_cap', [{ y: 0, r: W * 0.7 }, { y: 0.05, r: W * 0.62 }, { y: 0.1, r: W * 0.2 }, { y: 0.16, r: 0 }], { segments: 10, at: [ux, FL + H, uz] }));   // (a lid: open mouths read as black holes from above, round 7)
      }
    } else if (p.k === 'bonepile') {
      // a heap of the dead the shelves no longer hold: skulls and the long bones (round 14: four in a tight heap, not a scatter)
      const R = (k) => ((Math.imul(p.seed + k * 977, 0x9e3779b1) >>> 0) % 1000) / 1000, q = { x: p.x, z: p.z, n: 'z' };
      b.tinted(BONE_TINT, () => { for (let k = 0; k < 4; k++) { const a = R(k) * 6.28, l = 0.26 + R(k + 9) * 0.1, cx = p.x + (R(k + 3) - 0.5) * 0.3, cz = p.z + (R(k + 5) - 0.5) * 0.3; b.tube('linen', [cx - Math.cos(a) * l, FL + 0.06 + k * 0.025, cz - Math.sin(a) * l], [cx + Math.cos(a) * l, FL + 0.08 + k * 0.02, cz + Math.sin(a) * l], 0.035, 0.035, { segments: 5 }); } });
      for (const [u, v, y] of [[-0.12, 0.08, 0.1], [0.16, -0.06, 0.1], [0.02, 0.0, 0.3]].slice(0, 2 + (R(1) < 0.6 ? 1 : 0))) skull(b, q, u, FL + y, 0.12, v);
    } else if (p.k === 'offering') {
      // the family's table of offerings, against the wall: a stone slab on two blocks, bowls, a wreath gone brown, a candle
      const y = FL + 0.82;
      b.tinted([1.05, 1.02, 0.96], () => { b.box('crypt_cap', sz(p, 2.0, 0.12, 0.8), { at: on(p, 0, y, 0.45) }); for (const sg of [-1, 1]) b.box('crypt_cap', sz(p, 0.3, 0.76, 0.6), { at: on(p, sg * 0.7, FL + 0.38, 0.45) }); });
      for (const [u, r] of [[-0.6, 0.16], [-0.2, 0.12], [0.62, 0.14]]) b.tinted([0.9, 0.66, 0.48], () => b.lathe('furniture_wood', [{ y: 0, r: r * 0.6 }, { y: 0.08, r }, { y: 0.1, r: r * 0.92 }], { segments: 10, at: on(p, u, y + 0.06, 0.5) }));
      b.tinted([0.55, 0.42, 0.25], () => { for (let k = 0; k < 10; k++) { const a = (k / 10) * 6.28, a2 = ((k + 1) / 10) * 6.28; b.tube('leaves', on(p, 0.2 + Math.cos(a) * 0.2, y + 0.08, 0.5 + Math.sin(a) * 0.2), on(p, 0.2 + Math.cos(a2) * 0.2, y + 0.08, 0.5 + Math.sin(a2) * 0.2), 0.05, 0.05, { segments: 5 }); } });
      b.tinted([1.2, 1.15, 1.0], () => b.lathe('linen', [{ y: 0, r: 0.045 }, { y: 0.3, r: 0.04 }], { segments: 7, capTop: true, at: on(p, 0.85, y + 0.06, 0.35) }));
      b.box(tavernGlass, [0.05, 0.1, 0.05], { at: on(p, 0.85, y + 0.42, 0.35) });
    } else if (p.k === 'altar') {
      // the chantry's altar: a stone table, a red frontal hung on it and a white cloth over, the relic in its casket, two
      // tall candlesticks
      const y = FL + 1.0;
      b.tinted([1.02, 1.0, 0.95], () => { b.box('crypt_cap', sz(p, 2.3, 1.0, 1.0), { at: on(p, 0, FL + 0.5, 0.6) }); b.box('crypt_cap', sz(p, 2.5, 0.1, 1.12), { at: on(p, 0, y + 0.05, 0.6) }); });
      b.tinted([0.62, 0.14, 0.13], () => b.box('cloth_red', sz(p, 1.5, 0.78, 0.02), { at: on(p, 0, FL + 0.6, 1.12) }));
      b.tinted([1.2, 1.18, 1.1], () => { b.box('linen', sz(p, 2.4, 0.02, 0.5), { at: on(p, 0, y + 0.11, 0.6) }); b.box('linen', sz(p, 1.5, 0.12, 0.02), { at: on(p, 0, y + 0.06, 1.13) }); });
      cryptBrass ||= new THREE.MeshBasicMaterial({ color: new THREE.Color('#a8853f') });   // (round 15: a gilt that reads in the dark, a step under the hatchments' gold)
      cryptGold ||= new THREE.MeshBasicMaterial({ color: new THREE.Color('#d4a640').multiplyScalar(0.85) });
      { b.box(cryptBrass, sz(p, 0.5, 0.3, 0.3), { at: on(p, 0, y + 0.27, 0.5) }); for (const sg of [-1, 1]) b.box(cryptGold, sz(p, 0.54, 0.05, 0.22), { at: on(p, 0, y + 0.48, 0.5 + sg * 0.07), rot: p.n === 'z' ? [sg * 0.6, 0, 0] : [0, 0, -sg * 0.6] }); }   // (the casket, gilt, its gabled lid)
      for (const sg of [-1, 1]) {
        b.tinted([1.2, 0.95, 0.5], () => b.lathe('metal', [{ y: 0, r: 0.1 }, { y: 0.04, r: 0.06 }, { y: 0.5, r: 0.03 }, { y: 0.54, r: 0.07 }], { segments: 8, at: on(p, sg * 0.85, y + 0.11, 0.55) }));
        b.tinted([1.2, 1.15, 1.0], () => b.lathe('linen', [{ y: 0, r: 0.04 }, { y: 0.3, r: 0.036 }], { segments: 7, capTop: true, at: on(p, sg * 0.85, y + 0.65, 0.55) }));
        b.box(tavernGlass, [0.05, 0.09, 0.05], { at: on(p, sg * 0.85, y + 1.0, 0.55) });
      }
    } else if (p.k === 'pbanner') {
      // ── the Seventh's Palace (convert.js palaceRun, PALACE_3D; docs/art-critic-pass-palace.md) ──────────────────────
      // a banner hung in a bay from a gilt rod under the arch: the cloth to a figure's shoulder, its foot cut in two tails,
      // a gilt border; the household's a gold laurel and a crown on blue, a legion's a gilt eagle over its tablet
      const L0 = p.look || 0, K = p.big ? 1.12 : 1, W = 1.3 * K, top = CR_SPRING + 0.9, len = 2.5 * K, bot = top - len, v = 0.22;
      const C = PAL_BANNER[L0 % PAL_BANNER.length];
      b.box('palace_gilt', sz(p, W + 0.45, 0.07, 0.07), { at: on(p, 0, top + 0.05, v) });
      for (const sg of [-1, 1]) { b.lathe('palace_gilt', [{ y: -0.06, r: 0.03 }, { y: 0, r: 0.08 }, { y: 0.08, r: 0.06 }, { y: 0.16, r: 0 }], { segments: 8, at: on(p, sg * (W / 2 + 0.24), top + 0.02, v) }); b.box('palace_gilt', sz(p, 0.04, 0.4, 0.04), { at: on(p, sg * (W / 2 + 0.05), top + 0.24, v - 0.08), rot: tilt(p, sg * 0.5) }); }   // (its finials, its cords up to the wall)
      b.tinted(C, () => {
        b.box('palace_weave', sz(p, W, len - 0.42, 0.035), { at: on(p, 0, top - (len - 0.42) / 2, v) });
        for (const sg of [-1, 1]) b.box('palace_weave', sz(p, W * 0.4, 0.44, 0.035), { at: on(p, sg * W * 0.3, bot + 0.2, v) });   // (the two tails, the notch between)
      });
      b.box('palace_gilt', sz(p, W + 0.02, 0.07, 0.045), { at: on(p, 0, top - 0.06, v + 0.005) });
      for (const sg of [-1, 1]) { b.box('palace_gilt', sz(p, 0.06, len - 0.1, 0.045), { at: on(p, sg * (W / 2 - 0.03), top - (len - 0.1) / 2, v + 0.005) }); b.box('palace_gilt', sz(p, W * 0.4, 0.05, 0.045), { at: on(p, sg * W * 0.3, bot + 0.02, v + 0.005) }); }
      const cy = top - 0.95 * K, dv = v + 0.03;
      if (!L0) {
        // the household's: a laurel wreath, ten leaves round, its ribbon tails; a crown over it
        for (let k = 0; k < 12; k++) { if (k === 3) continue; const a = (k / 12) * Math.PI * 2 - Math.PI / 2, r = 0.3 * K; b.box('palace_gilt', sz(p, 0.15 * K, 0.07 * K, 0.02), { at: on(p, Math.cos(a) * r, cy + Math.sin(a) * r, dv), rot: tilt(p, a + Math.PI / 2 + 0.5) }); }
        for (const sg of [-1, 1]) b.box('palace_gilt', sz(p, 0.05, 0.26 * K, 0.02), { at: on(p, sg * 0.1, cy - 0.42 * K, dv), rot: tilt(p, sg * 0.35) });
        b.box('palace_gilt', sz(p, 0.42 * K, 0.1 * K, 0.025), { at: on(p, 0, cy + 0.52 * K, dv) });
        for (const du of [-0.17, 0, 0.17]) b.box('palace_gilt', sz(p, 0.07 * K, du ? 0.16 * K : 0.22 * K, 0.025), { at: on(p, du * K, cy + (du ? 0.63 : 0.66) * K, dv) });
      } else {
        // a legion's: a gilt eagle, its wings up, over the legion's tablet (its number in three bars)
        b.box('palace_gilt', sz(p, 0.12, 0.34, 0.025), { at: on(p, 0, cy + 0.1, dv) });
        for (const sg of [-1, 1]) { b.box('palace_gilt', sz(p, 0.4, 0.09, 0.025), { at: on(p, sg * 0.2, cy + 0.24, dv), rot: tilt(p, sg * 0.55) }); b.box('palace_gilt', sz(p, 0.22, 0.07, 0.025), { at: on(p, sg * 0.36, cy + 0.42, dv), rot: tilt(p, sg * 1.1) }); }
        b.box('palace_gilt', sz(p, 0.1, 0.09, 0.025), { at: on(p, 0.03, cy + 0.32, dv) });
        b.tinted([0.3, 0.26, 0.22], () => b.box('palace_cap', sz(p, 0.62, 0.26, 0.025), { at: on(p, 0, cy - 0.32, dv) }));
        for (let k = 0; k < 1 + (p.seed % 3); k++) b.box('palace_gilt', sz(p, 0.05, 0.17, 0.03), { at: on(p, -0.08 + k * 0.1, cy - 0.32, dv + 0.005) });
      }
    } else if (p.k === 'pwindow') {
      // a tall round-headed window: marble jambs and an arch of voussoirs, a gilt keystone, leaded lights, the hour's sky
      // through them (palaceSky: frame() turns it with the hour, so a day reads as day and a dusk as dusk; the yard's lit
      // from inside, warm); the household's blue drapes tied back either side; where its light lands, a patch on the floor
      // barred by its leading
      const W = 1.15, R = W / 2, sill = FL + 1.0, H = 1.9, ty = sill + H, glass = p.lit ? (palaceLit ||= new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffb060').multiplyScalar(1.15), fog: false })) : palaceSkyMat();
      b.box(glass, sz(p, W, H, 0.02), { at: on(p, 0, sill + H / 2, 0.03) });
      b.lathe(glass, [{ y: 0, r: 0 }, { y: 0.001, r: R }, { y: 0.02, r: R }, { y: 0.021, r: 0 }], { segments: 16, at: on(p, 0, ty, 0.028), rot: p.n === 'z' ? [Math.PI / 2, 0, 0] : [0, 0, -Math.PI / 2] });
      b.tinted([0.12, 0.11, 0.1], () => {   // (the leading)
        b.box('metal', sz(p, 0.05, H + R * 0.95, 0.04), { at: on(p, 0, sill + (H + R * 0.95) / 2, 0.06) });
        for (const k of [0.33, 0.66, 1]) b.box('metal', sz(p, W, 0.04, 0.04), { at: on(p, 0, sill + H * k, 0.06) });
      });
      b.tinted([1.16, 1.13, 1.06], () => {
        for (const sg of [-1, 1]) b.box('palace_cap', sz(p, 0.24, H + 0.05, 0.3), { at: on(p, sg * (R + 0.12), sill + H / 2, 0.15) });
        b.box('palace_cap', sz(p, W + 0.6, 0.14, 0.42), { at: on(p, 0, sill - 0.05, 0.21) });
        const N = 9; for (let k = 0; k < N; k++) { const t0 = (k / N) * Math.PI, t1 = ((k + 1) / N) * Math.PI, rr = R + 0.12, u0 = Math.cos(t0) * rr, y0 = ty + Math.sin(t0) * rr, u1 = Math.cos(t1) * rr, y1 = ty + Math.sin(t1) * rr; b.box('palace_cap', sz(p, Math.hypot(u1 - u0, y1 - y0) + 0.03, 0.24, 0.3), { at: on(p, (u0 + u1) / 2, (y0 + y1) / 2, 0.15), rot: tilt(p, -Math.atan2(y1 - y0, u1 - u0)) }); }
      });
      b.box('palace_gilt', sz(p, 0.2, 0.3, 0.34), { at: on(p, 0, ty + R + 0.14, 0.17) });
      b.tinted(PAL_BANNER[0], () => { for (const sg of [-1, 1]) { b.box('palace_weave', sz(p, 0.34, 1.6, 0.1), { at: on(p, sg * (R + 0.46), ty - 0.55, 0.32) }); b.box('palace_weave', sz(p, 0.22, 1.25, 0.1), { at: on(p, sg * (R + 0.42), sill - 0.0, 0.32), rot: tilt(p, -sg * 0.12) }); } });
      for (const sg of [-1, 1]) { b.box('palace_gilt', sz(p, 0.3, 0.06, 0.13), { at: on(p, sg * (R + 0.45), ty - 1.36, 0.33) }); b.box('palace_gilt', sz(p, W + 1.4, 0.06, 0.06), { at: on(p, 0, ty + R + 0.36, 0.34) }); }   // (the tie-backs, the rail)
      palacePatch ||= new THREE.MeshBasicMaterial({ color: new THREE.Color(p.lit ? '#ffb060' : '#e8d4b0'), map: barPatch(), transparent: true, opacity: 0.32, depthWrite: false, fog: false, blending: THREE.AdditiveBlending });
      if (!p.lit) { const C0 = on(p, -0.8, FL + 0.02, 0.45), C1 = on(p, 0.8, FL + 0.02, 0.45), C2 = on(p, 0.8, FL + 0.02, 2.3), C3 = on(p, -0.8, FL + 0.02, 2.3); b.quad(palacePatch, p.n === 'z' ? [C3, C2, C1, C0] : [C0, C1, C2, C3], p.n === 'z' ? [[0, 0], [1, 0], [1, 1], [0, 1]] : [[0, 1], [1, 1], [1, 0], [0, 0]]); }
    } else if (p.k === 'parms') {
      // the household's arms carved over a bay: a marble cartouche, the shield on it blue, its border and the laurel gilt,
      // a crown over the whole
      const y = FL + 2.1;
      b.tinted([1.14, 1.1, 1.04], () => b.lathe('palace_cap', [{ y: 0, r: 0 }, { y: 0.001, r: 0.6 }, { y: 0.07, r: 0.6 }, { y: 0.071, r: 0 }], { segments: 18, at: on(p, 0, y, 0.04), rot: p.n === 'z' ? [Math.PI / 2, 0, 0] : [0, 0, -Math.PI / 2], scale: p.n === 'z' ? [1, 1, 1.28] : [1.28, 1, 1] }));
      b.tinted(PAL_BANNER[0], () => { b.box('palace_weave', sz(p, 0.62, 0.5, 0.04), { at: on(p, 0, y + 0.1, 0.12) }); b.box('palace_weave', sz(p, 0.44, 0.44, 0.04), { at: on(p, 0, y - 0.15, 0.12), rot: tilt(p, Math.PI / 4) }); });
      b.box('palace_gilt', sz(p, 0.68, 0.06, 0.05), { at: on(p, 0, y + 0.36, 0.14) });
      for (const sg of [-1, 1]) { b.box('palace_gilt', sz(p, 0.05, 0.52, 0.05), { at: on(p, sg * 0.32, y + 0.1, 0.14) }); b.box('palace_gilt', sz(p, 0.05, 0.46, 0.05), { at: on(p, sg * 0.16, y - 0.3, 0.14), rot: tilt(p, sg * 0.79) }); }
      for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2, r = 0.13; b.box('palace_gilt', sz(p, 0.08, 0.04, 0.03), { at: on(p, Math.cos(a) * r, y + 0.08 + Math.sin(a) * r, 0.155), rot: tilt(p, a + 1.9) }); }
      b.box('palace_gilt', sz(p, 0.5, 0.1, 0.06), { at: on(p, 0, y + 0.84, 0.1) }); for (const du of [-0.2, 0, 0.2]) b.box('palace_gilt', sz(p, 0.08, du ? 0.16 : 0.22, 0.06), { at: on(p, du, y + 0.98, 0.1) });
    } else if (p.k === 'pstandard') {
      // a legion's standard on a weighted foot: the pole, its phalerae, a crossbar with the colours hung from it, fringed,
      // tassels at its ends, a gilt eagle over all (the legions': convert.js PALACE_3D.standard)
      const C = PAL_BANNER[(p.look || 1) % PAL_BANNER.length], top = FL + 3.5, cb = top - 0.45;   // (round 1: taller, its colours bigger: at 0.9 a unit it read as a street sign)
      b.tinted([0.55, 0.45, 0.3], () => { b.lathe('metal', [{ y: 0, r: 0.34 }, { y: 0.1, r: 0.32 }, { y: 0.16, r: 0.2 }, { y: 0.26, r: 0.08 }], { segments: 12, at: [p.x, FL, p.z] }); });
      b.tube('palace_gilt', [p.x, FL + 0.2, p.z], [p.x, top, p.z], 0.04, 0.035, { segments: 6 });
      for (const y of [1.15, 1.45, 1.75]) b.lathe('palace_gilt', [{ y: 0, r: 0 }, { y: 0.001, r: 0.11 }, { y: 0.03, r: 0.1 }, { y: 0.031, r: 0 }], { segments: 10, at: [p.x, FL + y, p.z + 0.045], rot: [Math.PI / 2, 0, 0] });
      b.box('palace_gilt', [1.35, 0.07, 0.07], { at: [p.x, cb, p.z] });
      b.tinted(C, () => b.box('palace_weave', [1.2, 1.35, 0.035], { at: [p.x, cb - 0.7, p.z + 0.05] }));
      b.box('palace_gilt', [1.22, 0.07, 0.045], { at: [p.x, cb - 1.38, p.z + 0.05] });
      for (let k = 0; k < 11; k++) b.box('palace_gilt', [0.03, 0.14, 0.03], { at: [p.x - 0.57 + k * 0.114, cb - 1.47, p.z + 0.05] });
      for (const sg of [-1, 1]) b.lathe('palace_gilt', [{ y: 0, r: 0.05 }, { y: 0.06, r: 0.03 }, { y: 0.2, r: 0.05 }, { y: 0.22, r: 0 }], { segments: 7, at: [p.x + sg * 0.7, cb - 0.25, p.z] });
      b.tinted([1.3, 1.2, 1.0], () => b.box('palace_cap', [0.62, 0.3, 0.04], { at: [p.x, cb - 0.62, p.z + 0.075] }));
      for (const sg of [-1, 1]) b.box('palace_gilt', [0.42, 0.09, 0.04], { at: [p.x + sg * 0.2, cb - 0.25, p.z + 0.075], rot: [0, 0, sg * 0.5] });   // (its eagle's wings on the cloth)   // (the legion's tablet on its colours)
      b.box('palace_gilt', [0.14, 0.24, 0.12], { at: [p.x, top + 0.12, p.z] });
      for (const sg of [-1, 1]) b.box('palace_gilt', [0.3, 0.07, 0.05], { at: [p.x + sg * 0.15, top + 0.22, p.z], rot: [0, 0, -sg * 0.6] });
    } else if (p.k === 'column') {
      // a column out on the floor: a porphyry plinth, a marble shaft with a gilt capital, a gilt urn on it
      b.box('palace_porphyry', [0.72, 0.32, 0.72], { at: [p.x, FL + 0.16, p.z] });
      b.tinted([1.15, 1.12, 1.06], () => {
        b.lathe('palace_cap', [{ y: 0, r: 0.36 }, { y: 0.08, r: 0.36 }, { y: 0.14, r: 0.31 }, { y: 0.2, r: 0.29 }, { y: 2.0, r: 0.25 }, { y: 2.06, r: 0.28 }], { segments: 14, at: [p.x, FL + 0.32, p.z] });   // (round 1: stouter, a post at 0.4 across)
        b.box('palace_cap', [0.62, 0.1, 0.62], { at: [p.x, FL + 2.62, p.z] });
      });
      b.lathe('palace_gilt', [{ y: 0, r: 0.22 }, { y: 0.16, r: 0.3 }, { y: 0.2, r: 0.31 }], { segments: 12, at: [p.x, FL + 2.38, p.z] });
      b.tinted([0.72, 0.62, 0.5], () => b.lathe('palace_gilt', [{ y: 0, r: 0.1 }, { y: 0.06, r: 0.17 }, { y: 0.26, r: 0.23 }, { y: 0.4, r: 0.15 }, { y: 0.44, r: 0.18 }, { y: 0.5, r: 0.17 }, { y: 0.56, r: 0.05 }, { y: 0.64, r: 0 }], { segments: 12, at: [p.x, FL + 2.67, p.z] }));   // (round 1: an urn, lidded and a duller gilt: bright and pointed it read as a flame)
    } else if (p.k === 'runner') {
      // a runner (convert.js palaceRunners): the household's blue, a gilt border in from each edge, a darker band down its
      // middle, fringed at its ends; flat on the floor, walked over
      const len = Math.hypot(p.x1 - p.x0, p.z1 - p.z0), q = { ...p, x: (p.x0 + p.x1) / 2, z: (p.z0 + p.z1) / 2 }, ax = Math.abs(p.x1 - p.x0) >= Math.abs(p.z1 - p.z0), y = FL + 0.012;
      const box = (mat, a, w, dy, la, ww) => b.box(mat, ax ? [la, dy, ww] : [ww, dy, la], { at: ax ? [q.x + a, y + dy / 2, q.z + w] : [q.x + w, y + dy / 2, q.z + a] });
      b.tinted(PAL_RUNNER, () => box('palace_weave', 0, 0, 0.02, len, p.w));
      for (const sg of [-1, 1]) { box('palace_gilt', 0, sg * (p.w / 2 - 0.16), 0.024, len - 0.2, 0.07); box(cryptDark, 0, sg * (p.w / 2 - 0.02), 0.022, len, 0.04); }
      b.tinted([0.13, 0.16, 0.42], () => box('palace_weave', 0, 0, 0.023, len - 0.5, 0.36));   // (a darker band down its middle: round 1, gilt lozenges there read as coins)
      for (const sg of [-1, 1]) for (let k = -4; k <= 4; k++) box('palace_gilt', sg * (len / 2 + 0.06), k * (p.w / 9), 0.02, 0.12, 0.03);
    } else if (p.k === 'throne') {
      // the throne on its dais against the back wall (convert.js PALACE_3D.throne): three marble steps, gilt at their
      // nosings, the runner up their middle; the throne, gilt, its back and seat the household's blue, a crown over its
      // back; the crown itself on a red cushion on the seat, waiting; behind, the cloth of estate under its tester
      const wz = p.z, X0 = p.x;
      let y = FL;
      for (const [w, d] of [[3.1, 2.0], [2.6, 1.55], [2.1, 1.1]]) {
        b.tinted([1.12, 1.09, 1.03], () => b.box('palace_cap', [w, 0.2, d], { at: [X0, y + 0.1, wz + d / 2] }));
        b.box('palace_gilt', [w + 0.02, 0.04, 0.05], { at: [X0, y + 0.18, wz + d + 0.005] });
        b.tinted(PAL_RUNNER, () => { b.box('palace_weave', [0.85, 0.02, d - 0.02], { at: [X0, y + 0.21, wz + d / 2] }); b.box('palace_weave', [0.85, 0.2, 0.02], { at: [X0, y + 0.1, wz + d + 0.012] }); });
        y += 0.2;
      }
      const sz2 = wz + 0.58, sy = y;   // (the throne's middle, the dais's top)
      b.box('palace_gilt', [1.08, 0.5, 0.8], { at: [X0, sy + 0.25, sz2] });
      b.tinted(PAL_BANNER[0], () => { b.box('palace_weave', [0.84, 0.36, 0.02], { at: [X0, sy + 0.27, sz2 + 0.405] }); b.box('palace_weave', [0.9, 0.12, 0.66], { at: [X0, sy + 0.56, sz2 + 0.02] }); });
      b.box('palace_gilt', [1.12, 1.95, 0.16], { at: [X0, sy + 1.0, sz2 - 0.38] });
      b.tinted(PAL_BANNER[0], () => b.box('palace_weave', [0.78, 1.35, 0.02], { at: [X0, sy + 1.1, sz2 - 0.295] }));
      for (const sg of [-1, 1]) {
        b.box('palace_gilt', [0.13, 0.36, 0.74], { at: [X0 + sg * 0.5, sy + 0.78, sz2] });
        b.lathe('palace_gilt', [{ y: 0, r: 0.08 }, { y: 0.06, r: 0.11 }, { y: 0.14, r: 0.07 }, { y: 0.18, r: 0 }], { segments: 9, at: [X0 + sg * 0.5, sy + 0.95, sz2 + 0.36] });   // (the arms' lion-knobs)
        b.lathe('palace_gilt', [{ y: 0, r: 0.07 }, { y: 0.14, r: 0.1 }, { y: 0.26, r: 0 }], { segments: 9, at: [X0 + sg * 0.5, sy + 1.97, sz2 - 0.38] });   // (the back's finials)
      }
      // the crest: a crown over the back
      b.box('palace_gilt', [0.6, 0.14, 0.12], { at: [X0, sy + 2.06, sz2 - 0.38] });
      for (const du of [-0.24, -0.12, 0, 0.12, 0.24]) b.box('palace_gilt', [0.07, du === 0 ? 0.34 : Math.abs(du) > 0.2 ? 0.2 : 0.26, 0.1], { at: [X0 + du, sy + 2.2 + (du === 0 ? 0.04 : 0), sz2 - 0.38] });
      b.lathe('palace_gilt', [{ y: 0, r: 0 }, { y: 0.06, r: 0.08 }, { y: 0.14, r: 0 }], { segments: 8, at: [X0, sy + 2.42, sz2 - 0.38] });
      // the crown on its cushion on the seat
      cryptOx ||= new THREE.MeshBasicMaterial({ color: new THREE.Color('#6e1e20') });
      b.box(cryptOx, [0.44, 0.1, 0.36], { at: [X0, sy + 0.67, sz2 + 0.06] });
      b.lathe('palace_gilt', [{ y: 0, r: 0.13 }, { y: 0.09, r: 0.14 }, { y: 0.1, r: 0.12 }, { y: 0.01, r: 0.11 }], { segments: 12, at: [X0, sy + 0.72, sz2 + 0.06] });
      for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; b.box('palace_gilt', [0.04, 0.09, 0.04], { at: [X0 + Math.cos(a) * 0.13, sy + 0.86, sz2 + 0.06 + Math.sin(a) * 0.13] }); }
      // the cloth of estate behind, the household's blue to the tester, its border and the laurel gilt; the tester over it,
      // its valance fringed, finials at its front corners
      const cw = 2.7, c0 = FL + 0.6, c1 = FL + 3.95;
      b.tinted(PAL_BANNER[0], () => b.box('palace_weave', [cw, c1 - c0, 0.04], { at: [X0, (c0 + c1) / 2, wz + 0.04] }));
      for (const sg of [-1, 1]) b.box('palace_gilt', [0.07, c1 - c0, 0.05], { at: [X0 + sg * (cw / 2 - 0.06), (c0 + c1) / 2, wz + 0.065] });
      b.box('palace_gilt', [cw, 0.07, 0.05], { at: [X0, c0 + 0.04, wz + 0.065] });
      { const cy = c1 - 0.85; for (let k = 0; k < 14; k++) { if (k === 4 || k === 10) continue; const a = (k / 14) * Math.PI * 2 - Math.PI / 2, r = 0.42; b.box('palace_gilt', [0.2, 0.08, 0.03], { at: [X0 + Math.cos(a) * r, cy + Math.sin(a) * r, wz + 0.075], rot: [0, 0, a + Math.PI / 2 + 0.5] }); } }
      b.tinted(PAL_BANNER[0], () => { b.box('palace_weave', [cw + 0.3, 0.2, 1.1], { at: [X0, c1 + 0.12, wz + 0.55] }); b.box('palace_weave', [cw + 0.32, 0.36, 0.04], { at: [X0, c1 - 0.06, wz + 1.1] }); for (const sg of [-1, 1]) b.box('palace_weave', [0.04, 0.36, 1.08], { at: [X0 + sg * (cw / 2 + 0.16), c1 - 0.06, wz + 0.56] }); });
      b.box('palace_gilt', [cw + 0.36, 0.06, 0.06], { at: [X0, c1 - 0.25, wz + 1.13] });
      b.box('palace_gilt', [cw + 0.36, 0.06, 0.06], { at: [X0, c1 + 0.23, wz + 1.13] });
      for (let k = 0; k < 15; k++) b.box('palace_gilt', [0.04, 0.12, 0.03], { at: [X0 - (cw + 0.2) / 2 + k * ((cw + 0.2) / 14), c1 - 0.32, wz + 1.13] });
      for (const sg of [-1, 1]) b.lathe('palace_gilt', [{ y: 0, r: 0.06 }, { y: 0.1, r: 0.1 }, { y: 0.24, r: 0 }], { segments: 8, at: [X0 + sg * (cw / 2 + 0.15), c1 + 0.22, wz + 1.1] });
    } else if (p.k === 'reliquary') {
      // the chapel's reliquary (convert.js PALACE_3D.reliquary): a marble stand on its step, a gilt tray, the oxblood
      // cushion with the box's print in it and nothing on it; the box's lid, gilt and gabled, on the floor beside it where
      // it fell; over it on the wall an empty arched niche rimmed in gilt; two candles left at its foot
      b.tinted([1.1, 1.07, 1.0], () => { b.box('palace_cap', [0.9, 0.16, 0.9], { at: [p.x, FL + 0.08, p.z] }); b.lathe('palace_cap', [{ y: 0, r: 0.3 }, { y: 0.1, r: 0.22 }, { y: 0.82, r: 0.17 }, { y: 0.9, r: 0.24 }], { segments: 12, at: [p.x, FL + 0.16, p.z] }); });
      b.box('palace_gilt', [0.62, 0.07, 0.5], { at: [p.x, FL + 1.1, p.z] });
      cryptOx ||= new THREE.MeshBasicMaterial({ color: new THREE.Color('#6e1e20') });
      b.box(cryptOx, [0.5, 0.08, 0.38], { at: [p.x, FL + 1.17, p.z] });
      b.box(cryptDark, [0.32, 0.01, 0.22], { at: [p.x, FL + 1.215, p.z] });   // (where the box stood three hundred years)
      { const lx = p.x + 0.95, lz = p.z + 0.75, ry = 0.7, c = Math.cos(ry), sn = Math.sin(ry), at = (u, y, w) => [lx + u * c + w * sn, y, lz - u * sn + w * c];
        b.box('palace_gilt', [0.5, 0.06, 0.34], { at: at(0, FL + 0.03, 0), rot: [0, ry, 0] });
        for (const sg of [-1, 1]) b.box('palace_gilt', [0.5, 0.04, 0.22], { at: at(0, FL + 0.12, sg * 0.08), rot: [sg * 0.62, ry, 0] });
        b.lathe('palace_gilt', [{ y: 0, r: 0.04 }, { y: 0.05, r: 0.05 }, { y: 0.1, r: 0 }], { segments: 7, at: at(0, FL + 0.2, 0) }); }
      if (p.wz != null) {
        const q = { x: p.x, z: p.wz, n: 'z' }, y = FL + 1.45;
        b.box(cryptDark, sz(q, 0.8, 1.15, 0.02), { at: on(q, 0, y + 0.58, 0.03) });
        b.lathe(cryptDark, [{ y: 0, r: 0 }, { y: 0.001, r: 0.4 }, { y: 0.02, r: 0.4 }, { y: 0.021, r: 0 }], { segments: 14, at: on(q, 0, y + 1.15, 0.03), rot: [Math.PI / 2, 0, 0] });
        for (const sg of [-1, 1]) b.box('palace_gilt', sz(q, 0.06, 1.15, 0.05), { at: on(q, sg * 0.43, y + 0.58, 0.05) });
        const N = 7; for (let k = 0; k < N; k++) { const t0 = (k / N) * Math.PI, t1 = ((k + 1) / N) * Math.PI, rr = 0.43; b.box('palace_gilt', sz(q, Math.hypot(Math.cos(t1) - Math.cos(t0), Math.sin(t1) - Math.sin(t0)) * rr + 0.02, 0.06, 0.05), { at: on(q, (Math.cos(t0) + Math.cos(t1)) / 2 * rr, y + 1.15 + (Math.sin(t0) + Math.sin(t1)) / 2 * rr, 0.05), rot: tilt(q, -Math.atan2(Math.sin(t1) - Math.sin(t0), Math.cos(t1) - Math.cos(t0))) }); }
        b.tinted([1.12, 1.08, 1.0], () => b.box('palace_cap', sz(q, 1.0, 0.1, 0.24), { at: on(q, 0, y - 0.04, 0.12) }));
      }
      for (const [du, h] of [[-0.62, 0.28], [-0.5, 0.18]]) { b.tinted([1.2, 1.15, 1.0], () => b.lathe('linen', [{ y: 0, r: 0.045 }, { y: h, r: 0.04 }], { segments: 7, capTop: true, at: [p.x + du, FL, p.z + 0.5] })); b.box(tavernGlass, [0.05, 0.09, 0.05], { at: [p.x + du, FL + h + 0.06, p.z + 0.5] }); }
    } else if (p.k === 'desktop') {
      // on Lucan's writing table: the Kindler's letters, four, their red seals whole, under a gilt paperweight; or the
      // other table's inkstand, its quill, a book open; a candle in a gilt stick on each
      const c = Math.cos(p.rot || 0), sn = Math.sin(p.rot || 0), at = (lx, y, lz) => [p.x + lx * c + lz * sn, y, p.z - lx * sn + lz * c], y = FL + (p.y - TAV_FLOOR);
      if (p.letters) {
        for (let k = 0; k < 4; k++) { const a = (k - 1.5) * 0.18; b.tinted([1.08, 1.03, 0.9], () => b.box('linen', [0.34, 0.03, 0.24], { at: at(-0.15, y + 0.02 + k * 0.032, 0.02), rot: [0, (p.rot || 0) + a, 0] })); b.box(cryptOx ||= new THREE.MeshBasicMaterial({ color: new THREE.Color('#6e1e20') }), [0.07, 0.015, 0.07], { at: at(-0.15 + Math.cos(a) * 0.02, y + 0.04 + k * 0.032, 0.02), rot: [0, (p.rot || 0) + a, 0] }); }
        b.lathe('palace_gilt', [{ y: 0, r: 0.11 }, { y: 0.05, r: 0.1 }, { y: 0.1, r: 0.05 }, { y: 0.13, r: 0 }], { segments: 10, at: at(-0.15, y + 0.15, 0.02) });   // (the paperweight on them)
      } else {
        b.tinted([0.2, 0.18, 0.18], () => b.box('metal', [0.22, 0.08, 0.14], { at: at(-0.3, y + 0.04, -0.12) }));
        b.tinted([1.2, 1.18, 1.1], () => b.tube('linen', at(-0.26, y + 0.08, -0.12), at(-0.12, y + 0.36, -0.2), 0.012, 0.03, { segments: 4 }));
        for (const sg of [-1, 1]) b.tinted([1.1, 1.05, 0.92], () => b.box('linen', [0.26, 0.025, 0.34], { at: at(0.12 + sg * 0.14, y + 0.03 + 0.02, 0.06), rot: [0, p.rot || 0, -sg * 0.12] }));
      }
      b.lathe('palace_gilt', [{ y: 0, r: 0.08 }, { y: 0.03, r: 0.05 }, { y: 0.18, r: 0.025 }, { y: 0.2, r: 0.05 }], { segments: 8, at: at(0.5, y, -0.2) });
      b.tinted([1.2, 1.15, 1.0], () => b.lathe('linen', [{ y: 0, r: 0.035 }, { y: 0.2, r: 0.032 }], { segments: 7, capTop: true, at: at(0.5, y + 0.2, -0.2) }));
      b.box(tavernGlass, [0.05, 0.09, 0.05], { at: at(0.5, y + 0.46, -0.2) });
    } else if (p.k === 'hammock') {
      // (docs/art-critic-pass-tidemark-step7.md) a hammock on a hulk's lower deck, in place of the barracks' bunk the sim
      // stands there: the Grace's children's deck in the Sister's Cabin, the Gull Isles' gun deck. Two stanchions, the sling
      // of sailcloth sagging low between them on its lanyards, a blanket left rolled in it; along its wall, small
      const R = (k) => ((Math.imul(p.seed + k * 977, 0x9e3779b1) >>> 0) % 1000) / 1000, HL = 0.62, sw = (R(1) - 0.5) * 0.12;
      const at = (u, y, v = 0) => (p.n === 'x' ? [p.x + v, y, p.z + u] : [p.x + u, y, p.z + v]), rot = (a) => (p.n === 'x' ? [a, 0, 0] : [0, 0, a]);
      b.tinted(OAK, () => { for (const sg of [-1, 1]) { b.box('furniture_wood', [0.09, 1.25, 0.09], { at: at(sg * (HL + 0.12), FL + 0.625) }); b.box('furniture_wood', [0.16, 0.05, 0.16], { at: at(sg * (HL + 0.12), FL + 1.27) }); } });
      const N = 6, yAt = (u) => FL + 0.42 + 0.22 * (u / HL) ** 2;
      for (let k = 0; k < N; k++) {
        const u0 = -HL + (2 * HL * k) / N, u1 = -HL + (2 * HL * (k + 1)) / N, a = Math.atan2(yAt(u1) - yAt(u0), u1 - u0);
        b.tinted([0.98, 0.94, 0.84], () => b.box('linen', [Math.hypot(u1 - u0, yAt(u1) - yAt(u0)) + 0.01, 0.035, 0.42], { at: at((u0 + u1) / 2, (yAt(u0) + yAt(u1)) / 2, sw), rot: rot(a) }));
      }
      for (const sg of [-1, 1]) { const y0 = yAt(sg * HL), y1 = FL + 1.18, u0 = sg * HL, u1 = sg * (HL + 0.1), a = Math.atan2(y1 - y0, u1 - u0);
        b.tinted([0.62, 0.5, 0.34], () => b.box('linen', [Math.hypot(u1 - u0, y1 - y0), 0.02, 0.02], { at: at((u0 + u1) / 2, (y0 + y1) / 2, sw), rot: rot(a) })); }
      b.tinted([0.55, 0.42, 0.36], () => b.lathe('linen', [{ y: 0, r: 0.08 }, { y: 0.28, r: 0.08 }], { segments: 7, capTop: true, at: at(-HL * 0.35 + R(2) * 0.3, FL + 0.47, sw), rot: p.n === 'x' ? [0, 0, 0] : [Math.PI / 2, 0, 0] }));
    } else if (p.k === 'ppapers') {
      // papers fallen to the floor by the table, one with its seal
      const R = (k) => ((Math.imul(p.seed + k * 977, 0x9e3779b1) >>> 0) % 1000) / 1000;
      for (let k = 0; k < 4; k++) b.tinted([1.05, 1.0, 0.88], () => b.box('linen', [0.32, 0.012, 0.24], { at: [p.x + (R(k) - 0.5) * 0.8, FL + 0.008 + k * 0.004, p.z + (R(k + 5) - 0.5) * 0.6], rot: [0, R(k + 9) * 3, 0] }));
      b.box(cryptOx ||= new THREE.MeshBasicMaterial({ color: new THREE.Color('#6e1e20') }), [0.06, 0.012, 0.06], { at: [p.x + (R(0) - 0.5) * 0.8, FL + 0.016, p.z + (R(5) - 0.5) * 0.6] });
    } else if (p.k === 'bniche' || p.k === 'bdoor' || p.k === 'bier' || p.k === 'menhir' || p.k === 'bshore' || p.k === 'bpost' || p.k === 'bguard' || p.k === 'brack' || p.k === 'bstd') {
      valeBarrow(b, p, on, sz, tilt, FL);
    } else if (p.k === 'kparapet' || p.k === 'kbutt' || p.k === 'kslit' || p.k === 'kmerlons' || p.k === 'hpost' || p.k === 'kpier') {
      valeKeep(b, p, on, sz, FL);
    } else if (p.k === 'eeltraps') {
      // ── the Reedholm Undercroft (docs/art-critic-pass-stone.md): the eel-men's traps hung in a bay to dry, three wicker
      // bottles on cords from a peg rail, mouth up, a coil of line on the last peg
      const y = FL + 2.3, R = (k) => ((Math.imul(p.seed + k * 977, 0x9e3779b1) >>> 0) % 1000) / 1000;   // (round 4: hung from the arch's spring, at a man's head: at the bay's foot they were lost behind the candles)
      b.tinted(OAK, () => { b.box('furniture_wood', sz(p, 2.0, 0.1, 0.08), { at: on(p, 0, y, 0.04) }); for (const u of [-0.65, 0, 0.65]) b.box('furniture_wood', sz(p, 0.06, 0.06, 0.2), { at: on(p, u, y, 0.14) }); });
      for (const [k, u] of [[0, -0.65], [1, 0], [2, 0.65]]) {
        if (k === 2 && R(5) < 0.5) { b.tinted(DOCK_ROPE, () => { for (const [r, dy] of [[0.2, -0.18], [0.17, -0.26]]) b.lathe('linen', [{ y: 0, r }, { y: 0.06, r: r + 0.01 }], { segments: 9, at: on(p, u, y + dy, 0.2), rot: p.n === 'z' ? [Math.PI / 2, 0, 0] : [0, 0, -Math.PI / 2] }); }); continue; }   // (a coil of line on the last peg, now and then)
        const L = 1.05 + R(k) * 0.25, top = y - 0.12, a = (R(k + 3) - 0.5) * 0.12;
        b.tinted([0.62, 0.5, 0.36], () => b.box('linen', sz(p, 0.02, 0.14, 0.02), { at: on(p, u, top + 0.05, 0.2) }));
        b.tinted([1.6, 1.42, 1.1], () => b.lathe('reed_mat', [{ y: -L, r: 0.05 }, { y: -L + 0.12, r: 0.11 }, { y: -L * 0.45, r: 0.2 }, { y: -0.12, r: 0.22 }, { y: -0.04, r: 0.19 }, { y: 0, r: 0.2 }], { segments: 10, at: on(p, u, top, 0.26), rot: tilt(p, a) }));
        b.tinted([0.46, 0.38, 0.28], () => b.lathe('reed_mat', [{ y: 0, r: 0.2 }, { y: 0.01, r: 0.06 }], { segments: 10, at: on(p, u, top + 0.005, 0.26), rot: tilt(p, a) }));   // (its funnel, dark down the mouth)
        for (const f2 of [0.3, 0.62]) b.tinted([0.5, 0.42, 0.3], () => b.lathe('reed_mat', [{ y: 0, r: 0.0 }, { y: 0.001, r: 0.205 - f2 * 0.08 }, { y: 0.04, r: 0.205 - f2 * 0.08 }, { y: 0.041, r: 0 }], { segments: 10, at: on(p, u, top - L * f2, 0.26), rot: tilt(p, a) }));   // (its hoops)
      }
    } else if (p.k === 'nets') {
      // an eel-net hung from three pegs to dry: a tarred mesh sagging between them, the cork floats along its head line
      const W2 = 2.2, H2 = 1.5, y0 = FL + 2.4, sag = (u) => 0.18 * (1 - (2 * u / W2) ** 2);
      b.tinted(OAK, () => { b.box('furniture_wood', sz(p, W2 + 0.2, 0.08, 0.08), { at: on(p, 0, y0 + 0.06, 0.04) }); });
      const pt = (u, dy) => on(p, u, y0 - dy - sag(u) * (1 - dy / H2 * 0.5) * (dy > 0 ? 1 : 0), 0.08 + dy * 0.05);
      b.tinted([0.22, 0.19, 0.16], () => { const N2 = 6; for (let a2 = 0; a2 < N2; a2++) for (let c2 = 0; c2 < 4; c2++) { const u0 = -W2 / 2 + (a2 / N2) * W2, u1 = -W2 / 2 + ((a2 + 1) / N2) * W2, d0 = (c2 / 4) * H2 * (1 - Math.abs(u0) / W2 * 0.4), d1 = ((c2 + 1) / 4) * H2 * (1 - Math.abs(u0) / W2 * 0.4); b.quad('linen', [pt(u0, d0), pt(u1, d0), pt(u1, d1), pt(u0, d1)], [[0, 0], [1, 0], [1, 1], [0, 1]]); } });   // (its body, the tar dark)
      b.tinted([1.0, 0.86, 0.62], () => {
        for (let k = 0; k <= 10; k++) { const u = -W2 / 2 + (k / 10) * W2, dEnd = H2 * (1 - Math.abs(u) / W2 * 0.4); b.tube('linen', pt(u, 0), pt(u * 0.92, dEnd), 0.012, 0.012, { segments: 3 }); }
        for (let c2 = 1; c2 <= 6; c2++) for (let k = 0; k < 10; k++) { const u0 = -W2 / 2 + (k / 10) * W2, u1 = u0 + W2 / 10, d = (c2 / 6) * H2 * 0.92; b.tube('linen', pt(u0, d * (1 - Math.abs(u0) / W2 * 0.4)), pt(u1, d * (1 - Math.abs(u1) / W2 * 0.4)), 0.012, 0.012, { segments: 3 }); }
      });
      b.tinted([1.3, 0.98, 0.56], () => { for (let k = 0; k <= 6; k++) { const u = -W2 / 2 + 0.12 + (k / 6) * (W2 - 0.24); b.lathe('furniture_wood', [{ y: 0, r: 0.06 }, { y: 0.05, r: 0.075 }, { y: 0.11, r: 0 }], { segments: 6, at: pt(u, 0.06) }); } });
    } else if (p.k === 'reedmat') {
      // reed matting laid on the brick (convert.js fenMats): a length of split reed in a basket weave, its edges bound in a
      // darker plait, its ends frayed; flat, walked over
      const len = Math.hypot(p.x1 - p.x0, p.z1 - p.z0), q = { x: (p.x0 + p.x1) / 2, z: (p.z0 + p.z1) / 2 }, ax = Math.abs(p.x1 - p.x0) >= Math.abs(p.z1 - p.z0), y = FL + 0.012;
      const box = (mat, a, w2, dy, la, ww) => b.box(mat, ax ? [la, dy, ww] : [ww, dy, la], { at: ax ? [q.x + a, y + dy / 2, q.z + w2] : [q.x + w2, y + dy / 2, q.z + a] });
      // (round 1: one length read as a road painted yellow down the room: mats a few units long, a gap between, a step
      // darker and each its own tone)
      const n = Math.max(1, Math.round(len / 4.2)), ml = len / n, R = (k) => ((Math.imul(p.seed + k * 977, 0x9e3779b1) >>> 0) % 1000) / 1000;
      for (let m = 0; m < n; m++) {
        const c = -len / 2 + (m + 0.5) * ml, L2 = ml - 0.5 - R(m) * 0.3, k2 = 0.62 + R(m + 9) * 0.1, off = (R(m + 5) - 0.5) * 0.16;
        b.tinted([k2, k2 * 0.95, k2 * 0.86], () => box('reed_mat', c, off, 0.018, L2, p.w));
        b.tinted([0.4, 0.35, 0.28], () => { for (const sg of [-1, 1]) box('reed_mat', c, off + sg * (p.w / 2 - 0.05), 0.022, L2, 0.08); });
        b.tinted([0.58, 0.52, 0.42], () => { for (const sg of [-1, 1]) for (let k = -4; k <= 4; k++) box('reed_mat', c + sg * (L2 / 2 + 0.05), off + k * (p.w / 9), 0.016, 0.12, 0.035); });
      }
    } else if (p.k === 'shoringset') {
      // ── the Cold Seam (convert.js MINE_3D; round 4: the timber weathered pale, grey-tan, so a set reads on the dark rock
      // at a phone's size, the old brown lost on it): a shoring set against the rock, two squared props and a cap beam over them, a
      // wedge at each joint, lagging boards behind; against a near wall only the props' stumps; the warren's robbed (broken)
      const O = (u, y, v) => on(p, u, y, v * (p.out || 1)), R = (k) => ((Math.imul(p.seed + k * 977, 0x9e3779b1) >>> 0) % 1000) / 1000;
      const WOOD = [1.55, 1.38, 1.15], WOOD_LIT = [1.9, 1.72, 1.45], PH2 = p.near ? 0.85 : 2.3, US = [-0.85, 0.85];   // (round 1: at the inn's oak they stood black on the dark rock)
      b.tinted(WOOD, () => {
        US.forEach((u, k) => {
          if (p.broken && k === 1) { b.box('furniture_wood', sz(p, 0.3, 0.45, 0.3), { at: O(u, FL + 0.22, 0.28) }); b.box('furniture_wood', sz(p, 0.3, 1.9, 0.3), { at: O(u - 0.55, FL + 0.75, 0.55), rot: tilt(p, 1.05) }); return; }   // (the prop knocked out: its stump, the rest of it fallen against its neighbour)
          b.box('furniture_wood', sz(p, 0.3, PH2, 0.3), { at: O(u, FL + PH2 / 2, 0.28), rot: tilt(p, (R(k) - 0.5) * 0.05) });
        });
        if (!p.near) {
          if (p.broken) b.box('furniture_wood', sz(p, 2.1, 0.26, 0.26), { at: O(-0.1, FL + 1.25, 0.3), rot: tilt(p, -0.95) });   // (the cap down, one end on its prop, the other on the floor)
          else b.box('furniture_wood', sz(p, 2.3, 0.28, 0.3), { at: O(0, FL + PH2 + 0.14, 0.26) });
        }
      });
      if (!p.near && !p.broken) b.tinted(WOOD_LIT, () => { b.box('furniture_wood', sz(p, 2.3, 0.04, 0.31), { at: O(0, FL + PH2 + 0.29, 0.26) }); for (const u of US) b.box('furniture_wood', sz(p, 0.2, 0.12, 0.08), { at: O(u, FL + PH2 - 0.05, 0.4) }); });   // (its top lit; the wedges)
      b.tinted([1.1, 0.96, 0.8], () => { const rows = p.near ? [0.3, 0.62] : [0.4, 0.95, 1.5, 2.05]; rows.forEach((y, k) => { if (p.broken && R(k + 7) < 0.6) return; b.box('furniture_wood', sz(p, 1.75, 0.3, 0.05), { at: O(0, FL + y, 0.1), rot: tilt(p, (R(k + 3) - 0.5) * 0.06) }); }); });   // (the lagging)
      if (p.broken) b.tinted([1.2, 1.05, 0.88], () => b.box('furniture_wood', sz(p, 1.4, 0.06, 0.3), { at: O(0.4, FL + 0.04, 0.95), rot: [0, R(9) * 0.8, 0] }));   // (a board split off on the floor)
      if (p.lamp) {   // (a lamp hung on an iron hook from the cap's middle, out over the gallery)
        b.tinted(TAV_IRON, () => { b.box('metal', sz(p, 0.04, 0.04, 0.5), { at: O(0, FL + PH2 + 0.05, 0.62) }); b.box('metal', sz(p, 0.03, 0.2, 0.03), { at: O(0, FL + PH2 - 0.06, 0.86) }); b.box('metal', sz(p, 0.24, 0.05, 0.24), { at: O(0, FL + PH2 - 0.18, 0.86) }); b.box('metal', sz(p, 0.22, 0.05, 0.22), { at: O(0, FL + PH2 - 0.52, 0.86) }); });
        b.box(tavernGlass, sz(p, 0.16, 0.28, 0.16), { at: O(0, FL + PH2 - 0.35, 0.86) });
      }
    } else if (p.k === 'rails') {
      // the rails, a run: two iron rails on timber sleepers, flat, walked over (the fight crosses them); rust on the iron,
      // its top worn bright
      const len = Math.hypot(p.x1 - p.x0, p.z1 - p.z0), q = { x: (p.x0 + p.x1) / 2, z: (p.z0 + p.z1) / 2 }, ax = Math.abs(p.x1 - p.x0) >= Math.abs(p.z1 - p.z0), y = FL + 0.01;
      const box = (a, w2, y0, la, ww, hh) => b.box('metal', ax ? [la, hh, ww] : [ww, hh, la], { at: ax ? [q.x + a, y0, q.z + w2] : [q.x + w2, y0, q.z + a] });
      b.tinted([0.36, 0.28, 0.22], () => { for (let a = -len / 2 + 0.3; a <= len / 2 - 0.2; a += 0.6) b.box('furniture_wood', ax ? [0.2, 0.05, 1.05] : [1.05, 0.05, 0.2], { at: ax ? [q.x + a, y + 0.025, q.z] : [q.x, y + 0.025, q.z + a] }); });
      b.tinted([0.46, 0.36, 0.3], () => { for (const sg of [-1, 1]) box(0, sg * 0.34, y + 0.08, len, 0.07, 0.07); });
      b.tinted([0.95, 0.9, 0.84], () => { for (const sg of [-1, 1]) box(0, sg * 0.34, y + 0.118, len, 0.05, 0.008); });
    } else if (p.k === 'orecart') {
      // an ore cart: a plank tub banded in iron on four small iron wheels, ore heaped in it; on the rails it runs along them;
      // tipped (the warren's) on its side, its ore spilled out by it
      const R = (k) => ((Math.imul(p.seed + k * 977, 0x9e3779b1) >>> 0) % 1000) / 1000;
      b.push([p.x, FL + (p.rail ? 0.1 : 0), p.z], [0, p.rot || 0, 0]);
      if (p.tipped) { b.push([0, 0.38, 0], [Math.PI / 2 - 0.06, 0, 0]); }
      b.tinted([1.4, 1.2, 0.98], () => { b.box('furniture_wood', [1.2, 0.5, 0.78], { at: [0, 0.48, 0] }); });   // (round 2: lighter: the cart stood a black box on the rails)
      b.tinted([0.55, 0.5, 0.48], () => {
        for (const sg of [-1, 1]) { b.box('metal', [1.24, 0.07, 0.07], { at: [0, 0.72, sg * 0.4] }); b.box('metal', [1.24, 0.07, 0.07], { at: [0, 0.27, sg * 0.4] }); b.box('metal', [0.07, 0.52, 0.82], { at: [sg * 0.6, 0.48, 0] }); }
        b.box('metal', [1.0, 0.08, 0.5], { at: [0, 0.2, 0] });
        for (const sx of [-0.38, 0.38]) for (const sz2 of [-0.34, 0.34]) b.lathe('metal', [{ y: 0, r: 0 }, { y: 0.001, r: 0.16 }, { y: 0.07, r: 0.16 }, { y: 0.071, r: 0 }], { segments: 10, at: [sx, 0.16, sz2 + Math.sign(sz2) * 0.02], rot: [Math.PI / 2, 0, 0] });
      });
      if (!p.tipped) b.tinted([0.85, 0.78, 0.72], () => { b.lathe('crag', [{ y: 0, r: 0.5 }, { y: 0.14, r: 0.42 }, { y: 0.26, r: 0.2 }, { y: 0.32, r: 0 }], { segments: 8, at: [0, 0.68, 0], scale: [1.15, 1, 0.75] }); });
      if (p.tipped) b.pop();
      b.pop();
      if (p.tipped) b.tinted([0.5, 0.46, 0.44], () => { const c = Math.cos(p.rot || 0), sn = Math.sin(p.rot || 0); for (let k = 0; k < 5; k++) { const lx = (R(k) - 0.5) * 1.2, lz = 0.95 + R(k + 5) * 0.6; b.lathe('crag', [{ y: 0, r: 0.16 + R(k + 9) * 0.1 }, { y: 0.12, r: 0.12 }, { y: 0.2, r: 0 }], { segments: 6, at: [p.x + lx * c + lz * sn, FL, p.z - lx * sn + lz * c] }); } });
    } else if (p.k === 'hooklamp') {
      // a miner's lamp on an iron hook from a post at the wall, its glass lit warm (its light: convert.js MINE_3D.lantern)
      const O = (u, y, v) => on(p, u, y, v * (p.out || 1)), PH2 = p.near ? 1.3 : 2.4, v0 = p.free ? 0 : 0.18;
      b.tinted([1.4, 1.25, 1.05], () => b.box('furniture_wood', sz(p, 0.2, PH2, 0.2), { at: O(0, FL + PH2 / 2, v0) }));
      b.tinted(TAV_IRON, () => {
        b.box('metal', sz(p, 0.05, 0.05, 0.6), { at: O(0, FL + PH2 - 0.25, v0 + 0.36) });
        b.box('metal', sz(p, 0.04, 0.22, 0.04), { at: O(0, FL + PH2 - 0.37, v0 + 0.64) });
        b.box('metal', sz(p, 0.26, 0.05, 0.26), { at: O(0, FL + PH2 - 0.5, v0 + 0.64) });
        b.box('metal', sz(p, 0.24, 0.05, 0.24), { at: O(0, FL + PH2 - 0.86, v0 + 0.64) });
        for (const [du, dv] of [[-0.1, -0.1], [0.1, -0.1], [-0.1, 0.1], [0.1, 0.1]]) b.box('metal', sz(p, 0.025, 0.36, 0.025), { at: O(du, FL + PH2 - 0.68, v0 + 0.64 + dv) });
      });
      b.box(tavernGlass, sz(p, 0.17, 0.3, 0.17), { at: O(0, FL + PH2 - 0.68, v0 + 0.64) });
    } else if (p.k === 'mladder') {
      // a ladder up the rock: two poles, rungs lashed across, its foot out from the wall
      const O = (u, y, v) => on(p, u, y, v * (p.out || 1)), H3 = p.near ? 1.2 : 2.9;
      b.tinted([1.4, 1.25, 1.05], () => {
        for (const sg of [-1, 1]) b.tube('furniture_wood', O(sg * 0.28, FL, 0.95), O(sg * 0.28, FL + H3, 0.12), 0.055, 0.05, { segments: 5 });
        for (let y = 0.3; y < H3 - 0.1; y += 0.34) { const v = 0.95 - (y / H3) * 0.83; b.tube('furniture_wood', O(-0.3, FL + y, v), O(0.3, FL + y, v), 0.035, 0.035, { segments: 4 }); }
      });
    } else if (p.k === 'minerock') {
      // a heap of broken rock (a spoil heap's, where the roof came in): three lumps of the cave's crag, in the mine's batch
      const R = (k) => ((Math.imul(p.seed + k * 977, 0x9e3779b1) >>> 0) % 1000) / 1000;
      b.tinted([0.62, 0.56, 0.52], () => { for (let k = 0; k < 3; k++) { const r = p.r * (k ? 0.6 + R(k) * 0.25 : 1), a = R(k + 3) * 6.28, d = k ? p.r * 0.8 : 0; b.lathe('crag', [{ y: 0, r }, { y: r * 0.55, r: r * 0.8 }, { y: r * 1.05, r: r * 0.3 }, { y: r * 1.2, r: 0 }], { segments: 6, at: [p.x + Math.cos(a) * d, FL, p.z + Math.sin(a) * d], rot: [0, R(k + 7) * 3, 0] }); } });
    } else if (p.k === 'fallenprop') {
      // where the roof came in: a prop snapped and down across the fall, its splintered end up
      b.tinted([1.4, 1.25, 1.05], () => { b.box('furniture_wood', [2.0, 0.26, 0.26], { at: [p.x, FL + 0.3, p.z], rot: [0, p.rot || 0, 0.16] }); b.box('furniture_wood', [0.9, 0.22, 0.22], { at: [p.x + 0.4, FL + 0.14, p.z + 0.6], rot: [0, (p.rot || 0) + 1.2, 0] }); });
    } else if (p.k === 'ccornice' || p.k === 'wainscot') {
      // ── a counting house (item 9): its cornice, pale stone, lit along its top; its wainscot, dark oak to a figure's knee
      const len = Math.hypot(p.x1 - p.x0, p.z1 - p.z0), q = { ...p, x: (p.x0 + p.x1) / 2, z: (p.z0 + p.z1) / 2 };
      if (p.k === 'ccornice') {
        b.tinted([1.02, 1.02, 1.0], () => b.box('count_top', sz(q, len, 0.26, 0.3), { at: on(q, 0, p.y, 0.15) }));
        b.tinted([1.3, 1.3, 1.26], () => b.box('count_top', sz(q, len, 0.04, 0.34), { at: on(q, 0, p.y + 0.14, 0.17) }));
        b.tinted([1.15, 1.15, 1.12], () => b.box('count_top', sz(q, len, 0.12, 0.55), { at: on(q, 0, p.y + 0.2, 0.0) }));
      } else {
        b.tinted([0.42, 0.33, 0.26], () => b.box('furniture_wood', sz(q, len, 0.95, 0.07), { at: on(q, 0, FL + 0.475, 0.035) }));
        b.tinted(OAK_LIT, () => b.box('furniture_wood', sz(q, len, 0.07, 0.12), { at: on(q, 0, FL + 0.98, 0.06) }));
      }
    } else if (p.k === 'cpillar') {
      // a counting house's pier out on the floor: a square shaft of its pale dressed stone on a plinth, a plain capital to
      // the cornice's height; a broken one a stump, its drum fallen beside it
      // (the visibility rule, level-design-rules.md §1.1: a man's height and slim, so the figure behind it stays in view; at
      // the cornice's height and two-thirds of a unit across it hid the cage store's middle whole)
      const H4 = p.broken ? 0.7 : 1.75;
      b.tinted([1.0, 1.0, 0.98], () => b.box('count_top', [0.7, 0.24, 0.7], { at: [p.x, FL + 0.12, p.z] }));
      b.tinted([1.06, 1.06, 1.04], () => b.box('count_wall', [0.44, H4, 0.44], { at: [p.x, FL + 0.24 + H4 / 2, p.z] }));
      if (!p.broken) b.tinted([1.12, 1.12, 1.1], () => b.box('count_top', [0.62, 0.2, 0.62], { at: [p.x, FL + 0.24 + H4 + 0.1, p.z] }));
      else b.tinted([0.98, 0.98, 0.96], () => b.box('count_wall', [1.2, 0.6, 0.6], { at: [p.x + 0.9, FL + 0.3, p.z + 0.5], rot: [0, 0.6, 0] }));
    } else if (p.k === 'cpilaster') {
      const u = p.end * 0.18, PH = (p.top || TOP) - FL;
      b.tinted([1.08, 1.08, 1.06], () => b.box('count_wall', sz(p, 0.55, PH, 0.26), { at: on(p, u, FL + PH / 2, 0.13) }));
      b.tinted([1.0, 1.0, 0.98], () => { b.box('count_top', sz(p, 0.7, 0.3, 0.34), { at: on(p, u, FL + 0.15, 0.17) }); b.box('count_top', sz(p, 0.68, 0.16, 0.34), { at: on(p, u, FL + PH - 0.35, 0.17) }); });
    } else if (p.k === 'clamp' || p.k === 'clampstand') {
      // the clerk's cool lamp: on an iron bracket from a pilaster, or on its own iron stand by a desk; a cold white glass
      countGlass ||= new THREE.MeshBasicMaterial({ color: new THREE.Color('#d6e2f6').multiplyScalar(1.9), fog: false });
      if (p.k === 'clamp') {
        const v = 0.7, y = p.y - 0.55;
        b.tinted(TAV_IRON, () => { b.box('metal', sz(p, 0.05, 0.05, v + 0.05), { at: on(p, 0, p.y, v / 2) }); b.box('metal', sz(p, 0.02, 0.32, 0.02), { at: on(p, 0, p.y - 0.17, v) }); b.box('metal', sz(p, 0.3, 0.05, 0.3), { at: on(p, 0, y + 0.2, v) }); b.box('metal', sz(p, 0.26, 0.05, 0.26), { at: on(p, 0, y - 0.18, v) }); });
        b.box(countGlass, sz(p, 0.2, 0.32, 0.2), { at: on(p, 0, y, v) });
      } else {
        b.tinted(TAV_IRON, () => { b.tube('metal', [p.x, FL, p.z], [p.x, FL + 1.75, p.z], 0.04, 0.035, { segments: 6 }); for (let k = 0; k < 3; k++) { const a = (k / 3) * Math.PI * 2; b.tube('metal', [p.x, FL + 0.35, p.z], [p.x + Math.cos(a) * 0.32, FL, p.z + Math.sin(a) * 0.32], 0.025, 0.025, { segments: 4 }); } b.box('metal', [0.32, 0.05, 0.32], { at: [p.x, FL + 2.13, p.z] }); b.box('metal', [0.3, 0.05, 0.3], { at: [p.x, FL + 1.77, p.z] }); });
        b.box(countGlass, [0.22, 0.32, 0.22], { at: [p.x, FL + 1.95, p.z] });
      }
    } else if (p.k === 'tally' || p.k === 'quotaboard') {
      // a tally board on the wall: an oak frame, the board slate-dark, the week's chalk in fives (four strokes and one
      // across), row on row; the house's quota board bigger, a heading struck across its top and its columns ruled
      const big2 = p.k === 'quotaboard', BW = big2 ? 2.5 : 1.5, BH = big2 ? 1.5 : 1.05, y = p.y + (big2 ? 0.15 : 0), R = (k) => ((Math.imul(p.seed + k * 977, 0x9e3779b1) >>> 0) % 1000) / 1000;
      b.tinted(OAK_LIT, () => b.box('furniture_wood', sz(p, BW + 0.14, BH + 0.14, 0.06), { at: on(p, 0, y, 0.03) }));
      b.tinted([0.2, 0.21, 0.23], () => b.box('metal', sz(p, BW, BH, 0.02), { at: on(p, 0, y, 0.065) }));
      b.tinted([1.7, 1.7, 1.66], () => {
        const rows = big2 ? 4 : 4, top = y + BH / 2 - (big2 ? 0.42 : 0.18);
        if (big2) { b.box('linen', sz(p, BW * 0.6, 0.06, 0.01), { at: on(p, 0, y + BH / 2 - 0.16, 0.078) }); for (const c of [-0.42, 0, 0.42]) b.box('linen', sz(p, 0.015, BH - 0.4, 0.01), { at: on(p, c * BW, y - 0.12, 0.078) }); }
        for (let r = 0; r < rows; r++) {
          const n5 = 1 + Math.floor(R(r) * (big2 ? 2 : 3)), y0 = top - r * (big2 ? 0.26 : 0.22);
          for (let g = 0; g < n5; g++) {
            const u0 = -BW / 2 + 0.16 + g * 0.36 + (big2 ? 0.05 : 0);
            for (let k = 0; k < 4; k++) b.box('linen', sz(p, 0.018, 0.13, 0.01), { at: on(p, u0 + k * 0.06, y0, 0.078) });
            b.box('linen', sz(p, 0.26, 0.018, 0.01), { at: on(p, u0 + 0.09, y0, 0.08), rot: tilt(p, 0.45) });
          }
        }
      });
    } else if (p.k === 'cbook') {
      // on a clerk's desk: the day's book open, an ink horn and its quill; the Weighmaster's a second book shut on the first
      const c = Math.cos(p.rot || 0), sn = Math.sin(p.rot || 0), at = (lx, y, lz) => [p.x + lx * c + lz * sn, y, p.z - lx * sn + lz * c], y = FL + (p.y - TAV_FLOOR);
      b.tinted([0.5, 0.3, 0.22], () => b.box('furniture_wood', [0.62, 0.03, 0.44], { at: at(-0.1, y + 0.015, 0), rot: [0, p.rot || 0, 0] }));
      for (const sg of [-1, 1]) b.tinted([1.12, 1.07, 0.94], () => b.box('linen', [0.28, 0.02, 0.4], { at: at(-0.1 + sg * 0.15, y + 0.04, 0), rot: [0, p.rot || 0, -sg * 0.08] }));
      b.tinted([0.16, 0.15, 0.15], () => b.lathe('metal', [{ y: 0, r: 0.05 }, { y: 0.1, r: 0.06 }, { y: 0.12, r: 0.03 }], { segments: 8, at: at(0.36, y, -0.1) }));
      b.tinted([1.2, 1.18, 1.1], () => b.tube('linen', at(0.36, y + 0.1, -0.1), at(0.46, y + 0.38, -0.2), 0.01, 0.03, { segments: 4 }));
      if (p.own) b.tinted([0.62, 0.28, 0.22], () => b.box('furniture_wood', [0.5, 0.08, 0.36], { at: at(0.3, y + 0.04, 0.16), rot: [0, (p.rot || 0) + 0.3, 0] }));
    } else if (p.k === 'chainring') {
      // the clerk's chain: from the desk's leg to an iron ring let into the floor in front of it
      const c = Math.cos(p.rot || 0), sn = Math.sin(p.rot || 0), at = (lx, y, lz) => [p.x + lx * c + lz * sn, y, p.z - lx * sn + lz * c], o2 = p.out || 1;
      const A = at(-0.6, FL + 0.12, 0.3 * o2), Bp = at(-0.9, FL + 0.03, 1.15 * o2);
      b.tinted([0.3, 0.29, 0.3], () => {
        for (let k = 0; k < 12; k++) { const t0 = k / 12, t1 = (k + 1) / 12, P0 = [A[0] + (Bp[0] - A[0]) * t0, A[1] + (Bp[1] - A[1]) * t0 - Math.sin(t0 * Math.PI) * 0.06, A[2] + (Bp[2] - A[2]) * t0], P1 = [A[0] + (Bp[0] - A[0]) * t1, A[1] + (Bp[1] - A[1]) * t1 - Math.sin(t1 * Math.PI) * 0.06, A[2] + (Bp[2] - A[2]) * t1]; b.tube('metal', P0, P1, k % 2 ? 0.02 : 0.03, k % 2 ? 0.02 : 0.03, { segments: 4 }); }
        for (let k = 0; k < 10; k++) { const a0 = (k / 10) * Math.PI * 2, a1 = ((k + 1) / 10) * Math.PI * 2; b.tube('metal', [Bp[0] + Math.cos(a0) * 0.13, FL + 0.03, Bp[2] + Math.sin(a0) * 0.13], [Bp[0] + Math.cos(a1) * 0.13, FL + 0.03, Bp[2] + Math.sin(a1) * 0.13], 0.03, 0.03, { segments: 4 }); }
        b.box('metal', [0.2, 0.02, 0.2], { at: [Bp[0], FL + 0.01, Bp[2]] });
      });
    } else if (p.k === 'strongbox') {
      // the Assay's strongbox: oak bound in iron, a domed lid, a brass padlock on its hasp
      const c = Math.cos(p.rot || 0), sn = Math.sin(p.rot || 0), at = (lx, y, lz) => [p.x + lx * c + lz * sn, y, p.z - lx * sn + lz * c], ry = [0, p.rot || 0, 0];
      b.tinted([0.62, 0.46, 0.34], () => { b.box('furniture_wood', [1.2, 0.62, 0.72], { at: at(0, FL + 0.31, 0), rot: ry }); b.box('furniture_wood', [1.2, 0.16, 0.66], { at: at(0, FL + 0.7, 0), rot: ry }); });
      b.tinted([0.32, 0.31, 0.32], () => { for (const lx of [-0.45, 0, 0.45]) b.box('metal', [0.08, 0.82, 0.76], { at: at(lx, FL + 0.4, 0), rot: ry }); b.box('metal', [1.24, 0.06, 0.76], { at: at(0, FL + 0.6, 0), rot: ry }); });
      b.tinted([1.5, 1.15, 0.5], () => b.box('metal', [0.16, 0.18, 0.06], { at: at(0, FL + 0.52, 0.4), rot: ry }));   // (its padlock, brass: the iron's material tinted, no draw of its own)
    } else if (p.k === 'ctrack' || p.k === 'cabacus' || p.k === 'cbeads' || p.k === 'cframe') {
      // ── the Tally-House's (G4, docs/greenwood-plan.md §4c; convert.js COUNT_3D): each in its own frame, its back to the
      // wall (local −z), turned by p.rot
      const c = Math.cos(p.rot || 0), sn = Math.sin(p.rot || 0), at = (lx, y, lz) => [p.x + lx * c + lz * sn, y, p.z - lx * sn + lz * c], ry = (a = 0) => [0, (p.rot || 0) + a, 0];
      const R = woodRnd(p.seed || 3), bead = (x, y, z, r, tint) => b.tinted(tint, () => b.lathe('count_top', [{ y: -r, r: 0 }, { y: -r * 0.7, r: r * 0.72 }, { y: 0, r }, { y: r * 0.7, r: r * 0.72 }, { y: r, r: 0 }], { segments: 7, at: [x, y, z], rot: [0, 0, Math.PI / 2] }));
      const STONE = [1.0, 0.98, 0.94], STONE_DK = [0.62, 0.6, 0.58];
      if (p.k === 'ctrack') {
        // a rack of tally sticks: an oak frame against the wall, three shelves, the sticks stood in them, each notched; bundles
        // of them tied and hung under the shelves, one sealed in red wax
        b.tinted(OAK, () => { for (const sg of [-1, 1]) b.box('furniture_wood', [0.12, 2.3, 0.5], { at: at(sg * 0.95, FL + 1.15, 0), rot: ry() }); for (const y of [0.35, 1.05, 1.75, 2.3]) b.box('furniture_wood', [2.0, 0.08, 0.5], { at: at(0, FL + y, 0), rot: ry() }); b.box('furniture_wood', [2.0, 2.2, 0.04], { at: at(0, FL + 1.15, -0.24), rot: ry() }); });
        for (const y of [0.39, 1.09, 1.79]) for (let k = 0; k < 13; k++) { const h2 = 0.42 + R(k + y * 10) * 0.2; b.tinted([1.15 - R(k) * 0.25, 0.96 - R(k) * 0.2, 0.7], () => b.box('furniture_wood', [0.045, h2, 0.045], { at: at(-0.82 + k * 0.135, FL + y + h2 / 2, -0.05 + R(k + 7) * 0.1), rot: [0, (p.rot || 0), (R(k + 30) - 0.5) * 0.12] })); }
        b.tinted([0.3, 0.22, 0.16], () => { for (const y of [0.55, 1.25, 1.95]) for (let k = 0; k < 13; k += 4) b.box('furniture_wood', [0.05, 0.012, 0.05], { at: at(-0.82 + k * 0.135, FL + y, 0.0), rot: ry() }); });   // (a notch here and there, dark)
        for (const [lx, y] of [[-0.5, 1.0], [0.3, 1.7], [0.6, 0.98]]) { b.tinted([1.05, 0.88, 0.62], () => b.box('furniture_wood', [0.18, 0.4, 0.14], { at: at(lx, FL + y - 0.25, 0.12), rot: ry() })); b.tinted([0.4, 0.28, 0.18], () => b.box('furniture_wood', [0.2, 0.04, 0.16], { at: at(lx, FL + y - 0.16, 0.12), rot: ry() })); }
        b.tinted([1.6, 0.5, 0.36], () => b.box('cloth_red', [0.1, 0.1, 0.03], { at: at(0.6, FL + 0.78, 0.2), rot: ry() }));   // (its seal)
      } else if (p.k === 'cabacus') {
        // an abacus rail: two iron rods along the wall on oak brackets at its ends and its middle, stone beads the size of
        // fists strung on them, slid into their counts
        const L2 = 2.3;
        b.tinted(OAK, () => { for (const lx of [-L2, 0, L2]) b.box('furniture_wood', [0.18, 1.5, 0.36], { at: at(lx, FL + 0.95, -0.04), rot: ry() }); b.box('furniture_wood', [L2 * 2 + 0.3, 0.12, 0.36], { at: at(0, FL + 1.75, -0.04), rot: ry() }); });
        for (const y of [0.75, 1.35]) {
          b.tinted(TAV_IRON, () => b.box('metal', [L2 * 2, 0.04, 0.04], { at: at(0, FL + y, 0.06), rot: ry() }));
          const n = 9, left = 2 + Math.floor(R(y * 10) * 5);
          for (let k = 0; k < n; k++) { const lx = k < left ? -L2 + 0.24 + k * 0.33 : L2 - 0.24 - (n - 1 - k) * 0.33; if (Math.abs(lx) < 0.2) continue; const [bx, , bz] = at(lx, 0, 0.06); bead(bx, FL + y, bz, 0.15, k % 4 === 3 ? STONE_DK : STONE); }
        }
      } else if (p.k === 'cbeads') {
        // a heap of beads come off a broken rail onto the flags, the rod's broken end in it
        for (let k = 0; k < 16; k++) { const a = R(k) * Math.PI * 2, d = Math.sqrt(R(k + 20)) * 0.8, hh = Math.max(0, 0.5 - d * 0.5); const [bx, , bz] = at(Math.cos(a) * d, 0, Math.sin(a) * d * 0.8); bead(bx, FL + 0.15 + hh * (0.6 + R(k + 40) * 0.4), bz, 0.15, k % 5 === 2 ? STONE_DK : STONE); }
        b.tinted(TAV_IRON, () => b.box('metal', [1.3, 0.04, 0.04], { at: at(0.3, FL + 0.18, 0.4), rot: ry(0.4) }));
      } else {
        // the great frame: the count's own abacus, wall-high. Two great oak uprights on stone plinths, a beam across the top
        // under the cornice, the sill a stone step; seven iron rails between, their beads (built live: stepAbacus); at its
        // foot a low way in its sill, dark, the tallymen's door; the empire's tally cut in the beam
        const HW2 = 2.5, top = p.top || TOP - 0.25;   // (round 2: wider than its footprint along the wall, the bays either side left bare for it: at 1.85 it stood a bookcase's size)
        b.tinted([1.0, 1.0, 0.98], () => { for (const sg of [-1, 1]) b.box('count_top', [0.62, 0.4, 0.66], { at: at(sg * HW2, FL + 0.2, 0), rot: ry() }); b.box('count_wall', [HW2 * 2 + 0.5, 0.3, 0.7], { at: at(0, FL + 0.15, 0.02), rot: ry() }); });
        b.tinted([OAK[0] * 0.9, OAK[1] * 0.9, OAK[2] * 0.9], () => { for (const sg of [-1, 1]) b.box('furniture_wood', [0.42, top - FL - 0.4, 0.46], { at: at(sg * HW2, (FL + 0.4 + top) / 2, 0), rot: ry() }); b.box('furniture_wood', [HW2 * 2 + 0.7, 0.42, 0.56], { at: at(0, top - 0.1, 0), rot: ry() }); b.box('furniture_wood', [HW2 * 2, 0.2, 0.36], { at: at(0, FL + 0.95, 0), rot: ry() }); });
        b.tinted([0.2, 0.18, 0.16], () => { for (let k = 0; k < 4; k++) b.box('furniture_wood', [0.05, 0.26, 0.02], { at: at(-0.2 + k * 0.1, top - 0.1, 0.29), rot: ry() }); b.box('furniture_wood', [0.5, 0.05, 0.02], { at: at(-0.05, top - 0.1, 0.3), rot: [0, p.rot || 0, 0.45] }); });   // (the tally cut in the beam)
        const rails = [], RN = 6, y0 = FL + 1.15, y1 = top - 0.6;   // (the final pass: the frame 0.7 lower, its rails closer, the beads a size down to keep them apart)
        for (let k = 0; k < RN; k++) { const y = y0 + (y1 - y0) * (k / (RN - 1)); rails.push(y); b.tinted(TAV_IRON, () => b.box('metal', [HW2 * 2 - 0.3, 0.05, 0.05], { at: at(0, y, 0.02), rot: ry() })); }
        // the way at its foot: a dark low arch in the sill between the uprights, lamplit from inside
        cryptDark ||= new THREE.MeshBasicMaterial({ color: '#0d0a08' });
        b.box(cryptDark, [1.2, 0.8, 0.05], { at: at(0, FL + 0.5, 0.36), rot: ry() });
        b.tinted([1.0, 1.0, 0.98], () => { for (const sg of [-1, 1]) b.box('count_top', [0.14, 0.9, 0.12], { at: at(sg * 0.66, FL + 0.45, 0.38), rot: ry() }); b.box('count_top', [1.5, 0.14, 0.14], { at: at(0, FL + 0.92, 0.38), rot: ry() }); });
        // the beads, built live
        const NB = 9, geo = new THREE.SphereGeometry(0.13, 9, 7), mat = new THREE.MeshStandardMaterial({ color: '#8e887c', roughness: 0.8, metalness: 0 });   // (round 1: ten to a rail at 0.19 a wall of white stone under the face's light) own.push(mat, geo);
        const inst = new THREE.InstancedMesh(geo, mat, RN * NB); inst.castShadow = true; inst.receiveShadow = true; inst.frustumCulled = false; inst.name = 'ember:abacus';
        const dk = new THREE.Color('#5a5650'), lt = new THREE.Color('#aaa498');
        for (let k = 0; k < RN * NB; k++) inst.setColorAt(k, (k % NB) % 5 === 4 ? dk : lt);
        const live = { inst, geo, rails: rails.map((y, k) => ({ y, left: 1 + Math.floor(R(k + 50) * 6), from: -1, t: 0 })), NB, HW: HW2 - 0.35, at, seen: -1, next: 1.5 + R(9) * 2, clock: 0, seed: p.seed || 1 };
        abacusLive.push(live); stepAbacus(live, 0, null); loose.push(inst);
      }
    } else if (p.k === 'furn') {
      const r = f[p.type](p.x, FL, p.z, p.opts || {}), o = r.object || r.group;
      if (!o) continue;
      o.rotation.y = p.rot || 0; o.scale.setScalar(p.s || 1); o.updateMatrixWorld(true); furn.push(o);
    } else if (COAST_PIECES.has(p.k)) coastPiece(p, COAST_FLAT.has(p.k) ? (bFlat ||= f.builder()) : b, { FL, on, sz, loose });   // (the Tidemark's coast: below; its low pieces cast no shadow, bFlat)
    if (big) b.pop();
  }
  // merged a material at a time (the trim, the furniture): what three can merge, the attributes all of them carry
  const built = b0.build('ember:tavern').group; built.updateMatrixWorld(true);
  const by = new Map();
  for (const root of [built, ...furn]) root.traverse((o) => {
    if (!o.isMesh || Array.isArray(o.material)) return;
    const geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    geo.applyMatrix4(o.matrixWorld);
    (by.get(o.material) || by.set(o.material, []).get(o.material)).push(geo);
  });
  const g = new THREE.Group(); g.name = 'ember:tavern';
  for (const [m, geos] of by) {
    const keep = Object.keys(geos[0].attributes).filter((k) => geos.every((q) => q.attributes[k] && q.attributes[k].itemSize === geos[0].attributes[k].itemSize));
    for (const q of geos) for (const k of Object.keys(q.attributes)) if (!keep.includes(k)) q.deleteAttribute(k);
    for (const q of geos) for (const k of Object.keys(q.morphAttributes)) delete q.morphAttributes[k];
    const merged = geos.length > 1 ? mergeGeometries(geos) : geos[0];
    for (const q of geos) if (q !== merged) q.dispose();
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, m);
    const lit = m === tavernGlass || m === tavernEmber || m === tavernNight || m === tavernNightHi || m === tavernStar || m === tavernGrime || m === cryptDark || m === cryptDamp || m === cryptPatch || m === cryptGold || m === cryptOx || m === cryptSky || m === cryptBrass || m === dockGlint || m === dockMist || m === rampFog || m === palaceSky || m === palaceLit || m === palacePatch || m === countGlass || WOOD_UNLIT.has(m) || COAST_LIT.has(m);
    mesh.castShadow = !lit && m !== tavernWeb; mesh.receiveShadow = !lit;
    g.add(mesh);
  }
  for (const o of loose) g.add(o);
  if (bFlat) { const fg = bFlat.build('ember:coastflat').group; fg.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = true; } }); g.add(fg); }   // (the perf pass: the coast's surf, weed, wrack and marram out of the shadow pass)
  if (webTris.length) { const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(webTris, 3)); g.add(new THREE.Mesh(wg, tavernWebFill)); }
  for (const o of [built, ...furn]) o.traverse((q) => { if (q.isMesh) q.geometry.dispose(); });
  g.dispose = () => { g.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); for (const r of own) r.dispose(); own.length = 0; };   // (the perf pass, v1.146: the harbour's mist and far water were made each build and never let go)
  return g;
}
// ── the Tidemark's coast (convert.js coastDress, coastProp; docs/strand-dungeon.md): the surf on the sea a hand off every
// shore, marram on the dunes, the strand's wrack and driftwood, the sea cave's weed and barnacles at the tide line, kelp
// and wreck timbers at its walls' feet, light down a blowhole, boats drawn up on the sand, a rock pool's skin of water,
// the Lamp Fort's lamp. Built with the rest of a level's trim, one draw a material
const COAST_PIECES = new Set(['surf', 'beachshelf', 'dune', 'marram', 'wrack', 'driftwood', 'tideline', 'kelp', 'wreckwood', 'blowhole', 'beachboat', 'rockpool', 'beacon', 'netrack']);
const COAST_MIST = '#4c5e70', COAST_FAR = '#151e34';   // (the coast's mist a cold grey-blue, its far sea the near sea's body)
const COAST_LIT = new Set();
const COAST_FLAT = new Set(['surf', 'beachshelf', 'marram', 'wrack', 'tideline', 'kelp', 'rockpool', 'blowhole', 'netrack']);
let coastFoam = null, coastFoamFar = null, coastBeam = null, coastPatch = null, coastPool = null, coastGlass = null;
const KELP_C = [0.36, 0.33, 0.2], WEED_C = [0.3, 0.36, 0.22], DRIFT_C = [1.05, 1.02, 0.96], MARRAM_C = [0.74, 0.86, 0.46], MARRAM_DRY = [0.98, 0.9, 0.58];
function coastPiece(p, b, { FL, on, sz, loose }) {
  const R = (k) => ((Math.imul((p.seed | 0) + k * 977, 0x9e3779b1) >>> 0) % 1000) / 1000;
  const unlit = (m) => { COAST_LIT.add(m); return m; };
  if (p.k === 'surf') {
    // a broken line of foam on the water a hand off the shore, and a fainter one further out where the swell breaks
    coastFoam ||= unlit(new THREE.MeshBasicMaterial({ color: '#e6eef0', transparent: true, opacity: 0.78, depthWrite: false }));
    coastFoamFar ||= unlit(new THREE.MeshBasicMaterial({ color: '#c8d8dc', transparent: true, opacity: 0.4, depthWrite: false }));
    const len = Math.hypot(p.x1 - p.x0, p.z1 - p.z0), q = { n: p.n, x: (p.x0 + p.x1) / 2, z: (p.z0 + p.z1) / 2 }, o = p.out, WL = p.y ?? DOCK_WL, off = p.off || 0;   // (y: the overland's sea, its own level; off: out past the beach's shelf, convert.js SHELF)
    for (let t = 0, k = 0; t < len; k++) {
      const w = 0.9 + R(k) * 1.2, gap = 0.05 + R(k + 40) * 0.3, u = t + w / 2 - len / 2;
      b.box(coastFoam, sz(q, Math.min(w, len - t), 0.012, 0.2 + R(k + 7) * 0.16), { at: on(q, u, WL + 0.03, o * (off + 0.16 + R(k + 3) * 0.12)) });
      if (R(k + 11) < 0.35) b.box(coastFoamFar, sz(q, w * 0.8, 0.01, 0.13), { at: on(q, u + 0.2, WL + 0.025, o * (off + 0.55 + R(k + 5) * 0.3)) });
      t += w + gap;
    }
  } else if (p.k === 'beachshelf') {
    // (the final pass) the overland beach's shelf: a slab of wet sand from the sand's lip down under the water, the run's
    // length, so the beach runs into the sea instead of standing over it in a kerb (convert.js SHELF)
    const len = Math.hypot(p.x1 - p.x0, p.z1 - p.z0), q = { n: p.n, x: (p.x0 + p.x1) / 2, z: (p.z0 + p.z1) / 2 }, o = p.out, run = 1.3, bot = p.y - 0.3, top = p.top - 0.04;   // (run, the foot under the water: convert.js SHELF)
    const ang = Math.atan2(top - bot, run), L = Math.hypot(run, top - bot) + 0.12;
    b.tinted([0.92, 0.9, 0.86], () => b.box('wet_sand', sz(q, len + 0.04, 0.06, L), { at: on(q, 0, (top + bot) / 2 - 0.03, o * (run / 2 - 0.05)), rot: q.n === 'z' ? [o * ang, 0, 0] : [0, 0, -o * ang] }));
  } else if (p.k === 'dune') {
    // (the final pass) a dune's mound: a low swell of its sand over its tile, its skirt over the step to the next
    const r = p.r || 0.9, hh = p.h || 0.4, y0 = p.y - hh, prof = (r, top) => [{ y: 0, r }, { y: hh * 0.55, r: r * 0.86 }, { y: hh * 0.95, r: r * 0.58 }, { y: hh + top, r: r * 0.22 }, { y: hh + top + 0.03, r: 0 }];
    b.tinted([1.0, 0.98, 0.95], () => {
      b.lathe('dune_sand', prof(r, 0.14), { segments: 9, at: [p.x, y0, p.z], rot: [0, R(1) * 3, 0], scale: [1, 1, 0.9 + R(2) * 0.2] });
      b.lathe('dune_sand', prof(r * 0.6, 0.22 + R(4) * 0.12), { segments: 7, at: [p.x + (R(5) - 0.5) * 0.5, y0, p.z + (R(6) - 0.5) * 0.5], rot: [0, R(7) * 3, 0] });   // (a second swell off its middle: a crest, not a dome)
    });
  } else if (p.k === 'netrack') {
    // nets drying on the beach: two poles and a bar, the net hung in a sag between them, its cork floats along its foot
    const c = Math.cos(p.rot || 0), s = Math.sin(p.rot || 0), at = (lx, y, lz = 0) => [p.x + lx * c + lz * s, FL + y, p.z - lx * s + lz * c];
    b.tinted(DOCK_WOOD_DARK, () => { for (const sg of [-1, 1]) b.tube('furniture_wood', at(sg * 1.0, 0), at(sg * 1.0, 1.75), 0.06, 0.05, { segments: 6 }); b.tube('furniture_wood', at(-1.1, 1.7), at(1.1, 1.7), 0.04, 0.04, { segments: 5 }); });
    b.tinted([0.66, 0.56, 0.4], () => {
      const sag = (u) => 0.18 * (1 - u * u);
      for (let k = 0; k <= 8; k++) { const lx = -0.95 + k * (1.9 / 8); b.tube('linen', at(lx, 1.68, 0.02), at(lx, 0.35 + sag(lx / 0.95) * 0.5, 0.06), 0.012, 0.012, { segments: 3 }); }
      for (let r = 0; r <= 5; r++) { const y = 1.68 - r * 0.25; for (let k = 0; k < 8; k++) { const a = -0.95 + k * (1.9 / 8), e = a + 1.9 / 8; b.tube('linen', at(a, y - sag(a / 0.95) * r * 0.06, 0.03), at(e, y - sag(e / 0.95) * r * 0.06, 0.03), 0.012, 0.012, { segments: 3 }); } }
    });
    b.tinted([1.3, 0.98, 0.56], () => { for (let k = 0; k <= 4; k++) b.lathe('furniture_wood', [{ y: 0, r: 0.06 }, { y: 0.05, r: 0.075 }, { y: 0.11, r: 0 }], { segments: 6, at: at(-0.9 + k * 0.45, 0.32, 0.06) }); });
  } else if (p.k === 'marram') {
    // marram: a clump of stiff blades, straw-green going pale at the tips, leaning with the wind off the sea
    // (round 2: in the leaves' dark green and two hundredths thick they were unseen at a phone's size: pale linen tinted
    // straw and sea-green, thicker, taller, a clump spread wider)
    const y = p.y ?? FL, lean = 0.22;
    b.tinted(R(1) < 0.35 ? MARRAM_DRY : MARRAM_C, () => { for (let k = 0; k < 11; k++) {   // (the perf pass: 24 doubled the coast floors' triangles with the rest; eleven, broader)
      const a = R(k) * 6.28, r = R(k + 20) * 0.42, x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r, hh = 0.7 + R(k + 5) * 0.6, lx = (R(k + 9) - 0.3) * lean * 2;
      b.tube('linen', [x, y - 0.02, z], [x + lx, y + hh, z + lx * 0.6 + 0.06], 0.065, 0.01, { segments: 3 });
    } });
  } else if (p.k === 'wrack') {
    // the tide line's wrack: dark wrack weed in a ragged band along it, a shell or a crab's back pale among it
    const c = Math.cos(p.rot || 0), s = Math.sin(p.rot || 0), at = (lx, lz) => [p.x + lx * c + lz * s, FL + 0.012, p.z - lx * s + lz * c];
    b.tinted(KELP_C, () => { for (let k = 0; k < 3; k++) { const lx = (R(k) - 0.5) * 0.9, lz = (R(k + 10) - 0.5) * 0.35; b.box('leaves', [0.32 + R(k + 3) * 0.3, 0.02, 0.06 + R(k + 6) * 0.05], { at: at(lx, lz), rot: [0, (p.rot || 0) + (R(k + 13) - 0.5) * 1.2, 0] }); } });
    if (R(30) < 0.6) b.tinted([1.3, 1.24, 1.12], () => b.box('linen', [0.07, 0.03, 0.06], { at: at((R(31) - 0.5) * 0.6, (R(32) - 0.5) * 0.3) }));
  } else if (p.k === 'driftwood') {
    // a driftwood log, bleached silver-grey and smooth, a branch's stub, half sunk in the sand
    const c = Math.cos(p.rot || 0), s = Math.sin(p.rot || 0), L2 = 0.7 + R(1) * 0.5, a = [p.x - c * L2, FL + 0.08, p.z + s * L2], e = [p.x + c * L2, FL + 0.1, p.z - s * L2];
    b.tinted(DRIFT_C, () => {
      b.tube('furniture_wood', a, e, 0.11 + R(2) * 0.04, 0.07, { segments: 7 });
      b.tube('furniture_wood', [p.x + c * 0.3, FL + 0.12, p.z - s * 0.3], [p.x + c * 0.55 + s * 0.4, FL + 0.32, p.z - s * 0.55 + c * 0.4], 0.04, 0.02, { segments: 5 });
    });
  } else if (p.k === 'tideline') {
    // along a sea cave's back wall: the weed's dark band where the tide covers it and over it the barnacles' crust, pale,
    // ragged at its top; a fringe of weed hanging over the weed band
    const len = Math.hypot(p.x1 - p.x0, p.z1 - p.z0), q = { n: p.n, x: (p.x0 + p.x1) / 2, z: (p.z0 + p.z1) / 2 };
    // (round 4: a hand's band of each was a hairline at a phone's size: the weed knee-high in a sea-green, the crust over it
    // taller and paler, in pale linen tinted, not the shingle's dark pebbles)
    b.tinted([0.36, 0.46, 0.3], () => b.box('linen', sz(q, len, 0.62, 0.06), { at: on(q, 0, FL + 0.31, 0.03) }));
    b.tinted([1.6, 1.6, 1.52], () => { for (let t = 0, k = 0; t < len; k++) { const w = 0.35 + R(k) * 0.5, hh = 0.18 + R(k + 50) * 0.24; b.box('sea_shingle', sz(q, Math.min(w, len - t), hh, 0.05), { at: on(q, t + w / 2 - len / 2, FL + 0.62 + hh / 2, 0.035) }); t += w; } });
    b.tinted([0.3, 0.4, 0.22], () => { for (let t = 0.3, k = 0; t < len; t += 0.6, k++) { const u = t - len / 2, hh = 0.14 + R(k + 90) * 0.26; b.tube('linen', on(q, u, FL + 0.64, 0.065), on(q, u + 0.04, FL + 0.64 - hh, 0.09), 0.03, 0.014, { segments: 3 }); } });
  } else if (p.k === 'kelp') {
    // kelp heaped at a wall's foot by the last tide: long olive-brown straps, a bladder or two
    b.tinted(KELP_C, () => { for (let k = 0; k < 5; k++) { const a = (R(k) - 0.5) * 2.4 + (p.rot || 0), r0 = R(k + 3) * 0.2, l = 0.4 + R(k + 6) * 0.45, x0 = p.x + Math.cos(a + 1.6) * r0, z0 = p.z + Math.sin(a + 1.6) * r0;
      b.tube('leaves', [x0, FL + 0.04 + k * 0.012, z0], [x0 + Math.cos(a) * l, FL + 0.03, z0 + Math.sin(a) * l], 0.05, 0.03, { segments: 3 }); } });
    b.tinted([0.6, 0.5, 0.26], () => { for (let k = 0; k < 3; k++) b.lathe('linen', [{ y: 0, r: 0.05 }, { y: 0.05, r: 0.06 }, { y: 0.1, r: 0 }], { segments: 5, at: [p.x + (R(k + 20) - 0.5) * 0.5, FL + 0.05, p.z + (R(k + 24) - 0.5) * 0.4] }); });
  } else if (p.k === 'wreckwood') {
    // a wreck's timbers washed into the cave: two ribs leaning on the wall, a plank across their feet, dark with the wet
    const v0 = 0.85, q = { n: p.n, x: p.x, z: p.z };
    b.tinted([0.42, 0.36, 0.3], () => {
      for (const u of [-0.45, 0.4]) b.tube('furniture_wood', on(q, u, FL + 0.05, v0), on(q, u + 0.15, FL + 1.55, 0.08), 0.09, 0.07, { segments: 6 });
      b.box('furniture_wood', sz(q, 1.6, 0.08, 0.26), { at: on(q, 0, FL + 0.06, v0 + 0.1), rot: p.n === 'z' ? [0, 0.15, 0] : [0, Math.PI / 2 + 0.15, 0] });
    });
    b.tinted(WEED_C, () => b.box('leaves', sz(q, 1.3, 0.05, 0.12), { at: on(q, 0, FL + 0.11, v0 + 0.08) }));
  } else if (p.k === 'blowhole') {
    // light down a blowhole: a pale shaft from the cave's roof (above the frame) to its floor, soft, and the patch it lays
    coastBeam ||= unlit(new THREE.MeshBasicMaterial({ color: new THREE.Color('#b8d4ec').multiplyScalar(0.07), transparent: true, opacity: 1, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    coastPatch ||= unlit(new THREE.MeshBasicMaterial({ color: new THREE.Color('#c8dcf0').multiplyScalar(0.16), transparent: true, opacity: 1, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    for (const r of [1.0, 0.55]) b.tube(coastBeam, [p.x - 0.8, FL + 6.5, p.z - 0.8], [p.x, FL + 0.02, p.z], r * 1.2, r, { segments: 10 });
    b.lathe(coastPatch, [{ y: 0, r: 1.25 }, { y: 0.001, r: 0 }], { segments: 18, at: [p.x, FL + 0.015, p.z] });
    b.lathe(coastPatch, [{ y: 0, r: 0.75 }, { y: 0.001, r: 0 }], { segments: 14, at: [p.x, FL + 0.02, p.z] });
  } else if (p.k === 'beachboat') {
    // a boat drawn up on the sand above the tide, canted on her bilge (or keel up, her bottom tarred), her oars in her
    const c = Math.cos(p.rot || 0), s = Math.sin(p.rot || 0), roll = p.keel ? Math.PI : 0.32, cr = Math.cos(roll), sr = Math.sin(roll);
    const at = (lx, y, lz) => { const yy = (y - 0.36) * cr - lz * sr, zz = (y - 0.36) * sr + lz * cr; return [p.x + lx * c + zz * s, (p.y ?? FL) + (p.keel ? 0.62 : 0.3) + yy, p.z - lx * s + zz * c]; }, rot = (rx = 0, rz = 0) => [rx + roll, p.rot || 0, rz];   // (y: a hull on the Toadking's Mound's wall top, convert.js moundHulls), rot = (rx = 0, rz = 0) => [rx + roll, p.rot || 0, rz];
    b.tinted(p.keel ? [0.16, 0.14, 0.13] : [0.3, 0.25, 0.2], () => {
      b.box('furniture_wood', [2.4, 0.08, 0.7], { at: at(0, 0.36, 0), rot: rot() });
      for (const sg of [-1, 1]) b.box('furniture_wood', [2.6, 0.36, 0.07], { at: at(0, 0.55, sg * 0.42), rot: rot(sg * 0.35) });
      b.box('furniture_wood', [0.07, 0.38, 0.86], { at: at(-1.28, 0.56, 0), rot: rot(0, 0.45) });
      for (const sg of [-1, 1]) b.box('furniture_wood', [0.9, 0.38, 0.07], { at: at(1.5, 0.58, sg * 0.24), rot: [sg * 0.3 + roll, (p.rot || 0) - sg * 0.5, 0] });
    });
    b.tinted([0.8, 0.68, 0.5], () => { for (const sg of [-1, 1]) b.box('furniture_wood', [2.66, 0.06, 0.08], { at: at(0, 0.75, sg * 0.5), rot: rot() }); });   // (her gunwales, the paint worn)
    if (!p.keel) b.tinted(DOCK_WOOD, () => { for (const sg of [-1, 1]) b.box('furniture_wood', [2.0, 0.04, 0.06], { at: at(-0.1, 0.5, sg * 0.18), rot: rot() }); });
  } else if (p.k === 'rockpool') {
    // a rock pool's skin of water in a ring of stones, the sky's grey in it
    coastPool ||= unlit(new THREE.MeshBasicMaterial({ color: '#33505a', transparent: true, opacity: 0.86, depthWrite: false }));
    const r = 0.45 + R(1) * 0.25;
    b.lathe(coastPool, [{ y: 0, r }, { y: 0.001, r: 0 }], { segments: 12, at: [p.x, FL + 0.012, p.z] });
    b.tinted([0.6, 0.62, 0.62], () => { for (let k = 0; k < 9; k++) { const a = (k / 9) * 6.28 + R(k) * 0.4, rr = r + 0.06; b.box('sea_rock_top', [0.16 + R(k + 3) * 0.12, 0.07 + R(k + 6) * 0.06, 0.14], { at: [p.x + Math.cos(a) * rr, FL + 0.04, p.z + Math.sin(a) * rr], rot: [0, a, 0] }); } });
  } else if (p.k === 'beacon') {
    // the Lamp Fort's lamp: a granite drum, the lamp's iron cage over it, its glass lit gold; a hand-rail round it
    coastGlass ||= unlit(new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffc870').multiplyScalar(2.6), fog: false }));
    b.tinted([0.9, 0.92, 0.95], () => { b.lathe('rampart_wall', [{ y: 0, r: 0.95 }, { y: 0.7, r: 0.85 }, { y: 0.78, r: 0.95 }, { y: 0.86, r: 0 }], { segments: 14, at: [p.x, FL, p.z] }); });
    b.box(coastGlass, [0.86, 1.0, 0.86], { at: [p.x, FL + 1.38, p.z] });
    b.tinted(TAV_IRON, () => {
      for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.box('metal', [0.08, 1.2, 0.08], { at: [p.x + dx * 0.46, FL + 1.4, p.z + dz * 0.46] });
      b.box('metal', [1.1, 0.1, 1.1], { at: [p.x, FL + 0.88, p.z] }); b.box('metal', [1.1, 0.1, 1.1], { at: [p.x, FL + 1.98, p.z] });
      b.lathe('metal', [{ y: 0, r: 0.62 }, { y: 0.4, r: 0.12 }, { y: 0.6, r: 0.06 }, { y: 0.62, r: 0 }], { segments: 10, at: [p.x, FL + 2.03, p.z] });
    });
    dockHalo && (() => { const h = new THREE.Sprite(dockHalo); h.position.set(p.x, FL + 1.4, p.z); h.scale.setScalar(4.2); loose.push(h); })();
  }
}
// the coast's sea (convert.js COAST_WATER): a cold slate-green, the sand showing through the shallows, foam where it
// meets the shore, a little glint (a sea, not the harbour's black still water)
const COAST_SEA = ['#2c4a52', '#24404a', '#1d3640', '#172c35'];
function coastAir() {
  const W = game?.world, u = W?.water?.uniforms; if (!u) return;
  if (W.waterBase) Object.assign(W.waterBase, { glint: 0, brightness: 1.0 }); else W.waterBase = { glint: 0, brightness: 1.0 };   // (round 3: its glints read as a field of stars, warm ones off the lamps)
  ['uC0', 'uC1', 'uC2', 'uC3'].forEach((k, i) => u[k]?.value.set(COAST_SEA[i]));
  u.uCrest?.value.set('#6e8e96'); u.uFoam?.value.set('#d8e4e6');
  if (u.uShallowOpacity) u.uShallowOpacity.value = 0.66; if (u.uOpacity) u.uOpacity.value = 0.94; if (u.uSaturation) u.uSaturation.value = 0.75; if (u.uFoamAmount) u.uFoamAmount.value = 1.4;
}
const TAV_H = 3.0, TAV_FLOOR = 1.0;
// ── the Vale's stone (docs/dungeon-looks-plan.md items 1 and 2; docs/art-critic-pass-vale.md): the Old Barrows' timber and
// grave goods, their standing stones; Wickham Keep's parapets, buttresses, slits and piers. Built in buildTavern's one
// batch (convert.js barrowDress, BARROW_3D, curtainRun, KEEP_3D). `on`/`sz`: buildTavern's wall frame (u along the wall,
// v out of it into the room).
const BARROW_OAK = [0.46, 0.34, 0.25], BARROW_OAK_LIT = [0.66, 0.5, 0.36], CLAY = [[1.3, 0.86, 0.6], [1.18, 0.98, 0.78], [0.9, 0.64, 0.46]];
const HORN = [1.5, 1.38, 1.1];
function valeBarrow(b, p, on, sz, tilt, FL) {
  const R = (k) => ((Math.imul((p.seed || 7) + k * 977, 0x9e3779b1) >>> 0) % 1000) / 1000;
  cryptDark ||= new THREE.MeshBasicMaterial({ color: '#0d0a08' });
  // a pot of the dead's, its own shape, lidded (the crypt's urns, a coarser clay)
  const pot = (at, H, Wd, k) => { b.tinted(CLAY[k % 3], () => b.lathe('crypt_cap', [{ y: 0, r: Wd * 0.55 }, { y: 0.04, r: Wd * 0.72 }, { y: H * 0.45, r: Wd }, { y: H * 0.85, r: Wd * 0.6 }, { y: H, r: Wd * 0.68 }], { segments: 10, at })); b.tinted([1.0, 0.9, 0.78], () => b.lathe('crypt_cap', [{ y: 0, r: Wd * 0.7 }, { y: 0.05, r: Wd * 0.5 }, { y: 0.09, r: 0 }], { segments: 8, at: [at[0], at[1] + H, at[2]] })); };
  // a round shield, limewood painted and faded, an iron boss and rim; `flat`: laid on its back, else leant on the wall
  const shield = (at, Rr, rot, k) => {
    const tint = [[0.9, 0.42, 0.3], [0.86, 0.74, 0.5], [0.5, 0.6, 0.72], [0.8, 0.62, 0.42]][k % 4];
    b.tinted(tint, () => b.lathe('furniture_wood', [{ y: 0, r: 0 }, { y: 0.02, r: Rr }, { y: 0.05, r: Rr }, { y: 0.06, r: 0 }], { segments: 14, at, rot }));
    b.tinted([0.42, 0.4, 0.4], () => { b.lathe('metal', [{ y: 0.03, r: Rr + 0.03 }, { y: 0.03, r: Rr - 0.03 }, { y: 0.07, r: Rr - 0.03 }, { y: 0.07, r: Rr + 0.03 }, { y: 0.03, r: Rr + 0.03 }], { segments: 14, at, rot }); b.lathe('metal', [{ y: 0.05, r: 0.09 }, { y: 0.11, r: 0.07 }, { y: 0.14, r: 0 }], { segments: 8, at, rot }); });
  };
  if (p.k === 'bniche') {
    // a niche in the drystone: a dark recess, a slab ledge and a slab sill under it, an oak post either side and a heavy
    // lintel over (the barrow's timber), the dead's grave goods on the ledge
    const H = 1.15, Wn = 1.5, y0 = FL + 0.46;
    b.box(cryptDark, sz(p, Wn, H, 0.04), { at: on(p, 0, y0 + H / 2, 0.02) });
    b.tinted([1.12, 1.08, 1.0], () => { b.box('barrow_drystone', sz(p, Wn + 0.5, 0.14, 0.5), { at: on(p, 0, y0 - 0.07, 0.25) }); b.box('barrow_drystone', sz(p, Wn + 0.2, 0.32, 0.36), { at: on(p, 0, FL + 0.16, 0.18) }); });
    b.tinted(BARROW_OAK, () => { for (const sg of [-1, 1]) b.box('furniture_wood', sz(p, 0.22, H + 0.5, 0.22), { at: on(p, sg * (Wn / 2 + 0.11), FL + (H + 0.5) / 2, 0.13) }); b.box('furniture_wood', sz(p, Wn + 0.85, 0.28, 0.34), { at: on(p, 0, y0 + H + 0.14, 0.17) }); });
    b.tinted(BARROW_OAK_LIT, () => b.box('furniture_wood', sz(p, Wn + 0.85, 0.04, 0.36), { at: on(p, 0, y0 + H + 0.3, 0.18) }));
    const v = p.seed % 4, ly = y0;
    if (v === 0 || v === 3) { pot(on(p, -0.38, ly, 0.2), 0.42, 0.2, p.seed); pot(on(p, 0.05, ly, 0.24), 0.34, 0.17, p.seed + 1); }
    if (v === 0 || v === 2) skull(b, p, v === 0 ? 0.45 : -0.42, ly + 0.14, 0.13, 0.2);
    if (v === 1 || v === 3) shield(on(p, v === 1 ? -0.15 : 0.42, ly + 0.43, 0.16), 0.4, p.n === 'z' ? [Math.PI / 2 - 0.2, 0, 0] : [0, 0, -Math.PI / 2 + 0.2], p.seed);
    if (v === 1) b.tinted([0.62, 0.48, 0.34], () => { for (const sg of [-1, 1]) { b.tube('furniture_wood', on(p, sg * 0.62, ly + 0.02, 0.12), on(p, sg * 0.1, ly + 1.08, 0.06), 0.025, 0.025, { segments: 5 }); b.tinted([0.6, 0.6, 0.64], () => b.box('metal', sz(p, 0.07, 0.2, 0.04), { at: on(p, sg * 0.06, ly + 1.15, 0.06), rot: tilt(p, sg * 0.45) })); } });
    if (v === 2) {   // a drinking horn on its side, and a pot
      b.tinted(HORN, () => { const pts = [[-0.1, 0.12, 0.08], [0.12, 0.08, 0.075], [0.3, 0.14, 0.055], [0.42, 0.28, 0.035], [0.45, 0.4, 0.015]]; for (let k = 0; k + 1 < pts.length; k++) b.tube('linen', on(p, pts[k][0], ly + pts[k][1], 0.22), on(p, pts[k + 1][0], ly + pts[k + 1][1], 0.22), pts[k][2], pts[k + 1][2], { segments: 7 }); });
      b.tinted([0.62, 0.58, 0.5], () => b.lathe('metal', [{ y: 0, r: 0.085 }, { y: 0.03, r: 0.085 }, { y: 0.04, r: 0 }], { segments: 8, at: on(p, -0.1, ly + 0.12, 0.22), rot: p.n === 'z' ? [0, 0, Math.PI / 2] : [Math.PI / 2, 0, 0] }));
      pot(on(p, 0.48, ly, 0.22), 0.36, 0.18, p.seed + 2);
    }
  } else if (p.k === 'bdoor') {
    // a passage's mouth into the mound: an oak post at either side and a lintel across over a figure's head, a wedge of
    // drystone packed on it (earth: the cut's own, the turf over)
    const len = Math.hypot(p.x1 - p.x0, p.z1 - p.z0), q = { n: p.n, x: (p.x0 + p.x1) / 2, z: (p.z0 + p.z1) / 2 }, Y = FL + 2.45;
    b.tinted(BARROW_OAK, () => {
      for (const sg of [-1, 1]) { b.box('furniture_wood', sz(q, 0.34, Y - FL, 0.34), { at: on(q, sg * (len / 2 - 0.05), FL + (Y - FL) / 2, 0.05) }); b.box('barrow_drystone', sz(q, 0.6, 0.3, 0.6), { at: on(q, sg * (len / 2 - 0.05), FL + 0.15, 0.05) }); }
      b.box('furniture_wood', sz(q, len + 0.9, 0.4, 0.42), { at: on(q, 0, Y + 0.2, 0.05) });
    });
    b.tinted(BARROW_OAK_LIT, () => b.box('furniture_wood', sz(q, len + 0.9, 0.05, 0.44), { at: on(q, 0, Y + 0.42, 0.05) }));
    b.tinted([1.05, 1.0, 0.94], () => b.box(p.earth ? 'barrow_cut' : 'barrow_drystone', sz(q, len + 0.4, 0.5, 0.5), { at: on(q, 0, Y + 0.67, -0.2) }));
  } else if (p.k === 'bier') {
    // the dead laid out: an oak bier on four legs, the body under its shroud, a round shield on the chest and the spear laid
    // beside it; a robbed one's shroud torn back on the bones, its shield thrown down
    const c = Math.cos(p.rot || 0), s = Math.sin(p.rot || 0), W = (lx, lz) => [p.x + lx * c + lz * s, p.z - lx * s + lz * c], yaw = [0, p.rot || 0, 0];
    const at = (lx, y, lz) => { const [x, z] = W(lx, lz); return [x, y, z]; };
    b.tinted(BARROW_OAK, () => { for (const [lx, lz] of [[-0.9, -0.32], [0.9, -0.32], [-0.9, 0.32], [0.9, 0.32]]) b.box('furniture_wood', [0.12, 0.5, 0.12], { at: at(lx, FL + 0.25, lz), rot: yaw }); b.box('furniture_wood', [2.1, 0.1, 0.82], { at: at(0, FL + 0.55, 0), rot: yaw }); });
    b.tinted(BARROW_OAK_LIT, () => { for (const lz of [-0.4, 0.4]) b.box('furniture_wood', [2.16, 0.06, 0.06], { at: at(0, FL + 0.62, lz), rot: yaw }); });
    if (!p.robbed) {
      b.tinted([0.92, 0.88, 0.78], () => { b.box('linen', [1.5, 0.22, 0.5], { at: at(0.05, FL + 0.71, 0), rot: yaw }); b.box('linen', [0.34, 0.26, 0.34], { at: at(-0.85, FL + 0.73, 0), rot: yaw }); b.box('linen', [0.3, 0.16, 0.42], { at: at(0.86, FL + 0.84, 0), rot: yaw }); });
      shield(at(-0.15, FL + 0.82, 0), 0.34, null, p.seed);
      b.tinted([0.62, 0.48, 0.34], () => b.tube('furniture_wood', at(-1.15, FL + 0.66, 0.36), at(1.2, FL + 0.66, 0.36), 0.025, 0.025, { segments: 5 }));
      b.tinted([0.58, 0.58, 0.62], () => b.box('metal', [0.26, 0.03, 0.08], { at: at(1.32, FL + 0.66, 0.36), rot: yaw }));
    } else {
      b.tinted([0.86, 0.8, 0.7], () => { b.box('linen', [0.8, 0.08, 0.55], { at: at(0.45, FL + 0.64, 0.05), rot: [0.1, (p.rot || 0) + 0.3, 0] }); });
      b.tinted(BONE_TINT, () => { for (let k = 0; k < 5; k++) b.box('linen', [0.42, 0.05, 0.05], { at: at(-0.5 + k * 0.18, FL + 0.64, (R(k) - 0.5) * 0.4), rot: [0, (p.rot || 0) + (R(k + 3) - 0.5) * 2, 0] }); });
      shield(at(0.4, FL + 0.03, 0.85), 0.34, [0.1, 0, 0.12], p.seed);
    }
  } else if (p.k === 'menhir') {
    // a standing stone: a rough slab of the moor's grey rock, broader than deep, leaning a little, lichen-pale at the top;
    // fallen: its stump, and the rest of it lying by
    const yaw = R(1) * 3.14, lean = (R(2) - 0.5) * 0.12, Hm = p.fallen ? 0.75 + R(3) * 0.3 : 2.2 + R(3) * 0.6, Wd = 0.68 + R(4) * 0.14;   // (round 2: broader, a slab, not a spire)
    const prof = p.fallen ? [{ y: 0, r: Wd * 1.05 }, { y: 0.2, r: Wd }, { y: Hm * 0.8, r: Wd * 0.92 }, { y: Hm, r: Wd * 0.55 }, { y: Hm + 0.05, r: 0 }]
      : [{ y: 0, r: Wd * 1.05 }, { y: 0.25, r: Wd }, { y: Hm * 0.5, r: Wd * 0.94 }, { y: Hm * 0.82, r: Wd * 0.78 }, { y: Hm * 0.95, r: Wd * 0.45 }, { y: Hm, r: 0 }];
    b.tinted([0.98, 0.97, 0.92], () => b.lathe('crypt_cap', prof, { segments: 5, at: [p.x, FL - 0.05, p.z], rot: [lean, yaw, -lean * 0.5], scale: [1, 1, 0.55] }));
    b.tinted([0.9, 0.95, 0.78], () => b.lathe('moss_stone', [{ y: 0, r: Wd * 1.1 }, { y: 0.12, r: Wd * 1.08 }, { y: 0.2, r: 0 }], { segments: 5, at: [p.x, FL - 0.04, p.z], rot: [0, yaw, 0], scale: [1, 1, 0.65] }));   // (the turf round its foot)
    if (p.fallen) b.tinted([0.94, 0.93, 0.88], () => b.box('crypt_cap', [1.7, 0.5, 0.75], { at: [p.x + Math.cos(yaw) * 1.25, FL + 0.22, p.z - Math.sin(yaw) * 1.25], rot: [0.08, yaw + 0.4, 0.05] }));
  } else if (p.k === 'bguard') {
    // (the final pass: the Barrow Door's guardians were the old voxel statues, Emberlit's) a guardian of the barrow door: a
    // legionary cut in the moor's grey stone twice a man's height on a drystone plinth, facing out into the room, his tall
    // shield up on his left, his spear grounded on his right, his cloak hanging behind; lichen-pale on his shoulders and
    // helm, the turf round the plinth's foot
    const f = p.face ?? 1, at = (lx, y, lz) => [p.x + lx, y, p.z + lz * f], STONE = [0.98, 0.97, 0.92], DARK = [0.78, 0.77, 0.74], LICHEN = [1.02, 1.04, 0.9];
    const P0 = FL + 0.55;   // (the plinth's top)
    b.tinted([1.06, 1.02, 0.96], () => { b.box('barrow_drystone', [1.15, 0.42, 1.15], { at: at(0, FL + 0.21, 0) }); b.box('barrow_drystone', [1.02, 0.14, 1.02], { at: at(0, FL + 0.48, 0) }); });
    b.tinted([0.9, 0.95, 0.78], () => b.lathe('moss_stone', [{ y: 0, r: 0.86 }, { y: 0.1, r: 0.84 }, { y: 0.18, r: 0 }], { segments: 6, at: [p.x, FL - 0.04, p.z] }));
    b.tinted(STONE, () => {
      for (const sg of [-1, 1]) { b.box('crypt_cap', [0.26, 1.3, 0.312], { at: at(sg * 0.195, P0 + 0.65, 0.026) }); b.box('crypt_cap', [0.312, 0.156, 0.442], { at: at(sg * 0.195, P0 + 0.078, 0.078) }); }   // (legs, feet)
      b.lathe('crypt_cap', [{ y: 0, r: 0.468 }, { y: 0.468, r: 0.429 }, { y: 0.52, r: 0 }], { segments: 8, at: at(0, P0 + 1.196, 0), scale: [1, 1, 0.72] });   // (the kilt of straps)
      b.lathe('crypt_cap', [{ y: 0, r: 0.39 }, { y: 0.585, r: 0.468 }, { y: 1.066, r: 0.52 }, { y: 1.17, r: 0 }], { segments: 8, at: at(0, P0 + 1.664, 0), scale: [1, 1, 0.68] });   // (the cuirass)
      b.box('crypt_cap', [1.118, 1.235, 0.156], { at: at(0, P0 + 2.015, -0.312) });   // (the cloak behind)
      b.box('crypt_cap', [0.182, 0.806, 0.208], { at: at(0.546, P0 + 2.236, 0.052), rot: [0, 0, 0.12] });   // (the spear arm, down to the shaft)
      b.lathe('crypt_cap', [{ y: 0, r: 0.13 }, { y: 0.156, r: 0.13 }, { y: 0.208, r: 0 }], { segments: 6, at: at(0, P0 + 2.756, 0) });   // (the neck)
      b.lathe('crypt_cap', [{ y: 0, r: 0.221 }, { y: 0.156, r: 0.26 }, { y: 0.364, r: 0.247 }, { y: 0.52, r: 0.156 }, { y: 0.585, r: 0 }], { segments: 8, at: at(0, P0 + 2.886, 0.013) });   // (the head under the helm)
    });
    b.tinted(LICHEN, () => {
      for (const sg of [-1, 1]) b.lathe('crypt_cap', [{ y: 0, r: 0.221 }, { y: 0.13, r: 0.195 }, { y: 0.208, r: 0 }], { segments: 6, at: at(sg * 0.494, P0 + 2.6, 0), scale: [1, 0.8, 1] });   // (the pauldrons)
      b.box('crypt_cap', [0.091, 0.208, 0.546], { at: at(0, P0 + 3.484, -0.026) });   // (the helm's crest)
      b.lathe('crypt_cap', [{ y: 0, r: 0.312 }, { y: 0.039, r: 0.286 }, { y: 0.065, r: 0 }], { segments: 8, at: at(0, P0 + 3.068, 0.013) });   // (the helm's brim)
    });
    b.tinted(DARK, () => {
      b.box('crypt_cap', [0.143, 1.794, 0.988], { at: at(-0.572, P0 + 1.885, 0.26), rot: [0, -0.35 * f, 0] });   // (the tall shield up on his left)
      b.lathe('crypt_cap', [{ y: 0, r: 0.182 }, { y: 0.104, r: 0.13 }, { y: 0.143, r: 0 }], { segments: 7, at: at(-0.65, P0 + 1.885, 0.312), rot: [0, 0, Math.PI / 2] });   // (its boss)
      b.tube('crypt_cap', at(0.65, P0 + 0.026, 0.13), at(0.65, P0 + 4.355, 0.13), 0.058, 0.052, { segments: 6 });   // (the spear, grounded)
      b.lathe('crypt_cap', [{ y: 0, r: 0.078 }, { y: 0.13, r: 0.104 }, { y: 0.494, r: 0 }], { segments: 4, at: at(0.65, P0 + 4.329, 0.13) });   // (its head)
    });
  } else if (p.k === 'brack') {
    // (the final pass: the Muster Hall's racks were the legion's cards against the drystone) a spear rack of the barrow's oak:
    // two posts and two rails against the wall, five spears stood in it leaning back, two round shields hung on its foot rail
    b.tinted(BARROW_OAK, () => { for (const sg of [-1, 1]) b.box('furniture_wood', sz(p, 0.14, 1.7, 0.14), { at: on(p, sg * 0.75, FL + 0.85, 0.2) }); for (const y of [0.42, 1.42]) b.box('furniture_wood', sz(p, 1.7, 0.1, 0.12), { at: on(p, 0, FL + y, 0.24) }); });
    b.tinted(BARROW_OAK_LIT, () => b.box('furniture_wood', sz(p, 1.7, 0.03, 0.14), { at: on(p, 0, FL + 1.48, 0.24) }));
    for (let k = 0; k < 5; k++) { const u = -0.56 + k * 0.28, top = FL + 2.1 + R(k) * 0.25;
      b.tinted([0.62, 0.48, 0.34], () => b.tube('furniture_wood', on(p, u, FL + 0.02, 0.36), on(p, u + (R(k + 5) - 0.5) * 0.08, top, 0.12), 0.024, 0.022, { segments: 5 }));
      b.tinted([0.66, 0.66, 0.7], () => b.lathe('metal', [{ y: 0, r: 0.03 }, { y: 0.06, r: 0.045 }, { y: 0.26, r: 0 }], { segments: 4, at: on(p, u + (R(k + 5) - 0.5) * 0.08, top - 0.01, 0.12) })); }
    for (const [u, k] of [[-0.4, 0], [0.42, 1]]) shield(on(p, u, FL + 0.72, 0.42), 0.32, p.n === 'z' ? [Math.PI / 2 - 0.12, 0, 0] : [0, 0, -Math.PI / 2 + 0.12], p.seed + k);
  } else if (p.k === 'bstd') {
    // (the final pass) a legion's standard: a pole in a drystone base, its crossbar and the cloth hung from it, the empire's red
    // faded to rust with a pale ember worked on it, bronze discs down the pole and a bronze ember at its head
    b.tinted([1.05, 1.0, 0.94], () => b.box('barrow_drystone', [0.5, 0.3, 0.5], { at: [p.x, FL + 0.15, p.z] }));
    b.tinted([0.5, 0.38, 0.28], () => b.tube('furniture_wood', [p.x, FL + 0.2, p.z], [p.x, FL + 3.1, p.z], 0.04, 0.035, { segments: 6 }));
    b.tinted([0.5, 0.38, 0.28], () => b.box('furniture_wood', sz(p, 0.95, 0.06, 0.06), { at: on(p, 0, FL + 2.85, 0.05) }));
    b.tinted([0.72, 0.22, 0.16], () => b.box('linen', sz(p, 0.82, 1.15, 0.03), { at: on(p, 0, FL + 2.25, 0.08) }));
    b.tinted([1.25, 1.05, 0.72], () => { b.lathe('linen', [{ y: 0, r: 0 }, { y: 0.01, r: 0.17 }, { y: 0.03, r: 0 }], { segments: 10, at: on(p, 0, FL + 2.32, 0.1), rot: p.n === 'z' ? [Math.PI / 2, 0, 0] : [0, 0, -Math.PI / 2] }); for (const sg of [-1, 1]) b.box('linen', sz(p, 0.05, 0.16, 0.02), { at: on(p, sg * 0.3, FL + 1.6, 0.08) }); });
    b.tinted([1.1, 0.82, 0.45], () => { for (const y of [1.25, 1.45]) b.lathe('metal', [{ y: 0, r: 0 }, { y: 0.01, r: 0.1 }, { y: 0.03, r: 0 }], { segments: 10, at: on(p, 0, FL + y, 0.06), rot: p.n === 'z' ? [Math.PI / 2, 0, 0] : [0, 0, -Math.PI / 2] }); b.lathe('metal', [{ y: 0, r: 0.07 }, { y: 0.12, r: 0.11 }, { y: 0.3, r: 0 }], { segments: 6, at: [p.x, FL + 3.08, p.z] }); });
  } else if (p.k === 'bshore') {
    // the Redhand's shoring: a timber set, two posts and a cap, the planks behind it holding the cut
    b.tinted(BARROW_OAK, () => { for (const sg of [-1, 1]) b.box('furniture_wood', sz(p, 0.2, 2.1, 0.2), { at: on(p, sg * 0.85, FL + 1.05, 0), rot: tilt(p, sg * 0.05) }); b.box('furniture_wood', sz(p, 2.3, 0.24, 0.26), { at: on(p, 0, FL + 2.12, 0) }); });
    b.tinted([0.66, 0.52, 0.4], () => { for (const y of [0.35, 0.75, 1.15]) b.box('wood_planks', sz(p, 1.75, 0.3, 0.05), { at: on(p, 0, FL + y, -0.14), rot: tilt(p, (R(y * 10) - 0.5) * 0.06) }); });
  } else if (p.k === 'bpost') {
    // a post against the cut, wedged under a cap board, two planks behind it at the foot
    b.tinted(BARROW_OAK, () => { b.box('furniture_wood', sz(p, 0.22, 2.0, 0.22), { at: on(p, 0, FL + 1.0, 0.13), rot: tilt(p, (R(1) - 0.5) * 0.08) }); b.box('furniture_wood', sz(p, 1.3, 0.2, 0.18), { at: on(p, 0, FL + 2.06, 0.11) }); });
    b.tinted([0.62, 0.5, 0.38], () => { for (const y of [0.25, 0.58]) b.box('wood_planks', sz(p, 1.5, 0.28, 0.05), { at: on(p, (R(2) - 0.5) * 0.3, FL + y, 0.03) }); });
  }
}
function valeKeep(b, p, on, sz, FL) {
  if (p.k === 'kparapet' || p.k === 'kmerlons') {
    // the curtain's crenellations along its top (the back walls: over the wall's own tile, behind the face), or the near
    // runs' breast-high parapet with its merlons (over the tile in front, ahead of the line)
    const len = Math.hypot(p.x1 - p.x0, p.z1 - p.z0), q = { n: p.n, x: (p.x0 + p.x1) / 2, z: (p.z0 + p.z1) / 2 }, v = p.k === 'kparapet' ? -0.5 : 0.5, step = p.k === 'kparapet' ? 1.25 : 1.5;
    b.tinted([1.16, 1.12, 1.06], () => b.box('keep_ashlar', sz(q, len, 0.1, 1.08), { at: on(q, 0, p.y + 0.05, v) }));
    b.tinted([1.0, 0.98, 0.95], () => { for (let t = 0.45; t < len - 0.2; t += step) b.box('keep_ashlar', sz(q, 0.66, p.k === 'kparapet' ? 0.62 : 0.46, 0.84), { at: on(q, t - len / 2, p.y + (p.k === 'kparapet' ? 0.41 : 0.33), v) }); });
  } else if (p.k === 'kbutt') {
    // a buttress against the curtain, stepped back under a sloped weathering near the top
    const H = p.top - FL;
    b.tinted([0.92, 0.9, 0.86], () => { b.box('keep_ashlar', sz(p, 0.8, H * 0.62, 0.55), { at: on(p, 0, FL + H * 0.31, 0.27) }); b.box('keep_ashlar', sz(p, 0.7, H * 0.3, 0.32), { at: on(p, 0, FL + H * 0.62 + H * 0.15, 0.16) }); });
    b.tinted([1.1, 1.06, 1.0], () => { b.box('keep_ashlar', sz(p, 0.86, 0.12, 0.5), { at: on(p, 0, FL + H * 0.62 + 0.02, 0.32), rot: p.n === 'z' ? [0.5, 0, 0] : [0, 0, -0.5] }); });
  } else if (p.k === 'kslit') {
    // an arrow slit: a tall dark gap in a dressed surround
    b.tinted([1.12, 1.08, 1.02], () => b.box('keep_ashlar', sz(p, 0.5, 1.2, 0.06), { at: on(p, 0, p.y, 0.03) }));
    b.box(cryptDark ||= new THREE.MeshBasicMaterial({ color: '#0d0a08' }), sz(p, 0.13, 0.95, 0.03), { at: on(p, 0, p.y, 0.065) });
    b.box(cryptDark, sz(p, 0.36, 0.11, 0.03), { at: on(p, 0, p.y - 0.12, 0.065) });
  } else if (p.k === 'hpost') {
    // the great hall's aisle post: an oak post from a stone pad up to the roof's beam, braced
    const TOPY = FL + TAV_H;
    b.tinted([0.9, 0.88, 0.84], () => b.box('keep_ashlar', [0.62, 0.22, 0.62], { at: [p.x, FL + 0.11, p.z] }));
    b.tinted(OAK, () => { b.box('furniture_wood', [0.36, TAV_H, 0.36], { at: [p.x, FL + TAV_H / 2, p.z] }); for (const [dx, dz] of [[1, 0], [-1, 0]]) b.box('furniture_wood', [0.14, 0.9, 0.14], { at: [p.x + dx * 0.32, TOPY - 0.5, p.z + dz * 0.32], rot: [0, 0, -dx * 0.7] }); b.box('furniture_wood', [1.5, 0.26, 0.3], { at: [p.x, TOPY - 0.1, p.z] }); });
  } else if (p.k === 'kpier') {
    // a yard's pier of the curtain's ashlar, capped; low: its stump, a block fallen by it
    const H = p.low ? 0.9 : 2.3;
    b.tinted([0.95, 0.93, 0.9], () => b.box('keep_ashlar', [0.82, H, 0.82], { at: [p.x, FL + H / 2, p.z] }));
    b.tinted([1.12, 1.08, 1.02], () => b.box('keep_ashlar', [1.0, 0.16, 1.0], { at: [p.x, FL + H + 0.08, p.z] }));
    if (p.low) b.tinted([0.9, 0.88, 0.84], () => b.box('keep_ashlar', [0.8, 0.55, 0.6], { at: [p.x + 0.9, FL + 0.27, p.z + 0.4], rot: [0.06, 0.5, 0.1] }));
  }
}
/** the crypt's pieces the Undercroft builds in its own brick, and how (fenB, buildTavern) */
const FEN_KINDS = new Set(['pier', 'cornice', 'plinth', 'arcade', 'skullniche', 'lightwell']), FEN_DRAWS = new Set(['box', 'lathe', 'tube', 'quad', 'poly', 'tri']);
const FEN_MAT = { crypt_wall: 'fen_brick', crypt_cap: 'fen_lime', crypt_top: 'fen_top' };
/** (H4) the stones, cloths and gilt a frozen floor's pieces take in their rimed twins (`<name>_ice`, the texture set's `rimed`) */
const ICE_MAT = new Set(['palace_flag', 'palace_flag2', 'palace_yard', 'palace_wall', 'palace_top', 'palace_sill', 'palace_sill_top', 'palace_cap', 'palace_porphyry', 'palace_weave', 'palace_gilt',
  'crypt_flag', 'crypt_ledger', 'crypt_top', 'crypt_sill', 'crypt_sill_top', 'crypt_cap', 'crypt_wall', 'ossuary_wall']);
const CR_SPRING = 1.0 + 2.25;   // (where the crypt's arches spring, over a figure's head: its walls stand four units, convert.js CR_BACK)   // (a back wall's height over the floor: convert.js TAV_BACK, level 8, over the floor's 2)
// ── the Magma Vault's magma (convert.js magmaFlow; docs/art-critic-pass-magma-vault.md) ─────────────────────────────────
// Its tiles as one flow: each a quad laid just over the floor (Luminati's floor is a solid block of two of our tiles a
// side: a channel one of ours wide can't be cut into it), cut into a 4 × 4 grid, every vertex carrying how far
// it is from an open edge (a side with no magma beyond it), so the crust gathers at the banks and a run of tiles is one
// channel, not a row of squares. The surface is the floor's own world space through value noise, two layers drifting
// different ways slowly over time (magmaT, the frame's), banded into crust, red, orange and yellow-white; unlit (it is
// the light), the hottest over 1 so the bloom takes it; the frame's fog over it as over the floor. A lip of black rock
// along each open edge. One draw for the surface and one for the lip, however many tiles.
const magmaMats = []; let magmaT = 0;
const MAGMA_NOISE = `
float mh(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float mn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mh(i), mh(i + vec2(1.0, 0.0)), f.x), mix(mh(i + vec2(0.0, 1.0)), mh(i + vec2(1.0, 1.0)), f.x), f.y); }`;
function buildMagma(cells) {
  const g = new THREE.Group(); g.name = 'ember:magma';
  const N = 4, pos = [], crust = [], idx = [], lip = [];
  for (const [x, z, m] of cells) {
    const y = game.tileMap.getHeight(x, z) + 0.025, b = pos.length / 3;   // (on the floor: its block is solid, a sunk surface was hidden under it)
    // (x, z: the tile's middle in Luminati's units; a tile of ours is half a unit)
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
      const u = i / N, v = j / N;
      // distance (in tiles) to the nearest open side: n (−z) 1, e (+x) 2, s (+z) 4, w (−x) 8
      let d = 1;
      if (!(m & 1)) d = Math.min(d, v); if (!(m & 4)) d = Math.min(d, 1 - v); if (!(m & 8)) d = Math.min(d, u); if (!(m & 2)) d = Math.min(d, 1 - u);
      pos.push(x - 0.25 + u * 0.5, y, z - 0.25 + v * 0.5); crust.push(d);
    }
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = b + j * (N + 1) + i; idx.push(a, a + N + 1, a + 1, a + 1, a + N + 1, a + N + 2); }
    // the lip: a low black kerb on each open side, standing over the floor
    const k = (cx, cz, w, d) => lip.push([cx, game.tileMap.getHeight(x, z), cz, w, d]);
    if (!(m & 1)) k(x, z - 0.26, 0.56, 0.06); if (!(m & 4)) k(x, z + 0.26, 0.56, 0.06); if (!(m & 8)) k(x - 0.26, z, 0.06, 0.56); if (!(m & 2)) k(x + 0.26, z, 0.06, 0.56);
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('crust', new THREE.Float32BufferAttribute(crust, 1)); geo.setIndex(idx);
  const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: true });
  const u = { value: magmaT }; mat.userData.u = u;
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uMagmaT = u;
    sh.vertexShader = 'attribute float crust;\nvarying float vCrust;\nvarying vec2 vMW;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vCrust = crust; vMW = (modelMatrix * vec4(position, 1.0)).xz;');
    sh.fragmentShader = 'uniform float uMagmaT;\nvarying float vCrust;\nvarying vec2 vMW;\n' + MAGMA_NOISE + '\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
  { vec2 p = vMW * 3.2;
    // (round 1: one flat bright band, a neon tube: cooler now, darker plates of crust drifting on it, the bright only in
    // the cracks between them)
    float a = mn(p + vec2(uMagmaT * 0.16, uMagmaT * 0.05)), b = mn(p * 2.4 - vec2(uMagmaT * 0.09, -uMagmaT * 0.17));
    float heat = 0.6 * a + 0.4 * b;
    heat *= smoothstep(0.0, 0.5, vCrust);                        // (cooler toward the banks)
    float cr = smoothstep(0.5, 0.36, heat) * 0.92 + smoothstep(0.14, 0.0, vCrust) * 0.9;   // (crust: the cold plates, and the banks)
    vec3 hot = mix(vec3(0.42, 0.07, 0.02), vec3(0.95, 0.3, 0.06), smoothstep(0.42, 0.62, heat));
    hot = mix(hot, vec3(1.45, 0.78, 0.26), smoothstep(0.7, 0.86, heat));
    diffuseColor.rgb = mix(hot, vec3(0.11, 0.05, 0.035), clamp(cr, 0.0, 1.0)); }`);
  };
  mat.customProgramCacheKey = () => 'ember-magma-2';
  const surf = new THREE.Mesh(geo, mat); surf.name = 'ember:magma:surface'; g.add(surf); magmaMats.push(mat);
  if (lip.length) {
    const lg = []; for (const [cx, y, cz, w, d] of lip) { const q = new THREE.BoxGeometry(w, 0.09, d); q.translate(cx, y + 0.045, cz); lg.push(q); }
    const merged = mergeGeometries(lg); for (const q of lg) q.dispose();
    const lm = new THREE.Mesh(merged, new THREE.MeshStandardMaterial({ color: 0x1a1412, roughness: 0.95 })); lm.castShadow = false; lm.receiveShadow = true; lm.name = 'ember:magma:lip'; g.add(lm);
  }
  g.userData.dispose = () => { const i = magmaMats.indexOf(mat); if (i >= 0) magmaMats.splice(i, 1); geo.dispose(); mat.dispose(); };
  return g;
}
// ── the pass (docs/pass-dungeon.md; convert.js passGround, passDress, PASS_3D): the Pilgrims' Stair's ledges over the
// cloud and the Praetory's frost. One batch a level, as the inn's trim (one draw a material), plus the cloud's sheets.
//   rock: a big angular block of the dark rock (Luminati's faceted boulder, its icosahedron), snow on its upward faces;
//   cliff: a ledge's face down into the cloud under its edge, chunks of rock jutting from it, the cloud hanging over its
//     foot; cloud: the cloud below (a floor of it far down, billowed, and a veil over the drop, clear at the ledges'
//     edges and thick out from them); peak: a mountain's top standing up out of it, far off;
//   bridge: the plank-and-rope bridge's posts and ropes (its deck is the level's own tiles, convert.js 'æ'); river: the
//     frozen river at the crevasse's foot; pool: a frozen pool's ice and its rim lit pale blue; icefall: a fall frozen
//     down the rock;
//   post, cairn, shrine: the pilgrims' prayer posts, cairns and the wayside shrine;
//   iceshell, icicles: the Praetory's guard frozen at his post, the icicles along its walls' tops.
const PASS_CLOUD = '#a9bad6', PASS_FL = 1.0;
let wgateDark = null, wgateFlame = null;   // (H4: the Praetory's watch gate's doorway and torches)
let passGlow = null, passIce = null, passFall = null, passVeil = null, passShell = null, passCloudTex = null, passCloudMat = null, passHalo = null, passRimHalo = null, passCrystal = null, passGlaze = null, passBronze = null;
const passR = (seed) => (k) => ((Math.imul(seed + k * 977, 0x9e3779b1) >>> 0) % 1000) / 1000;
function buildPass(pieces) {
  const f = game.world.factory, b = f.builder(), bs = f.builder(), bc = f.builder(), own = [], extra = [], FL = PASS_FL;   // (bc: the cloud's banks, round 5)   // (bs: what casts no shadow, the cliffs' faces below the ledges, the far peaks: the perf pass, round 3)
  // (round 5, ice-1: "a bright cyan rim and a deep blue body, the crystals a vivid blue with a halo")
  passGlow ||= new THREE.MeshBasicMaterial({ color: new THREE.Color('#9ff6ff').multiplyScalar(2.0), transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  passIce ||= f.textures.material('pass_ice', { emissiveIntensity: 1.7 });
  passFall ||= f.textures.material('pass_ice', { emissiveIntensity: 2.0 });
  passShell ||= new THREE.MeshStandardMaterial({ color: new THREE.Color('#bfe6ff'), emissive: new THREE.Color('#3ea8ff'), emissiveIntensity: 0.95, transparent: true, opacity: 0.6, roughness: 0.15, depthWrite: false });
  passCrystal ||= new THREE.MeshStandardMaterial({ color: new THREE.Color('#8fd4ff'), emissive: new THREE.Color('#1f8cff'), emissiveIntensity: 1.35, roughness: 0.25, flatShading: true });
  passGlaze ||= new THREE.MeshStandardMaterial({ color: new THREE.Color('#9fd2ff'), emissive: new THREE.Color('#2c7ad0'), emissiveIntensity: 0.45, transparent: true, opacity: 0.5, roughness: 0.1, depthWrite: false });
  const grad = (radial) => { const c = document.createElement('canvas'); c.width = c.height = 64; const g2 = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d')), gr = radial ? g2.createRadialGradient(32, 32, 0, 32, 32, 32) : g2.createLinearGradient(0, 0, 0, 64);
    gr.addColorStop(0, '#fff'); gr.addColorStop(radial ? 0.35 : 0.2, '#999'); gr.addColorStop(1, '#000'); g2.fillStyle = gr; g2.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.magFilter = t.minFilter = THREE.LinearFilter; return t; };
  passHalo ||= new THREE.MeshBasicMaterial({ color: new THREE.Color('#3fb4ff'), alphaMap: grad(true), transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  passRimHalo ||= new THREE.MeshBasicMaterial({ color: new THREE.Color('#47d2ff'), alphaMap: grad(false), transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide });
  const halo = (x, z, r, y = FL + 0.03) => b.quad(passHalo, [[x - r, y, z - r], [x + r, y, z - r], [x + r, y, z + r], [x - r, y, z + r]], [[0, 1], [1, 1], [1, 0], [0, 0]]);
  passVeil ||= (() => { const c = document.createElement('canvas'); c.width = 4; c.height = 64; const g2 = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d')), gr = g2.createLinearGradient(0, 0, 0, 64); gr.addColorStop(0, '#000'); gr.addColorStop(0.12, '#333'); gr.addColorStop(0.45, '#bbb'); gr.addColorStop(1, '#fff'); g2.fillStyle = gr; g2.fillRect(0, 0, 4, 64); const t = new THREE.CanvasTexture(c); t.magFilter = t.minFilter = THREE.LinearFilter; return new THREE.MeshBasicMaterial({ color: PASS_CLOUD, alphaMap: t, transparent: true, depthWrite: false, side: THREE.DoubleSide }); })();
  const on = (p, u, y, v) => (p.n === 'z' ? [p.x + u, y, p.z + v] : [p.x + v, y, p.z + u]);
  const sz = (p, w, h, d) => (p.n === 'z' ? [w, h, d] : [d, h, w]);
  const rock = (x, y, z, s, seed, { brown = false, detail = 0, yaw = 0, flat = 0.3, sink = 0.2, tint = [1, 1, 1], bb = b } = {}) =>
    rockGeom(bb, x, y, z, s, f.rng('pass', x, z, seed), { top: 'pass_cap', side: brown ? 'pass_brown' : 'pass_rock', detail, yaw, sink, flatTop: flat, rough: 0.38, tint });
  for (const p of pieces) {
    const R = passR(p.seed || 1);
    if (p.k === 'rock') rock(p.x, p.y, p.z, p.s, p.seed, { brown: p.brown, detail: p.detail || 0, yaw: p.yaw || 0, flat: p.flat ?? 0.3 });
    else if (p.k === 'cliff') {
      // a ledge's face down into the cloud: the rock's face, chunks jutting from it, a snow lip along its top, the cloud's
      // veil hanging over its foot a little out from it
      const len = Math.hypot(p.x1 - p.x0, p.z1 - p.z0), q = { n: p.n, x: (p.x0 + p.x1) / 2, z: (p.z0 + p.z1) / 2 }, LOW = -11;
      if (!p.bare) bs.box(p.brown ? 'pass_brown' : 'pass_rock', sz(q, len, -LOW, 1.2), { at: on(q, 0, LOW / 2, -p.out * 0.6) });
      if (!p.bare) for (let t = 0.4, k = 0; t < len; t += 1.1 + R(k) * 1.2, k++) {   // (bare: the AAA look's `deep` has the crag, src/render3d/deepland.js ledgeCloud)
        const s = 0.7 + R(k + 3) * 1.1, y = -0.8 - R(k + 5) * 6.5;
        rock(...on(q, t - len / 2, y, p.out * (0.15 + R(k + 7) * 0.25)).map((v, i) => (i === 1 ? y : v)), [s, s * (0.9 + R(k + 9) * 0.8), s * 0.8], (p.seed || 0) + k, { brown: p.brown, yaw: R(k + 11) * 6, flat: 0.15, sink: 0.5, bb: bs });
      }
      b.tinted([1.06, 1.06, 1.08], () => b.box('pass_cap', sz(q, len + 0.1, 0.1, 0.22), { at: on(q, 0, FL + 0.03, p.out * 0.06) }));   // (the snow's lip along the edge: the references' inked line, lit)
      const o = on(q, 0, 0, p.out * 2.0), y0 = -7.5, y1 = 0.35, h2 = len / 2 + 1.5;
      if (!p.bare) bs.quad(passVeil, q.n === 'z' ? [[o[0] - h2, y1, o[2]], [o[0] + h2, y1, o[2]], [o[0] + h2, y0, o[2]], [o[0] - h2, y0, o[2]]] : [[o[0], y1, o[2] - h2], [o[0], y1, o[2] + h2], [o[0], y0, o[2] + h2], [o[0], y0, o[2] - h2]], [[0, 1], [1, 1], [1, 0], [0, 0]]);
    } else if (p.k === 'cloud') {
      // the cloud below: a floor of it far down, billowed (a soft noise, tiled), and over the drop a veil by each tile's
      // distance from a ledge (convert.js passDress rows), clear at the edges, thick six out, past the level all cloud
      passCloudTex ||= (() => {
        const c = document.createElement('canvas'); c.width = c.height = 128; const g2 = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d')), img = g2.createImageData(128, 128);
        const n = (x, y, s) => { let v = 0, a = 1, t = 0; for (let o = 0; o < 4; o++) { const fx = x / (32 >> o), fy = y / (32 >> o), x0 = Math.floor(fx), y0 = Math.floor(fy), u = fx - x0, w = fy - y0, sm = (k) => k * k * (3 - 2 * k), m = (128 / (32 >> o)) | 0;
          const h = (i, j) => ((Math.imul(((i % m) + m) % m + s * 131, 0x27d4eb2d) ^ Math.imul(((j % m) + m) % m + 7, 0x165667b1)) >>> 0) % 1000 / 1000;
          const a0 = h(x0, y0), b0 = h(x0 + 1, y0), c0 = h(x0, y0 + 1), d0 = h(x0 + 1, y0 + 1); v += a * (a0 + (b0 - a0) * sm(u) + (c0 - a0) * sm(w) + (a0 - b0 - c0 + d0) * sm(u) * sm(w)); t += a; a *= 0.5; } return v / t; };
        for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) { const v = n(x, y, 3), k = Math.round(150 + 105 * Math.max(0, Math.min(1, (v - 0.3) * 2.4))), o = (y * 128 + x) * 4; img.data[o] = k - 14; img.data[o + 1] = k - 6; img.data[o + 2] = Math.min(255, k + 6); img.data[o + 3] = 255; }
        g2.putImageData(img, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t;
      })();
      const PD = 60, W = p.W, D = p.D, GW = W + 2 * PD, GD = D + 2 * PD;
      const floorMat = new THREE.MeshBasicMaterial({ map: passCloudTex.clone(), color: '#7d93be' });   // (round 5: a deep blue-grey under the banks, so they stand off it; round 1: near white, a blank)
      floorMat.map.repeat.set(GW / 24, GD / 24); floorMat.map.needsUpdate = true; own.push(floorMat, floorMat.map);   // (round 5: this line had been swallowed by a comment, the billows stretched to one over the whole sheet)
      const deep = new THREE.Mesh(new THREE.PlaneGeometry(GW, GD), floorMat); deep.rotation.x = -Math.PI / 2; deep.position.set(W / 2, -6.5, D / 2); deep.updateMatrixWorld(true); extra.push(deep);
      const c = document.createElement('canvas'); c.width = GW; c.height = GD;
      const g2 = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d')), img = g2.createImageData(GW, GD);
      for (let j = 0; j < GD; j++) for (let i = 0; i < GW; i++) { const li = i - PD, lj = j - PD, inl = li >= 0 && lj >= 0 && li < W && lj < D, d = inl ? +p.rows[lj][li] : 9, a = Math.max(0, Math.min(1, (d - 1.5) / 6)) * 0.22, o = (j * GW + i) * 4; img.data[o] = img.data[o + 1] = img.data[o + 2] = Math.round(255 * a); img.data[o + 3] = 255; }
      g2.putImageData(img, 0, 0); const tex = new THREE.CanvasTexture(c); tex.magFilter = tex.minFilter = THREE.LinearFilter;
      const veilMat = new THREE.MeshBasicMaterial({ color: '#d4dce6', alphaMap: tex, transparent: true, depthWrite: false }); own.push(veilMat, tex);
      for (const [y, k] of [[-0.9, 1]]) {   // (round 5: one thin veil; the second hid the banks)
 const m = k === 1 ? veilMat : Object.assign(veilMat.clone(), { opacity: k }); if (m !== veilMat) own.push(m); const veil = new THREE.Mesh(new THREE.PlaneGeometry(GW, GD), m); veil.rotation.x = -Math.PI / 2; veil.position.set(W / 2, y, D / 2); veil.renderOrder = 2; veil.updateMatrixWorld(true); extra.push(veil); }
    } else if (p.k === 'cloudbank') {
      // (round 5, the coordinator: "banks of cloud with shadowed undersides") a bank of cloud below the ledges: two or three
      // soft lumps, lit by the sun from above and the blue fill from below, so their undersides fall into shadow
      passCloudMat ||= new THREE.MeshLambertMaterial({ color: new THREE.Color('#93a8cf'), emissive: new THREE.Color('#1c2b4e'), emissiveIntensity: 0.35 });   // (rounds 6–7: near white, the banks read as more snow, a field of boulders below the ledges: a blue-grey body, the sun's tops pale)
      const n = 1 + Math.floor(R(1) * 2), S = p.s || 1;   // (round 7: wide and flat, a bank, not a boulder)
      for (let k = 0; k < n; k++) rockGeom(bc, p.x + (R(k + 2) - 0.5) * 3 * S, p.y + R(k + 5) * 0.4, p.z + (R(k + 8) - 0.5) * 2.4 * S, [(2.6 + R(k + 11) * 1.6) * S, (0.5 + R(k + 14) * 0.35) * S, (2.2 + R(k + 17) * 1.4) * S], f.rng('pass:cloud', p.x, p.z, (p.seed || 0) + k), { top: passCloudMat, side: passCloudMat, detail: 1, rough: 0.12, flatTop: 0, sink: 0.35 });
    } else if (p.k === 'snowfall') {
      // (round 6) the snow falling: Luminati's snow preset is the weather's and never showed in a dungeon level, so our own,
      // one draw: flakes over the level and round it, each falling on the shared clock (uTime) and wrapping, drifting a
      // little sideways, soft round dots in a cold white
      let a = 911; const rnd = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };   // (round 8: a stream, not passR: its draws one after another fell on a line)
      const N = 1400, pos = new Float32Array(N * 3);
      for (let k = 0; k < N; k++) { pos[3 * k] = -8 + rnd() * (p.W + 16); pos[3 * k + 1] = rnd() * 13; pos[3 * k + 2] = -8 + rnd() * (p.D + 16); }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const dot = (() => { const c = document.createElement('canvas'); c.width = c.height = 16; const g2 = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d')), gr = g2.createRadialGradient(8, 8, 0, 8, 8, 8); gr.addColorStop(0, '#fff'); gr.addColorStop(0.5, 'rgba(255,255,255,0.8)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g2.fillStyle = gr; g2.fillRect(0, 0, 16, 16); return new THREE.CanvasTexture(c); })();
      const mat = new THREE.PointsMaterial({ color: '#f4f8ff', size: 2.6 * Math.min(3, globalThis.devicePixelRatio || 1), map: dot, transparent: true, opacity: 0.9, depthWrite: false, sizeAttenuation: false, fog: false }); own.push(mat, dot);   // (round 7: in pixels; attenuated, a flake was under one at the game's camera distance)
      mat.onBeforeCompile = (sh) => { sh.uniforms.uTime = globalUniforms.uTime;
        sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  transformed.y = mod(position.y - uTime * 0.85, 13.0) - 2.5;\n  transformed.x += sin(uTime * 0.6 + position.z * 1.7) * 0.35;\n  transformed.z += cos(uTime * 0.5 + position.x * 1.3) * 0.2;'); };
      mat.customProgramCacheKey = () => 'ember-passsnow-1';
      const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; pts.renderOrder = 4; extra.push(pts);
    } else if (p.k === 'drift') {
      // (round 7) snow drifted over the Praetory's floor: a low soft lump, wider than it's long, its edge its own
      const S = p.s || 1;
      rockGeom(bs, p.x, FL - 0.06, p.z, [1.05 * S, 0.16 + R(1) * 0.12, 0.8 * S], f.rng('pass:drift', p.x, p.z, p.seed), { top: 'pass_snow', side: 'pass_snow', detail: 0, rough: 0.1, flatTop: 0.35, sink: 0.4, yaw: R(2) * 6, tint: [0.9, 0.94, 1.02] });   // (round 8: the cap's rock showing through read as camouflage over the floor)
    } else if (p.k === 'peak') {
      // a mountain's top far off, standing up out of the cloud: a big faceted mass and a shoulder, snow on its faces
      const S = p.s || 1;
      rock(p.x, -16, p.z, [5 * S, 8.5 * S + R(1) * 3, 4.5 * S], p.seed, { detail: 1, yaw: R(2) * 6, flat: 0.04, sink: 0.1, tint: [0.8, 0.86, 1.0], bb: bs });
      rock(p.x + (R(3) - 0.5) * 8 * S, -14, p.z + (R(4) - 0.5) * 6 * S, [3.5 * S, 5.5 * S, 3 * S], p.seed + 7, { yaw: R(5) * 6, flat: 0.04, sink: 0.1, tint: [0.9, 0.92, 0.98], bb: bs });
    } else if (p.k === 'bridge') {
      // the plank-and-rope bridge: a timber post at each corner and along each side, a hand rope and a lower one sagging
      // between them, ties down to the deck's edge log, the end posts heavier with rope wound round them
      const ax = p.along === 'x', L = ax ? p.x1 - p.x0 : p.z1 - p.z0, Wd = ax ? p.z1 - p.z0 : p.x1 - p.x0;
      const at = (u, y, v) => (ax ? [p.x0 + u, y, p.z0 + v] : [p.x0 + v, y, p.z0 + u]);
      const posts = [0.1]; for (let u = 2.4; u < L - 1.2; u += 2.4) posts.push(u); posts.push(L - 0.1);
      for (const v of [0.12, Wd - 0.12]) {
        b.tinted([0.42, 0.36, 0.3], () => b.tube('furniture_wood', at(-0.3, FL + 0.05, v), at(L + 0.3, FL + 0.05, v), 0.13, 0.13, { segments: 6 }));   // (the edge log)
        posts.forEach((u, k) => {
          const end = k === 0 || k === posts.length - 1, r = end ? 0.13 : 0.08, top = FL + (end ? 1.45 : 1.15);
          b.tinted([0.46, 0.4, 0.33], () => b.tube('furniture_wood', at(u, FL - (end ? 0.5 : 0.25), v), at(u, top, v), r, r * 0.85, { segments: 6 }));
          b.tinted([1.05, 1.06, 1.1], () => b.lathe('pass_cap', [{ y: 0, r: r * 1.05 }, { y: 0.07, r: r * 0.9 }, { y: 0.1, r: 0 }], { segments: 6, at: at(u, top, v) }));   // (snow on its head)
          if (end) b.tinted([0.6, 0.48, 0.32], () => { for (let t = 0; t < 4; t++) b.lathe('linen', [{ y: 0, r: r + 0.03 }, { y: 0.05, r: r + 0.035 }, { y: 0.06, r: 0 }], { segments: 8, at: at(u, FL + 0.7 + t * 0.07, v) }); });
        });
        for (const [y0, sag] of [[1.05, 0.2], [0.55, 0.12]]) for (let k = 0; k + 1 < posts.length; k++) {
          const ua = posts[k], ub = posts[k + 1], N = 4;
          for (let s = 0; s < N; s++) { const t0 = s / N, t1 = (s + 1) / N, ya = FL + y0 - sag * 4 * t0 * (1 - t0), yb = FL + y0 - sag * 4 * t1 * (1 - t1);
            b.tinted([0.62, 0.5, 0.34], () => b.tube('linen', at(ua + (ub - ua) * t0, ya, v), at(ua + (ub - ua) * t1, yb, v), 0.03, 0.03, { segments: 4 })); }
          for (let t = 0.25; t < 1; t += 0.25) { const u = ua + (ub - ua) * t, yh = FL + 1.05 - 0.2 * 4 * t * (1 - t);
            b.tinted([0.58, 0.47, 0.32], () => b.tube('linen', at(u, yh, v), at(u, FL + 0.12, v), 0.015, 0.015, { segments: 3 })); }
        }
      }
    } else if (p.k === 'river') {
      // the frozen river at the crevasse's foot, lit icy blue from inside, snow banked along both sides
      const w = p.x1 - p.x0, d = p.z1 - p.z0, cx = (p.x0 + p.x1) / 2, cz = (p.z0 + p.z1) / 2;
      bs.box(passFall, [w, 0.3, d], { at: [cx, p.y, cz] });
      bs.tinted([1.02, 1.03, 1.06], () => { for (const s of [-1, 1]) bs.box('pass_cap', p.along === 'z' ? [0.5, 0.45, d] : [w, 0.45, 0.5], { at: p.along === 'z' ? [cx + s * (w / 2 - 0.2), p.y + 0.12, cz] : [cx, p.y + 0.12, cz + s * (d / 2 - 0.2)] }); });
    } else if (p.k === 'pool') {
      // a frozen pool: its ice laid just over the snow, its open edges lit pale blue and banked with a lip of snow
      const has = new Set(p.cells.map(([x, z]) => `${x},${z}`)), H = 0.25;
      for (const [x, z] of p.cells) {
        b.box(passIce, [0.5, 0.03, 0.5], { at: [x, FL + 0.015, z] });
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          if (has.has(`${x + dx * 0.5},${z + dz * 0.5}`)) continue;
          b.box(passGlow, dx ? [0.1, 0.035, 0.5] : [0.5, 0.035, 0.1], { at: [x + dx * H, FL + 0.035, z + dz * H] });
          { const a = H + 0.03, o = H + 0.55, y = FL + 0.1;   // (the rim's light out over the snow bank: a strip fading from the rim)
            const P0 = dx ? [x + dx * a, y, z - 0.25] : [x - 0.25, y, z + dz * a], P1 = dx ? [x + dx * a, y, z + 0.25] : [x + 0.25, y, z + dz * a], P2 = dx ? [x + dx * o, y, z + 0.25] : [x + 0.25, y, z + dz * o], P3 = dx ? [x + dx * o, y, z - 0.25] : [x - 0.25, y, z + dz * o];
            b.quad(passRimHalo, [P0, P1, P2, P3], [[0, 1], [1, 1], [1, 0], [0, 0]]); }
          b.tinted([1.05, 1.06, 1.1], () => b.box('pass_cap', dx ? [0.14, 0.09, 0.56] : [0.56, 0.09, 0.14], { at: [x + dx * (H + 0.09), FL + 0.04, z + dz * (H + 0.09)] }));
        }
      }
    } else if (p.k === 'crystals') {
      // (round 5) a cluster of blue ice crystal: six to eight faceted prisms leaning out from a root, vivid blue and lit from
      // inside, a halo on the snow round it (Luminati's own ice glowed at 0.15 and read as grey-blue slabs)
      const n = 6 + Math.floor(R(1) * 3), S = p.s || 1;
      for (let k = 0; k < n; k++) {
        const a = (k / n) * 6.28 + R(k + 2) * 0.8, lean = k === 0 ? 0 : 0.25 + R(k + 4) * 0.45, h = (k === 0 ? 1.6 : 0.6 + R(k + 6) * 0.9) * S, r = (0.12 + R(k + 8) * 0.1) * S, d = k === 0 ? 0 : 0.18 * S;
        const up = new THREE.Vector3(0, 1, 0), dir = new THREE.Vector3(Math.cos(a) * lean, 1, Math.sin(a) * lean).normalize();
        b.push([p.x + Math.cos(a) * d, FL - 0.05, p.z + Math.sin(a) * d], new THREE.Quaternion().setFromUnitVectors(up, dir));
        b.lathe(passCrystal, [{ y: 0, r }, { y: h * 0.72, r: r * 0.9 }, { y: h, r: 0.01 }], { segments: 5, phase: R(k + 10) * 3, smooth: false });
        b.pop();
      }
      halo(p.x, p.z, 1.6 * S);
    } else if (p.k === 'icefall') {
      // a fall frozen down the back rock: a sheet of ice from the rock's top to the floor, columns of it standing out of
      // the sheet, tapering up, a mound of ice at its foot; lit from inside
      const q = { n: p.n, x: p.x, z: p.z }, top = p.top || 4.5, h = top - FL;
      b.box(passFall, sz(q, 3.6, h, 0.4), { at: on(q, 0, FL + h / 2, -0.15) });
      for (let k = 0; k < 13; k++) { const u = -1.8 + k * 0.3 + (R(k) - 0.5) * 0.1, r = 0.13 + R(k + 3) * 0.16, hh = h * (0.5 + R(k + 5) * 0.5);
        b.lathe(passFall, [{ y: 0, r: r * 1.4 }, { y: hh * 0.3, r }, { y: hh * 0.85, r: r * 0.7 }, { y: hh, r: 0.02 }], { segments: 6, at: on(q, u, FL, 0.08 + R(k + 7) * 0.2) }); }
      b.lathe(passFall, [{ y: 0, r: 2.0 }, { y: 0.3, r: 1.5 }, { y: 0.5, r: 0.4 }, { y: 0.55, r: 0 }], { segments: 10, at: on(q, 0, FL, 0.4) });
      { const c = on(q, 0, FL + 0.04, 1.2); halo(c[0], c[2], 3.2); }
    } else if (p.k === 'post') {
      // a pilgrims' prayer post: a weathered pole, a crossbar, strips of faded cloth hung from it, a small bell, snow on its
      // head; stones heaped at its foot; at a doorway a lantern hung from the bar's end
      const lean = (R(1) - 0.5) * 0.08, tx = p.x + lean, H = 2.9;
      b.tinted([0.5, 0.43, 0.36], () => { b.tube('furniture_wood', [p.x, FL - 0.1, p.z], [tx, FL + H, p.z], 0.075, 0.06, { segments: 6 }); b.box('furniture_wood', [1.0, 0.09, 0.09], { at: [tx, FL + H - 0.25, p.z] }); });
      b.tinted([1.05, 1.06, 1.1], () => { b.box('pass_cap', [1.02, 0.05, 0.1], { at: [tx, FL + H - 0.18, p.z] }); b.lathe('pass_cap', [{ y: 0, r: 0.07 }, { y: 0.08, r: 0 }], { segments: 6, at: [tx, FL + H, p.z] }); });
      const CL = [[0.72, 0.2, 0.16], [0.82, 0.6, 0.22], [0.26, 0.38, 0.66], [0.86, 0.84, 0.78], [0.3, 0.5, 0.36]];
      for (let k = 0; k < 4; k++) { const u = -0.38 + k * 0.25, L = 0.7 + R(k + 2) * 0.55, sw = (R(k + 4) - 0.5) * 0.3;
        b.tinted(CL[(k + (p.seed || 0)) % CL.length], () => b.box('linen', [0.18, L, 0.02], { at: [tx + u + sw * 0.5, FL + H - 0.3 - L / 2, p.z + 0.06], rot: [0, 0, sw] })); }
      b.tinted([0.62, 0.48, 0.26], () => b.lathe('metal', [{ y: 0, r: 0.09 }, { y: 0.02, r: 0.08 }, { y: 0.14, r: 0.05 }, { y: 0.16, r: 0 }], { segments: 8, at: [tx + 0.44, FL + H - 0.48, p.z] }));
      for (let k = 0; k < 3; k++) rock(p.x + (R(k + 9) - 0.5) * 0.5, FL - 0.05, p.z + (R(k + 12) - 0.5) * 0.5, [0.22 + R(k) * 0.1, 0.16, 0.2], (p.seed || 0) + k, { flat: 0.4 });
      if (p.lamp) { b.tinted(TAV_IRON, () => b.box('metal', [0.04, 0.3, 0.04], { at: [tx - 0.46, FL + H - 0.42, p.z] })); b.tinted(TAV_IRON, () => b.box('metal', [0.2, 0.26, 0.2], { at: [tx - 0.46, FL + H - 0.7, p.z] })); b.box(tavernGlass ||= new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffb45e').multiplyScalar(2.2), fog: false }), [0.14, 0.18, 0.14], { at: [tx - 0.46, FL + H - 0.7, p.z] }); }
    } else if (p.k === 'cutsteps') {
      // (H2, the Upper Stair's way back down) the cut steps on down the face past the ledge's back: slabs of the rock, snow on
      // each tread, going down away from the ledge into the cloud at a slope the camera sees down (a steeper flight hides
      // itself), between two tall cheeks of the rock, a lip of snow over the cut. `n` the axis the flight runs along (z:
      // north from a north wall; x: west from a west one); (x, z) the middle of its head, at the far edge of the steps in the
      // room
      const q = { n: p.n === 'x' ? 'x' : 'z', x: p.x, z: p.z }, W2 = (p.w || 3) * 0.5, top = FL - 0.5;
      const sg = p.south ? -1 : 1, at = (u, y, v) => (q.n === 'z' ? [q.x + u, y, q.z - sg * v] : [q.x - v, y, q.z + u]), box = (w, h, d) => (q.n === 'z' ? [w, h, d] : [d, h, w]);   // (south: down the face the camera sees, toward it)
      for (let k = 0; k < 8; k++) {
        const y = top - 0.2 * (k + 1), v = 0.25 + 0.5 * k;
        b.box('pass_rock', box(W2 * 2, 0.5, 0.52), { at: at(0, y - 0.25, v) });
        b.tinted([1.04, 1.05, 1.1], () => b.box('pass_cap', box(W2 * 2 - 0.1, 0.04, 0.4), { at: at(0, y + 0.01, v + 0.04) }));
      }
      for (const s of p.south ? [-1, 1] : [-1]) for (let k = 0; k < (p.south ? 2 : 3); k++) rock(at(s * (W2 + 0.55 + k * 0.15), 0, 0.6 + k * 1.3)[0], FL - 2.2 - k * 0.6, at(s * (W2 + 0.55 + k * 0.15), 0, 0.6 + k * 1.3)[2], [1.3, 4.6 - k * 0.7, 1.5], (p.seed || 0) + k * 5 + (s > 0 ? 50 : 0), { flat: 0.3, sink: 0.05 });
    } else if (p.k === 'cornice') {
      // (H2, the Last Ledge) the cornice: a lip of old snow along the ledge's open edge, out over the drop, rounded on top and
      // curling under, a lump of it to each of the sim's tiles on the edge so a marked stretch can break away on its own
      // (corniceFrame): instanced, one draw, its lumps' places kept to move them
      const lip = p.lip || [], geo = new THREE.IcosahedronGeometry(0.5, 1), mat = f.textures.material('pass_cap');
      const im = new THREE.InstancedMesh(geo, mat, lip.length * 3); im.name = 'ember:cornice'; im.castShadow = true; im.receiveShadow = true;
      const base = [], m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), ps = new THREE.Vector3(), eu = new THREE.Euler();
      lip.forEach((L, i) => {
        const along = L.out[0] ? [0, 1] : [1, 0], h = R(i * 3 + 1), h2 = R(i * 3 + 2);
        // the top (a long rounded roll, a little proud of the floor), its overhang (further out, lower), the curl under it
        // (round 1: a beaded line along the edge, read as the cliff's own snow: taller, further out, a curl you can see under it)
        for (const [k, o, y, s] of [[0, 0.16, FL + 0.08, [0.7, 0.36, 0.62]], [1, 0.48, FL - 0.04, [0.62, 0.32, 0.54]], [2, 0.62, FL - 0.3, [0.44, 0.28, 0.38]]]) {
          const ax = L.x + L.out[0] * o + along[0] * (h - 0.5) * 0.08, az = L.z + L.out[1] * o + along[1] * (h - 0.5) * 0.08;
          ps.set(ax, y, az); eu.set((h2 - 0.5) * 0.3, (h - 0.5) * 0.6, (h2 - 0.5) * 0.2); q.setFromEuler(eu);
          const sAlong = s[0] * (0.95 + 0.25 * h), sOut = s[2] * (0.9 + 0.3 * h2); sc.set(L.out[0] ? sOut : sAlong, s[1] * (0.9 + 0.3 * h), L.out[0] ? sAlong : sOut);
          m4.compose(ps, q, sc); im.setMatrixAt(i * 3 + k, m4);
          base.push({ p: ps.clone(), q: q.clone(), s: sc.clone(), out: L.out, cx: L.cx, cz: L.cz, k });
        }
      });
      im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); extra.push(im);
      cornice = { im, base, falls: [], shiver: false };
    } else if (p.k === 'bellpost') {
      // (H2, the Bell Ledge: docs/heights-plan.md §4) the pilgrims' bell on its post, a set piece: two squared posts of old
      // timber on a step of laid stones, a heavy beam across them under snow, and the bell hung from it, a man's height of
      // bronze gone green at the lip, its rope down to a hand's reach; the pilgrims' cloths tied round the posts in their
      // faded colours, a cairn of offerings at one foot. It faces the camera (its beam along x), the bell clear of the beam
      const S = 1.25, tx = p.x, tz = p.z, H = 3.3 * S, half = 0.95 * S;
      b.tinted([0.86, 0.88, 0.94], () => { b.box('stone_brick', [2.7 * S, 0.22, 1.2 * S], { at: [tx, FL + 0.11, tz] }); b.box('stone_brick', [2.2 * S, 0.18, 0.9 * S], { at: [tx, FL + 0.31, tz] }); });
      b.tinted([1.05, 1.06, 1.1], () => b.box('pass_cap', [2.6 * S, 0.04, 1.12 * S], { at: [tx, FL + 0.24, tz + 0.02] }));
      b.tinted([0.46, 0.4, 0.34], () => {
        for (const s of [-1, 1]) { b.box('furniture_wood', [0.24, H, 0.24], { at: [tx + s * half, FL + 0.4 + H / 2, tz] }); b.box('furniture_wood', [0.5, 0.12, 0.5], { at: [tx + s * half, FL + 0.46, tz] }); }
        b.box('furniture_wood', [2.6 * S, 0.3, 0.3], { at: [tx, FL + 0.4 + H, tz] });
        for (const s of [-1, 1]) b.box('furniture_wood', [0.12, 0.7, 0.12], { at: [tx + s * (half - 0.28), FL + 0.4 + H - 0.3, tz], rot: [0, 0, s * 0.78] });   // (the braces)
      });
      b.tinted([1.06, 1.07, 1.12], () => { b.box('pass_cap', [2.7 * S, 0.12, 0.38], { at: [tx, FL + 0.4 + H + 0.2, tz] }); for (const s of [-1, 1]) b.lathe('pass_cap', [{ y: 0, r: 0.17 }, { y: 0.1, r: 0 }], { segments: 6, at: [tx + s * half, FL + 0.4 + H + 0.26, tz] }); });
      // the bell: its crown under the beam, the waist, the lip flared; bronze, the lip's green
      const by = FL + 0.4 + H - 0.2;
      // (round 1: in the metal's own dark at 0.66 it was a black box under the beam: bronze catching the cold sun, bigger)
      const BK = 1.3;
      // (round 2: the kit's metal stayed black whatever its tint: a bronze of our own, catching the light, warm in the cold)
      passBronze ||= new THREE.MeshStandardMaterial({ color: new THREE.Color('#c8964a'), roughness: 0.42, metalness: 0.35, emissive: new THREE.Color('#4a2e0c'), emissiveIntensity: 0.7 });
      { b.box(passBronze, [0.12, 0.22, 0.12], { at: [tx, by - 0.05, tz] }); b.lathe(passBronze, [{ y: 0, r: 0.52 * BK }, { y: 0.08 * BK, r: 0.44 * BK }, { y: 0.36 * BK, r: 0.32 * BK }, { y: 0.74 * BK, r: 0.28 * BK }, { y: 0.84 * BK, r: 0.2 * BK }, { y: 0.86 * BK, r: 0 }], { segments: 16, at: [tx, by - 0.16 - 0.86 * BK, tz] }); }
      b.tinted([0.62, 1.0, 0.82], () => b.lathe('metal', [{ y: 0, r: 0.5 * BK }, { y: 0.06, r: 0.54 * BK }, { y: 0.1, r: 0.5 * BK }], { segments: 16, at: [tx, by - 0.2 - 0.86 * BK, tz] }));
      b.box(cryptDark ||= new THREE.MeshBasicMaterial({ color: '#0d0a08' }), [0.62 * BK, 0.02, 0.62 * BK], { at: [tx, by - 0.2 - 0.86 * BK, tz] });   // (its mouth, dark)
      b.tinted([0.6, 0.5, 0.36], () => b.tube('linen', [tx + 0.08, by - 1.0, tz + 0.05], [tx + 0.32, FL + 1.0, tz + 0.5], 0.03, 0.03, { segments: 4 }));   // the rope, down to a hand
      b.tinted([1.05, 1.06, 1.1], () => b.lathe('pass_cap', [{ y: 0, r: 0.3 * BK }, { y: 0.05, r: 0.22 * BK }, { y: 0.07, r: 0 }], { segments: 10, at: [tx, by - 0.2, tz] }));   // (snow on its crown)
      const CL = [[0.72, 0.2, 0.16], [0.82, 0.6, 0.22], [0.26, 0.38, 0.66], [0.86, 0.84, 0.78], [0.3, 0.5, 0.36]];
      for (const s of [-1, 1]) for (let k = 0; k < 5; k++) { const L = 0.5 + R(k + (s > 0 ? 20 : 30)) * 0.5, y = FL + 1.4 + k * 0.42, sw = (R(k + 40) - 0.5) * 0.4;
        b.tinted(CL[(k + (s > 0 ? 2 : 0) + (p.seed || 0)) % CL.length], () => b.box('linen', [0.16, L, 0.02], { at: [tx + s * (half + 0.13), y - L / 2, tz + 0.12], rot: [0, 0, sw + s * 0.1] })); }
      for (let k = 0; k < 4; k++) rock(tx - half - 0.6 + (R(k + 9) - 0.5) * 0.5, FL - 0.05, tz + 0.6 + (R(k + 12) - 0.5) * 0.4, [0.24 + R(k) * 0.1, 0.16, 0.22], (p.seed || 0) + k, { flat: 0.4 });
    } else if (p.k === 'cairn') {
      // a cairn: flat stones stacked smaller as it goes up, the top ones under snow
      const n = 5 + Math.floor(R(1) * 3), S = p.s || 1; let y = FL - 0.05;
      for (let k = 0; k < n; k++) { const s = (0.62 - k * 0.07) * S, hh = (0.2 + R(k + 3) * 0.08) * S;
        rockGeom(b, p.x + (R(k + 5) - 0.5) * 0.12, y, p.z + (R(k + 7) - 0.5) * 0.12, [s, hh, s * (0.8 + R(k + 9) * 0.3)], f.rng('pass:cairn', p.x, p.z, (p.seed || 0) + k * 13), { top: k === n - 1 ? 'pass_cap' : 'pass_rock', side: 'pass_rock', detail: 0, yaw: R(k + 11) * 6, flatTop: 0.45, sink: 0.05, rough: 0.3, tint: [1.15, 1.15, 1.2] }); y += hh * 1.6; }   // (round 2: snow on every stone read as a snowman)
    } else if (p.k === 'shrine') {
      // the wayside shrine: a stone on a step under a little gabled roof of slate, snow on the roof; the offerings frozen to
      // the step, a lamp kept lit in its niche
      b.pushMatrix(new THREE.Matrix4().makeTranslation(p.x, FL, p.z).multiply(new THREE.Matrix4().makeScale(1.35, 1.35, 1.35)).multiply(new THREE.Matrix4().makeTranslation(-p.x, -FL, -p.z)));   // (round 2: a set piece, a third bigger)
      b.tinted([0.92, 0.94, 0.98], () => { b.box('stone_brick', [2.2, 0.3, 1.3], { at: [p.x, FL + 0.15, p.z] }); b.box('stone_brick', [1.1, 1.5, 0.7], { at: [p.x, FL + 0.3 + 0.75, p.z - 0.15] }); for (const s of [-1, 1]) b.box('stone_brick', [0.18, 1.7, 0.18], { at: [p.x + s * 0.72, FL + 0.3 + 0.85, p.z + 0.1] }); });
      b.box(cryptDark ||= new THREE.MeshBasicMaterial({ color: '#0d0a08' }), [0.42, 0.5, 0.04], { at: [p.x, FL + 1.15, p.z + 0.21] });
      b.box(tavernGlass ||= new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffb45e').multiplyScalar(2.2), fog: false }), [0.1, 0.14, 0.05], { at: [p.x, FL + 1.0, p.z + 0.22] });
      for (const s of [-1, 1]) { b.tinted([0.66, 0.7, 0.8], () => b.box('roof_slate', [0.95, 0.07, 1.25], { at: [p.x + s * 0.42, FL + 2.18, p.z], rot: [0, 0, s * -0.55] })); b.tinted([1.08, 1.08, 1.12], () => b.box('pass_cap', [0.85, 0.05, 1.15], { at: [p.x + s * 0.4, FL + 2.25, p.z], rot: [0, 0, s * -0.55] })); }
      b.tinted([0.7, 0.62, 0.52], () => { for (let k = 0; k < 4; k++) b.lathe('linen', [{ y: 0, r: 0.05 }, { y: 0.06, r: 0.09 }, { y: 0.08, r: 0.09 }, { y: 0.081, r: 0 }], { segments: 8, at: [p.x - 0.75 + k * 0.5, FL + 0.3, p.z + 0.42] }); });
      b.tinted([1.05, 1.06, 1.1], () => { for (let k = 0; k < 3; k++) b.lathe('pass_cap', [{ y: 0, r: 0.07 }, { y: 0.04, r: 0 }], { segments: 6, at: [p.x - 0.5 + k * 0.5, FL + 0.38, p.z + 0.42] }); });
      b.pop();
    } else if (p.k === 'iceshell') {
      // a guard frozen at his post: the ice grown up round him in a block, faceted, clear enough to see him in it; rime at
      // its foot (its own mesh: drawn through)
      const g = f.builder(); rockGeom(g, p.x, FL - 0.05, p.z, [0.62, 1.5, 0.56], f.rng('pass:shell', p.x, p.z, p.seed), { top: passShell, side: passShell, detail: 0, rough: 0.25, flatTop: 0.12, sink: 0.08 });
      const sh = g.build('ember:iceshell', { castShadow: false }).group; sh.traverse((o) => { if (o.isMesh) { o.renderOrder = 3; o.castShadow = false; } }); sh.updateMatrixWorld(true); extra.push(sh);
      b.tinted([1.05, 1.06, 1.1], () => b.lathe('pass_cap', [{ y: 0, r: 0.72 }, { y: 0.05, r: 0.6 }, { y: 0.07, r: 0 }], { segments: 10, at: [p.x, FL, p.z] }));
      halo(p.x, p.z, 1.1, FL + 0.09);   // (round 5: the ice glowing faintly blue round him)
    } else if (p.k === 'wgate') {
      // (H4: the Praetory's watch gate on the Heights' overland, convert.js heightsDoors) a gatehouse front of the frostkeep's
      // dressed stone facing east (+x) onto the spur, `w` wide across z, `d` deep behind it (on the sim's solid tiles there):
      // two piers and a lintel over a doorway gone black, a pediment with the Guard's badge in gilt (a lamp in a ring), snow
      // along every top, icicles off the lintel, rime at the piers' feet; a torch on a bracket on each pier's face
      const tx = p.x, tz = p.z, Wd = p.w || 2, Dp = p.d || 1, PH = 2.4, PW = 0.5, back = tx - Dp / 2;
      b.tinted([0.92, 0.94, 1.0], () => {
        for (const s2 of [-1, 1]) b.box('frost_wall', [Dp, PH, PW], { at: [back, FL + PH / 2, tz + s2 * (Wd / 2 - PW / 2)] });
        b.box('frost_wall', [Dp, 0.62, Wd], { at: [back, FL + PH + 0.31, tz] });
        b.box('frost_wall', [Dp * 0.8, 0.4, Wd * 0.6], { at: [back, FL + PH + 0.82, tz] });   // (the pediment's block)
        b.box('frost_wall', [Dp + 0.06, 0.12, Wd + 0.3], { at: [back, FL + PH + 0.62, tz] });
      });
      wgateDark ||= new THREE.MeshBasicMaterial({ color: '#08080c' });
      b.box(wgateDark, [0.06, PH - 0.1, Wd - 2 * PW], { at: [tx - 0.3, FL + (PH - 0.1) / 2, tz] });   // (the doorway: black, a hand's depth in; round 1, at the gate's back, it read as a passage through a block)
      b.tinted([1.2, 0.98, 0.56], () => { b.lathe('metal', [{ y: 0, r: 0 }, { y: 0.001, r: 0.18 }, { y: 0.03, r: 0.15 }, { y: 0.031, r: 0 }], { segments: 12, at: [tx + 0.03, FL + PH + 0.82, tz], rot: [0, 0, -Math.PI / 2] }); b.box('metal', [0.03, 0.16, 0.06], { at: [tx + 0.05, FL + PH + 0.82, tz] }); });   // (the badge)
      b.tinted([1.05, 1.06, 1.1], () => { b.box('pass_cap', [Dp * 0.8 + 0.06, 0.1, Wd * 0.6 + 0.06], { at: [back, FL + PH + 1.06, tz] }); b.box('pass_cap', [Dp + 0.1, 0.12, Wd + 0.36], { at: [back, FL + PH + 0.71, tz] }); b.lathe('pass_cap', [{ y: 0, r: 0.9 }, { y: 0.05, r: 0.7 }, { y: 0.07, r: 0 }], { segments: 10, at: [tx - 0.2, FL, tz], scale: [0.6, 1, 1.3] }); });
      for (let k = 0; k < 9; k++) { const L = 0.18 + R(k + 3) ** 1.5 * 0.55, r = 0.04 + R(k + 5) * 0.04; b.lathe(passFall, [{ y: 0, r: 0.004 }, { y: L * 0.7, r: r * 0.65 }, { y: L, r }], { segments: 5, at: [tx + 0.04, FL + PH - L, tz - Wd / 2 + 0.2 + k * (Wd - 0.4) / 8] }); }
      b.tinted(TAV_IRON, () => { for (const s2 of [-1, 1]) { const zz = tz + s2 * (Wd / 2 - PW / 2); b.box('metal', [0.3, 0.05, 0.05], { at: [tx + 0.15, FL + 1.6, zz] }); b.lathe('metal', [{ y: 0, r: 0.03 }, { y: 0.12, r: 0.08 }, { y: 0.16, r: 0.09 }], { segments: 6, at: [tx + 0.3, FL + 1.6, zz] }); } });
      wgateFlame ||= new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffb050').multiplyScalar(2.2), fog: false });
      for (const s2 of [-1, 1]) b.lathe(wgateFlame, [{ y: 0, r: 0.07 }, { y: 0.14, r: 0.04 }, { y: 0.24, r: 0 }], { segments: 5, at: [tx + 0.3, FL + 1.76, tz + s2 * (Wd / 2 - PW / 2)] });   // (the torches' flames)
    } else if (p.k === 'hatch') {
      // (H5: the Hospice Charnel's cellar door, convert.js heightsDoors) the hatch's two leaves of old boards laid back flat
      // either side of the steps, iron straps on them and a ring, snow drifted over their edges; the cut's back edge kerbed
      const tx = p.x, tz = p.z, Wd = p.w || 1.5;
      b.tinted([0.5, 0.42, 0.34], () => { for (const s2 of [-1, 1]) b.box('furniture_wood', [0.7, 0.08, Wd], { at: [tx + s2 * (Wd / 2 + 0.4), FL + 0.04, tz], rot: [0, 0, s2 * 0.08] }); });
      b.tinted(TAV_IRON, () => { for (const s2 of [-1, 1]) for (const dz of [-0.35, 0.35]) b.box('metal', [0.66, 0.02, 0.07], { at: [tx + s2 * (Wd / 2 + 0.4), FL + 0.09, tz + dz] }); b.lathe('metal', [{ y: 0, r: 0 }, { y: 0.001, r: 0.09 }, { y: 0.02, r: 0.07 }, { y: 0.021, r: 0 }], { segments: 8, at: [tx + Wd / 2 + 0.5, FL + 0.1, tz] }); });
      b.tinted([0.86, 0.88, 0.94], () => b.box('frost_wall', [Wd + 0.2, 0.12, 0.2], { at: [tx, FL + 0.06, tz - Wd / 2 - 0.1] }));
      b.tinted([1.05, 1.06, 1.1], () => { for (const s2 of [-1, 1]) b.lathe('pass_snow', [{ y: 0, r: 0.4 }, { y: 0.08, r: 0.2 }, { y: 0.1, r: 0 }], { segments: 7, at: [tx + s2 * (Wd / 2 + 0.75), FL + 0.06, tz + 0.3], scale: [1, 1, 1.4] }); });
    } else if (p.k === 'altar') {
      // (H4, the Praetory's Barracks Chapel: the sim's chapel_altar, 2 along its back wall) the guard's altar: a block of the
      // fort's dressed stone on a step, a frontal of the Guard's purple-black gone stiff with frost hung over its face, the
      // Guard's badge on it (a lamp in a ring, in gilt), two iron candlesticks cold on its top, snow lodged along its back
      // and a crust of rime at its foot. The guard-lamp hangs on its chain four tiles before it (a figure: the boss's model)
      const tx = p.x, tz = p.z, Wd = 1.7, Dp = 0.62;
      b.tinted([0.9, 0.92, 0.98], () => { b.box('frost_wall', [Wd + 0.5, 0.16, Dp + 0.5], { at: [tx, FL + 0.08, tz] }); b.box('frost_wall', [Wd, 0.86, Dp], { at: [tx, FL + 0.16 + 0.43, tz] }); });
      b.tinted([1.05, 1.06, 1.1], () => b.box('pass_cap', [Wd + 0.12, 0.1, Dp + 0.12], { at: [tx, FL + 1.07, tz] }));
      b.tinted([0.3, 0.17, 0.3], () => { b.box('furniture_wood', [Wd - 0.2, 0.7, 0.04], { at: [tx, FL + 0.7, tz + Dp / 2 + 0.03] }); b.box('furniture_wood', [Wd - 0.1, 0.06, Dp + 0.08], { at: [tx, FL + 1.11, tz] }); });   // (the frontal and its top)
      b.tinted([1.2, 0.98, 0.56], () => { b.lathe('metal', [{ y: 0, r: 0 }, { y: 0.001, r: 0.17 }, { y: 0.03, r: 0.15 }, { y: 0.031, r: 0 }], { segments: 12, at: [tx, FL + 0.8, tz + Dp / 2 + 0.06], rot: [Math.PI / 2, 0, 0] }); b.box('metal', [0.06, 0.16, 0.03], { at: [tx, FL + 0.8, tz + Dp / 2 + 0.08] }); });   // (the badge: a ring, a lamp in it)
      b.tinted(TAV_IRON, () => { for (const s2 of [-1, 1]) { b.lathe('metal', [{ y: 0, r: 0.1 }, { y: 0.04, r: 0.05 }, { y: 0.42, r: 0.03 }, { y: 0.46, r: 0.07 }, { y: 0.5, r: 0.03 }], { segments: 7, at: [tx + s2 * (Wd / 2 - 0.22), FL + 1.12, tz] }); } });
      b.tinted([1.02, 1.03, 1.06], () => { for (let k = 0; k < 5; k++) b.lathe('pass_snow', [{ y: 0, r: 0.2 + R(k) * 0.08 }, { y: 0.09, r: 0.1 }, { y: 0.12, r: 0 }], { segments: 6, at: [tx - Wd / 2 + 0.2 + k * (Wd - 0.4) / 4, FL + 1.12, tz - Dp / 2 + 0.08] }); });
      b.tinted([1.05, 1.06, 1.1], () => b.lathe('pass_cap', [{ y: 0, r: 1.25 }, { y: 0.04, r: 1.0 }, { y: 0.06, r: 0 }], { segments: 12, at: [tx, FL, tz + 0.1], scale: [1, 1, 0.6] }));
    } else if (p.k === 'icicles') {
      // icicles along a wall's top: a ragged run of them, long and short, pale ice
      const len = Math.hypot(p.x1 - p.x0, p.z1 - p.z0), q = { n: p.n, x: (p.x0 + p.x1) / 2, z: (p.z0 + p.z1) / 2 };
      // (round 5: "big icicles that read at phone size": half a figure long the longest, thick, fewer)
      for (let t = 0.12, k = 0; t < len - 0.08; t += 0.22 + R(k) * 0.24, k++) { const L = 0.3 + R(k + 3) ** 1.5 * 1.15, r = 0.06 + R(k + 5) * 0.07;
        b.lathe(passFall, [{ y: 0, r: 0.004 }, { y: L * 0.7, r: r * 0.65 }, { y: L, r }], { segments: 5, at: on(q, t - len / 2, p.y - L, p.out * (0.06 + r)) }); }
      b.box(passGlaze, sz(q, len, 1.35, 0.08), { at: on(q, 0, FL + 0.67, p.out * 0.04) });   // (round 5: "a blue ice glaze on the walls' lower courses")
      b.tinted([1.05, 1.06, 1.1], () => b.box('pass_cap', sz(q, len, 0.12, 0.4), { at: on(q, 0, p.y + 0.06, -p.out * 0.1) }));
    }
  }
  const built = b.build('ember:pass').group; built.updateMatrixWorld(true);
  built.traverse((o) => { if (o.isMesh && [passGlow, passVeil, passIce, passFall, passHalo, passRimHalo, passGlaze].includes(o.material)) o.castShadow = false; });
  const flat = bs.build('ember:pass:below', { castShadow: false }).group; flat.updateMatrixWorld(true);
  const banks = bc.build('ember:pass:cloud', { castShadow: false, receiveShadow: false }).group; banks.updateMatrixWorld(true);
  const g = new THREE.Group(); g.name = 'ember:pass'; g.add(built, flat, banks); for (const o of extra) g.add(o);
  g.dispose = () => { g.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); for (const r of own) r.dispose(); own.length = 0; };
  return g;
}
// ── the guard-lamp's chain and light (H4, the Praetory's Barracks Chapel: hybrid.js lampOf; docs/heights-plan.md §4c) ──────
// The lamp itself is a figure (creatures.js guardlamp, the boss's model, or hybrid's stand-in before and after its fight); its
// chain is ours: LAMP_LINKS links of pale iron, hung straight from the lamp's ring up into the dark over the chapel while it
// hangs (shivering as Brother Cobb's key is told, l.shake), coming down with it, the links piling beside it as they reach the
// flags. Its light is one of Luminati's spell lights (taken when a level with a lamp is built), the Soulcracks' violet-white,
// over the lamp's glass wherever it is; out when it's broken.
const LAMP_LINKS = 30, LAMP_H = 3.3, LAMP_LINK = 0.24;
let lampChain = null, lampLight = null, lampLevel = -1, lampT = 0, lampFoot = /** @type {any} */ (null);
function lampFrame(l, dt, lampsK) {
  if (!game?.engine) return;
  if (!l) { if (lampChain) lampChain.visible = false; if (lampFoot) lampFoot.visible = false; if (lampLight) lampLight.off(); return; }
  if (lampLevel !== levelId) { lampLevel = levelId; lampLight = game.world?.acquireSpellLight?.({ minor: false }) ?? null; }
  if (!lampChain) {
    const geo = new THREE.TorusGeometry(0.075, 0.022, 4, 8), mat = new THREE.MeshStandardMaterial({ color: new THREE.Color('#9a9c98'), roughness: 0.5, metalness: 0.6 });
    lampChain = new THREE.InstancedMesh(geo, mat, LAMP_LINKS); lampChain.name = 'ember:lampchain'; lampChain.frustumCulled = false; lampChain.castShadow = true;
  }
  if (lampChain.parent !== game.engine.scene) game.engine.scene.add(lampChain);
  lampChain.visible = true; lampT += dt;
  const FL0 = game.tileMap.getHeight(l.x, l.z), top = FL0 + l.air + LAMP_H, m = _lampM, q = _lampQ, e = _lampE, sc = _lampS.set(1, 1, 1);
  for (let i = 0; i < LAMP_LINKS; i++) {
    // where the link hangs: straight up from the ring (every other turned a quarter); the drop's fall carries it down, and
    // a link that would go under the flags lies in a heap beside the lamp instead, coiled round
    const hy = top + 0.08 + i * LAMP_LINK, sh = l.shake * (0.05 + 0.03 * Math.sin(i * 1.3)) * Math.sin(lampT * 38 + i * 0.7);
    const fallen = l.hung ? 0 : (LAMP_AIR_U - l.air);
    let x = l.x + sh, y = hy - fallen, z = l.z;
    if (y < FL0 + 0.06 + i * 0.012) { const a = i * 0.9, r = 0.55 + 0.06 * (i % 5); x = l.x + 0.6 + Math.cos(a) * r * 0.5; z = l.z + 0.35 + Math.sin(a) * r * 0.5; y = FL0 + 0.05 + (i % 3) * 0.04; e.set(Math.PI / 2, a, 0); }
    else e.set(0, i % 2 ? Math.PI / 2 : 0, 0);
    q.setFromEuler(e); m.compose(_lampP.set(x, y, z), q, sc); lampChain.setMatrixAt(i, m);
  }
  lampChain.instanceMatrix.needsUpdate = true;
  // (the final pass, the Praetory critic: from the chapel's doorway the hung lamp read as standing on the altar's wall) its
  // shadow on the flags straight under it and a ring of its light round that, so where it hangs over the floor reads
  if (!lampFoot) {
    const c = document.createElement('canvas'); c.width = c.height = 64; const g2 = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d')), gr = g2.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, '#fff'); gr.addColorStop(0.45, '#999'); gr.addColorStop(1, '#000'); g2.fillStyle = gr; g2.fillRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(c), plane = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    const ring = document.createElement('canvas'); ring.width = ring.height = 64; const g3 = /** @type {CanvasRenderingContext2D} */ (ring.getContext('2d')), gr3 = g3.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr3.addColorStop(0, '#000'); gr3.addColorStop(0.62, '#000'); gr3.addColorStop(0.8, '#fff'); gr3.addColorStop(1, '#000'); g3.fillStyle = gr3; g3.fillRect(0, 0, 64, 64);
    const dark = new THREE.Mesh(plane, new THREE.MeshBasicMaterial({ color: '#05040a', alphaMap: t, transparent: true, opacity: 0.8, depthWrite: false })), pool = new THREE.Mesh(plane, new THREE.MeshBasicMaterial({ color: new THREE.Color(0.7, 0.6, 1.4), alphaMap: new THREE.CanvasTexture(ring), transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    dark.scale.set(1.7, 1, 1.7); pool.scale.set(3.0, 1, 3.0);   // (round 2: a soft pool and a soft shadow cancelled on the snow; a dark core and a ring of the lamp's light round it) dark.renderOrder = 2; pool.renderOrder = 1;
    lampFoot = new THREE.Group(); lampFoot.name = 'ember:lampfoot'; lampFoot.add(pool, dark);
  }
  if (lampFoot.parent !== game.engine.scene) game.engine.scene.add(lampFoot);
  lampFoot.visible = !!(l.hung && l.air > 0.3); lampFoot.position.set(l.x, FL0 + 0.02, l.z); lampFoot.children[0].visible = !!l.lit;
  if (lampLight) {
    if (l.lit) lampLight.set(l.x, FL0 + l.air + LAMP_H * 0.5, l.z, { color: [1.1, 1.0, 1.9], intensity: 4 / lampsK, distance: 8, decay: 1.4, flicker: 0.05 });   // (round 1: at 7 it washed the lamp and the fight under it white)
    else lampLight.off();
  }
}
// (T6, the Ember Pit) the vessel's fire as Luminati's light: one spell light over its mouth while it burns (brighter while it
// flares), out once it's dark; and the Kindler's coat folded on the rim where he laid it before he walked in (the story's: it
// stays there), a small piece of ours shown while the hybrid hands its place (hybrid.js coatOf)
let vesselLight = null, vesselLevel = -1, coatMesh = null;
function vesselFrame(v, lampsK) {
  if (!game?.engine) return;
  if (!v || !v.lit) { if (vesselLight) vesselLight.off(); }
  else {
    if (vesselLevel !== levelId) { vesselLevel = levelId; vesselLight = game.world?.acquireSpellLight?.({ minor: false }) ?? null; }
    if (vesselLight) { const fl = 0.9 + 0.1 * Math.sin(performance.now() * 0.013) * Math.sin(performance.now() * 0.0071); vesselLight.set(v.x, game.tileMap.getHeight(v.x, v.z) + 2.2, v.z, { color: [1.9, 1.05, 0.5], intensity: (v.flare ? 9 : 6) * fl / lampsK, distance: v.flare ? 12 : 10, decay: 1.3, flicker: 0.08 }); }
  }
  const c = v && v.coat;
  if (!c) { if (coatMesh) coatMesh.visible = false; return; }
  if (!coatMesh) {
    const g = new THREE.Group(), grey = new THREE.MeshStandardMaterial({ color: new THREE.Color('#6a6a6c'), roughness: 0.92 }), dark = new THREE.MeshStandardMaterial({ color: new THREE.Color('#3a3a3e'), roughness: 0.92 });
    const a = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.08, 0.34), grey); a.position.y = 0.04; g.add(a);
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.06, 0.3), grey); b.position.set(0.01, 0.11, -0.01); b.rotation.y = 0.06; g.add(b);
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.035, 0.07), dark); col.position.set(0, 0.15, 0.1); g.add(col);
    g.traverse((o) => { if (o.isMesh) o.castShadow = true; }); g.name = 'ember:kindlercoat'; coatMesh = g;
  }
  if (coatMesh.parent !== game.engine.scene) game.engine.scene.add(coatMesh);
  coatMesh.visible = true; coatMesh.position.set(c.x, game.tileMap.getHeight(c.x, c.z) + 0.0, c.z); coatMesh.rotation.y = 0.5;
}
/** the lamp's air hung, Luminati's units (renderer.js LAMP_AIR, sim tiles, halved) */
const LAMP_AIR_U = 2.6;
const _lampM = new THREE.Matrix4(), _lampQ = new THREE.Quaternion(), _lampE = new THREE.Euler(), _lampS = new THREE.Vector3(), _lampP = new THREE.Vector3();

// ── the Soulcracks' glass (H3, convert.js glassDress, GLASS_3D; docs/heights-plan.md §4b, docs/art-critic-pass-soulcracks.md)
// The crater's glass grown through the basalt: violet-white and lit from inside (the Ember's light in it), black glass among
// it (the basalt's own, so it never reads as the Stair's blue ice), a milky frost on the old. One batch of ours a floor,
// but for the glassed pilgrims, each its own group keyed by its sim tile (glassFused), so the one the Glass Prior wakes is
// gone the frame its prop is (frame's glassGone) and, while the glass cracks on it (a 'choir' tell), shivers and burns.
//   gseam / lseam: a seam of light up a wall's face (lseam the sim's light_seam, a vein the room is lit by); gledge: glass
//     grown out of the face in ledges; gtop: a cluster on the wall's top; gcrack: a split across the floor, lit;
//   gshelf: the sim's glass_shelf, tiers of glass out of the back wall; gspire: a spire black and clear; fused: a pilgrim
//     glassed where he sat; lrack: the Cult's lantern rack, its lanterns half filled.
let fusedWool = null, fusedFrost = null;   // (the choir's statues' own: the final pass)
let glassClear = null, glassBlack = null, glassFrost = null, glassSeam = null, glassHalo = null, glassWool = null, glassLamp = null;
const glassFused = new Map();   // key 'x,y' (sim tile) → { g, mats, t }
const glassR = (seed) => (k) => ((Math.imul(seed + k * 977, 0x9e3779b1) >>> 0) % 1000) / 1000;
function glassMats() {
  glassClear ||= new THREE.MeshStandardMaterial({ color: new THREE.Color('#e6defe'), emissive: new THREE.Color('#7c5ae4'), emissiveIntensity: 1.15, roughness: 0.14, metalness: 0.05, flatShading: true });
  glassBlack ||= new THREE.MeshStandardMaterial({ color: new THREE.Color('#1c1828'), roughness: 0.1, metalness: 0.45, flatShading: true });
  glassFrost ||= new THREE.MeshStandardMaterial({ color: new THREE.Color('#bcb4d6'), emissive: new THREE.Color('#3c2e74'), emissiveIntensity: 0.55, roughness: 0.38, flatShading: true });
  glassSeam ||= new THREE.MeshBasicMaterial({ color: new THREE.Color('#ece2ff').multiplyScalar(2.1), fog: false });
  glassWool ||= new THREE.MeshStandardMaterial({ color: new THREE.Color('#9a8a72'), roughness: 0.95 });
  glassLamp ||= new THREE.MeshStandardMaterial({ color: new THREE.Color('#e6dcff'), emissive: new THREE.Color('#9a7cff'), emissiveIntensity: 1.0, roughness: 0.3 });
  if (!glassHalo) {
    const c = document.createElement('canvas'); c.width = c.height = 64; const g2 = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d')), gr = g2.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, '#fff'); gr.addColorStop(0.35, '#888'); gr.addColorStop(1, '#000'); g2.fillStyle = gr; g2.fillRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(c); t.magFilter = t.minFilter = THREE.LinearFilter;
    glassHalo = new THREE.MeshBasicMaterial({ color: new THREE.Color('#8c6cff'), alphaMap: t, transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  }
}
/** a prism of glass from its root (x, y, z) along dir: five sides tapering to a point */
function glassPrism(b, mat, x, y, z, dir, r, h, phase = 0) {
  b.push([x, y, z], new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dir[0], dir[1], dir[2]).normalize()));
  b.lathe(mat, [{ y: -0.05, r }, { y: h * 0.74, r: r * 0.82 }, { y: h, r: 0.01 }], { segments: 5, phase, smooth: false });
  b.pop();
}
function buildGlass(pieces) {
  glassMats();
  const f = game.world.factory, b = f.builder(), bn = f.builder(), FL = 1.0, out = new THREE.Group(); out.name = 'ember:glass';
  const kinds = [glassClear, glassBlack, glassFrost];
  const on = (p, u, y, v) => (p.n === 'z' ? [p.x + u, y, p.z + v] : [p.x + v, y, p.z + u]);
  const dirOn = (p, du, dy, dv) => (p.n === 'z' ? [du, dy, dv] : [dv, dy, du]);
  const halo = (bb, x, z, r, y = FL + 0.03) => bb.quad(glassHalo, [[x - r, y, z - r], [x + r, y, z - r], [x + r, y, z + r], [x - r, y, z + r]], [[0, 1], [1, 1], [1, 0], [0, 0]]);
  // a cluster: n prisms round a root, the first upright and tallest, the rest leaning out; mixed glasses
  const cluster = (bb, x, y, z, S, R, n = 5, up = [0, 1, 0], lean = 0.55) => {
    for (let k = 0; k < n; k++) {
      const a = (k / n) * 6.28 + R(k + 2) * 0.9, l = k === 0 ? 0.1 : 0.3 + R(k + 4) * lean, h = (k === 0 ? 1.0 : 0.45 + R(k + 6) * 0.5) * S, r = (0.09 + R(k + 8) * 0.07) * S, d = k === 0 ? 0 : 0.12 * S;
      const kd = k === 0 ? 0 : R(k + 12) < 0.3 ? 1 : R(k + 12) < 0.45 ? 2 : 0;
      glassPrism(bb, kinds[kd], x + Math.cos(a) * d, y, z + Math.sin(a) * d, [up[0] + Math.cos(a) * l, up[1], up[2] + Math.sin(a) * l], r, h, R(k + 10) * 3);
    }
  };
  // a seam of light up a face: a jagged vein, a hand proud of the rock, from the floor to the top; glass at its foot
  const seam = (p, w, R) => {
    const top = (p.top || 3) - 0.15; let u = (R(1) - 0.5) * 0.2, y = FL;
    for (let k = 0; y < top; k++) { const dy = 0.28 + R(k + 3) * 0.3, du = (R(k + 5) - 0.5) * 0.36, y1 = Math.min(top, y + dy), u1 = u + du;
      const L = Math.hypot(du, y1 - y), a = Math.atan2(du, y1 - y);
      bn.box(glassSeam, p.n === 'z' ? [w, L, 0.05] : [0.05, L, w], { at: on(p, (u + u1) / 2, (y + y1) / 2, 0.03), rot: p.n === 'z' ? [0, 0, -a] : [a, 0, 0] });
      u = u1; y = y1; }
  };
  for (const p of pieces) {
    const R = glassR((p.seed || 1) + 17);
    if (p.k === 'gseam') { seam(p, 0.07, R); cluster(b, ...on(p, (R(9) - 0.5) * 0.3, FL - 0.02, 0.18), 0.5, R, 3, [0, 1, 0], 0.4); }
    else if (p.k === 'lseam') {
      // (the sim's light seam: a wide vein, a second beside it, the rock round it dug out (a darker recess), glass heaped at its
      // foot and its light pooled on the floor)
      seam(p, 0.16, R); seam({ ...p, x: p.n === 'z' ? p.x + 0.32 : p.x, z: p.n === 'x' ? p.z + 0.32 : p.z, top: (p.top || 3) * 0.7 }, 0.08, glassR((p.seed || 1) + 91));
      b.tinted([0.55, 0.5, 0.62], () => b.box('glass_basalt', p.n === 'z' ? [1.1, (p.top || 3) - FL, 0.08] : [0.08, (p.top || 3) - FL, 1.1], { at: on(p, 0.1, FL + ((p.top || 3) - FL) / 2, 0.01) }));
      cluster(b, ...on(p, -0.25, FL - 0.02, 0.28), 0.8, R, 6); cluster(b, ...on(p, 0.4, FL - 0.02, 0.22), 0.55, glassR((p.seed || 1) + 33), 4);
      halo(bn, ...[on(p, 0, 0, 0.9)].map((q) => [q[0], q[2]])[0], 1.9);
    }
    else if (p.k === 'gledge') {
      const n = 2 + (R(1) < 0.5 ? 1 : 0), top = (p.top || 3);
      for (let t = 0; t < n; t++) { const y = FL + 0.9 + t * Math.max(0.35, (top - FL - 1.2) / n), w = 0.7 - t * 0.12, d = 0.42 - t * 0.08;
        b.box(t % 2 ? glassFrost : glassClear, p.n === 'z' ? [w, 0.1, d] : [d, 0.1, w], { at: on(p, (R(t + 3) - 0.5) * 0.3, y, d / 2), rot: (R(t + 5) - 0.5) * 0.3 });
        for (let q = 0; q < 2; q++) glassPrism(b, q ? glassBlack : glassClear, ...on(p, (R(t * 4 + q + 7) - 0.5) * w, y + 0.04, d * (0.4 + R(q + 9) * 0.5)), dirOn(p, (R(q + 11) - 0.5) * 0.6, 1, 0.5), 0.06, 0.3 + R(q + 13) * 0.25, R(q));
      }
    }
    else if (p.k === 'gtop') cluster(b, p.x, p.top, p.z, 0.75, R, 5);
    else if (p.k === 'gcrack') {
      // a split in the floor: a dark lip and the glass's light in it, its light spilled a little round it
      const P = p.pts; for (let k = 1; k < P.length; k++) { const [x0, z0] = P[k - 1], [x1, z1] = P[k], L = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(z1 - z0, x1 - x0), w = 0.05 + 0.04 * (1 - k / P.length);
        bn.box(glassSeam, [L + 0.03, 0.02, w], { at: [(x0 + x1) / 2, FL + 0.012, (z0 + z1) / 2], rot: -a });
        b.tinted([0.3, 0.28, 0.36], () => b.box('glass_basalt', [L + 0.05, 0.03, w + 0.12], { at: [(x0 + x1) / 2, FL + 0.005, (z0 + z1) / 2], rot: -a }));
        if (k === 1 || R(k) < 0.4) halo(bn, x0, z0, 0.6); }
    }
    else if (p.k === 'gshelf') {
      // the sim's glass_shelf: tiers of glass out of the back wall, a plinth of the basalt under them, prisms off their fronts
      b.box('glass_basalt', p.n === 'z' ? [1.5, 0.5, 0.9] : [0.9, 0.5, 1.5], { at: on(p, 0, FL + 0.25, -0.05) });
      for (let t = 0; t < 3; t++) { const y = FL + 0.55 + t * 0.55, d = 0.95 - t * 0.22, w = 1.45 - t * 0.2;
        b.box(t === 1 ? glassFrost : glassClear, p.n === 'z' ? [w, 0.14, d] : [d, 0.14, w], { at: on(p, (R(t) - 0.5) * 0.2, y, -0.48 + d / 2), rot: (R(t + 2) - 0.5) * 0.12 });
        for (let q = 0; q < 3; q++) glassPrism(b, kinds[(t + q) % 3], ...on(p, -w / 2 + 0.2 + q * (w - 0.4) / 2, y + 0.05, -0.48 + d * 0.85), dirOn(p, (q - 1) * 0.35, 1, 0.45), 0.08 + R(t * 3 + q) * 0.04, 0.35 + R(t * 3 + q + 5) * 0.35, R(q));
      }
      halo(bn, ...[on(p, 0, 0, 0.8)].map((q) => [q[0], q[2]])[0], 1.3);
    }
    else if (p.k === 'gspire') {
      // a spire of black glass, its faces catching the light, clear prisms grown round its foot and a shard part way up
      const S = p.s || 1;
      glassPrism(b, glassBlack, p.x, FL - 0.1, p.z, [R(1) * 0.12 - 0.06, 1, R(2) * 0.12 - 0.06], 0.42 * S, 3.4 * S, R(3));
      glassPrism(b, glassClear, p.x + 0.18 * S, FL - 0.1, p.z - 0.12 * S, [0.18, 1, -0.1], 0.22 * S, 2.4 * S, R(4));
      cluster(b, p.x, FL - 0.03, p.z, 0.95 * S, R, 6, [0, 1, 0], 0.7);
      glassPrism(b, glassFrost, p.x - 0.1, FL + 1.3 * S, p.z + 0.15, [-0.7, 0.6, 0.4], 0.1 * S, 0.6 * S, R(5));
      halo(bn, p.x, p.z, 1.5 * S);
    }
    else if (p.k === 'fused') {
      // a pilgrim glassed where he sat: hunched, hood up, knees drawn up, the habit's wool still showing on his right, the glass
      // grown up over his left side and his back, prisms through his shoulder and up past his head; its own group
      const fb = f.builder(), fg = new THREE.Group(), r = p.rot || 0, c = Math.cos(r), s0 = Math.sin(r);
      // (the final pass: at a phone's size the choir read as dark lumps with violet until they woke: the wool a step paler,
      // the glass on them lit a step more, their pool of light on the floor wider)
      fusedWool ||= new THREE.MeshStandardMaterial({ color: new THREE.Color('#bcac90'), emissive: new THREE.Color('#2c2438'), emissiveIntensity: 0.6, roughness: 0.95 });
      fusedFrost ||= new THREE.MeshStandardMaterial({ color: new THREE.Color('#cfc6ea'), emissive: new THREE.Color('#5a44a8'), emissiveIntensity: 0.95, roughness: 0.38, flatShading: true });
      const L = (u, y, v) => [u * c + v * s0, y - FL, -u * s0 + v * c], Dv = (u, y, v) => [u * c + v * s0, y, -u * s0 + v * c];
      fb.lathe(fusedWool, [{ y: 0, r: 0.4 }, { y: 0.22, r: 0.36 }, { y: 0.5, r: 0.24 }, { y: 0.7, r: 0.2 }, { y: 0.78, r: 0.08 }], { segments: 8, at: L(0, FL - 0.02, -0.04), scale: [1, 1, 0.85] });
      fb.lathe(fusedWool, [{ y: 0, r: 0.15 }, { y: 0.12, r: 0.17 }, { y: 0.26, r: 0.12 }, { y: 0.33, r: 0 }], { segments: 8, at: L(0, FL + 0.66, 0.06) });   // (the hood)
      fb.box(fusedWool, [0.5, 0.18, 0.3], { at: L(0, FL + 0.12, 0.3), rot: r });   // (the knees drawn up)
      fb.box(fusedFrost, [0.5, 0.12, 0.9], { at: L(0.18, FL + 0.03, 0), rot: r });   // (the glass he sits in)
      for (const [u, y, v, du, dv, rr, h, kd] of [[0.22, 0.5, -0.02, 0.8, 0.1, 0.09, 0.62, 0], [0.18, 0.7, -0.12, 0.4, -0.5, 0.08, 0.7, 0], [0.26, 0.25, 0.1, 1, 0.5, 0.08, 0.45, 1],
        [0.08, 0.86, -0.04, 0.2, -0.1, 0.07, 0.55, 0], [-0.05, 0.55, -0.24, -0.1, -1, 0.07, 0.5, 2], [0.3, 0.05, -0.2, 1, -0.6, 0.1, 0.5, 0], [0.12, 0.35, 0.3, 0.5, 1, 0.06, 0.35, 0]])
        glassPrism(fb, kd === 1 ? fusedFrost : kinds[kd], ...L(u, FL + y, v), Dv(du, 1, dv), rr, h, R(u * 10));
      const built = fb.build('ember:glass:fused').group; fg.add(built); fg.name = 'ember:glass:fused';
      const hb = f.builder(); halo(hb, 0, 0, 1.05, 0.03); const hg = hb.build('ember:glass:fused:halo', { castShadow: false, receiveShadow: false }).group; fg.add(hg);
      fg.userData.at = { x: p.x, z: p.z }; fg.position.set(p.x, FL, p.z); fg.scale.setScalar(1.3);   // (round 1: at a man's sitting height they read as rubble behind a fight)
      fg.userData.dispose = () => fg.traverse((o) => { if (o.isMesh) o.geometry.dispose(); });
      glassFused.set(p.key, { g: fg, t: 0 }); out.add(fg);
    }
    else if (p.k === 'glamp') {
      // a doorway's lamp: a squared post of the basalt, a cage of black iron on it and the glass in the cage, lit
      const Y = p.y ?? FL;   // (down in a split on the Heights' overland: its bottom, cracksLand)
      b.box('glass_basalt', [0.22, 1.5, 0.22], { at: [p.x, Y + 0.75, p.z] });
      b.tinted([0.25, 0.24, 0.28], () => { b.box('furniture_wood', [0.34, 0.04, 0.34], { at: [p.x, Y + 1.52, p.z] }); b.box('furniture_wood', [0.34, 0.04, 0.34], { at: [p.x, Y + 1.92, p.z] }); });
      glassPrism(b, glassLamp, p.x, Y + 1.52, p.z, [0, 1, 0], 0.13, 0.42, R(1));
      halo(bn, p.x, p.z, 1.0, Y + 0.03);
    }
    else if (p.k === 'lrack') {
      // the Cult's lantern rack: two posts and a bar against the wall, the lanterns hung on it half filled from the seam (their
      // glass lit, dimmer than the seam's), a crate of empties at its foot
      b.tinted([0.4, 0.34, 0.3], () => { for (const u of [-0.7, 0.7]) b.box('furniture_wood', [0.1, 1.7, 0.1], { at: on(p, u, FL + 0.85, 0.25) }); b.box('furniture_wood', p.n === 'z' ? [1.56, 0.08, 0.08] : [0.08, 0.08, 1.56], { at: on(p, 0, FL + 1.62, 0.25) }); });
      for (let q = 0; q < 4; q++) { const u = -0.5 + q * 0.33, hang = 0.3 + R(q) * 0.1;
        b.tinted([0.3, 0.28, 0.3], () => { b.box('furniture_wood', [0.02, hang, 0.02], { at: on(p, u, FL + 1.6 - hang / 2, 0.25) }); b.box('furniture_wood', [0.2, 0.04, 0.2], { at: on(p, u, FL + 1.6 - hang, 0.25) }); b.box('furniture_wood', [0.22, 0.04, 0.22], { at: on(p, u, FL + 1.6 - hang - 0.3, 0.25) }); });
        b.box(q === 2 && !p.full ? glassFrost : glassLamp, [0.16, 0.24, 0.16], { at: on(p, u, FL + 1.6 - hang - 0.15, 0.25) }); }   // (full: the Ember Stores', T6)
      b.tinted([0.55, 0.45, 0.36], () => b.box('furniture_wood', [0.5, 0.36, 0.4], { at: on(p, 0.45, FL + 0.18, 0.55), rot: 0.2 }));
      for (let q = 0; q < 2; q++) b.box(glassFrost, [0.14, 0.2, 0.14], { at: on(p, 0.35 + q * 0.2, FL + 0.46, 0.55) });
    }
  }
  const main = b.build('ember:glass').group; main.updateMatrixWorld(true);
  const lit = bn.build('ember:glass:lit', { castShadow: false, receiveShadow: false }).group; lit.updateMatrixWorld(true);
  out.add(main, lit);
  out.dispose = () => { out.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); };
  return out;
}
// ── the Ember Throne's runeplate (T6, convert.js runeDress, RUNE_3D; docs/ember-throne-plan.md; world doc §3.5) ────────────
// The flame's palace in black dressed stone banded with pale iron, rune plates let into its floors and walls, their runes lit
// the souls' violet-white; the crater's black glass flowed in over it; the lava's glow in seams and cracks. One batch of ours
// a floor (the lit parts a second, no shadow).
//   rplatef: a plate in the floor; rplate: a plate on a wall's face; rrib: a rib of pale iron up a face; rdrape: the glass
//     flowed down over a face from its top; rseam: a seam of the lava up a face; rcrack: the lava's crack across a floor;
//   plamp: the empire's lamp of pale iron on its stand, dark; raltar: the Rite's altar; rstall: a Voice's stall; robes: the
//     faithful's robes on the floor; rthrone: the Ember Throne on its dais, empty, the glass up round it; rpit: the Ember
//     Pit's mouth, its kerb of pale iron, the old fire's glow far down.
registerTextureSet((K) => {
  const P = (a) => a.map((c) => K.parseColor(c)), at = (R, t) => R[Math.max(0, Math.min(R.length - 1, Math.round(t * (R.length - 1))))];
  const STONE = P(['#2a2624', '#332e2b', '#3d3733', '#47403b', '#524a44', '#5e554e', '#6a6058'])   /* (round 1: a step paler: at #1e–#4e the floors read black-navy) */, INK = K.parseColor('#0c0a0a');
  const IRON = P(['#5e5c56', '#7a7870', '#96948a', '#aeaca2', '#c4c2b8']), RUNE = K.parseColor('#d8ccff'), RUNE_EM = K.parseColor('#a890ff');
  // a stroke of a rune on a plate of S px, its strokes from a hash (the old tongue's shapes, nothing to read)
  const runeAt = (u, v, S, seed) => { const q = Math.floor(S / 4), x = u - q, y = v - q, L = S - 2 * q; if (x < 0 || y < 0 || x >= L || y >= L) return false;
    const h = (k) => K.hash2(seed, k, 4411); if (Math.abs(x - Math.floor(L / 2)) < 1 && y > 0 && y < L - 1) return true;   // (its stem)
    for (let k = 0; k < 3; k++) { const y0 = Math.floor(h(k) * L), dir = h(k + 5) < 0.5 ? 1 : -1, len = 2 + Math.floor(h(k + 9) * (L / 2)); const xs = Math.floor(L / 2) + dir * (x - Math.floor(L / 2) > 0 ? 1 : -1); if ((x - Math.floor(L / 2)) * dir > 0 && Math.abs(x - Math.floor(L / 2)) <= len && Math.abs(y - (y0 + Math.abs(x - Math.floor(L / 2)) * (h(k + 13) < 0.5 ? 0 : 1))) < 1 && xs) return true; }
    return false; };
  // the flags: 2 × 2 units each (32 px), black-umber stone, inked joints, lit a little along their upper lips, a crack now and then
  const flag = (s, seed, inlay) => {
    const N = K.field(s.w, s.h, 4, 4, seed, { oct: 3 }), em = inlay ? s.emissive() : null;
    s.each((x, y, i) => {
      const fx = x % 32, fy = y % 32, cell = (x >> 5) + (y >> 5) * 2, t0 = K.hash2(cell, 0, seed + 3);
      if (fx === 0 || fy === 0) { s.set(x, y, INK); s.hf[i] = 0.05; return; }
      if (fx === 1 || fy === 1) { s.set(x, y, at(STONE, 0.6 + t0 * 0.2)); s.hf[i] = 0.62; return; }   // (a lit lip)
      // (a plate let in: pale iron, 20 px, its frame and its runes lit)
      if (inlay && cell === Math.floor(K.hash2(seed, 7, 4401) * 4)) {
        const u = fx - 6, v = fy - 6;
        if (u >= 0 && v >= 0 && u < 20 && v < 20) {
          const edge = u === 0 || v === 0 || u === 19 || v === 19, rv = runeAt(u, v, 20, seed + cell);
          if (rv) { s.set(x, y, RUNE); em.set(x, y, RUNE_EM); s.hf[i] = 0.3; return; }
          s.set(x, y, edge ? IRON[0] : at(IRON, 0.45 + (N[i] - 0.5) * 0.5 + ((u + v) % 7 === 0 ? 0.15 : 0))); s.hf[i] = edge ? 0.35 : 0.6; return;
        }
      }
      if (K.hash2(cell, 1, seed + 5) < 0.3 && Math.abs(fx - fy - Math.floor(K.hash2(cell, 2, seed) * 16)) < 1 && fx > 4) { s.set(x, y, INK); s.hf[i] = 0.2; return; }   // (cracked across)
      s.set(x, y, at(STONE, 0.2 + t0 * 0.3 + (N[i] - 0.5) * 0.3)); s.hf[i] = 0.5 + (N[i] - 0.5) * 0.12;
    });
    return { normal: 1.1 };
  };
  return {
    rune_flag: { px: [64, 64], normalScale: 0.8, gen: (s) => flag(s, 4301, false) },
    rune_inlay: { px: [64, 64], normalScale: 0.8, emissive: true, gen: (s) => flag(s, 4321, true) },
    // the walls: courses of black ashlar 8 px (half a unit) tall, broken joint; the second course from the top a band of pale
    // iron plates, a rune lit on each, a rivet between
    rune_ashlar: { px: [48, 48], normalScale: 1.0, emissive: true, gen: (s) => {
      const N = K.field(s.w, s.h, 3, 3, 4341, { oct: 2 }), em = s.emissive();
      s.each((x, y, i) => {
        const row = y >> 3, fy = y & 7, off = (row & 1) * 6, bx = (x + off) % 12, blk = Math.floor((x + off) / 12) + row * 5;
        if (row === 1) {   // (the band of plates)
          const px = x % 12;
          if (fy === 0 || fy === 7) { s.set(x, y, IRON[0]); s.hf[i] = 0.3; return; }
          if (px === 0) { s.set(x, y, INK); s.hf[i] = 0.1; return; }
          if (px === 11 && fy === 3) { s.set(x, y, IRON[4]); s.hf[i] = 0.8; return; }   // (a rivet)
          if (runeAt(px - 1, fy - 1, 8, Math.floor(x / 12) + 3)) { s.set(x, y, RUNE); em.set(x, y, RUNE_EM); s.hf[i] = 0.35; return; }
          s.set(x, y, at(IRON, 0.35 + (N[i] - 0.5) * 0.4 + (fy < 2 ? 0.2 : 0))); s.hf[i] = 0.65; return;
        }
        if (fy === 0 || bx === 0) { s.set(x, y, INK); s.hf[i] = 0.05; return; }
        const t = 0.2 + K.hash2(blk, 0, 4343) * 0.32 + (fy === 1 ? 0.14 : fy === 7 ? -0.08 : 0) + (N[i] - 0.5) * 0.14;
        s.set(x, y, at(STONE, t)); s.hf[i] = 0.55 + (fy === 1 ? 0.15 : 0);
      });
      return { normal: 1.4 };
    } },
    // the walls' tops: the black stone's coping, worn, a pale iron strip along it
    rune_cap: { px: [32, 32], normalScale: 0.7, gen: (s) => {
      const N = K.field(s.w, s.h, 3, 3, 4361, { oct: 2 });
      s.each((x, y, i) => { if (y % 16 === 0) { s.set(x, y, INK); s.hf[i] = 0.1; return; } if (y % 16 === 8 && K.hash2(x >> 3, y >> 4, 4363) < 0.5) { s.set(x, y, IRON[1]); s.hf[i] = 0.6; return; }
        s.set(x, y, at(STONE, 0.3 + (N[i] - 0.5) * 0.4)); s.hf[i] = 0.5; });
      return { normal: 1.0 };
    } },
  };
});
let runeVoid = null, runeIron = null, runeIronDark = null, runeGlow = null, runeLava = null, runeLavaCore = null, runeHalo = null, lavaHalo = null, runeCloth = null, runeClothDark = null, runeSmoked = null, runeEmber = null;
function runeMats() {
  glassMats();
  runeVoid ||= new THREE.MeshBasicMaterial({ color: new THREE.Color('#030204') });   // (a doorway gone black)
  runeIron ||= new THREE.MeshStandardMaterial({ color: new THREE.Color('#c2c0b6'), roughness: 0.38, metalness: 0.72 });
  runeIronDark ||= new THREE.MeshStandardMaterial({ color: new THREE.Color('#6a6862'), roughness: 0.5, metalness: 0.65 });
  runeGlow ||= new THREE.MeshBasicMaterial({ color: new THREE.Color('#e4daff').multiplyScalar(1.9), fog: false });
  runeLava ||= new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff7a2e').multiplyScalar(1.9), fog: false });
  runeLavaCore ||= new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffd27a').multiplyScalar(1.8), fog: false });
  runeEmber ||= new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff5a26').multiplyScalar(1.1), fog: false });
  runeCloth ||= new THREE.MeshStandardMaterial({ color: new THREE.Color('#8c8882'), roughness: 0.95 });
  runeClothDark ||= new THREE.MeshStandardMaterial({ color: new THREE.Color('#4e4a46'), roughness: 0.95 });
  runeSmoked ||= new THREE.MeshStandardMaterial({ color: new THREE.Color('#24202c'), roughness: 0.16, metalness: 0.4 });
  const halo = (col, op) => {
    const c = document.createElement('canvas'); c.width = c.height = 64; const g2 = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d')), gr = g2.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, '#fff'); gr.addColorStop(0.35, '#888'); gr.addColorStop(1, '#000'); g2.fillStyle = gr; g2.fillRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(c); t.magFilter = t.minFilter = THREE.LinearFilter;
    return new THREE.MeshBasicMaterial({ color: new THREE.Color(col), alphaMap: t, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  };
  runeHalo ||= halo('#a690ff', 0.7); lavaHalo ||= halo('#ff6a22', 0.75);
}
function buildRune(pieces) {
  runeMats();
  const f = game.world.factory, b = f.builder(), bn = f.builder(), FL = 1.0, out = new THREE.Group(); out.name = 'ember:rune';
  const on = (p, u, y, v) => (p.n === 'z' ? [p.x + u, y, p.z + v] : [p.x + v, y, p.z + u]);
  const rot = (p) => (p.n === 'z' ? 0 : -Math.PI / 2);
  const halo = (bb, mat, x, z, r, y = FL + 0.03) => bb.quad(mat, [[x - r, y, z - r], [x + r, y, z - r], [x + r, y, z + r], [x - r, y, z + r]], [[0, 1], [1, 1], [1, 0], [0, 0]]);
  // a face's way out into its room ('s' +z, 'e' +x, 'n' −z, 'w' −x) as a turn about y for a piece built facing +z
  const yawOf = (face) => ({ s: 0, e: Math.PI / 2, n: Math.PI, w: -Math.PI / 2 })[face || 's'];
  // the strokes of a rune on a plate (its middle at the local origin, facing +z), lit, into bn: a stem and three branches
  const runeStrokes = (bb, S, R, depth = 0.012) => {
    bb.box(runeGlow, [0.03 * S, 0.62 * S, depth], { at: [0, 0, 0] });
    for (let k = 0; k < 3; k++) { const y = (R(k) - 0.5) * 0.5 * S, d = R(k + 3) < 0.5 ? 1 : -1, L = (0.16 + R(k + 6) * 0.16) * S, a = (R(k + 9) - 0.5) * 1.4;
      bb.box(runeGlow, [L, 0.03 * S, depth], { at: [d * (L / 2) * Math.cos(a), y + d * (L / 2) * Math.sin(a), 0], rot: [0, 0, d * a] }); }
  };
  // a plate of pale iron (its middle at the local origin, facing +z, S across) with its rivets and its rune
  const plate = (S, R) => {
    b.box(runeIron, [S, S, 0.04], { at: [0, 0, 0] });
    b.box(runeIronDark, [S * 0.86, S * 0.86, 0.02], { at: [0, 0, 0.016] });
    for (const [u, v] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.box(runeIron, [0.05, 0.05, 0.03], { at: [u * S * 0.4, v * S * 0.4, 0.03] });
    bn.push([0, 0, 0.032]); runeStrokes(bn, S * 0.8, R); bn.pop();
  };
  for (const p of pieces) {
    const R = glassR((p.seed || 1) + 41);
    if (p.k === 'rplatef') {
      // a plate let into the floor, flush, its rune lit, the light pooled faintly round it
      for (const bb of [b, bn]) bb.push([p.x, FL + 0.012, p.z], [-Math.PI / 2, 0, p.rot || 0]);
      plate(0.92, R); b.pop(); bn.pop();
      halo(bn, runeHalo, p.x, p.z, 1.0, FL + 0.02);
    } else if (p.k === 'rplate') {
      // a plate on a wall's face at chest height, a little proud of it, a halo on the floor at its foot
      const y = Math.min(FL + 1.35, (p.top || 3) - 0.6);
      for (const bb of [b, bn]) bb.push(on(p, 0, y, 0.03), [0, rot(p), 0]);
      plate(0.78, R); b.pop(); bn.pop();
      halo(bn, runeHalo, ...[on(p, 0, 0, 0.45)].map((q) => [q[0], q[2]])[0], 0.8);
    } else if (p.k === 'rrib') {
      // a rib of pale iron up the face from the floor to its top, banded, a small plate at its foot
      const top = (p.top || 3) - 0.05;
      b.box(runeIron, p.n === 'z' ? [0.22, top - FL, 0.1] : [0.1, top - FL, 0.22], { at: on(p, 0, FL + (top - FL) / 2, 0.05) });
      for (const y of [FL + 0.3, FL + 1.2, top - 0.4]) b.box(runeIronDark, p.n === 'z' ? [0.3, 0.08, 0.14] : [0.14, 0.08, 0.3], { at: on(p, 0, y, 0.06) });
      for (const bb of [b, bn]) bb.push(on(p, 0, FL + 0.75, 0.11), [0, rot(p), 0]); plate(0.3, R); b.pop(); bn.pop();
    } else if (p.k === 'rdrape') {
      // the crater's glass flowed down over the face from its top: two or three slabs of black glass, the longest half way to
      // the floor, prisms hanging off their lower edges
      const top = (p.top || 3);
      for (let q = 0, n = 2 + (R(1) < 0.5 ? 1 : 0); q < n; q++) {
        const u = (R(q + 2) - 0.5) * 0.7, L = 0.5 + R(q + 4) * Math.max(0.3, (top - FL) * 0.55), w = 0.4 + R(q + 6) * 0.4, d = 0.06 + q * 0.03;
        b.box(glassBlack, p.n === 'z' ? [w, L, d] : [d, L, w], { at: on(p, u, top - L / 2 + 0.02, d / 2), rot: p.n === 'z' ? [0, 0, (R(q + 8) - 0.5) * 0.12] : [(R(q + 8) - 0.5) * 0.12, 0, 0] });
        glassPrism(b, glassBlack, ...on(p, u + (R(q + 10) - 0.5) * w * 0.5, top - L + 0.08, d * 0.6), [0, -1, 0], 0.06, 0.26 + R(q + 12) * 0.2, R(q));
      }
    } else if (p.k === 'rseam') {
      // a seam of the lava up the face: a jagged vein of fire, a dark lip round it, a pool of its light at its foot
      const top = (p.top || 3) - 0.3; let u = (R(1) - 0.5) * 0.2, y = FL;
      for (let k = 0; y < top; k++) { const dy = 0.26 + R(k + 3) * 0.3, du = (R(k + 5) - 0.5) * 0.4, y1 = Math.min(top, y + dy), u1 = u + du, L = Math.hypot(du, y1 - y), a = Math.atan2(du, y1 - y);
        b.box(runeIronDark, p.n === 'z' ? [0.16, L, 0.03] : [0.03, L, 0.16], { at: on(p, (u + u1) / 2, (y + y1) / 2, 0.012), rot: p.n === 'z' ? [0, 0, -a] : [a, 0, 0] });
        bn.box(k % 3 === 1 ? runeLavaCore : runeLava, p.n === 'z' ? [0.07, L, 0.04] : [0.04, L, 0.07], { at: on(p, (u + u1) / 2, (y + y1) / 2, 0.03), rot: p.n === 'z' ? [0, 0, -a] : [a, 0, 0] });
        u = u1; y = y1; }
      halo(bn, lavaHalo, ...[on(p, 0, 0, 0.6)].map((q) => [q[0], q[2]])[0], 1.1);
    } else if (p.k === 'rcrack') {
      // the lava up through a crack in the floor: a dark lip, the fire in it, its light spilled round
      const P = p.pts; for (let k = 1; k < P.length; k++) { const [x0, z0] = P[k - 1], [x1, z1] = P[k], L = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(z1 - z0, x1 - x0), w = 0.06 + 0.05 * (1 - k / P.length);
        bn.box(k === 1 ? runeLavaCore : runeLava, [L + 0.03, 0.02, w], { at: [(x0 + x1) / 2, FL + 0.012, (z0 + z1) / 2], rot: -a });
        b.box(runeIronDark, [L + 0.05, 0.03, w + 0.14], { at: [(x0 + x1) / 2, FL + 0.005, (z0 + z1) / 2], rot: -a });
        if (k === 1 || R(k) < 0.45) halo(bn, lavaHalo, x0, z0, 0.7); }
    } else if (p.k === 'plamp') {
      // the empire's lamp: a three-footed stand of pale iron, a post, a six-sided lantern on it, its glass smoked black (dark:
      // no light), a crown of points and a ring at its top
      b.push([p.x, FL, p.z], [0, R(1) * 1.0, 0]);
      for (let k = 0; k < 3; k++) { const a = (k / 3) * 6.283; b.tube(runeIronDark, [Math.cos(a) * 0.04, 0.18, Math.sin(a) * 0.04], [Math.cos(a) * 0.2, 0.0, Math.sin(a) * 0.2], 0.03, 0.022, { segments: 5 }); }   // (within its tile: pathing.mjs)
      b.lathe(runeIron, [{ y: 0.12, r: 0.06 }, { y: 1.5, r: 0.045 }], { segments: 8 });
      b.lathe(runeIron, [{ y: 1.46, r: 0.2 }, { y: 1.52, r: 0.22 }], { segments: 6, phase: 0.52 });
      b.lathe(runeSmoked, [{ y: 1.52, r: 0.18 }, { y: 1.95, r: 0.19 }], { segments: 6, phase: 0.52 });
      for (let k = 0; k < 6; k++) { const a = (k / 6) * 6.283 + 0.52; b.box(runeIron, [0.035, 0.45, 0.035], { at: [Math.cos(a) * 0.19, 1.73, Math.sin(a) * 0.19] }); }
      b.lathe(runeIron, [{ y: 1.95, r: 0.24 }, { y: 2.0, r: 0.24 }, { y: 2.28, r: 0.02 }], { segments: 6, phase: 0.52 });
      b.lathe(runeIronDark, [{ y: 2.27, r: 0.06 }, { y: 2.36, r: 0.06 }], { segments: 6 });
      b.pop();
    } else if (p.k === 'raltar') {
      // the Rite's altar: a block of the black stone on a step, a slab of pale iron on it, a band of plates down its front lit,
      // and on it the Rite's bowl, the souls' light faint in it
      b.push([p.x, FL, p.z], [0, yawOf(p.face), 0]); bn.push([p.x, FL, p.z], [0, yawOf(p.face), 0]);
      b.box('rune_ashlar', [1.0, 0.12, 0.5], { at: [0, 0.06, 0] });   // (its two tiles and no more: pathing.mjs)
      b.box('rune_ashlar', [0.9, 0.72, 0.4], { at: [0, 0.48, -0.03] });
      b.box(runeIron, [0.96, 0.06, 0.46], { at: [0, 0.87, -0.03] });
      for (let q = 0; q < 3; q++) { b.push([(q - 1) * 0.28, 0.46, 0.18]); bn.push([(q - 1) * 0.28, 0.46, 0.18]); plate(0.22, glassR((p.seed || 1) + q * 7)); b.pop(); bn.pop(); }
      b.lathe(runeIronDark, [{ y: 0.9, r: 0.1 }, { y: 0.96, r: 0.18 }, { y: 1.04, r: 0.2 }], { segments: 10 });
      bn.lathe(runeGlow, [{ y: 1.0, r: 0.15 }, { y: 1.01, r: 0.0 }], { segments: 10 });
      b.pop(); bn.pop();
      halo(bn, runeHalo, p.x, p.z, 1.1, FL + 0.03);
    } else if (p.k === 'rstall') {
      // a Voice's stall: a seat of the black stone with arms, a tall back and a hood over it, the Voice's plate of pale iron on
      // the back (a ring of rays, its light long out), a step before it
      b.push([p.x, FL, p.z], [0, yawOf(p.face), 0]);
      b.box('rune_ashlar', [1.0, 0.1, 1.0], { at: [0, 0.05, 0] });
      b.box('rune_ashlar', [0.84, 0.46, 0.6], { at: [0, 0.33, -0.1] });
      for (const s of [-1, 1]) b.box('rune_ashlar', [0.12, 0.8, 0.62], { at: [s * 0.44, 0.5, -0.1] });
      b.box('rune_ashlar', [0.96, 2.3, 0.14], { at: [0, 1.15, -0.42] });
      b.box('rune_ashlar', [1.06, 0.14, 0.56], { at: [0, 2.3, -0.2], rot: [0.12, 0, 0] });
      b.box(runeIron, [1.1, 0.05, 0.6], { at: [0, 2.39, -0.2], rot: [0.12, 0, 0] });
      b.lathe(runeIron, [{ y: -0.02, r: 0.24 }, { y: 0.02, r: 0.26 }], { segments: 14, at: [0, 1.5, -0.34], rot: [Math.PI / 2, 0, 0] });
      for (let k = 0; k < 8; k++) { const a = (k / 8) * 6.283; b.box(runeIronDark, [0.035, 0.16, 0.02], { at: [Math.cos(a) * 0.36, 1.5 + Math.sin(a) * 0.36, -0.34], rot: [0, 0, a - Math.PI / 2] }); }
      b.box(runeIronDark, [0.5, 0.04, 0.3], { at: [0, 0.58, 0.0] });   // (a cushion's place, bare)
      b.pop();
    } else if (p.k === 'robes') {
      // a robe left on the floor where one of the faithful took the Rite: the ash-grey wool slumped in a heap, its hood fallen
      // back, the cord loose, the Rite's token of pale iron on it
      b.push([p.x, FL, p.z], [0, p.rot || 0, 0]);
      b.lathe(runeCloth, [{ y: 0.0, r: 0.42 }, { y: 0.08, r: 0.36 }, { y: 0.14, r: 0.18 }, { y: 0.15, r: 0.0 }], { segments: 9, scale: [1, 1, 0.7] });
      b.lathe(runeClothDark, [{ y: 0.0, r: 0.2 }, { y: 0.12, r: 0.16 }, { y: 0.16, r: 0.0 }], { segments: 8, at: [0.3, 0, 0.12] });
      for (const s of [-1, 1]) b.tube(runeCloth, [s * 0.1, 0.06, -0.05], [s * 0.42, 0.03, -0.2], 0.07, 0.05, { segments: 6 });
      b.tube(runeClothDark, [-0.2, 0.08, 0.15], [0.25, 0.03, 0.32], 0.015, 0.015, { segments: 4 });
      b.box(runeIron, [0.08, 0.02, 0.1], { at: [-0.04, 0.16, 0.06], rot: 0.3 });
      b.pop();
    } else if (p.k === 'rthrone') {
      // the Ember Throne on its dais, empty: three steps of the black stone up to a seat of pale iron, its back a tall plate
      // crowned with points of iron like flames, rune plates in its arms; the crater's black glass grown up over the dais's
      // west side and the throne's foot, a sheet of it and spires out of it
      b.push([p.x, FL, p.z], [0, yawOf(p.face), 0]); bn.push([p.x, FL, p.z], [0, yawOf(p.face), 0]);
      for (let s = 0; s < 3; s++) b.box('rune_ashlar', [2.5 - s * 0.5, 0.18, 1.5 - s * 0.32], { at: [0, 0.09 + s * 0.18, -0.1 - s * 0.14] });
      b.box(runeIron, [0.9, 0.12, 0.6], { at: [0, 0.98, -0.46] });
      b.box(runeIronDark, [0.8, 0.44, 0.52], { at: [0, 0.74, -0.46] });
      for (const s of [-1, 1]) { b.box(runeIron, [0.12, 0.42, 0.62], { at: [s * 0.46, 1.18, -0.46] }); b.push([s * 0.53, 1.18, -0.4], [0, s * Math.PI / 2, 0]); bn.push([s * 0.53, 1.18, -0.4], [0, s * Math.PI / 2, 0]); plate(0.24, glassR(p.seed + 3 + s)); b.pop(); bn.pop(); }
      b.box(runeIron, [0.96, 1.9, 0.12], { at: [0, 1.95, -0.74] });
      for (let k = -3; k <= 3; k++) { const h = 0.34 + (3 - Math.abs(k)) * 0.16; b.lathe(runeIron, [{ y: 0, r: 0.07 }, { y: h, r: 0.0 }], { segments: 5, at: [k * 0.14, 2.9, -0.74] }); }
      b.push([0, 2.1, -0.67]); bn.push([0, 2.1, -0.67]); plate(0.44, R); b.pop(); bn.pop();
      // the glass over its west side
      b.box(glassBlack, [0.7, 0.3, 1.1], { at: [-0.85, 0.15, -0.15], rot: [0, 0.2, 0.18] });   // (on the dais: pathing.mjs)
      for (const [u, v, h, rr, lx, lz] of [[-0.95, -0.5, 1.6, 0.16, -0.1, 0.1], [-0.75, 0.2, 1.0, 0.12, 0.1, 0.2], [-1.0, 0.25, 0.8, 0.11, -0.2, 0.1], [-0.55, -0.6, 1.2, 0.12, 0.1, -0.2], [-1.05, -0.2, 1.1, 0.13, -0.3, -0.1]])
        glassPrism(b, glassBlack, u, 0.1, v, [lx, 1, lz], rr, h, R(u * 7));
      glassPrism(b, glassClear, -0.95, 0.15, -0.15, [-0.3, 1, 0.2], 0.08, 0.7, R(3));
      b.pop(); bn.pop();
    } else if (p.k === 'rkerb') {
      // (the causeway, convert.js throneLand) a kerb of pale iron along its edge, a hand high, a rivet now and then
      const L = Math.hypot(p.x1 - p.x0, p.z1 - p.z0), a = Math.atan2(p.z1 - p.z0, p.x1 - p.x0);
      b.box(runeIron, [L + 0.1, 0.14, 0.16], { at: [(p.x0 + p.x1) / 2, FL + 0.06, (p.z0 + p.z1) / 2], rot: -a });
    } else if (p.k === 'tgate') {
      // the Throne's gate in the keep's south face, half-sunk in the crater's glass: a front of the black ashlar, a pale iron band
      // and a course of plates lit over a doorway gone black, a pediment; the glass heaped against it both sides
      const W2 = p.w, H = 3.6;
      b.box('rune_ashlar', [W2, H, 0.9], { at: [p.x, FL + H / 2 - 0.3, p.z - 0.45] });
      b.box('rune_ashlar', [W2 + 0.4, 0.4, 1.1], { at: [p.x, FL + H - 0.1, p.z - 0.45] });
      b.lathe('rune_ashlar', [{ y: 0, r: W2 * 0.55 }, { y: 0.9, r: 0.05 }], { segments: 4, phase: Math.PI / 4, at: [p.x, FL + H + 0.1, p.z - 0.45], scale: [1, 1, 0.35] });
      b.box(runeIron, [W2 + 0.06, 0.16, 0.96], { at: [p.x, FL + 2.45, p.z - 0.45] });
      b.box(runeVoid, [Math.min(2.0, W2 - 1.4), 2.2, 0.08], { at: [p.x, FL + 1.1 - 0.1, p.z + 0.01] });
      for (let q = -2; q <= 2; q++) { for (const bb of [b, bn]) bb.push([p.x + q * 0.55, FL + 2.85, p.z + 0.02]); plate(0.42, glassR(p.seed + q)); b.pop(); bn.pop(); }
      halo(bn, runeHalo, p.x, p.z + 0.9, 1.6, FL + 0.03);
      for (const s2 of [-1, 1]) {
        b.box(glassBlack, [1.4, 1.3, 1.2], { at: [p.x + s2 * (W2 / 2 + 0.1), FL + 0.45, p.z - 0.4], rot: [0.2 * s2, 0.4, 0.3 * s2] });
        for (let q = 0; q < 4; q++) glassPrism(b, glassBlack, p.x + s2 * (W2 / 2 - 0.3 + q * 0.35), FL + 0.2, p.z - 0.1 - q * 0.25, [s2 * 0.4, 1, 0.3], 0.2 + q * 0.03, 1.2 + (q % 2) * 0.7, R(q + (s2 > 0 ? 5 : 0)));
      }
    } else if (p.k === 'tpalace') {
      // (T6, convert.js: the keep landmark on the Heights' land) the flame's palace, half-swallowed by the crater: a stepped
      // plinth of the black ashlar sunk in the glass, the hall on it leaning a little where the crater took it, a band of pale
      // iron and its plates round it lit, a drum and a shallow dome of pale iron crowned with iron flames over the dark pit's
      // shaft; a tower at its north-west corner leaning west; the crater's black glass flowed up its west and north flanks
      const x = p.x, z = p.z, G0 = FL - 0.5;
      // (the final pass, the throne critic: from the Lip at a phone's size the palace was small against the crater, the sim's
      // keep footprint, 13 tiles. The crater's glass round it is never walked, so the palace now runs on past its footprint
      // behind and to either side over the glass: a broken west wing, an east wing, a great hall at its back climbing over
      // the dome, a second tower; its south face, the gate and the causeway where they were)
      b.box('rune_ashlar', [13.2, 1.0, 10.4], { at: [x, G0 + 0.4, z - 2.0] });
      b.box('rune_ashlar', [3.6, 3.0, 5.0], { at: [x + 4.6, G0 + 2.3, z - 0.6] }); b.box(runeIron, [3.7, 0.16, 5.1], { at: [x + 4.6, G0 + 3.0, z - 0.6] }); b.box('rune_ashlar', [3.9, 0.3, 5.3], { at: [x + 4.6, G0 + 3.85, z - 0.6] });   // (the east wing)
      b.push([x - 4.7, G0 + 0.8, z - 0.8], [0.02, 0, 0.12]); b.box('rune_ashlar', [3.4, 2.4, 4.6], { at: [0, 1.2, 0] }); b.box('rune_ashlar', [1.4, 1.2, 4.6], { at: [0.9, 2.9, 0] }); b.box(runeIron, [3.5, 0.14, 4.7], { at: [0, 1.7, 0] }); b.pop();   // (the west wing, half gone into the crater, leaning)
      b.box('rune_ashlar', [8.6, 6.6, 3.4], { at: [x, G0 + 4.1, z - 5.0] }); b.box(runeIron, [8.7, 0.18, 3.5], { at: [x, G0 + 5.6, z - 5.0] }); b.box('rune_ashlar', [9.0, 0.4, 3.8], { at: [x, G0 + 7.6, z - 5.0] });   // (the great hall behind)
      for (const gx of [-3, -1, 1, 3]) b.box(runeVoid, [0.5, 1.6, 0.05], { at: [x + gx, G0 + 4.6, z - 3.28] });   // (its tall windows, black)
      b.box('rune_ashlar', [1.8, 9.2, 1.8], { at: [x + 5.2, G0 + 4.6, z - 5.6] }); b.box(runeIron, [1.9, 0.16, 1.9], { at: [x + 5.2, G0 + 8.0, z - 5.6] });
      b.lathe(runeIron, [{ y: 0, r: 1.3 }, { y: 1.9, r: 0.02 }], { segments: 4, phase: Math.PI / 4, at: [x + 5.2, G0 + 9.2, z - 5.6] });   // (the second tower, at the east of the hall)
      b.box('rune_ashlar', [6.4, 1.2, 6.4], { at: [x, G0 + 0.6, z] });
      b.box('rune_ashlar', [5.8, 0.6, 5.8], { at: [x, G0 + 1.5, z] });
      b.push([x, G0 + 1.8, z], [-0.03, 0, 0.05]);
      b.box('rune_ashlar', [5.2, 3.6, 5.6], { at: [0, 1.8, 0] });
      b.box(runeIron, [5.3, 0.18, 5.7], { at: [0, 2.6, 0] });
      b.box('rune_ashlar', [5.6, 0.35, 6.0], { at: [0, 3.7, 0] });
      b.lathe('rune_ashlar', [{ y: 0, r: 1.9 }, { y: 1.2, r: 1.8 }], { segments: 12, at: [0, 3.85, -0.2] });
      b.lathe(runeIron, [{ y: 0, r: 1.95 }, { y: 0.5, r: 1.6 }, { y: 0.9, r: 0.9 }, { y: 1.0, r: 0.5 }], { segments: 12, at: [0, 5.05, -0.2] });
      b.lathe(runeVoid, [{ y: 0, r: 0.5 }, { y: 0.02, r: 0.0 }], { segments: 12, at: [0, 6.06, -0.2] });
      for (let k = 0; k < 10; k++) { const a = (k / 10) * 6.283, h = 0.5 + (k % 2) * 0.35; b.lathe(runeIron, [{ y: 0, r: 0.12 }, { y: h, r: 0 }], { segments: 5, at: [Math.cos(a) * 1.85, 5.05, -0.2 + Math.sin(a) * 1.85] }); }
      for (const fx of [-1.9, -0.95, 0, 0.95, 1.9]) { for (const bb of [b, bn]) bb.push([fx, 3.2, 2.83]); plate(0.5, glassR(p.seed + Math.round(fx * 10))); b.pop(); bn.pop(); }
      for (const fz of [-1.6, 0, 1.6]) { for (const bb of [b, bn]) bb.push([2.63, 3.2, fz], [0, Math.PI / 2, 0]); plate(0.5, glassR(p.seed + 40 + Math.round(fz * 10))); b.pop(); bn.pop(); }
      b.pop();
      b.push([x - 2.4, G0 + 1.8, z - 2.4], [0.04, 0, 0.16]);
      b.box('rune_ashlar', [1.6, 6.2, 1.6], { at: [0, 3.1, 0] }); b.box(runeIron, [1.7, 0.16, 1.7], { at: [0, 5.2, 0] });
      b.lathe(runeIron, [{ y: 0, r: 1.15 }, { y: 1.6, r: 0.02 }], { segments: 4, phase: Math.PI / 4, at: [0, 6.2, 0] });
      b.pop();
      // the glass up its west and north flanks
      for (const [u, v, w2, h2, d2, ry] of [[-6.6, 0.4, 1.8, 2.6, 5.2, 0.1], [-4.4, -6.9, 5.0, 2.4, 1.8, -0.15], [-6.4, -3.6, 2.2, 3.4, 2.4, 0.5], [2.4, -7.0, 3.0, 1.6, 1.4, 0.2], [-3.4, 1.9, 1.6, 1.6, 1.6, 0.3]])
        b.box(glassBlack, [w2, h2, d2], { at: [x + u, G0 + h2 / 2 - 0.2, z + v], rot: [0.12, ry, -0.14] });
      for (let k = 0; k < 9; k++) { const u = -6.8 + R(k) * 1.4, v = -3.2 + R(k + 9) * 6.0, side = k < 5;   // (out past the wings and the great hall: the final pass)
        glassPrism(b, k % 4 === 0 ? glassClear : glassBlack, x + (side ? u : -5 + R(k + 3) * 10), G0 + 0.4, z + (side ? v : -7.4 + R(k + 5) * 0.8), [side ? -0.5 : 0.1, 1, side ? 0.1 : -0.5], 0.25 + R(k + 7) * 0.2, 1.6 + R(k + 11) * 2.2, R(k)); }
    } else if (p.k === 'rpit') {
      // the Ember Pit: a kerb of pale iron round its mouth, plates set in it lit; far down the old fire's glow, a dull red
      // (canon's dark pit; open, the steps go down into it to the Undervaults)
      const hw = p.w / 2, hd = p.d / 2, Y = FL + 0.06;
      for (const [cx, cz, sx, sz] of [[p.x, p.z - hd - 0.1, p.w + 0.4, 0.2], [p.x, p.z + hd + 0.1, p.w + 0.4, 0.2], [p.x - hw - 0.1, p.z, 0.2, p.d], [p.x + hw + 0.1, p.z, 0.2, p.d]]) b.box(runeIron, [sx, 0.12, sz], { at: [cx, Y, cz] });
      for (let k = 0; k < Math.round(p.w); k++) { b.push([p.x - hw + 0.5 + k, Y + 0.065, p.z + hd + 0.1], [-Math.PI / 2, 0, 0]); bn.push([p.x - hw + 0.5 + k, Y + 0.065, p.z + hd + 0.1], [-Math.PI / 2, 0, 0]); plate(0.16, glassR(p.seed + k)); b.pop(); bn.pop(); }
      const deep = p.open ? FL - 2.6 : FL - 4.2;
      bn.quad(runeEmber, [[p.x - hw, deep, p.z - hd], [p.x + hw, deep, p.z - hd], [p.x + hw, deep, p.z + hd], [p.x - hw, deep, p.z + hd]], [[0, 1], [1, 1], [1, 0], [0, 0]]);
      halo(bn, lavaHalo, p.x, p.z, Math.max(hw, hd) * 1.1, deep + 0.05);
      if (!p.open) halo(bn, lavaHalo, p.x, p.z, Math.max(hw, hd) * 0.8, FL - 1.6);
    }
  }
  const main = b.build('ember:rune').group; main.updateMatrixWorld(true);
  const lit = bn.build('ember:rune:lit', { castShadow: false, receiveShadow: false }).group; lit.updateMatrixWorld(true);
  out.add(main, lit);
  out.dispose = () => { out.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); };
  return out;
}
// ── the Lampdream's Stillhome (a PROTOTYPE: docs/dream-region-proposal.md; convert.js dreamLand, sim/dream.js) ─────────
// What a soul-lamp's kept-back sleepers dream: their village remembered wrong. Round 4 (the owner: "we should be using the
// lumini engine"): every piece Luminati has a builder for is Luminati's own, built by its factory (its house, chair, bed,
// well, table, haystack, staircase, lamp post, the set-piece kit's broken wall and overturned cart) and made wrong by what
// it's handed and how it's stood: scale, a sink into the lawn, a stack, a door drawn out, a roof sagged and run down its
// walls, a lamp post bent over like a reed, a cart stood on a wall's face. Only what Luminati has no builder for is ours
// (the teacup, the boots, the doorway, the hand oaks' hands, the flowers that look at you, the sheets, the gates, the
// signpost whose arms all point one way, the lamp's cage, the cut edge and its wicks), in Luminati's own textures and
// materials; the hand oaks' leaves are its foliage cards. Everything merged at the end by the factory's own mergeStatic: a
// draw a material, the whole village. Each piece in its own frame: its middle on the ground at the origin, its front to +z
// (the camera's side), turned `turn`.
let dreamGlow = null, dreamVoid = null, dreamShade = null, dreamPool = null, dreamOil = null;
// (round 6, the owner: "odd item like chairs or lamps move a bit") the pieces that move, presentation only (no sim state):
// each kept out of the merge (`userData.dynamic`), moved by dreamMove each frame with nothing allocated. A big chair, the
// chairs' staircase's top chair: set at another angle, up to twenty degrees off, each time they leave the frame (you
// notice on a second look; a first try at three to seven degrees wasn't seen side by side); the sunk cottage a tenth
// deeper each time, to two-thirds of a unit; the bent lamps leaning toward the hero when near, seven degrees over,
// creeping at two degrees a second; the teacup's spoon stirring, a turn a minute
const dreamMovers = [], _dmS = new THREE.Sphere(), DM_TURNS = [0.2, -0.14, 0.34, 0.06, -0.26, 0.14];
const DR = { PLASTER: [0.9, 0.87, 0.8], OAK: [0.56, 0.47, 0.4], OAKD: [0.4, 0.34, 0.3], THATCH: [0.84, 0.76, 0.6],
  STONE: [0.78, 0.76, 0.74], IRON: [0.34, 0.33, 0.36], BARK: [0.74, 0.66, 0.6], LINEN: [0.92, 0.9, 0.86], HAY: [0.95, 0.84, 0.6],
  BRUISE: [0.5, 0.36, 0.58], STEM: [0.44, 0.52, 0.36], LEAF: [0.92, 0.74, 0.44], PORCELAIN: [1.16, 1.14, 1.09], TEA: [0.3, 0.18, 0.1],
  LEATHER: [0.5, 0.33, 0.22], SOLE: [0.42, 0.34, 0.3], CAGE: [3.4, 3.3, 3.05], WICK: [0.92, 0.86, 0.7], WET: [0.3, 0.2, 0.12] };
function dreamMats() {
  dreamGlow ||= new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffc46a').multiplyScalar(1.8), fog: false });   // (a lamp's glass, lit: the tallow, the lamp's inside)
  dreamVoid ||= new THREE.MeshBasicMaterial({ color: new THREE.Color('#08060b'), side: THREE.DoubleSide });                                  // (a window or a door's inside, dark at noon)
  dreamShade ||= new THREE.MeshBasicMaterial({ color: new THREE.Color('#120a18'), transparent: true, opacity: 0.5, depthWrite: false, fog: false, side: THREE.DoubleSide });   // (a shadow nobody casts)
  // (light lying on the ground, soft to its edge: round 1's flat pools read as yellow paint)
  if (!dreamPool) { const c = document.createElement('canvas'); c.width = c.height = 64; const g2 = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d')), gr = g2.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, '#fff'); gr.addColorStop(0.45, '#999'); gr.addColorStop(1, '#000'); g2.fillStyle = gr; g2.fillRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(c); t.magFilter = t.minFilter = THREE.LinearFilter;
    dreamPool = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffc46a'), alphaMap: t, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide }); }
  // (round 4) the lamp's oil the land floats on: dark, still, a little tallow-lit from the flame overhead; into the haze far off
  dreamOil ||= new THREE.MeshStandardMaterial({ color: new THREE.Color('#1c1108'), roughness: 0.14, metalness: 0.1, emissive: new THREE.Color('#2e1806'), emissiveIntensity: 0.5 });
}
/** a geometry cut by planes across one axis every `step` (so a sag or a bend has vertices to move where it bends), every
 *  attribute interpolated. Planes, not split edges: both sides of a shared edge are cut alike, no cracks */
function sliceGeom(geom, axis, step) {
  const g = geom.index ? geom.toNonIndexed() : geom, names = Object.keys(g.attributes), A = names.map((n) => g.attributes[n]), sz = A.map((a) => a.itemSize);
  const pOff = sz.slice(0, names.indexOf('position')).reduce((s, n) => s + n, 0) + axis, outs = names.map(() => []);
  const vert = (i) => { const v = []; for (let k = 0; k < A.length; k++) for (let c = 0; c < sz[k]; c++) v.push(A[k].getComponent(i, c)); return v; };
  const mix = (p, q, t) => p.map((x, k) => x + (q[k] - x) * t);
  const emit = (poly) => { for (let i = 1; i + 1 < poly.length; i++) for (const v of [poly[0], poly[i], poly[i + 1]]) { let o = 0; for (let k = 0; k < A.length; k++) { for (let c = 0; c < sz[k]; c++) outs[k].push(v[o + c]); o += sz[k]; } } };
  const clip = (poly, c) => { const lo = [], hi = [];
    for (let i = 0; i < poly.length; i++) { const P = poly[i], Q = poly[(i + 1) % poly.length], pc = P[pOff] - c, qc = Q[pOff] - c;
      if (pc <= 0) lo.push(P); if (pc >= 0) hi.push(P);
      if ((pc < 0 && qc > 0) || (pc > 0 && qc < 0)) { const X = mix(P, Q, pc / (pc - qc)); lo.push(X); hi.push(X); } }
    return [lo, hi]; };
  const n = g.attributes.position.count;
  for (let t = 0; t + 2 < n; t += 3) {
    let poly = [vert(t), vert(t + 1), vert(t + 2)];
    const cs = poly.map((v) => v[pOff]), lo = Math.min(...cs), hi = Math.max(...cs);
    for (let c = (Math.floor(lo / step) + 1) * step; c < hi - 1e-6; c += step) { const [a, b2] = clip(poly, c); if (a.length >= 3) emit(a); poly = b2; if (poly.length < 3) break; }
    if (poly.length >= 3) emit(poly);
  }
  const out = new THREE.BufferGeometry();
  names.forEach((nm, k) => out.setAttribute(nm, new THREE.Float32BufferAttribute(outs[k], sz[k])));
  out.setIndex(Array.from({ length: outs[0].length / sz[0] }, (_, i) => i));   // (indexed, as every other piece's: mergeStatic can't merge indexed with not, and left the whole material's batch unmerged)
  if (g !== geom) g.dispose();
  return out;
}
/** a Luminati prop's own meshes moved vertex by vertex in its builder space (built at the origin, unturned): `fn` moves a
 *  point in place; `step` > 0 cuts the geometry across `axis` first (a sag, a bend), 0 moves what's there (a door drawn out) */
function deformProp(f, res, fn, axis = 0, step = 0) {
  const v = new THREE.Vector3();
  res.object.traverse((o) => {
    if (!o.isMesh || !f._geometries.has(o.geometry)) return;
    const g = step > 0 ? sliceGeom(o.geometry, axis, step) : o.geometry, pa = g.attributes.position;
    for (let i = 0; i < pa.count; i++) { v.fromBufferAttribute(pa, i); fn(v); pa.setXYZ(i, v.x, v.y, v.z); }
    pa.needsUpdate = true;
    if (step > 0) { g.computeVertexNormals(); f._geometries.delete(o.geometry); o.geometry.dispose(); o.geometry = g; f.track([g]); }
    g.computeBoundingSphere(); g.computeBoundingBox();
  });
}
/** a prop's meshes of one material given another (the dark windows, the lamp lit at noon) */
const swapMat = (res, from, to) => res.object.traverse((o) => { if (o.isMesh && from(o.material)) o.material = to; });
/** the bent lamp post's spine (round 4: Luminati's own post bent): from BEND_Y up, turning toward +x as it goes, to
 *  BEND_MAX at its lantern's top; `bendAt(s)` the point and the angle s along it */
const BENT_YAW = -3 * Math.PI / 4, BEND_Y = 1.2, BEND_HP = 4.3, BEND_S = BEND_HP + 0.65 - BEND_Y, BEND_MAX = 2.8, BEND_E = 2.2;
const BEND_TAB = (() => { const N = 200, t = [[0, BEND_Y]]; let x = 0, y = BEND_Y; for (let i = 0; i < N; i++) { const s = (i + 0.5) * BEND_S / N, a = BEND_MAX * (s / BEND_S) ** BEND_E; x += Math.sin(a) * BEND_S / N; y += Math.cos(a) * BEND_S / N; t.push([x, y]); } return t; })();
function bendAt(s) {
  const k = Math.min(1, s / BEND_S) * (BEND_TAB.length - 1), i = Math.min(BEND_TAB.length - 2, Math.floor(k)), f = k - i, a = BEND_MAX * Math.min(1, s / BEND_S) ** BEND_E;
  const P = [BEND_TAB[i][0] + (BEND_TAB[i + 1][0] - BEND_TAB[i][0]) * f, BEND_TAB[i][1] + (BEND_TAB[i + 1][1] - BEND_TAB[i][1]) * f], over = Math.max(0, s - BEND_S);
  return { x: P[0] + Math.sin(a) * over, y: P[1] + Math.cos(a) * over, a };
}
function buildDream(pieces) {
  dreamMats();
  const f = game.world.factory, b = f.builder(), bn = f.builder(), out = new THREE.Group(); out.name = 'ember:dream';
  const T = (c, fn) => b.tinted(c, fn), props = [], frames = [];
  dreamMovers.length = 0;
  /** a piece that moves (dreamMove): out of the merge, its middle and radius for the frame's test, `turn` its piece's */
  const mover = (kind, obj, r, turn = 0) => { obj.userData.dynamic = true; dreamMovers.push({ kind, obj, r, turn, at: new THREE.Vector3(), base: 0, n: 0, seen: true }); return obj; };
  const leafMat = f.foliageMaterial('leaves', { billboard: true }), cage = b.mat('metal', { fog: false });   // (Luminati's own leaf cards; its iron, out of the haze so the cage stands over the land)
  // a path of tubes through points (a twisting trunk, a finger), its radius eased from r0 to r1
  const limbs = (bb, mat, pts, r0, r1, seg = 7) => { for (let i = 0; i + 1 < pts.length; i++) { const k0 = i / (pts.length - 1), k1 = (i + 1) / (pts.length - 1); bb.tube(mat, pts[i], pts[i + 1], r0 + (r1 - r0) * k0, r0 + (r1 - r0) * k1, { segments: seg }); if (i) ball(bb, mat, pts[i], r0 + (r1 - r0) * k0, 1, seg); } };
  const ball = (bb, mat, at, r, sy = 1, seg = 8) => bb.lathe(mat, [0, 0.2, 0.45, 0.7, 0.9, 1].map((t) => ({ y: (t * 2 - 1) * r * sy, r: r * Math.sqrt(Math.max(0, 1 - (t * 2 - 1) ** 2)) })), { segments: seg, at });
  /** a Luminati prop built at the origin, stood in the piece's frame `pg`: offset, turned (x, y, z), scaled */
  const stand = (pg, res, at = [0, 0, 0], rot = [0, 0, 0], scale = null) => {
    const o = res.object; o.position.set(at[0], at[1], at[2]); o.rotation.set(rot[0], rot[1], rot[2]); if (scale) o.scale.set(...(Array.isArray(scale) ? scale : [scale, scale, scale]));
    pg.add(o); props.push(res); return o;
  };
  // the Vale's cottage, Luminati's (the twins' own, convert.js: plaster on a stone plinth, thatch, shutters, a chimney): a
  // plinth of 0.5 and a storey of 3, its eaves at 3.5; the seed and the rest the piece's
  const HOUSE = { width: 4.2, depth: 3.0, stories: 1, wall: 'plaster', roof: 'roof_thatch', chimney: true, shutters: true, doorHood: false, woodpile: false, gableFront: false, sign: false, lantern: false, pitch: 42 };
  const EAVE = 3.5, HD = 1.5;
  const house = (o) => f.house(0, 0, 0, { ...HOUSE, ...o });
  // a flower: a stem and a head, its face turned to the camera (the camera's side: +x, up, +z)
  const CAM = new THREE.Vector3(0.62, 0.62, 0.48).normalize();
  const flower = (x, z, h, R, petal) => {
    T(DR.STEM, () => { b.box('linen', [0.05, h, 0.05], { at: [x, h / 2, z] }); b.box('linen', [0.2, 0.03, 0.08], { at: [x + 0.08, h * 0.45, z], rot: [0, 0, 0.5] }); });
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), CAM), e = new THREE.Euler().setFromQuaternion(q);
    T(petal, () => b.lathe('linen', [{ y: 0, r: 0.02 }, { y: 0.03, r: R }, { y: 0.05, r: R * 0.92 }, { y: 0.055, r: 0 }], { segments: 9, at: [x, h, z], rot: [e.x, e.y, e.z] }));
    T([0.3, 0.22, 0.34], () => b.lathe('linen', [{ y: 0.05, r: R * 0.5 }, { y: 0.08, r: R * 0.42 }, { y: 0.09, r: 0 }], { segments: 9, at: [x, h, z], rot: [e.x, e.y, e.z] }));
  };
  // a clump of Luminati's leaf cards (its broadleaf's: two cards, the second lower and darker, facing the camera, the
  // crown's shading from `C` out), for the hand oaks' last leaves
  const clump = (P, C, s, tint) => {
    for (const [dp, shade] of [[[0, 0, 0], 1], [[0.3, -0.25, 0.2], 0.86]]) {
      const Q = [P[0] + dp[0] * s, P[1] + dp[1] * s, P[2] + dp[2] * s], h = s / 2, d = [Q[0] - C[0], Q[1] - C[1], Q[2] - C[2]], L = Math.hypot(...d) || 1;
      b.center = Q; b.phase = Q[0] * 1.7 + Q[2];
      const pts = [[-h, -h], [h, -h], [h, h], [-h, h]].map(([ox, oy]) => [Q[0] + ox, Q[1] + oy, Q[2]]);
      const nrm = [[-h, -h], [h, -h], [h, h], [-h, h]].map(([ox, oy]) => { const n = [d[0] / L + ox / s * 0.5, d[1] / L + oy / s * 0.6 + 0.45, d[2] / L + 0.25], l = Math.hypot(...n); return n.map((c) => c / l); });
      const col = [[-h, -h], [h, -h], [h, h], [-h, h]].map(([, oy]) => tint.map((c) => c * shade * (oy < 0 ? 0.8 : 1.06)));
      b.quad(leafMat, pts, [[0, 0], [1, 0], [1, 1], [0, 1]], { normals: nrm, colors: col });
    }
    b.center = [0, 0, 0]; b.phase = 0;
  };
  let prev = null;
  for (const p of pieces) {
    const R = glassR((p.seed || 1) + 7), w = p.w || 1;
    const pg = new THREE.Group(); pg.position.set(p.x, p.y, p.z); pg.rotation.y = p.turn || 0; out.add(pg); frames.push(pg);
    for (const bb of [b, bn]) bb.push([p.x, p.y, p.z], [0, p.turn || 0, 0]);
    if (p.k === 'waxhouse') {
      // Luminati's cottage, its old red tile gone soft: the ridge and the walls' top sagging in the middle, the eaves run
      // down the front and back in tongues like candle wax over the windows (one wrongness: melting). The house cut every
      // 0.12 along its length so the sag has somewhere to bend
      const r = house({ roof: 'roof_oldtile', seed: p.seed || 11, chimneySide: 1, pitch: 40 }), L = 4.2 + 0.7;
      const sag = (x) => 1.25 * Math.sin(Math.PI * Math.min(1, Math.max(0, (x + L / 2) / L))) ** 1.4;
      const tongue = (x, s) => { const u = (x + L / 2) * 4.6 + (s > 0 ? 0.4 : 2.1); return 0.25 + 1.5 * Math.max(0, Math.sin(u)) ** 3 * (0.65 + 0.35 * Math.sin(u * 0.37 + 1.3)); };
      deformProp(f, r, (v) => {
        if (v.y < 2.9) return;   // (the roof, its eaves and the walls' top; the walls' last cut is at 2.6)
        const outK = Math.min(1, Math.max(0, (Math.abs(v.z) - HD - 0.04) / 0.4));
        v.y -= sag(v.x) + tongue(v.x, Math.sign(v.z)) * outK;
      }, 0, 0.12);
      stand(pg, r);
    } else if (p.k === 'tallhouse') {
      // Luminati's cottage, but its door drawn out to two and a half times its height, up past the eaves into the thatch,
      // and the wall carried up round it through the roof (one wrongness: scale)
      const r = house({ seed: p.seed || 23, doorOffset: 0, chimneySide: -1 }), K = 2.55;
      deformProp(f, r, (v) => { if (Math.abs(v.x) < 0.8 && v.z > HD - 0.06 && v.y > 0.6) v.y = 0.5 + (v.y - 0.5) * K; });
      stand(pg, r);
      T(DR.PLASTER, () => b.box('plaster', [1.75, 3.25, 0.62], { at: [0, EAVE - 0.3 + 3.25 / 2, HD - 0.3] }));   // (its wall carried up round it, out through the thatch)
      T(DR.THATCH, () => b.box('roof_thatch', [2.1, 0.2, 0.95], { at: [0, EAVE + 2.98, HD - 0.3] }));
    } else if (p.k === 'smokehouse') {
      // Luminati's cottage with its chimney's smoke stopped in the air (Luminati's smoke, held still: convert.js
      // DREAM_STILL), and its windows and door black inside while their light lies on the grass outside them, as if it
      // fell in (stillness, wrong light). Its chimney ours, where the still smoke stands
      const r = house({ seed: p.seed || 31, chimney: false, doorOffset: 0, shutters: false });
      const win = f.windowMaterial();
      swapMat(r, (m) => m === win || m.userData?.texture === 'door', dreamVoid);
      stand(pg, r);
      T(DR.STONE, () => { b.box('chimney_stone', [0.74, 5.85 - 3.3, 0.74], { at: [1.3, (5.85 + 3.3) / 2, -0.6] }); b.box('stone_brick', [0.94, 0.16, 0.94], { at: [1.3, 5.93, -0.6] }); });
      b.box(dreamVoid, [0.5, 0.02, 0.5], { at: [1.3, 6.02, -0.6] });
      for (const x of [-1.45, 1.45]) bn.quad(dreamPool, [[x - 0.75, 0.03, HD + 2.3], [x + 0.75, 0.03, HD + 2.3], [x + 0.36, 0.03, HD + 0.25], [x - 0.36, 0.03, HD + 0.25]], [[0, 0], [1, 0], [1, 1], [0, 1]]);
    } else if (p.k === 'sunkhouse') {
      // Luminati's cottage sunk in the lawn to its eaves, as if the grass were water: its roof, its chimney and the tops of
      // its windows above it; the lawn rippled round it in rings, the ripples stopped (scale, gravity, stillness)
      mover('sink', stand(pg, house({ seed: p.seed || 5, chimneySide: 1, door: 'back' }), [0, -2.45, 0]), 5.5);   // (its eaves a step over the lawn, the windows' lintels a sliver above it: at 2.15 the walls showed, a low cottage, not a sunk one)
      for (const [r0, r1, a] of [[3.3, 3.55, 0.5], [4.3, 4.5, 0.36], [5.4, 5.55, 0.22]]) bn.lathe(dreamShade, [{ y: 0.03, r: r1 }, { y: 0.03, r: r0 }], { segments: 40, scale: [1, 1, 0.78], color: [a, a, a] });
      T([1.1, 1.12, 1.0], () => { for (const r of [3.45, 4.42]) b.lathe('grass', [{ y: 0.0, r: r + 0.12 }, { y: 0.07, r }, { y: 0.0, r: r - 0.12 }], { segments: 40, scale: [1, 1, 0.78] }); });   // (the ripples' crests: Luminati's grass, round 6)
    } else if (p.k === 'teacup') {
      // a teacup and its saucer the size of a hand cart, cold tea in it, a spoon left in (scale). Luminati has no crockery:
      // ours, in its lime-wash glazed white and its metal
      T(DR.PORCELAIN, () => {
        b.lathe('plaster', [{ y: 0, r: 0.0 }, { y: 0.02, r: 1.9 }, { y: 0.12, r: 2.1 }, { y: 0.18, r: 2.2 }, { y: 0.14, r: 1.95 }, { y: 0.09, r: 0.0 }], { segments: 28 });   // the saucer
        b.lathe('plaster', [{ y: 0.08, r: 0.7 }, { y: 0.16, r: 0.9 }, { y: 0.7, r: 1.25 }, { y: 1.45, r: 1.5 }, { y: 1.52, r: 1.52 }, { y: 1.48, r: 1.42 }, { y: 0.4, r: 1.05 }], { segments: 28 });   // the cup, its rim and its inside
        for (let k = 0; k <= 8; k++) { const a = -0.1 + (k / 8) * Math.PI * 0.95, pt = [1.32 + Math.sin(a) * 0.62, 0.78 + Math.cos(a) * 0.48, 0]; if (k) b.tube('plaster', prev, pt, 0.11, 0.11, { segments: 8 }); prev = pt; }   // the handle
      });
      T([0.42, 0.34, 0.62], () => { b.lathe('plaster', [{ y: 1.2, r: 1.38 }, { y: 1.3, r: 1.42 }], { segments: 28 }); b.lathe('plaster', [{ y: 0.13, r: 2.02 }, { y: 0.16, r: 2.12 }], { segments: 28 }); });   // (the bruise-blue band round each)
      T(DR.TEA, () => b.lathe('dirt', [{ y: 1.36, r: 1.34 }, { y: 1.37, r: 0 }], { segments: 28 }));
      { const sb = f.builder(); sb.tinted(DR.IRON, () => { sb.tube('metal', [0.3, 1.25, 0.2], [-0.6, 2.4, -0.4], 0.05, 0.04, { segments: 6 }); ball(sb, 'metal', [-0.65, 2.48, -0.43], 0.14, 0.5); });   // (the spoon on its own, stirring: dreamMove)
        const sg = sb.build('ember:dream:spoon'); f.track(sg.geometries); const spin = new THREE.Group(); spin.add(sg.group); pg.add(spin); mover('spin', spin, 2.5); }
    } else if (p.k === 'boots') {
      // a pair of a carter's boots the size of a hay wain, side by side, unlaced, the laces out on the lawn (scale). No
      // boots in Luminati: ours, in its lime-wash stained to leather, its dark planks for the soles and its rope
      for (const sx of [-1, 1]) {
        const x = sx * 1.25, toe = sx > 0 ? 0.08 : -0.12;
        T(DR.LEATHER, () => { b.lathe('plaster', [{ y: 0, r: 0.0 }, { y: 0.01, r: 0.86 }, { y: 0.35, r: 0.92 }, { y: 0.6, r: 0.8 }, { y: 0.66, r: 0.0 }], { segments: 16, at: [x, 0, 0.75 + toe], scale: [0.95, 1, 1.35] });   // the foot
          b.lathe('plaster', [{ y: 0.3, r: 0.78 }, { y: 1.6, r: 0.72 }, { y: 2.3, r: 0.78 }, { y: 2.32, r: 0.66 }, { y: 1.4, r: 0.58 }], { segments: 16, at: [x, 0, -0.25] }); });   // the leg, open at its top
        T(DR.SOLE, () => b.box('wood_planks_dark', [1.75, 0.16, 3.1], { at: [x, 0.08, 0.42 + toe] }));
        T(DR.LINEN, () => { for (let k = 0; k < 4; k++) b.box('rope', [0.7, 0.05, 0.06], { at: [x, 1.0 + k * 0.32, 0.5 - k * 0.06], rot: [0.2, 0, k % 2 ? 0.3 : -0.3] });
          b.tube('rope', [x + 0.2, 0.9, 0.62], [x + 1.0 * sx, 0.04, 2.1], 0.04, 0.04, { segments: 5 }); b.tube('rope', [x - 0.2, 0.9, 0.62], [x + 0.4 * sx, 0.04, 2.6], 0.04, 0.04, { segments: 5 }); });
      }
    } else if (p.k === 'doorway') {
      // a cottage's front doorway standing alone on the open lawn, its frame and lintel and step, the door open on a black
      // you can't see past, though there's grass behind it (logic); the path walks through it
      T(DR.STONE, () => { for (const sx of [-1, 1]) b.box('stone_brick', [0.42, 2.7, 0.5], { at: [sx * 0.78, 1.35, 0] }); b.box('stone_brick', [2.0, 0.42, 0.56], { at: [0, 2.9, 0] }); b.box('stone_brick', [1.6, 0.14, 0.7], { at: [0, 0.07, 0.15] }); });
      b.box(dreamVoid, [1.16, 2.62, 0.04], { at: [0, 1.32, 0] });
      b.push([-0.57, 0, 0.04], [0, -1.15, 0]); b.box('door', [1.1, 2.5, 0.07], { at: [0.55, 1.27, 0], uv: 'fit' }); b.pop();
    } else if (p.k === 'chairstair') {
      // a staircase of Luminati's kitchen chair, the same chair six times at three times its size, each stood on
      // the last one's seat and a step on, up past the cottages' roofs, and nothing at the top (scale, gravity). Round 3's
      // at 1.7 read as a toy on the lawn
      const S = 3.2, step = (0.47 + 0.03) * S;
      for (let k = 0; k < 6; k++) { const o = stand(pg, f.chair(0, 0, 0, { seed: 4 }), [-1.2 + k * 0.55, k * step, 0.3 - k * 0.2], [0, k % 2 ? 0.1 : -0.08, 0], S); if (k === 5) mover('turn', o, 3); }   // (the top one turns)
    } else if (p.k === 'flowergrid') {
      // a bed in the lawn of flowers in perfect rows, six by five, every head turned to look at you: a crowd
      // (repetition, attention)
      for (let r = 0; r < 5; r++) for (let c = 0; c < 6; c++) flower(-2.5 + c, -1.6 + r * 0.8, 0.95, 0.24, (r + c) % 3 === 1 ? [1.0, 0.9, 0.62] : [0.94, 0.92, 0.88]);
    } else if (p.k === 'cut') {
      // (round 4, the lamp's foot: "make the bare pale ground there mean something") the lawn stops at a cut edge, a sod of
      // it lifted out of the world: under Luminati's own grass lip and skirt the soil cut clean (its cliff in bands), and out
      // of its underside the roots hanging down into the lamp's oil far below, drinking, pale as wicks: Stillhome is the
      // wick bed of the lamp that keeps its sleepers. The face toward +z, `len` long; the oil is the 'oil' piece's
      const L = p.len, N = Math.floor(L / 0.9);
      T([0.5, 0.42, 0.38], () => b.box('cliff', [L, 1.5, 0.3], { at: [0, -1.0 - 0.75, -0.16], faces: { ny: false, nz: false } }));
      T([0.3, 0.24, 0.22], () => b.box('dirt_side', [L, 0.5, 0.32], { at: [0, -2.5 - 0.25, -0.17], faces: { nz: false } }));
      for (let k = 0; k < N; k++) {
        const x = -L / 2 + (k + 0.3 + 0.4 * R(k)) * (L / N), len = 1.4 + 2.4 * R(k + 50), sw = (R(k + 90) - 0.5) * 0.5, r0 = 0.05 + 0.04 * R(k + 130);
        const pts = [[x, -2.8, -0.15], [x + sw * 0.4, -2.8 - len * 0.4, -0.05 + 0.15 * R(k + 7)], [x + sw, -2.8 - len * 0.8, 0.05], [x + sw * 1.1, -2.8 - len, 0.08]];
        T(DR.WICK, () => limbs(b, 'rope', pts.slice(0, 3), r0, r0 * 0.8, 5));
        T(len > 3.0 ? DR.WET : DR.WICK, () => limbs(b, 'rope', pts.slice(2), r0 * 0.8, r0 * 0.6, 5));   // (the long ones reach the oil and are dark with it)
      }
    } else if (p.k === 'oil') {
      // the lamp's oil, still, far under the lawn's edge and out to the haze; the cage's ribs stand in it
      b.box(dreamOil, [p.len, 0.02, p.len], { at: [0, -4.4, 0] });
    } else if (p.k === 'cagerib') {
      // the lamp's cage: a rib of pale iron (Luminati's) up out of the oil past the land's edge, curving in overhead toward
      // the lamp's crown over the village: seen as bars rising across the top of a frame and out of it
      const ax = (p.ax ?? p.x) - p.x, az = (p.az ?? p.z) - p.z, H = p.h || 30, pts = [];
      for (let k = 0; k <= 12; k++) { const t = (k / 12) * 0.92, f2 = 1 - Math.cos((t * Math.PI) / 2); pts.push([ax * f2, -4.4 + (H + 4.4) * Math.sin((t * Math.PI) / 2), az * f2]); }
      T(DR.CAGE, () => { limbs(b, cage, pts, 0.5, 0.32, 8); b.lathe(cage, [{ y: -4.4, r: 1.1 }, { y: -3.8, r: 0.7 }, { y: -3.4, r: 0.5 }], { segments: 8 }); });
    } else if (p.k === 'bigchair') {
      // Luminati's kitchen chair the size of a cottage, pulled out from no table (one wrongness: scale). Its seat a man
      // and a half up
      mover('turn', stand(pg, f.chair(0, 0, 0, { seed: 4 }), [0, 0, 0], [0, 0, 0], 6), 4.5);
    } else if (p.k === 'bed') {
      // Luminati's bed in the meadow, made, plum, turned down, nobody in it (wrong place)
      stand(pg, f.bed(0, 0, 0, { width: 1.2, length: 2.2, blanket: 'plum', seed: 2 }), [0, 0, 0], [0, Math.PI, 0]);
    } else if (p.k === 'wallcart') {
      // the set-piece kit's broken garden wall, and its overturned cart stood on the wall's face, its wheels and its
      // spilled sacks on the stones, its shaft out at you, as if the wall were the ground (one wrongness: gravity)
      for (const sx of [-1, 1]) stand(pg, f.debris(0, 0, 0, { kind: 'wall', size: 1.05, seed: 3 + sx }), [sx * 1.32, 0, -0.3], [0, sx > 0 ? Math.PI : 0, 0]);
      stand(pg, f.debris(0, 0, 0, { kind: 'cart', size: 0.95, seed: 6 }), [0.3, 1.15, -0.06], [Math.PI / 2, 0, 0.1]);
    } else if (p.k === 'stairs') {
      // Luminati's staircase, out on the grass, nine steps up to the height of a loft door and nothing at the top (gravity)
      stand(pg, f.staircase(0, 0, 0, { dir: 'up', width: 1.4, steps: 10, height: 3.4, rail: true, seed: 3 }));
    } else if (p.k === 'bentlamp') {
      // Luminati's lamp post, its iron gone soft: bent over like a reed (cut every 0.07 up its height to bend), its lantern
      // hanging head-down over the path, toward you, lit at noon (drooping; wrong light: the tallow is the lamp's inside).
      // Bent toward its +x, stood turned so that's toward the piece's front
      const r = f.lamppost(0, 0, 0, { style: 'top', height: BEND_HP });
      deformProp(f, r, (v) => { if (v.y <= BEND_Y) return; const s = v.y - BEND_Y, q = bendAt(s), c = Math.cos(q.a), sn = Math.sin(q.a); const x0 = v.x; v.x = q.x + x0 * c; v.y = q.y - x0 * sn; }, 1, 0.07);
      const glass = f.glassMaterial(); swapMat(r, (m) => m === glass, dreamGlow);
      // (bent south-west, across the camera's line, whatever the piece's turn: bent toward the camera it read as a short
      // straight post)
      const yaw = BENT_YAW - (p.turn || 0), L = bendAt(BEND_HP + 0.45 - BEND_Y);
      const lean = new THREE.Group(); pg.add(lean); stand(lean, r, [0, 0, 0], [0, yaw, 0]); mover('lean', lean, 3.5, p.turn || 0);   // (leaning toward the hero: dreamMove)
      bn.push([0, 0, 0], [0, yaw, 0]); bn.quad(dreamPool, [[L.x - 1.5, 0.03, 1.5], [L.x + 1.5, 0.03, 1.5], [L.x + 1.5, 0.03, -1.5], [L.x - 1.5, 0.03, -1.5]], [[0, 0], [1, 0], [1, 1], [0, 1]]); bn.pop();
    } else if (p.k === 'signpost') {
      // the green's signpost, a man and a half tall, and every one of its four arms pointing the same way: back down the lane
      // the way you came (attention). Ours: Luminati's signpost turns its arms each its own way
      T(DR.OAK, () => { b.box('furniture_wood', [0.2, 3.9, 0.2], { at: [0, 1.95, 0] }); b.lathe('furniture_wood', [{ y: 0, r: 0.17 }, { y: 0.2, r: 0 }], { segments: 4, phase: Math.PI / 4, at: [0, 3.9, 0] }); });
      T([1.02, 0.96, 0.86], () => { for (let k = 0; k < 4; k++) { const y = 2.2 + k * 0.42, L2 = 1.5 - 0.12 * (k % 2), z = (k % 2 ? 0.06 : -0.06);
        b.box('sign_board', [L2, 0.3, 0.07], { at: [-L2 / 2 - 0.08, y, z] });
        b.tri('sign_board', [-L2 - 0.08, y + 0.15, z + 0.036], [-L2 - 0.32, y, z + 0.036], [-L2 - 0.08, y - 0.15, z + 0.036], [0, 1], [0, 0.5], [0, 0]);
        b.tri('sign_board', [-L2 - 0.08, y - 0.15, z - 0.036], [-L2 - 0.32, y, z - 0.036], [-L2 - 0.08, y + 0.15, z - 0.036], [0, 0], [0, 0.5], [0, 1]); } });
    } else if (p.k === 'gate') {
      // a five-bar field gate on its two posts, no fence either side, open the same way: the same gate three times up the
      // orchard path (repetition; the path walks through each). Luminati has fences, not gates
      T([1.05, 1.0, 0.92], () => {
        for (const sx of [-1, 1]) b.box('fence_wood', [0.22, 1.6, 0.22], { at: [sx * 1.15, 0.8, 0] });
        b.push([-1.15, 0, 0], [0, -1.05, 0]);
        for (let k = 0; k < 5; k++) b.box('fence_wood', [1.95, 0.08, 0.06], { at: [1.02, 0.25 + k * 0.2, 0] });
        b.box('fence_wood', [0.08, 1.0, 0.07], { at: [1.95, 0.65, 0] }); b.box('fence_wood', [2.2, 0.08, 0.06], { at: [1.0, 0.65, 0], rot: [0, 0, 0.45] });
        b.pop();
      });
    } else if (p.k === 'haytable') {
      // Luminati's haystack up on Luminati's kitchen table, the table's legs drawn out to a man's shoulder (scale, logic)
      stand(pg, f.table(0, 0, 0, { shape: 'rect', width: 2.2, depth: 2.2, cloth: false, items: false, candle: false, seed: 6 }), [0, 0, 0], [0, 0, 0], [1, 2.0, 1]);
      stand(pg, f.haystack(0, 0, 0, { size: 1.25, seed: 9 }), [0, 1.62, 0]);
    } else if (p.k === 'washline') {
      // the washing line between two props, four sheets hanging to the grass and never stirring; in two of them the shape of
      // a face pressed into the cloth from behind (stillness; and the Sheeted's, docs/dream-region-proposal.md)
      const L = w * 1.0;
      T(DR.OAKD, () => { for (const sx of [-1, 1]) { b.box('wood_planks_dark', [0.1, 2.3, 0.1], { at: [sx * L / 2, 1.15, 0] }); b.box('wood_planks_dark', [0.5, 0.08, 0.08], { at: [sx * L / 2, 2.2, 0] }); } });
      T(DR.LINEN, () => b.box('rope', [L, 0.025, 0.025], { at: [0, 2.15, 0] }));
      for (let k = 0; k < 4; k++) {
        const x = -L / 2 + (k + 0.5) * (L / 4), sw = L / 4 - 0.12;
        T(k % 2 ? [0.86, 0.84, 0.82] : DR.LINEN, () => b.box('linen', [sw, 2.12, 0.03], { at: [x, 1.08, 0] }));
        if (k === 1 || k === 2) T(DR.LINEN, () => { ball(b, 'linen', [x + (k - 1.5) * 0.1, 1.4, 0.03], 0.3, 1.3); ball(b, 'linen', [x + (k - 1.5) * 0.1, 1.38, 0.3], 0.08, 1.3); b.lathe(dreamShade, [{ y: 0, r: 0.09 }, { y: 0.001, r: 0 }], { segments: 10, at: [x + (k - 1.5) * 0.1, 1.15, 0.27], rot: [Math.PI / 2, 0, 0], scale: [1.4, 1, 0.7] });
          for (const ex of [-0.12, 0.12]) b.lathe(dreamShade, [{ y: 0, r: 0.075 }, { y: 0.001, r: 0 }], { segments: 10, at: [x + (k - 1.5) * 0.1 + ex, 1.5, 0.28], rot: [Math.PI / 2, 0, 0], scale: [1.1, 1, 0.8] }); });   // (a brow, a nose, a mouth's shadow; round 4, the eyes' hollows, so a face reads at play's size)
      }
    } else if (p.k === 'handoak') {
      // an oak: but its trunk twists up into a wrist, its crown a hand, five long branches its fingers, two joints each,
      // held up and a little curled; its roots toes, knuckled, gripping the grass (anatomy). Its last leaves at the
      // fingertips and in the palm, as on an oak in late autumn: Luminati's own leaf cards (round 4: round 3's were balls)
      const tw = (R(1) - 0.5) * 0.6, tips = [];
      T(DR.BARK, () => {
        b.lathe('bark', [{ y: 0, r: 0.5 }, { y: 0.4, r: 0.38 }, { y: 1.2, r: 0.3 }, { y: 2.2, r: 0.26 }, { y: 2.9, r: 0.3 }], { segments: 9, radiusFn: (i, j, a) => 1 + 0.12 * Math.sin(a * 3 + i * 1.7), yFn: () => 0 });
        b.lathe('bark', [{ y: 0, r: 0.34 }, { y: 0.45, r: 0.52, cz: 0.08 }, { y: 0.95, r: 0.55, cz: 0.1 }, { y: 1.25, r: 0.32 }], { segments: 9, at: [0.06, 2.85, 0], scale: [1, 1, 0.55] });   // (the palm, flat)
        for (let k = 0; k < 4; k++) { const sp = (k - 1.5) * 0.26 + tw, L2 = [0.95, 1.15, 1.1, 0.85][k], x0 = (k - 1.5) * 0.24;
          const a0 = [x0, 3.95, 0.04], a1 = [x0 + Math.sin(sp) * L2, 3.95 + Math.cos(sp) * L2, 0.12], a2 = [a1[0] + Math.sin(sp * 1.2) * L2 * 0.8, a1[1] + Math.cos(sp * 1.2) * L2 * 0.75, 0.38], a3 = [a2[0] + Math.sin(sp * 1.3) * L2 * 0.55, a2[1] + L2 * 0.35, 0.72];
          limbs(b, 'bark', [a0, a1, a2, a3], 0.13, 0.05);
          for (const q of [a1, a2]) ball(b, 'bark', q, 0.13, 1);
          tips.push(a3); }
        const th = [[0.45, 3.2, 0.05], [0.95, 3.45, 0.2], [1.3, 3.9, 0.35]]; limbs(b, 'bark', th, 0.15, 0.07); ball(b, 'bark', th[1], 0.14); tips.push(th[2]);
        for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2 + R(k) * 0.6, r = 0.9 + R(k + 5) * 0.4, c = Math.cos(a), s2 = Math.sin(a);
          const t0 = [c * 0.35, 0.3, s2 * 0.35], t1 = [c * r * 0.75, 0.42, s2 * r * 0.75], t2 = [c * r, 0.02, s2 * r];
          limbs(b, 'bark', [t0, t1, t2], 0.16, 0.08); ball(b, 'bark', t1, 0.15, 0.9); }
      });
      const C = [0.1, 4.6, 0.3];
      tips.forEach((q, k) => { if (k === 0 || k === 2 || k === 4) clump([q[0], q[1] + 0.1, q[2]], C, 0.75 + 0.15 * R(k + 40), DR.LEAF); });   // (round 4's first try, a crown of them, made it a tree: the hand lost)
    } else if (p.k === 'flowers') {
      // a front garden's bed of seven tall flowers, every head turned to look at you (the camera's side), its dark middle a
      // face's: the same bed in every garden (attention; repetition)
      T([0.5, 0.42, 0.36], () => b.box('stone_brick', [2.6, 0.14, 1.0], { at: [0, 0.07, 0] }));
      for (let k = 0; k < 7; k++) { const x = -1.05 + k * 0.35, z = (k % 2 ? 0.22 : -0.2); flower(x, z, 1.05 + 0.12 * ((k * 5) % 3), 0.27, k % 3 === 1 ? [1.0, 0.9, 0.62] : [0.94, 0.92, 0.88]); }
    } else if (p.k === 'shadow') {
      // a man's shadow, long, lying across the lane away from the sun's side, with nobody standing at its feet (wrong light)
      const S = [[0, 0], [0.32, 0.1], [0.38, 1.4], [0.28, 2.6], [0.62, 3.1], [0.56, 3.6], [0.26, 3.8], [0.3, 4.3], [0, 4.6], [-0.3, 4.3], [-0.26, 3.8], [-0.56, 3.6], [-0.62, 3.1], [-0.28, 2.6], [-0.38, 1.4], [-0.32, 0.1]];
      bn.poly(dreamShade, S.map(([u, v]) => [u, 0.035, -v]), { uAxis: [1, 0, 0], vAxis: [0, 0, -1], normal: [0, 1, 0] });
    } else if (p.k === 'doorwell') {
      // Luminati's well on the green, its curb, its posts and its little thatch roof; and in the curb's side a front door,
      // shut, with a step and a knocker (one wrongness: a well with a door)
      stand(pg, f.well(0, 0, 0, { roof: 'roof_thatch', seed: 3 }));
      b.box('door', [0.7, 1.35, 0.06], { at: [0.05, 0.7, 0.9], uv: 'fit' });
      T(DR.OAKD, () => { b.box('wood_planks_dark', [0.92, 0.12, 0.14], { at: [0.05, 1.43, 0.9] }); for (const sx of [-1, 1]) b.box('wood_planks_dark', [0.1, 1.45, 0.14], { at: [0.05 + sx * 0.41, 0.72, 0.9] }); b.box('stone_brick', [1.0, 0.12, 0.4], { at: [0.05, 0.06, 1.12] }); });
      T([1.05, 0.86, 0.5], () => ball(b, 'metal', [0.28, 0.72, 0.95], 0.05));
    }
    b.pop(); bn.pop();
  }
  const mb = b.build('ember:dream:ours'), ml = bn.build('ember:dream:lit', { castShadow: false, receiveShadow: false });
  f.track(mb.geometries); f.track(ml.geometries); out.add(mb.group, ml.group);
  out.updateMatrixWorld(true);
  // every static mesh of every piece, Luminati's and ours, merged by material (the leaf cards keep theirs: they turn to the camera)
  for (const q of dreamMovers) { q.obj.getWorldPosition(q.at); q.at.y += q.r * 0.5; q.base = q.kind === 'sink' ? q.obj.position.y : q.obj.rotation.y; }
  const merged = f.mergeStatic([...frames, mb.group, ml.group], { name: 'ember:dream:static' });   // (the movers' own meshes kept out: userData.dynamic)
  out.add(merged.object);
  out.dispose = () => { dreamMovers.length = 0; merged.dispose(); for (const r of props) r.dispose(); out.traverse((o) => { if (o.isMesh && f._geometries.has(o.geometry)) { o.geometry.dispose(); f._geometries.delete(o.geometry); } }); };
  return out;
}
/** (round 6) the Lampdream's pieces that move (dreamMovers), this frame: presentation only, nothing allocated. `frustum`
 *  the camera's this frame; `hero` [x, z] or null @param {number} dt @param {number[] | null} hero @param {THREE.Frustum} frustum */
function dreamMove(dt, hero, frustum) {
  for (const q of dreamMovers) {
    _dmS.center.copy(q.at); _dmS.radius = q.r; const seen = frustum.intersectsSphere(_dmS), o = q.obj;
    if (q.kind === 'spin') o.rotation.y += dt * 0.105;                                     // (the spoon stirring: a turn a minute)
    else if (q.kind === 'lean') {
      // toward the hero, near: seven degrees over, crept at 0.035 rad a second, in the piece's own frame (its `turn`)
      let tx = 0, tz = 0;
      if (hero) { const dx = hero[0] - q.at.x, dz = hero[1] - q.at.z, d = Math.hypot(dx, dz);
        if (d < 16 && d > 0.5) { const c = Math.cos(q.turn), sn = Math.sin(q.turn), lx = dx * c - dz * sn, lz = dx * sn + dz * c; tx = 0.12 * lz / d; tz = -0.12 * lx / d; } }
      const st = 0.035 * dt; o.rotation.x += Math.max(-st, Math.min(st, tx - o.rotation.x)); o.rotation.z += Math.max(-st, Math.min(st, tz - o.rotation.z));
    } else if (!seen && q.seen) {                                                           // (just out of the frame: a step on, out of sight)
      q.n++;
      if (q.kind === 'turn') o.rotation.y = q.base + DM_TURNS[q.n % DM_TURNS.length];
      else if (q.kind === 'sink') o.position.y = q.base - Math.min(0.65, 0.1 * q.n);
    }
    q.seen = seen;
  }
}
/** the glassed pilgrims this frame: one the sim has woken (its prop gone) hidden; one the glass is cracking on (a 'choir'
 *  tell at its tile) shivering, its glass burning up toward the wake @param {string[] | null} gone @param {any[]} tells @param {number} dt */
function glassFrame(gone, tells, dt) {
  if (!glassFused.size) return;
  let kMax = 0;
  for (const [key, q] of glassFused) {
    const g = q.g; g.visible = !(gone && gone.includes(key)); if (!g.visible) continue;
    let k = -1; for (const t of tells || []) if (t.kind === 'choir' && !(t.hit > 0) && Math.abs(t.x - g.userData.at.x) < 0.7 && Math.abs(t.z - g.userData.at.z) < 0.7) { k = t.p; break; }
    if (k >= 0) { q.t += dt; kMax = Math.max(kMax, k); const s = 0.012 + 0.05 * k * k; g.position.set(g.userData.at.x + Math.sin(q.t * 61) * s, 1.0, g.userData.at.z + Math.cos(q.t * 47) * s); }
    else if (q.t) { q.t = 0; g.position.set(g.userData.at.x, 1.0, g.userData.at.z); }
  }
  if (glassClear) glassClear.emissiveIntensity = 1.15 + 1.4 * kMax * kMax;   // (the choir's glass all brightening while two crack)
}
// ── water indoors (convert.js wetGround; docs/water-indoors.md) ───────────────────────────────────────────────────────
// Shin-deep water over a floor: one sheet over every wet tile of ours (a quad each, half a unit), a hand over the floor
// (WET_SHEET), so a figure's feet go a little under it and the floor shows through, plainly under water: a clear tint,
// part its own light so it reads in a dark room. Glossy but soft (round 5: a mirror's pin-point glints read as glitter):
// the lamps' light off it broad, and under each lamp near it (convert.js wetLamps) a long soft warm streak where its
// reflection falls, toward the camera (the lamp mirrored in the water's plane, found from the camera each fragment),
// shivering with the ripples; the walls behind it (away from the camera) a cool pale reflection along their feet; a
// bright waterline where it meets a wall or dry floor. A look's scum (Vat Seven's, the garth's duckweed) drifts on it
// in patches, matt. Transparent and drawn before the rings and the warnings (their renderOrder 2), which never write its
// depth: they stay on top. One draw a look.
const WET_SHEET = 0.075, WET_LAMPS = 24;
/** each kit's water (convert.js KIT_LOOK `wet`): the sheet's colour, how much of the floor it hides and how much of its
 *  own light it carries, its ripples and gloss, its scum, a garth's sky in it, its waterline; and its channels' deep water
 *  (Luminati's: its four bands, dark to darker) */
const WET_LOOKS = {
  // the Canal Locks: canal water, a clear green-blue, the flags plain under it
  canal: { tint: '#2f7a72', alpha: 0.55, self: 0.16, rip: 0.3, rough: 0.32, scum: '#5a6a3a', scumAmt: 0, sky: '#9fb6c8', line: '#bfe0da', deep: ['#2a5450', '#234845', '#1d3d3a', '#173330'] },
  // Vat Seven: sickly yellow-green, thick, a pale scum in drifts on it, a dark ring at its edge
  sick: { tint: '#8a9a1c', alpha: 0.9, self: 0.22, rip: 0.22, rough: 0.4, scum: '#c8d050', scumAmt: 1.3, sky: '#c4d060', line: '#3a4210', rimDark: 1, deep: ['#4a5a16', '#3e4c12', '#33400f', '#28330c'] },
  // the Drowned Abbey: black-green, still, the pale stone in it; duckweed on the garth's, the sky in it
  abbey: { tint: '#235a58', alpha: 0.6, self: 0.14, rip: 0.24, rough: 0.28, scum: '#4e6a26', scumAmt: 0, skyScum: 0.55, sky: '#9fb2cc', line: '#c4d8d4', deep: ['#22403e', '#1c3735', '#172e2d', '#122625'] },
  // the Sunken Chapel: the river come in, green-brown and clear
  chapel: { tint: '#3e6a52', alpha: 0.55, self: 0.14, rip: 0.3, rough: 0.3, scum: '#5a5a30', scumAmt: 0, sky: '#a8b8c0', line: '#d0dcc8', deep: ['#262418', '#201e14', '#1a1810', '#14130c'] },
};
// (the Tidemark's sea cave, docs/strand-dungeon.md: its tide pools the sea's cold slate-green over the shingle, a pale
// line where the floor meets them; its deep the coast's sea, which coastAir sets after wetAir in skyFor)
// (v1.167, Hollin Ford's floor 1: convert.js KIT_LOOK.greenwood `wet`) the slow river spread into the glades under the
// alders: peat-dark water, brown-black, the moss showing through at its edges, a pale line where it meets the bank
WET_LOOKS.ford = { tint: '#16201e', alpha: 0.8, self: 0.1, rip: 0.3, rough: 0.26, scum: '#4e5e2a', scumAmt: 0.25, sky: '#a4b4b4', line: '#d4e4cc',   // (round 1: a green tint over the moss vanished into it: black water, a pale rim)
 deep: ['#24281a', '#1e2216', '#181c12', '#12160e'] };
WET_LOOKS.sea = { tint: '#2c5e62', alpha: 0.58, self: 0.15, rip: 0.32, rough: 0.3, scum: '#4a5a34', scumAmt: 0, sky: '#9fb4c4', line: '#d2e2e2', deep: COAST_SEA };
const wetMats = []; let wetT = 0;
function buildShallows(sh) {
  const g = new THREE.Group(); g.name = 'ember:shallows';
  const look = WET_LOOKS[sh.look] || WET_LOOKS.canal, c = sh.cells, n = c.length / 4;
  const pos = new Float32Array(n * 12), edge = new Float32Array(n * 4), wall = new Float32Array(n * 4), sky = new Float32Array(n * 4), refl = new Float32Array(n * 4), idx = new Uint32Array(n * 6);
  // (each cell: x, z, flags (bit 0 open to the sky; bits 1–4 its corners NW NE SE SW on dry floor, 5–8 against a wall),
  // and how near the wall behind it is)
  const CORN = [[-0.25, -0.25], [0.25, -0.25], [0.25, 0.25], [-0.25, 0.25]];
  for (let k = 0; k < n; k++) {
    const x = c[k * 4], z = c[k * 4 + 1], f = c[k * 4 + 2], y = game.tileMap.getHeight(x, z) + WET_SHEET;
    for (let q = 0; q < 4; q++) { pos.set([x + CORN[q][0], y, z + CORN[q][1]], k * 12 + q * 3); edge[k * 4 + q] = (f >> (q + 1)) & 1 ? 0 : 1; wall[k * 4 + q] = (f >> (q + 5)) & 1; sky[k * 4 + q] = f & 1; refl[k * 4 + q] = c[k * 4 + 3]; }
    idx.set([k * 4, k * 4 + 3, k * 4 + 1, k * 4 + 1, k * 4 + 3, k * 4 + 2], k * 6);
  }
  if (lookOn('water')) softSheet(pos, edge, wall);   // (the AAA look: its edge a curve)
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 12).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  geo.setAttribute('aEdge', new THREE.BufferAttribute(edge, 1)); geo.setAttribute('aWall', new THREE.BufferAttribute(wall, 1)); geo.setAttribute('aSky', new THREE.BufferAttribute(sky, 1)); geo.setAttribute('aRefl', new THREE.BufferAttribute(refl, 1));
  geo.setIndex(new THREE.BufferAttribute(idx, 1)); geo.computeBoundingSphere();
  const mat = new THREE.MeshStandardMaterial({ color: new THREE.Color(look.tint), roughness: look.rough, metalness: 0, transparent: true, opacity: look.alpha, depthWrite: false, fog: true });
  // the lamps: position and height over the floor, colour times strength (unused slots black)
  const L = sh.lamps || [], lp = [], lc = [];
  for (let k = 0; k < WET_LAMPS; k++) { const q = L[k]; lp.push(new THREE.Vector4(q ? q.x : 0, q ? q.z : 0, q ? q.h : 1, 0)); lc.push(q ? new THREE.Color(q.color).multiplyScalar(Math.min(1.4, 0.25 + q.i * 0.14)) : new THREE.Color(0)); }
  const u = { uWT: { value: wetT }, uRip: { value: look.rip }, uScum: { value: new THREE.Color(look.scum) }, uScumAmt: { value: look.scumAmt }, uSkyScum: { value: look.skyScum || 0 },
    uSky: { value: new THREE.Color(look.sky) }, uLine: { value: new THREE.Color(look.line) }, uSelf: { value: look.self }, uRimDark: { value: look.rimDark || 0 }, uTint: { value: new THREE.Color(look.tint) },
    uLampP: { value: lp }, uLampC: { value: lc }, uWY: { value: 1 + WET_SHEET } };
  mat.userData.u = u.uWT;
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = 'attribute float aEdge;\nattribute float aWall;\nattribute float aSky;\nattribute float aRefl;\nvarying float vEdge;\nvarying float vWall;\nvarying float vSkyW;\nvarying float vRefl;\nvarying vec2 vWP;\n'
      + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vEdge = aEdge; vWall = aWall; vSkyW = aSky; vRefl = aRefl; vWP = (modelMatrix * vec4(position, 1.0)).xz;');
    s.fragmentShader = `uniform float uWT, uRip, uScumAmt, uSkyScum, uSelf, uRimDark, uWY;
uniform vec3 uScum, uSky, uLine, uTint;
uniform vec4 uLampP[${WET_LAMPS}];
uniform vec3 uLampC[${WET_LAMPS}];
varying float vEdge, vWall, vSkyW, vRefl;
varying vec2 vWP;
` + MAGMA_NOISE + `
float wRip(vec2 p) { return mn(p * 1.9 + vec2(uWT * 0.16, uWT * 0.1)) * 0.6 + mn(p * 4.1 - vec2(uWT * 0.13, -uWT * 0.21)) * 0.4; }
float wScum() { float a = mn(vWP * 1.15 + vec2(uWT * 0.012, uWT * 0.008)) * 0.7 + mn(vWP * 3.7 - vec2(uWT * 0.01, 0.0)) * 0.3; return smoothstep(0.5, 0.66, a) * clamp(uScumAmt + vSkyW * uSkyScum, 0.0, 1.0); }
// each lamp's reflection: the lamp mirrored in the water's plane, where the line from the eye to it crosses the water; a
// long soft streak there, drawn toward the eye, shaken sideways by the ripples
vec3 wLamps() {
  vec3 acc = vec3(0.0); vec2 eye = cameraPosition.xz; float ch = cameraPosition.y - uWY;
  for (int k = 0; k < ${WET_LAMPS}; k++) {
    vec4 P = uLampP[k]; vec3 C = uLampC[k]; if (C.r + C.g + C.b < 0.001) continue;
    float t = ch / (ch + max(0.05, P.z));
    vec2 R = eye + (P.xy - eye) * t, d = vWP - R, toEye = normalize(eye - R), side = vec2(-toEye.y, toEye.x);
    float a = dot(d, toEye), b = dot(d, side) + (mn(vec2(a * 2.4 + float(k) * 7.3, uWT * 0.7)) - 0.5) * 0.24;   // (shaken along its length: round 6, a world-space shake drew a high lamp's as a zigzag)
    acc += C * exp(-b * b / 0.05) * exp(-a * a / (a > 0.0 ? 1.1 : 0.25));
  }
  return acc;
}
` + s.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
  float wsc = wScum();
  diffuseColor.rgb = mix(diffuseColor.rgb, uSky * 0.55, vSkyW * 0.35);   // (a garth's: the sky in it)
  diffuseColor.rgb = mix(diffuseColor.rgb, uScum, wsc);
  // its waterline: bright where it meets a wall or dry floor (a dark ring for a thick water, Vat Seven's)
  float men = max(clamp(1.0 - abs(vEdge - 0.45) * 3.0, 0.0, 1.0) * step(vEdge, 0.97), smoothstep(0.6, 1.0, vWall));   // (round 6: soft and wide; a hairline read as a selection outline)
  diffuseColor.rgb *= 1.0 - 0.5 * men * uRimDark;
  diffuseColor.a = max(diffuseColor.a * mix(0.2, 1.0, smoothstep(0.0, 1.0, vEdge)), max(wsc * 0.92 * vEdge, 0.4 * men));`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n  roughnessFactor = mix(roughnessFactor, 0.85, wsc);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  { float e = 0.06, h0 = wRip(vWP), hx = wRip(vWP + vec2(e, 0.0)), hz = wRip(vWP + vec2(0.0, e)), k = uRip * (1.0 - wsc);
    vec3 nw = normalize(vec3(-(hx - h0) / e * k, 1.0, -(hz - h0) / e * k));
    normal = normalize((viewMatrix * vec4(nw, 0.0)).xyz); }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  // (its own light: the tint, the lamps' streaks, the wall behind it, the waterline)
  { vec3 lamps = wLamps() * (1.0 - wsc), wallR = uSky * 0.16 * vRefl * vRefl * (0.75 + 0.5 * mn(vWP * vec2(4.0, 0.8) + uWT * 0.2));
    totalEmissiveRadiance += uTint * uSelf * (1.0 - wsc) + lamps + wallR * (1.0 - wsc) + uLine * 0.22 * men * (1.0 - uRimDark);
    diffuseColor.a = max(diffuseColor.a, clamp(dot(lamps, vec3(0.3, 0.59, 0.11)) * 0.9, 0.0, 0.85)); }`)
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n  reflectedLight.directSpecular = min(reflectedLight.directSpecular, vec3(0.4));');
  };
  mat.customProgramCacheKey = () => 'ember-shallows-2';
  const m = new THREE.Mesh(geo, mat); m.name = 'ember:shallows:' + sh.look; m.renderOrder = 1; m.castShadow = false; m.receiveShadow = true; g.add(m); wetMats.push(mat);
  g.userData.dispose = () => { const i = wetMats.indexOf(mat); if (i >= 0) wetMats.splice(i, 1); geo.dispose(); mat.dispose(); };
  return g;
}
// A channel's trim (convert.js wetGround), in two materials (round 5, the perf: four made the Locks 16 % over), the stone
// (the coping, the sluices' piers, the iron tinted dark on it) and the timber (the bridges, the gates), none of it casting
// (its shadow pass was half its draws); and the far side's reflection, one unlit sheet with its alpha in its vertices.
//   wkerb: the coping along a bank, pale, proud of the floor, its face down to the water;
//   wrail: a bridge's open side, posts, rails and its edge board;
//   wrefl: under the far side (the wall or the bank north or west of the water), its pale reflection fading out;
//   lockgate: two big oak leaves mitred across the channel, standing a metre over the floor, strapped, a walk and a rail
//     on top, a balance beam out over each bank, a winch wheel on each leaf;
//   sluice: two stone piers, a lintel, the board raised a little, its winch wheel big on the lintel.
const WET_STONE = [1.85, 1.88, 1.92], WET_IRON = [0.32, 0.31, 0.3], WET_OAK = [0.78, 0.58, 0.4], WET_OAK_DARK = [0.5, 0.37, 0.27];
function buildWetTrim(pieces) {
  const f = game.world.factory, b = f.builder(), FL = 1.0, ST = 'fen_cap', WD = 'furniture_wood', refl = [];
  const wheel = (c, R, ax) => {   // a spoked winch wheel standing upright, its face toward +z (ax) or +x
    const P = (a, r) => (ax ? [c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r, c[2]] : [c[0], c[1] + Math.sin(a) * r, c[2] + Math.cos(a) * r]);
    b.tinted(WET_IRON, () => {
      for (let k = 0; k < 14; k++) b.tube(ST, P((k / 14) * Math.PI * 2, R), P(((k + 1) / 14) * Math.PI * 2, R), 0.05, 0.05, { segments: 4 });
      for (let k = 0; k < 3; k++) { const a = (k / 3) * Math.PI; b.tube(ST, P(a, R), P(a + Math.PI, R), 0.035, 0.035, { segments: 4 }); }
      for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; b.tube(ST, P(a, R), P(a, R + 0.12), 0.03, 0.02, { segments: 3 }); }   // (its handles)
    });
  };
  for (const p of pieces) {
    if (p.k === 'wkerb') {
      const len = Math.hypot(p.x1 - p.x0, p.z1 - p.z0), cx = (p.x0 + p.x1) / 2, cz = (p.z0 + p.z1) / 2, alongX = p.n === 'z';
      const at = (o, y) => (alongX ? [cx, y, cz + p.out * o] : [cx + p.out * o, y, cz]), sz = (l, h, d) => (alongX ? [l, h, d] : [d, h, l]);
      b.tinted(WET_STONE, () => b.box(ST, sz(len, 0.18, 0.38), { at: at(0.19, FL + 0.07) }));
      b.tinted([0.62, 0.7, 0.64], () => b.box(ST, sz(len, FL - WET_WL + 0.02, 0.05), { at: at(0.02, (FL + WET_WL) / 2) }));   // (its face down to the water, wet)
      b.tinted([0.36, 0.5, 0.36], () => b.box(ST, sz(len, 0.08, 0.06), { at: at(0.03, WET_WL + 0.04) }));   // (the weed at the waterline)
    } else if (p.k === 'wrefl') {
      refl.push(p);
    } else if (p.k === 'wrail') {
      const len = Math.hypot(p.x1 - p.x0, p.z1 - p.z0), alongX = p.n === 'z', o = p.out * 0.08;
      const P = (t) => (alongX ? [Math.min(p.x0, p.x1) + t, p.z0 + o] : [p.x0 + o, Math.min(p.z0, p.z1) + t]);
      b.tinted(WET_OAK, () => {
        for (const t of [0.08, len / 2, len - 0.08]) { const [x, z] = P(t); b.box(WD, [0.13, 0.85, 0.13], { at: [x, FL + 0.42, z] }); b.box(WD, [0.15, FL - WET_WL + 0.35, 0.15], { at: [x, WET_WL - 0.3 + (FL - WET_WL + 0.35) / 2, z] }); }
        const [mx, mz] = P(len / 2); b.box(WD, alongX ? [len, 0.08, 0.1] : [0.1, 0.08, len], { at: [mx, FL + 0.82, mz] });
        b.box(WD, alongX ? [len, 0.06, 0.08] : [0.08, 0.06, len], { at: [mx, FL + 0.46, mz] });
      });
      b.tinted(WET_OAK_DARK, () => { const [mx, mz] = P(len / 2); b.box(WD, alongX ? [len, FL - WET_WL + 0.05, 0.07] : [0.07, FL - WET_WL + 0.05, len], { at: [mx, (FL + WET_WL) / 2 - 0.02, mz] }); });   // (the deck's edge board, down to the water)
    } else if (p.k === 'lockgate') {
      const ax = p.across === 'x', half = p.span / 2, top = FL + 1.0, bot = 0.05, hgt = top - bot;
      const at = (u, y, v) => (ax ? [p.x + u, y, p.z + v] : [p.x + v, y, p.z + u]);
      for (const sg of [-1, 1]) {
        const ang = sg * 0.18, lx = sg * half / 2, lz = -0.16 + Math.abs(lx) * 0.18, rot = ax ? [0, ang, 0] : [0, -ang + Math.PI / 2, 0];
        b.tinted(WET_OAK, () => b.box(WD, [half + 0.06, hgt, 0.3], { at: at(lx, bot + hgt / 2, lz), rot }));
        b.tinted(WET_OAK_DARK, () => { for (let k = 0; k < 3; k++) b.box(WD, [0.12, hgt, 0.34], { at: at(lx + (k - 1) * half * 0.33, bot + hgt / 2, lz), rot }); });   // (its uprights)
        b.tinted(WET_IRON, () => { for (const y of [FL - 0.05, FL + 0.45, FL + 0.85]) b.box(ST, [half + 0.08, 0.07, 0.34], { at: at(lx, y, lz), rot }); });
        b.tinted(WET_OAK, () => { b.box(WD, [half + 0.12, 0.07, 0.5], { at: at(lx, top + 0.04, lz), rot }); b.box(WD, [half, 0.07, 0.07], { at: at(lx, top + 0.62, lz - 0.2), rot }); for (const t of [0.1, 0.9]) b.box(WD, [0.07, 0.6, 0.07], { at: at(sg * half * t, top + 0.32, lz - 0.2), rot }); });
        // its balance beam: out over the bank beyond its end, along the channel, at a hand's height
        if (p.ends && p.ends[sg < 0 ? 0 : 1]) b.tinted(WET_OAK_DARK, () => { const e = at(sg * (half + 0.15), FL + 0.9, 0); b.box(WD, ax ? [0.34, 0.3, 2.6] : [2.6, 0.3, 0.34], { at: ax ? [e[0], e[1], e[2] + 1.1] : [e[0] + 1.1, e[1], e[2]] }); });
        wheel(at(lx, top + 0.95, lz - 0.05), 0.36, ax);
        b.tinted(WET_IRON, () => b.box(ST, [0.1, 0.6, 0.1], { at: at(lx, top + 0.42, lz - 0.05) }));   // (its stand)
      }
    } else if (p.k === 'sluice') {
      const ax = p.across === 'x', half = p.span / 2, at = (u, y) => (ax ? [p.x + u, y, p.z] : [p.x, y, p.z + u]), sz = (w, h, d) => (ax ? [w, h, d] : [d, h, w]), LT = FL + 1.15;
      b.tinted(WET_STONE, () => { for (const sg of [-1, 1]) b.box(ST, sz(0.36, LT, 0.5), { at: at(sg * (half - 0.18), LT / 2) }); b.box(ST, sz(p.span, 0.24, 0.5), { at: at(0, LT + 0.12) }); });
      b.tinted(WET_OAK, () => b.box(WD, sz(p.span - 0.7, 0.95, 0.14), { at: at(0, WET_WL + 0.38) }));
      wheel(at(0, LT + 0.82), 0.58, ax);
      b.tinted(WET_IRON, () => { const c = at(0, 0); b.box(ST, [0.12, 0.6, 0.12], { at: [c[0], LT + 0.5, c[2]] }); b.box(ST, sz(0.06, LT - WET_WL, 0.06), { at: at(0.14, (LT + WET_WL) / 2) }); });
    }
  }
  const built = b.build('ember:wet').group; built.updateMatrixWorld(true);
  const by = new Map();
  built.traverse((o) => { if (!o.isMesh || Array.isArray(o.material)) return; const geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); geo.applyMatrix4(o.matrixWorld); (by.get(o.material) || by.set(o.material, []).get(o.material)).push(geo); });
  const g = new THREE.Group(); g.name = 'ember:wet';
  for (const [m, geos] of by) {
    const keep = Object.keys(geos[0].attributes).filter((k) => geos.every((q) => q.attributes[k] && q.attributes[k].itemSize === geos[0].attributes[k].itemSize));
    for (const q of geos) for (const k of Object.keys(q.attributes)) if (!keep.includes(k)) q.deleteAttribute(k);
    for (const q of geos) for (const k of Object.keys(q.morphAttributes)) delete q.morphAttributes[k];
    const merged = geos.length > 1 ? mergeGeometries(geos) : geos[0]; for (const q of geos) if (q !== merged) q.dispose(); if (!merged) continue;
    const mesh = new THREE.Mesh(merged, m); mesh.castShadow = false; mesh.receiveShadow = true; g.add(mesh);
  }
  built.traverse((q) => { if (q.isMesh) q.geometry.dispose(); });
  // the far side's reflection: a strip on the water under it, the stone's pale colour fading out toward the camera
  let rmat = null;
  if (refl.length) {
    const pos = [], col = [], idx = [];
    for (const p of refl) {
      const along = p.n === 'z', a0 = along ? p.x0 : p.z0, a1 = along ? p.x1 : p.z1, c = along ? p.z0 : p.x0, w = 1.1, y = WET_WL + 0.06, base = pos.length / 3;
      const P = (a, o) => (along ? [a, y, c + o] : [c + o, y, a]);
      for (const [a, o, al] of [[a0, 0, 0.6], [a1, 0, 0.6], [a1, w, 0], [a0, w, 0]]) { pos.push(...P(a, o)); col.push(0.2, 0.26, 0.28, al); }   // (round 6: at 0.7 of the stone's pale it bloomed into a light tube)
      idx.push(base, base + 2, base + 1, base, base + 3, base + 2);
    }
    const rgeo = new THREE.BufferGeometry(); rgeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); rgeo.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); rgeo.setIndex(idx);
    rmat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: true });
    const rm = new THREE.Mesh(rgeo, rmat); rm.renderOrder = 11; rm.name = 'ember:wet:reflection'; g.add(rm);   // (over Luminati's water, its RENDER_ORDER.WATER 10)
  }
  g.userData.dispose = () => { g.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); rmat?.dispose(); };
  return g;
}
/** a wet kit's deep water (its channels: Luminati's water over the sunk tiles): its look's bands, still, no glint or foam */
function wetAir(kind) {
  const W = game?.world, u = W?.water?.uniforms, look = WET_LOOKS[kind]; if (!u || !look) return;
  if (W.waterBase) Object.assign(W.waterBase, { glint: 0, brightness: 1.25 }); else W.waterBase = { glint: 0, brightness: 1.25 };
  ['uC0', 'uC1', 'uC2', 'uC3'].forEach((k, i) => u[k]?.value.set(look.deep[i]));
  u.uCrest?.value.set(look.deep[0]); u.uFoam?.value.set(look.deep[1]);
  if (u.uFoamAmount) u.uFoamAmount.value = 0; if (u.uShallowOpacity) u.uShallowOpacity.value = 0.97; if (u.uOpacity) u.uOpacity.value = 0.97; if (u.uSaturation) u.uSaturation.value = 0.8;
}
/** our art of a level gone for good: its cards (and their sheets' textures, which Sprite3D's dispose leaves: a texture a
 * card leaked every load, 199 → 288 over four trips), its arches and its kit models */
function dropEnv(list, made) {
  for (const s of list) {
    game.engine.scene.remove(s); s.dispose?.(); s.userData?.sheet?.dispose?.(); s.userData?.dispose?.();   // (dispose: the magma's, its program's clock let go)
    // a prop's sheet (standOurs) shared by every piece of its kind on the floor: let go with the last of them
    const os = s.userData?.ourSheet; if (os) os.refs--;
  }
  for (const g of made.values()) g.traverse((o) => { if (o.isMesh) o.geometry.dispose(); });
}
/** the props' sheets no sprite stands on any more, let go (after a level's props are placed again, so a chest opened
 * doesn't upload them all afresh) */
function sweepSheets() {
  for (const [c, sh] of ourSheets) if (sh.refs <= 0) { sh.texture.dispose(); ourSheets.delete(c); }
}
/** Rookstead's great oak (v1.167, world doc §3.8: the great oak where another town has its well; convert.js `greatoak`):
 * Luminati's own broadleaf, as the wood round it is drawn, but old and huge: a trunk two and a half tiles across (inside the sim's wall: buildkit.js greatoak's footing), twice the wood's height (the sim walls it
 * there, town.json greenwood_greatoak_1's footprint), its bark mossed, a broad low dome of leaf cards over the square.
 * Not our kit's model (buildkit.js greatoak, the bake's card and footprint): its smooth crown read as clay beside the
 * wood's leaf cards. The crown is kept within the square's frame so the service doors behind it stay half in view
 * (docs/level-design-rules.md §1.1: tools/capture/visibility.mjs greenwood-town). p: { x, z, h, seed } */
const GREAT_OAK = { leaves: 'leaves', tint: [0.84, 0.95, 0.78], clusters: [30, 36], crown: 0.21, flat: 1.0, trunk: 0.06, card: 2.2, bark: 'wood_mossbark', inner: 0.42 };   // (round 3, from the game's 30° camera: a crown broad and high hid the shop's door behind it, broad and low the forge's in front of that; a tall trunk, its crown above a man's head out to the forge and narrower than the line to the shop)
function buildGreatOak(p) {
  const f = game.world.factory, rng = f.rng('greatoak', p.x, p.z, p.seed), y = game.tileMap.getHeight(p.x, p.z);
  const { group } = buildBroadleaf(f, rng, 'greatoak', p.h, p.x, y, p.z, rng.range(0, Math.PI * 2), {}, GREAT_OAK);
  group.name = 'ember:greatoak'; group.userData.dispose = () => { for (const g of group.userData.geometries || []) g.dispose(); };
  return group;
}
async function placeEnv(list, region) {
  dropEnv(envSprites, KIT_MADE); ringPieces.length = 0; cornice = null; glassFused.clear();
  envSprites = []; KIT_MADE = new Map(); cityStats = null; citySmoke = null;
  if (!list?.length) { sweepSheets(); return; }
  const sets = region === 'solmere' ? ['env'] : ['env', `town-${region || 'vale'}`], mine = levelId;   // (Solmere: no cards, its pieces merged: buildCity)
  const all = await Promise.all(sets.map((n) => json(`${ASSETS}env/${n}.json`)));
  if (mine !== levelId) return;                               // (another level asked for meanwhile: not this art in it)
  const at = (id) => { for (let i = 0; i < sets.length; i++) { const m = all[i]?.sprites?.[id]; if (m) return [sets[i], m]; } return null; };
  for (const p of list) {
    if (p.canvas) { standOurs(p); continue; }
    if (DEEP && p.deeptrim) { const g = buildTrim(game, p.deeptrim.pieces); game.engine.scene.add(g); envSprites.push(g); continue; }
    if (DEEP && p.deep) { const g = buildDeep(game, p.deep); game.engine.scene.add(g); envSprites.push(g); continue; }
    if (p.arch) { const g = buildArch(p.arch); game.engine.scene.add(g); envSprites.push(g); continue; }
    if (p.tavern) {
      // (H2: a batch may carry pass pieces, `pass: true`, built as the pass builds them: the Heights' stair foot on its land)
      // (H3: and the Soulcracks' glass, `glass: true`: the splits on the Heights' land, convert.js cracksLand)
      const pp = p.tavern.pieces.filter((q) => q.pass), gp = p.tavern.pieces.filter((q) => q.glass), rp = p.tavern.pieces.filter((q) => q.rune), rest = pp.length || gp.length || rp.length ? p.tavern.pieces.filter((q) => !q.pass && !q.glass && !q.rune) : p.tavern.pieces;
      if (pp.length) { const g2 = buildPass(pp); game.engine.scene.add(g2); envSprites.push(g2); }
      if (rp.length) { const g4 = buildRune(rp); game.engine.scene.add(g4); envSprites.push(g4); }   // (T6: the Throne's pieces, `rune`)
      if (gp.length) { const g3 = buildGlass(gp); game.engine.scene.add(g3); envSprites.push(g3); }
      if (rest.length) { const g = buildTavern(rest, !!p.tavern.ice); game.engine.scene.add(g); envSprites.push(g); }   // (H4: a frozen floor's, ice)
      continue;
    }
    if (p.fleet) { const g = buildTavern(p.fleet.pieces.map((q) => (q.k === 'fleethull' ? { ...q, lit: p.fleet.lit } : q))); game.engine.scene.add(g); envSprites.push(g); continue; }   // (the Seventh Tower's drowned fleet, its lanterns lit or out: hybrid.js)
    if (p.seaMask) { seaMask = p.seaMask; if (seaLv) seaAir(seaLv, seaRegion, true); continue; }
    if (p.massif) { const g = massifs(p.massif, game.tileMap); game.engine.scene.add(g); envSprites.push(g); continue; }   // (the AAA look's `land`: look/massif.js)
    if (p.magma) { const g = buildMagma(p.magma.cells); game.engine.scene.add(g); envSprites.push(g); continue; }
    if (p.pass) { const g = buildPass(p.pass.pieces); game.engine.scene.add(g); envSprites.push(g); continue; }
    if (p.glass) { const g = buildGlass(p.glass.pieces); game.engine.scene.add(g); envSprites.push(g); continue; }
    if (p.dream) {   // (a PROTOTYPE: the Lampdream's Stillhome, docs/dream-region-proposal.md; round 4: the set-piece kit's broken wall and cart)
      await loadSetPieceKit(); if (mine !== levelId) return;
      const g = buildDream(p.dream.pieces); game.engine.scene.add(g); envSprites.push(g); continue;
    }
    if (p.rune) { const g = buildRune(p.rune.pieces); game.engine.scene.add(g); envSprites.push(g); continue; }   // (T6: the Ember Throne's runeplate)   // (H3: the Soulcracks' glass)   // (the pass's ledges and the Praetory's frost: docs/pass-dungeon.md)
    if (p.shallows) { const g = buildShallows(p.shallows); game.engine.scene.add(g); envSprites.push(g); continue; }
    if (p.wet) { const g = buildWetTrim(p.wet.pieces); game.engine.scene.add(g); envSprites.push(g); continue; }
    if (p.greatlamp) { const g = buildTavern([{ k: 'greatlamp', ...p.greatlamp }]); if (p.greatlamp.lit === false) g.userData.lampOut = { x: p.greatlamp.x, z: p.greatlamp.z }; game.engine.scene.add(g); envSprites.push(g); continue; }   // (G5: the Root Vault's great tithe-lamp, lit or broken: hybrid.js)
    if (p.city) { const g = buildCity(p.city.pieces); game.engine.scene.add(g); envSprites.push(g); continue; }   // (Solmere's buildings, by cell: docs/solmere-plan.md C2)
    if (p.greatoak) { const g = buildGreatOak(p.greatoak); game.engine.scene.add(g); envSprites.push(g); continue; }   // (v1.167: Rookstead's)
    const kit = KIT.get(p.id);
    if (kit && (LANDMARKS === 'all' || (LANDMARKS === 'chosen' && !p.card) || (LANDMARKS === 'doors' && DOORS.has(p.id)))) {
      // (on the ground round it, not the tile under its middle: the chapel stands in water the converter laid under it)
      // (here: on the ground under its middle alone: a boat moored off a jetty, its deck within three units, sat on the sea floor)
      const H = (dx, dz) => { const tm = game.tileMap, t = lookOn('water') ? tm.tileAt(Math.floor(p.x + dx), Math.floor(p.z + dz)) : null; return t && !t.stairs && t.type.soft ? t.h : tm.getHeight(p.x + dx, p.z + dz); }, y = p.y ?? (p.here ? H(0, 0) : Math.max(H(0, 0), H(0, 3), H(0, -3), H(3, 0), H(-3, 0)));   // (y: set outright, a piece past the level's edge: the Grace on the sea)
      const g = kitPiece(kit, p.x, y, p.z);
      if (p.ring) { g.userData.ring = p.ring; g.visible = false; ringPieces.push(g); }   // (a region boss's set piece: shown in its window, frame's ringOn)
      game.engine.scene.add(g); envSprites.push(g); continue;
    }
    const f = at(p.id); if (!f) continue;
    const [set, m] = f, img = await image(`${ASSETS}env/${set}.alb.png?v=${all[sets.indexOf(set)]._v}`).catch(() => null);
    if (!img || mine !== levelId) return;
    const c = document.createElement('canvas'); c.width = m.w; c.height = m.h;
    const g = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d')); g.drawImage(img, m.x, m.y, m.w, m.h, 0, 0, m.w, m.h);
    const tex = new THREE.CanvasTexture(c); tex.magFilter = tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false; tex.colorSpace = THREE.SRGBColorSpace;
    const sheet = { texture: tex, frameWidth: m.w, frameHeight: m.h, columns: 1, rows: 1, pixelsPerUnit: NATIVE_PER_UNIT, anchor: [m.ax / m.w, 0],
      animations: { idle_down: { frames: [{ col: 0, row: 0 }], fps: 1, loop: false } }, name: `ember-env:${p.id}`, dispose() { tex.dispose(); } };
    const s = new Sprite3D(sheet, { ...SPRITE_OPTS, castShadow: false, blobShadow: false });
    s.name = `ember:${set}:${p.id}`; s.userData.sheet = sheet;
    if (WIND && /^wheat_/.test(p.id)) windCard(s);   // (the AAA look's `land`)
    standAt(s, p.x, p.z, m.h - m.ay, NATIVE_PER_UNIT);
    game.engine.scene.add(s); envSprites.push(s);
    s.update(0, game.engine.camera);
  }
  sweepSheets();   // (the perf pass, v1.146)
}

// ── the Vale's light outdoors (port step 5; the owner's standing direction: keep the game's dusky, gloomy tones) ─────
// Luminati's 24 hours graded toward Emberlit's looks (render/daylight.js LOOKS): its colours greyer, the sun and the
// fill softer, the nights darker, the air a little thicker. Emberlit's day is a grey ambient under a mild sun, and its
// night near 45 % of its day; Luminati's were a bright blue noon and a bright blue night. The other regions keep
// Luminati's palette (and the Reach's and the Heights' their climates') until the Vale is right (the owner, 2026-11-01).
const grey = (hex, k) => { const c = new THREE.Color(hex), l = c.r * 0.299 + c.g * 0.587 + c.b * 0.114; c.r += (l - c.r) * k; c.g += (l - c.g) * k; c.b += (l - c.b) * k; return '#' + c.getHexString(); };
const dim = (hex, k) => { const c = new THREE.Color(hex); c.multiplyScalar(k); return '#' + c.getHexString(); };
const DUSKY = DEFAULT_KEYFRAMES.map((f) => {
  const night = f.night ?? 0;
  // (darker, not whiter: greying the horizon also greyed the fog, and the Vale went milky)
  return { ...f, top: dim(grey(f.top, 0.3), 0.8), horizon: dim(grey(f.horizon, 0.3), 0.6), bottom: dim(grey(f.bottom, 0.3), 0.75), sun: grey(f.sun, 0.3), hemiSky: grey(f.hemiSky, 0.45), hemiGround: grey(f.hemiGround, 0.3),
    // (dusk lifted, the nights only a little dimmer: graded harder, Luminati's dusk and night sat far darker than Emberlit's, whose
    // dusk is the game's old fixed look and whose night is 0.8 of it)
    sunI: f.sunI * 0.72, hemiI: f.hemiI * (0.86 - 0.08 * night) * (f.t >= 18 && f.t <= 20.5 ? 1.4 : 1), exp: f.exp * 0.97, fog: f.fog * (0.5 + 0.3 * night) };   // (the far ground under a veil of the horizon's colour: thin by day, as Emberlit's day is clear)   // (the far ground under a veil of the horizon's colour: thinner)
});
// and the picture graded as Emberlit's is: Luminati's game grades it a saturated 1.3 under a light vignette; Emberlit's
// Vale is olive grass and grey stone under a heavy one (daylight.js vig 0.85)
// By day greyer and dimmer (Emberlit's day is a grey ambient: daylight.js LOOKS.day), by night as night is
const VALE_GRADE = { saturation: 0.92, exposure: 0.9, contrast: 1.06, vignette: 0.78 };
let graded = false, gradedReach = false, gradedHeights = false;
/** the level shown was a season's or a climate's (not arid) whose keyframes Luminati made from its base (load() leaves them) */
let skySeasonal = false;
const HEIGHTS_NIGHT_SAT = 0.58;
// (H6) the Heights' land: Luminati's winter sky, its night and its dusk a saturated blue and violet on the snow (0.82 and
// 0.73 at night and dusk against the day's 0.43): each keyframe's light taken toward grey by its share of night, so the
// moon on the snow reads grey-blue. The season loads its keyframes itself, after the level: cooled as they come
let heightsKF = /** @type {any} */ (null);
function heightsSky() {
  const L = game?.lighting; if (!L || !L.keyframes || L.keyframes === heightsKF) return;
  const cool = (f) => { const n = Math.max(f.night ?? 0, f.t >= 16.8 && f.t <= 20.5 ? 0.85 : 0); if (n <= 0) return f;   // (and the dusk's violet)
    return { ...f, hemiSky: grey(f.hemiSky, 0.7 * n), hemiGround: grey(f.hemiGround, 0.5 * n), sun: grey(f.sun, 0.6 * n), top: grey(f.top, 0.4 * n), horizon: grey(f.horizon, 0.45 * n), bottom: grey(f.bottom, 0.45 * n) }; };
  L.setKeyframes(L.keyframes.map(cool)); heightsKF = L.keyframes;
}   // (gradeByHour: the Heights' land at night, its grade's saturation that share of the day's)
// (after the final critic, docs/art-final-fixes.md "After the critic: the nights graded") the Fens', the Tidemark's and the
// Greenwood's land and towns kept Luminati's own dusk and night: a magenta dusk ((57,35,57) at Saltmere's gate, (70,38,73)
// over the Tidemark's sea) and a saturated navy night (0.90–0.93; the Tidemark's (10,28,88)), beside the Vale's golden hour
// and the Heights' grey-blue moon. Each keeps Luminati's day; its dusk keyframes (the window heightsSky cools) taken off
// violet toward its own air, its night's sky fill and moon toward its own grey, and its grade's saturation down by night as
// the Heights' is. The Fens wet and green-grey, the Tidemark sea-grey, the Greenwood's own mossy gloom.
//   dusk: the sky's fill, the ground's bounce, the low sun and the far sky (horizon, bottom) mixed toward these (dk: that
//   much harder: the Tidemark's sea took the sky's rose);
//   night: the fill, the moon and the far sky (top, horizon, bottom) toward these; sat: the grade's saturation at night,
//   a share of the day's (the land's, the town's: a town's lamps hold their own colour); lift: its exposure at night (the
//   land's, the town's: the Greenwood's land crushed 13–15 % of the frame under luma 12);
//   shade: the split toning's shadows outside the day. Most of the navy was there, not in the sky: Luminati's game grade
//   adds (-0.04, 0.05, 0.15) to every near-black after the saturation, and at night nearly all of the land is near black;
//   day: the Fens' by day, the grade's exposure (the land's, the town's) and saturation (a share), full
//   from 8 to 15.5 and gone by 6.5 and 17.5 (dayShare). The Fens critic set the land a tenth darker than the Vale, grey water
//   and wet timber (docs/fens-critic-pass.md); on Luminati's raw day it measured 119 at Saltmere's gate against the Vale's 75.
//   The Tidemark's and the Greenwood's the same way (docs/art-final-fixes.md "After the critic: the days"): 137 at
//   Tollhaven's gate and 101 at Rookstead's on the raw day; their exposure down, their colour kept (sat 1: no critic of
//   theirs set a day brightness; the Greenwood's day palette was the final critic's best). The Tidemark left a few steps
//   over the Vale, its sea-light and pale sand
const LAND_NIGHTS = {
  fens: { dusk: { sky: '#6c7a6e', ground: '#5a5440', sun: '#eab47c', far: '#7e8a7c' }, night: { sky: '#4c5e56', ground: '#1c2220', moon: '#a6b8ac', far: '#22302c' }, sat: [0.74, 0.66],
    lift: [1.25, 1.2], shade: [0.02, 0.04, 0.035], day: { exposure: [0.5, 0.64], sat: 0.75 } },
  tidemark: { dusk: { sky: '#6a788a', ground: '#5a4e46', sun: '#f0ac7c', far: '#808a96' }, night: { sky: '#4a586c', ground: '#1c2026', moon: '#a8b6c8', far: '#202a36' }, sat: [0.66, 0.66],
    lift: [1.2, 1.2], shade: [0.015, 0.035, 0.055], dk: 1.6, day: { exposure: [0.56, 0.68], sat: 1 } },
  greenwood: { dusk: { sky: '#646e58', ground: '#5c4632', sun: '#e8a262', far: '#727462' }, night: { sky: '#44523e', ground: '#1c201a', moon: '#a2b09c', far: '#1e2820' }, sat: [0.82, 0.62],
    lift: [1.45, 1.15], shade: [0.02, 0.035, 0.02], day: { exposure: [0.7, 0.66], sat: 1 } },
  // (docs/solmere-plan.md C2) Solmere: the empire's pale stone in a dry, dusty gold by day and a long amber dusk off the
  // Mere; its night a smoky blue-grey, the braziers in the ruins and the lit windows its light (convert.js city). Its day
  // taken down a little: the pale flags and walls read near white under Luminati's raw noon
  solmere: { dusk: { sky: '#7a7468', ground: '#6a5a48', sun: '#e8b07a', far: '#8c8478' }, night: { sky: '#4c5262', ground: '#22201e', moon: '#aab2c0', far: '#262a36' }, sat: [0.7, 0.7],
    lift: [1.3, 1.3], shade: [0.02, 0.03, 0.05], dk: 1.6, day: { exposure: [0.62, 0.62], sat: 1.15 },   // (dk: the pale stone took Luminati's dusk to brick red; pulled toward the dust)   // (round 2: the day's saturation 1.15, 0.85 before, and its exposure a step down, 0.66: the warm fill, `noon`, carries the colour)
    // (C5, the C2 sheet's dawn: Luminati's pink dawn on the pale flags read the most magenta of every town's dawn, 25 against
    // their 9–20 (the shot's mean of (R + B) / 2 − G), and its brightest: its dawn too pulled toward the dust and a warm sun)
    dawn: { sky: '#8c8478', ground: '#6a5a48', sun: '#f2c28a', far: '#a4988a', top: '#8a8a90' },
    // (the critic's round 2, docs/art-critic-pass-solmere.md: by day the pale stone took Luminati's blue sky fill and its
    // blue-white haze, and with the day's saturation taken down read a milky grey beside the towns' warm squares: the
    // shots' mean saturation 0.15–0.27 against the towns' 0.28–0.46, a fifth brighter. Its day's fill, bounce, sun and far
    // sky pulled toward the dust and the honey of old stone (`noon`: by the day's share, dayShare), the haze thinned)
    noon: { sky: '#d2c2a0', ground: '#8a6c4a', sun: '#ffe6bc', far: '#d6c8a8', k: [0.4, 0.4, 0.3, 0.35], fog: 0.72 } },
};
const LAND_KF = {};   // (made at a region's first visit: mixHex is defined below)
const landKF = (r) => (LAND_KF[r] ||= DEFAULT_KEYFRAMES.map((f) => {
  const R = LAND_NIGHTS[r];
  const n = f.night ?? 0, d = f.t >= 16.8 && f.t <= 20.5 ? (1 - 0.5 * n) * (R.dk || 1) : 0;   // (the dusk's share: the blue hour more night's than dusk's; dk: a region's dusk pulled harder)
  const w = R.dawn && f.t > 5 && f.t < 7.5 ? 1 - Math.abs(f.t - 6.3) / 1.2 : 0;   // (a land's own dawn: the pink dawn whole, pre-dawn and sunrise in part)
  const dn = R.noon ? dayShare(f.t) : 0;   // (a land's own day: Solmere's, round 2)
  if (n <= 0 && d <= 0 && w <= 0 && dn <= 0) return f;
  const g = { ...f };
  if (dn > 0) { const D = R.noon, [ks, kg, ku, kf] = D.k; Object.assign(g, { hemiSky: mixHex(g.hemiSky, D.sky, ks * dn), hemiGround: mixHex(g.hemiGround, D.ground, kg * dn), sun: mixHex(g.sun, D.sun, ku * dn),
    horizon: mixHex(g.horizon, D.far, kf * dn), bottom: mixHex(g.bottom, D.far, kf * dn), fog: g.fog * (1 - (1 - D.fog) * dn) }); }
  if (w > 0) { const D = R.dawn; Object.assign(g, { hemiSky: mixHex(g.hemiSky, D.sky, 0.7 * w), hemiGround: mixHex(g.hemiGround, D.ground, 0.6 * w), sun: mixHex(g.sun, D.sun, 0.55 * w),
    horizon: mixHex(g.horizon, D.far, 0.5 * w), bottom: mixHex(g.bottom, D.far, 0.55 * w), top: mixHex(g.top, D.top, 0.4 * w) }); }
  const k = (v) => Math.min(0.9, v * d);
  if (d > 0) Object.assign(g, { hemiSky: mixHex(g.hemiSky, R.dusk.sky, k(0.6)), hemiGround: mixHex(g.hemiGround, R.dusk.ground, k(0.55)), sun: mixHex(g.sun, R.dusk.sun, k(0.45)),
    horizon: mixHex(g.horizon, R.dusk.far, k(0.35)), bottom: mixHex(g.bottom, R.dusk.far, k(0.55)) });
  if (n > 0) Object.assign(g, { hemiSky: mixHex(g.hemiSky, R.night.sky, 0.72 * n), hemiGround: mixHex(g.hemiGround, R.night.ground, 0.6 * n), sun: mixHex(g.sun, R.night.moon, 0.65 * n),
    top: mixHex(g.top, R.night.far, 0.45 * n), horizon: mixHex(g.horizon, R.night.far, 0.5 * n), bottom: mixHex(g.bottom, R.night.far, 0.5 * n) });
  return g;
}));
let gradedLand = /** @type {any} */ (null), landDay = { exposure: 1, sat: 1 }, landNight = { sat: 1, lift: 1 };
const landShade = [0, 0, 0];   // (the grade's shadows tint on the land: its own array, gradeOwn's left as it was for the next level)
const dayShare = (t) => (t <= 6.5 || t >= 17.5 ? 0 : t < 8 ? (t - 6.5) / 1.5 : t > 15.5 ? (17.5 - t) / 2 : 1);
function gradeByHour() {
  if (dreamOn) globalUniforms.uWindStrength.value = 0;   // (the Lampdream: no wind, nothing stirs; a prototype)
  const G = game?.postfx?.settings?.grade, n = game?.lighting?.state?.night ?? 1;
  if (gradedLand && G) {
    const d = dayShare(game.lighting.timeOfDay ?? 12);
    G.saturation = (gradeOwn?.saturation ?? 1) * (1 - (1 - landNight.sat) * n) * (1 - (1 - landDay.sat) * d);
    G.exposure = (gradeOwn?.exposure ?? 1) * (1 - (1 - landDay.exposure) * d) * (1 + (landNight.lift - 1) * n);
    const T = gradeOwn?.shadowsTint || landShade, S = gradedLand.shade;
    for (let i = 0; i < 3; i++) landShade[i] = T[i] + (S[i] - T[i]) * (1 - d);
    G.shadowsTint = landShade; return;
  }
  // (the Reach: its own grade held, the exposure the game's brightness by the hour: hybrid.js REACH_BRIGHT)
  if (gradedReach && G) { G.exposure = (gradeOwn?.exposure ?? 1) * bright * brightHour; return; }
  // (H6, the Heights' art pass: out on the Heights' snow the dusk and the night went a saturated violet and blue, 0.67 and
  // 0.82 against the day's 0.38: the moon on snow is grey-blue. Its saturation taken down as the day goes, to 0.58 of it by night)
  if (gradedHeights && G) { G.saturation = (gradeOwn?.saturation ?? 1) * (1 - (1 - HEIGHTS_NIGHT_SAT) * n); return; }   // (n: Luminati's night, 1 at night)
  if (!graded || !G) return;
  G.saturation = 0.74 + 0.18 * n; G.exposure = (0.84 + 0.06 * n) * bright * brightHour;
}
// brightness on top of the hour's grade, a post-tone-map multiply:
//   · brightHour: the game's, each frame (hybrid.js BRIGHT: the Vale's day, dusk and night as the owner set them; the
//     Reach's, REACH_BRIGHT, on its own grade);
//   · bright: a further one from settings({ bright }), for tuning by captures (tools/capture/rig.mjs "bright").
let bright = 1, brightHour = 1;

// The figures' own light, against the light they stand in. Emberlit's figures read in their full colours at every hour
// (their emissive alpha: a steady glow). Luminati's are lit only by the sky and the lamps, so at dusk and by night the
// townsfolk went to dark silhouettes (the owner, 2026-11-02, from the phone). The glow fills the gap between the
// light here (the hemisphere's and the sun's, by luminance) and a lit figure's FIG_LIT, from SPRITE_OPTS's 0.2 to at
// most FIG_MAX. By day the sky alone is over FIG_LIT, so the glow stays 0.2.
let FIG_LIT = 1.6, FIG_MAX = 1, figGlow = SPRITE_OPTS.emissiveIntensity, figLit = 0;
const lumOf = (c) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
function figureGlow() {
  const L = game?.lighting, h = L?.hemi, sun = L?.sun;
  figLit = (h ? lumOf(h.color) * h.intensity : 0) + (sun ? lumOf(sun.color) * sun.intensity * 0.5 : 0);
  return Math.round(Math.min(FIG_MAX, Math.max(SPRITE_OPTS.emissiveIntensity, FIG_LIT - figLit)) * 100) / 100;
}
let gradeOwn = null;
let skyShown = 'default';
function skyFor(lv, region) {
  const L = game?.lighting; if (!L) return;
  const env = lv.environment || {}, G = game.postfx?.settings?.grade, ash = region === 'reach' && !env.interior;
  skySeasonal = !!(env.season || (env.climate && env.climate !== 'arid'));
  if (G) { if (!gradeOwn) gradeOwn = { ...G }; Object.assign(G, gradeOwn, env.pass ? PASS_GRADE : env.dream ? DREAM_GRADE : region === 'vale' ? VALE_GRADE : ash ? REACH_GRADE : {}); gradeKeep = { sharpen: G.sharpen, grain: G.grain, chromaticAberration: G.chromaticAberration }; applyGrade(); }
  const Bl = game.postfx?.settings?.bloom, Df = game.postfx?.settings?.dof;
  if (Bl) { bloomOwn ||= { ...Bl }; Object.assign(Bl, bloomOwn, env.dream ? DREAM_BLOOM : LIGHT_BLOOM); }
  if (Df) { tiltOwn ??= Df.tiltShift; Df.tiltShift = env.dream ? DREAM_TILT : tiltOwn; }
  // (round 6: the grade's saturation is Luminati's weather's, set again from its tuning every frame (Weather.update): the
  // dream's never stuck, and the drained land was only ever our lawn's own colour. The dream's through the tuning; every
  // other level's as it was)
  const WT = game.weather?.tuning; if (WT && env.dream) { satOwn ??= WT.gradeSaturation; WT.gradeSaturation = DREAM_GRADE.saturation; } else if (WT && satOwn !== null) { WT.gradeSaturation = satOwn; satOwn = null; }   // (another land's untouched unless the dream changed it)
  graded = region === 'vale' && !env.interior; gradedReach = ash; gradedHeights = region === 'heights' && !env.interior && !env.pass;
  const land = !env.interior && env.border === 'forest' && !env.climate && !env.season && LAND_NIGHTS[region] ? region : null;   // (the land and the towns, never a dungeon: theirs are border 'none')
  gradedLand = land ? LAND_NIGHTS[land] : null;
  const D = gradedLand?.day, t = env.godRays ? 1 : 0;   // (godRays: on in a town alone, convert.js outdoor)
  landDay = D ? { exposure: D.exposure[t], sat: D.sat } : { exposure: 1, sat: 1 }; landNight = gradedLand ? { sat: gradedLand.sat[t], lift: gradedLand.lift[t] } : { sat: 1, lift: 1 };
  // (the Reach: the arid climate's sky graded to ash; any other arid level, the Bowl, its own again)
  if (env.climate === 'arid' && !env.interior) { const want = ash ? 'ash' : 'arid'; if (skyShown !== want) { L.setKeyframes(ash ? ASH_KEYFRAMES : ARID_KEYFRAMES); skyShown = want; } }
  if (ash) reachAir();
  if (region === 'vale' && !env.interior && !env.harbour && !env.wet && !env.coast) valeAir();   // (the final pass)
  if (!env.interior && !env.harbour && !env.wet && !env.coast) lookWater(game.world, region);   // (the AAA look's water)
  if (env.harbour) harbourAir();
  if (env.wet) wetAir(env.wet);
  if (env.coast) coastAir();   // (after the wet's: a sea cave's floor is both, and the sea round it is the coast's)
  lookOuter(game.world, game.tileMap);                         // (the AAA look's ground: the land round the level in it too)
  seaAir(lv, region);
  if (env.pass) { L.setKeyframes(PASS_KEYFRAMES); skyShown = 'pass'; return; }   // (the pass's cold high light, its sun's colour and the air: docs/pass-dungeon.md)
  dreamOn = !!env.dream;
  if (env.dream) { if (skyShown !== 'dream') { L.setKeyframes(DREAM_KEYFRAMES); skyShown = 'dream'; } return; }   // (the Lampdream's lamp-glass sky: a prototype)
  if (env.greenwood) { greenwoodAir(); if (skyShown !== 'greenwood') { L.setKeyframes(WOOD_KEYFRAMES); skyShown = 'greenwood'; } return; }   // (the greenwood: its own gloom, docs/greenwood-dungeon.md)
  // (the critic's re-score, 2026-12-02, "Light carried over": underground the keyframes were whatever the level before had
  // left, the Greenwood's gloom darkening the next inn or barrow by a fifth. A room's light is the level's alone now:
  // Luminati's own, as a dungeon opened on a fresh page has always had it, the art passes' look; the ambient's ours)
  if (env.interior && !env.climate && !env.season) { L.setKeyframes(DEFAULT_KEYFRAMES); skyShown = 'default'; return; }
  if (env.interior || env.climate || env.season) return;                 // (a climate's sky its own: Luminati's, from a base we keep plain: load())
  const want = region === 'vale' ? 'dusky' : land || 'default';
  L.setKeyframes(want === 'dusky' ? DUSKY : land ? landKF(land) : DEFAULT_KEYFRAMES); skyShown = want;   // (each outdoor level: a climate before may have set its own)
}

// ── the Cinder Reach's air (docs/art-critic-pass-reach.md) ──────────────────────────────────────────────────────────
// Luminati's arid sky is a dry range's: a hazy blue noon, a molten golden hour, violet shade. The Reach is soot over slag
// (world doc §3.3): its sky greyed toward ash and its horizon a dirty ochre, the sun a little weaker and whiter, the
// ground's bounce dark, the air a little thicker; at dusk the sun warm but not molten, the shade grey not violet (the
// critic's round 1: the dusk frame went deep red and the tailings read purple). The picture a little less saturated.
const mixHex = (a, b, k) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), k).getHexString();
// (round 2: at dusk the frame was still red, the sun's '#ff7040' through a red haze: the sun toward a smoky amber and
// the haze grey; by night the arid sky's saturated blue fill read as a moonlit sea: toward slate, the moon greyer. Round
// 3: the air thinner, 1.25 → 1.1 of the arid fog: the top of a day frame had gone milky)
const ASH_KEYFRAMES = ARID_KEYFRAMES.map((f) => {
  const night = f.night ?? 0, dusk = f.t >= 16.5 && f.t <= 19.5 ? 1 : 0;
  return { ...f,
    top: dim(mixHex(f.top, '#6c6a70', 0.45 * (1 - night)), 0.85), horizon: mixHex(grey(f.horizon, dusk ? 0.6 : 0.45), '#9a8a74', 0.35 * (1 - night)), bottom: dim(grey(f.bottom, 0.55), 0.8),
    sun: dusk ? mixHex(grey(f.sun, 0.35), '#e0a878', 0.45) : grey(f.sun, 0.25), sunI: f.sunI * (dusk ? 0.92 : 0.96),
    hemiSky: mixHex(grey(f.hemiSky, dusk ? 0.7 : 0.5), '#4c4e5a', 0.75 * night), hemiGround: grey(f.hemiGround, 0.4), hemiI: f.hemiI * (dusk ? 1.2 : 1.1),
    ...(night > 0.5 ? { sun: grey(f.sun, 0.75), horizon: mixHex(f.horizon, '#2c2830', 0.5) } : {}),
    fog: f.fog * 1.1, clouds: Math.min(0.5, (f.clouds ?? 0.15) + 0.15) };
});
const REACH_GRADE = { saturation: 0.86, contrast: 1.05, vignette: 0.8 };
// the pass (docs/pass-dungeon.md; the First Pilgrim's Heights, docs/art-critic-pass-pilgrim.md): a cold high light, the
// sun white and a little weaker than the lowlands', the shade blue, the air thick with the cloud's own colour (its
// backdrop) so what's far off goes into it. The hour is held (convert.js KIT_LOOK.pass `held`), so one frame matters
const PASS_KEYFRAMES = DEFAULT_KEYFRAMES.map((f) => ({ ...f, top: '#7d95c2', horizon: '#a9bad6', bottom: '#90a4c8', sun: mixHex(f.sun, '#f6f9ff', 0.8), sunI: f.sunI * 0.66,
  hemiSky: mixHex(f.hemiSky, '#94b4ee', 0.7), hemiGround: mixHex(f.hemiGround, '#4a5f92', 0.8), fog: f.fog * 0.8, clouds: 0 }));   // (round 5: the shade bluer, the sun whiter)
const PASS_GRADE = { saturation: 1.14, contrast: 1.06, vignette: 0.8 };
// (a PROTOTYPE, docs/dream-region-proposal.md) the Lampdream's light: the inside of a lamp's glass. A hazy amber sky, a
// tallow sun a little weak and the fill strong (the light a little too even: shadows soft, nothing quite shaded), the
// ground's bounce bruise-violet; no cloud and thick air. By night the glass goes to a bruise and the lamps' tallow leads
const DREAM_KEYFRAMES = DEFAULT_KEYFRAMES.map((f) => {
  const n = f.night ?? 0, d = 1 - n;
  return { ...f, top: mixHex(mixHex(f.top, '#a8885e', 0.75 * d), '#2a2034', 0.8 * n), horizon: mixHex(mixHex(f.horizon, '#e2bc80', 0.8 * d), '#4a3448', 0.75 * n), bottom: mixHex(mixHex(f.bottom, '#c49c6c', 0.8 * d), '#2e2230', 0.8 * n),
    sun: mixHex(mixHex(f.sun, '#ffd8a0', 0.7 * d), '#c0a0c8', 0.85 * n), sunI: f.sunI * 0.62, hemiSky: mixHex(mixHex(f.hemiSky, '#d8c49e', 0.65 * d), '#6a4c74', 0.85 * n), hemiGround: mixHex(f.hemiGround, '#5c4664', 0.7),
    hemiI: f.hemiI * (1.18 - 0.1 * n), fog: f.fog * 0.7, clouds: 0 };
});
const DREAM_GRADE = { saturation: 0.5, exposure: 0.92, contrast: 0.94, vignette: 0.68, shadowsTint: [0.045, 0.006, 0.06],   // (round 1: the shadows' navy Luminati's own grade adds, toward the bruise)
  vignetteColor: [0.09, 0.02, 0.1], highlightsTint: [0.08, 0.04, -0.03], grain: 0.06, chromaticAberration: 0.004 };   // (round 4, Luminati's post through its settings: the frame's edge closing in bruise, the lights tallow, a little grain and a lens's fringe, as through old glass)
/** (round 4) Luminati's bloom on the dream's lights: the lamps' tallow and the lit windows haloed, as a lamp seen through
 *  its glass; and its tilt-shift band narrower, the top and bottom of the frame softer (a dream's edges). Kept for the
 *  dream alone: every other level's are as they were (`bloomOwn`, `tiltOwn`) */
const DREAM_BLOOM = { strength: 0.85, threshold: 0.68, warmth: 0.55 }, DREAM_TILT = 0.7;
let bloomOwn = null, tiltOwn = null, satOwn = null;
let dreamOn = false;
   // (round 5: the references' saturated blues; darker toward the frame's edges)   // (round 1: at 1.6 the cloud swallowed the ledges' faces)
// the Ashwater murky (slate over rust silt, not a mountain stream's blue); the land past the map's edge in cracked dark
// earth (the arid climate lays it in orange dry dirt); the climate's gold dust motes as ash
const MURK = ['#6e5440', '#4c3e33', '#30302e', '#1c1e21'], MURK_CREST = '#8c7c6a', MURK_FOAM = '#a89a88';
// a harbour at night (the docks, docs/docks-dungeon.md): its water slate and near black, the fog's colour on it, little
// glint; the mist's motes cold
const HARBOUR = ['#1c262f', '#18212a', '#151d25', '#121920'];   // (round 3: slate, not cobalt; round 4: every band within a step of the body, the ripple dashes in the lightest read as static)
// (v1.157, step 9: docs/art-critic-pass-tidemark.md) the Tidemark's sea past the level's edges. Luminati's outer
// scenery continues the edge's height and rolls into wooded hills ("a cove, never an open sea"): off the east beach, at
// Gullwick's bay and Tollhaven's harbour a forest stood across the water. Here, on the Tidemark's overland: every outer
// ground vertex whose nearest edge tile is water is laid under the water line, its trees there hidden, and a strip of the
// level's own water (its material: the shore texture clamps at the edge, so it reads as one sea) runs out from every wet
// edge tile to the outer ground's reach. Land edges keep their hills and woods. Undone with the level (seaSheet).
let seaSheet = null, seaStat = null, seaMat = null, seaDeep = null, seaMask = null, seaLv = null, seaRegion = null;   // (seaStat: what it did, for the captures' --stats)
const SEA_REACH = 170;   // (Scenery.js outerGroundSteps' extent)
/** a mesh's heights as built, kept on first touch and put back on every later one (seaAir decides afresh each pass) */
function seaKeep(o, pa, ac) {
  if (!o.userData.seaY) { o.userData.seaY = Float32Array.from({ length: pa.count }, (_, i) => pa.getY(i)); if (ac) o.userData.seaC = Float32Array.from({ length: ac.count }, (_, i) => ac.getY(i)); return; }
  const Y = o.userData.seaY, C = o.userData.seaC; for (let i = 0; i < pa.count; i++) pa.setY(i, Y[i]); if (ac && C) for (let i = 0; i < ac.count; i++) ac.setY(i, C[i]);
  pa.needsUpdate = true; if (ac) ac.needsUpdate = true;
}
function seaAir(lv, region, masked = false) {
  if (!masked) seaMask = null;   // (a level's mask comes with its sprites, after: placeEnv calls again with it)
  seaLv = lv; seaRegion = region;
  if (seaSheet) { seaSheet.parent?.remove(seaSheet); seaSheet.geometry.dispose(); seaSheet = null; }
  if (seaMat && seaMat.userData.of !== game?.world?.water?.material) { seaMat.dispose(); seaMat = null; }   // (a level's water is its own: the copy follows it)
  const env = lv.environment || {}, W = game?.world, tm = game?.tileMap;
  if (region !== 'tidemark' || env.interior || !W || !tm || !W.water?.material) return;
  const Wd = lv.width || tm.width, Dd = lv.depth || tm.depth, wl = lv.waterLevel ?? 0.4;   // (the level's own size: Luminati's tile map runs a few tiles past it, and outside its rows a band of the outer ground stood unflattened)
  // (wet: water, or the beach's sand, which on this coast always faces the sea: the sim's south-east corner is a spit of
  // one bay's beach, and Luminati carried it on south as a green field with trees in the bay)
  const wetAt = (i, j) => { const t = tm.tileAt(Math.max(0, Math.min(Wd - 1, i)), Math.max(0, Math.min(Dd - 1, j))); return !!(t && (t.water || t.type?.water || /^(sand|wet_sand|dune_sand|pool_bed)$/.test(t.type?.top || ''))); };   // (the shore's own sands too: convert.js shoreLand)
  const outside = (x, z) => x <= 0 || z <= 0 || x >= Wd || z >= Dd;   // (on the edge too: the outer ground's first row stood a hair over the water, a dark seam along the level's edge)
  const edgeOnly = (x, z) => wetAt(Math.floor(Math.max(0, Math.min(Wd - 0.5, x))), Math.floor(Math.max(0, Math.min(Dd - 0.5, z))));
  // (the sim's own sea past the crop where the mask has it, convert.js seaMask; past the mask, the edge's)
  const M = seaMask, maskAt = (x, z) => { if (!M) return null; const i = Math.floor(x) - M.x0, j = Math.floor(z) - M.z0; return i < 0 || j < 0 || i >= M.w || j >= M.d ? null : M.rows[j][i] === '1'; };
  const edgeWet = (x, z) => { const m = maskAt(x, z); return m === null ? edgeOnly(x, z) : m; };
  seaStat = { flat: 0, hid: 0, kept: 0 };
  // the outer ground under the sea
  const og = W.outerGround, beach = lookOn('water');
  if (og && (!og.userData.sea || masked)) {
    og.userData.sea = true;
    const v = new THREE.Vector3(), inv = new THREE.Matrix4();
    og.updateMatrixWorld(true);
    og.traverse((o) => {
      if (!o.isMesh) return;
      const pa = o.geometry.attributes.position; inv.copy(o.matrixWorld).invert(); let n = 0;
      seaKeep(o, pa, null);   // (its own heights back first: a second pass, with the mask, decides afresh)
      for (let i = 0; i < pa.count; i++) {
        v.fromBufferAttribute(pa, i).applyMatrix4(o.matrixWorld);
        if (!outside(v.x, v.z) || !edgeWet(v.x, v.z)) continue;
        { const t = beach && tm.tileAt(Math.max(0, Math.min(Wd - 1, Math.floor(v.x))), Math.max(0, Math.min(Dd - 1, Math.floor(v.z)))); v.y = Math.min(v.y, t && t.type.sea ? Math.max(wl - 0.9, seaSpit(wl, Math.hypot(Math.max(0, -v.x, v.x - Wd), Math.max(0, -v.z, v.z - Dd)), v.x, v.z)) : wl - 0.9); } v.applyMatrix4(inv);   // (the look's water: a beach runs on out into the sea, it isn't cut off)
        pa.setXYZ(i, v.x, v.y, v.z); n++; seaStat.flat++;
      }
      if (n) { pa.needsUpdate = true; o.geometry.computeVertexNormals(); o.geometry.computeBoundingSphere(); outerFlat(o, tm); }
    });
  }
  // the outer trees over it, tree by tree: the pieces are merged across land and sea (a trunk was left standing in the
  // bay), so every vertex whose tree (its aCenter, the billboard's pivot, else itself) stands past a wet edge is dropped
  // far under the ground, its pivot with it
  const under = (o) => { for (let q = o; q; q = q.parent) if (/trees:outer/.test(q.name || '')) return true; return false; };
  W.root.updateMatrixWorld(true);
  const cw = new THREE.Vector3();
  W.root.traverse((o) => {
    if (!o.isMesh || !under(o)) return;
    const pa = o.geometry.attributes.position, ac = o.geometry.attributes.aCenter, src = ac || pa; let n = 0;
    seaKeep(o, pa, ac);
    for (let i = 0; i < pa.count; i++) {
      cw.fromBufferAttribute(src, i).applyMatrix4(o.matrixWorld);
      if (!outside(cw.x, cw.z) || !edgeWet(cw.x, cw.z)) continue;
      pa.setY(i, -200); if (ac) ac.setY(i, -200); n++;
    }
    if (n) { pa.needsUpdate = true; if (ac) ac.needsUpdate = true; o.geometry.computeBoundingSphere(); seaStat.hid += n; } else seaStat.kept++;
  });
  // the sheet: a quad out from each wet edge tile, and a square at each wet corner
  const pos = [], push = (x0, z0, x1, z1) => pos.push(x0, wl, z0, x0, wl, z1, x1, wl, z1, x0, wl, z0, x1, wl, z1, x1, wl, z0), R = SEA_REACH;
  if (M) {
    // the mask's sea cells past the level (runs of a row merged), and from its outer border's wet cells strips on out
    for (let j = 0; j < M.d; j++) { let a = -1; for (let i = 0; i <= M.w; i++) { const z = M.z0 + j, x = M.x0 + i, on = i < M.w && M.rows[j][i] === '1' && outside(x + 0.5, z + 0.5);
      if (on && a < 0) a = i; if (!on && a >= 0) { push(M.x0 + a, z, M.x0 + i, z + 1); a = -1; } } }
    const X0 = M.x0, Z0 = M.z0, X1 = M.x0 + M.w, Z1 = M.z0 + M.d;
    for (let i = 0; i < M.w; i++) { if (M.rows[0][i] === '1') push(X0 + i, Z0 - R, X0 + i + 1, Z0); if (M.rows[M.d - 1][i] === '1') push(X0 + i, Z1, X0 + i + 1, Z1 + R); }
    for (let j = 0; j < M.d; j++) { if (M.rows[j][0] === '1') push(X0 - R, Z0 + j, X0, Z0 + j + 1); if (M.rows[j][M.w - 1] === '1') push(X1, Z0 + j, X1 + R, Z0 + j + 1); }
    if (M.rows[0][0] === '1') push(X0 - R, Z0 - R, X0, Z0); if (M.rows[0][M.w - 1] === '1') push(X1, Z0 - R, X1 + R, Z0); if (M.rows[M.d - 1][0] === '1') push(X0 - R, Z1, X0, Z1 + R); if (M.rows[M.d - 1][M.w - 1] === '1') push(X1, Z1, X1 + R, Z1 + R);
  } else {
  for (let i = 0; i < Wd; i++) { if (wetAt(i, 0)) push(i, -R, i + 1, 0); if (wetAt(i, Dd - 1)) push(i, Dd, i + 1, Dd + R); }
  for (let j = 0; j < Dd; j++) { if (wetAt(0, j)) push(-R, j, 0, j + 1); if (wetAt(Wd - 1, j)) push(Wd, j, Wd + R, j + 1); }
  if (wetAt(0, 0)) push(-R, -R, 0, 0); if (wetAt(Wd - 1, 0)) push(Wd, -R, Wd + R, 0); if (wetAt(0, Dd - 1)) push(-R, Dd, 0, Dd + R); if (wetAt(Wd - 1, Dd - 1)) push(Wd, Dd, Wd + R, Dd + R);
  }
  if (!pos.length) return;
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(pos.length).map((_, k) => (k % 3 === 1 ? 1 : 0)), 3));
  g.setAttribute('aTop', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3).fill(1), 1));
  // (its own copy of the water's material, every uniform the level's own, live, but its shore one texel of open deep water:
  // clamped at the edge, the level's shore texture made the sea past a beach all shallows and foam, a white field)
  const src = W.water.material, mat = seaMat ||= Object.assign(src.clone(), { userData: { of: src } });
  for (const k of Object.keys(src.uniforms)) mat.uniforms[k] = src.uniforms[k];
  seaDeep ||= Object.assign(new THREE.DataTexture(new Uint8Array([255, 255, 128, 128]), 1, 1), { needsUpdate: true });
  mat.uniforms.uShore = { value: seaDeep }; mat.uniforms.uShoreRect = { value: new THREE.Vector4(0, 0, 0, 0) }; waterSea(src.uniforms, mat.uniforms);
  seaSheet = new THREE.Mesh(g, mat); seaSheet.name = 'ember:sea'; seaSheet.receiveShadow = true; seaSheet.frustumCulled = false;
  W.root.add(seaSheet);
}
// ── the greenwood's air (docs/greenwood-dungeon.md; convert.js `greenwood`): the same green gloom under the canopy whatever
// the sim's hour (a dungeon's light is its own), a little darker by night: the sky's horizon (the fog's colour) a deep moss
// green, the air thick enough that the wood past the glades goes into it, the sun a pale green-white and weak (only its
// shadows through the trunks: the fill is convert.js's); the outer ground the wood's own, the motes pale green
const WOOD_KEYFRAMES = DEFAULT_KEYFRAMES.map((f) => {
  const night = f.night ?? 0;
  return { ...f, top: mixHex('#2a3222', '#0c120a', night), horizon: mixHex('#3a4230', '#1c2016', night), bottom: mixHex('#2c3a2c', '#101810', night),
    sun: mixHex('#e4f0c4', '#9aa8b0', night), sunI: 2.2 - 1.4 * night, hemiSky: '#6a8a6c', hemiGround: '#2a3422', hemiI: 1, fog: 0.034 + 0.006 * night, exp: 1.0, clouds: 0, glow: 0.4, shadow: 0.7, moon: 0 };
});
/** the greenwood's unlit materials (its mist, shafts, falls): no shadows cast (buildTavern's merge) */
const WOOD_UNLIT = new Set();
let woodShaftMat = null, woodPoolMat = null, woodFallTex = null, woodFallMat = null, woodPoolDark = null, woodFoam = null;
const woodRnd = (seed) => (k) => ((Math.imul(seed + k * 977, 0x9e3779b1) >>> 0) % 1000) / 1000;
/** a shaft's alpha: soft across, coming in from nothing at the canopy and gone just over the ground, streaked along */
function woodShaftTex() {
  const c = document.createElement('canvas'); c.width = 32; c.height = 128;
  const g2 = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d')), img = g2.createImageData(32, 128);
  for (let j = 0; j < 128; j++) for (let i = 0; i < 32; i++) {
    const u = (i + 0.5) / 32 - 0.5, v = 1 - (j + 0.5) / 128, across = Math.exp(-(u * u) / 0.045), along = Math.min(1, v / 0.1) * Math.min(1, (1 - v) / 0.4), streak = 0.75 + 0.25 * Math.sin(i * 1.9 + Math.sin(i * 0.7) * 3);
    const a = Math.round(255 * Math.max(0, Math.min(1, across * along * streak))), o = (j * 32 + i) * 4; img.data[o] = img.data[o + 1] = img.data[o + 2] = a; img.data[o + 3] = 255;
  }
  g2.putImageData(img, 0, 0); const t = new THREE.CanvasTexture(c); t.magFilter = t.minFilter = THREE.LinearFilter; return t;
}
/** where a shaft lands: a soft oval */
function woodPoolTex() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g2 = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d')), gr = g2.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, '#fff'); gr.addColorStop(0.5, '#888'); gr.addColorStop(1, '#000'); g2.fillStyle = gr; g2.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); t.magFilter = t.minFilter = THREE.LinearFilter; return t;
}
function greenwoodAir() {
  const W = game?.world; if (!W) return;
  const og = W.outerGround;
  if (og && W.textures && !og.userData.wood) { og.material = W.textures.material('wood_ground', { vertexColors: true, normalScale: 0.35 }); og.userData.wood = true; }
  const d = W.emitters?.dust?.uniforms;
  if (d) { d.uColor0?.value.set('#d4e8b0'); d.uColor1?.value.set('#a8c088'); }
}
// (the final pass, art-critic-pass-19 #9: the Vale's river and Thornwick's water read a vivid blue with sparkle, against
// Emberlit's dark river and the Vale's dusky greens) the Vale's water a slate-teal a step darker, less saturated, its
// glints a third, so it lies in the land as a river rather than a pool in a park
const VALE_WATER = ['#527a80', '#456c73', '#395e65', '#2e5056'], VALE_CREST = '#6e8a8a', VALE_FOAM = '#a6b6b2';
function valeAir() {
  const W = game?.world, u = W?.water?.uniforms; if (!u) return;
  if (W.waterBase) Object.assign(W.waterBase, { glint: 0.35, brightness: 0.95 }); else W.waterBase = { glint: 0.35, brightness: 0.95 };   // (the weather sets the water's glint and brightness every frame from its base: harbourAir)
  ['uC0', 'uC1', 'uC2', 'uC3'].forEach((k, i) => u[k]?.value.set(VALE_WATER[i])); u.uCrest?.value.set(VALE_CREST); u.uFoam?.value.set(VALE_FOAM);
  if (u.uSaturation) u.uSaturation.value = 0.78;
}
function harbourAir() {
  const W = game?.world, u = W?.water?.uniforms; if (!u) return;
  if (W.waterBase) Object.assign(W.waterBase, { glint: 0, brightness: 0.95 }); else W.waterBase = { glint: 0, brightness: 0.95 };   // (the weather keeps the water's own glint and brightness and sets them every frame: its base ours; round 2, the specks back)
  ['uC0', 'uC1', 'uC2', 'uC3'].forEach((k, i) => u[k]?.value.set(HARBOUR[i]));   // (and the ripple dashes in the shallowest tone, a step over the body) 
  if (u.uShallowOpacity) u.uShallowOpacity.value = 0.97; if (u.uOpacity) u.uOpacity.value = 0.97; if (u.uSaturation) u.uSaturation.value = 0.6;   // (no bed showing through by the decks: round 3, a riprap strip) if (u.uBrightness) u.uBrightness.value = 0.95; if (u.uGlint) u.uGlint.value = 0; if (u.uFoamAmount) u.uFoamAmount.value = 0; u.uCrest?.value.set(HARBOUR[2]); u.uFoam?.value.set(HARBOUR[1]); if (u.uReflect) u.uReflect.value = 0.3;   // (glints and crests on it read as stars: docks round 1)
}
// (the final pass, the Reach critic's "Ashgate's outskirts are the generic farm": the farm's gone from the sim; what read
// as anywhere-but-the-Reach was Luminati's arid scatter past the level's edge, green junipers on the ash. Their canopies
// hidden, they stand as the dead wood the rest of the Reach's trees are)
let reachBare = 0, reachBareOf = null;
function bareJunipers() {
  const sc = game?.engine?.scene, g = sc?.getObjectByName('trees:outer'); if (!g || g === reachBareOf) return;
  for (const m of g.children) if (/foliage:juniper/.test(m.name)) m.visible = false;
  reachBareOf = g;   // (once a level's scatter is in)
}
function reachAir() {
  const W = game?.world; if (!W) return;
  const u = W.water?.uniforms;
  if (u) { ['uC0', 'uC1', 'uC2', 'uC3'].forEach((k, i) => u[k]?.value.set(MURK[i])); u.uCrest?.value.set(MURK_CREST); u.uFoam?.value.set(MURK_FOAM); if (u.uSaturation) u.uSaturation.value = 0.8; }
  const og = W.outerGround;
  if (og && W.textures && !og.userData.ash) { og.material = W.textures.material('cinder_earth', { vertexColors: true, normalScale: 0.35 }); og.userData.ash = true; }
  const d = W.emitters?.dust?.uniforms;
  if (d) { d.uColor0?.value.set('#b4aca2').multiplyScalar(1.1); d.uColor1?.value.set('#8a847e').multiplyScalar(1.1); }
}
// The Reach's own textures (registered once, painted when a level names them): Ashgate's slag brick and rust tile, and
// six of Luminati's set repainted (their relief kept, their colours through a ramp by luminance): cracked earth dark as
/** big dressed blocks (the inn's walls, the crypt's): a course three-quarters of a unit high, half a figure's height to a
 * block, one in six two courses tall, a few a shade darker, one in four a touch warmer or cooler (`tints`); a chamfer lit
 * along each top, pits; `mortar` its two shades */
function ashlar(s, ctx, K, STONE, mortar, tints) {
  const w = s.w, h = s.h, RH = 12, id = new Int32Array(w * h).fill(-1), blocks = [];
  const at = (R, t) => R[Math.max(0, Math.min(R.length - 1, Math.round(t * (R.length - 1))))];
  for (let r = 0; r < h / RH; r++) {
    const ws = []; let sum = 0;
    while (sum < w) { const bw = 15 + Math.floor(K.hash2(r, ws.length, ctx.seed + 72) * 12); ws.push(bw); sum += bw; }
    ws[ws.length - 1] -= sum - w; if (ws[ws.length - 1] < 10) { const l = ws.pop(); ws[ws.length - 1] += l; }
    let x = Math.floor(K.hash2(r, 9, ctx.seed + 71) * 20);
    for (const bw of ws) { blocks.push({ x, y: r * RH, w: bw, base: K.hash2(blocks.length, 3, ctx.seed + 73) }); x += bw; }
  }
  // (round 8: a block now and then two courses tall, a few a shade darker: the grid read uniform)
  blocks.forEach((b) => { b.tall = b.y + 2 * RH <= h && K.hash2(b.x, b.y, ctx.seed + 75) < 0.16; if (K.hash2(b.y, b.x, ctx.seed + 76) < 0.1) b.base *= 0.55; const q = K.hash2(b.x + 3, b.y, ctx.seed + 77); b.tint = q < 0.12 ? tints[0] : q < 0.25 ? tints[1] : null; });   // (one in four a touch warmer or cooler: round 10)
  blocks.forEach((b, k) => { if (!b.tall) for (let dy = 1; dy < RH; dy++) for (let dx = 1; dx < b.w; dx++) id[(b.y + dy) * w + ((b.x + dx) % w)] = k; });
  blocks.forEach((b, k) => { if (b.tall) for (let dy = 1; dy < 2 * RH; dy++) for (let dx = 1; dx < b.w; dx++) id[(b.y + dy) * w + ((b.x + dx) % w)] = k; });
  const N = K.field(w, h, 6, 6, ctx.seed + 61, { oct: 3 });
  s.each((x, y, i) => {
    const k = id[i];
    if (k < 0) { s.set(x, y, K.parseColor(N[i] > 0.55 ? mortar[0] : mortar[1])); s.hf[i] = 0; return; }
    const b = blocks[k], bh = b.tall ? 2 * RH : RH, lx = (x - b.x + w) % w, ly = y - b.y, d = Math.min(lx - 1, b.w - 1 - lx, ly - 1, bh - 1 - ly);
    let t = 0.3 + b.base * 0.32 + (N[i] - 0.5) * 0.3;
    if (ly <= 2) t += 0.14; else if (ly >= bh - 2) t -= 0.12;     // (a chamfer: lit along the top, shadowed under)
    if (lx <= 2) t += 0.06; else if (lx >= b.w - 2) t -= 0.08;
    if (K.hash2(x >> 1, y >> 1, ctx.seed + 74) > 0.97) t -= 0.18;   // (pits)
    const col = at(STONE, Math.max(0, Math.min(1, t)));
    s.set(x, y, b.tint ? K.mixColor(col, b.tint, 0.12) : col);
    s.hf[i] = 0.35 + 0.65 * Math.min(1, d / 2.5) + (N[i] - 0.5) * 0.15;
  });
  return { normal: 2.2 };
}
// a wall's waterline (docs/water-indoors.md): the side textures are world-aligned (Luminati's TileMap: v = y / units), so
// a texture six units high (px 96 at 16 a unit) puts its line at one world height on every wall; the floor's top
// is at 1, a ruined back wall's at 4.5 at most, a channel's bed at 0. Over the line the stone as it is, a faint stain
// just above it; the line itself a dark tide mark; under it the stone wet and green, weed hanging from the line in strands
// and thicker toward the bed. `line`: the line's height; `wet`, `mark`: colours; `weed`: its ramp, dark to light
const FEN_WL = { line: 1.7, wet: '#2c4630', mark: '#141c16', crust: '#c4c8b4', weed: ['#1e3119', '#28401f', '#345126', '#41602d'] };
const ABBEY_WL = { line: 1.95, wet: '#2e4232', mark: '#161d18', crust: '#d2d0bc', weed: ['#1a2a18', '#24381e', '#304a25', '#3c5a2c'] };
function waterlined(s, K, ctx, o) {
  const H = s.h, U = H / 16, weed = o.weed.map((c) => K.parseColor(c)), seed = ctx.seed + 1201;
  s.each((x, y, i) => {
    const wy = U * (1 - (y + 0.5) / H), d = o.line - wy, c = s.get(x, y);   // (d: how far under the line)
    if (d < -0.36) return;
    // (round 2: at play's size the line read as a shadow: a pale crust of lime just over it, two texels, the mark under
    // that, two, the stone under the line a clear wet green)
    if (d < -0.13) { s.set(x, y, K.mixColor(c, o.wet, 0.3 * (1 + d / 0.36))); return; }
    if (d < 0) { s.set(x, y, K.mixColor(c, o.crust, 0.55)); return; }
    if (d < 0.12 + 0.06 * K.hash2(x >> 2, 0, seed)) { s.set(x, y, K.parseColor(o.mark)); s.hf[i] *= 0.6; return; }
    let col = K.mixColor(c, o.wet, Math.min(0.85, 0.62 + d * 0.3));
    // the weed: a strand from the line down, its length by its column, thicker below the floor's top
    const len = 0.12 + 0.55 * K.hash2(x, 1, seed) + (wy < 1 ? 1 : 0), wob = Math.sin(wy * 9 + x) > 0.6 ? 1 : 0;
    if (d < len && K.hash2((x + wob) >> 1, 2, seed) < 0.42 + Math.min(0.4, d * 0.5)) { col = weed[Math.min(3, Math.floor(K.hash2(x, y >> 2, seed + 3) * 4))]; s.hf[i] = 0.75; }
    s.set(x, y, col);
  });
}
/** a wharf's deck: planks along x, six texels wide (three-eighths of a unit), their ends staggered, a dark seam between, a
 * nail at each end, the grain along them; the tone kept narrow (round 1: "noisy"), a grey-green weathering here and there */
function dockPlanks(s, K, R, ns = false) {
  const w = s.w, h = s.h, PW = 8, N = K.field(w, h, 16, 4, 961, { oct: 3 }), at = (t) => R[Math.max(0, Math.min(R.length - 1, Math.round(t * (R.length - 1))))];
  s.each((x0, y0, i) => {
    const x = ns ? y0 : x0, y = ns ? x0 : y0;   // (ns: the planks laid the other way, the texture transposed)
    const row = Math.floor(y / PW), ly = y % PW, off = Math.floor(K.hash2(row, 1, 963) * 64), L = 20 + Math.floor(K.hash2(row, 2, 965) * 20), lx = (x + off) % L, k = Math.floor((x + off) / L);
    if (ly <= 1) { s.set(x0, y0, R[0]); s.hf[i] = 0.05; return; }                              // (the seam, two texels: round 2, hairlines read as slate)
    if (lx === 0) { s.set(x0, y0, R[1]); s.hf[i] = 0.2; return; }                                // (the butt joint)
    let t = 0.5 + (K.hash2(row, k, 967) - 0.5) * 0.36 + (N[i] - 0.5) * 0.14;
    if (ly === 2) t += 0.08; else if (ly === PW - 1) t -= 0.08;
    if ((lx === 2 || lx === L - 3) && (ly === 2 || ly === PW - 3)) t -= 0.3;                 // (the nails)
    if (K.hash2(x >> 1, row * 7 + ly, 969) > 0.86) t -= 0.07;                                  // (the grain)
    s.set(x0, y0, at(Math.max(0.15, Math.min(1, t)))); s.hf[i] = 0.55 + (ly === 1 ? 0.25 : 0) + (N[i] - 0.5) * 0.2;
  });
  return { normal: 1.6 };
}
/** the tithe barn's floor (v1.167, convert.js KIT_LOOK.granary): broad oak boards along x, a dark seam between, their
 *  grain, pegs at the ends, worn pale in patches; `SR` strews straw over them, short stalks every way, gold on the oak */
function barnBoards(s, K, R, SR) {
  const w = s.w, h = s.h, PW = 12, N = K.field(w, h, 8, 4, 1401, { oct: 3 }), at = (P, t) => P[Math.max(0, Math.min(P.length - 1, Math.round(t * (P.length - 1))))];
  s.each((x, y, i) => {
    const row = Math.floor(y / PW), ly = y % PW, off = Math.floor(K.hash2(row, 1, 1403) * 64), L = 40 + Math.floor(K.hash2(row, 2, 1405) * 24), lx = (x + off) % L, k = Math.floor((x + off) / L);
    if (ly === 0) { s.set(x, y, R[0]); s.hf[i] = 0.05; return; }                               // (the seam)
    if (lx === 0) { s.set(x, y, R[1]); s.hf[i] = 0.2; return; }                                 // (a butt joint)
    let t = 0.5 + (K.hash2(row, k, 1407) - 0.5) * 0.3 + (N[i] - 0.5) * 0.24;
    if (ly === 1) t += 0.06; else if (ly === PW - 1) t -= 0.1;
    if (lx === 3 && (ly === 3 || ly === PW - 4)) t -= 0.32;                                      // (the pegs)
    if (K.hash2(x >> 2, row * 13 + (ly >> 1), 1409) > 0.84) t -= 0.06;                           // (the grain)
    s.set(x, y, at(R, Math.max(0.15, Math.min(1, t)))); s.hf[i] = 0.55 + (N[i] - 0.5) * 0.2;
  });
  if (SR) for (let q = 0; q < 170; q++) {                                                         // the straw, stalk by stalk
    const a = K.hash2(q, 1, 1411) * Math.PI, len = 5 + K.hash2(q, 2, 1413) * 10, cx = K.hash2(q, 3, 1415) * w, cy = K.hash2(q, 4, 1417) * h, c = at(SR, 0.25 + K.hash2(q, 5, 1419) * 0.75);
    for (let u = 0; u < len; u++) { const x = ((Math.round(cx + Math.cos(a) * u) % w) + w) % w, y = ((Math.round(cy + Math.sin(a) * u) % h) + h) % h; s.set(x, y, c); s.hf[y * w + x] = 0.85; }
  }
  return { normal: 1.5 };
}
/** the tithe barn's walls: dark oak weatherboards, each board lapped over the one below it, its foot in the lap's shadow;
 *  `sill`, the near walls cut to their sill, a step darker */
function barnWall(s, K, R) {
  const w = s.w, h = s.h, PW = 8, N = K.field(w, h, 6, 3, 1421, { oct: 3 }), at = (t) => R[Math.max(0, Math.min(R.length - 1, Math.round(t * (R.length - 1))))];
  s.each((x, y, i) => {
    const row = Math.floor(y / PW), ly = y % PW, off = Math.floor(K.hash2(row, 1, 1423) * 48), L = 30 + Math.floor(K.hash2(row, 2, 1425) * 18), lx = (x + off) % L, k = Math.floor((x + off) / L);
    if (ly === PW - 1) { s.set(x, y, R[0]); s.hf[i] = 0.05; return; }                           // (the lap's shadow under each board)
    if (lx === 0) { s.set(x, y, R[1]); s.hf[i] = 0.25; return; }
    let t = 0.62 - (ly / PW) * 0.3 + (K.hash2(row, k, 1427) - 0.5) * 0.3 + (N[i] - 0.5) * 0.2;   // (lit along its top edge, darker to its foot)
    if (K.hash2(x >> 1, row * 7 + ly, 1429) > 0.86) t -= 0.08;
    s.set(x, y, at(Math.max(0.12, Math.min(1, t)))); s.hf[i] = 0.4 + (1 - ly / PW) * 0.5;
  });
  return { normal: 1.6 };
}
/** a sheaf's straw (the Unpaid bound as sheaves, the bays' hay): stalks laid side by side along y, each its own gold,
 *  a darker line between */
function barnSheaf(s, K, R) {
  const w = s.w, h = s.h, at = (t) => R[Math.max(0, Math.min(R.length - 1, Math.round(t * (R.length - 1))))];
  s.each((x, y, i) => {
    const col = K.hash2(x, 1, 1431), line = K.hash2(x, 2, 1433) > 0.7;
    let t = 0.35 + col * 0.6 + (K.hash2(x, y >> 3, 1435) - 0.5) * 0.15;
    if (line) t -= 0.3;
    s.set(x, y, at(Math.max(0, Math.min(1, t)))); s.hf[i] = line ? 0.3 : 0.6 + col * 0.3;
  });
  return { normal: 1.3 };
}
/** under a wharf's deck: the dark between the piles, a pile every 24 texels, a cross-brace, the weed low down */
function dockUnder(s, K) {
  const GAP = K.parseColor('#0b0f14'), PILE = K.parseColor('#2f2a25'), PILE_LIT = K.parseColor('#3e372f'), WEED = K.parseColor('#26301f');
  s.each((x, y, i) => {
    const band = (y % 16) < 3, weed = y >= s.h - 6 && K.hash2(x, y >> 1, 971) > 0.35;   // (round 3: no slats, they read as a palisade; the piles are the trim's)
    s.set(x, y, weed ? WEED : band ? (y % 16 === 0 ? PILE_LIT : PILE) : GAP); s.hf[i] = band ? 0.6 : 0.05;
  });
  return { normal: 1.2 };
}
/** a ledger stone let into the crypt's floor: one long slab across the tile, a border cut round it, a name in lines, a
 * small roundel at its head; the floor's joint round it */
function ledgerStone(s, K, R) {
  const w = s.w, h = s.h, N = K.field(w, h, 8, 8, 941, { oct: 3 }), at = (t) => R[Math.max(0, Math.min(R.length - 1, Math.round(t * (R.length - 1))))];
  const x0 = 10, x1 = w - 10, y0 = 4, y1 = h - 4;
  s.each((x, y, i) => {
    if (x < x0 || x > x1 || y < y0 || y > y1) { s.set(x, y, R[1]); s.hf[i] = 0.1; return; }   // (the joint, and the slabs either side in the floor's tone)
    let t = 0.55 + (N[i] - 0.5) * 0.16, hf = 0.9;
    const bx = Math.min(x - x0, x1 - x), by = Math.min(y - y0, y1 - y);
    if (bx >= 3 && bx <= 4 || by >= 3 && by <= 4) { t -= 0.4; hf = 0.45; }                            // (the cut border)
    const ry = y - (y0 + 11), rx = x - (x0 + x1) / 2;
    if (Math.abs(Math.sqrt(rx * rx + ry * ry) - 5) < 0.8) { t -= 0.25; hf = 0.55; }   // (the roundel at its head)
    for (const ly of [26, 32, 38, 46, 52]) if (y === ly && x > x0 + 7 && x < x1 - 7 && K.hash2(x >> 1, ly, 943) > 0.25) { t -= 0.22; hf = 0.6; }   // (the lines of the name and dates)
    if (K.hash2(x >> 2, y >> 2, 945) > 0.8) t -= 0.06;                              // (worn by feet)
    s.set(x, y, at(Math.max(0.15, Math.min(1, t)))); s.hf[i] = hf;
  });
  return { normal: 2.0 };
}
/** the ossuary's walls: the dead's bones stacked into courses, a row of skulls and then a row of the long bones' ends,
 * by turns, in bone-white gone yellow-grey, the gaps black */
function ossuaryBones(s, K) {
  const w = s.w, h = s.h, BONE = ['#5a5042', '#706452', '#887a64', '#9e8e75', '#b0a084', '#bfae8e'].map((c) => K.parseColor(c)), GAP = K.parseColor('#4d3c2d');   // (round 9: a warm dark brown between, not navy)   // (round 5: desaturated, bone not yellow)
  const at = (t) => BONE[Math.max(0, Math.min(BONE.length - 1, Math.round(t * (BONE.length - 1))))];
  const N = K.field(w, h, 6, 6, 951, { oct: 2 });
  s.each((x, y, i) => {
    const band = y % 24, row = Math.floor(y / 24);   // (round 4: back to two courses a unit, each skull its own turn: at three they read as gravel; round 11, a third fewer and bigger)
    let t = 0, hf = 0, gap = true;
    if (band < 15) {                                           // a row of skulls, twelve wide, staggered row to row (round 13: sixteen read as a cartoon)
      const cw = 12, k = Math.floor((x + (row % 2) * 6) / cw), turn = (K.hash2(k, row, 957) - 0.5) * 2.6, cx = ((x + (row % 2) * 6) % cw) - cw / 2 + 0.5 - turn * 0.4, cy = band - 7;
      const sz = 0.85 + K.hash2(k, row, 959) * 0.3, rr = (cx * cx) / (27 * sz * sz) + (cy * cy) / (38 * sz * sz);   // (each its own size, ±10 %)
      if (rr < 1 && K.hash2(k, row, 961) > 0.1) {   // (one in ten fallen out, a dark gap: round 12)
        gap = false; t = 0.5 + K.hash2(k, row, 953) * 0.45 - cy * 0.03 + (N[i] - 0.5) * 0.12; hf = 1 - rr * 0.6;
        if (cy > -1.5 && cy < 2.2 && Math.abs(Math.abs(cx - turn * 0.6) - 2.1) < 1.3) { t = 0.08; hf = 0.15; }   // (the eye sockets)
        if (cy > 3.2 && cy < 4.8 && Math.abs(cx - turn * 0.6) < 0.7) { t = 0.05; hf = 0.3; }                      // (the nose)
      }
    } else {                                                   // a band of the long bones' ends, four wide, paler
      const cx = (x % 4) - 1.5, cy = band - 19.5 + ((Math.floor(x / 4) % 2) ? 0.5 : -0.4), rr = (cx * cx) / 3.2 + (cy * cy) / 9;
      if (rr < 1) { gap = false; t = 0.72 + K.hash2(x >> 2, row, 955) * 0.28 + (N[i] - 0.5) * 0.14; hf = 0.85 - rr * 0.4; }   // (the long bones paler than the skulls, a band between each course: rounds 2, 4)
    }
    if (gap) { s.set(x, y, GAP); s.hf[i] = 0; return; }
    s.set(x, y, at(Math.max(0, Math.min(1, t)))); s.hf[i] = hf;
  });
  return { normal: 2.4 };
}
/** the cellar's rubble: rough stones of all sizes (Voronoi on a jittered grid, wrapped), three or four to a wall's
 * height, a light mortar between, each stone its own tone in a narrow band, lit along its top */
function tavernRubble(s, K, R, mortar) {
  const w = s.w, h = s.h, G = 4, cell = w / G, pts = [];
  for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) pts.push([(i + 0.15 + K.hash2(i, j, 931) * 0.7) * cell, (j + 0.2 + K.hash2(i, j, 932) * 0.6) * cell, K.hash2(i, j, 933)]);
  const N = K.field(w, h, 6, 6, 935, { oct: 2 }), at = (t) => R[Math.max(0, Math.min(R.length - 1, Math.round(t * (R.length - 1))))];
  s.each((x, y, i) => {
    let d1 = 1e9, d2 = 1e9, k1 = 0, ny = 0;
    for (let k = 0; k < pts.length; k++) for (let oy = -h; oy <= h; oy += h) for (let ox = -w; ox <= w; ox += w) {
      const dx = (x + 0.5 - pts[k][0] - ox) * 0.8, dy = y + 0.5 - pts[k][1] - oy, d = Math.sqrt(dx * dx + dy * dy);   // (stones a little wider than tall)
      if (d < d1) { d2 = d1; d1 = d; k1 = k; ny = dy; } else if (d < d2) d2 = d;
    }
    const e = (d2 - d1) / 2;
    if (e < 0.9) { s.set(x, y, mortar); s.hf[i] = 0.05; return; }
    let t = 0.3 + pts[k1][2] * 0.4 + (N[i] - 0.5) * 0.14 + (ny < -3 ? 0.08 : ny > 3 ? -0.08 : 0);
    if (e < 1.8) t -= 0.1;
    s.set(x, y, at(Math.max(0, Math.min(1, t))));
    s.hf[i] = 0.4 + 0.6 * Math.min(1, (e - 0.9) / 2.5);
  });
  return { normal: 2.2 };
}
/** the inn's flagstones (registerTextureSet below): cut slabs in running courses (round 3, the art critic: "every
 * stone is a rounded blob with a fat black outline… crocodile skin or a cobbled street, not cut flagstones"), courses of
 * two depths, each slab its own length and its own shade in a narrow band, a joint a pixel wide in mid-dark grey, the
 * corners chipped, a crack across one slab in seven. One layout for both flags (`worn` only shades), so they meet joint
 * to joint. */
function tavernFlags(s, K, R, worn) {
  const w = s.w, h = s.h, id = new Int32Array(w * h).fill(-1), slabs = [], rows = [12, 10, 14, 12, 16];
  let y0 = 0;
  for (let r = 0; y0 < h; r++) {
    const rh = Math.min(rows[r % rows.length], h - y0), lens = []; let sum = 0;
    while (sum < w) { const L = 14 + Math.floor(K.hash2(r, lens.length, 911) * 14); lens.push(L); sum += L; }
    lens[lens.length - 1] -= sum - w; if (lens[lens.length - 1] < 9) { const l = lens.pop(); lens[lens.length - 1] += l; }
    let x = Math.floor(K.hash2(r, 7, 913) * 24);
    for (const L of lens) { slabs.push({ x, y: y0, w: L, h: rh, t: K.hash2(slabs.length, 3, 915), crack: K.hash2(slabs.length, 5, 917) < 0.15 }); x += L; }
    y0 += rh;
  }
  slabs.forEach((sl, k) => { for (let dy = 1; dy < sl.h; dy++) for (let dx = 1; dx < sl.w; dx++) id[(sl.y + dy) * w + ((sl.x + dx) % w)] = k; });
  const N = K.field(w, h, 8, 8, 905, { oct: 3 }), at = (t) => R[Math.max(0, Math.min(R.length - 1, Math.round(t * (R.length - 1))))];
  s.each((x, y, i) => {
    const k = id[i];
    if (k < 0) { s.set(x, y, R[1]); s.hf[i] = 0.1; return; }
    const sl = slabs[k], lx = (x - sl.x + w) % w, ly = y - sl.y, e = Math.min(lx, sl.w - lx, ly, sl.h - ly);
    const corner = Math.min(lx, sl.w - lx) + Math.min(ly, sl.h - ly) < 4 && K.hash2(k, (lx < 4 ? 1 : 2) + (ly < 4 ? 0 : 2), 919) < 0.6;
    if (corner) { s.set(x, y, R[1]); s.hf[i] = 0.15; return; }   // (a chipped corner)
    let t = 0.42 + sl.t * 0.3 + (N[i] - 0.5) * 0.18;
    if (ly <= 1) t += 0.07; else if (ly >= sl.h - 2) t -= 0.06;   // (lit along the top edge, a shade under)
    if (sl.crack && Math.abs(lx - sl.w * 0.5 - (ly - sl.h * 0.5) * 0.8) < 0.6) t -= 0.25;
    if (worn && K.hash2(x >> 2, y >> 2, 907) > 0.78) t -= 0.1;     // (soot, spilt ale)
    if (K.hash2(x, y, 909) > 0.985) t -= 0.15;
    s.set(x, y, at(Math.max(0.2, Math.min(1, t))));
    s.hf[i] = 0.45 + 0.55 * Math.min(1, e / 2.5) + (N[i] - 0.5) * 0.1;
  });
  return { normal: 2.0 };
}
/** a polished marble slab, one a tile (the palace's floor, laid in a checker by convert.js): a hairline joint round it and
 * a bevel lit inside that, the stone's cloud soft and broad, a vein or two wandering across it (a contour of a second
 * field), kept narrow in tone; low relief: it's polished */
function marbleSlab(s, K, R, seed) {
  // (round 1, docs/art-critic-pass-palace.md: a 64 px texture spans four of Luminati's tiles, so one slab to it put a black
  // joint every four tiles over the checker, "a grout grid": sixteen slabs to it now, one a tile, a hairline joint in a
  // mid tone, each slab its own cloud)
  const w = s.w, h = s.h, S = 16, N = K.field(w, h, 6, 6, seed, { oct: 3 }), V = K.field(w, h, 3, 3, seed + 3, { oct: 3 }), at = (t) => R[Math.max(1, Math.min(R.length - 1, Math.round(t * (R.length - 1))))];
  s.each((x, y, i) => {
    const lx = x % S, ly = y % S, e = Math.min(lx, ly, S - 1 - lx, S - 1 - ly);
    if (lx === 0 || ly === 0) { s.set(x, y, R[0]); s.hf[i] = 0.45; return; }   // (the joint, a hairline)
    let t = 0.5 + (N[i] - 0.5) * 0.26 + (K.hash2(Math.floor(x / S), Math.floor(y / S), seed + 7) - 0.5) * 0.1;
    const v = Math.abs(V[i] - 0.5); if (v < 0.015) t -= 0.14 * (1 - v / 0.015);   // (a vein)
    if (e < 1) t += lx === 1 || ly === 1 ? 0.05 : -0.04;                        // (the bevel)
    s.set(x, y, at(Math.max(0, Math.min(1, t)))); s.hf[i] = 0.9 + (N[i] - 0.5) * 0.06;
  });
  return { normal: 0.6 };
}
/** the reed town's brick (docs/art-critic-pass-stone.md, the Reedholm Undercroft): narrow bricks in stretcher bond, four
 * texels a course and ten or so long, each its own tone of a dark fen red in a narrow band, a pale lime mortar; lime-wash
 * over it in patches, flaking at their edges so the brick shows through; a damp bloom here and there. `R` the brick, `M`
 * the mortar, `L` the wash, `wash` how much of the wall it covers (0…1) */
function fenBrick(s, K, R, M, L, wash, seed) {
  const w = s.w, h = s.h, CH = 4, N = K.field(w, h, 3, 3, seed, { oct: 3 }), D = K.field(w, h, 5, 5, seed + 3, { oct: 2 }), at = (t) => R[Math.max(0, Math.min(R.length - 1, Math.round(t * (R.length - 1))))];
  s.each((x, y, i) => {
    const row = Math.floor(y / CH), ly = y % CH, off = (row % 2) * 5 + Math.floor(K.hash2(row, 1, seed + 5) * 2), BL = 10, lx = (x + off) % BL, k = Math.floor((x + off) / BL);
    const mortar = ly === CH - 1 || lx === BL - 1;
    let col, hf;
    if (mortar) { col = M; hf = 0.08; }
    else {
      let t = 0.32 + K.hash2(row, k, seed + 7) * 0.4 + (N[i] - 0.5) * 0.12;
      if (ly === 0) t += 0.1;                                                          // (each brick lit along its top)
      if (K.hash2(x, y, seed + 9) > 0.94) t -= 0.14;
      col = at(Math.max(0, Math.min(1, t))); hf = 0.55 + (ly === 0 ? 0.25 : 0) + (N[i] - 0.5) * 0.1;
    }
    // the lime-wash: where the low field is high, a pale coat over brick and joint alike, its edge ragged, the odd flake off
    const c = (D[i] - (1 - wash)) / 0.12;
    if (c > 0 && K.hash2(x >> 1, y >> 1, seed + 11) > 0.18 - Math.min(0.15, c * 0.05)) { const l = Math.min(0.9, 0.45 + c * 0.25); col = K.mixColor(col, L[(K.hash2(x, y >> 1, seed + 13) > 0.6) ? 1 : 0], l); hf = Math.max(hf, 0.5); }
    else if (N[i] < 0.26) col = K.mixColor(col, '#1c1814', 0.28);                     // (the damp coming through)
    s.set(x, y, col); s.hf[i] = hf;
  });
  return { normal: 1.8 };
}
/** the fen brick paviors (the Undercroft's floor): bricks on edge in a herringbone, two by one, a dull red-brown gone dark
 * with the damp and the boots, mud in the joints */
function fenPavers(s, K, R, MUD, seed) {
  const w = s.w, h = s.h, N = K.field(w, h, 4, 4, seed, { oct: 3 }), at = (t) => R[Math.max(0, Math.min(R.length - 1, Math.round(t * (R.length - 1))))];
  const U = 4;   // (a cell four texels: a brick two cells by one, half a unit by a quarter; the lay's lattice (1, 1), (2, −2) cells wraps at 16)
  s.each((x, y, i) => {
    const cx = Math.floor(x / U), cy = Math.floor(y / U), r = (((cx - cy) % 4) + 4) % 4, px = x % U, py = y % U;
    let horiz, lx, ly, id;
    if (r <= 1) { horiz = true; lx = r * U + px; ly = py; const k = (cx - r + cy) / 2, m = (cx - r - cy) / 4; id = (((k % 16) + 16) % 16) * 31 + ((m % 4) + 4) % 4; }
    else { horiz = false; const e = r === 2 ? 1 : 0; lx = px; ly = e * U + py; const k = cx - 2 + (cy + 1 - e - (cx - 2)) / 2, m = (cx - 2 - (cy + 1 - e)) / 4; id = 1000 + (((k % 16) + 16) % 16) * 31 + ((m % 4) + 4) % 4; }
    const L = horiz ? 2 * U : U, Hh = horiz ? U : 2 * U;
    if (lx === L - 1 || ly === Hh - 1) { s.set(x, y, MUD); s.hf[i] = 0.1; return; }
    let t = 0.3 + K.hash2(id, 1, seed + 3) * 0.42 + (N[i] - 0.5) * 0.16;
    if (ly === 0 || lx === 0) t += 0.07;
    if (K.hash2(x >> 2, y >> 2, seed + 7) > 0.84) t -= 0.12;   // (worn dark by the boots)
    s.set(x, y, at(Math.max(0, Math.min(1, t)))); s.hf[i] = 0.6 + (ly === 0 ? 0.2 : 0) + (N[i] - 0.5) * 0.12;
  });
  return { normal: 1.6 };
}
/** peat cut with a spade (the Undercroft's near sills, dug out of the fen's peat and left): dark fibrous brown in cut
 * blocks, each course a spade's depth with its cut face a shade lighter at the top, root threads paler through it */
function fenPeat(s, K, R, seed) {
  const w = s.w, h = s.h, N = K.field(w, h, 8, 3, seed, { oct: 3 }), F = K.field(w, h, 24, 4, seed + 1, { oct: 2 }), at = (t) => R[Math.max(0, Math.min(R.length - 1, Math.round(t * (R.length - 1))))];
  s.each((x, y, i) => {
    const row = Math.floor(y / 8), ly = y % 8, off = Math.floor(K.hash2(row, 3, seed + 3) * 16), lx = (x + off) % 16;
    if (ly === 7 || lx === 15) { s.set(x, y, R[0]); s.hf[i] = 0.1; return; }   // (between the cut blocks)
    let t = 0.35 + K.hash2(row, Math.floor((x + off) / 16), seed + 5) * 0.2 + (N[i] - 0.5) * 0.3 + (F[i] > 0.66 ? 0.18 : 0);   // (the fibre)
    if (ly <= 1) t += 0.12;
    if (K.hash2(x, y, seed + 9) > 0.985) t += 0.4;   // (a root thread, pale)
    s.set(x, y, at(Math.max(0, Math.min(1, t)))); s.hf[i] = 0.5 + (N[i] - 0.5) * 0.3 + (ly <= 1 ? 0.2 : 0);
  });
  return { normal: 1.6 };
}
/** reed matting (the Undercroft's floor, the eel traps' wicker): split reed in a basket weave, four strands a block, each
 * block across its neighbours, pale straw gone grey-brown, darker where it's worn */
function reedWeave(s, K, R, seed) {
  const w = s.w, h = s.h, B = 8, N = K.field(w, h, 4, 4, seed, { oct: 2 }), at = (t) => R[Math.max(0, Math.min(R.length - 1, Math.round(t * (R.length - 1))))];
  s.each((x, y, i) => {
    const across = ((Math.floor(x / B) + Math.floor(y / B)) & 1) === 0, q = across ? y % 2 : x % 2, along = across ? x % B : y % B;
    let t = 0.5 + (q ? -0.18 : 0.1) + (N[i] - 0.5) * 0.25 + (K.hash2(across ? y : x, Math.floor((across ? x : y) / B), seed + 3) - 0.5) * 0.18;
    if (along === 0 || along === B - 1) t -= 0.16;   // (where a strand goes under)
    s.set(x, y, at(Math.max(0, Math.min(1, t)))); s.hf[i] = q ? 0.4 : 0.75;
  });
  return { normal: 1.4 };
}
// cinders, cobbles in charcoal without their moss, red sand as rust-stained mud, red rock iron-dark, dry grass ash-grey, ash a step darker;
// and the dungeons' stone for the Reach's other sites and the Fens' kits (below).
let reachLib = null;
// (a PROTOTYPE, docs/dream-region-proposal.md) the Lampdream's lawn: the Vale's grass remembered too even, mown in stripes
// nobody mowed, its green drained toward the lamp's straw, nothing growing in it (Luminati grows its tufts on its own
// grass tops alone, so this top stands bare: the critic's round 1, the ground's speckle read as a summer meadow)
registerTextureSet((K) => {
  const P = (a) => a.map((c) => K.parseColor(c)), at = (R, t) => R[Math.max(0, Math.min(R.length - 1, Math.round(t * (R.length - 1))))];
  // (round 3: the flat olive read as unfinished. A lawn mown in a pattern that repeats too perfectly: a check of two-unit
  // squares, each mown the other way, its stripes plain to see; blades in it; a step lighter, sage not mud)
  const LAWN = P(['#56624a', '#5e6a50', '#667258', '#6e7a5e', '#768266', '#7e8a6c', '#86926f']);
  return {
    dream_lawn: { px: [64, 64], normalScale: 0.55, gen: (s) => {
      const N = K.field(s.w, s.h, 8, 8, 1301, { oct: 2 });
      s.each((x, y, i) => {
        const cell = (Math.floor(x / 32) + Math.floor(y / 32)) % 2, along = cell ? x : y, stripe = Math.floor(along / 8) % 2, blade = K.hash2(x, y, 1303), tip = blade > 0.82 ? 0.1 : blade < 0.12 ? -0.07 : 0;
        s.set(x, y, at(LAWN, 0.5 + (cell ? 0.1 : -0.06) + (stripe ? 0.06 : -0.05) + (N[i] - 0.5) * 0.08 + tip)); s.hf[i] = 0.3 + tip * 2 + (stripe ? 0.08 : 0);
      });
      return { normal: 0.9 };
    } },
  };
});
registerTextureSet((K) => {
  const P = (a) => a.map((c) => K.parseColor(c)), at = (R, t) => R[Math.max(0, Math.min(R.length - 1, Math.round(t * (R.length - 1))))];
  const lum = (c) => (0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2]) / 255;
  // (post: a touch after the ramp, per pixel, with t the pixel's place on it: the dungeons' bronze joints, glowing cracks,
  // wet sheen and slime, below)
  const recolor = (src, R, post = null) => (s, ctx) => {
    const p = (reachLib ||= new TextureLibrary({ seed: 7 })).pixels(src); if (!p) return {};
    const { width: w, height: h } = p.color, L = new Float32Array(w * h); let lo = 1, hi = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const l = lum(p.color.get(x, y)); L[y * w + x] = l; lo = Math.min(lo, l); hi = Math.max(hi, l); }
    s.each((x, y, i) => { const t = (L[i] - lo) / Math.max(1e-3, hi - lo); s.set(x, y, at(R, t)); s.hf[i] = p.height[i]; post?.(s, x, y, i, t, ctx); });
    return { normal: 2.2 };
  };
  // (the owner, 2026-11-16, from the phone at dawn: "Cinder reach is too dark at dawn.. check other times too": the
  // ground ramps had been painted near charcoal, a third of the Vale's grass, and outside Ashgate's gate the world band's
  // mean was 10–28 from dusk to dawn against the Vale's 39–66. Ash is pale; the ground lifted toward a mid ash grey
  // (LIFT), the slag brick left dark so the town still stands black on it)
  const LIFT = (a) => a.map((c) => { const k = new THREE.Color(c).multiplyScalar(1.55).lerp(new THREE.Color('#8e877c'), 0.2); return '#' + k.getHexString(); });
  const SLAG = P(['#0c0b0e', '#141318', '#1c1a20', '#25222a', '#2f2b33', '#3b363d', '#4a4348']), MORTAR = P(['#3a3532', '#4e4743', '#625a54']);
  const RUST = P(['#3a1a10', '#5a2814']), GLASS = P(['#2c4a4c', '#3e6662']);
  const BRONZE_J = P(['#6a4e24', '#8a6a34']), FORGE_M = K.parseColor('#1a1614'), FORGE_S = P(['#141212', '#1c1918', '#26221f', '#302a27', '#3c3430', '#4a403a']);
  const EMBER = P(['#e8501a', '#ffa040']), WET = P(['#9aacb4', '#8a8a70']), SLIME = P(['#5a7a24', '#6e8e2c']);
  const T = {
    // black slag brick in ash-grey mortar, rust weeping here and there, a fleck of slag glass
    slag_brick: { px: [32, 32], normalScale: 0.6, gen: (s, ctx) => {
      const r = K.genStoneBrick(s, ctx), N = K.field(s.w, s.h, 4, 4, ctx.seed + 41, { oct: 2 });
      s.each((x, y, i) => {
        const l = lum(s.get(x, y)), q = K.hash2(x, y, ctx.seed + 43);
        if (s.hf[i] <= 0.001) { s.set(x, y, MORTAR[q < 0.3 ? 0 : N[i] > 0.6 ? 2 : 1]); return; }
        let col = at(SLAG, Math.min(1, l * 1.25));
        if (N[i] > 0.84 && K.hash2(x, y >> 1, ctx.seed + 44) < 0.7) col = K.mixColor(col, RUST[N[i] > 0.92 ? 1 : 0], 0.32);
        if (q > 0.985) col = GLASS[q > 0.995 ? 1 : 0];
        s.set(x, y, col);
      });
      return r;
    } },
    // rust-red tile under drifts of soot
    roof_rust: { px: [32, 32], normalScale: 0.7, gen: (s, ctx) => {
      const r = K.genClayRoof(s, ctx, ['#1e0f0c', '#36180f', '#552517', '#73341e', '#8e4826', '#a65e34']), N = K.field(s.w, s.h, 3, 3, ctx.seed + 51, { oct: 3 });
      s.each((x, y, i) => { if (N[i] > 0.6) s.set(x, y, K.mixColor(s.get(x, y), '#1a1514', Math.min(0.6, (N[i] - 0.6) * 2.2))); });
      return r;
    } },
    // (the final pass) Thornwick's clay tile, old: Luminati's red tile's courses in a dulled brown-red, lichen grey-green
    // in patches (convert.js REGION_LOOK vale.redRoof; art-critic-pass-19 #10)
    roof_oldtile: { px: [32, 32], normalScale: 0.7, gen: (s, ctx) => {
      const r = K.genClayRoof(s, ctx, ['#2e201b', '#47312a', '#5f4136', '#775144', '#8c6150', '#9e715d']), N = K.field(s.w, s.h, 3, 3, ctx.seed + 57, { oct: 3 });
      s.each((x, y, i) => { if (N[i] > 0.62) s.set(x, y, K.mixColor(s.get(x, y), '#5e6250', Math.min(0.45, (N[i] - 0.62) * 1.8))); });
      return r;
    } },
    // (v1.167) Rookstead's turf roofs (world doc §3.8: a clan steading, turf-roofed longhouses; convert.js REGION_LOOK):
    // Luminati's thatch courses laid in sod, a dark olive in the joints to a dry green-brown on the strands
    roof_turf: { px: [32, 32], normalScale: 0.7, gen: recolor('roof_thatch', P(['#1b1b12', '#272818', '#33361e', '#404324', '#4c4f2a', '#595a30', '#666337', '#736b3e'])) },   // (round 2: browner, the day's light read it as lawn)
    cinder_earth: { px: [64, 64], normalScale: 0.6, gen: recolor('cracked_earth', P(LIFT(['#121011', '#1b1817', '#25211f', '#302a27', '#3c3530', '#4a413a', '#5a4f46', '#6c5f53']))) },
    cinder_cobble: { px: [64, 64], normalScale: 0.7, gen: recolor('cobblestone', P(LIFT(['#141317', '#1d1c21', '#28262c', '#333038', '#3f3b43', '#4c4750', '#5c5660']))) },
    rust_mud: { px: [64, 64], normalScale: 0.5, gen: recolor('red_sand', P(LIFT(['#200d09', '#33150d', '#481f11', '#5e2a16', '#73361c', '#874424', '#9a5430']))) },
    // (round 2: Luminati's red rock and dry grass were the loudest things in the frame, orange and yellow; here the red
    // rock is iron-stained and dark, the scrub dried to an ash-dusted olive grey)
    rust_rock: { px: [64, 64], normalScale: 0.65, gen: recolor('redrock', P(LIFT(['#1c0e0b', '#2a1510', '#3a1d14', '#4a2618', '#5a301e', '#6a3a24', '#7a4630']))) },
    ash_scrub: { px: [64, 64], normalScale: 0.5, gen: recolor('dry_grass', P(LIFT(['#1e1c19', '#2a2722', '#36322b', '#433d33', '#4f483b', '#5c5444', '#6a604e']))) },
    // (round 4: Luminati's ash, near white in its drifts, beside the cinder earth read as a mosaic of pale tiles: a
    // step darker, still the lightest ground in the Reach)
    ash_drift: { px: [64, 64], normalScale: 0.5, gen: recolor('ash', P(LIFT(['#262422', '#33302d', '#413d39', '#504b46', '#5f5953', '#6f6860', '#80786f', '#91897e']))) },
    // ── the dungeons' stone (docs/art-critic-pass-reach.md part 2; docs/art-critic-pass-fens-dungeons.md): mid values all,
    // as underground's dim violet fill takes dark stone to black (the pithead's round 3; round 2 here lifted the forge's
    // flags, the mud and the Fens' flags a third)
    // the Forgehall's floor: the empire's flags, dark warm stone, bronze in the joints
    forge_flag: { px: [64, 64], normalScale: 0.6, gen: recolor('stone_tiles', P(['#3a3430', '#4c4440', '#5e554e', '#70665c', '#82776a', '#948878', '#a69a88']), (s, x, y, i, t) => { if (t < 0.12) s.set(x, y, BRONZE_J[(x + y) & 1]); }) },
    // its walls: black dressed stone, a bronze course every second row of blocks
    forge_stone: { px: [32, 32], normalScale: 0.6, gen: (s, ctx) => {
      const r = K.genStoneBrick(s, ctx);
      s.each((x, y, i) => { const l = lum(s.get(x, y)); s.set(x, y, s.hf[i] <= 0.001 ? (y % 16 < 8 ? BRONZE_J[1] : FORGE_M) : at(FORGE_S, Math.min(1, l * 1.2))); });
      return r;
    } },
    // the deep forges and the Magma Vault: broken black rock, fire in its cracks (the cracks lit: an emissive mask)
    magma_floor: { px: [64, 64], normalScale: 0.7, emissive: true, gen: recolor('basalt', P(['#1e1a1a', '#2a2422', '#38302c', '#463c36', '#544840', '#62564c', '#706252']), (s, x, y, i, t, ctx) => {
      if (t < 0.16 && K.hash2(x >> 1, y >> 1, ctx.seed + 9) < 0.7) { const c = EMBER[t < 0.08 ? 1 : 0]; s.set(x, y, c); s.emissive().set(x, y, c); } }) },
    // the Fens' (world doc §3.2): the Toadking's mud, black and olive, a wet glint; the locks' slick blue-grey flags;
    // Vat Seven's flags stained sick green, slime in the joints; the abbey's pale cloister stone gone green-grey
    fen_mud: { px: [64, 64], normalScale: 0.5, gen: recolor('dirt', P(['#2c271e', '#3a3428', '#4a4232', '#5a503c', '#6a5e46', '#7a6c52', '#8a7a5e']), (s, x, y, i, t, ctx) => { if (K.hash2(x, y, ctx.seed + 5) > 0.985) s.set(x, y, WET[1]); }) },
    // (step 9) the Drowned Mole's sea walls: irregular granite flags a unit or so across (the inn's layout), warm wet grey,
    // dark joints with the sea's green in them (convert.js 'µ': the locks' blue tile grid read as a bathroom floor)
    mole_flag: { px: [64, 64], normalScale: 0.8, gen: (s) => tavernFlags(s, K, P(['#23272a', '#4b4a46', '#57554f', '#625f58', '#6d6961', '#78736a', '#837d73']), true) },
    wet_flag: { px: [64, 64], normalScale: 0.6, gen: recolor('stone_tiles', P(['#2c3438', '#3a454a', '#4a565c', '#5a676e', '#6a7880', '#7c8a92', '#909ea4']), (s, x, y, i, t, ctx) => { if (t > 0.7 && K.hash2(x, y, ctx.seed + 5) > 0.93) s.set(x, y, WET[0]); }) },
    sick_flag: { px: [64, 64], normalScale: 0.6, gen: recolor('stone_tiles', P(['#2c3224', '#3a422e', '#4a5438', '#5a6544', '#6a7650', '#7a865c', '#8a9668']), (s, x, y, i, t, ctx) => { if (t < 0.14 && K.hash2(x >> 1, y >> 1, ctx.seed + 7) < 0.8) s.set(x, y, SLIME[(x + y) & 1]); }) },
    abbey_flag: { px: [64, 64], normalScale: 0.6, gen: recolor('stone_tiles', P(['#2e3430', '#3e4540', '#4f5650', '#606860', '#717970', '#838a80', '#969c90'])) },
    // (round 2: underground's fill is a dim violet, and the charcoal cobbles of the Ashgate square read black there, the
    // yards' world band 26 → 19 with them, the foes in Assay grey lost on it: the dungeons' cobbles a mid warm grey)
    dun_cobble: { px: [64, 64], normalScale: 0.7, gen: recolor('cobblestone', P(['#3c3834', '#4e4944', '#625b54', '#766e65', '#8a8177', '#9e948a', '#b2a89c'])) },
    // the Shuttered Inn (docs/tavern-dungeon.md, the owner's reference): warm grey-buff flagstones, dark joints; a worn,
    // sooted flag among them; walls of big dressed blocks in grey-buff stone, dark mortar; dark oak along their tops
    // (round 2: irregular flags a unit or so across, about twice stone_tiles', in wide dark joints, neighbours close in
    // tone, the art critic: "a tight diamond grid of mottled squares reads as checkerboard noise". Both flags share one
    // layout, so a worn tile meets a clean one joint to joint)
    tavern_flag: { px: [64, 64], normalScale: 0.8, gen: (s) => tavernFlags(s, K, P(['#40362c', '#6b5e4f', '#7b6d5c', '#897a67', '#968571', '#a1907b', '#ae9d87']), false) },   // (round 5: a step toward umber)
    tavern_flag_worn: { px: [64, 64], normalScale: 0.8, gen: (s) => tavernFlags(s, K, P(['#332c27', '#5a5148', '#675d52', '#73685c', '#7e7366', '#897d70', '#968a7c']), true) },
    // (big dressed blocks, a course three-quarters of a unit high, half a figure's height to a block as in the reference,
    // Luminati's stone_brick's courses half that: painted here, K has no block layout)
    tavern_wall: { px: [48, 48], normalScale: 0.85, gen: (s, ctx) => ashlar(s, ctx, K, P(['#3c3631', '#4e4741', '#605850', '#726960', '#857a6e', '#978b7d', '#a99d8d', '#bbb09e']), ['#2c2622', '#231e1b'], ['#8a7a64', '#6e7480']) },
    // the Haddow Crypt (docs/crypt-dungeon.md): pale cool limestone ashlar in a light mortar, worn smooth; pale slabs
    // underfoot, the family's ledger stones among them, a name and a border cut in each; the ossuary's walls of bones
    crypt_wall: { px: [48, 48], normalScale: 0.75, gen: (s, ctx) => ashlar(s, ctx, K, P(['#857967', '#998b76', '#ae9e87', '#c1b097', '#d3c1a3', '#ddcdb1', '#e6d8be', '#eee3cc']), ['#7a6c58', '#6c5f4d'], ['#b09e7c', '#9a9a94']) },   // (round 4: warm grey joints)   // (round 2: warm pale limestone, a clear step over the floor)
    crypt_top: { px: [32, 32], normalScale: 0.3, gen: (s) => { const N = K.field(s.w, s.h, 4, 4, 965, { oct: 2 }), R = P(['#8c8474', '#9a917f', '#a89e8b', '#b5ab97', '#c1b7a2']); s.each((x, y, i) => { s.set(x, y, at(R, Math.max(0, Math.min(1, 0.5 + (N[i] - 0.5) * 0.6)))); s.hf[i] = 0.6; }); return { normal: 1 }; } },   // (the walls' coping, pale: round 2, "the tops read flat and dark")
    crypt_sill: { px: [48, 48], normalScale: 0.75, gen: (s, ctx) => ashlar(s, ctx, K, P(['#5e5242', '#6c5f4c', '#7a6a55', '#887661', '#95826c', '#a18d77', '#ab9781', '#b4a08a']), ['#5a4c3c', '#504334'], ['#8a7a5e', '#7e7466']) },   // (round 11: the wall's hue at two-thirds, not a cold grey)   // (the near sills, a quarter darker: round 5)
    crypt_sill_top: { px: [32, 32], normalScale: 0.3, gen: (s) => { const N = K.field(s.w, s.h, 4, 4, 967, { oct: 2 }), R = P(['#867d6c', '#938b78', '#a09784', '#ada390', '#b8ae9a']); s.each((x, y, i) => { s.set(x, y, at(R, Math.max(0, Math.min(1, 0.5 + (N[i] - 0.5) * 0.6)))); s.hf[i] = 0.6; }); return { normal: 1 }; } },
    dock_deck: { px: [64, 64], normalScale: 0.85, gen: (s) => dockPlanks(s, K, P(['#22190f', '#6c5a47', '#776450', '#826e59', '#8c7762', '#97816b', '#a28b74'])) },
    dock_deck_ns: { px: [64, 64], normalScale: 0.85, gen: (s) => dockPlanks(s, K, P(['#22190f', '#6c5a47', '#776450', '#826e59', '#8c7762', '#97816b', '#a28b74']), true) },   // (the same planks laid north–south: a bridge walked east–west, convert.js 'ӂ', the final pass)   // (round 3: warmer than the water)   // (a wharf's planks, weathered grey-brown, the warmth left to the lamps: docks round 1)
    dock_side: { px: [32, 32], normalScale: 0.6, gen: (s) => dockUnder(s, K) },
    // the ramparts' parapet (docs/ramparts-dungeon.md): the town wall's grey ashlar, its top flagged
    rampart_wall: { px: [48, 48], normalScale: 0.8, gen: (s, ctx) => ashlar(s, ctx, K, P(['#4a4c50', '#56585c', '#626468', '#6e7074', '#7a7c80', '#86888b', '#909295', '#9a9c9e']), ['#3e3f42', '#35363a'], ['#7e7a72', '#727a80']) },
    rampart_cobble: { px: [64, 64], normalScale: 0.6, gen: recolor('cobblestone', P(['#46423c', '#55504a', '#615b54', '#6c665e', '#777068', '#817a71', '#8b847a'])) },   // (round 2: a tenth lighter, dark foes kept their outline)   // (round 1: Luminati's cobbles through a narrow grey ramp, no moss)
    rampart_top: { px: [64, 64], normalScale: 0.7, gen: (s) => tavernFlags(s, K, P(['#36383b', '#66686b', '#717376', '#7c7e81', '#87898b', '#929496', '#9c9ea0']), false) },
    crypt_flag: { px: [64, 64], normalScale: 0.7, gen: (s) => tavernFlags(s, K, P(['#312a23', '#655b4d', '#71675a', '#7c7062', '#877a6b', '#928574', '#9d8f7d']), false) },   // (round 11: a little more spread between the flags, the joints darker)   // (round 8: warmer and a sixth lighter, the joints darker)   // (round 4: the flags' spread narrowed, so the ledger stones stand out)   // (round 1: a step darker and warmer than the tombs' pale stone, so they stand off it)
    crypt_ledger: { px: [64, 64], normalScale: 0.8, gen: (s) => ledgerStone(s, K, P(['#36312b', '#706757', '#82786a', '#928879', '#9f9582', '#aca290', '#b8ae9b'])) },   // (round 1: a fifth lighter than the flags round it, so they're seen)
    // the carving stone (the tombs, their likenesses, the arches, the tablets): a fine pale limestone, its grain soft, a
    // fleck or a pit here and there (painted: Luminati's limestone isn't in the library the recolours draw on)
    crypt_cap: { px: [32, 32], normalScale: 0.35, gen: (s) => {
      const N = K.field(s.w, s.h, 4, 4, 961, { oct: 3 }), R = P(['#786c5a', '#887b67', '#978a75', '#a59782', '#b2a48e', '#bfb19a']);   // (round 11: a warm limestone: grey, the carved pieces read slate)
      s.each((x, y, i) => { let t = 0.35 + (N[i] - 0.5) * 0.5; const q = K.hash2(x, y, 963); if (q > 0.97) t -= 0.25; else if (q < 0.02) t += 0.2; s.set(x, y, at(R, Math.max(0, Math.min(1, t)))); s.hf[i] = 0.6 + (N[i] - 0.5) * 0.3; });
      return { normal: 1.4 };
    } },
    ossuary_wall: { px: [48, 48], normalScale: 1.0, gen: (s) => ossuaryBones(s, K) },
    // the cellar's rough rubble: stones of all sizes in thick dark mortar
    tavern_rubble: { px: [48, 48], normalScale: 0.9, gen: (s) => tavernRubble(s, K, P(['#4a433b', '#5c544a', '#6a6156', '#776d61', '#84796c', '#918577']), K.parseColor('#7e7468')) },   // (round 6: big stones, three or four to a wall's height, in a light mortar: the cobble read as bark)
    tavern_cap: { px: [32, 32], normalScale: 0.5, gen: recolor('wood_planks_dark', P(['#2a1c13', '#3a281b', '#4a3423', '#5a402b', '#6a4c33', '#7a583c'])) },   // (round 4: the wall tops a warm oak, not a black band)
    // the Seventh's Palace (v1.154, docs/art-critic-pass-palace.md): a polished floor, one marble slab a tile laid in a broad
    // checker (convert.js `checker`), honey and rose-grey, a vein wandering through each, a hairline joint, kept close in
    // tone so the fight's figures hold their outline on it; the yard's flags; walls of warm honey limestone, a step warmer
    // and paler than the crypt's; the carving stone a cream marble; the dado a red porphyry; the cloth a pale weave to be
    // tinted (the household's blue, the legions' colours); gold leaf
    palace_flag: { px: [64, 64], normalScale: 0.35, gen: (s) => marbleSlab(s, K, P(['#6a5a48', '#8c7a63', '#98866e', '#a4927a', '#ae9c84', '#b8a68e', '#c2b098']), 981) },
    palace_flag2: { px: [64, 64], normalScale: 0.35, gen: (s) => marbleSlab(s, K, P(['#5e4e46', '#76645c', '#806d65', '#8a766e', '#947f76', '#9e897f', '#a89288']), 987) },   // (round 1: a step nearer the honey, the checker quieter under the fight)
    palace_yard: { px: [64, 64], normalScale: 0.75, gen: (s) => tavernFlags(s, K, P(['#3a342c', '#6e665a', '#797064', '#847a6d', '#8f8476', '#9a8f80', '#a59a8a']), false) },
    palace_wall: { px: [48, 48], normalScale: 0.7, gen: (s, ctx) => ashlar(s, ctx, K, P(['#86705a', '#977f65', '#a88f72', '#b89f80', '#c6ad8d', '#d2ba99', '#dcc5a6', '#e4cfb2']), ['#7e6a54', '#706048'], ['#c09a6a', '#a8a090']) },
    palace_top: { px: [32, 32], normalScale: 0.3, gen: (s) => { const N = K.field(s.w, s.h, 4, 4, 991, { oct: 2 }), R = P(['#968a76', '#a49882', '#b2a58e', '#beb19a', '#c9bca4']); s.each((x, y, i) => { s.set(x, y, at(R, Math.max(0, Math.min(1, 0.5 + (N[i] - 0.5) * 0.6)))); s.hf[i] = 0.6; }); return { normal: 1 }; } },
    palace_sill: { px: [48, 48], normalScale: 0.6, gen: (s, ctx) => ashlar(s, ctx, K, P(['#6e5e4c', '#7c6a56', '#8a7660', '#98836b', '#a58f76', '#b09a81', '#b9a38a', '#c1ab92']), ['#6a5a48', '#5e503f'], ['#9a8262', '#8a8276']) },   // (round 1: a honey stone a step under the walls, not a fort's brown)
    palace_sill_top: { px: [32, 32], normalScale: 0.3, gen: (s) => { const N = K.field(s.w, s.h, 4, 4, 993, { oct: 2 }), R = P(['#86796a', '#938676', '#a09382', '#ad9f8e', '#b8ab98']); s.each((x, y, i) => { s.set(x, y, at(R, Math.max(0, Math.min(1, 0.5 + (N[i] - 0.5) * 0.6)))); s.hf[i] = 0.6; }); return { normal: 1 }; } },
    palace_cap: { px: [32, 32], normalScale: 0.3, gen: (s) => {
      const N = K.field(s.w, s.h, 3, 3, 995, { oct: 3 }), R = P(['#857d70', '#978f82', '#a9a193', '#b9b1a3', '#c7bfb1', '#d3cbbd']);
      s.each((x, y, i) => { let t = 0.45 + (N[i] - 0.5) * 0.4; if (K.hash2(x, y, 997) > 0.985) t -= 0.18; s.set(x, y, at(R, Math.max(0, Math.min(1, t)))); s.hf[i] = 0.7 + (N[i] - 0.5) * 0.2; });
      return { normal: 1.0 };
    } },
    palace_porphyry: { px: [32, 32], normalScale: 0.3, gen: (s) => {
      const N = K.field(s.w, s.h, 4, 4, 999, { oct: 3 }), R = P(['#2e1a18', '#3c2220', '#4a2b27', '#58342f', '#663e37', '#744840']);
      s.each((x, y, i) => { let t = 0.45 + (N[i] - 0.5) * 0.5; const q = K.hash2(x, y, 1001); if (q > 0.96) t += 0.35; s.set(x, y, at(R, Math.max(0, Math.min(1, t)))); s.hf[i] = 0.8; });
      return { normal: 0.8 };
    } },
    palace_weave: { px: [32, 32], normalScale: 0.45, gen: (s) => {
      const R = P(['#a8a49c', '#b8b4ac', '#c6c2ba', '#d2cec6', '#dcd8d0']);
      s.each((x, y, i) => { const w = ((x + (y >> 1)) & 1) ? 0.62 : 0.42, t = w + (K.hash2(x >> 2, y >> 2, 1003) - 0.5) * 0.18; s.set(x, y, at(R, Math.max(0, Math.min(1, t)))); s.hf[i] = 0.5 + (w - 0.5); });
      return { normal: 0.9 };
    } },
    // water indoors (docs/water-indoors.md): the Canal Locks' own stone, a pale blue-grey ashlar gone green at the
    // waterline, weed hanging below it; the Drowned Abbey's pale stone above its flood line, darker and weeded under it
    // (two units high so a back wall shows its line once); the coping along a channel's banks; the garth's drowned turf
    fen_wall: { px: [48, 96], normalScale: 0.8, gen: (s, ctx) => { ashlar(s, ctx, K, P(['#4c555c', '#5a646c', '#68727b', '#76808a', '#848e97', '#929ba3', '#a0a8af', '#adb4ba']), ['#3c444a', '#343b40'], ['#7f8b78', '#8a909c']); waterlined(s, K, ctx, FEN_WL); return { normal: 2.2 }; } },
    abbey_wall: { px: [48, 96], normalScale: 0.75, gen: (s, ctx) => { ashlar(s, ctx, K, P(['#6c6962', '#7c7870', '#8c877e', '#9b968c', '#aaa59a', '#b8b3a8', '#c5c0b5', '#d1ccc1']), ['#66625b', '#5a5650'], ['#a9a690', '#9aa0a4']); waterlined(s, K, ctx, ABBEY_WL); return { normal: 2.2 }; } },
    fen_cap: { px: [32, 32], normalScale: 0.35, gen: (s) => { const N = K.field(s.w, s.h, 4, 4, 1011, { oct: 2 }), R = P(['#5e666c', '#6c757b', '#7a838a', '#889198', '#959ea4']); s.each((x, y, i) => { s.set(x, y, at(R, Math.max(0, Math.min(1, 0.5 + (N[i] - 0.5) * 0.7 - (K.hash2(x, y, 1013) > 0.95 ? 0.3 : 0))))); s.hf[i] = 0.6 + (N[i] - 0.5) * 0.2; }); return { normal: 1 }; } },
    drowned_turf: { px: [64, 64], normalScale: 0.4, gen: recolor('grass_dark', P(['#1c2214', '#262e19', '#30391e', '#3a4524', '#44502a', '#4e5c30', '#586737'])) },
    palace_gilt: { px: [32, 32], normalScale: 0.4, gen: (s) => {
      const N = K.field(s.w, s.h, 4, 4, 1005, { oct: 2 }), R = P(['#6a4a18', '#86601e', '#a07826', '#ba922e', '#d2aa40', '#e2c058', '#eed272']);
      s.each((x, y, i) => { const t = 0.55 + (N[i] - 0.5) * 0.6 + (K.hash2(x, y, 1007) > 0.93 ? 0.25 : 0); s.set(x, y, at(R, Math.max(0, Math.min(1, t)))); s.hf[i] = 0.6 + (N[i] - 0.5) * 0.3; });
      return { normal: 1.0 };
    } },
    // ── the Reedholm Undercroft (docs/dungeon-looks-plan.md item 6, docs/art-critic-pass-stone.md): the reed town's narrow
    // dark-red brick in a lime mortar, lime-washed in patches; its dressings (the piers' faces, the arches, the cornice) the
    // same brick under a heavier wash; the brick paviors underfoot in a herringbone; the near sills cut in peat; the bone
    // room's bones packed in peat; split reed woven into mats
    fen_brick: { px: [48, 48], normalScale: 0.8, gen: (s) => fenBrick(s, K, P(['#3a1c16', '#4a231b', '#5a2b20', '#683326', '#763b2b', '#844531']), K.parseColor('#8a7f6e'), P(['#b7ad98', '#a69d8a']), 0.3, 1101) },
    fen_lime: { px: [32, 32], normalScale: 0.6, gen: (s) => fenBrick(s, K, P(['#4a2a20', '#5c3326', '#6c3d2d', '#7a4634']), K.parseColor('#9a907e'), P(['#bdb39e', '#ada490']), 0.72, 1105) },
    fen_top: { px: [32, 32], normalScale: 0.4, gen: (s) => { const N = K.field(s.w, s.h, 4, 4, 1107, { oct: 2 }), R = P(['#3e2c24', '#4a362c', '#564034', '#614a3c']); s.each((x, y, i) => { s.set(x, y, at(R, Math.max(0, Math.min(1, 0.5 + (N[i] - 0.5) * 0.8)))); s.hf[i] = 0.6; }); return { normal: 1 }; } },
    fen_paver: { px: [64, 64], normalScale: 0.7, gen: (s) => fenPavers(s, K, P(['#4c3c32', '#58463a', '#634f42', '#6e584a', '#786252', '#836b5a']), K.parseColor('#31291f'), 1111) },   // (round 1: a dull brown-red a step lighter: the dark red floor swallowed the cult's maroon)
    fen_peat: { px: [32, 32], normalScale: 0.8, gen: (s) => fenPeat(s, K, P(['#1a120d', '#251a12', '#302217', '#3a2a1c', '#463322', '#523c28']), 1113) },
    fen_peat_top: { px: [32, 32], normalScale: 0.5, gen: (s) => fenPeat(s, K, P(['#221911', '#2c2117', '#36291c', '#403021', '#4a3826', '#3e4a28']), 1115) },
    fen_bones: { px: [48, 48], normalScale: 1.0, gen: (s) => { const r = ossuaryBones(s, K), PEAT = P(['#221810', '#2c2016']); s.each((x, y, i) => { if (s.hf[i] <= 0.2) s.set(x, y, PEAT[K.hash2(x >> 1, y >> 1, 1117) > 0.5 ? 1 : 0]); }); return r; } },
    reed_mat: { px: [32, 32], normalScale: 0.6, gen: (s) => reedWeave(s, K, P(['#4e4230', '#5e5038', '#6e5e42', '#7e6c4c', '#8c7a56', '#988660']), 1119) },
    // ── a counting house (item 9, the look `counting`): dressed pale stone, cool and fine-jointed, a clerk's office swept;
    // pale flags underfoot, one in seven scuffed by the stools; the near sills a step darker
    count_wall: { px: [48, 48], normalScale: 0.6, gen: (s, ctx) => ashlar(s, ctx, K, P(['#77777a', '#88888a', '#99989a', '#aaa9a8', '#b8b6b2', '#c4c1bb', '#cdcac3', '#d6d2ca']), ['#6e6c6a', '#646260'], ['#a8a296', '#9aa0a8']) },
    count_sill: { px: [48, 48], normalScale: 0.6, gen: (s, ctx) => ashlar(s, ctx, K, P(['#56565a', '#626266', '#6e6e72', '#7a7a7d', '#868588', '#908f91', '#99989a', '#a2a1a2']), ['#4e4e50', '#46464a'], ['#8a8478', '#7e8490']) },
    count_top: { px: [32, 32], normalScale: 0.3, gen: (s) => { const N = K.field(s.w, s.h, 4, 4, 1121, { oct: 2 }), R = P(['#8e8c88', '#9c9a96', '#aaa7a2', '#b6b3ad', '#c1beb7']); s.each((x, y, i) => { s.set(x, y, at(R, Math.max(0, Math.min(1, 0.5 + (N[i] - 0.5) * 0.6)))); s.hf[i] = 0.6; }); return { normal: 1 }; } },
    count_flag: { px: [64, 64], normalScale: 0.7, gen: (s) => tavernFlags(s, K, P(['#2e2c2a', '#575350', '#615d59', '#6b6762', '#75706b', '#7f7a74', '#89837c']), false) },   // (round 1: two steps down and warmer: the swept pale flags lit the office like a ward)
    count_flag_worn: { px: [64, 64], normalScale: 0.7, gen: (s) => tavernFlags(s, K, P(['#2a2826', '#4e4b48', '#585552', '#625f5b', '#6c6864', '#76716c', '#7f7a74']), true) },
  };
  // (H4, the Glass Keep and the Hospice Charnel: the palace and the crypt frozen, docs/heights-plan.md §4c) each of their
  // stones, cloths and gilt again under the cold: drained toward a blue-grey and a step paler, rime caught on what stands
  // proud (the texel's height high: a block's face, a carving's relief, the gilt's raised work) in white flecks and crusts,
  // and on the floors a glaze of ice in drifts by value noise. ICE_MAT (below) swaps them in for a frozen floor's pieces;
  // the floors' letters (convert.js KIT_LOOK.glasskeep, .iceossuary) name the _ice ones
  const rimed = (src, seed, { k = 0.5, rime = 0.12, glaze = 0 } = {}) => (s, ctx) => {
    const r = src.gen(s, ctx), N = K.field(s.w, s.h, 4, 4, seed, { oct: 2 });
    s.each((x, y, i) => {
      const c = s.get(x, y), l = (0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2]);
      let R = c[0] + (l - c[0]) * k, G = c[1] + (l - c[1]) * k, B = c[2] + (l - c[2]) * k;   // (drained)
      R = R * 0.88 + 6; G = G * 0.94 + 9; B = B * 1.05 + 15;                                 // (cooled, a touch paler: round 1's step paler and the snow over it went past the warm palace's light)
      const q = K.hash2(x, y, seed + 1), hf = s.hf[i] ?? 0.5;
      let m = 0; if (hf > 0.62 && q < rime * (1 + (N[i] - 0.5) * 2)) m = 0.7; else if (q < rime * 0.25) m = 0.45;   // (rime on what stands proud; a fleck anywhere)
      if (glaze && N[i] > 1 - glaze) m = Math.max(m, 0.35 + (N[i] - (1 - glaze)) * 1.2);                             // (the floor's ice, in drifts)
      if (m) { R += (232 - R) * m; G += (240 - G) * m; B += (250 - B) * m; }
      s.set(x, y, [Math.max(0, Math.min(255, R)), Math.max(0, Math.min(255, G)), Math.max(0, Math.min(255, B)), c[3] ?? 255]);
    });
    return r;
  };
  for (const [n, o] of Object.entries({ palace_flag: { glaze: 0.22 }, palace_flag2: { glaze: 0.22 }, palace_yard: { glaze: 0.3, rime: 0.18 }, palace_wall: { rime: 0.14 }, palace_top: { rime: 0.3, k: 0.4 },
    palace_sill: { rime: 0.12 }, palace_sill_top: { rime: 0.3 }, palace_cap: { rime: 0.16 }, palace_porphyry: { k: 0.35 }, palace_weave: { k: 0.3, rime: 0.2 }, palace_gilt: { k: 0.25, rime: 0.14 },
    crypt_flag: { glaze: 0.18 }, crypt_ledger: { glaze: 0.12 }, crypt_top: { rime: 0.3 }, crypt_sill: { rime: 0.12 }, crypt_sill_top: { rime: 0.3 }, crypt_cap: { rime: 0.14 }, crypt_wall: { rime: 0.14 }, ossuary_wall: { rime: 0.2, k: 0.4 } }))
    if (T[n]) T[n + '_ice'] = { ...T[n], gen: rimed(T[n], 1301 + n.length * 7, o) };
  return T;
});

// ── the Vale's stone (docs/dungeon-looks-plan.md items 1 and 2; docs/art-critic-pass-vale.md) ────────────────────────
// The Old Barrows a barrow: drystone, flat stones laid dry in courses under the mound's turf, its passages' floors packed
// earth and worn slabs set in it, the mouth's cut earth in its strata. Wickham Keep a keep: its curtain walls a honey-grey
// ashlar in lime mortar over a cobbled yard, its great hall limewashed plaster over worn flags strewn with rushes.
/** drystone: flat stones laid dry, long and thin, in courses (two or three to each half unit), no mortar, the gaps deep
 * shadow, a pinning chip in one now and then; each stone its own tone, lit along its top, lichen here and there. Every
 * course line falls on a half-unit (8 px) row, so a lip's band of it (`turf`: the mound's turf over the top course, its
 * grass hanging down) meets the wall's courses at whatever height a wall's top stands */
function drystone(s, K, R, seed, turf = 0) {
  const w = s.w, h = s.h, id = new Int32Array(w * h).fill(-1), st = [], SPLITS = [[3, 5], [5, 3], [4, 4], [3, 2, 3], [2, 3, 3], [3, 3, 2], [4, 4], [8]];
  for (let band = 0; band * 8 < h; band++) {
    const sp = SPLITS[Math.floor(K.hash2(band, 1, seed) * SPLITS.length)]; let y = band * 8;
    for (const ch of sp) {
      let x = Math.floor(K.hash2(band, y, seed + 1) * 12), n = 0;
      while (x < w + 12) { const L = (ch >= 5 ? 7 : 9) + Math.floor(K.hash2(y, n, seed + 2) * (ch >= 5 ? 9 : 14)); st.push({ x, y, w: L, h: ch, t: K.hash2(st.length, 3, seed + 3), lich: K.hash2(st.length, 5, seed + 4) < 0.18 }); x += L; n++; }
      y += ch;
    }
  }
  st.forEach((b, k) => { for (let dy = 0; dy < b.h - 1; dy++) for (let dx = 1; dx < b.w; dx++) { if ((dx === 1 || dx === b.w - 1) && (dy === 0 || dy === b.h - 2) && b.h > 2) continue; id[(b.y + dy) * w + ((b.x + dx) % w)] = k; } });
  const N = K.field(w, h, 6, 6, seed + 5, { oct: 3 }), at = (t) => R[Math.max(0, Math.min(R.length - 1, Math.round(t * (R.length - 1))))];
  const GAP = K.parseColor('#120e0b'), LICHEN = K.parseColor('#7c8462'), CHIP = R[2];
  s.each((x, y, i) => {
    const k = id[i];
    if (k < 0) { const chip = K.hash2(x >> 1, y, seed + 6) > 0.9; s.set(x, y, chip ? CHIP : GAP); s.hf[i] = chip ? 0.3 : 0; return; }
    const b = st[k], ly = y - b.y;
    let t = 0.26 + b.t * 0.5 + (N[i] - 0.5) * 0.22;
    if (ly === 0) t += 0.14; else if (ly >= b.h - 2) t -= 0.1;   // (lit along its top edge, shadowed under)
    if (K.hash2(x, y, seed + 7) > 0.96) t -= 0.14;
    let col = at(t);
    if (b.lich && N[i] > 0.55) col = K.mixColor(col, LICHEN, 0.3);
    s.set(x, y, col); s.hf[i] = 0.45 + 0.4 * Math.min(1, ly / 1.5) + (N[i] - 0.5) * 0.2;
  });
  if (turf) {
    // the turf over the top course: a band of dark grass and earth, its grass and roots hanging down the stones in strands
    const G = ['#1d2a14', '#2a3a1a', '#36481f', '#445826', '#55682e'].map((c) => K.parseColor(c)), EARTH = K.parseColor('#2a1f16');
    for (let x = 0; x < w; x++) {
      const top = turf + Math.floor(K.hash2(x >> 1, 9, seed + 8) * 2), hang = K.hash2(x >> 1, 11, seed + 9) < 0.3 ? 1 + Math.floor(K.hash2(x >> 1, 12, seed + 10) * 3) : 0;   // (round 4: fewer and shorter, in tufts two wide: long strands across a low wall's face read as iron bars)
      for (let y = 0; y < Math.min(h, top + hang); y++) {
        const i = y * w + x, inTurf = y < top;
        if (!inTurf && K.hash2(x, y, seed + 11) < 0.25) continue;   // (the strands broken)
        const g = inTurf ? (y === top - 1 && K.hash2(x, y, seed + 12) < 0.4 ? EARTH : G[Math.min(4, 1 + Math.floor(K.hash2(x, y, seed + 13) * 3) + (y === 0 ? 1 : 0))]) : G[Math.floor(K.hash2(x, y, seed + 14) * 3)];
        s.set(x, y, g); s.hf[i] = inTurf ? 0.9 - y * 0.05 : 0.7;
      }
    }
  }
  return { normal: 2.4 };
}
/** cut earth: the mound's soil in its strata, a dark topsoil, a brown loam, the chalk under it in lumps, the spade's cuts
 * down the face, a stone left in it here and there; `turf`: the grass over its top, the roots down through the topsoil */
function cutEarth(s, K, seed, turf = 0) {
  const w = s.w, h = s.h, N = K.field(w, h, 4, 3, seed, { oct: 3 }), M = K.field(w, h, 8, 8, seed + 1, { oct: 2 });
  const LAYERS = [['#2c2118', '#36291d', '#403023'], ['#4a3624', '#56402b', '#624a32'], ['#6a5034', '#77593a', '#846444'], ['#8c7a62', '#a09078', '#b4a68e']].map((l) => l.map((c) => K.parseColor(c)));
  const STONE = ['#5a554d', '#706a60', '#878074'].map((c) => K.parseColor(c)), G = ['#1d2a14', '#2a3a1a', '#36481f', '#445826'].map((c) => K.parseColor(c)), ROOT = K.parseColor('#1a130d');
  s.each((x, y, i) => {
    // the strata wander a little along the face; the cuts of the spade, short slanting streaks
    const d = (turf ? y : y + 16) + (N[i] - 0.5) * 7, layer = d < 10 ? 0 : d < 26 ? 1 : d < 40 ? 2 : (d < 44 ? 1 : 3);
    const L = LAYERS[layer], cut = ((x * 3 + y) % 11 === 0) && K.hash2(x >> 2, y >> 3, seed + 2) < 0.5;
    let k = M[i] > 0.62 ? 2 : M[i] < 0.3 ? 0 : 1; if (cut) k = Math.max(0, k - 1);
    let col = L[k], hf = 0.5 + (M[i] - 0.5) * 0.4;
    if (K.hash2(x >> 1, y >> 1, seed + 3) > 0.975) { col = STONE[Math.floor(K.hash2(x, y, seed + 4) * 3)]; hf = 0.85; }
    if (layer === 3 && M[i] > 0.7) { col = LAYERS[3][2]; hf = 0.8; }   // (the chalk in lumps)
    s.set(x, y, col); s.hf[i] = hf;
  });
  if (turf) for (let x = 0; x < w; x++) {
    const top = turf + Math.floor(K.hash2(x >> 1, 9, seed + 5) * 2), root = K.hash2(x, 3, seed + 6) < 0.14 ? 2 + Math.floor(K.hash2(x, 4, seed + 7) * 4) : 0;
    for (let y = 0; y < Math.min(h, top + root); y++) { const i = y * w + x; s.set(x, y, y < top ? G[Math.min(3, Math.floor(K.hash2(x, y, seed + 8) * 3) + (y === 0 ? 1 : 0))] : ROOT); s.hf[i] = y < top ? 0.9 : 0.35; }
  }
  return { normal: 2.0 };
}
/** a barrow's floor (round 2: the inn's rubble at a tile's size read as cobbles): big flat stones a unit and more across,
 * set in packed earth, a third of them worn away to the earth, the earth in wide joints between the rest */
function barrowSlabs(s, K, R, E) {
  const w = s.w, h = s.h, G = 3, cell = w / G, pts = [];
  for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) pts.push([(i + 0.2 + K.hash2(i, j, 1171) * 0.6) * cell, (j + 0.2 + K.hash2(i, j, 1172) * 0.6) * cell, K.hash2(i, j, 1173), K.hash2(i, j, 1174) < 0.3]);
  const N = K.field(w, h, 8, 8, 1175, { oct: 3 }), at = (A, t) => A[Math.max(0, Math.min(A.length - 1, Math.round(t * (A.length - 1))))];
  s.each((x, y, i) => {
    let d1 = 1e9, d2 = 1e9, k1 = 0;
    for (let k = 0; k < pts.length; k++) for (let oy = -h; oy <= h; oy += h) for (let ox = -w; ox <= w; ox += w) {
      const dx = (x + 0.5 - pts[k][0] - ox) * 0.85, dy = y + 0.5 - pts[k][1] - oy, d = Math.sqrt(dx * dx + dy * dy);
      if (d < d1) { d2 = d1; d1 = d; k1 = k; } else if (d < d2) d2 = d;
    }
    const e = (d2 - d1) / 2, worn = pts[k1][3] || N[i] < 0.2;
    if (e < 1.6 + N[i] * 1.2 || worn) { s.set(x, y, at(E, 0.35 + (N[i] - 0.5) * 0.6 + (K.hash2(x, y, 1176) > 0.95 ? 0.3 : 0))); s.hf[i] = 0.15 + N[i] * 0.1; return; }
    let t = 0.3 + pts[k1][2] * 0.4 + (N[i] - 0.5) * 0.25; if (e < 2.6) t -= 0.08;
    s.set(x, y, at(R, Math.max(0, Math.min(1, t)))); s.hf[i] = 0.45 + 0.5 * Math.min(1, (e - 1.5) / 3);
  });
  return { normal: 1.8 };
}
registerTextureSet((K) => {
  const P = (a) => a.map((c) => K.parseColor(c)), at = (R, t) => R[Math.max(0, Math.min(R.length - 1, Math.round(t * (R.length - 1))))];
  const lum = (c) => (0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2]) / 255;
  const recolor = (src, R) => (s) => {
    const p = (reachLib ||= new TextureLibrary({ seed: 7 })).pixels(src); if (!p) return {};
    const { width: w, height: h } = p.color, L = new Float32Array(w * h); let lo = 1, hi = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const l = lum(p.color.get(x, y)); L[y * w + x] = l; lo = Math.min(lo, l); hi = Math.max(hi, l); }
    s.each((x, y, i) => { s.set(x, y, at(R, (L[i] - lo) / Math.max(1e-3, hi - lo))); s.hf[i] = p.height[i]; });
    return { normal: 2.2 };
  };
  const DRY = P(['#3a352f', '#4f4840', '#635b51', '#776d61', '#8a8072', '#9c9284', '#ada394', '#bdb3a3']);   // (round 1: a step lighter, the walls read black)
  return {
    // the barrow: its drystone, the lip of it under the turf, the mouth's cut earth and its turfed lip
    barrow_drystone: { px: [48, 48], normalScale: 0.9, gen: (s) => drystone(s, K, DRY, 1101) },
    barrow_turf: { px: [48, 16], normalScale: 0.9, gen: (s) => drystone(s, K, DRY, 1101, 4) },
    barrow_cut: { px: [48, 48], normalScale: 0.8, gen: (s) => cutEarth(s, K, 1131) },
    barrow_cutturf: { px: [48, 16], normalScale: 0.8, gen: (s) => cutEarth(s, K, 1131, 4) },
    // its floors: packed earth, a warm umber trodden smooth; worn slabs set in it, earth in their joints
    barrow_earth: { px: [64, 64], normalScale: 0.5, gen: recolor('dirt', P(['#3e3226', '#4c3e30', '#5a4a3a', '#685645', '#766350', '#84705b', '#927d66'])) },
    barrow_moss: { px: [64, 64], normalScale: 0.6, gen: recolor('grass_dark', P(['#2a2b1c', '#363722', '#43412a', '#524d34', '#625a3e', '#736949'])) },   // (the AAA look's `deep`: deepland.js quietTop)
    barrow_slab: { px: [64, 64], normalScale: 0.7, gen: (s) => barrowSlabs(s, K, P(['#5a554c', '#6a6359', '#787066', '#857d72', '#928a7e', '#9e968a']), P(['#3e3226', '#4c3e30', '#5a4a3a', '#685645', '#766350'])) },
    // the keep: its curtain walls' ashlar, honey-grey in a pale lime mortar; the yard's cobbles, warm and a step lighter
    // than the dungeons' (a yard under the sky); the great hall's limewash and its flags, rushes strewn on them
    keep_ashlar: { px: [48, 48], normalScale: 0.8, gen: (s, ctx) => ashlar(s, ctx, K, P(['#544c42', '#665d51', '#786e60', '#8a7f6f', '#9b907e', '#aca08d', '#bbb09c', '#c8bea9']), ['#8e8676', '#7e7666'], ['#b09a74', '#8e9298']) },
    keep_cobble: { px: [64, 64], normalScale: 0.75, gen: recolor('cobblestone', P(['#3e3831', '#544c43', '#655c51', '#756b5f', '#847a6c', '#938879', '#a29686'])) },
    keep_mud: { px: [64, 64], normalScale: 0.55, gen: recolor('dirt_path', P(['#3a3024', '#4a3e2f', '#594b39', '#675843', '#75654e', '#827259'])) },
    keep_plaster: { px: [48, 48], normalScale: 0.5, gen: (s) => {
      const N = K.field(s.w, s.h, 3, 3, 1151, { oct: 3 }), F = K.field(s.w, s.h, 10, 10, 1153, { oct: 2 }), R = P(['#7e7466', '#91877a', '#a39a8c', '#b2a99b', '#bfb6a8', '#c9c1b3', '#d2cabc']), STAIN = K.parseColor('#6e604c');
      s.each((x, y, i) => {
        let t = 0.62 + (N[i] - 0.5) * 0.35 + (F[i] - 0.5) * 0.12;
        if (K.hash2(x, y, 1155) > 0.985) t -= 0.25;   // (chips in the limewash)
        let col = at(R, Math.max(0, Math.min(1, t)));
        if (N[i] < 0.22) col = K.mixColor(col, STAIN, (0.22 - N[i]) * 2.2);   // (damp stains, soot)
        s.set(x, y, col); s.hf[i] = 0.7 + (F[i] - 0.5) * 0.2 - (t < 0.4 ? 0.2 : 0);
      });
      return { normal: 1.0 };
    } },
    keep_flag: { px: [64, 64], normalScale: 0.8, gen: (s) => tavernFlags(s, K, P(['#2e2a26', '#5a554e', '#666058', '#716b62', '#7c766c', '#878076', '#928b80']), false) },
    keep_rushes: { px: [64, 64], normalScale: 0.8, gen: (s) => {
      const r = tavernFlags(s, K, P(['#2e2a26', '#5a554e', '#666058', '#716b62', '#7c766c', '#878076', '#928b80']), true), STRAW = P(['#6e5a32', '#86703e', '#9c844a', '#b09a5a']);
      for (let k = 0; k < 140; k++) {   // (rushes strewn: short pale strokes every way)
        const x0 = Math.floor(K.hash2(k, 1, 1161) * s.w), y0 = Math.floor(K.hash2(k, 2, 1161) * s.h), a = K.hash2(k, 3, 1161) * Math.PI, L = 3 + Math.floor(K.hash2(k, 4, 1161) * 5), c = STRAW[Math.floor(K.hash2(k, 5, 1161) * 4)];
        for (let q = 0; q < L; q++) { const x = (x0 + Math.round(Math.cos(a) * q) + s.w) % s.w, y = (y0 + Math.round(Math.sin(a) * q) + s.h) % s.h; s.set(x, y, c); s.hf[y * s.w + x] = 0.85; }
      }
      return r;
    } },
  };
});

// ── the greenwood's own (docs/greenwood-dungeon.md; convert.js its runic letters): the glades' moss and fern with stones
// in it, leaf litter in drifts, the Tithe Road's grey flags with moss in every joint, the wood's darker ground off the
// glades and its banks of earth and roots; the empire's dark grey ashlar under moss (the arcade, the granary's door, the
// fallen blocks), its bronze gone green, the trunks' moss. Mid-dark greens all, kept narrow in tone: the figures and the
// fights' rings read on them (the floor quieter than the wood round it, so the glades read as clearings)
registerTextureSet((K) => {
  const P = (a) => a.map((c) => K.parseColor(c)), at = (R, t) => R[Math.max(0, Math.min(R.length - 1, Math.round(t * (R.length - 1))))];
  const cl = (t) => Math.max(0, Math.min(1, t));
  // stones in the moss: a few to each 16 px cell, wrapping
  const stonesOf = (s, seed, p) => { const out = []; for (let cy = 0; cy < s.h / 16; cy++) for (let cx = 0; cx < s.w / 16; cx++) if (K.hash2(cx, cy, seed) < p) out.push({ x: cx * 16 + 3 + K.hash2(cx, cy, seed + 2) * 10, y: cy * 16 + 3 + K.hash2(cx, cy, seed + 4) * 10, r: 1.4 + K.hash2(cx, cy, seed + 6) * 2.6 }); return out; };
  const stoneAt = (s, st, x, y) => { let dx = Math.abs(x - st.x), dy = Math.abs(y - st.y); dx = Math.min(dx, s.w - dx); dy = Math.min(dy, s.h - dy); return Math.hypot(dx, dy * 1.3) / st.r; };
  const mossy = (MOSS, STONE, seed, stoneP, litter = null) => (s) => {
    const N = K.field(s.w, s.h, 4, 4, seed, { oct: 3 }), M = K.field(s.w, s.h, 16, 16, seed + 1, { oct: 2 }), stones = stonesOf(s, seed + 3, stoneP);
    s.each((x, y, i) => {
      for (const st of stones) { const d = stoneAt(s, st, x, y); if (d < 1) { const k = 1 - d, top = y < st.y ? 0.15 : -0.1; s.set(x, y, at(STONE, cl(0.25 + k * 0.55 + top + (K.hash2(x, y, seed + 9) - 0.5) * 0.15))); s.hf[i] = 0.55 + k * 0.45; return; } }
      let t = 0.45 + (N[i] - 0.5) * 0.55 + (M[i] - 0.5) * 0.4;
      if (K.hash2(x, y, seed + 11) > 0.92) t += 0.16;                       // (a lit tip of a tuft)
      if (litter && K.hash2(x >> 1, y >> 1, seed + 13) > 0.94) { s.set(x, y, litter[(x + y) & 1]); s.hf[i] = 0.5; return; }   // (a fallen leaf)
      s.set(x, y, at(MOSS, cl(t))); s.hf[i] = 0.35 + (M[i] - 0.5) * 0.5 + (N[i] - 0.5) * 0.2;
    });
    return { normal: 1.5 };
  };
  const MOSS = P(['#2e3418', '#3a421c', '#465222', '#525e28', '#5e6a2e', '#6a7634', '#7a863e']);   // (round 10: olive and a step up, the glades lit clearings against the wood)
  const STONE = P(['#34362f', '#43453c', '#53554a', '#626456', '#717362']);
  const LEAF = P(['#6a4a26', '#7e5c30']), DEEP = P(['#0e1208', '#14180a', '#1a200e', '#202612', '#262e16', '#2c341a', '#323c1e']);   // (round 10: the wood a clear step under the glades)
  const LITTER = P(['#2e2618', '#3c3220', '#4a3e28', '#584a30', '#665638', '#5c5a34', '#74603e']);   // (round 10: warm earth, lifted)
  const ASH = P(['#363a38', '#424644', '#4e5250', '#5a5e5a', '#666a64', '#72766e', '#7e8278', '#8a8e84']);   // (round 2: a step up, the arcade and the door were lost in the gloom)
  const VERD = P(['#26403a', '#30524a', '#3c6658', '#4a7a68', '#5a8e78', '#6ea288', '#86b69a']), BRONZE = P(['#3a2e1c', '#4a3a22']);
  return {
    // the glades' floor: moss and fern, a stone or two in it, a fallen leaf now and then
    wood_moss: { px: [64, 64], normalScale: 0.7, gen: mossy(MOSS, STONE, 1201, 0.32, LEAF) },
    // the wood's ground off the glades: the same moss a step darker, fewer stones, more leaves
    wood_ground: { px: [64, 64], normalScale: 0.7, gen: mossy(DEEP, STONE, 1221, 0.18, LEAF) },
    // leaf litter in its drifts: last year's oak leaves, brown and ochre over a dark earth, an olive one among them
    wood_litter: { px: [64, 64], normalScale: 0.8, gen: (s) => {
      const N = K.field(s.w, s.h, 6, 6, 1241, { oct: 2 });
      s.each((x, y, i) => { s.set(x, y, at(LITTER, cl(0.12 + (N[i] - 0.5) * 0.2))); s.hf[i] = 0.2; });
      for (let k = 0; k < 150; k++) {
        const cx = K.hash2(k, 1, 1243) * s.w, cy = K.hash2(k, 2, 1243) * s.h, a = K.hash2(k, 3, 1243) * Math.PI, L = 2.2 + K.hash2(k, 4, 1243) * 2.4, Wd = 1.1 + K.hash2(k, 5, 1243) * 0.9;
        const t = 0.3 + K.hash2(k, 6, 1243) * 0.7, ca = Math.cos(a), sa = Math.sin(a), hf = 0.4 + (k / 150) * 0.6;
        for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
          const u = dx * ca + dy * sa, v = -dx * sa + dy * ca; if ((u / L) ** 2 + (v / Wd) ** 2 > 1) continue;
          const x = ((Math.floor(cx + dx) % s.w) + s.w) % s.w, y = ((Math.floor(cy + dy) % s.h) + s.h) % s.h, i = y * s.w + x;
          s.set(x, y, at(LITTER, cl(t + (Math.abs(v) < 0.4 ? -0.12 : 0) + (u > 0 ? 0.05 : -0.04)))); s.hf[i] = hf;   // (its midrib a shade darker, lit toward its tip)
        }
      }
      return { normal: 1.6 };
    } },
    // the Tithe Road: the empire's grey flags (the inn's layout of slabs) gone dark with the wood's damp, moss in every
    // joint and creeping over their edges, a crack here and there
    tithe_flag: { px: [64, 64], normalScale: 0.9, gen: (s) => {
      const r = tavernFlags(s, K, P(['#2a2d27', '#4c4f46', '#575a51', '#62645b', '#6c6e64', '#76776c', '#808074']), true);   // (round 7: a step paler, the road was lost in the moss)
      const N = K.field(s.w, s.h, 5, 5, 1261, { oct: 3 });
      s.each((x, y, i) => {
        if (s.hf[i] < 0.2) { s.set(x, y, at(MOSS, cl(0.35 + (N[i] - 0.5) * 0.8 + (K.hash2(x, y, 1263) > 0.8 ? 0.2 : 0)))); s.hf[i] = 0.3; return; }   // (moss in the joints)
        if (N[i] > 0.66) s.set(x, y, K.mixColor(s.get(x, y), at(MOSS, cl(0.4 + (N[i] - 0.66) * 1.5)), Math.min(0.85, (N[i] - 0.66) * 3)));   // (and over the edges)
      });
      return r;
    } },
    // ── the tithe barn (v1.167, Hollin Ford Barn's floor 2; convert.js KIT_LOOK.granary): the threshing floor's broad oak
    // boards worn pale, straw strewn on them toward the walls; the walls' dark oak weatherboarding; the sheaves' straw
    barn_boards: { px: [64, 64], normalScale: 0.85, gen: (s) => barnBoards(s, K, P(['#24190f', '#5a4330', '#6c5340', '#7a604a', '#876c54', '#94785e', '#a28568', '#ae9274']), null) },
    barn_straw: { px: [64, 64], normalScale: 0.9, gen: (s) => barnBoards(s, K, P(['#24190f', '#5a4330', '#6c5340', '#7a604a', '#876c54', '#94785e', '#a28568']), P(['#6e5626', '#8a7034', '#a48a44', '#b89c50', '#caae5e', '#dabe70'])) },
    barn_wall: { px: [48, 48], normalScale: 0.9, gen: (s) => barnWall(s, K, P(['#140e0a', '#2a1e15', '#3a2a1e', '#463324', '#523c2a', '#5e4630', '#6a5038', '#765a40'])) },   // (oak weathered dark, a warm mid on the boards' lit edges)
    barn_sill: { px: [48, 48], normalScale: 0.9, gen: (s) => barnWall(s, K, P(['#100b08', '#221812', '#2e2219', '#38291e', '#423024', '#4c382a', '#563f30', '#604736'])) },
    // (G6: the First Barn's: the same boards and weatherboarding gone black with age, the straw grey)
    barn_old_boards: { px: [64, 64], normalScale: 0.85, gen: (s) => barnBoards(s, K, P(['#120c08', '#2a2018', '#33281e', '#3c3024', '#45382a', '#4e4030', '#584836', '#62503c']), null) },
    barn_old_straw: { px: [64, 64], normalScale: 0.9, gen: (s) => barnBoards(s, K, P(['#120c08', '#2a2018', '#33281e', '#3c3024', '#45382a', '#4e4030', '#584836']), P(['#4a4436', '#5a5444', '#6a6250', '#7a7058', '#8a7e62'])) },
    barn_old_wall: { px: [48, 48], normalScale: 0.9, gen: (s) => barnWall(s, K, P(['#0c0806', '#1a130e', '#241a13', '#2c2118', '#34281c', '#3c2e20', '#443424', '#4c3a28'])) },
    barn_old_sill: { px: [48, 48], normalScale: 0.9, gen: (s) => barnWall(s, K, P(['#0a0604', '#161009', '#1e1610', '#261c14', '#2e2218', '#34271c', '#3a2c20', '#40301f'])) },
    barn_sheaf: { px: [32, 32], normalScale: 0.9, gen: (s) => barnSheaf(s, K, P(['#5e4a22', '#7a6230', '#94783c', '#aa8e48', '#bea256', '#d0b466', '#ddc478'])) },
    // ── the Root Vault (G5, convert.js KIT_LOOK.rootvault): the crypt's slabs heaved and broken by the oak's roots, dark
    // earth between them and over them, the roots' threads across it
    root_earth: { px: [64, 64], normalScale: 0.8, gen: (s) => {
      const N = K.field(s.w, s.h, 5, 5, 1451, { oct: 3 }), E = P(['#1e160e', '#2a1f14', '#35281a', '#403020', '#4a3826']), F = P(['#3a332a', '#5a5146', '#6a6052', '#776c5c']), Rt = P(['#2a1c12', '#4a3626', '#5e4632']);
      s.each((x, y, i) => {
        const bx = Math.floor(x / 21), by = Math.floor(y / 16), slab = K.hash2(bx, by, 1453) > 0.55, lx = x % 21, ly = y % 16, edge = lx === 0 || ly === 0;
        if (slab && !edge) { const t = 0.45 + (K.hash2(bx, by, 1455) - 0.5) * 0.4 + (N[i] - 0.5) * 0.3; s.set(x, y, at(F, Math.max(0, Math.min(1, t)))); s.hf[i] = 0.6; }
        else { s.set(x, y, at(E, Math.max(0, Math.min(1, 0.4 + (N[i] - 0.5) * 0.9)))); s.hf[i] = 0.3 + N[i] * 0.2; }
      });
      for (let q = 0; q < 7; q++) { let x = K.hash2(q, 1, 1457) * s.w, y = K.hash2(q, 2, 1459) * s.h, a = K.hash2(q, 3, 1461) * Math.PI * 2;
        for (let u = 0; u < 40; u++) { a += (K.hash2(q, u, 1463) - 0.5) * 0.6; x += Math.cos(a); y += Math.sin(a); const xi = ((Math.round(x) % s.w) + s.w) % s.w, yi = ((Math.round(y) % s.h) + s.h) % s.h; s.set(xi, yi, at(Rt, 0.3 + K.hash2(q, u, 1465) * 0.7)); s.hf[yi * s.w + xi] = 0.85; } }
      return { normal: 1.4 };
    } },
    // the banks' faces: dark earth, roots across it, the moss's lip along the top
    wood_bank: { px: [32, 32], normalScale: 0.8, gen: (s) => {
      const N = K.field(s.w, s.h, 4, 4, 1281, { oct: 3 }), EARTH = P(['#1a140e', '#231b12', '#2c2217', '#352a1c']), ROOT = P(['#4a3a28', '#5a4832']);
      s.each((x, y, i) => {
        // (round 11: the roots a tangle, not two straight courses: those read as a fence's rails along every bank; the moss
        // hanging over the lip in a ragged edge, a third of the way down)
        const root = Math.abs(y - (12 + 6 * Math.sin(x * 0.35 + 1.3) + 3 * Math.sin(x * 0.9))) < 0.8 && N[i] > 0.45;
        if (y < 8 + 5 * N[(x % s.w)] + (K.hash2(x, 1, 1283) > 0.5 ? 2 : 0)) { s.set(x, y, at(MOSS, cl(0.35 + (N[i] - 0.5) * 0.7))); s.hf[i] = 0.7; return; }   // (the moss's lip)
        if (root) { s.set(x, y, ROOT[(x >> 2) & 1]); s.hf[i] = 0.8; return; }
        s.set(x, y, at(EARTH, cl(0.5 + (N[i] - 0.5) * 0.9))); s.hf[i] = 0.3 + (N[i] - 0.5) * 0.4;
      });
      return { normal: 1.4 };
    } },
    // the empire's stone in the wood: dark grey ashlar, its joints green, moss on the blocks' tops
    wood_ashlar: { px: [48, 48], normalScale: 0.85, gen: (s, ctx) => {
      const r = ashlar(s, ctx, K, ASH, ['#1c2418', '#18201a'], ['#4a5440', '#4a4c56']);
      const N = K.field(s.w, s.h, 4, 4, 1301, { oct: 3 });
      s.each((x, y, i) => { if (s.hf[i] < 0.12) s.set(x, y, at(MOSS, cl(0.3 + (N[i] - 0.5) * 0.6))); else if (N[i] > 0.7) s.set(x, y, K.mixColor(s.get(x, y), MOSS[4], Math.min(0.7, (N[i] - 0.7) * 3))); });
      return r;
    } },
    // bronze gone green: the arcade's cresting, the waymarks' lamps
    wood_verdigris: { px: [32, 32], normalScale: 0.5, gen: (s) => {
      const N = K.field(s.w, s.h, 4, 4, 1321, { oct: 3 });
      s.each((x, y, i) => { const t = N[i]; s.set(x, y, t < 0.22 ? BRONZE[(x + y) & 1] : at(VERD, cl((t - 0.22) * 1.4 + (K.hash2(x, y, 1323) > 0.9 ? 0.2 : 0)))); s.hf[i] = 0.5 + (t - 0.5) * 0.4; });
      return { normal: 1.0 };
    } },
    // the trunks' moss: bark gone green, thick on the boles' feet and the old oaks' limbs
    wood_mossbark: { px: [32, 32], normalScale: 0.9, gen: (s) => {
      const N = K.field(s.w, s.h, 4, 8, 1341, { oct: 3 }), BARK = P(['#1e1a14', '#2a241a']);
      s.each((x, y, i) => {
        const furrow = Math.abs(((x + Math.sin(y * 0.35) * 1.5) % 6) - 3) < 0.7;
        if (furrow && N[i] < 0.45) { s.set(x, y, BARK[(y >> 2) & 1]); s.hf[i] = 0.1; return; }
        s.set(x, y, at(MOSS, cl(0.3 + (N[i] - 0.5) * 0.9 + (K.hash2(x, y, 1343) > 0.9 ? 0.18 : 0)))); s.hf[i] = 0.5 + (N[i] - 0.5) * 0.5;
      });
      return { normal: 1.6 };
    } },
  };
});
// ── Solmere's own (docs/solmere-plan.md C2; convert.js city's letters): the empire's pale flags in the streets, weeds
// and dust in their joints; its pale ashlar on the walls; the blocks' ground under the buildings and the rubble, dust and
// broken stone. Warm pale greys, a step under the figures' and the plaques' value so they read on them
registerTextureSet((K) => {
  const P = (a) => a.map((c) => K.parseColor(c)), at = (R, t) => R[Math.max(0, Math.min(R.length - 1, Math.round(t * (R.length - 1))))];
  const cl = (t) => Math.max(0, Math.min(1, t));
  const WEED = P(['#3a3e22', '#4a5028', '#5a602e', '#6a6e36']), DUST = P(['#4e483e', '#5e574c', '#6c6558', '#7a7264', '#887f70', '#958c7c']);
  const STONE = P(['#5e584e', '#6e675c', '#7e776a', '#8c8476', '#9a9282', '#a8a08e', '#b4ab98']);
  return {
    sol_flag: { px: [64, 64], normalScale: 0.85, gen: (s) => {
      const r = tavernFlags(s, K, P(['#3a362e', '#827a6c', '#8e8678', '#989082', '#a29a8a', '#aca392', '#b6ad9a']), true);
      const N = K.field(s.w, s.h, 5, 5, 1601, { oct: 3 });
      s.each((x, y, i) => {
        if (s.hf[i] < 0.2) { const t = N[i] + (K.hash2(x, y, 1603) - 0.5) * 0.4; s.set(x, y, t > 0.62 ? at(WEED, cl((t - 0.62) * 2.5)) : at(DUST, cl(0.2 + t * 0.5))); s.hf[i] = 0.25; return; }   // (weeds and dust in the joints)
        if (N[i] > 0.74) s.set(x, y, K.mixColor(s.get(x, y), DUST[3], Math.min(0.5, (N[i] - 0.74) * 2.5)));   // (worn to dust in patches)
      });
      return r;
    } },
    sol_wall: { px: [48, 48], normalScale: 0.85, gen: (s, ctx) => ashlar(s, ctx, K, STONE, ['#4a4438', '#423c32'], ['#b8ae98', '#a49c90']) },
    sol_cap: { px: [48, 48], normalScale: 0.7, gen: (s) => { const N = K.field(s.w, s.h, 4, 4, 1611, { oct: 3 }); s.each((x, y, i) => { s.set(x, y, at(STONE, cl(0.55 + (N[i] - 0.5) * 0.5 + ((x % 24) < 1 ? -0.3 : 0)))); s.hf[i] = 0.5 + (N[i] - 0.5) * 0.3; }); return { normal: 1.0 }; } },
    sol_dust: { px: [64, 64], normalScale: 0.9, gen: (s) => {
      const N = K.field(s.w, s.h, 6, 6, 1621, { oct: 3 });
      s.each((x, y, i) => { const st = K.hash2(x >> 3, y >> 3, 1623) > 0.7 && (x & 7) && (y & 7); s.set(x, y, st ? at(STONE, cl(0.3 + N[i] * 0.4)) : at(DUST, cl(0.15 + (N[i] - 0.5) * 0.6 + (K.hash2(x, y, 1625) - 0.5) * 0.2))); s.hf[i] = st ? 0.6 : 0.3; });
      return { normal: 1.3 };
    } },
  };
});
// ── the Tidemark's coast (docs/dungeon-looks-plan.md item 7, docs/strand-dungeon.md): the sea cave's wet black rock and
// its shingle, the strand's sand dry and wet, the dunes' sand under marram litter, a rock pool's bed. Painted as the
// kits' stone is (convert.js 'Σ' 'Π' 'Λ' 'Φ' 'Δ' 'Ξ' 'Ω' 'Γ'): mid values, so the dusk fill doesn't take them to black,
// the figures' outlines held on the floors (the shingle and the sands kept narrow in tone)
/** shingle: rounded pebbles packed close (Voronoi on a jittered grid, wrapped), each its own grey, lit on its top, a
 *  wet dark between, a pale one now and then; `wet` the share of them with the sea's gloss on them */
function shingle(s, K, R, gap, wet) {
  const w = s.w, h = s.h, G = Math.round(w / 4.6), cell = w / G, pts = [];
  for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) pts.push([(i + 0.2 + K.hash2(i, j, 1101) * 0.6) * cell, (j + 0.2 + K.hash2(i, j, 1102) * 0.6) * cell, K.hash2(i, j, 1103)]);
  const N = K.field(w, h, 5, 5, 1105, { oct: 2 }), at = (t) => R[Math.max(0, Math.min(R.length - 1, Math.round(t * (R.length - 1))))];
  s.each((x, y, i) => {
    let d1 = 1e9, d2 = 1e9, k1 = 0, ny = 0;
    for (let k = 0; k < pts.length; k++) for (let oy = -h; oy <= h; oy += h) for (let ox = -w; ox <= w; ox += w) {
      const dx = (x + 0.5 - pts[k][0] - ox) * 0.85, dy = y + 0.5 - pts[k][1] - oy, d = Math.sqrt(dx * dx + dy * dy);
      if (d < d1) { d2 = d1; d1 = d; k1 = k; ny = dy; } else if (d < d2) d2 = d;
    }
    const e = (d2 - d1) / 2;
    if (e < 0.7) { s.set(x, y, gap); s.hf[i] = 0.05; return; }
    const q = pts[k1][2];
    let t = 0.28 + q * 0.42 + (N[i] - 0.5) * 0.12 + (ny < -1.5 ? 0.1 : ny > 1.5 ? -0.08 : 0);
    if (q > 0.93) t += 0.22;                                                       // (a pale one: quartz, a shell)
    if (e < 1.4) t -= 0.12;
    if (q < wet && ny < -1.2 && e > 1.6) t += 0.3;                                 // (the sea's gloss on a wet one's crown)
    s.set(x, y, at(Math.max(0, Math.min(1, t))));
    s.hf[i] = 0.35 + 0.65 * Math.min(1, (e - 0.7) / 2.2);
  });
  return { normal: 2.0 };
}
registerTextureSet((K) => {
  const P = (a) => a.map((c) => K.parseColor(c)), at = (R, t) => R[Math.max(0, Math.min(R.length - 1, Math.round(t * (R.length - 1))))];
  const lum = (c) => (0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2]) / 255;
  const recolor = (src, R, post = null) => (s, ctx) => {
    const p = (reachLib ||= new TextureLibrary({ seed: 7 })).pixels(src); if (!p) return {};
    const { width: w, height: h } = p.color, L = new Float32Array(w * h); let lo = 1, hi = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const l = lum(p.color.get(x, y)); L[y * w + x] = l; lo = Math.min(lo, l); hi = Math.max(hi, l); }
    s.each((x, y, i) => { const t = (L[i] - lo) / Math.max(1e-3, hi - lo); s.set(x, y, at(R, t)); s.hf[i] = p.height[i]; post?.(s, x, y, i, t, ctx); });
    return { normal: 2.2 };
  };
  const BARN = P(['#a9aca4', '#c4c4b6']), WEEDC = P(['#2c3a26', '#3c4a2a']), GLOSS = P(['#8ea4ac', '#b4c6cc']), SHELL = P(['#d8cfbe', '#e8e0d0']);
  const MARRAM = P(['#7a7a4c', '#8e8a58']), KELP = P(['#3a3424', '#4a4028']);
  return {
    // the sea cave's walls: black rock, wet, a cold sheen on its edges, barnacles in its hollows and a little weed
    sea_rock: { px: [48, 48], normalScale: 0.9, gen: recolor('basalt_cliff', P(['#181e22', '#20272c', '#293136', '#323b41', '#3d464c', '#4a5359', '#586168', '#687177']), (s, x, y, i, t, ctx) => {
      const q = K.hash2(x, y, ctx.seed + 31);
      if (t > 0.9 && q > 0.8) s.set(x, y, GLOSS[q > 0.93 ? 1 : 0]);               // (wet: its edges catch the sea light; round 4, fewer: lit by a lamp they read as gold flecks)
      else if (t < 0.3 && q > 0.82) s.set(x, y, BARN[q > 0.94 ? 1 : 0]);           // (barnacles in the hollows)
      else if (t < 0.2 && q < 0.12) s.set(x, y, WEEDC[(x + y) & 1]);
    }) },
    sea_rock_top: { px: [48, 48], normalScale: 0.8, gen: recolor('crag', P(['#1a1f22', '#232a2e', '#2d3539', '#384146', '#444e52', '#525c60', '#626b6e']), (s, x, y, i, t, ctx) => {
      const q = K.hash2(x, y, ctx.seed + 33);
      if (t < 0.25 && q > 0.86) s.set(x, y, BARN[q > 0.96 ? 1 : 0]); else if (t > 0.8 && q > 0.7) s.set(x, y, GLOSS[0]);
    }) },
    // the cave's floor: shingle, blue-grey pebbles, wet; the strand's: wet sand dark and rippled, dry sand pale with a
    // shell or two; the dunes' sand under the marram's litter
    sea_shingle: { px: [64, 64], normalScale: 0.8, gen: (s) => shingle(s, K, P(['#464d50', '#4f5659', '#585f62', '#62696b', '#6c7374', '#777d7e', '#828888', '#8e9392']), K.parseColor('#30373a'), 0.3) },
    wet_sand: { px: [64, 64], normalScale: 0.6, gen: recolor('sand', P(['#6e6454', '#776c5b', '#807462', '#897c69', '#928470', '#9b8c77', '#a4947e']), (s, x, y, i, t, ctx) => {
      const q = K.hash2(x, y, ctx.seed + 35), rip = Math.sin((x * 0.55 + y * 0.18) + Math.sin(y * 0.21) * 1.6);
      if (rip > 0.82) s.set(x, y, K.mixColor(s.get(x, y), '#c4b498', 0.35)); else if (rip < -0.86) s.set(x, y, K.mixColor(s.get(x, y), '#5a5040', 0.3));   // (the ebb's ripples)
      if (q > 0.985) s.set(x, y, GLOSS[1]); else if (q < 0.006) s.set(x, y, SHELL[0]);
    }) },
    strand_sand: { px: [64, 64], normalScale: 0.55, gen: recolor('sand', P(['#8a7656', '#967f5e', '#a28a68', '#ad9572', '#b79f7b', '#c0a884', '#c9b18d']), (s, x, y, i, t, ctx) => {
      const q = K.hash2(x, y, ctx.seed + 37);
      if (q > 0.993) s.set(x, y, SHELL[1]); else if (q < 0.004) s.set(x, y, KELP[0]);
    }) },
    dune_sand: { px: [64, 64], normalScale: 0.6, gen: recolor('sand', P(['#6e6450', '#7a6f5a', '#867a63', '#90846c', '#9a8d74', '#a3967c', '#ac9f84']), (s, x, y, i, t, ctx) => {
      const q = K.hash2(x >> 1, y, ctx.seed + 39);
      if (q > 0.9) s.set(x, y, MARRAM[q > 0.96 ? 1 : 0]);                         // (the marram's litter, blown blades)
    }) },
    // a rock pool's bed: dark weed-grown rock and pebbles, a pale stone or a shell, seen through its water
    pool_bed: { px: [48, 48], normalScale: 0.6, gen: (s) => shingle(s, K, P(['#1a2420', '#22302a', '#2a3a32', '#33443a', '#3c4e42', '#56604e', '#7a7c66']), K.parseColor('#121a16'), 0) },
  };
});

// ── the pass (docs/pass-dungeon.md; docs/dungeon-looks-plan.md items 13 and 10, the owner's three references: painted,
// inked battle maps of a snowfield, ledges and a bridge, a canyon) ─────────────────────────────────────────────────────
// Its own textures, in the hand of the crypt's and the dock's: the snowfield wind-scoured and flecked with grit, a scoured
// patch of it a step darker where the rock shows; the dark blue-grey rock in big angular facets, each lit across its face
// from the upper left and inked round its edge (the references' line); snow lying on the rock's tops; the canyon's brown
// rock in the same facets, banded; the bridge's planks, weathered dark with snow in the seams, and the truss under them;
// the frozen pool's ice, blue with white cracks, glowing; the Praetory's walls, dressed stone under rime.
/** angular facets (a Voronoi of a jittered grid, wrapped): each facet one plane lit across it (`lit`, upper left), its own
 *  tone in the ramp, an inked edge two texels wide; `strata`: dark bands across (the canyon's); `snow`: snow on the tops
 *  of the facets that face up */
function facets(s, K, R, { cells = 3, seed = 0, ink = '#141922', strata = 0, snow = null, rim = null } = {}) {
  const w = s.w, h = s.h, cw = w / cells, ch = h / cells, pts = [];
  for (let j = 0; j < cells; j++) for (let i = 0; i < cells; i++) pts.push({ x: (i + 0.15 + K.hash2(i, j, seed + 1) * 0.7) * cw, y: (j + 0.15 + K.hash2(i, j, seed + 2) * 0.7) * ch, t: K.hash2(i, j, seed + 3), a: K.hash2(i, j, seed + 4) * 6.28, up: K.hash2(i, j, seed + 5) < 0.3 });
  const at = (t) => R[Math.max(0, Math.min(R.length - 1, Math.round(t * (R.length - 1))))], INK = K.parseColor(ink), N = K.field(w, h, 6, 6, seed + 7, { oct: 2 });
  const SNOW = snow ? snow.map((c) => K.parseColor(c)) : null;
  s.each((x, y, i) => {
    let d1 = 1e9, d2 = 1e9, k1 = 0, dx1 = 0, dy1 = 0;
    for (let k = 0; k < pts.length; k++) for (let oy = -h; oy <= h; oy += h) for (let ox = -w; ox <= w; ox += w) {
      const dx = x + 0.5 - pts[k].x - ox, dy = y + 0.5 - pts[k].y - oy, d = Math.abs(dx) + Math.abs(dy) * 1.15;   // (a diamond metric: straight, angular edges)
      if (d < d1) { d2 = d1; d1 = d; k1 = k; dx1 = dx; dy1 = dy; } else if (d < d2) d2 = d;
    }
    const e = (d2 - d1) / 2, p = pts[k1];
    if (e < 1.0) { s.set(x, y, INK); s.hf[i] = 0.02; return; }   // (the inked edge)
    // the facet's plane: lit along its own slope, the upper left brighter; a facet that faces up carries snow on its top
    let t = 0.28 + p.t * 0.36 + ((-dx1 * Math.cos(p.a) - dy1 * Math.sin(p.a)) / cw) * 0.18 + (N[i] - 0.5) * 0.12;
    if (e < 2.2) t += dy1 < 0 ? 0.12 : -0.1;                          // (a lit top lip, a shadowed underside)
    if (rim && e < 2.4 && dy1 < 0 && dx1 < 0) { s.set(x, y, K.mixColor(at(Math.max(0, Math.min(1, t))), rim, 0.6)); s.hf[i] = 0.5; return; }   // (round 5: a cyan-lit edge along the upper left)
    if (strata && ((y + Math.floor(N[i] * 4)) % strata) < 2) t -= 0.14;
    if (SNOW && p.up && dy1 < -cw * 0.08 && e > 1.6) { s.set(x, y, SNOW[Math.min(SNOW.length - 1, Math.floor((N[i] + K.hash2(x, y, seed + 9) * 0.4) * SNOW.length * 0.8))]); s.hf[i] = 0.8; return; }
    s.set(x, y, at(Math.max(0, Math.min(1, t))));
    s.hf[i] = 0.35 + 0.65 * Math.min(1, e / 3.5) + (N[i] - 0.5) * 0.1;
  });
  return { normal: 2.4 };
}
/** the snowfield: pale snow in broad soft drifts, the wind's scour along it in long streaks a step darker and bluer, grit
 *  flecked over it (one texel, now and then a pair), a lit crust here and there. `R` the snow, `G` the grit's two tones,
 *  `scour` how much of it the wind has bared */
function snowfield(s, K, R, G, { seed = 0, scour = 0.22 } = {}) {
  const w = s.w, h = s.h, N = K.field(w, h, 4, 4, seed + 1, { oct: 3 }), S = K.field(w, h, 6, 4, seed + 2, { oct: 3 }), at = (t) => R[Math.max(0, Math.min(R.length - 1, Math.round(t * (R.length - 1))))];
  const GR = G.map((c) => K.parseColor(c));
  s.each((x, y, i) => {
    let t = 0.62 + (N[i] - 0.5) * 0.34;
    const sc = S[i] < scour ? 1 : S[i] < scour + 0.06 ? 0.5 : 0;       // (the wind's scour: a long streak, its edge soft)
    t -= sc * 0.22;
    const q = K.hash2(x, y, seed + 3);
    if (q > 0.978 - sc * 0.03) { s.set(x, y, GR[q > 0.996 ? 0 : 1]); s.hf[i] = 0.3; return; }   // (grit, thicker where it's bared)
    if (K.hash2(x >> 1, y, seed + 4) > 0.993) { s.set(x, y, GR[1]); s.set(Math.min(w - 1, x + 1), y, GR[1]); s.hf[i] = 0.3; return; }
    if (q < 0.01) t += 0.12;                                             // (a lit crust)
    s.set(x, y, at(Math.max(0, Math.min(1, t)))); s.hf[i] = 0.55 + (N[i] - 0.5) * 0.3 - sc * 0.12;
  });
  return { normal: 0.9 };
}
registerTextureSet((K) => {
  const P = (a) => a.map((c) => K.parseColor(c)), at = (R, t) => R[Math.max(0, Math.min(R.length - 1, Math.round(t * (R.length - 1))))];
  const SNOW = ['#6a84bf', '#86a0d2', '#a1b8e2', '#b9cced', '#cddcf4', '#dfe8f9', '#eef3fc'];   // (round 5: pale blues, deeper blue shadows, the lit tops near white; the references are saturated)   // (round 2: bluer, the references' cold white; round 1: a step down, it blew out)   // (round 1: a step down, it blew out)
  const ROCK = P(['#121a30', '#19233e', '#212d4e', '#2a3860', '#354573', '#425487', '#52659b']);   // (round 5: slate-navy)
  const BROWN = P(['#2a1a15', '#3a251c', '#4e3224', '#63412d', '#7a5238', '#916545', '#a87a55']);
  const CAP = ['#b6cbec', '#cbdbf4', '#dfe9fa', '#f0f5fd'];
  return {
    // the ledges' snow (round 1: a mid pale blue-grey, not white: on white the party's gold rings went)
    pass_snow: { px: [64, 64], normalScale: 0.5, gen: (s) => snowfield(s, K, P(SNOW), ['#2a2826', '#4a4641'], { seed: 2101, scour: 0.24 }) },
    pass_scour: { px: [64, 64], normalScale: 0.6, gen: (s) => snowfield(s, K, P(['#5f77ad', '#7590c4', '#8ba5d4', '#a0b8e0', '#b4c8e9', '#c4d4ef', '#d2def4']), ['#26241f', '#423e38'], { seed: 2111, scour: 0.42 }) },
    // the rock: dark blue-grey in big facets, inked; its tops under snow (the cap), the gully's brown banded
    pass_rock: { px: [48, 48], normalScale: 0.9, gen: (s) => facets(s, K, ROCK, { cells: 2, seed: 2121, ink: '#0a0e1a', snow: CAP, rim: '#6cc2e8' }) },   // (round 5: cyan-lit edges)
    pass_brown: { px: [48, 48], normalScale: 0.9, gen: (s) => facets(s, K, BROWN, { cells: 2, seed: 2131, ink: '#1a0f0b', strata: 9, snow: CAP }) },
    // (H3, the Soulcracks: convert.js LEGEND ჟ რ ს ტ) the crater's basalt split open, the glass through it. Its flags dark
    // slate gone violet in the shade, their joints filled with the pale glass (the facets' ink lines lit); a sheet of black
    // glass grown over them, its gleam in long streaks; the walls columnar basalt, each column its own shade, cracked across
    // now and then, a vein of the glass up a joint; their tops crusted with glass
    glass_floor: { px: [48, 48], normalScale: 0.9, gen: (s) => facets(s, K, P(['#3a3638', '#444042', '#4e4a4c', '#585456', '#625e60', '#6c686a', '#767274']), { cells: 3, seed: 2301, ink: '#18161c', rim: '#8a82a0' }) },   // (round 2: a warm grey, the basalt's own; at a violet-grey every crack's floor went navy under the dungeon's light, luma 28, saturation 0.85)
    glass_floor_rim: { px: [48, 48], normalScale: 0.9, gen: (s) => { const r = facets(s, K, P(['#433f45', '#4d4a50', '#58555b', '#625f66', '#6c6970', '#77747b', '#817e86']), { cells: 3, seed: 2301, ink: '#24222a', rim: '#a6a2ba' }); const N = K.field(s.w, s.h, 4, 4, 2307, { oct: 2 }); s.each((x, y, i) => { if (s.hf[i] < 0.2 || N[i] > 0.76) s.set(x, y, K.mixColor(s.get(x, y), '#d0d4e2', s.hf[i] < 0.2 ? 0.42 : Math.min(0.4, (N[i] - 0.76) * 2.5))); }); return r; } },   // (the Split under the Rim: the basalt's flags a step lighter, the Rim's snow blown into their joints and drifted on them: the final pass)
    glass_sheet: { px: [48, 48], normalScale: 0.4, gen: (s) => {
      const N = K.field(s.w, s.h, 2, 4, 2311, { oct: 3 }), R = P(['#1c1a20', '#242228', '#2c2a32', '#36333c']), HI = K.parseColor('#a898e0'), JN = K.parseColor('#7c6cbc');
      s.each((x, y, i) => { const n = N[i], streak = Math.abs(((x * 0.7 + y * 0.35 + n * 9) % 11) - 5.5) < 0.5;
        if (K.hash2(x, y, 2313) > 0.992) { s.set(x, y, JN); s.hf[i] = 0.2; return; }
        s.set(x, y, streak && n > 0.55 ? K.mixColor(at(R, 3 / 3), HI, 0.35) : at(R, Math.max(0, Math.min(1, 0.3 + (n - 0.5) * 0.9)))); s.hf[i] = 0.5 + (n - 0.5) * 0.1; });
      return { normal: 0.6 };
    } },
    glass_basalt: { px: [48, 48], normalScale: 1.0, gen: (s) => {
      const R = P(['#1e1c22', '#26242a', '#2e2c32', '#38353c', '#424046', '#4c4a50', '#57545a']), INK = K.parseColor('#0a080e'), VEIN = P(['#6a58b0', '#9a88dc', '#cabaf6']);
      const cw = 8, col = (x) => Math.floor(x / cw);
      s.each((x, y, i) => {
        const c = col(x), u = x - c * cw, jy = Math.floor(K.hash2(c, 0, 2321) * 48), cr = (y + 48 - jy) % 48 < 1 || (y + 48 - jy - 24) % 48 < 1 && K.hash2(c, 1, 2323) < 0.5;
        if (u === 0) { s.set(x, y, INK); s.hf[i] = 0.05; return; }   // (the joint between two columns)
        if (cr) { s.set(x, y, INK); s.hf[i] = 0.15; return; }   // (a column cracked across)
        if (u === 1 && K.hash2(c, 2, 2325) < 0.3 && (y + c * 7) % 48 > 10) { s.set(x, y, VEIN[(y >> 2) % 3]); s.hf[i] = 0.45; return; }   // (the glass up a joint)
        const t = 0.25 + K.hash2(c, 3, 2327) * 0.35 + (u < 3 ? 0.12 : u > 6 ? -0.1 : 0) + (K.hash2(x, y, 2329) - 0.5) * 0.08;
        s.set(x, y, at(R, Math.max(0, Math.min(1, t)))); s.hf[i] = 0.5 + (u < 3 ? 0.2 : 0) + (K.hash2(x, y, 2331) - 0.5) * 0.1;
      });
      return { normal: 1.6 };
    } },
    glass_cap: { px: [32, 32], normalScale: 0.7, gen: (s) => facets(s, K, P(['#2a2638', '#353048', '#433c5a', '#544a70', '#6a5e8c', '#8a7cb0']), { cells: 2, seed: 2341, ink: '#9a8ade', rim: '#c4b6f4' }) },
    pass_cap: { px: [32, 32], normalScale: 0.5, gen: (s) => {
      const N = K.field(s.w, s.h, 3, 3, 2141, { oct: 3 }), R = P(CAP), INK = K.parseColor('#1a1f28');
      s.each((x, y, i) => { const n = N[i]; if (n < 0.2) { s.set(x, y, n < 0.17 ? at(ROCK, 0.35 + K.hash2(x, y, 2143) * 0.3) : INK); s.hf[i] = 0.2; return; }   // (the rock showing through, inked round)
        s.set(x, y, at(R, Math.max(0, Math.min(1, 0.3 + (n - 0.5) * 0.9 + (K.hash2(x, y, 2145) > 0.97 ? 0.3 : 0))))); s.hf[i] = 0.6 + (n - 0.5) * 0.4; });
      return { normal: 1.0 };
    } },
    // the bridge: weathered dark planks, snow lying in the seams and drifted at the ends; under it, the truss
    pass_plank: { px: [64, 64], normalScale: 0.85, gen: (s) => {
      const r = dockPlanks(s, K, P(['#15120f', '#3a342e', '#443d36', '#4e463e', '#584f46', '#62584e', '#6c6156'])), N = K.field(s.w, s.h, 3, 3, 2151, { oct: 2 }), SN = P(['#b9c3d0', '#cdd5e0']);
      s.each((x, y, i) => { if ((y % 8 <= 1 && K.hash2(x >> 1, y, 2153) > 0.45) || N[i] > 0.72) s.set(x, y, SN[K.hash2(x, y, 2155) > 0.5 ? 1 : 0]); });
      return r;
    } },
    pass_truss: { px: [32, 32], normalScale: 0.7, gen: (s) => {
      const GAP = K.parseColor('#1c222c'), BEAM = P(['#2c241d', '#3a3027', '#463a2f']), SN = K.parseColor('#c2ccd8');
      s.each((x, y, i) => {
        const top = y < 6, xb = Math.abs(((x + y) % 32) - 16) < 2 || Math.abs(((x - y + 64) % 32) - 16) < 2;   // (the stringer along the top, X braces below it)
        if (y === 0) { s.set(x, y, SN); s.hf[i] = 0.9; return; }
        if (top || xb) { s.set(x, y, BEAM[y === 1 || (xb && K.hash2(x, y, 2161) > 0.6) ? 2 : top && y > 4 ? 0 : 1]); s.hf[i] = 0.7; return; }
        s.set(x, y, GAP); s.hf[i] = 0.02;
      });
      return { normal: 1.4 };
    } },
    // the frozen pool's ice: deep blue under a clear skin, white cracks across it, glowing faintly (its emissive mask)
    pass_ice: { px: [32, 32], normalScale: 0.3, emissive: true, gen: (s) => {
      const N = K.field(s.w, s.h, 3, 3, 2171, { oct: 3 }), R = P(['#123f94', '#1a52ad', '#2166c4', '#2b7bd6', '#3a91e2', '#52a8ec']), CR = K.parseColor('#c8f0ff'), em = s.emissive();
      const pts = []; for (let k = 0; k < 7; k++) pts.push([K.hash2(k, 1, 2173) * s.w, K.hash2(k, 2, 2173) * s.h]);
      s.each((x, y, i) => {
        let d1 = 1e9, d2 = 1e9; for (const [px, py] of pts) for (let oy = -s.h; oy <= s.h; oy += s.h) for (let ox = -s.w; ox <= s.w; ox += s.w) { const d = Math.hypot(x - px - ox, y - py - oy); if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
        const crack = d2 - d1 < 0.9 && K.hash2(x, y, 2175) > 0.2;
        const c = crack ? CR : at(R, Math.max(0, Math.min(1, 0.45 + (N[i] - 0.5) * 0.8)));
        s.set(x, y, c); em.set(x, y, crack ? '#b4ecff' : K.mixColor(c, '#000000', 0.3)); s.hf[i] = crack ? 0.4 : 0.8;
      });
      return { normal: 0.6 };
    } },
    // the Praetory's floor: grey flags, rime in their joints and over them in patches (Luminati's frost cobble read navy)
    frost_flag: { px: [64, 64], normalScale: 0.7, gen: (s) => {
      const r = tavernFlags(s, K, P(['#2e343c', '#5c636c', '#677079', '#727b84', '#7d868f', '#88919a', '#949ca4']), false), N = K.field(s.w, s.h, 4, 4, 2191, { oct: 3 }), RIME = P(['#b8c4d0', '#ccd6e0']);
      s.each((x, y, i) => { if (s.hf[i] <= 0.16) s.set(x, y, RIME[K.hash2(x, y, 2193) > 0.5 ? 1 : 0]); else if (N[i] > 0.66) s.set(x, y, K.mixColor(s.get(x, y), RIME[1], Math.min(0.7, (N[i] - 0.66) * 5))); });
      return r;
    } },
    // the Praetory's walls: grey-blue ashlar gone white with rime along every block's top and in patches over its face
    frost_wall: { px: [48, 48], normalScale: 0.8, gen: (s, ctx) => {
      const r = ashlar(s, ctx, K, P(['#3c4450', '#4a535f', '#58616e', '#66707c', '#747e8a', '#838c97', '#929aa4', '#a0a8b1']), ['#2c323b', '#262b33'], ['#7c8a9a', '#8a8a92']);
      const N = K.field(s.w, s.h, 5, 5, 2181, { oct: 3 }), RIME = P(['#c8d4e0', '#dbe4ee', '#e8eef5']);
      s.each((x, y, i) => {
        const top = s.hf[i] > 0.05 && y % 12 <= 2 && K.hash2(x, y >> 2, 2183) > 0.2;
        if (top || N[i] > 0.64) s.set(x, y, K.mixColor(s.get(x, y), RIME[N[i] > 0.75 ? 2 : N[i] > 0.68 ? 1 : 0], top ? 0.75 : Math.min(0.85, (N[i] - 0.64) * 6)));
      });
      return r;
    } },
  };
});

// a prop of ours built in the page (hybrid.js: a dungeon's furniture, gsprite.js), from its canvas: stood facing the
// camera at its tile's middle with a soft shadow, or laid under the figures when it lies on the floor (a binding circle,
// a bedroll: walked over)
const ourSheets = new Map();
function standOurs(p) {
  let sheet = ourSheets.get(p.canvas);
  if (!sheet) {
    const tex = new THREE.CanvasTexture(p.canvas); tex.magFilter = tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false; tex.colorSpace = THREE.SRGBColorSpace;
    sheet = { texture: tex, frameWidth: p.canvas.width, frameHeight: p.canvas.height, columns: 1, rows: 1, pixelsPerUnit: NATIVE_PER_UNIT, anchor: [p.ax / p.canvas.width, 0],
      animations: { idle_down: { frames: [{ col: 0, row: 0 }], fps: 1, loop: false } }, name: `ember-prop:${p.id}`, canvas: p.canvas, refs: 0 };
    ourSheets.set(p.canvas, sheet);
  }
  sheet.refs++;   // (the perf pass, v1.146: every floor's furniture came from new canvases, and their textures were never let go)
  const s = new Sprite3D(sheet, { ...SPRITE_OPTS, emissiveIntensity: 0.3, castShadow: false, blobShadow: !p.flat });   // (a little of their own colour: lit only by the hemisphere and a far torch, they read as cut-outs)
  s.name = `ember:prop:${p.id}`; s.userData.ourSheet = sheet;
  standAt(s, p.x, p.z, p.canvas.height - p.ay, NATIVE_PER_UNIT);
  if (p.flat) s.traverse((o) => { o.renderOrder = -1; if (o.material) o.material.depthWrite = false; });
  game.engine.scene.add(s); envSprites.push(s);
  s.update(0, game.engine.camera);
}

// ── the farm's beasts, alive (the owner, 2026-11-01: "The cows look bad too") ─────────────────────────────────────
// Emberlit animates them (render/beasts.js: the tail swished, the head lifted to chew), from frames baked beside each
// in the env atlas (cow_1, cow_1~tl, cow_1~tr, cow_1~hd). The converter leaves them out of the level; hybrid.js hands
// the frame Emberlit chose each frame, and it's drawn here as a figure is: a sprite facing the camera at its foot, with
// its shadow, from a texture cut once a frame of the atlas.
const envFrames = new Map();                                  // id → sheet | null (loading) | false
let envRegion = 'vale';
function envSheet(id) {
  if (envFrames.has(id)) return envFrames.get(id);
  envFrames.set(id, null);
  const sets = ['env', `town-${envRegion}`];
  Promise.all(sets.map((n) => json(`${ASSETS}env/${n}.json`))).then(async (all) => {
    for (let i = 0; i < sets.length; i++) {
      const m = all[i]?.sprites?.[id]; if (!m) continue;
      const img = await image(`${ASSETS}env/${sets[i]}.alb.png?v=${all[i]._v}`);
      const c = document.createElement('canvas'); c.width = m.w; c.height = m.h;
      /** @type {CanvasRenderingContext2D} */ (c.getContext('2d')).drawImage(img, m.x, m.y, m.w, m.h, 0, 0, m.w, m.h);
      const tex = new THREE.CanvasTexture(c); tex.magFilter = tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false; tex.colorSpace = THREE.SRGBColorSpace;
      envFrames.set(id, { texture: tex, frameWidth: m.w, frameHeight: m.h, columns: 1, rows: 1, pixelsPerUnit: NATIVE_PER_UNIT, anchor: [m.ax / m.w, 0], below: m.h - m.ay,
        animations: { idle_down: { frames: [{ col: 0, row: 0 }], fps: 1, loop: false } }, name: `ember-beast:${id}` });
      return;
    }
    envFrames.set(id, false);
  }).catch(() => envFrames.set(id, false));
  return null;
}
// ── what Emberlit draws without an atlas (hybrid.js bits): Teague's lantern-cage held at his side, the bolts and arrows
// in flight; a sheet a canvas, pooled as the figures are (the pools' sweep hides what a frame doesn't use)
const bitSheets = new WeakMap();
function bitSheet(b) {
  let sh = bitSheets.get(b.canvas);
  if (!sh) {
    const tex = new THREE.CanvasTexture(b.canvas); tex.magFilter = tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false; tex.colorSpace = THREE.SRGBColorSpace;
    sh = { texture: tex, frameWidth: b.canvas.width, frameHeight: b.canvas.height, columns: 1, rows: 1, pixelsPerUnit: NATIVE_PER_UNIT, anchor: [b.ax / b.canvas.width, 0],
      animations: { idle_down: { frames: [{ col: 0, row: 0 }], fps: 1, loop: false } }, name: 'ember-bit' };
    bitSheets.set(b.canvas, sh);
  }
  return sh;
}
function bitFor(sheet, n) {
  let p = pools.get(sheet); if (!p) pools.set(sheet, (p = []));
  while (p.length <= n) { const s = new Sprite3D(sheet, { ...SPRITE_OPTS, castShadow: false, blobShadow: false }); s.visible = false; game.engine.scene.add(s); p.push(s); }
  return p[n];
}
// ── the Abbess's water (hybrid.js water): a dark teal square a flooded tile, the tide line a little lighter, laid over
// the floor as Emberlit tints it (renderer.js paintHazards); one instanced draw, rebuilt only when the water comes in
const WATER = { mesh: null, id: '', cap: 0 };
// the floor's gates (hybrid.js gatesOf; GDD §3.4 v1.70, v1.118 a gate a room): an iron portcullis across each way into a
// room still shut, three bars and two rails a tile on the tile's room-side edge, stood up across the corridor; one
// instanced mesh a gate, built once. As it opens it sinks into the floor (drop 0 → 1, eased in: it starts slow, then
// goes), and it's gone. A gate not in the frame's list (another floor's, or long down) is put away.
const GATE_H = 2.3, GATE_BAR = 0.07;
const gateMeshes = new Map();                                  // gate id → its mesh
const GATE_GEO = new THREE.BoxGeometry(1, 1, 1);
function gateMeshOf(g) {
  const n = g.cells.length * 5, mat = new THREE.MeshStandardMaterial({ color: 0x2c2a2f, roughness: 0.48, metalness: 0.65, emissive: 0x120d08 });
  const mesh = new THREE.InstancedMesh(GATE_GEO, mat, n); mesh.name = 'ember:gate'; mesh.castShadow = true; mesh.frustumCulled = false;
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), Sc = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  let i = 0;
  for (const [x, z, dx, dz] of g.cells) {
    const y = game.tileMap.getHeight(x, z), ex = x + dx * 0.22, ez = z + dz * 0.22, ang = dx ? Math.PI / 2 : 0;   // (on the room's side; the bars along the edge)
    Q.setFromAxisAngle(up, ang);
    for (const o of [-0.17, 0, 0.17]) {                         // the bars
      P.set(ex + (dx ? 0 : o), y + GATE_H / 2, ez + (dx ? o : 0)); Sc.set(GATE_BAR, GATE_H, GATE_BAR);
      M.compose(P, Q, Sc); mesh.setMatrixAt(i++, M);
    }
    for (const hy of [0.55, 1.75]) {                            // the rails across, a tile wide
      P.set(ex, y + hy, ez); Sc.set(0.52, GATE_BAR * 1.4, GATE_BAR * 1.2);
      M.compose(P, Q, Sc); mesh.setMatrixAt(i++, M);
    }
  }
  mesh.instanceMatrix.needsUpdate = true;
  return mesh;
}
const gateSeen = new Set();
function placeGates(list) {
  gateSeen.clear();
  if (game) for (const g of list || []) {
    let mesh = gateMeshes.get(g.id);
    if (!mesh || !mesh.parent) { if (mesh) { mesh.material.dispose(); mesh.dispose?.(); } mesh = gateMeshOf(g); game.engine.scene.add(mesh); gateMeshes.set(g.id, mesh); }
    const d = Math.max(0, Math.min(1, g.drop));
    mesh.visible = d < 1;
    mesh.position.y = -(GATE_H + 0.1) * d * d;                  // (into the floor: the floor hides what's sunk)
    gateSeen.add(g.id);
  }
  for (const [id, mesh] of gateMeshes) if (!gateSeen.has(id)) { mesh.removeFromParent(); mesh.material.dispose(); mesh.dispose?.(); gateMeshes.delete(id); }
}
function placeWater(w) {
  if (!w || !w.cells.length) { if (WATER.mesh) WATER.mesh.visible = false; WATER.id = ''; return; }
  if (w.id === WATER.id && WATER.mesh) { WATER.mesh.visible = true; return; }
  const n = w.cells.length / 3;
  if (!WATER.mesh || WATER.cap < n) {
    if (WATER.mesh) { game.engine.scene.remove(WATER.mesh); WATER.mesh.geometry.dispose(); WATER.mesh.material.dispose(); }
    const geo = new THREE.PlaneGeometry(0.5, 0.5); geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.72, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, toneMapped: false });
    WATER.cap = Math.max(256, Math.ceil(n * 1.5)); WATER.mesh = new THREE.InstancedMesh(geo, mat, WATER.cap); WATER.mesh.renderOrder = 2; WATER.mesh.frustumCulled = false;
    game.engine.scene.add(WATER.mesh);
  }
  const m = new THREE.Matrix4(), deep = new THREE.Color().setRGB(16 / 255, 54 / 255, 64 / 255, THREE.SRGBColorSpace), shore = new THREE.Color().setRGB(40 / 255, 92 / 255, 104 / 255, THREE.SRGBColorSpace);
  for (let i = 0; i < n; i++) { const x = w.cells[i * 3], z = w.cells[i * 3 + 1]; m.makeTranslation(x, game.tileMap.getHeight(x, z) + 0.035, z); WATER.mesh.setMatrixAt(i, m); WATER.mesh.setColorAt(i, w.cells[i * 3 + 2] ? shore : deep); }
  WATER.mesh.count = n; WATER.mesh.instanceMatrix.needsUpdate = true; if (WATER.mesh.instanceColor) WATER.mesh.instanceColor.needsUpdate = true;
  WATER.mesh.visible = true; WATER.id = w.id;
}
const beastPool = [];                                         // Sprite3D, re-sheeted as their frame changes
function beastSprite(n, sheet) {
  let s = beastPool[n];
  if (s && s.sheet !== sheet) { game.engine.scene.remove(s); s.dispose?.(); s = null; }
  if (!s) { s = new Sprite3D(sheet, { ...SPRITE_OPTS }); game.engine.scene.add(s); beastPool[n] = s; }
  if (s.material.emissiveIntensity !== figGlow) s.material.emissiveIntensity = figGlow;
  return s;
}

// ── the fights' light, in Luminati's own render ─────────────────────────────────────────────────────────────────────
// Emberlit's fx.js draws every blow's and spell's light on black into its emissive plane (hybrid.js `light`). Laid over
// Luminati's finished picture after its post pass as light (added), with a little bloom from a few taps round each
// pixel, placed as Emberlit composites its window. (It was two page layers blended over the canvas, plus-lighter and a
// CSS blur: on a phone's Safari the top bar's words above them came out soft.)
const LIGHT_VS = `uniform vec4 uRect; uniform vec2 uView; varying vec2 vUv;
void main() { vUv = position.xy; vec2 p = uRect.xy + position.xy * uRect.zw; gl_Position = vec4(p.x / uView.x * 2.0 - 1.0, 1.0 - p.y / uView.y * 2.0, 0.0, 1.0); }`;
// Each lit texel's alpha holds its owner's depth key (fx.js flush; 0: none): where the scene's own surface at that pixel
// stands above the floor and nearer the camera than the owner (a wall, a pillar, a figure in front), the light is cut
// to Emberlit's 0.22. The floor never hides it: sparks fall onto the ground in front. A key is a sim x + y, the
// iso view's depth; the scene's is rebuilt from its depth buffer.
const LIGHT_FS = `uniform sampler2D tEmi, tDepth; uniform vec2 uTexel, uBuf; uniform mat4 uInvVP; uniform vec4 uKey; uniform float uFloor; varying vec2 vUv;
void main() {
  vec4 e = texture2D(tEmi, vUv); vec3 c = e.rgb * 2.4, g = vec3(0.0); float own = e.a;
  for (int i = 0; i < 8; i++) { float a = float(i) * 0.785398; vec2 d = vec2(cos(a), sin(a)) * uTexel;
    vec4 n = texture2D(tEmi, vUv + d * 2.0), f = texture2D(tEmi, vUv + d * 4.5); g += n.rgb + f.rgb * 0.6; own = max(own, max(n.a, f.a)); }
  float k = 1.0;
  if (uKey.w > 0.5 && own > 0.002) {
    vec2 suv = gl_FragCoord.xy / uBuf; float z = texture2D(tDepth, suv).x;
    if (z < 1.0) {
      vec4 w = uInvVP * vec4(suv * 2.0 - 1.0, z * 2.0 - 1.0, 1.0); w.xyz /= w.w;
      float scene = 2.0 * (w.x + w.z) + uKey.z, eff = uKey.x + own * 255.0 * uKey.y;
      if (w.y > uFloor && scene > eff + 1.5) k = 0.22;
    }
  }
  gl_FragColor = vec4((c + g * 0.12) * k, 1.0);
}`;
const light = { scene: null, cam: null, mat: null, tex: null, on: false, keyed: false };
function lightPass() {
  if (!light.on || !game) return;
  const r = game.engine.renderer, ac = r.autoClear, U = light.mat.uniforms, cam = game.engine.camera;
  U.tDepth.value = game.postfx?.depthTexture || null; U.uKey.value.w = light.keyed && U.tDepth.value ? 1 : 0;
  r.getDrawingBufferSize(U.uBuf.value);
  U.uInvVP.value.multiplyMatrices(cam.matrixWorld, cam.projectionMatrixInverse);
  r.autoClear = false; r.setRenderTarget(null); r.render(light.scene, light.cam); r.autoClear = ac;
}
/** this frame's light: upload the plane only when anything is lit (a scan of its words), else draw nothing */
function setLight(L) {
  if (!L || !L.emi) { light.on = false; return; }
  const words = new Uint32Array(L.emi.buffer, L.emi.byteOffset, L.emi.byteLength >> 2);
  let any = false; const lit = FX ? litBox(words, L.w, L.h) : null; if (FX) any = !!lit; else for (let i = 0; i < words.length; i++) if (words[i] & 0x00ffffff) { any = true; break; }
  light.on = any; if (!any) return;
  if (!light.scene) {
    light.scene = new THREE.Scene(); light.cam = new THREE.Camera();
    light.mat = new THREE.ShaderMaterial({ vertexShader: LIGHT_VS, fragmentShader: LIGHT_FS, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending,
      ...planeOf(LIGHT_FS),   // (look `fx`: over the picture with its hue kept, not added to it: look/fxplane.js)
      uniforms: { tEmi: { value: null }, uTexel: { value: new THREE.Vector2() }, uRect: { value: new THREE.Vector4() }, uView: { value: new THREE.Vector2() },
        tDepth: { value: null }, uBuf: { value: new THREE.Vector2(1, 1) }, uInvVP: { value: new THREE.Matrix4() }, uKey: { value: new THREE.Vector4() }, uFloor: { value: 1.2 } } });   // (the floor of our levels is 1: convert.js GROUND_Y)
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 1, 0], 3)); geo.setIndex([0, 2, 1, 1, 2, 3]);
    const mesh = new THREE.Mesh(geo, light.mat); mesh.frustumCulled = false; light.scene.add(mesh);
    game.engine.events.on('afterRender', lightPass);
  }
  if (!light.tex || light.tex.image.width !== L.w || light.tex.image.height !== L.h || light.tex.image.data !== L.emi) {
    light.tex?.dispose();
    light.tex = new THREE.DataTexture(L.emi, L.w, L.h, THREE.RGBAFormat); light.tex.flipY = false;
    light.tex.magFilter = light.tex.minFilter = THREE.LinearFilter; light.tex.generateMipmaps = false;
    light.mat.uniforms.tEmi.value = light.tex; light.mat.uniforms.uTexel.value.set(1 / L.w, 1 / L.h);
  }
  light.tex.needsUpdate = true;
  light.mat.uniforms.uRect.value.set(L.x, L.y, L.w * L.px, L.h * L.px);
  light.mat.uniforms.uView.value.set(innerWidth, innerHeight);
  if (lit) cutTo(light.scene.children[0], lit, L.w, L.h);
  light.keyed = !!L.key;
  if (L.key) light.mat.uniforms.uKey.value.set(L.key.base, L.key.step, L.key.origin, 1);
}

// ── the shadow pass's programs, compiled at the load (the load-times check, test/browser/run.mjs 15c4) ────────────────
// three.js (r186, WebGLShadowMap) draws every plain caster into the sun's map with one shared depth material, copying
// each caster's face side and map onto it without marking it changed; it picks a new program for it only when something
// else forces one (a skinned caster after a plain one, an instanced one, a clone of its own), and then the variant of
// whichever caster came first. So which depth programs got compiled, and when, followed the order the shadow pass met
// the casters in: what stood in the sun's frustum, which people were in the scene. The browser check's count on the
// fourth trip read 82 or 83 as it happened (Thornwick's watermill, a mapped front-faced kit piece, the first plain caster
// after a figure on one trip, not on another), and in play that was a compile mid-walk. And Luminati's swap compiles
// its level's programs and primes its depth programs (Game._compileScene, ShadowCasters.primeShadowPrograms) before
// our art is stood in it (placeEnv: the kit's pieces, the cards), so a kit piece's own programs compiled when it first
// came into view. Now, once our art stands (warmOurs): every program of the scene compiled, then one shadow-only proxy a
// depth variant of the scene's casters (keyed as three derives the program), each marking its depth material changed as
// it's drawn, so each variant's program is compiled by that frame, behind the overlay; and a figure's meshes do the
// same at their first shadow draw (figureFor: their programs with the figure, not when the order turns them up).
const SHADOW_SIDE = { [THREE.FrontSide]: THREE.BackSide, [THREE.BackSide]: THREE.FrontSide, [THREE.DoubleSide]: THREE.DoubleSide };
let depthPrimer = null, warmStat = null;   // (warmStat, loadStats: the last warm-up's ms and depth variants)
/** (WebGLShadowMap getDepthMaterial) what of a caster's material its depth program is keyed by: the mesh's custom depth
 *  material (by its program, not itself), else its own clone of three's (alpha-tested and the like) or the shared one;
 *  each given the material's face side, map, alpha map and test, displacement and clipping */
function depthVariant(m, dm) {
  const own = !!((m.displacementMap && m.displacementScale !== 0) || ((m.alphaMap || m.map) && m.alphaTest > 0) || m.alphaToCoverage || m.clipShadows);
  const kind = dm ? `${dm.type}/${dm.customProgramCacheKey()}/${dm.depthPacking ?? ''}/${dm.defines ? JSON.stringify(dm.defines) : ''}` : own ? 'own' : 'shared';
  const side = m.shadowSide ?? SHADOW_SIDE[m.side];
  return `${kind}:${side}:${m.map ? 'm' + m.map.channel : ''}:${m.alphaMap ? 'a' + m.alphaMap.channel : ''}:${m.alphaTest > 0 || m.alphaToCoverage ? 't' : ''}:${m.displacementMap ? 'd' : ''}:${m.clipShadows && m.clippingPlanes ? m.clippingPlanes.length + (m.clipIntersection ? 'i' : 'u') : ''}`;
}
/** (a caster's onBeforeShadow, once a material: three picks the program of this caster's own variant) */
function freshDepth(renderer, object, camera, shadowCamera, geometry, depthMaterial) {
  depthMaterial.needsUpdate = true;
  const u = object.userData; u.depthMarks = (u.depthMarks || 0) + 1;
  if (u.depthMarks >= (Array.isArray(object.material) ? object.material.length : 1)) { delete object.onBeforeShadow; delete u.depthMarks; }
}
/** one shadow-only proxy a depth variant of the plain, instanced, point and line casters under root (skinned ones: a
 *  figure's own, freshDepth); `drawn` once a frame's sun pass has drawn every one */
function primeDepth(root, lights) {
  const best = new Map();
  root.traverse((o) => {
    if (!(o.isMesh || o.isPoints || o.isLine) || !o.castShadow || !o.geometry || o.isSkinnedMesh || o.isBatchedMesh) return;
    const g = o.geometry, dm = o.customDepthMaterial, mats = [].concat(o.material);
    if (!mats.some((m) => m && m.visible)) return;
    let key = o.isInstancedMesh ? `I${o.instanceColor ? 'c' : ''}${o.morphTexture ? 'm' : ''}` : o.isPoints ? 'P' : o.isLine ? `L${o.isLineSegments ? 's' : o.isLineLoop ? 'l' : ''}` : 'M';
    key += `|${Object.keys(g.attributes).sort().join(',')}|${Object.keys(g.morphAttributes).sort().join(',')}`;
    for (const m of mats) key += m && m.visible ? '|' + depthVariant(m, dm) : '|-';
    const n = g.index ? g.index.count : (g.attributes.position?.count ?? 0), had = best.get(key);
    if (!had || n < had.n) best.set(key, { o, n });
  });
  const group = new THREE.Group(), proxies = [], shadowOnly = (fr) => lights.some((L) => L.shadow?.getFrustum?.() === fr);
  group.name = 'ember:depthPrimer'; group.position.set(0, -1000, 0);   // (far under the world: the sun's map clips it)
  let drawn = 0;
  const seen = function () { if (!this.userData.primed) { this.userData.primed = true; drawn++; } };
  for (const { o } of best.values()) {
    const p = o.isInstancedMesh ? new THREE.InstancedMesh(o.geometry, o.material, 1) : o.isPoints ? new THREE.Points(o.geometry, o.material) : o.isLineSegments ? new THREE.LineSegments(o.geometry, o.material) : o.isLineLoop ? new THREE.LineLoop(o.geometry, o.material) : o.isLine ? new THREE.Line(o.geometry, o.material) : new THREE.Mesh(o.geometry, o.material);
    if (o.isInstancedMesh && o.instanceColor) p.setColorAt(0, new THREE.Color(1, 1, 1));
    if (o.isInstancedMesh && o.morphTexture) p.morphTexture = o.morphTexture;
    if (o.customDepthMaterial) p.customDepthMaterial = o.customDepthMaterial;
    p.castShadow = true; p.receiveShadow = false; p.frustumCulled = true; p.intersectsFrustum = shadowOnly;   // (the sun's pass alone, whatever its frustum)
    p.onBeforeShadow = freshDepth; p.onAfterShadow = seen;
    group.add(p); proxies.push(p);
  }
  return { object: group, count: proxies.length, get drawn() { return drawn >= proxies.length; },
    dispose() { group.removeFromParent(); for (const p of proxies) if (p.isInstancedMesh) { p.morphTexture = null; p.dispose(); } proxies.length = 0; } };   // (an instanced proxy's own buffers; the morph texture is the caster's)
}
function dropDepthPrimer() { if (depthPrimer) { depthPrimer.dispose(); depthPrimer = null; } }
/** our art's programs, once it stands in a level: every one of the scene's (those compiled before only looked up), and
 *  the depth programs, drawn by one frame behind the overlay (the primer stays till a frame of the sun's pass has drawn
 *  it: none while the shadows are off) */
async function warmOurs() {
  if (!game?.engine) return;
  const t0 = performance.now();
  if (FX) fxWarm(game, quality);
  try {
    await game._compileScene();
    const tc = performance.now();
    dropDepthPrimer();
    const sun = game.lighting?.sun; if (!sun) return;
    depthPrimer = primeDepth(game.engine.scene, [sun]);
    game.engine.scene.add(depthPrimer.object);
    const n = depthPrimer.count;
    await game._frames(1);
    if (depthPrimer?.drawn) dropDepthPrimer();
    warmStat = { ms: Math.round(performance.now() - t0), compile: Math.round(tc - t0), variants: n };
  } catch (err) { console.warn('[luminati] warming our art:', err); }
}

// ── the menu's Quality (above: quality) ───────────────────────────────────────────────────────────────────────────
// applied at once and at every level built (settings()); a change of shadow type or light count recompiles the lit
// programs once, three.js seeing the change
function applyQuality() {
  const R = game?.engine?.renderer; if (!R) return;
  if (LIGHT) lightQuality(quality);
  if (DEEP) deepQuality(quality);
  if (FIGS) figQuality(quality, figs.values());
  const t = quality === 'low' && !LIGHT ? THREE.BasicShadowMap : THREE.PCFShadowMap;   // (the look's light: one bilinear tap on low, look/light.js)
  if (R.shadowMap.type !== t) {
    R.shadowMap.type = t; R.shadowMap.needsUpdate = true;
    game.engine.scene.traverse((q) => { if (q.material) for (const m of [].concat(q.material)) m.needsUpdate = true; });
  }
  applyGrade(); lampsTo(lampsFor()); showWisps();
}
// the grade's fine grain (skyFor sets each level's grade; this lays Low's over it)
function applyGrade() {
  const G = game?.postfx?.settings?.grade; if (!G || !gradeKeep) return;
  Object.assign(G, quality === 'low' ? { sharpen: 0, grain: 0, chromaticAberration: 0 } : gradeKeep);
}
// the lamp pool at n lights: a new fixed pool, the level's lamps wired into it again (its story lamps hidden as they
// were), the old one let go; the levels set aside and one built ahead held the old pool, so they're dropped (built again
// when visited). At boot the pool is made at its size (boot: game.lightPool)
function lampsTo(n) {
  const old = game?.lightPool; if (!old || lampsSet === n || !game.lighting) return;
  shelf.clear(); sweepSheets(); dropPrep();
  const np = new LightPool(game.lighting, [], { size: n, fixed: true });
  game.lightPool = np; lampsSet = n;
  const w = game.world;
  if (w) { w._sharedPool = np; w._wireLights(); }
  old.dispose();
}
/** a fire landing's light (renderer.js blasts) on one of the effect lights */
const blastOn = (l, b, lamps) => l.set(b.x, game.tileMap.getHeight(b.x, b.z) + 1.6, b.z, { color: [2.0, 0.95, 0.32], intensity: 9 * b.k / (lamps ?? 1), distance: 7, decay: 1.6, flicker: 0.25 });
// of the effect lights, Low shows the hero's wisp and the spells' light (wispSlots: theirs, found as they're taken); the
// blast's flash and the spare go dark (each still taken and set: unseen)
function showWisps() {
  const S = game?.vfxLights?._slots; if (!S) return;
  // (before they're taken, the two that will be, the first and the third: else a page on Low with the look on built every lit program for nine
  // lights, then five, then seven)
  const own = wispSlots.length || !LOOK_ANY ? wispSlots : [S[0], S[2]];
  for (const sl of S) sl.handle.light.visible = quality !== 'low' || own.includes(sl);
}
const loaned = () => new Set((game?.vfxLights?._slots || []).filter((sl) => sl.loan));

// ── the camera: Emberlit's ──────────────────────────────────────────────────────────────────────────────────────────
const cam = { x: 0, y: 1, z: 0, ppu: 22, ready: false };
function placeCamera() {
  const rig = game.rig, camera = game.engine.camera;
  const D = innerHeight / (2 * cam.ppu * Math.tan((FOV / 2) * Math.PI / 180));
  rig.target = null; rig.bounds = null; rig.lift = 0;
  rig.minDistance = 1; rig.maxDistance = 1e6; rig.minPitch = 0; rig.maxPitch = Math.PI / 2; rig.freeYaw = true;
  rig.yaw = rig.yawTarget = yawDeg * Math.PI / 180; rig.pitch = rig.pitchTarget = pitchDeg * Math.PI / 180;
  rig.distance = rig.distanceTarget = D;
  rig.focusPoint.set(cam.x, cam.y, cam.z);
  if (Math.abs(camera.fov - FOV) > 1e-6 || Math.abs(camera.far - (D + 600)) > 1) {
    camera.fov = FOV; camera.near = Math.max(1, D - 300); camera.far = D + 600; camera.updateProjectionMatrix();
  }
  rig._apply(0);
  setFogStart(D - 7);
  // the lens focused on the middle of the screen, where the hero is: Luminati focuses on its player at its own short
  // distances and eases there; at this one the focus is the camera's distance, held
  const dofS = game.postfx?.settings?.dof;
  if (dofS) { dofS.autoFocus = false; dofS.focusDistance = D; }
}

async function boot(level) {
  await tables;
  // (read by the build's tags in Game.js: its UI under a hidden root of ours, its input on a target nothing sends to, its
  // sound never unlocked)
  // (and its pixel ratio: the phone's own, to 3×, where Luminati drew at 1.25× and the browser stretched it 2.4× on a 3×
  // phone: the owner's 4b "at 3x", docs/dungeon-kit-proposal.md §9)
  Object.assign(globalThis, { __emberUiRoot: uiRoot, __emberInputTarget: new EventTarget(), __emberSilent: true, __emberPixelRatio: PIXEL_RATIO });
  game = new Game({ container, level, source: 'emberfall', autostart: true, lang, fonts, look: 'diorama' });
  // one fixed pool of point lights for every level, as Luminati gives a campaign (its init makes one only for those): the
  // light count, and with it every lit program, the same from level to level, so a level's swap compiles no program the
  // last one had; and a level left can be set aside (swapLevel `keep` needs the shared pool). Its init writes null here.
  let pool = null;
  Object.defineProperty(game, 'lightPool', { configurable: true, enumerable: true, get: () => pool,
    set: (v) => { pool = v || pool || (game.lighting ? new LightPool(game.lighting, [], { size: (lampsSet = lampsFor()), fixed: true }) : null); } });
  if (LOOK_ANY) { let v = game.vfxLights; Object.defineProperty(game, 'vfxLights', { configurable: true, enumerable: true, get: () => v, set: (q) => { v = q; showWisps(); } }); }   // (their count settled before anything is compiled)
  await game.init(() => {});
  if (game.audio) game.audio.muted = true;                    // (the game has its own sound: src/audio/)
  game._updatePlayCamera = () => {};                          // (the camera is the game's: placeCamera)
  game._updateCameraBounds = () => {};
  game.start();
  await game.warmedUp;
  game.engine.stop();                                         // (the game steps it: frame())
  // a swap's warm-up frames, drawn here: Luminati's swapLevel waits for a few (`_frames`: the new level's programs finish
  // at their first draw), counting its engine's frames; that stopped, and the game stepping it only once a level is built
  // (hybrid.js frame), every swap waited out its one-second fallback. Now those few are drawn at once, back to back,
  // behind the overlay's black (renderer.js transit): a level set aside is back in two frames (7–10 ms each), not 1 s.
  game._frames = (n) => {
    for (let i = 0; i < n; i++) {
      try { game.engine.step(1 / 60); } catch (err) { console.warn('[luminati] a warm-up frame:', err); break; }
    }
    return Promise.resolve(undefined);
  };
  game.engine.events.on('lateUpdate', () => { if (game) { placeCamera(); if (LIGHT) lightFit(game, cam.y); } });
  // underground, the ambient is the game's (convert.js ambientOf), laid over the palette's after it updates
  game.engine.events.on('update', gradeByHour);
  game.engine.events.on('update', () => {
    const a = frameAmbient, L = game?.lighting; if (!a || !L?.hemi) return;
    L.hemi.color.setRGB(a.sky[0], a.sky[1], a.sky[2]); L.hemi.groundColor.setRGB(a.ground[0], a.ground[1], a.ground[2]); L.hemi.intensity = a.i;
    if (L.sun) L.sun.intensity *= a.sun;
  });
  // (the sun's shadow box, wide enough for the phone's whole view: Luminati's 26 stopped short of the screen's top and foot.
  // By the setter, which sizes the shadow's camera: till 2026-12-24 the field alone was set, so the box stayed at 26,
  // pushed off up the screen as if it were 34, its shadows gone from a wedge at the foot by day, and its texels
  // snapped to a grid that wasn't theirs)
  if (game.lighting) game.lighting.shadowExtent = 34;
  if (LIGHT) game.engine.events.on('update', () => lightFrame(game, frameAmbient));   // (after both: the key, the fill and the tone over the hour's)
  api.settings({});   // (what the menu set before the game was up: the shadows' edges, the resolution; a level swap applies them again)
}
function hidePlayer() {
  const p = game.player; if (!p) return;
  if (p.sprite) p.sprite.visible = false;
  p.visible = false;
}

// ── the fight's ground: rings at the fighters' feet, the churned mud and sluice (hybrid.js), drawn on the ground ────────
// The rings are Emberlit's footMark (its near arc in the side's colour), here a whole thin ring, a hand's breadth over the
// ground so the terrain never cuts it; the hazards a dark pool and its rim. Made once and reused: no material is made
// in a fight (a new program mid-fight is a hitch).
const RING_GEO = new THREE.RingGeometry(0.46, 0.6, 40), DISC_GEO = new THREE.CircleGeometry(1, 40), RIM_GEO = new THREE.RingGeometry(0.8, 1, 40);
// the foe the party is set on (a tap on it: battle.js focus): four arcs round its ring, turning, a hand outside it
const FOCUS_GEO = (() => { const g = []; for (let k = 0; k < 4; k++) g.push(new THREE.RingGeometry(0.7, 0.8, 10, 1, k * Math.PI / 2 + 0.25, Math.PI / 2 - 0.5)); return mergeGeo(g); })();
function mergeGeo(list) {
  const pos = [], idx = []; let base = 0;
  for (const g of list) { const p = g.getAttribute('position'), ix = g.getIndex(); for (let i = 0; i < p.count; i++) pos.push(p.getX(i), p.getY(i), p.getZ(i)); for (let i = 0; i < ix.count; i++) idx.push(ix.getX(i) + base); base += p.count; g.dispose(); }
  const m = new THREE.BufferGeometry(); m.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); m.setIndex(idx); return m;
}
// a foe's warning (renderer.js warnsNow, battle.js 'windup'): Luminati's own enemy marker (GroundMarkers' style 0: a
// red-orange rim, its fill 0.22 → 0.5 as the blow comes, the rim white as it lands), drawn as the rings are: a heavy
// blow's disc filling out to its rim under the one it's meant for; a shot's lane, a bed the length of the shot and its
// fill running along it to the mark. A lane is a unit strip from its start (x 0..1), turned and stretched to the shot.
const WRIM_GEO = new THREE.RingGeometry(0.88, 1, 40), LANE_GEO = new THREE.PlaneGeometry(1, 1).translate(0.5, 0, 0);
// the Kingstone's sweep (GDD §19 v1.105, battle.js ringTells): a 120° fan from its middle, filling out to its rim; its
// rim the arc alone (the fan's straight sides drawn as lanes)
const CONE_ARC = (2 * Math.PI) / 3, CONE_GEO = new THREE.CircleGeometry(1, 36, -CONE_ARC / 2, CONE_ARC), CRIM_GEO = new THREE.RingGeometry(0.93, 1, 36, 1, -CONE_ARC / 2, CONE_ARC);
// (v1.154) Lucan's Canticle (battle.js 'canticle' tells): a song, not a blow, so none of the warnings' red. Its front a pale
// gold band going out (BAND), a thin line where it will end (THIN), the song's waves running out from him to the front,
// each a ring scalloped like a sound's wave (WAVE, turning); broken, the band cracks into arcs thrown out (SHARD)
const THIN_GEO = new THREE.RingGeometry(0.965, 1, 72), BAND_GEO = new THREE.RingGeometry(0.88, 1, 72);
const WAVE_GEO = (() => { const n = 120, L = 16, pos = [], idx = []; for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI * 2, r = 1 + 0.022 * Math.sin(L * a); pos.push(Math.cos(a) * (r - 0.03), Math.sin(a) * (r - 0.03), 0, Math.cos(a) * r, Math.sin(a) * r, 0); } for (let i = 0; i < n; i++) idx.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); return g; })();
const SHARD_GEO = (() => { const g = []; for (let k = 0; k < 9; k++) { const a0 = (k / 9) * Math.PI * 2 + 0.12 * Math.sin(k * 2.3); g.push(new THREE.RingGeometry(0.9, 1, 8, 1, a0, (Math.PI * 2) / 9 - 0.22 - 0.06 * (k % 3))); } return mergeGeo(g); })();
const groundMat = () => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, toneMapped: false });
const groundPools = { ring: [], disc: [], rim: [], focus: [], wfill: [], wrim: [], lane: [], cone: [], crim: [], thin: [], band: [], wave: [], shard: [] };
const GEO = { ring: RING_GEO, disc: DISC_GEO, rim: RIM_GEO, focus: FOCUS_GEO, wfill: DISC_GEO, wrim: WRIM_GEO, lane: LANE_GEO, cone: CONE_GEO, crim: CRIM_GEO, thin: THIN_GEO, band: BAND_GEO, wave: WAVE_GEO, shard: SHARD_GEO };
const CAGE_GOLD = [255, 200, 96], CAGE_HOT = [255, 240, 190];   // (the Tithe-Reeve's arrears on the ground: skillfx.js C.tithe, titheHot)
const TWO_SIDED = new Set(['wave', 'shard']);   // (built here, their winding not three's: drawn from either side)
function groundMesh(kind, n) {
  const p = groundPools[kind];
  while (p.length <= n) { const m = new THREE.Mesh(GEO[kind], groundMat()); if (TWO_SIDED.has(kind)) m.material.side = THREE.DoubleSide; m.rotation.x = -Math.PI / 2; m.renderOrder = FX && (kind === 'wrim' || kind === 'crim') ? 7 : 2; m.visible = false; game.engine.scene.add(m); p.push(m); }
  return p[n];
}
function placeGround(m, x, z, r, col, a) {
  m.visible = a > 0.01; if (!m.visible) return;
  m.position.set(x, game.tileMap.getHeight(x, z) + 0.03, z); m.scale.setScalar(r);
  m.material.color.setRGB(col[0] / 255, col[1] / 255, col[2] / 255, THREE.SRGBColorSpace); m.material.opacity = a;
}
/** a lane on the ground from (x, z) toward (tx, tz), u (0..1) of the way, w wide */
function placeLane(m, x, z, tx, tz, u, w, col, a) {
  const dx = tx - x, dz = tz - z, len = Math.hypot(dx, dz) * u;
  m.visible = a > 0.01 && len > 0.02; if (!m.visible) return;
  m.position.set(x, Math.max(game.tileMap.getHeight(x, z), game.tileMap.getHeight(tx, tz)) + 0.05, z);
  m.rotation.z = Math.atan2(-dz, dx); m.scale.set(len, w, 1);
  m.material.color.setRGB(col[0] / 255, col[1] / 255, col[2] / 255, THREE.SRGBColorSpace); m.material.opacity = a;
}
const WARN = [255, 86, 30], WARN_HOT = [255, 238, 220], WARN_INK = [24, 6, 4];
// (v1.154) the Canticle's: a pale gold, a near-white at its moments, a warm dark under its front so it holds on a lit floor
const SONG = [255, 222, 150], SONG_HOT = [255, 246, 222], SONG_INK = [44, 32, 12];
// (v1.147) the First Pilgrim's gaze: the Ember's orange, hotter than the warnings' red; his sigil a deep red
/** the Grace's broadside's lane: the sea's cold grey-blue, its fill a paler foam (not the Pilgrim's orange sight) */
const SHOT_LANE = [120, 150, 176], SHOT_EDGE = [214, 232, 240];
// (G7, the Unpaid's rows: the dead rising in lanes, straw-gold over the warnings' red)
const ROWS = [240, 206, 120], ROWS_HOT = [255, 240, 196];
const VFLAME = [255, 120, 36];
const DREAD_ASH = [176, 168, 160], DREAD_ASH_HOT = [236, 230, 222], DREAD_HUSH = [186, 182, 198];   // (a PROTOTYPE: the Lampdream's words and its quiet)   // (T6: the vessel's flame lanes)
const GAZE = [255, 150, 50], SIGIL = [235, 36, 28], SIGIL_HOT = [255, 92, 60], GAZE_EYE = 4.3, GAZE_FWD = 0.45;   // (the eye's height over his feet and how far before them, units: round G2, measured on his model in the gaze's frames, drawn ×1.5)
// a beam: a cylinder from his eye to the lane's far end, additive, unlit, pooled
let BEAM_GEO = null, gazeFlare = 0; const beamPool = [];
// (round G3: from a fixed height the beam left his chest whenever his cast leant him: it starts at his eye now, wherever
// the clip has it. The eye's mesh (his glow's: creatures.js pilgrim) and its front-most vertex, the iris's, skinned each
// frame)
function eyeOf(root) {
  let m = null; root.traverse((o) => { if (!m && o.isSkinnedMesh && /^Eyes$/.test(o.name)) m = o; }); if (!m) return null;
  const P = m.geometry.attributes.position; let idx = 0, best = -Infinity;
  for (let i = 0; i < P.count; i++) { const z = P.getZ(i) - Math.abs(P.getX(i)) - Math.abs(P.getY(i) - 1.75); if (z > best) { best = z; idx = i; } }
  return { m, idx };
}
const _eye = new THREE.Vector3();
/** the First Pilgrim's eye in the world, or null (no figure of his drawn) */
function pilgrimEye() {
  for (const f of figs.values()) if (f.eye && f.root.visible) { const { m, idx } = f.eye; _eye.fromBufferAttribute(m.geometry.attributes.position, idx); m.applyBoneTransform(idx, _eye); return _eye.applyMatrix4(m.matrixWorld); }
  return null;
}
function beamMesh(n) {
  if (!BEAM_GEO) BEAM_GEO = new THREE.CylinderGeometry(1, 1, 1, 10, 1, true).translate(0, 0.5, 0).rotateX(Math.PI / 2);   // (along +z, from 0 to 1)
  while (beamPool.length <= n) {
    const m = new THREE.Mesh(BEAM_GEO, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    m.renderOrder = 3; m.visible = false; m.frustumCulled = false; game.engine.scene.add(m); beamPool.push(m);
  }
  return beamPool[n];
}
const _bA = new THREE.Vector3(), _bB = new THREE.Vector3();
function placeBeam(m, x, z, tx, tz, r, col, a) {
  m.visible = a > 0.01; if (!m.visible) return;
  const dx = tx - x, dz = tz - z, d = Math.hypot(dx, dz) || 1, eye = pilgrimEye();
  if (eye) _bA.copy(eye); else _bA.set(x + (dx / d) * GAZE_FWD, game.tileMap.getHeight(x, z) + GAZE_EYE, z + (dz / d) * GAZE_FWD);
  _bB.set(tx, game.tileMap.getHeight(tx, tz) + 0.05, tz);
  m.position.copy(_bA); m.lookAt(_bB); m.scale.set(r, r, _bA.distanceTo(_bB));
  m.material.color.setRGB((col[0] / 255) * a, (col[1] / 255) * a, (col[2] / 255) * a, THREE.SRGBColorSpace); m.material.opacity = 1;
}
// (the Reach's, docs/art-critic-pass-reach-fx.md) the Stoker's vents: slag coming up, molten orange, its heart hotter as it
// comes; the Weighmaster's pan's footprint in brass inside the red
const SLAG = [255, 122, 24], SLAG_HOT = [255, 206, 96], BRASS = [232, 186, 92];
// The Weighmaster's pan (battle.js 'scales' tells): a brass scale-pan on three chains, hung from out of sight over the one
// he weighs, coming down through its wind to land on the tell as it lands (its shadow on the floor closing on them), then
// hauled back up. One mesh (dish, chains, ring and the chain up merged), a unit across, scaled to the tell; pooled.
const PAN_DROP = 2.8;                                           // (units over the floor it starts from: over a man's head)
let PAN_GEO = null, PAN_MAT = null;
const panPool = [];
function panGeo() {
  if (PAN_GEO) return PAN_GEO;
  const parts = [], pts = [[0, 0], [0.55, 0.015], [0.86, 0.06], [0.98, 0.13], [1.03, 0.15], [1.0, 0.16]].map(([r, y]) => new THREE.Vector2(r, y));
  parts.push(new THREE.LatheGeometry(pts, 28));                                                          // the dish
  parts.push(new THREE.TorusGeometry(1.01, 0.03, 5, 28).rotateX(Math.PI / 2).translate(0, 0.15, 0));     // its rolled rim
  const top = new THREE.Vector3(0, 1.5, 0), up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < 3; i++) {                                                                          // the three chains to a ring
    const a = (i / 3) * Math.PI * 2 + 0.3, foot = new THREE.Vector3(Math.cos(a) * 0.96, 0.16, Math.sin(a) * 0.96), d = top.clone().sub(foot);
    const c = new THREE.CylinderGeometry(0.018, 0.018, d.length(), 4); c.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, d.clone().normalize())); c.translate((foot.x + top.x) / 2, (foot.y + top.y) / 2, (foot.z + top.z) / 2); parts.push(c);
  }
  parts.push(new THREE.TorusGeometry(0.07, 0.022, 4, 10).translate(0, 1.55, 0));                        // the ring
  parts.push(new THREE.CylinderGeometry(0.022, 0.022, 4, 4).translate(0, 3.6, 0));                      // the chain up, out of sight
  const geos = parts.map((g) => { const q = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(q.attributes)) if (k !== 'position' && k !== 'normal') q.deleteAttribute(k); if (!q.attributes.normal) q.computeVertexNormals(); return q; });
  PAN_GEO = mergeGeometries(geos); for (const g of [...parts, ...geos]) if (g !== PAN_GEO) g.dispose();
  return PAN_GEO;
}
function panMesh(n) {
  while (panPool.length <= n) {
    PAN_MAT ||= new THREE.MeshStandardMaterial({ color: new THREE.Color('#b8893a'), metalness: 0.55, roughness: 0.42, emissive: new THREE.Color('#ffc864'), emissiveIntensity: 0.12, side: THREE.DoubleSide });
    const m = new THREE.Mesh(panGeo(), PAN_MAT.clone()); m.castShadow = true; m.receiveShadow = false; m.visible = false; m.name = 'ember:pan'; game.engine.scene.add(m); panPool.push(m);
  }
  return panPool[n];
}
const easeIn = (u) => u * u * u;
const OCC_RAY = new THREE.Raycaster();   // (occluded(): the visibility check's ray)
// (occluded(): a card's pixel alpha where a ray met it, 0..255, read from its texture as Sprite3D samples it, offset +
// uv × repeat, flipped in y; null where the image can't be read. Each image is copied once into a canvas, for checks only.)
const cardPx = new WeakMap();
function cardAlpha(mat, uv) {
  const t = mat && mat.map, img = t && t.image;
  if (!uv || !img || !img.width) return null;
  let d = cardPx.get(img);
  if (!d) {
    try {
      const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
      const g = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d', { willReadFrequently: true })); g.drawImage(img, 0, 0);
      d = { w: c.width, h: c.height, px: g.getImageData(0, 0, c.width, c.height).data };
    } catch { return null; }
    cardPx.set(img, d);
  }
  let u = t.offset.x + uv.x * t.repeat.x, v = t.offset.y + uv.y * t.repeat.y;
  u -= Math.floor(u); v -= Math.floor(v);
  const x = Math.min(d.w - 1, Math.floor(u * d.w)), y = Math.min(d.h - 1, Math.floor((t.flipY ? 1 - v : v) * d.h));
  return d.px[(y * d.w + x) * 4 + 3];
}
let CARRY_UP = 6, CARRY_GAIN = 1.6;   // (the carry light over the models: its height and strength; settings({ carryUp, carryGain }) for look-dev)
let blastLight = null, carryLight = null, carryLevel = -1, focusSpin = 0, frameAmbient = null, inside = false;

// ── two skills in Luminati's own looks (renderer.js spells; docs/combat-fx.md "Frost Nova and Turn Undead on Luminati") ─
// Frost Nova: Luminati's ice mage's pieces (her Glacial Tomb): frost spreading over the ground with its cracks racing out
// (GroundFrost: painted from the cast, over a few frames, so it's ready as the nova lands), a ring of 3D ice crystals
// shooting up round its edge and one under each foe it took, glinting, cracking and sinking away; a cold spell light.
// Turn Undead: the cleric's (her Judgement): her sun glyph drawn under her as she casts, a shockwave out to its reach,
// a pillar of light striking down on each of the dead it took with a burst at its foot, a burst over her; a gold light.
// Made once, at the first fight, and warmed (their programs compiled behind the frames of a level being built); every
// piece freed when its spell ends. Emberlit draws these two skills itself (skillfx.js); here they replace its light.
const HOLY = { body: [1.15, 0.8, 0.16], core: [1.6, 1.25, 0.3], burst: [1.45, 1.08, 0.22], glyph: [0.85, 0.6, 0.12], ring: [0.8, 0.56, 0.1] };
// (the owner's review, 2026-11-08: the five Luminati looks) her heals' green-lime (HolySpellFx LIFE), a ward's azure, the
// taunt's amber, fire
const LIFE = { body: [0.32, 0.85, 0.1], core: [0.75, 1.65, 0.25] }, WARD = [0.45, 0.75, 1.4], TAUNT = [1.6, 0.85, 0.25], FLAME = [1.6, 0.8, 0.3];
const smooth = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u)), clamp01 = (u) => (u < 0 ? 0 : u > 1 ? 1 : u);
/** a crystal's eruption (IceSpellFx riseAt): up to 1.15 at 55 % of its rise, settling to 1 */
const riseAt = (u) => (u <= 0 ? 0 : u < 0.55 ? 1.15 * (1 - (1 - u / 0.55) ** 3) : u < 1 ? 1.15 - 0.15 * smooth((u - 0.55) / 0.45) : 1);
let SK = null, spellLight = null, spellLit = false;   // (spellLit: a spell holds its light this frame)
const spellLive = new Map(), qp = {}, camDir = new THREE.Vector3();
function spellKit() {
  if (SK || !game?.engine) return SK;
  const scene = game.engine.scene;
  const crystals = new IceCrystals({ capacity: 48 });
  const frost = new GroundFrost({ capacity: 4, heightField: { sample: (x, z) => game.tileMap.getHeight(x, z), surface: (x, z) => game.tileMap._surface(x, z), minX: 0, minZ: 0,
    get maxX() { return game.tileMap.width; }, get maxZ() { return game.tileMap.depth; } } });   // (read at each paint: the level of the moment)
  const quads = new FxQuads({ atlas: createFxAtlas(), capacity: 320, name: 'ember:spells' });
  const dome = new WardDome(), blades = new SpectralBlades({ capacity: 15 }), rocks = new RockSpikes({ capacity: 24 }), bells = new SpectralBells({ capacity: 2 });
  quads.enableHalo();
  scene.add(crystals.object); scene.add(frost.object); scene.add(quads.object); scene.add(dome.object); scene.add(blades.object); scene.add(rocks.object); scene.add(bells.object);
  crystals.warm(); frost.warm(); dome.warm(); blades.warm(); rocks.warm(); bells.warm();
  const wq = quads.alloc(); quads.set(wq, { frame: 'partyPillar', x: 0, y: -500, z: 0, mode: 'billboard', a: 1, halo: 1 });
  SK = { crystals, frost, quads, dome, blades, rocks, bells, warmQuad: wq, warmN: 4, domeOf: null };
  return SK;
}
function q(h, o) { for (const k in qp) delete qp[k]; Object.assign(qp, o); SK.quads.set(h, qp); }
function freeSpell(rec) {
  for (const h of rec.blades || []) SK.blades.free(h);
  for (const h of rec.rocks || []) SK.rocks.free(h);
  for (const h of rec.bells || []) SK.bells.free(h);
  if (rec.dome && SK.domeOf === rec) { SK.dome.hide(); SK.domeOf = null; }
  for (const h of rec.crystals) SK.crystals.free(h);
  for (const h of rec.quads) SK.quads.free(h);
  if (rec.gf >= 0) SK.frost.free(rec.gf);
}
// (v1.157) the Grace's broadside (docs/art-critic-pass-tidemark.md): for each lane landed this second, at its sea end
// (the ship's side) the guns' flash and their smoke rolling up and drifting, and along it the iron: three balls each
// skipping up the lane from the water, a splash where one strikes the sea and a kick of sand where it strikes the beach,
// each bounce lower, rolling to a stop at the lane's end. Its own records by the tell's key; the shot are small iron
// meshes of one pool, the flash, smoke, splashes and kicks the spells' quads.
const broadsides = [], bsLive = new Map(), shotPool = []; let shotMat = null;
function shotMesh(i) {
  if (!shotPool[i]) { shotMat ||= new THREE.MeshStandardMaterial({ color: 0x3a3a42, roughness: 0.45, metalness: 0.5 }); const m = new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 6), shotMat); m.castShadow = true; game.engine.scene.add(m); shotPool[i] = m; }
  return shotPool[i];
}
function broadside(list, dt) {
  const K = list.length || bsLive.size ? spellKit() : null; if (!K) { for (const m of shotPool) if (m.visible) m.visible = false; return; }
  const seen = new Set(), ns = { n: 0 };
  for (const t of list) {
    seen.add(t.key);
    let rec = bsLive.get(t.key);
    if (!rec) { rec = { flash: K.quads.alloc(), smoke: [0, 1, 2].map(() => K.quads.alloc()), kicks: [0, 1, 2, 3, 4, 5].map(() => K.quads.alloc()), seed: Math.abs(Math.round(t.x * 37 + t.z * 91 + t.dx * 53)) % 97, t, L: null }; bsLive.set(t.key, rec); }
    rec.t = t; rec.L = t.land;
    shotFrame(rec, t, t.land, ns);
  }
  // (the sim lets a landed tell go after 0.6 s: the cannonade and the shot play on here, on the frame's clock, to their end)
  for (const [key, rec] of bsLive) {
    if (seen.has(key)) continue;
    if (rec.L != null && rec.L < 3.2) { rec.L += dt; shotFrame(rec, rec.t, rec.L, ns); continue; }
    for (const h of [rec.flash, ...rec.smoke, ...rec.kicks]) K.quads.free(h); bsLive.delete(key);
  }
  for (let i = ns.n; i < shotPool.length; i++) if (shotPool[i].visible) shotPool[i].visible = false;
}
/** one lane's moment: before it lands (L null) the guns' smoke and the match; landed, L s since */
function shotFrame(rec, t, L, ns) {
  const y0 = game.tileMap.getHeight(t.x, t.z), len = t.r;
  if (L == null) {
    q(rec.flash, { frame: 'dragonEmbers', index: Math.floor(performance.now() / 120) % 2, x: t.x, y: y0 + 0.9, z: t.z, mode: 'billboard', scale: 0.6, r: 1.8, g: 0.8, b: 0.3, a: 0.5 + 0.5 * t.p, halo: 1 });
    rec.smoke.forEach((h, i) => q(h, { frame: 'dust', index: i % 3, x: t.x - t.dz * (i - 1) * 0.8, y: y0 + 0.8 + 0.2 * i, z: t.z + t.dx * (i - 1) * 0.8, mode: 'billboard', scale: 1.2, r: 0.7, g: 0.7, b: 0.74, a: 0.3 * t.p }));
    rec.kicks.forEach((h) => q(h, { frame: 'dust', index: 0, x: 0, y: -500, z: 0, mode: 'billboard', a: 0 }));
    return;
  }
  // landed: the flash (a third of a second white-orange), the smoke rolling out and up for two seconds and more
  q(rec.flash, { frame: 'dragonBlast', index: Math.min(5, Math.floor(L * 20)), x: t.x, y: y0 + 0.9, z: t.z, mode: 'billboard', scale: 2.4, r: 2.4, g: 1.5, b: 0.6, a: L < 0.35 ? 1 : 0, halo: 1 });
  rec.smoke.forEach((h, i) => { const k = Math.min(1, L / 2.6); q(h, { frame: 'dust', index: Math.min(2, Math.floor(k * 3)), x: t.x - t.dz * (i - 1) * 0.9 + t.dx * k * 0.6, y: y0 + 0.9 + 1.4 * k + 0.2 * i, z: t.z + t.dx * (i - 1) * 0.9 + t.dz * k * 0.6, mode: 'billboard', scale: 1.6 + 2.6 * k, r: 0.8, g: 0.8, b: 0.82, a: 0.8 * (1 - k) }); });
  // the iron: three balls, each a little behind the last, skipping up the lane: a hop every unit and a half, lower each time
  for (let b = 0; b < 3; b++) {
    const tb = L - b * 0.08 - (rec.seed % 5) * 0.01, m = shotMesh(ns.n++);
    if (tb <= 0) { m.visible = false; continue; }
    const end = len - b * 0.6, sp = 26, d = Math.min(end, tb * sp * Math.exp(-tb * 0.55)), hop = 1.6, ph = (d % hop) / hop, n = Math.floor(d / hop);
    const off = (b - 1) * t.w * 0.45, x = t.x + t.dx * d - t.dz * off, z = t.z + t.dz * d + t.dx * off;
    const hgt = 0.55 * Math.exp(-n * 0.55) * Math.sin(Math.PI * ph) * (d < end - 0.05 ? 1 : 0);
    m.visible = tb < 3.0; m.position.set(x, game.tileMap.getHeight(x, z) + 0.17 + hgt * 1.4, z);
    // where it strikes (each hop's landing): a splash on the sea, a kick of sand on the beach, a breath long
    const kh = rec.kicks[b * 2 + (n % 2)], kx = t.x + t.dx * n * hop - t.dz * off, kz = t.z + t.dz * n * hop + t.dx * off, wet = game.tileMap.getHeight(kx, kz) < 0.5;
    q(kh, { frame: 'dust', index: Math.min(2, Math.floor(ph * 3)), x: kx, y: game.tileMap.getHeight(kx, kz) + 0.25 + 0.3 * ph, z: kz, mode: 'billboard', scale: 0.9 + 0.9 * ph,
      r: wet ? 1.0 : 0.95, g: wet ? 1.05 : 0.84, b: wet ? 1.1 : 0.62, a: tb < 2.6 && n > 0 && d < end - 0.05 ? 0.9 * (1 - ph) : 0 });
  }
}
// (v1.154) burning pitch (battle.js hazards 'pitch', hybrid.js): over the tar pool and its rim (frame()), flames licking up
// across it, embers glowing on it, a smoke wisp off it; as it lands, a splash of fire. Kept a patch at a time by its key,
// its quads freed with it. The brightest patch lights the floor round it (the spells' light, when no spell wants it)
const pitchLive = new Map(), pitchSeen = new Set();
function placePitch(list, K, H, vx, vz) {
  pitchSeen.clear(); let best = null;
  for (const h of list || []) {
    if (h.kind !== 'pitch') continue;
    pitchSeen.add(h.key);
    let rec = pitchLive.get(h.key);
    if (!rec) { rec = { quads: [0, 1, 2, 3, 4].map(() => K.quads.alloc()), embers: K.quads.alloc(), splash: K.quads.alloc(), smoke: K.quads.alloc(), seed: (Math.abs(Math.round(h.x * 97 + h.z * 31)) % 97) + 1 }; pitchLive.set(h.key, rec); }
    const y = H(h.x, h.z), g = h.a, t = h.age, s0 = rec.seed;
    rec.quads.forEach((q0, i) => { const a = (i / 5) * Math.PI * 2 + s0 * 0.7, rr = h.r * (i ? 0.55 : 0.05) * (0.8 + 0.2 * ((s0 + i) % 3)), wob = 0.8 + 0.25 * Math.sin(t * 7 + i * 1.9 + s0);
      q(q0, { frame: 'bruteFlames', index: Math.floor(t * 12 + i * 1.7) % 4, x: h.x + Math.cos(a) * rr + vx * 0.05, y: y + 0.3 * wob * g, z: h.z + Math.sin(a) * rr + vz * 0.05, mode: 'billboard', scale: (i ? 0.42 : 0.55) * wob * g, r: 1.7, g: 0.78, b: 0.26, a: g > 0.05 ? 1 : 0, halo: 1 }); });
    q(rec.embers, { frame: 'dragonEmbers', index: Math.floor(t * 3) % 2, x: h.x, y: y + 0.035, z: h.z, mode: 'flat', scale: (h.r * 2) / 3, r: 1.5, g: 0.55, b: 0.18, a: g > 0.05 ? 0.9 : 0 });
    q(rec.splash, { frame: 'dragonBlast', index: Math.min(5, Math.floor(t * 16)), x: h.x + vx * 0.2, y: y + 0.4, z: h.z + vz * 0.2, mode: 'billboard', scale: 0.55, r: 1.9, g: 0.95, b: 0.35, a: t < 0.36 ? 1 : 0, halo: 1 });
    { const ph = (t * 0.45 + s0 * 0.13) % 1; q(rec.smoke, { frame: 'dust', index: Math.min(2, Math.floor(ph * 3)), x: h.x + 0.2 * Math.sin(t + s0), y: y + 0.5 + 1.1 * ph, z: h.z, mode: 'billboard', scale: 1.0 + 1.2 * ph, r: 0.14, g: 0.12, b: 0.11, a: 0.7 * (1 - ph) * g }); }
    const k = 0.35 * g + (t < 0.3 ? 0.6 * (1 - t / 0.3) : 0); if (!best || k > best.k) best = { x: h.x, z: h.z, k, color: [2.0, 0.85, 0.28] };
  }
  for (const [key, rec] of pitchLive) if (!pitchSeen.has(key)) { for (const q0 of [...rec.quads, rec.embers, rec.splash, rec.smoke]) K.quads.free(q0); pitchLive.delete(key); }
  return best;
}
/** the frame's spells: start, animate, end @param {any[]} spells @param {number} dt @param {number} [lamps] @param {boolean} [fight] @param {any[]} [hazards] */
function placeSpells(spells, dt, lamps, fight, hazards) {
  spellLit = false;
  if (!SK && !fight && !spells.length) return;                // (made as the first fight starts: warmed before anyone casts)
  const K = spellKit(); if (!K) return;
  if (K.warmN > 0 && --K.warmN === 0) { K.crystals.unwarm(); K.frost.unwarm(); K.dome.unwarm(); K.blades.unwarm(); K.rocks.unwarm(); K.bells.unwarm(); K.quads.free(K.warmQuad); }
  const seen = new Set(), H = (x, z) => game.tileMap.getHeight(x, z);
  game.engine.camera.getWorldDirection(camDir); const cl = Math.hypot(camDir.x, camDir.z) || 1, vx = -camDir.x / cl, vz = -camDir.z / cl;   // (toward the camera: a pillar stands a little in front of its foe)
  let light = null;
  for (const S of spells) {
    seen.add(S.key);
    let rec = spellLive.get(S.key);
    if (!rec) { rec = { crystals: [], quads: [], gf: -1, landed: false, seed: (S.seed >>> 0) % 8192 }; spellLive.set(S.key, rec); }
    const L = S.land;                                         // s since it landed (null: still being cast)
    if (FX && FXS[S.id]) { const lt = FXS[S.id](S, rec, L, K); if (lt && (!light || lt.k > light.k)) light = lt; continue; }   // (the AAA look's own: look/fxskills.js)
    if (S.id === 'frost_nova') {
      // (laid as it's cast, under the foe it's thrown at; he walks through the wind-up and it bursts where he's got to, so
      // it's laid again there, a third of a tile off or more: a patch is painted over six frames)
      if (L != null && !rec.landed && rec.gf >= 0 && Math.hypot(S.tx - rec.gx, S.tz - rec.gz) > 0.17) { K.frost.free(rec.gf); rec.gf = -1; }
      if (rec.gf < 0) { rec.gf = K.frost.add({ x: S.tx, z: S.tz, radius: Math.max(0.6, Math.min(7, S.r)), seed: rec.seed + 1 }); rec.gx = S.tx; rec.gz = S.tz; }
      if (L != null && !rec.landed) {                         // the eruption: a ring round the edge, one under each foe taken
        rec.landed = true; rec.spikes = [];
        const N = 7;
        for (let i = 0; i < N; i++) {
          const a = (i / N) * Math.PI * 2 + (rec.seed % 7) * 0.13, d = S.r * (0.72 + 0.12 * ((i * 37 + rec.seed) % 5) / 4), x = S.tx + Math.cos(a) * d, z = S.tz + Math.sin(a) * d;
          rec.spikes.push({ x, z, height: 0.75 + 0.35 * (((i * 53 + rec.seed) % 7) / 6), radius: 0.17, yaw: a, tiltX: Math.cos(a) * 0.18, tiltZ: Math.sin(a) * 0.18, start: 0.03 * i });
        }
        for (const o of S.reached.slice(0, 4)) rec.spikes.push({ x: o.x + 0.12, z: o.z - 0.18, height: 0.95, radius: 0.2, yaw: 0, tiltX: 0, tiltZ: 0, start: 0.05 });
        for (const sp of rec.spikes) { sp.h = K.crystals.spawn({ x: sp.x, y: H(sp.x, sp.z) - 0.02, z: sp.z, height: sp.height, radius: sp.radius, yaw: sp.yaw, tiltX: sp.tiltX, tiltZ: sp.tiltZ, seed: rec.seed + sp.x * 7 }); if (sp.h >= 0) rec.crystals.push(sp.h); }
      }
      const flare = L != null ? Math.exp(-L / 0.15) : 0;
      if (rec.gf >= 0) K.frost.set(rec.gf, { spread: L == null ? 0.08 * smooth(S.age / 0.38) : 0.08 + 0.92 * smooth(L / 0.3), cracks: L == null ? 0 : smooth((L - 0.04) / 0.5), fade: L == null ? 0 : smooth((L - 1.5) / 1.0), glow: 1 + 0.8 * flare });
      if (rec.spikes) for (const sp of rec.spikes) {
        if (sp.h < 0) continue;
        const u = (L - sp.start) / 0.13, crack = smooth((L - 0.55) / 0.3), sink = smooth((L - 0.88) / 0.3);
        K.crystals.set(sp.h, { rise: riseAt(u) * (1 - sink), crack, glint: smooth((L - 0.08 - sp.start) / 0.38), glow: 1 + 0.35 * Math.exp(-Math.max(0, L - sp.start - 0.07) / 0.1) + 0.2 * flare + 0.5 * crack });
      }
      const k = L == null ? 0.25 * smooth(S.age / 0.38) : 0.25 + 3.2 * flare + 0.6 * (1 - smooth((L - 0.4) / 0.6));
      if (!light || k > light.k) light = { x: S.tx, z: S.tz, k, color: [0.55, 0.95, 1.9] };
    } else if (S.id === 'turn_undead') {
      // her glyph under her: drawn as she casts, burning out after the burst
      if (!rec.glyph) { rec.glyph = K.quads.alloc(); rec.quads.push(rec.glyph); }
      const g = L == null ? smooth(S.age / 0.38) : 1, out = L == null ? 1 : 1 - smooth((L - 0.35) / 0.5), y0 = H(S.x, S.z) + 0.04;
      q(rec.glyph, { frame: 'partyGlyphHoly', x: S.x, y: y0, z: S.z, mode: 'flat', scale: (2 * S.r / 8) * (0.35 + 0.65 * g), rot: S.age * 0.9, r: HOLY.glyph[0], g: HOLY.glyph[1], b: HOLY.glyph[2], a: 0.85 * g * out * (L != null && L < 0.12 ? 1.25 : 1) });
      if (L != null) {
        if (!rec.landed) {                                    // the burst: the shockwave, a burst over her, a pillar on each of the dead
          rec.landed = true;
          rec.ring = K.quads.alloc(); rec.over = K.quads.alloc(); rec.quads.push(rec.ring, rec.over);
          rec.dead = S.reached.slice(0, 6).map((o) => { const d = Math.hypot(o.x - S.x, o.z - S.z); const body = K.quads.alloc(), core = K.quads.alloc(), foot = K.quads.alloc(); rec.quads.push(body, core, foot); return { x: o.x, z: o.z, at: 0.06 + 0.12 * Math.min(1, d / Math.max(0.5, S.r)), body, core, foot }; });
        }
        const u = smooth(L / 0.32);
        q(rec.ring, { frame: 'partyRing', index: L < 0.16 ? 0 : 1, x: S.x, y: y0 + 0.02, z: S.z, mode: 'flat', scale: (2.2 * S.r / 6) * (0.15 + 0.85 * u), r: HOLY.ring[0], g: HOLY.ring[1], b: HOLY.ring[2], a: 0.9 * (1 - smooth((L - 0.2) / 0.3)) });
        q(rec.over, { frame: 'partySunburst', index: Math.min(3, Math.floor(L / 0.08)), x: S.x + vx * 0.3, y: y0 + 1.5, z: S.z + vz * 0.3, mode: 'billboard', scale: 1.5, r: HOLY.burst[0], g: HOLY.burst[1], b: HOLY.burst[2], a: 1 - smooth((L - 0.15) / 0.2), halo: 1 });
        for (const D of rec.dead) {
          const t = L - D.at, yf = H(D.x, D.z), sc = 0.85, lift = (96 / 2 / 16) * sc;
          if (t < 0) { q(D.body, { frame: 'partyPillar', a: 0 }); q(D.core, { frame: 'partyPillar', a: 0 }); q(D.foot, { frame: 'partySunburst', a: 0 }); continue; }
          q(D.body, { frame: 'partyPillar', index: 1 + Math.min(2, Math.floor(t / 0.107)), x: D.x + vx * 0.15, y: yf + lift, z: D.z + vz * 0.15, mode: 'billboard', scale: sc, r: HOLY.body[0], g: HOLY.body[1], b: HOLY.body[2], a: 0.9 * Math.max(0, Math.min(1, (0.32 - t) / 0.14)) });
          q(D.core, { frame: 'partyPillar', index: 0, x: D.x + vx * 0.17, y: yf + lift, z: D.z + vz * 0.17, mode: 'billboard', scale: sc, r: HOLY.core[0], g: HOLY.core[1], b: HOLY.core[2], a: Math.max(0, Math.min(1, (0.24 - t) / 0.1)), halo: 1 });
          q(D.foot, { frame: 'partySunburst', index: Math.min(3, Math.floor(t / 0.08)), x: D.x, y: yf + 0.05, z: D.z, mode: 'flat', scale: 1.1, rot: t * 2, r: HOLY.burst[0], g: HOLY.burst[1], b: HOLY.burst[2], a: Math.max(0, 1 - t / 0.4), halo: 1 });
        }
      }
      const k = L == null ? 0.4 * smooth(S.age / 0.38) : 0.4 + 3.4 * Math.exp(-L / 0.18);
      if (!light || k > light.k) light = { x: S.x, z: S.z, k, color: [1.9, 1.4, 0.5] };
    } else if (S.id === 'mend' && L != null) {
      // her Mend (HolySpellFx's): three orbs flying from her staff to the ally, then a pillar of green light on them
      if (!rec.orbs) { rec.orbs = [0, 1, 2].map(() => K.quads.alloc()); rec.body = K.quads.alloc(); rec.core = K.quads.alloc(); rec.foot = K.quads.alloc(); rec.quads.push(...rec.orbs, rec.body, rec.core, rec.foot); }
      const y0 = H(S.x, S.z) + 1.2, y1 = H(S.tx, S.tz) + 0.9;
      rec.orbs.forEach((h, i) => { const u = clamp01((L - i * 0.05) / 0.3), arc = Math.sin(u * Math.PI) * 0.6;
        q(h, { frame: 'partyHolyOrb', index: Math.floor(L * 12) % 2, x: S.x + (S.tx - S.x) * u + vx * 0.2, y: y0 + (y1 - y0) * u + arc, z: S.z + (S.tz - S.z) * u + vz * 0.2, mode: 'billboard', scale: 1.2, r: LIFE.core[0], g: LIFE.core[1], b: LIFE.core[2], a: u > 0 && u < 1 ? 1 : 0, halo: 1 }); });
      const p = L - 0.3, yf = H(S.tx, S.tz), sc = 0.6, lift = (96 / 2 / 16) * sc;
      q(rec.body, { frame: 'partyPillar', index: 1 + Math.min(2, Math.max(0, Math.floor(p / 0.13))), x: S.tx + vx * 0.3, y: yf + lift, z: S.tz + vz * 0.3, mode: 'billboard', scale: sc, r: LIFE.body[0], g: LIFE.body[1], b: LIFE.body[2], a: p > 0 ? 0.85 * clamp01((0.45 - p) / 0.18) : 0 });
      q(rec.core, { frame: 'partyPillar', index: 0, x: S.tx + vx * 0.32, y: yf + lift, z: S.tz + vz * 0.32, mode: 'billboard', scale: sc, r: LIFE.core[0], g: LIFE.core[1], b: LIFE.core[2], a: p > 0 ? clamp01((0.28 - p) / 0.1) : 0, halo: 1 });
      q(rec.foot, { frame: 'partySunburst', index: Math.min(3, Math.max(0, Math.floor(p / 0.08))), x: S.tx, y: yf + 0.05, z: S.tz, mode: 'flat', scale: 1, rot: p * 2, r: LIFE.core[0], g: LIFE.core[1], b: LIFE.core[2], a: p > 0 ? Math.max(0, 1 - p / 0.5) : 0, halo: 1 });
      const k = p > 0 ? 2.6 * Math.exp(-p / 0.2) : 0.3;
      if (!light || k > light.k) light = { x: S.tx, z: S.tz, k, color: [0.6, 1.8, 0.5] };
    } else if (S.id === 'bless' && L != null) {
      // her glyph turning under her (Sanctuary's, in gold), a burst over each of the party
      if (!rec.glyph) { rec.glyph = K.quads.alloc(); rec.bursts = S.reached.slice(0, 4).map(() => K.quads.alloc()); rec.quads.push(rec.glyph, ...rec.bursts); }
      const g = smooth(L / 0.3) * (1 - smooth((L - 0.9) / 0.5));
      q(rec.glyph, { frame: 'partyGlyphHoly', x: S.x, y: H(S.x, S.z) + 0.04, z: S.z, mode: 'flat', scale: 0.32 + 0.14 * smooth(L / 0.3), rot: L * 0.8, r: HOLY.glyph[0], g: HOLY.glyph[1], b: HOLY.glyph[2], a: 0.9 * g });
      rec.bursts.forEach((h, i) => { const o = S.reached[i], t = L - 0.15; q(h, { frame: 'partySunburst', index: Math.min(3, Math.max(0, Math.floor(t / 0.08))), x: o.x + vx * 0.2, y: H(o.x, o.z) + 1.7, z: o.z + vz * 0.2, mode: 'billboard', scale: 0.9, r: HOLY.burst[0], g: HOLY.burst[1], b: HOLY.burst[2], a: t > 0 ? Math.max(0, 1 - t / 0.4) : 0, halo: 1 }); });
      const k = 1.8 * Math.exp(-L / 0.35);
      if (!light || k > light.k) light = { x: S.x, z: S.z, k, color: [1.9, 1.4, 0.5] };
    } else if (S.id === 'cleave' && L != null) {
      // three spectral swords (the swordmaster's) swept round the fighter toward the foe and past, then gone
      if (!rec.blades) rec.blades = [0, 1, 2].map((i) => K.blades.spawn({ x: S.x, y: -500, z: S.z, length: 1.1, width: 0.17, palette: 0, seed: rec.seed + i * 7 }));
      const a0 = Math.atan2(S.tz - S.z, S.tx - S.x), sweep = -0.9 + 1.8 * smooth(L / 0.22), yb = H(S.x, S.z) + 0.75;
      rec.blades.forEach((h, i) => { if (h < 0) return; const a = a0 + (i - 1) * 0.55 + sweep, c = Math.cos(a), sn = Math.sin(a), R = 1.05;
        K.blades.set(h, { x: S.x + c * R, y: yb, z: S.z + sn * R, ax: -c, ay: 0.05, az: -sn, nx: 0, ny: 1, nz: 0, glow: 1.5, runes: smooth(L / 0.15), dissolve: smooth((L - 0.28) / 0.3), dissolveDir: 1, ghost: 0.15 }); });
    } else if (S.id === 'shield_wall' && L != null) {
      // the war cry's snap: an amber ring under each foe it turns (Bulwark's)
      if (!rec.snaps) { rec.snaps = S.reached.slice(0, 8).map(() => K.quads.alloc()); rec.quads.push(...rec.snaps); }
      rec.snaps.forEach((h, i) => { const o = S.reached[i], u = clamp01(L / 0.35); q(h, { frame: 'partyRing', index: u < 0.5 ? 0 : 1, x: o.x, y: H(o.x, o.z) + 0.05, z: o.z, mode: 'flat', scale: 0.25 + 0.2 * u, r: TAUNT[0], g: TAUNT[1], b: TAUNT[2], a: 1 - u }); });
    } else if (S.id === 'aura_wall') {
      // Bulwark's hex dome over the walled fighter while it lasts: rising as it begins, dissolving over its last 0.8 s (one dome)
      if (!K.domeOf || !spellLive.has(K.domeOf.key)) { K.dome.show({ x: S.x, y: H(S.x, S.z), z: S.z, radius: 1.15 }); K.domeOf = rec; rec.key = S.key; rec.dome = true; rec.t = 0; }
      if (K.domeOf === rec) { rec.t += dt; K.dome.object.position.set(S.x, H(S.x, S.z), S.z); K.dome.object.updateMatrix(); K.dome.object.updateMatrixWorld(true);
        const sw = (rec.t * 0.6) % 1; K.dome.set({ rise: smooth(rec.t / 0.35), dissolve: 1 - clamp01(S.k / 0.8), sweepA: sw, sweepB: (sw + 0.5) % 1 }); }
    } else if (S.id === 'aura_ward') {
      // Arcane Ward's ring under the warded ally (it read better than a dome on three people), a slow pulse
      if (!rec.ring) { rec.ring = K.quads.alloc(); rec.quads.push(rec.ring); rec.t = 0; } rec.t += dt;
      q(rec.ring, { frame: 'partyWardRing', x: S.x, y: H(S.x, S.z) + 0.05, z: S.z, mode: 'flat', scale: 0.85 + 0.05 * Math.sin(rec.t * 4), rot: rec.t * 0.5, r: WARD[0], g: WARD[1], b: WARD[2], a: 0.9 * smooth(rec.t / 0.25), halo: 1 });
    } else if (S.id === 'pitch_fly') {
      // (v1.154) a siege engineer's pot of pitch in flight (hybrid.js: battle.js bolt 'pitch'): a dark clay pot tumbling on
      // its arc, from his hand over the heads to where it breaks, its rag alight on top, black smoke left behind it
      if (!rec.pot) { rec.pot = K.quads.alloc(); rec.fire = K.quads.alloc(); rec.smoke = [0, 1, 2, 3].map(() => K.quads.alloc()); rec.quads.push(rec.pot, rec.fire, ...rec.smoke); rec.t = 0; } rec.t += dt;
      const u = clamp01(S.k), dist = Math.hypot(S.tx - S.fx, S.tz - S.fz), arc = 0.45 + 0.28 * dist;
      const at = (w) => { const x = S.fx + (S.tx - S.fx) * w, z = S.fz + (S.tz - S.fz) * w; return [x, H(x, z) + 1.25 * (1 - w) + 0.15 * w + arc * Math.sin(Math.PI * w), z]; };
      const [px, py, pz] = at(u);
      q(rec.pot, { frame: 'boulder', index: Math.floor(rec.t * 8) % 2, x: px, y: py, z: pz, mode: 'billboard', scale: 0.6, rot: rec.t * 9, r: 0.13, g: 0.09, b: 0.07, a: 1 });   // (round 2: darker, at 0.3 it read as a pale acorn)
      q(rec.fire, { frame: 'bruteFlames', index: Math.floor(rec.t * 12) % 4, x: px + vx * 0.05, y: py + 0.26, z: pz + vz * 0.05, mode: 'billboard', scale: 0.5, r: 2.0, g: 0.95, b: 0.32, a: 1, halo: 1 });   // (round 2: before the pot, bigger: its rag alight read from across the walk)
      rec.smoke.forEach((h, i) => { const w = u - 0.05 * (i + 1); if (w <= 0) { q(h, { frame: 'dust', x: 0, y: -500, z: 0, a: 0 }); return; } const [sx, sy, sz] = at(w);
        q(h, { frame: 'dust', index: Math.min(2, i), x: sx, y: sy + 0.08 * i, z: sz, mode: 'billboard', scale: 0.9 + 0.35 * i, r: 0.07, g: 0.06, b: 0.06, a: 0.75 - 0.18 * i }); });
      const lt = { x: px, z: pz, k: 0.45, color: [2.0, 0.9, 0.3] }; if (!light || lt.k > light.k) light = lt;
    } else if (S.id === 'firebolt_fly') {
      // the Firebolt in flight: Luminati's ember bolt riding it
      if (!rec.bolt) { rec.bolt = K.quads.alloc(); rec.quads.push(rec.bolt); rec.t = 0; } rec.t += dt;
      q(rec.bolt, { frame: 'emberBolt', index: Math.floor(rec.t * 12) % 2, x: S.x + vx * 0.2, y: H(S.x, S.z) + 1.0, z: S.z + vz * 0.2, mode: 'billboard', scale: 1.5, r: FLAME[0], g: FLAME[1], b: FLAME[2], a: 1, halo: 1 });
    } else if (S.id === 'firebolt' && L != null) {
      // where it lands: flames licking up round the blast (wallFlame), an impact at its heart (the light: the blast's)
      if (!rec.flames) { rec.flames = [0, 1, 2, 3, 4, 5].map(() => K.quads.alloc()); rec.hit = K.quads.alloc(); rec.quads.push(...rec.flames, rec.hit); }
      const g = smooth(L / 0.12) * (1 - smooth((L - 0.5) / 0.6)), yf = H(S.tx, S.tz);
      rec.flames.forEach((h, i) => { const a = (i / 6) * Math.PI * 2 + (rec.seed % 5) * 0.3, rr = 0.45 + 0.15 * ((i * 3 + rec.seed) % 4) / 3;
        q(h, { frame: 'wallFlame', index: Math.floor(L * 10 + i) % 4, x: S.tx + Math.cos(a) * rr, y: yf + 0.55 * (0.8 + 0.3 * g), z: S.tz + Math.sin(a) * rr, mode: 'billboard', scale: 0.9 + 0.3 * g, r: FLAME[0], g: FLAME[1], b: FLAME[2], a: g, halo: 1 }); });
      q(rec.hit, { frame: 'impact', index: Math.min(3, Math.floor(L * 14)), x: S.tx + vx * 0.3, y: yf + 0.9, z: S.tz + vz * 0.3, mode: 'billboard', scale: 3, r: 1.8, g: 1.2, b: 0.5, a: L < 0.3 ? 1 : 0, halo: 1 });
    } else if (TIER_LOOK[S.id]) {
      const lt = TIER_LOOK[S.id](S, rec, L, K, H, vx, vz, dt);
      if (lt && (!light || lt.k > light.k)) light = lt;
    }
  }
  for (const [key, rec] of spellLive) if (!seen.has(key)) { freeSpell(rec); spellLive.delete(key); }
  { const lt = placePitch(hazards, K, H, vx, vz); if (lt && (!light || lt.k > light.k)) light = lt; }
  spellLit = !!(light && light.k > 0.02);
  if (spellLight) {
    if (spellLit) spellLight.set(light.x, H(light.x, light.z) + 1.4, light.z, { color: light.color, intensity: 2.6 * light.k / (lamps ?? 1), distance: 6.5, decay: 1.5, flicker: 0.08 });
    else spellLight.off();
  }
  if (K.domeOf && !spellLive.has(K.domeOf.key)) { K.dome.hide(); K.domeOf = null; }
  K.crystals.update(dt); K.frost.update(dt); K.blades.update(dt); K.rocks.update(dt); K.bells.update(dt); K.quads.update();
}

// ── the tiers' skills in Luminati's looks (GDD v1.55; the owner's picks: skillfx.js LUM_LOOKS, the rest in our light) ──
// Each from the Luminati move or piece it was drawn from (docs/skill-trees-proposal.md §5): the swordmaster's falling
// sword, wave, crest and cyclone; the greatshield's rock spikes; the ice mage's shells, crystals, frost and storm; the
// cleric's glyphs and pillars; the bellwarden's bell. S: the spell (world units: a tile is 0.5); rec: its pieces; L: s
// since it landed (null: still cast); returns its light, or null. Every quad, crystal, rock, blade and bell it takes is
// put on rec, so freeSpell frees it.
const STEEL = [1.6, 1.3, 0.85], STEEL_HOT = [2.0, 1.85, 1.45], CRIMSON = [1.7, 0.22, 0.32], VERDANT = [0.45, 1.5, 0.6], IRON = [0.75, 0.72, 0.8],
  ARCANE = [0.55, 0.75, 1.7], FROST_C = [0.55, 0.95, 1.9], SPIRIT = [0.35, 1.45, 1.25], HEXG = [0.75, 1.55, 0.3], VIOLET = [1.15, 0.45, 1.65], DUSTC = [0.7, 0.58, 0.42];
const col = (c, k = 1) => ({ r: c[0] * k, g: c[1] * k, b: c[2] * k });
/** n quads on rec, allocated once */
function quadsOf(rec, key, n) { if (!rec[key]) { rec[key] = []; for (let i = 0; i < n; i++) { const h = SK.quads.alloc(); if (h >= 0) { rec[key].push(h); rec.quads.push(h); } } } return rec[key]; }
/** a flat directional frame (pointing along +U) laid along (dx, dz) */
const along = (dx, dz) => { const l = Math.hypot(dx, dz) || 1; return { dirX: dz / l, dirZ: -dx / l }; };
const TIER_LOOK = {
  // FIGHTER · Vault (Skyfall Judgement; v1.99 the slow leap: src/render/leap.js): dust kicked up where he springs, his
  // sigil turning under the foe through the flight (the great sword's ghost that fell in his place is gone: he is the
  // blade falling now, and it drew the eye off him onto the foe); and as he lands (S.hit: the sim's strike), the floor cracking, the blow's flash, a ring of dust thrown out, the light
  vault(S, rec, L, K, H, vx, vz) {
    if (L == null) return null;
    const T = S.air || 0.3, P = S.hit != null ? S.hit : L >= T + 0.25 ? L - T : null;   // (P: s since he landed; a strike never heard: as timed)
    const [sig, crack, hit, ring, ...rest] = quadsOf(rec, 'q', 11), dust = rest.slice(0, 5), puff = rest.slice(5), yf = H(S.tx, S.tz), y0 = H(S.fx, S.fz);
    const grow = smooth(L / T), out = P == null ? 1 : 1 - smooth((P - 0.3) / 0.4);
    q(sig, { frame: 'heroSigil', x: S.tx, y: yf + 0.04, z: S.tz, mode: 'flat', scale: 0.1 + 0.14 * grow, rot: L * 2.2, ...col(STEEL, 0.5 + 0.6 * grow), a: 0.95 * out });
    puff.forEach((h, i) => { const a = i * 3.1416 + 0.8, t = L, d = 0.25 + 0.45 * smooth(t / 0.35); q(h, { frame: 'dust', index: Math.min(2, Math.floor(t * 7)), x: S.fx + Math.cos(a) * d, y: y0 + 0.15 + 0.15 * t, z: S.fz + Math.sin(a) * d, mode: 'billboard', scale: 1.6, ...col(DUSTC), a: 0.8 * (1 - smooth(t / 0.45)) }); });
    const p = P == null ? -1 : P;
    q(crack, { frame: 'heroCrack', x: S.tx, y: yf + 0.05, z: S.tz, mode: 'flat', scale: 0.62 * smooth(p / 0.1), ...col(STEEL, 0.9), a: p >= 0 ? 1 - smooth((p - 0.45) / 0.4) : 0 });
    q(hit, { frame: 'impact', index: Math.min(3, Math.floor(p * 14)), x: S.tx + vx * 0.3, y: yf + 0.7, z: S.tz + vz * 0.3, mode: 'billboard', scale: 2.8, ...col(STEEL_HOT), a: p >= 0 && p < 0.25 ? 1 : 0, halo: 1 });
    q(ring, { frame: 'partyRing', index: 1, x: S.tx, y: yf + 0.06, z: S.tz, mode: 'flat', scale: 0.15 + 0.5 * smooth(p / 0.35), ...col(DUSTC, 1.2), a: p >= 0 ? 0.8 * (1 - smooth(p / 0.45)) : 0 });
    dust.forEach((h, i) => { const a = i * 1.2566 + (rec.seed % 5) * 0.2, d = 0.35 + 0.9 * smooth(p / 0.45); q(h, { frame: 'dust', index: Math.min(2, Math.floor(p * 7)), x: S.tx + Math.cos(a) * d, y: yf + 0.2 + 0.25 * Math.max(0, p), z: S.tz + Math.sin(a) * d, mode: 'billboard', scale: 2.3, ...col(DUSTC), a: p >= 0 ? 1 - smooth(p / 0.6) : 0 }); });
    if (P == null) return { x: S.tx, z: S.tz, k: 0.5 * grow, color: [1.4, 1.2, 0.8] };
    return { x: S.tx, z: S.tz, k: 3.0 * Math.exp(-P / 0.22), color: [1.9, 1.5, 0.8] };
  },
  // FIGHTER · Cutting Wave (Dragonfang Wave): the wave racing along its lane, the fang crest riding it
  cutting_wave(S, rec, L, K, H, vx, vz) {
    if (L == null) return null;
    const [w1, w2, crest] = quadsOf(rec, 'q', 3), dx = S.tx - S.fx, dz = S.tz - S.fz, l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l, run = 3 * smooth(L / 0.35), out = 1 - smooth((L - 0.45) / 0.35);
    const x = S.fx + ux * run, z = S.fz + uz * run, y = H(x, z), d = along(dx, dz);
    q(w1, { frame: 'heroWaveLit', index: Math.floor(L * 24) % 4, x, y: y + 0.1, z, mode: 'flat', ...d, scale: 0.75, ...col(STEEL_HOT), a: out, halo: 1 });
    q(w2, { frame: 'heroWave', index: (Math.floor(L * 24) + 2) % 4, x: x - ux * 0.5, y: y + 0.08, z: z - uz * 0.5, mode: 'flat', ...d, scale: 0.6, ...col(STEEL), a: 0.8 * out });
    q(crest, { frame: 'heroFangCrestLit', index: Math.floor(L * 20) % 4, x: x + vx * 0.2, y: y + 0.55, z: z + vz * 0.2, mode: 'billboard', scale: 0.85, ...col(STEEL_HOT), a: out, halo: 1 });
    return { x, z, k: 1.6 * out, color: [1.7, 1.4, 0.9] };
  },
  // FIGHTER · Earthshatter (the greatshield's): the floor cracks out from him, a ring of stone spikes erupts, crumbles, sinks
  earthshatter(S, rec, L, K, H, vx, vz) {
    if (L == null) return null;
    const yf = H(S.x, S.z), [crack, ring, ...dust] = quadsOf(rec, 'q', 8);
    if (!rec.rocks) { rec.rocks = []; rec.spec = [];
      for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2 + (rec.seed % 9) * 0.07, d = 0.5 + 0.9 * (((i * 37 + rec.seed) % 7) / 6), x = S.x + Math.cos(a) * d, z = S.z + Math.sin(a) * d;
        const h = K.rocks.spawn({ x, y: H(x, z) - 0.02, z, height: 0.75 + 0.5 * (((i * 53 + rec.seed) % 5) / 4), radius: 0.2, yaw: a, tiltX: Math.cos(a) * 0.12, tiltZ: Math.sin(a) * 0.12, seed: rec.seed + i * 11, aspect: 0.7 });
        if (h >= 0) { rec.rocks.push(h); rec.spec.push({ h, start: 0.12 + 0.02 * (i % 4) }); } } }
    for (const sp of rec.spec) K.rocks.set(sp.h, { rise: riseAt((L - sp.start) / 0.14) * (1 - smooth((L - 1.0) / 0.35)), crack: smooth((L - 0.65) / 0.3) });
    q(crack, { frame: 'partyCrack', x: S.x, y: yf + 0.05, z: S.z, mode: 'flat', scale: 0.35 * smooth(L / 0.15), rot: (rec.seed % 7) * 0.4, ...col(DUSTC, 1.1), a: 1 - smooth((L - 1.0) / 0.35) });
    q(ring, { frame: 'partyRing', index: L < 0.15 ? 0 : 1, x: S.x, y: yf + 0.07, z: S.z, mode: 'flat', scale: 0.2 + 0.4 * smooth(L / 0.3), ...col(STEEL, 0.9), a: 1 - smooth((L - 0.1) / 0.3) });
    dust.forEach((h, i) => { const a = i * 1.047 + 0.3, t = L - 0.12, d = 0.6 + 0.8 * smooth(t / 0.5); q(h, { frame: 'dust', index: Math.min(2, Math.floor(t * 6)), x: S.x + Math.cos(a) * d, y: yf + 0.25 + 0.3 * t, z: S.z + Math.sin(a) * d, mode: 'billboard', scale: 2.4, ...col(DUSTC), a: t > 0 ? 1 - smooth(t / 0.7) : 0 }); });
    return { x: S.x, z: S.z, k: 2.2 * Math.exp(-L / 0.25), color: [1.7, 1.3, 0.8] };
  },
  // FIGHTER · Whirling Blades (Tempest Edge): three spectral swords circling him while it lasts, the cyclone's gust under them
  whirling_blades(S, rec, L, K, H, vx, vz) {
    if (L == null) return null;
    if (!rec.blades) rec.blades = [0, 1, 2].map((i) => K.blades.spawn({ x: S.x, y: -500, z: S.z, length: 0.95, width: 0.16, palette: 0, seed: rec.seed + i * 13 }));
    const [gust] = quadsOf(rec, 'q', 1), yb = H(S.x, S.z) + 0.6, on = smooth(L / 0.25), off = smooth((L - 4.6) / 0.45), R = 0.8;
    rec.blades.forEach((h, i) => { if (h < 0) return; const a = L * 5.2 + (i * Math.PI * 2) / 3, c = Math.cos(a), sn = Math.sin(a);
      K.blades.set(h, { x: S.x + c * R, y: yb + 0.08 * Math.sin(L * 7 + i), z: S.z + sn * R, ax: -sn, ay: 0, az: c, nx: 0, ny: 1, nz: 0, glow: 1.4, runes: on, dissolve: Math.max(1 - on, off), dissolveDir: 1, ghost: 0.12 }); });
    q(gust, { frame: 'heroCyclone', index: Math.floor(L * 18) % 4, x: S.x, y: H(S.x, S.z) + 0.15, z: S.z, mode: 'flat', scale: 0.32, rot: -L * 6, ...col(STEEL, 0.75), a: 0.75 * on * (1 - off) });
    return { x: S.x, z: S.z, k: 0.9 * on * (1 - off), color: [1.6, 1.4, 1.0] };
  },
  // ROGUE · Kidney Shot: a short, hard blow (a crimson crit and a hit) and the foe reeling (its stun: aura_stun)
  kidney_shot(S, rec, L, K, H, vx, vz) {
    if (L == null) return null;
    const [crit, hit] = quadsOf(rec, 'q', 2), y = H(S.tx, S.tz);
    q(crit, { frame: 'crit', index: Math.min(3, Math.floor(L * 12)), x: S.tx + vx * 0.3, y: y + 0.85, z: S.tz + vz * 0.3, mode: 'billboard', scale: 2.4, ...col(CRIMSON, 1.2), a: L < 0.35 ? 1 : 0, halo: 1 });
    q(hit, { frame: 'impact', index: Math.min(3, Math.floor(L * 14)), x: S.tx + vx * 0.32, y: y + 0.8, z: S.tz + vz * 0.32, mode: 'billboard', scale: 2.8, r: 1.9, g: 1.5, b: 1.2, a: L < 0.28 ? 1 : 0, halo: 1 });
    return { x: S.tx, z: S.tz, k: 1.4 * Math.exp(-L / 0.15), color: [1.8, 0.5, 0.5] };
  },
  // ROGUE · Fan of Knives: five knives thrown out in a fan, each a verdant streak, a hit where they find someone
  fan_of_knives(S, rec, L, K, H, vx, vz) {
    if (L == null) return null;
    const ks = quadsOf(rec, 'q', 5), hits = quadsOf(rec, 'h', Math.min(4, S.reached.length)), a0 = Math.atan2(S.tz - S.z, S.tx - S.x), run = 3 * smooth(L / 0.28), y0 = H(S.x, S.z) + 0.6;
    ks.forEach((h, i) => { const a = a0 + (i - 2) * 0.26, dx = Math.cos(a), dz = Math.sin(a); q(h, { frame: 'heroBlade', index: Math.floor(L * 20) % 2, x: S.x + dx * (0.3 + run), y: y0, z: S.z + dz * (0.3 + run), mode: 'flat', ...along(dx, dz), scale: 0.6, ...col(VERDANT, 1.2), a: L < 0.3 ? 1 : 0, halo: 1 }); });
    hits.forEach((h, i) => { const o = S.reached[i], t = L - 0.12; q(h, { frame: 'impact', index: Math.min(3, Math.max(0, Math.floor(t * 14))), x: o.x + vx * 0.3, y: H(o.x, o.z) + 0.75, z: o.z + vz * 0.3, mode: 'billboard', scale: 2, ...col(VERDANT, 1.3), a: t > 0 && t < 0.28 ? 1 : 0, halo: 1 }); });
    return null;
  },
  // ROGUE · Shadowstep: smoke where she stood as she goes (L: since the dash began, v1.111 render/moves.js), and as she
  // comes out behind the foe (S.hit: the sim's blow) smoke there, a crimson cross-cut and its crit on the foe
  shadowstep(S, rec, L, K, H, vx, vz) {
    if (L == null) return null;
    const T = S.air || 0, P = S.hit != null ? S.hit : L >= T + 0.25 ? L - T : null, p = P == null ? -1 : P;   // (P: s since she came out; never heard: as timed)
    const puffs = quadsOf(rec, 'p', 8), [cut, crit] = quadsOf(rec, 'q', 2), y = H(S.tx, S.tz);
    puffs.forEach((h, i) => { const at = i < 4 ? { x: S.fx, z: S.fz, t: L } : { x: S.tx, z: S.tz, t: p + 0.05 }, a = i * 1.57 + 0.4, t = at.t, d = 0.15 + 0.35 * smooth(t / 0.5);
      q(h, { frame: 'dust', index: Math.min(2, Math.max(0, Math.floor(t * 5))), x: at.x + Math.cos(a) * d, y: H(at.x, at.z) + 0.35 + 0.35 * t, z: at.z + Math.sin(a) * d, mode: 'billboard', scale: 2.6, r: 0.35, g: 0.32, b: 0.45, a: t > 0 ? 1 - smooth(t / 0.6) : 0 }); });
    q(cut, { frame: 'slashBig', index: Math.min(3, Math.max(0, Math.floor(p * 16))), x: S.tx + vx * 0.3, y: y + 0.8, z: S.tz + vz * 0.3, mode: 'billboard', scale: 1.1, rot: 0.6, ...col(CRIMSON, 1.3), a: p >= 0 && p < 0.28 ? 1 : 0, halo: 1 });
    q(crit, { frame: 'crit', index: Math.min(3, Math.max(0, Math.floor((p - 0.02) * 12))), x: S.tx + vx * 0.32, y: y + 1.0, z: S.tz + vz * 0.32, mode: 'billboard', scale: 2.4, ...col(CRIMSON, 1.4), a: p > 0.02 && p < 0.38 ? 1 : 0, halo: 1 });
    return p >= 0 ? { x: S.tx, z: S.tz, k: 1.5 * Math.exp(-p / 0.2), color: [1.8, 0.4, 0.5] } : null;
  },
  // ROGUE · Caltrops: a handful of iron points scattered on the knot, glinting while they lie, a dull crimson ring round them
  caltrops(S, rec, L, K, H, vx, vz) {
    if (L == null) return null;
    const pts = quadsOf(rec, 'q', 14), [ring] = quadsOf(rec, 'r', 1), off = 1 - smooth((L - 5.4) / 0.6), R = Math.max(0.6, S.r);
    pts.forEach((h, i) => { const a = ((i * 137.5 + rec.seed) % 360) * Math.PI / 180, d = R * 0.85 * Math.sqrt(((i * 61 + rec.seed) % 97) / 97), x = S.tx + Math.cos(a) * d, z = S.tz + Math.sin(a) * d, land = clamp01((L - i * 0.015) / 0.25), tw = 0.6 + 0.4 * Math.sin(L * 6 + i * 1.7);
      q(h, { frame: 'partyIceShard', index: i % 4, x, y: H(x, z) + 0.06 + 0.8 * (1 - land) * Math.sin(land * Math.PI), z, mode: 'billboard', scale: 0.55, ...col(IRON, 0.8 + 0.6 * tw), a: land > 0 ? off : 0 }); });
    q(ring, { frame: 'partyRing', index: 1, x: S.tx, y: H(S.tx, S.tz) + 0.05, z: S.tz, mode: 'flat', scale: (2 * R) / 6, ...col(CRIMSON, 0.5), a: 0.7 * smooth(L / 0.3) * off });
    return null;
  },
  // MAGE · Flare: her sigil on the marked foe, then a pillar of fire bursting there, flames round its foot
  flare(S, rec, L, K, H, vx, vz) {
    if (L == null) return null;
    const [sig, body, core, hit, ...fl] = quadsOf(rec, 'q', 10), y = H(S.tx, S.tz), p = L - 0.7;
    q(sig, { frame: 'heroSigil', x: S.tx, y: y + 0.04, z: S.tz, mode: 'flat', scale: 0.1 + 0.12 * smooth(L / 0.7), rot: L * 2.2, ...col(FLAME, 0.9), a: L < 0.7 ? 0.8 + 0.2 * Math.sin(L * 30) : 1 - smooth(p / 0.3) });
    q(body, { frame: 'pillar', index: Math.floor(Math.max(0, p) * 12) % 4, x: S.tx + vx * 0.2, y: y + 1.6, z: S.tz + vz * 0.2, mode: 'billboard', scale: 1.4, ...col(FLAME, 1.1), a: p > 0 ? 1 - smooth((p - 0.25) / 0.3) : 0, halo: 1 });
    q(core, { frame: 'partyPillar', index: 0, x: S.tx + vx * 0.22, y: y + 1.5, z: S.tz + vz * 0.22, mode: 'billboard', scale: 0.8, r: 2.0, g: 1.5, b: 0.7, a: p > 0 ? clamp01((0.25 - p) / 0.1) : 0, halo: 1 });
    q(hit, { frame: 'impact', index: Math.min(3, Math.max(0, Math.floor(p * 14))), x: S.tx + vx * 0.3, y: y + 0.6, z: S.tz + vz * 0.3, mode: 'billboard', scale: 3.4, r: 2.0, g: 1.3, b: 0.5, a: p > 0 && p < 0.3 ? 1 : 0, halo: 1 });
    fl.forEach((h, i) => { const a = i * 1.047, rr = 0.55; q(h, { frame: 'wallFlame', index: Math.floor(L * 10 + i) % 4, x: S.tx + Math.cos(a) * rr, y: y + 0.5, z: S.tz + Math.sin(a) * rr, mode: 'billboard', scale: 1, ...col(FLAME), a: p > 0 ? 1 - smooth((p - 0.25) / 0.35) : 0, halo: 1 }); });
    return { x: S.tx, z: S.tz, k: p > 0 ? 3.2 * Math.exp(-p / 0.25) : 0.4 * smooth(L / 0.7), color: [1.9, 0.95, 0.35] };
  },
  // MAGE · Gather: an arcane whirl on the knot drawing inward, a streak from each foe it pulls
  gather(S, rec, L, K, H, vx, vz) {
    if (L == null) return null;
    const [sw1, sw2] = quadsOf(rec, 'q', 2), pulls = quadsOf(rec, 'p', Math.min(5, S.reached.length)), y = H(S.tx, S.tz), out = 1 - smooth((L - 0.5) / 0.35);
    q(sw1, { frame: 'partySwirl', index: Math.floor(L * 8) % 2, x: S.tx, y: y + 0.08, z: S.tz, mode: 'flat', scale: (S.r * 2 / 5) * (1 - 0.6 * smooth(L / 0.5)), rot: L * 7, ...col(ARCANE, 1.1), a: out });
    q(sw2, { frame: 'partySwirl', index: (Math.floor(L * 8) + 1) % 2, x: S.tx, y: y + 0.5, z: S.tz, mode: 'flat', scale: (S.r * 2 / 7) * (1 - 0.6 * smooth(L / 0.5)), rot: -L * 9, ...col(ARCANE, 1.4), a: 0.8 * out, halo: 1 });
    pulls.forEach((h, i) => { const o = S.reached[i], u = smooth(L / 0.4), x = o.x + (S.tx - o.x) * 0.5 * u, z = o.z + (S.tz - o.z) * 0.5 * u; q(h, { frame: 'heroGaleLit', index: Math.floor(L * 20) % 4, x, y: H(x, z) + 0.4, z, mode: 'flat', ...along(S.tx - o.x, S.tz - o.z), scale: 0.45, ...col(ARCANE, 1.3), a: L < 0.45 ? 1 : 0 }); });
    return { x: S.tx, z: S.tz, k: 1.4 * out, color: [0.6, 0.85, 1.9] };
  },
  // MAGE · Glacial Tomb (hers): frost over the knot, each foe it takes locked in an ice shell, crystals round them; it shatters
  glacial_tomb(S, rec, L, K, H, vx, vz) {
    if (rec.gf == null || rec.gf < 0) rec.gf = K.frost.add({ x: S.tx, z: S.tz, radius: Math.max(0.6, Math.min(4, S.r)), seed: rec.seed + 3 });
    if (L == null) { if (rec.gf >= 0) K.frost.set(rec.gf, { spread: 0.1 * smooth(S.age / 0.38), cracks: 0, fade: 0, glow: 1 }); return { x: S.tx, z: S.tz, k: 0.25, color: [0.55, 0.95, 1.9] }; }
    const shells = quadsOf(rec, 's', Math.min(5, S.reached.length)), brk = smooth((L - 2.4) / 0.3);
    if (!rec.spikes) { rec.spikes = [];
      for (const o of S.reached.slice(0, 5)) for (let j = 0; j < 2; j++) { const a = j * 2.6 + rec.seed * 0.01, x = o.x + Math.cos(a) * 0.32, z = o.z + Math.sin(a) * 0.32, h = K.crystals.spawn({ x, y: H(x, z) - 0.02, z, height: 0.55, radius: 0.13, yaw: a, tiltX: Math.cos(a) * 0.1, tiltZ: Math.sin(a) * 0.1, seed: rec.seed + j * 7 }); if (h >= 0) { rec.crystals.push(h); rec.spikes.push(h); } } }
    rec.spikes.forEach((h) => K.crystals.set(h, { rise: riseAt(L / 0.13) * (1 - brk), crack: smooth((L - 2.1) / 0.3), glint: smooth(L / 0.4), glow: 1.1 }));
    if (rec.gf >= 0) K.frost.set(rec.gf, { spread: 0.1 + 0.9 * smooth(L / 0.3), cracks: smooth((L - 0.1) / 0.5), fade: smooth((L - 2.3) / 0.6), glow: 1 + 0.6 * Math.exp(-L / 0.2) });
    shells.forEach((h, i) => { const o = S.reached[i]; q(h, { frame: 'partyIceShellLit', index: L > 2.1 ? 1 : 0, x: o.x + vx * 0.12, y: H(o.x, o.z) + 0.6, z: o.z + vz * 0.12, mode: 'billboard', scale: 1.15 - 0.1 * smooth(L / 0.1), ...col(FROST_C, 0.85), a: (L > 0.05 ? 1 : 0) * (1 - brk), halo: 1 }); });
    return { x: S.tx, z: S.tz, k: 0.4 + 2.4 * Math.exp(-L / 0.2) + 1.8 * Math.exp(-Math.abs(L - 2.5) / 0.1), color: [0.55, 0.95, 1.9] };
  },
  // MAGE · Blizzard (hers): two storm whirls turning over the knot, snow falling through them, frost on the floor under it
  blizzard(S, rec, L, K, H, vx, vz) {
    if (L == null) return null;
    const [sw1, sw2, floor] = quadsOf(rec, 'q', 3), flakes = quadsOf(rec, 'f', 18), y = H(S.tx, S.tz), on = smooth(L / 0.4) * (1 - smooth((L - 5.4) / 0.6)), R = Math.max(0.6, S.r);
    q(floor, { frame: 'partyFrostFloor', x: S.tx, y: y + 0.04, z: S.tz, mode: 'flat', scale: (2 * R) / 4, rot: 0.3, ...col(FROST_C, 0.55), a: 0.8 * on });
    q(sw1, { frame: 'partySwirl', index: Math.floor(L * 6) % 2, x: S.tx, y: y + 2.0, z: S.tz, mode: 'flat', scale: (2 * R) / 5 * 1.1, rot: L * 2.4, ...col(FROST_C, 0.9), a: 0.85 * on });
    q(sw2, { frame: 'partySwirl', index: (Math.floor(L * 6) + 1) % 2, x: S.tx, y: y + 1.1, z: S.tz, mode: 'flat', scale: (2 * R) / 5 * 0.75, rot: -L * 3.6, ...col(FROST_C, 1.1), a: 0.85 * on, halo: 1 });
    flakes.forEach((h, i) => { const ph = ((L * (0.55 + 0.07 * (i % 5)) + i * 0.137) % 1), a = i * 2.399 + L * 0.8, d = R * 0.9 * Math.sqrt(((i * 31) % 17) / 17), x = S.tx + Math.cos(a) * d, z = S.tz + Math.sin(a) * d;
      q(h, { frame: 'partyIceFlake', index: i % 2, x, y: y + 2.1 * (1 - ph) + 0.05, z, mode: 'billboard', scale: 1.4, ...col(FROST_C, 1.3), a: on * (ph < 0.95 ? 1 : 0) }); });
    return { x: S.tx, z: S.tz, k: 0.8 * on, color: [0.55, 0.95, 1.9] };
  },
  // CLERIC · Sanctuary (hers): her life-green glyph turning under them while it holds, motes rising, a ward-ring on each
  sanctuary(S, rec, L, K, H, vx, vz) {
    if (L == null) return null;
    const [glyph] = quadsOf(rec, 'q', 1), motes = quadsOf(rec, 'm', 8), rings = quadsOf(rec, 'r', Math.min(3, S.reached.length)), y = H(S.tx, S.tz), on = smooth(L / 0.3) * (1 - smooth((L - 3.5) / 0.5)), R = Math.max(0.6, S.r);
    q(glyph, { frame: 'partyGlyphHoly', x: S.tx, y: y + 0.04, z: S.tz, mode: 'flat', scale: (2 * R) / 8, rot: L * 0.6, ...col(LIFE.core, 0.8), a: 0.9 * on, halo: 1 });
    motes.forEach((h, i) => { const ph = (L * 0.6 + i / 8) % 1, a = i * 0.785 + L * 0.5, d = R * 0.7; q(h, { frame: 'partyHolyOrb', index: i % 2, x: S.tx + Math.cos(a) * d, y: y + 0.2 + 1.6 * ph, z: S.tz + Math.sin(a) * d, mode: 'billboard', scale: 0.9, ...col(LIFE.core), a: on * (1 - ph), halo: 1 }); });
    rings.forEach((h, i) => { const o = S.reached[i]; q(h, { frame: 'partyWardRing', x: o.x, y: H(o.x, o.z) + 0.06, z: o.z, mode: 'flat', scale: 0.9, rot: L, ...col(LIFE.core, 0.9), a: on, halo: 1 }); });
    return { x: S.tx, z: S.tz, k: 1.1 * on, color: [0.6, 1.8, 0.5] };
  },
  // CLERIC · Consecrate: holy ground: her gold glyph laid on the knot for as long as it holds, light rising off it
  consecrate(S, rec, L, K, H, vx, vz) {
    if (L == null) return null;
    const [glyph, ring] = quadsOf(rec, 'q', 2), shafts = quadsOf(rec, 's', 5), y = H(S.tx, S.tz), on = smooth(L / 0.4) * (1 - smooth((L - 7.4) / 0.6)), R = Math.max(0.6, S.r);
    q(glyph, { frame: 'partyGlyphHoly', x: S.tx, y: y + 0.04, z: S.tz, mode: 'flat', scale: (2 * R) / 8, rot: -L * 0.3, ...col(HOLY.glyph, 1.0), a: 0.9 * on, halo: 1 });
    q(ring, { frame: 'partyRing', index: 1, x: S.tx, y: y + 0.05, z: S.tz, mode: 'flat', scale: (2 * R) / 6, ...col(HOLY.ring, 1.1), a: 0.8 * on });
    shafts.forEach((h, i) => { const a = i * 1.2566 + L * 0.2, d = R * 0.6, ph = (L * 0.5 + i * 0.2) % 1; q(h, { frame: 'partyPillar', index: 1 + (i % 3), x: S.tx + Math.cos(a) * d, y: y + 1.2, z: S.tz + Math.sin(a) * d, mode: 'billboard', scale: 0.45, ...col(HOLY.body, 0.7), a: on * 0.6 * Math.sin(ph * Math.PI) }); });
    return { x: S.tx, z: S.tz, k: 0.9 * on, color: [1.9, 1.4, 0.5] };
  },
  // CLERIC · Revive (hers): a pillar of gold coming down on the fallen, a burst at their feet, motes rising with them
  revive(S, rec, L, K, H, vx, vz) {
    if (L == null) return null;
    const [body, core, foot, over] = quadsOf(rec, 'q', 4), motes = quadsOf(rec, 'm', 6), y = H(S.tx, S.tz), sc = 0.9, lift = (96 / 2 / 16) * sc;
    q(body, { frame: 'partyPillar', index: 1 + Math.min(2, Math.floor(L / 0.15)), x: S.tx + vx * 0.2, y: y + lift, z: S.tz + vz * 0.2, mode: 'billboard', scale: sc, ...col(HOLY.body), a: 0.95 * clamp01((1.0 - L) / 0.4) });
    q(core, { frame: 'partyPillar', index: 0, x: S.tx + vx * 0.22, y: y + lift, z: S.tz + vz * 0.22, mode: 'billboard', scale: sc, ...col(HOLY.core), a: clamp01((0.5 - L) / 0.2), halo: 1 });
    q(foot, { frame: 'partySunburst', index: Math.min(3, Math.floor(L / 0.1)), x: S.tx, y: y + 0.05, z: S.tz, mode: 'flat', scale: 1.4, rot: L * 2, ...col(HOLY.burst), a: Math.max(0, 1 - L / 0.6), halo: 1 });
    q(over, { frame: 'partySunburst', index: Math.min(3, Math.floor((L - 0.3) / 0.08)), x: S.tx + vx * 0.3, y: y + 1.6, z: S.tz + vz * 0.3, mode: 'billboard', scale: 1.4, ...col(HOLY.burst), a: L > 0.3 ? 1 - smooth((L - 0.45) / 0.25) : 0, halo: 1 });
    motes.forEach((h, i) => { const ph = clamp01((L - i * 0.08) / 1.1), a = i * 1.047; q(h, { frame: 'partyHolyOrb', index: i % 2, x: S.tx + Math.cos(a) * 0.3, y: y + 0.2 + 1.8 * ph, z: S.tz + Math.sin(a) * 0.3, mode: 'billboard', scale: 0.9, ...col(HOLY.core), a: ph > 0 && ph < 1 ? 1 - ph : 0, halo: 1 }); });
    return { x: S.tx, z: S.tz, k: 2.6 * Math.exp(-L / 0.5), color: [1.9, 1.4, 0.5] };
  },
  // CLERIC · Judgement (hers): her glyph under the foe, six pillars round it, then the great pillar on it
  judgement(S, rec, L, K, H, vx, vz) {
    if (L == null) return null;
    const [glyph, gBody, gCore, gFoot] = quadsOf(rec, 'q', 4), six = quadsOf(rec, 'six', 6), y = H(S.tx, S.tz), R = Math.max(0.6, S.r), p = L - 0.8;
    q(glyph, { frame: 'partyGlyphHoly', x: S.tx, y: y + 0.04, z: S.tz, mode: 'flat', scale: ((2 * R) / 8) * (0.4 + 0.6 * smooth(L / 0.4)), rot: L * 1.2, ...col(HOLY.glyph), a: 0.9 * (1 - smooth((L - 1.2) / 0.4)), halo: 1 });
    six.forEach((h, i) => { const a = i * 1.047 + 0.2, t = L - 0.1 - i * 0.05, x = S.tx + Math.cos(a) * R * 0.75, z = S.tz + Math.sin(a) * R * 0.75; q(h, { frame: 'partyPillar', index: 1 + Math.min(2, Math.max(0, Math.floor(t / 0.1))), x: x + vx * 0.1, y: H(x, z) + 1.5, z: z + vz * 0.1, mode: 'billboard', scale: 0.5, ...col(HOLY.body), a: t > 0 ? clamp01((0.35 - t) / 0.12) : 0, halo: 1 }); });
    const sc = 1.3, lift = (96 / 2 / 16) * sc;
    q(gBody, { frame: 'partyPillar', index: 1 + Math.min(2, Math.max(0, Math.floor(p / 0.12))), x: S.tx + vx * 0.25, y: y + lift, z: S.tz + vz * 0.25, mode: 'billboard', scale: sc, ...col(HOLY.body, 1.2), a: p > 0 ? clamp01((0.45 - p) / 0.15) : 0 });
    q(gCore, { frame: 'partyPillar', index: 0, x: S.tx + vx * 0.27, y: y + lift, z: S.tz + vz * 0.27, mode: 'billboard', scale: sc, ...col(HOLY.core, 1.2), a: p > 0 ? clamp01((0.3 - p) / 0.1) : 0, halo: 1 });
    q(gFoot, { frame: 'partySunburst', index: Math.min(3, Math.max(0, Math.floor(p / 0.08))), x: S.tx, y: y + 0.05, z: S.tz, mode: 'flat', scale: 1.8, rot: p * 2, ...col(HOLY.burst), a: p > 0 ? Math.max(0, 1 - p / 0.45) : 0, halo: 1 });
    return { x: S.tx, z: S.tz, k: p > 0 ? 3.4 * Math.exp(-p / 0.2) : 0.8 * smooth(L / 0.3), color: [1.9, 1.4, 0.5] };
  },
  // SHAMAN · Binding Roots: hex-green thorns thrusting up round each foe it takes, a ring of them on the ground (aura_root holds)
  binding_roots(S, rec, L, K, H, vx, vz) {
    if (L == null) return null;
    const [ring] = quadsOf(rec, 'q', 1), th = quadsOf(rec, 't', Math.min(15, S.reached.length * 3)), y = H(S.tx, S.tz), out = 1 - smooth((L - 2.1) / 0.4);
    q(ring, { frame: 'partyRing', index: L < 0.15 ? 0 : 1, x: S.tx, y: y + 0.05, z: S.tz, mode: 'flat', scale: (2 * Math.max(0.6, S.r)) / 6 * (0.4 + 0.6 * smooth(L / 0.25)), ...col(HEXG, 0.9), a: 1 - smooth((L - 0.3) / 0.4) });
    th.forEach((h, i) => { const o = S.reached[Math.floor(i / 3)], a = (i % 3) * 2.094 + 0.5, x = o.x + Math.cos(a) * 0.22, z = o.z + Math.sin(a) * 0.22; q(h, { frame: 'partyIceSpike', index: Math.min(2, Math.floor(L * 10)), x: x + vx * 0.05, y: H(x, z) + 0.35 * smooth(L / 0.18), z: z + vz * 0.05, mode: 'billboard', scale: 0.9, r: 0.35, g: 0.9, b: 0.2, a: out }); });
    return { x: S.tx, z: S.tz, k: 0.9 * Math.exp(-L / 0.3), color: [0.8, 1.6, 0.4] };
  },
  // SHAMAN · Old Marks: a rune struck over the foe a mark, and on the third, all of them breaking in violet
  old_marks(S, rec, L, K, H, vx, vz) {
    if (L == null) return null;
    const [rune, brk, burst] = quadsOf(rec, 'q', 3), y = H(S.tx, S.tz), n = S.k || 1;
    q(rune, { frame: 'heroRunes', index: (n - 1) % 2, x: S.tx + vx * 0.3, y: y + 1.45 + 0.1 * L, z: S.tz + vz * 0.3, mode: 'billboard', scale: 0.7 + 0.15 * n, ...col(n >= 3 ? VIOLET : SPIRIT, 1.1 + 0.2 * n), a: 1 - smooth((L - 0.45) / 0.3), halo: 1 });
    q(brk, { frame: 'crit', index: Math.min(3, Math.floor(L * 12)), x: S.tx + vx * 0.32, y: y + 0.85, z: S.tz + vz * 0.32, mode: 'billboard', scale: 2.6, ...col(VIOLET, 1.3), a: n >= 3 && L < 0.35 ? 1 : 0, halo: 1 });
    q(burst, { frame: 'partySunburst', index: Math.min(3, Math.floor(L / 0.08)), x: S.tx + vx * 0.3, y: y + 0.9, z: S.tz + vz * 0.3, mode: 'billboard', scale: 1.3, ...col(VIOLET, 1.2), a: n >= 3 ? Math.max(0, 1 - L / 0.4) : 0, halo: 1 });
    return n >= 3 ? { x: S.tx, z: S.tz, k: 1.6 * Math.exp(-L / 0.2), color: [1.3, 0.5, 1.8] } : null;
  },
  // SHAMAN · Spirit Totem (the bellwarden's bell): a spectral bell hanging by the party, tolling every 1.5 s, each toll a ring
  // drawing the foes in; its guard ring under it
  spirit_totem(S, rec, L, K, H, vx, vz) {
    if (L == null) return null;
    const y = H(S.tx, S.tz), on = smooth(L / 0.4), off = smooth((L - 7.4) / 0.6), toll = (L % 1.5) / 1.5, [guard, ring] = quadsOf(rec, 'q', 2);
    // (the owner, 2026-11-08: "make the yellow bell totem bigger": 0.75 → 1.4 tall, hung higher to keep its lip clear)
    if (!rec.bells) rec.bells = [K.bells.spawn({ x: S.tx, y: -500, z: S.tz, height: 1.4, palette: 0, seed: rec.seed })];
    const h = rec.bells[0]; if (h >= 0) K.bells.set(h, { x: S.tx, y: y + 2.3, z: S.tz, swing: 0.35 * Math.sin(toll * Math.PI * 2) * Math.exp(-toll * 2), swingX: 1, swingZ: 0, spin: L * 0.3, dissolve: Math.max(1 - on, off), dissolveDir: 1, ghost: 0.15, glow: 1.2, strike: Math.exp(-toll * 6) });
    q(guard, { frame: 'partyWardRing', x: S.tx, y: y + 0.05, z: S.tz, mode: 'flat', scale: 2.2, rot: L * 0.4, ...col(SPIRIT, 0.8), a: 0.85 * on * (1 - off), halo: 1 });
    q(ring, { frame: 'partyRing', index: toll < 0.15 ? 0 : 1, x: S.tx, y: y + 0.07, z: S.tz, mode: 'flat', scale: 0.3 + 0.7 * (1 - toll), ...col(SPIRIT, 1.2), a: on * (1 - off) * (1 - smooth(toll / 0.8)) });
    return { x: S.tx, z: S.tz, k: (0.5 + 1.2 * Math.exp(-toll * 5)) * on * (1 - off), color: [0.5, 1.6, 1.4] };
  },
  // SHAMAN · Thunder Drum: a shock ring out from the hurt ally, a gust at each foe it throws back (their daze: aura_stun)
  thunder_drum(S, rec, L, K, H, vx, vz) {
    if (L == null) return null;
    const [r1, r2, burst] = quadsOf(rec, 'q', 3), gusts = quadsOf(rec, 'g', Math.min(5, S.reached.length)), y = H(S.tx, S.tz), u = smooth(L / 0.3), R = Math.max(0.6, S.r);
    q(r1, { frame: 'partyRing', index: L < 0.12 ? 0 : 1, x: S.tx, y: y + 0.06, z: S.tz, mode: 'flat', scale: ((2 * R) / 6) * (0.15 + 0.95 * u), ...col(SPIRIT, 1.4), a: 1 - smooth((L - 0.25) / 0.3), halo: 1 });
    q(r2, { frame: 'partyRing', index: 1, x: S.tx, y: y + 0.6, z: S.tz, mode: 'flat', scale: ((2 * R) / 6) * (0.1 + 0.7 * u), ...col([1.6, 1.6, 1.9], 1), a: 0.7 * (1 - smooth((L - 0.15) / 0.25)) });
    q(burst, { frame: 'partySunburst', index: Math.min(3, Math.floor(L / 0.07)), x: S.tx + vx * 0.3, y: y + 0.8, z: S.tz + vz * 0.3, mode: 'billboard', scale: 1.5, ...col(SPIRIT, 1.3), a: Math.max(0, 1 - L / 0.3), halo: 1 });
    gusts.forEach((h, i) => { const o = S.reached[i], t = L - 0.08; q(h, { frame: 'heroGaleLit', index: Math.floor(L * 20) % 4, x: o.x, y: H(o.x, o.z) + 0.4, z: o.z, mode: 'flat', ...along(o.x - S.tx, o.z - S.tz), scale: 0.55, ...col(SPIRIT, 1.2), a: t > 0 && t < 0.4 ? 1 : 0 }); });
    return { x: S.tx, z: S.tz, k: 2.4 * Math.exp(-L / 0.2), color: [0.6, 1.7, 1.6] };
  },
  // the holds on a foe (battle.js crowd control): Luminati's stun stars over its head (a stun, a knockdown), the ice mage's
  // shell (a freeze), green thorns gripping its feet (a root)
  aura_stun(S, rec, L, K, H, vx, vz, dt) {
    const [st] = quadsOf(rec, 'q', 1); rec.t = (rec.t || 0) + dt;
    q(st, { frame: 'stun', index: Math.floor(rec.t * 10) % 4, x: S.x + vx * 0.1, y: H(S.x, S.z) + 1.35, z: S.z + vz * 0.1, mode: 'billboard', scale: 1.1, r: 3.0, g: 2.6, b: 0.8, a: 1, halo: 1 });
    return null;
  },
  aura_frozen(S, rec, L, K, H, vx, vz, dt) {
    const [sh] = quadsOf(rec, 'q', 1); rec.t = (rec.t || 0) + dt;
    q(sh, { frame: 'partyIceShellLit', index: 0, x: S.x + vx * 0.12, y: H(S.x, S.z) + 0.6, z: S.z + vz * 0.12, mode: 'billboard', scale: 1.1, ...col(FROST_C, 0.85), a: smooth(rec.t / 0.1), halo: 1 });
    return null;
  },
  aura_root(S, rec, L, K, H, vx, vz, dt) {
    const th = quadsOf(rec, 'q', 3); rec.t = (rec.t || 0) + dt;
    th.forEach((h, i) => { const a = i * 2.094 + 0.5, x = S.x + Math.cos(a) * 0.22, z = S.z + Math.sin(a) * 0.22; q(h, { frame: 'partyIceSpike', index: 2, x: x + vx * 0.05, y: H(x, z) + 0.3, z: z + vz * 0.05, mode: 'billboard', scale: 0.8, r: 0.35, g: 0.9, b: 0.2, a: 1 }); });
    return null;
  },
};

/** a level's (or a list's) content as a short key: FNV-1a over its JSON (an overland's in a few ms) */
function levelKey(o) {
  const t = JSON.stringify(o); let h = 0x811c9dc5, g = 0x01000193;
  for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); h = Math.imul(h ^ c, 0x01000193); g = Math.imul(g ^ c, 0x85ebca6b) ^ (g >>> 13); }
  return `${t.length}.${(h >>> 0).toString(36)}.${(g >>> 0).toString(36)}`;
}

/** our art's list as a key: what stands where (a chest opened is another prop's canvas, an id of its own: hybrid.js) */
const envKeyOf = (list) => levelKey(list.map((q) => [q.id, q.x, q.z, q.prop || '', q.arch ? 1 : 0, q.tavern ? q.tavern.pieces.length : 0, q.fleet ? (q.fleet.lit ? 1 : 2) : 0, ...(q.dream ? [q.dream.pieces.length] : [])]));

/** (for the captures: tools/capture/page.mjs) what the scene is still fetching or building: the level, the people's models
 *  and the sheets that stand in for them meanwhile, our art's cards; empty once everyone asked for is drawn as he is */
const waitingFor = () => [...(loading ? ['level'] : []), ...[templates, atlases, envFrames, motionClips].flatMap((m) => [...m].filter(([, v]) => v === null).map(([k]) => k)),
  ...[...templates].filter(([k, v]) => v && !metaOf.has(k.split('#')[0])).map(([k]) => k)];

/** the frame's API, for src/render3d/hybrid.js */
const api = {
  ready: false,
  /** build a level ahead, while this one plays (the one next door: hybrid.js), unless it's this one, set aside or already
   * being built @param {any} level @param {string} region */
  prepare(level, region = 'vale') {
    if (!game || loading) return false;
    const lv = normalizeLevel(level).level, key = `${region}|${levelKey(lv)}`;
    if (key === shelf.current || shelf.has(key) || prep?.key === key) return false;
    dropPrep();
    try {
      const world = game.prepareWorld(lv, () => true);
      prep = { key, level: lv, world, steps: world.buildSteps({ paced: true }), wait: null, done: false, t0: performance.now() };
      setTimeout(prepPump, PREP_GAP);
    } catch (err) { console.warn('[luminati] building a level ahead:', err); prep = null; return false; }
    return true;
  },
  /** (for checks) Luminati's game */
  get game() { return game; },
  get light() { return LIGHT ? lightStats(game) : null; },
  get deep() { return DEEP ? deepStats() : null; },
  get figs() { return FIGS ? figStats(figs.values()) : null; },   // (for checks: look/figures.js)
  /** (for checks: the load times) Luminati's last level swap (ms), three.js's compiled programs and what's on the GPU, and
   * the last warm-up of our art in a level built (warmOurs: ms in all, ms compiling, the depth variants primed) */
  loadStats() {
    const R = game?.engine?.renderer;
    return { swap: game?.loadStats?.lastSwap ?? null, programs: R?.info?.programs?.length ?? 0, geometries: R?.info?.memory?.geometries ?? 0, textures: R?.info?.memory?.textures ?? 0, kept: shelf.size, ahead: prep ? (prep.done ? 'ready' : 'building') : '', last: lastWay, city: cityStats, warm: warmStat };
  },
  /** build a level (the sim's world, converted), then stand our art in it; resolves when it's drawn (false: another
   * load was asked for meanwhile, and this level isn't the one shown) */
  async load(level, sprites = [], region = 'vale') {
    const id = ++levelId;
    const lv = normalizeLevel(level).level, key = `${region}|${levelKey(lv)}`, envKey = envKeyOf(sprites);
    loading = true;
    // (the owner, 2026-12-07: "Just moved from one region to another and the game crashed and reloaded"; memwalk.mjs
    // --regions round the six lands peaked at 2,064 MB against the Vale's round trips' 1,557) a level built ahead for
    // somewhere else is let go before this one is built, not held through the swap; and a trip to another land lets the
    // levels set aside from the land left go first (the round trips the shelf is for are within a land: its town, its
    // overland, a floor of its dungeon), so the swap holds the level left and the one coming, not two more besides
    if (prep && prep.key !== key) dropPrep();
    if (shelf.current && !shelf.current.startsWith(region + '|')) shelf.dropWhere((k) => !k.startsWith(region + '|'));
    // one load at a time, its art stood in before the next swap takes the level away (shelf.js: two overlapping filed a
    // level under another's key). A load overtaken while it waited never runs.
    building = shelf.swap(key, async ({ back, keep }) => {
      let left = null;
      dropDepthPrimer();   // (never set aside with the level left)
      if (game) dropActorPools();   // (the level left's people drawn as their atlases: dropActorPools)
      if (!game) { await boot(lv); lastWay = 'built'; }
      else {
        const ahead = !back && prep && prep.key === key ? prep : null; if (ahead) prep = null;
        const to = back ? back.kept.level : ahead ? ahead.level : lv;
        lastWay = back ? 'kept' : ahead ? 'ahead' : 'built';
        // (the light carried over, the critic's re-score: Luminati makes a season's sky from the keyframes it finds the first
        // time, and a level without one gets that base back: whatever the level before had left. So each swap from a level
        // of our own sky starts from Luminati's plain keyframes, and skyFor lays the level's own over them)
        if (!skySeasonal && game.lighting) { game.lighting.setKeyframes(DEFAULT_KEYFRAMES); skyShown = 'default'; }
        const { aside } = await game.swapLevel(to, { spawn: lv.spawn, keep, kept: back ? back.kept : null, prepared: ahead ? preparedOf(ahead) : null });
        if (aside) {                                              // the level left, with our art in it, out of the scene
          for (const o of envSprites) game.engine.scene.remove(o);
          left = { kept: aside, env: envSprites, made: KIT_MADE, envKey: curEnvKey };
          envSprites = []; KIT_MADE = new Map();
        }
      }
      if (id === levelId) {
        if (region !== envRegion) { envRegion = region; envFrames.clear(); }
        hidePlayer();
        inside = !!lv.environment?.interior;
        api.settings({ dof });
        skyFor(lv, region);
        if (LIGHT) lightPlace(lv.environment || {}, region);
      }
      let warm = true;
      if (id === levelId && back && back.envKey === envKey) {   // its art as it was: stood back in
        dropEnv(envSprites, KIT_MADE);
        envSprites = back.env; KIT_MADE = back.made;
        for (const o of envSprites) { game.engine.scene.add(o); o.update?.(0, game.engine.camera); }
        curEnvKey = envKey;
        warm = false;   // (its programs, our art's and the depth variants, compiled when it was first built: warmOurs then)
      } else {
        if (back) dropEnv(back.env, back.made);
        if (id === levelId) await placeEnv(sprites, region);
        // (overtaken, before its art or in placeEnv: not all of it stood in, so it's filed as having none)
        if (id === levelId) curEnvKey = envKey;
        else { dropEnv(envSprites, KIT_MADE); envSprites = []; KIT_MADE = new Map(); curEnvKey = ''; }
      }
      if (id === levelId && warm) await warmOurs();
      return left;
    });
    try { await building; sweepSheets(); } finally { loading = shelf.busy; }
    return id === levelId;
  },
  /** the menu's Graphics: the depth of field */
  settings(o = {}) {
    if (o.dof) dof = o.dof;
    // the resolution (the menu's: settings.js). Luminati draws at the screen's density up to PIXEL_RATIO within a budget of
    // 2.1 million pixels (its resolution controller: 2.53× on a 390 × 844 phone), and steps its render scale down when the
    // GPU's timer says a frame is slow, which iOS never tells it (no timer queries: the owner's phone drew every frame at
    // the full budget, 22 fps in the square at dusk). Sharp: as that is, the controller free; balanced: at most 2× (on that
    // phone 63 % of the pixels), fast: at most 1.5× (35 %), by the engine's render scale, the controller held off so it
    // can't step back up (the canvas's CSS size is untouched: the overlay and taps agree)
    // (settings() runs again at every level built: Sharp leaves the engine's scale and controller as they are, touching
    // them only on the way back from a cap; forcing the scale to 1 at each level undid the controller's step down where it
    // can see the GPU, and CI's software GL ran a frame a second slower: the M3 check's fight timed out, run 412)
    if (o.res === 'sharp' || o.res === 'balanced' || o.res === 'fast') res = o.res;
    if (game?.engine && (res !== 'sharp' || resSet !== 'sharp')) {
      const E = game.engine, top = Math.min(globalThis.devicePixelRatio || 1, E.maxPixelRatio || PIXEL_RATIO), cap = res === 'fast' ? 1.5 : res === 'balanced' ? 2 : 0;
      if (game.resolution) game.resolution.manual = cap > 0;
      E.renderScale = cap > 0 ? Math.min(1, cap / top) : 1;
      resSet = res;
    }
    if (o.bright > 0) bright = o.bright;
    if (DEEP && o.deep) deepTune(o.deep);
    if (FIGS && o.fig) figTune(o.fig);
    if (FX && o.fx) fxTune(o.fx);
    if (LIGHT && o.light) lightTune(o.light);   // (look-dev: look/light-table.js's rows, live)
    if (o.figLit > 0) FIG_LIT = o.figLit;
    if (o.carryUp > 0) CARRY_UP = o.carryUp;
    if (o.carryGain > 0) CARRY_GAIN = o.carryGain;
    if (o.figMax > 0) FIG_MAX = o.figMax;
    if (o.figures === 'models' || o.figures === 'sprites') FIGURES = o.figures;
    if (['chosen', 'doors', 'all', 'sprites'].includes(o.landmarks)) LANDMARKS = o.landmarks;   // (?landmarks=: our kit's pieces in 3D, placeEnv)   // (?figures=sprites: the atlases, as before 4b)
    const S = game?.postfx?.settings;
    // 'soft': the top and bottom 15 % of the screen soft, the rest sharp (the owner, 2026-11-13: "reduce the blur band to
    // be only the top 15% and bottom 15% of the screen"): Luminati's screen band alone (tilt-shift: sharp from 0.15 to 0.85
    // of the height, the blur building from nothing at the band's edge to tiltShift at the screen's), its blur by depth off
    // (a focus range wider than any view: before, 16 units in focus softened the far roofs and near hedges wherever they
    // stood on screen); 'off': everything sharp (none underground: the rooms below the one in view held their fires as
    // blurred orbs over the HUD). No bokeh discs (bokehSprites): Luminati scatters each small highlight in the soft bands as
    // a glowing ball the size of a head, every glint of the Fens' water and every far window; the owner's rule is no
    // floating luminous dots, and they were two draws of some 131,000 points
    if (S?.dof) Object.assign(S.dof, { enabled: dof !== 'off' && !inside, focusRange: 1e4, tiltShift: 0.45, tiltCenter: 0.5, tiltWidth: 0.7, tiltFeather: 0.15, bokehSprites: false });
    if (o.quality === 'high' || o.quality === 'low') quality = o.quality;
    lookQuality(quality);
    applyQuality();
  },
  /**
   * one frame: the camera, the hour, the weather, who's where, then a step of Luminati and its picture
   * @param {{ dt: number, focus: number[], ppu: number, hour: number, weather: string, fog?: number, hero: number[] | null,
   *   actors: { name: string, cw: number, col: number, row: number, x: number, z: number, fade: number, flash?: number, warn?: number, key?: number, air?: number, mv?: { clip: string, t: number, legs?: { clip: string, t: number } } }[],   (key: the same figure from frame to frame, its model's; air, mv: a Vault in flight, its height and pose: src/render/leap.js)
   *   rings?: { x: number, z: number, col: number[], a: number }[], hazards?: { x: number, z: number, r: number, col: number[], rim: number[], a: number }[], mark?: { x: number, z: number } | null, ambient?: { sky: number[], ground: number[], i: number, sun: number, lamps?: number } | null, carry?: number, draw?: boolean, bright?: number,
   *   bits?: { canvas: HTMLCanvasElement, ax: number, ay: number, x: number, z: number, lift: number, glow: number, flash?: number }[], water?: { id: string, cells: number[] } | null,
   *   blast?: { x: number, z: number, k: number } | null,
   *   spells?: { key: string, id: string, seed: number, age: number, land: number | null, x: number, z: number, tx: number, tz: number, r: number, k?: number, reached: { x: number, z: number }[] }[],
   *   warns?: { x: number, z: number, tx: number, tz: number, r: number, w: number, p: number, hit: number, heavy: boolean, lane: boolean }[],
   *   tells?: { kind: string, x: number, z: number, r: number, dx: number, dz: number, p: number, hit: number }[],
   *   puffs?: { kind: string, x: number, z: number }[] | null }} f
   */
  frame(f) {
    if (!game || !game.engine) return;
    if (depthPrimer?.drawn) dropDepthPrimer();   // (warmOurs: its depth programs compiled)
    brightHour = f.bright > 0 ? f.bright : 1;
    cam.x = f.focus[0]; cam.y = f.focus[1]; cam.z = f.focus[2]; cam.ppu = f.ppu;
    if (Number.isFinite(f.hour) && Math.abs((game.lighting?.timeOfDay ?? -1) - f.hour) > 0.004) game.setTime(f.hour);
    if (f.weather && game.weather?.weather !== f.weather) game.setWeather(f.weather);
    if (gradedReach && ((reachBare += 1) % 30) === 1) bareJunipers();
    if (gradedHeights) heightsSky();   // (H6: the season's sky, its night cooled toward moonlit grey)   // (the final pass: Luminati's outer scatter grows green junipers round Ashgate; built after the level, so looked for now and then)
    // a palace's windows: the hour's sky in the glass, its light on the floor (docs/art-critic-pass-palace.md); only when
    // the hour has moved, no allocation otherwise
    if (palaceSky && Number.isFinite(f.hour) && Math.abs(f.hour - palaceHour) > 0.02) {
      palaceHour = f.hour; const s = palaceSkyAt(f.hour);
      palaceSky.color.copy(s.col).multiplyScalar(0.4 + 1.1 * s.k);   // (round 1: the dusk's glass a step down, under the candles)
      if (palacePatch) { palacePatch.color.copy(s.col); palacePatch.opacity = s.k; }
    }
    if (game.lighting?.settings) { game.lighting.settings.fogMul = 1 + 0.6 * (f.fog || 0); game.lighting.settings.pointLightMul = f.ambient?.lamps ?? 1; }   // (the sim's fog: the air a little thicker, Emberlit's overlay drifting its banks over it; underground, the lamps the game's)
    if (f.hero && game.player) { hidePlayer(); game.player.position.set(f.hero[0], game.tileMap.getHeight(f.hero[0], f.hero[1]), f.hero[1]); }
    // the people: as models (placeFigure), or each atlas's pool filled in the order drawn; the rest hidden
    figGlow = LIGHT ? lightGlow(figureGlow()) : figureGlow();
    const used = new Map(), camera = game.engine.camera, order = new Map();
    figSeen++; figNow = performance.now(); figCulled = 0; absent.clear();
    if (FX) fxBegin(game, { dt: f.dt, quality, ppu: f.ppu, warns: f.warns || [], tells: f.tells || [], hero: f.hero });
    camera.getWorldDirection(_camDir); const camAz = Math.atan2(-_camDir.x, -_camDir.z);
    camera.updateMatrixWorld(); _vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); _frustum.setFromProjectionMatrix(_vp); frustumOn = !!camera.projectionMatrix;
    if (dreamOn && dreamMovers.length) dreamMove(Math.max(0, Math.min(0.1, f.dt || 0)), f.hero || null, _frustum);   // (round 6: the Lampdream's pieces that move)
    if (DEEP) trimHero(inside ? f.hero || null : null, cam.y);
    if (ALIVE) lifeFrame({ dt: Math.max(0, Math.min(0.1, f.dt || 0)), hero: f.hero || null, inside, quality, tileMap: game.tileMap, particles: game.particles, dry: !/rain|storm/.test(f.weather || '') });
    if (FIGS) figFrame({ game, dt: Math.max(0, Math.min(0.1, f.dt || 0)), deep: inside, wisp: wispSlots[0]?.handle });
    for (const a of f.actors) {
      const nth = order.get(a.name) || 0; order.set(a.name, nth + 1);
      // (far: Solmere's crowd past the nearest few, hybrid.js: its atlas's sprite, one draw, no shadow; option 9)
      if (!a.far && placeFigure(a, a.key ?? `${a.name}#${nth}`, Math.max(0, Math.min(0.1, f.dt || 0)), camAz)) continue;
      const A = atlas(a.name); if (!A) { if (a.key != null) absent.add(a.key); continue; }
      const k = a.cw ? a.cw / A.meta.cw : 1, sheet = a.far ? farSheetOf(A, k) : sheetOf(A, k), n = used.get(sheet) || 0; used.set(sheet, n + 1);
      const s = a.far ? bitFor(sheet, n) : spriteFor(sheet, n);
      s.visible = true;
      const gl = a.far ? figGlow + FAR_LIFT : figGlow;   // (the far band a little lifted: a sprite's baked shading read a step darker than the models beside it)
      if (s.material.emissiveIntensity !== gl) s.material.emissiveIntensity = gl;
      if (s._col !== a.col || s._row !== a.row) s.setFrame(a.col, a.row);
      standAt(s, a.x, a.z, (A.meta.ch - A.meta.ay) * k, sheet.pixelsPerUnit * k);
      const fl = a.flash || 0, wn = fl ? 0 : Math.round((a.warn || 0) * 20) / 20;   // (a hit's flash: Emberlit's look.flash, white over the figure; a wind-up's glow, Luminati's own highlight 1.6, 0.7, 0.3)
      if (s._emberFlash !== fl || s._emberWarn !== wn) { s._emberFlash = fl; s._emberWarn = wn; const k = 1 + fl * 2.6; s.tint = wn ? new THREE.Color(1 + 0.9 * wn, 1 + 0.12 * wn, 1 - 0.35 * wn) : new THREE.Color(k, k * 0.96, k * 0.9); }   // (the sprite's colour lifted, lit as ever: Luminati's own hit flash, combatFx, drew our sheets as pale cut-outs)
      const op = 1 - (a.fade || 0);
      if (Math.abs(s.opacity - op) > 0.01) s.opacity = op;
      s.update(0, camera);
    }
    for (const b of f.bits || []) {                            // the cage at Teague's side, the bolts: lifted as Emberlit drew them
      const sheet = bitSheet(b), n = used.get(sheet) || 0; used.set(sheet, n + 1);
      const s = bitFor(sheet, n), em = b.glow ? 1.6 : 0.3;
      s.visible = true; if (s.material.emissiveIntensity !== em) s.material.emissiveIntensity = em;
      standAt(s, b.x, b.z, b.canvas.height - b.ay - b.lift, NATIVE_PER_UNIT);
      const fl = b.flash || 0; if (s._emberFlash !== fl) { s._emberFlash = fl; const k = 1 + fl * 2.6; s.tint = new THREE.Color(k, k * 0.96, k * 0.9); }
      s.update(0, camera);
    }
    for (const [sheet, p] of pools) { const n = used.get(sheet) || 0; for (let i = n; i < p.length; i++) if (p[i].visible) p[i].visible = false; }
    sweepFigures();
    puffCity(Math.max(0, Math.min(0.1, f.dt || 0)));   // (Solmere's chimneys: round 2)
    // the fight's ground
    const nk = { ring: 0, disc: 0, rim: 0, focus: 0, wfill: 0, wrim: 0, lane: 0, cone: 0, crim: 0, thin: 0, band: 0, wave: 0, shard: 0 };
    for (const r of f.rings || []) if (r.who == null || !absent.has(r.who)) { if (FIGS) figRing(r); else placeGround(groundMesh('ring', nk.ring++), r.x, r.z, 1, r.col, r.a); }   // (none under nobody)
    if (FIGS) figFlush();
    if (f.mark) { const m = groundMesh('focus', nk.focus++); placeGround(m, f.mark.x, f.mark.z, 1, [255, 226, 150], 0.7 + 0.2 * Math.sin(focusSpin * 4)); m.rotation.z = focusSpin; focusSpin += (f.dt || 0) * 0.9; }
    // (G5, the art pass's round 2: in the fight the cages read as dressing and his shields not at all) the Tithe-Reeve's
    // arrears: a gold ring on the floor at each soul-cage still shut, where one of the company stands to open it, filling as
    // it's held; round his feet a gold band and a bead of gold for each shield he still has, one going dark with each cage
    const tb = performance.now() * 0.001;
    for (const c of f.cages || []) {
      if (c.open || !f.shields) continue;   // (none once he's down)
      const br = 0.8 + 0.2 * Math.sin(tb * 3.2 + c.x * 1.7);
      placeGround(groundMesh('wfill', nk.wfill++), c.x, c.z, c.r, CAGE_GOLD, 0.12 * br);
      placeGround(groundMesh('wrim', nk.wrim++), c.x, c.z, c.r, CAGE_GOLD, 0.8 * br);
      if (c.held > 0) placeGround(groundMesh('disc', nk.disc++), c.x, c.z, c.r * (0.15 + 0.85 * c.held), CAGE_HOT, 0.42);
    }
    if (f.shields && f.shields.n > 0) {
      const S = f.shields; placeGround(groundMesh('band', nk.band++), S.x, S.z, 0.9, CAGE_GOLD, 0.5);
      for (let k = 0; k < S.of; k++) { const a = tb * 1.1 + (k / S.of) * Math.PI * 2; placeGround(groundMesh('disc', nk.disc++), S.x + Math.cos(a) * 0.9, S.z + Math.sin(a) * 0.9, 0.15, k < S.n ? CAGE_HOT : [90, 70, 40], k < S.n ? 0.95 : 0.35); }
    }
    for (const h of f.hazards || []) {
      // (v1.154: burning pitch, a tar pool with a hot rim, its rim breathing as it burns; its flames and its embers Luminati's
      // quads, placeSpells' placePitch)
      const beat = h.kind === 'pitch' ? 0.8 + 0.2 * Math.sin(performance.now() * 0.009 + h.x * 5.3) : 1;
      placeGround(groundMesh('disc', nk.disc++), h.x, h.z, h.r, h.col, (h.kind === 'pitch' ? 0.9 : 0.82) * h.a);
      // (round 1: its rim a hard ember ring read as an elite's foot-ring: a soft glow in the tar instead, the rim faint)
      placeGround(groundMesh('rim', nk.rim++), h.x, h.z, h.r, h.rim, (h.kind === 'pitch' ? 0.22 * beat : 0.42) * h.a);
      if (h.kind === 'pitch') placeGround(groundMesh('wfill', nk.wfill++), h.x, h.z, h.r * 0.85, [255, 92, 20], 0.32 * beat * h.a);
    }
    for (const w of f.warns || []) {                           // the foes' warnings
      const g = w.heavy ? 1 : 0.62, out = w.hit > 0 ? w.hit : 1, e = 1 - (1 - w.p) * (1 - w.p);
      if (!w.lane) {
        placeGround(groundMesh('wrim', nk.wrim++), w.tx, w.tz, w.r * 1.1, WARN_INK, 0.5 * out);   // (a dark edge: on a firelit floor the red alone was lost)
        placeGround(groundMesh('wfill', nk.wfill++), w.tx, w.tz, w.r * e, w.hit > 0 ? WARN_HOT : WARN, (0.26 + 0.3 * w.p) * out);
        placeGround(groundMesh('wrim', nk.wrim++), w.tx, w.tz, w.r, w.hit > 0 ? WARN_HOT : WARN, (0.7 + 0.3 * w.p) * out);
      } else {
        placeLane(groundMesh('lane', nk.lane++), w.x, w.z, w.tx, w.tz, 1, w.w * 1.25, WARN_INK, 0.3 * g * out);
        placeLane(groundMesh('lane', nk.lane++), w.x, w.z, w.tx, w.tz, 1, w.w, WARN, 0.16 * g * out);
        placeLane(groundMesh('lane', nk.lane++), w.x, w.z, w.tx, w.tz, w.p, w.w * 0.7, w.hit > 0 ? WARN_HOT : WARN, (0.22 + 0.28 * w.p) * g * out);
        placeGround(groundMesh('wrim', nk.wrim++), w.tx, w.tz, w.heavy ? 0.42 : 0.3, w.hit > 0 ? WARN_HOT : WARN, (0.35 + 0.4 * w.p) * g * out);
      }
    }
    // the Kingstone's tells (hybrid.js tellsOf, battle.js ringTells): its stamp's and the falling stones' circles, its
    // sweep's fan, each filling from nothing to its edge as it winds (p 0..1), white as it lands (hit: 1 → 0 after it)
    // (the Reach's: the Weighmaster's 'scales' a pan coming down over its circle, a brass ring inside the red; the Stoker's
    // 'vent' the floor glowing slag-orange, its heart hotter as it comes, not the Kingstone's red)
    let np = 0, nbm = 0, sigil = null; gazeFlare = 0; broadsides.length = 0;
    for (const t of f.tells || []) {
      // (v1.154) Lucan's Canticle: a song going out from him, not a blow coming (nothing lands where it passes). Its front a
      // pale gold band out to where it is (p: the song's share sung), a warm dark line under it so it holds on the lit
      // marble; a thin line at its full reach, where it ends, so the time left reads; the song's waves running out from
      // his feet to the front, scalloped like a sound's, turning, fading as they go; the floor it has passed over washed a
      // breath of gold. Sung out: a flash out at its reach as the fallen stand (skillfx.js's columns). Broken (`broke`): the
      // band cracks into arcs thrown out and turning, gone in 0.7 s (docs/art-critic-pass-palace.md)
      if (t.kind === 'canticle') {
        const R = t.r, front = Math.max(0.2, R * t.p), out = t.hit > 0 ? t.hit : 1;
        if (t.broke) {
          // (round 1: the front cracking alone was lost under the melee at his feet: its reach's line breaks too, out past it)
          const k = 1 - t.hit, m = groundMesh('shard', nk.shard++), m2 = groundMesh('shard', nk.shard++);
          placeGround(m, t.x, t.z, front + 1.4 * k + 0.2, k < 0.15 ? SONG_HOT : SONG, 0.95 * t.hit); if (m.visible) m.rotation.z = 0.5 * k;
          placeGround(m2, t.x, t.z, R * (1 + 0.22 * k), k < 0.15 ? SONG_HOT : SONG, 0.75 * t.hit); if (m2.visible) m2.rotation.z = -0.35 * k + 0.2;
          placeGround(groundMesh('disc', nk.disc++), t.x, t.z, front, SONG_HOT, 0.12 * t.hit * t.hit);
          continue;
        }
        const live = t.hit > 0 ? 0 : 1, ph0 = t.age * 0.7;
        placeGround(groundMesh('thin', nk.thin++), t.x, t.z, R, SONG, 0.45 * out);
        placeGround(groundMesh('disc', nk.disc++), t.x, t.z, front, SONG, 0.06 * out);
        placeGround(groundMesh('thin', nk.thin++), t.x, t.z, front + 0.08, SONG_INK, 0.45 * out);
        placeGround(groundMesh('band', nk.band++), t.x, t.z, front, live ? SONG : SONG_HOT, (0.72 + 0.25 * t.p) * out);
        for (let k = 0; k < 3; k++) {
          const ph = (ph0 + k / 3) % 1, m = groundMesh('wave', nk.wave++);
          placeGround(m, t.x, t.z, Math.max(0.25, front * ph), SONG, 0.5 * Math.sin(ph * Math.PI) * live);
          if (m.visible) m.rotation.z = (k % 2 ? -1 : 1) * t.age * 0.35;
        }
        if (!live) placeGround(groundMesh('band', nk.band++), t.x, t.z, R * (1 + 0.18 * (1 - t.hit)), SONG_HOT, 0.85 * t.hit);
        continue;
      }
      // (H2) the rearguard's cornice (battle.js 'cornice', hybrid.js spanOf): the stretch of the lip marked, the warnings'
      // red laid along it under a dark edge, and a crack running along its inner side, jagged, the length of the stretch as
      // it winds, opening as it comes; the lip itself shivers (corniceFrame). Landed, the white flash, and it goes
      if (t.kind === 'cornice') {
        const tx = t.x + t.dx * t.r, tz = t.z + t.dz * t.r, hot = t.hit > 0, out = hot ? t.hit : 1, e = 1 - (1 - t.p) * (1 - t.p), nx = -t.dz, nz = t.dx;   // (n: across the stretch)
        placeLane(groundMesh('lane', nk.lane++), t.x, t.z, tx, tz, 1, t.w * 1.25, WARN_INK, 0.36 * out);
        placeLane(groundMesh('lane', nk.lane++), t.x, t.z, tx, tz, 1, t.w, hot ? WARN_HOT : WARN, (0.16 + 0.2 * t.p) * out);
        if (!hot) {
          // the crack: zigzag strokes along the stretch's inner edge (toward the ledge: −out), as far along as it's wound
          const cx = t.x - (t.out ? t.out[0] : nx) * t.w * 0.55, cz = t.z - (t.out ? t.out[1] : nz) * t.w * 0.55, n = 8, ox = t.out ? t.out[0] : nx, oz = t.out ? t.out[1] : nz;
          for (let k = 0; k < n; k++) {
            const u0 = k / n, u1 = (k + 1) / n; if (u0 > e) break;
            const j0 = (k % 2 ? 1 : -1) * 0.07, j1 = -j0, a0 = [cx + t.dx * t.r * u0 + ox * j0, cz + t.dz * t.r * u0 + oz * j0], a1 = [cx + t.dx * t.r * Math.min(u1, e) + ox * j1, cz + t.dz * t.r * Math.min(u1, e) + oz * j1];
            placeLane(groundMesh('lane', nk.lane++), a0[0], a0[1], a1[0], a1[1], 1, 0.05 + 0.05 * t.p, WARN_INK, 0.85);
          }
          placeLane(groundMesh('lane', nk.lane++), t.x, t.z, tx, tz, e, t.w * 0.35, WARN, (0.3 + 0.4 * t.p));
        }
        continue;
      }
      const e = 1 - (1 - t.p) * (1 - t.p), hot = t.hit > 0, col = hot ? WARN_HOT : WARN, out = hot ? t.hit : 1;
      // (a PROTOTYPE, docs/dream-region-proposal.md) the Lampdream's dreads' tells, in the warnings' grammar: the Sheeted's
      // rush and the Open Door's pull a lane in the red, filling as they wind, the pull's marks running back down it toward
      // the door; the Last Word's words a lane of ash, the red at its edge; the Hush's ring of quiet grey inside the red rim
      if (t.kind === 'rush' || t.kind === 'pull' || t.kind === 'words') {
        const tx = t.x + t.dx * t.r, tz = t.z + t.dz * t.r, wd = t.kind === 'words';
        placeLane(groundMesh('lane', nk.lane++), t.x, t.z, tx, tz, 1, t.w * 1.3, WARN_INK, 0.42 * out);
        placeLane(groundMesh('lane', nk.lane++), t.x, t.z, tx, tz, 1, t.w, hot ? WARN_HOT : wd ? DREAD_ASH : WARN, (0.16 + 0.14 * t.p) * out);
        placeLane(groundMesh('lane', nk.lane++), t.x, t.z, tx, tz, e, t.w * 0.55, hot ? WARN_HOT : wd ? DREAD_ASH_HOT : WARN, (0.3 + 0.4 * t.p) * out);
        if (t.kind === 'pull' && !hot) for (let k = 0; k < 4; k++) { const u = 1 - ((performance.now() * 0.0011 + k / 4) % 1);
          placeGround(groundMesh('disc', nk.disc++), t.x + (tx - t.x) * u, t.z + (tz - t.z) * u, t.w * 0.2, WARN_HOT, 0.55 * t.p * Math.sin(u * Math.PI)); }
        continue;
      }
      if (t.kind === 'hush') {
        placeGround(groundMesh('wrim', nk.wrim++), t.x, t.z, t.r * 1.08, WARN_INK, 0.5 * out);
        placeGround(groundMesh('wfill', nk.wfill++), t.x, t.z, t.r * e, hot ? WARN_HOT : DREAD_HUSH, (0.3 + 0.35 * t.p) * out);
        placeGround(groundMesh('wrim', nk.wrim++), t.x, t.z, t.r, hot ? WARN_HOT : WARN, (0.75 + 0.25 * t.p) * out);
        continue;
      }
      // (v1.147) the First Pilgrim's gaze: a lane from his feet, filling outward as it winds, its edges dark; his sight
      // along it, a thin line from the eye in the wind's last part; landed, the beam, white-hot in its orange, gone in
      // half a second; a red sigil turning at his feet while he looks (docs/art-critic-pass-pilgrim.md)
      // (v1.157) the Grace's broadside (a gaze from the sea, hybrid.js `sea`): not the Pilgrim's sight. A lane of the sea's
      // cold grey-blue up from the water, filling toward the beach as the guns are laid, a dark edge under it; landed, the
      // shot's white-hot strip fading, and broadside() the cannonade at the ship's end and the iron skipping up the lane
      if (t.kind === 'gaze' && t.sea) {
        const tx = t.x + t.dx * t.r, tz = t.z + t.dz * t.r;
        placeLane(groundMesh('lane', nk.lane++), t.x, t.z, tx, tz, 1, t.w * 1.3, WARN_INK, 0.38 * out);
        placeLane(groundMesh('lane', nk.lane++), t.x, t.z, tx, tz, 1, t.w, hot ? WARN_HOT : SHOT_LANE, (0.12 + 0.12 * t.p) * out);
        placeLane(groundMesh('lane', nk.lane++), t.x, t.z, tx, tz, e, t.w * 0.45, hot ? WARN_HOT : SHOT_EDGE, (0.3 + 0.4 * t.p) * out);
        broadsides.push(t);
        continue;
      }
      // (G7) the Unpaid's rows (battle.js 'gaze' rows: a lane the dead rise in): the lane's edge dark, its floor the warnings'
      // red under a straw-gold wash, and down it the row they'll rise in, mounds of straw-gold welling up one after another
      // from its foot as it winds, all of them flaring white as they stand
      if (t.kind === 'gaze' && t.rows) {
        const tx = t.x + t.dx * t.r, tz = t.z + t.dz * t.r, n = Math.max(3, Math.round(t.r / 1.3));
        placeLane(groundMesh('lane', nk.lane++), t.x, t.z, tx, tz, 1, t.w * 1.3, WARN_INK, 0.42 * out);
        placeLane(groundMesh('lane', nk.lane++), t.x, t.z, tx, tz, 1, t.w, hot ? WARN_HOT : WARN, (0.12 + 0.12 * t.p) * out);
        placeLane(groundMesh('lane', nk.lane++), t.x, t.z, tx, tz, e, t.w * 0.6, hot ? ROWS_HOT : ROWS, (0.22 + 0.3 * t.p) * out);
        for (let k = 0; k < n; k++) { const u = (k + 0.5) / n, rise = clamp01(t.p * 1.4 - u * 0.6); if (rise <= 0 && !hot) continue;
          placeGround(groundMesh('disc', nk.disc++), t.x + (tx - t.x) * u, t.z + (tz - t.z) * u, t.w * (0.2 + 0.25 * rise), hot ? ROWS_HOT : ROWS, (hot ? 0.9 * t.hit : 0.3 + 0.4 * rise) * out); }
        continue;
      }
      // (T6) the vessel's flame lane: the gaze's lane in the fire's colours, a tongue of flame licking along it as it's told and,
      // landed, a sheet of fire down it (two beams, the Ember's orange and its white heart) and its sparks
      if (t.kind === 'flame') {
        const tx = t.x + t.dx * t.r, tz = t.z + t.dz * t.r;
        placeLane(groundMesh('lane', nk.lane++), t.x, t.z, tx, tz, 1, t.w * 1.3, WARN_INK, 0.42 * out);
        placeLane(groundMesh('lane', nk.lane++), t.x, t.z, tx, tz, 1, t.w, hot ? WARN_HOT : WARN, (0.14 + 0.12 * t.p) * out);
        placeLane(groundMesh('lane', nk.lane++), t.x, t.z, tx, tz, e, t.w * 0.55, hot ? WARN_HOT : VFLAME, (0.3 + 0.45 * t.p) * out);
        if (!hot && t.p > 0.5) { const k = (t.p - 0.5) / 0.5, fl = 0.75 + 0.25 * Math.sin(performance.now() * 0.03); placeBeam(beamMesh(nbm++), t.x, t.z, t.x + (tx - t.x) * k * 0.4, t.z + (tz - t.z) * k * 0.4, 0.05 + 0.08 * k, VFLAME, 0.4 + 0.4 * k * fl); }
        if (hot) { placeBeam(beamMesh(nbm++), t.x, t.z, tx, tz, 0.5 * t.hit + 0.08, VFLAME, 0.85 * t.hit); placeBeam(beamMesh(nbm++), t.x, t.z, tx, tz, 0.16 * t.hit + 0.04, WARN_HOT, t.hit); }
        continue;
      }
      if (t.kind === 'gaze') {
        const tx = t.x + t.dx * t.r, tz = t.z + t.dz * t.r;
        placeLane(groundMesh('lane', nk.lane++), t.x, t.z, tx, tz, 1, t.w * 1.3, WARN_INK, 0.42 * out);
        placeLane(groundMesh('lane', nk.lane++), t.x, t.z, tx, tz, 1, t.w, hot ? WARN_HOT : WARN, (0.14 + 0.12 * t.p) * out);
        placeLane(groundMesh('lane', nk.lane++), t.x, t.z, tx, tz, e, t.w * 0.55, hot ? WARN_HOT : GAZE, (0.3 + 0.45 * t.p) * out);
        if (!hot && t.p > 0.6) { const k = (t.p - 0.6) / 0.4; placeBeam(beamMesh(nbm++), t.x, t.z, tx, tz, 0.02 + 0.03 * k, GAZE, 0.25 + 0.5 * k * (0.75 + 0.25 * Math.sin(performance.now() * 0.05))); }
        if (hot) { placeBeam(beamMesh(nbm++), t.x, t.z, tx, tz, 0.34 * t.hit + 0.06, GAZE, 0.75 * t.hit); placeBeam(beamMesh(nbm++), t.x, t.z, tx, tz, 0.12 * t.hit + 0.03, WARN_HOT, t.hit); }
        if (!sigil || t.p > sigil.p) sigil = t;
        if (hot) gazeFlare = Math.max(gazeFlare, t.hit);
        continue;
      }
      if (t.kind === 'scales') {
        const m = panMesh(np++), lift = hot ? PAN_DROP * easeIn(clamp01((1 - t.hit - 0.35) / 0.65)) : PAN_DROP * (1 - easeIn(t.p));
        m.visible = true; m.position.set(t.x, game.tileMap.getHeight(t.x, t.z) + 0.02 + lift, t.z); m.scale.setScalar(t.r * 0.95); m.rotation.y = t.p * 0.6;
        m.material.emissiveIntensity = 0.12 + 0.25 * t.p + (hot ? 1.6 * t.hit * t.hit : 0);
        placeGround(groundMesh('wrim', nk.wrim++), t.x, t.z, t.r * 0.9, hot ? WARN_HOT : BRASS, (0.45 + 0.4 * t.p) * out);
      }
      if (t.kind === 'vent') {
        const beat = 0.85 + 0.15 * Math.sin(performance.now() * 0.012 + t.x * 3.1);
        placeGround(groundMesh('wrim', nk.wrim++), t.x, t.z, t.r * 1.08, WARN_INK, 0.5 * out);
        placeGround(groundMesh('wfill', nk.wfill++), t.x, t.z, t.r * e, hot ? WARN_HOT : SLAG, (0.28 + 0.36 * t.p) * beat * out);
        placeGround(groundMesh('wfill', nk.wfill++), t.x, t.z, t.r * 0.5 * e, hot ? WARN_HOT : SLAG_HOT, 0.35 * t.p * beat * out);
        placeGround(groundMesh('wrim', nk.wrim++), t.x, t.z, t.r, hot ? WARN_HOT : SLAG, (0.75 + 0.25 * t.p) * out);
        continue;
      }
      if (t.kind === 'sweep') {
        const yaw = Math.atan2(-t.dz, t.dx), pc = (m, r, a) => { placeGround(m, t.x, t.z, r, hot ? WARN_HOT : a === 0.5 ? WARN_INK : col, a * out); if (m.visible) m.rotation.z = yaw; };
        pc(groundMesh('cone', nk.cone++), t.r * 1.03, 0.5);
        pc(groundMesh('cone', nk.cone++), t.r * e, 0.22 + 0.32 * t.p);
        pc(groundMesh('crim', nk.crim++), t.r, 0.75 + 0.25 * t.p);
        for (const s of [-1, 1]) { const a = yaw + s * CONE_ARC / 2; placeLane(groundMesh('lane', nk.lane++), t.x, t.z, t.x + Math.cos(a) * t.r, t.z - Math.sin(a) * t.r, 1, 0.06, col, (0.7 + 0.3 * t.p) * out); }
      } else {
        placeGround(groundMesh('wrim', nk.wrim++), t.x, t.z, t.r * 1.08, WARN_INK, 0.5 * out);
        placeGround(groundMesh('wfill', nk.wfill++), t.x, t.z, t.r * e, col, (0.24 + 0.32 * t.p) * out);
        placeGround(groundMesh('wrim', nk.wrim++), t.x, t.z, t.r, col, (0.75 + 0.25 * t.p) * out);
      }
    }
    broadside(broadsides, f.dt || 0);
    for (let i = np; i < panPool.length; i++) if (panPool[i].visible) panPool[i].visible = false;
    for (let i = nbm; i < beamPool.length; i++) if (beamPool[i].visible) beamPool[i].visible = false;
    if (sigil) {
      const a = sigil.hit > 0 ? sigil.hit : 0.5 + 0.5 * sigil.p, spin = performance.now() * 0.0006;
      // (round G2: at 1.75 it hid under his robe's hem: out past it, a faint fill inside, its glyphs turning both ways)
      placeGround(groundMesh('wfill', nk.wfill++), sigil.x, sigil.z, 2.7, SIGIL, 0.14 * a);
      placeGround(groundMesh('wrim', nk.wrim++), sigil.x, sigil.z, 2.9, WARN_INK, 0.55 * a);
      placeGround(groundMesh('wrim', nk.wrim++), sigil.x, sigil.z, 2.75, SIGIL_HOT, 0.95 * a);
      placeGround(groundMesh('wrim', nk.wrim++), sigil.x, sigil.z, 1.9, SIGIL, 0.75 * a);
      const m = groundMesh('focus', nk.focus++); placeGround(m, sigil.x, sigil.z, 3.0, SIGIL_HOT, 0.85 * a); if (m.visible) m.rotation.z = spin;
      const m2 = groundMesh('focus', nk.focus++); placeGround(m2, sigil.x, sigil.z, 2.2, SIGIL, 0.75 * a); if (m2.visible) m2.rotation.z = -spin * 1.6;
    }
    placePuffs(f.puffs);
    corniceFrame(f.tells, f.dt || 0);
    glassFrame(f.glassGone || null, f.tells, f.dt || 0);   // (H3: the choir's statues: woken gone, cracking shivering)
    lampFrame(f.lamp || null, f.dt || 0, f.ambient?.lamps ?? 1);   // (H4: the guard-lamp's chain and light)
    vesselFrame(f.vessel || null, f.ambient?.lamps ?? 1);   // (T6: the vessel's fire, the Kindler's coat on the rim)
    placeWater(f.water);
    placeGates(f.gates);
    for (const kind of Object.keys(groundPools)) for (let i = nk[kind]; i < groundPools[kind].length; i++) groundPools[kind][i].visible = false;
    // the hero's ember-wisp: one of Luminati's spell lights (never a lamp), taken again after each level is built
    if (carryLevel !== levelId) {
      const had = loaned();
      carryLevel = levelId; carryLight = game.world?.acquireSpellLight?.({ minor: false }) ?? null;
      const withWisp = loaned(); blastLight = game.world?.acquireSpellLight?.({ minor: false }) ?? null;
      const withBlast = loaned(); spellLight = game.world?.acquireSpellLight?.({ minor: false }) ?? null;
      wispSlots = [...withWisp].filter((sl) => !had.has(sl)).concat([...loaned()].filter((sl) => !withBlast.has(sl))); showWisps();
      for (const rec of spellLive.values()) if (SK) freeSpell(rec);
      spellLive.clear();
      if (SK) for (const rec of pitchLive.values()) for (const q0 of [...rec.quads, rec.embers, rec.splash, rec.smoke]) SK.quads.free(q0);
      pitchLive.clear(); if (FX) fxClear(SK && SK.crystals);
    }
    if (carryLight && f.hero) {
      const k = Math.max(0, Math.min(1, f.carry ?? 0)), hx = f.hero[0] + 0.35, hz = f.hero[1] + 0.35;
      // (above a model it hangs higher, and a little stronger, so the floor round the hero is as lit: at 2.4 it was a hand
      // over the helmet, and a model's head, facing it, went white)
      // (the owner, 2026-11-10: "at dusk, and perhaps night - the shining light on the characters is too bright - it washes
      // out the center character": at 3.6 a hand over the head, 48 % of the knight's pixels went white at night. Hung higher,
      // its falloff flatter across the party: the ground round them lit as before, a head under it far less)
      const up = FIGURES === 'models' ? CARRY_UP : 2.4, gain = FIGURES === 'models' ? CARRY_GAIN : 1;
      carryLight.set(hx, game.tileMap.getHeight(f.hero[0], f.hero[1]) + up, hz, { color: [1.9, 1.15, 0.42], intensity: (4.5 * gain * k) / (f.ambient?.lamps ?? 1), distance: FIGURES === 'models' ? Math.hypot(6.2, up) : 6 + (up - 2.4), decay: 1.4, flicker: 0 });   // (steady: hung a hand over the figures, a flicker of 0.12 made them pulse while the floor held still, the owner, 2026-11-11: "Player and npc characters flicker in the dungeon not overland"; the torches round the walls flicker for it)   // (a glow round the hero, not a floodlight: 16 washed the figure out)
    }
    // a fire landing (renderer.js blasts: the Firebolt's explosion, a mage's bolt): a hot flash on the room round it, gone
    // in half a second; one of Luminati's spell lights, as the carry light is
    if (blastLight) {
      const b = f.blast;
      const eye = gazeFlare > 0.01 ? pilgrimEye() : null;
      if (b && b.k > 0.01) blastOn(blastLight, b, f.ambient?.lamps);
      else if (eye) blastLight.set(eye.x, eye.y, eye.z, { color: [2.0, 1.05, 0.4], intensity: 12 * gazeFlare / (f.ambient?.lamps ?? 1), distance: 9, decay: 1.4, flicker: 0.1 });   // (the gaze's flare: the eye lights the ground round him as it burns, v1.147)
      else blastLight.off();
    }
    placeSpells(f.spells || [], f.dt || 0, f.ambient?.lamps, !!(f.rings && f.rings.length), f.hazards);
    if (FX) { const l = fxEnd({ ev: f.fxev, bolts: f.bolts, holds: f.holds }, SK && SK.crystals); if (l && spellLight && !spellLit) spellLight.set(l.x, game.tileMap.getHeight(l.x, l.z) + 1.2, l.z, { color: l.color, intensity: 2.6 * l.k / (f.ambient?.lamps ?? 1), distance: 5, decay: 1.5, flicker: 0 }); }   // (a blow's own flash, where no spell holds the light)
    // (Low keeps the blast's own light dark, showWisps: a Firebolt lit nothing on the phone. The spells' light, lit on Low
    // and a fire landing's to borrow while no spell holds it: the same lights a pixel as before)
    if (quality === 'low' && spellLight && !spellLit && f.blast && f.blast.k > 0.01) blastOn(spellLight, f.blast, f.ambient?.lamps);
    for (const g of ringPieces) g.visible = g.userData.ring === (f.ringOn || null);
    if (magmaMats.length) { magmaT += Math.min(0.1, f.dt || 0); for (const m of magmaMats) if (m.userData.u) m.userData.u.value = magmaT; }
    if (wetMats.length) { wetT += Math.min(0.1, f.dt || 0); for (const m of wetMats) if (m.userData.u) m.userData.u.value = wetT; }
    // underground, the lights' flicker held to CALM_FLICKER (the owner, 2026-11-11: "Player and npc characters flicker in
    // the dungeon not overland. Probably due to torch lighting effect"): Luminati's wall torch swings its light ±38 %
    // (flicker 0.45) 2.6 times a second, and a figure by a wall, close to it, took the whole swing while the floor beyond
    // hardly moved. The flames still dance; their light steadies. Each frame, as the pool hands its lights on (LightPool
    // sets a light's flicker from the torch it's given).
    if (inside) for (const h of game.lighting?._pointLights || []) if (h.flicker > CALM_FLICKER) h.flicker = CALM_FLICKER;
    // (G5, the art pass's round 2) a lamp broken where it stands (the Tithe-Reeve's great lamp, `lampOut` on its sprite: the
    // level's light under it put out, the frame it breaks; a light is never removed: that recompiles every lit shader,
    // LightingSystem.addPointLight)
    for (const s of envSprites) { const o = s.userData?.lampOut; if (!o) continue; for (const h of game.lighting?._pointLights || []) if (Math.abs(h.light.position.x - o.x) < 0.3 && Math.abs(h.light.position.z - o.z) < 0.3) h.intensity = 0; }
    // the farm's beasts, in the frame Emberlit chose
    let nb = 0;
    for (const b of f.beasts || []) {
      const sh = envSheet(b.id); if (!sh) continue;
      const s = beastSprite(nb++, sh); s.visible = true;
      standAt(s, b.x, b.z, sh.below, NATIVE_PER_UNIT); s.update(0, camera);
    }
    for (let i = nb; i < beastPool.length; i++) if (beastPool[i]?.visible) beastPool[i].visible = false;
    frameAmbient = f.ambient || null;
    for (let i = abacusLive.length - 1; i >= 0; i--) { const L = abacusLive[i]; let o = L.inst; while (o.parent) o = o.parent; if (o !== game.engine.scene) { if (abacusLive.length > 6) abacusLive.splice(i, 1); continue; } stepAbacus(L, Math.min(0.1, f.dt || 0), f.beads ?? null); }   // (the Tally-House's great frame, G4: only one in the scene steps; a level set aside keeps its own, up to six kept)
    // (G5, the art pass's round 2) the soul-cages: a door swung out and the one held in it gone up, its faint light out, as
    // one of the company opens it (hybrid.js `cages`, the fight's own); out of a fight each stands as last seen, or open once
    // the great lamp is broken (`cagesFree`: the Tithe-Reeve fallen, his souls gone free) and he's not standing again
    for (let i = cageLive.length - 1; i >= 0; i--) {
      const C = cageLive[i]; let o = C.g; while (o.parent) o = o.parent; if (o !== game.engine.scene) { if (cageLive.length > 24) cageLive.splice(i, 1); continue; }
      const q = (f.cages || []).find((c) => Math.abs(c.x - C.x) < 0.8 && Math.abs(c.z - C.z) < 0.8); if (f.cagesFree && !f.shields) C.want = 1; else if (q) C.want = q.open ? 1 : 0;
      const was = C.open, st = Math.min(0.1, f.dt || 0) / 0.55; C.open = C.want > C.open ? Math.min(C.want, C.open + st) : Math.max(C.want, C.open - st);
      if (C.open !== was || !C.set) { C.set = true; const u = C.open, e = 1 - (1 - u) * (1 - u) * (1 - u); C.hinge.rotation.y = -e * 1.95; C.soul.visible = u < 0.98; C.soul.scale.set(1.0 * (1 - u) + 0.01, 1.7 * (1 - u * 0.5), 1); C.soul.position.y = 1.25 + u * 0.9; }   // (the door outward: + swings it in through the cage)
      for (const h of game.lighting?._pointLights || []) if (Math.abs(h.light.position.x - C.x) < 0.3 && Math.abs(h.light.position.z - C.z) < 0.3) { if (C.open > 0.5) { if (h._cageI == null) h._cageI = h.intensity; h.intensity = 0; } else if (h._cageI != null) { h.intensity = h._cageI; h._cageI = null; } }
    }
    if (woodFallTex) woodFallTex.offset.y = (woodFallTex.offset.y + Math.max(0, Math.min(0.1, f.dt || 0)) * 1.1) % 1;   // (the greenwood's falls, running)
    // our art kept standing (env, props) faces the camera: turned each frame as the figures are. Turned once, when it was
    // placed, it kept the camera's angle before the camera was set, and the props read as thin leaning strips
    for (const s of envSprites) s.update?.(0, camera);
    setLight(f.light);
    game.engine.step(Math.max(0, Math.min(0.1, f.dt)), { render: f.draw !== false });   // (draw false: stepped, not drawn: tools/capture/rig.mjs settling)
  },
  /** stand the converter's art again (a chest opened, a shrine used: hybrid.js), the level kept */
  // (its key once all of it stands: a load overtaking it files the level as having none, not as having all)
  sprites(list) { if (game) { const k = envKeyOf(list), id = levelId; curEnvKey = ''; placeEnv(list, envRegion).then(() => { if (id === levelId) curEnvKey = k; }); } },
  /** (phase 2, ?motion=arpg) a figure's weapon hands as world.js handFigure keeps them: { slots: [{ name: 'r' | 'l' }], buf,
   *  n, i, frame } (buf: HAND_N frames a slot of tip x, y, grip x, y in CSS px from its foot point on the screen, and the
   *  tip's depth toward the camera; i the next to be written), or null */
  hands(key) { const f = figs.get(key); return f && f.hand && f.hand.n && f.seen === figSeen ? f.hand : null; },
  /** (for checks) a world point on the screen, CSS px, through this camera */
  project(x, y, z) {
    if (!game) return null;
    const v = new THREE.Vector3(x, y, z).project(game.engine.camera);
    return [((v.x + 1) / 2) * innerWidth, ((1 - v.y) / 2) * innerHeight];
  },
  /** (for checks: docs/level-design-rules.md §5, the browser suite's visibility check) whether each point of Luminati's
   * is hidden from the camera by the world: a ray from the point toward the camera, against what's drawn and could hide
   * someone (houses, walls, trees, rocks, kit pieces, the cards of the world), not the people, the beasts, the ground's
   * rings or the effects. A card's hit near its edges is let through (a card's corners are clear). Returns, for each point,
   * the hiding piece's name, or null where it's in view. @param {[number, number, number][]} pts */
  occluded(pts) {
    if (!game) return pts.map(() => null);
    const cam = game.engine.camera, skip = new Set(), list = [];
    for (const f of figs.values()) skip.add(f.root);
    for (const p of pools.values()) for (const q of p) skip.add(q);
    for (const q of beastPool) if (q) skip.add(q);
    for (const k of Object.keys(groundPools)) for (const m of groundPools[k]) skip.add(m);
    if (FIGS) figSkip((o) => skip.add(o));
    const walk = (o) => {
      if (skip.has(o) || !o.visible) return;
      if (o.parent && o.parent.shadowProxy === o) return;
      const m = o.material, mm = Array.isArray(m) ? m[0] : m;
      if ((o.isMesh || o.isInstancedMesh) && !o.isPoints && mm && mm.colorWrite !== false && mm.depthWrite !== false && !(mm.transparent && mm.opacity < 0.5)) list.push(o);
      for (const c of o.children) walk(c);
    };
    walk(game.engine.scene);
    const ray = OCC_RAY, at = new THREE.Vector3(), to = new THREE.Vector3(), dir = new THREE.Vector3();
    ray.camera = cam;
    return pts.map(([x, y, z]) => {
      at.set(x, y, z);
      if (cam.isOrthographicCamera) { cam.getWorldDirection(dir).multiplyScalar(-1); ray.far = 400; }
      else { cam.getWorldPosition(to); dir.copy(to).sub(at); ray.far = dir.length(); dir.normalize(); }
      ray.set(at.clone().addScaledVector(dir, 0.05), dir);
      for (const h of ray.intersectObjects(list, false)) {
        if (h.object.name === 'Sprite3D.mesh') {   // a card: solid only where its own pixel is (as it's drawn: alphaTest 0.5)
          const a = cardAlpha(h.object.material, h.uv);
          if (a === null ? (h.uv && (h.uv.x < 0.15 || h.uv.x > 0.85 || h.uv.y > 0.92)) : a < 128) continue;   // (unreadable: the old margin)
          return h.object.parent?.name || 'card';
        }
        return h.object.name || h.object.parent?.name || h.object.type;
      }
      return null;
    });
  },
  /** (for checks) the ground's height at a point of Luminati's, as its figures stand on it (a stair's step, a bridge's deck) */
  ground(x, z) { return game?.tileMap ? game.tileMap.getHeight(x, z) : null; },
  get stats() {
    const shown = (k) => groundPools[k].filter((m) => m.visible).length;
    return { ...(FX ? { fx: fxStats() } : {}), bits: [...pools.entries()].filter(([sh]) => sh.name === 'ember-bit').reduce((n, [, p]) => n + p.filter((s) => s.visible).length, 0), water: WATER.mesh && WATER.mesh.visible ? WATER.mesh.count : 0, fig: figGlow, lit: Math.round(figLit * 100) / 100, beasts: beastPool.filter((s) => s?.visible).length, light: light.on ? 1 : 0, lightDepth: light.on && light.keyed && game?.postfx?.depthTexture ? 1 : 0, rings: shown('ring'), hazards: shown('disc'), warns: shown('wrim'), lanes: shown('lane'), pans: panPool.filter((m) => m.visible).length, spells: spellLive.size, dome: SK && SK.domeOf ? 1 : 0, blades: SK ? SK.blades.count - (SK.warmN > 0 ? 2 : 0) : 0, crystals: SK ? SK.crystals.count - (SK.warmN > 0 ? 1 : 0) : 0, frost: SK ? SK.frost.count - (SK.warmN > 0 ? 1 : 0) : 0, spellLight: spellLight && SK ? 1 : 0, focus: shown('focus'), carry: carryLight ? 1 : 0, level: levelId, actors: [...pools.values()].reduce((n, p) => n + p.filter((s) => s.visible).length, 0) + [...figs.values()].filter((q) => q.root.visible).length, models: [...figs.values()].filter((q) => q.root.visible).length, far: [...farSheets].reduce((n, sh) => n + (pools.get(sh) || []).filter((q) => q.visible).length, 0), culled: figCulled, shadowless: [...figs.values()].filter((q) => q.root.visible && !q.sh).length, modelNames: [...new Set([...figs.values()].filter((q) => q.root.visible).map((q) => q.name))], figErr, figFailed: [...templates.values()].filter((t) => t === false).length, pr: game?.engine?.pixelRatio ?? null, dpr: devicePixelRatio || 1, modelMeshes: [...templates.values()].filter(Boolean).map((t) => t.meshes.after).reduce((a, b) => a + b, 0), modelMeshesBefore: [...templates.values()].filter(Boolean).map((t) => t.meshes.before).reduce((a, b) => a + b, 0), figures: FIGURES, atlases: atlases.size, env: envSprites.length, sky: skyShown, city: cityStats, sea: seaStat, ours: envSprites.filter((q) => q.name.startsWith('ember:prop:')).length,
      programs: game?.engine?.renderer?.info?.programs?.length ?? null, waiting: waitingFor() };
  },
};
/**
 * Luminati, ready to draw the game's world into `container` (a full-window element of the game's, under its overlay)
 * @param {{ container: HTMLElement, uiRoot: HTMLElement, assets: string }} o  uiRoot: a hidden element for Luminati's own UI;
 *   assets: the game's assets/ folder (a URL ending in /)
 */
export function createWorld(o) {
  if (container) throw new Error('createWorld: one world a page');
  container = o.container; uiRoot = o.uiRoot; ASSETS = o.assets;
  lang = setLang('en');
  registerCoreStrings();
  fonts = startFonts({ lang, px: artScale({ w: innerWidth, h: innerHeight, dpr: devicePixelRatio || 1 }).px });
  tables = loadContentTables(lang, {});
  api.ready = true;
  return api;
}

// ── a figure on its own: the windows' live preview (docs/character-look-plan.md §5; GDD §6.1 v1.64, creation) ──────
// The same model as in play, built the same way (figure.js, cast.json, the models' versions), in a small canvas with its
// own WebGL context: the actor idling, one of its attacks every few seconds or on a tap, a drag to turn it. It draws
// only while it's shown and there's something to move, and lets go of its context and models when closed. A world
// needn't be up: it reads the same assets/ (the first of createWorld's and this one's `assets` to arrive).
/**
 * @param {HTMLCanvasElement} canvas  @param {{ assets: string, onError?: (e: any) => void, yaw?: number }} o  yaw: the turn it opens at (the gear sheet's back views)
 * @returns {{ show: (actor: string, look?: any, o?: { bare?: boolean, close?: boolean, gear?: any }) => Promise<boolean>, attack: () => void, close: () => void, readonly actor: string }}
 */
export function createPreview(canvas, o) {
  if (!ASSETS) ASSETS = o.assets;
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(3, devicePixelRatio || 1)); renderer.outputColorSpace = THREE.SRGBColorSpace;   // (a small canvas: the phone's own 3x, or the painted face blurs)
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(26, 1, 0.05, 100), turn = new THREE.Group();
  scene.add(turn);
  scene.add(new THREE.HemisphereLight(0xfff0dc, 0x2a2036, 1.35));                    // (the creation stage's dusk: warm from above, violet below)
  const key = new THREE.DirectionalLight(0xffd29a, 2.4); key.position.set(2.2, 4, 3.2); scene.add(key);
  const rim = new THREE.DirectionalLight(0x9db0ff, 1.1); rim.position.set(-3, 2.5, -2.5); scene.add(rim);
  // the camera's framing, eased toward its aim: the whole figure, or (close) head and shoulders while a face is chosen
  const camAt = { y: 0, d: 0, ly: 0 }, camTo = { y: 0, d: 0, ly: 0 }; let close = false, easing = false;
  const aim = (snap) => {
    if (!cur) return; const h = cur.h, t = Math.tan((cam.fov * Math.PI) / 360);
    if (close) { camTo.ly = h * 0.76; camTo.y = h * 0.8; camTo.d = (h * 0.3) / t; }   // (the top half of the figure, in a 0.6 h window: the head fills a third of the canvas)
    else { camTo.ly = h * 0.47; camTo.y = h * 0.62; camTo.d = (h * 0.62) / t; }    // (the figure about four fifths of the canvas's height)
    if (snap) Object.assign(camAt, camTo); easing = true;
  };
  const place = () => { cam.position.set(0, camAt.y, camAt.d); cam.lookAt(0, camAt.ly, 0); };
  let cur = null, name = '', wantN = 0, yaw = o.yaw ?? 0.42, spin = 0, drag = null, raf = 0, dead = false, last = 0, clock = 0, act = null, nextAct = 4;
  // sized to its box in CSS px; never from canvas.width, its buffer already × the pixel ratio: a canvas taken out of the page
  // (the sheet's tabs re-render it away: Gear → Skills) has no box, and sizing it from its buffer tripled it each time, 750
  // → 2250 → 6750 px a side, gigabytes with antialiasing (the owner, 2026-11-17: "the game keeps crashing after i click the
  // skills tab"). Out of the page, or not laid out yet, it's left as it is until it has a box again.
  const size = () => { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); };
  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(size) : null; ro?.observe(canvas); size();
  const clipOf = (k) => cur && cur.def.clips && cur.def.clips[k];
  let cw = -1, ch = -1;
  function frame(now) {
    raf = 0; if (dead || !cur) return;
    if (canvas.clientWidth && canvas.clientHeight && (canvas.clientWidth !== cw || canvas.clientHeight !== ch)) { cw = canvas.clientWidth; ch = canvas.clientHeight; size(); }   // (moved into a box, or made before it was in one: framed to the box it's in)
    const dt = Math.min(0.1, last ? (now - last) / 1000 : 0); last = now; clock += dt;
    if (!drag) { yaw += spin * dt; spin *= Math.max(0, 1 - 3 * dt); }
    turn.rotation.y = yaw;
    if (easing) { const k = 1 - Math.exp(-7 * dt); let far = 0; for (const q of ['y', 'd', 'ly']) { camAt[q] += (camTo[q] - camAt[q]) * k; far = Math.max(far, Math.abs(camTo[q] - camAt[q])); } if (far < 1e-4) { Object.assign(camAt, camTo); easing = false; } place(); }
    if (!act && clock >= nextAct) act = { k: clock % 2 < 1 ? 'attack' : 'attack2', t: 0 };
    const idle = clipOf('idle'), c = cur.fig;
    if (act) {
      const A = clipOf(act.k) || clipOf('attack'), clip = A && c.clips.find((q) => q.name === A.clip);
      act.t += dt;
      if (!clip || act.t >= clip.duration * (A.to || 1)) { act = null; nextAct = clock + 5 + (clock % 3); }
      else poseFigure(c, A.clip, act.t / clip.duration, true);
    }
    if (!act) { const clip = c.clips.find((q) => q.name === (idle ? idle.clip : 'Idle')) || c.clips[0]; poseFigure(c, clip.name, (clock % clip.duration) / clip.duration, true); }
    for (const m of cur.shine) m.emissiveIntensity = m.userData.shine * (0.75 + 0.25 * Math.sin(now * 0.0026));
    renderer.render(scene, cam);
    if (!document.hidden && canvas.isConnected) raf = requestAnimationFrame(frame);
  }
  const wake = () => { if (!raf && !dead && cur) { last = 0; raf = requestAnimationFrame(frame); } };
  document.addEventListener('visibilitychange', wake);
  // a drag turns them; a tap plays an attack
  const down = (e) => { drag = { x: e.clientX, y0: yaw, moved: 0, t: performance.now() }; canvas.setPointerCapture?.(e.pointerId); };
  const move = (e) => { if (!drag) return; const dx = e.clientX - drag.x; drag.moved = Math.max(drag.moved, Math.abs(dx)); const ny = drag.y0 + dx * 0.012; spin = (ny - yaw) * 30; yaw = ny; wake(); };
  const up = () => { if (!drag) return; if (drag.moved < 6) api.attack(); drag = null; wake(); };
  canvas.addEventListener('pointerdown', down); canvas.addEventListener('pointermove', move); canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  const api = {
    get actor() { return name; },
    /** stand this actor: true once it's built (false: no model for it, the caller keeps its still) */
    async show(actor, look = null, o2 = {}) {
      const id = `${actor}#${look ? JSON.stringify(look) : ''}#${o2.bare ? 'bare' : ''}#${o2.gear ? JSON.stringify(o2.gear) : ''}`;
      if (!!o2.close !== close) { close = !!o2.close; aim(false); wake(); }   // (a new framing alone: eased to, nothing rebuilt)
      if (id === name && cur) return true;
      const n = ++wantN; name = id;
      const c = await json(`${ASSETS}models/cast.json`); if (c && !cast) cast = c;
      const def = c && c.actors[actor]; if (!def || dead || n !== wantN) return false;
      try {
        // (bare: the helm or hat off, while a face is being chosen: GDD v1.65)
        const v = withLook(def.v, { appearance: look, gear: o2.gear || null, bare: !!o2.bare });
        if (o2.bare && v.gear) v.gear = { ...v.gear, helm: null };
        const fig = await buildFigure(v, { far: false, load: loadModel, faces: async () => cast.faces });
        if (dead || n !== wantN) return false;
        if (FIGS) { figDress(fig, actor, def.v, { appearance: look }); }
        // matte, as in play (figureFor): KayKit's sheen on a dark skin caught every curve of the face as a pale blotch
        fig.root.traverse((q) => { if (q.isMesh && q.material && q.material.isMeshStandardMaterial) { q.material.metalness = 0; q.material.roughness = Math.max(q.material.roughness ?? 1, 0.92); } });
        poseFigure(fig, 'Idle', 0, true);
        const box = new THREE.Box3(); fig.root.updateMatrixWorld(true); fig.root.traverse((q) => { if (q.isMesh && q.visible) box.expandByObject(q); });
        if (FIGS) { figArms(fig.root, def.v); figStudio(fig); }
        const L = fig.look || { w: 1, h: 1 }, h0 = box.max.y - box.min.y, cx = (box.min.x + box.max.x) / 2, cz = (box.min.z + box.max.z) / 2;
        const pin = new THREE.Group(); pin.add(fig.root); fig.root.position.set(-cx, -box.min.y, -cz); pin.scale.set(L.w, L.h, L.w);   // (a build's girth, a height's stature: framed for the average, so a tall one stands taller)
        const h = h0 * 1.06;
        if (cur) turn.remove(cur.pin);
        const shine = []; fig.root.traverse((q) => { if (q.isMesh && q.material && q.material.userData && q.material.userData.shine) shine.push(q.material); });
        const first = !cur; turn.add(pin); cur = { fig, def, pin, shine, h };
        aim(first); place();
        clock = 0; act = null; nextAct = 3; wake();
        return true;
      } catch (e) { o.onError?.(e); return false; }
    },
    attack() { if (cur && !act) { act = { k: 'attack', t: 0 }; wake(); } },
    close() {
      dead = true; if (raf) cancelAnimationFrame(raf); raf = 0; ro?.disconnect(); document.removeEventListener('visibilitychange', wake);
      canvas.removeEventListener('pointerdown', down); canvas.removeEventListener('pointermove', move); canvas.removeEventListener('pointerup', up); canvas.removeEventListener('pointercancel', up);
      if (cur) turn.remove(cur.pin); cur = null; renderer.dispose(); renderer.forceContextLoss();
    },
  };
  // (nothing of the figure is disposed: its geometry, textures and materials may be the world's too, the models shared;
  // the context going takes this canvas's copies of them with it)
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (!dead) o.onError?.(new Error('preview: the WebGL context was lost')); });   // (close() lets it go on purpose: no error then)
  return api;
}

// ── a member's portrait (the party cards, the sheet's tabs: GDD v1.65, the owner: "do the party card portraits next"):
// their own face, as the bake renders <actor>.face.png (tools/actor-lab/lab.js renderPortrait: the same three lights, the
// three-quarter turn, the frame fixed to the head bone, supersampled and area-averaged, a light grade, the 1 px ink line),
// from the same build as their figure in play: their look and what they wear on head and body. One small offscreen
// renderer for every portrait, made at the first and kept (a portrait is drawn again only when the look changes).
const PORT_W = 96, PORT_H = 112, PORT_SS = 3, PORT_INK = [8, 5, 14];
let portR = null;
// (its own WebGL context, a third beside the world's and a window's live figure: on a phone each holds its own copy of
// every model and picture it drew. Let go a few seconds after the last portrait, so it holds nothing while you play;
// the owner, 2026-11-17: "the game will crash and relaunch ... when in a map transition and im looking at inventory")
let portTimer = 0;
function portIdle() { clearTimeout(portTimer); portTimer = setTimeout(() => { if (!portR) return; portR.dispose(); portR.forceContextLoss(); portR = null; }, 4000); }
/** @param {string} actor @param {any} look { appearance, gear } @param {{ assets?: string }} [o] @returns {Promise<HTMLCanvasElement|null>} */
export async function renderPortrait(actor, look = null, o = {}) {
  if (!ASSETS && o.assets) ASSETS = o.assets;
  const c = await json(`${ASSETS}models/cast.json`); if (c && !cast) cast = c;
  const def = c && c.actors[actor]; if (!def) return null;
  const fig = await buildFigure(withLook(def.v, look), { far: false, load: loadModel, faces: async () => cast.faces });
  if (FIGS) figDress(fig, actor, def.v, look);
  fig.root.traverse((q) => { if (q.isMesh && q.material && q.material.isMeshStandardMaterial) { q.material = q.material.clone(); q.material.metalness = 0; q.material.roughness = Math.max(q.material.roughness ?? 1, 0.92); } });
  poseFigure(fig, 'Idle', 0, true);
  if (FIGS) figStudio(fig);
  const L = fig.look; if (L) fig.root.scale.set(L.w, L.h, L.w);
  fig.root.rotation.y = THREE.MathUtils.degToRad(22); fig.root.updateMatrixWorld(true);
  const head = findNode(fig.root, 'head'); if (!head) return null;
  const top = head.localToWorld(new THREE.Vector3(0, 1.08, 0)), chin = head.localToWorld(new THREE.Vector3(0, 0, 0.1));
  // (the final pass, art critic pass 4 #5: a tall hat was cropped at the portrait's top: what the head carries, its hat or
  // helm's crest, is framed in too, up to most of a head's height again over it, the face a little smaller for it)
  const hb = new THREE.Box3(); head.traverse((q) => { let on = true; for (let o = q; o && on; o = o.parent) on = o.visible; if (q.isMesh && on && /Hat/.test(q.name)) hb.expandByObject(q); });   // (a hat alone: a helm's or a hood's top sits on the head, and the hair's bounds ran wide)
  const hh = top.y - chin.y, extra = hb.isEmpty() ? 0 : Math.max(0, Math.min(hh * 0.9, hb.max.y - top.y)), span = hh / 0.6 + extra * 0.9, cy = top.y + extra + hh * 0.1 - span / 2, cx = (top.x + chin.x) / 2, pitch = THREE.MathUtils.degToRad(8);
  const cam = new THREE.OrthographicCamera(-(span * PORT_W / PORT_H) / 2, (span * PORT_W / PORT_H) / 2, span / 2, -span / 2, 0.1, 100);
  cam.position.set(cx, cy + 20 * Math.sin(pitch), 20 * Math.cos(pitch)); cam.lookAt(cx, cy, 0); cam.updateMatrixWorld(true);
  const s = new THREE.Scene(); s.add(fig.root);
  s.add(new THREE.HemisphereLight(0xb8a8d8, 0x2a2030, 1.25));
  const key = new THREE.DirectionalLight(0xffd4a8, 2.3); key.position.set(-1.6, 1.8, 2.4); s.add(key);
  const fill = new THREE.DirectionalLight(0x8fa4ff, 0.55); fill.position.set(2.2, 0.4, 1.2); s.add(fill);
  const rim = new THREE.DirectionalLight(0xc0a0ff, 1.6); rim.position.set(1.5, 2.2, -2.6); s.add(rim);
  if (!portR) { portR = new THREE.WebGLRenderer({ alpha: true, antialias: false, preserveDrawingBuffer: true }); portR.outputColorSpace = THREE.SRGBColorSpace; portR.toneMapping = THREE.ACESFilmicToneMapping; portR.toneMappingExposure = 1; }
  const BW = PORT_W * PORT_SS, BH = PORT_H * PORT_SS; portR.setPixelRatio(1); portR.setSize(BW, BH, false); portR.setClearColor(0, 0);
  portR.render(s, cam); portIdle();
  const big = document.createElement('canvas'); big.width = BW; big.height = BH; const bx = big.getContext('2d', { willReadFrequently: true }); bx.drawImage(portR.domElement, 0, 0);
  const b = bx.getImageData(0, 0, BW, BH).data, d = new Uint8ClampedArray(PORT_W * PORT_H * 4), SS = PORT_SS;
  for (let y = 0; y < PORT_H; y++) for (let x = 0; x < PORT_W; x++) {
    let n = 0, r = 0, g = 0, bl = 0;
    for (let sy = 0; sy < SS; sy++) for (let sx = 0; sx < SS; sx++) { const i = ((y * SS + sy) * BW + x * SS + sx) * 4; if (b[i + 3] < 128) continue; n++; r += b[i] * b[i]; g += b[i + 1] * b[i + 1]; bl += b[i + 2] * b[i + 2]; }
    if (n * 2 < SS * SS) continue;
    const j = (y * PORT_W + x) * 4; d[j] = Math.sqrt(r / n); d[j + 1] = Math.sqrt(g / n); d[j + 2] = Math.sqrt(bl / n); d[j + 3] = 255;
  }
  for (let i = 0; i < d.length; i += 4) { if (!d[i + 3]) continue;   // (the bake's grade for a portrait: a little desaturated, a gentle contrast)
    const r = d[i], g = d[i + 1], bl = d[i + 2], Lm = 0.3 * r + 0.59 * g + 0.11 * bl, k = (v) => Math.max(0, Math.min(255, 128 + (v - 128) * 1.08));
    d[i] = k(r + (Lm - r) * 0.14) * 0.9; d[i + 1] = k(g + (Lm - g) * 0.14) * 0.91; d[i + 2] = k(bl + (Lm - bl) * 0.14) * 0.98; }
  const ink = new Uint8ClampedArray(d), solid = (x, y) => x >= 0 && y >= 0 && x < PORT_W && y < PORT_H && d[(y * PORT_W + x) * 4 + 3] > 0;
  for (let y = 0; y < PORT_H; y++) for (let x = 0; x < PORT_W; x++) { const i = (y * PORT_W + x) * 4;
    if (!d[i + 3] && y < PORT_H - 1 && (solid(x + 1, y) || solid(x - 1, y) || solid(x, y + 1) || solid(x, y - 1))) { ink[i] = PORT_INK[0]; ink[i + 1] = PORT_INK[1]; ink[i + 2] = PORT_INK[2]; ink[i + 3] = 255; } }
  const cv = document.createElement('canvas'); cv.width = PORT_W; cv.height = PORT_H; cv.getContext('2d').putImageData(new ImageData(ink, PORT_W, PORT_H), 0, 0);
  return cv;
}
