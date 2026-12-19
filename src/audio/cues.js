// @ts-check
// cues.js — what the game sounds like, as pure functions of what happened (docs/sound-plan.md §4). No WebAudio here:
// node:test checks the mapping (test/audio.test.mjs), and engine.js plays what these return. A cue is a name in
// assets/audio/bank.json (tools/audio/sounds.json), with a playback rate (the same goblin's cry, pitched, is a bruiser's
// "hah!" or Old Skarn's), a gain and a bus. Buses are what the player turns on and off (audio/settings.js):
//   ambient · combat (attacks, spells, blows and the effects of play) · steps · voices (foes arriving and falling)

/** @typedef {{ cue: string, bus: 'ambient' | 'combat' | 'steps' | 'voices', rate?: number, gain?: number, when?: number }} Cue (when: s after now) */

// ── voices: who cries out when they arrive, flinch and fall ──────────────────────────────────────────────────────────
// family: gob (the hill goblins), bone (the Ashbound: they rise rattling and moaning), man (the Redhand, Garrow),
// cult (the Cinder Cult: a rasp, not a shout). rate pitches a family's samples to the figure: small is high.
/** @type {Record<string, { fam: string, rate: number, cry?: string }>} */
const VOICE = {
  goblin: { fam: 'gob', rate: 1.18 }, archer: { fam: 'gob', rate: 1.24 }, bruiser: { fam: 'gob', rate: 0.86 }, hexer: { fam: 'gob', rate: 1.1, cry: 'cult_cry' },
  goblin_chief: { fam: 'gob', rate: 0.72 },
  minion: { fam: 'bone', rate: 1.08 }, warrior: { fam: 'bone', rate: 0.9 }, rogue: { fam: 'bone', rate: 1.04 }, mage: { fam: 'bone', rate: 1.12 }, standard: { fam: 'bone', rate: 0.7 },
  cutthroat: { fam: 'man', rate: 1.06 }, brute: { fam: 'man', rate: 0.86 }, crossbow: { fam: 'man', rate: 1 }, redhand_captain: { fam: 'man', rate: 0.8 },
  acolyte: { fam: 'cult', rate: 1.1 }, robed_stranger: { fam: 'cult', rate: 0.8 },
  fenghoul: { fam: 'gob', rate: 0.7 }, reedcutter: { fam: 'man', rate: 0.9 }, fowler: { fam: 'man', rate: 1.04 }, bogwitch: { fam: 'cult', rate: 1.3 },   // (M8) the Fens'
  wickwife: { fam: 'cult', rate: 0.7 }, sheeted: { fam: 'man', rate: 0.55 }, hush: { fam: 'cult', rate: 1.4 }, opendoor: { fam: 'man', rate: 0.6 }, sleeper: { fam: 'man', rate: 0.8 }, the_last_word: { fam: 'cult', rate: 0.45 },   // (a PROTOTYPE: the Lampdream's dreads)
  mudtoad: { fam: 'gob', rate: 0.5 }, gulper: { fam: 'man', rate: 0.42 },   // (v1.83) the toads: a croak, low; the gulper's lower
  rat: { fam: 'gob', rate: 1.6 }, gutter: { fam: 'gob', rate: 1.3 }, spider: { fam: 'cult', rate: 0.62 }, spinner: { fam: 'cult', rate: 0.78 },
  firebeetle: { fam: 'cult', rate: 1.35 }, gob: { fam: 'gob', rate: 1.12 }, wraith: { fam: 'cult', rate: 0.5 }, golem: { fam: 'man', rate: 0.5 }, rat_king: { fam: 'gob', rate: 1.0 }, spider_queen: { fam: 'cult', rate: 0.5 },   // (v1.59) the bestiary's, pitched off the same families   // (v1.58) the vermin: a rat's squeal, a spider's rasp, pitched off the goblins' and the Cult's
  harvester: { fam: 'cult', rate: 0.92 }, drowned: { fam: 'bone', rate: 0.96 }, cantor: { fam: 'bone', rate: 1.02, cry: 'cult_cry' },
  toadking: { fam: 'man', rate: 0.7 }, teague: { fam: 'cult', rate: 0.86 }, drowned_choir: { fam: 'bone', rate: 0.9, cry: 'cult_cry' }, abbess_below: { fam: 'bone', rate: 0.74, cry: 'cult_cry' },   // (M8.6) the Fens' bosses
  // the Mere Tower's wardens (sim tower.js): pitched low, as the bosses are
  warden_doorward: { fam: 'man', rate: 0.78 }, warden_mudlark: { fam: 'gob', rate: 0.66 }, warden_bellringer: { fam: 'bone', rate: 0.8, cry: 'cult_cry' }, warden_lensman: { fam: 'man', rate: 0.9 },
  warden_hush: { fam: 'bone', rate: 0.84 }, warden_twins: { fam: 'man', rate: 0.82 }, warden_hound: { fam: 'gob', rate: 0.6 }, warden_gatherer: { fam: 'cult', rate: 0.8 },
  warden_watcher: { fam: 'bone', rate: 0.86 }, warden_starroom: { fam: 'bone', rate: 0.68 },
};
const FAM = { gob: { cry: 'gob_cry', hurt: 'gob_hurt', die: 'gob_die' }, bone: { cry: 'bone_rise', hurt: 'bone_hurt', die: 'bone_die' },
  man: { cry: 'man_cry', hurt: 'man_hurt', die: 'man_die' }, cult: { cry: 'cult_cry', hurt: 'man_hurt', die: 'man_die' } };

