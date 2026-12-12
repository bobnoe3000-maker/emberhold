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

## 4b. The barn on the land (G3b; the owner, 2026-11-29: "Arrears quest.. says go to barn, there is no barn building on the overland and the dungeon is the forest map, which i like. How to make this consistent" → "Ok go ahead")

- **The barn stands on the overland:** the empire's tithe barn (`buildkit.js` `tithebarn`, the greenwood town set's
  `greenwood_tithebarn_1`), long and high-roofed, its great doors shut under the clans' seal, past the fen south of the
  ford at about [222, 214]. It's seen from the road and not entered: the fen and the carr stand between. The
  "Hollin Ford Barn" label goes on it.
- **The way in moves** to where the cart track leaves the Tithe Road on the ford's east bank, about [208, 178], marked
  by the reeve's waymark stone and the cart ruts: the track into the alders is floor 1.
- **Floor 1 ends at the barn's front:** the Barn Doors room draws the barn's gable end at its back, the great doors open
  where the stair arch stood; the way on goes through them. **The Ford** room gets the river's shallows.
- **The words:** *Arrears*' journal and Grandmother Yew's directions say: cross at Hollin Ford, take the cart track
  south through the alder carr to the barn doors.

### Art as built (G3b)

- **The barn on the land** (`buildkit.js` `tithebarn`, town.json `greenwood_tithebarn_1`, baked into `town-greenwood`;
  footprint [-12.2, -5, 12.38, 8.5]): 23 tiles long, its ridge higher than any house in the wood. Weathered oak
  weatherboarding (a new texture kind, `weather`: horizontal lapped boards) on a tall footing of the empire's stone, an
  oak post at every bay, a steep roof of the empire's stone slates gone green along their courses (not the clans' turf).
  A wagon porch (a midstrey) off its long south face, its doors barred. The great doors are in its east gable, shut, with
  the clans' bar across them in iron staples, their ochre ring and green band, a red wax seal on a cord, and a stag's
  antlers over them. A lantern either side of the doors (dress: the footprint stays the barn's). It stands in 3D as the
  set's other pieces do (world.js `kitPiece`). At dusk it was a black block, so the converter now puts a warm light by
  its doors at night (`convert.js`, `greenwood_tithebarn_1`).
- **The Barn Doors** (`convert.js` `barnGable`, world.js `bgable`): the barn's gable end stands in the down arch's place,
  12 units across, weatherboarded on a stone footing. It has corner posts, a tie beam, bargeboards and a course of slates
  going back into the gloom. The sim's two `barn_door`s are its doorway, dark inside with the barn's lamps far in, and
  their inner edge glows the way down's violet (GDD §3.1, as an arch's). Each plank stands as high as what lies behind it
  on the camera's line allows (`woodHeadroom` plus a body's height). Where the hall to the Alder Carr runs in behind its
  west end, the boarding is broken down to a stub. With the stairs at the room's back (the sim's `stair_back`) the solid
  gable ships. The fallback, the open cruck frame over a skirt of boards, is only drawn when there's room floor behind
  the way down.
- **The Ford** (`convert.js` `fordRiver`): the slow river crosses the glade north to south, 5 units wide and meandering.
  It's the wet look's peat-dark sheet over the Tithe Road's flags (a ford: walked through), and for six units into the
  wood it's cut through the bank at the glade's level, until the mist closes over it. The wood keeps off it. Renderer
  only. Round 1 sank it as the channels' deep water, which drew blue boxes (Luminati's water): it's the shallow sheet now.
- **The overland's doors lit:** the Tally-House's portico gets its night light too (G4).
- **Found on the way:** every greenwood floor (Hollin Ford's floor 1, the Root Granary's) built its whole dressing twice.
  The wood's trim was pushed as a sprite twice (`convert.js`, the `!inside && trim` branch), so 176 trunks drew where 88
  stand. Each piece is built once now. With the duplicates gone, the no-lined-up rule (§4.6) saw runs they had hidden:
  ferns and the banks' lips along a straight glade edge. Their jitter is a unit now, and `unline` thins any run left
  (`dresslines.js` `lineRuns`).
- **Measured** (`visibility.mjs`, with the gable, the barn, the river and every piece of G4–G7 in): 0 of 76 subjects
  under half in view on nine maps: `hfb-f1` 8, `hfb-f2` 7, `greenwood` 14, `greenwood-town` 8, `tally-f1` 8, `tally-f2` 7,
  `granary-f1` 9, `granary-f2` 7, `firstbarn-f1` 8. The audits (`visibility.mjs`, `pathing.mjs`) gain `tally-f1`,
  `tally-f2`, `granary-f2` and `firstbarn-f1`. `test/dresslines.test.mjs` finds no runs on any floor.

### The story as built (G3b)

- *Arrears*' step `barn` (`content/quests/ch5_arrears.json`): "Go east on the Tithe Road and cross at Hollin Ford. The
  dungeon is the cart track south off the east bank: through the alder carr to the barn doors, and in." Label "Inside the
  barn at Hollin Ford".
- Yew (`yew.ink`): the offer says the barn stands past the fen, seen from the road and not reached from it; the accept
  and `yew_arrears_active` give the way (the reeve's waymark on the east bank, the cart track, the ruts through the carr
  to the doors); her greet and turn-in say "the cart track", not "the ford". The Journal's leads `clerk` and `moth` and
  the site's summary say the same. Moth's lines (the door-stone, the lamp seen from the causeway) already fit.
- Canon: world doc v1.83 §3.8, the Hollin Ford Barn bullet.

### The sim as built (G3b)

