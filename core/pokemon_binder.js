/**
 * Królestwo Leny v18.3 — Klaser 120 Kart Pokémon + ZESTAWY + Akrylowa Gablotka na 4 Śruby!
 * - Animowane tło ze świetlistymi iskrami (pkt 2 z B)
 * - Przy Monetach / Emeraldach w ZESTAWACH: ZERO popupu! Rój ikon leci prosto do liczników u góry!
 * - Booster Pikachu -> 2 rewersy obok siebie -> obrót 3D + holo-ujawnienie + ziarnisty brokat!
 */

import { loadPetState } from './petstate.js';
import {
  POKEMON_CARDS_CATALOG, TYPE_BADGE_MAP, getPokemonRarityMeta,
  getCardCollectionStats, getPokemonSetsProgress, getUnclaimedPokemonSetsCount,
  claimPokemonSetReward, openOnePokemonPack, pinPokemonCard
} from './pokemon_cards.js';
import { loadBoosterSplit, loadCleanUiSprite } from './ui_sprites.js';
import { pauseAllThreeViewports, resumeAllThreeViewports } from './three_engine.js';
import { brawlIcon } from './brawl_icons.js';
import { isCloudConfigured, syncPetState } from './cloud.js';
import { hapticTap, hapticPou, hapticChest, hapticDropUpgrade } from './haptics.js';
import { flyCurrencyBurst, animateCountUp } from './ui_juice.js';

const CARD_BACK_IMG = './assets/ui/card_back.png';
const RAW_SP_PATHS = Object.freeze({
  chaosDrop: './assets/ui/chaos_drop.png',
  packBooster: './assets/ui/pack_booster.png',
  starrDrop: './assets/ui/starr_drop.png'
});

const RARITY_TABS = Object.freeze([
  { id: 'all',      label: 'WSZYSTKIE' },
  { id: 'sets',     label: 'ZESTAWY' },
  { id: 'common',   label: 'ZWYKŁE' },
  { id: 'holo',     label: 'HOLO' },
  { id: 'ex_v',     label: 'V / ex' },
  { id: 'full_art', label: 'FULL ART' },
  { id: 'ultra',    label: 'TAG TEAM' }
]);

const RARITY_RANK = Object.freeze({ common: 0, holo: 1, ex_v: 2, full_art: 3, ultra: 4 });

