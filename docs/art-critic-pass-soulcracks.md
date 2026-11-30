# Art critic pass: the Soulcracks (the Heights, H3)

The Heights' second band, the Soulcracks (65–68), built to [heights-plan.md](./heights-plan.md) §4b and the world doc
§3.4. The art work covered:

- the glass-touched, the Heights' one new silhouette, and its boss, Prior Gervase, the Glass Prior;
- the `glasscrack` look on the `chasm` theme, with no reference from the owner (the plan's note: a reference later
  changes the dressing, not the plan), and the Rim, floor 1's way in, in the Stair's `pass` look;
- the five pieces: the glass shelves, the glass spires, the glassed pilgrims, the light seams and the lantern racks;
- the Glass Prior's choir: the glass cracking on the two he wakes, and the stepping out;
- the door at the Soulcracks' edge on the Heights' overland, and the splits themselves;
- the critic rounds on the Stage and in the real rooms.

The model is the Stair's art, H2 ([art-critic-pass-heights.md](./art-critic-pass-heights.md)), measured the same way.

**Status: Implemented** (2026-11-30).

## How it was measured

- **The atlases**, each new actor's idle cell at 3× on a dark ground, facing S, SE and N: the first bake (a scratch tree,
  `BAKE_OUT`) above the shipped one.
- **The Stage on Luminati** (`node tools/capture/stage.mjs --show cast --cast enemy_glasstouched,boss_glass_prior,
  enemy_revenant,npc_prior_anselm,enemy_zealot,hero_knight --clips idle,walk,attack,heavy,spawn --site soulcracks --floor
  1 --room the_glass_garden`): the two new figures on their own basalt beside the frost revenant (the ice the glass must
  not read as), Prior Anselm (whose house the Prior was of), a zealot and the knight for a man's size.
- **In play** (`node tools/capture/rig.mjs <shots.json>`), every space of both floors as its fight opens
  (`?scene=dungeon&region=heights&site=soulcracks`, `at: "part:<id>"`), and the door on the Heights' overland at day and
  dusk.
