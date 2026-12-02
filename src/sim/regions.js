// @ts-check
// regions.js — the lands you can walk (world doc v1.20 §3; docs/m8-plan.md slice 1). The sim keeps the land you're
// in (core.js `state.region`, saved since v18): it picks the overland, the town you wake in and the town a Homeward
// Scroll takes you to. A land opens when its `opens` chapter is done: the Fens when Act I ends with the shard in
// Ilse's hands; the Cinder Reach (v1.124) when Act II does, with the Abbey's ledger read and the Kell Assay's mark on it;
// the Pale Heights (v1.148) when Act III does, the night shift out of Furnace Nine and the vessel a day ahead on the
// Solmere road (the owner: "Open the Heights so we can fight him in play"). (v1.150) The Tidemark opens when Act III
// does, the vessel gone by the Solmere road to Brine Cross; the Heights move to Act IV's end, Lucan walking north, and a
// company that has already stood in Frosthold keeps them (`kept`: a coach stop in state.reached). (v1.167) The Greenwood
// opens at Act IV's end and the Heights move to Act V's. (v1.175, docs/solmere-plan.md C1) Solmere is a city you walk
// into, not a land: the scene 'city' (outdoor.js buildCity, city.js), reached by the Reach's, the Tidemark's, the
// Greenwood's and the Heights' roads (each overland's exit `to: 'city'`), its gates out each that land's road, shut with
// that land (core.js landShut, the gate's line). It replaced v1.150's crossroads (SOLMERE, the `solmere` command).

/** @typedef {'vale' | 'fens' | 'reach' | 'tidemark' | 'greenwood' | 'heights'} LandId */
/** @type {Record<LandId, { name: string, town: string, opens: string | null, kept?: string }>} */
export const LANDS = {
  vale: { name: 'The Hollow Vale', town: 'Thornwick', opens: null },
  fens: { name: 'The Greywater Fens', town: 'Saltmere', opens: 'ch1_ember_in_the_fist' },
  reach: { name: 'The Cinder Reach', town: 'Ashgate', opens: 'ch2_the_last_office' },
  tidemark: { name: 'The Tidemark', town: 'Tollhaven', opens: 'ch3_quota' },
  // (v1.167, docs/greenwood-plan.md) the Greenwood opens at Act IV's end, Lucan gone north and the Cult's carts on the
  // Tithe Road; the Heights move on to Act V's end, kept by a company that has already stood in Frosthold
  greenwood: { name: 'The Greenwood', town: 'Rookstead', opens: 'ch4_seventh_voice' },
  heights: { name: 'The Pale Heights', town: 'Frosthold', opens: 'ch5_paid_in_full', kept: 'frosthold' },
};
export const LAND_IDS = /** @type {LandId[]} */ (Object.keys(LANDS));
/** @param {string} id @returns {LandId} */
export const landId = (id) => (Object.prototype.hasOwnProperty.call(LANDS, id) ? /** @type {LandId} */ (id) : 'vale');
