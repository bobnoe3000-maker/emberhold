// render3d.test.mjs — the trial of Luminati as the world's renderer (docs/luminati-port-plan.md, phase 0): the sim's
// worlds converted to Luminati levels (src/render3d/convert.js), and the sim's clock on Luminati's hours (hybrid.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSim } from '../src/sim/core.js';
import { convertWorld, MAX_TILES } from '../src/render3d/convert.js';
import { DAY_S } from '../src/sim/heroes.js';
import { PART_S } from '../src/sim/npcs.js';

// (hybrid.js touches the DOM only when it's attached: its hour mapping imports under node)
const { hourOf, brightAt, BRIGHT, regionOfWorld } = await import('../src/render3d/hybrid.js');

const SEED = 20260807;
const worlds = [
  ['town', 'vale'], ['town', 'fens'], ['town', 'reach'], ['town', 'heights'], ['overland', 'vale'], ['overland', 'fens'], ['overland', 'reach'], ['overland', 'heights'],
  ['dungeon', 'vale', 'barrows'], ['dungeon', 'vale', 'wickham_keep'], ['dungeon', 'vale', 'toadking_mound'], ['dungeon', 'vale', 'scrag_warren'],
];

for (const [scene, region, site] of worlds) {
  test(`convert: ${scene} ${site || region} is a level Luminati can hold`, () => {
    const w = createSim(SEED, undefined, { scene, region, site }).world;
    const { level, sprites, origin } = convertWorld(w, { region });
    assert.equal(level.format, 'luminati-level');
    assert.ok(level.width <= MAX_TILES / 2 && level.depth <= MAX_TILES / 2, `${level.width}×${level.depth} over 128`);
    assert.equal(level.tiles.length, level.depth); assert.equal(level.heights.length, level.depth);
    for (let j = 0; j < level.depth; j++) {
      assert.equal(level.tiles[j].length, level.width); assert.equal(level.heights[j].length, level.width);
      for (const ch of level.tiles[j]) assert.ok(level.legend[ch], `tile '${ch}' not in the legend`);
      assert.match(level.heights[j], /^[0-9a-z]+$/);
    }
    for (const o of level.objects) {
      if ('x' in o) { assert.ok(o.x >= 0 && o.x <= level.width && o.z >= 0 && o.z <= level.depth, `${o.type} outside the level`); }
    }
    for (const s of sprites) {
      if (s.tavern) { assert.ok(Array.isArray(s.tavern.pieces), 'a batch of our pieces'); continue; }   // (the inn's frame, the barrow's timber, the keep's parapets: built in one batch)
      const at = s.arch || s;                                   // (a stair's arch, GDD v1.57: its place on its face, its kind)
      assert.ok(at.x >= 0 && at.x <= level.width && at.z >= 0 && at.z <= level.depth && (typeof s.id === 'string' || typeof s.prop === 'string' || ['up', 'down'].includes(s.arch?.kind)), JSON.stringify(s));
    }
    // the hero stands on a walkable, unraised tile of the level (where the sim put them)
    const p = createSim(SEED, undefined, { scene, region, site }).state.player;
    const i = Math.floor((p.x - origin.x) / 2), j = Math.floor((p.y - origin.y) / 2);
    assert.ok(i >= 0 && j >= 0 && i < level.width && j < level.depth, 'the hero is inside the level');
    assert.ok(level.legend[level.tiles[j][i]].walkable !== false || scene === 'town', `the hero's tile '${level.tiles[j][i]}' is not walkable`);
  });
}

test('convert: the same world converts to the same level (presentation of a deterministic sim)', () => {
  const a = convertWorld(createSim(SEED, undefined, { scene: 'town', region: 'vale' }).world);
  const b = convertWorld(createSim(SEED, undefined, { scene: 'town', region: 'vale' }).world);
  assert.deepEqual(a, b);
});

test('convert: a dungeon floor has its ways up and down as Luminati\'s stairs, not lampposts', () => {
  for (const site of ['barrows', 'wickham_keep', 'toadking_mound', 'drowned_abbey']) {
    const w = createSim(SEED, undefined, { scene: 'dungeon', site }).world;
    const { level, origin } = convertWorld(w, { region: 'vale' });
    const at = (x, y) => { const i = Math.floor((x - origin.x) / 2), j = Math.floor((y - origin.y) / 2); return { ch: level.tiles[j][i], h: parseInt(level.heights[j][i], 36), stairs: level.legend[level.tiles[j][i]].stairs }; };
    // the way up: a flight climbing from the floor toward the wall it stands against (one level a tile)
    const up = w.structs.find((s) => s.id.startsWith('stairsup')); assert.ok(up, `${site}: a way up`);
    const flight = level.tiles.flatMap((r, j) => [...r].map((ch, i) => ({ ch, h: parseInt(level.heights[j][i], 36) })).filter((t) => level.legend[t.ch].stairs));
    const rising = flight.filter((t) => level.legend[t.ch].stairs === (up.id === 'stairsup_0' ? 'N' : 'W'));
    assert.ok(rising.length >= 3 && Math.max(...rising.map((t) => t.h)) === 4 && Math.min(...rising.map((t) => t.h)) === 2, `${site}: the flight up climbs 2 → 5 (${JSON.stringify(rising)})`);
    // the way down: the well sunk two levels, its top step at the open edge
    const wl = w.stairwell; assert.ok(wl, `${site}: a stairwell`);
    const top = at(wl.x0 + 3, wl.y1 - 2), bottom = at(wl.x0 + 3, wl.y0 + 1);   // (inside the well whichever way our 2 × 2 falls)
    assert.ok(top.stairs === 'S' && top.h === 1 && bottom.h === 0, `${site}: the well steps down from the floor (${JSON.stringify({ top, bottom })})`);
    assert.equal(at(wl.x0 + 3, wl.y1 + 1).h, 2, `${site}: the floor in front of the well`);
    const exits = [...w.props.values()].filter((k) => k === 'exit').length;
    assert.equal(level.objects.filter((o) => o.type === 'lamppost').length, exits, `${site}: no lampposts in the well`);
  }
});

