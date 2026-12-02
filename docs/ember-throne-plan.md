# The Ember Throne: the finale (73–75), the ending and the Undervaults

*2026-11-30 · **Plan of record**, built after the Heights' H4–H5 ([heights-plan.md](./heights-plan.md) §5). The owner:
"Finish the remaining levels, complete the open art work items and deliver a final game including final art critic
pass". Canon: [emberfall-world.md](./emberfall-world.md) §2.1 (the vessel, the Canticle's last verse, the Cult's four
needs), §3.5 (the Throne), §6 Act VI (the ending as told), §4 (the Kindler); design:
[emberfall-gdd.md](./emberfall-gdd.md) §7 (endless depth, the Undervaults). The shape was left "a plan of its own" by
[new-dungeons-plan.md](./new-dungeons-plan.md) §4.5 and [dungeon-catalog.md](./dungeon-catalog.md) §4.6. Everything
marked **(rec.)** is a recommendation taken under the owner's instruction.*

## 1. What canon fixes

- The Throne is the flame's palace, half-swallowed by the crater, rune plates everywhere, the dark pit where the Ember
  burned; lava and soul glows (`runeplate`). It stands half-sunk in the crater's black glass (`HEIGHTS.throne`).
- **The ending, one for every player:** the Kindler sets the vessel in the pit; his faithful take the Rite and walk
  into it, rank by rank, and he walks in last (*"Most of them volunteered."*). **Lucan** sings the last verse, *stop*.
  It takes his voice; he stays at Frosthold as a lay brother and sweeps the Stair. The Canticle goes into the dark with
  the flame; there will be no more Voices. With the flame out the vessel is dark, and **the company breaks it**: the
  faithful go free, the Kindler with them.
- **Post-game:** the **Undervaults** beneath the Throne go on forever: +1 level every two floors, a best depth kept.

## 2. The site: `ember_throne` (73–75)

`ember_throne`: region heights, the new theme/kit **`runeplate`**, base 73, `perFloor: 1`, **three floors**, `plan:
true`, `band: true`, families `['throne', 'pit']`, `bosses: { 3: 'the_vessel' }`, gates before the pit, stars, no raid
(the finale is fought once; replays as any boss hall after). Its door on the Heights' overland **(rec.)**: a causeway
of plates across the crater's glass from the Lip's foot to the Throne's half-sunk gate at `HEIGHTS.throne`; opened when
`ch6_the_glass_keep` is done (shut and drawn dark before, as a revealed site).

**Floor 1, the Plated Court** (73), `runeplate`:

| id | Name | Role | lv | Dressing |
|---|---|---|---|---|
| `the_crater_gate` | The Crater Gate | entrance | 0 | `rune_plate`, `pale_lamp` (dark), glass drifts |
| `the_court_of_plates` | The Court of Plates | room | 0 | `rune_plate` (the floor), `brazier` |
| `the_ember_stores` | The Ember Stores | offshoot | 1 | `lantern_rack` (the Soulcracks' lanterns, full), `chest` |
| `the_rite_hall` | The Rite Hall | room | 0 | `rite_altar`, `rune_plate`; where the faithful took the Rite |
| `the_throne_stair` | The Throne Stair | descent | 1 | the way down into the palace |

**Floor 2, the Throne Room** (74):

| id | Name | Role | lv | Dressing |
|---|---|---|---|---|
| `the_undercroft_of_plates` | The Undercroft of Plates | entrance | 0 | `rune_plate`, `pale_lamp` |
| `the_hall_of_voices` | The Hall of Voices | room | 0 | six `voice_stall`s (the empire's six Voices' places), `rune_plate` |
| `the_lamp_gallery` | The Lamp Gallery | room | 0 | `pale_lamp` in rows (the empire's dark lamps) |
| `the_empty_seat` | The Empty Seat | offshoot | 1 | `throne` (the Ember Throne itself, empty, half in the glass), `chest` |
| `the_pit_stair` | The Pit Stair | descent | 1 | the way down to the pit |

**Floor 3, the Pit** (75):

| id | Name | Role | lv | Dressing |
|---|---|---|---|---|
| `the_pits_rim` | The Pit's Rim | entrance | 0 | `rune_plate`, the glow from below |
| `the_ranks` | The Ranks | room | 0 | where the faithful stood in ranks to walk in: `rite_altar`, empty robes |
| `the_ember_pit` | The Ember Pit | end | 0 | **the vessel** in the pit's mouth; Lucan bound at the rim; boss `the_vessel` |

New props: `rune_plate` (a rune plate set in the floor or wall, glowing faintly; decor), `pale_lamp` (an empire lamp of
pale iron, dark; blocking), `rite_altar` (where the Rite is spoken; blocking), `voice_stall` (a Voice's carved stall;
blocking). Reused: `lantern_rack`, `throne`, `brazier`, `chest`.

## 3. Foes

| kind | What | Like | Art |
|---|---|---|---|
| `rite_risen` | the Cult's faithful, risen Ashbound by the Rite they took: new to it, still in their robes | the skeleton warrior | the cultist in his robe, ash-grey, a soul's glow at the chest |
| (reused) | zealot, inner_priest, praetorian, revenant, the Ashbound mage | | |

**Families (rec.):** `throne` (zealot, rite_risen · inner_priest · elite praetorian); `pit` (rite_risen, revenant ·
Ashbound mage · elite zealot).

## 4. The finale: `the_vessel`

**The Vessel** (with the Kindler's voice in it) is fought in the Ember Pit. Its phases are the ending as told, kept to
what the sim already does (adds, tells, a shield, an escort to protect):

1. **The ranks** (100 % → 60 %): the vessel burns in the pit's mouth; the Kindler stands at its rim preaching (a
   figure, not struck). Every 12 s a rank of two `rite_risen` walks up out of the Ranks toward the pit (`bossRanks`,
   told): any that reaches the pit's mouth feeds the vessel (heals it 4 %); any cut down first doesn't. The vessel
   strikes with **flame lanes** (a tell then a lane of fire, as a heavy shot) at the party.
2. **The last rank** (at 60 %): the Kindler walks in last (`bossKindlerIn`; his line). The vessel flares: its lanes come
   twice as often for 10 s. **Lucan** is bound at the rim between two zealots (an escort, standing since the fight began).
3. **The last verse** (once both of Lucan's guards are down, or at 40 % if they already are): Lucan begins to sing
   (`bossVerse`, a 20 s channel at his place). The vessel turns on him: its lanes and every foe go for Lucan; Lucan
   has HP (as an ally: the Redhand's crossbows' shape) and the party fights round him. If he's downed the verse breaks;
   he stands again in 6 s and starts over (never a fail state of its own; the party can still wipe).
4. **Dark** (the verse sung): the flame goes out (`bossVerseDone`): the vessel stops striking, every `rite_risen` falls
   still, and the vessel takes ×3 damage. **The company breaks it** (`bossVesselBroken`): the fight's end.

Tuned to the boss contract (`boss.mjs ember_throne 75 --floor 3`): the right party at 75 wins most seeds, lowest HP
in the band the other halls sit in. The vessel's heirloom **(rec.)**: the story's (a piece of the broken vessel).

## 5. The ending

- **The finale's end** (`finale`: `state.flags.finale = 1`, saved): the ending's cards play in order (authored, in
  `content/ending.json` **(rec.)**, rendered as text, a tap to go on): the flame out; Lucan's voice gone; the faithful
  free, the Kindler with them (*"Most of them volunteered."*); the company out on the Lip at dawn; Lucan at Frosthold,
  sweeping the Stair; the Canticle in the dark; then **the credits** (the game's makers and `assets/CREDITS.md`'s
  sources), then back to Frosthold with the post-game open.
- **Its pictures** (2026-12-02, the final critic's next step 8, `docs/art-critic-pass-final.md`): each card and the
  Frosthold card carry an `image`, an in-game render in `assets/ending/` (800 × 533 JPEG, 52–86 KB, HUD left out, one
  grade and vignette for all). The flame small and blue with Lucan beside it, Lucan sitting on the dark rim, the broken
  vessel's light going up, the company at the Lip at dawn, Brother Luke and his broom at the Stair's foot, the vessel's
  cold mouth, and Anselm at Frosthold. `ending.js` shows each above the heading and fades it in. It is the box's width,
  at most `min(30vh, 260px)` tall, and on a 390 × 844 phone each card fits with no scroll. It is decorative (empty alt)
  and dropped if it fails to load. ![The six cards on a phone](img/final-critic/ending-cards.jpg)
- **The last chapter (rec.)** `ch6_the_last_verse`, from Prior Anselm (after `ch6_the_glass_keep`, 72–75): into the
  Throne; down to the Pit; the vessel broken. The Journal's last lead and the end card become the game's: *done*.
- **After:** Lucan at Frosthold, a lay brother with a broom (a spot on the Stair's foot; he can't speak: his lines are
  what he does, written as such); the house, Hild, Cobb, Nan and the Redhand each with a word after (the story's);
  the Throne replayable as any boss hall.

## 6. The Undervaults (post-game)

`undervaults`: region heights, `floors: 0` (no bottom), base 75, **+1 level every two floors** (GDD §7: endless
depth), generated floors (not authored) on the `runeplate` kit mixed with the crypt and chasm stone, families `pit`
and `throne` in turn, a boss hall every five floors **(rec.)** from the bosses already built (the Heights' first, then
any) at the floor's level. Its way in: a stair down out of the Ember Pit, open once the vessel is broken. **The best
depth** is kept per slot (as stars are) and shown on the Journal and the World map; the online leaderboard (GDD §12)
stays later work. Balance: a lone 75 can't farm it; the right party at 75 holds the first floors and is beaten
somewhere past 80.

## The story as built (T1, T4)

- **Canon** (world doc v1.88 §3.4, §3.5, §5, §6, §8): the Throne as told (the road of plates across the glass to the
  half-sunk gate, barred by the Cult and opened the morning after Aurelle's letter is read, because the Kindler wants it
  seen; rune plates, pale iron cut with the Rite, a line to a plate); its three floors' places as §2 names them, with one
  addition, **a seventh seat** at the end of the Hall of Voices' row, a plain chair of new pine with a cushion, the Cult's
  for Lucan (dressing, optional). The finale as it plays (§4): the faithful bound in the Rite Hall with the order *walk
  in* (the Rite-risen); the Kindler folds his plain grey coat on the rim and walks in last, **unbound** (*"Most of them
  volunteered."*); Lucan sings; the flame goes small, blue, out; the vessel broken like old iron; the scroll dropped in
  the pit after the flame. After: his name, **Corvane Vell**, read for the first time, sewn in the coat's collar; Lucan
  stays as **Brother Luke**, mute, sweeping the Stair from its foot as the quiet sister did; the house brings the faithful
  down; Reedholm publishes the rolls, his name entered last, *freed*; the Redhand stay on the Stair for nothing; the Guild
  writes the vessel into the lamp-book and strikes it through; Lord Pellam's three-page letter. **The Undervaults**: the
  empire's iron-cuts under the pit, dug for six hundred years by hands nobody told where to stop; the Fall's light in the
  rock; the faithful who didn't volunteer gone down ahead with the last lanterns. Where the Ember came from: not said.
- **The sites' words:** `content/sites/ember_throne.json` (73–75, three floors, `hidden` with a `shut` line: the gate
  barred from inside) and `undervaults.json` (75, `floors: 0`, `hidden`, its `shut` the stair under the vessel's mouth).
  `ch6_the_glass_keep.json` gains `reveal: ['ember_throne']`.
- ***The Last Verse*** (`ch6_the_last_verse`, Prior Anselm's, given and taken in at the chapel door, 72–75, after *Into
  Her Hand*): steps `throne` (reach `ember_throne` 1), `pit` (reach 3), `vessel` (boss `the_vessel`); share 0.5, lv 75,
  gold 1800. `anselm.ink`: `anselm_verse_offer` (the house has read the letter; the gate stood open this morning; *will you
  go up and stand between them?*), `_active`, `_turnin` (after the ending: the house rang the bell twice, as it said it
  would; Brother Luke and his broom; the faithful brought down, the Kindler with them, his name said over him),
  `anselm_after_finale` (doors closed in the long corridor), `anselm_below` (the Undervaults); four greet lines by the
  chapter's state. Cobb's turn-in of *Into Her Hand* already sends the company to the prior.
- **The fight's lines** (for the renderer; the sim's mechanic is `verse`):
  - `bossLine.verse`: `['burns in the pit\'s mouth', 'cut the faithful down before they reach it; free Lucan and keep
    him standing while he sings']`;
  - a rank fed: *A rank walks into the fire* · *"the vessel burns brighter"*;
  - `bossKindlerIn`: *The Kindler walks in last* · *"Most of them volunteered." The vessel flares: keep out of its fire*;
  - `bossVerse`: *Lucan sings the last verse* · *"everything in the pit turns on him: keep him standing till it's
    sung"*; Lucan downed: *Lucan's breath breaks* · *"he'll get up and start the verse again"*;
  - `bossVerseDone`: *The flame goes out* · *"the vessel is dark and cold: break it"*; after it, small: *Lucan stops
    singing* · *"he tries to speak, and nothing comes"*;
  - `bossVesselBroken`: *The vessel is broken* · *"the faithful go free, the Kindler with them"*;
  - **the Kindler, from the rim** (three, sparing; then the canon line as he walks in): at the fight's start *"Come in,
    friends, come in. After tonight nobody need ever be tired again. Isn't that worth the climb?"*; the first rank cut
    down *"Must you, friend? They walked all this way. Let them walk the last of it."*; the first of Lucan's guards down,
    while the Kindler is still on the rim *"Leave Luke be, friend. He'll sing for us once it's lit. He has the voice for
    it. Everyone always said so."*;
  - **Lucan** (bound at the rim), at the fight's start: *"Cut me loose when you can. I know the verse. I'd like to
    finish something."*; he sings (no words shown: the old tongue); after it he has no voice.
- **The ending** (`content/ending.json`, the sim's shape: `{ id, name, cards: [{ id, title, lines }], credits: { title,
  makers, sources, last }, after: { title, lines } }`): named *Stop*; six cards, three lines each, a tap a line:
  `flame_out` *Stop*, `the_verse` *His voice*, `the_faithful` *Most of them volunteered*, `the_lip` *The Lip at dawn*,
  `the_stair` *The Stair*, `the_canticle` *The Canticle*. The credits: *Emberfall*, made by No Studios (2026-12-02); the sources line
  before everyone it's built with; *Thank you for playing. The Undervaults are open.* After: *Frosthold*
  (the bell rung twice; the stair under the pit; Anselm waiting at the chapel door).
- **After the finale** (every speaker reads `flag_finale`, the sim's, bound read-only): **Brother Luke**
  (`content/npcs/brother_luke.json`, `lucan.ink` `luke_hub`: mute, his lines what he does; the slate at his belt, wiped
  all but one corner; *SHE DID. I FINISHED IT.*); Anselm (above); Cobb (*"Stand down … Mine's: about time."*,
  `cobb_luke`: the woodpile Thursdays); Hild (a greet line, `hild_luke`: a dead pilgrim's boots from the boot room); Nan
  (`kellsrest.ink` `nan_finale`: the robes' month owed by a man in a hole; the lads ring the bell for nothing, twice
  now); Maudry (Lord Pellam's three-page letter); Ilse (the rolls published, Corvane Vell entered last, *freed*, not
  *saved*).
- **The Journal** (`story.json`): `end.heights` is the game's end, *The flame is out*; leads `throne`, `pit`, `vessel`
  (by step), `undervaults` (open, never entered), `undervaultsbest` (`{n}`, the best depth).
- **The heirloom:** `the_vessels_rim`, an amulet, *The Vessel's Rim*: *"Pale iron off the vessel's rim, cold through. The
  Guild will want it sunk in deep water. It can wait."*
- **Names checked** against canon, `content/creation.json`, `content/arena.json`, `src/sim/party.js` and `raid.js`:
  Luke, Corvane, Vell, the Vessel's Rim and the Throne's places clash with nothing.

## The sim as built (T2–T5)

- **The site** (`sites.js`): `ember_throne` as §2 (region heights, theme and kit `runeplate` on all three floors, base 73,
  `perFloor` 1, three floors, `span` 3, `plan`, `band`, families `['throne', 'throne', 'pit']`, `bosses: { 3:
  'the_vessel' }`), `hidden` (Into Her Hand's hand-in reveals it: `quests.js` `reveal`; save v59 reveals it for a slot that
  has already taken that in), `noRaid` (`raid.js RAID_SITES` leaves it out), `under: 'undervaults'` (its last floor's stair
  goes on down into that site: `hasFloorBelow`, `underAt`, `core.js descend`). Gates before each hall (7 a run), stars
  (`PAR` [16, 22]). `level.js THEMES.runeplate` (obsidian walls, basalt and the crater's glass underfoot, lava its hazard).
- **The plan** (`plans.js ember_throne`, `finale: true`: `checkPlan` allows it three floors, `PLAN_RULES.finaleFloors`;
  `checkPlan` clean): the thirteen spaces of §2's tables, floor 1 at 73 (the Ember Stores, the Rite Hall and the Throne
  Stair at 74), floor 2 at 74 (the Empty Seat, the Lamp Gallery, a 66 × 24 gallery, and the Pit Stair at 75), floor 3 at 75
  (the Pit's Rim, the Ranks, the Ember Pit 56 × 50; no offshoot: `test/plans.test.mjs` knows the finale's Pit). Every room
  on kit `runeplate` (`PLAN_OB` empty: nothing random in a middle; doorways lit by the Cult's braziers).
- **The pieces** (`world.js`, all in `DRESS_PIECES`; caps `DRESS_CAP`): `rune_plate` (one tile, FLAT: walked over; 14),
  `pale_lamp` (one tile, blocking, dark: no light to the sim; 10), `rite_altar` (2 along the back wall × 1, its anchor the
  east tile, a `block` west; a brazier each side; 1), `voice_stall` (2 × 2, its anchor the south-east tile; 6), `robes`
  (one tile, FLAT; 8). Recipes: `rune_plates` (six at uneven places), `rune_floor` (the Court of Plates' twelve),
  `pale_lamps` (the back wall's thirds and the ends), `pale_lamp_rows` (the Lamp Gallery's two broken rows, `brokenRow`),
  `rite_altar`, `voice_stalls` (four along the back wall at uneven steps and one at each end, clear of the doorways),
  `empty_seat` (the throne on the back wall's middle), `robes`, `glass_drifts` (three glass spires at the Crater Gate),
  `ember_pit` (none: **the Pit is the floor's stairwell**, `stair_back` against the Ember Pit's back wall, its struct `look:
  'ember_pit'`). `dress-audit.mjs ember_throne`: 13 rooms, 0 over a cap; `--clear` over 8 seeds (ember_throne, undervaults):
  48 floors, 0 faults; `--lines`: the sim's dressing 0 runs (the renderer's 14: the art's). The Undervaults' generated crypt
  rooms lay their sarcophagi in `brokenRow`s now (§4.6: five in a line at one step on every crypt room before; the
  generated floors are the Undervaults' alone in play).
- **The rite-risen** (`battle.js`): `{ ...ENEMIES.warrior }`, undead in both families. `throne` { zealot, rite_risen ·
  inner_priest · elite praetorian }, `pit` { rite_risen, revenant · mage (the Ashbound's) · elite zealot }.
- **The Vessel** (`the_vessel`, "The Vessel", `like: 'rite_risen'`, hp 60, atk 1.6, def 2.0, speed 0.01, xp 20, gold 60,
  escort two zealots, heirloom `the_vessels_rim` (`items.js`), `lamps.js the_vessel`, 20 souls: broken, every undead in the
  Pit lies down). Mechanic `verse`, its numbers `RANKS_S` 12, `RANKS_WARN` 1.5, `RANKS_N` 2, `RANKS_FEED` 0.04,
  `RANKS_FIRST` 4 (the first rank 8 s in), `RANKS_WALK` 0.6 (a feeder walks at that share of its pace), `RANKS_IN` 4 (they
  come up four steps in from the Ranks' doorway), `RANKS_NEAR` 9, `VESSEL_LAST` 0.6, `KINDLER_SPEED` 1.6, `FLARE_T` 10,
  `FLAME_S` 6, `FLAME_WIND` 1.6, `FLAME_LANE` 1.8, `FLAME_HURT` 0.3 (of max HP), `FLAME_PAST` 3, `VERSE_AT` 0.4,
  `VERSE_T` 20, `VERSE_BACK` 6, `VESSEL_FLOOR` 0.15, `DARK_K` 3, `LUCAN_GUARD` 1.6, `LUCAN_SIDE` 6.
  - It opens on the open floor two tiles before the pit's mouth (`pitMouth`), anchored; never moves or strikes but by its
    lanes (`bossMech` → `vesselMech`). **Lucan** is an ally member (`rivals.js makeRival`, a cleric at the hall's level,
    `steady`, actor `lucan_bound`, `lucan`, `bound`, `singing`, `verse`, `standAt`; `battle.lucan`, `battle.allies`), six
    tiles east of the mouth; he never walks or strikes (`memberTurn` skips him), bound he's nobody's to strike, and he's
    never Fallen. His **guards** are its escort, zealots at his sides holding their posts (`guardOf`, `lucanGuard`,
    `wallAt`). **The Kindler** is `battle.kindler` { x, y, state, tx, ty }, six tiles west, a figure.
  - 1, **the ranks**: every 12 s two rite-risen come up out of the Ranks' doorway, told 1.5 s (`bossRanks`); a feeder walks
    to the pit and, within 1.8 tiles of it, walks in: removed, 4 % back to the Vessel (`bossFed`), nothing paid. Its lanes
    every 6 s, at the company by turns (`bossFlame`, a `tell` kind `flame`, a lane from it past its mark; `roomTells` burns
    the party and, once he sings, Lucan).
  - 2, **the last rank** at 60 %: the Kindler walks to the mouth and in (`bossKindlerIn` walking, landed); the flare (its
    lanes every 3 s, 10 s: `bossFlare`); the ranks still walking and every rank after come to fight.
  - 3, **the last verse**: once both guards are down after the Kindler went in, or at 40 % if they fell before; 20 s
    (`bossVerse` start; `battle.lucan.verse` its progress); every foe's target and every lane is Lucan (a Shield Wall still
    turns them); downed, the verse breaks (`broken`), he stands whole 6 s on (`stood`) and starts over. Until it's sung the
    Vessel holds at 15 % (a blow there `combat` { t: 'immune' }), so it's never broken lit.
  - 4, **dark** (`bossVerseDone`, `battle.dark`): no more lanes, no more ranks, every rite-risen `still` (the company's AI
    leaves them be), the Vessel takes ×3. **Broken**: `bossVesselBroken` { ids }, `lampBroken`, `bossDown`; the Pit falls
    quiet for the visit (no waves after it: the ending).
  - The company's own default focus (`vesselFocus`, as the guard-lamp's): the Vessel in the dark; Lucan's guards from the
    Kindler's walk on; a feeder within 9 tiles of the pit; else each its nearest.
- **The finale** (`core.js`): the Vessel's first break sets `state.flags.finale = 1` (saved with the flags), reveals the
  Undervaults, and emits `finale` { first }. `finaleHome`, a command: the ending's last card sends the company to
  Frosthold's temple, only with the finale set, standing on the Throne's last floor, the Pit quiet, not on a raid or away.
  `flag_finale` and `deep_best` are bound read-only for every NPC's Ink (`moreVars`; never an NPC's `flags`).
- **The ending** (`src/ui/ending.js`, `content/schema/ending.schema.json`): `finale` { first } plays `content/ending.json`
  over everything, the sim held: a card's heading and a line a tap, then the credits (all authored in `content/ending.json` since
  2026-12-02: made by No Studios, then the lead line and everyone whose work it's built with: Luminati and three.js,
  KayKit, Quaternius, Flare and its sound's artists, IM Fell, Preact, htm, inkjs, each with its licence; the test keeps
  them in step with `assets/CREDITS.md` and `src/vendor/README.md`), then the after card, whose *Go home to Frosthold*
  sends `finaleHome`. No Skip the first time on a device (localStorage `emberfall.endingSeen`); the Journal's end card
  (once the finale is set) has *See the ending again* (`ending-replay`), skippable, which only closes. All text
  (`textContent`).
- **The last chapter** `ch6_the_last_verse` (`quests.js`, as the story's JSON: Prior Anselm's, 72–75, after *Into Her
  Hand*; `throne` reach 1, `pit` reach 3, `vessel` boss; 0.5, lv 75, 1800). Journal leads `throne` / `pit` / `vessel` by
  its step, then `undervaults` (the finale set, never entered) or `undervaultsbest` { n } (`storystatus.js`).
- **Brother Luke** (`npcs.js brother_luke`, `afield` with `flag: 'finale'`, core's `afieldOk` reads it): at [182, 197] on
  the Hospice's court east of the Stair's door. The plan's spot by the gate (165, 194) stood behind the inn (0 % in view);
  here 100 % (`visibility.mjs heights` with the finale set). He sets no flags.
- **The door** (`outdoor.js`): `THRONE_CAUSEWAY` [157,104] → [155,92] → [151,80] → [150,67], a road 4 wide (`surface:
  'cobble'`, `causeway: true`) over the crater pool, so the sim walks the causeway and not the glass; `THRONE_DOOR` [150, 68]
  in the keep's south face (exit x 148–152, y 66.5–69.5), shut until revealed; arrivals `ember_throne` and `undervaults`
  (150.5, 74.5). `visibility.mjs heights`: 18 subjects, 0 under half (the door and its arrival 100 % in view).
- **The Undervaults** (`sites.js undervaults`): `floors: 0`, base 75, `every: 2` (`deepLevel`: every room of a floor at
  75 + ⌊depth ÷ 2⌋), `cycle` (themes `runeplate`, `crypt`, `chasm`, dress `runeplate` on the runeplate floors, families
  `pit`, `throne`, each by depth), `bossEvery: 5` (`bossAt`: every fifth floor's hall, `DEEP_BOSSES` in turn: the
  rearguard, Prior Gervase, the Glass Legate, the Green Warden, the Tithe-Reeve, the Champion, the Harbourmaster, the
  Stoker, the Weighmaster, the Abbess Below), `rooms` [5, 6], `hidden` till the finale, `above: 'ember_throne'`. A deep
  hall's boss stands every time its hall is entered; its fall is no story's (`bossDown` { deep: true }: no time away, no
  heirloom, a boss's ordinary drop; the hall falls quiet). Into it: the Ember Pit's stair (`siteShut` till it's found);
  out: its first floor's stair up, into the Pit (`core.js siteFloor`, a new visit of the other site).
- **The best depth** (`state.deep.best`, floors, 1 the first): raised as the company stands on a deeper floor (`deepBest`
  { best }), never on a raid; `snapshot` `deep: { best }`, **save v59** (`persist/save.js deepFor59`: none yet; and the
  Throne found for a slot that had taken in Into Her Hand). Shown as the `undervaultsbest` lead in the Journal and beside
  the Throne's pin on the World map (`worldmap.js`).
- **Balance:**
  - **The contract at 75** (`smoke-test.mjs`): the right party 16 and 16 waves; a lone hero down at 12 s (0 waves); the
    level-78 room beats the party at 143 s (5 waves).
  - **`roomlv.mjs` at 75** (the right party at 75, a room three up, alone; seeds 1 and 2), before (`HEAD`) and after,
    identical to the wave and the second: 75 holds 15 and 15 waves (lowest 67 / 62 %); 78 beats 75 at 300 s (11 waves,
    lowest 27 %) and 222 s; alone down at 11 and 13 s. No curve step past 72.
  - **The Vessel** (`boss.mjs ember_throne 75 --floor 3`, 12 seeds): `BOSS_TUNE` [1.3, 2.2]: won 10 of 12 in 172–225 s,
    the party's lowest 34–74 % (a median 63 %); the Kindler in at 85–106 s, the verse from 134–179 s, dark 20 s later;
    the losses wipes at 119 s (in the flare and its fighting ranks) and 185 s (in the verse: Lucan downed twice). The right
    party's AI cut down every rank before it reached the pit (fed 0 in every fight; the art's strip agrees: none in 260 s). Untuned it won every fight at
    73–84 %; at 1.6 HP it folds 4 of 8: it holds or folds, as the other halls.
  - **Pace** (`pace.mjs ember_throne`, 3 seeds): 15.6–16.2 min, a median 15.9, 52 waves, 7 gates, no wipes; par [16, 22].
  - **The Undervaults** (`pace.mjs undervaults --lv 75`, new: `--lv`, `--grade`, `--gear`, and a bottomless site walked down
    to its first wipe): the right party at 75 in the raid stand-ins' kit (seasoned, Common +1) is beaten on floors 5–9
    (levels 77–79; 21–45 min, 68–146 waves); at champion grade on floors 7–10 (78–79); in endgame kit (champion, Rare +5,
    and the same at +8) it walks to floor 15 and is beaten there, in the third deep hall (the Glass Legate at 82), 70–78
    min and 252–292 waves in. A lone 75 can't farm it: down in 12 s in a level-75 room (the contract). Every fifth floor's
    hall is the wall: the first company beaten on floor 5, 10 or 15 was beaten by its boss.

## The art as built (T6)

The rounds in full: [art-critic-pass-throne.md](./art-critic-pass-throne.md).
- **The figures** (`tools/actor-lab`, variants TR1, TRB1, N42, N44, N45; baked; `renderer.js` `ENEMY_ACTOR`):
  - the rite-risen: the cultist on the hooded rig in the Cult's charcoal robe with its ember trim, ash-grey skin, the
    vessel's ember light at the breast and the Rite's token of pale iron over it, the Rite's knife; they get up off the
    floor (Lie_StandUp) and fall still when the flame goes out;
  - the vessel, built in code (`creatures.js vessel`): a squat crucible of cool pale iron a cart wide on four clawed feet,
    banded, its seam, dray rings, eight rune plates lit violet-white and slots of fire, the Ember's flame in its mouth with
    the souls' flames curling off its lip; burning, a lane struck, flaring, guttering, dark and rimed (sitdown, sit: held
    whatever strikes it), broken in two;
  - the Kindler preaching at the rim (arms up), walking in in his shirtsleeves, his coat left folded on the rim;
  - Lucan, his coat torn at the shoulder and his hands tied in front: bound (head down), singing (hands at his chest), sitting
    on the rim after, on a gold ring; Brother Luke after (undyed wool, a broom bound with a strip of his coat, a slate),
    with portrait and figure.
- **The runeplate look** (`convert.js` `KIT_LOOK.runeplate`, `_hall`, `_pit`, `_deep`, `runeDress`, `RUNE_3D`; `world.js`
  `buildRune` and four textures): black flags with plates of pale iron let in, ashlar walls with a course of rune plates lit,
  the crater's black glass flowed over the floors and the walls' tops, plates, iron ribs, glass and lava seams on the faces'
  beat; the Court the most swallowed and coldest, the Throne Room warmer, the Pit the hottest with the lava up through its
  floor. Round 1 went navy (luma 18–34): a warm grey fill, the stone paler, luma 31–42. The Ember Pit is the stairwell's look:
  a shaft with a kerb of pale iron and the old fire's dull glow far down, steps into it once the vessel's broken.
- **The pieces:** floor plates, the empire's dark lamps, the Rite's altar, the Voices' stalls, the robes, the Ember Throne in
  the glass, the Ember Stores' full lantern racks.
- **The finale** (`renderer.js`, `skillfx.js`, `world.js`, `hybrid.js`; the story agent's lines): the ranks told and
  rising, a rank walking into the fire, the flame lanes (kind `flame`), the flare, the Kindler walking in, Lucan's verse (a
  ring filling at his feet, a column over him, his breath going out to the vessel in arcs), its breaking, the flame going
  out (dark, rimed, the cold going out over the floor), the vessel broken and the faithful freed (their light up out of
  each). A banner's long sub line wraps.
- **The door:** the crater's glass black (it was a blue tarn), the causeway in the palace's plates kerbed in pale iron, the
  Throne as the flame's palace half-sunk in the glass in place of the keep card, its gate with the empire's dark lamps
  either side; the wall map pins it, the land's minimap carries it.
- **The Undervaults:** the runeplate kit's deep look, the ossuary's bones and the chasm's basalt by turns, a twentieth
  darker a floor.
- **The audits:**
  - `visibility.mjs heights throne-f1 throne-f2 throne-f3 under-f1 under-f2 under-f3`: 68 subjects, 0 under half;
  - `pathing.mjs`: heights through 298 (H4's 292), throne-f1 38, f2 4, f3 40, under-f1 41, f2 60, f3 30, each 0 over;
  - `dress-audit.mjs --lines ember_throne undervaults --seeds 8`: 48 floors, 0 runs.

## 7. The steps

| Step | What | State |
|---|---|---|
| T1 | This plan; canon (world doc), the GDD | **Done** (2026-11-30; world doc v1.88, GDD v1.173) |
| T2 | The Ember Throne's three floors, `runeplate`, `rite_risen`, the families, the door across the crater | **Done** (2026-11-30; the sim as built, above) |
| T3 | The vessel and its four phases; Lucan's verse; the contract at 75 | **Done** (2026-11-30) |
| T4 | The ending: the last chapter, the ending cards, the credits, the after (Lucan at Frosthold) | **Done** (2026-11-30; the story as built and the sim as built, above) |
| T5 | The Undervaults | **Done** (2026-11-30) |
| T6 | Art: `runeplate`, the vessel, the Kindler, Lucan bound and singing, the faithful; critic rounds | **Done** (2026-11-30; the art as built, above; still open: the vessel hides the Pit's mouth, the palace small from the Lip, the verse's arcs thin in a melee, the risen stand rather than lie down after the dark, the vessel beige under warm light, no sound cues) |
