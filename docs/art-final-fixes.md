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

## Places and effects

**Implemented · 2026-11-30.** The open environment, overland and effects items of the critic docs, the service plaques, and
the Heights' art pass (H6, [heights-plan.md](heights-plan.md) §5). Every shot is the game's phone frame (390 × 844) on
Luminati from `tools/capture/rig.mjs` (the before from a checkout of the last commit, served alone), at the shots' hours
(dusk in the dungeons). **Light** is the mean luma (0–255) of a room's middle (`x 60–330, y 300–500`), as the Heights
critics measured it, or of the world band (`y 150–700`) on the land. Code: `src/render/renderer.js`, `skillfx.js`, `fx.js`;
`src/render3d/convert.js`, `hybrid.js`, `dresspieces.js`; `tools/render3d/world.js` (the bundle rebuilt last). One sim
change, by the lead at this pass's request: the Magma Vault's channel two tiles wide (`src/sim/world.js` `magma_channel`).

### Dungeons

![Before (left) and after (right): the Tally-House's great frame, the Barrow Door, the Muster Hall, the Furnace Hall, the Casting Floor, the Gull Isles' beach, the Toadking's boat hall, the First Split, the Guard Hall](img/final-fixes/places-dungeons.jpg)

- **The Tally-House's great frame** (greenwood, M) stood wall-high, its top rails under the boss's bar and the minimap at
  the Abacus Floor's camera. It is 0.7 lower (`convert.js` `great_frame` top `CR_TOP_Y − 0.95`), its six rails closer and
  its beads a size down (world.js `cframe`), the warning's column climbing to the new rails (`skillfx.js` `RAIL0`,
  `RAIL_STEP`). Its top in the room's shot: y 148 → 158, clear of the minimap (to 145) and the bar (to 135).
