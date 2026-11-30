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
  `the_stair` *The Stair*, `the_canticle` *The Canticle*. The credits: *Emberfall*, made by its owner; the sources line
  before the UI's own list from `assets/CREDITS.md`; *Thank you for playing. The Undervaults are open.* After: *Frosthold*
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

## 7. The steps

| Step | What | State |
|---|---|---|
| T1 | This plan; canon (world doc), the GDD | |
| T2 | The Ember Throne's three floors, `runeplate`, `rite_risen`, the families, the door across the crater | |
| T3 | The vessel and its four phases; Lucan's verse; the contract at 75 | |
| T4 | The ending: the last chapter, the ending cards, the credits, the after (Lucan at Frosthold) | |
| T5 | The Undervaults | |
| T6 | Art: `runeplate`, the vessel, the Kindler, Lucan bound and singing, the faithful; critic rounds | |
