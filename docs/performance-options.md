# Performance: options on the shelf

**Status: Current** (2026-11-12). The owner: *"Keep a document of potential performance improvement options if we need to
revisit."* What we measure with, where the frame stands, what has been done, and the options not yet taken, each with
what it should buy, what it costs and what it risks. Measured numbers say so; the rest are estimates and say that too.
Add to it whenever a performance question is answered.

## How to measure

- **The phone is the measure.** This box draws with software GL (SwiftShader): its frame times swing ± 7 % between
  identical runs, more than most single changes move them. Here, count what the GPU is asked to do (draws, triangles,
  corners shaded) and leave the frame rate to a real phone.
- **The Frame test** (Graphics → *Frame test*; `src/render3d/frametest.js`, `src/ui/frametest.js`): on the device, in
  whatever scene is in view, the world as it is and then each piece of its picture off or down in turn (depth of field,
  bloom, the grade's extras, every post pass, antialiasing, the shadow map at 1024 and off, the lamp lights at 8 and none,
  the grass and flowers, the ground's edges, the trees and land round the map, the people, Balanced and Fast), each timed
  over at least four seconds and twelve frames after it settles (a shader compile is the first frame, not the cost), the
  world put back after each; the world as it is timed first and last, so a warming phone shows. A table of median frame
  times and what each saved, with Copy. This box's software GL can't time a phone's frame (a frame at 3× takes minutes
  here); the phone's table is the measure for what to change.
- **The frame rate on the phone:** Graphics → *the frame rate on screen* (the `fps · ms` chip under the HUD); the Graphics
  panel's status line says how the people are drawn (models or sprites) and at what pixel density (`drawn at N×`).
- **`node tools/capture/figperf.mjs`** (docs/character-look-plan.md §11): draws and triangles a frame counted at the WebGL
  context (every pass, the shadow pass too), the frame time, the models and their meshes, the JS heap, in the town square
  (17 people) and a Barrows fight. `--query a=b` for a switch; a before and an after on one machine.
- **`lab.js` `headCost(face, lod)`** (in the actor lab page): one head's meshes, triangles and corners shaded.
- **Switches for a side-by-side on the phone:** `?faces=mesh` (the KayKit 3D face parts, as before the painted head),
  `?headshadow=1` (the heads in the shadow pass), `?figures=sprites` (the people as baked sprites, not models).
