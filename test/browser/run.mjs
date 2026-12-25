// run.mjs — `npm run test:browser`: browser tests over a local static server.
//   1. replay parity: the scripted session's end-state hash in Chromium and WebKit equals Node's
//      (the sim must be bit-identical on V8 and JavaScriptCore — AGENTS.md rule 1, dev plan §2.13)
//   2. game slots (Chromium): v3 save → slot 1, new game in slot 2 with its own seed,
//      persistence, switching back, deleting
//   3. M3 exit test (Chromium): create → play → a Fallen companion → temple → resurrect →
//      wipe → wake at the temple, Weakened → inn rest → reload keeps the hero
//   4. boot and intro (Chromium): splash → loading → tap to begin → title → Begin → the six
//      cards in order, with their music → creation; The Chronicle replays it from the title
//   5. every class in a fight (Chromium): a party of each class walks into a room; the fight
//      runs (the sim keeps ticking) with no page errors — a renderer table without the cleric
//      once threw at the first HP bar and froze the game
//   6. talk to Maudry (Chromium, manual clock): tap her across the square → the hero walks over (and turns to her) →
//      the dialogue window → lines → choices → her flag set in the sim → Show me who's looking opens
//      the tavern's hiring board
//   7. Maudry's errand (Chromium, manual clock): "Anything I can do?" → accept → the toast, the
//      tracker line, the Journal card with its counters, Track / untrack, the compass's quest row
// Local runs skip an engine that isn't installed; CI (CI=true) requires both.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, webkit } from 'playwright';
import { scriptedSession } from '../fixtures/session.mjs';
import { PLACES } from '../../src/ui/wallmap.js';
import { RAID_SITES } from '../../src/sim/raid.js';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.css': 'text/css' };
const srv = createServer(async (req, res) => {
  const p = normalize(join(ROOT, decodeURIComponent(req.url.split('?')[0])));
  if (!p.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
  try { const b = await readFile(p); res.writeHead(200, { 'Content-Type': MIME[extname(p)] || 'application/octet-stream' }); res.end(b); } catch (e) { res.writeHead(404); res.end(); }
});
await new Promise((r) => srv.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${srv.address().port}`;
const CI = !!process.env.CI, GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
// CI's runners draw WebGL in software and are sometimes loaded: a page's main thread can stall for longer than Playwright's
// 30 s default, and a step that's fine on a quiet runner times out (2026-10-10, six of twelve runs: the creation screens'
// taps, the art review's page load). On CI every wait is patient (SLOW× the explicit ones, PATIENT for the defaults);
// a real failure still fails, only later.
const SLOW = Number(process.env.SLOW) || (CI ? 3 : 1), PATIENT = 30000 * SLOW;   // (SLOW=3: CI's patience without its WebKit, on a slow machine)
function patient(b) {
  if (!b) return b;
  const ctx = b.newContext.bind(b);
  // (the budget, docs/luminati-only-cleanup.md step 4: Luminati drawing in software costs ~50 s a page load here, so the
  // flow checks run with no world drawn, main.js ?world=off, kept for the tab; the checks about the world itself, the
  // M3 loop, Luminati's can't-start message and the render3d section, ask for it with &world=on)
  b.newContext = async (o) => { const c = await ctx(o); c.setDefaultTimeout(PATIENT); c.setDefaultNavigationTimeout(PATIENT);
    await c.addInitScript(() => { try { if (!sessionStorage.getItem('emberfall.world')) sessionStorage.setItem('emberfall.world', 'off'); if (!sessionStorage.getItem('emberfall.firstopen')) sessionStorage.setItem('emberfall.firstopen', 'off'); } catch { /* no storage */ } });   // (firstopen: the windows' first-open cards off for the flows; their own check turns them on)
    // (LOOK=aaa: the whole suite with that look on, as the Developer menu stores it: flags.js; docs/aaa-look-proposal.md;
    // set where none is stored, so the menu's own row can still turn it off: 15c3e)
    if (process.env.LOOK) await c.addInitScript((look) => { try { const k = 'emberfall.graphics'; const g = JSON.parse(localStorage.getItem(k) || '{}'); if (!g.look) localStorage.setItem(k, JSON.stringify({ ...g, look })); } catch { /* no storage */ } }, process.env.LOOK);
    return c; };   // (newPage makes its context through this)
  return b;
}
async function launch(type, name) {
  try { return patient(await type.launch(type === chromium ? { args: GL } : {})); } catch (e) {
    if (type === chromium && existsSync('/opt/pw-browsers/chromium')) return patient(await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: GL }));
    if (CI) throw e;
    console.log(`SKIP ${name}: not installed here (CI runs it)`); return null;
  }
}
// The creation screens, a step at a time, each tap checked: an option is tapped until it's chosen, Next (or Begin) until
// the step dots move on or the sheet closes. (CI's "creation screens' taps" flake, 2026-10-10; and run 270, 2026-11-01,
// where the cause was the game's loop never starting under ?dev, main.js: a lost tap and a stopped sim look alike from
// here, so the flow now fails at the step that didn't move.)
const dots = (p) => p.evaluate(() => (document.querySelector('#createWrap.on') ? document.querySelectorAll('#create .dots i.on').length : 99));
async function createStep(p, { pick, name, begin = false } = {}) {
  if (pick) for (let k = 0; k < 4; k++) {
    await p.locator('#create .opt', { hasText: pick }).first().tap();
    if (await p.locator('#create .opt.on', { hasText: pick }).count()) break;
    await p.waitForTimeout(250);
  }
  if (name !== undefined) await p.fill('#create input', name);
  const at = await dots(p);
  for (let k = 0; k < 4 && (await dots(p)) === at; k++) {
    await p.locator('#create .nav .pri', begin ? { hasText: 'Begin' } : {}).tap();
    await p.waitForFunction((n) => !document.querySelector('#createWrap.on') || document.querySelectorAll('#create .dots i.on').length !== n, at, { timeout: 5000 * SLOW }).catch(() => null);
  }
}
// the first steps (ui/firststeps.js, GDD §6.1 v1.64): up once the square is, after creation; each card read through with
// Next (or let go with Skip). Returns the cards seen: [id, rang something] each.
async function firstSteps(p, { skip = false } = {}) {
  const up = await p.waitForSelector('#steps.on', { timeout: 60000 * SLOW }).then(() => true).catch(() => false);
  if (!up) return null;
  const seen = [];
  for (let k = 0; k < 20 && (await p.locator('#steps.on').count()); k++) {
    seen.push(await p.evaluate(() => [globalThis.__ui.firstSteps.step, !document.querySelector('#steps .ring.none')]));
    await p.locator(skip ? '#steps .skip' : '#steps .pri').tap(); await p.waitForTimeout(200);
  }
  return seen;
}
const results = [];
// a game page is up: the sim exists and, unless it's a preview, the boot (splash → loading) has
// been tapped through to the title
async function booted(p) {
  await p.waitForFunction(() => !!globalThis.__sim && !window.__old, null, { timeout: 60000 });
  if (await p.locator('#cine.on, #bootSplash').count()) {
    await p.waitForSelector('#cine .begin:not([hidden])', { timeout: 60000 }); await p.tap('#cine'); await p.waitForSelector('#titleWrap.on', { timeout: 10000 * SLOW });
  }
  await p.waitForTimeout(500);
}
const check = (name, ok, detail) => { results.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ' · ' + detail : ''}`); };

// 1. replay parity
const node = scriptedSession();
check('node: session replays to its own hash', node.endHash === node.replayHash, `${node.endHash} (L${node.level} ${node.xp}xp ${node.gold}g)`);
for (const [type, name] of [[chromium, 'chromium'], [webkit, 'webkit']]) {
  const b = await launch(type, name); if (!b) continue;
  const p = await b.newPage();
  await p.goto(`${base}/test/browser/replay.html`); await p.waitForFunction(() => window.__result, null, { timeout: 120000 });
  const r = await p.evaluate(() => window.__result);
  check(`${name}: same end state as node`, !r.error && r.endHash === node.endHash && r.replayHash === node.endHash, r.error || r.endHash);
  await b.close();
}

// 2. game slots (needs WebGL2 for the game page: chromium + SwiftShader)
{
  const b = await launch(chromium, 'chromium');
  if (b) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }), p = await ctx.newPage();
    const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    const game = `${base}/index.html`;
    const ready = () => booted(p);
    const reloadVia = async (fn) => { await p.evaluate(() => (window.__old = 1)); await fn(); await ready(); };
    const menu = async () => { if (!(await p.locator('#titleWrap.on').count())) { await p.tap('#menuBtn'); await p.waitForTimeout(300); } await p.locator('#title button', { hasText: 'Game slots' }).tap(); await p.waitForTimeout(300); };
    await p.goto(game + '?scene=town&dev'); await ready();            // a preview page never autosaves: seed a v3 player's save
    await p.evaluate(() => { const s = globalThis.__sim.snapshot(); s.party[0].name = 'Legacy'; s.counters.gold = 123; localStorage.clear();
      for (const k of ['created', 'bench', 'temple']) delete s[k];                  // a v3 save predates these
      localStorage.setItem('emberhold.save', JSON.stringify({ version: 3, savedAt: Date.now(), data: s })); });
    await p.goto(game + '?dev'); await ready();
    const m1 = await p.evaluate(() => ({ name: globalThis.__sim.state.party[0].name, gold: globalThis.__sim.state.counters.gold, seed: globalThis.__sim.seed }));
    check('slots: v3 save migrates into slot 1', m1.name === 'Legacy' && m1.gold === 123);
    check('slots: an old save opens on the title with Continue', await p.locator('#title button.pri', { hasText: 'Continue' }).isVisible());
    await menu();
    await reloadVia(() => p.locator('.slot.empty button').first().tap());
    const s2 = await p.evaluate(() => ({ seed: globalThis.__sim.seed, gold: globalThis.__sim.state.counters.gold, created: globalThis.__sim.state.created }));
    check('slots: slot 2 is a new game with its own seed, waiting for its hero', s2.seed !== m1.seed && s2.gold === 0 && !s2.created);
    await p.evaluate(() => { const s = globalThis.__sim; s.commands.push({ type: 'createHero', cls: 'rogue', look: 'hero_rogue', origin: 'thornwick_born', name: 'Wick' }); for (let i = 0; i < 3; i++) s.tick(); });
    await p.evaluate(() => { globalThis.__sim.state.counters.gold = 77; window.dispatchEvent(new Event('pagehide')); });
    await p.waitForTimeout(200); await reloadVia(() => p.reload());
    check('slots: slot 2 progress persists', (await p.evaluate(() => globalThis.__sim.state.counters.gold)) === 77);
    await menu();
    await reloadVia(() => p.locator('.slot button.pri').first().tap());
    const back = await p.evaluate(() => ({ name: globalThis.__sim.state.party[0].name, gold: globalThis.__sim.state.counters.gold }));
    check('slots: slot 1 intact after switching', back.name === 'Legacy' && back.gold === 123);
    await menu();
    await p.locator('.slot button.del').first().tap(); await p.locator('.slot button.del').first().tap();
    // (waited for, not a fixed 400 ms: with Luminati drawing the world in software on CI, the page's thread is busy)
    await p.waitForFunction(() => document.querySelectorAll('.slot.empty').length === 2, null, { timeout: 15000 * SLOW }).catch(() => {});
    check('slots: slot 2 deleted', (await p.locator('.slot.empty').count()) === 2);
    check('slots: no page errors', errs.length === 0, errs.join(' | '));
    await b.close();
  }
}
// 2b. the Lampdream with your company (a PROTOTYPE, docs/dream-region-proposal.md §7): a slot with a company → the menu's
//     Developer → The Lampdream (its row says your company goes in) → the preview on Stillhome with that company → walking
//     into the Wickwife starts her fight at the hero's level → Back to your game → the slot exactly as it was saved
{
  const b = await launch(chromium, 'chromium');
  if (b) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }), p = await ctx.newPage();
    const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    const game = `${base}/index.html`, LV = 23;
    // (the slot's game: what the dream could have changed, were it kept. The page that opens the slot saves it again as it
    // boots, so not the stored text itself: its seed, clock, purse, company, where it stands and what it carries)
    const slotNow = () => p.evaluate(async () => { const m = await import('/src/persist/save.js'), r = await m.readSlot(3), d = r && r.data;
      return d ? JSON.stringify({ seed: d.seed, t: d.t, counters: d.counters, party: d.party.map((q) => [q.name, q.cls, q.level, q.xp, q.hp]), scene: d.scene, region: d.region, x: d.player.x, y: d.player.y, bag: (d.bag || []).length, camps: d.camps || {}, bosses: d.bosses || {} }) : null; });
    await p.goto(game + '?slot=3&notitle&dev'); await booted(p);
    await p.evaluate((lv) => { const s = globalThis.__sim; if (!s.state.created) { s.commands.push({ type: 'createHero', cls: 'fighter', look: 'hero_knight', origin: 'thornwick_born', name: 'Dreamer' }); for (let i = 0; i < 3; i++) s.tick(); }
      s.state.counters.gold = 1e6; for (const i of [1, 3]) { s.commands.push({ type: 'hire', idx: i }); s.tick(); }   // (a company: the hero and two hires from the board)
      for (const m of s.state.party) m.level = lv; s.state.counters.gold = 4321; window.dispatchEvent(new Event('pagehide')); }, LV);
    await p.waitForTimeout(400);
    await p.tap('#menuBtn'); await p.waitForSelector('#titleWrap.on', { timeout: 10000 * SLOW });
    await p.locator('#title button', { hasText: 'Developer' }).click();
    const row = await p.locator('#title button', { hasText: 'The Lampdream' }).textContent();
    await Promise.all([p.waitForURL(/region=dream/, { timeout: 30000 * SLOW }), p.locator('#title button', { hasText: 'The Lampdream' }).click()]);
    const went = p.url(), handed = await p.evaluate(() => { try { const d = JSON.parse(sessionStorage.getItem('emberfall.dreamer') || 'null'); return d ? { slot: d.slot, lv: d.data.party[0].level } : null; } catch { return null; } });
    await p.goto(went + '&dev'); await booted(p);   // (the menu's link has no ?dev; the copy is the tab's, carried over)
    const before = await slotNow();   // (the slot as the menu's go saved it, on its way into the dream)
    const inDream = await p.evaluate(() => { const s = globalThis.__sim; return { region: s.world.region, kind: s.world.kind, name: s.state.party[0].name, lv: s.state.party[0].level, n: s.state.party.length, gold: s.state.counters.gold }; });
    const fight = await p.evaluate(() => {
      const s = globalThis.__sim, p0 = s.state.player, c = { x: 82, y: 50, reach: 6 };   // (camps.js dream_wickwife)
      p0.x = p0.px = c.x; p0.y = p0.py = c.y + c.reach - 0.8; p0.path = null;
      for (let i = 0; i < 20 && !(s.battle && s.battle.camp); i++) s.tick();
      const b = s.battle, got = b && b.camp ? { camp: b.camp.id, level: b.level, foes: (s.world.enemies || []).filter((e) => !e.idle).map((e) => e.kind + e.lvl), xp0: s.state.party[0].xp } : null;
      if (got) for (let i = 0; i < 1600 && s.battle && s.state.party[0].xp === got.xp0; i++) { for (const m of s.state.party) m.hp = Math.max(m.hp, 9999); s.tick(); }   // (fought to its first kill, up to 80 s, the company kept standing: what it pays, were the dream kept; since round 6 a dread takes 36–53 s, so a fixed 15 s was a coin toss)
      if (got) got.xp = s.state.party[0].xp;
      return got;
    });
    await p.evaluate(() => globalThis.__ui.title.open('pause'));
    await p.locator('#title button', { hasText: 'Developer' }).click();
    await Promise.all([p.waitForURL(/slot=3/, { timeout: 30000 * SLOW }), p.locator('#title button', { hasText: 'Back to your game' }).click()]);
    const after = await slotNow(), copy = await p.evaluate(() => { try { return sessionStorage.getItem('emberfall.dreamer'); } catch { return 'x'; } });
    check('dream: the menu\'s row says your company goes in, and nothing there is kept', /Your company goes in; nothing there is kept/.test(row || ''), row);
    check('dream: the menu hands the slot\'s company to the preview, and it wakes on Stillhome with it', /scene=overland&region=dream/.test(went) && handed && handed.slot === 3 && handed.lv === LV && inDream.region === 'dream' && inDream.kind === 'overland' && inDream.name === 'Dreamer' && inDream.lv === LV && inDream.n === 3 && inDream.gold === 4321, JSON.stringify({ went, handed, inDream }));
    check('dream: walking into the Wickwife starts her fight at the hero\'s level and two over (camps.js over), and it pays (in the dream)', !!fight && fight.camp === 'dream_wickwife' && fight.level === LV + 2 && fight.foes.includes('wickwife' + (LV + 2)) && fight.xp > fight.xp0, JSON.stringify(fight));
    check('dream: a fight in the dream, then Back to your game: the slot exactly as it was saved going in, the copy let go', !!before && after === before && copy === null, after === before ? `${(before || '').length} chars` : `${before} → ${after}`);
    check('dream: no page errors', errs.length === 0, errs.join(' | '));
    await b.close();
  }
}
// 3. M3 exit test: create → play → Fallen → temple → resurrect → wipe → temple → inn → reload
{   // (on Luminati, the only renderer: docs/luminati-only-cleanup.md; it ran on both, 2026-11-02 to 11-09)
  const b = await launch(chromium, 'chromium');
  if (b) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }), p = await ctx.newPage();
    const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    const game = `${base}/index.html`, Q = '&world=on', M = 'm3';
    const ready = () => booted(p);
    const S = (fn, arg) => p.evaluate(fn, arg);
    await p.goto(game + '?dev&slot=1' + Q); await S(() => { localStorage.clear(); indexedDB.deleteDatabase('emberfall'); });
    await p.goto(game + '?dev&slot=1' + Q); await ready();
    // create, through the screens
    await p.locator('#title button.pri', { hasText: 'Begin' }).tap(); await p.waitForSelector('#cine .skip:not([hidden])');
    await p.tap('#cine .skip'); await p.waitForSelector('#createWrap.on'); await p.waitForTimeout(300);   // the intro (section 4 plays it through)
    await createStep(p, { pick: 'Fighter' }); await createStep(p, { pick: 'Barbarian' }); await createStep(p); await createStep(p, { pick: 'Redhand deserter' });   // (the third: Born, the roll as offered)
    await createStep(p, { name: 'Brann<script>' }); await createStep(p, { begin: true }); await p.waitForTimeout(600);
    {   // the first steps over the square, once it's up: the eight cards in order, all but the first and last ringing what they're about
        // (but the map's: its button is the minimap, v1.72, and the square's home screen has none, so it rings only out of the square)
      const st = await firstSteps(p), ids = (st || []).map((q) => q[0]).join(',');
      check(M + ': the first steps after Ready, each card on what it is about, the sim held, then gone', ids === 'move,hero,compass,journal,map,menu,square,errand'
        && st.slice(1, -1).every((q) => q[1] || q[0] === 'map') && !(await p.locator('#steps.on').count()), JSON.stringify(st));
    }
    // (waited for: on Luminati the sim holds still while the town's level builds, slowly in software GL)
    await p.waitForFunction(() => globalThis.__sim.state.created, null, { timeout: 30000 * SLOW, polling: 100 }).catch(() => null);
    const h = await S(() => { const q = globalThis.__sim.state.party[0]; return { name: q.name, cls: q.cls, actor: q.actor, origin: q.origin, created: globalThis.__sim.state.created, born: q.born, perks: q.perks }; });
    check(M + ': created through the screens (name cleaned)', h.created && h.name === 'Brannscript' && h.cls === 'fighter' && h.actor === 'hero_barbarian' && h.origin === 'redhand_deserter', JSON.stringify(h));
    check(M + ': born with the roll the Born step showed (six points, a trait: GDD §6.1 v1.64)', !!h.born && Object.values(h.born).reduce((a, b) => a + b, 0) === 6 && Array.isArray(h.perks) && h.perks.length >= 1, JSON.stringify({ born: h.born, perks: h.perks }));
    // hire at the tavern (the square's service bar)
    // (the Lantern Guild's sellswords, GDD §6.2: each card shows its rank word, perks and fee; hiring pays it)
    await S(() => { globalThis.__sim.state.counters.gold = 2000; });
    await p.locator('#hubBar button[data-k=tavern]').tap(); await p.waitForTimeout(400);
    await p.locator('#hubSheet [data-go=hire]').tap(); await p.waitForTimeout(300);
    const card = await p.locator('#hubSheet .merc.sw').filter({ has: p.locator('[data-hire="1"]') }).innerText();
    const want = await S(() => { const c = globalThis.__sim.heroes.roster()[1]; return { rank: c.rank, n: c.perks.length, fee: c.rank === 'wick' ? 30 * c.level : c.rank === 'lamp' ? 90 * c.level : c.rank === 'lantern' ? 250 * c.level : 600 * c.level }; });
    await p.locator('#hubSheet [data-hire="1"]').tap(); await p.waitForTimeout(300); await p.locator('#hubSheet .close').tap();
    const paid = 2000 - (await S(() => globalThis.__sim.state.counters.gold));
    check(M + ': hired a companion at the tavern: its card showed rank, perks and fee, and the Guild took the fee', (await S(() => globalThis.__sim.state.party.length)) === 2
      && new RegExp(want.rank, 'i').test(card) && new RegExp(`Fee ${want.fee} gold`).test(card) && paid === want.fee, `${want.rank} · fee ${want.fee} · paid ${paid}`);
    // wages on screen (GDD §6.2): the line under the gold, the card's tag, the Contract tab, and the Guild's terms
    await p.waitForTimeout(1200);
    const wageLine = await p.locator('#hudWage').innerText().catch(() => ''), tag = await p.locator('#party .card[data-idx="1"] .wg').innerText().catch(() => '');
    await p.locator('#hubBar button[data-k=tavern]').tap(); await p.waitForTimeout(300); await p.locator('#hubSheet [data-go=hire]').tap(); await p.waitForTimeout(300);
    await p.locator('#hubSheet [data-terms]').tap(); await p.waitForTimeout(300);
    const terms = await p.locator('#gterms.on').innerText().catch(() => ''), rows = await p.locator('#gterms tr').count();
    await p.locator('#gterms .x').tap(); await p.locator('#hubSheet .close').tap(); await p.waitForTimeout(200);
    await p.locator('#party .card[data-idx="1"]').tap(); await p.waitForTimeout(400);
    await p.locator('#gearSheet [data-view=contract]').tap(); await p.waitForTimeout(300);
    const contract = await p.locator('#gearSheet .ct').innerText().catch(() => '');
    // the ✕ is a thumb's size and clear of the member tabs (the owner, 2026-10-04: it overlapped the last tab by 3 px)
    const xb = await p.evaluate(() => { const x = document.querySelector('#gearSheet .x').getBoundingClientRect(), t = document.querySelector('#gearSheet .tabs').getBoundingClientRect(); return { w: x.width, h: x.height, gap: t.top - x.bottom }; });
    check('character window: the close button is 44 px and clear of the member tabs', xb.w >= 44 && xb.h >= 44 && xb.gap >= 0, JSON.stringify(xb));
    await p.locator('#gearSheet [data-close]').tap(); await p.waitForTimeout(300);
    check(M + ': wages on screen: the gold line, the card tag, the Contract tab, the Guild\'s terms', /−\d+ · dawn \d+m/.test(wageLine) && /◆ \d+\/D/i.test(tag)
      && /The Guild.s terms/i.test(terms) && rows === 5 && /Loyalty/i.test(contract) && /gold a dawn/i.test(contract), `${wageLine} | ${tag} | rows ${rows} | ${contract.split('\n').slice(0, 3).join(' / ')}`);
    // play: into a dungeon room; the companion is Downed and left behind → Fallen (a ghost)
    const room = async (hp) => S(async (hp) => {
      const s = globalThis.__sim, { isWalkable } = await import('/src/sim/world.js'), snap = s.snapshot(); snap.scene = 'dungeon'; snap.depth = 0; s.restore(snap);
      const L = s.world.level, r = L.rooms.find((q) => q !== L.entrance); let best = null, bd = 1e9;
      for (const [k, c] of L.cells) { if (c.kind !== 'floor' || c.room !== r.id) continue; const [x, y] = k.split(',').map(Number); const d = Math.hypot(x - r.cx, y - r.cy); if (d < bd && isWalkable(s.world, x + 0.5, y + 0.5)) { bd = d; best = [x, y]; } }
      s.state.player.x = best[0] + 0.5; s.state.player.y = best[1] + 0.5; for (const [i, v] of hp.entries()) if (v !== null) s.state.party[i].hp = v;
    }, hp);
    await room([null, 1]);
    // (a live fight on the real clock: 11.6 s of the sim, 44-49 s here at a few frames a second in software GL, longer on
    // CI's runner, so given the CI allowance the waits after it have; run 412 timed out at the plain minute)
    await p.waitForFunction(() => { const c = globalThis.__sim.state.party[1]; c.hp = Math.min(c.hp, 1); return c.down; }, null, { timeout: 60000 * SLOW, polling: 50 });
    await S(() => { const s = globalThis.__sim, E = s.world.level.entrance; s.state.player.x = E.cx + 0.5; s.state.player.y = E.cy + 0.5; });
    await p.waitForTimeout(400);
    // (waited for, not timed: Luminati in software GL runs a few frames a second here, so 400 ms is barely a tick)
    await p.waitForFunction(() => globalThis.__sim.state.party[1].fallen, null, { timeout: 20000 * SLOW, polling: 100 }).catch(() => null);
    await p.waitForSelector('#party .card.fallen', { timeout: 5000 * SLOW }).catch(() => null);
    check(M + ': left behind while Downed → slain, shown as SLAIN', (await S(() => globalThis.__sim.state.party[1].fallen)) === true && (await p.locator('#party .card.fallen').count()) === 1 && /SLAIN/.test(await p.locator('#party .card.fallen').innerText()));
    // back to town (dev shortcut for the walk), the temple raises them
    await S(() => { const s = globalThis.__sim, snap = s.snapshot(); snap.scene = 'town'; s.restore(snap); const a = s.world.arrivals.temple; s.state.player.x = a.x; s.state.player.y = a.y; });
    await p.waitForTimeout(800);
    await p.locator('#hubBar button[data-k=temple]').tap(); await p.waitForTimeout(400);
    await p.locator('#hubSheet [data-go=raise]').tap(); await p.waitForTimeout(300);
    const g0 = await S(() => globalThis.__sim.state.counters.gold);
    await p.locator('#hubSheet [data-raise]').tap();
    // (the raise is a command the sim takes on its next tick: wait for it, not a fixed time, on a loaded runner)
    const raised = await p.waitForFunction(() => { const c = globalThis.__sim.state.party[1]; return !c.fallen && c.hp > 0; }, null, { timeout: 15000 * SLOW, polling: 100 }).then(() => true, () => false);
    const g1 = await S(() => globalThis.__sim.state.counters.gold);
    check(M + ': the temple raises the slain (free: hero level 5 or lower, once a day)', raised && g1 === g0, JSON.stringify({ raised, g0, g1 }));
    await p.locator('#hubSheet .close').tap();
    // a wipe: everyone at 1 HP in a room → wake at the temple, Weakened, a quarter of the gold gone
    await S(() => globalThis.__sim.bus.on('defeat', (d) => (window.__lost = d.lost)));
    await room([1, 1]);
    // (held at 1 HP while we wait: on a slow real-time clock the lull's regen could outlast the timeout)
    await p.waitForFunction(() => { const s = globalThis.__sim; if (s.state.scene === 'town') return true; for (const m of s.state.party) if (!m.down) m.hp = Math.min(m.hp, 1); return false; }, null, { timeout: 60000 * SLOW, polling: 50 });
    const w = await S(() => { const s = globalThis.__sim, a = s.world.arrivals.temple, p = s.state.player; return { near: Math.hypot(p.x - a.x, p.y - a.y) < 1.5, weak: s.state.party.every((m) => m.weakUntil > 0), fallen: s.state.party.some((m) => m.fallen), gold: s.state.counters.gold, lost: window.__lost }; });
    check(M + ': a wipe wakes the party at the temple, Weakened, a quarter of the gold gone', w.near && w.weak && !w.fallen && w.lost > 0 && w.lost === Math.floor((w.gold + w.lost) * 0.25), JSON.stringify(w));
    // the defeat screen stands between the fight and the town: where, the last blow, the cost; OK to wake
    await p.waitForSelector('#defeat.on', { timeout: 5000 * SLOW }).catch(() => null);
    const recap = await p.locator('#defeat').innerText().catch(() => '');
    check(M + ': the defeat screen says where the party fell, who struck the last blow, and what it cost', /The party is beaten/.test(recap) && /floor 1 · a level \d+ room · wave \d+/i.test(recap) && /went down last, to (an? |one of )/.test(recap) && /Weakened for 10 minutes/.test(recap) && new RegExp(`−${w.lost} gold`).test(recap), recap.replace(/\n/g, ' · ').slice(0, 220));
    // (waited for: on Luminati the wake also builds the town's level, slowly in software GL)
    await p.locator('#defeat button').tap(); await p.waitForFunction(() => !document.querySelector('#defeat.on'), null, { timeout: 20000 * SLOW, polling: 100 }).catch(() => null);
    check(M + ': "Wake at the temple" closes it, and the town is there', !(await p.locator('#defeat.on').count()));
    await p.waitForTimeout(1100);
    const chip = await p.locator('#hudLine3 .chip', { hasText: 'weakened' }).innerText().catch(() => '');
    check(M + ': the HUD says Weakened, with the minutes it has left', /^weakened · (10|9) min$/.test(chip.trim()), chip);
    // the inn lifts Weakened
    await p.waitForTimeout(600);
    await p.locator('#hubBar button[data-k=inn]').tap(); await p.waitForTimeout(400);
    await p.locator('#hubSheet [data-go=rest]').tap(); await p.waitForTimeout(300); await p.locator('#hubSheet [data-rest]').tap(); await p.waitForTimeout(400);
    await p.waitForFunction(() => globalThis.__sim.state.party.every((m) => !m.weakUntil), null, { timeout: 15000 * SLOW, polling: 100 }).catch(() => null);
    check(M + ': resting at the inn lifts Weakened', (await S(() => globalThis.__sim.state.party.every((m) => !m.weakUntil))) === true);
    // it all saved
    await S(() => window.dispatchEvent(new Event('pagehide'))); await p.evaluate(() => (window.__old = 1)); await p.reload(); await ready();
    const r = await S(() => { const s = globalThis.__sim.state; return { name: s.party[0].name, actor: s.party[0].actor, n: s.party.length, created: s.created }; });
    check(M + ': the hero and party survive a reload; the title offers Continue', r.created && r.name === 'Brannscript' && r.actor === 'hero_barbarian' && r.n === 2 && await p.locator('#title button.pri', { hasText: 'Continue' }).isVisible(), JSON.stringify(r));
    check(M + ': no page errors', errs.length === 0, errs.join(' | '));
    await b.close();
  }
}
// 4. boot and intro: splash → loading → tap to begin → title → Begin → six cards → creation
{
  const b = await launch(chromium, 'chromium');
  if (b) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }), p = await ctx.newPage();
    const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    const game = `${base}/index.html?dev&slot=1`, C = (fn) => p.evaluate(fn);
    await p.goto(game); await C(() => { localStorage.clear(); indexedDB.deleteDatabase('emberfall'); });
    await p.goto(game);
    check('boot: the studio splash is up before any script', (await p.locator('#bootSplash, #cine .splash:not([hidden])').first().textContent()).includes('No Game Studios'));
    await p.waitForSelector('#cine .load:not([hidden])', { timeout: 60000 });
    const tip = await p.locator('#cine .tip').textContent();
    await p.waitForSelector('#cine .begin:not([hidden])', { timeout: 60000 });
    const t0 = await C(() => globalThis.__sim.state.tick);
    await p.waitForTimeout(600);
    check('boot: the loading screen shows a tip, and the sim waits', tip.length > 0 && (await C(() => globalThis.__sim.state.tick)) === t0, tip);
    await p.tap('#cine'); await p.waitForSelector('#titleWrap.on');
    check("boot: tap to begin → the title, Thornwick's music under it", (await C(() => globalThis.__ui.cinema.music)) === 'thornwick' && (await p.locator('#title .tag').textContent()).includes('The heroes of this age are not available… Looks like it is up to you.'));
    await p.locator('#title button.pri', { hasText: 'Begin' }).tap();
    const seen = [];
    for (let k = 0; k < 6; k++) {
      await p.waitForFunction((k) => globalThis.__ui.cinema.card === k, k, { timeout: 10000 * SLOW }); await p.waitForTimeout(500);
      seen.push([await p.locator('#cine .age').textContent(), await C(() => globalThis.__ui.cinema.music)]);
      await p.tap('#cine'); await p.waitForTimeout(300);                                // every line at once
      if (k === 5) seen.push(await p.locator('#cine .say span.last').textContent());
      if (k < 5 || await p.locator('#cine.on').count()) await p.tap('#cine', { timeout: 5000 * SLOW }).catch(() => {});   // the next card (the last hands over to creation by itself: on a loaded machine it had, and the tap waited 90 s on a covered #cine)
    }
    await p.waitForSelector('#createWrap.on', { timeout: 10000 * SLOW });
    check('intro: six cards in order, the Fall\'s music unbroken through cards 3–5', JSON.stringify(seen.slice(0, 6)) === JSON.stringify([['The Kindling', 'kindling'], ['The Solmere Empire', 'empire'], ['The Fall', 'fall'], ['The Long Dim', 'fall'], ['Year 301 of the Dim', 'fall'], ['Thornwick', 'thornwick']]), JSON.stringify(seen));
    check('intro: it closes on "Looks like it is up to you." and hands over to creation', seen[6].trim() === 'Looks like it is up to you.' && (await C(() => globalThis.__ui.cinema.playing)) === false);
    await createStep(p, { pick: 'Rogue' }); await createStep(p); await createStep(p);                                 // (the look and the roll as offered)
    await createStep(p, { pick: 'Thornwick' }); await createStep(p, { name: 'Wick' }); await createStep(p, { begin: true }); await p.waitForTimeout(3000);
    await firstSteps(p, { skip: true });                                              // (let go: Skip)
    check('intro: the music fades out into play', (await C(() => globalThis.__sim.state.created)) && (await C(() => globalThis.__ui.cinema.music)) === null);
    // (the Chronicle is on the title, not the ☰ menu: the owner's menus, 2026-11-13, ui/title.js)
    const inPause = await (async () => { await p.tap('#menuBtn'); await p.waitForSelector('#titleWrap.on'); const n = await p.locator('#title button', { hasText: 'The Chronicle' }).count(); await p.evaluate(() => globalThis.__ui.title.close()); return n; })();
    await p.evaluate(() => globalThis.__ui.title.open('title')); await p.locator('#title button', { hasText: 'The Chronicle' }).tap(); await p.waitForSelector('#cine .skip:not([hidden])');
    const replay = await C(() => globalThis.__ui.cinema.card);
    await p.tap('#cine .skip'); await p.waitForSelector('#titleWrap.on');
    check('the Chronicle replays the intro from the title (not from the ☰ menu), and Skip returns to it', inPause === 0 && replay === 0 && (await p.locator('#title button.pri', { hasText: 'Continue' }).count()) === 1);
    check('intro: no page errors', errs.length === 0, errs.join(' | '));
    await b.close();
  }
}
// 5. every class in a fight: the room's battle overlay and effects draw for each class
{
  const b = await launch(chromium, 'chromium');
  if (b) {
    for (const cls of ['fighter', 'rogue', 'mage', 'cleric']) {
      const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }), p = await ctx.newPage();
      const errs = []; p.on('pageerror', (e) => errs.push(e.message));
      await p.goto(`${base}/index.html?dev&notitle&scene=dungeon`); await p.waitForFunction(() => !!globalThis.__sim, null, { timeout: 60000 }); await p.waitForTimeout(1500);
      await p.evaluate(async (cls) => {                                   // (a preview scene: set the party up directly, dev only)
        const s = globalThis.__sim, { makeHero, makeMember } = await import('/src/sim/party.js');
        s.state.party[0] = makeHero({ cls, name: 'Test' }); s.state.party.push(makeMember('t1', 'Maren', cls === 'cleric' ? 'fighter' : 'cleric', 1));
        const r = s.destinations().find((o) => o.id === 'next-room'); s.commands.push({ type: 'goto', tx: r.tx, ty: r.ty, near: r.near, label: r.label, room: r.room });
      }, cls);
      const fought = await p.waitForFunction(() => !!globalThis.__sim.battle && globalThis.__sim.world.enemies.length > 0, null, { timeout: 60000 }).then(() => true, () => false);   // a frozen loop never gets here
      const t0 = await p.evaluate(() => globalThis.__sim.state.tick); await p.waitForTimeout(3000); const t1 = fought ? await p.evaluate(() => globalThis.__sim.state.tick) : t0;
      // every card's MP bar (the owner, 2026-11-15: mana unseen): its numbers, the bar dimmed while the member can't pay its cheapest ability
      const mpb = await p.evaluate(() => [...document.querySelectorAll('#party .card[data-idx]')].map((c) => { const q = c.querySelector('.mp'); return q ? { t: q.textContent, short: q.classList.contains('short') } : null; }));
      if (cls === 'fighter') check('party cards: each has an MP bar with its numbers (dimmed while short of its cheapest ability, no words)', mpb.length >= 2 && mpb.every((q) => q && /^\d+\/\d+$/.test(q.t)), JSON.stringify(mpb));
      check(`fight: a ${cls} and a ${cls === 'cleric' ? 'fighter' : 'cleric'} fight a room, the game keeps running`, t1 - t0 > 40 && errs.length === 0, `${t1 - t0} ticks in 3 s${errs.length ? ' · ' + [...new Set(errs)].join(' | ') : ''}`);
      await ctx.close();
    }
    await b.close();
  }
}
// 5a. the Kingstone's hour line (GDD §19) only out in the open (the owner, 2026-11-15, from a raid: "The kingstone banner
// is showing in a raid and hiding other banners"): on the Fens' overland in its window, never in a dungeon
{
  const b = await launch(chromium, 'chromium');
  if (b) {
    const seen = {};
    for (const [k, q] of [['overland', 'scene=overland&region=fens'], ['dungeon', 'scene=dungeon&site=barrows'], ['paid', 'scene=overland&region=fens']]) {
      const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }), p = await ctx.newPage();
      const errs = []; p.on('pageerror', (e) => errs.push(e.message));
      await p.goto(`${base}/index.html?dev&notitle&ring=on&${q}`); await p.waitForFunction(() => !!globalThis.__sim, null, { timeout: 60000 * SLOW });
      await p.evaluate(() => { const s = globalThis.__sim; s.state.created = true; for (const m of s.state.party) m.level = 15; });
      // (the owner, 2026-11-15: "The kingstone banner wont go away") stood against this hour: the window the sim was told of
      // marked paid, as the end of a fight marks it; the line says nothing more until the next one
      if (k === 'paid') await p.evaluate(async () => {
        const { windowAt, ringOf } = await import('./src/sim/ring.js'), n = new Date();
        ringOf(globalThis.__sim.state).paid.push(windowAt({ y: n.getFullYear(), mo: n.getMonth() + 1, d: n.getDate(), h: n.getHours(), m: 0, s: 0 }).id);
      });
      await p.waitForTimeout(2500);
      seen[k] = { on: await p.evaluate(() => document.getElementById('ringLine').classList.contains('on')), errs: errs.length };
      await ctx.close();
    }
    await b.close();
    check('the Kingstone\'s hour line: on the Fens\' overland in its window, never in a dungeon (a raid\'s or a hall\'s banners hold that place), gone once stood against', seen.overland.on && !seen.dungeon.on && !seen.paid.on && !seen.overland.errs && !seen.dungeon.errs && !seen.paid.errs, JSON.stringify(seen));
  }
}
// 5a2. the chat dock (ui/chatdock.js; the owner, 2026-11-16: "build the chat dock, event buttons act at once"): a swipe left
// on the cards shows the chat; the Kingstone's line is there in its window and its Walk there sets the company walking at
// once; the handle drags it wide (under the HUD); a swipe right brings the cards back; a tap on a card still opens its sheet
{
  const b = await launch(chromium, 'chromium');
  if (b) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }), p = await ctx.newPage();
    const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(`${base}/index.html?dev&notitle&ring=on&scene=overland&region=fens`); await p.waitForFunction(() => !!globalThis.__sim && !!globalThis.__ui && !!document.querySelector('#party .card'), null, { timeout: 60000 * SLOW });
    await p.evaluate(() => { const s = globalThis.__sim; s.state.created = true; for (const m of s.state.party) m.level = 15; });
    await p.waitForTimeout(2500);
    const r = await p.locator('#party .card').nth(1).boundingBox();
    await p.mouse.move(r.x + r.width - 5, r.y + 40); await p.mouse.down(); for (let x = r.x + r.width - 5; x > 20; x -= 25) await p.mouse.move(x, r.y + 42); await p.mouse.up();
    await p.waitForTimeout(700);
    const a = await p.evaluate(() => ({ shown: globalThis.__ui.chatDock.shown, king: [...document.querySelectorAll('#chatDock .ev')].some((e) => /Kingstone stands/.test(e.textContent)), offline: /online play/.test(document.querySelector('#chatDock .log').textContent) }));
    await p.locator('#chatDock .act').first().click(); await p.waitForTimeout(300);
    // (the walk chip stands over the chat, never on its handle: the first run of this check found it there)
    const walk = await p.evaluate(() => { const c = document.getElementById('walkChip'); return { btn: document.querySelector('#chatDock .act').textContent, going: !!c && getComputedStyle(c).display !== 'none', clear: !!c && c.getBoundingClientRect().bottom <= document.querySelector('#chatDock .grab').getBoundingClientRect().top }; });
    const g = await p.locator('#chatDock .grab').boundingBox(); await p.mouse.move(g.x + g.width / 2, g.y + 10); await p.mouse.down(); for (let y = g.y + 10; y > 100; y -= 40) await p.mouse.move(g.x + g.width / 2, y); await p.mouse.up();
    await p.waitForTimeout(800);
    const wide = await p.evaluate(() => ({ big: globalThis.__ui.chatDock.big, top: Math.round(document.getElementById('chatDock').getBoundingClientRect().top), hud: parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--hud-b')), chip: getComputedStyle(document.getElementById('walkChip')).display }));
    const d = await p.locator('#chatDock .log').boundingBox(); await p.mouse.move(d.x + 30, d.y + d.height - 20); await p.mouse.down(); for (let x = d.x + 30; x < 370; x += 25) await p.mouse.move(x, d.y + d.height - 18); await p.mouse.up();
    await p.waitForTimeout(700);
    const back = await p.evaluate(() => globalThis.__ui.chatDock.shown);
    await p.locator('#party .card').nth(1).tap(); await p.waitForTimeout(700);
    const sheet = await p.evaluate(() => !!document.querySelector('#gearSheet.on'));
    await b.close();
    check('the chat dock: a swipe on the cards shows it, the Kingstone\'s line walks the company there at once, its walk chip stands clear of the handle, it opens wide under the HUD (the chip stepping aside), a swipe right brings the cards back, a card\'s tap still opens its sheet', a.shown && a.king && a.offline && walk.btn === 'On the way' && walk.going && walk.clear && wide.big && wide.chip === 'none' && wide.top > wide.hud && wide.top < 300 && !back && sheet && !errs.length, JSON.stringify({ a, walk, wide, back, sheet, errs }));
  }
}
// 5b. the first-open cards (docs/first-steps-plan.md §3; the flows run with them off): each service's card the first time
// it opens, ringing its row, and none the second time
{
  const b = await launch(chromium, 'chromium');
  if (b) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }), p = await ctx.newPage();
    await p.addInitScript(() => { try { sessionStorage.setItem('emberfall.firstopen', 'on'); } catch { /* */ } });
    await p.goto(`${base}/index.html?dev&slot=3&scene=town`); await p.evaluate(() => localStorage.clear());
    await p.goto(`${base}/index.html?dev&slot=3&scene=town`); await p.waitForFunction(() => !!globalThis.__sim, null, { timeout: 60000 });
    await p.waitForSelector('#hubBar.on', { timeout: 60000 }).catch(() => null);
    const out = [];
    for (const k of ['shop', 'smith', 'tavern', 'inn', 'temple']) for (const pass of [1, 2]) {
      await p.locator(`#hubBar button[data-k=${k}]`).tap(); await p.waitForTimeout(600);
      const [id, rung] = await p.evaluate(() => [globalThis.__ui.firstSteps.card, !document.querySelector('#steps .ring.none')]);
      out.push(pass === 1 ? id === k && rung : id === null);
      if (id) { await p.locator('#steps .pri').tap(); await p.waitForTimeout(200); }
      await p.locator('#hubSheet .close').tap(); await p.waitForTimeout(300);
    }
    check("first-open cards: each service's card the first time it opens, ringing its row; none the second time", out.every(Boolean), JSON.stringify(out));
    await ctx.close(); await b.close();
  }
}
// 6. talk to Maudry: tap → walk over → dialogue → choices → flag → the hiring board
{
  const b = await launch(chromium, 'chromium');
  if (b) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }), p = await ctx.newPage();
    const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    // the manual clock: a busy software-GL frame can outlast a tap's 220 ms window
    await p.goto(`${base}/index.html?dev&manual&notitle&scene=town`); await p.waitForFunction(() => !!globalThis.__sim && !!globalThis.__frame, null, { timeout: 60000 });
    const run = (n) => p.evaluate((n) => { for (let i = 0; i < n; i++) globalThis.__frame(1000 / 30); }, n);
    let at = null;
    for (let k = 0; k < 20 && !at; k++) {                                 // until her atlas and the cast have loaded and she's drawn
      await p.waitForTimeout(300); await run(3);
      at = await p.evaluate(() => { for (let y = 120; y < 800; y += 4) for (let x = 8; x < 390; x += 4) if (globalThis.__renderer.npcAt(x, y)?.id === 'maudry_fenn' && document.elementFromPoint(x, y)?.id === 'game') return { x, y }; return null; });   // (on her, not on another of the town's people, and not under a button)
    }
    check('talk: Maudry stands in Thornwick', !!at, at ? `at ${at.x},${at.y}` : 'not found on screen');
    if (at) {
      await p.touchscreen.tap(at.x, at.y); await run(150);
      const open = await p.waitForSelector('#talkWrap.on #talk .line', { timeout: 10000 * SLOW }).then(() => true, () => false);
      const first = open ? await p.textContent('#talk .line') : '';
      check('talk: tap her → the hero walks over → the dialogue window', open && /Mule/.test(first), first.slice(0, 60));
      // (meeting her is an effect: a command that lands on the next tick, and the talk waits for it before going on)
      for (let i = 0; i < 12 && !(await p.locator('#talk .ch').count()); i++) { await run(2); if (await p.locator('#talk .more').count()) await p.locator('#talk .more').tap(); }
      const choices = await p.locator('#talk .ch').allTextContents(), flags = await p.evaluate(() => globalThis.__sim.state.flags);
      const quest = await p.locator('#talk .ch.quest').allTextContents();       // her errand's choice is marked: a diamond, a QUEST label, its own colour
      check('talk: her lines, then choices, the quest ones marked (her errand, Act I); meeting her set met_maudry (a command the sim checked)', choices.length === 8 && quest.length === 2 && choices.some((c) => /How does the Guild hire/.test(c)) && quest.some((q) => /^Anything I can do\?\s*New$/.test(q)) && quest.some((q) => /^You said something about smoke\?\s*New$/.test(q)) && flags.met_maudry === 1, `${choices.length} choices · quest ${JSON.stringify(quest)} · flags ${JSON.stringify(flags)}`);
      // (art pass 6) in a conversation the hero turns to face her: the drawn octant is the one toward her
      const face = await p.evaluate(() => {
        globalThis.__trace = []; for (let i = 0; i < 20; i++) globalThis.__frame(1000 / 30);
        const t = globalThis.__trace.at(-1), s = globalThis.__sim, h = s.state.player, n = s.world.npcs.find((q) => q.id === 'maudry_fenn'); globalThis.__trace = null;
        const hx = n.x - h.x, hy = n.y - h.y, a = Math.atan2(hx + hy, hx - hy) / (Math.PI / 4), dir = t.party[0][3];
        let d = a - dir; d -= 8 * Math.round(d / 8); return { dir, want: +a.toFixed(2), off: +Math.abs(d).toFixed(2) };
      });
      check('talk: the hero turns to face her while they talk', face.off <= 0.62, JSON.stringify(face));
      // …and when the talk starts with no walk (he's already beside her, facing away), he still turns to her
      await p.locator('#talk .x, #talk .close').first().tap().catch(() => null);
      await p.evaluate(() => { const s = globalThis.__sim; s.commands.push({ type: 'endTalk' }); s.tick(); });
      const turn = await p.evaluate(() => {
        const s = globalThis.__sim, h = s.state.player, n = s.world.npcs.find((q) => q.id === 'maudry_fenn');
        h.x = h.px = n.x + 1.0; h.y = h.py = n.y + 0.4;                                    // beside her (a walk away from her first, so he faces off)
        for (let i = 0; i < 12; i++) { s.commands.push({ type: 'move', x: 1, y: 1 }); globalThis.__frame(1000 / 30); }
        for (let i = 0; i < 20; i++) globalThis.__frame(1000 / 30);
        h.x = h.px = n.x + 1.0; h.y = h.py = n.y + 0.4;
        globalThis.__trace = []; globalThis.__frame(1000 / 30); const before = globalThis.__trace.at(-1).party[0][3];
        s.commands.push({ type: 'talk', npc: 'maudry_fenn' });
        for (let i = 0; i < 30; i++) globalThis.__frame(1000 / 30);
        const t = globalThis.__trace.at(-1); globalThis.__trace = null;
        const hx = n.x - h.x, hy = n.y - h.y, a = Math.atan2(hx + hy, hx - hy) / (Math.PI / 4);
        let d = a - t.party[0][3]; d -= 8 * Math.round(d / 8);
        return { before, dir: t.party[0][3], want: +a.toFixed(2), off: +Math.abs(d).toFixed(2), talking: s.talk ? s.talk.talking : '?' };
      });
      check('talk: already beside her and facing away, the hero turns to her as the talk opens', turn.before !== turn.dir && turn.off <= 0.62, JSON.stringify(turn));
      await p.waitForSelector('#talkWrap.on #talk .line', { timeout: 10000 * SLOW }).catch(() => null);
      for (let i = 0; i < 12 && !(await p.locator('#talk .ch').count()); i++) { await run(2); if (await p.locator('#talk .more').count()) await p.locator('#talk .more').tap(); }
      await p.locator('#talk .ch', { hasText: 'Anyone for hire' }).tap();
      for (let i = 0; i < 6 && (await p.locator('#talk .more').count()) && !(await p.locator('#talk .ch').count()); i++) await p.locator('#talk .more').tap();
      await p.locator('#talk .ch', { hasText: "Show me who's looking" }).tap(); await p.locator('#talk .more').tap(); await run(5);
      const board = await p.evaluate(() => [...document.querySelectorAll('.on h2, .on h3')].map((e) => e.textContent).join(' | '));
      check('talk: "Show me who\'s looking" closes the talk and opens the Tired Mule', !(await p.locator('#talkWrap.on').count()) && /Tired Mule/.test(board) && errs.length === 0, board + (errs.length ? ' · ' + errs.join(' | ') : ''));
    }
    await ctx.close(); await b.close();
  }
}