// the stairs under arches (GDD v1.57, docs/dungeon-stairs-proposal.md): the way up three tiles wide, never over a wall, an
// arch over each way in the floor's stone, lit gold up and violet down; ?stairs=plain the floor as it was
test('convert: a dungeon floor\'s way up is three tiles wide and each way stands under an arch; stairs=plain has neither', () => {
  for (const site of ['barrows', 'wickham_keep', 'sunken_chapel']) {
    const w = createSim(SEED, undefined, { scene: 'dungeon', site }).world;
    const plain = convertWorld(w, { region: 'vale', stairs: 'plain' }), arch = convertWorld(w, { region: 'vale' });
    assert.deepEqual(convertWorld(w, { region: 'vale', stairs: '' }), arch, `${site}: no flag, the arches (the default)`);
    assert.equal(plain.sprites.filter((q) => q.arch).length, 0, `${site}: no arch with stairs=plain`);
    const arches = arch.sprites.filter((q) => q.arch).map((q) => q.arch), up = arches.find((a) => a.kind === 'up'), down = arches.find((a) => a.kind === 'down');
    assert.ok(up && up.span === 3 && up.level === 4 && up.glow, `${site}: the way up three tiles wide under its arch at its head (${JSON.stringify(up)})`);
    assert.ok(down && down.span === 3 && down.level === 2 && down.glow === '#a274ff', `${site}: the well under a violet arch (${JSON.stringify(down)})`);
    const rising = (L) => L.tiles.join('').split('').filter((ch) => ch === '^' || ch === '<').length;
    assert.ok(rising(arch.level) > rising(plain.level), `${site}: more of the flight (${rising(plain.level)} -> ${rising(arch.level)} tiles)`);
    const walls = (L) => L.tiles.join('').split('').filter((ch) => !L.legend[ch].walkable && !L.legend[ch].water).length;
    assert.equal(walls(arch.level), walls(plain.level), `${site}: the wider flight is laid on floor, never a wall`);
  }
});

// the walls' ragged tops (GDD §3.1 v1.98; the owner: "Implement the wall variations but no ribs"): the back walls rise and
// fall, piers stand taller with candles and an unlit flame, the near walls are broken down low, nothing on the tops is bones,
// it's the same every build, and ?walls=plain gives the level boxes as before
test('convert: a dungeon floor\'s walls rise and fall, piers lit by candles, the near walls low, no bones on the tops; walls=plain as before', () => {
  for (const site of ['barrows', 'proving_pens', 'sunken_chapel']) {   // (Wickham Keep's bailey stands whole since docs/dungeon-looks-plan.md item 2: below)
    const w = createSim(SEED, undefined, { scene: 'dungeon', site }).world;
    const a = convertWorld(w, { region: 'vale' }), b = convertWorld(w, { region: 'vale', walls: 'plain' }), c = convertWorld(w, { region: 'vale' });
    const walls = (L) => { const n = {}; L.heights.forEach((r, j) => [...r].forEach((h, i) => { if (h !== '0' && h !== '2' && L.tiles[j][i] !== ' ') n[h] = (n[h] || 0) + 1; })); return n; };
    const hp = walls(b.level), hr = walls(a.level);
    assert.ok((hp['6'] || 0) > 200 && !hp['9'] && !hp['8'], `${site}: plain walls one height`);
    assert.ok(hr['8'] > 10 && hr['3'] > 10 && hr['9'] > 0, `${site}: ragged walls rise (to 8, piers 9) and the near ones fall (to 3): ${JSON.stringify(hr)}`);
    const tops = a.level.objects.filter((o) => o.onWall);
    assert.ok(tops.length > 20 && tops.every((o) => !(o.opts && o.opts.kind === 'bones')), `${site}: dressed tops, no bones`);
    assert.ok(tops.filter((o) => o.type === 'fire').every((o) => o.opts.light === false), `${site}: a pier's flame takes no light`);
    assert.ok(a.sprites.some((q) => q.kind === 'candles'), `${site}: candles on the piers`);
    assert.ok(!b.level.objects.some((o) => o.onWall) && !b.sprites.some((q) => q.kind === 'candles'), `${site}: plain has nothing on the walls`);
    assert.deepEqual(c.level.heights, a.level.heights, `${site}: the same every build`);
  }
});

test('convert: the Vale\'s stone (docs/dungeon-looks-plan.md items 1, 2): the Barrows a barrow, the Keep\'s bailey whole under its parapet, its barracks a great hall', () => {
  const at = (site, d) => { const s0 = createSim(SEED, undefined, { scene: 'dungeon', site }); if (d) s0.restore({ ...JSON.parse(JSON.stringify(s0.snapshot())), depth: d }); return convertWorld(s0.world, { region: 'vale' }); };
  const pieces = (r) => r.sprites.find((q) => q.tavern)?.tavern.pieces || [], kinds = (r) => new Set(pieces(r).map((p) => p.k)), tiles = (r) => new Set(r.level.tiles.flatMap((row) => [...row]));
  for (const d of [0, 1]) {
    const r = at('barrows', d), t = tiles(r);
    assert.ok(t.has('Þ') && r.level.legend['Þ'].lip === 'barrow_turf' && r.level.legend['Þ'].top === 'grass_dark', `barrows ${d + 1}: drystone under turf`);
    assert.ok(t.has('þ') && t.has('ð') && !t.has('B') && !t.has('W'), `barrows ${d + 1}: slabs and earth underfoot, no brick`);
    assert.ok(kinds(r).has('bniche') && kinds(r).has('menhir'), `barrows ${d + 1}: its niches framed in timber, its columns standing stones`);
    assert.ok(!r.sprites.some((q) => q.prop === 'urnshelf' || q.prop === 'sarcophagus'), `barrows ${d + 1}: no shelf or coffin cards`);
  }
  assert.ok(tiles(at('barrows', 0)).has('Ð') && kinds(at('barrows', 0)).has('bshore'), 'the mouth cut earth, shored');
  assert.ok(kinds(at('barrows', 1)).has('bier'), 'the Long Gallery\'s dead on biers');
  const y = at('wickham_keep', 0), hy = new Set(y.level.heights.flatMap((row) => [...row]));
  assert.ok(tiles(y).has('Æ') && tiles(y).has('æ') && hy.has('a') && hy.has('3') && kinds(y).has('kparapet') && kinds(y).has('kmerlons'), 'the bailey: cobbles, curtain walls whole (10) and cut to a parapet (3), merlons on both');
  assert.ok(y.ambient.sun > 0 && y.ambient.sky[0] > 0.8, 'the bailey lit as a yard, a low sun');
  const h = at('wickham_keep', 1);
  assert.ok(tiles(h).has('Ø') && tiles(h).has('x') && kinds(h).has('surround') && kinds(h).has('beam') && h.level.objects.some((o) => o.type === 'hearth'), 'the barracks a great hall, hearth and frame; its cellars still rock');
});

