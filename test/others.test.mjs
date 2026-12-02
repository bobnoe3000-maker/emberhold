// Other heroes in Solmere, as drawn (docs/solmere-plan.md §7, §10, step C5; src/render/others.js): the bands (who of
// the crowd is a model, with or without its shadow, a sprite, or not drawn), the nameplates, the sigil chip and the line
// heads; a stand-in's line as said (src/ui/standinwords.js), and the words the sheet reads.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { OTHERS, BAND, bandsOf, platesOf, chipOf, chipWidth, CHIP, abbrOf, headOf, wavesAt } from '../src/render/others.js';
import { sayText } from '../src/ui/standinwords.js';
import { ROSTER, LINES } from '../src/sim/standins.js';

const CONTENT = JSON.parse(readFileSync(new URL('../content/standins.json', import.meta.url), 'utf8'));
const run = (dist, prev = dist.map(() => 0), cfg = OTHERS) => {
  const n = dist.length, out = new Uint8Array(n), order = new Int32Array(n), key = new Float32Array(n);
  const drawn = bandsOf(n, Float32Array.from(dist), Uint8Array.from(prev), out, order, key, cfg);
  return { out: [...out], order, drawn };
};

test('the bands: nearest first, the nearest few as models (the nearest of those with their shadows, within 14 tiles), the rest of the cap as sprites, none past 24', () => {
  const dist = Array.from({ length: 40 }, (_, i) => 2 + i * 0.6);   // 2 … 25.4 tiles
  const { out, drawn } = run(dist);
  assert.equal(drawn, OTHERS.cap, 'no more than the cap drawn');
  assert.equal(out.filter((b) => b >= BAND.model).length, OTHERS.models, 'the nearest OTHERS.models as models');
  out.forEach((b, i) => {
    if (i < OTHERS.models) assert.equal(b, i < OTHERS.shadows && dist[i] <= OTHERS.shadow ? BAND.full : BAND.model, `#${i} a model, its shadow if one of the nearest ${OTHERS.shadows} within ${OTHERS.shadow}`);
    else if (i < OTHERS.cap) assert.equal(b, BAND.sprite, `#${i} a sprite`);
    else assert.equal(b, BAND.none, `#${i} not drawn: past the cap`);
  });
  // past the far edge nobody is drawn, however few there are
  assert.deepEqual(run([5, 30, 40]).out, [BAND.full, BAND.none, BAND.none]);
  // a model past the shadow's reach keeps the model but not its shadow
  assert.deepEqual(run([16, 20]).out, [BAND.model, BAND.model]);
  // the order the plates take is by distance, whatever the input's order
  assert.deepEqual([...run([9, 3, 6]).order], [1, 2, 0]);
});

test('the bands keep: an incumbent holds its band for OTHERS.keep tiles past an edge, so walkers at an edge don\'t flick', () => {
  const e = OTHERS.shadow + OTHERS.keep / 2;
  assert.equal(run([e]).out[0], BAND.model, 'new at 14.75: no shadow');
  assert.equal(run([e], [BAND.full]).out[0], BAND.full, 'already full at 14.75: keeps it');
  const far = OTHERS.far + OTHERS.keep / 2;
  assert.equal(run([far]).out[0], BAND.none, 'new just past the far edge: not drawn');
  assert.equal(run([far], [BAND.sprite]).out[0], BAND.sprite, 'already drawn: kept');
  // the model's ninth: a model a tile and a bit further than a newcomer keeps its model, the newcomer's a sprite
  const m = OTHERS.models, dist = [...Array.from({ length: m - 1 }, (_, i) => 2 + i), m + 3, m + 2.5], prev = [...Array(m - 1).fill(BAND.model), BAND.model, 0];
  const { out } = run(dist, prev);
  assert.equal(out[m - 1], BAND.model); assert.equal(out[m], BAND.sprite);
});

