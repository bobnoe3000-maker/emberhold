# The Heights: plan and build sheet (Act VI, 61–75)

*2026-11-30 · **Plan of record**, built step by step (§5). The owner: "Go with your recommendations, start the
Heights". Canon: [emberfall-world.md](./emberfall-world.md) §3.4 (v1.84); design: [emberfall-gdd.md](./emberfall-gdd.md)
v1.170; the shape and the questions answered: [new-dungeons-plan.md](./new-dungeons-plan.md) (§4.1, §4.2, §4.5, §7,
§8). The Greenwood's plan ([greenwood-plan.md](./greenwood-plan.md)) is the model, step for step.*

## 1. The owner's answers

From [new-dungeons-plan.md](./new-dungeons-plan.md) §8, answered 2026-11-28 ("Go with your recommendations") and
confirmed 2026-11-30:

| # | Question | Answer |
|---|---|---|
| 2 | The Glass Keep's door | **The Praetory's second floor.** The "no door" rumour is dropped. |
| 5 | The Stair's boss | **The Cult's rearguard**, with the cornice. |
| 6 | The Praetory's first floor | **The guard-lamp's fight**, brought down with Brother Cobb's key. |
| 7 | The Stair's way on | **Steps cut up the rock.** The floor's name and the map read up, not down. |

The open recommendations carried with "Go with your recommendations": the order is the climb's (H1 → H6, then the
Ember Throne); the Stair first.

## 2. What's there already

- **The land** (`LANDS.heights`, GDD v1.148): the overland, Frosthold, the Frozen Hospice as a place, the coach, the
  First Pilgrim at the Lip at half past every hour. It opens at Act V's end (`ch5_paid_in_full`, v1.167); a company
  that has stood in Frosthold keeps it.
- **Three parked prototypes** on no land: `pilgrims_stair` (the `pass` kit, one floor, base 62, the Redhand's
  family), `praetory` (the `frostkeep` look, base 70, the siege family) and `glass_keep` (the palace kit, warm and gilt,
  base 71).
- **Canon people with no figure or Ink yet:** Prior Anselm, Sister Hild, Brother Cobb, the Glass Legate.

## 3. The build sheet: ids

**The sites** (`sim/sites.js`):

| id | Name | Levels | Floors (kits) | Families | Bosses |
|---|---|---|---|---|---|
| `pilgrims_stair` | The Pilgrims' Stair | 61–64 | the Lower Stair (`pass`, `gully`); the Upper Stair (`pass`, `gully`) | `stair`, `upper` | floor 2 `rearguard` |
| `soulcracks` | The Soulcracks | 65–68 | the Split (`glasscrack`, `pass` at the rim); the Deep Crack (`glasscrack`) (§4b) | `split`, `deep` | floor 2 `glass_prior` |
| `praetory` | The Praetory | 69–72 | the Guard House (`frostkeep`); the Glass Keep (`palace`, frozen) | `praetory`, `glasskeep` | floor 1 `guard_lamp`, floor 2 `glass_legate` |
| `hospice_charnel` | The Hospice Charnel | 75 (secret) | one (`ossuary`, frozen) | (H5) | none: its keepsake |

`glass_keep` stays parked as a prototype id; its plan becomes the Praetory's floor 2 at H4.

**Foe kinds** (`battle.js`; each `like` an existing kind for its numbers; an actor each, `renderer.js` `ENEMY_ACTOR`):

| kind | What | Like | Art |
|---|---|---|---|
| `revenant` | a frost revenant: the Ashbound in rime | the skeleton warrior | the skeleton, frosted |
| `snowwolf` | a snow-wolf, in packs | the wolf | the quadruped, a white coat |
| `inner_priest` | the Cult's inner circle: a ranged caster | the furnace-priest | the furnace-priest, recoloured |
| `zealot` | a Cult zealot, the elite | the cultist brute | a cultist, recoloured |
| (H4) `praetorian` | the Empress's bound guard | the legion elite | Highmarch's legion, rimed |
| (H3) `glasstouched` | a pilgrim fused with the crater's glass | new | the Heights' one new silhouette |

**Families:** `stair` (revenant, snowwolf · inner_priest · elite zealot); `upper` (revenant, zealot · inner_priest ·
elite zealot).

**Bosses** (`battle.js` `BOSSES`):

| id | Name | Mechanic | Heirloom |
|---|---|---|---|
| `rearguard` | the Cult's rearguard (his name: the story's, to the world doc) | `cornice` | the story's (its id reported) |
| (H4) `guard_lamp` | the guard-lamp | `standing` | (H4) |
| (H4) `glass_legate` | the Glass Legate | `attention` | (H4) |

**People** (`content/npcs`):
- `prior_anselm`: Frosthold's chapel; gives *The Frozen Hospice*, and later the Soulcracks' chapter.
- `sister_hild`: the Frozen Hospice's infirmary, out on the land (`afield`, as Thane Ivo); gives *The Pilgrims'
  Stair*.
- (H4) `brother_cobb`: the Praetory's keys.

**The story** (`quests.js`, `content/quests`, Ink):

| id | Title | Levels | Giver | Done when |
|---|---|---|---|---|
| `ch6_the_frozen_hospice` | The Frozen Hospice | 60–62 | Prior Anselm | the Cult's camp in the Hospice's yard is broken (a spawn point, `hospice_yard`, 61); Sister Hild |
| `ch6_the_pilgrims_stair` | The Pilgrims' Stair | 62–64 | Sister Hild | into the Upper Stair; the rearguard falls |

## 4. What H2 builds: the Pilgrims' Stair (61–64)

**The site:** `pilgrims_stair` un-parked: base 61, `perFloor: 2`, two floors, `span: 4`, `plan: true`, `band: true`,
families `['stair', 'upper']`, `bosses: { 2: 'rearguard' }`, `dress: ['pass']`, and **`climb: true`**: its floors
go up, not down (Q7). Everywhere a floor's number, its way on or a prompt says "down", a climbing site says "up": the
floor counts up, the way-on prompt says *Climb*, the minimap marks the way on as up, and the renderer draws the way on
as steps cut up the rock. Its door on the Heights' overland is the Frozen Hospice's north-east gate (`HEIGHTS.hospice`),
the Stair climbing north from it.

**Floor 1, the Lower Stair** (61–62): the prototype as it stands, made a band floor.

| id | Name | Role | lv | Change |
|---|---|---|---|---|
| (as built) | The Stair Foot | entrance | 0 | none |
| (as built) | The First Turn | room | 0 | its foes the Stair's own (`stair`), not the Redhand |
| (as built) | The Wayside Shrine | offshoot | 1 | a level up |
| (as built) | The Red Gully | room | 0 | none |
| (as built) | The Cloud Ledge | descent | 1 | `end` becomes `descent`; the way on is the cut steps up the rock |

**Floor 2, the Upper Stair** (63–64), on the `pass` kit:

