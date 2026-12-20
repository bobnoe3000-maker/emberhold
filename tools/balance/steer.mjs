// steer.mjs — the stick in a fight, measured headless (docs/arpg-motion-proposal.md §7, phase 3: "a reversal mid-swing
// reads in ≤ 100 ms"), with the Action-RPG rules off and on (a PROTOTYPE, sim/arpg.js). A lone hero at a level fights a
// room a few levels under it on the sim's 20 Hz clock; each trial waits for the hero's own swing to start, then:
//   1. reversal: the stick pushed straight away from what it swings at, held 0.6 s. Measured from the tick the push is
//      taken: when the swing is over (its blow landed, or with the rules on cut: 'combat' { t: 'cut' }), and when the
//      hero's heading (the sim's velocity) is within 10° of the stick
//   2. hand-back: the stick let go out of reach of every foe: how long (from letting go) before the autobattle walks it on
//   3. arrival: the stick pushed toward the nearest foe and held 1.5 s: when the hero's first swing starts (with the rules
//      off it doesn't while the stick is held), and the blows landed while it's held
//   node tools/balance/steer.mjs [--lv 10] [--room 4] [--n 12] [--cls fighter] [--seed 20260807] [--src dir]
import { pathToFileURL } from 'node:url';
import path from 'node:path';
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const SRC = path.resolve(opt('--src', path.resolve(import.meta.dirname, '../../src'))), load = (f) => import(pathToFileURL(path.join(SRC, f)).href);
const { createSim } = await load('sim/core.js'), { isWalkable } = await load('sim/world.js'), { statsFor } = await load('sim/party.js');
const { autoAllocate } = await load('sim/attributes.js'), { starterKit } = await load('sim/items.js'), { skillsOf } = await load('sim/skills.js'), { fightOf } = await load('sim/battle.js');
const LV = +opt('--lv', 10), RL = +opt('--room', 4), N = +opt('--n', 12), CLS = opt('--cls', 'fighter'), SEED = +opt('--seed', 20260807);
const deg = (ax, ay, bx, by) => { const a = Math.hypot(ax, ay), b = Math.hypot(bx, by); if (a < 1e-6 || b < 1e-6) return 180; return Math.acos(Math.max(-1, Math.min(1, (ax * bx + ay * by) / (a * b)))) * 180 / Math.PI; };
const med = (a) => { if (!a.length) return NaN; const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };

