# Art critic pass: the Greenwood's cast, round 2

The owner, after the rest of the Greenwood shipped (914d15a): "Do the open art items". This pass picks up those items:

- the elite thorn-warden's own look;
- Thane Ivo in the clans' ochre and green;
- the Tithe-Reeve's soul-cages and his great lamp, seen live in his own hall;
- the Tally's bead, seen at the real great frame;
- a second critic round on every new figure of Act V ([greenwood-plan.md](./greenwood-plan.md) §4b–§4e), at play
  size in its own rooms.

**Status: Implemented** (2026-11-30). Round 1 for each figure is the "Art as built" note under its step in the plan.

## How it was measured

- **The Stage on Luminati** (`node tools/capture/stage.mjs --show cast --cast … --site … --floor … --room …`): each
  figure lined up in its own room, idle and in its attack. The rooms:
  - the wolf, carter and buyer on Hollin Ford Barn's Cart Track;
  - the barn-wight, tallyman, the Reeve's Clerk and Moth in the Loft;
  - the Tally beside a tallyman and the Clerk at the Great Frame;
  - the thorn-warden, boar, wolf and the Green Warden in the Root Granary's Great Oaks;
  - the Tithe-Reeve and the Unpaid in the Lamp Hall;
  - the people in the Great Oaks. The Stage takes only dungeons, so the greenwood kit stands in for Rookstead and the
    Antler Stones.

  The crops are ×0.75 of a dpr-2 capture, which is about a figure's size on a phone.
- **In play**, each figure in a real fight in its own room: the right party at the room's level, walked in, a few
  seconds on, cropped round it. The people are in their own places: Grandmother Yew in Rookstead's square, and Thane
  Ivo and Lirien at the Antler Stones with their quests given. The plain thorn-warden is cropped, then the same one is
  made an elite (staged) and cropped again a frame later, so the two shots differ only in that.
- **The bosses' mechanics** (`node tools/capture/bosses.mjs --only the_tally,tithe_reeve`), in their real halls on the
  manual clock:
  - the Tally's first bead at the Abacus Floor's great frame;
  - the Tithe-Reeve's fight;
  - a cage opened (new case `tithe_reeve (cage opened)`: the hero stood at the nearest shut cage until it opens);
  - his fall (new case `tithe_reeve (falls)`: his health put at 1 four seconds in, so it is marked staged), the
    great lamp breaking.

  `--crop 390x700` (new) takes the whole hall.
- **The Unpaid** at the Charcoal Clearing (`node tools/capture/unpaid.mjs`).
- **The befores** are 914d15a, served on its own and driven by the same tools (`--base`).

Scores are out of 10, as in [art-critic-pass-reach-cast.md](./art-critic-pass-reach-cast.md):
- **silhouette**: does it read as itself at play size, in shape alone;
- **palette**: does it sit in its room and stand out from its neighbours;
- **story**: does it say who they are.

## The figures, before and after

![The cast in their rooms, before and after](img/greenwood-critic/cast.jpg)
![In play, before and after](img/greenwood-critic/play.jpg)

