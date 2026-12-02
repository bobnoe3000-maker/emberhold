// @ts-check
// city.js — Solmere's rules that aren't layout (docs/solmere-plan.md §4–§6, step C1). The layout is solmere.js (walls,
// gates, quarters, streets, every place's door); the world is built from it by outdoor.js buildCity (scene 'city'); this
// module is what the sim, the compass and the UI ask of it. Pure: no clock, no chance, nothing from render, UI or the DOM.
//
// THE CITY'S WORLD (outdoor.js buildCity; createOutdoor(seed, 'city')), for the UI (C3) and the renderer (C2):
//   world.kind 'town'          the city is a town to every town rule (services, hire, the board, plaques, the hub bar)
//   world.city 'solmere'       what makes it the city: reach, the always-on bar, the compass's rows, the coach's `from`
//   world.solo true            companions held on the hero, not drawn (battle.js atEase; the renderer's `benched`)
//   world.region 'solmere'     its sellswords' roster (tavernRoster ids `solmere-<day>-<i>`) and the look; never a land:
//                              state.region stays the land you came in from (the Scroll's home, the coach's last)
//   world.name 'Solmere'
//   world.services             the five, as every town's: { kind, id: place id, name, place, x, y (the door's middle), door }
//   world.places               every place of solmere.js PLACES: { id, name, quarter, kind, service?, foot, face, door, x, y,
//                              storeys, live, job } (x, y the door's middle; a landmark's its footprint's)
//   world.cityGates            solmere.js GATES with { land, inside, exit } (never `world.gates`: that's a floor's gates)
//   world.signposts            [{ id, quarter, x, y, rows }]: rows (signpostRows) are every live place and gate with its walk
//                              from that signpost in whole seconds by the streets (static: nothing is priced at tap time)
//   world.hub                  the Basin's square (the town camera's focus and the hub bar's square, as a town's)
//   world.arrivals             default · coach (the arrival by the coach stand) · reach · greenwood · heights · tidemark
//                              (inside that land's gate)
//   world.exits                each gate's road out: { to: 'overland', region: land, arrive: 'solmere', gate, shut } (a
//                              shut land says `shut`, core.js landShut); the Canal Gate `closed` ("Another day."); none at
//                              the breach (it leads to the quay)
//   world.standins             [] — the stand-ins (C4, sim/standins.js) are put here each tick: runtime, never saved
//
// THE REACH RULE (plan §4): in the city a service command is taken only within CITY.reach (6) tiles, straight, of its
// place's door (`atService`); out of reach it's refused with where the place is (`farLine`: "The Mint Forge is in the
// Mint"). In every other town `atService` is `hasService`, so nothing changes there. Commands and their services:
//   tavern: boardAccept, boardTurnIn, hire, askAround, retrain, payWages · temple: respec, restyle, resurrect
//   inn: rest, dismiss, swap, release, expeditionSend · shop: buy, buyScroll, sell, buyBack · smith: upgrade, reforge
//   the coach stand: coach. (The shop's stock and the board's postings stay on hasService: when they're rolled mustn't
//   depend on where you stand.)
// The `visit { place }` command (core.js): the city, a place with a door, within reach: emits `visited { place, kind,
// service }` and changes nothing; the UI opens that place's sheet on it.

import { CITY, PLACES, GATES, SIGNPOSTS, QUARTERS, BASIN, walkOf } from './solmere.js';
import { LANDS, landId } from './regions.js';

export const CITY_SCENE = 'city';
export const CITY_ID = CITY.id;
/** tiles from a door within which its place's commands are taken (plan §4) */
export const CITY_REACH = CITY.reach;

/** @typedef {typeof PLACES[number]} Place */
/** a place by its id @param {string} id @returns {Place | null} */
export const placeById = (id) => PLACES.find((p) => p.id === id) || null;
const SVC = Object.fromEntries(PLACES.filter((p) => p.service).map((p) => [/** @type {string} */ (p.service), p]));
/** the city's place for a service kind (tavern … smith) or a place kind with a door (coach, muster, quay, …)
 * @param {string} kind @returns {Place | null} */
export const placeFor = (kind) => SVC[kind] || PLACES.find((p) => p.kind === kind && p.door) || null;
/** a quarter's name @param {string} q */
export const quarterName = (q) => { const Q = QUARTERS.find((x) => x.id === q); return Q ? Q.name : ''; };
const cap = (/** @type {string} */ s) => s.charAt(0).toUpperCase() + s.slice(1);
/** the refusal out of reach: where the place is (a draft for the Script Desk) @param {string} kind */
export const farLine = (kind) => { const P = placeFor(kind); return P ? `${cap(P.name)} is in ${quarterName(P.quarter)}` : ''; };

