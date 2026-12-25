// figures.js — the AAA look's people (part `figures`, a PROTOTYPE: docs/aaa-look-proposal.md; the sums in figbake.js).
// world.js calls it at a template's build (figDress, figTemplate), a copy's making (figMake, figPaint), and each frame
// (figFrame, figLight a figure, figRing, figFlush). Off, FIGS is false and none of it runs.
//
//   · one material: what each vertex is (steel, leather, skin, bone, cloth: figbake.js), its ridges and creases, baked as
//     four bytes a vertex; steel is painted as a smith's (a dark body, a broken light across its upper left with a small
//     hot core, the floor's glow up its far side, its worn edges bright), cloth and skin wrap softly, bone stays matte, a
//     restrained edge light falls on the side the key and the nearest fire are on;
//   · value: each figure's fill is worked out from the ground it stands on, so the hero stands a step over it at every
//     hour and is never white; a great thing (figbake.js bulkOf) hardly over it, and it counts as the world: who fights
//     behind it shows through it; underground the hero is never dimmer than he was before the look. The sun's share is asked of the shadow map at his chest, a vertex at a time;
//   · one instanced draw for everything at everybody's feet: a contact shadow that follows both soles (a multiply: it
//     darkens the floor, it has no colour) and, in a fight, the side's ring;
//   · the shadow map's bodies: each figure's parts merged into one mesh on its bones, so a figure is one draw there where
//     it was five to fourteen; the same mesh, where a wall hides the hero or a foe in his fight, shows him through it;
//   · roles (figbake.js ROLES): the hero, his party, townsfolk, foes, elites, bosses.
// Quality low: no light from the nearest fire, no far side's shade.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { look } from './flags.js';
import { lightExposure, lightShade, LIGHT } from './light.js';
import { partAt } from './light-table.js';
import { looksOf, topAlb } from './albedo.js';
import { swatchOf, kitOf, lumOf, bendOf, fineOf, ridge, crease, KIND, waistOf, taperAt, ROLES, lightFor, seen, unseen, stepOver, bulkOf, bulkStep, leastOf } from './figbake.js';

export const FIGS = look('figures');
/** the waist taken in and the weapons a size up, their own switch (the owner's to say yes to): ?taper=0 without */
export const FIG_TAPER = FIGS && !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('taper') === '0');
/** look-dev's hand on it (world.js settings({ fig })) */
const tune = /** @type {any} */ ({ step: 1, rim: 1, cap: 1, metal: 1, blob: 1, ring: 1, see: 1 });
export const figTune = (/** @type {any} */ o) => Object.assign(tune, o);
let low = false;

// ── a template: what it's made of, its waist, its one body ──────────────────────────────────────────────────────────
const pics = new WeakMap();
/** a palette's pixels, 16 a swatch */
function pixelsOf(img) {
  let p = pics.get(img); if (p) return p;
  const c = document.createElement('canvas'); c.width = 128; c.height = 64; const g = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d', { willReadFrequently: true })); g.imageSmoothingEnabled = false; g.drawImage(img, 0, 0, 128, 64);
  p = g.getImageData(0, 0, 128, 64).data; pics.set(img, p); return p;
}
const shown = (o, root) => { for (let q = o; q; q = q.parent) { if (!q.visible) return false; if (q === root) break; } return true; };
const _v = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _m = new THREE.Matrix4(), _c = new THREE.Color();
/** the creatures' hides that take a wet or a hard shine; the rest are fur, cloth, dream-stuff */
const HIDE = /beetle|toad|gulper|furnace|golem|lamp|vessel/;

/** write aFig on every part (figure.js compact keeps it), and the torso and weapons resized; before the figure is fitted
 * @param {any} c figure.js build's @param {string} name the actor @param {any} v its variant @param {any} [lk] a member's own look
 * @returns {{ alb: number, dye: number }} its mean albedo, and how strongly it's dyed, 0..1 */
export function figDress(c, name, v, lk) {
  if (FIG_TAPER) taper(c.root, waistOf(name, v, lk));
  let area = 0, sum = 0, dye = 0; const kit = kitOf(v.model || '');
  c.root.traverse((o) => {
    if (!o.isMesh || !o.geometry?.attributes.position) return;
    const src = o.geometry, P = src.attributes.position, n = P.count, on = shown(o, c.root), face = !!o.userData.face, m = Array.isArray(o.material) ? o.material[0] : o.material;
    if (!src.attributes.normal) src.computeVertexNormals();
    const pa = flat(P, 3), nf = flat(src.attributes.normal, 3), na = face ? whole(nf, pa, src.index ? src.index.array : null) : nf, bend = bendOf(pa, na, src.index ? src.index.array : null), fine = fineOf(pa, src.index ? src.index.array : null), out = new Uint8Array(n * 4), L = new Float32Array(n), X = new Float32Array(n);
    const map = m.map && m.map.image, px = map ? pixelsOf(map) : null, uv = src.attributes.uv, vc = m.vertexColors && src.attributes.color, own = o.userData.foreign ? kitOf(o.name) || kit : kitOf(o.name) || kit, K = m.color ? lumOf(255 * srgb(m.color.r), 255 * srgb(m.color.g), 255 * srgb(m.color.b)) : 1;
    const flatMetal = !map && (m.metalness || 0) > 0.3, part = o.userData.part, soft = face && part !== 'hair' && part !== 'brow' ? KIND.skin : c.creature ? (HIDE.test(typeof v.creature === 'string' ? v.creature : JSON.stringify(v.creature || '')) ? KIND.leather : KIND.cloth) : KIND.cloth;
    for (let i = 0; i < n; i++) {
      let metal = flatMetal, kind = soft;
      if (px && uv) {
        const u = uv.getX(i), w = uv.getY(i), x = Math.min(127, Math.max(0, (u * 128) | 0)), y = Math.min(63, Math.max(0, (w * 64) | 0)), q = (y * 128 + x) * 4;
        L[i] = lumOf(px[q], px[q + 1], px[q + 2]) * K; X[i] = dyeOf(px[q], px[q + 1], px[q + 2]);
        if (!face) { const s = swatchOf(own, u, w, px[q], px[q + 1], px[q + 2], !!o.isSkinnedMesh); metal = s.metal; kind = s.kind; }
      } else if (vc) L[i] = (0.2126 * vc.getX(i) + 0.7152 * vc.getY(i) + 0.0722 * vc.getZ(i)) * K; else L[i] = K;
      if (!(px && uv)) { const r = vc ? vc.getX(i) : m.color?.r ?? 1, q = vc ? vc.getY(i) : m.color?.g ?? 1, b = vc ? vc.getZ(i) : m.color?.b ?? 1; X[i] = dyeOf(Math.sqrt(r), Math.sqrt(q), Math.sqrt(b)); }
      out[i * 4] = metal ? 255 : 0; out[i * 4 + 1] = Math.round(255 * ridge(bend[i]) * (metal ? fine[i] : 1)); out[i * 4 + 2] = Math.round(255 * crease(bend[i]) * (face ? 0.4 : 1)); out[i * 4 + 3] = kind;
    }
    const g = new THREE.BufferGeometry(); for (const k in src.attributes) g.setAttribute(k, src.attributes[k]);   // (its own aFig, the rest the model's: nothing uploaded twice)
    g.morphAttributes = src.morphAttributes; g.setIndex(src.index); if (src.groups.length) g.groups = src.groups; g.boundingBox = src.boundingBox; g.boundingSphere = src.boundingSphere;
    if (na.mended) g.setAttribute('normal', new THREE.BufferAttribute(na, 3));
    g.setAttribute('aFig', new THREE.BufferAttribute(out, 4, true)); o.geometry = g; (c.root.userData.ownGeos ||= []).push(g);
    if (!on) return;
    const ix = src.index ? src.index.array : null, T = ix ? ix.length : n;
    for (let t = 0; t + 2 < T; t += 3) { const i = ix ? ix[t] : t, j = ix ? ix[t + 1] : t + 1, k = ix ? ix[t + 2] : t + 2; _v.fromArray(pa, i * 3); _a.fromArray(pa, j * 3).sub(_v); _b.fromArray(pa, k * 3).sub(_v); const S = _a.cross(_b).length(); area += S; sum += S * (L[i] + L[j] + L[k]) / 3; dye += S * (X[i] + X[j] + X[k]) / 3; }
  });
  return { alb: area ? Math.max(0.03, sum / area) : 0.3, dye: area ? dye / area : 0 };
}
const dyeOf = (r, g, b) => { const h = Math.max(r, g, b); return h > 0 ? 1 - Math.min(r, g, b) / h : 0; };
const srgb = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055);
function flat(A, k) { if (!A.isInterleavedBufferAttribute && !A.normalized && A.array.length === A.count * k) return A.array; const o = new Float32Array(A.count * k); for (let i = 0; i < A.count; i++) for (let j = 0; j < k; j++) o[i * k + j] = A.getComponent(i, j); return o; }

