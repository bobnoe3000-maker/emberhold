// @ts-check
// inspect.js — the inspect sheet: a tap on another hero in Solmere (docs/solmere-plan.md §7, step C5;
// solmere-city-proposal.md §5.4). Who they are (name, class, level), their company (each companion's class, level and
// rank, a found one by name; the sigil chip's classes, never colour alone), what they wear by slot (the rarity's word
// with its colour beside it, the smith's +N), and *stand-in* (the plan's answer 1: the sheet says so). Its buttons:
//   · Invite: that stand-in into an open seat of your Party Up raid (partyup.js invite); the sim checks the seat when the
//     raid sets out (core.js raidOut: in the city, near enough, one seat each), and says why not here first when it can;
//   · Wave: your hero waves (renderer.js wave), and they wave back. Presentation only: no command, no state;
//   · Whisper: a stand-in doesn't read its letters (content's line). Online, a player's whisper, later.
// The record is the sim's (sim standinHero: makeRival's hero at the slot's clock); the words are content's
// (content/standins.json `sheet`, standinwords.js). Text as text; buttons 48 px; it swallows its taps.

import { swallow } from './actorart.js';
import { classIcon } from './classicons.js';
import { CLASSES } from '../sim/party.js';
import { FOUND } from '../sim/heroes.js';
import { rosterOf } from '../sim/standins.js';
import { loadStandinWords } from './standinwords.js';

const RARITY = { common: ['Common', '#b9b2a4'], fine: ['Fine', '#72d06c'], rare: ['Rare', '#5aa8ff'], heirloom: ['Heirloom', '#f2a33c'] };
const SLOT = [['weapon', 'Weapon'], ['off', 'Off-hand'], ['helm', 'Helm'], ['armor', 'Armour'], ['boots', 'Boots'], ['trinket', 'Trinket']];
const cap = (/** @type {string} */ s) => s.charAt(0).toUpperCase() + s.slice(1);

const CSS = `
#inspect { position: fixed; left: 0; right: 0; bottom: 0; z-index: 6; max-height: 76vh; overflow-y: auto; overscroll-behavior: contain; transform: translateY(105%); transition: transform .3s ease;
  background: linear-gradient(#1a1422, #120e18); border-top: 1px solid rgba(214,170,98,0.5); border-radius: 16px 16px 0 0;
  padding: 16px 18px calc(env(safe-area-inset-bottom, 0px) + 18px); color: #e8e0d0; font-family: Georgia, 'Times New Roman', serif; box-shadow: 0 -10px 30px rgba(0,0,0,.5); }
#inspect.on { transform: none; }
#inspect .kind { font: 11px ui-monospace, Menlo, monospace; letter-spacing: 2px; color: #a08a6a; text-transform: uppercase; display: flex; align-items: center; gap: 8px; }
#inspect .tag { font: italic 12px Georgia, serif; letter-spacing: 0; text-transform: none; color: #d8ccb4; border: 1px solid rgba(214,170,98,0.45); border-radius: 9px; padding: 1px 8px; }
#inspect h2 { font-size: 21px; color: #f0c880; margin: 4px 0 2px; font-weight: 600; padding-right: 44px; }
#inspect .who { font-size: 13.5px; color: #c8bca8; margin: 0 0 10px; display: flex; align-items: center; gap: 6px; }
#inspect svg { width: 16px; height: 16px; flex: none; }
#inspect h3 { font: 11px ui-monospace, Menlo, monospace; letter-spacing: 2px; color: #a08a6a; text-transform: uppercase; margin: 12px 0 6px; }
#inspect .line { display: flex; align-items: center; gap: 8px; min-height: 30px; font-size: 13.5px; color: #e4dccb; border-bottom: 1px solid rgba(214,170,98,0.1); }
#inspect .line .k { flex: none; width: 70px; font: 11.5px ui-monospace, Menlo, monospace; color: #a89c8c; }
#inspect .line .n { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
#inspect .line .r { flex: none; display: flex; align-items: center; gap: 5px; font: 12px ui-monospace, Menlo, monospace; color: #d8ccb4; }
#inspect .line .r i { width: 10px; height: 10px; border-radius: 2px; display: inline-block; }
#inspect .line.none { color: #a89c8c; font-style: italic; }
#inspect .acts { display: flex; gap: 8px; margin-top: 14px; }
#inspect .acts button { flex: 1; min-height: 48px; border-radius: 10px; border: 1px solid rgba(214,170,98,0.5); background: rgba(255,255,255,0.04); color: #efe4cf; font: 600 15px Georgia, serif; cursor: pointer; padding: 4px 6px; }
#inspect .acts button small { display: block; font: 10.5px ui-monospace, Menlo, monospace; color: #a89c8c; font-weight: 400; margin-top: 2px; }
#inspect .acts button:active { background: rgba(60,40,30,0.9); }
#inspect .said { min-height: 18px; margin-top: 10px; font-size: 13px; color: #f0c880; font-style: italic; }
#inspect .close { position: absolute; right: 10px; top: 8px; width: 44px; height: 44px; border-radius: 22px; border: 1px solid rgba(214,170,98,0.35); background: transparent; color: #e0c8a0; font-size: 18px; }
`;

