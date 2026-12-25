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
import { bindCape, makeCape, stepCape, drawCape, hemOff, splitSheet, shadeFolds } from './cloth.js';
import { gustAt } from './gust.js';
import { PIECES, throwPieces, stepPieces, hash } from './scatter.js';

export const LIFE = look('life');
const DEV = typeof location !== 'undefined' && /[?&]dev\b/.test(location.search);   // (its own work timed: the captures')
/** the meshes figure.js compact() leaves apart: a cape bends, so it can't be merged into the chest */
export const KEEP_APART = LIFE ? /_Cape$/ : null;

// the tiers: how many capes are simulated, how many figures are posed every frame, how many skeletons lie scattered, and
// the constraint passes a step (Quality low, a phone's own: half the capes, two passes, the far capes swung as boards)
const TIER = { high: { capes: 8, whole: 14, bones: 6, iters: 3 }, low: { capes: 4, whole: 8, bones: 3, iters: 2 } };
let T = TIER.high, frameN = 0, t = 0, breeze = 0, wx = 1, wz = 0, hero = null, tiles = null, parts = null;
let low = false, outdoors = false, near = 0, capeNear = Infinity, poseNear = Infinity, bonesOut = 0;
const dists = [], capeDists = [];
const stats = { capes: 0, held: 0, scattered: 0, ms: 0 };

if (LIFE) registerPresets({
  // a body coming down: a low breath of the floor's dust, lit by the room, gone in half a second
  lookFallDust: { mode: 'burst', motion: 'emit', texture: 'smoke', blending: 'normal', variants: 1, lit: 1, pulse: 0, tumble: 0, aspect: 1, streak: 0, fade: [0.05, 0.6], twinkle: 0, blink: 0, nightVisibility: 0,
    count: 5, life: [0.45, 0.8], size: [0.22, 0.36], sizeEnd: 2.4, spawnSize: [0.5, 0.05, 0.5], burstSpeed: [0.3, 0.9], burstUp: [0.05, 0.3], gravity: -0.2, drag: 2.2, windInfluence: 0.3, spin: [0.1, 0.4], color: '#6c7c84', alpha: 0.3 },
  // a running foot set down out of doors: a scuff of dust behind it
  lookStepDust: { mode: 'burst', motion: 'emit', texture: 'smoke', blending: 'normal', variants: 1, lit: 1, pulse: 0, tumble: 0, aspect: 1, streak: 0, fade: [0.05, 0.5], twinkle: 0, blink: 0, nightVisibility: 0,
    count: 3, life: [0.4, 0.75], size: [0.22, 0.34], sizeEnd: 2.3, spawnSize: [0.14, 0.03, 0.14], burstSpeed: [0.1, 0.4], burstUp: [0.15, 0.45], gravity: -0.3, drag: 2.5, windInfluence: 0.4, spin: [0.1, 0.5], color: '#e0cca6', alpha: 0.6 },
});

/**
 * a frame begins, before the people are stood (world.js frame)
 * @param {{ dt: number, hero: number[] | null, inside: boolean, quality: string, tileMap: any, particles: any, dry?: boolean }} o
 */
export function lifeFrame(o) {
  T = o.quality === 'low' ? TIER.low : TIER.high; low = o.quality === 'low'; outdoors = !o.inside && o.dry; frameN++; t += o.dt; hero = o.hero; tiles = o.tileMap; parts = o.particles;
  const w = globalUniforms.uWind.value, l = Math.hypot(w.x, w.y); wx = l > 1e-4 ? w.x / l : 1; wz = l > 1e-4 ? w.y / l : 0;
  breeze = o.inside ? 0.5 : 0.9 * globalUniforms.uWindStrength.value;   // (underground a draught: a hem stirs a pixel or two)
  // (last frame's figures ranked: the bound this frame's are held to; one frame old, a figure moves a few px in one)
  dists.sort((a, b) => a - b); capeDists.sort((a, b) => a - b);
  poseNear = dists.length > T.whole ? dists[T.whole] : Infinity; capeNear = capeDists.length > T.capes ? capeDists[T.capes] : Infinity;
  dists.length = 0; capeDists.length = 0; bonesOut = 0; stats.capes = stats.held = stats.scattered = 0; stats.ms = 0;
}

