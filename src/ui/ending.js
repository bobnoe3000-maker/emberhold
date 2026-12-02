// @ts-check
// ending.js — the ending (docs/ember-throne-plan.md §5, T4): once the Vessel is broken the first time the sim says so
// ('finale' { first }, core.js) and this plays content/ending.json over everything: its cards in order, a heading and its
// lines one a tap (a tap with every line shown goes on), then the credits (content/ending.json: the makers, then everyone
// whose work it's built with, the engine, the art, the sound, the type and the code, each with its licence, as
// assets/CREDITS.md and src/vendor/README.md list them: test/ember-throne.test.mjs keeps them in step), then the card
// back at Frosthold. Its last tap sends the company home (the `finaleHome` command: the sim checks it's due).
// Skip shows once this device has seen it through (localStorage, best effort); replayed from the Journal's end card
// (the 'ending-replay' window event) it can always be skipped and sends nobody anywhere.
// A card (and the one at Frosthold) may carry an `image` (assets/ending/: the game's own renders of the moment, the final
// critic's next step 8): above the heading, fading in once it has loaded, the box's width and at most min(30vh, 260px) tall so
// the card's lines still fit a 390 × 844 phone with no scroll; decorative (empty alt: the heading under it says it), and dropped if it fails.
// Presentation only: everything is text (textContent, never HTML), and the sim is held still while it's up (setPaused).

import { swallow } from './actorart.js';

const CSS = `
#ending { position: fixed; inset: 0; z-index: 45; display: none; flex-direction: column; justify-content: flex-end; align-items: center;
  background: radial-gradient(ellipse at 50% 30%, #1c1626, #050407 72%) #050407; color: #efe6d6; user-select: none; -webkit-user-select: none;
  padding: calc(env(safe-area-inset-top, 0px) + 64px) 16px calc(env(safe-area-inset-bottom, 0px) + 28px); cursor: pointer; opacity: 0; transition: opacity .6s ease; }
#ending.on { display: flex; }
#ending.shown { opacity: 1; }
#ending .box { width: 100%; max-width: 440px; max-height: 100%; overflow-y: auto; -webkit-overflow-scrolling: touch; }
#ending .kicker { font: 600 11px ui-monospace, Menlo, monospace; letter-spacing: .2em; text-transform: uppercase; color: #ff9a4d; margin-bottom: 8px; }
#ending h2 { font: 400 30px/1.1 Georgia, serif; margin: 0 0 14px; color: #fff3df; text-shadow: 0 2px 18px rgba(0,0,0,.8); }
#ending p { font: 17px/1.5 Georgia, serif; margin: 0 0 12px; color: #e8dccb; opacity: 0; transition: opacity .6s ease; }
#ending p.in { opacity: 1; }
#ending img.art { display: block; width: 100%; height: auto; aspect-ratio: 3 / 2; max-height: min(30vh, 260px); object-fit: cover; margin: 0 0 16px; border-radius: 6px;
  background: #0b0910; box-shadow: 0 8px 28px rgba(0,0,0,.65); opacity: 0; transition: opacity .9s ease; pointer-events: none; }
#ending img.art.in { opacity: 1; }
@media (max-height: 720px) { #ending img.art { max-height: 24vh; margin-bottom: 12px; } }
#ending .credits h3 { font: 600 11px ui-monospace, Menlo, monospace; letter-spacing: .16em; text-transform: uppercase; color: #d8a040; margin: 16px 0 4px; }
#ending .credits div { font: 14px/1.45 Georgia, serif; color: #ddd2c0; margin-bottom: 4px; }
#ending .credits .lead { font-style: italic; color: #c9bba6; margin-top: 14px; }
#ending .credits .last { font: italic 17px/1.45 Georgia, serif; color: #ffcf8f; margin-top: 20px; }
#ending .hint { margin-top: 18px; font: 600 11px ui-monospace, Menlo, monospace; letter-spacing: .14em; text-transform: uppercase; color: rgba(240,228,200,.55); }
#ending .pips { display: flex; gap: 6px; margin-top: 16px; }
#ending .pips i { width: 16px; height: 3px; border-radius: 2px; background: rgba(255,255,255,.2); }
#ending .pips i.on { background: #ff8a3a; }
#ending .skip { position: absolute; top: calc(env(safe-area-inset-top, 0px) + 12px); right: 14px; min-width: 44px; min-height: 44px; padding: 0 14px; border-radius: 999px;
  font: 600 11px ui-monospace, Menlo, monospace; letter-spacing: .1em; text-transform: uppercase; background: rgba(0,0,0,.35); border: 1px solid rgba(255,255,255,.25); color: #f3e6cf; }
#ending button.go { width: 100%; min-height: 52px; margin-top: 18px; border-radius: 10px; border: 1px solid rgba(240,200,128,.7); background: rgba(216,160,64,.16); color: #f8dca0; font: 600 17px Georgia, serif; }
@media (prefers-reduced-motion: reduce) { #ending, #ending p, #ending img.art { transition: none; } }
`;
const SEEN = 'emberfall.endingSeen';
const seen = () => { try { return localStorage.getItem(SEEN) === '1'; } catch { return false; } };
const markSeen = () => { try { localStorage.setItem(SEEN, '1'); } catch { /* (private mode: it shows again) */ } };

