// @ts-check
// motion.mjs — the clips the ARPG motion prototype plays besides the shipped ones (docs/arpg-motion-proposal.md; the owner,
// 2026-12-19: "more like an AAA action rpg"), behind ?motion=arpg. Writes assets/motion/, never assets/models (so the
// game as it ships downloads nothing more, and models.mjs, which empties assets/models, never touches it):
//   · <Model>.glb for each KayKit model the cast plays: its skeleton's nodes alone (no mesh, skin or texture) and the
//     clips the prototype adds that the shipped model hasn't (a second flinch, a second fall, a combat stance, a third
//     light swing, an aim, a channel, a skeleton's taunt, the company's four dodges). three binds a clip by its bones' names, so a clip from here
//     plays on the shipped figure;
//   · motion.json: every baked actor's model, style and clips as the prototype needs them (key → [clip, from, to]), its
//     tuning (`t`: how hard it's shoved, how far it leans, how much it flinches, how far it's thrown), and
//     for every swing its timing measured from the clip itself (forward kinematics on the source model, no browser):
//     `hit`, where the weapon hand moves fastest (the blow's contact: melee), or the bake's own impact frame (a shot, a
//     spell: the release isn't the hand's fastest moment); `up`, the top of the swing before it (the hand slowest), the
//     wind-up the prototype dwells on. Fractions of the whole clip.
// Never edit assets/motion by hand: change this and run it again (test/motion.test.mjs checks it's current).
//   node tools/actor-lab/motion.mjs
import { readFileSync, writeFileSync, mkdirSync, rmSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url)), ROOT = join(HERE, '..', '..'), SRC = join(HERE, 'models'), OUT = join(ROOT, 'assets', 'motion');
const bake = JSON.parse(readFileSync(join(HERE, 'bake.json'), 'utf8')), variants = Object.fromEntries(JSON.parse(readFileSync(join(HERE, 'variants.json'), 'utf8')).map((v) => [v.id, v]));
const cast = JSON.parse(readFileSync(join(ROOT, 'assets', 'models', 'cast.json'), 'utf8'));

/** a .glb's JSON and binary chunks @param {Buffer} b */
function readGlb(b) {
  if (b.readUInt32LE(0) !== 0x46546c67) throw new Error('not a glb');
  const jl = b.readUInt32LE(12), json = JSON.parse(b.subarray(20, 20 + jl).toString('utf8'));
  const bo = 20 + jl, bin = bo < b.length ? b.subarray(bo + 8, bo + 8 + b.readUInt32LE(bo)) : Buffer.alloc(0);
  return { json, bin };
}
/** @param {any} json @param {Buffer} bin */
function writeGlb(json, bin) {
  const pad = (n) => (4 - (n % 4)) % 4;
  let js = Buffer.from(JSON.stringify(json), 'utf8'); js = Buffer.concat([js, Buffer.alloc(pad(js.length), 0x20)]);
  const bn = Buffer.concat([bin, Buffer.alloc(pad(bin.length))]);
  const head = Buffer.alloc(12), jh = Buffer.alloc(8), bh = Buffer.alloc(8);
  head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(12 + 8 + js.length + 8 + bn.length, 8);
  jh.writeUInt32LE(js.length, 0); jh.writeUInt32LE(0x4e4f534a, 4); bh.writeUInt32LE(bn.length, 0); bh.writeUInt32LE(0x004e4942, 4);
  return Buffer.concat([head, jh, js, bh, bn]);
}
/** the nodes and the named clips alone: no mesh, skin, material or picture @param {any} src @param {Buffer} bin @param {Set<string>} keep */
function animOnly(src, bin, keep) {
  const json = { asset: src.asset, scene: 0, scenes: src.scenes, nodes: src.nodes.map((n) => { const o = { ...n }; delete o.mesh; delete o.skin; return o; }),
    animations: src.animations.filter((a) => keep.has(a.name)).map((a) => JSON.parse(JSON.stringify(a))) };
  // a channel that holds its bone at rest the whole clip is left out (the figure is put back at rest before each clip is
  // sampled: world.js poseMotion), and an output's bounds (only an input's are wanted): the file at about half its size
  const rest = (n, p) => (p === 'rotation' ? n.rotation || [0, 0, 0, 1] : p === 'scale' ? n.scale || [1, 1, 1] : n.translation || [0, 0, 0]);
  const floats = (i) => { const a = src.accessors[i], v = src.bufferViews[a.bufferView], c = { SCALAR: 1, VEC3: 3, VEC4: 4 }[a.type], at = bin.byteOffset + (v.byteOffset || 0) + (a.byteOffset || 0);
    return new Float32Array(bin.buffer.slice(at, at + a.count * c * 4)); };
  for (const a of json.animations) {
    const keepCh = a.channels.filter((c) => { const v = floats(a.samplers[c.sampler].output), r = rest(src.nodes[c.target.node], c.target.path);
      for (let i = 0; i < v.length; i++) if (Math.abs(v[i] - r[i % r.length]) > 1e-5) return true; return false; });
    const used = [...new Set(keepCh.map((c) => c.sampler))], sm = new Map(used.map((s, i) => [s, i]));
    a.samplers = used.map((s) => a.samplers[s]); a.channels = keepCh.map((c) => ({ ...c, sampler: sm.get(c.sampler) }));
  }
  const acc = new Map(), accessors = [], views = [], parts = []; let off = 0;
  const take = (i, bounds) => {
    if (acc.has(i)) return acc.get(i);
    const a = src.accessors[i], v = src.bufferViews[a.bufferView], at = (v.byteOffset || 0) + (a.byteOffset || 0);
    const size = a.count * { SCALAR: 1, VEC3: 3, VEC4: 4 }[a.type] * 4;
    if (a.componentType !== 5126 || (v.byteStride && v.byteStride !== size / a.count)) throw new Error('an animation accessor that is not tight floats');
    const pad = (4 - (off % 4)) % 4; if (pad) { parts.push(Buffer.alloc(pad)); off += pad; }
    parts.push(bin.subarray(at, at + size)); views.push({ buffer: 0, byteOffset: off, byteLength: size }); off += size;
    const o = { ...a, bufferView: views.length - 1, byteOffset: 0 }; if (!bounds) { delete o.min; delete o.max; }
    const n = accessors.length; accessors.push(o); acc.set(i, n); return n;
  };
  for (const a of json.animations) for (const s of a.samplers) { s.input = take(s.input, true); s.output = take(s.output, false); }
  const out = Buffer.concat(parts);
  return { json: { ...json, accessors, bufferViews: views, buffers: [{ byteLength: out.length }] }, bin: out };
}

