# ARPG motion: moving, fighting and reacting like an action RPG

**Proposal, with a prototype behind `?motion=arpg` (2026-12-19).** Nothing in play changes until the owner says so: the
flag is off by default, the sim is untouched (smoke hash `89684d101ebaea3f`), and every balance number is as it was.

The owner, 2026-12-19:

> "Re evaluate and plan and design the moving, combat animations and NPC actions to be more like an AAA action rpg like
> diablo 3 or similar.. show me a plan and prototype"

**Decided** (the owner, 2026-12-19: "Steer only still no tappable skills"): the hero stays steer-only, with autobattle,
and with no tappable skills and no dodge button. So the feel of a fight has to come from two things: how well the
autobattle *reads*, and how quickly the hero answers the stick. The dodge clips (`Dodge_*`) can still be used, but only
as a reaction the AI or the sim makes (a unit stepping out of a tell), never as a button.

**Phases 3 and 4 built (2026-12-20), the sim's side, behind a second switch that is off by default**: the *Action-RPG
rules* (`src/sim/arpg.js`), on from ☰ → Developer → Prototypes → **Action-RPG rules (sim)** (or `?rules=arpg`), handed to the
sim as its `arpg` command as the slot loads, saved in the slot (v62) and replayed. Off, the sim is as it was (smoke hash
`89684d101ebaea3f`). On, the stick cuts the hero's wind-up and the pack takes turns, flanks, keeps its range, wakes together
and staggers, with the balance contract holding (§6.4). The two switches are separate: the motion is presentation, the
rules are the sim's.

The aim is the genre's conventions, not anyone's assets: movement that answers at once, blows with weight, foes that
react to being hit and fight as a pack. Nothing here copies a specific game's moves, names or look.