// ── a figure made (world.js figureFor), and let go ───────────────────────────────────────────────────────────────────
const binds = new WeakMap(), _m = new THREE.Matrix4(), _inv = new THREE.Matrix4(), _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion(), X = new THREE.Vector3(1, 0, 0), Z = new THREE.Vector3(0, 0, 1), _s = new THREE.Vector3(), _e = new THREE.Euler();
const boneOf = (root, n) => root.getObjectByName(n) || root.getObjectByName(n.replace(/\./g, ''));
/** what a hand has in it: 0 nothing, 1 a weapon or a tool, 2 something broad (a shield, a book held flat) */
function heldIn(root, n) {
  const h = boneOf(root, n); let k = 0; if (!h) return 0;
  h.traverse((o) => { if (!o.isMesh || !o.visible) return; const g = o.geometry; if (!g.boundingBox) g.computeBoundingBox(); const b = g.boundingBox, x = [b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z].sort((p, q) => p - q); k = Math.max(k, x[1] > 0.45 ? 2 : 1); });
  return k;
}
const ROOM = [0.34, 0.2, 0.07];
/** @param {any} f world.js's figure: its root, its meshes, its creature @param {number | string} key whose it is */
export function lifeMake(f, key) {
  const L = (f.life = { seed: hash(typeof key === 'number' ? key : [...String(key)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7), 3), rx: 0, rz: 0, bones: null, still: 0, beat: 0, cape: null, legs: null, hung: null, scat: null, feet: null, up: null, hl: 0, hr: 0, held: false, h1: 0, h2: 0, h3: 0, h4: 0, down: false, last: 0, x: 0, z: 0, vx: 0, vz: 0, phase: 0 });
  { const n = Math.floor(L.seed * 9973); L.h1 = hash(n, 1) * 2 - 1; L.h2 = hash(n, 2) * 2 - 1; L.h3 = hash(n, 3); L.h4 = hash(n, 4); }
  if (!f.creature || f.root.getObjectByName('chest')) {
    const b = {}; for (const [k, n] of [['spine', 'spine'], ['chest', 'chest'], ['head', 'head'], ['ul', 'upperarm.l'], ['ur', 'upperarm.r'], ['ll', 'lowerarm.l'], ['lr', 'lowerarm.r'], ['hips', 'hips']]) b[k] = boneOf(f.root, n);
    if (b.spine && b.chest && b.head) L.bones = b;
  }
  L.hl = heldIn(f.root, 'handslot.l'); L.hr = heldIn(f.root, 'handslot.r');
  const cape = f.meshes.find((o) => KEEP_APART && KEEP_APART.test(o.name) && !o.isSkinnedMesh);
  if (cape) {
    const src = cape.geometry; let B = binds.get(src); if (!B) binds.set(src, (B = sheetOf(src)));
    const g = new THREE.BufferGeometry();                       // (its colours and its triangles the template's, its points its own: it bends)
    g.setAttribute('position', new THREE.BufferAttribute(B.rest.slice(), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('normal', new THREE.BufferAttribute(B.restN.slice(), 3).setUsage(THREE.DynamicDrawUsage));
    if (B.uv) g.setAttribute('uv', B.uv); if (B.fig) g.setAttribute('aFig', B.fig); g.setIndex(B.index);
    cape.geometry = g; cape.frustumCulled = false;
    // (how far its hem swings out to each side: no further than the hand there leaves it room, a shield the least)
    L.cape = { mesh: cape, cloth: makeCape(B.bind), rest: B.rest, restN: B.restN, lag: 0, lagV: 0, stiff: true, caps: new Float32Array(9 * 7), left: ROOM[L.hl], right: ROOM[L.hr] };
    // (what it lies on, with a fold's depth to spare: the legs, a heel kicked up behind, the back, the arms swung back)
    L.legs = [['upperleg.l', 'lowerleg.l', 0.24], ['lowerleg.l', 'foot.l', 0.19], ['foot.l', 'toes.l', 0.22], ['upperleg.r', 'lowerleg.r', 0.24], ['lowerleg.r', 'foot.r', 0.19], ['foot.r', 'toes.r', 0.22], ['hips', 'chest', 0.38], ['upperarm.l', 'lowerarm.l', 0.17], ['upperarm.r', 'lowerarm.r', 0.17]].map(([a, b, r]) => [boneOf(f.root, a), boneOf(f.root, b), r]).filter((q) => q[0] && q[1]);
  }
  { const a = boneOf(f.root, 'foot.l'), b = boneOf(f.root, 'foot.r'); if (a && b && !f.creature) { L.feet = [a, b]; L.up = [0, 0]; } }
  const hung = []; f.root.traverse((o) => { if (o.userData.hang) hung.push({ o, x: 0, y: 0, z: 0, vx: 0, vz: 0, ax: 0, az: 0, a: 0, b: 0, seen: false }); });
  if (hung.length) L.hung = hung;
}
/** a cape's sheet, once a template: cut finer, bound to its grid, its folds shaded, and as it hangs at rest */
function sheetOf(src) {
  const A = src.attributes, n = A.position.count, ix = src.index ? src.index.array : Uint16Array.from({ length: n }, (_, i) => i), uv = new Float32Array(n * 2);
  if (A.uv) for (let i = 0; i < n; i++) { uv[i * 2] = A.uv.getX(i); uv[i * 2 + 1] = A.uv.getY(i); }
  const S = splitSheet(flat(A.position), flat(A.normal), uv, ix), bind = bindCape(S.pos, S.nor), C = makeCape(bind), rest = new Float32Array(S.pos.length), restN = new Float32Array(S.pos.length);
  shadeFolds(bind, S.uv); C.pos.set(bind.rest); drawCape(C, _inv.identity().elements, rest, restN);
  // (its ridges and creases, look `figures`: figbake.js; a new one between two is the mean of them. Cloth all of it: a white cape sits in the steel's swatch)
  let fig = null; if (A.aFig) { const N = S.pos.length / 3, F = new Uint8Array(N * 4); for (let i = 0; i < N; i++) { const o = i * 4; F[o + 3] = 255; for (let k = 1; k < 3; k++) F[o + k] = i < n ? Math.round(255 * A.aFig.getComponent(i, k)) : (F[S.from[(i - n) * 2] * 4 + k] + F[S.from[(i - n) * 2 + 1] * 4 + k]) >> 1; } fig = new THREE.BufferAttribute(F, 4, true); }
  return { bind, rest, restN, fig, uv: A.uv ? new THREE.BufferAttribute(S.uv, 2) : null, index: new THREE.BufferAttribute(S.index, 1) };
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
  L.rx = L.rz = 0; if (mo && mo.roar > 0 && mo.roar < 1) roar(B, mo.roar);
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
  if (B.ul) B.ul.position.y += 0.022 * br * k; if (B.ur) B.ur.position.y += 0.022 * br * k;
  arm(B.ul, 1, 0, (0.03 + 0.075 * br) * k); arm(B.ur, -1, 0, (0.03 + 0.075 * br) * k);
  if (hurt > 0) { B.spine.rotateX(0.15 * hurt * k); B.head.rotateX(0.12 * hurt * k); }
  // the weight, from one foot to the other: the whole figure leans over the standing leg (about its feet: they stay put),
  // the spine and the head come back over it, so the hip is what goes out
  const W = (fight ? 0.5 : 1.38) * k, w = sway(t / (fight ? 4.2 : 8.5 + s * 5) + s * 7), drift = Math.sin(t * 0.73 + s * 40) * 0.3 + Math.sin(t * 0.41 + s * 17) * 0.3;
  const roll = (0.052 * w + 0.022 * drift) * W;
  L.rz = roll; L.rx = 0.02 * Math.sin(t * 0.57 + s * 29) * W; f.root.rotation.z += L.rz; f.root.rotation.x += L.rx;
  B.spine.rotateZ(roll * 0.25); B.spine.rotateY((0.08 * w + 0.04 * drift) * W); B.chest.rotateZ(-roll * 1.3); B.head.rotateZ(roll * 0.5); B.head.rotateY(-(0.07 * w) * W);
  // its own way of standing, a townsperson's most: a slouch, a tilt of the head, an elbow out
  if (!fight) {
    const { h1, h2, h3, h4 } = L;
    B.spine.rotateY(0.13 * h1 * k); B.chest.rotateX(0.05 * h3 * k); B.head.rotateZ(0.075 * h2 * k); B.head.rotateY(-0.09 * h1 * k);
    const a = h4 > 0.5 ? B.ul : B.ur, l = h4 > 0.5 ? B.ll : B.lr, sg = h4 > 0.5 ? 1 : -1;
    arm(a, sg, 0, 0.16 * h3 * k); if (l) l.rotateX(-0.22 * h3 * k);
    if (k > 0.6) beatOf(f, L, B, k);
  }
}
/** an upper arm swung forward and out from the shoulder, radians @param {any} b @param {number} sg 1 the left, −1 the right @param {number} fwd @param {number} out */
function arm(b, sg, fwd, out) { if (!b) return; if (out) b.quaternion.premultiply(_q.setFromAxisAngle(Z, sg * out)); if (fwd) b.quaternion.premultiply(_q.setFromAxisAngle(X, -fwd)); }
/** a forearm brought up in front @param {any} b @param {number} sg 1 the left, −1 the right @param {number} a radians */
function elbow(b, sg, a) { if (b) { b.rotateZ(-sg * a); b.rotateX(0.5 * a); } }
// ── something to do: every few seconds a person standing about does one small thing, each on its own beat (KayKit's Idle is
// the same breath for all 146 of them): says something with a hand, looks about, rolls the shoulders back, rocks on the heels
const BEAT_S = 2.6, GAP = 4;
function beatOf(f, L, B, k) {
  const P = GAP + BEAT_S + L.h3 * 4, q = t / P + L.seed * 5, n = Math.floor(q), x = (q - n) * P; if (x > BEAT_S) return;
  const e = smooth(Math.min(1, x / 0.45)) * smooth(Math.min(1, (BEAT_S - x) / 0.6)) * k, h = hash(Math.floor(L.seed * 9973) + n * 17, 9), side = L.hl ? false : L.hr ? true : h * 7 % 1 > 0.5;   // (a hand with something in it stays down)
  if (h < 0.42 && !(L.hl && L.hr)) {                                               // (a hand comes up and says it, twice)
    const A = side ? B.ul : B.ur, l = side ? B.ll : B.lr, sg = side ? 1 : -1, w = Math.sin(x * 6.2) * smooth(Math.min(1, x / 0.6));
    arm(A, sg, (0.5 + 0.1 * w) * e, 0.18 * e); elbow(l, sg, (1.15 + 0.4 * w) * e); B.head.rotateX(0.05 * w * e); B.head.rotateZ(-sg * 0.07 * e); B.chest.rotateY(sg * -0.1 * e);
  } else if (h < 0.66) {                                        // (a look about: one way, then the other)
    const y = Math.sin(((x - 0.2) / (BEAT_S - 0.4)) * Math.PI * 2) * (side ? 1 : -1) * e; B.spine.rotateY(0.2 * y); B.chest.rotateY(0.16 * y); B.head.rotateY(0.42 * y);
  } else if (h < 0.84) {                                        // (the shoulders rolled back, the chin up)
    B.chest.rotateX(-0.2 * e); B.head.rotateX(-0.16 * e); arm(B.ul, 1, -0.5 * e, 0.26 * e); arm(B.ur, -1, -0.5 * e, 0.26 * e);
  } else { const y = Math.sin(x * 4.8) * e; L.rx += 0.075 * y; f.root.rotation.x += 0.075 * y; B.spine.rotateX(-0.09 * y); }   // (rocked on the heels)
}
/** a boss come on: he fills his chest, his arms fly out, and he bends into the shout (mo.roar 0..1: src/render/motion.js) */
function roar(B, x) {
  const u = smooth(Math.min(1, x / 0.3)), v = smooth(Math.max(0, Math.min(1, (x - 0.3) / 0.16))), out = smooth(Math.max(0, Math.min(1, (1 - x) / 0.3))), e = u * out, shake = v * out * Math.sin(x * 70) * 0.03;
  B.spine.rotateX((-0.22 * u + 0.42 * v) * out); B.chest.rotateX((-0.3 * u + 0.34 * v) * out + shake); B.head.rotateX((-0.35 * u + 0.12 * v) * out); B.head.rotateZ(shake);
  arm(B.ul, 1, (0.35 - 0.5 * v) * e, (0.7 + 0.55 * v) * e); arm(B.ur, -1, (0.35 - 0.5 * v) * e, (0.7 + 0.55 * v) * e); if (B.ll) B.ll.rotateX(-0.7 * e); if (B.lr) B.lr.rotateX(-0.7 * e);
}

// ── after the figure stands where it stands (its matrices up to date) ────────────────────────────────────────────────
/** @param {any} f @param {any} a @param {any} mo @param {number} dt @param {number} scale the figure's, units a model unit */
export function lifeAfter(f, a, mo, dt, scale) {
  const L = f.life, t0 = DEV ? performance.now() : 0;
  // (its speed over the ground, for the far capes)
  if (L.last === frameN - 1 && dt > 0) { const e = 1 - Math.exp(-dt * 10); L.vx += ((a.x - L.x) / dt - L.vx) * e; L.vz += ((a.z - L.z) / dt - L.vz) * e; } else { L.vx = L.vz = 0; if (L.cape) L.cape.cloth.live = false; if (L.hung) for (const h of L.hung) h.seen = false; }
  L.x = a.x; L.z = a.z; L.last = frameN;
  if (mo && mo.bt >= 0 && !f.creature) scatterFig(f, L, mo, dt, scale); else if (L.scat) L.scat = null;
  // (a body comes down: the floor's dust, once, under its back; one that comes apart has its own)
  if (mo && mo.fell >= 0) { if (!L.down && mo.fell > 0.36 && mo.fell < 0.7 && !L.scat && L.bones && parts) { _v.setFromMatrixPosition(L.bones.chest.matrixWorld); _v.y = (tiles ? tiles.getHeight(_v.x, _v.z) : _v.y) + 0.08; parts.burst('lookFallDust', _v, 5); } if (mo.fell > 0.36) L.down = true; } else L.down = false;
  if (L.feet && outdoors && near < STEP_R && parts && !(mo && mo.fell >= 0)) steps(f, L, scale);
  if (L.hung && !L.scat) for (const h of L.hung) swing(h, dt);
  if (L.cape) capeFig(f, L, dt);
  if (DEV) stats.ms += performance.now() - t0;
}
// (the hero's and those beside him: a foot lifted, then down)
const STEP_R = 9, RUN = 2.2;
function steps(f, L, scale) {
  const run = L.vx * L.vx + L.vz * L.vz > RUN * RUN, y0 = f.root.position.y;
  for (let i = 0; i < 2; i++) {
    const e = L.feet[i].matrixWorld.elements, h = (e[13] - y0) / scale;
    if (h > 0.2) L.up[i] = 1; else if (L.up[i] && h < 0.03) { L.up[i] = 0; if (run) { _v.set(e[12] - L.vx * 0.03, (tiles ? tiles.getHeight(e[12], e[14]) : 0) + 0.06, e[14] - L.vz * 0.03); parts.burst('lookStepDust', _v, low ? 1 : 3); } }
  }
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
  env.nc = n; env.caps = K; env.floor = (tiles ? tiles.getHeight(L.x, L.z) : 0) + 0.03; env.wx = wx; env.wz = wz; env.breeze = breeze; env.t = t; env.seed = L.seed; env.iters = T.iters; env.left = C.left; env.right = C.right;
  stepCape(C.cloth, mesh.matrixWorld.elements, dt, env);
  drawCape(C.cloth, _inv.copy(mesh.matrixWorld).invert().elements, P.array, Q.array);
  P.needsUpdate = Q.needsUpdate = true; stats.capes++;
}
const env = { caps: new Float32Array(42), nc: 0, floor: 0, wx: 1, wz: 0, gust: (x, z) => gustAt(x, z, globalUniforms.uTime.value, wx, wz), breeze: 0, t: 0, seed: 0, iters: 3, left: 0.34, right: 0.34 };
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
  h.o.quaternion.premultiply(_q3.copy(_q2).invert().multiply(_q).multiply(_q2)); h.o.updateMatrixWorld(true);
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
