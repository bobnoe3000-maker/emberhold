// figperf.mjs — what the figures cost in play (the character engine's measure; the owner, 2026-11-10: "evaluate
// performance as well - optimize without any visual quality degradation - especially in gameplay"). Before and after
// each step of docs/character-look-plan.md, the same numbers:
//   · draws and triangles a frame: every WebGL draw call counted at the context (drawElements / drawArrays and their
//     instanced forms), so every pass Luminati makes is in it, shadows and post included;
//   · frame time: the page's own requestAnimationFrame intervals, the median and the 95th percentile (real frames: the
//     game's loop, not the manual clock);
//   · the figures: how many stand as models, their meshes after compact and before, the JS heap.
// Scenes: the town square (the most figures at once) and a fight (the party and a wave in a Barrows room).
//   node tools/capture/figperf.mjs [--base url] [--secs 8] [--json out.json] [--query a=b] [--city [--allies N | --standins N]]
// (--standins N, C5: the city's real crowd, ?dev&standins=N (sim.standinsHeld), the sim's clock set to the middle of the
// day's part so they're about their routines; each scene also prints how many were in town, drawn, as models, with their
// shadows, as sprites, and the nameplates: renderer.js others)
// Software GL on a cloud box: compare runs on the same machine (a before and an after), not against a phone.
import { createServer } from 'node:http';
import { readFile, writeFile } from 'node:fs/promises';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const SECS = +opt('--secs', 8), OUT = opt('--json', null), QUERY = opt('--query', '');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.glb': 'model/gltf-binary', '.wasm': 'application/wasm' };
let srv = null, base = opt('--base');
if (!base) {
  srv = createServer(async (req, res) => {
    const p = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^([/\\])+/, '');
    try { const b = await readFile(join(ROOT, p || 'index.html')); res.writeHead(200, { 'content-type': MIME[extname(p)] || 'application/octet-stream' }); res.end(b); } catch { res.writeHead(404); res.end(); }
  });
  await new Promise((r) => srv.listen(0, r)); base = `http://localhost:${srv.address().port}`;
}

// counted at the context, before any script of the page's runs
const COUNT = () => {
  const c = { draws: 0, tris: 0 }; globalThis.__glCount = c;
  const tri = (mode, n, inst = 1) => { if (mode === 4) c.tris += (n / 3) * inst; else if (mode === 5 || mode === 6) c.tris += Math.max(0, n - 2) * inst; };
  for (const P of [globalThis.WebGL2RenderingContext, globalThis.WebGLRenderingContext].filter(Boolean).map((K) => K.prototype)) {
    for (const [name, f] of [['drawElements', (a) => tri(a[0], a[1])], ['drawArrays', (a) => tri(a[0], a[2])], ['drawElementsInstanced', (a) => tri(a[0], a[1], a[4])], ['drawArraysInstanced', (a) => tri(a[0], a[2], a[3])]]) {
      const o = P[name]; if (!o) continue;
      P[name] = function (...a) { c.draws++; f(a); return o.apply(this, a); };
    }
  }
};
const SCENES = [
  { name: 'town square', q: 'scene=town' },
  { name: 'barrows fight', q: 'scene=dungeon&site=barrows', fight: true },
];
// (--sites a,b: those dungeons' fights too, the kits' own floors among them: the perf pass, v1.146)
for (const s of (opt('--sites', '') || '').split(',').filter(Boolean)) SCENES.push({ name: `${s} fight`, q: `scene=dungeon&site=${s}`, fight: true });
// (--city: Solmere instead, docs/solmere-plan.md §10's gates: the Basin by the arrival and each service's door, by day;
// --allies N: N figures stood round the hero there, the party's own copied, while the stand-ins aren't drawn yet: C5)
const ALLIES = +opt('--allies', 0), STANDINS = opt('--standins', null), PACK = +opt('--pack', 0);
// (--standins N: the sim's clock set to the busiest moment of the day's part at each spot: the most of the crowd within 24
// tiles, found here from the pure crowd, sim/standins.js. --pack N: the worst case past any routine, N of the roster stood
// in rings 3–22 tiles round the hero, every tick (the sim's tick wrapped in the page, a measure only): the cap's 20)
const { createStandins, ROSTER } = await import('../../src/sim/standins.js');
const busiest = (x, y) => { if (STANDINS === null) return 0; const c = createStandins(undefined, { count: +STANDINS }); let best = [-1, 1350];
  for (let t = 905; t < 1795; t += 5) { const n = c.at(t, 0).filter((q) => Math.hypot(q.x - x - 0.5, q.y - y - 0.5) <= 24).length; if (n > best[0]) best = [n, t]; } return best[1]; };
if (args.includes('--city')) SCENES.splice(0, SCENES.length, ...[['the Basin', [206, 222]], ['the Lamphall', [127, 144]], ['the Palace Rooms', [276, 144]], ['the Mint Forge', [294, 221]], ['the Chandlery', [192, 318]], ['the Hospice', [145, 272]]]
  .map(([name, at]) => ({ name, q: `scene=city&tod=day&weather=clear${STANDINS !== null ? `&standins=${STANDINS}` : ''}`, at, t: busiest(at[0], at[1]) })));
