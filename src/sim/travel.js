// travel.js — compass destinations (docs/compass-mockup.html). A short, context-sensitive
// list of places the party can auto-walk to, built on demand from the world. Every entry
// carries its path length in steps (from the same pathfinder as tap-to-move); places that
// can't be reached are left out, and ones not found yet come back greyed (`off`).
//
//   dungeon  — (in a fight) step out · next unexplored room · room at your level · unopened chest /
//              shrine · stairs down (greyed until found) · stairs up (the first floor's: out to the surface)
//   overland — (in a spawn point's fight) step out, past its arena's edge · the region's town · every site you can go into (site:<id>, nearest first; a hidden one only
//              once revealed) · landmarks
//   town     — town square (not while you're in it) · nearest dungeon (by the road out) · road out
//   city     — (Solmere, v1.175: city.js cityDestinations, one distance field) the Basin · the five services and the live
//              places (place:<id>, a walk that takes `visit` on arrival) · road out · each gate (gate:<id>, greyed while
//              its land is shut)
//
// A row with `journey` walks on past the scene change it ends in (core.js): the nearest dungeon
// ('delve') and the stairs down go on to the next unexplored room; the tracked quest's row
// ('quest', quests.js) follows the quest.
// Pure: it reads the world and state, never writes them. core.js turns a pick into a walk.

import { findPath } from './path.js';
import { heightAt, isWalkable, gateUp, hallGate } from './world.js';
import { hypot, sin, cos } from './detmath.js';
import { SITES, siteOpen, levelBand, hasFloorBelow, floorWords, underAt } from './sites.js';
import { LANDS, landId } from './regions.js';
import { campsOf, campUp, campState, CAMP_ROOM } from './camps.js';
import { cityDestinations } from './city.js';

// sixteen ways out of a spawn point's arena, as unit steps (detmath: the sim's own trig)
const OUT16 = Array.from({ length: 16 }, (_, i) => [cos(i * Math.PI / 8), sin(i * Math.PI / 8)]);


