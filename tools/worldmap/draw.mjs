// draw.mjs — the Old Provinces of Solmere as the Lantern Guild's wall map (docs/world-map-proposal.md): ink on
// parchment in the old style, the coasts ragged, hills hatched, woods in little crowns, the imperial roads ruled
// straight with their dead beacon-towers, the blank corners left blank. Deterministic (seeded), so a re-run draws the
// same map; edit the places below and run it again.
//   node tools/worldmap/draw.mjs [out.jpg]   → docs/img/world/old-provinces.jpg (and .svg beside it)
// The labels are set in IM Fell English (assets/fonts, OFL), the game's own face; Chromium renders the SVG. The places
// are the game's own data (src/ui/wallmap.js: the World map's pins stand on them), and a default run also writes the
// copy the game loads, assets/maps/old-provinces.jpg.
import { writeFileSync, mkdirSync, copyFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = resolve(process.argv[2] || join(ROOT, 'docs', 'img', 'world', 'old-provinces.jpg'));
const { PLACES, EMBERFALL } = await import(pathToFileURL(join(ROOT, 'src', 'ui', 'wallmap.js')).href);
// Emberfall is the corner the game has built: its sites stand where the game's own overlands put them (src/sim/outdoor.js
// exits, through wallmap.js EMBERFALL), so the Guild's map and the land you walk agree (art critic pass 12: the Fens were
// drawn upside down). A hidden site stays off the map until the game reveals it, as on the World map.
const { createOutdoor } = await import(pathToFileURL(join(ROOT, 'src', 'sim', 'outdoor.js')).href);
const { SITES: GAME_SITES } = await import(pathToFileURL(join(ROOT, 'src', 'sim', 'sites.js')).href);
const EMBER = [];
for (const r of ['vale', 'fens', 'reach', 'greenwood', 'heights']) for (const e of createOutdoor(1, 'overland', r).exits) {   // (v1.143: the Reach's too; v1.168 the Greenwood's; H2 the Heights', the Pilgrims' Stair's door at the Hospice)
  if (e.to !== 'dungeon' || !GAME_SITES[e.site] || (GAME_SITES[e.site].hidden && e.site !== 'ember_throne') || e.site === 'mere_tower') continue;   // (T6: the Throne's gate pinned, hidden till Into Her Hand as it is; its name the map's own, below)   // (the Tower stands in Solmere's Mere: Wenna's punt goes there)
  const [x, y] = EMBERFALL[r]((e.x0 + e.x1) / 2, (e.y0 + e.y1) / 2);
  EMBER.push({ id: e.site, x: Math.round(x), y: Math.round(y), name: GAME_SITES[e.site].name.replace(/^The /, 'the '), ruin: ['barrows', 'sunken_chapel', 'drowned_abbey', 'haddow_crypt'].includes(e.site) });
}
// and their water (art critic pass 13): the Vale's river and the Fens' drowned canal as the game lays them (each land's
// widest river; the mill-race is too small for a wall), the whole of each, drawn under the coast so both run to the sea
const WATER = {};
for (const r of ['vale', 'fens']) {
  const pts = [...createOutdoor(1, 'overland', r).rivers].sort((a, b) => b.w - a.w)[0].pts;
  WATER[r] = pts.filter((_, i) => i % 3 === 0 || i === pts.length - 1).map(([x, y]) => EMBERFALL[r](x, y).map((v) => Math.round(v)));
}
// the canal starts where the Fens do, not up in the Vale (v1.143: the Fens' top edge on the map)
{ const top = 1691, a = WATER.fens, i = a.findIndex(([, y]) => y >= top);
  if (i > 0) { const [x0, y0] = a[i - 1], [x1, y1] = a[i]; WATER.fens = [[Math.round(x0 + ((x1 - x0) * (top - y0)) / (y1 - y0)), top], ...a.slice(i)]; } }
const W = 1200, H = 2400;                 // portrait, the shape of a phone held upright (the owner)

// ── chance, seeded ───────────────────────────────────────────────────────────────────────────────────────────────────
let seed = 0x5017e7e;
const rand = () => { seed = (seed + 0x6d2b79f5) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const rr = (a, b) => a + (b - a) * rand();
const f1 = (v) => v.toFixed(1);

// ── ink ──────────────────────────────────────────────────────────────────────────────────────────────────────────────
const INK = '#3b2a1c', INK2 = '#5a4330', RED = '#8a3a22', SEA = '#cdbf9c', PAPER = '#eadcbc';
const out = [];
const add = (s) => out.push(s);

// a ragged line through points: each edge split and nudged, again and again (midpoint displacement)
function ragged(pts, closed, rough = 0.18, depth = 5) {
  let p = pts.slice();
  for (let d = 0; d < depth; d++) {
    const q = [];
    for (let i = 0; i < (closed ? p.length : p.length - 1); i++) {
      const a = p[i], b = p[(i + 1) % p.length], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const nx = -(b[1] - a[1]) / (len || 1), ny = (b[0] - a[0]) / (len || 1), k = (rand() - 0.5) * len * rough;
      q.push(a, [(a[0] + b[0]) / 2 + nx * k, (a[1] + b[1]) / 2 + ny * k]);
    }
    if (!closed) q.push(p[p.length - 1]);
    p = q;
  }
  return p;
}
const pathOf = (pts, closed) => 'M' + pts.map((p) => f1(p[0]) + ',' + f1(p[1])).join('L') + (closed ? 'Z' : '');
const inside = (pt, poly) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if (((yi > pt[1]) !== (yj > pt[1])) && pt[0] < ((xj - xi) * (pt[1] - yi)) / (yj - yi) + xi) c = !c; } return c; };

