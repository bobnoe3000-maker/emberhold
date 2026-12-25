// rig.mjs — many shots of the game fast: one page a renderer, every scene, floor and hour reached inside it.
//
// The owner (2026-11-01): "Can you rig up something to speed up the time so you can take shots faster?" Measured on the
// cloud box (4 cores, software GL), a shot by tools/dungeon/capture.mjs cost minutes. A frame is only 5–7 ms. The time
// went on:
//   · a page load and a level built from nothing for every shot: 15–25 s (Luminati boots its whole game);
//   · Playwright's screenshot: 6–7 s, and it timed out at 3 min when the box was busy;
//   · a round trip from node into the page for every frame (~160 ms), hundreds of them while a level built.
// So the rig keeps one page open for each renderer and moves the sim between worlds with restore (a floor or a town in
// about 3 s). It holds each hour with the dev hook __tod, with no reload. It drives every frame inside the page,
// yielding to the page's own tasks so its fetches and builds go on. It takes the picture by drawing the page's canvases
// onto one, in the frame's own task (Luminati's canvas keeps no buffer). Both renderers run side by side, a browser
// each. A shot with `hud` is a Playwright screenshot after all, with the top bar and cards.
//
//   node tools/capture/rig.mjs [preset|shots.json] [--out dir] [--dpr 1|2]
//                              [--base http://localhost:8080] [--sheet] [--settle 40] [--time N (each shot's frame time, ms, the median of N)]
//                              [--quality high|low] [--query look=aaa&motion=arpg]
// --quality: the menu's Quality, from the page's first line (low: what the owner's phone starts on; a plain browser gets
// high; a shot's own "set": { "quality": … } wins). --query: more of the page's flags.
// Each shot waits, its clock held, till everyone in view stands as his model (page.mjs modelsIn): shot in the frames that
// asked for them, figures were their fallback sprites, or a name plate and a ring over nobody (2026-12-24).
//
// presets: solmere (the city: the arrival at each hour, the Basin, each service's door, the Muster Yard, a gate, the Long Quay out through the breach), vale-rooms (every space of the Vale's authored dungeon floors, at: "part:<id>"), vale (the Hollow Vale for art critic pass 19: Thornwick and the Vale at each hour, a fighting room on six
// dungeon floors), vale-hours, vale-dungeons, smoke (one of each). A shots file is a JSON array of
//   { "name": "barrows-f1", "scene": "dungeon", "site": "barrows", "floor": 1, "region": "vale",
//     "tod": "dusk", "crop": [w, h] (CSS px round what "at" stood by: a chest), "flags": { id: true } (the story as of the shot: set before it settles), "done": [quest id, …] (given as done, the world built again), "at": "room" | "medium" | "entrance" | "spawn" | "chest" | "part:<plan space id>[@dx,dy]" | [x, y], "hud": false, "bright": 1.2 }
// (bright: Luminati's brightness on top of the Vale's grade, world.js settings({ bright }); 1 when left out. set: any
// other world.js settings for the shot, e.g. { "figLit": 1.2 }. --stats: each shot's world.js stats in the log)
// Out: <out>/<renderer>/<name>.png, and with --sheet <out>/sheet.jpg (a row a shot, a column a renderer). With no
// --base it serves the repo itself. Needs ?dev, so localhost only, as every dev hook.
import { createServer } from 'node:http';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { join, extname, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { modelsIn, quality, withQuery } from './page.mjs';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const flag = (k) => args.includes(k);
const WHAT = args[0] && !args[0].startsWith('--') ? args[0] : 'smoke';
// (Luminati only since 2026-11-09, docs/luminati-only-cleanup.md: --renderer is gone. The URL still says
// &renderer=luminati, so a --base checkout from before draws on Luminati too, for a before and an after)
const RENDERERS = ['luminati'];
const QUERY = opt('--query', ''), QUALITY = opt('--quality', '');
const OUT = resolve(opt('--out', join(ROOT, 'tools/capture/out/rig'))), DPR = +opt('--dpr', 1), SETTLE = +opt('--settle', 40), TIME = +opt('--time', 0);
const HOURS = ['dawn', 'day', 'dusk', 'night'];
const FLOORS = [['barrows', 0], ['barrows', 1], ['wickham_keep', 0], ['wickham_keep', 1], ['sunken_chapel', 0], ['sunken_chapel', 1]];   // (the Vale's six floors, two a dungeon: plans.js)
// every space of the Vale's authored floors (plans.js), by its part id: the dressing pass's before and after
const { PLANS } = await import('../../src/sim/plans.js');
const ROOMS = Object.values(PLANS).flatMap((pl) => pl.floors.flatMap((f, floor) => f.spaces.map((sp) => ({ name: `${pl.site}-f${floor}-${sp.id}`, scene: 'dungeon', site: pl.site, floor, region: 'vale', tod: 'dusk', at: 'part:' + sp.id }))));
const PRESETS = {
  'vale-rooms': ROOMS,
  'vale-hours': ['town', 'overland'].flatMap((scene) => HOURS.map((tod) => ({ name: `${scene}-${tod}`, scene, region: 'vale', tod, at: 'spawn' }))),
  'vale-dungeons': FLOORS.map(([site, floor]) => ({ name: `${site}-f${floor}`, scene: 'dungeon', site, floor, region: 'vale', tod: 'dusk', at: 'room' })),
  smoke: [{ name: 'town-day', scene: 'town', region: 'vale', tod: 'day', at: 'spawn' }, { name: 'barrows-f0', scene: 'dungeon', site: 'barrows', floor: 0, tod: 'dusk', at: 'room' }],
};
PRESETS.vale = [...PRESETS['vale-hours'], ...PRESETS['vale-dungeons']];
// (Solmere, docs/solmere-plan.md C2: the arrival by the coach stand at each hour, the Basin, each service's door (the hero
// two tiles out on its forecourt), the Muster Yard, the Quarry Gate from inside and the Long Quay out through the breach)
{ const C = { scene: 'city', region: 'reach' }, door = (id, x, y, dx = 0, dy = 2) => ({ name: `solmere-${id}`, ...C, tod: 'day', at: [x + 0.5 + dx, y + 0.5 + dy] });
  PRESETS.solmere = [...HOURS.map((tod) => ({ name: `solmere-arrival-${tod}`, ...C, tod, at: [206.5, 222.5] })), { name: 'solmere-basin', ...C, tod: 'dusk', at: [204.5, 238.5] },
    door('lamphall', 127, 142), door('palace_rooms', 276, 142), door('mint_forge', 292, 221, 2, 0), door('chandlery', 190, 318, 2, 0), door('hospice', 143, 272, 2, 0),
    door('muster_yard', 208, 150, 0, 0), { name: 'solmere-quarry_gate', ...C, tod: 'day', at: [56.5, 250.5] }, { name: 'solmere-quay', ...C, tod: 'dusk', at: [196.5, 44.5] }]; }
const SHOTS = PRESETS[WHAT] || JSON.parse(readFileSync(WHAT, 'utf8'));

// the repo served, as the browser suite serves it (ES modules need a server)
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg' };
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
const t0 = Date.now(), log = (r, m) => console.log(`${((Date.now() - t0) / 1000).toFixed(1).padStart(6)}s ${r.padEnd(8)} ${m}`);

// ── in the page ─────────────────────────────────────────────────────────────────────────────────────────────────────
// frames run here, in the page, a few at a time between yields (its fetches and level builds go on in between)
const PAGE = {
  /** move the sim to a world (a restore of its own save with another scene, region, site or floor), then frame until it's
   *  built: Emberlit's bake done and, with Luminati, its level */
  async goTo(s) {
    const sim = globalThis.__sim, w = sim.world, want = { scene: s.scene, region: s.region || w.region || 'vale', site: s.site || w.site, depth: s.floor ?? 0 };
    const here = sim.state.scene === want.scene && (want.scene === 'dungeon' ? w.site === want.site && w.depth === want.depth : want.scene === 'city' || (w.region || 'vale') === want.region);   // (the city: one, whatever land you came from)
    const loads = globalThis.__world3d ? globalThis.__world3d.state.loads : 0;
    // ("done": quests given as done as of the shot, e.g. ["ch5_paid_in_full"]: someone out on the land after it, Sister Hild;
    // the world built again with them)
    const snap = JSON.parse(JSON.stringify(sim.snapshot()));
    if (s.done) { snap.quests ||= {}; for (const q of s.done) snap.quests[q] = [3, 0]; }   // (quests.js snapshot: [state, step, …], 3 done)
    if (!here || s.done) sim.restore({ ...snap, ...want });
    const done = () => !globalThis.__renderer.transiting && (!globalThis.__world3d || (globalThis.__world3d.state.loads > (here ? loads - 1 : loads) && globalThis.__world3d.world?.stats.level >= globalThis.__world3d.state.loads));
    const end = performance.now() + 120000;
    globalThis.__lumDraw = false;                              // (built, not drawn: the shot's own frames draw it)
    while (!done() && performance.now() < end) { for (let i = 0; i < 4; i++) globalThis.__frame(16); await new Promise((r) => setTimeout(r, 0)); }
    globalThis.__lumDraw = true;
    return done();
  },
  /** the hour held, the party stood (the spawn, or found as tools/dungeon/capture.mjs finds them: the first fighting room,
   *  a medium room), then a few frames to settle (a page function: each is sent to the page on its own) */
  prep([tod, at, n, bright, set, flags, quality]) {
    globalThis.__tod(tod);
    if (flags) Object.assign((globalThis.__sim.state.flags ||= {}), flags);   // ("flags": the story as of that shot, e.g. {"lucan_gone": true}: the Seventh Tower's lanterns out)
    globalThis.__world3d?.world?.settings({ bright: bright || 1, ...(quality ? { quality } : {}), ...set });
    const sim = globalThis.__sim, w = sim.world, P = sim.state.player;
    let x = P.x, y = P.y;
    if (Array.isArray(at)) [x, y] = at;
    else if (w.kind === 'dungeon' && at === 'stairsup' && w.stairArrive) [x, y] = [w.stairArrive.x, w.stairArrive.y - 1];   // (where you arrive, at the way up's foot)
    else if (w.kind === 'dungeon' && at === 'stairsdown' && w.stairsAt) [x, y] = [w.stairsAt.x - 4.5, w.stairsAt.y + 3.5];   // (before the stairwell's open edge, off to its side: the hero and the sign over him hide it otherwise)
    else if (w.kind === 'dungeon' && at === 'chest') {             // (a closed chest, the hero a few tiles below and left of it: the chests' look, 2026-11-12)
      const c = [...w.props].filter(([k, v]) => v === 'chest' && !w.mods.get(k)?.opened).map(([k]) => k.split(',').map(Number))
        .sort((a, b) => Math.hypot(a[0] - P.x, a[1] - P.y) - Math.hypot(b[0] - P.x, b[1] - P.y))[0];
      globalThis.__rigAt = c ? [c[0] + 0.5, c[1] + 0.5] : null;   // (what a "crop" shot is cut round: take)
      if (c) [x, y] = [c[0] + 0.5 - 2, c[1] + 0.5 + 2.5];
    } else if (w.kind === 'dungeon' && at !== 'spawn') {
      const L = w.level, lv = w.roomLevels;
      const [atPart, off] = typeof at === 'string' && at.startsWith('part:') ? at.slice(5).split('@') : [null, null], [odx, ody] = off ? off.split(',').map(Number) : [0, 0];   // ("part:<id>@dx,dy": that far from the room's middle)
      const pick = atPart ? L.rooms.find((r) => r.part === atPart) : at === 'entrance' ? L.entrance : at === 'medium' ? L.rooms.find((r) => r.size === 'medium' && r !== L.entrance && r !== L.descentRoom)
        : L.rooms.filter((r) => r !== L.entrance).sort((a, b) => (lv.get(a.id) - lv.get(b.id)) || (Math.hypot(a.cx - L.entrance.cx, a.cy - L.entrance.cy) - Math.hypot(b.cx - L.entrance.cx, b.cy - L.entrance.cy)))[0];
      if (pick) { x = pick.cx + 0.5 + odx; y = pick.cy + 2.5 + ody; }
    }
    P.x = P.px = x; P.y = P.py = y;
    sim.state.party.forEach((m, i) => { if (m !== P) { m.x = m.px = x + 1.2 * i; m.y = m.py = y + 1; } });
    // (Luminati stepped but not drawn while it settles: in software GL its frame takes over a second to draw; the last two drawn)
    for (let i = 0; i < n; i++) { globalThis.__lumDraw = i >= n - 2; globalThis.__frame(33); }
    globalThis.__lumDraw = true;
    return [x, y];
  },
  /** --time N: the median of N drawn frames, ms, each waited for (a pixel read back): software GL, so for a before and an after on one machine alone */
  time(n) {
    const cv = [...document.querySelectorAll('canvas')].find((c) => c.getContext('webgl2')), gl = cv && cv.getContext('webgl2'), px = new Uint8Array(4), ms = [];
    for (let i = 0; i < n; i++) { const t = performance.now(); globalThis.__frame(33); gl?.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); ms.push(performance.now() - t); }
    return ms.sort((a, b) => a - b)[n >> 1];
  },
  /** the frame drawn and taken in one task: every canvas on the page, in the page's order, onto one */
  take(crop) {
    globalThis.__frame(33);
    const c = document.createElement('canvas'); c.width = innerWidth * devicePixelRatio; c.height = innerHeight * devicePixelRatio;
    const g = c.getContext('2d');
    g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height);
    for (const cv of document.querySelectorAll('canvas')) {
      const st = getComputedStyle(cv), r = cv.getBoundingClientRect();
      // (the world's and the overlay's: full-screen; the party cards' small figures are the HUD's, left to `hud` shots)
      if (cv === c || st.display === 'none' || st.visibility === 'hidden' || +st.opacity === 0 || r.width * r.height < innerWidth * innerHeight * 0.5) continue;
      g.drawImage(cv, r.left * devicePixelRatio, r.top * devicePixelRatio, r.width * devicePixelRatio, r.height * devicePixelRatio);
    }
    const at = crop && globalThis.__rigAt && globalThis.__world3d?.probe(...globalThis.__rigAt);   // (cut round the thing stood by: "crop": [w, h] in CSS px)
    if (at) {
      const d = devicePixelRatio, [w, h] = crop, o = document.createElement('canvas'); o.width = w * d; o.height = h * d;
      o.getContext('2d').drawImage(c, (at.luminati[0] - w / 2) * d, (at.luminati[1] - h * 0.6) * d, w * d, h * d, 0, 0, w * d, h * d);
      return o.toDataURL('image/png');
    }
    return c.toDataURL('image/png');
  },
};

