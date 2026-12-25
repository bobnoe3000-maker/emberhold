# The AAA look: light, ground, figures, dungeons and effects

**Proposal, with a prototype behind `?look=aaa` (2026-12-25).** Off by default: nothing in play changes until the owner
says so, apart from the bug fixes in [§6](#6-bug-fixes-that-ship-now). It is presentation only: the sim, the balance and
the saves are untouched (smoke hash `89684d101ebaea3f`).

The owner, 2026-12-24:

> "Evaluate the graphics, lighting, assets, models, fx and animations- propose and prototype major improvements for AAA
> quality."

To see it: ☰ → **Developer → Prototypes → AAA look** (the game saves and reloads), or `?look=aaa`. To judge one part
alone: `?look=light` (or `ground`, `water`, `figures`, `deep`, `land`, `fx`, `life`, any of them with commas).

- [What the evaluation found](#1-what-the-evaluation-found)
- [The art direction](#2-the-art-direction)
- [What was built](#3-what-was-built)
- [What it costs](#4-what-it-costs)
- [How it was judged](#5-how-it-was-judged)
- [Bug fixes that ship now](#6-bug-fixes-that-ship-now)
- [What the owner decides](#7-what-the-owner-decides)
- [What comes next](#8-what-comes-next)

## 1. What the evaluation found

Seven critics each took one discipline and scored the shipped game out of 10 against a shipped AAA action RPG on a phone.
Two sceptics then checked every finding against the code and the frames.

| Discipline | Score | The worst of it |
|---|---|---|
| Lighting | 5.3 | Every dark pixel tinted the same navy (29–48 % of a dungeon frame one flat colour); lamps, bone and helms clipped to white; no shadow underground |
| Ground and water | 4.4 | Materials met in a staircase of tile diamonds; banks were stairs; sparkles on the water read as floating dots |
| Characters | 5.2 | Steel, bone, fur and cloth were one plastic; by day the hero stood darker than his ground, at dusk he was near white |
| Environment | 5.8 | Dungeon rooms stood in an empty void (20–53 % of the frame); mountains were stepped terraces |
| Effects | 4.5 | Light laid over the picture after the tone curve: it could only brighten, never smoke, char or shade |
| Animation | 4.1 | Idle figures barely moved (a head, half a pixel); capes were rigid boards; the wind crossed nothing |
| Pipeline | 5.4 | A capable chain paid for in ways this camera doesn't show, and no headroom on the phone |

Most captures until then were on Quality high. The phone's default is **Low**, so every part was built and judged on Low too.

## 2. The art direction

**Embers in the deep blue hour.** The world is dark, cool and heavy. Warmth is rare and always has a source: a window, a
brazier, a blade's edge, a spell. One key falls from the left of the screen at every hour and underground, so roofs, rocks,
walls and people share one modelling and one direction of shadow. The hero is the clearest middle light on the screen, a
step above his ground and never white. The ground is the stage: soft-edged and calm. Power shows as saturated colour, not
as white. Fire makes smoke and leaves a mark. Things move because of wind, weight or a blow, never as floating specks.

The owner's standing rules hold it: dusky, moody tones; the town and the dungeons never darker than they were; no floating
lights outside the Lampdream.

## 3. What was built

Each part is its own modules in `tools/render3d/look/`, with a few guarded lines in the game's. A part that is off runs none
of its code.

| Part | What it does | Where |
|---|---|---|
| `light` | The hour's exposure before the tone curve, a true black, shade tinted by multiplying; one key from screen left with its shadow, underground too; contact shade on High | `light.js`, `light-table.js`, `light-tone.js`, `light-grade.js`, `light-ao.js` |
| `ground` | One splatted surface: materials meet in ragged edges, not diamonds; steady texels; calmer cobbles; snow with a body | `splat.js`, `terrain.js`, `scatter.js`, `groundmath.js` |
| `water` | Banks that slope into the water, depth and foam that follow the shore, no sparkles | `water.js`, `shore.js` |
| `figures` | One material for everybody: steel, cloth, skin, leather and bone told apart; each figure's value set by the ground it stands on; a shadow at the feet; slimmer waists (`&taper=0` for the old); the hero shows through a wall or a great foe in front of him | `figures.js`, `figbake.js` |
| `deep` | What each dungeon is cut out of, in place of the void: earth and roots, a drowned cloister, roofs and crag, lava, broken piers, cloud; pillars in the room's own stone, which fade when they'd hide him | `deep.js`, `deepgeo.js`, `deeptex.js`, `deeptrim.js`, `src/render3d/deepland.js` |
| `land` | 23 stepped hills made broken rock on the same footprint; one gust that crosses trees, tufts, turf and grain | `massif.js`, `massifmath.js`, `wind.js`, `gust.js`, `trees.js`, `src/render3d/massifland.js` |
| `fx` | Every class skill drawn in the lit world: fire that cools to smoke, ribbons off the blade itself, crystals, wards, marks left on the floor; fewer and quieter words over a fight | `fx.js`, `fxgpu.js`, `fxskills.js`, `fxmath.js`, `fxplane.js`, `src/render/fxlook.js` |
| `life` | Capes as cloth, breath and weight, bones that scatter, dust under a running foot, a camera that leads and takes a blow; it turns the [action-RPG motion](./arpg-motion-proposal.md) on with it | `life.js`, `cloth.js`, `banners.js`, `src/render/director.js` |

Frost and poison show in the figures' own material when `figures` and `fx` are both on (`uFigSt`).

## 4. What it costs

**No phone has been timed.** Every number here is counted, not timed; the machine that builds this draws in software. The
menu's Frame test has rows for the look: run it on Quality low before anything becomes the default.

Measured on the software GPU at Quality low, 1.5 pixels a point; it ranks one version against another, it doesn't predict a
phone's frame rate:

| | Shipped | The look |
|---|---|---|
| A Barrows fight, median ms a frame (fastest) | 332 (261) | 359 (338) |
| The same room on the Stage, median (fastest) | 378 (302) | 402 (373) |
| Shader programs made at load, Thornwick | 131 | 78 |
| Into the Vale, s | 6.7 | 6.6 |
| Into the Heights, s | 4.5 | 5.2 |
| Into the Old Barrows, s | 2.9 | 3.6 |
| Into Wickham Keep, s | 1.5 | 2.4 |

So a fight in a dungeon costs 6 to 8 % more by the median and 24 to 30 % by the fastest frame; the towns and the lands
cost what they did. Draw calls hardly move (the Barrows on Low 127 to 128; the town on High 434 down to 328). Most of the
dungeon's extra is the ground's shader. Changing level or quality leaks nothing, and a lost graphics context comes back.

## 5. How it was judged

Each part was built, scored by a critic who hadn't built it, and gone over once more. Then the whole was joined and judged
again as one picture, on Low first.

Four reviews of the joined look (the world, the fights, the code and its cost, the test suites) found seven faults that had
to go. All were fixed: the Heights and the Reach ended in a ruled line, Highmarch's fleet was drowned, foes went
black beside a bright hit, a cave floor was louder than the fight, sword trails had black dots, their shader did a sum a
phone's graphics chip may not (a negative number's power), and the Sunken Chapel stood too low. A judge who had
neither built nor fixed anything then shot 45 spots on Low and 27 on High, shipped and new, and scored both:

| | Shipped | The look |
|---|---|---|
| Light | 5 | 8 |
| World | 5.5 | 8 |
| Figures | 5 | 8 |
| Effects | 5 | 8.5 |
| Motion (films on Low only) | 5.5 | 7.5 |
| **As a whole** | **5** | **8** |

The judge left four smaller findings. They were worked on after that score, and measured, not scored again (frame mean, 0 to
255, shipped / judged / now):

- **Two forge halls darker than shipped on Low:** Oruth's 27.8 / 26.8 / 31.3, the Stoker's 24.5 / 23.7 / 28.2.
- **Two pale or icy rooms darker on High:** the Praetory's guard hall 79.0 / 74.0 / 78.3, the Soulcracks' garden 36.8 / 36.1 / 37.1.
- **Solmere's shaded fronts near black at night:** a front by the Basin 51 / 25 / 39 on Low. Readable, still under the shipped one.
- **Ochre patches on the cave floor:** now a brown slate. **The keep yard's orange stone:** now a warm grey.

## 6. Bug fixes that ship now

Found on the way and outside the switch:

- **The regions have their own towers back.** Solmere's builders had overwritten the shared `tower`, `gatehouse`,
  `curtain`, `house` and `punt`, so the Reach's beacon stood as a sandstone wall tower.
- **A skill's look lands where the blow does**, not where its foe stood when it was cast.
- **Firebolt lights the room on Quality low** as it does on High.
- **The sun's shadow reaches the foot of the screen.** Its box missed about a sixth of the ground in view.
- **Glints no longer blur into floating balls of light** in the soft bands at the top and bottom of the screen.
- **No fight ring under a fighter who isn't drawn yet.**
- **Frame test:** its "Antialiasing off" row now turns it off.

## 7. What the owner decides

Nothing below becomes a default without a yes:

1. The look as a whole, after the phone's Frame test.
2. The dusk key from screen left: it lights the faces of the houses, which stood in shade.
3. The slimmer waists and the size of weapons.
4. The redrawn versions of effects the owner had picked, and hiding the hires' skill names.
5. The camera's push-in, blood, puddles, a finish for each rarity, and automatic resolution. None is on in the prototype.

## 8. What comes next

After a phone has been timed, in this order:

1. Whatever the Frame test asks for on Low.
2. Lamps in a half-resolution light buffer, so every lamp lights something on the phone.
3. Vignettes: authored scenes on the overlands, where the land is still mostly lawn.
4. One colour script a region and an hour.
5. Costumes for elites, and the baked portraits and far crowd drawn from the new material.

Known and left as it is:

- Portraits and the far crowd still wear the old look; elites have no costume of their own.
- On High a few outdoor frames by day and dusk average 1 to 5 % under the shipped ones.
- The Tidemark's far edge shows a stretched green curtain, in the shipped game too.
- WebKit has only been run by CI, and the fights were filmed on Low only.