// ── the land (portrait, the owner: "more elongated and taller to fit mobile portrait mode"): the island runs north to
// south, the Heights at the top, Emberfall at the foot ────────────────────────────────────────────────────────────────
const COAST = ragged([[300, 250], [420, 205], [520, 168], [620, 190], [720, 158], [820, 198], [900, 250], [960, 330], [1010, 420], [990, 520],
  [1040, 620], [1062, 720], [1020, 800], [1000, 850], [1010, 905], [1045, 930], [1046, 1000], [1068, 1038], [1046, 1075], [1040, 1130],   // (v1.150: the Tidemark's coast as its overland has it: Tollhaven's harbour bay, the Lamp Fort's headland, the bay under Gullwick)
  [1000, 1170], [962, 1192], [1000, 1260], [1032, 1340],
  [1010, 1450], [1042, 1560], [1000, 1680], [962, 1780], [982, 1860], [900, 1940], [820, 1975], [740, 1945], [680, 2005], [620, 2080],
  [560, 2160], [480, 2200], [400, 2192], [320, 2168], [240, 2120], [200, 2040], [222, 1960], [170, 1880], [190, 1780], [160, 1680],
  [200, 1600], [262, 1560], [250, 1500], [180, 1462], [150, 1380], [190, 1300], [160, 1200], [200, 1100], [150, 1000], [172, 880],
  [140, 780], [180, 680], [160, 580], [210, 480], [200, 380], [250, 300]], true, 0.2, 5);
const ISLES = [
  ragged([[1085, 875], [1125, 880], [1132, 922], [1090, 930]], true, 0.3, 4),                 // the Gull Isles
  ragged([[1098, 958], [1140, 962], [1136, 1002], [1096, 996]], true, 0.3, 4),
  ragged([[62, 1000], [104, 994], [110, 1040], [70, 1046]], true, 0.3, 4),                     // the western skerries
  ragged([[80, 860], [106, 856], [110, 884], [84, 888]], true, 0.3, 4),
  ragged([[760, 2110], [818, 2102], [830, 2142], [772, 2152]], true, 0.3, 4),                  // the southern rocks
];

// ── the frame of the drawing ─────────────────────────────────────────────────────────────────────────────────────────
add(`<defs>
  <radialGradient id="vig" cx="50%" cy="50%" r="72%"><stop offset="60%" stop-color="#000" stop-opacity="0"/><stop offset="100%" stop-color="#3b2208" stop-opacity="0.38"/></radialGradient>
  <filter id="grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="7"/><feColorMatrix values="0 0 0 0 0.23  0 0 0 0 0.16  0 0 0 0 0.09  0 0 0 0.10 0"/></filter>
  <filter id="blot" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.006" numOctaves="3" seed="3"/><feColorMatrix values="0 0 0 0 0.45  0 0 0 0 0.33  0 0 0 0 0.16  0 0 0 0.32 -0.06"/></filter>
  <filter id="rough"><feTurbulence type="fractalNoise" baseFrequency="0.04" numOctaves="2" seed="11"/><feDisplacementMap in="SourceGraphic" scale="2.2"/></filter>
</defs>`);
add(`<rect width="${W}" height="${H}" fill="${PAPER}"/>`);
add(`<rect width="${W}" height="${H}" filter="url(#blot)"/>`);
// the sea: a shade darker, and the old engravers' ripple-lines along every shore
add(`<rect x="40" y="40" width="${W - 80}" height="${H - 80}" fill="${SEA}" opacity="0.35"/>`);
for (const [w, o] of [[44, 0.07], [30, 0.09], [18, 0.12], [8, 0.16]]) {
  add(`<path d="${pathOf(COAST, true)}" fill="none" stroke="${INK2}" stroke-width="${w}" stroke-opacity="${o}" stroke-linejoin="round"/>`);
  for (const isle of ISLES) add(`<path d="${pathOf(isle, true)}" fill="none" stroke="${INK2}" stroke-width="${w * 0.6}" stroke-opacity="${o}" stroke-linejoin="round"/>`);
}
add(`<path d="${pathOf(COAST, true)}" fill="${PAPER}" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round" filter="url(#rough)"/>`);
add(`<clipPath id="land"><path d="${pathOf(COAST, true)}"/></clipPath>`);
for (const isle of ISLES) add(`<path d="${pathOf(isle, true)}" fill="${PAPER}" stroke="${INK}" stroke-width="2" filter="url(#rough)"/>`);