/** a foe's cry as it arrives, its flinch, its death, by its kind (battle.js ENEMIES and the bosses)
 * @param {string} kind @param {'cry' | 'hurt' | 'die'} what @returns {Cue} */
export function voiceOf(kind, what) {
  const v = VOICE[kind] || VOICE.minion, f = FAM[v.fam];
  const cue = what === 'cry' && v.cry ? v.cry : f[what];
  return { cue, bus: 'voices', rate: v.rate, gain: what === 'hurt' ? 0.55 : what === 'cry' && VOICE[kind] && /chief|captain|stranger|standard|warden_|toadking|teague|choir|abbess/.test(kind) ? 1.15 : 1 };
}
/** the family a kind belongs to (one cry per family per wave) @param {string} kind */
export const familyOf = (kind) => (VOICE[kind] || VOICE.minion).fam;

// ── swings: by what's drawn swinging (the atlas name says the weapon or the school) ──────────────────────────────────
/** @param {string} atlas the actor atlas (hero_mage, goblin_archer, skeleton_rogue, …) @returns {Cue} */
export function swingOf(atlas) {
  const a = atlas || '';
  if (/crossbow|fowler/.test(a)) return { cue: 'bow', bus: 'combat', rate: 0.8, gain: 0.8 };
  if (/_bow|archer|skeleton_rogue/.test(a)) return { cue: 'bow', bus: 'combat', rate: 1, gain: 0.75 };
  if (/hero_mage|skeleton_mage|acolyte|boss_stranger|cantor|boss_choir|boss_abbess/.test(a)) return { cue: 'fire', bus: 'combat', rate: 1, gain: 0.7 };
  if (/shaman|bog_witch/.test(a)) return { cue: 'spirit', bus: 'combat', rate: 1.1, gain: 0.6 };
  if (/hexer/.test(a)) return { cue: 'hex', bus: 'combat', rate: 1.2, gain: 0.6 };
  const heavy = /brute|bruiser|garrow|skarn|warrior|barbarian|standard|reed_cutter|harvester|toadking|teague|quartermaster|vatwarden/.test(a);
  return { cue: 'swing', bus: 'combat', rate: heavy ? 0.82 : /goblin/.test(a) ? 1.2 : 1, gain: heavy ? 0.85 : 0.7 };
}

// ── footsteps: by the ground under the foot, and the figure's weight ────────────────────────────────────────────────
// outdoors (outdoor.js G_MAT): grass, dirt, cobble, water, bank, field. In a dungeon every floor rings in the rock:
// the echo step, brittle on bone, soft on flesh and in the poison.
/** @param {string} material @param {boolean} dungeon @param {string} [atlas] @returns {Cue} */
export function stepOf(material, dungeon, atlas = '') {
  let cue = 'step_cloth', rate = 1, gain = 0.8;
  if (dungeon) { cue = 'step_echo'; if (material === 'bone') rate = 1.2; else if (material === 'flesh' || material === 'poison') rate = 0.82; }
  else if (material === 'dirt') cue = 'step_leather';
  else if (material === 'cobble') { cue = 'step_leather'; rate = 1.16; gain = 0.9; }
  else if (material === 'bank' || material === 'water') { rate = 0.85; gain = 0.9; }
  if (/goblin/.test(atlas)) { rate *= 1.25; gain *= 0.6; }
  else if (/brute|bruiser|garrow|skarn|standard|barbarian/.test(atlas)) { rate *= 0.82; gain *= 1.1; }
  else if (/^skeleton/.test(atlas)) { cue = dungeon ? 'step_echo' : 'step_leather'; rate *= 1.3; gain *= 0.7; }
  return { cue, bus: 'steps', rate, gain };
}