// ── forward kinematics on the source model, for a swing's timing ──────────────────────────────────────────────────────
const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const qrot = (q, v) => { const p = qmul(qmul(q, [v[0], v[1], v[2], 0]), [-q[0], -q[1], -q[2], q[3]]); return [p[0], p[1], p[2]]; };
const slerp = (a, b, t) => { const s = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -1 : 1;
  const r = [0, 1, 2, 3].map((i) => a[i] * (1 - t) + b[i] * s * t), l = Math.hypot(...r); return r.map((x) => x / l); };
/** a clip's sampler at time t @param {any} json @param {Buffer} bin */
function sampler(json, bin) {
  const read = (i) => { const a = json.accessors[i], v = json.bufferViews[a.bufferView], c = { SCALAR: 1, VEC3: 3, VEC4: 4 }[a.type];
    return new Float32Array(bin.buffer.slice(bin.byteOffset + (v.byteOffset || 0) + (a.byteOffset || 0), bin.byteOffset + (v.byteOffset || 0) + (a.byteOffset || 0) + a.count * c * 4)); };
  return (anim) => {
    const ch = anim.channels.map((c) => { const s = anim.samplers[c.sampler]; return { node: c.target.node, path: c.target.path, ti: read(s.input), v: read(s.output) }; });
    const dur = Math.max(...ch.map((c) => c.ti[c.ti.length - 1]));
    /** world positions of `names` at t */
    const at = (t, names) => {
      const trs = json.nodes.map((n) => ({ t: n.translation || [0, 0, 0], r: n.rotation || [0, 0, 0, 1], s: n.scale || [1, 1, 1] }));
      for (const c of ch) {
        const n = c.path === 'rotation' ? 4 : 3; let k = 0; while (k < c.ti.length - 1 && c.ti[k + 1] < t) k++;
        const k1 = Math.min(c.ti.length - 1, k + 1), f = k1 === k ? 0 : Math.max(0, Math.min(1, (t - c.ti[k]) / (c.ti[k1] - c.ti[k])));
        const a = Array.from(c.v.subarray(k * n, k * n + n)), b = Array.from(c.v.subarray(k1 * n, k1 * n + n));
        const key = c.path === 'translation' ? 't' : c.path === 'rotation' ? 'r' : 's';
        trs[c.node][key] = n === 4 ? slerp(a, b, f) : a.map((x, i) => x + (b[i] - x) * f);
      }
      const parent = new Map(); json.nodes.forEach((n, i) => (n.children || []).forEach((c) => parent.set(c, i)));
      const world = new Map();
      const W = (i) => { if (world.has(i)) return world.get(i); const pi = parent.get(i), p = pi === undefined ? { p: [0, 0, 0], r: [0, 0, 0, 1], s: [1, 1, 1] } : W(pi);
        const L = trs[i], sp = [L.t[0] * p.s[0], L.t[1] * p.s[1], L.t[2] * p.s[2]], rp = qrot(p.r, sp);
        const o = { p: [p.p[0] + rp[0], p.p[1] + rp[1], p.p[2] + rp[2]], r: qmul(p.r, L.r), s: [p.s[0] * L.s[0], p.s[1] * L.s[1], p.s[2] * L.s[2]] }; world.set(i, o); return o; };
      return names.map((nm) => { const i = json.nodes.findIndex((n) => n.name === nm); return i < 0 ? null : W(i).p; });
    };
    return { dur, at };
  };
}
const SWING = /Attack|Shoot|Spellcast|Throw|Taunt/;
/** a swing's timing: { d: s, hit, up } as fractions of the clip (hit: its hand's fastest, up: its slowest before that) */
function timing(S, anim, bakeHit) {
  const { dur, at } = S(anim), N = 60, hands = [];
  for (let i = 0; i <= N; i++) hands.push(at((i / N) * dur, ['handslot.r', 'handslot.l']));
  const sp = []; for (let i = 1; i <= N; i++) { let m = 0; for (const h of [0, 1]) { const a = hands[i - 1][h], b = hands[i][h]; if (a && b) m = Math.max(m, Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])); } sp.push(m); }
  // (the fastest in the clip's first 80 %: a recovery that whips back to rest can be faster than the blow)
  let hi = 0; for (let i = 0; i < Math.floor(N * 0.8); i++) if (sp[i] > sp[hi]) hi = i;
  let lo = 0; for (let i = 0; i < hi; i++) if (sp[i] < sp[lo] || lo === 0) lo = i;
  const melee = /Melee|Throw/.test(anim.name), hit = melee || bakeHit == null ? (hi + 1) / N : bakeHit;
  const up = melee || bakeHit == null ? Math.min(hit - 0.02, (lo + 0.5) / N) : Math.max(0, hit * 0.6);
  return { d: +dur.toFixed(3), hit: +hit.toFixed(3), up: +Math.max(0, up).toFixed(3) };
}

