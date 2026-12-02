// The forge and the shop (GDD §8 v1.13, sim/smith.js): upgrades +1…+5 on base stats for gold, cinders and
// (no wood or stone since v1.75); a reforge rerolls one affix into a different kind, the same for everyone;
// salvage gives back half an upgrade's cinders; the shop's day stock, selling and buying back; cinders from
// elites and bosses; every command checked (the town, the purse, the bag) and kept in the save.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSim } from '../src/sim/core.js';
import { makeItem, itemStats, UP_MAX } from '../src/sim/items.js';
import { upgradeCost, reforgeCost, salvageOf, sellPrice, buyPrice, shopStock, UP_GOLD, UP_CINDERS, BUYBACK_N, cindersIn } from '../src/sim/smith.js';
import { UP_CINDERS_V114 } from '../src/sim/items.js';
import { ELITE_CINDERS, BOSS_CINDERS } from '../src/sim/battle.js';

const SEED = 20260807;
const town = (gold = 1e6) => { const s = createSim(SEED, undefined, { scene: 'town' }); Object.assign(s.state.counters, { gold, embers: 500, wood: 500, stone: 500 }); s.tick(); return s; };
const run = (s, cmd) => { s.commands.push(cmd); s.tick(); };
const refusals = (s) => { const r = []; s.bus.on('refused', (e) => r.push(e.reason)); return r; };
let offerN = 0;
/** a piece of gear in the bag to give up for an upgrade (v1.114) @returns {string} its uid */
const offer = (s, r = 'common', base = 'ring', ilv = 6) => { const it = makeItem(base, ilv, r, { uid: 'offer' + ++offerN, aff: r === 'common' ? undefined : [['hp', 3]] }); s.state.bag.push(it); return it.uid; };

test('an upgrade: +20 % a step on the base stats and +10 % on the traits to +5 (v1.76), +9 worth 1.5× +5 (v1.114); its price by step in gold, cinders and a piece of gear', () => {
  const it = makeItem('sword', 6, 'fine', { uid: 'x', aff: [['crit', 2]] }), base = itemStats(it);
  const at5 = itemStats({ ...it, up: 5 }), at9 = itemStats({ ...it, up: 9 });
  assert.ok(at5.atk > base.atk && Math.abs(at5.atk - it.st.atk * 2) <= 1, `${base.atk} → ${at5.atk} (×2 at +5)`);
  assert.equal(at5.crit, Math.round(((it.st.crit ? Math.round(it.st.crit * 2) : 0) + 2 * 1.5) * 10) / 10, 'the base crit ×2, the trait\'s 2 ×1.5');
  assert.ok(Math.abs(at9.atk - it.st.atk * 2.5) <= 1, `${at9.atk}: ×2.5 at +9 (+150 %, 1.5× +5's +100 %)`);
  assert.equal(UP_MAX, 9);
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6, 7, 8].map((up) => upgradeCost({ ...it, up })), [0, 1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({ gold: UP_GOLD[n] * 6, cinders: UP_CINDERS[n] })));
  assert.equal(upgradeCost({ ...it, up: UP_MAX }), null);
  const s = town(), w = s.state.party[0].gear.weapon, C = s.state.counters, g0 = C.gold, c0 = C.embers, o = offer(s);
  run(s, { type: 'upgrade', uid: w.uid, offer: o });
  assert.equal(g0 - C.gold, UP_GOLD[0] * w.ilv); assert.equal(c0 - C.embers, UP_CINDERS[0]); assert.ok(!s.state.bag.some((q) => q.uid === o), 'the piece given up is spent');
  assert.equal(C.wood, 500); assert.equal(C.stone, 500, 'no wood or stone taken');
});