// ── what the sim says happened (sim.bus) ─────────────────────────────────────────────────────────────────────────────
/** a cue for a sim event, or null (`hit`s are the listener's: they need the target's kind)
 * @param {string} name the bus event @param {any} ev its payload @returns {Cue | null} */
export function eventCue(name, ev) {
  if (name === 'combat') {
    switch (ev && ev.t) {
      case 'heal': return { cue: 'heal', bus: 'combat', gain: 0.55 };
      case 'ward': case 'warded': case 'lifeline': return { cue: 'ward', bus: 'combat', gain: 0.6 };
      case 'guard': case 'ability': return null;                // (a skill's own sound: skillCue, on its 'skill' event)
      case 'heavy': return { cue: 'swing', bus: 'combat', rate: 0.75, gain: 0.9 };
      case 'hex': return { cue: 'hex', bus: 'combat', gain: 0.6 };
      default: return null;
    }
  }
  if (name === 'levelUp') return { cue: 'levelup', bus: 'combat', gain: 0.8 };
  if (name === 'loot') return { cue: 'loot', bus: 'combat', gain: 0.6 };
  if (name === 'chestOpened') return { cue: 'chest', bus: 'combat', gain: 0.8 };
  if (name === 'descend') return { cue: 'stairs', bus: 'combat', gain: 0.7 };
  if (name === 'traded') return { cue: 'coins', bus: 'combat', gain: 0.7 };
  return null;
}

