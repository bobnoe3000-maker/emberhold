// page.mjs — what the capture tools share about the game's page: how it's opened and when it's ready to be judged.
//
// · The people. A figure is a model fetched and built once it's first asked for; till then its atlas's sprite stands in,
//   and before that's fetched too, nothing: a name plate, a ring or a shadow over nobody. The tools drive their frames
//   in one go (nothing the page fetches can arrive in between) and shot what stood there: the AAA evaluation judged
//   sprites and empty rings (town-day, vale-dusk, keep-f1, throne-f0, 2026-12-24). `modelsIn` waits, the world's clock
//   held (__frame(0): placed, no tick), so a before and an after are still the same moment of the same sim.
// · The quality. A plain browser gets High; the owner's phone, a touch screen, starts on Low (render3d/settings.js).
//   `quality` stores the choice before the page's own code reads it, so all of it boots as the phone does.

/** a page function's source, run by page.evaluate(MODELS_IN, ms): frames with the clock held till nobody's still being
 *  fetched or built (world.js stats.waiting) for two frames together, or ms have gone. Returns what never came.
 *  (An older checkout, --base, has no `waiting`: then till every figure drawn is a model, or 6 s) */
export const MODELS_IN = async (ms = 60000) => {
  const W = () => globalThis.__world3d?.world, t0 = performance.now(), was = globalThis.__lumDraw;
  let still = [], calm = 0;
  globalThis.__lumDraw = false;                                // (placed, not drawn: a software frame takes a second)
  while (performance.now() - t0 < ms) {
    globalThis.__frame(0);
    const s = W()?.stats; if (!s) break;
    if (s.waiting) still = s.waiting;
    else { still = s.models + (s.far || 0) >= s.actors ? [] : ['?']; if (performance.now() - t0 > 6000) break; }
    calm = still.length ? 0 : calm + 1; if (calm >= 2) break;
    await new Promise((r) => setTimeout(r, still.length ? 25 : 0));
  }
  globalThis.__lumDraw = was ?? true;
  return still;
};
/** wait for everyone in view to stand as his model @param {any} page @param {number} [ms] @returns {Promise<string[]>} what never came */
export const modelsIn = (page, ms = 60000) => page.evaluate(MODELS_IN, ms);

/** the page's Quality from its first line ('' leaves the page's own choice) @param {any} page @param {string} q high | low */
export async function quality(page, q) {
  if (!q) return;
  if (q !== 'high' && q !== 'low') throw new Error(`--quality ${q}: high or low`);
  await page.addInitScript((v) => { try { const k = 'emberfall.graphics', o = JSON.parse(localStorage.getItem(k) || '{}'); localStorage.setItem(k, JSON.stringify({ ...o, quality: v })); } catch { /* no storage: the page's own */ } }, q);
}
/** more of the page's flags on its URL ('look=aaa&motion=arpg') @param {string} url @param {string} q */
export const withQuery = (url, q) => (q ? `${url}${url.includes('?') ? '&' : '?'}${q.replace(/^[?&]/, '')}` : url);
