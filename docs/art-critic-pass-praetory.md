# Art critic pass: the Praetory, the Glass Keep and the Hospice Charnel (the Heights, H4 and H5)

The Heights' third band, the Praetory (69–72, two floors: the Guard House and the Glass Keep), and its secret, the Hospice
Charnel (75), built to [heights-plan.md](./heights-plan.md) §4c and the world doc §3.4. The art work covered:

- the Praetorians (the Empress's bound guard), the Glass Legate, the guard-lamp (built in code, a prop and a boss) and Brother
  Cobb, with his portrait and character-window figure;
- the Barracks Chapel on the parked `frostkeep` look: the altar, the lamp hung on its chain over the floor, Cobb at the door;
- the Glass Keep: the parked palace frozen, a retint and one dressing family (rime, drifts, glass); the Charnel's ossuary
  frozen the same way;
- the effects for the sim's events: `standing`, the chain coming down, the guard's shares of a blow, the lamp breaking and
  the guard lying down, the Legate's call to attention and the Praetorians called out of the ranks;
- the doors on the Heights' overland (the Praetory's watch gate, the Charnel's cellar door), the wall map and the minimap;
- the audits, and the critic rounds on the atlases, the Stage, the real rooms and the bosses' strips.

The models are the Stair's and the Soulcracks' art, H2 and H3 ([art-critic-pass-heights.md](./art-critic-pass-heights.md),
[art-critic-pass-soulcracks.md](./art-critic-pass-soulcracks.md)), measured the same way.

**Status: Implemented** (2026-11-30).

## How it was measured

- **The atlases**, each new actor's idle cell at 3× on a dark ground, facing S, SE and N, with a blow, its stand-up and its
  fall: the first bake (a scratch tree, `BAKE_OUT`) beside the shipped one.
- **The Stage on Luminati** (`node tools/capture/stage.mjs --show cast --cast enemy_praetorian,boss_glass_legate,
  boss_guard_lamp,npc_brother_cobb,enemy_legionary,enemy_revenant --clips idle,walk,attack,death --site praetory --floor 0
  --room the_guard_hall`): the four new figures in the Guard Hall beside Highmarch's legionary (whose silhouette the
  Praetorian keeps) and the frost revenant (whose frost he must not read as).
- **In play** (`node tools/capture/rig.mjs <shots.json>`): every space of the three floors as its fight opens (`at:
  "part:<id>"`), and the two doors on the Heights' overland at day and dusk.
- **Light**, as numbers: the mean luma (0–255) and saturation of each room's middle (`x 60–330, y 300–500` of a 390 × 844
  frame), against the floors the frozen looks are made from: the parked warm palace (`glass_keep`, Highmarch's old second
  floor), the Haddow Crypt's ossuary, the Old Barrows' floor 2 and the Soulcracks' Glass Garden, all in the same rig.
