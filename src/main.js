// main.js — boot + game loop. Fixed 20 Hz sim, render interpolated at display rate.

import { createSim, TICK_DT, AWAY_MIN } from './sim/core.js';
import { createRenderer } from './render/renderer.js';
import { watchSafeArea } from './ui/safearea.js';
import { createInput } from './ui/input.js';
import { createHud } from './ui/hud.js';
import { createTownMenu } from './ui/townmenu.js';
import { createPartyPanel } from './ui/party.js';
import { createCompass } from './ui/compass.js';
import { createGearSheet } from './ui/sheet.js';
import { SLOTS, activeSlot, setActiveSlot, readSlot, writeSlot, migrateLegacy, createAutosave } from './persist/save.js';
import { createSlotsWindow } from './ui/slots.js';
import { createTitle } from './ui/title.js';
import { createBlackbox } from './ui/blackbox.js';
import { createCreation } from './ui/create.js';
import { createFirstSteps, firstOpen } from './ui/firststeps.js';
import { createPartyScreen } from './ui/partyscreen.js';
import { createCinema } from './cutscene/player.js';
import { createDialogue } from './ui/dialogue.js';
import { createJournal } from './ui/journal.js';
import { createWorldMap } from './ui/worldmap.js';
import { createStepOut } from './ui/stepout.js';
import { createShrineCard } from './ui/shrine.js';
import { createTowerCard } from './ui/tower.js';
import { createCityMenu, visitWalk } from './ui/citymenu.js';
import { createInspect } from './ui/inspect.js';
import { loadStandinWords, sayText } from './ui/standinwords.js';
import { placeById, nearDoor } from './sim/city.js';
import { createBowl } from './ui/bowl.js';
import { createPartyUp } from './ui/partyup.js';
import { createRing } from './ui/ring.js';
import { createChatDock } from './ui/chatdock.js';
import { createChat } from './net/chat.js';
import { createAway } from './ui/away.js';
import { createDefeat } from './ui/defeat.js';
import { createEnding } from './ui/ending.js';
import { createGuildTerms } from './ui/guildterms.js';
import { createBrightness } from './ui/brightness.js';
import { NPCS } from './sim/npcs.js';
import { screenDirToWorld } from './render/iso.js';
import { createAudio } from './audio/engine.js';
import { createListener } from './audio/listen.js';
import { holdWeather } from './render/weatherfx.js';
import { readGraphics, writeGraphics, feelK, motionArpg, rulesArpg, lookAaa, lookPart } from './render3d/settings.js';
import { createFpsMeter } from './ui/fps.js';
import { createFrameTest } from './ui/frametest.js';
import { createAccount, loadOnline } from './net/account.js';
import { createWorldFail } from './ui/worldfail.js';
import { setPortraitModels } from './ui/portraits.js';

const WORLD_SEED = 20260807;                      // slot 1's world (and every pre-slots save)
const params = new URLSearchParams(location.search);
// Theme picks the level's terrain (dread · desert · poison · ember · lava · chasm).
// Defaults to a seed-derived theme; ?theme= overrides for previewing a biome.
const THEME = new URLSearchParams(location.search).get('theme') || undefined;

