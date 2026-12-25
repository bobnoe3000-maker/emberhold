# AGENTS.md — working in Emberfall

Guidance for coding agents and people working in this repo. It's short on purpose; the
detail lives in the docs it points to. If something here conflicts with a doc, the doc
listed as plan of record in [`docs/README.md`](docs/README.md) wins. Fix this file when
that happens.

## Read first

| Order | Doc | What it is |
|---|---|---|
| 1 | [`docs/architecture.md`](docs/architecture.md) | Layers, module map, stack decisions (A1–A11) |
| 2 | [`docs/development-plan.md`](docs/development-plan.md) | What we're building, and in what order |
| 3 | [`docs/emberfall-gdd.md`](docs/emberfall-gdd.md) | The rules and numbers |
| 3 | [`docs/emberfall-world.md`](docs/emberfall-world.md) | Canon: names, history, factions |
| 4 | [`docs/quest-lore-system.md`](docs/quest-lore-system.md) | Quests, lore, NPCs, dialogue |
| 4 | [`docs/luminati-port-plan.md`](docs/luminati-port-plan.md), [`docs/luminati-only-cleanup.md`](docs/luminati-only-cleanup.md) | The renderer: Luminati draws the world (A21); [`docs/emberlit-tdd.md`](docs/emberlit-tdd.md) for the overlay, taps and the effects' light it still runs on |
| 4 | [`tools/actor-lab/README.md`](tools/actor-lab/README.md) | Bakes |

## Commands

