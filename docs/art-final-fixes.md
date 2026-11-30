# Art final fixes

## Sound

**Implemented · 2026-11-30.** Every Heights critic doc and the finale's note said "no sound cues" for the new moments.
Each now has its own sound, played where it happens. As with the earlier boss mechanics, the sound is the bank's own
one-shots, pitched and layered (`src/audio/cues.js` `FIGHT_SOUND`). Where nothing in the bank would do, six new
synthesised cues fill the gap (`tools/audio/synth.mjs`: seeded noise and sines, ours, CC0; `assets/CREDITS.md`). No new
recordings or outside sources were used.

- **New synth cues** (`tools/audio/sounds.json`, built with `FFMPEG=… node tools/audio/prep.mjs --only volley,chain,horn,rush,hymn,snuff`):
  - `volley`: a crossbow volley;
  - `chain`: a chain running out over its pulley, then going slack;
  - `horn`: a brass horn call (a short note, then a fourth up held);
  - `rush` (two variants): fire or snow going all at once;
  - `hymn`: one voice on "ah", three notes rising;
  - `snuff`: the roar collapsing into a thump, then a hiss with embers ticking.
- **The moments.** A boss event's payload now picks its sound (`phaseOf`: coming, landed, on, start, broken …). A warning
  ending and the flare dying down stay silent.

  | Event | Sound |
  |---|---|
  | `bossCornice` | Told: ice cracking low, the ledge creaking. Landed: a rush of snow and a thud. |
  | `redhandTurn` | The volley, and a man's shout. |
  | `bossChoir` | Told: high glass cracking and a ring. Landed: the glass bursting, a stone foot coming down, a breath. |
  | `bossLampDown` | Told: the chain running out (1.4 s of the 1.5 s warning). Landed: a thud, the iron, the last links. |
  | `bossStanding` | Told: a low draw. Landed: a groan as he rises, his harness. |
  | `bossLampBroken` | Glass bursting, iron, and a breath let go (0.35 s on). |
  | `bossAttention` | Told: the horn. Landed: a stamped halt, harness, shields grounded. |
  | `bossRanks` | Told: a low toll as the light gathers. Landed: the risen coming on, echoing steps. |
  | `bossFed` | The fire taking one of them, a soul drawn up. |
  | `bossFlare` | When it comes on: a rush and a low roar. |
  | `bossKindlerIn` | Walking: a rasped cry. Landed: a rush and a quake as the column stands up. |
  | `bossVerse` | Start: the hymn. Broken: a gasp and a crack. Stood: a breath. |
  | `bossVerseDone` | The snuff, then a bell 0.5 s on. |
  | `bossVesselBroken` | A quake, iron, glass, then a bell and a breath (0.45 s and 0.6 s on) as the faithful go free. |
  | `finale` | The first time only: the hymn, lower and slower, 1.4 s on. |

  The ending's pages also each get a soft cue (`endingCue`): each card a low bell, the credits a breath, and the last
  card a brighter bell. These play on the window event `ending-card`, which `src/ui/ending.js` `paint()` sends as each
  page comes up. Skip goes to the last page through `paint()` too, so its bell plays then as well.
- **Wiring.** `src/audio/listen.js` now listens to every event in `FIGHT_SOUNDS`, so a sound added to the table is heard
  without further changes. A layer can be delayed (`when`, seconds). No moment uses the same cue twice, because the
  engine's 55 ms gap would drop the second. `test/audio.test.mjs` checks:
  - every moment sounds, with cues that are in the bank;
  - no two moments sound alike;
  - every event is one the sim emits;
  - the ending's pages sound.

### Measured

The script power-sums each moment's layers at their gains. File numbers come from ffmpeg `volumedetect` on the shipped
MP3s.

| | Length s | Peak dBFS | RMS dB |
|---|---|---|---|
| The 8 earlier boss and ward moments | 0.22 … 3.38 | −6.1 … −2.3 | −28.4 … −16.3 |
| The 22 new moments | 0.54 … 3.24 | −10.5 … −2.6 | −29.2 … −16.1 |
| The ending (finale swell, page cues) | 1.74 … 4.53 | −17.4 … −8.4 | −30.5 … −21.1 |

The first draft ran hot, and its gains were lowered to fit the earlier range:

| Moment | First draft RMS dB | Shipped RMS dB |
|---|---|---|
| The vessel broken | −11.8 | −16.1 |
| The horn | −13.6 | −16.4 |
| The halt | −14.0 | −16.5 |
| The lamp landing | −13.6 | −16.1 |

- The ending's page cues are meant to sit under the fight's sounds.
- The quietest new moment is the Praetorian's "lying" tell, at −29.2 dB (the Vespers voice is −28.4).
- The bank grew from 648 KB to 755 KB (+107 KB: 7 files of 7.6 to 23.8 KB, at 80 kbps). The test's budget is 800 KB.

Each new file is peak-normalised by `prep.mjs` (shipped peaks −2.2 … −1.0 dBFS), as are the bank's others:

| File | Length s | RMS dB |
|---|---|---|
| `volley_1` | 0.73 | −17.2 |
| `chain_1` | 1.36 | −17.5 |
| `horn_1` | 1.78 | −11.7 |
| `rush_1` | 1.54 | −19.5 |
| `rush_2` | 1.54 | −20.2 |
| `hymn_1` | 2.35 | −14.2 |
| `snuff_1` | 1.46 | −18.4 |

`horn_1` and `hymn_1` are dense, held tones, so they play at lower gains (0.58 and 0.75) to sit with the quake (−13.5) and
the level-up bell (−14.6).