async function run(renderer) {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: DPR });
  const errs = []; p.on('pageerror', (e) => errs.push(String(e)));
  await quality(p, QUALITY);
  // (a shot that sets its own quality sets it for that shot alone: the rest put back to the run's)
  const Q = QUALITY || (SHOTS.some((s) => s.set?.quality) ? 'high' : '');
  const first = SHOTS[0];
  await p.goto(withQuery(`${base}/index.html?dev&manual&notitle&scene=${first.scene}&region=${first.region || 'vale'}${first.site ? '&site=' + first.site : ''}&renderer=luminati`, QUERY));
  await p.waitForFunction(() => typeof globalThis.__frame === 'function' && globalThis.__sim, null, { timeout: 120000 });
  log(renderer, 'page up');
  await mkdir(join(OUT, renderer), { recursive: true });
  // a warm-up shot, thrown away: the first frame shot after the page loads came out under-exposed (the Barrow Mouth read
  // 13 first and 27 when shot again last in the same run: Luminati's lights and exposure still coming up)
  await p.evaluate(PAGE.goTo, SHOTS[0]).catch(() => false);
  await p.evaluate(PAGE.prep, [SHOTS[0].tod || null, SHOTS[0].at || 'spawn', SETTLE * 3, SHOTS[0].bright || 1, SHOTS[0].set || {}, SHOTS[0].flags || null, Q]);
  await modelsIn(p);
  await p.evaluate(PAGE.take);
  for (const s of SHOTS) {
    const ok = await p.evaluate(PAGE.goTo, s).catch((e) => (errs.push(String(e)), false));
    await p.evaluate(PAGE.prep, [s.tod || null, s.at || 'spawn', SETTLE, s.bright || 1, s.set || {}, s.flags || null, Q]);
    const still = await modelsIn(p);
    await p.evaluate(() => { for (let i = 0; i < 2; i++) globalThis.__frame(33); });   // (drawn: the shadows and the light with them in)
    const file = join(OUT, renderer, `${s.name}.png`);
    if (s.hud) await p.screenshot({ path: file, timeout: 300000 });
    else await writeFile(file, Buffer.from((await p.evaluate(PAGE.take, s.crop || null)).split(',')[1], 'base64'));
    const st = flag('--stats') ? await p.evaluate(() => globalThis.__world3d?.world?.stats ?? null) : null;
    const ms = TIME ? await p.evaluate(PAGE.time, TIME) : 0;
    log(renderer, `${s.name}${ms ? ` ${ms.toFixed(0)} ms a frame` : ''}${ok ? '' : ' (not built in 2 min)'}${still.length ? ` (still fetching ${still.join(', ')})` : ''}${st ? ' ' + JSON.stringify(st) : ''}`);
  }
  if (errs.length) log(renderer, 'page errors: ' + errs.slice(0, 3).join(' | '));
  await b.close();
}