const canvas = document.getElementById('game');
// Dev hooks (?dev: the live sim on globalThis, slow motion, manual clock, the Stage) exist only on a local
// server — on a deployed build they'd be a one-line cheat console. (They can't make cheating
// *possible*, only easy: progression is trusted only once the server replays it — replay.js.)
const DEV = location.search.includes('dev') && /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
// ?scene=town|overland|dungeon|city picks where a fresh game starts (default: Thornwick; city: Solmere, docs/solmere-plan.md); ?dev&scene=stage is the art
// review's icons and faces (src/dev/review.js), refused off localhost.
const SCENE0 = new URLSearchParams(location.search).get('scene') || 'town', STAGE = SCENE0 === 'stage' && DEV;
// the Stage on Luminati (src/dev/stage.js; show=cast|fx): the cast lined up, or the live effects, in a real dungeon room; the
// review's icons and faces (show=icons|faces) are HTML over a hidden game
const STAGE3D = STAGE && ['cast', 'fx'].includes(new URLSearchParams(location.search).get('show') || ''), REVIEW = STAGE && !STAGE3D;
const SCENE = SCENE0 === 'stage' && !DEV ? 'town' : STAGE3D ? 'dungeon' : SCENE0;
// ?region=vale|fens|reach|heights previews another region's hub town (same buildings, its own tones), or with
// ?scene=overland its overland (the Reach's and the Heights' are previews: docs/reach-heights-overlands.md).
const REGION = new URLSearchParams(location.search).get('region') || 'vale';
// ?scene=dungeon&site=wickham_keep|sunken_chapel|proving_pens|ninth_milestone|toadking_mound|… previews another dungeon site (sim/sites.js; a parked one, the Mill or the Warren, too).
const SITE = new URLSearchParams(location.search).get('site') || 'barrows';
// Game slots (GDD §6.1): three games, each its own seed, main character, party and progress.
// ?slot=N picks one (and makes it active). An explicit ?scene= link (review / preview) starts
// fresh there and never writes a slot — before slots it silently overwrote the real save.
const PREVIEW = params.has('scene');
await migrateLegacy();                                            // the v3 single save → slot 1
const SLOT = params.has('slot') ? Math.max(1, Math.min(SLOTS, +params.get('slot') || 1)) : activeSlot();
if (params.has('slot')) setActiveSlot(SLOT);
const saved = PREVIEW ? null : await readSlot(SLOT);
// (a PROTOTYPE, docs/dream-region-proposal.md §7: "take your own company in") the Lampdream's preview with the company of
// the slot it was opened from: the menu's go hands this tab a copy of the slot's snapshot (sessionStorage, DREAMER); the
// preview reads it back as a save is read (sim.dreamIn: restore's checks) and never writes a slot, so nothing done in the
// dream is kept. No copy, a copy with no hero, or one that won't read: a fresh hero, as before
const DREAMER = 'emberfall.dreamer';
const dreamer = PREVIEW && SCENE0 === 'overland' && REGION === 'dream' ? (() => {
  try { const d = JSON.parse(sessionStorage.getItem(DREAMER) || 'null'); return d && d.data && d.data.created && Array.isArray(d.data.party) && d.data.party.length ? d : null; } catch { return null; }
})() : null;
// (?dev&seed=N, localhost only, with a preview's ?scene=: a fresh world on that seed, so a generated floor's other draws can
// be shot, the Mere Tower's among them: docs/art-critic-pass-stone.md)
const SEED = saved ? saved.data.seed >>> 0 : dreamer && Number.isFinite(dreamer.data.seed) ? dreamer.data.seed >>> 0 : DEV && PREVIEW && params.get('seed') ? +params.get('seed') >>> 0 : SLOT === 1 ? WORLD_SEED : crypto.getRandomValues(new Uint32Array(1))[0];
const sim = createSim(SEED, THEME, { scene: SCENE, region: REVIEW ? (params.get('floor') || 'grass') : REGION, site: SITE });   // (the Stage's floor in region's place: outdoor.js)
if (DEV && params.has('standins')) sim.standinsHeld(Number(params.get('standins')));   // (?dev&standins=N, localhost: that many stand-ins in Solmere, for figperf: docs/solmere-plan.md §9)
if (DEV) globalThis.__sim = sim;   // dev inspection hook
// offline progress (ui/away.js; GDD §12): made before anything presentational listens, then the bus is sealed, so while
// the time away plays through (the bus quiet) only the sim's own listeners and its collector hear the hours of fighting
let autosave = null;
const away = createAway({ sim, hold: (on) => { if (autosave) { autosave.hold(on); if (!on) autosave.save(); } }, refresh: () => {
  renderer.refresh();
  sim.bus.emit('countersChanged', { ...sim.state.counters }); sim.bus.emit('partyChanged', sim.state.party);
  sim.bus.emit('boonsChanged', { ...(sim.state.boons || {}) }); sim.bus.emit('questTracked', { id: sim.state.tracked });
} });
sim.bus.seal();
if (DEV) globalThis.__away = away;
const input = createInput(canvas);
watchSafeArea();   // the notch's side on a phone held sideways (--safe-l / --safe-r)
const renderer = createRenderer(canvas, sim, input);
renderer.setFeel(feelK(readGraphics().feel));   // (the menu's Hit feel: hit-stop and jolt, render3d/settings.js)
// the camera's zoom (the owner, 2026-11-10): the stored one at boot; a pinch or the wheel sets it at once and stores it
// when the gesture ends (render3d/settings.js; the Graphics row too)
renderer.setZoom(readGraphics().zoom / 100);
input.onZoom({ get: () => renderer.zoom, set: (z) => { renderer.setZoom(z); }, done: () => { writeGraphics({ zoom: Math.round(renderer.zoom * 100) }); } });
if (DEV) globalThis.__renderer = renderer;   // dev: hit-tests for captures and browser tests
// the world in Luminati (docs/luminati-port-plan.md; Luminati only, A21): the renderer stays the game's eye (its camera,
// its figures' frames, everything over the world, every tap); Luminati draws the world under it (render3d/hybrid.js).
// Not on the art review's icons and faces (?dev&scene=stage&show=icons|faces), HTML over a hidden game; on the Stage's cast, yes.
let world3d = null;
// the flight recorder (ui/blackbox.js): each scene change, the memory it can see, errors, so a page a phone dropped and
// loaded again can say afterwards what it was doing (the menu's Developer panel, the debug report)
const blackbox = createBlackbox(sim, { transiting: () => renderer.transiting, stats: () => (world3d && world3d.world && world3d.world.loadStats ? world3d.world.loadStats() : null) });
// (Luminati only, docs/luminati-only-cleanup.md: a world it can't draw says so, with Retry, instead of staying black)
const worldFail = createWorldFail({ retry: async () => { if (!PREVIEW && sim.state.created) await writeSlot(SLOT, sim).catch(() => {}); location.reload(); } });
// ?world=off (localhost only, kept for the tab: a slot's switch drops the URL's flags; ?world=on ends it): no world drawn,
// an empty painter in Luminati's place, for the browser suite's flow checks (slots, menus, dialogue, quests). Luminati in
// software on CI costs ~50 s a page load; the checks about the world itself ask for it (test/browser/run.mjs). Not a
// fallback: nothing is drawn, and off localhost it's ignored.
let WORLD_OFF = false;
if (/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)) {
  const q = params.get('world'), key = 'emberfall.world';
  try { if (q === 'off' || q === 'on') sessionStorage.setItem(key, q); WORLD_OFF = (q || sessionStorage.getItem(key)) === 'off'; } catch { WORLD_OFF = q === 'off'; }
}
if (WORLD_OFF && !STAGE) renderer.setExternal({ ready: () => true, frame: () => {} });
else if (!REVIEW) {
  import('./render3d/hybrid.js').then(({ attachLuminati }) => attachLuminati({ renderer, sim, region: REGION }))
    .then((h) => { world3d = h; if (DEV) globalThis.__world3d = h; })
    .catch((err) => { console.error('[luminati] the world renderer failed to start:', err); worldFail.show(String(err?.message || err)); });
}
// sound (docs/sound-plan.md): presentation only, listening to the sim and the renderer. Browsers let it start only after
// a gesture, so the first tap or key starts it; the player's settings (the menu's Sound) are kept per device.
const audio = createAudio();
createListener({ sim, audio, renderer });
for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, () => audio.start(), { capture: true });
if (DEV) globalThis.__audio = audio;
if (REVIEW) import('./dev/review.js').then(({ createReview }) => { globalThis.__stage = createReview({ params }); });   // the art review's icons and faces (docs/art-review.md)
const hud = createHud(sim);
setPortraitModels(!WORLD_OFF && !/sprites/.test(params.get('figures') || ''));   // (each member's own face on their card: not with no world, or ?figures=sprites)
const partyPanel = createPartyPanel(sim);
const partyScreen = createPartyScreen({ sim, openSheet: (i) => gearSheet.open(i) });   // the three hero slots and the bench
const guildTerms = createGuildTerms({ sim });   // the Lantern Guild's terms for its sellswords (GDD §6.2): from the tavern and a Contract tab
const townMenu = createTownMenu(sim, partyPanel, { openParty: () => partyScreen.open(), openTerms: () => guildTerms.open(), openMap: () => worldMap.open('world'), models: !WORLD_OFF && !/sprites/.test(params.get('figures') || ''), closeOthers: () => cityMenu.close() });   // subscribe before restore, so a loaded counters event repaints
const journal = createJournal({ sim, npcName: (id) => (cast[id] ? cast[id].name : id), toast: (m, ms, key, o) => hud.show(m, ms, key, o), partyPanel });   // quests (M4): the Journal, tracker and toasts
const worldMap = createWorldMap({ sim, toast: (m, ms) => hud.show(m, ms), inSquare: () => townMenu.inSquare(), questTitle: (id) => journal.title(id), minimap: () => renderer.minimapRect, ringClock: (f) => ring.clock(f) });   // the World map and the Guild's coach (docs/worldmap-travel-proposal.md)
createStepOut({ sim, partyPanel });   // the way out of a fight (GDD §7.1)
createShrineCard({ sim });             // a shrine's blessing, offered: Use or Close (GDD §3.6)
createTowerCard({ sim });              // the Mere Tower's landings: Climb on or Home with Wenna (GDD §17)
const bowl = createBowl({ sim, partyPanel });
const partyUp = createPartyUp({ sim });         // Party Up and raids (GDD §18 v1.97): from ☰, the lobby, the run's end      // the Bowl (GDD §17 v1.85): its board from ☰, the bout's bar and speed, the result
// Solmere's own sheets (docs/solmere-plan.md §4, step C3): the signposts' boards and the places that aren't a service, each
// opening the game's own window where it has one (the Muster Yard Party Up, the Bowl's office the Bowl, the coach stand the coach)
const cityMenu = createCityMenu({ sim, closeOthers: () => townMenu.close(), openPartyUp: () => partyUp.open(), openBowl: () => bowl.open(),
  openCoach: () => { worldMap.open('world'); firstOpen('coach'); }, openChronicle: () => journal.chronicle() });
