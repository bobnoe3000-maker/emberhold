// @ts-check
// citymenu.js — Solmere's own sheets (docs/solmere-plan.md §4, §12 Opens; step C3). The city's five services are the
// town's (townmenu.js: its bar walks you to a far one and opens it at the door); this is the rest of getting about:
//   · the signposts: a tap on one (or the compass's Every place) lists every live place and gate with its walk from that
//     post by the streets, and its quarter (city.js SIGNPOST_ROWS: static, nothing priced at tap time); a held place is
//     greyed, a shut gate says so; a row walks you there along the streets (the compass's own goto, `then: visit`) and the
//     place's sheet opens on arrival;
//   · the places that aren't a service (the Muster Yard, the Exchange, the Grand Archive, the Bowl's office, the Long
//     Quay, the coach stand, and the held ones: the Old Treasury, the Signal Office, Aqueduct Street, the embassies):
//     each a small sheet on `visited` (the sim's word that the hero stands at its door), what it is, and its rows where
//     the game has the thing today (Party Up, the Bowl, the coach, Wenna's punt, the Chronicle), else a held line.
// Its words are content (content/city.json); everything a player reads is text. DOM only: it sends commands (goto, the
// tower's punt) and opens the game's own windows; it never writes the sim's state. The pure helpers at the top run under
// node (test/citymenu.test.mjs).

import { placeById, quarterName, SIGNPOST_ROWS, nearDoor } from '../sim/city.js';
import { GATES, CITY } from '../sim/solmere.js';
import { LANDS } from '../sim/regions.js';
import { TOWER, inTower } from '../sim/tower.js';
import { SITES } from '../sim/sites.js';
import { swallow } from './actorart.js';

const cap = (/** @type {string} */ s) => s.charAt(0).toUpperCase() + s.slice(1);
const lower = (/** @type {string} */ s) => s.replace(/^The /, 'the ');

/** the walk to a place's door that opens it there (the compass's own row: city.js cityDestinations), or null for a place
 * with no door @param {string} id */
export function visitWalk(id) {
  const P = placeById(id); if (!P || !P.door) return null;
  return { type: 'goto', tx: P.door[0], ty: P.door[1], near: 1, then: { type: 'visit', place: id }, label: cap(P.name) };
}
/** the walk out by a gate: to the middle of its road's exit zone (as the compass's gate row), or null
 * @param {any} world @param {string} id */
export function gateWalk(world, id) {
  const e = (world && world.exits || []).find((/** @type {any} */ q) => q.gate === id), g = GATES.find((q) => q.id === id);
  if (!e || !g) return null;
  return { type: 'goto', tx: Math.floor((e.x0 + e.x1) / 2), ty: Math.floor((e.y0 + e.y1) / 2), near: 0, then: null, label: cap(g.name) };
}
/** the signpost nearest (x, y) @param {number} x @param {number} y */
export function nearestSignpost(x, y) {
  let best = SIGNPOST_ROWS[0], bd = Infinity;
  for (const s of SIGNPOST_ROWS) { const d = (s.x - x) * (s.x - x) + (s.y - y) * (s.y - y); if (d < bd) { bd = d; best = s; } }
  return best;
}
/** the signpost a tap lands on: its 3 × 3 of open ground, or the tiles its post stands up over on screen (the camera looks
 * from the south-east, so a tall post's top is over the tiles north-west of its foot) @param {number} tx @param {number} ty */
export function signpostAt(tx, ty) {
  for (const s of SIGNPOST_ROWS) {
    const dx = tx - s.x, dy = ty - s.y;
    if (dx >= -4 && dx <= 1 && dy >= -4 && dy <= 1 && Math.abs(dx - dy) <= 2) return s;
  }
  return null;
}
/**
 * A signpost's boards as its sheet lists them: every live place, the held ones greyed, then each gate (a shut one greyed,
 * saying why), each with its quarter (or its road) and its walk from the post in whole seconds, nearest first within each.
 * @param {{ rows: any[] }} post @param {(land: string) => boolean} landOpen
 * @param {{ held: string, shut: string, closed: string }} words
 * @returns {{ key: string, place?: string, gate?: string, label: string, sub: string, secs: number, off: boolean }[]}
 */
export function signpostList(post, landOpen, words) {
  return post.rows.map((r) => {
    if (r.place) {
      const P = placeById(r.place), where = P ? quarterName(P.quarter) : '';
      return { key: r.id, place: r.place, label: cap(r.label), sub: r.live ? `${where} · ${r.secs} s` : `${where} · ${words.held} · ${r.secs} s`, secs: r.secs, off: false };
    }
    const open = !!r.land && landOpen(r.land), to = r.land && LANDS[r.land] ? lower(LANDS[r.land].name) : '';
    return { key: r.id, gate: r.gate, label: cap(r.label), sub: open ? `to ${to} · ${r.secs} s` : r.land ? `to ${to} · ${words.shut}` : words.closed, secs: r.secs, off: !open };
  });
}

