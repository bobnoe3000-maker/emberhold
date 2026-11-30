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