// other heroes in Solmere (docs/solmere-plan.md §7, step C5): a tap on one opens its sheet (Invite into Party Up's seat,
// Wave, Whisper); their lines over their heads as the Here channel takes them (ui/chatdock.js), the emotes' words
const inspect = createInspect({ sim, renderer, invite: (id) => partyUp.invite(id), closeOthers: () => { cityMenu.close(); townMenu.close(); } });
loadStandinWords().then((W) => { if (!W) return; renderer.setOtherWords(W.sheet); sim.bus.on('standinSays', (e) => { const t = sayText(W.lines, e); if (t) renderer.say(e.id, t); }); });
const ring = createRing({ sim, params, dev: DEV });
renderer.ringClock = (f) => ring.clock(f);   // (the minimap's old stones, lit while the Kingstone stands)   // the Kingstone (GDD §19 v1.105): the hour's line, Enter the Ring at the old stones, its bar and end card
createDefeat({ sim });                // a wipe: what happened, before you wake at the Shrine (ui/defeat.js)
createCompass(sim, { partyPanel, inSquare: () => townMenu.inSquare(), questTitle: (id) => journal.title(id), everyPlace: { open: () => cityMenu.openNearest(), words: () => cityMenu.words } });   // compass travel (docs/compass-mockup.html)
const chatDock = createChatDock({ sim, partyPanel, ring, chat: createChat(), questTitle: (id) => journal.title(id) });   // swipe the cards left: the chat, World and Company news (ui/chatdock.js)
const gearSheet = createGearSheet(sim, { partyPanel, openTerms: () => guildTerms.open(), models: !WORLD_OFF && !/sprites/.test(params.get('figures') || ''), busy: () => renderer.transiting });   // tap a party card: gear, stats, the bag (docs/gear-mockup.html)
hud.onWage(() => { if (sim.world.kind !== 'town') return false; townMenu.openHire(); return true; });   // the wage line under the gold
if (DEV) globalThis.__gear = gearSheet;
// named NPCs (M4): their look, name and Ink file from content/npcs/; tap one to talk (dialogue.js)
const cast = {};
Promise.all(Object.keys(NPCS).map((id) => fetch(`./content/npcs/${id}.json`).then((r) => r.json()).then((d) => { cast[id] = d; }).catch(() => {})))
  .then(() => renderer.setCast(cast));