const CSS = `
#citySheet { position: fixed; left: 0; right: 0; bottom: 0; z-index: 6; max-height: 72vh; overflow-y: auto; overscroll-behavior: contain; transform: translateY(105%); transition: transform .3s ease;
  background: linear-gradient(#1a1422, #120e18); border-top: 1px solid rgba(214,170,98,0.5); border-radius: 16px 16px 0 0;
  padding: 16px 18px calc(env(safe-area-inset-bottom, 0px) + 18px); color: #e8e0d0; font-family: Georgia, 'Times New Roman', serif; box-shadow: 0 -10px 30px rgba(0,0,0,.5); }
#citySheet.on { transform: none; }
#citySheet .kind { font: 11px ui-monospace, Menlo, monospace; letter-spacing: 2px; color: #a08a6a; text-transform: uppercase; }
#citySheet h2 { font-size: 21px; color: #f0c880; margin: 2px 0 6px; font-weight: 600; padding-right: 40px; }
#citySheet p { font-size: 13.5px; color: #b8aca0; line-height: 1.4; margin: 0 0 12px; }
#citySheet .row { display: flex; align-items: center; justify-content: space-between; gap: 10px; min-height: 48px; box-sizing: border-box; padding: 9px 12px; margin-bottom: 7px; width: 100%; text-align: left;
  background: rgba(255,255,255,0.035); border: 1px solid rgba(214,170,98,0.18); border-radius: 9px; color: inherit; font: inherit; }
#citySheet button.row { cursor: pointer; border-color: rgba(214,170,98,0.45); }
#citySheet button.row:active { background: rgba(60,40,30,0.9); }
#citySheet button.row:disabled, #citySheet .row.off { opacity: .55; cursor: default; border-color: rgba(214,170,98,0.18); }
#citySheet .row b { font-size: 15px; color: #efe4cf; font-weight: 600; display: block; }
#citySheet .row span { display: block; font: 11.5px ui-monospace, Menlo, monospace; color: #a89c8c; margin-top: 2px; }
#citySheet .row .go { color: #e0a85a; font-size: 18px; flex: none; }
#citySheet .row.held b { font: italic 14px Georgia, serif; color: #c8bca8; }
#citySheet h3 { font: 11px ui-monospace, Menlo, monospace; letter-spacing: 2px; color: #a08a6a; text-transform: uppercase; margin: 12px 0 7px; }
#citySheet .close { position: absolute; right: 10px; top: 8px; width: 44px; height: 44px; border-radius: 22px; border: 1px solid rgba(214,170,98,0.35);
  background: transparent; color: #e0c8a0; font-size: 18px; line-height: 40px; }
`;

/**
 * @param {{ sim: any, closeOthers?: () => void, openPartyUp?: () => void, openBowl?: () => void, openCoach?: () => void,
 *   openChronicle?: () => void }} o
 */
