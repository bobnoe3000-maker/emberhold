// bosses.mjs — burst frames of every boss's mechanic as the game draws it in a real fight (docs/combat-fx.md, the
// boss pass): each boss's own hall, on its own floor, a party of the contract's (fighter, rogue, cleric) at the hall's
// level, with every skill learned, on Emberlit and on Luminati. The sim is deterministic, so the same mechanic fires at
// the same moment on every checkout: a before and an after line up frame for frame.
//
//   node tools/capture/bosses.mjs [--out dir] [--base url] [--secs 90] [--only id,id] [--warn] [--dpr 2] [--crop 390x700]
//        [--query look=aaa] [--quality high|low]   (more of the page's flags; the menu's Quality: low is the owner's phone's)
// (--crop: each frame's size round the spot, CSS px; 300x300 by default, a phone's width and most of its height to see a
// whole hall: the Lamp Hall's lamp and cages round the fight)
//
// --warn: the foes' warnings instead (the telegraph grammar): the first heavy blow, archer's shot and heavy shot in three
// halls, at +0 … 0.54 s (out tools/capture/out/warn/).
//
// For each boss, the first time its mechanic fires (its bus event: bossIssue, bossCall, …; for the ones that hold on
// through the fight, the Standard's line, Teague's cage and the Choir's singing, a moment 4 s into the fight) it shoots
// frames at +0, +0.2, +0.4, +0.7, +1.0, +1.4 s, cropped round the spot, and writes <out>/<renderer>/<boss>.png strips and
// <out>/sheet.jpg (a row a boss, a column a moment; the renderers side by side). Needs ?dev, so localhost.
import { createServer } from 'node:http';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { join, extname, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { modelsIn, quality, withQuery } from './page.mjs';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
// (Luminati only since 2026-11-09, docs/luminati-only-cleanup.md: --renderer is gone. The URL still says
// &renderer=luminati, so a --base checkout from before draws on Luminati too, for a before and an after)
const RENDERERS = ['luminati'];
const WARN = args.includes('--warn');
const OUT = resolve(opt('--out', join(ROOT, 'tools/capture/out/' + (WARN ? 'warn' : 'bosses')))), SECS = +opt('--secs', 90), ONLY = opt('--only', ''), DPR = +opt('--dpr', 1), QUERY = opt('--query', ''), QUALITY = opt('--quality', ''), [CW, CH] = opt('--crop', '300x300').split('x').map(Number);   // (--dpr 2: the strips at twice the pixels, for a close look)
const AT = WARN ? [0, 100, 200, 300, 400, 540] : [0, 200, 400, 700, 1000, 1400];
// each boss: its site and floor (sites.js bosses: floor n is depth n − 1), the event its mechanic fires, or a moment of
// the fight for one that holds (`hold`, ms after the boss's wave)
const CASES = [
  { boss: 'quartermaster', site: 'barrows', depth: 1, ev: 'bossIssue' },   // (GDD v1.54: he issues on his own now; `stage: true` put on a case stages its event past 6 s)
  { boss: 'goblin_chief', site: 'wickham_keep', depth: 0, ev: 'bossSwarm' },
  { boss: 'redhand_captain', site: 'wickham_keep', depth: 1, ev: 'bossCall' },
  { boss: 'robed_stranger', site: 'sunken_chapel', depth: 0, ev: 'bossKindle' },
  { boss: 'standard', site: 'sunken_chapel', depth: 1, hold: 4000 },
  { boss: 'teague', site: 'drowned_abbey', depth: 0, hold: 4000 },
  { boss: 'drowned_choir', site: 'drowned_abbey', depth: 1, hold: 4000 },
  { boss: 'abbess_below', site: 'drowned_abbey', depth: 2, ev: 'bossFlood' },
  // (the Reach's, docs/art-critic-pass-reach-fx.md) each with its own moments (`at`, ms): the Weighmaster's pan through its
  // 2.2 s wind to its landing; Oruth at his anvil through the 4 s of his work to its end, as the fight goes, then with his
  // health held while he works (`keep`: the piece finished, a wight rising re-armed) and struck past the mark (`keep:
  // 'spoil'`: the piece spoiled); the Stoker's vents
  { boss: 'weighmaster', site: 'assay_yards', depth: 1, ev: 'bossScales', at: [0, 600, 1200, 1800, 2250, 2500] },
  { boss: 'oruth', site: 'cinderworks', depth: 0, ev: 'bossForge', at: [0, 700, 1600, 2600, 3700, 4250] },
  { boss: 'oruth', name: 'oruth (armed)', site: 'cinderworks', depth: 0, ev: 'bossForge', keep: true, at: [0, 700, 1600, 2600, 4000, 4500] },
  { boss: 'oruth', name: 'oruth (spoiled)', site: 'cinderworks', depth: 0, ev: 'bossForge', keep: 'spoil', at: [0, 1600, 4000, 4300, 4700, 5200] },
  { boss: 'stoker', site: 'cinderworks', depth: 1, ev: 'bossVents', at: [0, 500, 1000, 1500, 2000, 2300] },
  // (the Tidemark's Highmarch: the Champion on the bastion, Lucan in his hall, each 4 s into his fight; their sizes)
  { boss: 'champion', site: 'highmarch', depth: 0, hold: 4000 },
  { boss: 'lucan', site: 'highmarch', depth: 1, hold: 4000 },
  // (the Greenwood's Hollin Ford Barn, v1.167: the Reeve's Clerk's mark from its telling, through its landing 1.5 s on, to
  // its end 6 s after that)
  { boss: 'reeves_clerk', site: 'hollin_ford_barn', depth: 1, ev: 'bossMark', at: [0, 700, 1400, 1600, 3000, 7600] },
  // (the Heights' Pilgrims' Stair, H2: the rearguard's cornice from its telling, through the snow going over the drop 2 s on,
  // to the stretch gone and the one stood on it knocked down)
  { boss: 'rearguard', site: 'pilgrims_stair', depth: 1, ev: 'bossCornice', at: [0, 800, 1600, 1950, 2150, 2500, 3200] },
  // (v1.168, the rest of the Greenwood: the Tally's bead from its telling through the tallyman stepping out of the frame,
  // the Green Warden's rings from their marking through the roots holding, the Tithe-Reeve 4 s into his fight, his cages
  // round the hall)
  { boss: 'the_tally', site: 'tally_house', depth: 1, ev: 'bossBeads', at: [0, 700, 1400, 1600, 2200, 3000] },
  { boss: 'green_warden', site: 'root_granary', depth: 0, ev: 'bossRoots', at: [0, 800, 1500, 1700, 2600, 4000] },
  { boss: 'tithe_reeve', site: 'root_granary', depth: 1, hold: 4000 },
  // (H2, the Heights' Pilgrims' Stair: the rearguard's cornice from its telling, through the snow going over the drop 2 s
  // on, to whoever it knocked down getting up 1.5 s after)
  { boss: 'rearguard', site: 'pilgrims_stair', depth: 1, ev: 'bossCornice', at: [0, 800, 1600, 2000, 2400, 3600] },
  // (H3, the Heights' Soulcracks: Prior Gervase wakes two of his choir, the glass cracking on them from its telling, through
  // their stepping out of it 1.5 s on (the statues gone, the glass-touched standing up), to them come for the company)
  { boss: 'glass_prior', site: 'soulcracks', depth: 1, ev: 'bossChoir', at: [0, 600, 1200, 1450, 1650, 2000, 2800] },
  // (the art pass's round 2) the Tithe-Reeve's cage opening (`when`: the 'bossCage' that opens one, not the first, which
  // only counts them; `toCage`: the hero stood at the nearest shut cage until it opens, as a player would go, behind it from
  // the camera so the cage stays in view), its shield going; and his fall, the great lamp breaking ('lampBroken'; `fell`:
  // his health put at 1 four seconds in, staged, so the strip is of the lamp and not of a long fight)
  { boss: 'tithe_reeve', name: 'tithe_reeve (cage opened)', site: 'root_granary', depth: 1, ev: 'bossCage', when: 'opened', toCage: true, at: [0, 200, 450, 700, 1000, 1300] },
  { boss: 'tithe_reeve', name: 'tithe_reeve (falls)', site: 'root_granary', depth: 1, ev: 'lampBroken', fell: true, at: [0, 300, 700, 1200, 1800, 2600] },
  // (H4, the Praetory: docs/heights-plan.md §4c, docs/art-critic-pass-praetory.md) the guard-lamp's Barracks Chapel on the
  // Guard House: 4 s into its fight, the lamp hung on its chain over the altar, its guard round it and Brother Cobb at the
  // door; a fallen Praetorian's 4 s, the lamp's light gathering in him, to his standing; Cobb's key told, the chain
  // shivering, through the lamp's drop 1.5 s on and its guard closing round it (the shield's threads); and its breaking
  // (`fell`: its health put at 1 once it's down, staged), the guard lying down
  { boss: 'guard_lamp', site: 'praetory', depth: 0, hold: 4000 },
  { boss: 'guard_lamp', name: 'guard_lamp (standing)', site: 'praetory', depth: 0, ev: 'bossStanding', when: 'coming', at: [0, 1000, 2000, 3000, 3700, 4100, 4600] },
  { boss: 'guard_lamp', name: 'guard_lamp (chain)', site: 'praetory', depth: 0, ev: 'bossLampDown', when: 'coming', at: [0, 500, 1000, 1450, 1600, 1800, 2400, 4000] },
  { boss: 'guard_lamp', name: 'guard_lamp (broken)', site: 'praetory', depth: 0, ev: 'bossLampBroken', fell: true, at: [0, 300, 700, 1200, 1800, 2600] },
  // (the Glass Keep's Legate's Hall) the Glass Legate calls the hall to attention: the ground told from its telling, through
  // the call landing 1.5 s on (his guard held, any called out of the ranks stepping out), to its end 4 s after that
  { boss: 'glass_legate', site: 'praetory', depth: 1, ev: 'bossAttention', when: 'coming', at: [0, 600, 1200, 1500, 1700, 2600, 4000, 5600] },
  // (T6, the Ember Throne's Pit: docs/ember-throne-plan.md §4, docs/art-critic-pass-throne.md) the vessel's fight as the ending
  // is told: 4 s in, the vessel burning in the pit's mouth, the Kindler preaching at the rim, Lucan bound between his guards;
  // a rank of the faithful from its telling at the doorway to its walking up; a flame lane from its telling through its
  // landing 1.6 s on; a rank walking into the fire; the Kindler walking in last; Lucan's verse from its first breath through
  // its 20 s; the flame going out; the vessel broken and the faithful freed (each the sim's own event; run with --secs 260)
  { boss: 'the_vessel', site: 'ember_throne', depth: 2, hold: 4000 },
  { boss: 'the_vessel', name: 'the_vessel (ranks)', site: 'ember_throne', depth: 2, ev: 'bossRanks', when: 'coming', at: [0, 700, 1500, 2500, 4000, 6000] },
  { boss: 'the_vessel', name: 'the_vessel (lane)', site: 'ember_throne', depth: 2, ev: 'bossFlame', at: [0, 600, 1200, 1500, 1700, 2200] },
  { boss: 'the_vessel', name: 'the_vessel (fed)', site: 'ember_throne', depth: 2, ev: 'bossFed', stageFed: true, at: [0, 300, 600, 900, 1300, 2000] },   // (the contract's party cuts every rank down: past 20 s its event is staged, the sim's own shape at the pit's mouth)
  { boss: 'the_vessel', name: 'the_vessel (kindler)', site: 'ember_throne', depth: 2, ev: 'bossKindlerIn', when: 'walking', at: [0, 1200, 2400, 3600, 4400, 5200, 6500] },
  { boss: 'the_vessel', name: 'the_vessel (verse)', site: 'ember_throne', depth: 2, ev: 'bossVerse', when: 'start', at: [0, 3000, 7000, 11000, 15000, 19500] },
  { boss: 'the_vessel', name: 'the_vessel (dark)', site: 'ember_throne', depth: 2, ev: 'bossVerseDone', at: [0, 300, 700, 1200, 1800, 2600] },
  { boss: 'the_vessel', name: 'the_vessel (broken)', site: 'ember_throne', depth: 2, ev: 'bossVesselBroken', at: [0, 300, 700, 1200, 1800, 2600] },
];
// --warn (the telegraph grammar, docs/combat-fx.md): a foe's first heavy blow, shot or heavy shot in a hall, found by its
// attack starting (the sim's atkN and atkKind, there on a checkout before the warnings too, so a before lines up)
const WARNS = [
  { boss: 'skarn_blow', site: 'wickham_keep', depth: 0, warn: 'heavy' },
  { boss: 'skarn_archer', site: 'wickham_keep', depth: 0, warn: 'shot' },
  { boss: 'garrow_blow', site: 'wickham_keep', depth: 1, warn: 'heavy' },
  { boss: 'choir_shot', site: 'drowned_abbey', depth: 1, warn: 'heavyshot' },
];
const LIST = (WARN ? WARNS : CASES).filter((c) => !ONLY || ONLY.split(',').includes(c.boss) || ONLY.split(',').includes(c.name));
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

// ── in the page ─────────────────────────────────────────────────────────────────────────────────────────────────────
// to the boss's floor, the party (fighter, rogue, cleric) at the hall's level with every trial, at the hall's door
async function stagePage({ site, depth, ev, keep, when }) {
  const sim = globalThis.__sim, { makeHero, makeMember, statsFor } = await import('/src/sim/party.js'), { autoAllocate } = await import('/src/sim/attributes.js'), { starterKit } = await import('/src/sim/items.js');
  if (depth) sim.restore({ ...JSON.parse(JSON.stringify(sim.snapshot())), scene: 'dungeon', site, depth });
  for (let i = 0; i < 4; i++) globalThis.__frame(16);
  const L = sim.world.level, hall = L.descentRoom, lv = Math.max(1, (sim.world.roomLevels && sim.world.roomLevels.get(hall.id)) || 1);
  sim.state.trials = { fighter: 1, rogue: 1, mage: 1, cleric: 1, shaman: 1, fighter12: 1, rogue12: 1, mage12: 1, cleric12: 1, shaman12: 1 };
  sim.state.party = ['fighter', 'rogue', 'cleric'].map((c, i) => { const m = i ? makeMember('c' + i, ['Wren', 'Tam'][i - 1], c, lv) : makeHero({ cls: c }); m.level = lv; m.attrs = null; m.autoAttrs = true; autoAllocate(m); m.gear = starterKit(m); m.hp = statsFor(m).maxHp; m.mp = statsFor(m).maxMp; return m; });
  const P = sim.state.player; P.x = P.px = hall.cx + 0.5; P.y = P.py = hall.cy + 0.5;
  sim.state.party.forEach((m, i) => { if (m !== P) { m.x = m.px = P.x + (i === 1 ? 1.2 : -1.2); m.y = m.py = P.y + 1; } });
  globalThis.__bossEv = null; globalThis.__waveAt = null;
  sim.bus.on('bossWave', () => { if (globalThis.__waveAt == null) globalThis.__waveAt = sim.state.t; });
  // (keep: the piece finished, his health held while he works; 'spoil': struck hard enough while he works, his health put
  // at the sim's own mark under where he started, ANVIL_SPOIL of it and a little more, 2 s in)
  if (keep) { const f0 = globalThis.__frame; globalThis.__frame = (ms) => { f0(ms); for (const e of sim.world.enemies || []) if (e.forging > 0) { if (keep === 'spoil') { if (e.forging < 2 && e.hp > e.forgeHp - e.maxHp * 0.06) e.hp = Math.max(1, Math.floor(e.forgeHp - e.maxHp * 0.06)); } else if (e.hp < e.forgeHp) e.hp = e.forgeHp; } }; }
  globalThis.__anvil = null; sim.bus.on('bossAnvil', (e) => { globalThis.__anvil ??= e.spoiled ? 'the piece spoiled' : 'a wight armed'; });   // (Oruth's work's end, named on its line)
  globalThis.__cages = null; sim.bus.on('bossCage', (e) => { if (e.cages) globalThis.__cages = e.cages.map((q) => ({ ...q })); if (e.opened && globalThis.__cages) globalThis.__cages = globalThis.__cages.filter((q) => Math.hypot(q.x - e.x, q.y - e.y) > 0.5); });   // (the Tithe-Reeve's shut cages: toCage)
  if (ev) sim.bus.on(ev, (e) => { if (!globalThis.__bossEv && (!when || e[when]) && (ev !== 'bossFlood' || e.level > 0)) globalThis.__bossEv = { t: sim.state.t, x: e.x ?? P.x, y: e.y ?? P.y }; });
  return { lv, hall: hall.id };
}
// step the fight a frame at a time until a foe starts the attack asked for: where it's meant to land (between the two for
// a shot), or null
function untilAttack(kind, ms) {
  const s = globalThis.__sim, seen = new Map(), fit = (e) => (kind === 'heavy' ? e.atkKind === 'heavy' && !e.bolt : kind === 'shot' ? !!e.bolt && e.atkKind !== 'heavy' : !!e.bolt && e.atkKind === 'heavy');
  for (const e of s.world.enemies || []) seen.set(e, e.atkN || 0);
  globalThis.__lumDraw = false;
  try {
    for (let t = 0; t < ms; t += 33) {
      globalThis.__frame(33);
      for (const e of s.world.enemies || []) {
        const n = e.atkN || 0, was = seen.get(e) ?? n; seen.set(e, n);
        if (n > was && e.hp > 0 && fit(e) && e.aim) return { t: s.state.t, x: e.bolt ? (e.x + e.aim.x) / 2 : e.aim.x, y: e.bolt ? (e.y + e.aim.y) / 2 : e.aim.y };
      }
    }
  } finally { globalThis.__lumDraw = true; }
  return null;
}
function advance(ms) { globalThis.__lumDraw = false; for (let t = 0; t < ms; t += 33) globalThis.__frame(33); globalThis.__lumDraw = true; }
// a W × H crop (--crop) round a screen point (CSS px), from every full-window canvas
function take(cx, cy, W, H) {
  globalThis.__frame(16);
  const d = devicePixelRatio, c = document.createElement('canvas'); c.width = W * d; c.height = H * d;
  const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height);
  for (const cv of document.querySelectorAll('canvas')) {
    const st = getComputedStyle(cv), r = cv.getBoundingClientRect();
    if (cv === c || st.display === 'none' || st.visibility === 'hidden' || r.width * r.height < innerWidth * innerHeight * 0.5) continue;
    g.drawImage(cv, (r.left - (cx - W / 2)) * d, (r.top - (cy - H / 2)) * d, r.width * d, r.height * d);
  }
  return c.toDataURL('image/png');
}

