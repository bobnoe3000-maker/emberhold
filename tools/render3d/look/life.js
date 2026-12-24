// life.js — the people alive between their clips (the AAA look, a PROTOTYPE, docs/aaa-look-proposal.md, part `life`;
// ?look=life): what world.js placeFigure calls, and the only file of this part it knows. Off, LIFE is false and nothing
// here runs. On:
//   · breath and weight: every standing figure breathes, shifts its weight from foot to foot and stands its own way, laid
//     over whatever clip it plays (KayKit's Idle, 146 actors' only one, moves a head half a pixel);
//   · capes: KayKit's rigid boards as cloth (cloth.js), the nearest few simulated, the rest swung whole on a spring;
//   · hung things (a lantern, a basket: userData.hang) swing from the hand that carries them;
//   · a skeleton killed by a heavy blow comes apart (scatter.js), the pose src/render/motion.js hands on saying when;
//   · a level of detail: past the nearest few, a figure is posed every other frame.
// Presentation only. Everything is on the render's own dt. No new program, no pass, no texture: a cape is the draw it was.
import * as THREE from 'three';
import { look } from './flags.js';
import { globalUniforms } from '../../src/engine/render/GlobalUniforms.js';
import { registerPresets } from '../../src/engine/fx/Particles.js';
import { bindCape, makeCape, stepCape, drawCape, hemOff } from './cloth.js';
import { gustAt } from './gust.js';
import { PIECES, throwPieces, stepPieces, hash } from './scatter.js';

export const LIFE = look('life');
/** the meshes figure.js compact() leaves apart: a cape bends, so it can't be merged into the chest */
export const KEEP_APART = LIFE ? /_Cape$/ : null;

// the tiers: how many capes are simulated, how many figures are posed every frame, how many skeletons lie scattered, and
// the constraint passes a step (Quality low, a phone's own: half the capes, two passes, the far capes swung as boards)
const TIER = { high: { capes: 8, whole: 14, bones: 6, iters: 3 }, low: { capes: 4, whole: 8, bones: 3, iters: 2 } };
let T = TIER.high, frameN = 0, t = 0, breeze = 0, wx = 1, wz = 0, hero = null, tiles = null, parts = null;
let near = 0, capeNear = Infinity, poseNear = Infinity, bonesOut = 0;
const dists = [], capeDists = [];
const stats = { capes: 0, held: 0, scattered: 0, ms: 0 };

if (LIFE) registerPresets({
  // a body coming down: a low breath of the floor's dust, lit by the room, gone in half a second
  lookFallDust: { mode: 'burst', motion: 'emit', texture: 'smoke', blending: 'normal', variants: 1, lit: 1, pulse: 0, tumble: 0, aspect: 1, streak: 0, fade: [0.05, 0.6], twinkle: 0, blink: 0, nightVisibility: 0,
    count: 5, life: [0.45, 0.8], size: [0.22, 0.36], sizeEnd: 2.4, spawnSize: [0.5, 0.05, 0.5], burstSpeed: [0.3, 0.9], burstUp: [0.05, 0.3], gravity: -0.2, drag: 2.2, windInfluence: 0.3, spin: [0.1, 0.4], color: '#6c7c84', alpha: 0.3 },
});

/**
 * a frame begins, before the people are stood (world.js frame)
 * @param {{ dt: number, hero: number[] | null, inside: boolean, quality: string, tileMap: any, particles: any }} o
 */
export function lifeFrame(o) {
  T = o.quality === 'low' ? TIER.low : TIER.high; frameN++; t += o.dt; hero = o.hero; tiles = o.tileMap; parts = o.particles;
  const w = globalUniforms.uWind.value, l = Math.hypot(w.x, w.y); wx = l > 1e-4 ? w.x / l : 1; wz = l > 1e-4 ? w.y / l : 0;
  breeze = o.inside ? 0.5 : 0.9 * globalUniforms.uWindStrength.value;   // (underground a draught: a hem stirs a pixel or two)
  // (last frame's figures ranked: the bound this frame's are held to; one frame old, a figure moves a few px in one)
  dists.sort((a, b) => a - b); capeDists.sort((a, b) => a - b);
  poseNear = dists.length > T.whole ? dists[T.whole] : Infinity; capeNear = capeDists.length > T.capes ? capeDists[T.capes] : Infinity;
  dists.length = 0; capeDists.length = 0; bonesOut = 0; stats.capes = stats.held = stats.scattered = 0; stats.ms = 0;
}

