// rng.js — deterministic randomness. Two flavors:
//   mulberry32(seed) : sequential stream (character recipes, loot rolls)
//   hash2(x,y,s)     : position-stable hash (worldgen, dither) — same inputs, same value, forever.
// Streams: each system derives its own seed offset so systems never steal each other's rolls.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hash2(x, y, s) {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 974634679);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

export function vnoise(x, y, s) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const a = hash2(xi, yi, s), b = hash2(xi + 1, yi, s);
  const c = hash2(xi, yi + 1, s), d = hash2(xi + 1, yi + 1, s);
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

export function fbm(x, y, s) {
  return 0.62 * vnoise(x, y, s) + 0.38 * vnoise(x * 2.17 + 31, y * 2.17 + 17, s + 7);
}

// Per-system seed streams derived from the world seed.
export const STREAM = {
  WORLD: 0,       // terrain + resources
  DECOR: 1234,    // scatter
  RECIPE: 5150,   // character recipes
  LOOT: 9090,     // (phase 1) drop rolls
  BOARD: 0xb0a2d, // the Lantern Guild's jobs (board.js), mixed with the in-game day
  LORE: 0x10e3,   // where the Chronicle's fragments lie (lore.js), mixed with each fragment's id
  FOLK: 0xf01c,   // townsfolk strolls (npcs.js), mixed with each person's id
  SHOP: 0x5a0b,   // Wendel's stock (smith.js), mixed with the day
  REFORGE: 0xf09e, // the smith's reforges (smith.js), mixed with the item and how often it's been reforged
  SCROLL: 0x5c20,  // a Homeward Scroll beside a drop (loot.js), mixed with the drop counter: gear rolls don't move
  WEATHER: 0x3ea7, // the weather's spells (weather.js), hashed with the spell's number: no stream is drawn
  UPGRADE: 0xf0a7, // the smith's upgrades, each a risk (smith.js, v1.114), mixed with the item and how often it's been tried
  STANDINS: 0x57a1, // Solmere's stand-ins (standins.js): who's in town each part of the day, their routines and lines, mixed with the part and the stand-in
};
export const streamSeed = (worldSeed, stream) => (worldSeed ^ Math.imul(stream, 2654435761)) >>> 0;