```bash
npm ci                                    # once: dev tooling only (the game itself has no build)
npm run serve                             # open http://localhost:8080 (ES modules need a server)
#   ?slot=1|2|3 (game slot)  ?scene=town|overland|dungeon|city (preview: starts fresh, never saves; city: Solmere, docs/solmere-plan.md)
#   ?world=off|on (localhost only, kept for the tab: no world drawn, an empty painter in Luminati's place; the browser suite's flow checks run so, its world checks ask for &world=on: docs/luminati-only-cleanup.md step 4)
#   ?landmarks=doors|all|sprites (which of the kit's pieces, tools/actor-lab/buildkit.js, stand in 3D, every region's since docs/buildings-art-pass.md; default: the owner's choice, every one but Thornwick's palisade seen from inside the town, docs/vale-landmarks-proposal.md §8; doors the three dungeon doors alone; all every piece; sprites all as baked cards, as before)
#   ?stairs=plain (a dungeon floor's stairs as they were before their arches; the default since GDD v1.57: the way up three tiles wide, an arch over each way, its inner edge glowing: docs/dungeon-stairs-proposal.md)
#   ?walls=plain (a dungeon's walls as level boxes, as before their ragged tops; the default since GDD v1.98: the back walls stepping up and down, piers with candles, rubble on the tops, the near walls broken down low: docs/walls-ruin-spike.md)
#   ?figures=sprites (the people as their atlas sprites, as before they were models: docs/dungeon-kit-proposal.md §9.6)
#   ?faces=mesh (the faces as their 3D parts, as before the painted head: GDD v1.79, docs/painted-faces-spike.md)
#   ?headshadow=1 (the figures' heads in the shadow pass, as the painted head first shipped: docs/painted-faces-spike.md)
#   ?chest=plain (the chests' look: the default since 2026-11-12 the owner's gold, honey oak under gold bands and a gold lock; plain the dark oak and iron as before, for a before: render/gsprite.js CHEST_LOOK)
#   ?look=aaa|<part,…>|classic (on or off for this page; else as the menu's Developer → Prototypes → AAA look left it on this device, render3d/settings.js lookPart) (a PROTOTYPE, off by default, presentation only: the picture redrawn, docs/aaa-look-proposal.md: light, ground, water, figures, deep (what a dungeon is cut out of, in place of the void), land, fx (every class skill in the lit world) and life (capes, weight, wind; it turns ?motion=arpg on unless ?motion=classic); each part alone by its name; tools/render3d/look/, flags.js)
#   ?look=light (a PROTOTYPE, off by default: the AAA look's light, tools/render3d/look/light.js; any of the look's parts by name, aaa all of them, classic none; the captures take it by --query look=light) and with it &key=luminati (its outdoor key left where Luminati's sun and moon stand) &ao=0 (Quality high's contact shade off)
#   ?look=land (a PROTOTYPE, off by default, in ?look=aaa: the mountains as broken rock, not terraces, the wind's one gust through trees, tufts, turf and grain, each broadleaf its own crown: src/render3d/massifland.js, tools/render3d/look/massif.js, wind.js, trees.js)
#   ?look=figures (a PROTOTYPE, off by default, in ?look=aaa: the people's (tools/render3d/look/figures.js: their material, their value against their ground, what stands at their feet, how they show through a wall), and with it &taper=0 (their waists and weapons as they were))
#   ?motion=arpg|classic (on or off for this page; else as the menu's Developer → Prototypes → Action-RPG motion left it on this device, render3d/settings.js motionArpg) (a PROTOTYPE, off by default: the models posed as an action RPG's, presentation only: continuous facing and lean, crossfades, swings time-warped onto the sim's blow, flinches, a shove that comes back, falls thrown by the killing blow, the slain left lying, stances and aims; phase 2: each family's own shove, lean and flinch, the trails and glints from the model's own hand, the company rolling out of a tell, townsfolk turning their heads to the hero, a creature's flinch and fall mirrored by the blow's side; src/render/motion.js, docs/arpg-motion-proposal.md)
#   ?rules=arpg|classic (on or off for this page; else as the menu's Developer → Prototypes → Action-RPG rules (sim) left it on this device, render3d/settings.js rulesArpg) (a PROTOTYPE, off by default: the sim's Action-RPG rules, src/sim/arpg.js, handed to the sim as its 'arpg' command as the slot loads and kept in the slot, save v62: the stick cuts the hero's wind-up, plants him for a swing at what he's steered toward, he swings as he arrives; foes take attack tokens, flank, keep a ranged band, wake as a pack and stagger; docs/arpg-motion-proposal.md §7 phases 3 and 4)
#   ?notitle (skip the splash, loading screen and title and play at once; tests and captures)
#   ?region=vale|fens|reach|tidemark|greenwood|heights|dream (dream: a PROTOTYPE, the Lampdream's Stillhome with ?scene=overland, reached by nothing in play: docs/dream-region-proposal.md)  ?site=barrows|wickham_keep|sunken_chapel|proving_pens|ninth_milestone|toadking_mound|canal_locks|drowned_abbey|root_granary (parked: the greenwood kit)|pilgrims_stair|praetory (parked: the pass, frostkeep)|glass_keep (parked: the palace kit, Highmarch's old second floor)|… (with ?scene=dungeon; sim/sites.js)
#   ?dev (localhost only: globalThis.__sim)
#   ?dev&standins=N (localhost, in Solmere: the stand-ins held at N for every part of the day, for figperf: docs/solmere-plan.md §10, §13d)
#   ?dev&seed=N (localhost, with ?scene=: a fresh world on that seed, a generated floor's other draws: docs/art-critic-pass-stone.md)
#   ?dev&slow=8 (slow motion) · ?dev&manual (you drive frames: globalThis.__frame(ms)) · ?dev&tod=dawn|day|dusk|night|0..1 (hold the light)
#   ?dev&ring=on|furnace|pilgrim (localhost: the Kingstone's window held open, Furnace Nine's or the First Pilgrim's: ui/ring.js; GDD §19, §19.11)
#   ?dev&scene=stage&show=icons|faces[&match=…]: the art review, every item icon and every portrait and window figure as the UI shows them (docs/art-review.md)
#   ?dev&scene=stage&show=cast[&cast=party,town,foes,bosses,vermin,all|<actor>,…&clip=idle|walk|attack|…&t=s|at=0..1&dir=0..7&per=12&page=N&site=…&floor=N&room=big|entrance|<part>]: the Stage on Luminati, the cast lined up in a real dungeon room, each at a clip, the sim held still (src/dev/stage.js, docs/art-review.md)
#   ?dev&scene=stage&show=fx[&skill=id,…|cls=mage&lv=15&with=fighter,cleric&site=…&floor=N&room=…]: the Stage's live effects, a real fight with only those skills in play, the party kept standing, MP full (no skill: a plain fight)
#     …&foes=firebeetle,golem (a room of those kinds alone; the Lampdream's dreads too: wickwife,sheeted,hush,opendoor, &boss=the_last_word, a PROTOTYPE) · &boss=rat_king (that boss in the floor's hall) · &quiet=1 (the party's skills off: the default with foes/boss)
npm run check                             # everything CI runs except browsers:
#   typecheck (tsc, JSDoc; files opt in with // @ts-check) · lint (incl. sim determinism rules)
#   content (JSON Schema + Ink compile) · test (node:test) · smoke (SMOKE_OK + RENDER_SMOKE_OK)
ARPG=1 node smoke-test.mjs               # the difficulty contract's lines with the Action-RPG rules on (a PROTOTYPE, src/sim/arpg.js); the replay's hash as it is
[SLOW=3] [LOOK=aaa] npm run test:browser  # (SLOW: every explicit wait that many times longer, as CI's, on a slow machine; LOOK=aaa: the whole suite with the AAA look on) replay parity Chromium/WebKit vs Node, game slots, M3 create→Fallen→temple→wipe, intro, fights, talk to Maudry, her errand in the Journal, the sky dial overlaps nothing, nothing on screen overlaps (the walk chip, Step out, the tracker, the service bar, the dock's dots: src/ui/stack.js), the World map and the Guild's coach, the square's menu the same in every town, nobody in Saltmere's square behind a building, the art review's icons and faces list everything, the first-open cards (once each), the Bowl's bout at 4× (and back to its pace after), Party Up's raid (the lobby's seats, Set out, a wipe home at no cost), the chat dock (a swipe in and out, the Kingstone's Walk there, opened wide), Luminati lined up with the HUD (Solmere's too), Solmere's other heroes (a tap on one, its sheet, the Here channel) and a tap on a place's building, and its message and Retry when it can't start (WebKit: CI)
node tools/balance/roomlv.mjs 300 6 6 0,2 [seed] [--arpg] [--rules k=v,…] [--src dir] [--site id] [--no-trials] [--hero cls] [--rogue base] [--perks keep|a,b/c,d] [--fresh] [--up N] [--size small|medium|large] [--floor N] [--part id] [--off id,id] [--loadout id,id] [--born m,g,f,fo] [--trait id,id] [--look actor]   # balance: secs roomLv heroLv hires (1,3 = fighter rogue cleric); --src = a before checkout; --off: those abilities' auto-use off for everyone; --loadout: the four a member of their class takes in (cleave,cutting_wave,shield_wall,vault: Vault, the fighter's fifth, measured); SKILLS=1: each ability's casts and reach; MP=1: each member's mana (mean share of the pool, the share of the fight it couldn't pay its cheapest ability, casts a minute); MPINF=1: every member's MP kept full (against a run without: what mana holds back); --fresh = hires at their hire level (half the hero's), not levelled up; --rogue huntbow = the rogue's weapon; --perks: the hires' sellsword perks (default none, as the contract measures); --up N = every kit piece at the smith's +N; --size: fight in a room of that size (default large, the contract's arena); --floor N: on that floor (the Old Barrows' default 2, the Ashbound's, as the contract); --part id: in that authored room (plans.js: old_cellars, the_cutting), its own family; --born / --trait: the hero born with that roll (GDD §6.1 v1.64: six attribute points, perks), the class table without; --look hero_barbarian: the hero in that look and its own kit (GDD v1.65); DMG=1: damage by member; --arpg: the Action-RPG rules on (src/sim/arpg.js, the 'arpg' command before the first tick), --rules tokens=3,foeAtk=1.1: on, with those of its ARPG numbers changed (a search); PACK=1: how the foes stand and strike, sampled every 0.5 s (pairs within 0.9 tiles, the most round one foe, melee mid-swing at one member, the ranged foes' distance to the company, the share of melee foes waiting on a token, the rules' staggers, alerts and cuts)
node tools/balance/boss.mjs wickham_keep 6 [seeds] [--arpg] [--src dir] [--healer shaman] [--party a,b,c] [--tune hp,atk] [--floor N] [--off id,id] [--boss id]   # a boss hall vs fighter + rogue + cleric (or shaman) at a level (TRACE=1: a timeline); --party: any three classes (fighter,mage,cleric: the mage's slows and freezes measured); --tune: every hall boss that much on top of his own (battle.js BOSS_TUNE, a search); --floor: the hall on floor N (the Drowned Abbey has three); --boss: that boss in the hall in place of its own (one not yet placed); 'held N %': the share of the boss's fight he stood held (stun, freeze, knockdown); the Vessel's (ember_throne 75 --floor 3): when each phase began, the ranks fed, the verse's tries and breaks, its lanes
node tools/balance/steer.mjs [--lv 10] [--room 4] [--n 12] [--cls fighter] [--seed N] [--src dir]   # the stick in a fight, the Action-RPG rules off then on (docs/arpg-motion-proposal.md §7 phase 3, src/sim/arpg.js): a lone hero, each of its swings met with the stick pushed straight away (when the swing is over: its blow, or cut; the heading within 10° of the stick), let go out of reach (the autobattle's hand-back), then steered at a foe (the first swing, from the push and from coming into reach; the blows while it's held)
node tools/balance/loot.mjs 6 1 [seed] [--src dir]            # the headless farm: drops, gold and cinders an hour of play at a level, in the dungeon whose band holds it (dev plan §2.7 targets)
node tools/balance/raid.mjs wickham_keep 6 [seeds] [--hero cls] [--seats any,any] [--mins 60] [--gear rarity+N] [--src dir]   # (--gear fine+3 | rare+5 …: the three's worn kit at that rarity and the smith's +N, traits as a drop's; default the raid grade's Common +1) raids headless (GDD §18 v1.97, sim/raid.js): a hero at a level sets out on a dungeon's raid with two stand-ins (the seats' classes: Any or a class) and is played as a player would (rooms as they come, the gate's room, then the way on, resting between rooms); won, minutes, rooms won, lowest HP, downs and the gear found, per seed and in sum
node tools/balance/regionboss.mjs [--boss kingstone|furnace_nine|first_pilgrim|the_grace|the_unpaid] [--parties 2,3,4,5] [--lv 18] [--seeds 3] [--pilot | --blind] [--feeds 0.02] [--src dir]   # the Kingstone headless (GDD §19 v1.105, sim/ring.js; --boss furnace_nine: Furnace Nine at the Reach's Vault's mouth, v1.126, its lamp broken, at 30; --feeds: its feeding on the fallen): the right party at a level walks into the old stones in a window whose draw brings that many companies and fights the Ring to its end; won, minutes, each member's downs, the tier and pay; --pilot: the hero moved out of a tell after a 0.5 s look (else its autobattle); --blind: nobody steps out of a tell
node tools/balance/pace.mjs [site,site…] [--seeds N] [--mins 240] [--lv N] [--grade g] [--gear rarity+N] [--src dir]   # a dungeon walked through headless as a player plays it, from a new slot (every gate shut): the right party at each floor's level (--lv: held at N everywhere; --grade: its kit a rival grade's, rivals.js GRADES, default the raid stand-ins' seasoned; --gear rare+5 …: its worn kit made again at that rarity and +N, as raid.mjs's), rested between rooms, each room fought until its wave falls, a gate's room held till the gate drops, each boss fought, the stairs taken, to the site's last boss; minutes, waves, gates dropped, cinders (✦) and XP an hour, wipes, per seed and the medians; a site with no bottom (undervaults) walked down to the company's first wipe: the floor and its level
node tools/balance/dreads.mjs [--lv 12] [--secs 120] [--seeds 3] [--kinds wickwife,sheeted,hush,opendoor,boss]   # the Lampdream's dreads headless (a PROTOTYPE, docs/dream-region-proposal.md): the right party at a level in a Barrows room of one dread kind alone (or the Last Word in the floor's hall); held or won, waves, their tells landed and the hits, the lowest health, downs, members drained, hushed and knocked down, Sleepers risen
node tools/balance/tower.mjs 12 900 1,3 [--src dir]           # the Mere Tower headless: a party at a level climbs on at every landing; best wave, landings, what it banked
node tools/balance/camps.mjs [--camp id,id] [--n 8] [--dl -1,0,1] [--lv N] [--save slot.json] [--blind] [--arpg] [--src dir]   # the spawn points' fights (GDD §10.3, sim/camps.js): each fought N times by a lone fighter and the right party at its level (± dl; --lv: at level N, the Lampdream's camps meeting their dreamer at the hero's and two over, camps.js campLevel), from the edge of its reach; won, how long, the lowest health went; --save: the Lampdream's camps fought by that snapshot's own company, carried in as the menu carries one (core.js dreamIn); --blind: nobody steps out of a tell
node tools/balance/bowl.mjs [A] [B] [--lv 6] [--grade steady] [--vs steady] [--n 20] [--heal 0.75] [--dmg 0.5] [--cc 0.5] [--secs 120] [--all] [--alone] [--src dir]   # the Bowl (GDD §17 v1.85, docs/bowl-arena-proposal.md §10): company against company headless, both on the one member AI, from both ends of the sand over N seeds; A, B manners (balanced brawlers stalkers wall spellbinders), --grade/--vs their grades; --all every manner against every manner; --alone the hero against one; prints wins each way, draws, length, the clock's share, HP left
node tools/arena-spike/shoot.mjs [--base url] [--out dir]   # the Bowl outdoors, three looks (docs/bowl-arena-proposal.md §12; tools/arena-spike/arena.js, three.js from the actor lab): each from the game's camera, the whole ring and a phone's frame at the game's zoom → tools/arena-spike/out/<a|b|c>-<wide|play>.png + sheet.jpg (needs npm run serve)
node tools/capture/stage.mjs [--show icons|faces] [--match m] [--size 1280x900] [--query a=b&c=d] [--quality high|low]   # (--query, --quality: on every sheet of the Stage's below too, as rig.mjs's) the art review's sheets (docs/art-review.md): the whole grid in one tall still → tools/capture/out/<show>/sheet.png
node tools/capture/stage.mjs --show cast [--cast vermin,party|…] [--clips idle,walk,attack,…] [--at 0.5 | --frames N] [--per 8] [--dir 2] [--site s --floor N --room r] [--dpr 2]   # the Stage's cast sheet on Luminati: each clip held at a moment (or one clip through N moments), every page → tools/capture/out/cast/sheet.jpg (a row a clip)
node tools/capture/stage.mjs --show fx [--skills all|id,…] [--cls mage] [--lv 15] [--with fighter,cleric] [--floor N] [--wait 40] [--at 0,150,…]   # the Stage's live effects: each skill from its first cast, +0…1.2 s (--at: those moments, ms: a slower skill's whole strip, Vault's leap), a strip a skill → tools/capture/out/fx/sheet.jpg (a row a skill)
node tools/capture/stage.mjs --show fx --foes firebeetle,gob,wraith,golem | --bosses rat_king,spider_queen [--wait 40]   # a creature's heavy blow or shot (else a blow), a boss's mechanic, in a real fight against a quiet party, a row each
node tools/content/ink.mjs                # compile content/dialogue/*.ink → .json (commit both; --check = CI)
FFMPEG=… FLARE=… node tools/audio/prep.mjs [--only cue,cue]   # sound: tools/audio/sounds.json → assets/audio/*.mp3 + bank.json (ffmpeg with libmp3lame, e.g. pip imageio-ffmpeg; FLARE = a flare-game checkout); --only: just those cues into the bank as it stands (a synth cue, tools/audio/synth.mjs, needs no FLARE)
cd tools/actor-lab && npm i && sh fetch-assets.sh    # once, for bakes
node tools/actor-lab/bake.cjs [actor…]    # actor atlases (+ weapon anchors, + <actor>.face.png portraits and .fig.png character-window figures); --anchors (+ walk stride) / --portraits refresh only those
BAKE_OUT=dir BAKE_PROTO=features|eyes1|eyes2,grade[,stats]|off BAKE_HEAD=0.74 BAKE_PX=72 node tools/actor-lab/bake.cjs [actor…]   # face knobs and prototype bakes into a scratch tree (docs/face-fidelity-proposal.md, art-critic-pass-7.md); the shipped faces are eyes2,grade
node tools/actor-lab/models.mjs           # the people as models for the Luminati renderer (docs/dungeon-kit-proposal.md §9.6): the KayKit models in tools/actor-lab/models/ pruned to the clips bake.json plays, the skeletons' weapons, cast.json (every actor's variant, height and clips; the faces) → assets/models/ (committed; never edit, rerun with the bake; test/models.test.mjs checks it's current)
node tools/actor-lab/motion.mjs          # the clips ?motion=arpg adds (docs/arpg-motion-proposal.md): per KayKit model a second flinch and fall, a stance, a third swing, an aim, a channel, a skeleton's taunt, the company's four dodges, bones and clips alone → assets/motion/<Model>.glb (fetched only with the flag; assets/models untouched), and motion.json (each actor's style, clips and tuning (TUNE_STYLE, TUNE_KIND, TUNE_MODEL: shove, lean, flinch, fling), each swing's contact and top measured by forward kinematics on the source model); run it after models.mjs when the cast changes (test/motion.test.mjs fails otherwise)
node tools/actor-lab/creatures-sheet.cjs [out.jpg] [--only rat,beetle,golem,…] [--clips Attack,Heavy [--frames N]]   # the creatures built in code (tools/actor-lab/creatures.js: the vermin and the bestiary, the Rat King and the Spider Queen, the toads (toad, gulper); docs/creatures-proposal.md), each at its height in the game beside the knight and through its clips from the game's camera, with its triangles, draws and bones (--clips: through those clips, N moments each) → tools/actor-lab/out/creatures.jpg
node tools/actor-lab/faces.cjs            # the face board: every faces.json preset and every face part → tools/actor-lab/out/faces_board.png
node tools/actor-lab/faces-spike.cjs [--heads | --looks]   # (--heads: the head shapes, bald front / three-quarter / turned and with hair at play's size → tools/actor-lab/out/faces_heads.png; --looks: twenty looks, men and women, bare three-quarter and side on and in a game helm → out/faces_looks.png) the painted head's board (docs/painted-faces-spike.md): looks as the 3D parts and painted, the expressions, marks, and both at play's size → tools/actor-lab/out/faces_spike.png
node tools/actor-lab/icons.cjs [ids]      # item icons
node tools/actor-lab/bake-env.cjs [--keep-missing] [--sets town-reach,…] [--feet]   # (--feet: no bake, src/sim/envfoot.js written again from the atlases' JSON: ENV_FOOT and the `nofoot` pieces' DRAWN_FOOT) buildings / trees / rocks (the undergrowth needs the nature pack's glTF in tools/actor-lab/models/nature/: actor-lab README); --keep-missing: without it, bake the rest and carry the undergrowth over as baked; --sets: only those atlases, the rest as they stand (src/sim/envfoot.js still written whole); a town.json entry with `nofoot` gets a card and no footprint (the Reach's kit pieces on the sim's own)
node tools/render3d/build.mjs            # Luminati as the game's world renderer (docs/luminati-port-plan.md §13): tools/render3d/world.js + Luminati's engine and world layers + three.js → src/vendor/luminati-80e1aa6/ (ES modules, committed; never edit, rebuild), imported by src/render3d/hybrid.js
node tools/actor-lab/solmere-heights.mjs [--write | --check] [--only id,…]   # Solmere's kit measured headless (docs/art-critic-pass-solmere.md): each town.json `solmere` piece's height over each third of it, back to front, along z and x, and its triangles; --write: src/render3d/cityheights.js, which convert.js city stands each lot's piece by (under every street's ray, band by band); run it after a change to the city's kit in buildkit.js (test/pathing.test.mjs fails on a piece without its heights)
node tools/worldmap/draw.mjs              # the Old Provinces' wall map (docs/world-map-proposal.md; its places: src/ui/wallmap.js) → docs/img/world/old-provinces.jpg + .svg, and the game's copy in assets/maps/ (with its coast, old-provinces.json, for the World map's fog)
node tools/worldmap/towns.mjs             # the region towns at one scale (docs/region-towns-proposal.md) → docs/img/towns/town-plans.jpg
node tools/worldmap/streets.mjs [--waystations]   # the region towns' and waystations' street plans, top-down at one scale (docs/town-streets-proposal.md) → docs/img/towns/streets-<town>.jpg
node tools/worldmap/solmere.mjs [outDir] [--table]   # Solmere's city plan (docs/solmere-plan.md) drawn from the layout the sim builds from (src/sim/solmere.js): walls, gates, quarters, streets, every place's door, the arrival's walks, signposts, the stand-ins' stations, the city beside Thornwick and the proposal at one scale → docs/img/towns/solmere-plan.jpg; --table: every place's walk as Markdown, and checkLayout's rules
node tools/worldmap/overlands.mjs         # each region's overland at the game's scale (docs/town-streets-proposal.md) → docs/img/world/overland-<region>.jpg
node tools/worldmap/dream.mjs [out.png] [--src dir] [--title t]   # the Lampdream's Stillhome from above, drawn from the sim (a PROTOTYPE, docs/dream-region-proposal.md §8): the ground, the pieces, the orchard, the camps' reach and arena, the Sleepers, the arrival and the route → docs/img/dream/plan.png (--src: a before checkout's src)
node tools/worldmap/minimap.mjs [--only scene,…]   # (--only: just those; solmere: the city's grid, its bare copy the game's minimap, assets/maps/minimap-solmere.png + .json, and the city in the wall map's hand, land-solmere.jpg, the World map's Solmere tab) the shipped scenes drawn from the sim itself: Thornwick's map + bare minimap backgrounds (4 px a tile, .json with the origin and an overland's pins) → docs/img/towns/map-thornwick.jpg, minimap-<scene>.png, and each overland illustrated in the wall map's hand (land-<region>.jpg); those and the .json copied to assets/maps/ (the World map's land tab)
node tools/dungeon/plans.mjs [seeds] [--src dir]   # the dungeon layouts top-down at one scale, the caverns beside the halls, rooms marked by size (docs/dungeon-halls-proposal.md) → docs/img/dungeon/plans.png, and the numbers
node tools/dungeon/asbuilt.mjs [site…] [--seed N] [--out dir]   # the Vale's authored floors as the sim builds them, top-down: every prop by kind, each room's open floor and largest open square (docs/vale-dungeon-dressing.md) → tools/capture/out/asbuilt-<site>.png
node tools/dungeon/vale-plans.mjs [site…]   # the authored dungeon plans, the Vale's and the Fens' (src/sim/plans.js, docs/vale-dungeons-plan.md, docs/fens-dungeons-audit.md), each floor top-down at one scale with its levels, bosses and dressing, held to the plan's rules (checkPlan) → docs/img/dungeon/vale-<site>.png + .svg
node tools/capture/rig.mjs [vale|vale-hours|vale-dungeons|vale-rooms|solmere|smoke|shots.json] [--sheet] [--out dir] [--dpr 1|2] [--query a=b&c=d] [--quality high|low] [--base url] [--settle 40] [--time N]   # (--time N: each shot's median frame time over N drawn frames; --quality low: the menu's Quality as the owner's phone starts on, from the page's first line; a plain browser gets high; --query: more of the page's flags, look=aaa; each shot waits, its clock held, till everyone in view stands as his model: page.mjs) many shots fast: a page kept open, worlds reached by restore (vale-rooms: every authored space, a shot's at "part:<id>" (or "part:<id>@dx,dy": that far from its middle); a shot's "flags": {"lucan_gone": true}, the story as of it; "done": ["ch5_paid_in_full"], those quests done and the world built again (someone out on the land after one); a dungeon shot's at "stairsup" | "stairsdown": a floor's ways, or "chest": the nearest closed chest, with "crop": [w, h] cut round it), hours by the dev hook __tod, frames driven in the page (Luminati stepped, not drawn, while it settles), the canvases copied in the frame's task; serves the repo itself; out tools/capture/out/rig/luminati/<name>.png (+ sheet.jpg)
node tools/capture/skills.mjs [--out dir] [--base url] [--secs 150] [--party 1|2|3] [--land] [--dpr 1|2] [--query a=b] [--quality high|low]   # (--land: each skill's first landing, cropped round where it lands, +0…1.0 s) burst frames of every class skill in a real fight (docs/combat-fx.md): three parties of 15 with every skill, a level-15 room; each skill's first cast at +0…1.6 s, a strip a skill and sheet.jpg (deterministic: a before and an after line up)
node tools/capture/bosses.mjs [--out dir] [--base url] [--secs 90] [--only id,id] [--warn] [--dpr 2] [--crop 390x700] [--query a=b] [--quality high|low]   # (--crop: each frame's size round the spot, a whole hall at 390x700) burst frames of every boss's mechanic in a real fight in his own hall (docs/combat-fx.md, the boss pass): the contract's party at the hall's level; the first time it fires (or 4 s in, for one that holds) at +0…1.4 s, a strip a boss and sheet.jpg (deterministic: a before and an after line up) · --warn: the foes' warnings instead (a heavy blow's ring, a shot's lane: the first heavy blow, shot and heavy shot in three halls, +0…0.54 s; out tools/capture/out/warn/); the Reach's (weighmaster, oruth, 'oruth (armed)', 'oruth (spoiled)', stoker) each at its own moments through its mechanic; the Ember Pit's vessel (the_vessel, 'the_vessel (ranks)', '(lane)', '(fed)', '(kindler)', '(verse)', '(dark)', '(broken)': run with --secs 260)
node tools/capture/furnace-smoke.mjs [--site barrows --floor 0 --room big] [--where mouth [--tod dusk] [--at 5]] [--tag name] [--base url] [--out dir] [--frames 30] [--dpr 1]   # Furnace Nine alone on the Stage in that room: draws and triangles a frame counted at the WebGL context, with it and with the Stage empty (its share); --where mouth: where it stands, the Vault's mouth on the Reach's overland in its window (?ring=furnace) with its lamp broken, the hero --at tiles south, the hour held, and the whole 390 × 844 phone frame (play-<tag>.png); either way a strip of its stack's smoke at +0…2.5 s (strip-<tag>.png) and the smoke measured (numbers-<tag>.json: what the particles add over the stack, its colour and lean, the wind, the shader's lit colour) → tools/capture/out/furnace-smoke/ (docs/art-critic-pass-reach-fx.md)
node tools/capture/pilgrim.mjs [--tod dusk|day|night] [--at 6] [--times 0,0.9,1.5,1.85,2.0,2.25] [--base url] [--out dir] [--dpr 1]   # the First Pilgrim on the Heights' overland in his window (?ring=pilgrim): standing at the Lip (the hero --at tiles past his ground's edge), his fight with the right party at 75, and a strip from his first gaze at those moments, each labelled how far from its landing → tools/capture/out/pilgrim/{stand,fight,gaze}-<tod>.png (docs/art-critic-pass-pilgrim.md)
node tools/capture/grace.mjs [--tod dusk|day|night] [--at 6] [--times 0,1.2,1.9,2.1,2.5,3.2,4.2] [--tag name] [--base url] [--out dir] [--dpr 1]   # the Grace on the Tidemark's overland in her window (?ring=grace, Low Water given as done): off the wreckers' beach with her ship hove to, her fight with the right party at 45, a strip from her first broadside and one as her first boarders come up out of the surf → tools/capture/out/grace/{stand,fight,broadside,boarders}-<tag>.png (docs/art-critic-pass-tidemark.md)
node tools/capture/unpaid.mjs [--tod dusk|day|night] [--at 6] [--lv 58] [--times 0,0.8,1.4,1.8,2.0,2.3] [--tag name] [--base url] [--out dir] [--dpr 1]   # the Unpaid on the Greenwood's overland in its window (?ring=unpaid, Paid in Full given as done): stood up out of its rows of the dead at the Charcoal Clearing, its fight with the right party at --lv, and a strip from its first rows (a lane the dead rise in) to its landing → tools/capture/out/unpaid/{stand,fight,rows}-<tag>.png (docs/greenwood-plan.md §4e)
node tools/capture/motion.mjs [run,fight,deaths,idle,dodge,creatures,spells,walk,land,gust,square,boss | all] [--after look=life] [--label text] [--video] [--sheet] [--fps 30] [--dpr 2] [--secs N] [--modes before,after] [--base url] [--query a=b] [--quality high|low] [--out dir] [--remeasure] [--burst from:step:n:x,y,w,h --name n]   # the figures' motion before and after ?motion=arpg (docs/arpg-motion-proposal.md): each scene on the manual clock, the same sim on both pages, the models traced (the hero's facing against the sim's heading: turn ms and the curve's error; a bone's jump between frames; a planted foot's slip, px a stride; each swing's hand at its fastest less the sim's blow, ms; the weapon trail's blade against the model's, °; the shooters' share aimed; the company's frames rolling out of a tell; each kind's shove) → tools/capture/out/motion/<scene>-<mode>.json + summary.json; --video: the phone's frame side by side and labelled, H.264 → arpg-<scene>.mp4; --sheet: burst frames, before over after; run (Thornwick's square, the stick scripted), fight and deaths (the Stage's Barrows fight, the right party at 4; deaths cropped round it at 2×), idle (crossbows and casters), dodge (the Wickwife's tells at 12, close up), creatures (rats, spiders and a golem at 6, close up); walk, land, square and boss at the phone's whole frame, for films (Thornwick's roads, the overland, 10 s stood in the square, a boss come on and felled); before is ?look=classic&motion=classic, after ?motion=arpg, or what --after says (look=life: the AAA look's motion and camera, a PROTOTYPE)
node tools/capture/look-parts.mjs [--parts figures,light|all] [--quality low,high] [--out dir]   # the AAA look's parts (a PROTOTYPE, tools/render3d/look/flags.js), each alone and all together, on both tiers, in Thornwick and in a fight: a shader that won't compile or link, or any page error, fails it (a part that leaned on its neighbour's shadow map drew nobody on Quality low); --out: the frame each was checked on
node tools/capture/pairs.mjs <before dir> <after dir> <out.jpg> [name,…] [--crop 390,520]   # a before / after sheet from two folders of shots of the same names (rig.mjs, bosses.mjs strips), side by side, a row a shot
node tools/capture/feel.mjs [--site wickham_keep] [--depth 0] [--base url] [--out dir] [--feel full|light|off]   # the feel of a hit (docs/combat-fx.md): a motion trace on the manual clock through a boss's first heavy blow (sim time, the camera, holds, foes glowing) and burst frames; --base: a before
node tools/capture/visibility.mjs [dream vale-town fens-town tidemark-town greenwood-town heights-town reach-town solmere vale fens reach heights tidemark greenwood barrows-f1 seam-f1 seam-f2 assay-f2 undercroft granary-f1 isles-f1 lampfort-f1 cabin-f1 highmarch-f1 highmarch-f2 hfb-f1 hfb-f2 stair-f1 stair-f2 cracks-f1 cracks-f2 praetory-f1 praetory-f2 charnel-f1 throne-f1 throne-f2 throne-f3 under-f1 under-f2 under-f3 tower-f1 … | all] [--seen 0.5] [--warn] [--json out.json] [--shots dir]   # the visibility rule (docs/level-design-rules.md §1.1): the hero walked to each subject (a town's people and service doors, Solmere's doors, stand-ins' stations, signposts and gates, an overland's ways in and arrivals, a floor's rooms and stairs), how much of a person there the world hides from the camera, and what; exit 1 if any is under half in view (--warn: report only; --shots: a picture of each one under)
node tools/capture/pathing.mjs [towns | overlands | dungeons | all | <map> …: solmere, the city, with the towns] [--walks 60] [--no-walks] [--px 3] [--query a=b] [--out dir] [--probe x,y;…]   # does the drawn world match the ground the sim walks (docs/pathing-audit.md): each map's whole Luminati scene measured a tile at a time against the sim's grid (walked through what's drawn, walked over a wall raised as ground, a wall the sim has where nothing's drawn), with the hero and two hired companions walked headless to every compass row, townsperson and N random spots; a top-down sheet a map with the walks over it → tools/capture/out/pathing/<map>.png + summary.json
node tools/capture/figperf.mjs [--base url] [--secs 8] [--query a=b] [--sites a,b] [--city [--allies N | --standins N | --pack N]] [--dream] [--json out.json]   # (--dream: the Lampdream's preview land at six spots against Thornwick's gate, docs/art-critic-pass-dream.md) (--standins N: Solmere's real crowd held at N, ?dev&standins=N, at the busiest moment of the day round each spot; --pack N: N of the roster stood round the hero every tick, the cap's worst case; each scene prints the crowd drawn, as models, with shadows, as sprites, the plates: renderer.js others) what the figures cost in play (docs/character-look-plan.md §11): draws and triangles a frame counted at the WebGL context (every pass), frame times (median, 95th), the models and their meshes, the JS heap, in the town square and a Barrows fight (--sites: those dungeons' fights too; --city: Solmere instead, the Basin and each service's door, --allies N figures stood round the hero: docs/solmere-plan.md §10); --query figures=sprites for the figures' share; a before and an after on one machine
node tools/capture/memwalk.mjs [--site barrows] [--cycles 3] [--sheet] [--city | --regions vale,fens,reach] [--query a=b] [--json out.json]   # the memory a walk between scenes costs (the owner, 2026-11-17: the game relaunching in a map change with the inventory open): Thornwick → the Vale → the Old Barrows and back, N times (--city: Thornwick → Solmere → the site → Solmere → Thornwick; --regions: overland to overland round that ring, as the coach goes) (--sheet: the character window open through every change), the browser's resident memory (its GPU process's too: SwiftShader holds textures in RAM), the JS heap and Luminati's geometries, textures and levels set aside, per change (its peak, what it settled at) and the walk's peak and growth a cycle; a before and an after on one machine
node tools/capture/gear.mjs [--cls fighter,cleric|all] [--slot helm,weapon,…] [--only base,…] [--rarity r] [--back] [--big] [--per 12] [--query look=aaa]   # the gear sheet (docs/character-look-plan.md §6–8): every piece worn on its class's figure in the game's own preview, the rest of the kit as it sets out; --back for what hangs behind → tools/capture/out/gear/sheet-<n>.png (rebuild the bundle first)
node tools/dungeon/dress-audit.mjs [site…] [--seed N] [--over]   # every authored room's dressing counted by kind against its size's caps (src/sim/dresscaps.js, docs/level-design-rules.md §4.3); --over: only the rooms over a cap
node tools/dungeon/dress-audit.mjs --clear [site…] [--seeds N] [--list]   # every site's floors (authored or generated) over N seeds against §4.4 (src/sim/keepclear.js): what stands on the stairs or their approach, in a doorway, or a light out in the open; the count by rule (--list: each floor's)
node tools/dungeon/dress-audit.mjs --lines [site…] [--seeds N]   # §4.6, the no-lined-up rule (src/sim/dresslines.js): on every site's floors over N seeds, a piece set down four times or more along one line at one spacing, in the sim's dressing or what the renderer draws along the walls (src/render3d/dresspieces.js); each run listed
[FLOOR=N] [PLACES=entrance,room,…] [TOD=dusk] node tools/dungeon/capture.mjs [site] [out] [tag] [base]   # a site's floor in the game (needs npm run serve; base: another checkout served elsewhere, for a before): entrance, hall, room, descent, a small and a medium room
```