/** what an actor fights like, from its light swing's clip */
const styleOf = (clip) => !clip ? 'civil' : /^1H_Melee/.test(clip) ? 'melee1h' : /^2H_Melee/.test(clip) ? 'melee2h' : /^Dualwield/.test(clip) ? 'dual'
  : /^Unarmed/.test(clip) ? 'unarmed' : /^1H_Ranged/.test(clip) ? 'ranged1h' : /^2H_Ranged/.test(clip) ? 'ranged2h' : /^Spellcast/.test(clip) ? 'caster' : 'melee1h';
// a style's clips: its third light swing (the cycle with the actor's own two), its stance between blows and ready before one
const STYLE = {
  // (arms: its own Idle's over the stance's legs: the stance is a two-hander's, and brought a sword and a shield together into
  // one shape. guard: a clip laid over the arms at gw, a shield brought forward, a knife up)
  melee1h: { third: '1H_Melee_Attack_Stab', stance: '2H_Melee_Idle', ready: '2H_Melee_Idle', arms: 1 },
  melee2h: { third: '2H_Melee_Attack_Stab', stance: '2H_Melee_Idle', ready: '2H_Melee_Idle' },
  dual: { third: 'Dualwield_Melee_Attack_Chop', stance: '2H_Melee_Idle', ready: '2H_Melee_Idle', arms: 1, guard: 'Blocking', gw: 0.3 },
  unarmed: { third: 'Unarmed_Melee_Attack_Kick', stance: null, ready: null },
  // (phase 2, the look pass: a shooter stands with its bow or crossbow up between shots, aimed, not slung at its side; at
  // the game's scale an aim held only for its last 0.45 s before the shot read as nothing in any still)
  ranged1h: { third: null, stance: '1H_Ranged_Aiming', ready: '1H_Ranged_Aiming' },
  ranged2h: { third: null, stance: '2H_Ranged_Aiming', ready: '2H_Ranged_Aiming' },
  caster: { third: null, stance: null, ready: 'Spellcasting' },
  civil: { third: null, stance: null, ready: null },
};
const EVERY = ['Hit_B', 'Death_B'], SKELETONS = /^Skeleton_/;
// the company's own dodges (phase 2): KayKit's four 0.4 s rolls, played when the AI steps a member out of a tell
const DODGES = ['Dodge_Forward', 'Dodge_Backward', 'Dodge_Left', 'Dodge_Right'];
// how each takes a blow (phase 2 and 5's presentation: per weapon and family), multiplying motion.js's own: `knock` the
// shove, `lean` the tip away, `flinch` the flinch's weight (a golem's stone barely moves), `fling` how far the killing blow
// throws it. A style's, then a creature kind's (variants.json creature.kind), a model's (the skeletons: light bones)
const TUNE_STYLE = { melee2h: { knock: 0.8, lean: 0.85 }, dual: { knock: 1.15, lean: 1.15 }, unarmed: { knock: 1.1 }, caster: { knock: 1.15, lean: 1.1 },
  ranged1h: { knock: 1.1 }, ranged2h: { knock: 1.05 } };