- **The overland** (`outdoor.js`): `GREENWOOD.barn` is the way in now, [208, 178], the cart track's mouth off the Tithe
  Road on the ford's east bank (its exit there; the arrival `hollin_ford_barn` back up the track toward the road). The barn
  itself is `GREENWOOD.tithebarn`, [224, 200] (moved up from [222, 214] so it reads from the road), `put(o,
  'greenwood_tithebarn_1', …)`: blocked, not a door, the "Hollin Ford Barn" label on it. As baked its great doors are on
  its east gable (+x): the camera sees a piece's +x and +y faces only, so they face east, in view from the road (the
  coordinator: kept as baked). A fen pool moved to [211, 190] between the track's mouth and the barn.
- **Floor 1's stairs at the Barn Doors' back wall:** a dress token `stair_back` (world.js placeStairsDown) puts the well
  flush against a descent room's back (north) wall on its axis; the Barn Doors' well now x 160–166, y 180–186, its
  `barn_door`s at its top corners. Keep-clear 0 faults on 6 seeds; `visibility.mjs hfb-f1 greenwood`: 0 under half.

## 4c. What G4 builds: the Tally-House (51–55)

**The site:** `tally_house`, base 51, `perFloor: 3`, two floors, `span: 5`, `band: true`, families `['tally', 'abacus']`,
`bosses: { 2: 'the_tally' }`. Its door on the Tithe Road at `GREENWOOD.tally`: the empire's counting-house, stone, its
door on the road (a building on the overland, `greenwood_tallyhouse_1`, the door its own as the Seventh Tower's is).

**Floor 1, the Counting-House** (51–53, the `quota` kit with the counting look):

| id | Name | Role | lv | Dressing |
|---|---|---|---|---|
| `the_tally_gate` | The Tally Gate | entrance | 0 | `ledgers`, `lanterns`, `stair_up` |
| `the_counting_hall` | The Counting Hall | room | 0 | `desks`, `ledgers`, `tally_racks` |
| `the_ledger_store` | The Ledger Store | offshoot | 1 | `ledgers`, `tally_racks`, `chest` |
| `the_scriveners_room` | The Scriveners' Room | room | 1 | `desks`, `lanterns` |
| `the_bead_stair` | The Bead Stair | descent | 2 | `ledgers`, `stair_down` |

**Floor 2, the Abacus Floor** (54–55, the `quota` kit, the abacus's pieces):

| id | Name | Role | lv | Dressing |
|---|---|---|---|---|
| `the_stair_foot` | The Stair Foot | entrance | 3 | `lanterns`, `stair_up` |
| `the_bead_rows` | The Bead Rows | room | 3 | `abacus_rails`, `bead_heaps` |
| `the_clerks_benches` | The Clerks' Benches | room | 4 | `desks`, `ledgers`, `abacus_rails` |
| `the_reckoning_chest` | The Reckoning Chest | offshoot | 4 | `bead_heaps`, `chest` |
| `the_great_frame` | The Great Frame | end | 4 | `great_frame`, `abacus_rails`; boss `the_tally` |

Props: `tally_rack`, `abacus_rail` (a rail of stone beads the size of fists along a wall), `bead_heap`, `great_frame`
(the hall's abacus, wall-high, its beads moving: the set piece).

**Foes:** families `tally` (tallyman, barn-wight · buyer · elite tallyman) and `abacus` (tallyman · buyer · elite
tallyman). No new kinds.

**The boss** `the_tally`: the count itself, kept by the great frame and the clerk chained to it (an Ashbound reckoner,
`like` the Reeve's Clerk, bigger). Mechanic **`beads`**: every 9 s a bead slides on the great frame (told 1.5 s:
`bossBeads` with `coming`), and a tallyman steps out of the frame's foot for it, at most 4 alive. Heirloom
`the_last_bead`. Tuned to the boss contract.

**People and chapters:**
- `thane_ivo` at the Antler Stones (`GREENWOOD.stones`), the Antlers' thane, who "would burn the Tally-House with the
  tallymen in it".
- `ch5_moot_of_antlers` (50–53), Grandmother Yew → Thane Ivo: go to the Antler Stones; the moot is broken up by the
  Cult's carters and thorn-wardens (a stand at the Stones, `antler_moot`, as Brine Cross is); then talk to Ivo.
- `ch5_the_tally` (53–55), Thane Ivo: the Tally falls.
- Contract at 51 and 54.

### Art as built (G4)

- **The counting look on both floors** (`KIT_LOOK.quota`, the Assay's counting house): pale dressed stone under its
  cornice, ledger presses and tally boards between the pilasters, the clerks' desks chained to the floor. The pilasters'
  lamps go on the wall's beat now (`beats`), not every other pier: on the Abacus Floor's long walls the old rule set four
  in a row (§4.6). A bay where the sim's own piece stands against the wall is left bare (`WALL_HELD`), so the rails and
  the frame aren't hidden behind a bookcase.
- **The pieces** (`COUNT_3D`, world.js `ctrack`, `cabacus`, `cbeads`, `cframe`):
  - `tally_rack`: an oak rack of notched sticks on three shelves, bundles hung under them, one sealed in red wax.
  - `abacus_rail`: two iron rods on oak brackets, nine stone beads the size of fists on each, slid into their counts.
  - `bead_heap`: beads fallen off a rail, with its broken rod.
  - `great_frame`: the hall's abacus, the set piece. It's under the cornice, five units wide (wider than its 7 × 3
    footprint along the wall; the bays either side are left bare for it): oak uprights on stone plinths, six iron rails
    of beads, and the empire's tally cut in its beam. A dark lamplit way at its foot is the tallymen's door. **Its beads
    move** (world.js `stepAbacus`, an instanced mesh): one slides every 2.4–4.6 s, and one each time the Tally moves a
    bead (`bossBeads` landed; hybrid.js hands the count). Round 1: ten beads to a rail at 0.19 under the face's light
    read as a wall of white stone, so it's nine at 0.15 now, a greyer stone and a dimmer light.
- **The Tally** (`boss_the_tally`, variant GWB2, 73 px): the Reeve's Clerk's kind grown grand. A tall reckoner's cap with
  a stone bead at its crown, a collar with the great chain to the frame down his back, a string of stone beads over his
  breast, and the frame's iron pointer-rod; the ledger in his other hand. (`props.js` `reckoncap`, `beadchain`,
  `reckonrod`.)
- **Thane Ivo** (`npc_thane_ivo`, N37, `.face.png`, `.fig.png`): a big auburn-bearded man (face `thane_ivo`) in a
  deerskin hood with the stag's antlers standing off it (`antlerhood`), the moot-horn at his hip (`moothorn`), the
  Barbarian's great axe, and the clans' ochre and green. Round 1: an ochre band round the hood's edge stood off him as a
  hoop round his shoulders; it's gone.
- **The effects** (`skillfx.js`): `boss_beads_told` (an amber thread up the frame from its foot to the rail, a tick of
  light there, and the foot's way ringed, closing as the bead comes) and `boss_beads` (a clack of light where it lands, a
  ring thrown out at the foot, a puff of the frame's dust when a tallyman steps out). The banner's line is `bossLine.beads`.
- **The moot's stand** (`renderer.js` `STAND_LINES`): each stand has its own banners now. Brine Cross keeps its own; the
  Antler Stones' held banner is Thane Ivo's horn and the carters and wardens going back into the trees (the story
  agent's lines).
- **The building on the land** (`buildkit.js` `tallyhouse`, `greenwood_tallyhouse_1`, footprint [-6.9, -6.9, 6.9, 7.5]):
  two storeys of the empire's pale dressed stone under a cornice and a hipped slate roof, quoins, small barred windows
  (dark but one lamp in the upper: the Cult's clerks at the count), soot over the lower windows' heads. Its portico has
  two square piers and a frieze carved as an abacus rail of beads, with the tally's gate cut in a panel over the door.
  The door faces the road (+y).

### The story as built (G4)

- **Thane Ivo** (`content/npcs/thane_ivo.json`, `ivo.ink`, hub `ivo_hub`, flag `met_ivo`, reads `with_moth`): thane of the
  Antlers, Rookstead's clan, who keep the Stones. Short, blunt, asks you things; says what he'd burn and doesn't (his one
  device). Knots `ivo_moot_wait` (while the moot sits), `ivo_moot_turnin`, `ivo_tally_offer` / `_active` / `_turnin`, and
  three about the wood (the Antlers, the moot, the thorn-wardens).
- ***The Moot of Antlers*** (Yew's `yew_moot_offer` / `_active`, Ivo's turn-in; step `moot`, the stand `antler_moot`,
  flag `moot_held`): the carters and thorn-wardens come up the east track to count the moot; the Stones held, Ivo blows
  the moot-horn, and **the Otters' thane** (Hollin Ford's clan) stands up and says it was his barn: two winters short,
  "only waiting anyway". The moot sentences him to carry them all home himself.
- ***The Tally*** (Ivo's; steps `house`, `tally`): the great frame's plate sends the count west to the Tithe-Reeve. The
  Tally's heirloom **The Last Bead**: *"The last soul on the count. It was still sliding when the frame stopped."*
- **The site's words:** `content/sites/tally_house.json`. The Journal's leads `moot`, `thetally`.

### The sim as built (G4)

- **The site and its door:** `tally_house` as above, `dress: ['quota', 'quota']`. On the overland `greenwood_tallyhouse_1`
  at `GREENWOOD.tallyhouse` [124, 136] just north of the Tithe Road, its portico south; the door `GREENWOOD.tally` is
  [124, 143] (not [124, 148]: that's the road's middle, and walking the road west would have taken it), its exit off the
  road's own tiles, the arrival `tally_house` on the road.
- **The plan** (`plans.js tally_house`): the Mole's shapes room for room, levels 51–53, 54–55. The new props and recipes
  (`world.js`): `tally_racks` → `tally_rack` (two at the back wall clear of the doorways), `abacus_rails` → `abacus_rail`
  (three at the back wall at their own steps; two with the frame), `bead_heaps` → `bead_heap`, `great_frame` →
  `great_frame` (7 × 3 on the last hall's back wall, its **west third**: the middle is the doorway in). `desks`, `ledgers`,
  `lanterns` are the existing recipes. Audits 0 / 0 / 0.
- **Foes:** families `tally` and `abacus` as §3 (a tallyman in a melee slot is still ranged); the stand's `moot` (carter,
  thorn-warden · buyer · elite thorn-warden). **`thornwarden`** (the warrior's body, the brute's blow) and **`boar`** (the
  war-hound's, heavier) came in with G4, the moot needing the wardens; thorn-wardens are undead in every family (canon).
- **The Tally** (`beads`): every 9 s a bead, told 1.5 s at the frame's foot, then a tallyman out of it, four of his up
  at most. Events `bossBeads { id, by, x, y, coming: true, wind, n }` and `{ …, landed: true, tid, n }` (tid null when
  four are up). He targets as a ranged foe does: with the Clerk's 1.35 blow he shot the cleric down in the first seconds,
  so his blow is lower (atk 1.8, `BOSS_TUNE` 0.9). `boss.mjs tally_house 55`, 24 seeds: won 22, 109–146 s (one 267 s),
  lowest 59–68 % on the rest; two wipes (68 and 119 s). A lower blow wiped as often (the folds are where the four
  clerks stand, not his blow). With a shaman healing 1 of 6.
- **Thane Ivo** (`npcs.js`, `afield` at [86, 42] up the track east of the Stones, after *Charcoal and Coin*; no spot in
  town: `placeNpcs` skips one with no spots). **The stand** `antler_moot` at the Stones, level 51, eight waves up the east
  track, the Antlers (makeCompany's fighter, rogue, cleric) beside the company, flag `moot_held`. The chapters as §3,
  their step ids the story's (`moot`; `house`, `tally`).
- **Pace:** median 8.8 min, no wipes; par 9/14.
- **The curve:** the contract's three-up room at 51–60 beat the right party on only 4–5 seeds of 6 at 1.13 (it held 11–12
  waves on the rest; the smoke seed's level-57 room at 54 by 296 s of 300, its level-63 room at 60 not at all). Three up
  is 1.13³ a stat at every level past 48, but the straight-line parts under the compounding (the foes' `scale`, the
  heroes' own growth) close the gap a little each level and the band's margin had gone. **A step past 50:**
  `premium.js` `PREMIUM_WOOD` 1.19. three up, six seeds a level, 51 to 60: before beaten 5, 5, 4, 3, 4, 6, 4, 5, 6, 4 of 6 (46 of 60);
  after 6 at every level but 60's 5 (59 of 60). `roomlv.mjs` (tavern hires, 3 seeds): same-level rooms at 51, 54, 57, 60 unchanged (one seed at 51 259 → 288 s);
  three up beaten sooner (51: 41–89 s → 52–103; 57: 58–104 → 40–149; 60: 64–153 → 37–86). Every hall's boss is unchanged
  (the lift reads the curve). Smoke: L51 same 15w ×2, up 4w @109 s; L54 15w ×2, up 6w @175 s.

## 4d. What G5 builds: the Root Granary (56–60) and Act V's end

**The site:** `root_granary` un-parked: base 56, `perFloor: 3`, two floors, `span: 5`, `band: true`, families
`['thornway', 'rootvault']`, `bosses: { 1: 'green_warden', 2: 'tithe_reeve' }`. Its door under the oldest oak at the
Tithe Road's end (`GREENWOOD.granary`). (Stood on the land 2026-12-12, the owner: "The root granery has no visible entrance": the floor's `wgate` at 1.2, the great oak over it, walled behind: `outdoor.js` GRANARY_DOOR, `convert.js`; GDD v1.179.)

**Floor 1, the Tithe Road** (56–58): the prototype made a band floor, as new-dungeons-plan §4.3 has it: the Great Oaks'
foes thorn-wardens and wolves; the Falls a level up; **the Granary Door** `descent`, with **the Green Warden**.

**Floor 2, the Root Vault** (59–60), a new `rootvault` kit (the crypt kit's vault and arcade, oak roots through its walls
and floor, root curtains, earth falls):

| id | Name | Role | lv | Dressing |
|---|---|---|---|---|
| `under_the_oak` | Under the Oak | entrance | 3 | `roots`, `lanterns`, `stair_up` |
| `the_sheaf_rows` | The Sheaf Rows | room | 3 | `sheaves`, `roots`, `barn_lamps` |
| `the_reeves_desk_vault` | The Reeve's Desk | offshoot | 4 | `tally_desk`, `ledgers`, `chest` |
| `the_root_arcade` | The Root Arcade | room | 3 | `roots`, `root_curtains` |
| `the_lamp_hall` | The Lamp Hall | end | 4 | `great_lamp`, `soul_cages`, `roots`; boss `tithe_reeve` |

**New kinds:** `thornwarden` (the wood's own: a figure of bark and thorn, melee, the elite), `boar` (the quadruped).
Families `thornway` (thorn-warden, wolf, boar · elite thorn-warden) and `rootvault` (barn-wight, tallyman · elite
barn-wight).

**The bosses:**
- `green_warden` (floor 1): **`roots`**, every 8 s three rings on members' ground (told 1.6 s, `bossRoots`), then anyone
  in one is rooted 2.5 s (GDD v1.55's root status). Heirloom `the_wardens_thorn`.
- `tithe_reeve` (floor 2): **`arrears`**, four soul-cages round the hall's edge, a shield on him for each one shut (each
  cuts the damage he takes by 20 %); a member standing at a cage 2 s opens it (`bossCage`) and a shield goes. Beaten, his
  light goes out and the company breaks the great lamp: `ch5_paid_in_full` done, **Act V's end**, the Heights open.
  Heirloom `paid_in_full`.

**People and chapters:** `ch5_the_thornway` (55–57, Grandmother Yew: the Green Warden falls); `ch5_paid_in_full`
(57–60, Grandmother Yew: the Tithe-Reeve falls; Act V's end card). Contract at 57 and 60.

### Art as built (G5)

- **The `rootvault` kit** (`KIT_LOOK.rootvault`; legend `ӛ` `ӝ`, world.js `root_earth`): the crypt's vault and arcade.
  Its slabs are heaved up by the roots, with the earth showing through them toward the walls (a pass by the distance to
  the wall). Its walls are the crypt's ashlar under the arcade (`rootcrypt`, cryptRun), and `rootRun` adds the oldest
  oak's roots through the arcade: out of the wall high up, down a pier and over the plinth into the floor (`vwroot`),
  one every 2.5 tiles on the wall's beat, and on a long wall an earth fall where the vault has given (`vfall`). The fill
  is warm and low (`ROOT_FILL`, `AMB_TINT.rootvault`). Round 1 drew the roots in the bark's own dark, and they were lost
  on the crypt's stone: they're an oak root's pale grey-brown now, half again as thick. The falls in the wood's moss read
  as glowing green mounds, so they're in the vault's own earth now.
- **The pieces** (`ROOT_3D`, which is the barn's `BARN_3D` plus these four):
  - `root`: a great root heaved up out of the floor in an arch and down again, rootlets off it, the slabs it broke tipped.
  - `root_curtain`: roots hanging from the vault between the arches to the floor, earth caught in them.
  - `great_lamp`: the tithe-lamp, twice a man's height, hung on four chains from the vault, its glass gold, a ring of iron
    spikes round its crown, its own light and halo. It's a sprite of its own, lit or broken: when the Tithe-Reeve falls
    (sim `lampBroken`, `state.lampsBroken` holds `great_lamp`), hybrid.js hands it out broken: the glass dark, its shards
    and the spilled oil on the slabs under it, no halo. A floor converted after it broke has no light from it either
    (`o.lampsOut`). Until the party leaves the room, the light of the moment it broke still stands.
  - `soul_cage`: an iron gibbet-cage on its post and foot, a body bound as a sheaf inside, and the faint gold of whoever
    is in it.
- **The figures** (variants GW6, GW7, GWB3, GWB4; baked, `models.mjs`):
  - `enemy_boar` (`creatures.js` `boar`, on the hound's bones and the dogs' trot): a dark bristled hump, a crest of long
    bristles down the spine, white tusks low in front, a small eye catching the light. Round 1: half its flank tufts
    grizzled read as a piebald's patches, so only one in four is now.
  - `enemy_thornwarden`: canon's reeves' door-warden, Ashbound, the wood grown over him. A legion's helm half swallowed in
    bark with briar thorns standing out of it and a sprig of leaves where the plume was (`thornhelm`); bark plates over
    the cuirass with moss and ivy (`barkplate`); his spear gone to a briar stem (`thornspear`); the wood's green in his
    eyes. The elite ("gone to holly") is the same figure, marked by its ring.
  - `boss_green_warden`: the thorn-warden under two great branches like a stag's, leafed and hung with mistletoe
    (`wardencrown`), a mantle of moss and fern to the knee (`mossmantle`). Round 1: in a bright moss it read as a green
    dress, so it's darker and shorter now.
  - `boss_tithe_reeve`: the empire's collector bound to his ledger. A broad black hat with the tithe's seal (`reevehat`),
    a long purple-black coat edged in tarnished gold (`reevecoat`), the reeve's chain, the great ledger chained to his
    wrist (`greatledger`), and the reeve's hook (`reevehook`).
- **The effects** (`skillfx.js`): `boss_roots_told` (each ring the sim marks, `bossRoots` coming `rings`, in the wood's
  green, its rim thickening and thorny shoots pricking up round it) and `boss_roots` (the roots burst up out of each ring
  as it lands, the ring flaring). `boss_cage` (a cage opened, `bossCage` `opened`: its bars spring out, a soul goes up in
  the great lamp's gold, and a ring round the Tithe-Reeve breaks). Teague's `bossCage` keeps its own banner. The banner
  lines are `bossLine.roots` and `arrears`.

### The story as built (G5)

- ***The Thornway*** (`yew_thornway_offer` / `_active` / `_turnin`; step `warden`): thorn-wardens are the reeves'
  door-wardens, Ashbound set at the granary doors to "admit the reeve, and the carts to the works", the wood grown
  through them; the Green Warden is the oldest, and let the Cult's carts in because they were carts. Heirloom **The
  Warden's Thorn**: *"Broken off the Warden at the Granary Door. It's still putting out leaves."*
- ***Paid in Full*** (`yew_paid_offer` / `_active` / `_turnin`; steps `vault`, `reeve`): the Reeve lit the great lamp with
  a spark taken off a Cult buyer, entered the buyer as owing, and loaded the Cult's carts himself. His cages hold the
  living he collected. A few carts got out north first: too few to keep a flame. Heirloom **Quittance** (id
  `paid_in_full`; the name is the chapter's): *"The Reeve's last page, every line struck through. The wood owes
  nothing."* The end card `story.json` `end.greenwood`, "Act V is done", ends "The Pale Heights are open."
- **Moth** follows it by its bosses (`boss_the_tally`, `boss_green_warden`, `boss_tithe_reeve`), and after it asks to go
  north (`moth_after`). His great-great-grandmother Sloe is in the Root Granary; Yew counts her twelve grandmothers back.
- **The site's words:** `content/sites/root_granary.json` (56–60, two floors). Leads `greenwarden`, `tithereeve`.

### The sim as built (G5)

- **The site:** `root_granary` un-parked, `dress: ['greenwood', 'rootvault']`, its door at `GREENWOOD.granary` (an exit
  under the oak, the arrival on the Thornway). Floor 1 is the prototype's five glades as written (the Falls and the
  Arcade a level up, the Granary Door the descent with `stair_down`, the Green Warden in it), foes `thornway`; with the
  kit set the greenwood kit's own furniture goes in first, as Hollin Ford's does. Floor 2 the Mole's floor-2 shape.
- **The `rootvault` kit** (`world.js DRESS`, the crypt's rooms; `PLAN_THEME` crypt, its doorways' lanterns): recipes
  `roots` → prop **`root`**, `root_curtains` → **`root_curtain`**, `great_lamp` → **`great_lamp`** (hung, walked under:
  FLAT_PROPS), `soul_cages` → **`soul_cage`** (four round the Lamp Hall's edge). `sheaves`, `barn_lamps`, `tally_desk`,
  `ledgers`, `lanterns` are G3's and the quota's. Audits 0 / 0 / 0.
- **Families** `thornway` (thorn-warden, wolf · boar, wolf · elite thorn-warden) and `rootvault` as §3.
- **The Green Warden** (`roots`): every 8 s three rings 1.8 across on the company's feet (made up to three about the
  hall), told 1.6 s (`tell` kind `roots`; `bossRoots { id, by, x, y, coming: true, wind, rings }`), then whoever's still
  in one is rooted 2.5 s (`bossRoots { …, landed: true, tids }` a ring): their feet held, blows still struck; the hero
  you steer too (`slowAt`). The AI steps out of a ring it's seen. `boss.mjs root_granary 58 --floor 1`, 12 seeds: won 12,
  108–130 s, lowest 57–66 %, roots holding someone in about half the rings (`BOSS_TUNE` 1.9, his folds at 2.2).
- **The Tithe-Reeve** (`arrears`): four soul-cages (world.js `soul_cage`), a shield on him for each one shut, each 20 %
  off what he takes; a member within 1.8 of a shut cage 2 s opens it (`bossCage { id: 'tithe_reeve', by, x, y, cages,
  left }` at the start, `{ …, opened: true, left }` each). The rogue (else a companion who isn't the healer) goes to open
  them (`battle.js cageRun`). He carries the **great lamp** (`lamps.js great_lamp`, 18 souls): it breaks with him.
  `boss.mjs root_granary 60 --floor 2`, 12 seeds: won 12, 146–166 s, lowest 55–71 %, all four cages opened each fight;
  with a shaman 5 of 6 (lowest 29–55 %). (hp 75, `BOSS_TUNE` 1.22: at 1.75 his first blows wiped 2 of 12 in 17–33 s.)
- **Act V's end:** *The Thornway* (`warden`) and *Paid in Full* (`vault`, `reeve`), rewards as the story wrote them;
  `LANDS.heights.opens` is `ch5_paid_in_full` (test/root-granary.test.mjs walks Act V's six chapters and the crossroads
  offers the Heights only after the last).
- **Pace:** median 11.0 min, no wipes; par 11/16. **The contract** at 57 and 60 (smoke): same level 15w ×4; three up
  beaten at 139 s and 204 s.

### Floor 1's own shape (as built, 2026-12-02: the final critic pass)

[art-critic-pass-final.md](./art-critic-pass-final.md) (`greenwood-twins.jpg`): the Root Granary opened on Hollin Ford
Barn's room. **Why they were twins:** neither a seed nor the generator. Both floor 1s were authored in plans.js on the
same band-of-five template (the Mole's floor-1 shape, which a dozen floors share), room for room: every space's rectangle
the same. level.js `planLevel` lays a plan's spaces down as written, centred by their extent, so the two built the same
cells; the seed moves only the dressing. Both are in the `greenwood` kit, and convert.js `woodDress` hashes the wood by
the tile and the room's index, so the same glades got the same trees, banks and shafts. The two first fights differed in
1.6 % of the frame (pixels more than 48 apart in a channel).

**The fix, at the cause:** floor 1 has its own plan now, the Tithe Road's last mile as the road runs: ruled straight west
to east through three glades, the Great Oaks long down the road, the Falls up off its north side, and the Granary Door
under the road's end, reached from the Great Oaks and from the Arcade.

| id | Name | Role | Box (x, y, w × h) | lv | Joined to |
|---|---|---|---|---|---|
| `the_tithe_road` | The Tithe Road | entrance | 0, 39, 36 × 28 | 0 | the Great Oaks (east) |
| `the_great_oaks` | The Great Oaks | room | 46, 36, 58 × 34 | 0 | the road both ways, the Falls (north), the Granary Door (south) |
| `the_falls` | The Falls | offshoot | 62, 4, 24 × 22 | 1 | the Great Oaks |
| `the_arcade` | The Arcade | room | 114, 35, 32 × 36 | 1 | the Great Oaks (west), the Granary Door (south) |
| `the_granary_door` | The Granary Door | descent | 86, 84, 46 × 40 | 2 | the Great Oaks and the Arcade (north); the Green Warden |

- **Shaped by the set pieces** (convert.js, unchanged): the falls stand past their glade's north-west corner and the
  arcade along its glade's back, so nothing lies north-west of either. The gateway stands on the door's west side and
  reaches about ten units west, so only wood lies there, and the Great Oaks' near edge is 35 tiles up its line of sight.
- **Why the door has two ways in:** a room's gate is won in the rooms one ring nearer the entrance (world.js `gatesOf`).
  Hung off the Arcade alone, the door was three rings in. The company had to win two gates on floor 1, at 10 waves
  each: pace.mjs 12.5 min and 41 waves against 11.2 and 35. Off the Great Oaks as well, the door is two rings in, and
  the Great Oaks win both gates, as before.
- **Dressing:** each glade's as before. The door's `chest` comes before its fallen blocks, so it finds its edge on every
  seed (it missed on one of the five tested).
- **Measured** (before → after):
  - pace.mjs, 6 seeds: median 11.2 → 10.8 min, 35 → 34 waves, 0 wipes; Hollin Ford 9.4 and the Tally-House 9.0 for the band.
  - `boss.mjs root_granary 58 --floor 1`, 12 seeds: won 12 → 12, 108–130 → 104–128 s, lowest 57–66 → 60–68 %.
  - Dress audits: 0 over a cap, 0 in the way, 0 lined up.
  - `visibility.mjs granary-f1`: 0 under half in view, lowest 0.83 → 1.0.
  - `pathing.mjs granary-f1`: 0 walked over; through 343 → 344; invisible 18 → 48, the wood's knee-high banks along
    the longer straight edges.
  - The first fight against Hollin Ford's: 1.6 → 9.5 % of the frame more than 48 apart, 4.8 → 27.9 % more than 24 apart.
  - The ground as built, lined up on the entrance: all of it → 40 % in common.
- **Test:** test/root-granary.test.mjs. No glade in a Barn glade's box, the first fights a different size, joined
  another way, under 60 % of the ground in common, and no two Greenwood floors in one kit share a shape.
- **Sheet:** [granary-own.jpg](img/final-critic/granary-own.jpg). Hollin Ford's first fight, the Great Oaks before
  and after, the Granary Door after, and the two floors top-down.
- **Left alone:** floor 2 is still the Mole's floor-2 shape, as Hollin Ford's floor 2 is, but it's drawn in the
  `rootvault` kit, not the barn's `granary`.

## 4e. What G6 and G7 build: the First Barn, the side work, the Unpaid

- **The Greenwood's Chronicle set** (`lore.js`, as the Tidemark's): eight fragments `frag_green_*`, two a floor in the
  three band dungeons' floors (chest, shrine or boss), the set opening **the First Barn**.
- **The First Barn** (`first_barn`, secret, 60): one floor on the `granary` kit, the oldest and plainest barn, where the
  first tithe was taken and a hedge-caller is buried; no boss; its keepsake (`the_first_tally`... its name the story's).
  Its door hidden in the wood's south-west (`GREENWOOD.firstbarn`), shown once the set is whole.
- **Side work:** Rookstead's board jobs (as the other towns'); **Lirien** at the Antler Stones once Act V is done; Moth's
  companion quests (as Maren's three).
- **Spawn points** (`camps.js`), four, one a band: `gw_wolves` (46, north of the ford), `charcoal_carts` (48, built),
  `gw_boars` (52, the glades west of the Tally-House), `gw_thorns` (57, on the Thornway).
- **The Unpaid** (`ring.js`, region boss): from 55 once *Paid in Full* is done, its window at :15 (not taken), at the
  Charcoal Clearing. The Root Granary's host as one, a great figure of bound sheaves; beaten, not killed: it lies down.
  Tells as the other rings' (rows of the dead rise in lanes; a sweep of the reeve's hook); heirloom `the_unpaids_due`
  (name the story's). `regionboss.mjs --boss the_unpaid` at 55.

### Art as built (G6, G7)

- **The First Barn** (`KIT_LOOK.firstbarn`, `SITE_KIT.first_barn`; legend `ե` `զ` `է` `ը`, world.js `barn_old_*`): the
  granary kit older and plainer. Its boards and weatherboarding have gone black and the straw grey. Its walls are the
  inn's height (`oldbarn`: you stoop under its loft), with the plate low. It has no slit of night and no slates; its bays
  hold hay, the first year's sheaves and the threshers' tools, with a lantern on every third. Its light is dimmer and
  later.
- **Lirien** (`npc_lirien`, N38, `.face.png`, `.fig.png`): tall and slight, an elf's pointed ears (the face kit's
  `ears: 'pointed'`), long hair gone silver-grey, a travel-worn grey-green coat over pale wool, nothing in her hands.
- **The Unpaid** (`boss_unpaid`, GWB5; drawn `BIG` 1.9 on its land): the Root Granary's host as one great figure of the
  dead bound as sheaves. Straw over its bones, bound in twine at chest and waist (the barn-wights' `sheafbind`,
  `sheafskirt`), more bundled on its upper arms (`sheafarm`), a sheaf's ears standing up round its skull like a crown
  (`sheafhead`), and the reeve's hook in its hand.
  - **Its stance** (convert.js `UNPAID_ROWS`, town.json `greenwood_sheafrows`, `nofoot`): while its window is open, the
    dead the carts brought lie in rows north of the Charcoal Clearing's carts, bound at ankle, waist and neck, with gaps
    where some have got up (shown only in the window, `ring: 'the_unpaid'`, as the Grace's ship is).
  - **Its rows** (world.js, battle.js `gaze` with `rows`; hybrid.js hands `rows`): a lane with the warnings' red floor
    and dark edge, a straw-gold wash down it, and mounds of straw-gold welling up one after another from its foot as it
    winds, all flaring white as they stand. Its hook is the shared `sweep`.
  - **Captured** with `tools/capture/unpaid.mjs` (new, in AGENTS.md): it stands, it fights, and the rows run from their
    telling to their landing.
- **The spawn points** (`gw_wolves`, `gw_boars`, `gw_thorns`) stand in the camps' own dressing; they needed nothing new.

### The story as built (G6, G7)

- **The Chronicle** (`content/lore/frag_green_*.json`, set `greenwood`; Ilse's `ilse_read_green`): 1 `ford_tally` (Hollin
  Ford Barn f1, chest), 2 `clerks_rule` (f2, the Clerk), 3 `in_kind` (the Tally-House f1, chest), 4 `callers_words` (f1,
  shrine), 5 `one_bead` (f2, the Tally), 6 `wardens_order` (the Root Granary f1, the Green Warden), 7 `new_column` (f2,
  chest), 8 `little_ones` (f2, the Tithe-Reeve): the canon last, *"Hide the little ones in the hay. The carts take what
  is counted."* Lead `greenchronicle`.
- **The First Barn** (`content/sites/first_barn.json`): a hedge-caller gave the first reeve bread and salt, they split
  the first tally, and she's under the threshold. Keepsake **The Clans' Half** (proposed id `the_clans_half` for
  `the_first_tally`): *"The short half of the first tally. The empire kept the long one."* Yew's `yew_first_barn`,
  Lirien's `lirien_first_barn`; lead `firstbarn`.
- **Moth's chain, *The Courtesies*** (Yew's): `moth_bread_and_salt` (step `bays`), `moth_the_charms` (`chests`),
  `moth_by_your_leave` (`rows`), the last paying **Sloe's Cord** (`sloes_cord`): *"Moth asked her leave to give it you.
  Nothing said no."* Lead `courtesies`.
- **Lirien** (`lirien.json`, `lirien.ink`, hub `lirien_hub`, flag `met_lirien`): Teasel of the Antlers, every seventy
  years. Lead `lirien`.
- **Rookstead's board:** a `greenwood` block in each `content/board/*.json` (handed in at the Antler). Lead `greenboard`.
- **The Unpaid:** the grandparents laid out at the Charcoal Clearing get up at a quarter past the hour, when the reeves'
  carts were due. Heirloom **Harvest Home** (proposed id `harvest_home` for `the_unpaids_due`): *"Counted, at last, and
  let go."* Yew's `yew_unpaid`. Canon: world doc v1.83 §3.8, §7, §10.2.

### The sim as built (G6, G7)

- **The Chronicle:** the eight `frag_green_*` placed as the story has them (`lore.js`); `SET_REVEALS.greenwood =
  'first_barn'`, the set id `greenwood` (Ink's `frag_greenwood_count`).
- **The First Barn** (`sites.js first_barn`, `plans.js first_barn`): secret, flat at 60, one floor of five spaces on the
  granary kit (the Threshold, the Old Bays, the Reeve's Corner, the Low Loft, the First Floor: the vault chest), family
  `barn`, no boss, vault `the_clans_half` (the story's id). Its door at `GREENWOOD.firstbarn`, shut until revealed.
  Pace 3.2 min; par 4/6.
- **Rookstead's board** (`board.js`): the Greenwood in `LANDS_BOARD`, ids ending `_greenwood`, its own stream.
- **Moth's chain** (`quests.js`) as the story wrote it, Yew's; `moth_the_charms` pays at 52 (it asked 54: its chests are
  the Tally-House's, done from 51, questfix.test.mjs), the JSON changed to match. **Lirien** `afield` at [80, 33] by the
  Stones after *Paid in Full*. Heirlooms with the story's words (`items.js`): `the_last_bead`, `the_wardens_thorn`,
  `paid_in_full` (Quittance), `the_clans_half`, `harvest_home`, `sloes_cord`.
- **Spawn points** (`camps.js`): `gw_wolves` 'The wolf run' (46, [214.5, 118.5] north of the ford, family `ford`),
  `gw_boars` 'The wallow' (52, [96.5, 174.5] south-west of the Tally-House, `thornway`), `gw_thorns` 'The Thornway' (57,
  [62.5, 98.5] in the wood north of the Thornway: on the road it would ambush a lower band's walk, so more than its reach
  off it, test/camps.test.mjs). The wood keeps its trees off every spawn point's ground (`keepOut`), which moves the
  Greenwood's tree draws: the art's pathing and visibility numbers for `greenwood` want re-measuring.
- **The Journal's leads** (`storystatus.js`): `moot`, `thetally`, `greenwarden`, `tithereeve`, `courtesies`,
  `greenchronicle`, `firstbarn`, `lirien`, `greenboard`.
- **The Unpaid** (`ring.js UNPAID`, BOSSES `the_unpaid`): offset 900, its ids ending `:15` (no other land's takes that
  quarter: the Kingstone's and the Grace's the top, Furnace Nine's and the First Pilgrim's half past), level 55, from 55,
  `after: 'ch5_paid_in_full'`, at `charcoal_carts` (its ring). The Kingstone's shapes, the sweep the reeve's hook, and
  **the rows**: every 11 s (8 cracked) up to three lanes 2 wide and 34 long, all along one line of the ground, each
  through one of the companies, told 2 s (`tell` kind `gaze` with `rows: true`; `ring { t: 'rows', n }`). Heirloom
  `harvest_home`. The UI's words (`src/ui/ring.js`, the story's). `regionboss.mjs --boss the_unpaid --lv 55`, 3 seeds a
  count: two to five companies won 12 of 12, median 5.5 / 5.0 / 5.9 / 5.6 min (the Grace 5.2 / 6.0 / 6.3 / 4.3), our
  downs 0.3–1.0 a run.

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
| G4 | The Tally-House (51–55): the counting look's floors, the Abacus Floor's beads, the Tally, Thane Ivo, *The Moot of Antlers*, *The Tally*; the contract at 51, 54 (§4c) | **Done** (2026-11-29) |
| G5 | The Root Granary (56–60): the forest floor made a band floor, the `rootvault` kit, the Green Warden, the Tithe-Reeve and his cages, *The Thornway*, *Paid in Full*, Act V's end; the contract at 57, 60 | **Done** (2026-11-29) |
| G6 | The First Barn, the Greenwood's Chronicle set, the side work, the spawn points | **Done** (2026-11-29) |
| G7 | The Unpaid, the region boss | **Done** (2026-11-29) |
| G8 | The Greenwood's art pass: the models, the town in 3D, critic passes | **Done** (2026-11-29), one critic round each; the elite thorn-warden's own look, Ivo's ochre and the Reeve's cages done since (art-critic-pass-greenwood.md, 2026-11-30) |
