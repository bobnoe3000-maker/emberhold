// look-figures.test.mjs — the AAA look's people (a PROTOTYPE, tools/render3d/look/figbake.js), their pure part: what a
// swatch is, how a surface bends, the waist, and how light a figure stands over its ground.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { swatchOf, kitOf, KIND, bendOf, fineOf, ridge, crease, waistOf, taperAt, ROLES, lightFor, seen, unseen, stepOver, bulkOf, bulkStep, leastOf } from '../tools/render3d/look/figbake.js';

const at = (c, r) => [(c + 0.5) / 8, (r + 0.5) / 4];

test('a swatch is what KayKit painted with it, and its colour has the last word', () => {
  const steel = [150, 165, 175];
  assert.equal(swatchOf('Knight', ...at(3, 0), ...steel, true).metal, true, 'plate');
  assert.equal(swatchOf('Knight', ...at(3, 0), 180, 40, 44, true).metal, false, 'a steel swatch repainted red is cloth');
  assert.equal(swatchOf('Mage', ...at(3, 0), ...steel, true).metal, false, "a mage's cuffs are wool");
  assert.equal(swatchOf('Mage', ...at(3, 1), ...steel, false).metal, true, "his staff's ferrule is not");
  assert.equal(swatchOf('Rogue', ...at(0, 0), 240, 190, 150, true).kind, KIND.skin);
  assert.equal(swatchOf('Barbarian', ...at(0, 0), 96, 140, 60, true).kind, KIND.skin, "a goblin's green is skin still");
  assert.equal(swatchOf('Skeleton', ...at(1, 1), 236, 214, 176, true).kind, KIND.bone);
  assert.equal(swatchOf('Rogue', ...at(5, 0), 176, 112, 78, true).kind, KIND.leather);
  assert.equal(swatchOf('Mage', ...at(0, 1), 90, 84, 140, true).kind, KIND.cloth);
  assert.equal(kitOf('Rogue_Hooded'), 'Rogue'); assert.equal(kitOf('Skeleton_Mage'), 'Skeleton', 'not a mage');
});

test('a ridge and a crease: a cube is all ridge, a room seen from inside all crease, a flat sheet neither', () => {
  const cube = (s) => { const P = [], N = []; for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) { const l = Math.sqrt(3) * s; P.push(x, y, z); N.push(x / l, y / l, z / l); } return [P, N, [0, 1, 3, 0, 3, 2, 4, 6, 7, 4, 7, 5, 0, 4, 5, 0, 5, 1, 2, 3, 7, 2, 7, 6]]; };
  const out = bendOf(...cube(1)), inn = bendOf(...cube(-1));
  for (const b of out) assert.ok(ridge(b) > 0.5 && crease(b) === 0);
  for (const b of inn) assert.ok(crease(b) > 0.5 && ridge(b) === 0);
  const P = [], N = [], I = []; for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) { P.push(i, 0, j); N.push(0, 1, 0); } for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { const a = j * 3 + i; I.push(a, a + 3, a + 1, a + 1, a + 3, a + 4); }
  for (const b of bendOf(P, N, I)) assert.ok(Math.abs(b) < 1e-6);
  const [C, , J] = cube(1); for (const f of fineOf(C, J)) assert.ok(f < 0.02, 'a box has only corners: no wear over its faces');
  for (const f of fineOf(C.map((v) => v * 0.04), J)) assert.equal(f, 1, 'a rivet keeps its own');
});

test('the waist: taken in between hip and chest, more for the light-footed, hardly for a townsman, not for a heavy build', () => {
  const K = { model: 'Knight' }, R = { model: 'Rogue' };
  assert.ok(waistOf('hero_rogue', R) > waistOf('hero_knight', K)); assert.ok(waistOf('npc_maudry', R) <= 0.05); assert.equal(waistOf('skeleton_warrior', { model: 'Skeleton_Warrior' }), 0);
  assert.equal(waistOf('vermin_rat', { creature: 'rat' }), 0);
  assert.ok(waistOf('hero_knight', K, { appearance: { build: 'heavy' } }) < 0.07);
  const [w] = taperAt(0.66, 0.406, 0.973, 1.3, 0.2), [chest] = taperAt(0.973, 0.406, 0.973, 1.3, 0.2), [top] = taperAt(1.3, 0.406, 0.973, 1.3, 0.2);
  assert.ok(Math.abs(w - 0.8) < 0.01 && chest > w && top > 1, `${w} ${chest} ${top}`);
});