test('the cinders climb with the step (v1.174, the owner: "at least 2x at +5 and 3x at 9"); salvage pays back half of what a piece took, an old piece at the prices it was upgraded at', () => {
  const sum = (a, n) => a.slice(0, n).reduce((x, y) => x + y, 0);
  assert.ok(UP_CINDERS[4] >= 2 * UP_CINDERS_V114[4] && UP_CINDERS[8] >= 3 * UP_CINDERS_V114[8], 'each step: 2× at +5, 3× at +9');
  assert.ok(sum(UP_CINDERS, 5) >= 2 * sum(UP_CINDERS_V114, 5) && sum(UP_CINDERS, 9) >= 3 * sum(UP_CINDERS_V114, 9), 'the whole climb: 2× to +5, 3× to +9');
  assert.equal(UP_CINDERS[0], UP_CINDERS_V114[0], 'the first step as it was');
  for (let n = 1; n < 9; n++) assert.ok(UP_CINDERS[n] > UP_CINDERS[n - 1]);
  // an old +9 piece (no `cin`) gives back half of what it cost then, not half of today's prices
  const old = { ...makeItem('sword', 60, 'rare', { uid: 'o9' }), up: 9 };
  assert.equal(cindersIn(old), sum(UP_CINDERS_V114, 9)); assert.equal(salvageOf(old), 5 + Math.floor(sum(UP_CINDERS_V114, 9) / 2));
  // one upgraded now keeps what it took, a failure's too
  const s = town(), w = s.state.party[0].gear.weapon, C = s.state.counters;
  C.embers = 10000; C.gold = 1e7;
  const c0 = C.embers; for (let i = 0; i < 4; i++) run(s, { type: 'upgrade', uid: w.uid, offer: offer(s) });
  assert.equal(w.cin, c0 - C.embers, 'every cinder spent on it'); assert.equal(cindersIn(w), w.cin);
  // and it survives a save
  const t = town(); t.restore(JSON.parse(JSON.stringify(s.snapshot()))); assert.equal(t.state.party[0].gear.weapon.cin, w.cin);
});

test('upgrades and reforges only in town, and only when you can pay; nothing changes otherwise', () => {
  const s = town(0), no = refusals(s), w = s.state.party[0].gear.weapon, o = offer(s);
  run(s, { type: 'upgrade', uid: w.uid, offer: o }); assert.ok(!w.up); assert.match(no.at(-1), /Not enough gold/); assert.ok(s.state.bag.some((q) => q.uid === o), 'the piece kept');
  const d = createSim(SEED, undefined, { scene: 'dungeon' }); d.state.counters.gold = 1e6; d.state.counters.embers = 99; const dw = d.state.party[0].gear.weapon, dn = refusals(d);
  d.commands.push({ type: 'upgrade', uid: dw.uid }); d.tick(); assert.ok(!dw.up); assert.match(dn.at(-1), /forge in town/);
  run(s, { type: 'upgrade', uid: 'nobody' }); run(s, { type: 'reforge', uid: w.uid, aff: 0 });   // (a kit Common has no traits)
  assert.equal(s.state.counters.gold, 0);
});

test('a reforge rerolls the chosen trait into a different kind, the same for everyone; each costs double the last', () => {
  const mk = () => { const s = town(); s.state.bag.push(makeItem('ring', 5, 'rare', { uid: 'r1', aff: [['atk', 2], ['def', 2]] })); return s; };
  const a = mk(), b = mk(), C = a.state.counters, g0 = C.gold;
  run(a, { type: 'reforge', uid: 'r1', aff: 0 }); run(b, { type: 'reforge', uid: 'r1', aff: 0 });
  const ra = a.state.bag.at(-1), rb = b.state.bag.at(-1);
  assert.deepEqual(ra.aff, rb.aff, 'deterministic'); assert.ok(!['atk', 'def'].includes(ra.aff[0][0]), JSON.stringify(ra.aff)); assert.equal(ra.aff[1][0], 'def');
  assert.equal(g0 - C.gold, reforgeCost({ ilv: 5, rf: 0 }).gold); assert.equal(reforgeCost(ra).gold, 2 * reforgeCost({ ilv: 5, rf: 0 }).gold);
  run(a, { type: 'reforge', uid: 'r1', aff: 9 }); assert.equal(ra.rf, 1, 'no such trait: nothing');
});