// ── each skill's own sound (the boss pass, docs/combat-fx.md: every one was the same war cry) ─────────────────────────
// Built from the bank's one-shots (the ice made for it, tools/audio/synth.mjs; the rest as they are): a cue pitched and layered so each reads apart, by class: the fighter's
// steel and breath, the rogue's whip and hiss, the mage's fire and frost, the cleric's bell-gold, the shaman's spirit
// and hex. Played on the skill's 'skill' event where it lands (Shield Wall's war cry on its cast); a heal's, a ward's and
// a hex's own event still sounds under it ('heal', 'ward', 'hex').
/** @type {Record<string, { at?: 'cast' | 'land', cues: [string, number, number][], strike?: [string, number, number][], go?: [string, number, number][] }>} [cue, rate, gain]; strike: a leap's touchdown (battle.js TIER.leap); go: a dash's start (TIER.step) */
const SKILL_SOUND = {
  cleave: { cues: [['swing', 0.66, 0.95], ['guard', 1.45, 0.35]] },                 // a heavy sweep, steel ringing
  shield_wall: { at: 'cast', cues: [['warcry', 0.92, 0.8], ['guard', 0.8, 0.7]] },   // the war cry, the shield set
  second_wind: { cues: [['spirit', 0.78, 0.55], ['warcry', 1.25, 0.3]] },             // a breath drawn, a grunt
  backstab: { cues: [['swing', 1.4, 0.75], ['bow', 1.7, 0.35]] },                      // a whip of a blade
  smoke_step: { cues: [['fire', 0.62, 0.45], ['spirit', 1.5, 0.25]] },                // a hiss of smoke
  venom: { cues: [['hex', 1.45, 0.5], ['drip', 1.3, 0.55]] },                          // a wet splash
  firebolt: { cues: [['fire', 0.82, 0.95], ['quake', 1.6, 0.35]] },                   // the burst, a thump under it
  frost_nova: { cues: [['ice', 1, 0.95]] },                                         // ice cracking out (the owner: the chime was a horn)
  arcane_ward: { cues: [['spirit', 1.6, 0.3]] },                                      // (its 'ward' sounds under it)
  mend: { cues: [['levelup', 1.65, 0.3]] },                                           // a bright chime (and its 'heal')
  bless: { cues: [['levelup', 1.22, 0.45], ['ward', 0.9, 0.3]] },                      // a bell, a hum
  turn_undead: { cues: [['levelup', 0.8, 0.6], ['quake', 1.15, 0.4]] },               // a deep bell, the dead shaken
  spirit_drain: { cues: [['spirit', 0.74, 0.6]] },                                    // a low draw
  ancestors_breath: { cues: [['spirit', 1.28, 0.55], ['heal', 0.7, 0.25]] },       // a long breath out
  hex: { cues: [['cult_cry', 1.45, 0.22]] },                                          // a whisper (and its 'hex')
  // the tiers (GDD §5.1 v1.55)
  vault: { cues: [['warcry', 1.1, 0.55]], strike: [['quake', 0.9, 0.85], ['swing', 0.6, 0.5]] },   // a shout as he springs; the landing's thud, the blade (v1.99: on the touchdown)
  cutting_wave: { cues: [['swing', 0.52, 0.9], ['ward', 1.9, 0.3]] },                 // a long sweep, a ringing edge
  earthshatter: { cues: [['quake', 0.62, 0.95], ['guard', 0.6, 0.4]] },              // the floor breaking
  whirling_blades: { cues: [['swing', 1.15, 0.6], ['swing', 0.88, 0.45]] },          // blades round, twice
  kidney_shot: { cues: [['guard', 1.35, 0.6], ['man_hurt', 1.2, 0.25]] },           // a dull hard blow, a gasp
  fan_of_knives: { cues: [['bow', 1.35, 0.6], ['swing', 1.75, 0.4]] },              // knives leaving
  shadowstep: { go: [['spirit', 1.9, 0.35]], cues: [['swing', 1.55, 0.7]] },          // a rush as she goes, a cut as she comes out
  caltrops: { cues: [['coins', 1.5, 0.55], ['drip', 0.8, 0.3]] },                    // iron scattered on stone
  flare: { cues: [['fire', 0.6, 0.7], ['quake', 1.45, 0.45]] },                      // the pillar's roar
  gather: { cues: [['spirit', 0.55, 0.5], ['ward', 0.7, 0.35]] },                    // a pull of air
  glacial_tomb: { cues: [['ice', 0.72, 0.9], ['guard', 1.9, 0.3]] },                // ice closing, deeper
  blizzard: { cues: [['spirit', 1.15, 0.4], ['fire', 1.85, 0.25]] },                // a wind, sleet
  sanctuary: { cues: [['levelup', 1.45, 0.4], ['heal', 0.9, 0.35]] },              // a chime, a hum held
  consecrate: { cues: [['levelup', 1.05, 0.4], ['ward', 0.6, 0.3]] },              // a low bell on the floor
  revive: { cues: [['levelup', 0.95, 0.55], ['heal', 1.2, 0.45]] },                 // a bell, breath back
  judgement: { cues: [['levelup', 0.7, 0.6], ['quake', 0.9, 0.55]] },              // a great bell, the pillar
  binding_roots: { cues: [['hex', 0.7, 0.5], ['step_leather', 0.6, 0.5]] },         // creak and grip
  old_marks: { cues: [['hex', 1.9, 0.35], ['bow', 0.8, 0.3]] },                      // a mark struck
  spirit_totem: { cues: [['spirit', 0.95, 0.5], ['guard', 0.7, 0.35]] },           // the post set, a low hum
  thunder_drum: { cues: [['quake', 1.25, 0.8], ['warcry', 0.6, 0.3]] },             // the drum's boom
};
/** the sound of a skill's moment, or [] (its event: battle.js skillEv) @param {string} id @param {'cast' | 'land' | 'strike' | 'go'} at @returns {Cue[]} */
export function skillCue(id, at) {
  const S = SKILL_SOUND[id]; if (S && at === 'strike') return (S.strike || []).map(([cue, rate, gain]) => ({ cue, bus: 'combat', rate, gain }));
  if (S && at === 'go') return (S.go || []).map(([cue, rate, gain]) => ({ cue, bus: 'combat', rate, gain }));   // (a dash's or a hop's start: moves.js)
  if (!S || (S.at || 'land') !== at) return [];
  return S.cues.map(([cue, rate, gain]) => ({ cue, bus: 'combat', rate, gain }));
}
/** every skill with a sound of its own (for checks) */
export const SKILL_SOUNDS = Object.freeze(Object.keys(SKILL_SOUND));
// the bosses' mechanics, and a ward breaking: heard where they happen. A list sounds on every one of its event's
// payloads; an object picks by the moment the payload says (phaseOf: told, landed, the flare on, the verse begun …), and
// a moment it doesn't name is silent (a warning's end, the flare's going off). A layer's fourth number delays it, s.
/** @typedef {[string, number, number, number?]} Layer [cue, rate, gain, delay s] */
/** @typedef {'coming' | 'landed' | 'ended' | 'walking' | 'start' | 'broken' | 'stood' | 'on' | 'off' | 'any'} Phase */
/** the moment a boss event's payload is of @param {any} ev @returns {Phase} */
export function phaseOf(ev) {
  if (!ev) return 'any';
  for (const k of /** @type {const} */ (['coming', 'landed', 'ended', 'walking', 'start', 'broken', 'stood'])) if (ev[k]) return k;
  return 'on' in ev ? (ev.on ? 'on' : 'off') : 'any';
}
/** @type {Record<string, Layer[] | Partial<Record<Phase, Layer[]>>>} */
const FIGHT_SOUND = {
  bossIssue: [['guard', 0.7, 0.75], ['swing', 0.8, 0.5]],      // arms handed out, a blade drawn
  bossCall: [['warcry', 0.72, 0.9]],                            // Garrow's shout
  bossKindle: [['fire', 0.6, 0.8], ['bone_rise', 1, 0.5]],      // a fire caught, the dead getting up
  bossSwarm: [['quake', 1.9, 0.6], ['swing', 0.45, 0.4]],       // the drum, a skin struck
  bossVespers: [['spirit', 0.6, 0.6], ['cult_cry', 1.3, 0.3]],  // a voice joining the singing
  bossFlood: [['levelup', 0.48, 0.8], ['drip', 0.6, 0.6]],   // a bell's toll, water
  bossMud: [['quake', 1.2, 0.6]],                               // the stamp
  wardBreak: [['ward', 1.75, 0.6], ['swing', 1.9, 0.35]],        // glass going
  // the Heights (H2–H4) and the finale (T3), 2026-11-30: the critics' "no sound cues". The synth cues (tools/audio/synth.mjs):
  // volley, chain, horn, rush, hymn, snuff; the rest the bank's own, pitched. No cue twice in one moment (the engine's
  // gap would drop the second)
  bossCornice: {
    coming: [['ice', 0.5, 0.5], ['quake', 1.8, 0.3]],                             // the snow lip cracking, the ledge creaking
    landed: [['rush', 0.62, 0.8], ['quake', 0.75, 0.55]],                          // it gives way: snow pouring over the drop
  },
  redhandTurn: [['volley', 1, 0.85], ['man_cry', 0.82, 0.4]],                     // Nan Ruddock's crossbows loosed on the Cult
  bossChoir: {
    coming: [['ice', 1.4, 0.6], ['ward', 2.1, 0.22]],                             // the glass cracking on a pilgrim, a ring in it
    landed: [['ice', 0.8, 0.75], ['quake', 1.55, 0.45], ['bone_rise', 1.25, 0.3]], // it bursts; a stone foot down, a breath
  },
  bossLampDown: {
    coming: [['chain', 1, 0.8]],                                                  // Cobb's key: the chain running out (1.4 s of the 1.5)
    landed: [['quake', 0.82, 0.65], ['guard', 0.55, 0.55], ['coins', 0.55, 0.3]],  // the lamp lands: the thud, its iron, the last links
  },
  bossStanding: {
    coming: [['spirit', 0.48, 0.9]],                                              // the lamp's light drawn to him where he lies
    landed: [['bone_rise', 0.82, 0.55], ['step_metal', 0.7, 0.5]],               // up again, his harness
  },
  bossLampBroken: [['ice', 0.62, 0.75], ['guard', 0.48, 0.55], ['heal', 0.72, 0.4, 0.35]],   // its glass bursting, the iron; the guard let go
  bossAttention: {
    coming: [['horn', 1, 0.58]],                                                   // the Legate's horn
    landed: [['quake', 1.4, 0.55], ['step_metal', 0.6, 0.45], ['guard', 0.95, 0.3]],   // the halt stamped, harness, shields grounded
  },
  bossRanks: {
    coming: [['spirit', 0.52, 0.45], ['levelup', 0.5, 0.3]],                    // the vessel's light gathering, a low toll
    landed: [['bone_rise', 0.72, 0.6], ['step_echo', 0.7, 0.55]],                // the rank coming on
  },
  bossFed: [['fire', 0.52, 0.8], ['spirit', 0.66, 0.4]],                          // one walks into the fire; his soul drawn up
  bossFlare: { on: [['rush', 0.85, 0.8], ['fire', 0.45, 0.6]] },                 // the flame flaring
  bossKindlerIn: {
    walking: [['cult_cry', 0.72, 0.5]],                                           // the Kindler's last word as he goes
    landed: [['rush', 0.55, 0.8], ['quake', 0.62, 0.55]],                        // the column standing up out of the mouth
  },
  bossVerse: {
    start: [['hymn', 1, 0.75]],                                                   // Lucan's verse beginning
    broken: [['man_hurt', 0.92, 0.85], ['ice', 1.7, 0.5]],                        // cut off: a gasp, a crack through it
    stood: [['heal', 0.82, 0.35]],                                                // breath back (his 'start' follows)
  },
  bossVerseDone: [['snuff', 1, 0.8], ['levelup', 0.66, 0.35, 0.5]],             // the flame going out; a bell in the dark after
  bossVesselBroken: [['quake', 0.5, 0.45], ['guard', 0.42, 0.45], ['ice', 0.55, 0.5], ['levelup', 0.78, 0.4, 0.45], ['heal', 0.8, 0.35, 0.6]],   // its iron flying; the faithful freed
};
/** every event with a fight sound (listen.js hears each; for checks) */
export const FIGHT_SOUNDS = Object.freeze(Object.keys(FIGHT_SOUND));
/** @param {Layer[]} L @param {Cue['bus']} bus @returns {Cue[]} */
const cuesOf = (L, bus) => L.map(([cue, rate, gain, when]) => (when ? { cue, bus, rate, gain, when } : { cue, bus, rate, gain }));
/** the sound of a boss's mechanic or a ward breaking, or [] @param {string} name @param {any} [ev] @returns {Cue[]} */
export function fightCue(name, ev) {
  if (name === 'bossFlood' && ev && !(ev.level > 0)) return [];
  const S = FIGHT_SOUND[name]; if (!S) return [];
  return cuesOf(Array.isArray(S) ? S : S[phaseOf(ev)] || [], 'combat');
}

