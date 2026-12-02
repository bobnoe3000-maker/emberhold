// Through Solmere in a test (docs/solmere-plan.md §5, step C1): into the city by the road of the overland you're on
// (its exit `to: 'city'`), and out by one of its gates (an exit with `gate`), as the hero walking into each zone would.
// (Before v1.175 the road asked which land on, at a crossroads card; the city's gates are those roads now.)

/** the hero set down in the middle of an exit zone @param {any} sim @param {{ x0: number, y0: number, x1: number, y1: number }} e */
export const standIn = (sim, e) => { const p = sim.state.player; p.x = p.px = (e.x0 + e.x1) / 2; p.y = p.py = (e.y0 + e.y1) / 2; p.path = null; };
/** off every zone for a few ticks (so the next zone's line is said again) @param {any} sim */
export const stepAside = (sim) => { const a = sim.world.arrivals.default; standIn(sim, { x0: a.x, y0: a.y, x1: a.x, y1: a.y }); for (let i = 0; i < 3; i++) sim.tick(); };
/** into the city by this overland's road @param {any} sim */
export function intoCity(sim) {
  const e = sim.world.exits.find((/** @type {any} */ q) => q.to === 'city'); if (!e) throw new Error('no road into Solmere here');
  standIn(sim, e); for (let i = 0; i < 5; i++) sim.tick();
}
/** out of the city by a gate (`quarry_gate`, `tithe_gate`, `sol_gate`, `arch`, `canal_gate`): its land's overland, or its
 * line if the land is shut @param {any} sim @param {string} gate */
export function outBy(sim, gate) {
  const e = sim.world.exits.find((/** @type {any} */ q) => q.gate === gate); if (!e) throw new Error(`no gate ${gate} here`);
  standIn(sim, e); for (let i = 0; i < 5; i++) sim.tick();
}