function escapeHtml(s) {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function fmtNewCardsLabel(n) {
  if (n === 1) return '1 NOWA KARTA!';
  if (n >= 2 && n <= 4) return `${n} NOWE KARTY!`;
  return `${n} NOWYCH KART!`;
}

function holoLayersHtml() {
  return '<div class="pb-holo-foil"></div><div class="pb-holo-grain"></div><div class="pb-holo-prism"></div><div class="pb-holo-glare"></div>';
}

function cardBackFallbackHtml() {
  return `<div class="pb-cb-art"><div class="pb-cb-ring"></div><div class="pb-cb-ball"><div class="pb-cb-ball-top"></div><div class="pb-cb-ball-bot"></div><div class="pb-cb-ball-mid"><span class="pb-cb-ball-btn"></span></div></div><div class="pb-cb-shine"></div></div>`;
}

function cardBackHtml() {
  return `<img class="pb-cb-img" src="${CARD_BACK_IMG}" alt="Karta Pokémon" draggable="false" onerror="this.style.display='none';this.nextElementSibling.style.display='flex';" /><div style="display:none;width:100%;height:100%;">${cardBackFallbackHtml()}</div>`;
}

function getHighestRarityMeta(pulledList) {
  let best = 'common';
  for (const item of pulledList || []) {
    const r = item?.card?.rarity || 'common';
    if ((RARITY_RANK[r] ?? 0) > (RARITY_RANK[best] ?? 0)) best = r;
  }
  return { id: best, rank: RARITY_RANK[best] ?? 0, meta: getPokemonRarityMeta(best) };
}

function buildBinderSparklesHtml() {
  return Array.from({ length: 18 }, (_, i) => {
    const left = (i * 5.6 + (i % 3) * 2.3) % 98;
    const dur = 8 + (i % 5) * 2.1;
    const delay = -((i * 1.4) % 9);
    const size = 9 + (i % 3) * 4;
    return `<span class="pb-bg-spk" style="left:${left.toFixed(1)}%;font-size:${size}px;animation-duration:${dur.toFixed(1)}s;animation-delay:${delay.toFixed(1)}s;">${i % 2 === 0 ? '✦' : '★'}</span>`;
  }).join('');
}

function ensureBinderStyles() {
  const old = document.getElementById('kl-pb-styles');
  if (old) old.remove();
  const s = document.createElement('style'); s.id = 'kl-pb-styles';
  s.textContent = `
    .pb-ov { position:fixed; inset:0; z-index:10040; display:flex; flex-direction:column; color:#fff; background:radial-gradient(circle at 50% 18%, #2e1b6e 0%, #141740 58%, #090d24 100%); overflow:hidden; }
    .pb-bg-fx { position:absolute; inset:0; pointer-events:none; overflow:hidden; z-index:0; }
    .pb-bg-spk { position:absolute; bottom:-24px; color:rgba(196,181,253,.38); text-shadow:0 0 8px rgba(139,92,246,.6); animation:pbRise linear infinite; }
    @keyframes pbRise { 0%{transform:translateY(0) scale(.6);opacity:0} 18%{opacity:.78} 85%{opacity:.45} 100%{transform:translateY(-112vh) scale(1.1);opacity:0} }
    .pb-top { position:relative; z-index:3; flex:0 0 auto; display:flex; align-items:center; justify-content:space-between; gap:8px; padding:max(8px,env(safe-area-inset-top)) max(12px,env(safe-area-inset-right)) 8px max(12px,env(safe-area-inset-left)); background:rgba(12,17,46,.94); border-bottom:2.5px solid #090d1f; }
    .pb-navbtn { appearance:none; width:40px; height:34px; border-radius:9px; border:2px solid #090d1f; background:linear-gradient(180deg,#3b66d4,#1d3b91); box-shadow:0 2.5px 0 #090d1f; display:flex; align-items:center; justify-content:center; cursor:pointer; flex-shrink:0; }
    .pb-title { font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.96rem; text-transform:uppercase; color:#fff; display:inline-flex; align-items:center; gap:6px; white-space:nowrap; }
    .pb-title span { color:#ffe84d; }
    .pb-currow { display:flex; align-items:center; gap:5px; }
    .pb-pill { display:inline-flex; align-items:center; gap:3px; height:28px; padding:0 8px; border-radius:8px; border:2px solid #090d1f; background:#101736; font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.74rem; color:#ffe866; }
    .pb-pill.em { color:#6ee7b7; }
    .pb-pack-btn { appearance:none; display:inline-flex; align-items:center; gap:5px; height:34px; padding:0 11px; border-radius:10px; border:2px solid #090d1f; background:linear-gradient(180deg,#ffe84d,#e88d12); color:#1a1002; font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.76rem; box-shadow:0 2.5px 0 #7c3b04; cursor:pointer; white-space:nowrap; }
    .pb-pack-btn img { height:24px; width:auto; object-fit:contain; }
    .pb-pack-btn:disabled { opacity:.5; cursor:default; }
    .pb-tabs { position:relative; z-index:2; flex:0 0 auto; display:flex; justify-content:center; gap:6px; padding:6px 10px 4px; overflow-x:auto; touch-action:pan-x; }
    .pb-tab { appearance:none; flex-shrink:0; position:relative; border:2px solid #090d1f; border-radius:9px; padding:4px 10px; background:#192154; color:#dce6ff; font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.7rem; cursor:pointer; box-shadow:0 2px 0 #090d1f; white-space:nowrap; }
    .pb-tab.active { background:linear-gradient(180deg,#ffe84d,#f59e0b); color:#090d1f; }
    .pb-tab-dot { display:inline-flex; align-items:center; justify-content:center; min-width:15px; height:15px; margin-left:4px; padding:0 3px; border-radius:999px; background:#22c55e; color:#052e16; font-size:0.58rem; font-weight:900; }
    .pb-body { position:relative; z-index:2; flex:1 1 0%; overflow-y:auto; -webkit-overflow-scrolling:touch; padding:8px max(12px,env(safe-area-inset-right)) max(16px,env(safe-area-inset-bottom)) max(12px,env(safe-area-inset-left)); }
    .pb-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(102px,1fr)); gap:9px; max-width:1060px; margin:0 auto; }
    .pb-slot { appearance:none; position:relative; aspect-ratio:63/88; border-radius:10px; border:2.5px solid #090d1f; background:#111633; padding:0; overflow:hidden; cursor:pointer; box-shadow:0 3.5px 0 #090d1f; }
    .pb-slot:active { transform:scale(0.96); }
    .pb-slot.owned { background:#1e293b; border-color:var(--rar-col,#ffe84d); }
    .pb-slot.rarity-holo { box-shadow:0 0 10px rgba(56,189,248,.48), 0 3.5px 0 #090d1f; }
    .pb-slot.rarity-ex_v { box-shadow:0 0 13px rgba(192,132,252,.62), 0 3.5px 0 #090d1f; }
    .pb-slot.rarity-full_art { box-shadow:0 0 16px rgba(244,114,182,.72), 0 3.5px 0 #090d1f; }
    .pb-slot.rarity-ultra { box-shadow:0 0 18px rgba(255,232,77,.85), 0 0 8px rgba(244,114,182,.65), 0 3.5px 0 #090d1f; animation:pbUltraGlow 2.2s ease-in-out infinite; }
    @keyframes pbUltraGlow { 0%,100%{filter:brightness(1) saturate(1.05)} 50%{filter:brightness(1.16) saturate(1.22)} }
    .pb-slot.rarity-holo::after, .pb-slot.rarity-ex_v::after, .pb-slot.rarity-full_art::after, .pb-slot.rarity-ultra::after { content:''; position:absolute; inset:0; pointer-events:none; mix-blend-mode:screen; z-index:1; background-size:260% 260%; animation:pbSheen 3s linear infinite; }
    .pb-slot.rarity-holo::after { background-image:linear-gradient(118deg, transparent 18%, rgba(255,255,255,.45) 38%, rgba(56,189,248,.42) 48%, rgba(255,106,213,.3) 56%, transparent 74%); }
    .pb-slot.rarity-ex_v::after { background-image:linear-gradient(118deg, transparent 10%, rgba(192,132,252,.55) 32%, rgba(255,255,255,.68) 46%, rgba(56,189,248,.58) 58%, rgba(255,232,77,.42) 70%, transparent 86%); animation-duration:2.5s; }
    .pb-slot.rarity-full_art::after { background-image:linear-gradient(122deg, transparent 6%, rgba(255,106,213,.62) 26%, rgba(255,232,77,.65) 42%, rgba(92,225,255,.68) 56%, rgba(74,222,128,.55) 70%, transparent 88%); animation-duration:2.1s; }
    .pb-slot.rarity-ultra::after { background-image:linear-gradient(125deg, rgba(255,232,77,.48) 0%, rgba(255,106,213,.72) 24%, rgba(255,255,255,.78) 40%, rgba(92,225,255,.72) 56%, rgba(74,222,128,.62) 72%, rgba(255,232,77,.58) 88%, rgba(255,106,213,.45) 100%); animation-duration:1.7s; mix-blend-mode:color-dodge; opacity:.86; }
    .pb-slot.pinned { box-shadow:0 0 0 2.5px #ffe84d, 0 0 18px rgba(255,232,77,.82), 0 3.5px 0 #090d1f; }
    @keyframes pbSheen { 0%{background-position:200% 0} 100%{background-position:-180% 100%} }
    .pb-slot img { width:100%; height:100%; object-fit:cover; display:block; }
    .pb-slot-miss { width:100%; height:100%; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:3px; color:#64748b; padding:5px; text-align:center; font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.58rem; }
    .pb-slot-pin { position:absolute; top:3px; left:3px; z-index:3; background:#090d1f; border-radius:6px; padding:0 3px; font-size:0.6rem; }
    .pb-slot-lbl { position:absolute; left:0; right:0; bottom:0; z-index:3; background:linear-gradient(0deg,rgba(9,13,31,.94),rgba(9,13,31,0)); padding:10px 3px 3px; font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.56rem; color:#fff; text-align:center; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }

    /* ZESTAWY KOLEKCJONERSKIE */
    .pb-sets-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(min(100%, 290px),1fr)); gap:11px; max-width:1060px; margin:0 auto; }
    .pb-set-card { background:linear-gradient(155deg,#1d275c,#0f1538); border:2.5px solid var(--set-col,#ffe84d); border-radius:15px; padding:10px 12px; box-shadow:0 4px 0 #090d1f; display:flex; flex-direction:column; gap:8px; transition:opacity .28s ease; }
    .pb-set-card.ready { box-shadow:0 0 0 2px #ffe84d, 0 0 18px rgba(255,232,77,.45), 0 4px 0 #090d1f; }
    .pb-set-card.done { opacity:.72; border-color:#4ade80; }
    .pb-set-head { display:flex; align-items:center; justify-content:space-between; gap:8px; }
    .pb-set-name { font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.86rem; color:#fff; }
    .pb-set-cnt { font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.72rem; color:#ffe84d; background:#090d1f; padding:2px 8px; border-radius:999px; }
    .pb-set-thumbs { display:flex; gap:5px; flex-wrap:wrap; align-items:center; }
    .pb-set-th { width:40px; aspect-ratio:63/88; border-radius:6px; overflow:hidden; border:2px solid #090d1f; background:#0b1026; display:flex; align-items:center; justify-content:center; font-size:0.76rem; color:#64748b; }
    .pb-set-th.on { border-color:var(--set-col,#ffe84d); }
    .pb-set-th img { width:100%; height:100%; object-fit:cover; display:block; }
    .pb-set-th:not(.on) img { filter:grayscale(1) brightness(.38); opacity:.65; }
    .pb-set-bar { height:8px; border-radius:999px; background:#090d1f; overflow:hidden; }
    .pb-set-fill { height:100%; background:linear-gradient(90deg,var(--set-col,#ffe84d),#ffe84d); }
    .pb-set-foot { display:flex; align-items:center; justify-content:space-between; gap:8px; }
    .pb-set-rw { display:inline-flex; align-items:center; gap:5px; font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.72rem; color:#fde68a; }
    .pb-set-rw img { height:24px; width:auto; object-fit:contain; }
    .pb-set-btn { appearance:none; border:2px solid #090d1f; border-radius:9px; padding:5px 12px; background:linear-gradient(180deg,#5ef27c,#16a335); color:#052e16; font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.7rem; cursor:pointer; box-shadow:0 2.5px 0 #052e16; }

    /* KINOWA SCENA POKÉMON TCG POCKET */
    .pb-insp-bg { position:fixed; inset:0; z-index:10050; overflow:hidden; background:radial-gradient(circle at 50% 50%, var(--pk-glow,#2d1f73) 0%, #0d1030 55%, #040612 100%); display:flex; flex-direction:column; align-items:center; justify-content:center; padding:10px; gap:10px; transition:background .38s ease; }
    .pb-insp-bg.shake { animation:pbShake .36s cubic-bezier(.36,.07,.19,.97); }
    @keyframes pbShake { 0%,100%{transform:translate3d(0,0,0)} 18%{transform:translate3d(-7px,4px,0) rotate(-.5deg)} 38%{transform:translate3d(7px,-5px,0) rotate(.5deg)} 58%{transform:translate3d(-5px,3px,0)} 78%{transform:translate3d(4px,-2px,0)} }
    .pb-rays { position:absolute; left:50%; top:50%; width:170vmax; height:170vmax; transform:translate(-50%,-50%); pointer-events:none; opacity:.28; background:repeating-conic-gradient(from 0deg, var(--pk-ray,#ffe84d) 0deg 7deg, transparent 7deg 20deg); animation:pbSpinRays 24s linear infinite; -webkit-mask-image:radial-gradient(circle, #000 0%, transparent 56%); mask-image:radial-gradient(circle, #000 0%, transparent 56%); }
    @keyframes pbSpinRays { from{transform:translate(-50%,-50%) rotate(0deg)} to{transform:translate(-50%,-50%) rotate(360deg)} }
    .pb-fx-cv { position:absolute; inset:0; width:100%; height:100%; pointer-events:none; z-index:2; }
    .pb-flash { position:absolute; inset:0; background:radial-gradient(circle, #fff 0%, #fff6cf 60%, #fff 100%); opacity:0; pointer-events:none; z-index:22; transition:opacity .32s ease-out; }
    .pb-flash.on { opacity:.96; transition:none; }
    .pb-shock { position:absolute; left:50%; top:50%; width:80px; height:80px; border-radius:50%; border:6px solid var(--pk-ray,#ffe84d); transform:translate(-50%,-50%) scale(.2); opacity:0; pointer-events:none; z-index:18; }
    .pb-shock.go { animation:pbShockOut .58s cubic-bezier(.16,.88,.32,1) forwards; }
    @keyframes pbShockOut { 0%{opacity:1;transform:translate(-50%,-50%) scale(.25);border-width:8px} 100%{opacity:0;transform:translate(-50%,-50%) scale(8.5);border-width:1px} }
    .pb-scene { position:relative; z-index:5; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:9px; width:100%; }

    .pb-pocket-wrap { position:relative; perspective:1000px; display:flex; align-items:center; justify-content:center; }
    .pb-pocket-aura { position:absolute; left:50%; top:46%; width:260px; height:320px; transform:translate(-50%,-50%); border-radius:50%; pointer-events:none; background:radial-gradient(circle, var(--pk-aura,rgba(255,232,77,.42)) 0%, transparent 66%); filter:blur(10px); animation:pbAuraPulse 2s ease-in-out infinite; }
    @keyframes pbAuraPulse { 0%,100%{transform:translate(-50%,-50%) scale(.92);opacity:.7} 50%{transform:translate(-50%,-50%) scale(1.14);opacity:1} }
    .pb-booster { position:relative; width:min(44vw, 178px); aspect-ratio:1/1.62; touch-action:none; cursor:grab; transform-style:preserve-3d; transition:transform 140ms ease-out; filter:drop-shadow(0 18px 26px rgba(0,0,0,.68)); }
    .pb-booster.dropping { animation:pbPackDrop .62s cubic-bezier(.22,1.25,.36,1) both; }
    @keyframes pbPackDrop { 0%{transform:translateY(-68vh) scale(.78,1.18) rotate(-8deg);opacity:0} 65%{transform:translateY(10px) scale(1.07,.92) rotate(2deg);opacity:1} 100%{transform:translateY(0) scale(1) rotate(0);opacity:1} }
    .pb-booster.ejecting .pb-b-body { transform:translateY(96px) scale(.94) rotate(-2deg); opacity:0; transition:transform .42s cubic-bezier(.4,0,.2,1), opacity .36s ease; }
    .pb-b-top, .pb-b-body { position:absolute; left:0; right:0; background-repeat:no-repeat; background-size:100% 100%; }
    .pb-b-top { top:0; height:11%; z-index:4; transform-origin:0% 90%; transition:transform .44s cubic-bezier(.28,.95,.25,1), opacity .4s ease; }
    .pb-b-top.ripped { transform:translate(165px, -110px) rotate(42deg) scale(.86); opacity:0; }
    .pb-b-body { top:10.6%; bottom:0; z-index:2; transition:transform .3s ease, opacity .3s ease; }
    .pb-b-foil { position:absolute; inset:0; z-index:5; pointer-events:none; mix-blend-mode:screen; opacity:.55; background:linear-gradient(115deg, transparent 16%, rgba(255,255,255,.55) 42%, rgba(92,225,255,.38) 54%, rgba(255,232,77,.35) 64%, transparent 82%); background-size:240% 240%; background-position:var(--bx,50%) var(--by,50%); animation:pbSheen 3.2s linear infinite; -webkit-mask-image:var(--pack-mask); mask-image:var(--pack-mask); -webkit-mask-size:100% 100%; mask-size:100% 100%; }
    .pb-cut-zone { position:absolute; top:3.5%; left:-2px; right:-2px; height:15%; z-index:7; display:flex; align-items:center; }
    .pb-seam-glow { position:absolute; left:0; right:0; top:50%; height:10px; transform:translateY(-50%) scaleX(0); transform-origin:left center; border-radius:999px; background:linear-gradient(90deg, #fff 0%, #ffe84d 45%, #fff 82%, #ff9ce6 100%); box-shadow:0 0 22px #ffe84d, 0 0 42px #fff; pointer-events:none; }
    .pb-cut-guide { position:absolute; left:2%; right:2%; top:50%; height:3px; transform:translateY(-50%); background:repeating-linear-gradient(90deg, rgba(255,255,255,.95) 0 8px, transparent 8px 14px); opacity:.85; filter:drop-shadow(0 0 6px #ffe84d); pointer-events:none; animation:pbGuidePulse 1.2s ease-in-out infinite; }
    @keyframes pbGuidePulse { 0%,100%{opacity:.45} 50%{opacity:1} }
    .pb-cut-knob { position:absolute; top:50%; left:2%; width:26px; height:26px; transform:translate(-50%,-50%); border-radius:50%; background:radial-gradient(circle,#fff 0%,#ffe84d 58%,#f59e0b 100%); border:2.5px solid #090d1f; box-shadow:0 0 16px #ffe84d; display:flex; align-items:center; justify-content:center; font-size:0.78rem; color:#090d1f; font-weight:900; pointer-events:none; animation:pbKnobNudge 1.8s ease-in-out infinite; }
    .pb-cut-knob.dragging { animation:none; }
    @keyframes pbKnobNudge { 0%,100%{transform:translate(-50%,-50%) scale(1)} 45%{transform:translate(-30%,-50%) scale(1.12)} }
    .pb-eject-card { position:absolute; left:10%; right:10%; top:18%; bottom:8%; border-radius:10px; background:linear-gradient(155deg,#1e3a8a,#0f172a); border:3px solid var(--pk-ray,#ffe84d); box-shadow:0 0 28px var(--pk-ray,#ffe84d); z-index:1; opacity:0; transform:translateY(14px) scale(.86); transition:transform .48s cubic-bezier(.18,1.3,.32,1), opacity .2s ease; display:flex; align-items:center; justify-content:center; overflow:hidden; }
    .pb-booster.ejecting .pb-eject-card { opacity:1; transform:translateY(-54px) scale(1.06); }
    .pb-fallback-body { width:100%; height:100%; border-radius:0 0 18px 18px; border:3.5px solid #090d1f; background:linear-gradient(155deg,#ffe84d,#7c3aed 48%,#1d4ed8); display:flex; flex-direction:column; align-items:center; justify-content:center; gap:6px; }
    .pb-fallback-top { width:100%; height:100%; border-radius:14px 14px 0 0; border:3.5px solid #090d1f; border-bottom:2px dashed #ffe84d; background:linear-gradient(90deg,#f59e0b,#ffe84d,#f59e0b); }
    .pb-swipe-hint { font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.84rem; color:#ffe84d; text-shadow:0 2px 0 #090d1f; text-align:center; animation:pbHintBob 1.3s ease-in-out infinite; padding:0 12px; }
    @keyframes pbHintBob { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-3px)} }

    .pb-duo-row { display:flex; align-items:center; justify-content:center; gap:clamp(14px, 4vw, 34px); width:100%; max-width:560px; padding:4px 8px; }
    .pb-duo-slot { display:flex; flex-direction:column; align-items:center; gap:6px; }
    .pb-duo-wrap { perspective:1100px; touch-action:none; }
    .pb-duo-card { position:relative; width:min(36vw, 174px); aspect-ratio:63/88; transform-style:preserve-3d; transition:transform .62s cubic-bezier(.2,1.25,.35,1); cursor:pointer; animation:pbCardRise .42s cubic-bezier(.18,1.22,.35,1) both; animation-delay:var(--dl,0ms); }
    @keyframes pbCardRise { 0%{transform:translateY(56px) scale(.78);opacity:0} 100%{transform:translateY(0) scale(1);opacity:1} }
    .pb-duo-card.flipped { transform:rotateY(180deg) scale(1.03); animation:none; }
    .pb-duo-card.tilting { transition:transform 95ms ease-out !important; }
    .pb-face { position:absolute; inset:0; border-radius:13px; overflow:hidden; backface-visibility:hidden; -webkit-backface-visibility:hidden; border:3.5px solid var(--rar-col,#ffe84d); box-shadow:0 0 28px var(--rar-col,#ffe84d), 0 8px 0 #090d1f; }
    .pb-face-back { background:#142878; }
    .pb-face-front { transform:rotateY(180deg); background:#0f172a; --mx:50%; --my:50%; --hx:50%; --hy:50%; }
    .pb-face-front img { width:100%; height:100%; object-fit:cover; display:block; }
    .pb-face-front.revealing img { animation:pbHoloExpose .82s ease-out both; }
    @keyframes pbHoloExpose { 0%{filter:brightness(3.2) saturate(0) contrast(1.4)} 42%{filter:brightness(1.8) saturate(1.5) contrast(1.1)} 100%{filter:brightness(1) saturate(1) contrast(1)} }
    .pb-reveal-sweep { position:absolute; inset:-10%; pointer-events:none; opacity:0; z-index:8; background:linear-gradient(115deg, transparent 20%, rgba(255,255,255,.95) 45%, rgba(92,225,255,.8) 54%, rgba(255,106,213,.75) 62%, transparent 80%); transform:translateX(-120%); mix-blend-mode:screen; }
    .pb-face-front.revealing .pb-reveal-sweep { animation:pbSweepAcross .72s cubic-bezier(.22,.85,.32,1) both; }
    @keyframes pbSweepAcross { 0%{opacity:1;transform:translateX(-115%)} 75%{opacity:.95} 100%{opacity:0;transform:translateX(115%)} }

    .pb-cb-img { width:100%; height:100%; object-fit:cover; display:block; }
    .pb-cb-art { position:relative; width:100%; height:100%; background:radial-gradient(circle at 50% 50%, #3b82f6 0%, #1d4ed8 42%, #0f1f6e 100%); display:flex; align-items:center; justify-content:center; border:6px solid #1d4ed8; box-sizing:border-box; overflow:hidden; }
    .pb-cb-ring { position:absolute; width:128%; aspect-ratio:1/1; border-radius:50%; background:conic-gradient(from 0deg, rgba(255,255,255,.04), rgba(125,211,252,.22), rgba(255,255,255,.04), rgba(125,211,252,.22), rgba(255,255,255,.04)); animation:pbCbSwirl 6s linear infinite; }
    @keyframes pbCbSwirl { from{transform:rotate(0deg)} to{transform:rotate(360deg)} }
    .pb-cb-ball { position:relative; width:64%; aspect-ratio:1/1; border-radius:50%; border:3.5px solid #090d1f; overflow:hidden; box-shadow:0 0 20px rgba(255,232,77,.42), 0 5px 0 rgba(9,13,31,.55); transform:rotate(-16deg); }
    .pb-cb-ball-top { position:absolute; top:0; left:0; right:0; height:50%; background:linear-gradient(155deg,#ff5555,#dc2626 65%,#991b1b); }
    .pb-cb-ball-bot { position:absolute; bottom:0; left:0; right:0; height:50%; background:linear-gradient(155deg,#ffffff,#e2e8f0 70%,#94a3b8); }
    .pb-cb-ball-mid { position:absolute; left:0; right:0; top:50%; height:11%; transform:translateY(-50%); background:#090d1f; display:flex; align-items:center; justify-content:center; }
    .pb-cb-ball-btn { width:34%; aspect-ratio:1/1; border-radius:50%; background:radial-gradient(circle at 35% 30%,#fff,#cbd5e1); border:3.5px solid #090d1f; box-shadow:0 0 10px #ffe84d; }
    .pb-cb-shine { position:absolute; inset:0; background:linear-gradient(120deg, transparent 22%, rgba(255,255,255,.32) 48%, transparent 72%); background-size:220% 220%; animation:pbSheen 3s linear infinite; }
    .pb-duo-lbl { font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.74rem; color:#ffe84d; text-shadow:0 1.5px 0 #090d1f; opacity:0; transition:opacity .3s ease; text-align:center; white-space:nowrap; max-width:176px; overflow:hidden; text-overflow:ellipsis; }
    .pb-duo-lbl.on { opacity:1; }
    .pb-duo-rar { font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.62rem; padding:2px 8px; border-radius:999px; border:2px solid #090d1f; background:var(--rar-col,#ffe84d); color:#090d1f; opacity:0; transition:opacity .3s ease; }
    .pb-duo-rar.on { opacity:1; }

    /* AKRYLOWA GABLOTKA NA 4 ŚRUBY */
    .pb-insp-row { display:flex; align-items:center; justify-content:center; gap:22px; flex-wrap:wrap; position:relative; z-index:4; }
    .pb-holo-wrap { perspective:960px; touch-action:none; padding:4px; }
    .pb-acrylic-case { position:relative; padding:18px; border-radius:20px; background:linear-gradient(145deg, rgba(255,255,255,.28) 0%, rgba(186,230,253,.10) 42%, rgba(255,255,255,.04) 68%, rgba(186,230,253,.22) 100%); border:2.5px solid rgba(255,255,255,.52); box-shadow:0 20px 44px rgba(0,0,0,.68), inset 0 1px 0 rgba(255,255,255,.8), inset 0 0 18px rgba(186,230,253,.18); transform-style:preserve-3d; transition:transform 100ms ease-out, box-shadow 120ms ease-out; backdrop-filter:blur(3px); }
    .pb-acrylic-case.idle { animation:pbAutoTilt 4.4s ease-in-out infinite; }
    @keyframes pbAutoTilt { 0%,100%{transform:rotateX(3deg) rotateY(-6deg)} 50%{transform:rotateX(-3deg) rotateY(6deg)} }
    .pb-acrylic-glass { position:absolute; inset:0; border-radius:20px; pointer-events:none; background:linear-gradient(125deg, rgba(255,255,255,.32) 0%, rgba(255,255,255,.06) 24%, transparent 40%, transparent 72%, rgba(255,255,255,.16) 100%); z-index:10; }
    .pb-screw { position:absolute; width:14px; height:14px; border-radius:50%; background:radial-gradient(circle at 32% 30%, #f8fafc 0%, #94a3b8 55%, #334155 100%); border:1.5px solid #1e293b; box-shadow:0 2px 4px rgba(0,0,0,.55), inset 0 1px 1px #fff; z-index:12; }
    .pb-screw::after { content:''; position:absolute; left:22%; right:22%; top:50%; height:1.5px; background:rgba(15,23,42,.55); transform:translateY(-50%) rotate(var(--sa,35deg)); }
    .pb-screw.tl { top:6px; left:6px; --sa:28deg; }
    .pb-screw.tr { top:6px; right:6px; --sa:-42deg; }
    .pb-screw.bl { bottom:6px; left:6px; --sa:65deg; }
    .pb-screw.br { bottom:6px; right:6px; --sa:-18deg; }

    .pb-holo-card { position:relative; width:min(46vw, 198px); aspect-ratio:63/88; border-radius:12px; overflow:hidden; border:3px solid var(--rar-col,#ffe84d); box-shadow:0 6px 18px rgba(0,0,0,.52), 0 0 22px var(--rar-col,#ffe84d); background:#0f172a; --mx:50%; --my:50%; --hx:50%; --hy:50%; }
    .pb-holo-card img { width:100%; height:100%; object-fit:cover; display:block; }
    .pb-holo-foil, .pb-holo-grain, .pb-holo-prism, .pb-holo-glare { position:absolute; inset:-4%; pointer-events:none; border-radius:inherit; }
    .pb-holo-foil { mix-blend-mode:color-dodge; opacity:0; transition:opacity .18s ease; }
    .pb-holo-grain { mix-blend-mode:overlay; opacity:0; background-image:repeating-radial-gradient(circle at var(--mx,50%) var(--my,50%), rgba(255,255,255,.52) 0 1px, rgba(0,0,0,0) 1px 3.5px), radial-gradient(circle at 18% 24%, #fff 0 1px, transparent 2px), radial-gradient(circle at 72% 38%, #ffe84d 0 1.2px, transparent 2.2px), radial-gradient(circle at 46% 68%, #ff6ad5 0 1.1px, transparent 2.2px), radial-gradient(circle at 82% 82%, #5ce1ff 0 1.1px, transparent 2.2px); background-size:100% 100%, 26px 26px, 31px 31px, 29px 29px, 23px 23px; transition:opacity .18s ease; }
    .pb-holo-prism { mix-blend-mode:screen; opacity:0; transition:opacity .18s ease; }
    .pb-holo-glare { mix-blend-mode:screen; opacity:0; transition:opacity .16s ease; }

    .rarity-common .pb-holo-glare { background:radial-gradient(circle at var(--mx,50%) var(--my,50%), rgba(255,255,255,.32), transparent 58%); }
    .tilting .rarity-common .pb-holo-glare { opacity:.75; }
    .rarity-holo .pb-holo-foil { opacity:.52; background-image:repeating-linear-gradient(120deg, rgba(255,80,180,0) 0%, rgba(255,80,180,.55) 10%, rgba(255,232,77,.58) 20%, rgba(74,222,128,.55) 30%, rgba(56,189,248,.65) 40%, rgba(192,132,252,.55) 50%, rgba(255,80,180,0) 60%); background-size:260% 260%; background-position:var(--hx,50%) var(--hy,50%); animation:pbFoilDrift 3.8s ease-in-out infinite; }
    .rarity-holo .pb-holo-prism { opacity:.28; background-image:radial-gradient(circle at 22% 28%, rgba(255,255,255,.9) 0 1.4px, transparent 2.4px), radial-gradient(circle at 76% 42%, rgba(125,211,252,.9) 0 1.8px, transparent 2.8px), radial-gradient(circle at 48% 78%, rgba(255,232,77,.9) 0 1.6px, transparent 2.6px); background-size:74px 74px; }
    .rarity-holo .pb-holo-glare { background:radial-gradient(circle at var(--mx,50%) var(--my,50%), rgba(255,255,255,.82), rgba(56,189,248,.48) 28%, transparent 64%); }
    .rarity-ex_v .pb-holo-foil { opacity:.72; background-image:repeating-linear-gradient(122deg, rgba(192,132,252,.65) 0%, rgba(56,189,248,.78) 14%, rgba(255,255,255,.72) 24%, rgba(255,106,213,.75) 36%, rgba(255,232,77,.65) 48%, rgba(192,132,252,.65) 60%); background-size:280% 280%; background-position:var(--hx,50%) var(--hy,50%); animation:pbFoilDrift 2.9s ease-in-out infinite; }
    .rarity-ex_v .pb-holo-grain { opacity:.42; }
    .rarity-ex_v .pb-holo-prism { opacity:.42; background-image:repeating-linear-gradient(-45deg, rgba(255,255,255,.26) 0 2px, transparent 2px 10px); }
    .rarity-ex_v .pb-holo-glare { background:radial-gradient(circle at var(--mx,50%) var(--my,50%), rgba(255,255,255,.94), rgba(192,132,252,.62) 26%, rgba(56,189,248,.48) 48%, transparent 74%); }
    .rarity-full_art .pb-holo-foil { opacity:.82; background-image:conic-gradient(from 0deg at var(--mx,50%) var(--my,50%), #ff6ad5, #ffe84d, #4ade80, #5ce1ff, #c084fc, #ff6ad5); filter:saturate(1.35) brightness(1.05); }
    .rarity-full_art .pb-holo-grain { opacity:.58; }
    .rarity-full_art .pb-holo-prism { opacity:.5; background-image:repeating-linear-gradient(128deg, transparent 0 10px, rgba(255,255,255,.32) 10px 14px, transparent 14px 26px); background-size:200% 200%; animation:pbFoilDrift 2.4s linear infinite; }
    .rarity-full_art .pb-holo-glare { background:radial-gradient(circle at var(--mx,50%) var(--my,50%), rgba(255,255,255,.96), rgba(255,106,213,.55) 28%, rgba(255,232,77,.4) 50%, transparent 76%); }
    .rarity-ultra .pb-holo-foil { opacity:.92; background-image:conic-gradient(from 35deg at var(--mx,50%) var(--my,50%), #ffe84d, #ff54b0, #c084fc, #38bdf8, #4ade80, #ffe84d); filter:saturate(1.45) contrast(1.08); }
    .rarity-ultra .pb-holo-grain { opacity:.74; }
    .rarity-ultra .pb-holo-prism { opacity:.62; background-image:repeating-linear-gradient(120deg, rgba(255,232,77,.55) 0 3px, transparent 3px 12px, rgba(255,255,255,.45) 12px 15px, transparent 15px 24px); background-size:220% 220%; animation:pbFoilDrift 1.9s linear infinite; }
    .rarity-ultra .pb-holo-glare { background:radial-gradient(circle at var(--mx,50%) var(--my,50%), rgba(255,255,255,1), rgba(255,232,77,.72) 26%, rgba(255,106,213,.48) 52%, transparent 78%); }

    .pb-acrylic-case.tilting .pb-holo-foil, .pb-face-front.tilting .pb-holo-foil { animation:none !important; opacity:.95 !important; }
    .pb-acrylic-case.tilting .pb-holo-grain, .pb-face-front.tilting .pb-holo-grain { opacity:.86 !important; }
    .pb-acrylic-case.tilting .pb-holo-prism, .pb-face-front.tilting .pb-holo-prism { opacity:.76 !important; }
    .pb-acrylic-case.tilting .pb-holo-glare, .pb-face-front.tilting .pb-holo-glare { opacity:.95 !important; }
    .pb-acrylic-case.idle .pb-holo-glare { opacity:.42; animation:pbGlareSweep 3.4s ease-in-out infinite; }
    .pb-acrylic-case.idle .rarity-common .pb-holo-glare { opacity:0 !important; animation:none !important; }
    @keyframes pbFoilDrift { 0%{background-position:0% 0%} 50%{background-position:100% 100%} 100%{background-position:0% 0%} }
    @keyframes pbGlareSweep { 0%{opacity:.18;transform:translate(-18%,-12%)} 50%{opacity:.58;transform:translate(18%,12%)} 100%{opacity:.18;transform:translate(-18%,-12%)} }
    .pb-insp-info { max-width:265px; display:flex; flex-direction:column; gap:8px; color:#fff; }
    .pb-insp-btn { appearance:none; border:2.5px solid #090d1f; border-radius:11px; padding:9px 20px; font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.88rem; cursor:pointer; background:linear-gradient(180deg,#3b66d4,#1d3b91); color:#fff; box-shadow:0 3.5px 0 #090d1f; }
    .pb-insp-btn.gold { background:linear-gradient(180deg,#ffe84d,#e88d12); color:#1a1002; box-shadow:0 3.5px 0 #7c3b04; }
    .pb-face-front.rarity-common .pb-holo-foil, .pb-face-front.rarity-common .pb-holo-grain, .pb-face-front.rarity-common .pb-holo-prism { display:none; }
    @media (max-width: 580px) { .pb-title-txt { display:none; } }
    @media (max-height: 430px) {
      .pb-grid { grid-template-columns:repeat(auto-fill,minmax(84px,1fr)); gap:6px; }
      .pb-acrylic-case { padding:14px; }
      .pb-holo-card { width:158px; }
      .pb-booster { width:146px; }
      .pb-duo-card { width:min(34vw, 148px); }
    }
    @media (prefers-reduced-motion: reduce) {
      .pb-bg-spk, .pb-slot::after, .pb-rays, .pb-acrylic-case.idle, .pb-holo-foil, .pb-holo-prism, .pb-holo-glare, .pb-swipe-hint, .pb-slot.rarity-ultra, .pb-b-foil, .pb-pocket-aura, .pb-cut-guide, .pb-cut-knob, .pb-cb-ring, .pb-cb-shine { animation:none !important; }
    }
  `;
  document.head.appendChild(s);
}

function attachAcrylicTilt(wrap, caseEl, cardEl, rarity) {
  const isCommon = rarity === 'common';
  caseEl.classList.add('idle');
  const setTilt = (cx, cy) => {
    const r = caseEl.getBoundingClientRect();
    const px = Math.max(0, Math.min(1, (cx - r.left) / Math.max(1, r.width)));
    const py = Math.max(0, Math.min(1, (cy - r.top) / Math.max(1, r.height)));
    const rx = ((0.5 - py) * 30).toFixed(1);
    const ry = ((px - 0.5) * 34).toFixed(1);
    const shX = ((0.5 - px) * 28).toFixed(1);
    const shY = ((0.5 - py) * 24).toFixed(1);
    caseEl.classList.remove('idle'); caseEl.classList.add('tilting');
    caseEl.style.transform = `rotateX(${rx}deg) rotateY(${ry}deg) scale(1.05)`;
    caseEl.style.boxShadow = `${shX}px ${shY}px 42px rgba(0,0,0,.72), 0 0 ${isCommon ? 18 : 34}px var(--rar-col,#ffe84d), inset 0 1px 0 rgba(255,255,255,.85)`;
    cardEl.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
    cardEl.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);
    cardEl.style.setProperty('--hx', `${(100 - px * 100).toFixed(1)}%`);
    cardEl.style.setProperty('--hy', `${(100 - py * 100).toFixed(1)}%`);
  };
  const reset = () => {
    caseEl.classList.remove('tilting'); caseEl.classList.add('idle');
    caseEl.style.transform = ''; caseEl.style.boxShadow = '';
    cardEl.style.setProperty('--mx', '50%'); cardEl.style.setProperty('--my', '50%');
    cardEl.style.setProperty('--hx', '50%'); cardEl.style.setProperty('--hy', '50%');
  };
  wrap.addEventListener('pointermove', (e) => setTilt(e.clientX, e.clientY));
  wrap.addEventListener('pointerdown', (e) => setTilt(e.clientX, e.clientY));
  wrap.addEventListener('pointerup', reset);
  wrap.addEventListener('pointercancel', reset);
  wrap.addEventListener('pointerleave', reset);
}