| id | Name | Role | lv | Dressing |
|---|---|---|---|---|
| `the_switchbacks` | The Switchbacks | entrance | 2 | `cut_stair` (the way back down), `prayer_posts`, `cairns` |
| `the_bell_ledge` | The Bell Ledge | room | 2 | `bell_post`, `prayer_posts`, `pass_cargo`; **the Redhand turn here** |
| `the_pilgrims_cache` | The Pilgrims' Cache | offshoot | 3 | (`gully` kit) `pass_cargo`, `chest` |
| `the_long_bridge` | The Long Bridge | room | 2 | `ice_crystals`, `cairns`; the crevasse crossed on rope and plank (`bridge: 'cloud'`, as floor 1's) |
| `the_last_ledge` | The Last Ledge | end | 3 | `cornice` (the ledge's edge over the drop), `pines`, `wayside_shrine`; boss `rearguard` |

New props: `bell_post` (the pilgrims' bell on its post), `cut_stair` (steps cut up the rock: the way on up on floor 1,
the way back down on floor 2), `cornice` (the snow lip along the Last Ledge's open edge). The rest are the `pass` kit's.

**The Redhand on the Bell Ledge:** two of the Redhand's crossbows fight beside the party while it holds the Bell
Ledge (allies, as the stand's at Brine Cross and the moot's), under Nan Ruddock's word. If Brannoc is in the party he
has a line there. Once the room's waves are done they stay, holding the Stair behind.

**The boss** `rearguard`: an inner-circle priest, `like` the inner priest, grander; escort revenant and zealot.
Mechanic **`cornice`**: every 11 s two stretches of the Last Ledge's open edge are marked (told 2 s, `bossCornice`
with `coming` and the stretches), then they give way: anyone standing on one is knocked down 1.5 s and takes a hit; the
snow goes over the drop. Tuned to the boss contract (`boss.mjs pilgrims_stair 64`).

**The chapters:**
- *The Frozen Hospice* (Prior Anselm): to the Frozen Hospice; the Cult's camp in its yard (`hospice_yard`: zealots
  and an inner priest at 61, the vessel's dray among them) broken; then Sister Hild.
- *The Pilgrims' Stair* (Sister Hild): up into the Upper Stair; the rearguard falls. Lucan is gone on up to the
  Throne; the Ember Throne is the plan after H6.

**Balance:** the contract at 63 (`smoke-test.mjs`); `roomlv.mjs` at 63 and 66 before and after; `boss.mjs`;
`pace.mjs pilgrims_stair`; par.

**The art:**
- the four foes (revenant, snow-wolf, inner priest, zealot), the rearguard, Prior Anselm, Sister Hild;
- the `bell_post`, `cut_stair` and `cornice` pieces;
- the climb drawn up: the cut steps as the way on, the floor-2 Switchbacks turning up the rock face;
- the cornice's mark and its collapse;
- critic rounds on the Stage and in the real rooms.

### The story as built (H2)

- **Prior Anselm** (`content/npcs/prior_anselm.json`, `anselm.ink`, hub `anselm_hub`, flag `met_anselm`; look
  `npc_prior_anselm`): at the Monastery Chapel's door. He speaks for the house, *we*, never *I* (his one device). Knots
  `anselm_hospice_offer` / `_active`, `anselm_after` (once `boss_rearguard`), and three about the house, the Stair and the
  Bell Ledge's bell. His first meet speaks to Act V's end: the Cult up the Sol with a crate, the carts after, most of them
  gone up the Stair. A company that kept the Heights from before Act V finds the chapter locked, and he says the Stair is
  quiet.
- **Sister Hild** (`sister_hild.json`, `hild.ink`, hub `hild_hub`, flag `met_hild`, reads `with_brannoc`; look
  `npc_sister_hild`; `afield` at the Hospice, place "the Frozen Hospice"): of the house, not the Grey Sisters. She looks
  at your feet first and says what's wrong with them (her device). Knots `hild_hospice_wait`, `hild_hospice_turnin`,
  `hild_stair_offer` / `_active` / `_turnin`, `hild_lucan`, `hild_hospice`, `hild_climb` (the cornice, told in-world).
- ***The Frozen Hospice*** (Anselm's, Hild's to take in; step `yard`, camp `hospice_yard`): who went up. The Kindler
  ("a man in a plain coat, very civil") and the crate, the carts' dead billed as charcoal, and Lucan up the road on foot,
  no sword, to tell someone no, taken up between two zealots.
- ***The Pilgrims' Stair*** (Hild's; steps `upper` (reach 2), `rearguard`): **Deacon Sumner**, the Cult's rearguard,
  on the Last Ledge. His heirloom **the Kindler's Note** (id `the_kindlers_note`, a charm): *"'Friend, someone must hold
  the Stair.' He had folded it very small."* Hild's turn-in sends the company to Anselm (H3's chapter).
- **The Redhand turn** (battle.js `redhandTurn`, flag `redhand_turned`): the banner *Nan Ruddock's crossbows turn* ·
  *"Contract's broken. Face up the Stair, lads."*; with Brannoc in the company, after it, *Brannoc: "Excuse me staring.
  They never did that when I was in."*; the waves done, *The Redhand hold the Stair behind you* · *"First job we ever
  did for free. Don't tell anyone."* Nan's own `kellsrest.ink` `nan_stair` answers once the flag is set, wherever she
  stands.
- **The cornice's line** (renderer `bossLine.cornice`): `['cracks the cornice', 'the marked snow goes over the drop: get
  back from the edge']`.
- **The Journal** (`story.json`): leads `hospice`, `stair`, `rearguard`; `leadsTitle.heights`; `end.heights` ("The
  Pilgrims' Stair is done"). Act V's end card already ends "The Pale Heights are open." **The site's words:**
  `content/sites/pilgrims_stair.json` (61–64, two floors; no `shut`, as no open site has one).
- The creation pool's *Anselm* and *Hilde* (Sisters' wards) became *Aelred* and *Edyth* (copy-review §8 rule 1).

### The sim as built (H2)

- **The site** (`sites.js`): as the sheet, the entry moved to the end of `SITES` so the bands read in order; `climb:
  true`. `climbs(id)` and `floorWords(id)` give every word for a floor and its way: the compass (`travel.js`: the way on
  *Climb* · "to floor 2", its icon the way-out stair; the way back *Steps down* · "to floor 1"; a last floor's hall "no
  way on up"), the HUD ("floor N", "climbed · floor 2", "went back down"), the slot and title cards, the World map's and
  the coach's "Go back down first" (`coach.js`, `worldmap.js`, `chatdock.js`), the quest compass's hall row. A climbing
  floor carries `world.climb` (the renderer's minimap mark reads it). Every other site's words are as they were.
- **The plan** (`plans.js`): floor 1 the prototype, the First Turn `stair`, the shrine and the Cloud Ledge a level up (the
  Red Gully, the shrine and the Cloud Ledge keep the Redhand for the Cult), the Cloud Ledge the descent; floor 2 the
  Mole's floor-2 shape room for room, the Long Bridge's hall from the Bell Ledge `bridge: 'cloud'`. The Bell Ledge
  carries `allies: 'redhand'` (`level.js` passes it to the room).
- **The cut steps:** `cut_stair` in the room the stairs stand in sets `look: 'cut_stair'` on the stairs' struct
  (`world.js`). Floor 1's way on (`stairsdown_0`) stands against the Cloud Ledge's back, as `stair_back` places it;
  floor 2's way back down is `stairsup_180`, a new side: the Switchbacks' open south edge (3 wide × 7 deep of its floor
  back from an edge with no floor past it, the north flight's footprint mirrored; keep-clear `stairZone` knows it).
- **New pieces:** `bell_post` (one, against the Bell Ledge's rock, a block behind it); `cornice` (the Last Ledge's south
  and east rows, `CORNICE_DEEP` 4 tiles in, every tile but a doorway's mouth; flat, stood on; built for §4.6). The pass's
  rock face (`convert.js` `rock`) is counted as built too (`dresslines.js`): first audited when the Stair was un-parked,
  54 runs on 6 floors, the mountain's blocks a tile apart behind each ledge.
- **The cornice** (`battle.js`): `CORNICE_S` 11, `CORNICE_WIND` 2, `CORNICE_N` 2, `CORNICE_LEN` 4, `CORNICE_NEAR` 4,
  `CORNICE_DOWN` 1.5, `CORNICE_HURT` 0.45 of max HP. Deacon Sumner keeps to his post on the cornice's outer row, the
  middle of the south edge, and shoots from it, so whoever closes on him stands on the snow. `bossCornice` { id, by, x,
  y, coming, wind, spans } then { …, landed, spans, tids }; a `tell` (kind `cornice`, a lane) each span. A member on a
  span is `knocked` (no step, no blow; the hero's stick held) and takes the hit. The AI steps off what it has seen.
- **The Redhand** (`battle.js` `ALLY_BANDS.redhand`, `roomAllies`, the stands' code made `joinAllies`): two rogues at
  the room's level, `steady`, the heavy crossbow (`rivals.js` `makeRival` takes a `weapon`), `actor: 'redhand_crossbow'`,
  `redhand: true`, beside the hero as the fight opens; `redhandTurn` { room, id, x, y, ids, first } once a floor's visit;
  `state.flags.redhand_turned` the first time (Nan's flag). Walked out of, they stay on the ledge (`world.posted`); no
  raid makes them.
- **The door** (`outdoor.js`): the Hospice's north-east gate north of the inn's east end, x 169–174, y 191–195; the
  north wall run 8 east to clear it; the arrival back at (177.5, 196.5); the scatter kept off it. The overland's track to
  the Lip never crosses it. `visibility.mjs heights`: 0 of 9 under half (the first place, south of the gate, was behind
  the inn, 0 %). `pathing.mjs heights`: drawn solid walked through 291 → 302, over 0 → 35 (the moved wall's west end and
  the stair foot's ground: the renderer's to match).
- **The camp** `hospice_yard` (`camps.js`): 61, zealot, inner priest, zealot, the dray (`cart`) at its fire, out past the
  court's east wall at (194, 226): clear of the door, the arrivals and the Soulcracks' arena.
- **People:** `prior_anselm` at Frosthold's temple spot; `sister_hild` `afield` at [149, 202] (west of the inn, on the court's open snow: at [156, 197] the inn hid her) once Act V is done;
  the quest compass leads a hand-in to someone out on the land (Hild, Ivo) to them. Journal leads `hospice`, `stair`,
  `rearguard` (`storystatus.js` `heightsLeads`). The hire pool's fighter *Hild* is *Hulda*.
- **Balance:** the contract at 63 passes before and after: the right party 15, 15 waves; a lone hero down at 12 s; the
  level-66 room beats the party in 47 s. The contract's sweep at 60–66 over six seeds and `roomlv.mjs` at 63 and 66
  (same level, three up, alone; two seeds) are the same to the wave before and after: the curve needs no step past 60
  (the level-66 room beat the party at 63 on 6 of 6, 82–252 s). On the Stair's own floors: the First Turn at 61 held 15
  waves, three up down at 230 s; the Long Bridge at 63 held 15, three up down at 67 s; the Bell Ledge with the Redhand
  held 21 at 63, and a three-up room 300 s (18 waves, the lowest 27 %): the two crossbows are worth a level or three
  there.
- **The boss** (`boss.mjs pilgrims_stair 64`, 12 seeds): `BOSS_TUNE` [1.37, 2.2]: won 11 of 12 in 134–165 s, the party's
  lowest 46–69 % (a median 61 %), the cornice 11–14 volleys a fight, from none to 13 of the company knocked down by them;
  the loss a wipe at 34 s with the escort up. At 2.4 it folds on 2 of 12; at his first 1.05 HP the fight ran 100–120 s and nobody fell under 55 %, whatever his blow. The hall
  holds or folds, as the Greenwood's do.
- **Pace** (`pace.mjs pilgrims_stair`, 3 seeds): 9.0–9.7 min, a median 9.1, 31 waves, no wipes; par [9, 14].

### The art as built (H2)

The rounds in full: [art-critic-pass-heights.md](./art-critic-pass-heights.md).
- **The figures** (`tools/actor-lab`, variants PS1–PS4, PSB1, N39, N40; baked; `renderer.js` `ENEMY_ACTOR`):
  - the frost revenant, the skeleton warrior rimed (frost-white bone, pale steel, ice on the shoulders, snow on the helm);
  - the snow-wolf (the wolf's quadruped, a white coat with a dark slate saddle and legs);
  - the inner priest (the furnace-priest in coal-red and gold under black bearskin, a stole, the censer);
  - the zealot (the Cultist's hood in coal-red, bearskin, the ember-edged brand);
  - Deacon Sumner (the inner priest grown grand, the iron crown tipped in embers, the great censer; 1.5× in his hall);
  - Prior Anselm and Sister Hild, with portraits and character-window figures.

  The inner circle's fur is black, not white: white over the coal-red read as Father Christmas.
- **The climb** (`convert.js` `stairs()`): the stairs with `look: 'cut_stair'` are steps cut in the pass's rock. The way
  on climbs a crag stood out of the cloud behind the Cloud Ledge. The way back (`stairsup_180`) goes down the
  Switchbacks' south face, our slabs (`world.js` `cutsteps`). Neither has an arch. A climbing site's minimap marks its
  way on with a gold up-arrow, and the title reads "floor N".
- **The pieces** (`world.js`):
  - `bellpost`: the bell on its post, our bronze;
  - the cornice's lip: instanced snow lumps along the Last Ledge's open edge, one a sim tile.
- **The cornice's effects:**
  - told: a red lane with a crack running along it, the lip shivering, glints (`skillfx.js`);
  - landed: the lip breaks away into the cloud with snow powder, and comes back after 6 s;
  - knocked: snow kicked up and the knockdown's stars.
- **The Redhand's turn:**
  - the story agent's banners, queued after the first wave's;
  - each crossbow's join flare;
  - the "hold the Stair" banner when the fight ends.
- **The door:** the stair foot over the exit's tiles (`convert.js` `stairFoot`), its east cheek the Hospice's wall. The
  Heights' Solmere way out is clear of Luminati's outer pines, and the wall map pins the door.
- **The audits:**
  - `visibility.mjs heights heights-town stair-f1 stair-f2`: 0 under half;
  - `pathing.mjs`: stair-f1 through 369, stair-f2 through 350, heights through 293, each with 0 walked over.

## 4b. What H3 builds: the Soulcracks (65–68)

*The owner, 2026-11-30: "Go with your recommendations, start H3". Everything below marked **(rec.)** is the
recommendation taken; the `glasscrack` kit is built without a reference from the owner (new-dungeons-plan.md §8's
note), on the `chasm` theme's stone, so a later reference changes its dressing, not its plan.*

**The site:** `soulcracks`: theme `chasm`, base 65, `perFloor: 2`, two floors, `span: 4`, `plan: true`,
`band: true`, families `['split', 'deep']`, `bosses: { 2: 'glass_prior' }`, `dress: ['glasscrack']` (floor 1's
entrance also `pass`, so the rim reads as of a piece with the Stair). It goes **down** (no `climb`). Its door on the
Heights' overland is at the end of the track to the Soulcracks' edge (≈ `[HEIGHTS.cracks[0] − 14, HEIGHTS.cracks[1] +
6]`), a cut down into the first split: clear of the `heights_cracks` camp's arena (186, 172), with nothing tall
south-east of the door or its arrival (the visibility rule).

**Floor 1, the Split** (65–66), `glasscrack` with the `pass` kit's ledges along the rim:

| id | Name | Role | lv | Dressing |
|---|---|---|---|---|
| `the_rim` | The Rim | entrance | 0 | `pass` ledges and cloud, `cairns`, `prayer_posts`; the way back up |
| `the_first_split` | The First Split | room | 0 | `glass_shelf`, `glass_spire` |
| `the_pilgrims_rest` | The Pilgrims' Rest | offshoot | 1 | `fused_pilgrim` (sitting where they rested), `chest` |
| `the_lantern_camp` | The Lantern Camp | room | 0 | `lantern_rack`, `light_seam` (dug out), `crates`; the Cult's lantern-bearers' camp |
| `the_narrows` | The Narrows | descent | 1 | `glass_spire`, `light_seam`; the way down |

**Floor 2, the Deep Crack** (67–68):

| id | Name | Role | lv | Dressing |
|---|---|---|---|---|
| `the_crack_floor` | The Crack Floor | entrance | 2 | `glass_shelf`; the way back up |
| `the_glass_garden` | The Glass Garden | room | 2 | `glass_spire` (many), `fused_pilgrim` |
| `the_light_seam` | The Light Seam | room | 2 | `light_seam` (the light in the rock, the room's glow), `lantern_rack` |
| `the_pilgrims_shelf` | The Pilgrims' Shelf | offshoot | 3 | `glass_shelf`, `fused_pilgrim`, `chest` |
| `the_choir` | The Choir | end | 3 | `fused_pilgrim` in rows (the boss's choir), `glass_spire`; boss `glass_prior` |

**New props:** `glass_shelf` (glass grown out of the wall in ledges), `glass_spire` (a spire of black-and-clear
glass), `fused_pilgrim` (a pilgrim half sunk in glass, still: the choir's and the dressing's), `light_seam` (a vein of
the Ember's light in the rock, glowing; a light source), `lantern_rack` (the Cult's lanterns, filled from the seam).

**The kind** `glasstouched` **(rec.)**: a pilgrim fused with the crater's glass, the Heights' one new silhouette. Slow,
heavy melee (numbers `like` the golem's, a little quicker); its blows are glass shards. Art: the human rig in a
pilgrim's habit with a staff, half encased in crystal growths (actor-lab props), pale violet-white.

**Families (rec.):** `split` (revenant, glasstouched · inner_priest · elite zealot: the Cult's lantern-bearers came
down on floor 1); `deep` (glasstouched, revenant · the Ashbound mage · elite glasstouched).

**The boss** `glass_prior` **(rec.)**, "the Glass Prior" (his name the story's, to the world doc): a prior of the
Frozen Hospice long ago, who went down into the Soulcracks after the Fall to bring the pilgrims home, sat down among
them, and was glassed there with them. The Cult's drawing of the light has woken him. Escort: a revenant. Mechanic
**`choir`**: the hall's still rows of fused pilgrims (`fused_pilgrim` props, eight); every 10 s he wakes two (told
1.5 s: the glass cracks on those two, `bossChoir` with `coming` and their places), and they step out as glass-touched
adds. The choir is finite: once all eight are woken he fights alone. Tuned to the boss contract
(`boss.mjs soulcracks 68`).

**The chapter (rec.)** `ch6_the_soulcracks`, from **Prior Anselm** after *The Pilgrims' Stair* (levels 64–75; the
story names it):
- **Why:** since the Cult went down into the Soulcracks to fill their lanterns with the light in the rock (for the
  flame), the pilgrims fused in the glass have begun to walk, and the dead have come up out of the splits. They are the
  house's: the cells it keeps aired. Anselm asks the company to lay them still.
- **Steps:** `rim` (camp `heights_cracks`, the Soulcracks' dead at the edge, count 1); `deep` (reach `soulcracks`
  floor 2); `prior` (boss `glass_prior`). Handed in to Anselm.
- **What it tells:** the lanterns went on up to the Throne (the flame is being fed); the Glass Prior's heirloom
  (the story's).

**Balance:** the contract at 66 (`smoke-test.mjs`); `roomlv.mjs` at 66 and 69, before and after; `boss.mjs soulcracks
68`; `pace.mjs soulcracks`; par.

**The art:**
- the glass-touched (new silhouette), the Glass Prior (1.5× in his hall);
- the `glasscrack` look on the `chasm` theme (basalt split open, glass grown through it, violet-white light from the
  seams) and its five props;
- the choir's tell (the glass cracking on the two to wake) and the stepping out;
- the door at the Soulcracks' edge; critic rounds on the Stage and in the real rooms.

### The story as built (H3)

- **Canon** (world doc v1.86 §3.4, §5, §6, §8): the light the Fall drove into the splits is still in the rock, and glass
  grows from it over whatever keeps still; the pilgrims under the Lip that night are glassed where they sat. The Cult's
  lantern-bearers dug the light out of the seams into pale-iron lanterns (the Greenwood's fuel was short), and the
  drawing stirred the glassed as a spark stirs the bound: they walk home, toward the house, and the dead come up out of
  the splits to stand at the edge. The full lanterns went up the Stair by night, the week the bell rang all afternoon:
  the flame is being fed. The Lantern Camp is left with racks half filled.
- **The Glass Prior** (`glass_prior`): **Prior Gervase**, prior of the house the first winter after the Fall, who went down
  on a rope with a sack of bread to bring the pilgrims up, found them glassed in rows, and sat down in front of them as
  if in choir to keep them company till the light went out. The drawing woke him; he wakes his choir two at a time.
  Look: an old monk in the house's undyed habit, glass from the hem to the breast and down both arms, the cowl still
  wool, the face clear as a window with the seam's light behind it, a staff gone to glass to the crook. His heirloom
  **Gervase's Key** (id `gervases_key`, a charm): *"To the first cell in the long corridor. He meant to be back by
  supper."* The house never locks a cell; Anselm gives the key back and leaves the door open.
- ***Home by Supper*** (`content/quests/ch6_the_soulcracks.json`; Anselm's to give and take in; 64–75, after *The
  Pilgrims' Stair*; steps `rim` (camp `heights_cracks`), `deep` (reach `soulcracks` 2), `prior` (boss `glass_prior`);
  rewards share 0.5, lv 68, gold 1570). **The site's words:** `content/sites/soulcracks.json` (65–68, two floors).
- **Prior Anselm** (`anselm.ink`, reads `q_ch6_the_soulcracks`): knots `anselm_cracks_offer` (also reached from the end
  of `anselm_after` while the chapter's on offer), `anselm_cracks_active`, `anselm_cracks_turnin`, and `anselm_gervase`
  (once it's taken: the rope that came up without him, the bread a novice ate); four greet lines by the chapter's state.
  He asks one thing: a pilgrim still sitting, let them sit.
- **Sister Hild** (`hild.ink`, reads `boss_glass_prior`, not the chapter's `q_`, which isn't bound for her): `hild_cracks`
  once the Stair's held (re-sole your boots, wrap your hands: the glass grows on whatever keeps still), and a greet
  line once Gervase is down.
- **The choir's line** (renderer `bossLine.choir`): `['wakes his choir', 'where the glass cracks, a pilgrim steps out to
  fight']`; with every one woken, a banner *His choir is all standing* · *"no more in the rows: he stands alone"*.
- **The Journal** (`story.json`): leads `cracksedge` (step `rim`), `deepcrack` (`deep`), `glassprior` (`prior`); `end.heights`
  *The Soulcracks are still*.
- **Names:** the Bowl's four *Cobb*s (`content/arena.json`) became Hamm, Lew, Jem and Dunny, for Brother Cobb (H4).

### The sim as built (H3)

- **The site** (`sites.js`): as the sheet, at the end of `SITES` after the Stair; `themes: ['chasm', 'chasm']`, `dress:
  ['glasscrack', 'glasscrack']`, no `climb` (every word for its floors the plain "depth", "Stairs down"). The plan's
  `kind` is `chasm`.
- **The plan** (`plans.js`): floor 1, the Split, the Lower Stair's shape room for room (the Rim 32 × 30 with kit `pass`, so
  the renderer draws the pass's ledges there; the First Split; the Pilgrims' Rest; the Lantern Camp; the Narrows, its way
  down the plain stairwell in its middle); floor 2, the Deep Crack, the Upper Stair's (the Crack Floor, the Glass Garden
  a 70 × 22 gallery, the Pilgrims' Shelf, the Light Seam, the Choir 58 × 50). Halls as the Stair's, none a bridge. Every
  room but the Rim on kit `glasscrack`; foes `split` on floor 1, `deep` on floor 2. `checkPlan` clean.
- **The kit** (`world.js` `DRESS.glasscrack`: rooms `cave`, decor boulder, lantern and bones, obstacles none: `PLAN_OB` empty, so nothing stands
  out in a crack's middle but its own glass; doorways lit by lanterns). **New pieces**, all blocking (none in
  `FLAT_PROPS`), in sim tiles:
  - `glass_shelf`: 3 along the back wall × 2 deep. The anchor is the front middle, with `block` either side and behind it. Two a
    room, the first two of four places clear of the doorways (`glass_shelves`).
  - `glass_spire`: 2 × 2, the anchor its south-east tile (`glass_spires`: the corners' thirds and the ends; `glass_garden`:
    eight along the Glass Garden's back and ends at uneven steps).
  - `fused_pilgrim`: one tile (`fused_pilgrims`: four, singly at the back and the ends). The Choir's eight are its own: two blocks of two
    rows either side of the aisle toward the back (u ±0.48, ±0.66 of its half-length; v −0.74, −0.5 of its half-depth),
    the blocks 26 tiles apart, wider than a run's step (§4.6), and four spires in its corners (`choir`).
  - `light_seam`: one tile at a wall's foot, and a **light** to the sim (`dresscaps.js` `LIGHT`, cap 2/3/3/3), so it counts
    toward the room's lights and keeps keep-clear's "by a wall" (`light_seams`: three, the back wall's thirds and one end).
  - `lantern_rack`: 2 along the back wall (its anchor the east or south tile, one `block` before it; `lantern_racks`: two).

  Caps `DRESS_CAP`: shelf 3, spire 8, pilgrim 8, rack 2. `dress-audit.mjs soulcracks`: 10 rooms, 0 over a cap;
  `--clear` and `--lines` over 8 seeds: 16 floors, 0 faults, 0 runs. No room's middle has a solid piece, and none is over 2 % solid.
- **The glass-touched** (`battle.js`): `{ ...golem, interval: 1.7, speed: 2.5 }` (the golem's 1.9 and 2.3), not undead.
  `split` { melee revenant, glasstouched · ranged inner_priest · elite zealot }, `deep` { melee glasstouched, revenant ·
  ranged mage (the Ashbound's) · elite glasstouched }; the revenant and the mage undead.
- **The boss** `glass_prior`, **Prior Gervase**: `like: 'glasstouched'`, hp 44, atk 2.1, def 2.0, speed 2.4, xp 17, gold
  52, escort `['revenant']`, heirloom `gervases_key` (`items.js`, a charm, hp/def/mpr).
- **The choir** (`battle.js`): `CHOIR_S` 10, `CHOIR_WARN` 1.5, `CHOIR_N` 2, `CHOIR_MAX` 8.
  - `battle.choir` holds the hall's `fused_pilgrim` props (eight at most, in the props' order), found once a fight: `{ x, y, key,
    told, woke }`.
  - Every 10 s of his time standing he wakes the two still ones nearest him. At 8.5 s: `'bossChoir' { id, by, x, y, coming: true,
    wind: 1.5, wake: [{ x, y, key }], left }`, and a `tell` kind `choir`, r 1, at each statue (harmless: `roomTells`
    skips it).
  - At 10 s each statue's key is **deleted from `world.props`** (the renderer stops drawing it), its tile opened in the
    fight's walk grid, and a glass-touched at his level steps out on it (`u.choir` his id): `'bossChoir' { …, landed:
    true, wake: [{ x, y, key, eid }], left }`. Once all eight are up nothing more is told (`left: 0` is the art's "all standing"
    banner).
  - A fight that ends with him standing (walked out, a wipe) puts the woken keys back (`endBattle`), so the next fight's choir
    is whole. Once he's fallen they stay gone for the visit; a floor built again from its seed has all eight. Nothing new is saved.
- **The door** (`outdoor.js` `CRACKS_DOOR` [194, 140.5]): the exit x 192–196, y 139–141, a cut down between the chain's
  first two splits. The sheet's ≈ [192, 158], where the track ended, stood 15 tiles inside `heights_cracks`' arena (25).
  The track now runs on round the first split's west end: [171, 150] → [186, 153] → [188, 145] → the door. The arrival
  back out is (189.5, 141.5), on the track. The door is 31 from the camp and the arrival 30.7; the door is in the scatter's `keepOut`.
  `visibility.mjs heights`: 11 subjects, 0 under half (the door and its arrival 100 % in view). The new track moved a
  little of the scatter (it keeps off roads).
- **The chapter** `ch6_the_soulcracks` (`quests.js`): as the sheet; rewards share 0.5, lv 68, gold 1570 (the Act's curve,
  about 33 a level). Journal leads `cracksedge` / `deepcrack` / `glassprior` by its step (`storystatus.js`
  `heightsLeads`); after it the Journal's `end.heights`.
- **The hire pool** (`party.js` `NAMES`, copy-review §8 rules 1–2): Garruk → Halvard, Osric → Ingrith, Tamsin → Thessaly,
  Merrow → Calder, Thane → Joscelin, Maren → Agathe, Wenna → Hawise, Tobin → Dorcas, Hesk → Grizel (each grepped against
  canon, the world doc, `content/` and the code: none found). The pool's draws are unchanged, so the smoke replay holds.
- **Balance:**
  - **The contract** at 66 (`smoke-test.mjs`) passes: the right party 15, 15 waves; a lone hero down at 12 s; the level-69 room
    beats the party at 197 s (7 waves).
  - **`roomlv.mjs`** at 66 and 69 (same level, three up, alone; seeds 1 and 2) is the same before and after, to the wave and the
    second: 66 holds 16 and 15 waves (lowest 58 / 56 %); 69 beats 66 at 167 and 193 s; alone down at 11 and 13 s; 69 holds 15 and 15;
    72 beats 69 at 146 and 168 s. No curve step past 60.
  - **The Soulcracks' own rooms:** the First Split at 65 held 14 waves (lowest 60 %), three up down at 67 s, alone at 11 s; the Glass
    Garden at 67 held 14 (51 %), three up down at 72 s.
- **The boss** (`boss.mjs soulcracks 68`, 12 seeds): `BOSS_TUNE` [1.1, 2.6]. It won 11 of 12 in 165–178 s, the party's lowest 51–59 % (a
  median 56 %), all eight of the choir woken in every fight; the loss was a wipe at 56 s with the choir up round the healer.
  - Untuned, every fight was won at 68–71 %.
  - At 2.7 it folds 3 of 4, and at 2.9 2 of 4. At 2.6 it held 4 of 4 from 1.0 to 1.5 HP (195–233 s at 1.3–1.5). It holds or folds, as the other halls do.
  - `boss.mjs` prints `choir woke N`.
- **Pace** (`pace.mjs soulcracks`, 3 seeds): 9.7–10.4 min, a median 10.1, 31–33 waves, 6 gates, no wipes; par [10, 15].

### The art as built (H3)

The rounds in full: [art-critic-pass-soulcracks.md](./art-critic-pass-soulcracks.md).
- **The figures** (`tools/actor-lab`, variants GS1, GSB1; baked; `renderer.js` `ENEMY_ACTOR`):
  - the glass-touched: the human rig in an oatmeal habit and a pilgrim's hood, a staff, the crater's glass grown up his left
    side (shoulder, arm, hip, the hood's crown), violet-white and lit from inside, black glass among it; his right side, face
    and staff hand a person's, the staff's head a club of glass. He comes into a fight standing up out of the glass
    (`Sit_Floor_StandUp` as his spawn, `RISE_LOOK`);
  - Prior Gervase, the Glass Prior (the story's look): the house's dark wool and cowl, glass from the hem to the breast and
    down both arms, a low mantle of prisms off his back, a glass-pale face, the crook still ash with the Stair's bell; 1.5×
    in his hall.

  The glass is merged into three meshes a figure (clear, black, frost: `props.js` `glassOf`). Their blows throw shards of
  it (`fx.js` `shards`).
- **The look** (`convert.js` `KIT_LOOK.glasscrack`, `glassrim`; `world.js` `buildGlass` and four textures): columnar basalt
  with glass in its joints, split flags, black glass over some; seams of light, glass ledges and clusters on the back
  walls, lit splits across the floors (`glassDress`); the rock rising behind each crack, nothing in front (`glassGround`).
  The Split is open to the sky in the pass's light, held at 16.6, the cloud under its edges. The Rim is the Stair's own
  ledge (`rimGround`, `passDress`, `PASS_3D`). The Deep Crack is lit by its seams. Round 1 went navy (luma 21–35,
  saturation 0.8–0.93): the stone is the basalt's warm grey now, the pools near white (luma 37–64, saturation 0.5–0.69).
- **The pieces** (`GLASS_3D`):
  - the shelves, the spires, the glassed pilgrims (1.3×, each its own group);
  - the light seams (a light each);
  - the lantern racks (half filled, the story's);
  - the doorways' lamps of glass.
- **The choir:**
  - told: the cracks running up the two statues, a ring of light round each, the statue shivering, all the glass
    brightening (`boss_choir_told`, `glassFrame`);
  - landed: a flash, the shards and dust, the statue gone the frame its prop is (`hybrid.js` `glassGone`), the
    glass-touched standing up;
  - the story agent's banners, and *His choir is all standing* once the last is up.
- **The door** (`convert.js` `cracksLand`): the overland's splits drawn as splits, a step down into the basalt, glass lit at
  their bottoms (they were blue ponds), snow at their lips. The door is cut a step down off the track toward the first
  split, with the glass's lamp below it. The wall map pins it and the land's minimap carries it.
- **The audits:**
  - `visibility.mjs heights cracks-f1 cracks-f2`: 0 under half (11, 8 and 7 subjects);
  - `pathing.mjs`: cracks-f1 through 247, cracks-f2 46, heights 298, each with 0 walked over;
  - `dress-audit.mjs --lines soulcracks`: 0 runs.

## 4c. What H4 and H5 build: the Praetory and the Glass Keep (69–72), the Hospice Charnel (secret, 75)

*The owner, 2026-11-30: "Finish the remaining levels, complete the open art work items and deliver a final game
including final art critic pass". The shape is [new-dungeons-plan.md](./new-dungeons-plan.md) §4.2 and §4.5, with the
answers of §1 (Q2: the Glass Keep is the Praetory's floor 2; Q6: the guard-lamp's fight, brought down with Brother
Cobb's key). Marked **(rec.)**: the recommendation taken.*

**The site** `praetory` un-parked: theme `dread`, base 69, `perFloor: 2`, two floors, `span: 4`, `plan: true`,
`band: true`, families `['praetory', 'glasskeep']`, `bosses: { 1: 'guard_lamp', 2: 'glass_legate' }`, dress
`['frostkeep', 'palace']` (floor 2 the parked `glass_keep` plan, frozen). A gate before each boss's hall; stars; the
raid once the Legate falls. Its door on the Heights' overland at the Praetory (`HEIGHTS.praetory`), clear of the
`heights_praetory` camp's arena and with nothing tall south-east of it (the visibility rule). `glass_keep` stays a
parked prototype id (its plan is floor 2's source).

**Floor 1, the Guard House** (69–70), `frostkeep` (the parked prototype):

| id | Name | Role | lv | Change |
|---|---|---|---|---|
| (as built) | The Watch Gate | entrance | 0 | none |
| (as built) | The Guard Hall | room | 0 | its foes the Praetorians (`praetory`), not Highmarch's legion |
| (as built) | The Armoury | offshoot | 1 | a level up |
| (as built, was the Mess) | The Barracks Chapel | room | 0 | the guard-lamp on its chain over the altar: **the floor's boss**, `guard_lamp` |
| (as built) | The Praetor's Door | descent | 1 | `end` becomes `descent`: the inner door, onto the Glass Keep's way |

**Floor 2, the Glass Keep** (71–72), the `palace` kit **frozen**: rime on the gilt, snow drifted in at the windows,
the banners stiff, the Soulcracks' glass grown out of the stone and over the chequer, a colder light. Its rooms map one
to one from the parked `glass_keep`:

| from | id | Name | Role | lv |
|---|---|---|---|---|
| the Courtyard | `the_frozen_court` | The Frozen Court | entrance | 2 |
| the Hall of Banners | `the_hall_of_plaques` | The Hall of Plaques | room | 2 |
| the Study | `the_empress_study` | The Empress's Study | offshoot | 3 |
| the Chapel | `the_long_gallery` | The Long Gallery of Glass | room | 2 |
| the Throne Room | `the_legates_hall` | The Legate's Hall | end | 3: **the Glass Legate**, before the letter |

**Foe kinds:** `praetorian` (the Empress's bound guard: `like` the legion elite, the armour rimed; Highmarch's legion
recoloured). **Families:** `praetory` (praetorian, revenant · Ashbound mage · elite praetorian); `glasskeep`
(glasstouched, praetorian · Ashbound mage · elite praetorian).

**The bosses:**
- `guard_lamp`, **the guard-lamp** (floor 1), mechanic **`standing`**: while the lamp burns, a Praetorian who falls
  in the chapel stands up again where he fell (after 4 s, told). The lamp hangs out of reach on its chain until
  **Brother Cobb's key** brings it down: in the sim, the chapel's fight opens with the lamp up and its guard (four
  Praetorians); at 20 s (or once the first guard is down twice) Cobb's key drops the chain (`bossLampDown`, told 1.5
  s), and from then the lamp is struck as a boss, shielded by the guard round it (each Praetorian standing within 4
  tiles takes a share of its damage, as the Kingstone's and the Tithe-Reeve's shields). Broken, the guard lie down
  (every Praetorian on the floor falls). The lamp itself doesn't move or strike; its guard does. **(rec.)** Brother
  Cobb is not in the fight: he unlocks the chain from the chapel's door (a figure there, not a party member).
- `glass_legate`, **the Glass Legate** (floor 2), mechanic **`attention`**: every 12 s it calls the hall to
  attention (told 1.5 s, `bossAttention`, its marked ground the hall's middle third): every foe standing on the marked
  ground holds its post, rooted, and takes no damage for 4 s; the Legate itself doesn't, so the company spends the
  call on it. Escort: two Praetorians. Heirloom: the story's (the letter is lore, not the heirloom).

**People:** `brother_cobb`, in Frosthold (a spot by the barracks' old door, **(rec.)**), a Praetorian's grandson who
keeps the barracks' keys.

**The chapters (rec.):**

| id | Title | Levels | Giver | Done when |
|---|---|---|---|---|
| `ch6_the_praetory` | (the story's) | 68–75 | Brother Cobb | after `ch6_the_soulcracks`; into the Guard House; the guard-lamp broken |
| `ch6_the_glass_keep` | (the story's) | 70–75 | Brother Cobb | into the Glass Keep; the Glass Legate falls; **Aurelle's letter** read (a lore fragment, the reveal) |

**The Heights' Chronicle set** (`lore.js`, as the Greenwood's): eight fragments `frag_heights_*` across the Stair, the
Soulcracks and the Praetory (chest, shrine or boss, two to a site, the last two in the Glass Keep), the set opening
**the Hospice Charnel** (`SET_REVEALS.heights = 'hospice_charnel'`). Aurelle's last letter is canon's (world doc §6).

**H5, the Hospice Charnel** (`hospice_charnel`, secret, 75): one floor on the `ossuary` kit, frozen (snow blown in at
the door, the bones iced to their shelves), under the Frozen Hospice's Long Dormitory; five spaces (the story names
them; the shape is the First Barn's); family (rec.) `charnel` (revenant, glasstouched · inner_priest · elite
revenant); no boss: its vault (the keepsake's id the story's). Its door at the Hospice (a cellar door off the court),
shut until revealed.

**Balance:** the contract at 69 and 72 (`smoke-test.mjs`); `roomlv.mjs` at 69 and 72 (and 75) before and after;
`boss.mjs praetory 70` and `boss.mjs praetory 72 --floor 2`; `pace.mjs praetory`; `pace.mjs hospice_charnel`; par.

**The art:**
- the Praetorian (Highmarch's legion rimed), the guard-lamp as a prop and a boss (a great pale-iron lamp on its chain;
  down, on the chapel floor, burning), Brother Cobb, the Glass Legate's model (an Ashbound officer, glassed at the
  joints, a sealed letter-case at its belt);
- the palace kit frozen (a retint and one dressing family: rime, drifts, glass growths), the Barracks Chapel;
- the `standing` tell (a fallen Praetorian's lamp-light rising), the chain coming down, the shield, the `attention`
  ground;
- the doors (the Praetory on the overland; the Charnel's cellar door at the Hospice), the wall map, the minimap;
- the Charnel's ossuary frozen; critic rounds.

### The story as built (H4, H5)

- **Canon** (world doc v1.87 §3.4, §5, §6, §7, §8): the Empress's guard were bound, but the Praetory kept a few living
  men for its book and its keys; **the serjeant of the night** held the key to the guard-lamp's chain, and the night of the
  Fall wrote *lamp out, guard down, gone for help* in the watch-book and walked down to Frosthold with the keys. The week
  the bell rang all afternoon, one of the Cult's full lanterns went east along the rim to the Praetory and came back
  without its lantern: the guard-lamp burns again, violet-white, and the guard keep their posts. The Praetory is the only
  way into the Glass Keep, and the Kindler shut it rather than try the Legate. The Glass Legate dropped at the Fall with
  Aurelle's last order the last thing he heard (*hold the hall, and keep this case for my sister*); the glass grew in at
  his joints, and the Cult's drawing in the Soulcracks stood him up with the rest of the glassed.
- **Brother Cobb** (`content/npcs/brother_cobb.json`, `cobb.ink`, hub `cobb_hub`, flag `met_cobb`; look
  `npc_brother_cobb`): a lay brother, the woodpile and the roof; the serjeant's descendant (*"There's eleven greats in
  that. I leave them off."*), with the Praetory's keys on a ring at Frosthold's old barracks door. His device: a thing
  the guard's way first, then the house's (*"Watch relieved. That's the guard's word for it. Mine's: good."*), once a
  knot. Look: stocky, bald with a grey fringe, ruddy, grey stubble; the house's undyed wool in a short tunic kilted to the
  knee, a rope belt, a leather apron, bare forearms; a great ring of pale-iron keys at his hip; a pale-iron cloak-pin on
  his collar, a lamp in a ring (the Praetory's badge); boots wrapped in sacking. Knots `cobb_praetory_offer` / `_active`
  / `_turnin`, `cobb_keep_offer` / `_active` / `_turnin`, `cobb_lamp` (the fight told in-world, while *The Night Key*'s
  in hand and the lamp stands), `cobb_grandad`, `cobb_keys`. Reads `q_ch6_the_praetory`, `q_ch6_the_glass_keep`,
  `boss_guard_lamp`, `boss_glass_legate`, `boss_glass_prior`, `frag_heights_watch_book`, `frag_heights_chain_plate`.
- ***The Night Key*** (`ch6_the_praetory`, Cobb's, 68–75, after *Home by Supper*; steps `guardhouse` (reach
  `praetory` 1), `lamp` (boss `guard_lamp`); rewards share 0.5, lv 70, gold 1640). ***Into Her Hand***
  (`ch6_the_glass_keep`, Cobb's, 70–75; steps `keep` (reach `praetory` 2), `legate` (boss `glass_legate`); share 0.5,
  lv 72, gold 1700). The letter is no step of its own: it's in the Legate's case (fragment 8, `via: 'boss'`), and the
  turn-in reads it to Cobb, who sends the company to the prior with it. Anselm's turn-in of *Home by Supper* now sends
  the company to Cobb; Anselm has a greet line once the lamp's broken and once the Legate's down.
- **The bosses' words:** *the guard-lamp* (display "The Guard-Lamp"), heirloom **All Posts Kept** (`all_posts_kept`, a
  charm): *"The watch's word, round the lamp's rim. They kept it longer than anyone asked."*; *the Glass Legate*,
  heirloom **the Legate's Case** (`the_legates_case`, an amulet): *"For the Lady Livia, into her hand and no one else's.
  You were the nearest."* The Legate's look: an Ashbound officer in the Praetory's harness, a legate's crested helm and a
  cloak frozen stiff, violet-white glass grown in at every joint (neck, shoulders, elbows, fingers, knees), lit from
  inside; a sealed letter-case of pale iron and leather at his belt. The guard-lamp's: a pale-iron lamp the size of a
  cauldron on a chain over the altar, burning the Soulcracks' violet-white; down, on the flagstones, still burning.
- **The renderer's lines** (`bossLine`, the banner reads `${bossName} ${line[0]}`):
  - `standing`: `['burns over the altar', "while it burns, its guard get up again: hold them till Brother Cobb's key"]`;
    a Praetorian standing up again, a small banner *A Praetorian stands up again* · *"while the lamp burns"*;
  - `lampdown`: `['comes down on its chain', 'strike the lamp: its guard close round it take a share of every blow']`,
    after it *Brother Cobb: "Stand clear! That is, mind your heads."*;
  - `attention`: `['calls the hall to attention', "his guard on the marked ground can't be hurt: strike the Legate"]`;
  - the lamp broken: *The guard-lamp is broken* · *"the Empress's guard lie down at their posts"*; the Legate down:
    *The Glass Legate holds out his case* · *"for the Lady Livia, into her hand"*.
- **The Heights' Chronicle** (`content/lore/frag_heights_*.json`, set `heights`, Ink `frag_heights_count`; the night of
  the Fall from up close): 1 `pilgrims_slip` (the Stair f1, shrine), 2 `lip_rule` (f2, Deacon Sumner's: the Cult collects
  these), 3 `under_the_lip` (the Soulcracks f1, chest), 4 `pull_up_the_rope` (f2, Prior Gervase's), 5 `watch_book` (the
  Praetory f1, chest), 6 `chain_plate` (f1, the guard-lamp's), 7 `to_my_legate` (f2, chest, the Empress's Study), 8
  `let_them` (f2, the Glass Legate's): **Aurelle's last letter**, canon's word for word. Ilse's `ilse_read_heights`
  (*"There. Something that says it for me."*), which sends the company to Anselm for the Charnel without guessing who's
  in it. Leads `guardhouse`, `guardlamp`, `glasskeep`, `glasslegate` (by step), `heightschronicle`, `charnel`.
- **The Hospice Charnel** (`content/sites/hospice_charnel.json`, hidden, a `shut` line): under the Long Dormitory, the
  house's dead and whoever it found on the Stair that first winter. Its five spaces: `the_cold_stair` *The Cold Stair*
  (entrance), `the_iced_shelves` *The Iced Shelves* (room), `the_boot_room` *The Boot Room* (offshoot: the dead's boots,
  given to pilgrims who come up in bad ones), `the_priors_row` *The Priors' Row* (room: one niche empty, Gervase's),
  `the_lip_shelf` *The Lip Shelf* (end: the vault). Keepsake **the Quiet Sister's Slate** (`the_quiet_sisters_slate`, a
  charm): *"Wiped every evening but one corner. In the corner, in chalk: A."* The quiet sister came down off the Lip the
  night the flame went out without a voice, wrote that she had no name to give, and swept the Stair every morning after.
  Nobody says who she was (Anselm's `anselm_charnel` tells her as the house knows her); the slate is the player's to read.
  It mirrors Lucan's canon ending (a lay brother who sweeps the Stair), and is the owner's to keep or cut.
- **The Journal:** `end.heights` *Aurelle's letter is read* (the Throne "in a later update", as the Greenwood's interim
  card was). **The site's words:** `content/sites/praetory.json` (69–72, two floors); `glass_keep.json` stays the parked
  prototype's.

### The sim as built (H4, H5)

- **The site** (`sites.js`): `praetory` un-parked as the sheet (theme `dread`, `themes: ['dread', 'crypt']`, base 69,
  `perFloor: 2`, two floors, `span: 4`, families `['praetory', 'glasskeep']`, `bosses: { 1: 'guard_lamp', 2:
  'glass_legate' }`, `dress: ['frostkeep', 'palace']`), moved to the end of `SITES` after the Soulcracks so the bands read in
  order. `glass_keep` stays parked (its plan floor 2's source). Gates before each hall (6 a run), stars (`PAR` [11, 16]), and
  the raid (`RAID_SITES` takes it: a band site).
- **One change from the sheet: the Barracks Chapel is floor 1's hall.** A floor's boss is its stairs-down hall's
  (`bosses`, `bossAt`: the lore's `via: 'boss'`, `boss.mjs --floor 1`, the raid and the stars all read it there), and a
  floor's last hall is large (`checkPlan`), so the chapel takes the Praetor's Door's space (48 × 40, level 70), the Praetor's
  Door is its way down (`stair_back`: the stairs against its back wall's middle), and the Mess stays the Mess (level 69, its
  chest). The story and the art were told as it landed.
- **The plan** (`plans.js`): floor 1 the prototype as written, foes `praetory`, the Armoury and the chapel a level up;
  floor 2 the parked `glass_keep`'s five rooms one to one, renamed as §4c (the Frozen Court, the Hall of Plaques, the
  Empress's Study, the Long Gallery of Glass, the Legate's Hall), kit `palace`, foes `glasskeep`, the Soulcracks' glass in
  two of them (`glass_shelves` in the gallery, `glass_spires` in the Legate's Hall). The palace kit's `PLAN_OB` is `[]` now:
  nothing random stands in a Keep room's middle (a pillar a seed had stood in the Hall of Plaques' fight; the kit's only
  other rooms are the parked prototype's). `checkPlan` clean.
- **The chapel's pieces** (`world.js` `chapel_lamp`): **`chapel_altar`** (blocking; 2 along the back wall × 1, the anchor
  its east tile, a `block` west of it) in the back wall's east third (the way in from the Guard Hall is the north wall's
  west end, whose mouth refused the west third), and **`guard_lamp`** (FLAT, hung, walked under) 4 tiles in front of it;
  caps 1 each. On every seed: the altar (175, 181), the lamp (175, 185), the stairs x 160–166. The chantry's pews against
  the side walls, a chest.
- **The Praetorian** (`battle.js`): `{ ...ENEMIES.legionary }` (his tower shield too), undead in every family that holds
  him. Families `praetory` { praetorian, revenant · mage · elite praetorian }, `glasskeep` { glasstouched, praetorian ·
  mage · elite praetorian }, `charnel` { revenant, glasstouched · inner_priest · elite revenant }.
- **The guard-lamp** (`guard_lamp`, "The Guard-Lamp", `like: 'praetorian'`, hp 40, escort four Praetorians, heirloom
  `all_posts_kept`; `lamps.js guard_lamp`, its own keeper, 16 souls). `STANDING_S` 4, `LAMP_KEY_S` 20, `LAMP_WARN` 1.5,
  `LAMP_TWICE` 2, `LAMP_GUARD_R` 4.
  - It opens on the `guard_lamp` prop, its guard placed round it, each at the lamp's `BOSS_TUNE` atk (the lamp strikes
    nothing, so its tune is its guard's). `battle.cobb` is the chapel's doorway, where Brother Cobb stands (a point, not a
    unit).
  - While `hung`: no blow lands (`combat` { t: 'immune' }), the company's AI doesn't aim at it, nobody is shoved by it,
    it never moves.
  - While it burns, a Praetorian who falls **lies down, the same unit** (hp 0, `lying`, `dead` held, `riseAt`) and stands up
    again `STANDING_S` later where he fell, whole, rising (`spawn` 0.5): `bossStanding` { id, by, eid, x, y, coming, wind,
    at, n } then { …, landed }. **He pays nothing** while he'll stand (no XP, coin or count): the hall's no farm.
  - The chain: told at 18.5 s (`why: 'key'`) or at a guard's second fall (`'twice'`), down 1.5 s on (`bossLampDown` { id,
    by, x, y, coming, wind, why, cobb } then { …, landed, cobb }). In the boss runs it came down at the second fall every
    time, 14–19 s in.
  - Down: every Praetorian standing within 4 tiles shields it (`shieldBy`, `bossShield` { ids } on a change); a blow on
    it is split evenly between it and each (`combat` { t: 'shared', id, by, amount } then the guard's own hit). The company
    goes for the lamp once it's down unless you've set them on something (the AI's default focus).
  - Broken: `lampBroken`; every bound foe standing lies down (lamps.js, as every lamp), the lying too
    (`bossLampBroken` { ids }); the room fights on with the floor's own, as every hall after its boss.
- **The Glass Legate** (`glass_legate`, `like: 'praetorian'`, hp 56, atk 2.2, escort two Praetorians, undead, heirloom
  `the_legates_case`). `ATTN_S` 12, `ATTN_WARN` 1.5, `ATTN_T` 4, `ATTN_N` 2, `ATTN_MAX` 4. Told at 10.5 s, every 12 s
  (`bossAttention` { coming, wind, hold, ground }: the hall's middle third along its length, its whole depth, tiles); on the
  landing every foe on it but him is rooted and unhurt `ATTN_T` (`attnUntil`; `immune` on a blow; the AI aims elsewhere).
  **One addition:** with only his escort the call held nobody after the first 20 s (`boss.mjs`: "held 0" in every fight), so
  each call also brings two of his guard out of the frozen ranks onto the ground while fewer than four Praetorians stand
  (`called` [{ id, x, y }] on the landing, among the rooted). Then { ended, rooted } 4 s on, or when he falls.
- **The doors** (`outdoor.js`):
  - **`PRAETORY_DOOR` [222, 94]**, the exit x 220–224, y 92.5–95.5: the watch gate at the ruin's north-east corner. The
    sheet's `HEIGHTS.praetory` stood 19 tiles from `heights_praetory` (arena 25), with the track to the ruin through the camp.
    The door is 28 tiles out; a spur of track [231, 100] → [227, 95] → [224, 94] off the one on round to the Glass Keep;
    the arrival (226.5, 95.5), 27.3 from the camp. The door is in the scatter's `keepOut` and in `sights` (nothing tall
    scattered in front of it), which moves a few peaks and rocks: the art's `pathing.mjs heights` wants re-measuring.
  - **`CHARNEL_DOOR` [156, 221]**, the exit x 154–157, y 219.5–222.5: a cellar door at the Long Dormitory's west end,
    south of the court, shut until the Chronicle is whole (a hidden site's: core.js). The arrival (152.5, 224.5).
  - `visibility.mjs heights heights-town`: 15 and 9 subjects, 0 under half (the two doors and their arrivals among
    them; Brother Cobb in Frosthold).
- **Brother Cobb** (`npcs.js`): `['inn', [-4, 8]]` in Frosthold, (69.5, 63.5): the barracks' old door at the inn's west end.
- **The chapters** (`quests.js`): `ch6_the_praetory` (68–75, after *Home by Supper*: `guardhouse` reach 1, `lamp` boss
  `guard_lamp`; 0.5, lv 70, 1640) and `ch6_the_glass_keep` (70–75: `keep` reach 2, `legate` boss `glass_legate`; 0.5, lv
  72, 1700), Cobb's, as the story wrote them. Journal leads `guardhouse` / `guardlamp`, `glasskeep` / `glasslegate`,
  `heightschronicle` (n of 8), `charnel` (`storystatus.js heightsLeads`).
- **The Chronicle** (`lore.js`): the eight `frag_heights_*` where the story put them; `SET_REVEALS.heights =
  'hospice_charnel'`. The Legate's letter is found as he falls (`via: 'boss'`), the guard-lamp's plate as it breaks.
- **The Hospice Charnel** (`sites.js`, `plans.js hospice_charnel`): secret, flat at 75, one floor of five spaces in the First
  Barn's shape on the ossuary kit (the Cold Stair, the Iced Shelves, the Boot Room, the Priors' Row, the Lip Shelf: its vault
  chest), family `charnel`, no boss, vault `the_quiet_sisters_slate` (`items.js`). Pace 3.7 min; par [4, 6].
- **The audits:** `dress-audit.mjs praetory hospice_charnel`: 15 rooms, 0 over a cap; `--clear`, 8 seeds: 24 floors, 0
  faults; `--lines`: the sim's dressing 0 runs, **the renderer's frostkeep `drift` 160 runs** on the Guard House (never
  audited while the site was parked: the art's, `dresspieces.js`).
- **Balance:**
  - **The contract** at 69 and 72 (`smoke-test.mjs`, a check of its own for the band) passes: the right party 16, 15 waves at 69
    and 15, 15 at 72; a lone hero down at 12 s at both; a room three up beats the right party at 167 s (69) and 251 s (72).
  - **`roomlv.mjs`** at 69, 72 and 75 (the right party at the level, three up, alone; seeds 1 and 2) is the same before and
    after to the wave and the second: 69 holds 15 and 15 waves (lowest 53 / 64 %), 72 beats 69 at 146 and 168 s, alone down
    at 11 and 13 s; 72 holds 15 and 16 (62 / 62 %), 75 beats 72 at 119 and 214 s; 75 holds 15 and 15 (67 / 62 %), alone down
    at 11 and 13 s. **No curve step** past 60 (`premium.js` unchanged).
  - **Its own rooms** (seed 1): the Guard Hall at 69 held 14 waves (lowest 58 %), three up down at 52 s, alone at 10 s; the
    Hall of Plaques at 71 held 13 (64 %), three up down at 106 s; the Iced Shelves at 75 held 15 (56 %), three up down at 72 s.
- **The bosses** (12 seeds each):
  - `boss.mjs praetory 70 --floor 1`: `BOSS_TUNE` [1, 1.6] (its atk the guard's), won 12 of 12 in 106–149 s, the party's
    lowest 51–64 %, a median 58 %; the chain down at the second fall 14–19 s in every fight; 6–38 Praetorians stood up again a
    fight. At [1.1, 1.7] it folds 3 of 12, at [1.15, 1.84] 6 of 12: it holds or folds, as the other halls.
  - `boss.mjs praetory 72 --floor 2`: `BOSS_TUNE` [0.85, 2.0], won 11 of 12 in 152–186 s (the loss a wipe at 116 s), the
    party's lowest 42–60 %, a median 53 %, 9–15 calls a fight holding 26–49 foes in all. At 2.3 it folds 7 of 12; untuned every fight was won at
    58–66 %. `boss.mjs` prints `chain down`, `stood`, `shared` and `attention (held)`.
- **Pace** (`pace.mjs`, 3 seeds): the Praetory 10.6–11.8 min, a median 11.6, 31–35 waves, 6 gates, no wipes, par [11, 16]; the Charnel 3.7–4.1 min, a median 3.7, 13–15 waves, no wipes.

### The art as built (H4, H5)

The rounds in full: [art-critic-pass-praetory.md](./art-critic-pass-praetory.md).
- **The figures** (`tools/actor-lab`, variants PR1, PRB1, PRB2, N41; baked; `renderer.js` `ENEMY_ACTOR`):
  - the Praetorian: Highmarch's legionary (the knight, the tower shield, the galea) in the Guard's blackened steel, gilt and
    purple-black, a white crest; a pale iron mask where the face was, its slits lit the lamp's violet-white; snow on the crown,
    rime on the pauldrons, icicles off the brim and the shield's top. He lies where he falls (his fall held, never faded) and
    stands with Lie_StandUp;
  - the Glass Legate: an Ashbound legate on the skeleton, a dark gilt cuirass, the Guard's cloak frozen stiff, a crested helm
    worn side to side with a laurel, the crater's glass grown in at every joint, the sealed letter-case at his hip (leather
    bound in pale iron, its red wax unbroken); 1.5× in his hall;
  - the guard-lamp, built in code (`creatures.js guardlamp`): a six-sided lantern of pale iron a man and a half tall, its
    panes the Soulcracks' violet-white (the story's), the Guard's laurel in gilt round its waist, the chain's last links off
    its ring; its own clips (burning, a flare, a rock, going over on its side with its glass gone);
  - Brother Cobb (the story's look, on the Barbarian): undyed wool, a rope belt, a leather apron, bare forearms, the great
    ring of pale-iron keys at his hip, the Praetory's badge at his collar; portrait and character-window figure.
- **The Barracks Chapel** (`world.js` `altar`, `lampFrame`; `hybrid.js` `lampOf`, `lampStill`): the altar against the back
  wall; the lamp, the boss's own model, hung 2.6 units over the flags on a chain of thirty instanced links up into the dark,
  its light a spell light over its glass; out of its fight the same model stood in, hung, or broken on the flags. Cobb stands
  in the doorway from the Guard Hall on a gold ring (`battle.cobb`) and turns his key as the chain is told.
- **The effects** (`skillfx.js`, `renderer.js`; the story agent's banners):
  - standing: the lamp's light gathering in the fallen for his 4 s (a column over him from the first, climbing, motes, a ring
    closing), a flash as he stands;
  - the chain: Cobb's key glinting, sparks down the chain, its shiver (`lampDue`), the floor marked under the lamp; the drop
    (0.32 s), a ring of dust, a jolt;
  - the shield: a thread of the lamp's light to each guard within 4 tiles and a small shield over him (`shieldBy`); each
    share a bead run down the thread;
  - broken: a flash and a column, the glass bursting, a ring over the whole floor; the light sinking out of each guard's mask;
  - the Legate's call: the marked third's edge in gilt, told and held, a ring and a post at each held foe, the called
    Praetorians stepping out of the ranks with the rime cracking off them; *at attention* over a blow on a held foe.
- **The frozen looks** (`convert.js` `SITE_KIT`, `KIT_LOOK.glasskeep`, `.iceossuary`, `iceDress`; `world.js` `rimed`,
  `ICE_MAT`): the palace's and the crypt's stones, cloths and gilt in rimed twins (drained toward a blue-grey, rime on what
  stands proud, the floors glazed), a frozen floor's pieces built through a builder that swaps them; icicles along the walls'
  tops, snow drifted in clumps along their feet and through the doors; in the Glass Keep the crater's black glass over the
  chequer near the walls and on the walls' tops, the sim's glass shelves and spires; a cold fill, the rooms' pools moonlit,
  the candelabra warm. The frostkeep's drifts heaped in clumps of four for §4.6 (160 runs → 0).
- **The doors**: the Praetory's watch gate, a gatehouse front of the fort's stone facing the spur, its doorway black, a torch
  each side, its mass on the tiles the sim made solid for it (x 218–219, y 92–95); the Charnel's cellar door, its tiles cut a
  step down into steps, the hatch's leaves laid back flat. The wall map pins the Praetory (the ruin's label kept); the land's
  minimap carries both pins.
- **The audits:**
  - `visibility.mjs heights heights-town praetory-f1 praetory-f2 charnel-f1`: 49 subjects, 0 under half (15, 9, 9, 7, 9);
  - `pathing.mjs`: heights through 292 (H3's 298), praetory-f1 49, praetory-f2 45, charnel-f1 158, each with 0 walked over;
  - `dress-audit.mjs --lines praetory hospice_charnel --seeds 8`: 24 floors, 0 runs.

## 5. The steps

| Step | What | State |
|---|---|---|
| H1 | Canon (world doc v1.84), GDD v1.170, this sheet | **Done** (2026-11-30) |
| H2 | The Pilgrims' Stair (61–64): the climb, the Upper Stair, the families, the rearguard and the cornice, the Redhand on the Bell Ledge, Anselm and Hild, *The Frozen Hospice* and *The Pilgrims' Stair*; the contract at 63 (§4) | **Done** (2026-11-30; §4 as built; still open: the rearguard's embers pale under the held day, the snow-wolf read by its back, `stair-f2`'s drawn-through count 310 → 350 after the way back moved, 0 walked over) |
| H3 | The Soulcracks (65–68): the `glasscrack` kit, the glass-touched, its boss, Prior Anselm's chapter; the contract at 66 (§4b) | **Done** (2026-11-30; §4b as built; still open: the choir's statues dark at phone size until they wake, the Rim much brighter than the Split, the Prior's face pale rather than lit from inside) |
| H4 | The Praetory and the Glass Keep (69–72): the Guard House, the guard-lamp and Brother Cobb, the palace frozen as floor 2, the Glass Legate, Aurelle's letter, the Heights' Chronicle set; the contract at 69, 72 | **Done** (2026-11-30; §4c as built; still open: the standing tell hard to see in a melee at phone size, the Guard House the brightest dungeon floor, the hung lamp reads as on the wall from the doorway, the Praetorian's shield navy, no sound cues) |
| H5 | The Hospice Charnel (secret, 75) | **Done** (2026-11-30; §4c, with H4) |
| H6 | The Heights' art pass | **Done** (2026-11-30; docs/art-final-fixes.md: the figures, places and effects, sound; the land's dusk and night less saturated outside Frosthold, 0.82 → 0.68; the critic notes above fixed but for those the doc leaves open) |
| — | The Ember Throne (73–75), the finale: a plan of its own | **Done** (docs/ember-throne-plan.md) |
