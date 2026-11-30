// The whole campaign end to end, as data (the final pass, 2026-11-30): the chapters make one road from the first to the
// last verse, every chapter after the first opened by one before it; every step's site, boss, camp and floor is a real
// one, open to play (not parked), and reachable (a reach's floor within the site, a boss on one of its floors, a camp in
// its own land); every giver is a person the sim stands somewhere; and every chapter's offer and hand-in is a knot its
// Ink file has. The golden-path tests walk Acts I–II through the sim; this keeps Acts III–VI from losing a link.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { QUESTS } from '../src/sim/quests.js';
import { SITES, bossAt } from '../src/sim/sites.js';
import { BOSSES } from '../src/sim/battle.js';
import { CAMPS } from '../src/sim/camps.js';
import { NPCS } from '../src/sim/npcs.js';
import { PLANS } from '../src/sim/plans.js';

const CH = Object.entries(QUESTS).filter(([, q]) => q.kind === 'chapter');
const content = (id) => JSON.parse(readFileSync(new URL(`../content/quests/${id}.json`, import.meta.url), 'utf8'));
// a chapter's offer is its giver's knot and its hand-in may be another's (Osric takes in Maudry's first): a knot is found
// in its own file, else in any compiled Ink
const DIR = new URL('../content/dialogue/', import.meta.url), INK = new Map();
for (const f of readdirSync(DIR)) if (f.endsWith('.json')) INK.set(f.slice(0, -5), readFileSync(new URL(f, DIR), 'utf8'));
const hasKnot = (file, knot) => (INK.get(file) || '').includes(`"${knot}"`) || [...INK.values()].some((t) => t.includes(`"${knot}"`));
// a boss stands in a floor's last hall (bossAt) or in a plan's own room (an offshoot's, as Teague in his cell)
const planBoss = (site, boss) => (PLANS[site]?.floors || []).some((F) => (F.parts || F.rooms || F.spaces || []).some((r) => r.boss === boss));

test('the chapters are one road: from the first to The Last Verse, each opened by the one before', () => {
  const firsts = CH.filter(([, q]) => !(q.after || []).length).map(([id]) => id);
  assert.ok(firsts.length >= 1, 'a first chapter');
  for (const [id, q] of CH) for (const a of q.after || []) assert.ok(QUESTS[a], `${id}: after ${a}, which is no quest`);
  // every chapter is reached from a first one by following `after` forwards
  const reached = new Set(firsts);
  for (let grew = true; grew;) { grew = false; for (const [id, q] of CH) if (!reached.has(id) && (q.after || []).every((a) => reached.has(a) || QUESTS[a]?.kind !== 'chapter')) { reached.add(id); grew = true; } }
  assert.deepEqual(CH.map(([id]) => id).filter((id) => !reached.has(id)), [], 'every chapter reachable');
  // the last verse is the end: no chapter comes after it
  assert.ok(QUESTS.ch6_the_last_verse, 'the last chapter');
  assert.deepEqual(CH.filter(([, q]) => (q.after || []).includes('ch6_the_last_verse')).map(([id]) => id), [], 'nothing after the last verse');
});

test('every chapter step is playable: its site open, its floor there, its boss on the site, its camp in the land', () => {
  for (const [id, q] of Object.entries(QUESTS)) for (const s of q.steps) for (const o of s.objectives) {
    const at = `${id}/${s.id}`;
    if (o.site) { const S = SITES[o.site]; assert.ok(S, `${at}: no site ${o.site}`); assert.ok(!S.parked, `${at}: ${o.site} is parked`); }
    if (o.type === 'reach') { const S = SITES[o.site]; assert.ok(!S.floors || o.count <= S.floors, `${at}: floor ${o.count} of ${S.floors}`); }
    if (o.type === 'boss') {
      assert.ok(BOSSES[o.boss], `${at}: no boss ${o.boss}`);
      const S = SITES[o.site], floors = S.floors || 1, on = [];
      for (let d = 0; d < floors; d++) if (bossAt(o.site, d) === o.boss) on.push(d);
      assert.ok(on.length || planBoss(o.site, o.boss), `${at}: ${o.boss} stands on no floor of ${o.site}`);
    }
    if (o.type === 'camp') { const C = CAMPS.find((c) => c.id === o.camp); assert.ok(C, `${at}: no camp ${o.camp}`); assert.equal(C.region, q.region, `${at}: ${o.camp} in its land`); }
  }
});

test('every chapter has its giver standing somewhere, and its offer and hand-in knots in its Ink', () => {
  for (const [id, q] of CH) {
    assert.ok(NPCS[q.giver], `${id}: no person ${q.giver}`);
    const c = content(id), d = c.dialogue;
    assert.ok(d && d.file, `${id}: its dialogue file`);
    for (const k of [d.offer, d.turnin].filter(Boolean)) assert.ok(hasKnot(d.file, k), `${id}: no knot ${k} in ${d.file}.ink`);
  }
});

test('the chapters climb: each one asks no lower a level than a chapter it follows', () => {
  for (const [id, q] of CH) for (const a of q.after || []) { const p = QUESTS[a]; if (p?.kind === 'chapter') assert.ok(q.level[0] >= p.level[0], `${id} (${q.level[0]}) after ${a} (${p.level[0]})`); }
  assert.equal(QUESTS.ch6_the_last_verse.level[1], 75, 'the last chapter at the cap');
});