test('convert: each Vale dungeon floor is dressed in its kit: its stone, its hour, its furniture in 3D or as our props, its lights', () => {
  const seen = new Map();
  for (const [site, floors] of [['barrows', 2], ['wickham_keep', 2], ['sunken_chapel', 2]]) for (let d = 0; d < floors; d++) {   // (2026-11-02: two floors each, authored)
    const s0 = createSim(SEED, undefined, { scene: 'dungeon', site }); if (d) s0.restore({ ...JSON.parse(JSON.stringify(s0.snapshot())), depth: d });
    const w = s0.world, { level, sprites } = convertWorld(w, { region: 'vale' }), kinds = new Map();
    for (const [, k] of w.props) kinds.set(k, (kinds.get(k) || 0) + 1);
    const types = new Set(level.objects.map((o) => o.type)), ours = new Set(sprites.map((q) => q.prop));
    // every brazier a stone brazier with real fire; no lamppost but an exit's
    assert.equal(level.objects.filter((o) => o.type === 'fire' && o.opts.kind === 'brazier' && !o.onWall).length, kinds.get('brazier') || 0, `${w.kit}: braziers`);   // (a pier's flame on a wall's top isn't the room's: convert.js ruinWalls)
    // each piece of its kit stood as one or the other
    for (const [k, n] of kinds) if (!/^stair|^exit$|^brazier$/.test(k)) assert.ok(ours.has(k) || n === 0 || [...types].length > 0, `${w.kit}: ${k}`);
    for (const k of ['standard', 'banner', 'saint', 'bound', 'font', 'sarcophagus', 'urnshelf', 'tent', 'bunk', 'altar']) if (kinds.has(k) && !(['urnshelf', 'sarcophagus', 'standard'].includes(k) && site === 'barrows')) assert.ok(ours.has(k), `${w.kit}: ${k} is our prop`);   // (the barrow's niches, biers and standards are built: below)
    if (site === 'barrows') { const built = new Set(sprites.filter((q) => q.tavern).flatMap((q) => q.tavern.pieces.map((p) => p.k))); for (const [k, b] of [['standard', 'bstd'], ['rack', 'brack'], ['guardian', 'bguard']]) if (kinds.has(k) || kinds.has(k + '_y')) assert.ok(built.has(b), `${w.kit}: ${k} built (${b}), not a card`); }   // (the final pass: the muster's racks and standards, the Barrow Door's guardians)
    for (const [k, t] of [['crates', 'crateStack'], ['barrels', 'barrel'], ['sacks', 'sacks'], ['boulder', 'rock'], ['stalagmite', 'crag'], ['pew', 'bench']]) if (kinds.has(k)) assert.ok(types.has(t), `${w.kit}: ${k} as ${t}`);
    // a light at each prop Emberlit lights
    const lit = ['lantern', 'candles', 'altar', 'circle', 'font'].reduce((n, k) => n + (kinds.get(k) || 0), 0);
    assert.ok(level.objects.filter((o) => o.type === 'light').length >= lit, `${w.kit}: lights`);
    const all = level.tiles.flatMap((r) => [...r]), built = ['B', 'W', 'C', 'Þ', 'Æ', 'Ø'].filter((c) => all.includes(c));
    seen.set(w.kit, { hour: level.environment.timeOfDay, walls: built, earth: all.includes('D') || all.includes('Ð'), rock: all.includes('x'), dressed: built.length > 0 });
    // the dressing pass: Luminati's own well, bench, shelves, campfire and table where it has them; a big piece's footprint
    // is nothing drawn; the broken floor sunk
    for (const [k, t] of [['well', 'well'], ['bench', 'bench'], ['shelf', 'shelf'], ['shelf_y', 'shelf'], ['cookfire', 'campfire'], ['map_table', 'table'], ['hen_cart', 'critters']]) if (kinds.has(k)) assert.ok(types.has(t), `${w.kit}: ${k} as ${t}`);
    assert.ok(!ours.has('block'), `${w.kit}: a footprint draws nothing`);
    if (kinds.has('pit')) assert.ok(level.heights.some((r) => r.includes('0') && /2/.test(r)), `${w.kit}: the broken floor sunk`);
  }
  assert.deepEqual([...seen.keys()], ['dig', 'gallery', 'bailey', 'barracks', 'nave', 'binding'], 'six floors, each its kit');
  assert.ok(seen.get('gallery').hour > seen.get('dig').hour && seen.get('bailey').hour < seen.get('binding').hour, 'warm and cold kits at their hours');
  // each place in its own stone (the dressing pass): the chapel's pale sandstone, the crypts' limestone, the dig's earth,
  // (its Chancel in the cult's rock: the cut goes down under the altar); since docs/dungeon-looks-plan.md items 1, 2 the
  // barrow's drystone and the keep's ashlar
  assert.ok(seen.get('nave').walls.includes('C') && seen.get('nave').rock, 'the nave in pale sandstone, the chancel in rock');
  assert.ok(seen.get('gallery').walls.includes('Þ') && seen.get('binding').walls.includes('W'), 'the barrow in drystone, the binding crypt in dressed limestone');
  assert.ok(seen.get('dig').earth && seen.get('bailey').walls.includes('Æ'), 'the dig in earth, the bailey in the keep\'s ashlar');
  // a floor dressed room by room: the Keep's barracks in dressed stone and the cave under its cellars in rock; the Chapel's
  // cut dug rough, its crypts built
  assert.ok(seen.get('barracks').dressed && seen.get('barracks').rock, 'the Keep\'s second floor: stone and rock');
  assert.ok(seen.get('binding').dressed && seen.get('binding').rock, 'the Chapel\'s second floor: the cut and the crypt');
});

