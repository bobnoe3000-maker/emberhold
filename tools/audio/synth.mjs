// @ts-check
// synth.mjs — sounds the bank needs that no recording in it has, made here and written as WAV for prep.mjs to trim,
// normalise and encode like any other source (sounds.json: a variant `{ "synth": "<name>", "seed": N }`). Deterministic:
// a seed gives the same file every time, so a rebuild changes nothing it shouldn't. Ours (CC0, assets/CREDITS.md).
//
//   ice: ice cracking (the owner, 2026-11-09: Frost Nova "sound like a horn? Should be more like ice crackling"). The
//   shield's chime pitched up was a held tone; ice is the opposite, nothing held: a sharp split, a low crunch under it,
//   then a run of brittle ticks thinning out (each a burst of noise rung through a narrow band, 1.5–7 kHz) and a few
//   glassy pings that die in a tenth of a second.
import { writeFileSync } from 'node:fs';

const SR = 44100;

/** @param {number} a */
function rng(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** a band-pass biquad (RBJ, constant 0 dB peak) run over x in place from i0 for n samples @param {Float64Array} x */
function bandpass(x, i0, n, f, q) {
  const w = 2 * Math.PI * f / SR, al = Math.sin(w) / (2 * q), a0 = 1 + al;
  const b0 = al / a0, b2 = -al / a0, a1 = -2 * Math.cos(w) / a0, a2 = (1 - al) / a0;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = i0; i < Math.min(x.length, i0 + n); i++) { const y = b0 * x[i] + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x[i]; y2 = y1; y1 = y; x[i] = y; }
}

/** @param {number} seed @returns {Float64Array} */
function ice(seed) {
  const r = rng(seed), len = 1.15, out = new Float64Array(Math.floor(SR * len));
  const noise = () => r() * 2 - 1;
  // the split: a hard, bright burst (noise differenced, so its weight is high), 8 ms decay
  for (let i = 0, prev = 0; i < SR * 0.04; i++) { const n = noise(); out[i] += (n - prev) * 0.9 * Math.exp(-i / (SR * 0.008)); prev = n; }
  // the crunch under it: low noise (one-pole at ~500 Hz), 60 ms decay
  { const k = 1 - Math.exp(-2 * Math.PI * 500 / SR); let lp = 0; for (let i = 0; i < SR * 0.25; i++) { lp += k * (noise() - lp); out[i] += lp * 1.6 * Math.exp(-i / (SR * 0.06)); } }
  // the ticks: thick at first, thinning out (t = 0.95·u²), quieter as they go; each its own band and ring
  const tick = new Float64Array(Math.floor(SR * 0.03));
  for (let j = 0; j < 90; j++) {
    const u = r(), t0 = 0.012 + 0.95 * u * u, f = 1500 + 5500 * r(), q = 3 + 6 * r(), g = (0.35 + 0.65 * r()) * Math.exp(-t0 / 0.32);
    const burst = Math.floor(SR * (0.0008 + 0.0025 * r()));
    tick.fill(0); for (let i = 0; i < burst; i++) tick[i] = noise() * (1 - i / burst);
    bandpass(tick, 0, tick.length, f, q);
    const at = Math.floor(t0 * SR); for (let i = 0; i < tick.length && at + i < out.length; i++) out[at + i] += tick[i] * g * 2.2;
  }
  // the pings: a few glassy partials, never in tune with each other, each gone in a twentieth of a second (longer, they whistled)
  for (let j = 0; j < 5; j++) {
    const t0 = 0.25 * r() * r(), f = 2600 + 4600 * r(), tau = 0.012 + 0.025 * r(), g = 0.1 + 0.1 * r(), at = Math.floor(t0 * SR);
    for (let i = 0; i < SR * tau * 5 && at + i < out.length; i++) out[at + i] += Math.sin(2 * Math.PI * f * i / SR) * g * Math.exp(-i / (SR * tau)) * Math.min(1, i / 40);
  }
  return out;
}