// ── marks: hills, peaks, woods, marsh ────────────────────────────────────────────────────────────────────────────────
// a peak in the old style: a lopsided caret, its shadow side hatched
function peak(x, y, h, w, dark = false) {
  const top = [x + rr(-0.15, 0.15) * w, y - h], l = [x - w, y], r = [x + w, y];
  let s = `<path d="M${f1(l[0])},${f1(l[1])} L${f1(top[0])},${f1(top[1])} L${f1(r[0])},${f1(r[1])}" fill="${dark ? '#4a3a2e' : PAPER}" fill-opacity="${dark ? 0.55 : 1}" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/>`;
  const n = Math.max(2, Math.round(h / 5));
  for (let i = 1; i < n; i++) { const t = i / n, ax = top[0] + (r[0] - top[0]) * t, ay = top[1] + (r[1] - top[1]) * t; s += `<path d="M${f1(ax)},${f1(ay)} l${f1(-w * 0.32 * (1 - t * 0.4))},${f1(h * 0.18)}" stroke="${INK}" stroke-width="1" opacity="0.8"/>`; }
  return s;
}
function hill(x, y, w) { return `<path d="M${f1(x - w)},${f1(y)} Q${f1(x)},${f1(y - w * 0.9)} ${f1(x + w)},${f1(y)}" fill="none" stroke="${INK}" stroke-width="1.3"/><path d="M${f1(x + w * 0.25)},${f1(y - w * 0.32)} l${f1(w * 0.3)},${f1(w * 0.18)}" stroke="${INK}" stroke-width="0.9"/>`; }
function tree(x, y, s) { const b = s * 0.55; return `<path d="M${f1(x)},${f1(y + s * 0.2)} l0,${f1(s * 0.7)}" stroke="${INK}" stroke-width="1.1"/><path d="M${f1(x - s * 0.8)},${f1(y + s * 0.35)} a${f1(b)},${f1(b)} 0 0 1 ${f1(s * 0.3)},${f1(-s * 0.95)} a${f1(b)},${f1(b)} 0 0 1 ${f1(s)},${f1(-s * 0.15)} a${f1(b)},${f1(b)} 0 0 1 ${f1(s * 0.3)},${f1(s * 1.1)} z" fill="${PAPER}" stroke="${INK}" stroke-width="1.2"/><path d="M${f1(x + s * 0.15)},${f1(y - s * 0.1)} q${f1(s * 0.35)},${f1(s * 0.1)} ${f1(s * 0.4)},${f1(s * 0.4)}" fill="none" stroke="${INK}" stroke-width="0.8"/>`; }
function pine(x, y, s) { return `<path d="M${f1(x)},${f1(y - s * 1.3)} L${f1(x - s * 0.55)},${f1(y)} L${f1(x + s * 0.55)},${f1(y)} Z" fill="${PAPER}" stroke="${INK}" stroke-width="1.1"/><path d="M${f1(x)},${f1(y)} l0,${f1(s * 0.4)}" stroke="${INK}" stroke-width="1"/>`; }
function reeds(x, y, s) { return `<path d="M${f1(x - s)},${f1(y)} h${f1(s * 2)} M${f1(x)},${f1(y)} l0,${f1(-s * 1.1)} M${f1(x - s * 0.5)},${f1(y)} l${f1(-s * 0.25)},${f1(-s * 0.8)} M${f1(x + s * 0.5)},${f1(y)} l${f1(s * 0.25)},${f1(-s * 0.8)}" stroke="${INK}" stroke-width="1" fill="none"/>`; }

// scatter marks inside an area, roughly evenly, back to front
function scatter(poly, n, minD, make) {
  const xs = poly.map((p) => p[0]), ys = poly.map((p) => p[1]), pts = [];
  for (let t = 0; t < n * 40 && pts.length < n; t++) {
    const p = [rr(Math.min(...xs), Math.max(...xs)), rr(Math.min(...ys), Math.max(...ys))];
    if (inside(p, poly) && inside(p, COAST) && pts.every((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) > minD)) pts.push(p);
  }
  pts.sort((a, b) => a[1] - b[1]); for (const p of pts) add(make(p[0], p[1]));
}
// a chain of peaks along a line
// (art critic pass 13: the Vale's north range ran out over the Grey Sea) a peak stands only where both ends of its foot,
// and a little past them, are on land
const onLand = (x, y, w) => inside([x - w - 6, y], COAST) && inside([x + w + 6, y], COAST) && inside([x, y - 4], COAST);
let peaksAtSea = 0;
function range(line, n, h, w, dark = false) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1), seg = t * (line.length - 1), k = Math.min(line.length - 2, Math.floor(seg)), u = seg - k, a = line[k], b = line[k + 1];
    pts.push([a[0] + (b[0] - a[0]) * u + rr(-10, 10), a[1] + (b[1] - a[1]) * u + rr(-12, 12), h * rr(0.7, 1.25), w * rr(0.8, 1.2)]);
  }
  pts.sort((p, q) => p[1] - q[1]); for (const p of pts) { if (!onLand(p[0], p[1], p[3])) { peaksAtSea++; continue; } add(peak(p[0], p[1], p[2], p[3], dark)); }
}