const TUNE_KIND = {
  rat: { knock: 1.5, lean: 1.2, fling: 1.6 }, spider: { knock: 1.2, fling: 1.3 }, beetle: { knock: 0.7, lean: 0.6, fling: 0.8 },
  goblin: { knock: 1.25, lean: 1.2, fling: 1.3 }, wraith: { knock: 1.4, lean: 0.7, flinch: 0.7, fling: 1.4 },
  golem: { knock: 0.12, lean: 0.2, flinch: 0.25, fling: 0.15 },                      // (stone: it barely rocks)
  toad: { knock: 0.9, lean: 0.8 }, gulper: { knock: 0.6, lean: 0.6, fling: 0.6 }, hound: { knock: 1.15, lean: 1.1 }, warhound: { knock: 1.1 },
  wolf: { knock: 1.15 }, boar: { knock: 0.75, lean: 0.7 }, ratking: { knock: 0.5, lean: 0.6 }, spiderqueen: { knock: 0.4, lean: 0.5 },
  furnace: { knock: 0.05, lean: 0.1, flinch: 0.15, fling: 0.1 }, pilgrim: { knock: 0.08, lean: 0.15, flinch: 0.3, fling: 0.1 },
  guardlamp: { knock: 0, lean: 0.2, flinch: 0.5, fling: 0 }, vessel: { knock: 0, lean: 0.1, flinch: 0.4, fling: 0 },
};
const TUNE_MODEL = { Skeleton_Minion: { knock: 1.15, lean: 1.15, fling: 1.2 }, Skeleton_Warrior: { knock: 1.05 }, Skeleton_Rogue: { knock: 1.15, lean: 1.1 }, Skeleton_Mage: { knock: 1.2, lean: 1.1 } };
const tuneOf = (...parts) => { const t = {}; for (const p of parts) for (const [k, v] of Object.entries(p || {})) t[k] = +((t[k] ?? 1) * v).toFixed(3); return Object.keys(t).length ? t : undefined; };