CI (`.github/workflows/ci.yml`) runs all of the above on every push. Add a new command here
in the same change that introduces it.

## Golden rules

1. **The sim is headless and deterministic.** In `src/sim/`:
   - **No imports from render, UI, story, net or the DOM.** It must run under plain
     `node`.
   - **No hidden time or chance.** No `Math.random`, `Date`, `performance.now`, timers,
     `await`, or reading the clock.
   - **Random draws** go through `mulberry32(streamSeed(seed, stream))` in `rng.js`, one
     stream per purpose. Never share a stream across systems: a new draw in one system must
     not shift another system's results.
   - **Iteration order:** only `Map`/`Set` insertion order and arrays.
   - **Math:** use `sim/detmath.js` (`hypot`, `sin`, `cos`, `atan2`, `exp`), never the
     engine-approximated `Math.sin` / `cos` / `atan2` / `exp` / `pow` / `hypot` or `**`.
     Tables replace curves (see `XP_TABLE`). `+ − × ÷`, `Math.sqrt`, `floor`, `round`,
     `abs`, `min` and `max` are fine. The server replays sessions on another engine, and one
     differing bit forks the replay.
2. **Commands in, events out.**
   - The UI and story layers never mutate sim state. They push a command (`sim.commands.push`,
     one command per call) and the sim validates it.
   - Presentation reacts to `sim.bus` events and reads state; it never writes it.