// rivers first (marks sit over them), roads after the land
const RIVERS = [
  [[600, 576], [594, 650], [580, 720], [572, 800], [588, 900], [602, 1090]],                    // the Sol, from under the Lip to the Mere (v1.148: as the Heights' overland runs it)
  [[680, 1200], [780, 1300], [880, 1400], [960, 1480], [1020, 1540]],                            // the Long Water, the Mere to the sea
  [[820, 840], [880, 880], [950, 920], [1020, 960]],                                             // the Highmarch water, to Tollhaven
  [[430, 1330], [470, 1260], [505, 1205], [532, 1168]],                                          // the Ashwater, from the Reach up to the Mere (v1.143)
];
for (const rv of RIVERS) { const p = ragged(rv, false, 0.35, 4); add(`<path d="${pathOf(p, false)}" fill="none" stroke="${INK2}" stroke-width="2" stroke-linecap="round" opacity="0.85"/>`); }
const MERE = ragged([[520, 1130], [580, 1100], [670, 1110], [690, 1150], [640, 1195], [550, 1192], [510, 1162]], true, 0.25, 4);
add(`<path d="${pathOf(MERE, true)}" fill="${SEA}" fill-opacity="0.75" stroke="${INK}" stroke-width="1.8"/>`);
for (let i = 0; i < 4; i++) add(`<path d="M${535 + i * 30},${1135 + (i % 2) * 24} h20" stroke="${INK2}" stroke-width="0.9" opacity="0.6"/>`);
add(`<path d="${pathOf(WATER.vale, false)}" fill="none" stroke="${INK2}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" opacity="0.85" clip-path="url(#land)"/>`);   // the Vale's river, as the game runs it, out to the Bight
add(`<path d="${pathOf(WATER.fens, false)}" fill="none" stroke="${INK2}" stroke-width="2.4" stroke-dasharray="14 5" opacity="0.8" clip-path="url(#land)"/>`);   // the drowned canal, as the Fens lay it, to the sea

// the land's marks
const HEIGHTS_C = [600, 520];
for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2, rad = rr(78, 92); const x = HEIGHTS_C[0] + Math.cos(a) * rad * 1.25, y = HEIGHTS_C[1] + Math.sin(a) * rad * 0.8; if (Math.sin(a) > 0.55 && Math.abs(Math.cos(a)) < 0.3) continue; add(peak(x, y + 10, rr(26, 40), rr(14, 20))); }   // the crater's rim, open to the south (the Pilgrims' Stair)
range([[240, 390], [310, 350], [380, 345], [430, 368]], 9, 44, 21); range([[770, 368], [830, 345], [900, 350], [960, 400]], 9, 44, 21);   // the Pale Heights (the name between them)
range([[230, 470], [300, 440]], 5, 32, 17); range([[900, 450], [970, 480]], 5, 32, 17);
range([[250, 1256], [320, 1252], [380, 1258], [450, 1270]], 10, 28, 16, true);                 // the Cinder Reach: black hills (v1.143: under the Mere; v1.168 down off its top edge, the Reach's name over them inside its own land, not in the Greenwood's)
range([[220, 1500], [300, 1520], [420, 1528]], 9, 24, 14, true);
add(peak(200, 1296, 60, 32, true)); add(`<path d="M188,1238 q12,-13 24,0" fill="none" stroke="${INK}" stroke-width="1.4"/>`);   // Kell's dead volcano, and its smoke
for (let i = 0; i < 3; i++) add(`<path d="M${203 + i * 4},${1228 - i * 6} q${8 + i * 3},-10 0,-${18 + i * 6} q-${8 + i * 3},-10 0,-${18 + i * 4}" fill="none" stroke="${INK2}" stroke-width="1" opacity="${0.5 - i * 0.12}"/>`);
range([[205, 1858], [280, 1846], [360, 1850], [440, 1866]], 11, 22, 13);                      // the Vale's north range (the Scrag Warren; v1.143 the Vale at the foot)
range([[930, 820], [985, 800], [1015, 840]], 5, 24, 13);                                      // the Highmarch fells
scatter([[120, 832], [300, 826], [440, 836], [446, 900], [446, 1060], [436, 1108], [300, 1114], [120, 1110]], 190, 17, (x, y) => tree(x, y, rr(7, 10)));   // the Greenwood (v1.143: up under the Heights, west; v1.168 inside its land, LAND_AREA.greenwood, so the fog doesn't cut its trees, and clear of the Reach's name)
scatter([[420, 1960], [510, 1960], [530, 2090], [470, 2130], [410, 2060]], 22, 18, (x, y) => tree(x, y, rr(6, 8)));                      // the Vale's woods
scatter([[200, 470], [330, 470], [380, 580], [240, 620]], 26, 17, (x, y) => pine(x, y, rr(8, 11)));                                      // pines under the Heights
scatter([[830, 470], [960, 480], [990, 610], [850, 620]], 24, 17, (x, y) => pine(x, y, rr(8, 11)));
scatter([[546, 1640], [916, 1630], [976, 1790], [956, 1940], [636, 1950], [546, 1910]], 64, 16, (x, y) => reeds(x, y, rr(5, 7)));      // the Greywater Fens (v1.143: east of the Vale, above it; v1.146 down beside its north-east)
scatter([[460, 1340], [600, 1300], [610, 1470], [500, 1500]], 12, 34, (x, y) => hill(x, y, rr(10, 14)));                                 // the downs
scatter([[190, 1580], [490, 1580], [500, 1800], [200, 1810]], 12, 34, (x, y) => hill(x, y, rr(10, 14)));   // (the downs between the Reach and the Vale)
scatter([[700, 980], [900, 950], [950, 1100], [760, 1130]], 12, 34, (x, y) => hill(x, y, rr(10, 14)));