/** the straight distance from (x, y) to the middle of a place's door tile @param {Place} P @param {number} x @param {number} y */
export function doorDist(P, x, y) {
  if (!P.door) return Infinity;
  const dx = x - (P.door[0] + 0.5), dy = y - (P.door[1] + 0.5);
  return Math.sqrt(dx * dx + dy * dy);
}
/** is (x, y) within reach of this place's door? @param {Place | null} P @param {{ x: number, y: number }} p */
export const nearDoor = (P, p) => !!P && doorDist(P, p.x, p.y) <= CITY_REACH;

/** does the town you're in have this service at all (towns, waystations, the city)? @param {any} world @param {string} kind */
export function hasService(world, kind) {
  return !!world && world.kind === 'town' && (world.services || []).some((/** @type {any} */ v) => v.kind === kind);
}
/** can a command of this service be taken where the hero stands? hasService, and in the city within reach of its door
 * @param {any} world @param {string} kind @param {{ x: number, y: number }} p */
export function atService(world, kind, p) {
  if (!hasService(world, kind)) return false;
  return !world.city || nearDoor(placeFor(kind), p);
}
/** a service command's refusal (null: taken here): `away` out of every town, "<town> has no <noun>" in one without it,
 * and in the city out of reach where it is @param {any} world @param {string} kind @param {{ x: number, y: number }} p
 * @param {string} away @param {string} noun */
export function serviceRefusal(world, kind, p, away, noun) {
  if (!world || world.kind !== 'town') return away;
  if (!hasService(world, kind)) return `${world.name} has no ${noun}`;
  if (world.city && !atService(world, kind, p)) return farLine(kind);
  return null;
}
/** the place whose door the hero stands within reach of (the nearest), or null; only in the city
 * @param {any} world @param {number} x @param {number} y @returns {Place | null} */
export function placeAt(world, x, y) {
  if (!world || !world.city) return null;
  let best = null, bd = Infinity;
  for (const P of PLACES) { const d = doorDist(P, x, y); if (d <= CITY_REACH && d < bd) { bd = d; best = P; } }
  return best;
}
/** is (x, y) in the Basin's square (the compass's "the Basin" row isn't listed there)? */
export const inBasin = (/** @type {number} */ x, /** @type {number} */ y) => (x - BASIN.x) * (x - BASIN.x) + (y - BASIN.y) * (y - BASIN.y) <= BASIN.plaza * BASIN.plaza;

/** the gate a land's road leaves the city by; a land with no gate of its own (the Vale, the Fens) goes out by the
 * Quarry Gate, the Reach's road on to Ashgate and the Wickham road @param {string} land */
export function gateFor(land) { const g = GATES.find((q) => q.land === land); return g ? g.id : 'quarry_gate'; }

// ── walks: static, from the street graph (solmere.js walkOf), in whole seconds at the hero's speed ──────────────────
/** the places the compass, the signposts and the bar list: the five services, then the live places with a sheet */
export const LISTED = ['lamphall', 'palace_rooms', 'mint_forge', 'chandlery', 'hospice', 'muster_yard', 'exchange', 'coach_stand', 'long_quay'];
/** every live place and gate with its walk from (x, y) by the streets, nearest first: { id: 'place:<id>' | 'gate:<id>',
 * place?, gate?, land?, label, secs, live } @param {number} x @param {number} y */
export function signpostRows(x, y) {
  const rows = [];
  for (const P of PLACES) if (P.door && P.live) rows.push({ id: 'place:' + P.id, place: P.id, label: P.name, secs: Math.ceil(walkOf(P.door, [x, y]).byStreets), live: true });
  for (const P of PLACES) if (P.door && !P.live) rows.push({ id: 'place:' + P.id, place: P.id, label: P.name, secs: Math.ceil(walkOf(P.door, [x, y]).byStreets), live: false });
  for (const g of GATES) if (g.exit) rows.push({ id: 'gate:' + g.id, gate: g.id, land: g.land, label: g.name, secs: Math.ceil(walkOf(/** @type {[number, number]} */ ([g.inside[0], g.inside[1]]), [x, y]).byStreets), live: !!g.land });
  return rows.sort((a, b) => Number(b.live) - Number(a.live) || a.secs - b.secs);
}
/** the signposts, each with its rows (built once: pure data) */
export const SIGNPOST_ROWS = SIGNPOSTS.map((s) => ({ id: s.id, quarter: s.quarter, x: s.x, y: s.y, rows: signpostRows(s.x, s.y) }));

