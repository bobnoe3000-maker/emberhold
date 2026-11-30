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

## Figures

**Implemented · 2026-11-30.** This pass closes the open figure items from the critic docs. Each item has a before and
after on the Stage on Luminati (`?dev&scene=stage&show=cast`, the game's own path), at play size and at dpr 2, in a room
of the figure's own region. The numbers are measured on the figure's pixels: those more than 30 (on any channel) off the
same room shot empty, joined to the figure's feet.
- **luma:** the mean of those pixels.
- **contrast:** that mean over the floor's round the figure.
- **visible px:** how many there are, which is what reads against the floor.

All of it is bake data (`tools/actor-lab`: `props.js`, `creatures.js`, `variants.json`, `bake.json`). The atlases are
rebaked (`node tools/actor-lab/bake.cjs …`, 28 actors), and `assets/models/cast.json` is rebuilt (`models.mjs`). The
models in play take `props.js` and `creatures.js` through the bundle (`tools/render3d/build.mjs`).

### High and medium

![The Green Warden in the Root Granary](img/final-fixes/figures-warden.jpg)

- **The Green Warden** (greenwood pass, H) was a dark figure in a dark wood, read only by his crown and eyes. A lighter
  mantle was round 1's "green dress", so the mantle keeps its dark moss and gets edges instead:
  - it is open at the front (`mossmantle`, 0.3π…1.7π), so the bark plate and his bones show between its edges;
  - the bones are a paler lichen grey (GWB3 tile (1,1) `#a8a88a` → `#c0bea0`);
  - 18 strands of pale old-man's-beard lichen (`0xc4cca4`) hang from the shoulders and the hem, outlining him;
  - 8 points of foxfire glow green in the moss (`userData.glow`).

  At the Root Granary: visible px 4,574 → 5,977 (+31 %), p90 luma 120 → 125, mean luma 84 → 83, contrast 3.18 → 3.11.
  He is no brighter overall; he reads by more of his outline, which is what was missing. He still differs from the
  thorn-warden by his crown, the lichen and the foxfire, and by his 1.1× size.

![The snow-wolf and the rearguard on the Pilgrims' Stair](img/final-fixes/figures-snowwolf-rearguard.jpg)

- **The snow-wolf** (heights pass) was pale on pale. Its white coat was the snow's own blue-white (`#d0d6de`), so it
  read only by its dark back and legs. The coat is now a warm ivory (`#dcc8a4`), the flanks a warm grey (`#8a7660`) and
  the belly cream, so the coat parts from the snow by hue, not by value. On the Stair:
  - coat pixels standing off the snow: 108 → 274;
  - the coat's colour distance from the snow round it: 6.4 → 25.3 (RGB);
  - mean rgb (145,152,163) → (150,148,142), against the snow's (139,150,165).
- **The rearguard's crown and censer embers** (heights pass) read pale gold under the held noon. The embers were
  `0xffb060` lit `0xf0601a` × 1.8; they are now a dark red body (`0xb02808`) lit red-orange (`0xff3a08` × 1.5). Every
  censer's coals (`censerOf`) are now as hot: the inner priest's, the furnace-priest's and the Stoker's. In the crown's top
  quarter, hot pixels (hue < 36°, saturation > 0.45, value > 0.6) went 14 → 129. Their median hue went 33° → 20°, and
  G/R 0.78 → 0.62.

![The stand-up, before and after](img/final-fixes/figures-glasstouched-rise.jpg)

- **The glass-touched's stand-up** (soulcracks pass) outran the sim's half second of spawning. The renderer plays the
  `spawn` clip's span over that half second (`spawnP`). `Sit_Floor_StandUp`'s hips reach 90 % of their height by 0.53 of
  the clip and stand still after 0.75, so he was up by the middle. The bake's clip now ends at 0.72 (`bake.json`
  `"to": 0.72`), and his rise fills the whole half second. Hips height, from the clip's own keys:

  | | At a quarter of the half second | At its middle |
  |---|---|---|
  | Before | 50 % up | 87 % up |
  | After | 32 % up | 73 % up |

![The quadrupeds' idle and forelegs, before and after](img/final-fixes/figures-quadrupeds.jpg)

- **The quadrupeds' idle** (dogs pass §4: "the idle stands like a table"). `dogClips` `Idle` now shifts the dog's weight:
  - the near fore is set 0.13 rad ahead, its paw held level;
  - the off hind is cocked on its toe, the stifle folding by up to 0.22 rad;
  - the body leans and rolls 0.035 rad over the planted pair as the weight moves, once every 3 s;
  - every planted paw stays on the floor, within about 1 % of the figure's height. This is worked from the joints: the
    fore's 0.13 rad lifts its paw 0.004, and the roll and the sink move a paw up to 0.004 and 0.006, on a dog 0.8 tall.

  This applies to every hound, war-hound, wolf, snow-wolf and boar.
- **The legs were tubes** (dogs pass §4). A new `foreleg` builds the cinder hound's, the war-hound's and the wolves'
  forelegs below the elbow:
  - the forearm tapers from the elbow's muscle (×1.15) to the wrist (×0.8);
  - a knob marks the wrist, set back 7 % of the leg's length;
  - the pastern slopes forward from it to the paw.

  The pastern rides the forearm's bone, so the clips and the stride are unchanged. The boar keeps its short straight legs
  and its hooves.

![The Drowned Abbey's bosses and the harvester](img/final-fixes/figures-fens.jpg)

- **The Choir and the Abbess** (Fens pass, bosses) shared the cantors' bare skull. Each now wears its own veil:
  - The Choir (`choirveil`): a sister's veil in the mere's sodden green-grey, a linen band at the brow, weed at its hem.
  - The Abbess (`abbessveil`): a black veil to her shoulders over a white band and a white wimple at the throat. The
    wimple is the one pale thing on her; the Choir has none.

  The cantors stay bare-skulled.
- **The harvester** (Fens pass 3) was the acolyte with a pole. He now wears a charcoal cowl lined in the trim's violet,
  its point down his back (`harvestcowl`). His mean luma is now 78 against the acolyte's 93 (it was 94 to 93), and his
  head reads as a hood, not a bald pate.

![The Quartermaster and the Redhand](img/final-fixes/figures-quartermaster-redhand.jpg)

- **The Quartermaster** (art pass 18) shared the Standard's body and red scarf. Skeletons take swatches now, so his scarf
  is the stores' ochre (B4, tiles (2,2) and (7,1) → `#c08a30`). His mean rgb went from (139,92,79), the same as the
  Standard's, to (142,106,71) against the Standard's (139,92,80): 17 apart, where they were 1. His luma is 112 to the
  Standard's 102.
- **The Redhand's mark** (art pass 9: "they wear red, but there's no red hand anywhere"). The cutthroat, the brute and
  the crossbowman now wear the Company's red hand on a bone-white patch over the breast (`redhandmark`, the Assay badge's
  place). At play size it reads as a pale disc with a red hand. Luma: cutthroat 73 → 81, brute 98 → 103, crossbowman
  77 → 84.

![The Praetorian and the vessel](img/final-fixes/figures-praetorian-vessel.jpg)

- **The Praetorian's shield** (praetory pass) read navy, not purple-black, under Luminati's cold fill. Its face is now a
  redder plum (`0x2e1a30` → `0x46183a`). The shield face's dark pixels:

  | Where | Median hue | R/B |
  |---|---|---|
  | The Praetory | 269° → 289° | 0.67 → 0.86 |
  | The Barrows' warm light | 311° → 290° | 1.08 → 0.91 |

  It reads as purple-black under both lights.
- **The vessel's iron** (throne pass) read beige under warm light. The iron is now `#8a98b0` (B/R 1.28, from `#7c8086`,
  B/R 1.08), with hi `#b8c4d8` and lo `#3a3e46`. The belly's median colour (its unlit band, the plates and the fire left
  out):

  | Where | B/R | Median rgb |
  |---|---|---|
  | The Ember Pit | 0.65 → 0.78 | (193,149,126) → (197,162,153) |
  | Under the Barrows' braziers | 0.79 → 0.96 | |
  | The Praetory's cold light | 0.98 → 1.01 | |

  It reads grey-white under the fire and does not go blue under the cold.