// ── the imperial roads, ruled straight from Solmere, with their dead beacon-towers ──────────────────────────────────
const SOL = PLACES.solmere;   // (v1.175: the city's coach stop stands on it, wallmap.js)
// (v1.167) the Greenwood's Tithe Road ruled straight from its east edge over Hollin Ford to the Root Granary, Rookstead's track off it (outdoor.js GREENWOOD)
const GW = (x, y) => EMBERFALL.greenwood(x, y);
const ROADS = [[SOL, PLACES.saltmere, PLACES.greyholt, PLACES.thornwick], [SOL, PLACES.ashgate], [SOL, PLACES.brine, PLACES.highmarch, PLACES.tollhaven], [SOL, GW(262, 168), PLACES.hollin, GW(30, 122)], [GW(156, 156), PLACES.rookstead], [SOL, [600, 728]], [PLACES.ashgate, PLACES.kells_rest], [PLACES.tollhaven, PLACES.gullwick], [PLACES.greyholt, PLACES.ashgate]];   // (v1.143: the roads climb with the lands)
for (const r of ROADS) {
  add(`<path d="${pathOf(r, false)}" fill="none" stroke="${RED}" stroke-width="2" stroke-dasharray="9 6" opacity="0.8"/>`);
  for (let i = 0; i < r.length - 1; i++) {                      // a beacon-tower each long stretch
    const a = r[i], b = r[i + 1], n = Math.floor(Math.hypot(b[0] - a[0], b[1] - a[1]) / 150);
    for (let k = 1; k <= n; k++) { const t = k / (n + 1), x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t; add(`<path d="M${f1(x - 3)},${f1(y + 4)} l1,-11 h4 l1,11 z" fill="${INK}" opacity="0.75"/>`); }
  }
}
add(`<path d="M603,728 l12,-14 l-14,-18 l18,-18 l-15,-18 l15,-18 l-9,-15 l9,-15 l-6,-12" fill="none" stroke="${RED}" stroke-width="1.8" stroke-dasharray="5 4"/>`);   // the Pilgrims' Stair, the Hospice to the Lip (v1.148: the overland's switchbacks)

// ── places ───────────────────────────────────────────────────────────────────────────────────────────────────────────
const town = (x, y) => `<rect x="${x - 6}" y="${y - 6}" width="12" height="10" fill="${PAPER}" stroke="${INK}" stroke-width="1.5"/><path d="M${x - 7},${y - 6} l7,-7 l7,7" fill="${PAPER}" stroke="${INK}" stroke-width="1.5"/>`;
const hub = (x, y) => `<circle cx="${x}" cy="${y}" r="9" fill="${PAPER}" stroke="${INK}" stroke-width="2"/><circle cx="${x}" cy="${y}" r="4" fill="${RED}"/>`;
const site = (x, y) => `<path d="M${x - 5},${y + 4} l5,-9 l5,9 z" fill="${INK}"/>`;
const ruin = (x, y) => `<path d="M${x - 7},${y + 4} v-8 h3 v4 h3 v-6 h3 v5 h2 v5" fill="none" stroke="${INK}" stroke-width="1.4"/>`;
// Solmere: a great ring-wall on the Mere's shore, the Bowl, and the Great Beacon standing over all
add(`<circle cx="${SOL[0]}" cy="${SOL[1]}" r="34" fill="${PAPER}" stroke="${INK}" stroke-width="2.4"/>`);
for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; add(`<rect x="${f1(SOL[0] + Math.cos(a) * 34 - 3.5)}" y="${f1(SOL[1] + Math.sin(a) * 34 - 3.5)}" width="7" height="7" fill="${PAPER}" stroke="${INK}" stroke-width="1.3"/>`); }
add(`<path d="M${SOL[0] - 30},${SOL[1] + 8} a34,34 0 0 0 22,24" fill="none" stroke="${INK}" stroke-width="3" stroke-dasharray="3 5" opacity="0.6"/>`);   // a breach in the wall
add(`<ellipse cx="${SOL[0] + 14}" cy="${SOL[1] + 10}" rx="10" ry="7" fill="none" stroke="${INK}" stroke-width="1.6"/><ellipse cx="${SOL[0] + 14}" cy="${SOL[1] + 10}" rx="5" ry="3.2" fill="none" stroke="${INK}" stroke-width="1"/>`);   // the Bowl
add(`<path d="M${SOL[0] - 9},${SOL[1] + 4} l3,-46 h12 l3,46 z" fill="#1e1610" stroke="${INK}" stroke-width="1.4"/><path d="M${SOL[0] - 8},${SOL[1] - 42} h16 l-3,-9 h-10 z" fill="#1e1610"/>`);   // the Great Beacon: dark
// the Mere Tower: older than the empire, standing up out of the lake east of the city
add(`<path d="M661,1140 v-17 l3,-3 l2,2 l3,-4 l2,3 l3,-2 l2,3 v18 z" fill="#1e1610" stroke="${INK}" stroke-width="1.2"/><path d="M656,1141 q15,-4 30,0" fill="none" stroke="${INK}" stroke-width="1"/>`);
// the crater and the Throne in it
add(`<ellipse cx="${HEIGHTS_C[0]}" cy="${HEIGHTS_C[1]}" rx="52" ry="30" fill="${PAPER}" stroke="${INK}" stroke-width="1.8"/>`);
for (let i = 0; i < 9; i++) add(`<path d="M${f1(HEIGHTS_C[0] - 44 + i * 11)},${f1(HEIGHTS_C[1] - 16 + Math.abs(i - 4) * 2.5)} l4,9" stroke="${INK}" stroke-width="0.9"/>`);
add(`<path d="M${HEIGHTS_C[0] - 10},${HEIGHTS_C[1] + 8} v-12 l4,-6 l3,4 l3,-8 l3,8 l3,-4 l4,6 v12 z" fill="#1e1610"/>`);
for (const k of ['thornwick', 'ashgate', 'tollhaven', 'rookstead', 'frosthold']) add(hub(...PLACES[k]));
for (const k of ['greyholt', 'saltmere', 'reedholm', 'kells_rest', 'highmarch', 'brine', 'gullwick', 'hollin']) add(town(...PLACES[k]));
const SITES = [...EMBER.map((e) => [e.x, e.y, e.ruin ? 'ruin' : 'site']),
  [705, 475, 'ruin'], [696, 580, 'site'], [1104, 884, 'site'], [1012, 1204, 'ruin'], [1060, 1038, 'site']];   // (v1.150: the Gull Isles off the harbour, the Mole past Gullwick's ferry, the Lamp Fort on its headland, as the overland has them; v1.168: the Greenwood's from its overland, EMBER)
