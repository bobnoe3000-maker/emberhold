# Art critic pass: the whole game, final

The game is feature-complete: six regions with their towns, lands, dungeons and bosses, the Ember Throne and the
Undervaults. This pass is the critic's eye over all of it as a player sees it on a phone, after the final art pass
(18ee9e5, [art-final-fixes.md](./art-final-fixes.md)). **It fixes nothing.** It scores, ranks and measures. Known-open
items from earlier docs are listed once at the end, not reported again as new.

**Status: Current** (2026-11-30).

## Since this pass

Taken up the same day and the next, after the doc was written (the scores below are as found, before these; all eight
of "What I'd do next" are done, and the Tidemark's and the Greenwood's days with them):

- **H1 fixed.** `src/render3d/hybrid.js` `regionOfWorld`: a dungeon is built under its site's region (`sites.js`), the
  page's only as a last resort (test: `test/render3d.test.mjs`). The 52 dungeon shots again, as played (the page
  started in the Vale): against the same rooms as tuned, the median gap went from **14.3 % to 0.3 %** over 41 pairs,
  and the Vale's own floors didn't move (the Barrows 41.2 → 41.1, Wickham Keep 49.8 → 49.8). Seven small rooms are still
  8–25 % under. The frames match side by side; the gap is the fight's moment: a hearth's flicker and where the foes
  stand (the Shuttered Inn's fire, the Mere Tower).
- **M (boss banners over the minimap) fixed.** `renderer.js` `drawBanner`: beside the minimap a banner centres and
  wraps in the room left of it, as the room pill does.
- **M (endgame numbers) fixed in part.** `renderer.js` `shortNum`: numbers above 10,000 are shortened (34.4k, 623k,
  3.85M). Hits on one target are not yet merged into one number.
- **M (raw dusks and nights) fixed; M (darkest rooms) fixed but for one.** The Fens', the Tidemark's and the Greenwood's
  dusks are off magenta, and their nights are graded to each region's own air (`world.js`; Luminati's near-black navy
  tint now fades to the region's outside the day). Night saturation outside the gate: the Fens 0.89 → 0.62, the
  Tidemark 0.85 → 0.58, the Greenwood 0.88 → 0.56. The Fens by day as played, 118 against the Vale's 75, is now 71.
  Toadking's Mound, the Mere Tower and the First Barn have their fill lifted (`convert.js` `SITE_LIFT`) to 25–32 mid.
  The Undervaults' first floor already reads 27–28 with H1 fixed. Numbers and the sheet: art-final-fixes.md "After the
  critic: the nights graded", `img/final-critic/nights-after.jpg`.
- **M (numbers) done** (2026-12-02): a target's hits within half a second fold into one rising number, at most 1.2 s
  (`src/render/overlayfit.js`); numbers over the boss at once, Glass Prior max 4 → 2, the Vessel 5 → 2
  (`img/final-critic/numbers-merged.jpg`). **Name labels** kept whole in the frame and stepped apart (`labels.jpg`);
  Ashgate and the Mere Tower in `visibility.mjs`, none under half in view.
- **The Root Granary's first floor is its own** (2026-12-02): it had been written room for room on Hollin Ford Barn's
  template in the same kit; now the Tithe Road's last mile, 40 % of the ground in common (was 100 %), pace 10.8 min, the
  Warden 12/12 (`granary-own.jpg`, greenwood-plan.md §4d). Other template twins in a shared kit stay open: the Drowned
  Mole, the Lamp Fort and the Old Eel Wharf; Highmarch and the High Ramparts.
- **The days** (2026-12-02): the Tidemark's and the Greenwood's land by day brought into line, Tidemark gate 137 → 87,
  Tollhaven 105 → 78, Greenwood gate 101 → 76, Rookstead 110 → 81, dawn and dusk unmoved (`days-after.jpg`,
  art-final-fixes.md "After the critic: the days"). The Heights by day, 134, is the bright one left.
- **The ending's cards have pictures** (2026-12-02): an in-game frame each, one grade, above the heading, fitting a
  390 × 844 phone without scrolling (`ending-cards.jpg`, ember-throne-plan.md §5).
- **L (copy) fixed.** The credits no longer show repo paths, decision ids, URLs or dates. Since 2026-12-02 (the owner:
  "Credits, as 'No Studios' also add credits for assets and [the Luminati] engine used") they're authored in
  `content/ending.json`: made by No Studios, then the engine, the art, the sound, the type and the code, each with its
  licence; `test/ember-throne.test.mjs` keeps them in step with `assets/CREDITS.md` and `src/vendor/README.md`.

## Scores

Out of 10, at the phone frame (390 × 844 CSS px, the game's zoom, Luminati, SwiftShader).

| Area | Score | In one line | Strongest image |
|---|---|---|---|
| The Vale | **7.5** | The reference look, tuned and coherent; its night road goes blue | Thornwick at dusk, the braziers and lit windows round the well (`vale-town-dusk`) |
| The Fens | **6** | Strong dungeons in their own kits, but the land is the loudest in the game by day and the darkest rooms underground | The Drowned Abbey's door from the causeway by day (`fens-drowned_abbey-door-day`) |
| The Reach | **7** | Slag and soot read; the day frame is a grey haze and Ashgate's names collide | The Cinderworks' door at dusk, its stack lit (`reach-cinderworks-door-dusk`) |
| The Tidemark | **6.5** | Good rooms (Highmarch, the Lamp Fort); its dusk and night are the most saturated frames in the game | The Champion's bastion under its lamps (`highmarch-f0`, the champion strip) |
| The Greenwood | **6.5** | The best day palette on the land; the Root Granary opens on the Barn's room, and the First Barn is near black | Rookstead's square by day, the great tree over the forge (`greenwood-town-hud`) |
| The Heights | **7.5** | The snow, the Stair and Frosthold are the game at its best; the finale as played is darker than its critic shipped | The Pilgrims' Stair's ledges (`pilgrims_stair-f0`) |
| Figures | **7.5** | Every boss its own silhouette; late human foes blur into one crew | The bosses' page 6: the spider queen, the Weighmaster, Furnace Nine, the First Pilgrim |
| Effects and fights | **6.5** | Telegraphs read clearly; endgame numbers pile up over the boss | The cornice going over the drop (`rearguard`, +1.95 s) |
| UI and HUD on a phone | **6.5** | Clean, consistent and thumb-reachable; banners run over the minimap, names clip at the edge | The town HUD: five service buttons and the party cards (`hud`) |
| Light and colour across hours | **5.5** | Dungeons take the session's starting region's grade (H1); five regions' nights go navy | The Heights' night, the one graded night (`heights-gate-night`) |
| Consistency between regions | **6** | One cast, one HUD and one grammar of fights; two families of light on the land | — |
| **Overall** | **6.6** | One game, unevenly lit | |

## How it was measured

- **The land** (`node tools/capture/rig.mjs <shots.json>`): every town and every overland at day, dusk and night. The
  overlands were shot at the town gate (the sim's `arrivals.default`), with `"done": []` forcing a fresh world each shot.
  Each region also has one dungeon door shot by day and dusk. That is 36 + 30 shots.
- **The dungeons** (`rig.mjs`, `at: "room"`): every live site's first fighting room on each of its first two floors, the
  Throne's three floors and the Undervaults' first, all at dusk. That is 52 shots. There are 12 more by plan space
  (`part:`): the Court of Plates, the Hall of Voices, the Ember Pit, the great frame, the Root Granary's falls and
  arcade, and so on.
- **A second run of the 47 non-Vale dungeon shots** (46 built; see below), each region's page opened on its own region (`&region=<its own>`).
  This is how every earlier critic opened the page, and it found H1.
- **Bosses** (`tools/capture/bosses.mjs --only … --crop 390x700`): the Robed Stranger, the Weighmaster, the Champion,
  the Green Warden, the rearguard, the Glass Prior, and the vessel's flame lane. The Abbess (Fens) did not fire
  `bossFlood` within the tool's 90 s, so the Fens have no boss strip here.
- **The cast** (`tools/capture/stage.mjs --show cast --cast party,bosses` and `--cast foes`, idle), and the art review's
  `--show icons` and `--show faces`.
- **The HUD**: rig `hud` shots (a Playwright screenshot with the DOM) in each town, in the Barrows and on the Throne's
  third floor.
- **The ending**: a scratch Playwright script emits `finale { first: true }` on the bus, as browser test 25 does, and
  shoots card 1, card 3, the credits and the last card.
- **Visibility**: `node tools/capture/visibility.mjs all --warn`. Ashgate is not in its map list, so a scratch copy
  added `reach-town`.
- **The numbers** (numpy on the PNGs):
  - **mid** is the mean luma of a room's middle (`x 60–330, y 300–500`), as the Throne and final-fixes docs measure it;
  - **land** is the mean luma and HSV saturation of the world band (`y 150–700`);
  - **dark** is the share of the frame under luma 20.

*Two black frames, both checked and neither a bug.* `tidemark-overland-dusk` (first land run) and the Greenwood's
first own-region shot came out black with only the town's name. In both, the rig's level-1 hero was put down in a
level-43 camp and a level-46 room, and the shot caught the Fallen's walk home. The rig doesn't keep its party alive. The
gate shots and a reshoot replace them.

## H: what's actually wrong

### H1. Every dungeon is lit as the Vale's, whatever region it is in

**Where:** `src/render3d/hybrid.js`, `ready()`:
`convertWorld(w, { region: w.region || region … })` and `api.load(r.level, sprites, w.region || region)`.

**What happens:**
- A dungeon world has no `region`. `createSim(…, { scene: 'dungeon', region: 'heights' }).world.region` is
  `undefined`, while `state.region` is `'heights'`.
- So the region falls back to the one `attachLuminati` was given at page load: `main.js` `REGION`, which is `?region=`
  or `'vale'`.
- In normal play the URL never has `?region`. A slot is played through `location.replace(location.pathname)`
  (`ui/slots.js`). Every dungeon in every region is therefore loaded under `'vale'`.
- In `world.js` `skyFor`, that puts the Vale's grade (`VALE_GRADE`) and its air on every non-pass interior.

**Why no one saw it:** every regional critic opened the page with `?region=<own>`, so they tuned a look that players
never get.

**Measured:** the same room, same seed and same hour, with the page opened in its own region (as tuned) and in the Vale
(as played). Mid luma and saturation; all 47 non-Vale shots in `light-by-start.jpg` and the doc's runs:

| Room | As tuned | As played | Δ luma |
|---|---|---|---|
| The Shuttered Inn | 83 / 0.52 | 56 / 0.38 | −32 % |
| The Reedholm Undercroft | 61 / 0.40 | 42 / 0.44 | −30 % |
| The Sister's Cabin | 57 / 0.52 | 40 / 0.45 | −30 % |
| The Mere Tower | 28 / 0.81 | 20 / 0.93 | −29 % |
| Toadking's Mound, floor 1 | 28 / 0.68 | 21 / 0.77 | −28 % |
| The Pilgrims' Stair, floor 1 | 192 / 0.18 | 157 / 0.13 | −18 % |
| The Court of Plates (part) | 32.5 / 0.50 | 25.4 / 0.64 | −22 % |
| The Ember Pit (part) | 36 / 0.42 | 23.5 / 0.61 | −35 % |
| The Undervaults, floor 1 | 28 / 0.52 | 23 / 0.64 | −17 % |

- **The range:** every one of the 46 that built is 9–32 % darker as played (the Pit by part 35 %), and most are more
  saturated toward navy.
- **The reverse:** a session begun in the Heights lights the Old Barrows' first room at 50, not its tuned 42 (+19 %).
- **The finale:** as played it reads 21–25 / 0.6–0.76. That is the navy round 1 the Throne critic rejected
  (`art-critic-pass-throne.md`: the Court 18 / 0.87 → 32 / 0.49).
- **Repeatable:** within one Vale-started run the numbers hold whatever was visited between (barrows 42.4 / 40.9 / 40.7,
  the Court 26.7 / 25.4 / 25.0). It is the page's start, not drift. The starting scene moves them a little more: the
  Court is 20.9 in a run begun on the Vale's land.
- **Not new:** the fallback is in `hybrid.js` at ab62732 too, and has been since at least e2e4c49 (2026-11-23).

![The same rooms as tuned (left of each pair, the page opened in the room's own region) and as played (the Vale's)](img/final-critic/light-by-start.jpg)

Nothing else rose to H:
- No black or missing world: both black frames above were the rig's level-1 hero dying.
- No figure in a wall.
- No page error in any capture run (rig, bosses, stage, ending).
- `visibility.mjs all`: see *The numbers*.

## The regions

![Each town and its land at day, dusk and night, a row a region (town ×3, land at the gate ×3)](img/final-critic/land-hours.jpg)
![Each region's land at a dungeon door, day and dusk](img/final-critic/land-doors.jpg)
![Every live dungeon site's first fighting room, floors 1–2, the Throne's three and the Undervaults' first, as played (the page started in the Vale)](img/final-critic/dungeons.jpg)

Light on the land at the town gate (luma / saturation, the world band). Night's rgb is shown where it goes navy:

| Region | Day | Dusk | Night | Town day / dusk / night |
|---|---|---|---|---|
| Vale | 75 / 0.43 | 54 / 0.53 | 46 / 0.82 (31,49,67) | 76 / 54 / 63 |
| Fens | 119 / 0.50 | 44 / 0.57 (57,35,57) | 25 / **0.92** (6,26,68) | 98 / 43 / 39 |
| Reach | 73 / 0.19 | 39 / 0.50 | 41 / 0.63 | 79 / 51 / 57 |
| Tidemark | 132 / 0.44 | 51 / 0.59 (70,38,73) | 30 / **0.90** (10,28,88) | 105 / 47 / 52 |
| Greenwood | 100 / 0.46 | 38 / 0.63 | 21 / **0.91** (6,23,51) | 102 / 46 / 55 |
| Heights | 134 / 0.37 | 47 / 0.70 | 56 / 0.67 | 98 / 51 / 72 |

### The Vale: 7.5

The reference the rest were built against, and it holds together:
- Thornwick's square at dusk is the game's best town frame: braziers, lit windows and the plaques on their roofs.
- The Barrows (42 mid as played, which here is as tuned) and Wickham Keep (54) read warm.

**Findings:**
- **M:** The land's night goes blue. The road and the river turn a saturated slate-blue (`vale-gate-night` 0.82 against
  day 0.43).
- **L:** The barrows road's dead ranks (`road.js`, three ranks of four, 3 tiles apart) read at phone size as one knot of
  twelve overlapping skeletons by the bridge (`vale-road-ranks-day`, `vale-gate-day`), not as ranks.
- **L:** Names at the screen's edge clip. Tolley's sits half off the left edge in Thornwick (`vale-town-hud`).

### The Fens: 6

The kits underground are distinct: the Mound's mud and hulls, the locks' slick flags, the Abbey's pale cloister. The
land breaks from the Vale it neighbours.

**Findings:**
- **M:** The Fens' day is the loudest land frame: 119 / 0.50 at Saltmere's gate against the Vale's 75 / 0.43. The grass
  is a bright lawn and the canals cyan (`fens-gate-day`). The Fens critic set them *a tenth darker than the Vale*; they
  are now 59 % brighter.
- **M:** The Fens hold the darkest rooms in the game as played: Toadking's Mound 20.5 and 19.2 mid (86–88 % of the frame
  under 20) and the Mere Tower 19.5 (B/R 7.4: a navy pool). Part of that is H1 (the Mere Tower is 28 as tuned). Even as
  tuned they sit under every other site.
- **M:** Dusk is magenta, (57,35,57) at the gate, and night is a pure navy at 0.92 saturation (`fens-gate-night`).
- **Not captured:** the Abbess's flood. `bosses.mjs` found no `bossFlood` in 90 s at level 18.

### The Reach: 7

Ashgate in slag brick, the pithead wheel and the Cinderworks' stacks give the Reach the strongest identity on the land.
The Weighmaster's pan coming down on its chains reads at a glance.

**Findings:**
- **M:** The day is a grey haze. The land is at saturation 0.19 and Ashgate's square at 0.27 (79 luma), the flattest
  frames in the game. It is meant as ash, but at a phone's size it reads as fog over the red roofs, not as soot
  (`reach-town-day`, `reach-gate-day`).
- **M:** Ashgate's names collide (`reach-town-hud`, `hud-close.jpg`). *Widow Pellam* is cut by the left edge to
  "…ow Pellam" and sits on *Gunnar Slagg*. *Haldor Ironmonger*'s name is ghosted through the forge's wall: he had walked
  behind it.
- **L:** Ashgate isn't in `visibility.mjs`'s list. A scratch copy with `reach-town` found 16 subjects and 0 under half,
  even at a 100 % bar.
- **L:** The Reach's dungeons lose the most to H1 after the Fens': the Shuttered Inn's warm honey (83) as played is a
  cold grey (56), the Ninth Vault 38 → 29.

### The Tidemark: 6.5

Highmarch's bastion under its lamps and the Lamp Fort's beam are among the best dungeon frames. The Champion's strip is
the most legible boss fight here: his wall, the lamps, the house behind.

**Findings:**
- **M:** The dusk and night are the most saturated in the game:
  - dusk at the gate (70,38,73), magenta over the sea;
  - night 0.90, (10,28,88), the sea, the walls and the land one royal-blue sheet (`tidemark-gate-night`).

  The Grace's region-boss captures were made at dusk and day, so they never showed this.
- **M:** By day the coast is the brightest land with the Heights (132 at the gate, 138 at the Lamp Fort's door), a full
  step over the Vale.
- **L:** Under Highmarch's bastion, the bottom third of the frame is a flat white sea-fog block (`highmarch-f0`,
  champion strip): no surf or rocks, just a wall of white.
- **L:** The Sister's Cabin loses 30 % to H1 (57 → 40).

### The Greenwood: 6.5

Rookstead's square, with the great tree, the oak forge and moss roofs, and the land's autumn crowns by day are the
best-coloured day frames in the game. The Green Warden's rings read: white-green, three at once, on a dark floor.

**Findings:**
- **M:** The Root Granary opens on Hollin Ford Barn's room. Its first floor has the Barn's geometry in the same place:
  each space's rectangle and middle are identical (`the_tithe_road` = `the_ford` at 109,152 … `the_granary_door` =
  `the_barn_doors` at 163,199). In the first fighting room the two frames differ in **1.6 %** of pixels. The falls and
  the arcade do show further in, but a player who has done the Barn walks into a room they know
  (`greenwood-twins.jpg`).
- **M:** The First Barn is the darkest first room of any site: 17.4 mid as played, 19.2 as tuned, 89 % of the frame
  under 20, B/R 4.1. You see the figures and the fires, not the barn.
- **M:** Night is navy at 0.91–0.93 and 13–15 % of the land's frame is under luma 12, the most crushed night on the land
  (`greenwood-gate-night`). Dusk is a red wash (47,32,46).

![Hollin Ford Barn's first fighting room, the Root Granary's, and the Granary's falls and arcade](img/final-critic/greenwood-twins.jpg)

### The Heights: 7.5

The land and the Stair are what the game does best:
- Frosthold at night under the H6 grade;
- the cut steps and the cornice on the Stair;
- the Praetory's blue and silver;
- the palace on the crater glass from the causeway.

The finale under it is where the game is weakest as played.

**Findings:**
- **M:** The Ember Throne as played (H1) reads as navy plates under red points: the Court 25.4, Voices 27.3, the Pit
  31.0 mid. In the extra shots by part, the Court is 20.9 / 0.76 and the Ember Pit 23.5 / 0.61. The braziers read as
  glowing dots with no bowl. Its critic shipped it at 32–36 and saturation 0.4–0.5 (`extra-rooms.jpg`). It should be
  dark, but the vessel's fire is the only warm thing in a navy field.
- **M:** The snow is still blue at dusk off the gate's spot: 0.70 at Frosthold's gate, 0.82 at the causeway
  (`heights-ember_throne-door-dusk`, 32.5 luma). The H6 grade measured 0.68 at its own spot.
- **L:** The scene's place title is drawn over the minimap on the land (*The Ember Throne* across the map,
  `heights-ember_throne-door-day`).
- **L:** The Undervaults' first floor is the runeplate's navy again (23 mid as played). It has no set pieces, as known.

![The finale by part as played: the Court of Plates, the Hall of Voices, the Ember Pit; the Undervaults; the great frame; the road's ranks](img/final-critic/extra-rooms.jpg)

## Figures: 7.5

![The party and the bosses at idle on the Stage (pages 1–8)](img/final-critic/cast-party-bosses.jpg)
![The foes at idle (pages 1–8)](img/final-critic/cast-foes.jpg)

Every boss now has its own silhouette:
- the Weighmaster's iron bulk and Furnace Nine's lamp-stack;
- the First Pilgrim's eye and crook;
- the spider queen;
- the Champion's tower shield;
- the vessel;
- the guard-lamp;
- the Unpaid's sheaves.

The final-fixes items read: the Abbess's wimple, the harvester's cowl, the Redhand's hand, the snow-wolf's ivory coat.
The portraits and figures in the art review (`--show faces`) are lit and framed alike, and the icons (`--show icons`)
are one family.

**Findings:**
- **M:** The human foes of Acts III–VI blur into one crew. The Assay's men, the renegades, the sailors, corsairs, gunners
  and bosun, the carters and the inner priests are mostly one chibi body in charcoal with orange or yellow trim (foes
  pages 5–7). At 56 px they tell apart by weapon and hat, not by body or colour.
- **M:** Bosses of the same make are close: Teague, the watcher, Morrow Vane, the Stoker, the Tithe-Reeve and the
  harbourmaster all wear the same black coat with buttons and an orange belt (bosses pages 5–8). The ones from the base
  kit are the weak ones. The built-in-code ones are the strong ones.
- **L:** Maudry's character-window figure holds her mug over her face (faces sheet).
- **L:** On the Stage the rogue's four ranged looks are the same green figure with a different bow, as are Wren's. This
  is by design (no faces), noted only because it fills two of the eight cast pages.

## Effects and fights: 6.5

![Boss mechanics in their halls: the Robed Stranger, the Weighmaster, the Champion, the Green Warden, the rearguard's cornice, the Glass Prior's choir, the vessel's flame lane (+0 … 1.4 s)](img/final-critic/bosses.jpg)

The telegraph grammar is consistent and reads in every region:
- red stretches and rings for what will land;
- the cornice's red along the edge and its powder over the drop;
- the Warden's rings;
- the vessel's lane;
- the Prior's statues cracking.

Banners name each mechanic.

**Findings:**
- **M:** Endgame numbers pile up. From the late 50s the floaters run to 5–7 digits: *623103!*, *34405*, *121841*, *3852157*.
  Three to five of them, with skill names (*Cutting Wave*, *Kidney Shot*, *Backstab*), overlap over the boss's head in
  every frame of the Glass Prior's and the vessel's strips (`hud-close.jpg`, right). What landed is unreadable, and the
  pile covers the boss's own tell.
- **M:** The party fights in a knot on the boss. The three members, the boss and his adds overlap in one clump in every
  strip, so a member's ring, bar and down state are hard to pick out on a phone (`weighmaster`, `green_warden`).

## UI and HUD on a phone: 6.5

![The HUD in each town, in the Barrows and on the Throne's third floor](img/final-critic/hud.jpg)
![Ashgate's names at the left edge; a boss banner over the dungeon minimap; the vessel's fight at level 75](img/final-critic/hud-close.jpg)

**What works:**
- The town HUD is the same in all six towns: five service buttons over the party cards, all in the lower third, and
  targets of 44 px or more.
- The top bar, the compass and the Journal sit where the thumb doesn't need them.
- Plaques sit on their roofs in every town.

**Findings:**
- **M:** In dungeons, boss banners run over the minimap.
  - The dungeon minimap is a box at `x 270–378, y 38–146` (`throne-f2-hud`).
  - A boss's banner and its line are centred on the frame's middle at `y ≈ 110–130`, so any line wider than about 150 px
    runs under it. *The Seventh's Champion calls his wall* ends inside the minimap's room square.
  - The Kindler's two-line quote crosses the box (`hud-close.jpg`, middle).
  - Every boss line with a sub-line does this.
- **M:** Names at the screen's edge clip and overlap (Ashgate above; Thornwick's Tolley). Labels are not kept inside the
  frame or pushed apart.
- **L:** At a floor's start the dungeon minimap is a 108 px dark box holding a few small squares. It takes the top-right
  corner of the world for little information.
- **L:** The ending is type on a dark gradient (`ending.jpg`): its cards, the credits and the last card, with no image
  of the Throne, the vessel or the company. It reads cleanly and its tap targets are fine. It is the one finale moment
  with no art.
- **L (copy, flagged for its owner):** the credits print `assets/CREDITS.md` nearly verbatim, so repo paths
  (`tools/actor-lab/models.mjs`), "architecture A20" and URLs show on a player's screen.
- **L (dev only):** with `?tod=day` held, the sky dial still says *Dawn*.

![The ending: card 1, card 3, the credits, the last card](img/final-critic/ending.jpg)

## Light and colour across hours: 5.5

- **H1** above is the biggest single thing in the game's look.
- **M:** Dusk and night are graded in two regions and raw in the rest.
  - The Vale's dusk is remapped to a golden hour (pass 19), and the Heights' dusk and night are pulled toward grey (H6).
  - The Fens, the Tidemark and the Greenwood keep Luminati's own magenta dusk and saturated navy night (0.90–0.93; the
    table above).
  - Walking from Frosthold's grey-blue night (0.67) down to the Tidemark's (0.90) is a different game's night.
- **M:** The dungeons' held light runs from 17 (the First Barn) to 192 (the Pilgrims' Stair) as played. Sites of the
  same family differ more than their kits do: the Throne 25–31 against the Charnel 72 and the Praetory 84. That is the
  design (the Stair is snow under a held noon), but the darkest five (the First Barn, the Mere Tower, the Mound ×2, the
  Undervaults: 17–23) are under where a figure's ring and bar stop reading.

## Consistency between regions: 6

**What holds:**
- one cast on one body plan;
- one HUD;
- one set of fight telegraphs;
- one light grammar underground (the kit's stone, black beyond the walls, lamps at half).

**What splits:**
- **The land is in two families.** The Vale and the Reach are graded dusky and grey (day 73–75 luma). The Fens, the
  Tidemark, the Greenwood and the Heights run bright and saturated by day (100–134).
- **The night grade is the Heights' alone.**
- **Every dungeon's grade is the Vale's (H1).** The tuning each region's critic did underground isn't what ships.

## The numbers

- **`visibility.mjs all --warn`:** under half in view on any map, all subjects:
  - the Vale's land 2, as known (the way to the Fens behind the outer trees, 0 %, and its arrival, 33 %);
  - every other map 0: 494 subjects on 54 maps, 0 that didn't build; and `reach-town` (Ashgate) from the scratch copy,
    16 subjects, 0 under.
- **`bosses.mjs`:** 7 of 8 asked fired (the Abbess didn't in 90 s).
- **Captures:**
  - land 66, dungeons 52 + 47 (own region) + 12 by part + 13 for the before/after check, bosses 7, HUD 8;
  - the cast 16 pages, the icons, faces, and the ending 6.
- **The before/after check** on the last commit's checkout (ab62732, a worktree served alone, the page started in the
  Heights): the Throne's rooms 32.5 / 34.1 / 36.3 before and 32.5 / 34.1 / 35.9 after 18ee9e5, and the Guard Hall
  104 → 97 as final-fixes says. The final pass moved what it meant to and nothing else underground. H1 is older than it.

## Known open (from earlier docs, not re-scored)

- The Kingstone plays the golem's clips; Hob's hood shadow; Mother Coke and Old Brannagh close in outline; the knight's
  visor in his portrait (art-final-fixes).
- The Lamp Fort's walk a step over the sea; bolts lighting only the floor; generated floors without set pieces (the
  Undervaults); the vessel still covering the Pit's mouth's middle; the hung lamp's foot hidden once the guard closes
  (art-final-fixes).
- The Vale's way to the Fens behind the outer trees (visibility, above).

## Verdict

**Does it read as one finished, coherent piece?**
- **In its figures, its HUD and its fights: yes.** A party member, a boss's telegraph and a service button mean the
  same thing in the Vale and at the Throne. The cast has grown past a hundred figures without losing its make.
- **In its light: not yet.** The regions were each tuned with care, but:
  - underground, a player never sees that tuning (H1);
  - on the land, three regions' dusks and nights are Luminati's raw ones beside two that were graded.

Fix H1 and grade the five nights, and it would read as one piece. The rest is polish.

## What I'd do next

1. **H1:** build each dungeon under its own region. Pass the site's region (`siteOf(w.site).region` or
   `sim.state.region`) where `hybrid.js` falls back to the page's. Then re-run the regional critics' dungeon numbers,
   since the shipped look will change for every non-Vale site.
2. **Grade dusk and night everywhere** the way the Heights' were (`heightsSky`, `gradeByHour`): the Fens', the
   Tidemark's and the Greenwood's nights to 0.6–0.7 saturation, their dusks off magenta.
3. **Boss banners clear of the dungeon minimap:** below its bottom (y > 150), or wrapped to the 250 px left of it.
4. **Endgame numbers:** abbreviate (*623k*), and merge a target's hits within a beat into one rising number.
   - **Done** (`src/render/overlayfit.js` `foldInto`, `renderer.js` `hitFloat`): a target's blows within 0.5 s of each
     other fold into one number that sums (`shortNum`), keeps rising and swells as it takes another, for at most 1.2 s;
     a crit in it turns it gold with its *!*. What the party takes, what it deals and heals stay apart. Over 30 s from the
     boss's wave on the manual clock, the same fight before and after (numbers alive a frame, mean / max): the Glass
     Prior's hit numbers 2.97 / 8 → 1.92 / 5, over the Prior himself 1.76 / 4 → 1.04 / 2; the vessel's 2.47 / 5 →
     1.47 / 5, over the vessel 1.87 / 5 → 0.98 / 2. `img/final-critic/numbers-merged.jpg`.
5. **The Root Granary's first floor:** its own layout, or at least its own first room.
6. **The darkest rooms** (the First Barn, the Mound, the Mere Tower, the Undervaults) up to 25 or more mid as played.
7. **Name labels** kept inside the frame and pushed apart, and Ashgate added to `visibility.mjs`.
   - **Done** (`overlayfit.js` `createLabelFit`, `renderer.js` `drawLabels` / `drawNames`): names and place names are
     kept whole inside the frame (clear of the notch, the top bar, the minimap and the buttons on the right) and pushed a
     row apart, nearest the hero first; one with no room within two rows is dropped; a plaque stays put and the rest
     give way. A quest's mark follows its name. *Widow Pellam* now reads whole, a row under *Gunnar Slagg*; Thornwick's
     *Nell Tolley* whole (`img/final-critic/labels.jpg`). `visibility.mjs` has `reach-town` (16 subjects, 0 under half)
     and `tower-f1`, the Mere Tower (4, 0 under).
8. **An image for the ending's cards.**

## Files

- **This doc**, and `docs/img/final-critic/`:
  - `land-hours.jpg`, `land-doors.jpg`;
  - `dungeons.jpg`, `light-by-start.jpg`, `greenwood-twins.jpg`, `extra-rooms.jpg`;
  - `bosses.jpg`;
  - `cast-party-bosses.jpg`, `cast-foes.jpg`;
  - `hud.jpg`, `hud-close.jpg`;
  - `ending.jpg`;
  - after the pass, the fixes' before / afters: `numbers-merged.jpg`, `labels.jpg`.
- **Scratch:** the raw captures are under `tools/capture/out/fc-*` (gitignored).
- **No game code, asset, bundle or sim file was changed.**
