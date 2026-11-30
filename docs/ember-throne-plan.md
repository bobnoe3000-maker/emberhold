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

## 7. The steps

| Step | What | State |
|---|---|---|
| T1 | This plan; canon (world doc), the GDD | |
| T2 | The Ember Throne's three floors, `runeplate`, `rite_risen`, the families, the door across the crater | |
| T3 | The vessel and its four phases; Lucan's verse; the contract at 75 | |
| T4 | The ending: the last chapter, the ending cards, the credits, the after (Lucan at Frosthold) | |
| T5 | The Undervaults | |
| T6 | Art: `runeplate`, the vessel, the Kindler, Lucan bound and singing, the faithful; critic rounds | |
