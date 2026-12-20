// roomlv.mjs — the room-level balance harness (AGENTS.md rule 6). Puts a party of a given
// level in a room of a given level and lets it autobattle, reporting HP cost per wave.
//
//   node tools/balance/roomlv.mjs <secs> <roomLv> <heroLv> [hires e.g. 0,2] [seed] [--arpg] [--rules k=v,…] [--src dir] [--site id] [--no-trials] [--hero cls] [--rogue base] [--perks keep|a,b/c,d] [--fresh] [--up N] [--size small|medium|large] [--floor N] [--part id] [--off id,id] [--born m,g,f,fo] [--trait id,id] [--look actor]
//
// Every member is on its class's recommended build (attributes.js) and wears its class kit at its
// level (common), so the numbers compare with the class-table curve (gear carries a real share of
// power since 2026-09-30: a level-1 kit on a level-6 hero measures the kit, not the level).
// --src points at another checkout's src/ for before/after runs. --part id fights in that authored room (plans.js), its own
// family. --site fights in that site's first
// fighting room, against its family (sim/sites.js; default the Old Barrows). The class trials count as
// done (the contract's assumption, M5). --floor N fights on that floor (it walks down the stairs); the Old Barrows'
// default is 2, the Long Gallery, where the Ashbound the contract is measured against are (since v1.48 floor 1 is the
// Redhand's dig), any other site's 1; with the Vale's authored floors (2026-11-02) the Barrows' is 1, the Breach, where
// the dead stand up: a large room that isn't a hall. --no-trials measures a company that hasn't done them yet.
// --hero makes the main character that class (default the knight); --rogue arms every rogue with that
// weapon base instead of the dagger (huntbow, longbow, handbow, heavybow: a two-handed one frees the off-hand).
import { pathToFileURL } from 'node:url';
import path from 'node:path';
// --fresh: hires at their hire level (half the hero's), not the hero's. --up N: everyone's kit at the smith's +N.
// --perks keep: the hires keep the perks the tavern rolled them; --perks a,b/c,d: the first hire fights
// with a and b, the second with c and d (companions.js ids). Without it, no perks: the contract's runs.
const pki = process.argv.indexOf('--perks'), PERKS = pki >= 0 ? process.argv.splice(pki, 2)[1] : null;
const GIVE = PERKS && PERKS !== 'keep' ? PERKS.split('/').map((s) => s.split(',').filter(Boolean)) : null;