- [How the figures move today](#1-how-the-figures-move-today)
- [The re-evaluation](#2-the-re-evaluation-measured)
- [The design, area by area](#3-the-design-area-by-area)
- [What is presentation and what is sim](#4-what-is-presentation-and-what-is-sim)
- [The prototype](#5-the-prototype-motionarpg)
- [The numbers](#6-the-numbers)
- [Roadmap](#7-roadmap)
- [Risks](#8-risks)

## 1. How the figures move today

The pipeline from the sim to a posed model, each frame:

1. **The sim** (`src/sim/battle.js`, `core.js`) moves units at 20 Hz and counts what they do:
   - `atkN` ticks when a swing starts, with `atkKind` light `a` / `b`, `heavy` or `cast`;
   - `hitN` ticks when a blow lands;
   - `hp`, `down` and `dead` mark a death;
   - the blow itself lands `WINDUP` (0.18 s) or `WINDUP_HEAVY` (0.38 s) after the swing, on the ticks: 3 ticks (0.15 s)
     or 7 ticks (0.35 s) later.
2. **The animator** (`src/render/anim.js`) picks an atlas cell for each unit: one of 8 facings and a baked frame.
   - The walk steps with the distance travelled.
   - Swings alternate light A and B.
   - A flinch, a fall that holds, fidgets, and a stride that settles on a stop.
3. **Luminati** (`tools/render3d/world.js` `placeFigure`) poses each KayKit model *from that cell*:
   - it turns the model to the cell's octant, eased at 16/s;
   - it plays on between the baked frames, and puts the model back on the cell's frame when it falls behind;
   - a clip change is a hard cut;
   - the Vault's leap and the dash already pose a model by hand (`src/render/leap.js`, `moves.js`: a legs layer).
4. **The feel pass** (`docs/combat-fx.md`): hit-stop on heavy blows, a camera jolt, a wind-up glow, every skill's effect.

So the models can do far more than they're asked to. They're driven by a sprite animator's choices: eight facings, a few
baked frames, and no blending.

## 2. The re-evaluation (measured)

**How it was measured.** `tools/capture/motion.mjs` plays each scene on the manual clock at 60 fps, at the phone's
390 × 844, twice: without the flag and with it. Both pages start from the same sim: the loads are driven on frames of no
time, so no tick runs before both are ready. The prototype is presentation only, so the two runs are the same fight. The
tool checks it: at every tick both pages saw, every unit's place and health matched (worst difference 0 in every scene).
A tick can land one frame later on one page than the other, because the manual clock starts from each page's own
`performance.now()`.

It traces Luminati's own models (their bones' world matrices, `__lumFigs` under `?dev`), not the atlas cell. The scenes:

- **run**: Thornwick's square. The hero is steered right, reversed, turned 90° up, swept round a 270° curve, then let
  go (`STICK` in the tool).
- **fight**: the Old Barrows on the Stage. Fighter, rogue and cleric at level 4, their skills in play, against the
  Ashbound's pack (minions, a warrior, a crossbow, a caster).
- **deaths**: the same fight, close up round the party at 2×.
- **idle**: a level-6 fight against crossbows and casters.

The measures:

- **Facing.** The model's yaw against the sim's own heading (`p.vx`, `p.vy`):
  - the time from the stick's reversal (and from the 90° turn) until the model is within 10° and stays there;
  - the mean and worst error through the curve, and how many distinct facings it showed.
- **A pop.** A bone's turn this frame against its turn the frame before. A smooth clip turns about as much each frame;
  a hard cut turns at once. It's the largest over the hero's 41 bones, in degrees, leaving out the frames next to a
  hit-stop's hold.
- **Slip.** A planted foot's travel along the floor while it's within 0.025 units of its lowest, in CSS px per stride
  of 4.5 tiles.
- **Impact.** For each swing, the frame where the weapon hand moves fastest relative to the body, less the frame of the
  sim's blow (its `hit` event from where the swinger stands), in ms.

### Scores

Each area is scored 0–10 against the genre's conventions. **Before** is the game as it ships; **after** is
`?motion=arpg`.

| Area | The convention | Before (measured) | Score | After (`?motion=arpg`) | Score |
|---|---|---|---|---|---|
| Facing | Any heading, the body turns at once | 8 octants, eased: through the curve 19.4° mean error, 35.4° worst, 65 distinct facings | 4 | any heading: 6.4° mean, 9.7° worst, 90 facings (part of the error is the draw's own tick behind the sim) | 8 |
| Turn, start and stop | A reversal reads in a quarter second; no snap on a stop | a reversal in 333 ms, a 90° turn in 183 ms; hard cuts on setting off and stopping | 5 | a reversal in 267 ms, a 90° turn in 133 ms; crossfades of 0.10 / 0.14 s | 8 |
| Feet and blends | Planted feet, no pops | a planted foot slips 6.0 px a stride; a bone jumps up to 109° between frames (99th percentile 42°): stepped baked frames and hard cuts | 4 | 2.5 px a stride; at most 19° (99th percentile 18°) | 8 |
| Attacks | Wind-up, a snap into contact on the hit, a hold, recovery; variety; swinging on the move | A heavy blow's fastest moment 242 ms before the sim's blow (median); 20 % of swings within ±25 ms; the strike slower than the wind-up (0.11×); two light swings; cut when the unit moves | 3 | 87 % within ±25 ms (heavy: 25 ms before the blow, median); the strike 2.1× the wind-up's speed; three swings; upper body over the legs | 7 |
| Hit reactions | Direction, knockback, stagger | One 4-frame flinch, no direction, no shove; cut when it moves | 2 | Lean away from the striker, a shove that returns, Hit_A/B, a stagger for heavy blows and crits | 7 |
| Deaths | Variety, a throw on the killing blow, bodies that stay | One clip; no throw; the body dissolves 0.75 s after the blow | 3 | Death_A/B, thrown along the blow, lying 3.5 s, then sinking | 7 |
| Between blows | A combat stance, aims, channels | The town idle in a fight | 2 | Stance, aim, channel, shuffle | 6 |
| Spawns and aggro | A beat as a foe comes on | Skeletons rise from the floor; no aggro beat | 4 | A skeleton's taunt | 5 |
| The pack | Surround, not stack; ranged spacing; attack tokens | The sim's six stations round a target and an outer ring, personal space, the melee spread drawn apart; no tokens, no flanking, no ranged band for foes | 5 | Unchanged (sim work: §3.7) | 5 |
| Town life | People notice you | They look up and face you within 7 tiles, in octant steps; fidgets | 4 | The same, turned continuously and eased | 5 |
| Steering | The body answers the stick | The sim is quick (60 tiles/s² on, 85 off, 14 rad/s turning); the model lagged it | 6 | The model keeps up; a landed swing's recovery breaks off for the stick | 7 |
| **Mean** | | | **3.8** | | **6.6** |

The prototype lifts what can be lifted without touching the sim. What's left, to reach 8+ across the board, is mostly
sim work:

- the pack (tokens, flanks, a ranged band);
- staggers that cost a foe time;
- a stick that can cancel a wind-up.

Then come per-family reactions and the effects drawn from the model's hand (§7).

**After phase 2 (2026-12-20, §5.1, §6.5)**, scored the same way: hit reactions 7 → 8 (each family its own shove, lean and
flinch; the creatures built in code flinch and fall to the side the blow came from; a stagger held); between blows 6 → 7
(a ranged foe aimed on 59–66 % of its frames, from none; trails on the blade, 2.2° from it at the median); town life
5 → 6 (the head first, then the body; a glance now and then). The mean, 6.6 → 6.9 with the presentation alone; the sim's
phases (§6.4) are scored there.

## 3. The design, area by area

The principle throughout: **the sim says what happened and when; the presentation decides how it looks.** Every rule below
that only changes a pose, a facing, a blend or an offset that returns to zero is presentation, and the prototype builds it.
Every rule that changes who stands where, when a blow lands or how long a unit is out of the fight is sim work, and it
goes through the balance harness and the replay hash (§4).

### 3.1 Locomotion: the body answers the stick

- **Continuous facing.** The model faces the way it actually moves, not the nearest of eight octants. It turns at up to
  720°/s, eased over its last few degrees so a stop doesn't snap. A unit standing still faces its target the same way.
  - The heading is this frame's own step, not a smoothed velocity: a 70 ms smoothing read as the body turning late.
- **Lean and bank.** The body tips into its acceleration, up to 9°: forward as it sets off, back as it brakes, in toward the
  middle of a turn. It is a tilt of the whole model about its feet, from the smoothed acceleration, so a 20 Hz step
  doesn't jitter it.
- **Sampled, not stepped.** Every clip is sampled at the display rate. The run's phase comes from the distance covered over
  the measured stride, so the feet are planted whatever the speed. Today's model is held to the baked frames and plays on
  between them, and is pulled back when it runs ahead: the feet hitch.
- **Crossfades.** Every change of pose blends out of the pose it left, inertially (from the last pose shown, so no second
  clip is sampled):
  - setting off 0.10 s, stopping 0.14 s, idle changes 0.20 s;
  - into a swing over the first 55 % of its wind-up (0.08 s light, 0.19 s heavy: at a flat 0.06 s, then 0.12 s, the hand
    whipped out of the stance faster than the strike itself), out of it 0.16 s;
  - a death 0.08 s.
- **Steering (steer-only, decided).** In the prototype, the hero breaks off a swing's recovery the moment the stick moves
  him on, once the blow is in; the blow itself still lands, as the sim says. The sim already accelerates the hero at
  60 tiles/s², brakes at 85 and turns his heading at 14 rad/s.
  - **Built (phase 3, the Action-RPG rules on):** the stick pushed more than 60° off the swing's target cuts the wind-up
    on the tick it's taken (the blow doesn't land; 35 % of the interval left to wait; a strike's MP back; `combat`
    `{ t: 'cut' }` and the hero's `cutN` for the presentation to break off the clip). Held toward the target, the stick
    plants the hero until the blow lands. Steered into reach of a foe ahead (within 45°), a melee hero swings as he
    arrives, without letting go. The autobattle takes him back 0.3 s after the stick is let go (it was 0.5).

### 3.2 Attacks: anticipation, snap, hold, recovery

A blow lands where the sim says: `WINDUP` after the swing starts, counted on its ticks, so 0.15 s for a light blow and 0.35 s
for a heavy one. The clip is **time-warped onto that moment**:

- **Contact measured from the clip.** For each KayKit swing, its contact is the moment the weapon hand moves fastest, and
  its top is the moment the hand is slowest before that. Both are measured once, by forward kinematics on the source model
  (`tools/actor-lab/motion.mjs` → `assets/motion/motion.json`). The bake's hand-set impact frame is kept for shots and
  spells, whose release isn't the hand's fastest moment.
- **Anticipation.** The clip reaches its top in the first half of the wind-up, eased.
- **Snap.** It accelerates through the strike into contact (as t^1.6), fastest at contact, exactly when the sim's blow lands.
- **Hold.** It stays near contact for 50 ms (80 ms heavy), on top of the hit-stop the feel pass already adds.
- **Recovery.** The rest of the clip plays over 0.30 s (0.45 s heavy).
- **Variety.** Light blows cycle through three swings: the actor's two, and a third that suits its weapon (a stab for a 1H
  blade, a kick for the unarmed, a chop for dual blades).
- **On the move.** A unit that swings while it runs swings with its upper body over the running legs: a mask from the spine
  up.

### 3.3 Hit reactions

- **Direction.** The blow's own event (`combat` `hit`: where it landed and where the striker stood) gives the direction. The
  body leans away from the striker: 12° for a light blow, 19° for a heavy blow or a crit.
- **A shove that comes back.** The figure is pushed along the blow, 0.16 tiles (0.42 heavy) in 70 ms, then eased back
  over 0.36 s to exactly where the sim has it. It is an offset that ends at zero, so it can never desync. Bosses take a
  quarter of it, elites 60 %.
- **A flinch over everything.** `Hit_A` and `Hit_B` in turn, laid over whatever the unit is doing: the upper body alone
  while it runs or swings, so a flinch never stops the legs. A swing in progress keeps going, with the flinch at 45 %.
- **Stagger.** A heavy blow, a crit or a boss's blow plays the flinch longer (0.55 s) with the bigger lean and shove.

### 3.4 Deaths

- **Variety.** `Death_A` and `Death_B` by turns. `Death_B` is a 2.6 s stagger and fall. Its last 70 % is played over
  0.75 s, so the body is down 0.25–0.35 s after the blow, as with `Death_A`. Played at a flat 1.7×, it was still
  standing half a second after the kill: the first deaths capture showed it.
  A skeleton's own collapse (`Death_C_Skeletons`) is its A.
- **Thrown by the killing blow.** The body slides along the blow over 0.42 s, 0.55 tiles × (0.45 for a light blow, 1 for a
  heavy blow or a crit, plus up to 0.8 more for overkill), with a hop for a heavy one and a small spin.
- **Corpses linger.** Today the slain dissolve over the last 0.35 s of the sim's 1.1 s. In the prototype they don't
  dissolve: a body lies where it was thrown for 3.5 s after the sim lets it go, then sinks into the floor over its last
  second. At most 10 lie at once (the oldest sink early), never a boss, and none from another scene.

### 3.5 In a fight, between blows

- **A combat stance.** A melee fighter stands in `2H_Melee_Idle` between blows, not the town idle.
- **Ready.** As its next blow comes due (`cd` < 0.45 s), a crossbow or a bow raises to aim (`1H`/`2H_Ranged_Aiming`) and a
  caster channels (`Spellcasting`).
- **A shuffle.** The weight shifts: a small sway in facing and place.
- **Creatures** built in code have none of these clips. They play their idle 25 % faster in a fight, and take every hit,
  shove, lean, fling and crossfade.

### 3.6 Spawns and aggro

- **A taunt.** A skeleton taunts (`Taunt`) the first time it comes on: 0.8 s, over its legs if it's already walking.
- **Spawns.** The skeletons' rise from the floor is kept as it is, now blended. The living still walk in out of the dark.
- **Plan.** Every foe gets an aggro beat (a turn and a rear), and a pack shares its alert: the first to see the party calls
  the rest (a sim rule, §7).
  - **Built (phase 4, the rules on), at the spawn points:** a band stands calm at its posts until one of it sees the
    company (10 tiles), is struck, or a second passes; then the whole band wakes on one tick, each with a 0.25 s beat
    (`combat` `{ t: 'alert', pack }`: the presentation's turn and rear). A room's wave rises already come for you: calm
    there, the company walked out to it and split up (measured, §6.4).

### 3.7 The pack (built: sim, the Action-RPG rules on; §6.4)

The sim already gives foes six melee stations round their target, an outer ring as a queue, a body's personal space, and
formation reach (the back line counts as further). What the genre adds:

- **Attack tokens.** At most N foes swing at one target at once (N = 2 or 3); the rest circle and threaten. This reads as
  a pack, and it's tunable as difficulty.
- **Flanking.** A foe that has waited takes a station behind or beside the target.
- **Ranged spacing.** Ranged foes hold a band (keep away, step back when a melee closes) and spread round so their lanes
  don't stack.
- **Reactions with weight.** A heavy blow staggers a foe for real (its next swing pushed back). A boss's tell is stepped out
  of with a dodge (`Dodge_*`), by the AI itself: the same rule that today walks the party out of a Kingstone tell, drawn as
  a dodge.

Each of these changes who is where and when: sim work, behind a default-off flag, measured against the contract.

**As built** (`src/sim/arpg.js` the numbers, `src/sim/battle.js` packMelee, packRanged, foeStruck, calmPack):

- **Tokens:** N = 2, held from the swing to 0.8 s after its blow; a foe without one waits at its station. Bosses neither
  take nor need one.
- **Flanking:** a foe that has waited 0.5 s on a token prices the stations in front of its target (where it faces) up to
  2.5 tiles dearer, so it goes round to the side or back.
- **Ranged band:** after each shot a ranged foe has 0.6 s to step back from any member within 3.5 tiles (round a wall
  behind it); it still shoots whenever its shot is ready, from where it stands, and sidesteps a fellow shooter's lane.
  (Stepping back without end had the company's blades chasing shooters round the room, away from their healer.)
- **Staggers:** a member's heavy blow or crit holds a foe's feet and its next action 0.35 s / 0.25 s (an elite half; 30 %
  less a level the foe stands above the striker, a tenth left at three up; never a boss), then not again for 2 s. Its blow
  already winding still lands: a stagger isn't a hold.
- **Dodges out of tells** are phase 2's (drawn), on the rule that already walks the party out of a tell.

### 3.8 Town life

- **Done.** Today the townsfolk look up when the hero comes within 7 tiles and face him. In the prototype that turn is
  continuous and eased, and they track him as he passes.
- **Built (phase 2, §5.1).** A head turn first, the body after it (within 4.5 tiles); with nobody near, a glance aside
  now and then.
- **Plan (presentation).**
  - Idle variety: weight shifts, `Cheer` at a festival.
  - Walkers that step aside, by the sim's own separation, drawn with a turn.

## 4. What is presentation and what is sim

| Area | Presentation only (safe: no hash, no balance) | Needs the sim (replay hash and the balance contract) |
|---|---|---|
| Facing, lean, bank | Continuous facing, turn rate, lean (**prototype**) | — |
| Clip playback | Sampled clips, crossfades, masks, the run's stride sync (**prototype**) | — |
| Swings | Time-warp onto the sim's blow, the variety cycle, the upper body over the legs (**prototype**) | Wind-ups per weapon or skill (`WINDUP` is one number for every light blow); a swing the stick can cancel (**built**, the rules on) |
| Hit reactions | Direction, lean, the returning shove, the flinch, the stagger's look (**prototype**) | A real stagger (a heavy blow pushes the foe's next swing back: **built**, the rules on), a knockback that moves the unit |
| Deaths | Variety, the fling, corpses lingering and sinking (**prototype**) | — (the corpse is drawn after the sim lets it go) |
| Between blows | Stance, aim, channel, shuffle (**prototype**) | — |
| Aggro | A skeleton's taunt (**prototype**) | A shared alert, foes waking in a pack (**built** at the spawn points, the rules on) |
| Pack | — | Attack tokens, flanking, a ranged band (**built**, the rules on), dodges out of tells |
| Steering | Breaking off a landed swing's recovery (**prototype**) | Cancelling a wind-up with the stick, a swing on arrival, the hand-back at 0.3 s (**built**, the rules on) |

What the sim side costs, and how it's measured:

- **The replay hash.** Each sim rule changes `smoke-test.mjs`'s recorded session. It goes in behind a mode flag that is off
  by default, the hash held, until the owner turns it on. Then the hash moves once, with a save-version note if any state is
  durable (none of these are: tokens, stagger and alerts are per fight). As built, the flag itself is durable: the slot's
  `arpg` (save v62), set by the `arpg` command, so a session played with it replays with it (§6.4).
- **The balance contract (AGENTS.md rule 6).** Attack tokens and staggers both lower what a wave deals per second, so the
  contract's "a room three up defeats the right party" and "no healer is worn down at 6" are the ones to watch.
  `tools/balance/roomlv.mjs` at 3/6/9/12/15, solo and party, before and after, with `--src` at the commit before. Tokens
  probably need foes' damage raised to keep the same pressure in fewer, harder blows.
- **Determinism.** All of it is plain sim code: no new randomness unless it has its own `streamSeed` stream (a flank's
  pick), detmath for any angle, and iteration in array order.

## 5. The prototype (`?motion=arpg`)

Add `&motion=arpg` to any URL: `index.html?motion=arpg`, or with a scene, e.g.
`?dev&scene=stage&show=fx&site=barrows&floor=1&room=big&lv=4&motion=arpg` for a fight on the Stage. Without the flag,
nothing below runs: the animator's pick is passed on as it was, and world.js poses every figure as before.

**From the menu** (the owner, 2026-12-20: "I want to access this via the dev menu"): ☰ → Developer → Prototypes →
**Action-RPG motion**, a switch. It's kept on the device (`render3d/settings.js` `motion`), so it holds on a phone's home-screen
launch with no flag in the URL. Both the renderer and Luminati read it once as the page loads (`motionArpg`, by the same rule in `world.js`), so flipping
it saves the slot and reloads. A URL's `?motion=arpg` or `?motion=classic` still wins for that page (the captures' before and after).

**The files:**

- `src/render/motion.js` (new, `@ts-check`, pure, no DOM)
  - Per unit, from the animator's pick and the sim's state and `combat` events, it builds the pose handed on as `a.mo`:
    - the facing (a continuous octant);
    - a lean vector;
    - an offset (the shove, the fling, a corpse's sink);
    - up to four layers (a clip by name, how far through it, its weight, whole body or upper body);
    - a cut counter and its fade.
  - State lives in a WeakMap; the pose object and its layers are one each per unit, reused every frame.
  - `turnToward`, `swingU`, `knockAt`, `flingAt` and `fadeW` are pure and tested (`test/motion.test.mjs`).
- `src/render/anim.js`
  - The pick also says which clip it chose and how far through it (`ck`, `cu`). It returns the same cell as before.
- `src/render/renderer.js`
  - With the flag, the picker is wrapped by motion.js.
  - The slain don't dissolve; they're kept lying for 3.5 s after the sim lets them go (`corpses`).
- `src/render3d/hybrid.js`
  - Hands `a.mo` on to Luminati.
- `tools/render3d/world.js` (rebuilt into `src/vendor/luminati-80e1aa6/`)
  - `poseMotion`: the layers sampled from each clip into a 41-bone buffer, blended in the clips' own space (an upper-body
    mask from the spine up), crossfaded out of the last pose shown, then the heroic pass, frame, build and plumb, as
    figure.js's `pose` does.
  - `leanFigure`: the lean as the root's pitch and roll about its feet.
  - The continuous yaw, and the offset.
  - `extrasOf`: the added clips loaded per model from `assets/motion/`.
- `tools/actor-lab/motion.mjs` (new) → `assets/motion/`
  - The clips the prototype adds, per KayKit model: bones and animations alone, channels held at rest dropped.
    1.3 MB in all (1.6 MB with phase 2's dodges), never fetched without the flag; `assets/models` is untouched.
  - `motion.json`: every actor's style, clips and spans, and every swing's measured contact and top.
  - `test/motion.test.mjs` checks it's current with the cast.
- `tools/capture/motion.mjs` (new)
  - The measure and the films. For the same scene on the same seed, it loads a page without the flag and one with it,
    and drives both on the manual clock. They line up frame for frame because the prototype is presentation only.
  - It traces the models themselves (Luminati's figures under `?dev`: `__lumFigs`, `__figKeyOf`).
- `test/browser/run.mjs`
  - A check that `?motion=arpg` runs a real fight with its models posed by the layers, blows landing, the slain thrown and
    lying, and no page errors.

### 5.1 Phase 2 (the look pass) and phase 5's presentation half (built 2026-12-20)

The owner, 2026-12-20: "Do everything not done yet". Everything below is still behind the same flag (`?motion=arpg`),
presentation only: this pass changes nothing in `src/sim` (smoke hash `89684d101ebaea3f`), and the captures' two pages are
the same fight (worst difference 0 at every tick, §6).

- **Each family its own reaction** (`tools/actor-lab/motion.mjs` → `motion.json`, each actor's `t`: knock, lean, flinch,
  fling, multipliers on §3.3–3.4's numbers). Three tables multiply: by weapon style (`TUNE_STYLE`: a two-hander is shoved
  0.8×, dual blades and casters 1.15×), by creature kind (`TUNE_KIND`) and by KayKit model (`TUNE_MODEL`: the minion
  1.15×, thrown 1.2×). Some kinds:

  | Kind | Shove | Lean | Flinch | Thrown |
  |---|---|---|---|---|
  | golem | 0.12 | 0.2 | 0.25 | 0.15 |
  | rat | 1.5 | 1.2 | 1 | 1.6 |
  | goblin | 1.25 | 1.2 | 1 | 1.3 |
  | wraith | 1.4 | 0.7 | 0.7 | 1.4 |
  | fire beetle | 0.7 | 0.6 | 1 | 0.8 |
  | Furnace Nine | 0.05 | 0.1 | 0.15 | 0.1 |

  A golem rocks and is barely moved; a rat is knocked a third of a tile and thrown further than a skeleton.
- **Creatures built in code flinch and fall to either side.** `tools/actor-lab/creatures.js` `mirrorClip` builds each
  rig-less creature's `Hit` and `Death` again, mirrored left for right (its paired bones swapped, each rotation reflected
  across the body's plane), as `Hit2` and `Death2`. The blow's side picks which (the striker left of the body: the mirror),
  where a KayKit figure takes `Hit_A` and `Hit_B` by turns. The creatures on a KayKit rig (the goblin, the wraith, the
  golem, the region bosses) keep their own one flinch and fall.
- **The trails and glints from the model's own hand.** world.js measures each figure's held piece once (its far end along
  its longest axis, in the hand bone's space), projects its tip and grip every frame onto the screen and keeps the last 12
  (`hands(key)`, handed on by hybrid.js `handsOf`). `fx.js` `weaponHand` draws the arc, the stab, the cast and the shot
  from those samples and from the motion's own swing (`a.mo.sk`, `st`, `sT`: which swing and how far through), so the
  trail follows the blade the model actually swings, at any facing. A figure with no held piece, or without the flag,
  draws from the atlas's anchors as before. A swing the motion gave up (a dodge) draws none.
- **The company rolls out of a tell.** When a member of the party (the hero too) is inside a tell that hasn't landed
  (`sim.battle.tells`, `hazards.js` `inTell`, read only) and its step carries it out within 0.4 s, it plays one of KayKit's
  four dodges for 0.36 s: facing the tell, the clip by its step against that facing (`dodgeOf`: forward, back, left,
  right). Once a second at most; a swing whose blow has landed gives way to it. No new sim event was needed: the tells
  and the step are already state. Only the company's models carry the dodges (`Dodge_*`: 56 KB more for each of four
  models, 41 KB for the hooded rogue, whose shipped model has `Dodge_Forward`).
- **Townsfolk turn their heads.** Within 4.5 tiles of the hero, standing, a townsperson's head and chest turn to him first
  (world.js `lookFigure`: 70 % in the head, 30 % in the chest, at most 69°), and the body follows, eased, at 180°/s (a
  fighter turns at 720°/s). With nobody near, each glances aside now and then (1.8 s every 7 s, on its own beat by its seed, to
  either side by turns).
- **Aim and channel, readable.** A crossbow's, a bow's and a caster's ready (`Aiming`, `Spellcasting`) starts 0.9 s
  before its shot instead of 0.45, and is its stance between shots: the ranged styles' `stance` is their aim, so a shooter
  stands aimed rather than in a melee guard.
- **The sim's rules, drawn** (the second switch's events, §6.4; with the rules off the sim sends none): the hero's swing
  the stick cut (`combat` `{ t: 'cut' }`) blends out at once (0.1 s) instead of playing on; a stagger
  (`{ t: 'stagger', secs }`) holds the flinch at its peak for its seconds, with the big lean; a woken band
  (`{ t: 'alert', pack }`) turns its heads to the company's nearest member together, over 1.1 s.

**Fixed on the way: the classic animator had played no swing since v1.147** (2026-11-23). In `anim.js`, the line that
starts a swing's clip (`s.atkClip = C[s.atkKey]`) had been swallowed by the comment before it, so every swing showed the
idle or walk frame, and no weapon trail was ever drawn (`fx.weapon` reads the clip). Fixed in its own commit with a test
(`test/motion.test.mjs`): the game as it ships now swings again. This also changes phase 1's "before" in §2 and §6: those
were measured against a game whose figures didn't swing at all. §6.1 gives both.

**What it doesn't do yet** (§7):

- an aggro beat for foes other than the skeletons (the creatures built in code have no rear or roar to play);
- idle variety beyond the glance (a weight shift, `Cheer` at a festival);
- the creatures on a KayKit rig have one flinch and one fall each.

## 6. The numbers

All from `tools/capture/motion.mjs` and `figperf.mjs` on this machine: software GL (SwiftShader) on a 4-core cloud box.
The frame times are only good for before against after on the same machine, never against a phone.

### 6.1 Motion (the hero, `run`; every fighter, `fight`)

| Measure | Before | `?motion=arpg` | Target (§7, phase 1) |
|---|---|---|---|
| Reversal: stick reversed → facing within 10° of the sim's heading | 333 ms | **267 ms** | ≤ 350 ms |
| 90° turn | 183 ms | **133 ms** | — |
| Facing error through a 270° curve: mean / worst | 19.4° / 35.4° | **6.4° / 9.7°** | ≤ 10° mean |
| Distinct facings shown through the curve | 65 (eased between octants) | **90** | — |
| A bone's jump between frames: worst / 99th percentile (run) | 108.8° / 42.0° | **19.4° / 18.1°** | ≤ 30° |
| Same, in the fight (40 s) | 111.4° / 103.1° | **65.7° / 39.9°** | ≤ 30° (the worst: the strike meeting its hold) |
| A planted foot's slip | 6.0 px a stride | **2.5 px a stride** | ≤ 3 px |
| Swings: the hand's fastest against the sim's blow, median (mean of its size); share within ±25 ms (40 s fight, 30–39 swings) | heavy −242 ms (222), light +8 ms (47); 20 % | **heavy −25 ms (18), light +8 ms (44); 87 %** | ±25 ms for 80 % |
| The strike's speed over the wind-up's (median; > 1: the blow is the swing's snap) | 0.11 | **2.09** | > 1 |
| The same sim on both pages | — | worst difference 0 at every tick, a tick at most a frame apart | 0 |

Notes:

- **The facing's error.** Part of what's left is the draw itself: it shows positions one tick behind the sim, whose heading
  is the measure's reference (50 ms at 150°/s is 7.5°).
- **Impact before.** A heavy swing's fastest moment is the hard cut into it: the hand jumps to the clip's first frame,
  a quarter second before the blow. After that the swing plays slowly, so the strike is a tenth of that jump's speed.
  - The light swings line up better (+8 ms median), but they're spread wide (mean 47 ms off).
  - The baked impact frame is 3/16 s (188 ms) in, while the sim's light blow lands at 150 ms.
  - A swing is cut short once the unit moves.
- **Impact after.** The light swings' outliers (10 % at −175 ms) are the crossbow's and the caster's shots. Their `hit`
  is the bolt landing, a flight after the release. The release itself lands on the sim's (the bake's hand-set frame), so
  these are shots measured against the wrong moment, not swings out of time.

### 6.2 What it costs

- **Posing.** world.js `poseMotion` against figure.js `pose`, the ms a frame for every figure posed, timed in the page:

  | Scene | Figures | Before | `?motion=arpg` | Clips sampled a figure a frame |
  |---|---|---|---|---|
  | Thornwick's square (`run`) | 25.5 | 1.65 ms | 1.79 ms (+8 %) | 1.0 |
  | The Barrows fight, 40 s at DPR 1 | 4.3 | 0.34 ms | 0.47 ms (+39 %) | 1.32 |
  | The Barrows fight, close up (`deaths`) | 5.8 | 0.55 ms | 0.58 ms | 1.35 |

  The crossfades cost no second sample: they blend out of the pose last shown (a 41-bone buffer). The overlays (a flinch,
  a swing over running legs, a taunt) are the second samples.
- **figperf** (`node tools/capture/figperf.mjs [--query motion=arpg]`):

  | Scene | Draws | Triangles | Frame (median / 95th) |
  |---|---|---|---|
  | Town square, before | 428 | 722,081 | 583 / 617 ms |
  | Town square, `?motion=arpg` | 428 | 722,081 | 567 / 600 ms |
  | Barrows fight, before | 119 | 271,475 | 167 / 200 ms |
  | Barrows fight, `?motion=arpg` | 129 | 282,575 | 183 / 217 ms |

  - In the square, the draws and triangles are the same: the same models, posed differently. It is within Thornwick's
    gate of 429 draws and 725k triangles.
  - In the fight, the 10 more draws are a body still lying (the corpses).
  - The frame times are software GL with a capture running beside them: noise of ±10 %.
- **Download.** Nothing more without the flag. With it, `assets/motion/`: 1.3 MB for the nine models (66–187 KB each)
  and a 70 KB `motion.json`. Each is fetched when the first figure of that model is drawn.
- **No allocation in the loop.** Each unit has one pose object, with its four layers, reused every frame. Each figure
  has four `Float32Array`s of 410 floats, made once. The lean is the root's own rotation.

### 6.3 The films and sheets

Side by side, before on the left and `?motion=arpg` on the right, 390 × 844 at DPR 2, 30 fps, H.264 (High, yuv420p,
faststart): they play on a phone.

- `arpg-run.mp4`: Thornwick, the stick scripted: off to the right, reversed, up, a 270° curve, let go (7.5 s, cropped
  round the hero at 2×). Also `arpg-run-square.mp4`, the whole square from the middle (an earlier path, behind the
  Crossed Keys at times).
- `arpg-fight.mp4`: the Barrows fight, the whole phone frame (13 s).
- `arpg-deaths.mp4`: the same fight close up at 2× (10 s): swings, flinches, a kill, the body lying.
- `arpg-idle.mp4`: crossbows and casters at 6: the stance, the aim and the channel between blows (9 s, the whole frame).

The stills in this doc (`docs/img/motion/`, before over after):

![The knight's heavy chop, before (top) and ?motion=arpg (bottom), every 0.1 s: the sword raised and brought down on the blow](img/motion/swing.jpg)

![Running, before (top) and after (bottom): the octant against the true heading, the lean, the reversal](img/motion/turn.jpg)

![A kill, before (top) and after (bottom), every 0.17 s: the stagger on the killing blow, the fall (Death_B), the body still there](img/motion/death.jpg)

![Between blows at 6, before (top) and after (bottom), every 0.2 s: the knight and the skeletons in a combat stance instead of the town idle](img/motion/stance.jpg)

The stance is the plainest of these to see. The aim and the channel weren't plain in any still: they're small at the
phone's scale, and this room's ranged foes keep to the edge. Judge them in the film (`arpg-idle.mp4`), and they're the
first thing the look pass (§7, phase 2) should check close up. The idle scene's swings:

- 82 % within ±25 ms after, against 7 % before;
- the strike 2.8× the wind-up's speed after, against 1.7× before.

A small film is in the repo: [`docs/img/motion/arpg-deaths.mp4`](img/motion/arpg-deaths.mp4) (780 px wide, 1.0 MB).
The rest are made again with `node tools/capture/motion.mjs all --video --sheet`, about two hours on the cloud box:
they're 6–13 MB each, too big for the repo. The numbers above are its `summary.json` and `--remeasure`, with the 40 s
fight from `fight --dpr 1 --secs 40`.

### 6.4 The sim's phases: steering and the pack (the Action-RPG rules, `src/sim/arpg.js`)

**Built (2026-12-20), behind the second switch, off by default.** ☰ → Developer → Prototypes → **Action-RPG rules (sim)**
(`render3d/settings.js` `rules`, or `?rules=arpg`): the page reads the device's setting as it loads and hands it to the
sim as a command, `{ type: 'arpg', on }` (core.js: a boolean, refused mid-fight). The sim keeps it in `state.arpg`, saved
in the slot only when on (save v62; a v61 save loads with it off), and the command is in the session's log, so a session
played with it replays to the same hash (`test/arpg.test.mjs`). The sim never reads the URL or the device. Off, nothing in
`arpg.js` is read: the smoke replay's hash is `89684d101ebaea3f`, as it was.

What's in it, each rule's numbers in `ARPG` (`arpg.js`), applied in `battle.js`:

| Rule | As built |
|---|---|
| A wind-up cut | The stick more than 60° off the swing's target (or the target 0.75 tiles past reach) cuts the hero's swing on the tick it's taken: no blow, 35 % of the interval left on the cooldown, a strike's MP back. Guards, heals and leaps (`begin`) aren't swings: they land |
| Planted | The stick within 60° of the target holds the hero's feet until the blow lands (core.js integrate asks `battle.planted`) |
| A swing on arrival | Steered into reach of a foe within 45° of the stick, a melee hero swings at once, the stick still held |
| The hand-back | The autobattle walks the hero on 0.3 s after the stick is let go (0.5 with the rules off) |
| Attack tokens | Two melee foes at most swing at one member at once, a token held from the swing to 0.8 s after its blow; the rest wait at their stations. Bosses take none |
| Flanking | A foe that has waited 0.5 s prices the stations in front of its target up to 2.5 tiles dearer: it goes round |
| A ranged band | After each shot 0.6 s to step back from a member within 3.5 tiles; it shoots whenever its shot is ready, wherever it stands; a sidestep off a fellow shooter's lane (within 1.6 tiles) |
| A shared alert | A spawn point's band (or a stand's wave) stands calm at its posts until one sees the company (10 tiles), is struck, or 1 s passes; the band wakes on one tick, each with a 0.25 s beat. Not a room's wave (below) |
| Staggers | A member's heavy blow 0.35 s, a crit 0.25 s: the foe's feet and its next action held (an elite half, 30 % less a level above the striker, never a boss), then none for 2 s |
| Pressure | `foeAtk` 1: no compensation needed, measured (below) |

**The targets.**

- **A reversal mid-swing reads in ≤ 100 ms: met.** `node tools/balance/steer.mjs` (a lone hero, twelve of its own swings
  each met with the stick pushed straight away):

  | | Rules off | Rules on |
  |---|---|---|
  | The swing over, from the push (fighter L10 / rogue L8) | its blow lands 100 / 300 ms later (median; worst 300 / 300): 24 of 24 land | **cut on the tick the push is taken (0 ms): 24 of 24**, so it shows on the next frame drawn (≤ 50 ms of input, one tick, plus the draw's tick behind) |
  | The heading within 10° of the stick | 50 ms | 50 ms (the sim's turn was already quick from a standstill; the blow was the lag) |
  | The hand-back (let go, nothing in reach) | 500 ms | **250 ms** |
  | Steered at a foe, the stick held | no swing while steered (0 blows in 21 tries) | **a swing within one tick of coming into reach** (median 50 / 0 ms), 26 blows in 24 tries |

- **A pack never stands stacked (≤ 1 foe within 0.9 tiles of another in a fight's sample): met, with the rules off too.**
  `PACK=1 node tools/balance/roomlv.mjs … [--arpg]`, sampled every 0.5 s of the fight: the most pairs of foes within 0.9
  tiles of each other in one sample was 0 in every run off and on (the right party at 3, 6, 9, 12, 15 for 300 s; a lone hero
  at 6 and 15; the right party three up), but one sample at 6 with the rules on (one pair, 1 of 408 samples). The
  screen-space personal space (`separate`) already parts a pack: stacking wasn't the problem the target feared.
- **What the rules change in a fight** (same runs, off → on):
  - ranged foes inside 3.5 tiles of the nearest member: 18–35 % of their samples in the right party's fights → 9–14 %;
  - melee foes waiting on a token: 0 → 2.2 % (a lone hero at 6), 9.0 % (a lone hero at 15), 0–1.3 % (the right party);
    with waves of five at most, one in three of them ranged, and swings at most every 1.3 s, two at once was already the
    most (the most melee foes mid-swing at one member: 2, off and on), so the tokens bind mostly on a lone hero;
  - staggers: 32 (at 3) to 80 (at 12) in a 300 s fight; one alert a band at the spawn points.
- **Room waves aren't calm.** Calm, a room's wave stood while the company walked out to it, and the company split, the
  fighter to one foe and the rogue and cleric to another: the right party at 24 Downed at 223 s in a room it holds with
  the rules off (seed 777). A room's wave rises already come for you, as before.

**The balance contract (AGENTS.md rule 6) holds with the rules on.** `ARPG=1 node smoke-test.mjs` (the contract's own
lines, every band from 1 to 75, with the rules on): every line true, `SMOKE_OK`. Over six seeds at every third level from 1 to 36
(the contract's room, the same harness, scratch):

| | Rules off | Rules on |
|---|---|---|
| The right party at its level, 300 s: Downed / short of 10 waves or Fallen in the first five | 21 of 78 / 2 | 14 of 78 / 3 |
| A room three up: the right party's fall, mean | 194 s (76 of 78 fall) | 196 s (78 of 78) |
| A lone hero at its level: down at, mean (1 / 3 / 6) | 92 / 92 / 35 s | 99 / 99 / 34 s |

`tools/balance/roomlv.mjs` at 3/6/9/12/15, solo and party (the hero and the tavern's hires 1 and 3, seeds 20260807, 777,
4242; waves, and how it ended):

| Level | Party, off | Party, on | Three up, off | Three up, on | Solo, off | Solo, on |
|---|---|---|---|---|---|---|
| 3 | 24 / 23 / 23 held | 24 / 24 / 24 held | down 239 / 278 / 263 s | down 289 / 218 / 241 s | down 87 / 83 / 89 s (4 waves) | down 110 / 89 / 92 s (4–5) |
| 6 | 18 / 17 / 17 held | 17 / 16 / 17 held | down 166 / 152 / 195 s | down 197 / 146 s, held 300 s (12) | down 37 / 39 / 36 s (1) | down 37 / 36 / 37 s (1) |
| 9 | 15 / 15 / 14 held | 15 / 15 / 14 held | down 199 / 190 / 148 s | down 265 / 122 / 154 s | down 17 / 16 / 16 s (0) | down 18 / 18 / 17 s (0) |
| 12 | 14 held, 13 down 280 s, 14 held | 15 / 15 / 15 held | down 159 / 184 / 168 s | down 180 / 163 / 259 s | down 15 / 15 / 13 s (0) | down 16 / 15 / 15 s (0) |
| 15 | 14 / 14 / 14 held | 14 down 290 s, 14 / 15 held | down 120 / 123 / 240 s | down 220 / 151 s, held 300 s (11) | down 14 / 14 / 12 s (0) | down 16 / 14 / 15 s (0) |

The tuning that got there: tokens and staggers took 14 % off what the right party took a second (L6 9.9 → 8.1, L24 58.4 →
51.0), and a flat `foeAtk` 1.15 put it back but broke the right party at 21–33 (its fights a step longer, the waves the
same). The staggers grew with a fight's length (more heavy blows and crits on tougher foes), so three up came easier than
the same level: a stagger now fades with the foe's level over the striker's (30 % a level) and waits 2 s, not 1, between;
the band's unending step back had the blades chasing shooters away from the healer, so it's 0.6 s after a shot; the room
waves' calm went (above). With those, no compensation: `foeAtk` 1.

**Elsewhere.** `boss.mjs` (seeds 20260807, 777, 4242): Wickham Keep's hall at 6, the Redhand Captain down in 58 / 57 / 61 s
off, 64 / 58 / 59 s on; the Praetory's at 72, the Glass Legate down in 2 of 3 both ways (149, 139 s and a wipe at 61 s off;
144, 138 s and a wipe at 41 s on: a boss takes no token and no stagger, his escort does). `camps.mjs --n 6`: the right
party wins every one of six spawn points (the Spit at 2 to the Greenwood's boars at 52) six of six both ways, in the same
time (7–11 s) and as low (81–97 %); a lone fighter at its level as often (the Picket at 5: 6 of 6 off, 5 of 6 on; the
Graves at 17: 0, 1; the boars at 52: 3, 3).

**Not yet:** the rules haven't been played on a real phone; they're the owner's to turn on. (The presentation now draws
the cut, the stagger and the alert with the motion's switch on: §5.1, §6.5.)

### 6.5 The look pass (phase 2) and each family's reactions (phase 5's presentation)

From `node tools/capture/motion.mjs run,fight,dodge,creatures,deaths,idle --video --sheet --dpr 2` (2026-12-20, beside two
other sessions' browsers on the same box, so its frame times are noisier than §6.2's). **Before is now the classic game
with its swings back** (§5.1's fix), so the impact rows differ from §6.1's before, which was a game with no swing at all.

| Measure | Scene | Before (classic) | `?motion=arpg` |
|---|---|---|---|
| The trail drawn against the blade the model swings: the angle between them on screen, median / 90th percentile (frames drawn) | fight | 4.6° / 22.2° (479) | **2.2° / 17.4°** (606) |
| | dodge | 3.4° / 21.5° (740) | **2.7° / 17.5°** (1012) |
| | creatures | 2.9° / 19.5° (563) | **2.0° / 14.7°** (756) |
| | deaths (close up) | 2.9° / 13.9° (185) | **2.4°** / 15.4° (221) |
| | idle (crossbows, casters) | 10.4° / 40.7° (383) | **3.8° / 22.3°** (592) |
| The ranged foes aimed (crossbow, caster) while not swinging: share of their frames | fight | 0 % | **59 %** |
| | deaths | 0 % | **61 %** |
| | idle | 0 % | **66 %** |
| Members stepping out of a tell, frames rolling | dodge | 0 of 61 | **20 of 61** (4 rolls in 10 s, every one `Dodge_Backward`: facing the tell, stepping away) |
| The most a live foe is shoved off the sim's spot (tiles) | creatures | 0 | **golem 0.03, rat 0.31** |
| | fight / dodge | 0 | skeleton minion 0.24, skeleton rogue 0.27; the Wickwife 0.22 |
| Swings within ±25 ms of the sim's blow; the strike's speed over the wind-up's | fight (13 s, 13 swings) | 15 %; 1.72 | **69 %; 1.38** |
| | dodge (17 swings) | 29 %; 1.58 | **94 %; 2.08** |
| | creatures | 41 %; 1.73 | **59 %; 1.44** |
| | idle (17 swings) | 0 %; 1.60 | **82 %; 2.76** |
| A bone's jump between frames, worst / 99th | fight | 139° / 106° | **65.7° / 43.5°** |
| The run (§6.1's measures) | run | as §6.1 | as §6.1: reversal 267 ms, 90° 133 ms, the curve 6.4° / 9.7°, slip 2.5 px, jumps 19.4° / 18.1° |
| The same sim on both pages | fight, deaths, idle, dodge, creatures | | worst difference 0 at every tick |

Notes:

- **The trail's error.** Close up (`deaths`, 2×) the atlas's trail was already near the blade at the median, and its
  90th percentile came out 1.5° worse from the hand: the few frames of a blade pointing into the screen. What's left is
  mostly that: its tip and grip project close together and their angle swings on a pixel. From the atlas, the error is
  the octant the atlas was drawn at against the model's own facing, and the atlas's frame against the model's moment in
  its swing.
- **The impact rows.** Short scenes: 13 to 17 swings each. The classic idle's 0 %: its light swings' fastest moment
  42 ms before the blow at the median, 75 ms after at the 90th, none inside ±25 ms. The light swings' outliers are still
  the shots (a bolt's `hit` lands a flight after its release, §6.1). The creatures' own clips (a rat's, a golem's) are
  timed by the bake's impact, not measured on a model. The 13 s fight's strike over its wind-up came out under the
  classic's (1.38 against 1.72) where §6.1's 40 s fight had 2.09: too few swings to call, and the next fight capture
  should be the 40 s one again.
- **The rules' events** (the cut, the stagger, the alert) don't happen in these scenes: the captures run with the sim's
  rules off. They're checked in `test/motion.test.mjs` (§5.1); a capture with `&rules=arpg` on both pages is the next
  measure.
- **The run's two pages** differed by 0.44 tiles from 2.0 s (0 before it): the tool's scripted stick is pushed by the
  frame, and that tick came a frame later on one page than the other (frames 29 and 30), so one page's tick took one more
  push. It's the capture's own input, not the presentation: every fight, which has no scripted stick, is 0.
- **Cost.** figperf with the flag off and on (`--query motion=classic`, `motion=arpg`): the square 428 draws and 722,081
  triangles both ways, within Thornwick's gate (429 and 725k); the Barrows fight 119 / 271,475 off, 129 / 282,575 on
  (the body lying). Frames (median / 95th): the square 600 / 633 ms off, 617 / 717 on; the fight 200 / 350 off, 183 / 217
  on, all with other browsers running. The posing per frame, in the page: the fight 0.65 ms off, 0.97 on; the dodge 1.16
  and 0.94; the creatures 0.82 and 1.00. The head turn is two bones' quaternions a looking figure; the hand's samples are
  three projections a figure that holds something, into a ring made once (`Float32Array`), no allocation a frame. The
  idle scene: 0.61 ms off, 0.77 on.
- **Download.** `assets/motion/` 1.62 MB (was 1.32): the company's dodges; `motion.json` 74 KB with each actor's tuning.

The stills (before over after):

![A rogue stepping out of the Wickwife's tell, every 0.07 s: before (top) the rogue runs out; after (bottom) it turns to the tell and hops back out of it (Dodge_Backward), and the dagger's trail follows the blade](img/motion/dodge.jpg)

![Wendel at his door as the hero runs past, every 0.2 s: before (top) his whole body snaps round an octant; after (bottom) his head turns to the hero first, the body after it](img/motion/look.jpg)

The aim and the channel are measured (above: two thirds of a ranged foe's frames aimed, against none) but still small in
a still at the phone's scale: judge them in `arpg2-idle.mp4`. The films, side by side as §6.3's (`arpg2-run.mp4`,
`arpg2-fight.mp4`, `arpg2-dodge.mp4`, `arpg2-creatures.mp4`, `arpg2-deaths.mp4` and `arpg2-idle.mp4`), are made again with
the command above. They're 6–13 MB each, kept out of the repo.

## 7. Roadmap

Each phase ships behind its flag and is measured with `tools/capture/motion.mjs` (the numbers in §6 are its output) and
`figperf.mjs`. A phase is done when its targets hold on a real phone.

| Phase | What | Kind | Targets |
|---|---|---|---|
| **1. Motion core** (the prototype, hardened) | Continuous facing, lean, sampled clips, crossfades, the time-warp, hits, deaths, corpses, stances | Presentation | Facing error through a curve ≤ 10° mean; reversal ≤ 350 ms; no pose jump over 30° between frames at a clip change; foot slip ≤ 3 px a stride; impact within ±25 ms of the sim's blow for 80 % of swings; pose cost ≤ 0.6 ms a frame for 20 figures on a mid phone; no new shader programs |
| **2. Look pass** (**built**, 2026-12-20: §5.1, §6.5) | Per-actor tuning (shove, lean, stance per weapon), a head turn in town, `Dodge_*` drawn when the AI steps out of a tell, fx trails from the model's own hand (the effects still read the atlas's 8 octants) | Presentation | The art critic's pass (not yet); the browser suite's figure checks (**pass**); the trail on the blade (**2.2° median, 17° at the 90th, from 4.6° and 22°**) |
| **3. Steering** (**built**, 2026-12-20: the Action-RPG rules, on, not default; §6.4) | A stick push cancels the hero's wind-up (the blow doesn't land), the autobattle's 0.5 s hand-back, the hero's first swing on arrival | Sim (behind a flag) | Hash held off (**held**: `89684d101ebaea3f`); the contract's numbers within 2 % on (**the contract's lines hold**; over six seeds a room three up falls at 196 s against 194); a reversal mid-swing reads in ≤ 100 ms (**cut on the tick the push is taken**) |
| **4. The pack** (**built**, 2026-12-20: the same switch; §6.4) | Attack tokens, flanking, a ranged band, a shared alert, real staggers | Sim (behind a flag) | `roomlv.mjs` at 3/6/9/12/15 solo and party: every contract line holds (**held**, and `ARPG=1 node smoke-test.mjs` every band to 75); a pack never stands stacked (≤ 1 foe within 0.9 tiles of another in a fight's sample: **0, one sample in 408 at 1**) |
| **5. Content** (the presentation half **built**, 2026-12-20: §5.1, §6.5) | Each foe family's own reactions (a golem doesn't flinch, a rat skitters), death clips for the creatures built in code, more clips through `motion.mjs` | Both | Every actor in `motion.json` has a flinch, a death and a stance (**a flinch and a death each, two of each for every KayKit figure and every creature without a rig; a stance for every armed KayKit style; the creatures stand in their own idle, 25 % quicker in a fight**); a golem shoved under a fifth of a skeleton (**0.03 tiles against 0.24**) |

Turning it on for everyone (dropping the flag) waits on phase 1's targets on a real phone, and the owner's word.

## 8. Risks

- **The phone's cost.** Each figure samples 1 to 4 clips a frame instead of 1, and blends 41 bones. Measured in §6: the
  pose cost per frame, the draws and the frame time in figperf's square and fight. Mitigations if a phone struggles:
  - sample a far figure every other frame;
  - figures past the nearest 12 on the old path;
  - skip the crossfade's blend when it's under 5 % (most frames).

  The added clips are 1.6 MB, fetched only with the flag; turned on for everyone, they'd want trimming (the 2.6 s
  `Death_B` is 50 KB of it) or a sampled rate.
- **Determinism.** The prototype reads the sim and never writes it. Its state is in WeakMaps, its pose is one object per
  unit (`a.mo`), the smoke hash holds, and the browser suite's replay parity holds. The sim phases (3, 4) are where
  determinism is at stake: §4's rules.
- **Readability of tells.** More motion is more noise. The wind-up glow and the warning rings stay the tell, and the
  time-warp keeps every blow's contact *exactly* where the sim lands it, so a tell is never contradicted.
  - The prototype's lean, shove and flinch are small (≤ 19°, ≤ 0.42 tiles), and less on bosses, so a boss's tell pose
    isn't hidden by its own flinch.
  - Watch the stance: a combat idle that moves a lot could hide a wind-up. The stance is the KayKit 2H idle, which is still.
- **Effects drawn from the atlas.** Done in phase 2: with the flag, the trails and glints come from the model's own hand
  (2.2° from the blade, median). A figure with no held piece still draws from the atlas.
- **Corpses.** Ten bodies lying is ten more skinned figures, with their shadows, for 3.5 s. They're capped, sunk, never
  bosses, and dropped at a scene change.

## 9. Over it: the AAA look's `life` part (`?look=life`, a PROTOTYPE, 2026-12-24)

The AAA look (docs/aaa-look-proposal.md) builds its motion on this prototype: `?look=aaa` or `?look=life` turns
`?motion=arpg` on with it, unless the page says `?motion=classic`. Off, nothing of it runs. All of it is presentation: the
sim's ticks are the same, every unit's place and health the same at each (the films' `sameSim`: worst 0).

| What | Where | Measured |
|---|---|---|
| **Capes as cloth.** KayKit's cape is a rigid board on the chest; a 5 × 6 grid of points is simulated and the sheet bent over it: wind, the air of a run, the legs and back it lies on, never over the shoulder, at most 4 % longer than sewn. The sheet is cut finer (84 triangles to 336) and hangs in three uneven folds, their valleys darkened down the cape's own swatch, its hem as wide as its waist (KayKit's narrows: an egg from behind); it lies on the heels and the arms too, and a turn swings it to a side only as far as what that hand holds leaves it room, so it clears the shield | `tools/render3d/look/cloth.js`, `life.js` | the hem's travel standing, CSS px: 1.4 underground, 2.3 in calm air, 6.1 as gusts cross; off the board running 4–12, a reversal 19–23; 0.02 ms a cape a frame |
| **Breath and weight.** Every standing figure breathes, shifts its weight, stands its own way; under 40 % health it droops | `life.js` | the head's travel standing: 0.5 → 2.7 CSS px, 3.5–4.5 for the townsfolk's wider shift |
| **Something to do.** Each person standing about does one small thing for 2.6 s in every 7–11, on their own beat: a word with a free hand, a look about, the shoulders rolled back, a rock on the heels | `life.js` `beatOf` | the hand's travel in a word: 12 CSS px; by the well in the square, the share of pixels moving over 16/255 a sixth of a second: 3.5 → 4.4 % |
| **On guard.** The stance's legs under the actor's own arms, and KayKit's Blocking laid over them (0.42 with a shield, 0.3 with two knives): the two-hander's stance had brought the sword and the shield together into one shape | `motion.json` `arms`, `guard`; `motion.js` | |
| **A boss's entrance and his body.** He shouts as he comes on (1.35 s, dropped to swing); killed, he lies 7 s where he fell, then sinks (the others 3.5 s; the vessel, which is no body, dissolves as shipped) | `life.js` `roar`, `renderer.js` `BOSS_CORPSE_S` | his body gone in one frame → lying |
| **Dust.** A scuff under a running foot out of doors and dry (the hero's, and those beside him), a breath of it where a body lands | `life.js` | 3 particles a step, 1 on Quality low |
| **A blow holds two, not the world.** The striker and the struck stop 50–110 ms (the struck shivers), then catch up; the world's own hold is kept for a Vault landing, one of us falling and a boss's fall | `motion.js` `{ life }`, `renderer.js` `WORLD_STOPS` | the stick never stalls for a companion's crit |
| **Falls the way of the blow.** Death_A goes over backward, Death_B on its face (measured on the clips): the one the blow's way, the body turned the rest | `motion.js` | |
| **Bones.** A skeleton under a heavy blow, a crit or a big overkill comes apart into the six parts its weights allow, tumbles, lies, sinks; bosses never | `scatter.js` | still in under 2 s; at most 6 at once (3 on Quality low) |
| **The camera.** It leads a walk (34 px at most), leans toward the middle of a fight, shakes in fractions of a pixel, pushes in 7 % for a boss's entrance and 5.5 % for his fall; the stick drops a push-in | `src/render/director.js` | a crit's jolt: 9 ms → over 100 ms on screen; overlay against world 0.26 px at most; the hero held to 41–58 % of the width, 46–49 % of the height on a walk |
| **One gust.** Capes, hung lanterns and the kit's banners take the same fronts | `gust.js`, `banners.js` | +1 draw, +320 triangles in the square |

Quality low: half the capes (four), two constraint passes, three skeletons in pieces, one particle a step, the figures past
the nearest eight posed every other frame (the square: 17 figures, 13 posed a frame; on High past the nearest fourteen, which
is seldom more than one); no pass and no texture on either. Tests: `test/look-life.test.mjs`.