// ── the ending (ui/ending.js, T4): the finale's swell as it opens, and a soft cue on each page ────────────────────────
// 'finale' (core.js, the first time: the ending plays) the verse again, lower and slower, once the vessel's crash has
// rung out; then each card a low bell, the credits a breath, the last card (home to Frosthold) a brighter bell and a hum
/** @type {Record<string, Layer[]>} */
const ENDING_SOUND = {
  finale: [['hymn', 0.75, 0.45, 1.4]],
  card: [['levelup', 0.58, 0.16]],
  credits: [['heal', 0.66, 0.2]],
  after: [['levelup', 0.78, 0.2], ['heal', 0.9, 0.15, 0.2]],
};
/** the ending's sound: 'finale' as it opens, else a page's kind ('card' | 'credits' | 'after'), or [] @param {string} what @returns {Cue[]} */
export const endingCue = (what) => cuesOf(ENDING_SOUND[what] || [], 'combat');

// ── calls: the sparse sounds, single and never closer than CALL_MIN s apart (the owner, 2026-10-03: "Drip sound should
// have at least 10 sec between each drop", then "same with birds and owls"; the loops they replace dripped 12 times in
// 10 s, and the birds and the owl never stopped). A drip in the dungeons; outdoors a bird by day, an owl at dusk and by
// night, fewer under weather. Wetter places drip nearer the minimum, the mill's dry cellars seldom; a hushed bird calls
// seldom. r: 0..1, the listener's own chance.
export const CALL_MIN = 10, DRIP_MIN = CALL_MIN;
/** seconds until the next drop @param {string | null} theme @param {number} r */
export function dripGap(theme, r) {
  const span = theme === 'desert' ? 20 : theme === 'poison' || theme === 'warren' ? 6 : 12;   // the mill · the chapel's pools, the old mine · the rest
  return DRIP_MIN + (theme === 'desert' ? 6 : 0) + Math.max(0, Math.min(1, r)) * span;
}
/** a drop: one of the cut drips, now nearer, now farther off in the dark @param {number} r @returns {Cue} */
export const dripOf = (r) => ({ cue: 'drip', bus: 'ambient', rate: 0.9 + 0.2 * r, gain: 0.45 + 0.4 * r });