test('convert: a town keeps its services as named houses, its walls raised (the Vale\'s a palisade on a bank) and its gate open', () => {
  const w = createSim(SEED, undefined, { scene: 'town', region: 'vale' }).world;
  const { level } = convertWorld(w);
  const named = level.objects.filter((o) => o.type === 'house' && o.name).map((o) => o.name).sort();
  assert.deepEqual(named, w.services.map((s) => s.name).sort());
  assert.ok(level.heights.some((r) => /3/.test(r)), 'the curtain wall\'s bank is raised');
  // (the owner, 2026-11-02: "bring back the wooden walls to thornwick? Save stone walls for another town") Thornwick's
  // curtain, towers and gate are its timber palisade on an earth bank (world doc §3.1): our own baked pieces stood on a
  // bank a step high, not raised stone; another land's town keeps its stone
  const raised = (lv) => { const t = new Map(); lv.heights.forEach((r, j) => [...r].forEach((h, i) => { const n = parseInt(h, 36); if (n >= 3 && lv.tiles[j][i] !== 'T') t.set(lv.tiles[j][i] + n, (t.get(lv.tiles[j][i] + n) || 0) + 1); })); return t; };
  const v = convertWorld(w, { region: 'vale' }), vale = raised(v.level), pieces = v.sprites.filter((q) => /^vale_(curtainy?|tower|gatehousey?)_\d/.test(q.id));
  assert.ok(vale.get('E3') > 50 && ![...vale.keys()].some((k) => /^k/.test(k)), `Thornwick's bank of earth, no stone: ${JSON.stringify([...vale])}`);
  assert.ok(pieces.some((q) => /curtain/.test(q.id)) && pieces.some((q) => /tower/.test(q.id)) && pieces.some((q) => /gatehouse/.test(q.id)), `its palisade, towers and gatehouse stood: ${pieces.length}`);
  const fens = createSim(SEED, undefined, { scene: 'town', region: 'fens' }).world, f = convertWorld(fens, { region: 'fens' });
  assert.ok(!f.sprites.some((q) => /_(curtainy?|tower|gatehousey?)_\d/.test(q.id)), 'another land\'s walls are not ours stood up');
});

test('hour: the sim\'s four parts of the day land on Luminati\'s dawn, day, dusk and night', () => {
  assert.equal(hourOf(0), 5);                       // dawn breaking
  assert.equal(hourOf(PART_S), 7.5);                // day
  assert.equal(hourOf(2 * PART_S), 17);             // dusk: Luminati's golden hour and sunset (Emberlit's dusk is a warm low sun)
  assert.equal(hourOf(3 * PART_S), 19.6);           // night: from its blue hour
  assert.equal(hourOf(DAY_S), 5);                   // and round again
  for (let t = 0; t < DAY_S; t += 37) { const h = hourOf(t); assert.ok(h >= 0 && h < 24); }
});

test('biomes: the Reach is drawn in ash and slag (Luminati\'s arid set and ours), the Heights in its snow and ice, the Vale in its grassland', () => {
  const tally = (region) => { const { level } = convertWorld(createSim(SEED, undefined, { scene: 'overland', region }).world, { region }); const t = {};
    for (const r of level.tiles) for (const ch of r) t[ch] = (t[ch] || 0) + 1;
    return { t, env: level.environment, trees: new Set(level.objects.filter((o) => o.type === 'tree').map((o) => o.opts.kind)), level }; };
  const reach = tally('reach'), heights = tally('heights'), vale = tally('vale');
  // (docs/art-critic-pass-reach.md: no orange sand, no green: ash, char, cracked dark earth, basalt hills, red rock in
  // the scree's patches, a little scrub; the trees dead)
  assert.equal(reach.env.climate, 'arid'); assert.ok(!reach.t.g && !reach.t.G && !reach.t.a && !reach.t.r && !reach.t.X, JSON.stringify(reach.t));
  assert.ok(reach.t.A > 0 && reach.t.H > 0 && reach.t.Q > 0 && reach.t['&'] > 0 && reach.t.M > 0 && reach.t.M < reach.t.Q / 2 && reach.t.L > 0 && !reach.t.y, JSON.stringify(reach.t));
  assert.ok([...reach.trees].every((k) => k === 'deadwood'), [...reach.trees].join());
  assert.equal(heights.env.season, 'winter'); assert.ok(heights.t.n > heights.t.q && heights.t.I > 0 && heights.t.N > 0 && !heights.t['~'], JSON.stringify(heights.t));
  assert.ok([...heights.trees].every((k) => ['snowpine', 'bare'].includes(k)), [...heights.trees].join());
  assert.ok(!vale.env.climate && !vale.env.season && vale.t.G > vale.t.g && vale.t.g > 0 && !vale.t.n && !vale.t.a, JSON.stringify(vale.t));   // (the Vale mostly dark grass: Emberlit's is olive)
  for (const x of [reach, heights, vale]) for (const ch of Object.keys(x.t)) assert.ok(x.level.legend[ch], `'${ch}' in the legend`);
});

