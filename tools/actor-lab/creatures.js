// creatures.js — our creatures built in code (docs/creatures-proposal.md: giant rats and giant spiders). The beasts
// KayKit has no model for: a rig per body plan (the quadruped, the arachnid), built as the env kit is (buildkit.js, one
// catalogue in code), its parts rigid on its bones in one skinned mesh (one draw, two with its glowing eyes), its clips
// keyed in code. It returns what figure.js `build` returns for a KayKit model ({ root, mixer, clips, frame }), so the
// bake draws its atlases (lab.js), the game stands it in the world (tools/render3d/world.js) and the animator picks its
// clips by name (cast.json), all unchanged: a variant names `creature: { kind, … }` in place of `model`.
//
// Units: a man stands 1 (fitPpu's `height` sizes a figure against the cast: a rat's is its own height in men). Facing
// +Z, as the KayKit models do. Deterministic: a seed for the fur's facets, nothing drawn at random.
// Clips (the cast maps the game's clips onto them): Idle, Walk, Attack, Attack2, Heavy, Hit, Death, Cast (and the vessel's Sitdown
// and Sit: guttering out and dark, played as a figure sits).
import * as THREE from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';

const rng = (seed) => { let s = (seed >>> 0) || 1; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; };
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);

// ── a rig: bones placed at their bind positions (world, no rotation), parts rigid on them ──────────────────────────────
class Rig {
  constructor(seed) { this.bones = []; this.by = new Map(); this.parts = []; this.r = rng(seed); this.crease = CREASE; this.mottle = 0.1; }
  bone(name, parent, p) {
    const b = new THREE.Bone(); b.name = name; b.userData.at = p.clone();
    b.position.copy(parent ? p.clone().sub(parent.userData.at) : p);
    if (parent) parent.add(b);
    this.bones.push(b); this.by.set(name, b); return b;
  }
  /** a geometry in bind (world) space on a bone; colour a THREE.Color or (p, n) => THREE.Color; glow: the eyes' mesh */
  /** crease: the angle (radians) past which two faces meet in a hard edge; under it the surface is shaded smooth (the
   *  rig's own by default: a chiselled golem's lower) */
  part(geo, bone, colour, glow = false, crease = this.crease) { this.parts.push({ geo: geo.index ? geo.toNonIndexed() : geo, bone: typeof bone === 'function' ? bone : this.bones.indexOf(this.by.get(bone)), colour, glow, crease }); }
  /** a translucent part, `alpha` its opacity: smoke (a mesh of its own, 'Smoke', userData.soft, drawn after the solid and
   *  writing no depth, so lobes laid over each other thicken where they overlap and thin to their edges) */
  soft(geo, bone, colour, alpha) { this.part(geo, bone, colour); this.parts[this.parts.length - 1].soft = alpha; }
  /** a weight function for a part bent across bones: (p) → [[bone, w], [bone, w]] by where the vertex is */
  skin(fn) { return (p) => fn(p).map(([b, w]) => [this.bones.indexOf(this.by.get(b)), w]); }
  mesh(glowColour, glowK = 1.6) {
    const make = (parts, mat, alpha = false) => {
      let n = 0; for (const q of parts) n += q.geo.attributes.position.count;
      const CN = alpha ? 4 : 3;                                    // (a soft part's colour carries its opacity: three.js's vertex alphas)
      const pos = new Float32Array(n * 3), col = new Float32Array(n * CN), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
      let o = 0; const p = new THREE.Vector3(), nm = new THREE.Vector3(), c = new THREE.Color();
      const nrm = new Float32Array(n * 3);
      for (const q of parts) {
        // (smooth, as KayKit's are: each part's normals averaged across the faces that meet at a gentle angle and kept hard
        // where they meet past its crease, a block's cut edge, a blade's rim; round S1, the owner's 2026-11-10 "the same
        // detail and smoothness as the KayKit models": the facets each shaded flat with their own shade read as a crumpled
        // paper model beside the cast)
        const geo = toCreasedNormals(q.geo, q.crease), P = geo.attributes.position, N = geo.attributes.normal;
        for (let v = 0; v < P.count; v++) {
          p.fromBufferAttribute(P, v); nm.fromBufferAttribute(N, v);
          if (typeof q.colour === 'function') c.copy(q.colour(p, nm)); else c.copy(q.colour);
          // (a hand-painted mottle, smooth over the surface: a vertex's shade by where it is, so the faces that share it agree)
          if (!q.glow && !q.soft && this.mottle) c.multiplyScalar(1 - this.mottle + 2 * this.mottle * hash3(Math.round(p.x * 60), Math.round(p.y * 60), Math.round(p.z * 60), 3));
          pos.set([p.x, p.y, p.z], o * 3); col.set(alpha ? [c.r, c.g, c.b, q.soft] : [c.r, c.g, c.b], o * CN); nrm.set([nm.x, nm.y, nm.z], o * 3);
          if (typeof q.bone === 'function') { const w = q.bone(p), a = w[0], b = w[1] || [0, 0]; si.set([a[0], b[0], 0, 0], o * 4); sw.set([a[1], b[1], 0, 0], o * 4); }
          else { si.set([q.bone, 0, 0, 0], o * 4); sw.set([1, 0, 0, 0], o * 4); }
          o++;
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, CN));
      g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
      g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
      return new THREE.SkinnedMesh(g, mat);
    };
    const root = new THREE.Group(), skeleton = new THREE.Skeleton(this.bones);
    root.add(this.bones[0]); root.updateMatrixWorld(true);
    const body = make(this.parts.filter((q) => !q.glow && !q.soft), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 }));
    body.name = 'Body'; root.add(body); body.bind(skeleton);
    const softs = this.parts.filter((q) => q.soft);
    if (softs.length) {
      const m = make(softs, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, transparent: true, depthWrite: false }), true);
      m.name = 'Smoke'; m.userData.soft = true; root.add(m); m.bind(skeleton);
    }
    // (a part's glow: true, the eyes' colour; or a colour of its own, a mesh a colour: the Foreman's lamp beside his eyes)
    const glows = new Map(); for (const q of this.parts) if (q.glow) { const k = q.glow === true ? glowColour : q.glow; if (!glows.has(k)) glows.set(k, []); glows.get(k).push(q); }
    for (const [colour, eyes] of glows) {
      const m = make(eyes, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, emissive: new THREE.Color(colour), emissiveIntensity: glowK }));   // (over ~1.6 it burns out white and loses its colour)
      m.name = colour === glowColour ? 'Eyes' : 'Eyes_Lamp'; m.userData.glow = true; root.add(m); m.bind(skeleton);
    }
    root.traverse((o) => { if (o.isMesh) o.frustumCulled = false; });
    return root;
  }
}

// ── shapes, in bind space ────────────────────────────────────────────────────────────────────────────────────────────
// (segments: round S1 raised them all to the KayKit cast's density, a sphere 16 × 12 and a limb 10 round, and every
// count a part names is scaled by SEG and floored at what reads round shaded smooth)
const SEG = 1.6, CREASE = (50 * Math.PI) / 180;
const segs = (n, lo) => Math.max(lo, Math.round(n * SEG));
function blob(c, r, seg = [10, 8], tilt = 0) {
  seg = [segs(seg[0], 8), segs(seg[1], 6)];
  const g = new THREE.SphereGeometry(1, seg[0], seg[1]); g.scale(r[0], r[1], r[2]); if (tilt) g.rotateX(tilt); g.translate(c.x, c.y, c.z); return g;
}
function limb(a, b, r0, r1, radial = 6) {                       // a tapered segment from a to b
  radial = segs(radial, 5);
  const d = b.clone().sub(a), len = d.length(), g = new THREE.CylinderGeometry(r1, r0, len, radial, 1);
  g.translate(0, len / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.normalize())); g.translate(a.x, a.y, a.z); return g;
}

// a swept tube: one smooth tapering body through the points (a tendril, a tail), its radius eased between theirs; no caps
// between segments to show as rings (round S4: a string of capped limbs read as logs once shaded smooth). Returns the
// geometry and a skin: each vertex on the bones of the stretch it lies along, blended across the joints.
function tube(pts, rad, bones, radial = 8, steps = 24) {
  const curve = new THREE.CatmullRomCurve3(pts), g = new THREE.TubeGeometry(curve, steps, 1, segs(radial, 6), false), P = g.attributes.position, c = V(0, 0, 0), v = V(0, 0, 0);
  const rOf = (u) => { const x = u * (rad.length - 1), i = Math.min(rad.length - 2, Math.floor(x)), f = x - i; return rad[i] + (rad[i + 1] - rad[i]) * f; };
  const R1 = segs(radial, 6) + 1, at = [];
  for (let i = 0; i <= steps; i++) { const u = i / steps; curve.getPointAt(u, c); at.push([c.clone(), u]); for (let j = 0; j < R1; j++) { const k = i * R1 + j; v.fromBufferAttribute(P, k).sub(c).multiplyScalar(rOf(u)).add(c); P.setXYZ(k, v.x, v.y, v.z); } }
  const skin = (p) => {   // (the nearest point of the spine: how far along it the vertex is)
    let best = 0, bd = Infinity; for (const [q, u] of at) { const d = q.distanceToSquared(p); if (d < bd) { bd = d; best = u; } }
    const x = best * bones.length - 0.5, i = Math.max(0, Math.min(bones.length - 1, Math.floor(x))), j = Math.min(bones.length - 1, i + 1), f = Math.max(0, Math.min(1, x - i));
    return i === j ? [[bones[i], 1]] : [[bones[i], 1 - f], [bones[j], f]];
  };
  return { g, skin };
}

// ── clips keyed in code: fn(t 0..1) → { bone: Quaternion } and { bone: Vector3 (a position offset) } ───────────────────
const qe = (x, y, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z));
const qa = (axis, a) => new THREE.Quaternion().setFromAxisAngle(axis, a);
function clip(rig, name, dur, fn, fps = 24) {
  const n = Math.max(2, Math.round(dur * fps) + 1), times = [], rot = new Map(), pos = new Map(), scl = new Map();
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1); times.push(t * dur);
    const f = fn(t);
    // (filled, not sparse: a bone a frame doesn't name rests there. flatMap below skips a sparse array's holes, and a track
    // shorter than its times hung three's mixer: the toad's tongue, 2026-11-13)
    const at = () => Array.from({ length: n });
    for (const [b, q] of Object.entries(f.q || {})) { if (!rot.has(b)) rot.set(b, at()); rot.get(b)[i] = q; }
    for (const [b, p] of Object.entries(f.p || {})) { if (!pos.has(b)) pos.set(b, at()); pos.get(b)[i] = p; }
    for (const [b, s] of Object.entries(f.s || {})) { if (!scl.has(b)) scl.set(b, at()); scl.get(b)[i] = s; }   // (a scale: a wraith fading into its shroud)
  }
  const tracks = [];
  for (const [b, qs] of rot) tracks.push(new THREE.QuaternionKeyframeTrack(`${b}.quaternion`, times, qs.flatMap((q) => (q || new THREE.Quaternion()).toArray())));
  for (const [b, ps] of pos) { const base = rig.by.get(b).position; tracks.push(new THREE.VectorKeyframeTrack(`${b}.position`, times, ps.flatMap((p) => base.clone().add(p || V(0, 0, 0)).toArray()))); }
  for (const [b, ss] of scl) tracks.push(new THREE.VectorKeyframeTrack(`${b}.scale`, times, ss.flatMap((s) => (s || V(1, 1, 1)).toArray())));
  return new THREE.AnimationClip(name, dur, tracks);
}
// a hash of a place (the same corner the same way on every face it's on: a carved block stays closed)
const hash3 = (x, y, z, s = 0) => { const h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + s * 19.19) * 43758.5453; return h - Math.floor(h); };
// a body as one hull: a profile of [z, radius] turned round the z axis (a lathe), its cross-section `ry` as tall as wide,
// its centre line raised by cy(z) (an arched back): one smooth body, not a string of blobs
function hull(profile, seg, cy, ry = 1) {
  const g = new THREE.LatheGeometry(profile.map(([z, r]) => new THREE.Vector2(Math.max(1e-4, r), z)), seg).rotateX(Math.PI / 2);
  const P = g.attributes.position; for (let i = 0; i < P.count; i++) { const z = P.getZ(i); P.setY(i, P.getY(i) * ry + cy(z)); }
  return g;
}
// a part built at the origin facing +Z, turned and set down (a crown's spike, a rat in the king's knot)
const placed = (g, yaw, at) => g.rotateY(yaw).translate(at.x, at.y, at.z);
const mixC = (a, b, k) => a.clone().lerp(b, Math.max(0, Math.min(1, k)));
const TAU = Math.PI * 2, S = (x) => Math.sin(TAU * x), C = (x) => Math.cos(TAU * x);
const ease = (a, b, t) => { const u = Math.max(0, Math.min(1, (t - a) / (b - a))); return u * u * (3 - 2 * u); };
const bell = (a, m, b, t) => (t < m ? ease(a, m, t) : 1 - ease(m, b, t));

// ── the giant rat (the quadruped: wolves, hounds and boars after it, on its proportions: world doc §8) ────────────────────
// A grave rat the size of a dog (GDD §16, Old Gutter): hunched, mangy, a long bare tail, eyes like coals.
function rat(o = {}) {
  // (the owner's reference, 2026-11-10: a heavy, hunched, shaggy grave rat, a big snarling head on long incisors, big
  // clawed hands, a thick ringed tail; grey. In the kit's low poly: the coat as raked tufts over one hull)
  const K = !!o.king, R = new Rig(o.seed || 11), fur = new THREE.Color(o.fur || '#3c3b3a'), belly = new THREE.Color(o.belly || '#4c4a48'), skin = new THREE.Color(o.skin || '#8e7672');   // (grey, cool: the reference's)
  const furTop = new THREE.Color(o.furTop || '#64625e')   /* (the game's light lifts it: round R6) */, furC = (p, n) => (n.y < -0.35 ? belly : n.y > 0.62 ? mixC(fur, furTop, 0.45) : fur);
  const claw = new THREE.Color('#d8cdb4'), tooth = new THREE.Color('#e0cf8a'), maw = new THREE.Color('#3a1214'), tailC = new THREE.Color(o.tail || '#8e706a'), ring = new THREE.Color('#5a4642');
  const root = R.bone('root', null, V(0, 0.2, 0.0)), pelvis = R.bone('pelvis', root, V(0, 0.21, -0.17)), chest = R.bone('chest', root, V(0, 0.22, 0.14));
  const neck = R.bone('neck', chest, V(0, 0.235, 0.25)), head = R.bone('head', neck, V(0, 0.245, 0.31)); R.bone('jaw', head, V(0, 0.22, 0.35));
  let tp = pelvis; const tail = [V(0, 0.17, -0.31), V(0, 0.11, -0.45), V(0.03, 0.055, -0.59), V(0.08, 0.025, -0.71)];
  tail.forEach((p, i) => { tp = R.bone(`tail${i + 1}`, tp, p); });
  for (const s of [1, -1]) {
    const sh = R.bone(`armU${s}`, chest, V(0.085 * s, 0.19, 0.16)), el = R.bone(`armL${s}`, sh, V(0.095 * s, 0.1, 0.2)); R.bone(`paw${s}`, el, V(0.095 * s, 0.025, 0.215));
    const hip = R.bone(`legU${s}`, pelvis, V(0.1 * s, 0.18, -0.17)), kn = R.bone(`legL${s}`, hip, V(0.11 * s, 0.09, -0.1)); R.bone(`foot${s}`, kn, V(0.11 * s, 0.03, -0.2));
  }
  // one heavy hull: the back humped highest in the middle, the shoulders as big as the haunches, the head hung low
  const cy = (z) => 0.2 + 0.04 * Math.exp(-(((z + 0.06) / 0.2) ** 2)) - (z > 0.14 ? 0.015 * (z - 0.14) / 0.14 : 0);
  // (round R4: a tenth shorter, the head less hung: the reference's is chunky, its head a third of it)
  const prof = [...[1, 0.92, 0.75, 0.5, 0.2, 0].map((u) => [-0.2 - 0.11 * u, 0.15 * Math.sqrt(1 - u * u)]), [-0.12, 0.155], [-0.04, 0.152], [0.04, 0.145], [0.11, 0.128], [0.17, 0.1], [0.22, 0.078], [0.25, 0.05], [0.27, 0]];
  const along = (z, pts) => { for (let i = 0; i < pts.length - 1; i++) { const [z0, a] = pts[i], [z1, b] = pts[i + 1]; if (z <= z1) { const k = Math.max(0, Math.min(1, (z - z0) / (z1 - z0))); return k < 0.5 ? [[a, 1 - k], [b, k]] : [[b, k], [a, 1 - k]]; } } return [[pts[pts.length - 1][1], 1]]; };
  const bodyW = R.skin((p) => along(p.z, [[-0.2, 'pelvis'], [-0.06, 'pelvis'], [0.05, 'root'], [0.12, 'root'], [0.2, 'chest'], [0.24, 'chest'], [0.3, 'neck']]));
  const rOf = (z) => { for (let i = 0; i < prof.length - 1; i++) if (z <= prof[i + 1][0]) { const [z0, r0] = prof[i], [z1, r1] = prof[i + 1]; return r0 + (r1 - r0) * (z - z0) / Math.max(1e-6, z1 - z0); } return 0; };
  R.part(hull(prof, 28, cy, 0.92), bodyW, furC);
  // the coat: a few big ragged clumps where the reference's shag is heaviest, the hull smooth between them (the kit's
  // chunky style: critic round R2, a coat of shingles read as a pine cone): a crest bristling along the spine, a ruff over
  // the shoulders and neck, clumps on the haunches and flanks, each a broad blade of fur lighter at its tip
  const clump = (z, a, len, w, lift = 0.35, back = 0.9) => {
    const r = rOf(z) * 0.9, at = V(Math.sin(a) * r, cy(z) + Math.cos(a) * r * 0.92, z), out = V(Math.sin(a), Math.cos(a) * 0.92, 0).normalize();
    const dir = out.clone().multiplyScalar(lift).add(V(0, -0.1, -back)).normalize(), tip = at.clone().add(dir.clone().multiplyScalar(len));
    // (a blade of fur, not a quill: the cone pressed flat against the body, round S2)
    const g = limb(at.clone().add(out.clone().multiplyScalar(-0.01)), tip, w, 0.003, 4), P = g.attributes.position, ax = out.clone().sub(dir.clone().multiplyScalar(out.dot(dir))).normalize(), v = V(0, 0, 0);
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); const d = v.clone().sub(at).dot(ax); v.addScaledVector(ax, -0.55 * d); P.setXYZ(i, v.x, v.y, v.z); }
    R.part(g, bodyW, (p, n) => (p.distanceTo(at) > len * 0.55 ? furTop : mixC(fur, furTop, 0.15)));
  };
  for (let i = 0; i < 9; i++) { const z = -0.24 + i * 0.05, h = hash3(i, 7, 1, 5); clump(z, (i % 2 ? 0.12 : -0.12) + (h - 0.5) * 0.15, (0.048 + 0.025 * h) * (z > 0.05 ? 0.6 : 1), 0.036, z > 0.05 ? 0.12 : 0.22); }   // (round S2: shaded smooth, the crest read as quills from the camera: laid flatter)   // the crest (low at the front: the head shows over it)
  for (const s of [1, -1]) {
    for (let i = 0; i < 4; i++) { const h = hash3(i, s, 2, 6); clump(0.1 + i * 0.03, s * (0.8 + 0.3 * i), 0.055 + 0.02 * h, 0.03, 0.25, 0.85); }   // the ruff, at the shoulders' sides (low: the head over it)
    for (let i = 0; i < 4; i++) { const h = hash3(i, s, 4, 7); clump(-0.22 + i * 0.09, s * (0.95 + 0.25 * (i % 2)), 0.06 + 0.03 * h, 0.03, 0.3, 0.9); }   // the flanks
    clump(-0.18, s * 0.6, 0.075, 0.034, 0.4, 0.95);                                         // the haunch
  }
  for (const a of [-0.5, 0, 0.5]) clump(-0.29, a, 0.06, 0.034, 0.6, 0.85);                  // (over the rump: round R5, its bare end read dark and flat)
  // the head: big, the brow heavy, the eyes small coals under it, the snout blunt, the mouth open on its teeth
  R.part(blob(V(0, 0.262, 0.31), [0.1, 0.09, 0.1], [12, 9]), 'head', furC);
  for (const s of [1, -1]) for (const [y, z] of [[0.245, 0.31], [0.28, 0.29], [0.215, 0.33]]) R.part(limb(V(0.075 * s, y, z), V(0.125 * s, y - 0.015, z - 0.055), 0.024, 0.002, 3), 'head', furTop);   // cheek tufts
  for (const s of [1, -1]) R.part(blob(V(0, 0, 0), [0.04, 0.016, 0.03], [8, 5]).rotateZ(-0.42 * s).translate(0.036 * s, 0.3, 0.362), 'head', fur);   // the brow: two ridges low at the snout, a scowl (round S4: one band read as a teddy bear's)
  R.part(limb(V(0, 0.258, 0.36), V(0, 0.24, 0.47), 0.06, 0.03, 8), 'head', furC);         // the snout, blunt
  R.part(blob(V(0, 0.246, 0.472), [0.02, 0.016, 0.013], [6, 4]), 'head', skin);           // the nose
  R.part(blob(V(0, 0.21, 0.4), [0.04, 0.024, 0.06], [8, 6]), 'head', maw);             // the open mouth
  for (const s of [1, -1]) {
    R.part(limb(V(0.01 * s, 0.222, 0.46), V(0.01 * s, 0.165, 0.466), 0.01, 0.004, 4), 'head', tooth);   // the incisors, long
    R.part(limb(V(0.033 * s, 0.215, 0.405), V(0.032 * s, 0.185, 0.41), 0.006, 0.001, 3), 'head', tooth);     // fangs
    R.part(blob(V(0.05 * s, 0.283, 0.388), [0.014, 0.012, 0.009], [6, 4]), 'head', new THREE.Color('#ff5530'), true);   // the eyes, coals
    R.part(placed(blob(V(0, 0, 0), [0.04, 0.044, 0.012], [8, 6]), 0.5 * s, V(0.066 * s, 0.33, 0.275)), 'head', fur);      // the ears, small and round
    R.part(placed(blob(V(0, 0, 0.006), [0.029, 0.033, 0.008], [6, 4]), 0.5 * s, V(0.066 * s, 0.33, 0.275)), 'head', skin);
  }
  R.part(blob(V(0, 0.19, 0.4), [0.034, 0.017, 0.055], [8, 5]), 'jaw', furC);               // the lower jaw, hung open
  for (const s of [1, -1]) R.part(limb(V(0.007 * s, 0.192, 0.448), V(0.007 * s, 0.222, 0.452), 0.007, 0.003, 4), 'jaw', tooth);
  // the tail: thick at its root, ringed, tapering to nothing
  const tl = [V(0, 0.19, -0.27), ...tail, V(0.13, 0.015, -0.8), V(0.16, 0.012, -0.9)], tb = ['pelvis', 'tail1', 'tail2', 'tail3', 'tail4', 'tail4'];
  for (let i = 0; i < tl.length - 1; i++) for (let k = 0; k < 3; k++) {
    const a0 = tl[i].clone().lerp(tl[i + 1], k / 3), a1 = tl[i].clone().lerp(tl[i + 1], (k + 1) / 3), u = (i * 3 + k) / ((tl.length - 1) * 3);
    R.part(limb(a0, a1, 0.036 * (1 - u) + 0.004, 0.036 * (1 - u - 1 / 18) + 0.004, 6), tb[i], k === 2 ? ring : tailC);
  }
  // the limbs: furred above, the hands and feet bare, long-fingered and clawed
  const hand = (at, fwd, bone, s, len) => {
    R.part(blob(at, [0.026, 0.012, 0.03], [6, 4]), bone, skin);
    for (let f = -1.5; f <= 1.5; f++) { const a = f * 0.32 + 0.1 * s, d = V(Math.sin(a) * fwd.z + fwd.x, 0, Math.cos(a) * fwd.z), b = at.clone().add(d.clone().multiplyScalar(0.015)), e = b.clone().add(d.clone().multiplyScalar(len)); e.y = 0.004;
      R.part(limb(b, e, 0.007, 0.004, 3), bone, skin); R.part(limb(e, e.clone().add(d.clone().multiplyScalar(0.016)).add(V(0, -0.003, 0)), 0.004, 0.001, 3), bone, claw); }
  };
  for (const s of [1, -1]) {
    R.part(limb(V(0.085 * s, 0.2, 0.15), V(0.095 * s, 0.1, 0.2), 0.052, 0.036), `armU${s}`, furC);
    R.part(limb(V(0.095 * s, 0.1, 0.2), V(0.095 * s, 0.025, 0.215), 0.036, 0.024), `armL${s}`, furC);
    R.part(limb(V(0.1 * s, 0.09, 0.19), V(0.12 * s, 0.05, 0.17), 0.018, 0.002, 3), `armL${s}`, furTop);   // (a tuft at the elbow)
    hand(V(0.095 * s, 0.012, 0.235), V(0, 0, 1), `paw${s}`, s, 0.045);
    R.part(blob(V(0.1 * s, 0.17, -0.17), [0.06, 0.075, 0.085], [8, 6]), `legU${s}`, furC);   // the haunch
    R.part(limb(V(0.11 * s, 0.11, -0.12), V(0.11 * s, 0.03, -0.2), 0.024, 0.016), `legL${s}`, fur);
    R.part(blob(V(0.11 * s, 0.014, -0.165), [0.026, 0.012, 0.055], [6, 4]), `foot${s}`, skin);
    hand(V(0.11 * s, 0.01, -0.13), V(0, 0, 1), `foot${s}`, s, 0.04);
  }
  if (o.king) king(R, tail);
  // (in the game, round R5: from the camera's height the hump and ruff hid a head hung low and it read as a hedgehog; the
  // head raised over the shoulders, as the reference's snarl: the bone and everything on it and the jaw)
  const lift = V(0, 0.045, 0.015), hb = [R.bones.indexOf(R.by.get('head')), R.bones.indexOf(R.by.get('jaw'))];
  R.by.get('head').position.add(lift); R.by.get('head').userData.at.add(lift); R.by.get('jaw').userData.at.add(lift);
  // (and a quarter bigger, round R6: from the camera's height the face was small under the back; the reference's head is
  // a third of the rat)
  const hc = R.by.get('head').userData.at.clone(), HK = o.king ? 1.1 : 1.25;
  for (const q of R.parts) if (hb.includes(q.bone)) q.geo.translate(lift.x - hc.x, lift.y - hc.y, lift.z - hc.z).scale(HK, HK, HK).translate(hc.x, hc.y, hc.z);
  const jw = R.by.get('jaw'); jw.position.multiplyScalar(HK); jw.userData.at.copy(hc).add(jw.position);
  R.part(limb(V(0, 0.235, 0.24), V(0, 0.28, 0.31), 0.075, 0.07, 8), 'neck', furC);   // (the neck, thick, under it)
  const root3 = R.mesh(o.eyes || '#ff4020');
  const legs = (t, A = 1) => {                                  // a scurry: the diagonal pairs together
    const q = {};
    for (const s of [1, -1]) for (const [u, l, ph] of [[`armU${s}`, `armL${s}`, s > 0 ? 0 : 0.5], [`legU${s}`, `legL${s}`, s > 0 ? 0.5 : 0]]) {
      const sw = S(t + ph), lift = Math.max(0, C(t + ph));
      q[u] = qe(-0.55 * A * sw, 0, 0); q[l] = qe((u.startsWith('arm') ? 0.9 : -0.9) * A * lift, 0, 0);
    }
    return q;
  };
  const tailSway = (t, a = 0.25, k = 1) => Object.fromEntries([1, 2, 3, 4].map((i) => [`tail${i}`, qe(0, a * S(k * t - i * 0.12), 0)]));
  const clips = [
    // (the owner, 2026-11-10: "non humanoid NPCs should also have some idle movements": a loop of four seconds, a rat's
    // business in it: breathing, a sniff with the head up and the nose working, a look round, a paw wiped over the face,
    // the tail sweeping and flicking. The king, heavier, five: no grooming, a longer look and a snarl, the knot dragged)
    clip(R, 'Idle', K ? 5.0 : 4.0, (t) => {
      const sn = bell(0.06, 0.14, 0.34, t), lk = bell(0.38, 0.46, 0.7, t), turn = S((t - 0.38) / 0.32 * 0.5 + 0.25) * lk, gr = K ? 0 : bell(0.72, 0.8, 0.94, t), fl = bell(0.52, 0.55, 0.6, t);
      const br = S(t * (K ? 5 : 6)), tw = 0.05 * S(t * 32) * sn, snarl = K ? bell(0.72, 0.8, 0.95, t) : 0;
      return { q: {
        ...Object.fromEntries([1, 2, 3, 4].map((i) => [`tail${i}`, qe(0, 0.2 * S(t * 2 - i * 0.1) + 0.5 * fl * (i > 2 ? 1 : 0.3), 0.04 * S(t * 2 - i * 0.1))])),
        chest: qe(0.03 * br - 0.1 * sn, 0.15 * turn, 0), pelvis: qe(-0.015 * br, -0.06 * turn, 0.03 * S(t)),
        neck: qe(-0.2 * sn + 0.25 * gr, 0.25 * turn, 0), head: qe(-0.15 * sn + tw + 0.15 * gr - 0.1 * snarl, 0.35 * turn + 0.2 * gr, 0.1 * turn + 0.25 * gr),
        jaw: qe(0.2 + 0.15 * Math.max(0, S(t * 16)) * sn + 0.55 * snarl, 0, 0),
        root: qe(-0.3 * gr, 0, 0), armU1: qe(-1.5 * gr, 0, 0.25 * gr), armL1: qe(1.4 * gr, 0, 0), paw1: qe(-0.6 * gr * (1 + 0.3 * S(t * 24)), 0, 0), 'armU-1': qe(-0.35 * gr, 0, 0),
        legU1: qe(0.06 * sn, 0, 0), 'legU-1': qe(0.06 * sn, 0, 0) },
        p: { root: V(0, 0.004 * br + 0.022 * sn + 0.02 * gr, -0.01 * sn - 0.04 * gr) } };   // (grooming, it sits back on its haunches)
    }),
    clip(R, 'Walk', 0.42, (t) => ({ q: { ...legs(t), ...tailSway(t, 0.3, 1), pelvis: qe(0, 0.08 * S(t), 0), chest: qe(0, -0.06 * S(t), 0), head: qe(0.06 * S(t * 2), 0, 0) }, p: { root: V(0, 0.012 * Math.abs(S(t)), 0) } })),
    clip(R, 'Attack', 0.6, (t) => { const k = bell(0.15, 0.45, 0.85, t), w = bell(0, 0.15, 0.3, t); return { q: { ...tailSway(t, 0.3, 2), root: qe(-0.15 * w + 0.12 * k, 0, 0), chest: qe(0.2 * k, 0, 0), neck: qe(0.25 * k - 0.3 * w, 0, 0), head: qe(-0.35 * k, 0, 0), jaw: qe(0.85 * bell(0.15, 0.36, 0.5, t), 0, 0), armU1: qe(-0.6 * k, 0, 0), 'armU-1': qe(-0.6 * k, 0, 0) }, p: { root: V(0, 0.02 * w - 0.02 * k, 0.16 * k - 0.03 * w) } }; }),
    clip(R, 'Attack2', 0.55, (t) => { const k = bell(0.1, 0.35, 0.8, t); return { q: { ...tailSway(t, 0.2), root: qe(-0.35 * k, 0, 0), armU1: qe(-1.3 * bell(0.2, 0.4, 0.6, t), 0, 0.2), 'armU-1': qe(-1.3 * bell(0.35, 0.55, 0.75, t), 0, -0.2), jaw: qe(0.5 * k, 0, 0) }, p: { root: V(0, 0.03 * k, 0.03 * k) } }; }),
    clip(R, 'Heavy', 0.9, (t) => { const c = bell(0, 0.25, 0.4, t), j = bell(0.3, 0.55, 0.8, t); return { q: { ...legs(t * 0.5, 0.6 * j), ...tailSway(t, 0.4), root: qe(0.15 * c - 0.25 * j, 0, 0), jaw: qe(0.7 * j, 0, 0) }, p: { root: V(0, -0.04 * c + 0.14 * j, 0.28 * ease(0.3, 0.8, t)) } }; }),
    clip(R, 'Hit', 0.4, (t) => { const k = bell(0, 0.25, 1, t); return { q: { ...tailSway(t, 0.5, 2), head: qe(-0.35 * k, 0.3 * k, 0), chest: qe(-0.15 * k, 0, 0) }, p: { root: V(0, 0, -0.05 * k) } }; }),
    clip(R, 'Death', 1.0, (t) => { const k = ease(0, 0.6, t); return { q: { root: qe(0, 0, 1.45 * k), head: qe(0.3 * k, 0, 0), jaw: qe(0.4 * k, 0, 0), armU1: qe(-0.6 * k, 0, 0), 'armU-1': qe(0.4 * k, 0, 0), legU1: qe(0.5 * k, 0, 0), 'legU-1': qe(-0.3 * k, 0, 0), ...tailSway(0, 0) }, p: { root: V(0, -0.07 * k, 0) } }; }),
    clip(R, 'Cast', 0.8, (t) => { const k = bell(0.1, 0.5, 0.9, t); return { q: { root: qe(-0.5 * k, 0, 0), head: qe(-0.4 * k, 0, 0), jaw: qe(0.8 * k, 0, 0), ...tailSway(t, 0.3) }, p: { root: V(0, 0.05 * k, 0) } }; }),   // (a squeal: the plague rat's call, if a rat casts)
  ];
  return { root: root3, clips };
}

// The Rat King (a boss): the biggest of them, crowned with nails bent into a ring, a rag of purple over its shoulders,
// its yellow incisors long, and behind it the knot: rats grown together by their tails, dragged where it goes, their eyes
// lit. The knot rides the tail's last bones, so it swings and bumps as the tail does.
function king(R, tail) {
  const rust = new THREE.Color('#8a5a24'), brass = new THREE.Color('#9a7a34'), cloak = new THREE.Color('#2a1226'), cloakHi = new THREE.Color('#3c1c36');   /* (darker: in the game's light it glowed magenta) */
  const tooth = new THREE.Color('#d8c27a'), scar = new THREE.Color('#b07a72'), tailC = new THREE.Color('#8a6460'), fur = new THREE.Color('#3a342e'), furHi = new THREE.Color('#5a534a');
  // the crown: a ring and seven bent nails standing out of it
  R.part(new THREE.TorusGeometry(0.047, 0.009, 4, 12).rotateX(Math.PI / 2 - 0.25).translate(0, 0.315, 0.3), 'head', brass);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2, d = V(Math.sin(a), 0, Math.cos(a)), b = V(0, 0.318, 0.3).add(d.clone().multiplyScalar(0.046));
    const tip = b.clone().add(d.clone().multiplyScalar(0.018)).add(V(0, 0.05 + (i % 2) * 0.015, 0));
    R.part(limb(b, tip, 0.008, 0.002, 4), 'head', i % 2 ? rust : brass);
  }
  // the incisors, long; a scar over one eye; the cloak's rag over the shoulders, its edge torn
  for (const s of [1, -1]) R.part(limb(V(0.007 * s, 0.226, 0.462), V(0.008 * s, 0.19, 0.468), 0.007, 0.004, 4), 'head', tooth);
  R.part(limb(V(0.05, 0.31, 0.33), V(0.03, 0.25, 0.4), 0.005, 0.004, 3), 'head', scar);
  // the shoulders heavier than a rat's, a ruff of matted fur round the neck
  R.part(blob(V(0, 0.27, 0.13), [0.115, 0.1, 0.12], [10, 8]), 'chest', (p, n) => (n.y > 0.55 ? furHi : fur));
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, d = V(Math.sin(a), Math.cos(a) * 0.8, 0), b = V(0, 0.26, 0.25).add(d.clone().multiplyScalar(0.075)); R.part(limb(b, b.clone().add(d.clone().multiplyScalar(0.05)).add(V(0, 0, -0.04)), 0.02, 0.003, 3), 'neck', i % 3 ? fur : furHi); }
  // the cape: a rag of purple over the shoulders, hanging down both flanks and over the haunches in tatters, a clasp at the throat
  const capeC = (p, n) => (n.y > 0.5 ? cloakHi : cloak);
  R.part(blob(V(0, 0.275, 0.02), [0.172, 0.075, 0.22], [12, 8]), 'root', capeC);   // (round S2: a rounder one read as a shell)   // (wider than the back: it hangs down the flanks)
  for (let i = 0; i < 10; i++) { const a = (i / 9) * Math.PI - Math.PI / 2, z = 0.02 + 0.21 * Math.sin(a); for (const s of [1, -1]) { const top = V(0.165 * s * Math.cos(a * 0.85), 0.22, z); R.part(limb(top, top.clone().add(V(0.012 * s, -0.04 - 0.02 * (i % 2), -0.01)), 0.022, 0.003, 3), 'root', cloak); } }
  R.part(blob(V(0, 0.255, 0.33), [0.016, 0.016, 0.01], [6, 4]), 'neck', brass);
  // the knot: the tails tangled (a torus knot) and six rats round it, heads out, on the tail's last two bones
  const at = tail[3].clone().add(V(0.02, 0.03, -0.06));
  R.part(new THREE.TorusKnotGeometry(0.045, 0.012, 40, 5, 2, 3).translate(at.x, at.y + 0.01, at.z), 'tail4', tailC);
  for (let i = 0; i < 6; i++) {
    const yaw = (i / 6) * Math.PI * 2 + 0.3, d = V(Math.sin(yaw), 0, Math.cos(yaw)), c = at.clone().add(d.clone().multiplyScalar(0.085)).add(V(0, (i % 2) * 0.02, 0));
    const bone = i < 3 ? 'tail4' : 'tail3', sc = 0.85 + (i % 3) * 0.12;
    const furC = (p, n) => (n.y > 0.5 ? furHi : fur);
    R.part(placed(blob(V(0, 0.035 * sc, 0), [0.04 * sc, 0.036 * sc, 0.065 * sc], [8, 6]), yaw, c), bone, furC);
    R.part(placed(limb(V(0, 0.04 * sc, 0.05 * sc), V(0, 0.03 * sc, 0.115 * sc), 0.026 * sc, 0.007, 5), yaw, c), bone, furC);
    for (const s of [1, -1]) {
      R.part(placed(blob(V(0.02 * s * sc, 0.06 * sc, 0.055 * sc), [0.016 * sc, 0.017 * sc, 0.005], [6, 4]), yaw, c), bone, scar);
      R.part(placed(blob(V(0.014 * s * sc, 0.05 * sc, 0.085 * sc), [0.006, 0.006, 0.005], [5, 3]), yaw, c), bone, new THREE.Color('#ff5530'), true);
      R.part(placed(limb(V(0.03 * s * sc, 0.02, 0.03 * sc), V(0.05 * s * sc, 0.0, 0.05 * sc), 0.008, 0.005, 4), yaw, c), bone, fur);
    }
  }
}

// ── the giant spider (the arachnid) ────────────────────────────────────────────────────────────────────────────────────
// A cellar spider grown wrong: low and wide, eight banded legs, a swollen abdomen with a pale mark, eight eyes catching
// the light, the fangs working.
// The Spider Queen (a boss): the spider grown into a brood-mother. An egg-sac abdomen half again as long, ringed in bone
// and glowing with the eggs packed under its skin; a crown of bone spines; forelegs long and raised; fangs like sickles.
function queen(R, { dark, band, mark }) {
  const bone = new THREE.Color('#d6ccb2'), egg = new THREE.Color('#9ccc5a');
  const sac = (p, n) => { const zc = (p.z + 0.4) / 0.3, ring = Math.sin((p.z + 0.4) * 30) > 0.72; return n.y > 0.62 && Math.abs(zc) < 0.9 && Math.abs(p.x) < 0.014 + 0.05 * Math.abs(zc) ? mark : ring ? band : dark; };   // (an hourglass, in bone)
  R.part(blob(V(0, 0.4, -0.4), [0.25, 0.22, 0.38], [14, 10], -0.3), 'abdomen', sac);
  R.part(limb(V(0, 0.3, -0.74), V(0, 0.25, -0.8), 0.04, 0.014), 'abdomen', band);
  // the eggs, glowing under the skin of its flanks and back: a cluster each side and a line along the top
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2, z = -0.4 + 0.24 * Math.cos(a * 1.7), side = i % 2 ? 1 : -1, y = 0.4 + 0.12 * Math.sin(a * 2.3), x = side * Math.sqrt(Math.max(0, 1 - ((y - 0.4) / 0.22) ** 2 - ((z + 0.4) / 0.38) ** 2)) * 0.25 * 0.97;
    R.part(blob(V(x, y, z), [0.022, 0.018, 0.022], [6, 4]), 'abdomen', egg, true);
  }
  // the crown: five spines of bone along the cephalothorax's rear rim, raking back
  for (let i = 0; i < 5; i++) { const x = (i - 2) * 0.04, b = V(x, 0.34, 0.06 - Math.abs(i - 2) * 0.012); R.part(limb(b, b.clone().add(V(x * 0.6, 0.11 - Math.abs(i - 2) * 0.025, -0.07)), 0.014, 0.002, 4), 'ceph', bone); }
  for (const s of [1, -1]) R.part(limb(V(0.03 * s, 0.24, 0.3), V(0.045 * s, 0.13, 0.31), 0.012, 0.002, 4), `fang${s}`, bone);   // (sickles)
}

function spider(o = {}) {
  const R = new Rig(o.seed || 23), dark = new THREE.Color(o.body || '#241d1a'), band = new THREE.Color(o.band || '#5e4b3a'), mark = new THREE.Color(o.mark || '#b8ab8e');
  const legC = dark.clone().lerp(band, 0.4);   // (the legs a shade lighter than the body: on a dark floor they vanished, critic round in the game)
  const root = R.bone('root', null, V(0, 0.28, 0)), ceph = R.bone('ceph', root, V(0, 0.29, 0.1)), _abd = R.bone('abdomen', root, V(0, 0.31, -0.08));
  for (const s of [1, -1]) { const f = R.bone(`fang${s}`, ceph, V(0.035 * s, 0.25, 0.27)); R.bone(`palp${s}`, ceph, V(0.06 * s, 0.27, 0.24)); void f; }
  const Q = !!o.queen, LEG = [[38, Q ? 1.4 : 1.15], [72, 1.0], [108, 0.95], [142, 1.1]], legs = [];   // (the queen's forelegs long, raised to strike)
  for (const s of [1, -1]) LEG.forEach(([deg, k], i) => {
    const a = (deg * Math.PI) / 180, d = V(Math.sin(a) * s, 0, Math.cos(a)), at = V(0, 0.29, 0.1).add(d.clone().multiplyScalar(0.085));
    const knee = at.clone().add(d.clone().multiplyScalar(0.25 * k)).add(V(0, 0.19 * k, 0));
    const ankle = knee.clone().add(d.clone().multiplyScalar(0.27 * k)).add(V(0, -0.3 * k, 0));
    const tip = ankle.clone().add(d.clone().multiplyScalar(0.13 * k)); tip.y = 0.005;
    const A = R.bone(`leg${s}${i}a`, ceph, at), B = R.bone(`leg${s}${i}b`, A, knee); R.bone(`leg${s}${i}c`, B, ankle);
    legs.push({ s, i, d, k: d.clone().cross(UP).normalize(), name: `leg${s}${i}` });
    R.part(limb(at, knee, 0.03 * k, 0.025 * k), `leg${s}${i}a`, legC);
    R.part(blob(knee, [0.03 * k, 0.03 * k, 0.03 * k], [6, 4]), `leg${s}${i}b`, band);
    R.part(limb(knee, ankle, 0.024 * k, 0.017 * k), `leg${s}${i}b`, legC);
    R.part(blob(ankle, [0.02 * k, 0.02 * k, 0.02 * k], [6, 4]), `leg${s}${i}c`, band);
    R.part(limb(ankle, tip, 0.016 * k, 0.005), `leg${s}${i}c`, legC);
  });
  R.part(blob(V(0, 0.3, 0.1), [0.115, 0.07, 0.135]), 'ceph', dark);                     // the cephalothorax
  R.part(blob(V(0, 0.315, 0.225), [0.07, 0.055, 0.055]), 'ceph', dark);                 // the head
  // the abdomen, swollen, tilted up, a pale chevron down its back (the queen's: an egg-sac, half again as long, banded)
  if (!Q) {
    R.part(blob(V(0, 0.36, -0.29), [0.19, 0.165, 0.25], [12, 9], -0.25), 'abdomen', (p, n) => (n.y > 0.55 && Math.abs(p.x) < 0.012 + 0.03 * Math.max(0, Math.sin((p.z + 0.29) * 22)) ? mark : dark));
    R.part(limb(V(0, 0.27, -0.5), V(0, 0.24, -0.54), 0.03, 0.012), 'abdomen', band);    // the spinnerets
  } else queen(R, { dark, band, mark });
  for (const s of [1, -1]) {
    R.part(limb(V(0.035 * s, 0.27, 0.26), V(0.032 * s, 0.22, 0.3), 0.022, 0.016), `fang${s}`, dark);
    R.part(limb(V(0.032 * s, 0.22, 0.3), V(0.025 * s, 0.17, 0.29), 0.013, 0.003), `fang${s}`, new THREE.Color('#1a1012'));
    R.part(limb(V(0.06 * s, 0.27, 0.24), V(0.075 * s, 0.24, 0.33), 0.012, 0.009), `palp${s}`, band);
    R.part(limb(V(0.075 * s, 0.24, 0.33), V(0.07 * s, 0.19, 0.36), 0.009, 0.006), `palp${s}`, dark);
    // eight eyes: two large forward, six round them
    for (const [x, y, z, r] of [[0.018, 0.335, 0.272, 0.014], [0.045, 0.34, 0.258, 0.01], [0.03, 0.358, 0.25, 0.009], [0.055, 0.322, 0.252, 0.008]]) R.part(blob(V(x * s, y, z), [r, r, r], [6, 4]), 'ceph', new THREE.Color('#e8ff90'), true);
  }
  const root3 = R.mesh(o.eyes || '#b8e060', o.queen ? 1.25 : 1.6);
  // a leg's pose: swing (yaw, forward +), lift (the femur up), fold (knee and ankle bent in)
  const legQ = (L, swing, lift, fold = 0) => ({
    [`${L.name}a`]: qa(UP, -L.s * swing).multiply(qa(L.k, lift)),
    [`${L.name}b`]: qa(L.k, -fold), [`${L.name}c`]: qa(L.k, -fold * 0.6),
  });
  const walk = (t, A = 1) => {                                  // the alternating tetrapod: L0 R1 L2 R3, then the others
    let q = {};
    for (const L of legs) { const ph = ((L.i + (L.s > 0 ? 0 : 1)) % 2) * 0.5, sw = S(t + ph), lift = Math.max(0, C(t + ph)); q = { ...q, ...legQ(L, 0.28 * A * sw, 0.32 * A * lift, 0.25 * A * lift) }; }
    return q;
  };
  const fangs = (k) => ({ fang1: qe(-0.6 * k, 0, 0.35 * k), 'fang-1': qe(-0.6 * k, 0, -0.35 * k) });
  const palps = (t) => ({ palp1: qe(0.3 * S(t * 3), 0, 0), 'palp-1': qe(0.3 * S(t * 3 + 0.5), 0, 0) });
  const front = (k, extra = 0) => Object.assign({}, ...legs.filter((L) => L.i === 0).map((L) => legQ(L, 0.25 * k, (0.9 + extra) * k, -0.4 * k)));
  const clips = [
    // (idle, four seconds: breathing in the abdomen, the palps never still, the fangs flexing; one leg at a time lifted and
    // set down, the forelegs feeling ahead, the body turning a little on them. The queen's forelegs raised and weaving, her
    // sac swelling with the eggs)
    clip(R, 'Idle', Q ? 5.0 : 4.0, (t) => {
      const seq = [[0, 1, 0.06], [1, -1, 0.2], [0, -1, 0.34], [2, 1, 0.48], [1, 1, 0.6], [3, -1, 0.72], [2, -1, 0.82], [3, 1, 0.9]];
      let q = { ...walk(0, 0) };
      for (const L of legs) {
        const st = seq.find(([i, s]) => i === L.i && s === L.s), u = bell(st[2], st[2] + 0.04, st[2] + 0.1, t), feel = L.i === 0 ? 1 : 0.45;
        const raise = Q && L.i === 0 ? 0.55 + 0.15 * S(t * 3 + L.s * 0.25) : 0;
        q = { ...q, ...legQ(L, 0.12 * u * feel + (Q && L.i === 0 ? 0.2 : 0) + 0.04 * S(t + L.s * 0.25), (0.35 * u + 0.08 * u * S(t * 20)) * feel + raise, 0.25 * u - (raise ? 0.3 : 0)) };
      }
      const br = S(t * (Q ? 4 : 5)), fg = bell(0.42, 0.48, 0.58, t);
      return { q: { ...q, ...palps(t * 4), ...fangs(0.15 + 0.5 * fg * (0.6 + 0.4 * S(t * 24))), abdomen: qe(0.05 * br, 0.04 * S(t), 0), root: qe(0.02 * S(t * 2), 0.07 * S(t), 0.015 * S(t)) },
        p: { root: V(0, 0.005 * br, 0) }, s: { abdomen: V(1 + (Q ? 0.04 : 0.025) * br, 1 + (Q ? 0.05 : 0.03) * br, 1 + (Q ? 0.03 : 0.02) * br) } };
    }),
    clip(R, 'Walk', 0.55, (t) => ({ q: { ...walk(t), ...palps(t), abdomen: qe(0.05 * S(t * 2), 0.06 * S(t), 0) }, p: { root: V(0.008 * S(t), 0.01 * Math.abs(S(t * 2)), 0) } })),
    clip(R, 'Attack', 0.7, (t) => { const r = bell(0, 0.3, 0.55, t), s = bell(0.35, 0.5, 0.85, t); return { q: { ...walk(0, 0), ...front(r - 0.3 * s), ...fangs(r * 0.8 + s), root: qe(-0.45 * r + 0.25 * s, 0, 0) }, p: { root: V(0, 0.05 * r, 0.12 * s) } }; }),
    clip(R, 'Attack2', 0.5, (t) => { const s = bell(0.1, 0.35, 0.8, t); return { q: { ...walk(t * 0.5, 0.4), ...fangs(s * 1.2), root: qe(0.12 * s, 0, 0) }, p: { root: V(0, -0.02 * s, 0.09 * s) } }; }),
    clip(R, 'Heavy', 1.0, (t) => { const c = bell(0, 0.25, 0.4, t), j = bell(0.3, 0.55, 0.85, t); return { q: { ...walk(0, 0), ...Object.assign({}, ...legs.map((L) => legQ(L, (L.i < 2 ? 0.3 : -0.25) * j, -0.25 * c + 0.4 * j, 0.4 * c))), ...front(j, 0.3), ...fangs(j), root: qe(-0.3 * j, 0, 0) }, p: { root: V(0, -0.06 * c + 0.18 * j, 0.4 * ease(0.3, 0.85, t)) } }; }),
    clip(R, 'Hit', 0.45, (t) => { const k = bell(0, 0.2, 1, t); return { q: { ...Object.assign({}, ...legs.map((L) => legQ(L, 0, 0.3 * k, 0.2 * k))), root: qe(-0.2 * k, 0.15 * k, 0), ...fangs(0.6 * k) }, p: { root: V(0, 0.02 * k, -0.06 * k) } }; }),
    clip(R, 'Death', 1.2, (t) => { const k = ease(0, 0.7, t); return { q: { ...Object.assign({}, ...legs.map((L) => legQ(L, 0, 0.7 * k, 1.9 * k))), ...fangs(0.4 * k), abdomen: qe(0.25 * k, 0, 0) }, p: { root: V(0, -0.16 * k, 0) } }; }),   // the legs curled in under it, as a dead spider's are
    clip(R, 'Cast', 0.8, (t) => { const r = bell(0, 0.35, 0.6, t), s = bell(0.45, 0.55, 0.8, t); return { q: { ...walk(0, 0), ...front(r * 0.7), ...fangs(0.4 + s), root: qe(-0.35 * r + 0.15 * s, 0, 0), abdomen: qe(0.5 * r, 0, 0) }, p: { root: V(0, 0.04 * r, 0.04 * s) } }; }),   // (the web, spat: the spinner's shot)
  ];
  return { root: root3, clips };
}

// ── the fire beetle (the hexapod) ──────────────────────────────────────────────────────────────────────────────────────
// A red fire beetle: low and domed, its wing-cases a lacquered crimson going black at the tips, a dark pronotum, sickle
// mandibles, clubbed feelers, and the two fire-glands over its eyes that give it its name (a third at the tail). Under
// the wing-cases its belly smoulders: they lift for its charge and fly wide when it spits.
function beetle(o = {}) {
  const R = new Rig(o.seed || 31);
  const shell = new THREE.Color(o.shell || '#5e0e10'), shellHi = new THREE.Color(o.shellHi || '#8c1e1c')   /* (round S2: shaded smooth, the brighter read as an orange blob in the game) */, shellLo = new THREE.Color('#3a0b07'), tipC = new THREE.Color('#160a08');
  const chit = new THREE.Color(o.body || '#2a1510'), chitHi = new THREE.Color('#5a2a1c'), leg = new THREE.Color('#1b110d'), legHi = new THREE.Color('#4e2c1e'), ember = new THREE.Color('#ffb050');
  const shellC = (p, n) => (p.z < -0.27 ? tipC : n.y > 0.8 ? shellHi : n.y > 0.45 ? shell : n.y < 0.05 ? shellLo : mixC(shellLo, shell, n.y * 2.2));
  const chitC = (p, n) => (n.y > 0.7 ? chitHi : chit);
  R.bone('root', null, V(0, 0.16, 0)); const thorax = R.by.get('root');
  R.bone('thorax', thorax, V(0, 0.18, 0.15)); R.bone('head', R.by.get('thorax'), V(0, 0.16, 0.27)); R.bone('abdomen', thorax, V(0, 0.17, -0.04));
  for (const s of [1, -1]) {
    R.bone(`elytra${s}`, R.by.get('abdomen'), V(0.02 * s, 0.29, 0.1));
    R.bone(`mand${s}`, R.by.get('head'), V(0.04 * s, 0.13, 0.33));
    R.bone(`ant${s}`, R.by.get('head'), V(0.045 * s, 0.19, 0.32));
  }
  // the belly under the cases: dark plates, the smoulder between them (seen only when they lift)
  R.part(blob(V(0, 0.15, -0.08), [0.15, 0.085, 0.24], [10, 7]), 'abdomen', chit);
  for (let i = 0; i < 4; i++) R.part(blob(V(0, 0.228, -0.0 - i * 0.075), [0.11 - i * 0.017, 0.012, 0.024], [8, 4]), 'abdomen', ember, true);
  R.part(blob(V(0, 0.12, -0.31), [0.03, 0.026, 0.026], [6, 4]), 'abdomen', ember, true);   // the gland at the tail
  // the wing-cases: two lacquered domes meeting in a black seam
  for (const s of [1, -1]) {
    R.part(blob(V(0.05 * s, 0.17, -0.07), [0.12, 0.165, 0.265], [14, 10]), `elytra${s}`, shellC);   // (high and round: one dome, split)
    R.part(limb(V(0.004 * s, 0.335, 0.1), V(0.004 * s, 0.26, -0.3), 0.008, 0.005, 4), `elytra${s}`, tipC);
    for (let k = 0; k < 2; k++) R.part(limb(V((0.045 + k * 0.04) * s, 0.32 - k * 0.035, 0.08), V((0.05 + k * 0.045) * s, 0.27 - k * 0.05, -0.24), 0.005, 0.004, 3), `elytra${s}`, shellLo);   // the grooves
  }
  // the pronotum, broad and ridged; the head; the glands; the eyes; the mandibles; the feelers
  R.part(blob(V(0, 0.205, 0.16), [0.13, 0.085, 0.1], [12, 8]), 'thorax', chitC);
  R.part(limb(V(0, 0.29, 0.21), V(0, 0.28, 0.1), 0.012, 0.01, 4), 'thorax', chitHi);
  R.part(blob(V(0, 0.165, 0.27), [0.085, 0.062, 0.075], [10, 7]), 'head', chitC);
  for (const s of [1, -1]) {
    R.part(blob(V(0.046 * s, 0.215, 0.262), [0.026, 0.022, 0.026], [8, 6]), 'head', ember, true);   // the fire-glands
    R.part(blob(V(0.07 * s, 0.17, 0.3), [0.02, 0.022, 0.018], [6, 4]), 'head', new THREE.Color('#0b0707'));
    R.part(limb(V(0.04 * s, 0.13, 0.33), V(0.09 * s, 0.12, 0.4), 0.022, 0.015, 5), `mand${s}`, chit);
    R.part(limb(V(0.09 * s, 0.12, 0.4), V(0.03 * s, 0.115, 0.47), 0.015, 0.003, 5), `mand${s}`, tipC);
    R.part(limb(V(0.075 * s, 0.12, 0.42), V(0.06 * s, 0.12, 0.425), 0.006, 0.001, 3), `mand${s}`, tipC);   // (a tooth)
    R.part(limb(V(0.045 * s, 0.19, 0.32), V(0.095 * s, 0.27, 0.37), 0.007, 0.006, 4), `ant${s}`, leg);
    R.part(limb(V(0.095 * s, 0.27, 0.37), V(0.135 * s, 0.285, 0.43), 0.006, 0.005, 4), `ant${s}`, leg);
    R.part(blob(V(0.14 * s, 0.288, 0.44), [0.018, 0.012, 0.022], [6, 4]), `ant${s}`, legHi);
  }
  // six legs: spined, the front pair forward, the back pair raked
  const legs = [];
  [[0.15, 35, 0.9], [0.05, 85, 1.0], [-0.06, 135, 1.12]].forEach(([z, deg, k], i) => {
    for (const s of [1, -1]) {
      const a = (deg * Math.PI) / 180, d = V(Math.sin(a) * s, 0, Math.cos(a)), at = V(0.075 * s, 0.1, z);   // (short and close in: a beetle, not a spider)
      const knee = at.clone().add(d.clone().multiplyScalar(0.13 * k)).add(V(0, 0.05, 0)), ankle = knee.clone().add(d.clone().multiplyScalar(0.15 * k)); ankle.y = 0.025;
      const tip = ankle.clone().add(d.clone().multiplyScalar(0.07 * k)); tip.y = 0.004;
      const A = R.bone(`leg${s}${i}a`, R.by.get('root'), at), B = R.bone(`leg${s}${i}b`, A, knee); R.bone(`leg${s}${i}c`, B, ankle);
      legs.push({ s, i, k: d.clone().cross(UP).normalize(), name: `leg${s}${i}` });
      R.part(limb(at, knee, 0.034, 0.026), `leg${s}${i}a`, leg);
      R.part(blob(knee, [0.025, 0.025, 0.025], [6, 4]), `leg${s}${i}b`, legHi);
      R.part(limb(knee, ankle, 0.019, 0.012), `leg${s}${i}b`, leg);
      for (const f of [0.35, 0.7]) { const q = knee.clone().lerp(ankle, f); R.part(limb(q, q.clone().add(d.clone().multiplyScalar(0.035)).add(V(0, 0.01, 0)), 0.006, 0.001, 3), `leg${s}${i}b`, legHi); }   // spines
      R.part(limb(ankle, tip, 0.01, 0.004), `leg${s}${i}c`, leg);
    }
  });
  const root3 = R.mesh(o.glow || '#ff6a14', 1.4);
  const legQ = (L, swing, lift, fold = 0) => ({ [`${L.name}a`]: qa(UP, -L.s * swing).multiply(qa(L.k, lift)), [`${L.name}b`]: qa(L.k, -fold), [`${L.name}c`]: qa(L.k, -fold * 0.5) });
  const walk = (t, A = 1) => { let q = {}; for (const L of legs) { const ph = ((L.i + (L.s > 0 ? 0 : 1)) % 2) * 0.5, sw = S(t + ph), lift = Math.max(0, C(t + ph)); q = { ...q, ...legQ(L, 0.32 * A * sw, 0.35 * A * lift, 0.2 * A * lift) }; } return q; };   // the tripod gait
  const mand = (k) => ({ mand1: qe(0, 0.55 * k, 0), 'mand-1': qe(0, -0.55 * k, 0) });
  const cases = (k, spread = 0) => ({ elytra1: qe(0, 0.3 * spread, 1.05 * k), 'elytra-1': qe(0, -0.3 * spread, -1.05 * k) });
  const feel = (t, a = 1) => ({ ant1: qe(0.25 * a * S(t * 2), 0.3 * a * S(t), 0), 'ant-1': qe(0.25 * a * S(t * 2 + 0.3), -0.3 * a * S(t + 0.2), 0) });
  const clips = [
    // (idle, four seconds: the feelers sweeping and stopping, the mandibles clacking twice, one leg after another shifted,
    // the head turned to look; and once a loop the wing-cases lifted and fluttered, the smoulder under them showing)
    clip(R, 'Idle', 4.0, (t) => {
      const seq = [[0, 1, 0.08], [2, -1, 0.2], [1, 1, 0.3], [0, -1, 0.44], [2, 1, 0.82], [1, -1, 0.9]];
      let q = { ...walk(0, 0) };
      for (const L of legs) { const st = seq.find(([i, s]) => i === L.i && s === L.s), u = bell(st[2], st[2] + 0.035, st[2] + 0.08, t); q = { ...q, ...legQ(L, 0.15 * u * S(st[2] * 7), 0.3 * u, 0.2 * u) }; }
      const cl = bell(0.14, 0.17, 0.2, t) + bell(0.22, 0.25, 0.28, t), fl = bell(0.58, 0.64, 0.76, t), lk = bell(0.32, 0.4, 0.56, t), pause = 1 - 0.8 * lk;
      return { q: { ...q, ...feel(t * 4, pause), ...mand(0.15 + 0.7 * cl), head: qe(0.04 * S(t * 2), 0.3 * lk * S((t - 0.32) * 1.6), 0.08 * lk), thorax: qe(-0.04 * fl, 0, 0),
        ...cases(0.03 * Math.max(0, S(t * 5)) + fl * (0.42 + 0.08 * S(t * 40)), 0.2 * fl), abdomen: qe(-0.06 * fl, 0, 0), root: qe(0.015 * S(t * 2), 0.03 * S(t), 0) },
        p: { root: V(0, 0.004 * S(t * 5) + 0.008 * fl, 0) } };
    }),
    clip(R, 'Walk', 0.42, (t) => ({ q: { ...walk(t), ...feel(t * 2, 0.6), abdomen: qe(0, 0.05 * S(t), 0), head: qe(0, -0.05 * S(t), 0) }, p: { root: V(0.006 * S(t), 0.008 * Math.abs(S(t * 2)), 0) } })),
    clip(R, 'Attack', 0.6, (t) => { const w = bell(0, 0.25, 0.45, t), k = bell(0.3, 0.45, 0.8, t); return { q: { ...walk(0, 0), ...mand(1.0 * w - 0.25 * k), ...feel(t, 0.4), root: qe(-0.12 * w + 0.12 * k, 0, 0), head: qe(-0.2 * w + 0.25 * k, 0, 0) }, p: { root: V(0, 0.015 * w, -0.03 * w + 0.12 * k) } }; }),
    clip(R, 'Attack2', 0.55, (t) => { const w = bell(0, 0.3, 0.5, t), k = bell(0.35, 0.5, 0.85, t); return { q: { ...walk(t * 0.5, 0.3), ...mand(0.4 * w), root: qe(0.12 * w - 0.2 * k, 0.12 * k, 0), thorax: qe(-0.2 * k, 0, 0) }, p: { root: V(0, 0.03 * k, 0.1 * k) } }; }),
    clip(R, 'Heavy', 0.9, (t) => { const c = bell(0, 0.25, 0.4, t), j = bell(0.3, 0.55, 0.85, t); return { q: { ...walk(t * 2, 0.9 * j), ...cases(0.35 * (c + j), 0.3), ...mand(0.8 * j), root: qe(0.1 * c - 0.15 * j, 0, 0) }, p: { root: V(0, -0.03 * c + 0.05 * j, 0.32 * ease(0.3, 0.8, t)) } }; }),
    clip(R, 'Hit', 0.4, (t) => { const k = bell(0, 0.22, 1, t); return { q: { ...Object.assign({}, ...legs.map((L) => legQ(L, 0, 0.25 * k, 0.2 * k))), ...cases(0.12 * k), root: qe(-0.15 * k, 0.15 * k, 0.06 * k), ...feel(t * 3, k) }, p: { root: V(0, 0.02 * k, -0.05 * k) } }; }),
    clip(R, 'Death', 1.2, (t) => { const f = ease(0.05, 0.55, t), k = ease(0.3, 0.9, t); return { q: { root: qe(0, 0, Math.PI * f), ...Object.assign({}, ...legs.map((L) => legQ(L, 0.15 * Math.sin(L.i * 2 + t * 30) * (1 - k) * f, 0.9 * k, 1.6 * k))), ...mand(0.3 * k) }, p: { root: V(0, 0.12 * bell(0.05, 0.3, 0.55, t) + 0.15 * f, 0) } }; }),   // (flipped onto its back, the legs kicking, then curled)
    clip(R, 'Cast', 0.9, (t) => { const o = bell(0.05, 0.35, 0.85, t), s = bell(0.45, 0.55, 0.75, t); return { q: { ...walk(0, 0), ...cases(1.0 * o, 0.5 * o), ...mand(0.9 * o), root: qe(-0.22 * o + 0.18 * s, 0, 0), abdomen: qe(-0.25 * o, 0, 0), head: qe(-0.15 * o + 0.3 * s, 0, 0) }, p: { root: V(0, 0.03 * o, 0.04 * s) } }; }),   // (the cases flung wide, the belly glowing: the spit)
  ];
  return { root: root3, clips };
}

// ── the goblin (the small biped) ───────────────────────────────────────────────────────────────────────────────────────
// After the owner's reference (2026-11-10): two-thirds of a man and hunched, a big bald head a third of its height, bat
// ears out wide and up, ragged at their edges and ringed in brass; a heavy brow over small red eyes sunk deep, a big
// nose, a wide grin of sharp teeth; skinny, a little pot belly, long arms to big long-fingered hands, big bare feet. A
// ragged red scarf over its shoulders on a leather mantle, a belt of round pouches and a buckle, a red rag of a
// loincloth, leather wound round its wrists and shins. No weapon: it fights with its claws.
function goblin(o = {}) {
  const R = new Rig(o.seed || 41);
  // (green, darker than the reference's: the game's figure light lifts it, and a bright green read lime: round W4's lesson)
  const skin = new THREE.Color(o.skin || '#3a5022'), skinHi = new THREE.Color(o.skinHi || '#56702e'), skinLo = new THREE.Color('#203012');   // (round S2: '#47622a' read lime in the game)
  const skinC = (p, n) => (n.y > 0.55 ? mixC(skin, skinHi, (n.y - 0.55) * 2.2) : n.y < -0.4 ? skinLo : skin);
  const red = new THREE.Color(o.rag || '#7e1c14'), redHi = new THREE.Color('#a8321e'), redLo = new THREE.Color('#4a100c');
  const redC = (p, n) => (n.y > 0.6 ? redHi : n.y < -0.3 ? redLo : red);
  const leather = new THREE.Color(o.leather || '#3a2618'), leatherHi = new THREE.Color('#5c3e26'), leatherC = (p, n) => (n.y > 0.5 ? leatherHi : leather);
  const wrap = new THREE.Color('#6a4a30'), wrapLo = new THREE.Color('#4a3220');
  const tooth = new THREE.Color('#e2d6a8'), nail = new THREE.Color('#cfc29a'), mouth = new THREE.Color('#1c0806'), socket = new THREE.Color('#141a0c'), inner = new THREE.Color('#6e3a2c'), brass = new THREE.Color('#b08a3a');
  R.bone('root', null, V(0, 0.3, 0)); R.bone('spine', R.by.get('root'), V(0, 0.37, 0.01)); R.bone('chest', R.by.get('spine'), V(0, 0.45, 0.03));
  R.bone('neck', R.by.get('chest'), V(0, 0.5, 0.06)); R.bone('head', R.by.get('neck'), V(0, 0.56, 0.08)); R.bone('jaw', R.by.get('head'), V(0, 0.545, 0.13));
  for (const s of [1, -1]) {
    const u = R.bone(`armU${s}`, R.by.get('chest'), V(0.1 * s, 0.475, 0.03)), l = R.bone(`armL${s}`, u, V(0.15 * s, 0.36, 0.05)); R.bone(`hand${s}`, l, V(0.165 * s, 0.25, 0.08));
    const h = R.bone(`legU${s}`, R.by.get('root'), V(0.055 * s, 0.29, 0)), k = R.bone(`legL${s}`, h, V(0.07 * s, 0.17, 0.045)); R.bone(`foot${s}`, k, V(0.07 * s, 0.045, -0.01));
  }
  // the body: skinny, a little pot belly, a narrow chest under the mantle
  R.part(blob(V(0, 0.3, 0.005), [0.068, 0.05, 0.058], [8, 6]), 'root', skinC);
  R.part(blob(V(0, 0.375, 0.04), [0.07, 0.068, 0.068], [9, 7]), 'spine', skinC);                     // the belly
  R.part(blob(V(0, 0.445, 0.03), [0.08, 0.06, 0.058], [8, 6]), 'chest', skinC);
  for (const s of [1, -1]) R.part(limb(V(0.025 * s, 0.45, 0.085), V(0.03 * s, 0.415, 0.088), 0.007, 0.004), 'chest', skinLo);   // (ribs showing under the skin)
  R.part(limb(V(0, 0.47, 0.05), V(0, 0.55, 0.085), 0.03, 0.026), 'neck', skinC);
  // the mantle and the scarf: dark leather over the shoulders, a V down the back; over it the red scarf wound round the
  // neck in a thick roll and hanging in rags down the chest and the back
  R.part(blob(V(0, 0.478, 0.025), [0.125, 0.04, 0.088], [9, 6]), 'chest', leatherC);
  R.part(limb(V(0, 0.49, -0.04), V(0, 0.4, -0.06), 0.06, 0.004, 4), 'chest', leather);           // (the V at the back)
  for (const s of [1, -1]) R.part(limb(V(0.1 * s, 0.47, 0.0), V(0.12 * s, 0.43, 0.0), 0.04, 0.006, 4), 'chest', leather);
  R.part(new THREE.TorusGeometry(0.062, 0.03, 10, 20).rotateX(Math.PI / 2 - 0.25).scale(1.25, 1, 1.1).translate(0, 0.505, 0.045), 'chest', redC);   // the roll round the neck
  const rag = (a, b, w, bone, c = redC) => R.part(limb(a, b, w, 0.004, 4).scale(1, 1, 1), bone, c);
  for (const [x, l, z] of [[-0.05, 0.1, 0.1], [-0.01, 0.13, 0.11], [0.035, 0.09, 0.105]]) rag(V(x, 0.49, z), V(x * 1.2, 0.49 - l, z + 0.012), 0.024, 'chest');   // down the chest
  for (const [x, l] of [[-0.06, 0.1], [-0.02, 0.14], [0.03, 0.12], [0.07, 0.09]]) rag(V(x, 0.5, -0.02), V(x * 1.15, 0.5 - l, -0.06), 0.026, 'chest');           // down the back
  for (const s of [1, -1]) rag(V(0.11 * s, 0.49, 0.03), V(0.14 * s, 0.43, 0.03), 0.03, 'chest');
  // the belt: a strap round the waist, a buckle, round pouches at its sides and back
  R.part(new THREE.TorusGeometry(0.072, 0.012, 6, 20).rotateX(Math.PI / 2).scale(1, 1, 1.05).translate(0, 0.325, 0.025), 'root', leatherC);
  R.part(new THREE.BoxGeometry(0.034, 0.03, 0.014).translate(0, 0.325, 0.104), 'root', brass);
  R.part(new THREE.BoxGeometry(0.018, 0.014, 0.016).translate(0, 0.325, 0.106), 'root', leather);
  for (const [x, z, k] of [[0.07, 0.05, 1], [-0.075, 0.03, 0.9], [0.04, -0.06, 0.8]]) {
    R.part(blob(V(x, 0.3, z), [0.026 * k, 0.03 * k, 0.022 * k], [7, 5]), 'root', leatherC);
    R.part(blob(V(x, 0.322, z), [0.024 * k, 0.008, 0.02 * k], [7, 3]), 'root', leather);                  // (its flap)
  }
  // the loincloth: a red rag hanging front and back from the belt, its hem torn
  const cloth = (z, dir) => {
    const pts = [[-0.045, 0], [0.045, 0], [0.04, -0.07], [0.022, -0.085], [0.012, -0.11], [-0.004, -0.09], [-0.022, -0.115], [-0.035, -0.08], [-0.045, -0.075]];
    const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))), { depth: 0.008, bevelEnabled: false });
    g.translate(0, 0, -0.004).rotateX(0.15 * dir).translate(0, 0.32, z); R.part(g, 'root', redC);
  };
  cloth(0.085, -1); cloth(-0.06, 1);
  // the head: big and bald, a heavy brow, the eyes sunk under it, a big nose, a wide grin of sharp teeth
  R.part(blob(V(0, 0.625, 0.07), [0.112, 0.102, 0.108]), 'head', skinC);                     // the skull
  R.part(blob(V(0, 0.58, 0.125), [0.088, 0.058, 0.07], [9, 7]), 'head', skinC);                      // the face, the cheeks
  for (const s of [1, -1]) R.part(blob(V(0.058 * s, 0.57, 0.155), [0.03, 0.026, 0.026], [8, 6]), 'head', skinC);   // (cheeks pushed up by the grin)
  // (the brow: two heavy ridges over the eyes, low at the nose, a scowl; round G1's one band round the skull read as a cap)
  for (const s of [1, -1]) R.part(blob(V(0, 0, 0), [0.042, 0.019, 0.03], [8, 6]).rotateZ(-0.38 * s).translate(0.038 * s, 0.632, 0.168), 'head', skinC);
  R.part(limb(V(0, 0.625, 0.19), V(0, 0.58, 0.235), 0.022, 0.02), 'head', skinC);               // the nose, big and hooked
  R.part(blob(V(0, 0.575, 0.232), [0.024, 0.022, 0.022], [8, 6]), 'head', skinC);
  for (const s of [1, -1]) {
    R.part(blob(V(0.04 * s, 0.608, 0.178), [0.022, 0.016, 0.012], [6, 4]), 'head', socket);         // the sockets, deep
    R.part(blob(V(0.04 * s, 0.608, 0.186), [0.011, 0.009, 0.006], [6, 4]), 'head', new THREE.Color('#ff3a20'), true);   // the eyes, red
  }
  // the grin: a dark mouth wide across the face, teeth along both its lips (the lower on the jaw), the jaw under it
  const arc = (x) => 0.195 - 1.6 * x * x;
  R.part(blob(V(0, 0.548, 0.172), [0.07, 0.016, 0.032], [9, 4]), 'head', mouth);
  for (let i = -4; i <= 4; i++) { const x = i * 0.0145; R.part(limb(V(x, 0.556, arc(x)), V(x, 0.538, arc(x) + 0.003), 0.0065, 0.001, 4), 'head', tooth); }
  for (let i = -3; i <= 3; i++) { const x = i * 0.016 + 0.007; R.part(limb(V(x, 0.534, arc(x) - 0.004), V(x, 0.55, arc(x)), 0.006, 0.001, 4), 'jaw', tooth); }
  R.part(blob(V(0, 0.527, 0.14), [0.07, 0.028, 0.058], [8, 6]), 'jaw', skinC);                        // the jaw, the chin
  // the ears: bat's, out wide and up, ragged along their lower edges, the inside darker; brass rings through them
  const EAR = [[0, -0.04], [0.05, -0.05], [0.07, -0.036], [0.095, -0.048], [0.13, -0.034], [0.145, -0.022], [0.175, -0.024], [0.215, 0.002], [0.25, 0.03], [0.2, 0.034], [0.15, 0.042], [0.09, 0.05], [0.03, 0.05], [0, 0.04]];
  const EK = 1.25;   // (round S3: in the game they read small beside the reference's)
  const earXf = (g, s) => g.rotateZ(0.5 * s).rotateY(0.45 * s).translate(0.085 * s, 0.635, 0.05);
  for (const s of [1, -1]) {
    const shape = (k, dz) => { const g = new THREE.ExtrudeGeometry(new THREE.Shape(EAR.map(([x, y]) => new THREE.Vector2(x * k * s * EK, y * k * EK))), { depth: 0.012, bevelEnabled: false }); return g.translate(0, 0, dz); };
    R.part(earXf(shape(1, -0.006), s), 'head', skinC);
    R.part(earXf(shape(0.78, 0.004).translate(0.02 * s, 0.002, 0), s), 'head', inner);
    for (const [x, y] of s > 0 ? [[0.07, -0.046], [0.12, -0.04]] : [[0.1, -0.046]]) R.part(earXf(new THREE.TorusGeometry(0.016, 0.004, 4, 10).rotateY(Math.PI / 2).translate(x * s * EK, y * EK, 0), s), 'head', brass);
  }
  // the arms: long and thin, knobbed at the elbow, leather round the wrist; the hands big, long-fingered, clawed
  for (const s of [1, -1]) {
    R.part(blob(V(0.1 * s, 0.47, 0.03), [0.03, 0.028, 0.03], [7, 5]), `armU${s}`, skinC);
    R.part(limb(V(0.1 * s, 0.475, 0.03), V(0.15 * s, 0.36, 0.05), 0.022, 0.017), `armU${s}`, skinC);
    R.part(blob(V(0.15 * s, 0.36, 0.05), [0.02, 0.02, 0.02], [6, 4]), `armL${s}`, skinC);
    R.part(limb(V(0.15 * s, 0.36, 0.05), V(0.165 * s, 0.25, 0.08), 0.018, 0.016), `armL${s}`, skinC);
    for (const [y, r] of [[0.3, 0.021], [0.282, 0.022], [0.264, 0.021]]) R.part(limb(V(0.158 * s, y + 0.008, 0.066), V(0.16 * s, y - 0.008, 0.07), r, r, 7), `armL${s}`, (p, n) => (n.y > 0.2 ? wrap : wrapLo));
    const at = V(0.168 * s, 0.226, 0.09);
    R.part(blob(at, [0.034, 0.028, 0.038], [8, 6]), `hand${s}`, skinC);
    for (let f = 0; f < 4; f++) {   // (long, splayed a little, the tips curled down and under: a claw; round G1's straight ones read as a rake)
      const a = (f - 1.5) * 0.22, d = V(Math.sin(a) * 0.5 * s, -0.55, 0.65).normalize(), d2 = V(Math.sin(a) * 0.4 * s, -0.95, 0.15).normalize();
      const b = at.clone().add(V((f - 1.5) * 0.015 * s, -0.008, 0.026)), m = b.clone().add(d.clone().multiplyScalar(0.034 - Math.abs(f - 1.5) * 0.004)), e = m.clone().add(d2.clone().multiplyScalar(0.026));
      R.part(limb(b, m, 0.0105, 0.009, 4), `hand${s}`, skinC); R.part(blob(m, [0.0095, 0.0095, 0.0095], [5, 4]), `hand${s}`, skinC);
      R.part(limb(m, e, 0.009, 0.0065, 4), `hand${s}`, skinC); R.part(limb(e, e.clone().add(V(0, -0.012, -0.008)), 0.0065, 0.0008, 4), `hand${s}`, nail);
    }
    { const b = at.clone().add(V(-0.022 * s, -0.004, 0.018)), e = b.clone().add(V(-0.016 * s, -0.022, 0.026)); R.part(limb(b, e, 0.01, 0.008, 4), `hand${s}`, skinC); R.part(limb(e, e.clone().add(V(-0.002 * s, -0.012, 0.004)), 0.006, 0.0008, 4), `hand${s}`, nail); }   // the thumb
    // the legs: thin, the knee a knob, leather wound round the shin; the feet big and bare, long-toed
    R.part(limb(V(0.055 * s, 0.29, 0), V(0.07 * s, 0.17, 0.045), 0.027, 0.02), `legU${s}`, skinC);
    R.part(blob(V(0.07 * s, 0.17, 0.045), [0.024, 0.024, 0.024], [6, 4]), `legL${s}`, skinC);
    R.part(limb(V(0.07 * s, 0.17, 0.045), V(0.07 * s, 0.045, -0.01), 0.02, 0.016), `legL${s}`, skinC);
    for (const [y, r] of [[0.14, 0.023], [0.12, 0.024], [0.1, 0.023], [0.08, 0.021]]) { const k = (0.17 - y) / 0.125; R.part(limb(V(0.07 * s, y + 0.009, 0.045 - 0.055 * k), V(0.07 * s, y - 0.009, 0.045 - 0.055 * (k + 0.07)), r, r, 7), `legL${s}`, (p, n) => (n.y > 0.2 ? wrap : wrapLo)); }
    R.part(blob(V(0.07 * s, 0.026, 0.04), [0.036, 0.02, 0.068], [8, 6]), `foot${s}`, skinC);
    R.part(blob(V(0.07 * s, 0.035, -0.02), [0.022, 0.022, 0.026], [6, 4]), `foot${s}`, skinC);          // the heel
    for (let f = 0; f < 4; f++) { const x = (0.07 + (f - 1.5) * 0.017) * s, b = V(x, 0.016, 0.09), e = V(x * 1.06, 0.01, 0.132 - Math.abs(f - 1.2) * 0.007);
      R.part(limb(b, e, 0.011, 0.008, 4), `foot${s}`, skinC); R.part(limb(e, e.clone().add(V(0, -0.005, 0.014)), 0.007, 0.001, 4), `foot${s}`, nail); }
  }
  if (o.foreman) foremanKit(R, o);
  // (round S2: from the game's camera the head read a quarter of it, the reference's is a third: the head and all on it a
  // tenth bigger about its middle, the jaw's bone with it)
  { const hb = [R.bones.indexOf(R.by.get('head')), R.bones.indexOf(R.by.get('jaw'))], hc = V(0, 0.59, 0.1), K = 1.12;
    for (const q of R.parts) if (hb.includes(q.bone)) q.geo.translate(-hc.x, -hc.y, -hc.z).scale(K, K, K).translate(hc.x, hc.y, hc.z);
    const jw = R.by.get('jaw'); jw.userData.at.sub(hc).multiplyScalar(K).add(hc); jw.position.copy(jw.userData.at).sub(R.by.get('head').userData.at); }
  const root3 = R.mesh(o.eyes || '#ff3a20', 1.5);
  // poses: a crouch (always), the claws ready, a stride
  const crouch = (k = 1) => ({ legU1: qe(-0.35 * k, 0, 0.05), 'legU-1': qe(-0.35 * k, 0, -0.05), legL1: qe(0.6 * k, 0, 0), 'legL-1': qe(0.6 * k, 0, 0) });
  const ready = { armU1: qe(-0.45, 0, 0.18), armL1: qe(-0.55, 0, 0), 'armU-1': qe(-0.45, 0, -0.18), 'armL-1': qe(-0.55, 0, 0), hand1: qe(0.3, 0, 0), 'hand-1': qe(0.3, 0, 0) };   // (the claws up and out)
  const run = (t, A = 1) => {
    const q = {};
    for (const s of [1, -1]) { const ph = s > 0 ? 0 : 0.5, sw = S(t + ph), up = Math.max(0, -C(t + ph)); q[`legU${s}`] = qe(-0.35 - 0.6 * A * sw, 0, 0.05 * s); q[`legL${s}`] = qe(0.55 + 1.0 * A * up, 0, 0); q[`foot${s}`] = qe(-0.3 * A * up, 0, 0); q[`armU${s}`] = qe(-0.35 + 0.6 * A * sw, 0, 0.15 * s); q[`armL${s}`] = qe(-0.7, 0, 0); }
    return q;
  };
  const clips = [
    clip(R, 'Idle', 1.8, (t) => { const look = Math.max(-1, Math.min(1, 2.2 * S(t))); return { q: { ...crouch(), ...ready, spine: qe(0.25 + 0.03 * S(t * 2), 0, 0), chest: qe(0.05 * S(t * 2), 0, 0), head: qe(-0.2, 0.45 * look, 0.06 * look), jaw: qe(0.12 * Math.max(0, S(t * 3)), 0, 0), hand1: qe(0.3 + 0.2 * S(t * 4), 0, 0), 'hand-1': qe(0.3 + 0.2 * S(t * 4 + 0.3), 0, 0) }, p: { root: V(0, -0.035 + 0.006 * S(t * 2), 0) } }; }),   // (the fingers working)
    clip(R, 'Walk', 0.5, (t) => ({ q: { ...run(t), spine: qe(0.4, 0.12 * S(t), 0), head: qe(-0.35 + 0.08 * S(t * 2), -0.12 * S(t), 0), root: qe(0, -0.15 * S(t), 0) }, p: { root: V(0, -0.04 + 0.025 * Math.abs(S(t)), 0) } })),
    clip(R, 'Attack', 0.6, (t) => { const w = bell(0, 0.3, 0.42, t), k = bell(0.36, 0.48, 0.85, t); return { q: { ...crouch(1 + 0.3 * k), ...ready, spine: qe(0.2 - 0.25 * w + 0.45 * k, 0.35 * w - 0.35 * k, 0), 'armU-1': qe(-0.45 - 2.1 * w + 1.6 * k, 0, -0.18 - 0.3 * w + 0.3 * k), 'armL-1': qe(-0.55 - 0.4 * w + 0.5 * k, 0, 0), 'hand-1': qe(-0.4 * w + 0.6 * k, 0, 0), head: qe(-0.2 + 0.25 * k, 0, 0), jaw: qe(0.4 * w, 0, 0) }, p: { root: V(0, -0.035 - 0.02 * k, 0.06 * k) } }; }),   // (a raking swipe, right claw)
    clip(R, 'Attack2', 0.5, (t) => { const w = bell(0, 0.25, 0.38, t), k = bell(0.32, 0.42, 0.8, t); return { q: { ...crouch(1 + 0.4 * k), ...ready, spine: qe(0.25 + 0.3 * k, 0.3 * w - 0.3 * k, 0), armU1: qe(-0.45 + 0.4 * w - 1.2 * k, -0.3 * k, 0.18), armL1: qe(-1.3 * w - 0.1 * k, 0, 0), jaw: qe(0.3 * k, 0, 0) }, p: { root: V(0, -0.04, -0.03 * w + 0.12 * k) } }; }),   // (a jab, left claw)
    clip(R, 'Heavy', 0.9, (t) => { const c = bell(0, 0.22, 0.32, t), a = bell(0.25, 0.45, 0.62, t), k = bell(0.55, 0.65, 0.95, t); return { q: { ...crouch(1 + 0.8 * c - 0.6 * a + 0.5 * k), spine: qe(0.3 * c - 0.3 * a + 0.6 * k, 0, 0), armU1: qe(-0.45 - 2.4 * a + 1.8 * k, 0, 0.3), 'armU-1': qe(-0.45 - 2.4 * a + 1.8 * k, 0, -0.3), armL1: qe(-0.5 - 0.3 * a, 0, 0), 'armL-1': qe(-0.5 - 0.3 * a, 0, 0), jaw: qe(0.5 * a, 0, 0), head: qe(-0.3 * a + 0.2 * k, 0, 0) }, p: { root: V(0, -0.035 - 0.05 * c + 0.16 * a - 0.03 * k, 0.3 * ease(0.25, 0.65, t)) } }; }),   // (a leap, both claws down on it)
    clip(R, 'Hit', 0.4, (t) => { const k = bell(0, 0.2, 1, t); return { q: { ...crouch(), ...ready, spine: qe(0.2 - 0.35 * k, 0.15 * k, 0), head: qe(-0.2 - 0.4 * k, -0.3 * k, 0), jaw: qe(0.3 * k, 0, 0) }, p: { root: V(0, -0.035, -0.05 * k) } }; }),
    clip(R, 'Death', 1.1, (t) => { const k = ease(0, 0.65, t); return { q: { ...crouch(1 - 0.5 * k), root: qe(-1.45 * k, 0, 0.1 * k), spine: qe(0.2 - 0.3 * k, 0, 0), head: qe(-0.3 - 0.5 * k, 0.4 * k, 0), jaw: qe(0.5 * k, 0, 0), armU1: qe(-0.3 - 1.2 * k, 0, 0.7 * k), 'armU-1': qe(-0.5 - 1.4 * k, 0, -0.6 * k), armL1: qe(-0.3, 0, 0), 'armL-1': qe(-0.4, 0, 0) }, p: { root: V(0, -0.035 - 0.18 * k, -0.12 * k) } }; }),   // (on its back, arms flung out)
    clip(R, 'Cast', 0.9, (t) => { const k = bell(0.05, 0.3, 0.85, t), h = Math.max(0, S(t * 4)); return { q: { ...crouch(1 - 0.3 * k), ...ready, spine: qe(0.2 - 0.3 * k, 0, 0), head: qe(-0.2 - 0.5 * k, 0.1 * S(t * 2), 0), jaw: qe(0.6 * k * (0.5 + 0.5 * h), 0, 0), 'armU-1': qe(-0.45 - 2.2 * k, 0, -0.18 - 0.4 * k), armU1: qe(-0.45 - 2.2 * k, 0, 0.18 + 0.4 * k), armL1: qe(-0.55 + 0.3 * k, 0, 0), 'armL-1': qe(-0.55 + 0.3 * k, 0, 0) }, p: { root: V(0, -0.035 + 0.04 * k * h, 0) } }; }),   // (a jeer: both claws up, the head back, cackling)
  ];
  return { root: root3, clips };
}

// ── the cinder hound (the Reach's first new silhouette: reach-plan.md, the build sheet) ───────────────────────────────
// The Slag Tunnels' hounds: a lean dog the size of a pony's foal, long in the leg, deep in the chest, tucked at the belly,
// its hide gone to a black crust of ash and cracked over the fire in it, the seams lit; a long wedge of a head, ears laid
// back, the mouth open and lit inside; an ember-tipped tail held out behind. Fast: it lopes. The quadruped's rig (the
// rat's bones, its own proportions), its clips keyed in code.
function hound(o = {}) {
  const R = new Rig(o.seed || 71);
  const hide = new THREE.Color(o.hide || '#3a3430'), hideHi = new THREE.Color(o.hideHi || '#6a625a'), hideLo = new THREE.Color('#161210');   // (round H1: brown-black all over; ash on its back now)
  const hideC = (p, n) => (n.y > 0.6 ? mixC(hide, hideHi, (n.y - 0.6) * 2.5) : n.y < -0.3 ? hideLo : hide);
  const crustC = mixC(hide, hideLo, 0.55), crack = new THREE.Color('#ffb060'), maw = new THREE.Color('#ff8a3a'), tooth = new THREE.Color('#d8cdb4'), claw = new THREE.Color('#1a1614');
  const root = R.bone('root', null, V(0, 0.5, 0)), pelvis = R.bone('pelvis', root, V(0, 0.52, -0.28)), chest = R.bone('chest', root, V(0, 0.54, 0.22));
  const neck = R.bone('neck', chest, V(0, 0.6, 0.36)), head = R.bone('head', neck, V(0, 0.72, 0.46)); R.bone('jaw', head, V(0, 0.67, 0.52));
  let tp = pelvis; const tail = [V(0, 0.56, -0.44), V(0, 0.58, -0.58), V(0, 0.56, -0.72)];
  tail.forEach((p, i) => { tp = R.bone(`tail${i + 1}`, tp, p); });
  for (const s of [1, -1]) {
    const sh = R.bone(`armU${s}`, chest, V(0.11 * s, 0.5, 0.26)), el = R.bone(`armL${s}`, sh, V(0.11 * s, 0.27, 0.24)); R.bone(`paw${s}`, el, V(0.11 * s, 0.04, 0.27));
    const hip = R.bone(`legU${s}`, pelvis, V(0.12 * s, 0.5, -0.3)), kn = R.bone(`legL${s}`, hip, V(0.12 * s, 0.3, -0.24)); R.bone(`foot${s}`, kn, V(0.12 * s, 0.1, -0.38));
  }
  // the body: a deep chest, a tucked belly, narrow haunches; a crust of ash plates down the back
  const cy = (z) => 0.52 + 0.03 * Math.max(0, z) - 0.02 * Math.max(0, -z - 0.1);
  const prof = [[-0.4, 0], [-0.38, 0.07], [-0.32, 0.11], [-0.2, 0.115], [-0.06, 0.1], [0.08, 0.13], [0.2, 0.15], [0.3, 0.13], [0.36, 0.08], [0.39, 0]];
  const along = (z, pts) => { for (let i = 0; i < pts.length - 1; i++) { const [z0, a] = pts[i], [z1, b] = pts[i + 1]; if (z <= z1) { const k = Math.max(0, Math.min(1, (z - z0) / (z1 - z0))); return k < 0.5 ? [[a, 1 - k], [b, k]] : [[b, k], [a, 1 - k]]; } } return [[pts[pts.length - 1][1], 1]]; };
  const bodyW = R.skin((p) => along(p.z, [[-0.3, 'pelvis'], [-0.12, 'pelvis'], [0.0, 'root'], [0.1, 'root'], [0.2, 'chest'], [0.32, 'chest']]));
  R.part(hull(prof, 24, cy, 1.25), bodyW, hideC);
  // the crust: shards of ash on the flanks and haunches (round H1: a row of plates down the back read as boards)
  for (let i = 0; i < 14; i++) { const h = hash3(i, 3, 1, 9), h2 = hash3(i, 5, 2, 9), z = -0.3 + h * 0.58, sd = i % 2 ? 1 : -1, a = 0.5 + 0.7 * h2, r = 0.12 + 0.03 * (z > 0 ? 1 : 0);
    R.part(new THREE.IcosahedronGeometry(0.035 + 0.015 * h2, 0).scale(1.0, 0.4, 2.2).rotateZ(-a * sd).translate(Math.sin(a) * r * sd, cy(z) + Math.cos(a) * r * 1.2, z), bodyW, crustC); }   // (final art pass: round dark shards read as a leopard's spots: long plates now, laid along the body, a shade off the hide)   // (round H2: lighter, they read as a piebald's patches)
  // the hackles: a ridge of jagged ash spines from the nape down the shoulders, raised, their tips lit (the hound's read
  // from the game's camera: a dog's back gone to a row of coals)
  for (let i = 0; i < 7; i++) { const z = 0.3 - i * 0.075, h = hash3(i, 7, 3, 9), len = (0.13 - i * 0.012) * (0.85 + 0.3 * h), at = V((h - 0.5) * 0.03, cy(z) + 0.145 + (z > 0.1 ? 0.03 : 0), z);
    const tip = at.clone().add(V((h - 0.5) * 0.04, len, -len * 0.55));
    R.part(limb(at, tip, 0.03, 0.004, 5), z > 0.2 ? 'chest' : bodyW, hideLo); R.part(limb(at.clone().lerp(tip, 0.7), tip, 0.011, 0.002, 4), z > 0.2 ? 'chest' : bodyW, crack, true); }
  // the cracks: lit seams over the ribs and the haunches, slightly proud of the hide
  const seam = (a, b, bone) => R.part(limb(a, b, 0.012, 0.009, 4), bone, crack, true);
  for (const s of [1, -1]) {
    seam(V(0.15 * s, 0.6, 0.22), V(0.155 * s, 0.48, 0.17), bodyW); seam(V(0.155 * s, 0.48, 0.17), V(0.14 * s, 0.42, 0.24), bodyW);
    seam(V(0.14 * s, 0.6, 0.06), V(0.13 * s, 0.47, 0.0), bodyW); seam(V(0.11 * s, 0.58, -0.22), V(0.115 * s, 0.46, -0.3), bodyW);
    seam(V(0.115 * s, 0.46, -0.3), V(0.1 * s, 0.4, -0.24), bodyW);
    seam(V(0.15 * s, 0.56, 0.12), V(0.14 * s, 0.5, 0.06), bodyW); seam(V(0.12 * s, 0.6, -0.1), V(0.125 * s, 0.52, -0.14), bodyW); seam(V(0.11 * s, 0.4, 0.24), V(0.11 * s, 0.3, 0.24), `armU${s}`); seam(V(0.12 * s, 0.42, -0.26), V(0.12 * s, 0.34, -0.25), `legU${s}`);
  }
  for (let i = 0; i < 5; i++) seam(V(0.02 * (i % 2 ? 1 : -1), cy(-0.25 + i * 0.13) + 0.115 + (i > 2 ? 0.03 : 0), -0.25 + i * 0.13), V(-0.02 * (i % 2 ? 1 : -1), cy(-0.2 + i * 0.13) + 0.115 + (i > 2 ? 0.03 : 0), -0.2 + i * 0.13), bodyW);   // (down the spine)
  // the neck and head: a long wedge, the ears laid back, the eyes slits of fire, the mouth open and lit
  R.part(limb(V(0, 0.58, 0.3), V(0, 0.7, 0.44), 0.075, 0.06, 8), 'neck', hideC);
  R.part(blob(V(0, 0.735, 0.47), [0.075, 0.07, 0.085], [10, 8]), 'head', hideC);
  R.part(limb(V(0, 0.73, 0.5), V(0, 0.69, 0.66), 0.055, 0.03, 8), 'head', hideC);
  R.part(blob(V(0, 0.695, 0.665), [0.022, 0.018, 0.016], [6, 4]), 'head', claw);                              // the nose
  R.part(blob(V(0, 0.675, 0.56), [0.035, 0.02, 0.07], [8, 5]), 'head', maw, true);                            // the lit mouth
  for (const s of [1, -1]) {
    R.part(blob(V(0.045 * s, 0.755, 0.53), [0.018, 0.008, 0.012], [6, 4]), 'head', crack, true);             // the eyes, slits
    R.part(new THREE.ConeGeometry(0.035, 0.12, 5).rotateX(-1.1).rotateZ(-0.3 * s).translate(0.05 * s, 0.8, 0.42), 'head', hideC);   // the ears, laid back
    R.part(limb(V(0.03 * s, 0.68, 0.62), V(0.03 * s, 0.655, 0.625), 0.008, 0.002, 3), 'head', tooth);
    seam(V(0.06 * s, 0.76, 0.45), V(0.04 * s, 0.73, 0.58), 'head');                                           // (a crack over the brow)
  }
  R.part(blob(V(0, 0.645, 0.55), [0.03, 0.016, 0.07], [8, 5]), 'jaw', hideC);
  for (const s of [1, -1]) R.part(limb(V(0.025 * s, 0.65, 0.6), V(0.025 * s, 0.672, 0.605), 0.007, 0.002, 3), 'jaw', tooth);
  // the tail: held out, its tip a coal
  const tl = [V(0, 0.55, -0.36), ...tail], tb = ['pelvis', 'tail1', 'tail2'];
  for (let i = 0; i < tl.length - 1; i++) R.part(limb(tl[i], tl[i + 1], 0.035 - i * 0.008, 0.028 - i * 0.008, 6), tb[i], hideC);
  R.part(blob(tail[2], [0.025, 0.025, 0.04], [6, 4]), 'tail3', crack, true);
  // the legs: long and lean, a knob at each joint, the paws small
  for (const s of [1, -1]) {
    R.part(limb(V(0.11 * s, 0.56, 0.24), V(0.11 * s, 0.27, 0.24), 0.05, 0.03), `armU${s}`, hideC);
    foreleg(R, V(0.11 * s, 0.27, 0.24), V(0.11 * s, 0.04, 0.27), 0.028, 0.022, `armL${s}`, hide);
    R.part(blob(V(0.11 * s, 0.025, 0.29), [0.03, 0.022, 0.045], [6, 4]), `paw${s}`, hide);
    R.part(blob(V(0.105 * s, 0.45, -0.28), [0.055, 0.105, 0.085], [8, 6]), `legU${s}`, hideC);               // the haunch (the dogs' pass: set into the flank and run down the thigh, not a ball stood off it)
    R.part(limb(V(0.12 * s, 0.44, -0.28), V(0.12 * s, 0.3, -0.24), 0.045, 0.03), `legU${s}`, hideC);
    R.part(limb(V(0.12 * s, 0.3, -0.24), V(0.12 * s, 0.1, -0.38), 0.028, 0.022), `legL${s}`, hide);             // (the hock, back)
    R.part(limb(V(0.12 * s, 0.1, -0.38), V(0.12 * s, 0.02, -0.33), 0.022, 0.02), `foot${s}`, hide);
    R.part(blob(V(0.12 * s, 0.02, -0.3), [0.028, 0.02, 0.04], [6, 4]), `foot${s}`, hide);
  }
  { const hb = [R.bones.indexOf(R.by.get('head')), R.bones.indexOf(R.by.get('jaw'))], hc = V(0, 0.72, 0.5), K = 1.3, up = V(0, 0.03, 0.02);   // (round H1: the head small and hung under the chest from the front)
    for (const q of R.parts) if (hb.includes(q.bone)) q.geo.translate(-hc.x, -hc.y, -hc.z).scale(K, K, K).translate(hc.x + up.x, hc.y + up.y, hc.z + up.z);
    for (const n of ['head', 'jaw']) { const b = R.by.get(n); b.userData.at.sub(hc).multiplyScalar(K).add(hc).add(up); }
    R.by.get('head').position.copy(R.by.get('head').userData.at).sub(R.by.get('neck').userData.at); R.by.get('jaw').position.copy(R.by.get('jaw').userData.at).sub(R.by.get('head').userData.at); }
  const root3 = R.mesh(o.glow || '#ff7a20', 1.5);
  return { root: root3, clips: dogClips(R) };
}

// the dogs' clips (the quadruped's bones as the hound lays them out: root, pelvis, chest, neck, head, jaw, tail1–3, armU/armL/
// paw and legU/legL/foot each side), shared by the cinder hound and the Gull Fleet's war-hound; `drop`, how far the root
// falls when it dies onto its side (its body's height)
// a dog's foreleg below the elbow (the final art pass, docs/art-critic-pass-dogs.md §4 "the legs are tubes"): the forearm
// tapering from the elbow's muscle to the wrist, a knob at the wrist set a little behind the line, and the pastern sloping
// forward from it to the paw (no joint of its own: it rides the forearm's bone, as the tube did)
function foreleg(R, a, b, r0, r1, bone, col) {
  const w = a.clone().lerp(b, 0.8); w.z -= 0.07 * (a.y - b.y);
  R.part(limb(a, w, r0 * 1.15, r1 * 0.8), bone, col);
  R.part(blob(w, [r1 * 0.95, r1 * 1.05, r1 * 1.05], [6, 4]), bone, col);
  R.part(limb(w, b, r1 * 0.8, r1 * 1.05), bone, col);
}
function dogClips(R, { drop = 0.36 } = {}) {
  // the trot (the dogs' pass, 2026-11-28: the owner, "dog like NPCs walk funny"; docs/art-critic-pass-dogs.md). It was a
  // bound, both forelegs together and both hind legs together, each swung 40° either way like a rocking horse's, the
  // hind's shank thrown forward of the stifle (the knee bent the wrong way), the forelegs hardly lifted, the planted paws
  // sliding and the body pitching 5° a stride. Now a dog's trot: the diagonal pairs together (the near fore with the off
  // hind, the hind a breath behind), each paw down a little over half the cycle and swept back under the body an even
  // distance a frame (what the renderer's stride matches, so a planted paw stays put), then lifted and carried forward
  // with the joints folding as a dog's do: the foreleg's wrist folds back and the paw curls under; the hind's stifle folds
  // the shank back and the hock tips the paw up. The back rides level: it sinks only by what the swept legs lose in reach
  // (so no paw leaves the floor while it's down, or digs in), rolls a little over the planted pair, and the head holds
  // steady while the shoulders work under it.
  // each leg as its top joint and its last (the wrist, the hock), the paw hung level below that: R, how far apart; f0, how
  // far behind plumb the last stands at rest. The paw is set where it's wanted along the floor and the leg turned to it.
  const arc = (top, end) => { const a = R.by.get(top).userData.at, b = R.by.get(end).userData.at, dy = b.y - a.y, dz = b.z - a.z; return { R: Math.hypot(dy, dz), f0: Math.atan2(dz, -dy) }; };
  const ARC = { arm: arc('armU1', 'paw1'), leg: arc('legU1', 'foot1') };
  const D = 0.56, Z = 0.165;                                    // the share of a cycle a paw is down; how far ahead of plumb it's set
  const legs = (t, k = 1) => {
    const q = {}; let sink = 0, down = 0;
    for (const s of [1, -1]) for (const [u, l, f, ph] of [[`armU${s}`, `armL${s}`, `paw${s}`, s > 0 ? 0 : 0.5], [`legU${s}`, `legL${s}`, `foot${s}`, s > 0 ? 0.53 : 0.03]]) {
      const w = (((t - ph) % 1) + 1) % 1, fore = u.startsWith('arm'), { R: r, f0 } = fore ? ARC.arm : ARC.leg;
      // down: swept back under the body an even distance a frame, every leg alike, so the renderer's stride holds each
      // planted paw still; up: carried forward through the same arc
      let fd, lift = 0;
      if (w < D) fd = Math.asin((Z * (1 - 2 * w / D)) / r);
      else { const v = (w - D) / (1 - D), a0 = Math.asin(Z / r); fd = a0 * (-1 + 2 * ease(0, 1, v)); lift = Math.sin(Math.PI * Math.min(1, v * 1.15)); }
      let th = f0 - fd;
      th *= k; lift *= k;
      if (w < D) { sink += r * (Math.cos(f0) - Math.cos(fd)); down++; }
      q[u] = qe(th, 0, 0);
      // the fore's middle joint is its wrist: it folds back and the paw curls under; the hind's stifle folds the shank
      // back and the hock tips the paw up (the paw held level while it's down: tilted with the leg, it rocked on its
      // round sole and slid)
      if (fore) { q[l] = qe(1.05 * lift, 0, 0); q[f] = qe(-th - 0.35 * lift, 0, 0); }
      else { q[l] = qe(0.55 * lift, 0, 0); q[f] = qe(-th - 1.0 * lift, 0, 0); }
    }
    return { q, sink: down ? sink / down : 0 };
  };
  const tailK = (t, a = 0.2, k = 1) => ({ tail1: qe(0.15, a * S(k * t), 0), tail2: qe(0.1, a * S(k * t - 0.15), 0), tail3: qe(0, a * S(k * t - 0.3), 0) });
  return [
    // the idle (final art pass, §4 "the idle stands like a table"): the weight over the near fore and the near hind, the near
    // fore set a little ahead, the off hind cocked on its toe with the stifle and hock folded, the body leaning and rolling
    // over them as the weight moves once a cycle; every planted paw held level and on the floor
    clip(R, 'Idle', 3.0, (t) => { const br = S(t * 6), lk = bell(0.4, 0.5, 0.75, t), turn = S((t - 0.4) / 0.35 * 0.5 + 0.25) * lk, wt = 0.75 + 0.25 * S(t);
      const fwd = -0.13, cock = 0.22 * wt;
      const legsQ = { armU1: qe(fwd, 0, 0), paw1: qe(-fwd, 0, 0), 'armU-1': qe(0.04, 0, 0), 'paw-1': qe(-0.04, 0, 0),
        legU1: qe(-0.04, 0, 0), foot1: qe(0.04, 0, 0), 'legU-1': qe(-0.1 * wt, 0, 0), 'legL-1': qe(cock, 0, 0), 'foot-1': qe(0.1 * wt - cock + 0.18 * wt, 0, 0) };
      return { q: { ...legsQ, ...tailK(t, 0.25, 2), root: qe(0, 0, -0.035 * wt), chest: qe(0.02 * br, 0.1 * turn, 0), neck: qe(-0.1 + 0.03 * br, 0.3 * turn, 0), head: qe(0.05, 0.3 * turn, 0), jaw: qe(0.25 + 0.12 * Math.max(0, S(t * 12)), 0, 0) }, p: { root: V(0.012 * wt, 0.004 * br - 0.006 * wt, 0) } }; }),   // (panting, a look round)
    clip(R, 'Walk', 0.4, (t) => { const g = legs(t), sw = S(t);   // (sw: which diagonal is down, near or off)
      return { q: { ...g.q, ...tailK(t, 0.12, 1), root: qe(0, 0, 0.025 * sw), neck: qe(0.02 * C(2 * t), 0.03 * sw, 0), head: qe(-0.02 * C(2 * t), -0.03 * sw, 0), jaw: qe(0.3, 0, 0) },
        p: { root: V(0, -g.sink, 0) } }; }, 90),   // (keyed finely: at 24 a second a cycle had ten keys and the planted paws slid between them)
    clip(R, 'Attack', 0.55, (t) => { const w = bell(0, 0.15, 0.3, t), k = bell(0.2, 0.42, 0.8, t); return { q: { ...tailK(t, 0.3, 2), root: qe(-0.1 * w + 0.12 * k, 0, 0), neck: qe(0.3 * k - 0.3 * w, 0, 0), head: qe(-0.2 * k, 0, 0), jaw: qe(0.2 + 0.8 * bell(0.18, 0.36, 0.5, t), 0, 0), armU1: qe(-0.5 * k, 0, 0), 'armU-1': qe(-0.5 * k, 0, 0) }, p: { root: V(0, 0.02 * w - 0.03 * k, 0.2 * k - 0.04 * w) } }; }),   // (a lunge and a bite)
    clip(R, 'Attack2', 0.5, (t) => { const k = bell(0.1, 0.35, 0.8, t); return { q: { ...tailK(t, 0.25), neck: qe(0.15 * k, 0.5 * k, 0), head: qe(0, 0.4 * k, 0.3 * k), jaw: qe(0.2 + 0.7 * bell(0.15, 0.3, 0.45, t), 0, 0), chest: qe(0, 0.2 * k, 0) }, p: { root: V(0.03 * k, 0, 0.08 * k) } }; }),   // (a snap, the head turned)
    clip(R, 'Heavy', 0.9, (t) => { const c = bell(0, 0.25, 0.38, t), j = bell(0.3, 0.55, 0.85, t); return { q: { ...legs(0.25, 0.8 * j).q, ...tailK(t, 0.4), root: qe(0.2 * c - 0.35 * j + 0.2 * bell(0.6, 0.75, 0.95, t), 0, 0), jaw: qe(0.2 + 0.8 * j, 0, 0), legU1: qe(0.6 * c, 0, 0), 'legU-1': qe(0.6 * c, 0, 0) }, p: { root: V(0, -0.06 * c + 0.22 * j, 0.45 * ease(0.3, 0.75, t)) } }; }),   // (it crouches and springs)
    clip(R, 'Hit', 0.4, (t) => { const k = bell(0, 0.25, 1, t); return { q: { ...tailK(t, 0.5, 2), neck: qe(-0.3 * k, 0.3 * k, 0), head: qe(-0.2 * k, 0, 0), jaw: qe(0.4 * k, 0, 0) }, p: { root: V(0, 0, -0.06 * k) } }; }),
    clip(R, 'Death', 1.0, (t) => { const k = ease(0, 0.6, t); return { q: { root: qe(0, 0, 1.5 * k), neck: qe(0.3 * k, 0, 0), jaw: qe(0.5 * k, 0, 0), armU1: qe(-0.5 * k, 0, 0), 'armU-1': qe(0.3 * k, 0, 0), legU1: qe(0.4 * k, 0, 0), 'legU-1': qe(-0.3 * k, 0, 0), ...tailK(0, 0) }, p: { root: V(0, -drop * k, 0) } }; }),
    clip(R, 'Cast', 1.0, (t) => { const k = bell(0.1, 0.4, 0.9, t); return { q: { ...tailK(t, 0.2), neck: qe(-0.9 * k, 0, 0), head: qe(-0.4 * k, 0, 0), jaw: qe(0.2 + 0.6 * k, 0, 0), root: qe(-0.1 * k, 0, 0) }, p: { root: V(0, 0.02 * k, 0) } }; }),   // (a howl, the muzzle up)
  ];
}

// ── the Gull Fleet's war-hound (the Tidemark's new silhouette: tidemark-plan.md, step 4's build sheet) ────────────────
// A war mastiff the fleet keeps for boarding (world doc v1.70 §3.7): a heavy dog, as tall as the cinder hound but twice its
// weight, its build in front: a great square head on a thick neck, the jaw heavy and the jowls hanging, a short dark muzzle,
// small folded ears; a deep broad chest, a short back, the haunches lower, thick straight legs, the tail docked. Fawn, the
// mask black. An iron collar of spikes round its neck, and studded leather barding over its back edged in the fleet's
// yellow. On the hound's bones (the quadruped's) and its clips (dogClips): where the cinder hound is a lean black lope lit
// along its seams, this reads as a block of a dog, pale, a ring of iron at the throat and a saddle on its back.
function warhound(o = {}) {
  const R = new Rig(o.seed || 83);
  const coat = new THREE.Color(o.coat || '#94704a'), coatHi = new THREE.Color('#bc9668'), coatLo = new THREE.Color('#5e4430');
  const coatC = (p, n) => (n.y > 0.55 ? mixC(coat, coatHi, (n.y - 0.55) * 2.2) : n.y < -0.35 ? coatLo : coat);
  const mask = new THREE.Color('#2a2220'), maskC = (p, n) => (p.z > 0.5 ? mask : coatC(p, n)), nose = new THREE.Color('#141010'), maw = new THREE.Color('#5a1e1e'), tooth = new THREE.Color('#e0d6bc');
  const eye = new THREE.Color('#1a120c'), iron = new THREE.Color('#4a4c50'), spikeC = new THREE.Color('#b4b8bc'), leather = new THREE.Color('#4a3020'), leatherHi = new THREE.Color('#6a4630');
  const stud = new THREE.Color('#d0a850'), fleet = new THREE.Color('#d0a030'), claw = new THREE.Color('#2a2420');
  const root = R.bone('root', null, V(0, 0.47, 0)), pelvis = R.bone('pelvis', root, V(0, 0.48, -0.25)), chest = R.bone('chest', root, V(0, 0.5, 0.2));
  const neck = R.bone('neck', chest, V(0, 0.56, 0.33)), head = R.bone('head', neck, V(0, 0.66, 0.43)); R.bone('jaw', head, V(0, 0.6, 0.5));
  let tp = pelvis; const tail = [V(0, 0.54, -0.42), V(0, 0.57, -0.48), V(0, 0.58, -0.53)];
  tail.forEach((p, i) => { tp = R.bone(`tail${i + 1}`, tp, p); });
  for (const s of [1, -1]) {
    const sh = R.bone(`armU${s}`, chest, V(0.15 * s, 0.46, 0.22)), el = R.bone(`armL${s}`, sh, V(0.15 * s, 0.25, 0.22)); R.bone(`paw${s}`, el, V(0.15 * s, 0.045, 0.25));
    const hip = R.bone(`legU${s}`, pelvis, V(0.13 * s, 0.46, -0.28)), kn = R.bone(`legL${s}`, hip, V(0.13 * s, 0.28, -0.24)); R.bone(`foot${s}`, kn, V(0.13 * s, 0.1, -0.34));
  }
  // the body: the chest deep and broad, the back short and level, the loin barely tucked, the rump square
  const cy = (z) => 0.5 + 0.02 * Math.max(0, z) - 0.015 * Math.max(0, -z - 0.15);
  const prof = [[-0.4, 0], [-0.385, 0.08], [-0.34, 0.13], [-0.24, 0.14], [-0.1, 0.135], [0.04, 0.16], [0.16, 0.185], [0.27, 0.18], [0.34, 0.12], [0.38, 0]];
  const along = (z, pts) => { for (let i = 0; i < pts.length - 1; i++) { const [z0, a] = pts[i], [z1, b] = pts[i + 1]; if (z <= z1) { const k = Math.max(0, Math.min(1, (z - z0) / (z1 - z0))); return k < 0.5 ? [[a, 1 - k], [b, k]] : [[b, k], [a, 1 - k]]; } } return [[pts[pts.length - 1][1], 1]]; };
  const bodyW = R.skin((p) => along(p.z, [[-0.3, 'pelvis'], [-0.12, 'pelvis'], [0.0, 'root'], [0.1, 'root'], [0.2, 'chest'], [0.32, 'chest']]));
  R.part(hull(prof, 26, cy, 1.15), bodyW, coatC);
  R.part(blob(V(0, 0.42, 0.24), [0.15, 0.1, 0.12], [10, 8]), 'chest', coatC);                                        // (the brisket, low between the forelegs)
  // the barding: a saddle-cloth of studded leather laid over the back from the withers to the croup, its two skirts down the
  // flanks edged in the fleet's yellow, rows of brass studs on it
  // (lab round 1: a cylinder over the back stood off the haunches like a crate; it follows the hull now, a hand over it)
  const rOf = (z) => { for (let i = 0; i < prof.length - 1; i++) if (z <= prof[i + 1][0]) { const [z0, r0] = prof[i], [z1, r1] = prof[i + 1]; return r0 + (r1 - r0) * (z - z0) / Math.max(1e-6, z1 - z0); } return 0; };
  const bz0 = -0.25, bz1 = 0.21, th0 = Math.PI - 1.12, thL = 2.24, atTh = (th, z, d = 0.016) => { const r = rOf(z) + d; return V(Math.sin(th) * r * 1.04, -Math.cos(th) * r * 1.15 + cy(z), z); };
  const bard = new THREE.CylinderGeometry(1, 1, bz1 - bz0, segs(16, 14), 6, true, th0, thL).rotateX(Math.PI / 2), BP = bard.attributes.position;
  for (let i = 0; i < BP.count; i++) { const z = BP.getZ(i) + (bz0 + bz1) / 2, th = Math.atan2(BP.getX(i), -BP.getY(i)), q = atTh(th < 0 ? th + 2 * Math.PI : th, z); BP.setXYZ(i, q.x, q.y, q.z); }
  R.part(bard, bodyW, (p, n) => (n.y > 0.75 ? leatherHi : leather));
  for (const th of [th0 + 0.03, th0 + thL - 0.03]) for (let k = 0; k < 6; k++) R.part(limb(atTh(th, bz0 + (bz1 - bz0) * k / 6, 0.02), atTh(th, bz0 + (bz1 - bz0) * (k + 1) / 6, 0.02), 0.013, 0.013, 5), bodyW, fleet);   // (its skirts' yellow edge)
  for (const z of [bz0 + 0.004, bz1 - 0.004]) for (let k = 0; k < 8; k++) R.part(limb(atTh(th0 + thL * k / 8, z, 0.02), atTh(th0 + thL * (k + 1) / 8, z, 0.02), 0.011, 0.011, 4), bodyW, fleet);
  for (const th of [Math.PI - 0.72, Math.PI - 0.24, Math.PI + 0.24, Math.PI + 0.72]) for (let z = bz0 + 0.06; z < bz1 - 0.03; z += 0.08) R.part(new THREE.IcosahedronGeometry(0.013, 0).translate(...atTh(th, z, 0.022).toArray()), bodyW, stud);
  // the neck: short and thick, a dewlap under it
  R.part(limb(V(0, 0.53, 0.26), V(0, 0.64, 0.42), 0.12, 0.1, 10), 'neck', coatC);
  R.part(blob(V(0, 0.5, 0.36), [0.075, 0.07, 0.08], [8, 6]), 'neck', coatC);
  // the collar: an iron band round the neck, its spikes standing out all round it
  const cc = V(0, 0.58, 0.36), cAxis = V(0, 0.55, 0.83).normalize(), cq = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), cAxis);
  R.part(new THREE.TorusGeometry(0.125, 0.026, 6, segs(18, 16)).applyQuaternion(cq).translate(cc.x, cc.y, cc.z), 'neck', iron);
  for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2 + 0.31, d = V(Math.cos(a), Math.sin(a), 0).applyQuaternion(cq), b0 = cc.clone().addScaledVector(d, 0.13), b1 = cc.clone().addScaledVector(d, 0.205);
    R.part(limb(b0, b1, 0.022, 0.002, 5), 'neck', spikeC); }
  // the head: a great square skull, the brow furrowed, a short broad muzzle in its black mask, the jowls hanging off it
  R.part(blob(V(0, 0.68, 0.45), [0.115, 0.1, 0.11], [12, 9]), 'head', coatC);
  R.part(blob(V(0, 0.72, 0.5), [0.09, 0.035, 0.05], [8, 5]), 'head', coatC);                                        // (the brow)
  R.part(blob(V(0, 0.64, 0.57), [0.085, 0.065, 0.07], [10, 8]), 'head', maskC);                                     // the muzzle, square and short
  R.part(blob(V(0, 0.665, 0.635), [0.034, 0.024, 0.02], [6, 4]), 'head', nose);
  for (const s of [1, -1]) {
    R.part(blob(V(0.06 * s, 0.6, 0.56), [0.042, 0.052, 0.06], [8, 6]), 'head', mask);                                // the jowls
    R.part(blob(V(0.05 * s, 0.7, 0.535), [0.016, 0.013, 0.01], [6, 4]), 'head', eye);                                // the eyes, small and deep
    R.part(placed(blob(V(0, 0, 0), [0.05, 0.055, 0.016], [8, 6]), 0.9 * s, V(0.105 * s, 0.73, 0.43)).rotateZ(0), 'head', mask);   // the ears, folded flat
    R.part(limb(V(0.04 * s, 0.6, 0.615), V(0.04 * s, 0.575, 0.62), 0.01, 0.003, 4), 'head', tooth);                // (the fangs over the lip)
  }
  R.part(blob(V(0, 0.565, 0.55), [0.06, 0.03, 0.06], [8, 5]), 'jaw', mask);                                         // the lower jaw, heavy
  R.part(blob(V(0, 0.585, 0.56), [0.045, 0.012, 0.05], [8, 4]), 'jaw', maw);
  for (const s of [1, -1]) R.part(limb(V(0.035 * s, 0.58, 0.6), V(0.035 * s, 0.6, 0.605), 0.009, 0.003, 3), 'jaw', tooth);
  // the tail, docked: a stub
  R.part(limb(V(0, 0.52, -0.37), tail[0], 0.04, 0.034, 6), 'pelvis', coatC); R.part(limb(tail[0], tail[1], 0.034, 0.02, 6), 'tail1', coatC);
  // the legs: thick and straight in front, the hind's hock well let down; big round paws
  for (const s of [1, -1]) {
    R.part(blob(V(0.135 * s, 0.41, 0.22), [0.065, 0.12, 0.085], [8, 6]), `armU${s}`, coatC);                           // the shoulder (the dogs' pass: into the chest's side and down the upper arm, not a ball)
    R.part(limb(V(0.15 * s, 0.46, 0.22), V(0.15 * s, 0.25, 0.22), 0.062, 0.045), `armU${s}`, coatC);
    foreleg(R, V(0.15 * s, 0.25, 0.22), V(0.15 * s, 0.045, 0.25), 0.042, 0.036, `armL${s}`, coat);
    R.part(blob(V(0.15 * s, 0.03, 0.27), [0.045, 0.03, 0.055], [8, 5]), `paw${s}`, coat);
    for (const d of [-1, 0, 1]) R.part(limb(V(0.15 * s + d * 0.02, 0.012, 0.31), V(0.15 * s + d * 0.022, 0.002, 0.33), 0.006, 0.002, 3), `paw${s}`, claw);
    R.part(blob(V(0.115 * s, 0.42, -0.27), [0.068, 0.12, 0.095], [8, 6]), `legU${s}`, coatC);                       // the haunch (the dogs' pass: set into the rump and down the thigh)
    R.part(limb(V(0.13 * s, 0.42, -0.27), V(0.13 * s, 0.28, -0.24), 0.06, 0.045), `legU${s}`, coatC);
    R.part(limb(V(0.13 * s, 0.28, -0.24), V(0.13 * s, 0.1, -0.34), 0.042, 0.034), `legL${s}`, coat);
    R.part(limb(V(0.13 * s, 0.1, -0.34), V(0.13 * s, 0.025, -0.3), 0.032, 0.03), `foot${s}`, coat);
    R.part(blob(V(0.13 * s, 0.025, -0.27), [0.042, 0.028, 0.052], [8, 5]), `foot${s}`, coat);
  }
  const root3 = R.mesh('#000000');
  return { root: root3, clips: dogClips(R, { drop: 0.32 }) };
}

// ── the Greenwood's wolf (greenwood-plan.md §3, §4a: the wood's wolves, "the quadruped's trot, as the war-hound") ──────
// A grey timber wolf of the oak wood (world doc §3.8): long in the leg and narrow through the chest as the cinder hound is,
// but a wild dog and nothing burning: a grizzled coat, a darker saddle down the back, buff on the flanks and the legs,
// cream at the throat and the belly; a deep ruff round the neck and shoulders that makes its front heavy, the hackles
// raised along the spine; a broad skull, the ears up and pricked, a long muzzle pale under, the eyes amber and catching
// the lamps; the brush hung low behind. On the hound's bones (the quadruped's) and the dogs' trot (dogClips). Where the
// war-hound reads as a pale block with a saddle and the cinder hound as a black lope lit along its seams, this reads as a
// shaggy grey front tapering to a low brush.
function wolf(o = {}) {
  const R = new Rig(o.seed || 97);
  const coat = new THREE.Color(o.coat || '#7c766c'), saddle = new THREE.Color(o.saddle || '#3e3a34'), buff = new THREE.Color(o.buff || '#a08664'), cream = new THREE.Color(o.cream || '#d2c6ae');
  // (the saddle along the top, the buff down the flanks, the cream under: by the surface's facing)
  const coatC = (p, n) => (n.y > 0.62 ? mixC(saddle, coat, (1 - n.y) * 1.6) : n.y < -0.4 ? cream : n.y < 0.05 ? mixC(buff, coat, (n.y + 0.4) * 1.6) : coat);
  const legC = (p, n) => (p.y < 0.12 ? mixC(buff, cream, 0.3) : buff), nose = new THREE.Color('#141210'), maw = new THREE.Color('#4a1c1c'), tooth = new THREE.Color('#e4dcc6');
  const eye = new THREE.Color(o.eyes || '#f0b040'), earIn = new THREE.Color('#5a4a3e'), claw = new THREE.Color('#2a2420');
  const root = R.bone('root', null, V(0, 0.5, 0)), pelvis = R.bone('pelvis', root, V(0, 0.52, -0.28)), chest = R.bone('chest', root, V(0, 0.55, 0.22));
  const neck = R.bone('neck', chest, V(0, 0.62, 0.36)), head = R.bone('head', neck, V(0, 0.74, 0.47)); R.bone('jaw', head, V(0, 0.68, 0.54));
  // (the brush hangs: its bones go down and back from the croup, not out level as the hound's)
  let tp = pelvis; const tail = [V(0, 0.47, -0.44), V(0, 0.37, -0.52), V(0, 0.26, -0.56)];
  tail.forEach((p, i) => { tp = R.bone(`tail${i + 1}`, tp, p); });
  for (const s of [1, -1]) {
    const sh = R.bone(`armU${s}`, chest, V(0.115 * s, 0.5, 0.25)), el = R.bone(`armL${s}`, sh, V(0.115 * s, 0.27, 0.24)); R.bone(`paw${s}`, el, V(0.115 * s, 0.045, 0.27));
    const hip = R.bone(`legU${s}`, pelvis, V(0.12 * s, 0.5, -0.3)), kn = R.bone(`legL${s}`, hip, V(0.12 * s, 0.3, -0.24)); R.bone(`foot${s}`, kn, V(0.12 * s, 0.1, -0.37));
  }
  // the body: a deep narrow chest, the loin a little tucked, lean haunches
  const cy = (z) => 0.53 + 0.035 * Math.max(0, z) - 0.02 * Math.max(0, -z - 0.1);
  const prof = [[-0.41, 0], [-0.39, 0.075], [-0.33, 0.115], [-0.2, 0.12], [-0.06, 0.112], [0.08, 0.14], [0.2, 0.16], [0.3, 0.14], [0.36, 0.09], [0.39, 0]];
  const along = (z, pts) => { for (let i = 0; i < pts.length - 1; i++) { const [z0, a] = pts[i], [z1, b] = pts[i + 1]; if (z <= z1) { const k = Math.max(0, Math.min(1, (z - z0) / (z1 - z0))); return k < 0.5 ? [[a, 1 - k], [b, k]] : [[b, k], [a, 1 - k]]; } } return [[pts[pts.length - 1][1], 1]]; };
  const bodyW = R.skin((p) => along(p.z, [[-0.3, 'pelvis'], [-0.12, 'pelvis'], [0.0, 'root'], [0.1, 'root'], [0.2, 'chest'], [0.32, 'chest']]));
  R.part(hull(prof, 24, cy, 1.22), bodyW, coatC);
  // the ruff: shaggy shards of fur round the neck and over the shoulders, standing off the hull (the wolf's front heavy)
  for (let i = 0; i < 22; i++) {
    const h = hash3(i, 2, 5, 13), h2 = hash3(i, 9, 1, 13), a = (i / 22) * Math.PI * 2, z = 0.22 + 0.12 * h2, r = 0.12 + 0.03 * h;
    const at = V(Math.cos(a) * r * 1.05, cy(z) + 0.03 + Math.sin(a) * r * 1.1, z + 0.02);
    if (Math.sin(a) < -0.7) continue;   // (none under the brisket: the forelegs come down there)
    R.part(new THREE.IcosahedronGeometry(0.05 + 0.025 * h, 0).scale(1, 1.5, 0.8).rotateZ(a - Math.PI / 2).translate(at.x, at.y, at.z), z > 0.26 ? 'chest' : bodyW, Math.sin(a) > 0.5 ? saddle : coat);
  }
  // the hackles: soft tufts along the spine from the nape to the croup, darker
  for (let i = 0; i < 9; i++) { const z = 0.3 - i * 0.075, h = hash3(i, 4, 7, 13), at = V((h - 0.5) * 0.03, cy(z) + 0.11 + (z > 0.12 ? 0.035 : 0), z), len = 0.07 + 0.03 * h - i * 0.004;
    R.part(new THREE.ConeGeometry(0.035, len, 5).rotateX(-0.9).translate(at.x, at.y + len * 0.3, at.z - len * 0.2), z > 0.2 ? 'chest' : bodyW, saddle); }
  // the neck and head: a broad skull, a long muzzle, the ears pricked
  R.part(limb(V(0, 0.6, 0.3), V(0, 0.72, 0.45), 0.085, 0.07, 9), 'neck', coatC);
  R.part(blob(V(0, 0.75, 0.48), [0.085, 0.075, 0.085], [10, 8]), 'head', coatC);
  R.part(blob(V(0, 0.755, 0.42), [0.07, 0.065, 0.05], [8, 6]), 'head', coatC);                                 // (the cheeks' ruff)
  R.part(limb(V(0, 0.735, 0.52), V(0, 0.7, 0.67), 0.05, 0.027, 8), 'head', (p, n) => (n.y < -0.1 ? cream : coat));   // the muzzle, pale under
  R.part(blob(V(0, 0.705, 0.675), [0.02, 0.016, 0.015], [6, 4]), 'head', nose);
  for (const s of [1, -1]) {
    R.part(blob(V(0.042 * s, 0.77, 0.545), [0.016, 0.01, 0.011], [6, 4]), 'head', eye, true);                  // the eyes, amber, catching the light
    R.part(new THREE.ConeGeometry(0.038, 0.11, 4).rotateX(-0.25).rotateZ(-0.22 * s).translate(0.05 * s, 0.84, 0.46), 'head', coatC);   // the ears, up and pricked
    R.part(new THREE.ConeGeometry(0.022, 0.07, 4).rotateX(-0.25).rotateZ(-0.22 * s).translate(0.05 * s, 0.835, 0.472), 'head', earIn);
    R.part(limb(V(0.022 * s, 0.69, 0.64), V(0.022 * s, 0.67, 0.643), 0.007, 0.002, 3), 'head', tooth);
  }
  R.part(blob(V(0, 0.665, 0.57), [0.03, 0.015, 0.075], [8, 5]), 'jaw', cream);
  R.part(blob(V(0, 0.68, 0.58), [0.022, 0.008, 0.06], [8, 4]), 'jaw', maw);
  for (const s of [1, -1]) R.part(limb(V(0.02 * s, 0.67, 0.62), V(0.02 * s, 0.69, 0.623), 0.006, 0.002, 3), 'jaw', tooth);
  // the brush: thick, hung low behind, its tip dark
  const tl = [V(0, 0.54, -0.38), ...tail], tb = ['pelvis', 'tail1', 'tail2'];
  for (let i = 0; i < tl.length - 1; i++) R.part(limb(tl[i], tl[i + 1], 0.04 + i * 0.012, 0.05 + i * 0.012, 7), tb[i], coat);
  R.part(blob(V(0, 0.33, -0.54), [0.05, 0.1, 0.055], [8, 6], 0.35), 'tail2', coat);
  R.part(blob(tail[2], [0.04, 0.05, 0.04], [6, 5]), 'tail3', saddle);
  // the legs: long and lean, buff, the paws a little darker
  for (const s of [1, -1]) {
    R.part(blob(V(0.115 * s, 0.44, 0.25), [0.055, 0.1, 0.075], [8, 6]), `armU${s}`, coatC);
    R.part(limb(V(0.115 * s, 0.52, 0.25), V(0.115 * s, 0.27, 0.24), 0.048, 0.03), `armU${s}`, legC);
    foreleg(R, V(0.115 * s, 0.27, 0.24), V(0.115 * s, 0.045, 0.27), 0.027, 0.022, `armL${s}`, legC);
    R.part(blob(V(0.115 * s, 0.03, 0.29), [0.03, 0.022, 0.045], [6, 4]), `paw${s}`, legC);
    for (const d of [-1, 1]) R.part(limb(V(0.115 * s + d * 0.012, 0.012, 0.32), V(0.115 * s + d * 0.013, 0.002, 0.335), 0.005, 0.002, 3), `paw${s}`, claw);
    R.part(blob(V(0.105 * s, 0.45, -0.28), [0.058, 0.11, 0.088], [8, 6]), `legU${s}`, coatC);
    R.part(limb(V(0.12 * s, 0.44, -0.28), V(0.12 * s, 0.3, -0.24), 0.045, 0.03), `legU${s}`, coatC);
    R.part(limb(V(0.12 * s, 0.3, -0.24), V(0.12 * s, 0.1, -0.37), 0.028, 0.022), `legL${s}`, legC);
    R.part(limb(V(0.12 * s, 0.1, -0.37), V(0.12 * s, 0.02, -0.32), 0.022, 0.02), `foot${s}`, legC);
    R.part(blob(V(0.12 * s, 0.02, -0.29), [0.028, 0.02, 0.042], [6, 4]), `foot${s}`, legC);
  }
  const root3 = R.mesh(o.eyes || '#f0b040', 1.0);
  return { root: root3, clips: dogClips(R, { drop: 0.34 }) };
}

// ── the Greenwood's boar (greenwood-plan.md §3, §4d: the Thornway's, "the quadruped") ────────────────────────────────────
// A wild boar of the oak wood: all its weight in front, a great wedge of a head and shoulders on short thick legs, the
// hindquarters narrow and low; a coat of coarse bristle near black, grizzled at the tips, a crest of long bristles standing
// up from the nape down the spine; a long flat-ended snout with its pale disc, the tusks curving up out of the lip pale and
// long enough to read at play's size; small eyes, small pricked ears, a thin tail with a tuft. On the hound's bones (the
// quadruped's) and the dogs' trot (dogClips): where the wolf reads as a grey ruff tapering to a low brush, this reads as a
// dark hump with a ridge of bristle and two white tusks low in front.
function boar(o = {}) {
  const R = new Rig(o.seed || 109);
  // (critic round 2, docs/art-critic-pass-greenwood.md: at #3a2e26 he was a black lump on the Great Oaks' moss at play's
  // size: a grey-brown coat, the bristle grizzled pale over it, so the ridge and the hump read)
  const coat = new THREE.Color(o.coat || '#5a4a3c'), tip = new THREE.Color('#b0a088'), under = new THREE.Color('#3a2e24'), legC = new THREE.Color('#3a3028');
  const coatC = (p, n) => (n.y > 0.55 ? mixC(coat, tip, (n.y - 0.55) * 1.6) : n.y < -0.35 ? under : coat);
  const snout = new THREE.Color('#5e4a40'), disc = new THREE.Color('#9a7a6a'), tusk = new THREE.Color('#ece2c8'), eye = new THREE.Color('#e0a040'), hoof = new THREE.Color('#1a1614');
  const root = R.bone('root', null, V(0, 0.44, 0)), pelvis = R.bone('pelvis', root, V(0, 0.44, -0.24)), chest = R.bone('chest', root, V(0, 0.48, 0.18));
  const neck = R.bone('neck', chest, V(0, 0.5, 0.3)), head = R.bone('head', neck, V(0, 0.48, 0.4)); R.bone('jaw', head, V(0, 0.4, 0.48));
  let tp = pelvis; const tail = [V(0, 0.48, -0.38), V(0, 0.42, -0.42), V(0, 0.34, -0.43)];
  tail.forEach((p, i) => { tp = R.bone(`tail${i + 1}`, tp, p); });
  for (const s of [1, -1]) {
    const sh = R.bone(`armU${s}`, chest, V(0.13 * s, 0.4, 0.2)), el = R.bone(`armL${s}`, sh, V(0.13 * s, 0.2, 0.2)); R.bone(`paw${s}`, el, V(0.13 * s, 0.04, 0.22));
    const hip = R.bone(`legU${s}`, pelvis, V(0.1 * s, 0.4, -0.26)), kn = R.bone(`legL${s}`, hip, V(0.1 * s, 0.24, -0.22)); R.bone(`foot${s}`, kn, V(0.1 * s, 0.08, -0.3));
  }
  // the body: a deep humped front, the loin falling away to a narrow low rump
  const cy = (z) => 0.46 + 0.06 * Math.max(0, z + 0.05) - 0.03 * Math.max(0, -z - 0.15);
  const prof = [[-0.38, 0], [-0.36, 0.07], [-0.3, 0.115], [-0.18, 0.13], [-0.04, 0.15], [0.08, 0.18], [0.18, 0.2], [0.27, 0.185], [0.33, 0.13], [0.36, 0]];
  const along = (z, pts) => { for (let i = 0; i < pts.length - 1; i++) { const [z0, a] = pts[i], [z1, b] = pts[i + 1]; if (z <= z1) { const k = Math.max(0, Math.min(1, (z - z0) / (z1 - z0))); return k < 0.5 ? [[a, 1 - k], [b, k]] : [[b, k], [a, 1 - k]]; } } return [[pts[pts.length - 1][1], 1]]; };
  const bodyW = R.skin((p) => along(p.z, [[-0.28, 'pelvis'], [-0.1, 'pelvis'], [0.0, 'root'], [0.08, 'root'], [0.18, 'chest'], [0.3, 'chest']]));
  R.part(hull(prof, 24, cy, 1.25), bodyW, coatC);
  // the crest: long bristles standing up from the nape down the spine, highest over the shoulders, grizzled at the tips
  for (let i = 0; i < 12; i++) {
    const z = 0.3 - i * 0.055, h = hash3(i, 3, 11, 17), len = (0.12 - Math.abs(z - 0.16) * 0.22) * (0.8 + 0.4 * h), at = V((h - 0.5) * 0.025, cy(z) + 0.165 + (z > 0.05 ? 0.03 : 0), z);
    R.part(new THREE.ConeGeometry(0.028, len, 4).rotateX(-0.5).translate(at.x, at.y + len * 0.4, at.z - len * 0.15), z > 0.18 ? 'chest' : bodyW, i % 3 ? coat : tip);
  }
  // the coat's shag along the flanks: coarse tufts standing off the hull
  for (let i = 0; i < 16; i++) { const h = hash3(i, 5, 2, 17), h2 = hash3(i, 8, 4, 17), z = -0.25 + h * 0.5, sd = i % 2 ? 1 : -1, a = 0.7 + 0.8 * h2, r = 0.15 + 0.03 * (z > 0 ? 1 : 0);
    R.part(new THREE.IcosahedronGeometry(0.035 + 0.012 * h2, 0).scale(0.8, 1.4, 1).rotateZ(-a * sd).translate(Math.sin(a) * r * sd, cy(z) + Math.cos(a) * r * 1.1, z), bodyW, h > 0.75 ? tip : coat); }   // (round 1: half of them grizzled read as a piebald's patches)
  // the head: a great wedge from the shoulders down to the snout, the snout's pale disc, the tusks up out of the lip
  R.part(limb(V(0, 0.5, 0.26), V(0, 0.46, 0.4), 0.13, 0.11, 10), 'neck', coatC);
  R.part(blob(V(0, 0.47, 0.42), [0.1, 0.1, 0.1], [10, 8]), 'head', coatC);
  R.part(limb(V(0, 0.45, 0.46), V(0, 0.38, 0.64), 0.075, 0.045, 8), 'head', (p, n) => (p.z > 0.56 ? snout : coatC(p, n)));
  R.part(new THREE.CylinderGeometry(0.048, 0.048, 0.02, 10).rotateX(Math.PI / 2 - 0.3).translate(0, 0.375, 0.65), 'head', disc);   // the disc
  for (const s of [1, -1]) {
    R.part(blob(V(0.055 * s, 0.5, 0.5), [0.012, 0.01, 0.01], [6, 4]), 'head', eye, true);                          // the eyes, small
    R.part(new THREE.ConeGeometry(0.03, 0.08, 4).rotateX(-0.6).rotateZ(-0.5 * s).translate(0.07 * s, 0.56, 0.38), 'head', coatC);   // the ears, small and up
    const t0 = V(0.04 * s, 0.37, 0.58), t1 = V(0.075 * s, 0.43, 0.6), t2 = V(0.07 * s, 0.48, 0.55);
    R.part(limb(t0, t1, 0.016, 0.011, 5), 'jaw', tusk); R.part(limb(t1, t2, 0.011, 0.002, 4), 'jaw', tusk);           // the tusks, curving up and back
  }
  R.part(blob(V(0, 0.36, 0.55), [0.05, 0.025, 0.07], [8, 5]), 'jaw', coatC);
  // the tail: thin, hanging, a tuft at its end
  R.part(limb(V(0, 0.48, -0.36), tail[1], 0.014, 0.01, 4), 'tail1', coat); R.part(limb(tail[1], tail[2], 0.01, 0.008, 4), 'tail2', coat);
  R.part(blob(tail[2], [0.02, 0.04, 0.02], [5, 4]), 'tail3', under);
  // the legs: short and thick in front, the hocks low, small dark hooves
  for (const s of [1, -1]) {
    R.part(blob(V(0.13 * s, 0.36, 0.2), [0.07, 0.11, 0.09], [8, 6]), `armU${s}`, coatC);
    R.part(limb(V(0.13 * s, 0.4, 0.2), V(0.13 * s, 0.2, 0.2), 0.055, 0.04), `armU${s}`, coatC);
    R.part(limb(V(0.13 * s, 0.2, 0.2), V(0.13 * s, 0.04, 0.22), 0.035, 0.03), `armL${s}`, legC);
    R.part(blob(V(0.13 * s, 0.025, 0.23), [0.034, 0.025, 0.04], [6, 4]), `paw${s}`, hoof);
    R.part(blob(V(0.1 * s, 0.36, -0.25), [0.06, 0.1, 0.08], [8, 6]), `legU${s}`, coatC);
    R.part(limb(V(0.1 * s, 0.38, -0.26), V(0.1 * s, 0.24, -0.22), 0.045, 0.032), `legU${s}`, coatC);
    R.part(limb(V(0.1 * s, 0.24, -0.22), V(0.1 * s, 0.08, -0.3), 0.03, 0.025), `legL${s}`, legC);
    R.part(limb(V(0.1 * s, 0.08, -0.3), V(0.1 * s, 0.02, -0.27), 0.025, 0.022), `foot${s}`, legC);
    R.part(blob(V(0.1 * s, 0.02, -0.26), [0.03, 0.02, 0.036], [6, 4]), `foot${s}`, hoof);
  }
  const root3 = R.mesh('#e0a040', 0.8);
  return { root: root3, clips: dogClips(R, { drop: 0.3 }) };
}

// ── Furnace Nine (the Reach's region boss: reach-plan.md, the build sheet) ───────────────────────────────────────────
// The furnace that learned to feed itself, walked out of the Magma Vault: a squat iron furnace-body on stubby legs, its
// grated mouth lit, its stack for a head (two slots of fire in it for eyes), smoke over the stack, molten seams down the
// iron where the plates have split; arms of riveted pipe with tongs for hands. On the golem's bones and KayKit's rig
// (the variant's creature.rig), drawn twice its size (renderer.js BIG) as the Kingstone is: four men tall.
function furnace(o = {}) {
  const R = new Rig(o.seed || 83); R.crease = (32 * Math.PI) / 180;
  const iron = new THREE.Color(o.iron || '#3a3634'), ironHi = new THREE.Color('#5a544e'), ironLo = new THREE.Color('#1e1a18'), rust = new THREE.Color('#6a3a22');
  const ironC = (p, n) => (n.y > 0.5 ? mixC(iron, ironHi, (n.y - 0.5) * 2) : n.y < -0.4 ? ironLo : p.y < 0.4 && hash3(Math.round(p.x * 10), Math.round(p.y * 10), Math.round(p.z * 10), 5) > 0.7 ? rust : iron);   // (round N1: rust everywhere read as red trousers; at its feet only)
  const fire = new THREE.Color('#ffb050'), grate = new THREE.Color('#141210'), smoke = new THREE.Color('#6a6660'), smokeHi = new THREE.Color('#8e8a84');
  R.bone('root', null, V(0, 0.62, 0)); R.bone('spine', R.by.get('root'), V(0, 0.84, 0)); R.bone('chest', R.by.get('spine'), V(0, 1.22, 0.02)); R.bone('head', R.by.get('chest'), V(0, 1.5, 0.05));
  for (const s of [1, -1]) {
    const u = R.bone(`armU${s}`, R.by.get('chest'), V(0.5 * s, 1.3, 0)), l = R.bone(`armL${s}`, u, V(0.62 * s, 0.98, 0.05)); R.bone(`fist${s}`, l, V(0.62 * s, 0.66, 0.12));
    const h = R.bone(`legU${s}`, R.by.get('root'), V(0.24 * s, 0.56, 0)), k = R.bone(`legL${s}`, h, V(0.26 * s, 0.3, 0.03)); R.bone(`foot${s}`, k, V(0.26 * s, 0.08, 0.04));
  }
  // the body: a plinth ring at the hips, the furnace's belly (a barrel of plates, banded), its shoulders
  R.part(new THREE.CylinderGeometry(0.46, 0.5, 0.22, 14).translate(0, 0.62, 0), 'root', ironC);
  R.part(new THREE.CylinderGeometry(0.56, 0.52, 0.66, 14).translate(0, 1.04, 0.02), 'chest', ironC);
  R.part(new THREE.CylinderGeometry(0.3, 0.56, 0.2, 14).translate(0, 1.46, 0.02), 'chest', ironC);
  for (const y of [0.78, 1.0, 1.3]) R.part(new THREE.TorusGeometry(y < 0.85 ? 0.5 : 0.56, 0.03, 5, 22).rotateX(Math.PI / 2).translate(0, y, 0.02), y < 0.85 ? 'root' : 'chest', ironLo);
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; if (Math.abs(a - Math.PI / 2) < 0.5) continue; R.part(blob(V(Math.cos(a) * 0.57, 1.15, Math.sin(a) * 0.57 + 0.02), [0.025, 0.025, 0.025], [5, 4]), 'chest', ironHi); }   // rivets
  // the mouth: a frame, the fire in it, a grate of bars across it
  R.part(new THREE.BoxGeometry(0.58, 0.42, 0.08).translate(0, 1.02, 0.54), 'chest', ironLo);   // (round N1: the mouth half again as big: it's what reads of it)
  R.part(new THREE.BoxGeometry(0.5, 0.34, 0.04).translate(0, 1.02, 0.56), 'chest', fire, true);
  for (let i = -2; i <= 2; i++) R.part(new THREE.BoxGeometry(0.035, 0.38, 0.04).translate(i * 0.1, 1.02, 0.59), 'chest', grate);
  // the seams: split plates, molten
  for (const [x, y0, y1, z] of [[0.4, 0.84, 1.26, 0.37], [-0.46, 0.86, 1.28, 0.3], [0.16, 1.22, 1.36, 0.53], [-0.26, 0.78, 0.94, 0.5], [0.52, 0.9, 1.2, -0.1], [-0.3, 0.9, 1.25, -0.45]]) R.part(limb(V(x, y0, z), V(x * 0.95, y1, z * 1.02), 0.018, 0.014, 4), 'chest', fire, true);
  // the stack: its head, two slots of fire for eyes, a lip at its top lit from inside, smoke over it
  R.part(new THREE.CylinderGeometry(0.17, 0.2, 0.62, 12).translate(0, 1.82, 0.0), 'head', ironC);
  R.part(new THREE.TorusGeometry(0.19, 0.04, 6, 14).rotateX(Math.PI / 2).translate(0, 2.13, 0), 'head', ironLo);
  R.part(new THREE.CylinderGeometry(0.15, 0.15, 0.02, 12).translate(0, 2.12, 0), 'head', fire, true);
  for (const s of [1, -1]) R.part(new THREE.BoxGeometry(0.08, 0.035, 0.03).rotateZ(0.25 * s).translate(0.07 * s, 1.74, 0.19), 'head', fire, true);
  R.part(new THREE.TorusGeometry(0.2, 0.03, 5, 14).rotateX(Math.PI / 2).translate(0, 1.6, 0), 'head', ironLo);
  // (its smoke was two grey blobs here, solid, carried round with its head: the owner, "smoke as solid geometry that
  // doesn't drift". The world breathes it now, particles let go from the fire at the lip, rising and drifting: world.js
  // puffStack. Its size is fitted to its box, smoke and all (figure.js fitPpu): a point where the higher blob's top was,
  // a triangle with no area, keeps the box, and the figure as big as it was)
  { const top = new THREE.BufferGeometry(); top.setAttribute('position', new THREE.Float32BufferAttribute([-0.05, 2.5 + 0.21 * 0.8, -0.26, -0.05, 2.5 + 0.21 * 0.8, -0.26, -0.05, 2.5 + 0.21 * 0.8, -0.26], 3)); R.part(top, 'head', smoke); }
  // `smoke: true` (a still: bake.json's creature, for its atlas): the puffs as the world's are caught in a moment, three
  // let go one after another off the lip, each higher, bigger, thinner and further back on the wind than the last, gaps
  // between them, and two sparks among them. Each puff a few translucent lobes (R.soft), each lobe a shell over a heart
  // of the same opacity, so it's thick in the middle and thin at its rim, and thicker again where lobes overlap (the bake
  // stipples what's thin and draws no ink round it: lab.js bakeAtlas), all under the old blobs' top
  if (o.smoke) {
    const PUFFS = [   // [centre, lobes as [dx, dy, dz, r], each lobe's opacity, colour low → high]
      [V(0.01, 2.235, -0.02), [[0, 0, 0, 0.08], [0.05, 0.025, -0.02, 0.06]], 0.74, 0],
      [V(-0.04, 2.385, -0.13), [[0, 0, 0, 0.115], [0.085, 0.03, 0, 0.085], [-0.075, 0.035, 0.02, 0.08], [0.01, 0.06, -0.04, 0.07]], 0.64, 0.5],
      [V(-0.08, 2.535, -0.27), [[0, 0, 0, 0.13], [0.1, 0.025, -0.02, 0.1], [-0.095, 0.035, 0.03, 0.095], [0.01, 0.04, -0.05, 0.08]], 0.54, 1],
    ];
    for (const [c, lobes, a, k] of PUFFS) {
      const lo = mixC(smoke, smokeHi, 0.25 + k * 0.5), hi = mixC(smokeHi, new THREE.Color('#b4b0aa'), k), col = (p, n) => (n.y > 0.2 ? hi : lo);
      for (const [dx, dy, dz, r] of lobes) for (const s of [1, 0.6]) R.soft(blob(V(c.x + dx, c.y + dy, c.z + dz), [r * s, r * s * 0.85, r * s], [8, 6]), 'head', col, a);
    }
    for (const [x, y, z, r] of [[0.06, 2.315, -0.07, 0.016], [-0.12, 2.47, -0.2, 0.013]]) R.part(blob(V(x, y, z), [r, r, r], [5, 4]), 'head', fire, true);
  }
  // the arms: riveted pipe, the elbows knuckled, tongs for hands
  for (const s of [1, -1]) {
    R.part(blob(V(0.5 * s, 1.34, 0), [0.2, 0.15, 0.19], [8, 6]), `armU${s}`, ironC); R.part(new THREE.TorusGeometry(0.17, 0.03, 5, 12).rotateZ(Math.PI / 2).translate(0.56 * s, 1.34, 0), `armU${s}`, ironLo);   // (round N1: its shoulders as big as its fists' work)
    R.part(limb(V(0.5 * s, 1.3, 0), V(0.62 * s, 0.98, 0.05), 0.09, 0.08, 8), `armU${s}`, ironC);
    R.part(blob(V(0.62 * s, 0.98, 0.05), [0.1, 0.1, 0.1], [7, 5]), `armL${s}`, ironLo);
    R.part(limb(V(0.62 * s, 0.98, 0.05), V(0.62 * s, 0.68, 0.12), 0.09, 0.1, 8), `armL${s}`, ironC);
    R.part(blob(V(0.62 * s, 0.64, 0.13), [0.13, 0.1, 0.13], [7, 5]), `fist${s}`, ironC); for (const d of [-1, 1]) R.part(limb(V((0.62 + 0.06 * d) * s, 0.6, 0.14), V((0.62 + 0.1 * d) * s, 0.42, 0.22), 0.05, 0.035, 5), `fist${s}`, ironLo);
  }
  // the legs: short and thick, a stove's feet
  for (const s of [1, -1]) {
    R.part(limb(V(0.24 * s, 0.56, 0), V(0.26 * s, 0.3, 0.03), 0.12, 0.11, 8), `legU${s}`, ironC);
    R.part(limb(V(0.26 * s, 0.3, 0.03), V(0.26 * s, 0.1, 0.04), 0.11, 0.12, 8), `legL${s}`, ironC);
    R.part(new THREE.BoxGeometry(0.26, 0.1, 0.34).translate(0.26 * s, 0.05, 0.08), `foot${s}`, ironLo);
  }
  return { root: R.mesh(o.glow || '#ff8a30', 1.6), clips: [] };   // (its clips are KayKit's: the variant's rig)
}

// ── the First Pilgrim (the Pale Heights' region boss: world doc v1.67 §10.2, GDD v1.147 §19.11) ───────────────────────
// The pilgrim who found the Ember and looked too long. A gaunt man a head taller than any, his head one great eye: a pale
// globe veined red in a lidded socket, its iris the Ember's orange with the light behind it, ringed in shards of the
// crater's black glass, the longest over the brow, rimed at their tips. Ice grown out of his back in long frozen strands,
// curling up behind the eye. His pilgrim's robe gone to rags below a rope belt, a gourd on it, the hood thrown back round
// his neck, a mantle over one shoulder; frost-pale skin, blue in its hollows, rime on what faces up, his toes black with
// cold. His crook in his right hand, its head a brass crescent hooked and spiked. On KayKit's rig (the variant's
// creature.rig); his own bones are the ice strands, their sway laid into its clips.
function pilgrim(o = {}) {
  const R = new Rig(o.seed || 97); R.crease = (40 * Math.PI) / 180;
  const skin = new THREE.Color(o.skin || '#76818c'), skinLo = new THREE.Color('#4e5a6a'), rime = new THREE.Color('#e4eef4');
  const skinC = (p, n) => (n.y > 0.72 ? mixC(skin, rime, (n.y - 0.72) * 3) : n.y < -0.3 ? mixC(skin, skinLo, (-n.y - 0.3) * 2) : skin);
  const wool = new THREE.Color(o.robe || '#5e5042'), woolLo = new THREE.Color('#2e261e'), woolHi = new THREE.Color('#9a9488');
  const woolC = (p, n) => (n.y > 0.75 ? mixC(wool, woolHi, (n.y - 0.75) * 3) : n.y < -0.2 ? woolLo : wool);
  const sclera = new THREE.Color('#dcdcd2'), vein = new THREE.Color('#8a2420'), pupil = new THREE.Color('#140806');
  const iris = new THREE.Color('#ff9a40'), core = new THREE.Color('#fff0c8');
  const glass = new THREE.Color('#14171e'), glassHi = new THREE.Color('#56647a'), ice = new THREE.Color('#9cc4e0'), iceLo = new THREE.Color('#3e6a96');
  const glassC = (p, n) => (n.y > 0.5 ? mixC(glass, glassHi, (n.y - 0.5) * 2) : glass), iceC = (p, n) => (n.y > 0.3 ? mixC(ice, rime, (n.y - 0.3)) : mixC(iceLo, ice, n.y + 0.7));
  const wood = new THREE.Color('#3a2c20'), brass = new THREE.Color('#b08a3a'), brassHi = new THREE.Color('#e8c46a'), brassLo = new THREE.Color('#5a4218'), rope = new THREE.Color('#8a7652'), toe = new THREE.Color('#1e2230');
  const brassC = (p, n) => (n.y > 0.4 ? mixC(brass, brassHi, (n.y - 0.4) * 1.6) : n.y < -0.4 ? brassLo : brass);
  // the bones: long gaunt legs, a narrow chest, the eye on a short stalk of a neck, arms to mid-thigh
  R.bone('root', null, V(0, 0.92, 0)); R.bone('spine', R.by.get('root'), V(0, 1.08, -0.01)); R.bone('chest', R.by.get('spine'), V(0, 1.3, 0));
  R.bone('neck', R.by.get('chest'), V(0, 1.5, 0.03)); R.bone('head', R.by.get('neck'), V(0, 1.6, 0.05));
  const ARM = {};
  for (const s of [1, -1]) {
    const Sh = V(0.21 * s, 1.43, 0), El = V(0.27 * s, 1.13, 0.01), Wr = V(0.3 * s, 0.85, 0.06);
    const u = R.bone(`armU${s}`, R.by.get('chest'), Sh), l = R.bone(`armL${s}`, u, El); R.bone(`hand${s}`, l, Wr);
    const h = R.bone(`legU${s}`, R.by.get('root'), V(0.1 * s, 0.9, 0)), k = R.bone(`legL${s}`, h, V(0.11 * s, 0.5, 0.02)); R.bone(`foot${s}`, k, V(0.12 * s, 0.08, 0));
    ARM[s] = { Sh, El, Wr };
  }
  // the ice: five strands out of his upper back, curling up and out behind the eye, three bones each
  const STR = [[-0.13, 1.42, 0.55, 0.62], [0.13, 1.42, -0.55, 0.62], [-0.07, 1.36, 1.25, 0.5], [0.07, 1.36, -1.25, 0.5], [0, 1.46, 0, 0.72]], strands = [];
  STR.forEach(([x, y, out, len], i) => {
    const b = V(x, y, -0.13), P = [b, b.clone().add(V(-out * 0.08, 0.12 * len / 0.6, -0.16)), b.clone().add(V(-out * 0.2, 0.38 * len / 0.6, -0.22)), b.clone().add(V(-out * 0.3, 0.62 * len / 0.6, -0.16)), b.clone().add(V(-out * 0.34, 0.8 * len / 0.6, -0.04))];
    let tb = R.by.get('chest'); const names = [];
    for (let k = 0; k < 3; k++) { tb = R.bone(`ice${i}${k}`, tb, P[k]); names.push(`ice${i}${k}`); }
    const t = tube(P, [0.05, 0.042, 0.03, 0.016, 0.002], names, 6, 18); R.part(t.g, R.skin(t.skin), iceC, false, (25 * Math.PI) / 180);
    strands.push(names);
  });
  // the eye: a pale globe on its stalk, veined, its iris the Ember's, a dark pupil with a white-hot glint; a lidded socket
  const E = V(0, 1.75, 0.1), ER = 0.19;   // (round P1: it sat back in its socket and the lids hid it, a helmet's visor: forward, the lids thin)
  R.part(limb(V(0, 1.47, 0.02), V(0, 1.66, 0.02), 0.075, 0.11, 9), 'head', skinC);
  R.part(blob(E.clone().add(V(0, -0.02, -0.06)), [0.17, 0.16, 0.15], [12, 9]), 'head', skinC);   // (the socket's back, flesh)
  const blood = new THREE.Color('#c07a6a');   // (round P2: a clean white globe read as a toy's: bloodshot toward its rim)
  R.part(blob(E, [ER, ER, ER * 0.96], [16, 12]), 'head', (p, n) => (n.z < 0.1 ? skinC(p, n) : n.z < 0.75 ? mixC(blood, sclera, (n.z - 0.2) / 0.55) : sclera));
  for (let k = 0; k < 14; k++) {   // veins from the iris out over the globe
    const a = (k / 14) * TAU + 0.3, d0 = 0.1, pts = [];
    for (let j = 0; j <= 3; j++) { const r = d0 + j * 0.032, wob = 0.25 * Math.sin(k * 3.1 + j * 1.7), x = Math.cos(a + wob * 0.3) * r, y = Math.sin(a + wob * 0.3) * r, z = Math.sqrt(Math.max(0, ER * ER - x * x - y * y)); pts.push(E.clone().add(V(x, y, z * 0.97 + 0.004))); }
    for (let j = 0; j < 3; j++) R.part(limb(pts[j], pts[j + 1], 0.008 - j * 0.0015, 0.006 - j * 0.0015, 4), 'head', vein);
  }
  R.part(new THREE.TorusGeometry(0.112, 0.012, 6, 28).translate(E.x, E.y, E.z + ER * 0.82), 'head', new THREE.Color('#3a1206'));   // (the iris's dark edge)
  R.part(blob(E.clone().add(V(0, 0, ER * 0.84)), [0.112, 0.112, 0.045], [16, 6]), 'head', iris, true);
  R.part(blob(E.clone().add(V(0, 0, ER * 0.84 + 0.04)), [0.034, 0.062, 0.012], [10, 6]), 'head', pupil);   // (a slit: before it, the iris hid it)
  R.part(blob(E.clone().add(V(0.04, 0.045, ER * 0.84 + 0.04)), [0.016, 0.016, 0.008], [6, 4]), 'head', core, '#fff0c8');
  // the lids: a heavy brow over it, a lower lid, a rim of flesh
  R.part(new THREE.TorusGeometry(ER * 0.99, 0.022, 8, 30).scale(1, 1, 0.6).translate(E.x, E.y, E.z - 0.02), 'head', skinC);
  // (round P3: a cap of lid over the top read as a grey helmet from the game's camera, above. A narrow lid now, dark, its
  // edge low over the iris's top, a stare)
  const lidC = (p, n) => mixC(skinLo, skin, Math.max(0, n.y) * 0.6);
  R.part(new THREE.SphereGeometry(ER * 1.04, 22, 6, -Math.PI * 0.95, Math.PI * 0.9, Math.PI * 0.06, Math.PI * 0.2).rotateX(Math.PI / 2 + 0.25).translate(E.x, E.y, E.z + 0.004), 'head', lidC);
  R.part(new THREE.TorusGeometry(ER * 0.7, 0.026, 6, 22, Math.PI * 0.8).rotateZ(Math.PI * 0.1).translate(E.x, E.y - 0.005, E.z + ER * 0.72), 'head', lidC);   // the lid's edge, heavy
  R.part(new THREE.SphereGeometry(ER * 1.02, 18, 6, 0, TAU, Math.PI * 0.86, Math.PI * 0.14).rotateX(-0.25).translate(E.x, E.y, E.z + 0.002), 'head', skinC);   // the lower
  // the ring of black glass: shards out from behind the eye, longest over the brow, none under it; rime on the top three
  const SH = 13;
  for (let k = 0; k < SH; k++) {
    const a = Math.PI / 2 + ((k - (SH - 1) / 2) / ((SH - 1) / 2)) * Math.PI * 0.8, d = V(Math.cos(a), Math.sin(a), 0), up = Math.max(0, d.y);
    const len = 0.14 + 0.26 * up * up + 0.05 * hash3(k, 3, 7, 1), w = 0.035 + 0.02 * up;
    const b = E.clone().add(d.clone().multiplyScalar(ER * 0.92)).add(V(0, 0, -0.08)), e = b.clone().add(d.clone().multiplyScalar(len)).add(V(0, 0, -0.08 - 0.05 * up));
    R.part(limb(b, e, w, 0.003, 4), 'head', glassC, false, 0.3);
    if (up > 0.8) R.part(limb(b.clone().lerp(e, 0.75), e, w * 0.32, 0.002, 4), 'head', ice, '#a8dcff');
  }
  // the body: a narrow chest over a gaunt belly, ribs showing
  R.part(blob(V(0, 1.33, 0.0), [0.22, 0.17, 0.13], [12, 9]), 'chest', skinC);
  R.part(limb(V(0, 1.0, 0), V(0, 1.24, 0.0), 0.13, 0.17, 10), 'spine', skinC);
  // (round P1: a bare stick of a man under a kilt. The robe now: its body over the back and sides, open down the front
  // on his ribs, falling to his shins)
  R.part(blob(V(0, 1.3, -0.045), [0.235, 0.2, 0.135], [14, 10]), 'chest', woolC);
  R.part(limb(V(0, 0.98, -0.03), V(0, 1.24, -0.04), 0.155, 0.19, 12).scale(1, 1, 0.9), 'spine', woolC);
  for (const y of [1.25, 1.31, 1.37]) for (const s of [1, -1]) R.part(limb(V(0.03 * s, y, 0.11), V(0.15 * s, y - 0.03, 0.07), 0.012, 0.008, 5), 'chest', skinC);
  // the robe: the hood thrown back round the neck, a mantle over his left shoulder and across, a rope belt, a gourd
  R.part(new THREE.TorusGeometry(0.13, 0.055, 8, 18).rotateX(Math.PI / 2 - 0.25).translate(0, 1.47, -0.01), 'chest', woolC);
  R.part(blob(V(0, 1.48, -0.13), [0.13, 0.1, 0.07], [10, 7]), 'chest', woolC);   // (the hood's fall at his back)
  R.part(limb(V(0.2, 1.46, 0.0), V(-0.14, 1.06, 0.1), 0.1, 0.07, 8).scale(1, 1, 0.55).translate(0, 0, 0.04), 'chest', woolC);
  R.part(limb(V(0.2, 1.46, -0.02), V(-0.12, 1.04, -0.12), 0.1, 0.07, 8).scale(1, 1, 0.55).translate(0, 0, -0.04), 'chest', woolC);
  R.part(blob(V(0.21, 1.45, 0.0), [0.1, 0.07, 0.1], [9, 6]), 'armU1', woolC);
  R.part(new THREE.TorusGeometry(0.155, 0.02, 6, 22).rotateX(Math.PI / 2).translate(0, 1.0, 0.0), 'spine', rope);
  R.part(limb(V(0.06, 0.99, 0.14), V(0.08, 0.78, 0.16), 0.012, 0.01, 5), 'root', rope);
  R.part(blob(V(0.17, 0.86, 0.1), [0.055, 0.07, 0.055], [9, 7]), 'root', new THREE.Color('#9a7a44'));   // the gourd
  R.part(blob(V(0.17, 0.95, 0.1), [0.03, 0.035, 0.03], [7, 5]), 'root', new THREE.Color('#9a7a44'));
  // the skirt, falling from the belt to the knees in rags; each rag on the leg it hangs by
  const legW = (s) => R.skin((p) => { const k = Math.max(0, Math.min(1, (0.95 - p.y) / 0.5)); return [[`legU${s}`, 0.35 + 0.65 * k], ['root', 0.65 - 0.65 * k]]; });
  for (const s of [1, -1]) R.part(new THREE.CylinderGeometry(0.17, 0.26, 0.68, 16, 3, true, s > 0 ? 0 : Math.PI, Math.PI).translate(0, 0.65, 0), legW(s), woolC);
  for (let k = 0; k < 18; k++) {
    const a = (k / 18) * TAU + 0.1, s = Math.sin(a) >= 0 ? 1 : -1, x = Math.sin(a), z = Math.cos(a), len = 0.1 + 0.14 * hash3(k, 9, 2, 4) + (z < -0.3 ? 0.1 : 0);
    const at = V(x * 0.255, 0.33, z * 0.255);
    R.part(limb(at, at.clone().add(V(x * 0.03, -len, z * 0.03)), 0.055, 0.008, 3), legW(s), woolC);
  }
  // the arms: rags to the elbow, gaunt forearms, long hands; the left open, the right closed on the crook
  for (const s of [1, -1]) {
    const A = ARM[s], U = `armU${s}`, Lb = `armL${s}`, H = `hand${s}`;
    const shW = R.skin((p) => { const k = Math.max(0, Math.min(1, p.distanceTo(A.Sh) / 0.1)); return k >= 1 ? [[U, 1]] : [[U, 0.5 + 0.5 * k], ['chest', 0.5 - 0.5 * k]]; });
    const elW = R.skin((p) => { const k = Math.max(0, Math.min(1, p.distanceTo(A.El) / 0.06)); return k >= 1 ? [[Lb, 1]] : [[Lb, 0.5 + 0.5 * k], [U, 0.5 - 0.5 * k]]; });
    R.part(blob(A.Sh, [0.09, 0.08, 0.09], [9, 7]), shW, woolC);
    R.part(limb(A.Sh, A.El, 0.085, 0.1, 9), shW, woolC);                       // (the sleeve, to the elbow)
    for (let k = 0; k < 5; k++) { const a = (k / 5) * TAU, at = A.El.clone().add(V(Math.cos(a) * 0.075, 0.02, Math.sin(a) * 0.075)); R.part(limb(at, at.clone().add(V(0, -0.07 - 0.05 * hash3(k, s, 1, 1), 0)), 0.03, 0.004, 3), U, woolC); }
    R.part(limb(A.El, A.Wr, 0.055, 0.04, 8), elW, skinC);
    R.part(blob(A.El, [0.052, 0.05, 0.052], [7, 5]), elW, skinC);
    R.part(blob(A.Wr.clone().add(V(0, -0.05, 0.01)), [0.04, 0.06, 0.035], [8, 6]), H, skinC);
    if (s > 0) for (let f = 0; f < 4; f++) { const b = A.Wr.clone().add(V(0.012 * (f - 1.5) + 0.005, -0.1, 0.02 + 0.008 * (f - 1.5))), e = b.clone().add(V(0.008 * (f - 1.5), -0.09, 0.025)); R.part(limb(b, e, 0.011, 0.006, 5), H, skinC); R.part(limb(e, e.clone().add(V(0, -0.025, 0.02)), 0.006, 0.002, 4), H, toe); }
    else R.part(blob(A.Wr.clone().add(V(0, -0.1, 0.035)), [0.042, 0.045, 0.042], [8, 6]), H, skinC);   // (the fist on the crook)
  }
  // the legs: bare and gaunt below the rags, the feet long, the toes black with cold
  for (const s of [1, -1]) {
    R.part(limb(V(0.1 * s, 0.9, 0), V(0.11 * s, 0.5, 0.02), 0.09, 0.065, 9), `legU${s}`, skinC);
    R.part(limb(V(0.11 * s, 0.5, 0.02), V(0.12 * s, 0.09, 0.0), 0.06, 0.042, 8), `legL${s}`, skinC);
    R.part(blob(V(0.11 * s, 0.5, 0.035), [0.045, 0.045, 0.04], [7, 5]), `legL${s}`, skinC);
    R.part(blob(V(0.12 * s, 0.05, 0.06), [0.05, 0.035, 0.11], [9, 6]), `foot${s}`, skinC);
    for (let k = 0; k < 4; k++) R.part(blob(V((0.12 + 0.022 * (k - 1.5)) * s, 0.03, 0.17), [0.014, 0.014, 0.022], [6, 4]), `foot${s}`, toe);
  }
  // the crook: a dark shaft through his right fist, brass-banded and rimed, its head a brass crescent hooked out and up,
  // spiked along its outer edge, a shard of the black glass in its curl
  const bot = V(-0.33, 0.03, 0.16), top = V(-0.27, 2.0, 0.0), cr = 0.15, CC = top.clone().add(V(0, cr, 0));
  R.part(limb(bot, top, 0.022, 0.024, 8), 'hand-1', (p, n) => (n.y > 0.6 ? rime : wood));
  for (const u of [0.0, 0.62, 0.97]) R.part(limb(bot.clone().lerp(top, u), bot.clone().lerp(top, u + 0.025), 0.03, 0.03, 8), 'hand-1', brassC);
  R.part(new THREE.TorusGeometry(cr, 0.032, 8, 30, Math.PI * 1.12).rotateZ(-Math.PI / 2).rotateY(Math.PI).translate(CC.x, CC.y, CC.z), 'hand-1', brassC);
  for (let k = 0; k < 7; k++) {
    const a = -Math.PI / 2 + 0.35 + (k / 6) * Math.PI * 0.75, d = V(-Math.cos(a), Math.sin(a), 0), b = CC.clone().add(d.clone().multiplyScalar(cr + 0.02));
    R.part(limb(b, b.clone().add(d.clone().multiplyScalar(0.07 + 0.03 * (k % 2))), 0.016, 0.002, 4), 'hand-1', brassC, false, 0.3);
  }
  R.part(limb(CC.clone().add(V(0.04, -0.05, 0)), CC.clone().add(V(0.0, 0.08, 0)), 0.03, 0.003, 4), 'hand-1', glassC, false, 0.3);
  const root3 = R.mesh(o.glow || '#ff6a1c', 1.6);
  // the ice's sway (his own bones; the body's motion is KayKit's): slow in the idle, trailing in the walk, flung in a blow
  const sway = (t, a = 1, k = 1, lean = 0) => Object.fromEntries(strands.flatMap((n, i) => n.map((b, j) => [b, qe(lean * (0.1 + 0.1 * j) + 0.06 * a * S(k * t - j * 0.18 + i * 0.21), 0.05 * a * C(k * t * 0.5 + i * 0.3), 0.07 * a * S(k * t - j * 0.2 + i * 0.37))])));
  const clips = [
    clip(R, 'Idle', 3.0, (t) => ({ q: sway(t) })),
    clip(R, 'Walk', 1.0, (t) => ({ q: sway(t, 0.7, 2, -0.15) })),   // (round P4: leant forward, they flared over his head)
    clip(R, 'Attack', 0.8, (t) => ({ q: sway(t, 1.6, 1, 0.6 * bell(0.2, 0.5, 0.9, t)) })),
    clip(R, 'Attack2', 0.8, (t) => ({ q: sway(t, 1.6, 1, 0.5 * bell(0.2, 0.5, 0.9, t)) })),
    clip(R, 'Heavy', 1.2, (t) => ({ q: sway(t, 2, 1, -0.5 * bell(0, 0.35, 0.5, t) + 0.8 * bell(0.4, 0.6, 1, t)) })),
    clip(R, 'Hit', 0.5, (t) => ({ q: sway(t, 2.2, 1, 0.5 * bell(0, 0.2, 1, t)) })),
    clip(R, 'Death', 1.5, (t) => ({ q: sway(t, 1.5 * (1 - t), 1, 0.9 * ease(0.2, 0.8, t)) })),
    clip(R, 'Cast', 1.5, (t) => ({ q: sway(t, 1.2, 1, -0.6 * bell(0.1, 0.4, 0.95, t)) })),   // (the gaze: the strands flare back off him)
  ];
  return { root: root3, clips };
}

// ── Gritch, called the Foreman (world doc v1.53 §3.3; docs/art-critic-pass-reach-cast.md) ────────────────────────────────
// A hill goblin of the Scrag Warren who dug through into the Cold Seam and found the last Deepdelver foreman's brass
// lamp-hat and his whistle. The hat is the read: a miner's hard hat made for a man's head, sat down on a goblin's to the
// brow, his ears out under its brim, its lamp lit on the front. A dead man's waistcoat too wide for him, brass-buttoned;
// the whistle on a cord at his breast; a tally-stick in his fist, notched with a count that never adds up.
function foremanKit(R, o) {
  const brass = new THREE.Color(o.brass || '#a07a34'), brassHi = new THREE.Color('#d0a24c'), brassLo = new THREE.Color('#4e3818');
  const brassC = (p, n) => (n.y > 0.55 ? mixC(brass, brassHi, (n.y - 0.55) * 2.4) : n.y < -0.3 ? brassLo : brass);
  const vest = new THREE.Color(o.vest || '#2c2a30'), vestHi = new THREE.Color('#44404a'), vestC = (p, n) => (n.y > 0.5 ? vestHi : vest);
  const cord = new THREE.Color('#2a1c12'), wood = new THREE.Color('#8a6a40'), notch = new THREE.Color('#3a2a18'), iron = new THREE.Color('#2a2826');
  // the hat: a dome round the skull and down to the brow, a brim all round, broader at the peak; a ridge over the crown
  // (the head's centre ~0.625 up, its skull 0.11 round: the hat's half again as wide, sat low)
  const hc = V(0, 0.655, 0.075), HR = o.hatR || 0.145, h0 = R.parts.length;
  R.part(blob(hc, [HR, HR * 0.86, HR * 1.04], [14, 9]).translate(0, 0, 0), 'head', brassC);
  R.part(new THREE.CylinderGeometry(HR * 1.16, HR * 1.2, 0.012, 22).translate(0, 0.64, 0.075), 'head', brassC);   // the brim (round F2: narrower, a hard hat's, not a sun hat's)
  R.part(new THREE.CylinderGeometry(HR * 0.5, HR * 0.6, 0.012, 14, 1, false, -1.0, 2.0).scale(1.5, 1, 1.7).translate(0, 0.638, 0.19), 'head', brassC);   // the peak, out over the brow
  R.part(new THREE.TorusGeometry(HR * 0.98, 0.007, 5, 22, Math.PI).rotateY(Math.PI / 2).scale(0.25, 1, 1.02).translate(0, 0.655, 0.075), 'head', brassC);   // the crown's ridge, front to back
  R.part(new THREE.TorusGeometry(HR * 1.01, 0.006, 5, 24).rotateX(Math.PI / 2).translate(0, 0.665, 0.075), 'head', iron);   // a band round it
  for (const [x, y, z] of [[0.09, 0.74, 0.16], [-0.12, 0.71, 0.11]]) R.part(blob(V(x, y, z), [0.022, 0.012, 0.02], [6, 4]), 'head', brassLo);   // (dents)
  // the lamp on its front: a brass can, a lit glass, a bracket down to the brim
  const lamp = V(0, 0.735, 0.225);
  R.part(new THREE.CylinderGeometry(0.036, 0.03, 0.06, 12).rotateX(Math.PI / 2).translate(lamp.x, lamp.y, lamp.z), 'head', brassC);
  R.part(new THREE.CylinderGeometry(0.04, 0.04, 0.008, 12).rotateX(Math.PI / 2).translate(lamp.x, lamp.y, lamp.z + 0.03), 'head', brassC);
  R.part(new THREE.CylinderGeometry(0.03, 0.03, 0.01, 12).rotateX(Math.PI / 2).translate(lamp.x, lamp.y, lamp.z + 0.034), 'head', new THREE.Color('#ffe2a0'), o.lampGlow || '#ffc060');
  R.part(new THREE.BoxGeometry(0.018, 0.05, 0.03).translate(0, 0.7, 0.2), 'head', brassC);
  // (round F1: square on his head, its brim hid his face from the game's camera: pushed back, a foreman's way, so the
  // brim rides up off his brow and his eyes show under it)
  for (const q of R.parts.slice(h0)) q.geo.translate(0, -0.62, -0.08).rotateX(-(o.hatTilt ?? 0.4)).translate(0, 0.62, 0.08);
  // the waistcoat: a dead man's, too wide, open over the belly, brass buttons down one side
  R.part(blob(V(0, 0.448, 0.028), [0.092, 0.066, 0.07], [9, 7]), 'chest', vestC);
  for (const y of [0.47, 0.445, 0.42]) R.part(blob(V(0.022, y, 0.096), [0.008, 0.008, 0.005], [6, 4]), 'chest', brassC);
  // the whistle on its cord, at the breast
  R.part(limb(V(-0.045, 0.505, 0.095), V(0.0, 0.43, 0.118), 0.004, 0.004, 4), 'chest', cord);
  R.part(limb(V(0.045, 0.505, 0.095), V(0.0, 0.43, 0.118), 0.004, 0.004, 4), 'chest', cord);
  R.part(new THREE.CylinderGeometry(0.013, 0.011, 0.05, 10).rotateZ(Math.PI / 2 - 0.3).translate(0.008, 0.42, 0.122), 'chest', brassC);
  // the tally-stick in his right fist, notched
  const at = V(-0.168, 0.226, 0.09), a = at.clone().add(V(0.0, -0.01, 0.02)), b = at.clone().add(V(0.01, -0.04, 0.2));
  R.part(limb(a, b, 0.011, 0.01, 6), 'hand-1', wood);
  for (let k = 1; k <= 5; k++) { const p = a.clone().lerp(b, 0.25 + k * 0.13); R.part(limb(p.clone().add(V(0, 0.004, -0.002)), p.clone().add(V(0, -0.004, 0.002)), 0.0125, 0.0125, 6), 'hand-1', notch); }
}

// ── the graveyard wraith (the floating shroud) ─────────────────────────────────────────────────────────────────────────
// After the owner's reference (2026-11-10): a man and a half tall and never touching the ground. A skull under a hood
// crowned with three horns, its jaw hung open and its sockets lit; a shroud over the shoulders hanging in tatters; long
// arms flung wide, gaunt, the fingers splayed and clawed; below the waist no legs but the shroud twisting down into a
// point, and round it tendrils that curl up off it like flames. Dark, the green of its own light catching its tips.
function wraith(o = {}) {
  const R = new Rig(o.seed || 53);
  const robe = new THREE.Color(o.robe || '#2b2f30'), robeHi = new THREE.Color(o.robeHi || '#38483f')   /* (in the game's light a brighter green read lime: round W4) */, robeLo = new THREE.Color('#141617');   // (its upper edges green: the reference's rim of its own light)
  const robeC = (p, n) => (n.y > 0.8 ? robeHi : n.y < -0.35 ? robeLo : robe);   // (round W2: green on the top edges only)
  const skull = new THREE.Color('#b9b4a0'), skullLo = new THREE.Color('#7d796a'), flesh = new THREE.Color('#3f4744'), claw = new THREE.Color('#c8c6b0'), voidC = new THREE.Color('#050706'), horn = new THREE.Color('#2a2c2c');
  const soul = new THREE.Color('#bfffe0');
  const skullC = (p, n) => (n.y < -0.3 ? skullLo : skull);
  R.bone('root', null, V(0, 0.85, 0)); R.bone('spine', R.by.get('root'), V(0, 1.0, 0.0)); R.bone('chest', R.by.get('spine'), V(0, 1.2, 0.03));
  R.bone('neck', R.by.get('chest'), V(0, 1.32, 0.07)); R.bone('head', R.by.get('neck'), V(0, 1.4, 0.1)); R.bone('jaw', R.by.get('head'), V(0, 1.375, 0.15));
  // (the owner, 2026-11-10: "wraith arms are always stuck out wide, they should move, and be more like human arm movements".
  // The bind pose was the reference's spread, every clip a few degrees off it. Now a man's arms at rest: hanging from slack
  // shoulders a little out from the body (from the game's camera arms at the sides vanish against the robe), the elbows
  // bent, gaunt forearms bringing the claws forward to the hips, reaching; the reference's spread is the peak of its
  // Heavy and its Cast. Each hand has a `claw` bone at the knuckles, so the fingers curl and splay.)
  const ARM = {};
  for (const s of [1, -1]) {
    const Sh = V(0.2 * s, 1.27, 0.04), El = V(0.3 * s, 0.99, 0.12), Wr = V(0.35 * s, 0.7, 0.29);   // (round A2: longer, gaunt, the reference's)
    const up = El.clone().sub(Sh).normalize(), fore = Wr.clone().sub(El).normalize(), hinge = up.clone().cross(fore).normalize();   // (the elbow's hinge)
    const palm = V(-s, 0, 0.25).normalize(), spread = palm.clone().cross(fore).normalize(), Kn = Wr.clone().add(fore.clone().multiplyScalar(0.07));
    const u = R.bone(`armU${s}`, R.by.get('chest'), Sh), l = R.bone(`armL${s}`, u, El), h = R.bone(`hand${s}`, l, Wr); R.bone(`claw${s}`, h, Kn);
    ARM[s] = { Sh, El, Wr, Kn, up, fore, hinge, palm, spread };
  }
  // the column: the shroud below the waist twisting down to a point (three bones), and six tendrils curling up off it
  const colP = [V(0, 0.95, 0.0), V(0.03, 0.66, -0.02), V(-0.03, 0.4, 0.0), V(0.01, 0.15, 0.03)], colR = [0.13, 0.15, 0.11, 0.06];   // (a waist, then the shroud's fall)
  let cb = R.by.get('root');
  for (let i = 0; i < 3; i++) { cb = R.bone(`shroud${i}`, cb, colP[i]); R.part(limb(colP[i + 1], colP[i], colR[i + 1], colR[i], 9), `shroud${i}`, robeC); }
  R.part(limb(colP[3], V(0, 0.04, 0.04), 0.04, 0.003, 6), 'shroud2', robeC);
  const T = 6, tend = [];
  for (let i = 0; i < T; i++) {
    const th = (i / T) * TAU + 0.3, tw = 0.9, h = hash3(i, 2, 5, 13), lo = 0.08 + 0.12 * h;
    const pt = (k, r, y) => V(r * Math.cos(th + tw * k), y, r * Math.sin(th + tw * k));
    // (from low on the column out along the ground and curling up: a tongue of flame; round W1, thin sticks read as legs)
    const P = [pt(0, 0.08, 0.5 - 0.12 * (i % 2)), pt(0.5, 0.18, 0.24 + lo * 0.3), pt(0.9, 0.27 + 0.05 * h, 0.26 + lo * 0.5), pt(1.25, 0.32 + 0.06 * h, 0.42 + lo), pt(1.45, 0.3 + 0.06 * h, 0.62 + lo * 1.2)];
    let tb = R.by.get('root'); const names = [];
    for (let k = 0; k < 3; k++) { tb = R.bone(`tend${i}${k}`, tb, P[k]); names.push(`tend${i}${k}`); }
    const rad = [0.09, 0.08, 0.06, 0.035, 0.002];
    const tb2 = tube(P, rad, names, 8, 20); R.part(tb2.g, R.skin(tb2.skin), robeC);
    tend.push(names);
  }
  // the shroud over the shoulders, and its tatters hanging over the chest and back
  // (round W2: no barrel ringed in spikes; shoulders draped, a chest narrowing to a waist, the shroud hanging from the
  // shoulders in a V over the chest and long down the back)
  R.part(blob(V(0, 1.25, 0.02), [0.24, 0.11, 0.16], [12, 8]), 'chest', robeC);
  R.part(limb(V(0, 0.96, 0.0), V(0, 1.2, 0.02), 0.13, 0.2, 10), 'spine', robeC);
  for (const s of [1, -1]) {
    R.part(limb(V(0.17 * s, 1.27, 0.08), V(0.03 * s, 0.95, 0.15), 0.085, 0.01, 3), 'chest', robeC);    // the V over the chest
    R.part(limb(V(0.21 * s, 1.24, 0.03), V(0.12 * s, 0.9, 0.09), 0.07, 0.006, 3), 'chest', robeC);
    R.part(limb(V(0.12 * s, 1.27, -0.08), V(0.1 * s, 0.82, -0.14), 0.085, 0.006, 3), 'chest', robeC);  // down the back
  }
  R.part(limb(V(0, 1.27, -0.1), V(0, 0.74, -0.16), 0.09, 0.006, 3), 'chest', robeC);
  // the hood, over the skull and down the shoulders; its crown of three horns
  R.part(blob(V(0, 1.45, 0.05), [0.14, 0.16, 0.13], [12, 9]), 'head', robeC);
  R.part(blob(V(0, 1.53, 0.14), [0.11, 0.04, 0.08], [8, 5], -0.3), 'head', robeC);   // (the hood's brim, over the brow)
  for (const s of [1, -1]) R.part(limb(V(0.11 * s, 1.44, 0.1), V(0.15 * s, 1.26, 0.06), 0.05, 0.03, 5), 'head', robeC);
  for (const [x, top, lean] of [[0, 0.33, 0], [0.075, 0.25, 0.05], [-0.075, 0.25, -0.05]]) {
    const b = V(x, 1.56, 0.1), m = V(x + lean * 0.6, 1.56 + top * 0.55, 0.09), e = V(x + lean * 1.6, 1.56 + top, 0.06);
    R.part(limb(b, m, 0.03, 0.017, 5), 'head', horn); R.part(limb(m, e, 0.017, 0.002, 4), 'head', horn);
  }
  // the skull: the cranium, the brow, the sockets dark with a light in each, the nose's hole, the teeth; the jaw hung open
  R.part(blob(V(0, 1.425, 0.165), [0.09, 0.098, 0.088], [10, 8]), 'head', skullC);
  R.part(blob(V(0, 1.462, 0.23), [0.08, 0.025, 0.035], [8, 4]), 'head', skull);
  for (const s of [1, -1]) {
    R.part(blob(V(0.037 * s, 1.43, 0.238), [0.03, 0.027, 0.016], [6, 5]), 'head', voidC);
    R.part(blob(V(0.037 * s, 1.43, 0.25), [0.012, 0.01, 0.006], [5, 3]), 'head', soul, true);
    R.part(blob(V(0.063 * s, 1.39, 0.215), [0.024, 0.02, 0.027], [6, 4]), 'head', skull);   // the cheekbones
  }
  R.part(blob(V(0, 1.4, 0.252), [0.011, 0.015, 0.008], [4, 3]), 'head', voidC);
  for (let i = -3; i <= 3; i++) R.part(limb(V(i * 0.012, 1.374, 0.238 - Math.abs(i) * 0.005), V(i * 0.012, 1.352, 0.24 - Math.abs(i) * 0.005), 0.006, 0.002, 3), 'head', claw);
  R.part(blob(V(0, 1.33, 0.205), [0.058, 0.024, 0.045], [8, 5]), 'jaw', skullC);
  for (let i = -2; i <= 2; i++) R.part(limb(V(i * 0.013, 1.34, 0.243 - Math.abs(i) * 0.005), V(i * 0.013, 1.36, 0.244 - Math.abs(i) * 0.005), 0.006, 0.002, 3), 'jaw', claw);
  // the arms: a bell sleeve from the shoulder to the elbow, its mouth dark inside and its hem in rags; gaunt forearms; big
  // hands with long clawed fingers. The sleeve's top is shared with the chest and the forearm's root with the sleeve, so a
  // raised arm stays joined at the shoulder and bends at the elbow (round A1: rigid pieces broke apart when they moved)
  for (const s of [1, -1]) {
    const A = ARM[s], U = `armU${s}`, Lb = `armL${s}`, H = `hand${s}`, Cl = `claw${s}`;
    const shoulderW = R.skin((p) => { const k = Math.max(0, Math.min(1, p.distanceTo(A.Sh) / 0.1)); return k >= 1 ? [[U, 1]] : [[U, 0.45 + 0.55 * k], ['chest', 0.55 - 0.55 * k]]; });
    const elbowW = R.skin((p) => { const k = Math.max(0, Math.min(1, p.distanceTo(A.El) / 0.06)); return k >= 1 ? [[Lb, 1]] : [[Lb, 0.5 + 0.5 * k], [U, 0.5 - 0.5 * k]]; });
    R.part(blob(A.Sh.clone().add(V(0, 0.01, 0)), [0.075, 0.065, 0.075]), shoulderW, robeC);               // (the shoulder, rounded under the drape)
    R.part(limb(A.Sh, A.El.clone().add(A.up.clone().multiplyScalar(0.03)), 0.065, 0.12, 9), shoulderW, (p, n) => (n.dot(A.up) > 0.7 ? voidC : robeC(p, n)));
    for (let k = 0; k < 7; k++) {   // (the hem: rags hanging from the sleeve's mouth, longest at the back and under)
      const a = (k / 7) * TAU + 0.4, r = 0.105, m = A.El.clone().add(A.up.clone().multiplyScalar(0.03)), side = V(s, 0, 0), fw = V(0, 0, 1);
      const at = m.clone().add(side.clone().multiplyScalar(Math.cos(a) * r)).add(fw.clone().multiplyScalar(Math.sin(a) * r * 0.9));
      const len = 0.1 + 0.09 * hash3(k, s, 6, 3) + (Math.sin(a) < 0 ? 0.06 : 0);
      R.part(limb(at, at.clone().add(V(0.01 * s * Math.cos(a), -len, -0.02)), 0.032, 0.003, 3), U, robeC);
    }
    R.part(limb(A.El.clone().add(A.up.clone().multiplyScalar(-0.02)), A.Wr, 0.034, 0.025, 7), elbowW, flesh);   // the forearm, gaunt
    R.part(blob(A.El, [0.032, 0.03, 0.032], [6, 5]), elbowW, flesh);                                                // (the elbow's knob)
    R.part(blob(A.Wr.clone().add(A.fore.clone().multiplyScalar(0.035)), [0.05, 0.055, 0.04], [7, 5]), H, flesh);   // the palm (round A2: the reference's big hands)
    for (let f = 0; f < 4; f++) {   // (long, a little splayed, curled in toward the palm at their tips)
      const ang = (f - 1.5) * 0.24, d = A.fore.clone().multiplyScalar(Math.cos(ang)).add(A.spread.clone().multiplyScalar(Math.sin(ang))).normalize();
      const b = A.Kn.clone().add(A.spread.clone().multiplyScalar((f - 1.5) * 0.022)), len = 0.1 - Math.abs(f - 1.5) * 0.01;
      const m = b.clone().add(d.clone().multiplyScalar(len)), d2 = d.clone().add(A.palm.clone().multiplyScalar(0.45)).normalize(), e = m.clone().add(d2.clone().multiplyScalar(len * 0.8));
      const d3 = d2.clone().add(A.palm.clone().multiplyScalar(0.5)).normalize();
      R.part(limb(b, m, 0.015, 0.012, 5), Cl, flesh); R.part(blob(m, [0.013, 0.013, 0.013], [5, 4]), Cl, flesh);
      R.part(limb(m, e, 0.012, 0.009, 5), Cl, flesh); R.part(limb(e, e.clone().add(d3.multiplyScalar(0.065)), 0.009, 0.001, 4), Cl, claw);
    }
    { const b = A.Wr.clone().add(A.fore.clone().multiplyScalar(0.025)).add(A.palm.clone().multiplyScalar(0.025)).add(A.spread.clone().multiplyScalar(-0.03)), d = A.fore.clone().multiplyScalar(0.5).add(A.palm.clone().multiplyScalar(0.55)).add(A.spread.clone().multiplyScalar(-0.45)).normalize(), e = b.clone().add(d.clone().multiplyScalar(0.07));
      R.part(limb(b, e, 0.012, 0.009, 5), H, flesh); R.part(limb(e, e.clone().add(d.add(A.palm.clone().multiplyScalar(0.4)).normalize().multiplyScalar(0.04)), 0.008, 0.001, 4), H, claw); }   // the thumb
  }
  const root3 = R.mesh(o.glow || '#5ff0a0', 1.3);
  const writhe = (t, a = 1, trail = 0) => ({
    ...Object.fromEntries([0, 1, 2].map((i) => [`shroud${i}`, qe(trail * (0.12 + 0.08 * i) + 0.05 * a * S(t - i * 0.2), 0.15 * a * S(t * 0.5 - i * 0.25), 0.05 * a * C(t - i * 0.2))])),
    ...Object.fromEntries(tend.flatMap((n, i) => n.map((b, k) => [b, qe(trail * 0.3 + 0.16 * a * S(t + i / T + k * 0.15), 0.1 * a * C(t * 0.5 + i / T), 0.14 * a * S(t * 1.3 + i / T - k * 0.2))]))) });
  // an arm's pose, as a man's: `fwd` raises it forward (up over the head at about 2.6), `out` swings it out to the side
  // (the reference's spread at about 1.6; under 0 across the body), `bend` flexes the elbow (under 0 straightens it),
  // `curl` closes the claws (under 0 splays them), `wrist` cocks the hand; `twist` turns the arm in its socket
  const X = V(1, 0, 0), Z = V(0, 0, 1);
  const arm = (s, { fwd = 0, out = 0, bend = 0, curl = 0, wrist = 0, twist = 0 } = {}) => {
    const A = ARM[s];
    return { [`armU${s}`]: qa(UP, -twist * s).multiply(qa(Z, out * s)).multiply(qa(X, -fwd)), [`armL${s}`]: qa(A.hinge, -bend), [`hand${s}`]: qa(A.hinge, -wrist), [`claw${s}`]: qa(A.spread, curl * s) };
  };
  const arms = (l, r) => ({ ...arm(1, l), ...arm(-1, r) });   // (its left, its right: the right is −x, facing +z)
  const lag = (f, t, d) => f(t - d);                          // (overlap: the elbow a beat after the shoulder, the claws after that)
  const clips = [
    // breathing in the shoulders; its right hand slowly rising to the chest, the claws curling, the left a beat behind it
    clip(R, 'Idle', 3.0, (t) => {
      const rise = (u) => bell(0.25, 0.48, 0.78, ((u % 1) + 1) % 1), b = 0.06 * S(t);
      return { q: { ...writhe(t), ...arms(
        { fwd: 0.06 + b + 0.35 * lag(rise, t, 0.5), out: 0.05, bend: 0.1 + 0.45 * lag(rise, t, 0.56), curl: 0.15 + 0.5 * lag(rise, t, 0.62) },
        { fwd: 0.06 + b + 0.75 * rise(t), out: 0.05 + 0.1 * rise(t), bend: 0.1 + 1.0 * lag(rise, t, 0.05), curl: 0.15 + 0.85 * lag(rise, t, 0.12) - 0.4 * lag(rise, t, 0.35) * 0, wrist: 0.25 * lag(rise, t, 0.08) }),
        head: qe(0.08 * S(t + 0.2), 0.15 * S(t * 0.5), 0.05 * S(t)), jaw: qe(0.3 + 0.12 * Math.max(0, S(t * 2)), 0, 0), spine: qe(0.06 + 0.03 * S(t), 0, 0) }, p: { root: V(0, 0.04 * S(t), 0) } };
    }),
    // drifting: the arms trailing back with it, swinging a little against each other, the forearms lagging
    clip(R, 'Walk', 1.2, (t) => ({ q: { ...writhe(t * 2, 1.3, 0.45), root: qe(0.2, 0, 0.05 * S(t)), ...arms(
      { fwd: -0.4 + 0.18 * S(t), out: 0.12, bend: 0.3 + 0.12 * S(t - 0.1), curl: 0.3 + 0.1 * S(t - 0.2) },
      { fwd: -0.4 + 0.18 * S(t + 0.5), out: 0.12, bend: 0.3 + 0.12 * S(t + 0.4), curl: 0.3 + 0.1 * S(t + 0.3) }), jaw: qe(0.3, 0, 0) }, p: { root: V(0, 0.03 * S(t * 2), 0) } })),
    // a rake with the right claw: the arm cocked up behind the head, the body wound back; then raked down across it, the
    // elbow snapping straight, the claws closing after it and the follow-through past the left hip
    clip(R, 'Attack', 0.7, (t) => {
      const w = bell(0, 0.3, 0.45, t), k = bell(0.38, 0.52, 0.9, t), we = bell(0, 0.33, 0.48, t), ke = bell(0.4, 0.55, 0.9, t), c = bell(0.46, 0.6, 0.95, t);
      return { q: { ...writhe(t, 1.5, 0.2 * k), chest: qe(0.15 * k, -0.45 * w + 0.5 * k, 0), ...arms(
        { fwd: 0.1 + 0.3 * w - 0.25 * k, out: 0.2 * w, bend: 0.25 + 0.4 * we, curl: 0.2 },
        { fwd: 0.05 + 2.5 * w + 0.6 * k, out: 0.45 * w - 0.55 * k, bend: 0.1 + 1.3 * we - 0.45 * ke, curl: -0.45 * w + 1.1 * c, wrist: 0.5 * we - 0.5 * ke }),
        jaw: qe(0.3 + 0.4 * k, 0, 0), head: qe(0.15 * k, 0.25 * k, 0) }, p: { root: V(0, 0.04 * w, 0.12 * k) } };
    }),
    // a two-handed lunge: both arms drawn back, then thrown forward at head height, the claws open, and shut on it
    clip(R, 'Attack2', 0.75, (t) => {
      const w = bell(0, 0.35, 0.5, t), k = bell(0.42, 0.56, 0.92, t), ke = bell(0.46, 0.6, 0.92, t), g = bell(0.52, 0.64, 0.96, t);
      const one = (o) => ({ fwd: -0.45 * w + 1.55 * k, out: 0.3 * w - 0.2 * k + o, bend: 0.2 + 0.8 * w - 0.55 * ke, curl: 0.2 - 0.6 * w - 0.2 * k + 1.3 * g });
      return { q: { ...writhe(t, 1.5, 0.3 * k), ...arms(one(0), one(0.04)), spine: qe(-0.2 * w + 0.4 * k, 0, 0), jaw: qe(0.3 + 0.5 * w, 0, 0) }, p: { root: V(0, 0.08 * w - 0.04 * k, 0.1 * k) } };
    }),
    // it rises and flings its arms wide and up (the reference's spread), shrieking; then dives, both sweeping forward and down
    clip(R, 'Heavy', 1.1, (t) => {
      const r = bell(0, 0.35, 0.55, t), d = bell(0.5, 0.62, 0.95, t), re = bell(0, 0.4, 0.6, t);
      const one = (o) => ({ fwd: 0.45 * r + 1.3 * d, out: 1.65 * r + o - 0.1 * d, bend: 0.2 - 0.55 * re + 0.15 * d, curl: 0.2 - 0.8 * re + 1.0 * d, wrist: -0.3 * re });
      return { q: { ...writhe(t * 1.5, 2, 0.6 * d), ...arms(one(0), one(0.06)), spine: qe(-0.35 * r + 0.5 * d, 0, 0), head: qe(-0.5 * r + 0.3 * d, 0, 0), jaw: qe(0.3 + 0.6 * r, 0, 0) }, p: { root: V(0, 0.18 * r - 0.08 * d, 0.38 * ease(0.5, 0.8, t)) } };
    }),
    // struck: the arms snap in to the chest, elbows up, the head thrown back
    clip(R, 'Hit', 0.45, (t) => {
      const k = bell(0, 0.2, 1, t), ke = bell(0, 0.26, 1, t);
      const one = { fwd: 0.85 * k, out: -0.45 * k, bend: 0.1 + 1.5 * ke, curl: 0.2 + 0.8 * ke };
      return { q: { ...writhe(t * 2, 1 + 2 * k, -0.3 * k), ...arms(one, one), spine: qe(-0.3 * k, 0.2 * k, 0), head: qe(-0.35 * k, -0.2 * k, 0), jaw: qe(0.3 + 0.3 * k, 0, 0) }, p: { root: V(0, 0.03 * k, -0.08 * k) } };
    }),
    // a last reach upward, a shriek; then the arms go slack and fold in as the shroud empties into a heap
    clip(R, 'Death', 1.6, (t) => {
      const r = bell(0, 0.18, 0.42, t), k = ease(0.2, 0.9, t), f = 1 - 0.72 * k;
      const one = (o) => ({ fwd: 2.3 * r + 0.35 * k, out: 0.4 * r - 0.3 * k + o, bend: 0.1 - 0.35 * r + 0.6 * k, curl: -0.5 * r + 0.9 * k });
      return { q: { ...writhe(t * 2, 2 * r + 0.3, -0.5 * k), ...arms(one(0), one(0.1)), spine: qe(0.15 * k - 0.3 * r, 0, 0), head: qe(-0.5 * r + 0.5 * k, 0, 0), jaw: qe(0.3 + 0.6 * r, 0, 0) }, p: { root: V(0, 0.1 * r - 0.74 * k, 0) }, s: { root: V(1 + 0.3 * k, f, 1 + 0.3 * k) } };
    }),
    // the drain: arms lifted wide and forward, palms to its prey, the fingers splayed and trembling, the head back
    clip(R, 'Cast', 1.0, (t) => {
      const k = bell(0.05, 0.4, 0.9, t), ke = bell(0.1, 0.45, 0.92, t), tr = 0.06 * S(t * 11) * k;
      const one = (o) => ({ fwd: 0.85 * k + tr, out: 1.3 * k + o, bend: 0.15 - 0.4 * ke, curl: 0.15 - 0.75 * ke + tr * 2, wrist: -0.45 * ke });   // (round A2: narrower, the hands crossed before its face)
      return { q: { ...writhe(t * 1.5, 1.5, -0.2 * k), ...arms(one(0), one(0.05)), spine: qe(-0.25 * k, 0, 0), head: qe(-0.45 * k, 0, 0), jaw: qe(0.3 + 0.5 * k, 0, 0) }, p: { root: V(0, 0.1 * k, 0) } };
    }),
  ];
  return { root: root3, clips };
}

// ── the stone golem (the heavy biped) ──────────────────────────────────────────────────────────────────────────────────
// After the owner's reference (2026-11-10): twice a man, built of chiselled blocks of pale blue-grey stone. A great chest
// with a carved disc on it, a ring cut round a hole at its heart; a small block of a head between the shoulders, two
// stub horns on it, round holes for eyes, a dark slot of a mouth; shoulders like cut boulders; long arms in segments,
// boxy fists hanging to the knees, rusted manacles on the forearms and their broken chains trailing on the floor; a
// narrow waist-block over stacked block legs. Yellow-green lichen in veins down the stone and in tufts on its tops. It
// falls apart when it dies.
// a chiselled block: an octagonal prism (its edges cut) with its top and bottom rims cut too, turned so its faces meet
// the axes, its corners nudged by a hash so it looks worked by hand; half-extents h, the cut k (a fraction)
function block(c, h, seed = 0, k = 0.22, rot = [0, 0, 0]) {
  const prof = [[0, -1], [1 - k, -1], [1, -1 + k], [1, 1 - k], [1 - k, 1], [0, 1]].map(([r, y]) => new THREE.Vector2(Math.max(1e-4, r), y));
  const g = new THREE.LatheGeometry(prof, 8).rotateY(Math.PI / 8), P = g.attributes.position, v = new THREE.Vector3(), co = 1 / Math.cos(Math.PI / 8);
  for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); const j = 1 + (hash3(Math.round(v.x * 1e3), Math.round(v.y * 1e3), Math.round(v.z * 1e3), seed) - 0.5) * 0.12; P.setXYZ(i, v.x * h[0] * co * j, v.y * h[1] * j, v.z * h[2] * co * j); }
  g.rotateX(rot[0]).rotateY(rot[1]).rotateZ(rot[2]); g.translate(c.x, c.y, c.z); return g;
}
function golem(o = {}) {
  const R = new Rig(o.seed || 67), sd = o.seed || 67; R.crease = (28 * Math.PI) / 180;   // (its blocks' cut edges stay hard: an octagon's faces meet at 45°)
  const stone = new THREE.Color(o.stone || '#46525e'), stoneHi = new THREE.Color(o.stoneHi || '#5a6774'), stoneLo = new THREE.Color('#2c343e');   // (blue-grey, darker than the reference's: the game's figure light lifts it, round G3; under the torches a greyer one read beige)
  const moss = new THREE.Color(o.moss || '#5e6c1e'), mossHi = new THREE.Color('#7e8c2a'), vein = new THREE.Color('#68761a')   /* (round S2: shaded smooth it read pale blue and its veins neon) */, rust = new THREE.Color('#5e3a20'), rustHi = new THREE.Color('#84552c');
  const hole = new THREE.Color('#121416'), ember = new THREE.Color('#ffb24a');
  // (stone, lichen on what faces up in patches: the reference's)
  const stoneC = (p, n) => (n.y > 0.8 && hash3(Math.round(p.x * 18), Math.round(p.y * 18), Math.round(p.z * 18), sd) > 0.72 ? moss : n.y > 0.35 ? mixC(stone, stoneHi, (n.y - 0.35) * 2) : n.y < -0.35 ? stoneLo : stone);
  R.bone('root', null, V(0, 0.62, 0)); R.bone('spine', R.by.get('root'), V(0, 0.84, 0)); R.bone('chest', R.by.get('spine'), V(0, 1.22, 0.02)); R.bone('head', R.by.get('chest'), V(0, 1.5, 0.12));
  for (const s of [1, -1]) {
    const u = R.bone(`armU${s}`, R.by.get('chest'), V(0.48 * s, 1.48, 0)), l = R.bone(`armL${s}`, u, V(0.6 * s, 1.08, 0.05)); R.bone(`fist${s}`, l, V(0.6 * s, 0.62, 0.14));
    const h = R.bone(`legU${s}`, R.by.get('root'), V(0.19 * s, 0.58, 0)), k = R.bone(`legL${s}`, h, V(0.21 * s, 0.33, 0.03)); R.bone(`foot${s}`, k, V(0.21 * s, 0.09, 0.02));
  }
  let n = 0; const B = (c, h, bone, k = 0.22, rot = [0, 0, 0]) => R.part(block(c, h, sd + ++n, k, rot), bone, stoneC);
  // the trunk: the belt over the hips, a narrow waist, the great chest and its plates, the back
  B(V(0, 0.62, 0), [0.25, 0.08, 0.17], 'root', 0.3); B(V(0, 0.78, 0.01), [0.2, 0.1, 0.16], 'spine', 0.3);
  B(V(0, 1.18, 0), [0.38, 0.25, 0.25], 'chest', 0.28); B(V(0, 1.38, -0.12), [0.3, 0.14, 0.15], 'chest', 0.3);
  for (const s of [1, -1]) { B(V(0.2 * s, 1.34, 0.17), [0.15, 0.1, 0.08], 'chest', 0.3, [0.1, 0, 0.08 * s]); B(V(0.22 * s, 1.02, 0.15), [0.13, 0.08, 0.08], 'chest', 0.3, [-0.1, 0, -0.06 * s]); }
  // the disc: carved, a ring cut round a hole at its heart (an ember far back in it)
  R.part(new THREE.CylinderGeometry(0.17, 0.19, 0.08, 10).rotateX(Math.PI / 2).translate(0, 1.16, 0.25), 'chest', stoneC);
  R.part(new THREE.TorusGeometry(0.115, 0.016, 4, 14).translate(0, 1.16, 0.293), 'chest', stoneLo);
  R.part(new THREE.CylinderGeometry(0.045, 0.045, 0.04, 8).rotateX(Math.PI / 2).translate(0, 1.16, 0.282), 'chest', hole);
  R.part(blob(V(0, 1.16, 0.27), [0.022, 0.022, 0.01], [6, 4]), 'chest', ember, true);
  for (const [x, y] of [[-0.07, 1.25], [0.08, 1.09], [0.1, 1.23]]) R.part(blob(V(x, y, 0.295), [0.012, 0.012, 0.006], [5, 3]), 'chest', hole);   // pocks in the stone
  // the head: a block between the shoulders, its stub horns, round eye holes, the slot of a mouth
  B(V(0, 1.54, 0.15), [0.13, 0.11, 0.12], 'head', 0.25);
  for (const s of [1, -1]) {
    B(V(0.1 * s, 1.69, 0.13), [0.05, 0.075, 0.05], 'head', 0.3, [0, 0, -0.35 * s]);
    R.part(blob(V(0.052 * s, 1.565, 0.268), [0.026, 0.026, 0.012], [6, 4]), 'head', hole);
    R.part(blob(V(0.052 * s, 1.565, 0.272), [0.011, 0.011, 0.005], [5, 3]), 'head', ember, true);
  }
  R.part(new THREE.BoxGeometry(0.11, 0.035, 0.02).translate(0, 1.485, 0.266), 'head', hole);
  // the arms: cut boulders for shoulders, the upper arm, the elbow, the great forearm and its manacle, the fist
  for (const s of [1, -1]) {
    B(V(0.48 * s, 1.5, 0), [0.17, 0.15, 0.16], `armU${s}`, 0.28, [0, 0, 0.15 * s]);
    B(V(0.55 * s, 1.27, 0.02), [0.11, 0.14, 0.11], `armU${s}`, 0.25);
    B(V(0.6 * s, 1.08, 0.05), [0.1, 0.07, 0.1], `armL${s}`, 0.3);
    B(V(0.6 * s, 0.86, 0.09), [0.14, 0.19, 0.14], `armL${s}`, 0.25);
    B(V(0.6 * s, 0.58, 0.14), [0.13, 0.1, 0.13], `fist${s}`, 0.3);
    for (const f of [-1, 0, 1]) B(V((0.6 + f * 0.075) * s, 0.5, 0.2), [0.035, 0.04, 0.045], `fist${s}`, 0.35);
    // the manacle, rusted, and its chain: off the cuff, down to the floor and trailing along it
    R.part(new THREE.TorusGeometry(0.165, 0.035, 5, 12).rotateX(Math.PI / 2).translate(0.6 * s, 0.76, 0.09), `armL${s}`, (p, nn) => (nn.y > 0.3 ? rustHi : rust));
    const pts = [V((0.6 + 0.13) * s, 0.72, 0.16), V((0.68) * s, 0.42, 0.22), V((0.66) * s, 0.12, 0.28), V(0.6 * s, 0.03, 0.4), V(0.45 * s, 0.03, 0.5)];
    let link = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1], len = a.distanceTo(b), steps = Math.max(2, Math.round(len / 0.055));
      for (let k = 0; k < steps; k++) {
        const c = a.clone().lerp(b, (k + 0.5) / steps), d = b.clone().sub(a).normalize();
        const g = new THREE.TorusGeometry(0.03, 0.01, 3, 6).scale(1, 1.5, 1);
        if (link++ % 2) g.rotateY(Math.PI / 2);
        g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d)).translate(c.x, c.y, c.z);
        R.part(g, `armL${s}`, (p, nn) => (nn.y > 0.3 ? rustHi : rust));
      }
    }
    // the legs: stacked blocks, the knees cut, the feet broad
    B(V(0.19 * s, 0.47, 0.02), [0.12, 0.11, 0.12], `legU${s}`, 0.28);
    B(V(0.21 * s, 0.33, 0.04), [0.1, 0.06, 0.1], `legL${s}`, 0.3);
    B(V(0.21 * s, 0.2, 0.04), [0.11, 0.1, 0.11], `legL${s}`, 0.28);
    B(V(0.21 * s, 0.055, 0.08), [0.13, 0.055, 0.17], `foot${s}`, 0.3);
  }
  // the lichen: veins of it down the stone (thin strokes on its faces), and tufts on its tops
  const veins = [['chest', V(-0.25, 1.4, 0.21), V(-0.12, 1.02, 0.25)], ['chest', V(0.3, 1.32, 0.2), V(0.18, 0.98, 0.22)], ['chest', V(-0.05, 1.34, 0.25), V(0.04, 1.27, 0.27)],
    ['spine', V(0.1, 0.86, 0.17), V(0.05, 0.7, 0.17)], ['head', V(-0.08, 1.64, 0.25), V(-0.05, 1.5, 0.27)]];
  for (const s of [1, -1]) veins.push([`armL${s}`, V(0.68 * s, 1.0, 0.2), V(0.62 * s, 0.7, 0.24)], [`legU${s}`, V(0.25 * s, 0.56, 0.13), V(0.2 * s, 0.4, 0.14)], [`armU${s}`, V(0.4 * s, 1.62, 0.12), V(0.5 * s, 1.4, 0.16)]);
  veins.push(['chest', V(0.05, 1.42, 0.22), V(0.25, 1.24, 0.24)], ['chest', V(-0.3, 1.08, 0.2), V(-0.1, 0.96, 0.2)]);
  for (const s of [1, -1]) veins.push([`legL${s}`, V(0.25 * s, 0.29, 0.14), V(0.18 * s, 0.1, 0.15)], [`armU${s}`, V(0.58 * s, 1.38, 0.13), V(0.52 * s, 1.16, 0.13)]);
  for (const [bone, a, b] of veins) {   // (zigzags, thick enough to read: round G1's were lost)
    const m1 = a.clone().lerp(b, 0.33).add(V(0.025, 0, 0.01)), m2 = a.clone().lerp(b, 0.66).add(V(-0.02, 0, 0.01));
    R.part(limb(a, m1, 0.018, 0.016, 3), bone, vein); R.part(limb(m1, m2, 0.016, 0.013, 3), bone, vein); R.part(limb(m2, b, 0.013, 0.004, 3), bone, vein);
  }
  // (fuzzy balls of it, as the reference's: a core and a burst of short blades; round G1's were sticks)
  const tuft = (c, bone, r = 1) => {
    R.part(blob(c.clone().add(V(0, 0.015 * r, 0)), [0.03 * r, 0.025 * r, 0.03 * r], [6, 4]), bone, moss);
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU + (i % 2) * 0.3, e = 0.35 + 0.5 * ((i * 7) % 5) / 5, d = V(Math.cos(a) * Math.cos(e), Math.sin(e) + 0.3, Math.sin(a) * Math.cos(e)).normalize(); R.part(limb(c.clone().add(V(0, 0.012 * r, 0)), c.clone().add(d.clone().multiplyScalar((0.045 + 0.015 * (i % 3)) * r)), 0.016 * r, 0.002, 3), bone, i % 3 ? mossHi : moss); }
  };
  // (round G2: the tufts read as little stars at the game's size; the reference's are big fuzzy clumps)
  for (const s of [1, -1]) { tuft(V(0.11 * s, 1.77, 0.13), 'head', 1.5); tuft(V(0.46 * s, 1.66, 0.02), `armU${s}`, 1.9); tuft(V(0.62 * s, 1.0, 0.18), `armL${s}`, 1.6); tuft(V(0.21 * s, 0.4, 0.12), `legU${s}`, 1.3); tuft(V(0.66 * s, 0.6, 0.12), `fist${s}`, 1.2); }
  tuft(V(-0.2, 1.44, 0.12), 'chest', 1.8); tuft(V(0.16, 0.71, 0.08), 'root', 1.3); tuft(V(0.27, 1.3, 0.22), 'chest', 1.3);
  const root3 = R.mesh(o.glow || '#ff8418', 1.0);
  const stance = { armU1: qe(-0.1, 0, 0.12), 'armU-1': qe(-0.1, 0, -0.12), armL1: qe(-0.25, 0, 0), 'armL-1': qe(-0.25, 0, 0) };
  const clips = [
    clip(R, 'Idle', 3.2, (t) => ({ q: { ...stance, chest: qe(0.06 + 0.03 * S(t), 0.06 * S(t * 0.5), 0), head: qe(0.05 * S(t), 0.25 * S(t * 0.5 + 0.2), 0), armU1: qe(-0.1 + 0.04 * S(t), 0, 0.12), 'armU-1': qe(-0.1 + 0.04 * S(t + 0.3), 0, -0.12) }, p: { root: V(0, -0.012 + 0.008 * S(t), 0) } })),
    clip(R, 'Walk', 1.1, (t) => { const q = {}; for (const s of [1, -1]) { const ph = s > 0 ? 0 : 0.5, sw = S(t + ph), up = Math.max(0, -C(t + ph)); q[`legU${s}`] = qe(-0.38 * sw - 0.15 * up, 0, 0); q[`legL${s}`] = qe(0.65 * up, 0, 0); q[`armU${s}`] = qe(-0.1 + 0.3 * S(t + ph + 0.5), 0, 0.12 * s); q[`armL${s}`] = qe(-0.3, 0, 0); } return { q: { ...q, root: qe(0, 0.08 * S(t), 0.06 * S(t)), chest: qe(0.12, -0.1 * S(t), -0.04 * S(t)) }, p: { root: V(0.03 * S(t), -0.035 * Math.abs(C(t)), 0) } }; }),
    clip(R, 'Attack', 0.9, (t) => { const w = bell(0, 0.38, 0.52, t), k = bell(0.45, 0.58, 0.95, t); return { q: { ...stance, chest: qe(0.1 + 0.2 * k, 0.45 * w - 0.6 * k, 0), 'armU-1': qe(0.5 * w - 1.6 * k, 0.4 * k, -0.6 * w + 0.2 * k), 'armL-1': qe(-1.0 * w - 0.2 * k, 0, 0), armU1: qe(-0.4 * w, 0, 0.3), head: qe(0.15 * k, -0.2 * k, 0) }, p: { root: V(0, 0, 0.12 * k) } }; }),   // (a hook from the right)
    clip(R, 'Attack2', 0.85, (t) => { const w = bell(0, 0.35, 0.5, t), k = bell(0.42, 0.56, 0.9, t); return { q: { ...stance, chest: qe(0.1, -0.5 * w + 0.6 * k, 0), armU1: qe(-0.5 - 0.6 * w - 0.4 * k, 0.7 * w - 1.2 * k, 0.4 + 0.6 * w), armL1: qe(-0.6 * w, 0, 0) }, p: { root: V(0, 0, 0.06 * k) } }; }),   // (the backhand, left)
    clip(R, 'Heavy', 1.4, (t) => { const r = bell(0, 0.4, 0.55, t), k = bell(0.5, 0.6, 1.0, t); return { q: { armU1: qe(-0.1 - 2.9 * r + 2.2 * k, 0, 0.12), 'armU-1': qe(-0.1 - 2.9 * r + 2.2 * k, 0, -0.12), armL1: qe(-0.25 - 0.3 * r + 0.15 * k, 0, 0), 'armL-1': qe(-0.25 - 0.3 * r + 0.15 * k, 0, 0), chest: qe(-0.25 * r + 0.65 * k, 0, 0), spine: qe(0.25 * k, 0, 0), head: qe(-0.2 * r + 0.1 * k, 0, 0), legU1: qe(-0.4 * k, 0, 0), 'legU-1': qe(-0.4 * k, 0, 0), legL1: qe(0.7 * k, 0, 0), 'legL-1': qe(0.7 * k, 0, 0) }, p: { root: V(0, 0.06 * r - 0.17 * k, 0.1 * k) } }; }),   // (both fists up and down on the ground)
    clip(R, 'Hit', 0.5, (t) => { const k = bell(0, 0.25, 1, t); return { q: { ...stance, chest: qe(-0.15 * k, 0.12 * k, 0), head: qe(-0.2 * k, 0.15 * k, 0) }, p: { root: V(0, 0, -0.05 * k) } }; }),
    clip(R, 'Death', 1.8, (t) => { const b = ease(0, 0.5, t), c = ease(0.3, 0.85, t), h = ease(0.15, 0.6, t); return { q: { legU1: qe(-0.9 * b, 0, 0.3 * b), 'legU-1': qe(-0.7 * b, 0, -0.2 * b), legL1: qe(1.3 * b, 0, 0), 'legL-1': qe(1.1 * b, 0, 0), chest: qe(0.7 * c, 0.2 * c, 0.25 * c), spine: qe(0.3 * c, 0, 0), head: qe(1.2 * h, 0.8 * h, 0.5 * h), armU1: qe(0.6 * c, 0, 0.5 * c), 'armU-1': qe(-0.3 * c, 0, -0.9 * c), armL1: qe(0.4 * c, 0, 0), 'armL-1': qe(0.3 * c, 0, 0) }, p: { root: V(0, -0.42 * b, 0.05 * c), head: V(0.12 * h, -0.55 * h, 0.35 * h), armU1: V(0.15 * c, -0.35 * c, 0.05 * c), 'armU-1': V(-0.2 * c, -0.3 * c, 0.1 * c) } }; }),   // (it falls apart: the knees go, the head rolls off, the arms come away)
    clip(R, 'Cast', 1.2, (t) => { const k = bell(0.05, 0.4, 0.9, t), p = Math.max(0, S(t * 3)) * k; return { q: { armU1: qe(-0.6 * k, 0, 0.12 + 1.0 * k), 'armU-1': qe(-0.6 * k, 0, -0.12 - 1.0 * k), armL1: qe(-0.6 * k, 0, 0), 'armL-1': qe(-0.6 * k, 0, 0), chest: qe(-0.3 * k, 0, 0), head: qe(-0.4 * k, 0, 0) }, p: { root: V(0, 0.04 * p, 0) } }; }),   // (a roar, arms wide, the core flaring)
  ];
  return { root: root3, clips };
}

// ── the toads (the anuran): Toadking's Mound's mire toad and its gulper ────────────────────────────────────────────────
// (the owner's references, 2026-11-13.) The mire toad: squat and heavy, as broad as a barrel and hip-high to a man, sat up
// on straight forelegs; brown and warted, darker blotches over the back, a ridge of blunt spines down it, a cream throat
// and belly that bulge and pulse, gold eyes high on the head with a slit for a pupil, a wide mouth turned down at its
// corners; long-fingered forefeet splayed on the ground, the hind legs folded at its sides on long webbed feet. Its
// tongue, short and pink, flicks out to catch and is gone. The gulper is what a mire toad grows into on the burying
// ground: bigger and grey-green, horned at the brow and the back of the skull, a row of bone spikes down its back, a
// mouth of fangs that never quite shuts, and a tongue as long as itself, barbed at its end like a fish-spear, that it
// throws across a room. Both on one rig: the tongue a chain of bones out of the jaw, laid out in the bind and kept in
// its mouth (its root bone scaled to nothing) by every clip but a lash.
function toad(o = {}) {
  const G = !!o.gulper, R = new Rig(o.seed || (G ? 53 : 51));
  const skin = new THREE.Color(o.skin || (G ? '#4a4e38' : '#5c4430')), skinHi = new THREE.Color(o.skinHi || (G ? '#686c4e' : '#7e6446')), blot = new THREE.Color(o.blot || (G ? '#2c3020' : '#352416'));   // (round T1: the warm light made the first browns orange)
  const belly = new THREE.Color(o.belly || (G ? '#a89a74' : '#d2b886')), bellyLo = new THREE.Color(G ? '#7e7254' : '#a48a5e');
  const bone = new THREE.Color('#d6cab0'), boneLo = new THREE.Color('#8e826a'), maw = new THREE.Color('#2a0a0c'), gum = new THREE.Color('#3e1618'), dark = new THREE.Color('#140c08');   // (T1: a bright gum read as a red rubber ring)
  const tongueC = new THREE.Color(G ? '#8a4c48' : '#b06c64'), tongueHi = new THREE.Color(G ? '#b07068' : '#d08e84');   // (T2: a fresh red read as a bar of paint)
  const eyeC = new THREE.Color(o.eyes || (G ? '#b0a028' : '#c89430'));
  // the skin: the back blotched in patches (a coarse hash of where a vertex is: the same patch on every face it's on), lit
  // on top, the throat, chest and belly cream
  const under = (p, n) => n.y < -0.3 || (n.z > 0.25 && p.z > 0.1 && p.y < 0.25 && Math.abs(p.x) < 0.13);
  const skinC = (p, n) => {
    if (under(p, n)) return n.y < -0.65 ? bellyLo : belly;
    const base = n.y > 0.5 ? mixC(skin, skinHi, (n.y - 0.5) * 1.8) : skin;
    return hash3(Math.round(p.x * 16), Math.round(p.y * 16), Math.round(p.z * 16), 9) > 0.6 ? mixC(base, blot, 0.8) : base;
  };
  // (a small bump, a wart or a toe's knob, at a fixed low count: forty of them at the kit's sphere density were half the toad)
  const bump = (c, r) => new THREE.SphereGeometry(1, 7, 5).scale(r[0], r[1], r[2]).translate(c.x, c.y, c.z);
  const root = R.bone('root', null, V(0, 0.18, 0)), pelvis = R.bone('pelvis', root, V(0, 0.15, -0.15)), chest = R.bone('chest', root, V(0, 0.2, 0.1));
  const head = R.bone('head', chest, V(0, 0.28, 0.22)); R.bone('jaw', head, V(0, 0.232, 0.17)); R.bone('throat', chest, V(0, 0.165, 0.2));
  // the tongue: out of the jaw, laid out straight ahead (its length the gulper's own body, the toad's a third of it)
  const TL = G ? 0.86 : 0.34, T0 = V(0, 0.228, 0.29);
  let tb = R.by.get('jaw'); const tpts = [0, 1, 2, 3].map((i) => T0.clone().add(V(0, 0, (TL * i) / 3)));
  tpts.forEach((p, i) => { tb = R.bone(`tongue${i + 1}`, tb, p); });
  for (const s of [1, -1]) {
    const sh = R.bone(`armU${s}`, chest, V(0.12 * s, 0.18, 0.15)), el = R.bone(`armL${s}`, sh, V(0.17 * s, 0.09, 0.2)); R.bone(`hand${s}`, el, V(0.165 * s, 0.025, 0.25));
    const hip = R.bone(`legU${s}`, pelvis, V(0.11 * s, 0.14, -0.16)), kn = R.bone(`legL${s}`, hip, V(0.23 * s, 0.1, -0.02)); R.bone(`foot${s}`, kn, V(0.17 * s, 0.045, -0.2));
  }
  // one body: wider than tall, pitched up toward the head (sat up on its forelegs), the rump low to the ground
  const prof = [[-0.28, 0], [-0.27, 0.06], [-0.24, 0.115], [-0.19, 0.158], [-0.11, 0.188], [-0.01, 0.198], [0.07, 0.19], [0.14, 0.166], [0.2, 0.126], [0.235, 0.07], [0.25, 0]];
  const RY = 0.74, cy = (z) => 0.17 + 0.27 * z;
  const rOf = (z) => { for (let i = 0; i < prof.length - 1; i++) if (z <= prof[i + 1][0]) { const [z0, r0] = prof[i], [z1, r1] = prof[i + 1]; return r0 + (r1 - r0) * (z - z0) / Math.max(1e-6, z1 - z0); } return 0; };
  const along = (z, pts) => { for (let i = 0; i < pts.length - 1; i++) { const [z0, a] = pts[i], [z1, b] = pts[i + 1]; if (z <= z1) { const k = Math.max(0, Math.min(1, (z - z0) / (z1 - z0))); return k < 0.5 ? [[a, 1 - k], [b, k]] : [[b, k], [a, 1 - k]]; } } return [[pts[pts.length - 1][1], 1]]; };
  const bodyW = R.skin((p) => along(p.z, [[-0.2, 'pelvis'], [-0.08, 'pelvis'], [0.02, 'root'], [0.08, 'root'], [0.16, 'chest'], [0.3, 'chest']]));
  R.part(hull(prof, 30, cy, RY), bodyW, skinC);
  // a point on the back: `a` round from the top (0) toward the flank (±π/2), at z
  const onBack = (z, a, k = 1) => { const r = rOf(z) * k; return { at: V(Math.sin(a) * r, cy(z) + Math.cos(a) * r * RY, z), out: V(Math.sin(a), Math.cos(a) * RY, 0).normalize() }; };
  // the warts: raised bumps over the back and flanks, a darker cap on the bigger
  for (let i = 0; i < (G ? 26 : 30); i++) {
    const h1 = hash3(i, 3, 1, 11), h2 = hash3(i, 5, 2, 12), h3 = hash3(i, 7, 3, 13), z = -0.22 + 0.38 * h1, a = (h2 - 0.5) * 2.6;
    const { at, out } = onBack(z, a, 0.97), r = (G ? 0.012 : 0.011) + 0.012 * h3;
    R.part(bump(at.clone().addScaledVector(out, r * 0.25), [r, r * 0.7, r]), bodyW, h3 > 0.55 ? blot : mixC(skin, skinHi, 0.4));
  }
  // the ridge: two rows of blunt spines down the back (the gulper's long and bone-white, raked back)
  for (let i = 0; i < (G ? 6 : 7); i++) for (const s of [1, -1]) {
    const z = -0.2 + i * (G ? 0.064 : 0.055), h = hash3(i, s, 4, 14), { at, out } = onBack(z, s * (0.3 + 0.05 * h), 0.96);
    const len = (G ? 0.07 : 0.036) * (1 - Math.abs(i - 3) * 0.1) * (0.85 + 0.3 * h), dir = out.clone().add(V(0, 0.35, -0.9)).normalize();
    R.part(limb(at.clone().addScaledVector(out, -0.01), at.clone().addScaledVector(dir, len), G ? 0.02 : 0.016, 0.002, 5), bodyW, G ? (p) => (p.distanceTo(at) > len * 0.5 ? bone : boneLo) : mixC(blot, skin, 0.3));
  }
  // the head: broad and flat, the snout blunt, the mouth a seam all round, turned down at its corners
  R.part(blob(V(0, 0.288, 0.235), [0.152, 0.076, 0.132], [14, 9]), 'head', skinC);
  R.part(blob(V(0, 0.278, 0.315), [0.112, 0.056, 0.07], [12, 8]), 'head', skinC);
  for (const s of [1, -1]) R.part(blob(V(0.032 * s, 0.312, 0.372), [0.008, 0.005, 0.006], [5, 3]), 'head', dark);   // the nostrils
  // (the seam where the head's widest edge meets the jaw: T1's lay out at the head's half-height, in front of it)
  const lip = []; for (let i = 0; i <= 14; i++) { const a = -1.5 + (3.0 * i) / 14, c = Math.abs(a) / 1.5; lip.push(V(0.137 * Math.sin(a), 0.256 - 0.02 * c * c, 0.236 + 0.141 * Math.cos(a))); }
  R.part(tube(lip, [0.004, 0.0048, 0.0048, 0.004], ['head']).g, 'head', G ? gum : dark);
  // the lower jaw and the throat under it: cream, the throat a sac that swells
  R.part(blob(V(0, 0.232, 0.262), [0.136, 0.044, 0.118], [12, 7]), 'jaw', (p, n) => (n.y > 0.5 ? maw : belly));
  R.part(blob(V(0, 0.165, 0.2), [0.128, 0.098, 0.1], [12, 9]), 'throat', (p, n) => (n.y < -0.5 ? bellyLo : belly));
  for (let i = 0; i < 4; i++) R.part(tube([V(-0.1, 0.13 + i * 0.022, 0.25 + i * 0.012), V(0, 0.122 + i * 0.022, 0.29 + i * 0.008), V(0.1, 0.13 + i * 0.022, 0.25 + i * 0.012)], [0.004, 0.004], ['throat'], 5, 8).g, 'throat', bellyLo);   // (its folds)
  // the eyes: high on the head in bulging sockets under a heavy lid, gold, the pupil a dark slit
  for (const s of [1, -1]) {
    // (T2: lower and further out on the head's edge: seen side on, the far eye's socket and lid stood over the head as a knob)
    const E = V(0.104 * s, (G ? 0.336 : 0.34), 0.24), er = G ? 0.03 : 0.038, d = V(0.66 * s, 0.22, 0.72).normalize();
    R.part(blob(E.clone().add(V(-0.01 * s, -0.014, -0.008)), [er * 1.25, er * 1.05, er * 1.25], [10, 7]), 'head', skinC);
    R.part(blob(E.clone().addScaledVector(d, er * 0.35), [er, er, er], [9, 7]), 'head', eyeC, true);
    const pu = blob(V(0, 0, 0), [er * 0.16, er * 0.74, er * 0.12], [6, 6]); pu.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), d)); const pc = E.clone().addScaledVector(d, er * 1.3); pu.translate(pc.x, pc.y, pc.z);
    R.part(pu, 'head', dark);
    R.part(placed(blob(V(0, 0, 0), [er * 1.08, er * 0.34, er * 0.95], [10, 5]), 0.6 * s, E.clone().add(V(0.004 * s, er * 0.66, -er * 0.05))), 'head', skinC);   // the lid (T1: smaller, down on the eye: it stood up as a knob)
    if (G) R.part(placed(blob(V(0, 0, 0), [0.05, 0.022, 0.035], [8, 5]), 0.4 * s, V(0.08 * s, 0.37, 0.27)), 'head', skinC);   // the brow, heavy
  }
  if (G) {
    // the gulper's horns: a great pair from the brow, swept up and back; a lesser pair behind; a crown of short ones
    for (const s of [1, -1]) {
      const big = [V(0.1 * s, 0.33, 0.22), V(0.15 * s, 0.42, 0.19), V(0.17 * s, 0.51, 0.12), V(0.13 * s, 0.57, 0.04)];
      R.part(tube(big, [0.034, 0.026, 0.014, 0.002], ['head'], 8, 16).g, 'head', (p) => (p.y > 0.47 ? bone : mixC(boneLo, bone, (p.y - 0.33) * 7)));
      const less = [V(0.06 * s, 0.34, 0.14), V(0.08 * s, 0.4, 0.1), V(0.07 * s, 0.45, 0.04)];
      R.part(tube(less, [0.02, 0.012, 0.002], ['head'], 7, 10).g, 'head', bone);
    }
    // the maw: open on its fangs, an upper row down from the lip and a lower up from the jaw
    R.part(blob(V(0, 0.246, 0.27), [0.124, 0.03, 0.104], [10, 6]), 'head', maw);
    for (let i = 0; i <= 10; i++) {
      // (T1: twice the size; the seam's line, just inside it)
      const a = -1.25 + (2.5 * i) / 10, at = V(0.128 * Math.sin(a), 0.258, 0.236 + 0.132 * Math.cos(a)), long = i === 2 || i === 8, len = long ? 0.075 : 0.04 + 0.012 * hash3(i, 1, 1, 15);
      R.part(limb(at, at.clone().add(V(-0.08 * Math.sin(a) * len, -len, -0.04 * len)), long ? 0.015 : 0.011, 0.001, 5), 'head', bone);
      const bt = V(0.122 * Math.sin(a), 0.246, 0.248 + 0.124 * Math.cos(a));
      if (i % 2 === 0) R.part(limb(bt, bt.clone().add(V(0, 0.04 + 0.012 * hash3(i, 2, 2, 16), 0.006)), 0.011, 0.001, 5), 'jaw', bone);
    }
  }
  // the tongue (inside the mouth but for a lash): thick at its root, the gulper's barbed at its end like a fish-spear
  const tgPts = [T0.clone().add(V(0, 0, -0.03)), ...tpts.slice(1), tpts[3].clone().add(V(0, 0, 0.02))];
  const tg = tube(tgPts, G ? [0.03, 0.026, 0.021, 0.018] : [0.022, 0.018, 0.016], ['tongue1', 'tongue2', 'tongue3', 'tongue4'], 8, 20);
  R.part(tg.g, R.skin(tg.skin), (p, n) => (n.y > 0.4 ? tongueHi : tongueC));
  const tip = tpts[3].clone().add(V(0, 0, 0.02));
  if (G) {
    // the spear-head and its barbs, raked back (T2: bigger and bone-pale: at the lash it was a dark speck)
    R.part(blob(tip.clone().add(V(0, 0, 0.01)), [0.036, 0.03, 0.03], [8, 6]), 'tongue4', tongueC);
    R.part(limb(tip.clone().add(V(0, 0, 0.02)), tip.clone().add(V(0, 0, 0.13)), 0.04, 0.002, 6), 'tongue4', bone);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.3, at = tip.clone().add(V(0.03 * Math.cos(a), 0.03 * Math.sin(a), 0.02 + (i % 2) * 0.035)); R.part(limb(at, at.clone().add(V(0.045 * Math.cos(a), 0.045 * Math.sin(a), -0.04)), 0.011, 0.001, 4), 'tongue4', bone); }
  } else R.part(blob(tip.clone().add(V(0, 0.004, 0.012)), [0.03, 0.014, 0.026], [8, 5]), 'tongue4', tongueHi);   // the toad's sticky pad
  // the forelegs: long and straight, the fingers splayed on the ground, knobbed at their tips
  const fingers = (at, bone, s, n, len, r, out = 0.25) => {
    for (let f = 0; f < n; f++) {
      const a = (f - (n - 1) / 2) * 0.42 + out * s, d = V(Math.sin(a), 0, Math.cos(a)), b = at.clone().addScaledVector(d, 0.012), e = at.clone().addScaledVector(d, len * (f === 1 || f === 2 ? 1 : 0.8)); e.y = 0.008;
      R.part(limb(b, e, r, r * 0.7, 4), bone, skinC); R.part(bump(e, [r * 1.25, r * 0.85, r * 1.25]), bone, mixC(skin, skinHi, 0.5));
    }
  };
  for (const s of [1, -1]) {
    R.part(limb(V(0.12 * s, 0.19, 0.15), V(0.17 * s, 0.09, 0.2), 0.05, 0.038, 9), `armU${s}`, skinC);
    R.part(blob(V(0.17 * s, 0.09, 0.2), [0.04, 0.04, 0.04], [8, 6]), `armL${s}`, skinC);
    R.part(limb(V(0.17 * s, 0.09, 0.2), V(0.165 * s, 0.025, 0.25), 0.036, 0.026, 8), `armL${s}`, skinC);
    R.part(blob(V(0.165 * s, 0.022, 0.255), [0.032, 0.016, 0.03], [8, 5]), `hand${s}`, skinC);
    fingers(V(0.165 * s, 0.014, 0.26), `hand${s}`, s, 4, G ? 0.075 : 0.068, 0.011);
    // the hind legs, folded: the thigh forward along the flank to the knee, the shin back to the heel, the foot long
    R.part(blob(V(0.16 * s, 0.13, -0.11), [0.085, 0.095, 0.13], [12, 9]).rotateY(0), `legU${s}`, skinC);
    R.part(limb(V(0.12 * s, 0.14, -0.16), V(0.23 * s, 0.1, -0.02), 0.075, 0.05, 9), `legU${s}`, skinC);
    R.part(blob(V(0.23 * s, 0.1, -0.02), [0.05, 0.05, 0.05], [8, 6]), `legL${s}`, skinC);
    R.part(limb(V(0.23 * s, 0.1, -0.02), V(0.17 * s, 0.045, -0.2), 0.046, 0.03, 8), `legL${s}`, skinC);
    R.part(blob(V(0.17 * s, 0.03, -0.18), [0.035, 0.022, 0.045], [8, 5]), `foot${s}`, skinC);
    // (the toes forward and out from the heel, webbed between)
    fingers(V(0.18 * s, 0.014, -0.15), `foot${s}`, s, 4, G ? 0.13 : 0.12, 0.012, 0.55);
    R.part(blob(V(0.22 * s, 0.008, -0.08), [0.05, 0.004, 0.05], [8, 3]).rotateY(0), `foot${s}`, mixC(skin, blot, 0.4));
  }
  const root3 = R.mesh(eyeC.getStyle(), G ? 0.8 : 0.6);   // (T1: at the rat's coal-bright they burned out white; a toad's eye is gold, lit)
  // the tongue out (k 0 → 1), its root turned against the jaw's drop so it flies straight. (Every frame keys it, in or
  // out: clip() keys only what a frame names, and a frame without it left a hole in the track that hung three's mixer)
  const tongue = (k, jaw = 0) => (k <= 0.001 ? { s: { tongue1: V(0.3, 0.3, 0.02) }, q: { tongue1: qe(0, 0, 0) } } : { s: { tongue1: V(0.55 + 0.45 * k, 0.55 + 0.45 * k, Math.max(0.02, k)) }, q: { tongue1: qe(-jaw, 0, 0) } });
  const merge = (a, b) => ({ q: { ...(a.q || {}), ...(b.q || {}) }, p: { ...(a.p || {}), ...(b.p || {}) }, s: { ...(a.s || {}), ...(b.s || {}) } });
  const sac = (k) => ({ s: { throat: V(1 + 0.25 * k, 1 + 0.32 * k, 1 + 0.28 * k) } });
  // a hop: the hind legs thrown back and straight, the forelegs reaching, the body up and pitched
  const hop = (t, A = 1) => {
    const push = bell(0.0, 0.18, 0.45, t), air = bell(0.12, 0.35, 0.6, t), land = bell(0.5, 0.62, 0.85, t), q = {};
    for (const s of [1, -1]) {
      q[`legU${s}`] = qe(0.35 * push * A, s * 0.95 * push * A, 0); q[`legL${s}`] = qe(-0.25 * push * A, s * 1.15 * push * A, 0); q[`foot${s}`] = qe(0.8 * push * A, 0, 0);
      q[`armU${s}`] = qe(-0.85 * air * A + 0.25 * land * A, 0, 0); q[`armL${s}`] = qe(0.45 * air * A, 0, 0);
    }
    // (T2: a hop the camera can see: half again higher, pitched further, the forelegs flung forward and the hind legs thrown back)
    return { q: { ...q, root: qe(-0.32 * air * A + 0.1 * land * A, 0, 0), head: qe(0.14 * air * A, 0, 0) }, p: { root: V(0, (0.11 * air - 0.025 * land) * A, 0.05 * air * A) } };
  };
  const jawOpen = G ? 0.22 : 0.02;   // (the gulper's never quite shuts)
  const clips = [
    // (idle, five seconds: the throat pulsing as it breathes, a slow look round, a shift of a forefoot, and once a loop the
    // tongue out at something and back; the gulper's jaw working on its teeth, the croak swelling the sac)
    clip(R, 'Idle', 5.0, (t) => {
      const br = Math.max(0, S(t * 9)), lk = bell(0.2, 0.3, 0.52, t), turn = S((t - 0.2) / 0.32 * 0.5 + 0.25) * lk, fl = bell(0.62, 0.645, 0.7, t), sh = bell(0.8, 0.84, 0.92, t), cr = bell(0.06, 0.12, 0.18, t);
      const jaw = jawOpen + 0.05 * S(t * 3) * (G ? 1 : 0) + 0.25 * fl;
      return merge(merge(tongue(fl, jaw), sac(0.35 * br + 0.9 * cr)), { q: { head: qe(-0.05 * cr - 0.06 * fl, 0.35 * turn, 0.06 * turn), chest: qe(0, 0.08 * turn, 0), jaw: qe(jaw, 0, 0), armU1: qe(-0.3 * sh, 0, 0.1 * sh), armL1: qe(0.35 * sh, 0, 0) }, p: { root: V(0, 0.003 * br, 0), armU1: V(0, 0.015 * sh, 0) } });
    }),
    clip(R, 'Walk', 0.55, (t) => merge(merge(hop(t), tongue(0)), { q: { jaw: qe(jawOpen, 0, 0) } })),
    // a lunge and a bite (the toad's tongue flicks out ahead of it); the gulper's is the lash: back, the mouth wide, the
    // tongue thrown its whole length, held a beat, hauled back
    clip(R, 'Attack', G ? 0.85 : 0.6, (t) => {
      if (G) { const w = bell(0, 0.25, 0.38, t), k = ease(0.3, 0.42, t) * (1 - ease(0.58, 0.85, t)), j = 0.8 * bell(0.15, 0.32, 0.7, t);
        return merge(tongue(k, jawOpen + j), { q: { root: qe(-0.12 * w + 0.06 * k, 0, 0), head: qe(-0.35 * w + 0.2 * k, 0, 0), jaw: qe(jawOpen + j, 0, 0), armU1: qe(0.15 * w, 0, 0), 'armU-1': qe(0.15 * w, 0, 0) }, p: { root: V(0, 0.01 * w, -0.03 * w + 0.05 * k) } }); }
      const w = bell(0, 0.18, 0.3, t), k = bell(0.22, 0.4, 0.75, t), f = bell(0.2, 0.3, 0.45, t), j = 0.7 * bell(0.15, 0.32, 0.55, t);
      return merge(tongue(f, j), { q: { root: qe(-0.1 * w + 0.12 * k, 0, 0), head: qe(-0.2 * w + 0.15 * k, 0, 0), jaw: qe(j, 0, 0), armU1: qe(-0.4 * k, 0, 0), 'armU-1': qe(-0.4 * k, 0, 0) }, p: { root: V(0, 0.03 * k, 0.12 * k - 0.03 * w) } });
    }),
    clip(R, 'Attack2', 0.6, (t) => { const k = bell(0.15, 0.38, 0.8, t), j = (G ? 0.7 : 0.6) * bell(0.2, 0.36, 0.6, t);   // (a bite from where it sits, a forefoot slapped down)
      return merge(tongue(0), { q: { root: qe(0.14 * k, 0.1 * k, 0), head: qe(0.2 * k, 0, 0), jaw: qe(jawOpen + j, 0, 0), armU1: qe(-0.9 * bell(0.1, 0.3, 0.5, t), 0, 0.2), armL1: qe(0.6 * bell(0.1, 0.3, 0.5, t), 0, 0) }, p: { root: V(0, -0.015 * k, 0.05 * k) } }); }),
    // the heavy: a leap on the party and down on them with its whole weight, the mouth open
    clip(R, 'Heavy', G ? 1.1 : 0.95, (t) => { const c = bell(0, 0.22, 0.34, t), a = bell(0.28, 0.48, 0.72, t), l = bell(0.66, 0.74, 0.95, t), j = 0.7 * bell(0.3, 0.5, 0.8, t);
      return merge(merge(hop(Math.min(1, ease(0.28, 0.72, t) * 0.6), 1.3 * a), tongue(0)), { q: { root: qe(0.12 * c - 0.3 * a + 0.12 * l, 0, 0), jaw: qe(jawOpen + j, 0, 0) }, p: { root: V(0, -0.035 * c + 0.2 * a - 0.03 * l, 0.36 * ease(0.28, 0.74, t)) }, s: { throat: V(1 + 0.15 * l, 1 - 0.2 * l, 1 + 0.15 * l) } }); }),
    clip(R, 'Hit', 0.42, (t) => { const k = bell(0, 0.22, 1, t); return merge(merge(tongue(0), sac(-0.2 * k)), { q: { root: qe(-0.16 * k, 0.12 * k, 0.06 * k), head: qe(-0.25 * k, -0.2 * k, 0), jaw: qe(jawOpen + 0.3 * k, 0, 0) }, p: { root: V(0, 0.025 * k, -0.06 * k) } }); }),
    // death: rolled over onto its back, the legs up and kicking, then still, the belly to the sky
    clip(R, 'Death', 1.3, (t) => { const f = ease(0.05, 0.55, t), k = ease(0.4, 1, t), kick = 0.3 * S(t * 7) * (1 - k) * f, q = {};
      for (const s of [1, -1]) { q[`legU${s}`] = qe(-0.5 * f + kick, s * 0.6 * f, 0); q[`legL${s}`] = qe(0, s * 0.8 * f, 0); q[`armU${s}`] = qe(-0.8 * f - kick, 0, s * 0.3 * f); }
      return merge(tongue(0.25 * f, 0.6 * f), { q: { ...q, root: qe(0, 0, 2.9 * f), head: qe(0.4 * f, 0, 0), jaw: qe(jawOpen + 0.6 * f, 0, 0) }, p: { root: V(0, 0.16 * bell(0.05, 0.3, 0.55, t) + 0.17 * f, 0) } }); }),
    // the croak: the sac swollen out round, the head up (the gulper's a roar, its jaws wide on its teeth)
    clip(R, 'Cast', 1.0, (t) => { const k = bell(0.05, 0.35, 0.9, t), p = Math.max(0, S(t * 4)) * k;
      return merge(merge(tongue(0), sac(1.6 * k + 0.3 * p)), { q: { head: qe(-0.3 * k, 0, 0), root: qe(-0.1 * k, 0, 0), jaw: qe(jawOpen + (G ? 0.8 : 0.15) * k, 0, 0) }, p: { root: V(0, 0.02 * k, 0) } }); }),
  ];
  return { root: root3, clips };
}
const gulper = (o = {}) => toad({ ...o, gulper: true });

// the bosses: the rat and the spider grown into kings and queens (their own colours, their own parts: king(), queen())
const ratking = (o = {}) => rat({ fur: '#3a342e', belly: '#5a5048', furTop: '#544c44', eyes: '#ff3818', seed: 17, ...o, king: true });
const spiderqueen = (o = {}) => spider({ body: '#1e1622', band: '#6a4864', mark: '#e2d8c2', eyes: '#78c038', seed: 37, ...o, queen: true });
// ── the guard-lamp (the Praetory's Barracks Chapel: docs/heights-plan.md §4c; world doc §3.4) ──────────────────────────
// The lamp that stands the Empress's guard up again where they fall: a great lantern of pale iron as tall as a man and a
// half, six-sided, its panes lit the Soulcracks' violet-white (the story's: the light the Praetorians' masks are lit with), banded at its foot, waist and
// eave, a crown of spikes round its eave and the Guard's laurel in gilt round its waist, a pyramid roof and a ring at the top
// with the chain's last links hanging off it (the chain it hung by: Brother Cobb's key let it go). It stands on a three-footed
// pan. It never moves or strikes: it burns (Idle: the flame and the panes breathing, the lantern still), flares when its
// guard soaks a blow (Attack, Heavy), rocks when struck (Hit), and broken it goes over on its side, its glass gone and the
// flame out (Death). Its own bones: root, body (the pivot at its foot), glass (the panes) and flame (inside).
function guardlamp(o = {}) {
  const R = new Rig(o.seed || 71); R.crease = (34 * Math.PI) / 180; R.mottle = 0.06;
  const iron = new THREE.Color(o.iron || '#8a8c88'), ironHi = new THREE.Color('#b4b6b0'), ironLo = new THREE.Color('#3e403e'), gilt = new THREE.Color('#c8a24e'), soot = new THREE.Color('#2a2826');
  const ironC = (p, n) => (n.y > 0.55 ? mixC(iron, ironHi, (n.y - 0.55) * 2) : n.y < -0.4 ? ironLo : iron);
  const pane = new THREE.Color(o.pane || '#b0a0e6'), flame = new THREE.Color('#f6f0ff');   // (the story's: it burns the Soulcracks' violet-white, the light the Cult filled its lanterns from)
  R.bone('root', null, V(0, 0, 0)); R.bone('body', R.by.get('root'), V(0, 0.1, 0)); R.bone('glass', R.by.get('body'), V(0, 0.78, 0)); R.bone('flame', R.by.get('body'), V(0, 0.7, 0));
  const hex = (r, y, h, top = r) => new THREE.CylinderGeometry(top, r, h, 6, 1).rotateY(Math.PI / 6).translate(0, y + h / 2, 0);
  // the pan and its three feet (claws of iron)
  R.part(new THREE.CylinderGeometry(0.46, 0.4, 0.1, 12).translate(0, 0.14, 0), 'body', ironC);
  for (let k = 0; k < 3; k++) { const a = (k / 3) * TAU + 0.5; R.part(limb(V(Math.cos(a) * 0.34, 0.12, Math.sin(a) * 0.34), V(Math.cos(a) * 0.5, 0.0, Math.sin(a) * 0.5), 0.06, 0.045, 6), 'body', ironLo); }
  // the lantern: its base, the six posts at its corners, the bands at foot, waist and eave, the panes between
  R.part(hex(0.4, 0.19, 0.1, 0.38), 'body', ironC);
  for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU; R.part(new THREE.BoxGeometry(0.075, 1.0, 0.075).rotateY(-a).translate(Math.cos(a) * 0.37, 0.79, Math.sin(a) * 0.37), 'body', ironC); }
  for (const [y, r, c] of [[0.3, 0.385, ironLo], [0.78, 0.39, gilt], [1.27, 0.4, ironLo]]) R.part(new THREE.TorusGeometry(r, 0.03, 4, 6).rotateX(Math.PI / 2).rotateY(Math.PI / 6).translate(0, y, 0), 'body', c);
  R.part(hex(0.335, 0.3, 0.97), 'glass', pane, true);   // (the panes: lit, the lamp's light; Death takes them)
  // the Guard's laurel in gilt round the waist band, a leaf a face
  for (let k = 0; k < 12; k++) { const a = (k / 12) * TAU + 0.26; R.part(blob(V(Math.cos(a) * 0.41, 0.82 + (k % 2) * 0.04, Math.sin(a) * 0.41), [0.05, 0.022, 0.03], [5, 4]).rotateY(0), 'body', gilt); }
  // the flame inside, seen through the panes' gold at their tops
  R.part(blob(V(0, 0.82, 0), [0.14, 0.3, 0.14], [8, 6]), 'flame', flame, true);
  // the eave, its crown of spikes, the pyramid roof, the ring and the chain's last links (broken off)
  R.part(hex(0.46, 1.28, 0.07, 0.44), 'body', ironC);
  for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU; R.part(new THREE.ConeGeometry(0.04, 0.24, 5).translate(Math.cos(a) * 0.44, 1.46, Math.sin(a) * 0.44), 'body', ironHi); }
  R.part(new THREE.ConeGeometry(0.42, 0.42, 6).rotateY(Math.PI / 6).translate(0, 1.56, 0), 'body', ironC);
  R.part(new THREE.TorusGeometry(0.1, 0.03, 5, 10).translate(0, 1.84, 0), 'body', ironLo);
  for (let k = 0; k < 3; k++) R.part(new THREE.TorusGeometry(0.07, 0.022, 4, 8).rotateY(k % 2 ? Math.PI / 2 : 0).translate(0.02 * k, 1.98 + k * 0.12, 0), 'body', ironLo);
  R.part(blob(V(0, 1.4, 0), [0.24, 0.05, 0.24], [8, 4]), 'body', soot);   // (soot under the roof's lip, seen past the spikes)
  const idle = (t) => ({ s: { flame: V(1 + 0.08 * S(t * 3), 1 + 0.12 * S(t * 2 + 0.3), 1 + 0.08 * S(t * 3)), glass: V(1, 1, 1) }, q: { body: qe(0.012 * S(t), 0, 0.01 * C(t)) } });
  const flare = (dur) => (t) => { const k = bell(0, 0.3, 1, t); return { s: { flame: V(1 + 0.5 * k, 1 + 0.7 * k, 1 + 0.5 * k), glass: V(1 + 0.04 * k, 1 + 0.04 * k, 1 + 0.04 * k) }, q: { body: qe(0.04 * k * S(t * 4), 0, 0.03 * k * C(t * 4)) } }; };
  const clips = [
    clip(R, 'Idle', 2.4, idle), clip(R, 'Walk', 2.4, idle),
    clip(R, 'Attack', 0.8, flare(0.8)), clip(R, 'Attack2', 0.8, flare(0.8)), clip(R, 'Heavy', 1.1, flare(1.1)), clip(R, 'Cast', 1.1, flare(1.1)),
    clip(R, 'Hit', 0.5, (t) => { const k = bell(0, 0.2, 1, t); return { q: { body: qe(-0.12 * k, 0, 0.06 * k) }, s: { flame: V(1 - 0.3 * k, 1 - 0.3 * k, 1 - 0.3 * k), glass: V(1, 1, 1) } }; }),
    // broken: it rocks, goes over on its side with a bounce, the panes burst (scaled away) and the flame goes out
    clip(R, 'Death', 1.4, (t) => { const f = ease(0.08, 0.6, t), b = bell(0.6, 0.7, 0.85, t), g = 1 - ease(0.0, 0.18, t), fl = 1 - ease(0.05, 0.4, t);
      return { q: { body: qe(0.05 * S(t * 6) * (1 - f), 0, 1.42 * f - 0.08 * b) }, p: { body: V(0.18 * f, -0.02 * f, 0) }, s: { glass: V(Math.max(0.001, g), Math.max(0.001, g), Math.max(0.001, g)), flame: V(Math.max(0.001, fl), Math.max(0.001, fl), Math.max(0.001, fl)) } }; }),
  ];
  return { root: R.mesh('#9c84f0', 1.0), clips };   // (round 1 in the chapel: at 1.5 over a near-white pane and pale iron, the lamp burned out white, a ghost of itself)
}

// ── the vessel (the Ember Throne's Pit: docs/ember-throne-plan.md §4; world doc §2.1, §3.5) ──────────────────────────────
// "The greatest new lamp since the Throne's own pit: pale iron the size of a cart, with room inside for the Ember." Cast at
// Kell's Rest, hauled up the Stair on a dray, set in the pit's mouth: a squat round-bellied crucible of pale iron as wide
// as a cart is long, on four clawed feet, banded at its foot, belly and shoulder, the casting's seam up its side, four
// dray rings on its shoulder; eight rune plates riveted round its belly, their runes lit the soul's violet-white (the Rite's
// light: the faithful who walk in), and between them slots in the iron where the fire shows; a thick lip round its mouth
// and in it the flame: the Ember's orange-gold, a white-hot heart, violet-white tongues among it. It never moves.
// Its bones: root; body (its foot); halfL and halfR (the two halves it breaks into, pivoting at their outer foot), the runes
// (the plates' light, on the body: scaled away when it's dark), the flame and its tongues (inside, at the mouth).
// Its clips: Idle (burning), Walk (the same), Attack and Attack2 (a lane struck: it leans in and the flame stretches out
// toward the lane), Heavy and Cast (flaring), Hit (it rings, the flame ducking), Sitdown (guttering: the verse sung, the
// flame shrinking in flickers and the runes going out), Sit (dark: cold iron, nothing lit), Death (breaking: dark, a split
// up its seam and the two halves falling apart off their feet).
function vessel(o = {}) {
  const R = new Rig(o.seed || 75); R.crease = (36 * Math.PI) / 180; R.mottle = 0.07;
  const iron = new THREE.Color(o.iron || '#8a98b0'), ironHi = new THREE.Color('#b8c4d8'),   /* (final art pass: #7c8086 still read a beige pot under the Stage's warm brazier light and the Pit's: a cold iron, its blue 1.28 its red where it was 1.08, and a step paler; measured, the Pit's belly B/R 0.65 → 0.8) */   /* (round 1 in the Pit: at #a6 warm it read as a white drum; round 2 on the Stage, a clay pot under the fire's light: a cool grey) */ ironLo = new THREE.Color('#3a3e46'), soot = new THREE.Color('#26221e'), seam = new THREE.Color('#6a6660');
  const ironC = (p, n) => (n.y > 0.55 ? mixC(iron, ironHi, (n.y - 0.55) * 2) : n.y < -0.35 ? ironLo : p.y > 1.02 && n.y > 0.1 ? mixC(iron, soot, 0.55) : iron);   // (soot up round its mouth)
  const fire = '#ff8a30', gold = '#ffc860', soul = '#c8b4ff', FIRE = new THREE.Color(fire), GOLD = new THREE.Color(gold), SOUL = new THREE.Color(soul), HEART = new THREE.Color('#fff4dc');
  R.bone('root', null, V(0, 0, 0)); const body = R.bone('body', R.by.get('root'), V(0, 0.1, 0));
  R.bone('halfL', body, V(-0.86, 0.1, 0)); R.bone('halfR', body, V(0.86, 0.1, 0));
  R.bone('runesL', R.by.get('halfL'), V(-0.4, 0.6, 0)); R.bone('runesR', R.by.get('halfR'), V(0.4, 0.6, 0));
  R.bone('rimeL', R.by.get('halfL'), V(-0.3, 0.62, 0)); R.bone('rimeR', R.by.get('halfR'), V(0.3, 0.62, 0));   // (dark, it rimes over: the story's look)
  R.bone('flame', body, V(0, 0.86, 0)); R.bone('tongues', R.by.get('flame'), V(0, 0.9, 0));   // (low in its throat: what's left of a flame scaled away hides there)
  const half = (p) => (p.x < 0 ? 'halfL' : 'halfR'), on = R.skin((p) => [[half(p), 1]]), runeOn = R.skin((p) => [[p.x < 0 ? 'runesL' : 'runesR', 1]]);
  // the belly: one turned body, wide and low, drawn in to its mouth; a foot ring under it
  const prof = [[0.08, 0.5], [0.14, 0.62], [0.26, 0.8], [0.44, 0.9], [0.62, 0.92], [0.8, 0.86], [0.96, 0.74], [1.06, 0.62], [1.12, 0.6]];
  R.part(new THREE.LatheGeometry(prof.map(([y, r]) => new THREE.Vector2(r, y)), 28), on, ironC);
  R.part(new THREE.LatheGeometry([[1.1, 0.5], [0.86, 0.46], [0.7, 0.3]].map(([y, r]) => new THREE.Vector2(r, y)), 28), on, soot);   // (its throat, black inside the lip)
  R.part(new THREE.TorusGeometry(0.62, 0.075, 8, 30).rotateX(Math.PI / 2).translate(0, 1.13, 0), on, ironC);   // the lip
  for (const [y, r] of [[0.15, 0.6], [0.46, 0.905], [0.92, 0.79]]) R.part(new THREE.TorusGeometry(r, 0.035, 5, 30).rotateX(Math.PI / 2).translate(0, y, 0), on, ironLo);
  // the casting's seam, up the front and the back (where it splits)
  for (const z of [1, -1]) R.part(new THREE.BoxGeometry(0.05, 0.86, 0.05).translate(0, 0.56, 0.905 * z), on, seam);
  // the eight rune plates round the belly (pale iron a shade brighter, riveted), each with its runes lit; slots of fire between
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU + TAU / 16, ca = Math.cos(a), sa = Math.sin(a), r = 0.93;
    if (Math.abs(ca) < 0.2) continue;   // (none over the seams: the front and back stay plain where it splits)
    const plate = new THREE.BoxGeometry(0.4, 0.4, 0.04).rotateY(Math.PI / 2 - a).translate(ca * r, 0.58, sa * r);
    R.part(plate, on, ironHi);
    for (const [dx, dy] of [[-0.16, 0.16], [0.16, 0.16], [-0.16, -0.16], [0.16, -0.16]]) R.part(blob(V(ca * (r + 0.02) - sa * dx, 0.58 + dy, sa * (r + 0.02) + ca * dx), [0.018, 0.018, 0.018], [5, 4]), on, ironLo);
    // the runes: a stroke down, two across at a slant, a hook (the old tongue's shapes, nothing to read)
    for (const [x0, y0, x1, y1] of [[0, -0.13, 0, 0.13], [-0.11, 0.08, 0.09, 0.02], [-0.09, -0.05, 0.08, -0.11], [0.06, 0.13, 0.12, 0.05]]) {
      const P = (x, y) => V(ca * (r + 0.026) - sa * x, 0.58 + y, sa * (r + 0.026) + ca * x);
      R.part(limb(P(x0, y0), P(x1, y1), 0.022, 0.022, 4), runeOn, SOUL, soul);
    }
    // the slot beside it: the fire through the iron
    const b = a + TAU / 16, cb = Math.cos(b), sb = Math.sin(b);
    if (Math.abs(cb) > 0.15) R.part(new THREE.BoxGeometry(0.04, 0.26, 0.05).rotateY(Math.PI / 2 - b).translate(cb * 0.905, 0.6, sb * 0.905), runeOn, FIRE, fire);
  }
  // the dray rings on its shoulder, and their lugs
  for (const a of [TAU / 8, (3 * TAU) / 8, (5 * TAU) / 8, (7 * TAU) / 8]) {
    const ca = Math.cos(a), sa = Math.sin(a);
    R.part(new THREE.BoxGeometry(0.1, 0.1, 0.12).rotateY(Math.PI / 2 - a).translate(ca * 0.82, 0.92, sa * 0.82), on, ironLo);
    R.part(new THREE.TorusGeometry(0.11, 0.025, 5, 12).rotateY(Math.PI / 2 - a).translate(ca * 0.9, 0.84, sa * 0.9), on, ironLo);
  }
  // four clawed feet
  for (const a of [TAU / 8, (3 * TAU) / 8, (5 * TAU) / 8, (7 * TAU) / 8]) {
    const ca = Math.cos(a), sa = Math.sin(a);
    R.part(limb(V(ca * 0.55, 0.22, sa * 0.55), V(ca * 0.78, 0.02, sa * 0.78), 0.12, 0.08, 7), on, ironC);
    for (const d of [-0.35, 0, 0.35]) R.part(limb(V(ca * 0.76, 0.05, sa * 0.76), V(Math.cos(a + d) * 0.95, 0.0, Math.sin(a + d) * 0.95), 0.04, 0.02, 5), on, ironLo);
  }
  // the rime it takes dark (the story's: "after the verse dark and rimed"): frost crusted on its lip and its shoulder, on the
  // plates' tops and the dray rings, icicles off the lip; kept inside it (scaled away) until it's out
  const RIME = new THREE.Color('#e2e8f0'), rimeOn = R.skin((p) => [[p.x < 0 ? 'rimeL' : 'rimeR', 1]]);
  for (let k = 0; k < 22; k++) { const a = (k / 22) * TAU, r = 0.62 + (k % 3) * 0.02; R.part(blob(V(Math.cos(a) * r, 1.17, Math.sin(a) * r), [0.08 + (k % 4) * 0.015, 0.04, 0.07], [6, 4]), rimeOn, RIME); }
  for (let k = 0; k < 18; k++) { const a = (k / 18) * TAU + 0.1, r = 0.82; R.part(blob(V(Math.cos(a) * r, 0.95, Math.sin(a) * r), [0.09, 0.035, 0.08], [6, 4]), rimeOn, RIME); }
  for (let k = 0; k < 14; k++) { const a = (k / 14) * TAU + 0.2, r = 0.66, h = 0.1 + (k % 3) * 0.06; R.part(new THREE.ConeGeometry(0.025, h, 5).rotateX(Math.PI).translate(Math.cos(a) * r, 1.08 - h / 2, Math.sin(a) * r), rimeOn, RIME); }
  for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU + TAU / 16; if (Math.abs(Math.cos(a)) < 0.2) continue; R.part(blob(V(Math.cos(a) * 0.95, 0.79, Math.sin(a) * 0.95), [0.14, 0.03, 0.06], [6, 4]).rotateY(0), rimeOn, RIME); }
  // the flame (round 1: one flat orange blob with violet cones round it read as a crystal in a pot): the Ember's fire in three
  // skins, an outer orange licking up in three tongues, a gold body inside it, a white heart at the mouth; and among them the
  // souls' violet-white, thin flames curling up off the lip (each a cone bent along a curve), shorter than the fire
  R.part(blob(V(0, 1.4, 0), [0.46, 0.46, 0.46], [10, 8]), 'flame', FIRE, fire);
  for (const [x, z, h, lean] of [[0, 0, 0.95, 0], [0.2, 0.08, 0.62, 0.25], [-0.18, -0.1, 0.7, -0.22], [0.04, -0.22, 0.55, 0.1], [-0.08, 0.22, 0.5, -0.12]]) R.part(new THREE.ConeGeometry(0.22, h, 9).translate(0, h / 2, 0).rotateZ(-lean).translate(x, 1.62, z), 'flame', FIRE, fire);
  R.part(blob(V(0, 1.36, 0), [0.32, 0.4, 0.32], [10, 8]), 'flame', GOLD, gold); R.part(new THREE.ConeGeometry(0.2, 0.6, 9).translate(0, 1.98, 0), 'flame', GOLD, gold);
  R.part(blob(V(0, 1.2, 0), [0.3, 0.14, 0.3], [10, 6]), 'flame', HEART, gold);
  for (let k = 0; k < 5; k++) { const a = (k / 5) * TAU + 0.3, r = 0.46, h = 0.36 + (k % 2) * 0.14;
    const pts = [V(Math.cos(a) * r, 1.14, Math.sin(a) * r), V(Math.cos(a) * (r + 0.05), 1.14 + h * 0.5, Math.sin(a) * (r + 0.05)), V(Math.cos(a + 0.4) * (r - 0.06), 1.14 + h, Math.sin(a + 0.4) * (r - 0.06))];
    const { g } = tube(pts, [0.07, 0.045, 0.005], ['tongues'], 6, 10); R.part(g, 'tongues', SOUL, soul); }
  const Z = V(0.001, 0.001, 0.001), I = V(1, 1, 1), sc = (k) => V(Math.max(0.001, k), Math.max(0.001, k), Math.max(0.001, k));
  const burn = (t, k = 1) => ({ flame: V(k * (1 + 0.06 * S(t * 3)), k * (1 + 0.1 * S(t * 2 + 0.3)), k * (1 + 0.06 * C(t * 3))), tongues: V(1 + 0.12 * S(t * 4 + 0.5), 1 + 0.2 * S(t * 3), 1 + 0.12 * C(t * 4)), runesL: I, runesR: I, rimeL: Z, rimeR: Z });
  const idle = (t) => ({ s: burn(t) });
  const strike = (t) => { const k = bell(0, 0.3, 1, t); return { s: { ...burn(t, 1 + 0.25 * k), flame: V(1 - 0.15 * k, 1 + 0.5 * k, 1 + 0.2 * k) }, q: { body: qe(0.08 * k, 0, 0), flame: qe(0.55 * k, 0, 0) } }; };
  const flare = (t) => { const k = bell(0, 0.3, 1, t); return { s: { ...burn(t, 1 + 0.7 * k), tongues: V(1 + 0.3 * k, 1 + 0.6 * k, 1 + 0.3 * k) }, q: { body: qe(0.03 * k * S(t * 5), 0, 0.03 * k * C(t * 5)) } }; };
  const dark = { flame: Z, tongues: Z, runesL: Z, runesR: Z, rimeL: I, rimeR: I };
  const clips = [
    clip(R, 'Idle', 2.4, idle), clip(R, 'Walk', 2.4, idle),
    clip(R, 'Attack', 0.9, strike), clip(R, 'Attack2', 0.9, strike), clip(R, 'Heavy', 1.2, flare), clip(R, 'Cast', 1.2, flare),
    clip(R, 'Hit', 0.5, (t) => { const k = bell(0, 0.2, 1, t); return { q: { body: qe(-0.06 * k, 0, 0.04 * k) }, s: burn(t, 1 - 0.3 * k) }; }),
    // guttering: the flame shrinking in flickers, the tongues first, the runes last
    clip(R, 'Sitdown', 1.8, (t) => { const f = 1 - ease(0, 0.85, t), fl = f * (0.75 + 0.25 * S(t * 7)), r = 1 - ease(0.5, 1, t);
      const ri = ease(0.7, 1, t); return { s: { flame: sc(fl), tongues: sc(f * f), runesL: sc(r), runesR: sc(r), rimeL: sc(ri), rimeR: sc(ri) } }; }),
    clip(R, 'Sit', 2.4, () => ({ s: dark })),
    // breaking: a shudder, then the two halves go over outward off their feet, a bounce, the seam open between them
    clip(R, 'Death', 1.4, (t) => { const sh = (1 - ease(0.1, 0.3, t)) * 0.03 * S(t * 9), f = ease(0.25, 0.75, t), b = bell(0.72, 0.8, 0.95, t);
      return { s: dark, q: { body: qe(sh, 0, 0), halfL: qe(0.05 * f, 0, 0.42 * f - 0.05 * b), halfR: qe(-0.04 * f, 0, -0.46 * f + 0.05 * b) }, p: { halfL: V(-0.2 * f, -0.03 * f, 0), halfR: V(0.2 * f, -0.03 * f, 0) } }; }),
  ];
  return { root: R.mesh(soul, 1.0), clips };
}

// ── the Lampdream's dreads (a PROTOTYPE: docs/dream-region-proposal.md) ─────────────────────────────────────────────────
// What the kept-back sleepers' dream makes of the people who bound them and of the house they were taken from: five
// silhouettes, each read at the game's size by its outline alone and none like another foe's: a lamp post of a woman, a
// bedsheet on many feet, a chalk figure with a neck too long, a door on a heron's legs, a hood two men tall. Each its own
// rig (none walks like a man: a man's clips would make them people) and its own clips, the tell in Cast (the sim plays it
// as the wind-up: battle.js dread) and the blow it warns of in Heavy.
const mergeP = (...xs) => xs.reduce((a, b) => ({ q: { ...a.q, ...(b.q || {}) }, p: { ...a.p, ...(b.p || {}) }, s: { ...a.s, ...(b.s || {}) } }), { q: {}, p: {}, s: {} });
const lathe = (pts, seg, at = V(0, 0, 0), sx = 1, sz = 1) => { const g = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(Math.max(1e-4, r), y)), segs(seg, 8)); g.scale(sx, 1, sz); g.translate(at.x, at.y, at.z); return g; };
// a stop-start motion (the Wickwife's): t's progress snapped into `n` jerks, each a quick move and a hold
const jerk = (t, n) => { const x = t * n, i = Math.floor(x), f = x - i; return (i + ease(0, 0.35, f)) / n; };
// a ragged hem: a lathe's lowest ring torn by a hash of where it is (the same tear on every face it's on)
const tatter = (g, below, amt, s = 1) => { const P = g.attributes.position; for (let i = 0; i < P.count; i++) { const y = P.getY(i); if (y > below) continue; const a = Math.atan2(P.getZ(i), P.getX(i)); P.setY(i, y + amt * (hash3(Math.round(a * 9), 1, 2, s) - 0.2)); } return g; };

// 1. The Wickwife: a woman as tall and thin as a lamp post (1.6 men), in a long dark dress to the grass; for a head, a
// lamp's cage of pale iron, its wick guttering inside, the only warm light on her; her arms down past her knees, each
// hand a pair of wick-trimmer's shears. She moves in jerks, a pose and a stillness. Tell: the flame gutters low (Cast)
// before she lunges and snips (Heavy).
function wickwife(o = {}) {
  const R = new Rig(o.seed || 81); R.crease = (40 * Math.PI) / 180; R.mottle = 0.06;
  const iron = new THREE.Color('#a29e94'), ironLo = new THREE.Color('#4c4a48'), dress = new THREE.Color(o.dress || '#4a4252'), dressHi = new THREE.Color('#6a6274'), skin = new THREE.Color('#b9b0a8'), skinLo = new THREE.Color('#7a706a');
  const dressC = (p, n) => (n.y > 0.5 ? mixC(dress, dressHi, (n.y - 0.5) * 2) : dress), skinC = (p, n) => (n.y < -0.2 ? skinLo : skin), ironC = (p, n) => (n.y > 0.4 ? mixC(iron, new THREE.Color('#d2cec4'), n.y - 0.4) : n.y < -0.3 ? ironLo : iron);
  const blade = new THREE.Color('#c8ccd0'), bladeLo = new THREE.Color('#585c62'), bladeC = (p, n) => (n.y > 0 ? blade : bladeLo);
  R.bone('root', null, V(0, 0.82, 0)); R.bone('spine', R.by.get('root'), V(0, 1.0, 0)); R.bone('chest', R.by.get('spine'), V(0, 1.18, 0));
  R.bone('neck', R.by.get('chest'), V(0, 1.31, 0.01)); R.bone('head', R.by.get('neck'), V(0, 1.38, 0.02)); R.bone('flame', R.by.get('head'), V(0, 1.43, 0.02));
  for (const s of [1, -1]) {
    const u = R.bone(`armU${s}`, R.by.get('chest'), V(0.11 * s, 1.26, 0)), l = R.bone(`armL${s}`, u, V(0.15 * s, 0.94, 0.02)), h = R.bone(`hand${s}`, l, V(0.17 * s, 0.6, 0.05)); R.bone(`snip${s}`, h, V(0.17 * s, 0.56, 0.06));
    const hp = R.bone(`legU${s}`, R.by.get('root'), V(0.06 * s, 0.8, 0)), k = R.bone(`legL${s}`, hp, V(0.065 * s, 0.42, 0.01)); R.bone(`foot${s}`, k, V(0.065 * s, 0.05, 0));
  }
  // the dress: one long bell from a narrow waist to the grass, its hem torn; a bodice to the throat, a high collar
  R.part(tatter(lathe([[0.001, 0.03], [0.2, 0.04], [0.18, 0.3], [0.13, 0.62], [0.085, 0.9], [0.08, 0.99], [0.001, 1.0]], 14), 0.06, 0.05, 3), 'root', dressC);
  R.part(lathe([[0.001, 0.96], [0.085, 0.97], [0.1, 1.12], [0.09, 1.24], [0.05, 1.3], [0.001, 1.31]], 12, V(0, 0, 0), 1, 0.72), 'chest', dressC);
  R.part(lathe([[0.035, 1.27], [0.06, 1.33], [0.05, 1.35]], 10), 'neck', dressC);
  // the cage: a base ring, six bars up to a shoulder ring, a roof and the ring it hung by; the wick inside, its flame
  // (round 1: a third bigger, the head lost at the game's size)
  R.part(new THREE.TorusGeometry(0.1, 0.014, 5, 14).rotateX(Math.PI / 2).translate(0, 1.35, 0.02), 'head', ironC);
  R.part(new THREE.TorusGeometry(0.112, 0.014, 5, 14).rotateX(Math.PI / 2).translate(0, 1.54, 0.02), 'head', ironC);
  for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU + 0.2; R.part(limb(V(Math.cos(a) * 0.1, 1.35, 0.02 + Math.sin(a) * 0.1), V(Math.cos(a) * 0.112, 1.54, 0.02 + Math.sin(a) * 0.112), 0.01, 0.01, 4), 'head', ironC); }
  R.part(new THREE.ConeGeometry(0.145, 0.12, 6).translate(0, 1.6, 0.02), 'head', ironC);
  R.part(new THREE.TorusGeometry(0.032, 0.009, 4, 8).translate(0, 1.685, 0.02), 'head', ironLo);
  R.part(limb(V(0, 1.35, 0.02), V(0, 1.4, 0.02), 0.007, 0.006, 4), 'head', new THREE.Color('#1a1614'));
  R.part(blob(V(0, 1.43, 0.02), [0.034, 0.062, 0.034], [8, 6]), 'flame', new THREE.Color('#ffc46a'), true);   // (round 1: a spark at the game's size)
  // the arms, bare and grey, long to the knee; the shears: a fixed blade along the hand, the other on its pivot
  for (const s of [1, -1]) {
    R.part(limb(V(0.11 * s, 1.26, 0), V(0.15 * s, 0.94, 0.02), 0.024, 0.02, 7), `armU${s}`, dressC);
    R.part(limb(V(0.15 * s, 0.94, 0.02), V(0.17 * s, 0.6, 0.05), 0.019, 0.015, 7), `armL${s}`, skinC);
    R.part(blob(V(0.17 * s, 0.585, 0.055), [0.022, 0.03, 0.018], [6, 5]), `hand${s}`, skinC);
    R.part(new THREE.TorusGeometry(0.022, 0.006, 4, 8).rotateY(Math.PI / 2).translate(0.17 * s, 0.56, 0.035), `hand${s}`, ironLo);   // (the bows the fingers go through)
    R.part(limb(V(0.17 * s, 0.56, 0.06), V(0.17 * s, 0.36, 0.08), 0.013, 0.002, 4).scale(1, 1, 1), `hand${s}`, bladeC);
    R.part(limb(V(0.17 * s, 0.56, 0.06), V(0.17 * s, 0.36, 0.04), 0.013, 0.002, 4), `snip${s}`, bladeC);
    R.part(limb(V(0.06 * s, 0.8, 0), V(0.065 * s, 0.42, 0.01), 0.03, 0.022, 6), `legU${s}`, dressC);
    R.part(limb(V(0.065 * s, 0.42, 0.01), V(0.065 * s, 0.05, 0), 0.02, 0.014, 6), `legL${s}`, skinC);
    R.part(blob(V(0.065 * s, 0.02, 0.05), [0.022, 0.016, 0.07], [6, 4]), `foot${s}`, skinLo);
  }
  const fl = (k, t) => ({ s: { flame: V(k * (1 + 0.1 * S(t * 7)), k * (1 + 0.18 * S(t * 5 + 0.3)), k * (1 + 0.1 * C(t * 6))) } });
  const shut = (s, k) => ({ q: { [`snip${s}`]: qe(0, 0, -0.55 * s * (1 - k)) } });   // (k 1: shut; 0: open)
  const still = (t) => mergeP(fl(1, t), shut(1, 1), shut(-1, 1));
  const clips = [
    clip(R, 'Idle', 3.2, (t) => { const tilt = ease(0.28, 0.3, t) * (1 - ease(0.72, 0.74, t)), tw = ease(0.5, 0.51, t) * (1 - ease(0.6, 0.61, t));
      return mergeP(still(t), shut(1, 1 - tw), { q: { head: qe(0.05, 0, 0.42 * tilt), neck: qe(0, 0.2 * tilt, 0), armU1: qe(-0.06 * tw, 0, 0) } }); }),
    clip(R, 'Walk', 1.4, (t) => { const u = jerk(t, 4), ph = S(u * 2), q = {};
      for (const s of [1, -1]) { q[`legU${s}`] = qe(0.42 * ph * s, 0, 0); q[`legL${s}`] = qe(Math.max(0, 0.5 * ph * s), 0, 0); q[`armU${s}`] = qe(-0.16 * ph * s, 0, 0.05 * s); }
      return mergeP(still(t), { q: { ...q, root: qe(0.06, 0, 0.05 * ph), head: qe(0, 0.3 * S(jerk(t, 2) * 1.5), 0.15 * C(u)) }, p: { root: V(0, 0.01 * Math.abs(ph), 0) } }); }),
    // a snip: one arm thrown forward, the blades shut on the beat
    ...[['Attack', 1], ['Attack2', -1]].map(([n, s]) => clip(R, n, 0.8, (t) => { const k = ease(0.1, 0.4, t) * (1 - ease(0.65, 0.95, t)), c = ease(0.42, 0.5, t);
      return mergeP(still(t), shut(s, c), { q: { [`armU${s}`]: qe(-1.35 * k, 0, 0.1 * s), [`armL${s}`]: qe(-0.3 * k, 0, 0), chest: qe(0.12 * k, 0.15 * s * k, 0) }, p: { root: V(0, 0, 0.06 * k) } }); })),
    // the lunge: both arms out, the shears wide, then shut across whoever's there (a cone in front of her)
    clip(R, 'Heavy', 1.1, (t) => { const k = ease(0.05, 0.4, t) * (1 - ease(0.75, 1, t)), c = ease(0.5, 0.56, t);
      return mergeP(fl(0.45 + 0.55 * c, t), shut(1, c), shut(-1, c), { q: { armU1: qe(-1.45 * k, 0, 0.5 * k * (1 - c)), 'armU-1': qe(-1.45 * k, 0, -0.5 * k * (1 - c)), root: qe(0.32 * k, 0, 0), head: qe(-0.2 * k, 0, 0) }, p: { root: V(0, -0.05 * k, 0.32 * k) } }); }),
    clip(R, 'Hit', 0.45, (t) => { const k = bell(0, 0.2, 1, t); return mergeP(fl(1 - 0.5 * k, t), shut(1, 1), shut(-1, 1), { q: { root: qe(-0.15 * k, 0, 0.1 * k), head: qe(-0.4 * k, 0, 0.3 * k) } }); }),
    // death: stiff as the post she was, she goes over backwards in one piece, the flame out
    clip(R, 'Death', 1.3, (t) => { const f = ease(0.15, 0.7, t), b = bell(0.68, 0.75, 0.9, t); return mergeP(fl(Math.max(0.001, 1 - ease(0, 0.3, t)), t), shut(1, 0), shut(-1, 0), { q: { root: qe(-1.5 * f + 0.06 * b, 0, 0) }, p: { root: V(0, -0.72 * f, -0.1 * f) } }); }),
    // the tell: the flame gutters low, the cage tips back, the shears open out at her sides
    clip(R, 'Cast', 1.2, (t) => { const k = ease(0, 0.35, t), g = 1 - 0.72 * k + 0.12 * k * S(t * 9);
      return mergeP(fl(Math.max(0.05, g), t), shut(1, 1 - k), shut(-1, 1 - k), { q: { head: qe(-0.35 * k, 0, 0.12 * k), armU1: qe(-0.25 * k, 0, 0.45 * k), 'armU-1': qe(-0.25 * k, 0, -0.45 * k), armL1: qe(-0.4 * k, 0, 0), 'armL-1': qe(-0.4 * k, 0, 0) } }); }),
  ];
  return { root: R.mesh('#ffc46a', 1.4), clips };
}

// 2. The Sheeted: three or four sleepers under one grey bedsheet, wide and low, their heads pushing up under it, a face
// pressed into the cloth here and there; under the hem a crowd of bare feet, out of step. Tell: the sheet billows (Cast),
// then the whole of it rolls down a lane (Heavy).
function sheeted(o = {}) {
  const R = new Rig(o.seed || 83); R.mottle = 0.05;
  const sheet = new THREE.Color(o.sheet || '#8e8a84'), sheetLo = new THREE.Color('#5a5652'), sheetHi = new THREE.Color('#b4b0a8'), sheetShadow = new THREE.Color('#1c1818'), foot = new THREE.Color('#c8aa96'), footLo = new THREE.Color('#8a6e60');
  const fold = (p, n) => { const a = Math.atan2(p.z, p.x), f = 0.5 + 0.5 * Math.sin(a * 11 + p.y * 9); const base = n.y > 0.55 ? mixC(sheet, sheetHi, (n.y - 0.55) * 1.6) : n.y < -0.2 ? sheetLo : sheet; return mixC(base, sheetLo, 0.22 * f * (1 - Math.max(0, n.y))); };
  R.bone('root', null, V(0, 0.35, 0)); R.bone('body', R.by.get('root'), V(0, 0.4, 0));
  const HEADS = [[-0.3, 0.68, 0.06, 0.13], [0.05, 0.74, 0.14, 0.14], [0.36, 0.64, -0.02, 0.12], [-0.06, 0.66, -0.2, 0.12]];
  HEADS.forEach(([x, y, z], i) => R.bone(`h${i}`, R.by.get('body'), V(x, y, z)));
  const FEET = [[-0.6, 0.18], [-0.42, 0.36], [-0.2, 0.46], [0.02, 0.48], [0.24, 0.45], [0.45, 0.34], [0.63, 0.14], [-0.3, -0.44], [0.32, -0.44]];
  FEET.forEach(([x, z], i) => R.bone(`f${i}`, R.by.get('root'), V(x, 0.03, z)));
  // the sheet: a low wide dome down to a hem at the ankles, torn; the heads under it pushing it up, and three of them
  // pressed face-first into the cloth (a brow, a nose, the hollow of an open mouth: the cloth's own shape, darker in
  // its hollows); each head's cloth on its own bone, so the heads shift under it
  const g = new THREE.LatheGeometry([[1.03, 0.09], [1.0, 0.2], [0.93, 0.33], [0.8, 0.45], [0.6, 0.54], [0.35, 0.6], [0.001, 0.62]].map(([r, y]) => new THREE.Vector2(r, y)), 56); g.scale(0.62, 1, 0.46);
  const face = (x, y, z) => { let hol = 0, out = 0;
    for (const i of [0, 1, 2]) { const [hx, hy, hz] = HEADS[i]; if (z < hz) continue; const fy = hy - 0.02, dx = x - hx, gs = (u, v, r) => Math.exp(-(u * u + v * v) / (r * r));
      out += 0.065 * gs(dx, y - fy - 0.01, 0.04) + 0.04 * gs(dx * 0.4, y - fy - 0.065, 0.045) + 0.03 * gs(dx * 0.5, y - fy + 0.1, 0.045);   // (a nose, a brow, a chin: round 3, twice the relief, to read at 56 px)
      hol += gs(Math.abs(dx) - 0.055, y - fy - 0.035, 0.026) + gs(dx * 0.8, y - fy + 0.055, 0.034) * (i === 2 ? 0.5 : 1.2); }   // (the eyes' hollows, the mouth's)
    return { out, hol: Math.min(1, hol) }; };
  { const P = g.attributes.position; for (let i = 0; i < P.count; i++) { let x = P.getX(i), y = P.getY(i), z = P.getZ(i);
      for (const [hx, hy, hz, hr] of HEADS) { const d = Math.hypot(x - hx, (y - hy) * 1.2, z - hz); if (d < hr * 2.4) { const k = (1 - d / (hr * 2.4)) ** 2; y += k * 0.3; x += (x - hx) * k * 0.2; z += (z - hz) * k * 0.2; } }
      const f = face(x, y, z); z += f.out - 0.05 * f.hol;
      if (y < 0.12) { const a = Math.atan2(z, x); y += 0.05 * (hash3(Math.round(a * 8), 2, 3, 5) - 0.3); }   // (the hem, torn)
      P.setXYZ(i, x, y, z); } g.computeVertexNormals(); }
  const headOf = R.skin((q) => { let best = -1, bd = 1e9; HEADS.forEach(([hx, hy, hz, hr], i) => { const d = Math.hypot(q.x - hx, q.y - hy, q.z - hz) / hr; if (d < bd) { bd = d; best = i; } });
    const w = Math.max(0, Math.min(1, 1.8 - bd * 0.8)); return w > 0.02 && best >= 0 ? [[`h${best}`, w], ['body', 1 - w]] : [['body', 1]]; });
  R.part(g, headOf, (q, n) => mixC(fold(q, n), sheetShadow, Math.min(1, 1.1 * face(q.x, q.y, q.z).hol)));   // (the hollows near black: an open mouth's shadow, the eyes')
  // the feet: bare, pale, too many, toes forward
  FEET.forEach(([x, z], i) => { const back = z < 0, dir = back ? -1 : 1;
    R.part(blob(V(x, 0.035, z + 0.03 * dir), [0.045, 0.03, 0.085], [7, 5]), `f${i}`, (p, n) => (n.y < 0 ? footLo : foot));
    for (let k = 0; k < 4; k++) R.part(blob(V(x - 0.024 + k * 0.016, 0.02, z + 0.1 * dir), [0.009, 0.009, 0.014], [4, 3]), `f${i}`, footLo);
    R.part(limb(V(x, 0.04, z), V(x, 0.1, z - 0.02 * dir), 0.024, 0.026, 5), `f${i}`, foot); });
  const feet = (t, A = 1) => { const q = {}, p = {}; FEET.forEach((_, i) => { const ph = (i * 0.37) % 1, l = Math.max(0, S(t + ph)) * A; p[`f${i}`] = V(0, 0.05 * l, 0.03 * l); q[`f${i}`] = qe(-0.4 * l, 0, 0); }); return { q, p }; };
  const heads = (t, A = 1) => { const q = {}, p = {}; HEADS.forEach((_, i) => { const ph = i * 0.29; p[`h${i}`] = V(0.015 * S(t + ph) * A, 0.02 * C(t * 1.3 + ph) * A, 0); q[`h${i}`] = qe(0.12 * S(t * 0.7 + ph) * A, 0.3 * S(t * 0.5 + ph) * A, 0); }); return { q, p }; };
  const billow = (k) => ({ s: { body: V(1 + 0.18 * k, 1 + 0.32 * k, 1 + 0.2 * k) } });
  const clips = [
    clip(R, 'Idle', 4.0, (t) => mergeP(feet(t * 2, 0.4), heads(t * 2), billow(0.04 * S(t * 2)))),
    clip(R, 'Walk', 1.0, (t) => mergeP(feet(t * 2), heads(t, 0.7), { q: { body: qe(0, 0, 0.05 * S(t * 2)) }, p: { body: V(0, 0.01 * Math.abs(S(t * 2)), 0) } })),
    ...['Attack', 'Attack2'].map((n, j) => clip(R, n, 0.8, (t) => { const k = bell(0.1, 0.4, 0.9, t); return mergeP(feet(t * 2), heads(t), { q: { body: qe(0.12 * k, (j ? -0.25 : 0.25) * k, 0) }, p: { body: V(0, -0.02 * k, 0.18 * k) } }); })),
    // the rush: the whole knot surges forward along its lane, low and long, the sheet stretched out ahead over the feet
    clip(R, 'Heavy', 1.2, (t) => { const r = bell(0.1, 0.5, 1, t); return mergeP(feet(t * 4, 1.2), heads(t * 3, 1.5), { s: { body: V(1 - 0.06 * r, 1 - 0.15 * r, 1 + 0.35 * r) }, p: { root: V(0, -0.01 * r, 0.6 * r) } }); }),   // (round 1: pitched and stretched, the hem showed the hollow under it)
    clip(R, 'Hit', 0.45, (t) => { const k = bell(0, 0.2, 1, t); return mergeP(feet(t, 0.3), heads(t * 4, 1 + k), { q: { body: qe(-0.2 * k, 0, 0.1 * k) }, s: { body: V(1 + 0.05 * k, 1 - 0.1 * k, 1) } }); }),
    // death: the sheet goes down flat on the grass, nothing under it
    clip(R, 'Death', 1.4, (t) => { const f = ease(0.1, 0.8, t), q = {}; HEADS.forEach((_, i) => { q[`h${i}`] = V(1, Math.max(0.05, 1 - f), 1); }); FEET.forEach((_, i) => { q[`f${i}`] = V(Math.max(0.01, 1 - f * 1.2), Math.max(0.01, 1 - f * 1.2), Math.max(0.01, 1 - f * 1.2)); });
      return { s: { ...q, body: V(1 + 0.25 * f, Math.max(0.12, 1 - 0.88 * f), 1 + 0.2 * f) }, p: { body: V(0, -0.33 * f, 0) } }; }),
    // the tell: the sheet billows up and out as if a wind had got under it (there is no wind)
    clip(R, 'Cast', 1.2, (t) => { const k = ease(0, 0.4, t) * (0.9 + 0.1 * S(t * 3)); return mergeP(feet(t * 3, 0.6), heads(t * 3, 1.4), billow(k), { p: { body: V(0, 0.08 * k, 0) } }); }),
  ];
  return { root: R.mesh('#ffffff', 0), clips };
}

// 3. The Hush: chalk-white, bald, faceless but for a smooth dent where a mouth should be; one long finger held to it; the
// neck a head too long and the head tilted on it. It doesn't walk so much as arrive (the sim's blink). Tell: the finger
// pressed to the dent and a grey ring of quiet going out (Cast); its touch takes the voice, the skills (Heavy).
function hush(o = {}) {
  const R = new Rig(o.seed || 85); R.mottle = 0.04;
  const chalk = new THREE.Color(o.chalk || '#e4e0da'), chalkLo = new THREE.Color('#a8a29c'), dent = new THREE.Color('#8c8680');
  const chalkC = (p, n) => (n.y < -0.25 ? mixC(chalk, chalkLo, -n.y) : chalk);
  R.bone('root', null, V(0, 0.55, 0)); R.bone('spine', R.by.get('root'), V(0, 0.7, 0)); R.bone('chest', R.by.get('spine'), V(0, 0.84, 0));
  R.bone('neck', R.by.get('chest'), V(0, 0.92, 0.0)); R.bone('head', R.by.get('neck'), V(0.03, 1.2, 0.01));
  for (const s of [1, -1]) {
    const u = R.bone(`armU${s}`, R.by.get('chest'), V(0.12 * s, 0.9, 0)), l = R.bone(`armL${s}`, u, V(0.15 * s, 0.68, 0.01)), h = R.bone(`hand${s}`, l, V(0.16 * s, 0.47, 0.03)); R.bone(`finger${s}`, h, V(0.16 * s, 0.43, 0.04));
    const hp = R.bone(`legU${s}`, R.by.get('root'), V(0.07 * s, 0.54, 0)), k = R.bone(`legL${s}`, hp, V(0.075 * s, 0.28, 0.01)); R.bone(`foot${s}`, k, V(0.075 * s, 0.04, 0));
  }
  // thin, the chest narrow, the shoulders sloped; the neck a long stalk; the head an egg, no ears, no eyes, the dent
  R.part(lathe([[0.001, 0.48], [0.075, 0.5], [0.085, 0.6], [0.07, 0.72], [0.09, 0.84], [0.1, 0.9], [0.05, 0.94], [0.001, 0.95]], 12, V(0, 0, 0), 1, 0.7), 'spine', chalkC);
  R.part(limb(V(0, 0.92, 0), V(0.03, 1.17, 0.01), 0.028, 0.024, 8), 'neck', chalkC);
  R.part(blob(V(0.03, 1.25, 0.01), [0.068, 0.092, 0.078], [12, 10]), 'head', chalkC);
  R.part(blob(V(0.03, 1.215, 0.079), [0.024, 0.012, 0.008], [8, 5]), 'head', dent);
  for (const s of [1, -1]) {
    R.part(limb(V(0.12 * s, 0.9, 0), V(0.15 * s, 0.68, 0.01), 0.022, 0.017, 7), `armU${s}`, chalkC);
    R.part(limb(V(0.15 * s, 0.68, 0.01), V(0.16 * s, 0.47, 0.03), 0.017, 0.013, 7), `armL${s}`, chalkC);
    R.part(blob(V(0.16 * s, 0.45, 0.035), [0.018, 0.028, 0.012], [6, 5]), `hand${s}`, chalkC);
    R.part(limb(V(0.16 * s, 0.43, 0.04), V(0.16 * s, s > 0 ? 0.27 : 0.36, 0.045), 0.006, 0.004, 5), `finger${s}`, chalkC);   // (the right's long, a finger and a half)
    R.part(limb(V(0.07 * s, 0.54, 0), V(0.075 * s, 0.28, 0.01), 0.03, 0.022, 7), `legU${s}`, chalkC);
    R.part(limb(V(0.075 * s, 0.28, 0.01), V(0.075 * s, 0.04, 0), 0.021, 0.015, 7), `legL${s}`, chalkC);
    R.part(blob(V(0.075 * s, 0.02, 0.035), [0.022, 0.016, 0.055], [6, 4]), `foot${s}`, chalkC);
  }
  // the hush: the right hand up, the long finger laid on the dent (a pose: elbow out, forearm up, wrist bent)
  const shh = (k) => ({ q: { armU1: qe(-0.55 * k, 0, 0.75 * k), armL1: qe(-2.0 * k, 0.4 * k, -0.6 * k), hand1: qe(-0.3 * k, 0, 0.5 * k), finger1: qe(-0.6 * k, 0, 0) } });
  const tilt = (k) => ({ q: { neck: qe(0.05, 0, -0.38 * k), head: qe(0, 0.2 * k, -0.28 * k) } });
  const clips = [
    clip(R, 'Idle', 4.0, (t) => mergeP(shh(1), tilt(0.75 + 0.25 * S(t * 0.5)), { q: { chest: qe(0.01 * S(t * 2), 0, 0) } })),
    // the walk: a glide, the feet hardly leaving the grass, the head held level, the finger held up
    clip(R, 'Walk', 1.2, (t) => { const ph = S(t), q = {}; for (const s of [1, -1]) { q[`legU${s}`] = qe(0.22 * ph * s, 0, 0); q[`legL${s}`] = qe(Math.max(0, 0.18 * ph * s), 0, 0); }
      return mergeP(shh(1), tilt(0.9), { q: { ...q, 'armU-1': qe(-0.05 * ph, 0, 0) } }); }),
    // the touch: the left hand's finger out to a face, quick
    ...['Attack', 'Attack2'].map((n, j) => clip(R, n, 0.7, (t) => { const k = ease(0.1, 0.35, t) * (1 - ease(0.6, 0.95, t));
      return mergeP(shh(1 - 0.3 * j * k), tilt(0.8 - 0.4 * k), { q: { 'armU-1': qe(-1.4 * k, 0, -0.1 * k), 'armL-1': qe(-0.1 * k, 0, 0), 'finger-1': qe(0.2 * k, 0, 0), chest: qe(0.25 * k, -0.2 * k, 0) }, p: { root: V(0, 0, 0.12 * k) } }); })),
    // the heavy: it bends to you and lays the long finger on your mouth (the silence lands)
    clip(R, 'Heavy', 1.0, (t) => { const k = ease(0.05, 0.45, t) * (1 - ease(0.8, 1, t));
      return mergeP(tilt(1 - k), { q: { armU1: qe(-1.5 * k, 0, 0.2), armL1: qe(-0.3 * k, 0, 0), finger1: qe(-0.2 * k, 0, 0), chest: qe(0.45 * k, 0, 0), neck: qe(0.4 * k, 0, 0) }, p: { root: V(0, -0.04 * k, 0.2 * k) } }); }),
    clip(R, 'Hit', 0.45, (t) => { const k = bell(0, 0.2, 1, t); return mergeP(shh(1 - 0.5 * k), { q: { neck: qe(-0.3 * k, 0, 0.5 * k), chest: qe(-0.2 * k, 0, 0) } }); }),
    // death: it folds at the knees, then the long neck lays the head down last
    clip(R, 'Death', 1.6, (t) => { const f = ease(0.05, 0.5, t), h = ease(0.45, 0.95, t);
      return mergeP(shh(1 - f), { q: { legU1: qe(-1.3 * f, 0, 0), 'legU-1': qe(-1.3 * f, 0, 0), legL1: qe(2.2 * f, 0, 0), 'legL-1': qe(2.2 * f, 0, 0), root: qe(0.4 * f + 0.9 * h, 0, 0), neck: qe(0.6 * h, 0, -0.4) }, p: { root: V(0, -0.3 * f - 0.18 * h, 0.1 * h) } }); }),
    // the tell: the finger pressed hard to the dent, the head comes upright and still, up on its toes
    clip(R, 'Cast', 1.2, (t) => { const k = ease(0, 0.3, t); return mergeP(shh(1), tilt(0.75 * (1 - k)), { q: { hand1: qe(-0.5 * k, 0, 0.6), 'armU-1': qe(0, 0, -0.5 * k), foot1: qe(0.5 * k, 0, 0), 'foot-1': qe(0.5 * k, 0, 0) }, p: { root: V(0, 0.04 * k, 0) } }); }),
  ];
  return { root: R.mesh('#ffffff', 0), clips };
}

// 4. The Open Door: a cottage door in its frame, stalking on a heron's long legs, knees bent backward; ajar on a black
// inside with two pinpricks of eyes far back in it. It knocks. Tell: it swings wide open and holds (Cast: the pull), then
// slams (Heavy: the stun).
function opendoor(o = {}) {
  const R = new Rig(o.seed || 87); R.crease = (30 * Math.PI) / 180; R.mottle = 0.08;
  const paint = new THREE.Color(o.paint || '#5a6656'), paintHi = new THREE.Color('#7e8a78'), frame = new THREE.Color('#4a3a2e'), frameHi = new THREE.Color('#6e5a48'), iron = new THREE.Color('#2a2828'), leg = new THREE.Color('#8a7e70'), legLo = new THREE.Color('#4a4038');
  const paintC = (p, n) => (n.z > 0.5 || n.z < -0.5 ? (Math.abs(p.x + 0.0) % 0.12 < 0.008 ? frame : paint) : paintHi), frameC = (p, n) => (n.y > 0.5 ? frameHi : frame), legC = (p, n) => (n.y < -0.2 ? legLo : leg);
  const B = 0.95, H = 1.05, Wd = 0.56;   // (the frame's foot over the grass, its height and width)
  R.bone('root', null, V(0, B, 0)); R.bone('body', R.by.get('root'), V(0, B + 0.1, 0)); R.bone('leaf', R.by.get('body'), V(-Wd / 2 + 0.03, B + H / 2, 0.04).applyAxisAngle(V(0, 1, 0), 0.5));   // (round 3: the door turned YAW, below)
  for (const s of [1, -1]) { const hp = R.bone(`legU${s}`, R.by.get('root'), V(0.17 * s, B, 0)), k = R.bone(`legL${s}`, hp, V(0.2 * s, 0.62, 0.2)); R.bone(`foot${s}`, k, V(0.21 * s, 0.05, -0.04)); }
  // the frame: two posts, a head and a sill, a lintel's drip-mould; the black inside it, deep; the eyes far back
  // (round 3: side on, a frame 0.16 deep was a stick: a deep oak frame, a porch hood over it, a step under it; and the door
  // turned a third of the way to its right, YAW, so its face shows from the side as well as the front)
  const YAW = 0.5, turn = (g) => g.rotateY(YAW);
  for (const s of [1, -1]) R.part(turn(new THREE.BoxGeometry(0.11, H + 0.06, 0.36).translate(s * (Wd / 2 + 0.05), B + H / 2, -0.06)), 'body', frameC);
  R.part(turn(new THREE.BoxGeometry(Wd + 0.36, 0.05, 0.42).translate(0, B + H + 0.2, 0.08).rotateX(0.18)), 'body', frameC);
  for (const s of [1, -1]) R.part(turn(new THREE.BoxGeometry(0.04, 0.2, 0.04).translate(s * (Wd / 2 + 0.12), B + H + 0.1, 0.24)), 'body', frameC);
  R.part(turn(new THREE.BoxGeometry(Wd + 0.24, 0.08, 0.36).translate(0, B + H + 0.04, -0.06)), 'body', frameC);
  R.part(turn(new THREE.BoxGeometry(Wd + 0.3, 0.04, 0.4).translate(0, B + H + 0.1, -0.04)), 'body', frameC);
  R.part(turn(new THREE.BoxGeometry(Wd + 0.2, 0.06, 0.4).translate(0, B - 0.02, 0.02)), 'body', frameC);
  R.part(turn(new THREE.BoxGeometry(Wd, H, 0.3).translate(0, B + H / 2, -0.12)), 'body', new THREE.Color('#040306'));
  for (const s of [1, -1]) R.part(turn(blob(V(0.075 * s, B + H * 0.62, 0.035), [0.016, 0.012, 0.004], [6, 4])), 'body', new THREE.Color('#f2e6c0'), true);
  // the leaf: planks, a ledge and brace, a black iron ring knocker and its latch, on its hinge (the left post); built
  // round the hinge's place (hx, hy), its middle half a leaf out from it
  const hx = -Wd / 2 + 0.03, hy = B + H / 2, lx = hx + Wd / 2 - 0.05;
  R.part(turn(new THREE.BoxGeometry(Wd - 0.04, H - 0.04, 0.045).translate(lx, hy, 0.04)), 'leaf', paintC, false);
  for (const y of [-0.34, 0.0, 0.34]) R.part(turn(new THREE.BoxGeometry(Wd - 0.08, 0.06, 0.02).translate(lx, hy + y, 0.008)), 'leaf', paint);
  R.part(turn(new THREE.TorusGeometry(0.045, 0.009, 5, 12).translate(hx + Wd - 0.18, hy + 0.04, 0.074)), 'leaf', iron);
  R.part(turn(new THREE.BoxGeometry(0.05, 0.03, 0.02).translate(hx + Wd - 0.12, hy - 0.04, 0.07)), 'leaf', iron);
  for (const y of [-0.38, 0.38]) R.part(turn(new THREE.BoxGeometry(0.22, 0.03, 0.012).translate(hx + 0.09, hy + y, 0.068)), 'leaf', iron);
  // the heron's legs: a short thigh out and down, the knee bent backward, a long shin, three long toes and a back one
  for (const s of [1, -1]) {
    R.part(limb(V(0.17 * s, B, 0), V(0.2 * s, 0.62, 0.2), 0.035, 0.022, 6), `legU${s}`, legC);
    R.part(blob(V(0.2 * s, 0.62, 0.2), [0.03, 0.03, 0.03], [6, 5]), `legL${s}`, legC);
    R.part(limb(V(0.2 * s, 0.62, 0.2), V(0.21 * s, 0.05, -0.04), 0.02, 0.013, 6), `legL${s}`, legC);
    for (const a of [-0.45, 0, 0.45, Math.PI]) R.part(limb(V(0.21 * s, 0.03, -0.04), V(0.21 * s + Math.sin(a) * (a === Math.PI ? 0.08 : 0.17), 0.008, -0.04 + Math.cos(a) * (a === Math.PI ? 0.08 : 0.17)), 0.011, 0.004, 4), `foot${s}`, legLo);
  }
  const ajar = (a) => ({ q: { leaf: qe(0, -a, 0) } });   // (open: the leaf turned out toward you about its hinge)
  const stalk = (t, A = 1) => { const q = {}, p = {}; for (const s of [1, -1]) { const ph = Math.max(0, S(t + (s > 0 ? 0 : 0.5))); q[`legU${s}`] = qe(-0.55 * ph * A, 0, 0); q[`legL${s}`] = qe(0.9 * ph * A, 0, 0); q[`foot${s}`] = qe(-0.4 * ph * A, 0, 0); } return { q, p }; };
  const clips = [
    clip(R, 'Idle', 3.6, (t) => mergeP(ajar(0.18 + 0.1 * bell(0.4, 0.55, 0.75, t)), { q: { body: qe(0.03 * S(t), 0, 0.02 * S(t * 0.5)) }, p: { root: V(0, 0.015 * S(t * 2), 0) } })),
    clip(R, 'Walk', 1.2, (t) => mergeP(stalk(t), ajar(0.15 + 0.1 * S(t * 2)), { q: { body: qe(0.08, 0, 0.04 * S(t)) }, p: { root: V(0, 0.04 * Math.abs(S(t)), 0) } })),
    // the knock: it bangs itself open and shut on you
    clip(R, 'Attack', 0.7, (t) => { const k = bell(0.05, 0.3, 0.55, t); return mergeP(ajar(0.15 + 1.1 * k), { q: { body: qe(0.25 * bell(0.3, 0.5, 0.8, t), 0, 0) }, p: { root: V(0, 0, 0.12 * bell(0.3, 0.5, 0.8, t)) } }); }),
    clip(R, 'Attack2', 0.7, (t) => { const k = bell(0.1, 0.4, 0.8, t); return mergeP(ajar(0.15), { q: { legU1: qe(-1.3 * k, 0, 0), legL1: qe(0.3 * k, 0, 0), body: qe(-0.15 * k, 0, 0) } }); }),
    // the slam: wide open and leaning in, then shut with its whole weight behind it
    clip(R, 'Heavy', 1.0, (t) => { const o2 = ease(0, 0.3, t) * (1 - ease(0.48, 0.56, t)), l = bell(0.4, 0.56, 0.95, t);
      return mergeP(ajar(0.15 + 1.6 * o2), { q: { body: qe(0.45 * l, 0, 0) }, p: { root: V(0, -0.08 * l, 0.25 * l) } }); }),
    clip(R, 'Hit', 0.45, (t) => { const k = bell(0, 0.2, 1, t); return mergeP(ajar(0.15 + 0.4 * k), { q: { body: qe(-0.2 * k, 0, 0.1 * k) } }); }),
    // death: it falls flat on its face, the door shut under it, the legs folding up behind like a dead bird's
    clip(R, 'Death', 1.3, (t) => { const f = ease(0.1, 0.65, t); return mergeP(ajar(0), { q: { root: qe(1.5 * f, 0, 0), legU1: qe(1.2 * f, 0, 0), 'legU-1': qe(1.2 * f, 0, 0), legL1: qe(-1.6 * f, 0, 0), 'legL-1': qe(-1.6 * f, 0, 0) }, p: { root: V(0, -0.78 * f, 0.1 * f) } }); }),
    // the tell: it swings wide open and holds, its dark and its eyes toward you (the pull)
    clip(R, 'Cast', 1.2, (t) => { const k = ease(0, 0.4, t); return mergeP(ajar(0.15 + 1.75 * k), { q: { body: qe(-0.12 * k, 0, 0) }, p: { root: V(0, 0.02 * S(t * 4) * k, 0) } }); }),
  ];
  return { root: R.mesh('#f2e6c0', 1.3), clips };
}

// 5. The Last Word (boss): the binder who spoke the order: a hooded robe two men tall, nothing in the hood's dark but a
// mouth; the order's words fall from it as strokes of ash. Tell: the hood draws in, an inhale (Cast); then it speaks a
// lane of words (Heavy), and what's said rises up as echoes (the sim's adds).
function lastword(o = {}) {
  const R = new Rig(o.seed || 89); R.mottle = 0.07;
  const robe = new THREE.Color(o.robe || '#3c383c'), robeLo = new THREE.Color('#1c1a1e'), robeHi = new THREE.Color('#68626a'), ash = new THREE.Color('#c8c2ba'), lip = new THREE.Color('#b49890'), tooth = new THREE.Color('#d8d0c0'), maw = new THREE.Color('#050306');
  const robeC = (p, n) => { const a = Math.atan2(p.z, p.x), f = 0.5 + 0.5 * Math.sin(a * 9 + p.y * 3); const b = n.y > 0.6 ? mixC(robe, robeHi, (n.y - 0.6) * 2) : n.y < -0.2 ? robeLo : robe; return mixC(b, robeLo, 0.3 * f); };
  R.bone('root', null, V(0, 0.9, 0)); R.bone('chest', R.by.get('root'), V(0, 1.4, 0)); R.bone('hood', R.by.get('chest'), V(0, 1.68, 0.04)); R.bone('jaw', R.by.get('hood'), V(0, 1.72, 0.12));
  for (const s of [1, -1]) { const u = R.bone(`armU${s}`, R.by.get('chest'), V(0.2 * s, 1.55, 0)), l = R.bone(`armL${s}`, u, V(0.27 * s, 1.15, 0.04)); R.bone(`hand${s}`, l, V(0.29 * s, 0.82, 0.08)); }
  const WORDS = [0, 1, 2, 3, 4]; WORDS.forEach((i) => R.bone(`w${i}`, R.by.get('hood'), V(0, 1.7, 0.2)));
  // the robe: a long column to the ground, wide at the hem and trailing, torn; the hood deep and peaked over its dark
  R.part(tatter(lathe([[0.001, 0.0], [0.42, 0.01], [0.38, 0.4], [0.27, 0.95], [0.22, 1.3], [0.24, 1.5], [0.17, 1.62], [0.001, 1.63]], 16, V(0, 0, 0), 1, 0.82), 0.05, 0.07, 4), 'root', robeC);
  const hoodG = lathe([[0.001, 1.52], [0.2, 1.54], [0.22, 1.7], [0.18, 1.86], [0.08, 1.98], [0.001, 2.02]], 14, V(0, 0, -0.01), 1, 1.05);
  { const P = hoodG.attributes.position; for (let i = 0; i < P.count; i++) { const y = P.getY(i); if (y > 1.88) P.setZ(i, P.getZ(i) - (y - 1.88) * 0.9); } hoodG.computeVertexNormals(); }
  R.part(hoodG, 'hood', robeC);
  R.part(blob(V(0, 1.71, 0.16), [0.13, 0.15, 0.05], [10, 8]), 'hood', maw);   // (the hood's opening, black)
  R.part(new THREE.TorusGeometry(0.16, 0.035, 6, 16).scale(0.85, 1.05, 1).translate(0, 1.72, 0.17), 'hood', robeC);   // (its rim)
  // the mouth in the dark: lips, and a row of teeth each jaw, a little too many
  R.part(new THREE.TorusGeometry(0.045, 0.012, 5, 14).scale(1.2, 0.55, 1).translate(0, 1.66, 0.19), 'hood', lip);
  for (let k = -3; k <= 3; k++) R.part(new THREE.BoxGeometry(0.011, 0.014, 0.008).translate(k * 0.012, 1.673, 0.193), 'hood', tooth);
  R.part(new THREE.TorusGeometry(0.045, 0.012, 5, 14, Math.PI).rotateZ(Math.PI).scale(1.2, 0.8, 1).translate(0, 1.66, 0.2), 'jaw', lip);
  for (let k = -3; k <= 3; k++) R.part(new THREE.BoxGeometry(0.011, 0.014, 0.008).translate(k * 0.012, 1.645, 0.195), 'jaw', tooth);
  // the sleeves, long and hanging, hands of grey fingers out of them; the words (strokes of ash), kept at the mouth
  for (const s of [1, -1]) {
    R.part(limb(V(0.2 * s, 1.55, 0), V(0.27 * s, 1.15, 0.04), 0.07, 0.09, 8), `armU${s}`, robeC);
    R.part(tatter(lathe([[0.09, 1.15], [0.13, 0.95], [0.16, 0.78], [0.001, 0.77]], 10, V(0.28 * s, 0, 0.06)), 0.8, 0.05, 6 + s), `armL${s}`, robeC);
    for (let k = 0; k < 4; k++) R.part(limb(V(0.28 * s + (k - 1.5) * 0.02, 0.8, 0.08), V(0.28 * s + (k - 1.5) * 0.03, 0.64, 0.1), 0.009, 0.004, 4), `hand${s}`, new THREE.Color('#8e8680'));
  }
  WORDS.forEach((i) => { for (let k = 0; k < 3; k++) { const a = (k - 1) * 0.5 + i; R.part(new THREE.BoxGeometry(0.06 + 0.03 * (k % 2), 0.014, 0.008).rotateZ(a).translate((k - 1) * 0.05, 1.7 + (k % 2) * 0.02, 0.2), `w${i}`, ash); } });
  const hidden = () => { const s = {}; WORDS.forEach((i) => { s[`w${i}`] = V(0.001, 0.001, 0.001); }); return { s }; };
  const speak = (k, t) => { const p = {}, s = {}; WORDS.forEach((i) => { const u = Math.max(0, Math.min(1, k * 1.4 - i * 0.12)); s[`w${i}`] = u > 0 ? V(1 + u, 1 + u, 1) : V(0.001, 0.001, 0.001); p[`w${i}`] = V((i - 2) * 0.06 * u, -0.3 * u * u + 0.15 * Math.sin(i * 2 + t * 9) * u, 1.6 * u); }); return { p, s }; };
  const clips = [
    clip(R, 'Idle', 4.0, (t) => mergeP(hidden(), { q: { root: qe(0.02 * S(t), 0, 0.02 * C(t)), hood: qe(0.04 * S(t * 2), 0.08 * S(t), 0), armU1: qe(0.05 * S(t), 0, 0), 'armU-1': qe(0.05 * S(t + 0.5), 0, 0) }, s: { chest: V(1 + 0.02 * S(t * 2), 1, 1 + 0.02 * S(t * 2)) } })),
    clip(R, 'Walk', 1.6, (t) => mergeP(hidden(), { q: { root: qe(0.08, 0, 0.03 * S(t)), hood: qe(0.06, 0, 0), armU1: qe(0.25, 0, 0.05), 'armU-1': qe(0.25, 0, -0.05) }, p: { root: V(0, 0.02 * S(t * 2), 0) } })),
    // a sleeve swept across
    ...[['Attack', 1], ['Attack2', -1]].map(([n, s]) => clip(R, n, 0.9, (t) => { const w = bell(0, 0.3, 0.45, t), k = bell(0.3, 0.5, 0.9, t);
      return mergeP(hidden(), { q: { [`armU${s}`]: qe(-1.2 * k + 0.3 * w, 0, (0.8 * w - 0.9 * k) * s), chest: qe(0.1 * k, 0.3 * s * (w - k), 0) } }); })),
    // the speaking: the hood thrust forward, the mouth wide, the words out of it in a stream down its lane
    clip(R, 'Heavy', 1.3, (t) => { const k = ease(0.15, 0.85, t), m = bell(0.1, 0.3, 0.9, t);
      return mergeP(speak(k, t), { q: { hood: qe(0.35 * m, 0, 0), chest: qe(0.25 * m, 0, 0), jaw: qe(0.6 * m, 0, 0), armU1: qe(-0.5 * m, 0, 0.6 * m), 'armU-1': qe(-0.5 * m, 0, -0.6 * m) }, p: { root: V(0, 0, 0.12 * m) } }); }),
    clip(R, 'Hit', 0.5, (t) => { const k = bell(0, 0.2, 1, t); return mergeP(hidden(), { q: { hood: qe(-0.3 * k, 0.2 * k, 0), chest: qe(-0.12 * k, 0, 0) } }); }),
    // death: nobody in it, the robe sinks to a heap and the hood falls on top
    clip(R, 'Death', 1.8, (t) => { const f = ease(0.1, 0.8, t); return mergeP(hidden(), { s: { root: V(1 + 0.3 * f, Math.max(0.15, 1 - 0.85 * f), 1 + 0.3 * f) }, q: { hood: qe(1.2 * f, 0, 0.3 * f) }, p: { root: V(0, -0.1 * f, 0) } }); }),
    // the tell: the hood draws in and back, the robe rises, a breath taken
    clip(R, 'Cast', 1.3, (t) => { const k = ease(0, 0.6, t); return mergeP(hidden(), { q: { hood: qe(-0.3 * k, 0, 0), jaw: qe(-0.05 * k, 0, 0) }, s: { hood: V(1 - 0.22 * k, 1 + 0.1 * k, 1 - 0.1 * k), chest: V(1 + 0.12 * k, 1 + 0.06 * k, 1 + 0.12 * k) }, p: { root: V(0, 0.08 * k, -0.06 * k) } }); }),
  ];
  return { root: R.mesh('#ffffff', 0), clips };
}

const KINDS = { rat, spider, beetle, goblin, wraith, golem, toad, gulper, ratking, spiderqueen, hound, warhound, wolf, boar, furnace, pilgrim, guardlamp, vessel, wickwife, sheeted, hush, opendoor, lastword };
export const CREATURE_KINDS = Object.keys(KINDS);

// ── the humanoids on KayKit's rig (the owner, 2026-11-10: "goblin and other humanoids NPCs should use the same rigging,
// movement and idle like player and NPC characters. Idle should fit with the type") ────────────────────────────────────
// A variant's `creature.rig: { model, clips: { ours: KayKit's }, hips }` stands the creature on the KayKit skeleton of
// that model (Rig_Medium, the cast's): its joints moved to the creature's own (its proportions kept: the goblin's short
// legs, the golem's long arms), the body built above bound to them as it stands, and its clips KayKit's own, by the name
// the cast plays (Idle, Walk, Attack…: bake.json unchanged). A clip is sampled at the creature's joints: every bone's
// keyed translation put back to its own place after each pose (figure.js applyFit), the hips' sway scaled to its height
// (× `hips`: a floating wraith barely bobs). The bones KayKit hasn't (a jaw, a wraith's claws, its shroud and tendrils)
// ride on their KayKit parent and keep the motion the kit keyed for them, the clip's of the same name, retimed to it.
const KK_LIMB = { armU: 'upperarm', armL: 'lowerarm', hand: 'hand', fist: 'hand', legU: 'upperleg', legL: 'lowerleg', foot: 'foot' };
const KK_TRUNK = { root: 'hips', spine: 'spine', chest: 'chest', neck: 'chest', head: 'head' };   // (no neck in KayKit's: ours rides the chest)
/** our bone's KayKit bone (as GLTFLoader names it: no dots), or null for one of our own */
const kkOf = (n) => { const m = /^(armU|armL|hand|fist|legU|legL|foot)(-?1)$/.exec(n); return m ? KK_LIMB[m[1]] + (m[2] === '1' ? 'l' : 'r') : KK_TRUNK[n] || null; };
async function onKayKit(made, rig, load) {
  const g = await load(`./models/${rig.model}.glb`), kk = g.scene;
  let src = null; kk.traverse((o) => { if (o.isSkinnedMesh && !src) src = o; });
  const kb = src.skeleton.bones, kn = new Map(kb.map((b) => [b.name.replace(/\./g, ''), b]));
  { const ms = []; kk.traverse((o) => { if (o.isMesh) ms.push(o); }); for (const m of ms) m.parent.remove(m); }   // (KayKit's meshes: never drawn)
  // KayKit's idle at its first frame is the bind: the creature stands in it as built
  const clipOf = (n) => { const c = g.animations.find((a) => a.name === n); if (!c) throw new Error(`${rig.model}: no clip ${n}`); return c; };
  const mx = new THREE.AnimationMixer(kk); mx.clipAction(clipOf(rig.clips.Idle)).play(); mx.setTime(0);   // (not stopped: a stopped action puts its bones back as they were)
  kk.updateMatrixWorld(true);
  const ours = []; made.root.traverse((o) => { if (o.isBone) ours.push(o); });
  const hips = kn.get('hips'), hipsRest = hips.position.clone();
  // the joints moved, parents first: each mapped bone to ours, the wrist to our hand (KayKit's hand on it)
  const want = new Map();
  for (const b of ours) { const k = kkOf(b.name); if (!k || b.name === 'neck') continue; want.set(k, b.userData.at); if (k.startsWith('hand')) want.set('wrist' + k.slice(-1), b.userData.at); }
  kk.traverse((o) => { if (!o.isBone) return; const n = o.name.replace(/\./g, ''), at = want.get(n); if (!at) return;
    o.parent.updateMatrixWorld(true); o.position.copy(o.parent.worldToLocal(at.clone())); o.updateMatrixWorld(true); o.userData.fit = o.position.toArray(); });
  hips.userData.fitHips = { rest: hipsRest.toArray(), k: (hips.position.length() / Math.max(1e-6, hipsRest.length())) * (rig.hips ?? 1) };
  // our own bones on their KayKit parent, turned so they stand as built (their keyed turns are in our bind's frame)
  const node = new Map(), q0 = new Map(), _q = new THREE.Quaternion();
  for (const b of ours) {   // (traverse order: a parent before its children)
    const k = kkOf(b.name); if (k) { node.set(b.name, kn.get(k)); continue; }
    const p = node.get(b.parent.name), e = new THREE.Bone(); e.name = b.name; p.add(e); p.updateMatrixWorld(true);
    e.position.copy(p.worldToLocal(b.userData.at.clone())); p.getWorldQuaternion(_q); e.quaternion.copy(_q.invert()); e.updateMatrixWorld(true);
    node.set(b.name, e); q0.set(b.name, e.quaternion.clone());
  }
  const root = new THREE.Group(); root.add(kk); root.updateMatrixWorld(true);
  const bones = [...kb, ...[...q0.keys()].map((n) => node.get(n))], skeleton = new THREE.Skeleton(bones);
  made.root.traverse((o) => { if (!o.isSkinnedMesh) return;
    const old = o.skeleton.bones, re = old.map((b) => bones.indexOf(node.get(b.name))), SI = o.geometry.attributes.skinIndex, si = new Uint16Array(SI.count * 4);
    for (let i = 0; i < SI.count; i++) for (let j = 0; j < 4; j++) si[i * 4 + j] = re[SI.getComponent(i, j)];
    const geo = o.geometry.clone(); geo.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
    const m = new THREE.SkinnedMesh(geo, o.material); m.name = o.name; m.userData = { ...o.userData }; m.frustumCulled = false; root.add(m); m.updateMatrixWorld(true); m.bind(skeleton, m.matrixWorld);
  });
  // the clips: KayKit's, named as ours, with our own bones' turns from ours of the same name laid in
  // (only the clips the model carries: the game's models are pruned to the clips cast.json plays (models.mjs), so a rig's
  // clip nothing plays (the Cast of the goblin, the wraith and the golem) isn't there; asked for, it threw, and those three
  // fell back to their baked sprites in play, the Kingstone a 56-px golem drawn twice its size: the owner, 2026-11-15,
  // "Region boss model looks low res or like we just zoomed in". The bake's full models have them all, so its atlases are as they were)
  const clips = Object.entries(rig.clips).filter(([, from]) => g.animations.some((a) => a.name === from)).map(([name, from]) => {
    const c = clipOf(from).clone(), mine = made.clips.find((a) => a.name === name); c.name = name;
    if (mine) for (const t of mine.tracks) {
      const [bn, prop] = t.name.split('.'); if (prop !== 'quaternion' || !q0.has(bn)) continue;
      const Q = q0.get(bn), v = t.values.slice(), q = new THREE.Quaternion();
      for (let i = 0; i < v.length; i += 4) { q.fromArray(v, i); q.premultiply(Q).toArray(v, i); }
      c.tracks.push(new THREE.QuaternionKeyframeTrack(t.name, Array.from(t.times, (x) => (x * c.duration) / mine.duration), v));
    }
    return c;
  });
  return { root, mixer: new THREE.AnimationMixer(root), clips, frame: null, creature: made.kind, rig: rig.model };
}
/** a creature as figure.js builds a figure: { root, mixer, clips, frame }; one with a `rig` stands on KayKit's skeleton
 *  (onKayKit), loaded by `load` (figure.js build's: the bake's paths) @param {{ kind: string, rig?: any, [k: string]: any }} spec
 *  @param {(url: string) => Promise<any>} [load] */
export async function buildCreature(spec, load) {
  const { root, clips } = KINDS[spec.kind](spec);
  if (spec.rig && load) return onKayKit({ root, clips, kind: spec.kind }, spec.rig, load);
  // (a second flinch and fall, the creature's own mirrored: the ARPG motion prototype's, ?motion=arpg, which picks one or
  // the other by the side the blow came from; nothing else plays them, so the atlases are as they were)
  const by = new Map(); root.traverse((o) => { if (o.isBone) by.set(o.name, o); });
  for (const n of ['Hit', 'Death']) { const c = clips.find((q) => q.name === n); if (c && !clips.some((q) => q.name === n + '2')) clips.push(mirrorClip(c, n + '2', by)); }
  return { root, mixer: new THREE.AnimationMixer(root), clips, frame: null, creature: spec.kind };
}
/** a clip mirrored left for right (a creature built in code: its bones' rests unturned, x across it, a side's bones named
 *  with 1 and the other's with -1: armU1 / armU-1, leg10 / leg-10): each track on its mirror bone, a turn reflected in
 *  the x = 0 plane ((x, y, z, w) → (x, −y, −z, w)) and an offset's x negated; a bone with no mirror (the spine, a tail)
 *  reflected on itself @param {THREE.AnimationClip} c @param {string} name @param {Map<string, THREE.Object3D>} by */
export function mirrorClip(c, name, by) {
  const other = (b) => { const m = b.includes('-1') ? b.replace('-1', '1') : b.replace(/^([^\d-]+)1/, '$1-1'); return m !== b && by.has(m) ? m : b; };
  const tracks = c.tracks.map((t) => {
    const [b, prop] = t.name.split('.'), m = other(b), v = Float32Array.from(t.values);
    if (prop === 'quaternion') for (let i = 0; i < v.length; i += 4) { v[i + 1] = -v[i + 1]; v[i + 2] = -v[i + 2]; }
    else if (prop === 'position') { const b0 = by.get(b)?.position, b1 = by.get(m)?.position;
      if (b0 && b1) for (let i = 0; i < v.length; i += 3) { v[i] = b1.x - (v[i] - b0.x); v[i + 1] = b1.y + (v[i + 1] - b0.y); v[i + 2] = b1.z + (v[i + 2] - b0.z); } }
    return new t.constructor(`${m}.${prop}`, Float32Array.from(t.times), v);
  });
  return new THREE.AnimationClip(name, c.duration, tracks);
}
/** a pose sampled from KayKit's clips put back on the creature's joints (onKayKit): every moved bone to its place, the
 *  hips' keyed sway scaled to its height @param {THREE.Object3D} root */
export function applyFit(root) {
  root.traverse((b) => { if (!b.isBone) return;
    const h = b.userData.fitHips, f = b.userData.fit;
    if (h) { const r = h.rest; b.position.set(f[0] + (b.position.x - r[0]) * h.k, f[1] + (b.position.y - r[1]) * h.k, f[2] + (b.position.z - r[2]) * h.k); }
    else if (f) b.position.set(f[0], f[1], f[2]); });
}