/** a painted head's normals that have no length or face into it (its crown, where the slices of a lathe meet) turned out as its
 *  faces are: the flat fill hid them, a light makes a black dot of each */
function whole(N, P, ix) {
  const n = N.length / 3, G = new Float32Array(N.length), T = ix ? ix.length : n;
  for (let t = 0; t + 2 < T; t += 3) { const q = [ix ? ix[t] : t, ix ? ix[t + 1] : t + 1, ix ? ix[t + 2] : t + 2]; _v.fromArray(P, q[0] * 3); _a.fromArray(P, q[1] * 3).sub(_v); _b.fromArray(P, q[2] * 3).sub(_v); _a.cross(_b); for (const k of q) { G[k * 3] += _a.x; G[k * 3 + 1] += _a.y; G[k * 3 + 2] += _a.z; } }
  let o = N; for (let i = 0; i < n * 3; i += 3) {
    const l = Math.hypot(G[i], G[i + 1], G[i + 2]), d = l ? (N[i] * G[i] + N[i + 1] * G[i + 1] + N[i + 2] * G[i + 2]) / l : N[i] * N[i] + N[i + 1] * N[i + 1] + N[i + 2] * N[i + 2];
    if (d > 0.15) continue; if (o === N) { o = N.slice(); o.mended = true; }
    if (l) { o[i] = G[i] / l; o[i + 1] = G[i + 1] / l; o[i + 2] = G[i + 2] / l; } else { o[i] = 0; o[i + 1] = 1; o[i + 2] = 0; }
  }
  return o;
}
/** the torso taken in on the bind pose, its normals leant with it: the bones, the clips and the weights untouched */
function taper(root, k) {
  if (!(k > 0)) return;
  root.traverse((o) => {
    if (!o.isSkinnedMesh || !/_Body$/.test(o.name)) return;
    const at = (n) => { const i = o.skeleton.bones.findIndex((b) => b.name === n); return i < 0 ? null : new THREE.Vector3().setFromMatrixPosition(_m.copy(o.skeleton.boneInverses[i]).invert()); };
    const hips = at('hips'), chest = at('chest'); if (!hips || !chest || !(chest.y - hips.y > 0.05)) return;
    const src = o.geometry, P = flat(src.attributes.position, 3).slice(), N = flat(src.attributes.normal, 3).slice(); let top = -Infinity; for (let i = 1; i < P.length; i += 3) top = Math.max(top, P[i]);
    for (let i = 0; i < P.length; i += 3) {
      const [sx, sz] = taperAt(P[i + 1], hips.y, chest.y, top, k), x = P[i], z = P[i + 2] - chest.z;
      const e = 0.01, [ux, uz] = taperAt(P[i + 1] + e, hips.y, chest.y, top, k), rx = (ux - sx) / e, rz = (uz - sz) / e;   // (how its walls lean, for the normal)
      const nx = N[i] / sx, nz = N[i + 2] / sz, ny = N[i + 1] - nx * x * rx - nz * z * rz, l = Math.hypot(nx, ny, nz) || 1;
      P[i] = x * sx; P[i + 2] = chest.z + z * sz; N[i] = nx / l; N[i + 1] = ny / l; N[i + 2] = nz / l;
    }
    const g = src.clone(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); o.geometry = g; (root.userData.ownGeos ||= []).push(g);
  });
}
/** what's in the hands a size up (once the figure is fitted: it stands as tall as it did) @param {any} root @param {any} v */
export function figArms(root, v) {
  if (!FIG_TAPER || v.creature) return;
  root.traverse((o) => { if (!/^handslot\.?[lr]$/.test(o.name)) return; for (const h of o.children) if (h.isMesh || h.isGroup || h.isObject3D) h.scale.multiplyScalar(/Shield|shield/.test(h.name) ? 1.08 : 1.16); });
}

/** a hung thing's plain pieces (a basket's eleven, a bunch of keys': figure.js compact leaves them, they swing) one mesh of it,
 *  its colours a vertex each: a draw where there were ten, and ten more in the shadow map @param {any} root */
export function figHung(root) {
  root.updateMatrixWorld(true); const hung = []; root.traverse((o) => { if (o.userData.hang) hung.push(o); });
  for (const h of hung) {
    const list = []; h.traverse((o) => { if (!o.isMesh || o.isSkinnedMesh || !shown(o, root) || !o.material.isMeshStandardMaterial || o.material.map || o.material.transparent || /Eyes|^Elite_|Cage_Soul/.test(o.name)) return; for (let q = o; q !== h; q = q.parent) if (q.userData.hang || q.userData.glow) return; if (!o.userData.glow) list.push(o); });
    if (list.length < 2) continue;
    const inv = new THREE.Matrix4().copy(h.matrixWorld).invert(), geos = list.map((o) => {
      const g = o.geometry.clone(), n = g.attributes.position.count, C = o.material.color, vc = o.material.vertexColors && g.attributes.color, c = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { c[i * 3] = C.r * (vc ? vc.getX(i) : 1); c[i * 3 + 1] = C.g * (vc ? vc.getY(i) : 1); c[i * 3 + 2] = C.b * (vc ? vc.getZ(i) : 1); }
      for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'aFig'].includes(k)) g.deleteAttribute(k);
      g.setAttribute('color', new THREE.BufferAttribute(c, 3)); if (!g.index) g.setIndex(Array.from({ length: n }, (_, i) => i));
      return g.applyMatrix4(_m.multiplyMatrices(inv, o.matrixWorld));
    });
    const g = mergeGeometries(geos); if (!g) continue;
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: list.some((o) => o.material.side === THREE.DoubleSide) ? THREE.DoubleSide : THREE.FrontSide })); m.name = `${h.name || 'hung'}:one`;
    for (const o of list) o.parent.remove(o);
    h.add(m); (root.userData.ownGeos ||= []).push(g);
  }
}
/**
 * a compacted template's one body: every plain part on its bones, points alone, for the shadow map and the see-through
 * @param {any} root at rest @returns {{ mesh: THREE.SkinnedMesh | null, w: number, d: number }} and its half width and depth
 */
export function figBody(root) {
  root.updateMatrixWorld(true); const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), nodes = [], invs = [], pos = [], nor = [], col = [], si = [], sw = [], ix = [], M3 = new THREE.Matrix3(); let base = 0, w = 0, d = 0;
  const seat = (node, im) => { for (let i = 0; i < nodes.length; i++) if (nodes[i] === node && invs[i].elements.every((e, k) => Math.abs(e - im.elements[k]) < 1e-5)) return i; nodes.push(node); invs.push(im.clone()); return nodes.length - 1; };
  const plain = (o) => { for (let q = o; q && q !== root; q = q.parent) if (!q.visible || q.userData.hang || q.userData.glow) return false; return !/Eyes|^Elite_|Cage_Soul|_Cape$/.test(o.name); };
  root.traverse((o) => {
    if (!o.isMesh || !o.geometry?.attributes.position || !plain(o)) return;
    const g = o.geometry, P = g.attributes.position, N = g.attributes.normal, n = P.count; o.userData.figIn = true; paintOf(o, col);
    if (o.isSkinnedMesh) {
      const S = g.attributes.skinIndex, W = g.attributes.skinWeight, at = o.skeleton.bones.map((b, i) => [b, i]), map = new Map();
      for (let i = 0; i < n; i++) {
        _v.fromBufferAttribute(P, i).applyMatrix4(o.bindMatrix); pos.push(_v.x, _v.y, _v.z); _v.fromBufferAttribute(N, i); nor.push(127 * _v.x, 127 * _v.y, 127 * _v.z, 0);
        for (let k = 0; k < 4; k++) { const b = S.getComponent(i, k), q = W.getComponent(i, k); let s = map.get(b); if (s === undefined) map.set(b, (s = q > 0 ? seat(at[b][0], o.skeleton.boneInverses[b]) : 0)); si.push(s); sw.push(q); }
      }
    } else {
      let b = o.parent; while (b && b !== root && !b.isBone) b = b.parent; b ||= root;
      const s = seat(b, _m.multiplyMatrices(inv, b.matrixWorld).invert()), M = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld); M3.getNormalMatrix(M);
      for (let i = 0; i < n; i++) { _v.fromBufferAttribute(P, i).applyMatrix4(M); pos.push(_v.x, _v.y, _v.z); _v.fromBufferAttribute(N, i).applyMatrix3(M3).normalize(); nor.push(127 * _v.x, 127 * _v.y, 127 * _v.z, 0); si.push(s, 0, 0, 0); sw.push(1, 0, 0, 0); }
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) ix.push(base + g.index.getX(i)); else for (let i = 0; i < n; i++) ix.push(base + i);
    base += n;
  });
  if (!base) return { mesh: null, w: 0.4, d: 0.4 };
  for (let i = 0; i < pos.length; i += 3) { if (pos[i + 1] > 0.9) continue; w = Math.max(w, Math.abs(pos[i])); d = Math.max(d, Math.abs(pos[i + 2])); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(nor), 4, true)); g.setAttribute('aCol', new THREE.BufferAttribute(new Uint8Array(col), 4, true)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4)); g.setIndex(base > 65535 ? new THREE.Uint32BufferAttribute(ix, 1) : new THREE.Uint16BufferAttribute(ix, 1));
  const mesh = new THREE.SkinnedMesh(g, seeMat()); mesh.name = 'Fig_One'; mesh.userData.figOne = true; mesh.castShadow = true; mesh.receiveShadow = false; mesh.customDepthMaterial = seeDepth;
  root.add(mesh); mesh.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton(nodes, invs), new THREE.Matrix4()); (root.userData.ownGeos ||= []).push(g);
  return { mesh, w, d };
}

