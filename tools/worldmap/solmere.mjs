// solmere.mjs — Solmere's city plan (docs/solmere-plan.md; the owner, 2026-12-02: "build the solmere capital city. It
// should be at least 3x the proposed size to fit other players. Services are at diff locations not central like the main
// regions"). A top-down surveyor's plan in the wall map's hand (tools/worldmap/streets.mjs's paper, ink and IM Fell),
// north up, in the sim's own tiles, drawn from the layout the sim builds from (src/sim/solmere.js): the walls and gates,
// the quarters, the streets, every place's footprint and door, the arrival and the walks from it, the signposts and the
// stand-ins' stations, and the city beside Thornwick and the proposal's at one scale. Deterministic (seeded); a plan, not
// a bake.
//   node tools/worldmap/solmere.mjs [outDir] [--table]   → docs/img/towns/solmere-plan.jpg (--table: the places and their
//   walks as a Markdown table on stdout, and the layout's rules checked: src/sim/solmere.js checkLayout)
import { writeFileSync, mkdirSync, unlinkSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const L = await import(pathToFileURL(join(ROOT, 'src', 'sim', 'solmere.js')).href);
const { CITY, ARRIVAL, BASIN, QUARTERS, STREETS, GATES, BREACH, PUNT, PLACES, SIGNPOSTS, STATIONS, blocks, walkOf, checkLayout } = L;
const argv = process.argv.slice(2);
const OUT = resolve(argv[0] && !argv[0].startsWith('--') ? argv[0] : join(ROOT, 'docs', 'img', 'towns'));

const PAPER = '#e9dfc6', INK = '#3b2f24', DIM = '#6e5e4a', GOLD = '#b8862e', SVC = '#d9ae4e';
const C = {
  land: '#d8ccaa', flag: '#cfc5ae', flagEdge: '#bdb197', mud: '#8e7d62', mere: '#7f9298', dirt: '#c2a77e', deck: '#a88a62',
  wall: '#d6cdb8', tenement: '#a58a72', low: '#c9b48e', shell: '#8b7a66', green: '#8fa06a', tree: '#5f7444',
  live: '#c98a3c', held: '#a690a8', landmark: '#2c2420', embassy: '#b7a2b9', basin: '#b9b2a2', yard: '#d8cfb8',
};
let seed = 0x501e3e;
const rand = () => { seed = (seed + 0x6d2b79f5) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const f1 = (v) => (+v).toFixed(1);
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/'/g, '&#39;');

// ── the sheet's frame ────────────────────────────────────────────────────────────────────────────────────────────────
const EX = [-14, 4, 394, 380];                 // the plan's extent, tiles (the scene and a little of its margin)
const S = 3, W = 1400, OX = (W - (EX[2] - EX[0]) * S) / 2, OY = 150;
const X = (x) => OX + (x - EX[0]) * S, Y = (y) => OY + (y - EY0()) * S;
function EY0() { return EX[1]; }
const PH = (EX[3] - EX[1]) * S;
const layers = { ground: [], streets: [], streetTop: [], blds: [], walls: [], marks: [], text: [] };
const rect = (x0, y0, x1, y1, fill, layer = 'ground', o = '') => layers[layer].push(`<rect x="${f1(X(x0))}" y="${f1(Y(y0))}" width="${f1((x1 - x0) * S)}" height="${f1((y1 - y0) * S)}" fill="${fill}" ${o}/>`);
const note = (x, y, s, o = {}) => layers.text.push(`<text x="${f1(X(x))}" y="${f1(Y(y))}" text-anchor="${o.anchor || 'middle'}" font-family="${o.font || 'Fell It'}" font-size="${o.size || 12}" fill="${o.ink || INK}" stroke="${o.halo || PAPER}" stroke-width="${o.halo === 'none' ? 0 : 3}" paint-order="stroke"${o.rot ? ` transform="rotate(${o.rot} ${f1(X(x))} ${f1(Y(y))})"` : ''}${o.ls ? ` letter-spacing="${o.ls}"` : ''}${o.op ? ` opacity="${o.op}"` : ''}>${esc(s)}</text>`);
const overlaps = (a, b, m = 0) => a[0] < b[2] + m && a[2] > b[0] - m && a[1] < b[3] + m && a[3] > b[1] - m;

// ── the ground: the Mere, the mud flats it left, the land round the walls ───────────────────────────────────────────
rect(EX[0], EX[1], EX[2], EX[3], C.land);
for (let i = 0; i < 14; i++) layers.ground.push(`<ellipse cx="${f1(X(EX[0] + rand() * 408))}" cy="${f1(Y(80 + rand() * 300))}" rx="${f1((8 + rand() * 14) * S)}" ry="${f1((5 + rand() * 9) * S)}" fill="#cfc19c" opacity="0.7"/>`);
rect(EX[0], EX[1], EX[2], 58, C.mud);
layers.ground.push(`<path d="M${f1(X(EX[0]))},${f1(Y(EX[1]))} H${f1(X(EX[2]))} V${f1(Y(22))} ${Array.from({ length: 21 }, (_, i) => `L${f1(X(EX[2] - i * 20.4))},${f1(Y(18 + Math.sin(i * 1.7) * 3 + (rand() - 0.5) * 3))}`).join(' ')} Z" fill="${C.mere}"/>`);
note(60, 12, 'the Mere', { size: 15 }); note(300, 12, 'the Mere Tower a black stump far out', { size: 12.5 });
note(300, 44, 'the mud flats, where the lake was before it dropped twenty feet', { size: 11.5, ink: '#f1e6cc', halo: 'none' });

// ── the streets ──────────────────────────────────────────────────────────────────────────────────────────────────────
const SURF = { flag: C.flag, deck: C.deck, dirt: C.dirt };
for (const s of STREETS) {
  const pts = s.pts.map(([x, y]) => `${f1(X(x))},${f1(Y(y))}`).join(' ');
  layers.streets.push(`<polyline points="${pts}" fill="none" stroke="${INK}" stroke-width="${f1(s.w * S + 1.6)}" stroke-linecap="butt" opacity="0.7"/>`);
  layers.streetTop.push(`<polyline points="${pts}" fill="none" stroke="${SURF[s.surface] || C.flag}" stroke-width="${f1(s.w * S)}" stroke-linecap="butt"${s.surface === 'deck' ? ' stroke-dasharray="2 1.2"' : ''}/>`);
  if (s.colonnade) for (const side of [-1, 1]) for (let x = s.pts[0][0] + 6; x < s.pts[1][0] - 2; x += 7) if (rand() > 0.22) layers.blds.push(`<circle cx="${f1(X(x))}" cy="${f1(Y(s.pts[0][1] + side * (s.w / 2 + 0.6)))}" r="${f1(rand() < 0.3 ? 1.6 : 2.2)}" fill="#efe7d4" stroke="${INK}" stroke-width="0.8"/>`);
}
// the square round the Basin, and the Basin: a stepped octagon, dry
layers.streetTop.push(`<circle cx="${f1(X(BASIN.x))}" cy="${f1(Y(BASIN.y))}" r="${f1(BASIN.plaza * S)}" fill="${C.flag}" stroke="${INK}" stroke-width="1"/>`);
for (const [r, fill] of [[BASIN.r, '#c6bfae'], [BASIN.r - 2.5, '#b3ab98'], [BASIN.r - 5, '#a39a86']]) {
  const oct = Array.from({ length: 8 }, (_, k) => { const a = (k + 0.5) * Math.PI / 4; return `${f1(X(BASIN.x + Math.cos(a) * r))},${f1(Y(BASIN.y + Math.sin(a) * r))}`; }).join(' ');
  layers.blds.push(`<polygon points="${oct}" fill="${fill}" stroke="${INK}" stroke-width="1.1"/>`);
}

// ── the blocks: insulae round their courts, low sheds in front of the Basin, roofless shells, the Clans' green ───────────
const feet = PLACES.map((p) => p.foot);
const clearOf = (b) => !feet.some((f) => overlaps(b, f, 2)) && Math.hypot((b[0] + b[2]) / 2 - BASIN.x, (b[1] + b[3]) / 2 - BASIN.y) > BASIN.plaza + 4;
const lot = (b, kind) => {
  if (!clearOf(b)) return;
  const [x0, y0, x1, y1] = b;
  if (kind === 'shell') { layers.blds.push(`<rect x="${f1(X(x0))}" y="${f1(Y(y0))}" width="${f1((x1 - x0) * S)}" height="${f1((y1 - y0) * S)}" fill="none" stroke="${INK}" stroke-width="0.9" stroke-dasharray="3 2"/>`); for (let i = 0; i < 2; i++) layers.blds.push(`<circle cx="${f1(X(x0 + rand() * (x1 - x0)))}" cy="${f1(Y(y0 + rand() * (y1 - y0)))}" r="1.3" fill="${DIM}"/>`); return; }
  layers.blds.push(`<rect x="${f1(X(x0))}" y="${f1(Y(y0))}" width="${f1((x1 - x0) * S)}" height="${f1((y1 - y0) * S)}" fill="${kind === 'low' ? C.low : C.tenement}" stroke="${INK}" stroke-width="0.8"/>`);
};
for (const b of blocks()) {
  const { x0, y0, x1, y1, fill } = b;
  if (fill === 'yard') continue;
  if (fill === 'green') { rect(x0, y0, x1, y1, C.green, 'ground'); continue; }
  // a row of frontages round the block, 11 deep (a low block's 5), a door every 7–9 tiles; the court open inside
  const d = fill === 'low' ? 5 : 11, kind = fill === 'low' ? 'low' : fill === 'shell' ? 'shell' : 'tenement';
  const run = (ax, ay, bx, by, horiz) => {
    const len = horiz ? bx - ax : by - ay, n = Math.max(1, Math.round(len / (fill === 'low' ? 7 : 9))), step = len / n;
    for (let i = 0; i < n; i++) {
      const a = i * step + 0.4, e = (i + 1) * step - 0.4, k = kind === 'tenement' && rand() < 0.12 ? 'shell' : kind;
      if (fill === 'low' && rand() < 0.25) continue;
      lot(horiz ? [ax + a, ay, ax + e, by] : [ax, ay + a, bx, ay + e], k);
    }
  };
  run(x0, y0, x1, y0 + d, true); run(x0, y1 - d, x1, y1, true);
  run(x0, y0 + d, x0 + d, y1 - d, false); run(x1 - d, y0 + d, x1, y1 - d, false);
}

// ── the places ───────────────────────────────────────────────────────────────────────────────────────────────────────
const n = new Map(); let k = 0;
const order = [...PLACES].sort((a, b) => (a.service ? 0 : a.live ? 1 : a.kind === 'landmark' ? 3 : 2) - (b.service ? 0 : b.live ? 1 : b.kind === 'landmark' ? 3 : 2));
for (const p of order) n.set(p.id, ++k);
for (const p of PLACES) {
  const [x0, y0, x1, y1] = p.foot, fill = p.service ? SVC : p.kind === 'landmark' ? C.landmark : p.kind === 'embassy' ? C.embassy : p.live ? C.live : C.held;
  if (p.id === 'dry_basin') continue;
  if (p.kind === 'muster') {
    rect(x0, y0, x1, y1, C.yard, 'streetTop', `stroke="${INK}" stroke-width="1"`);
    for (let i = 0; i < 6; i++) { const cx = 172 + (i % 3) * 22, cy = i < 3 ? 124 : 140; layers.blds.push(`<rect x="${f1(X(cx - 1))}" y="${f1(Y(cy - 1))}" width="${f1(2 * S)}" height="${f1(2 * S)}" fill="${INK}"/><text x="${f1(X(cx))}" y="${f1(Y(cy - 2.4))}" text-anchor="middle" font-family="Fell" font-size="9" fill="${INK}">${i + 1}</text>`); }
  } else if (p.kind === 'quay') {
    // (the quay is a street; Wenna's punt at its end)
    layers.blds.push(`<path d="M${f1(X(PUNT.x - 5))},${f1(Y(PUNT.y - 2))} q${f1(5 * S)},${f1(-3 * S)} ${f1(10 * S)},0 l${f1(-1.5 * S)},${f1(3 * S)} h${f1(-7 * S)} z" fill="#6b5236" stroke="${INK}" stroke-width="1"/>`);
  } else if (p.kind === 'aqueduct') {
    for (let x = x0 + 2; x < x1; x += 5) layers.blds.push(`<rect x="${f1(X(x))}" y="${f1(Y(y0))}" width="${f1(2 * S)}" height="${f1((y1 - y0) * S)}" fill="#cbbf9f" stroke="${INK}" stroke-width="0.8"/>`);
    layers.blds.push(`<line x1="${f1(X(x0 - 4))}" y1="${f1(Y((y0 + y1) / 2))}" x2="${f1(X(x1))}" y2="${f1(Y((y0 + y1) / 2))}" stroke="${INK}" stroke-width="2.2" stroke-dasharray="6 2"/>`);
  } else if (p.id === 'clans_close') {
    for (let i = 0; i < 16; i++) layers.blds.push(`<circle cx="${f1(X(x0 + 3 + rand() * (x1 - x0 - 6)))}" cy="${f1(Y(y0 + 3 + rand() * (y1 - y0 - 6)))}" r="${f1((1.8 + rand() * 1.6) * S)}" fill="${C.tree}" stroke="${INK}" stroke-width="0.7" opacity="0.92"/>`);
    rect(x0, y0, x1, y1, 'none', 'blds', `stroke="${INK}" stroke-width="1.2" stroke-dasharray="5 3"`);
  } else {
    layers.blds.push(`<rect x="${f1(X(x0))}" y="${f1(Y(y0))}" width="${f1((x1 - x0) * S)}" height="${f1((y1 - y0) * S)}" fill="${fill}" stroke="${INK}" stroke-width="${p.service ? 1.8 : 1.2}"/>`);
    if (p.id === 'great_beacon') layers.blds.push(`<circle cx="${f1(X((x0 + x1) / 2))}" cy="${f1(Y((y0 + y1) / 2))}" r="${f1(5 * S)}" fill="#14100c" stroke="#f1e6cc" stroke-width="1"/>`);
  }
  // its door: a small wedge on the face it opens on
  if (p.door && p.face) {
    const [dx, dy] = p.door;
    layers.marks.push(p.face === 'x' ? `<path d="M${f1(X(x1))},${f1(Y(dy) - 5)} l7,5 l-7,5 z" fill="${INK}"/>` : `<path d="M${f1(X(dx) - 5)},${f1(Y(y1))} l5,7 l5,-7 z" fill="${INK}"/>`);
  }
  // its number
  const cx = p.kind === 'quay' ? PUNT.x + 9 : p.kind === 'aqueduct' ? x0 + 8 : (x0 + x1) / 2, cy = p.kind === 'quay' ? PUNT.y + 10 : p.kind === 'aqueduct' ? y0 - 6 : (y0 + y1) / 2;
  const col = p.service ? '#7a2e1e' : p.live ? '#8a5a1e' : p.kind === 'landmark' ? '#1e1610' : '#5a3a6a';
  layers.marks.push(`<circle cx="${f1(X(cx))}" cy="${f1(Y(cy))}" r="9.5" fill="${col}" stroke="${PAPER}" stroke-width="1.3"/><text x="${f1(X(cx))}" y="${f1(Y(cy))}" dy="0.36em" text-anchor="middle" font-family="Fell" font-size="12" fill="#f4ead2">${n.get(p.id)}</text>`);
  if (p.service) note((x0 + x1) / 2, y0 - 2.2, p.name.replace(/^The /, ''), { font: 'Fell', size: 13 });
}
note(BASIN.x, BASIN.y + 1.2, 'the Dry Basin', { size: 11.5 });

// ── the walls, their towers and gates, the breach ────────────────────────────────────────────────────────────────────
const [wx0, wy0, wx1, wy1] = CITY.walls, gapAt = (side, v) => GATES.filter((g) => g.side === side).map((g) => (side === 'n' || side === 's' ? g.x : g.y)).concat(side === 'n' ? [(BREACH.x0 + BREACH.x1) / 2] : []).some((q) => Math.abs(q - v) < (side === 'n' && Math.abs(v - (BREACH.x0 + BREACH.x1) / 2) < 12 ? 10 : 5));
const wallRun = (ax, ay, bx, by) => layers.walls.push(`<line x1="${f1(X(ax))}" y1="${f1(Y(ay))}" x2="${f1(X(bx))}" y2="${f1(Y(by))}" stroke="${INK}" stroke-width="${f1(3 * S + 2)}"/><line x1="${f1(X(ax))}" y1="${f1(Y(ay))}" x2="${f1(X(bx))}" y2="${f1(Y(by))}" stroke="${C.wall}" stroke-width="${f1(3 * S)}"/>`);
for (const [side, a, b, fixed] of [['n', wx0, wx1, wy0], ['s', wx0, wx1, wy1], ['w', wy0, wy1, wx0], ['e', wy0, wy1, wx1]]) {
  let run = a;
  for (let v = a; v <= b; v++) {
    const gap = gapAt(side, v);
    if (gap && run !== null) { if (v - 1 > run) (side === 'n' || side === 's') ? wallRun(run, fixed, v - 1, fixed) : wallRun(fixed, run, fixed, v - 1); run = null; }
    if (!gap && run === null) run = v;
  }
  if (run !== null && run < b) (side === 'n' || side === 's') ? wallRun(run, fixed, b, fixed) : wallRun(fixed, run, fixed, b);
}
const tower = (x, y, r = 4) => layers.walls.push(`<rect x="${f1(X(x - r))}" y="${f1(Y(y - r))}" width="${f1(2 * r * S)}" height="${f1(2 * r * S)}" fill="${C.wall}" stroke="${INK}" stroke-width="1.4"/>`);
for (const x of [wx0, 150, 250, wx1]) for (const y of [wy0, wy1]) tower(x, y);
for (const y of [110, 300]) for (const x of [wx0, wx1]) tower(x, y);
for (const g of GATES) {
  if (g.id === 'breach') continue;
  const along = g.side === 'n' || g.side === 's';
  for (const s of [-1, 1]) tower(along ? g.x + s * 8 : g.x, along ? g.y : g.y + s * 8, 3.4);
  if (g.id === 'arch') layers.walls.push(`<path d="M${f1(X(g.x - 2))},${f1(Y(g.y - 5))} h${f1(4 * S)} v${f1(10 * S)} h${f1(-4 * S)} z" fill="none" stroke="${INK}" stroke-width="1.6"/>`);
}
for (let i = 0; i < 9; i++) layers.walls.push(`<ellipse cx="${f1(X(BREACH.x0 - 2 + rand() * (BREACH.x1 - BREACH.x0 + 4)))}" cy="${f1(Y(wy0 - 3 + rand() * 6))}" rx="${f1((1.2 + rand() * 1.8) * S)}" ry="${f1((0.9 + rand() * 1.2) * S)}" fill="#b4a990" stroke="${INK}" stroke-width="0.8"/>`);

// ── the streets' and quarters' names, the gates' roads ───────────────────────────────────────────────────────────────
for (const s of STREETS) if (s.name && !/road|Road/.test(s.name) && s.id !== 'quay') {
  const [[ax, ay], [bx]] = s.pts, vert = ax === bx, mx = s.id === 'cardo' ? ax : (ax + bx) / 2 + (s.id === 'via' ? 20 : -10), my = s.id === 'cardo' ? 280 : ay;
  note(mx, my, s.name, { size: 12.5, rot: vert ? -90 : 0, halo: SURF[s.surface] });
}
note(PUNT.x + 4, 32, 'the Long Quay', { size: 11.5, rot: -90, halo: C.deck });
const QPOS = { basin: [196, 238], beacon: [70, 128], palace: [296, 84], mint: [275, 153], canal: [222, 340], archive: [70, 344], aqueduct: [118, 236], empty: [296, 324] };
for (const q of QUARTERS) { const [x, y] = QPOS[q.id]; note(x, y, q.name.replace(/^the /, '').toUpperCase(), { font: 'Fell SC', size: 15, ls: 2, ink: '#5a4a38', op: 0.85 }); }
for (const g of GATES) {
  const off = { w: [-4, -9], e: [4, -9], n: [0, -6], s: [0, 13] }[g.side], anchor = g.side === 'w' ? 'end' : g.side === 'e' ? 'start' : 'middle';
  note(g.x + off[0], g.y + off[1], g.name, { font: 'Fell', size: 13, anchor });
  if (g.land || g.id === 'canal_gate') note(g.x + off[0], g.y + off[1] + 5.2, g.land ? { reach: 'to the Reach', greenwood: 'to the Greenwood', heights: 'to the Heights', tidemark: 'to the Tidemark' }[g.land] : 'to Saltmere: shut', { size: 11, anchor, ink: DIM });
  if (g.exit) layers.marks.push(`<rect x="${f1(X(g.exit[0]))}" y="${f1(Y(g.exit[1]))}" width="${f1((g.exit[2] - g.exit[0]) * S)}" height="${f1((g.exit[3] - g.exit[1]) * S)}" fill="none" stroke="#7a2e1e" stroke-width="1.4" stroke-dasharray="3 2"/>`);
}
note((BREACH.x0 + BREACH.x1) / 2 + 22, wy0 - 3, 'the breach', { size: 12.5 });

// ── the arrival and its walks; signposts; stations ──────────────────────────────────────────────────────────────────
for (const s of [10, 15, 20, 25]) { const r = (s * CITY.speed) / CITY.bends; layers.marks.push(`<circle cx="${f1(X(ARRIVAL.x))}" cy="${f1(Y(ARRIVAL.y))}" r="${f1(r * S)}" fill="none" stroke="${GOLD}" stroke-width="1.4" stroke-dasharray="7 5" opacity="0.8"/>`); note(ARRIVAL.x + r * 0.71 + 1, ARRIVAL.y + r * 0.71 + 3, `${s} s`, { size: 12, ink: GOLD }); }
layers.marks.push(`<path d="M${f1(X(ARRIVAL.x))},${f1(Y(ARRIVAL.y) - 9)} l2.6,6.2 6.6,0.5 -5,4.3 1.6,6.5 -5.8,-3.5 -5.8,3.5 1.6,-6.5 -5,-4.3 6.6,-0.5 z" fill="${GOLD}" stroke="${INK}" stroke-width="1"/>`);
note(ARRIVAL.x + 4, ARRIVAL.y + 9.5, 'you arrive (the coach stand)', { size: 12, anchor: 'start', ink: '#7a5a1a' });
for (const s of SIGNPOSTS) layers.marks.push(`<g stroke="${INK}" stroke-width="1.4"><line x1="${f1(X(s.x))}" y1="${f1(Y(s.y) + 5)}" x2="${f1(X(s.x))}" y2="${f1(Y(s.y) - 6)}"/><line x1="${f1(X(s.x) - 4)}" y1="${f1(Y(s.y) - 4)}" x2="${f1(X(s.x) + 5)}" y2="${f1(Y(s.y) - 4)}"/></g><rect x="${f1(X(s.x) + 1)}" y="${f1(Y(s.y) - 6)}" width="5" height="4" fill="${GOLD}"/>`);
for (const t of STATIONS) layers.marks.push(`<circle cx="${f1(X(t.x))}" cy="${f1(Y(t.y))}" r="2.1" fill="#3f6fa0" stroke="${PAPER}" stroke-width="0.7"/>`);

// ── the sheet ────────────────────────────────────────────────────────────────────────────────────────────────────────
const svc = PLACES.filter((p) => p.service), far = Math.max(...GATES.map((g) => walkOf(g.inside).byStreets), walkOf([PUNT.x, PUNT.y + 4]).byStreets);
const rows = order.map((p) => ({ p, w: p.door ? walkOf(p.door) : null }));
const keyRows = Math.ceil(rows.length / 2), KY = OY + PH + 112, INSET_H = 270;
const H = KY + keyRows * 23 + 70 + INSET_H + 40;
const svg = [];
svg.push(`<rect width="${W}" height="${H}" fill="#d9ccb0"/><rect x="14" y="14" width="${W - 28}" height="${H - 28}" fill="${PAPER}" stroke="${INK}" stroke-width="1.4"/>`);
svg.push(`<text x="40" y="62" font-family="Fell SC" font-size="38" fill="${INK}" letter-spacing="3">Solmere, the city</text>`);
svg.push(`<text x="40" y="92" font-family="Fell It" font-size="17" fill="${DIM}">the dead capital on the Mere · the Lamphall’s walls · from the Reach’s opening · where every company meets</text>`);
const area = (wx1 - wx0) * (wy1 - wy0);
svg.push(`<text x="${W - 40}" y="62" text-anchor="end" font-family="Fell It" font-size="16" fill="${DIM}">${wx1 - wx0} × ${wy1 - wy0} tiles inside the walls · ${area.toLocaleString('en-GB')} tiles² · ${(area / CITY.proposal).toFixed(2)} × the proposal</text>`);
svg.push(`<text x="40" y="122" font-family="Fell It" font-size="15" fill="${INK}">The five services each in a quarter of its own, the Basin in the middle for meeting: walks from the coach stand at ${CITY.speed} tiles a second.</text>`);
svg.push(`<g>${[...layers.ground, ...layers.streets, ...layers.streetTop].join('')}</g>`);
svg.push(`<g>${[...layers.blds, ...layers.walls, ...layers.marks, ...layers.text].join('')}</g>`);
// compass and the camera
const cx = W - 70, cy = OY + 60;
svg.push(`<g font-family="Fell" fill="${INK}"><circle cx="${cx}" cy="${cy}" r="30" fill="${PAPER}" stroke="${INK}"/><polygon points="${cx},${cy - 26} ${cx + 6},${cy} ${cx},${cy + 4} ${cx - 6},${cy}" fill="${INK}"/><text x="${cx}" y="${cy - 34}" text-anchor="middle" font-size="14">N</text></g>`);
svg.push(`<defs><marker id="arr" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="${GOLD}"/></marker></defs><line x1="${cx + 30}" y1="${cy + 80}" x2="${cx + 8}" y2="${cy + 56}" stroke="${GOLD}" stroke-width="2.4" marker-end="url(#arr)"/><text x="${cx}" y="${cy + 100}" text-anchor="middle" font-family="Fell It" font-size="12" fill="${GOLD}">the camera</text>`);
// the scale and the legend
const sy = OY + PH + 26;
svg.push(`<g font-family="Fell It" font-size="12" fill="${INK}"><rect x="40" y="${sy}" width="${25 * S}" height="5" fill="${INK}"/><rect x="${40 + 25 * S}" y="${sy}" width="${25 * S}" height="5" fill="${PAPER}" stroke="${INK}"/><text x="40" y="${sy + 20}">0</text><text x="${40 + 50 * S}" y="${sy + 20}" text-anchor="middle">50 tiles</text></g>`);
const legend = [[SVC, 'a service'], [C.live, 'a place with a sheet'], [C.held, 'held for later'], [C.embassy, 'an embassy (held)'], [C.landmark, 'a landmark'], [C.tenement, 'tenements'], [C.low, 'one storey'], ['none', 'roofless shells'], ['#3f6fa0', 'stand-ins’ stations']];
let lx = 230; for (const [c, s] of legend) { svg.push(`<rect x="${lx}" y="${sy - 4}" width="12" height="12" fill="${c}" stroke="${INK}" stroke-width="0.8"${c === 'none' ? ' stroke-dasharray="3 2"' : ''}/><text x="${lx + 16}" y="${sy + 6}" font-family="Fell It" font-size="12" fill="${INK}">${esc(s)}</text>`); lx += 26 + s.length * 6.1; }
svg.push(`<text x="230" y="${sy + 30}" font-family="Fell It" font-size="12" fill="${INK}">◆ the arrival · dashed gold: 10, 15, 20, 25 s at the straight line × ${CITY.bends} · ┬ signposts · ▸ a door on the face it opens on · red dashes: the ways out (exits)</text>`);
// the key: every place, its quarter, its walk
svg.push(`<text x="40" y="${KY - 22}" font-family="Fell SC" font-size="16" fill="${INK}" letter-spacing="1.5">The places · walk from the arrival: the straight line × ${CITY.bends} / by the streets</text>`);
rows.forEach(({ p, w }, i) => {
  const col = i < keyRows ? 0 : 1, row = col ? i - keyRows : i, kx = 40 + col * (W - 80) / 2, yy = KY + row * 23;
  const colr = p.service ? '#7a2e1e' : p.live ? '#8a5a1e' : p.kind === 'landmark' ? '#1e1610' : '#5a3a6a';
  const q = QUARTERS.find((Q) => Q.id === p.quarter).name;
  svg.push(`<circle cx="${kx + 9}" cy="${yy - 4}" r="9" fill="${colr}"/><text x="${kx + 9}" y="${yy - 4}" dy="0.36em" text-anchor="middle" font-family="Fell" font-size="11.5" fill="#f4ead2">${n.get(p.id)}</text>`);
  svg.push(`<text x="${kx + 26}" y="${yy}" font-family="Fell" font-size="14" fill="${INK}">${esc(p.name)}${p.service ? ` <tspan font-family="Fell It" fill="${DIM}">(${p.service})</tspan>` : ''}<tspan font-family="Fell It" fill="${DIM}"> · ${esc(q)}${w ? ` · ${w.stated.toFixed(0)} / ${w.byStreets.toFixed(0)} s` : ''}</tspan></text>`);
});
// the inset: the city beside Thornwick's walls and the proposal's, at one scale
const IY = KY + keyRows * 23 + 40, IS = 0.8, ix0 = 60;
svg.push(`<text x="40" y="${IY}" font-family="Fell SC" font-size="16" fill="${INK}" letter-spacing="1.5">At one scale: the walls of Thornwick, the proposal’s Solmere, and this one</text>`);
const box = (x, w, h, label, sub, dash = '') => { svg.push(`<rect x="${x}" y="${IY + 18}" width="${w * IS}" height="${h * IS}" fill="${dash ? 'none' : '#d6cdb8'}" stroke="${INK}" stroke-width="2"${dash ? ` stroke-dasharray="${dash}"` : ''}/><text x="${x}" y="${IY + 18 + h * IS + 18}" font-family="Fell" font-size="13.5" fill="${INK}">${esc(label)}</text><text x="${x}" y="${IY + 18 + h * IS + 34}" font-family="Fell It" font-size="12" fill="${DIM}">${esc(sub)}</text>`); };
box(ix0, 102, 100, 'Thornwick (every town)', '102 × 100 · 10,200 tiles²');
box(ix0 + 140, 176, 160, 'the proposal (2026-11-27)', '176 × 160 · 28,160 tiles²', '6 4');
box(ix0 + 330, wx1 - wx0, wy1 - wy0, 'Solmere, built to this plan', `${wx1 - wx0} × ${wy1 - wy0} · ${area.toLocaleString('en-GB')} tiles² · ${(area / CITY.proposal).toFixed(2)} ×`);
svg.push(`<text x="${ix0 + 330 + (wx1 - wx0) * IS + 40}" y="${IY + 50}" font-family="Fell It" font-size="13.5" fill="${INK}">${svc.map((p) => `${p.name.replace(/^The /, '')}: ${walkOf(p.door).byStreets.toFixed(0)} s`).join(' · ')}</text>`);
svg.push(`<text x="${ix0 + 330 + (wx1 - wx0) * IS + 40}" y="${IY + 74}" font-family="Fell It" font-size="13.5" fill="${INK}">the farthest walk, by the streets: ${far.toFixed(0)} s (a gate or the punt) · the services ${Math.min(...svc.map((p) => walkOf(p.door).byStreets)).toFixed(0)}–${Math.max(...svc.map((p) => walkOf(p.door).byStreets)).toFixed(0)} s</text>`);
svg.push(`<text x="${ix0 + 330 + (wx1 - wx0) * IS + 40}" y="${IY + 98}" font-family="Fell It" font-size="13.5" fill="${INK}">the hub bar walks you to any service and opens it there; the signposts list every place</text>`);

// ── out ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
const problems = checkLayout();
if (argv.includes('--table')) {
  console.log('| # | Place | Quarter | Kind | Door (x, y) | Straight (tiles) | Stated (s, ×1.15) | By the streets (tiles · s) | Budget (s) |');
  console.log('|---|---|---|---|---|---|---|---|---|');
  for (const { p, w } of rows) console.log(`| ${n.get(p.id)} | ${p.name}${p.service ? ` (${p.service})` : ''} | ${QUARTERS.find((Q) => Q.id === p.quarter).name} | ${p.kind}${p.live ? '' : ', held'} | ${p.door ? p.door.join(', ') : '—'} | ${w ? w.straight.toFixed(0) : '—'} | ${w ? w.stated.toFixed(1) : '—'} | ${w ? `${w.streets.toFixed(0)} · ${w.byStreets.toFixed(1)}` : '—'} | ${w ? w.budget : '—'} |`);
  for (const g of GATES) { const w = walkOf(g.inside); console.log(`| — | ${g.name} | ${g.side} wall | gate${g.land ? `: ${g.land}` : ''} | ${g.x}, ${g.y} | ${w.straight.toFixed(0)} | ${w.stated.toFixed(1)} | ${w.streets.toFixed(0)} · ${w.byStreets.toFixed(1)} | ${w.budget} |`); }
  { const w = walkOf([PUNT.x, PUNT.y + 4]); console.log(`| — | Wenna Pike’s punt | the quay’s end | the Tower’s sheet | ${PUNT.x}, ${PUNT.y + 4} | ${w.straight.toFixed(0)} | ${w.stated.toFixed(1)} | ${w.streets.toFixed(0)} · ${w.byStreets.toFixed(1)} | ${w.budget} |`); }
  console.log(problems.length ? `\nlayout: ${problems.length} problems\n- ${problems.join('\n- ')}` : '\nlayout: every rule holds (checkLayout)');
}
mkdirSync(OUT, { recursive: true });
const font = (f) => pathToFileURL(join(ROOT, 'assets', 'fonts', f)).href;
const file = join(OUT, 'solmere-plan.jpg'), tmp = file.replace(/\.jpg$/, '.render.html');
writeFileSync(tmp, `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face { font-family: 'Fell'; src: url('${font('im-fell-english.woff2')}'); }
@font-face { font-family: 'Fell It'; src: url('${font('im-fell-english-italic.woff2')}'); }
@font-face { font-family: 'Fell SC'; src: url('${font('im-fell-english-sc.woff2')}'); }
html, body { margin: 0; }</style></head><body><svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${f1(H)}" viewBox="0 0 ${W} ${f1(H)}">${svg.join('\n')}</svg></body></html>`);
const { chromium } = await import(pathToFileURL(join(ROOT, 'node_modules', 'playwright', 'index.mjs')).href);
const b = await chromium.launch({ executablePath: process.env.CHROME || '/opt/pw-browsers/chromium' }).catch(() => chromium.launch());
const page = await b.newPage({ viewport: { width: W, height: Math.ceil(H) } });
await page.goto(pathToFileURL(tmp).href); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(200);
await page.screenshot({ path: file, type: 'jpeg', quality: 86 }); await page.close(); unlinkSync(tmp);
await b.close();
console.log('drew', file, problems.length ? `(layout: ${problems.length} problems)` : '(layout: every rule holds)');
