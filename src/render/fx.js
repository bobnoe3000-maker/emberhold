// fx.js — weapon and impact effects, drawn as light into the window G-buffer's EMISSIVE
// plane after the figures are stamped, so they bloom and light nothing but themselves.
//
// Separate from the baked sprites on purpose: the atlas bake (tools/actor-lab) records
// where each held weapon's tip and grip are in every cell (meta.anchors), and the effects
// are drawn from those at runtime — so a style is data (colour, which clip gets a trail,
// a glint or a cast shimmer) and skills and spells can reuse the same primitives later.
//
//   arc   — a ribbon swept by the blade tip over the swing (slices, chops, the spin)
//   stab  — a glint at the point as the thrust lands
//   cast  — a shimmer gathering at the staff crown through the wind-up, a flash on release
//   shot  — a muzzle flash at the crossbow's nose
//   heavy — any heavy clip adds an impact flash at the tip on its impact frame
//   hit sparks — spray from the struck figure away from the attacker (combat 'hit')
//   (v1.47, "a bit more dynamic visually, like an ARPG") — a bolt's trail, its halo and the glow it throws on the
//   floor; a burst where it lands; a shockwave at the feet of a heavy blow or a crit; a foe's last light going up
//
// Depth: each mark carries the depth the figure it belongs to was stamped at, nudged in
// front or behind by the anchor's z, so a blade swung behind the body tucks under it and
// anything standing nearer covers the effect (dimmed, not cut, so a glow still reads).

// saturated on purpose: bloom and the tonemap wash light toward white, so the hue has to be strong to survive
const STEEL = [185, 210, 255], WARM = [255, 170, 90], VERDANT = [120, 255, 170], ARCANE = [110, 140, 255], FIRE = [255, 120, 30];
const SOUL = [120, 255, 150], BILE = [190, 230, 110], MUZZLE = [255, 200, 120], SOULCAST = [80, 255, 130], HOLY = [255, 214, 120];
const REDHAND = [255, 92, 70], EMBER = [255, 140, 40];   // (art pass 9) the Company's red; the Cult's ember

// a projectile's colour by its kind (the sim's bolt kinds: battle.js), for its trail, halo, floor glow and burst
const THUD_DUST = [196, 176, 142];   // (an arrow's thud: the floor's dust, burst)
export const BOLT_RGB = { fire: [255, 130, 40], soul: [170, 130, 255], hex: [150, 240, 90], spirit: [120, 235, 215], marsh: [190, 240, 200], bolt: [200, 210, 230], arrow: [235, 225, 200], web: [232, 230, 214], firespit: [255, 110, 30], pitch: [255, 150, 50], tally: [230, 190, 110] };   // (tally: a tallyman's thrown tally-weight, Hollin Ford Barn: a dull brass glint, not a bolt's light)   // (web: v1.58, a spinner's spat silk; pitch: v1.154, an engineer's pot, lit)

