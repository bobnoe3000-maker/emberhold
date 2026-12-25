// deeptrim.js — the rooms' own architecture in the AAA look's `deep` (a PROTOTYPE, docs/aaa-look-proposal.md): a plinth and
// piers along a ruin's plain back walls and its pillars in its own stone (src/render3d/deepland.js wallTrim, pillarOf),
// where the pillars were one black basalt crag in every kit. One draw a stone, lit and shadowed as the walls are.
// A pillar the hero stands behind lets him through: it goes in a dither down to its foot, in the pillars' own material alone.
import * as THREE from 'three';
import { keep, deepIdle } from './deep.js';

const hero = { value: new THREE.Vector3(0, -99, 0) };
/** where the hero stands, each frame (world.js frame) @param {number[] | null} h @param {number} y the floor's height there */
export function trimHero(h, y) { deepIdle(); if (h) hero.value.set(h[0], y, h[1]); else hero.value.y = -99; }

const stood = new WeakMap();   // (by the level's own materials, gone with them; their one program is kept)
/** a stone's material that lets the hero through @param {THREE.Material} m */
function through(m) {
  let c = stood.get(m); if (c) return c;
  c = m.clone(); c.name = m.name + ':through'; c.customProgramCacheKey = () => 'ember-deep-through';
  c.onBeforeCompile = (sh) => {
    sh.uniforms.uHeroAt = hero;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = (modelMatrix * vec4(position, 1.0)).xyz;');
    // (by where it stands, not how high the spot on it is: `u` across the screen from him, `s` toward the camera. A column
    // before him goes whole, but for its foot, to know it by: faded by a round, it left its capital in the air over him)
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt; uniform vec3 uHeroAt;').replace('void main() {', `void main() {
      { vec3 q = vAt - uHeroAt; float u = abs(q.x - q.z) * 0.7071, s = (q.x + q.z) * 0.7071;
        float k = (1.0 - smoothstep(0.6, 1.05, u)) * smoothstep(-0.1, 0.3, s) * (1.0 - smoothstep(2.3, 3.1, s)) * smoothstep(0.34, 0.5, q.y);
        if (k > 0.0) { ivec2 p = ivec2(gl_FragCoord.xy) & 3; int b = (p.x ^ p.y) | (p.y << 2); float t = (float(((b & 1) << 3) | ((p.x & 1 ^ p.y & 1) << 1) | ((b >> 1 & 1) << 2) | (p.y >> 1 & 1)) + 0.5) / 16.0; if (t < k * 1.6) discard; } }`);
  };
  stood.set(m, c); return c;
}

const TINT = [1.1, 1.08, 1.04];
/** (the Fens' ashlars are half waterline, weed to a man's knee: a pillar in them came out black again) */
const DRY = /** @type {Record<string, string>} */ ({ abbey_wall: 'crypt_wall', fen_wall: 'crypt_wall' });
/** (skulls cut to a drum's size are rubble: an ossuary's pillars in the plain stone its skulls are set in) */
const PLAIN = /** @type {Record<string, string>} */ ({ ossuary_wall: 'crypt_wall', ossuary_wall_ice: 'crypt_wall_ice' });
/** @param {any} game @param {any[]} pieces */
export const buildTrim = (game, pieces) => keep(pieces, () => make(game, pieces));   // (kept through a chest's opening, as the Deep is)
function make(game, pieces) {
  const f = game.world.factory, b = f.builder(), bp = f.builder(), FL = 1;
  const on = (p, u, y, v) => (p.n === 'z' ? [p.x + u, y, p.z + v] : [p.x + v, y, p.z + u]), sz = (p, w, h, d) => (p.n === 'z' ? [w, h, d] : [d, h, w]);
  for (const p of pieces) {
    const wet = DRY[p.stone], s = wet || PLAIN[p.stone] || p.stone, cool = (c) => (wet ? [c[0] * 0.78, c[1] * 0.9, c[2] * 1.0] : c), R = (k) => ((Math.imul(((p.seed | 0) + 1) * 977 + k, 0x9e3779b1) >>> 0) % 1000) / 1000;
    if (p.k === 'plinth') {
      const q = { n: p.n, x: (p.x0 + p.x1) / 2, z: (p.z0 + p.z1) / 2 }, len = Math.abs(p.x1 - p.x0) + Math.abs(p.z1 - p.z0);
      b.tinted(wet ? [0.42, 0.52, 0.44] : [0.94, 0.94, 0.95], () => b.box(s, sz(q, len, 0.3, 0.2), { at: on(q, 0, FL + 0.15, 0.1) })); b.tinted(wet ? [0.66, 0.78, 0.74] : [1.14, 1.12, 1.08], () => b.box(s, sz(q, len, 0.07, 0.26), { at: on(q, 0, FL + 0.33, 0.12) }));
    } else if (p.k === 'pier') {
      const H = p.top - FL, broken = R(1) < 0.22, h = broken ? H * (0.45 + 0.3 * R(2)) : H - 0.12;
      b.tinted(wet ? [0.46, 0.56, 0.48] : [1.02, 1.0, 0.98], () => b.box(s, sz(p, 0.86, 0.46, 0.34), { at: on(p, 0, FL + 0.23, 0.16) }));
      b.tinted(cool(TINT), () => b.box(s, sz(p, 0.58, h - 0.46, 0.24), { at: on(p, 0, FL + 0.46 + (h - 0.46) / 2, 0.11) }));
      if (!broken) b.tinted(cool([1.0, 0.99, 0.96]), () => { b.box(s, sz(p, 0.74, 0.1, 0.32), { at: on(p, 0, FL + h - 0.42, 0.15) }); b.box(s, sz(p, 0.82, 0.18, 0.4), { at: on(p, 0, FL + h - 0.06, 0.18) }); });
    } else if (p.k === 'lip') {   // (the Throne's floor where the glass took it: the plates' broken edge, standing a little proud of the pool)
      for (let k = 0; k < 2; k++) { const u = (k - 0.5) * 0.5 + (R(k) - 0.5) * 0.12, w = 0.34 + R(k + 2) * 0.24, v = -0.02 - R(k + 4) * 0.14, t = 1.5 + 0.5 * R(k + 6); b.tinted([t, t * 0.98, t * 1.06], () => b.box(s, sz(p, w, 0.09, 0.2 + R(k + 8) * 0.12), { at: on(p, u, FL + 0.025, v * p.out), rot: [(R(k + 10) - 0.5) * 0.16, (R(k + 12) - 0.5) * 0.7, (R(k + 14) - 0.5) * 0.16] })); }
    } else if (p.k === 'pillar') {
      const at = (y) => [p.x, y, p.z], yaw = R(3) * 6;
      if (p.rock) {   // (a stone left standing: broad at its foot, waisted, broken off)
        const h = p.broken ? 0.7 + R(4) * 0.4 : 1.7 + R(4) * 0.4, r = 0.42 + R(5) * 0.08;
        if (p.spire) { for (const [dx, dz, k] of [[0, 0, 1], [0.34, 0.1, 0.5], [-0.12, 0.3, 0.36]]) bp.lathe(s, [{ y: 0, r: 0.34 * k + 0.06 }, { y: 0.4 * k, r: 0.24 * k }, { y: 1.1 * k, r: 0.12 * k }, { y: (1.7 + R(8) * 0.5) * k, r: 0 }], { segments: 6, at: [p.x + dx, FL - 0.04, p.z + dz], rot: [0.1 * (R(6) - 0.5), yaw, 0.1 * (R(7) - 0.5)], smooth: false }); continue; }
        bp.lathe(s, [{ y: 0, r: r * 1.35 }, { y: h * 0.18, r: r * 1.02 }, { y: h * 0.55, r: r * 0.74 }, { y: h * 0.86, r: r * 0.9 }, { y: h, r: r * 0.55 }, { y: h + 0.06, r: 0 }], { segments: 6, at: at(FL - 0.04), rot: [0.05 * (R(6) - 0.5), yaw, 0.08 * (R(7) - 0.5)], smooth: false });
        continue;
      }
      // (a cloister's column: a square base, an eight-sided shaft in drums, a flared capital; a broken one its stump, a drum by it)
      const h = p.broken ? 0.35 + R(4) * 0.35 : 1.5, r = 0.31;
      bp.tinted(wet ? [0.46, 0.58, 0.5] : [0.98, 0.98, 0.98], () => bp.box(s, [0.84, 0.24, 0.84], { at: at(FL + 0.12) }));
      bp.tinted(cool(TINT), () => { bp.box(s, [0.68, 0.12, 0.68], { at: at(FL + 0.3) }); bp.lathe(s, [{ y: 0, r: r * 1.12 }, { y: 0.08, r }, { y: h * 0.52, r: r * 0.97 }, { y: h * 0.52 + 0.03, r: r * 0.9 }, { y: h * 0.52 + 0.06, r: r * 0.97 }, { y: h, r: r * 0.92 }, ...(p.broken ? [{ y: h + 0.1, r: 0 }] : [])], { segments: 8, at: at(FL + 0.36), rot: [0, Math.PI / 8, 0], smooth: false }); });
      if (!p.broken) bp.tinted(cool([1.22, 1.19, 1.12]), () => { bp.box(s, [0.6, 0.12, 0.6], { at: at(FL + 0.36 + h + 0.06) }); bp.box(s, [0.76, 0.16, 0.76], { at: at(FL + 0.36 + h + 0.2) }); });
      else bp.tinted(cool([1.02, 1, 0.98]), () => bp.lathe(s, [{ y: 0, r: 0 }, { y: 0, r: 0.26 }, { y: 0.7, r: 0.25 }, { y: 0.7, r: 0 }], { segments: 8, at: [p.x + 0.7 * Math.cos(yaw), FL + 0.24, p.z + 0.5 * Math.sin(yaw)], rot: [Math.PI / 2, 0, yaw], smooth: false }));
    }
  }
  const g = new THREE.Group(); g.name = 'ember:deeptrim';
  const w = b.build('ember:deeptrim:walls').group, c = bp.build('ember:deeptrim:pillars').group;
  c.traverse((o) => { if (o.isMesh) o.material = Array.isArray(o.material) ? o.material.map(through) : through(o.material); });
  if (pieces.some((p) => p.k === 'lip')) w.traverse((o) => { o.castShadow = false; });   // (a lip stands a hand proud: its shadow cost the Throne nine thousand triangles and showed nowhere)
  g.add(w, c); g.updateMatrixWorld(true);
  g.userData.free = () => { g.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); };
  return g;
}
