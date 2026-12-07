// solmere-heights.mjs — Solmere's kit measured headless (docs/art-critic-pass-solmere.md): each piece of town.json's
// `solmere` set built by buildkit.js as the city builds it (world.js cityTemplate: a `mirror`ed place's x reversed), its
// tallest point in Luminati's units over each third of its footprint, back to front, along z and along x, and its
// triangles. The converter (src/render3d/convert.js city, `allows`) stands a lot's piece only where the camera's ray from
// every street, door, station, signpost and gate step clears each third of it (level-design-rules §1: what is up-screen
// of something tall is hidden), and stands a place a little lower where it wouldn't; so the standing city climbs from a
// garden or a court at a lot's back to its tall front range on the street.
//   node tools/actor-lab/solmere-heights.mjs              the table, a piece a line (and any squeezed into its footprint)
//   node tools/actor-lab/solmere-heights.mjs --write      writes src/render3d/cityheights.js (run it after a kit change)
//   node tools/actor-lab/solmere-heights.mjs --check      exit 1 if cityheights.js isn't what the kit measures
//   [--only id,…] (the table only) [--json]
// (three.js runs headless here: the kit's canvas textures are drawn on a stub, never rendered)
const noop = () => {}, ctx = new Proxy({}, { get: (t, k) => (k === 'getImageData' ? () => ({ data: new Uint8ClampedArray(4) }) : k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop: noop }) : k === 'measureText' ? () => ({ width: 1 }) : noop), set: () => true });
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
const THREE = await import('three');
const { makeBuilding } = await import('./buildkit.js');
const { readFileSync } = await import('node:fs');
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const KIT = 5, ONLY = opt('--only', '');
if (ONLY && (args.includes('--write') || args.includes('--check'))) { console.error('--only is for the table: --write and --check measure the whole set'); process.exit(2); }
const set = JSON.parse(readFileSync(new URL('./town.json', import.meta.url), 'utf8')).solmere.filter((e) => !ONLY || ONLY.split(',').some((s) => e.id.includes(s)));
const rows = [];
for (const e of set) {
  const g = makeBuilding(e.build, e.style, e.seed || 1, false, e.size || null); g.updateMatrixWorld(true);
  const W = e.size ? e.size[0] : 1, D = e.size ? e.size[1] : 1;
  let tris = 0, top = 0; const z = [0, 0, 0], x = [0, 0, 0], bb = new THREE.Box3(), eps = 0.004;
  g.traverse((o) => {
    if (!o.isMesh || o.userData.mask || o.userData.bakeOnly) return;
    const geo = o.geometry; tris += (geo.index ? geo.index.count : geo.attributes.position.count) / 3;
    bb.setFromObject(o, true); const y = bb.max.y; top = Math.max(top, y);
    // the bands it reaches into: a third of the footprint's depth each, back (−) to front (+), along z and along x
    for (let k = 0; k < 3; k++) {
      const z0 = -D / 2 + (D * k) / 3, z1 = z0 + D / 3, x0 = -W / 2 + (W * k) / 3, x1 = x0 + W / 3;
      if (bb.max.z > z0 + eps && bb.min.z < z1 - eps) z[k] = Math.max(z[k], y);
      if (bb.max.x > x0 + eps && bb.min.x < x1 - eps) x[k] = Math.max(x[k], y);
    }
  });
  const u = (v) => Math.ceil(v * KIT * 10) / 10;
  { const c = g.children.length === 1 ? g.children[0] : null; if (c && !c.isMesh && (c.scale.x < 1 || c.scale.z < 1)) console.error(`${e.id}: squeezed into its footprint, × ${c.scale.x.toFixed(3)} × ${c.scale.z.toFixed(3)}`); }
  if (e.mirror) x.reverse();   // (built mirrored in the city: world.js cityTemplate)
  rows.push({ id: e.id, tris, top: u(top), z: z.map(u), x: x.map(u) });
}
const OUT = new URL('../../src/render3d/cityheights.js', import.meta.url);
const js = `// @ts-check
// cityheights.js — Solmere's kit pieces' heights, written by tools/actor-lab/solmere-heights.mjs --write from buildkit.js
// (never edit: change the kit and run it again; --check says whether this is current). Each piece's tallest point in
// Luminati's units over each third of its footprint, back to front: along z (z[0] its −z third … z[2] its +z, the door's
// side) and along x. convert.js city stands a piece where the camera's ray from every street clears each band.
/** @type {Record<string, { z: number[], x: number[] }>} */
export const CITY_PH = {
${rows.map((r) => `  ${r.id}: { z: [${r.z.join(', ')}], x: [${r.x.join(', ')}] },`).join('\n')}
};
`;
const { writeFileSync, existsSync } = await import('node:fs');
if (args.includes('--write')) { writeFileSync(OUT, js); console.log('wrote', OUT.pathname); }
else if (args.includes('--check')) { const ok = existsSync(OUT) && readFileSync(OUT, 'utf8') === js; console.log(ok ? 'cityheights.js is current' : 'cityheights.js is stale: run with --write'); process.exit(ok ? 0 : 1); }
else if (args.includes('--json')) console.log(JSON.stringify(rows));
else { let all = 0; for (const r of rows) { all += r.tris; console.log(`${r.id.padEnd(26)} tris ${String(r.tris).padStart(6)}  top ${String(r.top).padStart(5)}  z ${r.z.map((v) => String(v).padStart(5)).join(' ')}   x ${r.x.map((v) => String(v).padStart(5)).join(' ')}`); } console.log('tris in all', all); }