const dialogue = createDialogue({ sim, cast: () => cast, openService: (kind) => townMenu.open(kind), questTitle: (id) => journal.title(id) });

// Restore the slot's game (party, counters, the dungeon overlay, discovery). Must run before
// the first render so restored mods are reflected in chunk bakes.
if (saved) sim.restore(saved.data);
else if (dreamer) { try { if (!sim.dreamIn(dreamer.data)) throw new Error('not in the dream'); } catch { try { sessionStorage.removeItem(DREAMER); } catch { /* */ } location.reload(); } }   // (a copy that won't read: the fresh preview)
// (a PROTOTYPE, docs/arpg-motion-proposal.md §7) the sim's Action-RPG rules as this device has them (the menu's Developer →
// Prototypes, render3d/settings.js rulesArpg): a command, so the slot keeps them and a replay sees them (sim/arpg.js)
if (rulesArpg() !== !!sim.state.arpg) sim.commands.push({ type: 'arpg', on: rulesArpg() });
// Autosave only a game that has its hero: a slot stays empty until creation's Begin.
const startAutosave = () => { if (PREVIEW || autosave) return; autosave = createAutosave(sim, SLOT); autosave.save(); };
if (sim.state.created) startAutosave();
sim.bus.on('heroCreated', startAutosave);
const slots = createSlotsWindow({ active: SLOT, saveNow: () => (PREVIEW || !sim.state.created ? Promise.resolve(true) : writeSlot(SLOT, sim)) });