for (const [x, y, k] of SITES) add(k === 'ruin' ? ruin(x, y) : site(x, y));
add(`<path d="${pathOf(ragged([[652, 620], [672, 642], [690, 656], [714, 680]], false, 0.6, 3), false)}" fill="none" stroke="${INK}" stroke-width="2.6"/>`);   // the Soulcracks (v1.148: south-east of the Lip, as the overland has them)

// ── the old province lines, faint and dotted (the Guild's guess at where one ends) ────────────────────────────────
const BORDERS = [[[160, 610], [350, 622], [375, 640], [372, 820], [600, 826], [768, 818], [770, 640], [860, 640], [1040, 630]],   // the Heights' foot (v1.143: the lands climb; v1.148 down the Sol to the Hospice, as the overland runs)
  [[600, 826], [585, 900], [565, 1000], [545, 1090]],                                                       // the Greenwood | the Tidemark
  [[120, 1168], [300, 1162], [460, 1172], [530, 1150]],                                                      // the Greenwood | the Reach (v1.167: under its square)
  [[690, 1200], [800, 1300], [1040, 1340]],                                                                  // the Tidemark's foot
  [[515, 1170], [520, 1360], [518, 1556]],                                                                   // the Reach | Solmere and the Fens
  [[160, 1556], [330, 1560], [518, 1556], [700, 1540], [1040, 1530]],                                        // the Reach's and the Tidemark's foot
  [[518, 1556], [522, 1700], [524, 1860], [526, 1940], [575, 1975], [620, 2040], [640, 2200]]];               // the Vale | the Fens (v1.146: the Fens' corner beside the Vale's north-east)
for (const bd of BORDERS) add(`<path d="${pathOf(ragged(bd, false, 0.25, 3), false)}" fill="none" stroke="${INK}" stroke-width="1.6" stroke-dasharray="1 7" stroke-linecap="round" opacity="0.55" clip-path="url(#land)"/>`);

// ── lettering ────────────────────────────────────────────────────────────────────────────────────────────────────────
const halo = `paint-order="stroke" stroke="${PAPER}" stroke-width="5" stroke-linejoin="round"`;
const label = (x, y, txt, size, o = {}) => add(`<text x="${x}" y="${y}" font-family="${o.sc ? 'Fell SC' : o.it ? 'Fell It' : 'Fell'}" font-size="${size}" fill="${o.fill || INK}" text-anchor="${o.anchor || 'middle'}" letter-spacing="${o.ls || 0}" ${o.halo === false ? '' : halo}${o.rot ? ` transform="rotate(${o.rot} ${x} ${y})"` : ''}${o.op ? ` opacity="${o.op}"` : ''}>${txt}</text>`);
// the regions: spaced capitals, and the band under each in red, in whoever's hand added it later
// (v1.143) a land a band, climbing the map: the lowest at its foot, the highest at its head
const REG = [[300, 1770, ['THE HOLLOW VALE'], '1 – 9'], [720, 1590, ['THE GREYWATER', 'FENS'], '10 – 18'], [336, 1192, ['THE CINDER REACH'], '19 – 30'], [862, 1012, ['THE TIDEMARK'], '31 – 45'], [360, 962, ['THE GREENWOOD'], '46 – 60'], [600, 300, ['THE PALE HEIGHTS'], '61 – 75']];
for (const [x, y, lines, lv] of REG) { lines.forEach((l, i) => label(x, y + i * 30, l, 28, { sc: true, ls: 4 })); label(x, y + (lines.length - 1) * 30 + 26, `levels ${lv}`, 20, { it: true, fill: RED }); }
label(522, 1652, 'EMBERFALL', 20, { sc: true, ls: 6, op: 0.8 }); label(522, 1674, 'the Vale and the Fens', 15, { it: true, op: 0.8 });   // (v1.146: on the line between the two, above them; it stood in the Fens once they moved down)
label(600, 1250, 'SOLMERE', 32, { sc: true, ls: 8 }); label(600, 1276, 'the dead capital · the Bowl', 17, { it: true }); label(600, 1296, 'the Great Beacon', 17, { it: true });
label(600, 480, 'the Ember Throne', 16, { it: true });
label(600, 1088, 'the Mere', 15, { it: true }); label(684, 1124, 'the Mere Tower', 15, { it: true, anchor: 'start' });
const T = [['thornwick', 'Thornwick', 0, 28], ['greyholt', 'Greyholt', 44, 6], ['saltmere', 'Saltmere', 0, 26], ['reedholm', 'Reedholm', 0, 26], ['ashgate', 'Ashgate', 0, 28], ['kells_rest', 'Kell’s Rest', 0, 26],
  ['frosthold', 'Frosthold', 0, 28], ['glass', 'the Glass Keep', 0, -14], ['tollhaven', 'Tollhaven', 30, -22], ['highmarch', 'Highmarch', 0, -16], ['brine', 'Brine Cross', 0, 26], ['gullwick', 'Gullwick', -48, 6],
  ['rookstead', 'Rookstead', 0, 28], ['hollin', 'Hollin Ford', 0, -14]];