test('every part a figure can play has its numbers; the hero stands highest, elites and bosses have the edge', () => {
  for (const r of ['hero', 'party', 'town', 'foe', 'elite', 'boss']) for (const k of ['step', 'rim', 'sat', 'see']) assert.ok(Number.isFinite(ROLES[r][k]), `${r}.${k}`);
  for (const r of ['party', 'town', 'foe', 'elite', 'boss']) assert.ok(ROLES.hero.step >= ROLES[r].step, r);
  assert.ok(ROLES.boss.rim > ROLES.elite.rim && ROLES.elite.rim > ROLES.foe.rim);
  const src = readFileSync(new URL('../src/render3d/hybrid.js', import.meta.url), 'utf8'), line = src.slice(src.indexOf('const roleOf'), src.indexOf('\n', src.indexOf('const roleOf')));
  for (const [, r] of line.matchAll(/'(\w+)'/g)) assert.ok(ROLES[r], `hybrid.js hands on a role the look doesn't know: ${r}`);
});

test('the fill: a step over the ground at every hour, held back where the light alone would whiten', () => {
  const Pi = Math.PI, amb = 0.9, stand = (ground, alb, key, e) => { const own = alb * (amb + key * 0.3) / Pi, g = ground * (amb + key * 0.7) / Pi, L = lightFor({ ground: g, own, alb, amb: (amb + key) / Pi, e, step: 1 }), out = own * L.gain + L.fill * alb; return seen(out, e) / seen(g, e); };
  for (const [g, a, k, e] of [[0.33, 0.28, 2, 0.7], [0.1, 0.28, 0.2, 1.4], [0.2, 0.3, 0.4, 2.4], [0.5, 0.35, 1.5, 0.5]]) { const r = stand(g, a, k, e); assert.ok(r > 1.1 && r < 2.3, `ground ${g}: ×${r.toFixed(2)}`); }
  const bright = lightFor({ ground: 0.02, own: 0.6, alb: 0.7, amb: 0.3, e: 2, step: 1 }); assert.ok(bright.gain < 1 && bright.gain >= 0.7, 'bone at dusk is held');
  for (const own of [0.05, 0.6, 5]) { const near = lightFor({ ground: 0.02, own, alb: 0.3, amb: 0.3, e: 2, step: 1 }); assert.ok(near.fill * 0.3 >= 0.29 * near.want, `however strong the light by it, what's turned from it is no hole: ${near.fill}`); }
  const robe = lightFor({ ground: 0.1, own: 0.005, alb: 0.03, amb: 0.2, e: 1, step: 1 }); assert.ok(robe.fill * 0.03 < unseen(seen(0.1, 1) * stepOver(seen(0.1, 1)), 1), 'a black robe stays the darker for it');
  assert.ok(stepOver(0.05) > stepOver(0.6));
  assert.ok(Math.abs(seen(bright.want, 2) - seen(unseen(seen(bright.want, 2), 2), 2)) < 1e-9 && bright.want < 0.6, 'and says where it meant it to stand');
});

test('a golem stands hardly over its floor, a man at his step; underground the hero is never let down to it', () => {
  assert.equal(bulkOf(0.42, 0.42), 0, 'a man'); assert.equal(bulkOf(1.6, 0.9), 1, 'a golem'); assert.equal(bulkOf(1.4, 0.3), 0, 'arms held out are not girth');
  assert.equal(bulkStep(0), 1); assert.ok(bulkStep(1) > 0.6 && bulkStep(1) < 0.7);
  const floor = { ground: 0.005, own: 0.002, alb: 0.28, amb: 0.02, e: 1.3 }, dark = lightFor({ ...floor, step: 1, least: leastOf('foe', true) }), hero = lightFor({ ...floor, step: ROLES.hero.step, least: leastOf('hero', true) }), big = lightFor({ ...floor, step: bulkStep(1), least: leastOf('foe', true) });
  assert.ok(hero.want > 3 * dark.want && big.want < dark.want);
  assert.ok(leastOf('hero', true) > leastOf('hero', false), 'by day the ground says');
  assert.ok(leastOf('foe', false, 1) > 0.36 && leastOf('foe', false, 0) === leastOf('town', false, 1), 'a camp at night is seen, and nobody else is lifted');
});
