// boss.mjs — the boss balance harness (M5, docs/m5-plan.md §3). Puts a fighter + rogue + cleric at a
// level, in their class kit at that level (common, as roomlv.mjs), into a site's boss hall and lets
// the fight run: did the boss fall, how long, the lowest party HP, downs and Fallen. Trials counted as
// done (their level-6 abilities), as the difficulty contract assumes.
//
//   node tools/balance/boss.mjs <site> <heroLv> [seeds e.g. 1,2,3] [--arpg] [--src dir] [--healer cleric|shaman] [--floor N]   (--healer: who's third, v1.19;
//   --tune hp,atk: every hall boss that much on top of his own (battle.js BOSS_TUNE: a search); --party a,b,c: the three's classes (fighter,mage,cleric: the mage's slows and freezes in play); --floor: the hall on floor N, for a site with a boss on more than one: the Drowned Abbey's 1–3; default the last;
//   --boss id: that boss in the hall in place of its own (one not yet given a hall); --off id,id: those abilities' auto-use off; 'held N %': the share of his fight the boss stood stunned, frozen or knocked down)
import { pathToFileURL } from 'node:url';
import path from 'node:path';
const PERKS = process.argv.includes('--perks'); if (PERKS) process.argv.splice(process.argv.indexOf('--perks'), 1);   // --perks: the hires keep the perks the tavern rolled them (without it: none, as the contract measures)

const args = process.argv.slice(2), hi = args.indexOf('--healer'), HEALER = hi >= 0 ? args.splice(hi, 2)[1] : 'cleric', fi = args.indexOf('--floor'), FLOOR = fi >= 0 ? +args.splice(fi, 2)[1] : 0, si = args.indexOf('--src');
const SRC = si >= 0 ? path.resolve(args.splice(si, 2)[1]) : path.resolve(import.meta.dirname, '../../src');
const load = (f) => import(pathToFileURL(path.join(SRC, f)).href);
const { createSim } = await load('sim/core.js'), { isWalkable } = await load('sim/world.js'), { statsFor } = await load('sim/party.js');
const attrs = await load('sim/attributes.js'), items = await load('sim/items.js');
const oi = args.indexOf('--off'), OFF = oi >= 0 ? args.splice(oi, 2)[1].split(',') : [];   // --off id,id: those abilities' auto-use off for everyone
const bi = args.indexOf('--boss'), BOSS = bi >= 0 ? args.splice(bi, 2)[1] : null;   // --boss id: that boss in the hall in place of its own (a boss not yet given a hall: v1.59's)
const ti = args.indexOf('--tune'), TUNE = ti >= 0 ? args.splice(ti, 2)[1].split(',').map(Number) : null;   // --tune hp,atk: every hall boss this much on top of his own (battle.js BOSS_TUNE), for a search
const ai = args.indexOf('--arpg'), ARPG_ON = ai >= 0 ? (args.splice(ai, 1), true) : false;   // --arpg: the Action-RPG rules on (a PROTOTYPE, sim/arpg.js: the 'arpg' command before the first tick)
const pi = args.indexOf('--party'), PARTY = pi >= 0 ? args.splice(pi, 2)[1].split(',') : null;   // --party fighter,mage,cleric: the three's classes (the mage's slows and freezes measured; default fighter, rogue, the healer)
if (TUNE) { const bt = (await load('sim/battle.js')).BOSS_TUNE; if (bt) { bt.hp = TUNE[0]; bt.atk = TUNE[1]; } }
const [site, HL] = [args[0], +args[1]], seeds = (args[2] || '20260807,777,4242').split(',').map(Number);
if (BOSS) { const { siteOf } = await load('sim/sites.js'), S = siteOf(site), at = FLOOR || Math.max(...Object.keys(S.bosses || { 1: 0 }).map(Number)); S.bosses = { ...(S.bosses || {}), [at]: BOSS }; }