export function listDestinations({ world, state, standable, heroLevel, sitesEntered, inSquare, battleRoom = -1, landOpen = undefined }) {
  if (world.kind === 'stage') return [];                   // the dev Stage (outdoor.js buildStage): nowhere to go
  if (world.city) return cityDestinations({ world, state, landOpen });   // (v1.175: Solmere's grid is twice a town's: one field, no findPath a row)
  // standable() probes five points with climb checks; every row prices many tiles, so cache by
  // (tile, height stepped up from)
  const memo = new Map(), raw = standable;
  standable = (x, y, fx, fy) => {
    const k = ((x + 4096) * 8192 + (y + 4096)) * 16 + (heightAt(world, fx, fy) & 15);
    let v = memo.get(k); if (v === undefined) { v = raw(x, y, fx, fy); memo.set(k, v); } return v;
  };
  const p = state.player, out = [];
  const px = Math.floor(p.x), py = Math.floor(p.y);
  const straight = (t) => hypot(t.tx + 0.5 - p.x, t.ty + 0.5 - p.y);
  const pathLen = (tx, ty, near = 0) => { const path = findPath(p.x, p.y, tx, ty, standable, { near, maxNodes: 80000 }); return path ? path.length - 1 : null; };
  // nearest standable tile to (x, y), for aiming at the middle of a room or a zone
  const standOn = (x, y, r = 8) => {
    x = Math.floor(x); y = Math.floor(y);
    for (let d = 0; d <= r; d++) for (let dy = -d; dy <= d; dy++) for (let dx = -d; dx <= d; dx++)
      if (Math.max(Math.abs(dx), Math.abs(dy)) === d && standable(x + dx, y + dy, x + dx, y + dy)) return { tx: x + dx, ty: y + dy };
    return null;
  };

  if (world.kind === 'dungeon') {
    // one distance field from the hero (8-way, no corner cutting) prices every candidate at
    // once — pathing each room separately cost ~0.7 s when some weren't reachable
    const field = new Map(), K = (x, y) => x * 4096 + y, q = [[px, py]]; field.set(K(px, py), 0);
    // centre probe, cached on the world (tiles don't change but for looted props, which only open
    // tiles up): a step estimate — the walk itself uses the full radius + climb check
    const wc = world._openCache || (world._openCache = new Map());
    const open = (a, b) => { const k = K(a, b); let v = wc.get(k); if (v === undefined) { v = isWalkable(world, a + 0.5, b + 0.5); wc.set(k, v); } return v; };
    for (let h = 0; h < q.length; h++) {
      const [x, y] = q[h], d = field.get(K(x, y));
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue; const nx = x + dx, ny = y + dy, nk = K(nx, ny);

        if (field.has(nk) || !open(nx, ny)) continue;
        if (dx && dy && (!open(x + dx, y) || !open(x, y + dy))) continue;
        field.set(nk, d + 1); q.push([nx, ny]);
      }
    }
    const reachAt = (tx, ty, near) => { let b = null; for (let dy = -near; dy <= near; dy++) for (let dx = -near; dx <= near; dx++) { const v = field.get(K(tx + dx, ty + dy)); if (v !== undefined && (b === null || v < b)) b = v; } return b; };
    const pathLenD = (tx, ty, near = 0) => reachAt(tx, ty, Math.max(near, 0));
    const nearestD = (cands, near = 0) => { let best = null; for (const c of cands) { const steps = pathLenD(c.tx, c.ty, c.near ?? near); if (steps !== null && (!best || steps < best.steps)) best = { ...c, steps }; } return best; };
    const L = world.level, lv = world.roomLevels || new Map(), visited = world.visited || new Set();
    const cellAt = (x, y) => L.cells.get(x + ',' + y);
    const here = cellAt(px, py), hereRoom = here && here.kind === 'floor' ? here.room : -1;
    const roomTarget = (r) => { const t = standOn(r.cx, r.cy, 10); return t && { ...t, room: r }; };
    const fighting = L.rooms.filter((r) => r !== L.entrance && r.id !== hereRoom);

    // in a fight: the nearest way out, a corridor tile just past one of its doorways (the fight ends
    // there and corridors restore you at 5×; GDD §7.1: a visit ends when you walk out or the room wins)
    if (battleRoom >= 0) {
      const doors = [];
      for (const [k, c] of L.cells) {
        if (c.kind !== 'floor' || c.room >= 0) continue;
        const [x, y] = k.split(',').map(Number);
        if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => { const n = cellAt(x + dx, y + dy); return n && n.kind === 'floor' && n.room === battleRoom; })) doors.push({ tx: x, ty: y });
      }
      const exit = nearestD(doors);
      if (exit) out.push({ id: 'step-out', icon: 'exit', label: 'Step out', sub: `to the corridor · ${exit.steps} steps`, tx: exit.tx, ty: exit.ty, near: 0, steps: exit.steps });
    }

    const next = nearestD(fighting.filter((r) => !visited.has(r.id)).map(roomTarget).filter(Boolean));
    if (next) out.push({ id: 'next-room', icon: 'next', label: 'Next room', sub: `unexplored · ${next.steps} steps`, level: lv.get(next.room.id), tx: next.tx, ty: next.ty, near: 1, room: next.room.id, steps: next.steps });

    const safe = fighting.filter((r) => (lv.get(r.id) || 1) <= heroLevel && (!next || r !== next.room || fighting.filter((q) => (lv.get(q.id) || 1) <= heroLevel).length === 1));
    const topLv = Math.max(0, ...safe.map((r) => lv.get(r.id) || 1));
    const farmPick = nearestD(safe.filter((r) => (lv.get(r.id) || 1) === topLv).map(roomTarget).filter(Boolean));
    const farm = farmPick && (!next || farmPick.room !== next.room) ? farmPick : null;
    if (farm) out.push({ id: 'farm-room', icon: 'farm', label: 'Room at your level', sub: `farm it safely · ${farm.steps} steps`, level: lv.get(farm.room.id), tx: farm.tx, ty: farm.ty, near: 1, room: farm.room.id, steps: farm.steps });

    const loot = [];
    for (const [k, kind] of world.props) {
      if (kind !== 'chest' && kind !== 'shrine') continue;
      if (world.mods.get(k)?.opened) continue;
      const [x, y] = k.split(',').map(Number), c = cellAt(x, y);
      if (c && c.room >= 0 && world.discovered.has(c.room)) loot.push({ tx: x, ty: y, kind, near: 1 });
    }
    // chests and shrines on rows of their own: a chest job (quests.js) makes for a chest, never
    // a shrine, which is only spent when wanted, so a job led to one would stall beside it
    const chest = nearestD(loot.filter((l) => l.kind === 'chest')), shrine = nearestD(loot.filter((l) => l.kind === 'shrine'));
    if (chest) out.push({ id: 'loot', icon: 'chest', label: 'Unopened chest', sub: `seen · ${chest.steps} steps`, tx: chest.tx, ty: chest.ty, near: 1, then: { type: 'harvest', tx: chest.tx, ty: chest.ty }, steps: chest.steps });
    if (shrine) out.push({ id: 'shrine', icon: 'shrine', label: 'Unused shrine', sub: `seen · ${shrine.steps} steps`, tx: shrine.tx, ty: shrine.ty, near: 1, then: { type: 'harvest', tx: shrine.tx, ty: shrine.ty }, steps: shrine.steps });

    // (T5) a last floor whose stair leads into another site (the Ember Pit into the Undervaults) has no way on till
    // that site is open: its row is the last hall's, not a stair that only says it's shut
    const under = underAt(world.site || 'barrows', world.depth || 0);
    const dr = L.descentRoom, dlv = dr && lv.get(dr.id), below = hasFloorBelow(world.site || 'barrows', world.depth || 0) && (!under || siteOpen(under, state.revealed || []));
    const siteName = (SITES[world.site || 'barrows'] || SITES.barrows).name.replace(/^The /, 'the ');
    // (H2) a climbing site's words (sites.js floorWords): its way on is a climb, up the cut steps; its way back goes down
    const FW = floorWords(world.site), onIcon = FW.up ? 'exit' : 'down', backIcon = FW.up ? 'down' : 'exit';
    // the floor's gates, still up (world.js gatesOf, v1.118 a gate a room): the way on is the nearest room one is won in
    // that you can walk to now; it says how many waves
    let gate = null;
    for (const G of world.gates || []) {
      if (!gateUp(world, G)) continue;
      for (const id of G.rooms) { const gr = L.rooms.find((r) => r.id === id), steps = gr ? pathLenD(gr.cx, gr.cy, 2) : null; if (gr && steps !== null && steps !== undefined && (!gate || steps < gate.steps)) gate = { G, gr, steps }; }
    }
    if (gate) out.push({ id: 'gate', icon: 'farm', label: gate.G.hall ? 'The last gate' : 'The gate', sub: `hold ${world.raid ? 'its' : gate.G.waves} waves in the room before it · ${gate.steps} steps`, level: lv.get(gate.gr.id), tx: gate.gr.cx, ty: gate.gr.cy, near: 2, room: gate.gr.id, steps: gate.steps });
    const HG = hallGate(world), hallUp = !!(HG && gateUp(world, HG));
    if (dr && !hallUp && world.discovered.has(dr.id)) {
      // the nearest tile beside the stairwell (any side: it's used from anywhere on its rim), then use it
      const at = world.stairsAt || { x: dr.cx, y: dr.cy }, S = world.stairwell, rim = [];
      if (S) for (let y = S.y0 - 1; y <= S.y1; y++) for (let x = S.x0 - 1; x <= S.x1; x++) {
        if (x >= S.x0 && x < S.x1 && y >= S.y0 && y < S.y1) continue;
        rim.push({ tx: x, ty: y, near: 0, use: [Math.max(S.x0, Math.min(S.x1 - 1, x)), Math.max(S.y0, Math.min(S.y1 - 1, y))] });
      }
      const best = S ? nearestD(rim) : null, steps = S ? best && best.steps : pathLenD(at.x, at.y, 1);
      const [ux, uy] = best ? best.use : [at.x, at.y];
      // a site's last floor ends in its hall, with no stairs (sites.js): the row says so, and walks you in. It said "Stairs
      // down · to depth 2" in the Tithe Mill, and sent the owner looking for stairs that aren't there (2026-10-04)
      if (steps !== null && steps !== undefined) out.push(below
        ? { id: 'stairs-down', icon: onIcon, label: FW.on, sub: `to ${FW.floor} ${(world.depth || 0) + 2} · ${steps} steps`, level: dlv, tx: best ? best.tx : at.x, ty: best ? best.ty : at.y, near: best ? 0 : 1, then: { type: 'harvest', tx: ux, ty: uy }, steps, journey: 'delve' }
        : { id: 'last-hall', icon: 'farm', label: 'The last hall', sub: `where ${siteName} ends · ${FW.none} · ${steps} steps`, level: dlv, tx: at.x, ty: at.y, near: 1, room: dr.id, steps });
    } else if (dr && !hallUp) out.push(below ? { id: 'stairs-down', icon: onIcon, label: FW.on, sub: 'not found yet', level: dlv, off: true } : { id: 'last-hall', icon: 'farm', label: 'The last hall', sub: `where ${siteName} ends · not found yet`, level: dlv, off: true });

    if (world.exitAt) {
      const t = standOn(world.exitAt.x, world.exitAt.y, 3), steps = t && pathLenD(t.tx, t.ty);
      const top = !world.depth || (world.raid && world.depth === world.raidTop);   // the first floor's stair leads out (a raid's first: RAID.floors); deeper ones climb one floor
      if (steps !== null && steps !== undefined) out.push({ id: 'exit', icon: top ? 'exit' : backIcon, label: top ? (world.raid ? 'Leave the raid' : `Exit to ${LANDS[landId(state.region)].name.replace(/^The /, 'the ')}`) : FW.back, sub: top ? `${FW.up ? 'the way back' : 'stair up'} · ${steps} steps` : `to ${FW.floor} ${world.depth} · ${steps} steps`, tx: t.tx, ty: t.ty, near: 0, steps, sep: true });
    }
    return out;
  }

  const zone = (e) => standOn((e.x0 + e.x1) / 2, (e.y0 + e.y1) / 2, 6);
  if (world.kind === 'town') {
    const h = world.hub;
    if (h && !inSquare) { const t = standOn(h.x, h.y, 6), steps = t && pathLen(t.tx, t.ty); if (steps != null) out.push({ id: 'square', icon: 'square', label: 'Town square', sub: `the five services · ${steps} steps`, tx: t.tx, ty: t.ty, near: 0, steps }); }
    for (const e of world.exits) {
      const t = zone(e), steps = t && pathLen(t.tx, t.ty); if (steps == null) continue;
      out.push({ id: 'to-dungeon', icon: 'dungeon', label: 'Nearest dungeon', sub: `by the road out · ${steps}+ steps`, chip: 'Nearest dungeon', tx: t.tx, ty: t.ty, near: 0, steps, journey: 'delve' });
      out.push({ id: 'road-out', icon: 'next', label: 'Road out', sub: `to ${LANDS[landId(state.region)].name.replace(/^The /, 'the ')} · ${steps} steps`, tx: t.tx, ty: t.ty, near: 0, steps });
    }
    return out;
  }

  // overland, in a spawn point's fight (camps.js): the way out is past the edge of its arena, where the fight ends
  // (battle.js: the hero off its arena, as off a room's floor). The tile just past the edge on the hero's side first,
  // then round the ring: the nearest by the walk of the first few that can be reached.
  if (battleRoom >= CAMP_ROOM(0)) {
    const camps = campsOf(world.region || state.region), c = camps[battleRoom - CAMP_ROOM(0)];
    if (c) {
      const ax = p.x - c.x, ay = p.y - c.y, ad = hypot(ax, ay) || 1, R = c.arena + 1.5;
      const ways = OUT16.map(([ux, uy]) => ({ ux, uy, dot: (ux * ax + uy * ay) / ad })).sort((a, b) => b.dot - a.dot);
      let best = null, tried = 0;
      for (const { ux, uy } of ways) {
        const t = standOn(c.x + ux * R, c.y + uy * R, 2); if (!t || hypot(t.tx + 0.5 - c.x, t.ty + 0.5 - c.y) <= c.arena + 0.5) continue;
        const steps = pathLen(t.tx, t.ty); if (steps == null) continue;
        if (!best || steps < best.steps) best = { ...t, steps };
        if (++tried >= 3) break;
      }
      if (best) out.push({ id: 'step-out', icon: 'exit', label: 'Step out', sub: `out of ${c.name.replace(/^The /, 'the ')} · ${best.steps} steps`, tx: best.tx, ty: best.ty, near: 0, steps: best.steps });
    }
  }

  // overland: the town, every site you can go into (nearest first), landmarks
  const labelNear = (x, y) => (world.labels || []).reduce((b, l) => { const d = hypot(l.x - x, l.y - y); return d < (b ? b.d : 30) ? { l, d } : b; }, null);
  const sites = [];
  for (const e of world.exits) {
    const t = zone(e); if (!t) continue;
    if (e.to === 'town') { const lab = labelNear((e.x0 + e.x1) / 2, (e.y0 + e.y1) / 2), steps = pathLen(t.tx, t.ty); if (steps != null) out.push({ id: 'town', icon: 'town', label: lab ? lab.l.text : 'Town', sub: `town · ${steps} steps`, tx: t.tx, ty: t.ty, near: 0, steps }); }
    else if (e.to === 'overland' && e.region && LANDS[e.region]) {      // the road to another land (regions.js): shut until its chapter is done
      const L = LANDS[landId(e.region)], q = L.opens && state.quests && state.quests[L.opens], open = !L.opens || (q && q.st === 3), steps = pathLen(t.tx, t.ty);
      if (steps != null) out.push({ id: 'land:' + e.region, icon: 'next', label: L.name, sub: open ? `the road there · ${steps} steps` : 'the road is shut', tx: t.tx, ty: t.ty, near: 0, steps, ...(open ? {} : { off: true }) });
    }
    else if (e.to === 'city') { const steps = pathLen(t.tx, t.ty); if (steps != null) out.push({ id: 'land:solmere', icon: 'next', label: 'Solmere', sub: `the city · ${steps} steps`, tx: t.tx, ty: t.ty, near: 0, steps }); }   // (v1.150: the imperial road into the dead capital; v1.175: into the city)
    else if (e.to === 'dungeon' && SITES[e.site] && siteOpen(e.site, state.revealed || [])) { const steps = pathLen(t.tx, t.ty); if (steps != null) sites.push({ ...t, site: e.site, steps }); }
  }
  for (const d of sites.sort((a, b) => a.steps - b.steps)) {
    const fresh = !sitesEntered.has(d.site);
    out.push({ id: 'site:' + d.site, site: d.site, icon: fresh ? 'unexplored' : 'dungeon', label: SITES[d.site].name, sub: `${fresh ? 'never entered' : 'dungeon'} · ${d.steps} steps`, levelRange: levelBand(d.site), tx: d.tx, ty: d.ty, near: 0, steps: d.steps, journey: 'delve' });
  }
  // the land's spawn points (camps.js, GDD §10.3): a camp or a nest, full or quiet till it fills again
  for (const c of campsOf(world.region || state.region)) {
    const t = standOn(c.x, c.y, 6), steps = t && pathLen(t.tx, t.ty, 3); if (steps == null) continue;
    const up = campUp(state, c), back = Math.max(1, Math.ceil((campState(state, c.id).at - state.t) / 60));
    out.push({ id: 'camp:' + c.id, icon: 'landmark', label: c.name, sub: `${c.kind === 'camp' ? 'a camp' : c.kind === 'stand' ? 'a stand' : 'a nest'} · ${up ? `${steps} steps` : `quiet for ${back} min`}`, tx: t.tx, ty: t.ty, near: 2, steps, camp: c.id });
  }
  const used = new Set(out.map((o) => o.label).concat(Object.values(SITES).map((q) => q.name)));
  const marks = (world.labels || []).filter((l) => !used.has(l.text) && !l.service).map((l) => ({ ...(standOn(l.x, l.y + 8, 10) || {}), name: l.text, near: 3 })).filter((m) => m.tx !== undefined);
  for (const m of marks.sort((a, b) => straight(a) - straight(b)).slice(0, 3)) {
    const steps = pathLen(m.tx, m.ty, 3); if (steps != null) out.push({ id: 'mark:' + m.name, icon: 'landmark', label: m.name, sub: `landmark · ${steps} steps`, tx: m.tx, ty: m.ty, near: 3, steps });
  }
  return out;
}