// Boot, title and creation (development plan §2.1): the studio splash and the loading screen
// (cutscene/player.js, waiting on the renderer's first atlases) → the title / pause menu
// (title.js) → Begin plays the intro, "The Chronicle of the Fall", then character creation
// (create.js). The sim doesn't tick through any of it, except creation, since Begin is a command
// the sim has to take. The intro's music plays on under the title and creation, and fades out
// into play. ?notitle (tests, captures) and previews skip all of it and play straight away.
const BOOT = !PREVIEW && !params.has('notitle');
let paused = BOOT;
// the Stage's lineup (src/dev/stage.js): the cast in a real room, the sim held still
if (STAGE3D) import('./dev/stage.js').then(({ createStage }) => { globalThis.__stage = createStage({ sim, renderer, params, setPaused: (on) => { paused = on; } }); });
const cinema = createCinema();
createEnding({ sim, setPaused: (on) => { paused = on; } });   // the ending, once the Vessel is broken (T4: ui/ending.js); replayed from the Journal's end card
// the first steps (ui/firststeps.js, GDD §6.1 v1.64): after Ready, once the square is up and the HUD on it, one card at a time
const firstSteps = createFirstSteps({ slot: SLOT, setPaused: (on) => { paused = on; }, cards: !params.has('notitle') });   // (?notitle: tests and captures, no first-open card over them)
// the first-open cards for what isn't a window (docs/first-steps-plan.md §3): a dungeon's first room (the fight held
// while it's read), the first fall (after the defeat screen has gone)
sim.bus.on('battle', (b) => { if (b.on && sim.world.kind === 'dungeon') firstOpen('room', { pause: true }); });
sim.bus.on('fallen', () => firstOpen('fallen', { pause: true }));
sim.bus.on('defeat', () => { const t = setInterval(() => { if (document.querySelector('#defeat.on')) return; clearInterval(t); firstOpen('fallen'); }, 400); });
// Solmere's card, the first time you stand in the city (docs/solmere-plan.md §8, answer 1: it says the crowd is part
// stand-ins, once), when the city is drawn and the bar up under it
function cityCard() {
  let n = 0; const t = setInterval(() => {
    if (++n > 240 || !sim.world.city) return clearInterval(t);
    if (renderer.transiting || paused || !document.querySelector('#hubBar.on')) return;
    clearInterval(t); firstOpen('city');
  }, 250);
}
sim.bus.on('levelChanged', () => { if (sim.world.city) cityCard(); });
if (sim.world.city) cityCard();
function stepsWhenReady() {
  let n = 0; const t = setInterval(() => {
    if (++n > 240) return clearInterval(t);                                        // (a minute: a world that never came up has its own message)
    if (renderer.transiting || !document.querySelector('#party .card') || paused) return;
    clearInterval(t); firstSteps.open();
  }, 250);
}
const creation = createCreation({ sim, onDone: () => { paused = false; cinema.stopMusic(); stepsWhenReady(); }, models: !WORLD_OFF && !/sprites/.test(params.get('figures') || '') });   // (the look as its model: not with no world, or ?figures=sprites)
// Graphics (render3d/settings.js, per device): the depth of field, the hit feel, the brightness dial and the frame rate,
// each at once (the world is always Luminati's: docs/luminati-only-cleanup.md)
const fpsMeter = createFpsMeter(); fpsMeter.show(readGraphics().fps === 'on');   // (the menu's Frame rate: ui/fps.js)
// the Frame test (ui/frametest.js, render3d/frametest.js): each piece of the world's picture timed on this device, from Graphics
const frameTest = createFrameTest({ world: () => (world3d ? world3d.world : null), graphics: () => readGraphics(),
  where: () => (sim.world.kind === 'dungeon' ? `${sim.world.siteName || 'a dungeon'} floor ${sim.state.depth + 1}` : sim.world.name || sim.world.kind) });