| Figure | Before (S / P / St) | After | What read weakly, and the fix |
|---|---|---|---|
| Wolf | 7 / 6 / 7 | same | A grey ruff and a low brush; reads as a wolf on the moss and the Cart Track. No change. |
| Carter | 8 / 6 / 7 | same | The straw hat is the read at once. No change. |
| Buyer | 7 / 7 / 7 | same | Hood and the Cult's red. No change. |
| Barn-wight | 8 / 7 / 8 | same | Bone bound in straw; it reads even in the Loft's warm light. No change. |
| Tallyman | 6 / 6 / 7 | same | The smallest of them, a clerk's cap and ledger. It reads as the Clerk's underling, which it is. No change. |
| Thorn-warden | 6 / 3 / 6 | 7 / 6 / 7 | Its bark (0x4a3c2e) was black on the Great Oaks' dark floor, a horned blot. Now an old oak's lichened grey-brown, its moss and bronze a step up (`props.js` `thornhelm`, `barkplate`). |
| Thorn-warden, elite | 6 / 3 / 4 | 8 / 7 / 8 | It was the plain one with an orange ring. Now it has holly through the bark and red berries, and is drawn 1.22× (see below). |
| Boar | 5 / 3 / 6 | 7 / 6 / 7 | At #3a2e26 it was a black lump on the moss. Now a grey-brown coat with the bristle grizzled pale, so the ridge and hump read (`creatures.js` `boar`). |
| The Reeve's Clerk | 8 / 7 / 8 | same | Hat, lamp and ledger. No change. |
| The Tally | 7 / 6 / 5 | 8 / 7 / 7 | His black cap and pale face were the Clerk's again. Now three wide brass bands and a fist-sized pale bead on the cap, and the count's beads paler and bigger across his breast (`reckoncap`, `beadchain`). |
| The Green Warden | 7 / 3 / 7 | 7 / 5 / 7 | Only his crown showed: he was a hole in the wood. Now the crown's branches are paler and its leaves lit green, with white mistletoe, and the mantle is a step lighter, its shoulder clumps lit (`wardencrown`, `mossmantle`). Still dark by design: see Still open. |
| The Tithe-Reeve | 9 / 8 / 9 | same | Hat, hook and great ledger. His cages and lamp are below. |
| The Unpaid | 9 / 8 / 9 | same | The sheaf crown and the rows of the dead read from across the clearing. No change. |
| Grandmother Yew | 6 / 6 / 6 | same | Small, white-haired, a dark shawl; she stands at the oak's foot. No change. |
| Moth | 6 / 6 / 6 | same | A plain fair boy, as he should be. No change. |
| Thane Ivo | 8 / 4 / 7 | 8 / 7 / 8 | Red-brown head to foot. Now ochre and green (see below). |
| Lirien | 7 / 6 / 7 | same | Silver hair, pointed ears, grey-green cloak. No change. |

![The Unpaid at the Charcoal Clearing](img/greenwood-critic/unpaid.jpg)

## The elite thorn-warden

![Plain, elite, and the elite at play size](img/greenwood-critic/holly.jpg)

The owner asked for "holly grown through the bark, dark glossy leaves, red berries, bigger and heavier than the plain
one", made the way elites already get their own look. That way is the harvesters' caged soul: a prop's named part,
shown on an elite alone (`hybrid.js` hands `empty` for CAGE_KINDS, and `world.js` `placeFigure` hides `Cage_Soul`).
The holly reuses it:

- **`props.js` `holly`**: sprigs on the helm and the bark plate, named `Elite_Holly` and built hidden. Each prop's holly
  is two meshes, the leaves and the berries.
- **`figure.js` `compact`**: keeps `Elite_` parts. It dropped hidden meshes and merged the rest, which would have lost
  them.
- **`hybrid.js` `ELITE_PARTS`** (thornwarden): sends `eliteParts` for an elite that isn't a boss.
- **`world.js` `placeFigure`**: shows the parts only then. The Green Warden wears the same kit and gets none.
- **`renderer.js` `ELITE_BIG`**: thornwarden at 1.22. Its bar stays an elite's, over its head.

Round 1 of the holly was 0x1c3a1e leaves at 0.14 lying flat: black at play size, and a green sash across the chest.
Now the leaves are a glossy mid green, smaller and tipped up off the bark, and the berries are bigger and lit.

## Thane Ivo

![Before, after and in play at the Antler Stones](img/greenwood-critic/ivo.jpg)

- The antlered deerskin hood (`antlerhood`): 0x8a6a48 → ochre 0xa8823a, so it no longer reads red-brown in the wood's
  dusk.
- His variant (N37):
  - the tunic's tiles (6,0) and (2,2) are the clans' green #5a8a3c;
  - the straps and belt (1,1) and (5,0) are ochre #b8822e.
- The antlers and the moot-horn are kept.

## The Tithe-Reeve's cages and lamp, in the Lamp Hall

![The fight and his fall, before and after](img/greenwood-critic/lamp-hall.jpg)
![A cage: before; shut, with its soul and ring; open after he falls](img/greenwood-critic/cages.jpg)

What didn't read, live (root_granary floor 2, the right party at 60):
- **The cages read as lanterns.** Each soul-cage had a sheaf lit gold inside and a gold light.
- **Opening one changed nothing on screen.** Only the moment's flash showed it.
- **His shields didn't show at all.** He takes less damage for every cage still shut, and nothing said so.
- **The great lamp outlived him.** "The Tithe-Reeve's great lamp breaks" came up while it was still lit for up to a
  third of a second: the broken lamp was swapped in on the 20th frame's check, and its light was the level's, so it
  stayed on.