// v1.76 (the owner: "Never a weak roll"): a reforged trait is 1.0–1.2× its usual size at the item's level, never under it
test('a reforge never rolls a weak trait: each new one at least its usual size for the item level', async () => {
  const { AFFIX } = await import('../src/sim/items.js');
  const s = town(), C = s.state.counters; s.state.bag.push(makeItem('ring', 12, 'rare', { uid: 'r2', aff: [['atk', 2], ['def', 2]] }));
  const it = s.state.bag.at(-1);
  for (let i = 0; i < 24; i++) {
    C.gold = 1e12; C.embers = 1e6; run(s, { type: 'reforge', uid: 'r2', aff: i % 2 });
    const [k, v] = it.aff[i % 2], [a, b] = AFFIX[k], usual = a + b * 12;
    assert.ok(v >= usual - 0.05 - (k === 'crit' || k === 'dodge' || k === 'hpr' || k === 'mpr' ? 0.05 : 0.5) && v <= usual * 1.2 + 0.5, `${k} ${v} for a usual ${usual.toFixed(2)}`);
  }
  assert.equal(it.rf, 24);
});

test("salvage gives half an upgrade's cinders back; every plain Common goes, upgraded ones stay", () => {
  const s = town(), C = s.state.counters;
  const up = { ...makeItem('dagger', 4, 'common', { uid: 'u1' }), up: 3 };   // 2 + 5 + 10 cinders went in
  s.state.bag.push(up, makeItem('dagger', 4, 'common', { uid: 'c1' }), makeItem('hood', 4, 'common', { uid: 'c2' }), makeItem('ring', 4, 'fine', { uid: 'f1', aff: [['hp', 5]] }));
  const e0 = C.embers; run(s, { type: 'salvageCommons' });
  assert.deepEqual(s.state.bag.map((it) => it.uid), ['u1', 'f1']); assert.equal(C.embers - e0, 2);
  assert.equal(salvageOf(up), 1 + 8); run(s, { type: 'salvage', uid: 'u1' }); assert.equal(C.embers - e0, 2 + 9);
});

test("the shop: a day's stock at the hero's level, bought once each; sell for gold (not heirlooms), buy back what you sold", () => {
  const s = town(), C = s.state.counters, st = s.smith.stock();
  assert.equal(st.length, 4); assert.ok(st.every((it) => it.r === 'common' && it.ilv === s.state.party[0].level));
  assert.deepEqual(shopStock(SEED, 0, 1, ['fighter']).map((it) => it.base), shopStock(SEED, 0, 1, ['fighter']).map((it) => it.base), 'the same for the same day');
  const g0 = C.gold; run(s, { type: 'buy', idx: 1 }); run(s, { type: 'buy', idx: 1 });
  assert.equal(g0 - C.gold, buyPrice(st[1])); assert.equal(s.state.bag.filter((it) => it.base === st[1].base).length, 1); assert.deepEqual(s.state.shop.bought, [1]);
  const bought = s.state.bag.at(-1), g1 = C.gold; run(s, { type: 'sell', uid: bought.uid });
  assert.equal(C.gold - g1, sellPrice(bought)); assert.equal(s.state.buyback[0].uid, bought.uid);
  run(s, { type: 'buyBack', uid: bought.uid }); assert.equal(C.gold, g1); assert.ok(s.state.bag.some((it) => it.uid === bought.uid));
  s.state.bag.push({ ...makeItem('amulet', 3, 'heirloom', { uid: 'h1', name: 'The Relief' }) }); const no = refusals(s); run(s, { type: 'sell', uid: 'h1' });
  assert.ok(s.state.bag.some((it) => it.uid === 'h1')); assert.match(no.at(-1), /heirloom/);
  for (let i = 0; i < 8; i++) { s.state.bag.push(makeItem('hood', 2, 'common', { uid: 'z' + i })); run(s, { type: 'sell', uid: 'z' + i }); }
  assert.equal(s.state.buyback.length, BUYBACK_N);
});