test('the Reach\'s works: Ashgate\'s pithead wheel over its gate, the Cinderworks\' hall and stacks smoking, the Cold Seam\'s headframe; its houses in slag brick under rust', () => {
  const ov = convertWorld(createSim(SEED, undefined, { scene: 'overland', region: 'reach' }).world, { region: 'reach' });
  const ids = ov.sprites.map((q) => q.id);
  for (const id of ['reach_gatewheel', 'reach_works', 'reach_stack', 'reach_pithead']) assert.ok(ids.includes(id), id);
  assert.ok(!ids.includes('mine_0'), 'the Vale\'s mine is not the Cold Seam');
  assert.ok(ids.filter((i) => i === 'reach_stack').length >= 3, 'two stacks at the works and Furnace Nine\'s');
  assert.ok(ov.level.objects.filter((o) => o.type === 'emitter' && o.preset === 'smoke').length >= 4, 'smoke over the stacks and the hall');
  assert.ok(ov.level.objects.some((o) => o.type === 'fire' && o.opts.kind === 'embers'), 'embers in the char');
  const town = convertWorld(createSim(SEED, undefined, { scene: 'town', region: 'reach' }).world, { region: 'reach' }).level;
  const houses = town.objects.filter((o) => o.type === 'house');
  assert.ok(houses.length && houses.every((o) => ['slag_brick', 'charred_wall'].includes(o.opts.wall) && ['roof_rust', 'roof_charred'].includes(o.opts.roof)), JSON.stringify(houses.map((o) => [o.opts.wall, o.opts.roof])));
  assert.ok(town.tiles.some((r) => r.includes('Z')) && !town.tiles.some((r) => /[kc]/.test(r)), 'its walls and streets in slag and charcoal');
});

test('dungeons: the Reach\'s kits and themes have their own stone (the Cold Seam\'s pithead and warren, the Cinderworks, the Magma Vault)', async () => {
  const { createWorld } = await import('../src/sim/world.js'), { SITES } = await import('../src/sim/sites.js');
  for (const [site, depth] of [['cold_seam', 0], ['cold_seam', 1], ['scrag_warren', 0]]) {
    if (!SITES[site]) continue;                                   // (the Cold Seam is landing alongside)
    const w = createWorld(SEED, null, depth, site), { level } = convertWorld(w, { region: 'reach' });
    const t = new Set(level.tiles.join(''));
    assert.ok(!t.has('x') && !t.has('m'), `${site} ${depth} (${w.kit || w.theme}): no mossy default stone: ${[...t].join('')}`);
  }
});

test('dungeons: every plan kit has a look of its own, the Reach\'s other bands and the Fens\' kits no longer in the default stone', async () => {
  const { createWorld } = await import('../src/sim/world.js'), { SITES } = await import('../src/sim/sites.js');
  const want = { assay_yards: ['Z', 'с'], forgehall: ['j', 'O'], cinderworks: ['Z', 'O'], ninth_vault: ['j'], toadking_mound: ['u', 'u'], canal_locks: ['α', 'α'], drowned_abbey: ['β', 'β'] };
  for (const [site, walls] of Object.entries(want)) {
    if (!SITES[site]) continue;                                   // (the Reach's sites are landing alongside)
    walls.forEach((wall, depth) => {
      const w = createWorld(SEED, null, depth, site), { level } = convertWorld(w, { region: SITES[site].region }), t = new Set(level.tiles.join(''));
      assert.ok(t.has(wall), `${site} ${depth}: its walls '${wall}': ${[...t].join('')}`);
      assert.ok(!(t.has('x') && t.has('m') && t.has('k') && !t.has(wall)), `${site} ${depth}: not the default look`);
      for (const ch of t) assert.ok(level.legend[ch], `'${ch}' in the legend`);
    });
  }
  // the hot floors' vents: ember beds, no light of their own
  if (SITES.cinderworks) { const { level } = convertWorld(createWorld(SEED, null, 1, 'cinderworks'), { region: 'reach' }); assert.ok(level.objects.some((o) => o.type === 'fire' && o.opts.kind === 'embers' && !o.opts.light), 'the Magma Vault\'s vents'); }
});

test('the Reach\'s site doors on the overland are its own pieces, and Furnace Nine\'s yard is ringed with slag', () => {
  const ov = convertWorld(createSim(SEED, undefined, { scene: 'overland', region: 'reach' }).world, { region: 'reach' }), ids = ov.sprites.map((q) => q.id);
  for (const id of ['reach_assayhouse', 'reach_forgedoor', 'reach_ninthdoor', 'reach_vaultmouth', 'reach_slagheap']) assert.ok(ids.includes(id), id);
  for (const id of ['chapelruin_0', 'ruin', 'reach_keep_1']) assert.ok(!ids.includes(id), `${id} is not a Reach door`);
});

test('brightness: the Vale\'s parts of the day at the owner\'s levels, eased from one to the next', () => {
  // (the owner, 2026-11-02: "Day 75, dusk 55 and night 40", fitted by captures: docs/luminati-port-plan.md §13)
  for (const k of [BRIGHT.town, BRIGHT.overland]) {
    for (let p = 0; p < 4; p++) assert.ok(Math.abs(brightAt(k, (p + 0.5) * PART_S) - k[p]) < 1e-9);   // each part's middle: its own
    assert.ok(k[2] > k[1], 'dusk lifted above day (Luminati\'s dusk sat a fifth under Emberlit\'s)');
    let last = brightAt(k, 0);
    for (let t = 1; t <= DAY_S; t += 1) {                           // no jump at a part's edge: a second moves it under 0.3 %
      const b = brightAt(k, t); assert.ok(b > 0 && Math.abs(Math.log(b / last)) < 0.003, `t ${t}: ${last} → ${b}`); last = b;
    }
  }
  assert.ok(BRIGHT.overland[3] > BRIGHT.town[3], 'the overland\'s night has no windows and lamps: it takes the larger multiply');
});