const args = process.argv.slice(2), si = args.indexOf('--src');
const SRC = si >= 0 ? path.resolve(args.splice(si, 2)[1]) : path.resolve(import.meta.dirname, '../../src');
const ti = args.indexOf('--site'), SITE = ti >= 0 ? args.splice(ti, 2)[1] : 'barrows';
const pti = args.indexOf('--part'), PART = pti >= 0 ? args.splice(pti, 2)[1] : '';   // (--part id: fight in that authored room, plans.js: the Keep's old_cellars, the Barrows' the_cutting)
const fl = args.indexOf('--floor'), FLOOR_ARG = fl >= 0 ? +args.splice(fl, 2)[1] : null;
// --size small|medium|large: fight in the first room of that size (level.js ROOM_SIZES); large by default, the contract's arena (an older checkout's rooms have no size: its first room)
const zi = args.indexOf('--size'), SIZE = zi >= 0 ? args.splice(zi, 2)[1] : 'large';
const ni = args.indexOf('--no-trials'), TRIALS = ni >= 0 ? (args.splice(ni, 1), {}) : { fighter: 1, rogue: 1, mage: 1, cleric: 1, shaman: 1, fighter12: 1, rogue12: 1, mage12: 1, cleric12: 1, shaman12: 1, fighter24: 1, rogue24: 1, mage24: 1, cleric24: 1, shaman24: 1 };
const hi = args.indexOf('--hero'), HERO = hi >= 0 ? args.splice(hi, 2)[1] : null;
const ri = args.indexOf('--rogue'), ROGUE = ri >= 0 ? args.splice(ri, 2)[1] : null;
// --fresh: the hires fight at the level they're hired at (half the hero's, rounded up: GDD §6.2 v1.11), not
// levelled up to the hero's as the contract measures them; with their kit at that level
const fi = args.indexOf('--fresh'), FRESH = fi >= 0 ? (args.splice(fi, 1), true) : false;
// --up N: every member's kit at the smith's +N (items.js UP_STEP a step on the base stats)
const ui = args.indexOf('--up'), UP = ui >= 0 ? +args.splice(ui, 2)[1] : 0;
// --off id,id: those abilities' auto-use off for every member (to weigh one skill against the party without it)
const oi = args.indexOf('--off'), OFF = oi >= 0 ? args.splice(oi, 2)[1].split(',') : [];
// --loadout id,id,…: the abilities a member of the class they're from takes into the fight (up to four, in its priority
// order: skills.js inPlay), in place of its first four; so a fifth (Vault, the fighter's) can be measured
const li = args.indexOf('--loadout'), LOADOUT = li >= 0 ? args.splice(li, 2)[1].split(',') : null;
// --born m,g,f,fo: the hero born with those (a roll's six attribute points, GDD §6.1 v1.64: might, grit, finesse, focus);
// --trait id,id: the hero born with those perks (a roll's trait). Without them: the class table, the contract's runs.
const bi = args.indexOf('--born'), BORN = bi >= 0 ? args.splice(bi, 2)[1].split(',').map(Number) : null;
const tri = args.indexOf('--trait'), TRAIT = tri >= 0 ? args.splice(tri, 2)[1].split(',') : null;
// --look actor: the hero in that look, with its own kit where it has one (items.js STARTER_LOOK: the Barbarian's furs, GDD v1.65)
const lki = args.indexOf('--look'), LOOK = lki >= 0 ? args.splice(lki, 2)[1] : null;
// --arpg: the Action-RPG rules on (a PROTOTYPE, sim/arpg.js, docs/arpg-motion-proposal.md §7): the 'arpg' command, as the
// page sends it from the menu's Developer → Prototypes, before the first tick
// --rules k=v,k=v: the rules on with those of sim/arpg.js ARPG's numbers changed (a search: tokens=3,foeAtk=1.1)
const ai = args.indexOf('--arpg'), rui = args.indexOf('--rules'), RULES = rui >= 0 ? args.splice(rui, 2)[1] : null, ARPG_ON = ai >= 0 ? (args.splice(ai, 1), true) : !!RULES;
const load = (f) => import(pathToFileURL(path.join(SRC, f)).href);
const { createSim } = await load('sim/core.js'), { isWalkable } = await load('sim/world.js'), { statsFor } = await load('sim/party.js');
const attrs = await load('sim/attributes.js').catch(() => null);
const items = await load('sim/items.js').catch(() => null);
const skillsMod = await load('sim/skills.js').catch(() => null);