await Promise.all(RENDERERS.map(run));
if (flag('--sheet')) {
  // a row a shot, a column a renderer, drawn in a page (no image library in the repo)
  const b = await chromium.launch(), p = await b.newPage();
  const cells = SHOTS.map((s) => RENDERERS.map((r) => ({ label: `${s.name} · ${r}`, src: 'data:image/png;base64,' + readFileSync(join(OUT, r, `${s.name}.png`)).toString('base64') })));
  const jpg = await p.evaluate(async (cells) => {
    const ims = await Promise.all(cells.flat().map(async (q) => { const im = new Image(); im.src = q.src; await im.decode(); return im; }));
    const cols = cells[0].length, w = 300, h = Math.round((w * ims[0].height) / ims[0].width), lab = 20;
    const c = document.createElement('canvas'); c.width = cols * w; c.height = cells.length * (h + lab);
    const g = c.getContext('2d'); g.fillStyle = '#111'; g.fillRect(0, 0, c.width, c.height); g.font = '13px sans-serif';
    cells.flat().forEach((q, i) => { const x = (i % cols) * w, y = Math.floor(i / cols) * (h + lab); g.drawImage(ims[i], x, y + lab, w, h); g.fillStyle = '#ddd'; g.fillText(q.label, x + 6, y + 14); });
    return c.toDataURL('image/jpeg', 0.85);
  }, cells);
  await writeFile(join(OUT, 'sheet.jpg'), Buffer.from(jpg.split(',')[1], 'base64'));
  await b.close();
  log('sheet', join(OUT, 'sheet.jpg'));
}
srv?.close();
log('done', `${SHOTS.length} shots × ${RENDERERS.length} renderers → ${OUT}`);
