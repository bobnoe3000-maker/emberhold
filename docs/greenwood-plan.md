# The Greenwood: plan and build sheet (Act V, 46–60)

*2026-11-28 · **Plan of record**, built step by step (§6). The owner: "Go with your recommendations, start the
Greenwood". Canon: [emberfall-world.md](./emberfall-world.md) §3.8 (v1.82); design: [emberfall-gdd.md](./emberfall-gdd.md)
v1.167; the shape and the questions answered: [new-dungeons-plan.md](./new-dungeons-plan.md) (§3, §4.3–4.4, §5, §8). The
Tidemark's plan ([tidemark-plan.md](./tidemark-plan.md)) is the model.*

## 1. The owner's answers (2026-11-28)

The recommendations, taken whole:

| # | Question | Answer |
|---|---|---|
| 1 | Which land first | **The Greenwood**, in the climb's order; then the Heights' dungeons |
| 2 | The Glass Keep's door | **The Praetory's second floor**; the "no door" rumour dropped (H1) |
| 3 | Hollin Ford Barn's first floor | **The ford itself**, on the forest kit with the water's pools (B) |
| 4 | The Green Warden | **The Root Granary's first floor**, at the Granary Door |
| 5 | The Stair's boss | **The Cult's rearguard**, with the cornice (H1) |
| 6 | The Praetory's first floor | **The guard-lamp's fight**, brought down with Brother Cobb's key (H1) |
| 7 | The Stair's way on | **Steps cut up the rock**: the floor's name and the map read up, not down (H2) |

## 2. The land

- **It opens at Act IV's end** (`ch4_seventh_voice`): Lucan walks north, and the Cult's carts are on the Tithe Road.
  - The Heights move on to Act V's end (`ch5_paid_in_full`), kept by a company that has already stood in Frosthold.
    That's the move the Tidemark made for the Heights at Act III.
  - Until Act V is built, a new company reaches the Heights only once *Paid in Full* is.
- **The way in is the Tithe Road from Solmere**, the empire's road into the wood, ruled straight through the oaks.
  - Solmere's crossroads gets a fourth road: "west, the Tithe Road".
- **Rookstead** is the land's one town (GDD v1.132), and **it has no wall** (canon). It shares the region town's square:
  - its five services where every town has them;
  - the great oak where another town has its well;
  - the moot-stone under the oak;
  - a ring of standing stones round the steading where another town has its curtain and towers;
  - the way out east, between two stones taller than the rest, where another town has its gate.