const [secs, RL, HL] = args.slice(0, 3).map(Number), hire = (args[3] || '').split(',').filter(Boolean).map(Number), seed = +(args[4] || 20260807);
const s = createSim(seed, undefined, { scene: 'town' }); for (const i of hire) { s.state.counters.gold = 1e9; s.commands.push({ type: 'hire', idx: i }); s.tick(); } s.state.counters.gold = 0; s.state.party.slice(1).forEach((m, i) => { if (PERKS !== 'keep') { m.perks = GIVE ? GIVE[i] || [] : []; m.hidden = null; } });   // (the contract: hires without perks)
// the Old Barrows' default floor: 2, the Long Gallery, in a checkout with three generated floors; 1, the Breach, in one with
// the Vale's authored floors (2026-11-02, plans.js: the dead stand up from the Breach on, a large room that isn't a hall)
const planned = await load('sim/plans.js').then((m) => !!m.PLANS).catch(() => false);
const FLOOR = FLOOR_ARG ?? (SITE === 'barrows' && !planned ? 2 : 1);
const sim = createSim(seed, undefined, { scene: 'dungeon', site: SITE }); sim.state.trials = TRIALS;   // (older checkouts ignore it)
while (sim.state.depth < FLOOR - 1) { const t = sim.world.stairsAt, q = sim.state.player; q.x = q.px = t.x + 0.5; q.y = q.py = t.y + 1.5; sim.commands.push({ type: 'harvest', tx: t.x, ty: t.y }); sim.tick(); }
sim.state.party.push(...s.state.party.slice(1).map((m) => ({ ...m })));
if (HERO) sim.state.party[0].cls = HERO;
if (BORN) sim.state.party[0].born = { might: BORN[0], grit: BORN[1], finesse: BORN[2], focus: BORN[3] };
if (TRAIT) sim.state.party[0].perks = TRAIT;
if (LOOK) sim.state.party[0].actor = LOOK;
for (const m of sim.state.party) {
  m.level = FRESH && !m.main ? Math.max(1, Math.ceil(HL / 2)) : HL; if (attrs) { m.attrs = null; attrs.autoAllocate(m); } if (items && items.starterKit) m.gear = items.starterKit(m); if (UP) for (const it of Object.values(m.gear || {})) if (it) it.up = UP;
  if (ROGUE && m.cls === 'rogue') { m.gear.weapon = items.makeItem(ROGUE, HL, 'common', { uid: m.id + ':bow' }); if (items.isTwoHanded(m.gear.weapon)) m.gear.off = null; }
  m.hp = statsFor(m).maxHp; m.mp = undefined;
  if (OFF.length) m.off = [...(m.off || []), ...OFF];
  if (LOADOUT && skillsMod && LOADOUT.every((id) => (skillsMod.SKILLS[m.cls] || []).some((q) => q.id === id))) m.loadout = LOADOUT;
}
// (a room of the size that isn't the floor's hall: an authored floor's last room is its boss's, a fight of its own)
const L = sim.world.level, r = (PART && L.rooms.find((q) => q.part === PART)) || L.rooms.find((q) => q !== L.entrance && !(L.plan && q === L.descentRoom) && (!q.size || q.size === SIZE)) || L.rooms.find((q) => q !== L.entrance), p = sim.state.player; sim.world.roomLevels.set(r.id, RL);
{ let best = null, bd = 1e9; for (const [k, c] of L.cells) { if (c.kind !== 'floor' || c.room !== r.id) continue; const [x, y] = k.split(',').map(Number); const d = Math.hypot(x - r.cx, y - r.cy); if (d < bd && isWalkable(sim.world, x + 0.5, y + 0.5)) { bd = d; best = [x, y]; } } p.x = p.px = best[0] + 0.5; p.y = p.py = best[1] + 0.5; }
const frac = () => { let a = 0, b = 0; for (const m of sim.state.party) { if (m.fallen) continue; a += m.down ? 0 : m.hp; b += statsFor(m).maxHp; } return a / b; };
let def = false, low = 1, start = 1, fallen = 0; const costs = [], lows = [];
sim.bus.on('wave', (d) => { if (d.cleared) { costs.push(start - low); lows.push(low); } else { low = start = frac(); } });
let downs = 0; sim.bus.on('combat', (c) => { if (c.t === 'down') downs++; });
// SKILLS=1: each ability's casts where it landed, and the foes (or allies) each reached on average
const casts = {}; if (process.env.SKILLS) sim.bus.on('skill', (e) => { if (e.at !== 'land') return; const c = casts[e.id] || (casts[e.id] = { n: 0, reach: 0 }); c.n++; c.reach += (e.reached || []).length; });
sim.bus.on('defeat', () => (def = true));
// DMG=1: damage dealt and taken by each party member, and how much of the fight each spent shooting / swinging
const dealt = {}, taken = {}; if (process.env.DMG) sim.bus.on('combat', (c) => { if (c.t !== 'hit') return; if (c.party) { const m = sim.state.party.find((q) => Math.abs(q.x - c.x) < 0.01 && Math.abs(q.y - c.y) < 0.01); if (m) taken[m.cls] = (taken[m.cls] || 0) + c.amount; } else dealt[c.src] = (dealt[c.src] || 0) + c.amount; }); sim.bus.on('fallen', () => fallen++);
// MP=1: each member's mana in the fight (the owner, 2026-11-15: "mana and mana regen dont seem to be in gameplay"): its mean
// share of the pool, the share of fight time it couldn't pay for its cheapest ability in play, casts a minute; MPINF=1: every
// member's MP kept full, so a run with it against one without says what mana holds back
const mpOf = {}, inF = () => sim.world.enemies.some((e) => !e.dead && e.hp > 0);
const cheapest = (m) => { const l = skillsMod && skillsMod.inPlay ? skillsMod.inPlay(m, sim.state.trials) : []; return l.length ? Math.min(...l.map((q) => q.mp)) : 0; };
if (process.env.MP) sim.bus.on('skill', (e) => { if (e.at !== 'land' || !sim.state.party.some((q) => q.id === e.by)) return; (mpOf[e.cls] ||= { n: 0, t: 0, sum: 0, short: 0, casts: 0 }).casts++; });   // (a cast where it landed: one a cast)
// PACK=1: how the foes stand and strike (docs/arpg-motion-proposal.md §7, phase 4's targets), sampled every 0.5 s of the
// fight: pairs of foes within 0.9 tiles of each other (the most in one sample, the share of samples with one or more, with
// two or more), the most other foes within 0.9 of one foe, the melee foes mid-swing at one member at once (the most, the
// mean where any are), the ranged foes' distance to the nearest member (mean, the share inside 3.5), the share of melee
// foes' samples spent waiting on a token, and the rules' events
const pk = { n: 0, pairs: 0, p1: 0, p2: 0, crowd: 0, sw: 0, swSum: 0, swN: 0, rd: 0, rn: 0, rin: 0, melee: 0, wait: 0, ev: {} };
if (process.env.PACK) sim.bus.on('combat', (c) => { if (c.t === 'stagger' || c.t === 'alert' || c.t === 'cut') pk.ev[c.t] = (pk.ev[c.t] || 0) + 1; });
const packSample = () => {
  const up = sim.world.enemies.filter((e) => e.hp > 0 && !e.dead && !(e.spawn > 0) && !e.idle && !e.inert && !e.rival); if (!up.length) return;
  const mem = sim.state.party.filter((m) => !m.down && !m.fallen); let pairs = 0, crowd = 0;
  for (let i = 0; i < up.length; i++) { let c = 0; for (let j = 0; j < up.length; j++) { if (i === j) continue; if (Math.hypot(up[i].x - up[j].x, up[i].y - up[j].y) < 0.9) { c++; if (j > i) pairs++; } } crowd = Math.max(crowd, c); }
  pk.n++; pk.pairs = Math.max(pk.pairs, pairs); if (pairs >= 1) pk.p1++; if (pairs >= 2) pk.p2++; pk.crowd = Math.max(pk.crowd, crowd);
  for (const m of mem) { const n = up.filter((e) => !e.bolt && !e.boss && e.act > 0 && e.aim === m).length; pk.sw = Math.max(pk.sw, n); if (n) { pk.swSum += n; pk.swN++; } }
  for (const e of up) { if (!e.bolt && !e.boss) { pk.melee++; if (e.waitT > 0) pk.wait++; } }   // (arpg.js: a melee foe waiting on a token)
  for (const e of up) { if (!e.bolt || e.boss || !mem.length) continue; const d = Math.min(...mem.map((m) => Math.hypot(m.x - e.x, m.y - e.y))); pk.rd += d; pk.rn++; if (d < 3.5) pk.rin++; }
};
if (RULES) { const { ARPG } = await load('sim/arpg.js'); for (const kv of RULES.split(',')) { const [k, v] = kv.split('='); if (k in ARPG) ARPG[k] = +v; } }
if (ARPG_ON) sim.commands.push({ type: 'arpg', on: true });
for (let t = 0; t < 20 * secs && !def; t++) {
  sim.tick(); if (sim.world.enemies.length) low = Math.min(low, frac());
  if (process.env.PACK && t % 10 === 0) packSample();
  if (process.env.MPINF) for (const m of sim.state.party) if (!m.down && !m.fallen) m.mp = statsFor(m).maxMp;
  if (process.env.MP && inF()) for (const m of sim.state.party) { if (m.down || m.fallen) continue; const o = (mpOf[m.cls] ||= { n: 0, t: 0, sum: 0, short: 0, casts: 0 }); o.t++; o.sum += m.mp / statsFor(m).maxMp; if (m.mp < cheapest(m)) o.short++; }
}
if (process.env.MP) console.log('  mana', Object.entries(mpOf).map(([k, o]) => `${k}: mean ${Math.round(100 * o.sum / Math.max(1, o.t))} % · short ${Math.round(100 * o.short / Math.max(1, o.t))} % of the fight · ${(o.casts / Math.max(1e-9, o.t / 20 / 60)).toFixed(1)} casts/min`).join(' | '));
const avg = (a) => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length);
console.log(`${ARPG_ON ? '[arpg] ' : ''}${SITE === 'barrows' ? '' : SITE + ' '}${GIVE ? `{${GIVE.map((g) => g.join('+') || '-').join(' / ')}} ` : ''}${HERO || ROGUE ? `[${sim.state.party.map((m) => m.cls + (m.cls === 'rogue' ? ':' + m.gear.weapon.base : '')).join(' ')}] ` : ''}room L${RL} hero L${HL}${hire.length ? ' +' + hire.length : ''}: ${def ? 'DEFEAT' : 'held'} ${sim.state.t.toFixed(0)}s · ${costs.length} waves · end lv ${sim.state.party.map((m) => m.level).join('/')} · cost/wave first10 ${Math.round(100 * avg(costs.slice(0, 10)))}% · lowest ${Math.round(100 * Math.min(1, ...lows))}% · downs ${downs} · fallen ${fallen} · gold ${sim.state.counters.gold}`);
if (process.env.DMG) console.log('  dealt', JSON.stringify(dealt), '· taken', JSON.stringify(taken));
if (process.env.PACK) { const pc = (a) => (100 * a / Math.max(1, pk.n)).toFixed(1); console.log(`  pack${ARPG_ON ? ' (arpg)' : ''}: ${pk.n} samples · foe pairs within 0.9: most ${pk.pairs}, ≥1 in ${pc(pk.p1)} %, ≥2 in ${pc(pk.p2)} % · most within 0.9 of one foe ${pk.crowd} · melee mid-swing at one member: most ${pk.sw}, mean ${(pk.swSum / Math.max(1, pk.swN)).toFixed(2)} · ranged foes' nearest member ${(pk.rd / Math.max(1, pk.rn)).toFixed(1)} tiles, inside 3.5 ${Math.round(100 * pk.rin / Math.max(1, pk.rn))} % · melee foes waiting on a token ${(100 * pk.wait / Math.max(1, pk.melee)).toFixed(1)} % · ${Object.entries(pk.ev).map(([k, v]) => `${k} ${v}`).join(' · ') || 'no rule events'}`); }
if (process.env.SKILLS) console.log('  casts', Object.entries(casts).map(([id, c]) => `${id} ${c.n}${c.reach ? ` (${(c.reach / c.n).toFixed(1)} each)` : ''}`).join(' · '));