for (const [k, n, dx, dy] of T) { const [x, y] = PLACES[k]; label(x + dx, y + dy, n, ['thornwick', 'ashgate', 'tollhaven', 'rookstead', 'frosthold'].includes(k) ? 25 : 20); }
const EMBER_DX = { canal_locks: 44, toadking_mound: -18, tithe_mill: 30, drowned_abbey: 44, haddow_crypt: -30, sunken_chapel: 36, root_granary: 52 };   // (v1.168: the Granary's name off the coast, east of its mark)
const EMBER_DY = { sunken_chapel: 26, haddow_crypt: -14, root_granary: 6 };   // (above its mark: the Vale's river runs under it)
const S = [...EMBER.filter((e) => e.id !== 'pilgrims_stair' && e.id !== 'soulcracks' && e.id !== 'praetory' && e.id !== 'ember_throne').map((e) => [e.x + (EMBER_DX[e.id] || 0), e.y + (EMBER_DY[e.id] || 24), e.name]),   // (the Stair named along its path, below; H3 the Soulcracks by the cracks' own name, below; H4 the Praetory by its ruin's)
  [742, 664, 'the Soulcracks'], [696, 602, 'the Praetory'], [652, 742, 'the Frozen Hospice'], [1104, 866, 'the Gull Isles'], [1030, 1230, 'the Drowned Mole'], [1078, 1064, 'the Lamp Fort']];
for (const [x, y, n] of S) label(x, y, n, 17, { it: true });
label(70, 1300, 'THE GREY SEA', 28, { sc: true, ls: 12, rot: -90, halo: false, op: 0.75 });
label(1135, 1450, 'THE NARROW SEA', 28, { sc: true, ls: 12, rot: 90, halo: false, op: 0.75 });
label(800, 2215, 'THE SALT DEEPS', 26, { sc: true, ls: 12, halo: false, op: 0.75 });
label(600, 118, 'the White Waste', 22, { it: true, halo: false, op: 0.7 });
label(990, 196, 'Here the map', 18, { it: true, halo: false, op: 0.55 }); label(990, 216, 'is not finished.', 18, { it: true, halo: false, op: 0.55 });
label(900, 1410, 'the Long Water', 17, { it: true, rot: 42 });
label(578, 930, 'the Sol', 17, { it: true, rot: -88 });
label(500, 1268, 'the Ashwater', 17, { it: true, rot: -58 });
label(624, 706, 'the Pilgrims’ Stair', 17, { it: true, anchor: 'start' });

label(830, 2075, 'the Bight of Sol', 14, { it: true, halo: false, op: 0.7 });
add(`<g transform="translate(-1782,700)"><path d="M1835,1060 q14,-26 28,0 q14,26 28,0 q14,-26 28,0" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/><path d="M1828,1062 q-12,-16 -2,-24 q10,-4 12,8" fill="${PAPER}" stroke="${INK}" stroke-width="2"/><circle cx="1830" cy="1046" r="1.6" fill="${INK}"/></g>`);   // a sea-serpent, because there always is one

// ── the cartouche, the rose, the key, the scale and the border ─────────────────────────────────────────────────────
add(`<g transform="translate(280,2300)"><rect x="-200" y="-56" width="400" height="104" fill="${PAPER}" stroke="${INK}" stroke-width="2"/><rect x="-192" y="-48" width="384" height="88" fill="none" stroke="${INK}" stroke-width="1"/></g>`);
label(280, 2280, 'The Old Provinces', 32, { sc: true, ls: 3, halo: false });
label(280, 2306, 'of Solmere', 22, { it: true, halo: false });
label(280, 2330, 'as the Lantern Guild knows them, in the 301st year of the Dim', 13, { it: true, halo: false });
const rose = [1050, 2270];
add(`<g transform="translate(${rose[0]},${rose[1]}) scale(0.8)"><circle r="62" fill="none" stroke="${INK}" stroke-width="1.4"/><circle r="56" fill="none" stroke="${INK}" stroke-width="0.8"/>`
  + [0, 90, 180, 270].map((a) => `<path d="M0,0 L-11,-11 L0,-70 L11,-11 Z" fill="${PAPER}" stroke="${INK}" stroke-width="1.4" transform="rotate(${a})"/><path d="M0,0 L0,-70 L11,-11 Z" fill="${INK}" transform="rotate(${a})"/>`).join('')
  + [45, 135, 225, 315].map((a) => `<path d="M0,0 L-7,-7 L0,-44 L7,-7 Z" fill="${PAPER}" stroke="${INK}" stroke-width="1.1" transform="rotate(${a})"/>`).join('') + `<circle r="5" fill="${RED}"/></g>`);
