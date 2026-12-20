// A walk (a tap, a compass row) keeps out of every exit zone but the one it's heading for (core.js walkTo, followPath):
// a zone crossed on the way to somewhere else took the hero into another scene. Rookstead was the case seen: a walk
// across the Greenwood along the west edge of Rookstead's way in was read as through it (the path's tile centres read
// half a tile on), so the walk took that zone as its own and went into Rookstead. A walk that can only be made through a
// zone still takes it (travel.test.mjs: a tap inside Thornwick's walls on the Vale).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSim } from '../src/sim/core.js';
import { findPath } from '../src/sim/path.js';
import { isWalkable, heightAt } from '../src/sim/world.js';
import { oExitAt } from '../src/sim/outdoor.js';

const inZone = (w, x, y) => oExitAt(w, x, y);

test('across the Greenwood past Rookstead\'s way in: the walk keeps out of it and stays on the land', () => {
  const sim = createSim(20260807, undefined, { scene: 'overland', region: 'greenwood' }); sim.tick();
  const P = sim.state.player, w0 = sim.world, E = w0.exits.find((e) => e.to === 'town');
  P.x = P.px = 85.5; P.y = P.py = 19.5;
  sim.commands.push({ type: 'tap', tx: 207, ty: 124 }); sim.tick();
  assert.ok(P.path && P.path.length > 100, 'a long walk');
  assert.equal(P.goalZone, null, 'no exit zone is the walk\'s own');
  let closest = Infinity;
  for (let i = 0; i < 20 * 20 && P.path; i++) {
    sim.tick();
    assert.equal(sim.world, w0, `still on the land at tick ${i} (${P.x.toFixed(2)}, ${P.y.toFixed(2)})`);
    assert.equal(inZone(w0, P.x, P.y), null, `outside every exit zone at tick ${i} (${P.x.toFixed(2)}, ${P.y.toFixed(2)})`);
    closest = Math.min(closest, Math.max(E.x0 - P.x, P.x - E.x1, E.y0 - P.y, P.y - E.y1));
  }
  assert.ok(closest < 1.5, `the walk passed Rookstead's way in (${closest.toFixed(2)} tiles off it)`);
});

// every land: taps from each of its arrivals (by the ways in and out) to spots over the map; whenever the walk takes a
// zone as its own, there was no way there clear of the zones (the search walkTo makes, its standable test and budget)
test('on every land, a walk takes an exit zone only when there is no way round it', () => {
  const R = 0.32 * 0.9;
  for (const region of ['vale', 'fens', 'reach', 'tidemark', 'greenwood', 'heights']) {
    const sim = createSim(20260807, undefined, { scene: 'overland', region }); sim.tick();
    const W = sim.world, P = sim.state.player, starts = Object.values(W.arrivals || {}).filter((q) => q && Number.isFinite(q.x));
    const stand = (x, y, fx, fy) => { const cz = heightAt(W, fx, fy), cx = x + 0.5, cy = y + 0.5;
      return isWalkable(W, cx, cy, cz) && isWalkable(W, cx - R, cy - R, cz) && isWalkable(W, cx + R, cy - R, cz) && isWalkable(W, cx - R, cy + R, cz) && isWalkable(W, cx + R, cy + R, cz); };
    const clear = (x, y, fx, fy) => !inZone(W, x + 0.5, y + 0.5) && stand(x, y, fx, fy);
    let walks = 0;
    for (const a of starts) for (let ty = 6; ty < W.H; ty += 44) for (let tx = 6; tx < W.W; tx += 44) {
      if (!stand(tx, ty, tx, ty) || W.exits.some((e) => tx + 0.5 >= e.x0 - 3 && tx + 0.5 < e.x1 + 3 && ty + 0.5 >= e.y0 - 3 && ty + 0.5 < e.y1 + 3)) continue;
      sim.commands.push({ type: 'cancelWalk' }); sim.tick();
      P.x = P.px = a.x; P.y = P.py = a.y; P.vx = P.vy = 0;
      sim.commands.push({ type: 'tap', tx, ty }); sim.tick();
      if (!P.path) continue;
      walks++;
      if (P.goalZone) assert.equal(findPath(a.x, a.y, tx, ty, clear), null, `${region}: the walk to ${tx}, ${ty} takes the ${P.goalZone.to} zone, with a way round it`);
    }
    assert.ok(walks >= 10, `${region}: ${walks} walks`);
  }
});