// ── the Heights' and the finale's moments (2026-11-30, the final pass: the critics' "no sound cues") ──────────────────
// Each is one thing Flare's set has nothing like; the rest of those moments are the bank's own cues pitched and layered
// (src/audio/cues.js FIGHT_SOUND).
//   volley: the Redhand turning, two crossbows and their echoes loosed in a ragged run: each a string's thwack (a low
//           damped pluck), the nut's click and the bolt's hiss leaving
//   chain:  the guard-lamp's chain running out over its pulley: iron links clinking faster and faster, a drum's rumble
//           under them, then a loose rattle as it goes slack
//   horn:   the Glass Legate's call to attention: a brass horn, a short note and a fourth up held, scooped into pitch and
//           brighter as it swells, breath in it
//   rush:   fire or snow going all at once (the vessel flaring, the Kindler's column, the cornice pouring over): a swell
//           of noise that opens and closes, a rumble under it, crackle through it
//   hymn:   Lucan's verse beginning: one man's voice on "ah", three notes rising, vowel-shaped (formants), a slow vibrato,
//           a little of the hall's echo
//   snuff:  the flame going out: the roar collapsing downward into a low thump, then a thin hiss and a few embers ticking

/** a one-pole low-pass run over x in place, its cutoff (Hz) a function of the time in s @param {Float64Array} x @param {(t: number) => number} fc */
function lowpass(x, fc) { let y = 0; for (let i = 0; i < x.length; i++) { const k = 1 - Math.exp(-2 * Math.PI * fc(i / SR) / SR); y += k * (x[i] - y); x[i] = y; } }
/** a few early echoes, low-passed (a stone hall's), added to x in place @param {Float64Array} x */
function hall(x, taps = [[0.037, 0.32], [0.071, 0.24], [0.113, 0.18], [0.167, 0.13], [0.231, 0.09]]) {
  const dry = Float64Array.from(x), wet = new Float64Array(x.length);
  for (const [d, g] of taps) { const o = Math.floor(d * SR); for (let i = o; i < x.length; i++) wet[i] += dry[i - o] * g; }
  lowpass(wet, () => 2200); for (let i = 0; i < x.length; i++) x[i] += wet[i];
}

/** @param {number} seed @returns {Float64Array} */
function volley(seed) {
  const r = rng(seed), out = new Float64Array(Math.floor(SR * 0.8)), noise = () => r() * 2 - 1;
  let t0 = 0;
  for (let j = 0; j < 6; j++) {
    const at = Math.floor(t0 * SR), g = (j === 0 ? 1 : 0.55 + 0.4 * r()) * (j > 3 ? 0.7 : 1), f = 95 + 70 * r();
    // the thwack: the string's few partials, gone in 40–70 ms
    const tau = 0.04 + 0.03 * r();
    for (let i = 0; i < SR * tau * 5 && at + i < out.length; i++) { const t = i / SR, e = Math.exp(-t / tau) * Math.min(1, i / 30); out[at + i] += g * e * (Math.sin(2 * Math.PI * f * t) * 0.9 + Math.sin(2 * Math.PI * f * 2.03 * t) * 0.45 + Math.sin(2 * Math.PI * f * 3.1 * t) * 0.2); }
    // the click: a hard 3 ms tick rung near 2.5 kHz
    const click = new Float64Array(Math.floor(SR * 0.02)); for (let i = 0; i < SR * 0.003; i++) click[i] = noise() * (1 - i / (SR * 0.003));
    bandpass(click, 0, click.length, 2000 + 1200 * r(), 2.5); for (let i = 0; i < click.length && at + i < out.length; i++) out[at + i] += click[i] * g * 2.4;
    // the bolt: a hiss falling off over 120 ms
    const hiss = new Float64Array(Math.floor(SR * 0.14)); for (let i = 0; i < hiss.length; i++) hiss[i] = noise() * Math.sin(Math.PI * Math.min(1, i / hiss.length * 1.4)) * 0.5;
    bandpass(hiss, 0, hiss.length, 1300 + 500 * r(), 1.4); for (let i = 0; i < hiss.length && at + i < out.length; i++) out[at + i] += hiss[i] * g * 0.7;
    t0 += 0.035 + 0.075 * r();
  }
  hall(out); return out;
}

