// @ts-check
// ending.js — the ending (docs/ember-throne-plan.md §5, T4): once the Vessel is broken the first time the sim says so
// ('finale' { first }, core.js) and this plays content/ending.json over everything: its cards in order, a heading and its
// lines one a tap (a tap with every line shown goes on), then the credits (the game's makers as the story wrote them, and
// the sources: the art's and the sound's from assets/CREDITS.md, the code's from src/vendor/README.md, read here), then
// the card back at Frosthold. Its last tap sends the company home (the `finaleHome` command: the sim checks it's due).
// Skip shows once this device has seen it through (localStorage, best effort); replayed from the Journal's end card
// (the 'ending-replay' window event) it can always be skipped and sends nobody anywhere.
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
@media (prefers-reduced-motion: reduce) { #ending, #ending p { transition: none; } }
`;
const SEEN = 'emberfall.endingSeen';
const seen = () => { try { return localStorage.getItem(SEEN) === '1'; } catch { return false; } };
const markSeen = () => { try { localStorage.setItem(SEEN, '1'); } catch { /* (private mode: it shows again) */ } };

/** markdown to plain text: no emphasis, code ticks or links, one line @param {string} s */
export const plain = (s) => s.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[*_`]/g, '').replace(/\s+/g, ' ').trim();
// the repo's notes taken out of a credit for a player's screen (the final critic: paths, decision ids and URLs showed):
// a list after the prose, a parenthesis holding a link, a path, a date or an architecture row, a clause naming the file
// that built it ("baked by tools/…"); the names, works and licences stay
const PATH = String.raw`(?:tools|src|assets|docs|mods)\/[\w./-]*[\w/]`;
/** @param {string} s */
export const forPlayers = (s) => s.split(/\s+-\s+/)[0]
  .replace(new RegExp(String.raw`\s*\((?=[^()]*(?:https?:\/\/|${PATH}|architecture|\b20\d\d-\d\d))[^()]*\)`, 'g'), '')
  .replace(new RegExp(String.raw`,?\s+(?:and\s+)?(?:\w+\s+)?(?:by|into|in)\s+${PATH}`, 'g'), '')
  .split(/(?<=[.;])\s+/).filter((t) => !new RegExp(PATH + '|\\.(?:mjs|cjs|json)\\b|^\\(.*\\)[.;]?$').test(t)).join(' ')
  .replace(/\s+([,.;:])/g, '$1').replace(/;\s*$/, '.').trim();

/** the sources the credits list (pure, for the test): each `## ` section of assets/CREDITS.md as its heading (before the
 *  em dash) and its first paragraph's first two sentences, the not-yet-played music left out; then the vendored code's
 *  table rows of src/vendor/README.md, "package version (licence)" @param {string} credits @param {string} vendor
 *  @returns {{ head: string, text: string }[]} */
export function sourcesOf(credits, vendor) {
  const out = [];
  for (const sec of credits.split(/^## /m).slice(1)) {
    const [h, ...body] = sec.split('\n'), head = plain(h.split(' — ')[0]);
    if (/^music/i.test(head)) continue;                              // (the Aria pack isn't played yet: the story's note)
    const para = forPlayers(plain(body.join('\n').split(/\n\s*\n/).find((p) => p.trim()) || ''));
    const text = para.replace(/^- /, '').split(/(?<=\.)\s+(?=[A-Z(])/).slice(0, 2).join(' ').trim();   // (its first two sentences: a full stop before a capital, not a version's)
    if (text) out.push({ head, text });
  }
  const libs = vendor.split('\n').filter((l) => /^\|\s*[a-z]/i.test(l) && !/^\|\s*Package/i.test(l)).map((l) => l.split('|').map((c) => c.trim()))
    .map((c) => `${c[1]} ${c[2]} (${plain(c[4]).replace(/\s*\(.*$/, '')})`);
  if (libs.length) out.push({ head: 'Code', text: libs.join(', ') + '.' });
  return out;
}

/** @param {{ sim: any, setPaused: (on: boolean) => void }} o */
export function createEnding({ sim, setPaused }) {
  const style = document.createElement('style'); style.textContent = CSS; document.head.appendChild(style);
  const el = document.createElement('div'); el.id = 'ending'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-live', 'polite');
  document.body.appendChild(el); swallow(el);
  /** @type {any} */ let data = null; /** @type {{ head: string, text: string }[]} */ let sources = [];
  const load = () => Promise.all([
    data ? data : fetch('./content/ending.json').then((r) => r.json()).then((d) => { data = d; }),
    sources.length ? null : Promise.all([fetch('./assets/CREDITS.md').then((r) => r.text()), fetch('./src/vendor/README.md').then((r) => r.text()).catch(() => '')]).then(([c, v]) => { sources = sourcesOf(c, v); }).catch(() => {}),
  ]);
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
      box.append(node('div', 'kicker', data.name), node('h2', '', pg.title));
      pg.lines.forEach((l, i) => { const p = node('p', i < shown ? 'in' : '', l); box.append(p); });
      const pips = node('div', 'pips'); data.cards.forEach((_, i) => pips.append(node('i', i === step ? 'on' : '')));
      box.append(pips, node('div', 'hint', shown < pg.lines.length ? 'Tap' : 'Tap to go on'));
    } else if (pg.kind === 'credits') {
      const C = data.credits, cr = node('div', 'credits');
      cr.append(node('h2', '', C.title));
      for (const m of C.makers) { cr.append(node('h3', '', m.role)); for (const n of m.names) cr.append(node('div', '', n)); }
      cr.append(node('div', 'lead', C.sources));
      for (const s of sources) { cr.append(node('h3', '', s.head)); cr.append(node('div', '', s.text)); }
      cr.append(node('div', 'last', C.last));
      box.append(cr, node('div', 'hint', 'Tap to go on'));
    } else {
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
      setPaused(true);
      paint(); el.classList.add('on'); void el.offsetWidth; el.classList.add('shown');
    }).catch(() => {});
  }
  el.addEventListener('click', next);
  sim.bus.on('finale', (e) => { if (e.first) play({ home: true }); });
  window.addEventListener('ending-replay', () => play({ home: false }));
  return { play, get on() { return open; } };
}