/** a part's colours, a vertex each, as roots (near enough sRGB: squared in the shader) */
function paintOf(o, out) {
  const g = o.geometry, n = g.attributes.position.count, m = Array.isArray(o.material) ? o.material[0] : o.material, px = m.map && m.map.image ? pixelsOf(m.map.image) : null, uv = g.attributes.uv, vc = m.vertexColors && g.attributes.color, C = m.color || _c.set(1, 1, 1), F = g.attributes.aFig;
  for (let i = 0; i < n; i++) {
    let r = C.r, q = C.g, b = C.b;
    if (px && uv) { const k = (Math.min(63, Math.max(0, (uv.getY(i) * 64) | 0)) * 128 + Math.min(127, Math.max(0, (uv.getX(i) * 128) | 0))) * 4; r *= (px[k] / 255) ** 2; q *= (px[k + 1] / 255) ** 2; b *= (px[k + 2] / 255) ** 2; } else if (vc) { r *= vc.getX(i); q *= vc.getY(i); b *= vc.getZ(i); }
    out.push(255 * Math.sqrt(Math.min(1, r)), 255 * Math.sqrt(Math.min(1, q)), 255 * Math.sqrt(Math.min(1, b)), F ? 255 * F.getX(i) : 0);   // (and whether it's steel)
  }
}

// ── through a wall ──────────────────────────────────────────────────────────────────────────────────────────────────
// drawn after the world and before the figures, where the world stands nearer than a point a little before the body (so the
// grass at his feet doesn't count): the wall gives way round him, half its samples his own (alpha to coverage: no pattern, no
// sorting), his colours under a plain light with his side's hue at his edges. One draw: the body squashed into a slab at that
// point, its depths turned about, so the test that asks for what lies behind the wall also keeps the nearest of him. (A foe's only while the fight is on: a camp
// behind trees keeps its surprise.)
const seeMat = () => new THREE.ShaderMaterial({ name: 'FigThrough', uniforms: { uAt: { value: new THREE.Vector4(0, 0, 0, 0.77) }, uTint: { value: new THREE.Vector4(1, 0.9, 0.7, 0.55) }, uLit: { value: new THREE.Vector2(1, 0) } },
  depthFunc: THREE.GreaterDepth, depthWrite: true, transparent: false, toneMapped: false, alphaToCoverage: true,
  vertexShader: /* glsl */ `#include <common>
#include <skinning_pars_vertex>
attribute vec4 aCol;
uniform vec4 uAt;
varying vec3 vN, vC; varying float vH, vM;
void main() {
  #include <beginnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <defaultnormal_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  #include <project_vertex>
  vN = transformedNormal; vC = aCol.rgb * aCol.rgb; vM = step( 0.5, aCol.a );
  vH = ( modelMatrix * vec4( transformed, 1.0 ) ).y - uAt.y;
  vec4 m = viewMatrix * vec4( uAt.xyz, 1.0 ), a = projectionMatrix * vec4( m.xy, m.z + uAt.w - 0.12 * ( mvPosition.z - m.z ), 1.0 );
  gl_Position.z = a.z / a.w * gl_Position.w;
}`, fragmentShader: /* glsl */ `uniform vec4 uTint; uniform vec2 uLit; varying vec3 vN, vC; varying float vH, vM;
void main() {
  vec3 N = normalize( vN ); if ( ! gl_FrontFacing ) N = - N;
  float form = 0.55 + 0.65 * clamp( dot( N, vec3( -0.42, 0.62, 0.66 ) ) * 0.7 + 0.3, 0.0, 1.0 ), rim = smoothstep( 0.35, 0.9, 1.0 - clamp( N.z, 0.0, 1.0 ) );
  float t = dot( N, vec3( -0.47, 0.6, 0.65 ) ); form = mix( form, 0.48 + 0.75 * smoothstep( 0.5, 0.92, t ) + 0.8 * smoothstep( 0.9, 0.98, t ), vM );
  gl_FragColor = vec4( uLit.x * ( vC * form + 0.03 ) + uTint.rgb * ( 0.06 + rim ), uTint.a * mix( 0.36, 1.0, smoothstep( -0.95, -0.1, vH * uLit.y ) ) );   // (fainter toward his shins: the post stays a post, standing before him)
}` });
const seeDepth = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide });
/** the light whose shadow map the bodies are drawn in (figFrame) */
let sun = null;
function oneSeen(frustum) { return frustum === sun?.shadow?.getFrustum() ? this.userData.cast !== false : !!this.userData.see; }

// ── the material ────────────────────────────────────────────────────────────────────────────────────────────────────
// shared by every figure: the sky's hue in the fill, toward the key (the world's axes)
const SH = { uFigSun: { value: new THREE.Vector3(0, 1, 0) } };
const VERT = /* glsl */ `
attribute vec4 aFig;
varying vec4 vFig;
varying vec4 vFigA;
uniform vec4 uFigAt;
uniform vec3 uFigSun;
#include <common>`;
const FRAG = /* glsl */ `
varying vec4 vFig;
varying vec4 vFigA;
uniform vec4 uFigF, uFigV, uFigT, uFigFl, uFigLamp, uFigFire;
uniform vec3 uFigTint, uFigSteel, uFigRim, uFigLampC, uFigSt;
uniform float uFigAdd;
#include <common>`;
const BASE = /* glsl */ `#include <emissivemap_fragment>
#ifdef USE_COLOR
	totalEmissiveRadiance *= vColor.rgb;
#endif
	float figM = step( 0.5, vFig.r ), figK = vFig.a * 3.0, figLea = max( 0.0, 1.0 - abs( figK - 2.0 ) ), figSkin = max( 0.0, 1.0 - abs( figK - 1.0 ) ), figBone = max( 0.0, 1.0 - figK ), figCloth = max( 0.0, figK - 2.0 );
	// (its creases shaded, and all of it from the head down: the eye goes to the shoulders and up)
	float figOcc = ( 1.0 - 0.55 * vFig.b ) * mix( 0.7, 1.06, smoothstep( 0.0, 0.72, vFigA.x ) );
	// bone aged in its hollows and never chalk; every ridge a little lighter (steel's own body: below)
	vec3 figSteel = diffuseColor.rgb, figT = mix( vec3( 1.0 + 0.28 * vFig.g ), mix( vec3( 0.84, 0.83, 0.79 ), vec3( 0.42, 0.36, 0.3 ), vFig.b ), figBone );
	// (ivory: its palette's orange drained by half, or a skeleton is the barrow floor's own brown)
	if ( figBone > 0.0 ) { vec3 w = vec3( 0.2126, 0.7152, 0.0722 ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( dot( diffuseColor.rgb, w ) ) * vec3( 1.04, 1.0, 0.9 ), 0.55 * figBone ); totalEmissiveRadiance = mix( totalEmissiveRadiance, vec3( dot( totalEmissiveRadiance, w ) ) * vec3( 1.04, 1.0, 0.9 ), 0.55 * figBone ); }
	// (a dark skin stays as dark a skin as it was painted: what lifts a figure off its floor lifts it by less)
	figT *= mix( 1.0, clamp( sqrt( dot( figSteel, vec3( 0.2126, 0.7152, 0.0722 ) ) / 0.34 ), 0.42, 1.0 ), figSkin );
	diffuseColor.rgb *= figT * figOcc;
	vec3 figFill = totalEmissiveRadiance * figT * mix( vec3( 1.0 ), vec3( 1.05, 0.98, 0.92 ), figSkin );   // (skin keeps its warmth under a blue sky)
	totalEmissiveRadiance = vec3( 0.0 );`;
