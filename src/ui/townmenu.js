// townmenu.js — the town square as a home screen. The square is laid out the same in every
// town (outdoor.js). Once the hero is near it (world.hub), a bar of the five services slides
// up — Shop, Smith, Tavern, Inn, Temple — and tapping one (or its building) opens that
// service's menu as a bottom sheet. Away from the square the services aren't reachable. The actions are the GDD's
// (emberfall-gdd.md §10); the live ones today: the tavern's quest board (the Lantern Guild's
// jobs, sim/board.js) and hiring board, the temple (raise the slain, respec) and the inn (rest,
// the party and bench). The rest are placeholders until
// each system lands. DOM only; reads sim state and sends commands, never writes state.
// In Solmere (v1.175, docs/solmere-plan.md §4, step C3) the services are spread through the city's quarters and a service's
// business is taken only at its door (sim/city.js atService). There the bar is up everywhere inside the walls; a button for
// a service you're at opens it at once, and one you're not at walks you to its door (the compass's own goto, `then: visit`:
// the button lit, the walk chip saying where and how long) and opens it when the sim says `visited`. A tap on the world or
// the stick ends the walk. A service's sheet goes when you walk away from its door. Every other town is as it was.

const SERVICES = {
  shop: {
    label: 'Shop', blurb: 'Plain arms and armour at your level, new each dawn, a fair price for what you carry, and a Homeward Scroll always on the shelf.',
    actions: [['Buy', 'plain arms and armour for your company, new each dawn'], ['Sell', 'gold for what you carry · buy back what you sold']],
    icon: '<path d="M4 9h16l-1 11H5zM8 9V7a4 4 0 0 1 8 0v2"/>',
  },
  smith: {
    label: 'Smith', blurb: 'The forge: upgrade your gear, reforge its traits, and salvage what you can’t use.',
    actions: [['Upgrade', '+1 to +9 · gold, cinders and a piece of gear'], ['Reforge', 'reroll one trait on a Fine or better piece'], ['Salvage', 'turn gear you won’t use into cinders']],
    icon: '<path d="M3 9h11l3-3h4v3l-3 2v2H9l-2 3H5l1-3H3z"/>',
  },
  tavern: {
    label: 'Tavern', blurb: 'The Lantern Guild’s quest board, sellswords for hire, and rumours over a pint.',
    actions: [['Quest board', 'the Lantern Guild’s mini-quests for this region'], ['Hire companions', 'two party slots · today’s sellswords'], ['The Guild’s coach', 'to a town you’ve walked to · 10 gold a day of road'], ['Rumours', 'hooks, lore and where the dead are stirring']],
    icon: '<path d="M5 6h10v12a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2zM15 9h2a2 2 0 0 1 0 6h-2M6 3c1 1 2 1 3 0 1 1 2 1 3 0 1 1 2 1 3 0v3H6z"/>',
  },
  inn: {
    label: 'Inn', blurb: 'Rest, lodge the companions you’re not taking, and send parties out while you’re away.',
    actions: [['Rest', 'restore HP and MP · lifts Weakened'], ['Party & bench', 'your three hero slots and the companions who wait here'], ['Expeditions', 'send a benched companion on the road: XP, gold, maybe a find']],
    icon: '<path d="M3 18V7M3 13h18v5M21 18v-3M6 13v-2a2 2 0 0 1 2-2h3v4M12 9h6a3 3 0 0 1 3 3v1"/>',
  },
  temple: {
    label: 'Temple', blurb: 'Raise the slain, set a body and mind back to how they began, take a blessing before the road, and read the Chronicle of the Fall.',
    actions: [['Raise the slain', 'companions who were slain, back on their feet'], ['Respec', 'unlearn your attribute points and spend them again'], ['Change a look', `a new face and build for anyone in your company · ${RESTYLE_COST} gold`], ['Blessings', 'a boon for your next expedition'], ['The Chronicle', 'lore fragments you’ve found, by region']],
    icon: '<path d="M12 3c2 3 5 5 5 9a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 1-8z"/>',
  },
};
const ORDER = ['shop', 'smith', 'tavern', 'inn', 'temple'];
import { CLASSES, statsFor, MAX_COMPANIONS, hireLevel } from '../sim/party.js';
import { BENCH_MAX, FREE_RES_LEVEL } from '../sim/heroes.js';
import { pointsSpent } from '../sim/attributes.js';
import { esc } from './actorart.js';
import { firstOpen } from './firststeps.js';
import { MAX_JOBS } from '../sim/board.js';
import { QS } from '../sim/quests.js';
import { boardWords, boardReady, SKULLS } from './boardwords.js';
import { feeOf, wageOf, hired, PERKS } from '../sim/companions.js';
import { rankMark, perkLines, loyaltyWord, wageLine, perkWord, rankLine, wordsReady, SW_CSS } from './sellswords.js';
import { BASES, SLOT_LABEL, STAT_LABEL, UP_MAX, itemStats, classesOf, itemTitle } from '../sim/items.js';
import { upgradeCost, reforgeCost, salvageOf, sellPrice, buyPrice, SHOPKEEP, SALVAGE_GOLD, upgradeOdds, canOffer } from '../sim/smith.js';
import { createForgeFx } from './forgefx.js';
import { townOf } from '../sim/coach.js';
import { isUsable, SCROLL_PRICE } from '../sim/items.js';
import { EXPEDITIONS, expeditionPay } from '../sim/expeditions.js';
import { html, render } from 'htm/preact';
import { useState } from 'preact/hooks';
import { RESTYLE_COST, sameAppearance } from '../sim/appearance.js';
import { LookPicker, FigurePreview, LOOK_CSS, BODY_PARTS, anyLook } from './lookpicker.js';
import { atService, placeFor, placeById, nearDoor } from '../sim/city.js';
import { LANDS, landId } from '../sim/regions.js';
import { visitWalk } from './citymenu.js';
import { clearOf, UNDER } from './stack.js';