label(rose[0], rose[1] - 64, 'N', 22, { sc: true, halo: false });
add(`<g transform="translate(660,2316)">` + [0, 1, 2, 3].map((i) => `<rect x="${i * 40}" y="0" width="40" height="7" fill="${i % 2 ? PAPER : INK}" stroke="${INK}" stroke-width="1.2"/>`).join('') + `</g>`);
label(740, 2308, 'leagues', 14, { it: true, halo: false }); label(660, 2342, '0', 12, { halo: false }); label(740, 2342, '50', 12, { halo: false }); label(820, 2342, '100', 12, { halo: false });
add(`<g transform="translate(80,96)">`
  + `<g>${hub(0, 0)}</g><g transform="translate(0,26)">${town(0, 0)}</g><g transform="translate(0,52)">${site(0, 0)}</g><g transform="translate(0,76)">${ruin(0, 0)}</g>`
  + `<path d="M-12,100 h24" stroke="${RED}" stroke-width="2" stroke-dasharray="9 6"/><path d="M-3,128 l1,-11 h4 l1,11 z" fill="${INK}"/></g>`);
for (const [i, t] of ['a region’s town', 'a town or waystation', 'a dungeon or site', 'a ruin', 'an imperial road', 'a dead beacon-tower'].entries()) label(100, 101 + i * 25 + (i > 3 ? 2 : 0), t, 14, { it: true, anchor: 'start', halo: false });
add(`<rect x="22" y="22" width="${W - 44}" height="${H - 44}" fill="none" stroke="${INK}" stroke-width="3"/><rect x="34" y="34" width="${W - 68}" height="${H - 68}" fill="none" stroke="${INK}" stroke-width="1.2"/>`);
for (const [x, y] of [[34, 34], [W - 34, 34], [34, H - 34], [W - 34, H - 34]]) add(`<circle cx="${x}" cy="${y}" r="9" fill="${PAPER}" stroke="${INK}" stroke-width="1.6"/><circle cx="${x}" cy="${y}" r="3" fill="${RED}"/>`);
add(`<rect width="${W}" height="${H}" filter="url(#grain)"/>`);
add(`<rect width="${W}" height="${H}" fill="url(#vig)"/>`);

// ── out ──────────────────────────────────────────────────────────────────────────────────────────────────────────────
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${out.join('\n')}</svg>`;
mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT.replace(/\.(jpg|png)$/, '.svg'), svg);
const font = (f) => pathToFileURL(join(ROOT, 'assets', 'fonts', f)).href;
const html = `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face { font-family: 'Fell'; src: url('${font('im-fell-english.woff2')}'); }
@font-face { font-family: 'Fell It'; src: url('${font('im-fell-english-italic.woff2')}'); }
@font-face { font-family: 'Fell SC'; src: url('${font('im-fell-english-sc.woff2')}'); }
html, body { margin: 0; background: ${PAPER}; }</style></head><body>${svg}</body></html>`;
const tmp = OUT.replace(/\.(jpg|png)$/, '.render.html');
writeFileSync(tmp, html);
const { chromium } = await import(pathToFileURL(join(ROOT, 'node_modules', 'playwright', 'index.mjs')).href);
const b = await chromium.launch({ executablePath: process.env.CHROME || '/opt/pw-browsers/chromium' }).catch(() => chromium.launch());
const p = await b.newPage({ viewport: { width: W, height: H } });
await p.goto(pathToFileURL(tmp).href); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(300);
await p.screenshot({ path: OUT, type: OUT.endsWith('.png') ? 'png' : 'jpeg', ...(OUT.endsWith('.png') ? {} : { quality: 86 }) });
await b.close();
const { unlinkSync } = await import('node:fs'); unlinkSync(tmp);
console.log('drew', OUT);
console.log(`${peaksAtSea} peaks kept off the sea`);
if (!process.argv[2]) {
  const A = join(ROOT, 'assets', 'maps'); mkdirSync(A, { recursive: true }); copyFileSync(OUT, join(A, 'old-provinces.jpg')); console.log('copied', join(A, 'old-provinces.jpg'));
  // the coast, for the World map's fog: a land you can walk is lit to its shore and a little past, not to a ruled line
  // across the sea (src/ui/worldmap.js; art critic pass 13). Every other point, whole map units.
  // and each dungeon's mark (v1.143: the World map puts its stars beside it), hidden ones too: the map shows them once found
  const sites = {}; for (const r of ['vale', 'fens', 'reach']) for (const e of createOutdoor(1, 'overland', r).exits) if (e.to === 'dungeon' && GAME_SITES[e.site] && !sites[e.site]) sites[e.site] = EMBERFALL[r]((e.x0 + e.x1) / 2, (e.y0 + e.y1) / 2).map((v) => Math.round(v));
  writeFileSync(join(A, 'old-provinces.json'), JSON.stringify({ w: W, h: H, coast: COAST.filter((_, i) => i % 2 === 0).map(([x, y]) => [Math.round(x), Math.round(y)]), sites }) + '\n');
}