const LAST = /* glsl */ `{
	vec3 N = normal, V = normalize( vViewPosition ), up = viewMatrix[ 1 ].xyz; float ff = gl_FrontFacing ? 1.0 : 0.0, sunny = vFigA.y;
	float ndl = dot( N, figL ), ndv = clamp( dot( N, V ), 0.0, 1.0 );
	// the fill: from the camera's upper left, not flat, so what's in the shade keeps its form
	float shape = smoothstep( -0.75, 1.05, dot( N, vec3( -0.5, 0.67, 0.55 ) ) ); shape = 0.34 + 1.06 * shape;
	outgoingLight += figFill * ( mix( uFigF.x, uFigF.y, sunny ) * figOcc * shape * uFigTint + uFigAdd );
	// soft things wrap: the key comes round cloth and skin, skin's edge of it warm
	float wrap = 0.28 * figCloth + 0.4 * figSkin + 0.12 * figLea + 0.16 * figBone;
	outgoingLight += ( 1.0 - figM ) * figC * diffuseColor.rgb * RECIPROCAL_PI * max( 0.0, ( ndl + wrap ) / ( 1.0 + wrap ) - max( ndl, 0.0 ) ) * mix( vec3( 1.0 ), vec3( 1.35, 0.78, 0.6 ), figSkin );
	vec3 H = normalize( figL + V ); float ndh = max( dot( N, H ), 0.0 );
	outgoingLight += figLea * ( 1.0 - figM ) * pow( ndh, 14.0 ) * figC * 0.05;
	// the edge: on the key's side, and the nearest fire's; the far side a shade down
	float fr = 1.0 - ndv, edge = smoothstep( 0.52, 0.9, fr ) * smoothstep( 0.04, 0.35, vFigA.x ) * ff * ( 1.0 - 0.45 * figSkin ); vec2 nn = normalize( N.xy + 1e-4 );
	float side = dot( nn, normalize( figL.xy + 1e-4 ) );
	#ifndef FIG_LOW
	outgoingLight *= 1.0 - 0.38 * smoothstep( 0.6, 0.95, fr ) * smoothstep( 0.1, -0.6, side );
	#endif
	vec3 rc = 0.3 + 1.5 * diffuseColor.rgb;
	outgoingLight += uFigRim * rc * edge * smoothstep( -0.05, 0.65, side ) * ( 0.4 + 0.6 * sunny );
	#ifndef FIG_LOW
	outgoingLight += uFigLampC * uFigLamp.w * rc * edge * smoothstep( 0.0, 0.7, dot( nn, normalize( uFigLamp.xy + 1e-4 ) ) );
	#endif
	// held: its step over the ground, its colour's strength, and a shoulder under white. A colour is held by its strongest
	// channel, not its light: a red cape lifted off a bright path stays red, where it went to pink
	outgoingLight = max( outgoingLight, vec3( 0.0 ) ) * mix( uFigF.z, uFigF.w, sunny );
	float T = mix( uFigT.x, uFigT.y, sunny ), L = dot( outgoingLight, vec3( 0.2126, 0.7152, 0.0722 ) ), q = L / T;
	outgoingLight = max( vec3( 0.0 ), mix( vec3( L ), outgoingLight, uFigV.y * ( 1.0 - 0.12 * figSkin ) ) ) * pow( clamp( q, 0.05, 2.0 ), 0.3 );
	float mx = max( outgoingLight.r, max( outgoingLight.g, outgoingLight.b ) ), dye = 1.0 - min( outgoingLight.r, min( outgoingLight.g, outgoingLight.b ) ) / max( mx, 1e-4 );
	float top = uFigV.x * ( 1.0 - 0.12 * figBone ) * ( 1.0 - ( 0.42 + 0.24 * smoothstep( 0.0, 0.45, ( outgoingLight.g - max( outgoingLight.r, outgoingLight.b ) ) / max( mx, 1e-4 ) ) ) * smoothstep( 0.5, 0.95, dye ) * ( 1.0 - figSkin ) ), hi = mix( dot( outgoingLight, vec3( 0.2126, 0.7152, 0.0722 ) ), mx, 0.8 ), k = top * 0.45;
	if ( hi > k ) outgoingLight *= ( k + ( top - k ) * ( 1.0 - exp( - ( hi - k ) / ( top - k ) ) ) ) / hi;
	if ( figM > 0.5 ) {
		// steel, painted as a smith's: a dark body, the key across its upper left in a broad light and a small hot core, the
		// floor's glow up its far side, its worn edges bright. Read off the normal as it's seen, so it slides as he turns; a
		// flat blade or a shield is taken as a little domed, or it would be one grey card; black iron stays
		// black, its edges alone catch. Its values are steps of his own (S)
		vec3 n = normalize( N + vec3( clamp( vFigA.zw, -0.6, 0.6 ) * 0.8, 0.0 ) ), kd = normalize( mix( vec3( -0.5, 0.62, 0.6 ), figL, 0.35 ) );
		float S = mix( uFigT.z, uFigT.w, sunny ), t = dot( n, kd ) + 0.13 * sin( dot( vFigA.zw, vec2( 21.0, 13.0 ) ) + 2.0 * sin( vFigA.w * 9.0 ) ), on = mix( 0.5, 1.0, sunny ), lit = smoothstep( 0.5, 0.92, t ), core = smoothstep( 0.9, 0.98, t ), back = smoothstep( 0.28, -0.2, t ) * smoothstep( -0.85, -0.35, t ), wear = vFig.g * smoothstep( -0.35, 0.5, t );
		vec3 kc = figC / max( 1e-4, dot( figC, vec3( 0.2126, 0.7152, 0.0722 ) ) ); kc = mix( vec3( 1.0 ), kc, 0.25 + 0.9 * uFigV.z ); kc = mix( kc, uFigFire.rgb, uFigFire.w );   // (by a fire, the fire's; by night its light is told by its value, not the moon's blue: beside a fire he stood like ice)
		#if NUM_HEMI_LIGHTS > 0
		vec3 gc = hemisphereLights[ 0 ].groundColor / max( 1e-4, dot( hemisphereLights[ 0 ].groundColor, vec3( 0.2126, 0.7152, 0.0722 ) ) ), sc = hemisphereLights[ 0 ].skyColor / max( 1e-4, dot( hemisphereLights[ 0 ].skyColor, vec3( 0.2126, 0.7152, 0.0722 ) ) );
		#else
		vec3 gc = vec3( 1.1, 1.0, 0.9 ), sc = vec3( 0.95, 1.0, 1.1 );
		#endif
		float bl = dot( figSteel, vec3( 0.2126, 0.7152, 0.0722 ) ); vec3 hue = figSteel / max( bl, 0.02 ), mc = hue * min( 0.86, 1.18 * sqrt( bl ) );
		vec3 met = mc * ( mix( vec3( 1.0 ), sc, uFigV.z ) * 0.27 + kc * lit * 1.3 * on + mix( vec3( 1.0 ), gc, 0.6 ) * back * 0.36 ) + mix( vec3( 1.0 ), hue, 0.5 ) * kc * ( 0.25 + 0.75 * smoothstep( 0.02, 0.22, bl ) ) * ( core * 1.5 * on * uFigV.w / S + wear * ( 0.4 + 0.9 * lit * on ) );
		#ifndef FIG_LOW
		float lk = max( dot( n, normalize( uFigLamp.xyz + vec3( 0.0, 0.0, 0.8 ) ) ), 0.0 ); met += mc * mc * uFigLampC / S * smoothstep( 0.88, 0.99, lk ) * 0.8;
		#endif
		met *= S * figOcc * uFigSteel; float m = max( met.r, max( met.g, met.b ) ), mt = uFigV.w, mk = mt * 0.55; if ( m > mk ) met *= ( mk + ( mt - mk ) * ( 1.0 - exp( - ( m - mk ) / ( mt - mk ) ) ) ) / m;
		outgoingLight = met + uFigRim * 0.6 * edge * smoothstep( -0.05, 0.65, side ) * ( 0.4 + 0.6 * sunny ) + figFill * uFigAdd;
	}
	// frozen, poisoned (the effects say so, a.st): the hue of it over the value it stands at, frost caught at its edges
	if ( uFigSt.x + uFigSt.y > 0.0 ) {
		float sv = dot( outgoingLight, vec3( 0.2126, 0.7152, 0.0722 ) );
		outgoingLight = mix( outgoingLight, ( sv * 0.85 + T * 0.22 ) * vec3( 0.42, 0.98, 1.9 ), 0.8 * uFigSt.x ) + vec3( 0.55, 0.9, 1.2 ) * T * uFigSt.x * smoothstep( 0.45, 0.95, fr ) * 0.9;
		outgoingLight = mix( outgoingLight, sv * vec3( 0.82, 1.2, 0.4 ), 0.62 * uFigSt.y );
	}
	// a blow landing: over whatever it stands at, so a pale thing's flash is still one, on its lit side and its edges, or the
	// steel under it is a plaster cast. A wind-up: an ember outline all round it, hot enough to bloom, over a warmer body
	float all = smoothstep( 0.4, 0.82, fr );
	outgoingLight += figFill * uFigFl.w + ( figFill / max( 0.08, dot( figFill, vec3( 0.2126, 0.7152, 0.0722 ) ) ) * 0.7 + 0.3 ) * uFigFl.rgb * ( 0.14 + 0.5 * shape * shape + 0.6 * all );
	outgoingLight += vec3( 1.0, 0.34, 0.07 ) * uFigSt.z * ( all * all + 0.05 * shape );
}
#include <opaque_fragment>`;
/** three's lights loop, telling the key as it reached here (its shadow in it) and where it comes from */
let lights = '';
function lightsChunk() {
  if (lights) return lights;
  const s = THREE.ShaderChunk.lights_fragment_begin, d = s.indexOf('#if ( NUM_DIR_LIGHTS > 0 )'), e = s.indexOf('RE_Direct(', d);
  if (d < 0 || e < 0) throw new Error('look/figures: three moved its directional lights');
  return (lights = `vec3 figC = vec3( 0.0 ), figL = vec3( 0.0, 0.0, 1.0 );\n${s.slice(0, e)}figC += directLight.color; figL = directLight.direction;\n\t\t${s.slice(e)}`);
}
/** a figure's own numbers, shared by its materials */
const uniformsOf = () => ({ uFigAt: { value: new THREE.Vector4(0, 0, 0, 0.55) }, uFigF: { value: new THREE.Vector4(0, 0, 1, 1) }, uFigV: { value: new THREE.Vector4(1, 1, 0, 1) }, uFigT: { value: new THREE.Vector4(0.2, 0.2, 0.2, 0.2) }, uFigFl: { value: new THREE.Vector4(0, 0, 0, 0) }, uFigTint: { value: new THREE.Vector3(1, 1, 1) }, uFigRim: { value: new THREE.Vector3() }, uFigLamp: { value: new THREE.Vector4(0, 0, 1, 0) }, uFigLampC: { value: new THREE.Vector3() }, uFigSt: { value: new THREE.Vector3() }, uFigSteel: { value: new THREE.Vector3(1, 1, 1) }, uFigFire: { value: new THREE.Vector4(1, 1, 1, 0) } });
/** a material of a figure's painted by this shader (world.js figureFor, once it has its emissive) @param {any} m @param {any} U uniformsOf's @param {number} add a piece's own light over the fill (its rarity) */
export function figPaint(m, U, add = 0) {
  m.emissiveIntensity = 1; m.roughness = 1; m.metalness = 0;
  const own = { value: add }; m.userData.figAdd = own;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, SH, U, { uFigAdd: own });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', VERT).replace('#include <project_vertex>', `#include <project_vertex>
	vFig = aFig; vec4 figC4 = viewMatrix * vec4( uFigAt.xyz + vec3( 0.0, 0.55 / uFigAt.w, 0.0 ), 1.0 );
	vFigA = vec4( ( ( modelMatrix * vec4( transformed, 1.0 ) ).y - uFigAt.y ) * uFigAt.w, 1.0, ( mvPosition.xy - figC4.xy ) * uFigAt.w );
	#if defined( USE_SHADOWMAP ) && defined( SHADOWMAP_TYPE_PCF ) && NUM_DIR_LIGHT_SHADOWS > 0
	{
		// whether the figure stands in the key: the shadow map asked round a point off its chest, toward the light, past its own body
		vec4 c = directionalShadowMatrix[ 0 ] * vec4( uFigAt.xyz + vec3( 0.0, 0.5 / uFigAt.w, 0.0 ) + uFigSun * 0.8, 1.0 ); c.xyz /= c.w;
		vec2 r = 9.0 / directionalLightShadows[ 0 ].shadowMapSize;
		if ( all( greaterThan( c.xyz, vec3( 0.0 ) ) ) && all( lessThan( c.xyz, vec3( 1.0 ) ) ) )
			vFigA.y = 0.25 * ( texture( directionalShadowMap[ 0 ], c.xyz + vec3( r.x, r.y * 0.4, 0.0 ) ) + texture( directionalShadowMap[ 0 ], c.xyz + vec3( - r.x, - r.y * 0.4, 0.0 ) )
				+ texture( directionalShadowMap[ 0 ], c.xyz + vec3( r.x * 0.4, - r.y, 0.0 ) ) + texture( directionalShadowMap[ 0 ], c.xyz + vec3( - r.x * 0.4, r.y, 0.0 ) ) );
	}
	#endif`).replace('#include <shadowmap_pars_vertex>', `#include <shadowmap_pars_vertex>