/** @param {{ sim: any, setPaused: (on: boolean) => void }} o */
export function createEnding({ sim, setPaused }) {
  const style = document.createElement('style'); style.textContent = CSS; document.head.appendChild(style);
  const el = document.createElement('div'); el.id = 'ending'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-live', 'polite');
  document.body.appendChild(el); swallow(el);
  /** @type {any} */ let data = null;
  const load = () => (data ? Promise.resolve() : fetch('./content/ending.json').then((r) => r.json()).then((d) => { data = d; }));
  /** the cards' pictures fetched ahead once it plays, so each is there as its card comes up (best effort) */
  const preload = () => { for (const c of [...data.cards, data.after]) if (c && c.image) { const im = new Image(); im.decoding = 'async'; im.src = './' + c.image; } };
  /** a card's picture: shown once loaded (faded in), gone if it can't be */
  const art = (src) => {
    const im = /** @type {HTMLImageElement} */ (node('img', 'art')); im.alt = ''; im.decoding = 'async'; im.draggable = false;
    im.addEventListener('load', () => requestAnimationFrame(() => im.classList.add('in')), { once: true });
    im.addEventListener('error', () => im.remove(), { once: true });
    im.src = './' + src; return im;
  };
  load().catch(() => {});

  let step = 0, shown = 0, home = false, open = false;
  /** the pages in order: each card, the credits, the after card */
  const pages = () => (data ? [...data.cards.map((c) => ({ kind: 'card', ...c })), { kind: 'credits' }, { kind: 'after', ...data.after }] : []);
  const node = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };

  function paint() {
    const P = pages(), pg = P[step]; el.textContent = '';
    if (!pg) return;
    dispatchEvent(new CustomEvent('ending-card', { detail: { kind: pg.kind, i: step } }));   // (the sound's cue for the page: audio/listen.js)
    const box = node('div', 'box');
    if (pg.kind === 'card') {
      if (pg.image) box.append(art(pg.image));
      box.append(node('div', 'kicker', data.name), node('h2', '', pg.title));
      pg.lines.forEach((l, i) => { const p = node('p', i < shown ? 'in' : '', l); box.append(p); });
      const pips = node('div', 'pips'); data.cards.forEach((_, i) => pips.append(node('i', i === step ? 'on' : '')));
      box.append(pips, node('div', 'hint', shown < pg.lines.length ? 'Tap' : 'Tap to go on'));
    } else if (pg.kind === 'credits') {
      const C = data.credits, cr = node('div', 'credits');
      cr.append(node('h2', '', C.title));
      const maker = (m) => { cr.append(node('h3', '', m.role)); for (const n of m.names) cr.append(node('div', '', n)); };
      maker(C.makers[0]);                                          // (ours; then the lead, then everyone whose work it's built with)
      cr.append(node('div', 'lead', C.sources));
      C.makers.slice(1).forEach(maker);
      cr.append(node('div', 'last', C.last));
      box.append(cr, node('div', 'hint', 'Tap to go on'));
    } else {
      if (pg.image) box.append(art(pg.image));
      box.append(node('h2', '', pg.title));
      for (const l of pg.lines) box.append(node('p', 'in', l));
      const go = node('button', 'go', home ? 'Go home to Frosthold' : 'Close'); go.type = 'button';
      go.addEventListener('click', (e) => { e.stopPropagation(); finish(); });
      box.append(go);
    }
    el.append(box);
    if (home ? seen() : true) { const sk = node('button', 'skip', 'Skip'); sk.type = 'button'; sk.addEventListener('click', (e) => { e.stopPropagation(); step = pages().length - 1; shown = 0; paint(); }); el.append(sk); }
  }
  function next() {
    const P = pages(), pg = P[step]; if (!pg) return;
    if (pg.kind === 'card' && shown < pg.lines.length) { shown++; const ps = el.querySelectorAll('p'); if (ps[shown - 1]) ps[shown - 1].classList.add('in'); const h = el.querySelector('.hint'); if (h && shown >= pg.lines.length) h.textContent = 'Tap to go on'; return; }
    if (pg.kind === 'after') return;                                // (its button ends it)
    step++; shown = P[step] && P[step].kind === 'card' ? 1 : 0; paint();
  }
  function finish() {
    if (!open) return;
    open = false; markSeen();
    el.classList.remove('shown'); setTimeout(() => el.classList.remove('on'), 600);
    setPaused(false);
    if (home) sim.commands.push({ type: 'finaleHome' });          // (the sim checks it: the finale set, the Pit quiet)
  }
  /** play it @param {{ home?: boolean }} [o] home: the first time, the company sent home at its end */
  function play({ home: h = false } = {}) {
    load().then(() => {
      if (!data || open) return;
      open = true; home = h; step = 0; shown = 1;
      setPaused(true); preload();
      paint(); el.classList.add('on'); void el.offsetWidth; el.classList.add('shown');
    }).catch(() => {});
  }
  el.addEventListener('click', next);
  sim.bus.on('finale', (e) => { if (e.first) play({ home: true }); });
  window.addEventListener('ending-replay', () => play({ home: false }));
  return { play, get on() { return open; } };
}