// 6b. Act II in Saltmere (M8; world doc v1.29 §6): Ilse's letter in hand (Fog on the Canal, its first step), Dace Pike stands
// on the Drowned Eel's boards; tap him, his window opens under his name and the Eel's, the Ink reads the meeting still to
// have, and having it moves the chapter on to the Toadking (a word counts: quests.js `meet`)
{
  const b = await launch(chromium, 'chromium');
  if (b) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }), p = await ctx.newPage();
    const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(`${base}/index.html?dev&manual&notitle&scene=town&region=fens`); await p.waitForFunction(() => !!globalThis.__sim && !!globalThis.__frame, null, { timeout: 60000 });
    await p.evaluate(() => { const S = globalThis.__sim.state; for (const id of ['ch1_smoke_over_the_vale', 'ch1_the_diggers', 'ch1_ember_in_the_fist']) S.quests[id] = { st: 3, step: 0, n: [] }; S.party[0].level = 9; S.quests.ch2_fog_on_the_canal = { st: 1, step: 0, n: [0] }; S.tracked = 'ch2_fog_on_the_canal'; });
    const run = (n) => p.evaluate((n) => { for (let i = 0; i < n; i++) globalThis.__frame(1000 / 30); }, n);
    let at = null;
    for (let k = 0; k < 20 && !at; k++) {
      await p.waitForTimeout(300); await run(3);
      at = await p.evaluate(() => { for (let y = 120; y < 800; y += 4) for (let x = 8; x < 390; x += 4) if (globalThis.__renderer.npcAt(x, y)?.id === 'dace_pike' && document.elementFromPoint(x, y)?.id === 'game') return { x, y }; return null; });
    }
    check('act II: Dace Pike stands in Saltmere', !!at, at ? `at ${at.x},${at.y}` : 'not found on screen');
    if (at) {
      await p.touchscreen.tap(at.x, at.y); await run(150);
      const open = await p.waitForSelector('#talkWrap.on #talk .line', { timeout: 10000 * SLOW }).then(() => true, () => false);
      const who = open ? await p.textContent('#talk .who .nm') : '', first = open ? await p.textContent('#talk .line') : '';
      // (the portrait is drawn when the face renderer is free: a fixed 600 ms missed it on a loaded runner, 2 runs in 4)
      await p.waitForFunction(() => { const c = document.querySelector('#talk .who canvas'); if (!c || !c.width) return false; const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; for (let i = 3; i < d.length; i += 4) if (d[i] > 0) return true; return false; }, null, { timeout: 10000 * SLOW }).catch(() => {});
      const face = await p.evaluate(() => { const c = document.querySelector('#talk .who canvas'); if (!c) return 0; const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 0) n++; return n; });   // (drawn pixels: his portrait loaded)
      const q = await p.evaluate(() => globalThis.__sim.state.quests.ch2_fog_on_the_canal);
      check('act II: tap him → his window, under his name and the Drowned Eel\'s, his portrait drawn, his first words; the meeting counts (on to the Toadking)',
        open && /Dace Pike/.test(who) && /Drowned Eel/.test(who) && face > 0 && /Eel's counter/.test(first) && q.step === 1 && errs.length === 0,
        JSON.stringify({ who, first: first.slice(0, 60), face, q }) + (errs.length ? ' · ' + errs.join(' | ') : ''));
    }
    await ctx.close(); await b.close();
  }
}
// 7. Maudry's errand: accept in conversation → tracker, Journal, compass
{
  const b = await launch(chromium, 'chromium');
  if (b) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }), p = await ctx.newPage();
    const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(`${base}/index.html?dev&manual&notitle&scene=town`); await p.waitForFunction(() => !!globalThis.__sim && !!globalThis.__frame, null, { timeout: 60000 });
    const run = (n) => p.evaluate((n) => { for (let i = 0; i < n; i++) globalThis.__frame(1000 / 30); }, n);
    await p.waitForTimeout(800); await run(5);
    await p.evaluate(() => { const s = globalThis.__sim, n = s.world.npcs[0], q = s.state.player; q.x = q.px = n.x - 1; q.y = q.py = n.y + 1; s.commands.push({ type: 'talk', npc: n.id }); });
    // (the clock is manual: the wait runs frames, since a scene's bake holds the sim for as many frames as the machine needs)
    const talking = await (async () => { for (let i = 0; i < 150 && !(await p.locator('#talkWrap.on').count()); i++) { await run(2); await p.waitForTimeout(20); } return (await p.locator('#talkWrap.on').count()) > 0; })();
    const more = async () => { for (let i = 0; i < 12 && !(await p.locator('#talk .ch').count()); i++) { await run(2); if (await p.locator('#talk .more').count()) await p.locator('#talk .more').tap(); } };   // (a line with effects waits a tick for the sim)
    await more(); await p.locator('#talk .ch', { hasText: 'Anything I can do' }).tap(); await more();
    await p.locator('#talk .ch', { hasText: "I'll see to it" }).tap(); await run(3); await more();
    const st = await p.evaluate(() => ({ q: globalThis.__sim.state.quests.vale_long_way_round, tracked: globalThis.__sim.state.tracked }));
    check('quest: "Anything I can do?" → accepted in conversation, and tracked', talking && st.q && st.q.st === 1 && st.tracked === 'vale_long_way_round', JSON.stringify(st));
    // the topics the talk comes back to read the quest as the sim now has it (it had offered it again until you walked off)
    const after = await p.locator('#talk .ch').allTextContents();
    const note = await p.locator('#talk .note').innerText().catch(() => '');
    check('quest: the window says it\'s taken (title, the Journal), and her topic about it reads Taken, not New', after.length > 0 && !after.some((t) => /Anything I can do/.test(t)) && after.some((t) => /^About the barrows road…\s*Taken$/.test(t)) && /Quest taken: The Long Way Round/.test(note) && /Journal/.test(note), JSON.stringify(after) + ' · ' + note);
    if (await p.locator('#talk .x').count()) await p.locator('#talk .x').tap();
    await run(3);
    const tracker = await p.locator('#questTrack.on').innerText().catch(() => '');
    check('quest: the tracker line names it, with its counts', /The Long Way Round/.test(tracker) && /Waves 0\/4/.test(tracker), tracker.replace(/\n/g, ' · '));
    await p.locator('#journalBtn').tap();
    const card = await p.locator('#journal .q:not(.story)').first().innerText().catch(() => '');
    check('quest: the Journal shows it (who wants it and why, the step, both objectives, the reward)', /Hold four waves there/.test(card) && /Maudry Fenn keeps the Tired Mule/.test(card) && /0\/4/.test(card) && /0\/1/.test(card) && /433 XP/.test(card), card.split('\n').slice(0, 3).join(' · '));
    await p.locator('#journal .acts button', { hasText: 'Tracked' }).tap(); await run(2);
    const untracked = await p.evaluate(() => globalThis.__sim.state.tracked);
    await p.locator('#journal .acts button', { hasText: 'Track' }).first().tap(); await run(2);
    check('quest: Track / untrack are commands the sim takes', untracked === null && (await p.evaluate(() => globalThis.__sim.state.tracked)) === 'vale_long_way_round');
    await p.locator('#journal .x').tap(); await p.locator('#compassBtn').tap();
    const rows = await p.locator('#compassMenu .opt b').allTextContents();
    // a long list scrolls inside a panel that ends on the screen (the owner, 2026-11-15: "If the compass list is too long let
    // me drag to scroll up and down in the list"): the panel's foot above the screen's, its rows in a scroller of their own
    const fit = await p.evaluate(() => { const M = document.getElementById('compassMenu'), L = M.querySelector('.list'); return { bottom: Math.round(M.getBoundingClientRect().bottom), vh: innerHeight, scroll: L ? getComputedStyle(L).overflowY : '', rows: L ? L.querySelectorAll('.opt').length : 0 }; });
    check('compass: the list ends on the screen and scrolls when it runs long', fit.bottom <= fit.vh && fit.scroll === 'auto' && fit.rows === rows.length, JSON.stringify(fit));
    check('quest: the compass leads with it, and no page errors', rows[0] === 'The Long Way Round' && errs.length === 0, rows.join(' | ') + (errs.length ? ' · ' + errs.join(' | ') : ''));
    // pick it: the walk leaves town and carries on across the Vale without another tap (a journey, sim/core.js)
    await p.locator('#compassMenu .opt').first().tap();
    const walked = await p.evaluate(() => { const s = globalThis.__sim; for (let i = 0; i < 1500 && s.world.kind === 'town'; i++) globalThis.__frame(100); for (let i = 0; i < 20; i++) globalThis.__frame(100); return { kind: s.world.kind, path: !!s.state.player.path, journey: s.state.player.journey && s.state.player.journey.kind }; });
    await run(2);
    const chip = await p.locator('#walkChip.on').innerText().catch(() => '');
    check('journey: the quest\'s row walks out of town and on across the Vale, the chip still naming it', walked.kind === 'overland' && walked.path && walked.journey === 'quest' && /The Long Way Round/.test(chip), JSON.stringify(walked) + ' · ' + chip);
    await ctx.close(); await b.close();
  }
}
// 7b. Act I, chapter 1 (M5): Maudry's smoke → the compass leads to the Tithe Mill → four waves there →
// handed in to Osric → Wickham Keep is on the map. (The fight runs on the sim's own tick: the chapter is
// the test, not the frames.)
{
  const b = await launch(chromium, 'chromium');
  if (b) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }), p = await ctx.newPage();
    const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(`${base}/index.html?dev&manual&notitle&scene=town`); await p.waitForFunction(() => !!globalThis.__sim && !!globalThis.__frame, null, { timeout: 60000 });
    const run = (n) => p.evaluate((n) => { for (let i = 0; i < n; i++) globalThis.__frame(1000 / 30); }, n);
    const more = async () => { for (let i = 0; i < 12 && !(await p.locator('#talk .ch').count()); i++) { await run(2); if (await p.locator('#talk .more').count()) await p.locator('#talk .more').tap(); } };
    const talkTo = async (id) => { await p.evaluate((id) => { const s = globalThis.__sim, n = s.world.npcs.find((q) => q.id === id), q = s.state.player; s.commands.push({ type: 'endTalk' }); q.x = q.px = n.x - 1; q.y = q.py = n.y + 1; s.commands.push({ type: 'talk', npc: id }); }, id); await (async () => { for (let i = 0; i < 150 && !(await p.locator('#talkWrap.on').count()); i++) { await run(2); await p.waitForTimeout(20); } return (await p.locator('#talkWrap.on').count()) > 0; })(); await more(); };   // (frames until it opens: a 3-frame wait then real time was flaky after a scene change)
    await p.waitForTimeout(800); await run(5);
    await talkTo('maudry_fenn');
    await p.locator('#talk .ch', { hasText: 'You said something about smoke' }).tap(); await more();
    await p.locator('#talk .ch', { hasText: "I'll shift them" }).tap(); await run(3); await more();
    if (await p.locator('#talk .x').count()) await p.locator('#talk .x').tap();
    await run(3);
    const st = await p.evaluate(() => ({ q: globalThis.__sim.state.quests.ch1_smoke_over_the_vale, tracked: globalThis.__sim.state.tracked }));
    const tracker = await p.locator('#questTrack.on').innerText().catch(() => '');
    check('act I: Maudry gives Smoke over the Vale in conversation; the tracker names it', st.q && st.q.st === 1 && st.tracked === 'ch1_smoke_over_the_vale' && /Smoke over the Vale/.test(tracker), tracker.replace(/\n/g, ' · '));
    const row = await p.evaluate(() => { const s = globalThis.__sim; s.restore({ ...JSON.parse(JSON.stringify(s.snapshot())), scene: 'overland', depth: 0 }); const r = s.destinations()[0]; return { id: r.id, site: r.id === 'quest' ? r.journey : null }; });
    const site = await p.evaluate(() => { const s = globalThis.__sim, r = s.destinations()[0]; return s.destinations().find((q) => q.id === 'site:barrows' && q.tx === r.tx && q.ty === r.ty) ? 'barrows' : ''; });
    check('act I: on the Vale, the compass leads with it, to the Old Barrows', row.id === 'quest' && site === 'barrows', JSON.stringify({ ...row, site }));
    // the barrow mouth (v1.48; it was the Tithe Mill): a strong company holds a room four waves (sim ticks, not frames)
    const held = await p.evaluate(() => {
      const s = globalThis.__sim; s.restore({ ...JSON.parse(JSON.stringify(s.snapshot())), scene: 'dungeon', site: 'barrows', depth: 0 });
      for (const m of s.state.party) { m.level = 12; m.hp = 9999; }
      const L = s.world.level, r = L.rooms.find((q) => q !== L.entrance), pl = s.state.player; let best = null, bd = 1e9;
      for (const [k, c] of L.cells) { if (c.room !== r.id || c.kind !== 'floor') continue; const [x, y] = k.split(',').map(Number), d = Math.hypot(x - r.cx, y - r.cy); if (d < bd) { bd = d; best = [x, y]; } }
      pl.x = pl.px = best[0] + 0.5; pl.y = pl.py = best[1] + 0.5;
      for (let i = 0; i < 20 * 400 && s.state.quests.ch1_smoke_over_the_vale.st !== 2; i++) { for (const m of s.state.party) m.hp = Math.max(m.hp, 400); s.tick(); }
      return s.state.quests.ch1_smoke_over_the_vale;
    });
    await run(5);
    check('act I: four waves held at the Barrow Mouth: ready', held.st === 2, JSON.stringify(held));
    await p.evaluate(() => { const s = globalThis.__sim; s.restore({ ...JSON.parse(JSON.stringify(s.snapshot())), scene: 'town', depth: 0, player: { x: 0, y: 0 } }); });
    await p.waitForTimeout(300); await run(5);
    await talkTo('osric_hale');
    await p.locator('#talk .ch', { hasText: 'The Redhand are out of the barrows' }).tap(); await run(3); await more();
    await run(10);
    const done = await p.evaluate(() => ({ st: globalThis.__sim.state.quests.ch1_smoke_over_the_vale.st }));   // (v1.48: the Keep is open from the start: smoke-test's compass)
    const offers = await p.locator('#talk .ch').allTextContents();
    check('act I: handed in to Osric, and he offers the next chapter; no page errors', done.st === 3 && offers.some((t) => /Where did the Redhand go/.test(t)) && errs.length === 0, JSON.stringify(done) + ' · ' + JSON.stringify(offers) + (errs.length ? ' · ' + errs.join(' | ') : ''));
    await ctx.close(); await b.close();
  }
}
// 8. The Lantern Guild's board: Tavern → Quest board → take a job → the Journal; hand it in when done
{
  const b = await launch(chromium, 'chromium');
  if (b) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }), p = await ctx.newPage();
    const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(`${base}/index.html?dev&manual&notitle&scene=town`); await p.waitForFunction(() => !!globalThis.__sim && !!globalThis.__frame, null, { timeout: 60000 });
    const run = (n) => p.evaluate((n) => { for (let i = 0; i < n; i++) globalThis.__frame(1000 / 30); }, n);
    await p.waitForTimeout(800); await run(5);
    await p.locator('#hubBar button[data-k="tavern"]').tap(); await p.locator('#hubSheet [data-go="board"]').tap();
    await p.waitForSelector('#hubSheet .job', { timeout: 10000 * SLOW }).catch(() => null);
    const jobs = await p.locator('#hubSheet .job').count(), first = await p.locator('#hubSheet .job').first().innerText().catch(() => '');
    check('board: the Tavern\'s quest board shows today\'s jobs (title, poster, hook, what it asks, skulls with a word, pay)', jobs === 3 && /Posted · /.test(first) && /Easy|Fair|Hard/.test(first) && /Pays \d+ XP · \d+ gold/.test(first), `${jobs} jobs · ${first.split('\n').slice(0, 2).join(' · ')}`);
    await p.locator('#hubSheet [data-take]').first().tap(); await run(2);
    const st = await p.evaluate(() => ({ q: globalThis.__sim.state.quests, tracked: globalThis.__sim.state.tracked }));
    const id = Object.keys(st.q)[0];
    check('board: "Take the job" is a command the sim takes; the job is tracked', !!id && /^board_0_1_0$/.test(id) && st.tracked === id && (await p.locator('#hubSheet .job.taken').count()) === 1, JSON.stringify(st));
    await p.locator('#hubSheet .close').tap(); await run(2);
    await p.locator('#journalBtn').tap();
    const card = await p.locator('#journal .q:not(.story)').first().innerText().catch(() => '');
    check('board: the Journal shows the job (Board, its poster and skulls, the objective)', /BOARD|Board/.test(card) && /Easy|Fair|Hard/.test(card) && /0\/\d/.test(card), card.split('\n').slice(0, 3).join(' · '));
    await p.locator('#journal .x').tap();
    await p.evaluate((id) => { globalThis.__sim.state.quests[id].st = 2; }, id);     // (done: the sim tests walk it for real)
    await p.locator('#hubBar button[data-k="tavern"]').tap(); await p.locator('#hubSheet [data-go="board"]').tap();
    const gold = await p.evaluate(() => globalThis.__sim.state.counters.gold);
    await p.locator('#hubSheet [data-handin]').first().tap(); await run(2);
    const after = await p.evaluate((id) => ({ st: globalThis.__sim.state.quests[id].st, gold: globalThis.__sim.state.counters.gold }), id);
    check('board: "Hand in" pays once, and no page errors', after.st === 3 && after.gold > gold && errs.length === 0, JSON.stringify(after) + (errs.length ? ' · ' + errs.join(' | ') : ''));
    await ctx.close(); await b.close();
  }
}
// 8b. The feel of a hit (docs/combat-fx.md, the feel pass): in Skarn's hall the world holds on his heavy blows (the sim's
// time stands still for exactly the held ms), the camera jolts, he glows as he winds up; the menu's Hit feel off: none of it
{
  const b = await launch(chromium, 'chromium');
  if (b) {
    const feelRun = async (feel) => {
      const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }), p = await ctx.newPage();
      const errs = []; p.on('pageerror', (e) => errs.push(e.message));
      await p.addInitScript((f) => { try { localStorage.setItem('emberfall.graphics', JSON.stringify({ feel: f })); } catch { /* */ } }, feel);
      await p.goto(`${base}/index.html?dev&manual&notitle&scene=dungeon&site=wickham_keep`); await p.waitForFunction(() => !!globalThis.__sim && !!globalThis.__frame, null, { timeout: 60000 });
      await p.waitForTimeout(800);
      const got = await p.evaluate(async () => {
        const sim = globalThis.__sim, { makeHero, makeMember, statsFor } = await import('/src/sim/party.js'), { autoAllocate } = await import('/src/sim/attributes.js'), { starterKit } = await import('/src/sim/items.js');
        for (let i = 0; i < 5; i++) globalThis.__frame(1000 / 60);
        const hall = sim.world.level.descentRoom, lv = sim.world.roomLevels.get(hall.id);
        sim.state.party = ['fighter', 'rogue', 'cleric'].map((c, i) => { const m = i ? makeMember('c' + i, 'C' + i, c, lv) : makeHero({ cls: c }); m.level = lv; m.attrs = null; m.autoAttrs = true; autoAllocate(m); m.gear = starterKit(m); m.hp = statsFor(m).maxHp; m.mp = statsFor(m).maxMp; return m; });
        const P = sim.state.player; P.x = P.px = hall.cx + 0.5; P.y = P.py = hall.cy + 0.5;
        const t0 = sim.state.t, h0 = globalThis.__holds ? globalThis.__holds.ms : 0; let glow = 0, shook = 0, rx = null, jolt = 0;
        for (let f = 0; f < 600; f++) {
          globalThis.__frame(1000 / 60); const F = globalThis.__renderer.feel;
          if (F.glow) glow++; if (F.shaking) shook++;
          if (rx != null) jolt = Math.max(jolt, Math.abs(F.jx - rx)); rx = F.jx;
        }
        const H = globalThis.__holds || { n: 0, ms: 0 };
        return { secs: Math.round((sim.state.t - t0) * 1000) / 1000, holds: H.n, heldMs: Math.round(H.ms - h0), glow, shook, jolt: Math.round(jolt * 10) / 10, battle: !!sim.battle };
      });
      await ctx.close();
      return { ...got, errs };
    };
    const full = await feelRun('full'), off = await feelRun('off');
    // 600 frames at 60 fps are 10 s; the sim ticks at 20 Hz, so the time it lost to holds is the held ms within a tick
    check('feel: in a boss fight the world holds on the heavy blows (the sim\'s time behind by the held ms), the camera jolts, the boss glows as he winds up; Hit feel off: none, and no page errors',
      full.holds >= 2 && Math.abs((10 - full.secs) * 1000 - full.heldMs) <= 60 && full.shook > 0 && full.glow > 0 && off.holds === 0 && off.shook === 0 && Math.abs(off.secs - 10) <= 0.05 && off.glow > 0 && full.errs.length + off.errs.length === 0,
      JSON.stringify({ full: { ...full, errs: full.errs.length }, off: { ...off, errs: off.errs.length } }));
    await b.close();
  }
}
// 9. The way out of a fight: the room pill shows the tide, "Step out" pulses when low, a tap walks out
{
  const b = await launch(chromium, 'chromium');
  if (b) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }), p = await ctx.newPage();
    const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(`${base}/index.html?dev&manual&notitle&scene=dungeon`); await p.waitForFunction(() => !!globalThis.__sim && !!globalThis.__frame, null, { timeout: 60000 });
    const run = (n) => p.evaluate((n) => { for (let i = 0; i < n; i++) globalThis.__frame(1000 / 30); }, n);
    await p.waitForTimeout(800); await run(5);
    await p.evaluate(() => { const s = globalThis.__sim, L = s.world.level, r = L.rooms.find((q) => s.world.roomLevels.get(q.id) === 1), pl = s.state.player; pl.x = pl.px = r.cx + 0.5; pl.y = pl.py = r.cy + 0.5; });
    await run(90);
    await p.waitForSelector('#stepOut.on', { timeout: 5000 * SLOW }).catch(() => null);
    const inFight = await p.evaluate(() => !!globalThis.__sim.battle);
    const shown = await p.locator('#stepOut.on').count();
    // the compass list stays open through the fight (the battle walking the hero isn't the stick); the stick closes it
    await p.locator('#compassBtn').tap(); await run(2);
    let movedInFight = 0; for (let i = 0; i < 16; i++) { await run(10); if (await p.evaluate(() => globalThis.__sim.state.player.moving)) movedInFight++; }
    const stillOpen = await p.locator('#compassMenu.on').count();
    await p.evaluate(() => { for (let i = 0; i < 3; i++) { globalThis.__sim.commands.push({ type: 'move', x: 1, y: 0 }); globalThis.__frame(1000 / 30); } });
    await p.waitForSelector('#compassMenu.on', { state: 'hidden', timeout: 3000 }).catch(() => null);
    check('compass: the list stays open while the fight walks the hero, and the stick still closes it', stillOpen === 1 && (await p.locator('#compassMenu.on').count()) === 0, `open through ${movedInFight}/16 moving samples: ${stillOpen} · after the stick: ${await p.locator('#compassMenu.on').count()}`);
    await p.evaluate(() => { const h = globalThis.__sim.state.party[0]; h.hp = Math.max(1, h.hp * 0.3); });
    await run(3);
    await p.waitForSelector('#stepOut.on.low', { timeout: 5000 * SLOW }).catch(() => null);   // (the button follows on animation frames: slow in headless)
    const low = await p.locator('#stepOut.on.low').count(), label = await p.locator('#stepOut').innerText().catch(() => '');
    check('step out: in a fight the button shows, and pulses with a word when the party is low', inFight && shown === 1 && low === 1 && /Step out/.test(label) && /low/.test(label), label.replace(/\n/g, ' · '));
    await p.locator('#stepOut').tap();
    for (let i = 0; i < 20 && (await p.evaluate(() => !!globalThis.__sim.battle)); i++) await run(15);
    const after = await p.evaluate(() => ({ battle: !!globalThis.__sim.battle, room: (() => { const s = globalThis.__sim, pl = s.state.player, c = s.world.level.cells.get(Math.floor(pl.x) + ',' + Math.floor(pl.y)); return c ? c.room : null; })() }));
    await p.waitForSelector('#stepOut.on', { state: 'hidden', timeout: 5000 * SLOW }).catch(() => null);
    check('step out: a tap walks the hero out; the fight ends; no page errors', !after.battle && after.room < 0 && (await p.locator('#stepOut.on').count()) === 0 && errs.length === 0, JSON.stringify(after) + (errs.length ? ' · ' + errs.join(' | ') : ''));
    await ctx.close(); await b.close();
  }
}
// 10. The Chronicle: open the chest that holds Standing Order 14 → it's in the Journal's Chronicle tab
{
  const b = await launch(chromium, 'chromium');
  if (b) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }), p = await ctx.newPage();
    const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(`${base}/index.html?dev&manual&notitle&scene=dungeon`); await p.waitForFunction(() => !!globalThis.__sim && !!globalThis.__frame, null, { timeout: 60000 });
    const run = (n) => p.evaluate((n) => { for (let i = 0; i < n; i++) globalThis.__frame(1000 / 30); }, n);
    await p.waitForTimeout(800); await run(5);
    await p.evaluate(() => { const s = globalThis.__sim, h = s.lore.holder('frag_vale_standing_order'), [x, y] = h.key.split(',').map(Number), pl = s.state.player; pl.x = pl.px = x + 1.5; pl.y = pl.py = y + 0.5; s.commands.push({ type: 'harvest', tx: x, ty: y }); });
    await run(5);
    const frags = await p.evaluate(() => globalThis.__sim.state.fragments);
    await p.locator('#journalBtn').tap(); await p.locator('#journal .tabs button', { hasText: 'Chronicle' }).tap();
    const text = await p.locator('#journal .frag').first().innerText().catch(() => ''), missing = await p.locator('#journal .frag.missing').count();
    check('chronicle: its chest gives Standing Order 14, and the Chronicle shows it (and the Vale\'s nine still missing, the Fens\' ten, the Reach\'s twelve, the Tidemark\'s twelve and the Greenwood\'s eight and the Heights\' eight), no page errors', frags.length === 1 && /Standing Order 14/.test(text) && /Third Legion/.test(text) && missing === 59 && errs.length === 0, `${text.split('\n')[0]} · missing ${missing}` + (errs.length ? ' · ' + errs.join(' | ') : ''));
    await ctx.close(); await b.close();
  }
}
// 11. Atlas versions: every atlas image is asked for at the version of its rects (renderer.js atlasMeta).
// A re-bake moved the stairwell's rect (3494747) and a browser holding the old PNG drew it blank. And only the albedo
// is asked for: the normal, glow and depth-key atlases are gone (docs/luminati-only-cleanup.md step 3), and a fetch of
// one would fail and lose the figure or the env atlas. Since step 4 the images are Luminati's to load (world.js json,
// `_v`), so on Luminati: Thornwick with its people as sprites (?figures=sprites: their atlases' albedo)
{
  const b = await launch(chromium, 'chromium');
  if (b) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }), p = await ctx.newPage();
    const pngs = []; p.on('request', (r) => { const m = /\/assets\/(env|actors)\/([^/.]+)\.(alb|nrm|key|emi)\.png(\?v=(\w+))?$/.exec(r.url()); if (m) pngs.push({ dir: m[1], name: m[2], ch: m[3], v: m[5] }); });
    await p.goto(`${base}/index.html?dev&notitle&scene=town&world=on&figures=sprites`); await p.waitForFunction(() => !!globalThis.__world3d && globalThis.__world3d.state.loads >= 1, null, { timeout: 120000 * SLOW });
    // (until the first figure's atlas is asked for, up to 30 s, then a moment for the rest: a fixed 3 s after the world
    // loaded saw only the env's two on a slow runner, CI runs 342-349, while it passed between them)
    for (let i = 0; i < 60 * SLOW && !pngs.some((q) => q.dir === 'actors'); i++) await p.waitForTimeout(500);
    await p.waitForTimeout(3000);
    const fnv = (t) => { let h = 0x811c9dc5; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 0x01000193); return (h >>> 0).toString(36); };
    const bad = pngs.filter((q) => q.v !== fnv(readFileSync(`assets/${q.dir}/${q.name}.json`, 'utf8')));
    const lit = pngs.filter((q) => q.ch !== 'alb');
    check('atlases: every atlas image is fetched at its JSON\'s version, and only the albedo (no normal, glow or depth-key atlas)', pngs.some((q) => q.dir === 'actors') && bad.length === 0 && lit.length === 0,
      `${pngs.length} images` + (bad.length ? ' · stale: ' + bad.map((q) => q.name).join(', ') : '') + (lit.length ? ' · asked for: ' + lit.map((q) => `${q.name}.${q.ch}`).join(', ') : ''));
    await ctx.close(); await b.close();
  }
}
// 12. The sky dial (GDD §10.1): under the embers, it overlaps nothing on screen — not the HUD row's wage line
// or Weakened chip, not a toast (its own included), the quest tracker, the compass, the Journal, the minimap,
// the room pill or anything else — at phone and tablet widths, in town, on the Vale and in a fight, with a
// wage owed soon, big numbers and a tracked quest; the canvas-drawn pieces are laid out under the HUD row,
// so the dial must end inside it. A tap says when the next part comes.
{
  const b = await launch(chromium, 'chromium');
  if (b) {
    const bad = [], seen = [];
    for (const W of [360, 390, 430, 768]) for (const scene of ['town', 'overland', 'dungeon']) {
      const ctx = await b.newContext({ viewport: { width: W, height: W > 500 ? 1024 : 800 }, isMobile: true, hasTouch: true }), p = await ctx.newPage();
      const errs = []; p.on('pageerror', (e) => errs.push(e.message));
      await p.goto(`${base}/index.html?dev&manual&notitle&scene=${scene}`); await p.waitForFunction(() => !!globalThis.__sim && !!globalThis.__frame, null, { timeout: 60000 });
      const run = (n) => p.evaluate((n) => { for (let i = 0; i < n; i++) globalThis.__frame(1000 / 30); }, n);
      await p.waitForTimeout(600); await run(5);
      await p.evaluate((fight) => {
        const s = globalThis.__sim, C = s.state.counters;
        s.state.party.push({ ...s.state.party[0], id: 'sky1', name: 'Tam', main: false, rank: 'lantern', perks: [], level: 9 });   // a wage due (more than the purse)
        C.gold = 12; C.embers = 99999; s.bus.emit('countersChanged', { ...C }); s.bus.emit('partyChanged', s.state.party);
        s.state.party[0].weakUntil = s.state.t + 600; s.bus.emit('weakened', { on: true });                                       // the Weakened chip in the row
        s.quests.begin('vale_long_way_round');                                                                                     // the tracker line
        s.state.t = 4 * 900 - 100;                                                                                                 // night, dawn (and its wages) close
        if (fight) { const L = s.world.level, r = L.rooms.find((q) => s.world.roomLevels.get(q.id) === 1), pl = s.state.player; pl.x = pl.px = r.cx + 0.5; pl.y = pl.py = r.cy + 0.5; }
      }, scene === 'dungeon');
      await run(60); await p.waitForTimeout(1300); await run(3);
      await p.locator('#hudSky').tap(); await run(2); await p.waitForTimeout(250);
      const r = await p.evaluate(() => {
        const sky = document.getElementById('hudSky'), parts = [...sky.querySelectorAll('svg, span')].map((e) => e.getBoundingClientRect());   // the dial, the weather's icon, the word
        const box = { l: Math.min(...parts.map((q) => q.left)), t: Math.min(...parts.map((q) => q.top)), r: Math.max(...parts.map((q) => q.right)), b: Math.max(...parts.map((q) => q.bottom)) };
        const vw = innerWidth, vh = innerHeight, hits = [];
        for (const e of document.querySelectorAll('body *')) {
          if (e === sky || sky.contains(e) || e.contains(sky) || e.tagName === 'CANVAS' || e.closest('svg') && !sky.contains(e)) continue;
          const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0) continue;
          let hidden = false; for (let a = e.parentElement; a; a = a.parentElement) { const c = getComputedStyle(a); if (c.display === 'none' || c.visibility === 'hidden' || +c.opacity === 0) { hidden = true; break; } } if (hidden) continue;
          const q = e.getBoundingClientRect(); if (q.width < 1 || q.height < 1 || q.width * q.height > 0.5 * vw * vh) continue;   // (full-screen layers: the vignette, a window's backdrop)
          if (!(e.textContent || '').trim() && !['BUTTON', 'IMG'].includes(e.tagName) && cs.backgroundColor === 'rgba(0, 0, 0, 0)' && cs.borderStyle === 'none') continue;   // an empty box draws nothing
          const ix = Math.min(box.r, q.right) - Math.max(box.l, q.left), iy = Math.min(box.b, q.bottom) - Math.max(box.t, q.top);
          if (ix > 0.5 && iy > 0.5) hits.push(`${e.tagName.toLowerCase()}${e.id ? '#' + e.id : ''}${typeof e.className === 'string' && e.className ? '.' + e.className.split(' ').join('.') : ''} "${(e.textContent || '').trim().slice(0, 24)}"`);
        }
        const hud = document.getElementById('hud').getBoundingClientRect(), tap = sky.getBoundingClientRect(), toast = document.getElementById('hudToast');
        return { box, hits, hudB: hud.bottom, vw, tapH: tap.height, tapW: tap.width, word: sky.querySelector('span').textContent, icon: !!sky.querySelector('svg.wx'), toast: toast.classList.contains('on') && toast.firstElementChild ? toast.firstElementChild.textContent : '', battle: !!globalThis.__sim.battle, tracker: !!document.querySelector('#questTrack') && getComputedStyle(document.querySelector('#questTrack')).display !== 'none', menuW: document.getElementById('menuBtn').getBoundingClientRect().width };
      });
      const where = `${W}px ${scene}`, probs = [];
      if (r.hits.length) probs.push('overlaps ' + r.hits.join(', '));
      if (r.box.b > r.hudB + 0.5) probs.push(`ends at ${r.box.b.toFixed(0)} under the HUD row (${r.hudB.toFixed(0)}): the minimap and room pill sit there`);
      if (r.box.l < 0 || r.box.r > r.vw) probs.push('off screen');
      if (r.tapH < 44 || r.tapW < 44) probs.push(`tap area ${r.tapW.toFixed(0)}×${r.tapH.toFixed(0)}`);
      if (r.menuW < 34) probs.push(`the menu button squeezed to ${r.menuW.toFixed(0)} px`);
      if (r.word !== 'Night' || !/^Night · dawn in \d+ min( · [a-z ]+(, [a-z]+ in \d+ min)?)? · wages \d+ gold at dawn$/.test(r.toast)) probs.push(`says ${r.word} / "${r.toast}"`);
      if (scene !== 'dungeon' && !r.icon) probs.push('no weather icon outdoors'); if (scene === 'dungeon' && r.icon) probs.push('a weather icon underground');
      if (scene === 'dungeon' && !r.battle) probs.push('no fight to check against');
      if (errs.length) probs.push(errs.join(' | '));
      if (probs.length) bad.push(`${where}: ${probs.join('; ')}`); else seen.push(where);
      await ctx.close();
    }
    check('sky dial: overlaps nothing (wage line, Weakened, toasts, tracker, compass, Journal, minimap, room pill) at 360/390/430/768 px in town, on the Vale and in a fight; a tap tells the time', bad.length === 0, bad.length ? bad.join(' · ') : `${seen.length} layouts`);
    await b.close();
  }
}
// 12a. Nothing on screen overlaps (the owner, 2026-12-07: "The continue next room overlaps the step out button. Make sure
// no dialogue or buttons overlap"): every painted piece of the page (a button, a box with a border or a ground, text) is
// owned by one of the body's children; no two pieces of different owners meet. In a fight walking on to the next room
// (the owner's shot: no quest tracked, Step out up), with a companion Downed (Step out's long line) and a quest tracked,
// walking out of Thornwick's square (the service bar), on the Vale and in Solmere, at 360 and 390 px (src/ui/stack.js)
{
  const b = await launch(chromium, 'chromium');
  if (b) {
    const bad = [], seen = [];
    for (const [W, H] of [[360, 740], [390, 844]]) for (const c of ['fight-walk-bare', 'fight-downed', 'town-walk', 'overland-walk', 'city-walk']) {
      const ctx = await b.newContext({ viewport: { width: W, height: H }, isMobile: true, hasTouch: true }), p = await ctx.newPage();
      const errs = []; p.on('pageerror', (e) => errs.push(e.message));
      const scene = c.startsWith('fight') ? 'dungeon' : c.split('-')[0] === 'town' ? 'town' : c.split('-')[0];
      await p.goto(`${base}/index.html?dev&manual&notitle&world=off&scene=${scene}`); await p.waitForFunction(() => !!globalThis.__sim && !!globalThis.__frame, null, { timeout: 60000 * SLOW });
      const run = (n) => p.evaluate((n) => { for (let i = 0; i < n; i++) globalThis.__frame(1000 / 30); }, n);
      await p.waitForTimeout(600); await run(5);
      await p.evaluate((c) => {
        const s = globalThis.__sim, S = s.state;
        for (const cls of ['rogue', 'cleric']) S.party.push({ ...S.party[0], id: 'ov' + cls, name: cls === 'rogue' ? 'Pike' : 'Merrow', cls, main: false, perks: [] });
        s.bus.emit('partyChanged', S.party);
        if (!c.endsWith('-bare')) s.quests.begin('vale_long_way_round');
        if (c.startsWith('fight')) { const L = s.world.level, r = L.rooms.find((q) => s.world.roomLevels.get(q.id) === 1), pl = S.player; pl.x = pl.px = r.cx + 0.5; pl.y = pl.py = r.cy + 0.5; }
      }, c);
      await run(60);
      await p.evaluate((c) => {
        const s = globalThis.__sim, S = s.state;
        if (c === 'fight-downed') { const m = S.party[1]; m.down = true; m.hp = 0; }
        if (c.startsWith('fight')) return;
        const rows = s.destinations({ inSquare: false }), o = rows.find((r) => r.id === 'road-out') || rows.find((r) => !r.off && r.tx != null);
        if (o) s.commands.push({ type: 'goto', tx: o.tx, ty: o.ty, near: o.near, then: null, label: o.label });
      }, c);
      await run(8); await p.waitForTimeout(300); await run(2);
      // (the walk on to the next room through the fight, set between frames: the HUD's own loops, on real time, place it)
      if (c.startsWith('fight')) await p.evaluate(() => { const pl = globalThis.__sim.state.player; if (!pl.path) { pl.path = [[pl.x + 30, pl.y]]; pl.dest = { label: 'Next room (LV 53)' }; } });
      await p.waitForTimeout(400);
      const r = await p.evaluate(() => {
        const vw = innerWidth, vh = innerHeight, out = [];
        const owner = (e) => { let a = e; while (a.parentElement && a.parentElement !== document.body) a = a.parentElement; return a; };
        for (const e of document.querySelectorAll('body *')) {
          if (['CANVAS', 'SCRIPT', 'STYLE'].includes(e.tagName) || (e.closest('svg') && e.tagName !== 'svg')) continue;
          const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0) continue;
          let hidden = false; for (let a = e.parentElement; a; a = a.parentElement) { const q = getComputedStyle(a); if (q.display === 'none' || q.visibility === 'hidden' || +q.opacity < 0.05) { hidden = true; break; } } if (hidden) continue;
          const q = e.getBoundingClientRect(); if (q.width < 1 || q.height < 1 || q.width * q.height > 0.5 * vw * vh || q.bottom <= 0 || q.top >= vh || q.right <= 0 || q.left >= vw) continue;
          const text = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
          if (!text && !['BUTTON', 'IMG', 'svg', 'INPUT'].includes(e.tagName) && cs.backgroundColor === 'rgba(0, 0, 0, 0)' && (cs.borderStyle === 'none' || parseFloat(cs.borderWidth) === 0) && cs.backgroundImage === 'none') continue;   // draws nothing
          const o = owner(e); out.push({ o, n: `${o.id || o.tagName.toLowerCase()}: ${e.tagName.toLowerCase()}${e.id ? '#' + e.id : ''} "${(e.textContent || '').trim().slice(0, 20)}"`, r: [q.left, q.top, q.right, q.bottom] });
        }
        const hits = new Set();
        for (let i = 0; i < out.length; i++) for (let j = i + 1; j < out.length; j++) {
          const A = out[i], B = out[j]; if (A.o === B.o || A.o.contains(B.o) || B.o.contains(A.o)) continue;
          if (Math.min(A.r[2], B.r[2]) - Math.max(A.r[0], B.r[0]) > 1 && Math.min(A.r[3], B.r[3]) - Math.max(A.r[1], B.r[1]) > 1) hits.add(`${A.n} × ${B.n}`);
        }
        return { hits: [...hits], chip: !!document.querySelector('#walkChip.on'), step: !!document.querySelector('#stepOut.on'), bar: !!document.querySelector('#hubBar.on'), battle: !!globalThis.__sim.battle };
      });
      const where = `${W}px ${c}`, probs = [];
      if (r.hits.length) probs.push(r.hits.join(', '));
      if (!r.chip) probs.push('no walk chip to check');
      if (c.startsWith('fight') && !(r.step && r.battle)) probs.push('no fight with Step out to check');
      if ((c === 'town-walk' || c === 'city-walk') && !r.bar) probs.push('no service bar to check');
      if (errs.length) probs.push(errs.join(' | '));
      if (probs.length) bad.push(`${where}: ${probs.join('; ')}`); else seen.push(where);
      await ctx.close();
    }
    check('nothing on screen overlaps: the walk chip, Step out (its Downed line too), the quest tracker, the service bar, the chat dock\'s dots, the compass, the Journal, the HUD, in a fight, out of Thornwick\'s square, on the Vale and in Solmere, at 360 and 390 px', bad.length === 0, bad.length ? bad.join(' · ') : `${seen.length} layouts`);
    await b.close();
  }
}
// 13. Tap a chest anywhere on it to open it (2026-10-01): the lid of a chest drawn at twice its old size stands
// up the screen from its floor tile, and a tap there resolved to the tile behind — the hero walked, and the
// chest stayed shut. The tap is matched against the chest as drawn (renderer.propAt), lid and all.
{
  const b = await launch(chromium, 'chromium');
  if (b) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }), p = await ctx.newPage();
    const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(`${base}/index.html?dev&manual&notitle&scene=dungeon&site=wickham_keep`); await p.waitForFunction(() => !!globalThis.__sim && !!globalThis.__frame, null, { timeout: 60000 });
    const run = (n) => p.evaluate((n) => { for (let i = 0; i < n; i++) globalThis.__frame(1000 / 30); }, n);
    await p.waitForTimeout(800); await run(5);
    const key = await p.evaluate(() => { const s = globalThis.__sim, k = [...s.world.props].find(([, v]) => v === 'chest')[0], [x, y] = k.split(',').map(Number), pl = s.state.player; pl.x = pl.px = x + 1.5; pl.y = pl.py = y + 0.5; return k; });
    await run(40);
    // the highest point on screen that is this chest (its lid), and where a floor-tile tap there used to go
    const top = await p.evaluate((key) => {
      const R = globalThis.__renderer;
      for (let y = 80; y < innerHeight - 200; y += 2) for (let x = 0; x < innerWidth; x += 2) { const h = R.propAt(x, y); if (h && `${h.tx},${h.ty}` === key) { const t = R.screenToTile(x, y + 3, 1); return { x, y: y + 3, floor: `${t.tx},${t.ty}` }; } }
      return null;
    }, key);
    if (top) { await p.touchscreen.tap(top.x, top.y); await run(40); }
    const opened = await p.evaluate((key) => !!(globalThis.__sim.world.mods.get(key) || {}).opened, key);
    check('chest: a tap on its lid opens it (the floor tile there was another, and only walked)', !!top && top.floor !== key && opened && errs.length === 0, JSON.stringify({ key, top, opened }) + (errs.length ? ' · ' + errs.join(' | ') : ''));
    await ctx.close(); await b.close();
  }
}
// 13c. The Bowl's bout speed (the owner, 2026-11-13: "Add a 2 and 4x speed up button option to the arena"): 1×, 2×, 4×
// under a bout only, the sim's ticks that much faster (a hit-stop takes a little back), the choice remembered, and the
// game at its own pace again when the bout is over.
{
  const b = await launch(chromium, 'chromium');
  if (b) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }), p = await ctx.newPage();
    const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(`${base}/index.html?dev&notitle&scene=town&world=off`); await p.waitForFunction(() => !!globalThis.__sim && !!globalThis.__ui, null, { timeout: 60000 });
    await p.waitForTimeout(1200);
    await p.evaluate(() => { const s = globalThis.__sim; if (!s.state.created) { s.commands.push({ type: 'createHero', cls: 'fighter', look: 'hero_knight', origin: 'thornwick_born', name: 'Ada' }); s.tick(); }
      for (const i of [1, 3]) { s.state.counters.gold = 1e9; s.commands.push({ type: 'hire', idx: i }); s.tick(); } for (const m of s.state.party) m.level = 9; });
    const rate = async () => { const t0 = await p.evaluate(() => globalThis.__sim.state.tick); await p.waitForTimeout(2000); return ((await p.evaluate(() => globalThis.__sim.state.tick)) - t0) / 2; };
    await p.evaluate(() => globalThis.__ui.bowl.open()); await p.waitForTimeout(300);
    await p.tap('#bowl .card button.fight'); await p.waitForFunction(() => globalThis.__sim.battle && globalThis.__sim.battle.bout, null, { timeout: 10000 });
    await p.tap('#boutSpeed button:nth-child(1)'); const x1 = await rate();
    await p.tap('#boutSpeed button:nth-child(3)'); const x4 = await rate();
    await p.evaluate(() => { const s = globalThis.__sim; for (let i = 0; i < 20 * 200 && s.battle; i++) s.tick(); }); await p.waitForTimeout(500);
    const after = await rate(), hidden = await p.evaluate(() => getComputedStyle(document.getElementById('boutSpeed')).display === 'none');
    const kept = await p.evaluate(() => localStorage.getItem('emberfall.boutSpeed'));
    check('bowl: a bout at 4× runs the sim three times faster or more than at 1×, the speed kept, the game at its pace once the bout is over',
      x4 >= 3 * x1 && after < x1 * 1.3 && hidden && kept === '4' && errs.length === 0, JSON.stringify({ x1, x4, after, hidden, kept }) + (errs.length ? ' · ' + errs.join(' | ') : ''));
    await ctx.close(); await b.close();
  }
}
// 13d. Party Up and raids (GDD §18 v1.97, ui/partyup.js; the owner, 2026-11-14): ☰'s Party Up opens on Make a group (the
// band dungeons, the ones not reached yet saying why), each seat's class chosen, Find two fills the lobby with the two the
// raid then fields, Set out takes the hero and them into the dungeon (the company left behind), the pill counts a raid's
// waves, and a wipe brings the company back at no cost, saying so.
{
  const b = await launch(chromium, 'chromium');
  if (b) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }), p = await ctx.newPage();
    const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(`${base}/index.html?dev&notitle&scene=town&world=off`); await p.waitForFunction(() => !!globalThis.__sim && !!globalThis.__ui, null, { timeout: 60000 });
    await p.waitForTimeout(1200);
    const home = await p.evaluate(() => { const s = globalThis.__sim; if (!s.state.created) { s.commands.push({ type: 'createHero', cls: 'rogue', look: 'hero_rogue', origin: 'thornwick_born', name: 'Isolde' }); s.tick(); }
      for (const i of [1, 3]) { s.state.counters.gold = 1e9; s.commands.push({ type: 'hire', idx: i }); s.tick(); } for (const m of s.state.party) m.level = 6;
      for (const r of s.raidSites()) if (r.region === 'vale') s.state.bosses[r.boss] = 1;   // (v1.149: a raid opens once its boss is down: the Vale's beaten)
      return s.state.party.map((m) => m.id); });
    await p.evaluate(() => globalThis.__ui.partyUp.open()); await p.waitForTimeout(300);
    const rows = await p.$$eval('#raid .opt', (b) => b.map((x) => ({ t: x.querySelector('.t1').textContent, off: x.disabled, why: x.querySelector('.t2').textContent })));
    await p.locator('#raid .opt', { hasText: 'Wickham Keep' }).tap();
    await p.locator('#raid .filters').nth(0).locator('button', { hasText: 'Fighter' }).tap();
    await p.locator('#raid .filters').nth(1).locator('button', { hasText: 'Cleric' }).tap();
    await p.tap('#raid button.go'); await p.waitForFunction(() => document.querySelectorAll('#raid .tag.ok').length === 3, null, { timeout: 10000 });
    const lobby = await p.$$eval('#raid .seat .n1', (n) => n.map((x) => x.textContent));
    await p.tap('#raid button.go'); await p.waitForFunction(() => !!globalThis.__sim.raid, null, { timeout: 10000 }); await p.waitForTimeout(400);
    const out = await p.evaluate(() => { const s = globalThis.__sim; return { kind: s.world.kind, site: s.world.site, party: s.state.party.map((m) => [m.name, m.cls, !!m.standin]), open: globalThis.__ui.partyUp.isOpen }; });
    // a stand-in's sheet (the owner, 2026-11-14: "Raid members should not have access to my inventory, no gear swapping or
    // indicating gear upgrades possible"): their kit read only, no bag, no skills, no Unequip; no badges on their cards;
    // the hero's own bag offers them nothing
    const theirs = await p.evaluate(async () => { const s = globalThis.__sim, U = globalThis.__ui; s.state.bag.push({ ...s.state.party[1].gear.weapon, uid: 'probe1', up: 3 });
      U.gearSheet.open(1); await new Promise((r) => setTimeout(r, 300));
      const q = (x) => document.querySelectorAll(x).length, views = [...document.querySelectorAll('#gearSheet .views button')].map((b) => b.textContent.trim());
      const bag = q('#gearSheet .bag');
      const slot = document.querySelector('.doll .gslot[data-uid]'); if (slot) slot.click(); await new Promise((r) => setTimeout(r, 200));
      const acts = [...document.querySelectorAll('[data-act]')].map((b) => b.dataset.act);
      U.gearSheet.open(0); await new Promise((r) => setTimeout(r, 300));
      const probe = document.querySelector('.bag .gslot[data-uid="probe1"]'); if (probe) probe.click(); await new Promise((r) => setTimeout(r, 200));
      const give = [...document.querySelectorAll('[data-act=equip]')].map((b) => b.textContent);
      const cards = [...document.querySelectorAll('#party .card')].map((c) => ({ up: !!c.querySelector('.upb'), pts: !!c.querySelector('.ptb'), n: c.querySelector('.nm').textContent }));
      U.gearSheet.close(); s.state.bag = s.state.bag.filter((it) => it.uid !== 'probe1');
      return { bag, views, acts, give, cards: cards.filter((c) => c.n !== s.state.party[0].name) };
    });
    // into the first room, the waves counted as a raid's; then a wipe (the foes past bearing), and home at no cost
    await p.evaluate(() => { const s = globalThis.__sim, q = s.destinations().find((x) => x.id === 'next-room' && !x.off); s.commands.push({ type: 'goto', tx: q.tx, ty: q.ty, near: q.near, room: q.room }); });
    await p.waitForFunction(() => globalThis.__sim.battle && globalThis.__sim.battle.wave >= 1, null, { timeout: 60000 });
    const gold = await p.evaluate(() => globalThis.__sim.state.counters.gold);
    await p.evaluate(() => { const s = globalThis.__sim; for (let i = 0; i < 20 * 120 && s.raid; i++) { for (const e of s.world.enemies || []) e.atk = 9999; s.tick(); } });
    await p.waitForSelector('#raidWrap.on', { timeout: 10000 });
    const card = await p.locator('#raid').innerText(), back = await p.evaluate((home) => { const s = globalThis.__sim; return { kind: s.world.kind, same: JSON.stringify(s.state.party.map((m) => m.id)) === JSON.stringify(home), weak: s.state.party.some((m) => m.weakUntil > s.state.t) }; }, home);
    const goldAfter = await p.evaluate(() => globalThis.__sim.state.counters.gold);
    check('raids: Party Up lists the band dungeons (those not reached say why), the lobby fills the seats asked for, Set out takes the hero and those two into the dungeon, and a wipe brings the company home at no cost',
      rows.length === RAID_SITES.length && /* (every band dungeon, raid.js: the lands' as they're built; a secret has no raid) */ rows.filter((r) => !r.off).map((r) => r.t).join() === 'The Old Barrows,Wickham Keep' && rows.slice(2).every((r) => /level|open/.test(r.why))
        && lobby.length === 3 && out.kind === 'dungeon' && out.site === 'wickham_keep' && !out.open && out.party[1][1] === 'fighter' && out.party[2][1] === 'cleric' && out.party.slice(1).every((m) => m[2]) && lobby[1] === out.party[1][0]
        && theirs.bag === 0 && theirs.views.join() === 'Gear,Stats' && !theirs.acts.includes('unequip') && theirs.give.every((t) => !t.includes('Give to')) && theirs.cards.every((c) => !c.up && !c.pts)
        && /The raid is lost/.test(card) && /costs nothing/.test(card) && back.kind === 'town' && back.same && !back.weak && goldAfter >= gold && errs.length === 0,
      JSON.stringify({ rows: rows.map((r) => r.t + (r.off ? ` (${r.why})` : '')), lobby, out, theirs, card: card.split('\n').slice(0, 3).join(' | '), back, gold: [gold, goldAfter] }) + (errs.length ? ' · ' + errs.join(' | ') : ''));
    await ctx.close(); await b.close();
  }
}
// 14. A skill learned from someone you talk to says so, the way a quest's reward does: hand Nell her trial
// and the conversation window shows "New skill learned: Smoke Step", who knows it now and what it does.
{
  const b = await launch(chromium, 'chromium');
  if (b) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }), p = await ctx.newPage();
    const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(`${base}/index.html?dev&manual&notitle&scene=town`); await p.waitForFunction(() => !!globalThis.__sim && !!globalThis.__frame, null, { timeout: 60000 });
    const run = (n) => p.evaluate((n) => { for (let i = 0; i < n; i++) globalThis.__frame(1000 / 30); }, n);
    const more = async () => { for (let i = 0; i < 12 && !(await p.locator('#talk .ch').count()); i++) { await run(2); if (await p.locator('#talk .more').count()) await p.locator('#talk .more').tap(); } };
    await p.waitForTimeout(800); await run(5);
    await p.evaluate(() => {
      const s = globalThis.__sim, h = s.state.party[0]; h.cls = 'rogue'; h.level = 6; s.state.trials = {};
      s.quests.begin('trial_quiet_feet'); s.state.quests.trial_quiet_feet.st = 2;                // three sergeants down: ready to hand in
      const n = s.world.npcs.find((q) => q.id === 'nell_tolley'), q = s.state.player; q.x = q.px = n.x - 1; q.y = q.py = n.y + 1; s.commands.push({ type: 'talk', npc: 'nell_tolley' });
    });
    await (async () => { for (let i = 0; i < 150 && !(await p.locator('#talkWrap.on').count()); i++) { await run(2); await p.waitForTimeout(20); } return (await p.locator('#talkWrap.on').count()) > 0; })(); await more();
    await p.locator('#talk .ch', { hasText: 'Three sergeants' }).tap().catch(() => null); await run(4); await more();
    const done = await p.locator('#talk .note.done').first().innerText().catch(() => ''), skill = await p.locator('#talk .note.skill').innerText().catch(() => '');
    check('skill: handing in a trial says a new skill is learned (name, who knows it, what it does), under the quest\'s own note', /Handed in/.test(done) && /New skill learned: Smoke Step/.test(skill) && /every rogue in your company knows it/.test(skill) && /DODGE/.test(skill) && errs.length === 0, `${done} || ${skill.replace(/\n/g, ' · ')}` + (errs.length ? ' · ' + errs.join(' | ') : ''));
    await ctx.close(); await b.close();
  }
}
// 15. The tavern's Hire view in two sub-tabs (docs/tavern-hire-mockup.html): opened from the wage line it
// shows Your company; the Hire tab's buttons read "Add to roster · fee" with the party full, and a hire
// goes to the bench; a bench member swaps into the party from Your company.
{
  const b = await launch(chromium, 'chromium');
  if (b) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }), p = await ctx.newPage();
    const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(`${base}/index.html?dev&manual&notitle&scene=town`); await p.waitForFunction(() => !!globalThis.__sim && !!globalThis.__frame, null, { timeout: 60000 });
    const run = (n) => p.evaluate((n) => { for (let i = 0; i < n; i++) globalThis.__frame(1000 / 30); }, n);
    await p.waitForTimeout(800); await run(5);
    await p.evaluate(() => { const s = globalThis.__sim; s.state.party[0].level = 8; s.state.counters.gold = 100000; for (const idx of [0, 1]) { s.commands.push({ type: 'hire', idx }); s.tick(); } s.bus.emit('countersChanged', { ...s.state.counters }); });
    await run(5); await p.waitForTimeout(1200);
    await p.locator('#hudWage').tap(); await run(3);
    const tabs = await p.locator('#hubSheet .subtabs button').allInnerTexts(), on1 = await p.locator('#hubSheet .subtabs button.on').innerText();
    await p.locator('#hubSheet [data-htab="hire"]').tap(); await run(2);
    const labels = await p.locator('#hubSheet [data-hire]').allInnerTexts(), fullNote = await p.locator('#hubSheet .full').innerText().catch(() => '');
    const free = p.locator('#hubSheet [data-hire]:not([disabled])').first(); await free.tap(); await run(3);
    const after = await p.evaluate(() => ({ party: globalThis.__sim.state.party.length, bench: globalThis.__sim.state.bench.map((m) => m.id) }));
    await p.locator('#hubSheet [data-htab="company"]').tap(); await run(2);
    const swaps = await p.locator('#hubSheet [data-swap]').allInnerTexts();
    await p.locator('#hubSheet [data-swap]').first().tap(); await run(3);
    const swapped = await p.evaluate((id) => globalThis.__sim.state.party.some((m) => m.id === id), after.bench[0]);
    check('tavern: the Hire view has Your company and Hire tabs; with the party full a hire reads "Add to roster" and goes to the bench; a bench member swaps in',
      /Your company/.test(tabs[0]) && /party 3\/3/.test(tabs[0]) && /Hire/.test(tabs[1]) && /Your company/.test(on1) && labels.some((t) => /^Add to roster · \d+/.test(t)) && /party is full/.test(fullNote)
      && after.party === 3 && after.bench.length === 1 && swaps.length === 2 && swaps.every((t) => /^Swap for /.test(t)) && swapped && errs.length === 0,
      JSON.stringify({ tabs, on1, labels: labels.slice(0, 2), after, swaps, swapped }) + (errs.length ? ' · ' + errs.join(' | ') : ''));
    await ctx.close(); await b.close();
  }
}
// 15b. A dungeon shrine offers its blessing (GDD §3.6 v1.14): a touch opens the card, Close keeps its light,
// Use spends it; a green one (v1.84) lights the party's HP regen, +100 % for 2 minutes, where it had filled their HP.
{
  const b = await launch(chromium, 'chromium');
  if (b) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }), p = await ctx.newPage();
    const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(`${base}/index.html?dev&manual&notitle&scene=dungeon`); await p.waitForFunction(() => !!globalThis.__sim && !!globalThis.__frame, null, { timeout: 60000 });
    const run = (n) => p.evaluate((n) => { for (let i = 0; i < n; i++) globalThis.__frame(1000 / 30); }, n);
    await p.waitForTimeout(800); await run(5);
    const at = await p.evaluate(async () => {
      const { shrineKind } = await import('./src/sim/shrines.js');   // (v1.30: a green one, the kind that mends)
      // a green shrine (the kind that mends) in the entrance, the sanctuary: in a fighting room the touch starts the fight and the
      // hero walks off to it, closing the card (rooms in three sizes bring the foes in sooner); the card is what's tested here
      const s = globalThis.__sim, L = s.world.level, isF = (x, y) => { const c = L.cells.get(x + ',' + y); return c && c.kind === 'floor' && c.room === L.entrance.id && !c.corridor; };
      let k = null;
      for (const [key, c] of L.cells) { if (k || c.kind !== 'floor' || c.room !== L.entrance.id || c.corridor || s.world.props.has(key)) continue; const [x, y] = key.split(',').map(Number); if (isF(x + 1, y) && isF(x + 2, y) && isF(x, y + 1) && shrineKind(s.world, x, y) === 'mend') k = [key]; }
      if (!k) return null; s.world.props.set(k[0], 'shrine'); const [x, y] = k[0].split(',').map(Number), q = s.state.player;
      q.x = q.px = x + 1.5; q.y = q.py = y + 0.5; s.state.party[0].hp = 5;
      s.commands.push({ type: 'harvest', tx: x, ty: y }); return { x, y };
    });
    await run(4);
    const on1 = await p.locator('#shrineCard.on').count(), text = await p.locator('#shrineCard').innerText().catch(() => ''), useOn = await p.locator('#shrineCard .use:not([disabled])').count();
    await p.locator('#shrineCard .close').tap(); await run(3);
    const kept = await p.evaluate((a) => { const s = globalThis.__sim; return !s.world.mods.get(a.x + ',' + a.y) && s.state.party[0].hp < 20; }, at);
    const on2 = await p.locator('#shrineCard.on').count();
    await p.evaluate((a) => globalThis.__sim.commands.push({ type: 'harvest', tx: a.x, ty: a.y }), at); await run(4);
    await p.locator('#shrineCard .use').tap(); await run(4);
    const used = await p.evaluate((a) => { const s = globalThis.__sim; return { spent: !!s.world.mods.get(a.x + ',' + a.y), regen: Math.round(((s.state.boons || {}).hpr || 0) - s.state.t), chip: document.querySelector('#hudLine3 .chip.hpr')?.textContent || '' }; }, at);
    const on3 = await p.locator('#shrineCard.on').count();
    check('shrine: a touch opens its card (what it does, Use · Close); Close keeps its light; Use spends it and lights the party\'s HP regen for 2 minutes, a chip on the top bar (v1.84)',
      !!at && on1 === 1 && /mends twice as fast/.test(text) && /One use/.test(text) && useOn === 1 && kept && on2 === 0 && used.spent && used.regen > 100 && /HP regen \+100%/.test(used.chip) && on3 === 0 && errs.length === 0,
      JSON.stringify({ at, on1, useOn, kept, on2, used, on3, text: text.split('\n').slice(0, 3).join(' · ') }) + (errs.length ? ' · ' + errs.join(' | ') : ''));
    await ctx.close(); await b.close();
  }
}
// 15c2. The art review's views (src/dev/review.js, docs/art-review.md): the icons and the faces each open with no page
// error and list everything they should: every icon, and a face and a figure for everyone a window shows (the party and
// the townsfolk), none of them missing. (The env, props and fx views drew through Emberlit's painting, and went with it:
// docs/luminati-only-cleanup.md step 4; the cast is back on Luminati, §15c3.)
{
  const b = await launch(chromium, 'chromium');
  if (b) {
    const got = {};
    for (const show of ['icons', 'faces']) {
      const ctx = await b.newContext({ viewport: { width: 1000, height: 900 } }), p = await ctx.newPage(), errs = [];
      p.on('pageerror', (e) => errs.push(e.message));
      // (only the navigation: DOMContentLoaded waits for the game's module scripts to run, and on CI's software WebGL that
      // passed 90 s at the icons, runs 232 and 235; the waits below are the view's own readiness)
      await p.goto(`${base}/index.html?dev&manual&scene=stage&show=${show}&set=all`, { waitUntil: 'commit' });
      await p.waitForFunction(() => !!globalThis.__stage && globalThis.__stage.ready, null, { timeout: 120000 * SLOW });
      await p.waitForFunction(() => [...document.querySelectorAll('#reviewGrid img')].every((im) => im.complete), null, { timeout: 30000 });
      // (a face, figure or icon that didn't load is replaced by its note, or is an image with no width)
      got[show] = await p.evaluate(() => ({ total: globalThis.__stage.total, of: globalThis.__stage.of,
        missing: [...document.querySelectorAll('#reviewGrid i')].length + [...document.querySelectorAll('#reviewGrid img')].filter((im) => !im.naturalWidth).length }));
      got[show].errs = errs; await ctx.close();
    }
    await b.close();
    check('art review: the icons and the faces each list every piece they should, with no page errors',
      Object.values(got).every((v) => v.total > 0 && v.total === v.of && v.errs.length === 0 && !v.missing), JSON.stringify(got));
  }
}
// 15c3. The Stage on Luminati (src/dev/stage.js, docs/art-review.md; the owner, 2026-11-10): the cast (the vermin and the
// knight lined up in a real room, each standing as its model, held in its attack; the sim held still), and the live effects
{
  const b = await launch(chromium, 'chromium');
  if (b) {
    const ctx = await b.newContext({ viewport: { width: 900, height: 700 } }), p = await ctx.newPage(), errs = [];
    p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(`${base}/index.html?dev&manual&notitle&scene=stage&show=cast&cast=vermin,hero_knight,creature_goblin,creature_wraith,creature_golem&clip=attack&at=0.5&world=on`, { waitUntil: 'commit' });
    await p.waitForFunction(() => typeof globalThis.__frame === 'function' && globalThis.__stage && globalThis.__stage.ready, null, { timeout: 120000 * SLOW });
    const cast = await p.evaluate(async (ms) => {
      const S = globalThis.__stage, sim = globalThis.__sim, t0 = sim.state.t, end = performance.now() + ms;
      const st = () => globalThis.__world3d?.world?.stats;
      while (performance.now() < end && !(st() && S.names.every((n) => st().modelNames.includes(n)))) { for (let i = 0; i < 4; i++) globalThis.__frame(16); await new Promise((r) => setTimeout(r, 0)); }
      const s = st() || {};
      return { names: S.names, models: s.modelNames || [], figErr: s.figErr || '', room: S.room, still: sim.state.t === t0, battle: !!sim.battle };
    }, 120000 * SLOW);
    await ctx.close();
    // the live effects (show=fx): a real fight with Frost Nova alone in the mage's play; it fires on its own rules, in
    // Luminati's ice (crystals standing up), and the party is kept on its feet
    const c2 = await b.newContext({ viewport: { width: 600, height: 700 } }), p2 = await c2.newPage(), errs2 = [];
    p2.on('pageerror', (e) => errs2.push(e.message));
    await p2.goto(`${base}/index.html?dev&manual&notitle&scene=stage&show=fx&skill=frost_nova&lv=12&world=on`, { waitUntil: 'commit' });
    await p2.waitForFunction(() => typeof globalThis.__frame === 'function' && globalThis.__stage && globalThis.__stage.ready, null, { timeout: 120000 * SLOW });
    const live = await p2.evaluate(async (ms) => {
      const S = globalThis.__stage, sim = globalThis.__sim, end = performance.now() + ms; let crystals = 0, i = 0;
      while (performance.now() < end && !(S.casts.some((c) => c.at === 'land') && crystals > 0)) {
        globalThis.__lumDraw = i++ % 4 === 0; globalThis.__frame(33); crystals = Math.max(crystals, globalThis.__world3d?.world?.stats.crystals || 0);
        if (i % 8 === 0) await new Promise((r) => setTimeout(r, 0));
      }
      globalThis.__lumDraw = true;
      return { party: S.party, casts: S.casts.map((c) => c.id + ':' + c.at), crystals, battle: !!sim.battle, standing: sim.state.party.every((m) => !m.down && !m.fallen), t: +sim.state.t.toFixed(1) };
    }, 180000 * SLOW);
    await c2.close(); await b.close();
    check('stage: the live effects (show=fx) run a real fight with Frost Nova alone in the mage\'s play; it fires on its own rules in Luminati\'s ice, the party on its feet, no page errors',
      live.party[0] === 'mage' && live.battle && live.casts.includes('frost_nova:land') && live.casts.every((c) => c.startsWith('frost_nova')) && live.crystals > 0 && live.standing && errs2.length === 0,
      JSON.stringify(live) + (errs2.length ? ' · ' + errs2.join(' | ') : ''));
    check('stage: the cast lined up on Luminati (the vermin, the knight, and the goblin, wraith and golem on KayKit\'s rig, held in their attacks) each stands as its model in a real room, the sim held still, no page errors',
      cast.names.length === 8 && cast.names.every((n) => cast.models.includes(n)) && !cast.figErr && !!cast.room && cast.still && !cast.battle && errs.length === 0,
      JSON.stringify(cast) + (errs.length ? ' · ' + errs.join(' | ') : ''));
  }
}
// 15c3b. The ARPG motion prototype (?motion=arpg, src/render/motion.js, docs/arpg-motion-proposal.md): a real fight on the
// Stage (the Old Barrows, the right party at 4 against the Ashbound's pack) with the models posed by motion.js's layers (its clips from
// assets/motion in), swings landing and the slain thrown and left lying, no page errors
{
  const b = await launch(chromium, 'chromium');
  if (b) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }), p = await ctx.newPage(), errs = [];
    p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(`${base}/index.html?dev&manual&notitle&scene=stage&show=fx&site=barrows&floor=0&room=big&lv=4&foes=minion,rogue,mage,warrior&quiet=0&world=on&motion=arpg`, { waitUntil: 'commit' });
    await p.waitForFunction(() => typeof globalThis.__frame === 'function', null, { timeout: 120000 * SLOW });
    await p.evaluate(async (ms) => { const end = performance.now() + ms; while (performance.now() < end && !(globalThis.__stage && globalThis.__stage.ready)) { for (let i = 0; i < 4; i++) globalThis.__frame(16); await new Promise((r) => setTimeout(r, 30)); } }, 120000 * SLOW);   // (the Stage readies on the frames the manual clock is given)
    const mo = await p.evaluate(async (ms) => {
      const sim = globalThis.__sim, end = performance.now() + ms; let i = 0, slain = 0, posed = 0, lying = 0, swings = 0, s0 = null;
      const seen = new Set();
      sim.bus.on('combat', (e) => { if (e.t === 'hit') swings++; });
      while (performance.now() < end && !(slain >= 2 && posed >= 3 && lying > 0)) {
        globalThis.__lumDraw = i++ % 3 === 0; globalThis.__frame(1000 / 30);
        const L = globalThis.__lumFigs; if (!L) { await new Promise((r) => setTimeout(r, 0)); continue; }
        if (s0 === null) s0 = L.stats().samples;
        for (const e of sim.world.enemies || []) if (e.hp <= 0 && !seen.has(e)) { seen.add(e); slain++; }
        posed = 0; for (const f of L.figs.values()) if (f.mb && f.mb.has && f.root.visible) posed++;
        // a body the sim has let go, still drawn (the slain kept lying a while)
        const live = new Set((sim.world.enemies || []).map((e) => globalThis.__figKeyOf(e)));
        lying = 0; for (const e of seen) { const f = L.figs.get(globalThis.__figKeyOf(e)); if (f && f.root.visible && !live.has(globalThis.__figKeyOf(e))) lying++; }
        if (i % 6 === 0) await new Promise((r) => setTimeout(r, 0));
      }
      globalThis.__lumDraw = true;
      return { on: !!globalThis.__lumFigs?.motion, slain, posed, lying, hits: swings, samples: (globalThis.__lumFigs?.stats().samples || 0) - (s0 || 0), t: +sim.state.t.toFixed(1), figErr: globalThis.__world3d?.world?.stats.figErr || '' };
    }, 240000 * SLOW);
    await ctx.close(); await b.close();
    check('motion: ?motion=arpg poses a real fight\'s models by its layers (Barrows, the right party at 4): blows land, the slain are thrown and left lying a while, no page errors',
      mo.on && mo.posed >= 3 && mo.samples > 0 && mo.hits > 0 && mo.slain >= 2 && mo.lying > 0 && !mo.figErr && errs.length === 0, JSON.stringify(mo) + (errs.length ? ' · ' + errs.join(' | ') : ''));
  }
}
// 15c3c. The same from the menu (the owner, 2026-12-20: "I want to access this via the dev menu"): Developer → Prototypes →
// Action-RPG motion, on: the slot saved, the page reloaded with it on (the renderer's rule and Luminati's alike, kept on this
// device with no ?motion= in the URL), its row saying so; off again the same way
{
  const b = await launch(chromium, 'chromium');
  if (b) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }), p = await ctx.newPage(), errs = [];
    p.on('pageerror', (e) => errs.push(e.message));
    const flip = async () => {
      await p.tap('#menuBtn'); await p.waitForSelector('#titleWrap.on', { timeout: 10000 * SLOW });
      await p.locator('#title button', { hasText: 'Developer' }).click();
      const was = await p.locator('#title [data-k="motion"]').getAttribute('aria-checked');
      await Promise.all([p.waitForEvent('load', { timeout: 60000 * SLOW }), p.locator('#title [data-k="motion"]').click()]);
      await booted(p);
      await p.waitForFunction(() => !!globalThis.__lumFigs, null, { timeout: 120000 * SLOW });
      return { was, url: p.url(), stored: await p.evaluate(() => JSON.parse(localStorage.getItem('emberfall.graphics') || '{}').motion), world: await p.evaluate(() => globalThis.__lumFigs.motion) };
    };
    await p.goto(`${base}/index.html?slot=2&notitle&dev&world=on`); await booted(p);
    await p.evaluate(() => { const s = globalThis.__sim; if (!s.state.created) { s.commands.push({ type: 'createHero', cls: 'fighter', look: 'hero_knight', origin: 'thornwick_born', name: 'Mover' }); for (let i = 0; i < 3; i++) s.tick(); } });
    if (process.env.LOOK === 'aaa') {
      // (the AAA look is built over the motion: its row on, disabled, and tapping it stores nothing)
      await p.tap('#menuBtn'); await p.waitForSelector('#titleWrap.on', { timeout: 10000 * SLOW });
      await p.locator('#title button', { hasText: 'Developer' }).click();
      const t = p.locator('#title [data-k="motion"]'), r = { on: await t.getAttribute('aria-checked'), off: await t.isDisabled(), row: await p.locator('#title .set', { hasText: 'Action-RPG motion' }).first().textContent(), world: await p.evaluate(() => globalThis.__lumFigs.motion) };
      await t.click({ force: true }).catch(() => {}); await p.waitForTimeout(400);
      const stored = await p.evaluate(() => JSON.parse(localStorage.getItem('emberfall.graphics') || '{}').motion || '');
      check('motion: with the AAA look on, its row says the look has it on, can\'t be tapped and stores nothing, no page errors', r.on === 'true' && r.off && r.world === true && /with the AAA look/.test(r.row || '') && stored !== 'classic' && errs.length === 0, JSON.stringify({ ...r, stored }) + (errs.length ? ' · ' + errs.join(' | ') : ''));
    } else {
    const on = await flip();
      await p.tap('#menuBtn'); await p.waitForSelector('#titleWrap.on', { timeout: 10000 * SLOW });
      await p.locator('#title button', { hasText: 'Developer' }).click();
      const row = await p.locator('#title .set', { hasText: 'Action-RPG motion' }).first().textContent();
      const kept = await p.evaluate(() => globalThis.__sim.state.party[0]?.name || '');
      await p.evaluate(() => globalThis.__ui.title.close()); await p.waitForTimeout(300);
      const off = await flip();
      check('motion: the menu\'s Developer → Prototypes turns the ARPG motion on (saved, reloaded, kept on this device, Luminati\'s too) and off again, no page errors',
        on.was === 'false' && on.stored === 'arpg' && on.world === true && !/motion=/.test(on.url) && /on: figures turn/.test(row || '') && kept === 'Mover'
          && off.was === 'true' && off.stored === 'classic' && off.world === false && errs.length === 0,
        JSON.stringify({ on, off, row, kept }) + (errs.length ? ' · ' + errs.join(' | ') : ''));
    }
    await b.close();
  }
}
// 15c3d. The sim's Action-RPG rules beside it (a PROTOTYPE, sim/arpg.js, docs/arpg-motion-proposal.md §7 phases 3 and 4):
// Developer → Prototypes → Action-RPG rules (sim), on: the slot saved, the page reloaded, the setting kept on this device
// and handed to the sim as its 'arpg' command (state.arpg, saved in the slot); off again the same way
{
  const b = await launch(chromium, 'chromium');
  if (b) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }), p = await ctx.newPage(), errs = [];
    p.on('pageerror', (e) => errs.push(e.message));
    const flip = async () => {
      await p.tap('#menuBtn'); await p.waitForSelector('#titleWrap.on', { timeout: 10000 * SLOW });
      await p.locator('#title button', { hasText: 'Developer' }).click();
      const was = await p.locator('#title [data-k="rules"]').getAttribute('aria-checked');
      await Promise.all([p.waitForEvent('load', { timeout: 60000 * SLOW }), p.locator('#title [data-k="rules"]').click()]);
      await booted(p);
      await p.waitForFunction(() => !!globalThis.__sim, null, { timeout: 60000 * SLOW });
      await p.waitForFunction(() => globalThis.__sim.state.tick > 2, null, { timeout: 60000 * SLOW });   // (the command is taken on the first tick)
      return { was, url: p.url(), stored: await p.evaluate(() => JSON.parse(localStorage.getItem('emberfall.graphics') || '{}').rules), sim: await p.evaluate(() => globalThis.__sim.state.arpg), kept: await p.evaluate(() => globalThis.__sim.state.party[0]?.name || '') };
    };
    await p.goto(`${base}/index.html?slot=3&notitle&dev`); await booted(p);
    await p.evaluate(() => { const s = globalThis.__sim; if (!s.state.created) { s.commands.push({ type: 'createHero', cls: 'fighter', look: 'hero_knight', origin: 'thornwick_born', name: 'Ruler' }); for (let i = 0; i < 3; i++) s.tick(); } });
    const on = await flip(), off = await flip();
    check('rules: the menu\'s Developer → Prototypes turns the sim\'s Action-RPG rules on (saved, reloaded, kept on this device, the sim told by its command) and off again, no page errors',
      on.was === 'false' && on.stored === 'arpg' && on.sim === true && !/rules=/.test(on.url) && on.kept === 'Ruler'
        && off.was === 'true' && off.stored === 'classic' && off.sim === false && errs.length === 0,
      JSON.stringify({ on, off }) + (errs.length ? ' · ' + errs.join(' | ') : ''));
    await b.close();
  }
}
// 15c3e. The AAA look from the menu (a PROTOTYPE, docs/aaa-look-proposal.md): Developer → Prototypes → AAA look, on: the slot
// saved, the page reloaded with it on (kept on this device with no ?look= in the URL; the game's parts and Luminati's alike:
// the figures alive and the effects its own, its shadow box fitted to the view), its row saying so; off again the same way,
// and nothing of it left. With LOOK=aaa it starts on: off, then on
{
  const b = await launch(chromium, 'chromium');
  if (b) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }), p = await ctx.newPage(), errs = [];
    p.on('pageerror', (e) => errs.push(e.message));
    const row = p.locator('#title [data-k="look"]'), dev = async () => {
      await p.tap('#menuBtn'); await p.waitForSelector('#titleWrap.on', { timeout: 10000 * SLOW });
      await p.locator('#title button', { hasText: 'Developer' }).click();
      return { on: await row.getAttribute('aria-checked'), says: await p.locator('#title .set', { hasText: 'AAA look' }).first().textContent() };
    };
    const flip = async () => {
      const was = await dev();
      await Promise.all([p.waitForEvent('load', { timeout: 60000 * SLOW }), row.click()]);
      await booted(p);
      await p.waitForFunction(() => !!globalThis.__lumFigs && globalThis.__world3d?.state.loads >= 1 && globalThis.__world3d.world?.stats.level >= 1, null, { timeout: 120000 * SLOW });
      const now = await p.evaluate(async () => { const { lookAaa, lookPart } = await import('./src/render3d/settings.js'), W = globalThis.__world3d.world, cam = W.game.lighting.sun.shadow.camera;
        return { stored: JSON.parse(localStorage.getItem('emberfall.graphics') || '{}').look, game: lookAaa() && lookPart('life'), life: !!globalThis.__lumFigs.stats().life, fx: 'fx' in W.stats, fitted: cam.right !== cam.top, kept: globalThis.__sim.state.party[0]?.name || '' }; });
      const says = await dev(); await p.evaluate(() => globalThis.__ui.title.close()); await p.waitForTimeout(300);
      return { was: was.on, ...now, row: says.on, says: says.says, url: p.url() };
    };
    await p.goto(`${base}/index.html?slot=1&notitle&dev&world=on`); await booted(p);
    await p.evaluate(() => { const s = globalThis.__sim; if (!s.state.created) { s.commands.push({ type: 'createHero', cls: 'fighter', look: 'hero_knight', origin: 'thornwick_born', name: 'Looker' }); for (let i = 0; i < 3; i++) s.tick(); } });
    const a = await flip(), z = await flip(), [on, off] = process.env.LOOK ? [z, a] : [a, z];
    const all = (r, v) => r.game === v && r.life === v && r.fx === v && r.fitted === v && r.row === String(v) && r.was === String(!v) && r.kept === 'Looker' && !/look=/.test(r.url);
    check('look: the menu\'s Developer → Prototypes turns the AAA look on (saved, reloaded, kept on this device, the game\'s parts and Luminati\'s too) and off again with nothing of it left, no page errors',
      on.stored === 'aaa' && all(on, true) && /on: new light/.test(on.says || '') && off.stored === 'classic' && all(off, false) && /off: the picture as it always has been/.test(off.says || '') && errs.length === 0,
      JSON.stringify({ on, off }) + (errs.length ? ' · ' + errs.join(' | ') : ''));
    await ctx.close(); await b.close();
  }
}
// 15c4. Load times (the owner, 2026-11-11: "Load times from town to the main map takes up to 5-6 seconds"): Thornwick's
// overland built ahead while you stand in the square (world.js prepare) and taken by the trip out; the trip back finds
// Thornwick set aside and re-attaches it, as does the next trip out the overland, building nothing; and no shader
// program is compiled for a level already met (the fixed light pool: every level the same lights; our art's programs and
// the shadow pass's depth programs compiled at the load, world.js warmOurs: the count once wandered 82 to 83 on the
// fourth trip, as the order the sun's pass met the casters turned up a depth variant). The fourth trip against the
// third: into Thornwick, met, with nothing in it not met. A figure met for the first time compiles with it (a skeleton
// wandering onto the overland on the third trip: 83 → 88), a first meeting, not this check's: on the fourth (2026-12-25),
// the two trips are made again, up to twice
{
  const b = await launch(chromium, 'chromium');
  if (b) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 700 } }), p = await ctx.newPage(), errs = [];
    p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(`${base}/index.html?dev&manual&notitle&world=on&tod=day&scene=town&region=vale`, { waitUntil: 'commit' });
    await p.waitForFunction(() => typeof globalThis.__frame === 'function' && !!globalThis.__sim, null, { timeout: 120000 * SLOW });
    const trips = await p.evaluate(async (ms) => {
      const end = performance.now() + ms, h = () => globalThis.__world3d, sim = globalThis.__sim;
      const settle = async (n) => { while (performance.now() < end) { globalThis.__frame(16); if (h() && h().state.loads >= n && !globalThis.__renderer.transiting) return true; await new Promise((r) => setTimeout(r, 0)); } return false; };
      const ahead = async () => { while (performance.now() < end) { globalThis.__frame(16); if (h().world.loadStats().ahead === 'ready') return true; await new Promise((r) => setTimeout(r, 30)); } return false; };
      const trip = async () => {
        const w = sim.world, P = sim.state.player, e = w.kind === 'town' ? w.exits.find((q) => q.to === 'overland') : w.exits.find((q) => q.to === 'town'), n = h().state.loads + 1;
        P.x = P.px = (e.x0 + e.x1) / 2; P.y = P.py = (e.y0 + e.y1) / 2;
        const ok = await settle(n), st = h().world.loadStats();
        return { to: sim.world.kind, ok, last: st.last, swap: st.swap, programs: st.programs, warm: st.warm };
      };
      if (!(await settle(1))) return { err: 'Thornwick never built' };
      const ready = await ahead();
      const out = [await trip(), await trip(), await trip(), await trip()];
      for (let k = 0; k < 2 && out.at(-1).programs !== out.at(-2).programs; k++) out.push(await trip(), await trip());   // (someone met first on the fourth: the same trips again)
      return { ready, out };
    }, 300000 * SLOW);
    await ctx.close(); await b.close();
    const t = trips.out || [];
    check('load times: the overland is built ahead in Thornwick and taken by the trip out; every trip after re-attaches the level set aside (building nothing) and compiles no new shader program, no page errors',
      !!trips.ready && t.length >= 4 && t.every((q) => q.ok) && t[0].to === 'overland' && t[0].last === 'ahead' && t.slice(1).every((q) => q.last === 'kept') && t.at(-1).programs === t.at(-2).programs && errs.length === 0,
      JSON.stringify(trips) + (errs.length ? ' · ' + errs.join(' | ') : ''));
  }
}
// 15c5. The menu in play (☰) holds nothing still (the owner, 2026-11-11: "Fighting should continue while i have the menu
// open"): the sim's clock runs on under it; the title at the start still holds the game
{
  const b = await launch(chromium, 'chromium');
  if (b) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true }), p = await ctx.newPage(), errs = [];
    p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(`${base}/index.html?dev&notitle&world=off&scene=town&region=vale`, { waitUntil: 'commit' });
    await p.waitForFunction(() => !!globalThis.__sim && globalThis.__sim.state.t > 0.5, null, { timeout: 120000 * SLOW });
    await p.tap('#menuBtn'); await p.waitForSelector('#titleWrap.on', { timeout: 10000 * SLOW });
    const t0 = await p.evaluate(() => globalThis.__sim.state.t);
    await p.waitForTimeout(2000);
    const r = await p.evaluate((t0) => ({ open: !!document.querySelector('#titleWrap.on'), ran: +(globalThis.__sim.state.t - t0).toFixed(2) }), t0);
    await ctx.close(); await b.close();
    check('the menu in play: the game runs on under it (two seconds open, the sim\'s clock moved), no page errors', r.open && r.ran > 0.5 && errs.length === 0, JSON.stringify(r) + (errs.length ? ' · ' + errs.join(' | ') : ''));
  }
}
// 15d0. Seen (docs/level-design-rules.md §1.1): from the game's camera, what the player needs is at least half in view
// wherever they meet it: Thornwick's spawn, its people, the step before each service's door and the gate; the Old
// Barrows' first floor's way in, each room's middle and its stairs. The tool's own run (tools/capture/visibility.mjs:
// a ray from six points up a man's height toward the camera, against the houses, walls, trees, rocks and cards)
{
  const { spawnSync } = await import('node:child_process');
  const r = spawnSync(process.execPath, ['tools/capture/visibility.mjs', 'vale-town', 'barrows-f1'], { cwd: ROOT, encoding: 'utf8', timeout: 600000 * SLOW });
  const out = (r.stdout || '').trim().split('\n'), last = out[out.length - 1] || String(r.error || r.stderr || '');
  check('visibility: in Thornwick and on the Old Barrows\' first floor, the hero, the people, the service doors, the gate, each room and the stairs are at least half in view from the camera (docs/level-design-rules.md §1.1)',
    r.status === 0 && /0 under/.test(last), out.filter((l) => /under|%/.test(l)).slice(0, 8).join(' · '));
}
// 15d1. Saltmere's square (its critic pass): on the home screen, as you wake, every one of Saltmere's people is in view
// and a tap finds them (Mother Agnes stood in the Stilt House's footprint; how hidden each was, Emberlit's x-ray share,
// went with its painting: docs/luminati-only-cleanup.md step 4)
{
  const b = await launch(chromium, 'chromium');
  if (b) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }), p = await ctx.newPage();
    const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(`${base}/index.html?dev&manual&notitle&scene=town&region=fens&tod=day`); await p.waitForFunction(() => !!globalThis.__sim && !!globalThis.__frame, null, { timeout: 60000 });
    for (let i = 0; i < 50; i++) { await p.waitForTimeout(100); await p.evaluate(() => { for (let j = 0; j < 3; j++) globalThis.__frame(1000 / 30); }); if (i > 20 && !(await p.evaluate(() => globalThis.__renderer.transiting))) break; }
    const seen = await p.evaluate(() => {
      for (let j = 0; j < 60; j++) globalThis.__frame(1000 / 30);
      const w = globalThis.__sim.world, out = {};
      for (const n of w.npcs) { let on = false; for (let y = 60; y < 640 && !on; y += 4) for (let sx = 4; sx < 390 && !on; sx += 4) on = globalThis.__renderer.npcAt(sx, y)?.id === n.id; out[n.id] = { on }; }
      return out;
    });
    const bad = Object.entries(seen).filter(([, v]) => !v.on);
    check('Saltmere: on the home screen everyone is in view, and a tap finds them',
      Object.keys(seen).length >= 4 && bad.length === 0 && errs.length === 0, JSON.stringify(seen) + (errs.length ? ' · ' + errs.join(' | ') : ''));
    await ctx.close(); await b.close();
  }
}
// 15d2. The square's menu is the same in every town (2026-10-10, the owner: "Make sure the town square menu layout stays
// for each town"): in Thornwick, Ashgate and Frosthold the bar holds the five services in one order, and each service's
// plaque is drawn in the same place (±1 px), whole on screen, clear of the others and of the right-hand buttons. The
// plaques hang at set heights (sim outdoor.js SIGN_TOP), so a roof that changes (art critic pass 14) moves none of them.
// Saltmere's five (a smith since 2026-11-14: every service in every town) are on screen and clear too.
{
  const b = await launch(chromium, 'chromium');
  if (b) {
    const seen = {};
    for (const region of ['vale', 'reach', 'heights', 'fens']) {
      const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }), p = await ctx.newPage();
      const errs = []; p.on('pageerror', (e) => errs.push(e.message));
      await p.goto(`${base}/index.html?dev&manual&notitle&scene=town&region=${region}`); await p.waitForFunction(() => !!globalThis.__sim && !!globalThis.__frame, null, { timeout: 60000 });
      for (let i = 0; i < 60; i++) { await p.waitForTimeout(100); await p.evaluate(() => { for (let j = 0; j < 3; j++) globalThis.__frame(1000 / 30); }); if (i > 20 && !(await p.evaluate(() => globalThis.__renderer.transiting))) break; }   // (atlases load in real time; the camera settles on the square)
      await p.evaluate(() => { for (let j = 0; j < 60; j++) globalThis.__frame(1000 / 30); });
      seen[region] = await p.evaluate(() => {
        const box = (id) => { const e = document.getElementById(id), r = e && e.getBoundingClientRect(); return r && r.width ? { l: r.left, t: r.top, r: r.right, b: r.bottom } : null; };
        return { plaques: globalThis.__renderer.plaques, bar: [...document.querySelectorAll('#hubBar.on button')].map((x) => x.dataset.k), buttons: ['compassBtn', 'journalBtn', 'mapBtn'].map(box).filter(Boolean) };
      });
      seen[region].errs = errs; await ctx.close();
    }
    const hit = (a, c) => a.l < c.r && c.l < a.r && a.t < c.b && c.t < a.b;
    const fine = (v, n) => v.plaques.length === n && v.errs.length === 0 && v.plaques.every((q, i) => q.l >= 0 && q.r <= 390 && q.t >= 0 && q.b <= 844 && !v.buttons.some((x) => hit(q, x)) && v.plaques.every((o, j) => j === i || !hit(q, o)));
    const at = (v) => Object.fromEntries(v.plaques.map((q) => [q.kind, [Math.round(q.l), Math.round(q.t)]]));
    const same = ['reach', 'heights'].every((r) => seen[r].plaques.length === seen.vale.plaques.length && seen.vale.plaques.every((q) => { const o = seen[r].plaques.find((x) => x.kind === q.kind); return o && Math.abs(o.t - q.t) <= 1 && Math.abs(o.ax - q.ax) <= 1; }));   // (ax: where it hangs; a long name is then kept on screen and off the buttons)
    check('town square: the same menu in every town: the bar\'s five services in order, each plaque in the same place in Thornwick, Ashgate and Frosthold, whole, clear of each other and the buttons; Saltmere\'s five too',
      ['vale', 'reach', 'heights'].every((r) => seen[r].bar.join() === 'shop,smith,tavern,inn,temple' && fine(seen[r], 5)) && same && seen.fens.bar.join() === 'shop,smith,tavern,inn,temple' && fine(seen.fens, 5),
      JSON.stringify({ vale: at(seen.vale), reach: at(seen.reach), heights: at(seen.heights), fens: at(seen.fens), bars: Object.fromEntries(Object.entries(seen).map(([k, v]) => [k, v.bar.length])), errs: Object.values(seen).flatMap((v) => v.errs) }));
    await b.close();
  }
}
// 15d3. Solmere's interface (docs/solmere-plan.md §4, §7, step C3), on the manual clock: in the city the bar is up from the
// arrival; its Smith walks the hero to the Mint Forge (the button lit, the chip saying where and how long) and the forge opens
// at its door; a service out of reach is refused by the sim and its sheet isn't shown; walked away from the forge, its sheet
// goes; a tap on the world ends a walk; the compass's Every place lists every place and gate from the nearest signpost, a
// row walks there and the place's own sheet opens (the Muster Yard: Party Up); the companions collapse to two chips of
// 70 px (sigil and words, a tap their sheet); no crossroads card; no page errors. Then Solmere's first-visit card, once.
{
  const b = await launch(chromium, 'chromium');
  if (b) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }), p = await ctx.newPage();
    const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(`${base}/index.html?dev&manual&notitle&scene=city`); await p.waitForFunction(() => !!globalThis.__sim && !!globalThis.__frame && !!globalThis.__ui, null, { timeout: 60000 * SLOW });
    const run = (n) => p.evaluate((n) => { for (let i = 0; i < n; i++) globalThis.__frame(1000 / 30); }, n);
    for (let i = 0; i < 40; i++) { await p.waitForTimeout(100); await run(3); if (i > 10 && !(await p.evaluate(() => globalThis.__renderer.transiting))) break; }
    // two companions hired at the Lamphall's door (the sim's reach), then back to the arrival by the coach stand
    await p.evaluate(() => { const s = globalThis.__sim, P = s.world.places.find((q) => q.id === 'lamphall'), pl = s.state.player, a = s.world.arrivals.default;
      if (!s.state.created) { s.commands.push({ type: 'createHero', cls: 'fighter', look: 'hero_barbarian', origin: 'thornwick_born', name: 'Isolde' }); s.tick(); }
      s.state.party[0].level = 22; pl.x = pl.px = P.door[0] + 0.5; pl.y = pl.py = P.door[1] + 0.5; s.state.counters.gold = 1e6;
      for (const i of [0, 1]) { s.commands.push({ type: 'hire', idx: i }); s.tick(); }
      pl.x = pl.px = a.x; pl.y = pl.py = a.y; pl.path = null; for (let i = 0; i < 4; i++) globalThis.__frame(50); });
    await run(10); await p.waitForTimeout(300);
    const home = await p.evaluate(() => ({ bar: [...document.querySelectorAll('#hubBar.on button')].map((x) => x.dataset.k), cross: document.querySelectorAll('#crossCard').length, n: globalThis.__sim.state.party.length,
      chips: [...document.querySelectorAll('#party .card.chip[data-idx]')].map((c) => { const r = c.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), sigil: !!c.querySelector('svg[aria-label]'), words: c.innerText.replace(/\s+/g, ' ').trim(), px: Math.min(...[...c.querySelectorAll('.sg, .nm, .rw')].map((e) => parseFloat(getComputedStyle(e).fontSize))) }; }) }));
    await p.locator('#party .card.chip[data-idx="1"]').tap(); await p.waitForTimeout(300);
    const chipSheet = await p.evaluate(() => globalThis.__ui.gearSheet.isOpen); await p.evaluate(() => globalThis.__ui.gearSheet.close());
    // the bar's Smith: a walk to the Mint Forge, then its sheet at the door
    await p.locator('#hubBar button[data-k="smith"]').tap(); await run(2);
    const walking = await p.evaluate(() => ({ open: document.querySelector('#hubSheet').classList.contains('on'), lit: [...document.querySelectorAll('#hubBar button.walking')].map((x) => x.dataset.k), chip: document.querySelector('#walkChip.on .lbl')?.textContent || '' }));
    let secs = 0; for (; secs < 40 && !(await p.evaluate(() => document.querySelector('#hubSheet').classList.contains('on'))); secs++) await run(30);
    const forge = await p.evaluate(() => { const s = globalThis.__sim, P = s.world.places.find((q) => q.id === 'mint_forge'), pl = s.state.player;
      return { h2: document.querySelector('#hubSheet.on h2')?.textContent || '', d: Math.hypot(pl.x - P.door[0] - 0.5, pl.y - P.door[1] - 0.5), lit: document.querySelectorAll('#hubBar button.walking').length }; });
    // a far service: the sim refuses it, saying where, and no sheet of its shows; walked off, the forge's sheet goes
    const far = await p.evaluate(() => { const s = globalThis.__sim, out = []; const off = s.bus.on('refused', (r) => out.push(r.reason)); s.commands.push({ type: 'rest' }); globalThis.__frame(50); globalThis.__frame(50); if (typeof off === 'function') off();
      return { said: out, view: globalThis.__ui.townMenu.view, h2: document.querySelector('#hubSheet.on h2')?.textContent || '' }; });
    await p.evaluate(() => { const s = globalThis.__sim, pl = s.state.player, a = s.world.arrivals.default; pl.x = pl.px = a.x; pl.y = pl.py = a.y; pl.path = null; }); await run(4);
    // (the sheet closes on the menu's own frame loop, on real time: waited for, it failed now and then on a loaded box)
    await p.waitForFunction(() => !document.querySelector('#hubSheet').classList.contains('on'), null, { timeout: 3000 * SLOW }).catch(() => null);
    const gone = await p.evaluate(() => !document.querySelector('#hubSheet').classList.contains('on'));
    // a tap on the world ends a walk to a door
    await p.locator('#hubBar button[data-k="temple"]').tap(); await run(4);
    const before = await p.evaluate(() => globalThis.__sim.state.player.dest?.then?.place || null);
    await p.touchscreen.tap(195, 330); await run(4);
    const after = await p.evaluate(() => ({ to: globalThis.__sim.state.player.dest?.then?.place || null, lit: document.querySelectorAll('#hubBar button.walking').length }));
    await p.evaluate(() => { const s = globalThis.__sim, pl = s.state.player, a = s.world.arrivals.default; s.commands.push({ type: 'cancelWalk' }); pl.x = pl.px = a.x; pl.y = pl.py = a.y; pl.path = null; }); await run(4);
    // the compass's Every place: the nearest signpost's boards; the Muster Yard's row walks there and its sheet opens
    await p.locator('#compassBtn').tap(); await run(2);
    const first = await p.evaluate(() => document.querySelector('#compassMenu.on .opt b')?.textContent || '');
    await p.locator('#compassMenu .opt').first().tap(); await run(2);
    const post = await p.evaluate(() => ({ kind: document.querySelector('#citySheet.on .kind')?.textContent || '', rows: [...document.querySelectorAll('#citySheet .row')].map((r) => ({ t: r.querySelector('b').textContent, s: r.querySelector('span')?.textContent || '', h: Math.round(r.getBoundingClientRect().height), off: r.disabled || r.classList.contains('off'), px: parseFloat(getComputedStyle(r.querySelector('span') || r).fontSize) })) }));
    await p.locator('#citySheet .row', { hasText: 'The Muster Yard' }).tap(); await run(2);
    let ysecs = 0; for (; ysecs < 30 && !(await p.evaluate(() => document.querySelector('#citySheet').classList.contains('on'))); ysecs++) await run(30);
    const yard = await p.evaluate(() => ({ h2: document.querySelector('#citySheet.on h2')?.textContent || '', rows: [...document.querySelectorAll('#citySheet button.row')].map((r) => r.querySelector('b').textContent) }));
    await p.locator('#citySheet button.row', { hasText: 'Party Up' }).tap(); await p.waitForTimeout(300);
    const raid = await p.evaluate(() => globalThis.__ui.partyUp.isOpen); await p.evaluate(() => globalThis.__ui.partyUp.close());
    const places = await p.evaluate(() => globalThis.__sim.world.places.filter((q) => q.door).length), gates = await p.evaluate(() => globalThis.__sim.world.cityGates.filter((g) => g.exit).length);
    check('Solmere: the bar up from the arrival, its Smith walks to the Mint Forge (lit, "Walking to the Mint Forge · N s") and opens it at the door; a far service is refused, saying where, and not shown; walked off, the forge goes; a tap on the world ends a walk; Every place lists each place and gate (≥ 44 px rows, ≥ 11 px words) and walks to the Muster Yard, whose sheet opens Party Up; the companions as two 70 px chips (sigil, words, ≥ 11 px), a tap their sheet; no crossroads card; no page errors',
      home.bar.join() === 'shop,smith,tavern,inn,temple' && home.cross === 0 && home.n === 3 && home.chips.length === 2 && home.chips.every((c) => c.h === 70 && c.w >= 44 && c.sigil && /(FTR|ROG|MAG|CLR|SHM) \d+ /.test(c.words) && /◆ \w+/.test(c.words) && c.px >= 11) && chipSheet
        && !walking.open && walking.lit.join() === 'smith' && /^Walking to the Mint Forge · \d+ s$/.test(walking.chip) && forge.h2 === 'The Mint Forge' && forge.d <= 6 && forge.lit === 0 && secs <= 20
        && far.said.some((r) => /Palace Rooms is in the Palace quarter/.test(r)) && far.view !== 'rest' && far.h2 === 'The Mint Forge' && gone
        && before === 'hospice' && after.to === null && after.lit === 0
        && /Every place/.test(first) && /Signpost · the Basin/i.test(post.kind) && post.rows.length === places + gates && post.rows.every((r) => r.h >= 44 && r.px >= 11) && post.rows.some((r) => r.off)
        && yard.h2 === 'The Muster Yard' && yard.rows.includes('Party Up') && ysecs <= 12 && raid && errs.length === 0,
      JSON.stringify({ home, chipSheet, walking, forge, secs, far, gone, before, after, first, post: { kind: post.kind, n: post.rows.length, want: places + gates, low: post.rows.filter((r) => r.h < 44 || r.px < 11).map((r) => r.t) }, yard, ysecs, raid }) + (errs.length ? ' · ' + errs.join(' | ') : ''));
    await ctx.close();
    // the first-visit card (the plan's answer 1: the crowd is part stand-ins, said once), ringing the bar; not the second time
    const ctx2 = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }), q = await ctx2.newPage();
    await q.addInitScript(() => { try { sessionStorage.setItem('emberfall.firstopen', 'on'); } catch { /* */ } });
    await q.goto(`${base}/index.html?dev&slot=3&scene=city`); await q.evaluate(() => localStorage.clear());
    const seen = [];
    for (const pass of [1, 2]) {
      await q.goto(`${base}/index.html?dev&slot=3&scene=city`); await q.waitForFunction(() => !!globalThis.__ui, null, { timeout: 60000 * SLOW });
      const id = await q.waitForFunction(() => globalThis.__ui.firstSteps.card, null, { timeout: 8000 * SLOW }).then((h) => h.jsonValue()).catch(() => null);
      if (id) await q.waitForFunction(() => !!document.querySelector('#steps .ring:not(.none)'), null, { timeout: 5000 * SLOW, polling: 100 }).catch(() => null);
      await q.waitForTimeout(500);   // (the ring is laid once the card is up: firststeps.js place)
      const at = await q.evaluate(() => { const r = document.querySelector('#steps .ring:not(.none)')?.getBoundingClientRect(), bar = document.querySelector('#hubBar').getBoundingClientRect(); return { rung: !!r && r.top <= bar.top && r.bottom >= bar.bottom, text: document.querySelector('#steps .card p')?.textContent || '' }; });
      seen.push({ pass, id, ...at });
      if (id) { await q.locator('#steps .pri').tap(); await q.waitForTimeout(200); }
    }
    check('Solmere: its first-visit card on the first arrival, ringing the bar and saying the crowd is part stand-ins; not the second time',
      seen[0].id === 'city' && seen[0].rung && /stand-ins/.test(seen[0].text) && seen[1].id === null, JSON.stringify(seen));
    await ctx2.close(); await b.close();
  }
}
// 15d4. Other heroes in Solmere (docs/solmere-plan.md §7, step C5), on the manual clock with no world drawn (the overlay,
// the taps and the sheets are the renderer's and the UI's): with two companions, your own sigil chip over your head; the
// stand-ins drawn nearest first, at most OTHERS.cap and OTHERS.models of them as models, nameplates on the nearest
// (≤ 8, never overlapping, inside the frame); a tap on one opens its sheet (name, *stand-in*, class and level, its company,
// its worn gear by rarity word, Invite · Wave · Whisper ≥ 44 px), Whisper says the plan's line, Wave waves (and it waves
// back), Invite opens Party Up with that stand-in in a seat; a minute of the city's clock brings a stand-in's line to the
// chat dock's Here channel (its head, *stand-in*) and over its head; no page errors.
{
  const b = await launch(chromium, 'chromium');
  if (b) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }), p = await ctx.newPage();
    const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(`${base}/index.html?dev&manual&notitle&scene=city&world=off`); await p.waitForFunction(() => !!globalThis.__sim && !!globalThis.__frame && !!globalThis.__ui, null, { timeout: 60000 * SLOW });
    const run = (n) => p.evaluate((n) => { for (let i = 0; i < n; i++) globalThis.__frame(1000 / 30); }, n);
    for (let i = 0; i < 40; i++) { await p.waitForTimeout(100); await run(3); if (i > 10 && !(await p.evaluate(() => globalThis.__renderer.transiting))) break; }
    // two companions hired at the Lamphall's door; then the slot's clock where the crowd is busiest round the arrival, the
    // hero three tiles from the nearest stand-in standing still there
    const who = await p.evaluate(() => { const s = globalThis.__sim, P = s.world.places.find((q) => q.id === 'lamphall'), pl = s.state.player;
      if (!s.state.created) { s.commands.push({ type: 'createHero', cls: 'fighter', look: 'hero_barbarian', origin: 'thornwick_born', name: 'Isolde' }); s.tick(); }
      s.state.party[0].level = 22; pl.x = pl.px = P.door[0] + 0.5; pl.y = pl.py = P.door[1] + 0.5; s.state.counters.gold = 1e6;
      for (const i of [0, 1]) { s.commands.push({ type: 'hire', idx: i }); s.tick(); }
      s.state.t = 945; s.tick();
      const still = s.world.standins.filter((q) => !q.moving).sort((a, c) => Math.hypot(a.x - 206, a.y - 222) - Math.hypot(c.x - 206, c.y - 222))[0];
      pl.x = pl.px = still.x + 2; pl.y = pl.py = still.y + 2; pl.path = null; pl.dest = null;
      return { id: still.id, name: still.name }; });
    await run(30); await p.waitForTimeout(400); await run(6);
    const seen = await p.evaluate((id) => { const R = globalThis.__renderer, s = globalThis.__sim, q = s.world.standins.find((o) => o.id === id); const [x, y] = R.screenAt(q.x, q.y); return { o: R.others, at: [x, y - 26], under: R.standinAt(x, y - 26) }; }, who.id);
    if (seen.under) Object.assign(who, seen.under);   // (the one drawn under the finger there: a neighbour may stand in front)
    // a tap on that stand-in's figure: its sheet
    await p.touchscreen.tap(seen.at[0], seen.at[1]); await run(2); await p.waitForTimeout(400);
    const sheet = await p.evaluate(() => { const el = document.querySelector('#inspect.on'); if (!el) return null;
      return { h2: el.querySelector('h2')?.textContent || '', tag: el.querySelector('.tag')?.textContent || '', who: el.querySelector('.who')?.innerText || '', lines: [...el.querySelectorAll('.line')].map((l) => l.textContent),
        btns: [...el.querySelectorAll('.acts button')].map((b) => ({ k: b.dataset.k, h: Math.round(b.getBoundingClientRect().height), w: Math.round(b.getBoundingClientRect().width) })), x: el.querySelector('.close').getBoundingClientRect().height }; });
    await p.locator('#inspect .acts button[data-k="whisper"]').tap(); await p.waitForTimeout(100);
    const whisper = await p.evaluate(() => document.querySelector('#inspect .said')?.textContent || '');
    await p.locator('#inspect .acts button[data-k="wave"]').tap(); await run(3);
    const waved = await p.evaluate(() => globalThis.__renderer.others.waved);
    await run(40); const back = await p.evaluate((id) => !!globalThis.__sim.world.standins.find((q) => q.id === id), who.id);
    await p.locator('#inspect .acts button[data-k="invite"]').tap(); await p.waitForTimeout(300);
    const invited = await p.evaluate(() => ({ open: globalThis.__ui.partyUp.isOpen, seats: globalThis.__ui.partyUp.seats, text: document.querySelector('#raid')?.textContent || '', inspect: globalThis.__ui.inspect.isOpen }));
    await p.evaluate(() => globalThis.__ui.partyUp.close());
    // the plates and your chip, laid out: inside the frame, apart
    // a minute of the city's clock: a line in the Here channel and over its speaker's head
    const said = await p.evaluate(async () => { const s = globalThis.__sim, out = []; const off = s.bus.on('standinSays', (e) => out.push(e)); for (let i = 0; i < 1300 && !out.length; i++) s.tick(); if (typeof off === 'function') off();
      for (let i = 0; i < 3; i++) globalThis.__frame(33); await new Promise((r) => setTimeout(r, 300)); globalThis.__frame(33);
      const m = [...document.querySelectorAll('#chatDock .msg.here')].pop();
      return { n: out.length, id: out[0]?.id || '', line: m ? m.textContent : '', sti: m?.querySelector('.sti')?.textContent || '', bubble: globalThis.__renderer.others.said, tab: !!document.querySelector('#chatDock .tab[data-ch="here"]') }; });
    check('Solmere\'s other heroes: drawn nearest first within the cap (models ≤ 6); a tap on a stand-in opens its sheet (its name, "stand-in", class and level, company, worn gear by rarity word; Invite · Wave · Whisper and × ≥ 44 px); Whisper: "Stand-ins don\'t read their letters."; Wave waves; Invite opens Party Up with it in a seat; a line in the Here channel headed by name and level, marked stand-in, and over its head; no page errors',
      !!seen.under && seen.o.drawn > 0 && seen.o.drawn <= 20 && seen.o.models <= 6 && !!sheet && sheet.h2 === who.name && sheet.tag === 'stand-in' && /^(Fighter|Rogue|Mage|Cleric|Shaman) · level \d+$/.test(sheet.who)
        && sheet.lines.some((l) => /(Common|Fine|Rare|Heirloom)/.test(l)) && sheet.btns.map((q) => q.k).join() === 'invite,wave,whisper' && sheet.btns.every((q) => q.h >= 44 && q.w >= 44) && sheet.x >= 44
        && whisper === 'Stand-ins don\'t read their letters.' && waved && invited.open && invited.seats.includes(`standin:${who.id}`) && invited.text.includes(who.name) && !invited.inspect
        && said.n > 0 && said.tab && said.sti === 'stand-in' && /^\d\d:\d\d.+ \d+.*stand-in: .{8,}/.test(said.line) && said.bubble === said.id && errs.length === 0,
      JSON.stringify({ who, o: seen.o, sheet, whisper, waved, back, invited: { ...invited, text: invited.text.slice(0, 80) }, said }) + (errs.length ? ' · ' + errs.join(' | ') : ''));
    // the plates and the chip: with the crowd packed round the hero (a measure's case: every tick the same 20), at most 8
    // plates, each inside the frame and none on another; your own chip over your head
    const plates = await p.evaluate(() => { const s = globalThis.__sim, pl = s.state.player, R = s.standinHero ? null : null; void R;
      const L = s.world.standins.slice(0, 20).map((q, i) => ({ ...q, x: pl.x + Math.cos(i * 2.4) * (2 + i * 0.6), y: pl.y + Math.sin(i * 2.4) * (2 + i * 0.6), moving: false }));
      for (const q of L) { q.px = q.x; q.py = q.y; }
      const tick = s.tick; s.tick = () => { tick(); s.world.standins = L; }; s.world.standins = L;
      for (let i = 0; i < 4; i++) globalThis.__frame(33);
      const o = globalThis.__renderer.others; s.tick = tick; return o; });
    await run(4);
    const box = await p.evaluate(() => { const ov = [...document.querySelectorAll('canvas')].find((c) => c.style.zIndex === '2'); return { w: ov.width, h: ov.height }; });
    check('Solmere\'s other heroes, packed round you: 20 drawn, 6 as models (the nearest 4 with their shadows), the rest sprites, at most 8 nameplates',
      plates.drawn === 20 && plates.models === 6 && plates.full === 4 && plates.plates > 0 && plates.plates <= 8, JSON.stringify({ plates, box }));
    await ctx.close(); await b.close();
  }
}
// 15d5. Solmere on Luminati (C5, the C2 and C3 leftovers): the city's ground lands where the overlay and the taps expect it
// (≤ 2 px, as Thornwick's and the Vale's: the render3d section's probe), and a tap on the building of a place that isn't a
// service (the Exchange, out of reach) walks there and opens its sheet at the door; the minimap is the city's own map
{
  const b = await launch(chromium, 'chromium');
  if (b) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }), p = await ctx.newPage();
    const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(`${base}/index.html?scene=city&notitle&dev&manual&world=on`);
    await p.waitForFunction(() => typeof globalThis.__frame === 'function', null, { timeout: 60000 * SLOW });
    const built = async () => { for (let i = 0; i < 1600; i++) { if (await p.evaluate(() => { globalThis.__frame(16); const h = globalThis.__world3d; return !!h && h.state.loads >= 1 && h.world?.stats.level >= 1 && !globalThis.__renderer.transiting; })) return true; await p.waitForTimeout(150); } return false; };
    const probe = () => p.evaluate(() => { globalThis.__frame(16); const s = globalThis.__sim, q = s.state.player, h = globalThis.__world3d;
      return Math.max(...[[0, 0], [10, 0], [0, 10], [-12, -6], [8, -14]].map(([a, c]) => { const r = h.probe(q.x + a, q.y + c); return r ? Math.hypot(r.emberlit[0] - r.luminati[0], r.emberlit[1] - r.luminati[1]) : 99; })); });
    const ok = await built(), arrival = ok ? await probe() : 99;
    // out on the Via by the Mint, fifteen tiles east of the Exchange's door (out of reach): the alignment there too, and a tap on its building
    await p.evaluate(() => { const s = globalThis.__sim, pl = s.state.player; pl.x = pl.px = 290.5; pl.y = pl.py = 197.5; pl.path = null; for (let i = 0; i < 90; i++) globalThis.__frame(33); });
    const via = await probe();
    const at = await p.evaluate(async () => { const { convertWorld, GROUND_Y } = await import('/src/render3d/convert.js'); const r = convertWorld(globalThis.__sim.world, { region: 'solmere' }), q = r.places.find((o) => o.id === 'exchange');
      const W = globalThis.__world3d.world, xy = W.project(q.x, GROUND_Y + q.h * 0.3, q.z); return { xy, under: xy ? globalThis.__renderer.placeAt(xy[0], xy[1]) : null }; });
    if (at.xy) await p.touchscreen.tap(at.xy[0], at.xy[1]);
    let secs = 0; for (; secs < 30 && !(await p.evaluate(() => document.querySelector('#citySheet').classList.contains('on'))); secs++) await p.evaluate(() => { for (let i = 0; i < 30; i++) globalThis.__frame(33); });
    const sheet = await p.evaluate(() => document.querySelector('#citySheet.on h2')?.textContent || '');
    const mm = await p.evaluate(() => globalThis.__renderer.minimapRect);
    check('Solmere on Luminati: the ground lands where the overlay and taps expect it (≤ 2 px, at the arrival and on the Via); a tap on the Exchange\'s building from out of reach walks there and opens its sheet; the minimap up off the Basin; no page errors',
      ok && arrival <= 2 && via <= 2 && at.under === 'exchange' && sheet === 'The Exchange' && secs <= 12 && !!mm && errs.length === 0,
      JSON.stringify({ ok, arrival: +arrival.toFixed(2), via: +via.toFixed(2), at, sheet, secs, mm }) + (errs.length ? ' · ' + errs.join(' | ') : ''));
    // (the owner, 2026-12-06: the map in Solmere showed the last land) a tap on the minimap opens the city's own map, on
    // you: every service a lit pin, the gates, and a tap on the Mint Forge's pin offers the walk there
    await p.evaluate(() => { document.querySelector('#citySheet .close')?.click(); for (let i = 0; i < 10; i++) globalThis.__frame(33); });
    await p.waitForSelector('#mapBtn.on', { state: 'visible', timeout: 10000 * SLOW }).catch(() => null);
    // (its picture held back: the map opens on you before it comes, and doesn't move under a finger when it does.
    // Polled by the clock: CI's page, its GPU behind after the walk, gave no animation frame in a minute)
    let come = () => {}; const held = new Promise((r) => { come = () => r(0); }); await p.route('**/land-solmere.jpg', async (r) => { await held; await r.continue(); });
    await p.evaluate(() => document.querySelector('#mapBtn').click());
    const early = await p.waitForFunction(() => { const v = document.querySelector('#worldmap .view'); return document.querySelector('#worldmap .pin[data-key="place:mint_forge"]') && v ? [v.scrollLeft, v.scrollTop] : null; }, null, { timeout: 20000 * SLOW, polling: 100 }).then((h) => h.jsonValue()).catch(() => null);
    come();
    await p.waitForFunction(() => { const i = document.querySelector('#worldmap .map img'); return i && i.complete && i.naturalWidth > 0 && document.querySelector('#worldmap .pin[data-key="place:mint_forge"]'); }, null, { timeout: 20000 * SLOW, polling: 100 }).catch(() => null);
    await p.waitForTimeout(400);
    const cm = await p.evaluate(() => {
      const pin = document.querySelector('#worldmap .pin[data-key="place:mint_forge"]'), v = document.querySelector('#worldmap .view'), me = document.querySelector('#worldmap .here'), vb = v.getBoundingClientRect();
      const mb = me ? me.getBoundingClientRect() : null;
      return { title: document.querySelector('#worldmap h2').textContent, tab: document.querySelector('#worldmap .tabs button.on')?.textContent, img: (document.querySelector('#worldmap .map img')?.src || '').split('/').pop(),
        lit: document.querySelectorAll('#worldmap .pin.lit').length, gates: document.querySelectorAll('#worldmap .pin[data-key^="gate:"]').length, at: [v.scrollLeft, v.scrollTop],
        meInView: !!mb && mb.top >= vb.top && mb.bottom <= vb.bottom && mb.left >= vb.left && mb.right <= vb.right, pin: !!pin }; });
    await p.evaluate(() => { const n = document.querySelector('#worldmap .pin[data-key="place:mint_forge"]'); n.scrollIntoView({ block: 'center', inline: 'center' }); });
    const pr = await p.evaluate(() => { const r = document.querySelector('#worldmap .pin[data-key="place:mint_forge"]').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
    await p.touchscreen.tap(pr[0], pr[1]); await p.waitForTimeout(400);
    const cc = await p.evaluate(() => ({ h: document.querySelector('#worldmap .card.on h3')?.textContent || '', go: !!document.querySelector('#worldmap .card.on .go:not(:disabled)') }));
    check('Solmere\'s map: a tap on the minimap opens the city\'s own (its tab Solmere, land-solmere.jpg, "you are here" in view, the five services lit, the gates); a tap on the Mint Forge\'s pin offers Walk there; no page errors',
      cm.title === 'Solmere' && cm.tab === 'Solmere' && cm.img === 'land-solmere.jpg' && cm.lit === 5 && cm.gates >= 4 && cm.meInView && !!early && early[1] > 0 && early.every((v, i) => Math.abs(v - cm.at[i]) <= 1) && cc.h === 'The Mint Forge' && cc.go && errs.length === 0,
      JSON.stringify({ ...cm, early, card: cc }) + (errs.length ? ' · ' + errs.join(' | ') : ''));
    await ctx.close(); await b.close();
  }
}
// 15e. Raising the slain (the owner, 2026-10-04: "Resurrection should have some sort of animated flash and a message that the
// companion was raised"). Through the temple's own menu: a companion slain in town, the Temple's Raise the slain, its button.
// They're raised; the toast names them on one line, over the open sheet, inside the screen; the banner says it; no errors.
{
  const b = await launch(chromium, 'chromium');
  if (b) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }), p = await ctx.newPage();
    const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(`${base}/index.html?dev&manual&notitle&scene=town`); await p.waitForFunction(() => !!globalThis.__sim && !!globalThis.__frame, null, { timeout: 60000 });
    const run = (n) => p.evaluate((n) => { for (let i = 0; i < n; i++) globalThis.__frame(1000 / 30); }, n);
    await p.waitForTimeout(800);
    const name = await p.evaluate(() => { const s = globalThis.__sim; s.state.counters.gold = 5000; s.commands.push({ type: 'hire', idx: 0 }); for (let i = 0; i < 4; i++) globalThis.__frame(50);   // (a tick or two: the hire is a command)
      const m = s.state.party[1]; if (!m) return null; m.fallen = true; m.hp = 0; return m.name; });
    await run(20);
    await p.locator('[data-k="temple"]').tap(); await run(3);
    await p.locator('[data-go^="raise"]').tap(); await run(3);
    await p.locator('[data-raise]').first().tap(); await run(6);
    const r = await p.evaluate(() => { const s = globalThis.__sim, box = document.getElementById('hudToast'), t = box.firstElementChild || box, q = t.getBoundingClientRect(), cs = getComputedStyle(t);   // (the newest line of the stack)
      return { fallen: s.state.party[1].fallen, text: t.textContent, on: box.classList.contains('on'), left: q.left, right: q.right, h: t.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom), line: parseFloat(cs.lineHeight) || 18, z: +getComputedStyle(box).zIndex, sheetZ: +getComputedStyle(document.getElementById('hubSheet') || document.body).zIndex || 0 }; });
    check('raise: the temple raises a slain companion; the toast names them on one line, over the open sheet, on screen; no page errors',
      !!name && r.fallen === false && r.on && r.text.includes(name) && /^Raised/.test(r.text) && r.left >= 0 && r.right <= 390 && r.h < r.line * 1.6 && r.z > r.sheetZ && errs.length === 0,
      JSON.stringify(r) + (errs.length ? ' · ' + errs.join(' | ') : ''));
    // a quest's notice waits for its ✕ (the owner, 2026-11-10: "the pop up disappears to fast… let me 'X' close them"); a count still goes by itself
    await p.evaluate(() => { const s = globalThis.__sim; s.bus.emit('questChanged', { id: 'vale_bramble', state: 1, step: 0, progress: [0] }); });
    await p.waitForTimeout(3500);
    const kept = await p.evaluate(() => [...document.querySelectorAll('#hudToast .t.keep span')].map((q) => q.textContent));
    await p.locator('#hudToast .t.keep button').first().tap(); await p.waitForTimeout(200);
    const after = await p.evaluate(() => document.querySelectorAll('#hudToast .t.keep').length);
    check('notices: "Quest accepted" waits past its old 2.2 s, and its ✕ closes it', kept.some((t) => /^Quest accepted/.test(t)) && after === 0, JSON.stringify({ kept, after }));
    await ctx.close(); await b.close();
  }
}
// 15f. The pink stand-in (fens critic pass 1): the renderer was made before the save was restored, so its `ready` (what the
// loading screen waits for) held only the default knight's atlas. A created hero (a cleric) showed the old paper doll,
// pink, until theirs came in. Now `ready`, read after the restore, waits for every member's own look.
{
  const b = await launch(chromium, 'chromium');
  if (b) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }), p = await ctx.newPage();
    const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    // (the renderer reads an atlas's JSON only: step 4. Timed on the page's own clock, its resource timings: the test's
    // 'response' events reach Node late, and once had the cleric's arrive 1 ms "after" ready)
    await p.addInitScript(() => performance.setResourceTimingBufferSize(5000));   // (the browser keeps 250 by default; the game loads more)
    await p.goto(`${base}/index.html?dev&manual&notitle&scene=town`); await p.waitForFunction(() => !!globalThis.__sim && !!globalThis.__renderer, null, { timeout: 60000 });
    const r = await p.evaluate(async () => {
      const H = globalThis.__sim.state.party[0]; H.actor = 'hero_cleric'; H.cls = 'cleric'; await globalThis.__renderer.ready;
      const t = performance.now(), e = performance.getEntriesByType('resource').find((x) => /assets\/actors\/hero_cleric\.json/.test(x.name));
      return { loaded: !!e, early: e ? Math.round(t - e.responseEnd) : null };
    });
    check('ready: the loading screen waits for the hero\'s own look (a cleric), not only the knight; no page errors',
      r.loaded && r.early >= 0 && errs.length === 0, JSON.stringify(r) + (errs.length ? ' · ' + errs.join(' | ') : ''));
    await ctx.close(); await b.close();
  }
}
// 16. The forge and the shop (GDD §8): an upgrade from the Smith's Upgrade window (v1.115: the piece, then a piece from the bag
// given up into the anvil's slot, picked with its odds; then the forge's animation and its verdict, Done) takes the gold, the cinders and the piece, and
// shows the next step; a level-1 piece too small to gain says so; the shop buys and sells.
{
  const b = await launch(chromium, 'chromium');
  if (b) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }), p = await ctx.newPage();
    const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(`${base}/index.html?dev&manual&notitle&scene=town`); await p.waitForFunction(() => !!globalThis.__sim && !!globalThis.__frame, null, { timeout: 60000 });
    const run = (n) => p.evaluate((n) => { for (let i = 0; i < n; i++) globalThis.__frame(1000 / 30); }, n);
    await p.waitForTimeout(800); await run(5);
    await p.evaluate(async () => {
      const s = globalThis.__sim, { makeItem } = await import('/src/sim/items.js');
      s.state.party[0].level = 6; Object.assign(s.state.counters, { gold: 5000, embers: 10, wood: 0, stone: 0 });
      s.state.bag.push(makeItem('kite', 6, 'common', { uid: 'k6' }), makeItem('kite', 6, 'common', { uid: 'k7' }));
      s.bus.emit('countersChanged', { ...s.state.counters });
    });
    await run(5); await p.waitForTimeout(600);
    await p.locator('button', { hasText: 'Smith' }).first().tap(); await run(2);
    await p.locator('#hubSheet [data-go="smith:upgrade"]').tap(); await run(2);
    const small = await p.locator('#hubSheet [data-upgrade]', { hasText: 'Round Shield' }).first().innerText().catch(() => '');   // (v1.115: the Upgrade window's tiles)
    await p.locator('#hubSheet [data-upgrade="k6"]').tap(); await run(2);
    const pick = { offers: await p.locator('#hubSheet [data-offer]').count(), off: await p.locator('#hubSheet [data-upgo]').isDisabled() };
    await p.locator('#hubSheet [data-offer="k7"]').tap(); await run(2);
    const odds = await p.locator('#hubSheet .oleg').innerText().catch(() => '');
    await p.locator('#hubSheet [data-upgo]').tap(); await run(3);
    await p.waitForSelector('#forgeFx.on'); await p.waitForSelector('#forgeFx .done.on', { timeout: 20000 });
    const verdict = await p.locator('#forgeFx .verdict').innerText();
    await p.locator('#forgeFx .done').tap(); await run(2);
    const up = await p.evaluate(() => { const s = globalThis.__sim, it = s.state.bag.find((q) => q.uid === 'k6'); return { up: it.up || 0, gold: s.state.counters.gold, cinders: s.state.counters.embers, k7: s.state.bag.some((q) => q.uid === 'k7') }; });
    const next = await p.locator('#hubSheet [data-upgo]').innerText().catch(() => '');   // (the anvil's button: the piece still on it)
    await p.locator('#hubSheet .close').tap(); await run(2);
    await p.locator('button', { hasText: 'Shop' }).first().tap(); await run(2);
    await p.locator('#hubSheet [data-go="shop:buy"]').tap(); await run(2);
    const buys = await p.locator('#hubSheet [data-buy]').allInnerTexts();
    const buyTiles = await p.evaluate((() => { const rows = [...document.querySelectorAll('#hubSheet .merc')]; return { rows: rows.length, tiles: rows.filter((r) => { const i = r.querySelector('.gtile img'); return i && /assets\/items\/.+\.png$/.test(i.getAttribute('src')); }).length }; }));   // (each row the piece's icon, as in the bag: the owner, 2026-11-12)
    await p.locator('#hubSheet [data-buy]').first().tap(); await run(3);
    await p.locator('#hubSheet [data-ptab="sell"]').tap(); await run(2);
    const sellTiles = await p.evaluate((() => { const rows = [...document.querySelectorAll('#hubSheet .merc')]; return { rows: rows.length, tiles: rows.filter((r) => { const i = r.querySelector('.gtile img'); return i && /assets\/items\/.+\.png$/.test(i.getAttribute('src')); }).length }; }));
    await p.locator('#hubSheet [data-sell="k6"]').tap(); await run(3);
    const shop = await p.evaluate(() => { const s = globalThis.__sim; return { bag: s.state.bag.map((q) => q.uid), buyback: s.state.buyback.map((q) => q.uid), gold: s.state.counters.gold }; });
    const back = await p.locator('#hubSheet [data-buyback="k6"]').innerText().catch(() => '');
    // like items stacked (the owner, 2026-11-08): three plain kite shields share one row, ×3, and "Sell all" sells the three
    await p.evaluate(async () => { const s = globalThis.__sim, { makeItem } = await import('/src/sim/items.js'); for (const u of ['s1', 's2', 's3']) s.state.bag.push(makeItem('kite', 4, 'common', { uid: u })); s.bus.emit('gearChanged', {}); });
    await run(2);
    const stackRow = await p.locator('#hubSheet .merc', { hasText: '×3' }).innerText().catch(() => '');
    const rowsBefore = await p.locator('#hubSheet [data-sell]').count();
    await p.locator('#hubSheet [data-sellall="s1,s2,s3"]').tap(); await run(4);
    const stacked = await p.evaluate(() => ({ left: globalThis.__sim.state.bag.filter((q) => /^s\d$/.test(q.uid)).length, sold: globalThis.__sim.state.buyback.filter((q) => /^s\d$/.test(q.uid)).length }));
    check('shop: like items stack in the Sell list (one row, ×3, Sell one and Sell all); Sell all sells every piece of the stack',
      /×3/.test(stackRow) && /Sell all 3/.test(stackRow) && rowsBefore === shop.bag.length + 1 && stacked.left === 0 && stacked.sold === 3, JSON.stringify({ stackRow: stackRow.replace(/\n/g, ' · '), rowsBefore, stacked }));
    check('shop: every row of Buy and Sell shows the piece\'s own icon in its rarity\'s frame, as the bag does', buyTiles.rows >= 5 && buyTiles.tiles === buyTiles.rows && sellTiles.rows >= 1 && sellTiles.tiles === sellTiles.rows, JSON.stringify({ buyTiles, sellTiles }));
    check('forge and shop: an upgrade asks for a piece from the bag first (its odds shown), then takes 180 gold, ✦ 2 and the piece, plays the forge and says how it went (v1.114), and offers the next; a small piece says when its gain shows ("shows at +3" since the 20 % step, v1.76; No gain where it never does); buy from the day\'s four, sell the piece, and it waits to be bought back',
      pick.offers === 1 && pick.off && /Takes \d+ %/.test(odds) && /Can.t break/.test(odds) && (up.up === 1 ? /It takes: \+1/.test(verdict) : /didn.t take/.test(verdict)) && !up.k7
      && up.gold === 5000 - 180 && up.cinders === 8 && new RegExp(`Upgrade to \\+${up.up + 1}`).test(next) && (/shows at \+\d/.test(small) || /No gain/.test(small))
      && buys.length === 4 && buys.every((t) => /^Buy · \d+/.test(t)) && shop.bag.length === 1 && !shop.bag.includes('k6') && shop.buyback[0] === 'k6' && /\d/.test(back) && errs.length === 0,
      JSON.stringify({ pick, odds, verdict, up, next, small: small.slice(-40), buys: buys.slice(0, 1), shop, back }) + (errs.length ? ' · ' + errs.join(' | ') : ''));
    await ctx.close(); await b.close();
  }
}
// 17. A phone on its side (the owner, 2026-10-03): the party cards stack in a column on the left, you on top, under
// the HUD row; the town's service bar and the tracker sit right of it, nothing of theirs under a card, and the camera
// keeps the hero in the open part of the screen. Upright, the cards are a row along the bottom as before.
{
  const b = await launch(chromium, 'chromium');
  if (b) {
    const out = {};
    for (const [W, H, scene] of [[844, 390, 'town'], [390, 844, 'town'], [844, 390, 'overland']]) {
      const ctx = await b.newContext({ viewport: { width: W, height: H }, isMobile: true, hasTouch: true }), p = await ctx.newPage();
      const errs = []; p.on('pageerror', (e) => errs.push(e.message));
      await p.goto(`${base}/index.html?dev&manual&notitle&scene=${scene}`); await p.waitForFunction(() => !!globalThis.__sim && !!globalThis.__frame, null, { timeout: 60000 });
      const run = (n) => p.evaluate((n) => { for (let i = 0; i < n; i++) globalThis.__frame(1000 / 30); }, n);
      await p.evaluate(() => globalThis.__sim.quests.begin('vale_long_way_round'));
      await p.waitForTimeout(1300); await run(60);
      out[`${W}x${H}${scene}`] = await p.evaluate(() => {
        const R = (id) => { const e = document.getElementById(id); if (!e) return null; const q = e.getBoundingClientRect(); return { l: q.left, r: q.right, t: q.top, b: q.bottom }; };
        const cards = [...document.querySelectorAll('#party .card')].map((e) => { const q = e.getBoundingClientRect(); return { main: e.classList.contains('main'), l: q.left, r: q.right, t: q.top, b: q.bottom }; })
          .sort((a, b) => a.t - b.t || a.l - b.l);   // as laid out (CSS order moves you up the column)
        // the tile under the middle of the open part of the screen, against where the hero stands
        const pl = globalThis.__sim.state.player, lx = Math.max(0, ...cards.map((c) => (cards[0].l === c.l && cards.length > 1 && cards[1].l === c.l ? c.r : 0)));
        const t = globalThis.__renderer.screenToTile((lx + innerWidth) / 2, innerHeight / 2, 0);
        return { cards, hud: R('hud'), bar: R('hubBar'), track: R('questTrack'), side: getComputedStyle(document.documentElement).getPropertyValue('--party-side').trim(), off: Math.hypot(t.tx + 0.5 - pl.x, t.ty + 0.5 - pl.y), vw: innerWidth, vh: innerHeight };
      });
      out[`${W}x${H}${scene}`].errs = errs;
      await ctx.close();
    }
    // a notch on the right, as iOS reports it sideways (47 px) once ui/safearea.js has read the rotation: the
    // cards hug the left edge, and the minimap, compass, Journal and Step-out keep clear of the notch
    {
      const ctx = await b.newContext({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true }), p = await ctx.newPage();
      await p.goto(`${base}/index.html?dev&manual&notitle&scene=dungeon`); await p.waitForFunction(() => !!globalThis.__sim && !!globalThis.__frame, null, { timeout: 60000 });
      await p.evaluate(() => { const r = document.documentElement; r.style.setProperty('--safe-l', '0px'); r.style.setProperty('--safe-r', '47px'); });
      await p.waitForTimeout(1300); await p.evaluate(() => { for (let i = 0; i < 30; i++) globalThis.__frame(1000 / 30); });
      out.notch = await p.evaluate(() => { const R = (s) => document.querySelector(s).getBoundingClientRect(); return { card: R('#party .card').left, compass: R('#compassBtn').right, journal: R('#journalBtn').right, vw: innerWidth }; });
      await ctx.close();
    }
    const L = out['844x390town'], P = out['390x844town'], V = out['844x390overland'], N = out.notch, col = L.cards, probs = [];
    if (!(N.card <= 20 && N.compass <= N.vw - 47 && N.journal <= N.vw - 47)) probs.push(`with a notch on the right: ${JSON.stringify(N)}`);
    const lx = Math.max(...col.map((c) => c.r));
    if (!(col.length === 3 && col.every((c) => c.l === col[0].l) && col[0].main && col.every((c, i) => !i || c.t >= col[i - 1].b))) probs.push('landscape: not a column with you on top');
    if (lx > 230 || col[0].t < L.hud.b - 0.5 || Math.max(...col.map((c) => c.b)) > L.vh) probs.push(`landscape: column ${JSON.stringify(col.map((c) => [c.l, c.t, c.r, c.b].map(Math.round)))}`);
    if (L.bar && L.bar.l < lx - 0.5) probs.push('the service bar runs under the cards');
    if (L.track && L.track.l < lx) probs.push('the tracker sits under the cards');
    if (!(V.off < 3)) probs.push(`on the Vale the hero is ${V.off.toFixed(1)} tiles off the open screen's middle`);   // (the square frames itself)
    if (!(P.cards.length === 3 && P.cards.every((c) => Math.abs(c.t - P.cards[0].t) < 1) && P.side === '0px')) probs.push('upright: not a row along the bottom');
    if (L.errs.length || P.errs.length || V.errs.length) probs.push([...L.errs, ...P.errs, ...V.errs].join(' | '));
    check('landscape: the party cards stack on the left, you on top; the service bar, tracker and hero stay right of them; a notch on the right moves the right-hand buttons off it and the cards to the edge; upright is a row as before', probs.length === 0, probs.length ? probs.join(' · ') : `column to ${Math.round(lx)} px, --party-side ${L.side}, hero ${V.off.toFixed(1)} tiles from the open middle`);
    await b.close();
  }
}
// 18. Sound (docs/sound-plan.md; the owner, 2026-10-03: "sound should start moderate, with a game menu of settings…",
// then "instead of on or off for each effect add a volume slider. Include a slider option for any background music" and
// "default foot steps should be 25% of current volume"): the first tap starts it at the moderate default; the menu's
// Sound panel has the volume and a slider each for music, ambience, attacks and spells, footsteps (at 25) and foes (each
// row a thumb's height); turning the ambience down to 0 takes at once and survives a reload; nothing errors
{
  const b = await launch(chromium, 'chromium');
  if (b) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }), p = await ctx.newPage();
    const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(`${base}/index.html?dev&notitle&scene=dungeon&site=wickham_keep`); await p.waitForFunction(() => !!globalThis.__sim && !!globalThis.__audio, null, { timeout: 60000 });
    await p.mouse.click(200, 300);
    const started = await p.waitForFunction(() => globalThis.__audio.running && globalThis.__audio.ready, null, { timeout: 15000 }).then(() => true, () => false);
    await p.click('#menuBtn'); await p.click('#title button:has-text("Settings")'); await p.click('#title .tabs button:has-text("Sound")');
    const panel = await p.evaluate(() => ({ sliders: Object.fromEntries([...document.querySelectorAll('#title .snd input[type=range]')].map((i) => [i.getAttribute('aria-label'), +i.value])),
      boxes: document.querySelectorAll('#title .snd input[type=checkbox]').length,
      rowH: Math.min(...[...document.querySelectorAll('#title .snd label')].map((l) => l.getBoundingClientRect().height)),
      fits: [...document.querySelectorAll('#title .snd label, #title button')].every((el) => { const r = el.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }) }));
    await p.evaluate(() => { const i = document.querySelector('#title .snd input[aria-label="Ambient sound"]'); i.value = '0'; i.dispatchEvent(new Event('input', { bubbles: true })); });
    const after = await p.evaluate(() => ({ ...globalThis.__audio.settings, shown: document.querySelector('#title .snd input[aria-label="Ambient sound"]').closest('label').textContent }));
    await p.reload(); await p.waitForFunction(() => !!globalThis.__audio, null, { timeout: 60000 });
    const kept = await p.evaluate(() => globalThis.__audio.settings);
    const S = panel.sliders;
    check('sound: the first tap starts it, moderate; Sound in the menu has a slider each (music, ambient, attacks, footsteps at 25, foes), each row ≥ 44 px, all on screen; the ambience down to 0 takes at once and stays after a reload; no page errors',
      started && panel.boxes === 0 && S.Volume === 60 && S.Music === 100 && S['Ambient sound'] === 100 && S['Attacks and spells'] === 100 && S.Footsteps === 25 && S['Foes arriving and falling'] === 100
        && panel.rowH >= 44 && panel.fits && after.ambient === 0 && /off/.test(after.shown) && kept.ambient === 0 && kept.combat === 1 && kept.steps === 0.25 && kept.music === 1 && errs.length === 0,
      JSON.stringify({ started, panel, after, kept, errs }));
    await ctx.close(); await b.close();
  }
}
// 19. Zoom (the owner, 2026-10-03 "too zoomed in" on desktop; again 2026-10-04 on a 1× screen): CSS px per native px is
// the phone's upright fit (390 / 400) on a phone either way up, and a quarter more with a mouse whatever the window or
// the screen's pixel ratio. A floor on device px per native px (1.5) had overridden the desktop cap on 1× screens.
{
  const b = await launch(chromium, 'chromium');
  if (b) {
    const cases = [
      ['desktop 568x800 @1x', { viewport: { width: 568, height: 800 }, deviceScaleFactor: 1 }, 1.22],
      ['desktop 568x800 @2x', { viewport: { width: 568, height: 800 }, deviceScaleFactor: 2 }, 1.22],
      ['desktop 1440x900 @1x', { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 }, 1.22],
      ['phone 390x844 @3x', { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true }, 0.975],
      ['phone sideways 844x390 @3x', { viewport: { width: 844, height: 390 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true }, 0.975],
    ];
    const got = {};
    for (const [name, opts] of cases) {
      const ctx = await b.newContext(opts), p = await ctx.newPage();
      await p.goto(`${base}/index.html?dev&manual&notitle&scene=town`); await p.waitForFunction(() => !!globalThis.__renderer, null, { timeout: 60000 });
      got[name] = await p.evaluate(() => Math.round((globalThis.__renderer.view.S / Math.min(3, devicePixelRatio)) * 1000) / 1000);
      await ctx.close();
    }
    check('zoom: things are the phone\'s size on a phone either way up, a quarter larger with a mouse, at 1× and 2× alike',
      cases.every(([name, , want]) => Math.abs(got[name] - want) < 0.01), JSON.stringify(got));
    await b.close();
  }
}
// 20. Offline progress (GDD §12 v1.32; the owner, 2026-10-04): a slot saved a while ago picks the time up as play starts:
// "While you were away…" plays it through, then says what happened; the save is written at once, so a reload doesn't play it
// again. In a fight, Stop here ends it early and says so; the bus is loud again after, and the game ticks on.
{
  const b = await launch(chromium, 'chromium');
  if (b) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }); let p = await ctx.newPage();
    const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(`${base}/index.html?slot=3&dev&notitle`); await p.waitForFunction(() => !!globalThis.__sim && !!globalThis.__away, null, { timeout: 60000 });
    await p.evaluate(() => { const s = globalThis.__sim; s.commands.push({ type: 'createHero', cls: 'fighter', look: 'hero_knight', origin: 'thornwick_born', name: 'Away' }); for (let i = 0; i < 3; i++) s.tick(); window.dispatchEvent(new Event('pagehide')); });
    // (the save on creation is async (IndexedDB): wait until slot 3 is written before closing, rather than a fixed 400 ms,
    // which CI run 247 outran: the next page then found no save to backdate)
    await p.waitForFunction(async () => !!(await (await import('./src/persist/idb.js')).get('slot3')), null, { timeout: 30000, polling: 200 });
    await p.waitForTimeout(400); await p.close();                      // (closing fires the autosave: its savedAt is now)
    // saved half an hour ago: set from a page of the same origin that isn't the game, so no autosave writes over it
    const q = await ctx.newPage(); await q.goto(`${base}/content/sites/barrows.json`);
    await q.evaluate(async () => { const idb = await import('/src/persist/idb.js'), v = await idb.get('slot3'), ago = Date.now() - 1800 * 1000; v.savedAt = ago; await idb.set('slot3', v);
      const k = 'emberfall.backup.slot3', bk = JSON.parse(localStorage.getItem(k) || 'null'); if (bk) { bk.savedAt = ago; localStorage.setItem(k, JSON.stringify(bk)); } });   // (and its backup)
    await q.close(); p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(`${base}/index.html?slot=3&dev&notitle`);
    await p.waitForFunction(() => !!globalThis.__sim && !!globalThis.__away, null, { timeout: 60000 });
    const ran = await p.waitForSelector('#away .go', { timeout: 300000 }).then(() => true, () => false);
    const said = ran ? await p.locator('#away').innerText() : '', t1 = await p.evaluate(() => globalThis.__sim.state.t);
    if (ran) await p.locator('#away .go').tap();
    await p.waitForTimeout(600);
    const savedAt = await p.evaluate(async () => (await (await import('./src/persist/idb.js')).get('slot3')).savedAt);
    await p.evaluate(() => (window.__old = 1)); await p.reload();
    await p.waitForFunction(() => !!globalThis.__sim && !window.__old, null, { timeout: 60000 }); await p.waitForTimeout(1500);
    const again = await p.evaluate(() => document.getElementById('awayWrap').classList.contains('on'));
    check('away: a slot saved half an hour ago plays the time through as it loads, says so, saves at once, and a reload doesn\'t play it again',
      ran && /You were away 30 min/.test(said) && /In town/.test(said) && t1 >= 1790 && Date.now() - savedAt < 60000 && !again, JSON.stringify({ ran, t1, savedAge: Date.now() - savedAt, again, said: said.replace(/\n/g, ' · ') }));
    await p.evaluate(async () => { const { deleteSlot } = await import('./src/persist/save.js'); await deleteSlot(3); });
    // a fight, stopped early
    await p.goto(`${base}/index.html?dev&notitle&scene=dungeon&site=barrows`); await p.waitForFunction(() => !!globalThis.__away && !!globalThis.__renderer, null, { timeout: 60000 });
    await p.evaluate(async () => {
      const s = globalThis.__sim, P = await import('./src/sim/party.js'); s.state.created = true;
      s.state.party = [s.state.party[0], P.makeMember('c1', 'Osk', 'rogue', 6), P.makeMember('c2', 'Manic', 'cleric', 6)];
      for (const m of s.state.party) { m.level = 6; m.hp = P.statsFor(m).maxHp; m.mp = P.statsFor(m).maxMp; }
      const L = s.world.level, r = L.rooms.find((q) => q !== L.entrance && q !== L.descentRoom), pl = s.state.player; pl.x = pl.px = r.cx + 0.5; pl.y = pl.py = r.cy + 0.5;
      globalThis.__t0 = s.state.t; globalThis.__away.run(4 * 3600);
    });
    await p.waitForTimeout(2500); await p.locator('#away .stop').tap();
    await p.waitForSelector('#away .go', { timeout: 60000 });
    const f = await p.evaluate(() => ({ text: document.getElementById('away').innerText, played: globalThis.__sim.state.t - globalThis.__t0, quiet: globalThis.__sim.bus.quiet, away: globalThis.__sim.state.away }));
    await p.locator('#away .go').tap(); await p.waitForTimeout(1500);
    const ticking = await p.evaluate(() => globalThis.__sim.state.t - globalThis.__t0) > f.played;
    check('away: in a fight, waves are held and paid on the way; Stop here ends it early and says so; the bus is loud again and the game ticks on; no page errors',
      /Held \d+ waves/.test(f.text) && /You stopped it after/.test(f.text) && f.played > 60 && f.played < 4 * 3600 - 60 && !f.quiet && f.away === null && ticking && errs.length === 0,
      JSON.stringify({ played: Math.round(f.played), quiet: f.quiet, ticking, errs, text: f.text.replace(/\n/g, ' · ').slice(0, 300) }));
    await ctx.close(); await b.close();
  }
}
// 21. The Mere Tower from ☰ (v1.112; the owner, 2026-11-15: "put the Mere Tower entrance just on the main menu - like
// party up and arena. Move it off of the actual map"): no sign or way in on the Fens' map; once the Fens are open, ☰
// shows The Mere Tower (greyed under level 12); at 12 a tap takes the company out to it from the Vale, and the stair
// down brings it back to where it stood.
{
  const b = await launch(chromium, 'chromium');
  if (b) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }), p = await ctx.newPage();
    const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(`${base}/index.html?dev&manual&notitle&scene=overland&region=vale&world=off`);
    await p.waitForFunction(() => !!globalThis.__sim && !!globalThis.__frame, null, { timeout: 60000 });
    const from = await p.evaluate(() => { const s = globalThis.__sim; s.state.created = true; const L = 'ch1_ember_in_the_fist'; s.state.quests[L] = { ...(s.state.quests[L] || {}), st: 3 }; s.state.party[0].level = 11;
      for (let k = 0; k < 10; k++) globalThis.__frame(1000 / 60); const P = s.state.player; return { x: P.x, y: P.y }; });
    const onMap = await p.evaluate(async () => { const { createOutdoor } = await import('./src/sim/outdoor.js'); const o = createOutdoor(20260807, 'overland', 'fens'); return o.exits.some((e) => e.site === 'mere_tower') || o.labels.some((l) => l.site === 'mere_tower'); });
    await p.tap('#menuBtn'); await p.waitForSelector('#titleWrap.on');
    const under = await p.locator('#title button', { hasText: 'The Mere Tower' }).isDisabled();
    await p.evaluate(() => { globalThis.__ui.title.close(); globalThis.__sim.state.party[0].level = 12; });
    await p.tap('#menuBtn'); await p.waitForSelector('#titleWrap.on');
    await p.locator('#title button', { hasText: 'The Mere Tower' }).tap();
    const there = await p.evaluate(() => { for (let k = 0; k < 10; k++) globalThis.__frame(1000 / 60); const w = globalThis.__sim.world; return { kind: w.kind, site: w.site }; });
    const back = await p.evaluate(() => { const s = globalThis.__sim, P = s.state.player; P.x = P.px = s.world.exitAt.x; P.y = P.py = s.world.exitAt.y; for (let k = 0; k < 10; k++) globalThis.__frame(1000 / 60); return { kind: s.world.kind, region: s.state.region, x: P.x, y: P.y }; });
    check('the Mere Tower from ☰: no way in on the Fens\' map; greyed under 12; at 12 a tap takes the company out to it from the Vale, and its stair brings it back to where it stood',
      !onMap && under && there.kind === 'dungeon' && there.site === 'mere_tower' && back.kind === 'overland' && back.region === 'vale' && Math.hypot(back.x - from.x, back.y - from.y) < 0.6 && errs.length === 0,
      JSON.stringify({ onMap, under, there, back, from, errs }));
    await ctx.close(); await b.close();
  }
}
// 22. The top bar (docs/hud-mockup.html; the owner, 2026-10-05: "The weather icons line can move left, making room to
// shift the mini map and buttons below up" and "account for the shrine buff text"): line 1 the place and the purse, the
// purse ending on the minimap's right edge; line 2 the sky dial and wages, line 3 (only while lit) the boons and
// Weakened, both stopping short of the minimap; the minimap 6 px under line 1, the compass and Journal 8 and 60 px
// under it, the map's button laid over the minimap itself (v1.72: the globe gone), every right edge at 12 px. Checked at 360/390/430 on the Fens with six-figure gold and wages owed, with
// both boons and Weakened lit, and in a fight underground: nothing of the bar under the minimap or off screen, no tap
// pad on it, and the place name keeps its room (two boons had squeezed it to nothing).
{
  const b = await launch(chromium, 'chromium');
  if (b) {
    const bad = [], seen = []; let shot = null;
    for (const W of [360, 390, 430]) for (const [scene, lit] of [['overland', false], ['overland', true], ['dungeon', true]]) {
      const ctx = await b.newContext({ viewport: { width: W, height: 844 }, isMobile: true, hasTouch: true }), p = await ctx.newPage();
      const errs = []; p.on('pageerror', (e) => errs.push(e.message));
      await p.goto(`${base}/index.html?dev&manual&notitle&scene=${scene}${scene === 'overland' ? '&region=fens' : ''}&tod=night`); await p.waitForFunction(() => !!globalThis.__sim && !!globalThis.__frame, null, { timeout: 60000 });
      const run = (n) => p.evaluate((n) => { for (let i = 0; i < n; i++) globalThis.__frame(1000 / 30); }, n);
      await p.waitForTimeout(600); await run(5);
      await p.evaluate(({ lit, fight }) => {
        const s = globalThis.__sim, C = s.state.counters; s.state.t = 4 * 900 - 100;
        s.state.party.push({ ...s.state.party[0], id: 'tb1', name: 'Tam', main: false, rank: 'lantern', perks: [], level: 9, owed: 120 });   // wages owed
        C.gold = 123456; C.embers = 1204; s.bus.emit('countersChanged', { ...C }); s.bus.emit('partyChanged', s.state.party);
        if (lit) { s.state.party[0].weakUntil = s.state.t + 600; s.bus.emit('weakened', { on: true }); s.state.boons = { atk: s.state.t + 112, def: s.state.t + 100 }; s.bus.emit('boonsChanged', {}); }
        if (fight) { const L = s.world.level, r = L.rooms.find((q) => s.world.roomLevels.get(q.id) === 1), pl = s.state.player; pl.x = pl.px = r.cx + 0.5; pl.y = pl.py = r.cy + 0.5; }
      }, { lit, fight: scene === 'dungeon' });
      await run(60); await p.waitForTimeout(1300); await run(3);
      const r = await p.evaluate(() => {
        const R = (e) => { const q = e.getBoundingClientRect(); return { l: q.left, t: q.top, r: q.right, b: q.bottom }; }, vis = (e) => e && getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().width > 0;
        const mm = globalThis.__renderer.minimapRect, place = document.querySelector('#hud .stat.place'), money = document.querySelector('#hudL1 .money');
        const texts = [...document.querySelectorAll('#hudLine2 svg, #hudLine2 span:not(#hudSky):not(#hudWage), #hudWage, #hudLine3 .chip, #hud .stat.place')].filter(vis);
        const pads = [...document.querySelectorAll('#hudSky')].filter(vis).map(R).concat([...document.querySelectorAll('#hudWage')].filter(vis).map((e) => { const q = R(e); return { l: q.l - 4, t: q.t - 14, r: q.r + 4, b: q.b + 14 }; })).concat([...document.querySelectorAll('#hudLine3 .chip')].filter(vis).map((e) => { const q = R(e); return { l: q.l - 3, t: q.t - 12, r: q.r + 3, b: q.b + 12 }; }));
        return { mm, vw: innerWidth, place: R(place), placeFull: place.scrollWidth <= place.clientWidth + 1, money: R(money), texts: texts.map(R), pads, chips: [...document.querySelectorAll('#hudLine3 .chip')].filter(vis).map((e) => e.textContent),
          compass: R(document.getElementById('compassBtn')), journal: R(document.getElementById('journalBtn')), globe: R(document.getElementById('mapBtn')), menu: R(document.getElementById('menuBtn')), l1: R(document.getElementById('hudL1')) };
      });
      const where = `${W}px ${scene}${lit ? ' lit' : ''}`, probs = [], hit = (a, q) => Math.min(a.r, q.r) - Math.max(a.l, q.l) > 0.5 && Math.min(a.b, q.b) - Math.max(a.t, q.t) > 0.5;
      if (!r.mm) probs.push('no minimap');
      else {
        if (r.texts.some((q) => hit(q, r.mm))) probs.push('bar text under the minimap');
        if (r.pads.some((q) => hit(q, r.mm))) probs.push('a tap pad over the minimap');
        if (Math.abs(r.mm.t - (r.l1.b + 6)) > 1) probs.push(`minimap at ${r.mm.t} (line 1 ends ${r.l1.b})`);
        if (Math.abs(r.money.r - r.mm.r) > 1 || Math.abs(r.compass.r - r.mm.r) > 1 || Math.abs(r.journal.r - r.mm.r) > 1) probs.push(`right edges ${r.money.r}/${r.mm.r}/${r.compass.r}/${r.journal.r}`);
        if (Math.abs(r.compass.t - (r.mm.b + 8)) > 1 || Math.abs(r.journal.t - (r.mm.b + 60)) > 1) probs.push(`buttons at ${r.compass.t}/${r.journal.t} under a minimap ending ${r.mm.b}`);
        if (['l', 't', 'r', 'b'].some((k) => Math.abs(r.globe[k] - r.mm[k]) > 1) || r.globe.r - r.globe.l < 44 || r.globe.b - r.globe.t < 44) probs.push(`the map's button at ${JSON.stringify(r.globe)}, not on the minimap ${JSON.stringify(r.mm)}`);   // (v1.72: the minimap is the map's button)
      }
      if (r.texts.some((q) => q.l < 0 || q.r > r.vw)) probs.push('off screen');
      if (hit(r.place, r.money)) probs.push('the place name runs into the purse');
      if (!r.placeFull && r.place.r - r.place.l < 60) probs.push(`the place name squeezed to ${(r.place.r - r.place.l).toFixed(0)} px`);   // (shortened with an ellipsis it may be, but not to nothing)
      if (lit && r.chips.length !== 3) probs.push(`chips: ${r.chips.join(', ')}`);
      if (!lit && r.chips.length) probs.push('chips with nothing lit');
      if (Math.abs(r.menu.t - r.l1.t) > 2) probs.push(`☰ at ${r.menu.t}, line 1 at ${r.l1.t}`);
      if (errs.length) probs.push(errs.join(' | '));
      if (probs.length) bad.push(`${where}: ${probs.join('; ')}`); else seen.push(where);
      if (W === 390 && lit && scene === 'overland') shot = r;
      await ctx.close();
    }
    check('top bar: line 1 the place and the purse, lines 2–3 short of the minimap; the minimap under line 1, the buttons under it, one right edge; boons and Weakened as chips, the place name kept (360/390/430, the Fens, lit, a fight)',
      bad.length === 0, bad.length ? bad.join(' · ') : `${seen.length} layouts · at 390 lit: minimap ${shot && JSON.stringify(shot.mm)}, chips ${shot && shot.chips.join(' / ')}, place ${shot && Math.round(shot.place.r - shot.place.l)} px${shot && shot.placeFull ? ' (whole)' : ' (shortened)'}`);
    await b.close();
  }
}
// 23. The World map and the Guild's coach (docs/worldmap-travel-proposal.md): with Act I done and Saltmere reached, the
// tavern's coach row opens the map on the Old Provinces; Saltmere's pin, its card, Travel → the coach card, then
// Saltmere's square, 10 gold lighter; out on the Fens the land tab's Toadking's Mound walks you there. Tap targets 44 px.
{
  const b = await launch(chromium, 'chromium');
  if (b) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }), p = await ctx.newPage();
    const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(`${base}/index.html?dev&manual&notitle&scene=town`); await p.waitForFunction(() => !!globalThis.__sim && !!globalThis.__frame, null, { timeout: 60000 });
    const run = (n) => p.evaluate((n) => { for (let i = 0; i < n; i++) globalThis.__frame(1000 / 30); }, n);
    await p.waitForTimeout(800); await run(30);
    await p.evaluate(() => { const s = globalThis.__sim; s.state.quests.ch1_ember_in_the_fist = { st: 3, step: 0, n: [] }; s.state.reached.add('saltmere'); s.state.counters.gold = 120; });
    await run(3);
    await p.locator('#hubBar button[data-k="tavern"]').tap(); await p.locator('#hubSheet [data-go="coach"]').tap();
    await p.waitForSelector('#mapWrap.on #worldmap .map img', { timeout: 10000 * SLOW }); await p.waitForTimeout(600);
    const tabs = await p.evaluate(() => [...document.querySelectorAll('#worldmap .tabs button')].map((e) => ({ t: e.textContent, on: e.classList.contains('on'), h: e.getBoundingClientRect().height })));
    const head = await p.evaluate(() => document.querySelector('#worldmap h2').textContent);
    const pin = await p.evaluate(([px, py]) => { const m = document.querySelector('#worldmap .map'), r = m.getBoundingClientRect(), k = m.clientWidth / 1200; return { x: r.left + px * k, y: r.top + py * k }; }, PLACES.saltmere);
    await p.touchscreen.tap(pin.x, pin.y); await p.waitForTimeout(500);
    const cardText = await p.evaluate(() => document.querySelector('#worldmap .card.on')?.innerText || '');
    const go = await p.evaluate(() => { const q = document.querySelector('#worldmap .card .go'); const r = q.getBoundingClientRect(); return { w: r.width, h: r.height, off: q.disabled }; });
    check('world map: the tavern\'s coach row opens the World tab (on the right, the land\'s on the left: v1.72), headed The Old Provinces; Saltmere\'s card offers the coach, a day and 10 gold',
      tabs.length === 2 && tabs[0].t === 'The Hollow Vale' && !tabs[0].on && tabs[1].t === 'World' && tabs[1].on && head === 'The Old Provinces' && tabs.every((t) => t.h >= 44) && /Saltmere/.test(cardText) && /a day on the road · 10 gold/.test(cardText) && go.w >= 44 && go.h >= 44 && !go.off,
      JSON.stringify({ tabs, head, cardText: cardText.replace(/\n/g, ' | '), go }));
    await p.locator('#worldmap .card .go').tap(); await run(3);
    const card = await p.evaluate(() => document.querySelector('#coachCard.on')?.innerText || '');
    await p.waitForTimeout(800); await run(20);
    const after = await p.evaluate(() => { const s = globalThis.__sim, h = s.world.hub, pl = s.state.player; return { where: s.world.name, gold: s.state.counters.gold, onSquare: Math.hypot(pl.x - h.x, pl.y - h.y) < h.r }; });
    check('world map: Travel → the coach card, then Saltmere\'s square, 10 gold lighter', /Thornwick to Saltmere/.test(card) && after.where === 'Saltmere' && after.gold === 110 && after.onSquare,
      JSON.stringify({ card: card.replace(/\n/g, ' | '), after }));
    await p.evaluate(() => { const s = globalThis.__sim, e = s.world.exits.find((x) => x.to === 'overland'), pl = s.state.player; pl.x = pl.px = (e.x0 + e.x1) / 2; pl.y = pl.py = (e.y0 + e.y1) / 2; });
    await run(20); await p.waitForTimeout(1200); await run(20);
    for (let i = 0; i < 60 && await p.evaluate(() => globalThis.__renderer.transiting); i++) { await run(5); await p.waitForTimeout(250); }   // (the Fens baked, on the manual clock: until then the sim holds still, and a walk can't start)
    await p.locator('#mapBtn').tap(); await p.waitForSelector('#worldmap .view.land .map img', { timeout: 10000 * SLOW }); await p.waitForTimeout(600);
    const toad = await p.evaluate(async () => { const L = await (await fetch('./assets/maps/minimap-fens.json')).json(), q = L.pins.find((x) => x.id === 'toadking_mound'), m = document.querySelector('#worldmap .map'), r = m.getBoundingClientRect(), k = m.clientWidth / L.w; return { x: r.left + (q.x - L.x0) * k, y: r.top + (q.y - L.y0) * k }; });
    await p.touchscreen.tap(toad.x, toad.y); await p.waitForTimeout(300);
    const land = await p.evaluate(() => ({ title: document.querySelector('#worldmap h2').textContent, card: document.querySelector('#worldmap .card.on')?.innerText || '' }));
    await p.locator('#worldmap .card .go').tap();
    let walk = null;
    for (let i = 0; i < 20 && !(walk && walk.dest); i++) { await run(3); walk = await p.evaluate(() => { const pl = globalThis.__sim.state.player; return { dest: pl.dest && pl.dest.label, open: document.querySelector('#mapWrap').classList.contains('on') }; }); }
    check('world map: on the Fens, the land tab\'s Toadking\'s Mound (levels, floors, its boss) → Walk there walks you to it',
      land.title === 'The Greywater Fens' && /Toadking's Mound/.test(land.card) && /levels 10–12/.test(land.card) && /The Toadking/.test(land.card) && walk.dest === "Toadking's Mound" && !walk.open && errs.length === 0,
      JSON.stringify({ land: { ...land, card: land.card.replace(/\n/g, ' | ') }, walk }) + (errs.length ? ' · ' + errs.join(' | ') : ''));
    // v1.72 (the owner: "The mini map replaces the world menu button ... Let me click in the minimap to also walk to a
    // location"): a tap on the minimap opens the map and doesn't walk the hero (the walk under way goes on); the land's tab
    // first; a tap on its open ground drops a mark and a card, and Walk here walks there
    await run(3);
    const mm = await p.evaluate(() => globalThis.__renderer.minimapRect);
    const before = await p.evaluate(() => { const pl = globalThis.__sim.state.player; return pl.dest && pl.dest.label; });
    if (mm) await p.touchscreen.tap((mm.l + mm.r) / 2, (mm.t + mm.b) / 2);
    await p.waitForSelector('#worldmap .view.land .map img', { timeout: 10000 * SLOW }).catch(() => {}); await p.waitForTimeout(600);
    const opened = await p.evaluate(() => ({ open: document.querySelector('#mapWrap').classList.contains('on'), tabs: [...document.querySelectorAll('#worldmap .tabs button')].map((e) => e.textContent + (e.classList.contains('on') ? '*' : '')),
      dest: (globalThis.__sim.state.player.dest || {}).label || null }));
    // open ground: a spot the sim says you can stand on, a third of the land across from where you are, tapped where the map draws it
    const at = await p.evaluate(async () => { const L = await (await fetch('./assets/maps/minimap-fens.json')).json(), s = globalThis.__sim, pl = s.state.player;
      const v = document.querySelector('#worldmap .view'), m = document.querySelector('#worldmap .map'), k = m.clientWidth / L.w;
      for (const [fx, fy] of [[0.5, 0.35], [0.35, 0.5], [0.65, 0.5], [0.5, 0.6], [0.3, 0.7], [0.7, 0.3]]) {
        const sp = s.spotNear(L.x0 + L.w * fx, L.y0 + L.h * fy); if (!sp || Math.hypot(sp.tx - pl.x, sp.ty - pl.y) < 20) continue;
        const want = m.getBoundingClientRect().top + (sp.ty + 0.5 - L.y0) * k; v.scrollTop += want - (v.getBoundingClientRect().top + v.clientHeight * 0.35);
        const r = m.getBoundingClientRect(), x = r.left + (sp.tx + 0.5 - L.x0) * k, y = r.top + (sp.ty + 0.5 - L.y0) * k;
        // (open ground: clear of a thumb's reach of any pin, which would take the tap: the old stones' since v1.105 stand here)
        if ([...document.querySelectorAll('#worldmap .pin')].some((n) => { const b = n.getBoundingClientRect(); return Math.hypot(b.left + b.width / 2 - x, b.top + b.height / 2 - y) < 36; })) continue;
        return { x, y, sp };
      } return null; });
    if (at) await p.touchscreen.tap(at.x, at.y); await p.waitForTimeout(300);
    const spot = await p.evaluate(() => ({ card: document.querySelector('#worldmap .card.on')?.innerText || '', mark: !!document.querySelector('#worldmap .pin.spot') }));
    if (/Walk here/.test(spot.card)) await p.locator('#worldmap .card .go').tap();
    let went = null;
    for (let i = 0; i < 20 && !(went && went.dest === 'Walk here'); i++) { await run(3); went = await p.evaluate(() => { const pl = globalThis.__sim.state.player; return { dest: pl.dest && pl.dest.label, to: pl.dest && [pl.dest.tx, pl.dest.ty], open: document.querySelector('#mapWrap').classList.contains('on') }; }); }
    check('world map (v1.72): the minimap is its button: a tap opens the land\'s tab first (then World) and doesn\'t walk the hero; a tap on open ground marks it, and Walk here walks there',
      !!mm && opened.open && opened.tabs[0] === 'The Greywater Fens*' && opened.tabs[1] === 'World' && opened.dest === before && !!at && spot.mark && /This spot/.test(spot.card) && /about \d+ steps/.test(spot.card)
        && went && went.dest === 'Walk here' && went.to[0] === at.sp.tx && went.to[1] === at.sp.ty && !went.open && errs.length === 0,
      JSON.stringify({ mm, before, opened, at, spot: { ...spot, card: spot.card.replace(/\n/g, ' | ') }, went }) + (errs.length ? ' · ' + errs.join(' | ') : ''));
    await ctx.close(); await b.close();
  }
}