// ── the compass in the city (travel.js): one distance field from the hero, never a findPath a row ────────────────────
/** the BFS field from the hero's tile over the city's open tiles (8-way, no corner cutting), cached on the world for that
 * tile: Int32Array of steps (-1 unreached), indexed as the world's grid @param {any} w @param {number} px @param {number} py */
function fieldOf(w, px, py) {
  const GW = w.GW, GH = w.GH, P = w.PAD, at = (py + P) * GW + (px + P);
  if (w._cityField && w._cityField.at === at) return w._cityField.d;
  const d = new Int32Array(GW * GH).fill(-1), q = new Int32Array(GW * GH);
  const props = w.props && w.props.size ? w.props : null;
  const open = (/** @type {number} */ i) => !w.blocked[i] && !(props && props.has(`${(i % GW) - P},${Math.floor(i / GW) - P}`));
  if (at >= 0 && at < d.length) {
    let h = 0, t = 0; d[at] = 0; q[t++] = at;
    while (h < t) {
      const i = q[h++], x = i % GW, y = (i - x) / GW, n = d[i] + 1;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= GW || ny >= GH) continue;
        const j = ny * GW + nx; if (d[j] >= 0 || !open(j)) continue;
        if (dx && dy && (!open(y * GW + nx) || !open(ny * GW + x))) continue;
        d[j] = n; q[t++] = j;
      }
    }
  }
  w._cityField = { at, d };
  return d;
}
/** steps from the hero to a tile (or the nearest within `near`), or null @param {any} w @param {Int32Array} d */
function stepsTo(w, d, /** @type {number} */ tx, /** @type {number} */ ty, near = 0) {
  let b = null;
  for (let dy = -near; dy <= near; dy++) for (let dx = -near; dx <= near; dx++) {
    const X = tx + dx + w.PAD, Y = ty + dy + w.PAD; if (X < 0 || Y < 0 || X >= w.GW || Y >= w.GH) continue;
    const v = d[Y * w.GW + X]; if (v >= 0 && (b === null || v < b)) b = v;
  }
  return b;
}
/**
 * The compass's rows in the city: the Basin (not while you're in it), each place in LISTED (`place:<id>`, a walk to its
 * door that takes `visit` on arrival), the road out to the land you came from (`road-out`, as a town's) and each gate
 * (`gate:<id>`, greyed and saying why while its land is shut; the Canal Gate always), nearest first.
 * @param {{ world: any, state: any, landOpen?: (id: string) => boolean }} o @returns {any[]}
 */
export function cityDestinations({ world: w, state, landOpen = () => true }) {
  const p = state.player, px = Math.floor(p.x), py = Math.floor(p.y), d = fieldOf(w, px, py), out = [];
  if (!inBasin(p.x, p.y)) {
    const steps = stepsTo(w, d, BASIN.x + 10, BASIN.y + 22, 2);
    if (steps !== null) out.push({ id: 'basin', icon: 'square', label: 'The Basin', sub: `the coach and the Muster Yard · ${steps} steps`, tx: BASIN.x + 10, ty: BASIN.y + 22, near: 2, steps });
  }
  for (const id of LISTED) {
    const P = /** @type {Place} */ (placeById(id)), [tx, ty] = /** @type {[number, number]} */ (P.door), steps = stepsTo(w, d, tx, ty, 1);
    if (steps === null) continue;
    out.push({ id: 'place:' + id, place: id, icon: P.service ? 'square' : 'landmark', label: cap(P.name), sub: `${quarterName(P.quarter)} · ${steps} steps`, tx, ty, near: 1, steps, then: { type: 'visit', place: id } });
  }
  const home = gateFor(landId(state.region));
  for (const g of GATES) {
    if (!g.exit) continue;
    const ex = (w.exits || []).find((/** @type {any} */ e) => e.gate === g.id); if (!ex) continue;
    const tx = Math.floor((ex.x0 + ex.x1) / 2), ty = Math.floor((ex.y0 + ex.y1) / 2), steps = stepsTo(w, d, tx, ty, 2);
    if (steps === null) continue;
    const open = !!g.land && landOpen(g.land), to = g.land ? LANDS[g.land].name.replace(/^The /, 'the ') : 'Saltmere';
    out.push({ id: 'gate:' + g.id, gate: g.id, icon: 'next', label: cap(g.name), sub: open ? `to ${to} · ${steps} steps` : g.land ? 'the road is shut' : 'another day', tx, ty, near: 0, steps, ...(open ? {} : { off: true }) });
    if (g.id === home && open) out.push({ id: 'road-out', icon: 'next', label: 'Road out', sub: `${g.name} to ${to} · ${steps} steps`, tx, ty, near: 0, steps });
  }
  return out.sort((a, b) => Number(!!a.off) - Number(!!b.off) || a.steps - b.steps);
}