function run(on) {
  const sim = createSim(SEED, undefined, { scene: 'dungeon' }), H = sim.state.party[0], p = sim.state.player;
  sim.state.trials = { fighter: 1, rogue: 1, mage: 1, cleric: 1, shaman: 1, fighter12: 1, rogue12: 1, mage12: 1, cleric12: 1, shaman12: 1 };
  H.cls = CLS; H.level = LV; H.attrs = null; autoAllocate(H); H.gear = starterKit(H); H.hp = statsFor(H).maxHp; H.mp = undefined;
  const L = sim.world.level, r = L.rooms.find((q) => q !== L.entrance && !(L.plan && q === L.descentRoom) && q.size === 'large'); sim.world.roomLevels.set(r.id, RL);
  let best = null, bd = 1e9; for (const [k, c] of L.cells) { if (c.kind !== 'floor' || c.room !== r.id) continue; const [x, y] = k.split(',').map(Number); const d = Math.hypot(x - r.cx, y - r.cy); if (d < bd && isWalkable(sim.world, x + 0.5, y + 0.5)) { bd = d; best = [x, y]; } }
  p.x = p.px = best[0] + 0.5; p.y = p.py = best[1] + 0.5;
  if (on) sim.commands.push({ type: 'arpg', on: true });
  const ev = []; sim.bus.on('combat', (c) => { if (c.t === 'cut' || ((c.t === 'hit' || c.t === 'miss') && !c.party)) ev.push({ t: c.t, at: sim.state.t }); });
  // (a cast that isn't a swing, a guard or a leap, battle.js begin: not the stick's to cut; such a trial is skipped)
  const kind = Object.fromEntries(skillsOf(CLS).map((A) => [A.id, A.kind])); const C = { cast: null }; sim.bus.on('skill', (e) => { if (e.at === 'cast' && e.by === H.id) C.cast = kind[e.id] || '?'; });
  const tick = (stick) => { if (stick) sim.commands.push({ type: 'move', x: stick[0], y: stick[1] }); sim.tick(); };
  const foes = () => (sim.world.enemies || []).filter((e) => e.hp > 0 && !e.dead && !(e.spawn > 0));
  const nearest = () => Math.min(Infinity, ...foes().map((e) => Math.hypot(e.x - p.x, e.y - p.y) - (e.body || 0)));
  const out = { swingEnd: [], heading: [], landed: 0, cut: 0, handBack: [], arrive: [], arriveReach: [], arriveBlows: [] };
  let guard = 0;
  while (out.heading.length < N && guard++ < 20 * 900 && !H.down) {
    // wait for a swing of the hero's own, standing (the autobattle's)
    const n0 = H.atkN || 0; C.cast = null; tick(null); if ((H.atkN || 0) === n0 || (C.cast && C.cast !== 'strike')) continue;
    const fx = H.fx || 0, fy = H.fy || 0, l = Math.hypot(fx, fy); if (l < 1e-6) continue;
    const stick = [-fx / l, -fy / l], t0 = sim.state.t; ev.length = 0;
    let head = null;
    for (let k = 0; k < 12; k++) { tick(stick); if (head === null && deg(p.vx || 0, p.vy || 0, stick[0], stick[1]) <= 10) head = Math.round((sim.state.t - t0) * 1000); }
    const e0 = ev.find((e) => e.t === 'cut' || e.t === 'hit' || e.t === 'miss');
    out.swingEnd.push(e0 ? Math.round((e0.at - t0) * 1000) : NaN); if (e0 && e0.t === 'cut') out.cut++; else if (e0) out.landed++;
    out.heading.push(head ?? NaN);
    // hand-back: let go out of reach of everything; once the hero has coasted to a stop, how long it stands before the
    // autobattle walks it on (from the moment the stick was let go)
    if (nearest() > fightOf(H).range + 0.25) {
      const tl = sim.state.t; let rest = null, walked = null;
      for (let k = 0; k < 40 && walked === null; k++) { const x0 = p.x, y0 = p.y; tick(null); const v = Math.hypot(p.vx || 0, p.vy || 0); if (rest === null) { if (v < 1e-6) rest = sim.state.t; continue; } if (Math.hypot(p.x - x0, p.y - y0) > 1e-3) walked = sim.state.t; }
      out.handBack.push(walked !== null ? Math.round((walked - tl) * 1000) : NaN);
    }
    // arrival: push toward the nearest foe and hold 1.5 s: the first swing, from the push and from coming into reach
    const f = foes().sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
    if (f) {
      const n1 = H.atkN || 0, ta = sim.state.t; ev.length = 0; let first = null, inReach = null;
      for (let k = 0; k < 30; k++) { const dx = f.x - p.x, dy = f.y - p.y, dl = Math.hypot(dx, dy) || 1; tick([dx / dl, dy / dl]); if (inReach === null && nearest() <= fightOf(H).range + 0.25) inReach = sim.state.t; if (first === null && (H.atkN || 0) !== n1) first = sim.state.t; if (f.hp <= 0) break; }
      out.arrive.push(first !== null ? Math.round((first - ta) * 1000) : NaN); out.arriveReach.push(first !== null && inReach !== null ? Math.round((first - inReach) * 1000) : NaN);
      out.arriveBlows.push(ev.filter((e) => e.t === 'hit' || e.t === 'miss').length);
    }
    for (let k = 0; k < 30; k++) tick(null);   // a breath of autobattle
  }
  return out;
}
const fmt = (a) => { const v = a.filter(Number.isFinite); return `${v.length ? `median ${med(v)} ms, worst ${Math.max(...v)} ms` : '—'}${v.length < a.length ? ` (${a.length - v.length} never)` : ''}`; };
for (const on of [false, true]) {
  const o = run(on);
  console.log(`${on ? 'rules on ' : 'rules off'} · ${CLS} L${LV} in an L${RL} room · ${o.heading.length} reversals mid-swing`);
  console.log(`  the swing over (its blow, or cut): ${fmt(o.swingEnd)} · ${o.landed} blows landed, ${o.cut} cut`);
  console.log(`  heading within 10° of the stick: ${fmt(o.heading)}`);
  console.log(`  hand-back (let go, nothing in reach, until it walks on): ${fmt(o.handBack)} over ${o.handBack.length}`);
  console.log(`  arrival (stick at a foe, held 1.5 s): first swing ${fmt(o.arrive)} from the push, ${fmt(o.arriveReach)} from coming into reach · blows while held ${o.arriveBlows.reduce((a, b) => a + b, 0)} over ${o.arrive.length}`);
}
