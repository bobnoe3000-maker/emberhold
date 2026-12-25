// deep.js — the Deep (part `deep` of the AAA look, a PROTOTYPE: docs/aaa-look-proposal.md) stood in the world: deepgeo.js's
// arrays as a mesh or two, one material of its own. world.js placeEnv calls buildDeep for a floor's `deep` entry
// (src/render3d/deepland.js, convert.js dungeon), as it builds any other of our pieces, and it goes with the level.
//
//   · no light, no shadow, no pass: its light is baked a corner at a time, its colour one read of one texture (the floor's own
//     stones and grounds, each a layer, the relief of each lit once as it's made). It's drawn after everything solid, so
//     it shades only what the rooms leave of the screen, which is the black it replaces.
//   · Quality high: a slow bank of mist in its depths (its water and what a forge runs with drift on both). Low: no mist, and fewer small pieces.
import * as THREE from 'three';
import { globalUniforms } from '../../src/engine/render/GlobalUniforms.js';
import { deepMesh, KINDS, WATER_TEX } from './deepgeo.js';
import { paint } from './deeptex.js';
import { look } from './flags.js';

export const DEEP = look('deep');
let low = false;
/** @param {string} q the menu's Quality */
export function deepQuality(q) { low = q === 'low'; if (mat) mat.uniforms.tLay.value = null; }

/** look-dev (world.js settings({ deep })): `gain` its light ×, `mist` 0 none; `mask` 1: a flat hot magenta, for measuring its share of a frame */
const tune = { gain: 1, mist: 1, mask: 0 };
export function deepTune(o) { Object.assign(tune, o); if (mat) mat.uniforms.tLay.value = null; for (const m of shown) m.material = tune.mask ? (maskMat ||= new THREE.MeshBasicMaterial({ color: new THREE.Color(0.6, 0, 0.6), fog: false })) : mat; }
const shown = new Set(); let maskMat = null;

