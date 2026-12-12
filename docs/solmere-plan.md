# Solmere, the city: plan and build sheet

*2026-12-02 · **Plan of record**, built step by step (§13). Canon: [emberfall-world.md](./emberfall-world.md) §3.9
(v1.89, the city as walked); the design it takes forward: [solmere-city-proposal.md](./solmere-city-proposal.md)
(2026-11-27, superseded in part by this sheet: the size, where the services stand, the stand-ins' count, the save).
The layout is data the sim builds from: [`src/sim/solmere.js`](../src/sim/solmere.js), drawn by
`node tools/worldmap/solmere.mjs` → [img/towns/solmere-plan.jpg](img/towns/solmere-plan.jpg). Model for the format:
[heights-plan.md](./heights-plan.md).*

## 1. The owner's words, and the answers

**The owner, 2026-12-02:** *"build the solmere capital city. It should be at least 3x the proposed size to fit other
players. Services are at diff locations not central like the main regions."*

**Earlier, 2026-11-27:** *"Solmere the capital should be designed as a more traditional MMO city location. In this
location companions are hidden and just the main char is visible. Add indicators for what types of companions are with
the main char. This is a central multiplayer area for the game. Create a proposal and mock ups. I do want some fake real
players running around in this version"*

The proposal's twelve questions (§10 there), answered with its own recommendations (the owner's standing "go with your
recommendations"), with the one change the owner made (the size, and what follows from it):

| # | Question | Answer |
|---|---|---|
| 1 | Tell players about the stand-ins? | **Yes, where you meet them:** the inspect sheet and their chat lines say *stand-in*; a first-visit card says so once; nameplates aren't marked. |
| 2 | When does the city open? | **With the Reach** (`ch2_the_last_office`, from 19): the Ashgate road is open as far as the city; the gates on out of it keep their lands' gates. |
| 3 | The Exchange | **A notice hall:** the Bowl's slate, the Wall, the raid groups posted; its sign still says *Reopening*. No trading. |
| 4 | Storage | **Later, its own proposal.** The Old Treasury stands, held. |
| 5 | Fights in the city? | **None.** No spawn points, camps, road events or rooms inside the walls. |
| 6 | The indicator | **A, the sigil chip** under the name (one class sigil a companion, a double rim for a found one); in the HUD your companions' cards **collapse to two 70 px chips**. |
| 7 | Stand-ins' talk | **Like players:** lowercase, terse, about seats and queues; no levels, no internet shorthand, no modern idiom. |
| 8 | How many stand-ins | **Changed with the size: 48 in the city at the busiest part of the day** (36 at dawn and dusk, 18 at night), **20 drawn** at once, nameplates on the nearest 8 (§8, measured by §10's gates). Online (not this build) tops a shard up to 48 and adds none once 24 real heroes are in it: the proposal's 24 and 12, doubled with the city. |
| 9 | Guests in the shared city | **Verified heroes only**, when there's a shared city; guests and dev games walk the offline city with stand-ins. |
| 10 | The Homeward Scroll | **Home to your land's town, as now.** It works in the city (the city isn't "in town"); your land is the one whose gate you came in by, or the coach's last. |
| 11 | Found companions on nameplates | **A double-rimmed sigil;** the name only on the sheet. |
| 12 | The names | **The proposal's eight** (the Dry Basin, the Palace Rooms, the Mint Forge, the Muster Yard, the Old Treasury, the Signal Office, the Quarry road, Aqueduct Street) and the word **stand-in**, plus the bigger city's own in world doc v1.89: the six quarters, the Quarry, Tithe, Sol and Canal Gates, the Long Quay. |
| — | **The size** (the owner, 2026-12-02) | **At least 3× the proposal's walls:** 176 × 160 = 28,160 tiles² → **300 × 290 = 87,000 tiles² (3.09×)**, 8.5× Thornwick's. |
| — | **The services** (the owner, 2026-12-02) | **Spread, not central:** each of the five in a quarter of its own; the Basin in the middle has none (§3, §4). |

**Not in this build:** the online `CityRoom` (the proposal's step 6) and the quarters' own systems (step 7: the
Treasury's strongbox, the Signal Office's letters, crafting on Aqueduct Street, the embassies by renown). The city is
**offline, with stand-ins**, the same for every player; the online room is its own plan when accounts and the validator
are up (online-setup.md, M6).

## 2. What's there already

- **The crossroads** (`ui/crossroads.js`, `core.js` `solmere` command and `crossroads` event, `regions.js` `SOLMERE`):
  each land's overland has an exit `to: 'solmere'` that asks which road on. **It goes** (§5).
- **The town hub** (`outdoor.js` `buildTown`): five services with plaques at set heights (`SIGN_TOP`), doors on +x/+y,
  the hub bar (`ui/townmenu.js`) shown inside `world.hub`. The sim's `lacks` (`heroes.js`, `smith.js`), `board.js`
  `inTown` and `expeditions.js` `inn` only check that the town *has* the service: reach isn't checked anywhere.
- **AI heroes:** `rivals.js` `makeRival`; `raid.js` `standIns` and `STANDIN_NAMES` (with canon clashes: copy-review §4);
  the Kingstone's companies drawn from `world.allies`; `renderer.js` `benched` hides the companions in an Individual
  bout.
- **The coach** (`coach.js`): six stops, one a land; `ROADS` already prices Ashgate–Frosthold, –Tollhaven and
  –Rookstead as roads *through* Solmere (three days each).
- **Auto-walk** (`travel.js` rows, `core.js` `goto` with a `then` command applied on arrival); the dungeon branch prices
  every row from one distance field.
- **No Solmere people:** no NPC in `content/npcs` has `region: 'solmere'`, so the city has no townsfolk; the stand-ins
  are its crowd.

## 3. The city's lie

![Solmere, the city: plan](img/towns/solmere-plan.jpg)

**The numbers** (all from `src/sim/solmere.js`; `checkLayout()` holds them, and the drawing prints the table below with
`--table`):

| | |
|---|---|
| Walls | x 40–340, y 60–350: **300 × 290 tiles, 87,000 tiles²** (3.09 × the proposal's 28,160; 8.5 × Thornwick's 10,200) |
| Scene | **380 × 380 tiles** (the walls, the mud flats and the Mere north, the roads out), PAD 30: a sim grid of 440 × 440 = 193,600 cells (Thornwick's 320 × 300 = 96,000) |
| The grid | streets at x 100, 150, 196, 250, 300 and y 110, 150, 196, 250, 300 (6 wide); the Via Lucerna 10 wide, the Cardo and Aqueduct Street 8; 36 blocks of 40–54 tiles |
| The middle | **the Dry Basin** at (196, 196), solid, r 10, in a flagged square r 34; **the Muster Yard** north of it (164–228 × 118–160); **the coach stand** on its south-east rim |
| **The arrival** | **(206, 222)**, by the coach stand: where the coach sets you down, `arrivals.default` and `arrivals.coach`. Every walk below is from here |
| Speed | the hero's 8.8 tiles a second; *stated* = the straight line × 1.15 (the proposal's rule), *by the streets* = the street graph's walk (`walkOf`), the one a player feels |
| Services | **12–17 s by the streets** (10–15 s stated), each in its own quarter, 60+ tiles apart |
| Farthest | **28 s by the streets**: the Sol Gate and the Signal Office (held); the punt at the quay's end 24 s (26 stated) |

**The quarters**, each one job (`QUARTERS`):

| id | Quarter | Where | Its service | Its other places |
|---|---|---|---|---|
| `basin` | the Basin | the middle | none (the owner: not central) | the Dry Basin, the Muster Yard, the coach stand, the first signpost: **where companies meet** |
| `beacon` | the Beacon quarter | north-west | **tavern: the Lamphall** | the Great Beacon (straight up the screen from the Basin), the Signal Office, the Sol Gate |
| `palace` | the Palace quarter | north and north-east | **inn: the Palace Rooms** | the breach, the Long Quay and Wenna Pike's punt, Highmarch's quarter |
| `mint` | the Mint | east | **smith: the Mint Forge** | the Exchange, the Old Treasury, the League's quarter, the imperial arch |
| `canal` | the Canal quarter | south | **shop: the Guild's Chandlery** | low workshops, the Canal Gate (shut) |
| `archive` | the Archive quarter | south-west | **temple: the Grey Sisters' Hospice** | the Grand Archive, the Bowl's office, the Charter's quarter, the Quarry Gate |
| `aqueduct` | the Aqueduct quarter | west | none | Aqueduct Street (held), the Clans' Close, the Tithe Gate |
| `empty` | the empty quarters | south-east | none | shells and rubble behind closed lanes (the gangs' side quests, later) |

**Every place** (`PLACES`, `GATES`; door = the open tile outside its door, where its reach is measured and a walk ends;
budget = what test/city.test.mjs holds the sim's own walk to: `walkOf().budget`, the larger of the two × 1.1):

| # | Place | Quarter | Kind | Door (x, y) | Straight (tiles) | Stated (s, ×1.15) | By the streets (tiles · s) | Budget (s) |
|---|---|---|---|---|---|---|---|---|
| 1 | The Lamphall (tavern) | the Beacon quarter | service | 127, 142 | 112 | 14.7 | 146 · 16.6 | 19 |
| 2 | The Palace Rooms (inn) | the Palace quarter | service | 276, 142 | 106 | 13.9 | 139 · 15.8 | 18 |
| 3 | The Mint Forge (smith) | the Mint | service | 292, 221 | 86 | 11.2 | 142 · 16.2 | 19 |
| 4 | The Guild's Chandlery (shop) | the Canal quarter | service | 190, 318 | 97 | 12.7 | 109 · 12.4 | 15 |
| 5 | The Grey Sisters' Hospice (temple) | the Archive quarter | service | 143, 272 | 80 | 10.5 | 110 · 12.5 | 15 |
| 6 | the Muster Yard | the Basin | muster | 208, 161 | 61 | 8.0 | 78 · 8.8 | 11 |
| 7 | the coach stand | the Basin | coach | 216, 218 | 11 | 1.4 | 11 · 1.3 | 3 |
| 8 | the Long Quay (the punt) | the Palace quarter | quay | 196, 22 | 200 | 26.2 | 212 · 24.1 | 30 |
| 9 | the Exchange | the Mint | exchange | 275, 189 | 76 | 10.0 | 91 · 10.4 | 12 |
| 10 | the Grand Archive | the Archive quarter | archive | 95, 323 | 150 | 19.6 | 209 · 23.7 | 27 |
| 11 | the Bowl's office | the Archive quarter | bowl | 55, 246 | 153 | 20.0 | 180 · 20.4 | 23 |
| 12 | the Signal Office | the Beacon quarter | signal, held | 64, 106 | 183 | 24.0 | 245 · 27.9 | 32 |
| 13 | Highmarch's quarter | the Palace quarter | embassy, held | 319, 142 | 138 | 18.1 | 182 · 20.7 | 24 |
| 14 | the Old Treasury | the Mint | treasury, held | 320, 189 | 119 | 15.5 | 136 · 15.5 | 18 |
| 15 | the League's quarter | the Mint | embassy, held | 320, 243 | 116 | 15.1 | 166 · 18.9 | 22 |
| 16 | the Charter's quarter | the Archive quarter | embassy, held | 93, 274 | 124 | 16.3 | 162 · 18.4 | 21 |
| 17 | Aqueduct Street | the Aqueduct quarter | aqueduct, held | 96, 200 | 112 | 14.7 | 127 · 14.5 | 17 |
| 18 | the Clans' Close | the Aqueduct quarter | embassy, held | 70, 190 | 140 | 18.3 | 155 · 17.7 | 21 |
| 19 | the Dry Basin | the Basin | landmark | — | — | — | — | — |
| 20 | the Great Beacon | the Beacon quarter | landmark | — | — | — | — | — |
| — | the Quarry Gate (→ the Reach) | west wall | gate | 40, 250 | 157 | 20.5 | 179 · 20.3 | 24 |
| — | the Tithe Gate (→ the Greenwood) | west wall | gate | 40, 150 | 170 | 22.2 | 213 · 24.2 | 28 |
| — | the Sol Gate (→ the Heights) | north wall | gate | 100, 60 | 184 | 24.0 | 243 · 27.7 | 31 |
| — | the imperial arch (→ the Tidemark) | east wall | gate | 340, 196 | 125 | 16.3 | 137 · 15.6 | 19 |
| — | the Canal Gate (→ Saltmere: shut) | south wall | gate | 196, 350 | 116 | 15.2 | 123 · 14.0 | 18 |
| — | the breach (→ the quay) | north wall | gate | 196, 60 | 150 | 19.6 | 162 · 18.4 | 23 |

(A gate's walk is to the tile just inside it, `inside`; its exit zone, `exit`, is 12–20 tiles out on its road.)

**The rules the layout keeps** (level-design-rules §1–§2, as they apply to a city; `checkLayout()` tests the first
eight, the visibility and pathing tools the rest):

1. The walls hold at least 3 × the proposal's area.
2. The five services, once each, **each in a quarter of its own, none in the Basin**, every two doors 60+ tiles apart.
3. Every service door within **15 s stated** of the arrival.
4. **A door is on its building's +x or +y face** (the camera looks from the south-east), on open ground, with an open
   way straight out to its street within 8 tiles.
5. Nothing stands on a street but the Basin, the coach stand and the quay; every place inside the walls (the quay
   beyond the breach) and in its quarter.
6. Each gate on its own wall where a grid street meets it; one gate a land.
7. Every signpost in its quarter and on its street; every stand-in station off every door (2+ tiles), outside every
   footprint, 3+ tiles from the next.
8. The street graph joins every door (`walkTiles` finite).
9. **Tall at the back, low in front:** the blocks in front of the Basin and of every service door are one storey or roofless
   (`BLOCK_FILL` `low`, `shell`); the Great Beacon (10 storeys) north-west, straight up the screen from the Basin; the
   Palace Rooms (4) and the Lamphall (3) in the back half. *tool*: `visibility.mjs solmere` (§13 C2): every door, every
   station and the step inside each gate at least half in view.
10. **Walled where it's drawn** (§1.2): the walls on `wallCells`, the buildings on their footprints, the breach open
    only to the quay. *tool*: `pathing.mjs solmere`.
11. **Plaques at the town's heights:** each service's plaque over its own door at its `SIGN_TOP` height (temple 23.5,
    tavern 15.1, shop 13.4, smith 11.1, inn 18.7), so a service's sign reads the same in the city as in every town.

## 4. How a spread service works

The owner's ask is that the services aren't in one square. So in the city a service is a place you go to, and the hub
bar is how you get there.

- **The hub bar, in the city:** shown everywhere inside the walls (not only at `world.hub`), the same five buttons in
  the same order as every town. A tap on a service:
  - **within reach** (6 tiles of its door, `CITY.reach`): its sheet opens, as in a town;
  - **out of reach:** the hero walks there along the streets, the compass's auto-walk (`goto` to its door, `near: 1`,
    `then: { type: 'visit', place }`), the button lit while walking and a line over the bar (*Walking to the Mint
    Forge · 16 s*, a draft); on arrival the sim takes the `visit` and says `visited`, and the sheet opens. A tap on the
    world or the stick cancels the walk (as now).
- **A tap on a building** (the renderer's `serviceAt`): opens it within reach; out of reach it walks there and opens it,
  as the bar does. The same for the other live places (§3's kinds `muster`, `exchange`, `archive`, `bowl`, `quay`,
  `coach`), each to its own sheet; a held place's sheet says what it's waiting for (*soon* rows, as the town menu's).
- **The sim validates reach, in the city only** (AGENTS.md rule 3: validate every command). A new pure module,
  `src/sim/city.js`, with two helpers every service check goes through:
  - `hasService(world, kind)`: the town has it (today's rule: towns, waystations, the city);
  - `atService(world, kind, p)`: `hasService` and, **if `world.city`**, the hero within `CITY.reach` of that service's
    door. **In every other town it's `hasService`**, so their behaviour doesn't change and the browser suite's *the
    square's menu the same in every town* still holds (the city isn't one of its towns).
  - Out of reach in the city, the refusal says where (*The Mint Forge is in the Mint*, drafts for the Script Desk).

  | Service | Commands that take `atService` | Where today |
  |---|---|---|
  | tavern | `boardAccept`, `boardTurnIn`, `hire`, `askAround`, `retrain`, `payWages` | `board.js` `inTown`; `heroes.js` `lacks('tavern')` |
  | temple | `respec`, `restyle`, `resurrect` | `heroes.js` `lacks('temple')` |
  | inn | `rest`, `dismiss`, `swap`, `release`, `expeditionSend` | `heroes.js` `lacks('inn')`; `expeditions.js` `inn` |
  | shop | `buy`, `buyScroll`, `sell`, `buyBack` | `smith.js` `lacks('shop')` |
  | smith | `upgrade`, `reforge` | `smith.js` `lacks('smith')` |
  | the coach stand | `coach` | `coach.js` (in the city: within reach of the coach stand) |

  The shop's daily stock (`smith.js` line 122) and the board's offers stay on `hasService` (when they're rolled
  mustn't depend on where you stand). `salvage` and `salvageCommons` are where they are today.
- **The `visit` command:** `{ type: 'visit', place }`, validated (the city; a place in `PLACES` with a door; the hero
  within `CITY.reach` of it); does nothing to state; emits `visited { place, kind, service }`. The UI opens the sheet on
  it. Elsewhere it does nothing.
- **Signposts** (`SIGNPOSTS`: one at the arrival and one at each quarter's crossing): a tap lists every live place and
  open gate with its walk from that signpost (`walkOf(door, [post.x, post.y]).byStreets`, rounded up to a second; static,
  so nothing is priced at tap time), a held place greyed; a tap on a row walks there and opens it.
- **The compass in the city** (`travel.js`, a `world.city` branch): rows for *the Basin* (not while you're in it), the
  five services (`place:<id>`), the Muster Yard, the Exchange, the coach stand, the Long Quay, and each gate
  (`gate:<id>`, greyed and saying why while its land is shut), nearest first. Priced from **one distance field** from
  the hero (as the dungeon branch does), never `findPath` a row: the city's grid is twice a town's. The tracked quest's
  row leads to the gate of the quest's land (`quests.js`: `gate:<id>` where a town has `road-out`).
- **The Lamphall's board** (`board.js`): a city-wide board posts the jobs of the open land whose band holds the hero's
  level (that land's `offersIn`), its postings `state.board.region` that land. Its sellswords are its own
  (`tavernRoster(seed, 'solmere', …)`, ids `solmere-<day>-<i>`).
- **The tavern's coach row** in the city says *at the coach stand by the Basin* and walks there.

## 5. Getting there

- **When:** with the Reach (`landOpen('reach')`, `ch2_the_last_office`). Before that no road reaches it.
- **The roads in:** every overland exit `to: 'solmere'` becomes **`to: 'city', arrive: <land>`**, always open (you're
  on that land, so it's open): the Reach's Solmere road (its *night shift* line goes), the Tidemark's, the Greenwood's
  and the Heights'. You come in at that land's gate (`arrivals.reach` inside the Quarry Gate, `greenwood` the Tithe
  Gate, `heights` the Sol Gate, `tidemark` the imperial arch).
- **The roads out:** each gate is an exit `{ to: 'overland', region: <land>, arrive: 'solmere', shut }` (the overlands'
  `solmere` arrivals exist); a gate whose land isn't open says its line (`landShut`, as every shut road does). The Canal
  Gate is `closed` (*Another day.*, as the Fens' north road already says); the breach leads only to the quay.
- **The crossroads goes:** the `solmere` command, the `crossroads` event, `solmereRoads()`, `ui/crossroads.js` and
  `regions.js` `SOLMERE` are removed (the city's `GATES` replace the last). You may go back the way you came.
- **The coach:** `COACH.solmere = { name: 'Solmere', land: 'reach', scene: 'city' }` (it opens with the Reach); its
  `go` sends a `scene: 'city'` stop to `travel('city', 'coach')`, the rest as now. `trip()` counts from `'solmere'`
  while `world.city`. `ROADS` gains `solmere`–`ashgate` 1, –`tollhaven` 2, –`rookstead` 2, –`frosthold` 2, –`thornwick` 3
  (the wall map's distances, the world-map proposal's hub). Every fare through Ashgate stays as it is (Ashgate's
  roads already ran through Solmere: 1 + 2 = 3); **two fares drop, Frosthold–Tollhaven and Frosthold–Rookstead, 60 → 40
  gold** (6 days by Ashgate, 4 through Solmere): GDD §10 says so, and `coach.test.mjs` pins every pair.
- **Reached:** standing in the city adds `'solmere'` to `state.reached` (`townReached { town: 'solmere' }`); the first
  visit is on foot, as for every town.
- **The Scroll:** works in the city: home to your land's town (`travel('town', 'default')`, `state.region` unchanged in
  the city: the land you came from).
- **Leaving:** by any way out, the companions are placed in formation at the arrival, as every `travel` places them.
- **Back from the Bowl, the Tower or a raid:** to where you stood (their `away`), as now.
- **Preview:** `?scene=city` (fresh, never saves), as the other scenes.

## 6. Companions hidden, only the hero shown

The proposal's §3, unchanged:

- **The sim:** the city's world carries **`solo: true`**. `battle.js` `atEase`, in a `solo` world, holds each companion
  on the hero's tile, still (`moving` false), no formation, no stroll. `state.party`, `MEMBER_KEYS` and the snapshot
  don't change. Hire, bench, dismiss, retrain, wages and a found companion's `talk` work as in a town.
- **The renderer:** `benched = (bout && bout.alone) || world.solo`, in the figures' pass, the overlay's bars and the
  shadows' casters (`renderer.js` near line 855).
- **No fights:** the city has no spawn points (`campsOf('solmere')` is empty), no road events (`road.js` is overland's),
  no enemies. A later square event shows heroes only (proposal §3.1).

## 7. The indicator, your HUD, other heroes

The proposal's §4–§5, unchanged but for the crowd's numbers:

- **The sigil chip** (A): a dark rounded chip under a hero's name, one 13 px class sigil a companion (`ui/classicons.js`
  paths; the shape carries the class, never colour alone), a double rim for a found companion; none drawn for a hero
  alone. Over your own hero too, with no name. Drawn in the overlay: no draws, no triangles. Cream on rgba(14,12,20,.86),
  13:1.
- **Your HUD:** your card as it is; the two companions' cards collapse to **two 70 px chips** (portrait, sigil,
  `FTR 30`, the name, the rank in words); a tap opens that member's sheet. The space goes to the service bar.
- **Other heroes' nameplates:** name, level, the chip; a title from what the sim has recorded (the Bowl's tier, the
  Wall's landing, a region boss down), if chosen. **The nearest 8** within 14 tiles get one; the rest on a tap.
- **Emotes:** Wave, Bow, Cheer, Sit, Point, Shrug, from the figures' clips (`bake.json`, `models.mjs`), a one-word chip
  over the name for 2 s. Presentation only: no command, no state.
- **The inspect sheet** (a tap on a hero, figure and nameplate together ≥ 44 × 56): name, title, class and level; the
  company (class, level, rank, a found one by name); worn gear by slot as rarity words with the colour beside, +N; the
  Bowl's tier, the Wall's landing. **Invite** (seats that stand-in in your Party Up raid, §8), **Whisper** (refused for
  a stand-in: *Stand-ins don't read their letters*, a draft), **Wave**.
- **The Here channel** in the chat dock: the stand-ins' lines (offline), headed by name, level and the chip's
  abbreviations (`CLASSES.abbr`), each marked *stand-in*.

## 8. The stand-ins, sized for the city

The proposal's §6, with the numbers the bigger city needs:

| | The proposal (28,160 tiles²) | **This plan (87,000 tiles²)** |
|---|---|---|
| In the city at the busiest part (day) | 24 | **48** (0.55 a thousand tiles², 0.85 in the proposal: the quarters are quieter than the square) |
| Dawn · dusk · night | — · — · 6 round the square | **30 · 36 · 18** |
| Round the Basin and the Muster Yard at once | 14 | **≤ 18** within 24 tiles of the Basin (test) |
| Drawn at once | 20 | **20**, the nearest within 24 tiles; past that a dot on the minimap |
| Nameplates | 8 within 14 tiles | **8** within 14 tiles |
| Shadows | — | only within 14 tiles (performance option 7) |
| The roster | 42 names | **72** (the proposal's 42 and 30 more, checked the same way: copy-review §8 rule 1, the deny list) |
| Level band | 15–75 | **19–75**, most 19–40 (the city opens with the Reach) |

- **Where it runs:** `src/sim/standins.js`, pure, its own stream (`STREAM.STANDINS` in `rng.js`), **a pure function of
  the game's constant seed and the slot's clock** (`state.t`): who's in town for each part of the day (`npcs.js`
  `partOf`), each one's routine (stations from `STATIONS`, 20 s to 4 min at each), and **where each stands at `t`**, in
  closed form along the street graph (`solmere.js` `streetGraph`, shortest paths between stations cached when the city
  is built), at a stroll (7 tiles a second) with a little drift. `world.standins` is rebuilt each tick from `t`;
  **runtime only, never in the snapshot**, and nothing in it reads the hero. They arrive by the coach stand or a gate
  at their part's start and leave the same way at its end (never vanish in sight).
- **Walkers, not walls:** they never set `blocked`, never stand on a door tile (stations are 2+ tiles off), and keep
  apart on screen (`npcs.js` `apart`).
- **Lines:** one every 30–60 s city-wide, never two at once, a pure function of `t` (the speaker the stand-in at a
  station whose tag the line wants); `standinSays { id, line }` on the bus; the Here channel shows every line, the bubble
  (4 s) only over a drawn one. Lines are content (`content/standins.json`), a name the only thing filled in.
- **Reactive emotes** (a wave when you pass within 4 tiles) are the renderer's, seeded by the stand-in and the minute:
  presentation, not sim.
- **Fair play:** they grant nothing and take no command. **Invite** is the raid's existing seat: the `raid` command's
  `seats` may name `standin:<id>`, validated (in the roster, in town at `t`, within 8 tiles of the hero, its class); the
  seat is made exactly as `raid.js` `standIns` makes one (`RAID.grade`, the hero's level) with that stand-in's name, class
  and look. `STANDIN_NAMES` is replaced by the roster, so the raid and the city share one pool (and lose their canon
  clashes).
- **Honesty** (answer 1): the inspect sheet and the Here lines say *stand-in*; the first visit's card (a draft, the
  proposal's): *"Solmere's crowd is part stand-ins: heroes the Guild walks round the square until more companies come.
  Tap anyone to see who they are."*

## 9. Offline only

This build has no network in the city. The stand-ins are the same for every player (the game's seed, the slot's
clock); the Here channel holds their lines alone; Whisper is refused; Invite seats a stand-in as Party Up does. Nothing
in `src/net/` changes. The proposal's §7 stays the plan for the `CityRoom` when the server exists; its numbers scale
with this sheet's (answer 8).

## 10. Performance: the city at a town's cost

**The budget** is the busiest scene we ship: **Thornwick's square with 17 people, 429 draws and 725,000 triangles a
frame, 22 fps on the owner's phone at dusk** (performance-options.md). In the city a hero is one figure, not three, and
what's on screen is ~25 × 55 tiles, about 1.6 % of the walls; so the city's frame costs a town's **if what's off screen
isn't drawn**. That's the work.

**The level's size.** Luminati holds a level to 128 units a side (`convert.js` `MAX_TILES` 256 of ours); the city's
scene is 380 × 380. **C2 starts with a spike** that decides between:

1. **One level, its limit raised for the city:** Luminati's `LevelFormat` `MAX_SIZE` tagged to 192 units at build
   (`tools/render3d/build.mjs`, as the luminati-port-plan §5 remedy 2), `MAX_TILES` 384 **for the city only** (every
   other map's crop unchanged, so nothing else moves). First choice: one world, no seams.
2. **Four sectors** if (1) misses a gate: 256 × 256 crops (NW, NE, SW, SE) overlapping by 132 tiles, the one round the
   hero built and the next built ahead (`hybrid.js`'s ahead-build, `AHEAD_S`), swapped as the hero crosses an overlap's
   middle with 20 tiles' hysteresis. The sim's world stays one; the overlay and taps don't know.

**Whichever it is, what's drawn is what's near:**

| What | How | Why |
|---|---|---|
| Buildings, shells, columns, braziers, rubble, the kit | merged or instanced **per 64 × 64-tile cell** (~36 cells), each with its own bounds and `frustumCulled` on | a whole-map instanced mesh with `frustumCulled = false` (as `world.js` makes the gates, the water, the lamp chain) would draw every instance everywhere |
| The ground and ground cover | Luminati's `SpatialSplit` on the terrain; ground cover per cell | the grass ground alone is 156,000 triangles in Thornwick |
| People | a bounding sphere from each figure's root (option 8); the nearest 20 heroes drawn; shadows only within 14 tiles (option 7); the far band 14–24 tiles as sprites if a gate is missed (option 9) | figures are `frustumCulled = false` today |
| Lamps | `LightPool`'s nearest 12 (High) or 3 (Low), as now | the city's braziers would be hundreds |
| The Beacon | one model, always drawn (it's the skyline) | |

**The gates** (C2 and C5 don't close until each holds; a before and an after on one machine):

| Measure | Tool | Held to |
|---|---|---|
| draws, triangles at the Basin, day, 48 stand-ins | `figperf.mjs --query scene=city&dev&standins=48` | **≤ 429 draws, ≤ 725,000 triangles** (Thornwick's square) |
| the same at 8, 16, 24 stand-ins, and at each service's door | `figperf.mjs` | each ≤ the Basin's |
| memory: Thornwick → the Reach → the city → back, 3 times | `memwalk.mjs` (taught the city) | the city's peak ≤ the Vale overland's walk's + 25 %; no growth a cycle |
| the city's level build | `memwalk.mjs` / hybrid's timing | ≤ 1.5 × the Vale overland's |
| the phone | the owner's Frame test at the Basin at dusk, Low | **≥ 22 fps** (Thornwick's) · **met** 2026-12-12: Low 33–36 fps, High 23–26 (art-critic-pass-solmere.md, round 2) |
| the sim's build | `test/city.test.mjs` | `createOutdoor(seed, 'city')` ≤ 300 ms in node |

If a gate is missed: the far band as sprites, then the drawn cap 20 → 14, then the day's 48 → 36.

### 10a. C2's spike: one level (2026-12-02)

**Decided: one level, the whole scene, 190 × 190 of Luminati's units** (380 of our tiles: `convert.js` `CITY_TILES`;
Luminati's `LevelFormat` `MAX_SIZE` tagged 128 → 192 at build, `tools/render3d/vite.config.mjs`; `MAX_TILES` stays 256
for every other map). Not sectors.

Measured in the game on Luminati (Chromium, SwiftShader, 390 × 844 at DPR 1, this box; draws and triangles counted at the
WebGL context, every pass, as `figperf.mjs`; memory the browser's PSS, every process, as `memwalk.mjs`; the build
`hybrid.js`'s `timing.load`). The stand-ins were the city as the sim builds it (C1's world) converted two ways: **A**,
every walled cell raised as terrain (the lower bound: no buildings); **B**, a Luminati house of two storeys on every lot
of every block, 550 of them (an upper bound: Luminati's houses are four to eight times the kit's triangles). Each whole,
and each as a **sector**: the 128-unit crop round the Basin a four-sector plan would build. (The stand-ins' loads ran two
at a time: their build times are each other's company, the as-built rows alone.)

| | Level | Build (ms) | PSS settled → in play (MB) | At the Basin: draws · triangles |
|---|---|---|---|---|
| Thornwick, the square (the budget) | 88 × 68 | 6,098 | 677 → 1,034 | **426 · 722,529** |
| the Vale overland | 128 × 128 | 7,068 | 836 → 871 | 414 · 921,960 |
| A, whole | 190 × 190 | 11,771* | 738 → 827 | 182 · 916,983 |
| A, a sector | 128 × 128 | 8,729* | 612 → 703 | 169 · 867,713 |
| B, whole | 190 × 190 | 19,001* | 1,030 → 1,079 | 265 · 1,398,897 |
| B, a sector | 128 × 128 | 16,044* | 869 → 1,018 | 271 · 1,424,733 |
| **as built (C2)**, whole | 190 × 190 | 6,771–9,115 | 875–915 → 934–995 | **303 · 603,391** |

\* two loads at once.

- **A frame costs the same whole or in sectors** (182 against 169 draws, 917k against 868k triangles): Luminati's
  big-level batching culls what's off screen either way. What a frame costs is what's in view, and that's the converter's.
- **Memory:** the whole level is 126–161 MB over one sector; but a sector plan keeps two built at a seam (the one you're in
  and the next, built ahead: hybrid.js's `AHEAD_S`, or a 9–16 s build at the seam), 2 × 612–869 MB, more than one whole
  level. **No seam, no hitch.**
- **What it cost to get the frame down** (both in the as-built row): Luminati batches a big level's terrain in 48-unit
  pieces of up to 48,000 triangles, each drawn whole if any of it is in view, and a tile's top is 32 triangles: stand-in A
  drew 917k triangles of bare ground. The city's level asks for 16-unit pieces (`environment.batching`, read by a second
  tag on `World.js`; no other level has one): 917k → 575k. And the kit merged by cell (§10's table) with one material a
  texture family (the parts' colours in their vertices) and one depth-only shadow proxy a cell (Luminati's own
  `makeShadowOnly`): the city's buildings 104 + 124 shadow draws → 57 + 11.

**The sim's own cost:** a 193,600-cell grid (twice a town's) is three `Uint8Array`s, ~580 KB. Walks: `findPath`'s budget
is 60,000 nodes for a tap, 80,000 for the compass; **the test walks to every door from every arrival and signpost and
counts nodes**; where one runs out, the city's `walkTo` goes by street-graph legs (`solmere.js` `streetGraph`, a
leg a street), never a bigger budget in the tick.

## 11. The save: v61

**SAVE_VERSION 60 → 61, no migration.** (The proposal said v59; the game has moved on to v60.)
- `scene` gains the value **`'city'`** (`core.js` `curScene`, saved as `scene`): restored, `createOutdoor(seed, 'city')`
  builds the city and the hero stands where saved. An older build reading `'city'` would build an overland under a city
  position, so it must refuse: the bump does it (an older build refuses a newer version).
- `state.reached` may hold **`'solmere'`** (a string in the Set it is; `coach.js` `reachedOf` keeps it once `COACH`
  has it).
- `state.region` in the city is the land you came from (no new field).
- **Nothing else:** stand-ins, signposts, `world.solo` and reach are runtime; the first-visit card is the UI's
  (`localStorage`, as every first-open card).
- A v60 save loads as it is. test/city.test.mjs: a save made in the city round-trips; a v60 save loads; the
  v61 payload is refused by a build at 60 (a fixture).

## 12. Every new id

**Scene and world**

| id | What |
|---|---|
| scene `'city'` | the city's scene value (saved); `createOutdoor(seed, 'city')` → `buildCity` |
| `world.kind` `'town'` | the city is a town to every town rule (services, hire, board, plaques, the hub bar) |
| `world.city` `'solmere'` | what makes it the city: reach, the always-on bar, the compass's rows, the coach's `from` |
| `world.solo` `true` | companions held on the hero, not drawn (§6) |
| `world.region` `'solmere'` | its sellswords' roster, the renderer's look; never a `LandId` (`state.region` stays the land) |
| `world.standins` | runtime, never saved (§8) |
| arrivals | `default`, `coach` (the arrival), `reach`, `greenwood`, `heights`, `tidemark` (inside each land's gate) |
| coach stop `'solmere'` | `COACH.solmere`, `state.reached`; `ROADS` rows (§5) |

**The layout** (`src/sim/solmere.js`, the one source): quarters `basin`, `beacon`, `palace`, `mint`, `canal`,
`archive`, `aqueduct`, `empty`; gates `quarry_gate` (reach), `tithe_gate` (greenwood), `sol_gate` (heights), `arch`
(tidemark), `canal_gate` (shut), `breach` (the quay); streets `via`, `aqueduct`, `cardo`, `n110`, `n150`, `s250`,
`s300`, `w100`, `w150`, `e250`, `e300`, `quay`, `quarry_road`, `tithe_road`, `shore_road`, `brine_road`, `canal_road`;
signposts `basin`, `beacon`, `palace`, `mint`, `canal`, `archive`, `aqueduct`; stations `rim0`–`rim7`, `post1`–`post6`,
`board`, `palace_steps`, `forge_door`, `notices`, `coach`, `hospice_door`, `chandlery_door`, `archive_steps`,
`bowl_office`, `quay_end`, `aqueduct_end`.

**Places** (`PLACES`; the five keep the town's service kinds, so every sheet and command is the town's):

| id | Name (plaque) | Kind | Service | Opens |
|---|---|---|---|---|
| `lamphall` | The Lamphall | service | `tavern` | the tavern's sheet |
| `hospice` | The Grey Sisters' Hospice | service | `temple` | the temple's sheet |
| `chandlery` | The Guild's Chandlery | service | `shop` | the shop's sheet |
| `palace_rooms` | The Palace Rooms | service | `inn` | the inn's sheet |
| `mint_forge` | The Mint Forge | service | `smith` | the smith's sheet |
| `muster_yard` | the Muster Yard | `muster` | | Party Up (`ui/partyup.js`), as ☰ opens it |
| `exchange` | the Exchange | `exchange` | | the notices: the Bowl's slate, the Wall, the raid groups (read-only links to their views) |
| `grand_archive` | the Grand Archive | `archive` | | the Chronicle, as the temple's row opens it |
| `bowl_office` | the Bowl's office | `bowl` | | the Bowl's sheet (`ui/bowl.js`), as ☰ |
| `long_quay` | the Long Quay | `quay` | | the Mere Tower's sheet (`ui/tower.js`, `towerGo`), as ☰ |
| `coach_stand` | the coach stand | `coach` | | the coach list (the World map's) |
| `old_treasury` | the Old Treasury | `treasury` | | held: *soon* |
| `signal_office` | the Signal Office | `signal` | | held: *soon* |
| `aqueduct_street` | Aqueduct Street | `aqueduct` | | held: *soon* |
| `highmarch_quarter`, `league_quarter`, `charter_quarter`, `clans_close` | the embassies | `embassy` | | held: *opens with that land's renown* |
| `dry_basin`, `great_beacon` | landmarks | `landmark` | | nothing |

**Sim**

| id | What |
|---|---|
| `src/sim/city.js` | `hasService`, `atService`, `placeAt`; the city's rules that aren't layout |
| `outdoor.js` `buildCity(seed)` | the world from `solmere.js`; `createOutdoor(seed, 'city')` |
| command `visit { place }` | reach-checked, no state; event `visited { place, kind, service }` |
| `src/sim/standins.js` | `rosterOf`, `inTownAt(t)`, `standinsAt(t)`, `lineAt(t)`; `STANDIN_SEED` (a constant) |
| `STREAM.STANDINS` `0x57a1` | `rng.js` |
| event `standinSays { id, line }` | the Here channel and the bubble |
| raid seat `standin:<id>` | `raid` command `seats` (§8) |
| compass rows | `place:<id>`, `gate:<id>`, `basin` |
| dev | `?dev&standins=N` (localhost: the stand-ins held at N, for figperf) |

**Content and art**

| id | What |
|---|---|
| `content/standins.json` + `content/schema/standins.schema.json` | `roster` (72: `id`, `name`, `cls`, `home` land, `band` [lo, hi], `manner`: `early`, `bowl`, `raider`, `sitter`; its `company`: classes, ranks, found ids), `lines` (40+: `id`, `where`: a station tag or `any`, `when`: `dawn`/`day`/`dusk`/`night`/`ring`/none, `text`) |
| kit pieces `solmere_*` | `solmere_tenement_1`–`4`, `solmere_shell_1`–`3`, `solmere_low_1`–`3`, `solmere_column`, `solmere_curtain`, `solmere_curtainy`, `solmere_tower`, `solmere_gatehouse`, `solmere_gatehousey`, `solmere_arch`, `solmere_breach`, `solmere_beacon`, `solmere_basin`, `solmere_aqueduct`, `solmere_quay`, `solmere_punt`, `solmere_coach`, `solmere_signpost`, `solmere_musterpost`, and the places: `solmere_lamphall`, `solmere_hospice`, `solmere_chandlery`, `solmere_palace`, `solmere_mint`, `solmere_exchange`, `solmere_treasury`, `solmere_signal`, `solmere_archive`, `solmere_bowloffice`, `solmere_embassy_1`–`2` |
| `docs/img/towns/minimap-solmere.png` + `.json`, `assets/maps/` | the city's minimap (`tools/worldmap/minimap.mjs`) |
| first-open card `city` | `content/firststeps.json` (the honesty card) |

**People:** no talking NPCs in this build. Reserved for later (canon, no files): `aldo_pennick` (the Master of the Roll,
the Lamphall), `wenna_pike` (the quay), `ma_gorrie` (the Bowl's office).

## 13. The steps

| Step | Owner | What | Files | Tests | Docs | Size | State |
|---|---|---|---|---|---|---|---|
| C0 | this sheet | Canon (world doc v1.89), this plan, the layout as data and its drawing | `docs/emberfall-world.md`, `docs/solmere-plan.md`, `src/sim/solmere.js`, `tools/worldmap/solmere.mjs`, `docs/img/towns/solmere-plan.jpg`, `AGENTS.md`, `docs/README.md` | `checkLayout()` (the drawing runs it: every rule holds) | | S | **Done** (2026-12-02) |
| C1 | sim | **The city scene and its rules:** `buildCity` from `solmere.js` (walls on `wallCells`, gates, the breach, the quay, streets, the square, blocks filled by `BLOCK_FILL`, places, plaques at `SIGN_TOP`, exits, arrivals); scene `'city'`; overland exits `to: 'city'`; the crossroads removed; `COACH.solmere` and its `ROADS`; `reached`; **v61**; `city.js` reach wired into heroes, smith, board, expeditions and coach; `visit`; the compass's city rows (one distance field); the Scroll in the city; the Lamphall's board and roster; `world.solo` in `atEase`; `?scene=city` | `src/sim/outdoor.js`, `src/sim/city.js` (new), `core.js`, `coach.js`, `regions.js`, `travel.js`, `quests.js`, `heroes.js`, `smith.js`, `board.js`, `expeditions.js`, `battle.js`, `src/persist/save.js`, `src/types.d.ts`, `src/main.js` (the scene param) | **`test/city.test.mjs`** (new): `checkLayout()` empty; every door, station, signpost and gate reachable by the sim's pathing from every arrival, **each walk at `PLAYER_SPEED` within its `budget`** and its `findPath` within its node budget; reach: each command in §4's table refused out of reach in the city and taken in reach, and unchanged in Thornwick and Saltmere; `visit`; companions held on the hero and back in formation at every way out; hire in the city; the gates open with their lands and say their lines; the coach (Solmere a stop once reached, the two fares); the Scroll; save round-trip at v61, a v60 save loads; no camps or enemies; the build ≤ 300 ms. Rewritten: the crossroads parts of `heights-open`, `greenwood-open`, `tidemark-open`, `reach-heights`, `root-granary`, `worldmap`; `coach.test` every pair. Smoke's replay hash unchanged | GDD **v1.175**: §17 *Solmere* (the city: its quarters, reach, no fights, companions hidden), §10 (the coach's roads and the two fares), §12 (the city offline); AGENTS.md (`?scene=city`) | L | **Done** (2026-12-02; as built: §13a) |
| C2 | art | **The city drawn:** the spike (one level at 192 units vs four sectors, §10), the converter's city branch with per-cell batching, the `solmere_*` kit (tenements, shells, columns, the Beacon, the Basin, the walls in the empire's pale stone, the arch, the breach, the aqueduct, the quay and the punt, the coach, the places), flagstones with weeds, the Mere and its mud, braziers by night; `benched` widened to `world.solo`; figures culled by a root sphere; the minimap | `src/render3d/convert.js`, `tools/render3d/world.js` → `node tools/render3d/build.mjs` (never edit `src/vendor`), `src/render3d/hybrid.js`, `src/render/renderer.js`, `tools/actor-lab/buildkit.js`, `tools/actor-lab/town.json` (+ `bake-env.cjs` where baked), `tools/worldmap/minimap.mjs`, `tools/capture/visibility.mjs` and `pathing.mjs` and `memwalk.mjs` (the city as a map) | `visibility.mjs solmere`: every door, station and gate step ≥ 50 % seen; `pathing.mjs solmere`: drawn = walked; `test/pathing.test.mjs` the city; §10's gates (figperf, memwalk, build time); the browser suite: Luminati lined up with the HUD in the city (≤ 2 px); a rig sheet of the Basin at dawn, day, dusk and night and each service's door | luminati-port-plan.md (the limit's decision), performance-options.md (the city's numbers), an art critic pass doc | L | **Done, but the figures' gate** (2026-12-02; as built: §13c) |
| C3 | UI + content | **Getting about:** the hub bar in the city (shown everywhere, walk-and-open, the walking line), building taps that walk, the place sheets (§12's *Opens*), the signposts, the collapsed party chips and the chip over your hero, `ui/crossroads.js` deleted, the World map's Solmere (a pin you can walk and a coach stop), the first-visit card, every new line (refusals, shut gates, sheets, signposts) through copy-voice.md | `src/ui/townmenu.js`, `src/ui/citymenu.js` (new: places and signposts), `src/ui/party.js`, `src/ui/compass.js`, `src/ui/worldmap.js`, `src/ui/wallmap.js`, `src/main.js`, `content/firststeps.json` | browser: the bar walks to each of the five and opens it there; a building tapped far off walks and opens; a signpost lists every place with its walk; *the square's menu the same in every town* still passes; chips 70 px, targets ≥ 44 px; text ≥ 11 px | GDD §13 (the city's HUD) | M | **Done** (2026-12-02; as built: §13b; the chip over your hero is C5's, in the overlay) |
| C4 | sim + content | **The stand-ins:** `standins.js` (pure of seed and `t`, routines on the street graph, its own stream), `world.standins`, `standinSays`, Invite's seat, `STANDIN_NAMES` replaced by the roster, `?dev&standins=N`; the roster (72) and the lines (40+) for the Script Desk | `src/sim/standins.js` (new), `src/sim/rng.js`, `src/sim/raid.js`, `src/sim/core.js`, `content/standins.json`, `content/schema/standins.schema.json`, `tools/content/validate.mjs` | **`test/standins.test.mjs`**: the same seed and `t`, the same crowd; **a session in the city replays to the same end hash with the stand-ins on and off**; never in a battle, never in the snapshot, never on a door tile or a blocked one; counts 30 / 48 / 36 / 18 by part; ≤ 18 within 24 tiles of the Basin; a line every 30–60 s, never two at once; Invite's seat validated (in town, in reach, its class) and made as any stand-in; names against `content/npcs`, `battle.js` bosses, `party.js` `NAMES`, `content/arena.json`, `content/creation.json` and the world doc | GDD §17 (stand-ins), §18 (Invite); copy-review §4 (the raid's names fixed) | M | **Done** (2026-12-02) |
| C5 | UI + art | **Other heroes:** drawn as `world.allies` are, the LOD bands and the cap of 20; nameplates (8), chips, emotes and their clips; the inspect sheet (Invite, Whisper refused, Wave); the Here channel | `src/render/renderer.js` (overlay chips, nameplates, LOD), `src/ui/inspect.js` (new), `src/ui/chatdock.js`, `src/ui/partyup.js`, `tools/actor-lab/bake.json`, `tools/actor-lab/models.mjs` (the emote clips) → `assets/models/` | figperf at 8, 16, 24, 48 (§10); the owner's phone Frame test; browser: a tap on a stand-in opens its sheet, Invite seats it, Whisper says why; smoke's replay hash | GDD §12, §13 | M | **Done, but the phone** (2026-12-02; as built: §13d) |
| C6 | all | **Measured and signed off:** §10's gates on this box and the owner's phone, visibility and pathing clean, a 10-minute rig capture at each part of the day (how many in view, moving, lines a minute: one every 30–60 s), the proposal's steps 1–5 marked Implemented with file pointers, this sheet's states filled | `tools/capture/rig.mjs` shots, the docs | | this sheet, solmere-city-proposal.md, performance-options.md | S | |

### 13a. C1 as built (2026-12-02)

**Files:** `src/sim/city.js` (new: the rules and the API, documented at its top), `src/sim/outdoor.js` (`buildCity`,
`CITY_SEED`; the four overland roads now `{ to: 'city', arrive: <land> }`), `src/sim/core.js` (scene `'city'`, `visit`,
the coach's `go`, the Scroll, `townReached`; the `solmere` command, the `crossroads` event and `solmereRoads` removed),
`src/sim/regions.js` (`SOLMERE` removed), `src/sim/coach.js` (`COACH.solmere`, its `ROADS`, `fromOf`, the coach stand's
reach), `src/sim/travel.js` (the city branch: `cityDestinations`, and the overland's `land:solmere` row for a `to: 'city'`
exit), `src/sim/quests.js` (the quest row out by its land's gate, a board job back to the Lamphall), `heroes.js`,
`smith.js`, `board.js` (`cityBoardLand`), `expeditions.js` (every service check through `city.js`), `battle.js`
(`world.solo` in `atEase` and `placeCompanions`), `src/sim/path.js` (an optional `stats` that counts nodes; nothing else
changes), `src/persist/save.js` (v61), `src/types.d.ts`, `src/main.js` (the comment: `?scene=city` already worked),
`test/city.test.mjs` (14 tests), `test/fixtures/city.mjs` (`intoCity`, `outBy`), and the six suites rewritten: the
crossroads parts of `heights-open`, `greenwood-open`, `tidemark-open`, `reach-heights`, `root-granary`, and `worldmap`
(plus `tools/worldmap/minimap.mjs`: a `to: 'city'` exit is the `solmere` pin, so the shipped JSON is unchanged);
`coach.test` pins every pair; `save.test` 61.

**The world for C2 and C3** (fields listed at the top of `city.js`): `world.kind 'town'`, `world.city 'solmere'`,
`world.solo true`, `world.region 'solmere'`, `world.services` (the five: `{ kind, id: place id, name, place, x, y, door }`),
`world.labels` (the five plaques at `SIGN_TOP`, at the door), `world.places` (every `PLACES` entry with `x, y` its door's
middle), `world.cityGates` (not `world.gates`: that name is a floor's gates), `world.signposts` (each with `rows`: every
place and gate with its walk in whole seconds, static, `signpostRows`), `world.hub` (the Basin's square: the town camera
and the hub bar's square), `world.exits` (each gate's road, `gate` its id), `world.arrivals` (`default`, `coach`, `reach`,
`greenwood`, `heights`, `tidemark`), `world.standins` (`[]`: C4 fills it in `core.js` tick, where a comment marks the
place). No `structs`, no props: the kit is drawn on the sim's tiles. Helpers: `hasService`, `atService`, `serviceRefusal`,
`placeAt(world, x, y)` (the place whose door you stand by: the bar's lit button), `placeFor(kind)`, `placeById`, `farLine`,
`gateFor(land)`, `inBasin`, `LISTED`, `SIGNPOST_ROWS`, `CITY_REACH`. Command `visit { place }` → event `visited { place,
kind, service }` (refused out of reach with `farLine`); `coach` within 6 tiles of the coach stand; compass rows `basin`,
`place:<id>` (with `then: visit`), `road-out` (the gate of the land you came from), `gate:<id>` (`off` while shut); event
`townReached { town: 'solmere' }`.

**The tiles** (what C2 draws, `pathing.mjs` holds it to): the streets and the Basin's square flagstones, the quay's deck,
the roads out dirt; every block solid but the yards (the Muster Yard) and the green (the Clans' Close); each place's
footprint solid (the Dry Basin a round, r 10) but the Muster Yard and the quay; a **forecourt** open in front of each door
(its whole face, from the face out to the street's flagstones; the Muster Yard's door ± 4), a 6-tile ring round the coach
stand, and the 3 × 3 round each signpost (they stand in the blocks' corners); the walls four tiles thick on whole cells,
open at each gate as a town gate is (8 tiles) and the breach's 20; outside the walls only the roads, the quay and the
streets' flagstone ends at the gates. 30,941 open tiles in the 440² grid.

**Measured** (node, this box): the city builds in 55–140 ms (Thornwick 100 ms); a tick in the city 0.013 ms. Walks by the
sim's own path from the arrival, at 8.8 tiles a second, driven through the compass and `visit`: the Lamphall 14.1 s, the
Palace Rooms 13.6, the Mint Forge 14.2, the Chandlery 11.3, the Hospice 10.4, the Muster Yard 7.0, the Exchange 9.3, the
coach stand 1.3, the Long Quay 22.9 (each under its budget); the Sol Gate's exit 28.6 s by the path's length. **Pathfinding:**
every walk from every arrival and signpost to every door, station, signpost and gate exit: **at most 22,332 nodes**
(the Palace signpost to the Quarry Gate's exit), against `findPath`'s 60,000 for a tap; a tap on a solid block anywhere
(unreachable) exhausts the city at 46,522 nodes, 134 ms (a town's: 27,766, 248 ms). **No fallback needed**: no budget
raised, the street-graph legs not built, no other scene's walks changed. The compass prices its rows from one BFS field
(8 ms, cached for the tile). The smoke test's replay hash is unchanged (`89684d101ebaea3f`, as at HEAD).

**Where this sheet was off, and what was done:**
- The signposts aren't on their streets: each stands one or two tiles inside a block's corner (`checkLayout` allows 3 of
  slack), on solid fill; the build opens the 3 × 3 round each.
- The streets' flagstones run a few tiles past the walls at their ends (a road's round cap): outside the walls only those at
  the gates are reached, the rest are walled off by the wall itself; C2 may clip them.
- The city is the same on every slot's seed (`CITY_SEED`): the plan didn't say, but a shared city wants it (§9).
- `world.gates` was taken (a dungeon floor's gates): the city's are `world.cityGates`.
- The shop in Solmere keeps its own shelves (`state.shops.solmere`: a new key in the map v29 already saves, restored
  because `COACH` has the stop); §11's "nothing else" misses it. No migration.
- `hire` and `askAround` refused silently in a town without a tavern; in the city out of reach they now say where.
- The Mint Forge's door faces east, away from the Basin: its walk (14.2 s) is longer than its *stated* 11.2 s, within
  its budget.
- The Heights have no board of their own (as before): a hero past the Greenwood's band sees the Greenwood's jobs at the
  Lamphall.
- `ui/crossroads.js` and its import in `main.js` stay for C3 to delete: the sim never emits `crossroads` now and ignores a
  `solmere` command. The World map's wall map (`ui/wallmap.js` `PLACES`) has no `solmere` place yet; `worldmap.js` skips a
  stop with none, and `test/worldmap.test.mjs` skips the city's stop until C3 places its pin.

### 13b. C3 as built (2026-12-02)

**Files:** `src/ui/citymenu.js` (new: the signposts' boards and the place sheets; pure helpers `visitWalk`, `gateWalk`,
`signpostList`, `signpostAt`, `nearestSignpost`), `src/ui/townmenu.js` (the bar in the city), `src/ui/compass.js` (Every
place; the walk chip's seconds), `src/ui/party.js` (the chips), `src/ui/worldmap.js` and `src/ui/wallmap.js` (Solmere's
pin and stop), `src/ui/journal.js` (`chronicle()`, the Archive's row), `src/main.js` (the city menu, the signpost tap, a
tap ending a walk, the first-visit card; the crossroads gone), `content/city.json` + `content/schema/city.schema.json`
(new), `content/firststeps.json` (`city`), `tools/worldmap/draw.mjs` (`SOL` is `PLACES.solmere`, the same point: the
map unchanged); `src/ui/crossroads.js` **deleted**. Tests: `test/citymenu.test.mjs` (new, 4), `test/worldmap.test.mjs`
(the city's stop un-skipped: on the Mere's shore, in no land's square), `test/firststeps.test.mjs` (`city`), the browser
suite's 15d3 (two checks). No sim change.

- **The hub bar** (`townmenu.js`): in the city it's up everywhere inside the walls (`world.city`), the same five buttons in
  the same order. A service you're at (`city.js atService`) opens at once; one you aren't at sends the compass's own walk
  (`goto` to its door, `near: 1`, `then: { type: 'visit', place }`, `citymenu.js visitWalk`), its button lit
  (`.walking`, `aria-pressed`) and the walk chip saying *Walking to the Mint Forge · 14 s* (the path left at the hero's
  8.8 tiles a second); on `visited` the sheet opens (the wage line's Hire view too, once there). A tap on the world
  (`main.js`: `cancelWalk` first, in the city) or the stick ends the walk and the light. A service's sheet closes when you
  walk out of its reach, so a far service is never shown open; the sim refuses its commands there anyway, saying where.
  The tavern's coach row says *at the coach stand by the Basin* and walks there. Every other town: unchanged (the
  browser suite's *same menu in every town* passes).
- **Building taps** go through the same `open`: `main.js` already sends a tapped service to `townMenu.open` while the bar
  is up, so in the city a far building walks and opens. The other places' buildings need the renderer's hit-test
  (`serviceAt` knows the five): left to C2/C5; their signposts and the compass reach them.
- **Signposts** (`citymenu.js`): a tap on a post's tile, or on the tiles its post stands up over on screen (`signpostAt`:
  up to 4 tiles north-west of its foot, never two posts' at once), or the compass's first row in the city, **Every place in
  Solmere** (the nearest post's boards), opens a sheet of every place with a door and every gate with a road: the live
  places, the held ones (*shut for now*), the gates (*to the Cinder Reach · 20 s*; a shut land's greyed, *the road is
  shut*; the Canal Gate *another day*), each with its quarter and its walk from that post (`SIGNPOST_ROWS`: static). A row
  walks there (a place: `visitWalk`; a gate: `gateWalk`, to its road's exit) and the place's sheet opens on arrival.
  Rows 48 px, words ≥ 11 px.
- **The place sheets** (`content/city.json`, on `visited` for a place that isn't a service): what it is, and its rows:
  the Muster Yard *Party Up*; the Exchange *the Bowl's slate* (the Bowl), *the raid groups* (Party Up) and *the Wall* (a
  notice: your best wave at the Mere Tower, nothing to open); the Grand Archive *the Chronicle* (the Journal's tab); the
  Bowl's office *the Bowl*; the Long Quay *Wenna's punt* (`towerGo`, greyed under the Tower's level); the coach stand *the
  Guild's coach* (the World map). The held places (the Old Treasury, the Signal Office, Aqueduct Street, the four
  embassies) say what they are and a held line (*Letters, later.*). A sheet goes when you walk off its door.
- **The party** (`party.js`): in the city the two companions are **70 px chips** beside your card (its stat row folded):
  portrait, the class sigil (`classicons.js`, 13 px), *FTR 30*, the name, the rank in words (*◆ Lamp*, *slain*); a tap opens
  that member's sheet. Full cards again at any way out.
- **The World map:** `wallmap.js PLACES.solmere` [600, 1150] (draw.mjs's ring-wall), so the coach's Solmere stop is
  pinned (lit once reached, *you are here* in the city); the stop's card counts from the city (`coach.js fromOf`); in the
  city the land tab's town isn't *you are here*, and *to Solmere* is. Fog rules unchanged. (No progress rail: it was
  removed, 2026-11-24.)
- **The first-visit card** (`firstOpen('city')`, `content/firststeps.json`), once a slot, when the city is drawn and the
  bar up, ringing the bar: the services are spread, the bar walks you, your company is with you unseen, and *Solmere's
  crowd is part stand-ins* (answer 1).
- **Measured** (browser, manual clock, the arrival): the bar's Smith to the Mint Forge's sheet in 15 s of game time; the
  Basin's signpost to the Muster Yard's sheet in 7 s.

The order: C1 first (the others read its world); C2 and C3 together once C1's world builds; C4 after C1; C5 after C2 and
C4; C6 last.

### 13c. C2 as built (2026-12-02)

**The spike** (§10a): one level, the whole scene, 190 × 190 units; Luminati's `MAX_SIZE` tagged 128 → 192 and the city's
terrain batched in 16-unit pieces (`environment.batching`), both in `tools/render3d/vite.config.mjs`.

**Files:** `src/render3d/convert.js` (`city()`: the ground in the empire's flags `ϙ`, the walls `Ϙ` raised on the sim's
cells, the blocks' dust `ϛ`, the Mere and its mud, the roads out fenced; every block cut into lots on the tiles the sim
walls, each piece the tallest its ground allows (`clearOf`: a ray up 30° from any open tile in a street's middle, a man's
waist and feet left in view), the places on their footprints (a held one lowered by its own subjects' rays,
`clearOfSubjects`), the parapet, towers, gatehouses, the arch, the breach, the Basin, the Beacon, the aqueduct, the
quay's posts and the punt, the coach stand, the signposts, the Via's colonnade; 50 braziers on walled cells in the ruins,
round the square and inside the gates; the services' door lamps by night; `CITY_TILES`, `CITY_BATCHING`, the legend's
three Solmere letters), `tools/actor-lab/buildkit.js` (the `solmere` style and `SOL`, one shared set of materials; the
kit's builders; a piece fitted inside its footprint), `tools/actor-lab/town.json` (`solmere`: 37 pieces, `nofoot`, the
places with their `size`), `tools/render3d/world.js` (`buildCity`: the pieces merged by 64-tile cell, one material a
texture family with the parts' colours in their vertices, one depth-only shadow proxy a cell (`makeShadowOnly`); the
`sol_*` textures; `LAND_NIGHTS.solmere`, the city's light: a dusty gold day a step down, an amber dusk pulled off
Luminati's brick red, a smoky blue-grey night; no town atlas fetched), `src/render3d/hybrid.js` (the places' boxes for a
tap on a building, `serviceAt`; no level next door built ahead from the city), `src/render/renderer.js` (`benched` and
the auras with `world.solo`; no town atlas fetched for the city), the tools (`visibility.mjs` and `pathing.mjs`: the map
`solmere`; `memwalk.mjs --city`; `figperf.mjs --city --allies N`; `rig.mjs solmere`), `test/pathing.test.mjs` (the city:
the level within the tag, its raised cells and every kit piece on walled tiles), `test/town.test.mjs` (the city's kit set
skipped: it's no land's town). The bundle rebuilt.

**Checks (this box, Chromium on SwiftShader, 390 × 844):**

| | Result |
|---|---|
| `visibility.mjs solmere` | **57 subjects** (every door, every stand-in station, every signpost, the step inside each gate), **0 under 50 %** (13 before the heights were held to their ground) |
| `pathing.mjs solmere` | reach 30,214 tiles; through 58 (the seven signposts and the border's trees past the road-out exits), over 0, sunk 0, invisible 121 (the quay's sides, the shore road's corner); **walks: 45 goals, 42,489 samples, 0 on drawn solid, 0 cut, grid diff 0** |
| build (hybrid `timing.load`) | 6.8–9.1 s (the Vale overland 7.1 s: ≤ 1.5 ×) |
| `memwalk.mjs --city`, 3 cycles | walk peak **1,536 MB** (the Vale walk on the same box 1,551 MB: the gate ≤ +25 %); growth a cycle after the first 29 MB (the Vale walk's 44) |
| `figperf.mjs --city`, no figures | the Basin **268 draws · 597,309 triangles**; the Lamphall 230 · 550k; the Palace Rooms 194 · 511k; the Mint Forge 187 · 537k; the Chandlery 187 · 516k; the Hospice 199 · 561k (Thornwick's square on the same run: 428 · 722,081) |
| `figperf.mjs --city --allies 24` | the Basin **556 · 888,693** (31 figures drawn: 24 hero copies in full kit, the crowd's 7); the doors 475–518 · 802k–852k: **over the budget** (429 · 725k): each figure ~12 draws and ~12k triangles with its shadow |
| alignment (`probe`, five points round the arrival) | 0.5–2.6 px off (Thornwick 0.3–2.0 on the same probe) |
| `test/pathing.test.mjs`, `npm run check` | pass |

**The sheet:** [img/towns/solmere-built.jpg](img/towns/solmere-built.jpg) (`rig.mjs solmere`: the arrival at dawn, day,
dusk and night; the Basin; the five services' doors; the Muster Yard; the Quarry Gate from inside; the Long Quay).

**Left:** (1) **the figures' gate is C5's**: the world leaves 161 draws and 128k triangles under the budget at the Basin,
about 13 figures in full kit; the 20 drawn and 24 measured need §10's levers (shadows within 14 tiles, the far band as
sprites, the cap 20 → 14) and the stand-ins drawn (the renderer doesn't draw `world.standins` yet); the roots' bounding
spheres (option 8) too. (2) The minimap's background (`minimap.mjs`, `minimap-solmere.png`): the minimap draws the sim's
grid meanwhile. (3) The browser suite's alignment check in the city, and an art critic pass doc. (4) The phone: the Frame
test at the Basin at dusk on Low. (5) `bake-env.cjs` would bake the `solmere` set as cards if run whole (they're `nofoot`
and unused: the city draws its kit in 3D only, `?landmarks=` doesn't reach it).

**The art pass (2026-12-07; [art-critic-pass-solmere.md](./art-critic-pass-solmere.md)).** The owner: *"Solmere buildings
arent as good as other town buildings.. except for the ruins, the buildings should be much better quality".* The kit
rebuilt at the people's scale (a ground storey 3.1 units, an upper 2.6, doors 2.2: C2's were 2.2 and 1.8) on a facade
grammar (`buildkit.js` `solRange`: shopfronts and awnings, string courses, pediments, arched heads, balconies, shutters,
cornices, balustrades, hips, domes) as six kinds of lot piece in variants (`court`, `house`, `insula`, `palazzo`,
`market`, `garden`) and every place its own; the C2 tenements, workshops and stalls gone (the shells and the yard walls
kept for the ruins). The lots' choice is C2's rule held a third of a lot at a time: `convert.js` city measures, for every
tile, the run back along the camera's ray to the nearest street and the nearest subject (and, new, the four tiles out
from each service's door), and stands the tallest piece whose every third clears it (`allows`, the pieces' heights in
`src/render3d/cityheights.js`, written by `tools/actor-lab/solmere-heights.mjs`), laid swapped where its dressed face
fronts an east street. Rule 9 above is held by that measure, not by `BLOCK_FILL`'s `low` (a `low` block takes a palazzo or
an insula only where nobody stands behind it: 8 of its 83 lots). The lots now: 35 palazzi, 26 insulae, 36 houses, 50
courts, 19 markets, 15 gardens, and 90 shells and 59 yard walls (the empty quarters, and a lot in twelve elsewhere left
fallen); before: 74 tenements, 28 one-storey pieces, 123 shells, 105 yard walls. No place stands squashed now (the
Exchange was 0.5 of its height, the League's 0.36). Scores and the gates' numbers: the critic doc.

**The art pass, round 2 (2026-12-12; [art-critic-pass-solmere.md](./art-critic-pass-solmere.md#round-2-the-light-the-facade-the-hospice-the-edges)).**
Round 1's still-open 1–4. The city's day its own (`world.js` `LAND_NIGHTS.solmere.noon`: the sky's fill, the bounce, the
sun and the haze toward dust and honey by the day's share; the grade's day saturation 1.15, was 0.85; exposure 0.62): the
day shots' mean saturation 0.15–0.38 → 0.23–0.43 (median 0.245 → 0.296), their warmth (R − B) +1 → +16, dusk and night as they were. Every window set into
its wall (`buildkit.js` `reveal`), smoke from 88 chimneys and the Mint's stacks (`world.js` `puffCity`: one burst pool, a
draw), the city's shadow pass the masses alone (the casters 328k → 204k triangles). The Hospice rebuilt round its door
(the chapel and dome in its frame, the wards' open arcades). The 934 walled cells no lot fits in the lived-in quarters a
dressed plinth (`ϟ`) with a piece on it each under its cell's ray (`nook`: herbs, pots, goods, wells, shrines, trees,
lamps; 741 of them); the ruined blocks' 9 still rubble. Scores 7.8 → 8.0; the gates: at most 348 draws and 694k
triangles (≤ 429 · 725k), the GPU's high 394 → 398 MB, pathing and visibility as before.

### 13d. C5 as built (2026-12-02)

**Files:** `src/render/others.js` (new, pure: the bands, the plates, the chip, the line heads, the wave as you pass),
`src/render/renderer.js` (the stand-ins drawn, their plates, your chip, the emotes' chips, a line over a head, the
city's minimap, `standinAt`, `placeAt`, `wave`, `say`, `others`; the townsfolk's walkers gone from the city), `src/ui/inspect.js`
(new: the sheet), `src/ui/standinwords.js` (new: the words, `sayText`), `src/ui/chatdock.js` (the Here channel; a line of
another channel now hidden as it should be: `.ev`'s display outranked `[hidden]`, so the news showed in every tab),
`src/ui/partyup.js` (`invite`: a named seat, let go with ×), `src/ui/classicons.js` (`classSvg`), `src/main.js` (the taps,
the words, the bubble), `src/render3d/hybrid.js` (a figure's band to Luminati; `placeAt`: every place's building),
`tools/render3d/world.js` → the bundle (the far band as sprites without a shadow or a blob, a model out of the shadow pass,
every figure culled by a sphere from its root: performance option 8; and the critic's two, below), `src/sim/core.js`
(`standinHero`, `standinInvite`: reads for the sheet and the world, no state), `content/standins.json` + schema (`sheet`:
the sheet's, the emotes' and the Here channel's words), `tools/worldmap/minimap.mjs` (`--only`; the city) →
`assets/maps/minimap-solmere.png` + `.json`, `tools/capture/figperf.mjs` (`--standins N`, `--pack N`), tests
(`test/others.test.mjs`, 6; the browser suite's 15d4 and 15d5), AGENTS.md, GDD v1.176.

**What's drawn** (`others.js OTHERS`, nearest the hero first, a band kept 1.5 tiles past its edge so walkers don't flick):

| | |
|---|---|
| a model with its shadow | the nearest **4**, within 14 tiles |
| a model, no shadow | the next **2** (6 models in all), within 24 |
| a sprite (the far band) | the rest of the **20** drawn, within 24: its class's atlas, one draw, no shadow or blob, lifted a little (its baked shading read a step darker than the models) |
| nothing | past 20 or 24 tiles: a dot on the minimap (the city's own map now, a 140-tile window round you) |
| culled | any figure whose root's sphere (2.6 units, × a big one's size) is out of the view: not posed, not drawn (every scene's, not only the city's) |

A stand-in's body is drawn in its own look and kit, each piece **without its rarity's or the smith's glow**: a lit piece
keeps materials of its own that the figure's build can't merge (`gear.js lookOn`, `figure.js compact`), and a Hardened
stand-in in Fine +1 kit stood as 39 meshes (78 draws with its shadow) against 16 so. The sheet gives the rarity in words.

**Nameplates and the chip** (overlay, laid out with the names, `overlayfit.js`): the nearest 8 drawn and on screen within 14
tiles, *Tess Ovington · 24* (11 px serif, cream on a dark edge) with the chip under it (13 px sigils on rgba(14,12,20,.86), a
found companion double-rimmed); whole to 12 tiles, a little fainter to 14. Your chip over your head, no name, laid out first.
*Stand-in* is never on a plate: it's on the sheet and the Here lines (answer 1).

**Emotes:** the bake has no wave clip (`assets/models/cast.json`: idle, walk, the attacks, hit, death, fidget, look, sit), so
an emote plays the figures' own gesture (fidget; look for a shrug or a point) and its word over the name for two seconds
(*waves*, content's). The sim's emotes (`standins.js`), a wave as you pass within 4 tiles (a third of the minutes, seeded by
the stand-in and the minute: `wavesAt`), and your Wave from the sheet, which it returns 0.7 s later. No command, no state.

**The sheet** (a tap on a figure, a thumb wide and 68 px tall, or on its plate): *Solmere · a hero* and the *stand-in* tag,
the name, the class sigil, class and level; its company (sigil, class, level, ◆ rank; a found one by name); what it wears by
slot (the item, the rarity's word with its colour beside it, +N); **Invite** (says why not yet in its small print when
`standinInvite` would refuse: *Walk over to Tess Ovington first*; else Party Up opens with it in a seat, the sim checking at
Set out), **Wave**, **Whisper** (*Stand-ins don't read their letters.*). Buttons 53 px, the × 44.

**Here** (the chat dock's new tab): each `standinSays` as a player's line: *08:22 Isaura Tey 25 · ROG CLR stand-in: seat
open for a cleric…*, text only; a first note says what the channel is. The same line in a speech box over the speaker's head
for 4 s when it's drawn (one at a time, as the sim says them).

**The C2 and C3 leftovers:** a tap on any place's building opens its sheet at its door or walks there (an open place, the
Muster Yard or the quay, by a box round its door, so a tap in the yard still walks); the city's minimap; the alignment check
in the city (**1.6 px at the arrival, 0.4 on the Via**, within the 2: C2 measured 0.5–2.6 on its own five points round the arrival;
nothing changed for it); the dawn toned (art-final-fixes.md, *Solmere's dawn*: magenta 25.1 → 14.7, in the lands' 9–20).
The critic's carried-over light was fixed in the same bundle (art-final-fixes.md, *light carried over*).

**Measured** (`figperf.mjs --city`, this box, Chromium on SwiftShader, 390 × 844 at DPR 1, by day, the weather held clear;
`--standins N` the real crowd held at N, the clock at the busiest moment of the day's part round each spot (the most of the
crowd within 24 tiles); `--pack 20` the cap's worst case, 20 of the roster stood 3–22 tiles round the hero every tick.
Draws and triangles a frame at the WebGL context, every pass; in brackets the crowd drawn as models + sprites). **The gate:
≤ 429 draws, ≤ 725,000 triangles** (Thornwick's square):

| stand-ins | Basin | Lamphall | Palace Rooms | Mint Forge | Chandlery | Hospice |
|---|---|---|---|---|---|---|
| none (no stand-ins) | 200 · 531k | 200 · 518k | 194 · 511k | 187 · 537k | 187 · 516k | 199 · 561k |
| 8 | 200 · 531k (1+0) | 278 · 543k (2+0) | 242 · 524k (1+0) | 247 · 561k (2+0) | 235 · 529k (1+0) | 241 · 586k (2+0) |
| 16 | 241 · 547k (1+0) | 289 · 553k (3+0) | 224 · 525k (1+0) | 250 · 578k (4+0) | 228 · 538k (2+0) | 241 · 586k (2+0) |
| 24 | 246 · 573k (3+0) | 232 · 546k (3+0) | 224 · 525k (1+0) | 277 · 578k (3+0) | 209 · 534k (2+0) | 259 · 584k (2+0) |
| 48 | 256 · 562k (5+1) | 307 · 551k (3+0) | 265 · 545k (3+0) | 238 · 570k (3+0) | 275 · 553k (3+0) | 277 · 586k (2+0) |
| --pack 20 (the cap, every tick) | 326 · 593k (6+12) | 328 · 580k (6+14) | 322 · 573k (6+14) | 315 · 599k (6+14) | 315 · 578k (6+14) | 327 · 623k (6+14) |
| frame, median ms (none → 48 → pack) | 317 → 400 → 417 | 367 → 433 → 433 | 383 → 417 → 467 | 383 → 433 → 467 | 417 → 483 → 500 | 400 → 433 → 467 |

- **Every count at every spot is within the gate:** at most **328 draws** and **623k triangles** (the Hospice with the cap
  packed round you), 101 draws and 102k triangles under. The busiest the real crowd gets round any of the six spots is 7
  within 24 tiles (48 in town); the pack is the worst a crowd can be, 20 drawn.
- **The empty city is 200 draws at the Basin, not C2's 268:** the townsfolk's walkers (`renderer.js crowdOf`, Thornwick's
  passers-by) were drawn in the city too; Solmere's crowd is its stand-ins (§2: no Solmere people), so they're gone from it.
- **What a stand-in costs** (the pack against the empty city): a model ~11 draws and ~10k triangles, about twice the draws
  with its shadow; a sprite one draw. C2's estimate (12 draws a figure) was the party's own look; a Hardened stand-in in Fine +1 kit
  stood as 39 meshes until its body was drawn without the kit's glow (above). Hence 6 models, 4 with shadows: the pack
  with 8 models and 8 shadows, the glow on, measured **467 draws** at the Basin, over.
- **Frame times** (the median, ms) rose 5–20 % from none to the pack, but this box was carrying the browser suite and
  another agent's captures through the later runs: read the phone (below), not these.
- **The sphere's cull** (option 8) culled nothing at these spots (the crowd on screen is the crowd within 24 tiles); it pays
  on the big overlands and floors, unmeasured here.

**Left:** (1) **the phone:** the owner's Frame test at the Basin at dusk on Low, with the crowd (the gate's last row). (2) A
wave clip of its own (`bake.json`, `models.mjs`: KayKit's Cheer, re-baked) if the fidget reads poorly as a wave. (3) The
lit kit on the crowd: merging a piece's lit parts in `compact` would let strangers glow as your own kit does, for ~9 draws
more a figure. (4) The minimap's window is fixed at 140 tiles; a tap on it opens nothing.

## 14. Open risks

1. **Luminati's level limit.** The city is 380 tiles a side and a level holds 256 today: nothing draws the city whole
   until C2's spike picks one big level or four sectors. A sector swap is a hitch at a seam; a big level is memory and
   build time on the phone (the owner's relaunch on a map change, memwalk.mjs's reason to exist).
2. **The frame.** Three times a town's ground and buildings fit the budget only if off-screen work is culled; today's
   whole-map instanced meshes and unculled figures would put the whole city in every frame (§10).
3. **The walks.** Services are 12–17 s by the streets and the gates up to 28 s: three times the area costs time. The
   hub bar's walk-and-open, the signposts and the coach at the Basin carry it. If the owner finds it a chore, the levers
   are the arrival's place and the blocks' cut-throughs, not a teleport (the proposal: walking past people is the
   point).
4. **Pathfinding at this size.** `findPath`'s node budgets were set for towns; a walk across the city may run out. The
   test counts; the fallback is street-graph legs.
5. **Two coach fares drop** (Frosthold–Tollhaven, Frosthold–Rookstead, 60 → 40 gold). Small, but an economy change:
   GDD §10 and the coach test record it.
6. **Tests rewritten:** six suites drive the crossroads today; C1 rewrites their Solmere parts to walk through the city.
7. **The raid's stand-in names change** with the shared roster: a recorded session with a raid in it would replay to a
   different name (names aren't in the hash's state if the raid isn't saved mid-run; C4 checks the smoke hash).
8. **The Lamphall's board** posts the band's land's jobs, not your own land's: a hero at 25 standing in the city sees the
   Reach's, which is right, but a hero who came in from the Tidemark under-levelled sees the Reach's too.
9. **Honesty copy** is the owner's call already made (answer 1); the lines and the card still go through the Script Desk
   before they ship.
