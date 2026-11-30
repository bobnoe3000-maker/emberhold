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
| `soulcracks` | The Soulcracks | 65–68 | (H3) `glasscrack`, new | (H3) | (H3) |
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

## 5. The steps

| Step | What | State |
|---|---|---|
| H1 | Canon (world doc v1.84), GDD v1.170, this sheet | **Done** (2026-11-30) |
| H2 | The Pilgrims' Stair (61–64): the climb, the Upper Stair, the families, the rearguard and the cornice, the Redhand on the Bell Ledge, Anselm and Hild, *The Frozen Hospice* and *The Pilgrims' Stair*; the contract at 63 (§4) | building |
| H3 | The Soulcracks (65–68): the `glasscrack` kit, the glass-touched, its boss, Prior Anselm's chapter; the contract at 66 | |
| H4 | The Praetory and the Glass Keep (69–72): the Guard House, the guard-lamp and Brother Cobb, the palace frozen as floor 2, the Glass Legate, Aurelle's letter, the Heights' Chronicle set; the contract at 69, 72 | |
| H5 | The Hospice Charnel (secret, 75) | |
| H6 | The Heights' art pass | |
| — | The Ember Throne (73–75), the finale: a plan of its own | |
