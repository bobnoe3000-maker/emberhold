// The World map's data (src/ui/wallmap.js, assets/maps/): the copies the game loads stay in step with the sim. Each
// overland's pins are its exits as outdoor.js builds them (on any seed); every coach stop has a place on the wall map,
// inside its own land's area; the lands' areas don't overlap (the fog cuts them out even-odd).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { createOutdoor } from '../src/sim/outdoor.js';
import { LANDS } from '../src/sim/regions.js';
import { COACH } from '../src/sim/coach.js';
import { WALL, PLACES, LAND_AREA, CLIMB, fogLifted, fogFrontier } from '../src/ui/wallmap.js';
import { SITES, SITE_IDS } from '../src/sim/sites.js';

const ROOT = new URL('..', import.meta.url);
const inside = (pt, poly) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if (((yi > pt[1]) !== (yj > pt[1])) && pt[0] < ((xj - xi) * (pt[1] - yi)) / (yj - yi) + xi) c = !c; } return c; };

test('each land\'s map is in assets/maps, and its pins are the overland\'s exits on any seed: a pin for each of its sites but the parked', () => {
  for (const r of Object.keys(LANDS)) {
    for (const f of [`land-${r}.jpg`, `minimap-${r}.json`]) assert.ok(existsSync(new URL(`assets/maps/${f}`, ROOT)), f);
    const L = JSON.parse(readFileSync(new URL(`assets/maps/minimap-${r}.json`, ROOT), 'utf8'));
    for (const seed of [20260807, 1, 0xdeadbeef]) {
      const o = createOutdoor(seed, 'overland', r);
      const want = o.exits.filter((e) => !e.closed).map((e) => ({   // (v1.146: a shut road to a land not built has no pin)
  kind: e.to === 'dungeon' ? 'site' : e.to === 'town' ? 'town' : 'land', id: e.site || e.region || (e.to === 'city' ? 'solmere' : r), x: Math.round((e.x0 + e.x1) * 5) / 10, y: Math.round((e.y0 + e.y1) * 5) / 10 }));
      assert.deepEqual(L.pins, want, `${r} on seed ${seed}: rerun node tools/worldmap/minimap.mjs`);
    }
    assert.ok(L.w > 0 && L.h > 0 && L.px === 4);
    // (v1.48) one pin a site of the land in play: the Mill and the Warren are parked for the Reach, the Sickpools gone
    assert.deepEqual(L.pins.filter((p) => p.kind === 'site').map((p) => p.id).sort(), SITE_IDS.filter((id) => SITES[id].region === r && !SITES[id].parked && !SITES[id].menu && !SITES[id].above).sort(), `${r}: its sites' pins`);   // (menu: the Mere Tower, ☰'s since v1.112; T5: above, the Undervaults, whose way in is the Ember Pit's stair)
  }
  assert.ok(existsSync(new URL(WALL.src.replace('./', ''), ROOT)), 'the wall map');
});

test('every coach stop is on the wall map, inside its land; the lands don\'t overlap', () => {
  for (const [id, c] of Object.entries(COACH)) {
    assert.ok(PLACES[id], id);
    // (v1.175, docs/solmere-plan.md C3) Solmere's stop is the city's, not a land's town: its pin on the ring-wall the map
    // draws on the Mere's shore, between the lands' squares and in none of them
    if (c.scene === 'city') { for (const [r, poly] of Object.entries(LAND_AREA)) assert.ok(!inside(PLACES[id], poly), `${id} not in ${r}`); continue; }
    assert.ok(LAND_AREA[c.land] && inside(PLACES[id], LAND_AREA[c.land]), `${id} inside ${c.land}`);
    for (const [r, poly] of Object.entries(LAND_AREA)) if (r !== c.land) assert.ok(!inside(PLACES[id], poly), `${id} not in ${r}`);
  }
  // a grid of points: none inside two lands at once
  for (let y = 0; y <= WALL.h; y += 10) for (let x = 0; x <= WALL.w; x += 10) {
    const n = Object.values(LAND_AREA).filter((poly) => inside([x + 0.5, y + 0.5], poly)).length;
    assert.ok(n <= 1, `${x},${y} in ${n} lands`);
  }
});