const graphics = { frameTest: () => frameTest.run(), read: readGraphics, status: () => (world3d ? world3d.world?.stats ?? null : null), set: async (/** @type {any} */ patch) => {
  const next = writeGraphics(patch);
  if (patch.dof && world3d) world3d.setDof(next.dof);
  if (patch.res && world3d) world3d.setRes(next.res);
  if (patch.quality && world3d) world3d.setQuality(next.quality);
  if (patch.bright && world3d) world3d.setBright(next.bright);
  if (patch.feel) renderer.setFeel(feelK(next.feel));
  if (patch.fps) fpsMeter.show(next.fps === 'on');
  if (patch.zoom) renderer.setZoom(next.zoom / 100);
  return next;
} };
// the Brightness tray (ui/brightness.js; the owner, 2026-11-04): from Graphics, over play; the part being set is held
let previewPart = /** @type {string|null} */ (null);
const brightness = createBrightness({ sim, graphics, onHold: (p) => { previewPart = p; } });
// the player's account (net/account.js): the local guest profile at the first launch, no network needed; online accounts
// once the site has an online.json (docs/online-setup.md), read in the background
let account = null; try { account = createAccount(); } catch (err) { console.warn('[account]', err); }
if (account && !PREVIEW) loadOnline().then((online) => { if (online) account.setOnline(online); });
const title = createTitle({ sim, slot: SLOT, audio, blackbox, setPaused: (on) => { paused = on; }, openSlots: () => slots.open(),
  openParty: () => partyScreen.open(), openCreate: () => cinema.intro(() => { paused = false; creation.open(); }),
  openChronicle: (mode) => { paused = true; cinema.intro(() => title.open(mode)); }, /* (the film holds the game; the menu it goes back to doesn't) */ onPlay: () => { cinema.stopMusic(); catchUp(); },
  onOpen: () => { townMenu.close(); gearSheet.close(); partyScreen.close(); worldMap.close(); if (brightness.isOpen) brightness.close(); },   // the menu comes up over a clear screen
  graphics, tune: () => brightness.open(), openSteps: () => firstSteps.open(true), openBowl: () => bowl.open(), openRaid: () => partyUp.open(),
  // the menu's Developer tools (sim/dev.js: commands that mark the slot a dev game): applied at once, a tick of the sim
  // (the game runs on under the menu in play), and the slot saved with them
  account,
  // (the owner, 2026-12-19: "How do i get to it, add it as a menu item") the Lampdream's preview land, a PROTOTYPE
  // (docs/dream-region-proposal.md): the menu's Developer opens it, this slot saved first; the preview starts fresh and
  // never saves, so the way back is this slot as it was
  // (round 5: "take your own company in") the slot's snapshot handed to the preview with it (DREAMER, this tab's alone): the
  // company goes in, and nothing done there is kept; the way back drops the copy and opens the slot as it was saved
  dream: { here: PREVIEW && REGION === 'dream', get company() { return PREVIEW ? !!dreamer : !!sim.state.created; },
    go: async () => {
      try { sessionStorage.removeItem(DREAMER); } catch { /* */ }
      if (!PREVIEW && sim.state.created) { await writeSlot(SLOT, sim).catch(() => {}); try { sessionStorage.setItem(DREAMER, JSON.stringify({ slot: SLOT, data: sim.snapshot() })); } catch { /* too big or blocked: a fresh hero */ } }
      location.href = `${location.pathname}?scene=overland&region=dream&notitle`;
    },
    back: () => { try { sessionStorage.removeItem(DREAMER); } catch { /* */ } location.href = `${location.pathname}?slot=${dreamer ? dreamer.slot : SLOT}`; } },
  // (the owner, 2026-12-20: "I want to access this via the dev menu") the ARPG motion prototype (docs/arpg-motion-proposal.md),
  // kept on this device (render3d/settings.js motion); it's read as the page loads, so a change saves the slot and reloads,
  // the URL's own ?motion= dropped so the setting holds
  // (byLook: the AAA look's `life` is built over it, so it's on whatever is stored: its row says so, and stores nothing)
  motion: { on: motionArpg(), byLook: lookPart('life') && !new URLSearchParams(location.search).get('motion'), set: async (/** @type {boolean} */ on) => {
    if (!PREVIEW && sim.state.created) await writeSlot(SLOT, sim).catch(() => {});
    writeGraphics({ motion: on ? 'arpg' : 'classic' });
    const q = new URLSearchParams(location.search);
    if (!q.has('motion')) { location.reload(); return; }
    q.delete('motion'); location.replace(`${location.pathname}${q.size ? `?${q}` : ''}`);
  } },
  // (a PROTOTYPE beside it) the sim's Action-RPG rules (sim/arpg.js), kept on this device as the motion is: read as the page
  // loads and handed to the sim as a command, so a change saves the slot and reloads, the URL's own ?rules= dropped
  rules: { on: rulesArpg(), set: async (/** @type {boolean} */ on) => {
    if (!PREVIEW && sim.state.created) await writeSlot(SLOT, sim).catch(() => {});
    writeGraphics({ rules: on ? 'arpg' : 'classic' });
    const q = new URLSearchParams(location.search);
    if (!q.has('rules')) { location.reload(); return; }
    q.delete('rules'); location.replace(`${location.pathname}${q.size ? `?${q}` : ''}`);
  } },
  // (a PROTOTYPE, the owner, 2026-12-24) the AAA look (docs/aaa-look-proposal.md), kept on this device as the motion is: its
  // materials and levels are built as the page loads, so a change saves the slot and reloads, the URL's own ?look= dropped
  look: { on: lookAaa(), set: async (/** @type {boolean} */ on) => {
    if (!PREVIEW && sim.state.created) await writeSlot(SLOT, sim).catch(() => {});
    writeGraphics({ look: on ? 'aaa' : 'classic' });
    const q = new URLSearchParams(location.search);
    if (!q.has('look')) { location.reload(); return; }
    q.delete('look'); location.replace(`${location.pathname}${q.size ? `?${q}` : ''}`);
  } },
  devApply: (cmds) => { for (const c of cmds) sim.commands.push(c); sim.tick(); if (!PREVIEW && sim.state.created) writeSlot(SLOT, sim).catch(() => {}); } });
