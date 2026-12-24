// scatter.js — a skeleton coming apart (the AAA look, a PROTOTYPE, docs/aaa-look-proposal.md, part `life`): a heavy
// killing blow throws KayKit's skeletons as six pieces, head, arms, legs and trunk, that tumble, bounce and lie. Each
// limb's mesh is weighted only to its own bones, so the pieces part with no stretched triangle and stay the figure's own
// draw calls. Pure (plain arrays, no three; seeded by the unit, never Math.random: a capture repeats): life.js writes the
// pieces onto the bones.

/** the pieces: the bone each hangs from, the radius it lies on (model units), how lightly it flies, and the bone
 *  its length runs to (it comes to rest lying along it; the head on its side as it rolls) */
export const PIECES = [
  { b: 'hips', r: 0.2, m: 0.75, to: 'chest' }, { b: 'head', r: 0.24, m: 1.15, to: '' }, { b: 'upperarm.l', r: 0.1, m: 1.15, to: 'wrist.l' }, { b: 'upperarm.r', r: 0.1, m: 1.15, to: 'wrist.r' },
  { b: 'upperleg.l', r: 0.11, m: 0.95, to: 'foot.l' }, { b: 'upperleg.r', r: 0.11, m: 0.95, to: 'foot.r' },
];
const STEP = 1 / 60, GRAV = 13, SLEEP = 0.12;
/** 0..1 from a unit's id and a number @param {number} id @param {number} k */
export const hash = (id, k) => { let x = (Math.imul((id | 0) + 11, 374761393) + Math.imul(k + 7, 668265263)) | 0; x = Math.imul(x ^ (x >>> 13), 1274126177); return ((x ^ (x >>> 16)) >>> 0) / 4294967296; };

/**
 * the pieces thrown: p (3 each) and q (4 each) their bones' places and turns in the world as the blow lands
 * @param {number} id @param {Float32Array} p @param {Float32Array} q @param {number} dx @param {number} dz the blow's way (unit) @param {number} k its force (1: a heavy blow) @param {number} s the figure's scale
 * @param {Float32Array} ax each piece's length in the world (3 each: from its bone to its end; nought for the head)
 */
export function throwPieces(id, p, q, dx, dz, k, s, ax) {
  const n = PIECES.length, v = new Float32Array(n * 3), w = new Float32Array(n * 3);
  const cx = p[0], cz = p[2];
  for (let i = 0; i < n; i++) {
    const h = hash(id, i), g = hash(id, i + 31), M = PIECES[i].m, a = h * Math.PI * 2;
    let rx = p[i * 3] - cx, rz = p[i * 3 + 2] - cz; const l = Math.hypot(rx, rz); if (l > 0.03) { rx /= l; rz /= l; } else { rx = Math.cos(a); rz = Math.sin(a); }
    v[i * 3] = (dx * (0.9 + 1.0 * h) * k + rx * 0.8) * M; v[i * 3 + 1] = (1.9 + 1.7 * g) * Math.sqrt(k) * M; v[i * 3 + 2] = (dz * (0.9 + 1.0 * h) * k + rz * 0.8) * M;
    // (it turns over the way it's thrown, and about itself)
    const sp = (5 + 6 * g) * M * (i ? 1 : 0.45); w[i * 3] = dz * sp + Math.cos(a) * 2.5; w[i * 3 + 1] = (h - 0.5) * 7; w[i * 3 + 2] = -dx * sp + Math.sin(a) * 2.5;
  }
  return { n, id, s, p: Float32Array.from(p), q: Float32Array.from(q), v, w, ax: ownAxes(ax, q, n), acc: 0, asleep: 0, hits: 0, t: 0 };
}
/** each piece's length turned into its own space, unit */
function ownAxes(ax, q, n) {
  const o = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const l = Math.hypot(ax[i * 3], ax[i * 3 + 1], ax[i * 3 + 2]); if (l < 1e-4) continue; turn(-q[i * 4], -q[i * 4 + 1], -q[i * 4 + 2], q[i * 4 + 3], ax[i * 3] / l, ax[i * 3 + 1] / l, ax[i * 3 + 2] / l, o, i * 3); }
  return o;
}
function turn(x, y, z, w, a, b, c, o, i) { const u = 2 * (y * c - z * b), v = 2 * (z * a - x * c), t = 2 * (x * b - y * a); o[i] = a + w * u + y * t - z * v; o[i + 1] = b + w * v + z * u - x * t; o[i + 2] = c + w * t + x * v - y * u; }
const _a = new Float32Array(3);
/**
 * the pieces stepped dt s: bounced off the floor, stopped at a wall; how many struck the floor for the first time
 * @param {ReturnType<typeof throwPieces>} S @param {number} dt @param {(x: number, z: number) => number} floor the ground's height
 */
export function stepPieces(S, dt, floor) {
  let landed = 0; S.t += dt; S.acc = Math.min(S.acc + dt, 6 * STEP);
  while (S.acc >= STEP - 1e-9) {
    S.acc -= STEP;
    for (let i = 0; i < S.n; i++) {
      if (S.asleep & (1 << i)) continue;
      const o = i * 3, { p, v, w, q } = S, here = floor(p[o], p[o + 2]);
      v[o + 1] -= GRAV * STEP;
      const nx = p[o] + v[o] * STEP, nz = p[o + 2] + v[o + 2] * STEP;
      if (floor(nx, nz) > here + 0.4) { v[o] *= -0.3; v[o + 2] *= -0.3; } else { p[o] = nx; p[o + 2] = nz; }   // (a wall: the ground stands up in front of it)
      p[o + 1] += v[o + 1] * STEP;
      const lie = here + PIECES[i].r * S.s;
      if (p[o + 1] < lie) {
        p[o + 1] = lie;
        if (!(S.hits & (1 << i))) { S.hits |= 1 << i; landed++; }
        v[o + 1] = v[o + 1] < -0.9 ? v[o + 1] * -0.34 : 0; v[o] *= 0.62; v[o + 2] *= 0.62;
        for (let c = 0; c < 3; c++) w[o + c] *= 0.55;
        // (a limb comes down flat: turned toward lying along the floor, about the level line across it)
        const j = i * 4; turn(q[j], q[j + 1], q[j + 2], q[j + 3], S.ax[o], S.ax[o + 1], S.ax[o + 2], _a, 0);
        const l = Math.hypot(_a[0], _a[2]); if (Math.abs(_a[1]) > 0.04 && l > 1e-3) { const pull = _a[1] * 14; w[o] = w[o] * 0.6 + (-_a[2] / l) * -pull; w[o + 2] = w[o + 2] * 0.6 + (_a[0] / l) * -pull; }
        else if (v[o + 1] === 0 && Math.hypot(v[o], v[o + 2]) < SLEEP) { S.asleep |= 1 << i; continue; }
      }
      const a = Math.hypot(w[o], w[o + 1], w[o + 2]); if (a < 1e-4) continue;
      const h = a * STEP * 0.5, sn = Math.sin(h) / a, ax = w[o] * sn, ay = w[o + 1] * sn, az = w[o + 2] * sn, aw = Math.cos(h), j = i * 4, x = q[j], y = q[j + 1], z = q[j + 2], u = q[j + 3];
      const X = aw * x + ax * u + ay * z - az * y, Y = aw * y - ax * z + ay * u + az * x, Z = aw * z + ax * y - ay * x + az * u, W = aw * u - ax * x - ay * y - az * z, L = Math.hypot(X, Y, Z, W) || 1;
      q[j] = X / L; q[j + 1] = Y / L; q[j + 2] = Z / L; q[j + 3] = W / L;
    }
  }
  return landed;
}
