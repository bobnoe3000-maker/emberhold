# Art critic pass: Solmere's buildings

The owner, 2026-12-07: *"Solmere buildings arent as good as other town buildings.. except for the ruins, the buildings
should be much better quality and maybe even more appropriate for a once busseling large city. Do and art critic pass."*

Solmere is the empire's dead capital, built for half a million and lived in by twenty thousand (world doc §3.9): the
Lantern Guild's Lamphall under the Great Beacon, the Solmeres' town palace let as rooms, the mint, the Exchange whose sign
says *Reopening*, the Archive half burned, whole quarters empty. Its buildings were C2's kit ([solmere-plan.md](./solmere-plan.md)
§13c): enough to stand the city up and hold its frame, not yet a capital. This pass scores them against the other towns'
buildings, rebuilds the standing city and its places, and scores them again. The ruins (the shells, the breach, the empty
quarters) stay ruined.

**Status: Implemented** (2026-12-07; round 2, 2026-12-12: [below](#round-2-the-light-the-facade-the-hospice-the-edges)).

## How it was measured

- **In play** (`node tools/capture/rig.mjs solmere`, and a shots file of twelve more spots: the Via, the Cardo, Aqueduct
  Street, the n150 and e250 streets, the Exchange, the Old Treasury, the League's and the Charter's quarters, the Grand
  Archive, the Signal Office and the Bowl's office), a phone's 390 × 844 at the game's camera, the hero stood on each
  door's forecourt. **The befores** are the commit before this pass (0dc63ff), served on their own and shot by the same
  rig (`--base`).
- **The towns** at the same camera (`rig.mjs` with a shots file): Thornwick at day and dusk, Ashgate, Tollhaven and
  Rookstead by day, each from its square.
- **The gates** (solmere-plan §10; a before and an after on this box, Chromium on SwiftShader, 390 × 844, by day):
  `figperf.mjs --city` and `--city --pack 20` (draws and triangles a frame at the WebGL context, every pass),
  `memwalk.mjs --city` (3 cycles), `pathing.mjs solmere`, `visibility.mjs solmere`.
- **The kit itself**, headless: `node tools/actor-lab/solmere-heights.mjs` (new): every piece's height over each third
  of it and its triangles.

Scores are out of 10, for the buildings only (the light, the ground and the people are other passes'):
- **silhouette**: the massing and the roofline: does the street read as many buildings, of their kinds, at play size;
- **facade**: the seen faces: openings, trim, depth, the things on them;
- **scale**: doors and storeys at the people's scale (a figure 1.75 of Luminati's units; a door 1.2–1.4 figures,
  [buildings-art-pass.md](./buildings-art-pass.md));
- **story**: does it say what it is: here, an imperial capital once busy, now worn and part lived in.

## The towns, the bar

![The towns from their squares: Thornwick by day and dusk, Ashgate, Tollhaven, Rookstead](img/solmere-critic/towns.jpg)

Every region's town is the same square of Luminati's house builder (`House.js`): five houses of two storeys, timber over
stone or stone under tile, each with framed windows, shutters, flower boxes, a hood or a lantern at the door, a ridge cap
and a smoking chimney. Each house is made with care; the towns are the same five houses re-roofed.

| | Silhouette | Facade | Scale | Story | |
|---|---|---|---|---|---|
| The towns (all five) | 6 | 8 | 8 | 6 | **7.0** |

- **Silhouette 6:** good roofs (real pitch, a ridge cap, barge boards, a chimney with smoke), but five gabled boxes of
  the same height in every town.
- **Facade 8:** textured walls, framed and barred windows, flower boxes and shutters, a lantern and a sign at the door.
  The best single buildings in the game.
- **Scale 8:** a 3-unit ground storey and a 2-unit upper (1.7 and 1.1 figures), the door 1.2 figures.
- **Story 6:** a village's houses; the temple, the forge and the inn are the same house with a sign.

## Solmere, before

![Before (left) and after (right): the arrival, the Basin, the five services' doors, the Muster Yard, the Quarry Gate, the Long Quay](img/solmere-critic/pairs-rig.jpg)

What the C2 kit stood on the city's 330 lots and 20 places (`convert.js` city, counted from its pieces):

| On the lots | Before | After |
|---|---|---|
| tenements (four storeys of 2.2 units, the grand stone below and timber above) | 74 | — |
| one-storey workshops and stalls | 28 | — |
| yard walls round a shed and a heap (`low_3`) | 105 | 59 (55 of them in the empty quarters) |
| shells, roofless | 123 | 90 (77 in the empty quarters; the rest a lot in twelve of the standing blocks, left fallen) |
| palazzi of five storeys | — | 35 |
| insulae of four | — | 26 |
| houses of three | — | 36 |
| courts: a storey of shops on the street, a pergola, a garden | — | 50 |
| markets: a loggia or a row of stalls under canopies | — | 19 |
| gardens and little squares (a corner lot under two streets' rays) | — | 15 |

**Why it read as stubs and empty lots.** C2 chose each lot's piece by the tallest its ground allowed at its *nearest*
point to a street (a ray up 30° from any open tile, a man's waist and feet kept in view), and a lot is twelve tiles deep.
So every lot along a block's north and west edges (the camera looks from the south-east, so those are the lots in front
of whoever walks the street behind them) was held to 1.7–2.5 units, under a man's height, over its whole depth: a yard
wall and a heap. Of the 330 lots, 228 were walls, shells or one storey.

| Building | Silhouette | Facade | Scale | Story | What read weakly |
|---|---|---|---|---|---|
| The fabric (the blocks) | 3 | 3 | 4 | 3 | Rubble yards and shells nearly everywhere; the tenements four thin storeys of identical small windows, a flat roof or a low gable |
| The Lamphall | 4 | 3 | 4 | 4 | A flat box with a uniform grid of windows and a small portico; the Guild's mother-house said nothing |
| The Palace Rooms | 5 | 4 | 4 | 4 | Four storeys of the grid, a little balcony; it reads as offices |
| The Mint Forge | 4 | 4 | 4 | 5 | The forge's mouth is the only read; a grey lead roof as big as the building |
| The Guild's Chandlery | 3 | 3 | 3 | 3 | One storey under a low gable, its awning a stripe |
| The Grey Sisters' Hospice | 4 | 3 | 4 | 3 | A box with a few columns before it; nothing says chapel or hospice |
| The Exchange | 4 | 4 | 4 | 4 | Its colonnade squashed to half its height (`sy` 0.5: a signpost's ray) |
| The Old Treasury, the Signal Office | 4 | 3 | 4 | 4 | Boxes, the Signal Office's mast the one mark |
| The Grand Archive | 5 | 3 | 4 | 6 | The burned half reads; the rest a box |
| The embassies | 3 | 3 | 3 | 2 | One box for two of them; the League's squashed to 0.36 of its height |
| The Dry Basin | 3 | 2 | — | 3 | A bare stepped octagon with a stub on it, its bowl a solid lid |
| The coach stand | 4 | 3 | 5 | 5 | A roof on posts |
| **Solmere, the buildings** | **3** | **3** | **4** | **3** | **3.3**, against the towns' 7.0 |

- **Scale 4:** the city's storey was 2.2 units (1.26 figures) and its doors 1.8 (one figure): beside Thornwick's 3-unit
  ground storeys the capital looked like a model of itself.

## What changed

### The kit (`tools/actor-lab/buildkit.js`, the Solmere section)

- **The people's scale.** A ground storey of 3.1 units, an upper one of 2.6 and a plinth (`SG`, `SU`, `SP`); doors 2.2
  units high (1.26 figures), windows 0.65–0.7 wide and 1.3–1.5 high.
- **A facade grammar** (`solRange`): a range of n storeys dressed bay by bay on the faces the camera sees, a rusticated or
  plain ground floor of arched shopfronts under striped awnings, goods, hanging signs and wall lamps, or round-headed
  windows, or doors; a string course; a piano nobile of pedimented, segmental or arched windows with their reveals and
  glazing bars, balconies with iron rails, flower boxes, shutters open or shut; attics; pilasters; floor bands; a cornice
  over a dentil shadow, or a balustrade; washing lines; weeds on a ledge; a window boarded here and there.
- **Roofs:** hips of faded tile (`hip`), gables with an oculus, flat terraces behind balustrades with pots, pergolas and a
  parasol, copper domes on drums with a glazed lantern (`dome`), belvederes, chimney stacks.
- **The lots' pieces**, each in variants: `court` (a storey of shops on the street, a vine pergola or a shed or a cart in
  the middle, a walled garden with a well behind; one a little shrine of four columns), `house` (three storeys),
  `insula` (four, under a hip and chimneys), `palazzo` (five: a hip; a corner belvedere and its dome; a roof terrace; a
  gable with an oculus), `market` (a loggia of columns; a row of stalls, trestles of fruit and cloth, barrows) and
  `garden` (a fountain and its benches; a kitchen garden and its well; a paved yard, trees in tubs and a bust). A street
  lamp, a bench or a tub on the kerb before them.
- **The places**, each its own: the Lamphall's hexastyle portico two storeys high and its pediment with the Guild's lamp
  gilt in it, wings under tile hips, the glazed octagonal lantern on its roof lit at dusk and the great bronze lamps at its
  steps; the Palace Rooms' four storeys of warm stone with corner pavilions, the long balcony over the door, statues along
  the balustrade, the house's banners, and washing on its top floor; the Mint's heavy rustication, the sun on the coin gilt
  over its door, the forge's great arch glowing beside it and three stacks; the Chandlery's two bow windows of candles
  under a gable with an oculus and the Guild's gilt candle; the Hospice's cloister arcade, its chapel under a copper dome,
  the bell-cote and the Sisters' grey banners; the Exchange's stoa of ten columns, its *Reopening* board and a dome; the
  Old Treasury's suns and chained bronze doors under a crenellated parapet; the Archive's reading room under a dome beside
  its burned half, lived in under boards; Highmarch's crenellated house, the League's rose merchant's house and walled
  garden, the Charter's dark stone stepping up to a tower; the Bowl's kiosk and its bills; the coaching shelter on six
  columns; the Great Beacon's rusticated base, buttresses and glazed lamp-room (lit by night: "the one lamp it has never
  broken", world doc §3.9).
- **The Dry Basin**: a stepped octagon whose rim is a seat, its floor sunk and cracked, four bronze beasts that spouted
  into it, two tiers of bowls and, on top, the Sun-bearer holding up the empire's gilt sun, at its own scale (`size` 2 × 2).
- **The ruins** keep their look (`shell`, `low`), with arched window heads and pilaster stumps on the shells.

### Standing where the camera lets them (`src/render3d/convert.js` city, `src/render3d/cityheights.js`)

The rule is C2's: a man's waist and feet in view from every street, door, station, signpost and gate step. It is now held
**a third of a lot at a time**:

1. For every tile, the steps back along the camera's ray to the nearest street a party stands in the middle of, and to
   the nearest of the visibility rule's subjects (`clrOpen`, `clrSubj`: one pass over the grid, not a search a lot).
2. Each piece's own height over each third of it, back to front, along z and along x, measured headless from the kit by
   `tools/actor-lab/solmere-heights.mjs` and written to `cityheights.js`.
3. A lot takes the tallest piece of its block's fill whose every third clears its ground's (`allows`), laid as built or
   with x and z swapped (`swap`, world.js `cityTemplate`, its triangles' winding put back) so its dressed face fronts the
   street it stands on.

So a lot behind a street climbs from a garden at its back to a shopfront range on its own street, and the city reads as
streets of facades stepping up to five-storey palazzi where no street lies behind them. The places take the same
measure: none is squashed now (the Exchange was 0.5 of its height, the League's quarter 0.36, the Charter's 0.56, the Mint
0.76, the coach stand 0.83); where a ray crossed a place, the place was rebuilt to step down under it (the Exchange's
offices at its back, the League's garden, the Charter's north end, the Mint's north third under a flat roof).

The plan's rule 9 (*the blocks in front of the Basin and of every service door are one storey or roofless*) is kept by
this measure rather than by the block's fill: a `low` block takes a palazzo or an insula only where no one stands behind
it (8 of its 83 lots).

**Two kit fixes on the way:** a Solmere piece is fitted into its footprint by its parts' exact bounds (a rotated part's
loose box had squeezed the Basin to 0.77 of its size); the walls' and the ways' pieces keep the loose fit, so what
`pathing.mjs` measured there is unchanged. And `crenels` stand at their own tower, not at the piece's middle.

## Solmere, after

![The five services' doors, before and after](img/solmere-critic/pairs-services.jpg)
![The streets: the Via, the Cardo, Aqueduct Street, the n150 street at dusk, the e250 street](img/solmere-critic/pairs-streets.jpg)
![The other places: the Exchange, the Old Treasury, the League's and the Charter's quarters, the Grand Archive, the Signal Office, the Bowl's office](img/solmere-critic/pairs-places.jpg)

| Building | Silhouette | Facade | Scale | Story | What reads now, and what still reads weakly |
|---|---|---|---|---|---|
| The fabric (the blocks) | 8 | 7 | 8 | 8 | Streets of three- to five-storey fronts with shops at their feet, stepping up to palazzi with hips, belvederes and terraces; washing, boarded windows and a fallen lot among them. The roofs of the low courts are plain from above |
| The Lamphall | 8 | 7 | 8 | 8 | The portico and its pediment, the wings under tile, the lantern on the roof; its lamps at the steps. The big lead hip over the middle is still a flat grey from above |
| The Palace Rooms | 8 | 8 | 8 | 8 | A palazzo: rustication, pediments, the long balcony and banners, statues on the balustrade, the pavilions' hips; washing on its top floor |
| The Mint Forge | 7 | 7 | 8 | 8 | The forge's arch beside the door under the sun on the coin, a tile hip and three stacks; the north third low under a flat roof |
| The Guild's Chandlery | 7 | 7 | 8 | 7 | A gabled shop with an oculus, two bow windows of candles under striped awnings, the gilt candle and the racks at the door |
| The Grey Sisters' Hospice | 7 | 6 | 8 | 7 | The cloister arcade, its door lit; the chapel's copper dome stands south, out of the door's frame; the arcade reads dark by day |
| The Exchange | 8 | 7 | 8 | 9 | A stoa of ten columns, its pediment, the *Reopening* board, the dome over it, the offices low behind |
| The Old Treasury, the Signal Office | 7 | 6 | 8 | 7 | A fortress of rustication, suns and chained bronze doors; the Signal Office's crenellated tower and its arms |
| The Grand Archive | 7 | 6 | 8 | 7 | A domed reading room behind its portico beside the burned half and its lean-to |
| The embassies | 7 | 7 | 8 | 7 | Three: Highmarch's crenellated house and blue banners, the League's rose house, roof pergola and walled garden, the Charter's dark stone climbing to its tower |
| The Dry Basin | 7 | 6 | 7 | 8 | A fountain: a seat of a rim, the dry bowl, four beasts, the tiers and the Sun-bearer under the empire's gilt sun |
| The coach stand | 6 | 5 | 7 | 6 | A shelter on six columns over the Guild's coach and its board |
| **Solmere, the buildings** | **8** | **7** | **8** | **8** | **7.8**, against the towns' 7.0 (and its own 3.3 before) |

**Against the towns.** Solmere's buildings now beat the towns on silhouette (8 against 6: many kinds of building and a
skyline, where the towns are five gabled houses) and on story (8 against 6: each place says what it is, and the city says
*capital, once busy, now worn*); they match them on scale; and they are still a step under them on the single facade
(7 against 8): Luminati's house builder draws textured timber and stone, framed windows with real depth, flower boxes
and a smoking chimney on every house, where the city's facades are flat panels on a box at a third of a box's triangles,
so a street of them costs what a town's square does.

![The towns and Solmere after, at the same camera](img/solmere-critic/towns.jpg)

## Measured

This box, Chromium on SwiftShader, 390 × 844 at DPR 1, by day; the before is 0dc63ff served on its own (`--base`), the
after this commit. Draws and triangles a frame at the WebGL context, every pass. **The gate: ≤ 429 draws, ≤ 725,000
triangles** (Thornwick's square, solmere-plan §10).

| `figperf.mjs --city` | Basin | Lamphall | Palace Rooms | Mint Forge | Chandlery | Hospice |
|---|---|---|---|---|---|---|
| no stand-ins, before | 200 · 531k | 200 · 518k | 213 · 530k | 187 · 537k | 187 · 516k | 199 · 561k |
| no stand-ins, after | 217 · 596k | 208 · 570k | 216 · 569k | 193 · 573k | 192 · 559k | 204 · 623k |
| `--pack 20` (the cap round you every tick), before | 326 · 593k | 328 · 580k | 322 · 573k | 315 · 599k | 315 · 578k | 327 · 623k |
| `--pack 20`, after | 343 · 658k | 336 · 632k | 325 · 611k | 321 · 635k | 320 · 621k | 332 · 685k |

- **Within the gate everywhere**: at most **343 draws and 685k triangles** (the Hospice with the cap packed round you),
  86 draws and 40k triangles under. The city's buildings cost 5–17 draws and 36–65k triangles more a frame: the kit is
  open boxes of the three faces the camera sees (a third of a closed box's triangles) and single-pane glass, merged by
  64-tile cell into a draw a texture family as before (no new family: the new tints are vertex colours on the same six
  textures). Every piece of the kit together is 60k triangles (`solmere-heights.mjs`).
- **Frame times** (the median, 600–780 ms a frame in software GL with the rest of the box busy) moved with the box, not
  with the city: read the phone, not these.

| | Before | After |
|---|---|---|
| `memwalk.mjs --city`, 3 cycles (Thornwick → Solmere → the Old Barrows → Solmere → Thornwick) | peak **1,578 MB**, settled 834 → 1,578; growth a cycle after the first 52 MB; Solmere's geometry 535 MB on arrival | peak **1,667 MB**, settled 914 → 1,667; growth a cycle after the first 57 MB; Solmere's geometry 548 MB on arrival |
| `pathing.mjs solmere` | reach 30,214 · through 58 · over 0 · sunk 0 · invisible 93; walks: 65 goals, 63,210 samples, 36 on drawn solid (the same 5 tiles outside the breach and on the shore road, as before), cut 0, grid diff 0 | reach 30,214 · through 58 · over 0 · sunk 0 · invisible 96; walks: the same, 36 on the same 5 tiles, cut 0, grid diff 0 |
| `visibility.mjs solmere` | 57 subjects, **0 under 50 %**; 7 under whole, the least 67 % | 57 subjects, **0 under 50 %**; 8 under whole, the least 67 % (the Mint Forge's door 100 %, its forecourt now a subject) |
| the browser suite's Solmere and Luminati sections (15d0, 15d3–15d5, the worldfail and render3d checks; `SLOW=3`) | | all pass (the ground on the overlay 1.94 px at the arrival, 0.37 on the Via) |
| `npm run check` | | passes (`test/pathing.test.mjs`: every piece measured, every lot's piece under every street's ray band by band) |

- **Memory:** the walk's peak 89 MB higher, of which 80 MB is the walk's start (Thornwick alone, before the city is
  built: the box, not the change); the city's own geometry 13 MB more on arrival; within C2's gate (the Vale walk's peak
  + 25 %: 1,939 MB).
- **Pathing** is unchanged but for 3 more *invisible* tiles (of 30,214 walked; the sim walls them and nothing a man's
  height is drawn there) and more *a step short* (1,349 → 1,655: walled tiles under the gardens' railings and beds, the
  courts' back gardens and the markets' stalls, every one fenced or built on its street side).

## Still open

1. **The city's light** (C2 and C5's: a dusty gold day a step down, `LAND_NIGHTS.solmere`, day saturation 0.85) was left
   as it is: the pale stone and the plasters read greyer by day than the towns' warm squares. A palette pass is its own
   (the stone's tint was warmed a step here, `SOL()`).
2. **The single facade** (7 against the towns' 8, above): the next step would be the reveals as real depth (a window set
   into its wall, not a panel on it) and chimney smoke, both counted against the frame.
3. **The Hospice's chapel** stands at its south end, out of the frame at its door (the door is the sim's, mid-front); its
   arcade reads dark by day.
4. **Walled cells no lot fits** (the yards' edges, the signposts' corners, the trims round a forecourt) are still raised
   a unit as rubble.
5. **`pathing.mjs`'s *short*** rose (walled tiles under something lower than a man: the gardens' beds and the courts'
   back gardens, all behind a wall, a railing or a building on the street side); nothing is walked through.
6. **The phone:** the owner's Frame test at the Basin at dusk on Low, as for C5.
7. `bake-env.cjs` run whole would bake the city's new pieces as cards too (they are `nofoot` and unused: the city draws its
   kit in 3D only), as C2 left it.

## Round 2: the light, the facade, the Hospice, the edges

The owner, 2026-12-12: *"do the solmere art pass"*: round 1's still-open items 1–4, the ruins left ruined. Measured as
round 1 was (the same rig, the same spots and twelve more, and the same gates), the before being the commit before this
round (ee7340d) served on its own.

![The light by day (the arrival, the Via, the Cardo, the Exchange) and at dusk and by night, before and after](img/solmere-critic/r2-light.jpg)

### 1. The city's daylight (`tools/render3d/world.js` `LAND_NIGHTS.solmere`)

By day the pale stone took Luminati's blue sky fill (`hemiSky` `#a6c8f2` at noon) and its blue-white haze, and with the
day's saturation taken down to 0.85 it read a milky grey. Measured on the shots (the lower four-fifths of a 390 × 844
frame, the minimap and the far haze out): the towns' squares by day sit at a mean saturation of 0.28–0.46 and a luma of
67–76; Solmere's at 0.15–0.27 and 81–100, a fifth brighter and half as coloured.

- A day of its own (`noon`, by the day's share, `dayShare`: whole from 8 to 15.5, gone by 6.5 and 17.5): the sky's fill
  0.4 of the way to a dusty sand (`#d2c2a0`), the ground's bounce 0.4 to a warm earth, the sun 0.3 to a honeyed white,
  the far sky (the haze's colour) 0.35 to a dust, and the haze itself thinned to 0.72.
- The grade's day: saturation 1.15 of the game's (it was 0.85), exposure 0.62 (0.66: the warm fill carries it).
- Dawn, dusk and night untouched (their keyframes have no day share): the arrival at dusk 50.2 → 51.0 luma, by night 51.8 →
  53.3, the same saturation to the third place.

| Day shots (mean) | luma | saturation | warmth (R − B) |
|---|---|---|---|
| the towns (Thornwick, Ashgate, Tollhaven, Rookstead) | 67–76 | 0.28–0.46 | −11 to +0.4 |
| Solmere before (11 day shots: the arrival, the five doors, the Via, the Cardo, the Exchange, the e250 street, the Archive) | 80.8–100.2 | 0.151–0.382 (median 0.245) | −5.2 to +5.7 (median +1.2) |
| Solmere after | 76.3–94.9 | 0.227–0.429 (median 0.296) | +7.1 to +20.6 (median +16.3) |

The city keeps its own character: the brightest of the towns, and now the warm one (old stone in a dry gold light) where
the others are green and grey; its saturation now in the towns' range, not under it.

### 2. The single facade (`tools/actor-lab/buildkit.js`, the Solmere section)

- **Window reveals as real depth** (`reveal`, `sWin`). A window was its glass on the wall and a dark panel round it for a
  reveal. Now its opening is framed out from the wall by `REV` (0.03 kit units, 0.15 of Luminati's), an architrave 0.016
  wide on its face, the jambs' inner faces back to the glass in the darker trim, an arched head's ring and soffit too; the
  sill and the head a step further out, the flower boxes hung before the sill, the open shutters beside the architrave.
  The glass sits in the wall's thickness and the sky's light falls on its reveals as on a town house's. A window costs 8
  triangles more than the dark edge did, an arched one 32; the whole kit 59,760 → 75,426 triangles (the reveals, the
  Hospice and the new edge pieces).
- **Smoke on the lived-in roofs** (world.js `puffCity`). A town house's chimney smokes (Luminati's `House.js`, a
  continuous emitter a house, a draw each). The city's stacks had none. Now 55 in a hundred of the chimney pots (by a hash
  of where each stands: 88 in the city) and every one of the Mint's forge stacks (darker and fuller) breathe a puff of
  Luminati's lit smoke every 0.45 s (the forge's 0.3 s), as Furnace Nine's stack does: bursts into one pool, so all the
  city's smoke is one draw and two triangles a particle, and only the chimneys within 30 units of the camera's middle and
  in its view are walked each frame.
- **The sun's pass takes the masses** (world.js `cityTemplate`). To pay for both, the city's shadow proxy (a depth-only
  mesh a cell, every part's positions) leaves out what lies flat on its wall (`pane`: its shadow is the wall's) and the
  trim, a part whose two lesser sides are both under 0.045 kit units (a sill, a window's head, a baluster, a pot, a crate:
  shadows of a few texels of the sun's map). The walls, roofs, cornices, balconies, columns and stacks cast as before. The
  city's casters, whole: 328k → 204k triangles (its drawn triangles 359k).

### 3. The Grey Sisters' Hospice

![The five services' doors, the Hospice by day and at dusk first, before and after](img/solmere-critic/r2-services.jpg)

Its chapel stood at its far end, out of the frame at its door (the sim's door is the place's middle), and its cloister
was a wall of dark panels. Rebuilt round its door: the chapel is the middle and the door its own, a tall nave end-on to
the forecourt under a gable and a pediment, its round-headed door between the Sisters' grey banners and two lamps, a rose
window over it (lit by night), the bell-cote on the apex, and close behind, in the door's frame, the crossing under a
copper dome and its lantern; either side the Sisters' wards of two storeys under tile (it was a lead hip, the frame's
largest grey), herbs at their sills, and before each an open arcade of round arches (`arcade`: piers, the arches' soffits
and their archivolts in the pale trim, the walk's pale wall, its doors and lamps seen through them) under a terrace of
pots; the herb garden and the benches where the sick wait before it all. Its heights over its thirds 7.2 · 12.9 · 12.5
units (it was 7.3 · 10.5 · 9.0); nothing stands behind it, so it stands whole (its `sy` 1, as before). 4,024 triangles
(2,485).

### 4. The edges (`convert.js` city, `buildkit.js` `nook`)

![The streets and the edges: the e250 street, the Archive, the League's and the Charter's quarters, Aqueduct Street, the Basin, the Quarry Gate](img/solmere-critic/r2-streets.jpg)

The walled cells no lot fits (the yards' edges, the signposts' corners, the trims round the forecourts, round the places
and along the blocks' ends: 943 cells, 934 of them in the lived-in quarters) were each raised a unit as a bank of dust and
broken stone. In the lived-in quarters each is now a dressed plinth (`ϟ`: the walls' cap on top, the ashlar on its
sides) and on it what a busy city leaves at its edges, a cell's piece (size 0.2: a unit of Luminati's), the tallest that
the street's ray over the cell allows above the plinth (the lots' rule, the cell's clearance; `test/pathing.test.mjs`
holds every one under it), chosen by a hash of the cell: 182 beds of herbs and flowers, 187 of pots and an urn, 153 of a
merchant's goods (crates, sacks, jars, a barrel), 45 well-heads, 23 shrines in their niches (a lamp lit before the
figure; only where one can face its street), 65 cypresses and 56 bays in tubs, 30 street lamps over a bench; 193 left
bare. The nine cells in the ruined blocks stay rubble, and the empty quarters had none.

### Scores, round 2

| Building | Silhouette | Facade | Scale | Story | What reads now, and what still reads weakly |
|---|---|---|---|---|---|
| The fabric (the blocks) | 8 | 8 (7) | 8 | 9 (8) | Every window set in its wall, the roofs smoking here and there; the edges planted, stocked and lit where they were rubble. The low courts' roofs still plain from above |
| The Lamphall | 8 | 8 (7) | 8 | 8 | Its windows in their reveals, its stacks' smoke; the lead hip over its middle still a flat grey from above |
| The Palace Rooms | 8 | 8 | 8 | 8 | As round 1, its windows deeper |
| The Mint Forge | 7 | 7 | 8 | 9 (8) | Its three stacks smoke dark over the forge's glow |
| The Guild's Chandlery | 7 | 7 | 8 | 7 | Its upper windows in reveals; its bows were the read already |
| The Grey Sisters' Hospice | 8 (7) | 8 (6) | 8 | 9 (7) | A chapel at its door: pediment, rose window, bell-cote, the dome in the door's frame; the wards' arcades open and pale. At play size an arch of the arcade is two tiles: it reads as a row of arches, not as a cloister |
| The Exchange | 8 | 7 | 8 | 9 | As round 1 (its stoa is columns, not windows) |
| The Old Treasury, the Signal Office | 7 | 7 (6) | 8 | 7 | Their barred windows set in the rustication |
| The Grand Archive | 7 | 7 (6) | 8 | 7 | Its windows in reveals, the burned half's open on the sky |
| The embassies | 7 | 7 | 8 | 7 | As round 1 |
| The Dry Basin | 7 | 6 | 7 | 8 | As round 1; the market rows round it now edged with goods and pots |
| The coach stand | 6 | 5 | 7 | 6 | As round 1 |
| The edges (new row: round 1's rubble banks) | 6 (2) | 6 (2) | 8 (–) | 8 (2) | Beds, pots, goods, wells, shrines, trees and lamps on a dressed plinth: the city's clutter where it was heaps |
| **Solmere, the buildings** | **8** | **8** (7) | **8** | **8** | **8.0** (7.8 after round 1, 3.3 before it), against the towns' 7.0 |

(In brackets: round 1's, where it moved.) **Against the towns' bar:** the single facade now matches theirs (8): set
windows, sills, boxes and shutters, a smoking chimney; it is still a third of a town house's triangles and no texture of
its own on the trim. The light is not in these scores (round 1 scored the buildings alone), but it was the larger part of
what read "grey": see the table in 1.

![The towns and Solmere after round 2, by day at the same camera](img/solmere-critic/r2-towns.jpg)

### Measured, round 2

This box, Chromium on SwiftShader, 390 × 844 at DPR 1, by day; the before is ee7340d served on its own, the after this
round. **The gate: ≤ 429 draws, ≤ 725,000 triangles a frame** (solmere-plan §10).

| `figperf.mjs --city` | Basin | Lamphall | Palace Rooms | Mint Forge | Chandlery | Hospice |
|---|---|---|---|---|---|---|
| no stand-ins, before | 217 · 597k | 208 · 570k | 216 · 569k | 193 · 573k | 192 · 559k | 204 · 623k |
| no stand-ins, after | 222 · 621k | 219 · 605k | 222 · 600k | 200 · 599k | 198 · 585k | 208 · 632k |
| `--pack 20`, before | 343 · 659k | 336 · 632k | 325 · 612k | 321 · 635k | 320 · 621k | 332 · 685k |
| `--pack 20`, after | 348 · 683k | 347 · 668k | 331 · 643k | 328 · 661k | 326 · 647k | 336 · 694k |

- **Within the gate everywhere**: at most **348 draws and 694k triangles** (the Hospice with the cap packed round you),
  81 draws and 31k triangles under. The round costs 4–11 draws (the smoke's pool, and the glass and flat families in a
  few more cells: the edges' lamps and shrines) and 9–35k triangles a frame. Before the trim left the sun's pass the
  Basin measured 692k triangles with no one round it: the shadow cut is what keeps the gate.
- **Frame times** moved with the box (the median 533–700 ms before, 567–683 after, in software GL): read the phone.

| | Before | After |
|---|---|---|
| `memwalk.mjs --city`, 3 cycles | walk peak **1,751 MB**, settled 841 → 1,690; growth a cycle after the first 56 MB; **GPU at most 394 MB** (206 MB on the first arrival in Solmere) | walk peak **1,814 MB**, settled 912 → 1,806; growth a cycle after the first 88 MB; **GPU at most 398 MB** (211 MB on the first arrival) |
| `pathing.mjs solmere` | reach 30,214 · through 58 · over 0 · sunk 0 · invisible 96 (+1,655 short); walks: 65 goals, 63,210 samples, 36 on drawn solid (the same 5 tiles outside the breach and on the shore road), cut 0, grid diff 0 | the same: reach 30,214 · through 58 · over 0 · sunk 0 · invisible 96 (+1,588 short); walks the same, 36 on the same 5 tiles, cut 0, grid diff 0 |
| `visibility.mjs solmere` | 57 subjects, **0 under 50 %**; 8 under whole, the least 67 % | 57 subjects, **0 under 50 %**; 9 under whole, the least 67 % (the coach's station 100 → 83 %: the top of a figure there behind an edge's piece, within the rule: a man's waist and feet are kept, as every lot's) |
| `npm run check` | | passes (the replay's hash unchanged, 89684d101ebaea3f: nothing in `src/sim` moved; `test/pathing.test.mjs`: every edge's piece and its plinth under its cell's ray) |
| the browser suite's Solmere and Luminati sections (15d0, 15d3–15d5, worldfail, render3d; `SLOW=3`) | | all 23 pass (BROWSER_OK; the ground on the overlay 1.69 px at the arrival, 0.37 on the Via) |

- **Memory.** The GPU memory a phone carries (memwalk's `gpu`, the live buffers and textures): its highest through the
  walk 394 → 398 MB (+1 %), Solmere's first arrival 206 → 211 MB. The resident memory's peak is 63 MB higher, 71 MB of it
  the walk's start (Thornwick alone, before the city is built: the box); the JS heap on arriving 309 → 326 MB (the kit's
  templates now each keep their casters, and the edges' 741 pieces). The resident memory's growth a cycle (56 → 88 MB) is
  the box's SwiftShader (it keeps what it frees, ee7340d); the GPU column's highs a cycle climb the same before and after
  (323, 360, 394 MB before; 327, 364, 398 after: +37 and +34 MB a cycle both, a trend this round neither made nor
  changed). *(2026-12-20: that trend found and fixed, world.js `dropActorPools`, `dropFigure`. Each visit's crowd brought
  one or two more heroes' atlases to the GPU, 23 MB each (7392 × 816: the far band, and a stand-in drawn as its atlas
  while its model builds), and kept them for good. Every figure let go also left its skeleton's bone texture behind.
  Now a level's change lets the actors' sprite pools go, and a figure let go frees its materials and bone textures.
  `memwalk.mjs --city --cycles 8`, the GPU column at each cycle's end: 352, 422, 429, 453, 480 … before (the atlases
  hero_cleric, _rogue, _barbarian, _mage, one or two a cycle), 306, 353, 353, 361, 364, 372, 380, 390 after. The rest
  follows the crowd as it fills in, 9 to 22 stand-ins and their looks' templates, which the figures' two-minute sweep
  bounds.)*
- **Pathing** is unchanged but for fewer *short* tiles (walled tiles under something lower than a man: 1,655 → 1,588,
  the edges' plinths now carrying pieces).

## Still open (after round 2)

1. ~~**The phone**~~ **measured** (the owner, 2026-12-12, after round 2; iPhone, *Apple GPU*, 856 × 1758 drawn at 3×,
   resolution Balanced, 16 lamp lights, shadow 2048 soft, depth of field soft): **Low 27.7 and 30.3 ms (36 and 33 fps)**,
   past the plan's gate (≥ 22 fps on Low); High 39.2 and 44.0 ms (26 and 23 fps); as set (High) 42.4 and 40.5 ms (24,
   25 fps); 0 % of frames at 60 in every row. JavaScript 6.0–6.8 ms a frame of 28–44: the GPU is the limit, as in
   Thornwick (performance-options.md), and Low is worth 11–14 ms here. Its spot and hour weren't given. The smoke and the
   reveals at a phone's zoom are still to be read by eye there.
2. **The Hospice's arcade** reads as a row of arches at play size, not yet as a cloister walk (an arch is two tiles); a
   deeper walk would want the wards set further back from the forecourt.
3. **The roofs from above:** the Lamphall's lead hip over its middle and the low courts' flat decks are still plain grey
   and tan from the camera; a pass on the roofscape (tile on the Lamphall's middle, the decks' clutter) is its own.
4. **The trim's shadows:** the sills, heads, reveals, balusters, pots and crates no longer cast into the sun's map (the
   frame's budget: 692k → 621k triangles at the Basin with no one round you). Their contact shading on the walls is the
   ambient's alone; a cheaper shadow (a baked dark line under each sill) would give it back.
5. **The headroom:** 81 draws and 31k triangles under the gate at the worst spot (86 and 40k after round 1). The next
   thing added to the city's frame should take from it, not add.
6. `pathing.mjs`'s *short* and `bake-env.cjs` (round 1's 5 and 7) as they were.
