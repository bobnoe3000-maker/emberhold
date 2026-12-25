// motion.mjs — the figures' motion measured and filmed, before and after ?motion=arpg (docs/arpg-motion-proposal.md):
// each scene played on the manual clock at 60 fps, the same sim on both pages (the prototype is presentation only, so the
// two line up frame for frame), with a trace of the figures (Luminati's own models, world.js __lumFigs) and, with --video,
// a frame every 1/fps s of the phone's 390 × 844 at --dpr, side by side and labelled, made into an H.264 MP4.
//
//   node tools/capture/motion.mjs [run,fight,deaths,idle | all] [--video] [--fps 30] [--dpr 2] [--secs N] [--base url]
//        [--after a=b] [--label text] [--out dir] [--query a=b] [--quality high|low] [--sheet] [--modes before,after] [--remeasure] [--burst from:step:n[:x,y,w,h] --name n]
//
// The scenes: run (Thornwick's square: the hero steered east, reversed, turned, swept round a curve and let go), fight (the
// Old Barrows on the Stage: fighter, rogue and cleric at 4, their skills in play, against the Ashbound's pack, minions, a
// warrior, a crossbow and a caster), deaths (that fight close up round the party, cropped to the phone's frame at 2×), idle
// (the Stage's fight at 6 against crossbows and casters: the stances, aims and channels between blows).
// Out: <out>/<scene>-<mode>.json (the numbers), <out>/arpg-<scene>.mp4 (--video), <out>/<scene>-sheet.jpg (--sheet: burst
// frames side by side). The numbers, per mode:
//   turn: ms from the stick reversed (and turned 90°) until the model faces within 10° of the sim's heading; facing error
//     through the curve (mean, max, °) and how many distinct facings it showed;
//   pop: the largest turn of any of the hero's bones from one 60 fps frame to the next (°), its 99th percentile, at clip changes;
//   slip: a planted foot's drift along the floor, CSS px per stride (the hero's run);
//   impact: for each swing, the weapon hand's fastest moment (relative to the body) less the sim's blow (its 'hit' event), ms;
//     the share within ±25 ms; the strike's speed over the wind-up's (the median: above 1, the blow is the swing's snap).
// --after a=b: what the second page is, in place of motion=arpg (look=life: the AAA look's motion, docs/aaa-look-proposal.md),
// --label its name on the film; the first page is always the game as it ships (look=classic, motion=classic). Four scenes at
// the phone's whole frame, for those films: walk (Thornwick, down the road and back, turning), land (the Vale's overland: the
// camera's lead), gust (5 s stood among the Greenwood's trees: the wind crossing), square (10 s stood in the square at dusk), boss (a boss comes on, and falls).
// And spells: a mage, a cleric and a fighter
// with their loudest skills in play, close up (look=fx).
// Needs ?dev (localhost): it serves the repo itself unless --base is given.
import { createServer } from 'node:http';
import { readFile, mkdir, writeFile, rm } from 'node:fs/promises';
import { join, extname, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { chromium } from 'playwright';
import { modelsIn, quality } from './page.mjs';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; }, has = (k) => args.includes(k);
const SCENES = (args[0] && !args[0].startsWith('--') ? args[0] : 'all') === 'all' ? ['run', 'fight', 'deaths', 'idle', 'dodge', 'creatures'] : args[0].split(',');
const MODES = opt('--modes', 'before,after').split(','), FPS = +opt('--fps', 30), DPR = +opt('--dpr', 2), VIDEO = has('--video'), SHEET = has('--sheet'), QUERY = opt('--query', ''), AFTER = opt('--after', 'motion=arpg'), QUALITY = opt('--quality', ''), LABEL = opt('--label', `?${AFTER}`);
const OUT = resolve(opt('--out', join(ROOT, 'tools/capture/out/motion'))), FFMPEG = process.env.FFMPEG || '/usr/bin/ffmpeg';
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json', '.bin': 'application/octet-stream' };
let srv = null, base = opt('--base');
if (!base) {
  srv = createServer(async (req, res) => {
    const p = normalize(join(ROOT, decodeURIComponent(req.url.split('?')[0])));
    if (!p.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
    try { const b = await readFile(p); res.writeHead(200, { 'Content-Type': MIME[extname(p)] || 'application/octet-stream' }); res.end(b); } catch { res.writeHead(404); res.end(); }
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${srv.address().port}`;
}
await mkdir(OUT, { recursive: true });

// each scene: its page, its length, how it's set up and steered, and (deaths) the crop round the action
const W = 390, H = 844;
// (the Ashbound's pack, as the Old Barrows' waves bring it: minions and a warrior at the front, a crossbow and a caster
// behind; its elite the warrior. The Stage's foes= keeps the room's waves to these: a pack, not the floor's hall)
const ASHBOUND = 'foes=minion,rogue,mage,warrior';
const S = {
  run: { q: 'scene=town', secs: 7.5, crop: [W / 2, H / 2], hero: true },
  fight: { q: `scene=stage&show=fx&site=barrows&floor=0&room=big&lv=4&${ASHBOUND}&quiet=0`, secs: 13, warm: 3 },
  deaths: { q: `scene=stage&show=fx&site=barrows&floor=0&room=big&lv=4&${ASHBOUND}&quiet=0`, secs: 10, warm: 5, crop: [W / 2, H / 2] },
  idle: { q: 'scene=stage&show=fx&site=barrows&floor=0&room=big&lv=6&foes=rogue,mage,rogue,mage,minion', secs: 9, warm: 3 },
  // (phase 2 and 5) the company stepping out of the Wickwife's tells (the Lampdream's dread, the Stage's foes=: tells
  // from 5 s in); the code-built creatures and the golem taking blows and falling, close up
  dodge: { q: 'scene=stage&show=fx&site=barrows&floor=0&room=big&lv=12&foes=wickwife&quiet=0', secs: 10, warm: 3, crop: [W / 2, H / 2] },
  creatures: { q: 'scene=stage&show=fx&site=barrows&floor=0&room=big&lv=6&foes=golem,rat,spider&quiet=0', secs: 10, warm: 3, crop: [W / 2, H / 2] },
  // (the AAA look's effects) a mage, a cleric and a fighter at 24 with their loudest in play, close up
  spells: { q: 'scene=stage&show=fx&site=barrows&floor=0&room=big&lv=24&skill=firebolt,frost_nova,flare,arcane_ward,consecrate,judgement,cleave', secs: 12, warm: 1.5, crop: [W / 2, H / 2] },
  walk: { q: 'scene=town&tod=dusk', secs: 9, hero: true, stick: 'walk' },
  land: { q: 'scene=overland&region=vale&tod=dusk', secs: 9, hero: true, stick: 'walk' },
  gust: { q: 'scene=overland&region=greenwood&tod=day', secs: 5, warm: 1, at: [125, 105] },
  square: { q: 'scene=town&tod=dusk', secs: 10, warm: 1 },
  boss: { q: 'scene=stage&show=fx&site=barrows&floor=1&room=big&lv=5&boss=quartermaster&quiet=0', secs: 11, warm: 0, fell: 6.5 },
};
// the run's stick, in the sim's axes (+x, +y: screen right-down and left-down): [from s, to s, x, y] (a curve: a turning stick)
const R2 = Math.SQRT1_2;
// (walk: off along the road, back on itself, a square turn, round a wide curve, stop, a short step on)
const WALK = [[0.6, 2.2, R2, -R2], [2.2, 3.6, -R2, R2], [3.6, 4.6, -R2, -R2], [4.6, 7, 'curve'], [7.8, 8.3, R2, R2], [8.3, 99, 0, 0]];
const STICK = [[0.5, 1.4, R2, -R2], [1.4, 2.4, -R2, R2], [2.4, 3.1, -R2, -R2], [3.1, 4.9, 'curve'], [4.9, 99, 0, 0]];

const deg = (r) => (r * 180) / Math.PI, angDiff = (a, b) => { let d = a - b; d -= 2 * Math.PI * Math.round(d / (2 * Math.PI)); return Math.abs(d); };
const pct = (a, q) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(q * s.length))]; };
const r1 = (x) => (x == null ? null : Math.round(x * 10) / 10);
// --burst from:step:n[:x,y,w,h] [--name n]: a burst sheet from the last run's frames (no browser): n frames from `from`, every
// `step`, cropped to that box of the frame (device px), before over after → <out>/<scene>-<name>.jpg
if (opt('--burst')) {
  const [f0, step, n, box] = opt('--burst').split(':'), crop = box ? (([x, y, w, h]) => `crop=${w}:${h}:${x}:${y},`)(box.split(',')) : '', ins = [], fl = []; let k = 0;
  for (const m of ['before', 'after']) for (let i = 0; i < +n; i++) { ins.push('-i', join(OUT, `frames-${SCENES[0]}-${m}`, `${String(+f0 + i * +step).padStart(4, '0')}.jpg`)); fl.push(`[${k}:v]${crop}scale=-2:420[s${k}]`); k++; }
  const row = (o) => Array.from({ length: +n }, (_, i) => `[s${o + i}]`).join('') + `hstack=inputs=${n}`, out = join(OUT, `${SCENES[0]}-${opt('--name', 'burst')}.jpg`);
  execFileSync(FFMPEG, ['-y', '-loglevel', 'error', ...ins, '-filter_complex', `${fl.join(';')};${row(0)}[a];${row(+n)}[b];[a][b]vstack=inputs=2`, '-frames:v', '1', '-q:v', '4', out]);
  console.log('→', out); if (srv) srv.close(); process.exit(0);
}
// --remeasure: the numbers again from the traces the last run saved (no browser)
if (has('--remeasure')) {
  for (const scene of SCENES) { const r = {}; for (const mode of ['before', 'after']) { try { r[mode] = measure(scene, JSON.parse(await readFile(join(OUT, `${scene}-${mode}.trace.json`), 'utf8'))); } catch { r[mode] = null; } } console.log(scene, JSON.stringify(r)); }
  if (srv) srv.close(); process.exit(0);
}
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const summary = {};
for (const scene of SCENES) {
  const sc = S[scene]; if (!sc) { console.log('no scene', scene); continue; }
  const secs = +opt('--secs', sc.secs), res = {};
  for (const mode of ['before', 'after']) {
    // (--modes after: only that page this run, the other's numbers from its last run's file, its frames as they are)
    if (!MODES.includes(mode)) { const j = JSON.parse(await readFile(join(OUT, `${scene}-${mode}.json`), 'utf8')); delete j.trace; delete j.url; res[mode] = { errors: [], ...j }; continue; }
    const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: DPR });
    const errs = []; page.on('pageerror', (e) => errs.push(String(e))); await quality(page, QUALITY);
    const url = `${base}/index.html?dev&manual&notitle&${sc.q}${mode === 'after' ? '&' + AFTER : '&look=classic&motion=classic'}${QUERY ? '&' + QUERY : ''}`;
    await page.goto(url);
    await page.waitForFunction(() => typeof globalThis.__frame === 'function' && globalThis.__sim, null, { timeout: 180000 });   // (__lumFigs: once Luminati's module is in, frames driven)
    // settled: the level built, the figures' models in (their keys posed), the stage's fight set up. On frames of no time
    // (__frame(0): drawn, no tick), so both pages start from the same sim however long their loads took: the Stage sets its
    // fight up when its fetch comes back, and a tick before that would put one page's fight ahead of the other's
    console.log(`  ${scene} ${mode}: loading`);
    for (let i = 0; i < 900; i++) {
      const ok = await page.evaluate((stage) => { globalThis.__lumDraw = false; for (let k = 0; k < 4; k++) globalThis.__frame(0);   // (stepped, not drawn: hybrid.js; a town's frame in software GL is most of a second)
       
        const lvl = !globalThis.__renderer.transiting && (!globalThis.__world3d || globalThis.__world3d.world?.stats.level >= 1);
        const h = globalThis.__lumFigs && globalThis.__figKeyOf && globalThis.__lumFigs.figs.get(globalThis.__figKeyOf(globalThis.__sim.state.party[0]));
        return lvl && !!h && h.drawn && (!stage || (globalThis.__stage && globalThis.__stage.ready)); }, sc.q.includes('stage'));
      if (ok) break; await page.waitForTimeout(100);
    }
    for (let k = 0; k < 6; k++) { await page.evaluate(() => { for (let q = 0; q < 20; q++) globalThis.__frame(0); }); await page.waitForTimeout(400); }   // (the models of all in)
    await modelsIn(page);
    await page.evaluate(() => { globalThis.__lumDraw = true; for (let q = 0; q < 3; q++) globalThis.__frame(0); globalThis.__lumDraw = false; });   // (drawn a few times: the programs compiled, the figures' first)   // (the models of all in)
    // (the run: the hero set down on the open cobbles west of the square's middle, (53, 58) in Thornwick, so the stick's
    // figure stays in front of every house: from the middle, (60, 60), its first run went behind the Crossed Keys)
    if (scene === 'run') await page.evaluate(async () => { const sim = globalThis.__sim, { isWalkable } = await import('/src/sim/world.js'), f = { x: 53, y: 58 }, P = sim.state.player;
      let best = null; for (let r = 0; r < 8 && !best; r++) for (let a = 0; a < 16 && !best; a++) { const x = f.x + 0.5 + r * Math.cos(a * Math.PI / 8), y = f.y + 0.5 + r * Math.sin(a * Math.PI / 8); if (isWalkable(sim.world, x, y)) best = { x, y }; }
      if (best) { P.x = P.px = best.x; P.y = P.py = best.y; } for (let k = 0; k < 90; k++) globalThis.__frame(1000 / 60); });
    if (sc.at) await page.evaluate(([x, y]) => { const P = globalThis.__sim.state.player; P.x = P.px = x; P.y = P.py = y; for (let k = 0; k < 90; k++) globalThis.__frame(1000 / 60); }, sc.at);
    if (sc.warm) await page.evaluate((n) => { for (let k = 0; k < n; k++) globalThis.__frame(1000 / 60); }, Math.round(sc.warm * 60));
    // the trace's hooks: the sim's blows, the hero's bones before
    await page.evaluate(() => {
      const T = (globalThis.__mt = { f: 0, hits: [], rows: [], pops: [], prevQ: null });
      globalThis.__sim.bus.on('combat', (e) => { if (e.t === 'hit') T.hits.push({ f: T.f, x: e.x, y: e.y, ax: e.ax, ay: e.ay, heavy: !!e.heavy }); });
    });
    const frames = Math.round(secs * FPS), per = Math.round(60 / FPS), dir = join(OUT, `frames-${scene}-${mode}`);
    if (VIDEO || SHEET) { await rm(dir, { recursive: true, force: true }); await mkdir(dir, { recursive: true }); }
    const stats0 = await page.evaluate(() => globalThis.__lumFigs.stats());
    for (let fi = 0; fi < frames; fi++) {
      const shot = await page.evaluate(({ per, t0, steer, crop, hero, label, want, W, H, fell }) => {
        const sim = globalThis.__sim, T = globalThis.__mt, F = globalThis.__lumFigs.figs, K = globalThis.__figKeyOf;
        const STICK = steer;
        if (fell && t0 >= fell) for (const e of sim.world.enemies || []) if (e.boss && e.hp > 0) e.hp = Math.min(e.hp, 4);   // (dev, the film's: his last blow due now, on both pages)
        for (let k = 0; k < per; k++) {
          const t = (t0 * per + k) / 60;
          if (STICK) { let v = null; for (const [a, b, x, y] of STICK) if (t >= a && t < b) { if (x === 'curve') { const q = (t - a) / (b - a), an = -Math.PI * 0.75 + q * Math.PI * 1.5; v = [Math.cos(an), Math.sin(an)]; } else if (x || y) v = [x, y]; }
            if (v) sim.commands.push({ type: 'move', x: v[0], y: v[1] }); }
          globalThis.__frame(1000 / 60); T.f++;
          { const L = globalThis.__lumFigs.stats().life; if (L) { T.life = T.life || { ms: 0, capes: 0, held: 0, scattered: 0 }; T.life.ms += L.ms; T.life.capes += L.capes; T.life.held += L.held; T.life.scattered = Math.max(T.life.scattered, L.scattered); } }   // (look=life: its own work a frame)
          // the figures: the hero's facing, feet, hand and bones; every fighter's hand and the sim's counters
          const p = sim.state.player, H0 = sim.state.party[0], hf = F.get(K(H0));
          const bone = (f, n) => { const b = f && f.bones.find(([q]) => q.name === n); if (!b) return null; const e = b[0].matrixWorld.elements; return [e[12], e[13], e[14]]; };
          // a pop: a bone's turn this frame against its turn the frame before (° — a smooth clip turns about as much each
          // frame, a hard cut turns at once), the largest of the hero's bones
          let pop = 0, dmax = 0;
          if (hf) { const q = hf.bones.map(([b]) => [b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w]), dd = [];
            if (T.prevQ) for (let i = 0; i < q.length; i++) { const a = q[i], b = T.prevQ[i]; const d = 2 * Math.acos(Math.min(1, Math.abs(a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]))) * 180 / Math.PI; dd.push(d); dmax = Math.max(dmax, d); if (T.prevD) pop = Math.max(pop, Math.abs(d - T.prevD[i])); }
            T.prevQ = q; T.prevD = dd.length ? dd : null; }
          const units = [], BL = globalThis.__fxBlades, tells = (sim.battle && sim.battle.tells) || [];
          for (const u of [...sim.state.party, ...(sim.world.enemies || [])]) { if (u.x === undefined) continue; const f = F.get(K(u)); const h = bone(f, 'handslot.r') || bone(f, 'handslotr');
            // (phase 2) the trail's blade as drawn this frame against the model's own blade this frame (its hand's latest
            // sample, world.js handFigure): the angle between them on the screen, °
            let blade = null; const b = BL && BL.get(u), Hh = f && f.hand;
            if (b && Hh && Hh.n) { const o = ((Hh.i - 1 + Hh.N) % Hh.N) * 5, B = Hh.buf, ax = B[o] - B[o + 2], ay = B[o + 1] - B[o + 3], dx = b[0] - b[2], dy = b[1] - b[3];
              if (Math.hypot(ax, ay) > 1 && Math.hypot(dx, dy) > 0.3) { let d = Math.atan2(ay, ax) - Math.atan2(dy, dx); d -= 2 * Math.PI * Math.round(d / (2 * Math.PI)); blade = Math.abs(d) * 180 / Math.PI; } }
            const inT = tells.some((t) => !t.done && Math.hypot(u.x - t.x, u.y - t.y) < t.r);
            units.push({ id: u.id ?? 'h', kind: u.kind || u.cls || '', x: u.x, y: u.y, atkN: u.atkN || 0, k: u.atkKind || '', hp: u.hp, hand: h, root: f ? [f.root.position.x, f.root.position.y, f.root.position.z] : null, vis: !!(f && f.root.visible),
              off: f && f.dbx !== undefined ? Math.hypot(f.root.position.x - f.dbx, f.root.position.z - f.dbz) : 0, clips: f && f.dmo ? f.dmo.L.slice(0, f.dmo.n).map((l) => l.c).join('|') : '', blade, moving: !!u.moving, inT, cd: u.cd }); }
          const [sx0, sy0] = globalThis.__renderer.screenAt(p.x, p.y), [sx1, sy1] = globalThis.__renderer.screenAt(p.x + 1, p.y);
          T.rows.push({ f: T.f, t: sim.state.t, moving: !!p.moving, vx: p.vx || 0, vy: p.vy || 0, yaw: hf ? hf.root.rotation.y : null, foot: hf ? [bone(hf, 'foot.l') || bone(hf, 'footl'), bone(hf, 'foot.r') || bone(hf, 'footr')] : null,
            root: hf ? [hf.root.position.x, hf.root.position.y, hf.root.position.z] : null, pop, dmax, pxTile: Math.hypot(sx1 - sx0, sy1 - sy0), units });
        }
        if (!want) return null;
        // the frame: every full-screen canvas, as the phone shows them, at the device's pixels (drawn in this task)
        globalThis.__lumDraw = true; globalThis.__frame(0); globalThis.__lumDraw = false;
        const d = devicePixelRatio, cw = crop ? crop[0] : W, ch = crop ? crop[1] : H;
        let cx = W / 2, cy = H / 2;
        if (crop) { const pts = hero ? [globalThis.__renderer.screenAt(sim.state.player.x, sim.state.player.y)] : (sim.world.enemies || []).filter((e) => e.hp > 0 || e.dead > 0).map((e) => globalThis.__renderer.screenAt(e.x, e.y)).concat([globalThis.__renderer.screenAt(sim.state.player.x, sim.state.player.y)]);
          const mx = pts.reduce((s, q) => s + q[0], 0) / pts.length, my = pts.reduce((s, q) => s + q[1], 0) / pts.length; const k = hero ? 0.12 : 0.08; T.cx = T.cx == null ? mx : T.cx + (mx - T.cx) * k; T.cy = T.cy == null ? my : T.cy + (my - T.cy) * k; cx = T.cx; cy = T.cy - 30; }
        const c = document.createElement('canvas'); c.width = Math.round(cw * d * (crop ? 2 : 1)); c.height = Math.round(ch * d * (crop ? 2 : 1));
        const z = crop ? 2 : 1, g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height);
        for (const cv of document.querySelectorAll('canvas')) { const st = getComputedStyle(cv), r = cv.getBoundingClientRect(); if (cv === c || st.display === 'none' || r.width * r.height < innerWidth * innerHeight * 0.5) continue;
          g.drawImage(cv, (r.left - (cx - cw / 2)) * d * z, (r.top - (cy - ch / 2)) * d * z, r.width * d * z, r.height * d * z); }
        g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(0, 0, c.width, 30 * d); g.fillStyle = label === 'before' ? '#e8e0d0' : '#ffd27a'; g.font = `600 ${16 * d}px sans-serif`; g.textBaseline = 'middle';
        g.fillText(label, 10 * d, 15 * d); g.textAlign = 'right'; g.fillStyle = '#e8e0d0'; g.fillText(`${(t0 * per / 60).toFixed(2)} s`, c.width - 10 * d, 15 * d);
        return c.toDataURL('image/jpeg', 0.9);
      }, { per, t0: fi, steer: scene === 'run' ? STICK : sc.stick ? WALK : null, fell: sc.fell ? Math.round(sc.fell * FPS) : 0, crop: sc.crop || null, hero: !!sc.hero, label: mode === 'before' ? 'before' : LABEL, want: VIDEO || SHEET, W, H });
      if (shot) await writeFile(join(dir, `${String(fi).padStart(4, '0')}.jpg`), Buffer.from(shot.split(',')[1], 'base64'));
      if (fi % 60 === 0) console.log(`  ${scene} ${mode} ${fi}/${frames} ${new Date().toISOString().slice(11, 19)}`);
    }
    const T = await page.evaluate(() => ({ rows: globalThis.__mt.rows, hits: globalThis.__mt.hits, life: globalThis.__mt.life || null }));
    await writeFile(join(OUT, `${scene}-${mode}.trace.json`), JSON.stringify(T));
    const st1 = await page.evaluate(() => globalThis.__lumFigs.stats());
    res[mode] = { ...measure(scene, T), samplesPerFrame: +((st1.samples - stats0.samples) / T.rows.length).toFixed(2), poseMsPerFrame: +((st1.ms - stats0.ms + (st1.oldMs || 0) - (stats0.oldMs || 0)) / T.rows.length).toFixed(3),
      ...(T.life ? { life: { msPerFrame: +(T.life.ms / T.rows.length).toFixed(3), capes: +(T.life.capes / T.rows.length).toFixed(1), held: +(T.life.held / T.rows.length).toFixed(1), scattered: T.life.scattered } } : {}),
      posedPerFrame: +((st1.samples - stats0.samples ? 0 : 0) + ((st1.oldN || 0) - (stats0.oldN || 0)) / T.rows.length).toFixed(2), errors: errs.slice(0, 5) };
    await writeFile(join(OUT, `${scene}-${mode}.json`), JSON.stringify({ url, ...res[mode], trace: T.rows.map((r) => ({ f: r.f, t: r.t, yaw: r.yaw, pop: +r.pop.toFixed(2), vx: r.vx, vy: r.vy })) }));
    await page.close();
  }
  summary[scene] = { before: strip(res.before), after: strip(res.after) };
  // the two pages ran the same sim (the prototype is presentation only): at every tick both saw, every unit's place and
  // health the same. (A tick can come a frame later on one page than the other: the manual clock starts from each page's
  // own performance.now(), and three frames of 1000/60 ms meet a 50 ms tick exactly, so a rounding in the last bit, after
  // a hit-stop's hold, puts it on the next frame. `framesOff`: the most a tick came apart, in frames.)
  try {
    const A = JSON.parse(await readFile(join(OUT, `${scene}-before.trace.json`), 'utf8')).rows, B = JSON.parse(await readFile(join(OUT, `${scene}-after.trace.json`), 'utf8')).rows;
    const at = (R) => { const m = new Map(); R.forEach((r, i) => { const k = r.t.toFixed(4); if (!m.has(k)) m.set(k, { i, r }); }); return m; };
    const MA = at(A), MB = at(B); let worst = 0, ticks = 0, off = 0;
    for (const [k, a] of MA) { const b = MB.get(k); if (!b) continue; ticks++; off = Math.max(off, Math.abs(a.i - b.i));
      const m = new Map(b.r.units.map((u) => [u.id, u])); for (const u of a.r.units) { const v = m.get(u.id); worst = Math.max(worst, v ? Math.hypot(u.x - v.x, u.y - v.y) + Math.abs((u.hp || 0) - (v.hp || 0)) : 1e9); } }
    summary[scene].sameSim = { ticks, worst: +worst.toFixed(9), framesOff: off };
  } catch (e) { summary[scene].sameSim = String(e); }
  console.log(`\n${scene}:`, JSON.stringify(summary[scene], null, 1));
  if (VIDEO) {
    const mp4 = join(OUT, `arpg-${scene}.mp4`);
    execFileSync(FFMPEG, ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', join(OUT, `frames-${scene}-before`, '%04d.jpg'), '-framerate', String(FPS), '-i', join(OUT, `frames-${scene}-after`, '%04d.jpg'),
      '-filter_complex', '[0:v][1:v]hstack=inputs=2,scale=trunc(iw/2)*2:trunc(ih/2)*2[v]', '-map', '[v]', '-c:v', 'libx264', '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-crf', '23', '-preset', 'slow', '-movflags', '+faststart', mp4]);
    console.log('  →', mp4);
  }
  if (SHEET) {
    // burst frames: every 6th of the second third of the scene, before over after
    const pick = []; for (let k = 0; k < 6; k++) pick.push(Math.floor(Math.round(secs * FPS) * (0.35 + k * 0.05)));
    const ins = [], fl = []; let n = 0;
    for (const m of ['before', 'after']) for (const i of pick) { ins.push('-i', join(OUT, `frames-${scene}-${m}`, `${String(i).padStart(4, '0')}.jpg`)); fl.push(`[${n}:v]scale=-2:600[s${n}]`); n++; }
    const row = (o) => pick.map((_, k) => `[s${o + k}]`).join('') + `hstack=inputs=${pick.length}`;
    execFileSync(FFMPEG, ['-y', '-loglevel', 'error', ...ins, '-filter_complex', `${fl.join(';')};${row(0)}[a];${row(pick.length)}[b];[a][b]vstack=inputs=2`, '-frames:v', '1', '-q:v', '4', join(OUT, `${scene}-sheet.jpg`)]);
    console.log('  →', join(OUT, `${scene}-sheet.jpg`));
  }
}
await writeFile(join(OUT, 'summary.json'), JSON.stringify(summary, null, 1));
await browser.close(); if (srv) srv.close();

function strip(r) { const o = { ...r }; delete o.errors; if (r.errors.length) o.errors = r.errors.length; return o; }
/** the numbers from a trace */
function measure(scene, { rows, hits }) {
  const out = {};
  // (a frame next to one where nothing moved, a hit-stop's hold, is left out: the world stood still, then went on)
  const pops = rows.map((r, i) => (i > 1 && r.dmax > 0.05 && rows[i - 1].dmax > 0.05 && rows[i - 2].dmax > 0.05 ? r.pop : 0)).filter((x) => x > 0);
  out.pop = { max: r1(Math.max(0, ...pops)), p99: r1(pct(pops, 0.99)), p95: r1(pct(pops, 0.95)) };
  if (scene === 'run') {
    // the model's facing against the sim's heading: the model faces +z turned by its yaw; the sim's x, y are Luminati's x, z
    const err = (r) => { const sp = Math.hypot(r.vx, r.vy); if (sp < 2 || r.yaw == null) return null; return deg(angDiff(Math.atan2(Math.sin(r.yaw), Math.cos(r.yaw)), Math.atan2(r.vx, r.vy))); };
    const at = (s) => rows.findIndex((r) => r.f / 60 >= s);
    const settle = (s0) => { const i0 = at(s0); for (let i = i0; i < rows.length; i++) { const e = err(rows[i]); if (e !== null && e < 10 && rows.slice(i, i + 6).every((q) => (err(q) ?? 0) < 10)) return Math.round(((rows[i].f - rows[i0].f) / 60) * 1000); } return null; };
    out.turn = { reverseMs: settle(1.4), turn90Ms: settle(2.4) };
    const curve = rows.filter((r) => r.f / 60 >= 3.4 && r.f / 60 < 4.9), e = curve.map(err).filter((x) => x !== null);
    out.curve = { meanErr: r1(e.reduce((s, x) => s + x, 0) / Math.max(1, e.length)), maxErr: r1(Math.max(0, ...e)), facings: new Set(curve.map((r) => Math.round(deg(r.yaw ?? 0)))).size };
    // a planted foot's drift: each foot, while it's within 0.02 of its lowest over the run, its travel along the floor
    const run = rows.filter((r) => r.moving && Math.hypot(r.vx, r.vy) > 6 && r.foot && r.foot[0]);
    let slip = 0, dist = 0;
    for (const side of [0, 1]) { const lo = Math.min(...run.map((r) => r.foot[side][1] - r.root[1]));
      for (let i = 1; i < run.length; i++) { const a = run[i - 1], b = run[i]; if (b.f - a.f !== 1) continue; if (b.foot[side][1] - b.root[1] < lo + 0.025 && a.foot[side][1] - a.root[1] < lo + 0.025) slip += Math.hypot(b.foot[side][0] - a.foot[side][0], b.foot[side][2] - a.foot[side][2]) * 2 * b.pxTile; } }
    for (let i = 1; i < run.length; i++) if (run[i].f - run[i - 1].f === 1) dist += Math.hypot(run[i].root[0] - run[i - 1].root[0], run[i].root[2] - run[i - 1].root[2]) * 2;   // tiles
    const strides = dist / 4.5;
    out.slip = { pxPerStride: r1(slip / Math.max(1, strides)), strides: r1(strides) };
  } else {
    // each swing: from its atkN rising, the weapon hand's fastest moment (relative to the body) less its blow's 'hit' event
    const offs = { light: [], heavy: [] }, byId = new Map(), ratio = [];
    rows.forEach((r, i) => { for (const u of r.units) { let a = byId.get(u.id); if (!a) byId.set(u.id, (a = [])); a.push({ i, ...u }); } });
    for (const [, tr] of byId) for (let j = 1; j < tr.length; j++) {
      if (tr[j].atkN === tr[j - 1].atkN || tr[j].i !== tr[j - 1].i + 1) continue;
      const f0 = rows[tr[j].i].f, kind = tr[j].k === 'heavy' ? 'heavy' : 'light';
      // (its blow: the first 'hit' from where it stands, 3–30 frames on: a light blow lands 9, a heavy one 21, after the swing)
      const hit = hits.find((h) => h.f >= f0 + 3 && h.f <= f0 + 30 && Math.hypot(h.ax - tr[j].x, h.ay - tr[j].y) < 0.35); if (!hit) continue;
      let best = -1, bf = null, strike = 0, raise = 0;
      // (up to 6 frames past the blow: later, a flinch or a fall of the swinger's own is no part of this swing)
      for (let k = j + 1; k < tr.length && rows[tr[k].i].f <= hit.f + 6; k++) { const a = tr[k - 1], b = tr[k]; if (!a.hand || !b.hand || !a.root || !b.root || !b.vis) continue;
        const v = Math.hypot((b.hand[0] - b.root[0]) - (a.hand[0] - a.root[0]), (b.hand[1] - b.root[1]) - (a.hand[1] - a.root[1]), (b.hand[2] - b.root[2]) - (a.hand[2] - a.root[2])), f = rows[b.i].f;
        if (v > best) { best = v; bf = f - 0.5; }
        if (f > hit.f - 5 && f <= hit.f + 1) strike = Math.max(strike, v); else if (f <= hit.f - 5) raise = Math.max(raise, v); }
      if (bf !== null && best > 0.004) { offs[kind].push(((bf - hit.f) / 60) * 1000); if (raise > 0.002) ratio.push(strike / raise); }
    }
    const sm = (a) => (a.length ? { n: a.length, medianMs: Math.round(pct(a, 0.5)), p10: Math.round(pct(a, 0.1)), p90: Math.round(pct(a, 0.9)), meanAbs: Math.round(a.reduce((s, x) => s + Math.abs(x), 0) / a.length) } : null);
    // (and the strike against the wind-up: the hand's fastest in the 5 frames up to the blow over its fastest before them;
    // above 1, the blow is the swing's snap)
    // (phase 2) the trail's blade against the model's: every frame a trail was drawn for a figure with a held piece
    const bl = []; for (const r of rows) for (const u of r.units) if (u.blade != null) bl.push(u.blade);
    out.trail = bl.length ? { frames: bl.length, medianDeg: r1(pct(bl, 0.5)), p90Deg: r1(pct(bl, 0.9)), meanDeg: r1(bl.reduce((a, b) => a + b, 0) / bl.length) } : null;
    // (phase 2) the shooters and casters standing between shots in a fight: the share of those frames aimed or channelling
    const sh = [], RANGED = new Set(['rogue', 'mage', 'crossbow', 'hexer', 'acolyte', 'archer', 'cantor', 'furnacepriest', 'engineer']);
    for (const r of rows) for (const u of r.units) if (typeof u.id === 'number' && RANGED.has(u.kind) && u.hp > 0 && !u.moving && u.vis) sh.push(/Aiming|Spellcasting/.test(u.clips) ? 1 : 0);
    out.aim = sh.length ? { frames: sh.length, aimedShare: +(sh.reduce((a, b) => a + b, 0) / sh.length).toFixed(2) } : null;
    // (phase 2) the company in a tell, stepping out: the frames moving in one, and those rolling (a Dodge_ clip)
    let st = 0, dg = 0; for (const r of rows) for (const u of r.units) if (typeof u.id !== 'number' && u.inT && u.moving) { st++; if (/Dodge_/.test(u.clips)) dg++; }
    out.dodge = st ? { steppingFrames: st, rollingFrames: dg } : null;
    // (phase 5) each kind's shove off its sim spot as it takes blows: the most, in units (the shuffle's 0.0125 aside)
    const sv = {}; for (const r of rows) for (const u of r.units) if (typeof u.id === 'number' && u.hp > 0 && u.off > 0.02) sv[u.kind] = Math.max(sv[u.kind] || 0, +u.off.toFixed(3));
    out.shove = Object.keys(sv).length ? sv : null;
    out.impact = { light: sm(offs.light), heavy: sm(offs.heavy), strikeOverWindup: ratio.length ? +pct(ratio, 0.5).toFixed(2) : null, within25: (() => { const a = [...offs.light, ...offs.heavy]; return a.length ? +(a.filter((x) => Math.abs(x) <= 25).length / a.length).toFixed(2) : null; })() };
  }
  return out;
}