3. **Fair play: the client is never trusted** (architecture §10, development plan §2.13).
   - **Progress comes only from the sim.** Every level, XP point, coin and item comes out of
     simulated play (commands → sim rules). Never add a command or UI path that grants
     rewards, sets stats or creates items directly. A reward is always a sim rule the server
     can replay.
   - **Validate every new command** in the sim: ownership, reach, class, bag room, cooldowns,
     location. Invalid commands must do nothing.
   - **Dev hooks** (`?dev`, globals, cheats for testing) stay localhost-only. The one exception
     is the menu's **Developer** panel (the owner, 2026-11-08: on the site too, for phone
     testing): its tools are sim commands (`sim/dev.js`: every skill unlocked, a level with its
     points) that mark the slot a **dev game** (`state.dev`, save v34), and `replay.js`
     `verifySession` refuses a dev game. Any new progress-granting tool goes there, never
     around it.
   - **Keep replays exact:** `smoke-test.mjs` must still replay a recorded session to the same
     hash and reject every tamper case.
4. **The sim owns the save shape.** Anything that must survive a reload goes through
   `snapshot()` / `restore()`, with a `SAVE_VERSION` bump and a migration in
   `persist/save.js` if the shape changes. Old saves must load or be refused cleanly, never
   half-read.
   - The snapshot holds **durable fields only**. A party member's are listed in
     `MEMBER_KEYS` in `core.js`. Runtime links (targets, stations, velocities) made it
     circular before.
   - Add a new durable member field to `MEMBER_KEYS`.