The fixes:
1. **The cage** (`world.js` soulcage, `cageLive`):
   - its door is three bars and their straps on a hinge, built live;
   - the hoops are open where the door is;
   - inside is a soul in the harvester's caged-soul violet, and the cage's light is violet too (`convert.js`);
   - each cage turns its door toward the camera.
2. **Opening a cage:** the door swings out over half a second, and the soul rises and goes out, its light with it.
   Once the lamp is broken (`hybrid.js` `cagesFree`), every cage stands open.
3. **On the ground** (`hybrid.js` `cagesOf`, `world.js`):
   - a breathing gold ring at each shut cage, its reach (`CAGE_AT`), filling as one of the company holds it;
   - round the Reeve's feet, a gold band and a bead for each cage, a bead going dark for each one opened.
4. **A banner** when one opens (`renderer.js`), as Teague's cage has: "A soul-cage opens" / "a soul goes free · N cages
   still shut", or "… his last shield is gone".
5. **The lamp:**
   - the great lamp is looked at every frame, so it breaks the frame he falls;
   - the broken lamp's sprite carries `lampOut`, and `world.js` puts the light under it out. A light is never removed;
     that would recompile every lit shader.

   At +0 ms the hall is dark under the banner. Before, it was still lit.

## The Tally's bead, at the great frame

![The Tally's first bead, before and after (+0, 0.7, 1.4, 1.6, 2.2, 3.0 s)](img/greenwood-critic/tally-beads.jpg)

The first bead comes 9.2 s into his fight at 55. What didn't read: the warning was a hair of light up the frame and a
small ring at its foot, which read as a lamp's glint. The frame also stands half under the boss's bar.

The fix (`skillfx.js`):
- **The warning** (`boss_beads_told`):
  - a broad amber column climbs the frame to the rail, with a bead of light riding it;
  - the tallymen's way at the frame's foot lights from inside;
  - the foot ring is wider and closing, and a pool fills it.
- **The bead landing** (`boss_beads`): a flash at the rail and another out of the way, and a bigger ring thrown out
  as the tallyman steps out.

## Still open

- **The Green Warden** is still a dark figure in a dark wood, read by his crown and eyes. A lighter body was round 1's
  "green dress", so he was lifted only a step.
- **The great frame's top rails** sit under the boss's bar at the Abacus Floor's camera. The warning now reads lower,
  at the foot and up the column, but the frame itself is half hidden.
- **The people outdoors** were scored on the Stage in the greenwood kit and in Rookstead and at the Antler Stones at
  dusk. Ivo and Lirien's crops in play are crowded by the party walked up to them.
- **The banner's lines** are new player-facing text and want the story desk's review.

## Files

- `tools/actor-lab/props.js`:
  - `holly`, `HOLLY` and `HOLLY_BERRY`;
  - `thornhelm`, `barkplate`, `wardencrown`, `mossmantle`, `reckoncap`, `beadchain` and `antlerhood`.
- `tools/actor-lab/creatures.js`: `boar`'s coat.
- `tools/actor-lab/figure.js`: `compact` keeps `Elite_` parts.
- `tools/actor-lab/variants.json`: N37's swatches.
- Re-baked:
  - `assets/actors/` `enemy_thornwarden`, `enemy_boar`, `boss_the_tally`, `boss_green_warden` and `npc_thane_ivo`;
  - `assets/models/cast.json` (`models.mjs`);
  - the bundle (`tools/render3d/build.mjs`).
- `tools/render3d/world.js`:
  - `placeFigure`'s elite parts;
  - the soul-cage's live door and soul (`cageLive`);
  - the arrears' rings and shield beads;
  - `lampOut`.
- `src/render3d/hybrid.js`: `ELITE_PARTS`, `cagesOf`, `cagesFree`, and the great lamp looked at every frame.
- `src/render3d/convert.js`: the soul-cage's light and its turn.
- `src/render/renderer.js`: `ELITE_BIG` and the cage banner.
- `src/render/skillfx.js`: `boss_beads_told` and `boss_beads`.
- `tools/capture/bosses.mjs`: the cage and fall cases, and `--crop`.
