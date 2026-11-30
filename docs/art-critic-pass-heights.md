# Art critic pass: the Pilgrims' Stair (the Heights, H2)

The Heights' first band, the Pilgrims' Stair (61–64), built to [heights-plan.md](./heights-plan.md) §3–§4 and the world
doc §3.4. The art work covered:

- the Stair's four foes, its boss and the Heights' two people;
- the climb drawn going up;
- the pieces: the pilgrims' bell, the cut steps and the cornice;
- the rearguard's cornice and the Redhand's turn on the Bell Ledge;
- the Stair's door at the Frozen Hospice;
- the critic rounds on the Stage and in the real rooms.

The model is the Greenwood's art: G3 (b19de33) and its critic round ([art-critic-pass-greenwood.md](./art-critic-pass-greenwood.md)).
The `pass` kit itself, the ledges over the cloud, is the parked prototype's ([pass-dungeon.md](./pass-dungeon.md)).

**Status: Implemented** (2026-11-30).

## How it was measured

- **The atlases**, each new actor's idle cell at 3× on snow, facing S, SE and N: the first bake beside the shipped one.
- **The Stage on Luminati** (`node tools/capture/stage.mjs --show cast --cast … --site pilgrims_stair --floor 0 --room
  the_first_turn`), each figure lined up on the Stair's own snow, idle and in its attack. A second sheet in the Bell
  Ledge (`--floor 1 --room the_bell_ledge`) puts each figure beside the one it was made from: the skeleton warrior, the
  wood's wolf, the furnace-priest, the Cult's buyer and the Robed Stranger. The crops are ×0.75 of a dpr-2 capture, about
  a figure's size on a phone.
- **In play** (`node tools/capture/rig.mjs <shots.json> --dpr 2`), on the sim's real floors
  (`?scene=dungeon&region=heights&site=pilgrims_stair`, floor 1 and 2), each room as its fight opens:
  - the First Turn and the Cloud Ledge's way on;
  - the Switchbacks' way back;
  - the Bell Ledge, the Long Bridge, the Pilgrims' Cache and the Last Ledge;
  - Frosthold, and the Hospice on the Heights' overland at day and dusk, with Act V given as done for Sister Hild.
- **The rearguard's cornice** (`node tools/capture/bosses.mjs --only rearguard --crop 390x700 --dpr 2`, new case
  `rearguard`): his hall on the manual clock, from the cornice's telling, through its landing 2 s on, to the stretch
  gone (+0, 0.8, 1.6, 1.95, 2.15, 2.5, 3.2 s).
- **The audits:** `visibility.mjs` (stair-f1, stair-f2, heights, heights-town, all new to the list but heights) and
  `pathing.mjs` (stair-f1, stair-f2, heights).

Scores are out of 10, as in [art-critic-pass-greenwood.md](./art-critic-pass-greenwood.md):
- **silhouette**: does it read as itself at play size, in shape alone;
- **palette**: does it sit on the snow and stand out from its neighbours;
- **story**: does it say who they are.

## The figures