5. **Content is data; text is pre-written.**
   - Quests, NPCs, lore and loot tables live in `content/` (JSON plus schema). Dialogue lives
     in Ink.
   - **No runtime text generation of any kind.** Every line a player reads is authored,
     reviewed and versioned.
   - Names and facts come from [`docs/emberfall-world.md`](docs/emberfall-world.md): change
     canon there first.
6. **Balance is a contract.** The smoke test gates the design targets (GDD §7.1), for a visit
   you never walk out of:
   - a lone level-1 hero beats level-1 foes (3+ waves) but can't farm them (down by wave 12);
   - from level 4 a same-level room wants company (a lone level-6 hero is down within 2 waves);
   - the right party (fighter, rogue, cleric) in gear at level holds a same-level room 10+
     waves at levels 3, 6, 9, 12 and 15, with nobody Fallen in the first five;
   - a party with no healer is worn down at level 6;
   - a room three levels up defeats even the right party (and at 12 and 15 a lone hero is down within 2 waves);
   - companions add strength: the same wave as a lone hero, and 80 %+ of its XP a minute;
   - gear matters: gear at level holds a room two up longer than a level-1 kit.

   If a change moves numbers, run the room-level harness (`tools/balance/roomlv.mjs`, with
   `--src` pointing at a checkout of the previous commit) and report before/after.