- **The bosses** (`node tools/capture/bosses.mjs --only guard_lamp,glass_legate --crop 390x700`, new cases `guard_lamp`,
  `guard_lamp (standing)`, `guard_lamp (chain)`, `guard_lamp (broken)`, `glass_legate`): the lamp 4 s into its fight; a
  fallen Praetorian's 4 s to his standing; Cobb's key from its telling through the drop; the lamp broken (staged: its health
  put at 1 once it's down); the Legate's call from its telling through its landing and end.
- **The audits:** `visibility.mjs heights heights-town praetory-f1 praetory-f2 charnel-f1` and `pathing.mjs heights praetory-f1
  praetory-f2 charnel-f1` (the three floors new to both lists), and `dress-audit.mjs --lines praetory hospice_charnel` for §4.6.

Scores are out of 10, as in H2 and H3: **silhouette** (does it read as itself at play size, in shape alone), **palette** (does
it sit on its ground and stand out from its neighbours), **story** (does it say who they are).

## The figures

![Each new actor's atlas: the first bake (left) and as shipped (right)](img/praetory-critic/atlas.png)
![The cast in the Guard Hall, idle, walking, in a blow and falling](img/praetory-critic/cast.jpg)

| Figure | Round 1 (S / P / St) | Shipped | What read weakly, and the fix |
|---|---|---|---|
| Praetorian | 7 / 6 / 6 | 8 / 7 / 8 | Highmarch's legionary (the knight, the tower shield carried in front, the galea) kept whole, so a line of them is a wall of shields, in the Guard's own colours: blackened plate fitted in gilt, the Guard's purple-black, a white crest. They are bound: a mask of pale iron where the face was, its slits lit the guard-lamp's violet-white (the story's: the light that stands them up). Three hundred winters on them: snow frozen on the crown, rime crusted on the pauldrons, icicles off the brim, the shield's top and the pauldrons' rims. Not lit from inside, as the revenants are: white frost on dark steel, so they read on the frostkeep's cold flags. Round 1 had a crust of frost over the shield's top third; in a line of shields it read as a white band across the wall: the snow and icicles along the top edge alone now. His fall is Death_A, his stand-up KayKit's Lie_StandUp. |
| The Glass Legate | 6 / 5 / 6 | 8 / 7 / 8 | The Ashbound officer Aurelle left at her letter, on the skeleton: a legate's gilt cuirass gone dark, an officer's band, the Guard's cloak frozen stiff with frost on its folds, a crested helm worn side to side with a laurel; the crater's glass grown in at every joint (the story's: the neck, shoulders, elbows, knuckles, hips, knees), violet-white and lit, black glass among it (the Soulcracks' `glassOf`); the sealed letter-case at his left hip on its strap, leather bound in pale iron, its red wax unbroken. Round 1's crest in the cloak's purple-black read as a beret from the front; it's bleached white now, the Guard's. Round 1's case in black leather was lost on his harness (a red dot at the hip): the red-brown of an old case, half again as big. 1.5× in his hall. |
| The guard-lamp | 7 / 5 / 7 | 8 / 7 / 8 | Built in code (`creatures.js guardlamp`), not on a rig: a six-sided lantern of pale iron a man and a half tall on a three-footed pan, banded at its foot, waist and eave, the Guard's laurel in gilt round its waist, a crown of spikes at its eave, a pyramid roof and a ring with the chain's last links off it. Its clips are its own: Idle (the flame breathing, the lantern still), Hit (it rocks), Attack and Heavy (its light flares: the guard soaks for it), Death (it goes over on its side, its glass gone and the flame out). Round 1 burned the pale gold first drafted; the story's look then arrived, "burning the Soulcracks' violet-white", and the panes and the Praetorians' mask slits went to it. In the chapel round 1 it burned out white (the panes near white at an emissive of 1.5 over pale iron, the lamp's light at 7): the iron a step darker, the panes a lilac, its glow 1.0, its light 4. |
| Brother Cobb | 6 / 4 / 6 | 7 / 7 / 8 | The story's look: stocky and short (Barbarian, 0.93 tall, a broad chest), bald with a grey fringe, ruddy, grey stubble; the house's undyed wool in a short tunic, a rope belt, a leather apron, his forearms bare; a great ring of old pale-iron keys at his hip; a pale-iron pin at his collar, a lamp in a ring (the Praetory's badge); boots wrapped in sacking. Round 1's wool swatches mapped by the barbarian's dark leather gradient and came out cocoa brown all over (the tiles were probed by colouring each column and row of the swatch sheet, below): the wool now lightened at both ends of its ramp. The key ring on his hip's side read as a sliver: turned toward the front, thicker. |

- **The swatch probe** (Barbarian): the tunic is tile [0, 1], the upper arms [1, 1], the fur collar [7, 0], the bracers, belt and
  straps [6, 0], the hands [7, 2], the legs [7, 1], the boots [3, 2], the trim [2, 1] and [2, 2].
- **Their light** (`fx.js`): the Praetorians' blades pale steel under rime, a cold white spark; the Legate's sword grown with
  the crater's glass, its blows throwing shards (`shards`); the lamp strikes nothing, its style the violet-white if ever drawn.
- **Standing up**: a Praetorian who falls while the lamp burns lies as he fell (his fall held at its last frames, never
  faded: `renderer.js` `lainAt`), and plays Lie_StandUp when he stands (`stood`). A Praetorian walking into a wave fades in, as
  the living do.

## The Barracks Chapel and the guard-lamp

![The guard-lamp 4 s into its fight: hung on its chain over the altar, its guard round it, Brother Cobb at the door](img/praetory-critic/lamp.jpg)

- **The altar** (the sim's `chapel_altar`, `world.js` `altar`): a block of the fort's dressed stone on a step, a frontal of
  the Guard's purple-black stiff with frost, the Guard's badge on it in gilt (a lamp in a ring), two cold iron candlesticks,
  snow lodged along its back, rime at its foot.
- **The lamp hung** (`renderer.js` `LAMP_AIR`, `anim.js`): the boss's own model drawn 2.6 units over the flags (its figure's
  `air`, `hybrid.js`), no ring under it, its bar over it. Out of its fight it's the same model stood in (`hybrid.js`
  `lampStill`): hung in its idle before the fight, lying broken on the flags after (its fall's last frame, `clipEnd`).
- **The chain** (`world.js` `lampFrame`): thirty links of pale iron, instanced, straight up from the lamp's ring into the dark
  over the chapel; shivering while Cobb's key is told (the sim's `lampDue`); coming down with the lamp (`LAMP_FALL` 0.32 s,
  falling as a weight), the links that would go under the flags heaped beside it. **Its light** is one of Luminati's spell
  lights over the lamp's glass wherever it is, violet-white, out when it's broken.
- **Brother Cobb** stands in the chapel's doorway from the Guard Hall (the sim's `battle.cobb`) on a gold ring, as a person
  met in a dungeon does, facing the lamp; he turns his key as the chain is told.

## The lamp's fight

![Cobb's key: the chain told, shivering, the lamp dropping and landing, its guard closing round it](img/praetory-critic/chain.jpg)
![A fallen Praetorian: the lamp's light gathering in him for 4 s, and his standing](img/praetory-critic/standing.jpg)
![The lamp broken: its glass bursting, the guard lying down](img/praetory-critic/broken.jpg)

- **Standing** (`bossStanding` coming, its wind 4 s; `skillfx.js` `boss_standing_told`): the lamp's violet-white gathering in
  him as he lies, a column of it standing over him from the first, thin and faint, thickening and climbing, motes rising off
  him, a ring on the floor closing in, and a star in its last half second; landed (`boss_standing`): a flash at his mask, a
  ring thrown out, his stand-up, and the story's small banner *A Praetorian stands up again · while the lamp burns*. Round
  1 drew the motes alone: in a melee they were lost under the numbers and the flashes.
- **The chain** (`bossLampDown` coming, 1.5 s; `boss_lamp_told`): the glint of Cobb's key at the door, sparks running down
  the chain, the floor under the lamp marked by a ring closing and filling; the story's banner *The guard-lamp comes down on
  its chain* and Cobb's line after it. Landed (`boss_lamp`): a flash at its foot, a ring of dust over the floor, sparks off
  the iron, a jolt, Luminati's powder and dust (`lampfall`).
- **The shield** (`skillfx.js` `bossAuras`, from the sim's `shieldBy`): a thread of the lamp's light from it to each
  Praetorian within 4 tiles and a small shield over each; a blow's share (`combat` shared, `boss_share`) a bead of the light
  run down the thread to him, a ring at his feet.
- **Broken** (`bossLampBroken`; `boss_lamp_broken`, `guard_lie`): a white-violet flash and a column, the glass bursting out
  in shards, a ring running out over the whole chapel floor, Luminati's glass shards (`lampbreak`); at each Praetorian, the
  light sinking out of his mask to the floor. The lamps' own banner (*The Praetory's guard-lamp breaks · 16 souls go free*),
  then the story's *The guard-lamp is broken · the Empress's guard lie down at their posts*.

## The Glass Keep: the palace frozen

![The Glass Legate calls the hall to attention: the ground told, the call landing, two of his guard called out of the ranks](img/praetory-critic/attention.jpg)

Built as a site's own look for the shared kit (`convert.js` `SITE_KIT.praetory.palace`: `KIT_LOOK.glasskeep`), so the sim's
plan, rooms and props are the palace's unchanged:
- **The retint** (`world.js` `rimed`, `ICE_MAT`): each of the palace's eleven stones, cloths and gilt again under the cold,
  drained toward a blue-grey, rime caught on what stands proud (a texel's height high: a block's face, a carving, the gilt's
  raised work), the floors glazed with ice in drifts by value noise. The floor's letters name the rimed twins (`ჲ ჱ ჳ ჴ ჵ`); a
  frozen floor's pieces (the arcade, the banners, the furniture, the throne) are built through a builder that swaps every
  palace texture for its twin (`buildTavern(pieces, ice)`). The banners hang in their rimed weave: stiff.
- **The dressing** (`iceDress`): icicles along every back wall's top (the frostkeep's, a run of one height) with the blue
  glaze on the lower courses; snow drifted in clumps along the walls' feet and through the doors (the clumps the frostkeep's,
  for §4.6); the crater's black glass grown over the chequer near the walls in patches (`ჶ`) and clusters of it on the walls'
  tops on an uneven beat; the sim's glass shelves in the Long Gallery and spires in the Legate's Hall (`GLASS_3D`).
- **A colder light** (`GLASSKEEP_FILL`, `AMB_TINT.glasskeep`): a cold fill and the rooms' pools a moonlit blue-white, only
  the candelabra warm against it.
- **The Legate's call** (`bossAttention`; `boss_attention_told`, `boss_attention`): told, the marked third's edge drawn round
  it in the old harness's gilt, brightening, chevrons running in from its long edges; landed, the edge steady and bright, a
  gilt ring and a post of light at each foe held on it, and each Praetorian called out of the frozen ranks onto it with the
  rime cracking off him (`praetor_step`, `frostcrack`); ended by `ended` or the fight. A blow on a held foe floats
  *at attention*. The story's banners: *The Glass Legate calls the hall to attention · his guard on the marked ground can't
  be hurt: strike the Legate*, and as he falls *The Glass Legate holds out his case · for the Lady Livia, into her hand*.

## The Hospice Charnel: the ossuary frozen

The same way (`SITE_KIT.hospice_charnel.ossuary`: `KIT_LOOK.iceossuary`): the crypt's flags and ledgers, its walls of bones
and its sills in their rimed twins (`ჷ ჸ ჹ ჺ`), the bones iced to their shelves, icicles along the walls' tops, snow blown in
at the Cold Stair and along the walls' feet, thickest by the doors; the candles warm against a cold fill.

## The light

![The three floors in play, room by room, beside the floors they're made from](img/praetory-critic/play.jpg)

Mean luma / saturation of each room's middle, round 1 → shipped (the Guard House's frostkeep is the parked prototype's look,
critic 7.5, and unchanged in its light):

| Room | Round 1 | Shipped |
|---|---|---|
| The Watch Gate | 100 / 0.30 | 100 / 0.30 |
| The Guard Hall | 109 / 0.31 | 108 / 0.32 |
| The Armoury | 104 / 0.33 | 104 / 0.33 |
| The Mess | 103 / 0.35 | 103 / 0.35 |
| The Barracks Chapel | 119 / 0.28 | 118 / 0.28 |
| The Frozen Court | 124 / 0.21 | 111 / 0.25 |
| The Hall of Plaques | 108 / 0.36 | 94 / 0.43 |
| The Empress's Study | 122 / 0.28 | 111 / 0.32 |
| The Long Gallery of Glass | 126 / 0.25 | 114 / 0.29 |
| The Legate's Hall | 108 / 0.33 | 93 / 0.41 |
| The Cold Stair | 114 / 0.23 | 101 / 0.27 |
| The Iced Shelves | 102 / 0.34 | 86 / 0.43 |
| The Boot Room | 129 / 0.27 | 117 / 0.31 |
| The Priors' Row | 109 / 0.30 | 95 / 0.37 |
| The Lip Shelf | 104 / 0.32 | 89 / 0.40 |
| (the warm palace: `glass_keep`, the Hall of Banners · the Chapel) | | 87 / 0.41 · 105 / 0.47 |
| (the Haddow Crypt's ossuary) | | 81 / 0.29 |
| (the Old Barrows' floor 2 · the Soulcracks' Glass Garden) | | 47 / 0.44 · 41 / 0.58 |

![The floors they're made from in the same rig: the Barrows' floor 2, the Glass Garden, the warm palace's Chapel and Hall of
Banners, the Haddow ossuary](img/praetory-critic/ref.jpg)

Round 1 froze the palace and the ossuary at the warm palace's fill: the rime and the snow over it took the rooms' middles
past the warm palace (108–126 against its 87–105) and past the Haddow ossuary (102–129 against 81). A cold light is not a
brighter one: the fills a seventh down (`GLASSKEEP_FILL`, `ICECRYPT_FILL`) and the rimed stone only a touch paler than its
warm twin, so the Glass Keep sits on the warm palace's light (93–114) and the Charnel a step over the Haddow ossuary
(86–117), cold in hue, not in brightness.

## The doors on the Heights' land

![The Praetory's watch gate and the Charnel's cellar door, by day and at dusk](img/praetory-critic/door.jpg)

- **The Praetory's watch gate** (`convert.js` `heightsDoors`, `world.js` `wgate`): the door stood alone on open snow five rows
  north of the ruin's walls, nothing on the land saying "door". A gatehouse front of the frostkeep's stone now faces east onto
  the spur: two piers and a lintel over a doorway gone black a hand's depth in, a pediment with the Guard's badge, snow along
  its tops, icicles off the lintel, a torch on each pier. Its mass stands on tiles the sim made solid for it (x 218–219, y
  92–95: the coordinator, at the art's asking), so nothing drawn stands on ground the sim walks; the door's own tiles are
  trodden snow. Round 1 put the dark doorway at the gate's back: it read as a passage through a block.
- **The Charnel's cellar door**: the door's tiles cut a step down into steps of the fort's stone (`ჯ`), the hatch's two
  leaves of old boards laid back flat either side, iron-strapped, snow drifted over their edges, a lantern's light down in it.
- **The wall map** pins the Praetory's door (`tools/worldmap/draw.mjs`; the ruin's own label kept, no second one); the
  Charnel stays off it while hidden. The land's minimap carries both pins (`minimap.mjs`).

## The numbers

- **`visibility.mjs`:** 0 under half on every map: the Heights' overland 15 subjects (both new doors and arrivals among them;
  Brother Cobb in Frosthold on heights-town, 9), the Guard House 9, the Glass Keep 7, the Charnel 9.
- **`pathing.mjs`** (drawn solid walked through, over):

  | Map | Through | Over |
  |---|---|---|
  | heights | 292 (H3's 298; the watch gate on the sim's solid tiles) | 0 |
  | praetory-f1 | 49 | 0 |
  | praetory-f2 | 45 | 0 |
  | charnel-f1 | 158 (floor 145: the ossuary's ragged walls' feet, as the crypt's) | 0 |

- **§4.6** (`dress-audit.mjs --lines praetory hospice_charnel --seeds 8`): 24 floors, 0 lined-up runs (the frostkeep's drifts
  160 before, as the sim agent found: each drift a clump of four lumps now, every lump with another on each of its lines a
  step under two tiles off).
- **Lights:** the lamp's one spell light (taken when a floor with a lamp is built), and the gate's two torches on the land.

## Still open

- **The standing tell** in a melee: the column now stands over the fallen from the first, but in the strips at a phone's size
  the party's numbers and the skills' flashes still cover the floor round him; a stood Praetorian is read more by the
  story's small banner than by his light.
- **The Guard House's light**: the parked frostkeep prototype (critic 7.5) is left as approved, at luma 100–119 the
  brightest dungeon floors in the game against the Glass Keep's 93–114 and the Stair's snow; a step down would set the
  Praetory's two floors at one light.
- **The lamp hung** reads as hung by its chain and the ring under it once the fight's on; out of the fight, from the hall's
  doorway, at a phone's size it can read as standing on the altar's wall.
- **The Praetorian's shield** reads navy rather than purple-black on Luminati's models (the atlas has the purple): the
  cold fill.
- **Sounds:** no cues of their own were added for the chain, the lamp's landing and breaking, or the call.

## Files

- `tools/actor-lab/props.js`: `praetorhelm`, `praetorrime`, `praetorshield`, `praetorsword`, `praetorkilt`; `legatehelm`,
  `legatecuirass`, `legatejoint`, `legatehand`, `lettercase`, `legatesword`; `cobbkeys`, `cobbapron`, `cobbpin`.
  `creatures.js`: `guardlamp`. `variants.json`: PR1, PRB1, PRB2, N41. `bake.json`; `faces.json` (`brother_cobb`).
- Baked: `assets/actors/enemy_praetorian`, `boss_glass_legate`, `boss_guard_lamp`, `npc_brother_cobb` (with `.face.png`,
  `.fig.png`); `assets/models/cast.json`, `Knight.glb`, `Skeleton_Warrior.glb` (`models.mjs`); the bundle
  (`tools/render3d/build.mjs`); `assets/maps/minimap-heights.json`, `land-heights.jpg` (`minimap.mjs`) and `old-provinces.*`
  (`draw.mjs`).
- `src/render/renderer.js`: `ENEMY_ACTOR`, `LAMP_KIND`, `lampAir`, the lying and standing guard, Cobb's figure, the H4 events
  and banners, `LAMP_LINES`, `bossLine.standing` and `.attention`. `src/render/anim.js`: `LAMP_AIR`, `LAMP_FALL`.
- `src/render/skillfx.js`: `boss_standing_told`, `boss_standing`, `boss_lamp_told`, `boss_lamp`, `boss_share`,
  `boss_lamp_broken`, `guard_lie`, `boss_attention_told`, `boss_attention`, `praetor_step`; the lamp's shield threads and the
  held foes' rings in `bossAuras`. `src/render/fx.js`: three styles.
- `src/render3d/convert.js`: the letters `ჲ ჱ ჳ ჴ ჵ ჶ ჷ ჸ ჹ ჺ ჯ`; `KIT_LOOK.glasskeep`, `.iceossuary`; `SITE_KIT`; `iceDress`;
  `FROST_3D.chapel_altar`; the frostkeep's drifts in clumps; `heightsDoors`.
- `src/render3d/hybrid.js`: `lampOf`, `lampStill`, the hung lamp's air.
- `tools/render3d/world.js`: `lampFrame`; the `rimed` textures and `ICE_MAT`; the pieces `altar`, `wgate`, `hatch`; the puffs
  `lampfall`, `lampbreak`, `frostcrack`; `clipEnd`.
- `content/foes.json` (the Praetorian; the frost revenant's elite). `tools/capture/visibility.mjs`, `pathing.mjs`
  (`praetory-f1`, `praetory-f2`, `charnel-f1`), `bosses.mjs` (five cases); `tools/worldmap/draw.mjs`.
