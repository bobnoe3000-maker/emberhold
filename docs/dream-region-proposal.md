# The Lampdream: a dream-nightmare region (a proposal and a prototype)

**Status: Prototype** (2026-12-19; round 3 the same day: the first screen re-laid, wrong scale added, the lamp's ribs
overhead, the motes; round 4, the owner's *"we should be using the lumini engine"*: every piece Luminati has a builder
for is now Luminati's own, made wrong by how it's built and stood, and the land ends at a cut edge over the lamp's oil;
round 5, the owner's yes to *"make them real fights on Stillhome"*: the dreads are spawn points on the land, at your
level, and your own company can go in, §7; round 6, the owner on the phone: the village at one end and open ground
elsewhere, Luminati's own grass, pieces that move, motes you can see, and harder fights, §8). Nothing in normal play changes: no road, coach, quest or spawn table leads here. The
canon below is a **proposal**: `docs/emberfall-world.md` is untouched until the owner approves it.

The owner: *"Let's prototype a new type of level, a dream nightmare region. Important for this is the art design, similar
but uncanny trees, buildings, objects.. like a fever dream. And a new class of nightmare NPCs.. come up with 5 frightening
NPCs. Do a critic pass on all of this.. show me"*

The critic pass is [art-critic-pass-dream.md](./art-critic-pass-dream.md).

![Stillhome's arrival, round 3 and round 4, day, dusk and night](img/dream/r4-arrival-r3-vs-r4.jpg)

*Left: the arrival after round 3. Right: after round 4, the same camera and the same hour (`tools/capture/rig.mjs`).
Round 3's against the Vale at Thornwick: [r3-vale-vs-stillhome.jpg](img/dream/r3-vale-vs-stillhome.jpg).*

## How to see it

| What | Where |
|---|---|
| The land | the menu: ☰ → **Developer** → **Prototypes · The Lampdream** (on the site too, the owner 2026-12-19: "add it as a menu item"; the slot saved first, **your company goes in** (round 5, §7), the preview never saves, and **Back to your game** there); or `?scene=overland&region=dream` (a fresh hero; `&tod=dawn\|day\|dusk\|night` with `?dev`) |
| The fights | on the land: walk into a dread's camp (§7, §8), at your hero's level and two over; headless `node tools/balance/camps.mjs --camp dream_wickwife,dream_sheeted,dream_hush,dream_opendoor,dream_lastword --lv 12` (`--save slot.json`: a slot's own company, as the menu carries it; `--blind`: nobody steps out of a tell) |
| The plan | `node tools/worldmap/dream.mjs [out.png] [--src dir]`: Stillhome from above, drawn from the sim (§8) |
| The five dreads and the Sleeper, lined up | `?dev&scene=stage&show=cast&cast=creature_wickwife,creature_sheeted,creature_hush,creature_opendoor,boss_lastword,npc_sleeper` |
| A fight with them | `?dev&scene=stage&show=fx&foes=wickwife,sheeted,hush,opendoor` (one kind a room: `&foes=hush`) |
| The Last Word in a hall | `?dev&scene=stage&show=fx&boss=the_last_word` |
| Headless | `node tools/balance/dreads.mjs [--lv 12] [--secs 120] [--seeds 3]` |
| The cost | `node tools/capture/figperf.mjs --dream` |
| Seen | `node tools/capture/visibility.mjs dream` |

## 1. The canon pitch (a proposal)

The world doc's §2.1 (v1.49) says a soul-lamp keeps a few of its bound back, *"unwoken, in the flame"*, never more than a
score, and that *"the bound keep the last thing they hear."* The pitch: **the kept-back dream.** What they dream is
the place they were taken from, as they remember it, remembered wrong, with the binding's last order still going round in
it.

- **Stillhome** is one such dream: a Vale hamlet tithed in the empire's last years, its people bound to the tithe-lamp of
  its granary (§2.1: *"tithe-lamps, one in every granary"*). The lamp went dark at the Fall with its few kept back in it.
  They are still asleep in it, and still at home.
- The order was spoken at the binding by a clerk of the binding clergy. The village kept it, word for word: **the Last
  Word**. Nobody living knows what it was. The dream doesn't say either; you only see that the sleepers obey it.
- **The dreads** are what the dream makes of the people who came for the tithe and of the house it was taken from. They
  aren't Ashbound and aren't undead (Turn Undead does nothing to them): they're remembered.
- **Tone.** No chosen one and no prophecy. You get in because the Guild was careless with a shard, not because you're
  special. The horror is quiet and domestic: a chair too big, a door that knocks, a bed in a field. It's history found,
  not told. The houses, the wall with the cart on it, the words on the ground are all you learn.

**How it could join the game** (the owner's choice, §6):
1. **A dark lamp** (recommended): a tithe-lamp the Lantern Guild has recovered from a granary. An ember-shard brought near
   the bound *"stirs them"* (canon, §2.1). On an errand, the hero's shard stirs the kept-back and the company is taken in
   as the sleepers' guests. The way in is the lamp. The way out is putting the Last Word down: the kept-back wake, and the
   Guild breaks the lamp (*"break the lamp, and every soul in it goes free at once"*). This is a one-off chapter with a
   repeatable return, like a Rift.
2. **A Rift of its own**, like the Ember Rifts (§10.1): a dark lamp that flares for a few days, its dream open while it does.
3. **A Guild trial**: the Lamphall in Solmere keeps one dark lamp for its keepers to learn on.

**Level band:** none yet. As built it's measured at 12. Its look and its foes suit the middle of the game (Acts II–III),
when the lamps start to matter.

## 2. The art bible: "almost right"

Every piece starts from a piece of the Vale: its cottage, oak, chair, well, lamp post, fence, cart, gate, haystack,
signpost and washing line. Each gets **one or two** things wrong, never ten. The vocabulary:

| Wrongness | Built as |
|---|---|
| **Scale** | the kitchen chair the size of a cottage; a teacup the size of a hand cart; boots the size of a hay wain; the door drawn out two and a half times up through the thatch; the haystack up on a table's legs drawn out to a man's shoulder |
| **Repetition** | the same cottage three times (Luminati's Vale cottage, one seed); the same flower bed in each garden; a bed of flowers in perfect rows; the lawn mown in a pattern that repeats too perfectly; the same gate three times up the path; the orchard one tree cloned to the leaf |
| **Gravity, logic** | a cottage sunk to its eaves in the lawn as in water; a doorway alone on the open lawn, open on black; a staircase of chairs; steps up to nothing; a cart standing on a wall's face; a well with a front door |
| **Anatomy** | oaks whose trunks become wrists, their crowns hands with knuckled branch fingers, roots as toes with pale nails |
| **Melting** | the old red tile roof sagging and running down the walls like warm wax; the lamp posts bent over like reeds, their lanterns hanging head-down |
| **Stillness** | chimney smoke stopped as a solid grey column; sheets on the line that never stir; no wind at all (the foliage's sway held at 0) |
| **Wrong light** | windows dark inside while their light lies on the grass outside, narrowing to the window as if it fell in; lamps lit at noon; a man's shadow on the lane with nobody to cast it |
| **Attention** | the flower heads all turned to the camera, their dark middles faces; the signpost's four arms all pointing back the way you came |

- **Palette.** The Vale's palette drained: the grade's saturation 0.5 (round 6: Luminati's weather held every level's
  at its own 1.3 until then, so rounds 3–5's 0.55 never took; §8), contrast a little flat. One
  sick accent pair: **tallow** (`#ffc46a`, the lamp's inside: lamp glass, the Wickwife's wick, the light pools) and
  **bruise** (`#5a3c6a`: shutters, the flowers' middles, the shadows' tint, the night).
- **Built in Luminati** (round 4, the owner: *"we should be using the lumini engine"*). The cottages, the chairs, the
  bed, the well, the table and its haystack, the staircase, the lamp posts, the broken wall and the overturned cart are
  Luminati's own builders (its factory and its set-piece kit), handed wrong options and stood wrong: scaled, stacked,
  sunk, a door drawn out, a roof sagged by cutting the house into slices and moving them, a post bent the same way. Only
  what Luminati has no builder for is ours (the teacup, the boots, the doorway, the hands of the hand oaks, the flowers,
  the sheets, the gates, the signpost, the cage, the cut), in Luminati's own textures; the hand oaks' last leaves are its
  foliage cards. The still smoke and the oil's mist are its smoke particles, held still or slowed; the motes its area
  emitters; the lens its bloom, tilt-shift and grade (`DREAM_BLOOM`, `DREAM_TILT`, `DREAM_GRADE`).
- **Light** (`world.js` `DREAM_KEYFRAMES`, `DREAM_GRADE`). A hazy amber sky like the inside of a lamp's glass. The sun is
  weak and the fill strong, so the light is a little too even. The ground's bounce is bruise-violet. There's no cloud, and
  the grade's near-blacks go toward violet, not Luminati's navy. By night the glass bruises and the lamps' tallow leads.
- **Ground** (`world.js` `dream_lawn`). The grass is too even: a parquet of two-unit squares, each mown the other way,
  in sage with blades in it, nothing growing in it. Luminati grows its tufts only on its own grass tops.
- **The frame: inside a lamp** (round 1's finding: the land read as the Vale in a haze). The lamp's **cage**: ribs of
  Luminati's iron up past the north and west edges, curving in overhead toward the lamp's crown over the village (round
  3), rising across the top of every frame and out of it. **The land is the lamp's wick bed** (round 4): along the south
  and east edges the lawn stops at a cut edge, a sod lifted out of the world, the soil cut clean under Luminati's grass
  lip, and out of its underside the roots hang down into **the lamp's oil**, pale as wicks, the long ones dark where
  they drink. The oil lies dark and still under the whole land and out into the haze, the ribs standing in it, a mist
  of Luminati's smoke rising slowly off it along the cut. Luminati's outer wood is off on this land.
- **Motes, dark** (the owner, round 3: *"Add the motes or sparkle effects but darker for this type of level"*: this land
  alone; the rest of the game keeps its rule against floating dots):
  - soot and lamp-black flecks, half rising slowly, half hanging still;
  - a few dim bruise and tallow specks;
  - thick round the bars, the bent lamps and the arrival's things, none over the lane;
  - two pooled draws (round 4: denser by half again, a little darker, the dim specks brighter by night so the soot
    shows against the violet).
- **Readability first.** The lane and the orchard path stay clear and walkable. Every piece is walled on what's drawn
  (`sim/dream.js` `foot`; the flower beds, the shadow and the gates' openings are walkable). The pieces stand off the
  lane, and the tall ones stand north of it (up-screen).

## 3. The pieces (as built)

`src/sim/dream.js` (the layout, the footprints the sim walls), `src/render3d/convert.js` `dreamLand`,
`tools/render3d/world.js` `buildDream`. Luminati's pieces and ours are merged together by material with Luminati's own
`mergeStatic`: **37 meshes and 68,742 triangles** for every uncanny piece (round 4; round 3's hand-built kit: 30 and
49,582), the hand oaks' leaf cards one more, plus the three twin cottages and twelve orchard oaks as level objects, the
motes' two pools and the smoke's one.

| Piece | Starts from | What's wrong |
|---|---|---|
| The sunk cottage | Luminati's cottage | sunk to its eaves in the lawn, the grass rippled round it in stopped rings (the arrival's) |
| The teacup | the inn's crockery | a teacup and saucer the size of a hand cart, cold tea, a spoon left in (the arrival's) |
| The boots | a carter's boots | the size of a hay wain, unlaced, beside a made bed (the arrival's) |
| The doorway | a cottage's front door | standing alone on the open lawn, open on black, a Sleeper in it (the arrival's) |
| The chairs' staircase | Luminati's kitchen chair | six at three times their size, each stood on the last one's seat, climbing past the roofs to nothing |
| The flower crowd | a flower bed | six by five in perfect rows on the lawn, every face to you |
| The cut edge and its wicks | — (the lamp) | the lawn cut off along the south and east, roots hanging out of it into the lamp's oil like wicks (round 4; round 3's riveted iron band is gone) |
| The twins (×3) | Luminati's Vale cottage | the same cottage three times in a row, to the shutter |
| The flower beds (×3) | a front garden's bed | seven tall flowers, every head turned to look at you, the dark middle a face; the same bed in every garden |
| The wax house | Luminati's cottage under old red tile | the ridge and the walls' top sag; the eaves run down the walls in tongues over the windows |
| The tall-door house | Luminati's cottage | its door drawn out two and a half times, up through the thatch, the wall carried up round it |
| The smoke house | Luminati's cottage | chimney smoke stopped in the air (Luminati's smoke, held still); windows and door black inside, their light lying on the grass outside, narrowing in |
| The door well | Luminati's well | a front door in its curb, taller than the curb, with a step and a brass knob |
| The big chair | Luminati's kitchen chair | six times its size, pulled out from no table |
| The bed | Luminati's bed | in the meadow, made, plum, nobody in it |
| The wall and its cart | Luminati's broken wall and overturned cart (its set-piece kit) | the cart stands on the wall's face, its wheels and spilled sacks on the stones, its shaft out at you |
| The steps | Luminati's staircase | out on the grass, ten steps up to the height of a loft door, and nothing at the top |
| The bent lamps (×4) | Luminati's lamp post | bent over like reeds, lanterns head-down over the path, lit at noon |
| The signpost | the green's signpost | four arms, all pointing back the way you came |
| The gates (×3) | a five-bar field gate | no fence, open the same way, the same gate three times up the path |
| The hay table | Luminati's table and haystack | the haystack up on the table, its legs drawn out to a man's shoulder |
| The washing line | a line and its props | the sheets hang to the grass and never stir; two have faces pressed in from behind, the eyes dark hollows |
| The hand oaks (×3) | an oak | trunk to wrist, crown to hand, branches long knuckled fingers, roots toes; a few of Luminati's leaf cards left at the fingertips |
| The shadow | — | a man's shadow lying across the lane, nobody there |
| The orchard (×12) | Luminati's oak | one tree, cloned to the leaf, in rows |
| The lamp's cage (×16) | — (the lamp) | ribs of Luminati's iron up out of the oil past the north and west edges, curving in overhead |
| The lawn | the Vale's grass | too even: a parquet of mown squares, repeating too perfectly |

## 4. The dreads (a new bestiary family)

Built in code (`tools/actor-lab/creatures.js`: `wickwife`, `sheeted`, `hush`, `opendoor`, `lastword`), each on a rig of
its own. A man's clips would make them people. Each has idle, walk, attack, attack2, heavy, hit, death and **cast**, its
tell. They're baked (`assets/actors/creature_*`, `boss_lastword`), cast as models (`assets/models/cast.json`) and stood in
Luminati's world as the toads are. In the sim (`src/sim/battle.js`) each mirrors a role's numbers, as the toads do. They
are in **no site's family or hall**: the Stage's `foes=` and `boss=` fill a room with them, and on Stillhome alone they're
spawn points of their own (round 5, §7).

Their tells (`battle.js` `DREAD`, `dreadTurn`, landing in `roomTells`) use the warnings' grammar (`world.js`): a shape
on the ground filling as it winds, white as it lands, the party's AI stepping out once it's seen. While the tell winds,
the dread plants its feet and plays its Cast. Its Heavy is timed to land with the tell.

| | Silhouette (at 56 px) | Role, mirror | Tell → blow | Numbers (role mirror) | Flavour (bestiary) |
|---|---|---|---|---|---|
| **The Wickwife** | a lamp post of a woman, 1.6 men: a long dress, a pale-iron lamp cage for a head with its wick lit, arms to her knees ending in wick shears. Moves in jerks, a pose and a stillness | elite; a warrior's body, long reach | the flame gutters low, the cage tips back, the shears open (1.1 s) → a cone in front of her, 16 % of max HP, **drains 30 % of max MP** | HP 64, ATK 10.2, DEF 5, reach 3.6 (+0.5), speed 2.8, every 6 s | *"Somebody has to see to the lamp. Nobody told her to stop."* |
| **The Sheeted** | a knot of sleepers under one grey bedsheet, wide and low (0.85 men), heads pushing it up, faces pressed in, a crowd of bare feet under the hem | brute | the sheet billows (1.2 s) → it rushes down a lane 9 tiles long, 18 % of max HP and a knockdown; the Sheeted ends at the lane's end | HP 72, ATK 9.6, DEF 6, speed 2.4, every 8 s | *"Four of them shared the one bed for the warmth. They went to the tithe as they were."* |
| **The Hush** | chalk-white, bald, faceless but a dent for a mouth, one long finger held to it; the neck a head too long, the head tilted | disabler, assassin; a cutthroat's (quick, hard to hit) | it **blinks** to the far side of the company's back line, the finger pressed to the dent, a grey ring of quiet (1.0 s) → **no skills for 2.2 s**, 6 % of max HP | HP 36, ATK 8.8, DODGE 12, speed 3.6, every 7 s | *"The last thing the village was told was to be quiet. It's still telling them."* |
| **The Open Door** | a cottage door in its frame on a heron's long legs, knees bent backward; ajar on a black inside with two pinprick eyes | controller; a warrior's | it swings wide and holds, the lane's marks running back to it (1.3 s) → whoever's in the lane is **pulled 3.5 tiles toward it**, then the slam: knocked down 1.4 s, 8 % of max HP | HP 54, ATK 9.0, DEF 7, speed 2.6, every 8 s | *"It knocks. Don't answer. It has never once waited to be let in."* |
| **The Last Word** (boss) | a hooded robe two men tall, nothing in the hood's dark but a mouth; the words fall from it as strokes of ash | hall boss (like the Wickwife ×26 HP, ×2.0 ATK) | the hood draws in, an inhale (1.5 s) → it speaks a lane of words 12 tiles long, 32 % of max HP (round 6; 22 % before); **two Sleepers rise** along the lane (at most four up) | a hall boss's; its escort two Sleepers; every 9 s | *"It said one thing to Stillhome, once. Stillhome has it word for word."* |
| *The Sleepers* | villagers in dark nightgowns, their faces pale over them, eyes shut (`npc_villager_1` re-tinted; round 4: the gown darkened and the shut lids drawn heavy so the face reads at play's size) | minion; the Last Word's echoes | — | the skeleton minion's, slower | *"They walk to the granary every night. Nobody has told them it's empty."* |

**Measured** (`node tools/balance/dreads.mjs --lv 12`: the right party at 12, a Barrows room of one kind alone, every wave
that kind, its elite too. This is harsher than any family would ever be):

| Room | Held | Tells landed (hits) | Lowest | What the tells did |
|---|---|---|---|---|
| Wickwifes (240 s, 3 seeds) | 0 of 3, down at 186 s (7 waves) | 60 (15 struck) | 1 % | 15 drained |
| Sheeted (90 s, 2 seeds) | 2 of 2 (4 waves) | 25 (5) | 67 % | 4.5 knocked down |
| Hushes (90 s, 2 seeds) | 2 of 2 (5.5 waves) | 24 (8) | 64 % | 6 members hushed |
| Open Doors (90 s, 2 seeds) | 2 of 2 (4.5 waves) | 21 (4.5) | 68 % | 4 pulled and knocked |
| The Last Word (240 s, 3 seeds) | **won 3 of 3 in 98 s** | 8 (5) | 65 % | 16 Sleepers risen |

The Last Word falls in the band the other halls were tuned to (BOSS_TUNE: 100–150 s, the party's lowest 50–70 %). A
room of nothing but Wickwifes, every one an elite's body, wears the right party down by its seventh wave. As waves they'd
come one at a time among Sleepers (§6).

## 5. What's in the code

- `src/sim/dream.js`: the layout. `src/sim/outdoor.js` `buildDream` and one branch in `createOutdoor` (`region ===
  'dream'`). Every other land builds byte for byte as before: the sha1 of `createOutdoor(seed, 'overland' | 'town',
  region)` for all six lands at seeds 1, 7 and 20261219, and Solmere's, are the same before and after.
- `src/render3d/convert.js`: the `dream` biome (`BIOME_OF.dream`), the lawn tile `⁘`, `dreamLand` (the pieces, the
  twins as Luminati houses, the orchard, the cage, a tallow light under each bent lamp, the Sleepers who only stand as
  figures: `dream.js` `DREAM_FIGURES`, `hybrid.js` decor, never the sim's; the dreads themselves are the sim's foes at
  their camps since round 5, §7).
- `tools/render3d/world.js`: `buildDream`, `dream_lawn`, `DREAM_KEYFRAMES`, `DREAM_GRADE`, the wind held at 0, and the
  tells' kinds `rush`, `pull`, `words` and `hush`. The vendor bundle is rebuilt.
- `tools/actor-lab/creatures.js`: the five builders. `variants.json` CR14–CR18 and NSL1, `bake.json`, the atlases, and
  `cast.json` (`models.mjs`).
- `src/sim/battle.js`: `ENEMIES` (the four and the Sleeper), `BOSSES.the_last_word`, `DREAD`, `dreadTurn`, `dreadOn`,
  `dreadAfter`; the Hush's quiet (`m.hushed`, a runtime field, never saved) gates `tryUtility`, `tryInterrupt` and the
  strike's skill. The smoke replay's hash is unchanged (89684d101ebaea3f).
- Names (`content/foes.json`), actors (`renderer.js` `ENEMY_ACTOR`), sparks (`fx.js`), voices (`audio/cues.js`), the
  Last Word's banner line, and the Stage's log of a dread's tell (`stage.js`, `tools/capture/stage.mjs` crops on it).
- `test/dream.test.mjs`.

## 6. Open questions for the owner

1. **Canon.** Is the kept-back dream canon? If so, the world doc gets a §2.1 line on what the kept-back do in the flame, and
   Stillhome's tithe-lamp a place: a granary in the Vale or the Fens.
2. **The way in.** A dark lamp on an errand (recommended), a Rift of its own, or a Guild trial in Solmere?
3. **The level band** (Acts II–III suggested), and whether it's a one-off chapter, repeatable, or both.
4. **The family's waves** if it ships: Sleepers as the minions, one dread as the elite (a Hush or a Door), the Wickwife
   rarer still. Measured as built, a room of Wickwifes alone is too much (§4).
5. **The order's words.** Never said (recommended: the tone's "found, not told"), or found at the end in a Chronicle
   fragment?
6. **How far the uncanny goes.** The lamp's cage over the land is the strongest single read. Does the owner want it
   stronger (the cage overhead, its glass in the sky) or quieter?
7. **The Sleepers.** They are recoloured townsfolk with KayKit's arms-out idle and a slow walk, eyes shut and pale over a
   dark gown (rounds 3–4). A real sleepwalker's clip needs a creature rig of their own. Is that worth doing?
8. **The edge** (round 4's call, made for the owner to overrule): the land ends at a cut edge over the lamp's oil, its
   roots hanging into the oil like wicks. The alternatives were a glass floor going down, or the lamp's base seen from
   inside.

## 7. The dreads as fights on Stillhome (round 5)

The owner said yes to *"Should I make them real fights on Stillhome, so you can take them on from your phone?"*

![Fights on Stillhome at dusk: the Wickwife's snip winding, the Open Door's pull, the Last Word's words, its Sleepers risen](img/dream/r5-fights-dusk.jpg)

*At dusk, the right party at 12 carried in as the menu carries a company (left to right): the Wickwife's cone of the snip
filling; the Open Door's lane pulling; the Last Word's lane of words; and its Sleepers risen along the lane after it
lands.*

**The fights are spawn points** (`src/sim/camps.js`, the overland's own fights, GDD §10.3: a band idle at its posts,
seen before it sees you, its reach and its arena, back after its respawn). There's one for each dread, standing where
its figure stood (the figures are gone; three Sleepers still only stand). Round 6 moved them onto the route (§8):

| Camp | Where (tiles) | Band | Back after |
|---|---|---|---|
| The Wickwife | 82, 50, where the orchard path leaves the lane (round 5: 90, 42) | the Wickwife, two Sleepers | 8 s |
| The Sheeted | 30, 92, the village's south edge (38, 89) | the Sheeted, a Sleeper | 8 s |
| The Hush | 50, 90, the village's south edge (100, 75) | the Hush, two Sleepers | 8 s |
| The Open Door | 100, 98, in the field (64, 92) | the Open Door, a Sleeper | 8 s |
| **The Last Word** | 116, 80, the lane's end by the east edge (70, 56) | the Last Word (its boss), two Sleepers | 60 s |

- **Reach** is 6 and the **arena** 10: Stillhome is a village's lawn, and the lane runs through all of it. Each reach is
  clear of the lane and the orchard path by more than 2 tiles, each arena clear of the others' reach and of the
  arrival. Nothing tall stands down-screen of a fight, between it and the camera. The Last Word moved twice for that:
  the tall-door house, then the smoke house's still smoke, stood in front of it. The test holds the rules
  (`test/dream.test.mjs`).
- **The Last Word is a boss at its camp**, the smallest sound thing camps needed: a camp's `boss` (`battle.js`
  `spawnCamp`). Its first kind is stood up with the boss's numbers and mechanic (`BOSSES.the_last_word`, its tell, its
  lane of words, Sleepers rising along it, at most four up), the HUD's boss banner and bar (`bossWave`), and its fall
  as a boss's (`bossDown`). Not a stand (`stand` waits on a chapter and never comes back), and not the Ring (its
  windows and companies).
- **The dream meets the dreamer** (`camps.js` `campLevel`): a camp marked `meets` is at the visiting hero's level, from
  1 to 99. A fresh preview hero and the owner's company of 59 each find a fair fight. It's a sim rule, deterministic:
  the hero's level, nothing else. It's on these five camps alone; every other land's spawn points keep their own level
  (tested).

**Your company goes in** (`src/main.js`, `sim.dreamIn`). The menu's **The Lampdream** saves the slot, then hands this tab
a copy of the slot's snapshot (`sessionStorage`, `emberfall.dreamer`) and opens the preview:
- The preview reads the copy back as a save is read (`restore`'s checks: nothing is taken on trust) and puts the company
  on Stillhome's lane, where anyone arrives. The row's small text says so: *"Your company goes in; nothing there is
  kept"*.
- A preview never writes a slot. What the company earns in the dream (XP, coin, drops) goes with the tab.
- **Back to your game** drops the copy and opens the slot as it was saved on the way in. The browser suite's check
  compares them: the seed, the clock, the purse, the company, where it stands, what it carries, its camps and bosses.
- With no hero made, a copy that won't read, or one too big for the tab, the preview is the fresh hero it was.
- There's no new command, and no new path to progress.

**Measured** (`node tools/balance/camps.mjs --camp dream_* --n 6 --lv N`: a lone fighter, and the right party, in their
class kit, from the edge of the reach; six seeds; the time and the lowest health are the wins' mean):

| Camp | Party at 1 | Party at 12 | Party at 59 | Lone fighter at 12 | Lone fighter at 59 |
|---|---|---|---|---|---|
| The Wickwife | 6/6 · 7 s · 93 % | 6/6 · 5 s · 91 % | 6/6 · 6 s · 87 % | 0/6 (3 %) | 4/6 · 14 s · 4 % |
| The Sheeted | 6/6 · 4 s · 97 % | 6/6 · 4 s · 95 % | 6/6 · 4 s · 93 % | 6/6 · 14 s · 55 % | 6/6 · 13 s · 30 % |
| The Hush | 6/6 · 5 s · 94 % | 6/6 · 5 s · 92 % | 6/6 · 6 s · 89 % | 3/6 · 15 s · 18 % | 6/6 · 13 s · 16 % |
| The Open Door | 6/6 · 4 s · 97 % | 6/6 · 4 s · 95 % | 6/6 · 5 s · 94 % | 6/6 · 13 s · 56 % | 6/6 · 12 s · 45 % |
| **The Last Word** | 4/6 · 102 s · 32 % | **6/6 · 109 s · 63 %** | **6/6 · 73 s · 65 %** | 0/6 (4 %) | 0/6 (6 %) |

A camp is one band, flat (§10.3: not the room contract). The company wins it comfortably at any level, and a lone hero
can, at a cost; the Wickwife and the Hush are a lone hero's hardest. The Last Word wants a company: at 12 and 59 it falls
in the hall bosses' band (BOSS_TUNE: 100–150 s, the lowest 50–70 %; a little quick at 59). At 1, the company's starter
kit loses two in six to it.

**Fixed on the way:** a dread's tell that downs the last of the company (a lone hero) ended the fight in the middle of
`roomTells`, and the step went on with the fight gone (a TypeError: the overland's first lone fights met it). The step
now leaves the fight there (`battle.js` `fight:`). No replay reaches it, so the hash is the same (89684d101ebaea3f).

## 8. Round 6: the layout, the ground, what moves, the motes, harder fights

The owner, on the phone: *"Next round do a design review of the area lay out, eg town buildings at one end and open
areas elsewhere. Odd item like chairs or lamps move a bit. Take screen shots, the ground doesn't look good like other in
game regions are we using iluminati engine? Where are the floating moats? Level 59 fights were easy."* The critic
pass's [round 6](./art-critic-pass-dream.md#round-6) has the review, the plans before and after, the sheets and the
numbers. In short:

- **The layout** (`src/sim/dream.js`): the village at the west end (the twins along the lane, the houses behind, the
  green and its well), the open ground east with the big pieces as landmarks against grass, and a route: the arrival →
  the lane through the village → the open ground → the Last Word at the lane's end. The Sheeted and the Hush at the
  village's south edge, the Wickwife where the orchard path leaves the lane, the Open Door in the field. `DREAM_ROUTE`
  is the route, and `tools/worldmap/dream.mjs` draws the plan from the sim.
- **The ground** (`convert.js` `BIOMES.dream`, `dreamTurf`): Luminati's own grass tops (bright, dark and flowered),
  laid in stripes and on a lattice nobody planted; our flat lawn only as a mown square round the well. The grade's
  saturation (0.5) now takes, through Luminati's weather tuning.
- **What moves** (`world.js` `dreamMovers`, presentation only): the big chair and the staircase's top chair turned
  each time they leave the frame, the sunk house deeper each time, the bent lamps leaning toward the hero, the spoon
  stirring.
- **The motes**: 25 areas, 2,952 particles (1,346), half again as big, darker, off every camp's reach.
- **The fights** (`camps.js`: `over`, `tough`, `ramp`, `gear`, `again`; `battle.js` `toughen`, `campCall`): the
  dreads two levels over the dreamer, tougher, more so with level and with the company's worn kit; at half health a
  dread calls its Sleepers back. The camps take 36–53 s with the lowest at 36–64 %; the Last Word 2–2¾ minutes with
  the lowest at 35–46 %, and it kills a company that ignores its tells. The owner's company: 36–43 s a camp (round 5:
  4–5 s), and the Last Word four times in six in about two minutes (26 s).
