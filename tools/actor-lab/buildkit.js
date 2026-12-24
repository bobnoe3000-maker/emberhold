// buildkit.js — Emberfall's own building kit: procedural low-poly buildings authored
// in code (no third-party models), in three art-direction options. Every building is
// composed from a few parts — stone/plaster/plank walls with course textures, timber
// framing, gable / hip / conical roofs in slate, thatch or lead, lit windows, doors,
// chimneys, crenellations, buttresses, signs, banners — and baked by envlab.js
// exactly like the KayKit models (albedo, normals, depth key, shadow, lit windows).
//
// Units: 1 unit = 10 game tiles; the 56 px knight stands ~0.57 units tall, so a door
// is ~0.5 and a storey ~0.55 (grounded, not chibi). Meshes flagged userData.glow are
// window glass (baked emissive).
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

// ── deterministic rng for texture + detail variation ────────────────────────
function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const shade = (c, k) => c.map((v) => Math.max(0, Math.min(255, Math.round(v * k))));
const css = (c) => `rgb(${c[0]},${c[1]},${c[2]})`;

// ── procedural textures (64 px tiles, nearest-filtered; one tile ≈ TEX_UNITS units) ──
const TEX_UNITS = 0.5;
const texCache = new Map();
function tex(kind, base, seed = 1, alt) {
  const key = kind + base + seed + (alt || '');
  if (texCache.has(key)) return texCache.get(key);
  const S = 64, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'), r = rng(seed * 977 + kind.length);
  const b = hex(base), a2 = alt ? hex(alt) : shade(b, 0.62);
  x.fillStyle = css(b); x.fillRect(0, 0, S, S);
  const rect = (col, X, Y, W, H) => { x.fillStyle = css(col); x.fillRect(X, Y, W, H); };
  if (kind === 'ashlar' || kind === 'rubble' || kind === 'field') {         // stone courses
    const ch = kind === 'ashlar' ? 11 : kind === 'rubble' ? 8 : 9;
    for (let y = 0; y < S; y += ch) {
      let X = -((y / ch) % 2) * (kind === 'ashlar' ? 11 : 6) - r() * 4;
      while (X < S) {
        const w = kind === 'ashlar' ? 22 : 8 + r() * 14, k = 0.86 + r() * 0.26;
        rect(shade(b, k), X + 1, y + 1, w - 1, ch - 1);
        rect(shade(b, k * 1.12), X + 1, y + 1, w - 1, 1);                // lit top edge
        X += w;
      }
      rect(a2, 0, y, S, 1);
    }
  } else if (kind === 'plaster') {
    for (let i = 0; i < 26; i++) { const k = 0.9 + r() * 0.16; rect(shade(b, k), r() * S, r() * S, 4 + r() * 14, 3 + r() * 8); }
    for (let i = 0; i < 6; i++) rect(shade(b, 0.8), r() * S, S - 6 - r() * 10, 2 + r() * 6, 10);       // damp stains low down
  } else if (kind === 'planks') {
    for (let X = 0; X < S; X += 8) { rect(shade(b, 0.85 + r() * 0.25), X, 0, 7, S); rect(a2, X + 7, 0, 1, S); if (r() < 0.5) rect(shade(b, 0.7), X + 3, r() * S, 1, 3); }
  } else if (kind === 'slate' || kind === 'lead') {                         // roof courses, staggered
    const ch = kind === 'slate' ? 6 : 16;
    for (let y = 0; y < S; y += ch) {
      let X = ((y / ch) % 2) * 5;
      for (; X < S + 10; X += kind === 'slate' ? 10 : 16) { rect(shade(b, 0.82 + r() * 0.28), X, y, (kind === 'slate' ? 9 : 15), ch - 1); }
      rect(a2, 0, y + ch - 1, S, 1);
    }
  } else if (kind === 'thatch') {
    for (let y = 0; y < S; y += 10) { rect(shade(b, 0.7), 0, y + 9, S, 1); }
    for (let i = 0; i < 260; i++) { const X = r() * S, Y = r() * S; rect(shade(b, 0.78 + r() * 0.4), X, Y, 1, 3 + r() * 5); }
  } else if (kind === 'tile') {                                              // clay tiles (critic pass 11c): rounded, each its own tone
    for (let y = 0; y < S; y += 8) {
      let X = ((y / 8) % 2) * 5 - 2;
      for (; X < S + 10; X += 10) {
        const k = 0.66 + r() * 0.56;
        rect(shade(b, k), X, y, 9, 7);
        rect(shade(b, k * 1.22), X + 1, y + 5, 7, 2);                       // the lit lip of the tile
        rect(shade(b, k * 0.8), X, y, 1, 7);                                 // its shaded flank
      }
      rect(a2, 0, y + 7, S, 1);                                              // the course's shadow line
    }
  } else if (kind === 'shingle') {
    for (let y = 0; y < S; y += 8) { let X = ((y / 8) % 2) * 4; for (; X < S; X += 8) rect(shade(b, 0.8 + r() * 0.3), X, y, 7, 7); rect(a2, 0, y + 7, S, 1); }
  } else if (kind === 'palisade') {
    for (let X = 0; X < S; X += 10) { rect(shade(b, 0.85 + r() * 0.2), X, 0, 9, S); rect(shade(b, 1.12), X + 1, 0, 2, S); rect(a2, X + 9, 0, 1, S); }
  } else if (kind === 'weather') {                                           // weatherboarding: horizontal boards, each lapped over the one below
    for (let y = 0; y < S; y += 8) {
      let X = -r() * 30;
      while (X < S) { const w = 22 + r() * 26, k = 0.8 + r() * 0.3; rect(shade(b, k), X, y, w, 8); rect(shade(b, k * 1.18), X, y, w, 1); rect(a2, X + w - 1, y, 1, 8); X += w; }
      rect(shade(b, 0.5), 0, y + 7, S, 1);                                   // the lap's shadow
    }
  }
  const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; texCache.set(key, t);
  return t;
}
const mat = (t, color) => new THREE.MeshStandardMaterial({ map: t || null, color: color ? new THREE.Color(color) : 0xffffff });

// box with UVs scaled to world size so textures keep one density everywhere
function box(w, h, d, m, x = 0, y = 0, z = 0, g) {
  const geo = new THREE.BoxGeometry(w, h, d), uv = geo.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) { const i = f * 4 + v; uv.setXY(i, uv.getX(i) * dims[f][0] / TEX_UNITS, uv.getY(i) * dims[f][1] / TEX_UNITS); }
  const mesh = new THREE.Mesh(geo, m); mesh.position.set(x, y + h / 2, z); if (g) g.add(mesh); return mesh;
}

// gable roof over a w (x) × d (z) rectangle, ridge along x, eaves at y0, rise `rise`
function gable(g, w, d, y0, rise, m, wallM, over = 0.08, thick = 0.05) {
  const W = w / 2 + over, D = d / 2 + over, pos = [], uvs = [], idx = [];
  const slope = Math.hypot(D, rise);
  const quad = (a, b, c, e, u1, v1) => { const n = pos.length / 3; pos.push(...a, ...b, ...c, ...e); uvs.push(0, 0, u1, 0, u1, v1, 0, v1); idx.push(n, n + 1, n + 2, n, n + 2, n + 3); };
  quad([-W, y0, D], [W, y0, D], [W, y0 + rise, 0], [-W, y0 + rise, 0], 2 * W / TEX_UNITS, slope / TEX_UNITS);   // front slope
  quad([W, y0, -D], [-W, y0, -D], [-W, y0 + rise, 0], [W, y0 + rise, 0], 2 * W / TEX_UNITS, slope / TEX_UNITS);  // back slope
  // underside thickness strip along the eaves
  quad([-W, y0 - thick, D], [W, y0 - thick, D], [W, y0, D], [-W, y0, D], 2 * W / TEX_UNITS, 0.1);
  quad([W, y0 - thick, -D], [-W, y0 - thick, -D], [-W, y0, -D], [W, y0, -D], 2 * W / TEX_UNITS, 0.1);
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); geo.setIndex(idx); geo.computeVertexNormals();
  const roof = new THREE.Mesh(geo, m); roof.material.side = THREE.DoubleSide; g.add(roof);
  // gable end triangles in the wall material
  const tp = [], tu = [];
  for (const sx of [-1, 1]) { const X = sx * (w / 2); tp.push(X, y0, -d / 2, X, y0, d / 2, X, y0 + rise * (d / 2) / D, 0); tu.push(0, 0, d / TEX_UNITS, 0, d / 2 / TEX_UNITS, rise / TEX_UNITS); }
  const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute(tp, 3)); tg.setAttribute('uv', new THREE.Float32BufferAttribute(tu, 2)); tg.computeVertexNormals();
  const tri = new THREE.Mesh(tg, wallM.clone()); tri.material.side = THREE.DoubleSide; g.add(tri);
  return roof;
}
function pyramid(g, w, y0, rise, m, sides = 4, over = 0.08) {
  const c = new THREE.Mesh(new THREE.ConeGeometry((w / 2 + over) * (sides === 4 ? Math.SQRT2 : 1), rise, sides, 1), m);
  c.position.y = y0 + rise / 2; if (sides === 4) c.rotation.y = Math.PI / 4; g.add(c); return c;
}

// window on a wall face: frame + glowing glass (+ optional pointed head / shutters)
function windowOn(g, S, face, u, y, w = 0.12, h = 0.16, opt = {}) {
  const { wallW, wallD } = face, t = 0.025;
  const place = (mesh, off) => {
    if (face.side === 'z') { mesh.position.set(u, y, wallD / 2 + off); }
    else { mesh.position.set(wallW / 2 + off, y, u); mesh.rotation.y = Math.PI / 2; }
    g.add(mesh);
  };
  const frame = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, h + 0.04, t), S.m.trim); place(frame, 0.004);
  const lit = opt.lit ?? S.rnd() < 0.65;                 // not every window is lit
  const glass = new THREE.Mesh(new THREE.BoxGeometry(w, h, t), lit ? S.m.glass : S.m.dark); glass.userData.glow = lit; place(glass, 0.012);
  const bar = new THREE.Mesh(new THREE.BoxGeometry(0.014, h, t), S.m.trim); place(bar, 0.02);
  if (opt.pointed) { const p = new THREE.Mesh(new THREE.ConeGeometry(w / 2 + 0.02, 0.09, 4, 1), S.m.trim); p.rotation.z = 0; p.scale.z = 0.25; place(p, 0.004); p.position.y = y + h / 2 + 0.045; p.rotation.y += Math.PI / 4; }
  if (opt.flowers) flowerBox(g, S, place, face, u, y - h / 2 - 0.03, w);
  if (opt.shutters) for (const sx of [-1, 1]) { const sh = new THREE.Mesh(new THREE.BoxGeometry(w * 0.5, h + 0.02, t), S.m.shutter); place(sh, 0.01); if (face.side === 'z') sh.position.x += sx * (w * 0.78); else sh.position.z += sx * (w * 0.78); }
}
// Thornwick's dressing (critic pass 11j, scored against the owner's reference: its walls carry flower boxes and ivy,
// ours were bare). On its own stream (S.frnd), so no window's light changes; tagged `dress`, so no footprint grows.
const FLOWER = ['#9a3a50', '#c8c0c8', '#b89040', '#7a5098', '#a85a34'], LEAF = ['#2e4420', '#3a5226', '#46602a'];
const dressMats = new Map(), dressMat = (c) => { if (!dressMats.has(c)) dressMats.set(c, flat(c)); return dressMats.get(c); };
function dress(mesh) { mesh.userData.dress = true; return mesh; }
/** dress that the bake frames all the same (envlab.js): what stands over the footprint, a great tree's crown */
function overhang(mesh) { mesh.userData.dress = mesh.userData.frame = true; return mesh; }
function flowerBox(g, S, place, face, u, y, w) {
  const r = S.frnd, along = (mesh, du) => { if (face.side === 'z') mesh.position.x += du; else mesh.position.z += du; };
  const trough = dress(new THREE.Mesh(new THREE.BoxGeometry(w + 0.05, 0.035, 0.045), S.m.wood)); place(trough, 0.03); trough.position.y = y;
  const pal = FLOWER[(r() * FLOWER.length) | 0];
  for (let i = 0; i < 7; i++) {
    const du = -w / 2 - 0.01 + ((w + 0.02) * (i + 0.5)) / 7;
    const l = dress(new THREE.Mesh(new THREE.IcosahedronGeometry(0.026 + r() * 0.01, 0), dressMat(LEAF[(r() * 3) | 0]))); place(l, 0.04 + r() * 0.012); l.position.y = y + 0.026; along(l, du);
    if (r() < 0.5) { const t = dress(new THREE.Mesh(new THREE.IcosahedronGeometry(0.02, 0), dressMat(LEAF[(r() * 3) | 0]))); place(t, 0.055); t.position.y = y - 0.03 - r() * 0.03; along(t, du); }   // trailing over the front
    const f = dress(new THREE.Mesh(new THREE.IcosahedronGeometry(0.019 + r() * 0.007, 0), dressMat(r() < 0.7 ? pal : FLOWER[(r() * FLOWER.length) | 0]))); place(f, 0.05 + r() * 0.015); f.position.y = y + 0.045 + r() * 0.02; along(f, du + (r() - 0.5) * 0.02);
  }
}
// ivy up a wall from the ground near a corner: leaf clumps hugging the face, thinning as they climb
function ivy(g, S, face, u, top) {
  const r = S.frnd, out = (face.side === 'z' ? face.wallD : face.wallW) / 2;
  for (let i = 0, n = 26 + ((r() * 10) | 0); i < n; i++) {
    const t = i / n, y = t * top, spread = 0.12 * (1 - t * 0.6), du = u + (r() - 0.5) * spread * 2;
    const l = dress(new THREE.Mesh(new THREE.IcosahedronGeometry(0.045 * (1 - t * 0.4) + r() * 0.012, 0), dressMat(LEAF[(r() * 3) | 0])));
    if (face.side === 'z') l.position.set(du, y + 0.02, out + 0.012); else l.position.set(out + 0.012, y + 0.02, du);
    l.scale.set(face.side === 'z' ? 1 : 0.45, 1, face.side === 'z' ? 0.45 : 1); g.add(l);
  }
}
function doorOn(g, S, face, u, w = 0.2, h = 0.42, arch = true) {
  const t = 0.03, d = new THREE.Mesh(new THREE.BoxGeometry(w, h, t), S.m.door), fr = new THREE.Mesh(new THREE.BoxGeometry(w + 0.05, h + 0.04, t * 0.8), S.m.trim);
  for (const [mesh, off] of [[fr, 0.004], [d, 0.014]]) {
    if (face.side === 'z') mesh.position.set(u, h / 2, face.wallD / 2 + off); else { mesh.position.set(face.wallW / 2 + off, h / 2, u); mesh.rotation.y = Math.PI / 2; }
    g.add(mesh);
  }
  if (arch) { const a = new THREE.Mesh(new THREE.CylinderGeometry(w / 2 + 0.025, w / 2 + 0.025, t * 0.8, 10, 1, false, 0, Math.PI), S.m.trim); a.rotation.x = Math.PI / 2; a.rotation.z = Math.PI / 2;
    if (face.side === 'z') { a.position.set(u, h, face.wallD / 2 + 0.004); a.rotation.set(Math.PI / 2, 0, Math.PI / 2); } else { a.position.set(face.wallW / 2 + 0.004, h, u); a.rotation.set(0, 0, 0); a.rotation.x = Math.PI / 2; a.rotation.y = Math.PI / 2; a.rotation.z = 0; }
    g.add(a); }
}
// timber framing on a wall face between y0..y1: posts, rails, braces
function timber(g, S, face, y0, y1, n = 3, braces = true) {
  const t = 0.03, span = face.side === 'z' ? face.wallW : face.wallD, out = (face.side === 'z' ? face.wallD : face.wallW) / 2 + 0.012;
  const add = (w, h, u, y, rot = 0) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, t), S.m.beam);
    if (face.side === 'z') { b.position.set(u, y, out); b.rotation.z = rot; } else { b.position.set(out, y, u); b.rotation.y = Math.PI / 2; b.rotation.x = -rot; b.rotation.order = 'YXZ'; b.rotation.set(0, Math.PI / 2, 0); b.rotateZ(rot); }
    g.add(b); };
  for (let i = 0; i <= n; i++) add(0.04, y1 - y0, -span / 2 + (span * i) / n, (y0 + y1) / 2);
  add(span + 0.02, 0.04, 0, y0 + 0.02); add(span + 0.02, 0.04, 0, y1 - 0.02); add(span, 0.035, 0, (y0 + y1) / 2);
  if (braces) for (let i = 0; i < n; i += 2) { const cw = span / n, len = Math.hypot(cw, (y1 - y0) / 2); add(0.035, len, -span / 2 + cw * (i + 0.5), y0 + (y1 - y0) * 0.25, Math.atan2(cw, (y1 - y0) / 2) * (i % 4 ? 1 : -1)); }
}
function chimney(g, S, x, z, y0, h) { box(0.1, h, 0.1, S.m.stone, x, y0, z, g); box(0.13, 0.03, 0.13, S.m.stoneDark, x, y0 + h, z, g); }
function crenels(g, S, w, d, y, m = S.m.stone, size = 0.07) {
  const step = size * 2;
  for (let x = -w / 2 + size / 2; x <= w / 2; x += step) for (const z of [-d / 2 + size / 2, d / 2 - size / 2]) box(size, size, size, m, x, y, z, g);
  for (let z = -d / 2 + size / 2 + step; z <= d / 2 - step; z += step) for (const x of [-w / 2 + size / 2, w / 2 - size / 2]) box(size, size, size, m, x, y, z, g);
}
function banner(g, S, x, y, z, side = 'z', h = 0.3) {
  const b = new THREE.Mesh(new THREE.BoxGeometry(0.1, h, 0.012), S.m.banner); b.userData.cloth = { top: h / 2, h };   // (cloth: it hangs; the AAA look bends it, tools/render3d/look/banners.js)
  if (side === 'z') b.position.set(x, y - h / 2, z); else { b.position.set(x, y - h / 2, z); b.rotation.y = Math.PI / 2; }
  g.add(b); const p = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.015, 0.015), S.m.trim); p.position.set(b.position.x, y, b.position.z); p.rotation.y = b.rotation.y; g.add(p);
}
function sign(g, S, x, y, z) {
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, 0.16), S.m.trim); arm.position.set(x, y, z + 0.08); g.add(arm);
  const bd = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.1, 0.12), S.m.signboard); bd.position.set(x, y - 0.07, z + 0.12); g.add(bd);
}
function barrel(g, S, x, z) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.12, 8), S.m.wood); b.position.set(x, 0.06, z); g.add(b); const h = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.012, 8), S.m.trim); h.position.set(x, 0.09, z); g.add(h); }
function hay(g, S, x, z, r = 0.09) { const h = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.1, r * 1.3, 8), S.m.hay); h.position.set(x, r * 0.65, z); g.add(h); const c = new THREE.Mesh(new THREE.ConeGeometry(r * 1.05, r * 0.7, 8), S.m.hay); c.position.set(x, r * 1.3 + r * 0.35, z); g.add(c); }
function fenceRun(g, S, x0, z0, x1, z1) {
  const len = Math.hypot(x1 - x0, z1 - z0), n = Math.max(2, Math.round(len / 0.14)), ang = Math.atan2(x1 - x0, z1 - z0);
  for (let i = 0; i <= n; i++) { const t = i / n; box(0.025, 0.14, 0.025, S.m.wood, x0 + (x1 - x0) * t, 0, z0 + (z1 - z0) * t, g); }
  for (const y of [0.05, 0.11]) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.02, len), S.m.wood); r.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); r.rotation.y = ang; g.add(r); }
}

// ── the three art-direction options ──────────────────────────────────────────
// A · Timber & Slate: fieldstone ground floor, limewashed plaster over dark oak
//     framing, jettied upper storey, steep blue-grey slate. Paperback-D&D village.
// B · Thatch & Rubble: older, earthier. Rubble stone and wattle-and-daub, rough
//     posts, heavy thatch; timber palisades and a motte keep.
// C · Gothic Stone: cold dark ashlar, buttresses, pointed windows, steep lead roofs,
//     iron finials and blood-red banners. Closest to the dungeon's mood.
export const STYLES = {
  A: { key: 'A', name: 'Timber & Slate', lower: ['field', '#6c665c'], upper: ['plaster', '#cdbf9f'], roof: ['slate', '#434856'], roofRise: 1.05,
    wood: '#3a2c22', beam: '#2c2019', door: '#4a3526', trim: '#2a221d', banner: '#6b2226', hay: '#8a7a4c', signboard: '#5a4432', jetty: 0.04, timber: true },
  B: { key: 'B', name: 'Thatch & Rubble', lower: ['rubble', '#736955'], upper: ['plaster', '#a08c66'], roof: ['thatch', '#8a7446'], roofRise: 0.95,
    wood: '#4a3a2a', beam: '#3a2d22', door: '#503c2a', trim: '#33271e', banner: '#5a3a24', hay: '#8c7a48', signboard: '#5a4432', jetty: 0, timber: false, thatch: true },
  C: { key: 'C', name: 'Gothic Stone', lower: ['ashlar', '#4f4c58'], upper: ['ashlar', '#4f4c58'], roof: ['lead', '#2a2b33'], roofRise: 1.6,
    wood: '#34282a', beam: '#26201f', door: '#3a2a26', trim: '#1f1b20', banner: '#6e1c22', hay: '#7c6d45', signboard: '#4a3a33', jetty: 0, timber: false, gothic: true },
};
// Regional tones: every region's town keeps option A's SHAPES (so the shop, tavern,
// inn and temple read the same everywhere) and changes only materials and colour.
const A_SHAPE = { roofRise: 1.05, jetty: 0.04, timber: true };
Object.assign(STYLES, {
  // Hollow Vale: warm oak, limewash, slate. Critic pass 11 keeps its detail (the roofs laid in rounded tiles, each its
  // own tone; flower boxes and ivy) in the game's own dusky colours (the owner, 2026-10-03: the reference is for detail)
  vale:    { ...STYLES.A, key: 'vale', roof: ['tile', '#434856'], dress: true },
  fens:    { ...A_SHAPE, key: 'fens', lower: ['rubble', '#5b5f57'], upper: ['plaster', '#98a089'], roof: ['slate', '#363d36'],
             wood: '#35302a', beam: '#26231f', door: '#3d3a30', trim: '#1f201c', banner: '#3b5a4a', hay: '#6f6a46', signboard: '#4a463a' },  // damp, mossy, grey-green
  reach:   { ...A_SHAPE, key: 'reach', lower: ['field', '#4c4542'], upper: ['plaster', '#8c7d70'], roof: ['slate', '#5e3024'],
             wood: '#2a211d', beam: '#1b1613', door: '#3a2820', trim: '#191412', banner: '#7c2c18', hay: '#7a6a44', signboard: '#4a3226' },  // soot, ash, rust-red tile
  heights: { ...A_SHAPE, key: 'heights', lower: ['ashlar', '#8a8984'], upper: ['plaster', '#c9c7bf'], roof: ['slate', '#48536a'],
             wood: '#4a4038', beam: '#38312c', door: '#4a3e34', trim: '#28282c', banner: '#2c4a70', hay: '#8a8060', signboard: '#4a4a52' },  // pale limestone, cold blue slate
  // (v1.150) the Tidemark: Tollhaven's grey harbour stone, brick-red render above it, weathered red tile; the League's sea-green
  tidemark: { ...A_SHAPE, key: 'tidemark', lower: ['ashlar', '#6e7276'], upper: ['plaster', '#93705f'], roof: ['tile', '#6a3a30'],
             wood: '#3c3530', beam: '#2a2522', door: '#2f4a4c', trim: '#22252a', banner: '#2a5e5a', hay: '#8a7c56', signboard: '#3f4448' },  // salt-grey stone, red tile
  // (v1.167, world doc §3.8) the Greenwood: Rookstead, a clan steading. Dark oak framing over wattle in a dun limewash on a
  // footing of mossed rubble, turf on the roofs (the thatch's straw laid green-brown, a thick turf ridge), the clans'
  // ochre banners with a green band (`band`), antlers over the doors (`turf`: the roofs' and the homes' touches below)
  greenwood: { ...A_SHAPE, key: 'greenwood', lower: ['rubble', '#5a584a'], upper: ['plaster', '#a99d7e'], roof: ['thatch', '#566034'],
             wood: '#3e3024', beam: '#261c15', door: '#4a3424', trim: '#211a14', banner: '#a8742a', band: '#3c5a2c', hay: '#857646', signboard: '#4c3a28', turf: true },  // oak, wattle, turf
  // (docs/solmere-plan.md C2) Solmere: the empire's pale stone; its pieces draw from their own shared set (SOL, below), this
  // only for the kit's defaults
  solmere: { ...A_SHAPE, key: 'solmere', lower: ['ashlar', '#b4ab98'], upper: ['plaster', '#a2947c'], roof: ['tile', '#8a5a44'],
             wood: '#5c4a38', beam: '#2e241c', door: '#2c2420', trim: '#cfc6b2', banner: '#7a3428', hay: '#8a7a4c', signboard: '#4a3a2a' },
});
function kit(style, seed = 1) {
  const s = STYLES[style], g = new THREE.Group();
  const m = {
    lower: mat(tex(s.lower[0], s.lower[1], seed)), upper: mat(tex(s.upper[0], s.upper[1], seed + 1)),
    roof: mat(tex(s.roof[0], s.roof[1], seed + 2)), stone: mat(tex(s.lower[0] === 'ashlar' ? 'ashlar' : 'field', s.lower[1], seed + 3)),
    stoneDark: mat(null, shade(hex(s.lower[1]), 0.6).reduce((a, v) => a + v.toString(16).padStart(2, '0'), '#')),
    wood: mat(tex('planks', s.wood, seed + 4)), beam: mat(null, s.beam), door: mat(tex('planks', s.door, seed + 5)), trim: mat(null, s.trim),
    glass: mat(null, '#e0a050'), dark: mat(null, '#1c1a22'), paper: mat(null, '#b8ad92'), banner: mat(null, s.banner), hay: mat(tex('thatch', s.hay, seed + 6)), signboard: mat(null, s.signboard),
    palisade: mat(tex('palisade', s.wood, seed + 7)), shutter: mat(tex('planks', s.shutter || s.wood, seed + 9)),
    ashlar: mat(tex('ashlar', s.lower[1], seed + 8)),         // dressed stone (the temple, in every region)
  };
  return { S: { ...s, m, rnd: rng(seed * 31 + 7), frnd: rng(seed * 57 + 3) }, g };
}

// A walled storey block with windows on the two camera-facing sides (+z and +x).
function storeyBlock(S, g, w, d, y0, h, wallM, winRow, opts = {}) {
  const b = box(w, h, d, wallM, 0, y0, 0, g);
  const fz = { side: 'z', wallW: w, wallD: d }, fx = { side: 'x', wallW: w, wallD: d };
  if (winRow) {
    const nz = Math.max(1, Math.round(w / 0.32)), nx = Math.max(1, Math.round(d / 0.32));
    for (let i = 0; i < nz; i++) { const u = -w / 2 + (w * (i + 0.5)) / nz; if (opts.doorZ !== undefined && Math.abs(u - opts.doorZ) < 0.16) continue; windowOn(g, S, fz, u, y0 + h * 0.55, 0.11, 0.15, { pointed: S.gothic, shutters: !S.gothic && !S.thatch && i % 2 === 0, flowers: S.dress && S.frnd() < 0.45 }); }
    for (let i = 0; i < nx; i++) { const u = -d / 2 + (d * (i + 0.5)) / nx; windowOn(g, S, fx, u, y0 + h * 0.55, 0.11, 0.15, { pointed: S.gothic, flowers: S.dress && S.frnd() < 0.45 }); }
    // the two far faces too (mirrored groups), so a 90°-turned building still shows windows
    const back = new THREE.Group(); back.rotation.y = Math.PI; g.add(back);
    for (let i = 0; i < nz; i++) windowOn(back, S, fz, -w / 2 + (w * (i + 0.5)) / nz, y0 + h * 0.55, 0.11, 0.15, { pointed: S.gothic });
    for (let i = 0; i < nx; i++) windowOn(back, S, fx, -d / 2 + (d * (i + 0.5)) / nx, y0 + h * 0.55, 0.11, 0.15, { pointed: S.gothic });
  }
  if (S.dress && y0 < 0.01) for (const [f, span] of [[fz, w], [fx, d]]) if (S.frnd() < 0.5) ivy(g, S, f, (S.frnd() < 0.5 ? -1 : 1) * (span / 2 - 0.07), h * (0.6 + S.frnd() * 0.5));
  if (opts.timber && S.timber) {
    timber(g, S, fz, y0, y0 + h, Math.max(2, Math.round(w / 0.25))); timber(g, S, fx, y0, y0 + h, Math.max(2, Math.round(d / 0.25)));
    const back = new THREE.Group(); back.rotation.y = Math.PI; g.add(back);
    timber(back, S, fz, y0, y0 + h, Math.max(2, Math.round(w / 0.25))); timber(back, S, fx, y0, y0 + h, Math.max(2, Math.round(d / 0.25)));
  }
  return b;
}
function roofOver(S, g, w, d, y0, rise, alongX = true) {
  const r = new THREE.Group(); g.add(r);
  if (!alongX) r.rotation.y = Math.PI / 2;
  const [W, D] = alongX ? [w, d] : [d, w];
  gable(r, W, D, y0, rise * D / 2, S.m.roof, S.m.upper, S.thatch || S.turf ? 0.1 : 0.07, S.thatch || S.turf ? 0.09 : 0.04);
  if (S.turf) turfRidge(r, S, W, y0 + rise * D / 2);
  if (S.thatch) { const rr = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, W + 0.2, 8), S.m.roof); rr.rotation.z = Math.PI / 2; rr.position.y = y0 + rise * D / 2 + 0.01; r.add(rr); }
  if (S.gothic) { for (const sx of [-1, 1]) { const f = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.14, 4), S.m.trim); f.position.set(sx * W / 2, y0 + rise * D / 2 + 0.06, 0); r.add(f); } }
  if (S.key === 'heights') { snowCap(r, W, D, y0, rise, S.m.upper); g.userData.snowed = true; }   // (pass 14: every roof in the Heights under snow, not only the homes')
  return r;
}
// a turf roof's ridge (the Greenwood): the sod laid over the ridge thick and rounded, a shade darker than the slopes
const turfRidgeMats = new Map();
function turfRidge(r, S, W, y) {
  if (!turfRidgeMats.has(S.roof[1])) turfRidgeMats.set(S.roof[1], mat(tex('thatch', '#' + shade(hex(S.roof[1]), 0.8).map((v) => v.toString(16).padStart(2, '0')).join(''), 5)));
  const rr = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, W + 0.2, 8), turfRidgeMats.get(S.roof[1])); rr.rotation.z = Math.PI / 2; rr.scale.set(0.75, 1, 1); rr.position.y = y + 0.005; r.add(rr);
}
// a hipped roof over a w-square, its quarter-turn in the geometry: the bake measures a footprint from each
// mesh's box, and a rotated mesh's box (pyramid()) comes out √2 too wide
function hipRoof(g, w, y0, rise, m, over = 0.06) {
  const geo = new THREE.ConeGeometry((w / 2 + over) * Math.SQRT2, rise, 4, 1); geo.rotateY(Math.PI / 4);
  const c = new THREE.Mesh(geo, m); c.position.y = y0 + rise / 2; g.add(c); return c;
}
function buttresses(S, g, w, d, h) {
  for (let i = 0; i <= 2; i++) { const x = -w / 2 + (w * i) / 2; box(0.07, h * 0.75, 0.1, S.m.stone, x, 0, d / 2 + 0.04, g); }
  for (let i = 1; i <= 1; i++) box(0.1, h * 0.75, 0.07, S.m.stone, w / 2 + 0.04, 0, -d / 2 + (d * i) / 2, g);
}

// ── building types ───────────────────────────────────────────────────────────
const TYPES = {
  // a home: ONE storey (the owner, 2026-10-10: "Inns should be 2 story, homes and shops one story"). Its walls are
  // the region's: limewash over oak on a stone plinth in the Vale and the Fens, bare stone in the Reach and the Heights
  house(S, g, r) {
    const w = 0.72, d = 0.58, h1 = 0.52, framed = S.timber && (S.key === 'vale' || S.key === 'fens' || S.key === 'greenwood');
    if (framed) box(w + 0.03, 0.1, d + 0.03, S.m.stone, 0, 0, 0, g);              // the stone plinth under the framing
    storeyBlock(S, g, w, d, 0, h1, framed ? S.m.upper : S.m.lower, true, { doorZ: -0.12, timber: framed });
    doorOn(g, S, { side: 'z', wallW: w, wallD: d }, -0.12, 0.17, 0.36, !S.timber);
    roofOver(S, g, w, d, h1, S.roofRise * 1.1);
    chimney(g, S, w / 2 - 0.12, -d / 4, h1, 0.32 + S.roofRise * 0.2);
    regional(S, g, w, d, h1, S.roofRise * 1.1, r);
    if (S.gothic) buttresses(S, g, w, d, h1);
  },
  tavern(S, g, r) {
    const w = 1.0, d = 0.7, h1 = 0.55, h2 = 0.48;
    storeyBlock(S, g, w, d, 0, h1, S.m.lower, true, { doorZ: 0.05 });
    doorOn(g, S, { side: 'z', wallW: w, wallD: d }, 0.05, 0.22, 0.4, true);
    const j = S.jetty; storeyBlock(S, g, w + j * 2, d + j * 2, h1, h2, S.thatch ? S.m.lower : S.m.upper, true, { timber: true });
    roofOver(S, g, w + j * 2, d + j * 2, h1 + h2, S.roofRise);
    // back wing, lower, at right angles
    const wing = new THREE.Group(); wing.position.set(-0.3, 0, -0.55); g.add(wing);
    storeyBlock(S, wing, 0.5, 0.45, 0, 0.5, S.m.lower, false); roofOver(S, wing, 0.5, 0.45, 0.5, S.roofRise, false);
    chimney(g, S, 0.34, -0.12, h1 + h2, 0.45); chimney(g, S, -0.38, 0.1, h1 + h2, 0.4);
    sign(g, S, 0.32, 0.5, d / 2); barrel(g, S, 0.62, 0.3); barrel(g, S, 0.62, 0.16);
    // a covered porch over the door with trestle tables and two lanterns: the tavern spills outside
    const po = new THREE.Group(); po.position.set(0.12, 0, d / 2 + 0.17); g.add(po);
    for (const x of [-0.26, 0.4]) box(0.035, 0.42, 0.035, S.m.beam, x, 0, 0.14, po);
    const pr = box(0.76, 0.03, 0.36, S.m.roof, 0.07, 0.43, 0, po); pr.rotation.x = 0.3;
    for (const x of [-0.12, 0.26]) { box(0.16, 0.02, 0.1, S.m.wood, x, 0.1, 0.05, po); for (const lx of [-0.06, 0.06]) box(0.018, 0.1, 0.018, S.m.beam, x + lx, 0, 0.05, po); box(0.16, 0.015, 0.035, S.m.wood, x, 0.06, 0.12, po); }
    lantern(po, S, -0.26, 0.38, 0.17); lantern(po, S, 0.4, 0.38, 0.17);
    // notice board (the Lantern Guild's quests) beside the door: posts, board, pinned notes
    const nb = new THREE.Group(); nb.position.set(-0.46, 0, d / 2 + 0.1); g.add(nb);
    for (const sx of [-1, 1]) box(0.025, 0.34, 0.025, S.m.beam, sx * 0.13, 0, 0, nb);
    box(0.3, 0.18, 0.025, S.m.wood, 0, 0.14, 0, nb); box(0.34, 0.03, 0.06, S.m.roof, 0, 0.33, 0, nb);
    for (const [x, y] of [[-0.08, 0.26], [0.02, 0.2], [0.09, 0.25], [-0.03, 0.16], [0.08, 0.16]]) box(0.05, 0.06, 0.03, S.m.paper, x, y, 0.004, nb);
    if (S.gothic) buttresses(S, g, w, d, h1);
  },
  // the inn: TWO storeys (the owner, 2026-10-10), the rooms upstairs under dormers
  inn(S, g, r) {
    const w = 1.2, d = 0.66, h = [0.54, 0.48];
    let y = 0; h.forEach((hh, i) => { storeyBlock(S, g, w + (i ? S.jetty * 2 : 0), d + (i ? S.jetty * 2 : 0), y, hh, i ? (S.thatch ? S.m.lower : S.m.upper) : S.m.lower, true, { doorZ: 0.3, timber: i > 0 }); y += hh; });
    doorOn(g, S, { side: 'z', wallW: w, wallD: d }, 0.3, 0.24, 0.42, true);
    roofOver(S, g, w + S.jetty * 2, d + S.jetty * 2, y, S.roofRise);
    // dormers on the front slope
    for (const x of [-0.3, 0.3]) { const dm = new THREE.Group(); dm.position.set(x, y + 0.05, d / 4); g.add(dm); storeyBlock(S, dm, 0.2, 0.2, 0, 0.16, S.m.upper, false); windowOn(dm, S, { side: 'z', wallW: 0.2, wallD: 0.2 }, 0, 0.09, 0.09, 0.1); roofOver(S, dm, 0.2, 0.22, 0.16, S.roofRise, false); }
    chimney(g, S, -0.5, 0, y, 0.42); chimney(g, S, 0.52, -0.1, y, 0.38);
    // stable lean-to on the right
    const st = new THREE.Group(); st.position.set(w / 2 + 0.22, 0, 0.05); g.add(st);
    for (const [x, z] of [[-0.18, 0.28], [0.18, 0.28], [0.18, -0.25]]) box(0.04, 0.4, 0.04, S.m.beam, x, 0, z, st);
    const lean = box(0.46, 0.04, 0.62, S.m.roof, 0, 0.42, 0, st); lean.rotation.x = 0.0; lean.rotation.z = -0.25;
    hay(st, S, 0.05, 0.05, 0.08);
    sign(g, S, -0.2, 0.52, d / 2);
  },
  // the shop: ONE storey (the owner, 2026-10-10), a broad shopfront under a deep roof, the stall and the awning
  shop(S, g, r) {
    const w = 0.62, d = 0.62, h1 = 0.56;
    storeyBlock(S, g, w, d, 0, h1, S.m.lower, false);
    doorOn(g, S, { side: 'z', wallW: w, wallD: d }, -0.16, 0.17, 0.36, false);
    windowOn(g, S, { side: 'z', wallW: w, wallD: d }, 0.12, 0.26, 0.2, 0.14);
    windowOn(g, S, { side: 'x', wallW: w, wallD: d }, 0, 0.3, 0.16, 0.14);
    if (S.timber) { timber(g, S, { side: 'z', wallW: w, wallD: d }, 0.38, h1, 3, false); timber(g, S, { side: 'x', wallW: w, wallD: d }, 0.38, h1, 3, false); }   // a framed band over the shopfront
    roofOver(S, g, w + 0.04, d + 0.04, h1, S.roofRise * 1.15, false);
    // striped awning + stall counter with goods
    const aw = box(0.36, 0.02, 0.2, S.m.banner, 0.1, 0.44, d / 2 + 0.1, g); aw.rotation.x = 0.35;
    box(0.34, 0.12, 0.12, S.m.wood, 0.1, 0, d / 2 + 0.1, g);
    for (let i = 0; i < 4; i++) box(0.05, 0.04, 0.05, i % 2 ? S.m.hay : S.m.banner, -0.02 + i * 0.08, 0.12, d / 2 + 0.1, g);
    barrel(g, S, 0.38, 0.3); chimney(g, S, -0.2, -0.2, h1, 0.42);
    // a general store: crates and sacks stacked by the stall, a hanging sign (the forge is the smithy's now)
    crate(g, S, 0.12, 0.1, 0.12, w / 2 + 0.1, 0.18); crate(g, S, 0.1, 0.08, 0.1, w / 2 + 0.12, 0.05, true); sackMesh(g, S, w / 2 + 0.2, 0.3);
    sign(g, S, -0.2, 0.46, d / 2);
  },
  // A stone church that reads as one at a glance (critic pass 2: the old box-with-a-spike read
  // as a barn): the bell tower stands at the FRONT-left corner where the camera sees it, a tall
  // arched door with steps under a lit rose window, lit lancets between buttresses along the
  // side, a steep roof, and a lantern either side of the door. Dressed stone in every region.
  temple(S, g, r) {
    const w = 0.72, d = 1.25, h = S.gothic ? 0.98 : 0.86, stone = S.m.ashlar;
    const fz = { side: 'z', wallW: w, wallD: d }, fx = { side: 'x', wallW: w, wallD: d };
    box(w, h, d, stone, 0, 0, 0, g); box(w + 0.06, 0.06, d + 0.06, S.m.stoneDark, 0, 0, 0, g);      // nave on a plinth
    // west front: steps, a tall arched door, the rose window, corner buttresses
    box(0.38, 0.035, 0.14, S.m.stoneDark, 0.06, 0, d / 2 + 0.07, g); box(0.32, 0.035, 0.08, S.m.stoneDark, 0.06, 0.035, d / 2 + 0.04, g);
    doorOn(g, S, fz, 0.06, 0.26, 0.5, true);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.02, 14), S.m.trim); rim.rotation.x = Math.PI / 2; rim.position.set(0.06, h * 0.8, d / 2 + 0.006); g.add(rim);
    const rose = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.02, 14), S.m.glass); rose.userData.glow = true; rose.rotation.x = Math.PI / 2; rose.position.set(0.06, h * 0.8, d / 2 + 0.014); g.add(rose);
    for (const k of [0, 1, 2]) { const bar = box(0.012, 0.18, 0.01, S.m.trim, 0.06, h * 0.8 - 0.09, d / 2 + 0.024, g); bar.rotation.z = (k * Math.PI) / 3; }
    box(0.08, h * 0.85, 0.08, stone, w / 2 - 0.02, 0, d / 2 + 0.02, g);
    // the long side: three lit lancets between four buttresses
    for (let i = 0; i < 3; i++) windowOn(g, S, fx, -d / 2 + (d * (i + 0.5)) / 3, h * 0.5, 0.09, 0.34, { pointed: true, lit: true });
    for (let i = 0; i <= 3; i++) box(0.09, h * 0.8, 0.08, stone, w / 2 + 0.045, 0, -d / 2 + (d * i) / 3, g);
    const back = new THREE.Group(); back.rotation.y = Math.PI; g.add(back);
    for (let i = 0; i < 3; i++) windowOn(back, S, fx, -d / 2 + (d * (i + 0.5)) / 3, h * 0.5, 0.09, 0.34, { pointed: true, lit: true });
    roofOver(S, g, w, d, h, S.roofRise * 1.2, false);
    // bell tower at the front-left: tall, a lit lancet low, an open belfry, spire and cross
    // (critic pass 11g: round, the reference's stone drum under a conical tile roof, in place of a square shaft)
    const tw = 0.34, th = h + 0.6, t = new THREE.Group(); t.position.set(-w / 2 - tw / 2 + 0.08, 0, d / 2 - tw / 2 + 0.02); g.add(t);
    const drum = new THREE.CylinderGeometry(tw * 0.56, tw * 0.6, th, 16, 1), du = drum.attributes.uv;
    for (let i = 0; i < du.count; i++) du.setXY(i, du.getX(i) * (Math.PI * tw * 1.16) / TEX_UNITS, du.getY(i) * th / TEX_UNITS);
    const dm = new THREE.Mesh(drum, stone); dm.position.y = th / 2; t.add(dm);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(tw * 0.62, tw * 0.62, 0.05, 16), S.m.stoneDark); band.position.y = th - 0.31; t.add(band);
    const tz = { side: 'z', wallW: tw, wallD: tw }, tx = { side: 'x', wallW: tw, wallD: tw };
    windowOn(t, S, tz, 0, h * 0.45, 0.08, 0.2, { pointed: true, lit: true });
    for (const f of [tz, tx]) windowOn(t, S, f, 0, th - 0.17, 0.12, 0.2, { pointed: true, lit: false });   // the open belfry
    { const cone = new THREE.ConeGeometry(tw * 0.68, S.gothic ? 0.9 : 0.72, 16, 1, true), cu = cone.attributes.uv;
      for (let i = 0; i < cu.count; i++) cu.setXY(i, cu.getX(i) * (Math.PI * tw * 1.3) / TEX_UNITS, cu.getY(i) * 0.9 / TEX_UNITS);
      const roofM = S.m.roof.clone(); roofM.side = THREE.DoubleSide; const cm = new THREE.Mesh(cone, roofM); cm.position.y = th + (S.gothic ? 0.45 : 0.36); t.add(cm); }
    const cr = new THREE.Group(); cr.position.set(0, th + (S.gothic ? 0.9 : 0.72) + 0.01, 0); t.add(cr);
    box(0.02, 0.16, 0.02, S.m.trim, 0, 0, 0, cr); box(0.09, 0.02, 0.02, S.m.trim, 0, 0.1, 0, cr);
    lantern(g, S, -0.16, 0.36, d / 2 + 0.05); lantern(g, S, 0.28, 0.36, d / 2 + 0.05);
  },
  // The blacksmith: an open-fronted stone forge under a heavy gable — glowing hearth under a
  // hood and a tall chimney at the back, an anvil on a stump, a quench trough, a rack of
  // blades outside and a hanging sign — so it reads as the smith from across the square.
  smith(S, g, r) {
    const w = 0.78, d = 0.6, h = 0.46, stone = S.m.stone;
    box(w, h, 0.08, stone, 0, 0, -d / 2 + 0.04, g);                         // back wall
    box(0.08, h, d, stone, -w / 2 + 0.04, 0, 0, g);                         // left wall
    box(0.08, h * 0.5, d * 0.55, stone, w / 2 - 0.04, 0, -d * 0.2, g);       // low right wall
    for (const [x, z] of [[w / 2 - 0.03, d / 2 - 0.03], [-w / 2 + 0.03, d / 2 - 0.03], [w / 2 - 0.03, -0.02]]) box(0.06, h, 0.06, S.m.beam, x, 0, z, g);
    box(w, 0.05, 0.06, S.m.beam, 0, h - 0.05, d / 2 - 0.03, g);             // lintel
    roofOver(S, g, w + 0.12, d + 0.12, h, S.roofRise * 0.85);
    box(0.28, 0.17, 0.26, stone, -0.2, 0, -0.06, g);                         // hearth, near the open front
    const coals = box(0.22, 0.025, 0.2, S.m.glass, -0.2, 0.17, -0.06, g); coals.userData.glow = true;
    const mouth = box(0.16, 0.08, 0.012, S.m.glass, -0.2, 0.04, 0.075, g); mouth.userData.glow = true;   // the fire's mouth, facing the square
    box(0.24, 0.14, 0.16, stone, -0.2, 0.3, -0.16, g);                       // hood
    chimney(g, S, -0.2, -0.2, h, 0.62);
    box(0.06, 0.09, 0.06, S.m.wood, 0.12, 0, 0.1, g); box(0.14, 0.05, 0.06, S.m.dark, 0.12, 0.09, 0.1, g); box(0.05, 0.03, 0.04, S.m.dark, 0.2, 0.1, 0.1, g);   // anvil on a stump
    box(0.22, 0.08, 0.09, S.m.wood, 0.2, 0, -0.16, g); box(0.19, 0.012, 0.06, mat(null, '#1d3040'), 0.2, 0.08, -0.16, g);                                      // quench trough
    const rack = new THREE.Group(); rack.position.set(w / 2 + 0.12, 0, 0.12); g.add(rack);                                                                   // a rack of blades outside
    for (const z of [-0.12, 0.12]) box(0.025, 0.3, 0.025, S.m.beam, 0, 0, z, rack);
    box(0.025, 0.025, 0.28, S.m.beam, 0, 0.26, 0, rack);
    for (let i = 0; i < 4; i++) box(0.012, 0.22, 0.03, S.m.trim, 0.02, 0.04, -0.09 + i * 0.06, rack);
    sign(g, S, w / 2 - 0.05, 0.4, d / 2);
  },
  keep(S, g, r) {
    if (S.thatch) {                                     // motte-and-bailey: timber tower on an earth mound inside a palisade
      const mound = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.85, 0.3, 10), mat(tex('rubble', '#5a5040', 9))); mound.position.y = 0.15; g.add(mound);
      const t = new THREE.Group(); t.position.y = 0.3; g.add(t);
      box(0.6, 0.9, 0.6, S.m.palisade, 0, 0, 0, t); box(0.72, 0.2, 0.72, S.m.wood, 0, 0.9, 0, t);
      windowOn(t, S, { side: 'z', wallW: 0.72, wallD: 0.72 }, 0, 1.0, 0.1, 0.08); windowOn(t, S, { side: 'x', wallW: 0.72, wallD: 0.72 }, 0, 1.0, 0.1, 0.08);
      pyramid(t, 0.72, 1.1, 0.5, S.m.roof);
      for (let a = 0; a < 18; a++) { const ang = (a / 18) * Math.PI * 2; if (a === 2) continue; box(0.07, 0.36, 0.07, S.m.palisade, Math.cos(ang) * 0.95, 0, Math.sin(ang) * 0.95, g).rotation.y = -ang; }
      banner(g, S, 0.05, 1.95, 0.0);
      return;
    }
    const w = 0.95, h = S.gothic ? 1.9 : 1.6;
    box(w, h, w, S.m.stone, 0, 0, 0, g); box(w + 0.08, 0.06, w + 0.08, S.m.stoneDark, 0, h, 0, g);
    crenels(g, S, w + 0.06, w + 0.06, h + 0.06, S.m.stone, 0.08);
    const fz = { side: 'z', wallW: w, wallD: w }, fx = { side: 'x', wallW: w, wallD: w };
    doorOn(g, S, fz, 0, 0.24, 0.44, true);
    for (const y of [0.75, 1.2]) for (const u of [-0.25, 0.25]) { windowOn(g, S, fz, u, y, 0.07, 0.14, { pointed: S.gothic }); windowOn(g, S, fx, u, y, 0.07, 0.14, { pointed: S.gothic }); }
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {               // corner turrets
      const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.15, h + 0.3, 10), S.m.stone); tr.position.set(x * w / 2, (h + 0.3) / 2, z * w / 2); g.add(tr);
      pyramid(g, 0.3, h + 0.3, S.gothic ? 0.6 : 0.4, S.m.roof, 10, 0.02).position.set(x * w / 2, h + 0.3 + (S.gothic ? 0.3 : 0.2), z * w / 2);
    }
    banner(g, S, 0.2, h - 0.1, w / 2 + 0.02); banner(g, S, w / 2 + 0.02, h - 0.1, -0.2, 'x');
    if (S.gothic) buttresses(S, g, w, w, h * 0.7);
  },
  // A town's circuit in stone (docs/town-layout-proposal.md): a curtain run, a drum tower, a gatehouse. The
  // later regions' towns; Thornwick, a beginning town, has the timber set below.
  curtain(S, g, r) {                                     // 2.0 long (x), crenellated both sides, a dark plinth, slits
    const L = 2.0, t = 0.26, h = 0.74;
    box(L, 0.08, t + 0.06, S.m.stoneDark, 0, 0, 0, g);
    box(L, h, t, S.m.stone, 0, 0, 0, g);
    box(L, 0.03, t + 0.04, S.m.stoneDark, 0, h - 0.03, 0, g);
    crenels(g, S, L, t + 0.02, h, S.m.stone, 0.07);
    for (const x of [-0.7, 0, 0.7]) for (const z of [-1, 1]) box(0.025, 0.12, 0.01, S.m.dark, x, 0.42, z * (t / 2 + 0.004), g);
  },
  tower(S, g, r) {                                       // a drum tower on the corners of the circuit
    const rad = 0.32, h = 1.08;
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(rad + 0.04, rad + 0.06, 0.1, 14), S.m.stoneDark); plinth.position.y = 0.05; g.add(plinth);
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad + 0.02, h, 14), S.m.stone); drum.position.y = h / 2; g.add(drum);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(rad + 0.03, rad + 0.03, 0.04, 14), S.m.stoneDark); band.position.y = 0.76; g.add(band);
    const eave = new THREE.Mesh(new THREE.CylinderGeometry(rad + 0.05, rad + 0.04, 0.06, 14), S.m.stoneDark); eave.position.y = h; g.add(eave);
    pyramid(g, rad * 2, h + 0.03, 0.5, S.m.roof, 14, 0.06);
    for (const a of [0.5, 1.1]) { const s = box(0.03, 0.13, 0.02, S.m.dark, Math.sin(a) * (rad + 0.005), 0.46, Math.cos(a) * (rad + 0.005), g); s.rotation.y = a; }
    banner(g, S, 0, h + 0.02, rad + 0.02, 'z', 0.24);
  },
  gatehouse(S, g, r) {                                   // the town gate: an arched way through (z), drum towers on the outer face (+z)
    const W = 1.0, D = 0.56, H = 1.1, pw = 0.56, ph = 0.5;
    for (const sx of [-1, 1]) box((W - pw) / 2, H, D, S.m.stone, sx * (pw / 2 + (W - pw) / 4), 0, 0, g);   // the two piers
    box(pw, H - ph - 0.1, D, S.m.stone, 0, ph + 0.1, 0, g);                                                     // over the passage
    for (const z of [-1, 1]) { const a = new THREE.Mesh(new THREE.CylinderGeometry(pw / 2, pw / 2, 0.02, 12, 1, false, 0, Math.PI), S.m.stoneDark); a.rotation.set(Math.PI / 2, 0, Math.PI / 2); a.position.set(0, ph - 0.12, z * (D / 2 + 0.01)); a.scale.set(1, 1, 0.45); g.add(a); }
    box(pw, 0.12, 0.03, S.m.dark, 0, ph - 0.02, D / 2 - 0.06, g);                                                // the raised portcullis
    for (let i = 0; i < 6; i++) box(0.012, 0.16, 0.012, S.m.dark, -pw / 2 + 0.05 + i * (pw - 0.1) / 5, ph - 0.12, D / 2 - 0.06, g);
    box(W + 0.04, 0.04, D + 0.04, S.m.stoneDark, 0, H - 0.04, 0, g);
    crenels(g, S, W, D, H, S.m.stone, 0.07);
    for (const sx of [-1, 1]) {                                                                                   // flanking drums, a little taller
      const t = new THREE.Group(); t.position.set(sx * (W / 2 - 0.06), 0, D / 2 - 0.02); g.add(t);
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, H + 0.16, 12), S.m.stone); drum.position.y = (H + 0.16) / 2; t.add(drum);
      pyramid(t, 0.42, H + 0.16, 0.38, S.m.roof, 12, 0.05);
      box(0.025, 0.11, 0.02, S.m.dark, 0, 0.55, 0.205, t);
      lantern(g, S, sx * (pw / 2 + 0.03), 0.42, D / 2 + 0.04);
    }
    banner(g, S, 0, H - 0.06, D / 2 + 0.02, 'z', 0.3);
  },
  // A beginning town's circuit in timber: a log palisade on an earth bank, a watchtower, a timber gatehouse.
  palisade(S, g, r) {                                    // 2.0 long (x): pointed logs of uneven height, two rails (+z), a bank
    const L = 2.0, logs = mat(tex('palisade', '#6e5a44', 41)), bank = mat(tex('rubble', '#5d5442', 43));
    box(L, 0.07, 0.4, bank, 0, 0, 0, g);
    for (let i = 0, n = 27; i < n; i++) {
      const x = -L / 2 + (L * (i + 0.5)) / n, h = 0.66 + r() * 0.1, lr = 0.036 + r() * 0.008;
      const log = new THREE.Mesh(new THREE.CylinderGeometry(lr, lr + 0.004, h, 7), logs); log.position.set(x, h / 2, (r() - 0.5) * 0.012); log.rotation.z = (r() - 0.5) * 0.04; g.add(log);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(lr, 0.09, 7), logs); tip.position.set(x, h + 0.045, log.position.z); g.add(tip);
    }
    for (const y of [0.22, 0.52]) box(L, 0.04, 0.03, S.m.beam, 0, y, 0.055, g);
    for (const x of [-0.66, 0, 0.66]) { const s = box(0.03, 0.42, 0.03, S.m.beam, x, 0, 0.09, g); s.rotation.x = -0.35; }   // raking props on the town side
  },
  watchtower(S, g, r) {                                  // four posts, a log skirt, a plank fighting box under a slate roof
    const w = 0.56, H = 1.12, logs = mat(tex('palisade', '#6e5a44', 47));
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box(0.08, H, 0.08, S.m.beam, x * w / 2, 0, z * w / 2, g);
    for (let i = 0; i < 4; i++) for (let k = 0; k < 8; k++) {                                   // the skirt: logs round the foot
      const u = -w / 2 + (w * (k + 0.5)) / 8, h = 0.6 + r() * 0.06, [x, z] = [[u, w / 2], [w / 2, u], [u, -w / 2], [-w / 2, u]][i];
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.036, h, 7), logs); log.position.set(x, h / 2, z); g.add(log);
    }
    const bw = w + 0.14; box(bw, 0.04, bw, S.m.beam, 0, 0.8, 0, g); box(bw, 0.3, bw, S.m.wood, 0, 0.84, 0, g);
    for (const sx of [-1, 1]) box(0.025, 0.82, 0.025, S.m.beam, 0.12 + sx * 0.06, 0, w / 2 + 0.06, g);          // a ladder up to the box
    for (let y = 0.1; y < 0.8; y += 0.11) box(0.12, 0.018, 0.018, S.m.beam, 0.12, y, w / 2 + 0.06, g);
    for (const u of [-0.15, 0.15]) { box(0.03, 0.1, 0.01, S.m.dark, u, 0.95, bw / 2 + 0.003, g); box(0.01, 0.1, 0.03, S.m.dark, bw / 2 + 0.003, 0.95, u, g); }
    hipRoof(g, bw, 1.14, 0.36, S.m.roof);
    banner(g, S, 0, 1.12, bw / 2 + 0.02, 'z', 0.24);
  },
  timbergate(S, g, r) {                                  // two timber towers, a roofed fighting bridge over the way, the leaves open (outer face +z)
    const pw = 0.6, tw = 0.34, D = 0.42, H = 1.18, logs = mat(tex('palisade', '#6e5a44', 53));
    for (const sx of [-1, 1]) {
      const t = new THREE.Group(); t.position.x = sx * (pw / 2 + tw / 2); g.add(t);
      for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box(0.08, H, 0.08, S.m.beam, x * tw / 2, 0, z * D / 2, t);
      for (let k = 0; k < 6; k++) for (const z of [-D / 2, D / 2]) { const h = 0.64 + r() * 0.05, log = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.036, h, 7), logs); log.position.set(-tw / 2 + (tw * (k + 0.5)) / 6, h / 2, z); t.add(log); }
      for (let k = 0; k < 7; k++) for (const x of [-tw / 2, tw / 2]) { const h = 0.64 + r() * 0.05, log = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.036, h, 7), logs); log.position.set(x, h / 2, -D / 2 + (D * (k + 0.5)) / 7); t.add(log); }
      box(tw + 0.12, 0.3, D + 0.12, S.m.wood, 0, 0.84, 0, t); box(tw + 0.12, 0.04, D + 0.12, S.m.beam, 0, 0.8, 0, t);
      box(0.03, 0.1, 0.01, S.m.dark, 0, 0.95, (D + 0.12) / 2 + 0.003, t);
      hipRoof(t, tw + 0.12, 1.14, 0.34, S.m.roof, 0.05);
      lantern(g, S, sx * (pw / 2 - 0.02), 0.44, D / 2 + 0.05);
    }
    box(pw, 0.05, D, S.m.beam, 0, 0.66, 0, g); box(pw, 0.22, 0.04, S.m.wood, 0, 0.7, D / 2 - 0.02, g); box(pw, 0.22, 0.04, S.m.wood, 0, 0.7, -D / 2 + 0.02, g);   // the bridge over the way
    const rf = new THREE.Group(); rf.position.y = 0.92; g.add(rf); gable(rf, pw + 0.06, D + 0.1, 0, 0.16, S.m.roof, S.m.wood, 0.04, 0.03);
    for (const sx of [-1, 1]) { const leaf = box(pw / 2 - 0.02, 0.56, 0.04, S.m.door, 0, 0, 0, g); leaf.geometry.translate(sx * (pw / 4 - 0.01), 0, 0); leaf.position.set(sx * (pw / 2 - 0.01), 0.28, D / 2 - 0.02); leaf.rotation.y = sx * 1.35; }
    banner(g, S, 0, 0.9, D / 2 + 0.01, 'z', 0.22);
  },
  wall(S, g, r) {                                        // a curtain-wall run with a gatehouse
    const L = 2.2, t = 0.2, h = S.thatch ? 0.5 : 0.62;
    if (S.thatch) {
      for (let i = 0; i < 26; i++) { const x = -L / 2 + (L * i) / 25; if (Math.abs(x) < 0.2) continue; box(0.075, h + (i % 3) * 0.02, 0.075, S.m.palisade, x, 0, 0, g); const tip = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.08, 4), S.m.wood); tip.position.set(x, h + 0.04 + (i % 3) * 0.02, 0); g.add(tip); }
      for (const sx of [-1, 1]) { box(0.08, 0.9, 0.08, S.m.wood, sx * 0.22, 0, 0.05, g); }
      box(0.56, 0.08, 0.3, S.m.wood, 0, 0.82, 0.05, g); box(0.5, 0.2, 0.26, S.m.palisade, 0, 0.9, 0.05, g); pyramid(g, 0.5, 1.1, 0.22, S.m.roof);
      return;
    }
    for (const sx of [-1, 1]) { box(L / 2 - 0.3, h, t, S.m.stone, sx * (L / 4 + 0.15), 0, 0, g); crenels(g, S, L / 2 - 0.3, 0.001, h, S.m.stone, 0.07); }
    g.children.slice(-0).forEach(() => {});
    // gatehouse: two towers and an arch
    const gh = new THREE.Group(); g.add(gh);
    for (const sx of [-1, 1]) { box(0.26, h + 0.35, 0.34, S.m.stone, sx * 0.26, 0, 0.02, gh); crenels(gh, S, 0.001, 0.001, 0, S.m.stone); }
    box(0.78, 0.2, 0.34, S.m.stone, 0, h + 0.15, 0.02, gh); crenels(gh, S, 0.78, 0.34, h + 0.35, S.m.stone, 0.07);
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.45, 0.04), S.m.door); door.position.set(0, 0.225, 0.19); gh.add(door);
    if (S.gothic) for (const sx of [-1, 1]) pyramid(gh, 0.26, h + 0.35, 0.5, S.m.roof, 4, 0.03).position.set(sx * 0.26, h + 0.6, 0.02);
    banner(gh, S, 0, h + 0.3, 0.2);
    windowOn(gh, S, { side: 'z', wallW: 0.78, wallD: 0.34 }, -0.26, h + 0.1, 0.06, 0.1, { pointed: S.gothic }); windowOn(gh, S, { side: 'z', wallW: 0.78, wallD: 0.34 }, 0.26, h + 0.1, 0.06, 0.1, { pointed: S.gothic });
  },
  well(S, g, r) {                                        // the square's well: stone ring, posts, little roof, bucket
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.16, 10), S.m.stone); ring.position.y = 0.08; g.add(ring);
    const water = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.01, 10), mat(null, '#1d3040')); water.position.y = 0.155; g.add(water);
    for (const sx of [-1, 1]) box(0.03, 0.36, 0.03, S.m.beam, sx * 0.15, 0.1, 0, g);
    box(0.34, 0.025, 0.025, S.m.beam, 0, 0.42, 0, g);
    const rf = new THREE.Group(); rf.position.y = 0.46; g.add(rf); gable(rf, 0.36, 0.3, 0, 0.12, S.m.roof, S.m.wood, 0.03, 0.02);
    box(0.06, 0.06, 0.06, S.m.wood, 0.05, 0.25, 0, g);
  },
  farm(S, g, r) {                                        // farmhouse + barn + hay + fenced yard
    const barn = new THREE.Group(); barn.position.set(-0.25, 0, -0.2); g.add(barn);
    box(0.95, 0.5, 0.6, S.gothic ? S.m.stone : S.m.wood, 0, 0, 0, barn); roofOver(S, barn, 0.95, 0.6, 0.5, S.roofRise * 0.9);
    const bd = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.36, 0.03), S.m.door); bd.position.set(0.05, 0.18, 0.31); barn.add(bd);
    const fh = new THREE.Group(); fh.position.set(0.55, 0, 0.3); g.add(fh);
    storeyBlock(S, fh, 0.45, 0.42, 0, 0.44, S.m.lower, true, { doorZ: -0.08 }); doorOn(fh, S, { side: 'z', wallW: 0.45, wallD: 0.42 }, -0.08, 0.14, 0.3, false);
    roofOver(S, fh, 0.45, 0.42, 0.44, S.roofRise, false); chimney(fh, S, 0.12, -0.05, 0.44, 0.3);
    hay(g, S, -0.72, 0.35); hay(g, S, -0.5, 0.48, 0.08); hay(g, S, 0.9, -0.3, 0.07);
    fenceRun(g, S, -0.95, 0.75, 0.25, 0.75); fenceRun(g, S, -0.95, 0.75, -0.95, -0.2);
    barrel(g, S, 0.2, 0.55);
  },
};
// ── trees (our own, to replace the stock cones): pine, broadleaf, dead, groves ──
const flat = (color) => new THREE.MeshStandardMaterial({ color: new THREE.Color(color), flatShading: true });
// leaf: olive-grey, autumn: dull amber, birch: a muted gold (the game's dusk palette; pass 11d's warmer one reverted)
const TREE_COL = { pine: ['#1f2b22', '#243226', '#2a392b'], leaf: ['#3a4527', '#42502c', '#4b5530'], autumn: ['#6a4f25', '#76582a', '#5e3f21'], birch: ['#7a6428', '#86702c', '#6e5824'], bark: '#3a2c22', dead: '#4a4038',
  alder: ['#2c3626', '#33402b', '#28301f'], willow: ['#4a5236', '#535c3c', '#41482f'], wetbark: '#2e2a24' };   // (M8) the Fens': dark carr green, willow grey-green
// Foliage (critic pass 2: faceted gem-like crowns clashed with the buildings): closed,
// softly-shaded masses. Geometry is vertex-merged BEFORE jittering so faces never crack
// apart, shaded smooth, and vertex-coloured from a dark self-shadowed underside to a lighter
// crown top, with a little per-vertex variation — foliage mass, not cut stone.
const foliageMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: false, roughness: 1 });
function foliage(geo, r, amt, base, top = 1.35, bottom = 0.55) {
  const g0 = geo.clone(); g0.deleteAttribute('normal'); g0.deleteAttribute('uv');       // weld on position alone (seams too)
  const m = mergeVertices(g0), p = m.attributes.position;
  let y0 = 1e9, y1 = -1e9; for (let i = 0; i < p.count; i++) { y0 = Math.min(y0, p.getY(i)); y1 = Math.max(y1, p.getY(i)); }
  const col = new Float32Array(p.count * 3), c = new THREE.Color(base);
  for (let i = 0; i < p.count; i++) {
    p.setXYZ(i, p.getX(i) + (r() - 0.5) * amt, p.getY(i) + (r() - 0.5) * amt * 0.6, p.getZ(i) + (r() - 0.5) * amt);
    // (t clamped: the jitter can push a vertex under the lowest one, and pow(−t, 0.8) is NaN, a black vertex — every
    // pine's lower rings came out black, critic pass 10)
    const t = Math.min(1, Math.max(0, (p.getY(i) - y0) / Math.max(1e-6, y1 - y0))), k = (bottom + (top - bottom) * Math.pow(t, 0.8)) * (0.92 + r() * 0.16);
    col[i * 3] = c.r * k; col[i * 3 + 1] = c.g * k; col[i * 3 + 2] = c.b * k;
  }
  m.setAttribute('color', new THREE.BufferAttribute(col, 3)); m.computeVertexNormals();
  return m;
}
// a pine's boughs take the leaf pattern too (beside the leafy broadleaves, plain cones read as plastic): smaller,
// flatter tufts (cells squashed in y), a gentler bulge, so a tier reads as layered needles, not clusters. No cuts at
// the rim: the tiers' clean stepped outline is the pine (cut, it frayed into a blur)
const PINE_LEAF = { cell: 0.05, leaf: 0.02, bump: 0.6, gap: 0.4, rim: 0, stretch: 0.55 };
function pine(g, r, x, z, sc = 1) {
  const t = new THREE.Group(); t.position.set(x, 0, z); t.scale.setScalar(sc); g.add(t);
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.045, 0.34, 6), flat(TREE_COL.bark)); trunk.position.y = 0.17; t.add(trunk);
  const tiers = 5, col = TREE_COL.pine[(r() * 3) | 0];
  for (let i = 0; i < tiers; i++) {                        // drooping boughs, each a little narrower, overlapping
    const rad = 0.29 * (1 - i / (tiers + 0.8)), h = 0.3 * (1 - i * 0.08);
    const c = new THREE.Mesh(foliage(new THREE.ConeGeometry(rad, h, 11, 2), r, 0.035, col, 1.55, 0.62), foliageMat);
    c.position.y = 0.2 + i * 0.16 + h / 2; c.rotation.y = r() * 3; c.userData.leaf = PINE_LEAF; t.add(c);
  }
}
function broadleaf(g, r, x, z, sc = 1, autumn = false) {
  const t = new THREE.Group(); t.position.set(x, 0, z); t.scale.setScalar(sc); g.add(t);
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.064, 0.44, 7), flat(TREE_COL.bark)); trunk.position.y = 0.22; t.add(trunk);
  for (const a of [0.6, 2.7, 4.6]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.024, 0.2, 5), flat(TREE_COL.bark)); b.position.set(Math.cos(a) * 0.05, 0.44, Math.sin(a) * 0.05); b.rotation.set(Math.sin(a) * 0.7, 0, -Math.cos(a) * 0.7); t.add(b); }
  leafCrown(t, r, autumn ? TREE_COL.autumn : TREE_COL.leaf, 0.66, 0.3, 7 + ((r() * 4) | 0));
}
// A crown of leaf clusters (critic pass 11d, scored against the owner's reference: our crowns were a few smooth
// blobs; its are many small leaf clumps, each lit on top and dark beneath). A few smooth lobes still give the
// mass; over them, faceted clumps (icosahedra, one flat normal a face) toned from a dark underside to a lit crown.
const leafMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1 });
// The tree critic pass (2026-10-04; the owner: "they look like they have odd lumps … what about removing the lumps
// and adding a leaf like shader?"): the faceted clumps lit as hard gem plates (38 % of a broadleaf's crown in plates
// of one flat normal). They're gone; the lobes carry a leaf pattern instead, worked out in the bake (envlab.js
// leafPass): clusters of CROWN_LEAF.cell world units (~8 px), bulged, with shaded gaps; leaves of .leaf (~3 px), toned;
// the rim cut into leaves.
const CLUMPS = false;
const CROWN_LEAF = { cell: 0.075, leaf: 0.028, bump: 0.95, gap: 0.5, rim: 0.5 };
function leafCrown(t, r, pal, cy, R, lobes, clumps = 30) {
  for (let i = 0; i < lobes; i++) {                        // the mass: a broad core, lobes around and on top
    const a = (i / lobes) * Math.PI * 2 + r(), rr = i === 0 ? 0 : R * (0.55 + r() * 0.35), size = i === 0 ? R : R * (0.5 + r() * 0.3);
    const b = new THREE.Mesh(foliage(new THREE.IcosahedronGeometry(size, 1), r, size * 0.22, pal[(r() * 3) | 0]), foliageMat);
    b.position.set(Math.cos(a) * rr, cy + (i === 0 ? R * 0.3 : r() * R * 0.6 - R * 0.2), Math.sin(a) * rr); b.userData.leaf = CROWN_LEAF; t.add(b);
  }
  for (let i = 0; i < clumps; i++) {                       // the clumps, over the mass's skin (not underneath: unseen)
    const u = r() * 1.5 - 0.5, a = r() * Math.PI * 2, ring = Math.sqrt(Math.max(0, 1 - u * u)), size = R * (0.2 + r() * 0.14);
    const px = Math.cos(a) * ring * R * 1.2, py = cy + R * 0.3 + u * R * 1.05, pz = Math.sin(a) * ring * R * 1.2;
    const geo = new THREE.IcosahedronGeometry(size, 0), p = geo.attributes.position, col = new Float32Array(p.count * 3);
    const c = new THREE.Color(pal[(r() * 3) | 0]), lit = 0.7 + 0.75 * Math.min(1, Math.max(0, (u + 0.5) / 1.5)) * (0.9 + r() * 0.2);
    for (let v = 0; v < p.count; v++) { p.setXYZ(v, p.getX(v) * (0.85 + r() * 0.3), p.getY(v) * (0.8 + r() * 0.3), p.getZ(v) * (0.85 + r() * 0.3)); col[v * 3] = c.r * lit; col[v * 3 + 1] = c.g * lit; col[v * 3 + 2] = c.b * lit; }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, leafMat); m.position.set(px, py, pz); m.rotation.set(r() * 3, r() * 3, r() * 3);
    // (made either way, and kept unseen: the seed's draws stay where they were, and so does the footprint, which the sim
    // places the world by: src/sim/envfoot.js)
    if (!CLUMPS) m.visible = false; t.add(m);
  }
}
// A birch (pass 11d: the reference's white trunks): slim, a pale bark with dark marks, a light crown, gold in autumn.
function birch(g, r, x, z, sc = 1, autumn = true) {
  const t = new THREE.Group(); t.position.set(x, 0, z); t.scale.setScalar(sc); g.add(t);
  const bark = flat('#d9d4c6'), mark = flat('#2e2a26');
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.03, 0.72, 6), bark); trunk.position.y = 0.36; trunk.rotation.z = (r() - 0.5) * 0.12; t.add(trunk);
  for (let i = 0; i < 5; i++) { const k = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.012, 0.034), mark); k.position.set(0, 0.1 + i * 0.12 + r() * 0.04, 0); k.rotation.y = r() * 3; t.add(k); }
  leafCrown(t, r, autumn ? TREE_COL.birch : TREE_COL.leaf, 0.74, 0.19, 4, 22);
}
// The Fens' trees (M8; fens critic pass 2: the Vale's birches read round and cheerful in a swamp). An alder: low and
// dark, two or three stems leaning out of one wet stool, a crown wider than tall. A willow: a short thick trunk,
// crooked, a broad crown with fronds hanging round it to the water. A carr: alders crowded on a hummock.
function alder(g, r, x, z, sc = 1) {
  const t = new THREE.Group(); t.position.set(x, 0, z); t.scale.setScalar(sc); g.add(t);
  const bark = flat(TREE_COL.wetbark), stems = 2 + ((r() * 2) | 0);
  for (let i = 0; i < stems; i++) { const a = r() * 6.28, lean = 0.12 + r() * 0.16, st = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.03, 0.42, 6), bark);
    st.position.set(Math.cos(a) * 0.04, 0.2, Math.sin(a) * 0.04); st.rotation.set(Math.sin(a) * lean, 0, -Math.cos(a) * lean); t.add(st); }
  const crown = new THREE.Group(); crown.scale.set(1.15, 0.8, 1.15); t.add(crown);
  leafCrown(crown, r, TREE_COL.alder, 0.6, 0.24, 6 + ((r() * 3) | 0), 20);
}
function willow(g, r, x, z, sc = 1) {
  const t = new THREE.Group(); t.position.set(x, 0, z); t.scale.setScalar(sc); g.add(t);
  const bark = flat(TREE_COL.wetbark), trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.07, 0.34, 7), bark);
  trunk.position.y = 0.17; trunk.rotation.z = (r() - 0.5) * 0.3; t.add(trunk);
  const crown = new THREE.Group(); crown.scale.set(1.3, 0.62, 1.3); t.add(crown);
  leafCrown(crown, r, TREE_COL.willow, 0.6, 0.26, 7, 18);
  const frond = flat(TREE_COL.willow[2]), frond2 = flat(TREE_COL.willow[0]);
  for (let i = 0; i < 22; i++) {                              // the hanging fronds, all round, longest at the front
    const a = (i / 22) * Math.PI * 2 + r() * 0.2, R = 0.26 + r() * 0.06, len = 0.22 + r() * 0.14;
    const f = new THREE.Mesh(new THREE.BoxGeometry(0.018, len, 0.01), i % 2 ? frond : frond2);
    f.position.set(Math.cos(a) * R, 0.42 - len / 2, Math.sin(a) * R); f.rotation.y = -a; f.rotation.z = (r() - 0.5) * 0.15; t.add(f);
  }
}
function deadTree(g, r, x, z, sc = 1) {
  const t = new THREE.Group(); t.position.set(x, 0, z); t.scale.setScalar(sc); g.add(t);
  const m = flat(TREE_COL.dead), trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.05, 0.8, 5), m); trunk.position.y = 0.4; trunk.rotation.z = (r() - 0.5) * 0.15; t.add(trunk);
  for (let i = 0; i < 5; i++) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.018, 0.3, 4), m); const y = 0.35 + i * 0.09, a = r() * 6.28;
    b.position.set(Math.cos(a) * 0.1, y + 0.1, Math.sin(a) * 0.1); b.rotation.set(Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9); t.add(b); }
}
const TREES = {
  pine: (g, r) => pine(g, r, 0, 0, 1.25 + r() * 0.35),
  oak: (g, r) => broadleaf(g, r, 0, 0, 1.15 + r() * 0.3),
  autumn: (g, r) => broadleaf(g, r, 0, 0, 1.1 + r() * 0.3, true),
  dead: (g, r) => deadTree(g, r, 0, 0, 1.2 + r() * 0.2),
  birch: (g, r) => { birch(g, r, -0.12, 0.05, 1.2 + r() * 0.2); if (r() < 0.7) birch(g, r, 0.16, -0.1, 0.95 + r() * 0.2); },   // a pair, as they grow
  alder: (g, r) => alder(g, r, 0, 0, 1.1 + r() * 0.25),
  willow: (g, r) => willow(g, r, 0, 0, 1.15 + r() * 0.25),
  carr: (g, r) => { for (const [x, z, k] of [[-0.18, -0.16, 1.05], [0.14, -0.2, 0.95], [-0.04, 0.12, 1.1], [0.24, 0.12, 0.85], [-0.28, 0.14, 0.9]]) alder(g, r, x, z, k + r() * 0.15); },   // alders crowded on a hummock
  // a clump of 5–8 mixed trees. Critic pass 10: trees set inside each other's crowns baked a pine's dark tiers
  // through an oak's crown, so each keeps its crown's room (a pine 0.29 × scale, a broadleaf 0.42 × scale), and
  // the pines stand toward the back (−x −z: away from the camera), the broadleaves in front
  grove: (g, r) => {
    const n = 5 + ((r() * 4) | 0), placed = [];
    for (let i = 0, t = 0; i < n && t < 200; t++) {
      const k = r(), kind = k < 0.6 ? 'pine' : k < 0.9 ? 'leaf' : 'dead', sc = kind === 'pine' ? 0.95 + r() * 0.45 : kind === 'leaf' ? 0.9 + r() * 0.35 : 1;
      const rad = (kind === 'pine' ? 0.29 : kind === 'leaf' ? 0.42 : 0.12) * sc, a = r() * 6.28, d = Math.sqrt(r()) * 0.8;
      let x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (kind === 'pine' && x + z > 0.2) { x -= 0.35; z -= 0.35; }                 // pines to the back
      if (placed.some((q) => Math.hypot(q.x - x, q.z - z) < (q.rad + rad) * 0.85)) continue;
      placed.push({ x, z, rad }); i++;
      if (kind === 'pine') pine(g, r, x, z, sc); else if (kind === 'leaf') { const k2 = r(); if (k2 < 0.2) birch(g, r, x, z, sc * 1.1); else broadleaf(g, r, x, z, sc, k2 < 0.5); } else deadTree(g, r, x, z, 1);
    }
  },
};
export function makeTree(kind, seed = 1) { const g = new THREE.Group(); TREES[kind](g, rng(seed * 101 + kind.length)); return g; }

// ── nature & civil works (our own, replacing the stock bridge / rocks / mountains) ──
// Rocks and mountains are faceted low-poly masses with per-face colour: moss or grass on
// up-facing faces, lighter rock on crags, scree toward the base, snow on high peaks.
const C3 = (h) => new THREE.Color(h);
function faceted(geo, r, jit, colorFn) {
  const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position;
  // jitter shared positions consistently (hash the rounded coordinate) so faces stay closed
  // (warren pass: toFixed keyed a seam vertex at -0.000 apart from its twin at 0.000, so the two moved apart and the
  // crags and mountains showed the sky through cracks. The draws keep their order, so no shape changes, but every
  // vertex at one place now takes the first offset drawn there: the seams close.)
  const key = (x, y, z) => `${x.toFixed(3)},${y.toFixed(3)},${z.toFixed(3)}`, weld = (x, y, z) => `${Math.round(x * 1000)},${Math.round(y * 1000)},${Math.round(z * 1000)}`, moved = new Map(), at = new Map();
  for (let i = 0; i < p.count; i++) {
    const k = key(p.getX(i), p.getY(i), p.getZ(i)), w = weld(p.getX(i), p.getY(i), p.getZ(i));
    if (!moved.has(k)) moved.set(k, [(r() - 0.5) * jit, (r() - 0.5) * jit * 0.7, (r() - 0.5) * jit]);
    if (!at.has(w)) at.set(w, moved.get(k));
    const d = at.get(w); p.setXYZ(i, p.getX(i) + d[0], p.getY(i) + d[1], p.getZ(i) + d[2]);
  }
  g.computeVertexNormals();
  const col = new Float32Array(p.count * 3), n = g.attributes.normal;
  for (let f = 0; f < p.count; f += 3) {
    const ny = (n.getY(f) + n.getY(f + 1) + n.getY(f + 2)) / 3, y = (p.getY(f) + p.getY(f + 1) + p.getY(f + 2)) / 3;
    const c = colorFn(ny, y, r());
    for (let v = 0; v < 3; v++) { col[(f + v) * 3] = c.r; col[(f + v) * 3 + 1] = c.g; col[(f + v) * 3 + 2] = c.b; }
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}
const vmat = () => new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true });
// a cone that's closed: three r169's CylinderGeometry drops one triangle of every side quad when the top radius is 0
// (it tests radiusTop for every row, not just the top one), so a ConeGeometry of 2+ height segments was half holes,
// the sky showing through the crags (warren pass). A pin-point top keeps both.
const solidCone = (rad, ht, seg, hs = 1) => new THREE.CylinderGeometry(1e-4, rad, ht, seg, hs);
// rocks: warm dark field-stone (pale neutral grey read lilac under the violet dusk), more moss on top
const ROCK = { base: C3('#5b564b'), dark: C3('#433f37'), light: C3('#6f685a'), moss: C3('#4a5233'), grass: C3('#46502f'), snow: C3('#d4d6da'), scree: C3('#524d44') };
const tint = (c, k) => c.clone().multiplyScalar(k);

function rockMesh(r, size, flatten = 0.6) {
  const geo = faceted(new THREE.DodecahedronGeometry(size, 0), r, size * 0.35, (ny, y, q) =>
    ny > 0.6 && q < 0.8 ? tint(ROCK.moss, 0.9 + q * 0.2) : ny > 0.3 ? tint(ROCK.light, 0.9 + q * 0.15) : tint(ROCK.base, 0.85 + q * 0.2));
  const m = new THREE.Mesh(geo, vmat()); m.scale.y = flatten; m.position.y = size * flatten * 0.55; return m;
}
// Critic pass 10: the crags were jittered by a third of their radius and tinted ±10–25 % face by face, a crumple of
// tiny light and dark triangles; and the snow took every face above 58 % of the height, a white cone tip. Now:
// fewer, larger faces, jittered a tenth, tinted a few per cent, so the light (the normals) draws the planes; a
// snowline that follows the facets (faces that look up, above a ragged line); scree and grass by height.
function mountainMesh(r, { h = 2.0, w = 0.9, peaks = 3, snow = true, grass = false }, g = new THREE.Group(), at = [0, 0]) {
  const colorFn = (ny, y, q) => {
    const line = h * (0.62 + (q - 0.5) * 0.22);                      // ragged: each face draws its own line
    if (snow && y > line && ny > 0.15) return tint(ROCK.snow, 0.94 + q * 0.06);
    if (grass && y < h * 0.3 && ny > 0.45) return tint(ROCK.grass, 0.95 + q * 0.08);
    if (y < h * 0.1) return tint(ROCK.scree, 0.95 + q * 0.08);
    return tint(ny > 0.5 ? ROCK.light : ROCK.base, 0.95 + q * 0.08);
  };
  // a crag: an icosahedron stretched up and tapered to a peak (chunky planes and an uneven point, not a cone's
  // smooth sides or a boulder's dome), sunk into the ground
  const crag = (x, z, rad, ht) => {
    const geo = new THREE.IcosahedronGeometry(1, 1), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const t = (p.getY(i) + 1) / 2, k = 1 - 0.82 * Math.pow(t, 1.3); p.setXYZ(i, p.getX(i) * k, p.getY(i), p.getZ(i) * k); }
    geo.scale(rad * 1.25, ht / 1.55, rad * 1.25); geo.translate(0, ht * 0.36, 0);
    const m = new THREE.Mesh(faceted(geo, r, rad * 0.14, colorFn), vmat()); m.position.set(at[0] + x, 0, at[1] + z); m.rotation.y = r() * 6; g.add(m);
  };
  // a low broad skirt, then a ring of shoulder crags around one main peak
  crag(0, 0, w, h * 0.34);
  crag((r() - 0.5) * 0.1, (r() - 0.5) * 0.1, w * 0.62, h);
  for (let i = 0; i < peaks; i++) { const a = (i / peaks) * 6.28 + r(), d = w * (0.38 + r() * 0.2); crag(Math.cos(a) * d, Math.sin(a) * d, w * (0.42 + r() * 0.12), h * (0.5 + r() * 0.22)); }
  for (let i = 0; i < 5; i++) { const a = r() * 6.28, rr = w * (0.8 + r() * 0.25); const k = rockMesh(r, 0.12 + r() * 0.1, 0.7); k.position.set(at[0] + Math.cos(a) * rr, 0, at[1] + Math.sin(a) * rr); g.add(k); }
  if (grass) for (let i = 0; i < 10; i++) { const a = r() * 6.28, rr = w * (0.62 + r() * 0.35); pine(g, r, at[0] + Math.cos(a) * rr, at[1] + Math.sin(a) * rr, 0.75 + r() * 0.4); }
  return g;
}
// A massif (critic pass 10): a range's worth of mountain in one sprite — one great peak and its neighbours, a
// skirt of shoulders and foothills, pines on the lower slopes — so a range reads as one shape, and its peak
// stands about twice Wickham Keep's height. Baked at half the pixels (env.json `up: 2`).
function massifMesh(r, { h, peaks, snow, spread }) {
  const g = new THREE.Group();
  mountainMesh(r, { h, w: h * 0.62, peaks: 3, snow, grass: false }, g, [0, 0]);
  for (let i = 0; i < peaks; i++) {
    const a = (i / peaks) * 6.28 + r() * 0.8, d = spread * (0.75 + r() * 0.3), hh = h * (0.45 + r() * 0.25);
    mountainMesh(r, { h: hh, w: hh * 0.66, peaks: 2, snow: snow && hh > 2.6, grass: hh < 2.4 }, g, [Math.cos(a) * d, Math.sin(a) * d]);
  }
  return g;
}
// Stone bridge: one humped arch, parapets, cutwaters, spanning 1.9 units along z.
function bridgeMesh(r) {
  const g = new THREE.Group(), L = 0.95, W = 0.62, stone = mat(tex('ashlar', '#6a655c', 11));
  stone.map = stone.map.clone(); stone.map.repeat.set(2, 2); stone.map.needsUpdate = true;
  const prof = new THREE.Shape();                                           // side profile in (z, y), arch cut out
  const CTRL = 0.5, top = (t) => 0.07 + 2 * t * (1 - t) * (CTRL - 0.07);   // deck hump (crown ≈ 0.285)
  prof.moveTo(-L, 0); prof.lineTo(-L, 0.07); prof.quadraticCurveTo(0, CTRL, L, 0.07); prof.lineTo(L, 0); prof.lineTo(0.52, 0);
  prof.absellipse(0, 0, 0.52, 0.17, 0, Math.PI, false); prof.lineTo(-L, 0);          // a flattened arch under the crown
  const body = new THREE.Mesh(new THREE.ExtrudeGeometry(prof, { depth: W, bevelEnabled: false, curveSegments: 12 }), stone);
  body.rotation.y = -Math.PI / 2; body.position.x = W / 2; g.add(body);
  const para = new THREE.Shape();                                            // parapet: a band following the hump
  const N = 16; for (let i = 0; i <= N; i++) { const z = -L + (2 * L * i) / N, y = top(i / N) - 0.01; if (i === 0) para.moveTo(z, y); else para.lineTo(z, y); }
  for (let i = N; i >= 0; i--) para.lineTo(-L + (2 * L * i) / N, top(i / N) + 0.08);
  for (const sx of [-1, 1]) { const pm = new THREE.Mesh(new THREE.ExtrudeGeometry(para, { depth: 0.06, bevelEnabled: false }), stone); pm.rotation.y = -Math.PI / 2; pm.position.x = sx * (W / 2 - 0.03) + 0.03; g.add(pm); }
  for (const sz of [-1, 1]) for (const sx of [-1, 1]) box(0.08, 0.2, 0.08, stone, sx * (W / 2 + 0.01), 0, sz * (L - 0.02), g);   // end posts
  return g;
}
// A tuft of wheat (critic pass 11d: the reference's fields are volumes of stalks, ours flat stripes): stalks leaning
// a little, each with its ear, toned from straw at the foot to gold at the ears.
function wheatMesh(r, v) {
  const g = new THREE.Group(), n = 16 + v * 3, straw = flat('#9a8442'), ears = ['#c9a646', '#d6b552', '#b8933c'].map((c) => flat(c));
  for (let i = 0; i < n; i++) {
    const a = r() * 6.28, d = Math.sqrt(r()) * 0.07, h = 0.1 + r() * 0.05, lean = (r() - 0.5) * 0.35;
    const st = new THREE.Group(); st.position.set(Math.cos(a) * d, 0, Math.sin(a) * d); st.rotation.set(lean, r() * 3, lean * 0.6); g.add(st);
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.004, h, 3), straw); stalk.position.y = h / 2; st.add(stalk);
    const ear = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.006, 0.035, 4), ears[(r() * 3) | 0]); ear.position.y = h + 0.012; st.add(ear);
  }
  return g;
}
// Farmyard life (critic pass 11e: the reference's village is busy with cows, hay, pumpkins and flowers; ours
// stood bare). Low-poly, built in code like the rest; animals stand still, grazing or looking about.
function lump(geo, r, amt) { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * (1 + (r() - 0.5) * amt), p.getY(i) * (1 + (r() - 0.5) * amt), p.getZ(i) * (1 + (r() - 0.5) * amt)); geo.computeVertexNormals(); return geo; }
// The farmyard (critic pass 11e, re-made 2026-10-03: the owner found the beasts too blocky: a brick of a cow with
// square patches stuck on, a cube for a head, no neck; posts for a sheep's legs; hens of a few facets). Now rounded:
// a barrel of a body with patches painted into the hide, a neck, a tapered head and muzzle, ears, curved horns,
// tapered legs, an udder and a tasselled tail; a fleece over a dark wedge face; hens as teardrops with a cocked tail.
const smooth = (color) => new THREE.MeshStandardMaterial({ color: new THREE.Color(color), roughness: 0.9 });
// a piebald hide, painted: dark blobs (each a few overlapping ellipses, so its edge is irregular) on a pale coat,
// wrapped round the body by its UVs (vertex or face colours smeared, or striped along the capsule's long faces)
function hideTex(r, base, dark) {
  const S = 64, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d');
  x.fillStyle = base; x.fillRect(0, 0, S, S); x.fillStyle = dark;
  // three over the back, along the spine (a quarter of the way round the capsule, u 0.25: what the camera sees most),
  // larger, then four round the barrel for the flanks
  for (let i = 0; i < 7; i++) {
    const back = i < 3, cx = back ? S * 0.25 + (r() - 0.5) * 8 : (i - 3 + 0.2 + r() * 0.6) * S / 4, cy = back ? 10 + i * 22 + (r() - 0.5) * 6 : 8 + r() * (S - 16), k0 = back ? 1.5 : 1;
    for (let k = 0; k < 3; k++) for (const ox of [-S, 0, S]) { x.beginPath(); x.ellipse(cx + ox + (r() - 0.5) * 9, cy + (r() - 0.5) * 7, (4 + r() * 5) * k0, (3 + r() * 4) * k0, r() * 3, 0, 6.29); x.fill(); }
  }
  const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const ellipsoid = (r, sx, sy, sz, m, x, y, z, parent, seg = 10) => { const e = new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.max(6, seg - 2)), m); e.scale.set(sx, sy, sz); e.position.set(x, y, z); parent.add(e); return e; };
function limb(parent, m, x0, y0, z0, x1, y1, z1, r0, r1) {      // a tapered cylinder from one point to another
  const a = new THREE.Vector3(x0, y0, z0), b = new THREE.Vector3(x1, y1, z1), len = a.distanceTo(b);
  const c = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, len, 7), m); c.position.copy(a).add(b).multiplyScalar(0.5);
  c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()); parent.add(c); return c;
}
// pose (the idle frames, baked beside the cow; renderer.js plays them): tail -1 | 1, swished to one side; head 1, a
// grazing cow lifts her head to chew, one looking up turns hers. A pose never draws from r(), so a frame is the same cow.
function cowMesh(r, v, pose = {}) {
  const g = new THREE.Group(), W = '#d6cfc0', K = '#262020', white = smooth(W), black = smooth(K), pink = smooth('#c08478'), horn = smooth('#d8cfb4');
  // the barrel: a capsule along x, a little deeper than wide, in a painted piebald hide
  const geo = new THREE.CapsuleGeometry(0.085, 0.2, 8, 20); geo.rotateZ(Math.PI / 2); geo.scale(1, 1.05, 0.9);
  const body = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: hideTex(r, W, K), roughness: 0.9 })); body.position.y = 0.215; g.add(body);
  ellipsoid(0.05, 1.2, 0.8, 1.3, white, -0.13, 0.25, 0, g);                   // the hips
  ellipsoid(0.03, 1.2, 0.8, 1, pink, -0.07, 0.13, 0, g);                      // the udder
  // legs, tapered, a dark hoof at each foot
  for (const [x, z] of [[0.12, 0.05], [0.12, -0.05], [-0.13, 0.05], [-0.13, -0.05]]) {
    limb(g, white, x, 0.18, z, x + (r() - 0.5) * 0.02, 0.025, z, 0.024, 0.016);
    const hf = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.019, 0.025, 7), black); hf.position.set(x, 0.012, z); g.add(hf);
  }
  // the neck and head: grazing (head down to the grass) or looking up
  const graze = v % 2 === 0, hx = graze ? 0.26 : 0.27, hy = graze ? 0.07 : 0.29, darkHead = v % 3 === 1, hm = darkHead ? black : white;
  limb(g, white, 0.15, 0.24, 0, hx - 0.03, hy + 0.02 + (pose.head && graze ? 0.03 : 0), 0, 0.055, 0.04);
  const hd = pose.head ? 1 : 0, head = new THREE.Group(); head.position.set(hx - hd * (graze ? 0.01 : 0), hy + hd * (graze ? 0.035 : 0), 0);
  head.rotation.z = (graze ? -1.0 : -0.25) + hd * (graze ? 0.3 : 0); head.rotation.y = hd * (graze ? 0 : 0.55); g.add(head);
  ellipsoid(0.045, 1.35, 0.95, 0.9, hm, 0.01, 0, 0, head);                     // the skull, longer than deep
  ellipsoid(0.034, 1, 0.85, 1.05, pink, 0.065, -0.012, 0, head);              // the muzzle
  if (darkHead) ellipsoid(0.02, 1.6, 0.5, 0.6, white, 0.02, 0.03, 0, head);   // a white blaze
  for (const sz of [-1, 1]) {
    const e = ellipsoid(0.022, 0.5, 0.35, 1, hm, -0.015, 0.025, sz * 0.05, head); e.rotation.x = sz * 0.5;   // ears, out to the side
    const h = new THREE.Mesh(new THREE.ConeGeometry(0.009, 0.04, 6), horn); h.position.set(-0.005, 0.045, sz * 0.03); h.rotation.x = sz * -0.9; h.rotation.z = 0.3; head.add(h);
  }
  // the tail: hanging from the rump to a dark tassel
  const tz = 0.01 + (pose.tail || 0) * 0.075, ty = 0.11 + (pose.tail ? 0.03 : 0), tx = -0.215 - (pose.tail ? 0.02 : 0);
  limb(g, white, -0.2, 0.25, 0, tx, ty, tz, 0.007, 0.006);
  ellipsoid(0.014, 0.8, 1.6, 0.8, black, tx, ty - 0.01, tz, g, 6);
  g.rotation.y = r() * 0.6 - 0.3; return g;
}
function sheepMesh(r, v) {
  const g = new THREE.Group(), wool = flat('#ece6d6'), face = smooth('#2b2622');
  const body = new THREE.Mesh(lump(new THREE.IcosahedronGeometry(0.11, 2), r, 0.12), wool); body.scale.set(1.35, 0.9, 1); body.position.y = 0.155; g.add(body);
  for (let i = 0; i < 12; i++) { const t = new THREE.Mesh(new THREE.IcosahedronGeometry(0.035 + r() * 0.02, 1), wool); const a = r() * 6.28; t.position.set(Math.cos(a) * 0.12, 0.17 + r() * 0.07, Math.sin(a) * 0.08); g.add(t); }   // the fleece's curls
  const graze = v % 2 === 1, head = new THREE.Group(); head.position.set(0.18, graze ? 0.07 : 0.2, 0); head.rotation.z = graze ? -0.9 : -0.2; g.add(head);
  ellipsoid(0.045, 1.4, 0.95, 0.85, face, 0.015, 0, 0, head);                 // a dark wedge of a face
  const cap = new THREE.Mesh(new THREE.IcosahedronGeometry(0.036, 1), wool); cap.position.set(-0.025, 0.03, 0); head.add(cap);   // the topknot
  for (const sz of [-1, 1]) { const e = ellipsoid(0.024, 1.2, 0.4, 0.6, face, -0.005, 0.008, sz * 0.05, head); e.rotation.y = sz * 0.6; }   // ears
  for (const [x, z] of [[0.07, 0.045], [0.07, -0.045], [-0.07, 0.045], [-0.07, -0.045]]) limb(g, face, x, 0.1, z, x, 0.0, z, 0.011, 0.008);
  const tail = new THREE.Mesh(new THREE.IcosahedronGeometry(0.025, 1), wool); tail.position.set(-0.16, 0.17, 0); g.add(tail);
  g.rotation.y = r() * 6.28; return g;
}
function hensMesh(r) {
  const g = new THREE.Group(), feather = [smooth('#efe8da'), smooth('#a5652e'), smooth('#efe8da'), smooth('#5a3a22')], comb = smooth('#c8322a'), beak = smooth('#d8a23a');
  for (let i = 0; i < 4; i++) {
    const h = new THREE.Group(), peck = r() < 0.4; h.position.set((r() - 0.5) * 0.3, 0, (r() - 0.5) * 0.3); h.rotation.y = r() * 6.28; h.scale.setScalar(1.25); g.add(h);
    const f = feather[i % 4], body = new THREE.Group(); body.position.y = 0.055; body.rotation.z = peck ? -0.5 : 0; h.add(body);
    ellipsoid(0.034, 1.35, 1, 0.9, f, 0, 0, 0, body);                         // a teardrop body
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.05, 7), f); tail.position.set(-0.04, 0.025, 0); tail.rotation.z = 0.7; body.add(tail);   // cocked up behind
    ellipsoid(0.019, 1, 1, 0.95, f, 0.04, 0.035, 0, body);                     // the head
    ellipsoid(0.01, 1.3, 0.8, 0.4, comb, 0.04, 0.056, 0, body, 6);            // comb
    ellipsoid(0.006, 0.8, 1.3, 0.6, comb, 0.056, 0.022, 0, body, 6);          // wattle
    const k = new THREE.Mesh(new THREE.ConeGeometry(0.006, 0.016, 5), beak); k.position.set(0.064, 0.034, 0); k.rotation.z = -Math.PI / 2; body.add(k);
    for (const sz of [-1, 1]) limb(h, beak, 0, 0.035, sz * 0.012, 0.005, 0, sz * 0.014, 0.004, 0.003);
  }
  return g;
}
function pumpkinsMesh(r) {
  const g = new THREE.Group(), cols = ['#c86a1c', '#d47a22', '#b85a18'].map((c) => flat(c)), stem = flat('#5a5a2a'), leaf = flat('#4e5e26');
  for (let i = 0; i < 5; i++) {
    const s = 0.035 + r() * 0.03, p = new THREE.Mesh(lump(new THREE.IcosahedronGeometry(s, 1), r, 0.1), cols[i % 3]); p.scale.set(1.25, 0.8, 1.25);
    const x = (r() - 0.5) * 0.24, z = (r() - 0.5) * 0.24; p.position.set(x, s * 0.75, z); g.add(p);
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.007, 0.03, 4), stem); st.position.set(x, s * 1.5, z); g.add(st);
    const lf = new THREE.Mesh(new THREE.IcosahedronGeometry(0.03, 0), leaf); lf.scale.set(1.4, 0.3, 1); lf.position.set(x + 0.04, 0.012, z - 0.03); g.add(lf);
  }
  return g;
}
function hayMesh(r, v) {
  const g = new THREE.Group(), hay = mat(tex('thatch', '#b89a4c', 7 + v));
  if (v % 2 === 0) {                                                   // round bales, lying
    for (let i = 0; i < 2; i++) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.12, 10), hay); b.rotation.x = Math.PI / 2; b.rotation.z = r() * 0.6; b.position.set(i * 0.2 - 0.1, 0.09, (r() - 0.5) * 0.08); g.add(b); }
  } else {                                                             // a stack, thatched on top
    const h = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.18, 9), hay); h.position.y = 0.09; g.add(h);
    const c = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.14, 9), hay); c.position.y = 0.25; g.add(c);
  }
  return g;
}
function planterMesh(r) {
  const g = new THREE.Group(), wood = mat(tex('planks', '#6a4a30', 3)), soil = flat('#3a2a1e'), petals = ['#c84a8a', '#e8e0f0', '#e0b040', '#8a5ac8'].map((c) => flat(c)), leaf = flat('#4a6a2a');
  box(0.26, 0.07, 0.08, wood, 0, 0, 0, g); box(0.24, 0.01, 0.07, soil, 0, 0.07, 0, g);
  for (let i = 0; i < 9; i++) { const x = -0.1 + i * 0.025, y = 0.08 + r() * 0.04; const l = new THREE.Mesh(new THREE.IcosahedronGeometry(0.018, 0), leaf); l.position.set(x, y, (r() - 0.5) * 0.04); g.add(l); const f = new THREE.Mesh(new THREE.IcosahedronGeometry(0.014, 0), petals[(r() * 4) | 0]); f.position.set(x, y + 0.02, (r() - 0.5) * 0.04); g.add(f); }
  return g;
}
const NATURE = {
  cow: (r, v, pose) => cowMesh(r, v, pose), sheep: (r, v) => sheepMesh(r, v), hens: (r) => hensMesh(r), pumpkins: (r) => pumpkinsMesh(r), hay: (r, v) => hayMesh(r, v), planter: (r) => planterMesh(r),
  wheat: (r, v) => wheatMesh(r, v),
  bridge: (r) => bridgeMesh(r),
  rock: (r, v) => { const g = new THREE.Group(), n = [1, 1, 2, 3, 2][v % 5], big = [0.2, 0.14, 0.24, 0.18, 0.32][v % 5];
    for (let i = 0; i < n; i++) { const m = rockMesh(r, big * (i ? 0.55 + r() * 0.3 : 1), 0.55 + r() * 0.25); m.position.x = i ? (r() - 0.5) * big * 2.2 : 0; m.position.z = i ? (r() - 0.5) * big * 2.2 : 0; m.rotation.y = r() * 6; g.add(m); }
    return g; },
  massif: (r, v) => massifMesh(r, [{ h: 4.6, peaks: 4, snow: true, spread: 1.7 }, { h: 3.8, peaks: 3, snow: true, spread: 1.5 }, { h: 3.0, peaks: 3, snow: false, spread: 1.3 }][v % 3]),
  mountain: (r, v) => mountainMesh(r, [
    { h: 1.5, w: 0.95, peaks: 3, snow: false, grass: true },
    { h: 1.9, w: 0.95, peaks: 3, snow: true, grass: true },
    { h: 1.4, w: 1.0, peaks: 4, snow: false, grass: true },
    { h: 1.8, w: 0.92, peaks: 3, snow: true, grass: false },
    { h: 2.1, w: 0.95, peaks: 4, snow: true, grass: false },
  ][v % 5]),
};
export function makeNature(kind, seed = 1, variant = 0, pose = undefined) { return NATURE[kind](rng(seed * 131 + kind.length), variant, pose); }

// ── overland sites (our own, replacing the stock ruin / mine / lumber mill) ─────
function lantern(g, S, x, y, z) {
  box(0.02, 0.22, 0.02, S.m.beam, x, y - 0.22, z, g);
  const l = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, 0.05), S.m.glass); l.userData.glow = true; l.position.set(x, y + 0.02, z); g.add(l);
  box(0.07, 0.015, 0.07, S.m.trim, x, y + 0.05, z, g);
}
function standingStone(g, r, x, z, h, lean = 0) {
  const geo = faceted(new THREE.BoxGeometry(0.1, h, 0.07, 1, 2, 1), r, 0.03, (ny, y, q) => (ny > 0.6 ? tint(ROCK.moss, 0.9 + q * 0.2) : tint(ROCK.base, 0.8 + q * 0.25)));
  geo.translate(0, h / 2, 0);
  const m = new THREE.Mesh(geo, vmat()); m.position.set(x, 0, z); m.rotation.set(lean, r() * 3, lean * 0.5); g.add(m); return m;
}
Object.assign(TYPES, {
  // The Old Barrows (the owner, 2026-11-10: "not up to the new art standards"; docs/vale-landmarks-proposal.md): a long
  // barrow of the Third Legion's dead, low and turfed over, kerbstones round its foot; at its mouth a portal of three rough
  // stones (two uprights and a lintel, the Legion's shield cut in it), a dry-stone forecourt curving back into the mound,
  // the passage going down dark; the Redhand's dig at the door (shoring, a spoil heap, planks over the mud) and Tobin's
  // lantern on its post (world doc §3: he keeps a lantern at the barrow mouth). The door faces +z, the sim's exit.
  barrow(S, g, r) {
    const moundGeo = new THREE.SphereGeometry(0.6, 18, 7, 0, Math.PI * 2, 0, Math.PI / 2); moundGeo.scale(1.42, 0.5, 1.0);
    const mound = new THREE.Mesh(faceted(moundGeo, r, 0.03, (ny, y, q) => (ny > 0.25 ? tint(ROCK.grass, 0.82 + q * 0.22) : tint(C3('#4a4034'), 0.85 + q * 0.2))), vmat());
    mound.position.set(-0.04, 0, -0.22); g.add(mound);
    // kerbstones round its foot, half sunk (leaving the forecourt open)
    for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2, x = -0.04 + Math.cos(a) * 0.87, z = -0.22 + Math.sin(a) * 0.61;
      if (z > 0.18 && Math.abs(x - 0.08) < 0.42) continue;
      const k = rockMesh(r, 0.05 + r() * 0.025, 0.55); k.position.set(x, k.position.y - 0.02, z); g.add(k); }
    // the forecourt: a dry-stone wall each side, curving back into the mound, stepping down as it goes
    const dry = mat(tex('field', '#6a6458', 21));
    for (const sx of [-1, 1]) for (let i = 0; i < 4; i++) {
      const t = i / 3, x = 0.08 + sx * (0.26 + t * 0.36), z = 0.36 - t * t * 0.24, h = 0.27 - t * 0.15;
      box(0.18, h, 0.11, dry, x, 0, z, g).rotation.y = -sx * (0.25 + t * 0.55);
    }
    // the passage, dark, going down; the portal over it: two rough uprights and a lintel, pale weathered stone
    const dark = mat(null, '#0a090d'); box(0.25, 0.4, 0.4, dark, 0.08, 0, 0.2, g);
    const stoneCol = (ny, y, q) => (ny > 0.6 ? tint(ROCK.moss, 0.95 + q * 0.2) : tint(C3('#8a8478'), 0.85 + q * 0.25));
    for (const sx of [-1, 1]) { const up = new THREE.Mesh(faceted(new THREE.BoxGeometry(0.12, 0.43, 0.13, 1, 3, 1), r, 0.02, stoneCol), vmat()); up.position.set(0.08 + sx * 0.18, 0.215, 0.4); up.rotation.z = sx * 0.04; g.add(up); }
    const lintel = new THREE.Mesh(faceted(new THREE.BoxGeometry(0.56, 0.1, 0.16, 3, 1, 1), r, 0.02, stoneCol), vmat()); lintel.position.set(0.08, 0.47, 0.4); lintel.rotation.z = 0.02; g.add(lintel);
    const shield = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.012, 10), mat(null, '#7a7062')); shield.rotation.x = Math.PI / 2; shield.position.set(0.08, 0.47, 0.485); g.add(shield);
    // (what the people walk on or past at the mouth, the threshold, the planks and Tobin's post, is dressing: the doorway
    // stays open, the footprint the mound's and the portal's: bake-env.cjs, envfoot.js)
    dress(box(0.28, 0.02, 0.22, mat(tex('field', '#6e6a60', 22)), 0.08, 0, 0.56, g));             // the threshold, worn
    // the Redhand's shoring in the door, their spoil heap, planks laid over the mud
    for (const sx of [-1, 1]) box(0.028, 0.37, 0.028, S.m.beam, 0.08 + sx * 0.105, 0, 0.42, g).rotation.z = sx * 0.05;
    box(0.25, 0.028, 0.035, S.m.beam, 0.08, 0.37, 0.42, g);
    const spoil = new THREE.Mesh(faceted(solidCone(0.24, 0.17, 9), r, 0.03, (ny, y, q) => tint(C3('#5a4a38'), 0.85 + q * 0.25)), vmat()); spoil.position.set(0.6, 0.085, 0.36); g.add(spoil);   // (beside the forecourt, out of the way in)
    for (let i = 0; i < 3; i++) dress(box(0.065, 0.01, 0.34, S.m.wood, 0.0 + i * 0.075, 0, 0.74, g)).rotation.y = (r() - 0.5) * 0.12;
    // Tobin's lantern on its post, by the mouth
    { const n = g.children.length; box(0.025, 0.36, 0.025, S.m.beam, -0.3, 0, 0.6, g); box(0.1, 0.018, 0.018, S.m.beam, -0.26, 0.34, 0.6, g); lantern(g, S, -0.22, 0.3, 0.6); g.children.slice(n).forEach(dress); }
    // a leaning stone on the ridge, two out on the grass, the dead tree behind
    standingStone(g, r, -0.35, -0.3, 0.28, 0.1).position.y = 0.2;
    for (const [x, z, h, l] of [[-0.82, 0.32, 0.3, 0.12], [0.78, -0.55, 0.34, 0.06]]) standingStone(g, r, x, z, h, l);
    deadTree(g, r, -0.62, -0.5, 1.0);
  },
  // Deepdelve Mine: a rock outcrop with a timbered adit, rails and an ore cart, spoil heap, winch frame, lanterns
  mine(S, g, r) {
    const out = new THREE.Group(); out.position.set(-0.2, 0, -0.25); g.add(out);
    // (2026-11-15: the crags read as one dark lump at the game's camera; paler, in bands, and more of them)
    const oc = (ny, y, q) => (ny > 0.6 && y < 0.35 ? tint(ROCK.grass, 0.85 + q * 0.3) : ny > 0.35 ? tint(ROCK.light, 1.3 + q * 0.25) : tint(ROCK.base, (Math.floor(y * 9) % 2 ? 1.2 : 1.45) + q * 0.2));
    const crag = (x, z, rad, ht, seg) => { const geo = solidCone(rad, ht, seg, 3); geo.translate(0, ht / 2, 0); const m = new THREE.Mesh(faceted(geo, r, rad * 0.3, oc), vmat()); m.position.set(x, 0, z); m.rotation.y = r() * 6; out.add(m); };
    crag(0, 0, 0.85, 0.42, 10);                                                   // a broad low outcrop…
    crag(-0.25, -0.2, 0.5, 0.78, 7); crag(0.22, -0.28, 0.42, 0.62, 7); crag(-0.05, 0.1, 0.4, 0.55, 7);   // …with a few blunt crags
    crag(-0.55, 0.05, 0.3, 0.42, 6); crag(0.42, 0.02, 0.26, 0.36, 6); crag(-0.48, -0.5, 0.34, 0.56, 6); crag(0.05, -0.55, 0.3, 0.9, 6);   // (and a broken skyline over the adit)
    for (let i = 0; i < 3; i++) { const a = r() * 6.28; const k = rockMesh(r, 0.18 + r() * 0.1, 0.8); k.position.set(Math.cos(a) * 0.6 - 0.2, 0, Math.sin(a) * 0.5 - 0.25); g.add(k); }
    // adit on the +z face: dark mouth framed with timber, a little plank roof
    const ad = new THREE.Group(); ad.position.set(0.05, 0, 0.35); g.add(ad);
    box(0.34, 0.48, 0.3, mat(null, '#0b0a0e'), 0, 0, -0.05, ad);                 // (2026-11-15: 0.36 high, a man; now a man and a third)
    for (const sx of [-1, 1]) box(0.05, 0.52, 0.05, S.m.beam, sx * 0.19, 0, 0.08, ad);
    box(0.46, 0.06, 0.07, S.m.beam, 0, 0.52, 0.08, ad);
    const rf = box(0.52, 0.03, 0.22, S.m.wood, 0, 0.59, 0.05, ad); rf.rotation.x = 0.35;
    lantern(ad, S, -0.24, 0.46, 0.14);
    // rails running out of the adit with sleepers, an ore cart on them
    for (let i = 0; i < 7; i++) box(0.22, 0.015, 0.035, S.m.wood, 0.05, 0, 0.5 + i * 0.09, g);
    for (const sx of [-1, 1]) box(0.015, 0.02, 0.66, S.m.trim, 0.05 + sx * 0.07, 0.015, 0.78, g);
    const cart = new THREE.Group(); cart.position.set(0.05, 0.02, 0.86); g.add(cart);
    box(0.18, 0.1, 0.22, S.m.wood, 0, 0.03, 0, cart); for (const [x, z] of [[-0.08, -0.07], [0.08, -0.07], [-0.08, 0.07], [0.08, 0.07]]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.02, 8), S.m.trim); w.rotation.z = Math.PI / 2; w.position.set(x, 0.03, z); cart.add(w); }
    const ore = new THREE.Mesh(faceted(new THREE.DodecahedronGeometry(0.08, 0), r, 0.03, () => tint(C3('#5c5750'), 1)), vmat()); ore.position.y = 0.14; ore.scale.y = 0.6; cart.add(ore);
    // spoil heap and a winch frame on the outcrop's shoulder
    const heap = new THREE.Mesh(faceted(solidCone(0.3, 0.12, 8, 2).translate(0, 0.06, 0), r, 0.04, (ny, y, q) => tint(ROCK.scree, 0.62 + q * 0.2)), vmat()); heap.position.set(0.55, 0, 0.5); g.add(heap);
    const wf = new THREE.Group(); wf.position.set(0.5, 0, -0.1); g.add(wf);
    for (const [x, z] of [[-0.12, -0.1], [0.12, -0.1], [-0.12, 0.1], [0.12, 0.1]]) box(0.03, 0.62, 0.03, S.m.beam, x, 0, z, wf);
    box(0.32, 0.04, 0.28, S.m.beam, 0, 0.62, 0, wf);
    const pul = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.03, 10), S.m.wood); pul.rotation.x = Math.PI / 2; pul.position.set(0, 0.7, 0); wf.add(pul);
    box(0.008, 0.45, 0.008, S.m.trim, 0.06, 0.2, 0, wf);
    lantern(g, S, 0.32, 0.46, 0.62);
    barrel(g, S, -0.35, 0.55); barrel(g, S, -0.45, 0.5);
  },
  // ── Saltmere, the Fens' waystation (M8; docs/region-towns-proposal.md): a stilt town over the bog ─────────────
  // A house on piles: a plank platform on six posts a man's height over the water, the house on it (plaster over
  // rubble, a steep slate roof), a ladder down at the front, a lantern by the door, nets and an eel basket hung out.
  stilthouse(S, g, r) {
    const P = 0.2, w = 0.58 + r() * 0.12, d = 0.5, h = 0.5, pw = w + 0.24, pd = d + 0.22;   // (2026-11-15: h 0.4, the door 0.3: under a man)
    for (const [x, z] of [[-pw / 2, -pd / 2], [pw / 2, -pd / 2], [-pw / 2, pd / 2], [pw / 2, pd / 2], [0, pd / 2], [pw / 2, 0]]) box(0.04, P + 0.02, 0.04, S.m.beam, x, -0.02, z, g);
    for (const x of [-pw / 2, pw / 2]) { const br = box(0.02, 0.02, pd * 1.05, S.m.beam, x, P * 0.45, 0, g); br.rotation.x = 0.35; }   // cross-braces
    box(pw + 0.04, 0.03, pd + 0.04, S.m.wood, 0, P, 0, g);                                             // the platform
    const hs = new THREE.Group(); hs.position.set(-0.03, P + 0.03, -0.04); g.add(hs);
    storeyBlock(S, hs, w, d, 0, h, r() < 0.5 ? S.m.upper : S.m.lower, true, { doorZ: 0.08 });
    doorOn(hs, S, { side: 'z', wallW: w, wallD: d }, 0.08, 0.17, 0.42, false);
    roofOver(S, hs, w, d, h, S.roofRise * 1.3, r() < 0.5);
    if (r() < 0.6) chimney(hs, S, -w / 2 + 0.1, -d / 4, h, 0.28);
    for (let i = 0; i < 5; i++) box(0.11, 0.012, 0.018, S.m.wood, 0.06, P - 0.04 - i * 0.045, pd / 2 + 0.03, g);   // the ladder's rungs
    for (const sx of [0, 0.12]) box(0.012, P + 0.03, 0.012, S.m.beam, sx, -0.02, pd / 2 + 0.03, g);
    lantern(g, S, 0.22, P + 0.42, pd / 2 - 0.02);
    const net = mat(null, '#4a4a3a'); box(0.2, 0.16, 0.006, net, pw / 2 - 0.12, P + 0.06, pd / 2 + 0.01, g);       // a net hung to dry
    const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.02, 0.09, 7), mat(null, '#6a5a38')); basket.position.set(pw / 2 + 0.02, P - 0.06, 0.05); g.add(basket);
  },
  // The Drowned Eel: the waystation's tavern (and the Guild's board), bigger, two storeys on piles, a porch over
  // the deck with a bench, two lanterns and the board by the door, an eel on the sign.
  stilttavern(S, g, r) {
    const P = 0.18, w = 1.0, d = 0.7, h1 = 0.52, h2 = 0.4, pw = w + 0.3, pd = d + 0.34;
    for (let i = 0; i < 4; i++) for (const z of [-pd / 2, pd / 2]) box(0.05, P + 0.02, 0.05, S.m.beam, -pw / 2 + (pw * i) / 3, -0.02, z, g);
    box(pw + 0.04, 0.035, pd + 0.04, S.m.wood, 0, P, 0, g);
    const hs = new THREE.Group(); hs.position.set(-0.02, P + 0.035, -0.08); g.add(hs);
    storeyBlock(S, hs, w, d, 0, h1, S.m.lower, true, { doorZ: 0.05 });
    doorOn(hs, S, { side: 'z', wallW: w, wallD: d }, 0.05, 0.24, 0.46, true);
    storeyBlock(S, hs, w + S.jetty * 2, d + S.jetty * 2, h1, h2, S.m.upper, true, { timber: true });
    roofOver(S, hs, w + S.jetty * 2, d + S.jetty * 2, h1 + h2, S.roofRise * 1.1);
    chimney(hs, S, 0.34, -0.12, h1 + h2, 0.42);
    sign(hs, S, 0.32, 0.48, d / 2);
    const po = new THREE.Group(); po.position.set(0.1, P + 0.035, d / 2 + 0.06); g.add(po);
    // (2026-11-15: a pent roof over it hid whoever stood at the door from the camera, a third of them in view:
    // level-design-rules.md §1.1; now an open frame, posts and a beam with the lanterns, the door in plain sight)
    for (const x of [-0.3, 0.42]) box(0.035, 0.56, 0.035, S.m.beam, x, 0, 0.1, po);
    box(0.8, 0.04, 0.04, S.m.beam, 0.06, 0.56, 0.1, po);
    box(0.36, 0.03, 0.08, S.m.wood, 0.02, 0.09, 0.08, po);                                              // the bench
    lantern(po, S, -0.3, 0.5, 0.13); lantern(po, S, 0.42, 0.5, 0.13);
    const nb = new THREE.Group(); nb.position.set(-0.44, P + 0.035, d / 2 + 0.06); g.add(nb);           // the Guild's board
    for (const sx of [-1, 1]) box(0.025, 0.32, 0.025, S.m.beam, sx * 0.13, 0, 0, nb);
    box(0.3, 0.18, 0.025, S.m.wood, 0, 0.13, 0, nb); box(0.34, 0.03, 0.06, S.m.roof, 0, 0.31, 0, nb);
    for (const [x, y] of [[-0.08, 0.24], [0.03, 0.19], [0.09, 0.24], [-0.02, 0.15]]) box(0.05, 0.06, 0.03, S.m.paper, x, y, 0.004, nb);
    barrel(g, S, pw / 2 - 0.08, pd / 2 - 0.05);
  },
  // The Stilt House (2026-10-05, the owner: "Saltmere needs an inn for party mgt"): the waystation's lodging, where a
  // company's sellswords wait. Long and narrow on its piles, two storeys under one steep roof, a row of shuttered
  // sleeping-room windows upstairs, a ladder down to a moored punt, a lantern and a hanging sign with a candle on it,
  // and a gallery along its front where the bench sits. Faces the camera (+z), as the tavern does.
  stiltinn(S, g, r) {
    const P = 0.2, w = 1.22, d = 0.56, h1 = 0.48, h2 = 0.34, pw = w + 0.26, pd = d + 0.36;
    for (let i = 0; i < 5; i++) for (const z of [-pd / 2, pd / 2]) box(0.05, P + 0.02, 0.05, S.m.beam, -pw / 2 + (pw * i) / 4, -0.02, z, g);
    for (const x of [-pw / 2, pw / 2]) { const br = box(0.02, 0.02, pd * 1.05, S.m.beam, x, P * 0.45, 0, g); br.rotation.x = 0.35; }   // cross-braces
    box(pw + 0.04, 0.035, pd + 0.04, S.m.wood, 0, P, 0, g);                                             // the platform
    const hs = new THREE.Group(); hs.position.set(0, P + 0.035, -0.1); g.add(hs);
    storeyBlock(S, hs, w, d, 0, h1, S.m.lower, true, { doorZ: -0.2 });
    doorOn(hs, S, { side: 'z', wallW: w, wallD: d }, -0.2, 0.2, 0.4, false);
    storeyBlock(S, hs, w + S.jetty * 2, d + S.jetty * 2, h1, h2, S.m.upper, true, { timber: true });
    roofOver(S, hs, w + S.jetty * 2, d + S.jetty * 2, h1 + h2, S.roofRise * 1.25);
    chimney(hs, S, -0.42, -0.1, h1 + h2, 0.4); chimney(hs, S, 0.44, -0.1, h1 + h2, 0.34);
    sign(hs, S, -0.46, 0.46, d / 2);
    const candle = mat(null, '#e8d8a8'); box(0.02, 0.06, 0.012, candle, -0.46, 0.43, d / 2 + 0.06, hs);   // the candle painted on the sign
    const ga = new THREE.Group(); ga.position.set(0, P + 0.035, d / 2 - 0.02); g.add(ga);                // the gallery: a rail, posts, a bench
    for (const x of [-0.56, -0.1, 0.36, 0.6]) box(0.03, 0.2, 0.03, S.m.beam, x, 0, 0.12, ga);
    box(1.2, 0.025, 0.025, S.m.beam, 0.02, 0.18, 0.12, ga);
    box(0.4, 0.03, 0.08, S.m.wood, 0.2, 0.09, 0.02, ga);
    lantern(ga, S, -0.2, 0.36, 0.1); lantern(ga, S, 0.6, 0.36, 0.1);
    for (let i = 0; i < 5; i++) box(0.11, 0.012, 0.018, S.m.wood, pw / 2 - 0.16, P - 0.04 - i * 0.045, pd / 2 + 0.03, g);   // the ladder down to the water
    for (const sx of [pw / 2 - 0.22, pw / 2 - 0.1]) box(0.012, P + 0.03, 0.012, S.m.beam, sx, -0.02, pd / 2 + 0.03, g);
    const blanket = mat(null, '#6a4a3a'); box(0.22, 0.012, 0.1, blanket, -0.3, P + h1 + 0.06, d / 2 + 0.12, g);   // bedding aired over the gallery rail
  },
  // The waystation's well: a rain cistern, a staved tub on a stand under a little roof, a dipper on a hook.
  cistern(S, g, r) {
    for (const [x, z] of [[-0.12, -0.12], [0.12, -0.12], [-0.12, 0.12], [0.12, 0.12]]) box(0.03, 0.14, 0.03, S.m.beam, x, 0, z, g);
    const tub = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.14, 0.2, 12), S.m.wood); tub.position.set(0, 0.24, 0); g.add(tub);
    for (const y of [0.17, 0.31]) { const h = new THREE.Mesh(new THREE.TorusGeometry(0.152, 0.008, 4, 14), S.m.trim); h.rotation.x = Math.PI / 2; h.position.y = y; g.add(h); }
    for (const sx of [-1, 1]) box(0.025, 0.34, 0.025, S.m.beam, sx * 0.17, 0.14, 0, g);
    const rf = box(0.42, 0.025, 0.3, S.m.roof, 0, 0.5, 0, g); rf.rotation.x = 0.15;
    box(0.012, 0.012, 0.12, S.m.trim, 0.17, 0.4, 0.06, g);
  },
  // A fen punt: a flat-bottomed boat, square at both ends, its pole laid along it.
  punt(S, g, r) {
    box(0.18, 0.025, 0.56, S.m.wood, 0, 0.0, 0, g);
    for (const sx of [-1, 1]) box(0.02, 0.06, 0.56, S.m.beam, sx * 0.09, 0.0, 0, g);
    for (const sz of [-1, 1]) box(0.18, 0.05, 0.02, S.m.beam, 0, 0.0, sz * 0.28, g);
    const pole = box(0.012, 0.012, 0.7, S.m.beam, 0.05, 0.05, 0.02, g); pole.rotation.y = 0.08;
  },
  // Eel traps: a stake in the water with two wicker cones lashed to it, mouths down-stream.
  eeltrap(S, g, r) {
    box(0.025, 0.36, 0.025, S.m.beam, 0, -0.02, 0, g);
    const wick = mat(null, '#6a5a38');
    for (const [y, a] of [[0.06, 0.3], [0.16, -0.4]]) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.2, 7, 1, true), wick); c.position.set(0.06, y, 0); c.rotation.z = Math.PI / 2 + a * 0.3; g.add(c); }
  },
  // Saltmere's landing gate (the way in from the canal road): two tall piles either side of the boardwalk, a beam
  // across with the town's board hung under it (an eel on it), a lantern on each pile. The boardwalk runs along x, so
  // the piles stand apart along z and the board faces the camera's +x.
  landing(S, g, r) {
    const H = 0.62, Z = 0.25;
    for (const sz of [-1, 1]) {
      box(0.06, H, 0.06, S.m.beam, 0, -0.02, sz * Z, g);
      box(0.09, 0.03, 0.09, S.m.trim, 0, H - 0.02, sz * Z, g);
      lantern(g, S, 0.02, H + 0.2, sz * Z);
      const brace = box(0.025, 0.2, 0.025, S.m.beam, 0, H - 0.22, sz * (Z - 0.08), g); brace.rotation.x = sz * 0.7;
    }
    box(0.07, 0.06, Z * 2 + 0.14, S.m.beam, 0, H - 0.06, 0, g);                                        // the beam
    for (const sz of [-1, 1]) box(0.008, 0.08, 0.008, S.m.trim, 0.02, H - 0.14, sz * 0.12, g);           // the board's chains
    box(0.03, 0.12, 0.3, S.m.signboard, 0.02, H - 0.26, 0, g);                                           // the board
    const eel = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 4), mat(null, '#b8a060')); eel.scale.set(0.008, 0.022, 0.11); eel.position.set(0.04, H - 0.2, 0); eel.rotation.x = 0.2; g.add(eel);
  },
  // Wenna Pike's ferry stage (world doc v1.23; sim tower.js): an arch over the end of the jetty off Saltmere's boardwalk,
  // where her punt takes companies out to the Mere Tower (2026-10-05, the owner: it wasn't obvious where to go). Taller
  // than the landing gate, a lantern high on each post and one low (it shows across the dark), a black board painted
  // with a pale tower hung square to the camera (+z), and the bell you ring for her. The jetty runs under it, along z.
  ferrystage(S, g, r) {
    const H = 0.86, X = 0.22;
    for (const sx of [-1, 1]) {
      box(0.07, H, 0.07, S.m.beam, sx * X, H / 2 - 0.02, 0, g);
      box(0.1, 0.03, 0.1, S.m.trim, sx * X, H - 0.01, 0, g);
      lantern(g, S, sx * X, H + 0.2, 0); lantern(g, S, sx * (X + 0.06), 0.46, 0.02);
      const brace = box(0.025, 0.2, 0.025, S.m.beam, sx * (X - 0.08), H - 0.2, 0, g); brace.rotation.z = -sx * 0.7;
    }
    box(X * 2 + 0.16, 0.06, 0.08, S.m.beam, 0, H - 0.04, 0, g);                                         // the beam
    for (const sx of [-1, 1]) box(0.008, 0.08, 0.008, S.m.trim, sx * 0.12, H - 0.12, 0.02, g);           // the board's chains
    box(0.32, 0.2, 0.03, mat(null, '#1a181e'), 0, H - 0.27, 0.02, g);                                   // the black board…
    box(0.05, 0.14, 0.034, mat(null, '#c8d0dc'), 0, H - 0.27, 0.02, g);                                 // …its pale tower…
    box(0.08, 0.025, 0.034, mat(null, '#c8d0dc'), 0, H - 0.2, 0.02, g);                                  // …and the tower's lit top
    const bell = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 4, 0, Math.PI * 2, 0, Math.PI * 0.6), mat(null, '#8a7a48'));
    bell.scale.set(0.045, 0.06, 0.045); bell.position.set(X + 0.1, H - 0.14, 0); g.add(bell);           // the bell for Wenna, off the beam's end
  },
  // ── the Fens' sites (M8 slice 3; world doc v1.20 §3.2). Each way in faces the camera (+z), where the overland's
  // exit is, with a lantern by it.
  // Toadking's Mound: an island of stolen boats. A turfed mound with a hall roofed in three hulls laid keel-up, side by
  // side; its door framed in oars under a painted wooden crown on a boat-hook; more hulls on their sides along the
  // shore, a punt pulled up, stakes, reeds.
  boathall(S, g, r) {
    // (the art pass, 2026-11-15, the owner: "are they the right size and look good enough?": the hall stood lower than a
    // man and its door was 0.7 of one; now the hall is two men high on its mound, three hulls keel-up its roof, and the way
    // in is a passage out of the mound's face, a man and a third high, roofed with a fourth boat and lit either side.
    // A figure is 0.35 of a kit unit; the footprint is the one the sim walks round, envfoot.js)
    const turf = (ny, y, q) => (ny > 0.5 ? tint(ROCK.grass, 0.72 + q * 0.2) : tint(C3('#3e352a'), 0.8 + q * 0.2));
    const mg = new THREE.SphereGeometry(0.8, 12, 5, 0, Math.PI * 2, 0, Math.PI / 2); mg.scale(1.2, 0.42, 1);
    const mound = new THREE.Mesh(faceted(mg, r, 0.05, turf), vmat()); mound.position.set(-0.05, 0, -0.1); g.add(mound);
    const hull = (x, y, z, len, wide, ry, rz = 0, k = 1) => {
      const hg = new THREE.Group(); hg.position.set(x, y, z); hg.rotation.set(0, ry, rz); g.add(hg);
      const geo = new THREE.SphereGeometry(1, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2); geo.scale(wide, wide * 0.8, len);
      const wood = mat(tex('planks', '#' + new THREE.Color('#77705f').multiplyScalar(k).getHexString(), 61 + Math.floor(r() * 9)));   // weathered silver-grey, paler than the mound
      hg.add(new THREE.Mesh(geo, wood));
      box(0.025, 0.03, len * 1.7, S.m.beam, 0, wide * 0.78, 0, hg);                                   // the keel
      for (const sz of [-1, 1]) box(0.02, 0.05, 0.02, S.m.beam, 0, wide * 0.7, sz * len * 0.88, hg);   // stem and stern posts
      return hg;
    };
    // the hall on the mound's crown: a tarred plank wall, three hulls keel-up over it, the middle one longest and highest
    box(0.94, 0.32, 0.66, S.m.wood, 0, 0.22, -0.24, g);
    for (let i = 0; i < 5; i++) box(0.035, 0.34, 0.035, S.m.beam, -0.44 + i * 0.22, 0.2, 0.1, g);         // its posts, on the face
    hull(-0.3, 0.54, -0.24, 0.4, 0.2, 0, 0, 0.9); hull(0.02, 0.56, -0.22, 0.46, 0.24, 0); hull(0.33, 0.53, -0.26, 0.38, 0.19, 0, 0, 0.85);
    // the way in: a passage out of the mound's face, plank cheeks, a smaller boat keel-up for its roof, the mouth dark
    const P = new THREE.Group(); P.position.set(0.02, 0, 0.4); g.add(P);
    box(0.34, 0.47, 0.5, mat(null, '#0c0a0c'), 0, 0, -0.04, P);
    for (const sx of [-1, 1]) box(0.06, 0.48, 0.5, S.m.wood, sx * 0.2, 0, -0.04, P);
    hull(0.02, 0.47, 0.36, 0.3, 0.21, 0, 0, 0.95);
    for (let i = 0; i < 3; i++) dress(box(0.3, 0.014, 0.06, S.m.wood, 0.02, 0, 0.66 + i * 0.03, g)).rotation.y = (r() - 0.5) * 0.15;   // planks over the mud to the mouth
    // its frame: two oars stood up either side of the mouth, a lintel plank over it with the Toadking's count of boats, notched
    for (const sx of [-1, 1]) { const oar = box(0.026, 0.56, 0.024, S.m.beam, sx * 0.25, 0, 0.23, P); oar.rotation.z = -sx * 0.06; const blade = box(0.07, 0.13, 0.014, S.m.wood, sx * 0.27, 0.54, 0.23, P); blade.rotation.z = -sx * 0.06; }
    box(0.5, 0.05, 0.06, S.m.wood, 0, 0.47, 0.22, P);
    for (let i = 0; i < 7; i++) box(0.012, 0.03, 0.01, mat(null, '#1a1612'), -0.18 + i * 0.06, 0.48, 0.255, P);
    lantern(P, S, -0.29, 0.46, 0.27); lantern(P, S, 0.31, 0.46, 0.27);
    // the boat-hook by the door, the Toadking's crown on its head, over the hall's roof line
    box(0.025, 1.0, 0.025, S.m.beam, 0.42, 0, 0.5, g);
    const hook = box(0.014, 0.1, 0.014, S.m.trim, 0.45, 1.0, 0.5, g); hook.rotation.z = -0.8;
    const gold = mat(null, '#a8843a');
    box(0.11, 0.035, 0.11, gold, 0.42, 1.03, 0.5, g);
    for (const [dx, dz] of [[-0.045, -0.045], [0.045, -0.045], [-0.045, 0.045], [0.045, 0.045]]) box(0.02, 0.05, 0.02, gold, 0.42 + dx, 1.065, 0.5 + dz, g);
    // hulls on their sides along the shore, a punt, stakes, reeds
    hull(-0.72, 0.1, 0.2, 0.36, 0.13, 0.9, 1.25, 0.8); hull(0.72, 0.1, -0.3, 0.32, 0.12, -0.5, -1.2, 0.75); hull(-0.5, 0.08, -0.7, 0.3, 0.12, 0.2, 1.3, 0.7);
    box(0.16, 0.025, 0.44, S.m.wood, 0.66, 0, 0.36, g).rotation.y = -0.6;
    for (const [x, z, h] of [[-0.62, 0.52, 0.3], [-0.45, 0.62, 0.24], [0.8, 0.08, 0.28]]) { const st = new THREE.Mesh(new THREE.ConeGeometry(0.022, h, 5), S.m.beam); st.position.set(x, h / 2, z); st.rotation.z = (r() - 0.5) * 0.4; g.add(st); }
    const reed = mat(null, '#6a6a3e');
    for (const [cx, cz] of [[-0.86, -0.1], [0.9, 0.36], [-0.24, 0.66], [0.4, -0.8]]) for (let i = 0; i < 7; i++) {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.01, 0.14 + r() * 0.08, 3), reed); b.position.set(cx + (r() - 0.5) * 0.09, 0.07, cz + (r() - 0.5) * 0.09); b.rotation.set((r() - 0.5) * 0.7, 0, (r() - 0.5) * 0.7); g.add(b); }
  },
  // The Canal Locks: the lock-keepers' hall, imperial ashlar under a slate roof with a squat stair-tower, its door to
  // the camera; on its canal side (+x) a stone pier with the windlass the gates were worked by, a gate's balance beam
  // run out over it, and a spare gate leaf lying in the reeds.
  lockhall(S, g, r) {
    // (the art pass, 2026-11-15: it was a one-storey cottage with a door a man high, and nothing said *locks*; now the
    // lock-keepers' hall is two storeys of ashlar and timber with its stair-tower over the roof, the door a man and a third,
    // and on its canal side the lock itself: a stone chamber with water in it, a pair of mitre gates at each end, their
    // long balance beams out over the copings, the capstan that worked them. Within the old footprint, envfoot.js)
    const w = 0.66, d = 0.56, h1 = 0.5, h2 = 0.32, st = S.m.ashlar, X0 = -0.24;
    const hall = new THREE.Group(); hall.position.x = X0; g.add(hall);
    box(w + 0.08, 0.06, d + 0.08, S.m.stoneDark, 0, 0, 0, hall);                                        // the plinth, water-stained
    storeyBlock(S, hall, w, d, 0.06, h1, st, true, { doorZ: 0.06 });
    doorOn(hall, S, { side: 'z', wallW: w, wallD: d }, 0.06, 0.24, 0.48, true);
    storeyBlock(S, hall, w + S.jetty * 2, d + S.jetty * 2, 0.06 + h1, h2, S.m.upper, true, { timber: true });
    roofOver(S, hall, w + S.jetty * 2, d + S.jetty * 2, 0.06 + h1 + h2, S.roofRise * 0.9, true); chimney(hall, S, 0.18, -0.12, 0.06 + h1 + h2, 0.34);
    const tw = new THREE.Group(); tw.position.set(-w / 2 - 0.02, 0, -d / 2 + 0.12); hall.add(tw);
    box(0.26, 1.22, 0.26, st, 0, 0, 0, tw); hipRoof(tw, 0.26, 1.22, 0.26, S.m.roof);
    for (const y of [0.5, 0.95]) windowOn(tw, S, { side: 'z', wallW: 0.26, wallD: 0.26 }, 0, y, 0.06, 0.12, { lit: y > 0.9 });
    lantern(hall, S, -0.17, 0.48, d / 2 + 0.05); lantern(hall, S, 0.29, 0.48, d / 2 + 0.05);
    barrel(hall, S, -0.28, d / 2 + 0.14);
    // the lock: a stone chamber along z beside the hall, the canal's water in it, its copings a step over the bank
    const L = new THREE.Group(); L.position.set(0.72, 0, -0.04); g.add(L);
    const LW = 0.36, LL = 0.84, cw = 0.1;
    for (const sx of [-1, 1]) { box(cw, 0.14, LL, st, sx * (LW / 2 + cw / 2), 0, 0, L); box(cw + 0.02, 0.03, LL + 0.02, S.m.stoneDark, sx * (LW / 2 + cw / 2), 0.14, 0, L); }
    const water = new THREE.Mesh(new THREE.BoxGeometry(LW, 0.02, LL), mat(null, '#2c3e40')); water.position.set(0, 0.04, 0); L.add(water);
    // a pair of mitre gates at each end, closed to a shallow V upstream, with a walk-board over them
    for (const [z, sgn] of [[-LL / 2 + 0.05, -1], [LL / 2 - 0.05, 1]]) {
      for (const sx of [-1, 1]) {
        const leaf = new THREE.Group(); leaf.position.set(sx * LW / 2, 0, z); leaf.rotation.y = -sx * sgn * 0.32; L.add(leaf);
        box(LW / 2 + 0.03, 0.22, 0.035, S.m.wood, -sx * (LW / 4 + 0.01), 0.02, 0, leaf);
        for (const y of [0.06, 0.15]) box(LW / 2 + 0.04, 0.025, 0.045, S.m.trim, -sx * (LW / 4 + 0.01), y, 0, leaf);
        // the balance beam: long, out over the coping and the bank, a man's waist high
        const beam = box(0.42, 0.05, 0.06, S.m.beam, sx * 0.16, 0.24, sgn * 0.05, leaf); beam.rotation.y = sx * sgn * 0.12;
      }
      box(LW + 0.06, 0.02, 0.07, S.m.wood, 0, 0.24, z, L);
    }
    // the capstan on the coping at the downstream gate, its bars and chain
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.14, 10), S.m.wood); cap.position.set(LW / 2 + cw / 2, 0.24, LL / 2 - 0.2); L.add(cap);
    for (let i = 0; i < 2; i++) { const bar = box(0.26, 0.016, 0.016, S.m.beam, LW / 2 + cw / 2, 0.28, LL / 2 - 0.2, L); bar.rotation.y = (i * Math.PI) / 2 + 0.3; }
    lantern(L, S, -(LW / 2 + cw / 2), 0.5, LL / 2 - 0.12);
    // a spare gate leaf lying in the reeds behind
    const leaf = new THREE.Group(); leaf.position.set(0.12, 0.03, -0.22); leaf.rotation.set(-Math.PI / 2 + 0.1, 0.4, 0); g.add(leaf);
    box(0.36, 0.3, 0.04, S.m.wood, 0, 0, 0, leaf); for (const y of [0.06, 0.2]) box(0.38, 0.03, 0.05, S.m.trim, 0, y, 0, leaf);
  },
  // The Sickpools: three imperial vats, stone-ringed tubs on a flagged floor, still brimming green; Vat Seven at the
  // front drained, a ladder down into it; a pipe run between them, a broken valve wheel, a Cult lantern-pole.
  vats(S, g, r) {
    const st = S.m.ashlar, slime = mat(null, '#5a8a3a'), dark = mat(null, '#0e0c0c');
    box(1.3, 0.03, 1.0, S.m.stoneDark, 0, 0, -0.05, g);
    const vat = (x, z, rad, full) => {
      const v = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad * 1.05, 0.26, 14), st); v.position.set(x, 0.13, z); g.add(v);
      for (const y of [0.06, 0.2]) { const h = new THREE.Mesh(new THREE.TorusGeometry(rad * 1.02, 0.012, 4, 18), S.m.trim); h.rotation.x = Math.PI / 2; h.position.set(x, y, z); g.add(h); }
      const top = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.92, rad * 0.92, 0.01, 14), full ? slime : dark); top.position.set(x, full ? 0.266 : 0.262, z); g.add(top);   // (no glow flag: in 3D a glowing part takes the world's window glass, dark by day, and the slime went black; 2026-11-15)
      if (full) for (let i = 0; i < 3; i++) { const drip = box(0.03, 0.12 + r() * 0.08, 0.012, slime, x + (r() - 0.5) * rad, 0.04, z + rad * 0.98, g); drip.rotation.y = (r() - 0.5) * 0.5; }
    };
    vat(-0.36, -0.3, 0.26, true); vat(0.32, -0.36, 0.24, true); vat(0.42, 0.24, 0.2, true); vat(-0.14, 0.24, 0.24, false);
    for (let i = 0; i < 6; i++) box(0.012, 0.02, 0.07, S.m.wood, -0.14, 0.23 - i * 0.035, 0.24 + 0.24 - i * 0.005, g);   // the ladder's rungs, over the lip
    for (const sx of [-1, 1]) { const rail = box(0.014, 0.28, 0.014, S.m.beam, -0.14 + sx * 0.04, 0.02, 0.48, g); rail.rotation.x = -0.25; }
    const pipe = (x0, z0, x1, z1) => { const l = Math.hypot(x1 - x0, z1 - z0), p = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, l, 8), S.m.trim); p.rotation.set(0, -Math.atan2(z1 - z0, x1 - x0), Math.PI / 2); p.position.set((x0 + x1) / 2, 0.3, (z0 + z1) / 2); g.add(p); };
    pipe(-0.36, -0.3, 0.32, -0.36); pipe(0.32, -0.36, 0.42, 0.24);
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.008, 4, 10), S.m.trim); wheel.position.set(0, 0.33, -0.33); g.add(wheel);
    box(0.02, 0.62, 0.02, S.m.beam, 0.12, 0.02, 0.5, g);                                                 // a Cult lantern-pole, its cage empty
    const cage = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.08, 6, 1, true), S.m.trim); cage.position.set(0.12, 0.6, 0.54); g.add(cage);
    lantern(g, S, -0.42, 0.34, 0.4);
    const reed = mat(null, '#5e6a3a');
    for (const [cx, cz] of [[-0.66, 0.36], [0.68, -0.1], [0.66, 0.5]]) for (let i = 0; i < 6; i++) {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.009, 0.1 + r() * 0.06, 3), reed); b.position.set(cx + (r() - 0.5) * 0.08, 0.05, cz + (r() - 0.5) * 0.08); b.rotation.set((r() - 0.5) * 0.7, 0, (r() - 0.5) * 0.7); g.add(b); }
  },
  // The Drowned Abbey: the binding clergy's abbey church standing in the canal's flood, sunk to its sills and leaning;
  // the nave long and whole-roofed, its bell tower at the front still standing (the bells ring on their own), the
  // west door to the camera at the causeway's end, a broken cloister arcade off its side, the water lapping it.
  abbey(S, g, r) {
    const st = S.m.ashlar, w = 0.7, d = 1.3, h = 0.86;
    const nave = new THREE.Group(); nave.position.set(0.05, -0.1, -0.2); nave.rotation.set(0.03, 0, -0.04); g.add(nave);
    box(w, h, d, st, 0, 0, 0, nave);
    for (let i = 0; i < 4; i++) windowOn(nave, S, { side: 'x', wallW: w, wallD: d }, -d / 2 + (d * (i + 0.5)) / 4, h * 0.62, 0.08, 0.3, { pointed: true, lit: i === 1 });
    buttresses(S, nave, w, d, h);
    gable(nave, w, d, h, S.roofRise * w / 2 * 1.5, S.m.roof, st, 0.06, 0.04);
    const tw = new THREE.Group(); tw.position.set(-0.1, -0.08, d / 2 - 0.1); tw.rotation.z = 0.03; g.add(tw);
    box(0.36, 1.36, 0.34, st, 0, 0, 0, tw);
    doorOn(tw, S, { side: 'z', wallW: 0.36, wallD: 0.34 }, 0, 0.22, 0.56, false);   // (2026-11-15: 0.36 high, sunk 0.08: under a man; now a man and a third over the flood. No arch: doorOn's
    // stands out of the wall a door's half-width, and on a wider door it pushed the footprint over the exit, outdoor.js DOOR_Y)
    box(0.3, 0.06, 0.05, st, 0, 0.56, 0.17, tw);                                                    // a plain lintel
    windowOn(tw, S, { side: 'z', wallW: 0.36, wallD: 0.34 }, 0, 0.98, 0.1, 0.2, { pointed: true, lit: false });
    windowOn(tw, S, { side: 'x', wallW: 0.36, wallD: 0.34 }, 0, 0.98, 0.1, 0.2, { pointed: true, lit: false });
    crenels(tw, S, 0.36, 0.34, 1.36, st, 0.06);
    const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.07, 0.09, 10), mat(null, '#6a5a3a')); bell.position.set(0, 1.0, 0.12); tw.add(bell);
    // the cloister arcade off the +x side: three arches, the last fallen
    const cl = new THREE.Group(); cl.position.set(w / 2 + 0.2, -0.06, 0.1); g.add(cl);
    for (let i = 0; i < 4; i++) box(0.07, i === 3 ? 0.14 : 0.42, 0.07, st, 0, 0, -0.4 + i * 0.26, cl);
    for (let i = 0; i < 2; i++) box(0.07, 0.06, 0.3, st, 0, 0.42, -0.27 + i * 0.26, cl);
    box(0.16, 0.07, 0.12, st, 0.1, 0, 0.5, cl).rotation.y = 0.5;
    // the flood: dark water round the walls' feet, weed on the stones, a dead tree, a lantern on the causeway post
    const water = mat(null, '#2c3e3e');
    for (const [x, z, sx, sz] of [[0, 0.1, 1.2, 1.0], [0.5, 0.6, 0.6, 0.4], [-0.55, -0.2, 0.5, 0.8]]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.004, 18), water); p.scale.set(sx, 1, sz); p.position.set(x, 0.002, z); g.add(p); }
    deadTree(g, r, -0.62, 0.35, 0.9);
    box(0.03, 0.34, 0.03, S.m.beam, 0.14, 0, 0.62, g); lantern(g, S, 0.14, 0.36, 0.62);
    lantern(tw, S, -0.15, 0.56, 0.08); lantern(tw, S, 0.15, 0.56, 0.08);   // (the west door lit either side, for dusk)
  },
  // Reedholm, the Grey Sisters' prioress house, on its rise: a small chapel and a dormitory range round a walled
  // garth, the bell-cote over the chapel's gable, and in the chapel's front, below the sill, the low iron-banded door
  // of the undercroft (the hidden site's way in).
  priory(S, g, r) {
    const st = S.m.ashlar;
    const rise = new THREE.SphereGeometry(0.9, 12, 4, 0, Math.PI * 2, 0, Math.PI / 2); rise.scale(1.15, 0.16, 1);
    g.add(new THREE.Mesh(faceted(rise, r, 0.03, (ny, y, q) => (ny > 0.6 ? tint(ROCK.grass, 0.72 + q * 0.18) : tint(ROCK.base, 0.78 + q * 0.2))), vmat()));
    const ch = new THREE.Group(); ch.position.set(-0.12, 0.1, -0.05); g.add(ch);
    const w = 0.46, d = 0.8, h = 0.66;   // (2026-11-15: 0.5; taller, so the undercroft's door under its sill is a man high)
    box(w, h, d, st, 0, 0, 0, ch);
    for (let i = 0; i < 3; i++) windowOn(ch, S, { side: 'x', wallW: w, wallD: d }, -d / 2 + (d * (i + 0.5)) / 3, h * 0.6, 0.07, 0.2, { pointed: true, lit: i === 2 });
    windowOn(ch, S, { side: 'z', wallW: w, wallD: d }, 0, h * 0.76, 0.1, 0.2, { pointed: true, lit: true });
    gable(ch, w, d, h, S.roofRise * w / 2 * 1.4, S.m.roof, st, 0.06, 0.04);
    box(0.08, 0.14, 0.06, st, 0, h + 0.28, d / 2 - 0.03, ch);                                           // the bell-cote
    // the undercroft door: low in the chapel's front, half below the ground, steps down to it, iron bands
    box(0.28, 0.42, 0.05, mat(null, '#0c0a0c'), 0, -0.08, d / 2 + 0.02, ch);
    box(0.21, 0.37, 0.012, S.m.door, 0, -0.06, d / 2 + 0.05, ch);
    for (const y of [0.0, 0.14, 0.26]) box(0.22, 0.016, 0.015, S.m.trim, 0, y, d / 2 + 0.058, ch);
    for (const sx of [-1, 1]) box(0.05, 0.44, 0.07, st, sx * 0.155, -0.08, d / 2 + 0.04, ch);   // its jambs
    box(0.36, 0.06, 0.08, st, 0, 0.34, d / 2 + 0.045, ch);                                           // its lintel
    for (let i = 0; i < 3; i++) box(0.32, 0.025, 0.07, st, 0, -0.1 + i * 0.03, d / 2 + 0.16 - i * 0.05, ch);   // steps down to it
    // the dormitory range and the garth wall, behind and to the side
    const dm = new THREE.Group(); dm.position.set(0.42, 0.1, -0.26); g.add(dm);
    storeyBlock(S, dm, 0.36, 0.5, 0, 0.36, S.m.upper, true, {}); roofOver(S, dm, 0.36, 0.5, 0.36, S.roofRise, false);
    for (const [x, z, l, ry] of [[0.42, 0.26, 0.4, 0], [0.62, 0.04, 0.5, Math.PI / 2], [-0.5, -0.4, 0.5, Math.PI / 2]]) box(l, 0.12, 0.05, st, x, 0.08, z, g).rotation.y = ry;
    lantern(g, S, 0.12, 0.42, 0.42);
    deadTree(g, r, 0.66, -0.62, 0.8);
  },
  // The Tithe Mill (M5): Lord Pellam's watermill. A stone ground storey, a timbered loft under a
  // steep roof, a big undershot wheel on the +x side (the river's), a sluice and a mill-race, sacks
  // of the tithe grain by the door, and the Redhand's mark: a red rag on a pole, a burned cart.
  watermill(S, g, r) {
    const w = 0.62, d = 0.5, h1 = 0.36, h2 = 0.3;
    storeyBlock(S, g, w, d, 0, h1, S.m.stone, true, { doorZ: -0.1 });
    storeyBlock(S, g, w, d, h1, h2, S.m.upper, true, { timber: true });
    doorOn(g, S, { side: 'z', wallW: w, wallD: d }, -0.1, 0.16, 0.3, true);
    roofOver(S, g, w, d, h1 + h2, S.roofRise * 1.25, true); chimney(g, S, -0.18, -0.1, h1 + h2, 0.34);
    // the wheel: a rim of paddles on a hub, half in the race, turning out of the +x wall
    const wh = new THREE.Group(); wh.position.set(w / 2 + 0.09, 0.2, 0.02); g.add(wh);
    const R = 0.24, wood = S.m.wood;
    for (const zz of [-0.07, 0.07]) { const rim = new THREE.Mesh(new THREE.TorusGeometry(R, 0.018, 5, 18), S.m.beam); rim.rotation.y = Math.PI / 2; rim.position.x = zz * 0; rim.position.z = zz; rim.rotation.set(0, 0, 0); rim.position.set(0, 0, zz); wh.add(rim); }
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, pad = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.09, 0.16), wood); pad.position.set(0, Math.sin(a) * R, 0); pad.position.x = Math.cos(a) * R; pad.rotation.z = a; wh.add(pad); }
    wh.rotation.y = Math.PI / 2;
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.22, 8), S.m.trim); hub.rotation.x = Math.PI / 2; hub.position.set(w / 2 + 0.09, 0.2, 0.02); hub.rotation.set(0, 0, Math.PI / 2); g.add(hub);
    // the race: a stone channel of water under the wheel, and the sluice gate upstream
    const water = mat(null, '#2e5a78');
    box(0.2, 0.01, 0.9, water, w / 2 + 0.09, 0, 0.02, g);
    for (const sx of [-1, 1]) box(0.03, 0.06, 0.9, S.m.stoneDark, w / 2 + 0.09 + sx * 0.115, 0, 0.02, g);
    box(0.24, 0.16, 0.03, S.m.wood, w / 2 + 0.09, 0, -0.4, g);
    // the tithe: sacks by the door, a burned-out cart, a Redhand rag on a pole
    for (const [x, z, k] of [[0.08, 0.34, 1], [0.16, 0.36, 0.85], [0.12, 0.44, 0.9], [-0.28, 0.36, 1]]) sackMesh(g, S, x, z, k * 1.2, k * 2);
    const cart = new THREE.Group(); cart.position.set(-0.46, 0, 0.3); cart.rotation.y = 0.5; g.add(cart);
    const char = mat(null, '#221a16');
    box(0.26, 0.05, 0.16, char, 0, 0.06, 0, cart); for (const sz of [-1, 1]) { const wl = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.012, 4, 10), char); wl.position.set(0.02, 0.06, sz * 0.09); cart.add(wl); }
    box(0.012, 0.44, 0.012, S.m.beam, 0.3, 0, 0.34, g);
    box(0.1, 0.06, 0.006, mat(null, '#8a2a20'), 0.35, 0.36, 0.34, g);
    lantern(g, S, -0.24, 0.3, d / 2 + 0.05);
  },
  // The Sunken Chapel (M5): an imperial chapel half-swallowed by the marsh. The nave leans and sinks
  // (its floor is under the ground plane: the bake keeps only what's above), the bell tower is a
  // broken stump, the roof has fallen in at the back, and still water and reeds lie around it.
  // The Sunken Chapel (the owner, 2026-11-10: "not up to the new art standards"; docs/vale-landmarks-proposal.md): an
  // imperial chapel the river marsh has half swallowed, standing in black water to its sills and leaning; pale stone
  // under a green line of slime; the near end roofed in slate with an empty bell-cote on its gable, the far end fallen in
  // to its rafters; the dry porch up out of the water on its steps (the door in the dark behind it, going down), where
  // Hester keeps her skeps on a bench and her lantern; the robed men's cut, planks over the water to a breach in the
  // side wall. The door faces +z, the sim's exit. The water itself is the world's (convert.js marks the footprint's
  // tiles water); the pool here (`bakeOnly`) is for the 2D bake alone.
  chapelruin(S, g, r) {
    const WL = -0.12, w = 0.56, d = 0.92, h = 0.86, sink = 0.42, NZ = -0.12;          // WL: the world's water line (Luminati's waterLevel over its riverbed)
    const stone = mat(tex('ashlar', '#a29c8e', 31)), slime = mat(tex('rubble', '#4e5a3c', 32)), slate = mat(tex('slate', '#454a55', 33)), dark = mat(null, '#08080b');
    const pool = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.004, 18), mat(null, '#1e2c30')); pool.scale.set(1.4, 1, 0.95); pool.position.set(0, WL, -0.12); pool.userData.bakeOnly = pool.userData.dress = true; g.add(pool);
    // the nave, sunk and leaning: pale ashlar, the slime to a hand over the water, buttresses, tall empty windows
    const nave = new THREE.Group(); nave.position.set(0, -sink, NZ); nave.rotation.set(0.05, 0.06, -0.13); g.add(nave);
    box(w, h, d, stone, 0, 0, 0, nave);
    box(w + 0.012, sink + WL + 0.1, d + 0.012, slime, 0, 0, 0, nave);
    for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) box(0.07, h * 0.78, 0.08, stone, sx * (w / 2 + 0.035), 0, -d / 2 + 0.16 + i * 0.3, nave);
    for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) { const win = box(0.012, 0.22, 0.08, dark, sx * (w / 2 + 0.002), sink + WL + 0.06, -d / 2 + 0.31 + i * 0.3, nave);
      const head = new THREE.Mesh(new THREE.ConeGeometry(0.057, 0.06, 4, 1), dark); head.scale.set(0.2, 1, 1); head.position.set(sx * (w / 2 + 0.002), sink + WL + 0.31, -d / 2 + 0.31 + i * 0.3); head.rotation.y = Math.PI / 4; nave.add(head); win.userData.dark = true; }
    // the roof: slate over the near half (its gable end over the porch), the far half fallen in to its rafters and ridge
    const rise = 0.34, roof = new THREE.Group(); roof.position.z = d / 4; nave.add(roof); gable(roof, d / 2, w, h, rise, slate, stone, 0.05, 0.035);
    roof.rotation.y = Math.PI / 2;
    for (let i = 0; i < 4; i++) for (const sx of [-1, 1]) { const rf = box(Math.hypot(w / 2, rise) + 0.04, 0.022, 0.022, S.m.beam, sx * w / 4, h + rise / 2 - 0.02, -0.04 - i * 0.12, nave); rf.rotation.z = -sx * Math.atan2(rise, w / 2); if (i === 3 && sx > 0) rf.rotation.y = 0.5; }   // (one fallen askew)
    box(0.03, 0.03, d / 2 + 0.04, S.m.beam, 0, h + rise - 0.02, -d / 4, nave);
    // the front gable's peak: an empty bell-cote, its arch dark
    const cote = new THREE.Group(); cote.position.set(0, h + rise - 0.03, d / 2 - 0.03); nave.add(cote);
    for (const sx of [-1, 1]) box(0.04, 0.16, 0.07, stone, sx * 0.055, 0, 0, cote);
    box(0.17, 0.035, 0.08, stone, 0, 0.16, 0, cote); box(0.07, 0.12, 0.072, dark, 0, 0.02, 0, cote);
    { const cap = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.07, 4, 1), slate); cap.position.y = 0.23; cap.rotation.y = Math.PI / 4; cote.add(cap); }
    // the door in the front wall, going down into the dark (a deep black arch, the water over its foot)
    const door = box(0.17, 0.3, 0.06, dark, 0, sink - 0.02, d / 2 - 0.02, nave);
    { const a = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.06, 10, 1, false, 0, Math.PI), dark); a.rotation.set(Math.PI / 2, 0, Math.PI / 2); a.position.set(0, sink + 0.28, d / 2 - 0.02); nave.add(a); door.userData.dark = true; }
    // the dry porch: a stone stage up out of the water before the door, side walls, a little slate roof, its steps down to the bank
    const P = new THREE.Group(); P.position.set(0, 0, NZ + d / 2 + 0.13); g.add(P);
    box(0.34, 0.23, 0.26, stone, 0, -0.2, 0, P);
    for (let i = 0; i < 2; i++) box(0.3, 0.025, 0.06, stone, 0, 0.005 - i * 0.025, 0.16 + i * 0.05, P);
    for (const sx of [-1, 1]) box(0.05, 0.26, 0.24, stone, sx * 0.15, 0.03, -0.01, P);
    for (const sx of [-1, 1]) { const sl = box(0.21, 0.02, 0.3, slate, sx * 0.085, 0.32, -0.01, P); sl.rotation.z = sx * -0.6; }
    // the robed men's cut: planks across the water to a breach in the side wall (black, its stones fallen out into the mud)
    box(0.012, 0.15, 0.16, dark, w / 2 + 0.004, sink + WL + 0.02, 0.18, nave);
    for (let i = 0; i < 3; i++) { const pl = box(0.36, 0.012, 0.045, S.m.wood, 0.5 + i * 0.002, WL + 0.012, 0.2 + i * 0.05, g); pl.rotation.y = 0.55; }
    for (let i = 0; i < 5; i++) { const k = rockMesh(r, 0.025 + r() * 0.02, 0.6); k.position.set(0.36 + r() * 0.12, WL, 0.0 + r() * 0.2); g.add(k); }
    { const sp = new THREE.Mesh(faceted(solidCone(0.14, 0.09, 7, 2), r, 0.02, (ny, y, q) => tint(C3('#4a4034'), 0.85 + q * 0.2)), vmat()); sp.position.set(0.62, 0.045, 0.62); g.add(sp); }
    // Hester's bees: three skeps on a bench in the dry beside the porch; her lantern on its post at the steps
    box(0.2, 0.014, 0.06, S.m.wood, -0.33, 0.07, 0.66, g); for (const sx of [-1, 1]) box(0.014, 0.07, 0.05, S.m.beam, -0.33 + sx * 0.08, 0, 0.66, g);
    const straw = mat(tex('thatch', '#9a8250', 34));
    for (let i = 0; i < 3; i++) { const sk = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2), straw); sk.scale.set(1, 1.25, 1); sk.position.set(-0.4 + i * 0.07, 0.084, 0.66); g.add(sk); }
    lantern(g, S, 0.21, 0.24, 0.8);
    // the marsh's edge: reeds in clumps round the water, a fallen block out in it
    const reed = mat(null, '#5e6e3e');   // (each blade an open cone: no caps to see)
    for (const [cx, cz] of [[0.68, 0.0], [0.66, 0.36], [-0.66, 0.28], [-0.6, -0.4], [0.5, -0.6], [-0.22, 0.56], [0.36, 0.52]]) for (let i = 0; i < 5; i++) {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.009, 0.1 + r() * 0.07, 3, 1, true), reed); b.position.set(cx + (r() - 0.5) * 0.07, (cz > 0.48 ? 0 : WL) + 0.05, cz + (r() - 0.5) * 0.07); b.rotation.set((r() - 0.5) * 0.7, 0, (r() - 0.5) * 0.7); g.add(b); }
    box(0.16, 0.08, 0.11, stone, -0.48, WL - 0.03, -0.1, g).rotation.y = 0.6;
  },
  // A carter's wagon the dead stopped on the barrows road (world doc §3.1 v1.9, *The road*): tipped on
  // its side across the verge, one wheel off and lying flat, the shafts snapped, the load spilled:
  // barrels, a split sack, a crate. Nobody has come back for it.
  wagon(S, g, r) {
    const wood = S.m.wood, dark = mat(null, '#3e2e22'), iron = S.m.trim;
    const bed = new THREE.Group(); bed.position.set(0, 0.09, 0); bed.rotation.set(0, 0.35, 1.32); g.add(bed);   // on its side
    box(0.4, 0.025, 0.2, wood, 0, -0.012, 0, bed);                                                              // the floor boards
    for (const sz of [-1, 1]) box(0.4, 0.07, 0.015, wood, 0, 0.01, sz * 0.095, bed);                            // the side boards
    box(0.015, 0.07, 0.2, wood, -0.195, 0.01, 0, bed);
    for (let i = 0; i < 4; i++) box(0.012, 0.075, 0.205, dark, -0.15 + i * 0.1, 0.008, 0, bed);                 // the ribs
    const wheel = (parent, x, y, z, rx, ry) => {
      const wg = new THREE.Group(); wg.position.set(x, y, z); wg.rotation.set(rx, ry, 0); parent.add(wg);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.01, 5, 14), dark); wg.add(rim);
      for (let k = 0; k < 6; k++) { const sp = box(0.006, 0.13, 0.006, wood, 0, -0.065, 0, wg); sp.rotation.z = (k / 6) * Math.PI; sp.position.set(0, 0, 0); }
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.03, 8), iron); hub.rotation.x = Math.PI / 2; wg.add(hub);
    };
    wheel(bed, -0.12, -0.06, 0.11, 0, 0); wheel(bed, 0.13, -0.06, 0.11, 0, 0); wheel(bed, -0.12, -0.06, -0.11, 0, 0);
    wheel(g, 0.3, 0.012, 0.18, Math.PI / 2, 0);                                                                 // the fourth, off and flat
    const shaft = box(0.32, 0.016, 0.016, dark, -0.34, 0.01, 0.12, g); shaft.rotation.y = -0.4;                 // the shafts, one snapped short
    const stub = box(0.12, 0.016, 0.016, dark, -0.26, 0.01, -0.02, g); stub.rotation.set(0, 0.2, 0.25);
    // the load: barrels, one on its side and stove in, a split sack, a crate
    for (const [x, z, lie] of [[0.16, 0.24, 0], [0.26, 0.04, 1], [0.05, 0.3, 1]]) {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.04, 0.1, 10), wood); b.position.set(x, lie ? 0.045 : 0.05, z); if (lie) b.rotation.set(Math.PI / 2, 0, r() * 2); g.add(b);
      for (const yy of [-0.03, 0.03]) { const h = new THREE.Mesh(new THREE.TorusGeometry(0.044, 0.004, 3, 12), iron); h.rotation.x = Math.PI / 2; h.position.y = yy; b.add(h); }
    }
    sackMesh(g, S, -0.06, 0.26, 1.1, 1.3); sackMesh(g, S, 0.34, 0.22, 0.9, 0.4);
    const cr = box(0.09, 0.07, 0.09, wood, -0.2, 0, 0.24, g); cr.rotation.y = 0.5;
    for (let i = 0; i < 4; i++) { const k = rockMesh(r, 0.015 + r() * 0.01, 0.5); k.position.set(-0.3 + r() * 0.7, 0, -0.2 + r() * 0.5); g.add(k); }
  },
  // The Scrag Warren (world doc v1.19; the owner, 2026-10-03: "should look like an old mine entrance"): an adit
  // somebody drove into the foot of the north range long before the Vale's memory, worked out, and the hill goblins
  // took and dug on. Art pass (docs/art-critic-warren.md): it was a heap of cones with a black box beside it, side-on
  // to the track, shorter than the people walking up to it. Now, turned to face the track (A):
  //   the hill   a turfed shoulder of the range behind (a dome, not a peak), and a face cut square into it, in courses
  //   the adit   a portal a head taller than a man: a timber set (two battered posts, a sagging cap, lagging over it),
  //              a tunnel going back in two more sets into the dark, a goblin fire deep inside; the old boarding
  //              torn down, two boards still hanging
  //   the works  rusted rails out of it on rotten sleepers, broken off; the ore tub on its side and its ore spilled;
  //              the spoil heap, grassed over; a stack of old pit props
  //   goblins    a horse skull on the cap, a totem with a green rag, stakes along the track, a fire pit, bones
  warren(S, g, r) {
    const A = 0.45, F = new THREE.Group(); F.rotation.y = A; g.add(F);     // local +z: down the track (outdoor.js), a little short of facing the camera
    const rockC = (ny, y, q) => (ny > 0.62 ? tint(ROCK.grass, 0.78 + q * 0.22) : ny > 0.3 ? tint(ROCK.light, 0.82 + q * 0.14) : tint(ROCK.base, 0.78 + q * 0.16));
    const slab = (w, h, d, x, y, z, jit, col = rockC, par = F) => { const geo = faceted(new THREE.BoxGeometry(w, h, d, 2, 2, 1), r, jit, col); const m = new THREE.Mesh(geo, vmat()); m.position.set(x, y + h / 2, z); par.add(m); return m; };
    // the hill: the range's shoulder behind, turf on top
    const hill = (x, z, rad, ht, seg, sx = 1.25) => { const geo = solidCone(rad, ht, seg, 3); geo.translate(0, ht / 2, 0); const m = new THREE.Mesh(faceted(geo, r, rad * 0.14, (ny, y, q) => (ny > 0.8 || (ny > 0.7 && q > 0.4) ? tint(ROCK.grass, 0.82 + q * 0.2) : tint(ROCK.base, 0.8 + q * 0.16))), vmat()); m.position.set(x, 0, z); m.rotation.y = r() * 6; m.scale.set(sx, 1, 1); F.add(m); };   // a shoulder: broad, its steep faces rock and its gentle ones turf
    // the shoulder over the adit: a low dome, not a peak (a cone's apex over the portal read as a tent's ridge)
    { const geo = new THREE.SphereGeometry(1, 10, 4, 0, Math.PI * 2, 0, Math.PI / 2); geo.scale(1.15, 0.84, 0.9);
      const m = new THREE.Mesh(faceted(geo, r, 0.1, (ny, y, q) => (ny > 0.78 || (ny > 0.66 && q > 0.45) ? tint(ROCK.grass, 0.82 + q * 0.2) : tint(ROCK.base, 0.8 + q * 0.16))), vmat()); m.position.set(0, 0, -1.22); F.add(m); }
    hill(-0.74, -0.86, 0.6, 0.56, 8, 1.1); hill(0.76, -0.9, 0.62, 0.6, 8, 1.1);   // (behind the cut and the tunnel: nothing pokes through)
    // the cut face: courses of squared rock either side of the portal and over it; the wings lower and set back
    const PW = 0.46, PH = 0.62;                                             // the portal's opening: a head taller than a man (0.5)
    // (each course a shade apart, a hair's gap between them, rough-hewn: the cut reads as worked rock, not one more crag
    // and not a wall)
    let cn = 0;
    const course = (x0, x1, y, h, z, lean = 0) => { const k = [0.86, 0.74, 0.92, 0.8][cn++ % 4]; const m = slab(x1 - x0, h - 0.012, 0.3 + r() * 0.08, (x0 + x1) / 2, y, z - 0.17, 0.034, (ny, yy, q) => (ny > 0.62 ? tint(ROCK.grass, 0.82 + q * 0.2) : tint(ROCK.base, k + q * 0.12))); m.rotation.z = lean; };
    for (const [x0, x1, z] of [[-0.62, -PW / 2 - 0.02, 0.02], [PW / 2 + 0.02, 0.6, 0.02]]) {
      course(x0, x1, 0, 0.26, z); course(x0 + 0.03, x1 - 0.02, 0.26, 0.22, z - 0.03); course(x0 + 0.08, x1 - 0.05, 0.48, 0.2, z - 0.07); course(x0 + 0.14, x1 - 0.1, 0.68, 0.14, z - 0.12);
    }
    course(-PW / 2 - 0.04, PW / 2 + 0.04, PH + 0.02, 0.2, -0.04); course(-0.32, 0.3, PH + 0.22, 0.14, -0.12);
    for (const [x, z, w, h] of [[-0.86, -0.2, 0.36, 0.34], [0.84, -0.24, 0.34, 0.4]]) slab(w, h, 0.3, x, 0, z, 0.05);   // the wings, set back
    // turf over the cut, hanging a little over its lip
    for (const [x, w] of [[-0.42, 0.42], [0.42, 0.4], [0, 0.6]]) { const t = box(w, 0.035, 0.2, mat(null, '#3e4a2a'), x, x === 0 ? PH + 0.36 : 0.82, x === 0 ? -0.1 : -0.12, F); t.rotation.x = 0.12; }
    for (let i = 0; i < 9; i++) { const x = -0.6 + i * 0.15 + (r() - 0.5) * 0.05, hang = box(0.025, 0.05 + r() * 0.07, 0.012, mat(null, '#3a4426'), x, (Math.abs(x) < 0.32 ? PH + 0.3 : 0.76) - r() * 0.03, 0.0, F); hang.rotation.z = (r() - 0.5) * 0.5; }
    // the tunnel: dark rock going back, two more timber sets fading into it, a black end, a goblin fire deep inside
    const tun = mat(null, '#1c1a1c');
    box(0.04, PH, 0.32, tun, -PW / 2 + 0.02, 0, -0.16, F); box(0.04, PH, 0.32, tun, PW / 2 - 0.02, 0, -0.16, F);
    box(PW, 0.04, 0.32, tun, 0, PH - 0.04, -0.16, F); box(PW, 0.01, 0.32, mat(null, '#2a2622'), 0, 0, -0.16, F);
    box(PW, PH, 0.02, mat(null, '#060506'), 0, 0, -0.32, F);
    const set = (z, k, sag = 0, broken = false) => {                    // a timber set: posts battered in, a cap across
      const wood = mat(null, '#' + new THREE.Color('#5a4632').multiplyScalar(k).getHexString());
      for (const sx of [-1, 1]) { const p = box(0.065, PH - 0.02, 0.065, wood, sx * (PW / 2 - 0.035), 0, z, F); p.rotation.z = sx * 0.05 + (sx < 0 ? sag : 0); }
      const cap = box(PW + 0.12, 0.07, 0.08, wood, 0, PH - 0.07, z, F); cap.rotation.z = sag * 0.8;
      if (broken) { const b = box(0.07, 0.05, 0.3, wood, -0.12, 0, z - 0.1, F); b.rotation.set(0.1, 0.4, 0.05); }
      return wood;
    };
    set(-0.12, 0.45); set(-0.24, 0.26, 0, true);
    const fire = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.035, 0.05), S.m.glass); fire.userData.glow = true; fire.position.set(0.05, 0.02, -0.28); F.add(fire);
    // the portal set: heavy, weathered, the left post sagging under its cap; lagging boards over the cap
    const oak = set(0.02, 1, -0.06);
    for (let i = 0; i < 4; i++) { const lb = box(PW + 0.08 - i * 0.04, 0.035, 0.03, oak, (r() - 0.5) * 0.03, PH + 0.005 + i * 0.04, -0.01 - i * 0.02, F); lb.rotation.z = -0.04 + (r() - 0.5) * 0.04; }
    // the old boarding, torn down: two boards still hang across a corner, the rest lie in front
    const board = mat(null, '#6a5640');
    const hb = box(0.32, 0.04, 0.018, board, -0.07, 0.18, 0.07, F); hb.rotation.z = 0.5;
    const hb2 = box(0.26, 0.04, 0.018, board, 0.1, 0.06, 0.075, F); hb2.rotation.z = -0.28;
    for (const [x, z, ry] of [[-0.3, 0.3, 0.3], [-0.2, 0.38, 1.2], [0.36, 0.26, -0.5]]) { const b = box(0.3, 0.012, 0.045, board, x, 0, z, F); b.rotation.y = ry; }
    // a horse skull nailed to the cap, its jaw gone
    const bone = mat(null, '#d8ccb0'), sk = box(0.075, 0.055, 0.12, bone, 0.03, PH - 0.05, 0.1, F); sk.rotation.x = -0.6;
    for (const sx of [-1, 1]) box(0.016, 0.014, 0.01, mat(null, '#140c08'), 0.03 + sx * 0.022, PH - 0.0, 0.155, F);
    // rails out of the adit on rotten sleepers, a few gone; the right rail bent up where it broke off
    const rust = mat(null, '#5a3a28'), sleeper = mat(null, '#3e3226');
    for (let i = 0; i < 7; i++) { if (i === 3 || i === 5) continue; const sl = box(0.3, 0.018, 0.045, sleeper, (r() - 0.5) * 0.02, 0, -0.26 + i * 0.12, F); sl.rotation.y = (r() - 0.5) * 0.18; }
    box(0.018, 0.022, 0.86, rust, -0.09, 0.018, 0.12, F);
    box(0.018, 0.022, 0.56, rust, 0.09, 0.018, -0.02, F);
    const bent = box(0.018, 0.022, 0.24, rust, 0.1, 0.03, 0.24, F); bent.rotation.set(-0.35, 0.12, 0);
    // the ore tub, on its side off the rails, its ore spilled
    const tub = new THREE.Group(); tub.position.set(0.42, 0.11, 0.42); tub.rotation.set(0, -0.5, Math.PI / 2 - 0.15); F.add(tub);
    const tw = mat(null, '#4a3a2c');
    box(0.2, 0.012, 0.26, tw, 0, -0.08, 0, tub); for (const sx of [-1, 1]) box(0.012, 0.15, 0.26, tw, sx * 0.1, -0.08, 0, tub); for (const sz of [-1, 1]) box(0.2, 0.15, 0.012, tw, 0, -0.08, sz * 0.13, tub);
    for (const [x, z] of [[-0.07, -0.09], [0.07, -0.09], [-0.07, 0.09], [0.07, 0.09]]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.02, 8), rust); w.rotation.z = Math.PI / 2; w.position.set(x * 1.6, -0.11, z); tub.add(w); }
    for (let i = 0; i < 6; i++) { const k = rockMesh(r, 0.025 + r() * 0.015, 0.6); k.position.set(0.28 + r() * 0.16, 0, 0.5 + r() * 0.16); F.add(k); }
    // the spoil heap: tailings tipped off the right, long grassed over at its top
    const spoil = new THREE.Mesh(faceted(solidCone(0.42, 0.24, 9, 2).translate(0, 0.12, 0), r, 0.05, (ny, y, q) => (y > 0.16 && ny > 0.6 ? tint(ROCK.grass, 0.8 + q * 0.2) : tint(ROCK.scree, 0.7 + q * 0.18))), vmat());
    spoil.position.set(0.86, 0, 0.22); spoil.scale.set(1, 1, 0.75); F.add(spoil);
    // pit props nobody came back for: a stack of grey old logs against the cut, one rolled off
    const props = new THREE.Group(); props.position.set(-0.6, 0, 0.2); props.rotation.y = 0.25; F.add(props);
    const grey = mat(null, '#5e5446'), endC = mat(null, '#8a7a60');
    for (const [row, n] of [[0, 3], [1, 2]]) for (let i = 0; i < n; i++) {
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.042, 0.42, 7), grey); c.rotation.z = Math.PI / 2; c.position.set(0, 0.04 + row * 0.072, (i - (n - 1) / 2) * 0.085); props.add(c);
      const e = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.004, 7), endC); e.rotation.z = Math.PI / 2; e.position.set(0.212, c.position.y, c.position.z); props.add(e); }
    const rl = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.042, 0.4, 7), grey); rl.rotation.set(0, 0.8, Math.PI / 2); rl.position.set(0.08, 0.04, 0.24); props.add(rl);
    // goblins: a totem with a green rag, stakes along the track's edge, a fire pit, bones
    box(0.035, 0.66, 0.035, S.m.beam, -0.4, 0, 0.3, F);
    const sk2 = box(0.07, 0.06, 0.13, bone, -0.4, 0.62, 0.33, F); sk2.rotation.x = -0.4;
    const rag = box(0.11, 0.16, 0.006, mat(null, '#4e6a2e'), -0.36, 0.4, 0.32, F); rag.rotation.z = -0.15;
    for (const [x, z, h, lean] of [[-0.5, 0.56, 0.24, 0.3], [-0.58, 0.46, 0.28, 0.25], [0.58, 0.62, 0.22, -0.3]]) { const st = new THREE.Mesh(new THREE.ConeGeometry(0.022, h, 5), mat(null, '#5a4430')); st.position.set(x, h / 2, z); st.rotation.set(0.3, 0, lean); F.add(st); }
    for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2, k = rockMesh(r, 0.026, 0.6); k.position.set(-0.32 + Math.cos(a) * 0.08, 0, 0.66 + Math.sin(a) * 0.06); F.add(k); }
    const pit = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.03, 0.05), S.m.glass); pit.userData.glow = true; pit.position.set(-0.32, 0.015, 0.66); F.add(pit);
    for (let i = 0; i < 5; i++) { const bn = box(0.05, 0.01, 0.012, bone, -0.15 + r() * 0.4, 0, 0.5 + r() * 0.3, F); bn.rotation.y = r() * 3; }
    for (let i = 0; i < 5; i++) { const a = r() * 6.28; const k = rockMesh(r, 0.07 + r() * 0.06, 0.7); k.position.set(Math.cos(a) * 0.95, 0, -0.2 + Math.sin(a) * 0.35); F.add(k); }
  },
  // The ninth milestone on the Wickham road: a squat imperial mile-stone with its numeral, a worn
  // plinth, and a slab at its foot that doesn't quite sit flat.
  milestone(S, g, r) {
    const stone = mat(tex('ashlar', '#6a6458', 41)), cut = mat(null, '#2a2620');
    box(0.2, 0.05, 0.2, stone, 0, 0, 0, g);
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.075, 0.34, 10), stone); col.position.set(0, 0.22, 0); col.rotation.z = 0.04; g.add(col);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.062, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2), stone); cap.position.set(0.006, 0.39, 0); g.add(cap);
    // IX, cut into the face toward the camera
    box(0.008, 0.08, 0.004, cut, -0.03, 0.2, 0.072, g);
    for (const k of [-1, 1]) { const b = box(0.008, 0.1, 0.004, cut, 0.02, 0.19, 0.072, g); b.rotation.z = k * 0.55; }
    const slab = box(0.22, 0.02, 0.18, stone, 0.04, 0, 0.2, g); slab.rotation.set(0.06, 0.2, 0.03);
    for (let i = 0; i < 3; i++) { const k = rockMesh(r, 0.03 + r() * 0.02, 0.6); k.position.set(-0.14 + i * 0.12, 0, -0.14 + r() * 0.05); g.add(k); }
  },
  // Lumber mill: an open saw-shed on posts, saw bench, log and plank stacks, stumps, a cabin
  lumbermill(S, g, r) {
    const shed = new THREE.Group(); shed.position.set(-0.05, 0, -0.1); g.add(shed);
    for (const [x, z] of [[-0.45, -0.3], [0.45, -0.3], [-0.45, 0.3], [0.45, 0.3], [0, -0.3], [0, 0.3]]) box(0.05, 0.55, 0.05, S.m.beam, x, 0, z, shed);
    box(0.95, 0.04, 0.05, S.m.beam, 0, 0.53, 0.3, shed); box(0.95, 0.04, 0.05, S.m.beam, 0, 0.53, -0.3, shed);
    box(0.95, 0.5, 0.03, S.m.wood, 0, 0.05, -0.31, shed);                       // back wall of planks
    roofOver(S, shed, 0.95, 0.62, 0.55, S.roofRise * 0.8);
    // saw bench with a log on it and a big blade
    box(0.55, 0.14, 0.14, S.m.wood, 0, 0, 0.02, shed);
    const lg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.065, 0.62, 8), mat(null, '#5a4430')); lg.rotation.z = Math.PI / 2; lg.position.set(0, 0.2, 0.02); shed.add(lg);
    const blade = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.01, 16), mat(null, '#8a8a90')); blade.rotation.x = Math.PI / 2; blade.position.set(0.12, 0.2, 0.1); shed.add(blade);
    // log pile (pyramid of cylinders) and plank stacks
    const logs = new THREE.Group(); logs.position.set(0.72, 0, 0.35); g.add(logs);
    const bark = mat(null, '#4a3828');
    for (const [row, n] of [[0, 4], [1, 3], [2, 2]]) for (let i = 0; i < n; i++) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.6, 8), bark); c.rotation.x = Math.PI / 2; c.position.set((i - (n - 1) / 2) * 0.11, 0.055 + row * 0.095, 0); logs.add(c);
      const end = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.005, 8), mat(null, '#9a7a52')); end.rotation.x = Math.PI / 2; end.position.set(c.position.x, c.position.y, 0.302); logs.add(end); }
    for (let i = 0; i < 4; i++) box(0.5, 0.025, 0.12, S.m.wood, -0.72, i * 0.027, 0.42, g);
    for (let i = 0; i < 3; i++) box(0.5, 0.025, 0.12, S.m.wood, -0.72, i * 0.027, 0.56, g);
    // cabin behind, stumps and an axe block in front
    const cab = new THREE.Group(); cab.position.set(-0.75, 0, -0.45); g.add(cab);
    storeyBlock(S, cab, 0.42, 0.38, 0, 0.4, S.m.wood, true, { doorZ: 0.1 }); doorOn(cab, S, { side: 'z', wallW: 0.42, wallD: 0.38 }, 0.1, 0.13, 0.28, false);
    roofOver(S, cab, 0.42, 0.38, 0.4, S.roofRise); chimney(cab, S, -0.1, -0.05, 0.4, 0.28);
    for (const [x, z] of [[0.25, 0.7], [0.5, 0.82], [-0.2, 0.78]]) { const st = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.08, 8), bark); st.position.set(x, 0.04, z); g.add(st); const top = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.005, 8), mat(null, '#9a7a52')); top.position.set(x, 0.083, z); g.add(top); }
    box(0.02, 0.16, 0.02, S.m.beam, 0.5, 0.08, 0.82, g).rotation.z = 0.5;
    lantern(g, S, 0.5, 0.5, 0.36);
  },
});

// ── small props (our own; the last of the stock KayKit pieces) ───────────────
function crate(g, S, w, h, d, x = 0, z = 0, dark = false) {
  const c = new THREE.Group(); c.position.set(x, 0, z); g.add(c);
  box(w, h, d, dark ? S.m.door : S.m.wood, 0, 0, 0, c);
  const e = 0.018, fr = S.m.beam;                                              // edge battens
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box(e, h + 0.004, e, fr, sx * (w / 2 - e / 2 + 0.002), 0, sz * (d / 2 - e / 2 + 0.002), c);
  for (const y of [0, h - e]) { box(w + 0.004, e, e, fr, 0, y, d / 2 - e / 2 + 0.002, c); box(e, e, d + 0.004, fr, w / 2 - e / 2 + 0.002, y, 0, c); }
  const br = box(Math.hypot(w, h) * 0.92, e * 0.8, e * 0.6, fr, 0, h / 2 - e / 2, d / 2 + 0.004, c); br.rotation.z = Math.atan2(h, w);   // diagonal brace
  return c;
}
function sackMesh(g, S, x, z, s = 1, rot = 0) {
  const pts = [[0, 0], [0.05, 0.005], [0.062, 0.03], [0.058, 0.07], [0.04, 0.1], [0.018, 0.115], [0.022, 0.13], [0, 0.135]].map(([a, b]) => new THREE.Vector2(a * s, b * s));
  const m = new THREE.Mesh(new THREE.LatheGeometry(pts, 8), mat(tex('plaster', '#8a7858', 21))); m.position.set(x, 0, z); m.rotation.set(0.15, rot, 0); m.scale.set(1, 1, 0.8); g.add(m);
  box(0.03 * s, 0.01 * s, 0.03 * s, S.m.trim, x, 0.105 * s, z, g);                   // the tie
}
Object.assign(TYPES, {
  barrel(S, g) {                                        // bellied staves, two iron hoops, a lid
    const pts = [[0, 0], [0.078, 0], [0.09, 0.05], [0.094, 0.105], [0.09, 0.16], [0.078, 0.21], [0, 0.21]].map(([a, b]) => new THREE.Vector2(a, b));
    const staves = mat(tex('planks', '#5a4430', 22)); staves.map = staves.map.clone(); staves.map.repeat.set(3, 0.5); staves.map.needsUpdate = true;
    g.add(new THREE.Mesh(new THREE.LatheGeometry(pts, 10), staves));
    for (const y of [0.045, 0.165]) { const h = new THREE.Mesh(new THREE.CylinderGeometry(0.093, 0.093, 0.014, 10), S.m.trim); h.position.y = y; g.add(h); }
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.076, 0.076, 0.006, 10), S.m.door); lid.position.y = 0.21; g.add(lid);
  },
  crate_A_big(S, g) { crate(g, S, 0.22, 0.21, 0.22); },
  crate_A_small(S, g) { crate(g, S, 0.14, 0.14, 0.14); },
  crate_B_big(S, g) { crate(g, S, 0.22, 0.2, 0.22, 0, 0, true); crate(g, S, 0.13, 0.12, 0.13, 0.02, 0.01).position.y = 0.2; },
  crate_long_A(S, g) {
    crate(g, S, 0.4, 0.14, 0.2, 0, 0, true);
    for (let i = 0; i < 3; i++) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.38, 5), mat(null, '#7a7a80')); b.rotation.z = Math.PI / 2; b.position.set(0, 0.15, -0.05 + i * 0.05); g.add(b); }   // a bundle of bars on top
  },
  sack(S, g) { sackMesh(g, S, 0, 0, 1); sackMesh(g, S, 0.07, 0.06, 0.8, 1.2); },
  wheelbarrow(S, g) {
    const tray = new THREE.Group(); tray.position.set(0, 0.1, 0.02); tray.rotation.x = -0.08; g.add(tray);
    box(0.22, 0.012, 0.3, S.m.wood, 0, 0, 0, tray);
    for (const sx of [-1, 1]) { const w = box(0.012, 0.09, 0.32, S.m.wood, sx * 0.115, 0, 0, tray); w.rotation.z = sx * 0.25; }
    box(0.24, 0.09, 0.012, S.m.wood, 0, 0, 0.16, tray); box(0.24, 0.09, 0.012, S.m.wood, 0, 0, -0.16, tray).rotation.x = 0.35;
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.03, 12), S.m.wood); wheel.rotation.z = Math.PI / 2; wheel.position.set(0, 0.075, 0.24); g.add(wheel);
    const tyre = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.008, 4, 14), S.m.trim); tyre.rotation.y = Math.PI / 2; tyre.position.copy(wheel.position); g.add(tyre);
    for (const sx of [-1, 1]) { const h = box(0.018, 0.018, 0.5, S.m.beam, sx * 0.08, 0.12, -0.02, g); h.rotation.x = -0.12; box(0.018, 0.1, 0.018, S.m.beam, sx * 0.08, 0, -0.14, g); }
    for (let i = 0; i < 3; i++) { const k = rockMesh(rng(40 + i), 0.035, 0.7); k.position.set(-0.05 + i * 0.05, 0.1, 0.02 + (i % 2) * 0.04); g.add(k); }   // a load of stones
  },
  weaponrack(S, g) {
    for (const sx of [-1, 1]) { const l = box(0.018, 0.26, 0.018, S.m.beam, sx * 0.1, 0, 0, g); l.rotation.x = 0.08; }
    box(0.24, 0.018, 0.02, S.m.beam, 0, 0.2, 0.01, g); box(0.24, 0.018, 0.02, S.m.beam, 0, 0.05, 0.03, g);
    const steel = mat(null, '#8c8c94');
    for (const [x, t] of [[-0.06, 'spear'], [0, 'sword'], [0.06, 'spear']]) {
      const shaft = box(0.01, t === 'spear' ? 0.34 : 0.24, 0.01, t === 'spear' ? S.m.wood : steel, x, 0.03, 0.035, g); shaft.rotation.x = -0.12;
      if (t === 'spear') { const tip = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.05, 4), steel); tip.position.set(x, 0.39, 0.0); g.add(tip); }
      else box(0.06, 0.012, 0.014, S.m.trim, x, 0.08, 0.04, g);
    }
    const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.015, 12), S.m.banner); sh.rotation.x = Math.PI / 2 - 0.2; sh.position.set(0.14, 0.08, 0.06); g.add(sh);
  },
  bucket_water(S, g) {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.05, 0.1, 10, 1, true), mat(tex('planks', '#5a4430', 23))); b.position.y = 0.05; b.material.side = THREE.DoubleSide; g.add(b);
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.005, 10), mat(null, '#23384a')); w.position.y = 0.085; g.add(w);
    const bot = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.006, 10), S.m.wood); bot.position.y = 0.003; g.add(bot);
    const hdl = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.005, 4, 12, Math.PI), S.m.trim); hdl.position.y = 0.1; g.add(hdl);
  },
  resource_lumber(S, g) {                               // a stacked log pile
    const bark = mat(null, '#4a3828'), end = mat(null, '#9a7a52');
    for (const [row, n] of [[0, 4], [1, 3], [2, 2]]) for (let i = 0; i < n; i++) {
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.048, 0.66, 7), bark); c.rotation.z = Math.PI / 2; c.position.set(0, 0.045 + row * 0.078, (i - (n - 1) / 2) * 0.09); g.add(c);
      for (const sx of [-1, 1]) { const e = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.004, 7), end); e.rotation.z = Math.PI / 2; e.position.set(sx * 0.331, c.position.y, c.position.z); g.add(e); }
    }
    for (const sx of [-1, 1]) box(0.03, 0.2, 0.03, S.m.beam, sx * 0.2, 0, 0.2, g);
  },
  resource_stone(S, g) {                                // a pile of cut blocks
    const st = S.m.stone;
    for (const [x, y, z, r] of [[-0.1, 0, 0, 0], [0.08, 0, 0.02, 0.2], [0, 0, -0.12, -0.1], [-0.02, 0.09, -0.03, 0.4], [0.1, 0, -0.14, 0.1]]) box(0.14, 0.09, 0.1, st, x, y, z, g).rotation.y = r;
  },
  flag_red(S, g) {
    box(0.014, 0.42, 0.014, S.m.beam, 0, 0, 0, g);
    const f = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.12, 0.18), S.m.banner); f.position.set(0, 0.35, 0.095); f.rotation.y = 0.15; g.add(f);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.014, 6, 4), S.m.trim); tip.position.y = 0.425; g.add(tip);
  },
  stump(S, g) {
    const r = rng(77), bark = mat(null, '#3e3024');
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.1, 8), bark); st.position.y = 0.05; g.add(st);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.005, 8), mat(null, '#9a7a52')); top.position.y = 0.1; g.add(top);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.004, 3, 10), mat(null, '#7a5c3c')); ring.rotation.x = Math.PI / 2; ring.position.y = 0.103; g.add(ring);
    for (let i = 0; i < 4; i++) { const a = (i / 4) * 6.28 + r(); const root = box(0.03, 0.03, 0.08, bark, Math.cos(a) * 0.09, 0, Math.sin(a) * 0.09, g); root.rotation.y = -a; root.rotation.x = 0.3; }
  },
  drywall(S, g) {                                        // a knee-high dry-stone wall run along z (1.16 long), round the fields
    // (critic pass 11g: the reference's fields are walled and fenced; ours lay open on the grass). Rough courses of
    // field stone, each its own size, tone and tilt, under a row of laid cap stones.
    const L = 1.16, r = S.rnd, tones = [S.m.stone, S.m.stone, S.m.stoneDark];
    for (let row = 0; row < 3; row++) {
      const y = row * 0.045, w = 0.13 - row * 0.02;
      for (let z = -L / 2 + (row % 2) * 0.03; z < L / 2 - 0.01;) {
        const len = Math.min(0.05 + r() * 0.06, L / 2 - z), b = box(w * (0.85 + r() * 0.3), 0.04 + r() * 0.012, len - 0.006, tones[(r() * 3) | 0], (r() - 0.5) * 0.015, y, z + len / 2, g);
        b.rotation.y = (r() - 0.5) * 0.25; b.rotation.z = (r() - 0.5) * 0.12; z += len;
      }
    }
    for (let z = -L / 2; z < L / 2 - 0.01;) { const len = Math.min(0.08 + r() * 0.05, L / 2 - z), c = box(0.11, 0.028, len - 0.008, S.m.stone, 0, 0.135, z + len / 2, g); c.rotation.x = (r() - 0.5) * 0.3; z += len; }
  },
  fence(S, g) {                                          // a waist-high rail fence run along z (1.16 long)
    const L = 1.16, n = 5;
    for (let i = 0; i <= n; i++) { const z = -L / 2 + (L * i) / n; box(0.035, 0.3, 0.035, S.m.beam, 0, 0, z, g); const cap = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.04, 4), S.m.beam); cap.position.set(0, 0.32, z); g.add(cap); }
    for (const y of [0.1, 0.22]) box(0.02, 0.03, L, S.m.wood, 0.02, y, 0, g);
  },
});

// ── dungeon: the way up — a stone stair built against a back wall, climbing (toward −z)
// to an arched opening that glows with the light outside, torches either side.
Object.assign(TYPES, {
  stairsup(S, g) {
    const W = 0.36, L = 0.62, N = 8, rise = 0.43, stone = mat(tex('ashlar', '#4c4852', 31)), dark = mat(null, '#221f27');
    for (let i = 0; i < N; i++) {                          // steps: front (+z) low → back (−z) high
      const d = L / N, h = rise * (i + 1) / N, z = L / 2 - (i + 0.5) * d;
      box(W, h, d, stone, 0, 0, z, g);
      box(W, 0.008, 0.012, mat(null, '#6a6570'), 0, h - 0.004, z + d / 2 - 0.006, g);      // worn nosing, lit edge
    }
    // side cheeks: stepped stone walls following the flight
    for (const sx of [-1, 1]) for (let i = 0; i < N; i++) {
      const d = L / N, h = rise * (i + 1) / N + 0.06, z = L / 2 - (i + 0.5) * d;
      box(0.05, h, d, stone, sx * (W / 2 + 0.025), 0, z, g);
    }
    // arch at the top: pillars, lintel, and the bright opening beyond
    const top = rise, zb = -L / 2 - 0.02;
    for (const sx of [-1, 1]) box(0.07, 0.42, 0.08, stone, sx * (W / 2 + 0.01), top, zb, g);
    box(W + 0.16, 0.08, 0.09, stone, 0, top + 0.4, zb, g);
    const glow = new THREE.Mesh(new THREE.BoxGeometry(W - 0.04, 0.38, 0.02), S.m.glass); glow.userData.glow = true; glow.position.set(0, top + 0.19, zb - 0.02); g.add(glow);
    box(W + 0.16, 0.5, 0.05, dark, 0, top, zb - 0.06, g);                                      // wall face around the arch
    for (const sx of [-1, 1]) {                                                                 // torches on the cheeks
      const t = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.05, 0.03), S.m.glass); t.userData.glow = true;
      t.position.set(sx * (W / 2 + 0.03), rise * 0.35 + 0.16, L / 2 - 0.08); g.add(t);
      box(0.015, 0.1, 0.015, S.m.trim, sx * (W / 2 + 0.03), rise * 0.35 + 0.05, L / 2 - 0.08, g);
    }
  },
  // A floor's way down (the dungeon's stairs down): a stairwell cut into the floor, 6 tiles by 6.
  // The flight starts at the opening's front edge (+z, toward the camera) and goes down away from
  // you to a landing at the back, where an arch leads on under the floor, lit violet (the way
  // down). A low kerb rims the other three sides. Shallow on purpose: the 30° camera sees about
  // 1.2× a stairwell's depth in from its mouth, so a deep one showed nothing but its near wall.
  // Everything but the kerb is below the ground: bake with `below` (envlab.js). Origin: the
  // opening's middle, at ground level.
  stairsdown(S, g) {
    const HX = 0.3, HZ = 0.3, D = 0.22, T = 0.026, N = 12, run = 0.44;
    const wall = mat(tex('ashlar', '#3a3642', 37)), dark = mat(null, '#0a080e'), lip = mat(null, '#9a94a2'), kerb = mat(tex('ashlar', '#58525e', 33));
    const wy = -D - 0.03, wh = D + 0.03;                                        // walls from under the landing up to the ground
    const deep = mat(tex('ashlar', '#26232c', 38));                              // the walls darken toward the bottom
    for (const sx of [-1, 1]) { box(T, wh * 0.55, 2 * HZ, deep, sx * (HX - T / 2), wy, 0, g); box(T, wh * 0.45, 2 * HZ, wall, sx * (HX - T / 2), wy + wh * 0.55, 0, g); }   // side walls, inside the opening
    // back wall with the arch: two jambs and a lintel, and the dark way on behind
    const aw = 0.15, ah = 0.15;
    for (const sx of [-1, 1]) box(HX - aw / 2, wh, T, wall, sx * (aw / 2 + (HX - aw / 2) / 2), wy, -HZ + T / 2, g);
    box(aw, wh - ah - 0.03, T, wall, 0, -D + ah, -HZ + T / 2, g);
    box(aw + 0.03, 0.014, T + 0.008, lip, 0, -D + ah, -HZ + T / 2 + 0.004, g);   // the arch's lintel stone, lit edge
    box(aw, ah, 0.06, dark, 0, -D, -HZ - 0.05, g);                               // the passage on
    const glow = new THREE.Mesh(new THREE.BoxGeometry(aw - 0.024, ah - 0.02, 0.006), S.m.glass); glow.userData.glow = true;
    glow.position.set(0, -D + (ah - 0.02) / 2, -HZ - 0.012); g.add(glow);          // (violet in the game: env.json glowId)
    // the flight: N steps from just under the front edge down to the landing
    const w = 2 * (HX - T), d = run / N;
    const shade = (f) => { const c = new THREE.Color('#7c7686').lerp(new THREE.Color('#34303c'), f); return mat(tex('ashlar', '#' + c.getHexString(), 31)); };
    for (let i = 0; i < N; i++) {                                                // each tread a little darker going down
      const top = -D * (i + 1) / (N + 1), z = HZ - (i + 0.5) * d;
      box(w, top - wy, d, shade(i / N), 0, wy, z, g);
      box(w, 0.006, 0.012, lip, 0, top - 0.003, z + d / 2 - 0.006, g);           // worn nosing, lit edge
    }
    box(w, -D - wy, 2 * HZ - run, shade(1), 0, wy, -HZ + (2 * HZ - run) / 2, g);  // the landing
    // the kerb: a low stone rim on the sides and back (the front is where you step down)
    const kh = 0.024, kt = 0.03;
    for (const sx of [-1, 1]) box(kt, kh, 2 * HZ + kt, kerb, sx * (HX + kt / 2), 0, -kt / 2, g);
    box(2 * HX + 2 * kt, kh, kt, kerb, 0, 0, -HZ - kt / 2, g);
    for (const sx of [-1, 1]) box(0.045, 0.05, 0.045, kerb, sx * (HX + kt / 2), 0, HZ - 0.022, g);   // newel stones at the top step
    // the floor around the opening, depth only (envlab.js `mask`): it hides what the ground would —
    // the walls' and steps' outsides — so the bake sees into the stairwell only through its mouth.
    // Wide on the camera's sides (+x, +z): a view ray from the landing surfaces ~0.3 further on.
    const E = 0.34, e = 0.04, slab = (sw, sd, x, z) => { box(sw, 0.002, sd, dark, x, -0.002, z, g).userData.mask = true; };
    slab(E + e + 2 * HX, E, (E - e) / 2, HZ + E / 2);                              // in front
    slab(e, 2 * HZ + e, -HX - e / 2, -e / 2); slab(E, 2 * HZ + e, HX + E / 2, -e / 2);   // the sides
    slab(E + e + 2 * HX, e, (E - e) / 2, -HZ - e / 2);                             // behind
  },
});

// ── the town set (2026-10-10, the owner: "Create a set of town building assets, each with a style fitting the town
// aesthetic… Inns should be 2 story, homes and shops one story"): three one-storey homes, each dressed for its region,
// and the common things a town has lying about. A region's look comes from its style (STYLES) and from `regional`:
//   vale     limewash and oak on a stone plinth, clay tile, flower boxes and ivy (the dress pass)
//   fens     grey plaster on short piles out of the wet, reed thatch, a net and an eel basket by the door
//   reach    soot-dark slag brick, rust tile, a coal bin, soot up the chimney wall
//   heights  thick pale stone, steep blue slate under snow, split logs stacked under the eaves
const SNOW = flat('#e6e8ec'), SOOT = flat('#1e1a18'), COAL = flat('#151318'), NET = flat('#4a4a3a'), WICKER = flat('#6a5a38');
const REED = mat(tex('thatch', '#635c44', 61)), LOGS = flat('#5a4430'), LOGEND = flat('#a8865a');
// snow on a gable roof over w × d (ridge along x) from eaves y0, rise × d/2: the upper 60 % of each slope, the same pitch
function snowCap(g, w, d, y0, rise, wallM) {
  const D0 = d / 2 + 0.07, R = rise * d / 2, D1 = d * 0.3 + 0.03, R1 = R * D1 / D0;
  gable(g, w + 0.03, d * 0.6, y0 + R - R1 + 0.012, R1, SNOW, wallM, 0.03, 0.02);
}
function logStack(g, x, z, n = 3, len = 0.22, alongX = true) {
  for (let row = 0; row < n; row++) for (let i = 0; i < n - row; i++) {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.03, len, 6), LOGS), off = (i - (n - row - 1) / 2) * 0.058, y = 0.03 + row * 0.05;
    if (alongX) { c.rotation.z = Math.PI / 2; c.position.set(x, y, z + off); } else { c.rotation.x = Math.PI / 2; c.position.set(x + off, y, z); }
    g.add(c);
    for (const sx of [-1, 1]) { const e = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.004, 6), LOGEND); if (alongX) { e.rotation.z = Math.PI / 2; e.position.set(x + sx * len / 2, y, z + off); } else { e.rotation.x = Math.PI / 2; e.position.set(x + off, y, z + sx * len / 2); } g.add(e); }
  }
}
// the region's touches on a one-storey home of w × d with its roof from h (rise × d/2), door on +z
function regional(S, g, w, d, h, rise, r) {
  if (S.key === 'fens') {
    box(0.18, 0.14, 0.006, NET, w / 2 - 0.14, 0.12, d / 2 + 0.012, g);                                  // a net hung to dry
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.022, 0.09, 7), WICKER); b.position.set(w / 2 + 0.05, 0.045, d / 2 - 0.1); g.add(b);   // an eel basket
  } else if (S.key === 'reach') {
    box(0.1, h * 0.8, 0.01, SOOT, w / 2 - 0.12, h * 0.2, -d / 2 - 0.006, g);                         // soot up the chimney wall
    const bin = box(0.14, 0.08, 0.1, S.m.wood, w / 2 + 0.09, 0, d / 2 - 0.12, g);                    // the coal bin
    const heap = new THREE.Mesh(new THREE.DodecahedronGeometry(0.05, 0), COAL); heap.scale.y = 0.5; heap.position.set(w / 2 + 0.09, 0.09, d / 2 - 0.12); g.add(heap); void bin;
  } else if (S.key === 'heights') {
    if (!g.userData.snowed) snowCap(g, w, d, h, rise, S.m.lower);                                     // (homeRoof lays its own)
    logStack(g, w / 2 + 0.06, -0.02, 3, 0.36, false);                                                  // split logs under the eaves
  } else if (S.key === 'greenwood') {
    antlers(g, w / 2 + 0.012, h + rise * d * 0.17, 0, 'x', 1);                                       // a stag's antlers nailed up on the gable
    logStack(g, -0.04, -d / 2 - 0.06, 2, 0.3, true);                                                   // oak logs along the back wall
  }
}
// a stag's antlers on a wall (the Greenwood's homes; the clans of the Antlers): the skull's plate, two beams sweeping up
// and out, three tines each. face 'x' (on a +x wall) or 'z' (+z)
const BONE = flat('#cdbf9e');
function antlers(g, x, y, z, face = 'x', k = 1) {
  const a = new THREE.Group(); a.position.set(x, y, z); a.scale.setScalar(k); if (face === 'x') a.rotation.y = Math.PI / 2; g.add(a);
  box(0.04, 0.05, 0.02, BONE, 0, -0.025, 0.005, a);
  for (const s of [-1, 1]) {
    limb(a, BONE, s * 0.012, 0.01, 0.01, s * 0.07, 0.07, 0.02, 0.008, 0.006);
    limb(a, BONE, s * 0.07, 0.07, 0.02, s * 0.09, 0.15, 0.015, 0.006, 0.004);
    for (const [t, dx, dy] of [[0.25, 0.0, 0.05], [0.65, 0.03, 0.06], [1, 0.035, 0.035]]) {
      const bx = s * (0.012 + 0.058 * Math.min(1, t * 1.4)) + (t === 1 ? s * 0.02 : 0), by = 0.01 + 0.06 * Math.min(1, t * 1.4) + (t === 1 ? 0.08 : 0);
      limb(a, BONE, bx, by, 0.015, bx + s * dx, by + dy, 0.03, 0.005, 0.003);
    }
  }
}
// a roof in the region's covering: reed thatch in the Fens, else the style's
function roofFor(S) { return S.key === 'fens' ? REED : S.m.roof; }
function homeRoof(S, g, w, d, y0, rise, alongX = true) {
  const r = new THREE.Group(); g.add(r); if (!alongX) r.rotation.y = Math.PI / 2;
  const [W, D] = alongX ? [w, d] : [d, w], thatch = S.key === 'fens', framed = S.key === 'vale' || S.key === 'fens' || S.key === 'greenwood';
  gable(r, W, D, y0, rise * D / 2, roofFor(S), framed ? S.m.upper : S.m.lower, thatch || S.turf ? 0.1 : 0.07, thatch || S.turf ? 0.08 : 0.04);
  if (S.turf) turfRidge(r, S, W, y0 + rise * D / 2);
  if (thatch) { const rr = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, W + 0.18, 8), REED); rr.rotation.z = Math.PI / 2; rr.position.y = y0 + rise * D / 2 + 0.01; r.add(rr); }
  if (S.key === 'heights') { snowCap(r, W, D, y0, rise, S.m.lower); g.userData.snowed = true; }
  return r;
}
// the walls of a one-storey home: framed limewash on a plinth (vale, fens), else the region's stone
function homeWalls(S, g, w, d, h, doorZ) {
  const framed = S.key === 'vale' || S.key === 'fens' || S.key === 'greenwood';
  if (framed) box(w + 0.03, 0.1, d + 0.03, S.m.stone, 0, 0, 0, g);
  storeyBlock(S, g, w, d, 0, h, framed ? S.m.upper : S.m.lower, true, { doorZ, timber: framed });
}
// a plank on posts: a home in the Fens stands a hand's breadth out of the wet
function piles(S, g, w, d, P) {
  for (const [x, z] of [[-w / 2, -d / 2], [w / 2, -d / 2], [-w / 2, d / 2], [w / 2, d / 2], [0, d / 2], [0, -d / 2]]) box(0.035, P, 0.035, S.m.beam, x, 0, z, g);
  box(w + 0.06, 0.025, d + 0.08, S.m.wood, 0, P, 0.02, g);
  for (let i = 0; i < 2; i++) box(0.14, 0.02, 0.05, S.m.wood, -0.1, P * (0.3 + i * 0.35), d / 2 + 0.06 + (1 - i) * 0.05, g);   // two steps up
}
Object.assign(TYPES, {
  // a cottage: the smallest home, two rooms under one roof, a door, two windows, a chimney
  cottage(S, g, r) {
    const fens = S.key === 'fens', P = fens ? 0.07 : 0, w = 0.58, d = 0.48, h = 0.46, hs = new THREE.Group(); hs.position.y = P; g.add(hs);
    if (fens) piles(S, g, w, d, P);
    homeWalls(S, hs, w, d, h, 0.1);
    doorOn(hs, S, { side: 'z', wallW: w, wallD: d }, 0.1, 0.16, 0.34, !S.timber);
    homeRoof(S, hs, w, d, h, S.roofRise * 1.15);
    chimney(hs, S, -w / 2 + 0.1, -d / 4, h, 0.3);
    regional(S, hs, w, d, h, S.roofRise * 1.15, r);
    if (S.key === 'vale') { fenceRun(g, S, -w / 2 - 0.02, d / 2 + 0.2, -0.04, d / 2 + 0.2); hay(g, S, -w / 2 + 0.06, d / 2 + 0.1, 0.05); }   // a garden rail, a little hay
  },
  // a longhouse: one storey, long and low, two doors (two households under one roof, or a row's end), a chimney each
  longhouse(S, g, r) {
    const fens = S.key === 'fens', P = fens ? 0.07 : 0, w = 1.08, d = 0.5, h = 0.46, hs = new THREE.Group(); hs.position.y = P; g.add(hs);
    if (fens) piles(S, g, w, d, P);
    homeWalls(S, hs, w, d, h, -0.28);
    for (const u of [-0.28, 0.3]) doorOn(hs, S, { side: 'z', wallW: w, wallD: d }, u, 0.16, 0.34, !S.timber);
    homeRoof(S, hs, w, d, h, S.roofRise * 1.05);
    chimney(hs, S, -0.12, -d / 4, h, 0.28); chimney(hs, S, w / 2 - 0.1, -d / 4, h, 0.28);
    regional(S, hs, w, d, h, S.roofRise * 1.05, r);
    if (S.key === 'reach') { const bin2 = box(0.12, 0.07, 0.09, S.m.wood, -w / 2 - 0.08, 0, d / 2 - 0.1, hs); void bin2; }
  },
  // a workshop: one storey, a work-room and an open lean-to shed down its +x side with the trade out on show:
  // a carpenter's bench and sawhorse (vale), a boat-builder's upturned punt (fens), a coal-black forge (reach), a woodcutter's block and stack (heights)
  workshop(S, g, r) {
    const w = 0.56, d = 0.52, h = 0.48;
    homeWalls(S, g, w, d, h, -0.08);
    doorOn(g, S, { side: 'z', wallW: w, wallD: d }, -0.08, 0.2, 0.36, false);
    homeRoof(S, g, w, d, h, S.roofRise);
    chimney(g, S, -w / 2 + 0.1, -d / 4, h, 0.3);
    const sh = new THREE.Group(); sh.position.set(w / 2 + 0.2, 0, 0); g.add(sh);                       // the shed: posts, a sloping roof
    for (const [x, z] of [[0.17, d / 2 - 0.02], [0.17, -d / 2 + 0.02]]) box(0.035, 0.34, 0.035, S.m.beam, x, 0, z, sh);
    const lr = box(0.44, 0.03, d + 0.08, roofFor(S), 0, 0.36, 0, sh); lr.rotation.z = -0.32;
    if (S.key === 'heights') { const sc = box(0.4, 0.015, d * 0.9, SNOW, -0.01, 0.39, 0, sh); sc.rotation.z = -0.32; }
    if (S.key === 'vale') { box(0.26, 0.03, 0.12, S.m.wood, 0, 0.13, 0, sh); for (const [x, z] of [[-0.11, -0.04], [0.11, -0.04], [-0.11, 0.04], [0.11, 0.04]]) box(0.018, 0.13, 0.018, S.m.beam, x, 0, z, sh);   // a bench
      for (let i = 0; i < 4; i++) box(0.3, 0.012, 0.04, S.m.wood, -0.02, 0.012 * i, -0.17, sh); }                                                // planks stacked
    if (S.key === 'fens') { const hull = box(0.34, 0.05, 0.12, S.m.wood, 0, 0.08, 0.02, sh); hull.rotation.x = Math.PI; for (const x of [-0.13, 0.13]) box(0.03, 0.08, 0.03, S.m.beam, x, 0, 0.02, sh); }   // an upturned punt on trestles
    if (S.key === 'reach') { box(0.16, 0.14, 0.14, S.m.stone, 0, 0, 0, sh); const c = box(0.12, 0.02, 0.1, mat(null, '#e0a050'), 0, 0.14, 0, sh); c.userData.glow = true; box(0.1, 0.06, 0.05, S.m.dark, 0.02, 0, 0.14, sh); }   // a forge and an anvil
    if (S.key === 'heights') { const blk = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.1, 8), LOGS); blk.position.set(0, 0.05, 0.08); sh.add(blk); logStack(sh, 0, -0.12, 3, 0.3, true); }
    if (S.key === 'greenwood') {                                                                                    // a hide laced in its frame to dry, a scraping beam
      const fr = new THREE.Group(); fr.position.set(0, 0, 0.06); fr.rotation.z = -0.12; sh.add(fr);
      for (const x of [-0.12, 0.12]) box(0.02, 0.3, 0.02, S.m.beam, x, 0, 0, fr);
      for (const y of [0.06, 0.28]) box(0.28, 0.02, 0.02, S.m.beam, 0, y, 0, fr);
      box(0.2, 0.18, 0.008, flat('#8a6440'), 0, 0.08, 0.004, fr);
      const sb = box(0.04, 0.04, 0.26, S.m.wood, 0.02, 0.06, -0.14, sh); sb.rotation.x = 0.25; antlers(g, w / 2 + 0.012, 0.4, -0.1, 'x', 0.8);
    }
    sign(g, S, w / 2 - 0.08, 0.42, d / 2);
  },

  // ── common things ───────────────────────────────────────────────────────────────────────────────────────────────────
  // a windmill: a post mill on a stone round-house, its body boarded, four sails on the +z face; the sails and the
  // tail-pole are `dress`, so its footprint is the round-house's (they turn over the field, not on the ground)
  windmill(S, g0, r) {
    const g = new THREE.Group(); g.scale.setScalar(1.35); g0.add(g);     // (pass 14: no taller than a cottage at 1×; a mill is the landmark of its fields)
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.42, 12), S.m.stone); base.position.y = 0.21; g.add(base);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.03, 12), S.m.stoneDark); cap.position.y = 0.42; g.add(cap);
    doorOn(g, S, { side: 'z', wallW: 0.5, wallD: 0.5 }, 0, 0.12, 0.24, true);
    const body = new THREE.Group(); body.position.y = 0.44; g.add(body);
    box(0.34, 0.42, 0.38, S.m.wood, 0, 0, 0, body);
    const rf = new THREE.Group(); rf.position.y = 0.42; body.add(rf); gable(rf, 0.38, 0.38, 0, 0.18, S.m.roof, S.m.wood, 0.04, 0.03);
    windowOn(body, S, { side: 'x', wallW: 0.34, wallD: 0.38 }, 0, 0.26, 0.07, 0.08, { lit: true });
    const hub = new THREE.Group(); hub.position.set(0, 0.3, 0.23); body.add(hub);
    const axle = dress(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.08, 8), S.m.beam)); axle.rotation.x = Math.PI / 2; hub.add(axle);
    const sails = new THREE.Group(); sails.position.z = 0.05; sails.rotation.z = 0.35; hub.add(sails);
    const cloth = flat('#cfc4a8');
    for (let k = 0; k < 4; k++) {
      const arm = new THREE.Group(); arm.rotation.z = (k * Math.PI) / 2; sails.add(arm);
      arm.add(dress(box(0.025, 0.62, 0.02, S.m.beam, 0, 0.0, 0)));
      const sail = dress(box(0.12, 0.46, 0.01, cloth, 0.075, 0.14, 0.008)); arm.add(sail);
      for (let i = 0; i < 6; i++) arm.add(dress(box(0.14, 0.01, 0.014, S.m.beam, 0.07, 0.16 + i * 0.08, 0.012)));
    }
    const tail = dress(box(0.03, 0.03, 0.5, S.m.beam, 0, 0.06, -0.38)); tail.rotation.x = -0.5; body.add(tail);   // the tail-pole that turns it to the wind
  },
  // an ox-cart at rest: a plank bed on two spoked wheels, shafts down on the ground, a load of hay and a sack
  cart(S, g, r) {
    const bed = new THREE.Group(); bed.position.y = 0.12; bed.rotation.x = 0.12; g.add(bed);
    box(0.24, 0.025, 0.4, S.m.wood, 0, 0, 0, bed);
    for (const sx of [-1, 1]) box(0.015, 0.08, 0.4, S.m.wood, sx * 0.12, 0.025, 0, bed);
    box(0.24, 0.08, 0.015, S.m.wood, 0, 0.025, -0.2, bed);
    for (const sx of [-1, 1]) { const sh = box(0.022, 0.022, 0.28, S.m.beam, sx * 0.09, -0.02, 0.32, bed); sh.rotation.x = 0.18; }   // the shafts, resting on the ground
    for (const sx of [-1, 1]) {
      const wh = new THREE.Group(); wh.position.set(sx * 0.15, 0.11, -0.02); g.add(wh);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.012, 5, 16), S.m.wood); rim.rotation.y = Math.PI / 2; wh.add(rim);
      const tyre = new THREE.Mesh(new THREE.TorusGeometry(0.104, 0.006, 4, 16), S.m.trim); tyre.rotation.y = Math.PI / 2; wh.add(tyre);
      for (let k = 0; k < 6; k++) { const sp = box(0.01, 0.2, 0.012, S.m.beam, 0, -0.1, 0, wh); sp.rotation.x = (k * Math.PI) / 6; sp.position.y = 0; sp.geometry.translate(0, 0, 0); }
      const nave = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.04, 8), S.m.beam); nave.rotation.z = Math.PI / 2; wh.add(nave);
    }
    hay(bed, S, -0.03, -0.05, 0.08); hay(bed, S, 0.05, 0.08, 0.07); sackMesh(bed, S, 0.06, -0.12, 0.8);
  },
  // a handcart: two small wheels, a box body, two handles to the front, crates in it
  handcart(S, g, r) {
    const body = new THREE.Group(); body.position.y = 0.07; body.rotation.x = 0.18; g.add(body);
    box(0.16, 0.07, 0.22, S.m.wood, 0, 0, 0, body);
    for (const sx of [-1, 1]) box(0.014, 0.014, 0.24, S.m.beam, sx * 0.07, 0.05, 0.2, body);
    for (const sx of [-1, 1]) { const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.02, 10), S.m.wood); wh.rotation.z = Math.PI / 2; wh.position.set(sx * 0.1, 0.06, -0.04); g.add(wh); }
    crate(body, S, 0.09, 0.08, 0.09, -0.02, -0.03); sackMesh(body, S, 0.04, 0.05, 0.7, 0.4);
  },
  // a trestle table with its two benches, mugs and a jug, a loaf on a board: a place to sit outside
  table(S, g, r) {
    box(0.36, 0.02, 0.14, S.m.wood, 0, 0.12, 0, g);
    for (const sx of [-1, 1]) { const t = box(0.02, 0.12, 0.12, S.m.beam, sx * 0.14, 0, 0, g); t.rotation.y = 0; }
    for (const sz of [-1, 1]) { box(0.34, 0.016, 0.05, S.m.wood, 0, 0.07, sz * 0.12, g); for (const sx of [-1, 1]) box(0.016, 0.07, 0.04, S.m.beam, sx * 0.13, 0, sz * 0.12, g); }
    const pot = flat('#7a6a5a'), bread = flat('#a8804a');
    for (const [x, z] of [[-0.1, -0.03], [0.04, 0.04], [0.12, -0.02]]) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.012, 0.03, 6), pot); m.position.set(x, 0.155, z); g.add(m); }
    const jug = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.024, 0.05, 7), pot); jug.position.set(-0.02, 0.165, -0.02); g.add(jug);
    box(0.08, 0.008, 0.05, S.m.wood, 0.1, 0.14, 0.03, g); const loaf = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 4), bread); loaf.scale.set(1.3, 0.7, 1); loaf.position.set(0.1, 0.16, 0.03); g.add(loaf);
  },
  // a standing banner: a pole on a stone foot, a crossbar, the region's colour hanging, a band of trim across it
  standard(S, g, r) {
    box(0.08, 0.05, 0.08, S.m.stone, 0, 0, 0, g);
    box(0.022, 0.78, 0.022, S.m.beam, 0, 0.05, 0, g);
    box(0.2, 0.018, 0.018, S.m.beam, 0, 0.78, 0.012, g);
    const cloth = box(0.17, 0.36, 0.008, S.m.banner, 0, 0.42, 0.02, g); cloth.userData.cloth = { top: 0.18, h: 0.36 };
    const bandM = S.band ? flat(S.band) : S.m.trim;                                                    // (the Greenwood's ochre with the clans' green band)
    box(0.17, 0.03, 0.01, bandM, 0, 0.6, 0.025, g).userData.cloth = { top: 0.165, h: 0.36 }; box(0.17, 0.03, 0.01, bandM, 0, 0.47, 0.025, g).userData.cloth = { top: 0.295, h: 0.36 };
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.05, 6), S.m.trim); tip.position.y = 0.86; g.add(tip);
    const tail = box(0.17, 0.05, 0.008, S.m.banner, 0, 0.37, 0.02, g); tail.scale.x = 0.6; tail.position.x = 0.0; tail.userData.cloth = { top: 0.385, h: 0.36 };
  },
  // boxes: a stack of crates, a barrel and sacks against a wall, someone's delivery waiting
  boxes(S, g, r) {
    crate(g, S, 0.18, 0.16, 0.18, -0.08, -0.04); crate(g, S, 0.13, 0.12, 0.13, -0.08, -0.04, true).position.y = 0.16; crate(g, S, 0.14, 0.12, 0.14, 0.11, -0.06, true);
    TYPES.barrel(S, (() => { const b = new THREE.Group(); b.position.set(0.12, 0, 0.12); b.scale.setScalar(0.9); g.add(b); return b; })());
    sackMesh(g, S, -0.04, 0.12, 0.9); sackMesh(g, S, -0.14, 0.1, 0.8, 1);
  },
  // an open food stand: a counter under an awning on four posts, the region's food out in baskets and on hooks
  foodstand(S, g, r) {
    const w = 0.42, d = 0.24;
    for (const [x, z] of [[-w / 2, -d / 2], [w / 2, -d / 2], [-w / 2, d / 2], [w / 2, d / 2]]) box(0.025, 0.38, 0.025, S.m.beam, x, 0, z, g);
    const aw = box(w + 0.1, 0.02, d + 0.14, S.m.banner, 0, 0.38, 0.03, g); aw.rotation.x = 0.22;
    for (let i = 0; i < 5; i++) box((w + 0.1) / 10, 0.022, d + 0.15, S.m.trim, -(w + 0.1) / 2 + (w + 0.1) * (i * 2 + 1) / 10, 0.381, 0.03, g).rotation.x = 0.22;   // the awning's stripes
    box(w, 0.13, 0.1, S.m.wood, 0, 0, d / 2 - 0.04, g);                                                      // the counter, to the front
    box(w, 0.02, d - 0.04, S.m.wood, 0, 0.18, -0.04, g);                                                     // the back shelf
    const FOOD = { vale: ['#8a2a20', '#5a7a30', '#a8804a'], fens: ['#5a6050', '#7a7a6a', '#a8804a'], reach: ['#8a6a40', '#a8804a', '#6a4a3a'], heights: ['#d8c890', '#a8804a', '#7a4a3a'], greenwood: ['#6e3a2c', '#8a6a3a', '#7a4a6a'] }[S.key] || ['#8a2a20', '#5a7a30', '#a8804a'];
    for (let i = 0; i < 3; i++) {                                                                            // three baskets on the counter
      const x = -w / 2 + 0.08 + i * 0.13, bk = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.04, 0.04, 8), WICKER); bk.position.set(x, 0.15, d / 2 - 0.04); g.add(bk);
      for (let k = 0; k < 5; k++) { const f = new THREE.Mesh(new THREE.IcosahedronGeometry(0.018, 0), flat(FOOD[i])); f.position.set(x + (r() - 0.5) * 0.05, 0.18 + r() * 0.01, d / 2 - 0.04 + (r() - 0.5) * 0.05); g.add(f); }
    }
    for (let i = 0; i < 4; i++) { const hang = box(0.025, 0.07, 0.02, flat(S.key === 'fens' ? '#4a5048' : '#8a5a3a'), -w / 2 + 0.07 + i * 0.1, 0.25, -d / 2 + 0.03, g); void hang; }   // strings of eels / sausages / onions
    sackMesh(g, S, w / 2 + 0.06, 0.04, 0.8); TYPES.barrel(S, (() => { const b = new THREE.Group(); b.position.set(-w / 2 - 0.07, 0, -0.02); b.scale.setScalar(0.8); g.add(b); return b; })());
  },
  // a lane well: a square stone curb, an A-frame and a winch with its crank, the bucket up on the rope
  lanewell(S, g, r) {
    for (const [x, z, w, d] of [[0, -0.11, 0.26, 0.04], [0, 0.11, 0.26, 0.04], [-0.11, 0, 0.04, 0.18], [0.11, 0, 0.04, 0.18]]) box(w, 0.15, d, S.m.stone, x, 0, z, g);
    const water = box(0.18, 0.005, 0.18, flat('#1d3040'), 0, 0.1, 0, g); void water;
    for (const sx of [-1, 1]) { const a = box(0.024, 0.4, 0.024, S.m.beam, sx * 0.14, 0, 0, g); a.rotation.z = sx * 0.12; }
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.26, 8), S.m.wood); drum.rotation.z = Math.PI / 2; drum.position.y = 0.36; g.add(drum);
    box(0.012, 0.012, 0.08, S.m.trim, 0.16, 0.36, 0.04, g); box(0.012, 0.05, 0.012, S.m.trim, 0.16, 0.36, 0.08, g);   // the crank
    box(0.006, 0.14, 0.006, S.m.trim, 0, 0.22, 0, g);
    const bk = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.028, 0.05, 8), S.m.wood); bk.position.set(0, 0.2, 0); g.add(bk);
    if (S.key === 'heights') { const sc = box(0.27, 0.012, 0.27, SNOW, 0, 0.15, 0, g); void sc; }
  },
  // a lamp post: a timber post on a stone foot, an iron arm and a hanging lantern, lit
  lamppost(S, g, r) {
    box(0.07, 0.05, 0.07, S.m.stone, 0, 0, 0, g); box(0.025, 0.56, 0.025, S.m.beam, 0, 0.05, 0, g);
    box(0.012, 0.012, 0.12, S.m.trim, 0, 0.58, 0.05, g);
    const l = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 0.06), S.m.glass); l.userData.glow = true; l.position.set(0, 0.51, 0.1); g.add(l);
    box(0.075, 0.016, 0.075, S.m.trim, 0, 0.55, 0.1, g); box(0.006, 0.03, 0.006, S.m.trim, 0, 0.56, 0.1, g);
  },
  // a bench: two plank legs, a seat, a back rail
  bench(S, g, r) {
    box(0.3, 0.018, 0.08, S.m.wood, 0, 0.08, 0, g);
    for (const sx of [-1, 1]) box(0.018, 0.08, 0.07, S.m.beam, sx * 0.12, 0, 0, g);
    for (const sx of [-1, 1]) box(0.016, 0.1, 0.016, S.m.beam, sx * 0.12, 0.09, -0.035, g);
    box(0.3, 0.03, 0.014, S.m.wood, 0, 0.16, -0.035, g);
  },
  // a stone water trough, half full
  trough(S, g, r) {
    box(0.36, 0.03, 0.14, S.m.stone, 0, 0, 0, g); for (const sz of [-1, 1]) box(0.36, 0.1, 0.025, S.m.stone, 0, 0, sz * 0.0575, g); for (const sx of [-1, 1]) box(0.025, 0.1, 0.09, S.m.stone, sx * 0.1675, 0, 0, g);
    box(0.31, 0.006, 0.09, flat('#2a4458'), 0, 0.07, 0, g);   // (pass 14: the water was inside a solid block)
    box(0.03, 0.14, 0.03, S.m.beam, 0.2, 0, -0.04, g); box(0.012, 0.012, 0.06, S.m.trim, 0.2, 0.13, -0.01, g);   // a pump-post and its spout
  },
  // a woodpile: split logs stacked between two stakes under a little plank roof
  woodpile(S, g, r) {
    logStack(g, 0, 0, 4, 0.34, false);
    for (const sx of [-1, 1]) box(0.025, 0.3, 0.025, S.m.beam, sx * 0.14, 0, 0.04, g);
    const pr = box(0.36, 0.018, 0.22, S.m.wood, 0, 0.3, 0.0, g); pr.rotation.x = -0.25;
  },
});

// ── the Cinder Reach's works (docs/art-critic-pass-reach.md): stood in 3D by world.js (REACH_KIT) on the sim's own
// footprints (a gatehouse, a tower, a smithy, the mine), no card of their own. Black slag brick, rust iron, soot-dark
// timber; what burns glows day and night (an emissive, not the world's window glass, which is dark by day).
const SLAG = () => mat(tex('field', '#2a282c', 71, '#4a443e')), IRON = () => mat(null, '#2b2624');
const FURNACE = () => new THREE.MeshStandardMaterial({ color: '#ff8a3a', emissive: new THREE.Color('#ff5a18'), emissiveIntensity: 1.6 });
// a winding wheel: rim, hub and eight spokes, in the XY plane (facing +z), its middle at (x, y, z)
function windingWheel(g, x, y, z, R, m) {
  const w = new THREE.Group(); w.position.set(x, y, z); g.add(w);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(R, R * 0.07, 5, 24), m); w.add(rim);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.14, R * 0.14, R * 0.3, 8), m); hub.rotation.x = Math.PI / 2; w.add(hub);
  for (let k = 0; k < 8; k++) { const sp = new THREE.Mesh(new THREE.BoxGeometry(R * 0.06, R * 1.9, R * 0.06), m); sp.rotation.z = (k / 8) * Math.PI; w.add(sp); }
  return w;
}
Object.assign(TYPES, {
  // Ashgate's pithead wheel over its gate (world doc §3.3): a timber headframe standing on the gatehouse's two towers,
  // the iron wheel turning over the way in, its rope down past the gate, a lantern on the cross-head. Built facing +z;
  // world.js turns it a quarter so it spans the wall.
  gatewheel(S, g, r) {
    const beam = S.m.beam, iron = IRON(), H = 0.78;
    for (const sx of [-1, 1]) {
      const leg = box(0.06, H * 1.04, 0.06, beam, sx * 0.34, 0, 0, g); leg.rotation.z = sx * 0.28; leg.position.x = sx * 0.24;   // the A-frame's legs, leaning in
      const st = box(0.045, H * 1.05, 0.045, beam, sx * 0.17, 0, -0.2, g); st.rotation.x = -0.38;                               // a back strut each
    }
    box(0.36, 0.06, 0.12, beam, 0, H, 0, g);                                                       // the cross-head
    box(0.05, 0.05, 0.05, iron, 0, H + 0.08, 0.02, g);
    windingWheel(g, 0, H + 0.2, 0.07, 0.2, iron);
    box(0.012, H + 0.06, 0.012, iron, 0.2, 0.1, 0.07, g);                                          // the rope down
    lantern(g, S, 0.2, H - 0.02, 0.1);
  },
  // a furnace stack: a slag-brick plinth, the shaft tapering square to its lip, three iron bands, the fire showing in
  // its mouth (convert.js puts its smoke and sparks over it, STACK_H)
  stack(S, g, r) {
    const brick = SLAG(), iron = IRON();
    box(0.46, 0.18, 0.46, brick, 0, 0, 0, g); box(0.5, 0.04, 0.5, S.m.stoneDark, 0, 0.18, 0, g);
    const sh = new THREE.CylinderGeometry(0.13 * Math.SQRT2, 0.19 * Math.SQRT2, 1.58, 4, 1, true); sh.rotateY(Math.PI / 4); sh.translate(0, 0.22 + 0.79, 0);
    g.add(new THREE.Mesh(sh, brick));
    for (const [y, k] of [[0.5, 0.18], [0.95, 0.16], [1.4, 0.14]]) box(k * 2 + 0.03, 0.035, k * 2 + 0.03, iron, 0, y, 0, g);
    box(0.32, 0.06, 0.32, iron, 0, 1.8, 0, g);                                                    // the lip
    box(0.2, 0.02, 0.2, FURNACE(), 0, 1.845, 0, g);                                               // the fire in its mouth
    box(0.12, 0.16, 0.02, FURNACE(), 0, 0.02, 0.235, g);                                          // the stoke-hole at its foot
  },
  // the Cinderworks' furnace hall (outdoor.js REACH.works): a long slag-brick hall under rust tile, open to the yard on
  // +z where the furnace's mouth glows, its own squat stack at the back, coal heaped by the door, an anvil
  works(S, g, r) {
    const brick = SLAG(), iron = IRON(), w = 0.84, d = 0.66, h = 0.5;
    box(w, h, d, brick, 0, 0, -0.04, g);
    box(0.4, 0.42, 0.04, mat(null, '#120d0c'), -0.1, 0, d / 2 - 0.03, g);                         // the open front, dark
    box(0.24, 0.16, 0.03, FURNACE(), -0.1, 0.04, d / 2 - 0.0, g);                                 // the furnace's mouth
    for (const sx of [-1, 1]) box(0.05, 0.44, 0.05, iron, -0.1 + sx * 0.22, 0, d / 2 - 0.01, g);
    box(0.5, 0.05, 0.06, iron, -0.1, 0.42, d / 2 - 0.01, g);
    roofOver(S, g, w, d + 0.08, h, 0.75);
    box(0.16, 0.95, 0.16, brick, 0.02, 0, -0.25, g); box(0.2, 0.04, 0.2, iron, 0.02, 0.95, -0.25, g);   // its stack (smoke: convert.js)
    box(0.12, 0.02, 0.12, FURNACE(), 0.02, 0.985, -0.25, g);
    const coal = new THREE.Mesh(faceted(solidCone(0.14, 0.09, 7).translate(0, 0.045, 0), r, 0.02, (ny, y, q) => tint(C3('#1a1718'), 0.9 + q * 0.3)), vmat()); coal.position.set(0.3, 0, d / 2 + 0.08); g.add(coal);
    box(0.1, 0.06, 0.05, iron, 0.14, 0.04, d / 2 + 0.12, g); box(0.06, 0.04, 0.04, iron, 0.14, 0, d / 2 + 0.12, g);   // an anvil on its block
    lantern(g, S, 0.36, 0.42, d / 2 + 0.01);
  },
  // The Cold Seam's pithead (world doc §3.3; GDD: the Reach's first dungeon): the Deepdelvers' played-out mine, a
  // timber headframe over the shaft with its winding wheel, the engine house beside it with its stack, black spoil
  // heaped behind, the shaft-house's door on +z (where the Vale's mine had its adit: the sim's door), rails out of it
  // and an ore cart, lanterns.
  pithead(S, g, r) {
    const brick = SLAG(), iron = IRON(), beam = S.m.beam;
    const heap = (x, z, rad, ht) => { const m = new THREE.Mesh(faceted(solidCone(rad, ht, 9, 2).translate(0, ht / 2, 0), r, rad * 0.12, (ny, y, q) => tint(C3(ny > 0.5 ? '#2c2826' : '#211e1d'), 0.9 + q * 0.3)), vmat()); m.position.set(x, 0, z); m.rotation.y = r() * 6; g.add(m); };
    heap(-0.72, -0.62, 0.62, 0.5); heap(-0.15, -0.95, 0.42, 0.34); heap(0.55, -0.9, 0.34, 0.26);
    for (let i = 0; i < 5; i++) { const k = rockMesh(r, 0.06 + r() * 0.05, 0.6); k.traverse((o) => { if (o.isMesh) o.material = mat(null, '#2a2624'); }); k.position.set(-1.0 + r() * 0.6, k.position.y, -0.1 + r() * 0.4); g.add(k); }
    // the shaft-house: timber over a slag-brick footing, its door on +z
    const sx0 = 0.05, sz0 = 0.18;
    box(0.5, 0.12, 0.42, brick, sx0, 0, sz0, g);
    box(0.46, 0.46, 0.38, S.m.wood, sx0, 0.12, sz0, g);
    box(0.24, 0.42, 0.04, mat(null, '#0b0a0e'), sx0, 0.02, sz0 + 0.2, g);                         // the way down, dark (a man and a third)
    for (const s2 of [-1, 1]) box(0.045, 0.46, 0.045, beam, sx0 + s2 * 0.14, 0, sz0 + 0.21, g);
    box(0.34, 0.05, 0.05, beam, sx0, 0.44, sz0 + 0.21, g);
    const rf = new THREE.Group(); rf.position.set(sx0, 0, sz0); g.add(rf); roofOver(S, rf, 0.5, 0.42, 0.58, 0.6);
    lantern(g, S, sx0 - 0.2, 0.42, sz0 + 0.24);
    // the headframe over it: four legs leaning in to the sheave deck, a back strut, the winding wheel
    const hx = sx0, hz = sz0 - 0.08, top = 1.28;
    for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const l = box(0.05, top * 1.02, 0.05, beam, hx + dx * 0.16, 0, hz + dz * 0.12, g); l.rotation.set(dz * 0.06, 0, dx * 0.08); }
    for (const y of [0.7, 1.0]) { box(0.3, 0.035, 0.035, beam, hx, y, hz + 0.1, g); box(0.035, 0.035, 0.24, beam, hx + 0.13, y, hz, g); }
    box(0.34, 0.05, 0.3, beam, hx, top, hz, g);
    const strut = box(0.045, 1.25, 0.045, beam, hx, 0, hz - 0.42, g); strut.rotation.x = 0.36; strut.position.y = 0.58;
    windingWheel(g, hx, top + 0.2, hz + 0.02, 0.2, iron);
    // the engine house and its stack, the rope from its drum up to the wheel
    const ex = 0.62, ez = -0.25;
    box(0.36, 0.42, 0.34, brick, ex, 0, ez, g);
    const er = new THREE.Group(); er.position.set(ex, 0, ez); g.add(er); roofOver(S, er, 0.36, 0.34, 0.42, 0.8, false);
    const win = box(0.1, 0.12, 0.01, S.m.glass, ex - 0.06, 0.2, ez + 0.175, g); win.userData.glow = true;
    box(0.1, 1.1, 0.1, brick, ex + 0.1, 0, ez - 0.1, g); box(0.13, 0.03, 0.13, iron, ex + 0.1, 1.1, ez - 0.1, g);
    const rope = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.01, 1), iron), a = new THREE.Vector3(ex - 0.12, 0.4, ez), b = new THREE.Vector3(hx + 0.1, top + 0.2, hz + 0.02);
    rope.scale.z = a.distanceTo(b); rope.position.copy(a).add(b).multiplyScalar(0.5); rope.lookAt(b); g.add(rope);
    // rails out of the shaft-house with sleepers, an ore cart; a barrel, lanterns
    for (let i = 0; i < 6; i++) box(0.22, 0.015, 0.035, S.m.wood, sx0, 0, sz0 + 0.32 + i * 0.09, g);
    for (const s2 of [-1, 1]) box(0.015, 0.02, 0.56, iron, sx0 + s2 * 0.07, 0.015, sz0 + 0.55, g);
    const cart = new THREE.Group(); cart.position.set(sx0, 0.02, sz0 + 0.62); g.add(cart);
    box(0.18, 0.1, 0.22, iron, 0, 0.03, 0, cart);
    for (const [x, z] of [[-0.08, -0.07], [0.08, -0.07], [-0.08, 0.07], [0.08, 0.07]]) { const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.02, 8), iron); wh.rotation.z = Math.PI / 2; wh.position.set(x, 0.03, z); cart.add(wh); }
    const ore = new THREE.Mesh(faceted(new THREE.DodecahedronGeometry(0.08, 0), r, 0.03, () => tint(C3('#3a3432'), 1)), vmat()); ore.position.y = 0.14; ore.scale.y = 0.6; cart.add(ore);
    barrel(g, S, 0.42, 0.42); barrel(g, S, 0.5, 0.36);
    lantern(g, S, 0.36, 0.46, 0.5);
  },
});
// ── the Reach's site doors (docs/art-critic-pass-reach.md, part 2): stood by convert.js on the sim's own footprints in
// the Reach (the Yards' longhouse, the Forgehall's keep, the Ninth Vault's chapel ruin, the Magma Vault's barrow), each
// door on +z at the footprint's front, a man and a third high; and the slag heaps round Furnace Nine's yard.
const BRONZE = () => new THREE.MeshStandardMaterial({ color: '#8a6a34', roughness: 0.45, metalness: 0.6 });
// a dark faceted heap (slag, spoil), its foot at (x, z)
function slagHeap(g, r, x, z, rad, ht, col = '#2a2624', glow = false) {
  const m = new THREE.Mesh(faceted(solidCone(rad, ht, 9, 2).translate(0, ht / 2, 0), r, rad * 0.14, (ny, y, q) => tint(C3(ny > 0.55 ? col : '#1e1b1a'), 0.85 + q * 0.35)), vmat());
  m.position.set(x, 0, z); m.rotation.y = r() * 6; g.add(m);
  if (glow) for (let k = 0; k < 3; k++) { const a = r() * 6.28, e = box(0.05 + r() * 0.04, 0.012, 0.02, FURNACE(), x + Math.cos(a) * rad * 0.55, ht * 0.3, z + Math.sin(a) * rad * 0.55, g); e.rotation.set(0.5, a, 0.3); }
  return m;
}
// the Assay's sign: a balance beam with its pans over a crossed pick, on a board
function scaleAndPick(g, x, y, z, iron, board) {
  box(0.36, 0.2, 0.025, board, x, y, z, g);
  const p = new THREE.Group(); p.position.set(x, y + 0.1, z + 0.02); g.add(p);
  const pick = box(0.24, 0.018, 0.01, iron, 0, -0.01, 0, p); pick.rotation.z = 0.6; const pk2 = box(0.024, 0.06, 0.01, iron, 0.09, 0.04, 0, p); pk2.rotation.z = 0.6; void pk2;
  box(0.012, 0.13, 0.01, iron, 0, -0.08, 0.005, p); box(0.24, 0.012, 0.01, iron, 0, 0.04, 0.005, p);
  for (const sx of [-1, 1]) { box(0.006, 0.06, 0.006, iron, sx * 0.11, -0.02, 0.005, p); box(0.07, 0.012, 0.012, BRONZE(), sx * 0.11, -0.03, 0.005, p); }
}
Object.assign(TYPES, {
  // The Assay Yards (REACH.yards; the plan's "Yard Gate: the Assay's gate in its fence, the scale-and-pick painted over
  // it"): the counting house, two storeys of slag brick and soot-dark timber under rust tile, its great double door on
  // +z with the Assay's scale-and-pick over it, lanterns either side, a weigh-beam on its post by the door, ore crates.
  assayhouse(S, g, r) {
    const brick = SLAG(), iron = IRON(), w = 1.22, d = 0.5, h1 = 0.5, h2 = 0.34;
    box(w, h1, d, brick, 0, 0, -0.06, g);
    box(w + 0.04, h2, d + 0.04, S.m.wood, 0, h1, -0.06, g);
    for (let i = 0; i < 5; i++) box(0.03, h2, 0.01, S.m.beam, -w / 2 + 0.06 + i * (w - 0.12) / 4, h1, d / 2 - 0.03, g);
    roofOver(S, g, w + 0.04, d + 0.04, h1 + h2, 0.9);
    for (const x of [-0.42, 0.42]) { const wn = box(0.1, 0.12, 0.012, S.m.glass, x, h1 + 0.1, d / 2 - 0.03, g); wn.userData.glow = true; }
    box(0.34, 0.48, 0.03, S.m.door, 0, 0, d / 2 - 0.05, g);                                         // the great door
    box(0.006, 0.46, 0.035, S.m.trim, 0, 0, d / 2 - 0.045, g);
    for (const sx of [-1, 1]) box(0.05, 0.52, 0.05, S.m.beam, sx * 0.2, 0, d / 2 - 0.03, g);
    box(0.46, 0.05, 0.06, S.m.beam, 0, 0.5, d / 2 - 0.03, g);
    scaleAndPick(g, 0, 0.6, d / 2 - 0.01, iron, S.m.signboard);
    lantern(g, S, -0.28, 0.44, d / 2 + 0.02); lantern(g, S, 0.28, 0.44, d / 2 + 0.02);
    // the weigh-beam by the door: a post, the beam, a pan on its chains
    box(0.04, 0.5, 0.04, S.m.beam, 0.48, 0, 0.1, g); box(0.3, 0.025, 0.025, iron, 0.48, 0.5, 0.1, g);
    box(0.004, 0.18, 0.004, iron, 0.36, 0.32, 0.1, g); box(0.1, 0.012, 0.1, BRONZE(), 0.36, 0.31, 0.1, g);
    for (const [x, z] of [[-0.5, 0.12], [-0.42, 0.18]]) box(0.1, 0.08, 0.1, S.m.wood, x, 0, z, g);
  },
  // The Forgehall of Oruth (REACH.forge): the forge-hall's great doors in the hill, imperial bronze a man's height
  // thick in a portal of black dressed stone, ajar, the forge's light in the gap; braziers either side on plinths;
  // the black hill over and behind it.
  forgedoor(S, g, r) {
    // (round 2: the portal stood alone like a box before a low grey cone, its bronze cornice a slab seen from above: the
    // hill now higher and darker, crags hugging the jambs, the cornice a thin band on the face, the stone a step lighter)
    const stone = mat(tex('ashlar', '#3e3836', 81)), bronze = BRONZE(), iron = IRON();
    const hill = (x, z, rad, ht) => { const geo = solidCone(rad, ht, 8, 3); geo.translate(0, ht / 2, 0); const m = new THREE.Mesh(faceted(geo, r, rad * 0.22, (ny, y, q) => tint(C3(ny > 0.5 ? '#3c3634' : '#221e1d'), 0.85 + q * 0.3)), vmat()); m.position.set(x, 0, z); m.rotation.y = r() * 6; g.add(m); };
    hill(0, -0.35, 0.8, 1.3); hill(-0.5, -0.1, 0.45, 0.85); hill(0.52, -0.15, 0.45, 0.9); hill(0.1, -0.7, 0.6, 1.5);
    hill(-0.56, 0.22, 0.24, 0.52); hill(0.6, 0.18, 0.24, 0.56);
    const pz = 0.32;
    box(0.82, 0.08, 0.3, stone, 0, 0, pz, g);                                                      // the step
    for (const sx of [-1, 1]) box(0.16, 0.72, 0.26, stone, sx * 0.33, 0.08, pz, g);                // the jambs
    box(0.86, 0.14, 0.3, stone, 0, 0.8, pz, g); box(0.86, 0.05, 0.03, bronze, 0, 0.84, pz + 0.16, g);   // the lintel, a bronze band on its face
    box(0.07, 0.05, 0.02, bronze, 0, 0.88, pz + 0.16, g);                                          // the empire's seal
    box(0.48, 0.7, 0.04, mat(null, '#0e0a08'), 0, 0.08, pz - 0.04, g);
    box(0.06, 0.62, 0.02, FURNACE(), 0, 0.1, pz - 0.03, g);                                        // the forge's light in the gap
    for (const sx of [-1, 1]) {                                                                     // the leaves, ajar
      const leaf = new THREE.Group(); leaf.position.set(sx * 0.25, 0.08, pz + 0.02); leaf.rotation.y = sx * 0.28; g.add(leaf);
      box(0.22, 0.68, 0.04, bronze, -sx * 0.11, 0, 0, leaf);
      for (const y of [0.14, 0.34, 0.54]) box(0.2, 0.025, 0.05, iron, -sx * 0.11, y, 0, leaf);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.006, 4, 10), iron); ring.position.set(-sx * 0.17, 0.32, 0.03); leaf.add(ring);
    }
    for (const sx of [-1, 1]) {                                                                     // braziers on plinths
      box(0.12, 0.26, 0.12, stone, sx * 0.56, 0, pz + 0.12, g);
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.05, 0.06, 8), iron); bowl.position.set(sx * 0.56, 0.29, pz + 0.12); g.add(bowl);
      box(0.1, 0.03, 0.1, FURNACE(), sx * 0.56, 0.31, pz + 0.12, g);
    }
  },
  // The Ninth Vault (REACH.ninth; hidden): the quota office's strongroom door, hung in the dead volcano's flank at the
  // old track's end: a face of black and rust rock, a frame of dressed stone with IX cut over it, the iron door banded and
  // riveted, a chain across it on two posts, a lantern.
  ninthdoor(S, g, r) {
    const stone = mat(tex('ashlar', '#4a4440', 83)), iron = IRON();
    const crag = (x, z, rad, ht, col) => { const geo = solidCone(rad, ht, 7, 3); geo.translate(0, ht / 2, 0); const m = new THREE.Mesh(faceted(geo, r, rad * 0.25, (ny, y, q) => tint(C3(ny > 0.55 ? col : '#241d1b'), 0.85 + q * 0.3)), vmat()); m.position.set(x, 0, z); m.rotation.y = r() * 6; g.add(m); };
    // (round 2: the flank read grey-blue; now the volcano's own black and rust)
    crag(0, -0.35, 0.8, 1.05, '#4a3630'); crag(-0.5, -0.05, 0.42, 0.62, '#5c3a2c'); crag(0.5, -0.1, 0.45, 0.7, '#4a3630'); crag(-0.15, -0.65, 0.5, 1.3, '#3a2c28'); crag(0.55, -0.55, 0.4, 0.9, '#5c3a2c');
    const fz = 0.34;
    for (const sx of [-1, 1]) box(0.1, 0.56, 0.18, stone, sx * 0.22, 0, fz, g);
    box(0.56, 0.12, 0.2, stone, 0, 0.56, fz, g);
    for (const [x, rz] of [[-0.035, 0.4], [0.035, -0.4]]) box(0.016, 0.07, 0.01, iron, x - 0.04, 0.62, fz + 0.1, g).rotation.z = rz;   // I
    box(0.016, 0.07, 0.01, iron, -0.1, 0.62, fz + 0.1, g);
    for (const rz of [0.5, -0.5]) box(0.016, 0.08, 0.01, iron, 0.06, 0.62, fz + 0.1, g).rotation.z = rz;                                   // X
    box(0.34, 0.5, 0.05, iron, 0, 0.02, fz + 0.02, g);
    for (const y of [0.1, 0.25, 0.4]) box(0.36, 0.03, 0.06, mat(null, '#4a3a30'), 0, y, fz + 0.02, g);
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.008, 4, 12), BRONZE()); wheel.position.set(0.08, 0.26, fz + 0.06); g.add(wheel);
    for (const sx of [-1, 1]) box(0.035, 0.24, 0.035, iron, sx * 0.32, 0, fz + 0.2, g);
    for (let i = 0; i < 7; i++) { const t = i / 6, l = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.005, 4, 6), iron); l.position.set(-0.32 + t * 0.64, 0.2 - Math.sin(t * Math.PI) * 0.06, fz + 0.2); l.rotation.y = i % 2 ? Math.PI / 2 : 0; g.add(l); }
    lantern(g, S, -0.38, 0.46, fz + 0.12);
    for (let i = 0; i < 4; i++) { const k = rockMesh(r, 0.05 + r() * 0.04, 0.6); k.traverse((o) => { if (o.isMesh) o.material = mat(null, '#2e2624'); }); k.position.set(-0.6 + r() * 1.2, k.position.y, 0.3 + r() * 0.3); if (Math.abs(k.position.x) < 0.4) k.position.x += 0.5; g.add(k); }
  },
  // The Magma Vault's mouth (REACH.vault): a slag mound split open, the way down glowing, timber shoring in the mouth
  vaultmouth(S, g, r) {
    const iron = IRON();
    slagHeap(g, r, -0.3, -0.25, 0.75, 0.62); slagHeap(g, r, 0.4, -0.3, 0.55, 0.5, '#2e2622', true); slagHeap(g, r, 0.05, -0.62, 0.6, 0.78);
    const mz = 0.2;
    box(0.36, 0.42, 0.3, mat(null, '#140a06'), 0.05, 0, mz - 0.1, g);
    box(0.28, 0.06, 0.2, FURNACE(), 0.05, 0.0, mz - 0.12, g);                                       // the glow from below
    for (const sx of [-1, 1]) box(0.045, 0.46, 0.045, S.m.beam, 0.05 + sx * 0.2, 0, mz + 0.06, g);
    box(0.5, 0.05, 0.06, S.m.beam, 0.05, 0.46, mz + 0.06, g); box(0.5, 0.025, 0.025, iron, 0.05, 0.5, mz + 0.06, g);
    lantern(g, S, -0.25, 0.44, mz + 0.1);
  },
  // a slag heap, for the ring round Furnace Nine's yard (convert.js FURNACE_YARD), a crack in it glowing
  slagheap(S, g, r) { slagHeap(g, r, 0, 0, 0.32, 0.3 + r() * 0.1, '#302a27', true); slagHeap(g, r, 0.22, 0.12, 0.16, 0.14); },
});

// ── the Magma Vault's furnaces and crucibles (the owner, 2026-11-26: "flowing magma and a few furnaces, anvils";
// docs/art-critic-pass-magma-vault.md). Stood by convert.js MAGMA_3D over the sim's footprint (3 tiles wide, 2 deep,
// against the back wall), the mouth on +z (faceX: on +x). A furnace: a squat smelting furnace of black firebrick bound in
// iron, its mouth an arch glowing white-orange from inside (unlit: the light is the world's, MAGMA_3D), a slag-crusted
// sill, a sheet-iron hood over it narrowing into a square flue that climbs the wall; a pair of bellows at its side. A
// crucible: a fireclay pot in an iron stand, the melt in it glowing, its long pouring shank across it.
const FURN_GLOW = () => new THREE.MeshBasicMaterial({ color: '#ff9a3c' }), FURN_HOT = () => new THREE.MeshBasicMaterial({ color: '#ffd27a' });
Object.assign(TYPES, {
  magmafurnace(S, g, r) {
    const brick = mat(tex('ashlar', '#4a3c34', 87)), iron = mat(null, '#2a2624'), rust = mat(null, '#5a3424'), sheet = mat(null, '#6a4632'), soot = mat(null, '#141110'), glow = FURN_GLOW(), hot = FURN_HOT();
    const W = 0.3, D = 0.2, H = 0.42;   // (round 3: at 0.34, a figure's height, they read as ovens in the big caves)
    box(W, H, D, brick, 0, 0, -0.01, g);                                                        // the body
    for (const y of [0.07, 0.2, H - 0.03]) box(W + 0.012, 0.018, D + 0.012, iron, 0, y, -0.01, g);   // its iron bands
    for (const sx of [-1, 1]) box(0.03, H + 0.02, 0.03, iron, sx * (W / 2 + 0.005), 0, D / 2 - 0.02, g);   // corner irons
    // the mouth: a dark arch with the fire white-orange deep in it, a sill crusted with slag
    box(0.13, 0.13, 0.02, soot, 0, 0.05, D / 2 - 0.005, g);
    const arch = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.02, 12, 1, false, -Math.PI / 2, Math.PI), soot); arch.rotation.x = Math.PI / 2; arch.position.set(0, 0.18, D / 2 - 0.005); g.add(arch);
    box(0.1, 0.1, 0.01, glow, 0, 0.055, D / 2 + 0.002, g);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.01, 12, 1, false, -Math.PI / 2, Math.PI), glow); top.rotation.x = Math.PI / 2; top.position.set(0, 0.155, D / 2 + 0.002); g.add(top);
    box(0.06, 0.05, 0.012, hot, 0, 0.06, D / 2 + 0.004, g);                                    // (the heart of it)
    box(0.17, 0.03, 0.05, brick, 0, 0.02, D / 2 + 0.02, g);                                    // the sill
    for (let k = 0; k < 4; k++) box(0.03 + r() * 0.03, 0.012, 0.02, rust, -0.06 + k * 0.04, 0.05, D / 2 + 0.04, g);   // slag on it
    // the hood and the flue: sheet iron narrowing up from the furnace's top into a square chimney against the wall
    const hood = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.16, 0.14, 4, 1), sheet);   // (round 1: black iron was lost on the black wall: rusted sheet now) hood.rotation.y = Math.PI / 4; hood.scale.set(1.2, 1, 0.8); hood.position.set(0, H + 0.07, -0.03); g.add(hood);
    box(0.09, 0.5, 0.08, brick, 0, H + 0.1, -0.06, g); box(0.11, 0.03, 0.1, iron, 0, H + 0.6, -0.06, g);
    for (const y of [H + 0.25, H + 0.45]) box(0.095, 0.015, 0.085, iron, 0, y, -0.06, g);
    // the bellows at its side, their nozzle into the furnace's flank
    const bx = W / 2 + 0.06;
    box(0.06, 0.012, 0.13, mat(null, '#5a3a24'), bx, 0.1, 0.0, g); box(0.06, 0.012, 0.13, mat(null, '#5a3a24'), bx, 0.16, 0.0, g);
    box(0.05, 0.05, 0.11, mat(null, '#3a2a1e'), bx, 0.11, 0.0, g);
    box(0.06, 0.016, 0.016, iron, W / 2 + 0.02, 0.13, -0.06, g);
    box(0.012, 0.11, 0.012, mat(null, '#4a3a2c'), bx, 0, 0.06, g);
  },
  magmacrucible(S, g, r) {
    // (round 1: a small pot on a post with a pale disc of melt read as a lit table lamp: a big fireclay crucible now, in a
    // squat iron cradle, tipped toward its lip, the melt orange, a ladle's shank across it)
    const iron = mat(null, '#3a3230'), clay = mat(null, '#8a6448'), glow = FURN_GLOW();
    for (const sx of [-1, 1]) { box(0.016, 0.09, 0.016, iron, sx * 0.07, 0, -0.03, g); box(0.016, 0.09, 0.016, iron, sx * 0.07, 0, 0.03, g); box(0.016, 0.016, 0.08, iron, sx * 0.07, 0.085, 0, g); }   // the cradle's ends
    const pot = new THREE.Group(); pot.position.set(0, 0.1, 0); pot.rotation.z = -0.32; g.add(pot);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.042, 0.1, 12), clay); body.position.y = 0.02; pot.add(body);
    // (round 2: the melt a bright full disc still read as a lampshade: smaller, red-orange, a skin of slag over half of it)
    const melt = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.01, 12), new THREE.MeshBasicMaterial({ color: '#e0601e' })); melt.position.y = 0.068; pot.add(melt);
    const skin = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.012, 12, 1, false, 0, Math.PI * 0.9), mat(null, '#3a2a24')); skin.position.y = 0.07; pot.add(skin);
    const lip = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.035, 4), clay); lip.rotation.z = -Math.PI / 2; lip.position.set(0.068, 0.06, 0); pot.add(lip);
    for (const sx of [-1, 1]) { const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.02, 6), iron); tr.rotation.x = Math.PI / 2; tr.position.set(0, 0.03, sx * 0.065); pot.add(tr); }   // its trunnions
    box(0.26, 0.012, 0.012, iron, -0.04, 0.2, 0.06, g).rotation.y = -0.5;                      // the ladle's shank
    const ladle = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.018, 0.02, 8), iron); ladle.position.set(0.07, 0.195, 0.12); g.add(ladle);
    const spill = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.006, 10), mat(null, '#c85a20')); spill.position.set(0.1, 0.003, 0.0); spill.scale.set(1.3, 1, 0.8); g.add(spill);   // a spill gone dull red
  },
  // an anvil on its stump (ours, not Luminati's smith's, which stood unlit and unseen at the floor's thirds): a dark iron
  // anvil with its horn, a bar of iron hot on its face (unlit: what reads it in the dark), tongs and a hammer by it
  magmaanvil(S, g, r) {
    const iron = mat(null, '#3e3a38'), face = mat(null, '#5a5654'), stump = mat(tex('planks', '#4a3626', 63)), hot = FURN_GLOW();
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.09, 10), stump); st.position.y = 0.045; g.add(st);
    box(0.05, 0.03, 0.04, iron, 0, 0.09, 0, g);                                               // the waist
    box(0.12, 0.035, 0.05, face, 0, 0.12, 0, g);                                               // the face
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.07, 6), iron); horn.rotation.z = Math.PI / 2; horn.position.set(0.09, 0.14, 0); g.add(horn);
    box(0.02, 0.02, 0.04, iron, -0.068, 0.12, 0, g);                                           // the heel
    box(0.09, 0.012, 0.016, hot, -0.005, 0.161, 0.004, g).rotation.y = 0.35;                   // the hot bar
    box(0.14, 0.008, 0.008, iron, 0.02, 0.162, 0.03, g).rotation.y = 0.5;                      // the tongs on it
    box(0.008, 0.07, 0.008, mat(null, '#5a4430'), -0.09, 0, 0.06, g); box(0.035, 0.022, 0.022, iron, -0.09, 0.07, 0.06, g);   // a hammer stood by
  },
});
// ── the Tidemark's secret (docs/tidemark-plan.md's build sheet, step 7; world doc v1.74 §3.7) ──
// The wreck of Aurelle's Grace, on her reef off the east beach below the Lamp Fort, where she went the night of the Fall.
// Stood by convert.js offshore of the Sister's Cabin's way in (outdoor.js TIDEMARK.reef), in the sea, so nobody walks
// it: presentation only, no footprint (town.json `nofoot`). She lies broadside to the beach along the shore (the level
// ends 25 tiles out to sea: convert.js MAX_TILES), her stern and Livia's cabin to the north (−z), her bow to the south;
// heeled over to seaward (+x) and down by the head, so her deck and the quarter gallery's windows face the game's camera
// (+x, +z), and her low side is awash. Masts down: the foremast and mainmast broken off at splintered stumps, the main
// lying over her low side into the sea with its yard and the rag of its sail, the mizzen snapped and leaning; a hole
// stove in her side amidships, the ribs showing. The reef's black rocks from the beach out to her landward side, the
// ladder up it. Model y 0 is the sea floor (convert.js: the sea's tiles stand at 0, its water at 0.4 of Luminati's
// units, 0.08 of ours): what's under WL is under the water.
const WL = 0.08;
Object.assign(TYPES, {
  gracewreck(S, g, r) {
    const L = 2.6, B = 0.36, D = 0.56;                                    // length, half the beam, the depth gunwale to keel
    // (round 1: dark tar and slate-grey deck went to one navy shape at dusk; salt-silvered oak now, the hull a weathered
    // brown, the tide line black-green under it)
    const tar = mat(tex('planks', '#6a5848', 91)), weed = mat(tex('planks', '#33402e', 92)), deckM = mat(tex('planks', '#ae9270', 93));   // (round 2: a grey deck read as a slate roof under the sky: honey oak, bleached)
    for (const m of [tar, weed, deckM]) m.side = THREE.DoubleSide;
    const rib = mat(null, '#3a2e24'), spar = mat(null, '#7a6c5a'), gilt = mat(null, '#c09a50'), dark = mat(null, '#121014'), rope = mat(null, '#8a7650'), glassD = mat(null, '#1c2c2c');
    const sail = new THREE.MeshStandardMaterial({ color: '#c4bca8', roughness: 0.95, side: THREE.DoubleSide });
    // the ship's frame (her own: x stern-ward, z to starboard), turned along the shore (stern north), heeled to seaward,
    // down by the head, settled on the reef
    const yaw = new THREE.Group(); yaw.rotation.y = Math.PI / 2 - 0.12; g.add(yaw);
    const ship = new THREE.Group(); ship.rotation.set(0.44, 0, 0.06); ship.position.set(0, -0.02, 0); yaw.add(ship);
    g.updateMatrixWorld(true); const M = ship.matrixWorld.clone();
    // her lines: t 0 at the bow, 1 at the stern; half-beam full aft of the middle, a flat transom; the sheer rising at
    // both ends; the section a U (steep sides, a round bilge, a flat floor)
    const half = (t) => B * Math.sqrt(Math.max(0, 1 - ((t - 0.58) / 0.6) ** 2)) * (t < 0.06 ? t / 0.06 : 1);
    const gun = (t) => D + 0.1 * (1 - t / 0.3) ** 2 * (t < 0.3 ? 1 : 0) + 0.16 * Math.max(0, (t - 0.72) / 0.28) ** 1.5;
    const X = (t) => -L / 2 + L * t;
    const N = 24, K = 14, P = [];
    for (let i = 0; i <= N; i++) { const t = i / N, x = X(t), b = half(t), y0 = gun(t);
      const row = []; for (let k = 0; k <= K; k++) { const s = -1 + (2 * k) / K; row.push([x, y0 - D * (1 - Math.abs(s) ** 2.6), b * s]); } P.push(row); }
    // the hole stove in her side amidships (her starboard, +z, the side to seaward and the camera: between bilge and wale)
    const stove = (i, k) => i >= 11 && i < 14 && k >= 10 && k < 13;
    // the triangles, laid in the frame and split at the tide line: weed and wet below it, weathered plank above
    const v = new THREE.Vector3(), above = [], below = [], uvA = [], uvB = [];
    const tri = (a, b, c, ua, ub, uc) => {
      const w = [a, b, c].map((p) => v.set(...p).applyMatrix4(M).y);
      const low = (w[0] + w[1] + w[2]) / 3 < WL + 0.08;
      (low ? below : above).push(...a, ...b, ...c); (low ? uvB : uvA).push(...ua, ...ub, ...uc);
    };
    for (let i = 0; i < N; i++) for (let k = 0; k < K; k++) {
      if (stove(i, k)) continue;
      const a = P[i][k], b = P[i + 1][k], c = P[i + 1][k + 1], d = P[i][k + 1];
      const U = (kk) => kk * 0.5 * B / TEX_UNITS, V = (ii) => (ii / N) * L / TEX_UNITS;
      tri(a, b, c, [U(k), V(i)], [U(k), V(i + 1)], [U(k + 1), V(i + 1)]); tri(a, c, d, [U(k), V(i)], [U(k + 1), V(i + 1)], [U(k + 1), V(i)]);
    }
    { const row = P[N], cx = row[0][0], cy = (row[0][1] + row[K >> 1][1]) / 2;         // the transom: her flat stern, closed
      for (let k = 0; k < K; k++) tri(row[k], [cx, cy, 0], row[k + 1], [0, 0], [0.5, 0.5], [1, 0]); }
    for (const [pos, uvs, m] of [[above, uvA, tar], [below, uvB, weed]]) {
      if (!pos.length) continue;
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); geo.computeVertexNormals();
      ship.add(new THREE.Mesh(geo, m));
    }
    // the ribs in the hole, and the dark of the hold behind it
    for (let i = 11; i <= 14; i++) { const t = i / N, b = half(t); const rb = box(0.04, D * 0.62, 0.045, rib, X(t), gun(t) - D * 0.8, b * 0.86, ship); rb.rotation.x = -0.22; }
    box(0.3, D * 0.5, 0.04, dark, X(0.52), gun(0.52) - D * 0.74, half(0.52) * 0.55, ship);
    // the wale (a dark strake under the rail) and the rail, both sides
    for (const sz of [-1, 1]) for (let i = 1; i < N; i++) {
      const t0 = i / N, t1 = (i + 1) / N, x0 = X(t0), x1 = X(t1), z0 = sz * half(t0), z1 = sz * half(t1), y0 = gun(t0), y1 = gun(t1);
      if (sz > 0 && i >= 11 && i < 14) continue;                        // (the rail went with the side)
      const len = Math.hypot(x1 - x0, z1 - z0, y1 - y0), m = new THREE.Mesh(new THREE.BoxGeometry(len, 0.04, 0.035), rib);
      m.position.set((x0 + x1) / 2, (y0 + y1) / 2 + 0.03, (z0 + z1) / 2); m.rotation.set(0, -Math.atan2(z1 - z0, x1 - x0), Math.atan2(y1 - y0, Math.hypot(x1 - x0, z1 - z0))); ship.add(m);
      const w = m.clone(); w.position.y -= 0.14; w.position.z += sz * 0.01; ship.add(w);
    }
    // her deck, a little under the rail: whole fore and aft, broken through at the waist where the mainmast came down
    const deckY = (t) => gun(t) - 0.06;
    for (let i = 0; i < N; i++) {
      const t0 = i / N, t1 = (i + 1) / N; if (t0 >= 0.42 && t1 <= 0.55) continue;
      const x0 = X(t0), x1 = X(t1), b0 = half(t0) * 0.94, b1 = half(t1) * 0.94, y0 = deckY(t0), y1 = deckY(t1);
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute([x0, y0, -b0, x1, y1, -b1, x1, y1, b1, x0, y0, -b0, x1, y1, b1, x0, y0, b0], 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, x0 / TEX_UNITS, 0, x1 / TEX_UNITS, (2 * b1) / TEX_UNITS, x1 / TEX_UNITS, 0, x0 / TEX_UNITS, (2 * b1) / TEX_UNITS, x1 / TEX_UNITS, (2 * b0) / TEX_UNITS, x0 / TEX_UNITS], 2));
      geo.computeVertexNormals(); ship.add(new THREE.Mesh(geo, deckM));
    }
    { const t = 0.485; box(0.32, 0.02, half(t) * 1.6, dark, X(t), deckY(t) - 0.12, 0, ship);              // the dark below the broken deck
      for (const [dx, dz, ry] of [[-0.12, -0.14, 0.3], [0.1, 0.06, -0.5], [-0.02, 0.2, 0.9]]) { const p = box(0.2, 0.015, 0.045, deckM, X(t) + dx, deckY(t) - 0.03, dz, ship); p.rotation.set(0.3, ry, 0.2); } }   // (planks hanging into it)
    // the sterncastle, Livia's cabin under it: a raised house over the last fifth, its rail; the quarter gallery's windows
    // down her starboard side (to the camera) and the stern gallery across the transom, dark, faded gilt round them
    { const t0 = 0.79, x0 = X(t0), len = L * 0.21, y = deckY(0.9), b = half(0.9) * 0.9, H = 0.26;
      // (round 2: a dark lid on it read as a house's roof: its top is a deck, the same oak as hers, a rail round it)
      box(len, H, b * 2, tar, x0 + len / 2, y, 0, ship); box(len - 0.02, 0.02, b * 2 - 0.02, deckM, x0 + len / 2, y + H, 0, ship);
      for (const sz of [-1, 1]) box(len, 0.03, 0.03, rib, x0 + len / 2, y + H + 0.08, sz * (b + 0.015), ship);
      for (const sz of [-1, 1]) for (let k = 0; k < 5; k++) box(0.025, 0.08, 0.03, rib, x0 + 0.03 + k * 0.12, y + H + 0.03, sz * (b + 0.015), ship);   // its rail's stanchions
      for (let k = 0; k < 3; k++) { const wz = -b * 0.6 + k * b * 0.6; box(0.012, 0.1, 0.09, dark, L / 2 + 0.006, y + 0.08, wz, ship); box(0.014, 0.13, 0.12, gilt, L / 2 + 0.002, y + 0.065, wz, ship); }
      // (round 2: lost in the hull's shade: larger, in a gilt-framed band, the glass the sea's dark green)
      box(len * 0.92, 0.17, 0.016, gilt, x0 + len / 2, y + 0.04, b + 0.004, ship);
      for (let k = 0; k < 3; k++) box(0.11, 0.12, 0.014, glassD, x0 + 0.1 + k * 0.17, y + 0.065, b + 0.012, ship);
      box(len * 0.9, 0.03, 0.02, gilt, x0 + len / 2, y + H - 0.05, b + 0.01, ship); }                        // (a gilt moulding along her quarter)
    // the forecastle, low, and the stub of the bowsprit
    { const len = L * 0.13, y = deckY(0.07); box(len, 0.12, half(0.1) * 1.7, tar, X(0) + len / 2 + 0.07, y, 0, ship);
      const bs = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.034, 0.4, 6), spar); bs.rotation.z = Math.PI / 2 + 0.35; bs.position.set(X(0) - 0.12, gun(0) + 0.03, 0); ship.add(bs); }
    // the masts: fore and main broken off at stumps (a splintered top), the mizzen snapped and leaning outboard
    const stump = (t, h) => { const x = X(t), y = deckY(t);
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.048, h, 7), spar); m.position.set(x, y + h / 2, 0); ship.add(m);
      for (let k = 0; k < 5; k++) { const s = new THREE.Mesh(solidCone(0.016, 0.08 + r() * 0.06, 4), spar); s.position.set(x + Math.cos(k * 1.3) * 0.024, y + h + 0.03, Math.sin(k * 1.3) * 0.024); s.rotation.set((r() - 0.5) * 0.6, 0, (r() - 0.5) * 0.6); ship.add(s); } };
    stump(0.22, 0.24); stump(0.5, 0.42);
    { const x = X(0.74), y = deckY(0.74); stump(0.74, 0.18);
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.036, 0.7, 7), spar); m.position.set(x + 0.05, y + 0.18 + 0.28, 0.22); m.rotation.set(0.95, 0, -0.14); ship.add(m);
      for (const [a, b2] of [[[x + 0.05, y + 0.56, 0.48], [x + 0.26, deckY(0.85) + 0.02, -0.22]], [[x + 0.05, y + 0.56, 0.48], [x - 0.28, deckY(0.62) + 0.02, -0.26]]]) {   // a stay or two still on it
        const A = new THREE.Vector3(...a), Bv = new THREE.Vector3(...b2), len = A.distanceTo(Bv), l = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, len, 3), rope);
        l.position.copy(A).add(Bv).multiplyScalar(0.5); l.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), Bv.clone().sub(A).normalize()); ship.add(l); } }
    // the fallen mainmast, in the sea's frame: from its stump over her low side into the water to seaward, the yard across
    // it, the rag of its sail hung from the yard into the sea and afloat
    { const top = new THREE.Vector3(X(0.5), deckY(0.5) + 0.42, 0).applyMatrix4(M);
      const end = new THREE.Vector3(top.x + 1.0, -0.02, top.z + 0.28), len = top.distanceTo(end), dir = end.clone().sub(top).normalize();
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, len, 7), spar); m.position.copy(top).add(end).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir); g.add(m);
      const at = top.clone().lerp(end, 0.6), yard = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.0, 6), spar);
      yard.position.copy(at); yard.rotation.set(Math.PI / 2 - 0.12, 0, 0.25); g.add(yard);
      const sg = new THREE.PlaneGeometry(1.0, 0.7, 6, 3), sp = sg.attributes.position;
      for (let i = 0; i < sp.count; i++) { const y = sp.getY(i), x = sp.getX(i); sp.setZ(i, 0.06 * Math.sin(x * 7 + y * 4)); if (y < -0.2) sp.setY(i, y + (r() - 0.3) * 0.12); }
      sg.computeVertexNormals(); const sm = new THREE.Mesh(sg, sail); sm.position.set(at.x + 0.22, Math.max(WL + 0.05, at.y - 0.16), at.z + 0.05); sm.rotation.set(-1.25, Math.PI / 2 + 0.25, 0.05);   // (round 2: lying nearer the water, to seaward, so the camera sees its face) g.add(sm);
      for (let k = 0; k < 3; k++) { const f = box(0.18 + r() * 0.1, 0.008, 0.13, sail, at.x + 0.25 + r() * 0.15, WL - 0.002, at.z - 0.3 + k * 0.28, g); f.rotation.y = r() * 2; } }   // (its rags afloat)
    // the reef: black rocks from the beach out to her landward side, weed on their tops, a few awash, the bigger ones
    // nearer her; and the ladder down her landward side to them
    const reefRock = (x, z, rad, ht) => {
      const geo = faceted(new THREE.DodecahedronGeometry(rad, 0), r, rad * 0.3, (ny, y, q) => (ny > 0.55 ? tint(C3(q < 0.5 ? '#4a5636' : '#6a6656'), 0.85 + q * 0.25) : tint(C3('#34302c'), 0.8 + q * 0.3)));
      const m = new THREE.Mesh(geo, vmat()); m.scale.y = ht / rad; m.position.set(x, ht * 0.35, z); m.rotation.y = r() * 6; g.add(m); };
    for (let k = 0; k < 12; k++) { const t = k / 11, x = -0.95 + t * 0.55 + (r() - 0.5) * 0.06, z = (r() - 0.5) * 0.5; reefRock(x, z, 0.06 + r() * 0.05 + t * 0.03, 0.09 + r() * 0.06 + t * 0.08); }
    for (const [x, z, rad, ht] of [[-0.5, 0.75, 0.1, 0.2], [-0.46, -0.85, 0.11, 0.22], [-0.62, 1.15, 0.08, 0.14], [0.62, 1.25, 0.07, 0.12], [0.55, -1.3, 0.08, 0.13]]) reefRock(x, z, rad, ht);
    { const a = new THREE.Vector3(X(0.42), gun(0.42) + 0.02, -half(0.42)).applyMatrix4(M), b = new THREE.Vector3(a.x - 0.18, 0.14, a.z);
      const len = a.distanceTo(b), dir = b.clone().sub(a).normalize(), side = new THREE.Vector3(0, 0, 1);
      for (const s of [-1, 1]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, len, 3), rope); l.position.copy(a).add(b).multiplyScalar(0.5).addScaledVector(side, s * 0.05); l.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir); g.add(l); }
      for (let k = 1; k < 7; k++) { const p = a.clone().lerp(b, k / 7); box(0.016, 0.014, 0.11, S.m.wood, p.x, p.y - 0.007, p.z, g); } }
  },
});
// ── the Grace herself, the Tidemark's region boss's set piece (GDD v1.157; docs/art-critic-pass-tidemark.md): Aurelle's
// flagship as she comes in at the top of the hour, standing off the wreckers' beach in Gullwick's bay. Stood by
// convert.js (GRACE_SHIP) and shown by world.js only while her window is open (hybrid.js: the window's clock). The wreck's
// lines whole: her hull upright, black with the sea, weed hanging from her wale; three masts standing, the courses set
// and gone to rags, grey-green; her sterncastle's gallery lit the drowned's pale sea-green and her stern-lantern on its
// bracket over the transom lit the same; a long pennant. Hove to, her side to the beach (+z: the camera's), her bow east.
Object.assign(TYPES, {
  graceship(S, g, r) {
    const L = 2.2, B = 0.3, D = 0.5;
    const hullM = mat(tex('planks', '#3a3430', 95)), weedM = mat(null, '#2a3a2a'), deckM = mat(tex('planks', '#6a6050', 96)), rib = mat(null, '#2a221c');
    const spar = mat(null, '#4a4034'), gilt = mat(null, '#8a7a4a'), ghost = new THREE.MeshBasicMaterial({ color: '#8ee8cc' }), rope = mat(null, '#5a4e3a');
    const rag = new THREE.MeshStandardMaterial({ color: '#8a9488', roughness: 1, side: THREE.DoubleSide, transparent: true, opacity: 0.92 });
    hullM.side = THREE.DoubleSide;
    const half = (t) => B * Math.sqrt(Math.max(0, 1 - ((t - 0.58) / 0.6) ** 2)) * (t < 0.06 ? t / 0.06 : 1);
    const gun = (t) => D + 0.1 * (1 - t / 0.3) ** 2 * (t < 0.3 ? 1 : 0) + 0.16 * Math.max(0, (t - 0.72) / 0.28) ** 1.5;
    const X = (t) => L / 2 - L * t;                                 // (her bow east, +x: t 0 at the bow)
    const ship = new THREE.Group(); ship.rotation.z = 0.03; ship.position.y = -0.12; g.add(ship);   // (sitting down in the water, a little by the head)
    const N = 22, K = 12, pos = [], uv = [];
    const pt = (i, k) => { const t = i / N, b = half(t), s = -1 + (2 * k) / K; return [X(t), gun(t) - D * (1 - Math.abs(s) ** 2.6), b * s]; };
    for (let i = 0; i < N; i++) for (let k = 0; k < K; k++) { const a = pt(i, k), b = pt(i + 1, k), c = pt(i + 1, k + 1), d = pt(i, k + 1); pos.push(...a, ...b, ...c, ...a, ...c, ...d);
      const U = (q) => q * 0.5 * B / TEX_UNITS, V = (q) => (q / N) * L / TEX_UNITS; uv.push(U(k), V(i), U(k), V(i + 1), U(k + 1), V(i + 1), U(k), V(i), U(k + 1), V(i + 1), U(k + 1), V(i)); }
    for (let k = 0; k < K; k++) { const a = pt(N, k), c = pt(N, k + 1), m = [X(1), (pt(N, 0)[1] + pt(N, K >> 1)[1]) / 2, 0]; pos.push(...a, ...m, ...c); uv.push(0, 0, 0.5, 0.5, 1, 0); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.computeVertexNormals();
    ship.add(new THREE.Mesh(geo, hullM));
    // the deck, the wale and the weed off it
    for (let i = 0; i < N; i++) { const t0 = i / N, t1 = (i + 1) / N, len = Math.abs(X(t1) - X(t0)), b = (half(t0) + half(t1)) / 2;
      box(len + 0.004, 0.012, b * 1.86, deckM, (X(t0) + X(t1)) / 2, (gun(t0) + gun(t1)) / 2 - 0.06, 0, ship);
      for (const sz of [-1, 1]) { box(len + 0.004, 0.035, 0.03, rib, (X(t0) + X(t1)) / 2, (gun(t0) + gun(t1)) / 2 - 0.15, sz * b, ship); if (i % 2 === 0 && r() < 0.8) box(0.02, 0.08 + r() * 0.12, 0.01, weedM, (X(t0) + X(t1)) / 2, (gun(t0) + gun(t1)) / 2 - 0.3 - r() * 0.05, sz * (b + 0.012), ship); } }
    // the sterncastle and the forecastle, the gallery lit sea-green
    { const len = L * 0.2, x0 = X(1) + len / 2, y = gun(0.9) - 0.06, b = half(0.9) * 0.92;
      box(len, 0.24, b * 2, hullM, x0, y, 0, ship); box(len + 0.04, 0.03, b * 2 + 0.04, rib, x0, y + 0.24, 0, ship);
      box(len * 0.92, 0.16, 0.014, gilt, x0, y + 0.04, b + 0.004, ship);
      for (let k = 0; k < 3; k++) box(0.1, 0.11, 0.014, ghost, X(1) + 0.08 + k * 0.15, y + 0.065, b + 0.012, ship);
      for (let k = 0; k < 3; k++) box(0.014, 0.1, 0.08, ghost, X(1) - 0.006, y + 0.07, -b * 0.6 + k * b * 0.6, ship);
      // the stern-lantern: a great lantern on a bracket over the transom, lit
      box(0.12, 0.02, 0.02, rib, X(1) - 0.06, y + 0.32, 0, ship);
      const lan = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.1, 8), ghost); lan.position.set(X(1) - 0.12, y + 0.29, 0); ship.add(lan);
      box(0.08, 0.02, 0.08, gilt, X(1) - 0.12, y + 0.34, 0, ship); }
    { const len = L * 0.12; box(len, 0.12, half(0.1) * 1.7, hullM, X(0) - len / 2 - 0.08, gun(0.08) - 0.06, 0, ship);
      const bs = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.03, 0.55, 6), spar); bs.rotation.z = -(Math.PI / 2 - 0.35); bs.position.set(X(0) + 0.2, gun(0) + 0.08, 0); ship.add(bs); }
    // the masts, the yards and the courses set and torn, the shrouds
    for (const [t, h, yw] of [[0.24, 1.2, 0.5], [0.5, 1.5, 0.64], [0.76, 0.95, 0.4]]) {
      const x = X(t), y = gun(t) - 0.06;
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.034, h, 7), spar); m.position.set(x, y + h / 2, 0); ship.add(m);
      for (const [fy, fw] of [[0.42, 1], [0.78, 0.72]]) {
        const yy = y + h * fy, yard = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, yw * fw, 6), spar); yard.rotation.x = Math.PI / 2; yard.position.set(x + 0.01, yy, 0); ship.add(yard);
        // a course: a sheet bellied a little to leeward, its foot torn to tongues, a hole or two
        const sh = h * (fy === 0.42 ? 0.34 : 0.26), sg = new THREE.PlaneGeometry(yw * fw * 0.92, sh, 6, 4), sp = sg.attributes.position;
        for (let i = 0; i < sp.count; i++) { const py = sp.getY(i), pz = sp.getX(i); sp.setZ(i, 0.05 * (1 - (2 * pz / (yw * fw)) ** 2) * (0.5 - py / sh)); if (py < -sh * 0.3) sp.setY(i, py + (r() - 0.2) * sh * 0.35); }
        sg.computeVertexNormals(); const s = new THREE.Mesh(sg, rag); s.rotation.y = Math.PI / 2; s.position.set(x + 0.02, yy - sh / 2, 0); ship.add(s);
      }
      for (const sz of [-1, 1]) { const A = new THREE.Vector3(x, y + h * 0.85, 0), Bv = new THREE.Vector3(x - 0.04, gun(t) - 0.04, sz * half(t)), l = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, A.distanceTo(Bv), 3), rope);
        l.position.copy(A).add(Bv).multiplyScalar(0.5); l.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), Bv.clone().sub(A).normalize()); ship.add(l); }
    }
    // the pennant off the main truck, long, streaming to leeward
    { const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, -0.05, 0, -0.5, -0.03, 0.06], 3)); pg.computeVertexNormals();
      const pen = new THREE.Mesh(pg, new THREE.MeshStandardMaterial({ color: '#5a6a62', side: THREE.DoubleSide })); pen.position.set(X(0.5), gun(0.5) - 0.06 + 1.5, 0); pen.rotation.y = 0.3; ship.add(pen); }
  },
});
// ── the wreckers' beach (camps.js tide_wreckers; docs/art-critic-pass-tidemark.md): the wreck they're stripping, in the
// shallows just off the camp's sand, where nobody walks (presentation only, no footprint). A merchantman's broken
// quarter on its side at the waterline, her ribs standing bare where the planking's already been taken, a few planks
// left on them; a broken spar across the shallows with its rope, the mast's stump; the planks they've had off her
// floated in a raft at her side, a cask. All in the water (the sand is the fight's). Low: nothing over a man.
Object.assign(TYPES, {
  wreckage(S, g, r) {
    const hullM = mat(tex('planks', '#5a4a3a', 97)), rib = mat(null, '#3e3024'), spar = mat(null, '#6a5a44'), rope = mat(null, '#8a7650'), weed = mat(null, '#2e4a34');
    hullM.side = THREE.DoubleSide;
    // (round 1: a quarter of hull laid flat read as a broken jetty, its ribs as pilings) her skeleton in the shallows, as a
    // stripped wreck reads from anywhere: the keel along the waterline, her ribs rising from it either side in pairs like
    // a ribcage, the forward ones broken short; her stem post standing at the bow; the planking still on her after third,
    // where they've not got to it yet
    const L = 1.0, Rr = 0.2, kx = (t) => -L / 2 + L * t, ribs = 9;
    box(L + 0.06, 0.04, 0.05, rib, 0, WL - 0.01, 0, g);                                            // the keel
    for (let k = 0; k < ribs; k++) {
      const t = (k + 0.5) / ribs, x = kx(t), w = Rr * Math.sin(Math.PI * (0.15 + 0.85 * t)) + 0.03, broken = t < 0.35 ? 0.45 + r() * 0.3 : 1;
      for (const sz of [-1, 1]) {
        // a frame: a floor timber out from the keel, then the futtock rising and leaning out (round 2: tori lay flat)
        const h = (0.26 + 0.06 * Math.sin(Math.PI * t)) * (sz < 0 ? broken : Math.min(1, broken + 0.2)), lean = 0.32;
        box(0.035, 0.03, w, rib, x, WL - 0.005, sz * w / 2, g);
        const fut = box(0.035, h, 0.035, rib, x, 0, 0, g); fut.position.set(x, WL + Math.cos(lean) * h / 2, sz * (w + Math.sin(lean) * h / 2)); fut.rotation.x = sz * lean;
      }
    }
    // the stem post at her bow, rising and raking forward; the sternpost, shorter
    const stem = box(0.045, 0.42, 0.045, rib, 0, 0, 0, g); stem.position.set(kx(0) - 0.06, WL + 0.19, 0); stem.rotation.z = 0.35;
    box(0.04, 0.24, 0.04, rib, kx(1) + 0.03, WL, 0, g);
    // her planking still on the after third, both sides, a strake or two hanging loose
    for (const sz of [-1, 1]) for (let q = 0; q < 4; q++) {
      const y = WL + 0.03 + q * 0.05, w = Rr * (0.85 - q * 0.1) * 0.95 + 0.04;
      const pl = box(L * 0.34, 0.045, 0.014, hullM, kx(0.8), y, sz * (w + 0.02), g); pl.rotation.x = sz * 0.25;
    }
    const loose = box(0.3, 0.04, 0.014, hullM, kx(0.58), WL + 0.06, -0.2, g); loose.rotation.set(0.3, 0.2, -0.5);
    for (let k = 0; k < 6; k++) box(0.02, 0.05 + r() * 0.05, 0.012, weed, kx(0.3 + r() * 0.6), WL + 0.02, (r() - 0.5) * 0.4, g);
    // the broken spar across the shallows, the stump of her mast, rope off it
    const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.024, 0.8, 6), spar); sp.rotation.set(Math.PI / 2 - 0.08, 0.9, 0); sp.position.set(-0.05, 0.08, -0.28); g.add(sp);
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.26, 6), spar); st.rotation.z = 0.5; st.position.set(0.28, 0.12, 0.12); g.add(st);
    const rp = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.008, 4, 10), rope); rp.rotation.x = Math.PI / 2; rp.position.set(-0.3, 0.09, -0.2); g.add(rp);
    // the planks they've had off her, floated in a raft at her side to be hauled up, and a cask (in the water: the beach
    // is the fight's)
    for (let k = 0; k < 4; k++) { const p = box(0.36, 0.016, 0.05, mat(tex('planks', '#7a6a54', 98)), -0.1 + (r() - 0.5) * 0.02, 0.085, 0.36 + k * 0.055, g); p.rotation.y = 0.15 + (r() - 0.5) * 0.1; }
    const cask = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.1, 8), mat(null, '#5a4430')); cask.rotation.z = Math.PI / 2; cask.position.set(0.18, 0.1, 0.42); g.add(cask);
    for (let k = 0; k < 3; k++) { const pl = box(0.3, 0.012, 0.045, hullM, -0.2 + r() * 0.3, 0.075, -0.45 + r() * 0.15, g); pl.rotation.y = r() * 3; }   // (loose planks adrift)
  },
});
// ── the Tidemark's two boats waiting at their jetties (the owner, 2026-11-26: "the overland entrance to the dungeon just
// stops at a dead end.. should there be a waiting ferry or something else obvious?"). Stood by convert.js (BOATS) off the
// end of Gullwick's ferry jetty (the Drowned Mole's way in) and the Gull Isles' landing jetty, in the sea: presentation
// only, no footprint. Each is a boat moored alongside the jetty's end, its painter made fast to a post on the jetty's
// edge, a lantern on a pole over the post (lit by night: the way in reads at dusk), the oars shipped. Her boatman is a
// cast figure stood in her stern by hybrid.js (npc_ferryman, npc_fleet_boatman), not part of this piece. The boat runs
// along local x (bow +x), the jetty on her +z side; model y 0 is the sea floor and WL the water (as the Grace's).
// `look`: Gullwick's ferry, tarred black-brown with a cream strake and red-brown thwarts; the Gull Fleet's boat sea-grey
// with the fleet's yellow along her sheer and a yellow pennant on a staff at her stern.
function skiff(g, r, look) {
  const L = 0.56, B = 0.17, D = 0.12, F = WL + 0.035;              // length, half-beam, depth, her floor
  const hullM = mat(tex('planks', look.hull, 71)), strakeM = mat(null, look.strake), thwartM = mat(null, look.thwart), oak = mat(null, '#5a4430');
  hullM.side = THREE.DoubleSide;
  const half = (t) => B * Math.pow(Math.sin(Math.PI * Math.min(1, 0.08 + t * 0.92)), 0.55), top = (t) => F + D + 0.035 * (t > 0.7 ? ((t - 0.7) / 0.3) ** 2 : 0) + 0.01 * (t < 0.2 ? ((0.2 - t) / 0.2) ** 2 : 0);
  const N = 14, K = 8, P = [];
  for (let i = 0; i <= N; i++) { const t = i / N, x = -L / 2 + L * t, b = half(t), y = top(t); const row = []; for (let k = 0; k <= K; k++) { const s = -1 + (2 * k) / K; row.push([x, y - (D + 0.03) * (1 - Math.abs(s) ** 2.2), b * s]); } P.push(row); }
  const pos = [], uv = [];
  for (let i = 0; i < N; i++) for (let k = 0; k < K; k++) { const a = P[i][k], b = P[i + 1][k], c = P[i + 1][k + 1], d = P[i][k + 1]; pos.push(...a, ...b, ...c, ...a, ...c, ...d); const U = (q) => q * 0.06 / TEX_UNITS, V = (q) => q * L / N / TEX_UNITS; uv.push(U(k), V(i), U(k), V(i + 1), U(k + 1), V(i + 1), U(k), V(i), U(k + 1), V(i + 1), U(k + 1), V(i)); }
  { const row = P[0], cx = row[0][0], cy = (row[0][1] + row[K >> 1][1]) / 2; for (let k = 0; k < K; k++) { pos.push(...row[k], cx, cy, 0, ...row[k + 1]); uv.push(0, 0, 0.5, 0.5, 1, 0); } }   // (her transom, aft)
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.computeVertexNormals();
  g.add(new THREE.Mesh(geo, hullM));
  // her sheer strake in her colour, the gunwale over it, both sides
  for (const sz of [-1, 1]) for (let i = 0; i < N; i++) {
    const t0 = i / N, t1 = (i + 1) / N, x0 = -L / 2 + L * t0, x1 = -L / 2 + L * t1, z0 = sz * half(t0), z1 = sz * half(t1), y0 = top(t0), y1 = top(t1), len = Math.hypot(x1 - x0, z1 - z0, y1 - y0);
    const m = new THREE.Mesh(new THREE.BoxGeometry(len, 0.026, 0.012), strakeM); m.position.set((x0 + x1) / 2, (y0 + y1) / 2 - 0.022, (z0 + z1) / 2 + sz * 0.004); m.rotation.set(0, -Math.atan2(z1 - z0, x1 - x0), Math.atan2(y1 - y0, Math.hypot(x1 - x0, z1 - z0))); g.add(m);
    const w = new THREE.Mesh(new THREE.BoxGeometry(len, 0.014, 0.02), oak); w.position.set((x0 + x1) / 2, (y0 + y1) / 2 + 0.004, (z0 + z1) / 2); w.rotation.copy(m.rotation); g.add(w);
  }
  box(L * 0.8, 0.008, B * 1.3, mat(tex('planks', '#7a6a54', 72)), -0.01, F - 0.004, 0, g);              // her floorboards
  for (const x of [-0.12, 0.08]) box(0.045, 0.014, half((x + L / 2) / L) * 1.9, thwartM, x, F + 0.07, 0, g);   // the thwarts
  // the oars shipped along her thwarts, blades forward
  for (const sz of [-1, 1]) { box(0.44, 0.012, 0.012, oak, 0.02, F + 0.09, sz * 0.05, g); box(0.1, 0.006, 0.035, look.blade ? mat(null, look.blade) : oak, 0.22, F + 0.09, sz * 0.05, g); }
  const coil = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.009, 4, 10), mat(null, '#8a7650')); coil.rotation.x = Math.PI / 2; coil.position.set(0.18, F + 0.01, -0.03); g.add(coil);
  // the post on the jetty's edge beside her bow (+z), its foot on the sea floor, a ring of rope round its head; the
  // painter from her stem to it; over it a lantern on a pole with an arm, hung out over her
  const px = 0.14, pz = B + 0.07, post = mat(null, '#4a3a2c'), iron = mat(null, '#2e2c2a');
  box(0.05, 0.36, 0.05, post, px, 0, pz, g);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.012, 4, 10), mat(null, '#8a7650')); ring.rotation.x = Math.PI / 2; ring.position.set(px, 0.33, pz); g.add(ring);
  { const A = new THREE.Vector3(L / 2 - 0.01, top(1) - 0.01, 0), Bv = new THREE.Vector3(px, 0.32, pz - 0.02), l = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, A.distanceTo(Bv), 3), mat(null, '#8a7650'));
    l.position.copy(A).add(Bv).multiplyScalar(0.5); l.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), Bv.clone().sub(A).normalize()); g.add(l); }
  const lx = -0.16, lz = B + 0.08;
  box(0.035, 0.74, 0.035, post, lx, 0, lz, g); box(0.16, 0.025, 0.025, post, lx, 0.72, lz - 0.06, g).rotation.y = Math.PI / 2;
  box(0.006, 0.05, 0.006, iron, lx, 0.67, lz - 0.13, g);
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.07, 0.055), mat(null, '#e0a050')); lamp.userData.glow = true; lamp.position.set(lx, 0.63, lz - 0.13); g.add(lamp);
  box(0.075, 0.015, 0.075, iron, lx, 0.665, lz - 0.13, g); box(0.07, 0.012, 0.07, iron, lx, 0.59, lz - 0.13, g);
  if (look.pennant) {                                              // the Gull Fleet's: a staff at her stern, the yellow pennant off it
    box(0.014, 0.42, 0.014, oak, -L / 2 + 0.02, top(0), 0, g);
    const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, -0.09, 0, -0.2, -0.05, 0.02], 3)); pg.computeVertexNormals();
    const pm = new THREE.MeshStandardMaterial({ color: look.pennant, side: THREE.DoubleSide }), pen = new THREE.Mesh(pg, pm); pen.position.set(-L / 2 + 0.02, top(0) + 0.41, 0); pen.rotation.y = 0.5; g.add(pen);
  }
}
Object.assign(TYPES, {
  // Gullwick's ferry, at the end of the ferry jetty, her bow south toward the Drowned Mole, the jetty to her west
  ferryboat(S, g, r) { const q = new THREE.Group(); q.rotation.y = -Math.PI / 2; g.add(q); skiff(q, r, { hull: '#3e3228', strake: '#d8cca8', thwart: '#7a3a2a' }); },
  // a Gull Fleet boat at the Gull Isles' landing, the jetty to her south
  fleetboat(S, g, r) { skiff(g, r, { hull: '#5a6066', strake: '#d0a830', thwart: '#3a3e44', blade: '#d0a830', pennant: '#d8b030' }); },
});
// ── Rookstead's own (v1.167, world doc §3.8; docs/greenwood-plan.md §2): no wall, a ring of standing stones round the
// steading, the great oak where another town has its well, the moot-stone under it ─────────────────────────────────
// grey stone, its lichen (sulphur-yellow and grey-green crusts on the weather sides and the tops), moss low down
const MEN = { base: C3('#706e6a'), dark: C3('#575653'), light: C3('#8a8882'), lichen: C3('#8e8c58'), crust: C3('#a2a092'), moss: C3('#4a5530') };
/** a footprint wider than what's drawn (the bake measures it, nothing draws it: unseen, `bakeOnly`), for a piece the sim walls
 * inside its footprint (an ellipse, a rect pulled in) that must still wall all of it and a body's width round it */
function footing(g, w, d) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.01, d), mat(null, '#000000')); m.visible = false; m.userData.bakeOnly = true; m.position.y = 0.005; g.add(m); return m; }
/** a rough slab of stone: a box of 2 × n × 2 facets, tapered toward the top, its faces jittered and coloured by lean and height */
function roughStone(r, w, h, d, taper = 0.7, rows = 4, jit = 0.05) {
  const geo = new THREE.BoxGeometry(w, h, d, 2, rows, 2), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const t = Math.min(1, Math.max(0, (p.getY(i) + h / 2) / h)), c = Math.abs(p.getX(i)) > w / 2 - 1e-4 && Math.abs(p.getZ(i)) > d / 2 - 1e-4 ? 0.74 : 1, k = c * (1 - (1 - taper) * Math.pow(t, 1.8)); p.setXYZ(i, p.getX(i) * k, p.getY(i) - (t > 0.99 ? h * 0.08 * (Math.abs(p.getX(i)) / (w / 2)) : 0), p.getZ(i) * k); }   // (the corners cut, a stone not a box; the shoulders rounded: the top's edge down)
  const out = faceted(geo, r, jit, (ny, y, q) => {
    const t = (y + h / 2) / h;
    if (t < 0.12 && ny < 0.5) return tint(MEN.moss, 0.85 + q * 0.25);                        // moss at the foot
    if (ny > 0.55) return tint(q < 0.3 ? MEN.lichen : MEN.crust, 0.9 + q * 0.15);               // the top: lichen
    if (q > 0.93) return tint(MEN.lichen, 0.85 + q * 0.15);                                    // a crust here and there
    if (q < 0.1) return tint(MEN.crust, 0.9);
    return tint(ny < -0.2 ? MEN.dark : q > 0.5 ? MEN.light : MEN.base, 0.9 + q * 0.12);
  });
  out.translate(0, h / 2, 0); return out;
}
Object.assign(TYPES, {
  // a standing stone of the ring: a rough slab a man and a half tall, leaning a little, packing stones at its foot (dress:
  // the footprint is the stone's own). Seed 2: a gate stone, two men tall and broader, the clans' ochre ring on its face
  menhir(S, g, r, seed = 1) {
    const gate = seed === 2, h = gate ? 1.12 : 0.8 + r() * 0.06, w = gate ? 0.36 : 0.3, d = gate ? 0.22 : 0.18;
    const st = new THREE.Mesh(roughStone(r, w, h, d, gate ? 0.62 : 0.5, gate ? 4 : 3, gate ? 0.055 : 0.05), vmat());
    // (square to the grid and barely leaning, its packing stones gone, and its footprint a footing round it: the sim walls a
    // stone 'round', an ellipse 85 % of its footprint, and a stone turned or leaning, or its footprint its own box, stood
    // past that wall; the pathing audit, docs/pathing-audit.md: Rookstead's ring walked through 211 tiles)
    st.rotation.set((r() - 0.5) * 0.04, 0, (r() - 0.5) * 0.05); g.add(st);
    footing(g, w * 2, d * 2.4);   // (its half-width, the jitter's reach and a body's width inside the sim's ellipse)
    if (gate) {                                                                                       // the ochre ring, daubed on the camera's face
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.015, 4, 12), flat('#b07a2a')); ring.position.set(0, h * 0.58, d * 0.5 * 0.86 + 0.012); ring.rotation.x = -0.02; st.add(ring);
      const dot = box(0.034, 0.034, 0.01, flat('#b07a2a'), 0, h * 0.58 - 0.015, d * 0.5 * 0.86 + 0.012); st.add(dot);
    }
  },
  // the moot-stone: a flat-topped rock at a seat's height, its top worn smooth (the chapters are given across it), two low
  // stones beside it to sit on (dress)
  mootstone(S, g, r) {
    const top = new THREE.Mesh(faceted(new THREE.CylinderGeometry(0.17, 0.2, 0.14, 9, 1), r, 0.03, (ny, y, q) => (ny > 0.8 ? tint(MEN.light, 1.02 + q * 0.06) : ny < -0.5 ? MEN.dark : tint(q < 0.3 ? MEN.moss : MEN.base, 0.9 + q * 0.15))), vmat());
    top.scale.set(1.25, 1, 0.9); top.position.y = 0.07; g.add(top);
    for (const [x, z, s] of [[-0.3, 0.06, 0.06], [0.08, 0.27, 0.055]]) { const k = dress(rockMesh(r, s, 0.6)); k.position.x = x; k.position.z = z; g.add(k); }   // (below a man's knee: walked past)
    footing(g, 0.78, 0.6);   // (the sim walls a piece 'rect' 12 % in from each side: the rock's edge inside that)
  },
  // Rookstead's great oak, where another town has its well: the biggest thing in the steading, older than the empire. A
  // trunk as broad as a door, its roots flaring into the ground, five great limbs spreading low and wide, the crown a
  // broad dome high over the square. Only the trunk is its footprint (the sim walls it 'round'); its roots, limbs and
  // crown are dress, so the square's walks go on under it.
  greatoak(S, g, r) {
    const bark = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true }), limbBark = flat('#3e3329'), BK = C3('#3e3329'), BL = C3('#4f4336'), BM = C3('#44502c');
    const barkCol = (ny, y, q) => (y < 0.06 && q < 0.5 ? tint(BM, 0.9 + q * 0.2) : tint(q < 0.55 ? BK : BL, 0.86 + q * 0.2));
    const trunkGeo = faceted(new THREE.CylinderGeometry(0.13, 0.16, 0.7, 11, 3), r, 0.035, barkCol); trunkGeo.translate(0, 0.35, 0);
    g.add(new THREE.Mesh(trunkGeo, bark));
    footing(g, 0.44, 0.44);   // (the trunk world.js draws, its flare at a man's knee and a body's width, inside the sim's 'round' wall)
    // the roots: buttresses flaring out over the ground
    for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.28 + r() * 0.5, L = 0.2 + r() * 0.12;
      const rt = new THREE.Mesh(faceted(new THREE.ConeGeometry(0.06, L, 5, 1), r, 0.02, barkCol), bark); rt.position.set(Math.cos(a) * (0.12 + L * 0.35), 0.03, Math.sin(a) * (0.12 + L * 0.35));
      rt.rotation.set(0, 0, 0); rt.lookAt(rt.position.x * 3, -0.05, rt.position.z * 3); rt.rotateX(Math.PI / 2); g.add(dress(rt)); }
    // the limbs: from the trunk's head, out and up; each a thick then a thinner run, and the crown's lobes along them
    const LEAF = ['#33452a', '#3b4e2e', '#445633'], crown = new THREE.Group(); g.add(crown);
    const lobe = (x, y, z, s) => { const b = new THREE.Mesh(foliage(new THREE.IcosahedronGeometry(s, 1), r, s * 0.22, LEAF[(r() * 3) | 0], 1.4, 0.5), foliageMat); b.position.set(x, y, z); b.scale.y = 0.72; b.userData.leaf = CROWN_LEAF; crown.add(overhang(b)); };
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * 6.28 + r() * 0.6, R1 = 0.3 + r() * 0.08, y1 = 0.95 + r() * 0.12, R2 = 0.58 + r() * 0.1, y2 = 1.24 + r() * 0.14;
      const p1 = [Math.cos(a) * R1, y1, Math.sin(a) * R1], a2 = a + (r() - 0.5) * 0.5, p2 = [Math.cos(a2) * R2, y2, Math.sin(a2) * R2];
      overhang(limb(g, limbBark, Math.cos(a) * 0.05, 0.64, Math.sin(a) * 0.05, ...p1, 0.075, 0.05));
      overhang(limb(g, limbBark, ...p1, ...p2, 0.05, 0.022));
      lobe(p2[0], p2[1] + 0.1, p2[2], 0.28 + r() * 0.05); lobe((p1[0] + p2[0]) / 2, y2 + 0.2, (p1[2] + p2[2]) / 2, 0.3 + r() * 0.05);
    }
    overhang(limb(g, limbBark, 0, 0.66, 0, (r() - 0.5) * 0.1, 1.2, (r() - 0.5) * 0.1, 0.07, 0.035));     // the leader, up into the crown's middle
    lobe(0, 1.6, 0, 0.46); for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.28 + 0.4 + r() * 0.4, d = 0.36 + r() * 0.08; lobe(Math.cos(a) * d, 1.5 + r() * 0.12, Math.sin(a) * d, 0.32 + r() * 0.05); }
  },
  // ── the empire's own in the Greenwood (docs/greenwood-plan.md §4b, §4c) ─────────────────────────────────────────────
  // Hollin Ford Barn (G3b; the owner, 2026-11-29: "there is no barn building on the overland"): the empire's tithe barn,
  // longer and higher than any house in the wood, read from the road. Dark oak weatherboarding on a tall footing of the
  // empire's stone (the floor-2 barn's inside, `granary`, from without), an oak post at every bay; a steep roof of stone
  // slates gone green with moss (the empire's, not the clans' turf); a wagon porch (a midstrey) off its long south side and
  // the great doors in its east gable end, both shut: a heavy bar across the great doors in iron staples, the clans' seal on
  // it (their ochre ring and green band, a wax seal hung off the bar), a stag's antlers over them. Long along x
  tithebarn(S, g, r) {
    const L = 2.3, D = 0.86, H = 0.66, FT = 0.16, rise = 0.7;
    const boards = mat(tex('weather', '#5e4a38', 61)), post = mat(null, '#36291e'), stoneM = mat(tex('ashlar', '#77736a', 63)), stoneDk = mat(null, '#4a4740');
    const slates = mat(tex('slate', '#5c5e4c', 65)), moss = mat(tex('thatch', '#3e4c2a', 67)), iron = mat(null, '#2c2a2a');
    box(L + 0.05, FT, D + 0.05, stoneM, 0, 0, 0, g); box(L + 0.09, 0.03, D + 0.09, stoneDk, 0, FT - 0.03, 0, g);   // the footing, its weathered top course
    box(L, H - FT, D, boards, 0, FT, 0, g);
    // the posts at every bay (each a bay's width, 0.38) and the corner posts, on the long faces and the gable ends
    for (let k = 0, n = Math.round(L / 0.38); k <= n; k++) for (const sz of [-1, 1]) box(0.045, H - FT, 0.03, post, -L / 2 + (L * k) / n, FT, sz * (D / 2 + 0.012), g);
    for (const sx of [-1, 1]) for (const u of [-D / 2, 0, D / 2]) { if (sx > 0 && u === 0) continue; box(0.03, H - FT, 0.045, post, sx * (L / 2 + 0.012), FT, u, g); }
    for (const sz of [-1, 1]) box(L + 0.03, 0.04, 0.035, post, 0, H - 0.04, sz * (D / 2 + 0.014), g);              // the wall plate
    // the roof: steep, the slates over the gable ends' boards; a dark ridge, moss in the slates (patches over the lower courses)
    const rf = new THREE.Group(); g.add(rf);
    gable(rf, L, D, H, rise, slates, boards, 0.07, 0.05);
    { const rr = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, L + 0.14, 6), stoneDk); rr.rotation.z = Math.PI / 2; rr.position.y = H + rise * (D / 2) / (D / 2 + 0.07) + 0.01; rf.add(rr); }
    const slope = Math.atan2(rise, D / 2 + 0.07);
    for (let k = 0; k < 22; k++) {                                                                                 // moss along the slates' courses, thickest low down
      const u = -L / 2 + 0.12 + r() * (L - 0.24), t = 0.35 + Math.sqrt(r()) * 0.62, sz2 = r() < 0.6 ? 1 : -1, w = 0.14 + r() * 0.42;
      const pm = box(w, 0.01, 0.03 + r() * 0.05, moss, u, 0, 0, rf); pm.rotation.x = sz2 * slope; pm.position.set(u, H + rise * (1 - t) + 0.01, sz2 * (D / 2 + 0.07) * t);
    }
    // the gable ends' boards up into the peak, vertical there; a little owl hole under each ridge
    for (const sx of [-1, 1]) { const oh = box(0.05, 0.05, 0.01, mat(null, '#0e0b09'), sx * (L / 2 + 0.006), H + rise * 0.6, 0, g); oh.rotation.y = Math.PI / 2; }
    // the great doors in the east gable end (+x): two leaves, ledged, iron strap hinges; the bar across in its staples
    const DW = 0.5, DH = 0.6, gx = L / 2 + 0.016, doorM = mat(tex('planks', '#6a5038', 69));
    box(0.03, DH + 0.06, DW + 0.08, post, gx - 0.004, 0, 0, g);                                                    // the frame
    for (const sd of [-1, 1]) {
      box(0.022, DH, DW / 2 - 0.006, doorM, gx + 0.006, 0, sd * (DW / 4 + 0.003), g);
      for (const y of [0.1, DH / 2, DH - 0.1]) box(0.03, 0.025, DW / 2 - 0.03, post, gx + 0.012, y - 0.0125, sd * (DW / 4 + 0.003), g);   // the ledges
      for (const y of [0.14, DH - 0.14]) box(0.034, 0.018, DW * 0.3, iron, gx + 0.016, y, sd * (DW / 2 - DW * 0.15), g);            // the strap hinges
    }
    box(0.04, 0.05, DW + 0.22, mat(null, '#3a2a1c'), gx + 0.04, DH * 0.48, 0, g);                                   // the clans' bar
    for (const sd of [-1, 1]) box(0.05, 0.08, 0.025, iron, gx + 0.03, DH * 0.48 - 0.015, sd * (DW / 2 + 0.06), g);   // its staples
    // the clans' seal on the bar: their ochre ring and the green band under it, a red wax seal hung off the bar on a cord
    { const ring = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.016, 5, 14), flat('#b07a2a')); ring.rotation.y = Math.PI / 2; ring.position.set(gx + 0.03, DH * 0.48 + 0.16, 0); g.add(ring);
      box(0.012, 0.03, DW * 0.9, flat('#3c5a2c'), gx + 0.03, DH * 0.48 + 0.04, 0, g);
      box(0.01, 0.08, 0.008, flat('#5a4630'), gx + 0.064, DH * 0.48 - 0.08, 0.02, g);
      const wax = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.012, 10), flat('#7a1e16')); wax.rotation.z = Math.PI / 2; wax.position.set(gx + 0.066, DH * 0.48 - 0.13, 0.02); g.add(wax); }
    antlers(g, gx + 0.01, DH + 0.08, 0, 'x', 1.6);
    // a lamp either side of the great doors, kept lit by the clans who watch the seal (the barn read as a black block at dusk)
    { const lg = new THREE.Group(); lg.position.set(gx + 0.02, 0, 0); lg.rotation.y = Math.PI / 2; g.add(lg); lantern(lg, S, -DW / 2 - 0.12, 0.46, 0.04); lantern(lg, S, DW / 2 + 0.12, 0.46, 0.04); lg.traverse((o) => { if (o.isMesh) dress(o); }); }   // (dress: the footprint stays the barn's)
    // the wagon porch (a midstrey) off the long south face: its own boards on the footing, a steep cross-gable, its doors shut
    const po = new THREE.Group(); po.position.set(-0.22, 0, D / 2); g.add(po);
    const PW = 0.56, PD = 0.3;
    box(PW + 0.04, FT, PD + 0.02, stoneM, 0, 0, PD / 2, po); box(PW, H - FT, PD, boards, 0, FT, PD / 2, po);
    for (const sx of [-1, 1]) box(0.045, H - FT, 0.03, post, sx * PW / 2, FT, PD + 0.012, po);
    { const pr = new THREE.Group(); pr.rotation.y = Math.PI / 2; pr.position.z = PD / 2 + 0.02; po.add(pr); gable(pr, PD + 0.1, PW, H, rise * 0.95, slates, boards, 0.05, 0.04); }
    for (const sd of [-1, 1]) { box(PW / 2 - 0.05, H - FT - 0.06, 0.02, doorM, sd * (PW / 4 - 0.01), FT, PD + 0.016, po); box(PW / 2 - 0.07, 0.025, 0.03, post, sd * (PW / 4 - 0.01), FT + 0.2, PD + 0.022, po); }
    box(PW * 0.85, 0.04, 0.035, mat(null, '#3a2a1c'), 0, FT + 0.24, PD + 0.04, po);                               // its bar too
    // nettles and dock round its foot, a fallen slate, a rotted hurdle by the porch (dress: the footprint stays the barn's)
    for (let k = 0; k < 10; k++) { const t = r(), sd = r() < 0.6 ? 1 : -1, x = -L / 2 + 0.1 + t * (L - 0.2); if (Math.abs(x + 0.22) < 0.34 && sd > 0) continue;
      const n = dress(new THREE.Mesh(new THREE.IcosahedronGeometry(0.035 + r() * 0.02, 0), dressMat(LEAF[(r() * 3) | 0]))); n.scale.y = 0.8; n.position.set(x, 0.03, sd * (D / 2 + 0.04)); g.add(n); }
    { const s = dress(box(0.08, 0.01, 0.06, slates, 0.6, 0, D / 2 + 0.12, g)); s.rotation.y = 0.5; }
  },
  // The Unpaid's rows (G7, docs/greenwood-plan.md §4e): at the Charcoal Clearing while its window is open, the dead the
  // carts brought laid out in rows on the trodden earth, each bound like a sheaf at ankle, waist and neck, the ears at their
  // heads; gaps in the rows where some have already got up (`nofoot`: drawn only, over the clearing's own ground)
  sheafrows(S, g, r) {
    const straw = mat(tex('thatch', '#b09a5a', 81)), straw2 = mat(tex('thatch', '#8a7848', 83)), twine = mat(null, '#4a3220'), earth = mat(tex('rubble', '#3a3026', 85));
    box(1.5, 0.006, 0.9, earth, 0, 0, 0, g);   // (the trodden earth under them: what the bake frames)
    for (let row = 0; row < 4; row++) for (let k = 0; k < 6; k++) {
      if (r() < 0.22) continue;                                              // (one that has got up)
      const x = -0.6 + k * 0.24 + (r() - 0.5) * 0.03, z = -0.33 + row * 0.22 + (r() - 0.5) * 0.03, sh = new THREE.Group(); sh.position.set(x, 0.035, z); sh.rotation.y = Math.PI / 2 + (r() - 0.5) * 0.12; g.add(sh);
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.032, 0.26, 8), r() < 0.5 ? straw : straw2); body.rotation.z = Math.PI / 2; sh.add(body);
      const ears = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.08, 8), straw); ears.rotation.z = -Math.PI / 2; ears.position.x = 0.16; sh.add(ears);
      for (const bx of [-0.09, 0.0, 0.08]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.041, 0.041, 0.012, 8), twine); b.rotation.z = Math.PI / 2; b.position.x = bx; sh.add(b); }
      sh.traverse((o) => { if (o.isMesh) dress(o); });
    }
  },
  // The Tally-House (G4, docs/greenwood-plan.md §4c): the empire's counting-house on the Tithe Road, its door the
  // dungeon's. Two storeys of the empire's pale dressed stone under a cornice, a hipped roof of stone slates; small windows,
  // barred, dark but one lamp in the upper (the Cult's clerks at the count); a portico of two square piers before the door
  // on the road (+z), a stone frieze over it carved as the abacus's rail of beads, and the tally's gate cut in the panel
  // over the door (four strokes and the fifth across them). Soot over the lower windows' heads (the clans have tried it)
  tallyhouse(S, g, r) {
    const w = 1.2, d = 0.9, h1 = 0.56, h2 = 0.48, H = h1 + h2;
    const pale = mat(tex('ashlar', '#9c968a', 71)), paleDk = mat(null, '#6e6a62'), slates = mat(tex('slate', '#4a4c50', 73)), iron = mat(null, '#24222a'), soot = mat(null, '#2a2624');
    box(w + 0.08, 0.08, d + 0.08, paleDk, 0, 0, 0, g);                                                            // the plinth
    box(w, H, d, pale, 0, 0, 0, g);
    box(w + 0.05, 0.04, d + 0.05, paleDk, 0, h1 - 0.02, 0, g);                                                     // the string course
    box(w + 0.1, 0.06, d + 0.1, pale, 0, H, 0, g); box(w + 0.13, 0.025, d + 0.13, paleDk, 0, H + 0.06, 0, g);      // the cornice
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box(0.06, H, 0.06, pale, x * (w / 2 + 0.01), 0, z * (d / 2 + 0.01), g);   // quoins
    hipRoof(g, w + 0.1, H + 0.085, 0.42, slates, 0.04);
    chimney(g, S, -w / 2 + 0.16, -d / 4, H + 0.06, 0.4);
    // the windows: small, deep, barred; dark but one upper lamp, a clerk at the count
    const fz = { side: 'z', wallW: w, wallD: d }, fx = { side: 'x', wallW: w, wallD: d };
    const win = (face, u, y, lit) => {
      windowOn(g, S, face, u, y, 0.09, 0.15, { lit });
      for (const k of [-1, 0, 1]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.16, 0.012), iron); if (face.side === 'z') b.position.set(u + k * 0.03, y, d / 2 + 0.03); else b.position.set(w / 2 + 0.03, y, u + k * 0.03); g.add(b); }
    };
    for (const u of [-0.42, 0.42]) { win(fz, u, h1 * 0.55, false); const s2 = box(0.14, 0.09, 0.006, soot, u, h1 * 0.55 + 0.09, d / 2 + 0.004, g); void s2; }
    for (const u of [-0.42, -0.14, 0.14, 0.42]) win(fz, u, h1 + h2 * 0.5, u === 0.14);
    for (const u of [-0.25, 0.2]) { win(fx, u, h1 * 0.55, false); box(0.006, 0.09, 0.14, soot, w / 2 + 0.004, h1 * 0.55 + 0.09, u, g); }
    for (const u of [-0.25, 0.2]) win(fx, u, h1 + h2 * 0.5, false);
    // the door under its portico: two square piers on bases, an architrave, the frieze of the abacus's beads along it
    doorOn(g, S, fz, 0, 0.24, 0.44, true);
    const po = new THREE.Group(); po.position.set(0, 0, d / 2); g.add(po);
    for (const sx of [-1, 1]) { box(0.1, 0.05, 0.1, paleDk, sx * 0.24, 0, 0.2, po); box(0.075, 0.52, 0.075, pale, sx * 0.24, 0.05, 0.2, po); box(0.1, 0.04, 0.1, paleDk, sx * 0.24, 0.57, 0.2, po); }
    box(0.62, 0.1, 0.28, pale, 0, 0.61, 0.11, po); box(0.66, 0.025, 0.3, paleDk, 0, 0.71, 0.11, po);
    box(0.54, 0.012, 0.012, iron, 0, 0.66, 0.255, po);                                                             // the frieze's rail
    for (let k = 0; k < 9; k++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), paleDk); b.scale.x = 0.8; b.position.set(-0.24 + k * 0.06 + (k > 5 ? 0.02 : 0), 0.66, 0.255); po.add(b); }   // the beads, three slid along
    box(0.4, 0.04, 0.24, paleDk, 0, 0, 0.18, po);                                                                  // the step
    // the tally's gate cut in a panel over the door, between the windows: four strokes and the fifth across
    const pan = box(0.2, 0.14, 0.012, paleDk, 0, h1 + h2 * 0.5 - 0.07, d / 2 + 0.006, g); void pan;
    for (let k = 0; k < 4; k++) box(0.012, 0.1, 0.006, iron, -0.05 + k * 0.033, h1 + h2 * 0.5 - 0.05, d / 2 + 0.014, g);
    { const x5 = box(0.15, 0.012, 0.006, iron, 0, h1 + h2 * 0.5 + 0.0, d / 2 + 0.016, g); x5.rotation.z = 0.5; }
    // the empire's lamps either side of the portico, cold
    lantern(g, S, -0.34, 0.42, d / 2 + 0.04); lantern(g, S, 0.34, 0.42, d / 2 + 0.04);
  },
});
// ── Solmere, the city (docs/solmere-plan.md C2; docs/art-critic-pass-solmere.md; world doc §3.9) ─────────────────────
// The empire's capital, built for half a million and lived in by twenty thousand (world doc §3.9): its standing streets
// grand and worn. Pale ashlar gone grey-gold, washes of ochre, rose and sage plaster over it; rusticated ground floors of
// shops under striped awnings, a piano nobile of pedimented windows and balconies, cornices and string courses, hips of
// faded tile, roof terraces, a dome or a belvedere; the dead city's touches on them (shutters closed, a window boarded,
// weeds on a ledge, a washing line) without their falling down. The ruins (the shells, the breach, the empty quarters)
// stay ruined.
// Built for the city's merge (tools/render3d/world.js buildCity): every piece from ONE set of materials (SOL, made once:
// a texture a family, the tints in the parts' vertex colours), so a cell of the city is a draw a family; most parts are
// open boxes of the faces the camera sees (`obox`: +x, +z and the top) and the glass a single pane, so a street of them
// costs about what Thornwick's square does. A lot's piece is nominal 1 × 1 (ten tiles a side) that the converter scales
// to its lot, its front on +z; the camera sees only +x and +z, so the detail is on those faces (a place turned a quarter
// is built mirrored, town.json `mirror`, so its seen side is still the dressed one; a lot's piece may be laid with x and z
// swapped, world.js).
// HEIGHT BANDS (convert.js city; src/render3d/cityheights.js, tools/actor-lab/solmere-heights.mjs): a lot's piece stands
// where the camera's ray from every street clears each third of it, back (−z) to front (+z): so the standing pieces
// climb toward their front (a garden or a court at the back, the front range tallest), and a part is kept inside its band
// (ZB: the thirds' edges at ±1/6). Heights in kit units (× 5 for Luminati's; a man 0.35).
const SOL_ST = 0.44;                         // the walls', the Beacon's and the ruins' storey (2.2 of Luminati's units)
const SG = 0.62, SU = 0.52, SP = 0.05;       // the standing city's: a ground storey, an upper one, the plinth (3.1, 2.6, 0.25)
const sTop = (n) => SP + SG + (n - 1) * SU;  // the top of storey n
const ZB = 1 / 6 + 0.006;                    // a band's edge, a hair inside (a part on the edge isn't in the band behind it)
const TU = TEX_UNITS;
/** a place's width and depth (its door on +z): its footprint as town.json gives it (`size`), less a margin; else 1 × 1 */
const solWD = (S) => (S.size ? [S.size[0] - 0.04, S.size[1] - 0.04] : [0.96, 0.96]);
let SOLM = null;
const SOL = () => SOLM ||= (() => {
  const ash = tex('ashlar', '#c4baa4', 301), pla = tex('plaster', '#dcd2be', 305), pl = tex('planks', '#7a6446', 309), ti = tex('tile', '#a8664a', 311), le = tex('lead', '#a6aaac', 313), ru = tex('rubble', '#958c7c', 315);
  return {
    stone: mat(ash, '#f8eacc'), stoneDk: mat(ash, '#d8ccb4'), warm: mat(ash, '#fff2d8'), stoneOld: mat(ash, '#bfb4a0'),
    plinth: mat(null, '#7c766a'), trim: mat(null, '#d8cfb8'), trimDk: mat(null, '#9c9380'),
    plaster: mat(pla, '#d8cebc'), ochre: mat(pla, '#ecc48a'), rose: mat(pla, '#e2a896'), sage: mat(pla, '#c6cab0'), cream: mat(pla, '#f4ead4'), blue: mat(pla, '#b6c0c6'),
    timber: mat(pl, '#b4a088'), patch: mat(pl), board: mat(pl, '#a08e74'),
    tile: mat(ti), tileOld: mat(ti, '#dcc8b8'), tileDk: mat(ti, '#b89080'), lead: mat(le, '#808488'), copper: mat(le, '#94c6b0'),
    rubble: mat(ru), deck: mat(pla, '#b8a48a'), beam: mat(null, '#2e241c'), dark: mat(null, '#18161c'), soot: mat(null, '#2a2624'), shade: mat(null, '#4a423a'),
    glass: mat(null, '#e0a050'), bronze: mat(null, '#6a5634'), verd: mat(null, '#5c7c6a'), gold: mat(null, '#c09a40'), iron: mat(null, '#2b2624'),
    cloth: mat(null, '#8a3428'), cloth2: mat(null, '#2c4a5e'), cloth3: mat(null, '#a8843a'), cloth4: mat(null, '#d8ccb0'), cloth5: mat(null, '#4e6a4a'), grey: mat(null, '#8c8a84'),
    shut: [mat(null, '#4f6a58'), mat(null, '#4d5e70'), mat(null, '#7a6038'), mat(null, '#5a4232')],
    leaf: mat(null, '#4a5a2e'), leaf2: mat(null, '#5e7236'), flower: mat(null, '#a84a50'), flower2: mat(null, '#c8a040'), pot: mat(null, '#9a5a3a'), water: mat(null, '#3a4a4c'),
    fruit: mat(null, '#b8642a'), fruit2: mat(null, '#8a9a3a'), fire: FURNACE(), soil: mat(null, '#5a4834'),
  };
})();
// ── the parts ──
/** while a place is built every box is closed on −x and −z too (a place may be turned or mirrored); a lot's piece never is */
let SOL_ALL = false;
function solGeo(p, u, m, g) { const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); geo.computeVertexNormals(); const mesh = new THREE.Mesh(geo, m); if (g) g.add(mesh); return mesh; }
/** an open box, its bottom at y: the faces the camera sees (+z, +x and the top; −x and −z too in a place), its UVs at the
 *  kit's one density (a third of a closed box's triangles) */
function obox(w, h, d, m, x = 0, y = 0, z = 0, g) {
  const a = x - w / 2, b = x + w / 2, c = z - d / 2, e = z + d / 2, t = y + h, p = [], u = [];
  const q = (v0, v1, v2, v3, uw, vh) => { p.push(...v0, ...v1, ...v2, ...v0, ...v2, ...v3); u.push(0, 0, uw, 0, uw, vh, 0, 0, uw, vh, 0, vh); };
  q([a, y, e], [b, y, e], [b, t, e], [a, t, e], w / TU, h / TU);
  q([b, y, e], [b, y, c], [b, t, c], [b, t, e], d / TU, h / TU);
  q([a, t, e], [b, t, e], [b, t, c], [a, t, c], w / TU, d / TU);
  if (SOL_ALL) { q([b, y, c], [a, y, c], [a, t, c], [b, t, c], w / TU, h / TU); q([a, y, c], [a, y, e], [a, t, e], [a, t, c], d / TU, h / TU); }
  return solGeo(p, u, m, g);
}
/** a face's frame: f 'z' (the +z face, its plane at z = at) or 'x' (the +x face at x = at); (s, y, o) → the point s along
 *  it from u (to the right as seen from outside), y up and o out of it */
const onF = (f, at, u) => (f === 'z' ? (s, y, o) => [u + s, y, at + o] : (s, y, o) => [at + o, y, u - s]);
/** triangles in a face's frame: pts a flat list of [s, y, o], three a triangle */
function fTris(f, at, u, pts, m, g) { const P = onF(f, at, u), p = [], uv = []; for (const q of pts) { p.push(...P(...q)); uv.push(q[0] / TU, q[1] / TU); } return solGeo(p, uv, m, g); }
/** a panel flat on a face: w × h at s = u, its bottom at y, `o` out (`flat`: it lies on its wall, so its shadow is the
 *  wall's: the city leaves it out of its shadow pass, world.js cityTemplate) */
function pane(f, at, u, y, w, h, m, g, o = 0.003) { const p = fTris(f, at, u, [[-w / 2, y, o], [w / 2, y, o], [w / 2, y + h, o], [-w / 2, y, o], [w / 2, y + h, o], [-w / 2, y + h, o]], m, g); if (o < 0.01) p.userData.flat = true; return p; }
/** a box proud of a face: ww along it, h high, t deep, its back `out` from the face */
function fbox(f, at, u, y, ww, h, t, m, g, out = 0) { return f === 'z' ? obox(ww, h, t, m, u, y, at + out + t / 2, g) : obox(t, h, ww, m, at + out + t / 2, y, u, g); }
/** a round head on a face: a half disc w across, its base at y */
function arcHead(f, at, u, y, w, m, g, o = 0.003) { const n = 6, pts = []; for (let i = 0; i < n; i++) { const a0 = (Math.PI * i) / n, a1 = (Math.PI * (i + 1)) / n; pts.push([0, y, o], [(Math.cos(a0) * w) / 2, y + (Math.sin(a0) * w) / 2, o], [(Math.cos(a1) * w) / 2, y + (Math.sin(a1) * w) / 2, o]); } return fTris(f, at, u, pts, m, g); }
/** a pediment on a face: its triangle out by t and its two slopes back to the face; w across, `rise` high, its base at y */
function pedi(f, at, u, y, w, rise, m, g, t = 0.03) { const a = w / 2; return fTris(f, at, u, [[-a, y, t], [a, y, t], [0, y + rise, t], [-a, y, t], [0, y + rise, t], [0, y + rise, 0], [-a, y, t], [0, y + rise, 0], [-a, y, 0], [0, y + rise, t], [a, y, t], [a, y, 0], [0, y + rise, t], [a, y, 0], [0, y + rise, 0]], m, g); }
/** a hipped roof over w × d at (x, z), its eaves at y, `rise` high, `o` over the walls (its ridge along the longer side) */
function hip(g, x, z, w, d, y, rise, m, o = 0.03) {
  const W = w / 2 + o, D = d / 2 + o, along = W >= D, r = along ? W - D : D - W, t = y + rise;
  const A = [x - W, y, z + D], B = [x + W, y, z + D], C = [x + W, y, z - D], E = [x - W, y, z - D];
  const R1 = along ? [x - r, t, z] : [x, t, z + r], R2 = along ? [x + r, t, z] : [x, t, z - r];
  const p = [], u = [], uv = (v, ax, e0) => [(ax === 'z' ? v[0] : v[2]) / TU, Math.hypot(v[1] - y, ax === 'z' ? v[2] - e0 : v[0] - e0) / TU];
  const tri = (a, b, c, ax, e0) => { p.push(...a, ...b, ...c); u.push(...uv(a, ax, e0), ...uv(b, ax, e0), ...uv(c, ax, e0)); };
  const quad = (a, b, c, d2, ax, e0) => { tri(a, b, c, ax, e0); tri(a, c, d2, ax, e0); };
  if (along) { quad(A, B, R2, R1, 'z', z + D); quad(C, E, R1, R2, 'z', z - D); tri(B, C, R2, 'x', x + W); tri(E, A, R1, 'x', x - W); }
  else { tri(A, B, R1, 'z', z + D); quad(B, C, R2, R1, 'x', x + W); tri(C, E, R2, 'z', z - D); quad(E, A, R1, R2, 'x', x - W); }
  return solGeo(p, u, m, g);
}
/** a gable roof over w × d at (x, z), its ridge along x (along = 'x') or z, the gable ends in `wallM` */
function solGable(g, x, z, w, d, y, rise, along = 'x', m = SOL().tile, wallM = SOL().stone, o = 0.03) {
  const q = new THREE.Group(); q.position.set(x, 0, z); if (along !== 'x') q.rotation.y = Math.PI / 2; g.add(q);
  const [W, D] = along === 'x' ? [w, d] : [d, w]; gable(q, W, D, y, rise, m, wallM, o, 0.03); return q;
}
/** a dome: a drum `dh` high, a half sphere r on it, a lantern and a finial (its foot at y) */
function dome(g, x, z, r, y, dh, m = SOL().copper, drum = SOL().stone, lit = true) {
  const M = SOL(), dr = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.02, r * 1.06, dh, 10, 1, true), drum); dr.position.set(x, y + dh / 2, z); g.add(dr);
  obox(r * 2.2, 0.02, r * 2.2, M.trim, x, y + dh, z, g);
  const dm = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 4, 0, Math.PI * 2, 0, Math.PI / 2), m); dm.position.set(x, y + dh + 0.015, z); g.add(dm);
  const ln = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.22, r * 0.22, r * 0.34, 6, 1, true), lit ? M.glass : M.trim); ln.userData.glow = lit; ln.position.set(x, y + dh + r + 0.01 + r * 0.17, z); g.add(ln);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.27, r * 0.3, 6), m); cap.position.set(x, y + dh + r + r * 0.49, z); g.add(cap);
  obox(0.012, r * 0.22, 0.012, M.gold, x, y + dh + r * 1.62, z, g);
  return y + dh + r * 1.84;
}
/** a column on its base: a shaft of 6 sides, a capital (its foot at y) */
function solColumn(g, x, z, h, r0 = 0.045, cap = true, y = 0, m = SOL().stone) { const M = SOL(); obox(r0 * 2.6, 0.04, r0 * 2.6, M.plinth, x, y, z, g); const c = new THREE.Mesh(new THREE.CylinderGeometry(r0 * 0.88, r0, h, 6, 1, true), m); c.position.set(x, y + 0.04 + h / 2, z); g.add(c); if (cap) obox(r0 * 2.6, 0.035, r0 * 2.6, M.trim, x, y + 0.04 + h, z, g); }
/** ragged wall tops: a wall run along a face cut into steps of the rng's heights (a shell's, a broken top storey's) */
function solRagged(g, r, x0, z0, x1, z1, y0, hmin, hmax, m, t = 0.05) {
  const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(2, Math.round(L / 0.16)), alongX = Math.abs(x1 - x0) > Math.abs(z1 - z0);
  for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, h = hmin + (hmax - hmin) * (0.5 + 0.5 * Math.sin(i * 1.7 + r() * 2)) * (0.6 + 0.4 * r()); const s = L / n + 0.002;
    obox(alongX ? s : t, h, alongX ? t : s, m, x0 + (x1 - x0) * u, y0, z0 + (z1 - z0) * u, g); }
}
/** rubble heaped (a few faceted lumps of the stone) */
function solRubble(g, r, x, z, s = 0.2, n = 4) { const M = SOL(); for (let i = 0; i < n; i++) { const b = box(s * (0.4 + r() * 0.6), s * (0.2 + r() * 0.35), s * (0.4 + r() * 0.6), r() < 0.5 ? M.rubble : M.stoneDk, x + (r() - 0.5) * s * 1.4, 0, z + (r() - 0.5) * s * 1.4, g); b.rotation.y = r() * 3; } }
/** a shrub or a topiary: a low-poly ball of leaves on the ground (or on a pot), its top at y + h */
function shrub(g, x, z, h, y = 0, m = SOL().leaf, w = h) { const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.5, 0), m); s.scale.set(w, h, w); s.position.set(x, y + h / 2, z); g.add(s); return s; }
/** a planter (a stone box, its plant) */
function planter(g, x, z, s = 0.07, h = 0.1, y = 0) { const M = SOL(); obox(s, 0.05, s, M.stoneDk, x, y, z, g); shrub(g, x, z, h, y + 0.04, M.leaf2, s * 1.1); }
/** a window on a face: its glass (lit or dark) or its shutters closed or boards, its sill and its head:
 *  kind 'flat' (a lintel) | 'seg' (a cornice head) | 'ped' (a pediment) | 'arch' (a round head) | 'none';
 *  o: { lit, shut (0 open, 1 closed, 2 boarded), sm (the shutters' colour: open shutters beside it), box (flowers), bal (a balcony) } */
// (the critic's round 2, docs/art-critic-pass-solmere.md: a window was panels on its wall, a dark edge for its reveal,
// where a town house's windows have real depth. Now its opening is framed out from the wall by REV, an architrave JAMB
// wide on its face and the jambs' inner faces (and an arched head's soffit) back to the glass, the sill and the head
// over them a step further out: the glass sits in the wall's thickness, and the sun's shadow and the sky's light fall
// on its reveals as on a house's. The camera sees the jamb on its own side and the sill; a reveal costs 8 triangles
// more than the dark edge did, an arched one 32)
const REV = 0.03, JAMB = 0.016;
/** a window's reveal: the architrave's jambs on the face, out by REV, and their inner faces back to the wall; an arched
 *  head's ring and its soffit over them (the sill and the head are the window's own) */
function reveal(g, f, at, u, y, ww, wh, arch) {
  const M = SOL(), a = ww / 2, b = a + JAMB, t = REV, y1 = y + wh;
  fTris(f, at, u, [[-b, y, t], [-a, y, t], [-a, y1, t], [-b, y, t], [-a, y1, t], [-b, y1, t], [a, y, t], [b, y, t], [b, y1, t], [a, y, t], [b, y1, t], [a, y1, t]], M.trim, g);
  fTris(f, at, u, [[-a, y, 0], [-a, y, t], [-a, y1, t], [-a, y, 0], [-a, y1, t], [-a, y1, 0], [a, y, t], [a, y, 0], [a, y1, 0], [a, y, t], [a, y1, 0], [a, y1, t]], M.trimDk, g);
  if (!arch) return;
  const ring = [], soff = [], n = 6;
  for (let i = 0; i < n; i++) { const a0 = (Math.PI * i) / n, a1 = (Math.PI * (i + 1)) / n, c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
    const p = (r, c, s, o) => [c * r, y1 + s * r, o];
    ring.push(p(a, c0, s0, t), p(b, c0, s0, t), p(b, c1, s1, t), p(a, c0, s0, t), p(b, c1, s1, t), p(a, c1, s1, t));
    soff.push(p(a, c0, s0, 0), p(a, c0, s0, t), p(a, c1, s1, t), p(a, c0, s0, 0), p(a, c1, s1, t), p(a, c1, s1, 0)); }
  fTris(f, at, u, ring, M.trim, g); fTris(f, at, u, soff, M.trimDk, g);
}
function sWin(g, f, at, u, y, ww, wh, kind, o = {}) {
  const M = SOL(), shut = o.shut || 0, lit = !shut && !!o.lit;
  if (shut === 1) pane(f, at, u, y, ww, wh, o.sm || M.shut[0], g);
  else { const gl = pane(f, at, u, y, ww, wh, lit ? M.glass : M.dark, g); gl.userData.glow = lit;
    if (!shut && wh >= 0.18) { pane(f, at, u, y, 0.01, wh, M.trim, g, 0.0045); pane(f, at, u, y + wh * 0.62, ww, 0.01, M.trim, g, 0.0045); }   // (the glazing bars)
    if (shut === 2) for (const k of [0.25, 0.6]) fbox(f, at, u, y + wh * k, ww + 0.02, 0.035, 0.008, M.board, g);
    else if (o.sm) for (const s of [-1, 1]) pane(f, at, u + s * (ww / 2 + JAMB + ww * 0.25), y, ww * 0.5, wh, o.sm, g, 0.006); }   // (open, beside the architrave)
  reveal(g, f, at, u, y, ww, wh, kind === 'arch');
  if (kind === 'arch') { const hd = arcHead(f, at, u, y + wh, ww, lit ? M.glass : M.dark, g); hd.userData.glow = lit; fbox(f, at, u, y + wh + ww / 2 + JAMB - 0.01, 0.03, 0.04, REV + 0.008, M.trim, g); }
  fbox(f, at, u, y - 0.022, ww + 0.05, 0.022, REV + 0.012, M.trim, g);
  if (kind === 'flat' || kind === 'ped' || kind === 'seg') fbox(f, at, u, y + wh, ww + (kind === 'seg' ? 0.07 : 0.045), kind === 'seg' ? 0.03 : 0.022, REV + (kind === 'seg' ? 0.012 : 0.006), M.trim, g);
  if (kind === 'ped') pedi(f, at, u, y + wh + 0.022, ww + 0.08, 0.045, M.trim, g, REV + 0.006);
  if (o.box) { fbox(f, at, u, y - 0.06, ww * 0.95, 0.034, 0.04, M.pot, g, REV + 0.004); fbox(f, at, u, y - 0.026, ww * 0.85, 0.04, 0.03, o.box === 2 ? M.flower : M.leaf2, g, REV + 0.009); }   // (hung before the sill)
  if (o.bal) { const bw = ww + 0.16; fbox(f, at, u, y - 0.03, bw, 0.022, 0.1, M.stone, g); for (const s of [-1, 1]) fbox(f, at, u + s * bw * 0.36, y - 0.07, 0.025, 0.04, 0.05, M.trim, g);
    fbox(f, at, u, y + 0.09, bw, 0.014, 0.012, M.iron, g, 0.085); for (let i = 0; i <= 4; i++) fbox(f, at, u - bw / 2 + 0.006 + (i * (bw - 0.012)) / 4, y - 0.008, 0.01, 0.1, 0.01, M.iron, g, 0.086); }
}
/** a door on a face: its leaf, a stone frame, a fanlight over it, its step; kind 'ped' | 'arch' | 'flat' */
function sDoor(g, f, at, u, dw = 0.22, dh = 0.44, kind = 'flat', y = SP) {
  const M = SOL(); pane(f, at, u, y, dw, dh, M.patch, g); pane(f, at, u, y + dh * 0.62, dw * 0.86, dh * 0.04, M.beam, g, 0.005);
  for (const s of [-1, 1]) fbox(f, at, u + s * (dw / 2 + 0.018), y, 0.036, dh + 0.02, 0.025, M.trim, g);
  if (kind === 'arch') { const fl = arcHead(f, at, u, y + dh, dw, M.glass, g); fl.userData.glow = true; fbox(f, at, u, y + dh + dw / 2 - 0.01, 0.04, 0.05, 0.016, M.trim, g); }
  else { fbox(f, at, u, y + dh, dw + 0.08, 0.03, 0.03, M.trim, g); if (kind === 'ped') pedi(f, at, u, y + dh + 0.03, dw + 0.12, 0.07, M.trim, g, 0.03); }
  if (y > 0.01) fbox(f, at, u, 0, dw + 0.14, y, 0.06, M.stoneDk, g);
  fbox(f, at, u, 0, dw + 0.1, 0.022, 0.1, M.stoneDk, g);
}
/** a lantern on a wall bracket (glowing at dusk with the world's glass) */
function wallLamp(g, f, at, u, y) { const M = SOL(); fbox(f, at, u, y + 0.05, 0.012, 0.012, 0.06, M.iron, g); const l = fbox(f, at, u, y - 0.01, 0.034, 0.05, 0.034, M.glass, g, 0.035); l.userData.glow = true; fbox(f, at, u, y + 0.04, 0.044, 0.012, 0.044, M.iron, g, 0.03); }
/** an awning out over a face: aw wide, from y down `drop` and `out`, in stripes of two cloths */
function awning(g, f, at, u, y, aw, out = 0.1, drop = 0.07, c1 = SOL().cloth, c2 = SOL().cloth4, n = 4) {
  for (let i = 0; i < n; i++) { const s0 = -aw / 2 + (aw * i) / n, s1 = s0 + aw / n, m = i % 2 ? c2 : c1;
    fTris(f, at, u, [[s0, y, 0.004], [s1, y, 0.004], [s1, y - drop, out], [s0, y, 0.004], [s1, y - drop, out], [s0, y - drop, out], [s0, y - drop, out], [s1, y - drop, out], [s1, y - drop - 0.03, out], [s0, y - drop, out], [s1, y - drop - 0.03, out], [s0, y - drop - 0.03, out]], m, g); }
}
/** a hanging sign on a bracket out from a face */
function hangSign(g, f, at, u, y, m = SOL().board) { const M = SOL(); fbox(f, at, u, y + 0.09, 0.012, 0.012, 0.1, M.iron, g); fbox(f, at, u, y, 0.01, 0.08, 0.06, m, g, 0.035); }
/** a washing line across a face, its washing hung */
function washing(g, f, at, u, y, L, r) { const M = SOL(); fbox(f, at, u, y, L, 0.006, 0.006, M.beam, g, 0.09); const cl = [M.cloth4, M.cloth2, M.cream, M.cloth, M.grey]; for (let i = 0; i < 4; i++) pane(f, at, u - L / 2 + L * (0.15 + i * 0.23), y - 0.07 - r() * 0.02, 0.05 + r() * 0.03, 0.06 + r() * 0.03, cl[(i + Math.floor(r() * 5)) % 5], g, 0.092); }
/** weeds on a ledge (a few tufts) */
function weeds(g, f, at, u, y, L, r, n = 3) { const M = SOL(); for (let i = 0; i < n; i++) fbox(f, at, u + (r() - 0.5) * L, y, 0.03 + r() * 0.03, 0.02 + r() * 0.02, 0.02, r() < 0.5 ? M.leaf : M.leaf2, g, 0.01); }
/** goods before a shop: crates, sacks, a basket of fruit */
function goods(g, f, at, u, r, out = 0.05) { const M = SOL(); const k = Math.floor(r() * 3);
  if (k === 0) { fbox(f, at, u - 0.04, 0, 0.06, 0.05, 0.05, M.timber, g, out); fbox(f, at, u + 0.03, 0, 0.05, 0.04, 0.05, M.timber, g, out); fbox(f, at, u - 0.03, 0.05, 0.05, 0.04, 0.045, M.timber, g, out); }
  else if (k === 1) { fbox(f, at, u, 0, 0.09, 0.035, 0.045, M.timber, g, out); fbox(f, at, u - 0.02, 0.035, 0.035, 0.018, 0.035, M.fruit, g, out); fbox(f, at, u + 0.025, 0.035, 0.035, 0.018, 0.035, M.fruit2, g, out); }
  else { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.06, 6, 1, true), M.timber); const [x, , z] = onF(f, at, u)(0, 0, out + 0.03); b.position.set(x, 0.03, z); g.add(b); fbox(f, at, u + 0.05, 0, 0.04, 0.05, 0.035, M.cloth4, g, out); } }
/** a statue on its plinth (a robed figure, an arm raised) in bronze gone green or the stone; h the figure's height */
function statue(g, x, z, h, y = 0, m = SOL().verd, pl = 0.06) { const M = SOL(); obox(h * 0.5, pl, h * 0.5, M.stoneDk, x, y, z, g); obox(h * 0.56, 0.015, h * 0.56, M.trim, x, y + pl, z, g);
  const b = new THREE.Mesh(new THREE.CylinderGeometry(h * 0.09, h * 0.16, h * 0.7, 6, 1, true), m); b.position.set(x, y + pl + h * 0.35, z); g.add(b);
  const hd = new THREE.Mesh(new THREE.OctahedronGeometry(h * 0.08, 0), m); hd.position.set(x, y + pl + h * 0.8, z); g.add(hd);
  const a = box(h * 0.05, h * 0.42, h * 0.05, m, x + h * 0.1, y + pl + h * 0.55, z + 0.004, g); a.rotation.z = -0.35; }
/** a range of the standing city: w × d at (x, z), n storeys of `m` (the ground of `mg`), its seen faces dressed bay by bay.
 *  o: { mg, faces ('zx'), bay (a bay's width), ground ('shop' | 'arch' | 'door' | 'rust' | 'blank'), door (u on +z, or null),
 *  dk (the door's head), piano ('ped' | 'arch' | 'seg' | 'flat'), upper ('flat' | 'seg' | 'arch'), bal (the piano's balconies:
 *  'mid' | 'all'), pil (pilasters), bands (a course at every floor), lit (a share), shutP (shutters shut), board (boarded),
 *  box (flower boxes), top ('cornice' | 'bal' | 'none'), awn (the awnings' cloths), lamps, wash, weeds }
 *  returns the top of its cornice */
function solRange(g, r, x, z, w, d, n, o = {}) {
  const M = SOL(), m = o.m || M.stone, mg = o.mg || m, top = sTop(n), sm = o.sm || M.shut[Math.floor(r() * 4)];
  obox(w + 0.02, SP, d + 0.02, M.plinth, x, 0, z, g);
  obox(w, SG, d, mg, x, SP, z, g);
  if (n > 1) obox(w, top - SP - SG, d, m, x, SP + SG, z, g);
  obox(w + 0.03, 0.026, d + 0.03, M.trim, x, SP + SG - 0.013, z, g);
  if (o.bands) for (let k = 2; k < n; k++) obox(w + 0.014, 0.014, d + 0.014, M.trim, x, sTop(k) - 0.007, z, g);
  let ytop = top;
  if (o.top !== 'none' && o.top !== 'bal') { obox(w + 0.05, 0.03, d + 0.05, M.trim, x, top - 0.004, z, g); obox(w + 0.02, 0.022, d + 0.02, M.trimDk, x, top - 0.026, z, g); obox(w - 0.03, 0.006, d - 0.03, M.deck, x, top + 0.026, z, g); ytop = top + 0.032; }
  for (const f of (o.faces || 'zx').split('')) {
    const lean = f === 'x' && !o.xfull && !SOL_ALL;   // (a lot's +x face kept within a sill of its wall: the lot's edge is a hair past it)
    const L = f === 'z' ? w : d, at = f === 'z' ? z + d / 2 : x + w / 2, u0 = f === 'z' ? x : z, nb = Math.max(1, Math.round(L / (o.bay || 0.25)));
    const uOf = (i) => u0 - L / 2 + (L * (i + 0.5)) / nb, dsign = f === 'z' ? 1 : -1;
    // the ground floor
    if (o.rust) for (const k of [0.16, 0.32, 0.48]) pane(f, at, u0, SP + SG * k, L, 0.006, M.shade, g, 0.002);
    for (let i = 0; i < nb; i++) {
      const u = uOf(i), isDoor = f === 'z' && o.door != null && Math.abs(u - (x + o.door)) < L / nb / 2 + 1e-6, gk = lean && (o.ground || 'shop') === 'shop' ? 'arch' : o.ground || 'shop';
      if (isDoor) { sDoor(g, f, at, f === 'z' ? x + o.door : u, 0.22, 0.44, o.dk || 'ped'); if (o.lamps !== false && !lean) wallLamp(g, f, at, (f === 'z' ? x + o.door : u) + 0.18 * dsign, SP + 0.4); continue; }
      if (gk === 'shop') { const sw = Math.min(0.2, (L / nb) * 0.72); pane(f, at, u, SP, sw, 0.36, M.dark, g); const fl = arcHead(f, at, u, SP + 0.36, sw, r() < 0.4 ? M.glass : M.dark, g); fl.userData.glow = fl.material === M.glass;
        fbox(f, at, u, SP, sw, 0.1, 0.02, M.timber, g); fbox(f, at, u, SP + 0.36 + sw / 2 - 0.01, 0.03, 0.035, 0.012, M.trim, g);
        if (r() < 0.75) { const cs = (o.awn || [[M.cloth, M.cloth4], [M.cloth2, M.cloth4], [M.cloth3, M.cream], [M.cloth5, M.cloth4]])[Math.floor(r() * 4) % (o.awn ? o.awn.length : 4)]; awning(g, f, at, u, SP + 0.36, sw + 0.04, 0.09, 0.08, cs[0], cs[1]); }
        if (r() < 0.6) goods(g, f, at, u + (r() - 0.5) * 0.06, r, 0.02);
        if (r() < 0.25) hangSign(g, f, at, u + (L / nb) * 0.45, SP + 0.46, [M.board, M.cloth, M.cloth2, M.gold][Math.floor(r() * 4)]); }
      else if (gk === 'arch') { const aw = Math.min(0.16, (L / nb) * 0.6); sWin(g, f, at, u, SP + 0.12, aw, 0.24, 'arch', { lit: r() < (o.lit ?? 0.3), sm: r() < 0.3 ? sm : null }); }
      else if (gk === 'door') { if (r() < 0.5) sDoor(g, f, at, u, 0.18, 0.4, 'flat'); else sWin(g, f, at, u, SP + 0.16, 0.13, 0.26, 'flat', { lit: r() < 0.25, shut: r() < 0.3 ? 1 : 0, sm }); }
      else if (gk === 'rust') sWin(g, f, at, u, SP + 0.2, 0.11, 0.2, 'flat', { lit: false, shut: r() < 0.5 ? 1 : 0, sm: M.iron });
    }
    // the upper storeys
    for (let k = 2; k <= n; k++) {
      const yb = sTop(k - 1), attic = k === n && n >= 4 && o.attic !== false, piano = k === 2, kind = piano ? o.piano || 'ped' : attic ? 'flat' : o.upper || 'seg';
      const wh = piano ? 0.3 : attic ? 0.2 : 0.26, ww = Math.min(piano ? 0.14 : 0.13, (L / nb) * 0.5), ys = yb + (piano ? 0.1 : 0.11);
      for (let i = 0; i < nb; i++) {
        const u = uOf(i), sh = r() < (o.board ?? 0.05) ? 2 : r() < (o.shutP ?? 0.3) ? 1 : 0;
        const bal = piano && !lean && ((o.bal === 'all') || (o.bal === 'mid' && i === Math.floor(nb / 2) && f === 'z'));
        sWin(g, f, at, u, ys, ww, wh, kind, { lit: r() < (o.lit ?? 0.3), shut: sh, sm: o.noShut || lean ? null : sm, box: !bal && !lean && r() < (o.box ?? 0.25) ? (r() < 0.5 ? 2 : 1) : 0, bal });
      }
      if (o.wash && k === n - 1 && f === o.wash && !lean) washing(g, f, at, u0, yb + SU * 0.9, L * 0.6, r);
    }
    if (o.pil) for (let i = 0; i <= nb; i++) { const u = u0 - L / 2 + (L * i) / nb; fbox(f, at, Math.min(u0 + L / 2 - 0.02, Math.max(u0 - L / 2 + 0.02, u)), SP + SG, 0.04, top - SP - SG, 0.012, M.trim, g); }
    if (o.weeds && r() < 0.7) weeds(g, f, at, u0, ytop - 0.01, L * 0.8, r);
  }
  if (o.top === 'bal') { ytop = balTop(g, x, z, w, d, top, o.faces || 'zx'); }
  return ytop;
}
/** a flat roof behind a balustrade (its seen runs: base, rail and balusters; the far ones plain): returns its top */
function balTop(g, x, z, w, d, y, faces = 'zx', h = 0.065) {
  const M = SOL(); obox(w + 0.04, 0.02, d + 0.04, M.trim, x, y, z, g); obox(w - 0.02, 0.012, d - 0.02, M.deck, x, y + 0.02, z, g);
  obox(w + 0.04, h, 0.03, M.trim, x, y + 0.02, z - d / 2 + 0.0, g); obox(0.03, h, d + 0.04, M.trim, x - w / 2, y + 0.02, z, g);
  for (const f of faces.split('')) { const L = f === 'z' ? w : d, at = f === 'z' ? z + d / 2 : x + w / 2, u0 = f === 'z' ? x : z, n = Math.max(3, Math.round(L / 0.05));
    fbox(f, at, u0, y + 0.02 + h - 0.016, L + 0.04, 0.016, 0.03, M.trim, g, -0.01);
    for (let i = 0; i < n; i++) fbox(f, at, u0 - L / 2 + (L * (i + 0.5)) / n, y + 0.02, 0.014, h - 0.016, 0.014, M.trim, g, 0.0); }
  return y + 0.02 + h;
}
/** an open arcade on a face (the critic's round 2: the Hospice's cloister): n round arches across L at u0, the face at `at`,
 *  piers to `ys` where the arches spring, the wall over them to `yt`, `t` deep (its piers and its arches' soffits back
 *  from the face); what's behind is seen through the arches */
function arcade(g, f, at, u0, L, n, ys, yt, t, m) {
  const M = SOL(), bay = L / n, pw = Math.min(0.05, bay * 0.25), ra = bay / 2 - pw / 2, sp = [], so = [], av = [], k = 6;
  for (let i = 0; i <= n; i++) fbox(f, at, Math.min(u0 + L / 2 - pw / 2, Math.max(u0 - L / 2 + pw / 2, u0 - L / 2 + i * bay)), 0, pw, ys, t, m, g, -t);
  for (let i = 0; i < n; i++) { const u = u0 - L / 2 + (i + 0.5) * bay, hb = bay / 2, A = (j) => { const a = (Math.PI * j) / k; return [u - u0 + Math.cos(a) * ra, ys + Math.sin(a) * ra, 0]; };
    const TR = [u - u0 + hb, yt, 0], TL = [u - u0 - hb, yt, 0], T = [u - u0, yt, 0];
    sp.push(TR, [u - u0 + hb, ys, 0], A(0)); for (let j = 0; j < k / 2; j++) sp.push(TR, A(j), A(j + 1)); sp.push(TR, A(k / 2), T);
    sp.push(TL, A(k / 2), A(k / 2 + 1)); for (let j = k / 2 + 1; j < k; j++) sp.push(TL, A(j), A(j + 1)); sp.push(TL, A(k), [u - u0 - hb, ys, 0]); sp.push(TL, T, A(k / 2));
    for (let j = 0; j < k; j++) { const a = A(j), b = A(j + 1); so.push([a[0], a[1], 0], [b[0], b[1], 0], [b[0], b[1], -t], [a[0], a[1], 0], [b[0], b[1], -t], [a[0], a[1], -t]);
      const c0 = Math.cos((Math.PI * j) / k), s0 = Math.sin((Math.PI * j) / k), c1 = Math.cos((Math.PI * (j + 1)) / k), s1 = Math.sin((Math.PI * (j + 1)) / k), q = (rr, c, sn) => [u - u0 + c * rr, ys + sn * rr, 0.012];   // (the archivolt, proud in the pale trim: the arches read against the walk's shade)
      av.push(q(ra, c0, s0), q(ra + 0.02, c0, s0), q(ra + 0.02, c1, s1), q(ra, c0, s0), q(ra + 0.02, c1, s1), q(ra, c1, s1)); } }
  fTris(f, at, u0, sp, m, g); fTris(f, at, u0, so, M.trimDk, g); fTris(f, at, u0, av, M.trim, g);
  for (let i = 0; i <= n; i++) fbox(f, at, Math.min(u0 + L / 2 - pw / 2, Math.max(u0 - L / 2 + pw / 2, u0 - L / 2 + i * bay)), ys - 0.02, pw + 0.014, 0.02, 0.016, M.trim, g);   // (the imposts)
  fbox(f, at, u0, yt - 0.01, L + 0.02, 0.03, 0.03, M.trim, g, -0.015);
}
/** a street lamp on the kerb before a lot (an iron post, its lantern lit at dusk with the world's glass), and now and then a
 *  bench or a tub of greenery beside it */
function kerb(g, r, z1, k = 0.42) { const M = SOL(), zk = (z1 + 0.5) / 2; if (r() < 0.55) { const x = r() < 0.5 ? k : -k; obox(0.02, 0.4, 0.02, M.iron, x, 0, zk, g); obox(0.036, 0.012, 0.036, M.iron, x, 0.4, zk, g); const l = obox(0.034, 0.05, 0.034, M.glass, x, 0.412, zk, g); l.userData.glow = true; obox(0.044, 0.012, 0.044, M.iron, x, 0.462, zk, g); }
  if (r() < 0.35) { const x = (r() - 0.5) * 0.5; obox(0.16, 0.035, 0.04, M.stone, x, 0, zk, g); } else if (r() < 0.3) planter(g, (r() - 0.5) * 0.6, zk, 0.05, 0.08); }
/** a chimney stack */
function solChimney(g, x, z, y, h = 0.14, m = SOL().stoneDk) { const M = SOL(); obox(0.06, h, 0.06, m, x, y, z, g); obox(0.075, 0.018, 0.075, M.trim, x, y + h, z, g); obox(0.03, 0.02, 0.03, M.soot, x, y + h + 0.018, z, g).userData.smoke = 1; }   // (its pot: where a lived-in roof's smoke rises, world.js puffCity)
/** a back range (hidden from the street but on a block's east edge): plain walls, a few windows on +x, a roof */
function backRange(g, r, x, z, w, d, n, roof, m, o = {}) {
  const M = SOL(), top = sTop(n); obox(w, top, d, m, x, 0, z, g); obox(w + 0.02, 0.02, d + 0.02, M.trim, x, top - 0.01, z, g);
  for (let k = 1; k <= n; k++) for (let i = 0; i < 2; i++) sWin(g, 'x', x + w / 2, z - d / 4 + (i * d) / 2, (k === 1 ? SP : sTop(k - 1)) + 0.12, 0.1, 0.22, 'flat', { lit: r() < 0.3, shut: r() < 0.4 ? 1 : 0, sm: M.shut[Math.floor(r() * 4)] });
  if (roof === 'hip') return hip(g, x, z, w, d, top, o.rise ?? 0.16, o.rm || M.tile), top + (o.rise ?? 0.16);
  if (roof === 'deck') { obox(w - 0.03, 0.012, d - 0.03, M.deck, x, top, z, g); return top + 0.02; }
  return top;
}

// (Solmere's builders in a table of their own: its house, curtain, tower, gatehouse and punt share a name with the other
// regions' and, written into TYPES, stood in for them: the Reach's beacons a sandstone cube, the Fens' punts Solmere's,
// 2026-12-02 to 12-24)
const SOL_TYPES = {
  // ── the standing city: a lot's pieces, back (−z) low to front (+z) tall (the bands, above) ──
  // a court: a one-storey range of shops on the street (the front third), a pergola, a shed or a cart in the middle, a walled
  // garden behind. v1 shops under a hip of tile; v2 a cookshop, its flat roof a terrace of pots and a parasol; v3 an open
  // workshop's arcade under a gable; v4 a little shrine: a portico of four columns and a pediment between two gardens
  court(S, g, r, seed) {
    const M = SOL(), v = ((seed - 1) % 4) + 1, z0 = ZB + 0.03, z1 = 0.4, d = z1 - z0, zc = (z0 + z1) / 2, w = 0.94;
    obox(1.0, 0.014, 0.495 - z1, M.stoneDk, 0, 0, (z1 + 0.495) / 2, g); kerb(g, r, z1, 0.44);                                           // (the kerb before it)
    // the garden behind: its walls, beds, a well (the back third, under a man's height)
    obox(1.0, 0.012, 0.66, M.stoneOld, 0, 0, -0.17, g); obox(1.0, 0.24, 0.03, M.stoneDk, 0, 0, -0.485, g); obox(0.03, 0.24, 0.98, M.stoneDk, -0.485, 0, 0, g);
    obox(0.03, 0.03, 0.98, M.trim, -0.485, 0.24, 0, g); obox(1.0, 0.03, 0.04, M.trim, 0, 0.24, -0.485, g);
    for (let i = 0; i < 3; i++) { const bx = -0.32 + i * 0.3; obox(0.2, 0.04, 0.12, M.stoneDk, bx, 0, -0.34, g); shrub(g, bx - 0.05, -0.34, 0.12, 0.03, M.leaf2, 0.08); shrub(g, bx + 0.05, -0.34, 0.16, 0.03, M.leaf, 0.09); }
    if (v !== 3) { const wl = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.055, 0.1, 8, 1, true), M.stoneDk); wl.position.set(0.3, 0.05, -0.33); g.add(wl); obox(0.07, 0.008, 0.07, M.water, 0.3, 0.08, -0.33, g); for (const s of [-1, 1]) obox(0.012, 0.18, 0.012, M.iron, 0.3 + s * 0.05, 0.1, -0.33, g); obox(0.12, 0.012, 0.012, M.iron, 0.3, 0.27, -0.33, g); }
    // the middle: a pergola of vines (v1, v4), a shed (v2), timber and a cart (v3)
    if (v === 1 || v === 4) { for (const [px, pz] of [[-0.35, -0.12], [0.35, -0.12], [-0.35, 0.12], [0.35, 0.12], [0, -0.12], [0, 0.12]]) obox(0.025, 0.42, 0.025, M.timber, px, 0, pz, g);
      for (const pz of [-0.12, 0.12]) obox(0.78, 0.02, 0.025, M.beam, 0, 0.42, pz, g); for (let i = 0; i < 5; i++) obox(0.025, 0.018, 0.3, M.beam, -0.32 + i * 0.16, 0.44, 0, g);
      for (let i = 0; i < 4; i++) obox(0.14 + r() * 0.08, 0.035, 0.12 + r() * 0.08, r() < 0.5 ? M.leaf : M.leaf2, -0.28 + i * 0.19, 0.455, (r() - 0.5) * 0.12, g);
      obox(0.24, 0.12, 0.1, M.timber, 0.05, 0, 0, g); for (const s of [-1, 1]) obox(0.06, 0.08, 0.06, M.timber, 0.05 + s * 0.17, 0, 0, g); }
    else if (v === 2) { obox(0.4, 0.34, 0.26, M.timber, -0.25, 0, -0.02, g); const lt = box(0.46, 0.025, 0.32, M.tileOld, -0.25, 0.36, -0.02, g); lt.rotation.x = 0.18; for (let i = 0; i < 3; i++) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.1, 6, 1, true), M.timber); b.position.set(0.12 + i * 0.1, 0.05, 0.05); g.add(b); } }
    else { for (let i = 0; i < 4; i++) obox(0.5, 0.025, 0.025, M.timber, -0.15, i * 0.025, -0.05 + i * 0.008, g); obox(0.22, 0.08, 0.14, M.timber, 0.25, 0.05, 0.02, g); for (const [wx, wz] of [[0.16, -0.06], [0.34, -0.06], [0.16, 0.1], [0.34, 0.1]]) { const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.015, 8), M.beam); wh.rotation.x = Math.PI / 2; wh.position.set(wx, 0.05, wz); g.add(wh); } }
    // the front range on the street
    const wm = [M.stone, M.ochre, M.stone, M.stone][v - 1];
    if (v === 4) {
      // the shrine: walls either side, its cella behind a portico of four, the pediment, the empire's sun in it
      obox(0.62, sTop(1) - 0.04, d - 0.1, M.stone, 0, 0, zc - 0.05, g); obox(0.66, 0.03, d - 0.06, M.trim, 0, sTop(1) - 0.04, zc - 0.05, g);
      for (let i = 0; i < 4; i++) solColumn(g, -0.24 + i * 0.16, z1 - 0.04, 0.5, 0.024, true, 0.04);
      obox(0.62, 0.04, 0.08, M.stone, 0, 0, z1 - 0.04, g); obox(0.62, 0.06, 0.1, M.trim, 0, 0.615, z1 - 0.05, g);
      pedi('z', z1 + 0.0, 0, 0.675, 0.64, 0.12, M.stone, g, 0.0); obox(0.07, 0.07, 0.012, M.gold, 0, 0.7, z1 + 0.003, g);
      sDoor(g, 'z', zc + (d - 0.1) / 2 - 0.05, 0, 0.16, 0.36, 'flat', 0.04);
      for (const s of [-1, 1]) { obox(0.16, 0.2, d - 0.06, M.stoneDk, s * 0.41, 0, zc, g); obox(0.17, 0.02, d - 0.05, M.trim, s * 0.41, 0.2, zc, g); for (const pz of [zc - 0.06, zc + 0.06]) shrub(g, s * 0.41, pz, 0.1, 0.22, M.leaf, 0.07); }
      return;
    }
    const H1 = sTop(1);
    obox(w + 0.02, SP, d, M.plinth, 0, 0, zc, g); obox(w, H1 - SP, d, wm, 0, SP, zc, g);
    obox(w + 0.04, 0.03, d + 0.02, M.trim, 0, H1, zc, g);
    if (v === 1) {
      for (let i = 0; i < 3; i++) { const u = -0.32 + i * 0.32, sw = 0.2; pane('z', z1, u, SP, sw, 0.36, M.dark, g); const fl = arcHead('z', z1, u, SP + 0.36, sw, r() < 0.5 ? M.glass : M.dark, g); fl.userData.glow = fl.material === M.glass;
        fbox('z', z1, u, SP, sw, 0.1, 0.03, M.timber, g); awning(g, 'z', z1, u, SP + 0.38, 0.25, 0.09, 0.08, [M.cloth, M.cloth2, M.cloth3][i], M.cloth4); goods(g, 'z', z1, u, r, 0.04); }
      for (let i = 0; i < 2; i++) sWin(g, 'x', w / 2, zc - d / 4 + (i * d) / 2, SP + 0.14, 0.09, 0.2, 'arch', { lit: r() < 0.4 });
      hangSign(g, 'z', z1, -0.48 + 0.02, SP + 0.48, M.cloth2); wallLamp(g, 'z', z1, 0.16, SP + 0.46);
      hip(g, 0, zc, w, d, H1 + 0.03, 0.12, M.tile, 0.02); solChimney(g, 0.3, zc - 0.03, H1 + 0.06, 0.1);
    } else if (v === 2) {
      sDoor(g, 'z', z1, 0.3, 0.18, 0.4, 'flat'); for (const u of [-0.32, -0.02]) { pane('z', z1, u, SP + 0.05, 0.22, 0.3, M.glass, g).userData.glow = true; fbox('z', z1, u, SP, 0.26, 0.05, 0.04, M.timber, g); fbox('z', z1, u, SP + 0.35, 0.26, 0.02, 0.02, M.beam, g); }
      awning(g, 'z', z1, -0.17, SP + 0.42, 0.6, 0.09, 0.08, M.cloth5, M.cloth4, 6); hangSign(g, 'z', z1, 0.46, SP + 0.46, M.gold);
      sWin(g, 'x', w / 2, zc, SP + 0.14, 0.1, 0.22, 'flat', { lit: r() < 0.5, sm: M.shut[0] });
      const yt = balTop(g, 0, zc, w, d, H1 + 0.03, 'zx', 0.05); for (const px of [-0.38, -0.12, 0.38]) planter(g, px, zc + 0.04, 0.06, 0.09, H1 + 0.05);
      obox(0.012, 0.14, 0.012, M.beam, 0.15, H1 + 0.05, zc, g); const ps = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.04, 6, 1, true), M.cloth); ps.position.set(0.15, H1 + 0.2, zc); g.add(ps); void yt;
      obox(0.16, 0.025, 0.08, M.timber, 0.15, H1 + 0.08, zc, g);
    } else {
      for (let i = 0; i < 3; i++) { const u = -0.32 + i * 0.32; pane('z', z1, u, SP, 0.24, 0.34, M.shade, g); arcHead('z', z1, u, SP + 0.34, 0.24, M.shade, g); fbox('z', z1, u, SP + 0.34 + 0.11, 0.035, 0.04, 0.014, M.trim, g); }
      for (const u of [-0.48, -0.16, 0.16, 0.48]) fbox('z', z1, Math.max(-0.47, Math.min(0.47, u)), SP, 0.05, 0.52, 0.014, M.stoneDk, g);
      for (let i = 0; i < 3; i++) obox(0.06, 0.05, 0.05, M.timber, -0.36 + i * 0.05, 0, z1 + 0.04, g); obox(0.04, 0.12, 0.04, M.iron, 0.2, 0, z1 + 0.04, g); obox(0.1, 0.03, 0.04, M.iron, 0.2, 0.12, z1 + 0.04, g);
      solGable(g, 0, zc, w, d, H1 + 0.03, 0.11, 'x', M.tileOld, wm, 0.02); solChimney(g, -0.3, zc, H1 + 0.04, 0.1, M.soot);
    }
    if (r() < 0.5) weeds(g, 'z', z1, 0, H1 + 0.03, 0.8, r);
  },
  // a garden or a small square (a corner lot under every street's ray: nothing above a man's height): v1 a fountain and its
  // benches, planters round it; v2 a kitchen garden, its beds and a well; v3 a paved yard of a fountain, trees in tubs and a
  // bust on its column
  garden(S, g, r, seed) {
    const M = SOL(), v = ((seed - 1) % 3) + 1;
    obox(1.0, 0.014, 1.0, v === 2 ? M.stoneOld : M.stoneDk, 0, 0, 0, g);
    obox(1.0, 0.14, 0.03, M.stone, 0, 0, -0.485, g); obox(0.03, 0.14, 0.98, M.stone, -0.485, 0, 0, g); obox(1.0, 0.02, 0.04, M.trim, 0, 0.14, -0.485, g); obox(0.04, 0.02, 0.98, M.trim, -0.485, 0.14, 0, g);
    for (const [px, pz] of [[0.46, 0.46], [-0.46, 0.46], [0.46, -0.46], [0.1, 0.46], [0.46, 0.1]]) { obox(0.05, 0.22, 0.05, M.stone, px, 0, pz, g); obox(0.07, 0.02, 0.07, M.trim, px, 0.22, pz, g); }
    // its railings on the streets' sides (a low wall, iron bars to a man's chest: the sim walls the lot, and you see why)
    for (const f of ['z', 'x']) { const at = 0.46; fbox(f, at - 0.03, 0, 0, 0.92, 0.05, 0.03, M.stone, g); fbox(f, at - 0.03, 0, 0.19, 0.92, 0.012, 0.012, M.iron, g, 0.009);
      for (let i = 0; i < 14; i++) { const u = -0.44 + i * 0.068; fbox(f, at - 0.03, u, 0.05, 0.008, 0.15, 0.008, M.iron, g, 0.011); } }
    if (v === 2) {
      for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) { const bx = -0.3 + i * 0.2, bz = -0.2 + j * 0.34; obox(0.14, 0.03, 0.26, M.patch, bx, 0, bz, g); for (let k = 0; k < 3; k++) shrub(g, bx, bz - 0.08 + k * 0.08, 0.06 + r() * 0.05, 0.03, r() < 0.3 ? M.flower2 : M.leaf2, 0.07); }
      const wl = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.065, 0.1, 8, 1, true), M.stone); wl.position.set(0.36, 0.05, -0.34); g.add(wl); obox(0.08, 0.008, 0.08, M.water, 0.36, 0.08, -0.34, g);
      for (const s of [-1, 1]) obox(0.012, 0.2, 0.012, M.iron, 0.36 + s * 0.06, 0.1, -0.34, g); obox(0.14, 0.014, 0.014, M.iron, 0.36, 0.29, -0.34, g);
      return;
    }
    // the fountain: an octagon, its basin and a column with a bowl
    const fx = v === 1 ? 0 : 0.12, fz = v === 1 ? 0 : 0.08;
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.21, 0.07, 8, 1, true), M.stone); rim.position.set(fx, 0.035, fz); g.add(rim); obox(0.32, 0.01, 0.32, M.water, fx, 0.05, fz, g);
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, 0.16, 6, 1, true), M.stone); col.position.set(fx, 0.08, fz); g.add(col);
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.03, 0.04, 8), M.stone); bowl.position.set(fx, 0.18, fz); g.add(bowl); obox(0.03, 0.05, 0.03, M.verd, fx, 0.2, fz, g);
    if (v === 1) { for (const [bx, bz, rot] of [[0, -0.33, 0], [0, 0.33, 0], [-0.33, 0, 1], [0.33, 0, 1]]) { const b = obox(rot ? 0.06 : 0.22, 0.05, rot ? 0.22 : 0.06, M.stone, bx, 0, bz, g); void b; }
      for (const [px, pz] of [[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]]) planter(g, px, pz, 0.09, 0.15); }
    else { for (const [px, pz] of [[-0.3, -0.3], [-0.3, 0.25], [0.32, -0.3]]) { obox(0.09, 0.07, 0.09, M.timber, px, 0, pz, g); shrub(g, px, pz, 0.2, 0.07, M.leaf, 0.14); }
      obox(0.05, 0.16, 0.05, M.stone, -0.1, 0, -0.2, g); const bu = new THREE.Mesh(new THREE.OctahedronGeometry(0.035, 0), M.stoneDk); bu.position.set(-0.1, 0.2, -0.2); g.add(bu); obox(0.22, 0.05, 0.06, M.stone, 0.3, 0, 0.32, g); }
  },
  // a market (a lot of the market rows round the Basin: low by the plan's rule 9): v1 a loggia of columns under a hip on
  // the street, stalls under canopies behind it; v2 a row of stalls, each its trestle and canopy, a fruit-seller's barrows
  market(S, g, r, seed) {
    const M = SOL(), v = ((seed - 1) % 2) + 1, z0 = ZB + 0.03, z1 = 0.42, zc = (z0 + z1) / 2, d = z1 - z0;
    obox(1.0, 0.014, 1.0, M.stoneDk, 0, 0, 0, g);
    const stall = (x, z, c1, c2, h = 0.44) => { for (const [px, pz] of [[-0.12, -0.08], [0.12, -0.08], [-0.12, 0.08], [0.12, 0.08]]) obox(0.014, h, 0.014, M.beam, x + px, 0, z + pz, g);
      obox(0.26, 0.05, 0.14, M.timber, x, 0.14, z + 0.02, g); for (let i = 0; i < 3; i++) obox(0.06, 0.03, 0.06, [M.fruit, M.fruit2, M.cloth4, M.flower2, M.cloth][Math.floor(r() * 5)], x - 0.08 + i * 0.08, 0.19, z + 0.02, g);
      for (let i = 0; i < 4; i++) { const cv = box(0.07, 0.012, 0.22, i % 2 ? c2 : c1, x - 0.105 + i * 0.07, h, z, g); cv.rotation.x = 0.16; } };
    const cols = [[M.cloth, M.cloth4], [M.cloth2, M.cloth4], [M.cloth3, M.cream], [M.cloth5, M.cloth4]];
    // the back: crates and sacks; the middle: stalls under the canopies (under a man's height and a half)
    for (let i = 0; i < 4; i++) { obox(0.07, 0.06, 0.07, M.timber, -0.36 + i * 0.22, 0, -0.38, g); obox(0.06, 0.05, 0.06, M.cloth4, -0.3 + i * 0.22, 0, -0.3, g); }
    for (let i = 0; i < 3; i++) stall(-0.3 + i * 0.3, 0, ...cols[(i + seed) % 4], 0.46);
    if (v === 1) {
      for (let i = 0; i < 6; i++) solColumn(g, -0.42 + i * 0.168, z1 - 0.04, 0.5, 0.024, true, 0.0);
      for (let i = 0; i < 6; i++) solColumn(g, -0.42 + i * 0.168, z0 + 0.04, 0.5, 0.024, true, 0.0);
      obox(0.98, 0.07, d, M.trim, 0, 0.575, zc, g); hip(g, 0, zc, 0.98, d, 0.645, 0.12, M.tile, 0.02);
      for (let i = 0; i < 2; i++) stall(-0.2 + i * 0.4, zc, ...cols[(i + seed + 1) % 4], 0.4);
    } else { for (let i = 0; i < 3; i++) stall(-0.3 + i * 0.3, zc + 0.02, ...cols[(i + seed + 2) % 4], 0.5);
      for (const bx of [-0.42, 0.42]) { obox(0.1, 0.06, 0.16, M.timber, bx, 0.06, z1 - 0.02, g); const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.015, 8), M.beam); wh.rotation.z = Math.PI / 2; wh.position.set(bx + 0.06, 0.05, z1 - 0.02); g.add(wh); obox(0.08, 0.03, 0.12, M.fruit, bx, 0.12, z1 - 0.02, g); } }
  },
  // a house of three storeys on its street (the second row of a block): its front range three storeys under a cornice
  // (or a balustrade), a two-storey range behind it under a hip, a back range of two. v1 stone, arched shops, a balcony at
  // the piano nobile, pediments; v2 ochre over rustication, shutters, flower boxes; v3 rose, its top floor a loggia; v4
  // stone with pilasters under a balustrade, its ground floor a doorway and windows
  house(S, g, r, seed) {
    const M = SOL(), v = ((seed - 1) % 4) + 1, z0 = ZB + 0.03, z1 = 0.4, zc = (z0 + z1) / 2, d = z1 - z0, w = 0.94;
    obox(1.0, 0.014, 0.495 - z1, M.stoneDk, 0, 0, (z1 + 0.495) / 2, g);
    kerb(g, r, z1); backRange(g, r, 0, -0.34, w, 0.28, 2, 'deck', v === 2 ? M.ochre : M.stoneDk);
    backRange(g, r, 0, 0, w, 0.25, 2, 'hip', [M.stone, M.ochre, M.rose, M.stone][v - 1], { rise: 0.2, rm: M.tileOld });
    const o = [
      { m: M.stone, ground: 'shop', door: 0.06, piano: 'ped', upper: 'seg', bal: 'mid', box: 0.3, lit: 0.35, weeds: true },
      { m: M.ochre, mg: M.stone, rust: true, ground: 'shop', door: -0.3, dk: 'arch', piano: 'seg', upper: 'flat', box: 0.5, shutP: 0.4, lit: 0.3, wash: 'z' },
      { m: M.rose, mg: M.stone, ground: 'arch', door: 0, dk: 'arch', piano: 'arch', upper: 'flat', box: 0.35, lit: 0.35, bal: 'mid' },
      { m: M.stone, ground: 'door', door: 0.0, dk: 'ped', piano: 'ped', upper: 'seg', pil: true, top: 'bal', lit: 0.3, board: 0.08, shutP: 0.35 },
    ][v - 1];
    if (v === 3) {
      // two storeys and a loggia over them: four columns, its roof a terrace
      solRange(g, r, 0, zc, w, d, 2, { ...o, top: 'none' });
      const y = sTop(2); obox(w + 0.03, 0.03, d + 0.03, M.trim, 0, y - 0.015, zc, g); obox(w, 0.02, d - 0.05, M.rose, 0, y, zc - 0.02, g);
      obox(w, SU - 0.04, 0.04, M.rose, 0, y, z0 + 0.02, g);
      for (let i = 0; i < 5; i++) solColumn(g, -0.44 + i * 0.22, z1 - 0.03, SU - 0.1, 0.018, true, y);
      for (let i = 0; i < 4; i++) { const u = -0.33 + i * 0.22; sWin(g, 'z', z0 + 0.04, u, y + 0.08, 0.1, 0.24, 'flat', { lit: r() < 0.4 }); }
      obox(w + 0.04, 0.05, d + 0.04, M.trim, 0, y + SU - 0.06, zc, g); obox(w + 0.02, 0.02, d + 0.02, M.trimDk, 0, y + SU - 0.08, zc, g);
      for (let i = 0; i < 3; i++) planter(g, -0.33 + i * 0.33, z1 - 0.06, 0.05, 0.07, y);
      washing(g, 'z', z1 - 0.12, 0.1, y + 0.32, 0.5, r);
    } else {
      solRange(g, r, 0, zc, w, d, 3, o);
      if (v === 2) { obox(w + 0.04, 0.012, d - 0.04, M.lead, 0, sTop(3) + 0.02, zc, g); }
    }
  },
  // an insula: four storeys on the street (a block's third row), its front range under a hip of tile and chimneys, a flat
  // four-storey range behind, a back of three. v1 stone and rustication, pediments, a balcony; v2 sage plaster over stone,
  // shutters and washing; v3 ochre with pilasters, arched windows; v4 stone, its upper floors cream, balconies along the piano
  insula(S, g, r, seed) {
    const M = SOL(), v = ((seed - 1) % 4) + 1, z0 = ZB + 0.03, z1 = 0.4, zc = (z0 + z1) / 2, d = z1 - z0, w = 0.94;
    obox(1.0, 0.014, 0.495 - z1, M.stoneDk, 0, 0, (z1 + 0.495) / 2, g);
    kerb(g, r, z1); backRange(g, r, 0, -0.34, w, 0.25, 3, 'hip', M.stoneDk, { rise: 0.16, rm: M.tileOld });
    const mid = backRange(g, r, 0, 0, w, 0.3, 4, 'deck', [M.stone, M.sage, M.ochre, M.cream][v - 1]);
    if (r() < 0.6) { obox(0.2, 0.16, 0.14, M.timber, -0.3, mid, 0.02, g); hip(g, -0.3, 0.02, 0.2, 0.14, mid + 0.16, 0.05, M.tileOld, 0.01); }
    const o = [
      { m: M.stone, rust: true, ground: 'shop', door: 0.18, piano: 'ped', upper: 'seg', bal: 'mid', lit: 0.3, box: 0.25, weeds: true },
      { m: M.sage, mg: M.stone, ground: 'shop', door: -0.18, dk: 'arch', piano: 'seg', upper: 'flat', shutP: 0.45, lit: 0.3, wash: 'x', box: 0.3, board: 0.08 },
      { m: M.ochre, mg: M.stone, ground: 'arch', door: 0, dk: 'arch', piano: 'arch', upper: 'arch', pil: true, lit: 0.35, box: 0.2 },
      { m: M.cream, mg: M.stone, rust: true, ground: 'shop', door: 0.3, piano: 'ped', upper: 'flat', bal: 'all', lit: 0.3, box: 0.4, wash: 'z' },
    ][v - 1];
    const top = solRange(g, r, 0, zc, w, d, 4, { ...o, bands: true });
    hip(g, 0, zc, w + 0.02, d, top, 0.11, v === 2 ? M.tileDk : M.tile, 0.025);
    for (const cx of [-0.36, 0.1, 0.38].slice(0, 2 + (seed % 2))) solChimney(g, cx, zc - 0.03, top + 0.03, 0.11);
  },
  // a palazzo: five storeys (a block's back, under no street's ray), its roof a hip and chimneys (v1), a belvedere with a
  // dome at its corner (v2), a terrace of pots and a pergola behind a balustrade (v3), a front gable with an oculus (v4)
  palazzo(S, g, r, seed) {
    const M = SOL(), v = ((seed - 1) % 4) + 1, z0 = -0.2, z1 = 0.4, zc = (z0 + z1) / 2, d = z1 - z0, w = 0.94;
    obox(1.0, 0.014, 0.495 - z1, M.stoneDk, 0, 0, (z1 + 0.495) / 2, g);
    kerb(g, r, z1); backRange(g, r, 0, -0.35, w, 0.28, 4, 'deck', M.stoneDk);
    const o = [
      { m: M.stone, rust: true, ground: 'shop', door: 0, dk: 'arch', piano: 'ped', upper: 'seg', bal: 'mid', pil: true, lit: 0.3, box: 0.2 },
      { m: M.ochre, mg: M.stone, rust: true, ground: 'shop', door: -0.3, piano: 'ped', upper: 'flat', bal: 'all', lit: 0.3, shutP: 0.35, box: 0.3, wash: 'x' },
      { m: M.stone, ground: 'arch', door: 0.12, dk: 'ped', piano: 'arch', upper: 'seg', bal: 'mid', bands: true, lit: 0.35, top: 'bal', box: 0.3 },
      { m: M.rose, mg: M.stone, rust: true, ground: 'shop', door: 0.3, dk: 'arch', piano: 'seg', upper: 'flat', lit: 0.3, shutP: 0.4, board: 0.08, box: 0.35, weeds: true },
    ][v - 1];
    const top = solRange(g, r, 0, zc, w, d, 5, { bands: v !== 3, ...o });
    if (v === 1) { hip(g, 0, zc, w + 0.02, d + 0.02, top, 0.2, M.tile, 0.03); for (const [cx, cz] of [[-0.35, zc - 0.1], [0.32, zc - 0.12], [0.05, zc + 0.12]]) solChimney(g, cx, cz, top + 0.06, 0.14); }
    else if (v === 2) { hip(g, -0.12, zc, w * 0.72, d, top, 0.16, M.tile, 0.02);
      const tx = 0.3, tz = zc + 0.1, ty = top; obox(0.32, 0.26, 0.32, M.stone, tx, ty, tz, g); for (const f of ['z', 'x']) for (const s of [-0.08, 0.08]) sWin(g, f, f === 'z' ? tz + 0.16 : tx + 0.16, (f === 'z' ? tx : tz) + s, ty + 0.06, 0.06, 0.13, 'arch', { lit: r() < 0.5 });
      obox(0.35, 0.03, 0.35, M.trim, tx, ty + 0.26, tz, g); dome(g, tx, tz, 0.13, ty + 0.29, 0.04, M.copper); }
    else if (v === 3) { for (let i = 0; i < 4; i++) planter(g, -0.38 + i * 0.25, zc + 0.24, 0.07, 0.12, top); for (const [px, pz] of [[-0.35, zc - 0.1], [0.05, zc - 0.1], [-0.35, zc + 0.1], [0.05, zc + 0.1]]) obox(0.02, 0.2, 0.02, M.timber, px, top, pz, g);
      obox(0.44, 0.015, 0.24, M.beam, -0.15, top + 0.2, zc, g); for (let i = 0; i < 3; i++) obox(0.13, 0.03, 0.1, M.leaf2, -0.3 + i * 0.15, top + 0.215, zc + (r() - 0.5) * 0.1, g);
      obox(0.2, 0.16, 0.16, M.stone, 0.32, top, zc - 0.12, g); hip(g, 0.32, zc - 0.12, 0.2, 0.16, top + 0.16, 0.06, M.tileOld, 0.01); }
    else { solGable(g, 0, zc, w, d, top, 0.24, 'z', M.tile, M.rose, 0.03); const oc = new THREE.Mesh(new THREE.CircleGeometry(0.045, 8), M.dark); oc.position.set(0, top + 0.08, z1 + 0.005); g.add(oc); obox(0.12, 0.012, 0.012, M.trim, 0, top + 0.02, z1 + 0.01, g);
      solChimney(g, -0.36, zc - 0.15, top + 0.04, 0.16); solChimney(g, 0.36, zc - 0.15, top + 0.04, 0.16); }
  },
  // ── the edges (the critic's round 2): a walled cell no lot fits (a yard's edge, a signpost's corner, the trim round a
  // forecourt) is raised a unit as a dressed plinth (convert.js city, 'ϟ'), and on it what a busy city leaves at its edges,
  // each its cell (size 0.2: a unit of Luminati's), as tall as the street's ray over it allows (cityheights.js): v1 a bed
  // of herbs and flowers; v2 pots and an urn; v3 a merchant's goods (crates, sacks, jars, a barrel); v4 a well-head, its
  // iron and its bucket; v5 a shrine in its niche, a lamp lit before the figure; v6 a cypress or a bay in its tub; v7 a
  // street lamp over a bench. In the ruined blocks the cell stays a bank of rubble
  nook(S, g, r, seed) { const M = SOL(), v = ((seed - 1) % 7) + 1, w = S.size[0] - 0.012, d = S.size[1] - 0.012, soil = M.soil;
    if (v === 1) { obox(w, 0.014, d, M.trim, 0, 0, 0, g); obox(w - 0.024, 0.006, d - 0.024, soil, 0, 0.014, 0, g);
      for (let i = 0; i < 5; i++) shrub(g, (r() - 0.5) * w * 0.6, (r() - 0.5) * d * 0.6, 0.026 + r() * 0.02, 0.016, [M.leaf, M.leaf2, M.flower, M.flower2, M.leaf2][i], 0.05 + r() * 0.02); return; }
    if (v === 2) { for (const [px, pz, k] of [[-0.045, -0.04, 1], [0.04, -0.05, 0.8], [-0.04, 0.045, 0.7], [0.05, 0.04, 1.1]]) { const pt = new THREE.Mesh(new THREE.CylinderGeometry(0.026 * k, 0.018 * k, 0.04 * k, 6, 1, true), M.pot); pt.position.set(px, 0.02 * k, pz); g.add(pt);
        shrub(g, px, pz, 0.035 * k, 0.034 * k, r() < 0.4 ? M.flower : M.leaf2, 0.05 * k); } return; }
    if (v === 3) { obox(0.06, 0.05, 0.06, M.timber, -0.04, 0, -0.035, g); obox(0.05, 0.04, 0.05, M.timber, -0.035, 0.05, -0.035, g); obox(0.07, 0.025, 0.05, M.cloth4, 0.035, 0, -0.04, g); obox(0.05, 0.02, 0.04, M.cloth4, 0.03, 0.025, -0.04, g);
      for (const [px, pz] of [[0.04, 0.035], [0.065, 0.06], [0.015, 0.06]]) { const j = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.016, 0.05, 6, 1, true), M.pot); j.position.set(px, 0.025, pz); g.add(j); }
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.05, 8, 1, true), M.timber); b.position.set(-0.045, 0.025, 0.045); g.add(b); obox(0.046, 0.004, 0.046, M.beam, -0.045, 0.05, 0.045, g); return; }
    if (v === 4) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.045, 8, 1, true), M.stone); c.position.set(0, 0.0225, 0); g.add(c); obox(0.08, 0.004, 0.08, M.water, 0, 0.038, 0, g);
      { const rg = new THREE.Mesh(new THREE.RingGeometry(0.045, 0.062, 8, 1), M.trim); rg.rotation.x = -Math.PI / 2; rg.position.y = 0.046; g.add(rg); }
      for (const s of [-1, 1]) obox(0.008, 0.13, 0.008, M.iron, s * 0.05, 0.045, 0, g); obox(0.108, 0.008, 0.008, M.iron, 0, 0.175, 0, g); obox(0.016, 0.016, 0.016, M.iron, 0, 0.158, 0, g);
      obox(0.02, 0.022, 0.02, M.timber, 0.025, 0.12, 0, g); return; }
    if (v === 5) { obox(0.13, 0.03, 0.06, M.stoneDk, 0, 0, -0.04, g); obox(0.12, 0.2, 0.03, M.stone, 0, 0.03, -0.06, g); pane('z', -0.045, 0, 0.07, 0.06, 0.1, M.shade, g); arcHead('z', -0.045, 0, 0.17, 0.06, M.shade, g);
      for (const s of [-1, 1]) obox(0.014, 0.15, 0.014, M.trim, s * 0.045, 0.03, -0.04, g); obox(0.13, 0.016, 0.04, M.trim, 0, 0.18, -0.05, g); pedi('z', -0.03, 0, 0.196, 0.13, 0.04, M.trim, g, 0.0);
      statue(g, 0, -0.055, 0.08, 0.06, M.verd, 0.01); const l = obox(0.014, 0.018, 0.014, M.glass, 0.03, 0.03, -0.01, g); l.userData.glow = true;
      for (let i = 0; i < 3; i++) shrub(g, -0.04 + i * 0.04, 0.03, 0.02 + r() * 0.012, 0, i === 1 ? M.flower2 : M.flower, 0.026); return; }
    if (v === 6) { obox(0.06, 0.05, 0.06, M.timber, 0, 0, 0, g); obox(0.066, 0.008, 0.066, M.beam, 0, 0.05, 0, g); obox(0.05, 0.004, 0.05, soil, 0, 0.05, 0, g);
      if (seed % 2) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.3, 6), M.leaf); c.position.set(0, 0.055 + 0.15, 0); g.add(c); }
      else { obox(0.008, 0.12, 0.008, M.beam, 0, 0.05, 0, g); shrub(g, 0, 0, 0.13, 0.15, M.leaf2, 0.12); } return; }
    // v7: a lamp over a bench
    obox(0.016, 0.3, 0.016, M.iron, 0.05, 0, -0.05, g); obox(0.026, 0.008, 0.026, M.iron, 0.05, 0.3, -0.05, g); const l = obox(0.024, 0.034, 0.024, M.glass, 0.05, 0.308, -0.05, g); l.userData.glow = true; obox(0.032, 0.008, 0.032, M.iron, 0.05, 0.342, -0.05, g);
    obox(0.15, 0.012, 0.05, M.stone, -0.01, 0.035, 0.03, g); for (const s of [-1, 1]) obox(0.02, 0.035, 0.04, M.stoneDk, -0.01 + s * 0.055, 0, 0.03, g);
    planter(g, -0.06, -0.05, 0.04, 0.06);
  },
  // ── the ruins (the empty quarters and the dead lots: these stay fallen) ──
  // a tenement as the old kit had it, its top storey lost and ragged (v3), kept for the empty quarters' edges
  tenement(S, g, r) {
    const M = SOL(), w = 0.96, d = 0.96;
    obox(w + 0.04, 0.06, d + 0.04, M.plinth, 0, 0, 0, g); obox(w, SOL_ST, d, M.stoneOld, 0, 0.06, 0, g); obox(w + 0.03, 0.03, d + 0.03, M.trim, 0, 0.06 + SOL_ST - 0.015, 0, g);
    for (const f of ['z', 'x']) for (let i = 0; i < 3; i++) sWin(g, f, f === 'z' ? d / 2 : w / 2, -0.32 + i * 0.32, 0.12, 0.15, 0.24, 'arch', { lit: r() < 0.15 });
    const yb = 0.06 + SOL_ST; obox(w + 0.04, SOL_ST, d + 0.04, M.timber, 0, yb, 0, g);
    for (const f of ['z', 'x']) for (let i = 0; i < 3; i++) sWin(g, f, (f === 'z' ? d : w) / 2 + 0.02, -0.32 + i * 0.32, yb + 0.12, 0.12, 0.2, 'none', { lit: r() < 0.25, shut: r() < 0.3 ? 2 : 0 });
    const y = yb + SOL_ST; solRagged(g, r, -w / 2, d / 2, w / 2, d / 2, y, 0.04, 0.3, M.timber); solRagged(g, r, w / 2, -d / 2, w / 2, d / 2, y, 0.04, 0.3, M.timber); obox(w - 0.06, 0.02, d - 0.06, M.lead, 0, y, 0, g);
  },
  // a shell: the empire's stone standing roofless, its storeys gone to a ragged line, its arched windows open on the sky,
  // the pilasters still on it, rubble and a tree inside. v1 two storeys at the back, v2 one, low all round, v3 a tall corner
  shell(S, g, r, seed) {
    const M = SOL(), v = ((seed - 1) % 3) + 1, w = 0.96, d = 0.96, top = v === 1 ? 2 * SOL_ST : v === 2 ? SOL_ST * 0.6 : 3 * SOL_ST, front = v === 3 ? SOL_ST * 0.45 : v === 2 ? SOL_ST * 0.35 : SOL_ST * 0.7;
    obox(w, 0.03, d, M.rubble, 0, 0, 0, g);
    solRagged(g, r, -w / 2, -d / 2 + 0.03, w / 2, -d / 2 + 0.03, 0.03, top * 0.6, top, M.stoneOld, 0.06);
    solRagged(g, r, -w / 2 + 0.03, -d / 2, -w / 2 + 0.03, d / 2, 0.03, top * 0.4, top, M.stoneOld, 0.06);
    solRagged(g, r, -w / 2, d / 2 - 0.03, w / 2, d / 2 - 0.03, 0.03, front * 0.4, front, M.stoneOld, 0.06);
    solRagged(g, r, w / 2 - 0.03, -d / 2, w / 2 - 0.03, d / 2, 0.03, front * 0.4, front, M.stoneOld, 0.06);
    for (const f of ['z', 'x']) for (let i = 0; i < 3; i++) if (front > 0.2) sWin(g, f, (f === 'z' ? d : w) / 2, -0.3 + i * 0.3, front * 0.3, 0.12, Math.min(0.16, front * 0.4), 'arch', { lit: false });
    for (const f of ['z', 'x']) for (const u of [-0.45, 0.45]) if (front > 0.2) fbox(f, (f === 'z' ? d : w) / 2, u, 0.03, 0.035, front * 0.38, 0.012, M.trim, g);
    if (v === 3) obox(0.3, top, 0.3, M.stoneOld, -w / 2 + 0.15, 0.03, -d / 2 + 0.15, g);
    solRubble(g, r, 0.1, 0.05, 0.26, 5); solRubble(g, r, -0.2, 0.25, 0.18, 3);
    if (r() < 0.6) { shrub(g, -0.15, -0.15, 0.3, 0.2, M.leaf, 0.34); obox(0.03, 0.26, 0.03, M.beam, -0.15, 0.03, -0.15, g); }
    for (let k = 0; k < 2; k++) { const b = box(0.6, 0.03, 0.035, M.beam, (r() - 0.5) * 0.3, 0.05 + r() * 0.1, (r() - 0.5) * 0.3, g); b.rotation.set(0, r() * 3, 0.3); }
  },
  // one storey, fallen: v3 a yard wall round a timber shed and a heap (the empty quarters' lots); v1, v2 kept for the old ids
  low(S, g, r, seed) {
    const M = SOL(), v = ((seed - 1) % 3) + 1, w = 0.96, d = 0.96, h = SOL_ST * 0.72;
    if (v !== 3) { obox(w, h, d, M.stoneOld, 0, 0, 0, g); hip(g, 0, 0, w, d, h, 0.1, M.tileOld, 0.02); sDoor(g, 'z', d / 2, -0.2, 0.18, 0.24, 'flat', 0); return; }
    solRagged(g, r, -w / 2, d / 2 - 0.03, w / 2, d / 2 - 0.03, 0, 0.12, 0.24, M.stoneDk); solRagged(g, r, w / 2 - 0.03, -d / 2, w / 2 - 0.03, d / 2, 0, 0.12, 0.24, M.stoneDk);
    solRagged(g, r, -w / 2, -d / 2 + 0.03, w / 2, -d / 2 + 0.03, 0, 0.12, 0.24, M.stoneDk); solRagged(g, r, -w / 2 + 0.03, -d / 2, -w / 2 + 0.03, d / 2, 0, 0.12, 0.24, M.stoneDk);
    obox(0.4, h * 0.75, 0.34, M.timber, -0.2, 0, -0.2, g); solGable(g, -0.2, -0.2, 0.42, 0.36, h * 0.75, 0.08, 'x', M.tileOld, M.timber, 0.02);
    solRubble(g, r, 0.2, 0.15, 0.3, 5);
  },
  // a broken column of the Via's colonnades (presentation, on the blocks' edge: never on a street)
  // (nominal 1 × 1: the converter lays it on three tiles, so its drum a quarter of that)
  column(S, g, r, seed) { const h = [0.9, 0.55, 0.3, 0.7][(seed - 1) % 4]; solColumn(g, 0, 0, h, 0.25, h > 0.8); if (h > 0.8) { obox(0.62, 0.06, 0.62, SOL().trim, 0, h + 0.07, 0, g); } if (h < 0.8) solRubble(g, r, 0.3, 0.2, 0.3, 2); },
  // the walls' parapet, laid along the raised wall (convert.js raises the wall's own cells): merlons on a coping, ten tiles a piece
  curtain(S, g, r) { const M = SOL(); obox(1.0, 0.04, 1.0, M.trim, 0, 0, 0, g); for (const z of [-0.42, 0.42]) for (let i = 0; i < 5; i++) if (r() > 0.12) obox(0.12, 0.1, 0.16, M.stone, -0.4 + i * 0.2, 0.04, z, g); },
  // a wall tower: a square drum on the wall, crenellated, an arrow slit on each seen face
  tower(S, g, r) { const M = SOL(); obox(0.96, 1.05, 0.96, M.stone, 0, 0, 0, g); obox(1.0, 0.05, 1.0, M.trim, 0, 1.05, 0, g); crenels(g, { m: M }, 1.0, 1.0, 1.1, M.stone, 0.16);
    for (const f of ['z', 'x']) { pane(f, 0.48, 0, 0.6, 0.06, 0.2, M.dark, g); fbox(f, 0.48, 0, 0.3, 1.0, 0.03, 0.02, M.trim, g); } },
  // a gatehouse: two towers either side of the way and an arch over it (the way six tiles wide under it, walked), its
  // span along x; the arch's soffit high enough to walk under, a portcullis's teeth raised in it
  // (nominal 1 × 1 over a gate's sixteen tiles of wall: the towers' inner faces four tiles either side of the way's middle)
  gatehouse(S, g, r) { const M = SOL();
    for (const sx of [-1, 1]) { const t = new THREE.Group(); t.position.x = sx * 0.375; g.add(t); box(0.25, 1.15, 1.0, M.stone, 0, 0, 0, t); box(0.27, 0.05, 1.02, M.trim, 0, 1.15, 0, t); for (let k = 0; k < 4; k++) box(0.08, 0.1, 0.16, M.stone, 0, 1.2, -0.4 + k * 0.27, t); sWin(t, 'z', 0.5, 0, 0.7, 0.04, 0.16, 'arch', { lit: r() < 0.4 }); }
    box(0.52, 0.34, 1.0, M.stone, 0, 0.66, 0, g); box(0.54, 0.04, 1.02, M.trim, 0, 1.0, 0, g); obox(0.4, 0.05, 0.02, M.trim, 0, 0.62, 0.51, g); for (let i = 0; i < 5; i++) box(0.012, 0.08, 0.012, M.iron, -0.2 + i * 0.1, 0.58, 0.45, g);
    for (const sx of [-1, 1]) { obox(0.06, 0.34, 0.01, M.cloth, sx * 0.375, 0.6, 0.505, g); obox(0.06, 0.02, 0.02, M.gold, sx * 0.375, 0.94, 0.505, g); } },
  // the imperial arch (the Tidemark's way out, east): the empire's triumphal arch, three bays, an attic, columns on its face
  arch(S, g, r) { const M = SOL();
    for (const sx of [-1, 1]) { box(0.25, 0.92, 1.0, M.stone, sx * 0.375, 0, 0, g); for (const dz of [-0.3, 0.3]) solColumn(g, sx * 0.375, dz + (dz > 0 ? 0.24 : -0.24), 0.8, 0.03); }
    box(1.0, 0.32, 1.0, M.stone, 0, 0.92, 0, g); box(1.04, 0.05, 1.04, M.trim, 0, 1.24, 0, g); box(0.02, 0.12, 0.4, M.stoneDk, 0.51, 1.02, 0, g);
    for (let i = 0; i < 6; i++) box(0.04, 0.12, 0.04, M.bronze, 0, 1.29, -0.25 + i * 0.1, g); },
  // the breach: the wall's broken ends, stepping down to a slope of its own rubble
  breach(S, g, r) { const M = SOL(); for (let i = 0; i < 4; i++) box(0.24, 0.7 - i * 0.16, 1.0, M.stone, -0.36 + i * 0.22, 0, 0, g); solRubble(g, r, 0.1, 0.1, 0.4, 7); },
  // the Great Beacon (world doc §3.9): the empire's lighthouse on the Mere, ten storeys of the pale stone tapering over a
  // rusticated base, its corners buttressed, a gallery on brackets and its lamp-room glazed: the one lamp the Guild has
  // never let go out (it lights with the world's glass at dusk), straight up the screen from the Basin
  beacon(S, g, r) { const M = SOL(), H = 10 * SOL_ST;
    box(1.0, 0.16, 1.0, M.plinth, 0, 0, 0, g); box(0.92, 0.6, 0.92, M.stoneDk, 0, 0.16, 0, g); for (const k of [0.3, 0.5, 0.7]) { pane('z', 0.46, 0, 0.16 + k * 0.6, 0.92, 0.008, M.shade, g); pane('x', 0.46, 0, 0.16 + k * 0.6, 0.92, 0.008, M.shade, g); }
    const sh = new THREE.CylinderGeometry(0.3 * Math.SQRT2, 0.42 * Math.SQRT2, H - 0.6, 4, 1); sh.rotateY(Math.PI / 4); sh.translate(0, 0.76 + (H - 0.6) / 2, 0); g.add(new THREE.Mesh(sh, M.stone));
    for (const [x, z] of [[-0.42, -0.42], [0.42, -0.42], [-0.42, 0.42], [0.42, 0.42]]) { const b = box(0.12, 1.6, 0.12, M.stoneDk, x * 0.98, 0.76, z * 0.98, g); void b; }
    for (let k = 2; k < 10; k++) { const s = 0.88 - k * 0.026, y = 0.12 + k * SOL_ST; box(s, 0.025, s, M.trim, 0, y, 0, g); if (k % 2 === 0) for (const f of ['z', 'x']) sWin(g, f, s / 2, 0, y + 0.12, 0.07, 0.2, 'arch', { lit: r() < 0.5 }); }
    sDoor(g, 'z', 0.46, 0, 0.18, 0.4, 'arch', 0.16);
    const yg = 0.12 + H; box(0.86, 0.06, 0.86, M.trim, 0, yg, 0, g); for (let i = 0; i < 6; i++) for (const f of ['z', 'x']) fbox(f, 0.43, -0.36 + i * 0.144, yg + 0.06, 0.02, 0.1, 0.02, M.trim, g); box(0.88, 0.02, 0.88, M.trim, 0, yg + 0.16, 0, g);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; box(0.03, 0.34, 0.03, M.iron, Math.cos(a) * 0.24, yg + 0.06, Math.sin(a) * 0.24, g); }
    const lr = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.3, 6, 1, true), M.glass); lr.userData.glow = true; lr.position.set(0, yg + 0.22, 0); g.add(lr);
    const cp = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.26, 6), M.copper); cp.position.set(0, yg + 0.53, 0); g.add(cp); box(0.03, 0.14, 0.03, M.gold, 0, yg + 0.64, 0, g); },
  // the Dry Basin: the empire's great fountain at the crossing of the Via and the Cardo, dry since the aqueduct broke: a
  // stepped octagon whose rim people sit on, its floor of cracked grit, four bronze beasts that spouted into it, and in its
  // middle two tiers of bowls on a pedestal under the Sun-bearer, the empire holding up its sun (size 2 × 2: its own scale)
  basin(S, g, r) { const M = SOL();
    const cyl = (rad, rad2, h, y, m, seg = 8, open = false) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad2, h, seg, 1, open), m); c.rotation.y = Math.PI / 8; c.position.y = y + h / 2; g.add(c); return c; };
    // the steps, the basin's wall and its rim (a seat, 1.2 of Luminati's units up), its floor sunk inside it
    cyl(1.0, 1.0, 0.04, 0, M.plinth); cyl(0.96, 0.98, 0.05, 0.04, M.stoneDk); cyl(0.9, 0.9, 0.14, 0.09, M.stone, 8, true); cyl(0.82, 0.82, 0.12, 0.11, M.stoneDk, 8, true);
    { const rg = new THREE.Mesh(new THREE.RingGeometry(0.8, 0.94, 8, 1), M.trim); rg.rotation.x = -Math.PI / 2; rg.rotation.z = Math.PI / 8; rg.position.y = 0.235; g.add(rg); }
    cyl(0.82, 0.82, 0.02, 0.09, M.rubble); for (let i = 0; i < 7; i++) { const c = box(0.02 + r() * 0.03, 0.006, 0.2 + r() * 0.25, M.shade, (r() - 0.5) * 1.1, 0.11, (r() - 0.5) * 1.1, g); c.rotation.y = r() * 3; }
    for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + Math.PI / 4, x = Math.cos(a) * 0.62, z = Math.sin(a) * 0.62; obox(0.12, 0.16, 0.12, M.stone, x, 0.11, z, g); const b = new THREE.Mesh(new THREE.OctahedronGeometry(0.06, 0), M.verd); b.scale.set(1, 0.8, 1.4); b.position.set(x, 0.32, z); b.rotation.y = -a; g.add(b); obox(0.035, 0.04, 0.035, M.verd, x * 0.94, 0.34, z * 0.94, g); }
    // the tiers and the figure a little under half (a man stands to its upper bowl), on the basin's floor
    const cg = new THREE.Group(); cg.scale.setScalar(0.46); cg.position.y = 0.11 - 0.23 * 0.46; g.add(cg);
    const cyc = (rad, rad2, h, y, m) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad2, h, 8, 1, false), m); c.rotation.y = Math.PI / 8; c.position.y = y + h / 2; cg.add(c); return c; };
    cyc(0.3, 0.34, 0.3, 0.23, M.stone); cyc(0.5, 0.38, 0.07, 0.53, M.stone); cyc(0.46, 0.46, 0.012, 0.6, M.rubble);
    cyc(0.1, 0.14, 0.3, 0.6, M.stone); cyc(0.26, 0.16, 0.05, 0.9, M.stone); obox(0.1, 0.1, 0.1, M.stoneDk, 0, 0.95, 0, cg);
    // the Sun-bearer: a robed figure, both arms up, the sun's disc held over its head (bronze gone green, the disc's gilt worn)
    const fb = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.09, 0.34, 6, 1, true), M.verd); fb.position.set(0, 1.22, 0); cg.add(fb);
    const hd = new THREE.Mesh(new THREE.OctahedronGeometry(0.045, 0), M.verd); hd.position.set(0, 1.44, 0); cg.add(hd);
    for (const s of [-1, 1]) { const a = box(0.03, 0.2, 0.03, M.verd, s * 0.06, 1.33, 0, cg); a.rotation.z = -s * 0.35; }
    const sg = new THREE.Group(); sg.position.set(0, 1.62, 0); sg.rotation.y = Math.PI / 4; cg.add(sg);
    const sun = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.02, 12), M.gold); sun.rotation.x = Math.PI / 2; sg.add(sun);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2, ray = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.07, 0.012), M.gold); ray.position.set(Math.cos(a) * 0.15, Math.sin(a) * 0.15, 0); ray.rotation.z = a - Math.PI / 2; sg.add(ray); }
    solRubble(g, r, -0.5, 0.3, 0.12, 3); },
  // the aqueduct where it runs into its street: piers and arches along x, its channel on top (nominal ten tiles a piece)
  aqueduct(S, g, r) { const M = SOL(); for (const sx of [-0.4, 0, 0.4]) obox(0.1, 0.62, 0.9, M.stone, sx, 0, 0, g); obox(1.0, 0.16, 0.96, M.stone, 0, 0.62, 0, g); obox(1.0, 0.05, 0.3, M.dark, 0, 0.78, 0, g); obox(1.02, 0.03, 1.0, M.trim, 0, 0.6, 0, g);
    for (const sx of [-0.2, 0.2]) arcHead('z', 0.48, sx, 0.44, 0.3, M.stone, g, 0.0); weeds(g, 'z', 0.48, 0, 0.78, 0.9, r, 4); },
  // the Long Quay's posts and a bollard or two, along its edges over the mud (the deck is the ground's)
  quay(S, g, r) { const M = SOL(); for (let i = 0; i < 10; i++) for (const sx of [-0.21, 0.21]) obox(0.035, 0.3, 0.035, M.beam, sx, -0.1, -0.45 + i * 0.1, g); obox(0.05, 0.06, 0.05, M.iron, 0.18, 0.02, 0.1, g);
    obox(0.02, 0.4, 0.02, M.iron, 0.21, 0.0, -0.3, g); const l = obox(0.04, 0.06, 0.04, M.glass, 0.21, 0.4, -0.3, g); l.userData.glow = true; },
  // Wenna Pike's punt at the quay's end (the Mere Tower's way out in person)
  punt(S, g, r) { const M = SOL(); box(0.9, 0.05, 0.95, M.timber, 0, 0, 0, g); box(0.96, 0.035, 0.05, M.beam, 0, 0.05, 0.46, g); box(0.96, 0.035, 0.05, M.beam, 0, 0.05, -0.46, g); const p = box(0.04, 0.8, 0.04, M.beam, 0.3, 0.05, 0.1, g); p.rotation.x = 0.4; },
  // the coach stand: the Guild's coaching shelter, a hip of tile on six stone columns, the coach waiting under it with its
  // lamps, the board of the Guild's stops (size 1 × 0.6)
  coach(S, g, r) { const M = SOL(), [w, d] = solWD(S);
    obox(w, 0.03, d, M.stoneDk, 0, 0, 0, g);
    for (const x of [-0.44, 0, 0.44]) for (const z of [-0.24, 0.24]) solColumn(g, x, z, 0.36, 0.022, true, 0.03);
    obox(w, 0.04, d, M.trim, 0, 0.465, 0, g); hip(g, 0, 0, w, d, 0.505, 0.07, M.tile, 0.02);
    obox(0.42, 0.18, 0.22, M.cloth2, -0.05, 0.08, 0, g); obox(0.44, 0.02, 0.24, M.gold, -0.05, 0.26, 0, g); obox(0.4, 0.04, 0.2, M.beam, -0.05, 0.28, 0, g);
    for (const s of [-1, 1]) { const l = obox(0.03, 0.04, 0.03, M.glass, -0.05 + s * 0.2, 0.25, 0.12, g); l.userData.glow = true; }
    pane('z', 0.112, -0.05, 0.12, 0.12, 0.1, M.dark, g);
    for (const [x, z] of [[-0.2, 0.12], [0.1, 0.12], [-0.2, -0.12], [0.1, -0.12]]) { const wl = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.02, 10), M.beam); wl.rotation.x = Math.PI / 2; wl.position.set(x, 0.07, z); g.add(wl); }
    obox(0.012, 0.2, 0.012, M.beam, 0.28, 0.03, 0.06, g); obox(0.04, 0.04, 0.012, M.trim, 0.2, 0.2, 0.06, g);
    obox(0.26, 0.2, 0.02, M.board, 0.34, 0.12, 0.25, g); for (let i = 0; i < 4; i++) pane('z', 0.26, 0.34, 0.15 + i * 0.04, 0.2, 0.012, M.cream, g, 0.002); },
  // a signpost: a post and three arms
  signpost(S, g, r) { const M = SOL(); box(0.025, 0.34, 0.025, M.beam, 0, 0, 0, g); for (const [y, a] of [[0.3, 0.3], [0.25, -0.5], [0.2, 1.2]]) { const b = box(0.16, 0.035, 0.012, M.patch, 0.06, y, 0, g); b.rotation.y = a; } },
  // a muster post: a numbered board on a post where groups gather
  musterpost(S, g, r) { const M = SOL(); box(0.12, 0.3, 0.12, M.beam, 0, 0, 0, g); box(0.6, 0.12, 0.05, M.patch, 0, 0.26, 0.08, g); box(0.24, 0.05, 0.06, M.trim, 0, 0.29, 0.1, g); },
  // ── the places (each its footprint, built to it: `size`; the door on +z in the middle, or turned for +x and built mirrored) ──
  // the Lamphall (the tavern: the Lantern Guild's mother-house at the Beacon's foot): a hall of three storeys over a
  // rusticated base, a portico of six columns two storeys high under a pediment with the Guild's lamp gilt in it, wings
  // under balustrades and urns, a glazed lantern on an octagonal drum over the middle (the lamps the hall is named for,
  // lit at dusk), its great lamp-standards either side of the steps, the Guild's amber banners
  lamphall(S, g, r) { const M = SOL(), [w, d] = solWD(S), zf = d / 2, cw = 1.36, ww = (w - cw) / 2;
    const zb = zf - 0.34;  // (the hall's face, the portico before it)
    for (const s of [-1, 1]) { const x = s * (cw / 2 + ww / 2), dw = d - 0.08;
      const t = solRange(g, r, x, -0.04, ww, dw, 3, { m: M.stone, rust: true, ground: 'arch', piano: 'ped', upper: 'seg', pil: true, top: 'cornice', lit: 0.65, box: 0, shutP: 0, board: 0, noShut: true, faces: 'zx' });
      hip(g, x, -0.04, ww, dw, t, 0.36, M.tile, 0.04); solChimney(g, x + s * 0.25, -0.6, t + 0.12, 0.26); solChimney(g, x - s * 0.2, 0.3, t + 0.12, 0.2);
      obox(0.12, 0.6, 0.01, M.guild, x, sTop(1) + 0.08, -0.04 + dw / 2 + 0.012, g); obox(0.14, 0.03, 0.02, M.gold, x, sTop(1) + 0.68, -0.04 + dw / 2 + 0.012, g); obox(0.05, 0.05, 0.004, M.cloth, x, sTop(1) + 0.4, -0.04 + dw / 2 + 0.018, g); }
    const zc = (zb + -d / 2) / 2, dc = zb + d / 2;
    const top = solRange(g, r, 0, zc, cw, dc, 3, { m: M.stone, ground: 'arch', door: 0, dk: 'arch', piano: 'arch', upper: 'seg', bands: true, top: 'cornice', lit: 0.7, box: 0, shutP: 0, board: 0, noShut: true, faces: 'z' });
    obox(cw - 0.06, 0.18, dc - 0.06, M.stone, 0, top, zc, g); obox(cw - 0.02, 0.03, dc - 0.02, M.trim, 0, top + 0.18, zc, g); hip(g, 0, zc, cw - 0.1, dc - 0.1, top + 0.21, 0.14, M.lead, 0.0);
    // the lantern: an octagonal drum glazed, its copper dome
    const ly = top + 0.21 + 0.06, lv = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.26, 8, 1, true), M.stone); lv.position.set(0, ly + 0.13, zc); g.add(lv);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + Math.PI / 8, gl = new THREE.Mesh(new THREE.PlaneGeometry(0.07, 0.16), M.glass); gl.userData.glow = true; gl.position.set(Math.sin(a) * 0.168, ly + 0.14, zc + Math.cos(a) * 0.168); gl.rotation.y = a; g.add(gl); }
    dome(g, 0, zc, 0.19, ly + 0.26, 0.02, M.copper, M.stone, true);
    // the portico: six columns on the steps, its entablature, the pediment and the Guild's lamp in it
    obox(cw + 0.1, 0.06, zf - zb + 0.02, M.stoneDk, 0, 0, (zf + zb) / 2, g); obox(cw - 0.2, 0.03, 0.12, M.stoneDk, 0, 0.06, zb + 0.08, g);
    const ch = sTop(2) - 0.12; for (let i = 0; i < 6; i++) solColumn(g, -cw / 2 + 0.1 + (i * (cw - 0.2)) / 5, zf - 0.06, ch, 0.042, true, 0.06);
    obox(cw + 0.04, 0.1, zf - zb + 0.02, M.stone, 0, ch + 0.135, (zf + zb) / 2, g); obox(cw + 0.08, 0.035, zf - zb + 0.05, M.trim, 0, ch + 0.235, (zf + zb) / 2, g);
    pedi('z', zf, 0, ch + 0.27, cw + 0.06, 0.26, M.stone, g, 0.0); obox(cw + 0.02, 0.012, 0.02, M.trim, 0, ch + 0.27, zf + 0.003, g);
    const lp = new THREE.Mesh(new THREE.CircleGeometry(0.07, 8), M.gold); lp.position.set(0, ch + 0.36, zf + 0.004); g.add(lp); obox(0.03, 0.06, 0.012, M.glass, 0, ch + 0.33, zf + 0.008, g).userData.glow = true;
    // the great lamps either side of the steps
    for (const s of [-1, 1]) { const x = s * (cw / 2 + 0.06); obox(0.08, 0.08, 0.08, M.stoneDk, x, 0, zf - 0.08, g); obox(0.025, 0.42, 0.025, M.bronze, x, 0.08, zf - 0.08, g); obox(0.1, 0.02, 0.1, M.bronze, x, 0.5, zf - 0.08, g); const l = obox(0.07, 0.09, 0.07, M.glass, x, 0.52, zf - 0.08, g); l.userData.glow = true; obox(0.09, 0.02, 0.09, M.bronze, x, 0.61, zf - 0.08, g); } },
  // the Palace Rooms (the inn, in the Solmeres' town palace: "a tenement with very good ceilings"): four storeys, the ground
  // rusticated with round-headed windows, a piano nobile of pediments and a long balcony over the door, corner pavilions
  // a step forward under their own hips, a balustrade and statues along the roof, the house's banners; and lived in: a
  // washing line on the top floor, some windows boarded
  palace(S, g, r) { const M = SOL(), [w, d] = solWD(S), pw = 0.62, mw = w - 2 * pw;
    const mz = -0.05, md = d - 0.14;
    const top = solRange(g, r, 0, mz, mw, md, 4, { m: M.warm, rust: true, ground: 'arch', door: 0, dk: 'arch', piano: 'ped', upper: 'seg', bands: true, top: 'bal', lit: 0.4, box: 0.15, shutP: 0.2, board: 0.1, wash: null, faces: 'z' });
    for (let i = 0; i < 7; i++) { const x = -mw / 2 + 0.1 + (i * (mw - 0.2)) / 6; statue(g, x, mz + md / 2 - 0.03, 0.14, top - 0.04, M.stone, 0.04); }
    obox(mw - 0.1, 0.04, md - 0.1, M.lead, 0, top - 0.04, mz, g); hip(g, 0, mz - 0.1, mw - 0.3, md - 0.4, top - 0.02, 0.18, M.lead, 0.0);
    // the long balcony over the door, the house's crest and banners
    fbox('z', mz + md / 2, 0, sTop(1) + 0.06, 0.8, 0.025, 0.12, M.stone, g); fbox('z', mz + md / 2, 0, sTop(1) + 0.17, 0.8, 0.014, 0.012, M.iron, g, 0.11);
    for (let i = 0; i <= 8; i++) fbox('z', mz + md / 2, -0.39 + i * 0.0975, sTop(1) + 0.085, 0.01, 0.09, 0.01, M.iron, g, 0.11);
    const cr = new THREE.Mesh(new THREE.CircleGeometry(0.08, 8), M.gold); cr.position.set(0, sTop(3) + 0.3, mz + md / 2 + 0.004); g.add(cr);
    for (const s of [-1, 1]) { obox(0.1, 0.5, 0.008, M.cloth, s * 0.34, sTop(2) - 0.1, mz + md / 2 + 0.01, g); obox(0.12, 0.02, 0.02, M.gold, s * 0.34, sTop(2) + 0.4, mz + md / 2 + 0.01, g); }
    washing(g, 'z', mz + md / 2, -0.7, sTop(4) - 0.02, 0.5, r);
    for (const s of [-1, 1]) { const x = s * (w / 2 - pw / 2);
      const t = solRange(g, r, x, 0, pw, d, 4, { m: M.warm, rust: true, ground: 'arch', piano: 'ped', upper: 'seg', bands: true, top: 'cornice', lit: 0.4, box: 0.2, shutP: 0.25, board: 0.06, pil: true, faces: s > 0 ? 'zx' : 'z', wash: s < 0 ? 'z' : null });
      hip(g, x, 0, pw, d, t, 0.24, M.tile, 0.03); solChimney(g, x - 0.15, -0.3, t + 0.08, 0.16); solChimney(g, x + 0.18, -0.3, t + 0.08, 0.16); } },
  // the Mint Forge (the smith, in the empire's mint where they struck the sun on the coin): two storeys of heavy
  // rusticated stone, the forge's mouth a great arch glowing beside the door, the sun on the coin gilt over it, three
  // stacks, a lead hip; its anvil, the quench and the coal outside
  mint(S, g, r) { const M = SOL(), [w, d] = solWD(S), zf = d / 2 - 0.1, xn = -w / 2 + w / 3 + 0.08;   // (xn: its north third's edge, built mirrored and turned: kept low)
    const top = solRange(g, r, 0, -0.1, w, d - 0.2, 2, { m: M.stone, mg: M.stoneDk, rust: true, ground: 'rust', door: 0, dk: 'arch', piano: 'arch', upper: 'flat', top: 'cornice', lit: 0.5, box: 0, shutP: 0.1, board: 0, pil: true, bay: 0.3 });
    const hw = w / 2 - xn; hip(g, xn + hw / 2, -0.1, hw - 0.06, d - 0.26, top, 0.62, M.tileDk, 0.02); obox(xn + w / 2 - 0.04, 0.02, d - 0.24, M.deck, (xn - w / 2) / 2, top, -0.1, g);
    for (const x of [xn + 0.25, xn + 0.85, xn + 1.45]) { obox(0.2, 0.78, 0.2, M.stoneDk, x, top - 0.1, -0.75, g); obox(0.24, 0.04, 0.24, M.trim, x, top + 0.68, -0.75, g); obox(0.14, 0.04, 0.14, M.soot, x, top + 0.72, -0.75, g).userData.smoke = 2; }   // (the forge's: always smoking)
    // the forge's mouth, south of the door
    const fx = 0.78; pane('z', zf, fx, SP, 0.56, 0.38, M.fire, g, 0.004); arcHead('z', zf, fx, SP + 0.38, 0.56, M.fire, g, 0.004);
    for (let i = 0; i < 7; i++) { const a = Math.PI * (i / 6); fbox('z', zf, fx + Math.cos(a) * 0.31, SP + 0.38 + Math.sin(a) * 0.31 - 0.03, 0.06, 0.06, 0.03, M.stone, g); }
    for (const s of [-1, 1]) fbox('z', zf, fx + s * 0.31, SP, 0.07, 0.38, 0.03, M.stone, g);
    // the sun on the coin over the door
    const sun = new THREE.Mesh(new THREE.CircleGeometry(0.12, 12), M.gold); sun.position.set(0, sTop(1) + 0.24, zf + 0.04); g.add(sun);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2, ry = box(0.03, 0.06, 0.006, M.gold, Math.cos(a) * 0.16, sTop(1) + 0.21 + Math.sin(a) * 0.16, zf + 0.035, g); ry.rotation.z = a - Math.PI / 2; }
    obox(0.16, 0.1, 0.08, M.iron, fx, 0, zf + 0.17, g); obox(0.08, 0.08, 0.08, M.stoneDk, fx, 0, zf + 0.17, g); obox(0.22, 0.06, 0.1, M.stone, fx + 0.42, 0, zf + 0.12, g); obox(0.2, 0.01, 0.08, M.water, fx + 0.42, 0.055, zf + 0.12, g);
    solRubble(g, r, 1.3, zf + 0.12, 0.14, 4); for (let i = 0; i < 3; i++) obox(0.04, 0.12, 0.04, M.iron, -0.5 + i * 0.07, 0, zf + 0.06, g);
    for (const s of [-1, 1]) wallLamp(g, 'z', zf, s * 0.22, SP + 0.42); },
  // the Guild's Chandlery (the shop): a shop of two storeys under a gable to the street, its two bow windows full of
  // candles (lit), a striped awning, the Guild's gilt candle on a bracket, candle-racks, crates and a barrel by the door
  chandlery(S, g, r) { const M = SOL(), [w, d] = solWD(S), zc = -0.08, dd = d - 0.16, zf = zc + dd / 2;
    const top = solRange(g, r, 0, zc, w, dd, 2, { m: M.cream, mg: M.stone, ground: 'blank', door: 0, dk: 'flat', piano: 'seg', upper: 'flat', top: 'cornice', lit: 0.7, box: 0.6, shutP: 0.1, board: 0, sm: M.shut[0] });
    solGable(g, 0, zc, w, dd, top, 0.42, 'z', M.tile, M.cream, 0.04); const oc = new THREE.Mesh(new THREE.CircleGeometry(0.06, 8), M.glass); oc.userData.glow = true; oc.position.set(0, top + 0.15, zf + 0.04); g.add(oc);
    solChimney(g, -0.6, zc - 0.4, top + 0.1, 0.26);
    for (const s of [-1, 1]) { const u = s * 0.52; fbox('z', zf, u, SP, 0.46, 0.1, 0.12, M.timber, g); const gl = fbox('z', zf, u, SP + 0.1, 0.46, 0.3, 0.1, M.glass, g); gl.userData.glow = true;
      for (let i = 0; i < 4; i++) fbox('z', zf, u - 0.18 + i * 0.12, SP + 0.1, 0.012, 0.3, 0.012, M.beam, g, 0.1); fbox('z', zf, u, SP + 0.4, 0.5, 0.04, 0.13, M.trim, g);
      awning(g, 'z', zf, u, SP + 0.55, 0.56, 0.16, 0.1, M.cloth, M.cloth4, 6); }
    fbox('z', zf, 0.24, sTop(1) + 0.1, 0.012, 0.012, 0.14, M.iron, g); const cd = fbox('z', zf, 0.24, sTop(1) - 0.08, 0.04, 0.16, 0.04, M.cream, g, 0.1); void cd; const fl = fbox('z', zf, 0.24, sTop(1) + 0.08, 0.02, 0.04, 0.02, M.glass, g, 0.11); fl.userData.glow = true; fbox('z', zf, 0.24, sTop(1) - 0.1, 0.06, 0.02, 0.06, M.gold, g, 0.09);
    for (const x of [-0.95, 0.95]) { obox(0.12, 0.3, 0.05, M.timber, x, 0, zf + 0.06, g); for (let k = 0; k < 3; k++) for (let i = 0; i < 4; i++) obox(0.012, 0.04, 0.012, M.cream, x - 0.04 + i * 0.027, 0.08 + k * 0.08, zf + 0.09, g); }
    obox(0.1, 0.08, 0.1, M.timber, 0.75, 0, zf + 0.12, g); obox(0.08, 0.07, 0.08, M.timber, 0.75, 0.08, zf + 0.11, g); const b = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.12, 8, 1, true), M.timber); b.position.set(-0.75, 0.06, zf + 0.12); g.add(b); },
  // the Grey Sisters' Hospice (the temple). The critic's round 2 (docs/art-critic-pass-solmere.md): its chapel and dome
  // stood at the far end and out of the frame at its door (the sim's door is the place's middle), and its cloister was a
  // wall of dark panels. Now the chapel is the middle and the door is its own: a tall nave end-on to the forecourt under a
  // gable and pediment, its round-headed door, a rose window, the bell-cote on the apex, the crossing behind under a copper
  // dome and its lantern; either side the Sisters' wards of two storeys under tile, an open arcade of round arches before
  // each (the cloister walk: its pale wall, its doors and lamps seen through the arches, under a pent of tile); the herb
  // garden in pots and the benches where the sick wait before them, the Sisters' grey banners on the chapel's front
  hospice(S, g, r) { const M = SOL(), [w, d] = solWD(S), zf = d / 2 - 0.02, ww = w / 2 - 0.55, wx = 0.44 + ww / 2, zw = 0.86, za = 1.2, cz = 1.42, H = 1.5;
    for (const s of [-1, 1]) { const x = s * wx;
      // a ward: two storeys, its ground floor the walk's wall (cells' doors and windows in a pale plaster), herbs at its sills
      const t = solRange(g, r, x, (zw - 0.9) / 2, ww, zw + 0.9, 2, { m: M.stone, mg: M.cream, ground: 'door', door: null, piano: 'arch', upper: 'flat', top: 'cornice', lit: 0.5, box: 0.45, shutP: 0.1, board: 0, faces: s > 0 ? 'zx' : 'z', sm: M.shut[0] });
      hip(g, x, (zw - 0.9) / 2, ww, zw + 0.9, t, 0.2, M.tile, 0.02); solChimney(g, x + s * 0.25, -0.5, t + 0.08, 0.14);
      // the walk: its floor, the arcade on its front, a terrace over it behind a balustrade (pots of herbs), lamps in it
      obox(ww, 0.03, za - zw, M.stoneDk, x, 0, (zw + za) / 2, g);
      arcade(g, 'z', za, x, ww, 4, SP + 0.28, sTop(1) - 0.03, 0.05, M.stone);
      balTop(g, x, (zw + za) / 2, ww, za - zw, sTop(1) - 0.02, 'z', 0.05); for (const u of [x - ww / 3, x + ww / 3]) planter(g, u, (zw + za) / 2, 0.05, 0.08, sTop(1) + 0.01);
      for (const u of [x - ww / 4, x + ww / 4]) wallLamp(g, 'z', zw, u, SP + 0.42);
      obox(0.1, 0.46, 0.008, M.grey, x + s * 0.32, sTop(1) + 0.1, zw + 0.005, g); }
    // the chapel: its nave end-on to the forecourt, the crossing close behind under the dome (in the door's frame), a lower
    // apse behind that
    const xz = 0.5, xd = 0.76, nz = xz + xd / 2, nd = cz - nz;
    obox(0.88, SP, cz + 0.34, M.plinth, 0, 0, cz / 2 - 0.17, g); obox(0.84, H, nd, M.stone, 0, SP, nz + nd / 2, g);
    obox(0.88, 0.035, nd + 0.04, M.trim, 0, SP + H - 0.02, nz + nd / 2, g); obox(0.86, 0.022, 0.03, M.trim, 0, SP + SG - 0.01, cz + 0.002, g);
    solGable(g, 0, nz + nd / 2, 0.84, nd, SP + H + 0.015, 0.3, 'z', M.tile, M.stone, 0.03);
    pedi('z', cz, 0, SP + H + 0.015, 0.92, 0.32, M.trim, g, 0.02); for (const s of [-1, 1]) fbox('z', cz, s * 0.4, SP, 0.05, H, 0.022, M.trim, g);
    sDoor(g, 'z', cz, 0, 0.26, 0.5, 'arch', SP); for (const s of [-1, 1]) { fbox('z', cz, s * 0.17, SP, 0.04, 0.5, 0.03, M.trim, g); wallLamp(g, 'z', cz, s * 0.24, SP + 0.46); }
    // the rose window, its ring and its spokes (lit by night)
    { const ry = SP + 1.05, rr = 0.13; const ro = new THREE.Mesh(new THREE.CircleGeometry(rr, 10), M.glass); ro.userData.glow = true; ro.position.set(0, ry, cz + 0.004); g.add(ro);
      const ring = []; for (let i = 0; i < 10; i++) { const a0 = (i / 10) * Math.PI * 2, a1 = ((i + 1) / 10) * Math.PI * 2, P = (q, a) => [Math.cos(a) * q, ry + Math.sin(a) * q, 0.02];
        ring.push(P(rr, a0), P(rr + 0.03, a0), P(rr + 0.03, a1), P(rr, a0), P(rr + 0.03, a1), P(rr, a1)); } fTris('z', cz, 0, ring, M.trim, g);
      for (let i = 0; i < 4; i++) box(0.012, rr * 2, 0.01, M.trim, 0, ry - rr, cz + 0.012, g).rotation.z = (i * Math.PI) / 4; }   // (its spokes)
    for (const s of [-1, 1]) obox(0.09, 0.48, 0.008, M.grey, s * 0.3, SP + SG + 0.06, cz + 0.006, g);
    // its side's tall windows over the ward's roof, the seen side (+x)
    for (let i = 0; i < 3; i++) sWin(g, 'x', 0.42, cz - 0.3 - i * 0.36, SP + 1.16, 0.09, 0.2, 'arch', { lit: true });
    // the bell-cote on the apex: a pier with its arch and the bell, a little pediment over
    { const by = SP + H + 0.3, bz = cz - 0.06; obox(0.18, 0.24, 0.08, M.stone, 0, by - 0.04, bz, g); pane('z', bz + 0.04, 0, by + 0.02, 0.09, 0.09, M.dark, g); arcHead('z', bz + 0.04, 0, by + 0.11, 0.09, M.dark, g);
      const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.034, 0.06, 6), M.bronze); bell.position.set(0, by + 0.09, bz + 0.02); g.add(bell); pedi('z', bz + 0.04, 0, by + 0.2, 0.22, 0.07, M.stone, g, 0.0); obox(0.22, 0.02, 0.1, M.trim, 0, by + 0.2, bz, g); }
    // the crossing and its dome, the apse behind
    obox(0.84, H + 0.16, xd, M.stone, 0, SP, xz, g); obox(0.88, 0.035, xd + 0.04, M.trim, 0, SP + H + 0.16, xz, g);
    for (const s of [-1, 1]) fbox('x', 0.42, xz + s * 0.3, SP, 0.05, H + 0.16, 0.022, M.trim, g);
    dome(g, 0, xz, 0.36, SP + H + 0.19, 0.16, M.copper, M.stone, true);
    obox(0.6, sTop(1) + 0.2, 0.5, M.stone, 0, SP, xz - xd / 2 - 0.25, g); hip(g, 0, xz - xd / 2 - 0.25, 0.6, 0.5, SP + sTop(1) + 0.2, 0.12, M.tile, 0.02);
    // the back: a storey of the Sisters' house under tile, closing the cloister
    const zb = (-d / 2 - 0.9) / 2, db = d / 2 - 0.9; solRange(g, r, 0, zb, w - 0.06, db, 1, { m: M.stoneDk, ground: 'arch', door: null, faces: 'x', top: 'cornice', lit: 0.3 }); hip(g, 0, zb, w - 0.1, db - 0.04, sTop(1) + 0.03, 0.12, M.tileOld, 0.0);
    // before it: the chapel's steps, the herb garden in pots and the benches where the sick wait
    obox(0.5, 0.04, 0.12, M.stoneDk, 0, 0, cz + 0.08, g); obox(0.38, 0.025, 0.08, M.stoneDk, 0, 0.04, cz + 0.06, g);
    for (const s of [-1, 1]) { for (let i = 0; i < 3; i++) planter(g, s * (0.62 + i * 0.3), zf - 0.12, 0.07, 0.11); obox(0.24, 0.05, 0.06, M.stone, s * 0.78, 0, za + 0.12, g); }
  },
  // the Exchange (its sign still says Reopening): a stoa of ten columns two storeys high across its whole front, the
  // board over its middle under a pediment; behind it the hall's front range of three storeys and an attic under a low
  // copper dome, its middle three storeys, its back a storey of offices (the Palace quarter's signpost looks over them)
  exchange(S, g, r) { const M = SOL(), [w, d] = solWD(S), zf = d / 2, zs = zf - 0.3, t3 = d / 6 + 0.03;
    // the back third: a storey of offices under a hip
    const zb = (-d / 2 + (-t3)) / 2, db = -t3 - 0.03 - (-d / 2);
    solRange(g, r, 0, zb, w, db, 1, { m: M.stoneDk, ground: 'rust', door: null, faces: 'x', top: 'cornice', lit: 0.2 }); hip(g, 0, zb, w, db - 0.06, sTop(1) + 0.03, 0.12, M.tileOld, 0.0);
    // the middle: the hall, three storeys under a balustrade
    solRange(g, r, 0, 0.02, w, 0.86, 3, { m: M.stone, ground: 'arch', door: null, faces: 'x', piano: 'arch', upper: 'flat', bands: true, top: 'cornice', lit: 0.15, shutP: 0.5, board: 0.15 });
    obox(w - 0.04, 0.02, 0.82, M.deck, 0, sTop(3) + 0.03, 0.02, g);
    // the front range: three storeys and an attic, the dome over its middle
    const zr = (t3 + 0.03 + zs) / 2, dr = zs - t3 - 0.03;
    const top = solRange(g, r, 0, zr, w, dr, 3, { m: M.stone, ground: 'arch', door: 0, dk: 'ped', piano: 'arch', upper: 'flat', bands: true, top: 'cornice', lit: 0.15, box: 0, shutP: 0.5, board: 0.15, pil: true, xfull: true });
    obox(w - 0.1, 0.22, dr - 0.06, M.stone, 0, top, zr - 0.02, g); obox(w - 0.06, 0.03, dr - 0.02, M.trim, 0, top + 0.22, zr - 0.02, g); obox(w - 0.14, 0.012, dr - 0.1, M.lead, 0, top + 0.25, zr - 0.02, g);
    for (let i = 0; i < 6; i++) pane('z', zr + dr / 2 - 0.05, -w / 2 + 0.35 + i * ((w - 0.7) / 5), top + 0.06, 0.12, 0.08, M.dark, g);
    dome(g, 0, zr - 0.02, 0.24, top + 0.25, 0.06, M.copper, M.stone, false);
    for (const s of [-1, 1]) statue(g, s * (w / 2 - 0.2), zr + dr / 2 - 0.12, 0.16, top + 0.25, M.verd, 0.05);
    // the stoa
    obox(w + 0.02, 0.06, zf - zs, M.stoneDk, 0, 0, (zf + zs) / 2, g);
    const ch = sTop(2) - 0.08, n = 10; for (let i = 0; i < n; i++) solColumn(g, -w / 2 + 0.12 + (i * (w - 0.24)) / (n - 1), zf - 0.06, ch, 0.04, true, 0.06);
    obox(w + 0.02, 0.1, zf - zs, M.stone, 0, ch + 0.135, (zf + zs) / 2, g); obox(w + 0.06, 0.035, zf - zs + 0.03, M.trim, 0, ch + 0.235, (zf + zs) / 2, g);
    pedi('z', zf, 0, ch + 0.27, 1.3, 0.24, M.stone, g, 0.0); obox(w - 0.1, 0.012, zf - zs - 0.04, M.lead, 0, ch + 0.27, (zf + zs) / 2, g);
    // the board: Reopening, in letters gone pale on the timber
    fbox('z', zf, 0, ch + 0.15, 0.9, 0.08, 0.01, M.board, g); for (let i = 0; i < 9; i++) pane('z', zf + 0.011, -0.36 + i * 0.09, ch + 0.17, 0.05, 0.04, M.cream, g, 0.001);
    for (const s of [-1, 1]) { obox(0.08, 0.3, 0.06, M.board, s * 1.3, 0.06, zf - 0.12, g); for (let i = 0; i < 3; i++) pane('z', zf - 0.09, s * 1.3, 0.12 + i * 0.07, 0.06, 0.05, M.cream, g, 0.001); } },
  // the Old Treasury (held: its doors chained): three storeys of heavy rusticated stone, few windows and those barred, a
  // frieze of the empire's suns, a crenellated parapet, the bronze doors and their chain
  treasury(S, g, r) { const M = SOL(), [w, d] = solWD(S);
    const top = solRange(g, r, 0, 0, w, d, 3, { m: M.stoneDk, mg: M.stoneOld, rust: true, ground: 'blank', door: null, piano: 'flat', upper: 'flat', top: 'cornice', lit: 0.05, box: 0, shutP: 0.6, board: 0.1, sm: M.iron, bay: 0.4, pil: true });
    for (const f of ['z', 'x']) { const L = f === 'z' ? w : d, at = f === 'z' ? d / 2 : w / 2; for (let i = 0; i < 6; i++) { const s = new THREE.Mesh(new THREE.CircleGeometry(0.035, 8), M.gold); const [x, y, z] = onF(f, at, 0)(-L / 2 + (L * (i + 0.5)) / 6, top - 0.1, 0.006); s.position.set(x, y, z); if (f === 'x') s.rotation.y = Math.PI / 2; g.add(s); } }
    crenels(g, { m: M }, w, d, top + 0.02, M.stoneDk, 0.1); obox(w - 0.04, 0.02, d - 0.04, M.lead, 0, top, 0, g);
    sDoor(g, 'z', d / 2, 0, 0.3, 0.5, 'ped', SP); pane('z', d / 2, 0, SP, 0.28, 0.48, M.bronze, g, 0.006);
    for (const s of [-1, 1]) { const c = box(0.32, 0.016, 0.01, M.iron, 0, SP + 0.22, d / 2 + 0.015, g); c.rotation.z = s * 0.5; }
    obox(0.05, 0.06, 0.03, M.iron, 0, SP + 0.2, d / 2 + 0.02, g); },
  // the Signal Office (held): two storeys and its tower, the semaphore's mast and arms over it
  signal(S, g, r) { const M = SOL(), [w, d] = solWD(S);
    const top = solRange(g, r, 0.1, 0.1, w - 0.2, d - 0.2, 2, { m: M.stone, ground: 'door', door: -0.1, dk: 'flat', piano: 'seg', upper: 'flat', top: 'cornice', lit: 0.3, box: 0.2, bay: 0.3 });
    hip(g, 0.1, 0.1, w - 0.2, d - 0.2, top, 0.16, M.tile, 0.03);
    obox(0.34, top + 0.5, 0.34, M.stone, -w / 2 + 0.17, 0, -d / 2 + 0.17, g); obox(0.38, 0.04, 0.38, M.trim, -w / 2 + 0.17, top + 0.5, -d / 2 + 0.17, g); { const cq = new THREE.Group(); cq.position.set(-w / 2 + 0.17, 0, -d / 2 + 0.17); g.add(cq); crenels(cq, { m: M }, 0.38, 0.38, top + 0.54, M.stone, 0.06); }
    for (const f of ['z', 'x']) sWin(g, f, (f === 'z' ? -d / 2 + 0.34 : -w / 2 + 0.34), f === 'z' ? -w / 2 + 0.17 : -d / 2 + 0.17, top + 0.15, 0.06, 0.18, 'arch', { lit: true });
    obox(0.03, 0.6, 0.03, M.beam, -w / 2 + 0.17, top + 0.54, -d / 2 + 0.17, g); for (const a of [0.6, -0.4]) { const b = box(0.32, 0.03, 0.02, M.beam, -w / 2 + 0.17, top + 0.98, -d / 2 + 0.17, g); b.rotation.z = a; } },
  // the Grand Archive (half burned and half lived in): its seen half the reading room, three storeys behind a portico,
  // under a lead dome; the other half roofless, its walls ragged and sooted, charred beams across it and a lean-to of
  // boards where people live in it now
  archive(S, g, r) { const M = SOL(), [w, d] = solWD(S), hw = w / 2;
    const zf = d / 2, zb = zf - 0.28, zc = (zb - d / 2) / 2, dd = zb + d / 2, xo = hw / 2;
    const top = solRange(g, r, xo, zc, hw, dd, 3, { m: M.stone, ground: 'arch', door: 0 - xo + 0.0, dk: 'ped', piano: 'arch', upper: 'seg', bands: true, pil: true, top: 'cornice', lit: 0.5, box: 0, shutP: 0.1, board: 0.05 });
    obox(hw - 0.1, 0.06, dd - 0.1, M.stone, xo, top, zc, g); dome(g, xo, zc, Math.min(0.5, hw / 2 - 0.1), top + 0.06, 0.14, M.lead, M.stone, true);
    obox(hw + 0.06, 0.06, zf - zb, M.stoneDk, xo, 0, (zf + zb) / 2, g); const ch = sTop(2) - 0.08; for (let i = 0; i < 4; i++) solColumn(g, xo - hw / 2 + 0.2 + (i * (hw - 0.4)) / 3, zf - 0.06, ch, 0.04, true, 0.06);
    obox(hw + 0.02, 0.1, zf - zb, M.stone, xo, ch + 0.135, (zf + zb) / 2, g); pedi('z', zf, xo, ch + 0.235, hw * 0.8, 0.22, M.stone, g, 0.0); obox(hw * 0.84, 0.03, zf - zb + 0.03, M.trim, xo, ch + 0.235, (zf + zb) / 2, g);
    // the burned half
    const bx = -hw / 2, bt = sTop(3);
    obox(hw, sTop(1), dd, M.stoneOld, bx, 0, zc, g); for (let i = 0; i < 4; i++) sWin(g, 'z', zc + dd / 2, bx - hw / 2 + (hw * (i + 0.5)) / 4, SP + 0.14, 0.14, 0.26, 'arch', { lit: r() < 0.3, shut: r() < 0.4 ? 2 : 0 });
    solRagged(g, r, bx - hw / 2, zc + dd / 2 - 0.03, bx + hw / 2, zc + dd / 2 - 0.03, sTop(1), 0.1, bt - sTop(1), M.stoneOld, 0.06); solRagged(g, r, bx - hw / 2, -d / 2 + 0.03, bx + hw / 2, -d / 2 + 0.03, sTop(1), 0.3, bt - sTop(1), M.stoneOld, 0.06);
    solRagged(g, r, bx - hw / 2 + 0.03, -d / 2, bx - hw / 2 + 0.03, zc + dd / 2, sTop(1), 0.2, bt - sTop(1), M.stoneOld, 0.06);
    pane('z', zc + dd / 2, bx, sTop(1), hw, 0.5, M.soot, g, 0.004);
    for (let k = 0; k < 4; k++) obox(hw + 0.04, 0.035, 0.035, M.soot, bx, bt - 0.3 - k * 0.12, zc - 0.3 + k * 0.25, g);
    obox(0.5, 0.26, 0.3, M.patch, bx + 0.1, sTop(1), zc + 0.1, g); const lt = box(0.56, 0.02, 0.36, M.board, bx + 0.1, sTop(1) + 0.28, zc + 0.1, g); lt.rotation.x = 0.15; washing(g, 'z', zc + 0.25, bx + 0.1, sTop(1) + 0.24, 0.4, r);
    sDoor(g, 'z', zc + dd / 2, bx + 0.3, 0.16, 0.36, 'flat'); obox(0.16, 0.08, 0.1, M.timber, bx - 0.3, 0, zc + dd / 2 + 0.06, g); },
  // the Bowl's office: a kiosk of the stone under a striped canopy, its slate of the bouts, the fight-bills pasted up, its
  // banner on a pole
  bowloffice(S, g, r) { const M = SOL(), [w, d] = solWD(S), zf = d / 2 - 0.12;
    obox(w, 0.05, d, M.stoneDk, 0, 0, 0, g); obox(w - 0.1, sTop(1), d - 0.24, M.stone, 0, 0, -0.12, g); obox(w - 0.06, 0.04, d - 0.2, M.trim, 0, sTop(1), -0.12, g);
    hip(g, 0, -0.06, w - 0.06, d - 0.12, sTop(1) + 0.04, 0.16, M.tile, 0.0);
    sDoor(g, 'z', zf, 0, 0.18, 0.4, 'flat'); pane('z', zf, 0.38, SP + 0.12, 0.24, 0.24, M.dark, g); for (let i = 0; i < 3; i++) pane('z', zf + 0.001, 0.32 + i * 0.06, SP + 0.2, 0.04, 0.012, M.cream, g, 0.004);
    awning(g, 'z', zf, 0.38, SP + 0.42, 0.3, 0.12, 0.08, M.cloth3, M.cloth, 4); for (let i = 0; i < 3; i++) pane('z', zf, -0.36 + i * 0.1, SP + 0.14, 0.07, 0.1, [M.cream, M.cloth4, M.ochre][i], g, 0.004);
    for (let i = 0; i < 5; i++) pane('x', (w - 0.1) / 2, -0.4 + i * 0.12, SP + 0.1 + (i % 2) * 0.12, 0.08, 0.1, [M.cream, M.cloth4, M.ochre][i % 3], g, 0.004);
    obox(0.03, 0.8, 0.03, M.beam, w / 2 - 0.05, 0, zf + 0.06, g); obox(0.2, 0.3, 0.008, M.cloth, w / 2 - 0.16, 0.48, zf + 0.07, g); obox(0.05, 0.05, 0.004, M.gold, w / 2 - 0.16, 0.66, zf + 0.075, g); },
  // the embassies (held): v1 Highmarch's three storeys under a crenellated parapet, the Seventh's banners, a sentry's box;
  // v2 the League's: a merchant's house of rose plaster, two storeys on its street under a balustrade, a storey round its
  // court behind and a walled garden at the back (the Mint's signpost looks over it); v3 the Charter's (the Reach's): the
  // dark stone and iron balconies, its hall stepping up from a storey at its north end to three and a corner tower at its
  // south, soot-dark stacks (built mirrored and turned: its south is its +x)
  embassy(S, g, r, seed) { const M = SOL(), [w, d] = solWD(S), v = ((seed - 1) % 3) + 1;
    if (v === 1) { const top = solRange(g, r, 0, 0, w, d, 3, { m: M.stone, rust: true, ground: 'arch', door: 0, dk: 'ped', piano: 'ped', upper: 'seg', bands: true, top: 'cornice', lit: 0.2, box: 0, shutP: 0.4, board: 0, pil: true });
      crenels(g, { m: M }, w, d, top, M.stone, 0.09); obox(w - 0.04, 0.02, d - 0.04, M.lead, 0, top, 0, g);
      for (const sx of [-0.6, 0.6]) { obox(0.14, 0.7, 0.008, M.cloth2, sx, sTop(1) + 0.1, d / 2 + 0.01, g); obox(0.16, 0.02, 0.02, M.trim, sx, sTop(1) + 0.8, d / 2 + 0.01, g); obox(0.04, 0.04, 0.004, M.cream, sx, sTop(1) + 0.5, d / 2 + 0.015, g); }
      obox(0.12, 0.34, 0.12, M.cloth2, 0.45, 0, d / 2 - 0.08, g); hip(g, 0.45, d / 2 - 0.08, 0.12, 0.12, 0.34, 0.06, M.lead, 0.01); return; }
    if (v === 2) { const t3 = d / 6;
      // the street range: two storeys under a balustrade, its piano's balconies, the door under a loggia of two columns
      const zr = (t3 + 0.04 + d / 2 - 0.14) / 2, dr = d / 2 - 0.14 - t3 - 0.04;
      // (a storey and a terrace over it, a pergola of vines on the terrace: the Mint Forge's door and its forecourt look over it)
      const tt = solRange(g, r, 0, zr, w, dr, 1, { m: M.rose, mg: M.rose, rust: true, ground: 'arch', door: 0, dk: 'arch', top: 'bal', lit: 0.3, xfull: true });
      for (const px of [-1.1, -0.4, 0.4, 1.1]) for (const pz of [zr - dr / 2 + 0.12, zr + dr / 2 - 0.12]) obox(0.025, 0.17, 0.025, M.timber, px, tt, pz, g);
      for (const pz of [zr - dr / 2 + 0.12, zr + dr / 2 - 0.12]) obox(2.3, 0.02, 0.025, M.beam, 0, tt + 0.17, pz, g);
      for (let i = 0; i < 7; i++) { obox(0.025, 0.018, dr - 0.2, M.beam, -1.05 + i * 0.35, tt + 0.19, zr, g); obox(0.2 + r() * 0.1, 0.03, 0.18 + r() * 0.1, r() < 0.5 ? M.leaf : M.leaf2, -1.05 + i * 0.35 + (r() - 0.5) * 0.1, tt + 0.2, zr + (r() - 0.5) * 0.2, g); }
      for (const px of [-0.8, 0.8]) planter(g, px, zr, 0.07, 0.1, tt);
      for (const s of [-1, 1]) solColumn(g, s * 0.2, d / 2 - 0.05, SG - 0.04, 0.026, true, 0.0);
      obox(0.56, 0.05, 0.16, M.trim, 0, SG, d / 2 - 0.08, g); obox(0.56, 0.012, 0.14, M.lead, 0, SG + 0.05, d / 2 - 0.08, g);
      // the court's storey round it, under a hip
      solRange(g, r, 0, 0, w, 2 * t3 - 0.1, 1, { m: M.rose, ground: 'arch', door: null, faces: 'x', top: 'cornice', lit: 0.2 }); hip(g, 0, 0, w - 0.4, 2 * t3 - 0.16, sTop(1) + 0.03, 0.14, M.tile, 0.0);
      // the garden at the back, under its wall: a fountain, beds and trees in tubs
      const zg = -d / 2 + t3 - 0.04; obox(w, 0.012, 2 * t3 - 0.12, M.stoneOld, 0, 0, zg - 0.02, g);
      obox(w, 0.24, 0.04, M.rose, 0, 0, -d / 2 + 0.02, g); obox(0.04, 0.24, 2 * t3 - 0.1, M.rose, -w / 2 + 0.02, 0, zg, g); obox(0.04, 0.24, 2 * t3 - 0.1, M.rose, w / 2 - 0.02, 0, zg, g);
      const fr = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.21, 0.07, 8, 1, true), M.stone); fr.position.set(0, 0.035, zg); g.add(fr); obox(0.3, 0.01, 0.3, M.water, 0, 0.05, zg, g);
      for (let i = 0; i < 4; i++) { const bx = -1.1 + i * 0.73; if (Math.abs(bx) < 0.3) continue; obox(0.3, 0.04, 0.4, M.patch, bx, 0, zg, g); shrub(g, bx, zg, 0.2, 0.04, M.leaf2, 0.26); }
      for (const s of [-1, 1]) { obox(0.1, 0.08, 0.1, M.timber, s * 0.42, 0, zg + 0.3, g); shrub(g, s * 0.42, zg + 0.3, 0.2, 0.08, M.leaf, 0.16); }
      return; }
    // the Charter's: low at its −x (north) end, tall at its +x (south) end, a tower there
    const x1 = -w / 2 + w / 3 + 0.03, x2 = -w / 2 + (2 * w) / 3 + 0.03, dd = d - 0.1, z0 = -0.05;   // (a hair past the thirds: the bands, cityheights.js)
    const n1 = solRange(g, r, (-w / 2 + x1 - 0.06) / 2, z0, x1 - 0.06 + w / 2, dd, 1, { m: M.stoneDk, mg: M.stoneOld, rust: true, ground: 'arch', door: null, faces: 'z', top: 'cornice', lit: 0.25, shutP: 0.35, sm: M.iron });
    hip(g, (-w / 2 + x1 - 0.06) / 2, z0, x1 - 0.06 + w / 2 - 0.04, dd, n1, 0.1, M.lead, 0.0);
    const c2 = (x1 + 0.03 + x2 - 0.06) / 2;
    const n2 = solRange(g, r, c2, z0, x2 - x1 - 0.09, dd, 2, { m: M.stoneDk, mg: M.stoneOld, rust: true, ground: 'arch', door: -c2, dk: 'flat', faces: 'z', piano: 'seg', upper: 'flat', top: 'cornice', lit: 0.25, shutP: 0.35, board: 0.05, bal: 'all', sm: M.iron });
    hip(g, c2, z0, x2 - x1 - 0.13, dd, n2, 0.26, M.lead, 0.0);
    const c3 = (x2 + 0.03 + w / 2 - 0.12) / 2;
    const n3 = solRange(g, r, c3, z0, w / 2 - 0.12 - x2 - 0.03, dd, 3, { m: M.stoneDk, mg: M.stoneOld, rust: true, ground: 'arch', door: null, piano: 'seg', upper: 'flat', top: 'cornice', lit: 0.25, shutP: 0.35, board: 0.05, bal: 'all', sm: M.iron, xfull: true });
    hip(g, c3, z0 - 0.25, w / 2 - 0.16 - x2 - 0.03, dd - 0.5, n3, 0.24, M.lead, 0.0);
    const tx = w / 2 - 0.42, tz = z0 + dd / 2 - 0.3; obox(0.5, 0.36, 0.5, M.stoneDk, tx, n3, tz, g); obox(0.56, 0.04, 0.56, M.trim, tx, n3 + 0.36, tz, g); { const cq = new THREE.Group(); cq.position.set(tx, 0, tz); g.add(cq); crenels(cq, { m: M }, 0.56, 0.56, n3 + 0.4, M.stoneDk, 0.07); }
    for (const f of ['z', 'x']) sWin(g, f, f === 'z' ? tz + 0.25 : tx + 0.25, f === 'z' ? tx : tz, n3 + 0.12, 0.1, 0.24, 'arch', { lit: true });
    for (const x of [x2 + 0.2, x2 + 0.6]) solChimney(g, x, z0 - dd / 2 + 0.2, n3 - 0.02, 0.36, M.soot);
    for (const sx of [x1 + 0.25, x2 - 0.25]) { obox(0.14, 0.6, 0.008, M.cloth, sx, sTop(1) + 0.1, z0 + dd / 2 + 0.01, g); obox(0.06, 0.06, 0.004, M.iron, sx, sTop(1) + 0.4, z0 + dd / 2 + 0.015, g); } },
};
export const BUILD_TYPES = [...new Set([...Object.keys(TYPES), ...Object.keys(SOL_TYPES)])];
/** the builder a style's piece is made by: Solmere's own where it has one, else every region's @param {string} key the style's */
const builderOf = (key, type) => { const f = (key === 'solmere' ? SOL_TYPES[type] : null) || TYPES[type] || SOL_TYPES[type]; if (!f) throw new Error(`buildkit: no builder '${type}'`); return f; };

/** the walls' and the ways' pieces fitted to their footprints by their parts' loose bounds, as they were before the city's
 *  art pass (docs/art-critic-pass-solmere.md): what they draw is where pathing.mjs measured it; the rest by the exact */
const SOL_LOOSE = new Set(['curtain', 'tower', 'gatehouse', 'arch', 'breach', 'aqueduct', 'quay', 'punt', 'signpost', 'musterpost', 'column']);
export function makeBuilding(type, style, seed = 1, faceX = false, size = null) {
  const { S, g } = kit(style, seed);
  if (size) S.size = size;                         // (a piece built to its own footprint, kit units: Solmere's places, solWD)
  SOL_ALL = S.key === 'solmere' && !!size;         // (a place's boxes closed all round: it may be turned or mirrored)
  try { builderOf(S.key, type).call(TYPES, S, g, rng(seed), seed); } finally { SOL_ALL = false; }
  // (Solmere's pieces drawn within their footprint, the porticoes, steps and eaves too: the converter lays each on the
  // tiles the sim walls, and what stood past them was walked through, tools/capture/pathing.mjs)
  if (S.key === 'solmere') { const bb = new THREE.Box3().setFromObject(g, !SOL_LOOSE.has(type)), [W, D] = S.size || [1, 1], kx = Math.min(1, W / (bb.max.x - bb.min.x)), kz = Math.min(1, D / (bb.max.z - bb.min.z));
    if (kx < 1 || kz < 1) { const inner = new THREE.Group(); while (g.children.length) inner.add(g.children[0]); inner.position.set(-(bb.max.x + bb.min.x) / 2 * kx, 0, -(bb.max.z + bb.min.z) / 2 * kz); inner.scale.set(kx, 1, kz); g.add(inner); } }
  if (faceX) g.rotation.y = Math.PI / 2;          // door on +x (screen down-right) instead of +z (down-left)
  g.traverse((o) => { if (o.isMesh) { o.frustumCulled = false; } });
  return g;
}
