# Art critic pass: the Ember Throne, the vessel and the Undervaults (the finale, T6)

The game's last band, the Ember Throne (73–75, three floors down to the Pit), its finale (the vessel, the Kindler, Lucan's
last verse) and the endless Undervaults under it, built to [ember-throne-plan.md](./ember-throne-plan.md) §2–§6 and the
world doc §2.1, §3.5. The art work covered:

- the rite-risen (the Cult's faithful risen by the Rite), the vessel (built in code: burning, flaring, a lane struck,
  guttering out, dark and rimed, broken), the Kindler preaching at the rim and walking in in his shirtsleeves, Lucan bound,
  singing and sitting after, and Brother Luke (Lucan after, at the Stair's foot), with his portrait and figure;
- the `runeplate` look: the palace's black stone banded in pale iron, rune plates in its floors and walls, the crater's black
  glass flowed in over it, the lava's seams and cracks; three floors read as a descent; the Ember Pit;
- its pieces: the rune plates, the empire's dark lamps, the Rite's altar, the Voices' stalls, the faithful's robes, the Ember
  Throne itself in the glass, the Ember Stores' full lantern racks;
- the finale's effects for the sim's events: the ranks, a rank walking into the fire, the flame lanes, the flare, the Kindler
  walking in, Lucan's verse, the flame going out, the vessel broken and the faithful freed, with the story agent's lines;
- the door on the Heights' land: the causeway of plates across the crater's glass to the Throne's half-sunk gate, the
  crater's glass itself, the palace in place of the old keep card; the wall map's pin and the land's minimap;
- the Undervaults' look: generated floors on the runeplate kit, the ossuary's bones and the chasm's basalt by turns, darker
  the deeper;
- the audits, and the critic rounds on the atlases, the Stage, the real rooms and the vessel's strips.

The models are the Heights' passes ([art-critic-pass-heights.md](./art-critic-pass-heights.md),
[-soulcracks.md](./art-critic-pass-soulcracks.md), [-praetory.md](./art-critic-pass-praetory.md)), measured the same way.

**Status: Implemented** (2026-11-30).

## How it was measured

- **The atlases**, each new actor's idle cell at 3× on a dark ground (S, SE, N) with a blow and its stand-up: the first bake
  (a scratch tree, `BAKE_OUT`) above the shipped one; the vessel through all its clips at 1.5×.
- **The Stage on Luminati** (`node tools/capture/stage.mjs --show cast --cast enemy_rite_risen,boss_the_vessel,
  npc_kindler_rite,npc_kindler_walk,npc_lucan_bound,npc_lucan_sing,enemy_zealot,npc_brother_luke --clips
  idle,walk,attack,death --site ember_throne --floor 2 --room the_ember_pit`): the new figures in the Ember Pit beside the
  zealot (Lucan's guards).
- **In play** (`node tools/capture/rig.mjs <shots.json>`): every space of the three floors as its fight opens (`at:
  "part:<id>"`), the Pit up close at 2×, the door on the Heights' land at day, dusk and night, and the Undervaults' floors
  1, 2, 3, 4, 7 and 10.
- **Light**, as numbers: the mean luma (0–255) and saturation of each room's middle (`x 60–330, y 300–500` of a 390 × 844
  frame), against the floors the earlier passes measured in the same rig (the Old Barrows' floor 2 47 / 0.44, the
  Soulcracks' Glass Garden 41 / 0.58, the warm palace 87–105).
- **The vessel's fight** (`node tools/capture/bosses.mjs --only the_vessel --crop 390x700 --secs 260`, new cases
  `the_vessel`, `(ranks)`, `(lane)`, `(fed)`, `(kindler)`, `(verse)`, `(dark)`, `(broken)`): each the sim's own event in a
  real fight of the contract's party at 75 in the Ember Pit.
- **The audits:** `visibility.mjs heights throne-f1 throne-f2 throne-f3 under-f1 under-f2 under-f3`, `pathing.mjs` on the
  same maps, `dress-audit.mjs --lines ember_throne undervaults --seeds 8`.