if (BOOT) cinema.boot(renderer.ready, () => title.open('title'));
else document.getElementById('bootSplash')?.remove();
// offline progress (ui/away.js): a slot's game picks up the time since it was last saved, once play starts (the title
// can stand open as long as it likes: that isn't time away); and a tab that comes back after a minute or more
let awaySecs = saved && !PREVIEW ? Math.max(0, (Date.now() - (saved.savedAt || Date.now())) / 1000) : 0, hiddenAt = 0;
function catchUp(secs = awaySecs) { awaySecs = 0; if (secs >= AWAY_MIN && sim.state.created && !PREVIEW) away.run(secs); }
if (!BOOT) renderer.ready.then(() => catchUp());
if (DEV) globalThis.__ui = { title, brightness, creation, partyScreen, slots, cinema, dialogue, journal, worldMap, firstSteps, bowl, partyUp, ring, gearSheet, chatDock, townMenu, cityMenu, inspect };


// tap: a named person → talk; a service → its menu; an enemy → focus; anything else → walk there (and use a chest /
// shrine / stairs / growth when it's what you tapped)
input.onTap((sx, sy) => {
  if (STAGE) return;                                     // the Stage: nothing in the world to tap
  if (sim.world.city && sim.state.player.dest) sim.commands.push({ type: 'cancelWalk' });   // (Solmere: a tap on the world ends a walk to a door, whatever it lands on)
  const npc = renderer.npcAt(sx, sy);                    // a named person: walk over and talk (the sim checks reach)
  if (npc) { sim.commands.push({ type: 'talk', npc: npc.id }); return; }
  const door = renderer.doorAt(sx, sy);                  // a way somewhere's sign (the Mere Tower's punt): walk to it, as its compass row does
  if (door) {
    const row = door.site && sim.destinations().find((d) => d.id === 'site:' + door.site && !d.off);
    if (row) sim.commands.push({ type: 'goto', tx: row.tx, ty: row.ty, near: 0, label: row.label, site: row.site, journey: row.journey || null });
    else { const t = renderer.screenToTile(sx, sy, 1); sim.commands.push({ type: 'tap', tx: t.tx, ty: t.ty }); }
    return;
  }
  if (sim.world.city) {                                  // (Solmere) another hero: their sheet (C5)
    const who = renderer.standinAt(sx, sy);
    if (who) { inspect.open(who.id); return; }
  }
  if (sim.world.city) {                                  // (Solmere) a signpost: its boards, every place with its walk
    const t = renderer.screenToTile(sx, sy, 1), post = cityMenu.postAt(t.tx, t.ty);
    if (post) { cityMenu.openSignpost(post); return; }
    // a place's building that isn't a service (the Exchange, the quay, the Muster Yard's posts, the Archive, the coach
    // stand, the held ones): its sheet at its door, or the walk there that opens it (as its signpost row does; C5)
    const pl = renderer.placeAt(sx, sy), P = pl ? placeById(pl) : null;
    if (P) { if (nearDoor(P, sim.state.player)) sim.commands.push({ type: 'visit', place: pl }); else { const w = visitWalk(pl); if (w) sim.commands.push(w); } return; }
  }
  const sv = renderer.serviceAt(sx, sy);                 // a service building: its menu once you're in the square (in Solmere: at its door, or walked there),
  if (sv && townMenu.inSquare()) { townMenu.open(sv); return; }
  if (sv) { const h = sim.world.hub; sim.commands.push({ type: 'tap', tx: Math.floor(h.x), ty: Math.floor(h.y) }); return; }   // else walk to the square
  const foe = renderer.enemyAt(sx, sy);                  // tap an enemy: the party focuses it
  if (foe) { sim.commands.push({ type: 'focus', id: foe.id }); return; }
  const pr = renderer.propAt(sx, sy);                    // a chest / shrine / stairs, anywhere on it: walk over and use it
  if (pr) { sim.commands.push({ type: 'tap', tx: pr.tx, ty: pr.ty }); return; }
  const { tx, ty } = renderer.screenToTile(sx, sy, 1);
  sim.commands.push({ type: 'tap', tx, ty });
});