7. **Measure, don't guess.** For feel, performance or art changes, capture before and after:
   - motion traces on the manual clock;
   - burst frames;
   - contact sheets;
   - balance runs.

   Put the numbers in the commit or doc. The critic docs (`docs/art-critic-pass-*.md`) show
   the format.

## Best practices by area

### JavaScript and modules (A1)

- **Plain ES modules:**
  - relative imports with a `.js` extension;
  - no bare specifiers in `src/` unless mapped in the import map;
  - no bundler-only syntax (JSX, TS syntax, `import.meta.glob`).
- **Types:** add JSDoc types to exported functions and to command, event and save shapes;
  put shared typedefs in `src/types.d.ts`. `// @ts-check` new files.
- **Style:**
  - Match the surrounding style: dense but readable, with a module header comment
    explaining *why* the module exists and its contracts.
  - Comments explain intent and non-obvious constraints, not what the next line does.
- **Dependencies:** none without an architecture decision-log row.
  - Prefer tiny, zero-dependency libraries that load as ES modules.
  - Pin exact versions.
  - Vendor into `src/vendor/` or map from a CDN with SRI; decide per package in its decision
    row.

### Rendering: Luminati's world, our eye (A17, A21)

- **Who draws what:** Luminati draws the world and the people (`src/render3d/hybrid.js` hands it each frame;
  `tools/render3d/world.js` is built into `src/vendor/luminati-80e1aa6/`: rebuild, never edit). `src/render/renderer.js`
  is the game's eye: the camera, the figures' clips (`anim.js`), the overlay (minimaps, names, bars, numbers, the
  stick), every tap, and the fights' light. Emberlit's own painting is gone (docs/luminati-only-cleanup.md).