![Each new actor's atlas: the first bake (left) and as shipped (right)](img/heights-critic/atlas.jpg)
![The cast on the First Turn's snow; the two wolves and the revenant walking](img/heights-critic/cast.jpg)
![Beside what each was made from, on the Bell Ledge](img/heights-critic/bases.jpg)

| Figure | Round 1 (S / P / St) | Shipped | What read weakly, and the fix |
|---|---|---|---|
| Frost revenant | 7 / 4 / 5 | 8 / 7 / 8 | The skeleton warrior with its armour and cloak in navy was a dark blot on the snow, the frost unseen. Now the bone is frost-white over blue shade, the mail and helm rimed pale steel, the cloak a frozen blue. The ice spikes on the shoulders are half again as big (0.2 → 0.3 long), and a cap of old snow sits on the helm with icicles off its brim. Ice-blue eyes. |
| Snow-wolf | 6 / 3 / 7 | 7 / 6 / 7 | The white coat was white on white. Now a dark slate saddle down the back (#3a4452) and slate legs (#808a98) under the white flanks, ruff and chest. It reads as a pale wolf with a dark back, distinct from the wood's grey one. Ice-blue eyes. |
| Inner priest | 6 / 4 / 5 | 7 / 7 / 7 | A white fleece over the coal-red read as Father Christmas, and the Mage's cape stayed the kit's magenta from behind. Now black bearskin grey at the tips, the coal-red robe with gold at the hems, the coal-red stole with an ember on each end, and the lit censer. The cape tile (2,1) is in the Cult's red too. Bald and shaved, as the acolytes are (world doc §8). |
| Cult zealot (elite) | 6 / 5 / 6 | 7 / 6 / 7 | The Cultist's hood and coat in coal-red and charcoal, the bearskin, and a long black blade with the ember in its edge (`zealotbrand`). The hood is the read against the bald priest beside him. |
| Deacon Sumner, the rearguard | 6 / 4 / 4 | 8 / 7 / 8 | The Father Christmas read was worst on him (a big white collar, bald). Now the inner priest grown grand: black bearskin with its falls down the front clasped in gold, the stole, the great censer, and the iron crown of the inner circle tipped with embers. Round 2 moved the crown up onto his crown: low on the brow, its long front spikes barred his face from the camera above. Drawn 1.5× in his hall as bosses are. |
| Prior Anselm | 7 / 6 / 7 | same | Old and spare, a white fringe and short beard, dark undyed wool under a grey sheepskin, his pilgrim's staff with the Stair's bell in its crook. No change. |
| Sister Hild | 6 / 6 / 7 | same | Broad, a veil of undyed linen with a white band, madder-brown wool, a linen apron, her scrip of bandage and a lantern. She stands where she can be seen now (below). No change. |

![The people's portraits and character-window figures](img/heights-critic/people.jpg)

- **The story agent's description** of the rearguard said *white fleece*. After round 1 the world doc and Hild's line say
  *black bearskin*.
- **The weapons' light** (`fx.js` `FX_STYLES`): the revenants' blades in the ice's pale blue, the wolves' bite cold
  white, the Cult's casts and brands in its ember.

## The climb, drawn up

![The way on up the crag, the way back down the face, the bell on its post](img/heights-critic/climb.jpg)

- **The way on** (the Cloud Ledge, `stairsdown_0` with `look: 'cut_stair'`) was the violet arch over a well, a stair
  down into the ground. Now steps cut in the pass's rock (`ი`: trodden snow treads, rock risers) rise from the ledge's
  back and on up a crag of the rock stood out of the cloud (`ნ`), with cheeks either side and its head over them. The
  daylight is at its head and a lamp-post at its foot, and there is no arch. Round 2 cut the crag to three rows: at five
  it filled the crevasse to the First Turn's edge and stood over it. It has its own letter so the pass's rock (`გ`)
  still never stands before a ledge (test/pass.test.mjs).
- **The way back** on the Upper Stair, round 1, was a cut through the Switchbacks' back rock: the steps in the room, the
  rock cut away, our slabs going on down past it. The camera looks in from the south-east, so steps going down north
  hide themselves. It read as a notch with a post. The sim then moved the stairs up to the ledge's open south edge
  (`stairsup_180`). Round 2: the last row of the ledge is a step down to the edge, then our slabs (`world.js`
  `cutsteps`) go down the cliff the camera sees, into the cloud, between two rock cheeks, with a lamp-post at their head.
- **The minimap** marks a climbing site's way on with a pale gold arrowhead pointing up, not the well's violet diamond.
  The scene's title reads "floor N" (`sites.js` `floorWords`).
- **The bell** (`bell_post`, `world.js` `bellpost`): two squared posts on a step of laid stones, a beam under snow with
  braces, a man's height of bronze gone green at the lip, the rope, the pilgrims' cloths, offerings at its foot. In
  round 1 the kit's metal stayed black whatever its tint and the bell read as a dark box under the beam. Now it has a
  bronze of its own, catching the light, and is a third bigger.

## The cornice

![The rearguard's cornice at the Last Ledge (+0, 0.8, 1.6, 1.95, 2.15, 2.5 s)](img/heights-critic/cornice.jpg)

- **The lip** (`cornice` props gathered, `convert.js` `corniceLip`; `world.js` `cornice`): a lump of old snow for each
  of the sim's tiles on the ledge's open edge. The top rolls proud of the floor, an overhang sits further out and lower,
  and a curl hangs under it. One instanced draw. In round 1 the lumps were a beaded line read as the cliff's own snow;
  now they are taller and further out.
- **Told** (`bossCornice` coming; the sim's `cornice` tells, `hybrid.js` `spanOf`):
  - the warnings' red is laid along the stretch under a dark edge;
  - a jagged crack runs along its inner side as it winds;
  - the lip's lumps there sag and shiver;
  - the snow along it glints and spindrift lifts off it (`skillfx.js` `boss_cornice_told`);
  - the banner *Deacon Sumner cracks the cornice*.
- **Landed:**
  - a white flash along the stretch;
  - the lumps break away and tumble out and down into the cloud, the curl first;
  - a pour of powder and lumps of snow off the edge (Luminati's particles: `emberCornicePowder`, `emberCorniceLumps`);
  - streaks of snow falling past the face (`boss_cornice`);
  - the stretch is gone for 6 s, then drifts back. The sim's cornice is still there to be marked again.
- **Knocked down:** snow kicked up round whoever stood on a stretch (`knock_dust`, `emberKnockSnow`), and the knockdown's
  stars over them while `knocked` counts down: the foes' `aura_stun`, now read for the party too.

## The Redhand on the Bell Ledge

- **As the fight opens** (`redhandTurn`), each crossbow gets the Company's red flaring at their feet and gone into a
  friend's ring (`ally_join`). The figures are the Redhand crossbowmen, drawn as allies (`world.allies`).
- **The banners** are the story agent's: *Nan Ruddock's crossbows turn* and Brannoc's line after it if he's in the
  company. Round 1 lost them under the fight's first *Wave 1*, which the same moment raises. They are queued after it now
  (`bannerNext.then`).
- **The waves done** (the fight ended, not by a wipe or walking out): *The Redhand hold the Stair behind you*.
- **Seen in play:** the Bell Ledge's shot (below, top right) has the two crossbows beside the hero as the first wave
  opens. The banners and the flare were not caught in a still: they come in the fight's first seconds, under its own
  wave banner.

## The door at the Frozen Hospice

![The Stair's door, day and dusk; Sister Hild in the court](img/heights-critic/door.jpg)

- **Round 1:** the door was north of the inn, which stood between it and the camera: 0 % in view (`visibility.mjs
  heights`), and the arrival with it. The sim moved it north of the inn's east end, the wall run 8 east, and Sister Hild
  off the inn's north-west corner to the court's open snow ([149, 202]; at [156, 197] the inn hid her). She reads there,
  named, by the bridge's foot (the third shot). It was taken with Act V given as done: a rig shot's new `done`, quests
  set done and the world built again, since she stands on the land only after *Paid in Full*.
- **The stair foot** (`convert.js` `stairFoot`): steps of trodden snow over the door's own tiles, climbing north. On north
  they go only where nobody walks, and the rock beside them stands only where the sim already has something solid (the
  wall's west end, their east cheek). It has a lamp and the daylight at its head. Round 1 had cheeks, a crest, two prayer
  posts and a cairn on the track's ground: `pathing.mjs heights` counted them walked over (35) and through.
- **The way down the Sol to Solmere**, on the land's south edge (the camera's side), was 0 % in view under Luminati's
  outer pines. Its open band south of the map is wider on the Heights' overland (`scenery.southGap` 14).
- **The wall map** pins the Stair's door (`tools/worldmap/draw.mjs`, the Heights' exits now read). Its name stays along
  the drawn path.

## In play

![The Stair's rooms as their fights open, Frosthold, the Hospice](img/heights-critic/play.jpg)

## The numbers

- **`visibility.mjs heights heights-town stair-f1 stair-f2`:** 0 under half on every map: the Heights' overland 9
  subjects, Frosthold 8, the Lower Stair 8, the Upper Stair 7.
- **`pathing.mjs`** (drawn solid walked through, over):

  | Map | Through | Over |
  |---|---|---|
  | stair-f1 | 369 (floor 345, the pass's rock blocks on the ledges' backs) | 0 |
  | stair-f2 | 350 (310 before the way back moved to the south edge) | 0 |
  | heights | 293 (304 with round 1's stair foot) | 0 (35 with round 1's) |

- **Lights** on the Lower Stair: 16, the pass's cap (test/pass.test.mjs). The cut steps' lamp-post has no light of its
  own, only its lit glass.
- **Draws:** the cornice's lip is one instanced draw; the bell is in the pass's batch.

## Still open

- **The rearguard's crown and censer embers** are emissive but read pale gold under the pass's held noon, not hot.
- **The crag the way on climbs** stands in the crevasse south of the First Turn and hides a strip of its south edge from
  the camera. The rooms' middles and their stairs are in view (visibility clean), but a fight at that edge is partly
  behind it.
- **The snow-wolf** is still pale on pale. It reads by its dark back and legs at play size, not by its coat.
- **The banners' lines** are the story agent's, reviewed there. The cornice's landing banner (*The cornice gives way* ·
  *the snow goes over the drop*) is the story agent's optional line, used.

## Files

- `tools/actor-lab/props.js`:
  - the revenant's `rime` and `rimehelm`;
  - `furmantle`, `greatmantle` and `greyfleece` (`fleeceMantle`);
  - the Cult's `coalstole`, `zealotbrand` and `embercrown`;
  - Hild's `hildveil` and `scrip`, and Anselm's `priorstaff`.
- `tools/actor-lab/variants.json`: PS1–PS4, PSB1, N39, N40. `bake.json` and `faces.json` (`inner_priest`, `zealot`,
  `rearguard`, `prior_anselm`, `sister_hild`).
- Baked:
  - `assets/actors/` `enemy_revenant`, `enemy_snowwolf`, `enemy_inner_priest`, `enemy_zealot`, `boss_rearguard`,
    `npc_prior_anselm` and `npc_sister_hild` (with `.face.png`, `.fig.png`);
  - `assets/models/cast.json` and `Rogue_Hooded.glb` (`models.mjs`);
  - the bundle (`tools/render3d/build.mjs`);
  - `assets/maps/minimap-heights.json` and `land-heights.jpg` (`minimap.mjs`), and `old-provinces.*` (`draw.mjs`).
- `src/render/renderer.js`:
  - `ENEMY_ACTOR`, and the revenant in `UNDEAD_LOOK`;
  - the scene title's floor word and the minimap's way up;
  - `bossLine.cornice`, the cornice's and the Redhand's banners, `bannerNext.then`;
  - the party's knockdown.
- `src/render/skillfx.js`: `boss_cornice_told`, `boss_cornice`, `knock_dust` and `ally_join`. `src/render/fx.js`: the
  five new styles.
- `src/render3d/convert.js`:
  - the cut steps (`stairs()`: `cutUp`, `cutDown`, `cutFace`; letters `ი` `კ` `ლ` `მ` `ნ`; `CUT_GLOW`);
  - `bell_post`, `corniceLip` and `stairFoot`;
  - the Heights' south gap.
- `src/render3d/hybrid.js`: `spanOf` on the cornice's tells and puffs.
- `tools/render3d/world.js`:
  - `bellpost` and `passBronze`;
  - `cutsteps`;
  - the cornice (`corniceFrame`, `corniceFall`);
  - the snow presets and puffs;
  - pass pieces in a batch of ours.
- `src/dev/review.js`; `content/foes.json`.
- `tools/capture/visibility.mjs` (stair-f1, stair-f2, heights-town), `pathing.mjs` (stair-f1, stair-f2), `bosses.mjs`
  (`rearguard`), `rig.mjs` (a shot's `done`); `tools/worldmap/draw.mjs`.