#if defined( USE_SHADOWMAP ) && defined( SHADOWMAP_TYPE_PCF ) && NUM_DIR_LIGHT_SHADOWS > 0
uniform sampler2DShadow directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];
#endif`);
    sh.fragmentShader = (low ? '#define FIG_LOW\n' : '') + sh.fragmentShader.replace('#include <common>', FRAG).replace('#include <emissivemap_fragment>', BASE).replace('#include <lights_fragment_begin>', lightsChunk()).replace('#include <opaque_fragment>', LAST);
  };
  m.customProgramCacheKey = () => (low ? 'ember-fig-low' : 'ember-fig');
}
/** the menu's Quality @param {string} q @param {Iterable<any>} figs world.js's figures: theirs compiled again */
export function figQuality(q, figs) { const was = low; low = q === 'low'; if (was !== low) for (const f of figs) for (const m of f.mats) if (m.m.userData.figAdd) m.m.needsUpdate = true; }

// ── a copy of a template, in play ───────────────────────────────────────────────────────────────────────────────────
/** @param {any} f world.js's figure @param {any} T its template (its `fig`: alb, w, d) */
export function figMake(f, T) {
  const b = (n) => f.root.getObjectByName(n) || f.root.getObjectByName(n.replace(/\./g, '')) || null, one = f.root.getObjectByName('Fig_One') || null;
  f.fig = { U: f.figU || uniformsOf(), T: T.fig, one, role: ROLES.foe, was: '', ground: -1, gs: 0, lamp: new THREE.Vector4(0, 0, 1, 0), lampC: new THREE.Vector3(), feet: [b('foot.l'), b('foot.r')], hips: b('hips'), head: b('head'), man: false, w: T.fig.w, d: T.fig.d, bulk: 0, li: new Float32Array(5), hit: 0, hot: false, eyes: 1 };
  if (f.fig.hips && f.fig.head && f.fig.feet[0] && f.fig.feet[1]) { f.fig.man = true; f.fig.w = Math.min(0.42, T.fig.w); f.fig.d = Math.min(0.42, T.fig.d); }   // (a man's own girth, not what he holds out)
  if (one) { one.material = one.material.clone(); one.frustumCulled = true; one.intersectsFrustum = oneSeen; one.renderOrder = 1; }
  for (const o of f.meshes) o.renderOrder = 2;                 // (after the tint through a wall, which is after the world)
}
/** a figure let go (world.js dropFigure): its one body's own material */
export const figDrop = (/** @type {any} */ f) => { f.fig?.one?.material.dispose(); f.fig = null; };
export const figUniforms = uniformsOf;

