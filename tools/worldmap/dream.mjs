// dream.mjs — the Lampdream's Stillhome as the sim builds it, top-down (a PROTOTYPE: docs/dream-region-proposal.md,
// docs/art-critic-pass-dream.md round 6, the layout review): its ground (lawn, the lane and the orchard path, the
// wheat), what the sim walls, every uncanny piece by kind and its footprint, the orchard, the dreads' camps with their
// reach and arena, the Sleepers who only stand, the arrival, and the route through it (arrival → the village → the open
// ground → the Last Word). Drawn from src/sim/dream.js, outdoor.js buildDream and camps.js, so a before and an after come
// from two checkouts (--src).
//   node tools/worldmap/dream.mjs [out.png] [--src dir] [--title text]
import { writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const SRC = resolve(opt('--src', join(ROOT, 'src'))), OUT = resolve(args[0] && !args[0].startsWith('--') ? args[0] : join(ROOT, 'docs', 'img', 'dream', 'plan.png'));
const load = (f) => import(pathToFileURL(join(SRC, f)).href);
const { createOutdoor, G } = await load('sim/outdoor.js'), D = await load('sim/dream.js'), { campsOf } = await load('sim/camps.js');
const o = createOutdoor(1, 'overland', 'dream'), S = 6, PAD = 30;
const W = D.DREAM_W, H = D.DREAM_H;
// the ground a tile at a time (its material, walled or not), the sim's own grid
const cells = [];
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = (y + o.PAD) * o.GW + (x + o.PAD), m = o.tmat[i];
  cells.push(o.blocked[i] ? 1 : m === G.DIRT ? 2 : m === G.FIELD ? 3 : m === G.COBBLE ? 4 : 0);
}
const data = {
  W, H, S, PAD, cells, title: opt('--title', 'Stillhome as built'),
  pieces: D.DREAM_PIECES.map((p) => ({ k: p.k, x: p.x, y: p.y, f: p.foot || null, walk: !!p.walk })),
  orchard: D.DREAM_ORCHARD, figures: D.DREAM_FIGURES.map(([n, x, y]) => [n, x, y]), arrive: [D.DREAM_ARRIVE.x, D.DREAM_ARRIVE.y],
  camps: campsOf('dream').map((c) => ({ id: c.id, name: c.name, x: c.x, y: c.y, reach: c.reach, arena: c.arena, boss: !!c.boss })),
  route: D.DREAM_ROUTE || null,
};
const b = await chromium.launch(), p = await b.newPage();
const url = await p.evaluate((d) => {
  const { W, H, S, PAD } = d, c = document.createElement('canvas'); c.width = W * S + PAD * 2; c.height = H * S + PAD * 2 + 40;
  const g = c.getContext('2d'), X = (x) => PAD + x * S, Y = (y) => PAD + 40 + y * S;
  g.fillStyle = '#1c1820'; g.fillRect(0, 0, c.width, c.height);
  const COL = ['#7d8a62', '#3c3430', '#b49a6c', '#c8b06a', '#9a948a'];
  d.cells.forEach((k, i) => { g.fillStyle = COL[k]; g.fillRect(X(i % W), Y(Math.floor(i / W)), S, S); });
  g.font = 'bold 18px sans-serif'; g.fillStyle = '#eee'; g.fillText(d.title, PAD, 28);
  // the route, under everything else
  if (d.route) { g.strokeStyle = 'rgba(255,214,120,0.85)'; g.lineWidth = 4; g.setLineDash([10, 8]); g.beginPath(); d.route.forEach(([x, y], i) => (i ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y)))); g.stroke(); g.setLineDash([]); }
  for (const [x, y] of d.orchard) { g.fillStyle = '#3f6a3a'; g.beginPath(); g.arc(X(x), Y(y), S * 2.2, 0, Math.PI * 2); g.fill(); }
  g.font = '11px sans-serif'; g.textAlign = 'center';
  for (const q of d.pieces) {
    if (q.f) { g.strokeStyle = q.walk ? '#e0d0ff' : '#ff9a6a'; g.lineWidth = 2; g.strokeRect(X(q.x - q.f[0]), Y(q.y - q.f[1]), q.f[0] * 2 * S, q.f[1] * 2 * S); }
    g.fillStyle = '#ffd27a'; g.beginPath(); g.arc(X(q.x), Y(q.y), 3, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#fff'; g.fillText(q.k, X(q.x), Y(q.y) - 6);
  }
  for (const q of d.camps) {
    for (const [r, col] of [[q.arena, 'rgba(232,96,66,0.55)'], [q.reach, 'rgba(242,198,112,0.9)']]) { g.strokeStyle = col; g.lineWidth = 2; g.beginPath(); g.arc(X(q.x), Y(q.y), r * S, 0, Math.PI * 2); g.stroke(); }
    g.fillStyle = q.boss ? '#ff5050' : '#ffb050'; g.beginPath(); g.arc(X(q.x), Y(q.y), 6, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ffe0c0'; g.font = 'bold 12px sans-serif'; g.fillText(q.name, X(q.x), Y(q.y) + 20); g.font = '11px sans-serif';
  }
  for (const [n, x, y] of d.figures) { g.fillStyle = '#cfc8e8'; g.fillRect(X(x) - 3, Y(y) - 3, 6, 6); g.fillStyle = '#cfc8e8'; g.fillText(n.replace(/^npc_|^creature_/, ''), X(x), Y(y) + 14); }
  g.fillStyle = '#7fe0ff'; g.beginPath(); g.arc(X(d.arrive[0]), Y(d.arrive[1]), 7, 0, Math.PI * 2); g.fill(); g.fillStyle = '#7fe0ff'; g.font = 'bold 12px sans-serif'; g.fillText('arrival', X(d.arrive[0]) + 4, Y(d.arrive[1]) - 10);
  // a compass and the camera: north up; the camera sees from the south-east
  g.textAlign = 'left'; g.font = '12px sans-serif'; g.fillStyle = '#ccc'; g.fillText('N ↑   camera from the south-east ↖   1 tile = ' + S + ' px', c.width - 330, 28);
  return c.toDataURL('image/png');
}, data);
writeFileSync(OUT, Buffer.from(url.split(',')[1], 'base64'));
await b.close();
console.log(OUT);