// --dream (a PROTOTYPE, docs/dream-region-proposal.md): the Lampdream's preview land at four spots (its arrival on the lane,
// the green, the north houses and the orchard, the field's edge), the nightmares stood about it, against Thornwick's gate
if (args.includes('--dream')) SCENES.splice(0, SCENES.length, { name: 'Thornwick (the gate)', q: 'scene=town&tod=day&weather=clear' },
  ...[['Stillhome: the arrival', [10, 81]], ['Stillhome: the lane', [30, 78]], ['Stillhome: the green', [62, 70]], ['Stillhome: the north houses', [64, 54]], ['Stillhome: the orchard', [72, 30]], ['Stillhome: the field edge', [104, 64]]]
    .map(([name, at]) => ({ name, q: 'scene=overland&region=dream&tod=day&weather=clear', at })));
const b = await chromium.launch();
const out = [];
for (const S of SCENES) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 }), p = await ctx.newPage();
  await p.addInitScript(COUNT); p.setDefaultTimeout(240000);
  await p.goto(`${base}/index.html?dev&notitle&world=on&${S.q}${QUERY ? '&' + QUERY : ''}`);
  await p.waitForFunction(() => globalThis.__world3d?.world?.stats?.level, null, { timeout: 240000 });
  if (S.fight) await p.evaluate(() => {   // the party into the middle of the floor's first room past the entrance: the fight starts
    const sim = globalThis.__sim, L = sim.world.level, r = L.rooms.find((q) => q !== L.entrance), pl = sim.state.player;
    let best = null, bd = 1e9; for (const [k, c] of L.cells) { if (c.kind !== 'floor' || c.room !== r.id) continue; const [x, y] = k.split(',').map(Number), d = Math.hypot(x - r.cx, y - r.cy); if (d < bd) { bd = d; best = [x, y]; } }
    pl.x = pl.px = best[0] + 0.5; pl.y = pl.py = best[1] + 0.5;
    for (const m of sim.state.party) m.hp = 1e6;                                  // (standing all through the measure)
  });
  if (S.at) await p.evaluate(([x, y, n, t, pack, roster]) => {
    const sim = globalThis.__sim, P = sim.state.player; P.x = P.px = x + 0.5; P.y = P.py = y + 0.5; P.want = null;
    if (t) { sim.state.t = t; sim.tick(); }
    if (pack) { const tick = sim.tick, fake = roster.slice(0, pack).map((r, i) => { const a = i * 2.4, rr = 3 + (i * 19) / pack, q = { x: x + 0.5 + Math.cos(a) * rr, y: y + 0.5 + Math.sin(a) * rr };
      return { id: r.id, name: r.name, cls: r.cls, level: r.band[0], x: q.x, y: q.y, px: q.x, py: q.y, moving: false, fx: 1, fy: 1, act: 'stand', station: '', place: '', emote: '', company: r.company, standin: true }; });
      sim.tick = () => { tick(); sim.world.standins = fake; }; sim.world.standins = fake; }
    const proto = sim.state.party[0]; sim.world.allies = [];
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, r = 4 + (i % 3) * 3; sim.world.allies.push({ ...JSON.parse(JSON.stringify(proto)), id: 'stand' + i, x: x + Math.cos(a) * r, y: y + Math.sin(a) * r * 0.8, px: x + Math.cos(a) * r, py: y + Math.sin(a) * r * 0.8, hp: 100, down: false }); }
  }, [...S.at, ALLIES, S.t || 0, PACK, ROSTER.map((r) => ({ id: r.id, name: r.name, cls: r.cls, band: r.band, company: r.company }))]);
  // every figure in view stood as a model (or a minute): what's measured is the models, not the sprites they replace
  await p.waitForFunction(() => { const s = globalThis.__world3d?.world?.stats; return s && s.actors > 0 && s.models + (s.far || 0) >= s.actors; }, null, { timeout: 120000 }).catch(() => null);   // (C5: the far band stands as sprites)
  await p.waitForTimeout(1500);
  const m = await p.evaluate((secs) => new Promise((done) => {
    const c = globalThis.__glCount, frames = []; let last = performance.now(), d0 = c.draws, t0 = c.tris;
    const t1 = performance.now() + secs * 1000;
    const tick = (now) => {
      frames.push({ dt: now - last, draws: c.draws - d0, tris: c.tris - t0 }); last = now; d0 = c.draws; t0 = c.tris;
      if (now < t1) requestAnimationFrame(tick); else {
        const f = frames.slice(2), q = (a, k) => { const s = a.map((x) => x[k]).sort((x, y) => x - y); return s[Math.floor(s.length * 0.5)]; }, p95 = (a) => { const s = a.map((x) => x.dt).sort((x, y) => x - y); return s[Math.floor(s.length * 0.95)]; };
        const st = globalThis.__world3d.world.stats;
        done({ frames: f.length, msMedian: Math.round(q(f, 'dt') * 10) / 10, ms95: Math.round(p95(f) * 10) / 10, draws: q(f, 'draws'), tris: Math.round(q(f, 'tris')),
          actors: st.actors, models: st.models, meshes: st.modelMeshes, meshesBefore: st.modelMeshesBefore, names: st.modelNames,
          heapMB: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null, figErr: st.figErr || null, fight: !!globalThis.__sim.battle,
          far: st.far, culled: st.culled, shadowless: st.shadowless, ...(globalThis.__sim.world.city ? { others: globalThis.__renderer.others } : {}) });
      }
    };
    requestAnimationFrame(tick);
  }), SECS);
  out.push({ scene: S.name, ...m }); console.log(S.name.padEnd(14), JSON.stringify(m));
  await ctx.close();
}
await b.close(); if (srv) srv.close();
if (OUT) await writeFile(OUT, JSON.stringify(out, null, 2));
