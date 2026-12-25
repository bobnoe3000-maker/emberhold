// visibility.mjs — can the player see who and what they need to (docs/level-design-rules.md §5.1)? The game in a browser
// on Luminati, at the default zoom, map by map: the hero is walked to each subject and the world asked, through
// Luminati's camera, how much of a person standing there it hides (hybrid.js `sees`: six points up a man's height, a ray
// from each toward the camera against the houses, walls, trees, rocks, the kit and the world's cards).
//   subjects: a town's spawn, each of its people where they stand and the step before each service's door; an
//   overland's spawn, each way in (its middle) and each arrival; a dungeon floor's way in, each room's middle and
//   the stairs both ways, and each closed chest at a chest's height (0.8 units: the owner, 2026-11-12).
// A subject passes when at least SEEN of it is in view (the rules: 0.5; a person half behind a corner still reads). Prints
// each map's subjects, the hidden ones with what hid them, and the totals; exit 1 if any is under the bar (--warn: 0).
//   node tools/capture/visibility.mjs [dream vale-town fens-town tidemark-town reach-town solmere vale fens reach heights tidemark barrows-f1 tower-f1 … | all] [--seen 0.5] [--warn] [--json out.json] [--shots dir] [--query a=b]
import { createServer } from 'node:http';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args.splice(i, 2)[1] : d; };
const SEEN = +opt('--seen', 0.5), JSON_OUT = opt('--json', ''), SHOTS = opt('--shots', ''), WARN = args.includes('--warn'), QUERY = opt('--query', '');   // (--query: more of the page's flags, e.g. look=aaa)
// the maps: a scene, its land, and for a dungeon its site and floor (0 the first)
export const MAPS = {
  'vale-town': { scene: 'town', region: 'vale' }, 'fens-town': { scene: 'town', region: 'fens' },
  vale: { scene: 'overland', region: 'vale' }, fens: { scene: 'overland', region: 'fens' }, reach: { scene: 'overland', region: 'reach' }, heights: { scene: 'overland', region: 'heights' },
  tidemark: { scene: 'overland', region: 'tidemark' }, 'tidemark-town': { scene: 'town', region: 'tidemark' },
  greenwood: { scene: 'overland', region: 'greenwood' }, 'greenwood-town': { scene: 'town', region: 'greenwood' },   // (v1.167)
  'heights-town': { scene: 'town', region: 'heights' },   // (Frosthold: H2, docs/heights-plan.md)
  'reach-town': { scene: 'town', region: 'reach' },
  dream: { scene: 'overland', region: 'dream' },   // (a PROTOTYPE: the Lampdream's Stillhome, docs/dream-region-proposal.md; its arrival and the lane and the orchard path every few steps)
  solmere: { scene: 'city' },   // (Solmere, the city: docs/solmere-plan.md C2; every door, stand-in station, signpost and the step inside each gate)   // (Ashgate: the final critic had to add it to a scratch copy, docs/art-critic-pass-final.md)
  'barrows-f1': { scene: 'dungeon', site: 'barrows', floor: 0 }, 'barrows-f2': { scene: 'dungeon', site: 'barrows', floor: 1 },
  'keep-f1': { scene: 'dungeon', site: 'wickham_keep', floor: 0 }, 'keep-f2': { scene: 'dungeon', site: 'wickham_keep', floor: 1 },
  'chapel-f1': { scene: 'dungeon', site: 'sunken_chapel', floor: 0 }, 'chapel-f2': { scene: 'dungeon', site: 'sunken_chapel', floor: 1 },
  'pens-f1': { scene: 'dungeon', site: 'proving_pens', floor: 0 }, 'pens-f2': { scene: 'dungeon', site: 'proving_pens', floor: 1 },
  'mound-f1': { scene: 'dungeon', site: 'toadking_mound', floor: 0 }, 'mound-f2': { scene: 'dungeon', site: 'toadking_mound', floor: 1 }, 'locks-f1': { scene: 'dungeon', site: 'canal_locks', floor: 0 }, 'locks-f2': { scene: 'dungeon', site: 'canal_locks', floor: 1 }, 'abbey-f1': { scene: 'dungeon', site: 'drowned_abbey', floor: 0 }, 'abbey-f2': { scene: 'dungeon', site: 'drowned_abbey', floor: 1 },
  // (the Tidemark's coast floors: docs/strand-dungeon.md)
  'isles-f1': { scene: 'dungeon', site: 'gull_isles', floor: 0 }, 'highmarch-f1': { scene: 'dungeon', site: 'highmarch', floor: 0 }, 'highmarch-f2': { scene: 'dungeon', site: 'highmarch', floor: 1 }, 'lampfort-f1': { scene: 'dungeon', site: 'lamp_fort', floor: 0 }, 'cabin-f1': { scene: 'dungeon', site: 'sisters_cabin', floor: 0 }, 'hfb-f1': { scene: 'dungeon', site: 'hollin_ford_barn', floor: 0 }, 'hfb-f2': { scene: 'dungeon', site: 'hollin_ford_barn', floor: 1 },
  'granary-f1': { scene: 'dungeon', site: 'root_granary', floor: 0 },
  // (the rest of the Greenwood, docs/greenwood-plan.md §4c–§4e: the Tally-House's two floors, the Root Vault, the First Barn)
  'tally-f1': { scene: 'dungeon', site: 'tally_house', floor: 0 }, 'tally-f2': { scene: 'dungeon', site: 'tally_house', floor: 1 },
  'granary-f2': { scene: 'dungeon', site: 'root_granary', floor: 1 }, 'firstbarn-f1': { scene: 'dungeon', site: 'first_barn', floor: 0 },
  // (the Heights' Pilgrims' Stair, docs/heights-plan.md §4: the Lower Stair and the Upper Stair, climbing)
  // (H3, the Soulcracks, docs/heights-plan.md §4b: the Split, its Rim the pass's ledge, and the Deep Crack)
  'cracks-f1': { scene: 'dungeon', site: 'soulcracks', floor: 0 }, 'cracks-f2': { scene: 'dungeon', site: 'soulcracks', floor: 1 },
  // (H4, H5, docs/heights-plan.md §4c: the Praetory's Guard House and the Glass Keep; the Hospice Charnel)
  'praetory-f1': { scene: 'dungeon', site: 'praetory', floor: 0 }, 'praetory-f2': { scene: 'dungeon', site: 'praetory', floor: 1 }, 'charnel-f1': { scene: 'dungeon', site: 'hospice_charnel', floor: 0 },
  // (T6, docs/ember-throne-plan.md: the Ember Throne's three floors, the Undervaults' first three (runeplate, the ossuary, the chasm))
  'throne-f1': { scene: 'dungeon', site: 'ember_throne', floor: 0 }, 'throne-f2': { scene: 'dungeon', site: 'ember_throne', floor: 1 }, 'throne-f3': { scene: 'dungeon', site: 'ember_throne', floor: 2 },
  'under-f1': { scene: 'dungeon', site: 'undervaults', floor: 0 }, 'under-f2': { scene: 'dungeon', site: 'undervaults', floor: 1 }, 'under-f3': { scene: 'dungeon', site: 'undervaults', floor: 2 },
  'stair-f1': { scene: 'dungeon', site: 'pilgrims_stair', floor: 0 }, 'stair-f2': { scene: 'dungeon', site: 'pilgrims_stair', floor: 1 },   // (granary-f1: the greenwood prototype, the Root Granary's floor 1 since G5: docs/greenwood-dungeon.md)
};
// (docs/art-critic-pass-stone.md: the floors the stone-and-mine track dressed, items 6, 8, 9)
Object.assign(MAPS, { 'seam-f1': { scene: 'dungeon', site: 'cold_seam', floor: 0 }, 'seam-f2': { scene: 'dungeon', site: 'cold_seam', floor: 1 }, 'assay-f2': { scene: 'dungeon', site: 'assay_yards', floor: 1 }, 'undercroft': { scene: 'dungeon', site: 'reedholm_undercroft', floor: 0 } });
// (the Fens' Mere Tower: its one floor, the landings climbed in waves)
Object.assign(MAPS, { 'tower-f1': { scene: 'dungeon', site: 'mere_tower', floor: 0 } });
const want = args.filter((a) => !a.startsWith('--')), names = !want.length || want.includes('all') ? Object.keys(MAPS) : want;

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg' };
const srv = createServer(async (req, res) => { const p = normalize(join(ROOT, decodeURIComponent(req.url.split('?')[0]))); if (!p.startsWith(ROOT)) { res.writeHead(403); return res.end(); } try { const b = await readFile(p); res.writeHead(200, { 'Content-Type': MIME[extname(p)] || 'application/octet-stream' }); res.end(b); } catch { res.writeHead(404); res.end(); } });
await new Promise((r) => srv.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${srv.address().port}`;
const GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const b = await chromium.launch({ args: GL });

// Where the hero (and so the camera) stands to look at a point: the point itself, unless it's in a way out (a gate, a
// road off the map, a site's door; a floor's way up, within 1.6 of its top step: core.js), where standing would travel
// and every later subject be measured in the next map. Then the hero steps back toward where he arrived until clear of
// every way, half a tile at a time; the point tested stays where it is. A way itself is seen if its middle or its step
// is: the arrival beside it (within 8 tiles: where the hero stands coming out of it), else 3 tiles on from that stepped-back
// point, its approach (a gate's middle is under its arch, a site's door inside its building's card). (In the page: globalThis.__clearOfWays.)
const STAND = () => {
  globalThis.__clearOfWays = (w, q, home) => {
    const inWay = (x, y) => w.kind === 'dungeon' ? !!w.exitAt && Math.hypot(x - w.exitAt.x, y - w.exitAt.y) < 2.2
      : (w.exits || []).some((e) => x >= e.x0 - 1 && x <= e.x1 + 1 && y >= e.y0 - 1 && y <= e.y1 + 1);
    let x = q.x, y = q.y;
    const L = Math.hypot(home.x - x, home.y - y) || 1, dx = (home.x - x) / L, dy = (home.y - y) / L;
    for (let i = 0; i < 80 && inWay(x, y); i++) { x += dx * 0.5; y += dy * 0.5; }
    return { x, y };
  };
};

/** survey one map: its subjects and how much of each is in view @param {string} name */
export async function survey(page, name) {
  const m = MAPS[name], q = new URLSearchParams({ scene: m.scene, ...(m.region ? { region: m.region } : {}), ...(m.site ? { site: m.site } : {}) });
  await page.goto(`${base}/index.html?dev&manual&notitle&world=on&tod=day&${q}${QUERY ? '&' + QUERY : ''}`, { timeout: 120000 });   // (the default 30 s ran out loading a second map on a slow machine)
  await page.waitForFunction(() => typeof globalThis.__frame === 'function' && !!globalThis.__sim, null, { timeout: 120000 });
  const built = async (n) => { for (let i = 0; i < 1600; i++) { if (await page.evaluate((n) => { globalThis.__frame(16); const h = globalThis.__world3d; return !!h && h.state.loads >= n && h.world?.stats.level >= n && !globalThis.__renderer.transiting; }, n)) return true; await page.waitForTimeout(120); } return false; };
  if (!(await built(1))) return { name, error: 'the world never built' };
  if (m.floor) { await page.evaluate((d) => { const s = globalThis.__sim; s.restore({ ...JSON.parse(JSON.stringify(s.snapshot())), depth: d, floors: [] }); }, m.floor); if (!(await built(2))) return { name, error: 'the floor never built' }; }
  await page.evaluate(STAND);
  return page.evaluate(async () => {
    const s = globalThis.__sim, w = s.world, h = globalThis.__world3d, P = s.state.player, subj = [], clearOfWays = globalThis.__clearOfWays;
    const add = (id, x, y, tall) => { if (Number.isFinite(x) && Number.isFinite(y)) subj.push({ id, x, y, ...(tall ? { tall } : {}) }); };
    add('spawn', P.x, P.y);
    if (w.city) {   // (Solmere, plan §3 rule 9: every door, every stand-in station, every signpost and the step inside each gate)
      const { STATIONS } = await import('/src/sim/solmere.js');
      for (const pl of w.places || []) if (pl.door) add(`door:${pl.id}`, pl.door[0] + 0.5, pl.door[1] + 0.5);
      for (const st of STATIONS) add(`station:${st.id}`, st.x + 0.5, st.y + 0.5);
      for (const sp of w.signposts || []) add(`signpost:${sp.id}`, sp.x + 0.5, sp.y + 1.5);
      for (const g of w.cityGates || []) add(`gate:${g.id}`, g.inside[0] + 0.5, g.inside[1] + 0.5);
    } else if (w.kind === 'town') {
      const { ENV_FOOT } = await import('/src/sim/envfoot.js'), TOWN = await (await fetch('/tools/actor-lab/town.json')).json();
      const st = (w.structs || []);
      for (const n of w.npcs || []) add(`npc:${n.id}`, n.x, n.y);
      for (const sv of w.services || []) {   // (the step before the door: the middle of its +x or +y face, a tile and a half out)
        const e = (TOWN[w.region] || []).find((q) => q.id === sv.id), sct = st.find((q) => q.id === sv.id) || sv, f = ENV_FOOT[sv.id];
        if (!f) continue;
        const r = [sct.x + f[0], sct.y + f[1], sct.x + f[2], sct.y + f[3]];
        if (e && e.faceX) add(`door:${sv.kind}`, r[2] + 1.5, (r[1] + r[3]) / 2); else add(`door:${sv.kind}`, (r[0] + r[2]) / 2, r[3] + 1.5);
      }
      for (const e of w.exits || []) add(`way:${e.to}${e.region ? ':' + e.region : ''}`, (e.x0 + e.x1) / 2, (e.y0 + e.y1) / 2);
    } else if (w.kind === 'overland') {
      for (const e of w.exits || []) add(`way:${e.site || e.to}${e.region ? ':' + e.region : ''}`, (e.x0 + e.x1) / 2, (e.y0 + e.y1) / 2);   // (its middle, or its step)
      for (const [k, a] of Object.entries(w.arrivals || {})) if (k !== 'default') add(`arrive:${k}`, a.x, a.y);
      if (w.region === 'dream') { add('arrive', w.spawn.x, w.spawn.y); for (const r of w.roads || []) r.pts.forEach(([x, y], i) => { if (i % 3 === 0 && x >= 0 && x <= w.W && y >= 0 && y <= w.H) add(`path:${Math.round(x)},${Math.round(y)}`, x, y); }); }
    } else {
      const L = w.level;
      if (w.exitAt) add('stair up', w.exitAt.x, w.exitAt.y + 1);
      if (w.stairsAt) add('stair down', w.stairsAt.x + 0.5, w.stairsAt.y + 1.5);
      for (const r of L.rooms) if (r !== L.entrance) add(`room:${r.part || r.id}`, r.cx + 0.5, r.cy + 0.5);
      // (each closed chest, at a chest's height, not a man's: the owner, 2026-11-12, of one on the Old Barrows' second floor out of sight)
      for (const [k, kind] of w.props || []) if (kind === 'chest' && !w.mods.get(k)?.opened) { const [cx, cy] = k.split(',').map(Number); add(`chest:${k}`, cx + 0.5, cy + 0.5, 0.8); }
    }
    const out = [], home = { x: P.x, y: P.y };
    for (const q of subj) {
      const at = clearOfWays(w, q, home); P.x = P.px = at.x; P.y = P.py = at.y;
      for (let i = 0; i < 6; i++) globalThis.__frame(16);
      let t = q, v = h.sees(q.x, q.y, q.tall);
      if (q.id.startsWith('chest:') && h.world?.occluded) {   // (a chest's own card stands over the points inside it: a ray that hits it sees it)
        const o = h.origin, lx = (q.x - o.x) / 2, lz = (q.y - o.y) / 2, g = h.world.ground(lx, lz) ?? 0, pts = [];
        for (const hh of [0.25, 0.5, 0.9]) for (const sd of [-0.18, 0.18]) pts.push([lx + sd, g + hh * q.tall, lz + sd * 0.3]);
        const hid = h.world.occluded(pts).map((b) => (b && /^ember:prop:chest/.test(b) ? null : b)), n = hid.filter((b) => b === null).length;
        v = { seen: n / pts.length, by: [...new Set(hid.filter(Boolean))] };
      }
      if (q.id.startsWith('way:') && v && v.seen < 1) {   // (a way: its middle or its step, the arrival beside it where there's one)
        const L = Math.hypot(home.x - at.x, home.y - at.y) || 1, k = Math.min(3, L) / L;   // (else 3 tiles on from clear: a gate's approach, not its arch)
        const st = Object.values(w.arrivals || {}).filter((a) => Math.hypot(a.x - q.x, a.y - q.y) < 8).sort((a, b) => Math.hypot(a.x - q.x, a.y - q.y) - Math.hypot(b.x - q.x, b.y - q.y))[0]
          || { x: at.x + (home.x - at.x) * k, y: at.y + (home.y - at.y) * k };
        const u = h.sees(st.x, st.y); if (u && u.seen > v.seen) { t = st; v = u; }
      }
      out.push({ ...q, x: Math.round(t.x * 10) / 10, y: Math.round(t.y * 10) / 10, seen: v ? v.seen : null, by: v ? v.by : [] });
    }
    P.x = P.px = home.x; P.y = P.py = home.y;
    if (s.world !== w) return { error: `left for ${s.world.name} mid-survey (a subject in a way out?)` };
    return { subjects: out, home };
  }).then((r) => ({ name, ...r }));
}

const all = [];
for (const name of names) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }), page = await ctx.newPage(), errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  const r = await survey(page, name).catch((e) => ({ name, error: String(e.message || e).split('\n')[0] }));
  if (SHOTS && r.subjects) {   // (--shots dir: a picture of each subject under the bar, the hero stood there)
    await mkdir(SHOTS, { recursive: true });
    for (const q of r.subjects.filter((q) => q.seen !== null && q.seen < SEEN)) {
      await page.evaluate(({ q, home }) => { const s = globalThis.__sim, P = s.state.player, at = globalThis.__clearOfWays(s.world, q, home); P.x = P.px = at.x; P.y = P.py = at.y; for (let i = 0; i < 8; i++) globalThis.__frame(16); }, { q, home: r.home });
      await page.screenshot({ path: join(SHOTS, `${name}-${q.id.replace(/[^a-z0-9_-]+/gi, '_')}.png`), timeout: 240000 }).catch(() => {});
    }
  }
  await ctx.close();
  if (errs.length) r.errors = errs;
  all.push(r);
  if (r.error) { console.log(`${name}: ${r.error}`); continue; }
  const bad = r.subjects.filter((q) => q.seen !== null && q.seen < SEEN);
  console.log(`${name}: ${r.subjects.length} subjects, ${bad.length} under ${SEEN}` + bad.map((q) => `\n  ${q.id} at ${q.x},${q.y}: ${Math.round(q.seen * 100)} % in view, hidden by ${q.by.join(', ')}`).join(''));
}
if (JSON_OUT) await writeFile(JSON_OUT, JSON.stringify(all, null, 1));
const total = all.flatMap((r) => r.subjects || []), under = total.filter((q) => q.seen !== null && q.seen < SEEN).length, failed = all.filter((r) => r.error).length;
console.log(`all: ${total.length} subjects on ${all.length} maps, ${under} under ${SEEN}, ${failed} maps that didn't build`);
await b.close(); srv.close();
if ((under || failed) && !WARN) process.exit(1);