const shipped = new Map();   // model → the clips its shipped .glb carries
const want = new Map();      // model → the clips the prototype adds
const actors = {};
for (const a of bake.actors) {
  const v = variants[a.variant], c = cast.actors[a.out]; if (!c) throw new Error(`${a.out}: not in cast.json (run models.mjs first)`);
  const keys = Object.fromEntries(a.clips.map((k) => [k.key, [k.clip, k.from ?? 0, k.to ?? 1, k.impact != null ? +(((k.from ?? 0) + ((k.to ?? 1) - (k.from ?? 0)) * (k.impact / Math.max(1, k.frames - 1)))).toFixed(3) : null]]));
  // (built in code, or on a KayKit rig under its own names: its clips only. One built in code (no rig) also carries a
  // second flinch and fall, its own mirrored left for right (creatures.js mirrorClip): Hit2 and Death2, chosen by the side
  // the blow came from)
  if (v.creature) { const kind = v.creature.kind, rig = !!v.creature.rig;
    actors[a.out] = { m: null, s: 'creature', k: keys, ...(rig ? {} : { x: { hitB: 'Hit2', deathB: 'Death2', mirror: 1 } }), ...(tuneOf(TUNE_KIND[kind]) ? { t: tuneOf(TUNE_KIND[kind]) } : {}) }; continue; }
  const st = styleOf(keys.attack && keys.attack[0]), S = STYLE[st], m = v.model;
  if (!shipped.has(m)) { const j = readGlb(readFileSync(join(ROOT, 'assets', 'models', `${m}.glb`))).json; shipped.set(m, new Set((j.animations || []).map((x) => x.name))); }
  const add = want.get(m) || new Set(); want.set(m, add);
  const x = {};
  for (const n of EVERY) { add.add(n); }
  x.hitB = 'Hit_B'; x.deathB = 'Death_B';
  if (S.third && ![keys.attack[0], keys.attack2 && keys.attack2[0]].includes(S.third)) { add.add(S.third); x.third = S.third; }
  if (S.stance) { add.add(S.stance); x.stance = S.stance; }
  if (S.ready) { add.add(S.ready); x.ready = S.ready; }
  if (S.arms) x.arms = 1;
  { const g = S.guard || (S.arms && [...(v.show || []), ...Object.values(v.attach || {})].some((n) => /Shield/.test(n)) ? 'Blocking' : null); if (g) { add.add(g); x.guard = g; x.gw = S.gw || 0.42; } }
  if (SKELETONS.test(m) && st !== 'civil') { add.add('Taunt'); x.taunt = 'Taunt'; }
  if (/^hero_/.test(a.out)) { for (const d of DODGES) add.add(d); x.dodge = 1; }   // (the company's: the AI steps them out of a tell)
  const t = tuneOf(TUNE_STYLE[st], TUNE_MODEL[m]);
  actors[a.out] = { m, s: st, k: keys, x, ...(t ? { t } : {}) };
}
rmSync(OUT, { recursive: true, force: true }); mkdirSync(OUT, { recursive: true });
const clips = {}; let bytes = 0;
for (const [m, add] of [...want].sort((a, b) => a[0].localeCompare(b[0]))) {
  const p = join(SRC, `${m}.glb`); if (!existsSync(p)) throw new Error(`${p}: no source model (tools/actor-lab/fetch-assets.sh)`);
  const { json, bin } = readGlb(readFileSync(p)), S = sampler(json, bin), have = new Set(json.animations.map((x) => x.name));
  const extra = new Set([...add].filter((n) => !shipped.get(m).has(n)));
  for (const n of add) if (!have.has(n)) throw new Error(`${m}: no clip ${n}`);
  const o = animOnly(json, bin, extra), glb = writeGlb(o.json, o.bin);
  writeFileSync(join(OUT, `${m}.glb`), glb); bytes += glb.length;
  // every swing this model plays (shipped or added), timed; the bake's own impact where it set one (a shot, a spell)
  const plays = new Set([...shipped.get(m), ...extra]), bakeHit = new Map();
  for (const a of Object.values(actors)) if (a.m === m) for (const [k, [c, , , h]] of Object.entries(a.k)) if (h != null && /attack|heavy|cast/.test(k)) bakeHit.set(c, h);
  clips[m] = {};
  for (const an of json.animations) if (plays.has(an.name) && SWING.test(an.name)) clips[m][an.name] = timing(S, an, bakeHit.get(an.name));
  for (const an of json.animations) if (plays.has(an.name) && !SWING.test(an.name)) clips[m][an.name] = { d: +S(an).dur.toFixed(3) };
  console.log(`${m.padEnd(17)} +${String(extra.size).padStart(2)} clips  ${(glb.length / 1024).toFixed(0).padStart(4)} KB  (${[...extra].join(', ')})`);
}
const out = { _: 'Built by tools/actor-lab/motion.mjs from bake.json, variants.json, cast.json and the KayKit models: never edit, rebuild. The ARPG motion prototype (?motion=arpg, src/render/motion.js).', actors, clips };
writeFileSync(join(OUT, 'motion.json'), JSON.stringify(out) + '\n'); bytes += Buffer.byteLength(JSON.stringify(out));
console.log(`assets/motion: ${want.size} models' added clips and motion.json, ${(bytes / 1024).toFixed(0)} KB in all (loaded only with ?motion=arpg)`);