// ---- loop ----
let last = performance.now();
let acc = 0;
const MAX_FRAME = 0.25;           // clamp after tab-away
let TOD = DEV ? params.get('tod') : null;              // ?dev&tod=dawn|day|dusk|night|0..1: hold the light (look-dev; the sim's clock runs on)
if (DEV && params.get('weather')) holdWeather(params.get('weather'));   // ?dev&weather=rain|fog|snow|wind|clear[:0..1]|sunny|partly: hold the weather (and the HUD's icon) (render/weatherfx.js)
// dev slow motion (?dev&slow=8, or globalThis.__slow at runtime): the sim and the render
// clock run 8× slower — for inspecting animation and weapon effects frame by frame
if (DEV) globalThis.__slow = Math.max(1, +(new URLSearchParams(location.search).get('slow') || 1));
let vnow = performance.now(), slowed = false;
// hit-stop (the feel pass, docs/combat-fx.md): a heavy blow, a crit, a boss's blow or a fall holds the world for a few
// frames (renderer.js takeHitStop: its ms by the blow, × the menu's Hit feel). The game's clock stops (the sim's ticks and
// every animation wait; the slow motion's virtual clock), so nothing in the sim changes, only when it happens. holdTo:
// the real ms it holds until; a stop within STOP_GAP ms of the last one is let go, so a melee never stutters
let holdFrom = 0, holdTo = 0;
const STOP_GAP = 250;

function frame(now) {
  // the next frame first: an error while drawing (a renderer bug) must not stop the loop — it
  // did once, and a missing class in a lookup froze the whole game at the first fight
  if (!MANUAL) requestAnimationFrame(frame);
  fpsMeter.frame(now);
  if (world3d && world3d.state.failed && !worldFail.shown) worldFail.show(world3d.state.failed);   // (a level Luminati couldn't build)
  if (away.running) { last = now; return; }   // the time away is being played through (ui/away.js): no ticks, no drawing
  // FAST: a bout in the Bowl at 2× or 4× (ui/bowl.js speed): the ticks and the render's clock run that much faster
  const SLOW = DEV ? Math.max(1, globalThis.__slow || 1) : 1, FAST = bowl.speed, real = now;
  let dt = ((now - last) / 1000 / SLOW) * FAST;
  const held = (Math.max(0, Math.min(real, holdTo) - Math.max(last, holdFrom)) / 1000 / SLOW) * FAST;   // (the part of this frame the world held)
  last = now;
  dt = Math.max(0, dt - held);
  if (SLOW !== 1 || FAST !== 1 || slowed || held) { vnow += Math.min(dt, MAX_FRAME * FAST) * 1000; now = vnow; slowed = true; } else vnow = now;
  if (dt > MAX_FRAME * FAST) dt = MAX_FRAME * FAST;
  acc += dt;

  while (acc >= TICK_DT) {
    if (paused || renderer.transiting) { acc -= TICK_DT; continue; }   // (a scene change baking: hold still, or a stick still held could walk you back out)
    const v = STAGE ? null : input.vec();
    if (v) {                                   // screen drag → iso world direction
      const w = screenDirToWorld(v.x, v.y);
      const len = Math.hypot(w.x, w.y) || 1;
      const mag = Math.min(1, Math.hypot(v.x, v.y));
      sim.commands.push({ type: 'move', x: (w.x / len) * mag, y: (w.y / len) * mag });
    }
    sim.tick();
    acc -= TICK_DT;
  }
  { const h = renderer.takeHitStop(); if (h > 0 && real > holdTo + STOP_GAP) { holdFrom = real; holdTo = real + h * SLOW; if (DEV) { const H = (globalThis.__holds ||= { n: 0, ms: 0 }); H.n++; H.ms += h; } } }   // (dev: counted, for checks)

  renderer.holdSky(title.isOpen ? 'dusk' : STAGE ? TOD || 'dusk' : previewPart || TOD);   // the title is always at dusk; the Brightness tray holds its part; play follows the clock
  if (!cinema.playing) renderer.render(acc / TICK_DT, now, real);   // the intro covers the world: don't draw it underneath
}
// dev manual clock (?dev&manual): the page stops driving frames itself; a capture script calls
// globalThis.__frame(ms) at exact intervals, so motion traces don't depend on the machine's speed
const MANUAL = DEV && location.search.includes('manual');
if (MANUAL) { let mt = performance.now(); last = mt; globalThis.__frame = (ms = 1000 / 60) => { mt += ms; frame(mt); }; }
else requestAnimationFrame(frame);
// dev: hold another hour without a reload (tools/capture/rig.mjs: every hour of a scene from one page). (Kept clear of the
// if/else above: put between them it took the else, and with ?dev and no manual clock the game loop never started.)
if (DEV) globalThis.__tod = (/** @type {string|null} */ v) => { TOD = v ?? null; };

// pause the clock when backgrounded (offline math covers gaps later)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { hiddenAt = Date.now(); return; }
  last = performance.now();
  if (hiddenAt && !paused && !away.running) catchUp((Date.now() - hiddenAt) / 1000);
  hiddenAt = 0;
});