// per atlas: effect per attack clip, colours; spark = the colour of the sparks its blows raise
export const FX_STYLES = {
  hero_knight:      { col: STEEL, attack: 'arc', attack2: 'arc', heavy: 'arc', spark: [255, 238, 205] },
  hero_barbarian:   { col: WARM, attack: 'arc', attack2: 'arc', heavy: 'arc', spark: [255, 196, 120], wide: 1.25 },
  hero_rogue:       { col: VERDANT, attack: 'stab', attack2: 'arc', heavy: 'arc', spark: [215, 255, 225], thin: true },
  hero_rogue_bow:     { col: VERDANT, spark: [215, 255, 225] },   // a bow: no flash, the arrow is the effect
  hero_rogue_longbow: { col: VERDANT, spark: [215, 255, 225] },
  hero_rogue_xbow:    { col: MUZZLE, attack: 'shot', attack2: 'shot', heavy: 'shot', spark: [215, 255, 225] },
  hero_rogue_hxbow:   { col: MUZZLE, attack: 'shot', attack2: 'shot', heavy: 'shot', spark: [215, 255, 225] },
  hero_cleric:      { col: HOLY, attack: 'arc', attack2: 'arc', heavy: 'arc', spark: [255, 236, 180], wide: 1.15 },   // the mace: short, heavy, warm gold
  hero_shaman:      { col: [150, 235, 215], attack: 'cast', attack2: 'cast', heavy: 'cast', spark: [180, 255, 230] },   // (v1.19) a spirit bolt, pale green-white
  hero_mage:        { col: ARCANE, attack: 'cast', attack2: 'cast', heavy: 'cast', heavyCol: FIRE, spark: [175, 195, 255], heavySpark: [255, 170, 80] },
  skeleton_warrior: { col: SOUL, attack: 'arc', attack2: 'arc', heavy: 'arc', spark: [200, 255, 210] },
  skeleton_minion:  { col: BILE, attack: 'arc', attack2: 'arc', heavy: 'arc', spark: [225, 240, 190] },
  skeleton_rogue:   { col: MUZZLE, attack: 'shot', attack2: 'shot', heavy: 'shot', spark: [255, 225, 170] },
  skeleton_mage:    { col: SOULCAST, attack: 'cast', attack2: 'cast', heavy: 'cast', spark: [150, 255, 180] },
  // (art pass 9) the human foes and the bosses swung and cast with nothing drawn: the same primitives, in their colours
  redhand_cutthroat: { col: REDHAND, attack: 'stab', attack2: 'arc', heavy: 'arc', spark: [255, 205, 180], thin: true },
  redhand_brute:     { col: REDHAND, attack: 'arc', attack2: 'arc', heavy: 'arc', spark: [255, 190, 150], wide: 1.25 },
  redhand_crossbow:  { col: MUZZLE, attack: 'shot', attack2: 'shot', heavy: 'shot', spark: [255, 225, 170] },
  cinder_acolyte:    { col: EMBER, attack: 'cast', attack2: 'cast', heavy: 'cast', spark: [255, 170, 80] },
  // (v1.19) the hill goblins: a skirmisher's knife, a bruiser's axe, a poacher's bow, a hexer's green
  goblin_skirmisher: { col: VERDANT, attack: 'stab', attack2: 'arc', heavy: 'arc', spark: [215, 240, 170], thin: true },
  goblin_bruiser:    { col: WARM, attack: 'arc', attack2: 'arc', heavy: 'arc', spark: [255, 210, 150], wide: 1.1 },
  goblin_archer:     { col: VERDANT, spark: [215, 240, 170] },
  goblin_hexer:      { col: BILE, attack: 'cast', attack2: 'cast', heavy: 'cast', spark: [170, 255, 120] },
  // (M8) the Fens' own: a ghoul's claws, a bill-hook, a fowling crossbow, a marsh-light; the harvester's cage-pole, the drowned
  fen_ghoul:         { col: BILE, attack: 'arc', attack2: 'arc', heavy: 'arc', spark: [215, 225, 180], thin: true },
  reed_cutter:       { col: WARM, attack: 'arc', attack2: 'arc', heavy: 'stab', spark: [255, 210, 150], wide: 1.2 },
  reed_fowler:       { col: MUZZLE, attack: 'shot', attack2: 'shot', heavy: 'shot', spark: [255, 225, 170] },
  bog_witch:         { col: [200, 240, 205], attack: 'cast', attack2: 'cast', heavy: 'cast', spark: [210, 245, 215] },
  cult_harvester:    { col: [190, 160, 255], attack: 'arc', attack2: 'arc', heavy: 'stab', spark: [215, 200, 255], wide: 1.2 },
  drowned_brother:   { col: [140, 220, 230], attack: 'arc', attack2: 'arc', heavy: 'arc', spark: [200, 240, 245] },
  drowned_cantor:    { col: [140, 220, 230], attack: 'cast', attack2: 'cast', heavy: 'cast', spark: [190, 235, 245] },
  // (v1.58) the vermin: a rat's teeth and claws, a spider's fangs, a spinner's silk spat
  vermin_rat:        { col: [230, 205, 180], attack: 'stab', attack2: 'arc', heavy: 'arc', spark: [240, 220, 200], thin: true },
  vermin_gutter:     { col: [230, 205, 180], attack: 'stab', attack2: 'arc', heavy: 'arc', spark: [240, 220, 200], wide: 1.15 },
  vermin_spider:     { col: [205, 225, 150], attack: 'stab', attack2: 'stab', heavy: 'arc', spark: [225, 240, 180], wide: 1.2 },
  vermin_spinner:    { col: [232, 230, 214], attack: 'cast', attack2: 'cast', heavy: 'cast', spark: [240, 238, 225] },
  // (v1.59) the bestiary: the beetle's spat fire and its mandibles, the goblin's raking claws, the wraith's cold claws, the
  // golem's stone fists (grit, and its core's fire in a heavy blow), the Rat King's teeth, the Spider Queen's fangs
  creature_firebeetle: { col: [255, 150, 70], attack: 'cast', attack2: 'stab', heavy: 'arc', heavyCol: FIRE, spark: [255, 170, 90], heavySpark: [255, 110, 30], burn: true },
  creature_goblin:   { col: [235, 215, 180], attack: 'arc', attack2: 'stab', heavy: 'arc', spark: [245, 225, 195], thin: true },
  creature_wraith:   { col: [140, 240, 210], attack: 'arc', attack2: 'arc', heavy: 'arc', spark: [175, 250, 225], heavySpark: [120, 240, 200], wide: 1.3 },
  creature_golem:    { col: [205, 195, 175], attack: 'arc', attack2: 'arc', heavy: 'arc', heavyCol: EMBER, spark: [215, 205, 185], heavySpark: [255, 160, 70], wide: 1.6, quake: true },
  // (v1.83) the toads: a mire toad's tongue flicked and its bite, its leap a splash of the mound's mud; the gulper's barbed
  // tongue thrown at its mark (a thrust), its fangs, its whole weight come down (the room shakes)
  creature_toad:     { col: [214, 196, 140], attack: 'stab', attack2: 'arc', heavy: 'arc', spark: [224, 206, 160], heavySpark: [150, 120, 70], wide: 1.15 },
  creature_gulper:   { col: [226, 150, 140], attack: 'stab', attack2: 'arc', heavy: 'arc', spark: [236, 190, 170], heavySpark: [150, 120, 70], wide: 1.45, quake: true },
  // (a PROTOTYPE, docs/dream-region-proposal.md) the Lampdream's dreads: the Wickwife's shears (her snip in the wick's
  // tallow), the Sheeted's weight, the Hush's touch (thin, chalk), the Open Door's slam (the room shakes), the Last Word's
  // sleeve (ash)
  creature_wickwife: { col: [255, 214, 150], attack: 'stab', attack2: 'stab', heavy: 'arc', spark: [255, 226, 170], heavySpark: [255, 196, 106], thin: true },
  creature_sheeted:  { col: [214, 210, 202], attack: 'arc', attack2: 'arc', heavy: 'arc', spark: [224, 220, 212], wide: 1.5, quake: true },
  creature_hush:     { col: [236, 232, 226], attack: 'stab', attack2: 'stab', heavy: 'stab', spark: [240, 236, 230], thin: true },
  creature_opendoor: { col: [190, 160, 130], attack: 'arc', attack2: 'stab', heavy: 'arc', spark: [210, 180, 150], wide: 1.3, quake: true },
  npc_sleeper:       { col: [214, 208, 198], attack: 'arc', attack2: 'arc', heavy: 'arc', spark: [224, 218, 208] },   // (its hands, reaching)
  boss_lastword:     { col: [200, 194, 186], attack: 'arc', attack2: 'arc', heavy: 'arc', spark: [210, 204, 196], wide: 1.4 },
  boss_ratking:      { col: [230, 205, 180], attack: 'stab', attack2: 'arc', heavy: 'arc', spark: [240, 220, 200], wide: 1.3 },
  // (v1.53) the Cold Seam's: the slag hauler's coal shovel swung, its heavy a load tipped (the room shakes); Gritch's claws
  // and his tally-stick, in his lamp's brass
  enemy_hauler:      { col: [214, 180, 140], attack: 'arc', attack2: 'arc', heavy: 'arc', spark: [255, 170, 90], heavySpark: [255, 120, 40], wide: 1.3, quake: true },
  boss_foreman:      { col: [240, 200, 120], attack: 'arc', attack2: 'stab', heavy: 'arc', spark: [255, 215, 140], wide: 1.25 },
  // (the rest of Act III) the Assay's sword and crossbow in its brass, a renegade's pick, a forge-wight's hot sledge, a
  // cinder hound's lit bite, a furnace-priest's censer; the Weighmaster's pan on its chain, Oruth's hammer (the room
  // shakes), Morrow Vane's thin blade, the Stoker's red-hot rake, Furnace Nine's fists of iron
  enemy_assay_guard: { col: [235, 205, 140], attack: 'arc', attack2: 'arc', heavy: 'arc', spark: [250, 225, 170] },
  enemy_assay_xbow:  { col: MUZZLE, attack: 'shot', attack2: 'shot', heavy: 'shot', spark: [255, 225, 170] },
  enemy_renegade:    { col: WARM, attack: 'arc', attack2: 'arc', heavy: 'arc', spark: [255, 200, 140], wide: 1.1 },
  enemy_forgewight:  { col: EMBER, attack: 'arc', attack2: 'arc', heavy: 'arc', heavyCol: FIRE, spark: [255, 170, 80], heavySpark: [255, 120, 40], wide: 1.15 },
  creature_cinderhound: { col: EMBER, attack: 'stab', attack2: 'arc', heavy: 'arc', spark: [255, 170, 90], heavySpark: [255, 120, 40], burn: true },
  enemy_furnacepriest: { col: EMBER, attack: 'cast', attack2: 'cast', heavy: 'cast', heavyCol: FIRE, spark: [255, 170, 80], heavySpark: [255, 120, 40] },
  boss_weighmaster:  { col: [240, 205, 130], attack: 'arc', attack2: 'arc', heavy: 'arc', spark: [255, 225, 160], wide: 1.3 },
  boss_oruth:        { col: EMBER, attack: 'arc', attack2: 'arc', heavy: 'arc', heavyCol: FIRE, spark: [255, 180, 90], heavySpark: [255, 120, 40], wide: 1.5, quake: true },
  boss_morrow_vane:  { col: [210, 220, 240], attack: 'stab', attack2: 'arc', heavy: 'arc', spark: [235, 240, 255], thin: true },
  boss_stoker:       { col: EMBER, attack: 'arc', attack2: 'arc', heavy: 'stab', heavyCol: FIRE, spark: [255, 170, 80], heavySpark: [255, 120, 40], wide: 1.3 },
  boss_furnace_nine: { col: [205, 190, 175], attack: 'arc', attack2: 'arc', heavy: 'arc', heavyCol: FIRE, spark: [255, 170, 90], heavySpark: [255, 110, 30], wide: 1.6, quake: true, burn: true },
  // (v1.150, the Drowned Mole) the drowned's sea-green off the sailor's axe and the bosun's chain (its heavy a grapnel
  // brought down: the room shakes); the corsair's cutlass in steel, the gunner's pistol-crossbow; the Harbourmaster's
  // berth-pole, its heavy the tide called in (a cast, in his lamp's light)
  enemy_sailor:      { col: [130, 220, 200], attack: 'arc', attack2: 'arc', heavy: 'arc', spark: [190, 240, 225] },
  enemy_bosun:       { col: [130, 220, 200], attack: 'arc', attack2: 'arc', heavy: 'arc', spark: [190, 240, 225], heavySpark: [150, 170, 175], wide: 1.3, quake: true },
  enemy_corsair:     { col: STEEL, attack: 'arc', attack2: 'arc', heavy: 'arc', spark: [255, 235, 190], wide: 1.1 },
  enemy_gunner:      { col: MUZZLE, attack: 'shot', attack2: 'shot', heavy: 'shot', spark: [255, 225, 170] },
  boss_harbourmaster: { col: [150, 235, 210], attack: 'arc', attack2: 'arc', heavy: 'cast', spark: [200, 245, 230], wide: 1.25 },
  // (v1.151, the Gull Isles) the war-hound's bite and its spring (the cinder hound's shapes, no fire: a dog's teeth); the
  // mate's pike, a thrust and a swing, its heavy brought down two-handed (the deck shakes); the Admiral's gilt hanger, a
  // cut and a lunge, his heavy an overhead cut
  enemy_warhound:    { col: [235, 225, 205], attack: 'stab', attack2: 'arc', heavy: 'arc', spark: [245, 235, 215], heavySpark: [200, 170, 130] },
  enemy_mate:        { col: STEEL, attack: 'stab', attack2: 'arc', heavy: 'arc', spark: [255, 235, 190], heavySpark: [200, 180, 150], wide: 1.25, quake: true },
  boss_hesk:         { col: [255, 228, 160], attack: 'arc', attack2: 'stab', heavy: 'arc', spark: [255, 236, 190], wide: 1.3, thin: true },
  // (v1.154, Highmarch) the legionary's short sword, thrust and chopped from behind his shield, his heavy the shield driven
  // into you (no blade in it: a glint at the point and the ground shaken); the engineer's pitch-pot, its rag flaring as he
  // winds up to throw; the Champion's gilt sword and his bash, wider; Lucan's sword-point lit as he sings, the soul's lilac
  // in a bolt and the Canticle's gold in the long cast
  enemy_legionary:   { col: [235, 205, 150], attack: 'stab', attack2: 'arc', heavy: 'stab', spark: [255, 230, 185], heavySpark: [215, 175, 110], quake: true },
  enemy_engineer:    { col: EMBER, attack: 'cast', attack2: 'cast', heavy: 'cast', heavyCol: FIRE, spark: [255, 170, 80], heavySpark: [255, 120, 40], burn: true },
  boss_champion:     { col: [255, 215, 130], attack: 'stab', attack2: 'arc', heavy: 'stab', spark: [255, 232, 170], heavySpark: [230, 190, 110], wide: 1.25, quake: true },
  boss_lucan:        { col: [200, 180, 255], attack: 'cast', attack2: 'cast', heavy: 'cast', heavyCol: HOLY, spark: [220, 205, 255], heavySpark: [255, 225, 160] },
  // (Hollin Ford Barn, greenwood-plan.md §4a) the wolves' bite; the carters' cudgel in the Company's red; the buyer's casts
  // in the Cult's ember; the barn-wights' blows in the tithe-lamp's pale straw-gold; the tallymen's throw a dull brass
  // glint; the Reeve's Clerk's tally-stick in brass, his heavy the mark called (a cast, in his lamp's amber)
  enemy_wolf:        { col: [235, 225, 205], attack: 'stab', attack2: 'arc', heavy: 'arc', spark: [245, 235, 215], heavySpark: [200, 180, 150] },
  enemy_carter:      { col: REDHAND, attack: 'arc', attack2: 'arc', heavy: 'arc', spark: [255, 200, 160], wide: 1.1 },
  enemy_buyer:       { col: EMBER, attack: 'cast', attack2: 'cast', heavy: 'cast', heavyCol: FIRE, spark: [255, 180, 100], heavySpark: [255, 130, 50] },
  enemy_barnwight:   { col: [240, 220, 150], attack: 'arc', attack2: 'stab', heavy: 'arc', spark: [250, 236, 190], wide: 1.1 },
  enemy_tallyman:    { col: [230, 190, 110], attack: 'shot', attack2: 'shot', heavy: 'shot', spark: [240, 210, 150] },
  boss_reeves_clerk: { col: [255, 190, 90], attack: 'arc', attack2: 'arc', heavy: 'cast', spark: [255, 215, 150], wide: 1.25 },
  // (the rest of the Greenwood, §4c–§4e) the boar's tusks; the thorn-wardens' briar spear in the wood's green; the Tally's rod
  // in his amber, his heavy the bead called; the Green Warden's spear, his heavy the roots; the Tithe-Reeve's hook in the
  // great lamp's gold; the Unpaid's hook swept wide in straw-gold
  enemy_boar:        { col: [230, 215, 190], attack: 'stab', attack2: 'arc', heavy: 'stab', spark: [240, 225, 200], heavySpark: [200, 170, 130], wide: 1.1 },
  enemy_thornwarden: { col: [160, 230, 110], attack: 'stab', attack2: 'arc', heavy: 'arc', spark: [200, 240, 160], heavySpark: [150, 210, 90] },
  boss_the_tally:    { col: [255, 190, 90], attack: 'stab', attack2: 'arc', heavy: 'cast', spark: [255, 215, 150], wide: 1.3 },
  boss_green_warden: { col: [170, 240, 110], attack: 'stab', attack2: 'arc', heavy: 'cast', heavyCol: [140, 230, 90], spark: [210, 250, 170], heavySpark: [160, 230, 100], wide: 1.35 },
  boss_tithe_reeve:  { col: [255, 200, 90], attack: 'arc', attack2: 'arc', heavy: 'cast', spark: [255, 225, 150], wide: 1.35 },
  boss_unpaid:       { col: [240, 210, 130], attack: 'arc', attack2: 'arc', heavy: 'arc', spark: [250, 230, 170], heavySpark: [230, 190, 110], wide: 1.6, quake: true },
  // (the Pilgrims' Stair, heights-plan.md §3) the revenants' rimed blades in the ice's pale blue; the snow-wolves' bite in cold
  // white; the inner priests' casts and the zealots' brands in the Cult's ember; the rearguard's great censer, his heavy the
  // cornice cracked (a cast)
  enemy_revenant:    { col: [170, 225, 255], attack: 'arc', attack2: 'arc', heavy: 'arc', spark: [210, 240, 255], heavySpark: [140, 210, 255] },
  enemy_snowwolf:    { col: [235, 245, 255], attack: 'stab', attack2: 'arc', heavy: 'arc', spark: [245, 250, 255], heavySpark: [190, 215, 240] },
  enemy_inner_priest: { col: EMBER, attack: 'cast', attack2: 'cast', heavy: 'cast', heavyCol: FIRE, spark: [255, 180, 100], heavySpark: [255, 130, 50] },
  enemy_zealot:      { col: EMBER, attack: 'arc', attack2: 'arc', heavy: 'arc', heavyCol: FIRE, spark: [255, 190, 110], heavySpark: [255, 130, 50], wide: 1.15 },
  boss_rearguard:    { col: EMBER, attack: 'cast', attack2: 'cast', heavy: 'cast', heavyCol: FIRE, spark: [255, 180, 100], heavySpark: [255, 120, 40], wide: 1.3 },
  // (the Soulcracks, heights-plan.md §4b) the glass-touched's staff, its head gone to glass: each blow throws splinters of it
  // (`shards`, violet-white), its heavy swung round (the arc wide, the floor shaken); the Glass Prior's crook the same, his
  // heavy the choir called (a cast in the glass's light)
  enemy_glasstouched: { col: [215, 200, 255], attack: 'arc', attack2: 'arc', heavy: 'arc', spark: [236, 228, 255], heavySpark: [196, 168, 255], wide: 1.3, quake: true, shards: true },
  boss_glass_prior:  { col: [215, 200, 255], attack: 'arc', attack2: 'arc', heavy: 'cast', spark: [236, 228, 255], heavySpark: [196, 168, 255], wide: 1.4, shards: true },
  // (H4, the Praetory) the Praetorians' blades the legion's, pale steel under rime, a cold white spark off them; the Glass
  // Legate's officer's sword grown with the crater's glass, its blows throwing shards; the guard-lamp strikes nothing (its
  // guard do), its light the Soulcracks' violet-white if a blow is ever drawn
  enemy_praetorian:  { col: [225, 232, 245], attack: 'stab', attack2: 'arc', heavy: 'stab', spark: [240, 246, 255], heavySpark: [200, 214, 236], quake: true },
  boss_glass_legate: { col: [215, 200, 255], attack: 'arc', attack2: 'stab', heavy: 'arc', spark: [236, 228, 255], heavySpark: [196, 168, 255], wide: 1.35, quake: true, shards: true },
  boss_guard_lamp:   { col: [214, 200, 255], attack: 'cast', attack2: 'cast', heavy: 'cast', spark: [244, 238, 255], heavySpark: [196, 172, 255], wide: 1.2 },
  // (T6, the Ember Pit) the rite-risen's Rite knife, its edge catching the vessel's ember light in its breast; the vessel strikes
  // with its lanes of fire alone (Luminati's, world.js 'flame'), its sparks the Ember's orange if a blow is ever drawn
  enemy_rite_risen:  { col: [255, 170, 100], attack: 'stab', attack2: 'arc', heavy: 'arc', spark: [255, 214, 160], heavySpark: [255, 150, 70] },
  boss_the_vessel:   { col: [255, 150, 60], attack: 'cast', attack2: 'cast', heavy: 'cast', heavyCol: FIRE, spark: [255, 220, 150], heavySpark: [255, 130, 40], wide: 1.4 },
  boss_first_pilgrim: { col: [255, 160, 90], attack: 'arc', attack2: 'stab', heavy: 'arc', heavyCol: FIRE, spark: [255, 190, 120], heavySpark: [255, 120, 50], wide: 1.5, quake: true },   // (v1.147: the crook's swing, the Ember's sparks)
  boss_grace:        { col: [170, 235, 210], attack: 'arc', attack2: 'stab', heavy: 'arc', spark: [210, 245, 230], heavySpark: [150, 230, 200], wide: 1.3 },   // (v1.157: the drowned master's cutlass, sea-green like his lantern)
  boss_spiderqueen:  { col: [180, 230, 120], attack: 'stab', attack2: 'stab', heavy: 'arc', spark: [210, 240, 160], wide: 1.35 },
  boss_skarn:        { col: WARM, attack: 'arc', attack2: 'arc', heavy: 'arc', spark: [255, 200, 130], wide: 1.25 },
  boss_garrow:       { col: REDHAND, attack: 'arc', attack2: 'arc', heavy: 'stab', spark: [255, 210, 170], wide: 1.15 },
  boss_stranger:     { col: EMBER, attack: 'cast', attack2: 'cast', heavy: 'cast', heavyCol: FIRE, spark: [255, 170, 80], heavySpark: [255, 120, 40] },
  boss_standard:     { col: HOLY, attack: 'arc', attack2: 'arc', heavy: 'arc', spark: [255, 226, 160], wide: 1.2 },
  // (v1.48) the Quartermaster's legion blade, in the old brass of his eyes; the Vatwarden's sluice-bar, in the vat's sick green
  boss_quartermaster: { col: [235, 200, 140], attack: 'arc', attack2: 'arc', heavy: 'arc', spark: [250, 220, 170], wide: 1.15 },
  boss_vatwarden:    { col: [170, 210, 110], attack: 'arc', attack2: 'arc', heavy: 'stab', spark: [200, 230, 150], wide: 1.2 },
  // (M8.6) the Fens' four: the Toadking's boat-hook, Teague's pole (the Cult's violet), the Choir's and the Abbess's drowned light
  boss_toadking:     { col: WARM, attack: 'arc', attack2: 'arc', heavy: 'stab', spark: [255, 210, 150], wide: 1.3 },
  boss_teague:       { col: [190, 160, 255], attack: 'arc', attack2: 'arc', heavy: 'stab', spark: [215, 200, 255], wide: 1.15 },
  boss_choir:        { col: [140, 220, 230], attack: 'cast', attack2: 'cast', heavy: 'cast', spark: [190, 235, 245] },
  boss_abbess:       { col: [190, 215, 255], attack: 'cast', attack2: 'cast', heavy: 'cast', spark: [210, 230, 255] },
  // (the boss pass, docs/combat-fx.md) the found companions swung with nothing drawn, and so did the Mere Tower's wardens:
  // Brannoc's sword in old iron; Wren's twin knives in Saltmere's sea-teal, her bows and crossbows (her ranged looks, baked
  // as the rogue's); each warden in the colours of their bake (tools/actor-lab variants W1–W10)
  hero_brannoc:      { col: [200, 214, 240], attack: 'arc', attack2: 'arc', heavy: 'arc', spark: [255, 236, 205], wide: 1.15 },
  hero_tamsin:       { col: EMBER, attack: 'cast', attack2: 'cast', heavy: 'cast', heavyCol: FIRE, spark: [255, 180, 100], heavySpark: [255, 130, 50] },   // (v1.53) the Ember out of her hammer
  hero_moth:         { col: [120, 235, 215], attack: 'cast', attack2: 'cast', heavy: 'cast', spark: [205, 250, 240] },   // (Act V) the hedge-caller's boy, the shaman's spirit teal
  hero_maren:        { col: HOLY, attack: 'arc', attack2: 'arc', heavy: 'arc', spark: [255, 236, 180], wide: 1.2 },   // (v1.150) her quay hook, swung long, in the Sisters' gold
  hero_wren:         { col: [110, 232, 214], attack: 'stab', attack2: 'arc', heavy: 'arc', spark: [205, 250, 240], thin: true },
  hero_wren_bow:     { col: [110, 232, 214], spark: [205, 250, 240] },
  hero_wren_longbow: { col: [110, 232, 214], spark: [205, 250, 240] },
  hero_wren_xbow:    { col: MUZZLE, attack: 'shot', attack2: 'shot', heavy: 'shot', spark: [205, 250, 240] },
  hero_wren_hxbow:   { col: MUZZLE, attack: 'shot', attack2: 'shot', heavy: 'shot', spark: [205, 250, 240] },
  boss_doorward:     { col: [140, 232, 190], attack: 'arc', attack2: 'arc', heavy: 'stab', spark: [205, 245, 225], wide: 1.2 },   // blackened iron, verdigris: the great sword
  boss_mudlark:      { col: [220, 190, 120], attack: 'stab', attack2: 'stab', heavy: 'arc', spark: [235, 215, 170], thin: true },   // bare-armed: the jab, then the hoe
  boss_bellringer:   { col: [255, 196, 120], attack: 'cast', attack2: 'cast', heavy: 'cast', heavyCol: FIRE, spark: [255, 215, 160], heavySpark: [255, 150, 60] },   // the bell's hammer and a lamp: he kindles
  boss_lensman:      { col: [140, 190, 255], attack: 'shot', attack2: 'shot', heavy: 'shot', spark: [200, 225, 255] },   // lamp-glass blue: the heavy crossbow
  boss_hush:         { col: [200, 225, 255], attack: 'shot', attack2: 'shot', heavy: 'shot', spark: [225, 238, 255] },   // eyes like frost, not a sound
  boss_twins:        { col: [226, 220, 255], attack: 'arc', attack2: 'arc', heavy: 'arc', spark: [240, 236, 255], wide: 1.3 },   // half pale, half dark: the great-axe
  boss_hound:        { col: WARM, attack: 'arc', attack2: 'arc', heavy: 'stab', spark: [255, 205, 150], wide: 1.1 },
  boss_gatherer:     { col: [120, 222, 210], attack: 'arc', attack2: 'arc', heavy: 'stab', spark: [200, 245, 240], wide: 1.2 },   // drowned teal: the cage-pole
  boss_watcher:      { col: [255, 190, 90], attack: 'cast', attack2: 'cast', heavy: 'cast', spark: [255, 215, 150] },   // amber eyes
  boss_starroom:     { col: [170, 190, 255], attack: 'arc', attack2: 'arc', heavy: 'arc', spark: [220, 230, 255], wide: 1.2 },   // night-blue, star-pale: sword and shield
};
// combat events name the striker by its actor / class (party) or kind (the Ashbound)
const CLASS_ACTOR = { fighter: 'hero_barbarian', rogue: 'hero_rogue', mage: 'hero_mage', cleric: 'hero_cleric', shaman: 'hero_shaman' };
/** @param {Record<string, string>} [foeActor] a foe kind's atlas (the renderer's ENEMY_ACTOR): the Redhand's and the bosses' sparks too */
export const styleOfSrc = (src, foe, foeActor = {}) => FX_STYLES[foe ? foeActor[src] || 'skeleton_' + src : CLASS_ACTOR[src] || src] || null;
/** A raised member's look, s seconds after the 'resurrected' event (undefined: never raised): the ghost holds a beat,
 *  then a warm rim fades off them. null once it's over — and for one never raised (an always-on rim read as a selection outline).
 *  @param {number | undefined} s @returns {'ghost' | number | null} the rim's strength */