for (const seed of seeds) {
  const t = createSim(seed, undefined, { scene: 'town' }); for (const i of [0, 2]) { t.state.counters.gold = 1e9; t.commands.push({ type: 'hire', idx: i }); t.tick(); } t.state.counters.gold = 0; for (const m of t.state.party) if (!m.main && !PERKS) { m.perks = []; m.hidden = null; }   // (the contract: hires without rolled perks; --perks keeps them)
  const sim = createSim(seed, undefined, { scene: 'dungeon', site });
  sim.state.trials = { fighter: 1, rogue: 1, mage: 1, cleric: 1, shaman: 1, fighter12: 1, rogue12: 1, mage12: 1, cleric12: 1, shaman12: 1, fighter24: 1, rogue24: 1, mage24: 1, cleric24: 1, shaman24: 1 };   // (the class trials done, as the contract assumes; older checkouts ignore it)
  sim.state.party.push(...t.state.party.slice(1).map((m) => ({ ...m })));
  sim.state.party[0].cls = 'fighter'; const want = PARTY || ['fighter', 'rogue', HEALER];
  sim.state.party.forEach((m, i) => { m.cls = want[i]; m.level = HL; m.attrs = null; attrs.autoAllocate(m); m.gear = items.starterKit(m); m.hp = statsFor(m).maxHp; m.mp = undefined; if (OFF.length) m.off = OFF; });
  if (sim.state.trials) for (const c of want) { sim.state.trials[c] = 1; sim.state.trials[c + '12'] = 1; }
  if (ARPG_ON) sim.commands.push({ type: 'arpg', on: true });
  sim.tick();
  while (sim.world.stairsAt && !(FLOOR && sim.state.depth >= FLOOR - 1)) { const d0 = sim.state.depth, s = sim.world.stairsAt, p = sim.state.player; p.x = p.px = s.x + 0.5; p.y = p.py = s.y + 1.5; sim.commands.push({ type: 'harvest', tx: s.x, ty: s.y }); sim.tick(); if (site === 'barrows' && sim.state.depth >= 2) break; if (sim.state.depth === d0) break; }   // (T5: the Ember Pit's stair, shut: the last floor)
  // into the hall: the tile nearest its middle within its largest open stretch (some halls are mostly
  // pools; you walk in along open ground, you don't land in a pocket)
  const L = sim.world.level, r = L.descentRoom, p = sim.state.player, K = (x, y) => x + ',' + y;
  const open = (x, y) => { const c = L.cells.get(K(x, y)); return c && c.kind === 'floor' && c.room === r.id && isWalkable(sim.world, x + 0.5, y + 0.5); };
  const comp = new Map(); let big = -1, bigN = 0;
  for (const [k, c] of L.cells) { if (c.kind !== 'floor' || c.room !== r.id || comp.has(k)) continue; const [x0, y0] = k.split(',').map(Number); if (!open(x0, y0)) continue;
    const id = comp.size ? Math.max(...comp.values()) + 1 : 0, q = [[x0, y0]]; comp.set(k, id);
    for (let h = 0; h < q.length; h++) { const [x, y] = q[h]; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nk = K(x + dx, y + dy); if (!comp.has(nk) && open(x + dx, y + dy)) { comp.set(nk, id); q.push([x + dx, y + dy]); } } }
    if (q.length > bigN) { bigN = q.length; big = id; } }
  let best = null, bd = 1e9;
  for (const [k, id] of comp) { if (id !== big) continue; const [x, y] = k.split(',').map(Number); const d = Math.hypot(x - r.cx, y - r.cy); if (d < bd) { bd = d; best = [x, y]; } }
  p.x = p.px = best[0] + 0.5; p.y = p.py = best[1] + 0.5;
  // the company walks in together: each companion on an open tile of the same stretch, beside the hero
  const beside = [...comp].filter(([, id]) => id === big).map(([k]) => k.split(',').map(Number)).filter(([x, y]) => (x !== best[0] || y !== best[1])).sort((a, c) => Math.hypot(a[0] - best[0], a[1] - best[1]) - Math.hypot(c[0] - best[0], c[1] - best[1]));
  sim.state.party.forEach((m, i) => { if (i) { const [x, y] = beside[i * 2 - 1] || best; m.x = m.px = x + 0.5; m.y = m.py = y + 0.5; } });
  let fell = false, defeat = false, downs = 0, fallen = 0, low = 1, calls = 0, mech = 0;
  let who = ''; sim.bus.on('bossWave', (e) => { who = e.id; }); sim.bus.on('bossDown', () => { fell = true; }); sim.bus.on('defeat', () => { defeat = true; }); sim.bus.on('bossCall', () => calls++);
  for (const k of ['bossChutes', 'bossMud', 'bossCage', 'bossVespers', 'bossFlood', 'bossSwarm', 'bossKindle']) sim.bus.on(k, () => mech++);
  // (v1.154) Highmarch's: the Champion's wall, Lucan's songs (broken or sung through, and how many they stood up)
  let walls = 0, songs = 0, broke = 0, raised = 0, glance = 0; sim.bus.on('bossWall', () => walls++); sim.bus.on('bossSing', () => songs++);
  sim.bus.on('bossCanticle', (e) => { if (e.broken) broke++; else raised += e.reached.length; }); sim.bus.on('combat', (c) => { if (c.t === 'glance') glance++; });
  let marks = 0; sim.bus.on('bossMark', (e) => { if (e.landed) marks++; });   // (v1.167: the Reeve's Clerk's marks landed)
  let rootsN = 0, rooted = 0, cagesOpen = 0; sim.bus.on('bossRoots', (e) => { if (e.landed) { rootsN++; rooted += e.tids.length; } }); sim.bus.on('bossCage', (e) => { if (e.opened) cagesOpen++; });   // (G5: the Warden's rings and who they held; the Reeve's cages opened)
  let cornices = 0, cornHit = 0; sim.bus.on('bossCornice', (e) => { if (e.landed) { cornices++; cornHit += e.tids.length; } });   // (H2: the rearguard's cornice landed, and who it knocked down)
  let woke = 0; sim.bus.on('bossChoir', (e) => { if (e.landed) woke += e.wake.length; });   // (H3: the Glass Prior's choir, how many of the eight stepped out)
  let stood = 0, lampAt = '', attns = 0, attnHeld = 0, shared = 0; sim.bus.on('bossStanding', (e) => { if (e.landed) stood++; }); sim.bus.on('bossLampDown', (e) => { lampAt = e.landed ? `${lampAt} ${Math.round(sim.state.t - t0)}s` : e.why; });
  sim.bus.on('bossAttention', (e) => { if (e.landed) { attns++; attnHeld += e.rooted.length; } }); sim.bus.on('combat', (c) => { if (c.t === 'shared') shared += c.amount; });   // (H4: the guard-lamp's guard stood up again, when its chain came down; the Legate's calls and who they held)   // (H3: the Glass Prior's choir, how many of the eight stepped out)
  // (T3) the Vessel's: when each phase began (s into the fight), the ranks fed, the verse's tries and breaks, Lucan's downs, the lanes
  const ph = {}, vs = { fed: 0, tries: 0, broke: 0, flames: 0, ldown: 0 }; const at = () => Math.round(sim.state.t - t0);
  sim.bus.on('bossKindlerIn', (e) => { if (e.walking) ph.p2 = at(); }); sim.bus.on('bossVerse', (e) => { if (e.start) { vs.tries++; if (!ph.p3) ph.p3 = at(); } if (e.broken) vs.broke++; });
  sim.bus.on('bossVerseDone', () => { ph.p4 = at(); }); sim.bus.on('bossFed', () => vs.fed++); sim.bus.on('bossFlame', () => vs.flames++);
  let beads = 0, beadMen = 0; sim.bus.on('bossBeads', (e) => { if (e.landed) { beads++; if (e.tid !== null) beadMen++; } });   // (G4: the Tally's beads moved, and the clerks out of the frame for them)
  let loads = 0, loadHits = 0; sim.bus.on('tellLand', (e) => { if (e.kind === 'load') { loads++; loadHits += e.hit; } });   // (the Foreman's, v1.124: how many fell, how many found somebody)
  sim.bus.on('combat', (c) => { if (c.t === 'down') downs++; }); sim.bus.on('fallen', () => fallen++);
  const hurt = {}; if (process.env.HURT) sim.bus.on('combat', (c) => { if (c.t === 'hit' && c.party) hurt[c.boss ? 'boss' : c.src || '?'] = (hurt[c.boss ? 'boss' : c.src || '?'] || 0) + c.amount; });   // HURT=1: damage taken by the party, by its source
  const dealt = {}; if (process.env.DMG) sim.bus.on('combat', (c) => { if (c.t === 'hit' && !c.party) dealt[c.src] = (dealt[c.src] || 0) + c.amount; });   // DMG=1: damage a second by member
  let bossHp = 1, bossT = 0, heldT = 0; sim.bus.on('bossWave', () => {}); const bossLeft = () => { const b = (sim.world.enemies || []).find((e) => e.boss); if (b) { bossHp = b.hp / b.maxHp; if (b.hp > 0 && !b.dead) { bossT += 0.05; if (b.stun > 0 || b.frozen > 0 || b.knocked > 0) heldT += 0.05; } } };   // (held: the share of his fight a stun, freeze or knockdown held him, v1.55)
  const frac = () => { let a = 0, b = 0; for (const m of sim.state.party) { if (m.fallen) continue; a += m.down ? 0 : m.hp; b += statsFor(m).maxHp; } return a / b; };
  const t0 = sim.state.t, hall = sim.world.roomLevels.get(r.id);
  for (let i = 0; i < 20 * 300 && !fell && !defeat; i++) { sim.tick(); if (!defeat) { low = Math.min(low, frac()); bossLeft(); }
    if (process.env.TRACE && i % 60 === 0 && !defeat) console.log('  ', (i / 20).toFixed(0) + 's', 'foes', (sim.world.enemies || []).filter((e) => e.hp > 0).map((e) => `${e.kind}${e.boss ? '*' : ''}:${Math.round(100 * e.hp / e.maxHp)}%@${e.x.toFixed(0)},${e.y.toFixed(0)}`).join(' '), '| party', sim.state.party.map((m) => `${m.cls}:${m.down ? 'D' : Math.round(100 * m.hp / statsFor(m).maxHp) + '%'}@${(m.x || 0).toFixed(0)},${(m.y || 0).toFixed(0)}`).join(' ')); }
  console.log(`${ARPG_ON ? '[arpg] ' : ''}${site} ${who || '(no boss)'} hall L${hall} · party L${HL} seed ${seed}: ${fell ? 'BOSS DOWN' : defeat ? `DEFEAT (boss at ${Math.round(bossHp * 100)}%)` : 'still fighting'} ${(sim.state.t - t0).toFixed(0)}s · lowest ${Math.round(low * 100)}% · downs ${downs} · fallen ${fallen}${calls ? ' · calls ' + calls : ''}${mech ? ' · mechanic ×' + mech : ''}${loads ? ` · loads ${loadHits}/${loads} hit` : ''}${heldT ? ` · held ${Math.round(100 * heldT / Math.max(0.05, bossT))} %` : ''}${walls ? ` · walls ${walls}` : ''}${songs ? ` · songs ${songs} (broken ${broke}, raised ${raised})` : ''}${glance ? ` · glanced ${glance}` : ''}${marks ? ` · marks ${marks}` : ''}${beads ? ` · beads ${beads} (${beadMen} out)` : ''}${rootsN ? ` · roots ${rootsN} (held ${rooted})` : ''}${cagesOpen ? ` · cages opened ${cagesOpen}` : ''}${cornices ? ` · cornice ${cornices} (down ${cornHit})` : ''}${woke ? ` · choir woke ${woke}` : ''}${lampAt ? ` · chain down ${lampAt} · stood ${stood} · shared ${shared}` : ''}${attns ? ` · attention ${attns} (held ${attnHeld})` : ''}${vs.flames ? ` · phases 2@${ph.p2 ?? '-'}s 3@${ph.p3 ?? '-'}s dark@${ph.p4 ?? '-'}s · fed ${vs.fed} · verse ${vs.tries} (broken ${vs.broke}) · lanes ${vs.flames}` : ''}`);
  if (process.env.HURT) console.log('  taken', Object.entries(hurt).map(([k, v]) => `${k} ${Math.round(v)}`).join(' · '));
  if (process.env.DMG) console.log('  dps', Object.entries(dealt).map(([k, v]) => `${k} ${(v / Math.max(1, sim.state.t - t0)).toFixed(1)}`).join(' · '));
}