// ── each frame ──────────────────────────────────────────────────────────────────────────────────────────────────────
const lum = (c) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
const now = { e: 1, sky: 1, gnd: 1, key: 1, up: 0.7, face: 0.5, amb: 1, deep: false, night: 0, dt: 0, lamps: /** @type {any[]} */ ([]) };
const BACK = [1, 1, 1], KEYC = new THREE.Color(), TINT = new THREE.Vector3(), VIEW = new THREE.Vector3(), IVORY = new THREE.Color(1.08, 0.99, 0.84);
const SEE = { hero: [1, 0.86, 0.6], elite: [1, 0.42, 0.1], foe: [0.95, 0.16, 0.1] };
const ASK = { ground: 0, own: 0, alb: 0, amb: 0, e: 1, step: 1, least: 0 }, SHADE = { fill: 0, gain: 1, want: 0 }, SUNNY = { fill: 0, gain: 1, want: 0 };   // (lightFor's, written over: nothing made a frame)
let tiles = null, scene = null, camera = null;
/** @param {{ game: any, dt: number, deep: boolean, wisp?: any }} o before the people are stood (wisp: the hero's own light's handle) */
export function figFrame(o) {
  const G = o.game, L = G.lighting, R = G.engine.renderer; tiles = G.tileMap; scene = G.engine.scene; camera = G.engine.camera; sun = L.sun; now.dt = o.dt; now.deep = o.deep;
  now.e = Math.max(0.05, LIGHT ? lightExposure() : R.toneMappingExposure * (G.postfx?.settings?.grade?.exposure ?? 1));
  now.sky = lum(L.hemi.color) * L.hemi.intensity; now.gnd = lum(L.hemi.groundColor) * L.hemi.intensity; now.key = lum(sun.color) * sun.intensity;
  const D = L._lightDir; SH.uFigSun.value.copy(D); now.up = Math.max(0, D.y);
  { const p = partAt(L.timeOfDay ?? 12); now.night = Math.max(0, Math.min(1, p > 3 ? (4 - p) * 1.6 : (p - 1.4) / 1.2)); }   // (0 by day, half by dusk, 1 through the night)
  { const S = LIGHT ? lightShade() : null; for (let i = 0; i < 3; i++) BACK[i] = S ? Math.pow(S[i], -0.8) : 1; }   // (what the grade's shade tint, a blue half as strong again by night, lays on a middle grey, near enough undone)
  camera.getWorldDirection(VIEW).multiplyScalar(-1); now.face = faced(VIEW.dot(D));
  now.amb = 0.72 * now.sky + 0.28 * now.gnd;
  const k = lum(sun.color) || 1; KEYC.setRGB(sun.color.r / k, sun.color.g / k, sun.color.b / k);
  const s = lum(L.hemi.color) || 1, w = 0.2; TINT.set(1 + (L.hemi.color.r / s - 1) * w, 1 + (L.hemi.color.g / s - 1) * w, 1 + (L.hemi.color.b / s - 1) * w);
  now.lamps.length = 0; for (const h of L._pointLights || []) if (h.light.visible !== false && h.light.intensity > 0.02 && (h.tag !== 'vfx' || h === o.wisp)) now.lamps.push(h.light);   // (the lamps that stand: a blow's or a spell's light falls on people as it falls. Judged by it, each let its fill go for the length of a flash, and its far side went black)
  nDecal = 0;
}
/** a ball's share of a light, as seen from a place @param {number} c the cosine between the two */
const faced = (c) => { c = c < -1 ? -1 : c > 1 ? 1 : c; const a = Math.acos(c); return (2 / (3 * Math.PI)) * (Math.sin(a) + (Math.PI - a) * c); };
/** a figure's own part in how light it stands: a dark or a strongly dyed costume a little under a plain one, so it stays what it is */
const dress = (T) => Math.max(0.68, Math.min(1.04, Math.pow(T.alb / 0.26, 0.26))) * (1 - 0.24 * Math.max(0, T.dye - 0.3));
/** the ground's mean albedo under a point */
const groundAlb = (x, z) => { const t = tiles.tileAt(x, z), name = t && !t.water && t.type.top; return name ? topAlb(tiles.textures, name, looksOf(tiles)) : 0.12; };
const reach = (l, x, y, z) => { _v.copy(l.position); const dx = _v.x - x, dy = _v.y - y, dz = _v.z - z, d2 = dx * dx + dy * dy + dz * dz, d = Math.sqrt(d2) || 1; if (l.distance > 0 && d >= l.distance) return 0; const cut = l.distance > 0 ? 1 - Math.pow(d / l.distance, 4) : 1; return lum(l.color) * l.intensity * cut * cut / Math.max(Math.pow(d, l.decay), 0.01); };

/**
 * a figure stood and posed: its light, its feet's shadow, and whether it shows through a wall
 * @param {any} f @param {any} a hybrid.js's @param {{ k: number, fl: number, wn: number, op: number, top?: number }} o  k: units a
 *   model unit; fl, wn: a hit's flash, a wind-up's glow; op: how much of it is there; top: a kind's own ceiling
 */
export function figLight(f, a, o) {
  const F = f.fig, U = F.U, P = f.root.position; F.bulk = bulkOf(F.w * o.k, F.d * o.k);
  const R = (F.role = ROLES[a.role] || ROLES.town), e = now.e, y = tiles.getHeight(a.x, a.z), tall = 1.8 * Math.max(0.6, o.k / MAN_K);
  // the ground it stands on, eased as it walks from one to the next
  const g = groundAlb(a.x, a.z), dt = now.dt; F.ground = F.ground < 0 || dt <= 0 ? g : F.ground + (g - F.ground) * (1 - Math.exp(-dt * 4));
  // the fires round it: what they lay on the floor and on it, and the one that lights its edge
  let lg = 0, lf = 0, best = 0, at = null;
  for (const l of now.lamps) {
    const gv = reach(l, a.x, y, a.z); if (gv < 1e-3) continue;
    const fv = reach(l, a.x, y + tall * 0.6, a.z), dx = l.position.x - a.x, dy = l.position.y - y, dz = l.position.z - a.z, d = Math.hypot(dx, dy, dz) || 1, flat = Math.hypot(dx, dz);
    lg += gv * Math.max(0, dy / d); lf += fv * faced((dx * VIEW.x + dy * VIEW.y + dz * VIEW.z) / d);   // (as much of it as lights the side we see)
    const v = fv * Math.min(1, flat / 1.2); if (v > best) { best = v; at = l; }
  }
  const PI = Math.PI, occ = 0.8, own = (s) => (F.T.alb * occ / PI) * (now.amb + now.key * now.face * s + lf), grd = (s) => (F.ground * 0.9 / PI) * (now.sky + now.key * now.up * s + lg);
  const foe = R === ROLES.foe || R === ROLES.elite || R === ROLES.boss, gone = a.mo && a.mo.fell >= 0 ? Math.min(1, a.mo.fell / 0.6) : 0;   // (the slain sink into the floor's own value: a plated wight lay there the brightest thing in the room)
  const step = R.step * tune.step * dress(F.T) * bulkStep(F.bulk) * (1 - 0.32 * gone), late = Math.min(1, Math.max(0, (e - 1.2) / 1.4)), least = leastOf(a.role, now.deep, now.night), alb = F.T.alb * occ * 0.8;
  ASK.alb = alb; ASK.e = e; ASK.step = step; ASK.least = least;
  ASK.ground = grd(0.12); ASK.own = own(0); ASK.amb = (now.amb + lf) / PI; const shade = lightFor(ASK, SHADE);
  ASK.ground = grd(1); ASK.own = own(0.85); ASK.amb = (now.amb + now.key * now.up + lf) / PI; const sunny = lightFor(ASK, SUNNY);
  { const ord = F.bulk > 0.4 ? 0.5 : 2; if (F.ord !== ord) { F.ord = ord; for (const m of f.meshes) m.renderOrder = ord; } }   // (a great thing counts as the world: who fights behind it shows through it)
  F.roleN = a.role; U.uFigSt.value.set(a.st?.ice || 0, a.st?.sick || 0, o.wn > 0 ? Math.max(0, (o.wn - 0.42) / 0.48) * (R === ROLES.elite || R === ROLES.boss ? 1.25 : 1) * Math.max(1.5, 2.4 / e) + 0.25 * o.wn : 0);   // (a wind-up's outline, over the bloom's threshold at its beat's height: renderer.js windGlow beats 0.45 to 0.9)
  if (F.eyes !== (F.eyes = 1 - Math.min(1, gone * 1.5))) for (let i = 0; i < f.mats.length; i++) if (/Eyes/.test(f.meshes[i].name)) { const m = f.mats[i].m; f.mats[i].eye0 ||= { c: m.color?.clone(), i: m.emissiveIntensity }; const q = f.mats[i].eye0; if (q.c) m.color.copy(q.c).multiplyScalar(F.eyes); if (q.i !== undefined) m.emissiveIntensity = q.i * F.eyes; }   // (the slain's eyes go out: a dead rat's burned on in the dark)
  const cap = o.top ? o.top * 1.5 : 1.8;
  // (eased over a sixth of a second: a lamp flaring, a step into its pool, no pump)
  { const q = F.li, k = q[4] ? 1 - Math.exp(-dt / 0.15) : 1; q[4] = 1; q[0] += (Math.min(cap, shade.fill) - q[0]) * k; q[1] += (Math.min(cap, sunny.fill) - q[1]) * k; q[2] += (shade.gain - q[2]) * k; q[3] += (sunny.gain - q[3]) * k; U.uFigF.value.set(q[0], q[1], q[2], q[3]); }
  U.uFigAt.value.set(a.x, y + (a.air || 0), a.z, 1 / tall);
  const gd = seen(grd(0.7), e), want = Math.max(gd * stepOver(gd), 0.3);
  // (late: whites held lower where the hour is exposed up, dusk's and night's: their grade draws the lights further apart)
  U.uFigV.value.set((0.49 - 0.09 * late) * tune.cap / e, R.sat * (1 - 0.3 * F.bulk), 0.38 - 0.22 * late, (1.08 - 0.26 * late) * tune.cap * (1 - 0.5 * gone) / e);
  { const S = (v) => unseen(Math.min(0.77, seen(v, e) * (1.22 + 0.08 * late)) * tune.metal * (foe ? 0.92 : 1), e); U.uFigT.value.set(shade.want, sunny.want, S(shade.want), S(sunny.want)); }   // (steel's own: its dark body is held down however bright the ground, its lights carry it)
  // a blow on it: brightest as it lands and gone in a tenth of a second. A foe's is pale; one of ours takes a red edge and
  // hardly a flash: the reward was louder than the threat, and who was hit couldn't be told
  if (o.fl > 0) { if (!F.hot) F.hit = 1; } F.hot = o.fl > 0; const blow = F.hit; F.hit = blow < 0.02 ? 0 : blow * Math.exp(-Math.max(dt, 0) / 0.075);
  const hit = (o.hit ?? 1) * blow * unseen(Math.min(0.92, want * step * 1.35 + 0.22), e) * (foe ? 1 : 0.3); U.uFigFl.value.set(hit, hit * (foe ? 0.93 : 0.45), hit * (foe ? 0.82 : 0.36), o.wn * 0.7 / Math.max(0.7, e));
  // the edge light: the key's hue, a step over the figure's own value, a foe's leant to its ring's red
  const rim = unseen(Math.min(0.72, want + 0.16), e) * 0.62 * R.rim * tune.rim * (1 - gone), q = R === ROLES.elite ? 0.6 : foe ? 0.3 : 0;
  U.uFigRim.value.set(rim * (KEYC.r + ((R === ROLES.elite ? 1.9 : 1.7) - KEYC.r) * q), rim * (KEYC.g + ((R === ROLES.elite ? 0.85 : 0.72) - KEYC.g) * q), rim * (KEYC.b + ((R === ROLES.elite ? 0.3 : 0.6) - KEYC.b) * q));
  if (!foe && blow > 0) { const v = blow * unseen(0.7, e) * 2.6; U.uFigRim.value.x += v; U.uFigRim.value.y += v * 0.16; U.uFigRim.value.z += v * 0.12; }
  const wh = 0.55 + 0.45 * late, warm = R === ROLES.hero ? wh : 0.2 + 0.2 * late; { const c = Math.max(0.3, Math.min(1, 0.19 + 0.99 * late)), s = (t, i, b) => 1 + ((t + (i - t) * wh) * b - 1) * c; U.uFigSteel.value.set(s(TINT.x, IVORY.r, BACK[0]), s(TINT.y, IVORY.g, BACK[1]), s(TINT.z, IVORY.b, BACK[2])); }   // (steel's by the same share on everyone: a townsman's by a brazier was ice blue)
  if (at) { const l = lum(at.color) || 1, w = 0.7 * best / (best + 0.8 * now.sky + 0.5 * now.key); U.uFigFire.value.set(1 + (at.color.r / l - 1) * 0.7, 1 + (at.color.g / l - 1) * 0.7, 1 + (at.color.b / l - 1) * 0.7, w); } else U.uFigFire.value.w = 0;
  U.uFigTint.value.set(TINT.x + (IVORY.r - TINT.x) * warm, TINT.y + (IVORY.g - TINT.y) * warm, TINT.z + (IVORY.b - TINT.z) * warm);
  if (!low) {
    const E = 1 - Math.exp(-Math.max(dt, 0.001) * 6);
    if (at) { _v.set(at.position.x - a.x, at.position.y - y - tall * 0.5, at.position.z - a.z).normalize().transformDirection(camera.matrixWorldInverse); const j = Math.min(0.5 / e, best * 0.16) / Math.max(1e-3, lum(at.color));
      if (F.gs === 0 || dt <= 0) { F.lamp.set(_v.x, _v.y, _v.z, 1); F.lampC.set(at.color.r * j, at.color.g * j, at.color.b * j); F.gs = 1; }
      else { F.lamp.x += (_v.x - F.lamp.x) * E; F.lamp.y += (_v.y - F.lamp.y) * E; F.lamp.z += (_v.z - F.lamp.z) * E; F.lampC.x += (at.color.r * j - F.lampC.x) * E; F.lampC.y += (at.color.g * j - F.lampC.y) * E; F.lampC.z += (at.color.b * j - F.lampC.z) * E; } }
    else F.lampC.multiplyScalar(1 - E);
    U.uFigLamp.value.copy(F.lamp); U.uFigLampC.value.copy(F.lampC);
  }
  // through a wall: a little before its middle, along the camera's own line
  const one = F.one;
  if (one) {
    const see = R.see && F.bulk < 0.4 && (R === ROLES.hero || a.see) && o.op > 0.6 && !(a.mo && a.mo.fell >= 0); one.userData.see = !!see; one.userData.cast = f.sh;
    const s = one.material.uniforms; s.uAt.value.set(P.x, y + (a.air || 0) + tall * 0.5, P.z, 0.35 + 0.42 * Math.max(1, F.w * o.k / 0.5));
    if (see) { const c = R === ROLES.hero ? SEE.hero : R === ROLES.elite ? SEE.elite : SEE.foe, v = 0.46 * tune.see; s.uTint.value.set(c[0] * v / e, c[1] * v / e, c[2] * v / e, 0.8); s.uLit.value.y = 1.8 / tall; s.uLit.value.x = 0.9 * unseen(Math.max(0.42, want), e) / Math.max(0.12, F.T.alb) * tune.see; }
  }
  stand(f, a, o, y, grd(0.7));
}