export function createCityMenu({ sim, closeOthers = () => {}, openPartyUp = () => {}, openBowl = () => {}, openCoach = () => {}, openChronicle = () => {} }) {
  const style = document.createElement('style'); style.textContent = CSS; document.head.appendChild(style);
  const sheet = document.createElement('div'); sheet.id = 'citySheet'; sheet.setAttribute('role', 'dialog');
  document.body.appendChild(sheet); swallow(sheet);
  /** @type {any} */ let words = null;
  const ready = fetch('./content/city.json').then((r) => r.json()).then((w) => { words = w; }).catch(() => {});
  /** what's up: a place's sheet (its id), or a signpost's ('post:<id>'), or nothing */
  let showing = '';
  /** @type {any[]} */ let rows = [];

  const el = (/** @type {string} */ tag, /** @type {string} */ cls = '', /** @type {string} */ text = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  function frame(/** @type {string} */ kind, /** @type {string} */ title, /** @type {string} */ text) {
    sheet.textContent = '';
    const x = el('button', 'close', '×'); x.setAttribute('aria-label', 'close'); x.dataset.close = '1';
    sheet.append(x, el('div', 'kind', kind), el('h2', '', title)); if (text) sheet.append(el('p', '', text));
    sheet.setAttribute('aria-label', title);
  }
  /** a row: a button when it does something, else a plain line @param {{ label: string, sub?: string, i?: number, off?: boolean, cls?: string }} r */
  function row({ label, sub = '', i = -1, off = false, cls = '' }) {
    const b = el(i >= 0 ? 'button' : 'div', 'row' + (cls ? ' ' + cls : '') + (off ? ' off' : ''));
    const t = el('div'); t.append(el('b', '', label)); if (sub) t.append(el('span', '', sub)); b.append(t);
    if (i >= 0) { b.dataset.i = String(i); if (off) /** @type {HTMLButtonElement} */ (b).disabled = true; else b.append(el('div', 'go', '›')); }
    sheet.append(b);
  }
  function show() { closeOthers(); sheet.classList.add('on'); sheet.scrollTop = 0; }
  function close() { sheet.classList.remove('on'); showing = ''; }

  /** a signpost's boards (city.js SIGNPOST_ROWS), from that post @param {{ id: string, quarter: string, rows: any[] }} post */
  function openSignpost(post) {
    if (!sim.world.city || !post) return;
    if (!words) { ready.then(() => openSignpost(post)); return; }
    const W = words.signpost;
    rows = signpostList(post, (/** @type {string} */ l) => sim.landOpen(l), W).map((r) => ({ ...r, act: 'walk' }));
    frame(`${W.kind} · ${quarterName(post.quarter)}`, W.title, W.text);
    rows.forEach((r, i) => row({ label: r.label, sub: r.sub, i, off: r.off, cls: r.place && !placeById(r.place)?.live ? 'held' : '' }));
    showing = 'post:' + post.id; show();
  }
  /** the nearest signpost's boards (the compass's Every place) */
  const openNearest = () => { const p = sim.state.player; openSignpost(nearestSignpost(p.x, p.y)); };

  /** a place's own sheet, at its door (on `visited`) @param {string} id */
  function openPlace(id) {
    const P = placeById(id); if (!P || P.service || !sim.world.city) return;
    if (!words) { ready.then(() => openPlace(id)); return; }
    const W = words.places[id]; if (!W) return;
    frame(`${cap(quarterName(P.quarter))} · Solmere`, W.title, W.text);
    rows = [];
    for (const a of W.acts || []) {
      if (a.do === 'wall') { const best = (sim.state.tower || {}).best || 0; row({ label: a.label, sub: best ? a.sub.replace('{n}', String(best)) : a.none || a.sub }); continue; }
      let why = '';
      if (a.do === 'tower') {
        const site = SITES[TOWER.site], H = sim.state.party[0];
        why = inTower(sim.world) ? 'climbing' : !sim.landOpen(site.region) ? 'the Fens aren’t open to you yet' : H.level < site.minLevel ? `Wenna rows out from level ${site.minLevel}` : '';
      }
      rows.push({ act: a.do }); row({ label: a.label, sub: why || a.sub, i: rows.length - 1, off: !!why });
    }
    if (W.held) row({ label: W.held, cls: 'held' });
    showing = id; show();
  }

  sheet.addEventListener('click', (e) => {
    const t = /** @type {HTMLElement} */ (e.target);
    if (t.closest('[data-close]')) return close();
    const b = /** @type {HTMLElement | null} */ (t.closest('button.row[data-i]')); if (!b || /** @type {HTMLButtonElement} */ (b).disabled) return;
    const r = rows[+(b.dataset.i || -1)]; if (!r) return;
    if (r.act === 'walk') {
      const cmd = r.place ? visitWalk(r.place) : r.gate ? gateWalk(sim.world, r.gate) : null;
      close(); if (cmd) sim.commands.push(cmd); return;
    }
    close();
    if (r.act === 'partyup') openPartyUp();
    else if (r.act === 'bowl') openBowl();
    else if (r.act === 'coach') openCoach();
    else if (r.act === 'chronicle') openChronicle();
    else if (r.act === 'tower') sim.commands.push({ type: 'towerGo' });
  });
  // the sim's word that the hero stands at a place's door (a walk's `then`, the compass's rows): its sheet, if it isn't a
  // service's (townmenu.js opens those)
  sim.bus.on('visited', (/** @type {{ place: string, service: string | null }} */ e) => { if (!e.service) openPlace(e.place); });
  sim.bus.on('levelChanged', close);
  // a place's sheet is for its door: walked away from it, it goes (as a service's does), and the city's sheets with the city
  (function watch() {
    if (showing && (!sim.world.city || (!showing.startsWith('post:') && !nearDoor(placeById(showing), sim.state.player)))) close();
    requestAnimationFrame(watch);
  })();

  return {
    openSignpost, openNearest, openPlace, close, ready,
    /** the signpost under a tapped tile, in the city @param {number} tx @param {number} ty */
    postAt: (tx, ty) => (sim.world.city ? signpostAt(tx, ty) : null),
    get isOpen() { return sheet.classList.contains('on'); },
    get showing() { return showing; },
    /** the compass's row words (content/city.json), once loaded */
    get words() { return words; },
    speed: CITY.speed,
  };
}