async function run(renderer) {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  await mkdir(join(OUT, renderer), { recursive: true });
  const rows = [];
  for (const C of LIST) {
    const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: DPR }); await quality(p, QUALITY);
    const errs = []; p.on('pageerror', (e) => errs.push(String(e)));
    await p.goto(withQuery(`${base}/index.html?dev&manual&notitle&scene=dungeon&site=${C.site}&renderer=luminati`, QUERY));
    await p.waitForFunction(() => typeof globalThis.__frame === 'function' && globalThis.__sim, null, { timeout: 120000 });
    await p.evaluate(`globalThis.__take = ${take.toString()}; globalThis.__advance = ${advance.toString()}; globalThis.__untilAttack = ${untilAttack.toString()};`);
    const settle = async () => { for (let i = 0; i < 600; i++) { if (await p.evaluate(() => { for (let k = 0; k < 4; k++) globalThis.__frame(16); return !globalThis.__renderer.transiting && (!globalThis.__world3d || globalThis.__world3d.world?.stats.level >= 1); })) return; await p.waitForTimeout(100); } };
    await settle();
    const info = await p.evaluate(stagePage, C);
    await settle(); await modelsIn(p);
    let got = null;
    for (let t = 0; t < SECS * 1000 && !got; t += 250) {
      if (C.warn) { got = await p.evaluate((k) => globalThis.__untilAttack(k, 250), C.warn); continue; }
      await p.evaluate((ms) => globalThis.__advance(ms), 250); await modelsIn(p);
      got = await p.evaluate((C) => {
        const s = globalThis.__sim, P = s.state.player;
        const w0 = globalThis.__waveAt;
        // (toCage: the hero to the nearest shut cage, held there, behind it from the camera; fell: the boss's health put at 1
        // four seconds in)
        if (C.toCage && w0 != null && globalThis.__cages && globalThis.__cages.length && !globalThis.__bossEv) { const q = globalThis.__cages.reduce((a, b) => (Math.hypot(b.x - P.x, b.y - P.y) < Math.hypot(a.x - P.x, a.y - P.y) ? b : a)); P.x = P.px = q.x - 1.1; P.y = P.py = q.y - 1.0; }
        if (C.fell && w0 != null && (s.state.t - w0) > 4) for (const e of s.world.enemies || []) if (e.boss === C.boss && e.hp > 1 && !e.hung) { e.hp = 1; globalThis.__staged = true; }   // (H4: the guard-lamp once its chain is down)
        if (C.ev) return globalThis.__bossEv && { ...globalThis.__bossEv, staged: !!globalThis.__staged };
        const w = globalThis.__waveAt; if (w == null || (s.state.t - w) * 1000 < C.hold) return null;
        const boss = (s.world.enemies || []).find((e) => e.boss === C.boss && e.hp > 0); return boss ? { t: s.state.t, x: boss.x, y: boss.y } : { t: s.state.t, x: P.x, y: P.y };
      }, C);
      // The Quartermaster's issue never fires in his hall (his escort is down by 9 s, his first issue due at 10 s): past 6 s
      // it's staged, the sim's own event for the most hurt of his ranks then (the effect as the game draws it; named so)
      if (C.stage && !got && t >= 6000) got = await p.evaluate(() => { const s = globalThis.__sim, qm = (s.world.enemies || []).find((e) => e.boss === 'quartermaster' && e.hp > 0);
        const rank = (s.world.enemies || []).filter((o) => o !== qm && !o.boss && o.hp > 0 && !o.dead).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
        if (!qm || !rank) return null; s.bus.emit('bossIssue', { id: 'quartermaster', by: qm.id, tid: rank.id, x: rank.x, y: rank.y }); return { t: s.state.t, x: rank.x, y: rank.y, staged: true }; });
      if (C.stageFed && !got && t >= 20000) got = await p.evaluate(() => { const s = globalThis.__sim, v = (s.world.enemies || []).find((e) => e.kind === 'the_vessel' && e.hp > 0);
        if (!v) return null; s.bus.emit('bossFed', { id: 'the_vessel', by: v.id, eid: -1, x: v.x, y: v.y - 1, heal: 0 }); return { t: s.state.t, x: v.x, y: v.y, staged: true }; });
      if (await p.evaluate(() => globalThis.__sim.state.party.every((m) => m.down || m.fallen))) break;
    }
    if (!got) { console.log(`${renderer} ${C.boss}: no ${C.warn || C.ev || 'hold'} in ${SECS} s (lv ${info.lv})`); await p.close(); continue; }
    await modelsIn(p);   // (the clock held: whoever came in with the mechanic)
    const frames = []; let last = 0;
    for (const at of C.at || AT) {
      await p.evaluate((ms) => globalThis.__advance(ms), at - last); last = at;
      frames.push(await p.evaluate(({ x, y, CW, CH }) => { const [sx, sy] = globalThis.__renderer.screenAt(x, y); return globalThis.__take(sx, sy - 20, CW, CH); }, { ...got, CW, CH }));
    }
    rows.push({ name: (C.name || C.boss) + (got.staged ? ' (staged)' : ''), frames, at: C.at || null });
    const strip = await p.evaluate(async (fr) => { const ims = await Promise.all(fr.map(async (u) => { const i = new Image(); i.src = u; await i.decode(); return i; }));
      const c = document.createElement('canvas'); c.width = ims[0].width * ims.length; c.height = ims[0].height; const g = c.getContext('2d'); ims.forEach((im, i) => g.drawImage(im, i * im.width, 0)); return c.toDataURL('image/png'); }, frames);
    await writeFile(join(OUT, renderer, `${(C.name || C.boss).replace(/\W+/g, '_').replace(/_$/, '')}.png`), Buffer.from(strip.split(',')[1], 'base64'));
    const anvil = await p.evaluate(() => globalThis.__anvil);
    console.log(`${renderer} ${C.name || C.boss}: ${C.warn || C.ev || 'hold'} at ${got.t.toFixed(1)} s (lv ${info.lv})${anvil ? ' · ' + anvil : ''}${errs.length ? ' · page errors ' + errs.slice(0, 2).join(' | ') : ''}`);
    await p.close();
  }
  await b.close();
  return rows;
}