test('the nameplates: the nearest OTHERS.plates drawn and on screen within OTHERS.plateR', () => {
  const dist = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 15, 3.5], n = dist.length, { out, order } = run(dist);
  const seen = Uint8Array.from(dist.map((_, i) => (i === 2 ? 0 : 1))), plates = new Uint8Array(n);
  const k = platesOf(n, order, Float32Array.from(dist), Uint8Array.from(out), seen, plates);
  assert.equal(k, OTHERS.plates);
  assert.equal(plates[2], 0, 'off screen: none'); assert.equal(plates[10], 0, 'past 14 tiles: none');
  assert.equal(plates[11], 1, 'the nearest on screen');
  const fewer = new Uint8Array(3); assert.equal(platesOf(3, Int32Array.from([0, 1, 2]), Float32Array.from([1, 20, 2]), Uint8Array.from([3, 1, 3]), Uint8Array.from([1, 1, 1]), fewer), 2);
});

test('the sigil chip: one sigil a companion (two at most), a found one rimmed, none alone; its size; the line heads', () => {
  const tey = ROSTER.find((r) => r.id === 'isaura_tey'), alone = ROSTER.find((r) => !r.company.length);
  assert.deepEqual(chipOf(tey.company), [{ cls: 'rogue', found: true }, { cls: 'cleric', found: false }], 'Wren found: a rogue, rimmed');
  assert.deepEqual(chipOf(alone.company), []); assert.equal(chipWidth(0), 0);
  assert.equal(chipWidth(2), CHIP.pad * 2 + 2 * CHIP.sig + CHIP.gap); assert.equal(chipWidth(2), 37, 'two sigils, 37 px (proposal §4.2: ~34)');
  assert.equal(chipWidth(1, 2), (CHIP.pad * 2 + CHIP.sig) * 2);
  assert.equal(abbrOf(tey.company), 'ROG CLR');
  assert.equal(headOf({ name: 'Isaura Tey', level: 31, company: tey.company }), 'Isaura Tey 31 · ROG CLR');
  assert.equal(headOf({ name: alone.name, level: 20, company: [] }), `${alone.name} 20`);
  // every roster company makes a chip of real classes
  for (const r of ROSTER) for (const c of chipOf(r.company)) assert.ok(['fighter', 'rogue', 'mage', 'cleric', 'shaman'].includes(c.cls), r.id);
});

test('a wave as you pass: seeded by the stand-in and the minute, about a third of the minutes, the same each time', () => {
  let n = 0; for (let m = 0; m < 600; m++) if (wavesAt('tess_ovington', m * 60 + 5)) n++;
  assert.ok(n > 150 && n < 260, `${n} of 600 minutes`);
  assert.equal(wavesAt('tess_ovington', 61), wavesAt('tess_ovington', 119), 'one answer a minute');
});

test('a line as said: the content\'s words, {name} the stand-in it\'s about; every line the sim can say has its words; the sheet\'s words', () => {
  const lines = new Map(CONTENT.lines.map((l) => [l.id, l.text]));
  for (const L of LINES) assert.ok(sayText(lines, { line: L.id, about: L.name ? 'tess_ovington' : null }).length > 0, L.id);
  const named = LINES.find((l) => l.name);
  const said = sayText(lines, { line: named.id, about: 'tess_ovington' });
  assert.ok(said.includes('Tess Ovington') && !said.includes('{name}'), said);
  assert.equal(sayText(lines, { line: 'no_such_line' }), '');
  const S = CONTENT.sheet;
  assert.equal(S.label, 'stand-in', 'the word the sheet and the Here lines mark them by');
  assert.equal(S.whisperNo, 'Stand-ins don\'t read their letters.', 'the plan\'s line (§7)');
  for (const e of ['wave', 'bow', 'cheer', 'point', 'shrug']) assert.ok(S.emotes[e], e);
  assert.ok(S.gone.includes('{name}'));
});
