// look-light.test.mjs — the AAA look's light (a PROTOTYPE, ?look=light): its numbers and its sums (look/light-table.js),
// and that nothing of it reaches the shipped shaders while it's off (look/light-grade.js, light-ao.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { arcAt, partAt, PART_MID, rowAt, PLACES, tintOf, fitBox, curveOf, FIT, CAM_AZ, DEEP_KEY, DEEP, EMBER, emberOf, deepAt } from '../tools/render3d/look/light-table.js';
import { hourOf } from '../src/render3d/hybrid.js';
import { ambientOf } from '../src/render3d/convert.js';
import { PART_S } from '../src/sim/npcs.js';

test('the key comes from screen left at every hour, never through the camera, and never jumps', () => {
  const [d0] = arcAt(0); let was = d0, wasE = arcAt(0)[1];
  for (let h = 0; h <= 24; h += 0.05) {
    const [az, el] = arcAt(h), off = CAM_AZ - az;
    assert.ok(off >= 55 && off <= 120, `${h.toFixed(2)} h: ${off.toFixed(0)}° left of the camera`);
    assert.ok(el >= 18 && el <= 50, `${h.toFixed(2)} h: ${el.toFixed(0)}° up`);
    assert.ok(Math.abs(az - was) < 3 && Math.abs(el - wasE) < 3, `${h.toFixed(2)} h: no jump`);
    was = az; wasE = el;
  }
  assert.deepEqual(arcAt(24), arcAt(0));
  assert.ok(CAM_AZ - DEEP_KEY[0] === 80 && DEEP_KEY[1] === 55);
});

test('the parts of the day are the sim\'s, on the clock hybrid.js hands Luminati', () => {
  PART_MID.forEach((h, i) => { assert.ok(Math.abs(partAt(h) - i) < 1e-9, `part ${i}`); assert.ok(Math.abs(hourOf(PART_S * (i + 0.5)) - (h % 24)) < 1e-9, `hour ${h}`); });
  assert.ok(Math.abs(partAt(hourOf(PART_S)) - 0.5) < 1e-9, 'dawn to day, halfway');
});

test('every place has a whole look at every hour, held at the parts\' middles and eased between', () => {
  for (const place of [...Object.keys(PLACES), 'nowhere']) {
    PART_MID.forEach((h, i) => { const r = rowAt(place, h), P = PLACES[place] || {}; if (FIT[place]) assert.ok(Math.abs(r.e - FIT[place][i]) < 1e-9, place); if (P.key) assert.ok(Math.abs(r.key - P.key[i]) < 1e-9, place); });
    for (let h = 0; h < 24; h += 0.25) {
      const r = rowAt(place, h);
      for (const k of ['e', 'key', 'fill', 'ct', 'sat', 'fig', 'lamps']) assert.ok(r[k] > 0 && r[k] < 5, `${place} ${h} ${k} ${r[k]}`);
      assert.ok(r.sun >= 0 && r.sun <= 0.7 && r.bounce >= 0 && r.vig > 0 && r.top > 0.3, `${place} ${h}`);
      assert.ok(r.shade.length === 3 && r.shade[2] > r.shade[0], `${place}: the shade is the cooler side`);
    }
  }
});

test('a room lit by fire keeps an ember key, a cold one the cool key', () => {
  const k = (kit) => emberOf(ambientOf(kit).sky);
  for (const kit of ['works', 'ember', 'lava', 'vault', 'deepforge', 'forge']) assert.ok(k(kit) > 0.8, `${kit} ${k(kit)}`);
  for (const kit of ['barracks', 'dig', 'gallery', 'nave', 'abbey', 'locks', 'crypt', 'glasskeep', 'seacave']) assert.ok(k(kit) < 0.2, `${kit} ${k(kit)}`);
  assert.deepEqual(deepAt(0), DEEP); assert.ok(Math.abs(deepAt(1).key - EMBER.key) < 1e-9 && Math.abs(deepAt(1).lift[0] - EMBER.lift[0]) < 1e-9); assert.equal(deepAt(0, { key: 3 }).key, 3);
  assert.ok(EMBER.lift[0] > EMBER.lift[2] && EMBER.key < DEEP.key, 'its dark is brown, its key under the fires');
});

test('a tint colours without darkening; the contrast keeps black, white and its middle', () => {
  const t = tintOf([0.5, 0.9, 1.8]); assert.ok(Math.abs(0.2126 * t[0] + 0.7152 * t[1] + 0.0722 * t[2] - 1) < 1e-9);
  for (const a of [1, 1.03, 1.32]) {
    const [p, b, c] = curveOf(a), f = (x) => Math.pow(x, p) / (b * Math.pow(x, p) + c);
    assert.ok(f(0) === 0 && Math.abs(f(1) - 1) < 1e-9 && Math.abs(f(0.24) - 0.24) < 1e-9);
    let was = 0; for (let x = 0.02; x <= 1; x += 0.02) { assert.ok(f(x) > was); was = f(x); }
  }
  assert.ok(DEEP.lift[2] > DEEP.lift[0] && DEEP.lift[2] < 0.06, 'the void a deep near-black, a little blue');
});

test('the shadow box covers its ground, sits on its texels and holds its size as the view slides', () => {
  const pts = [[-31.2, -4, 2], [38.7, 6, 9], [0, 7.3, -3]], F = fitBox(pts, 3072, 1024), tr = (2 * F.hw) / 3072, tu = (2 * F.hh) / 1024;
  for (const [r, u] of pts) assert.ok(Math.abs(r - F.r) <= F.hw && Math.abs(u - F.u) <= F.hh);
  assert.ok(Math.abs(F.r / tr - Math.round(F.r / tr)) < 1e-6 && Math.abs(F.u / tu - Math.round(F.u / tu)) < 1e-6);
  assert.deepEqual([F.near, F.far], [9, -3]);
  const G = fitBox(pts.map(([r, u, d]) => [r + 0.013, u + 0.4, d]), 3072, 1024); assert.deepEqual([G.hw, G.hh], [F.hw, F.hh]);
});

test('the light\'s changes in Luminati\'s files are behind its switch', () => {
  const read = (f) => readFileSync(new URL(`../tools/render3d/look/${f}`, import.meta.url), 'utf8');
  assert.match(read('light-grade.js'), /if \(!look\('light'\)\) return shader;/);
  assert.match(read('light-tone.js'), /if \(!look\('light'\)\) return pass;/); assert.match(read('light-ao.js'), /if \(!AO\) return shader;/); assert.match(read('light-ao.js'), /if \(!AO\) return;/);
  assert.match(read('light.js'), /if \(LIGHT\) install\(\);/);
  const w = readFileSync(new URL('../tools/render3d/world.js', import.meta.url), 'utf8');
  for (const f of ['lightFrame', 'lightFit', 'lightPlace', 'lightQuality', 'lightGlow', 'lightTune', 'lightStats', 'lightExposure']) for (const l of w.split('\n').filter((q) => q.includes(f + '('))) assert.match(l, /LIGHT/, f);
  assert.match(w, /a\.shadow !== 0 && !\(LIGHT && a\.fade > 0\.2\)/, 'nobody casts a shadow while they fade in: with the look alone');
});
