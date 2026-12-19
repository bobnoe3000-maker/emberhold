// dreads.mjs — the Lampdream's dreads headless (a PROTOTYPE: docs/dream-region-proposal.md). The right party (fighter,
// rogue, cleric) at a level in a room of the Old Barrows at that level, its waves one dread kind alone (a family made here,
// as the Stage's), or the Last Word in the floor's hall; for each: waves held, its tells started and landed, the party's
// hits from them, the lowest health, downs, and the tells' own (MP drained, members hushed, pulled, knocked, echoes risen).
//   node tools/balance/dreads.mjs [--lv 12] [--secs 120] [--seeds 3] [--kinds wickwife,sheeted,hush,opendoor,boss]
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const LV = +opt('lv', 12), SECS = +opt('secs', 120), SEEDS = +opt('seeds', 3), KINDS = opt('kinds', 'wickwife,sheeted,hush,opendoor,boss').split(',');
const { createSim } = await import('../../src/sim/core.js'), { FAMILIES } = await import('../../src/sim/battle.js'), { statsFor } = await import('../../src/sim/party.js');
const { starterKit } = await import('../../src/sim/items.js'), { autoAllocate } = await import('../../src/sim/attributes.js'), { isWalkable } = await import('../../src/sim/world.js'), { siteOf } = await import('../../src/sim/sites.js');
for (const kind of KINDS) {
  const sum = { won: 0, waves: 0, tells: 0, landed: 0, hit: 0, low: 0, downs: 0, mp: 0, hushed: 0, knocked: 0, echoes: 0, t: 0 };
  for (let seed = 1; seed <= SEEDS; seed++) {
    const town = createSim(seed, undefined, { scene: 'town' }); for (const i of [1, 3]) { town.state.counters.gold = 1e9; town.commands.push({ type: 'hire', idx: i }); town.tick(); }
    const sim = createSim(seed, undefined, { scene: 'dungeon', site: 'barrows' });
    sim.state.trials = { fighter: 1, rogue: 1, cleric: 1, fighter12: 1, rogue12: 1, cleric12: 1 };
    sim.state.party.push(...town.state.party.slice(1).map((m) => ({ ...m })));
    for (const m of sim.state.party) { m.level = LV; m.attrs = null; autoAllocate(m); m.gear = starterKit(m); m.hp = statsFor(m).maxHp; m.mp = statsFor(m).maxMp; }
    const L = sim.world.level, boss = kind === 'boss';
    if (boss) { const S = siteOf(sim.world.site); S.bosses = { ...(S.bosses || {}), [(sim.world.depth || 0) + 1]: 'the_last_word' }; }
    const r = boss ? L.descentRoom : L.rooms.find((q) => q !== L.entrance && q !== L.descentRoom) || L.rooms[1];
    sim.world.roomLevels.set(r.id, LV);
    if (!boss) { /** @type {any} */ (FAMILIES).__dread = { melee: [kind, kind], ranged: [kind, kind], elite: kind, undead: () => false }; r.family = '__dread'; }
    const p = sim.state.player; let best = null, bd = 1e9;
    for (const [k, c] of L.cells) { if (c.kind !== 'floor' || c.room !== r.id) continue; const [x, y] = k.split(',').map(Number); const d = Math.hypot(x - r.cx, y - r.cy); if (d < bd && isWalkable(sim.world, x + 0.5, y + 0.5)) { bd = d; best = [x, y]; } }
    p.x = p.px = best[0] + 0.5; p.y = p.py = best[1] + 0.5;
    let waves = 0, tells = 0, landed = 0, hit = 0, low = 1, downs = 0, def = false, won = false, echoes = 0, hushed = 0, knocked = 0, mp = 0;
    sim.bus.on('wave', (d) => { if (d.cleared) waves++; });
    sim.bus.on('dread', (e) => { if (e.t === 'tell') tells++; if (e.t === 'echoes') echoes += e.reached.length; });
    sim.bus.on('tellLand', (e) => { landed++; hit += e.hit; if (e.kind === 'sweep') mp += e.hit; });   // (the snip's: each one struck drained)
    sim.bus.on('combat', (c) => { if (c.t === 'down') downs++; });
    sim.bus.on('defeat', () => (def = true)); sim.bus.on('bossDown', () => (won = true));
    const frac = () => { let a = 0, b = 0; for (const m of sim.state.party) { a += m.down ? 0 : m.hp; b += statsFor(m).maxHp; } return a / b; };
    for (let t = 0; t < 20 * SECS && !def && !(boss && won); t++) {
      const before = sim.state.party.map((m) => [m.mp, m.hushed || 0, m.knocked || 0]);
      sim.tick(); if (sim.world.enemies.length) low = Math.min(low, frac());
      sim.state.party.forEach((m, i) => { const [, h0, k0] = before[i]; if ((m.hushed || 0) > h0 + 0.5) hushed++; if ((m.knocked || 0) > k0 + 0.3) knocked++; });
    }
    Object.assign(sum, { won: sum.won + (boss ? +won : +!def), waves: sum.waves + waves, tells: sum.tells + tells, landed: sum.landed + landed, hit: sum.hit + hit, low: sum.low + low, downs: sum.downs + downs, mp: sum.mp + mp, hushed: sum.hushed + hushed, knocked: sum.knocked + knocked, echoes: sum.echoes + echoes, t: sum.t + sim.state.t });
  }
  const n = SEEDS, f = (v) => (v / n).toFixed(1), boss = kind === 'boss';
  console.log(`${kind.padEnd(9)} lv ${LV}: ${boss ? 'won' : 'held'} ${sum.won}/${n} · ${f(sum.t)} s · waves ${f(sum.waves)} · tells ${f(sum.tells)} (landed ${f(sum.landed)}, ${f(sum.hit)} hits) · lowest ${Math.round((100 * sum.low) / n)} % · downs ${f(sum.downs)} · drained ${f(sum.mp)} · hushed ${f(sum.hushed)} · knocked ${f(sum.knocked)} · echoes ${f(sum.echoes)}`);
}