export const raisedLook = (s) => s === undefined || s >= 1.6 ? null : s < 0.35 ? 'ghost' : 0.55 * (1 - (s - 0.35) / 1.25);

export function createFX() {
  let B = null;                                   // { EMI, W, H, KEY }
  let acc = null, touched = [];                   // one shape's coverage (max-blended, so overlaps don't double up)
  const ctx = { key: 0 };                         // the depth key of the figure being drawn
  const parts = [], flashes = [], beams = [], rings = [];

  function target(buf) {
    B = buf;
    if (!acc || acc.length !== B.W * B.H) { acc = new Float32Array(B.W * B.H); touched = []; }
  }
  function depth(key, footY, baseH) { ctx.key = key; }   // (footY, baseH: the figure's foot and height, which Emberlit's own depth test read)

  // ── primitives: mark coverage, then flush it as light of one colour ─────────
  function mark(x, y, a) {
    x |= 0; y |= 0; if (x < 0 || y < 0 || x >= B.W || y >= B.H || a <= 0.004) return;
    const i = y * B.W + x; if (!acc[i]) touched.push(i); if (a > acc[i]) acc[i] = a;
  }
  function flush(col, gain = 1) {
    const { EMI, KEY } = B;
    // (the painter tests the light's depth against its own: the alpha holds the owner's depth key, the nearest owner's
    // where two overlap; KEY: { base, step }. Emberlit's own depth plane went with its painting.)
    const own = KEY ? Math.max(1, Math.min(255, Math.round((ctx.key - KEY.base) / KEY.step))) : 250;
    for (const i of touched) {
      let a = acc[i] * gain; acc[i] = 0;
      const j = i * 4;
      EMI[j] = Math.min(255, EMI[j] + col[0] * a * 0.24); EMI[j + 1] = Math.min(255, EMI[j + 1] + col[1] * a * 0.24); EMI[j + 2] = Math.min(255, EMI[j + 2] + col[2] * a * 0.24);
      EMI[j + 3] = KEY ? Math.max(EMI[j + 3], own) : 250;                     // steady (no ember flicker)
    }
    touched.length = 0;
  }
  // soft disc: a · (1 − d/r)^p. Its weights come from a kernel kept per (r, p), to a tenth of a pixel: the same marks as
  // working each one out, without a hypot and a pow per pixel (the skills' rings stroke hundreds of discs a frame:
  // docs/combat-fx.md: 4.1 → 1.0 ms at their worst, on the cloud box)
  const kernels = new Map();
  function kernel(r, p) {
    const key = Math.round(r * 10) * 64 + Math.round(p * 10); let k = kernels.get(key); if (k) return k;
    const rr = Math.round(r * 10) / 10, R = Math.ceil(rr), o = [];
    for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) { const d = Math.hypot(dx, dy) / rr; if (d < 1) o.push(dx, dy, Math.pow(1 - d, p)); }
    k = new Float32Array(o); if (kernels.size < 4096) kernels.set(key, k); return k;
  }
  function disc(x, y, r, a, p = 1.6) {
    if (a <= 0.004 || r <= 0) return;
    const k = kernel(r, p);
    for (let i = 0; i < k.length; i += 3) mark(x + k[i], y + k[i + 1], a * k[i + 2]);
  }
  // line, alpha ramped a0 → a1, optional half-width
  function seg(x0, y0, x1, y1, a0, a1 = a0, w = 0) {
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 1.5));
    for (let k = 0; k <= n; k++) { const u = k / n, x = x0 + (x1 - x0) * u, y = y0 + (y1 - y0) * u, a = a0 + (a1 - a0) * u; if (w) disc(x, y, w + 0.5, a, 0.6); else mark(x + 0.5, y + 0.5, a); }
  }
  // four-point glint: long arms left/right, shorter up/down, a hot core
  function star(x, y, r, a) {
    seg(x - r, y, x, y, 0, a); seg(x, y, x + r, y, a, 0);
    seg(x, y - r * 0.7, x, y, 0, a); seg(x, y, x, y + r * 0.7, a, 0);
    seg(x - r * 0.35, y - r * 0.35, x + r * 0.35, y + r * 0.35, a * 0.4, a * 0.4); seg(x - r * 0.35, y + r * 0.35, x + r * 0.35, y - r * 0.35, a * 0.4, a * 0.4);
    disc(x, y, 1.8, a * 1.2, 0.8);
  }
  // ribbon between an outer (tip) and inner edge: pts = [{ox, oy, ix, iy, a}] oldest → newest;
  // bright along the outer edge, falling off inward
  function ribbon(pts) {
    for (let k = 1; k < pts.length; k++) {
      const p = pts[k - 1], q = pts[k], n = Math.max(1, Math.ceil(Math.max(Math.hypot(q.ox - p.ox, q.oy - p.oy), Math.hypot(q.ix - p.ix, q.iy - p.iy)) * 1.6));
      for (let s = 0; s < n; s++) {
        const u = s / n, a = p.a + (q.a - p.a) * u;
        const ox = p.ox + (q.ox - p.ox) * u, oy = p.oy + (q.oy - p.oy) * u, ix = p.ix + (q.ix - p.ix) * u, iy = p.iy + (q.iy - p.iy) * u;
        const m = Math.max(1, Math.ceil(Math.hypot(ox - ix, oy - iy) * 1.4));
        for (let t = 0; t <= m; t++) { const v = t / m; mark(ix + (ox - ix) * v + 0.5, iy + (oy - iy) * v + 0.5, a * (0.12 + 0.88 * v * v)); }
      }
    }
  }

  // ── anchors: the baked tip / grip of a slot at a fractional clip frame ────────
  // Catmull-Rom through the clip's baked frames, so a 7-frame swing draws a curve
  function anchor(meta, sl, dir, clip, f) {
    const A = meta.anchors && meta.anchors[sl]; if (!A) return null;
    const at = (k) => { k = Math.max(0, Math.min(clip.len - 1, k)); const i = (dir * meta.frames + clip.start + k) * 5; return A.slice(i, i + 5); };
    const k = Math.floor(f), u = f - k, p0 = at(k - 1), p1 = at(k), p2 = at(k + 1), p3 = at(k + 2), o = [];
    for (let c = 0; c < 5; c++) o.push(0.5 * (2 * p1[c] + (-p0[c] + p2[c]) * u + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * u * u + (-p0[c] + 3 * p1[c] - 3 * p2[c] + p3[c]) * u * u * u));
    return o;
  }

  // ── a figure's weapon effect: atlas, the animator's pick (with .atk), its foot point ──
  function weapon(atlas, pk, footX, footY, baseH, footKey) {
    const at = pk.atk, meta = atlas.meta, st = FX_STYLES[atlas.name];
    if (!at || !st || !meta.anchors) return;
    const kind = st[at.key]; if (!kind) return;
    const c = at.clip, heavy = at.key === 'heavy', fp = at.t * c.fps, imp = c.impact ?? Math.floor(c.len / 2);
    const col = (heavy && st.heavyCol) || st.col, x0 = (footX | 0) - meta.ax, y0 = (footY | 0) - meta.ay;
    const slots = Object.keys(meta.anchors).filter((s) => s === 'r' || st.thin);   // the rogue's offhand knife draws too
    const pt = (sl, f) => { const a = anchor(meta, sl, pk.dir, c, f); return a && { tx: x0 + a[0], ty: y0 + a[1], gx: x0 + a[2], gy: y0 + a[3], z: a[4] }; };
    const put = (z, gain = 1) => { depth(footKey + (z >= 0 ? 0.35 : -0.35), footY | 0, baseH); flush(col, gain); };
    // (the blade drawn this frame, from the foot point: the motion capture's angle against the model's, tools/capture/motion.mjs)
    const hp = pt('r', Math.max(0, Math.min(c.len - 1, fp))), blade = hp ? [hp.tx - (footX | 0), hp.ty - (footY | 0), hp.gx - (footX | 0), hp.gy - (footY | 0)] : null;
    for (const sl of slots) {
      if (kind === 'arc') {
        const L = heavy ? 3.4 : 2.4, a0 = imp - (heavy ? 3 : 2), a1 = imp + (heavy ? 1.2 : 0.7), fade = heavy ? 1.4 : 1;
        const head = Math.min(c.len - 1, Math.floor(fp)), tail = Math.max(a0, fp - L);
        if (fp < a0 || fp > a1 + fade || head <= tail) continue;
        const g = fp > a1 ? 1 - (fp - a1) / fade : 1, inner = (heavy ? 0.52 : 0.4) * (st.wide || 1) * (st.thin ? 0.8 : 1), pts = [];
        let zs = 0;
        for (let u = tail; ; u = Math.min(head, u + 0.2)) {
          const p = pt(sl, u), age = (head - u) / L;
          pts.push({ ox: p.tx, oy: p.ty, ix: p.tx + (p.gx - p.tx) * inner, iy: p.ty + (p.gy - p.ty) * inner, a: g * Math.pow(Math.max(0, 1 - age), 1.2) * (heavy ? 1.05 : 0.85) });
          zs += p.z; if (u >= head) break;
        }
        ribbon(pts); put(zs / pts.length);
        if (heavy && fp >= imp && fp < imp + 2.2) { const p = pt(sl, imp), k = 1 - (fp - imp) / 2.2; star(p.tx, p.ty, 7 + 4 * k, 1.3 * k); disc(p.tx, p.ty, 4.5, 0.9 * k); put(p.z, 1.1); }
      } else if (kind === 'stab') {
        if (fp < imp - 1 || fp > imp + 2.2) continue;
        const p = pt(sl, imp), q = pt(sl, imp - 1), k = fp < imp ? (fp - (imp - 1)) : 1 - (fp - imp) / 2.2;
        seg(q.tx, q.ty, p.tx, p.ty, 0, 0.7 * k);                             // the thrust's line
        star(p.tx, p.ty, 4 + 2.5 * k, 1.15 * k); put(p.z);
      } else if (kind === 'cast') {
        const n = Math.floor(fp), p = pt(sl, Math.min(fp, c.len - 1));
        if (fp < imp) {                                                        // gathering: brighter as the release nears
          const k = Math.max(0, fp / imp), now = at.now / 1000;
          disc(p.tx, p.ty, 2.2 + 1.6 * k + (heavy ? 1 : 0), 0.45 + 0.55 * k);
          for (let s = 0; s < (heavy ? 4 : 3); s++) {                          // motes circling the crown
            const ang = now * 7 + s * 2.1 + n * 0.3, r = 5 - 2.5 * k + (heavy ? 1.5 : 0);
            mark(p.tx + Math.cos(ang) * r, p.ty + Math.sin(ang) * r * 0.7, 0.8 * (0.4 + 0.6 * Math.abs(Math.sin(now * 13 + s))));
          }
          put(p.z);
        } else if (fp < imp + 2.6) {                                           // release
          const q = pt(sl, imp), k = 1 - (fp - imp) / 2.6;
          disc(q.tx, q.ty, (heavy ? 8 : 6) * (0.6 + 0.4 * k), 1.1 * k, 1.2); star(q.tx, q.ty, (heavy ? 12 : 8) * (0.7 + 0.3 * k), 1.2 * k); put(q.z, 1);
        }
      } else if (kind === 'shot') {
        if (fp < imp || fp > imp + 1.8) continue;
        const p = pt(sl, imp), k = 1 - (fp - imp) / 1.8;
        disc(p.tx, p.ty, 3.5, 1.1 * k); star(p.tx, p.ty, 6 * k + 2, 1.1 * k); put(p.z);
      }
    }
    return blade;
  }

  // ── (?motion=arpg, phase 2) the same effects from the model's own hand (world.js handFigure: the tip and grip of each
  // hand's held piece over its last frames, CSS px from the foot point; kc CSS px a native px) and the motion's swing
  // (motion.js a.mo: sk its key, st s into it, sT s to the sim's blow), not the atlas's eight baked facings: so a ribbon
  // follows the blade the player sees, at any facing, and lands on the blow as the time-warped swing does. The style's
  // kinds as weapon()'s; a third swing that stabs draws a stab
  function weaponHand(atlas, mo, H, footX, footY, baseH, footKey, kc) {
    const st = FX_STYLES[atlas.name]; if (!st || mo.st < 0 || !H) return null;
    let kind = st[mo.sk] || st.attack; if (mo.sk === 'third' && /Stab/.test(mo.sc)) kind = 'stab';
    if (!kind) return null;
    const heavy = mo.sk === 'heavy', col = (heavy && st.heavyCol) || st.col, x0 = footX | 0, y0 = footY | 0, r = mo.st - mo.sT, N = H.N || 12, B = H.buf;
    const put = (z, gain = 1) => { depth(footKey + (z >= 0 ? 0.35 : -0.35), y0, baseH); flush(col, gain); };
    // a slot's sample j frames back: tip and grip in native px, and the tip's depth
    const smp = (k, j) => { const o = (k * N + ((((H.i - 1 - j) % N) + N) % N)) * 5; return { tx: x0 + B[o] / kc, ty: y0 + B[o + 1] / kc, gx: x0 + B[o + 2] / kc, gy: y0 + B[o + 3] / kc, z: B[o + 4] }; };
    const head = smp(0, 0), blade = [head.tx - x0, head.ty - y0, head.gx - x0, head.gy - y0];
    H.slots.forEach((sl, k) => {
      if (sl.name !== 'r' && !st.thin) return;
      if (kind === 'arc') {
        const a0 = heavy ? -0.14 : -0.09, a1 = heavy ? 0.1 : 0.07, fade = heavy ? 0.16 : 0.11;
        if (r < a0 || r > a1 + fade) return;
        const g = r > a1 ? 1 - (r - a1) / fade : 1, back = Math.min(H.n - 1, heavy ? 7 : 5, Math.max(1, Math.round((r - a0) * 60))), inner = (heavy ? 0.52 : 0.4) * (st.wide || 1) * (st.thin ? 0.8 : 1), pts = [];
        let zs = 0;
        for (let j = back; j >= 0; j--) { const p = smp(k, j), age = j / Math.max(1, back);
          pts.push({ ox: p.tx, oy: p.ty, ix: p.tx + (p.gx - p.tx) * inner, iy: p.ty + (p.gy - p.ty) * inner, a: g * Math.pow(Math.max(0, 1 - age), 1.2) * (heavy ? 1.05 : 0.85) }); zs += p.z; }
        if (pts.length > 1) { ribbon(pts); put(zs / pts.length); }
        if (heavy && r >= 0 && r < 0.17) { const p = smp(k, 0), q = 1 - r / 0.17; star(p.tx, p.ty, 7 + 4 * q, 1.3 * q); disc(p.tx, p.ty, 4.5, 0.9 * q); put(p.z, 1.1); }
      } else if (kind === 'stab') {
        if (r < -0.06 || r > 0.15) return;
        const p = smp(k, 0), q = smp(k, Math.min(H.n - 1, 2)), w = r < 0 ? 1 + r / 0.06 : 1 - r / 0.15;
        seg(q.tx, q.ty, p.tx, p.ty, 0, 0.7 * w); star(p.tx, p.ty, 4 + 2.5 * w, 1.15 * w); put(p.z);
      } else if (kind === 'cast') {
        const p = smp(k, 0);
        if (r < 0) {                                                           // gathering: brighter as the release nears
          const w = Math.max(0, 1 + r / Math.max(0.1, mo.sT)), now = mo.st;
          disc(p.tx, p.ty, 2.2 + 1.6 * w + (heavy ? 1 : 0), 0.45 + 0.55 * w);
          for (let q = 0; q < (heavy ? 4 : 3); q++) { const ang = now * 7 + q * 2.1, rr = 5 - 2.5 * w + (heavy ? 1.5 : 0); mark(p.tx + Math.cos(ang) * rr, p.ty + Math.sin(ang) * rr * 0.7, 0.8 * (0.4 + 0.6 * Math.abs(Math.sin(now * 13 + q)))); }
          put(p.z);
        } else if (r < 0.2) { const w = 1 - r / 0.2; disc(p.tx, p.ty, (heavy ? 8 : 6) * (0.6 + 0.4 * w), 1.1 * w, 1.2); star(p.tx, p.ty, (heavy ? 12 : 8) * (0.7 + 0.3 * w), 1.2 * w); put(p.z, 1); }
      } else if (kind === 'shot') {
        if (r < 0 || r > 0.14) return;
        const p = smp(k, 0), w = 1 - r / 0.14; disc(p.tx, p.ty, 3.5, 1.1 * w); star(p.tx, p.ty, 6 * w + 2, 1.1 * w); put(p.z);
      }
    });
    return blade;
  }

  // ── impacts: a spray of sparks off the struck figure, away from the striker ────
  // (x, y) world position of the struck, dir = screen-space unit direction of the blow
  // A plain hit is the most common thing on screen and stays the quietest, but it must read: at 5 sparks and a 0.1 s
  // flash it lit a third of a crit's pixels and was gone in two frames (art critic pass 16). A crit sits between it and
  // a heavy blow, with a small star of its own.
  // (`shards`: the glass-touched's blows, the Soulcracks: besides the sparks, splinters of the crater's glass thrown off the
  // struck, tumbling as they fall and lying a moment, longer and heavier than a spark)
  function impact(x, y, dx, dy, col, { heavy = false, crit = false, now = performance.now(), shards = false } = {}) {
    if (shards) for (let k = 0, n = heavy ? 9 : 5; k < n; k++) {
      const sp = 70 + Math.random() * 70, off = (Math.random() - 0.5) * 2.2;
      parts.push({ x, y, ox: (Math.random() - 0.5) * 6, oy: -26 + (Math.random() - 0.5) * 10, vx: (dx * Math.cos(off) - dy * Math.sin(off)) * sp, vy: (dx * Math.sin(off) + dy * Math.cos(off)) * sp - 70 - Math.random() * 50,
        t0: now, life: 0.45 + Math.random() * 0.3, col, g: 520, shard: 2.2 + Math.random() * 2.4, rot: Math.random() * 6.28, spin: (Math.random() - 0.5) * 24 });
    }
    const n = heavy ? 11 : crit ? 10 : 7;
    for (let k = 0; k < n; k++) {
      const sp = (heavy ? 150 : 110) * (0.55 + Math.random() * 0.6), off = (Math.random() - 0.5) * 1.5;
      const vx = (dx * Math.cos(off) - dy * Math.sin(off)) * sp, vy = (dx * Math.sin(off) + dy * Math.cos(off)) * sp - 50 - Math.random() * 40;
      parts.push({ x, y, ox: (Math.random() - 0.5) * 4, oy: -24 + (Math.random() - 0.5) * 8, vx, vy, t0: now, life: (heavy ? 0.2 : 0.26) + Math.random() * (heavy ? 0.25 : 0.2), col });
    }
    flashes.push({ x, y, t0: now, life: heavy ? 0.18 : crit ? 0.15 : 0.14, r: heavy ? 5.5 : crit ? 4.5 : 3.8, col, heavy, crit });
    if (parts.length > 240) parts.splice(0, parts.length - 240);
  }
  // ── v1.47: the ARPG-style weight (bolts that streak and land, blows that thump the ground, foes that go out) ──
  // a bolt in flight, drawn each frame from its last few positions on screen (pts: [{ sx, sy }] oldest → newest, at the
  // bolt's height; foot: its point on the floor): a tapering streak, a halo round the head, and a pool of its light on
  // the floor under it. An arrow is a thin pale streak only.
  function trail(pts, col, key, footY, baseH, arrow) {
    const n = pts.length; if (!n) return;
    depth(key + 0.2, footY, baseH);
    for (let k = 1; k < n; k++) { const p = pts[k - 1], q = pts[k], u0 = (k - 1) / (n - 1), u1 = k / (n - 1);
      if (arrow) seg(p.sx, p.sy, q.sx, q.sy, 0.25 * u0, 0.6 * u1);
      else seg(p.sx, p.sy, q.sx, q.sy, 0.9 * u0 * u0, 0.9 * u1 * u1, 0.4 + 1.2 * u1); }
    const h = pts[n - 1];
    if (!arrow) { disc(h.sx, h.sy, 5.5, 0.55, 1.6); disc(h.sx, h.sy, 2.2, 1.3, 0.8); }
    flush(col);
    if (arrow) return;
    depth(key - 0.3, footY, baseH);                                             // the floor under it, lit (an ellipse, the ground's 2:1)
    for (let dy = -3; dy <= 3; dy++) for (let dx = -7; dx <= 7; dx++) { const e = (dx * dx) / 49 + (dy * dy) / 9; if (e < 1) mark(h.sx + dx, footY + dy, 0.5 * (1 - e) * (1 - e)); }
    flush(col);
  }
  // where a bolt lands: a flash, a ring thrown out round the struck at its height, sparks in its colour (fire sheds
  // embers that fall)
  // (a fire bolt, the mage's every shot: a small explosion, the owner 2026-11-08, "more explosion fx on hit": a bigger,
  // longer flash, a ring over the floor as well as in the air, more embers)
  // (the final pass, art critic pass 17: an arrow's landing was the quarrel's white ring) `thud`: an arrow's, a thud of
  // dust at the struck's feet, a small flash and a low ring, no ring in the air
  function burst(x, y, col, { now = performance.now(), size = 1, ember = false, thud = false } = {}) {
    if (thud) {
      flashes.push({ x, y, t0: now, life: 0.1, r: 3.2 * size, col, heavy: false });
      rings.push({ x, y, t0: now, life: 0.26, r0: 2, r1: 10 * size, col: THUD_DUST, lift: 0, a: 0.75 }); if (rings.length > 24) rings.shift();
      for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2 + Math.random() * 0.6, sp = 25 + Math.random() * 30;
        parts.push({ x, y, ox: 0, oy: -3, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.5 - 28, t0: now, life: 0.3 + Math.random() * 0.2, col: THUD_DUST, g: 160 }); }
      if (parts.length > 240) parts.splice(0, parts.length - 240);
      return;
    }
    flashes.push({ x, y, t0: now, life: ember ? 0.24 : 0.16, r: (ember ? 7.5 : 5) * size, col, heavy: true });
    rings.push({ x, y, t0: now, life: 0.32, r0: 3, r1: 14 * size, col, lift: 18, a: 1 });
    if (ember) { rings.push({ x, y, t0: now, life: 0.4, r0: 3, r1: 20 * size, col, lift: 0, a: 0.9 }); if (rings.length > 24) rings.shift(); }
    const n = ember ? 18 : 8;
    for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2 + Math.random() * 0.5, sp = 60 + Math.random() * 70;
      parts.push({ x, y, ox: 0, oy: -18, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.6 - 40, t0: now, life: 0.28 + Math.random() * (ember ? 0.45 : 0.2), col, g: ember ? 260 : 340 }); }
    if (parts.length > 240) parts.splice(0, parts.length - 240);
  }
  // a heavy blow or a crit lands: a ring runs out over the ground from the struck's feet
  function shock(x, y, col, { now = performance.now(), big = false } = {}) {
    rings.push({ x, y, t0: now, life: big ? 0.36 : 0.26, r0: 4, r1: big ? 22 : 15, col, lift: 0, a: big ? 1.1 : 0.8 });
    if (rings.length > 24) rings.shift();
  }
  // a foe goes out: a flash, a ring at its feet, and motes of its light rising off where it stood
  function soul(x, y, col, { now = performance.now(), big = false } = {}) {
    flashes.push({ x, y, t0: now, life: 0.22, r: big ? 7 : 5, col, heavy: false });
    rings.push({ x, y, t0: now, life: 0.45, r0: 3, r1: big ? 20 : 13, col, lift: 0, a: 0.7 });
    const n = big ? 16 : 10;
    for (let k = 0; k < n; k++) parts.push({ x, y, ox: (Math.random() - 0.5) * 14, oy: -6 - Math.random() * 22, vx: (Math.random() - 0.5) * 16, vy: -30 - Math.random() * 40, t0: now + k * 25, life: 0.6 + Math.random() * 0.5, col, g: -20, mote: true });
    if (parts.length > 240) parts.splice(0, parts.length - 240);
  }
  // a loot drop: a column of light over where it fell and a glint on the ground, in the rarity's colour
  function beam(x, y, col, { now = performance.now(), life = 2.6 } = {}) { beams.push({ x, y, col, t0: now, life }); if (beams.length > 8) beams.shift(); }
  // one of the slain raised (the temple, a shrine): a tall column of holy light over them, a ring of it spreading at their
  // feet, and motes rising up the column
  function rise(x, y, { now = performance.now(), life = 1.9, col = HOLY } = {}) { beams.push({ x, y, col, t0: now, life, rise: true }); if (beams.length > 8) beams.shift(); }   // (a lamp's souls going free: violet, lamps.js)

  // proj(x, y) → { sx, sy, h, key } the struck figure's foot on screen, its height and depth key
  function particles(now, proj) {
    for (let i = beams.length - 1; i >= 0; i--) {
      const b = beams[i], age = Math.max(0, (now - b.t0) / 1000 / b.life); if (age >= 1) { beams.splice(i, 1); continue; }
      const P = proj(b.x, b.y), k = age < 0.1 ? age / 0.1 : 1 - Math.pow((age - 0.1) / 0.9, 2), H = (b.rise ? 72 : 46) * (age < 0.1 ? age / 0.1 : 1);
      if (b.rise) {                                                          // the ring at the feet and the rising motes
        depth(P.key + 0.4, P.sy, P.h);
        const R = 5 + 17 * Math.min(1, age * 1.6), ra = 1.1 * (1 - age);
        for (let t = 0; t < 48; t++) { const a = (t / 48) * Math.PI * 2; disc(P.sx + Math.cos(a) * R, P.sy + Math.sin(a) * R * 0.5, 1.6, ra, 1); }
        for (let m = 0; m < 7; m++) { const u = (age * (1.2 + m * 0.11) + m * 0.14) % 1; disc(P.sx + Math.sin(m * 1.9 + u * 3) * (5 + m), P.sy - 6 - u * 64, 1.8, k * 1.3 * (1 - u), 1); }
        flush(b.col);
      }
      depth(P.key + 0.4, P.sy, P.h);
      for (let yy = 0; yy < H; yy++) { const f = yy / H, w = (b.rise ? 5 : 3) * (1 - f * 0.55), a = k * (b.rise ? 2.6 : 1.6) * Math.pow(1 - f, b.rise ? 0.9 : 1.3) * (0.85 + 0.15 * Math.sin(now / 90 + yy * 0.5));
        for (let xx = -Math.ceil(w); xx <= Math.ceil(w); xx++) mark(P.sx + xx, P.sy - yy, a * Math.max(0, 1 - Math.abs(xx) / (w + 0.5))); }
      flush(b.col);
      depth(P.key + 0.4, P.sy, P.h);
      for (let dy = -3; dy <= 3; dy++) for (let dx = -7; dx <= 7; dx++) { const e = (dx * dx) / 49 + (dy * dy) / 9; if (e < 1) mark(P.sx + dx, P.sy + dy, k * 1.3 * (1 - e)); }
      star(P.sx, P.sy - H, 4 + 2 * Math.sin(now / 140), k * 0.9);
      flush(b.col);
    }
    for (let i = flashes.length - 1; i >= 0; i--) {
      const f = flashes[i], age = Math.max(0, (now - f.t0) / 1000 / f.life); if (age >= 1) { flashes.splice(i, 1); continue; }
      const P = proj(f.x, f.y); depth(P.key + 0.6, P.sy, P.h);
      disc(P.sx, P.sy - 24, f.r * (0.7 + 0.5 * age), 0.75 * (1 - age), 1.4); if (f.heavy || f.crit) star(P.sx, P.sy - 24, (f.heavy ? 9 : 6) * (1 - age * 0.5), 0.9 * (1 - age));
      flush(f.col);
    }
    for (let i = rings.length - 1; i >= 0; i--) {                              // shockwaves and bursts: an ellipse running out, thinning
      const r = rings[i], age = (now - r.t0) / 1000 / r.life; if (age >= 1) { rings.splice(i, 1); continue; } if (age < 0) continue;
      const P = proj(r.x, r.y), e = 1 - (1 - age) * (1 - age), R = r.r0 + (r.r1 - r.r0) * e, a = r.a * (1 - age) * (1 - age), cy = P.sy - r.lift;
      depth(P.key + (r.lift ? 0.6 : -0.2), P.sy, P.h);
      const m = Math.max(24, Math.ceil(R * 4));
      for (let t = 0; t < m; t++) { const th = (t / m) * Math.PI * 2; disc(P.sx + Math.cos(th) * R, cy + Math.sin(th) * R * 0.5, 1.2 + 0.8 * (1 - age), a, 1); }
      flush(r.col);
    }
    for (let i = parts.length - 1; i >= 0; i--) {
      const s = parts[i], age = (now - s.t0) / 1000; if (age >= s.life) { parts.splice(i, 1); continue; } if (age < 0) continue;
      const g = s.g ?? 340, P = proj(s.x, s.y), x = P.sx + s.ox + s.vx * age, y = P.sy + s.oy + s.vy * age + 0.5 * g * age * age;
      const vx = s.vx, vy = s.vy + g * age, k = 1 - age / s.life;
      depth(P.key + 0.6, P.sy, P.h);
      if (s.shard) { const a = s.rot + s.spin * age, L = s.shard, yy = Math.min(y, P.sy + 2); seg(x - Math.cos(a) * L, yy - Math.sin(a) * L * 0.6, x + Math.cos(a) * L, yy + Math.sin(a) * L * 0.6, 0.9 * k + 0.2, 0.9 * k + 0.2, 0.7); }   // (it stops at the floor: lies there till it fades)
      else if (s.mote) disc(x, y, 1.6, 1.1 * k * Math.min(1, age * 6), 0.9); else seg(x - vx * 0.022, y - vy * 0.022, x, y, 0.15 * k, 1.1 * k);
      flush(s.col);
    }
  }

  // marsh-lights (M8; the Fens' meres at dusk and night): a pale point drifting slowly over each mere, a hand's breadth to
  // a man's height above the water, swelling and fading on its own beat. `list` is [{ x, y, ph }] (tile space, a phase),
  // `k` the light's strength (0: none, by day). Drawn after the particles, depth-tested like them.
  const MARSH = [190, 240, 200];
  function wisps(now, proj, list, k) {
    if (!(k > 0)) return;
    const t = now / 1000;
    for (const w of list) {
      const x = w.x + 1.6 * Math.sin(t * 0.21 + w.ph) + 0.6 * Math.sin(t * 0.53 + w.ph * 2), y = w.y + 1.3 * Math.cos(t * 0.17 + w.ph * 1.3);
      const P = proj(x, y), lift = 9 + 5 * Math.sin(t * 0.7 + w.ph * 3), beat = 0.55 + 0.45 * Math.sin(t * 1.1 + w.ph * 5);
      if (P.sx < -8 || P.sy < -24 || P.sx > B.W + 8 || P.sy > B.H + 24) continue;
      depth(P.key + 0.3, P.sy, P.h);
      disc(P.sx, P.sy - lift, 6, k * 0.9 * beat, 1.5); disc(P.sx, P.sy - lift, 2, k * 2 * beat, 0.8);   // a halo, a hot core
      flush(MARSH);
    }
  }

  return { target, weapon, weaponHand, impact, beam, rise, trail, burst, shock, soul, particles, wisps, primitives: { depth, mark, flush, disc, seg, star, ribbon } };
}