test('the Brightness dial (the owner, 2026-11-04: "a setting for me to dial in brightness for day, dusk, dawn and night"): a percentage a part over the shipped look, kept per device', async () => {
  const { brightFor, PARTS } = await import('../src/render3d/bright.js');
  const { readGraphics, writeGraphics, BRIGHT_MIN, BRIGHT_MAX } = await import('../src/render3d/settings.js');
  assert.deepEqual([...PARTS], ['dawn', 'day', 'dusk', 'night']);
  assert.deepEqual(brightFor('vale', 'town', null), BRIGHT.town);                  // no dial: as shipped
  assert.deepEqual(brightFor('vale', 'overland', { dawn: 100, day: 100, dusk: 100, night: 100 }), BRIGHT.overland);
  const k = brightFor('vale', 'overland', { dawn: 100, day: 150, dusk: 50, night: 100 });
  assert.ok(Math.abs(k[1] - BRIGHT.overland[1] * 1.5) < 1e-12 && Math.abs(k[2] - BRIGHT.overland[2] * 0.5) < 1e-12 && k[0] === BRIGHT.overland[0]);
  assert.deepEqual(brightFor('fens', 'town', { dawn: 100, day: 200, dusk: 100, night: 100 }), [1, 2, 1, 1]);   // the other regions: 1, dialled the same
  // the store: a fresh device reads 100 each; a part's patch keeps the others; values clamp to the range and whole steps
  const mem = new Map();
  globalThis.localStorage = /** @type {any} */ ({ getItem: (x) => mem.get(x) ?? null, setItem: (x, v) => mem.set(x, String(v)) });
  try {
    assert.deepEqual(readGraphics().bright, { dawn: 100, day: 100, dusk: 100, night: 100 });
    writeGraphics({ bright: /** @type {any} */ ({ dusk: 140 }) });
    writeGraphics({ bright: /** @type {any} */ ({ night: 62 }) });
    assert.deepEqual(readGraphics().bright, { dawn: 100, day: 100, dusk: 140, night: 60 });
    writeGraphics({ bright: /** @type {any} */ ({ day: 9999, dawn: -3 }) });
    assert.deepEqual(readGraphics().bright, { dawn: BRIGHT_MIN, day: BRIGHT_MAX, dusk: 140, night: 60 });
    writeGraphics({ dof: 'off' });                                                // another setting leaves the dial be
    assert.equal(readGraphics().bright.dusk, 140);
    mem.set('emberfall.graphics', '{"bright":{"day":"x"}}');                      // unreadable: as shipped
    assert.equal(readGraphics().bright.day, 100);
  } finally { delete globalThis.localStorage; }
});

test('world.js settings() still applies every Graphics key the game hands it (2026-11-13: an edit for Quality cut its tail, and the depth of field stayed on whatever the menu said)', async () => {
  const { readFileSync } = await import('node:fs');
  const src = readFileSync(new URL('../tools/render3d/world.js', import.meta.url), 'utf8'), at = src.indexOf('  settings(o = {}) {'), body = src.slice(at, src.indexOf('\n  },', at));
  for (const k of ['o.dof', 'o.res', 'o.quality', 'o.figures', 'o.landmarks', 'o.bright', 'Object.assign(S.dof']) assert.ok(body.includes(k), `settings() handles ${k}`);
});

test('the menu\'s Quality (the owner: "a high and low graphics setting"): low by default on a touch screen, high elsewhere; kept per device', async () => {
  const { readGraphics, writeGraphics } = await import('../src/render3d/settings.js');
  const mem = new Map(), mm = globalThis.matchMedia;
  globalThis.localStorage = /** @type {any} */ ({ getItem: (x) => mem.get(x) ?? null, setItem: (x, v) => mem.set(x, String(v)) });
  try {
    assert.equal(readGraphics().quality, 'high', 'no touch screen: high');
    globalThis.matchMedia = /** @type {any} */ ((q) => ({ matches: q === '(pointer: coarse)' }));
    assert.equal(readGraphics().quality, 'low', 'a phone: low');
    writeGraphics({ quality: 'high' }); assert.equal(readGraphics().quality, 'high', 'chosen: kept, phone or not');
    writeGraphics({ dof: 'off' }); assert.equal(readGraphics().quality, 'high', 'another setting leaves it be');
    mem.set('emberfall.graphics', '{"quality":"ultra","shadow":"sharp"}'); assert.equal(readGraphics().quality, 'low', 'unreadable: the device\'s default');
    writeGraphics({ dof: 'soft' }); assert.ok(!('shadow' in JSON.parse(mem.get('emberfall.graphics'))), 'the old shadow choice dropped at the next write');
  } finally { delete globalThis.localStorage; if (mm) globalThis.matchMedia = mm; else delete globalThis.matchMedia; }
});

test('the menu\'s Hit feel (the feel pass): full by default, light half, off none; kept per device, an unknown value read as full', async () => {
  const { readGraphics, writeGraphics, feelK } = await import('../src/render3d/settings.js');
  assert.deepEqual([feelK('full'), feelK('light'), feelK('off')], [1, 0.5, 0]);
  const mem = new Map();
  globalThis.localStorage = /** @type {any} */ ({ getItem: (x) => mem.get(x) ?? null, setItem: (x, v) => mem.set(x, String(v)) });
  try {
    assert.equal(readGraphics().feel, 'full');
    writeGraphics({ feel: 'off' }); assert.equal(readGraphics().feel, 'off');
    writeGraphics({ dof: 'off' }); assert.equal(readGraphics().feel, 'off', 'another setting leaves it be');
    mem.set('emberfall.graphics', '{"feel":"loud"}'); assert.equal(readGraphics().feel, 'full');
  } finally { delete globalThis.localStorage; }
});

test('the menu\'s Frame rate (the owner, 2026-11-09): off by default, on when shown; kept per device, an unknown value read as off', async () => {
  const { readGraphics, writeGraphics } = await import('../src/render3d/settings.js');
  const mem = new Map();
  globalThis.localStorage = /** @type {any} */ ({ getItem: (x) => mem.get(x) ?? null, setItem: (x, v) => mem.set(x, String(v)) });
  try {
    assert.equal(readGraphics().fps, 'off');
    writeGraphics({ fps: 'on' }); assert.equal(readGraphics().fps, 'on');
    writeGraphics({ feel: 'light' }); assert.equal(readGraphics().fps, 'on', 'another setting leaves it be');
    mem.set('emberfall.graphics', '{"fps":"maybe"}'); assert.equal(readGraphics().fps, 'off');
  } finally { delete globalThis.localStorage; }
});