const CSS = SW_CSS + LOOK_CSS + `
/* (the owner, 2026-12-06: the figure in view while the rows are changed) the look sheet as a column: its head and the
   figure stand still, only the rows scroll under them (a sticky stage first, which Safari on the phone didn't hold) */
#hubSheet.looking { display: flex; flex-direction: column; overflow: hidden; height: 82vh; height: 82dvh; }
#hubSheet.looking > * { flex: none; }
#hubSheet.looking > .back { align-self: flex-start; }
#hubSheet.looking > .lookmount { flex: 1; min-height: 0; display: flex; flex-direction: column; }
#hubSheet.looking p { margin-bottom: 6px; }
#hubSheet .lookrows { flex: 1; min-height: 0; overflow-y: auto; overscroll-behavior: contain; -webkit-overflow-scrolling: touch; padding-bottom: 4px; }
#hubSheet .lookrows > .row { margin-top: 8px; }
#hubSheet .lookstage { position: relative; flex: none; height: min(210px, 28vh); margin: 4px 0 8px; box-shadow: 0 10px 14px -6px rgba(0,0,0,.75); border-radius: 12px; background: radial-gradient(ellipse at 50% 88%, rgba(216,160,64,.22), rgba(0,0,0,0) 55%), radial-gradient(ellipse at 50% 40%, #1d1726, #0b0910 72%); overflow: hidden; }
#hubSheet .lookstage canvas { position: absolute; left: 50%; bottom: 4px; height: 92%; aspect-ratio: 88 / 102; transform: translateX(-50%); image-rendering: pixelated; }
#hubSheet .lookstage canvas.gl { bottom: 0; height: 100%; width: 100%; aspect-ratio: auto; image-rendering: auto; touch-action: none; }

#hubBar { position: fixed; left: var(--party-side, 0px); right: var(--safe-r, 0px); bottom: calc(env(safe-area-inset-bottom, 0px) + 10px);
  display: flex; justify-content: center; gap: 8px; padding: 0 10px; transform: translateY(24px); opacity: 0; visibility: hidden; pointer-events: none;
  transition: transform .28s ease, opacity .2s ease, visibility 0s linear .28s; z-index: 5; }
#hubBar.on { transform: none; opacity: 1; visibility: visible; pointer-events: auto; transition: transform .28s ease, opacity .2s ease; }
#hubBar button { flex: 1; min-width: 0; max-width: 76px; background: rgba(16,12,22,0.86); border: 1px solid rgba(214,170,98,0.45); border-radius: 10px;
  color: #eadcc0; font: 600 11px Georgia, 'Times New Roman', serif; letter-spacing: .5px; padding: 8px 4px 7px; display: flex; flex-direction: column; align-items: center; gap: 4px; }
#hubBar button svg { width: 22px; height: 22px; fill: none; stroke: #e0a85a; stroke-width: 1.6; stroke-linejoin: round; stroke-linecap: round; }
#hubBar button:active { background: rgba(60,40,30,0.9); }
/* (Solmere) the service you're walking to: lit till you're at its door */
#hubBar button.walking { border-color: #f0c880; background: rgba(70,48,24,0.95); box-shadow: 0 0 0 2px rgba(216,160,64,.35); color: #ffe2a8; }
#hubSheet { position: fixed; left: 0; right: 0; bottom: 0; z-index: 6; max-height: 82vh; overflow-y: auto; transform: translateY(105%); transition: transform .3s ease;
  background: linear-gradient(#1a1422, #120e18); border-top: 1px solid rgba(214,170,98,0.5); border-radius: 16px 16px 0 0;
  padding: 16px 18px calc(env(safe-area-inset-bottom, 0px) + 18px); color: #e8e0d0; font-family: Georgia, 'Times New Roman', serif; box-shadow: 0 -10px 30px rgba(0,0,0,.5); }
#hubSheet.on { transform: none; }
#hubSheet .kind { font: 11px ui-monospace, Menlo, monospace; letter-spacing: 2px; color: #a08a6a; text-transform: uppercase; }
#hubSheet h2 { font-size: 21px; color: #f0c880; margin: 2px 0 6px; font-weight: 600; }
#hubSheet p { font-size: 13px; color: #b8aca0; line-height: 1.35; margin-bottom: 12px; }
#hubSheet .row { display: flex; align-items: center; justify-content: space-between; padding: 11px 12px; margin-bottom: 7px;
  background: rgba(255,255,255,0.035); border: 1px solid rgba(214,170,98,0.18); border-radius: 9px; }
#hubSheet .row b { font-size: 15px; color: #efe4cf; font-weight: 600; display: block; }
#hubSheet .row span { font-size: 11.5px; color: #978c80; }
#hubSheet .soon { font: 10px ui-monospace, Menlo, monospace; color: #7c6e88; border: 1px solid #4a3f58; border-radius: 6px; padding: 2px 6px; flex: none; margin-left: 10px; }
#hubSheet .row.go { cursor: pointer; border-color: rgba(214,170,98,0.45); }
#hubSheet .go-arrow { color: #e0a85a; font-size: 18px; margin-left: 10px; }
#hubSheet h3 { font: 11px ui-monospace, Menlo, monospace; letter-spacing: 2px; color: #a08a6a; text-transform: uppercase; margin: 14px 0 7px; }
#hubSheet .merc { display: flex; align-items: center; gap: 10px; padding: 10px 12px; margin-bottom: 7px; background: rgba(255,255,255,0.035); border: 1px solid rgba(214,170,98,0.18); border-radius: 9px; }
#hubSheet .merc .who { flex: 1; min-width: 0; }
/* the piece itself in a shop row (the owner, 2026-11-12: "Add gear models to the shop for buy and sell.. same as used in
   inventory"): the inventory's tile (sheet.js .gslot), its icon in a frame by rarity, +N where the smith has upgraded it */
#hubSheet :is(.merc, .offer) .gtile { position: relative; flex: none; width: 52px; height: 52px; border-radius: 8px; background: radial-gradient(circle at 50% 40%, #221c2c, #120e18); border: 1.5px solid #5a5448; display: grid; place-items: center; }
#hubSheet :is(.merc, .offer) .gtile img { width: 44px; height: 44px; pointer-events: none; }
#hubSheet :is(.merc, .offer) .gtile.fine { border-color: #72d06c; box-shadow: 0 0 4px rgba(114,208,108,.28), inset 0 0 8px rgba(114,208,108,.14); }
#hubSheet :is(.merc, .offer) .gtile.rare { border-color: #5aa8ff; box-shadow: 0 0 7px 1px rgba(90,168,255,.38), inset 0 0 11px rgba(90,168,255,.22); }
#hubSheet :is(.merc, .offer) .gtile.heirloom { border-color: #f2a33c; box-shadow: 0 0 10px 2px rgba(242,163,60,.48), inset 0 0 14px rgba(242,163,60,.3); }
#hubSheet :is(.merc, .offer) .gtile .up { position: absolute; bottom: 1px; right: 3px; color: #8fe07a; font: 700 11px ui-monospace, Menlo, monospace; text-shadow: 0 1px 0 #000; }
#hubSheet .merc .who b { font-size: 15px; color: #efe4cf; font-weight: 600; }
#hubSheet .merc .who em { font-style: normal; font: 10.5px ui-monospace, Menlo, monospace; color: #c09a50; margin-left: 6px; }
#hubSheet .merc .who span { display: block; font: 10.5px ui-monospace, Menlo, monospace; color: #978c80; margin-top: 3px; }
/* the Upgrade window (v1.115, upgradeWindow): the anvil at the top, held there while the list scrolls under it */
#hubSheet .anvil { position: sticky; top: -1px; z-index: 2; margin: 10px 0 12px; padding: 12px; border-radius: 14px; border: 1px solid #4a3f50; background: linear-gradient(#251f2a, #1d1822); box-shadow: 0 12px 24px -16px rgba(0,0,0,.9); display: grid; gap: 10px; }
#hubSheet .anvil .pair { display: grid; grid-template-columns: auto 18px auto minmax(0, 1fr); align-items: center; gap: 8px; }
#hubSheet .aslot { position: relative; width: 72px; height: 72px; padding: 0; border-radius: 12px; display: grid; place-items: center; background: radial-gradient(circle at 50% 40%, #2d2530, #15111a); border: 2px solid var(--rc, #4a3f50); box-shadow: 0 0 12px -4px var(--rc, transparent); }
#hubSheet .aslot img { width: 56px; height: 56px; pointer-events: none; }
#hubSheet .aslot .up { position: absolute; right: -8px; top: -8px; padding: 1px 6px; border-radius: 999px; background: #d8a040; color: #1a120c; font: 700 12px/1.5 system-ui, sans-serif; }
#hubSheet .aslot.empty { border-style: dashed; border-color: #d8a040; box-shadow: none; color: #d8a040; font: 600 11px/1.25 system-ui, sans-serif; text-align: center; padding: 6px; animation: aslotBeckon 1.8s ease-in-out infinite; }
#hubSheet .aslot.ghost { border-style: dashed; opacity: .35; }
@keyframes aslotBeckon { 50% { box-shadow: 0 0 0 4px rgba(216,160,64,.18); } }
@media (prefers-reduced-motion: reduce) { #hubSheet .aslot.empty { animation: none; } }
#hubSheet .aslot.focus { outline: 2px solid #f2c46a; outline-offset: 3px; }
#hubSheet .anvil .plus { color: #8b7f72; font: 20px Georgia, serif; text-align: center; }
#hubSheet .anvil .what { min-width: 0; display: grid; gap: 2px; font: 12px/1.35 ui-monospace, Menlo, monospace; }
#hubSheet .anvil .what b { font: 700 14px/1.2 Georgia, serif; overflow-wrap: anywhere; }
#hubSheet .anvil .nx { color: #8fe07a; } #hubSheet .anvil .sub { color: #8b7f72; }
#hubSheet .anvil .cost { font: 12px ui-monospace, Menlo, monospace; color: #8b7f72; }
#hubSheet .anvil .go { min-height: 48px; border: 0; border-radius: 12px; background: linear-gradient(#f2c46a, #d8a040); color: #1a120c; font: 700 17px Georgia, serif; }
#hubSheet .anvil .go.ask { background: linear-gradient(#f08a5c, #d8603a); }
#hubSheet .anvil .go:disabled { background: #3a3140; color: #8b7f72; }
#hubSheet .anvil .go small { display: block; font: 11px ui-monospace, Menlo, monospace; font-weight: 400; }
#hubSheet .oleg.dim { color: #8b7f72; }
#hubSheet .pickh { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; } #hubSheet .pickh h3 { margin: 4px 0; } #hubSheet .pickh small { color: #8b7f72; font: 12px Georgia, serif; }
#hubSheet .ugroup { font: 12px Georgia, serif; color: #b9ab98; margin: 10px 0 6px; } #hubSheet .ugroup.warn { color: #e8a060; }
#hubSheet .ugrid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
#hubSheet .utile { display: grid; justify-items: center; gap: 3px; padding: 8px 4px; min-height: 44px; border-radius: 12px; border: 1px solid #3a3140; background: #231e28; color: #b9ab98; font: 11px/1.25 Georgia, serif; text-align: center; }
#hubSheet .utile:disabled { opacity: .5; }
#hubSheet .utile .ic { position: relative; width: 50px; height: 50px; border-radius: 9px; display: grid; place-items: center; border: 1.5px solid var(--rc); background: radial-gradient(circle at 50% 40%, #2d2530, #15111a); }
#hubSheet .utile .ic img { width: 40px; height: 40px; pointer-events: none; }
#hubSheet .utile .ic .up { position: absolute; right: 2px; bottom: 0; font: 700 10px ui-monospace, Menlo, monospace; color: #8fe07a; text-shadow: 0 1px 0 #000; }
#hubSheet .utile .n1 { color: var(--rc); font-weight: 700; font-size: 12px; overflow-wrap: anywhere; } #hubSheet .utile .n2 { color: #8b7f72; }
#hubSheet .utile .chip { font: 600 11px ui-monospace, Menlo, monospace; color: #e8c27a; } #hubSheet .utile .chip.lo { color: #8b7f72; font-weight: 400; }
#hubSheet .utile[aria-pressed="true"] { border-color: #d8a040; box-shadow: 0 0 0 2px #d8a040; background: #2e2618; }
/* the upgrade set up (v1.114): the bag's pieces it could take, each a tile with its odds; the chosen one's bar */
#hubSheet .offers { display: grid; grid-template-columns: repeat(auto-fill, minmax(104px, 1fr)); gap: 8px; }
#hubSheet .offer { display: grid; justify-items: center; gap: 3px; padding: 8px 6px; min-height: 44px; border-radius: 10px; border: 1px solid #3a3226; background: rgba(255,255,255,.03); color: #c9bba4; font: 11px/1.25 Georgia, serif; text-align: center; }
#hubSheet .offer.on { border-color: #d8a040; box-shadow: 0 0 0 2px #d8a040; background: rgba(216,160,64,.08); }
#hubSheet .offer .on1 { font-weight: 600; font-size: 12px; } #hubSheet .offer .on2 { color: #9a8d78; } #hubSheet .offer .on3 { font: 11px ui-monospace, Menlo, monospace; color: #e8c27a; }
#hubSheet .odds { margin: 12px 0 4px; display: grid; gap: 6px; }
#hubSheet .obar { display: flex; height: 14px; border-radius: 999px; overflow: hidden; background: #0f0b09; border: 1px solid #3a2e27; }
#hubSheet .obar span { display: block; height: 100%; } #hubSheet .obar .s, #hubSheet .oleg i.s { background: #e0a840; } #hubSheet .obar .f, #hubSheet .oleg i.f { background: #6a6e75; } #hubSheet .obar .d, #hubSheet .oleg i.d { background: #e0574a; }
#hubSheet .oleg { display: flex; flex-wrap: wrap; gap: 4px 14px; font: 12px ui-monospace, Menlo, monospace; color: #c9bba4; }
#hubSheet .oleg i { display: inline-block; width: 9px; height: 9px; border-radius: 2px; margin-right: 5px; }
#hubSheet .row2 { display: flex; gap: 8px; justify-content: flex-end; margin-top: 10px; } #hubSheet .row2 .btn { min-height: 44px; padding: 10px 16px; }
#hubSheet .btn { flex: none; font: 600 12px Georgia, serif; color: #1a1208; background: #d8a040; border: 0; border-radius: 7px; padding: 8px 12px; }
#hubSheet .btn.ghost { background: transparent; color: #d8a040; border: 1px solid rgba(214,170,98,0.5); }
#hubSheet .btn:disabled { background: #3a3444; color: #7a7088; }
#hubSheet .back { font: 12px Georgia, serif; color: #d8a040; background: none; border: 0; padding: 0; margin-bottom: 6px; }
#hubSheet .note { font-size: 12px; color: #ff8a7a; margin: -4px 0 10px; min-height: 0; }
/* the Lantern Guild's board: one card per job, pinned paper on the tavern wall */
#hubSheet .jobs-top { font: 11px ui-monospace, Menlo, monospace; color: #b8aca0; letter-spacing: .5px; margin: -4px 0 8px; }
#hubSheet .job { padding: 11px 12px 12px; margin-bottom: 9px; border-radius: 10px; background: rgba(240,224,190,0.05); border: 1px solid rgba(214,170,98,0.28); }
#hubSheet .job.ready { border-color: #8fe07a; background: rgba(143,224,122,.07); }
#hubSheet .job.taken { opacity: .72; }
#hubSheet .job .jt { display: flex; align-items: baseline; gap: 8px; }
#hubSheet .job .jt b { flex: 1; min-width: 0; font-size: 16px; color: #f0c880; font-weight: 600; }
#hubSheet .job .sk { flex: none; font: 700 10.5px ui-monospace, Menlo, monospace; font-style: normal; letter-spacing: .5px; padding: 2px 6px; border-radius: 4px; }
#hubSheet .job .sk.s1 { background: #26351f; color: #b8e0a0; } #hubSheet .job .sk.s2 { background: #3f2a10; color: #ffc060; } #hubSheet .job .sk.s3 { background: #481512; color: #ff8a7a; }
#hubSheet .job .co { font: 700 10.5px ui-monospace, Menlo, monospace; color: #ffc060; margin-top: 3px; }
#hubSheet .job .by { font: 10.5px ui-monospace, Menlo, monospace; color: #978c80; margin: 2px 0 6px; }
#hubSheet .job .hook { font-size: 14px; line-height: 1.4; color: #d8ccb8; font-style: italic; }
#hubSheet .job .brief { font-size: 13.5px; color: #efe4cf; margin-top: 8px; }
#hubSheet .job .brief:before { content: '◆ '; color: #e0a84a; }
#hubSheet .job .rw { font: 11px ui-monospace, Menlo, monospace; color: #c09a50; margin-top: 4px; }
#hubSheet .job .btn { display: block; width: 100%; min-height: 44px; margin-top: 10px; font-size: 14px; }
/* expeditions (sim/expeditions.js): a bench member, then their three jobs, each a thumb's height */
#hubSheet .exp { display: block; }
#hubSheet .exp .trio { display: flex; gap: 6px; margin-top: 8px; }
#hubSheet .exp .trio .btn { flex: 1; min-height: 46px; padding: 6px 4px; line-height: 1.25; font-size: 12px; }
#hubSheet .exp .trio .btn small { display: block; font: 10.5px ui-monospace, Menlo, monospace; opacity: .85; }
#hubSheet .exp .road { font: 11.5px ui-monospace, Menlo, monospace; color: #cbbfae; margin-top: 6px; }
#hubSheet .job .btn.in { background: #8fe07a; }
#hubSheet .merc.fallen .who b { color: #b8c4d8; }
#hubSheet .merc .btn { min-height: 44px; }
#hubSheet .merc.sw { align-items: flex-start; }
#hubSheet .merc .btns { display: flex; flex-direction: column; gap: 6px; flex: none; }
#hubSheet .merc .who b .n { font: 600 12px ui-monospace, Menlo, monospace; color: #e8c37a; margin-left: 6px; }
#hubSheet .merc .who .sub { display: block; font: 10.5px ui-monospace, Menlo, monospace; color: #c0b090; margin-top: 6px; }
#hubSheet .merc .who .owed { display: block; font: 700 11px ui-monospace, Menlo, monospace; color: #ff9a8a; margin-top: 5px; }
#hubSheet .merc .who .rl { display: block; font: italic 11.5px Georgia, serif; color: #a8a090; margin-top: 3px; }
#hubSheet .purse { font: 11.5px ui-monospace, Menlo, monospace; color: #c8bca8; margin: -4px 0 10px; line-height: 1.5; }
#hubSheet .purse b { color: #ffd890; }
#hubSheet .row.warn { border-color: rgba(255,138,122,.6); background: rgba(255,120,100,.07); }
#hubSheet .row.warn b { color: #ffb0a0; }
#hubSheet .subtabs { display: flex; gap: 6px; margin: 2px 0 10px; }
#hubSheet .subtabs button { flex: 1; min-height: 46px; border-radius: 10px; border: 1px solid rgba(214,170,98,.4); background: rgba(255,255,255,.03); color: #c8b896; font: 600 13px Georgia, serif; padding: 4px 6px; }
#hubSheet .subtabs button.on { background: linear-gradient(#e0a84a, #b67c2a); color: #1a1208; border-color: #f0c880; }
#hubSheet .subtabs small { display: block; font: 10.5px ui-monospace, Menlo, monospace; font-weight: 400; opacity: .85; margin-top: 1px; }
#hubSheet .full { font: 11px ui-monospace, Menlo, monospace; color: #e0c080; background: rgba(216,160,64,.1); border: 1px solid rgba(216,160,64,.35); border-radius: 8px; padding: 7px 10px; margin: 0 0 9px; line-height: 1.45; }
#hubSheet .merc.bench { border-style: dashed; }
#hubSheet .btn small { display: block; font: 10px ui-monospace, Menlo, monospace; font-weight: 400; }
#hubSheet .btn.warnb { background: #c0584a; color: #fff; }
#hubSheet .hint2 { font-size: 12px; color: #a89c88; margin: -2px 0 10px; }
#hubSheet .merc .who .nx { display: block; font: 11px ui-monospace, Menlo, monospace; color: #8fb8e0; margin-top: 3px; }
#hubSheet .aff { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-top: 6px; font: 12px ui-monospace, Menlo, monospace; color: #d8ccb8; }
#hubSheet .aff .btn { min-height: 36px; }
#hubSheet .close { position: absolute; right: 12px; top: 10px; width: 34px; height: 34px; border-radius: 17px; border: 1px solid rgba(214,170,98,0.35);
  background: transparent; color: #e0c8a0; font-size: 18px; line-height: 30px; }
`;

