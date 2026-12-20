# Emberfall — Game Design Document

**v1.180 · 2026-12-20 · Plan of record for game design.** v1.180 (§3.5b, a PROTOTYPE, off by default): **the Action-RPG rules**, a slot's option from the menu's Developer → Prototypes (save v62): the stick cuts the leader's wind-up and plants it for a swing it's steered toward; attack tokens, flanking, a ranged band, a shared alert at the spawn points and staggers; the contract holds with them on. v1.179 (§3, §13; the owner, 2026-12-12, a screenshot of the Thornway's end: "The root granery has no visible entrance"): **the Root Granary's door stands on the Greenwood's land**, as G5 planned it and never stood it there: the forest floor's own broken gateway of the empire's (steps up to a round-headed door gone black, its tithe-lamp lit inside) under the oldest oak, the Greenwood's great oak over it, facing east up the Thornway, its steps' foot on the way in's west edge; what's drawn walled behind it (`sim/outdoor.js` GRANARY_DOOR, `render3d/convert.js`). And the tracked quest's line under the cards names a single objective whole, its count first ("0/1 · The Tithe-Reeve", not "The 0/1"); several, each by its first word that isn't an article; the frame rate on screen stands under a ring's note, not over it. v1.178 (§13; the owner, 2026-12-07: "How do i figure out where to get the next quest to progress?", the Journal's next card saying Thane Ivo is out at the Antler Stones): **the compass leads to the next chapter's giver.** With no quest in hand to follow, the compass's quest row is the next chapter: it walks you to whoever gives it and talks, out on the land (Thane Ivo at the Stones, Sister Hild at the Hospice), in the land's town, or by the road to another land, on through each scene change as a quest's row does (`sim/quests.js` nextChapter). Not in a fight (Step out leads there), and not for a giver met in a dungeon or a found companion's card (the Journal's words say where). A stand on the compass (the Antler Stones) says so, not "a nest". v1.177 (§10, §13; the owner, 2026-12-06): **Solmere's own map, and the look's figure kept in view.** In Solmere the World map's first tab is the city, not the last land you were in: the city drawn in the wall map's hand (`assets/maps/land-solmere.jpg`, `tools/worldmap/minimap.mjs`), opened on you, every place and gate a pin (the five services lit, a shut gate grey), and a pin's card walks you there (the compass's row, or the place's door, the hub bar's walk); a tap on a street walks there too. The temple's *Change a look* keeps the figure and its heading still while the rows scroll under them, as character creation always has. v1.176 (§12, §13; [solmere-plan.md](./solmere-plan.md) step C5): **other heroes in Solmere.** The stand-ins are drawn, the nearest six as models (the nearest four within 14 tiles with their shadows), the rest of twenty within 24 tiles as sprites, the rest a dot on the city's minimap; the nearest eight within 14 tiles wear a nameplate (name, level, the sigil chip of their companions' classes, a found one double-rimmed), and your own chip rides over your head. A tap on one opens its sheet (class, level, company, worn gear by rarity word, *stand-in*): Invite seats it in your Party Up raid, Wave waves (presentation only), Whisper is refused (*Stand-ins don't read their letters.*). Their lines come to the chat dock's new Here channel, marked *stand-in*, and over their heads. v1.175 (§17, §10, §12; the owner: "build the solmere capital city. It should be at least 3x the proposed size to fit other players. Services are at diff locations not central like the main regions"; [solmere-plan.md](./solmere-plan.md) step C1): **Solmere is a city you walk into.** The crossroads card is gone: each land's road into Solmere (the Reach's, the Tidemark's, the Greenwood's, the Heights') comes in at that land's own gate of a walled city 300 × 290 tiles (3.09 × the proposal's), open with the Reach, and each gate on out is its land's road, shut with that land and saying so, the Canal Gate to Saltmere shut for good (*Another day.*). Inside: the Dry Basin in the middle, where the coach sets you down and companies meet, and **the five services each in a quarter of its own** (the Lamphall the tavern, the Palace Rooms the inn, the Mint Forge, the Guild's Chandlery, the Grey Sisters' Hospice), 10 to 15 s' walk from the Basin; **a service is taken within 6 tiles of its door** (out of reach it says where it is: *The Mint Forge is in the Mint*), in Solmere only: every other town is as it was. A place's sheet opens on a `visit` the sim takes at its door; the compass lists the Basin, the services, the Muster Yard, the Exchange, the coach stand, the Long Quay and the gates, nearest first. **No fights** inside the walls, and **the companions are with the hero but hidden** (held on the hero's tile, in the party and the save; back in formation at every way out). The Lamphall's board posts the jobs of the open land whose band holds the hero's level, and hires its own sellswords. The Homeward Scroll works there, home to the land you came in from. **Solmere is a coach stop** (open with the Reach, from the coach stand), and its roads drop two fares: Frosthold to Tollhaven and to Rookstead, 60 → 40 gold. Offline in this build, the same city for every player; the stand-ins (C4), the city drawn (C2) and its bar and signposts (C3) follow. Save v61: the scene may be `city` (no migration). v1.174 (§8, the owner: "Smith upgrades increase the ember use scale. Gold seems right but not embers, should be at least 2x at +5 and 3x at 9"): **an upgrade's cinders climb with the step.** Each step's cinders are v1.114's ×1 at +1 rising to ×2.6 at +5 and ×3.5 at +9: 2, 8, 20, 35, 65, 95, 135, 195, 280. The whole climb is 2.3× to +5 (57 → 130) and 3.0× to +9 (277 → 835). Gold is unchanged. Cinders drop flat at every level (an elite 1, a boss 5), about 85–90 an hour through a dungeon at levels 4, 27 and 69 (pace.mjs ✦/h), so +5 on a piece is about an hour and a half's and +9 about nine and a half hours'. Salvage still gives back half of what a piece's upgrades took, now what was actually spent on it (an item's `cin`, failures included, save v60); a piece upgraded before keeps its old prices for that, so an old +9 never pays back more than it cost. And (the owner: "Clear the fog once all six lands are open") the World map's fog lifts off the whole map, Solmere and the wilds between the lands too, once every land is open (ui/wallmap.js `fogLifted`); and before that ("The fog should clear more evenly as regions open, not blotches until the very last") it draws back up the map like a tide line as the lands open in their order: everything south of the top of the highest land in the unbroken run of open ones is clear, sea, wilds and Solmere's south too, under a soft edge; a land not open yet below the line keeps its own fog, to its shore, with its words (`fogFrontier`). v1.173 (§7, §7.1, §19; [ember-throne-plan.md](./ember-throne-plan.md) T2–T5): **the Ember Throne (73–75), the ending and the Undervaults.** The finale is the one site of three floors, a level a floor, on the new `runeplate` theme and kit (rune plates in the floor, the empire's dark lamps, the Rite's altars, the six Voices' stalls, the Ember Throne itself in the Empty Seat); its door at the end of a causeway of plates across the crater's glass, shut until *Into Her Hand* is taken in; gates and stars, no raid. Its foes the rite-risen (the faithful risen by the Rite) with the Cult's zealots and inner priests (`throne`), and with the revenants and the Ashbound's mages in the Pit (`pit`). **The Vessel** in the Ember Pit's mouth fights as the ending is told, in four phases: the faithful walk up out of the Ranks two by two every 12 s to feed it (4 % each that reaches the pit) while its lanes of fire are aimed at the company; at 60 % the Kindler walks in last and it flares (its lanes twice as often for 10 s), and its ranks come to fight; once Lucan's two guards are down (or at 40 % if they fell early) Lucan sings the last verse, 20 s, and the lanes and every foe go for him (downed, he stands again 6 s later and starts over); sung, the flame goes out, the rite-risen stand still and the vessel takes three times every blow until the company breaks it. Until the verse is sung it can't be brought under 15 %. Its first break is **the finale** (a flag the slot keeps): the ending plays (six cards, the credits, the card at Frosthold, skippable once seen and replayed from the Journal), Lucan stays as Brother Luke at the Stair's foot, and **the Undervaults** open under the Pit: generated floors with no bottom, a level every two floors from 75, the pit's and the throne's foes by turns on the rune plates and the crypt's and the chasm's stone, a boss hall every fifth floor from the bosses already built (the Heights' first) at its floor's level, the best depth kept per slot (save v59) and shown in the Journal and on the World map. v1.172 (§7.1; the owner: "Finish the remaining levels … deliver a final game"; [heights-plan.md](./heights-plan.md) §4c): **the Praetory and the Glass Keep (69–72), and the Hospice Charnel (75).** The Heights' third dungeon is the Empress's guard house east of the Lip, its door the watch gate at the ruin's north-east corner. Floor 1, **the Guard House**, frozen through; its last hall is the Barracks Chapel, where **the guard-lamp** burns on its chain over the altar, its four Praetorians round it: while it burns, a Praetorian who falls stands up again where he fell 4 s later (told), and pays nothing until it's out. The lamp hangs out of reach until Brother Cobb's key brings the chain down (20 s in, or as soon as one of the guard has fallen twice; told 1.5 s); down, it neither moves nor strikes, and every Praetorian within 4 tiles shields it, each taking an even share of a blow on it. Broken, the guard lie down for good. The Praetor's Door behind the altar is the way down. Floor 2, **the Glass Keep**: the Empress's own house, the palace frozen and glassed. **The Glass Legate** calls his hall to attention every 12 s (the middle third of it marked 1.5 s ahead): every foe on that ground, and two of his guard called out of the frozen ranks onto it, holds its post, rooted and unhurt, for 4 s; he doesn't, so the company spends the call on him. His case holds Aurelle's last letter. Foes: **the Praetorian**, the Empress's bound guard (the legion elite's numbers, his tower shield), with frost revenants, the glass-touched and the Ashbound's mages. Chapters *The Night Key* and *Into Her Hand* (Brother Cobb, Frosthold). The Heights' Chronicle, eight across the Stair, the Soulcracks and the Praetory, opens **the Hospice Charnel** (secret, 75): one floor under the Hospice's Long Dormitory, the house's dead iced to their shelves, the Quiet Sister's Slate in its vault; its cellar door off the Hospice's court. The contract at 69 and 72, unchanged by the curve. v1.171 (§7.1; the owner: "Go with your recommendations, start H3"; [heights-plan.md](./heights-plan.md) §4b): **the Soulcracks (65–68).** The Heights' second dungeon goes down into the splits the Fall left: two floors, the Split (its rim on the Stair's snow ledges) and the Deep Crack, basalt split open with glass grown through it and the Ember's light in its seams. Its door is at the end of the track to the Soulcracks' edge. Foes: frost revenants, the Cult's inner priests and zealots, the Ashbound's mages, and **the glass-touched**, pilgrims fused with the crater's glass: slow, heavy blows (a golem's, a little quicker). **Prior Gervase**, the Glass Prior, sits in the Choir before eight glassed pilgrims in their rows: every 10 s the glass cracks on two of them (told 1.5 s), and they step out to fight for him. The choir is finite: once all eight stand, he fights alone. The chapter *Home by Supper* (Prior Anselm). The contract at 66, unchanged by the curve. v1.170 (§7.1; the owner: "Go with your recommendations, start the Heights"; [heights-plan.md](./heights-plan.md)): **Act VI's dungeons, and the Pilgrims' Stair (61–64).** The Heights open at Act V's end. **The Pilgrims' Stair** climbs: two floors, its way on steps cut up the rock (the site `climb`: the floor counts up, the prompt says Climb). Foes: frost revenants, snow-wolves, the Cult's inner-circle priests and zealots. On the Bell Ledge the Redhand fight beside the company. **The rearguard** on the Last Ledge: every 11 s two stretches of the ledge's edge are marked (told 2 s), then give way: anyone on one is knocked down 1.5 s and hurt. Chapters *The Frozen Hospice* and *The Pilgrims' Stair*. The contract at 63. v1.169 (§7.1, §10, §19; the owner, 2026-11-29: "build out the rest of the greenwood dungeons and area"; [greenwood-plan.md](./greenwood-plan.md) §4b–§4e): **the rest of the Greenwood, and Act V's end.** Hollin Ford Barn stands on the land past the fen, seen and not entered; its way in is the cart track's mouth at the ford, floor 1 the walk through the alder carr to the barn's open doors. **The Tally-House** (51–55): the Counting-House and the Abacus Floor; **the Tally** moves a bead every 9 s and a tallyman steps out of the great frame for it, four at most; the moot at the Antler Stones held for eight waves (a stand). **The Root Granary** (56–60): the Tithe Road's last mile, **the Green Warden** at the Granary Door (three rings told 1.6 s ahead, then rooted 2.5 s); the Root Vault, **the Tithe-Reeve** shielded by four soul-cages (each shut cuts the damage he takes by 20 %, a member stood at one 2 s opens it). Beaten, the great lamp breaks: **Act V's end**, the Heights open. **The First Barn** (secret, 60) opened by the Greenwood's eight-fragment Chronicle; Moth's three; Rookstead's board; Lirien at the Stones after Act V; spawn points the wolf run (46), the wallow (52) and the Thornway (57). **The Unpaid**, the Greenwood's region boss, walks at the Charcoal Clearing from a quarter past every hour, from 55 once *Paid in Full* is done. **The curve steps again past 50**: each level compounds 1.19 (1.13 past 45), because three-up rooms beat the right party on only 46 of 60 runs at 51–60 (the gap three levels makes stays fixed while the plain growth under it closes it); now 59 of 60, same-level rooms and every hall's boss unchanged. v1.168 (§7.1, the Greenwood's first band; [greenwood-plan.md](./greenwood-plan.md) §4a, step G3): **Hollin Ford Barn, 46–50.** Floor 1 the ford under the alders (the greenwood kit, its pools), floor 2 the tithe barn (the `granary` kit). Foes: wolves, the Redhand's carters and the Cult's buyers at the ford; barn-wights and tallymen in the barn, a tallyman's hit marking a member (15 % more taken for 4 s). **The Reeve's Clerk** marks a member every 10 s (told 1.5 s ahead; 6 s at 40 % more taken) and shoots at whoever he's marked; his heirloom *the Clerk's Tally*. Moth (shaman) is found in the loft. Chapters *Arrears* and *Charcoal and Coin* (the Charcoal Clearing's carts, a spawn point). **The curve steps again at 45**: each level past it compounds 1.13 (1.10 past 40), because the right party at 48 held a level-51 room on three seeds of six; now beaten on six of six (165–291 s), same-level rooms and every hall's boss unchanged (the heroes' lift reads the same curve). v1.167 (§ the lands and their dungeons; the owner: "Go with your recommendations, start the Greenwood"; [greenwood-plan.md](./greenwood-plan.md), [new-dungeons-plan.md](./new-dungeons-plan.md) §8): **the Greenwood, Act V, 46–60**, built in the climb's order before the Heights' dungeons. `LANDS.greenwood` (Rookstead) opens at Act IV's end (`ch4_seventh_voice`); the Heights move to Act V's end (`ch5_paid_in_full`), kept by a company that has stood in Frosthold. Its road is the Tithe Road from Solmere. Three bands of five (two floors, three levels then two, as the Tidemark's): Hollin Ford Barn (46–50; its first floor the ford on the forest kit), the Tally-House (51–55), the Root Granary (56–60; the Green Warden its first floor's boss); the First Barn its secret (60); the Unpaid its region boss. The contract at 48, 51, 54, 57, 60 as each band is built. v1.166 (§ the Tidemark's dungeons; the owner, of Highmarch's second floor: "go with your recommendations, call it the seventh tower, just a stand, the glass keep is the right place, leave floor 1 as is"; [highmarch-floor2-proposal.md](./highmarch-floor2-proposal.md)): **Highmarch's second floor the Seventh Tower**: the same five rooms, levels (44–45), foes and bosses, in the march's grey stone, not the palace's gold: the tower yard (`ramparts`), the muster hall (`barracks`, drawn in the walls' grey stone: convert.js `towerhall`), the steward's room (`quota`, the counting house's look: the Kindler's letters), the tower chapel (`crypt`: Livia's box's empty stand), the roof (`ramparts`), Lucan at the old signal stand (`signal_stand`), no throne. The `palace` kit parked as **the Glass Keep** (`glass_keep`, the Heights, a prototype for the Praetory's second floor). Floor 1 unchanged. v1.165 (§5.2 crowd control, bosses; the owner, of crowd control on bosses: "Yes go ahead" to: halve slows on bosses as holds are, retune the bosses, and measure a mage party): **bosses feel slows by half** (a slow's span; a field's depth, Caltrops 0.5 → 0.75, Blizzard 0.7 → 0.85: a slow also halves a foe's swings, and a Blizzard under a boss who holds his ground halved what he dealt for its whole span); **every dungeon hall's boss tuned on his own** (`battle.js` `BOSS_TUNE`: his HP ×1.0–1.05, his blow ×1.0–1.96, each the step his own fights could take; the region's bosses and the Mere Tower's wardens untouched). Measured over every hall (19, levels 3–45, `tools/balance/boss.mjs`, the hall's level): the right party (fighter, rogue, cleric) won 76 of 76 before, its lowest health a median 71 %, someone down in 4 % of fights; after, 111 of 114, 65 %, 12 %. A fighter, mage and cleric won 64 of 76 before, 42 of 76 after (its losses at 3–9, where it was already the weakest, and the Drowned Choir, which it can't finish inside five minutes either way). The owner's aim, the right party ending at 30–50 %, isn't reached by a boss's numbers alone: a hall's fights go one of two ways, the healer keeps up or the company folds, and a harder blow moves seeds from the first to the second rather than lowering the first (at the full step, 106 of 114, 58 %, 22 % downed, and the mage party 27 of 76). `boss.mjs --party a,b,c` (any three classes) and `--tune hp,atk` (a search). v1.164 (§10; [dungeon-looks-plan.md](./dungeon-looks-plan.md) item 7; [strand-dungeon.md](./strand-dungeon.md), [art-critic-pass-tidemark-coast.md](./art-critic-pass-tidemark-coast.md); world doc v1.79; the owner: "Tidemark needs to be more beachy, including the dungeons.. sea caves and docks like you have now"): **the Tidemark's coast.** The sea cave has its own look: wet black rock, a barnacle band, shingle, kelp, blowholes, and the water track's tide pools. There are two new kits. `strand` is the shore itself, with sand, a wet band, wrack, dunes with marram, surf and the sea past the edges. `fortwall` is the fort's walls over rocks and surf, on the ramparts' sim rules. The Gull Isles' first floor is part beach, part cave. The Lamp Fort runs from its Water Gate (docks) through a sea cave (`the_sea_cave` in place of `the_yard`) to its walk and lamp room. The Sister's Cabin's reef is a strand. The overland gains fishing huts, boats drawn up and net racks (outdoor.js `SHORE`). Tollhaven's inn and a house moved so its way in is seen. Measured: every coast room under the docks' 288k triangles, after taking out the sea floor no one sees (`Θ`); draws up by 4 to 43 a frame. Hesk's hall is unchanged. Pace: Lamp Fort 4.1 to 4.2 min and the Cabin 5.4, with no wipes. The Gull Isles go 10.0 to 9.0 min after merging the other tracks; the cause is not yet traced. Visibility is clean on 50 subjects. Critic: sea cave 4.5 to 7, Lamp Fort 6 to 7, the reef 6 to 7. **v1.163 · 2026-11-27.** v1.163 (§10; [dungeon-looks-plan.md](./dungeon-looks-plan.md) items 3–5; [water-indoors.md](./water-indoors.md), [art-critic-pass-water.md](./art-critic-pass-water.md); world doc v1.78): **water indoors.** Shin-deep water over a floor is walked in (the sim's `pools`; a room's `flood` covers its floor), drawn as a clear tinted sheet with the lamps' long reflections. Deep water blocks as the magma does: the pieces `channel`, `lockgate` and `sluice`, the recipes `canal`, `canal_near`, `drain`, `pond`, `lock_gates`, `sluices`, `sickpools`, with plank bridges where a way crosses (`world.bridges`). The Canal Locks run with canals, lock gates and sluices in the Fens' own ashlar; Vat Seven's pools are sick yellow-green; the Drowned Abbey stands in water to its flood line, its garth open to the sky and its halls catching window light; the Sunken Chapel's nave and crossing are shin-deep. Measured: the Vatwarden, the Drowned Choir and the Abbess identical seed for seed (`boss.mjs`, six seeds); Locks draws +9.6 %; visibility, dressing caps and keep-clear clean; critic 4.5–5 to 7–7.5. **v1.162 · 2026-11-27.** v1.162 (§10; [dungeon-looks-plan.md](./dungeon-looks-plan.md) items 10, 13; [pass-dungeon.md](./pass-dungeon.md); the owner's three ice references): **the pass and the frozen fortress**, two parked Heights prototypes. The Pilgrims' Stair (`pilgrims_stair`, 62) on the open-air `pass` kit (and `gully`): blue snowfields under slate-navy faceted rock, ledges over banks of cloud with peaks standing out of them, plank-and-rope bridges as halls (a plan hall's new `bridge: 'river' | 'cloud'`), frozen pools with a cyan rim, glowing ice crystals, snow pines, prayer posts and cairns, falling snow. The Praetory (`praetory`, 70) on `frostkeep`: ice-glazed walls, big icicles, snow drifted over the floor, the guard frozen in glowing ice. Placeholder foes (the Redhand, the legion's siege), no story or boss. Measured: First Turn 95 draws / 187k triangles against the High Ramparts' 83 / 216k; Guard Hall 121 / 208k against Wickham Keep's 122 / 198k; fights read on the snow; critic: pass 5 to 8, Praetory 5.5 to 7.5. **v1.161 · 2026-11-27.** v1.161 (§10; [dungeon-looks-plan.md](./dungeon-looks-plan.md) item 12; [greenwood-dungeon.md](./greenwood-dungeon.md); the owner's two forest references): **the greenwood kit, a forest dungeon in open air**, on a parked prototype of the Root Granary's first floor at 56 (`root_granary`, `?scene=dungeon&site=root_granary`; Ashbound as placeholder foes, no story). Glades of moss and fern under great mossed trunks, the Tithe Road's cracked flags, the empire's arcade and the granary's gateway, a waterfall, soft shafts of light. Sim: the `greenwood` kit, its recipes and one piece, `fallen_block`. Measured: 88 draws and 296k triangles at the way in against the docks' 88 and 286k; visibility clean; critic 4.5 to 8 over twelve rounds. **v1.160 · 2026-11-27.** v1.160 (§10; [dungeon-looks-plan.md](./dungeon-looks-plan.md) items 6, 8, 9, 11; [art-critic-pass-stone.md](./art-critic-pass-stone.md); world doc v1.77): **stone and mine.** The Reedholm Undercroft is drawn in its own kits, `fenbrick` and `fenbones` (the crypt's plan and fights, the reed town's brick), so it is no longer the Haddow Crypt. The Cold Seam is a worked mine: shoring sets, rails with ore carts, hook lamps, ladders and spoil; the warren's timber is robbed (sim: `rail` lies flat and is walked over, `cart_tipped`, `shoring_broken`; a flat piece is no room obstacle). The quota office uses the reusable `counting` look (ledger walls, desks chained in rows, a strongbox; sim `desk_rows`, `strongbox`, `clerk_desk`). Generated floors outside the Vale draw their own land's looks (`LAND_LOOKS`): the Mere Tower in the Locks' or the Abbey's stone. Measured: the Foreman and the Weighmaster identical before and after (`boss.mjs`, 3 seeds); draws within +5 %; 31 visibility subjects clean; critic Undercroft 3 to 8, quota office 2 to 7.5, Cold Seam 3 to 6.5. **v1.159 · 2026-11-27.** v1.159 (§10; [dungeon-looks-plan.md](./dungeon-looks-plan.md) items 1, 2; [art-critic-pass-vale.md](./art-critic-pass-vale.md); world doc v1.76): **the Vale's dungeons in their own stone.** The Old Barrows a turfed drystone barrow, timbered at the mouth, the dead on biers; Wickham Keep's bailey a yard under whole crenellated curtain walls, its barracks a great hall of plaster and timber (sim: `trestles` and `armoury` recipes in place of the bunks); the Ninth Milestone dressed ashlar. Measured: every Vale boss hall identical before and after (`boss.mjs`); Barrows fight draws +3 %, triangles +12.7 %; 47 visibility subjects, none under half; critic 4–5 to 7–8. **v1.158 · 2026-11-27.** v1.158 (§10; [art-critic-pass-tidemark.md](./art-critic-pass-tidemark.md), [art-critic-pass-magma-vault.md](./art-critic-pass-magma-vault.md); the owner: "The magma vault dungeon needs more dressing.. flowing magma and a few furnaces, anvils", "should there be a waiting ferry or something else obvious?", and of the dungeon looks review: "Dont use the high res proposal from Nov 15, continue to build on our own assets"): **the Magma Vault dressed as a foundry.** Four new pieces (`world.js` `DRESS_PIECES` magma, furnace, anvil, crucible; `DRESS_CAP` furnace 2, anvil 3, crucible 2) and their recipes (`magma_channel` along the back wall, `magma_pool`, `furnaces` with a crucible each, `anvils`) on the Cinderworks' second floor; the Stoker's fight unchanged (46–48 s against 46–55). **The ferry and the boats** are signed on the Tidemark's overland ("The ferry to the Drowned Mole", "Boats to the Gull Isles"), a ferryman and a fleet boatman waiting at them. **Step 9, the Tidemark's art:** the Grace's master and her ship off the wreckers' beach in her window, the broadside's and the boarders' looks, the sea past the east and south edges, wreckage on the beach, the Drowned Mole's granite flags, Tollhaven's jetties and skiffs. The Lamp Fort's wall stands north of its door (south of it, it hid the door and the arrival from the camera). **The dungeons' look** stays our own assets: the high-res spike (`?dlook`, [dungeon-look-spike.md](./dungeon-look-spike.md)) is declined. **v1.157 · 2026-11-26.** v1.157 (§19; [tidemark-plan.md](./tidemark-plan.md) step 8; world doc v1.75; the owner: "Do 8 and 9 also. For the tidemark overland make the area more sandy, grass plains.. fewer trees"): **the Grace, the Tidemark's region boss.** `ring.js` `GRACE`: the top of the hour as the Kingstone (its window ids tagged `:00g`), level 45, from 40, and only once *Low Water* is done (`after`). Her ground is the wreckers' beach (`camps.js` `tide_wreckers`, `ring`). Her master fights with the Kingstone's shapes; hers are the **broadside** (three lanes of shot every 13 s, 9 once she's cracked, from the sea past the arena's edge toward three of the companies, told 2 s, 60 % of max HP) and **boarders** (two sailors every 20 s up out of the surf at the waterline, never more than four up, paying nothing: the window pays by tier). Heirloom *Until Recalled*. Measured (`regionboss.mjs --boss the_grace`, the right party at 45, autobattle): two companies 5.2 min, three 6.0, four 6.3, five 4.3, all won, under a down a run with three or more; blind (nobody steps out), 35 downs a run against the First Pilgrim's 21.5. Its HP steps `[1, 1.85, 2.6, 3.3, 4.6]`. **The overland, sandier:** the beaches twice as wide, sand drifted inland in patches, single trees from 49 to about 10, the edge's groves from 65 to about 40. v1.156 (§9, §10.3, §12; [tidemark-plan.md](./tidemark-plan.md) step 7 and its build sheet; world doc v1.74; the owner: "go on"): **the Tidemark's Chronicle, the Sister's Cabin, its side work and its spawn points.** Twelve fragments (`lore.js` set `tidemark`), four in each band dungeon; the twelfth reveals **the Sister's Cabin** (`sisters_cabin`, 45, one floor on the `hulk` kit, the drowned fleet, no boss: its end room the vault, *The Grace's Manifest*). Tollhaven's side work from two new townsfolk: Mistress Fane's two errands, and Maren's chain *The Names* (three, its last paying *The Name Bell*) given by Josse Wether, the Quay Chapel's sexton, per v1.155. The Paid Toll's board posts the Tidemark's own jobs (it posted the Vale's). Four spawn points (31, 35, 39, 43). v1.155 (§12; the owner: "move the companion chains to townspeople too"): **the companions' own chains are given by townsfolk.** Brannoc's three (`brannoc_*`) are Osric Hale's in Thornwick, Wren's (`wren_*`) Dace Pike's at the Drowned Eel in Saltmere, Tamsin's (`tamsin_*`) Haldor's in Ashgate: `kind: 'errand'`, offered, followed and handed in at the giver, never gated on the companion being found, in the party or on the bench. The two that open a chain wait on the chapter that used to find the companion: *Old Debts* on *The Diggers* (Garrow down), *The Marker* on *Fog on the Canal* (the Toadking down); *The Assay's Stamp* stays at 23. Canon: world doc v1.73 (Wenna Pike fires the Cult's boat). Their rewards (the heirlooms) are unchanged; the companions keep talking about them as topics. `test/questgivers.test.mjs` now holds every quest, the chains included, to a giver and taker who is not a found companion. v1.154 (§7.1, §10, §17; [tidemark-plan.md](./tidemark-plan.md) step 6; world doc v1.72; the owner: "go on to Highmarch"): **Highmarch (41–45) and Act IV's end.** Two authored floors (`plans.js` `highmarch`: the Walls on the ramparts kit at 41–43, the Seventh's Palace on a new `palace` kit at 44–45), its door the gate on the Highmarch road. Two families: `siege` (legionary, war-hound · engineer, Redhand crossbow · elite legionary) and `palace` (legionary, drowned · crossbow, cantor · elite legionary). The **legionary** (a warrior's strength, 48 HP for the shield) carries a tower shield (`battle.js` `shieldShare`): a blow from within 60° of where he faces lands at 0.6 (`SHIELD_K`), at 0.45 with another shielded one within 2.4 tiles (`SHIELD_LOCK`), whole from the side or behind and whole while he is stunned, frozen or knocked down (damage over time is never turned). The **siege engineer** (a mage's) throws pitch: where a pot lands a patch burns 5 s, 1.3 across (the hazards' rule), three at once at most. **The Seventh's Champion** (`shieldwall`, like the legionary; 20/2.7/1.8): every 15 s, first at 3, up to three of his legionaries (the standing, then new ones) take a line 2.4 in front of him across the way to the company, 1.6 apart, for 9 s; while two of it stand unheld a blow on him from in front lands at 0.5 (`WALL_K`). **Lucan** (`canticle`, like the cantor; 64/3.6/2.2; `once`): every 16 s, first at 6, he sings 5 s standing still, a ring going out to 7 tiles (a tell that lands nothing); hurt for 6 % of his life in it and the song breaks, else up to three of the hall's fallen stand up as his (paying nothing again). At a tenth of his life he sits down on his own steps (`bossSpared`, `bossDown` `fled`, `spared`): his fall for the story, and in the story he is put there as an NPC (`npcs.js` `lucan`, `found.after`, a visitor gone at `lucan_gone`), the throne room quiet while he sits. *The Seventh Voice* (Hester's, after *Brine Cross*): the Champion, Lucan, a word with him; handed in, Act IV is done and the Heights open. Heirlooms *the Laurel* and *the Box from the Chapel*. Measured (the right party at the hall's level, three seeds, `boss.mjs`): the Champion falls in 108–128 s, the lowest 47–53 %, 7–9 walls; Lucan in 82–97 s, the lowest 55–72 %, four or five songs, one to three broken. **The foes' premium compounds 1.10 a level past 40** (`premium.js` `PREMIUM_STEEPER`, 1.06 to 40): three up stayed 1.25 a stat while the heroes went on gaining skills, and the contract's three-up room took longer each band to beat the right party (178 s at 33, 236 at 36, 252 at 39, 262 at 42) until at 45 a level-48 room held 300 s (the lowest 34 %; capping the heroes' extra lift at 40 moved it to 28 %, and 1.08 beat it on one seed of two). At 1.10 (`roomlv.mjs`, seeds 20260807 and 777): same level 14–15 waves at 42 and 45; three up beats the right party in 139–163 s at 42 and 168–260 s at 45. Same-level fights don't move (the lift reads the curve): the First Pilgrim 7.5/7.7 min (7.5/7.8 before), the Heights' spawn points as they were. Highmarch's own rooms hold 13–14 waves at 42 and 45. Pace (`pace.mjs`, three seeds): a median 11.6 min, par 12/17. **No quest waits on a companion** (the owner, 2026-11-26: "I dont want this for any quest nor should any companion be required for a quest to complete"): chapters, trials and errands are given and taken in by townsfolk, so *Quota* and the mages' trial at 24 are Dagny's (they were Tamsin's), *The Seventh Voice* Hester's, the rogues' trial at 12 Dace Pike's (it was Wren's); a companion gives only their own chain, and is talked to from the bench as from the party (the party screen's Talk; `test/questgivers.test.mjs` holds the rule). v1.153 (§3.6, §8; the owner: "When my main char dies i cannot control my companions movement", "You should let party movement still work if the main char is down", "Scroll home also will not work in this scenario"): **your hero Downed, the first companion standing is yours.** The stick, a tap and the compass (Step out) move it as they move the hero; steered, it doesn't fight, and a moment after you let go it fights on its own again. Walked out of the fight's room or arena, the fight ends as a step-out does and it carries your hero out with it (up at 20 %, a Downed companion Fallen, as ever); the camera follows it while you steer. A **Homeward Scroll** is read with your hero Downed while anyone stands (`battle.js` steerLead, `core.js` leadWalk). Before, the stick and the scroll did nothing with the hero Downed, and a last companion who could neither win nor lose (a level-35 shaman healing through a level-70 camp's blows) held the fight for good. With it, a fix: **Glacial Tomb never refreezes ice that hasn't broken** (its blow lands as the ice breaks; a lone mage froze the last foe over and over, and 42 of 103 spawn-point fights left to one never ended). v1.152 (§10.3; [tidemark-plan.md](./tidemark-plan.md) step 5; world doc v1.71; the owner: "go on to Brine Cross"): **Brine Cross, a held position** (the owner's decision 6). A new kind of spawn point, a **stand** (`camps.js` `stand`): up only while its chapter is in hand and its flag unset; its waves come in from the road (a room's wave at its level plus two, `STAND_MORE`, `STAND_STEP` 8 % tougher each, an elite every fourth, `STAND_ELITE`), until `waves` have fallen; then it's held for good (`standHeld`, the flag, `campCleared` for the chapter). **Allies** fight beside the company (`battle.js` `standAllies`: a `makeCompany` of the stand's classes at its level, `steady`, on the company's side through the member AI as the Ring's companies are, back up in each lull; they don't follow you out); the stand is lost when the company is down, whatever of the allies still stands. Brine Cross: the east barricade at the bridge's east foot, level 40, eight waves of the drowned fleet's crews (`drowned_fleet`: sailor, drowned · cantor · bosun), the League's pikeman, crossbowman and surgeon (fighter, rogue, cleric). Measured (three seeds, the right party at 40 in gear): with the League held in 146–161 s, one member down once, the lowest health 0–33 %; without them lost twice at wave 7 and held once at 5 %; a lone fighter with the League holds it at 21 % (`camps.mjs`). (At one more a wave and 6 % a step, the party with the League held at 8–46 % and nobody down, and a lone fighter with them at 31 %: too easy for the act's set piece.) *Brine Cross* (Hester, 40, after *Letters of Marque* and *The Keeper's Light*). The bridge's arrival moved to its west bank, out of the stand's reach. v1.151 (§3, §10, §19; [tidemark-plan.md](./tidemark-plan.md) step 4; world doc v1.70; the owner: "Yes to the keepsake, go on to the Gull Isles"): **the Gull Isles (36–40)**, two floors, three levels on the sea cave and two on the hulks (a new `hulk` kit, a ship's inside), the Gull Fleet's family (`fleet`: corsair, war-hound · gunner, crossbowman · the mate), and **Admiral Hesk** in the great cabin. His mechanic, **boarding**: every 18 s he calls two grapples, each told 3 s ahead as a line from the hall's edge to where it lands; at its landing one of his corsairs or gunners swings in, unless one of the company stands within 1.8 tiles of the landing, which cuts it (never more than four of his boarders up). **The Lamp Fort** (38), the land's side vault on the ramparts kit, one floor, Old Gannet at its gate and *The Keeper's Light*. **Side vaults keep a keepsake** (the owner's yes): a side vault's end room holds a chest with its errand-giver's keepsake, given once; once opened, the vault seals for two hours of play as a secret does (`SECRET_REST`), and opens again with an ordinary find in that chest. The seal waits while an errand still sends the company there. The Lamp Fort, the Haddow Crypt and the Shuttered Inn are side vaults (`side`). Act IV's *Letters of Marque* (Hester, 36–40) and *The Keeper's Light* (Gannet, 38). The smoke contract at 36 and 39, and with it **the foes' premium past 30 compounds** (`premium.js`: past 30 each level `PREMIUM_STEEP` 1.06 times the last on top of the straight line, so three levels up stays a wall: in a straight line three up was 12 % a stat at 39 against 41 % at 6, and the right party at 39 held a level-42 room 11 waves standing) and **the heroes' lift reads it** (`party.js` `liftOf` = premiumOf(L) / premiumOf(30), and 2 % a level more to 45, `LIFT_EXTRA`: DEF's mitigation and the skills stop growing at 30; the right party held a level-36 room 8 waves, 38 four). Measured (the smoke contract): same level at 36 11 and 13 waves, at 39 14 and 14; three up beats the right party at 33 in 178 s, at 36 in 236 s, at 39 in 252 s (at 1.04 a level the 39 room beat them at 286 s and the 36 room didn't, 1.05 neither). Boss halls are same-level fights and don't move: the Harbourmaster at 35 71–75 s, Hesk at 40 71–91 s over six seeds (his boarding at one boarder a grapple, four of his up at most: at two a grapple and six it wiped the right party six seeds of six). A same-level fight is unchanged by the curve's shape (lift and premium move together), so the Mole's and the Heights' numbers hold; the First Pilgrim ×1.3 for the extra lift. v1.150 (§3, §17, §19; [tidemark-plan.md](./tidemark-plan.md); world doc v1.69; the owner: "Three bands of 5 … The Brine Cross is fine. No Class trial at 36. Otherwise go with your recommendations"): **the Tidemark (31–45) as a land you play.** It opens at Act III's end (*Quota*), as the Heights did. **The Heights now open at Act IV's end** (*The Seventh Voice*); a save that has already stood in Frosthold keeps them. **Three band dungeons of five levels**, two floors each, floor 1 the band's first three levels and floor 2 its last two, the boss in floor 2's hall: the Drowned Mole 31–35 (the Harbourmaster, 35), the Gull Isles 36–40 (Admiral Hesk, 40), Highmarch 41–45 (the Seventh's Champion, floor 1's hall, 43; Lucan, 45). The Sister's Cabin is the secret at 45; the Lamp Fort the side vault at 38. **Brine Cross is a held position on the overland**, a story fight of waves at the bridge's barricade beside the League's people, ended by Old Gannet's lamp. **No class trial in the Tidemark.** **Solmere is a crossroads:** a land's road into Solmere asks which open land to go on to, and comes out at that land's Solmere road. **Tollhaven** is the land's town, with the five services and a coach stop; Brine Cross and Gullwick are places on the land. **The Grace** is the region boss at the top of every hour (§19), from level 40 once *Low Water* is done: broadside lanes from the sea side and boarders. Two new silhouettes: the Highmarch legionary (a tower shield; a line of them turns blows from the front) and the war-hound. The smoke contract extends to 33, 36, 39, 42 and 45 as their bands are built (33 with the Drowned Mole). **Past 30 a hero grows as the foes' premium does** (party.js `liftOf`): HP, ATK and HP regen × premiumOf(L) / premiumOf(30), 1 to 30. A foe's premium (§3.3, PREMIUM 5 % a level) had run on past 30 while a hero's stat line only kept step with a foe's, so the right party at its level held the contract's room 6 of 6 seeds at 27 and 30, 2 of 6 at 33 and 1 of 6 at 36; capping the premium instead made a room three up no wall (the party at 30 held a level-33 room 11 waves). Lifted, it holds 5–6 of 6 at 33 and 36 and a room three up still beats it. The First Pilgrim (75) keeps his fight: ×1.87 HP and ATK, the lift at 75 (2–5 companies win in 7.9, 7.4, 7.9 and 5.9 minutes, as before). The Harbourmaster's tide: every 15 s, told 2.5 s first, the hall's edge floods two bells' worth for 7 s, the drowned standing in it mending 2 % a second (83–93 s for the contract's party at 35, the Foreman's 72–79). Built in the plan's order, the land, Tollhaven and the Drowned Mole first. v1.149 (§18; [progression.md](./progression.md); the owner: "once a player has defeated a quest/dungeon boss, then they can join raids for that dungeon"): **a raid opens on its boss.** Party Up opens a band dungeon's raid only once the company has put its last boss down in play (`state.bosses`), as well as the land open, the way in found and the hero at its level; its row says *beat the Quartermaster first* (his name), and the sim refuses `raidOut` with the same words (raid.js raidSites `boss`). The first time through a dungeon is its own (its gates, its stars, its boss's first fall and heirloom); the raid is the run again for its pay. The progression systems are listed together in progression.md, the owner's tracking list. v1.148 (§3, §10, §10.3, §19.11; world doc v1.68; the owner: "Open the Heights so we can fight him in play"): **the Pale Heights open.** A land (regions.js `heights`) once Act III's last chapter, *Quota*, is done: the Reach's Solmere road east, shut till then ("the night shift is still down under the Cinderworks"), comes out on the Heights' Sol road at their south edge, and their road down the Sol goes home to the Reach's east edge. Frosthold is a coach stop, three days from Ashgate. Four spawn points, levels in the band: the Soulcracks (wraiths, 64), the Praetory's watch (the Ashbound, 67), the Glass Keep's gate (golems, 70) and the head of the Stair (72), where the First Pilgrim stands at half past. No dungeons yet: the Heights' sites are landmarks. The XP table runs on to 75 (× 1.18 a level from 60's, which is unchanged), and the Developer panel's levels go to 75; its new **Open every land** opens every road and coach stop on a dev game (state.flags `dev_lands`) so the Pilgrim can be fought on any slot. On the World map the Heights are a land with their ground, tab and fog words; the wall map's Frosthold and Glass Keep move to where the overland has them, round the Throne that stays. The lands between, Solmere, the Tidemark and the Greenwood (31–60), aren't built: a hero comes up from 30 by the Reach's play or the Developer panel. v1.147 (§19.11; world doc v1.67; the owner, with a reference picture: "New overworld boss for the heights.. iterate and critic until it looks great. Appears at the bottom of every hour"): **the First Pilgrim, the Pale Heights' region boss.** Half past every hour, as Furnace Nine's (the two windows told apart by the id's tag, `:30p`; the one told to the sim is the land you stand in's), at the head of the Pilgrims' Stair under the Lip (camps.js `heights_lip`, (158, 112), a frozen-pilgrims spawn point between windows). Level 75, from 61; the Kingstone's blows and HP steps as Furnace Nine's are, and one of his own, **the gaze**: every 10 s (7 once cracked), two beams from his eye, each a lane 1.8 wide and 16 long from his feet to one of the two furthest members, told on the ground for 1.8 s and then 70 % of max HP to whoever's still in it. It finds the ones who hang back. His heirloom *First Light* (a ring: crit, ATK, MP). Measured autobattle at 75: won every run, 6–8 minutes, no downs (§19.11). v1.146 (§3; world doc v1.66; [world-map-replan.md](./world-map-replan.md) §5): **the overlands' roads agree with the wall map.** The Vale's canal road leaves by its north-east corner, off the old road past the ninth milestone (a pass left in the east range, `EAST_PASS`); the Fens' road from the Vale comes in at their south-west and joins the Abbey road below the Locks. The Fens' old road north stays, a shut road toward the Mere and Solmere. On the wall map the Fens sit 90 units lower and 16 east (`EMBERFALL.fens`), so the two roads meet at the lands' shared corner (test/worldmap.test.mjs checks it again). Ilse's directions, *Fog on the Canal*'s Journal and Dace's line are rewritten. The World map: the fog's words smaller and apart, the stars over each dungeon's mark (under it where a neighbour's are already), the map scrolling a rail's width past its edge, "you are here" kept in view when two lands are framed, and a shut road no longer pinned as a land. v1.145 (§10, §11; world doc v1.65; the owner: "Fit in the one floor dungeons into the existing quest line we can replace an existing dungeon in favor of the better dungeon if its the right style … Go with hospice charnel, go with recommendations on the old eel wharf"; [dungeon-catalog.md](./dungeon-catalog.md) §7): **the side vaults in the quest line.** *Last Rites*, the cleric's trial at 6, holds the Haddow Crypt five waves (it was the Sunken Chapel's Nave, 7–9: the crypt is the trial's level and its style). *Paid by Weight* gains a last step, Hob's price: a chest in the Shuttered Inn, raised to 23, the Yards' band (appended, so a save mid-chapter keeps its step). The Reedholm Undercroft, the Fens' secret, is a designed floor on the crypt kit (plans.js `reedholm_undercroft`, the Haddow Crypt's floor dressed as a copy-room) in place of the generator's. The Hospice Charnel is the Heights' secret (canon, not built); the Old Eel Wharf stays parked, its rooms for the Drowned Mole. Three stars stay a record with no reward; the coach stays refused below ground. v1.144 (§10; world doc v1.64; the owner: "Make the reach as 3 dungeons"): **the Reach in three bands of four.** The Cold Seam 19–22, the Assay Yards 23–26 and the Cinderworks 27–30, two floors each (the owner's two-floor rule kept) and two levels a floor (`perFloor: 2`, plans.js `step: 2`). The Forgehall of Oruth is the Cinderworks' first floor, Oruth in its hall at 28; Morrow Vane holds the furnace hall on the second floor at 29 (a room's own boss, battle.js `sideBoss`, as Brother Teague's cell); the Stoker at 30. Act III's chapters and errands keep their bosses and move with their bands (Paid by Weight from 23, Gone Back to Work from 27, Night Shift from 29); the shamans' trial at 24 is sung in the Assay Yards. A save in the old Forgehall stands at the Cinderworks' door (save v58, reachFor58). v1.143 (§10; world doc v1.63; the owner: "Replan and rearrange the world map.. more visual progress feedback, lowest levels at the bottom and highest at the top… Lets also track dungeon completion.. one star completed, two stars if under a reasonable time and 3 stars if completed quickly including the boss without dying. Show stars in the map next to the dungeons. Prototype this"; [world-map-replan.md](./world-map-replan.md)): **the World map climbs, and each dungeon has stars.** The wall map re-laid by level band, the Vale at its foot and the Heights at its head (the Mere, its Tower and the Throne where they were); on the World tab each land's progress under its name, each found dungeon's stars beside its mark, the road climbed inked in, and a level rail with the hero's level on it. **Stars** (`sim/stars.js`): a run from a site's door to its end (its last floor's boss, a secret's vault, a boss-less site's end-room chest) without leaving; ★ the end reached, ★★ inside the site's reasonable time, ★★★ inside its quick time with nobody in the company down. Par times from `pace.mjs` (quick the median walk-through, reasonable half as long again). A record, never a reward; the best is kept (`stars`, `starRun`, save v57). v1.142 (§10, the Guild's coach; the owner: "Fast travel via coach should work anywhere, just scale the gold cost based on how far from common points and distances"): **the coach from anywhere above ground.** In a town it leaves from wherever you stand, for the road's fare as before; out on a land's overland it comes to fetch you, for the road's fare and a gold for every ten tiles between you and the land's town gate (at least one), and it will also take you in to that land's own town for the fetching alone. Never from a dungeon, a fight, a raid or the Ring: the Homeward Scroll stays the way out from below. `sim/coach.js` `trip`, `pickup`; `test/coach.test.mjs`. v1.141 (§3.1, dungeons; world doc v1.62; the owner: "start two new level dressing types, docks and harbor and second the reaches, high up on the ramparts. See reference art"; [docks-dungeon.md](./docks-dungeon.md), [ramparts-dungeon.md](./ramparts-dungeon.md)): **two new dungeon types, parked trials.** The `docks` kit: fighting rooms on a wharf's plank decks over open water, no walls (the harbour off every deck, its edges railed and piled), the Old Eel Wharf at 12 in the Fens, the drowned. The `ramparts` kit: cobbled terraces along a walled town's ramparts, the town's houses at their backs and a parapet over the drop at their fronts, the High Ramparts at 22 in the Reach, the Assay's guards. Each one authored floor of five rooms; every piece at the edges and every fighting room's middle open. v1.140 (§3.1, dungeons; world doc v1.61; the owner: "Do the remaining suggested passes, then put it in the vale"; [crypt-dungeon.md](./crypt-dungeon.md) §4): **the Haddow Crypt on the Vale's overland at 6.** Its door is the Haddows' chantry (the Vale's temple piece, `outdoor.js` `crypt`, 214, 190), east of the lumber camp, 168 tiles from Thornwick's gate between the Keep (4–6) and the Sunken Chapel (7–9) as the Vale's sites lie by difficulty, a track to it off the camp road; named on the land and pinned on the region map. The site is no longer parked: Vale, base 6, one floor, the Ashbound, the way in a sanctuary. The right party at 6 holds its rooms 17–18 waves on four seeds with nobody fallen, as the Old Barrows' Ashbound at 6 (17). v1.139 (§3.1, dungeons; world doc v1.60; the owner: "do a similar dungeon style as the inside of a crypt"; [crypt-dungeon.md](./crypt-dungeon.md)): **a crypt's inside, the second dungeon inside a building.** Its kits are `crypt` and `ossuary`, and the Haddow Crypt is the prototype: a parked site at 6, one authored floor of five rooms (the stair hall, the hall of tombs, the chantry chapel, the ossuary, the founder's vault), the Ashbound in it. As in the inn, its walls stand whole: the back walls under a blind arcade, the near walls cut to a sill. Its tombs, altar and pews stand at the walls at the figures' scale, and every fighting room's middle stays open. Nothing in the rules changes. v1.138 (§3.1, the Reach; world doc v1.59; the owner: "Add it as a location in game with lvl 20 NPCs.. close to town in the overworld near ashgate"; [tavern-dungeon.md](./tavern-dungeon.md) §4): **the Shuttered Inn is placed: on the Reach, at 20.** Its door is on the Reach's overland, across the Kell road from Ashgate's north wall, on a short track off the road (outdoor.js `REACH.inn`, the Reach's inn piece, its door south). It is about 46 tiles from the town gate, named on the land and pinned on the map. One floor, no boss, no band: every fighting room is at 20 and the front room is a sanctuary, as every way in is. Its foes are a family of their own, the **taproom** (battle.js): the Redhand's cutthroats and brutes, with a crossbow in half the ranged slots and a cutthroat in the other half. The Redhand's own mix, two crossbows, wiped the right party (fighter, rogue, cleric at 20 in gear) by wave 7–9 on three seeds in eight in the inn's open rooms. The taproom holds 11–14 waves on all nine seeds, median 12. The Cold Seam's own goblins at 20 hold 12–14, median 13 (tools/balance/roomlv.mjs 300 20 20 1,3), so the inn sits a step harder than the Seam beside it. Nothing else in the rules changes. v1.137 (§3.1, dungeons; world doc v1.58; the owner: "Prototype a dungeon level that looks like the inside of a building.. a tavern. Needs more open floor to accommodate NPC battle but the walls are up and set dressing looks great"; [tavern-dungeon.md](./tavern-dungeon.md)): **a building's inside, a new kind of dungeon.** Its kit is `tavern`, and the Shuttered Inn is the prototype: a parked site at 6, one authored floor of five rooms (the front room and bar, the common room, the kitchen, the snug, the cellar hall), the Redhand in it. Its walls stand whole, unlike a ruin's: the back walls a storey and a half under a timber frame, the near walls cut to a sill. Its furniture stands at the walls at the figures' scale, and every fighting room's middle stays open. Nothing in the rules changes: the rooms fill, fight and drop their gate as every dungeon's do. v1.136 (quests; the owner: "Check similar quests and either adjust the quest completion text so that its open 2 chests on any level or fix the seed to match the quest.. i prefer the former to promote exploration"): **a chest quest counts chests anywhere in its dungeon, on any floor.** None of the seven names a floor any more (quests.js: *The Long Way Round*, *The Paymaster's Box*, *The Rolls*, *The Pattern Store*, *The Lease*, *The Last Wages*, *Night Boats*). The two that counted only below the first floor (the Paymaster's Box in Wickham Keep, Night Boats in the Canal Locks) now take any floor's. The first-floor ones already counted any floor and only said otherwise. Each Journal says "anywhere in the …, on any floor" and names the likeliest room as a hint ("The paymaster's strongroom, off the Barracks on the second floor, holds two."). Their tracker labels all lead with "Chests" ("The paymaster's chests" had shown as "The 1/2"), and the givers' lines say the same. *Night Boats* pays at 14, not 15: it can be done on the Locks' first floor, at 13. v1.135's extra chests stay as the rooms' hints. v1.135 (§9, the Reach's errands; the owner: "The quest 'the lease' says open 2 chests on first floor but there is only one chest on the first floor. Make sure there are 2"): **a quest that asks for chests on a floor finds that many there.** Three asked for two on a first floor that held one. *The Lease* now has a second chest in the Assay Yards' counting house, where Gunnar was told the lease is kept. *The Pattern Store*'s pattern store and *The Last Wages*' pay office each hold a pair, as their Journals already said ("the pattern store's", "the pay office's are the ones with the grille"). test/questchests.test.mjs holds every chest quest to its count. v1.134 (§9, the forge; the owner: "In the character inventory and equipped view show the enchantment level if enchanted", then "Use the same UI label as in the smith instead of the pill. Yes add to the name"): **the smith's +N shows wherever a piece does.** In the character window every upgraded piece, worn or in the bag, carries the forge's own green +N in its tile's corner (the ▲ that marks a piece better than what's worn moved to the top-left for it), and its name reads with it ("Moss-bound Falx +9", items.js `itemTitle`, as the forge and the shop already showed). The item card says how far it's been taken (nine pips, "Forged +9 of 9 · the top") and lists each stat at what it gives now with the smith's share beside it ("ATK +35 · +21 forged"; items.js `itemLines`). Until now it had listed the base stats, so a +9 read as a +0 though the comparison beside it, and the fights, used the forged values. Display only: no rule, save or replay changes. v1.133 (§10; the owner, "do #5"): **the second-town plumbing out.** With one town a land (v1.132) the town you're in is always the land's own, so what v1.130 added to tell a land's towns apart did nothing: the sim's `town` (and its getter), the exits' and the coach's town, the way home through the last town stood in, `createOutdoor`'s town, the npcs' and the quests' `town`, `?town=` and the World map's second pin are gone, back to how they were before v1.130 (the coach, the shop's shelves and a wipe's wake read the land's town, coach.js townOf). Save v56 drops the field (persist/save.js dropTown56, after v55's depotFor55 has read it). No rule changes; a replay is the same. v1.132 (§10; world doc v1.57; the owner: "Why two town centers with services kells rest and ash gate. Shouldnt kells rest just be a regular overworld area?", option A): **one town a land; Kell's Rest is a place on the Reach, not a town.** v1.130's second town is withdrawn: the Kell road's end has no way in, and the depot stands on the overland as it did before v1.130 (its houses, the Assay's colours, its well, its name on the land); Nan Ruddock and Davy Pruett are met at the Assay Yards' gate again (npcs.js `found`, the Yards' entrance), and Paid by Weight's first step is a word with Davy there; the Guild's coach has no stop at Kell's Rest; nobody keeps a Company Store (v1.131's Prosser withdrawn). A save that stood in Kell's Rest (save v55, persist/save.js `depotFor55`) loads on the Reach by the depot, its coach stop and its shop's shelves forgotten. The plumbing for a land's town (`state.town`, v54) stays: with one town a land it is that land's, and a wipe or a Homeward Scroll goes to it, as before v1.130. v1.131 (§8, §10; world doc v1.56; the owner: "Kell's Rest as a real second town"): **home is the town of the land you last stood in.** A wipe's wake (the temple, or a waystation's shrine) and a Homeward Scroll take the company to the town of this land it last stood in, not always the land's own: out of Kell's Rest, into the Assay Yards next door, and a wipe or a scroll brings you back to Kell's Rest, not a day's walk away to Ashgate (sim/core.js `goHome`: `curTown`, saved since v54, kept through the overland and its dungeons; in another land, that land's own town). Ashgate's gate on the overland still takes you to Ashgate. Kell's Rest's shop has its keeper, **Prosser** (smith.js `SHOPKEEP`), and the renderer builds ahead the town you last stood in, not always the land's own (hybrid.js), so the walk back from the Kell road is as quick as the walk back to Ashgate. v1.130 (§10; world doc v1.55; the owner: "Kell's Rest as a real second town"): **a land can have a second town, and the Reach's is Kell's Rest.** The Kell road's end on the Reach's overland, between the depot's colours, walks you into it (sim/outdoor.js `buildKellsRest`, an exit with `town: 'kells_rest'`), and its Depot Street lets you out where you came in (the overland's `kells_rest` arrival). A waystation, unwalled, in the Reach's own houses: its square is Ashgate's to the tile, the five services in the same places with their plaques at the same set heights (*The Short Weight*, *The Company Store* with shelves of its own, *The Bunkhouse*, the Ash Shrine, *The Depot Forge*), so the home screen's menu is the same; the Assay's fenced yard and ore sheds behind the street, the bunk huts in front, nothing green. **Nan Ruddock** and **Davy Pruett** stand in its square, not the Yards' way in; *Paid by Weight*'s first step is a word with Davy there (quests.js `meet` with `town`), and the compass walks you out of Ashgate, along the Kell road and into Kell's Rest (travel.js `town:kells_rest`). **The Guild's coach** stops at the Short Weight, a day from Ashgate (coach.js `kells_rest`; three from Thornwick), once you've stood in it. **The town you're in is saved** (save v54, `town`, a coach stop in your land; older saves and a stale or foreign one read as the land's own, `townFor54` / `townIn`); a Homeward Scroll and a wipe still take you to the land's own town. The World map's Reach tab pins it as a town, and its coach list has it. Preview: `?scene=town&region=reach&town=kells_rest`. v1.129 (§18; the owner: "for raids, rather than 10 waves to 100% difficulty lets speed it up a bit - 5 waves to 100% difficulty"): **a raid room's climb reaches +100 % at the fifth wave** (sim/modes.js raid `tide` { step 1/4, cap 1, hold }): +25 % a wave from the first's nothing, and held at +100 % through the tenth (a slot's climb turns back to the start after its top; a raid room's doesn't). Still ten waves to win a room. v1.128 (§18; the owner: "yes ease raid foe HP from 15 up"): **a raid's doubled foe HP eases from 15 up** (sim/modes.js `foeHpEase`, `foeHpOf`): ×2 to a foe's level 14, then 0.1 less a level, ×1.2 from 22 (attack still +15 %). The raids from 15 ran about twice the low bands' length and were won half as often in the same gear. Measured (tools/balance/raid.mjs, a fighter and two Any, Fine +3 two levels over each top, 4 seeds; before → after): the Canal Locks at 17 3/4 → 3/4, 21.1 → 20.6 min; the Cold Seam at 23 2/4 → 4/4, 24.2 → 17.8; the Assay Yards at 26 2/4 → 1/4, 25.7 → 17.8; the Cinderworks at 32 1/4 → 4/4, 19.0 → 14.5 (8/16 → 12/16; Wickham Keep at 8, unchanged, 4/4 in 12.8). In the raid's own kit (Common +1) a dungeon's top level still loses, 0/4 at 15, 21 and 30, as at 6. Steeper (to ×1.0) won no more (12/16): what loses the Yards and the Locks isn't HP alone. v1.127 (§8; the owner: "yes guard heirlooms when the bag is full"): **a full bag never costs an heirloom.** Other gear that won't fit is salvaged at once for its fee, or left where it fell when the purse is short (v1.107); an heirloom is neither: it's held for the company (sim/loot.js `keep`, `state.held`) and goes in the bag the first tick it has room (`release`), with a word each way. Held heirlooms are saved (save v53, `held`, absent when none) and count as owned, so the Ring's and the raid coffer's once-only heirlooms aren't given twice. Also: the bag shows an upgrade for the sheet's member first, then by rarity (the view only); Hide helm on a rogue takes the hood off (the model's own, Rogue_Hooded). v1.126 (§10, §7.1, §10.3; world doc v1.54; the owner: "Ok do all of this"; [reach-plan.md](./reach-plan.md) *The build sheet*): **the rest of Act III's dungeons.** **The Assay Yards** (22–24; sim/sites.js `assay_yards`, plans.js, two floors, kits `yards` · `quota`): the Assay's men (`assay_guard`, `assay_xbow`, its bolts) and the haulers; **the Weighmaster** (mech `scales`: every 11 s the pan comes down on whoever has the most life left, a tell of 1.7 tiles landing in 2.2 s for 45 % of max HP; heirloom *Short Weight*). **The Forgehall of Oruth** (25–27, kits `forge` · `deepforge`): forgewights, renegades; **Oruth** (undead; mech `anvil`: every 18 s he works at his anvil 4 s, and unless the company takes 5 % of his life off him while he works, one of his wights rises re-armed; heirloom *Oruth's Last Commission*; first tuned at 16 s, 8 % and an elite wight: one wipe in three, 114–166 s; now 82–86 s, lowest 60–72 %). **The Cinderworks** (28–30, kits `works` · `vault`, the Magma Vault its second floor): cinder hounds, furnace-priests (fire bolts); **Morrow Vane** on the first floor's hall (mech `flee`: at a quarter of his life he runs, `bossFled`, and is gone; no blow brings him lower, so he always runs; it counts as his fall, `bossDown` `fled: true`) and **the Stoker** on the second (mech `vents`: every 10 s the floor glows under each of the company and three more spots, 1.6 tiles, landing in 2 s for 30 %); the Stoker keeps **Furnace Nine**'s lamp (lamps.js `furnace_nine`, 18 souls), broken when he falls. **The Ninth Vault** (30, hidden, its door up the volcano's flank shut till the Chronicle finds it; vault *The Quota Ledgers*). Measured (tools/balance/boss.mjs, the right party at the hall's level, 4 seeds): the Weighmaster down in 71–80 s, Oruth 82–86 s, Vane runs at 23–30 s, the Stoker 46–55 s; nobody down. Walked through (tools/balance/pace.mjs, 3 seeds): the Yards 15.1 min, the Forgehall 16.4, the Cinderworks 14.2, no wipes (the Cold Seam 13.7). **The premium past 18 stops at 22** (battle.js `PREMIUM_HIGH_TO`): run on to 30 it outgrew the party (the right party held 7 and 10 waves at 24, six at 30); capped, the contract (smoke-test.mjs, now 24, 27 and 30 too) holds: the right party 10–12 waves from 24 to 30, a lone hero down in the first wave, a room three up beats the party by wave 8 (at 21 → 24, wave 10 at 266 s). **Four spawn points** (camps.js, one a band, each off every road by more than its reach): the hounds' den (20), the renegades' camp (23), the haulers' road (26), the Assay's wagon with the Redhand on it (29); a lone fighter at the level loses each, the right party wins each (camps.mjs). **Ashgate's outskirts** are ore sheds and tipped slag, not the Vale's farms, beasts and wheat. **Furnace Nine, the Reach's region boss** (§19; sim/ring.js `FURNACE`, `RINGS`): the Kingstone's event a half hour on, its window the first 15 minutes after every half hour (id `…THH:30`), at the Vault's mouth (camps.js `reach_mouth`, the 28–30 band's spawn point: furnace-priests and a hound on the furnace yard west of the Vault's ruin, its arena cleared of scatter, 96 % open ground). It burns only once the company has broken it (the Stoker's lamp, `lampsBroken`), from level 25, every hero synced to 30; the Kingstone's tells, its own HP steps (1, 1.85, 3.3, 3.9, 4.6), and it **feeds on the fallen**: one who goes down within 8 tiles of it and gets up at the edge, not raised, gives it 2 % of its life back. Heirloom *Quota*. Measured (tools/balance/regionboss.mjs --boss furnace_nine, the right party at 30, 3 seeds a head count): 2–5 companies won 12/12, median 5.0–6.4 min, 0–0.3 downs a run (first at the works' foot, 70 % open ground, and the Kingstone's steps: five companies 8.5–10.6 min, one in three out of time). The clock, the line, the news, the minimap's mark and the World map's pin say whichever window is open, else the next the hero can stand in. **Save v52**: the level-24 trials (`<cls>24`, taught in the Reach); an older company keeps a 24 it had (trials24For). v1.125 (§8; the owner: "Reduce the drop rate of home scrolls to 20% of current"): **the Homeward Scroll drops a fifth as often** (items.js SCROLL_DROP): a chest 3 → 0.6 %, an elite 4 → 0.8 %, a boss's first fall 15 → 3 %, his later ones 5 → 1 %; Wendel still sells them at 300. Measured over 20,000 drops a source (a scroll is rolled only where the gear isn't): per thousand elites 40.4 → 7.6, chests 29.9 → 5.9, bosses 150.9 → 29.9. v1.124 (§10, §17, §7.1; world doc v1.53; the owner on [reach-plan.md](./reach-plan.md): "Act 3, go with your recommendation. Furnace Nine at 30 after on the hour, Morrow Vane escapes. Be sure to dress the overworld and dungeons to the theme, run critic passes in the area and new NPC models"): **the Cinder Reach opens, and its first band.** The plan's decisions are taken: four bands of three (the Cold Seam 19–21, the Assay Yards 22–24, the Forgehall of Oruth 25–27, the Cinderworks and the Magma Vault 28–30) and the Ninth Vault (30); the Slag Tunnels a spawn point; Morrow Vane runs at a quarter of his life; **Furnace Nine, the region boss, burns at half past every hour** (15 minutes, from level 25), the Kingstone keeping the top of it. Built now, the plan's steps 1–3: (1) **The land** (sim/regions.js `reach`, open when `ch2_the_last_office` is done): the **Wickham road** leaves the Vale's north edge off the warren track, west of Wickham Keep, through a pass in the range (outdoor.js `PASS`: the same draws, nothing put there, so nothing else on the Vale moves), and comes into the Reach at its south edge; shut until Act II ends, with its line. **Ashgate** is the Reach's town and a coach stop, two days from Thornwick (coach.js). The World map has the Reach's land tab and its place on the wall map. (2) **The Cold Seam** (sites.js `cold_seam`, plans.js): *the Old Pithead* (the Shaft Head, the Lamp Room, the Pay Office, the Long Gallery, the Winding Room) and *the Warren* (the Breakthrough, the Burrow Hall, the Larder, the Spoil Cut, the Tally Cave), dressed from the existing pieces (timbers, carts, windlasses, the pay office's strongboxes behind bars; the warren's bedrolls, fires and spoil; world.js kits `pithead`, `warren`); a gate before every room past the first ring as everywhere (v1.118). Its foes: the Scrag Warren's goblins and a new kind, the **slag hauler** (a brute's blow, slower, harder: the floors' elite). (3) **The Foreman** (Gritch, battle.js `foreman`, mech `chutes`): every 12 s (CHUTE_S) he blows the whistle and a load of slag comes down the old chutes onto a cross chalked under each of the company: a tell 1.8 across, landing 2.4 s later (CHUTE_WIND) as 32 % of the max HP (CHUTE_HURT) of whoever is still on it; the AI steps out of a tell it has seen, as from the Kingstone's. He leaves **The Whistle** (a charm). Measured (tools/balance/boss.mjs cold_seam 21, three seeds): down in 59–63 s, the company's lowest 63–72 %, no downs; the whistle 4–5 times a fight, 1–3 of its 12 loads finding somebody (the Toadking at 12, for scale: 49–50 s, lowest 69–76 %). (4) **The contract at 18 and 21** (smoke-test.mjs): the right party holds a same-level room 12–14 waves; a lone hero is down at once; a room three up defeats the right party. That last one failed (the level-21 party held a level-24 room 12 waves standing): a foe's stat line grows by a fixed step a level, so each level is a smaller share of the last, and three up stopped being a wall. Past 18 foes now carry **PREMIUM_HIGH**, 6 % a level on top of PREMIUM (battle.js `premiumOf`); at 21 against 24 the party falls at wave 7. Nothing at 18 or under changes. The pacing walk (tools/balance/pace.mjs cold_seam): done 3/3, median 13.7 minutes, 41 waves, 6 gates, no wipes (the Fens' dungeons: 12.9–14.6). (5) **The look and the cast** (critic passes: [art-critic-pass-reach.md](./art-critic-pass-reach.md), [art-critic-pass-reach-cast.md](./art-critic-pass-reach-cast.md)): the Reach drawn as ash, black slag-brick and rust (convert.js's `ash` look in place of the desert's sand), ember vents off the roads, a murky Ashwater, an ash sky and a warm, readable dusk; four pieces of its own (the pithead wheel over Ashgate's gate, the Cinderworks' furnace hall and smoking stacks, Furnace Nine's stack, the Cold Seam's headframe); the dungeon looks `pithead` and `warren`. Ashgate's people, its miners, Tamsin, the slag hauler and the Foreman as models of their own, the dwarf-folk short and broad. v1.123 (§6.1; the owner: "Class selection the char model is too high on the screen. Take a critic pass at the new player start pages"): **the creation screens, a critic pass.** The stage keeps the phone's status bar and its caption clear: it is 27 % of the screen plus the top inset, and the figure is framed in what's left between the caption and the sheet's edge, standing on the sheet (was: the top 24 % from the screen's edge, the helm under the clock). On the Born and Ready steps, where the sheet has room to spare, the stage grows to 36 % and the hero with it. The Look step frames head and shoulders while a part of the face is chosen and the whole figure for build and height, eased between (the temple's barber the same), and the preview draws at the phone's own pixel ratio up to 3 (was 2), so the painted face is sharp. The Marks are pills that fit their words (the ‹ › buttons' 44 × 44 rule had made them circles, the words spilling over each other). A class's numbers keep each label with its value, and its skills are a line of their own in the book face, "a new skill every 3 levels" said once in the step's line. Each step opens at its top (the Look step had opened scrolled, as far down as the class list had been). The Ready card lists class, born, trait and origin as labelled rows. v1.122 (§19; the owner: "The stone king moves too fast for how big and heavy he is.. adjust, critique"): **the Kingstone moves as a giant.** Measured in Luminati on the manual clock, his foot bones sampled every frame of a fight: he walked at most 1.54 tiles a second (a fighter runs 6.8), so his pace across the ground wasn't it. What read as fast was the way he moved: a third of a 20 s stretch he swung while still walking, his body sliding on in the blow's pose, a planted foot sliding at 3.4× his pace; and his walk cycled at a man's stride (the golem's art carries no measured stride, so it took a man's 2.2 tiles, though the golem stands twice a man's height), his feet sweeping at 7× his body in plain walking. Now **he plants to swing** (he never walks while a blow winds up or lands), **walks slower** (RING.king.pace 1.4 → 1.1: 1.21 tiles a second) and **turns slower** (1.5 → 1.2 radians a second), and **his stride is a giant's** (the golem's 4.4 tiles a cycle, twice that for him: his feet at 5× his body, from 7×, his steps about one every two seconds). The fight is as it was: the Kingstone tool (1, 3 and 5 companies at 18, four seeds) won every run either way, 5.7–6.1 min, the same tier and pay. Burst frames old against new: the slide while swinging gone. test/ring.test.mjs: it stands to swing, at a giant's pace. v1.121 (§3.3b, the pacing check the owner asked for after v1.117 and v1.118; `tools/balance/pace.mjs`): **a dungeon walked through, before and after the gates a room.** The right party at each floor's level in a seasoned stand-in's kit, from a new slot, rested between rooms, holding each gate's room till it drops, to the site's last boss, five seeds a site. After: every run done, 8.8 min (the Old Barrows) to 14.6 (the Drowned Abbey), about 41 waves and 6 gates a site, no wipes. Before (one 20-wave gate before each last hall): the Barrows and Wickham Keep alike (10–13 min, 42–45 waves, no wipes), but from the Sunken Chapel on the 20-wave gate was a wall: the tide at +50–100 % by its last waves, the company wiped 39–68 times a site in five runs and finished 1 to 4 of 5 (the Chapel's median 82 min, 244 waves). The fights pay the same an hour either way (8.5k XP an hour in the Barrows to 107k in the Abbey). So a dungeon is now a quarter of an hour's walk at its level, with a gate every room or two and none of the old wall. The check also found a fight that could never end: a companion stranded in the next room (a rogue at Toadking's Mound, ten tiles of rock from its foes) walked straight at its foe through the wall, the foes leashed to the room crowded its edge, and with the hero and the cleric down the wave never fell. It walks back in now, by a real way (battle.js walkBack, dungeons only; test/walkback.test.mjs), and the Mound's stalled run finishes in 12.6 min. v1.120 (the HUD; the owner: "I want to swipe left on the player tiles to show the chat window. The chat window can be expanded to cover most of the screen. Battle still happens behind the window. World events can show up here", and on its mockup, [chat-dock-mockup.html](./chat-dock-mockup.html): "build the chat dock, event buttons act at once, build as is"): **the chat dock.** A swipe left on the party cards slides them out and the chat in; a swipe right (or ‹) brings them back. Its handle drags it up to just under the HUD's wave pill and the minimap, or a tap opens it wide; it's translucent, the fight going on behind it, and opened wide it shows the company's health in a strip at its top; ◐ sets how much shows through (dim, clear, solid). Four channels: **All**; **World**, the world's news (the old stones stirring and the Kingstone standing, each with **Walk there**, which walks the company to the stones at once, as the World map's card does, or says in the line why not: under level 10, in a dungeon, another land; a boss back in his hall); **Chat**, other players, which waits on online play and says so (`src/net/chat.js`: a line is the player's own words, plain text, 1 to 140 characters, filtered before anyone else sees it); **Company**, the company's moments (a level, a boss down and when he's back, a gate down, a lamp, a cage, a Rare or Heirloom found, a quest done, a member raised, a wipe). Every line is written ahead and filled with names. With the cards showing, a dot above them says there's a page to the right and counts the World and Chat lines unread. `src/ui/chatdock.js`; a browser check. v1.119 (§17 *Lamps and the count*; the owner, on a cage's banner reading "12247 freed": "Breaking cages frees too many souls.. whats a more reasonable count", then "Ill go with your suggestion for souls freed. No need to fix existing saves"): **souls freed counts only what the company frees by its own hand**: a cage broken (one; Brother Teague's too), and the souls a lamp held the first time it breaks (16, 12). An Ashbound put down goes free by itself and adds nothing, nor the line a broken lamp lays down. Measured before, an hour fighting one room: 169 souls in the Drowned Abbey, 200 in the Canal Locks, 562 in the Old Barrows, nearly all from kills; now that hour is its cages, 13 and 19 (none in the Barrows). The cage's banner no longer carries the total ("Pike breaks the cage · a soul goes free"); the Chronicle keeps it. Saves keep the count they have (the owner). Story bosses' falls stay uncounted: Garrow, the Robed Stranger and Teague are living men. v1.118 (§3.3b; the owner: "There should be a gate between every dungeon room not just the final room, 10 waves to open. Once opened always open for that game slot"): **a gate a room.** Every room past the first ring off the entrance stands behind its own iron gate, dropped by 10 waves held in one visit of a room before it (the last hall's too: it was 20); open for good in the slot (`site:floor:room`; the last hall's keeps `site:floor`, and open, it opens the whole floor, so older saves keep every room they had reached). Measured over 57 floors of every site at three seeds: 1 to 4 gates a floor, every floor walks gate by gate to its end, no gate up lets its room be reached. sim/world.js gatesOf. v1.117 (bosses, v1.73 turned round; the owner: "Every Boss room, when boss is defeated regular NPCs should still spawn, and show the timer for when the boss will respawn"): **a boss's room fights on while he's away.** Once he falls the waves go on in the same visit, the floor's own foes on the room's tide, and every visit while he's away is an ordinary room fight; when his 30 minutes are up his next wave is his again, mid-visit too. A side room's boss (Brother Teague's cell) the same. The timer shows under the room's wave pill for the whole fight ("The Rat King · back in 29:11"), and his fall's banner says "back in 30 min · the room fights on". Two things keep their quiet: a found companion waiting in the hall to be spoken to (Brannoc in Garrow's) holds it till he's joined you, and a raid's rooms are as before (its boss always home, its won rooms quiet for the run). With it went a bug that let a side room's boss back at once (an inner function shadowed battle.js bossGone). sim/battle.js roomBossAway; test/bossback.test.mjs. v1.116 (§19; the owner: "The region boss wont show even if it is time if i am already fighting the stone giant NPCs, i have to exit the ring for the boss to show"): **the hour comes mid-fight**: when the Kingstone's window opens while the company is fighting the old stones' golems, they go back into the stones and the Kingstone stands up among the company, its fight begun where it stands, as walking in would start it (a company under level 10 fights its golems on). v1.115 (§8; the owner, on the forge in play: "The button to make the upgrade and the chances bar should be at the top. Also show the item image and a slot next to it for the selected item to help upgrade... this should just be the upgrade window", then on the mockup: "Yes like this. Yes allow heirloom with double click. Already upgraded items also improve upgrade chance. Fail rate no more that 10, but using good items can get this under 5%"): **the Upgrade window, and gentler odds.** Upgrade is a window of its own (no Reforge or Salvage tabs; the forge's menu line says +1 to +9 and a piece of gear). At its top, held there while the list scrolls, the anvil: the piece, a + and the slot for what it takes, what the step does, the odds as a bar and in words, the price and Upgrade. Under it, the pieces to upgrade (tapping the piece's slot) or the bag's to give up, grouped: those that help, safest first; those that barely help; heirlooms and upgraded pieces apart, and an Upgrade with one of those asks a second tap (*Give up …? Tap again*). **At worst 10 % goes wrong**, failing and breaking together: 2 % at the step to +1, 3, 4, 5, 6, 7, 8, 9 and 10 % at the step to +9 (breaks from +3, at most 4 %; they were 10 % to 95 %); good pieces bring it under 5 % (a Rare for the same slot: 2.7 % at the step to +9). **A piece given up that's upgraded helps more**, 5 % less risk for each +1 it has. v1.114 (§8; the owner: "gear upgrades: add chance of failure, and possible destruction. Lets also require at least 1 piece of gear along with embers. Higher rarity gear lowers the failure/destruction change. Same gear slot even further. Add a cool animation effect for upgrading gear. Show me a prototype first", then on the prototype: "1 no, 2 drop level, 3 no - but lower level doesn't provide as much chance improvements, 4 keep - build it. Lets also go to +9 gear as a top out, increasing current buffs by 150% of the buffs provided at +5"): **an upgrade is a risk, takes a piece of gear, and goes to +9.** Each attempt takes its gold and cinders and a piece from the bag, whatever comes of it, and then it takes, fails or breaks the piece (the odds in §8's table: with a Common from another slot +1 90 % safe, +5 32 % with an 18 % break, +9 5 % with a 33 % break). The piece given up scales the fail and break chances by its rarity (Common ×1, Fine ×0.7, Rare ×0.45, Heirloom ×0.2) and ×0.6 more from the same slot; one below the upgraded piece's level gives that help less, none ten levels down. A failure at the step to +4 or above drops the piece a step; under it the piece stays. A broken piece is gone, worn or not (its slot left empty). **An heirloom never breaks** (its break is a failure). Upgrades already made are kept. **+6 to +9**: each adds an eighth of what +5 gives, so +9 is 1.5× +5 (base stats +150 %, traits +75 %), for 720, 960, 1,280 and 1,600 gold × item level and 35, 45, 60 and 80 cinders. At the forge: Upgrade asks for the piece to give up, the bag's pieces listed safest first with their odds, then the odds as a bar and Upgrade; then the forge plays it out: the piece given up burns into embers that pour into the one on the anvil, three hammer blows, and a gold flare and the new +N, a grey fizzle, or the piece cracking apart (ui/forgefx.js). The roll is the sim's (`UPGRADE` stream, the item and how often it's been tried: `ut`, kept on the item), the same for everyone who does the same. Measured (`roomlv.mjs --up`, the right party at 12, two seeds): a room three up (15) held 0 of 2 in the kit at +0, 2 of 2 at +5 (lowest 32–34 %, 2 downs), 2 of 2 at +9 (lowest 60–64 %, no downs); a same-level room 15–16 waves at +0/+5, 17 at +9. v1.113 (§3; the owner: "melee combats still sit very close - put a little bit more default buffer/distance between - there should be no real change to combat effects or outcomes.. its just visual distance"): **a fighter and the foe at its blade are drawn a little further apart**, each pushed back along the line between them by up to 0.4 tiles while they stand within 4.2 (eased in and out; the sum held to 0.6 a figure). Presentation only (render/renderer.js spreadFrame): the sim's places, reaches and blows are as they were, a replay the same to the bit. Measured (a level-6 Barrows fight, 90 s, the fighter against the nearest foe): drawn 38 px apart → 47 px, the sim's distance 3.39 tiles before and after. v1.112 (§17; the owner: "put the Mere Tower entrance just on the main menu - like party up and arena. Move it off of the actual map"; world doc v1.51): **the Mere Tower is reached from ☰.** Once the Fens are open, ☰ → *The Mere Tower* (greyed under level 12, its line the best wave) has Wenna Pike row the company out from wherever it stands, out of a fight; *Home with Wenna* at a landing, or the stair down out of the hall, brings it back to exactly where it was, as the Bowl and a raid do (`towerGo`, a pocket trip). The ferry stage, its sign and the way in on Saltmere's jetty are gone; the jetty and her punt stay. The climb's rules are unchanged: walked out mid-climb, the satchel is lost; the climb is the save's and carries on next time (a save made up there is the world the company came from). v1.111 (§5.1; the owner, on movement skills: "do #4", the Vault's treatment for the others): **Earthshatter is a hop and a slam, Shadowstep a dash.** Earthshatter: a crouch (0.38 s, the cast's wind-up, as before), a hop straight up a tile and a half with the sword raised (0.42 s in the air), and the blow, the knockdown and the spikes as he lands, held 0.35 s over it. Shadowstep: she goes (0.3 s), low and fast on a curve round the shooter, half gone into the smoke at its middle, and the stab and its sure crit land as she comes out behind it, held 0.3 s; the smoke where she stood as she goes, the smoke and the cut where she comes out. For the sim each stays where it stood until the blow (battle.js TIER.slam, TIER.step: a `go` event, then the landing); the motion is the renderer's (src/render/moves.js). Their numbers are unchanged. Measured (`roomlv.mjs --loadout`, the right party in a same-level room, five minutes): Earthshatter at 21 and 24 over 20 seeds held 17 before and 15 after (the room's own noise: the defeats on other seeds each way, downs 13 → 17 in all); Shadowstep at 21 and 24 over 6 seeds held 5 before and 6 after. v1.110 (§19; the owner: "starting the region boss battle - flagged for all upgrades - even there were no actual upgrades or points to be spent. Also - move the region boss further to the NE corner, and make sure the ground area is clear of trees - and no water or mini islands for players to get stuck on"): **the Kingstone's level lends no points**: in its fight the party is fought at 18, but attribute and skill points are earned by the level a member came in at (`syncFrom`), so nothing is shown to spend and nothing can be spent on the loan; out of it, all as it was. **The old stones stand in the Fens' north-east** (200, 40; they were at 126, 80 among the meres and carr, world doc §3.2): a clearing of 32 tiles round them, dry and open, every one of its tiles walkable from Saltmere on any seed. Any mere the seed laid that reaches into it is dried whole, with the willows and dead at its edge; every tree, rock and bush reaching in is gone; the named meres keep their shores. It is carved after the land is built, so the rest of the fen stands tree for tree as it was (the Fens' cover 16.0 → 13.4 % with the corner's wood gone). v1.109 (§18; the owner: "Raid gate wave to 10 waves should also go up to 100% npc increase difficulty, not tap out below 100% as it is now"): **a raid's room climbs to +100 % at its tenth wave** (+1/9 a wave from the first wave's nothing; v1.108's +5 % a wave stopped at +45 %), as a room out of a raid climbs to +100 % over its twenty. Measured (`raid.mjs`, a fighter and two Any stand-ins, four seeds): at each dungeon's top level, won 2 of 16 → 1 of 16 (the Old Barrows at 3 1/4 in 17.8 min, 13.6 before; the Keep, the Chapel and the Mound 0/4); two levels over the top, 11 of 16 → 5 of 16 (the Barrows at 5 3/4 in 12.5 min, the Keep at 8 2/4 in 14.9, the Chapel at 11 and the Mound at 14 0/4). **By gear** (`raid.mjs --gear`, the three in the same kit, four seeds a dungeon): in Common +1 (the default) 1 of 16 at the top and 5 of 16 two over; in Fine +3 3 of 16 at the top and 15 of 16 two over (12.6–19.4 min); in Rare +5 16 of 16 at the top (11.6–16.8 min) and two over (9.8–15.3 min). v1.108 (§18; the owner: "Raids- double the hp of all enemies, and they attack 15% harder. Also now 6 waves to drop a gate it should be 10 waves"): **a raid's foes have twice the HP and hit 15 % harder**, bosses and escorts too; **a raid's room is won after ten waves** (six before), so its gate drops at the tenth; the tide climbs +5 % a wave to +45 % at the tenth (it was +10 % to +50 % at the sixth). Measured (`tools/balance/raid.mjs`, a fighter with two Any stand-ins, four seeds): at each dungeon's top level the Old Barrows at 3 won 3/4 in 6.5 min → 1/4 in 13.6, Wickham Keep at 6 2/4 in 7.7 → 0/4, the Sunken Chapel at 9 4/4 in 10.1 → 1/4 in 21.1, Toadking's Mound at 12 4/4 in 9.6 → 0/4 (13 of 16 → 2 of 16); two levels over the top, 11 of 16 won in 12–20 min (the Barrows at 5 3/4, the Keep at 8 2/4, the Chapel at 11 3/4, the Mound at 14 3/4). v1.107 (§8, §12; the owner: "Salvaging for embers should cost 50 gold for common and up to 500 for heirloom. Half offline exp progress again"): **salvage costs gold**, 50 a Common, 100 a Fine, 250 a Rare, 500 an heirloom (sim/items.js SALVAGE_GOLD), on the bag's Salvage, the smith's every-plain-Common and a find that meets a full bag (salvaged at once if the purse covers the fee, else left behind: a full bag is no way round it); refused without the gold. **Time away pays a quarter of a kill's XP** (AWAY_XP 0.25, was 0.5): the right party at 4 two hours in a level-3 room now gains ~6,550 XP, no level (three-fifths of the way to 5), where at half it reached 5. v1.106 (§19; the owner: "Hits from the region boss should take my level 15 char down to about 30% health, the second if im not healed enough should knock me out. Run a game plan and animation, movement critic pass on the region boss.. he moved janky and stayed in 1 spot. Can we spawn the region boss directly in the map?"; [kingstone-critic-pass.md](./kingstone-critic-pass.md)): **the Kingstone stands in the Fens' own map, hits for 70 %, and walks.** In a window it stands at the old stones' middle in place of their golems, and walking into their reach starts its fight there, in the map (no Ring of its own, no Enter button; out of the stones mid-fight is walking out on it). Every hit of its takes 70 % of max HP, a hero left at 30 % and Downed by a second unhealed: its plain blow is now a fourth tell, the **slam** (a circle of 2.4 under whoever's nearest, 1.3 s, every 4 s, 3 cracked), and the stamp, the sweep and the stones land at 70 % too, the guards' shares (Hold the Line, Ancestral Guard, the totem) not thinning them. It walks at a giant's pace to the thick of whoever it can't reach, turns at most 86° a second, plants its feet for a stamp or a sweep, and its heavy swing lands with each tell. v1.105 (§19; the owner, on [region-boss-proposal.md](./region-boss-proposal.md): "Ok go with your proposal, except world boss at the top of each hour for now (24x)"; world doc v1.50): **the Kingstone, the first region boss.** At the top of every hour, for 15 minutes (announced from 10 to), the old stones' centre stone in the Greywater Fens stands; a company of the Fens' band (level 10 up) walks into the stones and is taken into **the Ring**, with up to four other companies (offline, AI companies: the Bowl's), everyone fought at level 18. Four times a man, very high HP stepping up as companies come in, and three attacks each told on the ground and avoided by moving (stamp, sweep, falling stones), faster once it cracks at half. No wipe: a Downed hero gets up at the ring's edge after 8 s at no cost. Paid once a window by tier (Gold, Silver, Bronze, from the company's part), with a 4 % chance at its heirloom, *the Kingstone's Ember*. Save v51. v1.104 (§8, §17; the owner: "The number of souls in a lantern seems way too high.. should be under 20", "Half the gold drops across the board"; world doc v1.49): **a lamp holds 16 or 12 souls, and dropped gold is halved.** The Third Legion's standard-lamp frees 16 when it breaks (240 before) and the Abbey's choir-lamp 12 (312 before): the bound walk, and each one put down is freed by itself (save v50 takes the difference off a count that broke them before). Every drop of gold is half what it was: a kill's and a boss's coin and a chest's (`GOLD_DROP` 0.7 → 0.35), the Mere Tower's pay a wave (120 → 60 × its climb) and a raid's coffer (50 → 25 × the band's top). Quest and board rewards, expeditions' pay and the Bowl's marks are paid, not dropped, and are as they were. Measured (`tools/balance/loot.mjs`, the right party an hour at a level): 2,351 → 1,148 gold at 3, 9,188 → 4,489 at 6, 17,839 → 9,184 at 12, 25,104 → 12,625 at 15, the gear found the same; the Mere Tower's climb at 12 (`tower.mjs`), 1,581 → 790. v1.103 (§17; the owner, on *The Sickpools*: "It isnt clear to the player how to find or identify the harvesters to complete this quest"): **a full cage burns; an empty one is dark.** Only the harvester who leads a lot in (the elite, every fifth wave, an orange bar) carries a caught soul, and only its cage is lit now, a violet light with a halo round it; the rest of the lot carry their cages empty and unlit (before, every harvester's cage glowed alike, so the one Pim's "the ones that glow" meant couldn't be told). When it comes in the screen says so (*A harvester comes in with a full cage, lit*), and the journals of *The Sickpools*, *Dead Water* and *The Marker* say every fifth wave, the cage that glows and the orange bar. No change to the fights. v1.102 (§3.1, §17, §18; the owner, after the Fens audit: "Yes go ahead with recommendations"; docs/fens-dungeons-audit.md §4–5; world doc v1.48): **the Greywater Fens' dungeons are authored as the Vale's are**: Toadking's Mound, the Canal Locks and the Drowned Abbey two floors each (three before), five spaces a floor, halls 10 wide, the same rooms every visit, each band's three levels over its two floors (plans.js). The Mound: the Landing, the Reed Beds, the Eel Store, the Mudflats, the Toad Pens; then the Stilt Stair, the Net Walk, the Old Burying-Ground, the Slipway and the Boat Hall (the Toadking, Wren). The Locks: the Lock Gate, the Lock Chamber, the Tally House, the Basin, the Sluice; then Vat Seven's five, the Vatwarden in the last. The Abbey: the West Door, the Cloister Walk, **Brother Teague's cell** off it (a side room's own boss, a first: battle.js sideBoss), the Garth, the Choir (the Drowned Choir); then the Night Stair, the Dorter, the Scriptorium, the Lay Crypt and the round Chapter-House (the Abbess Below). Every quest, line and find moved with its floor; Wren's *Settled* holds the cloister now (the Choir's hall had its boss). Generated halls are 10 wide too (the Mere Tower, the Undercroft: 6 before). Save v49 (a Fens visit under way starts again at its way in). The fights: every room at its own level held 10+ waves by the right party (11–15; 10–16 before), every boss down to it at his hall's level in 51–90 s, the farm 14 chests an hour at 12, 15 and 18 (13, 0 and 53 before). v1.101 (§18; the owner: "Raid dungeon no more than 2 floors like our overall dungeon rules"; docs/fens-dungeons-audit.md): **a raid runs two floors at most**, a three-floor dungeon's last two (the Fens' three), setting out at the first one's stair, whose way up leaves the raid; its last boss still ends it. The same wins at the band's top and middle; a Fens run a third shorter (the Mound 21.9 → 15.4 min, the Locks 19.5 → 13.6, the Abbey 10.1 → 5.8) and a third less found before the coffer. v1.100 (§18, §18.1; the owner: "Lets go with your recommendation on 1 and 2, except if never return then no chest or loot that happens after you leave"): **raid rewards kept as they are** (the daily three holds them in bounds), and **the rules for raids with other players** (§18.1): walking out forfeits your coffer; a drop-out back before the end keeps theirs; one who never comes back gets no coffer and nothing that dropped after they went; lanterns never counted in a raid or an event; no board job for an event; a region boss the first event. The rules of each kind of play are one table in the sim (`src/sim/modes.js`), with no change in play. v1.99 (§5.1; the owner: "Vault skill need a slower more dramatic jump and attack animation"; docs/combat-fx.md): **Vault is a slow, high leap**. The fighter crouches for 0.5 s (the cast's wind-up: it was the 0.38 s of any heavy blow), is 0.8 s in the air (it was 0.3 s, and he was drawn popping to the foe), and the blow lands as his feet do; he stays down over it 0.45 s before he fights on. In the air he rises a man's height and more (2.2 tiles, a little more the further he goes), hangs over the top, the sword drawn back over his head, and brings it down onto the foe; then the floor cracks under it, dust is thrown out in a ring and the camera jolts harder than a heavy blow's. A war cry as he springs, the thud as he lands. Its numbers are as they were (1.5× on the foe, 0.6× round it, knocked down 0.8 s, 3–8 tiles, 14 MP). The longer cast costs nothing measurable: the right party with Vault in its four held 8 of 9 rooms two levels up at 15, 18 and 21 before and 8 of 9 after (tools/balance/roomlv.mjs --loadout). For the sim he stays where he took off until he lands; the arc is drawn (src/render/leap.js). v1.98 (§3.1; the owner, from a reference: "some height variations in walls, some minor dressing on top of walls", then "Implement the wall variations but no ribs"; docs/walls-ruin-spike.md): **a dungeon's walls have a ragged top**: the back walls rise and fall in runs of two or three tiles, a pier now and then a block taller with candles and a small flame, rubble and the odd fallen block on the tops (no bones), and the near walls broken down to 0.5–1.5 m so they frame the room. **v1.97 · 2026-11-14.** v1.97 (§18; the owner: "Propose a party up and raid system.. higher chance of rewards but limited number per day. Just the main character.. looking for groups to party up with 2 others…", then on the proposal, docs/party-up-raids-proposal.md: "3 per hero, when set out, dungeon as is, no penalty for loss, start with what we have, use the term Raid"): **Raids**, stage 1: from ☰ → Party Up, the hero alone with two stand-ins (AI heroes the Guild finds, the classes you ask for each seat) runs a band dungeon with an end: six waves a room, the gate down when the room before it is won, the band's boss ends it; three a hero a game day, spent on setting out; better odds and a coffer; a loss costs nothing (save v48). **v1.96 · 2026-11-14.** v1.96 (§13; the owner: "Wren was hard to see in the toadking dungeon.. put a gold ring on the ground around these types of quest NPCs if they are in the dungeon"): **a named person met in a dungeon stands on a gold ring**, fight or no fight: the companions found on a floor (Wren in the Toadking's hall, Brannoc in Wickham Keep) and the people at a dungeon's mouth (Tobin, Ned, Hester, the Kindler). **v1.95 · 2026-11-14.** v1.95 (§10; the owner: "Add a smith in saltmere.. all services in Every town"; world doc v1.47): **every town and waystation has all five services.** Saltmere gains its forge, *the Tidewater Forge* (upgrade, reforge, salvage, as Thornwick's), on the square's deck where a town's smithy stands, its door to the cistern; the square's bar shows five everywhere. **v1.94 · 2026-11-14.** v1.94 (§17; the owner: "Remove the tag lines, sand is raked.. etc. same with the end of a battle remove the text line from the Crier"): **the Crier says nothing on the screen.** The bout's bar is the clock and the two sides' health; the result card is won, lost or drawn, the marks, the rating and the tourney place. (His lines stay in `content/arena.json`, unused, for a voice or a later use.) **v1.93 · 2026-11-14.** v1.93 (§17; the owner: "Individual fights we should hide my companions just like the opponent"): **in an Individual bout the companions are off the sand**, as the rival's own company is: not drawn, no bars, no rings; only the two heroes fight on it (they took no part before either; now they aren't seen). **v1.92 · 2026-11-14.** v1.92 (§17; the owner, on the phone: "Remove the back to where you are button and the remaining button says continue. The speed toggle covers the quest box, and we dont need the step out button in the arena"): **the Bowl's result card has one button, Continue,** back to the board (the board keeps its own way back to where you were, and the gate); **no Step out on the sand** (a bout is fought to its end); **the speed buttons stand on the right** over the party cards, where Step out stands elsewhere, clear of the quest tracker. **v1.91 · 2026-11-13.** v1.91 (§17; the owner: "Add a 2 and 4x speed up button option to the arena"): **a bout at 1×, 2× or 4×.** Three buttons under a bout in the Bowl (bottom left, beside Step out's row) run the game that much faster while the bout lasts: the sim's ticks and the picture's clock alike, so the fight is the same blow for blow, only sooner (the sim is tick for tick the same; a replay doesn't know). The choice is kept on the device; outside a bout the game runs at its own pace. **v1.90 · 2026-11-13.** v1.90 (§17; the owner, of three looks for the Sand outdoors: "Lets go with B"; world doc v1.46, [bowl-arena-proposal.md](./bowl-arena-proposal.md) §12): **the Bowl is the Quarry Ring.** One space, the sand, open to the sky in a bright day whatever the hour, three ledges of banded rock behind it with the crowd on them, the near side low; the company comes and goes by the stair in its north face (the Dust Gate; walked onto, it gives the world back, as Leave does). **v1.89 · 2026-11-13.** v1.89 (§3.1; the owner: "we can remove the stairs up and stairs down labels - the stairways are clear enough on thier own with the arches and colors"): **no signs over the stairs.** The *▲ Way out*, *▲ Stairs up* and *▼ Stairs down* signs (v1.51) are gone; each way is its arch, gold-white up and violet down (v1.57), and a tap on the stairs themselves still walks the party there and takes them. **v1.88 · 2026-11-13.** v1.88 (§17; the owner: "Arena/tournament - let's clean up and improve the UI. At the top - first tab choices - are Team vs Individual. Sub tabs are 'challenge' - was the board and 'rankings' - was standings. Entering a fight automatically registers you for the Tourney … The board - Instead of the current naming (the tallow twelve) - it will just be the player name … Just show ranking and rating, and the company classes (no names) including level. Drop the dressing text … And just the button for fight. New faces - cost is gold to refresh - 100, 250 and 500 for refresh 1-3", then, on the mockup, [bowl-arena-proposal.md](./bowl-arena-proposal.md) §13: "mockup looks good - implement"): **the Bowl's two ladders and its board.** **Team** (the company) and **Individual** (your hero alone against a player's hero) are a ladder each: its own rating, rank, record, board of five and league of the hundred. The day's **ten bouts** are shared between them. Under each, **Challenge** (the board: each card a player's rank, name, rating and company as classes and levels, one Fight button, greyed "Fought" once tried) and **Rankings** (the top five and the players round you, overall or in today's tourney). The companies are shown by **their player's name**, made up for now (`content/arena.json` `player`), until other players take their places; their company names, manners, grades, homes and sayings are off the board. **New faces cost gold**: 100, then 250, then 500, three a day across both ladders; the day's first five each stay free. **The tourney is the day's, one a ladder:** your first bout on a ladder enters you; you're placed among the hundred by the day's wins, then the rating gained (theirs as their day finishes, yours as it stands); at the day's end the places are paid marks: 1st 16, to 3rd 10, to 8th 6, to 16th 3. The eight-company bracket, its Enter button and the locked company are gone. Save v47 (`bowl.team`, `bowl.solo`; a v46 record's rating is the Team ladder's, a tourney left open paid as it stood). **v1.87 · 2026-11-13.** v1.87 (§3, §5; the owner: "melee players/npc are too close when fighting - put a little bit of distance so they aren't on top of each other"): **a little room between blades.** Every melee reach, the party's and the foes', is **0.5 tiles longer** (0.7 at first: it left a party with no healer holding a level-6 room, against the contract, §7.1) (`battle.js` `MELEE_GAP`; a shot's is unchanged), so a fighter stands off from what it strikes, and two units on **opposite sides** keep a fifth more personal space than two on the same side (`SEP_FOE` 1.2, 1.25 at first; friends still shoulder together as before). The skills that strike round their caster, which reached just past the old knot, reach **3¾ tiles** (they were 3): Earthshatter, Whirling Blades, Turn Undead, Thunder Drum; Vault lands at the new reach. Measured (headless, the right party): the nearest foe to a melee member in a fight 2.83 → 3.54 tiles, the nearest ally unchanged at 2.83. The contract's rooms (`roomlv.mjs`): level 3 the same; level 6 held as before, the lowest 68 → 35 %, one down; level 9 15 → 14 waves; level 12 the lowest 35 → 45 %; a level-9 medium room 16 waves and defeat → 18 held; a room three up still defeats the right party, sooner (169 / 126 s after, 259 / 195 s before). Bosses (the contract's party, five seeds): Wickham Keep at 6 down in 57–63 s (52–61 before) on four, the fifth a defeat; the Sunken Chapel at 9 83 s (79); the Old Barrows at 3 60 s (58). The Beacon company (the perk gate) held 3 of 10 seeds before and after. As shipped (0.5 and 1.2; the first cut, 0.7 and 1.25, broke two of §7.1's lines: the party with no healer held a level-6 room, and a companion earned 75 % of a lone hero's XP a minute): the no-healer party at 6 down at 210 / 289 s (335 / 262 before), a companion 88 % of a lone hero's XP a minute (101 % before), the nearest foe 3.39 tiles off (2.83 before), the space between sides doing that work. **v1.86 · 2026-11-13.** v1.86 (§17; the owner: "When i enter the tournament arena i want to be able to choose from 5 opponents, refresh 3x per day. I can have up to 10 fights per day. The game simulates similar rules for ai opponents. Lets assume 100 teams for now. I want to watch the fights i choose play out live. This will eventually be to include other players when we open up multiplayer"): **the Bowl's board and its hundred.** The board shows **five teams** near your rating (drawn from the fifteen nearest, easiest first), each with Fight and Fight alone; **three times a day** you may draw five new faces (none shown already that day); **ten bouts a day**, every one paid (a win 2–6 marks by grade, a loss or draw 1), one try a team a day. The roster is **a hundred companies** (`content/arena.json`; the 76 new ones called in by their manner's line). They play **a league of their own on the same rules**: every team ten bouts a day against a team near its rating, the result drawn on the two teams' hidden strengths (grade, manner's edge, a talent of its own), a few drawn, Glicko moving both; it runs from twenty days before the first, from a fixed seed, so it is the same for every player, and the player's bouts don't move it (a shared league, as the server's will be). A **Standings** tab shows its top ten and the teams round your rating, with your place among the 101. Every bout you choose is **fought live** on the Sand as before; the league's are worked out, not watched, until other players' companies take their places. Save v46 (`bowl.picks`, `shown`, `refresh`). **v1.85 · 2026-11-13.** v1.85 (§17; the owner, on the Bowl's proposal: "Menu fine at min level 6, in brackets, lets test and simulate healing for the right balance, for marks only, company locked for the tournament, yes a hero only option. Tournament are daily reset for now"; [bowl-arena-proposal.md](./bowl-arena-proposal.md), world doc v1.44): **the Bowl, built.** From ☰ at level 6 a company goes to the Sand (an authored floor: the Dust Gate and the oval sand, open wall to wall) and back to exactly where it was. A bout is the party as fielded, or **the hero alone** against a rival company's first, against one of 24 written companies (`content/arena.json`) whose strength is rolled by grade at the hero's level (Green: common kit 2 levels old; Steady: common; Seasoned: common +1; Hardened: Fine +1; Champion: Fine +2; their skill points spent from none to all: each grade beats the one below 60–80 %), its rating by grade and its manner's measured edge; **one brain for both sides** (battle.js memberTurn: a rival is a member and fights as your companions do). Rules: full HP and MP in, the HP you came with out; nobody Fallen; crowd control ×0.5 on a member; **blows ×0.5 and healing ×0.75** between companies (measured below); the Crier's call (3 s, each member a random reaction up to 0.8 s so neither side always opens first); 2:00, then the Crier calls it on the share of HP standing (a draw within 2 %). **Brackets** by the hero's level (6–11, 12–14, 15–29, 30–44, 45–59, 60–75) group the board; for now the rivals are made at your level, and levels evened at the bracket's top wait for live companies. **Marks only**: a win 2–6 by grade, a loss or draw 1, the first five bouts a day; no XP, gold or loot. The **ladder**: three picks a day (easier, even, harder by rating, Glicko from 1200), one try a pairing a day. The **tourney**: one a day, you and the seven companies nearest your rating, three rounds, **your company locked** from entry to the end, purse 3 / 6 / 10 / 16 by the round reached; the bouts you don't fight are decided by rating on a draw (watching one waits). A **day** is the game's (an hour of play): the sim keeps no wall clock, so a calendar day waits for the server. Save v45 (`bowl`). Measured (`tools/balance/bowl.mjs`, level 6, steady against steady, 20 seeds × both ends): blows at full strength ended the balanced mirror in 25 s and two mages' in 8 s; at ×0.5 with healing ×0.75 the mirror goes 50 / 50 in 72 s (5 % to the clock), the hero alone 50 / 50 in 70 s; healing ×0.6 or ×0.5 sent wall against wall to the clock 90–100 % without changing the mirror. The manners are uneven (stalkers beat balanced 88 %, spellbinders lose to all but the wall), carried in each company's rating for now (`MANNER_EDGE`). **v1.84 · 2026-11-13.** v1.84 (§3.6; the owner: "Shrine of mending should buff hp regen rate for 2 min"): **the green shrine is a blessing like the other two.** The *Shrine of Mending* gives the whole party +100 % HP regeneration for 2 minutes (a fighter's regen is about 1.4 % of max HP a second in a fight, so about 2.8 % with it: some 170 % of max HP over the two minutes, where the old fill was one top-up), in a fight or out, and still raises the first of the Slain at half health. It no longer fills HP and MP at once. Saved (v44: the boons' `hpr`), shown as a chip on the top bar with the time left. v1.83 (§7, §17; the owner: "Like before we created new nPCs, take a strong pass at creating toad NPCs for the toad king dungeon", with two references; world doc v1.43, [creatures-proposal.md](./creatures-proposal.md) "The toads"): **the Toadking's toads**, built in code. The **mire toad** (`mudtoad`) takes the fen ghoul's place in the Mound's waves at a minion's strength (HP 40, ATK 7.6: more body and less dodge than a ghoul, slower to bite); the **gulper** (`gulper`) is the elite on the Mound's second and third floors (the Boat Hall's, `boathall`; the first floor's, `toadmen`, keeps the reed-cutter's reeve) at a warrior's strength, its barbed tongue the longest reach of any melee foe (4.6) and slow to throw again (1.8 s). The Toadking's escort is his gulper, Dumpling, and a fowler (it was a reed-cutter). Measured: the right party in a room on each of the Mound's three floors, three seeds, five minutes: 2 of 9 defeats before and 2 of 9 after, 12–15 waves held either way; the Toadking's hall at 12, three seeds: 49–53 s before, 49–51 s after, the party's lowest 66–78 % before and 74–78 % after, nobody downed. v1.82 (§3.1; the owner, on the party walking off the drawn floor to fight in Toadking's Mound: "update toadking mound to the latest rules"): **Toadking's Mound is built in halls**, as the rest of the Fens. Its caverns ran past the 256 tiles a side Luminati draws (12 of 15 floors over five seeds), so a room you could walk to stood outside the drawn level, black (docs/level-design-rules.md §5, the first survey's bug). Its three floors keep their six rooms, levels, Wren on the second, the Toadking on the third and the mire's dressing (reeds, boats hauled up, the mud). v1.81 (§7.1; the owner: "The ~10% attack and defence penalty per level you're under a foe - we are dropping this entirely"): **no penalty for a foe above the hero's level**; v1.69's 10 % a level of ATK and DEF is gone (battle.js), and a room three up still defeats the right party, in 7½ minutes rather than 5. v1.80 (§6.2, §5.1; the owner: "im getting notifications that companions not in my party (benched) are leveling up - they should not be"): **the bench earns no XP.** Only the party in the field gains from fights and quests; a benched companion levels only on the road, by an expedition (§6.3), which is sent for that. The bench still draws half wage. v1.79 (§6.1, the owner: "Ok lets incorporate this into the game",
after the painted-faces spike, docs/painted-faces-spike.md): every face is the **painted head** (a sculpted skull, the
whole face one painted picture on it: small dark eyes with a glint, thick brows, a ball nose, big ears, a wider jaw), the
hero's, the company's and the townsfolk's, in play, in the previews and in the baked portraits; two new parts of a
look, the **frame** (strong, or soft: the softer jaw and chin, lashes, coloured lips) and the **expression** (calm,
smiling, glad, stern, sad, smug, surprised, fierce), chosen at creation and at the temple like the rest. Save v43: an
older look gains the strong frame and a calm face. v1.78 (the owner: "Thin the Fens trees by 25% too"): the Greywater
Fens' trees on the land a quarter fewer by crown cover (10,083 → 7,548 tiles of its 240²; 71 → 48 trees), the fen's scatter
and the willows at the water's edge alike, each on a draw of its own stream (sim/outdoor.js FENS_KEEP); the ring past its edge
kept whole. v1.77 (§8, the owner: "In this balance pass increase embers
required"): an upgrade's cinders ×2.5 with the step's gain, +1…+5 at 2, 5, 10, 15, 25 (57 an item to +5; it was 1, 2, 4, 6,
10 = 23), and a reforge's 6 (it was 3). The right party at 6 earns ~60 cinders an hour (48 from elites, ~12 salvaging its
drops), so +5 on a piece is about an hour's. Salvage gives back half, as before. v1.76 (§8, the owner: "Propose a balance increase for upgrades
and reforges"; asked: "20% and traits too", "Never a weak roll"): a smith's upgrade step adds 20 % to an item's base stats
(it was 8 %) and 10 % to its traits (none before), so +5 doubles the base and adds half again to the traits; prices are as
they were. A reforged trait rolls 1.0–1.2× its usual size at the item's level (a drop's 0.8–1.2×), never a weak roll; its
price still doubles each time. Measured, the right party at 6 with every piece +5 (plain kit, no traits): one level up 11
waves at +0, 12 at the old step, 15 now; two up 3, 4, 6; three up 2 at the old step, 5 now, the room still winning.
v1.75 (§8, the owner: "Drop the wood and stone reqs for
upgrades"): a smith's upgrade costs gold × item level and cinders only (it took 8, 12, 16 wood and stone for +3, +4, +5).
Wood and stone are still gathered, for nothing at the forge now. v1.74 (§12, the owner: "Offline progress on a lvl 3 room..
characters went from level 4 to 6 in 2 hours. I would like them to only increase 1 level"; asked, the owner chose half XP
offline over a slower curve for all play): while the time away is played through, a foe slain pays half its XP
(sim/battle.js AWAY_XP 0.5); the level curve and live play are as they were. Measured, the right party at 4 in a level-3
room for two hours: live, level 5 and 94 % on to 6; away, level 5 and 15 % on. v1.73 (bosses, the owner: "after the boss is defeated.. regular
npcs can still spawn. Show the timer for when the boss will reappear"; 30 minutes, story bosses too): a boss put down is away
for 30 minutes of game time (sim/battle.js BOSS_BACK, state.bossBack, save v42) and his hall stands empty meanwhile: no
waves (it had fought ordinary waves after a story boss fell, and a boss was back the moment you stepped in again). Then he
holds it again. A story boss (Garrow, the Robed Stranger, Brother Teague) comes back too; only his first fall is the
story's and pays his heirloom, and a found companion waiting in his hall still keeps it quiet till he's joined you. One
exception: a quest under way that asks you to hold that hall (Wren's Settled) gets its ordinary waves there. In the hall a
pill says who and when ("THE QUARTERMASTER · BACK IN 23:39"); his fall's banner says the hall stands empty for 30 min;
the map's dungeon card names a boss away with his minutes. (v1.117: the hall no longer stands empty; it fights on with the floor's own foes, the timer under its pill.) v1.72 (§10, the owner: "The mini map replaces the world menu
button ... Let me click in the minimap to also walk to a location ... the region button on the left and the old provinces on
the right. Rename old provinces to World"): the minimap in the top bar is the map's button (the globe gone; the town square's
home screen, with no minimap, opens it from the tavern's coach row as before); the map's tabs are the land you're in, then
World (headed The Old Provinces); on the land's tab a tap on open ground marks the nearest spot you can stand on, its card
says how far, and Walk here is a plain goto there (sim travel.js walkSpot, read-only; on the land you stand on only: "Climb
out first" underground, "Take the road out first" in town). ui/worldmap.js. v1.71 (the owner: "Reduce the trees in Hollow Vale by 25%"): the Hollow
Vale's trees on the land a quarter fewer by crown cover (19,429 → 14,576 tiles; 100 → 67 trees, 42 → 33 groves), the forest ring
past its edge kept whole as its wall, every spawn point's fire and posts kept clear of crowns (sim/outdoor.js TREE_KEEP;
docs/level-design-rules.md densities). v1.70 (§3.3b, the owner: "A gate prevents a player from
moving to the next room until they have survived 20 waves… Once open, always open for that game slot"): every floor's
last hall behind a gate, dropped by 20 waves held in the room before it, for good in the slot (save v41). v1.69 (the owner, 2026-11-11): §3.3 an ordinary room's tide
tops out at wave 20, not 18 ("Room waves should be 20 to reach foes at +100% not 18"); §10.3 every spawn point's reach a
fifth less ("Reduce the overland aggro radius … by 20%"); §7 a party fights a foe above the hero's level at 10 % less
attack and defence a level ("A 10% attack and defense penalty … for each level under"). v1.68 (§10.3; the owner: "each region or overworld map should also have 3 or 4 NPC spawn locations… with appropriate site dressing and appropriate NPC difficulty just like the 3 or so dungeons per map… also ensure similar wider aggro/chase radius (show as a dotted line when encountered)"): **every land's spawn points.** Three or four a land, at least one at each of its dungeons' bands, each dressed as what it is: the first band's by the roads, the higher bands' well off every road (more than their reach), so a walk to a lower band's dungeon never meets one, a fight you choose as a dungeon is. The Vale: the ditch burrow (1), the Spit (2), Garrow's picket (5, the Redhand) and the old picket (8, the Ashbound). The Fens: the spinner beds (11, giant spiders), the old stones (14, stone golems) and the drowned graves (17, graveyard wraiths). Each sees you from 26 tiles (the Spit 36, the burrow 18) and chases you 4 past it; coming up on one, its reach shows on the ground as a ring of amber dots, and in its fight the edge you can run past, in red. None reaches a way in or out or where anyone arrives. Measured (`tools/balance/camps.mjs`, 6 fights each at the spawn point's level): the right party wins every one, 85–92 % of its health left; a lone fighter wins the burrow, the Spit and Garrow's picket (6 of 6 each), mostly the old picket (5), and struggles past it (the spinner beds 4, the old stones 4, the drowned graves 0), as a same-level room wants company from level 4 (§7.1). The Reach and the Heights get theirs with their acts. v1.67 (§10.3; the owner: "move the goblin camp too the far east side of the map just off the road", "triple the agro radius of the goblin camp", "the rat nest should have already pre-spawned rats out, like the goblin camp - so its obvious where it is"): the Spit moves to the Vale's far east, 6 tiles off the east road (194 tiles from Thornwick's gate), and sees you from **36 tiles** (12 before); the ditch burrow's rats wait out at the hole, as the Spit's goblins wait at their fire, so it shows where it is. v1.66 (§10.3; the owner: "Move the goblin camp out further - increase the chase radius, I have to get right on top, and respawn should be half as fast as in the dungeons. Same radius and respawn rate change for the rat nest"): **spawn points that keep coming.** The Spit moves out past the crossroads, south of the east road (112 tiles from Thornwick's gate; it was 75, on the river above the bridge). A camp sees you from 12 tiles (was 7) and the ditch burrow from 10 (was 5), their arenas wider with them. A band comes back **8 s** after it falls, twice a dungeon room's 4 s lull: stay in the arena and the next band comes on as a room's next wave does; walk off and it's there again when you're back. v1.65 (§6.1; the owner: "Lets enhance the character model engine… customize the face and body type more - player choice and allows for NPC variability… during character creation AND later if I want in the temple for a gold fee"): **a character's look.** Face shape, skin, eyes, brows, nose, mouth, ears, hair and its colour, beard, marks, build and height, chosen at creation and changed at a temple for 40 gold; a sellsword comes with a face and build of their own. What's equipped is worn on the figure (weapon, off-hand, helm), its rarity in its light. Cosmetic only. Save v39. v1.64 (§6.1; the owner: "lets polish the new player / new game start up"): **creation and first steps.** The class shown as the model you'll play; your hero **rolls** what they were born with, six attribute points and a trait drawn from the sellswords' own perks, re-rolled as often as you like (a roll on the class's build is the class table exactly, so the balance contract holds); five name suggestions at a time, and names the sim won't take (profanity, slurs, staff); after Ready, the controls shown one card at a time in the square, and a card the first time each service opens. The quest and story notices (a quest taken, done or paid, a fragment, a set, a site opened) wait for their ✕ (the owner: "the pop up disappears to fast… let me 'X' close them"); the passing ones (a count, not enough MP) still go by themselves. Save v38. v1.63 (§10.3; the owner: "lets place a small goblin camp in Hallow vale - 3 goblins caught a cow and are roasting it over the fire - a small side quest. goblins re-spawn, are level 2, occasional elite. There is also a rat nest - just a small burrow that 1-2 rats appear out of near town… This is a MVP of some overlap NPC spawn points that each map should have"): **spawn points on the overland.** Fights out on a land's map, not only in its dungeons: a **camp** (a band you can see at its fire before it sees you) and a **nest** (a burrow they come out of). Each holds one fight; cleared, it comes back after a while; walked away from, it stays as it was. The Vale's first two: **the Spit** (three level-2 goblins roasting Col's cow, now and then one an elite) and **the ditch burrow** by Thornwick's south wall (one or two level-1 grave rats), each a small errand. The rules are §10.3; every land is to have some. v1.62 (§3, §10; the owner: "write the rules doc and the visibility test… foliage placement… should be different based on the type of biome… dont repeat with 6+ torches unless the room is large"; [level-design-rules.md](./level-design-rules.md), now the plan of record for placement): **the level design rules.** Towns, the overworld and dungeons in one place, where the docs and the code disagreed the code's. Two new rules: what the player needs (the hero, the people, the ways in) is at least half in view from the camera, wherever they meet it; and a room holds as many of a piece as its size allows, every light together capped too (a small room two or three, a hall half a dozen: `src/sim/dresscaps.js`). Each land's foliage has its biome's profile (species, how it grows, densities, the ground each stands on). v1.61 (§10.2, the owner: "let me zoom in and out by the current default camera zoom by at least 33%"): **the camera's zoom**, from 67 % to 150 % of the default, by a two-finger pinch on the world, the mouse wheel, or Graphics (Further, Default, Closer, in tenths), kept per device. Presentation only. v1.60 (§3; the owner: "Add a test dungeon to thornvale, one room with each of the new creatures.. level 4"; [creatures-proposal.md](./creatures-proposal.md) "The Proving Pens"): **the Proving Pens**, a trial site in the Hollow Vale to fight the bestiary in, entered by the Scrag Warren's old adit under the north range. Flat at level 4, like a secret dungeon or the Mere Tower, so it is no band and the Keep keeps 4–6 as its own; authored, two floors of five. A room of each of the new four alone (the fire beetles, the goblins, the wraiths, the golems), the vermin together, all four new together, and the two bosses in the floors' halls: the Rat King on the first (his swarm of rats) and the Spider Queen on the second (her brood). It pays as any room of its level does. Lore and a place of its own come later; until then it is a trial, not canon. v1.59 (§7, §17; the owner: "Create new creatures, red fire beetle, goblin, and a graveyard wraith (1.5x size of humanoid), stone golem (2x size of a humanoid)… Also a rat king and spider queen as boss archetypes. We can worry about where they go location wise and lore later"; [creatures-proposal.md](./creatures-proposal.md) "The bestiary"): **the bestiary.** Four foes and two bosses, built in code, given no place yet (no family, no hall: placed later, with their lore). Each mirrors a role, so the contract holds wherever one goes: the **red fire beetle** a rogue's (fire spat at a short range, 8 tiles; its shell DEF 5), the **goblin** a minion's (quick, dodge 12: the Scrag Warren's goblins keep their own look until it's chosen), the **graveyard wraith** a warrior's (a man and a half tall, long-armed, dodge 10; undead where it's placed) and the **stone golem** a warrior's (twice a man, DEF 9, slow; its heavy blow shakes the room). **The Rat King** takes Old Skarn's swarm (rats pour out while he stands) and **the Spider Queen** Captain Garrow's call (her brood at 2/3 and 1/3, and she takes half damage while they stand), each at the HP, ATK and DEF of the boss it mirrors. Measured in those bosses' own halls (3 seeds): the Rat King falls in 69–83 s, the party's lowest 69–78 % (Skarn: 68–74 s, 59–75 %); the Spider Queen in 56–61 s, 69–76 % (Garrow: 53–58 s, 67–68 %); nobody downed. v1.58 (§7, §16; the owner: "Go with your recommendations, spiders in Wickham Keep's cellars.. rats should be 20% bigger"; [creatures-proposal.md](./creatures-proposal.md), world doc v1.36): **the vermin.** Three new foes, each mirroring a role's strength so the contract holds whoever fills a wave: the **grave rat** a minion's (quicker and lighter: dodge 12, speed 4.0, a short reach), the **giant spider** a warrior's (chitin, DEF 6, slower; the cellars' elite), the **spinner** a rogue's (a web spat at range, damage only), and **Old Gutter**, the biggest grave rat, a warrior's (the Cutting's elite, every fifth wave as any elite). Wickham Keep's Old Cellars fill with spiders, spinners and rats (the `cellar` family); the Old Barrows' Cutting with the Redhand's diggers and grave rats, Old Gutter leading (the `cutting` family; the risen minion's place taken by the rat). Not undead. The board's bounty counts Old Gutter as the Barrows' elite he is. v1.57 (§3.1; the owner: "the up and down stairs are too narrow - make them wider and add an arch that slightly glows so its more obvious", then "Option A with the current brightness"; [dungeon-stairs-proposal.md](./dungeon-stairs-proposal.md)): **the stairs under arches.** The way up is drawn three tiles wide (it was one or two: over the stair the sim already keeps clear), and each way stands under a stone arch in its floor's stone, its inner edge softly lit, gold-white up and violet down. Presentation only: the sim's stairs, the well's 6 × 6 and every rule are as they were. v1.56 (§5, §5.1, §17; the owner: "One new skill every 3 levels opens up. No choice after 15. Also every 3rd skill is a passive… Players can also invest to increase passive skill strength just like active. Players can set up to 4 active skills for play."): **the ladder.** A class learns a skill at 1, 3, 6, 9, 12 … 27, every third a passive (9, 18, 27), nothing to choose between; the tiers' pairs (v1.55) all join the ladder. Passives take ranks 1–5 with the same skill points; three a class. A member sets up to **four abilities in play**; the rest wait. Flare at 3 is 1.5× for 18 MP (was 2.0×, 16), so a level-6 party with no healer is still worn down (§7.1). Measured (3 seeds, 300 s, the right party at a same-level room): 3: 23.3 waves (23.3 before), 6: 16.7 (16.7), 9: 13.0 (14.0), 12: 13.0 (14.0), 15: 13.3 (13.0), 18: 12.0 (12.3). Save v36. v1.55 (§5.1, §5.2, §17; the owner confirmed every skill of [skill-trees-proposal.md](./skill-trees-proposal.md) on the review page, "Updated, proceed"): **the tiers.** At 15 and at 18 each class has two abilities and a member carries one of each, the first until it chooses; the first choice is free anywhere, a change after it free at a temple, the dropped one's ranks back as points. Twenty abilities (§5.1's table) and **crowd control** (§5.2): stun, freeze, knockdown (a hold: no step, no blow, the blow being wound up cut), root, pull and knockback; a boss half the time and never moved; 2 s after a hold before another. Measured: the right party holds a same-level room at 15 for 8 % more waves with the first of each pair, 3 % with the second; at 18 4 % and 3 %; the four bosses of 15–18 fall as before, held at most 19 % of a fight. v1.54 (§17; the owner: "fix the Quartermaster to raise a fallen rank"): the Quartermaster's *Issue* stands the last of his ranks to fall up whole where it fell, every 10 s; with none down, the most hurt living one is made whole, as before. It never fired before: his escort was down by 9 s, his first issue due at 10. One he stood up pays nothing when it falls again. At his level he falls in 60–67 s (was 50–54), the party's lowest 73–83 %; a party a level under is downed now and then (it wasn't). v1.53 (§5; the owner: "fix frost nova range"): Frost Nova is thrown onto the thickest knot of foes within the mage's reach, two or more within its 3.5 tiles (was 2.8 round her: she keeps her distance, and the foes stand 2.8 apart, so it never went off). v1.52 (§3.1; the owner: "Go ahead with the dungeon dressing… Dungeons should have a theme and fit the specific dungeon type and quest", [vale-dungeon-dressing.md](./vale-dungeon-dressing.md)): the Vale's authored rooms dressed as their places, doorways lit by their kit, the way in a lit sanctuary, the Breach's columns authored. v1.51 (§3.1, §3.3; the owner: "Same layout every visit, Skarn at
5, halls 10"; [vale-dungeons-plan.md](./vale-dungeons-plan.md)): **the Hollow Vale's dungeons are authored**: two floors
each (the Ninth Milestone one), five spaces a floor at most (the entrance counted; a large corridor, the *gallery*, 60–80
long, counts as one), halls 10 wide, the same rooms in the same places every visit (the seed moves the furniture, the foes'
draws and the chests' places), each laid out and dressed for what it was: a crypt of galleries, a castle then a cave, a
temple laid on its altar then a round crypt. A band of three levels runs over the two floors: a floor's first rooms at its
base + floor − 1, its offshoot and its hall a level up. Old Skarn at 5. v1.50 (§10; the owner: "design Reach and Heights now", [reach-heights-overlands.md](./reach-heights-overlands.md)): the Cinder Reach and the Pale Heights each have their own overland, laid out on the sketches: Ashgate where three imperial roads meet, the Pale Heights' Stair to the crater's Lip, beacon-towers on the imperial roads, each land's own ground (cracked earth and tailings; snow, scree, river ice and the crater's glass). Previews only: no doors, the roads out shut with their words, until their acts are built. v1.49 (§5.1, §9; the owner's decision, [quest-progression-critique.md](./quest-progression-critique.md)): quests pay at the level their dungeon asks (chapters had kept the old map's levels and paid 40–56 % of their share); Act I has a fourth chapter, *The Standard* (Ilse, 9), and Act II waits for it; Tobin Hask's *The Last Chit* (the Quartermaster, 3); *The Sickpools* ends with the Vatwarden, *The Rolls* (17) silences the Choir and saves the rolls on the Abbey's second floor; the Barrows' errands are fought among the dead on its second floor; the level-12 trials are fought at 11–13; Brannoc's *Standing Down* is in the Binding Crypt. v1.48 (§3, §17; the owner's decision, [dungeons-per-map-proposal.md](./dungeons-per-map-proposal.md)): **one dungeon a level.** Every level a player grinds at belongs to exactly one dungeon, a band of three: three floors of a level each, the two rooms before a floor's hall a level up within the band (the hall keeps its floor's level), the boss in floor 3's last hall at the band's top. Emberfall runs 1–18 in six: the Old Barrows (1–3), Wickham Keep (4–6), the Sunken Chapel (7–9), Toadking's Mound (10–12), the Canal Locks (13–15, the Sickpools its third floor) and the Drowned Abbey (16–18). The Tithe Mill and the Scrag Warren leave the Vale; the Old Barrows no longer go on down. Two new bosses: the Quartermaster (*Issue*) and the Vatwarden (*Sluice*); the Standard moves to the Sunken Chapel's last hall, Old Skarn to Wickham Keep's bailey. Each land keeps one **secret dungeon**, which seals for two hours of play after it's cleared and can then be walked again. The Reach opens at 19. v1.47 (§5): everyone who shoots reaches twice as far, the party's mages, shamans, bows and crossbows and the foes' archers, crossbowmen and casters (a mage 7 → 14 tiles, a hunting bow 5 → 10), and a shot flies twice as fast, so it takes as long to land; a rogue picks off the weakest foe within 8 tiles (or its bow's reach), not anywhere in the room. v1.46 (§3.1): rooms come in three sizes (small, medium, large; large as every room was), a floor's descent room always large, a small room holding four foes at once at most; and a second dungeon layout, **halls** (one building of rectangular rooms and short straight halls), for the sites that were built, the caverns kept for what was dug. v1.45 (§10): an inn stands two storeys; homes and shops one, and the square's plaques hang at set heights, so the menu is the same in every town. The towns' back quarters mix the house with a cottage, a longhouse and a workshop, each dressed for its region, and the common things a town has lying about (a stall, the town's colours, lamps, a table, carts, a lane well, the Vale's windmill) stand where they would be, off the roads and out of the way to any door (art critic pass 14). v1.44 (§10, §3): every waystation has a small tavern, a shop with its own shelves, an inn and a shrine, and no forge (world doc v1.31); Saltmere's shop is Pim's chandlery. A boss felled again leaves a Fine or better one fall in twenty, not three in twenty (the farm's Fines were 1.4–2.0 an hour against about 1). v1.43 (§10): the World map (a globe under the Journal: the Old Provinces, and the land you're in with Walk there) and **the Guild's coach** between the towns you've walked to, from a town's square, 10 gold a day of road, at once. v1.42 (§3, §7, §7.1): the wave stops growing at 5 foes, so the right party holds a same-level room at 12 and 15 as it does at 9 (gated now); the XP table from 10 follows the measured rate, so a level takes as long as before. v1.41 (§5.1): the level-12 trials, taught for the Fens; the Fens Chronicle (ten fragments, the Reedholm Undercroft's vault: world doc §7). v1.40 (§9): Act II's quests: two more objective kinds (a word with someone; full cages broken), a chest objective can want a floor, and the compass leads across lands. v1.39 (§9): quests, the board and the Chronicle pay XP as a share of a level, so they keep their weight on the slower curve. v1.38 (§7, §6.3): much slower levels: each level takes 15 % longer than the last, from 20 minutes for level 2 (level 30 in ~126 h of fighting, was ~8 h); expeditions pay a share of active play's XP a minute. v1.37 (§10, §6.2): Saltmere has an inn, the Stilt House (rest, the bench, expeditions); no two in a company share a name. v1.36 (§17): the ground hazard, and the Fens' bosses: the Toadking's mud, Brother Teague's cage, the Drowned Choir's Vespers, the Abbess Below's bells. v1.35 (§17, §10.1): only an elite harvester drops a cage, and the party breaks a cage near it on its own after 3 s with no foe standing; the top bar is two lines, the shrines' boons and Weakened on a third while lit. v1.34 (§17): the Mere Tower's wardens leave their heirlooms, once a bracket, for a class in the party. v1.33 (§6.3): expeditions: send a benched companion on the Guild's road work for 15 min, an hour or four; back with XP, gold and maybe a find. v1.32 (§12): offline progress is in: the time away (up to 4 h) is played through on the same sim behind a progress screen, then summed up. v1.31 (§17): the Mere Tower is in, ahead of Solmere: Wenna's punt from Saltmere from level 12, waves compounding 6 % from a level-9 room, a warden every tenth, no XP, a satchel banked at each landing. v1.30 (§3.6, §8): shrines of three kinds (green mends, red +25 % ATK and blue +25 % DEF for 2 minutes); every company carries one Homeward Scroll. v1.29 (§3.7): no impassable pools in rooms; one or two pillars, monoliths or gibbets out on the floor instead. v1.28 (§17): lamps, cages and the count are in. v1.27 (§9): each town's board posts its own land's jobs; Saltmere's the Fens'. v1.26 (§10): no stream or bridge before Thornwick's gate, on the Vale or in the town. v1.25 (§3): the Fens' own fill the Fens' sites, each mirroring an Ashbound role. v1.24 (§10): a waystation's bar shows its two services, and the sim refuses the ones it lacks by name. v1.23 (§17) brings in **the Old Provinces**, decided by the owner: six regions to a cap of 75, one town each, numbers that compound before any band past 30, skill tiers and a loadout, lamps and the count, the Bowl, the Mere Tower and the Great Beacon (canon in world doc v1.20). v1.22 (§10.1): the weather's icon beside the sky dial, the icon alone, with the word in the dial's tap; clear spells are sunny or partly sunny. v1.21 (§10.1): the wind shows as long, thin gust lines that come and go; the birds, the owl and the dungeon drips are single calls at least 10 s apart; and every kind of sound, the music too, has its own volume slider. v1.20 adds **weather** (§10.1): rain, fog, snow and wind in spells of 20 minutes or more, on the Vale and in the towns, set by the seed and the clock. It's quiet on the screen (mostly the light) and has its own sound. v1.19 opens the **Scrag Warren** (§3, levels 2–5, two floors) under the north range: the hill goblins (skirmisher, bruiser, archer, hexer), and Old Skarn, whose drum brings two more goblins out of the tunnels every 10 s while he stands. Hedda's side quest *Hens Under the Hill* sends you to him. v1.19 also adds a fifth class, the **Shaman** (§5; the hedge-callers, world doc §4): a ranged support with a stacking Spirit Drain that mends the party as it ticks, a party heal over time with an ATK lift (Ancestors' Breath, Col's trial *Old Roads*), and Hex on a knot of foes. It's playable at creation and sits last at every tavern's table. v1.18 sets down the owner's **key pillars** (§1): level-gated skills learned from quests, optional companions worth 5–25 % each, waves that pay for their danger, online and offline grinding on the same rules (with premium windows), the main story apart from side quests, play styles from party make-up, and single-player now with shared spaces later. §12's offline rules follow them. v1.17 adds the one thing the shop sells besides gear: the **Homeward Scroll** (§8), 300 gold or rare loot, read once to stand on the nearest town's square; still no draughts. v1.16 cuts dropped gold (a kill's, a chest's) to 70 % (§8), quest and board rewards unchanged; and those who shoot hold a stand-off (§5, *Bows and crossbows*). v1.15 lays out the towns (§10;
docs/town-layout-proposal.md). Each town is walled: a timber palisade in Thornwick, stone in the later
regions. Its one gate stands on the road where it crosses a stream, and a high street leads up to the
square. Every service's entrance faces the well, so their places in the square change once. On the
approach road the camera leads toward the gate.

v1.14 asks before a shrine is used (§3.6):
touching one opens a card that says what its blessing would do, with Use or Close.

v1.13 opens the forge and the shop (§8, §11):
smith upgrades +1…+5, reforging a trait and salvage at Hale & Daughter's; Wendel's sells the day's
plain gear at your level, buys what you won't use and lets you buy it back. **No draughts**: what keeps
a party standing is who's in it. Elites now drop 1 cinder and bosses 5, so the forge has a second
source besides salvage.

v1.12 settles the words (dialogue critic
pass 1, world doc v1.13): a companion dead until raised is **Slain** (it was Fallen; the code keeps
`fallen`), a lost room's party is **beaten**, the ✦ salvage currency is **cinders** (it was
Embers), and the HUD's Weakened tag shows the minutes left.

v1.11 makes a new companion a time
investment as well as a gold one (§6): a tavern hire, or Brannoc, joins at **half your level, rounded
up**, and learns the rest at your side. Changing companions now costs levels, so you think about it.

v1.10 makes an in-game day an hour of play
(it was 24 minutes) and shows it (§10.1): dawn, day, dusk and night light the town and the overland
differently, and a small sky dial under the cinders tells you which it is. The wage is still paid once
a dawn, the same amount; so are the board, the tavern's roster and the temple's free raise.

v1.9 makes companions a choice and a gold
sink (§6.2): Lantern Guild ranks, a signing fee and a dawn wage, rolled perks for theorycrafting,
loyalty, and the tavern's Ask around and Retrain. It also makes the old tavern traits real.

v1.8 gives the rogue bows and lets its
bows and crossbows shoot (§5, *Bows and crossbows*; §8): a rogue holding one fights from range
instead of closing in.

v1.7 triples the XP a level takes (§7): 300 × L^1.6, so each level is three times the play.

v1.6 caps the tide (§3.3): waves climb to a
top, then fall back and climb again, so a party strong enough for the top can farm a room as long
as it likes.

v1.5 rebalances fights (§7.1): the room sets
the wave, not the party; waves rise with a tide; lulls are a breath, not a full recovery; gear
carries a real share of your power; companions share XP. A lone hero beats level-1 foes but can't
farm them, and same-level rooms from level 4 want the right party in gear at your level.

v1.4 puts the Lantern Guild's board up
(§9): five templates, a new board each in-game day, three jobs held at once.

v1.3 gives every dungeon floor a stair up, one floor at a time, and a site remembers its floors
for the visit (§3.1).

v1.2 adds:
- attributes and stat points (§4.1);
- skills and stances (§5.1);
- character creation and origins (§6.1);
- death and resurrection (§3.6);
- special loot sources (§8);
- hero quests, discovery and the Journal (§9);
- the multiplayer phases (§12).

The build order moved to [development-plan.md](./development-plan.md) and the tech stack to
[architecture.md](./architecture.md). All narrative text is pre-written: there is no
runtime text generation. v1.1 added room-based battles with respawning waves (§3). This supersedes the *game design*
sections of [emberhold-design.md](./emberhold-design.md) (the Necesse-style survival/colony
sandbox is retired). It does **not** supersede the technical architecture (headless
deterministic sim, seed-plus-diff saves, iso renderer), which this design is built on. The
world, story and factions are in [emberfall-world.md](./emberfall-world.md). The art
prototype of record is the current build: Emberlit renderer, cobble tiles with material
variants, and 56 px KayKit actors (see [character-direction.md](./character-direction.md) and
[tile-styles.md](./tile-styles.md)).

> **Working title change:** *Emberhold* → **Emberfall**. The build still says EMBERHOLD; the
> rename is a separate small change.

---

## 1. Vision

**One-liner:** a classic D&D-paperback adventure in a forgotten backwater. You lead a party of
three through towns, overland roads, keeps and dungeons. Battles fight themselves; you choose
the quests, the party, the gear and the tactics.

**Pillars**
1. **Explore.** A fogged overland of small towns and dangerous sites; every dungeon floor
   reveals itself room by room.
2. **Battle, automatically.** Walk into a room with enemies and the party fights on its own.
   Enemies keep respawning until you leave or fall. You steer (position, focus, stance, when
   to leave) but never micro. Readable on a phone at arm's length.
3. **Grow by grinding.** Enemies scale region by region. Progress comes from repeat quests,
   deeper floors and slowly earned gear. The grind is the game, so it must feel good.
4. **Loot is rare and matters.** Few drops, all class-specific, each a visible upgrade on the
   figure itself.
5. **The world holds together.** Every quest, place and enemy comes from one narrative. History
   is discovered in fragments, never lectured.
6. **Plays anywhere.** One thumb, portrait, fully offline. The party keeps adventuring while
   you're away. Multiplayer comes later, on the same deterministic sim.

**Key pillars (the owner, v1.18).** What every feature is checked against:
1. **Skills are earned.** Each skill unlocks at a level and is learned from a quest (the class trials,
   §5.1), never bought. Level gates when; the quest is how.
2. **Companions help; they aren't required.** A lone hero can play the whole game. Each companion
   adds roughly **5 % to 25 %** to the party's combat strength: a green Hand at the bottom, a
   **Beacon** at full loyalty at the top (§6.2). The contract tests hold this band.
3. **Waves that pay for their danger.** A dungeon room's foes come in waves, each a little harder
   than the last (the tide, §3.3), and each pays a little more. Staying is a wager; walking out is
   always allowed.
4. **Grind online and offline, on the same rules.** Offline is the same sim: the same XP, loot and
   wages, and the same risk. A party can be beaten offline, so don't leave it in a room it can't
   hold (§12).
5. **The main story stands apart from side quests.** Chapter quests are the main story: they read
   as such everywhere (★, gold, listed first). Errands, bounties, trials, companions' chains and
   board jobs are side quests (§9).
6. **Many ways to play, from the party.** Who you bring is the strategy: a healer or none, bows or
   blades, two front-liners or one (§5, §7.1).
7. **Single player now; shared places later.** Every region plays alone. Later, a large city where
   players gather: an Arena, social maps and raid dungeons, a party-up system, and global, guild and
   local chat (§12).
8. **Premium is time and room, never power.**
   - Longer **offline windows**: 4 hours free, then 8, 24 or 36 hours.
   - Up to **two extra main-character slots** (§6.1).
   - Nothing that changes a fight.

**Audience and session:** mobile players who like D&D flavour, autobattlers and idle
progression. Sessions of 3–15 minutes: one quest, a town visit, or a single dungeon floor.

---

## 2. Core loops

| Loop | Length | Beats |
|---|---|---|
| **Room** | 30 s – many min | Enter a room with NPCs → autobattle → wave cleared → a breath → the next wave, a little tougher (the tide) → walk out to recover, or the room wins (§3, §7.1). |
| **Quest** | 3–15 min | Town board → pick a mini-quest → travel overland → site (1–5 floors) → objective → return and turn in. |
| **Growth** | days–weeks | Level up, upgrade gear at the smith, hire or find better companions, raise regional renown → unlock the next act and region → harder enemies → grind again. |
| **Offline** | hours | Leave the party farming a room you've held; results are computed on return (§12). |

---

## 3. Rooms and autobattle

### 3.1 Moving through a map
Every site map (the current dungeon levels) is a set of **defined rooms** linked by
**corridors**. You move in two ways:
- **Virtual stick:** touch anywhere and drag (the floating joystick in the build today).
- **Tap to move:** tap a spot, a doorway or a room on the minimap, and the party walks there by
  the shortest path. Tapping a chest, shrine or the stairs (anywhere on it as drawn, lid and orb included: the
  tap is matched against its sprite, not the floor tile under the finger) walks there and uses it.

The party follows the leader in formation. **Corridors are always safe**: nothing spawns or
fights there. The **entrance room** is a safe sanctuary. On **every floor**, a stone stair
against its back wall leads back up, one floor at a time: on a site's first floor it leads out
to the surface; deeper, it climbs to the floor above, arriving in the corridor just outside that
floor's descent room (never inside it). The **descent room** holds the floor's boss and the
stairs down, which go one floor deeper, arriving at the foot of that floor's stair up. The stairs
down are a stone stairwell 6 tiles by 6 cut into the descent room's floor, a brazier either side
of its top step, the flight going down to an arch lit violet (2026-09-30; before, a small marker
on one tile: `docs/stairs-down-before-after.png`). (v1.57) Each way stands under a stone arch in its floor's stone, its
inner edge softly lit (gold-white up, violet down): the way up's at the head of its flight, against the wall, a dark
doorway behind it, the flight drawn three tiles wide; the well's over its far edge, the landing below it. Nothing walks over it; any tile of it takes
you down from its rim. (v1.51, the owner: "The stairs arent obvious enough") The well's violet light rises out of it. (A sign
hung over each stair from v1.51, *▲ Way out*, *▲ Stairs up*, *▼ Stairs down*; v1.89 took them off: the arches and their
light say it.) No stair
skips a floor. A site remembers every floor you've been on for the visit (chests opened, growths
cut, the map uncovered), so going up and down can't refill them; leaving the site ends the visit.

**The walls' tops** (v1.98, the owner: *"some height variations in walls, some minor dressing on top of walls"*, then *"no
ribs"*; [walls-ruin-spike.md](./walls-ruin-spike.md)): the ring of wall round a floor isn't one level box. The back walls (the
faces the camera sees) rise and fall in runs of two or three tiles, from a step under 2 m to three over; about one tile in
thirteen is a pier a block taller with candles and a small flame (no light of its own: the rooms' lamps keep the lights);
rubble and the odd fallen block lie on the tops; the near walls, between the camera and the floor, are broken down to
0.5–1.5 m, and a wall between two rooms only steps down, so nothing stands taller in front of a fight. The same every visit
(a hash of the tile); drawn only (`render3d/convert.js` ruinWalls), the sim's walls unchanged.

**Room size** (v1.46, the owner: "both halls and the cavern style rooms should generally come in 3 sizes, small,
medium and large with large being what you currently have designed"). Rooms are arenas in three sizes, tiles across
each way: **small** 18–26 (about one screen), **medium** 28–38, **large** 40–62 (about 1.6–2.5 screens wide at the
current zoom: every room before v1.46). A floor's descent room, its boss's hall, is always large; the others come from
a shuffled bag of the three, so a floor of four or more has some of each. A small room holds **four foes at once at
most** (the wave's five from level 8 is four there: no room to spread out and kite in); medium and large take the full
wave (§3.3). The ways between rooms are 6 tiles wide, so the party walks abreast. A level has 6–8 rooms (a site's own:
`sites.js`). (v1.51) The Hollow Vale's floors are authored instead (`src/sim/plans.js`,
[vale-dungeons-plan.md](./vale-dungeons-plan.md)): five spaces at most, the entrance counted, and a **gallery**, a large
corridor 60–80 tiles long and 18–28 across, counts as one; the halls between are 10 wide and 8–14 long, still safe ground.
Each floor runs entrance → its rooms → its hall, with one **offshoot**: a dead end off the way, a level up, worth the
detour (a chest, a shrine, a fragment of the Chronicle). A room names its own foes where the floor mixes them (the Barrows'
Cutting is the Redhand's, the Breach the dead's). Dug rooms are caves inside their box; the Binding Crypt is round.

**Two layouts** (v1.46; [dungeon-halls-proposal.md](./dungeon-halls-proposal.md)). A site picks one:
- (v1.51) **Authored**, for the Hollow Vale's (the Old Barrows, Wickham Keep, the Sunken Chapel, the Ninth Milestone): each
  floor laid out by hand for what the place was (a crypt, a keep, a temple), the same every visit; the two below remain
  for the other lands. (v1.52, [vale-dungeon-dressing.md](./vale-dungeon-dressing.md)) Each room is dressed as its place:
  the tall pieces on the back walls you see, only low ones on the near walls the camera looks over, a set piece on the
  room's axis with a light of its own, never twice in a room, and every count what the room would hold (one light at each doorway of a fighting room), the middle kept open for the fight. A doorway is lit as its place is (the dig's
  lanterns, the crypt's candles, the keep's torches, the chapel's candelabra); a floor's way in, its sanctuary, keeps its
  braziers. The Breach, the balance contract's arena, has its fallen columns authored, the same on every seed.
- **Halls**, for what was built (the Tithe Mill, Wickham Keep, the Sunken Chapel, the Ninth Milestone, Toadking's Mound
  (v1.82), the Canal Locks, the Drowned Abbey, the Mere Tower, the Reedholm Undercroft): one building of rectangular rooms in rows, joined by
  short straight halls (8–12 tiles long, never a bare doorway: the hall is the safe ground out of a fight). Walls
  between the camera and a floor are cut to knee-high stubs, so you see into every room; the back walls stand full.
  Dressed stone: flagstones and ashlar.
- **Caverns**, for what was dug or grew (the Scrag Warren; the Old Barrows' and the Keep's caves are drawn in their plans
  now, the Sickpools are the Locks' second floor (v1.102), and Toadking's Mound went to halls in v1.82 (and to a plan in v1.102): its caverns ran past what
  Luminati draws): rooms of
  open shapes (rect, oval, diamond, L) scattered in the abyss, joined by corridors, the walls weathered. A cavern
  entrance is never small, and its back walls always stand for the stair up.

### 3.2 The room battle
- **Entering a room with NPCs starts an autobattle** as soon as the party crosses the doorway.
  Every unit acts on its own through a deterministic AI in the 20 Hz sim.
- **NPCs keep respawning.** When a wave is down there's a short lull (about 4 s), then the next
  wave spawns at the room's spawn points, away from the party. Waves come from the room's spawn
  table (enemy family, level and size).
- **The battle continues until the party leaves the room or dies.** There's no victory
  screen. Each wave of a visit rises with the tide (§3.3) up to a cap, then falls back and climbs
  again. A visit ends when you walk out through a doorway (corridors restore you) or when the
  room wins. A party that can hold the top can farm a room for as long as it likes.
- **Enemies are leashed to their room.** They never follow into corridors. When the party
  leaves, the room's survivors fade out and the room resets. It repopulates next time you enter.
- **Rooms show their threat** before you commit: level, enemy family and a skull rating appear
  on the minimap and over the doorway.

### 3.3 Room levels and waves (risk vs reward)
**Every room has a fixed level.** Within one visit the waves rise with the **tide**: each wave is
a step tougher (HP and ATK) than the one before, up to a **cap** (v1.6; v1.69, the owner: "Room waves should be 20
to reach foes at +100% not 18": an ordinary room's step a nineteenth, 5.3 %). The wave after the top is
back at the start ("the room falls back"), and the climb begins again. So the top is what a party
must hold to farm a room indefinitely; anything weaker is worn down on the climb.

| Room | Step | Cap | Waves to the top |
|---|---|---|---|
| Ordinary room | +5.3 % a wave (1/19) | +100 % | 20 (wave 20 at +100 %, wave 21 back at +0 %) |
| Special: a floor's stairs-down hall | +6 % a wave | +150 % | 26 |

The profiles are data (`TIDES` in `sim/battle.js`); a room can name one with `tide`, and the
stairs-down hall uses `hall` by default. The steps are fixed, not rolled.

Levels rise as you **advance deeper**:

- **Deeper rooms are harder.** Rooms are ranked by walking distance from the entrance, and
  every two rooms further in is one level harder. The descent room is always the hardest on
  its floor.
- **Deeper floors are harder.** Each floor down starts where the one above left off:

  room level = 1 + 3 × floor + ⌊rank ÷ 2⌋

  So floor 1 runs from level 1 to 4, floor 2 from 4 to 7, and so on. The entrance room is a
  safe sanctuary (level 0).
- **Every site has its own band (M5, `src/sim/sites.js`):** room level = the site's base + its
  levels a floor × floor + ⌊rank ÷ 2⌋. The Tithe Mill runs 1–3 on one floor, Wickham Keep 3–6 on
  two, the Scrag Warren 2–5 on two (v1.19), the Sunken Chapel 5–8 on two, the Ninth Milestone is 8 throughout; the Old Barrows keep
  the formula above and go on down. A site's last floor ends in its hall, with no stairs down.
- **One dungeon a level (v1.48, the owner: *"not have more than 1 dungeon overlapping what levels to grind"*).**
  Superseding the two rules above, for every site but the secret ones, the Mere Tower and (v1.60) the Proving Pens, a trial site flat at 4:
  - **A dungeon is a band of three levels**, three floors of a level each: floor *n* is the band's base + *n* − 1.
    Every room on a floor is that level, but the two rooms before its hall (by walking order) are a level up, capped
    at the band's top: rooms still pay for their danger. The hall itself keeps its floor's level, so a floor's boss
    meets the party at the floor's own level. The entrance stays a sanctuary.
  - **Each floor is dressed for its place** (a dressing kit: its rooms' furniture, its obstacles, its shallow pools,
    which are walked through, and its light's tint; [art critic pass 18](./art-critic-pass-18.md)). A crypt looks like
    a crypt and a cave like a cave. The Vale's three dungeons each have someone by the way in who names the floors.
  - **Its boss holds floor 3's last hall**, at the band's top. A floor can have a boss of its own besides.
  - (v1.51) **The Hollow Vale's bands run over two floors** (authored, §3.1): floor 1's first rooms at the base, its
    offshoot and its hall at base + 1; floor 2's first room at base + 1, its offshoot, its other room and its hall at
    base + 2, the band's boss there. Each level keeps rooms to hold: two at the base, three at each level above.
  - **The bands run on without a gap or an overlap**, land after land:

    | Levels | Dungeon | Floors | Bosses (the hall's level) |
    |---|---|---|---|
    | 1–3 | The Old Barrows | the Barrow Mouth; the Long Gallery and the Muster Hall (v1.51: two) | the Quartermaster (3) |
    | 4–6 | Wickham Keep | the Bailey; the Barracks and the Old Cellars (v1.51: two) | Old Skarn (5, v1.51), Captain Garrow (6) |
    | 7–9 | The Sunken Chapel | the Nave; the Cult's Cut and the Binding Crypt (v1.51: two) | the Robed Stranger (8), the Standard of the Third Legion (9) |
    | 10–12 | Toadking's Mound | | the Toadking (12) |
    | 13–15 | The Canal Locks | the Lock Halls, the Sluice, Vat Seven (the Sickpools) | the Vatwarden (15) |
    | 16–18 | The Drowned Abbey | | Brother Teague (16), the Drowned Choir (17), the Abbess Below (18) |
    | 19–22 | The Cold Seam (v1.144: four levels, two a floor) | the Old Pithead; the Warren | the Foreman (22) |
    | 23–26 | The Assay Yards | the Yards and the Counting House; the Cellars and the Quota Office | the Weighmaster (26) |
    | 27–30 | The Cinderworks (the Forgehall of Oruth its first floor, v1.144) | the Works and the Forgehall; the Furnace Hall and the Magma Vault | Oruth (28), Morrow Vane (29, the furnace hall's own), the Stoker (30) |
    | 31–35 | The Drowned Mole (v1.150: five levels, floor 1 three and floor 2 two) | the Wharf; the Moles at Low Water | the Harbourmaster (35) |
    | 36–40 | The Gull Isles (v1.150) | the Sea Cave; the Hulks | Admiral Hesk (40) |
    | 41–45 | Highmarch (v1.150) | the Walls; the Seventh Tower (v1.166; was the Seventh's Palace) | the Seventh's Champion (43), Lucan (45) |
    | 46–50 | Hollin Ford Barn (v1.167; building) | the Ford; the Barn | the Reeve's Clerk (50) |
    | 51–55 | The Tally-House (v1.167; building) | the Counting-House; the Abacus Floor | the Tally (55) |
    | 56–60 | The Root Granary (v1.167; building) | the Tithe Road's last mile; the Root Vault | the Green Warden (58), the Tithe-Reeve (60) |

  - **A secret dungeon**, one a land, is opened by the land's Chronicle and stands at the land's top level (the Ninth
    Milestone 9, the Reedholm Undercroft 18). When its vault is opened it **seals for two hours of play**
    (`SECRET_REST`), then can be walked again on a fresh floor. Its heirloom comes once; later its vault holds an
    ordinary find. It's a timed bonus, not a band.
  - **The Mere Tower** pays no XP, so it competes with no band.
  - (v1.143) **Stars** ([world-map-replan.md](./world-map-replan.md) §3, `sim/stars.js`): every dungeon with an end keeps its best run, a run being from its door to its end without leaving: ★ the end reached, ★★ inside its reasonable time, ★★★ inside its quick time with nobody down on the way, the boss included. Shown on the World map beside each dungeon and on its card; they pay nothing.
  - **No dungeon goes on down.** A dungeon may widen to four or five levels later if a land wants fewer of them.
  - The Tithe Mill and the Scrag Warren are kept, out of play, for the Cinder Reach (the Assay Yards, the Cold Seam).
- **Bosses (M5):** a floor's stairs-down hall can hold its site's boss (`sites.js`), who opens
  the fight with an escort; once it falls, the hall goes quiet for the visit. Each has one
  signature mechanic: Captain Garrow (Wickham Keep) calls two of his men at 2/3 and 1/3 HP and takes
  half damage while they stand; the Robed Stranger (the Sunken Chapel) raises the last foe slain
  every 12 s; the Standard of the Third Legion (the Old Barrows' third floor, optional and
  repeatable) halves the damage taken by the Ashbound within 4 tiles of it; Old Skarn (the Scrag Warren's
  second floor, repeatable, v1.19) drums while he stands, and every 10 s two goblins (a skirmisher and an archer)
  come out at the hall's far side, never more than four of his up at once: the fight is a race to him.
  ![The Scrag Warren: the goblins, Old Skarn, the warren's door on the Vale, a room fight](img/scrag-warren.jpg) A story boss falls
  once; a boss's first fall leaves its heirloom and a Fine or better item, and each later fall a Fine or better one time
  in twenty (v1.44: 15 % before, and re-felling a floor's boss each visit was most of a farm's Fines). The HUD shows
  a boss's name and health under the room pill, with a shield while it's guarded.
- **Who fights** is the site's family (M5, `battle.js` FAMILIES): the Ashbound in the barrows; the
  Redhand Company (cutthroat, brute, crossbowman; their elite a Sergeant) in the Tithe Mill and
  Wickham Keep, with the Ashbound they dug up on the Keep's second floor; the Ashbound and Cinder
  acolytes in the Sunken Chapel; the hill goblins in the Scrag Warren (v1.19: skirmisher, bruiser,
  archer, hexer; their elite a bruiser); (v1.25, M8) in the Fens, the Toadking's men at the Mound (fen ghoul,
  reed-cutter, fowler, bog-witch; their elite the reeve, a reed-cutter), the bound lock-men and then the Cult's harvest at the
  Locks (minion, harvester, Ashbound rogue, acolyte), the harvest at the Sickpools (fen ghoul, harvester, Ashbound rogue,
  bog-witch) and the drowned clergy at the Abbey (brother, harvester, Ashbound rogue, cantor); the Fens' elite is a
  harvester. Each Redhand, goblin or Fens archetype mirrors an Ashbound role's strength, so a
  room's difficulty is its level whoever fills it; bandits carry more coin. Turn Undead reaches only
  the Ashbound.
- **Enemy stats** = archetype base × (1 + 0.14 × (level − 1)) for HP and DEF, and
  × (1 + 0.12 × (level − 1)) for ATK; above level 3, × (1 + 0.05 × (level − 3)) more (the
  premium for the party and gear a same-level room expects, §7.1); × the tide. XP and gold per
  kill scale with the room's level, so deeper rooms pay more.
- **The room sets the wave size, not the party (v1.5):** 2 foes to room level 3, then
  1 + ⌊level ÷ 2⌋ (3 at 4–5, 4 at 6–7), and (v1.42) **5 from level 8 on**. It went on to 7 at 12, and the right party
  held a same-level room 4–8 waves from 12 to 15 against the contract's 10+ (§7.1); with 5 it holds 10–13, and the foes
  still grow with their level. Archers and skeleton mages
  make up to a third of a wave, and at least one in every second wave. Every fifth wave an
  **elite** takes one slot.
- **The lull is 4 s,** a breath: regen runs at 1.5× (5× in corridors and towns). Downed
  companions get back up at 25 % HP when a wave is cleared.
- **Rooms show their threat** before you commit. Each discovered room's level is on the
  minimap, coloured against your level:

  | Room vs your level | Colour | Reads as |
  |---|---|---|
  | at or below | gold | even match |
  | +1 | amber | a step up |
  | +2 | orange | dangerous |
  | +3 or more | red | deadly |

  Entering a room shows its level.
- **Bosses don't respawn with waves.** A floor's boss spawns once per visit to the site (in the
  post-game Undervaults every fifth floor's boss stands each time its hall is entered: v1.173).

The grind decision is **how deep to push**. Farm a room at your level safely and
indefinitely, or step into a deeper room for better XP and gold at real risk.

### 3.3b The floors' gates (v1.70, v1.118)

The owner, 2026-11-11: *"A gate prevents a player from moving to the next room until they have survived 20 waves. Then
the gate drops down into the ground and disappears. Once open, always open for that game slot. Adds a feeling and
challenge for progression."* And 2026-11-15 (v1.118): *"There should be a gate between every dungeon room not just the
final room, 10 waves to open. Once opened always open for that game slot."*

- **Where:** the rooms stand in rings out from the entrance, a ring for each corridor walked. The first ring (the rooms
  off the entrance) is open: the entrance has no waves to win anything with. **Every room past it is behind an iron
  gate**, the floor's last hall (its stairs down, or a last floor's end and its boss) among them. A gate stands across
  every way into its room: the corridor's tiles that touch it. A floor has 1 to 4, about 3 (57 floors, three seeds).
- **What opens it:** **10 waves held in one visit** of a room of the ring before it that leads there. One room can win
  two gates at once (both drop). A hall straight off the entrance is won in the floor's hardest room.
  - A wipe, or walking out, starts the count again.
  - Waves held anywhere else don't count.
- **When it opens:** it sinks into the floor in a second and a half ("The gate is down · the way on is open", the last
  hall's "the way to the hall is open"), and its tiles are walked.
- **Once open, open for good, in that slot:** saved in `gates`: the last hall's as `site:floor` (as save v41), another
  room's as `site:floor:room`. Leave, come back, load: still open. Another slot has its own. **The last hall's gate open
  opens the whole floor**: a floor walked to its end is yours, and a save from before v1.118 (its halls' gates open)
  keeps every room it had reached.
- **Old saves (v40):** a floor's gate comes back open where its hall's boss is down, and on every floor above the one
  the save was made on.
- **A raid** has its own, for the run (§18): its rooms won open them, the slot's untouched.
- **The Mere Tower** has none: its landings are its waves.
- **The player sees:**
  - the room's entry banner: "hold 10 waves to drop the gate";
  - the wave pill: "GATE 6/10";
  - the compass: "The gate · hold 10 waves in the room before it" (the nearest room you can walk to that wins one; "The
    last gate" for the hall's), until they're down, then "Stairs down".
- **Code:** `sim/world.js` `gatesOf` (pure: the same floor gives the same gates), `gateShutOf`, `isWalkable` (a shut
  gate's tiles), `battle.js` (the tenth wave), `core.js` (`state.gates`, applied to every floor built; a raid's),
  `travel.js` (the compass). Drawn by `tools/render3d/world.js` `placeGates`, a portcullis a gate. Tests:
  `test/gate.test.mjs` (every floor of every site walks gate by gate to its end; no gate up lets its room be reached).

### 3.4 What the player controls (one thumb)
- **Position** (stick or tap): move the leader within the room. The party re-forms around
  them, so you can pull enemies, step round a pillar, or reach a chest. Stop steering and the
  leader **autobattles** after half a second: it chases and strikes on its own, routing
  around pillars and pools. It never walks out of the room by itself.
- **Leave** (walk out a doorway): the only way to end a battle alive. Getting out *is* the
  retreat, so movement matters most when things go wrong.
- **Focus** (tap an enemy): the party prioritises that target until it dies.
- **Stance** (toggle): *Aggressive* (chase, spend MP freely), *Balanced*, or *Defensive*
  (hold formation, save MP for heals and shields).
- **No potions** (v1.13; once planned as an auto toggle): the shop sells no draughts. Healing
  in a fight is the cleric's, so the party's make-up matters.

### 3.5 AI and formation
Each unit picks a target by role: the front line takes the nearest threat, the rogue the
lowest HP or the back line, and the mage clusters. Abilities cast when MP and conditions allow
(§5). Attack intervals are class-fixed: fighter 1.3 s, rogue 0.9 s, mage 1.6 s. Enemies use
archetype AI: Ashbound mages raise and buff, and Cult necromancers resurrect. Formation is
front (fighter), mid (rogue) and back (mage): foes reach for the front line first, counting
the rogue 1 tile and the mage 2.5 tiles further away than they are (shipped at M3). The mage
backs off from anything within 3.2 tiles (melee foes reach 2.8–3). A full party of three
faces the same wave a lone hero would (v1.5): companions are added strength. The lull is only a
breath (§3.3), so healing and sustain decide how long a party can stay.

### 3.5b The Action-RPG rules (v1.180; a PROTOTYPE, off by default)
The owner, 2026-12-19: combat "more like an AAA action rpg", steer-only ("Steer only still no tappable skills"). A slot can
carry the **Action-RPG rules** (`src/sim/arpg.js`; [arpg-motion-proposal.md](./arpg-motion-proposal.md) §7 phases 3 and 4):
the menu's Developer → Prototypes → *Action-RPG rules (sim)*, kept on the device and handed to the sim as a command as the
slot loads (save v62; a replay sees it). Off, nothing here applies and every rule above is as written. On:
- **Steering** (§3.4). The stick pushed away from the leader's swing (more than 60° off its target) **cuts the wind-up**: the
  blow doesn't land, a strike's MP comes back, and only 35 % of the swing's interval is left to wait. Held toward the target
  it **plants** the leader until the blow lands. Steered into reach of a foe ahead (within 45°), a melee leader **swings as
  it arrives**, without letting go. The autobattle takes the leader back **0.3 s** after the stick is let go (0.5 off).
- **The pack** (§3.5). At most **two** melee foes swing at one member at once (an **attack token**, held from the swing to
  0.8 s after the blow); the rest wait at their stations, and one that has waited half a second goes round to the target's
  side or back (**flanking**). Archers and casters keep a **band**: after each shot they have 0.6 s to step back from a member
  within 3.5 tiles, and they sidestep a fellow shooter's lane; they still shoot whenever their shot is ready. A spawn
  point's band stands **calm** at its posts until one of it sees the company (10 tiles), is struck or a second passes, and
  then **wakes together**, each with a quarter-second beat. A member's heavy blow or crit **staggers** a foe (0.35 s / 0.25 s,
  an elite half, 30 % less a level the foe stands above the striker, never a boss): its feet and its next action held, and
  not again for 2 s.
- **The contract** (§7.1) holds with the rules on (`ARPG=1 node smoke-test.mjs`): measured, the rules take as much pressure
  off as they put back, so foes' blows are as they were (`ARPG.foeAtk` 1).

### 3.6 Death, resurrection and defeat
**States:** Healthy → **Downed** (0 HP in battle) → **Slain** (dead) → resurrected.

- **Downed:** if the wave is cleared, Downed members rise in the lull at 20 % HP.
- **Downed → Slain** happens when a member is downed a **second time in the same room
  visit** — counted in waves back to back: standing through one cleared wave forgets the
  earlier down — or when the party **leaves the
  room** with them still Downed.
- **Slain:**
  - the member follows as a ghost: no fighting, no XP;
  - they can be resurrected at a **Temple** (25 gold × level; free once a day for heroes at
    level 5 or lower), at a site **Shrine** (one use each), or with a rare **Phoenix Ember**.
    A Cleric's *Lifeline* (9, v1.56) keeps one ally a room visit from going down at all.
- **The hero** stays Downed, never Slain, while any companion stands. **While the hero is Downed (v1.153)** the
  first companion standing is yours: the stick, a tap and Step out move it (steered, it doesn't fight; let go, it
  fights on), and walked out of the fight it carries the hero out, as a step-out does.
- **The lull** is 4 s at 1.5× regen, and the room doesn't wait (v1.5; it had waited until
  everyone was back over 60 %, which let a room be held forever).
- **Temple:** an in-game day is an hour of play (§10.1). **Shrine:** with nobody Slain it
  restores the party instead (HP and MP, everyone standing). **A touch asks first (v1.14):** a card
  says what its blessing would do now: it raises the first of the slain (by name) at half health,
  or mends everyone standing, with each one's HP and MP. It notes it's one use, and offers **Use**
  or **Close**. Close leaves it lit for later; so does a touch with nobody Slain and everyone whole,
  where Use is off and says why. A fight's chase doesn't close the card: Use walks back to the
  shrine and uses it there. The sim checks the use (`useShrine`): unspent, in reach, needed
  (`src/ui/shrine.js`, `src/sim/core.js`). It always says what it did. A fragment written on it is read at the first touch either
  way. On screen (`src/render/gsprite.js` voxShrine), a shrine stands as tall as a hero: a stepped
  plinth, a pillar and a big aqua orb, against a far wall so no wall hides it. An unused one carries
  the word *Shrine*, with what it does underneath as you come near. A spent one stays, its orb dark
  stone. **Three kinds (v1.30; the owner, 2026-10-04),** by the orb, named on screen and on the card (never the
  colour alone): a **green** *Shrine of Mending* (v1.84; the owner: "Shrine of mending should buff hp regen rate for 2
  min") gives the whole party **+100 % HP regeneration for 2 minutes**, and raises the first of the Slain at half
  health as it does (no longer an instant fill of HP and MP); a **red** *Shrine of Might* gives the whole
  party **+25 % ATK for 2 minutes**; a **blue** *Shrine of Warding* **+25 % DEF for 2 minutes**. A shrine's kind is
  its tile's, by the floor's seed (about 40 % green, 30 % red, 30 % blue), so the same shrine is the same colour
  every visit. A boon runs on the game's clock, in a fight or out, on any floor; the HUD shows it with the time left,
  it's saved (v20; the green's v44), and another of the same kind sets it back to 2 minutes rather than stacking. Any
  of the three is worth using whole, so its Use is off only with nobody standing (and, for a green one, nobody Slain)
  (`src/sim/shrines.js`). **Inn rest:** 5 gold × your
  level; full HP and MP, and lifts Weakened.
- **Wipe:** if everyone is down, the party wakes at the region town's **Temple**:
  - everyone is restored to 30 % HP and Slain status is cleared;
  - you lose **25 % of carried gold** (gold banks when you visit a town);
  - everyone is **Weakened** (−10 % stats) until they rest at the inn or 10 minutes pass;
  - you keep your XP and gear;
  - (v1.7) before the town, a **defeat screen** says where the party fell (site, floor, room level,
    wave), who struck the last blow, how long it held and what was left standing, and what the wipe
    costs. *Wake at the Shrine* goes on to the Temple (`src/ui/defeat.js`).
- There is no permadeath; *Hardcore* is an opt-in at creation (later).

Details are in [development-plan.md §2.10](./development-plan.md).

### 3.7 Readability
At the current zoom (25 tiles across) figures are about 54 pt tall. Each unit shows HP/MP pips
overhead, floating damage numbers, a crit flash and a dodge "miss". A small room banner shows
the room's level and the wave number. (v1.29) Every floor tile of a room walks: the hazard pools (lava, poison, ice,
water, pits) that were cut into rooms, impassable and spreading with depth, made a room too hard to cross (the owner,
2026-10-04). Instead one or two standing obstacles stand out on each fighting room's open floor, sparingly, with open
ground all round: a pillar taller than the walls, a monolith, or an empty gibbet-cage on its post. The ground hazard to
come (M8.6) is a separate rule: ground you can walk, at a cost. Before / after (a stone room, then a green one): `docs/img/rooms-open.jpg`.

---

## 4. Stats

| Stat | Meaning | Rule |
|---|---|---|
| **HP** | Hit points | 0 = the unit falls. |
| **MP** | Mana | Spent on abilities. Basic attacks are free. |
| **ATK** | Attack power | Raw damage = ATK × ability power (basic attack = 1.0). Covers weapons and spells. |
| **DEF** | Defence | Mitigation = DEF ÷ (DEF + 25 + 5 × attacker level). About 30 % at even gear; better armour pushes it up. |
| **CRIT** | Critical-hit chance % | A crit deals ×1.75 damage. Cap 60 %. |
| **DODGE** | Dodge chance % | Avoids a hit entirely. Rolled before crit. Cap 50 %. |
| **HP regen** | HP per second | As listed at level 1, growing in step with max HP. **×5 out of battle** (corridors, the overland, towns), ×1.5 in a room's lulls; full heal at shrines and inns. |
| **MP regen** | MP per second | Same rules as HP regen. |

Damage per hit = max(1, ATK × power × (1 − mitigation)) × (crit ? 1.75 : 1), unless dodged.
Everything rolls from the seeded sim RNG, so a battle is reproducible from its inputs (this
enables offline results, replays and multiplayer validation).

### 4.1 Attributes and stat points
Four attributes feed the derived stats above:

| Attribute | Feeds | Per point (starting values, tuned by the balance harness) |
|---|---|---|
| **Might** | ATK | +0.4 ATK |
| **Grit** | HP, DEF | +3.5 HP, +0.3 DEF |
| **Finesse** | CRIT, DODGE | +0.25 % CRIT, +0.2 % DODGE |
| **Focus** | MP, MP regen, ability power | +2.5 MP, +0.03 MP/s, +0.5 % ability power |

- **Points:** each level-up grants **3 points**. Class growth per level stays automatic: the
  class-table growth minus what the recommended build adds (fighter 7 HP, 2 MP, 1.6 ATK,
  1.4 DEF; rogue 6.5 / 3 / 1.8 / 0.9; mage 8 / 3 / 2.0 / 0.8).
- **Recommended build** (one level's points): fighter Grit, Might, Grit; rogue Might,
  Finesse, Grit; mage Focus, Might, Focus. It reproduces the class-table HP, MP, ATK and DEF
  exactly; its CRIT, DODGE, MP regen and ability power are the build's own edge. Choice adds
  variety, not power creep. Unspent points aren't stored: they follow from your level.
- **Companions** auto-allocate by class template, or you manage them yourself.
- **Respec** at the temple: the first is free, then 20 gold × level.
- **Gear** adds on top (§8). A fresh character in the class kit has exactly the class-table
  numbers.

---

## 5. Classes

Five classes. Each has **base stats at level 1**, **growth per level**, a skill every
three levels (v1.56, §5.1: seven abilities and three passives to 27). The Cleric joined at M3 (sourced
from the Grey Sisters, world doc §4): playable at creation and hireable at every tavern. The
**Shaman** joined at v1.19 (the Vale's hedge-callers, world doc §4), the same way.

| | **Fighter** | **Rogue** | **Mage** | **Cleric** | **Shaman** (v1.19) |
|---|---|---|---|---|---|
| Role | Front line, tank | Burst, crits, evasion | Ranged spells, area damage, shields | Support: heals, blessings, the bane of the dead | Ranged support: drains over time, heals over time, hexes; strongest in a long fight |
| HP | 140 (+14/lvl) | 100 (+10) | 80 (+8) | 125 (+12) | 98 (+9.5) |
| MP | 20 (+2) | 30 (+3) | 80 (+8) | 50 (+5) | 58 (+6) |
| ATK | 12 (+2.0) | 13 (+2.2) | 14 (+2.4) | 11 (+1.8) | 12.5 (+2.0) |
| DEF | 14 (+2.0) | 8 (+1.2) | 6 (+0.8) | 12 (+1.8) | 7 (+1.2) |
| CRIT | 5 % | **15 %** | 8 % | 5 % | 6 % |
| DODGE | 5 % | **15 %** | 5 % | 5 % | 6 % |
| HP regen | **2.0 /s** | 1.2 /s | 0.8 /s | 1.6 /s | 1.3 /s |
| MP regen | 0.5 /s | 0.8 /s | **2.0 /s** | 1.5 /s | 1.7 /s |
| Class bonus | +10 % DEF while carrying a shield | Crits from behind the target deal +25 % | Spells deal +20 % to a foe with two or more others within 2 tiles | Heals are +20 % stronger | A spirit bolt at range (12 tiles, every 1.5 s); stands off like the mage |
| Abilities | **Cleave** (10 MP: 1.3× to target and adjacent) · **Shield Wall** (20 MP: +50 % DEF for 6 s, taunt) · **Second Wind** (25 MP: heal 25 % HP) | **Backstab** (10 MP: 1.6×, +25 % crit) · **Smoke Step** (15 MP: +30 % dodge for 5 s, drop aggro) · **Venom** (20 MP: poison over time) | **Firebolt** (12 MP: 1.8×) · **Frost Nova** (30 MP: 0.8× to every foe within 3.5 tiles of the thickest knot of them in the mage's reach, slowed 3 s; v1.53: thrown and 3.5 tiles, as Hex is. Cast round the mage, who keeps her distance, it never went off, and at 2.8 tiles it could take no two foes: they stand 2.8 apart, their melee reach round whoever they fight) · **Arcane Ward** (25 MP: shield an ally for 30 % of their max HP) | **Mend** (12 MP: heal the most hurt ally 22 % of max HP) · **Bless** (25 MP: the party +15 % ATK and DEF for 8 s) · **Turn Undead** (30 MP: 1.6× to every Ashbound within 3¾ tiles; v1.87) | **Spirit Drain** (9 MP: 0.7×, then a drain of 0.12× ATK a second for 8 s that stacks to 5; each tick mends the most hurt ally for half of it) · **Ancestors' Breath** (22 MP: the party gets 5 % of max HP back a second and +10 % ATK for 6 s) · **Hex** (22 MP: the foes within 3.5 tiles of the thickest knot, or a lone boss or elite, −20 % ATK and DEF for 8 s) |
| Passives (v1.56) | *Iron Hide* (9), *Hold the Line* (18), *Heavy Hand* (27) | *Opportunist* (9), *Keen Edge* (18), *Exploit* (27) | *Kindled Mind* (9), *Arcane Focus* (18), *Frostbite* (27) | *Lifeline* (9), *Devotion* (18), *Radiance* (27) | *Old Ways* (9), *Ancestral Guard* (18), *Deep Hex* (27) |
| Model (KayKit) | Knight / Barbarian | Rogue / Rogue Hooded | Mage | Mage, bareheaded, in off-white vestments with a grey stole, a flanged mace (our own model) and a chained psalter | Mage, bareheaded with a grey braid, in undyed wool and hide with a moss cape and a staff hung with bones |

The class bonuses sit on top of the class table: a fighter in the class kit (with its round
shield) has 15.4 DEF. The cleric's kit is a mace, a chained psalter, vestments and pilgrim boots.
It carries the same stats as the fighter-style kit it replaced (sword, kite shield, plate and
sabatons), so the class's numbers are unchanged; only its look is different. The cleric can also
wear the fighter's sword, shields, great helm, plate and sabatons, and has two more items of its
own (Chapel Sword, Book of Hours). Recommended build: Grit, Focus, Grit.

**The Shaman (v1.19).** The kit is a Spirit Staff, Hide Robes and Wrapped Boots, with an Antler Rod, a Bone Fetish
and a Hide Cowl to find. Recommended build: Focus, Grit, Might. Their gear drops the way all gear does (the owner,
2026-10-03): 80 % of drops are for the party's classes, the rest for any of the five. A fighter + rogue
+ cleric party now sees 3.3 % shaman pieces and can wear 93.3 % of what drops (95.9 % with four classes);
a party with a shaman sees 25.3 % (21.9 % before). How much drops is unchanged. A shaman
sellsword sits last at every tavern's table and can carry *Devout*, *Field Medic* or their own *Deep Drinker*
(Spirit Drain lasts 2 s longer).
- **What they're for.** A party's healer and a boss's undoing. The drain is slow to build and mends as it goes,
  so the longer the fight, the more it does. Measured (`roomlv.mjs` 300 s at the room's level, fighter + rogue
  + shaman, hires 1,4, 3 seeds; trials done):
  - level 6: held all three runs (17 / 15 / 16 waves; the cleric's party 16 / 15);
  - level 9: held all three runs (14 / 14 / 13 waves; the cleric's 13 held / 13 beaten).
  Its troughs are lower (heals over time, not on the spot), and its bosses fall faster (`boss.mjs --healer
  shaman`, 4 seeds against the cleric's 3):
  | Boss | Shaman's party | Cleric's party |
  |---|---|---|
  | Garrow (Wickham Keep, L6) | 44–52 s | 55–61 s |
  | Old Skarn (the Scrag Warren, L5) | 70–78 s, a down or two | 93–108 s |
  | The Robed Stranger (the Sunken Chapel, L8) | 47–61 s | 52–78 s |
  | The Standard (the Old Barrows, L9) | 63–107 s | 80–101 s |
- **Alone** (the contract): at level 1 a lone shaman lasts 4–8 waves (the mage 4–7); at level 6, 1–2.

![The mage, the cleric and the shaman on the Stage](img/shaman.jpg)

**Bows and crossbows (v1.8).** A rogue fights with what they hold. Daggers close in, as
before. A rogue holding a bow or crossbow shoots from range. Like the mage, they back off from
whatever comes at them and fight at the mage's run speed (6.4). Backstab, Venom and the
crits-from-behind bonus all still apply, as shots.

**The stand-off (2026-10-03).** Everyone who shoots (a mage, a rogue with a bow or crossbow,
and the hero in autobattle when it's one of those) keeps min(5, its range − 0.5) tiles from
every foe.
- Inside that, it steps away from the press, each foe pushing by how near it is, and round a
  wall if one's behind.
- It still takes a ready shot while nothing is within 3.4 tiles.
- Cornered, it stands and shoots.
- Outside the stand-off, it closes to its range and shoots.

Before this, they backed off only once a foe was within 3.0–3.2 tiles, and melee reaches
2.8–3. At level 6 a bow rogue spent 26–29 % of a fight within 3.5 tiles of a foe, and a mage
companion 18 %. Now they spend 2–4 % and 1 % (`roomlv`-style runs, fighter + bow rogue +
cleric or mage). Their reach is unchanged.

| Weapon | Hands | Shot every | Reach | ATK (base + per level) | Notes |
|---|---|---|---|---|---|
| Dagger (+ parrying dagger) | 1 (+1) | 0.9 s | melee | 0.9 + 0.32 (+0.5 + 0.15) | the class kit |
| Hunting Bow | 2 | 0.95 s | 10 tiles | 1.4 + 0.5, CRIT | quick and light (a poacher's bow) |
| Yew Longbow | 2 | 1.1 s | 13 tiles | 1.8 + 0.6, CRIT | Greyholt work |
| Hand Crossbow | 1 | 1.05 s | 10 tiles | 1.1 + 0.36 | keeps the parrying dagger |
| Heavy Crossbow, Ashbound Arbalest | 2 | 1.35 s | 12 tiles | 1.8 + 0.62 / 1.7 + 0.6 | hits hardest, slowest |

**Twice the reach (v1.47).** The owner: *"Ranged combat is too close, double the current target range."* Everyone who
shoots reaches twice as far: the mage 14 tiles, the shaman 12, the bows and crossbows above (they were 5, 6.5, 5 and
6); and the foes' skeleton archers 12, crossbowmen, goblin archers and fowlers 13, and every caster (a skeleton mage, an
acolyte, a hexer, a bog-witch, a cantor, and the bosses built on them) 14. The stand-off is unchanged: min(5, reach −
0.5) tiles from every foe.
- **A shot flies twice as fast** (26 tiles a second, was 13), so it lands as soon after it's loosed as it did.
- **A rogue picks off the weakest foe within 8 tiles**, or within its bow's reach, else the nearest. With the foes'
  shooters standing twice as far back, "the weakest anywhere" sent a dagger rogue on runs across the room: the right
  party held a level-9 room 11.5 waves on average over six seeds, against 13.0, and two seeds fell to 9.
- **Measured** (`roomlv.mjs`, 300 s, four seeds, before → after, waves held on average):

  | Level | Fighter, rogue, cleric | With a longbow rogue | With a mage hero | A lone knight |
  |---|---|---|---|---|
  | 3 | 24.5 → 24.0 | 24.5 → 26.0 | 26.2 → 27.2 | 4.0 → 4.0 |
  | 6 | 16.8 → 17.2 | 16.5 → 18.2 | 17.0 → 18.0 | 0.8 → 0.2 |
  | 9 | 12.5 → 12.8 | 11.8 → 14.5 | 13.5 → 13.2 | 0 → 0 |
  | 12 | 12.2 → 12.0 | 10.8 → 14.2 | 12.5 → 13.5 | 0 → 0 |
  | 15 | 11.5 → 13.0 | 12.2 → 14.0 | 13.0 → 13.5 | 0 → 0 |

  The contract's party is where it was, and the smoke test's contract holds. A bow rogue gains about two waves from
  level 6: twice the reach is worth something, and a bow is now the stronger pick late. If it should match the dagger,
  the knob is the bows' ATK or interval.
- In a level-6 fight a bow rogue's shots leave from 9.3 tiles (the median; it was 4.8) and a mage's from 11.4
  (`test/ranged.test.mjs`).

The trade is reach for the front line. Measured before v1.47 with `roomlv.mjs --rogue <weapon>` (4 seeds,
5 minutes, fighter + rogue + cleric in the class kit at the room's level):
- **Waves held:**
  - level 3: every weapon 22–23 waves;
  - level 6: 15.5–16 waves (dagger 15.8);
  - level 9: 12.2–13.5 waves (dagger 13.5).
- **Party defeats:** at level 9 one run in four is a defeat with each bow or crossbow; with the
  dagger, none.
- **Damage:** the bow rogue deals as much as the dagger rogue (level 9: 6,522 against 5,927).
  But the melee foes it no longer stands among go for the cleric, who takes twice the hits.
- **Alone, the ranged rogue is about level with the mage** (§7.1 class notes):
  - level 1: bows last 13–17 waves (the mage 14), crossbows 4–13;
  - level 6: 1–3 waves in all but one run (one hunting-bow run lasted 6; the mage 2–4).
  - Neither farms forever.

**Future class** (sourced from the Grey Sisters in the world doc):
- **Healer**: pure support. *Renew* (heal over time), *Purge* (cleanse poison and slow), and
  *Sanctuary* (a party-wide heal). *Lifeline* became the Cleric's passive.

Both slot in with the same stat block and ability format. No system changes are needed.

### 5.1 Skills, ranks and stances
- **Unlocks:**
  - the level-1 ability comes at creation;
  - the level-6 and level-12 abilities unlock through **class trials**, short quests (§9).
    (M5) The level-6 trials are the company's, not the hero's: a trial is offered when anyone of
    that class in the party or on the bench is level 6+, and once done every member of the class
    knows the ability, companions hired later included. Teachers: Osric (fighter), Nell Tolley
    (rogue), Hedda (mage), Sister Ilse (cleric), Col the carter (shaman, v1.19: *Old Roads*, six waves
    in the Scrag Warren). Handing a trial in says so in the conversation,
    under the quest's own reward note: *New skill learned: Smoke Step · every rogue in your company
    knows it*, with what the skill does (`src/ui/dialogue.js`; the HUD says it too).
    (v1.41, M8) The level-12 abilities have trials of their own, set for the Fens: offered when anyone of the
    class is 12 and its level-6 trial is done. (v1.49) Each is fought where a level-12 company fights, at 11–13: *The
    Long Watch* (Osric: the Mound's first-floor hall, the Toad Pens, 10 waves; its second floor's before v1.102), *Dead Water* (Wren, while she's with you: 5 of the
    Canal Locks' wave leaders), *Lamp Oil* (Pim Rushlight: 8 waves in the Canal Locks), *Vigil* (Mother Agnes: 6
    waves on the Mound's second floor, by its burying-ground; its third before v1.102), *The Old Water* (Col: 8 waves on Toadking's Mound's second floor). (Since
    v1.48 three of them were in rooms of 14–16, two to four levels up.) Each pays 30 % of level 12. A save from before them (v26) counts every class someone had at 12 as done;
  - (v1.56) **the ladder**: a skill every three levels, every third a passive (below); the 3, 15, 21 and 24 abilities
    and the passives come with the level.
- **Skill points:** 1 at every even level, into abilities or passives (v1.56). Ranks 1–5; each rank of an ability adds
  +10 % power, and ranks 3 and 5 also cost 1 MP less; each rank of a passive adds its step (the table below).
  - **Power** multiplies the number that matters: damage for a strike or nova, the bonus for a
    guard or Bless, the amount for a heal or ward. Durations stay the same.
  - **The Skills tab says it in numbers** (`src/ui/sheet.js`, with `skillMult` in
    `src/sim/skills.js`, the same multiplier battle.js casts with, Rare gear and the power stat
    included). It shows the member's own effect at their rank, e.g. *Rank 2: 12 MP · 1.98× ATK (56)
    at range*, with the ATK it comes to before the foe's armour. Under it, what the next rank
    changes: *Rank 3 → 11 MP · 2.16× ATK (61)*.
- **Auto-cast:** each ability has an auto-cast toggle and a priority order, set in the
  **Skills** tab of the character window.
- **Stance** per member (§3.4) is set in the same tab:
  - *Aggressive*: +10 % ATK, −10 % DEF; spends MP freely, heals and guards only below 30 %
    HP, and a fighter companion picks its own targets.
  - *Balanced*: no modifiers; strikes freely, and holds back MP for a guard or heal once
    anyone is below half HP.
  - *Defensive*: −10 % ATK, +15 % DEF; keeps half its MP for guards and heals (below 65 %
    HP), and melee companions fight only what comes within 5 tiles of the leader.
- **Casting order:** on its turn a member casts the first ability, top down in its priority
  order, that is unlocked, on auto-cast, affordable and worth it (a guard when threatened, a
  heal when hurt, a ward on the most hurt ally, a nova on two or more foes close by);
  otherwise a strike replaces the basic attack.
- **Rare gear modifiers** (§8) stack with ranks.
- **The ladder (v1.56; it replaces v1.55's tiers, the choice of one of two at 15 and at 18):** a class learns a skill
  every three levels, at 1, then 3, 6, 9 … 27, and every third is a **passive**. Nothing to choose between: the ten skills
  of v1.55's pairs all join the ladder (`src/sim/skills.js` `SKILLS`, `PASSIVES`, `ladderOf`). The 6 and 12 abilities keep
  their trials; the rest come with the level. Laid out to 27 for now (the Fens' content runs to 18); the ladder goes on, a
  skill every three levels, as the regions open (§17).

  | Lv | Fighter | Rogue | Mage | Cleric | Shaman |
  |---|---|---|---|---|---|
  | 1 | Cleave | Backstab | Firebolt | Mend | Spirit Drain |
  | 3 | Cutting Wave | Kidney Shot | Flare | Consecrate | Old Marks |
  | 6 | Shield Wall (trial) | Smoke Step (trial) | Frost Nova (trial) | Bless (trial) | Ancestors' Breath (trial) |
  | 9 | *Iron Hide* | *Opportunist* | *Kindled Mind* | *Lifeline* | *Old Ways* |
  | 12 | Second Wind (trial) | Venom (trial) | Arcane Ward (trial) | Turn Undead (trial) | Hex (trial) |
  | 15 | Vault | Fan of Knives | Gather | Sanctuary | Binding Roots |
  | 18 | *Hold the Line* | *Keen Edge* | *Arcane Focus* | *Devotion* | *Ancestral Guard* |
  | 21 | Earthshatter | Shadowstep | Glacial Tomb | Judgement | Thunder Drum |
  | 24 | Whirling Blades | Caltrops | Blizzard | Revive | Spirit Totem |
  | 27 | *Heavy Hand* | *Exploit* | *Frostbite* | *Radiance* | *Deep Hex* |

  The abilities are v1.55's, with one change: **Flare** comes at 3 at **1.5× for 18 MP** (was 2.0× for 16, and a pair
  ability, wanting two foes): at 2.0× a level-6 party with no healer held 16–17 waves where §7.1 wants it worn down;
  now 10–13, as before Flare came so early.
- **The passives (v1.56)** are always at work: no MP, no turn, no place in the loadout. Ranks 1–5, a step a rank:

  | Passive | Lv | Rank 1 → 5 | What it does |
  |---|---|---|---|
  | Iron Hide | 9 | 8 → 16 % | +DEF; HP regen doubles below 30 % HP |
  | Hold the Line | 18 | 5 → 9 % | allies within 3 tiles of the fighter take less damage |
  | Heavy Hand | 27 | 20 → 40 % | a plain blow also strikes the foes beside its target, for that share |
  | Opportunist | 9 | 3 → 7 MP | a critical hit gives MP back |
  | Keen Edge | 18 | 4 → 8 | crit chance |
  | Exploit | 27 | 15 → 35 % | more damage to a foe stunned, frozen, knocked down or rooted |
  | Kindled Mind | 9 | 15 → 35 % | MP regen |
  | Arcane Focus | 18 | 6 → 14 % | the mage's abilities stronger |
  | Frostbite | 27 | 12 → 24 % | more damage to a foe slowed, chilled or frozen |
  | Lifeline | 9 | 5 → 17 % | once a room visit, an ally who would be Downed holds on at that share of max HP (was 1 HP) |
  | Devotion | 18 | 6 → 14 % | heals stronger |
  | Radiance | 27 | 0.4 → 0.8 % a second | in a fight, allies within 3 tiles mend that share of max HP |
  | Old Ways | 9 | +1 → +5 | Spirit Drain stacks higher, and each tick gives 1 MP back |
  | Ancestral Guard | 18 | 8 → 16 % | allies under 30 % HP take less damage |
  | Deep Hex | 27 | 8 → 16 % | foes the shaman hexes take more damage |

  The v1.0 passives came at 20 (Iron Hide +10 %, Opportunist 5 MP, Kindled Mind +25 %, Lifeline 1 HP, Old Ways to 8):
  at 9 they start a little under that and pass it by rank 3–5.
- **The loadout (v1.56):** a member has **up to four abilities in play**; the rest wait in the book and are never cast.
  Set in the Skills tab (*In play: Yes / No* on each ability; `setLoadout`, validated: four at most, its own class's,
  learned). Until a member sets it, the first four of its priority order are in play, so a new ability goes last and waits
  until it's moved up or put in play. Passives don't count against the four.
  - **When the autobattle casts them** (`src/sim/battle.js` `TIER`): an area wants two foes in it (foes stand 2.8
    apart, round whoever they fight: three seldom came), or one while the caster holds 70 % of its MP or more
    (`SPARE_MP`); Fan of Knives and Binding Roots want two always. A member's strikes leave MP for the dearest of the
    v1.55 abilities it has in play (`tierKeep`), and those that spend it on damage wait on the MP kept for heals and guards.
  - **Their MP** is set so they do at least what the strike they take the place of would with it (dearer, the party
    lost 8 % of its damage on the Drowned Choir).
  - Re-aimed as they land (a lane, a fan): foes move in the wind-up.

### 5.2 Crowd control (v1.55)
Six statuses, sim rules (`src/sim/battle.js`, the CC block), each drawn on the foe (`src/render/skillfx.js` auras):

| Status | What it does | On a boss |
|---|---|---|
| **Stun** | a hold: no step, no blow, no shot, no spell; **a wind-up under way is cut** (its blow never lands, its warning goes) | half the time |
| **Freeze** | a hold, in ice; Glacial Tomb strikes as it breaks | half the time |
| **Knockdown** | a hold, and the foe slides 0.6 tiles back | half the time, no slide |
| **Root** | its feet stop; it still strikes what's in reach, and shoots | half the time |
| **Pull** | moved toward a point, no closer than 0.9 tiles to it | not moved |
| **Knockback** | moved away from a point | not moved |
| **Slow** (Frost Nova, Gather) | half its pace **and half its swings**, for the span | half the span (v1.165) |
| **Field** (Caltrops 0.5, Blizzard 0.7) | its pace and swings by the field's share while it stands in it | half as deep: 0.75, 0.85 (v1.165) |

- **The breather:** after a hold ends, the foe can't be held again for 2 s (`CC_IMMUNE`), so a party can't hold a boss
  down: measured in the halls of 15–18, a boss stood held at most 19 % of his fight (`tools/balance/boss.mjs`, "held").
- **Elites** take the full time. A boss's hall mechanic goes on while he's held.
- **What it's worth against a boss** (v1.165, `boss.mjs --off`, every crowd-control skill off, the right party at the hall's
  level, 7 halls 6–45, two healers, 5 seeds each): held 7–22 % of his fight, and without any of it the kill took ±5 s and
  the party ended as healthy (2 losses in 70 off, 1 on). Crowd control doesn't make a boss easy; his numbers do (§10, the
  boss tuning).
- Deterministic: no draws; times in the sim's seconds; a move stops at a wall or the room's edge as a step does.

---

## 6. The party

- **You plus two companions.** The main character is chosen at the start (fighter, rogue or
  mage) and can't be dismissed.
- **Hire** at a town tavern: one sellsword per class (one more if you're Thornwick-born), at
  **half your level, rounded up** (v1.11; it was ±1 of your level), new every in-game day. Each has a Lantern Guild rank and perks (§6.2), a
  signing fee and a dawn wage.
  The tavern's Hire view has two sub-tabs under the Guild's terms and the purse (v1.12,
  docs/tavern-hire-mockup.html): **Your company** (the party with To bench and Retrain, the bench
  with *Into the party*, or *Swap for …* when the party is full) and **Hire** (Ask around, today's
  sellswords). With the party full a hire reads **Add to roster · fee** and joins the bench.
- **Find** story companions in dungeons: rescued captives and quest rewards such as Brannoc
  (fighter) and Wren (rogue). They are free and have a unique trait and a personal quest.
  (M5) Brannoc waits chained in Wickham Keep's second-floor hall and joins once Captain Garrow has
  fallen. You talk to a found companion from their party card; they can be benched, never released.
  Brannoc joins at half your level too: months on a chain (world doc §5 v1.12).
- **Half your level (v1.11).** `hireLevel` in `src/sim/party.js`: max(1, ⌈hero level ÷ 2⌉), so L1–2 → 1,
  L6 → 3, L9 → 5. XP is shared equally, and a lower level needs far less XP to rise, so a new hire
  catches up. A fee and a wage are times the companion's own level, so a fresh hire costs half what
  one at your level would, and costs more as they rise. Measured (`roomlv.mjs --fresh`, fighter hero
  with a rogue and a cleric, no perks):

  | Hero | Fresh hires | Same-level room | Two levels down |
  |---|---|---|---|
  | L3 | L2 | holds (47 waves in 10 min; 48 at level), they reach L3 | — |
  | L6 | L3 | down in 264 s, 13 waves (at level: 34 waves) | holds (41 waves), they reach L4 |
  | L9 | L5 | down in 220 s, 9 waves (at level: 17) | holds (32 waves), they reach L6 |

  At L6, in rooms one level down, fresh hires reach L7 in 40 minutes of play (the hero, L8). From
  level 4 a new companion means a few rooms below your level first. The balance contract (§7.1)
  still measures a party levelled to yours.
- **Bench.** Recruited companions wait at the Thornwick inn and can be swapped in any town.
  Active members share XP equally; the bench earns none (v1.80: it was 50 %; the owner, 2026-11-12, "they should not
  be" levelling): a benched companion levels only on the road, by an expedition (§6.3). The bench holds six; a hire with the
  party full goes straight to it.
  - **Dismiss for good** (2026-10-03, the owner): a sellsword on the bench can be let go at a town
    inn (the party screen). Their wage stops (the bench draws half, every dawn), what they're owed is
    written off, and the gear they wore above Common (Fine, Rare, heirloom) goes into the party bag;
    Commons go with them. If the bag can't take it, nothing happens and it says so. A found
    companion (Brannoc) can't be dismissed (`heroes.js` `release`).
- **Visible gear.** Weapons, shields, helmets and capes are toggleable meshes on the KayKit
  models, so a loot upgrade changes the silhouette.

### 6.1 Heroes: creation, origins and slots
- **Game slots:** up to **3 game slots** (premium: up to **two more** main-character slots, v1.18, §1). Each is its own game: its own world seed, main
  character, party and save.
- **Hero slots:** within a game, the party has **three**: your **main character** plus **two
  companions**.
  - The main character is created once, at New Game.
  - The two companion slots are filled from everyone you've hired or found, and swapped with
    the bench at the inn.
- **Attribute points:** 3 per level for every member (§4.1).
- **Creation** (v1.64: the owner, 2026-11-10, "polish the new player / new game start up"):
  - **class:** fighter, rogue, mage, cleric or shaman, shown as the model you'll play (the in-game figure, not a
    sprite);
  - **look** (v1.65: the owner, 2026-11-10, "Let me customize the face and body type more - player choice and allows for
    NPC variability"): the class's model, and the face and build on it, each part a choice from a list, nothing typed:
    face shape, skin, eyes and their colour, brows, nose, mouth, ears, hair and its colour, a beard, up to two marks (a
    scar, freckles, an earring…), a build (thin, normal, broad, heavy) and a height (short, average, tall); and (v1.79,
    the painted head) its **frame** (strong, or soft: a softer jaw and chin, lashes, coloured lips) and its
    **expression** (calm, smiling, glad, stern, sad, smug, surprised, fierce). Seen live on
    the model as it's chosen. Cosmetic only: no stat reads it, and a height changes how tall the figure stands, not the
    sim's footprint. The choices are the face kit's (`src/sim/appearance.js`, kept in step with
    `tools/actor-lab/faces.js`); the sim refuses any other;
  - **changed later at a temple** (v1.65) for **40 gold**, any member of the company; the same look again is refused;
  - **the helm hidden** (v1.65; the owner: "lets add a hide helm option for players"): a toggle on each member's
    figure in the character window, free and anywhere. The figure goes bareheaded and so does their portrait; the helm
    is still worn and still counts. Saved (v40);
  - **what's equipped is worn** (v1.65; the owner: "characters should show what they have equipped… gear should have
    more variability - color, shimmering/lighting/glowing - that better indicates rarity"): the weapon in the hand, the
    off-hand in the other, the helm on the head (the hair under it), on every member of the company, in play and in the
    preview, the moment it's put on. Its rarity is in its light, never its colour (the owner, 2026-11-10: "gear doesn't
    need to be a different color - rather the gear border in inventory and the rarer an item, there is a faint to
    slightly stronger glow"): a piece in its own colours, common as made, **fine a faint glow, rare a little more,
    heirloom the most, and a slight pulse, with a few faint embers drifting up round whoever wears one**, each of the smith's steps a little more. In the bag each slot's border is
    in the rarity's colour with a glow round it that grows the same way (heirloom's pulsing too), the word on the item's card. **Armour and boots are worn too** (v1.65, the owner: "do the armour and boots on the
    body next"): armour is the body and arms of the kit it's made like (plate the knight's, fur the barbarian's,
    leathers the rogue's, robes the mage's; the cleric's vestments and the shaman's hide in their own cloth), boots the
    legs, so a cleric in plate looks it. What a class may wear is as it was (plate the fighter's and the cleric's, robes
    the mage's: a mage can't put on plate). A class in its own kit looks as it always did. Presentation only: the sim's
    gear is as it was. **The party card's portrait is the member's own** (v1.65, the owner: "do the party card portraits
    next"): their face, hair and build under the helm and armour they wear, rendered as the baked portraits are, the
    baked one shown while they look as their class was made;
  - **each class's gear its own** (v1.65; the owner: "do 1"): the cleric's Chapel Sword, Book of Hours, Chained
    Psalter and a new helm, the **Chapel Coif** (the Grey Sisters' wimple; the Great Helm's numbers, so the balance holds),
    the shaman's Spirit Staff, Antler Rod, Bone Fetish and Hide Cowl each look as they are, not borrowed; an amulet is
    worn at the chest and a charm at the hip; a bow brings a quiver and a crossbow a bolt case; staves are carried
    upright;
  - **the Barbarian sets out as a barbarian** (v1.65): an axe, a targe, a fur hood, fur mail and fur boots, where the
    Knight has the sword, shield, great helm, plate and sabatons. It's even: at level 1 HP 146 and ATK 13 against 140
    and 12, crit 4 % against 5 %, dodge 6 % against 5 %. Measured (`roomlv.mjs --look hero_barbarian`, seed 20260807):
    a lone level-1 hero down in wave 4 (the Knight 4); the right party at 6 holds 18 waves (17); a lone level-6 hero
    down in the first (the first);
  - **the sellswords** each come with a face and build of their own, drawn from who they are (the same sellsword, the
    same face), so no two at the tavern look alike; a found companion (Brannoc, Wren) keeps the face they have, until the
    temple. The townsfolk keep theirs: they're who they are;
  - **the roll** (v1.64): what you were born with, rolled together and re-rolled as often as you like before you go on:
    - **born attributes:** six points over Might, Grit, Finesse and Focus. The class's own numbers are lowered by what
      six points on its recommended build would add (two levels of it, §4.1), so a roll that lands on the build is the
      class table exactly, and every other roll trades one strength for another. They're the hero's for good: a respec
      leaves them, and they don't grow;
    - **a trait:** drawn as a Wick sellsword's perks are (§6.2), from the same perks, so a perk added or changed there is
      one a new hero can be born with: one perk of cost 1, or now and then (one in five) a quirk and one of cost 2. Not the
      ones that are about the hero from outside (bodyguard, the bonds to the hero's origin) or about a wage (thrifty,
      greedy);
    - the roll is the sim's, from the game's seed and the roll's number: the client picks which roll, never what is in
      it, and the server replays it;
    - measured (1,000 rolls a class, level 1): a fighter's HP 126–158 (the table's 140, the rolls' mean 137), ATK
      11.2–14.1 (12), DEF 12.7–17.3 (15.4); a mage's MP 70–85 (80), HP 80–103 (80). Traits: each cost-1 perk 11–17 % of
      rolls, a quirk 20 %, and with it a cost-2 one. The contract with the strongest rolls (`roomlv.mjs --born --trait`):
      a lone level-1 fighter is down in wave 4 (4 on the table), a lone level-6 one in the first, and the right party at
      6 holds 16–17 waves (17).

  - **origin;**
  - **name:** five suggestions at a time drawn from the origin's list (and a die for five more), or your own. A name
    the sim won't take is refused with a reason: profanity, slurs and their obvious spellings round, a name that passes
    itself off as staff or the game (GM, Admin, Moderator, Dev, Emberfall and the like). The rule is the sim's
    (`src/sim/names.js`), checked on the name as cleaned, its letters folded (accents off, doubled letters run
    together), so the same name is refused on every client and in the replay.
- **Notices** (v1.64): a quest taken, done or paid, a Chronicle fragment or a set made whole, a site opened: each
  waits on screen for its ✕, four at most (the oldest let go). A passing line (an objective's count, not enough MP, a
  chest) goes by itself as before.
- **First steps** (v1.64): after Ready, the opening square shows the controls one at a time, each a short card pointing at
  the thing it's about, with Next and Skip: moving (tap, hold, the stick), your hero's windows and what's on them, the
  compass, the quest log, the world map, the main menu, and where the first errand is (Maudry). Once a game slot; the
  menu can show them again. The first time a service window opens (shop, smith, tavern, inn, temple, the board, the
  Guild's coach), a card says what it's for and how it works: docs/first-steps-plan.md.
- **Origins** tie the hero to a faction (world doc §4) and change dialogue:

  | Origin | Faction | Edge |
  |---|---|---|
  | *Thornwick-born* | Maudry Fenn | +1 tavern hireling option |
  | *Redhand deserter* | The Redhand Company | +1 ATK at level 1; bandits may parley |
  | *Ward of the Grey Sisters* | The Grey Sisters | +20 % XP from lore |
  | *Deepdelver-fostered* | The Deepdelvers | −10 % smith upgrade cost |

- The first new game plays the intro, *The Chronicle of the Fall*.
- Details are in [development-plan.md §2.1–§2.3](./development-plan.md).

### 6.2 Sellswords: ranks, wages and perks (v1.9)
**The band (v1.18, the owner's pillar, §1).** A companion's rank, perks and loyalty are worth roughly
**5 % to 25 %** of combat strength:
- a green Hand at about 5 %;
- a Beacon at full loyalty at about 25 %;
- measured as waves held by the same party with that sellsword against a plain Hand of its class
  (`tools/balance/roomlv.mjs --perks`).

Companions are never required: the solo contract (§7.1) holds without them.

**Names (v1.37).** No two in a company share a name (the owner, 2026-10-05: "I have 2 Tobins"). A tavern's sellsword
whose drawn name someone in the company (or earlier on the day's list) already has is offered under the next free
name in their class's list, then any class's (`party.js` `distinctNames`); save v24 renames a later duplicate in an
older company the same way. The hero keeps theirs.


Companions are a choice and a gold sink. What you pay for is a way to play: perks to build a
company around. Canon: world doc §4, *Sellswords and the Guild's ranks*. Code: `sim/companions.js`
(rules), `sim/heroes.js` (commands, the dawn wage), `content/companions.json` (names and lines).

**Ranks.** Every tavern sellsword rolls a Lantern Guild rank. Fee and wage are × its level.

| Rank | Perks | Of the tavern | Fee | Wage a dawn | Point budget |
|---|---|---|---|---|---|
| Wick | 1 | 55 % | 30 × level | 5 × level | 1 |
| Lamp | 2 | 30 % | 90 × level | 12 × level | 3 |
| Lantern | 2 + 1 hidden | 12 % | 250 × level | 25 × level | 4 |
| Beacon | 3 + 1 hidden (one a party aura) | 3 % | 600 × level | 45 × level | 6 |

The UI always shows the rank as a colour and the word.

**Wages.** A wage is paid at every in-game dawn (once an hour of play, §10.1; it was every 24 minutes
before v1.10, the same amount), wherever the company is.
- **Order:** the party is paid first, then the bench at half wage. Each sellsword is paid in full
  or not at all.
- **Unpaid:** the wage is owed, and the sellsword's perks go dark (they still fight) until it's
  paid. Pay what's owed at a tavern (*Settle wages*), or at the next dawn you can afford it.
- **Sizing:** two Lanterns at level 6 cost 300 gold a day, about 750 an hour. A fighting party
  earns about 6,200 an hour at level 6 (`roomlv.mjs`; 9,000 before dropped gold was cut to 70 %,
  2026-10-03), so that's 12–22 % of income, depending on time in town.

**Perks.** There are 32 perks in seven families. Each costs points against the rank's budget; a
quirk costs −1, so it buys one more point. One roll in five carries a quirk. The numbers are in
`sim/companions.js` and the lines in `content/companions.json`.
- **Self (1):** Stubborn +10 % DEF, Hardy +10 % HP, Keen-eyed +3 % CRIT, Light-footed +3 % DODGE,
  Iron-lunged +25 % HP regen, Devout heals +10 %.
- **Fighting (2):**
  - Bodyguard (fighter): takes 20 % of the blows aimed at the hero, within 3 tiles.
  - Skirmisher: +20 % to a foe fighting someone else.
  - Finisher: +15 % to a foe under half health.
  - Last Stand: +20 % under a quarter health.
  - Field Medic: every 12 s, the most hurt ally +5 % max HP.
  - Grave-warden: +15 % to the Ashbound. Redhand-breaker: +15 % to the living. These two make a
    company depend on the site.
- **Ability (2), per class:** Venomous (+2 s), Smoke Artist (+2 s), Long Watch (+2 s), Kindler
  (Firebolt splash 0.3×), Steady Hands (Mend +15 %).
- **Party aura (3):** Drillmaster (everyone attacks 5 % faster), Banner-man (+5 % DEF), Old
  Campaigner (+10 % HP regen in a fight). Only the strongest of a kind counts.
- **Bond (2):** these depend on the hero's origin or the company.
  - Hometown: +8 % DEF if the hero is Thornwick-born.
  - Deserter's Bond: +10 % ATK if the hero is a Redhand deserter.
  - Sister's Ward: heals +15 % if the hero is a Grey Sisters' ward.
  - Delver's Eyes: +10 % ATK from a site's second floor down, if the hero was Deepdelver-fostered.
  - Shield-brother: +10 % DEF beside another fighter.
- **Gold:** Thrifty (1) wage −30 %, Haggler (1) inn and temple −15 %, Scavenger (2) foes drop +10 %
  gold. No perk touches drop rates or XP.
- **Quirk (−1):** Greedy (wage × 1.5, foes +5 % gold), Reckless (+10 % ATK, −10 % DEF), Drinker
  (−5 % ATK unless the company slept at an inn in the last two days).

**Loyalty (0–5).** Bond points rise by 1 for each dawn a sellsword is paid while in the party, and
by 1 for each boss it helps put down. They fall by 2 for each dawn it isn't paid. Loyalty needs
1, 3, 5, 8 and 12 points.
- **Loyalty 3:** reveals a Lantern's or Beacon's hidden perk.
- **Loyalty 5, Sworn:** the wage drops a quarter, and once per room visit the sellsword gets up
  at 30 % from the blow that would have Downed it.

**At the tavern:**
- **Ask around:** a new roster for 10 × level gold, doubling each time the same day.
- **Retrain:** a perk for another of its family that costs no more, for 60 × level × (retrains +
  1). Quirks can't be retrained.
- **Found companions:** Brannoc has no rank, fee or wage; he has his own perks (Bodyguard, Hardy).

**On screen and where it's explained** (2026-10-01):
- **Top bar:** a line under the place name (after the sky dial; v1.35) gives the next dawn's wage bill and the time
  to it, `−300 · dawn 14m`.
  - **Short:** amber with ⚠ when the gold won't cover it.
  - **Owed:** red, `owed N ⚠`, when anyone is owed.
  - **Tap it:** in town it opens the tavern's Hire view; out of town it shows who costs what.
  - **Warning:** two minutes before a dawn you can't pay, one toast.
- **Companion cards:** a tag on the XP line, `◆ 72/d` (the rank's colour), `◆ OWED` or
  `◆ free` (found).
- **Character window:** a **Contract** tab for every companion. It shows:
  - the rank and its line;
  - the wage in the party and on the bench, with its modifiers;
  - what's owed, and the perks (dark while owed);
  - the hidden perk's slot;
  - the loyalty track (3 reveals, 5 Sworn), what's left to the next step, and what earns and
    loses bond;
  - retrains and the next retrain's price.
- **The Guild's terms** (`ui/guildterms.js`, text in `content/companions.json` `terms`): the
  reference card. It opens from the top of the tavern's Hire view and from a Contract tab.
  - **Ranks table:** read from the sim's numbers, with the prices at a new hire's level (half yours).
  - **Sections:** wages, owed, loyalty, Ask around, Retrain, the perk families, found companions.
  - **Before any hire:** its link in the Hire view says wages are paid every dawn.
- **Maudry Fenn:** *"How does the Guild hire?"* in her hub and her hiring talk. It covers the
  ranks, the dawn wage, the unpaid and the Sworn, in her voice (`maudry.ink`).
- **Loading tips:** three, on the dawn wage, the unpaid and the Sworn.

**Old saves (v13):** each tavern hire becomes a Wick, and its old trait becomes the perk it always
claimed to be (the traits did nothing before). They're kept for free, with wages from the next
dawn.

**Balance.** The contract (§7.1) is measured with perk-less hires, as before. Perks were measured
with `roomlv.mjs --perks` on 4 seeds, 300 s, fighter + rogue + cleric in the class kit:

| Perks (rogue / cleric) | L3 same | L6 same | L9 same | L3 +3 | L6 +3 | L9 +3 |
|---|---|---|---|---|---|---|
| none | 22.5 | 15.8 | 13.5 | 9.0, lost 4/4 | 6.8, 4/4 | 1.2, 4/4 |
| Lamp: Finisher, Keen-eyed / Steady Hands, Stubborn | 22.5 | 15.8 | 12.0 | 11.5, 3/4 | 6.2, 4/4 | 2.2, 4/4 |
| Lantern: + Grave-warden / + Hardy | 23.0 | 16.5 | 14.2 | 12.2, 1/4 | 7.2, 4/4 | 3.5, 4/4 |
| Beacon: Drillmaster, Finisher, Grave-warden, Skirmisher / Banner-man, Steady Hands, Field Medic, Hardy | 23.8 | 17.2 | 14.5 | 13.0, 2/4 | 9.5, 3/4 | 3.8, 4/4 |

(Waves held; for the +3 rooms, how many of the 4 runs were lost.)
- **Same level:** a Beacon pair holds about 7–9 % more waves.
- **Three levels up:** from level 6 such a room still beats even a Beacon company.
- **Level 3:** paid perks do make a +3 room winnable, which is what the gold buys.
- **Gate:** `test/companions.test.mjs` keeps the level-9 +3 room a defeat for that Beacon company.

### 6.3 Expeditions: the bench on the road (v1.33)
The owner, 2026-10-04: *"let me send my benched companions on timed adventures to level up and bring some gold and
possibly one looted item back."* At a town's inn, **Expeditions** sends a companion off the bench on the Lantern
Guild's road work (world doc v1.24 §4). Three jobs:

| Job | Time | XP (v1.38: of active play's in that time, `xpRate`) | Gold | A find | Fine / Rare among finds |
|---|---|---|---|---|---|
| A watch on the road | 15 min | 30 % | 4 × level × 15 | 15 % | 25 % / 3 % |
| A day for the Guild | 1 h | 25 % | 4 × level × 60 | 40 % | 30 % / 5 % |
| The long round | 4 h | 20 % | 4 × level × 240 | 85 % | 35 % / 8 % |

(v1.38) XP was a share of their next level (the long round 140 %). With every level 15 % longer than the last, from
about level 17 a long round paid more levels than playing for the same four hours, so it's priced off play instead.

- The time is the game's clock: it runs while you play and through the time away (§12). They come back on their own,
  wherever the company is, and the HUD says what they brought.
- A find is at their level and for their class, rolled on the expedition's own stream (the room drops don't move); into
  the bag, or salvaged for cinders if it's full.
- While out they can't be swapped in, released or retrained; they draw the bench's half wage as usual. Anyone on the
  bench who isn't slain can go, any number at once. Nobody is hurt or lost on the road.
- For scale (v1.38): a level-6 companion's long round pays 26,900 XP (about 1.2 levels at 6) and 5,760 gold over 4
  hours; at level 17 it pays 0.3 of a level, where 4 hours of play at 17 is about 1.3. The road is a slow, safe trickle
  for whoever is waiting, never a rival to playing.
- `src/sim/expeditions.js` (`expeditionSend`; save v22), the Inn's Expeditions view (`src/ui/townmenu.js`).

---

## 7. Progression and the grind

- **Levels 1–30** at launch; (v1.23) the cap rises with each region to **75** (§17). Stats grow per the class tables.
- **XP to the next level (v1.38;** the owner, 2026-10-05: *"Much slower level progression"*, then chose ×1.15 a level
  over ×1.5, which put level 30 ~10 years out). Each level takes **15 % longer to fight through** than the one before,
  from **20 minutes** for level 1 → 2: T(L) = 20 × 1.15^(L − 1) minutes in rooms of your own level. The table
  (`party.js`, three figures) is T(L) × what the right party earns a minute each there (`xpRate`: measured L2 132, L6
  555, L9 862, L12 1,219, L15 1,569; fit 85 L + 1.4 L²; v1.42: × 0.9 at 10 and × 0.84 from 11, as measured when the wave
  stopped growing at 5, so the minutes stay the same). L1→2: 1,730 XP; L10→11: 62,700; L17→18: 291,000; L29→30:
  3,060,000. Hours of fighting to reach a level, at level:

  | Level | 2 | 3 | 5 | 8 | 10 | 15 | 20 | 30 |
  |---|---|---|---|---|---|---|---|---|
  | That level alone | 20 min | 23 min | 30 min | 46 min | 1 h | 2 h | 4.1 h | 16.7 h |
  | From level 1 | 0.3 h | 0.7 h | 1.7 h | 3.7 h | 5.6 h | 13.5 h | 29 h | 126 h |

  (It was 300 × L^1.6, v1.7: level 30 in ~8 h of fighting, a level at 17 in ~20 min; an hour offline in the Sickpools
  took a level-17 company ~3 levels.) Farming rooms below you still pays the room's XP, and kills come faster there;
  the curve, not a level-gap cut, sets the pace. Quests and the board pay what they always did, so they count for less
  of a level. Save v25 keeps every member's level and carries the XP toward their next as the same share of the new.
  (§17's "XP goes linear above 30" waits for M9's rescale: until then the 15 % a level carries on.)
- **Enemy scaling.** Enemy level = the room's level (§3.3), offset by the region base and the
  site tier (+0 to +3). Stats = archetype base × (1 + 0.14 × (level − 1)) (ATK 0.12).
  *Elite*: ×2.5 HP, ×1.3 ATK. *Boss*: ×8 HP plus a signature mechanic.
- **The grind gate.** Progress needs levels, gear and the right party (§7.1). The **renown**
  needed to unlock the next act roughly matches reaching that region's level cap, so progress
  means grinding plus gear, not just story.
### 7.1 Difficulty: levels, gear and the right party (v1.5)

**The contract** (gated by `smoke-test.mjs`; measurements in
[difficulty-pass-1.md](./difficulty-pass-1.md)). Every visit here is one you never walk out of:

| Who | Same-level room | Notes |
|---|---|---|
| A lone hero, levels 1–3, kit at level | Wins the first 3+ waves, goes down by wave 12 | You beat level-1 foes alone but can't farm them. Walk out to recover and go back in. |
| A lone hero, level 4+ | Down within 2 waves | Same-level rooms want company. Rooms well below you are for solo. |
| The right party (tank, damage, healer) in gear at level | Holds 10+ waves, nobody Slain in the first five | The tide climbs to +100 %, then falls back. Holding the top means farming as long as you like. Gated at 3, 6 and 9, and (v1.42, M8) at 12 and 15 too, with the lone hero and the room three up. |
| A party with no healer, level 6+ | Worn down on the first climb, before the top (v1.69: within 7½ minutes, before wave 20; was 5 minutes, when the top was wave 18) | Composition matters. |
| Any party, a room 3 levels up | Defeated | |

**Under the foe's level: none (v1.81).** v1.69 cut every member's ATK and DEF 10 % a level a foe stood above the hero;
the owner dropped it (2026-11-12: *"we are dropping this entirely"*). A foe's own level is the whole of its edge: a room
three up still defeats the right party, later than with the cut (wave 4–12, 107–318 s, over 4–5 waves and 108–160 s), so
the contract's visit for it is 7½ minutes, as the no-healer party's.

**Why companions help:**
- The wave is the room's, the same for a lone hero and a party of three (it had grown with the
  party, so each member faced more foes).
- A kill's XP goes to each living member at 100 % alone, 65 % each for two, 50 % each for three.
  A party clears faster, so each member earns 80 %+ of a lone hero's XP a minute in the same
  room, and can take rooms a lone hero can't.

**Why gear matters:**
- Items grow twice as fast with item level: a + b × ilv + b × (ilv − 1).
- The classes grow that much less per level themselves. A hero in the class kit at their level
  has the stats they had before, and one in gear five levels old is visibly behind.
- An item's stats are re-derived from (base, ilv, rarity) on load, so old loot follows the formula.
- Measured: the right party at level 6 holds a room two up for 9 waves in Fine gear at level,
  6 in its level-1 kit.

**Leaving is the way to farm** (implemented 2026-09-30):
- In a fight the room pill reads *ROOM LV 4 · WAVE 6 · FOES +30%*: the tide, in the open. When it
  falls back from the top, a banner says *The room falls back*.
- A **Step out** button sits above the party cards on the right (`src/ui/stepout.js`). It walks
  the hero to the nearest corridor tile past a doorway (the compass row `step-out`,
  `sim/travel.js`), where the fight ends and the corridor restores the party at 5×.
- The button pulses under 45 % party HP ("the party is low"). If a companion is Downed, it warns
  that leaving makes them Slain.
- Going back in is a fresh visit, with the tide back at the start. Measured: a lone level-1 hero
  who steps out when low clears more waves over four visits than one stubborn visit, and never
  wipes (`test/stepout.test.mjs`).
- **The board says when a job wants company:** a Warden's hall or a Delve floor of room level 4+
  that's no more than a level under yours (`companyFor`, `sim/board.js`). The card shows
  *⚑ Bring company*, and the Journal says *bring company*.

**Class notes:**
- A lone mage lasts longest of the damage classes (8–15 waves at level 1): it kites. So does a
  rogue with a bow (13–17 waves; with a crossbow 4–13; §5 v1.8).
- A lone cleric outlasts everyone (13–21 waves) but earns the least XP a minute.
- Neither farms forever.

- **Renown** per region is earned from quests and bosses, and unlocks chapter quests, the next
  region's road, better tavern hirelings and the smith's upgrade tiers.
- **Endless depth.** Post-game, the Undervaults below the Ember Throne keep descending: +1
  level every two floors, generated floors, a boss hall every fifth floor (v1.173,
  [ember-throne-plan.md](./ember-throne-plan.md) §6), the best depth kept per slot; the online
  leaderboard (§12) is later work. Its way in is the stair down out of the Ember Pit, once the
  Vessel is broken, and its first stair up leads back into the Pit.

---

## 8. Loot

**Rare but valuable.** Every kill drops a little gold, XP and sometimes materials. Gear
drops are events. Deeper rooms raise the gear-drop chance (§3.3).

**Dropped gold is 70 %** (2026-10-03): a kill's gold (its kind's gold × its level) and a chest's
are cut to 70 % (`battle.js` GOLD_DROP), and to 35 % since v1.104 (half). Quest and board rewards, which are paid, are not. Measured
over 300 s with the right party in a same-level room: 312 → 212 gold at level 3, 756 → 517 at 6,
1,224 → 856 at 9; the fight itself is unchanged.

| Slot | Fighter | Rogue | Mage |
|---|---|---|---|
| Weapon | swords, axes, greatswords, great-axes | daggers; hunting bows and yew longbows; hand and heavy crossbows (bows and crossbows shoot, §5) | wands, staves |
| Off-hand | shields | off-hand dagger | tomes |
| Helm | great helm, bear hood | hood | witch hat |
| Armor | plate, fur mail | leathers | robes |
| Boots | sabatons, fur boots | soft boots | slippers |
| Trinket | any class: rings, amulets, charms |||

| Rarity | Source | What it is |
|---|---|---|
| **Common** | shops only | Base stats. |
| **Fine** | 1 % per wave · 3 % per chest (chests are rarer: about one a floor) | Base + 1 random stat affix (from the eight stats). |
| **Rare** | 0.2 % per wave · 1 % per chest · 15 % per boss | Base + 2 affixes + one ability modifier (e.g. *Firebolt pierces*). |
| **Heirloom** | 1 % per boss · guaranteed from hidden sites | Named, fixed stats and a unique effect, plus a line of history (world doc §9). |

- **Chests are a find** (2026-10-01).
  - **How common:** about one a floor, and never none. Each chest the rooms' dressing places is
    kept at 35 %, on its own stream (`world.js` CHEST_KEEP), so the rest of a floor stands as it
    was. A floor left with none (none drawn, or the stairs or pruning took the last) gets one
    against a wall of a fighting room you can walk to (2026-10-03, `placeOneChest`: before, 8 in
    200 Barrows first floors, a quarter of the Sunken Chapel's had none). Measured over game
    floors, per floor (before that fix):
    - the Old Barrows 1.2, the Tithe Mill 1.4 (at least 1), Wickham Keep 1.2;
    - the Sunken Chapel 0.6, where pools crowd some out;
    - it had been about 3.
  - **What's in one:** every chest gives (10 + 5 × room level) × 0.8–1.2 × 0.35 gold (× 0.7 before v1.104), plus wood and
    stone. Its gear chance is 15 % (+5 % a room level; 20 % of that Fine, 7 % Rare); it was
    8.5 %.
  - **Gear an hour holds:** the farm (`loot.mjs`, levels 3 / 6 / 9 × 3 seeds × 3 h) opens 3.8
    chests an hour, not 6.6, and finds 3.72 / 0.97 / 0.13 Common / Fine / Rare an hour, against
    3.40 / 0.92 / 0.17 before.
  - **What it says:** opening one always says what it held. A toast reads *Chest · 32 gold · and
    the Tempered Sword (Fine)!* or *Chest · 32 gold · no gear this time*, and "+32 gold" rises
    off it.
  - **How it looks:** a chest is drawn twice its old size, and an opened one stays where it
    was, lid thrown back, hollow and dark. You can see a room's chest has been had.
  - **Board jobs:** a Retrieve job (open N chests) for 2–3 now takes more than one floor or
    visit.
- **Class-based.** Every item except trinkets has a class. Drops roll 80 % towards classes in
  the active party.
- **Bad-luck protection.** Each boss kill without a Rare adds +3 % to the next roll.
- **The forge** (v1.13, `src/sim/smith.js`; Hale & Daughter's in Thornwick, every town's smith).
  Everything is done in town; an invalid command does nothing, or says why.
  - **Upgrade** (v1.114): +1 to +9, a risk, and a piece of gear from the bag given up as well as the gold and cinders (smith.js
    `upgradeOdds`). The chances of failing and breaking with a Common from another slot at the piece's level:

    | Step to | +1 | +2 | +3 | +4 | +5 | +6 | +7 | +8 | +9 |
    |---|---|---|---|---|---|---|---|---|---|
    | Fails | 2 % | 3 % | 3.5 % | 4 % | 4.5 % | 5 % | 5.5 % | 6 % | 6 % |
    | Breaks | — | — | 0.5 % | 1 % | 1.5 % | 2 % | 2.5 % | 3 % | 4 % |
    | Gold (× item level) | 30 | 60 | 120 | 240 | 480 | 720 | 960 | 1,280 | 1,600 |
    | Cinders ✦ (v1.174) | 2 | 8 | 20 | 35 | 65 | 95 | 135 | 195 | 280 |
    | *v1.114's* | 2 | 5 | 10 | 15 | 25 | 35 | 45 | 60 | 80 |

    (v1.115: at worst 10 % in all, the table above; v1.114's were 10–62 % to fail and up to 33 % to break.) The piece given up multiplies both by its rarity (Common 1, Fine 0.7, Rare 0.45, Heirloom 0.2) and by 0.6 from the same
    slot (v1.115: and 5 % less for each +1 the piece has); ten or more levels under the upgraded piece it gives no help, half at five. A failure to +4 or above drops a step; a
    break loses the piece (never an heirloom's: a failure). Past +5 each step is an eighth of +5's gain (+9 = 1.5× +5).
    *Before v1.114:* +1 to +5, sure, gold and cinders only. Each step adds 8 % to
    the item's **base stats** (not its traits), rounded; the item reads *Tower Shield +2*.

    | Step | to +1 | to +2 | to +3 | to +4 | to +5 | All five |
    |---|---|---|---|---|---|---|
    | Gold (× item level) | 30 | 60 | 120 | 240 | 480 | 930 |
    | Cinders ✦ | 1 | 2 | 4 | 6 | 10 | 23 |
    | Wood and stone, each | — | — | 8 | 12 | 16 | 36 |

    A Deepdelver-fostered hero pays 10 % less gold (§6.1). On a small piece a step's gain can
    round away; the forge says when the next gain shows, and offers no upgrade to a piece that
    gains nothing even at +5 (a level-1 sword's ATK +1). Rounding up instead was measured and
    dropped: a +5 kit at level 3 then held a room three levels up for 300 s (14 waves), against
    §7.1.
  - **Reforge** one trait (affix) of a Fine or better piece into a different kind, rolled fresh
    at the item's level. The roll comes from the item and how often it has been reforged, so it
    is the same for everyone and can't be fished by reloading. The first reforge costs 50 gold ×
    item level and ✦ 3; each later one of the same piece costs double the gold.
  - **Salvage** off-class or outgrown bag items into **cinders** (the upgrade currency, ✦; the
    count sits in the top bar, next to gold): Common 1, Fine 2, Rare 5, Heirloom 12, plus half of the cinders
    any upgrades on it took (v1.174: what was spent on it, failures too; a piece upgraded before, its steps at v1.114's prices). It **costs gold** (v1.107): 50 a Common, 100 a Fine, 250 a Rare, 500 an
    heirloom; without the gold it's refused. *Salvage every plain Common* clears the bag's un-upgraded Commons in
    one tap; a Fine or better piece asks *Sure?* first. Worn gear stays worn.
  - **Cinders also drop** (v1.13): 1 from each elite, 5 from each boss ("+5 ✦" rises off it).
  - **What upgrades are worth** (measured, `roomlv.mjs --up N`: fighter, rogue and cleric in
    gear at level, 300 s). A +5 kit is about one level of power: at level 6 the fighter goes
    HP 226 → 243, ATK 24.3 → 26.3, DEF 31.1 → 37.7. Waves held, plain / +2 / +5:

    | Room | Level 3 | Level 6 | Level 9 |
    |---|---|---|---|
    | Same level | 24 / 24 / 24 held | 17 / 17 / 18 held | 15 held / 14 (beaten at 297 s) / 14 held |
    | Two up | 17 held / — / 18 held | beaten after 9 / — / beaten after 7 | beaten after 5 / — / beaten after 10 |
    | Three up | beaten after 9 / 8 / 9 | beaten after 5 / 6 / 6 | beaten after 2 / 3 / 3 |

    The balance gates (§7.1) hold with any upgrades: a room three levels up still beats the
    right party.
- **The shop** (v1.13; Wendel's Provisions in Thornwick, every town's shop). In town only.
  - **Buy:** four plain Commons a day for the party's classes, at the hero's level the first
    time you're in town that day, 40 gold × item level each. What you buy is gone until dawn.
  - **Sell** a bag item for 6 / 15 / 40 gold × item level (Common / Fine / Rare), +25 % a
    smith's step on it. Heirlooms aren't sold.
  - **Buy back:** the last five things you sold wait, at what they fetched.
  - **No draughts.** The shop sells gear, and one thing besides (§3.4).
  - **The Homeward Scroll** (v1.17), always on the shelf at **300 gold**. Read anywhere out of town, it puts
    the party on the square of the region's town (the nearest town: one a land, v1.132), and it's gone. Read mid-fight, it's walking
    out, as a step-out is; anyone standing reads it, your hero Downed too (v1.153). It also turns up as rare loot beside a drop: (v1.125, a fifth of v1.17's) 0.6 % from a
    chest, 0.8 % from an elite, 3 % from a boss's first fall and 1 % from its later ones, on a stream of its own so the
    gear rolls don't move.
    It sells back for 75, is never worn, upgraded or reforged, and *Salvage every plain Common* leaves it.
    **Every company carries one (v1.30; the owner, 2026-10-04):** a new hero sets out with one in the bag, and a
    save from before is given one, once, as it loads (save v20; left out only if the bag is full with none to
    stack on).
    Scrolls stack in the bag like plain gear.
- **The party bag** has 50 slots (20 until 2026-10-03, the owner). Identical plain items stack in one slot, up to 10: the same
  base, rarity, item level and name, and no affixes, Rare modifier or flavour. A full bag still
  takes an item that fits an existing stack; anything else that drops is salvaged at once for its fee (v1.107), or
  left where it fell if the purse can't cover it.
  Low-level Common metal is *Battered* (it was *Worn*, which read as "equipped").
- **Special sources** (v1.2):
  - **Ember Rifts** (timed weekly dungeons) drop *Kindled* items: Fine or better with a
    Rift-only affix.
  - **Region bosses** (weekly lockout) have heirloom tables and give a guaranteed Rare on
    the first kill each week.
  - **Hidden sites**, revealed by completing a Chronicle set, give a guaranteed Heirloom.
  - **Chapter quests** give a guaranteed Fine.
- **Drop rates:** loot v1 ships generous drop rates so the loop is felt early
  (`gear-and-loot-plan.md`). M5 tunes toward the targets above with a headless farm run:
  about 3 Common, about 1 Fine, and about 1 Rare per 5 hours of active play. Rare and above
  always fits the party's classes.
  (M5, done) Measured with `tools/balance/loot.mjs` over 27 h at levels 3 / 6 / 9: 3.4 Common,
  0.92 Fine and 0.17 Rare an hour. A boss's first fall always drops Fine or better; later falls roll
  for it (15 %), so a repeatable boss like the Standard can't be farmed for Rares.

---

## 9. Quests (generated from the narrative)

**The quest board** in each town offers 3–5 mini-quests, refreshed at dawn (real time) or when
three are completed. **Chapter quests** (the main arc) are pinned on top and gated by renown.

**What they pay in XP (v1.39;** the owner, 2026-10-05, after §7 v1.38's slower curve made a chapter worth ~3 % of a
level, where it had been ~25 %). XP is a **share of a level**, never a fixed number:
- **A quest** pays its share of the level it's written for (`rewards.lv`), or of a member's own if they're under it
  (`quests.js` `questXp`): chapters 35 / 45 / 55 / 55 % (Act I's four), errands and bounties 20–30 %, companions'
  chains 30–45 %, trials 30 %. (v1.49) A quest is written for the level its dungeon asks when it's done, the
  chapter's last objective's: *The Diggers* 6, *An Ember in the Fist* 8, *The Standard* 9, *Fog on the Canal* 12,
  *The Locks* 14, *The Sickpools* 15, *The Bells* 16, *The Rolls* 17, *The Last Office* 18 (a test holds every quest
  to it). Since v1.48 they'd kept the old map's levels and paid 40–56 % of their share. An underlevelled companion catches up; a company far past an old errand gets the errand's worth
  at its own level, not a third of theirs. The bench takes none, as in fights (v1.80).
- **A board job** pays 2 % of a level at the posting's level for each unit of effort, more for skulls (`board.js`
  `BOARD_SHARE`): a fair five-effort job is about a tenth of a level.
- **A Chronicle fragment** pays 5 % of each finder's level (a ward of the Grey Sisters, a fifth more) (`lore.js`).
- Gold is unchanged everywhere.

**Main story and side quests (v1.18).** The two read apart everywhere:
- **Main story:** the chapter quests. In the journal they carry a gold **★ Main story** tag and a gold
  edge and are listed first. The tracker marks them ★. They can't be abandoned.
- **Side quests:** everything else (errands, bounties, trials, companions' chains, board jobs).
  They're tagged **Side quest · Errand** (or Bounty, and so on) in a muted colour, listed after,
  and marked ◆ on the tracker.
- In code: `src/ui/journal.js` `isMain`.
- **Where the story stands (2026-10-03, the owner: "not clear where I find the next step").** With no chapter in
  hand, the Journal's Main story section still says something: the next chapter and who gives it (*Next: The
  Diggers. Talk to Osric Hale in Thornwick*), the level it waits for, or that the act is done (*Act I is done*:
  Act II, the Greywater Fens, opens in a later update). While the story waits, a **Still in the Vale** list names
  what's open: Brannoc in Wickham Keep, the Standard, the Scrag Warren, the Chronicle's missing pages, the Ninth
  Milestone once found, a class trial waiting, the board. Words in `content/story.json`; which apply,
  `src/ui/storystatus.js`. Hedda's *Hens Under the Hill* is open to level 30 (it capped at 8, so a hero past
  Act I never saw it).

**Implemented (v1.4, M4 slice 3).** Thornwick's board hangs in the Tired Mule (Tavern → Quest
board); `src/sim/board.js`, words in `content/board/`. (v1.27, M8) **Each town's board posts its own land's jobs:**
Saltmere's, in the Drowned Eel, sends you to the Fens' open sites a party at your level can take on (never one whose
first rooms are more than two levels up), posted by Pim Rushlight, the Grey Sisters, the eel-men, the ferryman and the
Guild, in the Fens' own words. A posting belongs to the town it went up in; a Fens job's id ends `_fens`.
- **When it refreshes:** twice an in-game day, at **dawn and at dusk**, half an hour of play apart
  (v1.12; it was once a day: every 24 minutes before v1.10, every hour in v1.10–1.11), the first time
  you're in town after it's due. The board says which comes next and when ("new jobs at dusk, in
  12 min · posted at dawn and dusk"), and its list is headed *Posted at dawn* or *Posted at dusk*.
  A dusk posting is new jobs (ids `board_<day>d_…`); a dawn one draws exactly as the one-a-day board
  did.
- **How many jobs:** 3 jobs, or 4 from level 4. The jobs are fixed for the posting at the level you
  had when the board went up.
- **Holding jobs:** at most **3** open at once. They're taken and handed in only at the board.
- **Templates:**
  - **Hold** N waves (3–6);
  - **Retrieve**: open N chests (1–3);
  - **Bounty**: slay N elites (1–2);
  - **Delve**: reach floor F;
  - **Warden**: hold N waves (2–3) in the stairs-down hall of floor F or deeper.

  All five are in the Old Barrows until M5 adds sites. Rescue, Escort and Investigate wait for
  captives, escorts and fragments.
- **No job asks for a place more than two levels above you:** three above defeats you (§ balance).
- **Skulls:** 1 when the place is at or below your level, 2 at one to two levels above.
- **Pay** is on top of the fighting: about half its XP again (12 × level per wave of work) and
  a little more than its gold ((3 + 2 × level) per wave of work), +25 % per skull above one.

A mini-quest is assembled deterministically from (world seed, region, day, guild rank, act
progress):

`giver (faction) + template + target (site / enemy / NPC) + hook (a line from the act tables) + reward`

| Template | Objective | Example |
|---|---|---|
| **Hold** | Survive N waves in a named room | *Warden Hale: "The Redhand have the Tithe Mill again. Burn them out."* |
| **Bounty** | Kill a named elite | *"Old Gutter, a grave rat the size of a dog, is eating the dead in the Barrows."* |
| **Rescue** | Free a captive (sometimes a found companion) | *"My brother went to Wickham Keep with a shovel and a bad idea."* |
| **Retrieve** | Bring back an item or lore fragment | *Sister Ilse: "A ledger from the Sickpools. Don't read it."* |
| **Delve** | Reach floor N of a site | *"Map the Cinderworks down to the fourth level."* |
| **Escort** | An NPC follows you; keep them alive | *"Get this surveyor to the Canal Locks and back."* |
| **Investigate** | Explore X rooms; guaranteed lore fragment | *"Something's lit in the Sunken Chapel at night."* |

- **Narrative coherence.** Hooks, givers and targets come from the current act and region
  tables in the world doc. Act I boards talk about bandits and opened barrows; Act III boards
  talk about the forges.
- **Difficulty** is shown as 1–3 skulls relative to the party's level.
- **Rewards:** gold, XP, renown, and sometimes a guaranteed Fine item or a companion.
- **Beyond the board** (v1.2), the Hero component:
  - **Hero quests:** chapters (the main arc), companion chains and class trials.
  - **NPC errands:** random side quests offered by quest-giver NPCs, from the same templates
    and pre-written hook pools.
  - **Bounties:** from the watch.
  - **Discovery:** places, NPCs met, bosses beaten and **lore fragments** into the Chronicle.
  - **Gating:** by region, town, level window, renown, act, class, origin and flags.
  - **The Journal** (quest log) tracks everything. The tracked quest drives the compass.
  - (v1.40, Act II) Two more objective kinds: **meet** (a word with someone, in a town or in a dungeon: Dace Pike,
    Wren in the Boat Hall, the Kindler at the Locks) and **cages** (full lantern-cages broken in a site). A chest
    objective can name a floor (*the rolls* are on the Abbey's third). A word already had counts on accept, as a
    fallen boss does: a found companion already with you, or a visitor who's gone. The compass leads across lands:
    out of town by the road, out of a dungeon by the stairs, and along the overland to the other land's road.
    Chapters open at the world doc's bands (Act II: 8, 10, 11, 12, 13, 14), one level under the hall each wants.
  - Full spec: [quest-lore-system.md](./quest-lore-system.md).

---

## 10. World and travel

- **Overland map.** A fogged node map per region: towns, sites, landmarks and crossroads
  joined by roads and trails. The region skeleton is hand-authored (world doc §3). Minor
  sites and landmarks are procedural from the seed.
- **Travel** between nodes takes in-game time. Roads carry a 15 % encounter chance (ambushes,
  merchants, shrines, lore) and trails 30 %, but trails are faster. You can camp to regen.
- **The region's trouble, on the map** (v1.7; world doc §3.1 *The road*). Each region shows its
  threat where you travel, not only in its dungeons. In the Vale the dead stand in three ranks across
  the barrows road beside a stopped wagon: walkers get through, wagons don't. Each rank goes when its
  part of the legion is put down (Maudry's errand, Osric's bounty, the Standard), with a HUD line
  when it does; with the last one the road opens, the wagon's gone, and the town says so.
- **Towns are hubs, one per region** (v1.23: Thornwick, Ashgate, Tollhaven, Rookstead, Frosthold, and the
  Lamphall in Solmere; §17; v1.175 Solmere is a city of its own, its services spread through its quarters, §17). Each is the same square in a different region; the size, the edge, the ground and the
  set pieces change ([region-towns-proposal.md](./region-towns-proposal.md)). A region's other stops are
  **waystations**: a tavern with the board and a shrine (Saltmere in the Fens), and (v1.37, the owner: "Saltmere
  needs an inn for party mgt") an inn where the company's bench waits: Saltmere's is the Stilt House. (v1.44, the
  owner: "there should at least be a shop, and small tavern at these way stations… a reason to be there".) Every
  waystation is a **small tavern** (the board, hiring, the Guild's coach), **a shop** (the day's gear and the Homeward
  Scroll, on **shelves of its own**: each town and waystation rolls its own stock, so a stop is worth looking in), an
  inn, a shrine and (v1.95) a forge, round the same square: the same five services as a town. The names and each one's reason to stop are in
  the world doc (§3, *The waystations*); the street plans in
  [town-streets-proposal.md](./town-streets-proposal.md). One town a land (v1.132): v1.130's second town (Kell's Rest) is
  withdrawn, and v1.133 took out its plumbing (the town you're in is the land's own, so the save keeps no `town`, v56).
  - **A walled town** (v1.15). The circuit is a box of curtain and towers.
    - **Material:** Thornwick, a beginning town, has a timber palisade with watchtowers; the later
      regions' towns have stone.
    - **The way in:** the road runs straight across the meadow into the one gate (v1.26: the stream and its bridge
      before it are gone, the owner's call), then a
      cobbled high street runs up to the square.
    - **What's where:** the houses stand inside, against the back walls. The farms and fields stay
      outside.
    - **How tall** (v1.45, the owner: "Inns should be 2 story, homes and shops one story"): the inn is two
      storeys, its rooms upstairs under dormers; a home or a shop is one. The tavern and the temple keep their own
      heights. The back quarters mix four homes (a house, a cottage, a longhouse with two doors, a workshop with its
      trade out under a lean-to), each in its region's dress: limewash and oak with flower boxes in the Vale, reed
      thatch on short piles in the Fens, soot-dark brick and a coal bin in the Reach, snow on every roof and logs
      stacked under the eaves in the Heights.
    - **The town set** (v1.45, [art-critic-pass-14.md](./art-critic-pass-14.md)): a food stall at the square's edge,
      the town's colours either side of the high street inside the gate, lamps down the high street, the inn's table
      out front, a lane well in the back quarter, crates by the smithy, a handcart by the shop, a cart by the gate and
      one at the farm, a trough for the beasts, the Vale's windmill by its north field. None stands on a road or in
      the walk from the square to a door, and every door, a home's too, can be walked to (test/town.test.mjs).
    - **The camera:** on the approach road it leads halfway to the gate, so the gate is in view
      from the moment you arrive.
  - **The square is the home screen.** It is laid out **exactly the same in every town**, so it
    stays familiar like a menu.
    - **Every entrance faces the well.** The camera sees only the two faces of a building toward
      the bottom of the screen, so every service stands up-screen of the well, with its door on
      the face toward it.
    - **The services stand 8+ tiles apart,** and every door is inside the square's frame.

    | Position | Left (door faces right) | Centre | Right (door faces left) |
    |---|---|---|---|
    | Head | | Temple | |
    | Upper | Tavern | Shop | |
    | Front | Smithy (forge open to the well) | Well (the Watch) | Inn, by the high street |

  - **Using services:**
    - When the hero nears the square, the camera settles on that fixed framing and a bar of the
      town's services slides up: five, in a town or a waystation (v1.95; four at a waystation before, v1.44: tavern, shop, inn, temple; three before that).
      Tapping a building or its button opens that service's menu. What a place has no house for is refused by name
      (none now: v1.95).
    - Every service's name plaque stays on screen there, clear of the HUD's buttons. (v1.45, the owner: "Make sure
      the town square menu layout stays for each town".) Each plaque hangs at a set height for its service, not at its
      roof's top, so every walled town's square reads as the same menu, and new art never moves it (`SIGN_TOP` in
      sim/outdoor.js; test/town.test.mjs, and the browser suite measures the drawn plaques in each town).
    - Away from the square, tapping a service building walks you to the square instead.
    - Buildings aren't enterable.
  - **Same shapes, regional tones.** The five service buildings have identical silhouettes and
    positions in every town, so they read like menu icons. Only materials, colour and names
    change with the region:
    - Vale: warm oak and slate.
    - Fens: damp grey-green.
    - Reach: soot and rust tile.
    - Heights: pale limestone and blue slate.

    The ground takes the region's tone too.
  - **The services:**

    | Building | Menu |
    |---|---|
    | **Shop** (provisioner / outfitter) | Buy the day's common gear · Sell · Buy back (no draughts, v1.13) |
    | **Smith** (the forge) | Upgrade (+1…+9, a risk, v1.114) · Reforge a trait · Salvage → cinders |
    | **Tavern** | The Lantern Guild's **quest board** (mini-quests) · Hire companions · **The Guild's coach** (v1.43) · Rumours |
    | **Inn** | Rest (restore HP/MP) · Lodge companions (the bench) · Expeditions (idle) |
    | **Temple** | Heal the Wounded · Blessings · The Chronicle (lore) |
- **The World map and the Guild's coach** (v1.43; [worldmap-travel-proposal.md](./worldmap-travel-proposal.md), the
  owner: "a world map button below the journal button", "use a globe icon"). A 44 px globe sits in the right-hand
  column, 22 px under the Journal. It opens a sheet with two tabs:
  - **The Old Provinces:** the Lantern Guild's wall map, fogged past the lands you can walk. The coach's towns are
    pinned, lit once you've stood in one; "you are here"; a ★ by the town whose land the tracked quest leads to.
  - **The land you're in:** its overland, drawn from the game's own world, with its town, its open sites (a hidden
    one stays off the map until found) and its roads out. A site's card gives its levels, floors and bosses; **Walk
    there** makes the compass's walk (from town: the road out, then on to the site).

  **The Guild's coach** (sim/coach.js) is fast travel between towns:
  - **From** anywhere above ground (v1.142; before, a town's square only): anywhere in a town (the tavern's *The
    Guild's coach* row opens the map), or anywhere on a land's overland; never down a dungeon, mid-fight, on a raid, in
    the Ring or with the hero down. Below ground, the Homeward Scroll is the way home (§8).
  - **To** a town you've stood in, in a land that's open. The first visit is always on foot, so a land's road and its
    trouble are never skipped. The towns reached are saved (`reached`, save v28).
  - **The fare:** 10 gold a day of road, the shortest way on the coach roads (Thornwick–Saltmere a day; each region
    adds its own with its milestone, through the Lamphall). (v1.142) Out on a land, the coach comes to fetch you: a gold
    for every ten tiles from you to the land's town gate, where the roads meet, at least one (`PICKUP_TILES`), so the far
    corners of a 260-tile land cost up to about twenty more. Out there it also takes you in to the land's own town, for
    the fetching alone. A token: the coach is a service, not a cost to plan for.
  - **Solmere** (v1.175, [solmere-plan.md](./solmere-plan.md) §5) is a stop: open with the Reach, reached the first time
    you walk in, the coach set down and taken at **the coach stand** by the Basin (within 6 tiles of it). Its roads are
    Ashgate 1 day, Tollhaven, Rookstead and Frosthold 2, Thornwick 3; a trip from the city counts from it. Every fare
    through Ashgate is as it was; **two drop**, Frosthold to Tollhaven and Frosthold to Rookstead, 6 days by Ashgate and
    4 through Solmere (**60 → 40 gold**). test/coach.test.mjs pins every pair.
  - **At once:** the clock, the weather and the time away don't move; a card says the day on the road while the
    other town comes up. The company travels as it is.
  - Refused by name: down a dungeon, to a shut land, to a town not reached, short of the fare.
- **Each land's overland** (v1.50). A region's overland is its own map, 260 × 260 tiles, north up, laid out by hand on
  its sketch (`tools/worldmap/overlands.mjs`) with the scatter from the seed: its town's walls in small with the gate
  where the town scene's is, its waystations and sites as landmarks, the imperial roads ruled straight with a dead
  beacon-tower every day's march, tracks to the sites, and its own ground.
  - **The Hollow Vale** and **the Greywater Fens** are played.
  - **The Cinder Reach** and **the Pale Heights** are built as previews (`?scene=overland&region=reach|heights`;
    [reach-heights-overlands.md](./reach-heights-overlands.md)). The Reach is ash-dusted scrub with cracked earth and
    rust-red tailings, Ashgate where the Wickham, Kell and Solmere roads meet. The Heights are patchy snow and scree,
    the frozen Sol, the Stair from the Frozen Hospice to the crater's Lip, the crater floored with glass.
  - Until a land opens, its sites have no doors and its roads out are shut, each with a pre-written line, the way the
    canal road waits for Act I.
- **Sites** are the current dungeon levels. Each site has 1–5 floors, a theme and tile variant
  from its region. Each room has a spawn table and a level; corridors and the entrance room
  are safe, and the floor's boss waits in the descent room. Kinds:
  - *Keeps*: flagstone, fewer, larger rooms, human enemies.
  - *Crypts / barrows*: cobble, Ashbound.
  - *Caves*: cavern style.
  - *Imperial works*: rune plates.

### 10.1 Time of day (v1.10)

- **The day.** An in-game day is **an hour of play** (`DAY_S` = 3600 s in `src/sim/heroes.js`; it was
  24 minutes). It has four parts of 15 minutes each, in order: **dawn, day, dusk, night**
  (`partOf` in `src/sim/npcs.js`). The clock is the sim's, so it is deterministic and replays.
- **What runs on it:**
  - Dawn pays the Lantern Guild's wages (§6.2), the same amount a dawn as before, and puts up a
    new board (§9) and a new tavern roster.
  - The temple's free raise is once a day.
  - The townsfolk walk their routines by the part of the day, and Ink reads it as `day_part`.
- **Old saves.** A save from the 24-minute day loads on the same day number at the same time of that
  day (save v15), so nothing kept by the day is lost or paid twice.
- **Night changes nothing in play.** No more foes, no other spawns, no change to any number. Only
  the light and the dial change (below).
- **The light** (`src/render/daylight.js`; measured in `art-critic-pass-5.md`). Town and overland
  are lit by the part of the day; dungeons keep their own light. The sun can't move (the shadows are
  baked at one low angle), so each part changes the light's colour and strength instead:
  - **Dawn:** a rose-gold sun, the windows fading.
  - **Day:** a warm white sun, a neutral sky, dark window glass, lamps low, the baked shadows lifted
    to soft shade.
  - **Dusk:** the game's old look, unchanged.
  - **Night:** cold moonlight at about 45 % of day's brightness, the windows and lamps brighter, and
    the hero's carry light bigger. Moody, but you can still read the ground and the foes.

  Each part blends into the next over two minutes of play, centred on the boundary. The title screen
  is always at dusk.
- **The top bar** (v1.35, 2026-10-05; `docs/hud-mockup.html`, the owner: "The weather icons line can move left, making
  room to shift the mini map and buttons below up", and "account for the shrine buff text"). The ☰, then two lines:
  - **Line 1:** the place name; gold and cinders on the right, ending on the minimap's right edge.
  - **Line 2,** under the name: the sky dial, then the wages. It stops 118 px short of the right edge (it wraps on a
    narrow phone), so nothing of the bar sits over the minimap.
  - **Line 3,** only while lit: Weakened and the shrines' boons as chips (`weakened · 7 min`, `ATK +25% 1:52`,
    `DEF +25% 1:40`), word, amount and time left; tap one for a line on it. (On line 1, two boons had squeezed the
    place name to nothing and run off screen.)
  - **The minimap** hangs 6 px under line 1 (it was 10 px under the whole bar: 22 px higher on a phone), the compass and
    the Journal 8 and 60 px under it; every right edge 12 px in. Measured at 390 × 844: the minimap 270–378 × 36–144,
    the compass 152, the Journal 204 (were 58, 174, 226).
- **The sky dial.** It sits at the start of the bar's line 2 (v1.35; it was under the cinders). A half arc carries the sun from dawn to
  the end of dusk and a crescent moon through the night, and the part's name is always written next to
  it, never colour alone.
  - **Tap it** (44 px or more) for one line: when the next part comes, when dawn comes and the wages
    then.
  - **Room for it:** on a phone the EMBERFALL wordmark leaves the in-game HUD, so line 1 fits: place, gold,
    cinders. Only the place name can shorten, with an ellipsis.
  - **No overlaps:** a browser test checks the dial against everything on screen at four widths, in
    town, on the Vale and in a fight.
- **Weather** (v1.20; the owner, 2026-10-03: "weather cycles … not overly visually intrusive — rain, fog,
  snow … on longer cycles", then "windy day for weather too").
  - **The schedule** (`src/sim/weather.js`) is a pure function of the world's seed, the clock and the
    region, so the same moment always has the same sky. Nothing is saved, nothing draws on a stream, and
    nothing in play reads it.
    - The clock is cut into **spells of 20 minutes** (a third of a day). Each spell is clear, fog, rain,
      snow or wind.
    - In the Vale, about 39 % of spells are clear, 24 % rain, 20 % fog, 9 % wind and 8 % snow.
    - The fens are mistier and sheltered: 33 % fog, 4 % wind.
    - The reach is open and gusty: 17 % wind.
    - The heights are snowy and windswept: 29 % snow, 14 % wind.
    - Fog is likelier in a spell that starts at night or dawn.
    - A spell builds over 3 minutes and fades over 3. Where the next spell is the same weather it runs on,
      so a weather lasts 20, 40 or 60 minutes.
  - **Strength:** 0.55–1 at its height. Outdoors only: the dungeons are underground.
  - **The look** (`src/render/weatherfx.js`): mostly in the light, a little on the screen.
    - **Rain:** the sun dims by up to a third, colour and shadow soften, and sparse fine streaks fall.
    - **Fog:** a veil, thickest toward the top of the screen (the distance) and thin over the party,
      with soft banks drifting through. At night it's a darkening, not a grey wash.
    - **Snow:** a cold, even light and a few slow drifting flakes.
    - **Wind:** the air clears (less of the violet haze). Long, thin gust lines (the owner, v1.21: "longer
      intermittent string like streaks") draw themselves across the screen on the wind and are gone: each is seen
      for half its own 3–6 s cycle, about 4 on screen at once, a median 26 % of the screen's width long (p90
      47 %). They wave gently, brightest at the head. A few leaves still tumble by. The light and contrast are
      otherwise unchanged (+0.4 % and +0.8 % by day).

      ![Wind before (leaves only) and after (gust lines)](img/weather/wind-streaks.jpg)

    Measured at full strength against clear, the change in mean luma and contrast:

    | Weather | Day: luma, contrast | Night: luma, contrast |
    |---|---|---|
    | Rain | −24 %, −21 % | −20 %, −12 % |
    | Fog | +8 %, −29 % | −14 %, −18 % |
    | Snow | −8 %, −9 % | −5 %, −5 % |

    ![The Vale clear, in rain, fog and snow, by day and at night](img/weather/vale-weathers.jpg)
  - **The sound:** rain hisses (synthesised: `audio/engine.js`) and quiets the birds. Wind blows (Flare's
    wind loop) and the birds sing less. Snow brings a softer wind and a hush. Fog only hushes. It's all on
    the ambient slider.
  - **Calls** (v1.21; the owner: "at least 10 sec between each drop", then "same with birds and owls"): a bird
    by day, an owl at dusk and by night, a drip in the dungeons. Each is a single call, never closer than 10 s
    to the last of its kind, and further apart where it's quieter (dusk, weather, town, the mill's dry cellars).
    Measured: birds 12–25 s apart at dawn, the owl 10.5–19 s at night, drips 10.8–15.1 s in the warren.
  - **The weather's icon** (v1.22; the owner, 2026-10-04: "icons only for weather"): a 16 × 14 px icon between
    the dial and the part's word: sunny, partly sunny, fog, rain, snow or wind, and by night a moon (clear) or a
    moon behind a cloud (partly cloudy). The word is never beside it: the dial's tap says it ("Day · dusk in 9 min
    · partly sunny", or "· rain, clearing in 9 min") and so does its screen-reader label. No icon underground.
    - **Sunny or partly sunny:** each clear spell is one or the other by its own hash on the weather stream, the
      same sky for everyone on a seed: about half and half in the Vale, sunnier in the Reach, cloudier in the Fens
      and the Heights. A weather still setting in or clearing (under 0.15) shows partly sunny too. It's the icon
      only: the light and the sim don't read it (`skyAt` in `src/sim/weather.js`, `src/ui/weathericon.js`).

      ![Every icon in the top bar, by day and by night](img/weather/icon-shipped.png)
  - **Dev:** `?dev&weather=rain|fog|snow|wind|clear[:0..1]|sunny|partly` holds a weather (and its icon) for captures.

---


### 10.3 Spawn points on the overland (v1.63)

The owner: *"a MVP of some overlap NPC spawn points that each map should have."* A land's map has fights of its own,
small ones, between its town and its dungeons: something to meet on the road and a reason to walk off it.

- **Two kinds.**
  - **A camp:** a band at a fire, seen before it sees you. They stand at their posts round it, idling, until the party
    comes within **reach** (its aggro radius); then the fight is on.
  - **A nest:** a burrow, its foes out at the hole while it's full (v1.67: it was nothing to see but the burrow), on the
    party when it comes within reach.
- **Its bands.** A spawn point's wave is its band (a camp's kinds and count), or a nest's one or two. No tide: each band
  is the same strength. It fights in an **arena** round it (a circle a few tiles wider than its reach), the way a room
  bounds a dungeon fight: walk out of the arena and the fight is off, the band is back at its posts whole.
- **Cleared, and back.** Its foes pay what they pay anywhere (XP, gold, a wave's chance of a drop). Then it stands
  empty for its **respawn**, **8 s** (v1.66: half as fast as a dungeon room, whose lull is 4 s): stay in the arena and the
  next band comes on then, as a room's next wave does; walk off and it's full again when you're back.
- **Its level is its own,** flat, like a trial site: the Spit's goblins are level 2, the ditch burrow's rats level 1.
  **An elite now and then:** each time it fills, one in four, one of the band is the kind's elite (×2.5 HP, ×1.3 ATK,
  as in a dungeon).
- **Kept.** When each spawn point is next full is saved (save v37), so a reload doesn't fill a camp you just cleared.
- **Errands.** A quest can ask for a spawn point cleared (`camp` objectives, counted on each clear); the compass leads
  there across the land.
- **Not the contract.** §7.1's targets are a room visit you don't walk out of; a spawn point is a low, flat level with no
  tide, so standing at it is a slow grind for a hero of its level and none at all for one past it (XP by level, §4).

| | Where | Band | Level | Elite | Reach · arena | Respawn |
|---|---|---|---|---|---|---|
| **The Spit** (camp) | the Vale's far east, 6 tiles off the east road (v1.67; was past the crossroads, and first the river above the bridge) | three goblins round a fire, Col's cow dead beside it | 2 | 1 in 4 fills | 29 · 33 tiles (v1.69, a fifth less; was 36 · 40, 12 · 16, first 7 · 11) | 8 s (v1.66; was 10 min) |
| **The ditch burrow** (nest) | outside Thornwick's palisade, under the south-west corner tower | one or two grave rats, waiting at the hole (v1.67) | 1 | 1 in 4 fills (Old Gutter's kind) | 14 · 18 tiles (v1.69, a fifth less; was 18 · 22, 10 · 14, first 5 · 9) | 8 s (v1.66; was 5 min) |
| **Garrow's picket** (camp, v1.68) | the hill east of Wickham Keep | three of the Redhand (cutthroat, crossbowman, brute) round a fire under a red banner | 5 | 1 in 4 fills | 21 · 25 tiles (v1.69; was 26 · 30) | 8 s |
| **The old picket** (camp, v1.68) | the river's southern bend, the Vale | three Ashbound legionaries round the Third Legion's standard | 8 | 1 in 4 fills | 21 · 25 tiles (v1.69; was 26 · 30) | 8 s |
| **The spinner beds** (nest, v1.68) | the Fens' reeds, south-west of the Canal Locks | two or three giant spiders and spinners | 11 | 1 in 4 fills | 21 · 25 tiles (v1.69; was 26 · 30) | 8 s |
| **The old stones** (camp, v1.68) | the Fens, north-east of Saltmere | two stone golems in a ring of standing stones | 14 | 1 in 4 fills | 21 · 25 tiles (v1.69; was 26 · 30) | 8 s |
| **The drowned graves** (camp, v1.68) | the Fens, east of the Abbey toward Reedholm | three graveyard wraiths among sunk graves | 17 | 1 in 4 fills | 21 · 25 tiles (v1.69; was 26 · 30) | 8 s |

The table is the sim's own, `src/sim/camps.js` (each land's spawn points, as `outdoor.js` holds its places); the fights
are `battle.js`'s; the errands are Col's *Bramble* and Jory's *The Ditch* (`content/quests/`). Measured, a lone hero
against the Spit (12 fights each): level 1 wins 5, level 2 wins 7, level 3 wins 11, level 4 all 12; the ditch burrow at
level 1, all 12.

Each dresses its own ground (`dress` in the table's file, put down by `outdoor.js`): the Spit its cookfire, the dead
cow beside it, a sacking tent, crates, sacks and bones; the burrow its mound of earth and a few bones. Nothing of it on
a post or a hole. The burrow sits at the south wall's west corner, open ground between it and the camera (which looks from the
south-east), so the fight is in view ([level-design-rules.md](./level-design-rules.md) §1.1), and off every way the
compass walks. Tried and dropped: the north and west walls (the town stood between it and the camera), the south wall's
middle (a grove did), the east wall (the compass's way in from the barrows: the rats stopped every walk to town).

![The Spit at dusk, the goblins at their fire, the dead cow beside it; the ditch burrow at the south wall's west corner](img/world/spawn-points.jpg)

## 11. Economy

| Currency | From | For |
|---|---|---|
| **Gold** | Quests, bounties, selling, chests, foes | Hiring (fee and dawn wages, §6.2), Ask around, Retrain, healing, the inn, shop gear, upgrades |
| **Cinders** (✦) | Salvage, elites (1), bosses (5) | Smith upgrades, reforging a trait |
| **Wood / Stone** | Chests, rocks (existing counters) | High-tier upgrades; future camp or town improvements |
| **Renown** (per region) | Quests, bosses | Unlocks; not spendable |

Shops never sell above Common, so the best gear is always found.

---

## 12. Offline and multiplayer

**Offline-first.** The whole game runs locally with local saves (seed + diffs, as today). No
server is needed to play.

**Fair play (v1.2).** Progress that counts anywhere shared is **verified**:
- The server replays each play session's command log in the same deterministic sim, and only
  that result is stored.
- Edited memory, edited saves, forged items and sped-up clocks don't survive the replay.
- Offline play is unverified until it syncs.

See [development-plan.md §2.13](./development-plan.md).

**Offline grinding (v1.18, the owner's pillars, §1).** Close the game and the party carries on
where you left it, on exactly the online rules. On return, the *same* battle sim fast-forwards
the time away, headless and deterministic, so the result is exact and cheat-checkable.
- **Same as online:**
  - gold, materials, cinders and gear drops at the online rates; XP at a quarter (v1.74 half, v1.107 a quarter:
    a kill pays AWAY_XP of its XP);
  - wages due at dawn as usual.
- **Defeat is possible.** If the room would beat the party, it does, just as it would online: the
  hero goes to the temple and downed companions are slain. Don't leave a party grinding somewhere
  it can't hold.
- **In town, companions are on retainer.** A party left in town (not grinding) pays its companions
  the bench rate, half wage, for the time away, as a retainer rather than a day's hire (§6.2).
- **Windows:**
  - free: up to **4 hours** of offline time counted;
  - premium: **8, 24 or 36 hours**.
  - Time beyond the window isn't counted.
- **In the game (v1.32, 2026-10-04; `src/ui/away.js`, `src/sim/core.js` `away`):** when a game comes back after a
  minute or more (loaded from its slot as play starts, or a tab shown again), a *While you were away…* screen plays the
  time through on the same sim, exactly, with a bar; about 360× real time on a desktop browser (4 hours in about 40 s),
  slower on a phone. **Stop here** ends it early (the rest isn't counted). Then it says what happened: the waves held and
  foes down, gold (wages paid), cinders, each member's XP or levels, what was found or salvaged, a warden or landing, who
  was slain, a beating. Presentation sits the hours out (the bus is quiet: only the sim's own listeners and the screen's
  collector hear) and the autosave is held until it's done, then written at once. Only the free window is in (4 h);
  premium windows wait for accounts (M6). The time away is the page's clock, so it's unverified until a sync replays it.

**Solmere, offline** (v1.175, [solmere-plan.md](./solmere-plan.md) §9). The city is the game's central multiplayer place
in waiting, but this build has no network there: it's the same city for every player and every slot (built from the layout's
data and a seed of its own), walked offline, its crowd stand-ins (C4) that are a pure function of the game's seed and the
slot's clock and grant nothing. Nothing in `src/net/` changes; the online `CityRoom` is its own plan once accounts and the
validator are up (M6). A session in the city replays like any other: it adds nothing to a fight or a reward. The chat
dock's **Here** channel (v1.176, C5) holds what's said round you in the city: the stand-ins' lines, each headed by name,
level and the chip's abbreviations (*Tess Ovington 24 · FTR*) and marked *stand-in*; online it will carry the shard's
players too.

**Multiplayer (future), in order:**
1. **Async.** Undervault depth leaderboards. **Hire a friend's hero:** your main can be posted
   as a hireling snapshot in other players' taverns and earns you gold when hired.
2. **Co-op.** Two or three players each bring their main as the party, in a lockstep
   deterministic sim with the host authoritative.
3. **Arena.** Async party-vs-party autobattles against snapshots.

**Expanded in v1.2:**
- **Shared instances:** town presence and co-op sites.
- **Group raids:** 4–6 players against *Heroic* region bosses.
- **Live PvP arena:** 1v1 and 3v3 party autobattles with seasons.

The servers are authoritative and run the same sim. There's no player trading at first.
Phases and tech are in [development-plan.md §2.12](./development-plan.md) and
[architecture.md §6](./architecture.md).

The fixed-tick, seeded, command-driven sim is exactly what 1–3 need. Command logs plus a seed
reproduce any battle for validation.

---

## 13. UX (portrait, one thumb)

| Screen | Content |
|---|---|
| **Site (iso)** | The current view: virtual stick or tap to move, tap to interact, minimap with room threat. In a room battle: overhead pips, a room-level and wave banner, stance toggle (bottom; no potions, v1.13). Doorways glow as exits. |
| **Party cards** (always) | Bottom of every screen: **you in the centre, up to two companions either side**. Each card has a portrait, level badge, name, class, HP bar, ATK / DEF / CRT / DDG, and level with an XP bar. Empty slots say *hire at a town tavern*. |
| **Town square** | The home screen: the same fixed framing in every town (temple, inn, shop, tavern, smithy) with name plaques; a bottom bar of the five services, shown once you're near the square; each opens a bottom-sheet menu. No minimap here. |
| **Quest board** | Cards: giver portrait, hook line, skulls, rewards. |
| **Party** | Three figures with live 3D previews, gear slots, stats and abilities; drag to reorder formation. |
| **Overland** | A scrolling fogged map with the party token; tap a node to travel. |
| **Chronicle** | Lore fragments by region, and set completion. |
| **Title** (v1.2) | A live dusk vignette of Thornwick; Continue / Party / Settings / Account. |
| **Game slots, Party and Creator** (v1.2) | Up to three games. Each game has three hero slots (main plus two companions), with a bench swap. Creation is a live preview plus steps: class, look, origin, name. |
| **Character window** (v1.2) | Tap a party card. Tabs: Gear · Stats (spend points) · Skills (ranks, auto-cast, stance) · Bag · Info. |
| **Dialogue** (v1.2) | Bottom sheet: portrait, lines, up to 4 choices, quest offer cards. |
| **Journal** (v1.2) | Active · Available · Completed · Chronicle · Discoveries; Track pins the compass. |
| **Solmere** (v1.175, [solmere-plan.md](./solmere-plan.md) §4, §7) | The bar of the five services is up everywhere inside the walls: a service you're at opens at once, one you're not walks you to its door (the button lit, *Walking to the Mint Forge · 14 s* over the bar) and opens there; a tap on the world or the stick ends the walk; a sheet goes when you walk off its door. A signpost (or the compass's *Every place*) lists every place and gate with its quarter and its walk; the places that aren't a service have a small sheet each (the Muster Yard: Party Up; the Exchange: the Bowl's slate, the raid groups, the Wall; the Archive: the Chronicle; the Bowl's office; the Long Quay: Wenna's punt; the coach stand: the coach), the held ones a line. Your companions' cards collapse to two 70 px chips (portrait, class sigil, FTR 30, name, rank in words). A card on the first arrival says the crowd is part stand-ins. **Other heroes** (v1.176, C5): the nearest eight within 14 tiles wear a nameplate (name · level, the sigil chip under it); your own chip (your companions' classes) rides over your head with no name; an emote shows as a one-word chip (*waves*) for two seconds, and a stand-in often waves as you pass. A tap on a hero (figure or plate, ≥ 44 × 68 px) opens its sheet: class and level, company (class, level, rank; a found one by name), worn gear by slot with the rarity's word and colour and +N, *stand-in*; **Invite** (into an open seat of Party Up; the sim checks it at Set out), **Wave**, **Whisper** (refused). A tap on any place's building opens its sheet at its door or walks you there. The minimap is the city's own map round you, the crowd a dot each. |

Everything that matters sits in the lower two-thirds of the screen, within thumb reach.

**Other screens (v1.18, the owner).** Portrait on a phone is the design; the rest adapt rather than stretch:
- **Desktop and tablets** keep things about the phone's size and show more world, instead of blowing 25 tiles up to
  fill the window (a mouse gets a quarter more size, since a desk is viewed from further).
- **The zoom (v1.61)** is the player's, from 67 % to 150 % of the default above (a third and more each way): a
  two-finger pinch on the world (the stick lets go, and no tap fires until both fingers are up), the mouse wheel, or
  Graphics' *Further*, *Default* and *Closer*. Kept per device; the overlay and every tap follow it.
- **A phone on its side** (landscape, under 540 CSS px tall) moves the **party cards into a column on the left**,
  you on top and companions below, compact (one row of stats). Everything else keeps its portrait place: the HUD row
  along the top, the compass and Journal buttons and minimap on the right, the town's service bar and the quest
  tracker along the bottom (right of the column), and the camera centres the hero in the open part of the screen.
  ![Landscape before/after](img/landscape-phone.jpg) (`src/ui/party.js`, `--party-side`; browser test 17)
  - **The notch (2026-10-03, the owner's screenshot).** Sideways, iOS reports the same 47 px inset on both sides,
    though the notch is on one. The page reads which way the phone turned (`src/ui/safearea.js`): the notch's
    side keeps the inset, the other side a plain 16 px, clear of the rounded corner. So with the notch on the
    right, the cards sit 16 px from the left edge, not 55, and the minimap, compass, Journal and Step-out stand
    47 px further in, off the notch. With it on the left, the cards clear it and the right-hand side hugs the edge.
    The card's stats are one row of label-and-value pairs (DDG 18.6 % had run out of the card).
    ![Notch on the right, then on the left (drawn in black)](img/landscape-notch.jpg)

---

## 14. What the prototype already provides

| In the build today | Becomes |
|---|---|
| Headless 20 Hz deterministic sim, seed + diff saves | The battle sim, offline expeditions and the multiplayer basis |
| Themed dungeon levels: rooms, corridors, weathered walls, descent, minimap | Sites and floors; rooms are the battle arenas, corridors the safe paths; post-game Undervaults |
| Six biomes; five tile styles × seven variants (plain, earth, rock, lava, poison, ice, water) | Region looks (world doc §3) |
| Chests, shrines, braziers, stairs | Loot, heals and lore; floor exits |
| Emberlit lighting; hazard pools | Battle readability; terrain tactics |
| 56 px KayKit actors, baked with real normals (knight hero; four Ashbound skeletons) | The class models and enemy families; the lab bakes rogue, mage and human enemies next |

**Needs building:** the combat sim and AI, the stats/class/loot data model, party and UI
screens, towns, the overland map, the quest generator, the Chronicle, expeditions and the
Emberfall rename.

---

## 15. Roadmap

> **v1.2:** the build order is now kept in
> [development-plan.md §3](./development-plan.md). It adds M2.5 Foundations, M3 Heroes,
> M4 Story engine, M5 The Hollow Vale, M6 Accounts and ship, M7 Endgame loops, and (v1.23) M8–M14
> the Old Provinces a region at a time, with multiplayer around them (M10, M15, M16). The table below is the original v1.1 plan,
> kept for history.

| Milestone | Scope | Exit test |
|---|---|---|
| **M1: Battle core** | Stats and formulas, three classes, room battles with respawning waves at fixed room levels, leashing, tap-to-move, abilities, defeat, XP and levels | A solo fighter holds a room of their level indefinitely and can walk out of a bad one |
| **M2: Party and town** | Two companions, Thornwick hub, tavern, smith, shrine, quest board (Hold/Bounty/Rescue/Retrieve), loot v1 | A 15-minute session loop feels complete |
| **M3: The Hollow Vale** | Overland region 1, four sites, Act I, Chronicle v1, balance pass | Levels 1–8 playable end to end |
| **M4: Idle and depth** | Expeditions, upgrades, salvage, Rare/Heirloom, bad-luck protection | A day of play-plus-idle feels rewarding |
| **M5: Fens and Reach** | Acts II–III, new enemies (Cult, beasts), Delve/Escort/Investigate | Levels 8–22 |
| **M6: Heights and Throne** | Act IV, finale, post-game Undervaults | Campaign complete |
| **M7: Multiplayer** | Async (leaderboards, hire friends' heroes), then co-op | — |

**M1 status (battle core, first pass — `src/sim/battle.js`, room levels in `world.js`):**

- **Starting a battle:** stepping into any dungeon room other than the entrance starts one.
- **Waves:** they spawn on reachable tiles at least 9 tiles away and follow §3.3.
- **Your hero** strikes whatever is in reach while you steer, and autobattles when you let go.
- **Companions** hold formation and choose their own targets: the fighter protects you, the
  rogue hunts the weakest foe and the mage keeps its distance.
- **Abilities:** each class has one auto-cast ability: Cleave, Backstab and Firebolt.
- **Movement:** units path around obstacles with a flow field over the room.
- **Focus:** tapping an enemy sets a focus target.
- **Compass travel** (`docs/compass-mockup.html`): a compass under the minimap lists places
  that depend on where you are. Picking one makes the party walk there on its own, along
  corridors where it can. A chip above the party cards shows the destination and steps left;
  it cancels the walk, and so does the stick.

  | Where | Destinations |
  |---|---|
  | Dungeon | Next unexplored room, room at your level, nearest unopened chest or shrine, stairs down (greyed until found), exit |
  | Overland | Town, nearest dungeon, nearest unexplored dungeon, landmarks |
  | Town | Square, nearest dungeon (by the road out), road out |

  A walk that runs into a fight stops so the party can fight. Unless that room is the
  destination, the chip's Resume carries on through it.

  **Journeys** (2026-09-30): a walk only stops for a fight or where it was going, never at a
  scene change. The tracked quest's row, *Nearest dungeon* (in town or on the Vale) and the
  stairs down walk on after each scene change: out of town, across the Vale, into the barrows
  or a floor down, and on to the next unexplored room (or the quest's next place). The road
  out, the town and the exit still end where they say. The stick, a tap and ✕ end a journey
  (`sim/core.js`, `test/journey.test.mjs`).
- **Tap to move** (§3.1): tapping the ground walks the hero there along an A* path (the
  route shown as a gold ring and trail). Tapping a chest, shrine, stairs or growth out of
  reach walks up to it and uses it. The stick cancels the walk at once.
- **Leaving and defeat:** enemies are leashed to their room, so walking out ends the fight.
  A total wipe costs 25 % of your gold and sends you back to town.
- **Regen** grows with the pool (base rate × max ÷ level-1 max), so a lull restores the same
  share of HP at every level.

**Balance:** superseded by the difficulty contract in §7.1 (v1.5, 2026-09-30). The old contract
was "a solo L1 fighter holds a level-1 room for 10 minutes": every room could be farmed forever,
alone, at any level. The before and after numbers are in
[difficulty-pass-1.md](./difficulty-pass-1.md).

**Still to come:** loot drops, bosses, stances, ability slots and hazard terrain.

---

## 16. Open questions

> **v1.2 decisions** ([development-plan.md §6](./development-plan.md)):
> - **#2 Defeat cost:** revised in §3.6.
> - **#3 Quest refresh:** in-game dawn, plus an optional real-time daily bonus.
> - **#4 Hardcore:** opt-in, later.
> - **#6 Rename:** at M2.5.

1. **Manual moment?** Keep battles fully auto, or add one "rally" button per room visit (a charged
   party ability) for a small skill expression?
2. **Defeat cost.** Is 25 % of carried gold plus Wounded companions the right sting for a
   grind game where you choose how long to stay?
3. **Quest refresh.** Real-time dawn refresh (encourages daily return) vs play-based refresh
   only?
4. **Hardcore mode** with permadeath, as an opt-in?
5. **Monetization** (if any): cosmetics and expedition slots only. Never sell power or loot.
6. **Rename timing:** switch the build from EMBERHOLD to EMBERFALL now, or at M2?
7. **Room-level pacing.** Is +1 level every two rooms and +3 per floor the right slope, and
   should a floor's rooms hold a fixed range regardless of layout?

---

## 17. The Old Provinces (v1.23)

The owner's decisions of 2026-10-04 ([world-map-proposal.md](./world-map-proposal.md),
[region-towns-proposal.md](./region-towns-proposal.md); canon in world doc v1.20). Each rule lands with its milestone
(development plan §3); until then the shipped rules stand.

**The map and the cap.**
- (v1.48) **Emberfall runs 1–18** (the Vale 1–9, the Fens 10–18) and **the Reach opens at 19**: one dungeon a band of
  three (§3). With bands of three the cap at 75 is 25 dungeons in all; later maps take about five each, and more
  maps (islands off the coast) can carry the bands past 75.
- **Six regions to level 75**, five bands of 15: Emberfall 1–15 (the Vale 1–8, the Fens 8–15), the Reach 15–30, the
  Tidemark 30–45, the Greenwood 45–60, the Heights and the Throne 60–75. Solmere opens at 15.
- **One gate:** each region opens at the previous region's finale. Renown opens side content and Solmere's embassies.
- **One full town per region**, the player's base, with the same square; waystations elsewhere. Decided: large and
  walled (Ashgate, Tollhaven, the Lamphall); small and open (Rookstead, Frosthold, Saltmere); Thornwick as built.

**Numbers, before any band past 30.**
- **XP goes linear above 30**, about 26 minutes of fighting a level, so the late bands don't swell. (v1.38: superseded for
  now by §7's 15 % a level, the owner's call; M9 revisits the bands past 30 with the stat rescale.)
- **Stats compound, from integer tables** (deterministic, like `XP_TABLE`): today's linear growth makes one level
  stop mattering above 30 (a room three up is +41 % HP at L6, +15 % at L30, +9 % at L60). The room premium is capped.
- **The smoke contract** (§7.1) extends to levels 15, 30, 45, 60 and 75.
- **One ground-hazard system**, with the party's AI stepping out of it (burning patches, the Abbess's water, slag).
  - (v1.36, M8.6; `src/sim/hazards.js`) **Implemented.** A hazard is ground you can walk, at a cost: a **patch** (a
    disc with a lifetime) or a hall's **flooded edge** (every floor tile within N of its walls). A party member
    standing in one moves at half speed (the hero when you steer, too) and recovers from a blow at 0.7 the rate.
    The party's AI steps out to the nearest open ground before it does anything else, then goes back to its fight:
    always out of a patch (it's short, and the foe follows), and into the flood only to reach what it's fighting.
    Foes walk through it. A hazard goes with the boss that raised it, or when you walk out.
- **The Fens' bosses** (v1.36, M8.6; world doc v1.27; one a hall, each with one mechanic, `battle.js` BOSSES):

  | Hall | Boss | Mechanic |
  |---|---|---|
  | Toadking's Mound, floor 2, the Boat Hall (floor 3 from v1.48 to v1.102) | **The Toadking** | *Mud*: every 9 s, a patch (radius 1.8, 6 s) under each of the party standing. (v1.83) His gulper, Dumpling, and a fowler at his side |
  | The Drowned Abbey, floor 1, his cell off the cloister (v1.102; the floor's hall before) | **Brother Teague** | *The Cage*: his lantern-cage (35 % of his HP) stands at his side; while it's lit he mends 2.5 % of his HP a second and takes half damage. Breaking it frees its soul (a lamp and a soul, as a cage does) |
  | The Drowned Abbey, floor 1's hall, the Choir (v1.102; floor 2 before) | **The Drowned Choir** | *Vespers*: two cantors sing with it; while one stands, every drowned foe in the hall (the Choir too) mends 2 % of its HP a second, and every 12 s with fewer than two singing another stands up |
  | The Drowned Abbey, floor 2, the chapter-house (v1.102; floor 3 before) | **The Abbess Below** | *The Bells*: every 12 s a bell, and the water comes in from the walls, 12 % of the way to the hall's middle a bell (to 4 bells: about three quarters of the floor); her choir-lamp breaks with her (12 souls, once; 312 before v1.104), and the water goes down |

  Measured (`tools/balance/boss.mjs`, fighter + rogue + cleric in their kit at the hall's level, seeds 20260807 / 777 /
  4242): the Toadking (11) falls 3 of 3 in 53–56 s, the party's lowest 68–80 %; Teague (13) 58–64 s, 73–81 %; the
  Choir (14) 78–99 s, 72–76 %; the Abbess (15) 63–79 s, 71–75 % (and to a party a level under, 67–83 s). The Vale's
  bosses, for the same measure: 57–107 s, 43–74 %.
  Their heirlooms: *The Last Tooth*, *Teague's Name*, *Vespers* and *The Last Office* (items.js HEIRLOOMS). Teague
  falls once (a story boss); the others come back each visit. The Canal Locks and the Sickpools keep a boss-less hall
  until Act II gives them one. (v1.48: the Sickpools are the Locks' third floor now, and the Vatwarden holds its hall; v1.102: its second.)
- **The two bosses of v1.48** (one dungeon a level, §3; world doc v1.32):

  | Hall | Boss | Mechanic |
  |---|---|---|
  | The Old Barrows, floor 3 (3) | **The Quartermaster** of the Third Legion | *Issue* (v1.54): every 10 s the last of his ranks to fall stands up whole where it fell, re-armed from his racks; with none down, the most hurt living one (not himself) is made whole. One he stood up pays nothing again. Put him down first, or the hall never thins |
  | The Canal Locks, floor 2, Vat Seven (15; floor 3 before v1.102) | **The Vatwarden**, the Cult's overseer at the vats | *Sluice*: every 11 s he opens the vat's sluice, and a strip of sick water (a ground hazard, §17 above) runs across the hall through the party for 6 s |

  The Fens' four keep their mechanics at their new halls: the Toadking on the Mound's second floor (12; v1.102, its
  third before), Teague in his cell off the cloister (17), the Choir in the first floor's hall (17) and the Abbess in the
  second's (18) (v1.102; the Abbey's three halls before, 16, 17 and 18). Old Skarn drums in Wickham Keep's bailey (4), the Standard
  holds the Sunken Chapel's last hall (9).

  Measured (`tools/balance/boss.mjs <site> <lv> 1,2,3 --floor N`: fighter, rogue and cleric at the hall's level, three
  seeds; the time he falls, and the party's lowest HP):

  | Boss (hall level) | Falls in | Lowest HP |
  |---|---|---|
  | The Quartermaster (3) | 60–67 s (v1.54, six seeds; was 50–54) | 73–83 % (a party a level under: 73–92 s, 21–78 %, downed in two of three) |
  | Old Skarn (4) | 70–79 s | 55–75 % (five seeds) |
  | Captain Garrow (6) | 56–62 s | 58–67 % |
  | The Robed Stranger (8) | 55–58 s | 75–76 % |
  | The Standard (9) | 81–88 s | 67–78 % |
  | The Toadking (12) | 54–62 s | 69–78 % |
  | The Vatwarden (15) | 64–71 s | 71–77 % |
  | Brother Teague (16) | 57–63 s | 73–76 % |
  | The Drowned Choir (17) | 76–123 s | 69–72 % (five seeds) |
  | The Abbess Below (18) | 76–87 s | 65–73 % |

- **Singers and the drummed hold their ground (v1.48, repairing v1.47).** Doubling every shooter's reach (v1.47, §5)
  broke two boss fights: the Drowned Choir's singers (*Vespers*) and the goblins Old Skarn drums up stood back at the
  new reach, out of the party's, and the hall never thinned. The Choir at 14 went from 3 of 3 won (64–75 s) to 0 of 3;
  Skarn at 5 from 3 of 3 to 1 of 3. Now:
  - **a singer holds within 3 tiles of the Choir** (`battle.js` `STALL_R`) and shoots from there, so the party
    reaches the singers while it fights her;
  - **a drummed foe that shoots closes to half its reach** before it shoots, so the goblins Skarn calls come to the
    fight.

  After: the Choir at 17 wins 5 of 5 (76–123 s, lowest 69–72 %), Skarn at 4 wins 5 of 5 (70–79 s, lowest 55–75 %).

**Skills.**
- **A skill every three levels (v1.56, §5.1, the ladder; it supersedes one new active per region at 18, 33, 48 and 63,
  each a choice of one of two, and a second passive at 40):** every third a passive, nothing to choose between. Laid out
  to 27; the regions past the Fens carry it on, and a passive never touches gold.
- **The loadout (v1.56):** four abilities in play from the start; the rest wait in the book.
- **A free respec** at any temple.
- Every skill states its **autocast test**; there's one "can't drop below 1 HP" effect in the game (the cleric's
  *Lifeline*). The **Healer** class is deferred.

**Lamps and the count.**
- **A lamp** is a site's set piece in its last room, with the list of foes tied to it. While its keeper stands it
  can't be struck; once broken, every foe on its list lies down. One sim rule, reusing "break what shields him".
- **Cages:** a Cult harvester's or buyer's lantern-cage frees one soul when broken.
- **The count:** the Chronicle keeps **lamps broken** (cages included) and **souls freed** (each cage, each soul a
  broken lamp held; v1.119: no longer each Ashbound put down, which ran it to 170–560 an hour of fighting). Two durable integers on the game slot, added to only by sim rules, with
  a save bump; a migration credits saves that already broke the Standard. Later a leaderboard, **the Freed**,
  written only by the replay validator.
- (v1.28, M8 slice 5) **Implemented:** `src/sim/lamps.js`. The Standard's lamp breaks with him (240 souls, the Third
  Legion's muster; v1.104: 16, its colour party), and the bound still standing in his hall lie down, freed: no XP or coin for those. A harvester's
  cage falls where it does, underfoot; a tap breaks it. The count heads the Chronicle; save v19.
- (v1.35, 2026-10-05; the owner: "Lantern cages drop way too often", "elite harvesters only, and characters should
  automatically pick up after a few seconds when not in combat") **Only an elite harvester** (a band's every fifth
  wave) drops a cage (world doc v1.26): measured over 20 minutes of a level party farming (the same waves and foes
  before and after), the Sickpools went from 1.95 cages a wave (258 an hour) to 0.18 (24), and the Drowned Abbey from
  2.50 (270) to 0.19 (21). And **the party
  picks it up**: after 3 s with no foe standing (out of a fight, or in a room's lull), the member standing nearest
  breaks every cage within 14 tiles of the hero (the same lamp and soul as a tap; `lamps.js` CAGE_PICKUP_S, CAGE_REACH).

**Solmere.**
- **The city** (v1.175; [solmere-plan.md](./solmere-plan.md), the layout `src/sim/solmere.js`, the rules `src/sim/city.js`,
  the scene `city`, built by `outdoor.js` buildCity). A walled city 300 × 290 tiles (87,000 tiles²: 3.09 × the
  proposal's, 8.5 × Thornwick's) on the Mere's south shore, the empire's grid of flagged streets between its blocks. Its
  **quarters**, each one job: **the Basin** in the middle (the Dry Basin, the Muster Yard, the coach stand: where companies
  meet; no service), **the Beacon quarter** (the Lamphall, the tavern, under the Great Beacon; the Signal Office), **the
  Palace quarter** (the Palace Rooms, the inn; the breach and the Long Quay to Wenna Pike's punt), **the Mint** (the Mint
  Forge, the smith; the Exchange, the Old Treasury), **the Canal quarter** (the Guild's Chandlery, the shop), **the Archive
  quarter** (the Grey Sisters' Hospice, the temple; the Grand Archive, the Bowl's office), **the Aqueduct quarter**
  (Aqueduct Street, the Clans' Close) and the empty quarters. The held places (the Treasury, the Signal Office, Aqueduct
  Street, the four embassies) stand there and wait for their own systems.
  - **Getting there:** each land's road into Solmere comes in at its own gate (the Reach's at the Quarry Gate, the
    Greenwood's the Tithe Gate, the Heights' the Sol Gate, the Tidemark's the imperial arch), open with the Reach; each gate
    on out is its land's road, shut while the land is, saying so; the Canal Gate to Saltmere is shut (*Another day.*). The
    coach sets you down at the coach stand by the Basin (§10). Standing in the city makes it a coach stop. The land you came
    in from stays your land: the Homeward Scroll works in the city and takes you home to its town.
  - **The services are spread** (the owner): each in a quarter of its own, 60+ tiles apart, 10 to 15 s' walk from the Basin
    (12–17 s by the streets), and **a service's business is taken within 6 tiles of its door** (the tavern's board, hiring,
    asking around, retraining and wages; the temple's respec, new look and raising; the inn's rest, bench, swap, release
    and expeditions; the shop; the forge's upgrade and reforge; the coach at the coach stand). Out of reach it's refused
    with where the place is (*The Mint Forge is in the Mint*). Only in Solmere: every other town takes them anywhere in it,
    as before. The shop's day and the board's postings don't hang on where you stand. A place's sheet opens on a `visit`
    (the sim checks you're at its door); the compass lists the Basin, the five services, the Muster Yard, the Exchange,
    the coach stand, the Long Quay and each gate (greyed while its land is shut), nearest first, and walks you there.
  - **The Lamphall** keeps a city-wide board: the jobs of the open land whose dungeons' band holds the hero's level (a hero
    at 25 sees the Reach's), and its own sellswords.
  - **No fights:** no spawn points, camps, road events or rooms inside the walls.
  - **Companions hidden:** only the hero is seen in the city. The companions stay in the party and the save, held on the
    hero's tile, still; at every way out they fall in beside the hero again. Hiring, the bench and wages work as in a town.
  - **Getting about** (solmere-plan.md step C3): the bar walks you to a far service and opens it at its door, the signposts
    list every place with its walk, and the other places have sheets of their own (§13, *Solmere*).
- **The Bowl:** async company against company first; server-picked opponents, one try a pairing a day, your own
  account's companies never in your pool, levels evened by bracket (15–29, 30–44, 45–59, 60–75), crowd control
  halved against companies, written rivals offline. It pays **marks of the Bowl** from verified bouts only (a
  daily cap); the heirloom shop's stock is defined later, and nothing in it outdoes a boss heirloom of its level.
  (v1.85, built for now with written rivals, src/sim/bowl.js, rivals.js: from the menu at level 6, brackets from 6–11,
  the hero alone or the company, blows ×0.5 and healing ×0.75 between companies, the daily ladder and tourney; see the
  header and docs/bowl-arena-proposal.md §9. v1.88: two ladders, Team and Individual, each its own rating and day's
  tourney, entered by a bout and paid by place; new faces for gold; proposal §13.)
- **The Mere Tower:** no XP; gold and cinders each wave; **+6 % a wave, compounding**, from a table; a new kind of
  foe every tenth wave; a landing every tenth (leave there and keep everything; beaten, keep what you'd won to the
  last landing). **Always playable offline**, the same sim; a climb counts once its replay is verified. **The Wall**
  counts the highest wave held in a live, verified, timed climb (the flame clock), per bracket and per season, seeded
  per season, written only by the validator. Each tenth-landing warden drops its heirloom the first time a company
  beats it, once per game slot per bracket, at the bracket's top item level, for a class in the party.
  *Tower-found* pieces (the Kindled pool) replace a room's Fine roll, no stronger than a Rare.
  **In the game (v1.31, 2026-10-04; `src/sim/tower.js`, `src/ui/tower.js`), ahead of Solmere:** Wenna Pike's punt at the
  end of a jetty off Saltmere's boardwalk takes a company out from **level 12** (world doc v1.23). The Tower's first
  floor is a landing and the stair hall; in the hall:
  - every wave is a **level-9 room's** × the table (1.06 per wave, compounding): at 12, a company in its kit was beaten
    by wave 6 (as in any room of 12 before the 9–15 tuning); at 9 it makes the first landing and is held near wave 18;
  - the ten waves of a block are one kind (the Ashbound, the Redhand, the goblins, the Toadking's men, the chapel's,
    the lock-cult, the diggers, the harvest, the drowned, round again), and the tenth is a **warden's** (the Doorward,
    the Mudlark, the Bellringer, the Lensman, the Hush, the Twins, the Tower Hound, the Gatherer, the Watcher, the Star
    Room), with an escort of its block; a warden calls, drums or kindles as the bosses do, and its first fall pays a
    boss's drop; (v1.34) its **heirloom** (world doc v1.25: the Doorward's Visor … the Star-Cut, a helm, boots, an
    off-hand, a weapon, armour or a trinket, three fixed affixes at 1.1×) drops the first time it falls in each
    bracket of the hero's level (12–14, then the GDD's 15–29, 30–44, 45–59, 60–75), at the bracket's top item level,
    made for a class in the party (the first base of its slot that class can use; save v23);
  - **no XP**; each wave cleared puts **120 gold × the table** and **a cinder** in the **satchel**, a warden five
    cinders more; the satchel and the climb show on the room pill;
  - at each **landing** the satchel is banked and the hall waits: **Climb on**, or **Home with Wenna** (back to the
    jetty, everything kept). Walking out mid-climb, reading a scroll, or being beaten loses what's in the satchel; a
    beating there costs no quarter of your gold;
  - the climb is saved (v21) and carries on at its wave after a load; the company's highest wave and landing are kept
    (its own Wall until the validator writes the real one; the flame clock, brackets and Tower-found pieces come with it).
  The jetty, a warden and a landing: `docs/img/mere-tower.jpg`. (2026-10-05) The jetty ends under Wenna's ferry stage,
  its sign a plaque with a › that a tap walks you to, as the compass's row does (`docs/img/mere-tower-way.jpg`).
  The wardens are baked at the bosses' 73 px, each its own look (2026-10-05; `docs/img/wardens.jpg`, `docs/fens-critic-pass.md`).
- **The Great Beacon:** a finite Guild site, two landings opening with each region from the Reach, its lamp-room
  after the Throne (★ *Let Them Go Dark*).

---

## 18. Raids (v1.97)

The owner, 2026-11-14: *"Propose a party up and raid system.. higher chance of rewards but limited number per day. Just
the main character.. looking for groups to party up with 2 others. Can invite random or friends list. Can specify what
class you want filled. Can select which dungeon you want to tackle. All players can move freely but if a joined
companion decides not to move themself then they follow the party leader just like regular play."* The proposal and its
mockup: [party-up-raids-proposal.md](./party-up-raids-proposal.md). The owner's decisions on it: *"3 per hero, when set
out, dungeon as is, no penalty for loss, start with what we have, use the term Raid"*.

**Stage 1 (built): offline, with stand-ins.** Raids with other players wait for accounts and a server (the proposal's
stages 2–3). Until then the two other seats are filled by **stand-ins**: AI heroes at your level, built as the Bowl's
rivals are (`rivals.js` makeRival, the Seasoned grade: class kit at their level +1, half their skill ranks), named from
a list of made-up players. They follow you and fight on their own, as companions do. What they find isn't yours.

- **Setting out** (☰ → **Party Up**, anywhere out of a fight, not in the Bowl): pick a **band dungeon** your hero reaches
  (its base level; its land open, its way in found), and what each of the two open **seats wants**, Any or a class. An
  Any rounds the three out: a healer if there's none, then a front line, then a striker. The **lobby** shows the two the
  Guild finds (the very two the raid will field), then **Set out**. Only your hero goes: the company waits where it was
  (wages run as ever: the dawn pays it as if it were in the party) and is back as it was when the raid ends.
- **Three a hero a game day**, spent on setting out (the Bowl's game day: an hour of play). Leaving early or losing
  doesn't give it back.
- **The run: the dungeon as it is** (its own rooms, levels, foes and bosses), with an end:
  - **every foe has twice the HP and hits 15 % harder** than the same foe out of a raid (v1.108), its bosses and their
    escorts too (`modes.js` raid foeHp 2, foeAtk 1.15);
  - a fighting room holds **ten waves** (six until v1.108), the tide climbing to **+100 % at the tenth** (+1/9 a wave,
    v1.109, as a room out of a raid climbs to +100 % over its twenty; v1.108's +5 % a wave stopped at +45 %, and before
    that +10 % to +50 % at the sixth), then it's **won**: quiet for the run;
  - a floor's **gate** drops when the room before it is won (not 20 waves), for the run only: the slot's gates are as
    they were;
  - a floor's boss is always home (not away after a fall), and doesn't count for the story (`state.bosses`, quests and
    the Chronicle are untouched); nor do the lanterns: a raid's cages, slain dead and a lamp-keeper's fall free their souls
    in the fight but add nothing to the count, and the Standard's lamp, when he ends a Sunken Chapel raid, isn't broken in
    your story (`lamps.js`; docs/shared-play-rules.md §3.5); nobody met in a dungeon stands in a raid's;
  - the band's boss, in the last floor's hall, **ends it, won**.
- **A loss costs nothing** (the owner): a wipe ends the run with no gold lost, nobody Weakened or Fallen (a raid never
  makes anyone Fallen), and you keep what you found. Leaving by the way out, or reading a Homeward Scroll, ends it too.
  You come back where you set out, your hero's HP and MP as they were then.
- **Better odds** (`loot.js` DROP raid*): about three times the farm's gear a wave and from an elite, a chest's gear
  35 % + 5 % a level (Fine or better 40 % of it), a floor's boss Fine or better every time with a Rare one in four;
  everything rolled for **your hero's class** (or a trinket). XP and gold from kills × 1.25 (stand-ins take their share
  of a kill's XP, as companions do, but gain none).
- **The coffer** at a won raid's end, yours: 50 gold × the band's top level, 10 cinders, and one piece for your class: an
  heirloom of the dungeon's own bosses that you don't already hold 3 % of the time, Rare 27 % (+5 % for each coffer since
  your last Rare), else Fine (`raid.js` cofferOf: its own stream, so a reload can't fish it).
- **The stand-ins aren't yours** (the owner, 2026-11-14: *"Raid members should not have access to my inventory, no gear
  swapping or indicating gear upgrades possible"*): a stand-in's tab on the character sheet shows their kit and stats read
  only (Gear and Stats; no bag, no Skills, no Unequip, no helm toggle, no points to spend); your bag never offers them a
  piece (no *Give to*), nothing is flagged an upgrade for them (no ▲ on their cards or in the bag, no *Upgrade for …* on a
  find: `loot.js` bestFor passes them over), and their cards show no unspent points. The sim refuses any command naming
  one (core.js).
- **Saves:** a save made on a raid is the world and the company you set out from (a reload ends the run; it's still
  spent). The record, `raid` (the day's count, coffers since a Rare, raids won), is save v48.
- **On screen:** the wave pill reads *RAID · ROOM LV n · WAVE w/6*, *ROOM WON* or the boss's name; the room's banner says
  how many waves to hold; the run's end is a card: **Your coffer** (its piece, its rarity in words, the gold and
  cinders) and *Back to …*, or *The raid is lost* / *You left the raid* and *Continue*.
- **Code:** `src/sim/raid.js` (rules, stand-ins, coffer), `core.js` (raidOut, leaveRaid, the pocket trip, the snapshot),
  `battle.js` (raidRun: the ten waves, the room won, no Fallen, a wipe without cost), `loot.js` (raid odds, `own`),
  `src/ui/partyup.js`, `tools/balance/raid.mjs`, `test/raid.test.mjs`.

**Measured** (`tools/balance/raid.mjs`, six seeds each, a fighter hero with Any + Any, the hero and stand-ins at the same
level and grade, resting between rooms as a player does):

| Dungeon | At the band's top | Median run | Gear a run found, before its coffer | At the band's middle |
|---|---|---|---|---|
| The Old Barrows (1–3) | won 5 / 6 | 6.5 min | 1.3 Common, 1.0 Fine, 0 Rare | won 3 / 6 |
| Wickham Keep (4–6) | won 3 / 6 (a rogue with a fighter and a cleric: 6 / 6) | 7.3 min | 1.2 C, 1.3 F, 0.5 R | won 2 / 6 |
| The Sunken Chapel (7–9) | won 5 / 6 | 9.9 min | 1.2 C, 2.0 F, 0.3 R | won 4 / 6 |
| Toadking's Mound (10–12) | won 6 / 6 | 21.9 min | 2.7 C, 2.2 F, 0.3 R | won 4 / 6 |
| The Canal Locks (13–15) | won 6 / 6 | 19.5 min | 2.8 C, 2.3 F, 0.2 R | won 6 / 6 |
| The Drowned Abbey (16–18) | won 6 / 6 | 10.1 min | 1.2 C, 3.7 F, 0.3 R | won 4 / 6 |

Against the farm's hour (§8: 3.4 Common, 0.92 Fine, 0.17 Rare), a raid finds one to four hours' worth of Fine and Rare
gear in 6–22 minutes, before its coffer: the *higher chance of rewards* the owner asked for. Three a game day (an hour of
play) puts that at about three to ten times the farm's rate while the day's three last; the knobs are `RAID` in
`raid.js` and `DROP` raid* in `loot.js`. Wickham Keep is the hard one with a fighter leading (Old Skarn's hall); a
company of the contract's shape wins it every time, so asking the seats for the right classes pays.

**Two floors at most** (v1.101, the owner: "Raid dungeon no more than 2 floors like our overall dungeon rules"): a raid
runs a dungeon's last two floors (`raid.js` `RAID.floors`, `raidFloors`), so on the Fens' three-floor dungeons it sets out
on the second floor's stair, and that stair's way up leaves the raid. The rows above for the Mound, the Locks and the Abbey
were measured on all three floors; on two: won the same (6, 6 and 6 of 6 at the top), in 15.4, 13.6 and 5.8 minutes, finding
1.8 C, 1.8 F, 0–0.2 R and 0.5 C, 2.2 F, 0.3 R before the coffer ([fens-dungeons-audit.md](./fens-dungeons-audit.md) §3).

**Kept as they are** (the owner, 2026-11-14, v1.100): the daily three is what holds a raid's richness in bounds; looked
at again with stage 3's real days.

### 18.1 Raids with other players: the rules (v1.100, for stage 3)

Decided by the owner, 2026-11-14 ([shared-play-rules.md](./shared-play-rules.md) §8), for when the seats are filled by
players:

- **Walking out** of a live raid ends it for you, and forfeits your coffer. Your seat follows the leader under the AI for
  the rest of the run.
- **Dropping out** (the app closed, the signal gone): your seat goes to AI follow. Back before the run ends, you're your
  hero again and the coffer is yours at the end. **Never back: no coffer, and nothing that drops after you went.** Loot is
  rolled for each player there when it drops, so a seat on AI follow rolls none.
- **Lanterns and souls** are never counted in a raid (nor in an event): a raid isn't your world's story.
- **No board job** asks you to take part in an event.
- **The first event** is a region boss on one land, in a set-piece arena (the Bowl's Sand the pattern), with the stage 3
  server.

Every kind of play's rules are one table in the sim (`src/sim/modes.js`, architecture A22): what a raid writes to the
story and the count, what a wipe costs, who can be Fallen, the waves, the tide, the pay and the loot.

## 19. The Kingstone: the region boss (v1.105, v1.106)

The owner, 2026-11-15: *"Propose a reguon boss feature, on a timer 3x per day.. huge, tells on attack to avoid, not to
comples, high hp. Join with my party, up to 4 other partys join? Think about future multiplayer reqs"*; on the proposal
([region-boss-proposal.md](./region-boss-proposal.md)): *"Ok go with your proposal, except world boss at the top of each
hour for now (24x)"*. So every recommendation of its §9 as proposed (the Kingstone at the Fens' old stones, level sync to
the region's top, the pay and tiers of its §4, AI companies offline, back up after 8 s at no cost), with **a window every
hour** rather than three a day. The proposal's stages 1 and 2 are built; the server (its stage 3) waits for stage 3's.

**19.1 The window.** The first 15 minutes of every hour, by the device's clock (the sim keeps none: `src/ui/ring.js`
reads it and the command carries the window's id, `2026-11-15T14`, and the seconds it has left). From ten to the hour a
line under the top bar counts down (*The Kingstone stands at 15:00 · 7:12*) with a toast as it starts to stir; in the
window, *The Kingstone stands · 11:03 left*. Shown to a hero of the band (level 10 up). Offline play is unverified (as
raids' three a day are); online the window will be the server's.

**19.2 In, in the map** (v1.106, the owner: *"Can we spawn the region boss directly in the map?"*). The UI tells the sim
a window is on as it opens (`ringOpen`: its id and the seconds it has left; the sim remembers it, runtime only). While it
lasts, and until you've stood in it, **the Kingstone stands at the old stones' middle** in the Fens' own map
(`camps.js` fens_stones, in the Fens' north-east corner, a dry clearing of 32 tiles round them: v1.110), in place of their golems, their reach ringed in ember. **Walking into
their reach** (21 tiles) starts its fight there, as any spawn point's does: the stones' arena (25 tiles) is its ground,
and out of it mid-fight is walking out on it (no pay). Nothing starts under level 10 (said once a window). A window is
spent on walking in, once a hero; after it, or once it's stood in, the golems are back. (v1.105 took the company to a
Ring of its own, a pocket trip as the Bowl's, by an *Enter the Ring* button; gone.)

**19.3 Level sync.** Everyone fights at **18**, the Fens' top: each member's level is set to 18 on the way in (HP and MP
full), and given back as it was (with the HP and MP it came in with) at the end, before the pay, so XP lands on the
hero's own level. The build can't be changed in it (points, ranks, respec, restyle, resting). A save made mid-fight is
the map at the company's own levels (the window still spent).

**19.4 The companies.** Yours, and as many as the window's draw says (one to four: `ring.js` windowDraw, the window's own
stream, the same for anyone in that hour), walking in at 6, 14, 22 and 30 s, each a Bowl company at level 18 of the
Seasoned grade (`rivals.js` makeCompany), each following its own leader on the member AI, fighting beside yours
(`battle.js` ring.all; offline, an AI company is a list of members in the fight, not a party of the sim: `parties[]`,
the proposal's §7.1, is for the server stage). A company can come in until the Kingstone is under 25 %; its HP steps up
for each, and never down.

**19.5 The Kingstone.** The golem at four times a man (twice the golem's model, striding twice as far a step), level
18, its body 2.4 tiles across (you fight round its feet: units are pushed out of it, and a blow reaches across it). HP:
115 × the room's HP at its level, × the head count's step:

| Companies | 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|
| HP × | 1.0 | 1.85 | 4.0 | 5.0 | 6.5 |

Every hit of its is **a tell**, a shape on the ground filling from nothing to its edge while it winds up, landing on
whoever is still in it (none of it on whoever isn't) as **70 % of max HP** (v1.106, the owner: *"Hits from the region
boss should take my level 15 char down to about 30% health, the second if im not healed enough should knock me out"*):
one hit leaves a hero at 30 %, a second before a heal Downs them. Its share of max HP isn't thinned by the guards' shares
(Hold the Line, Ancestral Guard, the Spirit Totem: with them the second came in at a third, the 70 % undone); an Arcane
Ward still soaks it, and a cleric's Lifeline, once a fight, still catches the blow that would Down.

| Tell | When | Shape, wind-up | Lands | Avoid by |
|---|---|---|---|---|
| **Slam** (v1.106: its plain blow) | every 4 s (3 cracked), at whoever's nearest within 6 past its body | a circle, radius 2.4, **1.3 s** | 70 % of max HP | stepping out |
| **Stamp** | every 7 s (5 cracked), at the biggest knot of fighters | a circle, radius 3.5, **2.0 s** | 70 % | stepping out |
| **Sweep** | every 12 s (9 cracked), at the nearest | a 120° fan from its middle, 9 tiles past its body, **2.0 s** | 70 %, and thrown 3 tiles | getting behind or beside it |
| **Stones fall** | every 30 s, and at 75 %, 50 % and 25 % | 6–10 circles (10–14 cracked), radius 2.5, half on fighters, **2.4 s** | 70 % | the clear between them |

One wind-up at a time (the stones aside: they come from the sky). **How it moves** (v1.106, the owner: *"he moved janky
and stayed in 1 spot"*; [kingstone-critic-pass.md](./kingstone-critic-pass.md)): every 6 s it picks a mark, the thick of
whoever it can't reach (the healers and the bows hanging back; when everyone's at its feet, the thick of them), and walks
to it at a giant's pace (1.5 tiles a second) once it has turned to face it, keeping 3 tiles off the stones' edge; it
turns at most 86° a second, plants its feet for a stamp or a sweep (a slam it throws on the move), and its heavy swing
lands with each tell (the sweep its backhand; it stamps as the stones are called).

**At half it cracks** (a toast says so): only the stamp, the sweep and the stones come faster, as above. The AI sees a
tell after 0.4–0.9 s (by member) and steps out to open ground (`hazards.js` openGround: not into another tell, nor into
the Kingstone), and holds there until it lands; the hero on autobattle a little later, 0.8 s. Your hero is yours to move:
a tap or the stick, as anywhere. (The stamp was 1.6 s and radius 4 as proposed: from its middle a member after its look
couldn't clear it, and most were caught; 2.0 and 3.5 let a quick one out.)

**19.6 No wipe.** Nobody is Fallen; a Downed member gets up at the stones' edge after **8 s**, whole, at no cost (the party
cards and the bar say when). The fight ends when it falls (*won*) or the window's time runs out (*lost*).

**19.7 Tiers and pay.** Each member's part is kept: damage dealt, healing done (× 1.5) and time standing. The tier is the
**company's** (its members' parts together, so the fighter who holds it and the cleric who heals count as the one who
hits) against the Ring's average company: **Gold** 1.15× or more, **Silver** 0.8×, else **Bronze**, the hero there a
minute at least (else nothing). Lost on time: Bronze for anyone there a minute, no more. Walked out: nothing.

| Tier | XP (each in the party, a share of their next level) | Gold (× the hero's own level) | Cinders | Item (yours) |
|---|---|---|---|---|
| Bronze | 10 % | 60 | 5 | |
| Silver | 20 % | 120 | 10 | a Fine |
| Gold | 30 % | 200 | 20 | a Fine, 30 % Rare; 4 % *the Kingstone's Ember* (a charm, once a hero) |

Paid by the event at its end (not dropped: v1.104's halving isn't this), its draws its own (the window's and the hero's).
Nothing pays in the fight: no XP, coin or loot from its blows; no lanterns or souls; no quest, board or story counts
(`modes.js` event row); boons off.

**19.8 On screen.** In its fight a bar under the top bar: its HP (a mark at half), *cracked*, the window's time, the
companies in it (*3 of 5*), and *down: up at the edge in 5 s*; toasts as a company comes in (by its player's name, as the
Bowl's board shows them), as it cracks, as stones fall. The tells drawn on the ground in the warnings' red, filling as
they wind, white as they land (Luminati, `world.js`). The end card: how it ended, the tier (its word beside its colour),
the pay, your hero's part, and the companies ranked by their share; **Leave**. **The old stones on the maps** (the owner: *"Add a map marker for the stones and the event"*): a ring on the
minimap and a pin on the World map's Fens tab and its World tab (by Saltmere, once the Fens are open), pale between
windows, warm with *the Kingstone at 15:00* in the last ten minutes before one, and orange and pulsing with *the Kingstone
stands* while a window is open and you haven't stood in it. Its card says when it stands next (or how long is left), the
levels, and **Walk there**: to just outside the stones' reach on your side (a step on, and you're in its fight). The
fight's arena is ringed on the ground as a spawn point's is, the stones' reach in ember while it stands.

![The Kingstone in the Fens' map at 430 px (v1.106): it stands at the old stones in a window, their reach ringed in ember; its sweep's fan; its slam told under the fighter](img/ring/kingstone-map.jpg)

**19.9 Measured** (v1.106, in the map, 70 % hits; `tools/balance/regionboss.mjs`: the right party in starter kit at 18,
the window's draw picked for the head count; piloted: the hero moved out of a tell after a 0.5 s look; autobattle: left
alone; blind: nobody steps out, the AI companies included):

| Companies | Piloted (3 seeds) | Autobattle (2) | Blind (2) |
|---|---|---|---|
| 2 | won 3/3 · 5.8 min · 0.7 downs a run | won 2/2 · 5.8 min · 0 | won 2/2 · 9.2 min · 58 downs a run |
| 3 | won 3/3 · 6.3 min · 0.7 | won 2/2 · 6.1 min · 0.5 | |
| 4 | won 3/3 · 6.2 min · 0.7 | won 2/2 · 6.1 min · 0.5 | |
| 5 | won 3/3 · 5.8 min · 0 | won 2/2 · 5.7 min · 0.5 | won 2/2 · 6.9 min · 10.5 downs a run |

(v1.105, in its own Ring, the hits 45–70 %: piloted 5.7–6.1 min, no downs; blind 7.2–7.5 min, 10–33 downs.) 5–7 minutes
at every head count; a company that dodges is down once a fight or not at all (the cleric's heals between hits); one that
never moves is down over and over, the fight running long (two companies: 9 minutes), but never wiped. A level-15 party
synced up (its kit a level-15 kit): won in 5.8–6.3 minutes, Silver, one down in four runs. The tiers: Silver for your right
party at every head count now. The pay at Silver for a level-18 hero: 2,160 gold, 20 % of a level each, 10 cinders and a
Fine: once an hour at most.

**19.10 Code.** `src/sim/ring.js` (the rules and numbers: windows, draws, HP steps, tiers, pay, the record), `battle.js`
(startRing, ringArrive, ringTells, ringTick, ringOver, endRing; the AI's eye for tells in memberTurn), `hazards.js`
(inTell, tellAt), `core.js` (ringOpen, ringHeld, ringReach, ringIn, the sync and the pay, the snapshot), `battle.js`
kingTurn (its walk and turn) and idleCamps (it standing at the stones), `modes.js` (the event row), `items.js` (*the
Kingstone's Ember*), `src/ui/ring.js`, `src/render/renderer.js` (the stones' ember ring, its stride), `tools/render3d/world.js`
(the tells), `tools/balance/regionboss.mjs`, `test/ring.test.mjs`. Save v51 (`ring`: the windows paid, the last 48; won; best).

**19.11 The First Pilgrim** (v1.147; world doc §10.2 v1.67; the look: [art-critic-pass-pilgrim.md](./art-critic-pass-pilgrim.md)). The Pale Heights' region boss: the pilgrim who found the Ember
and looked too long, his head one great eye with its light behind it, ringed in black glass, the ice grown out of his back.
- **When and where.** Half past every hour for 15 minutes (`ring.js` PILGRIM, offset 1800, as Furnace Nine), the window's id
  `…T14:30p` (Furnace Nine's `…T14:30`: `ringForId`). At half past both are open; the UI tells the sim the one for the land
  you stand in. He stands at the head of the Pilgrims' Stair under the Lip (`heights_lip`, reach 21, arena 25), where
  frozen pilgrims kneel between windows (the Ashbound's warriors and a mage, 72). The Heights are a land since v1.148
  (once *Quota* is done, or the Developer panel's Open every land); `?dev&ring=pilgrim` holds a window.
- **Numbers.** Level 75, from 61 (the Heights' band). HP steps 1 / 1.85 / 3.3 / 3.9 / 4.6 a head count, the Kingstone's slam,
  stamp, sweep and falling stones (*the Lip sheds its glass*).
- **The gaze.** First at 5 s, then every 10 s (7 cracked), when he isn't winding another blow: two beams, one to each of
  the two furthest members of all the companies, each a lane from his feet 16 tiles on (plus his body) and 1.8 wide
  (`hazards.js` inTell's lane). Told for 1.8 s (he stands and looks: his cast), then 70 % of max HP to whoever's in it. A
  member at a walk clears half a lane in under half the wind; the AI steps out as for any tell (`openGround`).
- **Pay.** The Kingstone's table at the hero's own level; Gold's 4 % heirloom is *First Light* (a ring: crit, ATK, MP,
  *"It was beautiful. That was the trouble."*).
- **Measured** (`regionboss.mjs --boss first_pilgrim`, autobattle at 75, 2 seeds a head count): 2 companies won 2/2 in 7.8
  min, 3 in 7.3, 4 in 7.7, 5 in 5.9, no downs (Furnace Nine at 30, the same runs: 5.1 / 9.1 / 7.8 / 5.0 min, 0–1 downs).
- **Code.** `ring.js` PILGRIM (and `suffixOf`'s tag), `battle.js` ringTells (the gaze), `hazards.js` (the lane), `camps.js`
  `heights_lip`, `items.js` *First Light*, `src/ui/ring.js` (three bosses), `test/pilgrim.test.mjs`.