test('Emberfall on the wall map is the game\'s: each town stands where its overland puts it (art critic pass 12)', async () => {
  const { EMBERFALL } = await import('../src/ui/wallmap.js');
  for (const [land, town] of [['vale', 'thornwick'], ['fens', 'saltmere'], ['reach', 'ashgate'], ['heights', 'frosthold']]) {
    const e = createOutdoor(1, 'overland', land).exits.find((x) => x.to === 'town'), [x, y] = EMBERFALL[land]((e.x0 + e.x1) / 2, (e.y0 + e.y1) / 2);
    assert.ok(Math.hypot(x - PLACES[town][0], y - PLACES[town][1]) < 24, `${town}: ${x.toFixed(0)},${y.toFixed(0)} vs ${PLACES[town]}`);
  }
  // the roads between the two lands meet (v1.146: the Vale's canal road out at its north-east, the Fens' in at their
  // south-west, as the re-laid map has them: docs/world-map-replan.md §5)
  const out = createOutdoor(1, 'overland', 'vale').exits.find((x) => x.region === 'fens'), back = createOutdoor(1, 'overland', 'fens').exits.find((x) => x.region === 'vale');
  const a = EMBERFALL.vale((out.x0 + out.x1) / 2, (out.y0 + out.y1) / 2), b = EMBERFALL.fens((back.x0 + back.x1) / 2, (back.y0 + back.y1) / 2);
  assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) < 12, `${a} vs ${b}`);
  assert.ok(out.x0 > 200 && out.y1 < 130, 'the Vale\'s way to the Fens at its north-east'); assert.ok(back.x1 < 40 && back.y0 > 120, 'the Fens\' way to the Vale at their south-west');
  // (v1.143, the owner: "lowest levels at the bottom and highest at the top") the lands climb the map in their levels'
  // order: each built land's town above the one before it
  const { CLIMB } = await import('../src/ui/wallmap.js');
  for (let i = 1; i < CLIMB.length; i++) assert.ok(PLACES[CLIMB[i].town][1] < PLACES[CLIMB[i - 1].town][1] && CLIMB[i].at[1] < CLIMB[i - 1].at[1], `${CLIMB[i].id} above ${CLIMB[i - 1].id}`);
  assert.ok(PLACES.throne[1] < PLACES.frosthold[1] + 100, 'the Throne at the top, where it was');
});

test('the wall map\'s coast is in assets/maps for the fog, and every coach stop stands on land (art critic pass 13)', () => {
  const W = JSON.parse(readFileSync(new URL('assets/maps/old-provinces.json', ROOT), 'utf8'));
  assert.equal(W.w, WALL.w); assert.equal(W.h, WALL.h); assert.ok(W.coast.length > 100);
  for (const id of Object.keys(COACH)) assert.ok(inside(PLACES[id], W.coast), `${id} on land`);   // (v1.175: Solmere's too, on the Mere's shore)
});

test('the fog lifts off the whole map once all six lands are open, and not before (the owner, 2026-12-02)', () => {
  const ids = CLIMB.filter((L) => L.built).map((L) => L.id);
  assert.equal(ids.length, 6);
  assert.equal(fogLifted(() => true), true);
  for (const shut of ids) assert.equal(fogLifted((r) => r !== shut), false, `${shut} still shut: fog`);
  for (const id of ids) assert.ok(LAND_AREA[id], `${id} has its ground on the map`);
});

test('the fog draws back up the map as the lands open, in their order (the owner: "clear more evenly as regions open")', () => {
  const ids = CLIMB.filter((L) => L.built).map((L) => L.id), top = (id) => Math.min(...LAND_AREA[id].map((p) => p[1]));
  assert.equal(fogFrontier(() => false), WALL.h, 'nothing open: all fog');
  let last = WALL.h;
  for (let n = 1; n <= ids.length; n++) {
    const open = new Set(ids.slice(0, n)), y = fogFrontier((r) => open.has(r));
    assert.equal(y, Math.min(...ids.slice(0, n).map(top)), `${n} open: the line at the top of the highest`);
    assert.ok(y <= last, 'it never comes back down'); last = y;
  }
  // a land opened out of turn clears only its own square: the line waits for the run
  assert.equal(fogFrontier((r) => r === 'vale' || r === 'tidemark'), top('vale'));
});
