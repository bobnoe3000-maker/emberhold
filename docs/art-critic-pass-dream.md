# Art critic pass: the Lampdream (a prototype)

*2026-12-19 · **Prototype**: the region and its dreads are in [dream-region-proposal.md](./dream-region-proposal.md).
Four rounds: captured, scored, fixed, captured again. Round 3 (the owner: "go", with the coordinator's critique of
round 2 and the owner's motes, darker, for this land alone) and round 4 (the owner: "we should be using the lumini
engine") are at the end.*

The owner: *"…similar but uncanny trees, buildings, objects.. like a fever dream. And a new class of nightmare NPCs..
come up with 5 frightening NPCs. Do a critic pass on all of this.. show me"*

## How it was measured

- **The land.** `node tools/capture/rig.mjs <shots.json> --sheet --base http://localhost:8084`: eight spots in
  Stillhome at day, dusk and night (`scene: overland, region: dream`), and the Vale's land at Thornwick at the same three
  hours, the same camera, as the reference. The phone frame is 390 × 844.
- **The dreads.** `node tools/actor-lab/creatures-sheet.cjs … --only wickwifef,sheetedf,hushf,opendoorf,lastwordf`: each
  beside the KayKit knight at its height in the game, at idle, its tell (Cast) and its blow (Heavy). In the game,
  `node tools/capture/stage.mjs --show cast …`: the five, the Sleeper, the knight, a skeleton warrior and the wraith in a
  Barrows room at the game's scale, idle, cast and heavy.
- **The tells.** `stage.mjs --show fx --foes wickwife,sheeted,hush,opendoor --lv 12` and `--bosses the_last_word`: a
  real fight against a quiet party, from each one's first tell, +0 to 1.3 s (1.8 s for the boss).
- **The cost.** `node tools/capture/figperf.mjs --dream`: draws and triangles a frame, counted at the WebGL context, at
  five spots, against Thornwick's gate. The uncanny pieces' own group was counted in the page (its meshes and triangles).
- **Scores, 1–10.** **Read**: the silhouette at play size, and whether it reads at all from the game's camera.
  **Uncanny**: the one or two wrong things read, and nothing else is wrong. **Fit**: it sits in the game's look, Luminati
  and the KayKit cast. **Cost**: 10 is free on the owner's phone. The mean is the score.

## Round 1

![Round 1 against round 2: the green by day, the north houses, the orchard, the meadow at dusk, the green by night](img/dream/land-before-after.jpg)

### The region as a whole, against the Vale

**4.5.** At the game's camera Stillhome read as **the Vale on a summer day in a haze**. Luminati's bright grass and its
speckle of flower tufts covered half of every frame. The top of the frame was a dull haze. At dusk it was the Vale's
golden hour. At night it was Luminati's saturated navy. Nothing in the frame said *dream*, except a piece when it was big
enough to read. Most weren't.

### The pieces

| Piece | Read | Uncanny | Fit | Cost | Mean | What didn't work |
|---|---|---|---|---|---|---|
| The twins | 7 | 5 | 9 | 9 | 7.5 | Luminati's own cottage three times. The repetition reads only when two are in the frame |
| The flower beds | 2 | 2 | 6 | 8 | 4.5 | Twelve small heads a speckle. "Facing you" can't read at 56 px |
| The wax house | 6 | 3 | 7 | 8 | 6.0 | A sag of 0.55 and drips of half a unit: **any red roof** |
| The tall-door house | 7 | 7 | 7 | 9 | 7.5 | Reads, but first as a chimney or a tower |
| The smoke house | 7 | 6 | 7 | 8 | 7.0 | The column reads at once. The light on the grass read as **yellow paint**, a flat decal |
| The door well | 6 | 3 | 7 | 9 | 6.3 | A well. Its little door is a few pixels |
| The big chair | 7 | 7 | 7 | 9 | 7.5 | Reads as a chair, too big |
| The bed | 5 | 6 | 8 | 10 | 7.3 | Small, but a bed in a field reads |
| The loop fence | 3 | 2 | 6 | 8 | 4.8 | Dark posts on dark grass: a **scribble** |
| The wall and its cart | 5 | 4 | 6 | 9 | 6.0 | A box stuck to a wall. "Gravity" doesn't come through |
| The steps | 7 | 6 | 7 | 9 | 7.3 | Read |
| The bent lamps | 4 | 2 | 7 | 9 | 5.5 | A gentle bend read as a **straight post** |
| The signpost | 2 | 1 | 6 | 10 | 4.8 | Arms turned to the camera are seen end on: **nothing** |
| The gates | 3 | 3 | 6 | 9 | 5.3 | Brown on green, thin. Posts |
| The hay table | 6 | 6 | 7 | 9 | 7.0 | Reads as a stall at first |
| The washing line | 5 | 4 | 7 | 9 | 6.3 | The faces in the sheets don't read at play size |
| The hand oaks | 7 | 7 | 6 | 7 | 6.8 | The hand reads. The leaf clumps on the fingertips are green balls |
| The shadow | 4 | 5 | 7 | 10 | 6.5 | A dark streak on the lane. It works when you notice it |
| The orchard | 6 | 2 | 8 | 7 | 5.8 | Nine tiles apart, the crowns ran together: **a wood**. The sameness was lost |
| The ground (Luminati's grass) | — | 2 | 8 | 8 | — | Bright green and a speckle of flowers: summer, not "too even" |

### The dreads (round 1)

![Round 1: the model sheet](img/dream/dreads-sheet-r1.jpg)

![Round 1 in the game, idle, cast and heavy, beside the knight, a skeleton warrior and the wraith](img/dream/dreads-in-game-r1.jpg)

| Dread | Read | Uncanny | Fit | Cost | Mean | What didn't work |
|---|---|---|---|---|---|---|
| The Wickwife | 5 | 8 | 7 | 10 | 7.5 | The dress near black: on a dark floor only the arms and the cage read. The cage is small and its flame a spark |
| The Sheeted | 4 | 3 | 6 | 8 | 5.3 | Its heads were **balls sat on top** of the sheet, faces like ducks' bills. The hem flared out into a **hat's brim**. The roll showed the hollow underneath |
| The Hush | 8 | 8 | 7 | 10 | 8.3 | Reads; the pose carries. The dent doesn't show at 56 px |
| The Open Door | 3 | 4 | 7 | 10 | 6.0 | A bug: the leaf was built at the origin and lay on the floor in front of it |
| The Last Word | 8 | 7 | 7 | 10 | 8.0 | Reads: two men tall, the dark hood. The mouth is small |
| The Sleeper | 6 | 2 | 9 | 9 | 6.5 | A villager in a grey dress. Nothing says asleep |

### The tells (round 1)

![Round 1: each dread's first tell in a real fight](img/dream/tells-r1.jpg)

- **Wickwife (7):** the cone fills under her and lands white.
- **Sheeted (7):** its lane is plain, and the rush carries it to the lane's end.
- **Open Door (7):** the lane's marks run back toward the door, then the slam.
- **Hush (3):** every Hush in the wave started its tell on the same tick (each one's first at half its interval), so the
  room's five blinked at once onto the healer. The grey ring was lost under them and the crop missed it.

### Cost (round 1)

Not measured with figperf in round 1. The pieces were already merged by material into one group (one draw a material),
which round 2 measures.

## What changed

**The land** (`tools/render3d/world.js`, `src/render3d/convert.js`, `src/sim/dream.js`):
1. **The ground:** a lawn of its own (`dream_lawn`): too even, mown in broad stripes nobody mowed, drained to olive.
   Luminati grows its tufts only on its own grass tops, so the speckle is gone.
2. **The grade:** saturation 0.62 → 0.55, the near-blacks toward the bruise (`shadowsTint`), the night's fill, moon and
   sky toward violet (`DREAM_KEYFRAMES`). (The haze was thinned before round 1's captures: at 1.7× the base fog the top
   half of the first test frame was milk; 0.7× since.)
3. **The lamp's cage:** sixteen bars of pale iron past the north and west edges, leaning in, out of the haze
   (`fog: false`): the one thing every northward frame has that the Vale doesn't.
4. **The wax house:** the sag doubled (1.05), the drips 0.7–2.2 units, the beads bigger.
5. **The bent lamps:** over like a reed in a flood: up 3.9 and the lamp hung 2.15 out at head height, thicker iron.
6. **The signpost:** a man and a half tall, its four arms all pointing back the way you came (west), arrowheads on.
7. **The flower beds:** seven tall flowers each, their heads big, every face to the camera, a dark bruise middle.
8. **The loop fence** whitewashed and taller, three rails. **The gates** weathered silver-grey and taller.
9. **The light on the grass:** a soft radial falloff (an alpha map), not a flat decal; under the lamps a square of it.
10. **The orchard:** twelve apart, three by four. The sameness reads.
11. **The dreads stood about** off the lane (the Sleepers had stood on it).

**The dreads** (`tools/actor-lab/creatures.js`; rebaked, `models.mjs`):
1. **The Open Door:** the leaf built round its hinge (the bug).
2. **The Sheeted:** the heads now push the sheet up from under it, each head's cloth on its own bone so they shift.
   The faces are the cloth's own shape (a brow, a nose, an open mouth's hollow, darker in the hollows). The hem hangs as
   a skirt to the ankles, and a crowd of bare feet shows out from under it. The rush is a surge along the lane, low and
   long, no pitch: pitched, it showed the hollow. The grey is a step darker.
3. **The Wickwife:** the dress a bruise-grey (`#4a4252`), the cage a third bigger, the flame twice the size.

**The tells** (`src/sim/battle.js`): each dread's first tell is staggered by who it is (0.35–0.85 of its interval), so a
wave's don't all go at once.

## Round 2

![The Vale and Stillhome at the same camera, round 2](img/dream/vale-vs-stillhome.jpg)

### The region as a whole

**7.0.** It no longer reads as the Vale. By day it's a drained, too-even lawn under a lamp's amber, a hamlet with its
roofs melting, its lamps bent and lit at noon, figures standing where nobody should. At dusk the cage's long shadows
reach across the meadow from nothing you can see in the frame: an accident of the build, and the most unsettling thing
in it. By night it's a bruise, with the lamps' tallow the only warm light. It's still a Vale hamlet: the brief's
"almost right".

### The pieces

| Piece | Round 1 | Round 2 | Read · Uncanny · Fit · Cost now | Still wrong |
|---|---|---|---|---|
| The twins | 7.5 | 7.8 | 7 · 6 · 9 · 9 | The repetition is clearer beside the identical beds; it still needs two in the frame |
| The flower beds | 4.5 | 6.5 | 6 · 6 · 7 · 7 | A crowd of pale heads reads; "watching" only half reads at play size |
| The wax house | 6.0 | 7.8 | 8 · 8 · 7 · 8 | Reads at once. The walls stand straight under it: a slump of the walls would finish it |
| The tall-door house | 7.5 | 7.5 | 7 · 7 · 7 · 9 | Not changed. It reads as a tower first |
| The smoke house | 7.0 | 7.8 | 7 · 8 · 8 · 8 | The falling-in light reads by dusk. By day it's soft |
| The door well | 6.3 | 6.3 | 6 · 3 · 7 · 9 | **Not fixed:** the door is too small for play size |
| The big chair | 7.5 | 7.5 | 7 · 7 · 7 · 9 | — |
| The bed | 7.3 | 7.3 | 5 · 6 · 8 · 10 | — |
| The loop fence | 4.8 | 5.3 | 4 · 4 · 6 · 7 | **Still a scribble.** Luminati's `fence_wood` is red-brown under any tint; it needs its own pale rail |
| The wall and its cart | 6.0 | 6.0 | 5 · 4 · 6 · 9 | **Not fixed:** reads as a box on a wall |
| The steps | 7.3 | 7.3 | 7 · 6 · 7 · 9 | — |
| The bent lamps | 5.5 | 7.8 | 7 · 8 · 7 · 9 | A shepherd's crook over the lane, lit at noon |
| The signpost | 4.8 | 7.0 | 7 · 6 · 7 · 8 | Reads as a signpost; "all one way" reads when you look |
| The gates | 5.3 | 6.0 | 5 · 5 · 6 · 8 | Three gates in a row read from the path only |
| The hay table | 7.0 | 7.0 | 6 · 6 · 7 · 9 | — |
| The washing line | 6.3 | 6.3 | 5 · 4 · 7 · 9 | **Not fixed:** the faces in the sheets don't read at play size |
| The hand oaks | 6.8 | 6.8 | 7 · 7 · 6 · 7 | The fingertip leaves are still green balls |
| The shadow | 6.5 | 6.5 | 4 · 5 · 7 · 10 | — |
| The orchard | 5.8 | 7.5 | 7 · 7 · 8 · 8 | One tree in rows: the sameness reads |
| The lamp's cage | — | 6.3 | 5 · 7 · 6 · 7 | The depth of field's blur softens it at the frame's top. Seen mostly from the north half |
| The ground | 2 (uncanny) | 6.8 | — · 7 · 6 · 7 | Too even, as asked, but drab. The stripes can read as a texture's seam |

### The dreads

![Round 2: the model sheet](img/dream/dreads-sheet-r2.jpg)

![Round 2 in the game](img/dream/dreads-in-game-r2.jpg)

| Dread | Round 1 | Round 2 | Read · Uncanny · Fit · Cost now | Still wrong |
|---|---|---|---|---|
| The Wickwife | 7.5 | 8.3 | 7 · 8 · 8 · 10 | The shears are thin at 56 px |
| The Sheeted | 5.3 | 7.0 | 6 · 7 · 7 · 8 | A sheet on many feet. The heads are faint bumps from the camera's height |
| The Hush | 8.3 | 8.3 | 8 · 8 · 7 · 10 | The dent is still too small to see |
| The Open Door | 6.0 | 8.5 | 8 · 9 · 7 · 10 | **Seen edge on** (facing across the screen) it's a stick on legs |
| The Last Word | 8.0 | 8.0 | 8 · 7 · 7 · 10 | The mouth is small in the hood |
| The Sleeper | 6.5 | 6.5 | 6 · 2 · 9 · 9 | **Not fixed:** reads as a villager, not a sleepwalker |

Cost: the Wickwife 2,316 triangles, 2 draws; the Sheeted 5,226, 1; the Hush 1,966, 1; the Open Door 1,108, 2; the Last
Word 2,276, 1. Every one is under the goblin's 10,884. A room of five Sheeted is about 26,000 skinned triangles.

### The tells

![Round 2: each dread's first tell in a real fight](img/dream/tells-r2.jpg)

![The Last Word: the hood draws in, the words down their lane, the Sleepers up along it](img/dream/last-word-words.jpg)

- **Hush 3 → 6:** staggered now, each tell its own. The ring reads (an orange rim round a grey fill when it lands).
  There's no flash for the blink: it just arrives.
- **The Last Word (new, 7):** the hood draws in and the lane fills in ash grey with the red at its edge. It lands white,
  and two Sleepers stand up in the lane.
- Wickwife 7, Sheeted 7, Open Door 7: as round 1.

### Cost (round 2)

`node tools/capture/figperf.mjs --dream` (software GL on the cloud box: the draws and triangles are what matter, not the
frame times):

| Scene | Draws | Triangles | Figures (models) |
|---|---|---|---|
| Thornwick, the gate (the budget) | 426 | 722,529 | 17 |
| Stillhome, the lane | 121 | 356,098 | 4 |
| Stillhome, the green | 146 | 393,868 | 3 |
| Stillhome, the north houses | 148 | 421,066 | 5 |
| Stillhome, the orchard | 126 | 354,238 | 4 |
| Stillhome, the field edge | 129 | 354,302 | 4 |

Every uncanny piece together is one group, merged by material: **25 meshes, 29,764 triangles** (the hand oaks' bark
7,686; the custom materials, the smoke and the cage's iron, 8,512). Stillhome is well inside Thornwick's gate: at most
148 draws against 429, and 421,066 triangles against 725,000. Not measured on a phone.

## Left for round 3 (as written after round 2)

1. **What's too small for play size:** the well's door, the sheets' faces, the Hush's dent, the Last Word's mouth. Scale
   them up, or let them go.
2. **The loop fence and the wall's cart** don't land. The fence wants a pale rail of its own (not Luminati's
   `fence_wood`). The cart wants its wheels and shafts to read: bigger, and the wall lower.
3. **The Open Door edge on:** give the frame depth (a step, a porch roof), or keep it facing a little toward the camera.
4. **The Sleepers** want a sleepwalker's walk: arms out, eyes shut.
5. **The south edge:** Luminati's outer scenery (its border trees, green and autumn orange) is the most saturated thing
   in the bottom of every south-facing frame. It needs the dream's own (the same tree cloned, drained) or none.
6. **The lawn's stripes** can read as a seam. They could be wider, or broken by a mower's turn at the lane.
7. **Stillness in motion:** the wind is held at 0 (`gradeByHour`), but no motion trace was taken. Nothing was checked
   in motion.
8. **On a phone:** nothing here has been seen on the owner's phone.

## Round 3

The coordinator, on round 2: *"At the game's camera it reads as a calm village on a flat olive lawn."* The boldest pieces
sat outside the main framings, and the arrival showed mostly ordinary cottages. The asks:
- a first screen that says "something's wrong here" in two seconds;
- more wrong scale, read from the camera;
- a lawn that's too perfect, not unfinished;
- the lamp felt overhead;
- the south border gone;
- the Sheeted's faces and its glow;
- the Open Door side on;
- the Sleepers.

The owner, then: *"Add the motes or sparkle effects but darker for this type of level"* (this land alone).

![The arrival, round 2 and round 3, day, dusk and night](img/dream/r3-arrival-r2-vs-r3.jpg)

### What changed

**The first screen** (`src/sim/dream.js`). The arrival moves to (10.5, 81.5) on the lane, and four of the strongest
wrongnesses stand round it, none on the lane, none down-screen of the hero taller than a man:
- up-screen, **a cottage sunk to its eaves** in the lawn, the lawn rippled round it in stopped rings;
- up the lane, **the kitchen chair the size of a cottage**;
- down-right, **a teacup and saucer the size of a hand cart**, a spoon left in the cold tea;
- beyond it, **a pair of carter's boots the size of a hay wain**, unlaced;
- down-left, **a doorway standing alone on the open lawn**, its door open on a black you can't see past, with a Sleeper
  standing in it (you can walk through it, between its walled jambs, to the same lawn);
- a Hush standing a few steps off the lane.

The twins move along the lane to frame the second screen, each with its flower bed.

**New and cut** (`tools/render3d/world.js` `buildDream`):
- **A staircase of kitchen chairs**, each stood on the last one's seat, up past the cottages' eaves.
- **A lawn bed of flowers in perfect rows**, six by five, every face turned to you.
- **Cut: the loop fence.** It was a scribble at every size tried.
- **The well's door** is a full front door, taller than the curb (it was a hand tall).
- **The sheets' faces** are twice the size, with a mouth's shadow.

**The lamp, overhead.**
- The sixteen short bars are now **ribs**: up out of the lawn past the north and west edges, curving in toward the lamp's
  crown over the village's middle (30 units up), so they rise across the top of a frame and out of it. Out of the haze
  (`fog: false`).
- By night they're the ghost of a cage. At dusk their long shadows lie across the whole lawn.

**The south border.** Luminati's outer scenery is off on this land alone (`BIOMES.dream.env.outerScenery`: false). That
was the green and autumn-orange wood past the edge. Where the lawn stops, **the lamp's foot** runs along the south and
east edges: a riveted band of pale iron.

**The lawn** (`dream_lawn`). A parquet of two-unit squares, each mown the other way, stripes plain in each, blades in it,
a step lighter (sage, not olive). It repeats too perfectly, as asked.

**The motes** (`convert.js` `DREAM_MOTES`, this land alone):
- soot and lamp-black flecks, alpha-blended, a little lit by the sky;
- half rise slowly and half hang still, as the smoke does;
- a few dim bruise and tallow specks, additive and faint, more at night;
- thick round the bent lamps, the cage's feet, the sunk house, the doorway and the chair, and none laid over the lane.

Luminati's sparkle area is turned into a drifting area (its dust areas are the weather's, and a clear sky had them at
nothing). It's tagged `emberExhibit`, which the game's rule against floating dots (`ground.js`) lets through for a level
that asks. Thornwick has none, so the browser suite's check still holds. Two pools, so two draws.

**The dreads** (`tools/actor-lab/creatures.js`, rebaked):
- **The Sheeted:**
  - the faces pressed in deeper (twice the relief: a nose, a brow, a chin);
  - the eyes' and the open mouth's hollows near black;
  - its figure glow capped (`world.js` `GLOW_CAP`): its pale sheet had read as a lit lamp.
- **The Open Door:**
  - its frame 0.36 deep, not 0.16, with a porch hood over it and a sill;
  - the whole door turned a third of the way to its right (YAW 0.5) on its heron's legs, so its face shows from the side.
- **The Sleeper:**
  - a nightgown a step paler;
  - a face of its own, eyes shut (`faces.js` expression `asleep`, `faces.json` `sleeper`);
  - its idle KayKit's `Spellcasting` (both arms out in front) and its walk `Walking_C` at 6 fps, a slow drag.

### The region as a whole

![The Vale and Stillhome's arrival at the same camera, round 3](img/dream/r3-vale-vs-stillhome.jpg)

**8.3** (round 2: 7.0). The first screen passes the two-second test:
- a sunk cottage in rippled grass;
- a teacup you could bathe in;
- boots bigger than the bed beside them;
- a chair over the lane;
- a doorway to nothing;
- iron ribs going up out of the frame.

The lawn reads as an unnatural, too-perfect parquet, not unfinished ground. The rest of the village still reads as a
village, its pieces wrong one or two at a time, as the brief asked.

What's still weak:
- **The south and east edges:** past the iron band is a pale void, the background's colour. It reads as the edge of
  something, not as the world falling off, but it's a decision for the owner.
- **The top of most frames:** pale haze between the ribs.

![Round 2 and round 3: the green, the north houses, the orchard, the meadow at dusk, the green by night](img/dream/r3-land-r2-vs-r3.jpg)

### The pieces

| Piece | Round 2 | Round 3 | Read · Uncanny · Fit · Cost now | Note |
|---|---|---|---|---|
| **The arrival's first screen** | 5.0 | **8.5** | 9 · 9 · 7 · 9 | Round 2's: a chair, a sheet and a bed on a flat lawn. Round 3's: five wrongnesses and the ribs at once |
| The sunk cottage (new) | — | 8.5 | 9 · 9 · 8 · 8 | The strongest single read: grass as water |
| The teacup (new) | — | 8.5 | 9 · 9 · 7 · 9 | Reads at a glance beside the hero |
| The boots (new) | — | 8.0 | 9 · 8 · 7 · 8 | The bed beside them sets their scale |
| The doorway (new) | — | 7.0 | 6 · 8 · 7 · 7 | Its black reads; at the arrival's left edge it's often half cut by the frame |
| The chairs' staircase (new) | — | 6.5 | 5 · 7 · 7 · 7 | Climbs, but small (each chair 1.7×). Bigger chairs would read better |
| The flower crowd (new) | — | 7.0 | 7 · 7 · 7 · 7 | Rows of pale faces on the green |
| The lamp's foot (new) | — | 6.0 | 6 · 5 · 6 · 7 | The edge reads as the lamp's, but the void past it is pale and flat |
| The twins | 7.8 | 8.0 | 8 · 7 · 9 · 8 | Three in a row on the second screen, the same flower bed before each |
| The flower beds | 6.5 | 6.5 | 6 · 6 · 7 · 7 | — |
| The wax house | 7.8 | 7.8 | 8 · 8 · 7 · 8 | — |
| The tall-door house | 7.5 | 7.5 | 7 · 7 · 7 · 9 | Not changed |
| The smoke house | 7.8 | 7.8 | 7 · 8 · 8 · 8 | — |
| The door well | 6.3 | 6.8 | 7 · 6 · 7 · 7 | A full door now: reads as one. The signpost stands in front of it from the green |
| The big chair | 7.5 | 8.0 | 8 · 8 · 7 · 9 | On the arrival's first screen now |
| The bed | 7.3 | 7.5 | 6 · 7 · 8 · 9 | Beside the boots it reads small: the scale joke lands both ways |
| The loop fence | 5.3 | **cut** | — | A scribble at every size |
| The wall and its cart | 6.0 | 6.0 | 5 · 4 · 6 · 9 | **Still not fixed** |
| The steps | 7.3 | 7.3 | 7 · 6 · 7 · 9 | — |
| The bent lamps | 7.8 | 7.8 | 7 · 8 · 7 · 9 | — |
| The signpost | 7.0 | 7.0 | 7 · 6 · 7 · 8 | — |
| The gates | 6.0 | 6.0 | 5 · 5 · 6 · 8 | — |
| The hay table | 7.0 | 7.0 | 6 · 6 · 7 · 9 | — |
| The washing line | 6.3 | 6.5 | 6 · 5 · 7 · 8 | The faces twice the size. At play size they're a lump in the sheet, no more |
| The hand oaks | 6.8 | 6.8 | 7 · 7 · 6 · 7 | The fingertip leaves still green balls |
| The shadow | 6.5 | 6.5 | 4 · 5 · 7 · 10 | — |
| The orchard | 7.5 | 7.5 | 7 · 7 · 8 · 8 | — |
| The lamp's cage | 6.3 | **8.5** | 9 · 9 · 7 · 8 | Ribs up out of the frame. By night the ghost of a cage. At dusk their shadows over everything |
| The lawn | 6.8 | 7.5 | 7 · 8 · 7 · 8 | Too perfect, as asked, and lighter. From close it can read as parquet flooring: a lawn laid like a floor isn't wrong for a dream |
| **The motes** (new) | — | 6.0 | 5 · 7 · 6 · 9 | Do they add dread, or noise? **Dread, faintly.** Soot hanging still against the pale sky band, between the ribs and round the sunk house, reads as the air inside a sooty glass. Over the lawn they're lost, and at 2–5 px they never read as noise. They don't cross the lane or a tell. **By night they're lost entirely:** soot on a bruise, and the dim specks too faint to show, against the owner's "a little more visible at dusk and night". Round 4: the dim specks brighter by night. More or bigger soot would start to read as dirt on the screen |

![The motes at dusk and by night: the arrival, a bent lamp](img/dream/r3-motes-dusk-night.jpg)

### The dreads

![Round 3 in the game: idle, walk, heavy](img/dream/r3-dreads-in-game.jpg)

![Side on (the camera's right): the Open Door, the Sheeted, the Sleeper walking](img/dream/r3-dreads-side-on.jpg)

![The model sheet: the Sheeted's faces and the Open Door, front and through its clips](img/dream/r3-dreads-sheet.jpg)

| Dread | Round 2 | Round 3 | Read · Uncanny · Fit · Cost now | Note |
|---|---|---|---|---|
| The Wickwife | 8.3 | 8.3 | 7 · 8 · 8 · 10 | — |
| The Sheeted | 7.0 | 7.8 | 7 · 8 · 7 · 9 | The faces read at 56 px as dark hollows pressed into the grey (eyes, an open mouth). Its glow is gone: a sheet, not a lamp |
| The Hush | 8.3 | 8.3 | 8 · 8 · 7 · 10 | — |
| The Open Door | 8.5 | 8.8 | 9 · 9 · 7 · 10 | Side on, a slab with a hood, not a stick. Front on, the porch reads |
| The Last Word | 8.0 | 8.0 | 8 · 7 · 7 · 10 | — |
| The Sleeper | 6.5 | 7.0 | 7 · 5 · 9 · 9 | Arms out before it as it drags along: a sleepwalker. The shut eyes don't show at 56 px |

The tells weren't recaptured. Their sim and their marks are as round 2, and the Open Door's turn is the model's alone.

### Cost (round 3)

`node tools/capture/figperf.mjs --dream` (software GL: the draws and the triangles):

| Scene | Draws | Triangles | Figures (models) |
|---|---|---|---|
| Thornwick, the gate (the budget: ≤ 429, ≤ 725,000) | 426 | 722,529 | 17 |
| Stillhome, the arrival | 133 | 288,108 | 5 |
| Stillhome, the lane | 156 | 290,106 | 5 |
| Stillhome, the green | 161 | 308,752 | 4 |
| Stillhome, the north houses | 163 | 322,548 | 5 |
| Stillhome, the orchard | 133 | 270,354 | 4 |
| Stillhome, the field edge | 131 | 276,554 | 4 |

- **The uncanny kit's group:** 30 meshes (one a material), 49,582 triangles (round 2: 25, 29,764). The new pieces'
  custom materials (porcelain, tea, leather, the cage's iron) are 21,012 of them.
- **The motes:** two pooled particle draws.
- **The total fell** against round 2 (354,238–421,066): the outer wood is gone.
- **Visibility** (`node tools/capture/visibility.mjs dream`, new): the arrival and the lane and the orchard path every
  few steps, 16 subjects, every one wholly in view (1.0; the bar 0.5).

## Left for round 4 (as written after round 3)

1. **The edges.** The pale void past the lamp's foot is the owner's call: an amber glass wall beyond the band, a darker
   void, or Luminati's wood drained.
2. **The chairs' staircase** wants bigger chairs. **The doorway** wants moving a step into the frame.
3. **Still not fixed:** the wall and its cart; the hand oaks' fingertip leaves.
4. **The Sleepers' shut eyes** and the sheets' faces don't read at play size and probably never will. The poses carry
   them.
5. **The motes by night** want their dim specks brighter (they don't show). **Stillness in motion and the motes' drift** haven't been seen in a motion trace, only in stills.
6. **On a phone:** nothing here has been seen on the owner's phone.

## Round 4

The owner: *"Do round 4, we should be using the lumini engine"*. Stillhome already rendered in Luminati. The coordinator
read the ask as: build the pieces and the effects with Luminati's **own** engine features wherever it has them, not a
hand-built kit beside it. The uncanny versions come from handing Luminati's own builders wrong options and standing them
wrong. Also on the list: round 3's "still to do", the coordinator's, and anything round 3's critic said was weakest.

![The arrival, round 3 and round 4, day, dusk and night](img/dream/r4-arrival-r3-vs-r4.jpg)

### Whose is what

Round 3's land was mostly ours: `buildDream` drew every uncanny piece with a builder of its own, in Luminati's textures
but not with its props. Round 4 moves everything Luminati has a builder for onto it.

| Part | Round 3 | Round 4 |
|---|---|---|
| The twins, the orchard, the bent lamps' lights | Luminati's (level objects) | Luminati's (unchanged) |
| The sunk, wax, tall-door and smoke cottages | **ours** (`cottage()`: boxes, a roof grid) | **Luminati's house** (`factory.house`): sunk 2.45; the wax house cut every 0.12 along its length and its roof, eaves and walls' top sagged and run down in tongues; the tall-door house's door drawn out ×2.55; the smoke house's windows and door given the dark |
| The big chair, the chairs' staircase | **ours** (`kitchenChair()`) | **Luminati's chair** (`factory.chair`) ×6, and six stacked at ×3.2 |
| The bed | ours | **Luminati's bed** |
| The door well | ours (a curb, posts, a roof) | **Luminati's well**; its front door ours, in its `door` texture |
| The hay table | ours (turned legs, a lathe of hay) | **Luminati's table** (its legs drawn out ×2) and **its haystack** |
| The steps | ours (stone boxes) | **Luminati's staircase** |
| The bent lamps | ours (tubes) | **Luminati's lamp post**, cut every 0.07 up its height and bent along a spine, its lantern head-down, lit at noon (its glass given the tallow) |
| The wall and its cart | ours (boxes, a cart of planks) | **the set-piece kit's broken wall** ×2 and **its overturned cart**, stood on the wall's face (`loadSetPieceKit`, then `factory.debris`) |
| The hand oaks | ours, leaves as balls | the hands ours; **the last leaves Luminati's foliage cards** (its billboard leaf material, its broadleaf's clump of two) |
| The teacup, the boots, the doorway, the flowers, the sheets, the gates, the signpost, the shadow, the cage | ours, in our own materials (porcelain, tea, leather, sole, the cage's iron) | **still ours**: Luminati has no crockery, boots, lone doorway, gate or one-way signpost (its signpost turns each arm its own way). But they're now **in Luminati's library materials** (its lime-wash, dirt, dark planks and metal; the cage its metal with the fog off), not five materials of ours. Four of ours are left: the void, the tallow glass, the shade and the light pools |
| The merge | our builder's own groups | **Luminati's `mergeStatic`** over its props and ours together: a draw a material |
| The motes | Luminati's area emitter (its sparkle preset made an area) | the same, retuned (below) |
| The still smoke | ours (a solid lathe column) | **Luminati's smoke particles** held still: four areas up a leaning column, no rise, wind, turbulence or spin, each puff 40–60 s with a 30 % fade |
| The oil's mist | — | **Luminati's smoke** as a slow area along the cut edge, the still smoke's pool |
| The lens | the grade alone (`DREAM_GRADE`) | **Luminati's post settings**: its bloom stronger and warmer on the dream (`DREAM_BLOOM`: the lamps and lit windows haloed); its tilt-shift band narrower (`DREAM_TILT` 0.7: the top and bottom of the frame soft); its grade's vignette in bruise, its highlights tallow, a little grain and fringe. Every other level's are put back as they were |

### What changed (the list)

1. **The ground past the lamp's foot** (round 3's pale void, the owner's call). Chosen: **the field stops at a cut
   edge over the lamp's oil, its roots hanging down into it like wicks.** Under Luminati's own grass lip the soil is cut
   clean in bands (its `cliff` and `dirt_side`), and out of the sod's underside hang the roots, pale as wicks, the long
   ones dark where they reach the oil. The oil lies still and dark under the whole land and out to the haze, and the
   cage's ribs stand in it. Why this one: it makes the edge part of the story. Stillhome is the wick bed of the
   lamp that keeps its sleepers, and the land drinks from it. It also reads from the game's camera on every south and
   east edge, which the glass floor (transparent, lost at 30°) and the lamp's base from inside (a wall) wouldn't. Round
   3's riveted band is gone.
2. **The chairs' staircase** is bigger: Luminati's chair at ×3.2, each on the last one's seat, up past the roofs.
3. **The motes** are denser (×1.6 rising, ×1.1 hanging, the dim specks ×0.3 of the area, not ×0.18) and darker. The
   soot is a step nearer black and a little bigger (0.15–0.28). The dim specks are brighter (alpha 0.8, hdr 1.8) and
   show by night (night visibility 0.8). They're still clear of the lane and the tells.
4. **The small faces:**
   - **The Sleepers:** a dark nightgown (`#3e3848`), a porcelain face over it, and the shut eyes drawn heavy
     (`faces.js` `asleep.shut`: a sunk socket and a thick lash line curved down). Rebaked; `models.mjs` rerun.
   - **The sheets' faces** got the eyes' hollows.
   - **The Sheeted** is accepted as round 3 left it: its hollows read as a face at 56 px.
5. **The wall and its cart** use Luminati's kit. **The hand oaks' leaves** are its leaf cards. Round 4's first try, a
   crown of them, made the oak a tree and lost the hand. There are three small clumps now, at the fingertips.
6. **Round 3's weakest** (the lamp's foot, the motes, the wall and cart, the gates, the chairs' staircase, the flower
   beds, the shadow, the washing line): the first five are above. The gates, the flower beds and the shadow are as
   they were.

![Round 3 and round 4: the north houses, the green, the smoke house at dusk, the meadow, the field's stairs, the green by night](img/dream/r4-land-r3-vs-r4.jpg)

![The wax house sagging, the tall door through the thatch, the hand oak's last leaves; the bent lamp beside the stacked chairs](img/dream/r4-pieces-close.jpg)

![The south edge, round 3's iron band and round 4's cut edge over the oil](img/dream/r4-edge-r3-vs-r4.jpg)

### The region as a whole

**8.6** (round 3: 8.3). The village now sits in Luminati's own look: its plaster, timber, thatch, windows and flower boxes
on every cottage, its chair, bed, well and lamp post. The wrongness comes from how they're built and stood, not from a
second kit beside them. The wax house's roof running down over its windows is the best new read. The edge now means
something: from the meadow and the field it reads as a sod cut out of the world with roots hanging into a dark lamp.

What's weaker than round 3:
- **The void past the north and west edges** is the oil seen far off: a flat brown in the arrival's top left where round
  3's was pale haze. It's heavier and darker, and only at the cut does it read as oil.
- **The cage's ribs** in Luminati's metal are banded and darker. They're less of a ghost by night, more of a chain by
  day.
- **The still smoke** is Luminati's soft puffs now. In a still it reads as ordinary smoke. Round 3's solid column read as
  *stopped* at a glance. It holds dead still in play (no rise, no wind), but nobody has seen that in a motion trace.

### The pieces

| Piece | Round 3 | Round 4 | Read · Uncanny · Fit · Cost now | Note |
|---|---|---|---|---|
| **The arrival's first screen** | 8.5 | 8.5 | 9 · 9 · 8 · 8 | Every thing in it is Luminati's or in its materials; the brown oil top left is heavier than round 3's haze |
| The sunk cottage | 8.5 | 8.5 | 9 · 9 · 9 · 7 | Luminati's house to its eaves (2.15 first showed its walls: a low cottage, not a sunk one) |
| The teacup | 8.5 | 8.3 | 9 · 9 · 7 · 8 | Lime-wash white is matte: no glaze |
| The boots | 8.0 | 8.0 | 9 · 8 · 7 · 8 | Tan, a suede more than a leather |
| The doorway | 7.0 | 7.0 | 6 · 8 · 7 · 7 | Not changed |
| The chairs' staircase | 6.5 | **8.0** | 8 · 8 · 8 · 8 | Climbs past the roofs; reads as chairs, stacked |
| The flower crowd | 7.0 | 7.0 | 7 · 7 · 7 · 7 | — |
| The cut edge and its wicks (was the lamp's foot) | 6.0 | **7.5** | 7 · 8 · 8 · 7 | The sod cut, the wicks hanging into the oil; the oil far off a flat brown |
| The twins | 8.0 | 8.0 | 8 · 7 · 9 · 8 | — |
| The wax house | 7.8 | **8.5** | 9 · 9 · 9 · 7 | Luminati's house melting: the ridge down, the eaves in tongues over the windows |
| The tall-door house | 7.5 | 7.5 | 7 · 7 · 8 · 8 | The door drawn out reads as a door in a tower of wall; the tiny high windows are gone with our cottage |
| The smoke house | 7.8 | 7.3 | 7 · 6 · 9 · 7 | The house is better; its smoke reads as smoke, not stopped smoke, in a still |
| The door well | 6.8 | 7.0 | 7 · 6 · 8 · 7 | Luminati's well, its door ours |
| The big chair | 8.0 | 8.3 | 8 · 8 · 9 · 8 | Luminati's chair ×6, its grain at the giant's scale |
| The bed | 7.5 | 7.5 | 6 · 7 · 9 · 8 | Luminati's |
| The wall and its cart | 6.0 | 6.3 | 5 · 5 · 8 · 7 | Luminati's quality; the cart on the wall's face still hard to read from the camera |
| The steps | 7.3 | 7.3 | 7 · 6 · 8 · 8 | A joiner's staircase on the lawn, its rail to nowhere |
| The bent lamps | 7.8 | **8.3** | 8 · 9 · 8 · 8 | Bent across the camera's line now (toward it they read as short straight posts), lanterns head-down |
| The signpost | 7.0 | 7.0 | 7 · 6 · 7 · 8 | Ours (see above) |
| The gates | 6.0 | 6.0 | 5 · 5 · 6 · 8 | Not changed: still read as posts from the camera |
| The hay table | 7.0 | 7.5 | 7 · 7 · 8 · 8 | Luminati's table and stack |
| The washing line | 6.5 | 6.8 | 6 · 6 · 7 · 8 | The eyes' hollows: a face, just, at play size |
| The hand oaks | 6.8 | 7.3 | 7 · 7 · 8 · 7 | Luminati's leaf cards at the fingertips; the hand still reads |
| The shadow | 6.5 | 6.5 | 4 · 5 · 7 · 10 | — |
| The orchard | 7.5 | 7.5 | 7 · 7 · 8 · 8 | — |
| The lamp's cage | 8.5 | 8.0 | 9 · 8 · 8 · 7 | Luminati's banded metal: darker, chain-like by day, less of a ghost by night |
| The lawn | 7.5 | 7.5 | 7 · 8 · 7 · 8 | — |
| **The motes** | 6.0 | **7.0** | 6 · 8 · 7 · 8 | Dread, more than faintly now: soot thick round the sunk house and the lamps by day, a haze of it at dusk, and by night dim soot specks with a few bruise and tallow ones over the violet lawn and the lit lane. They're still not noise: 2–5 px, never over the lane's middle |
| **The lens** (new) | — | 7.0 | 7 · 7 · 8 · 6 | Halos on the lamps, the frame's top and bottom soft, a bruise vignette: a dream's edges. The grain and fringe are faint at phone size |

![The motes at dusk and by night, round 3 and round 4](img/dream/r4-motes-r3-vs-r4.jpg)

### The dreads

![The Sleeper, round 3 and round 4, idle and walking (×3)](img/dream/r4-sleeper-r3-vs-r4.jpg)

| Dread | Round 3 | Round 4 | Read · Uncanny · Fit · Cost now | Note |
|---|---|---|---|---|
| The Sheeted | 7.8 | 7.8 | 7 · 8 · 7 · 9 | Accepted as it is: its hollows read as a face at 56 px |
| The Sleeper | 7.0 | **7.8** | 8 · 7 · 9 · 9 | A pale face over a dark gown: the face reads first, and its shut eyes read as two dark lids at ×3. At 56 px they're two dark marks, eyes or shut |

The Wickwife, the Hush, the Open Door and the Last Word aren't changed (8.3, 8.3, 8.8, 8.0).

### Cost (round 4)

`node tools/capture/figperf.mjs --dream` (software GL: the draws and the triangles):

| Scene | Draws (r3 → r4) | Triangles (r3 → r4) |
|---|---|---|
| Thornwick, the gate (the budget: ≤ 429, ≤ 725,000) | 426 | 722,529 |
| Stillhome, the arrival | 133 → 141 | 288,108 → 326,134 |
| Stillhome, the lane | 156 → 163 | 290,106 → 328,460 |
| Stillhome, the green | 161 → 178 | 308,752 → 348,880 |
| Stillhome, the north houses | 163 → 180 | 322,548 → 362,636 |
| Stillhome, the orchard | 133 → 147 | 270,354 → 310,304 |
| Stillhome, the field edge | 131 → 148 | 276,554 → 316,338 |

- **The uncanny group:** 37 merged meshes, 68,742 triangles (round 3: 30, 49,582), plus the hand oaks' leaf cards (one
  mesh, 36). The extra triangles are the slices: the bent posts cut every 0.07 (the cage's and lamps' metal, 17,664)
  and the wicks (rope, 12,572).
- **The extra draws:** Luminati's cottage brings more materials than ours (its trim, glass and flower boxes), plus one
  particle pool for the still smoke and the mist.
- **A trap, measured:** the first build drew 157–251. Luminati's `mergeStatic` can't merge an indexed geometry with an
  unindexed one, and the sliced houses and posts were unindexed. That left every material they shared (plaster,
  timber, metal, stone) unmerged. Indexing the slices fixed it.
- **Visibility** (`node tools/capture/visibility.mjs dream`): 16 subjects, every one wholly in view (1.0).

## Still to do (round 5)

1. **The oil far off.** It's a flat brown past the north and west. It wants a sheen (the lamp's flame on it), or the
   haze carried lower over it.
2. **The cage:** Luminati's banded metal or round 3's pale smooth iron? Round 3's read better as a lamp's cage. This
   round's fits the world's look better.
3. **The still smoke** wants a motion trace to show it's stopped. If it reads as ordinary smoke in play too, it needs
   bigger, denser puffs, or the solid column back inside the puffs.
4. **Not changed:** the gates, the flower beds, the shadow, the doorway at the frame's edge.
5. **On a phone:** nothing here has been seen on the owner's phone yet.

## Round 5

The dreads became fights on Stillhome in round 5. That round is written up in the proposal,
[§7](./dream-region-proposal.md#7-the-dreads-as-fights-on-stillhome-round-5), with its shots at dusk.

## Round 6

The owner played it on the phone: *"Next round do a design review of the area lay out, eg town buildings at one end and
open areas elsewhere. Odd item like chairs or lamps move a bit. Take screen shots, the ground doesn't look good like
other in game regions are we using iluminati engine? Where are the floating moats? Level 59 fights were easy."*

Six things, in the owner's order: the layout, the things that move, the ground, the motes, the fights, and the shots.
Every shot this round is the phone's frame (390 × 844 at DPR 3), at day, dusk and night, round 5 on the left and round 6
on the right, the arrival first. The full-size sheets are the same names in the scratch folder the coordinator collects.

![The arrival, round 5 and round 6, day, dusk and night](img/dream/r6-arrival.jpg)

### The layout: a design review

![Stillhome from above, round 5: everything everywhere](img/dream/r6-plan-before.png)

*Round 5 from above (`node tools/worldmap/dream.mjs --src <a round-5 checkout>`): north is up, the camera looks from the
south-east. Dark boxes are the pieces, circles the camps' reach and arena, the yellow dot the arrival.*

**What was wrong, measured on the plan.**

1. **No village.** The ten buildings (three twins, the wax, tall-door, smoke and sunk houses, the well, the washing
   line, the wall and its cart) were spread over a box 88 tiles east to west (x 4 to 92) and 40 north to south: the sunk
   house at the west edge, the wall and its cart 74 tiles east of it in the field. From the game's camera a frame held
   one building, rarely two, so nothing read as a place.
2. **No open ground.** Between the buildings stood the set pieces: the teacup, the boots, the bed, the big chair, the
   chairs' staircase, the hay table. Every frame had a building and a set piece in it, so the land had one texture
   everywhere. The big pieces never stood against empty grass, where their scale would tell.
3. **No route.** The lane ran west to east through the middle, and the five camps sat beside it in no order: the Last
   Word, the boss, was the second fight from the arrival, 50 tiles in, at the green's edge. The orchard's path went north
   from the middle, and nothing was there but the orchard.
4. **The arrival was cluttered.** The teacup, the boots and the bed all stood in the first frame, with a Sheeted 30 tiles
   on. The first screen said "things", not "a village in a dream".

**The plan.** One rule, the owner's: *the village at one end, open ground everywhere else, the big pieces as landmarks
in the open.* Then a route that walks through it:

- **The arrival** (6.5, 80.5) on the lane at the west edge, with nothing in the first frame but the lane, its bent
  lamps leading east, and the washing line and the hand oak at the edge.
- **The village** (the west third, x 6 to 62): the three twins in a row along the lane's north side, their flower beds
  facing them across it; behind them the wax, tall-door and smoke houses; the green with the well (22, 63), its one
  too-perfect square of lawn (below); the signpost where the lane enters it; the washing line, the wall and its cart and
  the shadow on the lane. The four bent lamps line the lane through it. Two fights stand at the village's south edge,
  off the lane: **the Sheeted** (30, 92) and **the Hush** (50, 90).
- **The open ground** (the east two-thirds). North of the lane the tall landmarks: the chairs' staircase (66, 48), the
  big chair (114, 60), the steps (120, 50), with the hand oak (66, 30) between them. The orchard's path, now three gates
  on a path that leaves the lane at (86, 71) and goes north to the orchard (92–128, 10–40). **The Wickwife** (82, 50)
  stands where the path leaves the lane, before the first gate. South of the lane the low pieces: the teacup (60, 86),
  the flower grid (74, 84), the boots (84, 94), the bed (62, 104), the sunk house (78, 108), the lone doorway (90, 114)
  and the hay table on the field (94–122, 84–106). **The Open Door** (100, 98) stands in the field.
- **The Last Word** (116, 80) at the lane's end, on the open ground by the land's east edge. It is the last thing on
  the route, the farthest from the arrival (110 tiles), with nothing tall between it and the camera.

![Stillhome from above, round 6: the village west, the open ground east, the route dashed](img/dream/r6-plan-after.png)

*Round 6 from above (`node tools/worldmap/dream.mjs`): the route dashed from the arrival along the lane to the Last
Word, and up the orchard path.*

**Kept:** every camp's reach is clear of the lane and the path by 2 tiles or more, every arena clear of the others'
reach (more than 20 tiles between camps) and of the arrival (`test/dream.test.mjs`, `test/camps.test.mjs`). The
pieces' footprints are blocked in the sim as before. **Visibility** (`node tools/capture/visibility.mjs dream`): the
first layout put the big chair at (106, 58), on the camera's line to the orchard path, and hid a point of it whole
(0 % in view); at (114, 60) all 14 subjects (the arrival, the ways, the camps, the Sleepers, the path) are wholly in
view.

**Measured on the plan:** the village's nine buildings now stand in a box 50 tiles by 42 (x 8 to 58), the west
two-fifths of the land; east of x 62 there is no building but the sunk house, which is a set piece now (a house sunk in
the open lawn). **Read from the camera** (the sheets): the village frame holds three to five buildings, the lane and its
lamps: a place. The open-ground frames hold one big piece against grass (the chair, the boots, the teacup). The first frame is
the lane going east between lamps.

![The village, round 5 and round 6, day, dusk and night](img/dream/r6-village.jpg)

![The open ground, round 5 and round 6: the same spot by day and dusk, then the big chair at dusk and night](img/dream/r6-open.jpg)

### The things that move

The owner: *"odd item like chairs or lamps move a bit"*. All of it is presentation (`tools/render3d/world.js`
`dreamMovers`, `dreamMove`): nothing in the sim, nothing saved, nothing allocated a frame. Each moving piece is kept out
of Luminati's merge (`userData.dynamic`) and its world position worked out once when it's built.

| What | How it moves | When |
|---|---|---|
| The big chair, the top chair of the chairs' staircase | turned to another angle, up to 20° off (a cycle of six: +11°, −8°, +19°, +3°, −15°, +8°) | the moment it leaves the frame: it's never seen moving, only found moved |
| The sunk house | a tenth of a unit deeper, to two-thirds of a unit | each time it leaves the frame |
| The four bent lamps | lean toward the hero, 7° over, when the hero is within 16 units (32 tiles); crept at 2° a second | always, slowly: you see it if you stand and watch |
| The teacup's spoon | stirs, a turn a minute | always |

The first try turned the chairs 3–7°. Side by side it didn't show, so it's 8–19° now. A frame check (the camera's
frustum, a sphere round each piece) decides "left the frame".

![The big chair: on arrival, after leaving and coming back once, and twice; the sunk house before and after seven visits](img/dream/r6-movers.jpg)

*`movers.mjs` (scratch), day, 390 × 844 at DPR 1: the big chair as first seen, after walking away and back, and again;
then the sunk house before and after seven visits.*

### The ground

The owner: *"the ground doesn't look good like other in game regions, are we using iluminati engine?"* It was
Luminati, but the ground wasn't Luminati's own. Since round 3 the whole land was our own flat lawn tile (`⁘`,
`dream_lawn`), mown into stripes. It drew in Luminati, but it had none of Luminati's terrain: no grass texture of its
own, no ground cover (Luminati grows its tufts and flowers only on its own grass tops).

**Now:** the land is **Luminati's own grass**, the Vale's three tops (`g` bright grass, `G` dark grass, `f` the
flowered), laid by the biome's turf (`convert.js` `dreamTurf`): dark grass as the base, a bright stripe every few tiles
running north-east (mown by nobody), and a flowered tile on an exact 5-tile lattice (too regular). So it has Luminati's
texture, its tufts and its flowers, as the Vale has. What makes it uncanny is Luminati's own means: the stripes and the
lattice in how the tiles are laid, and Luminati's grade drained (below).

**Our flat tile stays in one place only, deliberately:** a 7 × 7 square round the well on the green, too even, the one
lawn somebody mows.

**A bug found on the way.** `DREAM_GRADE.saturation` (0.55 since round 3) **never took effect.** Luminati's weather sets
the grade's saturation again every frame from its own tuning (`Weather.update`: `gradeSaturation`, 1.3 on every level).
So the dream's grade only ever changed its exposure, contrast and tints. The drained look in rounds 3–5 was our lawn's
own colour, not the grade. Round 3's notes and the proposal's §2 said "saturation 0.55"; that was wrong. Now the dream
sets the weather's tuning (`skyFor`: 0.5 on the dream, and it puts back the level's own value when you leave). Every
other level's grade is untouched.

![Stillhome's village against the Vale at Thornwick, the same camera, day, dusk and night](img/dream/r6-stillhome-vs-vale.jpg)

*Stillhome (left) and the Vale (right), the same camera and hour. The same grass, tufts and flowers, Stillhome's
drained, striped and on a lattice.*

### The motes

The owner: *"where are the floating moats?"* They were there, but on a phone they were too small and too few to see:
specks 0.15–0.28 units across, in sixteen areas, half of them over the oil past the edges.

| | Round 5 | Round 6 |
|---|---|---|
| Areas | 16 (8 over the oil) | 25: at every bent lamp, the big pieces, the cage's feet, the camps' edges (outside their reach) |
| Particles | 1,346 | 2,952 |
| The dark specks | 0.15–0.28 units, `#0c090c`–`#2a2030`, alpha 0.95 | 0.22–0.42 (×1.5), `#060406`–`#20182a`, alpha 1 |
| The dim specks (additive) | 0.13–0.2, glow ×1.8, alpha 0.8 | 0.2–0.32 (×1.6), glow ×2.4, alpha 0.95 |

They stay dark (soot and lamp-black, not sparkles), and they stay off the camps' reach, so they never cover a tell. In
the sheets they show as dark specks drifting by the lamps and the big pieces, at all three hours; at night the dim specks
carry them.

### The fights

The owner: *"level 59 fights were easy."* They were. Round 5's camps were a flat band at the hero's level, and a company
at 59 in rare kit at +5 to +9 cleared each in 4–5 s.

**What changed** (`src/sim/camps.js`, `src/sim/battle.js`; the dream's camps only):

1. **Two levels over** (`over: 2`): the dreads at the dreamer's level + 2. The Last Word stays at the dreamer's level.
2. **Tougher** (`tough: [health, blows]`): the Wickwife ×4 health, ×0.8 blows; the Sheeted ×5 and ×1.45; the Hush ×3.6
   and ×0.72; the Open Door ×5 and ×1.5; the Last Word ×1.4 and ×1.4.
3. **A ramp with level** (`ramp`): above 12, each level adds 0.2 % health and 0.3 % blows to the camps (the Last Word
   0.6 % and 1.25 %). A company's kit and skills outgrow the dreads' plain scaling, so a plain rule held at 12 was a walk
   at 59.
4. **Your kit counts** (`gearOf`, `gear`): the company's worn kit, 0 (class kit) to 1 (rare and up, +8), adds up to
   120 % health and 80 % blows to the camps (the Last Word 280 % and 20 %). The owner's company is 0.81.
5. **A dread calls its Sleepers back** (`again`, `callAt`): at half its health, the Wickwife and the Hush call three
   Sleepers, the Sheeted and the Open Door two, up in a ring round the dread (`battle.js` `campCall`, a `dread` event
   `call`).
6. **The Last Word's words hit harder:** 22 % → 32 % of a member's health.

All of it is a sim rule, deterministic: the hero's level, the company's worn kit, nothing else. No other land's spawn
points change (tested), the room contract doesn't move, and the smoke replay's hash is the same (89684d101ebaea3f).

**Measured** (`node tools/balance/camps.mjs --camp dream_* --n 6 --lv N`, a lone fighter and the right party in class
kit, from the reach's edge; `--save` the owner's own slot carried in as the menu carries it, a level-58 fighter, shaman
and mage in rare and fine kit at +5 to +9; `--blind` nobody steps out of a tell; the time and the lowest health are the
wins' mean):

| Camp | Party at 12 (r5 → r6) | Party at 59 (r5 → r6) | The owner's company (r5 → r6) | Lone at 12 / 59 (r6) |
|---|---|---|---|---|
| The Wickwife | 5 s · 91 % → **45 s · 58 %** | 6 s · 87 % → **53 s · 56 %** | 4–5 s · 97–99 % → **43 s · 57 %** | 0/6 · 0/6 |
| The Sheeted | 4 s · 95 % → **41 s · 57 %** | 4 s · 93 % → **50 s · 52 %** | → **36 s · 57 %** | 0/6 · 0/6 |
| The Hush | 5 s · 92 % → **38 s · 64 %** | 6 s · 89 % → **5/6 · 42 s · 36 %** | → **39 s · 55 %** | 0/6 · 0/6 |
| The Open Door | 4 s · 95 % → **38 s · 58 %** | 5 s · 94 % → **47 s · 48 %** | → **36 s · 50 %** | 0/6 · 0/6 |
| **The Last Word** | 109 s · 63 % → **5/6 · 155 s · 35 %** | 73 s · 65 % → **8/8 · 161 s · 46 %** | 26 s · 86 % → **4/6 · 124 s · 38 %** | 0/6 · 0/8 |
| The Last Word, `--blind` | | **12: 0/6; 59: 3/6 · 162 s · 30 %** | | |

The right party won every camp 6 of 6 but the Hush at 59 (5 of 6), and the Last Word 5 of 6 at 12 and 8 of 8 at 59; a lone hero won none (round 5: a lone fighter won the Sheeted and the Open
Door, and at 59 most of them).

- **The camps** take 36–53 s now (the brief: 30–60), the lowest health 36–64 % (the brief: 35–60; the Hush at 12 a
  little easy, and at 59 it downed the company once in six).
- **The Last Word** takes 2–2¾ minutes, the lowest 35–46 % (the brief: 20–40; at 59 a little easy). It can wipe the
  company: one time in six at 12, none in eight at 59. Ignore its tells (`--blind`) and the company falls every time at
  12 and half the time at 59.
- **The owner's company** wins every camp in 36–43 s with the lowest at 50–57 %, and the Last Word four times in six in
  about two minutes (lowest 38 %). Round 5 was 4–5 s and 26 s.

The Last Word took the most tuning: its blows' ramp at 1.5 % a level lost 6 of 6 at 59, and at 1.2 % the right party
never dropped under 46 %. 1.25 % is between.

### Cost (round 6)

`node tools/capture/figperf.mjs --dream` (software GL; the tool's own six spots, the same before and after, so in round
6 "the green" is the village's east end and "the north houses" the chairs' staircase):

| Scene | Draws (r5 → r6) | Triangles (r5 → r6) |
|---|---|---|
| Thornwick, the gate (the budget: ≤ 429, ≤ 725,000) | 426 | 722,529 |
| Stillhome, the arrival (10, 81) | 143 → 193 | 332,816 → 421,538 |
| Stillhome, the lane (30, 78) | 169 → 257 | 345,756 → 467,340 |
| Stillhome, (62, 70) | 192 → 266 | 391,256 → 434,630 |
| Stillhome, (64, 54) | 184 → 250 | 359,122 → 454,402 |
| Stillhome, the orchard (72, 30) | 169 → 183 | 367,926 → 397,188 |
| Stillhome, (104, 64) | 170 → 191 | 373,960 → 401,488 |

- **Up 14–88 draws and 29,000–122,000 triangles, every spot still well under Thornwick's.** The most is in the village,
  where most of it is now.
- **Where it comes from:** Luminati's grass grows its tufts and flowers on its own tops (the triangles; our lawn had
  none), and the pieces that move are kept out of the merge, a draw a material each (two chairs, the sunk house, four
  lamps and the spoon).
- **The motes** are particles in Luminati's pools; these counts don't split them out.
- **Visibility:** 14 subjects, all wholly in view (above).

### Scores (round 6)

| | Round 5 | Round 6 | Why |
|---|---|---|---|
| The layout | 4 | 7 | A village at one end, landmarks in the open, a route to the boss. Still a lane through a lawn: no second street, no square |
| The ground | 4 | 7 | Luminati's own grass and tufts, made wrong by its stripes, its lattice and the grade drained. It now reads as the same world as the Vale |
| Motion | 2 | 6 | The chairs and the house found moved, the lamps leaning, the spoon. Subtle on purpose. Needs a phone to judge |
| The motes | 3 | 6 | Visible at all three hours. Dark specks on dark grass at night still need the dim ones |
| The fights | 3 | 7 | Half a minute to a minute each, the boss two to three, a lone hero loses. The boss's tells kill if ignored |

### Still to do (round 7)

1. **The owner's phone.** The motes, the moving pieces and the fights all need the owner's eye on the phone. The sheets
   are from software GL.
2. **The boss at 59** is a little easy for the right party (lowest 46 %) and a little hard for the owner's company (lost 2
   in 6). Its tells don't take `from`, so the members' AI never steps out of a dread's tell, only the hero's own steps.
   Making the AI see the dread's tells would split the two cases.
3. **The Hush at 12** is a little easy (lowest 64 %).
4. **The village** is one row along the lane. A second row behind, or a small square at the green, would make it more of
   a place.
5. **Carried over:** the oil far off, the cage's metal, the still smoke's trace, and the gates, the flower beds, the
   shadow and the doorway.