// how lively each call is here and now, 0..1 (0: none). part: the time of day (0 dawn · 1 day · 2 dusk · 3 night).
const BIRDS = [0.55, 0.5, 0.22, 0], OWLS = [0, 0, 0.18, 0.5], FULL = { bird: 0.55, owl: 0.5 }, SPAN = { bird: 10, owl: 14 };
/** @param {{ kind: string, part: number, weather?: { kind: string, k: number } }} w @returns {{ drip: number, bird: number, owl: number }} */
export function callsFor({ kind, part, weather = { kind: 'clear', k: 0 } }) {
  if (kind === 'dungeon') return { drip: 1, bird: 0, owl: 0 };
  let bird = BIRDS[part] ?? 0, owl = OWLS[part] ?? 0;
  if (kind === 'town') { bird *= 0.6; owl *= 0.6; }
  const wk = weather.k || 0, hush = ({ rain: 0.85, snow: 0.7, fog: 0.5, wind: 0.4 })[weather.kind] ?? 0;   // they go quiet under weather
  bird *= 1 - hush * wk; owl *= 1 - hush * 0.6 * wk;
  return { drip: 0, bird: bird < 0.03 ? 0 : bird, owl: owl < 0.03 ? 0 : owl };
}
/** seconds until the next call: the minimum, and longer the quieter its place @param {'drip' | 'bird' | 'owl'} name
 * @param {number} level (callsFor) @param {string | null} theme @param {number} r */
