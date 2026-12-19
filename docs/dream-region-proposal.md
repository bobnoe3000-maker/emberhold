# The Lampdream: a dream-nightmare region (a proposal and a prototype)

**Status: Prototype** (2026-12-19; round 3 the same day: the first screen re-laid, wrong scale added, the lamp's ribs
overhead, the motes). Nothing in normal play changes: no road, coach, quest or spawn table leads here. The
canon below is a **proposal**: `docs/emberfall-world.md` is untouched until the owner approves it.

The owner: *"Let's prototype a new type of level, a dream nightmare region. Important for this is the art design, similar
but uncanny trees, buildings, objects.. like a fever dream. And a new class of nightmare NPCs.. come up with 5 frightening
NPCs. Do a critic pass on all of this.. show me"*

The critic pass is [art-critic-pass-dream.md](./art-critic-pass-dream.md).

![The Vale and Stillhome's arrival at the same camera, day, dusk and night](img/dream/r3-vale-vs-stillhome.jpg)

*Left: the Hollow Vale's land at Thornwick. Right: Stillhome's arrival after round 3, the same camera and the same
hour (`tools/capture/rig.mjs`).*

## How to see it

| What | Where |
|---|---|
| The land | `?scene=overland&region=dream` (`&tod=dawn\|day\|dusk\|night` with `?dev`) |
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
| **Scale** | the kitchen chair the size of a cottage; a teacup the size of a hand cart; boots the size of a hay wain; the door three times too tall, its windows tiny and high; the haystack up on a table's legs |
| **Repetition** | the same cottage three times (Luminati's Vale cottage, one seed); the same flower bed in each garden; a bed of flowers in perfect rows; the lawn mown in a pattern that repeats too perfectly; the same gate three times up the path; the orchard one tree cloned to the leaf |
| **Gravity, logic** | a cottage sunk to its eaves in the lawn as in water; a doorway alone on the open lawn, open on black; a staircase of chairs; steps up to nothing; a cart standing on a wall's face; a well with a front door |
| **Anatomy** | oaks whose trunks become wrists, their crowns hands with knuckled branch fingers, roots as toes with pale nails |
| **Melting** | the old red tile roof sagging and running down the walls like warm wax; the lamp posts bent over the lane like reeds |
| **Stillness** | chimney smoke stopped as a solid grey column; sheets on the line that never stir; no wind at all (the foliage's sway held at 0) |
| **Wrong light** | windows dark inside while their light lies on the grass outside, narrowing to the window as if it fell in; lamps lit at noon; a man's shadow on the lane with nobody to cast it |
| **Attention** | the flower heads all turned to the camera, their dark middles faces; the signpost's four arms all pointing back the way you came |

- **Palette.** The Vale's palette drained: the grade's saturation 0.55 (the Vale's 0.74–0.92), contrast a little flat. One
  sick accent pair: **tallow** (`#ffc46a`, the lamp's inside: lamp glass, the Wickwife's wick, the light pools) and
  **bruise** (`#5a3c6a`: shutters, the flowers' middles, the shadows' tint, the night).
- **Light** (`world.js` `DREAM_KEYFRAMES`, `DREAM_GRADE`). A hazy amber sky like the inside of a lamp's glass. The sun is
  weak and the fill strong, so the light is a little too even. The ground's bounce is bruise-violet. There's no cloud, and
  the grade's near-blacks go toward violet, not Luminati's navy. By night the glass bruises and the lamps' tallow leads.
- **Ground** (`world.js` `dream_lawn`). The grass is too even: a parquet of two-unit squares, each mown the other way,
  in sage with blades in it, nothing growing in it. Luminati grows its tufts only on its own grass tops.
- **The frame: inside a lamp** (round 1's finding: the land read as the Vale in a haze). The lamp's **cage**: ribs of
  pale iron up out of the lawn past the north and west edges, curving in overhead toward the lamp's crown over the
  village (round 3), rising across the top of every frame and out of it. Along the south and east edges is **the lamp's
  foot**, a band of riveted pale iron where the lawn stops. Luminati's outer wood is off on this land.
- **Motes, dark** (the owner, round 3: *"Add the motes or sparkle effects but darker for this type of level"*: this land
  alone; the rest of the game keeps its rule against floating dots):
  - soot and lamp-black flecks, half rising slowly, half hanging still;
  - a few dim bruise and tallow specks;
  - thick round the bars, the bent lamps and the arrival's things, none over the lane;
  - two pooled draws.
- **Readability first.** The lane and the orchard path stay clear and walkable. Every piece is walled on what's drawn
  (`sim/dream.js` `foot`; the flower beds, the shadow and the gates' openings are walkable). The pieces stand off the
  lane, and the tall ones stand north of it (up-screen).

## 3. The pieces (as built)

`src/sim/dream.js` (the layout, the footprints the sim walls), `src/render3d/convert.js` `dreamLand`,
`tools/render3d/world.js` `buildDream`. They're merged by material into one group: **30 draws and 49,582 triangles** for
every uncanny piece together (round 3), plus Luminati's three cottages and twelve orchard oaks, and the motes' two.

| Piece | Starts from | What's wrong |
|---|---|---|
| The sunk cottage | the cottage | sunk to its eaves in the lawn, the grass rippled round it in stopped rings (the arrival's) |
| The teacup | the inn's crockery | a teacup and saucer the size of a hand cart, cold tea, a spoon left in (the arrival's) |
| The boots | a carter's boots | the size of a hay wain, unlaced, beside a made bed (the arrival's) |
| The doorway | a cottage's front door | standing alone on the open lawn, open on black, a Sleeper in it (the arrival's) |
| The chairs' staircase | the inn's kitchen chair | six, each stood on the last one's seat, climbing to nothing |
| The flower crowd | a flower bed | six by five in perfect rows on the lawn, every face to you |
| The lamp's foot | — (the lamp) | riveted pale iron along the land's south and east edges |
| The twins (×3) | Luminati's Vale cottage | the same cottage three times in a row, to the shutter |
| The flower beds (×3) | a front garden's bed | seven tall flowers, every head turned to look at you, the dark middle a face; the same bed in every garden |
| The wax house | the cottage under old red tile | the ridge sags; the eaves run down the walls in drips, a bead at each end |
| The tall-door house | the cottage | its door three times too tall, up through the thatch; its windows tiny, high under the eaves |
| The smoke house | the cottage | chimney smoke stopped as a solid column; windows black inside, their light lying on the grass outside, narrowing in |
| The door well | the green's well | a front door in its curb, taller than the curb, with a step and a brass knob |
| The big chair | the inn's kitchen chair | the size of a cottage, pulled out from no table |
| The bed | a made bed | in the meadow, the pillow dented by a head that isn't there |
| The wall and its cart | a garden wall, a hay cart | the cart stands on the wall's face, wheels to the stones, shafts at the sky |
| The steps | field-stone steps | up to the height of a loft door, and nothing at the top |
| The bent lamps (×4) | the lane's lamp posts | bent over the lane like reeds, lamps lit at noon over the path |
| The signpost | the green's signpost | four arms, all pointing back the way you came |
| The gates (×3) | a five-bar field gate | no fence, open the same way, the same gate three times up the path |
| The hay table | a haystack | up on a kitchen table's turned legs |
| The washing line | a line and its props | the sheets hang to the grass and never stir; two have faces pressed in from behind |
| The hand oaks (×3) | an oak | trunk to wrist, crown to hand, branches long knuckled fingers, roots toes with nails |
| The shadow | — | a man's shadow lying across the lane, nobody there |
| The orchard (×12) | Luminati's oak | one tree, cloned to the leaf, in rows |
| The lamp's cage (×16) | — (the lamp) | ribs of pale iron up out of the lawn past the north and west edges, curving in overhead |
| The lawn | the Vale's grass | too even: a parquet of mown squares, repeating too perfectly |

## 4. The dreads (a new bestiary family)

Built in code (`tools/actor-lab/creatures.js`: `wickwife`, `sheeted`, `hush`, `opendoor`, `lastword`), each on a rig of
its own. A man's clips would make them people. Each has idle, walk, attack, attack2, heavy, hit, death and **cast**, its
tell. They're baked (`assets/actors/creature_*`, `boss_lastword`), cast as models (`assets/models/cast.json`) and stood in
Luminati's world as the toads are. In the sim (`src/sim/battle.js`) each mirrors a role's numbers, as the toads do. They
are in **no family, no camp and no site's hall**: only the Stage's `foes=` and `boss=` fill a room with them.

Their tells (`battle.js` `DREAD`, `dreadTurn`, landing in `roomTells`) use the warnings' grammar (`world.js`): a shape
on the ground filling as it winds, white as it lands, the party's AI stepping out once it's seen. While the tell winds,
the dread plants its feet and plays its Cast. Its Heavy is timed to land with the tell.

| | Silhouette (at 56 px) | Role, mirror | Tell → blow | Numbers (role mirror) | Flavour (bestiary) |
|---|---|---|---|---|---|
| **The Wickwife** | a lamp post of a woman, 1.6 men: a long dress, a pale-iron lamp cage for a head with its wick lit, arms to her knees ending in wick shears. Moves in jerks, a pose and a stillness | elite; a warrior's body, long reach | the flame gutters low, the cage tips back, the shears open (1.1 s) → a cone in front of her, 16 % of max HP, **drains 30 % of max MP** | HP 64, ATK 10.2, DEF 5, reach 3.6 (+0.5), speed 2.8, every 6 s | *"Somebody has to see to the lamp. Nobody told her to stop."* |
| **The Sheeted** | a knot of sleepers under one grey bedsheet, wide and low (0.85 men), heads pushing it up, faces pressed in, a crowd of bare feet under the hem | brute | the sheet billows (1.2 s) → it rushes down a lane 9 tiles long, 18 % of max HP and a knockdown; the Sheeted ends at the lane's end | HP 72, ATK 9.6, DEF 6, speed 2.4, every 8 s | *"Four of them shared the one bed for the warmth. They went to the tithe as they were."* |
| **The Hush** | chalk-white, bald, faceless but a dent for a mouth, one long finger held to it; the neck a head too long, the head tilted | disabler, assassin; a cutthroat's (quick, hard to hit) | it **blinks** to the far side of the company's back line, the finger pressed to the dent, a grey ring of quiet (1.0 s) → **no skills for 2.2 s**, 6 % of max HP | HP 36, ATK 8.8, DODGE 12, speed 3.6, every 7 s | *"The last thing the village was told was to be quiet. It's still telling them."* |
| **The Open Door** | a cottage door in its frame on a heron's long legs, knees bent backward; ajar on a black inside with two pinprick eyes | controller; a warrior's | it swings wide and holds, the lane's marks running back to it (1.3 s) → whoever's in the lane is **pulled 3.5 tiles toward it**, then the slam: knocked down 1.4 s, 8 % of max HP | HP 54, ATK 9.0, DEF 7, speed 2.6, every 8 s | *"It knocks. Don't answer. It has never once waited to be let in."* |
| **The Last Word** (boss) | a hooded robe two men tall, nothing in the hood's dark but a mouth; the words fall from it as strokes of ash | hall boss (like the Wickwife ×26 HP, ×2.0 ATK) | the hood draws in, an inhale (1.5 s) → it speaks a lane of words 12 tiles long, 22 % of max HP; **two Sleepers rise** along the lane (at most four up) | a hall boss's; its escort two Sleepers; every 9 s | *"It said one thing to Stillhome, once. Stillhome has it word for word."* |
| *The Sleepers* | villagers in grey-white nightgowns (`npc_villager_1` re-tinted) | minion; the Last Word's echoes | — | the skeleton minion's, slower | *"They walk to the granary every night. Nobody has told them it's empty."* |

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
  twins as Luminati houses, the orchard, the cage, a tallow light under each bent lamp, the dreads stood about as
  figures: `dream.js` `DREAM_FIGURES`, `hybrid.js` decor, never the sim's).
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
7. **The Sleepers.** They are recoloured townsfolk with a plain walk. A sleepwalker's clip (arms out, eyes shut) needs
   one from the KayKit packs or a creature rig of their own. Is that worth doing?