// ── a figure made (world.js figureFor), and let go ───────────────────────────────────────────────────────────────────
const binds = new WeakMap(), _m = new THREE.Matrix4(), _inv = new THREE.Matrix4(), _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _s = new THREE.Vector3(), _e = new THREE.Euler();
const boneOf = (root, n) => root.getObjectByName(n) || root.getObjectByName(n.replace(/\./g, ''));
/** @param {any} f world.js's figure: its root, its meshes, its creature @param {number | string} key whose it is */
export function lifeMake(f, key) {
  const L = (f.life = { seed: hash(typeof key === 'number' ? key : [...String(key)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7), 3), rx: 0, rz: 0, bones: null, still: 0, beat: 0, cape: null, legs: null, hung: null, scat: null, held: false, down: false, last: 0, x: 0, z: 0, vx: 0, vz: 0, phase: 0 });
  if (!f.creature || f.root.getObjectByName('chest')) {
    const b = {}; for (const [k, n] of [['spine', 'spine'], ['chest', 'chest'], ['head', 'head'], ['ul', 'upperarm.l'], ['ur', 'upperarm.r'], ['ll', 'lowerarm.l'], ['lr', 'lowerarm.r'], ['hips', 'hips']]) b[k] = boneOf(f.root, n);
    if (b.spine && b.chest && b.head) L.bones = b;
  }
  const cape = f.meshes.find((o) => KEEP_APART && KEEP_APART.test(o.name) && !o.isSkinnedMesh);
  if (cape) {
    const src = cape.geometry; let B = binds.get(src);
    if (!B) { B = bindCape(src.attributes.position.array.length === src.attributes.position.count * 3 && !src.attributes.position.isInterleavedBufferAttribute ? src.attributes.position.array : flat(src.attributes.position), flat(src.attributes.normal)); binds.set(src, B); }
    const g = src.clone();                                     // (the clones share the source's: this one bends)
    g.setAttribute('position', new THREE.BufferAttribute(flat(src.attributes.position), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('normal', new THREE.BufferAttribute(flat(src.attributes.normal), 3).setUsage(THREE.DynamicDrawUsage));
    cape.geometry = g; cape.frustumCulled = false;
    L.cape = { mesh: cape, cloth: makeCape(B), rest: flat(src.attributes.position), restN: flat(src.attributes.normal), lag: 0, lagV: 0, stiff: true, caps: new Float32Array(6 * 7) };
    L.legs = [['upperleg.l', 'lowerleg.l', 0.21], ['lowerleg.l', 'foot.l', 0.15], ['upperleg.r', 'lowerleg.r', 0.21], ['lowerleg.r', 'foot.r', 0.15], ['hips', 'chest', 0.36]].map(([a, b, r]) => [boneOf(f.root, a), boneOf(f.root, b), r]).filter((q) => q[0] && q[1]);
  }
  const hung = []; f.root.traverse((o) => { if (o.userData.hang) hung.push({ o, x: 0, y: 0, z: 0, vx: 0, vz: 0, ax: 0, az: 0, a: 0, b: 0, seen: false }); });
  if (hung.length) L.hung = hung;
}
const flat = (A) => { const n = A.count, o = new Float32Array(n * 3); for (let i = 0; i < n; i++) { o[i * 3] = A.getX(i); o[i * 3 + 1] = A.getY(i); o[i * 3 + 2] = A.getZ(i); } return o; };
/** @param {any} f */
export function lifeDrop(f) { if (f.life && f.life.cape) f.life.cape.mesh.geometry.dispose(); f.life = null; }

/**
 * whether this figure keeps the pose it has this frame (far down the crowd: posed every other frame, or every third past
 * twice as many); its place and its turn still move @param {any} f @param {any} a @param {any} mo
 */
export function lifeHeld(f, a, mo) {
  const L = f.life, d = hero ? (a.x - hero[0]) * (a.x - hero[0]) + (a.z - hero[1]) * (a.z - hero[1]) : 0; dists.push(d); near = d;
  L.held = d > poseNear && !!L.last && frameN - L.last < 3 && !(mo && mo.bt >= 0) && !(a.flash > 0) && ((frameN + Math.floor(L.seed * 97)) & 1) === 1;
  if (L.held) stats.held++;
  return L.held;
}

// ── breath and weight ────────────────────────────────────────────────────────────────────────────────────────────────
const smooth = (x) => x * x * (3 - 2 * x);
/** a slow walk between two sides: held, across, held (−1..1) @param {number} x turns */
const sway = (x) => { const u = x - Math.floor(x), k = u < 0.38 ? 1 : u < 0.5 ? 1 - 2 * smooth((u - 0.38) / 0.12) : u < 0.88 ? -1 : -1 + 2 * smooth((u - 0.88) / 0.12); return k; };
/**
 * laid over the pose, before the figure's matrices (world.js placeFigure): the bones are the pose's own each frame, so
 * nothing gathers @param {any} f @param {any} mo src/render/motion.js's pose, or null @param {string} ck the clip Emberlit chose @param {number} dt @param {boolean} held it keeps the pose it has (lifeHeld): only its lean again
 */
export function lifeBody(f, mo, ck, dt, held) {
  const L = f.life, B = L.bones; if (!B) return;
  if (held) { f.root.rotation.x += L.rx; f.root.rotation.z += L.rz; return; }
  L.rx = L.rz = 0;
  const fight = !!(mo && mo.fight), hurt = mo ? mo.hurt || 0 : 0;
  const want = mo ? mo.still : ck === 'idle' ? 1 : 0;
  L.still += (want - L.still) * (1 - Math.exp(-dt * (want > L.still ? 5 : 11)));
  const k = L.still; if (k < 0.02) return;
  const s = L.seed, P = fight ? 1.7 : hurt > 0 ? 2.1 : 3.3 + s * 0.9;
  L.beat = (L.beat + dt / P) % 1e4;
  // (in quicker than out, a hold at the bottom: a breath, not a sine)
  const u = (L.beat + s) % 1, br = u < 0.42 ? smooth(u / 0.42) : u < 0.86 ? 1 - smooth((u - 0.42) / 0.44) : 0, b = (br * 2 - 1) * k;
  const g = fight ? 1.25 : 1;
  B.chest.rotateX(-0.085 * b * g); B.spine.rotateX(0.02 * b * g); B.head.rotateX(0.07 * b * g); B.spine.position.y += 0.03 * (br - 0.5) * k;
  // (the ribs lift the shoulders: up a little and out)
  for (const [q, sg] of [[B.ul, 1], [B.ur, -1]]) if (q) { q.position.y += 0.022 * br * k; q.quaternion.premultiply(_q.setFromAxisAngle(_v.set(0, 0, 1), sg * (0.03 + 0.075 * br) * k)); }
  if (hurt > 0) { B.spine.rotateX(0.15 * hurt * k); B.head.rotateX(0.12 * hurt * k); }
  // the weight, from one foot to the other: the whole figure leans over the standing leg (about its feet: they stay put),
  // the spine and the head come back over it, so the hip is what goes out
  const W = (fight ? 0.5 : 1) * k, w = sway(t / (fight ? 4.2 : 8.5 + s * 5) + s * 7), drift = Math.sin(t * 0.73 + s * 40) * 0.3 + Math.sin(t * 0.41 + s * 17) * 0.3;
  const roll = (0.052 * w + 0.022 * drift) * W;
  L.rz = roll; L.rx = 0.02 * Math.sin(t * 0.57 + s * 29) * W; f.root.rotation.z += L.rz; f.root.rotation.x += L.rx;
  B.spine.rotateZ(roll * 0.25); B.spine.rotateY((0.08 * w + 0.04 * drift) * W); B.chest.rotateZ(-roll * 1.3); B.head.rotateZ(roll * 0.5); B.head.rotateY(-(0.07 * w) * W);
  // its own way of standing, a townsperson's most: a slouch, a tilt of the head, an elbow out
  if (!fight) {
    const h1 = hash(Math.floor(s * 9973), 1) * 2 - 1, h2 = hash(Math.floor(s * 9973), 2) * 2 - 1, h3 = hash(Math.floor(s * 9973), 3), h4 = hash(Math.floor(s * 9973), 4);
    B.spine.rotateY(0.13 * h1 * k); B.chest.rotateX(0.05 * h3 * k); B.head.rotateZ(0.075 * h2 * k); B.head.rotateY(-0.09 * h1 * k);
    const a = h4 > 0.5 ? B.ul : B.ur, l = h4 > 0.5 ? B.ll : B.lr, sg = h4 > 0.5 ? 1 : -1;
    if (a) a.quaternion.premultiply(_q.setFromAxisAngle(_v.set(0, 0, 1), sg * 0.16 * h3 * k)); if (l) l.rotateX(-0.22 * h3 * k);
  }
}

// ── after the figure stands where it stands (its matrices up to date) ────────────────────────────────────────────────
/** @param {any} f @param {any} a @param {any} mo @param {number} dt @param {number} scale the figure's, units a model unit */
export function lifeAfter(f, a, mo, dt, scale) {
  const L = f.life; const t0 = performance.now();
  // (its speed over the ground, for the far capes)
  if (L.last === frameN - 1 && dt > 0) { const e = 1 - Math.exp(-dt * 10); L.vx += ((a.x - L.x) / dt - L.vx) * e; L.vz += ((a.z - L.z) / dt - L.vz) * e; } else { L.vx = L.vz = 0; if (L.cape) L.cape.cloth.live = false; if (L.hung) for (const h of L.hung) h.seen = false; }
  L.x = a.x; L.z = a.z; L.last = frameN;
  if (mo && mo.bt >= 0 && !f.creature) scatterFig(f, L, mo, dt, scale); else if (L.scat) L.scat = null;
  // (a body comes down: the floor's dust, once, under its back; one that comes apart has its own)
  if (mo && mo.fell >= 0) { if (!L.down && mo.fell > 0.36 && mo.fell < 0.7 && !L.scat && L.bones && parts) { _v.setFromMatrixPosition(L.bones.chest.matrixWorld); _v.y = (tiles ? tiles.getHeight(_v.x, _v.z) : _v.y) + 0.08; parts.burst('lookFallDust', _v, 5); } if (mo.fell > 0.36) L.down = true; } else L.down = false;
  if (L.hung && !L.scat) for (const h of L.hung) swing(h, dt);
  if (L.cape) capeFig(f, L, dt);
  stats.ms += performance.now() - t0;
}
function capeFig(f, L, dt) {
  const C = L.cape, mesh = C.mesh; capeDists.push(near);
  const P = mesh.geometry.attributes.position, Q = mesh.geometry.attributes.normal;
  if (near > capeNear) {                                       // (far: the board whole, swung from the shoulders by how fast it goes)
    if (!C.stiff) { P.array.set(C.rest); Q.array.set(C.restN); P.needsUpdate = Q.needsUpdate = true; C.stiff = true; C.cloth.live = false; }
    const want = Math.min(0.55, Math.hypot(L.vx, L.vz) * 0.13) + 0.04 * Math.sin(t * 1.7 + L.seed * 9), a = (want - C.lag) * 60 - C.lagV * 9;
    C.lagV += a * dt; C.lag += C.lagV * dt; mesh.rotation.x = C.lag; mesh.updateMatrixWorld(true); return;
  }
  if (C.stiff) { C.stiff = false; C.lag = C.lagV = 0; mesh.rotation.x = 0; mesh.updateMatrixWorld(true); }
  let n = 0; const K = C.caps, sc = Math.hypot(mesh.matrixWorld.elements[0], mesh.matrixWorld.elements[1], mesh.matrixWorld.elements[2]);
  for (const [p, q, r] of L.legs) { const A = p.matrixWorld.elements, B = q.matrixWorld.elements, o = n++ * 7; K[o] = A[12]; K[o + 1] = A[13]; K[o + 2] = A[14]; K[o + 3] = B[12]; K[o + 4] = B[13]; K[o + 5] = B[14]; K[o + 6] = r * sc; }
  env.nc = n; env.caps = K; env.floor = (tiles ? tiles.getHeight(L.x, L.z) : 0) + 0.03; env.wx = wx; env.wz = wz; env.breeze = breeze; env.t = t; env.seed = L.seed; env.iters = T.iters;
  stepCape(C.cloth, mesh.matrixWorld.elements, dt, env);
  drawCape(C.cloth, _inv.copy(mesh.matrixWorld).invert().elements, P.array, Q.array);
  P.needsUpdate = Q.needsUpdate = true; stats.capes++;
}
const env = { caps: new Float32Array(42), nc: 0, floor: 0, wx: 1, wz: 0, gust: (x, z) => gustAt(x, z, globalUniforms.uTime.value, wx, wz), breeze: 0, t: 0, seed: 0, iters: 3 };
/** a hung thing swung by its hand's going (figure.js plumb has it straight down; this leans it off that) @param {any} h @param {number} dt */
function swing(h, dt) {
  const e = h.o.matrixWorld.elements, x = e[12], z = e[14];
  if (!h.seen || dt <= 0) { h.seen = true; h.x = x; h.z = z; h.vx = h.vz = 0; h.a = h.b = h.ax = h.az = 0; return; }
  const vx = (x - h.x) / dt, vz = (z - h.z) / dt; h.x = x; h.z = z;
  const jx = Math.max(-40, Math.min(40, (vx - h.vx) / dt)), jz = Math.max(-40, Math.min(40, (vz - h.vz) / dt)); h.vx = vx; h.vz = vz;
  const G = gustAt(x, z, globalUniforms.uTime.value, wx, wz) * breeze * 2.2;
  h.ax += (-52 * h.a - 2.4 * h.ax - jx * 1.6 + wx * G * 6 - vx * 2) * dt; h.az += (-52 * h.b - 2.4 * h.az - jz * 1.6 + wz * G * 6 - vz * 2) * dt;
  h.a = Math.max(-0.7, Math.min(0.7, h.a + h.ax * dt)); h.b = Math.max(-0.7, Math.min(0.7, h.b + h.az * dt));
  if (h.o.userData.hang === 'up') return;                      // (a staff stood on end: held, not hung)
  // (its bottom goes the way (a, b) leans, on the floor's plane: about the level line across that)
  _q.setFromEuler(_e.set(-h.b, 0, h.a)); h.o.parent.getWorldQuaternion(_q2);
  h.o.quaternion.premultiply(_q2.clone().invert().multiply(_q).multiply(_q2)); h.o.updateMatrixWorld(true);
}
// the pieces of one (scatter.js), written back onto its bones: the hips first, then what hangs off the trunk
const _p = new Float32Array(PIECES.length * 3), _qa = new Float32Array(PIECES.length * 4), _ax = new Float32Array(PIECES.length * 3);
function scatterFig(f, L, mo, dt, scale) {
  if (!L.scat) {
    if (bonesOut >= T.bones || L.scat === false) { L.scat = false; return; }   // (enough lying about: this one falls whole)
    const B = PIECES.map((q) => boneOf(f.root, q.b)); if (B.some((b) => !b)) { L.scat = false; return; }
    const size = [];
    PIECES.forEach((q, i) => {
      B[i].matrixWorld.decompose(_v, _q, _s); _v.toArray(_p, i * 3); _q.toArray(_qa, i * 4); size.push(_s.clone());
      const to = q.to && boneOf(f.root, q.to); if (to) { _v2.setFromMatrixPosition(to.matrixWorld).sub(_v).toArray(_ax, i * 3); } else _ax.fill(0, i * 3, i * 3 + 3);
    });
    const l = Math.hypot(mo.bx, mo.by) || 1;
    L.scat = { B, size, S: throwPieces(mo.bid, _p, _qa, mo.bx / l, mo.by / l, mo.bk, scale, _ax) };
  }
  const { B, size, S } = L.scat; bonesOut++; stats.scattered++;
  const n = stepPieces(S, dt, (x, z) => (tiles ? tiles.getHeight(x, z) : 0));
  if (n && parts && S.t < 1.2) { _v.set(S.p[0], (tiles ? tiles.getHeight(S.p[0], S.p[2]) : 0) + 0.1, S.p[2]); parts.burst('lookFallDust', _v, 2 + n); }
  for (let i = 0; i < B.length; i++) {
    const b = B[i]; _m.compose(_v.set(S.p[i * 3], S.p[i * 3 + 1] - (mo.sink || 0), S.p[i * 3 + 2]), _q.fromArray(S.q, i * 4), size[i]);
    _m.premultiply(_inv.copy(b.parent.matrixWorld).invert()); _m.decompose(b.position, b.quaternion, b.scale); b.updateMatrixWorld(true);
  }
}
/** (dev: tools/capture/motion.mjs, figperf.mjs) what ran this frame, and a figure's hem off its board (units) */
export const lifeStats = () => ({ ...stats, capeNear, poseNear, hem: (f) => (f.life && f.life.cape && !f.life.cape.stiff ? hemOff(f.life.cape.cloth) : null), scat: (f) => !!(f.life && f.life.scat) });