function attachDuoTilt(cardEl, faceFront, rarity) {
  const setTilt = (cx, cy) => {
    const r = cardEl.getBoundingClientRect();
    const px = Math.max(0, Math.min(1, (cx - r.left) / Math.max(1, r.width)));
    const py = Math.max(0, Math.min(1, (cy - r.top) / Math.max(1, r.height)));
    cardEl.classList.add('tilting'); faceFront.classList.add('tilting');
    cardEl.style.transform = `rotateY(${(180 + (px - 0.5) * 32).toFixed(1)}deg) rotateX(${((0.5 - py) * 26).toFixed(1)}deg) scale(1.06)`;
    faceFront.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
    faceFront.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);
    faceFront.style.setProperty('--hx', `${(100 - px * 100).toFixed(1)}%`);
    faceFront.style.setProperty('--hy', `${(100 - py * 100).toFixed(1)}%`);
  };
  const reset = () => {
    cardEl.classList.remove('tilting'); faceFront.classList.remove('tilting');
    cardEl.style.transform = '';
    if (rarity !== 'common') { faceFront.style.setProperty('--mx', '50%'); faceFront.style.setProperty('--my', '50%'); }
  };
  cardEl.addEventListener('pointermove', (e) => { if (cardEl.classList.contains('flipped')) setTilt(e.clientX, e.clientY); });
  cardEl.addEventListener('pointerup', reset);
  cardEl.addEventListener('pointercancel', reset);
  cardEl.addEventListener('pointerleave', reset);
}