- **Presentation-only state:** the renderer reads sim state and interpolates (`p.px → p.x`
  by alpha). Presentation-only state (animation phase, effects, particles) lives in the
  renderer or animator, keyed by unit (`WeakMap`), never on sim objects.
- **Hot loops:** no allocation per frame in the effects' and the painter's per-frame loops; reuse typed arrays and
  pooled sprites.
- **The camera** is sub-pixel: ints for the window, `lastCam.rx/ry` for overlays and hit-tests; Luminati's camera is
  set from it, so its ground lands where the overlay and taps expect (the browser suite checks ≤ 2 px).
- **Effects:** a skill's light draws into the emissive plane through `fx.js` primitives (EMI alpha < 255 a steady
  glow, 255 flickering), which the painter lays over its world; or, for the skills in `skillfx.js` `LUM_LOOKS`, in
  Luminati's own looks (`world.js` placeSpells). New effects reuse one or the other rather than adding passes.
- **A world that can't be drawn** says so (`ui/worldfail.js`: a message and Retry), never a black screen or a hidden
  fallback. Test on a real phone before calling a renderer change done.

### UI and windows (A3)

- **Thumb reach:** portrait, one thumb. Everything important sits in the lower two-thirds.
  Touch targets are ≥ 44 CSS px. Respect `env(safe-area-inset-*)`.