test('the menu\'s Graphics: the resolution, sharp unless chosen; kept per device, apart from the other settings; an unreadable one is sharp', async () => {
  const { readGraphics, writeGraphics } = await import('../src/render3d/settings.js');
  const mem = new Map();
  globalThis.localStorage = /** @type {any} */ ({ getItem: (x) => mem.get(x) ?? null, setItem: (x, v) => mem.set(x, String(v)) });
  try {
    assert.equal(readGraphics().res, 'sharp');
    writeGraphics({ res: 'balanced' }); assert.equal(readGraphics().res, 'balanced');
    writeGraphics({ dof: 'off' }); assert.equal(readGraphics().res, 'balanced', 'another setting leaves it be');
    writeGraphics({ res: 'fast' }); assert.equal(readGraphics().res, 'fast');
    mem.set('emberfall.graphics', '{"res":"ultra"}'); assert.equal(readGraphics().res, 'sharp');
  } finally { delete globalThis.localStorage; }
});

test('Luminati only (docs/luminati-only-cleanup.md): Graphics holds no renderer; a device that chose Emberlit before keeps its other settings, and the old choice is dropped at the next write', async () => {
  const { readGraphics, writeGraphics } = await import('../src/render3d/settings.js');
  const mem = new Map();
  globalThis.localStorage = /** @type {any} */ ({ getItem: (x) => mem.get(x) ?? null, setItem: (x, v) => mem.set(x, String(v)) });
  try {
    mem.set('emberfall.graphics', '{"renderer":"emberlit","dof":"off"}');   // (a device that chose Emberlit before)
    assert.equal(readGraphics().dof, 'off', 'the other settings survive');
    assert.equal(/** @type {any} */ (readGraphics()).renderer, undefined);
    writeGraphics({ feel: 'light' }); assert.ok(!/renderer/.test(mem.get('emberfall.graphics')), 'the old choice is dropped on the next write');
  } finally { delete globalThis.localStorage; }
});

test('the stairs, seen across the room (the owner, 2026-11-04: "The stairs arent obvious enough"): a glow at the head of the way up, daylight on a first floor; the well lit violet', () => {
  for (const site of ['barrows', 'wickham_keep', 'sunken_chapel']) {
    const s0 = createSim(SEED, undefined, { scene: 'dungeon', site }), first = convertWorld(s0.world).level;
    const glow = (lv, c) => lv.objects.filter((o) => o.type === 'light' && o.color === c);
    assert.equal(glow(first, '#ffe6b0').length, 1, `${site}: the way out's daylight`);
    assert.equal(glow(first, '#a274ff').length, 1, `${site}: the well's violet light`);
    assert.ok(glow(first, '#a274ff')[0].intensity >= 10, `${site}: bright enough to read across the room`);
    s0.restore({ ...JSON.parse(JSON.stringify(s0.snapshot())), depth: 1, floors: [] });
    const last = convertWorld(s0.world).level;
    assert.equal(glow(last, '#ffc27a').length, 1, `${site} floor 2: the way up's lamp, not daylight`);
    assert.equal(glow(last, '#a274ff').length, 0, `${site} floor 2: the last, no well`);
  }
});

test('the camera\'s zoom (the owner: "zoom in and out … by at least 33%"): 100 % by default, a third and more each way, kept per device, clamped', async () => {
  const { readGraphics, writeGraphics, ZOOM_PCT_MIN, ZOOM_PCT_MAX } = await import('../src/render3d/settings.js');
  const src = (await import('node:fs')).readFileSync('src/render/renderer.js', 'utf8');
  const [, lo, hi] = /ZOOM_MIN = ([\d.]+), ZOOM_MAX = ([\d.]+)/.exec(src) || [];
  assert.ok(+lo <= 0.67 && +hi >= 1.33, `the renderer's range ${lo}–${hi}: at least a third each way`);
  assert.equal(ZOOM_PCT_MIN, Math.round(+lo * 100)); assert.equal(ZOOM_PCT_MAX, Math.round(+hi * 100));
  const mem = new Map();
  globalThis.localStorage = /** @type {any} */ ({ getItem: (x) => mem.get(x) ?? null, setItem: (x, v) => mem.set(x, String(v)) });
  try {
    assert.equal(readGraphics().zoom, 100);
    writeGraphics({ zoom: 133.4 }); assert.equal(readGraphics().zoom, 133);
    writeGraphics({ dof: 'off' }); assert.equal(readGraphics().zoom, 133, 'another setting leaves the zoom be');
    writeGraphics({ zoom: 500 }); assert.equal(readGraphics().zoom, ZOOM_PCT_MAX);
    writeGraphics({ zoom: 10 }); assert.equal(readGraphics().zoom, ZOOM_PCT_MIN);
    mem.set('emberfall.graphics', '{"zoom":"x"}'); assert.equal(readGraphics().zoom, 100, 'unreadable: the default');
  } finally { delete globalThis.localStorage; }
});

// the Bowl as the Quarry Ring (the owner chose B, docs/bowl-arena-proposal.md §12; convert.js arena): its sand at the
// floor's height under every tile of it, the ledges stepping up behind (the far side), nothing standing on the camera's
// side (the level-design rules §1.1), the stair up into the north face, lit as a day outdoors
test('convert: the Bowl is the Quarry Ring: sand at floor height, ledges behind, the near side low, a day outdoors', async () => {
  const { createWorld } = await import('../src/sim/world.js');
  const w = createWorld(SEED, undefined, 0, 'bowl'), { level, origin } = convertWorld(w);
  assert.ok(w.arena && level.width <= MAX_TILES / 2 && level.depth <= MAX_TILES / 2);
  const r = w.level.descentRoom, A = (r.x1 - r.x0 + 1) / 2, B = (r.y1 - r.y0 + 1) / 2, cx = (r.x0 + r.x1 + 1) / 2, cy = (r.y0 + r.y1 + 1) / 2;
  let sand = 0, farTop = 0, nearTop = 0;
  for (let j = 0; j < level.depth; j++) for (let i = 0; i < level.width; i++) {
    const x = origin.x + 2 * i + 1, y = origin.y + 2 * j + 1, h = parseInt(level.heights[j][i], 36), ch = level.tiles[j][i];
    const c = w.level.cells.get(`${x},${y}`), u = (x - cx) / A, v = (y - cy) / B, p = Math.hypot(u, v);
    if (c && c.kind === 'floor' && !level.legend[ch].stairs) { assert.equal(h, 2, `the sand flat at ${x},${y}`); if (ch === 's') sand++; }
    if (p > 1.15 && (u + v) / p > 0.9) nearTop = Math.max(nearTop, h);        // (straight toward the camera)
    if (p > 1.15 && (u + v) / p < -0.9) farTop = Math.max(farTop, h);
  }
  assert.ok(sand > 300, `the sand drawn (${sand} tiles)`);
  assert.ok(farTop >= 17, `the ledges rise behind it (${farTop})`); assert.ok(nearTop <= 3, `the camera's side kept low (${nearTop})`);
  assert.ok(level.tiles.some((row) => [...row].some((ch) => level.legend[ch].stairs === 'N')), 'the stair up into the north face');
  assert.equal(level.environment.interior, false); assert.equal(level.environment.climate, 'arid');
  assert.ok(level.environment.timeOfDay > 9 && level.environment.timeOfDay < 14, 'a bright day');
  for (const t of ['fence', 'garland', 'marketStall', 'tree']) assert.ok(level.objects.some((o) => o.type === t), `${t}s round it`);
});