### Low

![The Mere Tower's wardens, the Toadking, the drowned clergy; the Prior, Hob, Brannagh, Mother Coke and the cinder hound; three-quarter views](img/final-fixes/figures-small.jpg)

- **The Twins** were not half pale and half dark: the Barbarian's swatches split by part, not by side. They now wear a
  mantle over the shoulders to the belt (`twinmantle`), its left half bleached linen and its right half black. Torso luma,
  one side of the feet against the other: 84 / 92 (×1.09) → 36 / 144 (×3.98).
- **The Mudlark's hoe** stood straight up out of his fist at idle: it hung plumb, built along −y. It is now held as a
  weapon (`mudhoe`, along +y, leaned 0.7 rad back off the fist). It angles across him at rest and swings with his blows,
  a clod of mud on its blade. The farmer's `hoe` is unchanged.
- **The Tower Hound** has a hunch (W7 `frame.bend`: spine 0.3, chest 0.2, head −0.45). It now stands bowed, head low
  and forward.
- **The Toadking's trim** was the Barbarian's white fur. The fur's tile, (2,1), is now the mere's green (`#7e8a5e`): mean
  luma 102 → 95, and the white rim is gone.
- **The drowned clergy's weed** was too thin to read at 56 px. The strands are wider (0.035 → 0.075), there are six of
  them, not four, and they are a brighter green (`0x5e8a38`). This applies to the `habit` of the cantors, the brothers,
  the Choir and the Abbess.
- **The cinder hound's crust** read as leopard spots. The 14 round dark shards are now long plates laid along the body
  (scale 1.3 × 0.5 × 1 → 1.0 × 0.4 × 2.2), a shade off the hide (`mixC(hide, hideLo, 0.55)`), not black.
- **Prior Gervase's face** was pale, not lit from inside. A rim of the seam's violet-white (`0xa88cff` × 1.4, `glow`) now
  sits in the cowl behind his face, so its edge is lit from behind. His luma went 111 → 116. Round 1 put the rim in front
  of the face, where it read as a ring round it; it is set back into the cowl now.

### Left open

- **The Kingstone's own clips** (kingstone pass §4). It still plays the golem's clips at twice the size. Its own set
  would take three things outside the bake:
  - its own actor in the renderer (`renderer.js` `ENEMY_ACTOR.kingstone` is `creature_golem`);
  - a measured stride for a new walk (`ACTOR_STRIDE`; the golem's 4.4 is hand-set);
  - the sim's `RING.swingLead` (0.45 s, the 2H chop's wind to its impact) retimed to any new heavy or sweep clip, or
    its hits would land off the swing.

  A slower `Walking_D_Skeletons` lumber on the golem's rig, with the 2H chop kept, is the cheapest first step.
- **Hob's hood shadow** under his chin. His hood is the `hood` gear piece (`gear.js`, shared with the party's worn
  hoods), so lightening its inside would change every member's hood.
- **Mother Coke and Old Brannagh** are close in outline. Telling them apart by outline is a remodel of one of them; their
  props and sizes still tell them apart.
- **The portraits** (art pass 4: the mage's hat cropped, the knight's helm over his face). The party's portraits in the
  windows are drawn live from the models with their gear (`world.js` `renderPortrait`), not from the baked `.face.png`,
  so the framing is the renderer's.
