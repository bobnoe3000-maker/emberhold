# Art critic pass: Solmere's buildings

The owner, 2026-12-07: *"Solmere buildings arent as good as other town buildings.. except for the ruins, the buildings
should be much better quality and maybe even more appropriate for a once busseling large city. Do and art critic pass."*

Solmere is the empire's dead capital, built for half a million and lived in by twenty thousand (world doc §3.9): the
Lantern Guild's Lamphall under the Great Beacon, the Solmeres' town palace let as rooms, the mint, the Exchange whose sign
says *Reopening*, the Archive half burned, whole quarters empty. Its buildings were C2's kit ([solmere-plan.md](./solmere-plan.md)
§13c): enough to stand the city up and hold its frame, not yet a capital. This pass scores them against the other towns'
buildings, rebuilds the standing city and its places, and scores them again. The ruins (the shells, the breach, the empty
quarters) stay ruined.

**Status: Implemented** (2026-12-07).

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