let mat = /** @type {any} */ (null), noiseTex = null;
/** a soft tiling noise, two sizes of it (the mist) */
function mistTex() {
  if (noiseTex) return noiseTex;
  const N = 64, d = new Uint8Array(N * N), r = (x, y, n) => { const a = ((x % n) + n) % n, b = ((y % n) + n) % n; let h = Math.imul(a + 17 * n, 0x165667b1) ^ Math.imul(b + 5, 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0x2c1b3c6d); return ((h ^ (h >>> 15)) >>> 0) / 4294967296; };
  const v = (x, y, n) => { const u = (x / N) * n, w = (y / N) * n, x0 = Math.floor(u), y0 = Math.floor(w), s = (t) => t * t * (3 - 2 * t), a = s(u - x0), b = s(w - y0); return (r(x0, y0, n) * (1 - a) + r(x0 + 1, y0, n) * a) * (1 - b) + (r(x0, y0 + 1, n) * (1 - a) + r(x0 + 1, y0 + 1, n) * a) * b; };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) d[y * N + x] = Math.round(255 * (0.55 * v(x, y, 4) + 0.3 * v(x, y, 8) + 0.15 * v(x, y, 16)));
  noiseTex = new THREE.DataTexture(d, N, N, THREE.RedFormat); noiseTex.wrapS = noiseTex.wrapT = THREE.RepeatWrapping; noiseTex.minFilter = noiseTex.magFilter = THREE.LinearFilter; noiseTex.needsUpdate = true;
  return noiseTex;
}
/** the one material, kept for good (its program with it): each floor's own textures and colours laid in as it's drawn */
function material() {
  return (mat ||= new THREE.ShaderMaterial({ name: 'EmberDeep', fog: false, lights: false, glslVersion: THREE.GLSL3,
    uniforms: { tLay: { value: null }, tMist: { value: mistTex() }, uUnits: { value: 1 / 12 }, uBack: { value: new THREE.Color() }, uHue: { value: new THREE.Color() }, uMist: { value: new THREE.Color() }, uMistK: { value: low ? 0 : 1 }, uGlow: { value: 1 }, uGain: { value: 1 }, uTime: globalUniforms.uTime },
    vertexShader: `in vec4 aCol; in vec4 aFx; out vec3 vUvL; out vec4 vCol; out vec3 vFog; out vec3 vW;
      uniform float uUnits, uTime;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz;
        vUvL = vec3(uv * uUnits + aFx.z * vec2(0.004, 0.0025) * uTime, floor(aFx.x * 255.0 + 0.5));
        vCol = vec4(aCol.rgb * aCol.rgb, aCol.a); vFog = vec3(aFx.y, aCol.a, aFx.w);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: `precision highp sampler2DArray;
      in vec3 vUvL; in vec4 vCol; in vec3 vFog; in vec3 vW; out vec4 o;
      uniform sampler2DArray tLay; uniform sampler2D tMist; uniform vec3 uBack, uHue, uMist; uniform float uMistK, uGlow, uGain, uTime;
      void main() {
        vec4 t = texture(tLay, vUvL); vec3 alb = t.rgb * t.rgb;
        vec3 c = mix(alb * vCol.rgb * uGain, uHue, vFog.x);
        if (uMistK > 0.0) {
          vec2 q = vW.xz + vec2(0.35, -0.35) * vW.y;
          float n = texture(tMist, q * 0.043 + uTime * vec2(0.0035, 0.0012)).r * 0.6 + texture(tMist, q * 0.019 - uTime * vec2(0.0016, 0.0021)).r * 0.4;
          c = mix(c, uMist, uMistK * smoothstep(0.36, 0.72, n) * (1.0 - smoothstep(-4.2, 0.2, vW.y)) * 0.75);
        }
        c += alb * (1.0 - t.a) * uGlow * vFog.z * 3.0;
        o = vec4(mix(c, uBack, vFog.y), 1.0);
      }` }));
}

const RELIEF = 0.55, CALM = 0.42;
/** a floor's textures as one: each tiled to the same square, its relief lit from the key's side as it's laid in, its
 *  colours drawn in toward their own middle (CALM: the same stone as the room's, quieter), what glows in it kept in alpha @param {any} lib Luminati's texture library @param {string[]} names */
function layers(lib, names) {
  const gcd = (a, b) => (b ? gcd(b, a % b) : a), px = names.map((n) => (paint(n, 192) ? null : lib.meta(n).px)), own = px.some((p) => !p), N = own ? 192 : Math.min(192, px.flat().reduce((a, b) => (a * b) / gcd(a, b), 16)), data = new Uint8Array(N * N * 4 * names.length);
  names.forEach((name, k) => {
    const out = data.subarray(k * N * N * 4, (k + 1) * N * N * 4);
    if (!px[k]) { out.set(/** @type {Uint8Array} */ (paint(name, N))); return; }
    const p = lib.pixels(name), [w, h] = px[k], src = p.color.toCanvas().getContext('2d').getImageData(0, 0, w, h).data, em = p.emissive ? p.emissive.toCanvas().getContext('2d').getImageData(0, 0, w, h).data : null, hf = p.height, mean = [0, 0, 0], rx = Math.max(1, Math.round(N / w)), ry = Math.max(1, Math.round(N / h)); let nm = 0;   // (a stone whose square doesn't go into N whole times is drawn a little over or under size, never cut: no seam)
    for (let i = 0; i < src.length; i += 4) if (src[i + 3] > 128) { nm++; for (let q = 0; q < 3; q++) mean[q] += src[i + q]; } for (let q = 0; q < 3; q++) mean[q] /= Math.max(1, nm);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const sx = Math.floor((x * rx * w) / N) % w, sy = Math.floor((y * ry * h) / N) % h, s = (sy * w + sx) * 4, d = (y * N + x) * 4;
      let e = 1; if (hf) { const g = hf[sy * w + sx] - hf[((sy + h - 1) % h) * w + ((sx + w - 1) % w)]; e = Math.max(0.45, Math.min(1.7, 1 + RELIEF * g)); }
      const a = src[s + 3] / 255, lit = em ? (em[s] + em[s + 1] + em[s + 2]) / 765 : 0, k = CALM * (1 - lit);
      for (let q = 0; q < 3; q++) out[d + q] = Math.min(255, Math.round((mix(src[s + q], mean[q], k) * a + mean[q] * 0.4 * (1 - a)) * Math.sqrt(e)));
      out[d + 3] = Math.round(255 * (1 - lit));
    }
  });
  const t = new THREE.DataArrayTexture(data, N, N, names.length); t.format = THREE.RGBAFormat; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.NearestFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true;
  return { tex: t, units: 16 / N };
}
const mix = (a, b, u) => a + (b - a) * u;
/** a floor's Deep kept through a placing-again (hybrid.js places every piece again when a chest is opened): its geometry and
 *  its texture, on the card as they were. What nobody asks for again goes a moment later (deepIdle, once a frame) */
const built = new WeakMap(), idle = /** @type {Map<any, number>} */ (new Map()), stat = { tris: 0, ms: 0, kind: '', dropped: 0, meshes: 0, layers: 0, built: 0 };
/** @param {any} key @param {() => any} make a group, its `userData.free` what lets it go for good */
export function keep(key, make) {
  let g = built.get(key); if (g && g.userData.low === low && idle.has(g)) { idle.delete(g); return g; }
  g = make(); g.userData.low = low; g.userData.dispose = () => idle.set(g, 90); built.set(key, g); return g;
}
export function deepIdle() { if (idle.size) for (const [g, n] of idle) if (n > 0) idle.set(g, n - 1); else { idle.delete(g); g.userData.gone = true; g.userData.free(); } }
/** @param {any} game @param {import('./deepgeo.js').DeepIn} D @returns {THREE.Group} */
export const buildDeep = (game, D) => keep(D, () => make(game, D));
function make(game, D) {
  const t0 = performance.now(), K = KINDS[D.kind], g = new THREE.Group(); g.name = 'ember:deep'; g.userData.free = () => {};
  // (scenery: if it ever fails, the floor goes without it, not without its chests and lamps after it)
  let G; try { G = deepMesh(D, { low }); } catch (err) { console.warn('[luminati] the Deep:', err); return g; }
  const L = layers(game.world.factory.textures, G.tex), m = material(), back = new THREE.Color(D.back), geo = [];
  const attrs = { position: new THREE.BufferAttribute(G.pos, 3), uv: new THREE.BufferAttribute(G.uv, 2), aCol: new THREE.BufferAttribute(G.col, 4, true), aFx: new THREE.BufferAttribute(G.fx, 4, true) };
  for (const part of split(G)) {
    const q = new THREE.BufferGeometry();
    for (const k in attrs) q.setAttribute(k, attrs[k]);
    q.setIndex(new THREE.BufferAttribute(part.idx, 1)); q.boundingSphere = part.sphere; geo.push(q);
    const o = new THREE.Mesh(q, m); o.name = 'ember:deep'; o.renderOrder = 6; o.matrixAutoUpdate = false; o.castShadow = o.receiveShadow = false;
    o.onBeforeRender = () => {
      const u = m.uniforms; if (u.tLay.value === L.tex && u.uMistK.value === (low ? 0 : tune.mist)) return;
      u.tLay.value = L.tex; u.uUnits.value = L.units; u.uBack.value.copy(back); u.uHue.value.setRGB(K.hue[0], K.hue[1], K.hue[2]); u.uMist.value.setRGB(K.mist[0], K.mist[1], K.mist[2]); u.uMistK.value = low ? 0 : tune.mist; u.uGlow.value = K.glow ?? 1; u.uGain.value = (K.gain ?? 0.7) * tune.gain; m.uniformsNeedUpdate = true;
    };
    g.add(o); shown.add(o); if (tune.mask) o.material = maskMat;
  }
  g.userData.free = () => { for (const o of g.children) shown.delete(o); for (const q of geo) q.dispose(); L.tex.dispose(); if (m.uniforms.tLay.value === L.tex) m.uniforms.tLay.value = null; };
  Object.assign(stat, { tris: G.tris, ms: Math.round(performance.now() - t0), kind: D.kind, dropped: G.dropped, meshes: geo.length, layers: G.tex.length, built: stat.built + 1 });
  return g;
}
/** a big floor's faces parted by where they stand on the screen's own axes, so what's far off isn't drawn: the frame is a
 *  dozen units wide and fifty deep */
function split(G) {
  const parts = new Map(), S = Math.SQRT1_2, big = G.tris > 20000;   // (most floors: one draw)
  for (let t = 0; t < G.idx.length; t += 3) {
    const v = G.idx[t] * 3, x = G.pos[v], z = G.pos[v + 2], k = big ? `${Math.floor(((x - z) * S) / 30)},${Math.floor(((x + z) * S) / 60)}` : '';
    let p = parts.get(k); if (!p) parts.set(k, (p = { idx: [], box: new THREE.Box3() })); p.idx.push(G.idx[t], G.idx[t + 1], G.idx[t + 2]);
    for (let q = 0; q < 3; q++) { const w = G.idx[t + q] * 3; p.box.expandByPoint(_v.set(G.pos[w], G.pos[w + 1], G.pos[w + 2])); }
  }
  return [...parts.values()].map((p) => ({ idx: new Uint32Array(p.idx), sphere: p.box.getBoundingSphere(new THREE.Sphere()) }));
}
const _v = new THREE.Vector3();
/** the drowned fleet's sea (world.js 'fleetsea', a plane laid flat, w × d units) in the Deep's own black water, over the plain
 *  sheet it was: one draw as before @param {any} mesh @param {number} w @param {number} d */
export function seaOf(mesh, w, d) {
  const N = 192, t = new THREE.DataTexture(/** @type {any} */ (paint(WATER_TEX, N)), N, N, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.NearestFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true;
  t.repeat.set(w / 12, -d / 12); const m = mesh.material = new THREE.MeshStandardMaterial({ color: new THREE.Color(0.24, 0.32, 0.42), map: t, roughness: 1, metalness: 0 });
  mesh.onBeforeRender = () => { const s = globalUniforms.uTime.value; t.offset.set((s * 0.004) % 1, (-s * 0.0025) % 1); };
  return [m, t];
}
/** (for checks) */
export const deepStats = () => ({ ...stat });
