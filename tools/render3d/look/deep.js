// deep.js — the Deep (part `deep` of the AAA look, a PROTOTYPE: docs/aaa-look-proposal.md) stood in the world: deepgeo.js's
// arrays as a mesh or two, one material of its own. world.js placeEnv calls buildDeep for a floor's `deep` entry
// (src/render3d/deepland.js, convert.js dungeon), as it builds any other of our pieces, and it goes with the level.
//
//   · no light, no shadow, no pass: its light is baked a corner at a time, its colour one read of one texture (the floor's own
//     stones and grounds, each a layer, the relief of each lit once as it's made). It's drawn after everything solid, so
//     it shades only what the rooms leave of the screen, which is the black it replaces.
//   · Quality high: a slow bank of mist in its depths, and its water's slow drift. Low: neither, and fewer small pieces.
import * as THREE from 'three';
import { globalUniforms } from '../../src/engine/render/GlobalUniforms.js';
import { deepMesh, noise, KINDS, WATER_TEX, LAVA_TEX } from './deepgeo.js';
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
    vertexShader: `in vec4 aCol; in vec4 aFx; out vec3 vUvL; out vec4 vCol; out vec2 vFog; out vec3 vW;
      uniform float uUnits, uTime;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz;
        vUvL = vec3(uv * uUnits + (aFx.z > 0.5 ? vec2(0.004, 0.0025) * uTime : vec2(0.0)), floor(aFx.x * 255.0 + 0.5));
        vCol = vec4(aCol.rgb * aCol.rgb, aCol.a); vFog = vec2(aFx.y, aCol.a);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: `precision highp sampler2DArray;
      in vec3 vUvL; in vec4 vCol; in vec2 vFog; in vec3 vW; out vec4 o;
      uniform sampler2DArray tLay; uniform sampler2D tMist; uniform vec3 uBack, uHue, uMist; uniform float uMistK, uGlow, uGain, uTime;
      void main() {
        vec4 t = texture(tLay, vUvL); vec3 alb = t.rgb * t.rgb;
        vec3 c = mix(alb * vCol.rgb * uGain, uHue, vFog.x);
        if (uMistK > 0.0) {
          vec2 q = vW.xz + vec2(0.35, -0.35) * vW.y;
          float n = texture(tMist, q * 0.043 + uTime * vec2(0.0035, 0.0012)).r * 0.6 + texture(tMist, q * 0.019 - uTime * vec2(0.0016, 0.0021)).r * 0.4;
          c = mix(c, uMist, uMistK * smoothstep(0.36, 0.72, n) * (1.0 - smoothstep(-4.2, 0.2, vW.y)) * 0.75);
        }
        c += alb * (1.0 - t.a) * uGlow;
        o = vec4(mix(c, uBack, vFog.y), 1.0);
      }` }));
}

const RELIEF = 0.55, CALM = 0.42;
/** a floor's textures as one: each tiled to the same square, its relief lit from the key's side as it's laid in, its
 *  colours drawn in toward their own middle (CALM: the same stone as the room's, quieter), what glows in it kept in alpha @param {any} lib Luminati's texture library @param {string[]} names */
function layers(lib, names) {
  const gcd = (a, b) => (b ? gcd(b, a % b) : a), px = names.map((n) => (n === WATER_TEX || n === LAVA_TEX ? [64, 64] : lib.meta(n).px)), N = Math.min(192, px.flat().reduce((a, b) => (a * b) / gcd(a, b), 16)), data = new Uint8Array(N * N * 4 * names.length);
  names.forEach((name, k) => {
    const out = data.subarray(k * N * N * 4, (k + 1) * N * N * 4);
    if (name === WATER_TEX) { waterPx(out, N); return; }
    if (name === LAVA_TEX) { lavaPx(out, N); return; }
    const p = lib.pixels(name), [w, h] = px[k], src = p.color.toCanvas().getContext('2d').getImageData(0, 0, w, h).data, em = p.emissive ? p.emissive.toCanvas().getContext('2d').getImageData(0, 0, w, h).data : null, hf = p.height, mean = [0, 0, 0]; let nm = 0;
    for (let i = 0; i < src.length; i += 4) if (src[i + 3] > 128) { nm++; for (let q = 0; q < 3; q++) mean[q] += src[i + q]; } for (let q = 0; q < 3; q++) mean[q] /= Math.max(1, nm);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const sx = x % w, sy = y % h, s = (sy * w + sx) * 4, d = (y * N + x) * 4;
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
/** black water: long soft lights along the screen's level on nearly nothing */
function waterPx(out, N) {
  const T = Math.PI * 2;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N, v = y / N, a = u - v, b = u + v;   // (a: across the screen, b: down it)
    const n = Math.sin(T * (6 * b + 0.35 * Math.sin(T * 2 * a) + 0.2 * Math.sin(T * (5 * a + 2 * b)))) * 0.5 + Math.sin(T * (13 * b + 0.5 * Math.sin(T * (3 * a + 1 * b)))) * 0.3 + Math.sin(T * (23 * b + 0.6 * Math.sin(T * 7 * a))) * 0.2;
    const l = 74 + 150 * Math.max(0, n - 0.35) ** 1.2 + 26 * n, d = (y * N + x) * 4; out[d] = l * 0.86; out[d + 1] = l * 0.98; out[d + 2] = l * 1.06; out[d + 3] = 255;
  }
}
/** what runs under a forge: a crust in plates, dull red where it's thin, bright only along the seams between them */
function lavaPx(out, N) {
  const T = (x, y, s, c) => { const u = x / N, v = y / N, a = noise(x, y, s, c), b = noise(x - N, y, s, c), d = noise(x, y - N, s, c), e = noise(x - N, y - N, s, c); return mix(mix(a, b, u), mix(d, e, u), v); };   // (blended over its own edges: it tiles)
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const s = N / 64, w = 9 * s * (T(x, y, 3, 14 * s) - 0.5), r = Math.abs(T(x + w, y - w, 5, 11 * s) - 0.5) * 2, k = Math.max(0, 1 - r * 3.4), q = T(x, y, 9, 5 * s), hot = Math.min(1, 0.16 + 0.35 * Math.max(0, q - 0.4) + k * k), d = (y * N + x) * 4;
    out[d] = 60 + 190 * hot; out[d + 1] = 26 + 120 * hot * hot; out[d + 2] = 18 + 34 * hot ** 4; out[d + 3] = Math.round(255 * (1 - hot * 0.9));
  }
}

/** built once a floor, whatever sprites are placed again over it (a chest opened): by the entry convert.js made */
const built = new WeakMap(), stat = { tris: 0, ms: 0, kind: '', dropped: 0, meshes: 0 };
/** @param {any} game @param {import('./deepgeo.js').DeepIn} D @returns {THREE.Group} */
export function buildDeep(game, D) {
  const t0 = performance.now(), K = KINDS[D.kind], g = new THREE.Group(); g.name = 'ember:deep';
  // (scenery: if it ever fails, the floor goes without it, not without its chests and lamps after it)
  let G = built.get(D); if (!G || G.low !== low) { try { G = { low, ...deepMesh(D, { low }) }; } catch (err) { console.warn('[luminati] the Deep:', err); return g; } built.set(D, G); }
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
  g.userData.dispose = () => { for (const o of g.children) shown.delete(o); for (const q of geo) q.dispose(); L.tex.dispose(); if (m.uniforms.tLay.value === L.tex) m.uniforms.tLay.value = null; };
  Object.assign(stat, { tris: G.tris, ms: Math.round(performance.now() - t0), kind: D.kind, dropped: G.dropped, meshes: geo.length, layers: G.tex.length });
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
/** (for checks) */
export const deepStats = () => ({ ...stat });