/** @param {number} seed @returns {Float64Array} */
function chain(seed) {
  const r = rng(seed), len = 1.45, out = new Float64Array(Math.floor(SR * len)), noise = () => r() * 2 - 1;
  // the drum turning: a low rumble swelling with the run and stopping with it
  { const rum = new Float64Array(Math.floor(SR * 1.05)); for (let i = 0; i < rum.length; i++) { const t = i / SR; rum[i] = noise() * Math.min(1, t / 0.25) * Math.min(1, (1.05 - t) / 0.08); } lowpass(rum, () => 160); lowpass(rum, () => 220); for (let i = 0; i < rum.length; i++) out[i] += rum[i] * 3.2; }
  // the links: inharmonic clinks, 9 a second at first, 34 by the end of the run
  const link = (t0, g, f) => {
    const at = Math.floor(t0 * SR), tau = 0.012 + 0.03 * r();
    for (let i = 0; i < SR * tau * 5 && at + i < out.length; i++) { const t = i / SR, e = Math.exp(-t / tau) * Math.min(1, i / 12); out[at + i] += g * e * (Math.sin(2 * Math.PI * f * t) + 0.6 * Math.sin(2 * Math.PI * f * 2.76 * t) + 0.35 * Math.sin(2 * Math.PI * f * 5.4 * t)) * 0.5; }
    for (let i = 0; i < SR * 0.002 && at + i < out.length; i++) out[at + i] += noise() * g * 0.5 * (1 - i / (SR * 0.002));
  };
  for (let t = 0.02; t < 1.0;) { link(t, 0.5 + 0.5 * r() * Math.min(1, t * 2), 900 + 1400 * r()); t += 1 / (9 + 25 * (t / 1.0) ** 1.5) * (0.8 + 0.4 * r()); }
  // slack: a loose rattle of a dozen, thinning
  for (let j = 0; j < 12; j++) { const u = r(); link(1.0 + 0.32 * u * u, 0.55 * (1 - u * 0.7), 700 + 1700 * r()); }
  return out;
}

/** @param {number} seed @returns {Float64Array} */
function horn(seed) {
  const r = rng(seed), len = 1.75, out = new Float64Array(Math.floor(SR * len));
  // [start s, length s, Hz]: a short A2, then the D3 held
  const notes = [[0, 0.32, 110], [0.36, 1.3, 146.83]];
  let ph = 0, br = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / SR; let amp = 0, f = 0;
    for (const [s, l, hz] of notes) if (t >= s && t < s + l) {
      const u = t - s; amp = Math.min(1, u / 0.09) * Math.min(1, (s + l - t) / 0.22) * (s ? 1 : 0.8);
      f = hz * (1 - 0.035 * Math.exp(-u / 0.06)) * (1 + 0.004 * Math.sin(2 * Math.PI * 5.2 * u) * Math.min(1, Math.max(0, u - 0.4) / 0.3));
    }
    if (!amp) continue;
    ph += 2 * Math.PI * f / SR;
    // brass: the louder, the brighter (the harmonics' tilt eases as it swells)
    const tilt = 1.9 - 0.9 * amp; let s = 0;
    for (let k = 1; k <= 14; k++) s += Math.sin(k * ph) / Math.pow(k, tilt);
    br += 0.02 * ((r() * 2 - 1) - br);
    out[i] = amp * (s * 0.55 + br * 0.9);
  }
  hall(out); return out;
}

/** @param {number} seed @returns {Float64Array} */
function rush(seed) {
  const r = rng(seed), len = 1.5, out = new Float64Array(Math.floor(SR * len)), noise = () => r() * 2 - 1;
  const env = (t) => Math.min(1, t / 0.12) * Math.exp(-Math.max(0, t - 0.12) / 0.45);
  const body = new Float64Array(out.length); for (let i = 0; i < body.length; i++) body[i] = noise() * env(i / SR);
  lowpass(body, (t) => 300 + 2400 * Math.exp(-((t - 0.18) * (t - 0.18)) / 0.03)); lowpass(body, (t) => 600 + 2600 * Math.exp(-((t - 0.18) * (t - 0.18)) / 0.05));
  const low = new Float64Array(out.length); for (let i = 0; i < low.length; i++) low[i] = noise() * env(i / SR); lowpass(low, () => 90); lowpass(low, () => 120);
  for (let i = 0; i < out.length; i++) out[i] = body[i] * 1.6 + low[i] * 7;
  // crackle: sparse ticks, thickest as it peaks
  for (let j = 0; j < 70; j++) { const t0 = 0.05 + 1.1 * r() * r(), at = Math.floor(t0 * SR), g = env(t0) * (0.2 + 0.5 * r()), n = Math.floor(SR * (0.0005 + 0.0015 * r()));
    for (let i = 0; i < n && at + i < out.length; i++) out[at + i] += noise() * g * (1 - i / n); }
  return out;
}

