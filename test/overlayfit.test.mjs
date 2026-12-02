// overlayfit.test.mjs — the overlay's two layout rules (src/render/overlayfit.js; docs/art-critic-pass-final.md, UI and
// HUD): a target's hits within a beat fold into one number; names kept inside the frame and pushed apart.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { foldInto, hitText, hitLook, createLabelFit, HIT_BEAT, HIT_SPAN } from '../src/render/overlayfit.js';
import { shortNum } from '../src/render/renderer.js';

const fl = (key, kind, x, y, w0, last = w0) => ({ key, kind, x, y, w0, last });

test('a hit folds into the live number over the same target and kind, within a beat of its last hit', () => {
  const boss = {}, add = {};
  const floats = [fl(add, 'dealt', 5, 5, 0), fl(boss, 'dealt', 6, 5, 0, 200), fl(boss, 'hurt', 6, 5, 100), fl(null, null, 6, 5, 150)];
  assert.equal(foldInto(floats, boss, 'dealt', 6, 5, 400), 1);
  assert.equal(foldInto(floats, add, 'dealt', 5, 5, 400), 0);
  assert.equal(foldInto(floats, boss, 'heal', 6, 5, 300), -1, 'heals never fold into damage');
  assert.equal(foldInto(floats, boss, 'hurt', 6, 5, 300), 2, "the party's own hurt folds only into hurt");
  assert.equal(foldInto(floats, {}, 'dealt', 6, 5, 300), -1, 'another target at the same spot is its own number');
  assert.equal(foldInto(floats, boss, 'dealt', 6, 5, 200 + HIT_BEAT), -1, 'past the beat: a new number');
});

test('one number gathers no longer than the span, however close the blows come', () => {
  const k = {}, f = fl(k, 'dealt', 1, 1, 0, HIT_SPAN - 100);
  assert.equal(foldInto([f], k, 'dealt', 1, 1, HIT_SPAN - 50), 0);
  assert.equal(foldInto([f], k, 'dealt', 1, 1, HIT_SPAN), -1);
});

test('with no target known, hits fold by the spot (within half a tile)', () => {
  const floats = [fl(null, 'dealt', 3, 3, 0)];
  assert.equal(foldInto(floats, null, 'dealt', 3.3, 2.8, 100), 0);
  assert.equal(foldInto(floats, null, 'dealt', 3.6, 3, 100), -1);
  assert.equal(foldInto(floats, {}, 'dealt', 3, 3, 100), -1, 'a known target never folds into an unkeyed number');
});

test('the newest live number is the one a hit joins', () => {
  const k = {}, floats = [fl(k, 'dealt', 0, 0, 0), fl(k, 'dealt', 0, 0, 300)];
  assert.equal(foldInto(floats, k, 'dealt', 0, 0, 400), 1);
});

test("a folded number reads its sum, short, with a crit's '!' and a heal's '+'; a crit turns it gold and big", () => {
  assert.equal(hitText('dealt', 623103 + 34405, true, shortNum), '657k!');
  assert.equal(hitText('dealt', 4200, false, shortNum), '4200');
  assert.equal(hitText('heal', 12500, true, shortNum), '+12.5k');
  assert.deepEqual(hitLook('dealt', false), ['#f2ece0', 12]);
  assert.deepEqual(hitLook('dealt', true), ['#ffd24a', 15]);
  assert.deepEqual(hitLook('hurt', true), ['#ff6a5a', 15]);
  assert.deepEqual(hitLook('heal', false), ['#8fe07a', 12]);
});

test('labels are kept inside the frame, whole', () => {
  const L = createLabelFit(8);
  L.add(10, 50, 80, 13, 1);                              // half off the left edge
  L.add(395, 50, 60, 13, 2);                             // past the right
  L.add(200, 20, 60, 13, 3);                             // under the top bar
  L.fit(4, 386, 58, 844, 14);
  assert.equal(L.cx[0], 44); assert.equal(L.cx[1], 356);
  assert.equal(L.cy[2], 58 + 6.5);
  assert.ok(L.ok[0] && L.ok[1] && L.ok[2]);
});

test('colliding labels are pushed a row apart, nearest first; one with no room left is dropped', () => {
  const L = createLabelFit(8);
  const far = L.add(102, 300, 90, 13, 9), near = L.add(100, 302, 90, 13, 2);
  L.fit(0, 390, 60, 844, 14);
  assert.equal(L.cy[near], 302, 'the nearer stays where it is');
  assert.equal(L.cy[far], 300 - 14, 'the farther goes a row up');
  // seven on one spot: five rows (its own, one and two up and down), nearest first; the last two dropped
  const M = createLabelFit(8);
  for (let i = 0; i < 7; i++) M.add(200, 400, 90, 13, i);
  M.fit(0, 390, 60, 844, 14);
  const ys = [...M.cy.slice(0, 5)];
  assert.deepEqual(ys, [400, 386, 414, 372, 428]);
  assert.equal(M.ok[5], 0); assert.equal(M.ok[6], 0);
  for (let i = 0; i < 5; i++) for (let j = 0; j < i; j++) assert.ok(Math.abs(ys[i] - ys[j]) >= 13, 'no two overlap');
});

test('a fixed box (a plaque) stays put and the rest give way to it; the layout is the same every time', () => {
  const run = () => { const L = createLabelFit(8); L.add(150, 200, 70, 13, 1); L.add(150, 200, 100, 17, 0, true); L.fit(0, 390, 60, 844, 14); return [L.cx[0], L.cy[0], L.cx[1], L.cy[1], L.ok[0], L.ok[1]]; };
  const a = run();
  assert.deepEqual(a.slice(2), [150, 200, 1, 1]);
  assert.notEqual(a[1], 200, 'the name moved off the plaque');
  assert.deepEqual(run(), a);
});

test('reset clears the frame and add stops at the cap', () => {
  const L = createLabelFit(2);
  assert.equal(L.add(0, 0, 1, 1, 0, false, 'a'), 0); assert.equal(L.add(0, 0, 1, 1, 0), 1); assert.equal(L.add(0, 0, 1, 1, 0), -1);
  L.reset(); assert.equal(L.n, 0); assert.equal(L.ref[0], null);
});