/** The World map's land tab (ui/worldmap.js, GDD v1.72): a tap on open ground walks there. The nearest tile you can stand
 * on to (tx, ty), within 8 tiles of it, and the walk's length in steps; null when there's none or no way there.
 * Pure, as listDestinations: it reads the world and state, never writes them, and the walk is a plain `goto` the sim
 * checks like any other.
 * @param {{ world: any, state: any, standable: Function }} o @param {number} tx @param {number} ty
 * @returns {{ tx: number, ty: number, steps: number } | null} */
export function walkSpot({ world, state, standable }, tx, ty) {
  if (world.kind !== 'overland' && !world.city) return null;   // (and Solmere's streets: the World map's city tab, 2026-12-06)
  const p = state.player; tx = Math.floor(tx); ty = Math.floor(ty);
  for (let d = 0; d <= 8; d++) for (let dy = -d; dy <= d; dy++) for (let dx = -d; dx <= d; dx++) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) !== d || !standable(tx + dx, ty + dy, tx + dx, ty + dy)) continue;
    const path = findPath(p.x, p.y, tx + dx, ty + dy, standable, { near: 0, maxNodes: 80000 });
    return path ? { tx: tx + dx, ty: ty + dy, steps: path.length - 1 } : null;   // (the nearest you can stand on decides: no hunting further for a way round)
  }
  return null;
}
