// @ts-check
// arpg.js — the Action-RPG rules (a PROTOTYPE, docs/arpg-motion-proposal.md §3.1, §3.7, §7 phases 3 and 4): the sim's
// half of the owner's "more like an AAA action rpg" (2026-12-19), steer-only as decided ("Steer only still no tappable
// skills"). Off by default: state.arpg, set by the 'arpg' command (core.js), which the page sends as it loads from the
// device's setting (the menu's Developer → Prototypes → Action-RPG rules, render3d/settings.js rulesArpg). Saved (v62)
// and in every replay's log, so a session with it on replays as it was played. With it off nothing here is read: the
// smoke replay's hash is what it was.
//
// What it changes (battle.js applies each rule; this module is the numbers and the pure geometry):
//   steering   · a stick push away from the hero's swing cuts its wind-up: the blow doesn't land, ARPG.cutCd of its
//                cooldown is left (the rest refunded) and a strike's MP comes back ('combat' { t: 'cut' }, the hero's cutN)
//              · the stick held toward the swing's target plants the hero until the blow lands (core.js integrate:
//                battle.planted), so a push into a foe is a blow, not a walk through it
//              · steered into reach of a foe ahead (within ARPG.aheadDot of the stick), a melee hero swings as he
//                arrives, without waiting for the stick to be let go
//              · the autobattle takes the hero back ARPG.handBack s after the stick is let go (AUTO_DELAY's 0.5 off)
//   the pack   · attack tokens: at most ARPG.tokens melee foes swing at one member at once; a token is held from the
//                swing to ARPG.tokenHold s after its blow; the rest wait at their stations
//              · flanking: a foe that has waited ARPG.flankAfter s takes a station beside or behind its target
//              · a ranged band: archers and casters step back from a member inside ARPG.bandIn for ARPG.hop s after
//                each shot, still shooting when their shot is ready, and sidestep a fellow shooter's lane
//              · a shared alert: a spawn point's band (or a stand's wave) stands calm at its posts until one of it
//                sees the company (ARPG.sight), is struck or ARPG.calmMax s pass; then its whole pack wakes, each
//                with an aggro beat ('combat' { t: 'alert' }). A room's wave rises already come for you, as before
//              · staggers: a member's heavy blow or crit holds a foe's feet and its next action ARPG.stagHeavy /
//                stagCrit s (an elite half; a foe above the striker less, ARPG.stagLv a level; never a boss), then not
//                again for ARPG.stagGap ('combat' { t: 'stagger' })
//              · the pressure: every foe but a boss strikes ARPG.foeAtk harder, a knob for the blows the tokens, the
//                beats and the staggers take away. Measured at 1 (as they were): over six seeds at every third level
//                from 1 to 36, the right party held as often, a room three up fell at the same time (194 s off, 196 on)
//                and a lone hero lasted as long; the rules put back what they take (the band's chase, a stagger less
//                above the striker's level), and ARPG=1 node smoke-test.mjs holds every line of the contract
// Pure data and helpers, nothing imported but detmath: no draws (nothing here takes a random number), no clock.

import { hypot } from './detmath.js';

export const ARPG = {
  // ── steering (phase 3)
  cutCd: 0.35,       // a cut swing leaves this share of the interval on the cooldown (a fresh swing waits it, not a whole one)
  cutDot: 0.5,       // the stick within 60° of the swing's target holds it (and plants the hero); further round cuts it
  cutReach: 0.75,    // …and a target this far past the hero's reach cuts it whichever way he goes
  aheadDot: 0.7071,  // a foe within 45° of the stick and in reach: the hero swings as he arrives (melee)
  handBack: 0.3,     // s after the stick is let go before the autobattle walks the hero again (AUTO_DELAY: 0.5)
  // ── the pack (phase 4)
  tokens: 2,         // melee foes swinging at one member at once
  tokenHold: 0.8,    // s a token is held after its blow lands
  flankAfter: 0.5,   // s waiting on a token before a foe goes round to the target's side or back
  flankW: 2.5,       // a station's extra cost in front of the target (its facing), for one that has waited
  bandIn: 3.5,       // tiles: a ranged foe steps back from a member nearer than this, between shots…
  hop: 0.6,          // …for at most this long after each shot
  laneR: 1.6,        // tiles: a fellow shooter this near sends a ranged foe a sidestep off its lane
  sight: 10,         // tiles: a calm foe sees a member this near
  calmMax: 1.0,      // s a band stands calm at most
  beat: 0.25,        // s of aggro beat: it turns to the company, feet planted, before it comes on
  stagHeavy: 0.35,   // s a member's heavy blow staggers a foe
  stagCrit: 0.25,    // s a crit does
  stagElite: 0.5,    // an elite's share of it
  stagGap: 2.0,      // s after a stagger before another
  stagLv: 0.3,       // a foe above the striker's level shrugs this share of it off a level (a tenth left at three up, none at four)
  foeAtk: 1.0,       // every foe but a boss strikes this much harder with the rules on (measured: none needed)
};   // (not frozen: tools/balance tunes it, as modes.js BOUT)

/** unit vector of (x, y), or null when it has no length @param {number} x @param {number} y @returns {[number, number] | null} */
export const unit = (x, y) => { const l = hypot(x, y); return l > 1e-6 ? [x / l, y / l] : null; };
/** cosine between (ax, ay) and (bx, by) (0 when either has no length) */
export const dotN = (ax, ay, bx, by) => { const a = unit(ax, ay), b = unit(bx, by); return a && b ? a[0] * b[0] + a[1] * b[1] : 0; };
/** does the stick (sx, sy) hold a swing at a target (dx, dy) away (true) or cut it (false)? @param {number} reachLeft
 *  how far the target stands past the swinger's reach (≤ 0: in reach) */
export const swingHeld = (sx, sy, dx, dy, reachLeft) => reachLeft <= ARPG.cutReach && dotN(sx, sy, dx, dy) >= ARPG.cutDot;
/** a station's extra cost to a flanker: up to flankW in front of the target (where it faces), nothing beside or behind
 *  @param {number} ux station direction from the target @param {number} uy @param {number} fx the target's facing @param {number} fy */
export const flankCost = (ux, uy, fx, fy) => Math.max(0, dotN(ux, uy, fx, fy)) * ARPG.flankW;
/** the stagger a member's blow puts on a foe (s): 0 for a boss, a dread or a blow that isn't heavy or a crit; less on a
 *  foe above the striker's level (ARPG.stagLv a level: a tenth left at three up, none at four)
 *  @param {{ boss?: any, dread?: any, elite?: boolean, lvl?: number }} foe @param {boolean} heavy @param {boolean} crit @param {number} [lvl] the striker's level */
export const staggerOf = (foe, heavy, crit, lvl = 0) => {
  if (foe.boss || foe.dread || !(heavy || crit)) return 0;
  const up = Math.max(0, (foe.lvl || 0) - (lvl || foe.lvl || 0)), k = Math.max(0, 1 - ARPG.stagLv * up);
  return (heavy ? ARPG.stagHeavy : ARPG.stagCrit) * (foe.elite ? ARPG.stagElite : 1) * k;
};