test("the forge and the shop keep: upgrades, the day's stock and the buyback round-trip through a save", () => {
  const s = town(); const w = s.state.party[0].gear.weapon; run(s, { type: 'upgrade', uid: w.uid, offer: offer(s, 'heirloom', 'sword') }); run(s, { type: 'buy', idx: 0 });
  const sold = s.state.bag.at(-1); run(s, { type: 'sell', uid: sold.uid });
  const data = JSON.parse(JSON.stringify(s.snapshot())), r = createSim(SEED, undefined, { scene: 'town' }); r.restore(data);
  assert.equal(r.state.party[0].gear.weapon.up, w.up); assert.equal(r.state.party[0].gear.weapon.ut, 1, 'how often it\'s been tried, kept'); assert.deepEqual(r.state.shop, s.state.shop); assert.deepEqual(r.state.buyback.map((it) => it.uid), [sold.uid]);
  const old = { ...data }; delete old.shop; delete old.shops; delete old.buyback; r.restore(old); assert.equal(r.state.shop.day, -1); assert.deepEqual(r.state.buyback, []);
});

test('elites give a cinder and bosses five, when they fall', () => {
  assert.equal(ELITE_CINDERS, 1); assert.equal(BOSS_CINDERS, 5);
  const s = createSim(SEED, undefined, { scene: 'dungeon' }), C = s.state.counters, got = [];
  s.bus.on('combat', (c) => { if (c.t === 'cinders') got.push(c.amount); });
  for (const m of s.state.party) m.level = 12;
  const L = s.world.level, r = L.rooms.find((q) => q !== L.entrance), pl = s.state.player; pl.x = pl.px = r.cx + 0.5; pl.y = pl.py = r.cy + 0.5;
  for (let i = 0; i < 20 * 240 && !got.length; i++) { for (const m of s.state.party) m.hp = Math.max(m.hp, 300); s.tick(); }
  assert.deepEqual(got.slice(0, 1), [1], 'an elite (every fifth wave)'); assert.ok(C.embers >= 1);
});

test('a Deepdelver-fostered hero pays 10 % less gold for an upgrade (origin edge), the cinders the same', () => {
  const it = makeItem('sword', 6, 'common', { uid: 'x' });
  assert.deepEqual(upgradeCost(it, 'deepdelver_fostered'), { ...upgradeCost(it), gold: Math.round(UP_GOLD[0] * 6 * 0.9) });
  assert.deepEqual(upgradeCost(it, 'thornwick_born'), upgradeCost(it));
  const s = town(); s.state.party[0].origin = 'deepdelver_fostered'; const w = s.state.party[0].gear.weapon, g0 = s.state.counters.gold;
  run(s, { type: 'upgrade', uid: w.uid, offer: offer(s) }); assert.equal(g0 - s.state.counters.gold, Math.round(UP_GOLD[0] * w.ilv * 0.9));
});

test('the character window names a piece with its +N and lists what it gives now, the smith\'s share apart (the owner, 2026-11-19)', async () => {
  const { itemTitle, itemLines } = await import('../src/sim/items.js');
  // a +9 fine falx and a +5 hood whose HP is both base and affix (each line on its own; together the item's own stats)
  const falx = { uid: 'f', base: 'falx', r: 'fine', ilv: 17, name: 'Moss-bound Falx', st: { atk: 14, crit: 5 }, aff: [['hpr', 0.4]], up: 9 };
  const hood = { uid: 'h', base: 'furhood', r: 'rare', ilv: 14, name: 'Bear Hood', st: { def: 5, hp: 58 }, aff: [['dodge', 2], ['hp', 29]], up: 5 };
  assert.equal(itemTitle(falx), 'Moss-bound Falx +9'); assert.equal(itemTitle({ ...falx, up: 0 }), 'Moss-bound Falx'); assert.equal(itemTitle({ name: 'Plain' }), 'Plain');
  const L = itemLines(falx), st = itemStats(falx);
  assert.deepEqual(L.map((l) => [l.k, l.v]), [['atk', st.atk], ['crit', st.crit], ['hpr', st.hpr]], 'each line at its forged value, not the base');
  assert.ok(L[0].v > falx.st.atk && L[0].gain === Math.round((L[0].v - 14) * 10) / 10, 'the smith\'s share is what he added');
  const H = itemLines(hood), hs = itemStats(hood);
  assert.equal(H.filter((l) => l.k === 'hp').reduce((a, l) => a + l.v, 0), hs.hp, 'base and affix lines add up to the stat');
  assert.ok(itemLines({ ...falx, up: 0 }).every((l) => l.gain === 0), 'no upgrade, no share');
});
