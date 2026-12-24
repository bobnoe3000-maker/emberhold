// The building kit's builders (tools/actor-lab/buildkit.js), a table of them by name. Solmere's (2026-12-02) were written
// into the one table over five of the other regions': the Reach's beacons stood as a sandstone cube and the Fens' punts as
// Solmere's, while the sim walled the footprints of the ones baked before (src/sim/envfoot.js). Found by the AAA
// evaluation, 2026-12-24.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { ENV_FOOT } from '../src/sim/envfoot.js';

const SHARED = ['house', 'curtain', 'tower', 'gatehouse', 'punt'];   // (Solmere has its own of these, by the same name)

test('no builder of the kit is written over another: a name once a table', () => {
  const tables = { TYPES: new Map(), SOL_TYPES: new Map() }, twice = []; let t = null;
  readFileSync(new URL('../tools/actor-lab/buildkit.js', import.meta.url), 'utf8').split('\n').forEach((l, i) => {
    const open = l.match(/^(?:const (\w*TYPES) = \{|Object\.assign\((\w*TYPES), \{)/);
    if (open) { t = tables[open[1] || open[2]]; assert.ok(t, `a table this test doesn't know: ${l}`); return; }
    if (/^\}\)?;/.test(l)) { t = null; return; }
    const m = t && l.match(/^ {2}([A-Za-z_]\w*)\s*[(:]/); if (!m) return;
    if (t.has(m[1])) twice.push(`${m[1]}: lines ${t.get(m[1])} and ${i + 1}`);
    t.set(m[1], i + 1);
  });
  assert.ok(tables.TYPES.size > 80 && tables.SOL_TYPES.size > 30, `both tables read: ${tables.TYPES.size}, ${tables.SOL_TYPES.size}`);
  assert.deepEqual(twice, []);
  for (const n of SHARED) assert.ok(tables.TYPES.has(n) && tables.SOL_TYPES.has(n), n);
});

const lab = (() => { try { createRequire(new URL('../tools/actor-lab/package.json', import.meta.url)).resolve('three'); return true; } catch { return false; } })();
test('each region\'s towers, walls, houses and punts are its own, on the footprint the sim walls; Solmere keeps its own', { skip: !lab && 'the actor lab isn\'t installed' }, async () => {
  // (three.js headless: the kit's canvas textures drawn on a stub, never rendered: solmere-heights.mjs)
  const ctx = new Proxy({}, { get: (_t, k) => (k === 'getImageData' ? () => ({ data: new Uint8ClampedArray(4) }) : /Gradient$/.test(String(k)) ? () => ({ addColorStop() {} }) : k === 'measureText' ? () => ({ width: 1 }) : () => {}), set: () => true });
  const had = globalThis.document; globalThis.document = /** @type {any} */ ({ createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) });
  try {
    const { makeBuilding } = await import('../tools/actor-lab/buildkit.js');
    const TOWN = JSON.parse(readFileSync(new URL('../tools/actor-lab/town.json', import.meta.url), 'utf8'));
    const shape = (g) => { const n = []; g.traverse((o) => { if (o.isMesh) n.push(o.geometry.type); }); return n.join(); };
    const wide = (g) => { let w = 0, d = 0; g.updateMatrixWorld(true); g.traverse((o) => { if (!o.isMesh) return; const P = o.geometry.attributes.position, v = o.position.clone(); for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld); w = Math.max(w, Math.abs(v.x)); d = Math.max(d, Math.abs(v.z)); } }); return [w, d]; };
    for (const n of SHARED) {
      const sol = shape(makeBuilding(n, 'solmere'));
      for (const r of ['vale', 'fens', 'reach', 'heights', 'tidemark', 'greenwood']) assert.notEqual(shape(makeBuilding(n, r)), sol, `the ${r}'s ${n} is Solmere's`);
    }
    assert.match(shape(makeBuilding('tower', 'reach')), /CylinderGeometry/, 'a beacon is a drum tower');
    // the pieces the world draws from the kit on the sim's footprints (kit units × 10 = tiles): within half a tile of them
    let n = 0;
    for (const r of ['fens', 'reach', 'heights', 'tidemark']) for (const e of TOWN[r]) {
      if (!['tower', 'punt'].includes(e.build)) continue;
      const [w, d] = wide(makeBuilding(e.build, e.style, e.seed || 1)), F = ENV_FOOT[e.id]; n++;
      assert.ok(Math.abs(w * 10 - Math.max(-F[0], F[2])) < 0.6 && Math.abs(d * 10 - Math.max(-F[1], F[3])) < 0.6, `${e.id}: drawn ±${(w * 10).toFixed(1)} × ±${(d * 10).toFixed(1)} tiles, footed ${F}`);
    }
    assert.ok(n >= 5, `${n} pieces`);
  } finally { globalThis.document = had; }
});