- **The crag south of the First Turn** (heights, M) is measured, not changed. With the hero on each of the First Turn's
  south six rows (290 walkable tiles), `hybrid.js` `sees` finds **0** under half in view and 8 partly hidden, all by
  banners, none by the crag (`pass_rock` at the crag's line, probes at x 150–163, y 166–168: 100 %). Since round 2's
  three-row crag, it no longer stands over the edge the party walks.
- **The Magma Vault** (magma, M): the channel two tiles wide (the sim's change above: `dress-audit` cinderworks 16 floors,
  0 §4.4 faults, 0 lined-up runs, 0 over a cap; `pace.mjs cinderworks`, 6 seeds, median 15.6 min and 41 waves before and
  after, one seed now wiping once). The Furnace Hall was dark between the furnaces at its ends: each anvil's hot bar now
  throws a forge-warm pool (`MAGMA_3D.anvil`: 6.5, 8 units). Light: the Furnace Hall 24.8 → 27.4, the Casting Floor
  36.4 → 42.4, Furnace Nine 35.5 → 38.6.
- **The Old Barrows** (vale, M):
  - The Barrow Door's guardians are built in the moor's stone, no longer the old voxel statues (world.js `bguard`): a
    legionary twice a man on a drystone plinth, his tall shield up, his spear grounded, his cloak behind, lichen on the
    shoulders and crest.
  - The Muster Hall's racks and standards are the barrow's own, not the legion's cards (`brack`: five spears in an oak
    rack, two shields on its rail; `bstd`: a pole in a drystone base, the empire's red gone to rust with a pale ember).
  - The inner rooms dimmed between their pools: a room 12 or more tiles long gets a softer pool either side of its middle.
    Light: the Barrow Door 54.5 → 57.9, the Breach 40.7 → 41.8, the Muster Hall 38.1 → 39.2 (the rooms' middles were lit
    already; the gain is at the ends).
  - `test/render3d.test.mjs` checks that the three are built, not cards; `pathing.mjs barrows-f1`: through 72 → 72, over 0.
- **The Gull Isles' dunes** (coast, M) rose in blocks. Each dune tile that steps down gets a mound of the dune's sand with a
  second swell off its middle (`convert.js` coastDress, world.js `dune`: 140 on floor 1), its skirt over the step, kept
  inside its tile beside the walked strand. They are ground, so the no-lined-up rule leaves them out
  (`dresspieces.js` `GROUND_LAID`).
- **The Soulcracks** (M):
  - The Rim's snow (144) to the First Split (52) was a big step into the dark. The Split under the Rim is floored in its
    flags with the Rim's snow blown into their joints (`ჰ`, world.js `glass_floor_rim`), and the held sun on the snow is a
    fifth less (`GLASSRIM_FILL`). The Rim is 144 → 143, the Split 52 → 75; the Deep Crack is unchanged.
  - The Choir's statues read as dark lumps at phone size until they woke. They now have their own wool, a step paler with
    a faint violet in it, and lit frost glass for their black glass (world.js `fusedWool`, `fusedFrost`), with a wider pool
    on the floor (0.75 → 1.05).
- **The Praetory** (M):
  - The Guard House was the brightest dungeon floor (luma 100–119). Its fill is an eighth down (`FROST_FILL`): the Guard
    Hall 104 → 97, the Armoury 103 → 98, the Barracks Chapel 116 → 109, now under the Glass Keep's 93–114.
  - The hung lamp read as standing on the altar's wall from the doorway. It now has its shadow on the flags straight under
    it and a ring of its violet light round that (world.js `lampFrame`, `lampFoot`, while it hangs). In a full fight the
    guard round it covers most of both.
  - The standing tell was read by the banner, not his light. A beacon of the lamp's light now beats over the numbers'
    height from the first, quickening as he comes (`skillfx.js` `boss_standing_told`). Near-white pixels across the
    strip's frames: 11.4 ‰ → 17.1 ‰.
- **The Ember Throne** (M):
  - The vessel, a cart wide in front of the Pit's mouth, hid the hole. It is drawn 2 tiles further from the mouth
    (`renderer.js` `VESSEL_DY`) and a step smaller (`BIG.the_vessel` 1, a dungeon boss's 1.16), so the kerb's west run and
    the mouth's far corner show over it. The sim's spot, rings and bars are unchanged.
  - Lucan's verse arcs read thin under the party's numbers. Each arc is now a broad glow with a hot core, and a thread of
    the voice runs from him to the vessel under them. Near-white pixels across the strip: 9.7 ‰ → 11.1 ‰.
  - After the dark, the faithful stood still in their idle's first frame. Now they lie back down where they stood: their
    stand-up (`Lie_StandUp`, the spawn clip they rose by) played backwards at 6 fps and held lying (`renderer.js`
    `STILL_FPS`, `stillAt`). The contract's party cut every rank down before the flame went out, so the strip has none
    standing. The clip is shown on the Stage instead, 100 % to 0 % being the lie-down.
- **The Toadking's Mound** (L): its walls were planks along their whole length. Upturned hulls now lie keel up along the
  back walls' tops (`convert.js` `moundHulls`; world.js `beachboat` at the wall's height). They come every third to fifth
  tile and at most three to a wall's line (§4.6). `pathing.mjs mound-f1`: through 12 → 13, over 0.
- **Bridge planks** (water pass, L) ran east–west whichever way a bridge crossed. A bridge over a channel running
  north–south now takes the planks the other way (`ӂ`, world.js `dock_deck_ns`, the texture transposed). Every bridge on
  the Canal Locks' floors crosses an east–west channel, so none of today's floors changes.

![The Pit's mouth past the vessel, and the hung lamp's foot from the chapel's doorway: before (left) and after](img/final-fixes/places-pit-lamp.jpg)
![Lucan's verse and a Praetorian standing, before and after (+0 … the landing)](img/final-fixes/places-verse-standing.jpg)
![The faithful's stand-up on the Stage, 0 % lying to 100 % stood: the lie-down plays it backwards](img/final-fixes/places-risen-lie-down.jpg)

### The land and the towns

![Before (left) and after (right): Thornwick's square by day, the Vale's river, the Tidemark's reef beach, Ashgate's outskirts, the causeway to the Ember Throne](img/final-fixes/places-land.jpg)

- **The service plaques** (pass 19, M) hung at Emberlit's sprite heights, near Luminati's roofs, not on them. Each now
  hangs on the front of its house's roof, just under the ridge, as Luminati builds the house (`hybrid.js` `serviceTop`:
  plinth, storeys, jetty and a 41.5° pitch; `renderer.js` `drawLabels`). A plaque with no house drawn keeps its set
  height. In Thornwick the Crossed Keys' plaque moved from over Wendel's roof to its own.
- **The Vale's water and Thornwick's roofs** (pass 19, M): the river and the moat were a vivid blue with sparkle. They are
  now a slate-teal a step darker, less saturated, with a third of the glints (world.js `valeAir`). Thornwick's red tile is
  old and weathered, a dulled brown-red with lichen in it (`roof_oldtile`, the Vale's `redRoof`).
- **The Tidemark's beaches** (coast, M) met the sea in a vertical kerb. A shelf of wet sand now runs from each beach's lip
  down under the water (`convert.js` `SHELF`, world.js `beachshelf`, 329 runs), and the surf lies where it goes under.
- **Ashgate's outskirts** (reach, M): the farm, sheep and hens the critic saw are gone from the sim's town. What still read
  as anywhere-but-the-Reach was Luminati's arid scatter past the level's edge: green junipers on the ash. Their canopies
  are hidden, so they stand as dead wood like the rest of the Reach's trees (world.js `bareJunipers`).
- **The Ember Throne's palace** (throne, M) was small against the crater from the Lip: the sim's keep footprint is 13
  tiles. The crater's glass round it is never walked, so the palace now runs on past its footprint behind and to either
  side: a broken west wing, an east wing, a great hall behind climbing over the dome, and a second tower (world.js
  `tpalace`). Its south face, the gate and the causeway are where they were. `pathing.mjs heights`: see below.
- **Furnace Nine at night** (reach-fx, L) read near white at the Vault's mouth. Its figure's night self-light is capped
  (world.js `GLOW_CAP` 0.45 of the night's 1).

### Effects

![The quarrel and the arrow, before and after](img/final-fixes/places-quarrel-arrow.jpg)

- **A camera shake on the Ring's landings** (Kingstone pass §4, M). A region boss's slam, stamp, sweep, gaze or stone now
  jolts the camera where it lands, hit or not (`renderer.js` `FEEL.giant`: 2.1 px for 300 ms with a 40 ms hold, a boss's
  struck jolt scaled for its 70 % hit). On a motion trace of the Kingstone's first 40 s on the manual clock
  (`?ring=on`, the party at 18), 9 of 12 landings shook within 0.35 s before, all of those by a hit on someone; after, 11
  of 12 (the twelfth fell more than 14 tiles from the hero, out of the jolt's reach).
- **The crossbow's quarrel** (pass 16, L) was a 3-pixel dot. It is now a short stubby shaft along its flight, a broad
  steel head glinting, its vanes pale (`renderer.js` `arrowSprite(q, true)`). At play size it still reads mostly by its
  trail.
- **An arrow's landing** (pass 17, L) was a quarrel's white ring. It is now a thud of the floor's dust: a small flash, a
  low ring and dust kicked up (`fx.js` `burst` `thud`).
- **The party portraits** (pass 4 #5): the mage's hat was cropped at the top of her portrait. A hat the head carries is now
  framed in, up to most of a head's height over it (world.js `renderPortrait`). Portraits without a hat are unchanged.

![The party portraits drawn live, before and after](img/final-fixes/places-portraits.jpg)

### The Heights (H6)

![The Heights' land outside Frosthold and Frosthold's square at dawn, day, dusk and night, before and after](img/final-fixes/places-heights-hours.jpg)

A round over the Heights' land, the Throne's causeway, Frosthold and the five Heights sites (the Pilgrims' Stair's First
Turn, the Soulcracks' First Split, the Praetory's Guard Hall and the Glass Keep's Frozen Court, the Hospice Charnel's Iced
Shelves, the Ember Throne's Court of Plates) at dawn, day, dusk and night: 40 shots.

![The Heights after the pass, each place at dawn, day, dusk and night](img/final-fixes/places-heights-h6.jpg)

- **What broke the Heights' look: the land's dusk and night.** The snow went a saturated violet at dusk and a saturated
  blue at night: saturation 0.73 and 0.82, against the day's 0.43, where the moon on snow is grey-blue. Luminati's winter
  sky loads its keyframes with the level. Each keyframe's light (the sky's fill and the ground's, the sun or moon, the
  sky's bands) is now taken toward grey by its share of night, and the dusk's by 0.85 (world.js `heightsSky`). The grade's
  saturation also falls to 0.58 of the day's by night (`gradeByHour`, `HEIGHTS_NIGHT_SAT`). Outside Frosthold's gate:
  dusk 0.73 → 0.68 and night 0.82 → 0.68, with luma 49 → 52 and 52 → 55. In Frosthold's square, dusk 0.59 → 0.55 and
  night 0.49 → 0.40. Dawn and day are as they were (0.41 → 0.42, 0.43 → 0.47).
- Frosthold's plaques now hang on its roofs (above). The Soulcracks' Split and the Guard House are as above.
- The dungeon floors keep their own held light at every hour, and nothing else broke the look. The Stair's snow, the
  Charnel's ice, the Glass Keep's lamplit palace and the Throne's runeplate read as the critics left them.

### The rules, after

- **`visibility.mjs`** over the touched maps (vale-town, vale, tidemark, heights, heights-town, barrows-f1, barrows-f2,
  isles-f1, mound-f1, mound-f2, tally-f2, cracks-f1, cracks-f2, praetory-f1, throne-f3, locks-f1): 0 under half on every
  map but the Vale's land. Its 2 (the way to the Fens behind Luminati's outer trees, 0 %, and the arrival beside it, 33 %)
  are the same on the last commit's checkout: not this pass's.
- **`pathing.mjs`**, before → after, over 0 everywhere:

  | Map | Through | Over |
  |---|---|---|
  | barrows-f1 | 72 → 72 | 0 |
  | mound-f1 | 12 → 13 | 0 |
  | tally-f2 | 137 → 137 | 0 |
  | throne-f3 | 40 → 40 | 0 |
  | heights | 298 → 298 | 0 |
  | tidemark | 647 → 647 | 0 |

- **§4.6** (`test/dresslines.test.mjs`): the Mound's hulls are three to a wall's line at most, and the dunes are ground, so
  0 lined-up runs.
- **Tests:** `test/render3d.test.mjs` checks the barrow's built pieces and a new case for the beach shelf, the surf off it,
  the dunes, the Mound's hulls, Thornwick's weathered tile and every service's house named (its plaque's anchor).

### Left open

- **The Lamp Fort's height over the sea** (coast, M). Its walk stands a step over the coast's one sea level. A drop under
  the parapet needs a second, lower sea in the frame, or the walk raised in Luminati's ground. The overlay (names, bars,
  taps) stands on the sim's height, so a raised walk would put every figure's bar off its head. Neither was tried.
- **Bolts lighting only the floor** (pass 17, L). Real light from each bolt needs more than the lighting shader's point-light
  slots, and wants a phone to test on.
- **Generated floors' set pieces** (L). The Undervaults' and the generated floors take a kit's stone but not its set
  pieces. That is a dressing pass per kit for floors without a plan, too large for this pass.
- **The knight's helm hiding his face** in his portrait (pass 4). It is the model's own visor, not the framing.
- **The vessel and the Pit's mouth.** The mouth's far half and its kerb now read past the vessel, but its middle is still
  behind it from the south-east. A brighter glow out of the Pit would fight the vessel's own fire.
- **The hung lamp's foot** reads from the doorway before the fight. Once the guard closes round the lamp, they cover it.

## After the critic: the nights graded

![Before and after: the Fens', the Tidemark's and the Greenwood's land and towns at dusk and night, the Fens by day, and the three darkest rooms](img/final-critic/nights-after.jpg)

The final critic ([art-critic-pass-final.md](art-critic-pass-final.md), "Light and colour across hours", items 2 and 6 of
"What I'd do next") found the Fens, the Tidemark and the Greenwood on Luminati's raw dusk and night, and the darkest rooms
as played under where a figure's ring and bar read. Measured with `tools/capture/rig.mjs` at 390 × 844, both sides from
the same tree with H1's fix (`hybrid.js regionOfWorld`) in place, the Vale captured as a control (unchanged to ±0.2).

**The land** (`tools/render3d/world.js` `LAND_NIGHTS`, `landKF`, `gradeByHour`; bundle rebuilt). For the three regions'
land and towns only (environment `border: 'forest'`, never a dungeon):
- **Most of the navy was the grade, not the sky.** Luminati's game grade adds (−0.04, 0.05, 0.15) to every near-black
  *after* its saturation; at night nearly the whole land is near black. Outside the day it now fades to each region's own
  shadow tint (the Fens green-grey, the Tidemark sea-grey, the Greenwood moss).
- **The keyframes:** the dusk ones (16.8–20.5, as `heightsSky`) have their sky fill, ground bounce, sun and far sky mixed
  off violet toward the region's air (the Tidemark's harder, `dk`: its sea took the sky's rose); the night ones have their
  fill, moon and sky toward the region's grey. Day keyframes are untouched.
- **The grade by night:** saturation to a share of the day's (land 0.74 / 0.66 / 0.82, towns 0.66 / 0.66 / 0.62 for the
  Fens / Tidemark / Greenwood), exposure lifted (land ×1.25 / 1.2 / 1.45, towns ×1.2 / 1.2 / 1.15: the Greenwood's land
  had 13–15 % of the frame under luma 12).
- **The Fens by day** was real as played: 119 at Saltmere's gate against the Vale's 75, on Luminati's raw day, where the
  Fens critic had set it a tenth darker. Its grade by day (full 8–15.5, gone by 6.5 and 17.5) is now exposure 0.5 on the
  land and 0.64 in Saltmere, saturation 0.75 of the day's: 71 at the gate (the Vale 75), 71 in the square (Thornwick 75).

Luma / saturation, the middle half of the frame (x and y 25–75 %), and the critic's world band (y 150–700) with its mean rgb:

| Shot | Half, before | Half, after | Band, before | Band, after |
|---|---|---|---|---|
| Fens gate, day | 117.8 / 0.50 | 70.9 / 0.44 | 119.4 / 0.50 (97,132,110) | 71.2 / 0.44 (54,78,82) |
| Fens gate, dusk | 44.8 / 0.55 | 43.6 / 0.49 | 44.8 / 0.56 (57,36,58) | 44.1 / 0.52 (57,40,30) |
| Fens gate, night | 27.3 / 0.89 | 33.1 / 0.62 | 25.1 / 0.92 (7,26,68) | 31.2 / 0.62 (21,36,33) |
| Fens, Drowned Abbey door, night | 25.7 / 0.91 | 31.6 / 0.62 | 23.9 / 0.93 (5,27,58) | 29.5 / 0.65 (17,37,27) |
| Saltmere, day | 104.5 / 0.43 | 75.2 / 0.30 | 97.7 / 0.45 | 70.8 / 0.37 |
| Saltmere, dusk | 44.3 / 0.60 | 43.5 / 0.57 | 42.4 / 0.60 (59,33,49) | 41.5 / 0.54 (62,35,25) |
| Saltmere, night | 37.9 / 0.62 | 46.8 / 0.48 | 38.5 / 0.68 (40,34,57) | 46.8 / 0.46 (60,43,32) |
| Tidemark gate, day | 136.6 / 0.41 | 136.7 / 0.41 | 131.9 / 0.43 | 132.0 / 0.43 |
| Tidemark gate, dusk | 49.7 / 0.57 | 47.0 / 0.37 | 51.1 / 0.59 (69,38,73) | 47.9 / 0.37 (58,43,47) |
| Tidemark gate, night | 34.0 / 0.85 | 41.0 / 0.58 | 29.6 / 0.90 (10,28,88) | 35.5 / 0.61 (28,36,54) |
| Tidemark, Lamp Fort door, dusk | 61.6 / 0.51 | 59.4 / 0.39 | 59.7 / 0.55 (85,45,71) | 57.4 / 0.39 (71,52,50) |
| Tidemark, Lamp Fort door, night | 33.2 / 0.87 | 41.1 / 0.58 | 29.7 / 0.91 (9,30,85) | 36.3 / 0.60 (27,38,53) |
| Tollhaven, dusk | 45.8 / 0.61 | 45.3 / 0.46 | 47.8 / 0.59 (64,38,54) | 47.5 / 0.51 (64,42,32) |
| Tollhaven, night | 48.1 / 0.55 | 58.3 / 0.40 | 51.6 / 0.58 (58,46,64) | 62.6 / 0.44 (79,57,48) |
| Greenwood gate, day | 102.6 / 0.43 | 102.3 / 0.42 | 100.0 / 0.47 | 99.9 / 0.47 |
| Greenwood gate, dusk | 38.5 / 0.60 | 36.2 / 0.58 | 37.7 / 0.63 (46,32,46) | 35.1 / 0.58 (49,32,18) |
| Greenwood gate, night | 24.0 / 0.88 | 29.5 / 0.56 | 21.1 / 0.91 (6,23,51) | 25.2 / 0.58 (19,30,17) |
| Greenwood, Tally-House door, night | 26.5 / 0.84 | 35.0 / 0.59 | 25.5 / 0.85 (13,26,55) | 33.0 / 0.60 (33,35,22) |
| Rookstead, dusk | 45.6 / 0.59 | 42.9 / 0.62 | 47.2 / 0.59 (65,38,50) | 44.6 / 0.62 (67,38,22) |
| Rookstead, night | 52.0 / 0.45 | 59.3 / 0.57 | 54.2 / 0.53 (64,48,58) | 61.1 / 0.56 (80,57,36) |

Each region's spawn on the land matches its gate to ±1.5, and the Tidemark's and the Greenwood's days (land, doors and
towns) are within ±0.5 of before.

**The darkest rooms** (`src/render3d/convert.js` `SITE_LIFT`). Underground the fill is the converter's (`ambientOf`, per
kit), not world.js's, so the lift is there: per site, beside the Undervaults' `UNDER_DIM`, each channel of the fill lifted
(the blue least) and the lamps a little with it, so their pools still lead. Toadking's Mound ×1.8 / 1.72 / 1.22, lamps ×1.35;
the Mere Tower ×1.5 / 1.4 / 1.0; the First Barn ×1.5 / 1.45 / 1.3, lamps ×1.3. At dusk, middle half:

| Room | Before | After |
|---|---|---|
| First Barn f0, room | 26.1 / 0.71 | 32.1 / 0.59 |
| First Barn f0, medium room | 21.2 / 0.78 | 25.3 / 0.71 |
| First Barn f0, entrance | 29.2 / 0.67 | 35.6 / 0.64 |
| Toadking's Mound f0, room | 21.3 / 0.78 | 28.4 / 0.66 |
| Toadking's Mound f0, entrance | 23.7 / 0.64 | 32.2 / 0.54 |
| Toadking's Mound f1, room | 19.6 / 0.80 | 25.3 / 0.70 |
| Toadking's Mound f1, medium room | 21.1 / 0.74 | 30.9 / 0.59 |
| Mere Tower f0, room | 27.3 / 0.83 | 32.5 / 0.73 |
| Mere Tower f0, spawn | 24.1 / 0.91 | 29.2 / 0.83 |
| Undervaults f0, room | 27.9 / 0.54 | 27.9 / 0.54 (unchanged) |
| Undervaults f0, medium room | 27.5 / 0.63 | 27.4 / 0.63 (unchanged) |

**Checks:** `visibility.mjs` fens-town, tidemark-town, greenwood-town, fens, tidemark, greenwood, mound-f1, mound-f2 and
firstbarn-f1: 96 subjects, 0 under half. `npm run check` passes.

**Left open:**
- **The Undervaults' first floor** was not changed. With H1's fix it measures 27–28 in the middle half (the critic's 23 was
  under the Vale's grade), already over 25. It still has no set pieces.
- **Dusks are warm now, not grey.** Off magenta, the Fens' and the Greenwood's dusks read amber-brown, (57,40,30) and
  (49,32,18), from Luminati's own golden sun; the towns' dusks go red-orange under their lamps. The Tidemark's is the
  greyest, at 0.37.
- **Dark voids underground.** What's left dark in those rooms is mostly the void past the walls, which the same grade
  turns navy. It is the region's grade for every dungeon, so it was left alone.
- **Room-to-room variance.** The rig's `room` shot isn't always the same room between runs: the critic's First Barn
  frame (21.8 in the middle half) was another room than this pass's (26.1 before). The medium room stands in for it here.
- The Mere Tower isn't in `visibility.mjs`'s map list.
- The other "two families" split by day (the Tidemark at 132 and the Greenwood at 100, against the Vale's 75) is untouched.
  Only the Fens' day was asked for.
- Raw captures: `tools/capture/out/nights-before`, `nights-after` (gitignored).

## After the critic: the days

![Before and after by day: the Vale's and the Fens' gates as controls, then the Tidemark's gate, mid-land and Tollhaven, the Greenwood's gate, mid-land and Rookstead](img/final-critic/days-after.jpg)

The last item left open above: by day the Tidemark (137 at Tollhaven's gate) and the Greenwood (101 at Rookstead's) ran a
full step over the Vale (80) and the Fens (71). Neither region's critic set a day brightness
([art-critic-pass-tidemark.md](art-critic-pass-tidemark.md), [-coast](art-critic-pass-tidemark-coast.md),
[-step7](art-critic-pass-tidemark-step7.md), [art-critic-pass-greenwood.md](art-critic-pass-greenwood.md) tuned figures,
kits, the sea and the fights, never the land's exposure), so both were Luminati's raw day. The final critic called the
Greenwood's day palette the best in the game, so its colour is kept.

**The change** (`tools/render3d/world.js` `LAND_NIGHTS`, the Fens' pattern; bundle rebuilt): a `day` grade for each,
full from 8 to 15.5 and gone by 6.5 and 17.5 (`dayShare`), on the land and the towns only:
- **The Tidemark:** exposure 0.56 on the land, 0.68 in Tollhaven, saturation kept (1). It sits a few steps over the Vale
  (gate 87, mid-land 94), for its sea-light and pale sand, and is no longer glaring.
- **The Greenwood:** exposure 0.7 on the land, 0.66 in Rookstead, saturation kept (1).

Dawn's and dusk's middles are outside the day grade, so they don't move. Measured with `tools/capture/rig.mjs` at
390 × 844, both sides from one worktree of `44cdf61`, before and after in the same shot order. Luma / saturation for the
middle half of the frame (x and y 25–75 %) and for the critic's world band (y 150–700). Mid-land is the walkable tile
nearest each overland's middle. Tidemark and Greenwood day values after the change are in bold:

| Shot | Half, before | Half, after | Band, before | Band, after |
|---|---|---|---|---|
| Tidemark gate, dawn | 76.2 / 0.42 | 76.2 / 0.42 | 76.2 / 0.43 | 76.2 / 0.43 |
| Tidemark gate, day | 137.3 / 0.40 | **87.1 / 0.40** | 132.8 / 0.42 | 84.5 / 0.43 |
| Tidemark gate, dusk | 47.7 / 0.35 | 47.7 / 0.35 | 48.7 / 0.35 | 48.7 / 0.35 |
| Tidemark mid-land, dawn | 65.0 / 0.45 | 65.4 / 0.45 | 67.5 / 0.46 | 67.9 / 0.45 |
| Tidemark mid-land, day | 151.2 / 0.50 | **94.1 / 0.40** | 152.3 / 0.48 | 94.8 / 0.39 |
| Tidemark mid-land, dusk | 61.5 / 0.61 | 61.6 / 0.60 | 62.5 / 0.60 | 62.6 / 0.59 |
| Tidemark Lamp Fort door, dawn | 73.6 / 0.41 | 73.6 / 0.41 | 74.4 / 0.42 | 74.4 / 0.42 |
| Tidemark Lamp Fort door, day | 143.1 / 0.47 | **87.2 / 0.46** | 138.4 / 0.45 | 85.0 / 0.45 |
| Tidemark Lamp Fort door, dusk | 58.9 / 0.40 | 58.9 / 0.40 | 57.4 / 0.39 | 57.4 / 0.39 |
| Tollhaven, dawn | 57.5 / 0.48 | 57.7 / 0.48 | 62.5 / 0.51 | 62.5 / 0.50 |
| Tollhaven, day | 104.8 / 0.34 | **77.7 / 0.32** | 104.8 / 0.41 | 77.7 / 0.39 |
| Tollhaven, dusk | 44.8 / 0.46 | 44.8 / 0.46 | 47.0 / 0.51 | 47.0 / 0.51 |
| Greenwood gate, dawn | 49.1 / 0.50 | 49.1 / 0.50 | 50.6 / 0.52 | 50.7 / 0.51 |
| Greenwood gate, day | 100.6 / 0.45 | **76.1 / 0.43** | 98.4 / 0.49 | 74.7 / 0.47 |
| Greenwood gate, dusk | 35.3 / 0.62 | 35.4 / 0.62 | 34.3 / 0.61 | 34.4 / 0.61 |
| Greenwood mid-land, dawn | 49.5 / 0.45 | 50.5 / 0.43 | 52.3 / 0.48 | 53.1 / 0.46 |
| Greenwood mid-land, day | 90.9 / 0.38 | **72.6 / 0.37** | 94.5 / 0.40 | 74.4 / 0.38 |
| Greenwood mid-land, dusk | 28.9 / 0.43 | 29.1 / 0.42 | 34.1 / 0.51 | 34.2 / 0.51 |
| Greenwood Tally-House door, dawn | 46.8 / 0.42 | 46.5 / 0.42 | 50.7 / 0.46 | 50.5 / 0.46 |
| Greenwood Tally-House door, day | 97.6 / 0.45 | **74.3 / 0.45** | 94.9 / 0.43 | 72.5 / 0.43 |
| Greenwood Tally-House door, dusk | 35.6 / 0.58 | 35.4 / 0.59 | 34.6 / 0.56 | 34.4 / 0.57 |
| Rookstead, dawn | 58.5 / 0.55 | 58.6 / 0.55 | 61.6 / 0.55 | 61.6 / 0.55 |
| Rookstead, day | 110.1 / 0.43 | **80.6 / 0.41** | 104.1 / 0.44 | 76.8 / 0.42 |
| Rookstead, dusk | 43.1 / 0.63 | 43.2 / 0.63 | 45.1 / 0.63 | 45.1 / 0.63 |

**The controls** (the Vale and the Fens: gate, mid-land, a dungeon door and the town at dawn, day and dusk, 24 shots) by day:

| Shot | Half, before | Half, after | Band, before | Band, after |
|---|---|---|---|---|
| Vale gate, day | 80.0 / 0.44 | 80.2 / 0.43 | 74.9 / 0.44 | 75.0 / 0.44 |
| Vale mid-land, day | 83.6 / 0.43 | 83.6 / 0.43 | 80.7 / 0.43 | 80.7 / 0.43 |
| Vale Barrows door, day | 71.8 / 0.50 | 72.0 / 0.50 | 68.9 / 0.50 | 69.0 / 0.50 |
| Thornwick, day | 78.7 / 0.28 | 78.6 / 0.28 | 75.7 / 0.34 | 75.7 / 0.34 |
| Fens gate, day | 70.8 / 0.45 | 70.8 / 0.45 | 71.0 / 0.44 | 71.2 / 0.44 |
| Fens mid-land, day | 67.1 / 0.47 | 67.4 / 0.47 | 71.6 / 0.44 | 71.8 / 0.44 |
| Fens Drowned Abbey door, day | 69.5 / 0.47 | 70.5 / 0.46 | 68.9 / 0.48 | 69.5 / 0.47 |
| Saltmere, day | 75.1 / 0.30 | 74.9 / 0.30 | 70.6 / 0.37 | 70.6 / 0.37 |

Of the 24 control shots, 22 are within ±0.5 in both measures. The Fens' Drowned Abbey door moved +1.0 / +0.6 (half /
band) by day and +0.6 / +0.4 at dawn. The same bundle shot twice moves the Fens' controls by up to 1.1 (the mid-land by
day), so this is the rig's noise. The change can't reach the Fens: it is keyed to the region.

**The hours between** (middle half's luma, before → after; one number where it didn't move). Dawn is the dawn part's
middle, 6.25 on Luminati's clock; day is 12.25 and dusk 18.3. The rest are held as fractions of the day (`tod` 0.15 …
0.52):

| Place | dawn 6.25 | 6.5 | 7.0 | 7.3 | 9.4 | day 12.25 | 15.1 | 16.6 | 17.2 | dusk 18.3 |
|---|---|---|---|---|---|---|---|---|---|---|
| Tidemark gate | 76 | 83 | 97 → 85 | 103 → 82 | 130 → 82 | 137 → 87 | 121 → 77 | 102 → 85 | 76 → 72 | 48 |
| Tollhaven | 58 | 60 → 62 | 68 → 63 | 71 → 63 | 99 → 76 | 105 → 78 | 86 → 69 | 71 → 67 | 54 → 53 | 45 |
| Greenwood gate | 49 | 55 → 54 | 64 → 58 | 69 → 59 | 94 → 70 | 101 → 76 | 89 → 67 | 71 → 63 | 52 → 50 | 35 |
| Rookstead | 58 → 59 | 60 → 61 | 70 → 64 | 74 → 64 | 106 → 78 | 110 → 81 | 90 → 67 | 78 → 69 | 59 → 56 | 43 |
| Vale gate (control) | 58 | 60 → 59 | 65 → 64 | 66 → 65 | 85 → 83 | 80 | 85 → 83 | 81 → 80 | 65 | 53 |
| Thornwick (control) | 52 | 53 → 51 | 55 → 54 | 57 → 56 | 80 → 78 | 79 | 78 → 76 | 74 → 71 | 58 | 67 |

Before the change, both regions climbed from dawn to a day 1.4–1.8 times as bright and fell back to dusk. Now the
Tidemark is a plateau (76–87 from dawn to 16.6) and the Greenwood rises from dawn to day as the Vale does. The controls
held as fractions of the day read 1–3 lower in the after run, the Vale's as much as the others'. Held hours ease in on
the page's clock, so read these as a shape (±3), not to the tenth.

**Checks:** `visibility.mjs tidemark greenwood tidemark-town greenwood-town`: 48 subjects, 0 under half. `npm run check`
passes.

**Left open:**
- **The Tidemark's sand reads tan, not pale,** at 0.56. The haze over its land (the far fog's veil, untouched) shows more
  on the darker frame, mostly at the frame's top. A lighter sand would be a ground tone (`convert.js`'s or the
  coast's), not the grade.
- **A small late-afternoon lift** as the day grade lets go (16.6: the Tidemark's gate 77 → 85, the Greenwood's 67 → 63
  falling as it should). The Fens' does the same (66 → 77 at the gate). A longer fade (to 18) would flatten it, but
  would reach into dusk's ramp.
- **The Heights** (134 at the gate by day) is the last of the bright family. It has its own season keyframes and
  wasn't asked for.
- Raw captures: `tools/capture/out/days-before`, `days-after` (gitignored; the rig's shot lists beside the after's,
  `all.json` and `extra.json`: gate, mid-land, a door and the town per region at dawn, day and dusk, and seven hours between).

## After the critic: light carried over (2026-12-02)

**The fault** (the critic's re-score): a level's light depended on the level before it. `skyFor` in
`tools/render3d/world.js` returned early for a dungeon (`env.interior`) and for a land with a climate or a season (the
Heights' snow) before it set Luminati's keyframes, so whatever the level before had left stood. After the Greenwood's land
the next dungeon of another land was darker (measured by the critic: the Shuttered Inn 82 → 65, the Old Barrows 42 → 36,
the Ember Throne 32.5 → 25.6), and the Heights' dusk differed by where you came from (46 / 50 / 58). Luminati makes a
season's keyframes from the base it finds the first time it needs one, and gives a level without a season that base back:
the base was whatever the first land before a season had set (the Vale's dusky sky, a land's own nights). Reachable in
play: a raid sets out from any town or Solmere's Muster Yard straight into a dungeon.

**The fix** (`world.js`, step C5's bundle): a level's light is a function of the level alone.
- Underground (`env.interior`, no climate or season): Luminati's own keyframes, set on every load (the look a dungeon
  opened on a fresh page has always had, the one the dungeon passes were scored on); the ambient stays ours.
- Every swap from a level of our own sky starts from Luminati's plain keyframes (`load()`, before `swapLevel`), so the
  base a season is made from is always the same; a swap from one season's level to another keeps the season's (Luminati
  leaves it, and `heightsSky` has cooled it once).
- The lands' "air" (water colours, the outer ground's ash and leaf litter, the dust) needed nothing: Luminati builds a
  world afresh with each level.

**Measured** (`tools/capture/rig.mjs`, one page, the shots in order; the mean luminance of the frame's middle band, 12–75 %
of its height, 390 × 844; the after only, the critic's numbers the before):

| Place (dusk) | after its own land | after the Greenwood's | difference |
|---|---|---|---|
| the Shuttered Inn (from the Reach) | 60.6 | 61.4 | 1.3 % |
| the Old Barrows (from the Vale) | 32.5 | 32.6 | 0.3 % |
| the Ember Throne, floor 1 (from the Heights) | 26.0 | 26.7 | 2.7 % (a second run: 26.2 from the Heights, 26.1 from the Vale, 26.5 from the Reach) |
| the Heights' land, dusk (settled 160 frames) | 51.7 from the Reach | 51.7 | the Vale 51.7, the Fens 52.8 |

(The Throne's spread between runs is its braziers' flicker and the figures; the critic's 82/42/32.5 are on its own crop.)
A dungeon → the Heights' land shot black in the rig when its level came back from the shelf in under two seconds: the
renderer's fade-in on the page's clock, not the level (a longer settle draws it).

## Solmere's dawn (2026-12-02, step C5)

The C2 sheet's dawn (`docs/img/towns/solmere-built.jpg`) read pink-magenta on the city's pale flags. Against every town's
dawn at its arrival (`rig.mjs`, the same band; "magenta" the frame's mean (R + B) / 2 − G):

| Dawn | luminance | R − G | B − G | magenta |
|---|---|---|---|---|
| Thornwick | 54.9 | 7.8 | 10.2 | 9.0 |
| Ashgate | 63.1 | 22.5 | 4.4 | 13.5 |
| Rookstead | 62.9 | 41.0 | −11.4 | 14.8 |
| Saltmere | 59.5 | 40.8 | −6.4 | 17.2 |
| Frosthold | 66.4 | 18.7 | 16.2 | 17.5 |
| Tollhaven | 65.2 | 41.9 | −1.3 | 20.3 |
| **Solmere, before** | 71.8 | 39.5 | 10.8 | **25.1** |
| **Solmere, after** | 70.3 | 30.5 | −1.2 | **14.7** |

Out of line by its blue: the only town whose dawn was both red and blue. Its land's light (`world.js LAND_NIGHTS.solmere`)
gains a `dawn` (a dusty grey sky, a warm gold sun, the far air the dust's), mixed into Luminati's pre-dawn, pink dawn and
sunrise keyframes (the pink dawn whole) as its dusk already was: a warm, dusty dawn in the lands' range. No other land has
one, so no other dawn moved (the table's other rows are the same before and after). Day and dusk unchanged (109.1, 62.5).