// ── at everybody's feet: one draw ───────────────────────────────────────────────────────────────────────────────────
// premultiplied: what it adds (a ring's light) over the floor times what it lets through. A shadow adds nothing
const MOST = 96, D = { p: new Float32Array(MOST * 4), s: new Float32Array(MOST * 4), f: new Float32Array(MOST * 4), b: new Float32Array(MOST * 4), k: new Float32Array(MOST * 4), r: new Float32Array(MOST * 4) };
let nDecal = 0, decal = null, under = null, decalIn = null;
const slots = new Map(), rings = new Float32Array(MOST), floors = new Float32Array(MOST), MAN_K = 1.08;   // (MAN_K: units a model unit, a man of the usual height)
const set4 = (A, i, x, y, z, w) => { i *= 4; A[i] = x; A[i + 1] = y; A[i + 2] = z; A[i + 3] = w; };
/** one figure's (floor: the light off the ground under it) */
function stand(f, a, o, y, floor) {
  if (nDecal >= MOST) return;
  const F = f.fig, i = nDecal, air = Math.max(0, f.root.position.y - y + (f.figMin || 0)), t = tiles.tileAt(a.x, a.z); if (t && t.water && !(tiles.getHeight(a.x, a.z) > (t.waterSurface ?? -1e9))) return;
  nDecal++; slots.set(a.key, i);
  const w = Math.max(0.3, F.w * o.k), d = Math.max(0.3, F.d * o.k), P = f.root.position, X = a.x + 0.6 * (P.x - a.x), Z = a.z + 0.6 * (P.z - a.z);   // (a lunge carries its ring most of the way)
  let ax, az, bx, bz, r = 0.42 * o.k / MAN_K, fl = 0, fr = 0, lx = 0, lz = 0, rx = 0, rz = 0;
  if (F.man) {
    const h = F.hips.matrixWorld.elements, q = F.head.matrixWorld.elements, l = F.feet[0].matrixWorld.elements, v = F.feet[1].matrixWorld.elements, up = (e) => Math.max(0, 1 - Math.max(0, e[13] - y - 0.14 * o.k) / (0.32 * o.k));
    ax = h[12] - X; az = h[14] - Z; bx = q[12] - X; bz = q[14] - Z; lx = l[12] - X; lz = l[14] - Z; rx = v[12] - X; rz = v[14] - Z; fl = up(l); fr = up(v);
    // (up on its feet, the body's shade is where its feet are, not under a head leant forward)
    const lie = 1 - Math.min(1, Math.max(0, (q[13] - y) / (0.8 * o.k))); ax += ((lx + rx) / 2 - ax) * (1 - lie); az += ((lz + rz) / 2 - az) * (1 - lie); bx = ax + (bx - ax) * lie; bz = az + (bz - az) * lie;
    r *= 1 - 0.15 * lie;
  } else {                                                      // (a beast: along its length)
    const s = Math.sin(f.yaw || 0), c = Math.cos(f.yaw || 0), h = Math.max(0, d - w) * 0.75; r = Math.min(w, d) * 0.95; ax = P.x - X + s * h; az = P.z - Z + c * h; bx = P.x - X - s * h; bz = P.z - Z - c * h;
  }
  const R = F.role === ROLES.boss ? 1.12 : 1, hi = Math.max(0, 1 - air / 2.2) * Math.max(0, Math.min(1, 1.25 - (y - P.y) / 0.8)), al = o.op * tune.blob * hi; r *= R * (1 + 0.35 * air);
  put(i, X, y, Z, Math.max(0.95, r * 2.1 + Math.max(Math.hypot(ax, az), Math.hypot(bx, bz))));
  const q = al * (air > 0.25 ? 0 : 0.62); set4(D.f, i, lx, lz, rx, rz); set4(D.b, i, ax, az, bx, bz); set4(D.k, i, r, 0.5 * al, q * fl, q * fr); set4(D.r, i, 0, 0, 0, 0);
  D.s[i * 4 + 2] = F.one && F.one.userData.see ? 1 : 0; D.s[i * 4 + 3] = Math.max(0.85, Math.min(3.2, F.man ? o.k / MAN_K : Math.max(1, Math.min(w, d) / 0.42))); rings[i] = F.role.ring; floors[i] = F.role === ROLES.hero ? 0 : floor;
}
/** its place, and the floor's slope there @param {number} i */
function put(i, x, y, z, size) {
  const q = 0.35, sx = (tiles.getHeight(x + q, z) - tiles.getHeight(x - q, z)) / (2 * q), sz = (tiles.getHeight(x, z + q) - tiles.getHeight(x, z - q)) / (2 * q), ok = Math.abs(sx) < 0.8 && Math.abs(sz) < 0.8;   // (a wall's foot is no slope)
  set4(D.p, i, x, y + 0.028, z, size); D.s[i * 4] = ok ? sx : 0; D.s[i * 4 + 1] = ok ? sz : 0; D.s[i * 4 + 2] = 0;
}
/** a side's ring, on the figure's own quad (or one of its own, under a figure still a sprite) @param {{ x: number, z: number, col: number[], a: number, who?: any, two?: boolean }} r */
export function figRing(r) {
  let i = r.who === undefined ? undefined : slots.get(r.who);
  if (i === undefined) { if (nDecal >= MOST) return; i = nDecal++; put(i, r.x, tiles.getHeight(r.x, r.z), r.z, 0.95); set4(D.f, i, 0, 0, 0, 0); set4(D.b, i, 0, 0, 0, 0); set4(D.k, i, 1, 0, 0, 0); D.s[i * 4 + 3] = 1; rings[i] = 0.8; floors[i] = 0; }
  _c.setRGB(r.col[0] / 255, r.col[1] / 255, r.col[2] / 255, THREE.SRGBColorSpace);
  // (told by its colour's strongest channel against the floor: over fire, holy ground or pale stone a fixed one was lost. The hero's as it was)
  const v = Math.max((1.25 * r.a * rings[i] * tune.ring) / now.e, r.a * (rings[i] > 0.7 ? 2 : 1.5) * floors[i] / Math.max(0.2, _c.r, _c.g, _c.b)); set4(D.r, i, _c.r * v, _c.g * v, _c.b * v, Math.min(1, r.a * 1.3) * (0.4 + 0.6 * rings[i]) * (r.two ? -1 : 1)); D.p[i * 4 + 3] = Math.max(D.p[i * 4 + 3], 0.72 * D.s[i * 4 + 3]);
}
/** everything at everybody's feet handed to the GPU, once they all stand */
export function figFlush() {
  slots.clear();
  if (!decal) {
    const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(2, 2); g.setAttribute('position', q.attributes.position); g.setIndex(q.index); decalIn = {};
    for (const k in D) { const at = new THREE.InstancedBufferAttribute(D[k], 4); at.setUsage(THREE.DynamicDrawUsage); decalIn[k] = at; g.setAttribute('i' + k.toUpperCase(), at); }
    const mat = (through) => new THREE.ShaderMaterial({ name: through ? 'FigFeetThrough' : 'FigFeet', transparent: !through, ...(through ? { depthFunc: THREE.GreaterDepth, defines: { THROUGH: 1 } } : null), depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: /* glsl */ `attribute vec4 iP, iS, iF, iB, iK, iR; varying vec2 vQ; varying vec4 vF, vB, vK, vR; varying float vS;
void main() { vQ = vec2( position.x, - position.y ) * iP.w; vF = iF; vB = iB; vK = iK; vR = iR; vS = iS.w;
  gl_Position = projectionMatrix * viewMatrix * vec4( iP.x + vQ.x, iP.y + dot( vQ, iS.xy ), iP.z + vQ.y, 1.0 );
#ifdef THROUGH
  if ( iS.z < 0.5 ) gl_Position = vec4( 2.0, 2.0, 2.0, 1.0 ); else { vec4 m = viewMatrix * vec4( iP.x, iP.y + 0.9, iP.z, 1.0 ), a = projectionMatrix * vec4( m.xy, m.z + 0.8, 1.0 ); gl_Position.z = a.z / a.w * gl_Position.w; }
#endif
}`,
      fragmentShader: /* glsl */ `varying vec2 vQ; varying vec4 vF, vB, vK, vR; varying float vS;
void main() {
  vec2 ba = vB.zw - vB.xy, pa = vQ - vB.xy; float h = clamp( dot( pa, ba ) / max( dot( ba, ba ), 1e-5 ), 0.0, 1.0 ), d = length( pa - ba * h ) / vK.x;
  float body = vK.y * exp( - d * d * 1.5 );
  vec2 l = vQ - vF.xy, r = vQ - vF.zw; float s2 = 0.021 * max( 1.0, vK.x * vK.x * 5.6 );
  float let_ = ( 1.0 - body ) * ( 1.0 - vK.z * exp( - dot( l, l ) / s2 ) ) * ( 1.0 - vK.w * exp( - dot( r, r ) / s2 ) );
  vec3 add = vec3( 0.0 );
  if ( vR.a != 0.0 ) {
    // the side's ring: a thin line cut into the floor, its near arc clear and its far one behind the legs faint
    float q = length( vQ ) / vS, w = fwidth( q ) + 0.004, two = step( vR.a, 0.0 ), a = abs( vR.a );
    float line = 1.0 - smoothstep( 0.021, 0.021 + w, abs( q - 0.53 ) ), in2 = two * ( 1.0 - smoothstep( 0.011, 0.011 + w, abs( q - 0.455 ) ) );
    float near = mix( 0.45, 1.0, smoothstep( -0.75, 0.55, ( vQ.x + vQ.y ) * 0.7071 / max( q * vS, 1e-3 ) ) ), on = max( line, in2 * 0.8 ) * near, groove = ( 1.0 - smoothstep( 0.02, 0.075, abs( q - 0.53 ) ) ) * near;
    add = vR.rgb * on; let_ *= ( 1.0 - 0.44 * a * groove ) * ( 1.0 - 0.55 * a * on );
    add += vR.rgb * 0.07 * near * smoothstep( 0.2, 0.5, q ) * ( 1.0 - smoothstep( 0.5, 0.53, q ) );
  }
  gl_FragColor = vec4( add, 1.0 - let_ )
#ifdef THROUGH
    * 0.55
#endif
    ;
}` });
    decal = new THREE.Mesh(g, mat(false)); decal.name = 'ember:feet'; decal.frustumCulled = false; decal.renderOrder = 1.5;   // (over the effects' marks: whose side a man's on isn't lost in holy ground)
    // (the ring and the shade under the ones who show through a wall, through it too: in the opaque list, before the figures)
    under = new THREE.Mesh(g, mat(true)); under.name = 'ember:feet-through'; under.frustumCulled = false; under.renderOrder = 1;
  }
  if (decal.parent !== scene && scene) scene.add(decal, under);
  under.visible = false; for (let i = 0; i < nDecal; i++) if (D.s[i * 4 + 2]) { under.visible = true; break; }
  decal.visible = nDecal > 0; decal.geometry.instanceCount = nDecal;
  for (const k in decalIn) { const at = decalIn[k]; at.clearUpdateRanges(); at.addUpdateRange(0, nDecal * 4); at.needsUpdate = nDecal > 0; }
}
/** the figure pieces the visibility checks leave out @param {(o: any) => void} skip */
export const figSkip = (skip) => { if (decal) { skip(decal); skip(under); } };