const all = {};
await Promise.all(RENDERERS.map(async (r) => { all[r] = await run(r).catch((e) => { console.log(r, e.message); return []; }); }));
const b = await chromium.launch(), p = await b.newPage();
const names = [...new Set(RENDERERS.flatMap((r) => all[r].map((q) => q.name)))];
const jpg = await p.evaluate(async ({ names, all, rs, at, W, H }) => {
  const k = 0.5, cw = W * k, ch = H * k, lab = 120, gap = 12;
  const c = document.createElement('canvas'); c.width = lab + rs.length * (at.length * cw + gap); c.height = 24 + names.length * (ch + 4);
  const g = c.getContext('2d'); g.fillStyle = '#100c16'; g.fillRect(0, 0, c.width, c.height); g.font = '12px ui-monospace, Menlo, monospace';
  rs.forEach((r, ri) => { g.fillStyle = '#c8baa2'; g.fillText(`${r} · +${at.map((a) => a / 1000).join(' · ')} s`, lab + ri * (at.length * cw + gap), 15); });
  for (const [ni, n] of names.entries()) {
    const y = 24 + ni * (ch + 4); g.fillStyle = '#f0c880'; g.fillText(n, 6, y + ch / 2);
    for (const [ri, r] of rs.entries()) { const row = all[r].find((q) => q.name === n); if (!row) continue;
      if (row.at) { g.fillStyle = '#c8baa2'; g.fillText(`+${row.at.map((a) => a / 1000).join(' · ')} s`, 6, y + ch / 2 + 16); }   // (its own moments)
      for (const [fi, u] of row.frames.entries()) { const im = new Image(); im.src = u; await im.decode(); g.drawImage(im, lab + ri * (at.length * cw + gap) + fi * cw, y, cw, ch); } }
  }
  return c.toDataURL('image/jpeg', 0.86);
}, { names, all, rs: RENDERERS, at: AT, W: CW, H: CH });
await writeFile(join(OUT, 'sheet.jpg'), Buffer.from(jpg.split(',')[1], 'base64'));
await b.close(); srv?.close();
console.log(`done: ${names.length} bosses · ${join(OUT, 'sheet.jpg')}`);
