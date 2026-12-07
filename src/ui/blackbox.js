// @ts-check
// blackbox.js — the game's flight recorder (the owner, 2026-12-07: "Just moved from one region to another and the game
// crashed and reloaded.. is there a way to debug"). A phone's browser drops a page that holds too much and loads it
// again; nothing in the page runs as it goes, so no error is caught and nothing is said. So the page writes down, as it
// goes, what it is doing, somewhere that outlives it (localStorage, synchronous, small):
//   · each scene change as it begins (from where, to where, which windows were open) and as it settles (how long it
//     took, the memory the page can see: the JS heap where the browser tells, Luminati's geometries, textures, programs
//     and levels set aside);
//   · every few seconds, the latest of those numbers (kept apart, one entry, not the ring: the last thing known before a
//     drop);
//   · each uncaught error and refused promise, a lost WebGL context, and the page closing (pagehide: a reload or a close
//     by hand, which a drop never sends).
// The next start reads it: a log whose last word is a change begun and never settled, with no pagehide after it, is a
// restart in the middle of a change; one ending in play is a restart while playing; one ending with the page sent to the
// background (visibilitychange) is a phone tidying up behind you, nothing to report. The menu's Developer
// panel says which, and the debug report (Copy debug report) carries the whole log.
// Presentation only: reads the sim, writes nothing to it. A browser without storage records nothing and says nothing.

const KEY = 'emberfall.blackbox', KEEP = 40;
/** @typedef {{ k: string, at: string, [x: string]: any }} BoxEntry */

/** @returns {{ log: BoxEntry[], last: any }} */
function read() {
  try { const v = JSON.parse(localStorage.getItem(KEY) || 'null'); if (v && Array.isArray(v.log)) return v; } catch { /* none, or not ours */ }
  return { log: [], last: null };
}
/** @param {{ log: BoxEntry[], last: any }} v */
function write(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* full or refused: record nothing */ } }
const stamp = () => new Date().toISOString().slice(5, 19).replace('T', ' ');

/**
 * what the last run's log says about how it ended
 * @param {BoxEntry[]} log
 * @returns {{ kind: 'none' | 'closed' | 'away' | 'mid-change' | 'playing', entry?: BoxEntry }}
 *   closed: a reload or close by hand; away: dropped while in the background (a phone does that to any page); mid-change
 *   and playing: dropped on screen
 */
export function lastEnding(log) {
  let i = log.length - 1;
  while (i >= 0 && log[i].k !== 'boot') i--;          // (this run's boot is the latest; the run before ends just above it)
  for (let j = i - 1; j >= 0; j--) {
    const e = log[j];
    if (e.k === 'hide') return { kind: 'closed', entry: e };
    if (e.k === 'away') return { kind: 'away', entry: e };
    if (e.k === 'change') return { kind: 'mid-change', entry: e };
    if (e.k !== 'error') return { kind: 'playing', entry: e };   // (an error isn't an ending: the change or the play it fell in is)
  }
  return { kind: 'none' };
}

/**
 * @param {any} sim
 * @param {{ transiting: () => boolean, stats: () => any }} o  stats: Luminati's (world.js loadStats), or null
 */
export function createBlackbox(sim, { transiting, stats }) {
  const box = read();
  const prev = { ...lastEnding([...box.log, { k: 'boot', at: '' }]), last: box.last };   // (how the run before this ended: read before this run writes)
  const where = () => { const W = sim.world || {}; return W.kind === 'dungeon' ? `${W.siteName || W.site || 'a dungeon'}, floor ${((sim.state && sim.state.depth) || 0) + 1}` : W.name || W.kind || '?'; };
  const mem = () => {
    const m = /** @type {any} */ (performance).memory, s = (() => { try { return stats(); } catch { return null; } })();
    return { heap: m ? Math.round(m.usedJSHeapSize / 1048576) : undefined, geo: s ? s.geometries : undefined, tex: s ? s.textures : undefined, prog: s ? s.programs : undefined, kept: s ? s.kept : undefined };
  };
  const open = () => [...document.querySelectorAll('[id].on, [id].open')].map((e) => e.id).filter((id) => !/^(party|hud|stick)$|Btn$/.test(id))   // (the windows open, not the HUD's own buttons).slice(0, 6);
  /** @param {string} k @param {Record<string, any>} [x] */
  const add = (k, x = {}) => { box.log.push({ k, at: stamp(), ...x }); if (box.log.length > KEEP) box.log.splice(0, box.log.length - KEEP); write(box); };

  add('boot', { ua: navigator.userAgent.replace(/^Mozilla\/5\.0 /, '').slice(0, 120), view: `${innerWidth}x${innerHeight}@${devicePixelRatio}`, mem: (/** @type {any} */ (navigator)).deviceMemory });
  let here = where(), pending = /** @type {number | null} */ (null);
  sim.bus.on('levelChanged', () => {
    const to = where();
    add('change', { from: here, to, open: open(), ...mem() });
    here = to; pending = performance.now();
  });
  setInterval(() => {
    if (pending != null && !transiting()) { add('settled', { in: here, ms: Math.round(performance.now() - pending), ...mem() }); pending = null; }
    box.last = { at: stamp(), in: here, ...mem() }; write(box);
  }, 2000);
  addEventListener('error', (e) => add('error', { msg: String(e.message || e.error || '').slice(0, 200), src: `${(e.filename || '').split('/').pop()}:${e.lineno || ''}` }));
  addEventListener('unhandledrejection', (e) => add('error', { msg: 'promise: ' + String((e.reason && e.reason.message) || e.reason).slice(0, 200) }));
  addEventListener('webglcontextlost', () => add('ctxlost', { in: here }), true);
  addEventListener('pagehide', () => add('hide', { in: here }));
  addEventListener('pageshow', (e) => { if (/** @type {PageTransitionEvent} */ (e).persisted) add('show', { in: here }); });
  document.addEventListener('visibilitychange', () => add(document.hidden ? 'away' : 'back', { in: here }));

  return {
    /** how the run before this one ended, in a line for the Developer panel ('' when it closed as it should) */
    note() {
      const e = prev.entry, L = prev.last;
      const nums = L ? ` Last seen ${L.at} in ${L.in}${L.heap ? `, heap ${L.heap} MB` : ''}${L.geo != null ? `, ${L.geo} geometries, ${L.tex} textures` : ''}.` : '';
      if (prev.kind === 'mid-change' && e) return `The game restarted on its own last time, partway through the change from ${e.from} to ${e.to} (${e.at}${e.open && e.open.length ? `, open: ${e.open.join(', ')}` : ''}).${nums}`;
      if (prev.kind === 'playing') return `The game restarted on its own last time, while playing (it never closed).${nums}`;
      return '';
    },
    /** the whole log as text, for the debug report */
    text() {
      const v = read(), f = (o) => Object.entries(o).filter(([k, x]) => k !== 'k' && k !== 'at' && x !== undefined && !(Array.isArray(x) && !x.length)).map(([k, x]) => `${k} ${Array.isArray(x) ? x.join('+') : x}`).join(' · ');
      return [...v.log.map((e) => `${e.at} ${e.k.toUpperCase()} ${f(e)}`), v.last ? `(last seen) ${v.last.at} ${f(v.last)}` : ''].filter(Boolean).join('\n');
    },
  };
}