Scores are out of 10, as in the Heights' passes: **silhouette**, **palette**, **story**.

## The figures

![Each new actor's atlas: the first bake (above) and as shipped (below)](img/throne-critic/atlas.png)
![The vessel through its clips: burning, a lane struck, flaring, guttering, dark and rimed, broken; first bake above](img/throne-critic/atlas-vessel.png)
![The cast in the Ember Pit, idle, walking, in a blow and falling](img/throne-critic/cast.jpg)

| Figure | Round 1 (S / P / St) | Shipped | What read weakly, and the fix |
|---|---|---|---|
| Rite-risen | 5 / 4 / 5 | 7 / 8 / 8 | The cultist on the hooded rig, the Rite's knife, his own soul's light at the breast with cracks of it through the robe, and the Rite's token of pale iron on a cord over it. Round 1 recoloured every tile ash: hood, face and robe one grey ball with no face (the face preset took the hood: `skull: "own"` keeps it). Round 2's ash robe and violet soul followed the plan; the story's look then arrived: the Cult's charcoal robe with its ember trim, ash-grey skin, the vessel's light at the breast. The soul is ember-gold now (the light they walk into), and so reads apart from the freed souls' violet-white going up. They get up off the floor where they lay for the Rite (Lie_StandUp, `RISE_LOOK`), and when the flame goes out they fall still where they stand (held in their idle's first frame). |
| The vessel | 6 / 5 / 6 | 8 / 7 / 8 | Built in code (`creatures.js vessel`): a squat round-bellied crucible of pale iron as wide as a cart is long, on four clawed feet, banded at foot, belly and shoulder, the casting's seam up its front and back (where it splits), four dray rings, eight rune plates round its belly lit the souls' violet-white and slots of fire between them; the flame in its mouth the Ember's orange in three tongues over a gold body and a white heart, violet-white souls' flames curling off its lip. Its clips: Idle (burning), Attack (a lane struck: it leans in, the flame stretched), Heavy and Cast (flaring), Hit, Sitdown (guttering: the flame shrinking in flickers, the plates going out, the rime coming up), Sit (dark and rimed: the story's), Death (a shudder, then its two halves going over off their feet). Round 1's flame was one flat orange blob with violet cones round it (a crystal in a pot); its runes a hair wide. Round 2 in the Pit it read as a white drum (`#a6a49c` under its own fire): a step darker; on the Stage a beige clay pot under the fire's warm light: a cool grey iron (`#7c8086`). Dark, its Hit clip relit the flame for 0.4 s at every blow: the renderer holds it in its guttering and dark frames once `battle.dark`. |
| The Kindler | 7 / 6 / 7 | 7 / 7 / 8 | Master Corvane Vell's own figure (N14): preaching at the rim, his arms up to his faithful (Cheer, as a loop); walking in in his shirtsleeves (N44: the plain grey coat off, a linen shirt), the coat left folded on the rim where he stood (world.js, the story's look), nothing once he's in. |
| Lucan | 5 / 6 / 6 | 7 / 7 / 8 | The coronation coat torn at the left shoulder (the shirt's linen through the rent), circlet and sword gone, his hands tied in front with two turns of cord at each wrist (the story's). Round 1 roped him round the chest and arms in a dark rope, lost on his coat; then in a pale one, a clown's hoops; his hands tied before him now, his head down while he's bound (Blocking), up and his tied hands at his chest while he sings (Use_Item, held to its first half as a loop), sitting on the rim once it's sung. He stands on a gold ring, someone you came down for. Downed mid-verse he lies, and gets up again (Lie_StandUp). |
| Brother Luke | – | 7 / 7 / 8 | Lucan after (the story's look): the house's undyed wool in a short tunic, a rope belt, a birch broom bound with a strip of his black coat laced in gilt, a slate on a cord at his belt; on the Rogue rig, Lucan's face; portrait and figure. |

## The runeplate look

![Every space of the three floors as its fight opens, round 1](img/throne-critic/round1.jpg)
![As shipped](img/throne-critic/play.jpg)
![The Ember Pit up close: the vessel in the pit's mouth, the plates on the walls lit, Lucan bound on his gold ring between his guards](img/throne-critic/pit.jpg)

Built as the Soulcracks' glass was (`convert.js` `KIT_LOOK.runeplate`, `runeDress`, `RUNE_3D`; `world.js` `buildRune` and
four textures), on the sim's `runeplate` theme and kit:
- **The stone** (`rune_flag`, `rune_inlay`, `rune_ashlar`, `rune_cap`): the palace's flags two units square, black-umber,
  inked joints, a lit lip; one in a few with a plate of pale iron let into it, its rune lit (the texture's emissive); the
  walls black ashlar in half-unit courses, the second course from the top a band of pale iron plates, a rune lit on each, a
  rivet between. "Rune plates everywhere" is that band and those flags.
- **The crater's glass** flowed in over the floors from the walls' feet in patches (`glass_sheet`, the Soulcracks' black
  glass), and over the walls' tops beside them (`ᚅ`), with clusters of it on the faces' tops on the walls' beat.
- **The faces** (south and east, the ones the camera sees) on an uneven beat (§4.6): a rune plate at chest height
  (`rplate`), a rib of pale iron (`rrib`), the glass flowed down from the top (`rdrape`), and on the Pit a seam of the lava
  (`rseam`); a guard across runs keeps four of a kind off one line (`lineOK`).
- **The descent:** the Plated Court (`rune` 1) the most swallowed, its pools of light the plates' cold violet-white; the
  Throne Room (2) the palace whole, its light warmer; the Pit (3) the hottest, the lava up through its fighting floors in
  cracks (`rcrack`), its pools orange. The walls' tops carry the glass, not the ruin's rubble or a pier's candles.
- **The Ember Pit** (the sim's stairwell, `st.look === 'ember_pit'`, `convert.js stairs()`): before the vessel is broken a
  shaft into the dark, its sides the ashlar, a kerb of pale iron round its mouth with plates in it lit, the old fire's glow
  far down, a dull red (canon's "dark pit": the vessel's flame is the bright thing in the hall), embers rising; open
  (`world.pitOpen`), the steps go down into it. No arch.
- **The pieces** (the sim's, on their footprints): a plate in the floor (`rplatef`, flat); the empire's lamp on its
  three-footed stand, its glass smoked black (`plamp`, no light); the Rite's altar, a plate of pale iron on black stone, a band
  of plates down its front, the Rite's bowl faintly lit (`raltar`); a Voice's stall, a seat of the black stone with arms, a
  tall back, a hood, the Voice's plate on it, its light long out (`rstall`); the faithful's robes slumped on the floor with
  the token on them (`robes`, flat); the Ember Throne on its dais in the Empty Seat, a seat of pale iron, its back crowned
  with iron flames, the glass grown up its west side (`rthrone`); the Ember Stores' racks, their lanterns all lit (`lrack`
  `full`).
- **Light** (luma / saturation of each room's middle, round 1 → shipped):

  | Room | Round 1 | Shipped |
  |---|---|---|
  | The Crater Gate | 26 / 0.83 | 35 / 0.59 |
  | The Court of Plates | 18 / 0.87 | 32 / 0.49 |
  | The Ember Stores | 30 / 0.79 | 35 / 0.63 |
  | The Rite Hall | 25 / 0.83 | 34 / 0.57 |
  | The Hall of Voices | 21 / 0.71 | 34 / 0.40 |
  | The Empty Seat | 34 / 0.72 | 40 / 0.55 |
  | The Lamp Gallery | 31 / 0.68 | 42 / 0.47 |
  | The Pit's Rim | 22 / 0.87 | 31 / 0.56 |
  | The Ranks | 25 / 0.65 | 36 / 0.45 |
  | The Ember Pit | 21 / 0.76 | 36 / 0.43 |

  Round 1 went navy, the Soulcracks' round 1 again (a violet fill under the evening's hour, the stone at `#1e`–`#4e`): a warm
  grey fill as the glass's, the stone a step paler, the hour 19.6. The Throne sits with the Glass Garden and the Barrows'
  floor 2 (41, 47), dark as a finale should be, the stone grey and the light its plates' and its fire's.

## The vessel's fight

![The vessel 4 s into its fight: burning in the pit's mouth, the Kindler preaching at the rim, Lucan bound between his guards](img/throne-critic/vessel.jpg)
![A rank told at the doorway from the Ranks, getting up and walking up](img/throne-critic/ranks.jpg)
![A flame lane from its telling to its landing](img/throne-critic/lane.jpg)
![A rank walking into the fire (staged: the contract's party cuts every rank down)](img/throne-critic/fed.jpg)
![The Kindler walking in last, the vessel flaring](img/throne-critic/kindler.jpg)
![Lucan's verse through its 20 s](img/throne-critic/verse.jpg)
![The flame going out](img/throne-critic/dark.jpg)
![The vessel broken, the faithful freed](img/throne-critic/broken.jpg)

Each strip from the sim's own event in one real fight of the contract's party at 75 (the same seed, so a before and an after
line up): 4 s into it (its wave at 5.3 s); the first rank told at 4.2 s; the first lane at 7.7 s; a rank walking in, staged
at 20 s (the party cuts every rank down before the pit, so the sim's event is sent with its own shape at the pit's mouth:
named so on the sheet); the Kindler walking in at 87.5 s; the verse begun at 146.6 s; the flame out at 166.6 s; the vessel
broken at 183.3 s.

- **The ranks** (`bossRanks` coming; `boss_ranks_told`): the vessel's light gathering on the floor at the doorway they come
  through, a ring closing, two embers kindling side by side; they get up off the floor and walk up two abreast.
- **A rank walks into the fire** (`bossFed`; `boss_fed`): a soul's mote drawn up out of where it went in and down into the
  flame, the flame standing up in a column, a ring of its fire over the floor, Luminati's sparks (`vesselfed`), the story's
  banner *A rank walks into the fire · the vessel burns brighter*.
- **The flame lanes** (the sim's tells, kind `flame`; `world.js`): the gaze's lane in the fire's colours, a tongue of flame
  licking along it as it's told, a sheet of fire down it as it lands.
- **The flare** (`bossFlare`; `boss_flare`, the vessel's light brighter and further: `hybrid.js vesselFlare`): a ring of fire
  breathing round its foot for the 10 s, sparks thrown up.
- **The Kindler walks in** (`bossKindlerIn`; `boss_kindler_in`): his coat folded on the rim; his walk in his shirtsleeves;
  the fire standing up out of the vessel in a column as he steps in, a ring over the whole floor, a jolt.
- **Lucan's verse** (`battle.lucan.verse`; `skillfx.js` the verse's aura): a ring at his feet filling round him as it's sung
  (the gap the time left), a column of clear light over him, his breath going out toward the vessel in arcs of silver-white,
  more of them and further as it goes on, motes going up; begun, a breath of light drawn in round him; broken, the ring
  cracking into arcs thrown out (`boss_verse_broken`). Round 1's ring at 0.95 and its arcs a pixel and a half were lost in
  the melee round the vessel: wider, brighter, the column added.
- **The flame goes out** (`bossVerseDone`; `boss_verse_done`): a last flash, the flame's column sinking into its mouth, the
  warm ring drawn in, then the cold, a pale ring going out over the floor with rime glinting; the vessel guttering and dark,
  rimed (its sitdown and sit, held whatever strikes it); its light out; Luminati's dying embers and a breath of cold mist
  (`vesseldark`). The story's *The flame goes out · the vessel is dark and cold: break it*, then *Lucan stops singing · he
  tries to speak, and nothing comes*.
- **Broken** (`bossVesselBroken`; `boss_vessel_broken`, `rite_freed`): a white flash, its iron flying (`vesselbreak`), a ring
  over the floor, the souls' light standing up out of it in a column; at each of the faithful freed the vessel's light going
  out of his breast and his own going up. The lamps' generic banner is kept off the vessel: the story's *The vessel is broken ·
  the faithful go free, the Kindler with them*.
- **The lines** (the story agent's): `bossLine.verse`; the Kindler from the rim at the fight's start, at the first rank cut
  down and the first of Lucan's guards down while he preaches; Lucan bound at the start. A banner's sub line longer than the
  screen now wraps (the Kindler's run to three lines at a phone's width).

## The door on the Heights' land

![The causeway and the Throne's gate by day, at dusk and at night](img/throne-critic/door.jpg)

- **The crater's glass** (`convert.js throneLand`): the crater's pool was drawn as a blue tarn; it's the crater's black glass
  now, a step under the snow (`ჭ`), unwalked as the sim has it.
- **The causeway** (the sim's road `causeway`, `THRONE_CAUSEWAY`): its tiles the palace's flags and inlaid plates, raised over
  the glass, a kerb of pale iron along each edge.
- **The Throne** (the keep landmark at `HEIGHTS.throne`, the Vale's blue-roofed keep card): the flame's palace half-swallowed,
  a stepped plinth of the black ashlar sunk in the glass, the hall leaning where the crater took it, a band of pale iron and
  its plates lit round it, a drum and a shallow dome of pale iron crowned with iron flames over the pit's dark shaft, a
  tower at its north-west corner leaning west, the glass flowed up its west and north flanks (`tpalace`, on the sim's
  footprint). The Glass Keep shares the land's `heights_keep_1` id and keeps its card: the palace stands where the Throne is.
- **The gate** (`tgate`): in the palace's south face, half a tile inside the footprint so the door's tiles walk clear, a front
  of the ashlar, a pale iron band and a course of plates lit over a doorway gone black, a pediment, the glass heaped against
  it both sides, the empire's dark lamps either side (the story's look), a faint violet light at its foot.
- **The maps:** the wall map pins the Throne's door (`tools/worldmap/draw.mjs`: hidden till Into Her Hand, as it is; its name
  the map's own); the land's minimap carries the pin (`minimap.mjs`).

## The Undervaults

![The Undervaults' floors 1, 2, 3, 4, 7 and 10](img/throne-critic/under.jpg)

Generated floors (no plan): the runeplate kit's deep look (`runeplate_deep`: the Pit's, the lava's cracks one fewer) on every
third floor, the ossuary's bone walls on the crypt's floors, the chasm's basalt as the Soulcracks' (`underLook`, plain
looks: no set pieces). Every floor's fill a twentieth less the deeper (`UNDER_DIM`, to a third). Round 1's crypt floors were the
crypt kit's sandstone, a desert tomb at luma 102 under the Throne: the ossuary, its fill brought down (`UNDER_K`), 60.

| Floor | Theme | Luma / saturation |
|---|---|---|
| 1 | runeplate | 27 / 0.50 |
| 2 | crypt (the ossuary) | 60 / 0.48 (round 1: 102 / 0.44) |
| 3 | chasm | 39 / 0.59 |
| 4 | runeplate | 35 / 0.55 |
| 7 | runeplate | 33 / 0.65 |
| 10 | runeplate | 42 / 0.67 |

## The numbers

- **`visibility.mjs`:** 0 under half: the Heights' land 18 subjects (the Throne's door and its arrival 100 %), throne-f1 8,
  throne-f2 8, throne-f3 6, under-f1 9, under-f2 9, under-f3 10 (68 subjects on 7 maps).
- **`pathing.mjs`** (drawn solid walked through, over):

  | Map | Through | Over |
  |---|---|---|
  | heights | 298 (H4's 292; the causeway's kerbs) | 0 |
  | throne-f1 | 38 | 0 |
  | throne-f2 | 4 | 0 |
  | throne-f3 | 40 | 0 |
  | under-f1 | 41 | 0 |
  | under-f2 | 60 (the ossuary's ragged walls' feet, as the Charnel's) | 0 |
  | under-f3 | 30 | 0 |

  Round 1 stood the palace on the Glass Keep too (both the land's `heights_keep_1`: a red ring round it, walked through) and
  the gate's front and glass on the door's tiles; the pale lamp's feet, the altar's step and the throne's glass past their
  footprints: all kept to them now.
- **§4.6** (`dress-audit.mjs --lines ember_throne undervaults --seeds 8`): 48 floors, 0 lined-up runs (round 1: the Throne
  Room's wall-top rubble four at 2.24; the walls' glass clusters; an Undervaults floor's glass drapes four at 10 across runs).
- **Lights:** a pool a fighting room, the Pit's glow, the vessel's one spell light (taken when a floor with the vessel is built,
  out when it's dark), the gate's one on the land.

## Still open

- **The Pit's mouth** reads from the hall's middle only by its kerb and its glow: the vessel, a cart wide in front of it,
  hides most of the hole from the camera in the south-east; a brighter glow up out of it would fight the vessel's fire.
- **The palace on the land** reads as a dark mass with a dome and its lit plates from the causeway; from the Lip at a phone's
  size it's small against the crater (the sim's keep footprint, 13 tiles).
- **Lucan's verse** in a full melee: the ring and the column read; the arcs toward the vessel are thin when the party's
  numbers are over them.
- **The rite-risen still** after the dark are held in their idle's first frame: they stand, not fall; no lying-down clip.
- **The vessel's iron** reads a cool grey in the Pit's light and in its own fire's at play size, but under the Stage's warm
  brazier light it still reads a beige pot; a step cooler again would go blue in the Pit.
- **Sounds:** no cues of their own for the ranks, the lanes, the verse, the flame going out or the vessel breaking.
- **`pathing.mjs`** run over all seven maps in one go stalled on the sixth (under-f2) twice; each map run alone finished.

## Files

- `tools/actor-lab/creatures.js`: `vessel`. `props.js`: `ritesoul`, `lucancord`, `lucantorn`, `lukebroom`, `lukeslate`.
  `variants.json`: TR1, TRB1, N42, N44, N45. `bake.json`; `faces.json` (`rite_risen`).
- Baked: `assets/actors/enemy_rite_risen`, `boss_the_vessel`, `npc_lucan_bound`, `npc_lucan_sing`, `npc_kindler_rite`,
  `npc_kindler_walk`, `npc_brother_luke` (with `.face.png`, `.fig.png`); `assets/models/cast.json` and the models
  (`models.mjs`); the bundle (`tools/render3d/build.mjs`); `assets/maps/minimap-heights.json`, `land-heights.jpg`
  (`minimap.mjs`) and `old-provinces.*` (`draw.mjs`).
- `src/render/renderer.js`: `ENEMY_ACTOR`, `RISE_LOOK`, `VESSEL_KIND`, the Kindler's figure, Lucan's, the vessel dark, the
  risen still, the finale's events and `FINALE_LINES`, `bossLine.verse`, the banner's wrapped sub line. `src/render/skillfx.js`:
  the finale's moments and Lucan's verse. `src/render/fx.js`: two styles. `src/render/gsprite.js`: the pieces' stand-ins.
- `src/render3d/convert.js`: the letters `ᚁ ᚂ ᚃ ᚄ ᚅ`; `KIT_LOOK.runeplate`, `_hall`, `_pit`, `_deep`; `runeKit`, `underLook`,
  `UNDER_DIM`; `runeDress`, `lineOK`, `faceOf`, `RUNE_3D`; the Ember Pit in `stairs()`; `throneLand`; the palace in the
  struct loop. `src/render3d/hybrid.js`: `vesselOf`, `vesselFlare`.
- `tools/render3d/world.js`: the textures `rune_flag`, `rune_inlay`, `rune_ashlar`, `rune_cap`; `buildRune` (`rplatef`,
  `rplate`, `rrib`, `rdrape`, `rseam`, `rcrack`, `plamp`, `raltar`, `rstall`, `robes`, `rthrone`, `rpit`, `rkerb`, `tgate`,
  `tpalace`); the flame lanes; `vesselFrame`; the puffs `vesselfed`, `vesseldark`, `vesselbreak`; the full lantern racks.
- `content/foes.json` (the rite-risen). `src/dev/review.js` (Brother Cobb, Brother Luke). `tools/capture/visibility.mjs`,
  `pathing.mjs` (`throne-f1`…`f3`, `under-f1`…`f3`), `bosses.mjs` (eight cases); `tools/worldmap/draw.mjs`.