/**
 * @param {{ sim: any, renderer: any, invite: (id: string) => void, closeOthers?: () => void }} o
 */
export function createInspect({ sim, renderer, invite, closeOthers = () => {} }) {
  const style = document.createElement('style'); style.textContent = CSS; document.head.appendChild(style);
  const sheet = document.createElement('div'); sheet.id = 'inspect'; sheet.setAttribute('role', 'dialog');
  document.body.appendChild(sheet); swallow(sheet);
  let showing = '';
  const el = (/** @type {string} */ tag, /** @type {string} */ cls = '', /** @type {string} */ text = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  const sigil = (/** @type {string} */ cls) => { const s = el('span'); s.innerHTML = classIcon(cls); return s.firstElementChild || s; };   // (our own SVG, never a player's words)

  /** a stand-in's sheet @param {string} id */
  async function open(id) {
    const W = await loadStandinWords(), R = rosterOf(id); if (!W || !R || !sim.world.city) return;
    const H = sim.standinHero ? sim.standinHero(id) : null; if (!H) return;
    const T = W.sheet, C = CLASSES[H.cls] || CLASSES.fighter;
    closeOthers(); sheet.textContent = '';
    const x = el('button', 'close', '×'); x.setAttribute('aria-label', 'close'); x.addEventListener('click', close);
    const kind = el('div', 'kind', T.kind); kind.append(el('span', 'tag', T.label));
    const who = el('div', 'who'); who.append(sigil(H.cls), `${C.label} · level ${H.level}`);
    sheet.append(x, kind, el('h2', '', R.name), who);
    // their company: the chip's classes, each with its level and rank, a found one by name
    sheet.append(el('h3', '', T.company));
    if (!H.company || !H.company.length) sheet.append(el('div', 'line none', T.alone));
    for (const c of H.company || []) {
      const ln = el('div', 'line'), F = c.found ? FOUND[c.found] : null, cl = CLASSES[c.cls] || CLASSES.fighter;
      ln.append(sigil(c.cls), el('span', 'n', F ? `${F.name} · ${cl.label} · level ${c.level}` : `${cl.label} · level ${c.level}`), el('span', 'r', F ? `◆ ${T.found}` : `◆ ${cap(c.rank || 'wick')}`));
      sheet.append(ln);
    }
    // what they wear, by slot: the item, its rarity in words with its colour beside, the smith's +N
    sheet.append(el('h3', '', T.worn));
    for (const [slot, name] of SLOT) {
      const it = H.gear && H.gear[slot]; if (!it) continue;
      const [word, col] = RARITY[it.r] || RARITY.common, r = el('span', 'r'), sw = el('i'); sw.style.background = col;
      r.append(sw, `${word}${it.up ? ` +${it.up}` : ''}`);
      const ln = el('div', 'line'); ln.append(el('span', 'k', name), el('span', 'n', it.name), r); sheet.append(ln);
    }
    // Invite · Wave · Whisper
    const acts = el('div', 'acts'), said = el('div', 'said'); said.setAttribute('aria-live', 'polite');
    const btn = (/** @type {string} */ label, /** @type {string} */ sub, /** @type {string} */ key, /** @type {() => void} */ fn) => { const b = el('button'); b.dataset.k = key; b.append(label, el('small', '', sub)); b.addEventListener('click', fn); acts.append(b); return b; };
    const far = sim.standinInvite ? sim.standinInvite(id) : '';
    btn(T.invite, far || T.inviteSub, 'invite', () => { if (!sim.world.standins.some((/** @type {any} */ q) => q.id === id)) { said.textContent = T.gone.replace('{name}', R.name); return; } close(); invite(id); });
    btn(T.wave, T.waveSub, 'wave', () => { renderer.wave(id); said.textContent = ''; });
    btn(T.whisper, '', 'whisper', () => { said.textContent = T.whisperNo; });
    sheet.append(acts, said);
    sheet.setAttribute('aria-label', R.name);
    showing = id; sheet.classList.add('on'); sheet.scrollTop = 0;
  }
  function close() { sheet.classList.remove('on'); showing = ''; }
  sim.bus.on('levelChanged', close);
  return { open, close, get isOpen() { return sheet.classList.contains('on'); }, get showing() { return showing; } };
}