function createParticleCanvas(parent) {
  const cv = document.createElement('canvas'); cv.className = 'pb-fx-cv'; parent.appendChild(cv);
  const ctx = cv.getContext('2d');
  const parts = [];
  let raf = 0; let stopped = false; let prev = performance.now();
  const resize = () => { cv.width = window.innerWidth || 800; cv.height = window.innerHeight || 400; };
  resize(); window.addEventListener('resize', resize, { passive: true });
  const loop = (now) => {
    if (stopped) return; raf = requestAnimationFrame(loop);
    const dt = Math.min(0.04, Math.max(0.001, (now - prev) / 1000)); prev = now;
    ctx.clearRect(0, 0, cv.width, cv.height);
    for (let i = parts.length - 1; i >= 0; i -= 1) {
      const p = parts[i]; p.life -= dt; if (p.life <= 0) { parts.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt; p.rot += p.vr * dt;
      ctx.save(); ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = p.col;
      if (p.shape === 'rect') ctx.fillRect(-p.r, -p.r * 0.45, p.r * 2, p.r * 0.9);
      else if (p.shape === 'star') {
        ctx.beginPath();
        for (let k = 0; k < 8; k += 1) {
          const rr = k % 2 === 0 ? p.r * 1.4 : p.r * 0.55;
          const a = (k * Math.PI) / 4;
          if (k === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
          else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
        }
        ctx.closePath(); ctx.fill();
      } else { ctx.beginPath(); ctx.arc(0, 0, p.r, 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
    }
  };
  raf = requestAnimationFrame(loop);
  return {
    burst(count, cols, power = 320, cx = cv.width / 2, cy = cv.height / 2, g = 340) {
      for (let i = 0; i < count; i += 1) {
        const a = Math.random() * Math.PI * 2;
        const sp = power * (0.32 + Math.random() * 0.88);
        parts.push({ x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 90, g, r: 4 + Math.random() * 5, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 12, life: 0.9 + Math.random() * 0.7, max: 1.5, col: cols[i % cols.length], shape: i % 3 === 0 ? 'star' : (i % 3 === 1 ? 'rect' : 'dot') });
      }
    },
    destroy() { stopped = true; cancelAnimationFrame(raf); window.removeEventListener('resize', resize); }
  };
}

function renderCardImgOrFb(card) {
  const tp = TYPE_BADGE_MAP[card.type] || TYPE_BADGE_MAP.normal;
  return `<img src="${escapeHtml(card.img)}" alt="${escapeHtml(card.name)}" loading="lazy" onerror="this.style.display='none';this.nextElementSibling.style.display='flex';" /><div class="pb-slot-miss" style="display:none;color:${tp.col};"><span style="font-size:1.6rem;">${tp.ico}</span><span>${escapeHtml(card.name)}</span></div>`;
}

export function openPokemonPackModal({ consumeInventory = true, onDone = null } = {}) {
  ensureBinderStyles();
  const res = openOnePokemonPack({ consumeInventory });
  if (!res.ok) return false;
  if (isCloudConfigured()) syncPetState().catch(() => {});

  const best = getHighestRarityMeta(res.pulled);
  const bg = document.createElement('div'); bg.className = 'pb-insp-bg';
  bg.style.setProperty('--pk-ray', best.rank >= 3 ? '#ffe84d' : (best.rank >= 2 ? '#c084fc' : '#5ce1ff'));
  bg.style.setProperty('--pk-glow', best.rank >= 3 ? '#7c2d9c' : (best.rank >= 2 ? '#4c1d95' : '#1e3a8a'));
  bg.style.setProperty('--pk-aura', best.meta.col + '88');
  bg.innerHTML = `<div class="pb-rays"></div><div class="pb-shock" id="pb-shock"></div><div class="pb-flash" id="pb-flash"></div><div class="pb-scene" id="pb-scene"></div>`;
  document.body.appendChild(bg);

  const fx = createParticleCanvas(bg);
  const flashEl = bg.querySelector('#pb-flash');
  const shockEl = bg.querySelector('#pb-shock');
  const sceneEl = bg.querySelector('#pb-scene');
  let cleanupListeners = null; let closed = false;

  const doFlash = () => { flashEl.classList.add('on'); window.setTimeout(() => flashEl.classList.remove('on'), 60); };
  const doShock = (col) => { if (col) bg.style.setProperty('--pk-ray', col); shockEl.classList.remove('go'); void shockEl.offsetWidth; shockEl.classList.add('go'); };
  const doShake = () => { bg.classList.remove('shake'); void bg.offsetWidth; bg.classList.add('shake'); };
  const closeAll = () => { if (closed) return; closed = true; cleanupListeners?.(); cleanupListeners = null; fx.destroy(); bg.remove(); onDone?.(); };

  if (res.jackpot) {
    hapticChest(); doFlash(); doShock('#ffe84d');
    fx.burst(75, ['#ffe84d', '#5ce1ff', '#ff6ad5', '#4ade80'], 420);
    sceneEl.innerHTML = `<div class="pb-title" style="font-size:1.3rem;">👑 PEŁNY KLASER 120/120!</div><div style="font-size:0.9rem;color:#fde68a;font-weight:800;">Jackpot: +250 🪙 &bull; +120 ⚡!</div><button type="button" class="pb-insp-btn gold" id="pb-jp-ok">SUPER!</button>`;
    sceneEl.querySelector('#pb-jp-ok')?.addEventListener('click', () => { hapticTap(); closeAll(); });
    return true;
  }

  function renderSealed() {
    let tearPct = 0; let mode = null; let startX = 0; let taps = 0; let ripped = false;
    sceneEl.innerHTML = `
      <div class="pb-pocket-wrap">
        <div class="pb-pocket-aura"></div>
        <div class="pb-booster dropping" id="pb-booster">
          <div class="pb-eject-card">${cardBackHtml()}</div>
          <div class="pb-b-top" id="pb-b-top"><div class="pb-fallback-top"></div></div>
          <div class="pb-b-body" id="pb-b-body"><div class="pb-fallback-body">${brawlIcon('pokecard', 66)}<span style="font-family:var(--sc-font,system-ui);font-weight:800;font-size:0.78rem;">${fmtNewCardsLabel(res.pulled.length)}</span></div></div>
          <div class="pb-b-foil" id="pb-b-foil" style="display:none;"></div>
          <div class="pb-cut-zone" id="pb-cut-zone">
            <div class="pb-cut-guide" id="pb-cut-guide"></div>
            <div class="pb-seam-glow" id="pb-seam-glow"></div>
            <div class="pb-cut-knob" id="pb-cut-knob">▶</div>
          </div>
        </div>
      </div>
      <div class="pb-swipe-hint">${best.rank >= 3 ? '✨ COŚ WYJĄTKOWEGO LŚNI W ŚRODKU! PRZECIĄGNIJ ▶' : '✂️ PRZECIĄGNIJ PO LINII U GÓRY (lub stuknij 3×)!'}</div>`;

    const boosterEl = sceneEl.querySelector('#pb-booster');
    const topEl = sceneEl.querySelector('#pb-b-top');
    const bodyEl = sceneEl.querySelector('#pb-b-body');
    const foilEl = sceneEl.querySelector('#pb-b-foil');
    const seamGlow = sceneEl.querySelector('#pb-seam-glow');
    const guideEl = sceneEl.querySelector('#pb-cut-guide');
    const knobEl = sceneEl.querySelector('#pb-cut-knob');
    const cutZone = sceneEl.querySelector('#pb-cut-zone');

    loadBoosterSplit(0.11).then((sp) => {
      if (closed || !sp || !boosterEl.isConnected) return;
      boosterEl.style.aspectRatio = `${sp.w} / ${sp.h}`;
      topEl.innerHTML = ''; bodyEl.innerHTML = '';
      topEl.style.height = `${(sp.topPct + 0.6).toFixed(2)}%`;
      bodyEl.style.top = `${sp.topPct.toFixed(2)}%`;
      topEl.style.backgroundImage = `url("${sp.topUrl}")`;
      bodyEl.style.backgroundImage = `url("${sp.bodyUrl}")`;
      foilEl.style.setProperty('--pack-mask', `url("${sp.fullUrl}")`);
      foilEl.style.display = 'block';
    });

    const teaserTimer = best.rank >= 2
      ? window.setInterval(() => {
          if (closed || ripped || !boosterEl.isConnected) { window.clearInterval(teaserTimer); return; }
          const r = boosterEl.getBoundingClientRect();
          fx.burst(best.rank >= 4 ? 5 : 3, [best.meta.col, '#ffffff', '#ffe84d'], 150, r.left + r.width * (0.2 + Math.random() * 0.6), r.top + r.height * 0.11, 80);
        }, 520)
      : null;

    const triggerRip = () => {
      if (ripped || closed) return; ripped = true;
      if (teaserTimer) window.clearInterval(teaserTimer);
      cleanupListeners?.(); cleanupListeners = null;
      seamGlow.style.transform = 'translateY(-50%) scaleX(1)';
      guideEl.style.opacity = '0'; knobEl.style.opacity = '0';
      topEl.classList.add('ripped');
      hapticChest(); doFlash(); doShock(best.meta.col); doShake();
      const r = boosterEl.getBoundingClientRect();
      fx.burst(best.rank >= 3 ? 110 : 75, ['#ffe84d', '#ffffff', '#ff6ad5', '#5ce1ff', best.meta.col], 460, r.left + r.width / 2, r.top + r.height * 0.12);
      window.setTimeout(() => {
        if (closed) return;
        boosterEl.classList.add('ejecting'); hapticDropUpgrade();
        window.setTimeout(() => { if (!closed) renderDuoReveal(); }, 420);
      }, 280);
    };

    const setTearProgress = (pct, clientX, clientY) => {
      tearPct = Math.max(tearPct, Math.max(0, Math.min(1, pct)));
      seamGlow.style.transform = `translateY(-50%) scaleX(${tearPct.toFixed(3)})`;
      knobEl.style.left = `${(2 + tearPct * 96).toFixed(1)}%`;
      topEl.style.transform = `translate(${(tearPct * 18).toFixed(1)}px, ${(-tearPct * 14).toFixed(1)}px) rotate(${(tearPct * 12).toFixed(1)}deg)`;
      if (clientX !== undefined && Math.random() < 0.65) fx.burst(4, ['#ffe84d', '#fff', best.meta.col], 160, clientX, clientY, 140);
      if (tearPct >= 0.84) triggerRip();
    };

    const onUp = () => { mode = null; knobEl.classList.remove('dragging'); if (!ripped) boosterEl.style.transform = ''; };
    window.addEventListener('pointerup', onUp); window.addEventListener('pointercancel', onUp);
    cleanupListeners = () => { if (teaserTimer) window.clearInterval(teaserTimer); window.removeEventListener('pointerup', onUp); window.removeEventListener('pointercancel', onUp); };

    cutZone.addEventListener('pointerdown', (e) => {
      e.stopPropagation(); if (ripped) return;
      mode = 'tear'; startX = e.clientX; knobEl.classList.add('dragging');
      try { cutZone.setPointerCapture?.(e.pointerId); } catch { /* ok */ }
      hapticDropUpgrade();
      const r = cutZone.getBoundingClientRect();
      setTearProgress(Math.max(0.08, (e.clientX - r.left) / Math.max(1, r.width)), e.clientX, e.clientY);
    });
    cutZone.addEventListener('pointermove', (e) => {
      if (mode !== 'tear' || ripped) return;
      const r = cutZone.getBoundingClientRect();
      setTearProgress(Math.max((e.clientX - startX) / Math.max(1, r.width * 0.78), (e.clientX - r.left) / Math.max(1, r.width)), e.clientX, e.clientY);
    });
    boosterEl.addEventListener('pointerdown', (e) => {
      if (ripped || mode === 'tear') return;
      mode = 'tilt'; taps += 1; boosterEl.classList.remove('dropping'); hapticDropUpgrade();
      fx.burst(12, ['#ffe84d', '#fff'], 180, e.clientX, e.clientY);
      if (taps >= 3) triggerRip(); else setTearProgress(taps / 3, e.clientX, e.clientY);
    });
    boosterEl.addEventListener('pointermove', (e) => {
      if (ripped || mode === 'tear') return;
      const r = boosterEl.getBoundingClientRect();
      const px = Math.max(0, Math.min(1, (e.clientX - r.left) / Math.max(1, r.width)));
      const py = Math.max(0, Math.min(1, (e.clientY - r.top) / Math.max(1, r.height)));
      boosterEl.style.transform = `rotateX(${((0.5 - py) * 20).toFixed(1)}deg) rotateY(${((px - 0.5) * 26).toFixed(1)}deg) scale(1.03)`;
      foilEl.style.setProperty('--bx', `${(px * 100).toFixed(1)}%`); foilEl.style.setProperty('--by', `${(py * 100).toFixed(1)}%`);
    });
  }

  function renderDuoReveal() {
    const flipped = new Set();
    bg.style.setProperty('--pk-glow', '#2d1f73'); bg.style.setProperty('--pk-ray', best.meta.col);

    sceneEl.innerHTML = `
      <div class="pb-swipe-hint" id="pb-duo-hint">✨ STUKNIJ W KARTY, ABY JE ODKRYĆ! (0/${res.pulled.length})</div>
      <div class="pb-duo-row">
        ${res.pulled.map((p, i) => {
          const rarLbl = p.card.rarity === 'ultra' ? 'TAG TEAM GX!' : p.rarityMeta.label;
          return `<div class="pb-duo-slot" style="--rar-col:${p.rarityMeta.col};">
            <span class="pb-duo-rar" id="pb-drar-${i}">${rarLbl}</span>
            <div class="pb-duo-wrap">
              <div class="pb-duo-card" id="pb-dcard-${i}" style="--dl:${i * 110}ms;">
                <div class="pb-face pb-face-back">${cardBackHtml()}</div>
                <div class="pb-face pb-face-front rarity-${p.card.rarity}" id="pb-dfront-${i}">
                  ${renderCardImgOrFb(p.card)}${holoLayersHtml()}<div class="pb-reveal-sweep"></div>
                </div>
              </div>
            </div>
            <span class="pb-duo-lbl" id="pb-dlbl-${i}">${escapeHtml(p.card.name)}</span>
          </div>`;
        }).join('')}
      </div>
      <button type="button" class="pb-insp-btn gold" id="pb-duo-done" style="opacity:0;pointer-events:none;transition:opacity .3s ease;">SUPER! DALEJ</button>`;

    const hintEl = sceneEl.querySelector('#pb-duo-hint');
    const doneBtn = sceneEl.querySelector('#pb-duo-done');
    doneBtn?.addEventListener('click', () => { hapticTap(); closeAll(); });

    res.pulled.forEach((p, i) => {
      const cardEl = sceneEl.querySelector(`#pb-dcard-${i}`);
      const frontEl = sceneEl.querySelector(`#pb-dfront-${i}`);
      const rarEl = sceneEl.querySelector(`#pb-drar-${i}`);
      const lblEl = sceneEl.querySelector(`#pb-dlbl-${i}`);
      if (!cardEl || !frontEl) return;
      attachDuoTilt(cardEl, frontEl, p.card.rarity);

      cardEl.addEventListener('click', () => {
        if (flipped.has(i)) return;
        flipped.add(i);
        const r = cardEl.getBoundingClientRect();
        cardEl.classList.add('flipped'); frontEl.classList.add('revealing');
        rarEl?.classList.add('on'); lblEl?.classList.add('on');
        bg.style.setProperty('--pk-glow', p.rarityMeta.col + '55'); bg.style.setProperty('--pk-ray', p.rarityMeta.col);

        const isMega = p.card.rarity === 'ultra' || p.card.rarity === 'full_art';
        if (isMega) { hapticChest(); doFlash(); doShock(p.rarityMeta.col); doShake(); fx.burst(105, ['#ffe84d', '#ff6ad5', '#5ce1ff', '#4ade80', '#fff'], 460, r.left + r.width / 2, r.top + r.height / 2); }
        else if (p.card.rarity === 'ex_v') { hapticChest(); doShock(p.rarityMeta.col); doShake(); fx.burst(60, ['#c084fc', '#ffe84d', '#5ce1ff', '#fff'], 370, r.left + r.width / 2, r.top + r.height / 2); }
        else { hapticPou(); fx.burst(34, [p.rarityMeta.col, '#fff'], 270, r.left + r.width / 2, r.top + r.height / 2); }

        if (flipped.size >= res.pulled.length) {
          hintEl.textContent = '✨ Przesuwaj palcem po kartach, żeby zobaczyć 3D Holo!';
          doneBtn.style.opacity = '1'; doneBtn.style.pointerEvents = 'auto';
        } else {
          hintEl.textContent = `✨ STUKNIJ DRUGĄ KARTĘ! (${flipped.size}/${res.pulled.length})`;
        }
      });
    });
  }

  renderSealed();
  return true;
}

export function openPokemonBinder({ onChanged = null, onClose = null } = {}) {
  ensureBinderStyles();
  pauseAllThreeViewports();

  let filter = 'all';
  const overlay = document.createElement('div'); overlay.className = 'pb-ov';
  document.body.appendChild(overlay);
  const spriteUrls = {};
  let closed = false;

  const hydrateSprites = () => {
    Object.keys(RAW_SP_PATHS).forEach((key) => {
      if (spriteUrls[key]) {
        overlay.querySelectorAll(`img[data-pb-sp="${key}"]`).forEach((el) => { el.src = spriteUrls[key]; });
        return;
      }
      loadCleanUiSprite(key, 260).then((sp) => {
        if (closed || !sp?.url) return;
        spriteUrls[key] = sp.url;
        overlay.querySelectorAll(`img[data-pb-sp="${key}"]`).forEach((el) => { el.src = sp.url; });
      });
    });
  };

  const finishClose = () => { closed = true; overlay.remove(); resumeAllThreeViewports(); onClose?.(); };

  function openInspector(card, isPinned) {
    hapticTap();
    const rar = getPokemonRarityMeta(card.rarity);
    const tp = TYPE_BADGE_MAP[card.type] || TYPE_BADGE_MAP.normal;
    const rarText = card.rarity === 'ultra' ? 'TAG TEAM GX • GOLD' : rar.label;
    const bg = document.createElement('div'); bg.className = 'pb-insp-bg';
    bg.style.setProperty('--pk-ray', rar.col);
    bg.innerHTML = `<div class="pb-rays"></div><div class="pb-insp-row">
      <div class="pb-holo-wrap" id="pb-holo-wrap">
        <div class="pb-acrylic-case" id="pb-case" style="--rar-col:${rar.col};">
          <span class="pb-screw tl"></span><span class="pb-screw tr"></span>
          <span class="pb-screw bl"></span><span class="pb-screw br"></span>
          <div class="pb-holo-card rarity-${card.rarity}" id="pb-holo-card" style="--rar-col:${rar.col};">
            ${renderCardImgOrFb(card)}
            ${holoLayersHtml()}
          </div>
          <div class="pb-acrylic-glass"></div>
        </div>
      </div>
      <div class="pb-insp-info">
        <div style="font-family:var(--sc-font,system-ui);font-weight:800;font-size:0.74rem;color:${rar.col};">${rarText} &bull; ${escapeHtml(card.seriesLabel)}</div>
        <div style="font-family:var(--sc-font,system-ui);font-weight:800;font-size:1.3rem;">${escapeHtml(card.name)}</div>
        <div style="font-size:0.84rem;color:#cbd5e1;">${tp.ico} Typ: ${tp.label} &bull; <b>W gablotce ✓</b></div>
        <div style="font-size:0.74rem;color:#93c5fd;">✨ Przechylaj gablotkę palcem, żeby zobaczyć 3D Holo i brokat!</div>
        <button type="button" class="pb-insp-btn ${isPinned ? '' : 'gold'}" id="pb-pin-btn">${isPinned ? '✓ PRZYPIĘTA W PROFILU' : '📌 PRZYPNIJ W PROFILU'}</button>
        <button type="button" class="pb-insp-btn" id="pb-insp-close">ZAMKNIJ</button>
      </div>
    </div>`;
    document.body.appendChild(bg);
    attachAcrylicTilt(bg.querySelector('#pb-holo-wrap'), bg.querySelector('#pb-case'), bg.querySelector('#pb-holo-card'), card.rarity);
    bg.querySelector('#pb-pin-btn')?.addEventListener('click', () => {
      hapticChest(); pinPokemonCard(isPinned ? null : card.id);
      if (isCloudConfigured()) syncPetState().catch(() => {});
      onChanged?.(); bg.remove(); render();
    });
    bg.querySelector('#pb-insp-close')?.addEventListener('click', () => { hapticTap(); bg.remove(); });
  }

  function renderSetRewardIcon(rw) {
    if (rw.kind === 'pack') return `<img data-pb-sp="packBooster" src="${spriteUrls.packBooster || RAW_SP_PATHS.packBooster}" alt="" />`;
    if (rw.kind === 'drop') return `<img data-pb-sp="starrDrop" src="${spriteUrls.starrDrop || RAW_SP_PATHS.starrDrop}" alt="" />`;
    if (rw.kind === 'chaos') return `<img data-pb-sp="chaosDrop" src="${spriteUrls.chaosDrop || RAW_SP_PATHS.chaosDrop}" alt="" />`;
    if (rw.kind === 'coins') return brawlIcon('coin', 18);
    if (rw.kind === 'emeralds') return brawlIcon('gem', 18);
    return brawlIcon('card', 18);
  }

  function render() {
    const pet = loadPetState();
    const stats = getCardCollectionStats(pet);
    const owned = pet?.pokemonCards?.owned || {};
    const readySets = getUnclaimedPokemonSetsCount(pet);

    let bodyHtml = '';
    if (filter === 'sets') {
      const sets = getPokemonSetsProgress(pet);
      bodyHtml = `<div class="pb-sets-grid">${sets.map((s) => `
        <div class="pb-set-card ${s.claimed ? 'done' : (s.ready ? 'ready' : '')}" style="--set-col:${s.accent};">
          <div class="pb-set-head">
            <span class="pb-set-name">${escapeHtml(s.name)}</span>
            <span class="pb-set-cnt">${s.have}/${s.total}</span>
          </div>
          <div class="pb-set-thumbs">
            ${s.cards.map((card) => {
              const has = (owned[card.id] || 0) > 0;
              return `<div class="pb-set-th ${has ? 'on' : ''}" title="${escapeHtml(card.name)}"><img src="${escapeHtml(card.img)}" alt="${escapeHtml(card.name)}" loading="lazy" /></div>`;
            }).join('')}
          </div>
          <div class="pb-set-bar"><div class="pb-set-fill" style="width:${s.pct}%;"></div></div>
          <div class="pb-set-foot">
            <span class="pb-set-rw">${renderSetRewardIcon(s.reward)} <span>${escapeHtml(s.reward.label)}</span></span>
            ${s.claimed ? '<span style="color:#4ade80;font-family:var(--sc-font,system-ui);font-weight:800;font-size:0.72rem;">✓ ODEBRANO</span>'
              : (s.ready ? `<button type="button" class="pb-set-btn" data-claim-set="${s.id}">ODBIERZ!</button>`
                : `<span style="color:#94a3b8;font-family:var(--sc-font,system-ui);font-weight:800;font-size:0.68rem;">${s.pct}%</span>`)}
          </div>
        </div>`).join('')}</div>`;
    } else {
      const list = filter === 'all' ? POKEMON_CARDS_CATALOG : POKEMON_CARDS_CATALOG.filter((c) => c.rarity === filter);
      bodyHtml = `<div class="pb-grid">
        ${list.map((card) => {
          const cnt = owned[card.id] || 0;
          const rar = getPokemonRarityMeta(card.rarity);
          const isPin = stats.pinnedCardId === card.id;
          if (cnt <= 0) {
            return `<div class="pb-slot" style="--rar-col:${rar.col};"><div class="pb-slot-miss"><span style="font-size:1.3rem;">?</span><span>${escapeHtml(card.name)}</span></div></div>`;
          }
          return `<button type="button" class="pb-slot owned rarity-${card.rarity} ${isPin ? 'pinned' : ''}" data-card="${card.id}" style="--rar-col:${rar.col};">
            ${isPin ? '<span class="pb-slot-pin">📌</span>' : ''}
            ${renderCardImgOrFb(card)}
            <span class="pb-slot-lbl">${escapeHtml(card.name)}</span>
          </button>`;
        }).join('')}
      </div>`;
    }

    overlay.innerHTML = `
      <div class="pb-bg-fx">${buildBinderSparklesHtml()}</div>
      <div class="pb-top">
        <div style="display:flex;align-items:center;gap:8px;">
          <button type="button" class="pb-navbtn" id="pb-back" aria-label="Wstecz">${brawlIcon('back', 20)}</button>
          <div class="pb-title">${brawlIcon('pokecard', 22)} <span class="pb-title-txt">KLASER</span> <span>${stats.uniqueOwned}/${stats.totalCatalog}</span></div>
        </div>
        <div style="display:flex;align-items:center;gap:6px;">
          <div class="pb-currow">
            <div class="pb-pill" id="pb-pill-coin">${brawlIcon('coin', 14)} <span id="pb-val-coin">${pet.coins || 0}</span></div>
            <div class="pb-pill em" id="pb-pill-gem">${brawlIcon('gem', 14)} <span id="pb-val-gem">${pet.emeralds || 0}</span></div>
          </div>
          <button type="button" class="pb-pack-btn" id="pb-open-pack" ${stats.unopenedPacks <= 0 ? 'disabled' : ''}>
            <img data-pb-sp="packBooster" src="${spriteUrls.packBooster || RAW_SP_PATHS.packBooster}" alt="" />
            <span>×${stats.unopenedPacks}</span>
          </button>
        </div>
      </div>
      <div class="pb-tabs">
        ${RARITY_TABS.map((t) => {
          if (t.id === 'sets') {
            return `<button type="button" class="pb-tab ${filter === 'sets' ? 'active' : ''}" data-pf="sets">ZESTAWY${readySets > 0 ? `<span class="pb-tab-dot">${readySets}</span>` : ''}</button>`;
          }
          const tList = t.id === 'all' ? POKEMON_CARDS_CATALOG : POKEMON_CARDS_CATALOG.filter((x) => x.rarity === t.id);
          const tOwn = tList.filter((x) => (owned[x.id] || 0) > 0).length;
          return `<button type="button" class="pb-tab ${filter === t.id ? 'active' : ''}" data-pf="${t.id}">${t.label} (${tOwn}/${tList.length})</button>`;
        }).join('')}
      </div>
      <div class="pb-body">${bodyHtml}</div>`;

    hydrateSprites();

    overlay.querySelector('#pb-back')?.addEventListener('click', () => { hapticTap(); finishClose(); });
    overlay.querySelector('#pb-open-pack')?.addEventListener('click', () => openPokemonPackModal({ consumeInventory: true, onDone: () => { onChanged?.(); render(); } }));
    overlay.querySelectorAll('[data-pf]').forEach((b) => b.addEventListener('click', () => { hapticTap(); filter = b.dataset.pf; render(); }));
    overlay.querySelectorAll('[data-card]').forEach((b) => b.addEventListener('click', () => {
      const card = POKEMON_CARDS_CATALOG.find((x) => x.id === b.dataset.card);
      if (card) openInspector(card, stats.pinnedCardId === card.id);
    }));
    overlay.querySelectorAll('[data-claim-set]').forEach((b) => b.addEventListener('click', async () => {
      const prevCoins = pet.coins || 0;
      const prevGems = pet.emeralds || 0;
      const res = claimPokemonSetReward(b.dataset.claimSet);
      if (!res) { hapticTap(); return; }
      hapticChest();
      if (isCloudConfigured()) syncPetState().catch(() => {});
      onChanged?.();

      const rw = res.reward;
      if (rw.kind === 'pack') {
        openPokemonPackModal({ consumeInventory: true, onDone: () => { onChanged?.(); render(); } });
        return;
      }
      if (rw.kind === 'chaos') {
        const { openChaosDropModal } = await import('./chaos_drop.js');
        if (openChaosDropModal({ onComplete: () => { onChanged?.(); render(); } })) return;
      }
      if (rw.kind === 'drop') {
        const { openStarDropModal } = await import('./drops.js');
        openStarDropModal({ onComplete: () => { onChanged?.(); render(); } });
        return;
      }

      // Waluty w Zestawach: ZERO popupu! Od razu przelot monet / emeraldów do górnego licznika!
      if (rw.kind === 'coins' || rw.kind === 'emeralds') {
        const cardEl = b.closest('.pb-set-card');
        cardEl?.classList.remove('ready');
        cardEl?.classList.add('done');
        b.outerHTML = '<span style="color:#4ade80;font-family:var(--sc-font,system-ui);font-weight:800;font-size:0.72rem;">✓ ODEBRANO</span>';
        const isCoins = rw.kind === 'coins';
        flyCurrencyBurst({
          fromEl: cardEl || b,
          toEl: overlay.querySelector(isCoins ? '#pb-pill-coin' : '#pb-pill-gem'),
          kind: isCoins ? 'coin' : 'gem',
          count: 10,
          onArrived: () => animateCountUp(
            overlay.querySelector(isCoins ? '#pb-val-coin' : '#pb-val-gem'),
            isCoins ? prevCoins : prevGems,
            isCoins ? res.pet.coins : res.pet.emeralds
          )
        });
        return;
      }

      const { openRewardRevealModal } = await import('./drops.js');
      openRewardRevealModal({
        title: `ZESTAW: ${res.set.name}!`,
        icon: '🖼️',
        lines: [rw.label],
        onClose: () => render()
      });
    }));
  }

  render();
}