- **The heap** (figperf's `heapMB`) is noisy run to run (± 40 MB in the square): compare several runs, not one.

## Where it stands (2026-11-12)

| the town square, 17 people | draws | triangles a frame |
|---|---|---|
| KayKit's faces (`?faces=mesh`) | 463 | 740,000 |
| the painted head as it first shipped | 463 | 1,000,000 (1,330,000 before its first trim) |
| **the painted head for play, out of the shadow pass (now)** | **429** | **725,000** |

A Barrows fight: 210,000 triangles (KayKit's faces 210,000). The owner's phone: mid 30s fps before the painted head, 15
with it as first shipped, **45 fps** on Wickham Keep's second floor after the fix below, and **22 fps (59 ms) in
Thornwick's square at dusk** (the busiest scene, 17 people).

**What the square's frame is made of** (one frame at dusk, its draws split by render target at the WebGL context, a 390 ×
844 phone at 2×; the scratch probe split the main view's triangles by shader):

| | main view: draws · triangles | shadow map (2048²): draws · triangles |
|---|---|---|
| the people as models (now) | 281 · 595,000 | 151 · 132,000 |
| KayKit's faces (`?faces=mesh`) | 281 · 567,000 | 151 · 132,000 |
| the people as sprites (`?figures=sprites`) | 206 · 464,000 | 76 · 72,000 |

The world is most of it: the grass ground 156,000 triangles, the cliffs 49,000, trees (bark, pines, leaves) 100,000, the
grass decals and dark grass 81,000, the ground cover 36,000 (18,056 instances). All 17 people are about 130,000; the
painted heads 28,000 more than KayKit's. And the pixels: Luminati draws the main view at the screen's density within a
**2.1-million-pixel budget** (2.53× on a 390-wide phone at 3×), and its dynamic resolution, which steps the render scale
down when the GPU's timer says a frame is slow, **never acts on iOS** (no timer queries in Safari): the phone draws every
frame at the whole budget, then the shadow map and the post passes (bloom's chain, the depth of field) over it.

**The owner's phone, measured by the Frame test** (2026-11-12, Thornwick's square at dusk, iPhone, *Apple GPU*, the menu's
Fast and depth of field off: the main view 642 × 1318, antialiasing 2×, shadow 2048, 16 lamp lights):
- **First run:** 28 ms as it was, 30 ms at the end; no piece alone moved it more than ~3 ms (post passes off, no lamp
  lights, shadows off, people hidden: 25–27 ms), within that drift.
- **Second run** (with the JavaScript's share): 25 ms as it was (40 fps), **JS 5.6 ms a frame** (Luminati's update and
  draw calls 5.1, the draw calls alone 3.2); **nothing drawn: 17 ms** (59 fps, the screen's 60 cap), and Luminati not
  drawing the same. Each piece alone: 0–2 ms (post passes off and no lamp lights 2, bloom, shadows off, the ground's
  edges, the trees round the map 1; depth of field, antialiasing, shadow 1024, 8 lamps, the grass, the land round the
  map, the people 0).
  (Antialiasing's 0 is no measurement: until 2026-12-24 its row set a number Luminati reads only as it starts, so the
  same picture was timed twice. Mended (render3d/frametest.js `msaa`); its cost waits on another run, set `all`.)
- **So:** the GPU is the limit, not the JavaScript, and its cost is spread over every piece of the picture, none of which
  is the frame alone. The frame is a little over 16.7 ms of GPU work, so it misses every other vsync (25 ms, 40 fps);
  some 3–4 ms saved together should hold 60. The next run times combinations, with the mean frame time and the share of
  frames at 60 (a median rounded to a millisecond hides a shift between 17 and 33 ms frames).
- **Third run** (combinations, the mean and the share of frames at 60): 25.3 ms as it was, 0 % at 60. **No lamp lights
  −3.3 ms alone** (8 of 16 only −0.4); the trims that hardly change the look (shadow 1024, 8 lamps, no grain or sharpen)
  nothing; those with bloom, the ground's edges and the trees round the map off −2.7 (44 fps, 6 % at 60); **those with
  shadows and lamps off 17.6 ms, 57 fps, 64 % at 60**; every post pass, shadow, lamp, edge and tree off 16.8 (83 %). The
  buildings hidden and the ground's tops hidden: nothing. (People hidden read 0 in all three runs: it hid nothing, a
  figure's root being shown again each frame; fixed by hiding their materials.) But the lamps' light is the dusk town:
  without it the walls, doors and people lose their warm pools ([as it is](img/perf/town-dusk-as-it-is.jpg), [no lamps,
  no shadows](img/perf/town-dusk-no-lamps.jpg)). The next run asks how few lamps keep most of it (4, 2, 1 of 16) and
  whether a sharp-edged shadow (one tap of the map, not PCF's five) is the shadow's cost.
  The looks side by side ([town-dusk-options.jpg](img/perf/town-dusk-options.jpg), the square at dusk): hard-edged
  shadows can hardly be told from the soft at play's size; the test's 4 and 2 lamps hide whichever come last in the
  scene's order, here the ones by the square's doors, so they look nearly as dark as none: a real choice would keep the
  pool's nearest (Luminati's LightPool ranks by nearness to the focus), not these.
- **Fourth run** (lamps and the shadow's edge): 27.2 ms as it was (37 fps; the phone warmer than before). **The shadow
  sharp-edged −2.4 ms** (off −2.8); lamp lights 8 −0.8, 4 −2.7, 2 −3.0, 1 −3.4, none −3.3. Together with the light trims
  (no grain or sharpen, bloom, the ground's edges, the trees round the map): 4 lamps −4.6 (44 fps); 4 lamps and sharp
  shadows −5.8 (47 fps, 29 % at 60); 2 lamps and sharp shadows −7.4 (50 fps, 43 %); 1 lamp −8.0 (52 fps); none and no
  shadows −8.4 (53 fps, 56 %). Nothing that keeps the dusk holds a steady 60 on this phone; sharp shadows are the free
  part, taken (below).

## Solmere, the city (2026-12-02, docs/solmere-plan.md §10a, §13c)

The city's level is 190 × 190 units, the whole scene (Luminati's limit tagged to 192), with no figures **268 draws and
597,309 triangles at the Basin** on this box (Thornwick's square with its 17 people: 428 · 722,081 on the same run). What
it took: the city's terrain in 16-unit batches (Luminati's big-level 48-unit batches drew a million triangles of tile tops:
917k → 575k), its 516 kit pieces merged by 64-tile cell with one material a texture family (the parts' colours in their
vertices: 104 → 57 draws) and one depth-only shadow proxy a cell (124 → 11 shadow draws). With 24 figures in full kit
round the hero: 556 · 888,693, over the budget; each figure ~12 draws and ~12k triangles with its shadow, so the city
leaves room for about 13. The levers (the plan's §10, C5): shadows only within 14 tiles (option 7), a root sphere to cull
figures (option 8), the far band as sprites (option 9), the cap 20 → 14. Memory: Thornwick → the city → the Old Barrows →
the city → Thornwick, three times, peaks at 1,536 MB, the Vale's walk 1,551 MB on the same box.

**With its crowd (C5, solmere-plan.md §13d):** options 7, 8 and 9 taken in the city: of the 20 stand-ins drawn within 24
tiles, the nearest 6 as models and only the nearest 4 of those (within 14 tiles) casting a shadow, the rest as their class's
sprite (one draw, no shadow, no blob); every figure culled by a sphere from its root (all scenes). A stand-in's kit drawn
without its rarity's glow (a lit piece's own materials kept a Hardened stand-in at 39 meshes, 16 without). The townsfolk's
walkers no longer drawn in the city (200 draws empty at the Basin, was 268). **Worst case, 20 packed round you: 315–328
draws, 573k–623k triangles at the Basin and the five doors; the real crowd at 48, at its busiest round each spot: 238–307 ·
545k–586k.** All under Thornwick's 429 · 725k. Before the levers (8 models, 8 shadows, the glow on): 467 at the Basin.

## Done

- **The painted head built for play** (`tools/actor-lab/faces.js` `LOD`; `world.js` builds every figure in the world with
  `lod: 'play'`, portraits and previews with the full head). The first ship was a triangle soup: the skull kept unwelded
  so the hair shells could be cut from it, the shells unwelded too, so the GPU shaded 17,000–24,000 corners a head against
  KayKit's 3,600–4,000. For play: a coarser skull (36 × 26) and face mask (22 × 18), the face still the finer for the
  angles packed toward it; skull and hair welded (each corner shaded once); the ears without their rim; a lighter nose.
  A head now shades 2,400–3,000 corners (fewer than KayKit's) for 3,500–4,300 triangles. At play's size it can't be told
  from the full head (in-play captures, docs/painted-faces-spike.md).
- **The merge keeps the weld** (`figure.js compact` `geoFor`): merging a figure's rigid parts into one mesh a bone used
  to un-index them (`toNonIndexed`), which threw the play head's weld away again: the merged head shaded 11,400 corners
  (the knight) and 10,600 (the cleric) in play, not the ~2,500 measured on the head alone. Kept indexed (a soup given a
  plain index): the knight's merged head 11,403 → 3,168 corners, the cleric's 10,596 → 1,995, the cleric's weapon hand
  1,872 → 831 ★. Same triangles, same draws, same look.
- **A Resolution choice in Graphics** (the owner's 22 fps in the square; option 10 below, taken as a choice): Sharp (as
  it was: the whole budget, the engine's own controller free), Balanced (at most 2×) and Fast (at most 1.5×), by the
  engine's render scale with its controller held off so it can't step back (`world.js` settings `res`,
  `render3d/settings.js`, `ui/title.js`). On a 390 × 844 phone at 3× ★: the main view 985 × 2131 (2.10M pixels), 780 ×
  1688 (1.32M, 63 %), 585 × 1266 (0.74M, 35 %); the overlay and taps on the world within 1.64 px at all three (the
  browser suite allows 2). At the phone's own pixels Balanced can hardly be told from Sharp; Fast is a little softer on
  the cobbles and the figures' edges ([the square at each, 1:1](img/perf/resolution-square.jpg)). Default Sharp: the
  look is the owner's to change.
- **The heads out of the shadow pass** (`world.js`, `figure.js compact` keeps a merged head tagged): −34 draws and
  −70,000 triangles in the square; the body's shadow is the figure's. `?headshadow=1` puts them back.

- **Graphics → Quality: High or Low** (the owner, 2026-11-12: *"lets package into a high and low graphics setting option.
  high is current, low is with your recommendations without sacrificing much of the looks"*; it replaced, the same day,
  a *Shadow edges* choice of its own). High: everything as it was. Low (`world.js` quality, applied at once and at each
  level): the sun's shadow sharp-edged (one tap of its map, three.js BasicShadowMap, not PCF's five: −2.4 ms of 27 ★);
  the lamp pool at the **3 nearest** lamps (Luminati's LightPool ranks them, fading one in as another goes), not 12; of
  Luminati's 4 effect lights only the hero's wisp and the spells' light shown (the blast's flash and the spare dark): **5
  point lights in every lit shader, not 16** (4 in all saved 2.7 ms ★, 8 only 0.8: it's the count that costs, every one
  in every lit pixel); the grade's sharpen, grain and colour fringe off (unseen at play's size). Low by default on a touch
  screen (`settings.js` `(pointer: coarse)`), High elsewhere. A change rebuilds the lamp pool in place (the level's lamps
  wired into it again; levels set aside and one built ahead dropped, built again when visited) and recompiles the lit
  programs once. Checked in the browser: a phone starts Low (shadow sharp, 3 lamps, 5 lights shown, 4 lit at dusk, grain
  0), a desktop High (soft, 12, 16, 13 lit), each switching both ways, no page errors. The looks
  ([quality-high-low.jpg](img/perf/quality-high-low.jpg)): the square at dusk can hardly be told apart near the hero (the
  doors' pools by him kept); in the Old Barrows a torch further along the wall loses its glow on the floor. The Frame
  test's default run now times High against Low as built (twice each); `?frametest=lamps` the fourth run's rows,
  `?frametest=all` every piece.

## Options not taken yet

Ranked by what they should buy for what they cost. ★ = measured; ☆ = an estimate.

| # | option | what it buys | cost · risk |
|---|---|---|---|
| 1 | **Cache a head's build**: the radial grids that carry KayKit's hair cuts onto the skull (`radialMap`, a ray grid of the skull per head) and the painted picture, by head shape and cut | a figure's first build 389 ms ★ (KayKit's faces 188 ★) → ~200 ms ☆: a shorter hitch when someone first appears (a scene change, a hire), not the steady frame rate | small; a cache keyed by the face's parts, memory for the cached grids (a few KB each) |
| 2 | **The face's picture smaller for play**: 256² with mipmaps in place of 512² unmipped | GPU memory for faces ~17 MB → ~6 MB ☆ in the square (one picture a distinct face); steadier sampling at 20 px | small; check the eyes still read at play's size (they're drawn ×2 coarser) |
| 3 | **Share geometry between heads alike**: every figure whose head, shape and nose match uses one skull, mask and ear geometry (templates already share a look's copies) | build time and memory for the townsfolk, most of whom share the default head ☆ | small–medium; the mask's UVs are per head shape, fine to share |
| 4 | **A lighter play skull still** (28 × 20) | ~600 triangles a head ☆, ~10,000 a frame in the square | small; capture at play's size first: the jaw and nose bridge are what's lost |
| 5 | **Hoods lighter in play**: the cloth shell (`props.js hoodShell`) is 40 × 22 + 32 × 12 + an inside 36 × 18 sphere segment | ~3,000 triangles a hooded figure ☆ → ~1,200 | small; the oval's silhouette at 20 px is all that matters |
| 6 | **Animate far figures less often**: a mixer update at half rate for people more than ~12 tiles from the hero | CPU: skinning and mixer time for the square's townsfolk ☆ (not yet measured: add a CPU split to figperf first) | medium; a stutter in far walk cycles if overdone |
| 7 | **Fewer shadow casters**: the party and the nearest N people cast; the rest don't | the shadow pass's draws and triangles for crowded scenes ☆ | small; townsfolk without shadows can look pasted on: try N = 6 |
| 8 | **Figure culling**: figures are `frustumCulled = false` (a skinned figure's bounds go stale as it animates); a bounding sphere of our own from its root would let off-screen people skip | everything a figure costs, for those out of view ☆ (the square is mostly on screen; the overland and big dungeon floors gain more) | medium; a sphere big enough for every clip (a raised staff) |
| 9 | **Far people as sprites**: the baked atlases exist (`?figures=sprites` draws everyone so); a hybrid: models near, sprites beyond a distance | large on crowded scenes ☆ | medium–large; the switch between them must not pop; sprites have the old faces until re-baked |
| 10 | ~~A pixel-density cap on phones~~ **taken as a choice** (Graphics → Resolution, above); still open: Balanced as the phones' default | on a 3× phone 37 % of the pixels ★ (Balanced), 65 % (Fast) | the owner's call: the frame rate it buys on the phone first |
| 12 | **The nearest few lamps only, on phones**: Luminati's pool keeps 12 lamp lights plus 4 for effects, every one in every lit shader; a pool of 2–4 (ranked by nearness, as it already ranks), the 4 effect lights kept | 4 lamps −2.7 ms, 2 −3.0 ★ (the test's pick of lamps; with the 4 effect lights kept a little less ☆) | medium: the pool's size is fixed at boot (a change recompiles); the lamps away from the hero lose their pools, the doors by him keep theirs |
| 13 | **Lamp light baked into the town's ground and walls**: the static lamps' pools in a light map, the live lights only for the people and effects | most of the lamps' 3.3 ms ☆ with the look kept | large: a bake per town and hour, a shader of Luminati's changed |
| 11 | **Depth of field off by default on phones** (Graphics → Depth of field: soft or off) | a full-screen blur pass ☆ | none to build; the look's softness is the owner's choice |

## Learned on the way

- **Look at the whole frame before the newest thing in it.** The square's 22 fps came after the painted heads, but the
  heads are 28,000 of the frame's 780,000 triangles; the world and the pixel budget are the frame. Split it by pass and
  by shader first (draws counted at the context, per framebuffer).
- **What the engine adapts on one machine it may not on another**: Luminati's dynamic resolution needs GPU timer
  queries, which iOS Safari doesn't have; on the phone it never moved.

- **Corners shaded, not triangles, is what a phone feels** from a mesh: an unwelded soup costs three corners a triangle.
  `headCost` counts both; check new procedural geometry (`clipTris`, `filterTris`, `toNonIndexed`) for welding before it
  goes in play, and measure it as the game holds it (after `compact`), not only as built: the merge undid the weld once.
- **The shadow pass doubles a figure's geometry**: anything small on a figure (heads, props) can usually stay out of it.
- **Full detail where it's seen big** (portraits, the creation and temple previews, the boards) and a play build for the
  world: the same parts at two levels of detail, chosen where the figure is built (`lod`), never two looks.
- **A build is a hitch, the frame is the frame**: time a figure's build (once a look) apart from the steady frame
  (every frame), and fix whichever the phone shows.