export function createTownMenu(sim, partyPanel, { openParty = () => {}, openTerms = () => {}, openMap = () => {}, models = true, closeOthers = () => {} } = {}) {
  const lookModels = models;   // (the look's model in the temple: not with no world, or ?figures=sprites)
  const style = document.createElement('style'); style.textContent = CSS; document.head.appendChild(style);
  const bar = document.createElement('div'); bar.id = 'hubBar';
  const sheet = document.createElement('div'); sheet.id = 'hubSheet';
  document.body.append(bar, sheet);
  const hint = document.getElementById('hint');
  const svg = (p) => `<svg viewBox="0 0 24 24">${p}</svg>`;
  // the town's own services, in the bar's order (M8: a waystation such as Saltmere has only its tavern and temple)
  let barKinds = '';
  const paintBar = () => {
    const have = ORDER.filter((k) => (sim.world.services || []).some((v) => v.kind === k)), key = have.join();
    if (key === barKinds) return; barKinds = key;
    bar.innerHTML = have.map((k) => `<button data-k="${k}">${svg(SERVICES[k].icon)}${SERVICES[k].label}</button>`).join('');
  };
  paintBar(); sim.bus.on('levelChanged', paintBar);
  const block = (e) => e.stopPropagation();
  for (const el of [bar, sheet]) for (const ev of ['pointerdown', 'touchstart', 'mousedown']) el.addEventListener(ev, block);
  bar.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) open(b.dataset.k); });
  sheet.addEventListener('click', (e) => {
    if (e.target.closest('.close')) return close();
    if (e.target.closest('.back')) { note = ''; leaveLook(); return view === 'retrain' ? hire() : view === 'look' && lookFor ? (lookFor = null, VIEWS.look()) : open(current); }
    const go = e.target.closest('[data-go]');
    if (go) { const [v, t] = go.dataset.go.split(':'); note = ''; if (v === 'party') { close(); openParty(); return; } if (v === 'coach') { close(); if (sim.world.city && !nearDoor(placeById('coach_stand'), sim.state.player)) { walkTo('coach_stand'); return; } openMap(); firstOpen('coach'); return; } return VIEWS[v](t); }   // (Solmere: the coach stands by the Basin, walked to)
    const send = (cmd) => { note = ''; sim.commands.push(cmd); };
    const h = e.target.closest('[data-hire]'); if (h) return send({ type: 'hire', idx: +h.dataset.hire });
    if (e.target.closest('[data-ask]')) return send({ type: 'askAround' });
    if (e.target.closest('[data-terms]')) return openTerms();
    if (e.target.closest('[data-settle]')) return send({ type: 'payWages' });
    const rt = e.target.closest('[data-retrainview]'); if (rt) { note = ''; retrainId = rt.dataset.retrainview; return retrain(); }
    const rp = e.target.closest('[data-retrain]'); if (rp) return send({ type: 'retrain', id: retrainId, idx: +rp.dataset.retrain });
    const d = e.target.closest('[data-dismiss]'); if (d) return send({ type: 'dismiss', id: d.dataset.dismiss });
    const rl = e.target.closest('[data-release]'); if (rl) { if (armRel !== rl.dataset.release) { armRel = rl.dataset.release; return hire(); } armRel = null; return send({ type: 'release', id: rl.dataset.release }); }   // tap twice
    const sw = e.target.closest('[data-swap]'); if (sw) return send({ type: 'swap', slot: +sw.dataset.swap, id: sw.dataset.who });
    const ht = e.target.closest('[data-htab]'); if (ht) { note = ''; return hire(ht.dataset.htab); }
    const ft = e.target.closest('[data-ftab]'); if (ft) { note = ''; armUid = null; upPick = null; return smith(ft.dataset.ftab); }
    const pt = e.target.closest('[data-ptab]'); if (pt) { note = ''; return shop(pt.dataset.ptab); }
    // the Upgrade window (upgradeWindow): a piece to upgrade, then the piece it takes; the slots on the anvil; Upgrade
    const up = e.target.closest('[data-upgrade]'); if (up && upPick) { note = ''; Object.assign(upPick, { uid: up.dataset.upgrade, offer: null, list: 'offer', armed: null }); return smith(); }
    const of = e.target.closest('[data-offer]'); if (of && upPick) { note = ''; upPick.offer = upPick.offer === of.dataset.offer ? null : of.dataset.offer; upPick.armed = null; return smith(); }
    const so = e.target.closest('[data-slot]'); if (so && upPick) {
      if (so.dataset.slot === 'item') upPick.list = upPick.list === 'item' && upPick.uid ? 'offer' : 'item';
      else { upPick.offer = null; upPick.armed = null; upPick.list = 'offer'; }
      return smith();
    }
    const ug = e.target.closest('[data-upgo]'); if (ug && upPick && upPick.offer) {   // the attempt: what's on the anvil and what goes for it, for the animation once the smith has rolled
      const it = holdings().map(([q]) => q).find((q) => q.uid === upPick.uid), o = sim.state.bag.find((q) => q.uid === upPick.offer);
      if (o && careful(o) && upPick.armed !== o.uid) { upPick.armed = o.uid; return smith(); }   // (an heirloom or an upgraded piece: a second tap)
      if (it && o) forging = { item: { ...it }, offer: { ...o } };
      return send({ type: 'upgrade', uid: upPick.uid, offer: upPick.offer });
    }
    const rf = e.target.closest('[data-reforge]'); if (rf) return send({ type: 'reforge', uid: rf.dataset.reforge, aff: +rf.dataset.aff });
    const sv = e.target.closest('[data-salvage]'); if (sv) { const it = sim.state.bag.find((q) => q.uid === sv.dataset.salvage);   // a Fine or better: tap twice
      if (it && it.r !== 'common' && armUid !== it.uid) { armUid = it.uid; return smith(); } armUid = null; return send({ type: 'salvage', uid: sv.dataset.salvage }); }
    if (e.target.closest('[data-salvagecommons]')) return send({ type: 'salvageCommons' });
    if (e.target.closest('[data-buyscroll]')) return send({ type: 'buyScroll' });
    const by = e.target.closest('[data-buy]'); if (by) return send({ type: 'buy', idx: +by.dataset.buy });
    const sl = e.target.closest('[data-sell]'); if (sl) return send({ type: 'sell', uid: sl.dataset.sell });
    const sa = e.target.closest('[data-sellall]'); if (sa) { for (const uid of sa.dataset.sellall.split(',')) send({ type: 'sell', uid }); return; }   // (a stack: one sell command a piece, as one tap each would)
    const bb = e.target.closest('[data-buyback]'); if (bb) return send({ type: 'buyBack', uid: bb.dataset.buyback });
    const r = e.target.closest('[data-raise]'); if (r) return send({ type: 'resurrect', id: r.dataset.raise });
    const q = e.target.closest('[data-respec]'); if (q) return send({ type: 'respec', id: q.dataset.respec });
    const lf = e.target.closest('[data-lookfor]'); if (lf) { note = ''; return VIEWS.look(lf.dataset.lookfor); }
    const ex = e.target.closest('[data-exp]'); if (ex) return send({ type: 'expeditionSend', id: ex.dataset.who, kind: ex.dataset.exp });
    const tk = e.target.closest('[data-take]'); if (tk) return send({ type: 'boardAccept', id: tk.dataset.take });
    const hi = e.target.closest('[data-handin]'); if (hi) return send({ type: 'boardTurnIn', id: hi.dataset.handin });
    if (e.target.closest('[data-rest]')) send({ type: 'rest' });
  });
  const redraw = () => { if (sheet.classList.contains('on') && VIEWS[view]) VIEWS[view](); };
  sim.bus.on('partyChanged', redraw); sim.bus.on('countersChanged', redraw);
  sim.bus.on('questChanged', redraw); sim.bus.on('boardChanged', redraw); boardReady.then(redraw); wordsReady.then(redraw);
  for (const ev of ['rosterChanged', 'wages', 'retrained', 'wagesSettled', 'perkRevealed', 'forged', 'traded', 'gearChanged', 'expeditionSent', 'expeditionBack']) sim.bus.on(ev, redraw);
  // the forge's verdict, played out (forgefx.js): the piece given up is spent; after a break there's nothing left to pick for
  sim.bus.on('forged', (e) => {
    if (e.what !== 'upgrade' || !forging) return;
    const f = forging; forging = null;
    if (upPick) Object.assign(upPick, e.result === 'broke' ? { uid: null, offer: null, list: 'item', armed: null } : { offer: null, list: 'offer', armed: null });
    (forgeFx || (forgeFx = createForgeFx())).play({ item: f.item, offer: f.offer, result: e.result, was: e.was, up: e.up }).then(redraw);
  });
  sim.bus.on('rested', () => { note = ''; restDone = true; redraw(); });
  sim.bus.on('refused', (r) => { if (!sheet.classList.contains('on')) return; note = r.reason; redraw(); });
  let current = null, view = null, note = '', restDone = false, retrainId = null, hireTab = null, forgeTab = 'upgrade', shopTab = 'buy', armUid = null, armRel = null;
  /** @type {{ uid: string | null, offer: string | null, list: 'item' | 'offer', armed: string | null } | null} */ let upPick = null;   // the upgrade being set up: the piece, and the one it takes (v1.114)
  /** @type {any} */ let forging = null, forgeFx = null;   // (armRel: a bench member's Dismiss for good, tapped once)

  const LIVE = { 'Quest board': 'board', 'Hire companions': 'hire', 'The Guild’s coach': 'coach', 'Raise the slain': 'raise', Respec: 'respec', 'Change a look': 'look', Rest: 'rest', 'Party & bench': 'party',
    Expeditions: 'expeditions', Upgrade: 'smith:upgrade', Reforge: 'smith:reforge', Salvage: 'smith:salvage', Buy: 'shop:buy', Sell: 'shop:sell' };   // actions that work today
  // (Solmere) the walk to a place's door, and what to open there once the sim says the hero's at it ('visited')
  /** @type {{ place: string, after: (() => void) | null, seen: boolean } | null} */ let pending = null;
  function walkTo(place, after = null) { const cmd = visitWalk(place); if (!cmd) return; close(); closeOthers(); pending = { place, after, seen: false }; sim.commands.push(cmd); }
  sim.bus.on('visited', (e) => {
    if (!e.service || !sim.world.city) return;
    const after = pending && pending.place === e.place ? pending.after : null; pending = null;
    if (open(e.service) && after) after();
  });
  /** a service's sheet; in Solmere away from its door, the walk there instead (false: not opened now) */
  function open(kind, after = null) {
    leaveLook();
    const w = sim.world, sv = (w.services || []).find((s) => s.kind === kind), S = SERVICES[kind];
    if (!S) return false;
    if (w.city && !atService(w, kind, sim.state.player)) { const P = placeFor(kind); if (P) walkTo(P.id, after); return false; }
    closeOthers();
    current = kind; view = kind; note = '';
    const sub = (t, d) => (w.city && LIVE[t] === 'coach' ? 'at the coach stand by the Basin · 10 gold a day of road' : d);   // (Solmere: the coach isn't the tavern's)
    sheet.innerHTML = `<button class="close" aria-label="close">×</button>
      <div class="kind">${S.label} · ${w.name || ''}</div><h2>${sv ? sv.name : S.label}</h2><p>${S.blurb}</p>
      ${S.actions.map(([t, d0]) => { const d = sub(t, d0); return LIVE[t]
        ? `<div class="row go" data-go="${LIVE[t]}"><div><b>${t}</b><span>${d}</span></div><div class="go-arrow">›</div></div>`
        : `<div class="row"><div><b>${t}</b><span>${d}</span></div><div class="soon">soon</div></div>`; }).join('')}`;
    sheet.classList.add('on');
    firstOpen(kind);                                          // (its card, the first time: docs/first-steps-plan.md §3)
    return true;
  }
  const line = (m) => { const s = statsFor(m); return `HP ${s.maxHp} · ATK ${s.atk} · DEF ${s.def} · CRT ${s.crit}% · DDG ${s.dodge}%`; };
  const head = (kind, title, blurb) => `<button class="close" aria-label="close">×</button><button class="back">‹ back</button>
      <div class="kind">${kind} · ${esc(sim.world.name || '')}</div><h2>${title}</h2><p>${blurb}</p>${note ? `<div class="note">${esc(note)}</div>` : ''}`;
  const gold = () => sim.state.counters.gold || 0;
  const keeper = () => SHOPKEEP[townOf(sim.state.region)] || 'The shopkeeper';   // (every town's shop its own: smith.js)
  // The Lantern Guild's board (GDD §9): today's jobs, each with who pinned it, its hook, what it asks,
  // how hard (skulls, with the word) and what it pays; and every finished job you're holding, from
  // any day, to hand in. Up to MAX_JOBS open at once; the sim checks every take and hand-in.
  function board() {
    firstOpen('board');
    view = 'board';
    const S = sim.state, offers = sim.world.kind === 'town' ? sim.board.offers() : [], open = sim.board.open();
    const nx = sim.board.nextPosting(), mins = Math.max(1, Math.ceil(nx.secs / 60));
    const card = (job, st) => {
      const d = boardWords(job); if (!d) return '';
      const btn = st === QS.READY ? `<button class="btn in" data-handin="${job.id}">Hand in · ${d.rewards.xp.toLocaleString('en')} XP · ${d.rewards.gold} gold</button>`
        : st === QS.ACTIVE ? '<button class="btn" disabled>Taken · in your Journal</button>'
        : st === QS.DONE ? '<button class="btn" disabled>Done</button>'
        : `<button class="btn" data-take="${job.id}" ${open >= MAX_JOBS ? 'disabled' : ''}>Take the job</button>`;
      return `<div class="job${st === QS.READY ? ' ready' : st === QS.ACTIVE || st === QS.DONE ? ' taken' : ''}">
        <div class="jt"><b>${esc(d.title)}</b><em class="sk s${d.skulls}">${'☠'.repeat(d.skulls)} ${SKULLS[d.skulls]}</em></div>
        ${d.company ? '<div class="co">⚑ Bring company: a lone hero won’t hold this room</div>' : ''}
        <div class="by">Posted · ${esc(d.giverName)}</div><div class="hook">${esc(d.hook)}</div>
        <div class="brief">${esc(d.brief)}</div><div class="rw">Pays ${d.rewards.xp.toLocaleString('en')} XP · ${d.rewards.gold} gold</div>${btn}</div>`;
    };
    const today = new Set(offers.map((j) => j.id));
    const readyOld = Object.keys(S.quests).filter((id) => !today.has(id) && S.quests[id].st === QS.READY && sim.quests.def(id)?.kind === 'board').map((id) => sim.quests.def(id));
    sheet.innerHTML = `${head('Tavern', 'The Lantern Guild board', 'Jobs pinned up by the door. Anyone can post one; the Guild takes a cut. Hand them in here when they’re done.')}
      <div class="jobs-top">Jobs held ${open}/${MAX_JOBS} · new jobs at ${nx.at}, in ${mins} min · posted at dawn and dusk</div>
      ${readyOld.length ? `<h3>Done · hand in</h3>${readyOld.map((j) => card(j, QS.READY)).join('')}` : ''}
      <h3>${S.board && S.board.half ? 'Posted at dusk' : 'Posted at dawn'}</h3>${offers.map((j) => card(j, j.status)).join('') || `<p>The board is bare. New jobs go up at ${nx.at}, in ${mins} min.</p>`}`;
  }
  // The tavern's hiring board (GDD §6.2): today's Lantern Guild sellswords, each with its rank (the
  // word and its colour), perks, fee and dawn wage; your company with what it's owed, its loyalty and a
  // way to Retrain; Ask around for new faces. Hires beyond the party of three wait on the bench.
  const owedLine = (m) => (m.owed > 0 ? `<span class="owed">Owed ${m.owed} gold · its perks are dark until paid</span>` : '');
  // Two sub-tabs under the Guild's terms and the purse (docs/tavern-hire-mockup.html, 2026-10-01):
  // Your company (the party, with To bench and Retrain; the bench, with Into the party) and Hire
  // (Ask around and today's sellswords). With the party full a hire reads "Add to roster": the
  // sellsword joins the company on the bench at the inn.
  function hire(tab) {
    firstOpen('hire');
    view = 'hire';
    const w = sim.world, S = sim.state, party = S.party, full = party.length > MAX_COMPANIONS, benchFull = S.bench.length >= BENCH_MAX;
    const roster = w.kind === 'town' ? sim.heroes.roster() : [], mins = Math.max(1, Math.ceil(sim.board.nextDawn() / 60));
    const wages = party.reduce((n, m) => n + wageOf(m, false), 0) + S.bench.reduce((n, m) => n + wageOf(m, true), 0), owed = sim.heroes.owed();
    const first = ![...party, ...S.bench].some(hired);       // nobody of the Guild's yet: say how it works, once it matters
    if (tab) hireTab = tab; else if (!hireTab) hireTab = party.length > 1 || S.bench.length ? 'company' : 'hire';
    const comp = hireTab === 'company', mates = party.slice(1);
    const card = (m, benched, acts) => `<div class="merc sw${benched ? ' bench' : ''}"><div class="who"><b>${esc(m.name)}</b><em>L${m.level} ${CLASSES[m.cls].label}</em>${rankMark(m)}
        <span class="sub">${benched ? 'On the bench · ' : ''}${esc(loyaltyWord(m) || 'Your companion')} · ${esc(wageLine(m, benched))}</span>${owedLine(m)}
        ${perkLines(m)}<span>${line(m)}</span></div><div style="display:flex;flex-direction:column;gap:6px">${acts}</div></div>`;
    const retrainBtn = (m) => (hired(m) && m.perks.some((id) => PERKS[id].fam !== 'quirk') ? `<button class="btn ghost" data-retrainview="${m.id}">Retrain</button>` : '');
    // a bench member into the party: the free place if there is one, else in place of each companion in turn
    const intoParty = (m) => (party.length <= MAX_COMPANIONS ? `<button class="btn" data-swap="${party.length}" data-who="${m.id}">Into the party</button>`
      : mates.map((o, i) => `<button class="btn" data-swap="${i + 1}" data-who="${m.id}">Swap for ${esc(o.name)}</button>`).join(''));
    const company = `<h3>In the party · with you</h3>
      ${mates.map((m) => card(m, false, `<button class="btn ghost" data-dismiss="${m.id}">To bench</button>${retrainBtn(m)}`)).join('') || '<p style="margin:0 0 4px">No companions with you yet. Hire one on the Hire tab.</p>'}
      <h3>On the bench · at the inn · ${S.bench.length}/${BENCH_MAX}</h3>
      ${S.bench.map((m) => card(m, true, `${intoParty(m)}${retrainBtn(m)}${m.rank === 'found' ? '' : `<button class="btn ghost" data-release="${m.id}">${armRel === m.id ? 'Sure? For good' : 'Dismiss for good'}</button>`}`)).join('') || '<p style="margin:0 0 4px">Nobody on the bench.</p>'}
      ${S.bench.some((m) => m.rank !== 'found') ? '<p class="sub" style="margin:4px 0">Dismissed for good, a sellsword\'s wage stops and what they\'re owed is written off; their Fine and better gear goes into the bag.</p>' : ''}`;
    const hiring = `<div class="row go" data-ask><div><b>Ask around · ${sim.heroes.askCost()} gold</b><span>New faces at the tavern today. Dearer each time you ask the same day.</span></div><div class="go-arrow">›</div></div>
      ${full ? `<div class="full">${benchFull ? 'Your party and the bench are both full. Dismiss someone on the bench for good first (Your company).' : 'Your party is full. A new hire joins your roster on the bench at the inn; swap them in from Your company.'}</div>` : ''}
      <h3>Today's sellswords · new faces at dawn</h3>
      ${roster.map((m, i) => { const have = party.some((p) => p.id === m.id) || S.bench.some((p) => p.id === m.id), fee = feeOf(m), poor = fee > gold();
        return `<div class="merc sw"><div class="who"><b>${esc(m.name)}</b><em>L${m.level} ${CLASSES[m.cls].label}</em>${rankMark(m)}
        <span class="rl">${esc(rankLine(m.rank))}</span>${perkLines(m)}<span>${line(m)}</span>
        <span class="sub">Fee ${fee} gold · then ${wageOf(m, false)} gold a dawn</span></div>
        <button class="btn" data-hire="${i}" ${have || (full && benchFull) || poor ? 'disabled' : ''}>${have ? 'Hired' : `${full ? 'Add to roster' : 'Hire'} · ${fee}`}${!have && poor ? '<small>not enough gold</small>' : ''}</button></div>`; }).join('')}`;
    sheet.innerHTML = `${head('Tavern', 'Hire companions', `The Lantern Guild hires out its own. A fee to sign, then a wage every dawn: the party in full, the bench at the inn on half. A new hire comes at half your level (L${hireLevel(S.party[0].level)} today) and learns the rest at your side.`)}
      <div class="row go" data-terms><div><b>The Guild’s terms</b><span>${first ? 'Wages are paid every dawn, wherever you are. Read this before you sign anyone on.' : 'Ranks, wages, loyalty, Ask around and Retrain'}</span></div><div class="go-arrow">›</div></div>
      <div class="purse">You have <b>${gold()}</b> gold · wages at dawn (in ${mins} min): <b>${wages}</b> gold</div>
      ${owed ? `<div class="row go warn" data-settle><div><b>Settle wages · ${owed} gold</b><span>What the company is owed. Their perks come back when they're paid.</span></div><div class="go-arrow">›</div></div>` : ''}
      <div class="subtabs" role="tablist"><button role="tab" aria-selected="${comp}" data-htab="company" class="${comp ? 'on' : ''}">Your company<small>party ${party.length}/3 · bench ${S.bench.length}/${BENCH_MAX}</small></button><button role="tab" aria-selected="${!comp}" data-htab="hire" class="${comp ? '' : 'on'}">Hire<small>${roster.length} today</small></button></div>
      ${comp ? company : hiring}`;
  }
  // ── the forge and the shop (GDD §8 v1.13; sim/smith.js) ──
  const RC = { common: '#b9b2a4', fine: '#72d06c', rare: '#5aa8ff', heirloom: '#f2a33c' };
  const RW = { common: 'Common', fine: 'Fine', rare: 'Rare', heirloom: 'Heirloom' };
  const statLine = (it) => Object.entries(itemStats(it)).map(([k, v]) => `${STAT_LABEL[k] || k} ${v > 0 ? '+' : ''}${v}${k === 'crit' || k === 'dodge' ? ' %' : ''}`).join(' · ');
  const upName = (it) => esc(itemTitle(it));   // (items.js: the name every window shows)
  // name (in its rarity's colour, with the word), slot, who wears it or that it's in the bag
  // the piece's own icon, as the inventory draws it (sheet.js: assets/items/<BASES icon>.png in a frame by rarity)
  const gearTile = (it) => { const B = BASES[it.base]; return B ? `<div class="gtile ${it.r}"><img src="./assets/items/${B.icon}.png" alt="">${it.up ? `<span class="up">+${it.up}</span>` : ''}</div>` : ''; };
  const itemHead = (it, where, n = 1) => `<b style="color:${RC[it.r]}">${upName(it)}${n > 1 ? `<span class="n">×${n}</span>` : ''}</b><em>${RW[it.r]} · ${SLOT_LABEL[BASES[it.base].slot]} · item level ${it.ilv}</em><span class="sub">${where}</span>`;
  const purse = () => { const C = sim.state.counters; return `<div class="purse">You have <b>${C.gold || 0}</b> gold · <b>✦ ${C.embers || 0}</b> cinders</div>`; };   // (no wood or stone at the forge since v1.75)
  const costWords = (c) => [`${c.gold} gold`, c.cinders ? `✦ ${c.cinders}` : '', c.wood ? `${c.wood} wood` : '', c.stone ? `${c.stone} stone` : ''].filter(Boolean).join(' · ');
  const affords = (c) => { const C = sim.state.counters; return (C.gold || 0) >= c.gold && (C.embers || 0) >= (c.cinders || 0) && (C.wood || 0) >= (c.wood || 0) && (C.stone || 0) >= (c.stone || 0); };
  const tabs = (attr, cur, list) => `<div class="subtabs" role="tablist">${list.map(([k, l, n]) => `<button role="tab" aria-selected="${cur === k}" data-${attr}="${k}" class="${cur === k ? 'on' : ''}">${l}${n !== undefined ? `<small>${n}</small>` : ''}</button>`).join('')}</div>`;
  // what the next step does; a small piece's gain can round away for a step, so say when it next shows
  const gainsAt = (it) => { const now = statLine(it); let m = (it.up || 0) + 1; while (m <= UP_MAX && statLine({ ...it, up: m }) === now) m++; return m; };
  const nextStep = (it) => { const n = (it.up || 0) + 1, m = gainsAt(it);
    return m === n ? `+${n} → ${statLine({ ...it, up: n })}` : `+${n} → no change yet on a piece this small (the gain shows at +${m})`; };
  /** everything the company holds: worn by the party, then the bag */
  const holdings = () => { const out = [];
    for (const m of sim.state.party) for (const k of Object.keys(m.gear || {})) { const it = m.gear[k]; if (it) out.push([it, `worn by ${esc(m.name)}`]); }
    for (const it of sim.state.bag) if (!isUsable(it)) out.push([it, 'in the bag']); return out; };   // (a scroll isn't the forge's)

  // The Upgrade window (v1.114, its own since v1.115; the owner, on the first: "The button to make the upgrade and the chances
  // bar should be at the top. Also show the item image and a slot next to it for the selected item to help upgrade... this
  // should just be the upgrade window dont show reforge and salvage in the upgrade window"; the mockup approved): at the top,
  // held there while the list scrolls (the anvil), the piece and the slot for what it takes side by side, what the step
  // does, the odds as a bar and in words, the price and Upgrade; under it the list: what can be upgraded (the piece's slot
  // tapped, or none chosen yet), or the bag's pieces to give up, in three groups: those that help, safest first; those that
  // barely help; and, set apart, heirlooms and pieces already upgraded, whose Upgrade asks once more ("Give up …?")
  const pc = (x) => (x > 0 && x < 0.0995 ? (x * 100).toFixed(1) : Math.round(x * 100)) + ' %';
  const careful = (q) => q.r === 'heirloom' || (q.up || 0) > 0;
  const icon = (q) => `./assets/items/${(BASES[q.base] || { icon: 'ring' }).icon}.png`;
  function upgradeWindow(sv) {
    const H = holdings(), P = upPick || (upPick = { uid: null, offer: null, list: 'item', armed: null }), origin = sim.state.party[0].origin;
    const pair = P.uid ? H.find(([q]) => q.uid === P.uid) : null; if (!pair) { P.uid = null; P.offer = null; P.list = 'item'; }
    const it = pair ? pair[0] : null, where = pair ? pair[1] : '', c = it ? upgradeCost(it, origin) : null, to = it ? (it.up || 0) + 1 : 0;
    const o = it && P.offer ? sim.state.bag.find((q) => q.uid === P.offer && canOffer(it, q)) || null : null; if (!o) P.offer = null;
    const d = it && o ? /** @type {any} */ (upgradeOdds(it, o)) : null, ok = !!c && affords(c), warn = !!o && careful(o), asked = warn && P.armed === o.uid;   // (an heirloom or an upgraded piece: tap twice)
    const slot = (q, kind, words) => q ? `<button class="aslot${P.list === kind ? ' focus' : ''}" data-slot="${kind}" style="--rc:${RC[q.r]}" aria-label="${kind === 'item' ? 'The piece being upgraded: tap to choose another' : 'What it takes: tap to empty'}"><img src="${icon(q)}" alt="">${q.up ? `<span class="up">+${q.up}</span>` : ''}</button>`
      : `<button class="aslot empty${P.list === kind ? ' focus' : ''}" data-slot="${kind}">${words}</button>`;
    const anvil = `<div class="anvil">
      <div class="pair">${slot(it, 'item', 'Pick a piece below')}<span class="plus">+</span>${it ? slot(o, 'offer', 'Tap a piece below') : '<span class="aslot ghost"></span>'}
        <div class="what">${it ? `<b style="color:${RC[it.r]}">${upName(it)}</b><span class="nx">${c ? nextStep(it) : `at +${UP_MAX}, the top`}</span><span class="sub">${where}</span>` : '<span class="sub">Pick what to upgrade, then a piece from the bag to give up for it.</span>'}</div></div>
      <div class="obar">${d ? `<span class="s" style="width:${d.ok * 100}%"></span><span class="f" style="width:${d.fail * 100}%"></span><span class="d" style="width:${d.broke * 100}%"></span>` : ''}</div>
      ${d ? `<div class="oleg"><span><i class="s"></i>Takes ${pc(d.ok)}</span><span><i class="f"></i>Fails ${pc(d.fail)}${d.drop && (it.up || 0) > 0 ? ` (drops to +${(it.up || 0) - 1})` : ''}</span><span><i class="d"></i>${d.broke > 0 ? `Breaks ${pc(d.broke)}` : 'Can’t break'}</span></div>`
        : `<div class="oleg dim">${it ? 'Pick a piece to give up to see the odds' : '&nbsp;'}</div>`}
      ${c ? `<div class="cost">${costWords(c)}${o ? ` · and <b style="color:${RC[o.r]}">${upName(o)}</b>, whatever comes of it` : ' · and a piece of gear'}</div>` : ''}
      <button class="go${asked ? ' ask' : ''}" data-upgo ${o && ok ? '' : 'disabled'}>${asked ? `Give up ${upName(o)}? Tap again` : c ? `Upgrade to +${to}` : 'Upgrade'}${it && c && !ok ? '<small>not enough gold or cinders</small>' : warn && !asked ? `<small>${o.r === 'heirloom' ? 'an heirloom' : 'an upgraded piece'}: tap twice</small>` : ''}</button></div>`;
    const tile = (q, attr, pressed, chip, off = false) => `<button class="utile" data-${attr}="${q.uid}" aria-pressed="${pressed}" ${off ? 'disabled' : ''} style="--rc:${RC[q.r]}"><span class="ic"><img src="${icon(q)}" alt="">${q.up ? `<span class="up">+${q.up}</span>` : ''}</span><span class="n1">${upName(q)}</span><span class="n2">${RW[q.r]} · ${SLOT_LABEL[BASES[q.base].slot]} · lv ${q.ilv}</span>${chip}</button>`;
    let list;
    if (!it || P.list === 'item') {
      list = `<div class="pickh"><h3>Upgrade which?</h3><small>worn first, then the bag</small></div><div class="ugrid">${H.map(([q, w]) => { const qc = upgradeCost(q, origin), m = gainsAt(q);
        const chip = !qc ? `<span class="chip lo">+${UP_MAX} · the top</span>` : m > UP_MAX ? '<span class="chip lo">No gain</span>' : m > (q.up || 0) + 1 ? `<span class="chip lo">shows at +${m}</span>` : `<span class="chip lo">${esc(w)}</span>`;
        return tile(q, 'upgrade', !!it && q === it, chip, !qc || m > UP_MAX); }).join('') || '<p>Nothing to upgrade.</p>'}</div>`;
    } else {
      const base = /** @type {any} */ (upgradeOdds(it, { base: '', r: 'common', ilv: it.ilv })), risk = (q) => q.fail + q.broke;
      const pool = sim.state.bag.filter((q) => canOffer(it, q)).map((q) => ({ q, d: /** @type {any} */ (upgradeOdds(it, q)) })).sort((a, b) => b.d.ok - a.d.ok);
      const kept = pool.filter(({ q }) => careful(q)), helps = pool.filter((x) => !careful(x.q) && risk(x.d) < risk(base) * 0.85), little = pool.filter((x) => !careful(x.q) && !helps.includes(x));
      const tiles = (g) => g.map(({ q, d: dd }) => tile(q, 'offer', q.uid === P.offer, `<span class="chip${risk(dd) < risk(base) * 0.85 ? '' : ' lo'}">takes ${pc(dd.ok)}</span>`)).join('');
      list = `<div class="pickh"><h3>Give up a piece</h3><small>safest first</small></div>
        ${helps.length ? `<div class="ugroup">Helps</div><div class="ugrid">${tiles(helps)}</div>` : ''}
        ${little.length ? `<div class="ugroup">Barely helps: a Common, another slot, or well below level ${it.ilv}</div><div class="ugrid">${tiles(little)}</div>` : ''}
        ${kept.length ? `<div class="ugroup warn">Heirlooms and upgraded pieces: help the most, can’t be got back, Upgrade asks twice</div><div class="ugrid">${tiles(kept)}</div>` : ''}
        ${pool.length ? '' : '<p>Nothing in the bag to give up.</p>'}`;
    }
    sheet.innerHTML = `${head('Upgrade', sv ? esc(sv.name) : 'The forge', 'A step takes gold, cinders and a piece of gear from the bag. Rarer pieces, ones for the same slot and ones already upgraded make it safer.')}
      ${purse()}${anvil}${list}`;
  }
  // Hale & Daughter's forge: Upgrade (+1…+9: its own window, above), Reforge (one affix of a Fine or better), Salvage (the bag)
  function smith(tab) {
    view = 'smith'; if (tab) { if (tab !== forgeTab || tab === 'upgrade') upPick = null; forgeTab = tab; }
    const H = holdings(), sv = (sim.world.services || []).find((q) => q.kind === 'smith');
    if (forgeTab === 'upgrade') return upgradeWindow(sv);
    const body = forgeTab === 'reforge' ? `<p class="hint2">Bess rerolls one trait into a different one, at the item's level. Each reforge of the same piece costs double.</p>
      ${H.filter(([it]) => it.aff && it.aff.length).map(([it, where]) => { const c = reforgeCost(it), ok = affords(c);
        return `<div class="merc sw"><div class="who">${itemHead(it, where)}<span class="sub">${costWords(c)} a reroll</span>
          ${it.aff.map(([k, v], i) => `<div class="aff"><span>${STAT_LABEL[k] || k} ${v > 0 ? '+' : ''}${v}${k === 'crit' || k === 'dodge' ? ' %' : ''}</span><button class="btn ghost" data-reforge="${it.uid}" data-aff="${i}" ${ok ? '' : 'disabled'}>Reroll</button></div>`).join('')}</div></div>`; }).join('') || '<p>Only Fine, Rare and heirloom pieces have traits to reforge.</p>'}`
      : (() => { const commons = sim.state.bag.filter((it) => it.r === 'common' && !(it.up > 0) && !isUsable(it)), gold = sim.state.counters.gold || 0;   // (as the smith counts them: never a scroll)
        return `<p class="hint2">Gear in the bag becomes cinders for the forge: more for finer pieces, and half of what any upgrades took. Bess charges for the work: ${SALVAGE_GOLD.common} gold a Common, ${SALVAGE_GOLD.fine} a Fine, ${SALVAGE_GOLD.rare} a Rare, ${SALVAGE_GOLD.heirloom} an heirloom. Worn gear stays worn.</p>
        ${commons.length ? `<div class="row go" data-salvagecommons><div><b>Salvage every plain Common · ✦ ${commons.length}</b><span>${commons.length} in the bag for ${commons.length * SALVAGE_GOLD.common} gold${gold < commons.length * SALVAGE_GOLD.common ? ' (not enough gold)' : ''} (upgraded pieces are kept)</span></div><div class="go-arrow">›</div></div>` : ''}
        ${sim.state.bag.filter((it) => !isUsable(it)).map((it) => `<div class="merc"><div class="who">${itemHead(it, 'in the bag')}<span>${statLine(it)}</span></div>
          <button class="btn${armUid === it.uid ? ' warnb' : ' ghost'}" data-salvage="${it.uid}">${armUid === it.uid ? `Sure? ✦ ${salvageOf(it)} · ${SALVAGE_GOLD[it.r]} g` : `Salvage · ✦ ${salvageOf(it)} · ${SALVAGE_GOLD[it.r]} g`}</button></div>`).join('') || '<p>The bag is empty.</p>'}`; })();
    sheet.innerHTML = `${head('Smith', sv ? esc(sv.name) : 'The forge', 'Bess Hale’s forge. Upgrade what you wear and carry, reforge a trait, or melt down what you won’t use into cinders.')}
      ${purse()}${tabs('ftab', forgeTab, [['reforge', 'Reforge'], ['salvage', 'Salvage', `${sim.state.bag.length} in the bag`]])}${body}`;
  }

  // like items in the bag, stacked (the owner, 2026-11-08: "stack like items so the list is not so long"): pieces the same
  // in every way but their uid (base, rarity, item level, upgrade, name, stats, traits, mod) share a row, in the bag's order
  const likeKey = (it) => JSON.stringify([it.base, it.r, it.ilv, it.up || 0, it.name, it.st, it.aff || [], it.mod || null, it.flav || null]);
  /** @param {any[]} bag @returns {{ it: any, uids: string[] }[]} */
  function likeStacks(bag) {
    const by = new Map();
    for (const it of bag) { const k = likeKey(it); const g = by.get(k); if (g) g.uids.push(it.uid); else by.set(k, { it, uids: [it.uid] }); }
    return [...by.values()];
  }

  // the shop (Wendel's, Pim's): Buy (the day's plain gear at your level) · Sell (and buy back what you sold)
  function shop(tab) {
    view = 'shop'; if (tab) shopTab = tab;
    const S = sim.state, st = sim.world.kind === 'town' ? sim.smith.stock() : [], mins = Math.max(1, Math.ceil(sim.board.nextDawn() / 60)), sv = (sim.world.services || []).find((q) => q.kind === 'shop');
    const who = (it) => { const c = classesOf(BASES[it.base]); return c.length ? c.map((k) => CLASSES[k].label).join(', ') : 'anyone'; };
    const scrollRow = `<div class="merc">${gearTile({ base: 'homeward', r: 'common' })}<div class="who"><b>Homeward Scroll</b><em>always on the shelf · ${S.bag.filter(isUsable).length} in the bag</em><span>Read it anywhere out of town and you're on ${esc(sim.world.city ? LANDS[landId(S.region)].town : sim.world.name || 'the town')}'s square. Once.</span></div>
      <button class="btn" data-buyscroll ${SCROLL_PRICE > gold() ? 'disabled' : ''}>Buy · ${SCROLL_PRICE}${SCROLL_PRICE > gold() ? '<small>not enough gold</small>' : ''}</button></div>`;
    const body = shopTab === 'buy' ? `${scrollRow}<h3>Today's stock · new at dawn, in ${mins} min</h3>
      ${st.map((it, i) => { const done = S.shop.bought.includes(i), p = buyPrice(it), poor = p > gold();
        return `<div class="merc">${gearTile(it)}<div class="who">${itemHead(it, `for ${who(it)}`)}<span>${statLine(it)}</span></div>
        <button class="btn" data-buy="${i}" ${done || poor ? 'disabled' : ''}>${done ? 'Bought' : `Buy · ${p}`}${!done && poor ? '<small>not enough gold</small>' : ''}</button></div>`; }).join('') || `<p>${keeper()}’s shelves go up at dawn.</p>`}`
      : `${likeStacks(S.bag).map(({ it, uids }) => { const p = sellPrice(it), n = uids.length;   // (like items stacked: one row a kind, ×n)
        return `<div class="merc">${gearTile(it)}<div class="who">${itemHead(it, n > 1 ? `${n} in the bag` : 'in the bag', n)}<span>${statLine(it)}</span></div>
        <div class="btns"><button class="btn${p === null ? '' : ' ghost'}" data-sell="${uids[0]}" ${p === null ? 'disabled' : ''}>${p === null ? 'Not for sale' : `Sell${n > 1 ? ' one' : ''} · ${p}`}</button>
        ${n > 1 && p !== null ? `<button class="btn ghost" data-sellall="${uids.join(',')}">Sell all ${n} · ${p * n}</button>` : ''}</div></div>`; }).join('') || '<p>The bag is empty.</p>'}
      ${S.buyback.length ? `<h3>Sold here · buy back</h3>${S.buyback.map((it) => `<div class="merc">${gearTile(it)}<div class="who">${itemHead(it, 'sold')}<span>${statLine(it)}</span></div>
        <button class="btn" data-buyback="${it.uid}" ${it.sold > gold() ? 'disabled' : ''}>Buy back · ${it.sold}</button></div>`).join('')}` : ''}`;
    sheet.innerHTML = `${head('Shop', sv ? esc(sv.name) : 'The shop', `Plain arms and armour for your company, new each dawn, and a fair price for what you carry. ${keeper()} won’t take heirlooms.`)}
      <div class="purse">You have <b>${gold()}</b> gold · the bag ${S.bag.length} items</div>
      ${tabs('ptab', shopTab, [['buy', 'Buy', `${st.length - S.shop.bought.length} today`], ['sell', 'Sell', `${S.bag.length} in the bag`]])}${body}`;
  }

  // Retrain (GDD §6.2): one of a sellsword's perks for another of its family, dearer each time
  function retrain() {
    view = 'retrain';
    const S = sim.state, m = [...S.party, ...S.bench].find((q) => q.id === retrainId);
    if (!m) return hire();
    const c = sim.heroes.retrainCost(m);
    sheet.innerHTML = `${head('Tavern', `Retrain ${esc(m.name)}`, `A Guild drillmaster swaps one perk for another of its kind, for ${c} gold (each retrain costs more). A quirk is who they are: no training takes it out.`)}
      ${m.perks.map((id, i) => { const w = perkWord(id), q = PERKS[id].fam === 'quirk'; return `<div class="merc sw"><div class="who">${perkLines({ perks: [id], owed: 0 })}</div>
        <button class="btn${q ? ' ghost' : ''}" data-retrain="${i}" ${q || c > gold() ? 'disabled' : ''} aria-label="Retrain ${esc(w.name)}">${q ? 'Quirk' : `Retrain · ${c}`}</button></div>`; }).join('')}`;
  }
  // The temple: raise the slain (GDD §3.6) — free once a day while your hero is level 5 or
  // lower, else 25 gold × their level.
  function raise() {
    view = 'raise';
    const S = sim.state, fallen = [...S.party, ...S.bench].filter((m) => m.fallen);
    sheet.innerHTML = `${head('Temple', 'Raise the slain', `The sisters ask 25 gold a level, and raise one a day for nothing while you are level ${FREE_RES_LEVEL} or under. You have ${gold()} gold.`)}
      ${fallen.map((m) => { const c = sim.heroes.resurrectCost(m); return `<div class="merc fallen"><div class="who"><b>${esc(m.name)}</b><em>L${m.level} ${CLASSES[m.cls].label}</em><span>Slain · ${S.party.includes(m) ? 'with you, a ghost' : 'on the bench'}</span></div>
        <button class="btn" data-raise="${m.id}" ${c > gold() ? 'disabled' : ''}>${c ? c + ' gold' : 'Free'}</button></div>`; }).join('') || '<p>Nobody in your company is slain.</p>'}`;
  }
  // The temple: respec (GDD §4.1) — the first for each member is free, then 20 gold × level.
  function respec() {
    view = 'respec';
    const S = sim.state, all = [...S.party, ...S.bench];
    sheet.innerHTML = `${head('Temple', 'Respec', 'Unlearn a member’s attribute points to spend them again. The first time is free; after that, 20 gold × level.')}
      ${all.map((m) => { const c = sim.heroes.respecCost(m), n = pointsSpent(m); return `<div class="merc"><div class="who"><b>${esc(m.name)}</b><em>L${m.level} ${CLASSES[m.cls].label}</em><span>${n} points spent${m.autoAttrs ? ' · on Auto' : ''}</span></div>
        <button class="btn${c ? '' : ' ghost'}" data-respec="${m.id}" ${!n || c > gold() ? 'disabled' : ''}>${c ? c + ' gold' : 'Free'}</button></div>`; }).join('')}`;
  }
  // The inn: rest — full HP and MP, and Weakened lifted (5 gold × your level)
  function rest() {
    view = 'rest';
    const S = sim.state, c = sim.heroes.restCost(), weak = S.party.some((m) => m.weakUntil > 0);
    sheet.innerHTML = `${head('Inn', 'Rest', `A bed, a meal and a night’s sleep: everyone standing wakes at full HP and MP${weak ? ', and no longer Weakened' : ''}. The slain need the temple.`)}
      ${S.party.map((m) => { const s = statsFor(m); return `<div class="merc${m.fallen ? ' fallen' : ''}"><div class="who"><b>${esc(m.name)}</b><em>L${m.level} ${CLASSES[m.cls].label}</em><span>${m.fallen ? 'Slain' : `HP ${Math.round(m.hp)}/${s.maxHp}`}${m.weakUntil > 0 ? ' · Weakened' : ''}</span></div></div>`; }).join('')}
      <div class="row go" data-rest><div><b>${restDone ? 'Rested' : 'Rest the night'}</b><span>${c} gold · you have ${gold()}</span></div><div class="go-arrow">›</div></div>`;
    restDone = false;
  }
  // The inn: expeditions (sim/expeditions.js) — a bench member out on the Guild's road work for a short job, a day's or a
  // long round; back on their own with XP, gold and maybe a find. The countdowns tick in their own spans (the buttons are
  // never re-rendered under a finger: a redraw comes only from the sim's events).
  const EXP_WORDS = { short: ['A watch on the road', '15 min'], day: ['A day for the Guild', '1 hour'], long: ['The long round', '4 hours'] };
  const mins = (s) => { const m = Math.max(1, Math.ceil(s / 60)); return m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`; };
  function expeditions() {
    view = 'expeditions';
    const S = sim.state, bench = S.bench || [];
    sheet.innerHTML = `${head('Inn', 'Expeditions', 'The Lantern Guild always has road work going. Send someone off the bench: they come back on their own when the job’s done, with what it paid and now and then something they found. They draw their bench wage as usual.')}
      ${bench.map((m) => {
        const who = `<div class="who"><b>${esc(m.name)}</b><em>L${m.level} ${CLASSES[m.cls].label}</em>`;
        if (m.exp) return `<div class="merc exp">${who}<span>${esc(EXP_WORDS[m.exp.kind][0])} · back in <span data-until="${m.exp.until}">${mins(m.exp.until - S.t)}</span></span></div></div>`;
        if (m.fallen) return `<div class="merc exp fallen">${who}<span>Slain: the temple first</span></div></div>`;
        return `<div class="merc exp">${who}<span>On the bench</span></div><div class="trio">${Object.keys(EXPEDITIONS).map((k) => { const p = expeditionPay(k, m.level);
          return `<button class="btn" data-exp="${k}" data-who="${m.id}" aria-label="${esc(EXP_WORDS[k][0])}, ${EXP_WORDS[k][1]}">${EXP_WORDS[k][1]}<small>+${p.xp} XP · ${p.gold}g</small></button>`; }).join('')}</div></div>`;
      }).join('') || '<p>Nobody is on the bench. Companions you dismiss at the inn wait here, and can go out on the road.</p>'}`;
  }
  setInterval(() => { if (view !== 'expeditions' || !sheet.classList.contains('on')) return; for (const el of sheet.querySelectorAll('[data-until]')) el.textContent = mins(+el.dataset.until - sim.state.t); }, 1000);
  // The temple: a member's look (GDD §6.1 v1.65): their face and build chosen a part at a time on the model they'll be,
  // RESTYLE_COST gold to keep it (the sim's restyle). Rendered by Preact into its own mount, kept across the sheet's
  // redraws (a gold change, a refusal), so the model isn't built again under a finger; let go when the sheet moves on.
  let lookFor = null, lookDraft = null, lookWords = null, lookMount = null;
  fetch('./content/looks.json').then((r) => r.json()).then((w) => { lookWords = w; redraw(); }).catch(() => {});
  const actorOf = (m) => m.actor || CLASSES[m.cls].actor;
  function leaveLook() { sheet.classList.remove('looking'); if (lookMount) { render(null, lookMount); lookMount = null; } }
  function LookSheet({ m, models }) {
    const [a, setA] = useState(lookDraft), [zoom, setZoom] = useState(false), same = sameAppearance(m.appearance, a);
    lookDraft = a;
    return html`<div class="lookstage"><${FigurePreview} actor=${actorOf(m)} appearance=${a} models=${models} bare=${true} close=${zoom} /></div>
      <div class="lookrows"><${LookPicker} words=${lookWords} value=${a} onChange=${setA} onPart=${(k) => setZoom(!BODY_PARTS.has(k))} />
      <div class="row go" data-restyle style=${same ? 'opacity:.5' : ''}><div><b>${same ? 'The look they have' : `Keep this look · ${RESTYLE_COST} gold`}</b><span>you have ${gold()} gold</span></div><div class="go-arrow">›</div></div></div>`;
  }
  function look(t) {
    view = 'look';
    if (t) { lookFor = t; lookDraft = null; }
    const S = sim.state, all = [...S.party, ...S.bench], m = all.find((q) => q.id === lookFor);
    if (!m) {
      leaveLook();
      sheet.innerHTML = `${head('Temple', 'Change a look', `The Sisters keep a mirror and a pair of shears. A new face and build for anyone in your company, ${RESTYLE_COST} gold.`)}
        ${all.map((q) => `<div class="merc"><div class="who"><b>${esc(q.name)}</b><em>L${q.level} ${CLASSES[q.cls].label}</em><span>${q.appearance ? 'a look of their own' : 'the look they came with'}</span></div>
          <button class="btn" data-lookfor="${q.id}">Choose</button></div>`).join('')}`;
      return;
    }
    sheet.classList.add('looking');
    if (!lookDraft) lookDraft = m.appearance ? { ...m.appearance, marks: [...m.appearance.marks] } : anyLook();
    if (!lookMount || !sheet.contains(lookMount)) {
      sheet.innerHTML = `${head('Temple', `${esc(m.name)}’s look`, 'A part at a time, on the figure. Drag to turn them.')}<div class="lookmount"></div>`;
      lookMount = sheet.querySelector('.lookmount');
    } else { const n = sheet.querySelector('.note'); if (n) n.textContent = note; else if (note) sheet.querySelector('h2')?.insertAdjacentHTML('afterend', `<div class="note">${esc(note)}</div>`); }
    render(html`<${LookSheet} m=${m} models=${lookModels} />`, lookMount);
  }
  sheet.addEventListener('click', (e) => { if (view === 'look' && e.target.closest('[data-restyle]') && lookFor && lookDraft) { note = ''; sim.commands.push({ type: 'restyle', id: lookFor, appearance: lookDraft }); } });
  sim.bus.on('restyled', (r) => { if (view === 'look') { note = 'The Sisters stand back. It suits them.'; look(); } });
  const VIEWS0 = { board, hire, raise, respec, rest, retrain, smith, shop, expeditions, look };
  const VIEWS = Object.fromEntries(Object.entries(VIEWS0).map(([k, f]) => [k, (/** @type {any} */ t) => { if (k !== 'look') leaveLook(); return f(t); }]));
  function close() { leaveLook(); sheet.classList.remove('on'); }

  // show the service bar while the hero is in a town square (in Solmere, anywhere inside the walls)
  let wasIn = false, lit = '';
  (function watch() {
    const w = sim.world, p = sim.state.player, h = w.hub;
    const inHub = w.city ? true : !!h && Math.hypot(p.x - h.x, p.y - h.y) < h.r - 2;
    if (inHub !== wasIn) { bar.classList.toggle('on', inHub); if (hint) hint.style.opacity = inHub ? '0' : ''; if (!inHub) close(); wasIn = inHub; }
    if (partyPanel) bar.style.bottom = `${clearOf(bar, Math.round(partyPanel.height()) + 6, UNDER.hubBar)}px`;     // the service bar sits above the party cards (and their page dots: stack.js)
    // (Solmere) a service's sheet is for its door: walked away from it, it goes; the button of the one being walked to, lit
    if (w.city && current && sheet.classList.contains('on') && !atService(w, current, p)) close();
    const d = p.dest, P = w.city && d && d.then && d.then.type === 'visit' ? placeById(d.then.place) : null, k = (P && P.service) || '';
    if (k !== lit) { lit = k; for (const b of bar.querySelectorAll('button')) { b.classList.toggle('walking', b.dataset.k === k); b.setAttribute('aria-pressed', String(b.dataset.k === k)); } }
    if (pending) { const on = !!(d && d.then && d.then.type === 'visit' && d.then.place === pending.place); if (on) pending.seen = true; else if (pending.seen) pending = null; }   // (the walk ended some other way: a tap, the stick)
    requestAnimationFrame(watch);
  })();

  /** straight to the Hire view (the HUD's wage line, in town; in Solmere at the Lamphall's door, or once walked there) */
  function openHire() { if (open('tavern', () => hire('company'))) hire('company'); }   // (from the wage line: who's costing what)
  return { open: (sv) => open(sv.kind || sv), openHire, close, isOpen: () => sheet.classList.contains('on'), inSquare: () => wasIn, get view() { return sheet.classList.contains('on') ? view : null; } };
}