- **No full re-renders under a finger.** A card or button that re-renders several times a
  second loses taps. Use keyed Preact components, or match press and release by stable
  identity (see `src/ui/party.js`).
- **Overlays swallow pointer input** so the world doesn't also get the tap: stop propagation
  on `pointerdown`, `touchstart` and `mousedown`.
- **Dialogue and lore text** render as text, never as HTML.
- **Accessibility:** text ≥ 11 px on phones, contrast ≥ 4.5:1 for body copy, no information
  by colour alone. For rarity, pair the colour with the word.

### Narrative content (A4, A5)

- **Ink** (`content/dialogue/*.ink`):
  - one file per NPC or quest;
  - knots named `npc_quest_beat`;
  - effects only through tags (`# quest: accept id`, `# give: gold 20`, `# flag: set x`);
  - conditions read bound variables (`quest_mill_state`, `hero_level`, `region`,
    `renown_vale`).
  - Never compute rewards in Ink.
- **Stable ids:** quest ids, NPC ids, knot names and lore ids are API. Rename only with a
  save migration.
- **Voice:** follow the tone rules and naming guide in the world doc (small stakes, wry,
  history found not told, no chosen ones).
- **The owner's voice:** before writing or changing any line a player reads, read
  [`docs/copy-voice.md`](docs/copy-voice.md). It holds what the owner's edits in the Script Desk have
  taught, and the [`docs/copy-review.md`](docs/copy-review.md) §8 style sheet: phrase budgets, one
  device per speaker, and names that never reuse canon.
- **CI** compiles every Ink file and validates every JSON file against its schema. A broken
  story is a failing build.

### Persistence and online (A6–A9)

- **Saves are small and reproducible.**
  - Store the seed, diffs and ids, never derived data or content text.
  - IndexedDB calls are async: keep them out of the tick.
  - Autosave on interval and on `visibilitychange` / Capacitor pause.
- **Supabase:**
  - RLS on every table, with policies written in `supabase/migrations/*.sql`.
  - The client uses the anon key only; the service-role key never ships.
  - Leaderboards are written only by the validator.
- **Colyseus:**
  - Server-authoritative: clients send commands, never positions or results.
  - The room ticks the same `/sim` at 20 Hz; send state deltas and let clients interpolate.
  - Handle reconnection tokens and idle timeouts.
- **Capacitor:**
  - Sign in with Apple whenever any social login exists.
  - Pause the loop and autosave on `pause`, resume on `resume`.
  - Keep native plugins behind `src/net/` or `src/app/` adapters, so the web build runs
    without them.

### Art pipeline

- **Never hand-edit baked outputs** (`assets/actors`, `assets/items`, `assets/env`, `assets/models`). Change
  the bake config (`tools/actor-lab/*.json`) or the lab code and re-bake.
- **Actors** are KayKit CC0 (credits in `assets/CREDITS.md`). A per-actor grade, gain or clip
  change goes in `bake.json`. `node bake.cjs <actor>` re-bakes one actor.
- **Look-dev:** use the `?dev&slow` / `?dev&manual` captures and contact sheets. Compare at
  in-game scale (56 px figures, 3 CSS px per native px).

### Testing

- **Test types:**
  - **Sim:** a pure function of seed plus commands, so assert outcomes, not implementation.
  - **Render:** smoke tests for pure pieces, plus Playwright captures on the manual clock
    for anything visual or timing-related.
- **Balance** changes run the room-level harness at levels 3 / 6 / 9, solo and party.
- **Rules:**
  - Every new sim system gets smoke or `node:test` coverage for its rules and save
    round-trip.
  - A bug fix gets a test that fails without it where practical.

### Docs

- **Index:** every doc is listed in `docs/README.md` with a status (Plan of record,
  Current, Implemented, Superseded, and so on).
- **Order of change:**
  - Design changes land in the GDD.
  - Canon changes land in the world doc first.
  - Architecture changes get a decision-log row.
- **Mockups and plans:** mark them **Implemented** with file pointers when they ship.

### Git

- Keep commits small and scoped, with a message body that says *what changed and why*,
  with measured numbers where relevant.
- Follow the repository owner's branch and attribution conventions. Currently commits go to
  `main`.
- Never commit secrets, `.env` files, `node_modules` or bake scratch output.