/** @param {number} seed @returns {Float64Array} */
function hymn(seed) {
  const r = rng(seed), len = 2.4, out = new Float64Array(Math.floor(SR * len));
  // three notes rising (D3, F3, G3 held), glided 50 ms into each; the vowel "ah": formants 700, 1220, 2600 Hz
  const notes = [[0, 146.83], [0.42, 174.61], [0.84, 196]], F = [[700, 110, 1], [1220, 130, 0.55], [2600, 180, 0.28]];
  const formant = (hz) => { let g = 0; for (const [fc, bw, a] of F) g += a / (1 + ((hz - fc) / bw) ** 2); return g; };
  let ph = 0, prev = notes[0][1], br = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / SR; let n = 0; while (n + 1 < notes.length && t >= notes[n + 1][0]) n++;
    const [s, hz] = notes[n], from = n ? notes[n - 1][1] : hz, g = Math.min(1, (t - s) / 0.05);
    prev = from + (hz - from) * g;
    const vib = 1 + 0.006 * Math.sin(2 * Math.PI * 5.4 * t) * Math.min(1, Math.max(0, t - 1.0) / 0.4);
    const f = prev * vib; ph += 2 * Math.PI * f / SR;
    const amp = Math.min(1, t / 0.12) * Math.min(1, (2.05 - t) / 0.35) * (0.85 + 0.15 * Math.min(1, t / 0.9));
    if (amp <= 0) continue;
    let v = 0; for (let k = 1; k * f < 4200; k++) v += Math.sin(k * ph) * formant(k * f) / Math.sqrt(k);
    br += 0.05 * ((r() * 2 - 1) - br);
    out[i] = amp * (v + br * 0.25);
  }
  hall(out, [[0.043, 0.34], [0.089, 0.27], [0.137, 0.21], [0.199, 0.16], [0.263, 0.12], [0.331, 0.08]]); return out;
}

/** @param {number} seed @returns {Float64Array} */
function snuff(seed) {
  const r = rng(seed), len = 1.55, out = new Float64Array(Math.floor(SR * len)), noise = () => r() * 2 - 1;
  // the roar collapsing: noise closing from 2.4 kHz to 150 Hz over 0.7 s
  const body = new Float64Array(out.length); for (let i = 0; i < body.length; i++) { const t = i / SR; body[i] = noise() * Math.min(1, t / 0.03) * Math.exp(-t / 0.28); }
  lowpass(body, (t) => 150 + 2250 * Math.exp(-t / 0.22)); lowpass(body, (t) => 200 + 2600 * Math.exp(-t / 0.25));
  for (let i = 0; i < out.length; i++) out[i] += body[i] * 2.2;
  // the thump as it drops into the mouth: 75 → 38 Hz
  { const at = Math.floor(0.16 * SR); let ph = 0; for (let i = 0; i < SR * 0.4 && at + i < out.length; i++) { const t = i / SR; ph += 2 * Math.PI * (38 + 37 * Math.exp(-t / 0.08)) / SR; out[at + i] += Math.sin(ph) * 0.7 * Math.min(1, i / 60) * Math.exp(-t / 0.12); } }
  // the hiss after, thin and falling away, and a few embers ticking in it
  { const h = new Float64Array(out.length); for (let i = 0; i < h.length; i++) { const t = i / SR; h[i] = noise() * Math.min(1, Math.max(0, t - 0.25) / 0.15) * Math.exp(-Math.max(0, t - 0.4) / 0.35); }
    bandpass(h, 0, h.length, 5200, 0.8); for (let i = 0; i < out.length; i++) out[i] += h[i] * 0.18; }
  for (let j = 0; j < 7; j++) { const at = Math.floor((0.35 + 0.9 * r()) * SR), f = 2500 + 3500 * r(), g = 0.06 + 0.08 * r();
    for (let i = 0; i < SR * 0.02 && at + i < out.length; i++) out[at + i] += Math.sin(2 * Math.PI * f * i / SR) * g * Math.exp(-i / (SR * 0.004)); }
  return out;
}

export const SYNTHS = { ice, volley, chain, horn, rush, hymn, snuff };

/** write a 16-bit mono WAV of a synth, peak at −1 dBFS (prep.mjs sets the level again) @param {string} name @param {number} seed @param {string} file */
export function writeSynth(name, seed, file) {
  const gen = SYNTHS[/** @type {keyof typeof SYNTHS} */ (name)]; if (!gen) throw new Error(`no synth '${name}'`);
  const x = gen(seed); let peak = 0; for (const v of x) peak = Math.max(peak, Math.abs(v));
  const s = peak > 0 ? 0.89 / peak : 1, buf = Buffer.alloc(44 + x.length * 2);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + x.length * 2, 4); buf.write('WAVE', 8); buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22); buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 2, 28);
  buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(x.length * 2, 40);
  for (let i = 0; i < x.length; i++) buf.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(x[i] * s * 32767))), 44 + i * 2);
  writeFileSync(file, buf);
}