- **Its five houses** (`outdoor.js` `REGIONS.greenwood`; to the world doc with the town):
  - *The Antler* (tavern: canon, a mead-hall);
  - *The Long Hearth* (inn);
  - *The Horn and Hide* (shop: the clans' horn, hide and salt);
  - *The Oak Forge* (smith);
  - *The Hedge Shrine* (temple: the hedge-callers').

  None reuses another canon name (copy-review §8, rule 7).
- **Hollin Ford is a place, not a town** (as Brine Cross is):
  - its ford over the slow river, the river spreading into fen round it, alders;
  - the Barn's door beside it;
  - no square, no service, no coach stop.
- **The Guild's coach:** Rookstead, three days from Ashgate and three from Tollhaven.

### The overland (260 × 260, north up; `outdoor.js` `GREENWOOD`)

| id | Where | What |
|---|---|---|
| `entry` | [262, 168] | the Tithe Road in from Solmere at the east edge |
| `hollin` | [198, 168] | Hollin Ford: the ford over the slow river (north to south at x ≈ 198), fen and alders round it |
| `barn` | [218, 204] | Hollin Ford Barn's door, south of the ford by the fen (G3) |
| `tally` | [124, 148] | the Tally-House's door, on the Tithe Road (G4) |
| `thornway` | [40–84, 124–134] | the Tithe Road's last mile, the wood taking it back |
| `granary` | [30, 122] | the Root Granary's door, under the oldest oak at the road's end (G5) |
| `rookstead` | [134, 60] | Rookstead's gate stones, on its own track north of the road |
| `stones` | [70, 40] | the Antler Stones, north-west of Rookstead: the moot (a place, then a spawn point) |
| `clearing` | [150, 216] | the Charcoal Clearing, south of the road: where the carts are loaded (a place, then a spawn point) |
| `firstbarn` | [52, 226] | the First Barn, hidden in the wood's south-west (G6) |

- **The ground:** old oak wood, dense; glades of grass and fern; leaf litter. The Tithe Road is cracked imperial flags
  half swallowed, straight from the east edge to the Granary. There's fen round the ford.
- **The trees:** the land is a wood. The overland's own rule for a wood (`forestRing`, the trees' clusters) holds
  thicker here than any other land's, but never on the road, a track, a door's approach or a place.

### The wall map

- `EMBERFALL.greenwood`: 1.34 map units a tile from [100, 816].
- `LAND_AREA.greenwood` is the overland's square, [100, 816]–[448, 1164]: west of Solmere, under the Heights' square
  and over the Reach's.
- Rookstead and Hollin Ford move onto their overland places, and the Tithe Road is drawn ruled straight
  (`tools/worldmap/draw.mjs`).
- `CLIMB` marks the land built, and its land tab is drawn (`minimap.mjs`).

## 3. The build sheet: ids

Every id the steps build against, so the sim, the story, the models and the looks meet.

**The land:** `greenwood` (`regions.js` `LANDS`), town `Rookstead`, coach stop `rookstead`. Its town set's style
`greenwood` (`tools/actor-lab/buildkit.js`):
- oak and wattle;
- a turf roof (the thatch's texture, green-brown);
- the clans' ochre and green.

**The sites** (`sim/sites.js`):

| id | Name | Levels | Floors (plan kits) | Families | Bosses |
|---|---|---|---|---|---|
| `hollin_ford_barn` | Hollin Ford Barn | 46–50 | the Ford (`greenwood` + pools); the Barn (`granary`, new) | `ford`, `barn` | floor 2 `reeves_clerk` |
| `tally_house` | The Tally-House | 51–55 | the Counting-House (`quota`, the counting look); the Abacus Floor (`quota`) | `tally`, `abacus` | floor 2 `the_tally` |
| `root_granary` | The Root Granary | 56–60 | the Tithe Road (`greenwood`, built); the Root Vault (`rootvault`, new) | `thornway`, `rootvault` | floor 1 `green_warden`, floor 2 `tithe_reeve` |
| `first_barn` | The First Barn | 60 (secret) | one (`granary`) | `barn` | none: its keepsake |

**Foe kinds** (`battle.js`; their art an actor each, `renderer.js` `ENEMY_ACTOR`):
- `barnwight`: the stirred tithe. Undead, melee, the ghost look the Fallen have.
- `tallyman`: an Ashbound clerk in chains, ranged (a thrown tally-weight). He marks a target, and the marked member takes
  more.
- `buyer`: the Cult's buyer. A cultist recolour, a caster.
- `carter`: the Redhand who drive the carts (the Redhand's own, recoloured: an iron kettle hat, a cudgel).
- `wolf`, `boar`: the quadruped (the dogs' trot).
- `thornwarden`: the wood's own, the Greenwood's one new silhouette; melee, the elite.

**Families:**
- `ford`: wolf, carter · buyer · elite carter.
- `barn`: barn-wight · tallyman · elite barn-wight.
- `tally`: tallyman, barn-wight · buyer · elite tallyman.
- `abacus`: tallyman · buyer · elite tallyman.
- `thornway`: thorn-warden, wolf, boar · elite thorn-warden.
- `rootvault`: barn-wight, tallyman · elite barn-wight.

**Bosses** (`battle.js` `BOSSES`):

| id | Name | Mechanic | Heirloom |
|---|---|---|---|
| `reeves_clerk` | the Reeve's Clerk | `mark`: marks a member, who takes more until the mark runs out | `the_clerks_tally` |
| `the_tally` | the Tally | `beads`: a clerk out for every bead it moves | `the_last_bead` |
| `green_warden` | the Green Warden | `roots`: marked ground, then roots; anyone on it is rooted a few seconds (GDD v1.55's root) | `the_warden_s_thorn` |
| `tithe_reeve` | the Tithe-Reeve | `arrears`: a shield for each soul collected; every cage opened strips one | `paid_in_full` |

**People** (`content/npcs`):
- `grandmother_yew`: Rookstead's square, under the oak. She gives the chapters.
- `moth`: found in Hollin Ford Barn's loft, freed by the Clerk. A shaman (`heroes.js`), found as Tamsin and Maren were.
- `thane_ivo`: at the Antler Stones.
- `lirien`: at the Antler Stones once Act V is done.
- `nan_ruddock` (built): at the Charcoal Clearing.

**The story** (`quests.js`, `content/quests`, Ink):

| id | Title | Levels | Giver | Done when |
|---|---|---|---|---|
| `ch5_arrears` | Arrears | 45–48 | Grandmother Yew | the Reeve's Clerk falls; Moth found |
| `ch5_charcoal_and_coin` | Charcoal and Coin | 48–50 | Grandmother Yew | the Charcoal Clearing's carts (on the overland); Nan Ruddock |
| `ch5_moot_of_antlers` | The Moot of Antlers | 50–53 | Thane Ivo | the moot at the Antler Stones |
| `ch5_the_tally` | The Tally | 53–55 | Thane Ivo | the Tally falls |
| `ch5_the_thornway` | The Thornway | 55–57 | Grandmother Yew | the Green Warden falls |
| `ch5_paid_in_full` | Paid in Full | 57–60 | Grandmother Yew | the Tithe-Reeve; Act V's end; the Heights open |

**The region boss:** `the_unpaid` (`ring.js`), at an hour slot not taken, from 55 once *Paid in Full* is done
(new-dungeons-plan §6).

## 4. What G2 builds (the land opens)

- `regions.js`:
  - `LANDS.greenwood` (Rookstead, opened by `ch4_seventh_voice`);
  - the Heights' `opens` moves to `ch5_paid_in_full` (`kept: 'frosthold'` stays);
  - `SOLMERE` gains the Greenwood's road.
- `outdoor.js`:
  - `GREENWOOD` and `buildGreenwood`: the Tithe Road, the ford, the places, the doors as places (the dungeons come
    with their steps), the wood;
  - its exit to Solmere at the east edge;
  - Rookstead's town scene, the region town with its stone ring and oak.
- `coach.js`: `rookstead`, its two roads.
- `core.js`: the land's overland in the scene switch and its `solmere` arrival, wherever the Tidemark's are.
- **The art:**
  - the `greenwood` town set (`buildkit.js` style, `town.json`, baked);
  - the overland's and the town's looks in `convert.js`;
  - the wall map and the land tab.
- **The tests:** `test/greenwood-open.test.mjs`:
  - shut until Act IV's end, then in from Solmere;
  - Rookstead on the coach;
  - the town's services and the walk to every door;
  - the overland's arrivals on open ground.

  The Heights', regions', coach and world-map tests move with them.

### As built (G2)

- **The wood:** the leaf litter's drifts are open ground (`G.SCREE`, drawn as litter: `convert.js` `BIOMES.greenwood`),
  not a road's dirt. As dirt they kept every tree off a third of the land: 111 trees where the Vale has 779 pieces. Now
  about 150 tree pieces on the land itself, most of them five-oak groves, as thick as their footprints pack round the
  glades and the places kept clear.
- **Rookstead's houses** are Luminati's own (`outdoor.js` `HOME_ID`): turf roofs and oak framing on a stone footing for
  the shrine and the forge. The stones, the moot-stone and the great oak are our kit's (`buildkit.js` `menhir`,
  `mootstone`, `greatoak`). Each sits on an unseen footing that makes its footprint the stone plus a body's width. The
  oak in 3D is Luminati's own oak builder, tall and narrow-crowned so the doors behind it stay in view.
- **Measured** (`pathing.mjs`, `visibility.mjs`):

  | Map | Through (drawn solid walked) | Subjects under half in view |
  |---|---|---|
  | Rookstead | 879 first build → **318** (Tollhaven 250, Thornwick 344) | 0 of 7 |
  | The Greenwood | 479 → **286** | 0 of 6 |

## 4a. What G3 builds: Hollin Ford Barn (46–50)

The Drowned Mole's step (commit 85d5635) is the model, piece for piece.

**The site** (`sites.js`): `hollin_ford_barn`, region `greenwood`, base 46, `perFloor: 3`, two floors, `span: 5`,
`plan: true`, `band: true`, families `['ford', 'barn']`, `bosses: { 2: 'reeves_clerk' }`, `dress: ['greenwood', 'granary']`.
Its door on the overland is at `GREENWOOD.barn`, south of the ford by the fen (`outdoor.js` exit `site`, as the
Tidemark's doors).

**Floor 1, the Ford** (46–48, the `greenwood` kit with the water's pools, open air under the alders):

| id | Name | Role | lv | Dressing |
|---|---|---|---|---|
| `the_ford` | The Ford | entrance | 0 | `tithe_road`, `wood_lamps`, `pools` |
| `the_alder_carr` | The Alder Carr | room | 0 | `alders`, `pools`, `mossy_boulders` |
| `the_reeves_waymark` | The Reeve's Waymark | offshoot | 1 | `waymark`, `ruin_blocks`, `chest` |
| `the_cart_track` | The Cart Track | room | 1 | `carts`, `tithe_road`, `wood_lamps` |
| `the_barn_doors` | The Barn Doors | descent | 2 | `barn_doors`, `carts`, `stair_down` |

**Floor 2, the Barn** (49–50, the `granary` kit, new: a tithe barn's inside, oak posts and a high roof, the threshing
floor's boards, the bays down the sides):

| id | Name | Role | lv | Dressing |
|---|---|---|---|---|
| `the_cart_bay` | The Cart Bay | entrance | 3 | `carts`, `barn_lamps`, `stair_up` |
| `the_threshing_floor` | The Threshing Floor | room | 3 | `sheaves`, `flails`, `barn_posts` |
| `the_reeves_desk` | The Reeve's Desk | offshoot | 4 | `tally_desk`, `barn_lamps`, `chest` |
| `the_sheaf_bays` | The Sheaf Bays | room | 4 | `sheaves`, `barn_posts`, `barn_lamps` |
| `the_loft` | The Loft | end | 4 | `tithe_lamp`, `sheaves`, `barn_posts`; boss `reeves_clerk`; Moth |

New dressing recipes (`sim/world.js`): `pools` on the greenwood kit (the water standing in the glade, walked round),
`alders`, `waymark`, `carts`, `barn_doors`; and the granary kit's `barn_lamps`, `sheaves` (the Unpaid laid in rows like
sheaves: bundles the size of a body, bound), `flails`, `barn_posts`, `tally_desk`, `tithe_lamp` (hung from the loft's
beam, lit). The renderer draws each (`convert.js`, `KIT_LOOK.granary`).

**Foes** (`battle.js` `KINDS`, each `like` an existing kind for its numbers; `foes.json` names):

| kind | What | Like | Notes |
|---|---|---|---|
| `wolf` | the wood's wolves | the war-hound | fast melee; the quadruped's trot |
| `carter` | the Redhand who drive the carts | the Redhand's | melee, an iron kettle hat and a cudgel |
| `buyer` | the Cult's buyer | the cultist | a caster |
| `barnwight` | the stirred tithe | the Fallen | undead melee, the ghost look |
| `tallyman` | an Ashbound clerk in chains | the gunner | ranged, a thrown tally-weight; his hit **marks** the member, who takes 15 % more for 4 s |

Families: `ford` wolf, carter · buyer · elite carter; `barn` barn-wight · tallyman · elite barn-wight.

**The boss** (`BOSSES.reeves_clerk`): the Reeve's Clerk, `like` the tallyman, undead, escort tallyman and barn-wight,
heirloom `the_clerks_tally`. His mechanic **`mark`**: every 10 s he picks a member (the one with the most HP left), the
member's ring shows 1.5 s ahead (`bossMark` with `coming`), then the mark holds 6 s and the marked member takes 40 %
more from every hit. Tuned to the boss contract (lowest HP 30–50 %, `boss.mjs hollin_ford_barn 50`).

**Moth** (`heroes.js` `FOUND.moth`): a shaman, `hero_moth`, trait *Hedge-caller's boy* / *found in Hollin Ford Barn*,
freed by `reeves_clerk`; found in the loft (`npcs.js`, as Maren).

**The people:** `grandmother_yew` in Rookstead's square under the oak (`npcs.js`, her Ink hub, chapter giver);
`nan_ruddock` at the Charcoal Clearing once *Arrears* is done.

**The chapters** (`quests.js`, `content/quests`, Ink):
- `ch5_arrears` (45–48), Grandmother Yew: walk Hollin Ford, go down into the Barn, the Reeve's Clerk falls (Moth found).
- `ch5_charcoal_and_coin` (48–50), Grandmother Yew: the Charcoal Clearing's carts (a spawn point, `camps.js`
  `charcoal_carts`: carters and a buyer at the clearing), then Nan Ruddock there.

**Balance:** the contract at 48 (`smoke-test.mjs`, as 33 and 45 were); `roomlv.mjs` at 48 before and after;
`boss.mjs hollin_ford_barn 50`; `pace.mjs hollin_ford_barn`.

**The art:** the five foes, the Clerk, Grandmother Yew and Moth as figures (models, `cast.json`, faces); the `granary`
kit's look and pieces; the greenwood kit's pools, alders, waymark, carts and barn doors; critic rounds on the Stage.

### Art as built (G3)

- **The figures** (`tools/actor-lab/variants.json`, `bake.json`, `faces.json`, `props.js`; baked, `models.mjs`):
  | Actor | Variant | What reads at play's size |
  |---|---|---|
  | `enemy_wolf` | GW1 (`creatures.js` `wolf`, the hound's bones and the dogs' trot) | a grizzled grey coat, a dark saddle, a heavy ruff, the brush hung low, amber eyes |
  | `enemy_carter` | GW2 (the Rogue in the Redhand's red gone rust) | the iron kettle hat, a knotted cudgel, the carts' rope over his shoulder |
  | `enemy_buyer` | GW3 (the Rogue, a hood of our own: the hooded model's took no repaint and read as a black blob) | an ash-grey hood over an ember-red coat, a fat purse and the clan tallies, the ember rod; casts |
  | `enemy_barnwight` | GW4 (the Skeleton Minion) | the tithe bound round it in straw and twine, pale bone, the tithe-lamp's gold in its eyes; drawn half seen (`renderer.js` `GHOSTLY`, 0.32), its ring kept |
  | `enemy_tallyman` | GW5 (the Skeleton Mage) | a scrivener's skullcap, an ink-grey gown, an iron collar and chain, tally-sticks at the hip; throws a tally-weight on its chain (`Throw`) |
  | `boss_reeves_clerk` | GWB1 (73 px, drawn 1.5× indoors as bosses are) | a black gown in tarnished brass, the reeve's chain hung with brass weights, the ledger chained to his wrist, the notched tally-stick he strikes with |
  | `npc_grandmother_yew` | N36 (`.face.png`, `.fig.png`) | small and bent, a moss-green shawl, bone and red beads, a yew staff with its sprig and berries |
  | `hero_moth` | CP5 (`.face.png`, `.fig.png`, as Maren's) | a slight straw-haired boy in undyed wool and a moth-grey cape, a hazel wand with a moth's wings bound at its tip |
- **The `granary` kit** (`convert.js` `KIT_LOOK.granary`, `barnRun`, `BARN_3D`; `world.js` textures `barn_boards`,
  `barn_straw`, `barn_wall`, `barn_sill`, `barn_sheaf` and the pieces): walls of dark oak weatherboarding standing to the
  crypt's height, an oak post every four tiles, the wall plate and the rafters' feet rising off it into the roof's dark;
  in the bays hay behind a low board, stacked sheaves, the threshers' tools, a slate, a lantern on the wall's beat, and a
  long wall's middle bay a slit of night with dust in it. Broad boards worn pale down each room, straw strewn toward the
  walls. A warm low fill (`BARN_FILL`, `AMB_TINT.granary`), lamp pools at each room's middle and dust over it. The sim's
  pieces: `sheaf` (the Unpaid, a body-length bundle bound at ankle, waist and neck, lying along its wall), `flail`,
  `barn_post` (square oak on a stone pad, capped at the plate's height: braced up into the dark, a row of them read as
  dead trees), `tally_desk` (a dais, the sloped desk and stool, the ledger and candle, the tally rack), `tithe_lamp` (a
  great iron lantern on its chain from a stub of the loft's beam, lit), `lantern`/`brazier` (a lantern on an oak post:
  no open fire in a barn), `cart`.
- **The greenwood kit's new pieces** (`WOOD_3D`): `alder` (the greenwood's trunk in grey bark, as tall as the camera rule
  lets it, `woodHeadroom`), `waymark` (the empire's milestone, its miles cut as tallies, half again a man's height),
  `cart` (the Cult's covered cart: two wheels, a hooped grey tilt with the ember daubed on it; `cart` stays the Vale's
  debris cart on every other kit), `barn_door` (an oak doorpost and lintel, its ledged leaf swung back into the dark, the
  clans' bar snapped by one). The pools: `KIT_LOOK.greenwood.wet = 'ford'` (`world.js` `WET_LOOKS.ford`), black
  water with a pale rim over the moss (a green tint vanished into it).
- **The effects** (`skillfx.js`): the Clerk's mark told (`boss_mark_told`: an amber thread off his stick and a ring closing
  on the member's feet, five notches filling), held (`boss_mark`: a slow-beating ring and the tally's gate over their
  head) and struck off (`bossMark` ended, or the room left: `battle` off); a tallyman's weight (`tally`: a thin dull
  streak, a small burst) and its small mark (`tally_mark`, from `combat` `tally`). The banner's line:
  `bossLine.mark`.
- **The visibility rule** (`visibility.mjs`): the Barn Doors stood 33 % in view, hidden by the lamp post the stairs' brazier
  became in front of the way down (a waymark lamp a man's height). A greenwood `brazier` is now a low lamp, its post cut to
  knee height: 100 % in view; `hfb-f1`, `hfb-f2`, `greenwood-town`, `greenwood` and `granary-f1` have no subject under half.
- **Captured:** the Stage's cast sheet in the Threshing Floor and the wolves in the Alder Carr; the Clerk's mark and the
  five foes' blows (`stage.mjs --show fx`); every room of both floors and each new piece close up (`rig.mjs`). `npm run
  check` passes.

### The story as built (G3)

- **Grandmother Yew** (`content/npcs/grandmother_yew.json`, `yew.ink`, hub `yew_hub`, flag `met_yew`, reads `with_moth`):
  "Grandmother" is the steading's word for her, not kinship. She tells time in grandmothers, never years ("twelve
  grandmothers back" for the Fall), her one device. Knots `yew_arrears_offer` / `_active` / `_turnin`,
  `yew_charcoal_offer` / `_active` / `_turnin`, and three about the wood (the barns, the hedge-callers, Rookstead).
- **Moth** (`moth.json`, `moth.ink`, hub `moth_hub`, flag `met_moth`): Yew's apprentice, not her grandson. He took the
  courtesies (bread and salt) to the Barn's door-stone, found the clans' seal cut and the loft lamp lit, and went up.
  The Clerk's count was short, so he counted Moth, who lies bound in straw bands at the end of a row of sheaves. He asks
  leave of the dead and of places before he does anything ("By your leave"), his device.
- ***Arrears*** (steps `barn`, `clerk`): the Barn's bays have gaps in their rows and drag marks to the doors.
  ***Charcoal and Coin*** (steps `carts`, `nan`): Nan Ruddock lifts the sacking. Under it, a cartload of the grandparents.
  The buyer's coin comes in coal-red wax with a thumbprint, the robes' wax she paid Garrow's men from. She won't drive
  for a contract whose bill lies about its load: the first hint of the Redhand's turn at the Stair (Act VI). Yew takes
  it in: a clan short of grain is selling its grandparents, and the moot at the Antler Stones must hear it (G4).
- **Nan Ruddock** (`kellsrest.ink` `nan_clearing`): canon's Garrow's quartermaster, unchanged. Her Greenwood knots are
  chosen by `afield` (1 out on the land) when the sim binds it, else by the Reeve's Clerk having fallen.
- **The hand-off from Act IV:** Hester's last turn-in, *The Seventh Voice*'s done line and its end card now point west to
  the Cult's carts on the Tithe Road, not up the Pilgrims' Stair (shut until Act V's end since G2).
- **The Journal** (`story.json`): the leads `clerk` and `moth`, `leadsTitle.greenwood`, and `end.greenwood`.
  **The site's words:** `content/sites/hollin_ford_barn.json`.

### The sim as built (G3)

- **The site and its door** (`sites.js`, `outdoor.js`): as above; the door an exit at `GREENWOOD.barn` ([218, 204] as
  G2 built it), the way back out `arrivals.hollin_ford_barn`, up the track.
- **The plan** (`plans.js hollin_ford_barn`): the Mole's two floors' shapes room for room; levels 46–48, 49–50.
- **The dressing** (`world.js`): the `granary` kit (`DRESS`, `PLAN_OB` none, its doorways' lanterns, theme
  `storehouse`). The prop kinds the renderer draws: `alder`, `waymark`, `cart` (the Vale's own `carts` recipe, kept),
  `barn_door` (two, either side of the stairwell's top corners, set with the stairs as the Barrow Door's guardians),
  `barn_post` (two rows, built: `dresslines.js BUILT`), `sheaf` (broken files at the back wall and, low, the near one),
  `flail` and `tithe_lamp` (both walked over: `FLAT_PROPS`; the lamp hangs from the loft's beam over its back third),
  `tally_desk` (a 3 × 2 footprint at the offshoot's back wall). `barn_lamps` are `lantern`s; `pools` is every plan's.
  `dress-audit.mjs`: 0 over a cap, 0 faults (`--clear`), 0 runs (`--lines`).
- **Foes** (`battle.js`): `wolf` (the war-hound's), `carter` (the brute's), `buyer` (the acolyte's), `barnwight` (the
  drowned's, with the body of a family's only melee: HP 46, ATK 8.3), `tallyman` (the gunner's, bolt `tally`; a hit marks
  +15 % taken for 4 s). Families `ford` and `barn` as §3.
- **The Reeve's Clerk** (`mark`): told 1.5 s ahead on whoever has the most HP left, marked 6 s at +40 %, every 10 s, and
  he shoots at whom he's marked (a Shield Wall still turns him). Events: `bossMark { id, by, tid, x, y, coming, wind }`,
  `{ …, landed, t, k }`, `{ …, ended }`; a tallyman's `combat { t: 'tally', id, x, y, secs }`.
  `boss.mjs hollin_ford_barn 50`, 12 seeds: won 12 of 12 in 100–112 s, lowest 60–70 % (median 64 %), one down in one
  fight. His blow (`BOSS_TUNE` 1.35) sits short of where his fights fold (1.44: two wipes in twelve). A 30–50 % median
  isn't reachable by his numbers (the hall boss pass found the same): a fight holds or folds. With a shaman healing, 2
  of 6 won, as the Champion (2/6) and Hesk (2/3) go.
- **Pace** (`pace.mjs`, 3 seeds, with the step): 9.3, 9.9, 9.4 min, median 9.4 (9.5 before the step), no wipes; par 10/15.
- **The contract at 48** (`smoke-test.mjs`) needed **a step at 45**, as 30 and 40 did (`premium.js` `PREMIUM_STEEPEST`
  1.13 a level past 45, 1.10 before). At 1.10 the contract's own party (fighter, rogue, cleric in a common kit at level)
  held a level-51 room 300 s at 48 on three seeds of six (8–12 waves; at 45 a level-48 room held on two of six), and the
  smoke contract failed on its seed. With the step it beats them on six of six in 165–291 s. Same-level fights don't move
  (the lift reads the curve): the right party holds a level-48 room 14–15 waves on six seeds before and after, a lone
  hero is down in 11–17 s, the Clerk's fights are as above. `roomlv.mjs` (tavern hires), nine seeds, a level-51 room at
  48: before beaten on six in 141–297 s, after on seven in 180–293 s; same level 14–15 waves both.
- **The people and chapters**: `moth` (shaman, `hero_moth`, perks Deep Drinker and Field Medic); `grandmother_yew`
  (`npc_grandmother_yew`) at Rookstead's hub as Fane stands; `nan_ruddock` `afield` at [166, 193], up the clearing's
  track outside the carts' arena once *Arrears* is done (`npcs.js placeAfield`; Ink reads `afield`). *Arrears* pays at
  49 (the Clerk falls at 50). The camp `charcoal_carts`: carters and a buyer at 48, family `ford`.

## 5. Balance

The contract has been held to 45. Each band is measured before it's built on: `roomlv.mjs` at 48, 51, 54, 57 and 60;
`boss.mjs` on each hall; `pace.mjs` on each site. The curve may want a step at 45, as it had at 30 and 40
(new-dungeons-plan §9).

## 6. The steps

| Step | What | State |
|---|---|---|
| G1 | Canon (world doc v1.82), GDD v1.167, this sheet | **Done** (2026-11-28) |
| G2 | The land opens (§4) | **Done** (2026-11-28): measured below |
| G3 | Hollin Ford Barn (46–50): the `granary` kit, the plan, the families, the Reeve's Clerk, Moth, *Arrears*, *Charcoal and Coin*; the contract at 48 (§4a) | **Done** (2026-11-28) |
| G4 | The Tally-House (51–55): the counting look's floors, the Abacus Floor's beads, the Tally, Thane Ivo, *The Moot of Antlers*, *The Tally*; the contract at 51, 54 | |
| G5 | The Root Granary (56–60): the forest floor made a band floor, the `rootvault` kit, the Green Warden, the Tithe-Reeve and his cages, *The Thornway*, *Paid in Full*, Act V's end; the contract at 57, 60 | |
| G6 | The First Barn, the Greenwood's Chronicle set, the side work, the spawn points | |
| G7 | The Unpaid, the region boss | |
| G8 | The Greenwood's art pass: the models, the town in 3D, critic passes | |