// ── the windows' figures: the same material under the room's own lights (the bag, creation, the portraits) ────────────
/** @param {any} fig figure.js build's, dressed (figDress) */
export function figStudio(fig) {
  const U = uniformsOf(); U.uFigAt.value.set(0, 0, 0, 0.5); U.uFigF.value.set(0.08, 0.08, 1, 1); U.uFigV.value.set(0.7, 1.05, 0.3, 0.9); U.uFigT.value.set(0.22, 0.22, 0.24, 0.24); U.uFigRim.value.set(0.16, 0.13, 0.1);
  fig.root.traverse((o) => {
    const m = o.isMesh && o.material; if (!m || !m.isMeshStandardMaterial || /Eyes/.test(o.name) || (o.userData.glow && !m.userData.rarity)) return;
    const c = (o.material = m.clone()), add = m.userData.rarity || 0; if (!add) { c.emissive = c.map ? new THREE.Color(0xffe9d2) : c.color.clone(); c.emissiveMap = c.map || null; }
    if (add) { c.roughness = 1; c.metalness = 0; return; }     // (a rare piece keeps its light, and its pulse, as gear.js set it)
    figPaint(c, U, 0);
  });
}
/** (for checks) */
export const figStats = (figs) => ({ feet: nDecal, e: +now.e.toFixed(2), sky: +now.sky.toFixed(2), key: +now.key.toFixed(2), of: [...figs].filter((f) => f.root.visible && f.fig).map((f) => ({ n: f.name, alb: +f.fig.T.alb.toFixed(2), ground: +f.fig.ground.toFixed(3), F: f.fig.U.uFigF.value.toArray().map((v) => +v.toFixed(2)), see: !!(f.fig.one && f.fig.one.userData.see), T: f.fig.U.uFigT.value.toArray().map((v) => +v.toFixed(3)) })) });