// Luminati can't start (docs/luminati-only-cleanup.md step 1; the owner, 2026-11-09: a message and a Retry, no hidden
// fallback): its module refused, as on a phone that can't load it, the game says so over the world (ui/worldfail.js), with
// what went wrong in small print; the taps under it never reach the world; Retry reloads the page
{
  const b = await launch(chromium, 'chromium');
  if (b) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }), p = await ctx.newPage();
    await ctx.route(/\/src\/vendor\/luminati-/, (r) => r.abort());
    await p.goto(`${base}/index.html?scene=town&notitle&world=on`);
    const shown = await p.waitForSelector('#worldFail', { timeout: 30000 * SLOW }).then(() => true, () => false);
    const box = shown ? await p.evaluate(() => { const el = document.getElementById('worldFail'), btn = el.querySelector('button'), r = btn.getBoundingClientRect(), cover = el.getBoundingClientRect();
      return { text: el.textContent, role: el.getAttribute('role'), w: r.width, h: r.height, full: cover.width >= innerWidth && cover.height >= innerHeight }; }) : null;
    let reached = false;
    if (shown) {
      await p.evaluate(() => { globalThis.__worldTap = 0; for (const ev of ['pointerdown', 'touchstart', 'mousedown']) addEventListener(ev, () => { globalThis.__worldTap++; }); });
      await p.mouse.click(195, 200); reached = await p.evaluate(() => globalThis.__worldTap > 0);
    }
    const reload = shown ? await Promise.all([p.waitForEvent('load', { timeout: 30000 * SLOW }).then(() => true, () => false), p.locator('#worldFail button').click()]).then(([r]) => r) : false;
    check('worldfail: when Luminati can\'t start, the game says so over the world with the reason in small print and a Retry (≥ 44 px) that reloads the page; the taps under it never reach the world',
      shown && box.role === 'alertdialog' && /couldn’t be drawn/.test(box.text) && /Your game is safe/.test(box.text) && box.text.length > 120 && box.w >= 44 && box.h >= 44 && box.full && !reached && reload,
      JSON.stringify({ shown, box, reached, reload }));
    await b.close();
  }
}
// the trial of Luminati as the game's world renderer (docs/luminati-port-plan.md, phase 0; src/render3d/): the game itself
// (Luminati only since 2026-11-09). Thornwick is converted from the sim and built in the frame under the HUD; Luminati's camera
// puts the ground where Emberlit's overlay and taps expect it (to a pixel or two); Luminati\'s canvas takes no pointer; the menu's
// Graphics shows the renderer and turns the depth of field off at once; walking out of the gate builds the Vale
{
  const b = await launch(chromium, 'chromium');
  if (b) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }), p = await ctx.newPage();
    const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('response', (r) => { if (r.status() >= 400) errs.push(`${r.status()} ${r.url()}`); });
    // (the rings on the ground: the shipped ones counted by the world; LOOK=aaa: the one draw at everybody's feet, look/figures.js, its instances that carry a side's ring)
    await p.addInitScript(() => { globalThis.__rings = () => { const W = globalThis.__world3d.world, m = W.stats.rings ? null : W.game.engine.scene.getObjectByName('ember:feet'), r = m && m.visible && m.geometry.attributes.iR; let n = W.stats.rings; if (r) for (let i = 0; i < m.geometry.instanceCount; i++) if (r.array[i * 4 + 3]) n++; return n; }; });
    await p.goto(`${base}/index.html?scene=town&notitle&dev&manual&world=on`);
    await p.waitForFunction(() => typeof globalThis.__frame === 'function', null, { timeout: 60000 * SLOW });
    const built = async (loads) => { for (let i = 0; i < 1200; i++) { if (await p.evaluate((n) => { globalThis.__frame(16); const h = globalThis.__world3d; return !!h && h.state.loads >= n && h.world?.stats.level >= n && !globalThis.__renderer.transiting; }, loads)) return true; await p.waitForTimeout(150); } return false; };
    const probe = () => p.evaluate(() => { globalThis.__frame(16); const s = globalThis.__sim, q = s.state.player, h = globalThis.__world3d;
      return Math.max(...[[0, 0], [10, 0], [0, 10], [-12, -6], [8, -14]].map(([a, c]) => { const r = h.probe(q.x + a, q.y + c); return r ? Math.hypot(r.emberlit[0] - r.luminati[0], r.emberlit[1] - r.luminati[1]) : 99; })); });
    const town = await built(1), offTown = town ? await probe() : 99;
    // the ground (tools/render3d/ground.js, the owner, 2026-10-31): the ground cover at a quarter of its size, and no
    // floating luminous dots (no camera dust, no firefly, dust or sparkle area); it was checked on the prototype's Thornwick
    const ground = await p.evaluate(() => { const w = window.__game.world, g = globalThis.__emberGround;
      return { size: g?.size, scaled: g?.scaled, fields: w.groundDetail?.fields?.length ?? 0, dust: !!w.emitters?.dust, areas: (w.areaEmitters || []).map((e) => e.preset), discs: window.__game.postfx.settings.dof.bokehSprites !== false }; });
    check('render3d: Thornwick\'s ground cover is at a quarter of its size and it has no floating luminous dots (no camera dust, no firefly, dust or sparkle area, no glint scattered as a disc in the soft bands)',
      !ground.discs && ground.size === 0.25 && ground.scaled > 1000 && ground.fields > 0 && !ground.dust && !ground.areas.some((a) => ['dust', 'fireflies', 'sparkle'].includes(a)), JSON.stringify(ground));
    // the owner's choice of the Vale's kit pieces (docs/vale-landmarks-proposal.md §8): in Thornwick, its palisade, towers
    // and gatehouse stay cards (from inside, the model shows its shaded face) and the rest of the kit stands in 3D
    const kitTown = await p.evaluate(async () => { const G = window.__game; let kit = 0, wall = 0;
      for (let i = 0; i < 60 && !kit; i++) { globalThis.__frame(16); await new Promise((r) => setTimeout(r, 100)); G.engine.scene.traverse((o) => { if (/^ember:kit:/.test(o.name)) kit++; }); }
      G.engine.scene.traverse((o) => { if (/^ember:kit:vale_(curtainy?|tower|gatehousey?)_/.test(o.name)) wall++; });
      return { kit, wall }; });
    check('render3d: in Thornwick its palisade, towers and gatehouse stay cards and the rest of the Vale\'s kit stands in 3D (the owner\'s choice, docs/vale-landmarks-proposal.md §8)',
      kitTown.kit > 0 && kitTown.wall === 0, JSON.stringify(kitTown));
    // (port step 4) a tap on a service's building as Luminati draws it opens that service: the middle of each named house
    const doors = await p.evaluate(async () => {
      const { convertWorld } = await import('/src/render3d/convert.js');
      const w = globalThis.__sim.world, L = convertWorld(w, { region: 'vale' }).level, W = globalThis.__world3d.world, out = {};
      for (const o of L.objects.filter((q) => q.type === 'house' && q.name)) {
        const sv = w.services.find((v) => v.name === o.name), at = W.project(o.x, 2.4, o.z);
        if (!sv || !at || at[0] < 0 || at[1] < 0 || at[0] > innerWidth || at[1] > innerHeight) continue;
        out[sv.id] = globalThis.__renderer.serviceAt(at[0], at[1])?.id || null;
      }
      return out;
    });
    for (let i = 0; i < 200 && !(await p.evaluate(() => { globalThis.__frame(16); return globalThis.__world3d.world.stats.actors > 0; })); i++) await p.waitForTimeout(100);   // (the figures' atlases load after the level)
    // the townsfolk's own light against the light they stand in (world.js figureGlow): by day the sky lights them alone; at
    // dusk and by night they glow in their own colours, not dark silhouettes (the owner, 2026-11-02)
    const glow = await p.evaluate(() => { const at = (tod) => { globalThis.__tod(tod); for (let i = 0; i < 6; i++) globalThis.__frame(33); const st = globalThis.__world3d.world.stats; return { fig: st.fig, lit: st.lit }; };
      try { return { day: at('day'), dusk: at('dusk'), night: at('night') }; } finally { globalThis.__tod(null); } });
    // (LOOK=aaa: the same glow by its own light's table, look/light-table.js `fig`: by day the 0.2 × 1.7 under its stronger
    // sun, by night × 0.8, its moon and the figures' own shader doing the rest)
    const own = process.env.LOOK ? { day: 0.34, night: 0.8 } : { day: 0.2, night: 0.95 };
    check('render3d: the townsfolk glow in their own colours at dusk and by night as the light falls (world.js figureGlow), and by day are lit by the sky alone',
      Math.abs(glow.day.fig - own.day) < 1e-6 && glow.dusk.fig >= 0.6 && glow.night.fig >= own.night - 1e-6 && glow.night.lit < glow.dusk.lit && glow.dusk.lit < glow.day.lit, JSON.stringify(glow));
    // the floating stick where the thumb is (the owner's phone, 2026-11-09: with Luminati it showed in the top-left corner,
    // scaled by the tap surface's width, which Luminati's mode never sizes): a drag from (260, 620), the knob drawn under the
    // finger on the overlay (at 1× the old scaling drew it at 0.77× of the touch, (220, 490); on a 3× phone near the corner)
    for (let i = 0; i < 300 && (await p.evaluate(() => { globalThis.__frame(16); return globalThis.__renderer.transiting; })); i++) await p.waitForTimeout(50);   // (a scene still fading in takes no stick)
    await p.mouse.move(260, 620); await p.mouse.down(); await p.mouse.move(290, 640, { steps: 4 });
    const stick = await p.evaluate(() => {
      globalThis.__frame(16);
      const ov = [...document.querySelectorAll('canvas')].find((c) => c.style.zIndex === '2' && c.style.pointerEvents === 'none'), k = ov.width / innerWidth, g = ov.getContext('2d');
      const orange = (x, y, w, h) => { const d = g.getImageData(Math.round(x * k), Math.round(y * k), Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k))).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 40 && d[i] > 120 && d[i + 2] < 90 && d[i] > d[i + 2] + 60) n++; return n; };
      return { under: orange(282, 632, 14, 14), was: orange(212, 482, 16, 16) };
    });
    await p.mouse.up();
    check('render3d: the floating stick shows where the thumb is on Luminati, not in the top-left corner', stick.under > 0 && stick.was === 0, JSON.stringify(stick));
    const frame = await p.evaluate(() => { const f = document.getElementById('world3d'), cs = getComputedStyle(f);
      return { under: ['hud', 'vignette', 'menuBtn'].every((id) => !!(f.compareDocumentPosition(document.getElementById(id)) & Node.DOCUMENT_POSITION_FOLLOWING)) && cs.zIndex === 'auto', pe: cs.pointerEvents, z: cs.zIndex, frames: document.querySelectorAll('iframe').length, canvases: f.querySelectorAll('canvas').length, state: globalThis.__world3d.state, actors: globalThis.__world3d.world.stats.actors }; });
    // the menu's Graphics: no choice of renderer any more (Luminati only, docs/luminati-only-cleanup.md step 1), the
    // People line saying what Luminati draws them as, and the depth of field off at once
    await p.evaluate(() => globalThis.__ui.title.open('pause'));
    // (the menus of 2026-11-13: the People line in Developer; Graphics a tab of Settings, a row a setting)
    await p.locator('#title button', { hasText: 'Developer' }).click();
    const people = await p.evaluate(() => document.getElementById('figStatus')?.textContent || '');
    await p.locator('#title button', { hasText: 'Back' }).click();
    await p.locator('#title button', { hasText: 'Settings' }).click(); await p.locator('#title .tabs button', { hasText: 'Graphics' }).click();
    const pressed = await p.evaluate(() => ({ names: [...document.querySelectorAll('#title button')].map((el) => el.textContent).join(' | '),
      rows: [...document.querySelectorAll('#title .snd > *')].map((el) => (el.firstElementChild || el).firstChild?.textContent?.trim()), people: '' }));
    pressed.people = people;
    const noChoice = !/Emberlit|Luminati/.test(pressed.names) && /^People: /.test(pressed.people) && JSON.stringify(pressed.rows) === JSON.stringify(['Quality', 'Resolution', 'Depth of field', 'Hit feel', 'Zoom', 'Brightness']);
    if ((await p.locator('#title [data-k="dof"][aria-checked="false"]').count())) await p.locator('#title [data-k="dof"]').click();   // (on first, then off: the switch)
    await p.locator('#title [data-k="dof"]').click();
    const dofOff = await p.evaluate(() => window.__game?.postfx?.settings?.dof?.enabled === false);
    // the menu's Brightness (the owner, 2026-11-04; ui/brightness.js): the menu closes into play with the tray along the
    // bottom; Dusk holds the dusk light; + raises dusk 5 % and the world's multiply with it at once; Reset all and Done
    await p.locator('#title button', { hasText: 'Brightness' }).click();
    const tray = await p.evaluate(async () => {
      const H = globalThis.__world3d, W = H.world, orig = W.frame, seen = []; W.frame = (f) => { seen.push(f.bright); return orig.call(W, f); };
      const go = (n = 4) => { for (let i = 0; i < n; i++) globalThis.__frame(16); return seen[seen.length - 1]; };
      const btn = (t) => [...document.querySelectorAll('#bright button')].find((el) => el.textContent.trim().startsWith(t));
      try {
        const open = document.getElementById('brightWrap').classList.contains('on') && !globalThis.__ui.title.isOpen;
        btn('Dusk').click(); await new Promise((r) => setTimeout(r, 50)); const held = globalThis.__ui.brightness.part, k0 = go();
        btn('+').click(); await new Promise((r) => setTimeout(r, 50)); const k1 = go(), label = document.querySelector('#bright .val b').textContent;
        btn('Reset all').click(); await new Promise((r) => setTimeout(r, 50)); const k2 = go(), back = document.querySelector('#bright .val b').textContent;
        btn('Done').click(); await new Promise((r) => setTimeout(r, 50));
        return { open, held, ratio: +(k1 / k0).toFixed(4), reset: +(k2 / k0).toFixed(4), label, back, closed: !globalThis.__ui.brightness.isOpen && !document.getElementById('brightWrap').classList.contains('on') };
      } finally { W.frame = orig; }
    });
    await p.evaluate(() => globalThis.__ui.title.open('pause'));
    await p.locator('#title button', { hasText: 'Settings' }).click();
    // the menu itself: no prototype and no Frontier (Compare worlds and Another world went with the cleanup's step 2; the Frontier retired, 2026-11-10)
    await p.locator('#title button', { hasText: 'Back' }).click();
    const worlds = await p.evaluate(() => [...document.querySelectorAll('#title button')].map((el) => el.firstChild.textContent.trim()));
    await p.evaluate(() => globalThis.__ui.title.close());
    // out of the gate (the sim alone, ticked fast): the Vale converted and built, the camera still on Emberlit's
    const walked = await p.evaluate(() => { const s = globalThis.__sim, e = s.world.exits[0], w0 = s.world; s.commands.push({ type: 'tap', tx: Math.floor((e.x0 + e.x1) / 2), ty: Math.floor((e.y0 + e.y1) / 2) }); let n = 0; while (s.world === w0 && n < 4000) { s.tick(); n++; } return s.world.kind; });
    const vale = await built(2), offVale = vale ? await probe() : 99;
    // the Vale's first bridge (120, 142): Luminati's own, the hero standing on its deck as he crosses; the farm's beasts alive
    const crossed = await p.evaluate(() => { const s = globalThis.__sim, P = s.state.player; P.x = P.px = 109; P.y = P.py = 142; s.commands.push({ type: 'tap', tx: 131, ty: 142 }); return true; });
    let deck = 0, beasts = 0;
    for (let f = 0; f < 140; f++) { const r = await p.evaluate(() => { globalThis.__frame(16.7); const G = window.__game, P = globalThis.__sim.state.player, st = globalThis.__world3d.world.stats;
      return { x: P.x, y: G.player.position.y, beasts: st.beasts, bridges: (G.world.objectsOf?.('bridge') || []).length }; });
      if (r.x > 117 && r.x < 123) deck = Math.max(deck, r.y); beasts = Math.max(beasts, r.beasts); }
    check('render3d: the game builds Thornwick and the Vale from the sim in Luminati under the HUD (the hero on a bridge\'s deck, the farm\'s beasts alive), in the game\'s own page (no frame), under the top bar and its ☰; the ground lands where Emberlit\'s overlay and taps expect it (≤ 2 px); Luminati\'s canvas takes no pointer; Graphics offers no renderer (Luminati only), says what the people are drawn as and turns the depth of field off; its Brightness tray holds a part and dials it at once; the menu offers no prototype and no Frontier',
      town && vale && walked === 'overland' && crossed && deck > 1.05 && beasts > 0 && offTown <= 2 && offVale <= 2 && frame.under && frame.pe === 'none' && frame.frames === 0 && frame.canvases === 1 && frame.actors > 0 && noChoice && dofOff
        && tray.open && tray.held === 'dusk' && Math.abs(tray.ratio - 1.05) < 0.002 && tray.reset === 1 && /Dusk 105 %/.test(tray.label) && /Dusk 100 %/.test(tray.back) && tray.closed
        && !['Compare worlds', 'Another world', 'The Frontier'].some((w) => worlds.includes(w)) && errs.length === 0,
      JSON.stringify({ town, vale, walked, deck: +deck.toFixed(2), beasts, offTown: +offTown.toFixed(2), offVale: +offVale.toFixed(2), frame, pressed, dofOff, tray, worlds }) + (errs.length ? ' · ' + errs.join(' | ') : ''));
    // the Vale's three dungeon doors (docs/vale-landmarks-proposal.md): our kit's models stood in 3D, not cards, each under
    // the landmark standard's phone budget (§3.7: about 1,500 triangles, about 10 draws); the Sunken Chapel in the world's water
    const doorsUp = await p.evaluate(async () => {
      const ids = ['vale_keep_1', 'ruin', 'chapelruin_0'], out = {}, G = window.__game;
      for (let i = 0; i < 100 && !ids.every((id) => G.engine.scene.getObjectByName(`ember:kit:${id}`)); i++) { globalThis.__frame(16); await new Promise((r) => setTimeout(r, 100)); }
      for (const id of ids) { const g = G.engine.scene.getObjectByName(`ember:kit:${id}`); let tris = 0, draws = 0;
        g?.traverse((m) => { if (m.isMesh) { draws++; tris += (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3; } });
        out[id] = g ? { tris: Math.round(tris), draws } : null; }
      const ch = globalThis.__sim.world.structs.find((s) => s.id === 'chapelruin_0'), gr = G.engine.scene.getObjectByName('ember:kit:chapelruin_0');
      out.marsh = !!gr && G.tileMap.getHeight(gr.position.x, gr.position.z - 1) < gr.position.y - 0.5 && !!ch;
      out.gate = !!G.engine.scene.getObjectByName('ember:kit:vale_gatehousey_1') && !!G.engine.scene.getObjectByName('ember:kit:watermill_0');   // (outside, Thornwick's gate and the rest of the kit in 3D too)
      out.torches = (G.world.objectsOf?.('wallTorch') || []).length;   // (Wickham Keep's door: a wall torch either side, convert.js KEEP_FACE)
      return out;
    });
    check('render3d: the Vale\'s dungeon doors (the Keep, the Old Barrows, the Sunken Chapel) stand as our kit\'s 3D models, each under 1,500 triangles and 12 draws, the chapel in the world\'s water; outside, Thornwick\'s gate and the mill in 3D too, and the Keep\'s door between two wall torches (docs/vale-landmarks-proposal.md)',
      ['vale_keep_1', 'ruin', 'chapelruin_0'].every((id) => doorsUp[id] && doorsUp[id].tris > 300 && doorsUp[id].tris < 1500 && doorsUp[id].draws <= 12) && doorsUp.marsh && doorsUp.gate && doorsUp.torches === 2, JSON.stringify(doorsUp));
    // a fight (step 2 of the port): into a room of the Old Barrows until a wave comes, then on until blows land; Emberlit's
    // effects drawn as light over Luminati's world, the fighters' rings on its ground, the hero's light taken
    await p.goto(`${base}/index.html?scene=dungeon&site=barrows&notitle&dev&manual&world=on`);
    await p.waitForFunction(() => typeof globalThis.__frame === 'function', null, { timeout: 60000 * SLOW });
    const inDungeon = await built(1);
    // the stairs under arches (GDD v1.57, docs/dungeon-stairs-proposal.md): the floor's way up and its way down each stand
    // under a stone arch, its inner edge lit (gold-white up, violet down)
    const arches = await p.evaluate(async () => { const G = window.__game, got = {};
      for (let i = 0; i < 60 && Object.keys(got).length < 2; i++) { globalThis.__frame(16); await new Promise((r) => setTimeout(r, 100)); G.engine.scene.traverse((o) => { const m = /^ember:arch:(up|down)$/.exec(o.name); if (m) got[m[1]] = o; }); }
      const glow = (g) => { let c = null; g?.traverse((o) => { if (o.isMesh && o.material?.type === 'MeshBasicMaterial') c = o.material.color; }); return c ? [c.r, c.g, c.b].map((v) => +v.toFixed(2)) : null; };
      return { up: glow(got.up), down: glow(got.down) }; });
    check('render3d: a dungeon floor\'s ways up and down stand under stone arches, their inner edges lit (gold-white up, violet down: GDD v1.57)',
      !!arches.up && !!arches.down && arches.up[0] > 1 && arches.down[2] > arches.down[1], JSON.stringify(arches));
    // the effects' light leaves no trail (the owner, 2026-11-01: "the line cast by a projectile is leaving an ongoing visual
    // artifact"; the page layer before 009d6bd never cleared a pixel once lit). A bright square of light laid over the
    // world at one point, then moved on for a few frames: the point it left reads as it did before it was lit. Read
    // straight off Luminati's drawing buffer in the frame's own task (its canvas keeps no buffer for a screenshot).
    const trail = await p.evaluate(() => {
      const W = globalThis.__world3d.world, cv = document.querySelector('#world3d canvas'), gl = cv.getContext('webgl2'), orig = W.frame;
      const cx = innerWidth / 2, cy = innerHeight / 2, side = 40, px = 2, sq = new Uint8Array(side * side * 4).fill(255);
      let at = null;
      W.frame = (f) => orig({ ...f, light: at ? { emi: sq, w: side, h: side, x: at[0] - side, y: at[1] - side, px } : null });
      const read = () => { const k = cv.width / cv.clientWidth, o = new Uint8Array(4); gl.readPixels(Math.round(cx * k), Math.round(cv.height - cy * k), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, o); return o[0] + o[1] + o[2]; };
      const step = (where) => { at = where; globalThis.__frame(16.7); return read(); };
      try {
        const bare = step(null), lit = step([cx, cy]); let left = 0;
        for (let i = 0; i < 5; i++) left = step([cx + 140, cy]);
        return { bare, lit, left, light: W.stats.light };
      } finally { W.frame = orig; }
    });
    // the effects' light respects walls (port step 2: Emberlit's depth plane, rebuilt from Luminati's depth buffer): over a
    // wall's top, light whose owner stands behind the wall is cut, light whose owner stands in front is not
    const walled = await p.evaluate(() => {
      const H = globalThis.__world3d, W = H.world, cv = document.querySelector('#world3d canvas'), gl = cv.getContext('webgl2'), orig = W.frame, s = globalThis.__sim, P = s.state.player, o = H.origin, C = s.world.level.cells;
      const floor = (x, y) => C.get(x + ',' + y)?.kind === 'floor';
      // (a wall standing full height: a knee-high stub, cut so the camera sees the floor behind it, hides nothing; the
      // Vale's authored floors, 2026-11-02, put stubs nearer the fight than the generated ones did)
      const tall = (x, y) => { const c = C.get(x + ',' + y); return !!c && c.kind === 'wall' && (c.wz ?? 7) >= 7; };
      let best = null;
      for (let dy = -40; dy <= 40; dy++) for (let dx = -40; dx <= 40; dx++) {
        const x = Math.floor(P.x) + dx, y = Math.floor(P.y) + dy, d = Math.hypot(dx, dy);
        if (tall(x, y) && (floor(x + 1, y) || floor(x, y + 1)) && (!best || d < best.d)) best = { x, y, d };
      }
      const at = W.project((best.x + 0.5 - o.x) / 2, 3.0, (best.y + 0.5 - o.y) / 2), side = 24, base = Math.floor(P.x + P.y) - 64;
      let key = 0;
      const plane = () => { const a = new Uint8Array(side * side * 4); for (let i = 0; i < a.length; i += 4) { a[i] = a[i + 1] = a[i + 2] = 60; a[i + 3] = key; } return a; };
      W.frame = (f) => orig({ ...f, light: key ? { emi: plane(), w: side, h: side, x: at[0] - side, y: at[1] + 2 - side, px: 2, key: { base, step: 0.5, origin: o.x + o.y } } : null });
      const read = () => { const k = cv.width / cv.clientWidth, px = new Uint8Array(4); gl.readPixels(Math.round(at[0] * k), Math.round(cv.height - (at[1] + 2) * k), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return px[0] + px[1] + px[2]; };
      const step = (k) => { key = k; globalThis.__frame(16.7); return read(); };
      try { return { bare: step(0), front: step(255), behind: step(1), depth: W.stats.lightDepth }; } finally { W.frame = orig; }
    });
    // the floor's ways up and down (the owner, 2026-11-01: "Up and down stairs are missing from the dungeons"), as the
    // figures would stand on them in Luminati: the stairwell sunk under the floor, the flight up climbing over it
    const flights = await p.evaluate(async () => {
      const { convertWorld } = await import('/src/render3d/convert.js');
      const w = globalThis.__sim.world, o = convertWorld(w, { region: 'vale' }).origin, wl = w.stairwell, up = w.structs.find((q) => q.id.startsWith('stairsup'));
      const G = (x, y) => globalThis.__world3d.world.ground((x - o.x) / 2, (y - o.y) / 2);
      const w90 = up.id === 'stairsup_90', ux = Math.round(w90 ? up.x - 3.1 : up.x - 0.5), uy = Math.round(w90 ? up.y - 0.5 : up.y - 3.1);
      return { floor: G(wl.x0 + 3, wl.y1 + 1), well: G(wl.x0 + 3, wl.y0 + 1), top: G(ux + 0.5, uy + 0.5) };
    });
    await p.evaluate(() => { const s = globalThis.__sim, w = s.world, P = s.state.player;
      const rooms = w.level.rooms.slice().sort((a, b) => Math.hypot(a.cx - P.x, a.cy - P.y) - Math.hypot(b.cx - P.x, b.cy - P.y));
      for (const rm of rooms) { s.commands.push({ type: 'tap', tx: Math.floor(rm.cx), ty: Math.floor(rm.cy) }); let n = 0; while (!s.battle && n < 1200) { s.tick(); n++; } if (s.battle) return; } });
    // (fx: the AAA look's own effects, drawn in the world and not in the light plane: LOOK=aaa, look/fx.js)
    let fight = { lit: 0, fx: false, rings: 0, carry: 0, battle: false, light: 0, focus: 0 };
    for (let f = 0; f < 600 && !((fight.lit > 100 || fight.fx) && fight.rings >= 2 && (fight.light || fight.fx) && fight.focus); f++) fight = await p.evaluate((F) => {
      const s = globalThis.__sim, foe = s.battle && (s.world.enemies || []).find((e) => e.hp > 0 && !e.dead);
      if (foe && s.focusId !== foe.id) s.commands.push({ type: 'focus', id: foe.id });   // (a tap on a foe: the party set on it)
      globalThis.__frame(16.7); const st = globalThis.__world3d.world.stats;
      return { lit: Math.max(F.lit, globalThis.__renderer.emiLit), fx: F.fx || !!(st.fx && st.fx.cards), rings: Math.max(F.rings, globalThis.__rings()), carry: st.carry, battle: !!s.battle, light: F.light || st.light, focus: Math.max(F.focus, st.focus), layers: document.querySelectorAll('#world3d-fx, #world3d-glow').length }; }, fight);
    check('render3d: a fight in the Old Barrows on Luminati: the blows\' and spells\' light laid over its world in its own render (no page layers), a ring at each fighter\'s feet on its ground, the foe the party is set on marked, the hero\'s light taken, no page errors',
      inDungeon && fight.battle && (fight.lit > 100 || fight.fx) && (fight.light === 1 || fight.fx) && fight.layers === 0 && fight.rings >= 2 && fight.carry === 1 && fight.focus === 1 && errs.length === 0, JSON.stringify(fight) + (errs.length ? ' · ' + errs.join(' | ') : ''));
    // the people as models (docs/dungeon-kit-proposal.md §9, the owner's 4b): each figure its variant's KayKit model, built
    // by the bake's own code (figure.js) and compacted (its face's parts merged: the hero 30 meshes → 7 with KayKit's faces,
    // 17 → 7 with the painted head, which comes in fewer parts: so a budget a figure, not a ratio); the models load after
    // the level, so a few frames are given them
    let figs = { actors: 0, models: 0 };
    for (let i = 0; i < 300 && !(figs.models >= 2 && figs.models === figs.actors); i++) {
      figs = await p.evaluate(() => { globalThis.__frame(16.7); const st = globalThis.__world3d.world.stats; return { actors: st.actors, models: st.models, figures: st.figures, meshes: [st.modelMeshesBefore, st.modelMeshes] }; });
      if (!(figs.models >= 2 && figs.models === figs.actors)) await p.waitForTimeout(100);
    }
    check('render3d: the people are models on Luminati (the owner\'s 4b): every fighter in the Barrows stands as its variant\'s KayKit model, compacted to at most 8 meshes a figure and under half its parts\' meshes, no page errors',
      figs.figures === 'models' && figs.models >= 2 && figs.models === figs.actors && figs.meshes[1] <= 8 * figs.models && figs.meshes[1] * 2 <= figs.meshes[0] && errs.length === 0, JSON.stringify(figs) + (errs.length ? ' · ' + errs.join(' | ') : ''));
    // Frost Nova and Turn Undead in Luminati's looks, and a foe's warnings on its ground (renderer.js spells, warns; world.js):
    // the sim's own events, said on its bus (presentation only), then the pieces counted while they live and after
    const looks = await p.evaluate(() => {
      const s = globalThis.__sim, P = s.state.player, foe = (s.world.enemies || []).find((e) => e.hp > 0 && !e.dead) || { id: -1, x: P.x + 2, y: P.y };
      const ev = (id, at, x, y, tx, ty, r, reached) => s.bus.emit('skill', { id, at, cls: 'mage', by: P.id, x, y, tid: null, ally: false, tx, ty, r, reached, crit: false });
      ev('frost_nova', 'cast', P.x, P.y, foe.x, foe.y, 3.5, []); ev('turn_undead', 'cast', P.x, P.y, P.x, P.y, 3, []);
      s.bus.emit('windup', { by: foe.id, tid: P.id, heavy: true, bolt: null, boss: false, x: foe.x, y: foe.y, tx: P.x, ty: P.y, wind: 0.38, fly: 0 });
      s.bus.emit('windup', { by: foe.id, tid: P.id, heavy: false, bolt: 'arrow', boss: false, x: foe.x, y: foe.y, tx: P.x, ty: P.y, wind: 0.18, fly: 0.2 });
      const most = { spells: 0, crystals: 0, frost: 0, warns: 0, lanes: 0, spellLight: 0, dome: 0, blades: 0 }, max = () => { const st = globalThis.__world3d.world.stats; for (const k in most) most[k] = Math.max(most[k], st[k] || 0);
        if (st.fx) { if (st.fx.ribbons) most.blades = 3; if (st.fx.marks) most.frost = 1; } };   // (LOOK=aaa: Cleave's sweep a ribbon, the frost on the ground a mark)
      for (let i = 0; i < 20; i++) { globalThis.__frame(16.7); max(); }
      ev('frost_nova', 'land', P.x, P.y, foe.x, foe.y, 3.5, [{ id: foe.id, x: foe.x, y: foe.y }]); ev('turn_undead', 'land', P.x, P.y, P.x, P.y, 3, [{ id: foe.id, x: foe.x, y: foe.y }]);
      // (the owner's review: Mend, Bless and Cleave in Luminati's pieces; Shield Wall's dome and Arcane Ward's ring from the state)
      ev('mend', 'land', P.x, P.y, P.x + 1, P.y, 0, []); ev('bless', 'land', P.x, P.y, P.x, P.y, 0, [{ id: P.id, x: P.x, y: P.y }]); ev('cleave', 'land', P.x, P.y, foe.x, foe.y, 0, []);
      const h0 = s.state.party[0]; h0.buff = { ...(h0.buff || {}), wall: 2 }; h0.ward = 30;
      for (let i = 0; i < 30; i++) { globalThis.__frame(16.7); max(); }
      h0.ward = 0; if (h0.buff) h0.buff.wall = 0;   // (the ward spent, the wall over: their pieces go too)
      for (let i = 0; i < 200; i++) globalThis.__frame(16.7);
      const st = globalThis.__world3d.world.stats;
      return { most, after: { spells: st.spells, crystals: st.crystals, frost: st.frost } };   // (the fight goes on: its own warnings come and go)
    });
    check('render3d: on Luminati Frost Nova is its ice (crystals standing up, frost on the ground), Turn Undead, Mend and Bless its holy light, Cleave its spectral swords, Shield Wall its ward dome (and Arcane Ward its ring), with spell lights; a heavy blow\'s ring and a shot\'s lane on its ground; all of it gone after',
      looks.most.spells >= 5 && looks.most.dome === 1 && looks.most.blades >= 3 && looks.most.crystals >= 7 && looks.most.frost === 1 && looks.most.spellLight === 1 && looks.most.warns >= 1 && looks.most.lanes >= 1
        && Object.values(looks.after).every((n) => n === 0) && errs.length === 0, JSON.stringify(looks) + (errs.length ? ' · ' + errs.join(' | ') : ''));
    // Quality Low, the phone's own (the AAA evaluation, 2026-12-24): a Firebolt lit nothing in the room there; and the sun's
    // shadow box the size it's set, by its setter (the field alone was set: a wedge of the view's foot had no shadows)
    const low = await p.evaluate(() => {
      const s = globalThis.__sim, P = s.state.player, W = globalThis.__world3d.world, G = W.game, cam = G.lighting.sun.shadow.camera;
      const lit = () => G.vfxLights._slots.filter((q) => q.handle.light.visible && q.handle.light.intensity > 0.5).length, most = () => { let n = 0; for (let i = 0; i < 6; i++) { globalThis.__frame(16.7); n = Math.max(n, lit()); } return n; };
      W.settings({ quality: 'low' }); const before = most();
      s.bus.emit('skill', { id: 'firebolt', at: 'land', cls: 'mage', by: P.id, x: P.x, y: P.y, tid: null, ally: false, tx: P.x + 2, ty: P.y, r: 0, reached: [], crit: false });
      const blast = most(), shown = G.vfxLights._slots.filter((q) => q.handle.light.visible).length; W.settings({ quality: 'high' });
      // (where the ground at the screen's corners falls in the box, 1 its edge: the look fits it to the view)
      const eye = G.engine.camera, y = globalThis.__world3d.world.ground((P.x - globalThis.__world3d.origin.x) / 2, (P.y - globalThis.__world3d.origin.y) / 2); let reach = 0;
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) { const a = eye.position.clone().set(sx, sy, -1).unproject(eye), z = eye.position.clone().set(sx, sy, 1).unproject(eye); a.lerp(z, (y - a.y) / (z.y - a.y)).project(cam); reach = Math.max(reach, Math.abs(a.x), Math.abs(a.y), Math.abs(a.z)); }
      return { before, blast, shown, box: [cam.right, G.lighting.shadowExtent], size: [cam.right, cam.top], reach: +reach.toFixed(2) };
    });
    // (LOOK=aaa: the box is fitted to the ground in view, look/light.js fit: no one width, but all the view's ground inside it,
    // and no more of a box than the set one)
    const boxed = process.env.LOOK ? low.reach > 0.5 && low.reach <= 1 && low.size[0] * low.size[1] <= 34 * 34 : low.box[0] === 34 && low.box[1] === 34;
    check('render3d: on Quality Low a Firebolt lights the room by the spells\' light, no more effect lights shown than Low\'s two; the sun\'s shadow box as wide as it\'s set (the AAA look\'s fitted round the ground in view)', low.blast > low.before && low.shown === 2 && boxed, JSON.stringify(low));
    // the vermin (GDD v1.58, docs/creatures-proposal.md): the party in the Cutting until a grave rat is up, then frames until
    // it stands as its model, built in code (tools/actor-lab/creatures.js), not a KayKit man
    const rat = await p.evaluate(async () => {
      const s = globalThis.__sim, L = s.world.level, r = L.rooms.find((q) => q.part === 'the_cutting'), P = s.state.player;
      if (!r) return { room: false };
      P.x = P.px = r.cx + 0.5; P.y = P.py = r.cy + 0.5;
      const keep = () => { for (const m of s.state.party) { m.hp = 9999; m.down = false; } };
      let up = false;
      for (let i = 0; i < 20 * 120 && !up; i++) { keep(); s.tick(); up = (s.world.enemies || []).some((e) => e.kind === 'rat' && e.hp > 0); }
      let st = globalThis.__world3d.world.stats, bare = 0;   // (bare: frames with a fighter's ring under nobody, its model and its sheet still being fetched: the AAA evaluation, 2026-12-24)
      for (let i = 0; i < 100 && up && !st.modelNames.includes('vermin_rat'); i++) { keep(); globalThis.__frame(16.7); st = globalThis.__world3d.world.stats; if (globalThis.__rings() > st.actors + st.culled) bare++; await new Promise((q) => setTimeout(q, 100)); }
      return { room: true, up, bare, names: st.modelNames, figErr: st.figErr, figFailed: st.figFailed };
    });
    check('render3d: a grave rat in the Old Barrows\' Cutting stands as its model, built in code (creatures.js), no figure failed (GDD v1.58), and no ring stood under nobody while it came',
      rat.room && rat.up && rat.bare === 0 && rat.names.includes('vermin_rat') && !rat.figErr && rat.figFailed === 0 && errs.length === 0, JSON.stringify(rat) + (errs.length ? ' · ' + errs.join(' | ') : ''));
    check('render3d: in Thornwick, a tap on a service\'s building as Luminati draws it opens that service',
      Object.keys(doors).length >= 2 && Object.entries(doors).every(([id, got]) => id === got), JSON.stringify(doors));
    check('render3d: the effects\' light respects walls: over a wall\'s top, an effect whose owner is behind it is cut to under half of one in front',
      walled.front - walled.bare > 60 && walled.behind - walled.bare < (walled.front - walled.bare) / 2 && walled.depth === 1, JSON.stringify(walled));
    check('render3d: a dungeon floor\'s ways up and down are Luminati\'s stairs: the well sunk a whole unit under the floor, the flight up climbing over a unit above it',
      flights.floor - flights.well > 0.8 && flights.top - flights.floor > 1, JSON.stringify(flights));
    check('render3d: the effects\' light leaves no trail: a point lit and then left reads as it did before (within the torches\' flicker: under a quarter of the light it had), and the light is drawn while lit',
      trail.lit - trail.bare > 120 && Math.abs(trail.left - trail.bare) < (trail.lit - trail.bare) / 4 && trail.light === 1, JSON.stringify(trail));
    await p.evaluate(() => { try { localStorage.removeItem('emberfall.graphics'); } catch { /* */ } });
    await ctx.close(); await b.close();
  }
}
// 24. Memory in a scene change (the owner, 2026-11-17: "Every now and again the game will crash and relaunch. Usually
// when in a map transition and im looking at inventory"; tools/capture/memwalk.mjs: a phone's browser dropping a page that
// holds too much). The character window's live figure is its own WebGL context: none while a scene change is building,
// even with the window opened again as it loads; it stands again once the world has settled; a preview that opened after
// its window had closed is closed, not left running; and the portraits' renderer lets its context go once idle.
{
  const b = await launch(chromium, 'chromium');
  if (b) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 760 }, deviceScaleFactor: 2 }), p = await ctx.newPage(), errs = [];   // (2×: the figure's canvas grew by the pixel ratio each resize)
    p.on('pageerror', (e) => errs.push(e.message));
    await p.addInitScript(() => {
      const L = /** @type {any} */ (globalThis).__gl = [], g = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (k, o) { const r = g.call(this, k, o); if (/webgl/.test(k) && r && !this.__gl) { const e = { c: this, lost: false }; this.__gl = e; L.push(e); this.addEventListener('webglcontextlost', () => { e.lost = true; }); } return r; };
    });
    await p.goto(`${base}/index.html?dev&notitle&world=on&tod=day&scene=town&region=vale`, { waitUntil: 'commit' });
    await p.waitForFunction(() => !!globalThis.__world3d && globalThis.__world3d.state.loads >= 1 && !globalThis.__renderer.transiting, null, { timeout: 120000 * SLOW });
    const r = await p.evaluate(async (slow) => {
      const G = /** @type {any} */ (globalThis), sleep = (ms) => new Promise((res) => setTimeout(res, ms));
      const figs = () => G.__gl.filter((e) => e.c.className === 'gl'), liveFigs = () => figs().filter((e) => !e.lost);
      G.__gear.open(0);   // (its live figure asked for: then the scene changes under it, as it opens)
      const s = G.__sim, e = s.world.exits.find((q) => q.to === 'overland'), P = s.state.player; P.x = P.px = (e.x0 + e.x1) / 2; P.y = P.py = (e.y0 + e.y1) / 2;
      const end = performance.now() + 120000 * slow;
      while (!G.__renderer.transiting && performance.now() < end) await sleep(20);
      await sleep(300); G.__gear.open(0);   // (opened again while the new scene loads)
      let during = 0; while (G.__renderer.transiting && performance.now() < end) { during = Math.max(during, liveFigs().length); await sleep(50); }
      let back = false; while (performance.now() < end) { const l = liveFigs(); if (l.length === 1 && l[0].c.isConnected && l[0].c.style.visibility !== 'hidden') { back = true; break; } await sleep(250); }
      // a tab away and back (the owner, 2026-11-17: "the game keeps crashing after i click the skills tab"): the figure's
      // canvas, out of the page, kept its size (it was sized from its own buffer, × the pixel ratio each time: 6750 px)
      const fc = liveFigs()[0]?.c, w0 = fc ? fc.width : 0, tab = (v) => document.querySelector(`#gearSheet button[data-view="${v}"]`).click();
      tab('skills'); await sleep(1500); const wAway = fc ? fc.width : 0; tab('gear'); await sleep(1500); const wBack = fc ? fc.width : 0;
      const orphans = figs().filter((q) => !q.lost && !q.c.isConnected).length, made = figs().length;
      G.__gear.close();
      const pm = await import('./src/render3d/preview.js'), drawn = await pm.portraitOf(s.state.party[0].actor || 'hero_barbarian', null);   // (a portrait: its renderer made)
      const madeP = G.__gl.filter((q) => q.c.className !== 'gl' && !q.c.isConnected).length;
      { const until = performance.now() + 6000 * slow; await sleep(4500); while (performance.now() < until && G.__gl.some((q) => q.c.className !== 'gl' && !q.c.isConnected && !q.lost)) await sleep(250); }   // (its renderer idle 4 s, then let go; polled to 6 s × SLOW, a slow machine's timers late)
      const portraits = G.__gl.filter((q) => q.c.className !== 'gl' && !q.c.isConnected), portraitsLive = portraits.filter((q) => !q.lost).length;
      return { during, back, w0, wAway, wBack, orphans, made, drawn: !!drawn, madeP, portraits: portraits.length, portraitsLive, figsLive: liveFigs().length, kind: s.world.kind };
    }, SLOW);
    check('memory: the character window\'s live figure (its own WebGL context) isn\'t made while a scene change builds, even opened as it loads; it stands once the world has settled; a tab away and back leaves its canvas the size it was; none is left running unowned; closed, it\'s let go; and the portraits\' renderer lets its context go once idle, no page errors',
      r.kind === 'overland' && r.during === 0 && r.back && r.w0 > 0 && r.wAway === r.w0 && r.wBack === r.w0 && r.orphans === 0 && r.figsLive === 0 && r.drawn && r.madeP >= 1 && r.portraitsLive === 0 && errs.length === 0, JSON.stringify(r) + (errs.length ? ' · ' + errs.join(' | ') : ''));
    await ctx.close(); await b.close();
  }
}
// 25. The ending (docs/ember-throne-plan.md §5, T4; src/ui/ending.js): the Vessel's first break plays content/ending.json's
// cards over everything, a line a tap, with no Skip the first time; then the credits (the makers, and the sources read from
// assets/CREDITS.md and src/vendor/README.md), then the card back at Frosthold, whose button sends the company home (the
// sim's finaleHome) and lets the game go on. Replayed from the Journal's end card it can be skipped. All of it text.
{
  const b = await launch(chromium, 'chromium');
  if (b) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }), p = await ctx.newPage(), errs = [];
    p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(`${base}/index.html?dev&notitle&world=off&scene=town&region=heights`);
    await p.waitForFunction(() => !!globalThis.__sim, null, { timeout: 60000 * SLOW });
    await p.evaluate(() => { try { localStorage.removeItem('emberfall.endingSeen'); } catch { /* */ } globalThis.__sim.bus.emit('finale', { first: true }); });
    await p.waitForSelector('#ending.on', { timeout: 10000 * SLOW });
    const first = await p.evaluate(() => ({ h: document.querySelector('#ending h2').textContent, lines: document.querySelectorAll('#ending p.in').length, skip: !!document.querySelector('#ending .skip'), html: /<[a-z]/i.test(document.querySelector('#ending .box').textContent) }));
    const tick0 = await p.evaluate(() => globalThis.__sim.state.tick); await p.waitForTimeout(400); const tick1 = await p.evaluate(() => globalThis.__sim.state.tick);
    let credits = '', after = '';
    for (let i = 0; i < 60 && !after; i++) {
      await p.locator('#ending').click({ position: { x: 195, y: 300 } });
      const t = await p.evaluate(() => ({ credits: !!document.querySelector('#ending .credits'), go: document.querySelector('#ending button.go')?.textContent || '', text: document.querySelector('#ending .box')?.innerText || '' }));
      if (t.credits) credits = t.text; if (t.go) after = t.go;
    }
    await p.locator('#ending button.go').click();
    await p.waitForFunction(() => !document.querySelector('#ending.on'), null, { timeout: 5000 * SLOW }).catch(() => null);
    const tick2 = await p.evaluate(() => globalThis.__sim.state.tick); await p.waitForTimeout(400); const tick3 = await p.evaluate(() => globalThis.__sim.state.tick);
    check('ending: the Vessel broken, its cards over everything, the sim held, a line at a time, no Skip the first time; then the credits (No Studios, the engine, the art, the sound, the type, the code); then home',
      first.h === 'Stop' && first.lines === 1 && !first.skip && !first.html && tick1 === tick0 && /Emberfall/.test(credits) && /No Studios/.test(credits) && /Luminati/.test(credits) && /KayKit/.test(credits) && /preact/.test(credits) && /Thank you for playing/.test(credits) && /Frosthold/.test(after) && tick3 > tick2 && errs.length === 0,
      JSON.stringify({ first, tick0, tick1, tick2, tick3, credits: credits.slice(0, 80), after }) + (errs.length ? ' · ' + errs.join(' | ') : ''));
    await p.evaluate(() => window.dispatchEvent(new CustomEvent('ending-replay')));
    await p.waitForSelector('#ending.on', { timeout: 10000 * SLOW });
    const skip = await p.locator('#ending .skip').count();
    if (skip) await p.locator('#ending .skip').click();
    const last = await p.evaluate(() => document.querySelector('#ending button.go')?.textContent || '');
    await p.locator('#ending button.go').click().catch(() => null);
    check('ending: replayed from the Journal it can be skipped to its last card, which only closes it', skip === 1 && last === 'Close', JSON.stringify({ skip, last }));
    await ctx.close(); await b.close();
  }
}
srv.close();
const ok = results.length > 0 && results.every(Boolean);
console.log(ok ? 'BROWSER_OK' : 'BROWSER_FAIL');
process.exit(ok ? 0 : 1);