export function callGap(name, level, theme, r) {
  if (name === 'drip') return dripGap(theme, r);
  const q = Math.min(1, Math.max(0.08, level / FULL[name]));
  return CALL_MIN + (Math.max(0, Math.min(1, r)) * SPAN[name]) / q;
}
/** a call: one of its cut variants, a little nearer or farther (and a different bird) each time
 * @param {'drip' | 'bird' | 'owl'} name @param {number} level @param {number} r @returns {Cue} */
export function callOf(name, level, r) {
  if (name === 'drip') return dripOf(r);
  const near = 0.5 + 0.5 * Math.min(1, level / FULL[name]);
  return name === 'bird' ? { cue: 'bird', bus: 'ambient', rate: 0.92 + 0.18 * r, gain: (0.18 + 0.2 * r) * near } : { cue: 'owl', bus: 'ambient', rate: 0.95 + 0.08 * r, gain: (0.16 + 0.14 * r) * near };
}

// ── ambience: the level each loop should sit at, here and now ───────────────────────────────────────────────────────
// waterD: tiles from the view's centre to the nearest river or mill-race tile (Infinity: none near). theme: the dungeon's
// (sites.js), null for the barrows. (The time of day is callsFor's: the birds and the owl.)
export const RIVER_REACH = 14;
// weather: sim/weather.js (outdoors): rain hisses; wind blows; snow brings a soft wind (the birds' and owls' hush under
// it is callsFor's).
/** @param {{ kind: string, theme?: string | null, part?: number, waterD: number, weather?: { kind: string, k: number } }} w @returns {Record<string, number>} */
export function ambienceFor({ kind, theme = null, waterD, weather = { kind: 'clear', k: 0 } }) {
  const out = { amb_river: 0, amb_cave: 0, amb_fire: 0, amb_wind: 0, syn_rain: 0 };
  if (kind === 'dungeon') {
    out.amb_cave = theme === 'desert' ? 0.3 : 0.5;                                                  // the mill's cellars are dry
    if (theme === 'warren') out.amb_fire = 0.3;                                                     // goblin fires down the tunnels
    return out;
  }
  if (waterD < RIVER_REACH) { const k = 1 - waterD / RIVER_REACH; out.amb_river = Math.min(1, k * k * 1.15); }
  const wk = weather.k || 0;
  if (weather.kind === 'rain') out.syn_rain = 0.75 * wk;
  if (weather.kind === 'wind') out.amb_wind = 0.85 * wk;
  if (weather.kind === 'snow') out.amb_wind = 0.35 * wk;                                 // a soft wind over the snow
  return out;
}