// (the final art pass, docs/art-final-fixes.md "Places and effects") the pieces that close the critics' open items: the
// Tidemark's beach running into the sea on a shelf, its surf where the shelf goes under; the Gull Isles' dunes as mounds;
// the Toadking's Mound's hulls on its walls; the Vale's red tile weathered; Thornwick's plaques' houses named
test('convert: the final pass: the beach shelf, the dunes, the Mound\'s hulls, the Vale\'s old tile', () => {
  const pieces = (r) => r.sprites.filter((q) => q.tavern).flatMap((q) => q.tavern.pieces);
  const tm = createSim(SEED, undefined, { scene: 'overland', region: 'tidemark' }), tp = pieces(convertWorld(tm.world, { region: 'tidemark' }));
  const shelves = tp.filter((p) => p.k === 'beachshelf'), surf = tp.filter((p) => p.k === 'surf');
  assert.ok(shelves.length > 50, `the beach shelved into the sea (${shelves.length})`);
  for (const s of shelves) assert.ok(s.top - s.y >= 0.2 && Number.isFinite(s.x0 + s.z0 + s.x1 + s.z1), 'a shelf over the water, from its sand\'s lip');
  assert.ok(surf.some((p) => p.off > 0), 'the surf laid out where the shelf goes under');
  assert.ok(!tp.some((p) => p.k === 'shelf'), 'never the tavern\'s plate shelf\'s kind (its pieces read x, y, z, not a run)');
  const gi = createSim(SEED, undefined, { scene: 'dungeon', region: 'tidemark', site: 'gull_isles' }), dunes = pieces(convertWorld(gi.world, { region: 'tidemark' })).filter((p) => p.k === 'dune');
  assert.ok(dunes.length > 20 && dunes.every((d) => d.h > 0 && d.h <= 0.5), `the dunes' steps rounded (${dunes.length})`);
  const tk = createSim(SEED, undefined, { scene: 'dungeon', region: 'fens', site: 'toadking_mound' }), hulls = pieces(convertWorld(tk.world, { region: 'fens' })).filter((p) => p.k === 'beachboat' && p.keel);
  assert.ok(hulls.length > 5 && hulls.every((h) => Number.isFinite(h.y)), `upturned hulls on the Mound's walls (${hulls.length})`);
  const vt = createSim(SEED, undefined, { scene: 'town', region: 'vale' }), houses = convertWorld(vt.world, { region: 'vale' }).level.objects.filter((o) => o.type === 'house');
  assert.ok(!houses.some((o) => o.opts.roof === 'roof_red') && houses.some((o) => o.opts.roof === 'roof_oldtile'), 'Thornwick\'s red tile weathered');
  assert.ok(vt.world.services.every((sv) => houses.some((o) => o.name === sv.name)), 'every service\'s house named, for its plaque on its roof (hybrid.js serviceTop)');
});

test('a dungeon is drawn as its own site\'s land, not the page\'s (the final critic\'s H1: every dungeon lit as the Vale\'s in play)', () => {
  assert.equal(regionOfWorld({ kind: 'dungeon', site: 'drowned_abbey' }, 'vale'), 'fens');
  assert.equal(regionOfWorld({ kind: 'dungeon', site: 'ember_throne' }, 'vale'), 'heights');
  assert.equal(regionOfWorld({ kind: 'dungeon', site: 'barrows' }, 'fens'), 'vale');
  assert.equal(regionOfWorld({ kind: 'overland', region: 'reach' }, 'vale'), 'reach');
  assert.equal(regionOfWorld({ kind: 'stage' }, 'tidemark'), 'tidemark');   // (no site, no region: the page's)
});

test('a number over a fighter is short past 10,000 (the final critic: endgame hits ran to 7 digits)', async () => {
  const { shortNum } = await import('../src/render/renderer.js');
  assert.deepEqual([7, 9999, 10000, 34405, 121841, 3852157, -45000].map(shortNum), ['7', '9999', '10k', '34.4k', '121k', '3.85M', '-45k']);
});

test('Luminati\'s settings are set by its setters where it has them: the sun\'s shadow box sized, not only named (the AAA evaluation, 2026-12-24)', async () => {
  const { readFileSync, readdirSync } = await import('node:fs'), dir = new URL('../tools/render3d/', import.meta.url);
  const files = ['world.js', ...readdirSync(new URL('look/', dir)).filter((f) => f.endsWith('.js')).map((f) => 'look/' + f)];
  for (const f of files) assert.ok(!/\._shadowExtent\s*=[^=]/.test(readFileSync(new URL(f, dir), 'utf8')), `${f} sets the field behind LightingSystem's shadowExtent: its camera and its texel snap would disagree`);
  assert.match(readFileSync(new URL('world.js', dir), 'utf8'), /lighting\.shadowExtent = 34;/);
});