- **Light**, as numbers: the mean luma (0–255) and saturation of each room's middle in the in-play shots (`x 60–330, y
  300–500` of a 390 × 844 frame), against three shipped floors: the Old Barrows' floor 2, the Root Granary's floor 2 and
  the Stair's Bell Ledge.
- **The choir** (`node tools/capture/bosses.mjs --only glass_prior --crop 390x700 --dpr 2`, new case `glass_prior`): the
  Choir on the manual clock from the first wake's telling, through the stepping out 1.5 s on (+0, 0.6, 1.2, 1.45, 1.65,
  2.0, 2.8 s).
- **The audits:** `visibility.mjs heights cracks-f1 cracks-f2` and `pathing.mjs heights cracks-f1 cracks-f2` (the two
  floors new to both lists), and `dress-audit.mjs --lines soulcracks` for §4.6.

Scores are out of 10, as in H2: **silhouette** (does it read as itself at play size, in shape alone), **palette** (does it
sit on its ground and stand out from its neighbours), **story** (does it say who they are).

## The figures

![Each new actor's atlas: the first bake (top two) and as shipped (bottom two)](img/soulcracks-critic/atlas.png)
![The cast in the Glass Garden, idle, walking, in a blow, in a heavy blow and standing up](img/soulcracks-critic/cast.jpg)

| Figure | Round 1 (S / P / St) | Shipped | What read weakly, and the fix |
|---|---|---|---|
| Glass-touched | 6 / 4 / 6 | 7 / 7 / 8 | The human rig (KayKit's Mage) in an undyed habit and a pilgrim's hood, his staff in his right hand, the crater's glass grown up his **left** side only: shoulder, upper arm, hip and the hood's crown, prisms standing out of it, a few through his back. Round 1's habit was a dark brown that vanished on basalt, and the glass was thin splinters that read as sparks round him. Now the habit is oatmeal wool (#9a8a72), the glass a third thicker with plates grown over the cloth under the prisms, and black glass among the clear. The right side, his face and the staff hand stay a person's: he reads as a pilgrim with glass on him, not an ice golem (the revenant beside him is blue and white; he is wool and violet). The staff's head has gone to a club of glass. |
| Prior Gervase, the Glass Prior | 7 / 4 / 5 | 8 / 7 / 8 | Round 1 had a crown of glass on his cowl and a mantle of tall prisms behind his head: a burst of white at play size, the man lost in it. The story agent's look then arrived: the cowl still the house's wool, the glass from the hem to the breast and down both arms, his face pale as glass, his staff glass up to the crook. Now: the house's dark undyed wool (Prior Anselm's, cooled), glass up from the hem and over his breast in plates, both arms grown over (upper and fore), a low mantle of prisms off his shoulder blades, his face glass-pale (#d8d0f0) under a white beard, the crook still ash with the Stair's bell. The glass's clear went from near-white lit at 0.9 to a lilac at 0.5 so its facets shade: at 0.9 they were flat white flakes. Drawn 1.5× in his hall, as bosses are. |

- **The glass on both figures** (`props.js` `glassOf`): five-sided prisms tapering to a point, merged into one mesh a glass
  (clear violet-white lit from inside, its light written to the glow plane; black, the basalt's own; a milky frost), so
  each figure carries three draws of glass, not one a prism.
- **Their light** (`fx.js`): the glass-touched's staff and the Prior's crook in the glass's violet-white. A new `shards`
  impact: every blow throws splinters of glass off the struck that tumble, fall and lie a moment. The glass-touched's heavy
  blow shakes the floor (`quake`), as a golem-weight blow does.
- **Standing up**: the glass-touched's `spawn` is KayKit's `Sit_Floor_StandUp`, played as the Ashbound play their rising
  (`renderer.js` `RISE_LOOK`): they come into a fight standing up out of the glass they sat in, a woken choir statue
  included.

## The glasscrack look

![The Soulcracks in play: the Rim, the First Split, the Pilgrims' Rest, the Lantern Camp, the Narrows; the Crack Floor, the Glass Garden, the Pilgrims' Shelf, the Light Seam, the Choir; the door by day and dusk](img/soulcracks-critic/play.jpg)

Built from the `chasm` theme's stone, as the plan asks (`convert.js` `KIT_LOOK.glasscrack`, `glassrim`; `world.js`
`buildGlass` and the textures):
- **The stone:** columnar basalt (`glass_basalt`: eight-texel columns, each its own shade, cracked across now and then, a
  vein of pale glass up a joint), its top crusted with glass (`glass_cap`); the floor the basalt in split flags
  (`glass_floor`), with a sheet of black glass grown over a seventh of them (`glass_sheet`).
- **The walls' faces** (`glassDress`, on the back walls' south and east faces, on an uneven beat for §4.6): a seam of the
  Ember's light up the face (a jagged vein, unlit by anything but itself), a ledge of glass grown out of it, or a cluster
  of glass on its top. The ruin's piers carry a cluster of glass, not the candles.
- **The floors:** a split or two across each fighting room from the back wall's foot, its glass lit, its light spilled
  round it.
- **The rock round the cracks** (`glassGround`): behind each crack, north and west, the rock rises a step a tile for five
  tiles; in front of it, the camera's side, nothing stands (the pass's rule). On the Split its top is under the Heights'
  old snow (`ტ`); in the Deep Crack, the glass's crust.
- **The light:** the Split (floor 1) is open to the sky in the pass's light going (held at 16.6), the cloud below its
  edges, as the Stair's ledges are; the Deep Crack (floor 2) is underground, lit by its seams, its lamps and a pool at
  each fighting room's middle.
- **The Rim** (`rimGround`, the `pass` kit's room): the Stair's own ledge, its rock behind and its drop into the cloud in
  front, worked out on the Rim's tiles only (the tiles nearer the Rim than any crack), with the pass's cliffs, cloud banks,
  far peaks and falling snow (`passDress`), its prayer posts and cairns (`PASS_3D`). Walking from it east into the First
  Split, the snow gives onto the basalt.

**Round 1 → round 2, the light** (mean luma / saturation of each room's middle):

| Room | Round 1 | Shipped |
|---|---|---|
| The First Split | 35 / 0.80 | 52 / 0.58 |
| The Lantern Camp | 45 / 0.76 | 56 / 0.62 |
| The Narrows | 50 / 0.63 | 64 / 0.50 |
| The Pilgrims' Rest | 54 / 0.76 | 60 / 0.69 |
| The Crack Floor | 28 / 0.80 | 40 / 0.57 |
| The Glass Garden | 28 / 0.87 | 41 / 0.61 |
| The Light Seam | 31 / 0.85 | 47 / 0.56 |
| The Pilgrims' Shelf | 33 / 0.84 | 42 / 0.67 |
| The Choir | 21 / 0.93 | 37 / 0.60 |
| (the Old Barrows' floor 2) | | 43 / 0.49 |
| (the Root Granary's floor 2) | | 66 / 0.39 |

Round 1 went navy: the flags in a violet-grey under the dungeon's light, every light the glass's lavender, a violet fill.
Neither a neutral fill nor white lights moved it (the Glass Garden 29 → 31, saturation 0.83 → 0.79). The stone did: the
basalt's own warm grey in the flags and the columns, the room's pools near white, and the fill a little warm against the
seams' violet. The violet is now the glass's alone.

## The five pieces

- **`glass_shelf`** (`gshelf`): a plinth of the basalt against the back wall, three tiers of glass stepping out of it
  (clear, frost, clear), prisms standing up off their fronts, a halo on the floor.
- **`glass_spire`** (`gspire`): a spire of black glass three and a half units tall on its 2 × 2, a clear one beside it, a
  cluster round its foot and a shard part way up.
- **`fused_pilgrim`** (`fused`): a pilgrim sitting hunched, hood up, knees drawn up, the wool of his habit still showing,
  the glass grown up his left side and his back with prisms through his shoulder and past his head, sat in a sheet of
  frosted glass. Round 1 drew them at a man's sitting size, and they read as rubble behind a fight: now 1.3×. Each is its
  own group keyed by its sim tile (below).
- **`light_seam`** (`lseam`): the vein the rooms are lit by, a wide jagged seam up the wall's face and a lesser one beside
  it, the rock round them dug out darker, glass heaped at their foot, its light pooled on the floor; a light (the sim's,
  `dresscaps.js` LIGHT).
- **`lantern_rack`** (`lrack`): two posts and a bar against the wall, four lanterns hung on it **left half filled** (the
  story's canon: the full ones went up the Stair), their glass lit dimmer than the seam's, one frosted, a crate of empties
  at its foot. No light of its own.
- **The doorways' lanterns** (`glamp`): a post of the basalt, a cage of iron, the glass lit in it.

## The choir

![Prior Gervase wakes his choir (+0, 0.6, 1.2, 1.45, 1.65, 2.0, 2.8 s from the telling)](img/soulcracks-critic/choir.jpg)

- **Told** (`bossChoir` coming; the sim's `choir` tells, one a statue):
  - the banner *Prior Gervase wakes his choir* · *where the glass cracks, a pilgrim steps out to fight* (the story
    agent's);
  - on each of the two: bright cracks running up over it from its foot, branching as they climb, a ring of the glass's
    light on the floor round it gathering (`skillfx.js` `boss_choir_told`);
  - the statue shivering, faster as it comes, and all the choir's glass burning brighter while two crack
    (`world.js` `glassFrame`, from the tells).
- **Stepping out** (`bossChoir` landed):
  - a white flash where the statue stood, a ring running out over the floor, the glass bursting off in shards thrown and
    falling (`boss_choir`), and Luminati's burst of shards and dust (`emberGlassShards`, `emberGlassDust`);
  - the statue gone the frame its prop is (`hybrid.js` `glassGone`: its key gone from `world.props`), back if the sim puts
    it back (the fight walked out of or lost);
  - the glass-touched standing up out of where it sat (its `spawn`).
- **All eight up** (`left` 0): *His choir is all standing* · *no more in the rows: he stands alone*, after the wake's banner.
- **The sim's numbers** (relayed): `BOSS_TUNE` [1.1, 2.6], fights 165–178 s, all eight woken every fight, the first wake
  told at 8.5 s. In the strip the first telling came at 10.3 s of the capture's fight.

## The door at the Soulcracks' edge

![The door: a cut a step down off the track into the first split, the glass's lamp below it](img/soulcracks-critic/door.png)

- **The splits** on the Heights' overland were the sim's pools drawn as water, a chain of blue ponds. Now
  (`convert.js` `cracksLand`) they are splits: a step down under the snow, their walls the basalt, black glass at their
  bottoms with clusters of the crater's glass on it and a violet light every few tiles. Round 1 showed a scree patch's
  tan earth down a split's wall: a split's lip is snow now.
- **The door** (the sim's exit, `CRACKS_DOOR`, between the first two splits at the track's end): its tiles cut a step down
  off the track toward the split south of it, and the glass's lamp stands on a post down in the split beside them. The
  steps are on the door's own tiles; the lamp and the rock only where the sim has its split (H2's lesson: nothing on
  ground the sim walks).
- **The wall map** pins the door at the Soulcracks' west end (`tools/worldmap/draw.mjs`; the drawn crack keeps its own
  name), and the land's minimap carries its pin (`minimap.mjs`).

## The numbers

- **`visibility.mjs`:** 0 under half on every map: the Heights' overland 11 subjects, the Split 8, the Deep Crack 7.
- **`pathing.mjs`** (drawn solid walked through, over):

  | Map | Through | Over |
  |---|---|---|
  | cracks-f1 | 247 (floor 231: the ragged walls' and the Rim's rock at the rooms' edges, as the Stair's 345) | 0 |
  | cracks-f2 | 46 | 0 |
  | heights | 298 (H2's 293; the track moved by the sim) | 0 |

- **§4.6** (`dress-audit.mjs --lines soulcracks --seeds 3`): 6 floors, 0 lined-up runs, the renderer's wall pieces
  included.
- **Lights:** the Split 21 (its six seams, seven doorway lamps, the room pools, the Cult's braziers and the Rim's lantern
  posts), the Deep Crack 15; the racks carry none of their own.
- **Draws:** the floor's glass is one batch (three glasses and the lit seams), and each glassed pilgrim a group of its own
  (two draws), so the one woken can go alone.

## Still open

- **The stand-up** (`Sit_Floor_StandUp` as the glass-touched's spawn) is the clip's own pace over the sim's half second
  of spawning: on the Stage at its middle he is already nearly up. Seen in a fight, not yet on a slowed trace.
- **The Choir's statues** sit at the hall's back, behind its middle from the camera: they read as hooded and glassed at
  2× crops, as dark lumps with violet at a phone's size. The wake's light is what finds them.
- **The Split's floor** sits between the Stair's bright snow (luma 160) and a dungeon's (40–66): walking from the Rim into
  the First Split is a step down into the dark, which is the place, but a large one.
- **The Prior's glass** still leads his silhouette at play size over his habit; the story's "face clear as a window with
  the seam's light behind it" is a pale face, not lit from inside.

## Files

- `tools/actor-lab/props.js`: `glassOf` (the crater's glass), `glassgrowth`, `glassarm`, `glasshood`, `glasshem`,
  `glassstaff`; `priorglass`, `priorcowl`, `priorarm`, `priorhem`, `glasscrozier`.
- `tools/actor-lab/variants.json`: GS1, GSB1. `bake.json`; `faces.json` (`glasstouched`, `glass_prior`).
- Baked: `assets/actors/enemy_glasstouched`, `boss_glass_prior`; `assets/models/cast.json`, `Mage.glb` (`models.mjs`); the
  bundle (`tools/render3d/build.mjs`); `assets/maps/minimap-heights.json`, `land-heights.jpg` (`minimap.mjs`) and
  `old-provinces.*` (`draw.mjs`).
- `src/render/renderer.js`: `ENEMY_ACTOR`, `RISE_LOOK`, `bossLine.choir`, the `bossChoir` banners and moments, the shards.
- `src/render/skillfx.js`: `boss_choir_told`, `boss_choir`, the glass's colours. `src/render/fx.js`: the two styles and the
  `shards` impact.
- `src/render3d/convert.js`: the letters `ჟ რ ს ტ ჭ ჩ`; `KIT_LOOK.glasscrack`, `glassrim`; `rimGround`, `glassGround`,
  `glassDress`, `GLASS_3D`; `cracksLand`.
- `src/render3d/hybrid.js`: `glassGone`.
- `tools/render3d/world.js`: `buildGlass`, `glassFrame`; the four textures; the `choir` puff and its two presets.
- `src/dev/review.js` needs nothing: the foes are listed from `ENEMY_ACTOR`. `content/foes.json`.
- `tools/capture/visibility.mjs`, `pathing.mjs` (`cracks-f1`, `cracks-f2`), `bosses.mjs` (`glass_prior`);
  `tools/worldmap/draw.mjs`.
