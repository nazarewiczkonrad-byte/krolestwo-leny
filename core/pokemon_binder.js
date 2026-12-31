/**
 * Królestwo Leny v17.1 — Klaser 120 Kart Pokémon (ZERO duplikatów!)
 * ULTRA-MOCNE 3D Holo (3 warstwy foil + prism/glitter + glare + auto-shimmer)
 * + EPICKIE Otwieranie Paczki: SWIPE-TO-TEAR -> Flip 3D -> deszcz konfetti!
 */

import { loadPetState } from './petstate.js';
import {
  POKEMON_CARDS_CATALOG, TYPE_BADGE_MAP, getPokemonRarityMeta,
  getCardCollectionStats, openOnePokemonPack, pinPokemonCard
} from './pokemon_cards.js';
import { pauseAllThreeViewports, resumeAllThreeViewports } from './three_engine.js';
import { brawlIcon } from './brawl_icons.js';
import { isCloudConfigured, syncPetState } from './cloud.js';
import { hapticTap, hapticPou, hapticChest, hapticDropUpgrade } from './haptics.js';

const RARITY_TABS = Object.freeze([
  { id: 'all',      label: 'WSZYSTKIE' },
  { id: 'common',   label: 'ZWYKŁE' },
  { id: 'holo',     label: 'HOLO' },
  { id: 'ex_v',     label: 'V / ex' },
  { id: 'full_art', label: 'FULL ART' },
  { id: 'ultra',    label: 'TAG TEAM' }
]);

function escapeHtml(s) {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function fmtNewCardsLabel(n) {
  if (n === 1) return '1 NOWA KARTA!';
  if (n >= 2 && n <= 4) return `${n} NOWE KARTY!`;
  return `${n} NOWYCH KART!`;
}

function holoLayersHtml() {
  return '<div class="pb-holo-foil"></div><div class="pb-holo-prism"></div><div class="pb-holo-glare"></div>';
}

function ensureBinderStyles() {
  const old = document.getElementById('kl-pb-styles');
  if (old) old.remove();
  const s = document.createElement('style'); s.id = 'kl-pb-styles';
  s.textContent = `
    .pb-ov { position:fixed; inset:0; z-index:10040; display:flex; flex-direction:column; color:#fff; background:radial-gradient(circle at 50% 18%, #2e1b6e 0%, #141740 58%, #090d24 100%); overflow:hidden; }
    .pb-top { flex:0 0 auto; display:flex; align-items:center; justify-content:space-between; gap:8px; padding:max(8px,env(safe-area-inset-top)) max(12px,env(safe-area-inset-right)) 8px max(12px,env(safe-area-inset-left)); background:#0c112e; border-bottom:2.5px solid #090d1f; }
    .pb-navbtn { appearance:none; width:40px; height:34px; border-radius:9px; border:2px solid #090d1f; background:linear-gradient(180deg,#3b66d4,#1d3b91); box-shadow:0 2.5px 0 #090d1f; display:flex; align-items:center; justify-content:center; cursor:pointer; }
    .pb-title { font-family:var(--sc-font,system-ui); font-weight:800; font-size:1.02rem; text-transform:uppercase; color:#fff; display:inline-flex; align-items:center; gap:7px; white-space:nowrap; }
    .pb-title span { color:#ffe84d; }
    .pb-pack-btn { appearance:none; display:inline-flex; align-items:center; gap:6px; height:34px; padding:0 12px; border-radius:10px; border:2px solid #090d1f; background:linear-gradient(180deg,#ffe84d,#e88d12); color:#1a1002; font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.76rem; box-shadow:0 2.5px 0 #7c3b04; cursor:pointer; white-space:nowrap; }
    .pb-pack-btn:disabled { opacity:.5; cursor:default; }
    .pb-tabs { flex:0 0 auto; display:flex; justify-content:center; gap:6px; padding:6px 10px 4px; overflow-x:auto; touch-action:pan-x; }
    .pb-tab { appearance:none; flex-shrink:0; border:2px solid #090d1f; border-radius:9px; padding:4px 10px; background:#192154; color:#dce6ff; font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.7rem; cursor:pointer; box-shadow:0 2px 0 #090d1f; white-space:nowrap; }
    .pb-tab.active { background:linear-gradient(180deg,#ffe84d,#f59e0b); color:#090d1f; }
    .pb-body { flex:1 1 0%; overflow-y:auto; -webkit-overflow-scrolling:touch; padding:8px max(12px,env(safe-area-inset-right)) max(16px,env(safe-area-inset-bottom)) max(12px,env(safe-area-inset-left)); }
    .pb-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(102px,1fr)); gap:9px; max-width:1060px; margin:0 auto; }
    .pb-slot { appearance:none; position:relative; aspect-ratio:63/88; border-radius:10px; border:2.5px solid #090d1f; background:#111633; padding:0; overflow:hidden; cursor:pointer; box-shadow:0 3.5px 0 #090d1f; }
    .pb-slot:active { transform:scale(0.96); }
    .pb-slot.owned { background:#1e293b; border-color:var(--rar-col,#ffe84d); }
    .pb-slot.rarity-holo { box-shadow:0 0 10px rgba(56,189,248,.48), 0 3.5px 0 #090d1f; }
    .pb-slot.rarity-ex_v { box-shadow:0 0 13px rgba(192,132,252,.62), 0 3.5px 0 #090d1f; }
    .pb-slot.rarity-full_art { box-shadow:0 0 16px rgba(244,114,182,.72), 0 3.5px 0 #090d1f; }
    .pb-slot.rarity-ultra { box-shadow:0 0 18px rgba(255,232,77,.85), 0 0 8px rgba(244,114,182,.65), 0 3.5px 0 #090d1f; animation:pbUltraGlow 2.2s ease-in-out infinite; }
    @keyframes pbUltraGlow { 0%,100% { filter:brightness(1) saturate(1.05); } 50% { filter:brightness(1.16) saturate(1.22); } }
    .pb-slot.rarity-holo::after, .pb-slot.rarity-ex_v::after, .pb-slot.rarity-full_art::after, .pb-slot.rarity-ultra::after {
      content:''; position:absolute; inset:0; pointer-events:none; mix-blend-mode:screen; z-index:1;
      background-size:260% 260%; animation:pbSheen 3s linear infinite;
    }
    .pb-slot.rarity-holo::after {
      background-image:linear-gradient(118deg, transparent 18%, rgba(255,255,255,.45) 38%, rgba(56,189,248,.42) 48%, rgba(255,106,213,.3) 56%, transparent 74%);
    }
    .pb-slot.rarity-ex_v::after {
      background-image:linear-gradient(118deg, transparent 10%, rgba(192,132,252,.55) 32%, rgba(255,255,255,.68) 46%, rgba(56,189,248,.58) 58%, rgba(255,232,77,.42) 70%, transparent 86%);
      animation-duration:2.5s;
    }
    .pb-slot.rarity-full_art::after {
      background-image:linear-gradient(122deg, transparent 6%, rgba(255,106,213,.62) 26%, rgba(255,232,77,.65) 42%, rgba(92,225,255,.68) 56%, rgba(74,222,128,.55) 70%, transparent 88%);
      animation-duration:2.1s;
    }
    .pb-slot.rarity-ultra::after {
      background-image:linear-gradient(125deg, rgba(255,232,77,.48) 0%, rgba(255,106,213,.72) 24%, rgba(255,255,255,.78) 40%, rgba(92,225,255,.72) 56%, rgba(74,222,128,.62) 72%, rgba(255,232,77,.58) 88%, rgba(255,106,213,.45) 100%);
      animation-duration:1.7s; mix-blend-mode:color-dodge; opacity:.86;
    }
    .pb-slot.pinned { box-shadow:0 0 0 2.5px #ffe84d, 0 0 18px rgba(255,232,77,.82), 0 3.5px 0 #090d1f; }
    @keyframes pbSheen { 0% { background-position:200% 0; } 100% { background-position:-180% 100%; } }
    .pb-slot img { width:100%; height:100%; object-fit:cover; display:block; }
    .pb-slot-miss { width:100%; height:100%; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:3px; color:#64748b; padding:5px; text-align:center; font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.58rem; }
    .pb-slot-pin { position:absolute; top:3px; left:3px; z-index:3; background:#090d1f; border-radius:6px; padding:0 3px; font-size:0.6rem; }
    .pb-slot-lbl { position:absolute; left:0; right:0; bottom:0; z-index:3; background:linear-gradient(0deg,rgba(9,13,31,.94),rgba(9,13,31,0)); padding:10px 3px 3px; font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.56rem; color:#fff; text-align:center; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
    /* Pełnoekranowa scena otwierania Paczki & Inspekcji 3D */
    .pb-insp-bg { position:fixed; inset:0; z-index:10050; overflow:hidden; background:radial-gradient(circle at 50% 48%, var(--pk-glow,#2d1f73) 0%, #0d1030 56%, #050714 100%); display:flex; flex-direction:column; align-items:center; justify-content:center; padding:12px; gap:12px; transition:background .35s ease; }
    .pb-rays { position:absolute; left:50%; top:50%; width:160vmax; height:160vmax; transform:translate(-50%,-50%); pointer-events:none; opacity:.26; background:repeating-conic-gradient(from 0deg, #ffe84d 0deg 6deg, transparent 6deg 22deg); animation:pbSpinRays 26s linear infinite; -webkit-mask-image:radial-gradient(circle, #000 0%, transparent 55%); mask-image:radial-gradient(circle, #000 0%, transparent 55%); }
    @keyframes pbSpinRays { from { transform:translate(-50%,-50%) rotate(0deg); } to { transform:translate(-50%,-50%) rotate(360deg); } }
    .pb-fx-cv { position:absolute; inset:0; width:100%; height:100%; pointer-events:none; z-index:1; }
    .pb-flash { position:absolute; inset:0; background:#fff; opacity:0; pointer-events:none; z-index:20; transition:opacity .28s ease-out; }
    .pb-flash.on { opacity:.92; transition:none; }
    .pb-scene { position:relative; z-index:4; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:12px; width:100%; }
    /* SWIPE-TO-TEAR Metallic Booster Pack */
    .pb-pack3d { position:relative; width:178px; height:244px; touch-action:none; cursor:grab; filter:drop-shadow(0 18px 28px rgba(0,0,0,.65)); }
    .pb-pack-body { position:absolute; inset:34px 0 0 0; border-radius:0 0 18px 18px; border:4px solid #090d1f; border-top:none; background:linear-gradient(155deg, #ffe84d 0%, #f59e0b 14%, #7c3aed 48%, #1d4ed8 86%, #0ea5e9 100%); display:flex; flex-direction:column; align-items:center; justify-content:center; gap:8px; overflow:hidden; }
    .pb-pack-body::after { content:''; position:absolute; inset:0; background:linear-gradient(115deg, transparent 15%, rgba(255,255,255,.55) 46%, rgba(92,225,255,.42) 58%, transparent 80%); background-size:220% 100%; animation:pbSheen 2.1s linear infinite; pointer-events:none; mix-blend-mode:screen; }
    .pb-pack-top { position:absolute; top:0; left:0; right:0; height:38px; border-radius:16px 16px 0 0; border:4px solid #090d1f; border-bottom:3px dashed #ffe84d; background:linear-gradient(90deg, #f59e0b, #ffe84d 50%, #f59e0b); display:flex; align-items:center; justify-content:center; font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.66rem; color:#090d1f; letter-spacing:1px; transform-origin:left center; transition:transform .38s cubic-bezier(.3,.9,.2,1), opacity .38s ease; }
    .pb-pack-top.ripped { transform:translate(140px, -90px) rotate(36deg) scale(.85); opacity:0; }
    .pb-tear-seam { position:absolute; top:32px; left:-6px; right:-6px; height:10px; background:linear-gradient(90deg, #fff 0%, #ffe84d 50%, #fff 100%); box-shadow:0 0 18px #ffe84d; transform-origin:left center; pointer-events:none; border-radius:99px; }
    .pb-swipe-hint { font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.86rem; color:#ffe84d; text-shadow:0 2px 0 #090d1f; text-align:center; animation:pbHintBob 1.3s ease-in-out infinite; }
    @keyframes pbHintBob { 0%,100% { transform:translateY(0); } 50% { transform:translateY(-3px); } }
    /* Stos 2 kart z epickim Flip 3D */
    .pb-stack { position:relative; width:212px; height:296px; perspective:1100px; touch-action:none; }
    .pb-stack-item { position:absolute; inset:0; transform-style:preserve-3d; transition:transform .56s cubic-bezier(.2,1.25,.35,1), opacity .3s ease; cursor:pointer; }
    .pb-stack-item.under { transform:translate(10px, 8px) scale(0.94) rotate(3deg); opacity:.86; pointer-events:none; }
    .pb-stack-item.out { transform:translate(-160%, -18%) rotate(-24deg) scale(.9); opacity:0; pointer-events:none; }
    .pb-stack-item.flipped { transform:rotateY(180deg) scale(1.05); }
    .pb-face { position:absolute; inset:0; border-radius:15px; overflow:hidden; backface-visibility:hidden; -webkit-backface-visibility:hidden; border:4px solid var(--rar-col,#ffe84d); box-shadow:0 0 36px var(--rar-col,#ffe84d), 0 10px 0 #090d1f; }
    .pb-face-back { background:linear-gradient(155deg,#1e3a8a,#0f172a); display:flex; flex-direction:column; align-items:center; justify-content:center; gap:8px; }
    .pb-face-front { transform:rotateY(180deg); background:#0f172a; }
    .pb-face-front img { width:100%; height:100%; object-fit:cover; display:block; }
    .pb-rar-banner { padding:4px 14px; border-radius:999px; border:2.5px solid #090d1f; background:var(--rar-col,#ffe84d); color:#090d1f; font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.8rem; box-shadow:0 3px 0 #090d1f; }
    /* Inspekcja + 3-WARSTWOWE ULTRA HOLO */
    .pb-insp-row { display:flex; align-items:center; justify-content:center; gap:20px; flex-wrap:wrap; position:relative; z-index:4; }
    .pb-holo-wrap { perspective:900px; touch-action:none; padding:6px; }
    .pb-holo-card { position:relative; width:min(58vw, 240px); aspect-ratio:63/88; border-radius:14px; overflow:hidden; border:3.5px solid var(--rar-col,#ffe84d); box-shadow:0 14px 32px rgba(0,0,0,.68), 0 0 32px var(--rar-col,#ffe84d); transform-style:preserve-3d; transition:transform 100ms ease-out, box-shadow 120ms ease-out; background:#0f172a; --mx:50%; --my:50%; --hx:50%; --hy:50%; }
    .pb-holo-card.idle { animation:pbAutoTilt 4.2s ease-in-out infinite; }
    @keyframes pbAutoTilt {
      0%,100% { transform:rotateX(3deg) rotateY(-5deg); }
      50% { transform:rotateX(-3deg) rotateY(5deg); }
    }
    .pb-holo-card img { width:100%; height:100%; object-fit:cover; display:block; }
    .pb-holo-foil, .pb-holo-prism, .pb-holo-glare { position:absolute; inset:-4%; pointer-events:none; border-radius:inherit; }
    .pb-holo-foil { mix-blend-mode:color-dodge; opacity:0; transition:opacity .18s ease; }
    .pb-holo-prism { mix-blend-mode:screen; opacity:0; transition:opacity .18s ease; }
    .pb-holo-glare { mix-blend-mode:screen; opacity:0; transition:opacity .16s ease; }
    /* Common: delikatna satyna pod palcem */
    .rarity-common .pb-holo-glare { background:radial-gradient(circle at var(--mx,50%) var(--my,50%), rgba(255,255,255,.32), transparent 58%); }
    .pb-holo-card.rarity-common.tilting .pb-holo-glare { opacity:.75; }
    /* Holo: mocna diagonalna tęcza + przesuwany połysk */
    .rarity-holo .pb-holo-foil {
      opacity:.52;
      background-image:repeating-linear-gradient(120deg, rgba(255,80,180,.0) 0%, rgba(255,80,180,.55) 10%, rgba(255,232,77,.58) 20%, rgba(74,222,128,.55) 30%, rgba(56,189,248,.65) 40%, rgba(192,132,252,.55) 50%, rgba(255,80,180,.0) 60%);
      background-size:260% 260%; background-position:var(--hx,50%) var(--hy,50%);
      animation:pbFoilDrift 3.8s ease-in-out infinite;
    }
    .rarity-holo .pb-holo-prism {
      opacity:.28;
      background-image:radial-gradient(circle at 22% 28%, rgba(255,255,255,.9) 0 1.4px, transparent 2.4px), radial-gradient(circle at 76% 42%, rgba(125,211,252,.9) 0 1.8px, transparent 2.8px), radial-gradient(circle at 48% 78%, rgba(255,232,77,.9) 0 1.6px, transparent 2.6px), radial-gradient(circle at 66% 18%, rgba(255,106,213,.9) 0 1.5px, transparent 2.5px);
      background-size:80px 80px;
    }
    .rarity-holo .pb-holo-glare { background:radial-gradient(circle at var(--mx,50%) var(--my,50%), rgba(255,255,255,.82), rgba(56,189,248,.48) 28%, transparent 64%); }
    /* V / ex: podwójna ukośna siatka pryzmatyczna + mocna tęcza */
    .rarity-ex_v .pb-holo-foil {
      opacity:.72;
      background-image:repeating-linear-gradient(122deg, rgba(192,132,252,.65) 0%, rgba(56,189,248,.78) 14%, rgba(255,255,255,.72) 24%, rgba(255,106,213,.75) 36%, rgba(255,232,77,.65) 48%, rgba(192,132,252,.65) 60%);
      background-size:280% 280%; background-position:var(--hx,50%) var(--hy,50%);
      animation:pbFoilDrift 2.9s ease-in-out infinite;
    }
    .rarity-ex_v .pb-holo-prism {
      opacity:.42;
      background-image:repeating-linear-gradient(-45deg, rgba(255,255,255,.26) 0 2px, transparent 2px 10px), radial-gradient(circle at 30% 20%, #fff 0 1.8px, transparent 3px), radial-gradient(circle at 75% 70%, #ffe84d 0 2px, transparent 3.4px), radial-gradient(circle at 18% 72%, #5ce1ff 0 1.8px, transparent 3px);
      background-size:100% 100%, 72px 72px, 68px 68px, 84px 84px;
    }
    .rarity-ex_v .pb-holo-glare { background:radial-gradient(circle at var(--mx,50%) var(--my,50%), rgba(255,255,255,.94), rgba(192,132,252,.62) 26%, rgba(56,189,248,.48) 48%, transparent 74%); }
    /* Full Art: pełny pryzmat stożkowy + brokat */
    .rarity-full_art .pb-holo-foil {
      opacity:.82;
      background-image:conic-gradient(from 0deg at var(--mx,50%) var(--my,50%), #ff6ad5, #ffe84d, #4ade80, #5ce1ff, #c084fc, #ff6ad5);
      filter:saturate(1.35) brightness(1.05);
    }
    .rarity-full_art .pb-holo-prism {
      opacity:.52;
      background-image:repeating-linear-gradient(128deg, transparent 0 10px, rgba(255,255,255,.32) 10px 14px, transparent 14px 26px), radial-gradient(circle at 26% 34%, #fff 0 1.8px, transparent 3.2px), radial-gradient(circle at 78% 24%, #ffe84d 0 2.1px, transparent 3.5px), radial-gradient(circle at 60% 76%, #5ce1ff 0 2px, transparent 3.4px);
      background-size:200% 200%, 60px 60px, 66px 66px, 58px 58px;
      animation:pbFoilDrift 2.4s linear infinite;
    }
    .rarity-full_art .pb-holo-glare { background:radial-gradient(circle at var(--mx,50%) var(--my,50%), rgba(255,255,255,.96), rgba(255,106,213,.55) 28%, rgba(255,232,77,.4) 50%, transparent 76%); }
    /* TAG TEAM GX (Ultra): maksymalny Rainbow Gold Secret Rare! */
    .rarity-ultra .pb-holo-foil {
      opacity:.92;
      background-image:conic-gradient(from 35deg at var(--mx,50%) var(--my,50%), #ffe84d, #ff54b0, #c084fc, #38bdf8, #4ade80, #ffe84d);
      filter:saturate(1.45) contrast(1.08);
    }
    .rarity-ultra .pb-holo-prism {
      opacity:.65;
      background-image:repeating-linear-gradient(120deg, rgba(255,232,77,.55) 0 3px, transparent 3px 12px, rgba(255,255,255,.45) 12px 15px, transparent 15px 24px), radial-gradient(circle at 20% 25%, #fff 0 2.2px, transparent 3.6px), radial-gradient(circle at 80% 35%, #ffe84d 0 2.4px, transparent 4px), radial-gradient(circle at 42% 82%, #ff6ad5 0 2px, transparent 3.6px), radial-gradient(circle at 72% 78%, #5ce1ff 0 2.1px, transparent 3.8px);
      background-size:220% 220%, 54px 54px, 58px 58px, 62px 62px, 50px 50px;
      animation:pbFoilDrift 1.9s linear infinite;
    }
    .rarity-ultra .pb-holo-glare { background:radial-gradient(circle at var(--mx,50%) var(--my,50%), rgba(255,255,255,1), rgba(255,232,77,.72) 26%, rgba(255,106,213,.48) 52%, transparent 78%); }
    /* Przy dotykaniu podkręcamy jeszcze mocniej */
    .pb-holo-card.tilting .pb-holo-foil { animation:none !important; opacity:.95 !important; }
    .pb-holo-card.tilting .pb-holo-prism { opacity:.76 !important; }
    .pb-holo-card.tilting .pb-holo-glare { opacity:.95 !important; }
    .pb-holo-card.idle .pb-holo-glare { opacity:.42; animation:pbGlareSweep 3.4s ease-in-out infinite; }
    .pb-holo-card.rarity-common.idle .pb-holo-glare { opacity:0 !important; animation:none !important; }
    @keyframes pbFoilDrift {
      0% { background-position:0% 0%; }
      50% { background-position:100% 100%; }
      100% { background-position:0% 0%; }
    }
    @keyframes pbGlareSweep {
      0% { opacity:.18; transform:translate(-18%, -12%); }
      50% { opacity:.58; transform:translate(18%, 12%); }
      100% { opacity:.18; transform:translate(-18%, -12%); }
    }
    .pb-insp-info { max-width:265px; display:flex; flex-direction:column; gap:8px; color:#fff; }
    .pb-insp-btn { appearance:none; border:2.5px solid #090d1f; border-radius:11px; padding:9px 18px; font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.86rem; cursor:pointer; background:linear-gradient(180deg,#3b66d4,#1d3b91); color:#fff; box-shadow:0 3.5px 0 #090d1f; }
    .pb-insp-btn.gold { background:linear-gradient(180deg,#ffe84d,#e88d12); color:#1a1002; box-shadow:0 3.5px 0 #7c3b04; }
    .pb-sum-row { display:flex; gap:16px; justify-content:center; align-items:center; flex-wrap:wrap; }
    .pb-sum-card { position:relative; width:136px; aspect-ratio:63/88; border-radius:12px; overflow:hidden; border:3.5px solid var(--rar-col,#ffe84d); box-shadow:0 0 26px var(--rar-col,#ffe84d), 0 6px 0 #090d1f; }
    .pb-sum-card img { width:100%; height:100%; object-fit:cover; display:block; }
    .pb-sum-card .pb-holo-foil { animation:pbFoilDrift 2.6s ease-in-out infinite; }
    .pb-sum-card.rarity-common .pb-holo-foil, .pb-sum-card.rarity-common .pb-holo-prism { display:none; }
    .pb-face-front.rarity-common .pb-holo-foil, .pb-face-front.rarity-common .pb-holo-prism { display:none; }
    @media (max-height: 430px) { .pb-grid { grid-template-columns:repeat(auto-fill,minmax(84px,1fr)); gap:6px; } .pb-holo-card { width:172px; } .pb-pack3d { width:146px; height:200px; } .pb-stack { width:152px; height:212px; } .pb-sum-card { width:112px; } }
    @media (prefers-reduced-motion: reduce) {
      .pb-slot::after, .pb-rays, .pb-holo-card.idle, .pb-holo-foil, .pb-holo-prism, .pb-holo-glare, .pb-swipe-hint, .pb-slot.rarity-ultra { animation:none !important; }
    }
  `;
  document.head.appendChild(s);
}

function attachHoloTilt(wrap, card, rarity) {
  const isCommon = rarity === 'common';
  card.classList.add('idle');
  const setTilt = (cx, cy) => {
    const r = card.getBoundingClientRect();
    const px = Math.max(0, Math.min(1, (cx - r.left) / Math.max(1, r.width)));
    const py = Math.max(0, Math.min(1, (cy - r.top) / Math.max(1, r.height)));
    const rx = ((0.5 - py) * 32).toFixed(1);
    const ry = ((px - 0.5) * 38).toFixed(1);
    const shX = ((0.5 - px) * 28).toFixed(1);
    const shY = ((0.5 - py) * 22).toFixed(1);
    card.classList.remove('idle');
    card.classList.add('tilting');
    card.style.transform = `rotateX(${rx}deg) rotateY(${ry}deg) scale(1.06)`;
    card.style.boxShadow = `${shX}px ${shY}px 36px rgba(0,0,0,.7), 0 0 ${isCommon ? 24 : 44}px var(--rar-col,#ffe84d)`;
    card.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
    card.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);
    card.style.setProperty('--hx', `${(100 - px * 100).toFixed(1)}%`);
    card.style.setProperty('--hy', `${(100 - py * 100).toFixed(1)}%`);
  };
  const reset = () => {
    card.classList.remove('tilting');
    card.classList.add('idle');
    card.style.transform = '';
    card.style.boxShadow = '';
    card.style.setProperty('--mx', '50%');
    card.style.setProperty('--my', '50%');
    card.style.setProperty('--hx', '50%');
    card.style.setProperty('--hy', '50%');
  };
  wrap.addEventListener('pointermove', (e) => setTilt(e.clientX, e.clientY));
  wrap.addEventListener('pointerdown', (e) => setTilt(e.clientX, e.clientY));
  wrap.addEventListener('pointerup', reset);
  wrap.addEventListener('pointercancel', reset);
  wrap.addEventListener('pointerleave', reset);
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
      else { ctx.beginPath(); ctx.arc(0, 0, p.r, 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
    }
  };
  raf = requestAnimationFrame(loop);
  return {
    burst(count, cols, power = 320, cx = cv.width / 2, cy = cv.height / 2) {
      for (let i = 0; i < count; i += 1) {
        const a = Math.random() * Math.PI * 2;
        const sp = power * (0.35 + Math.random() * 0.85);
        parts.push({ x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 90, g: 380, r: 4 + Math.random() * 5, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 12, life: 0.9 + Math.random() * 0.7, max: 1.5, col: cols[i % cols.length], shape: i % 2 === 0 ? 'rect' : 'dot' });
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

  const bg = document.createElement('div'); bg.className = 'pb-insp-bg';
  bg.innerHTML = `<div class="pb-rays"></div><div class="pb-flash" id="pb-flash"></div><div class="pb-scene" id="pb-scene"></div>`;
  document.body.appendChild(bg);
  const fx = createParticleCanvas(bg);
  const flashEl = bg.querySelector('#pb-flash');
  const sceneEl = bg.querySelector('#pb-scene');
  let cleanupTearListeners = null;
  const doFlash = () => { flashEl.classList.add('on'); window.setTimeout(() => flashEl.classList.remove('on'), 60); };
  const closeAll = () => {
    cleanupTearListeners?.();
    cleanupTearListeners = null;
    fx.destroy();
    bg.remove();
    onDone?.();
  };

  if (res.jackpot) {
    hapticChest(); fx.burst(60, ['#ffe84d', '#5ce1ff', '#ff6ad5', '#4ade80'], 380);
    sceneEl.innerHTML = `<div class="pb-title" style="font-size:1.3rem;">👑 PEŁNY KLASER 120/120!</div><div style="font-size:0.9rem;color:#fde68a;font-weight:800;">Jackpot: +250 🪙 &bull; +120 ⚡!</div><button type="button" class="pb-insp-btn gold" id="pb-jp-ok">SUPER!</button>`;
    sceneEl.querySelector('#pb-jp-ok')?.addEventListener('click', () => { hapticTap(); closeAll(); });
    return true;
  }

  // FAZA 1 — SWIPE-TO-TEAR Booster Pack!
  function renderSealed() {
    let tearPct = 0; let tearing = false; let ripped = false; let startX = 0; let taps = 0;
    sceneEl.innerHTML = `
      <div class="pb-title" style="font-size:1.15rem;">${brawlIcon('pack', 26)} PACZKA <span>POKÉMON</span></div>
      <div class="pb-pack3d" id="pb-pack3d">
        <div class="pb-pack-body">
          ${brawlIcon('pokecard', 74)}
          <span style="font-family:var(--sc-font,system-ui);font-weight:800;font-size:0.86rem;text-shadow:0 2px 0 #090d1f;">${fmtNewCardsLabel(res.pulled.length)}</span>
        </div>
        <div class="pb-pack-top" id="pb-pack-top">PRZECIĄGNIJ ▶▶▶</div>
        <div class="pb-tear-seam" id="pb-seam" style="transform:scaleX(0);"></div>
      </div>
      <div class="pb-swipe-hint">✂️ PRZECIĄGNIJ PALCEM PO ZŁOTYM PASKU (lub stuknij 3×)!</div>`;

    const packEl = sceneEl.querySelector('#pb-pack3d');
    const topEl = sceneEl.querySelector('#pb-pack-top');
    const seamEl = sceneEl.querySelector('#pb-seam');

    const triggerRip = () => {
      if (ripped) return; ripped = true;
      cleanupTearListeners?.();
      cleanupTearListeners = null;
      seamEl.style.transform = 'scaleX(1)';
      topEl.classList.add('ripped');
      hapticChest(); doFlash();
      fx.burst(80, ['#ffe84d', '#ffffff', '#ff6ad5', '#5ce1ff', '#c084fc'], 430);
      window.setTimeout(renderStack, 380);
    };

    const onUp = () => { tearing = false; };
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    cleanupTearListeners = () => {
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };

    packEl.addEventListener('pointerdown', (e) => {
      tearing = true; startX = e.clientX; taps += 1;
      try { packEl.setPointerCapture?.(e.pointerId); } catch { /* ok */ }
      hapticDropUpgrade();
      fx.burst(14, ['#ffe84d', '#fff'], 190, e.clientX, e.clientY);
      if (taps >= 3) triggerRip();
      else seamEl.style.transform = `scaleX(${Math.max(tearPct, taps / 3).toFixed(2)})`;
    });
    packEl.addEventListener('pointermove', (e) => {
      if (!tearing || ripped) return;
      const dist = e.clientX - startX;
      tearPct = Math.max(tearPct, Math.min(1, dist / 110));
      seamEl.style.transform = `scaleX(${tearPct.toFixed(2)})`;
      if (Math.random() < 0.45) fx.burst(3, ['#ffe84d', '#fff'], 120, e.clientX, e.clientY);
      if (tearPct >= 0.82) triggerRip();
    });
  }

  // FAZA 2 — STOS KART Z EPICKIM FLIPEM 3D, HOLO I WYBUCHEM KONFETTI!
  let idx = 0;
  function renderStack() {
    if (idx >= res.pulled.length) { renderSummary(); return; }
    const cur = res.pulled[idx];
    const next = res.pulled[idx + 1] || null;
    const isMega = cur.card.rarity === 'ultra' || cur.card.rarity === 'full_art';
    const rarLbl = cur.card.rarity === 'ultra' ? 'TAG TEAM GX • GOLD!' : cur.rarityMeta.label;
    bg.style.setProperty('--pk-glow', cur.rarityMeta.col + '55');
    let flipped = false;

    sceneEl.innerHTML = `
      <div class="pb-rar-banner" id="pb-rban" style="--rar-col:${cur.rarityMeta.col};opacity:0;transition:opacity .25s;">${rarLbl}</div>
      <div class="pb-stack">
        ${next ? `<div class="pb-stack-item under" style="--rar-col:${next.rarityMeta.col};"><div class="pb-face pb-face-back">${brawlIcon('pokecard', 54)}</div></div>` : ''}
        <div class="pb-stack-item" id="pb-top-card" style="--rar-col:${cur.rarityMeta.col};">
          <div class="pb-face pb-face-back">
            <span style="font-size:3rem;color:#ffe84d;">?</span>
            <span style="font-family:var(--sc-font,system-ui);font-weight:800;font-size:0.74rem;color:${cur.rarityMeta.col};">KARTA ${idx + 1}/${res.pulled.length}</span>
          </div>
          <div class="pb-face pb-face-front rarity-${cur.card.rarity}">${renderCardImgOrFb(cur.card)}${holoLayersHtml()}</div>
        </div>
      </div>
      <div class="pb-swipe-hint" id="pb-sh">✨ STUKNIJ KARTĘ, ABY ODKRYĆ!</div>`;

    const topCard = sceneEl.querySelector('#pb-top-card');
    const rban = sceneEl.querySelector('#pb-rban');
    const sh = sceneEl.querySelector('#pb-sh');

    topCard.addEventListener('click', () => {
      if (!flipped) {
        flipped = true;
        topCard.classList.add('flipped');
        rban.style.opacity = '1';
        sh.textContent = `🎉 ${cur.card.name} — stuknij, by przejść dalej!`;
        if (isMega) {
          hapticChest(); doFlash();
          fx.burst(100, ['#ffe84d', '#ff6ad5', '#5ce1ff', '#4ade80', '#ffffff'], 470);
        } else if (cur.card.rarity === 'ex_v') {
          hapticChest();
          fx.burst(60, ['#c084fc', '#ffe84d', '#5ce1ff'], 370);
        } else {
          hapticPou();
          fx.burst(30, [cur.rarityMeta.col, '#ffffff'], 270);
        }
      } else {
        topCard.classList.add('out');
        hapticTap();
        idx += 1;
        window.setTimeout(renderStack, 280);
      }
    });
  }

  function renderSummary() {
    bg.style.setProperty('--pk-glow', '#2d1f73');
    sceneEl.innerHTML = `
      <div class="pb-title" style="font-size:1.2rem;">✨ DODANO DO KLASERA!</div>
      <div class="pb-sum-row">
        ${res.pulled.map((p) => `<div style="display:flex;flex-direction:column;align-items:center;gap:5px;--rar-col:${p.rarityMeta.col};">
          <div class="pb-sum-card rarity-${p.card.rarity}">${renderCardImgOrFb(p.card)}${holoLayersHtml()}</div>
          <span style="font-family:var(--sc-font,system-ui);font-weight:800;font-size:0.72rem;color:${p.rarityMeta.col};">${escapeHtml(p.card.name)}</span>
        </div>`).join('')}
      </div>
      <button type="button" class="pb-insp-btn gold" id="pb-sum-ok">SUPER! DALEJ</button>`;
    sceneEl.querySelector('#pb-sum-ok')?.addEventListener('click', () => { hapticTap(); closeAll(); });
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
  const finishClose = () => { overlay.remove(); resumeAllThreeViewports(); onClose?.(); };

  function openInspector(card, isPinned) {
    hapticTap();
    const rar = getPokemonRarityMeta(card.rarity);
    const tp = TYPE_BADGE_MAP[card.type] || TYPE_BADGE_MAP.normal;
    const rarText = card.rarity === 'ultra' ? 'TAG TEAM GX • GOLD' : rar.label;
    const bg = document.createElement('div'); bg.className = 'pb-insp-bg';
    bg.innerHTML = `<div class="pb-rays"></div><div class="pb-insp-row">
      <div class="pb-holo-wrap" id="pb-holo-wrap">
        <div class="pb-holo-card rarity-${card.rarity}" id="pb-holo-card" style="--rar-col:${rar.col};">
          ${renderCardImgOrFb(card)}
          ${holoLayersHtml()}
        </div>
      </div>
      <div class="pb-insp-info">
        <div style="font-family:var(--sc-font,system-ui);font-weight:800;font-size:0.74rem;color:${rar.col};">${rarText} &bull; ${escapeHtml(card.seriesLabel)}</div>
        <div style="font-family:var(--sc-font,system-ui);font-weight:800;font-size:1.3rem;">${escapeHtml(card.name)}</div>
        <div style="font-size:0.84rem;color:#cbd5e1;">${tp.ico} Typ: ${tp.label} &bull; <b>W klaserze ✓</b></div>
        <div style="font-size:0.74rem;color:#93c5fd;">✨ Przesuwaj palcem po karcie, żeby zobaczyć mocne 3D Holo!</div>
        <button type="button" class="pb-insp-btn ${isPinned ? '' : 'gold'}" id="pb-pin-btn">${isPinned ? '✓ PRZYPIĘTA W PROFILU' : '📌 PRZYPNIJ W PROFILU'}</button>
        <button type="button" class="pb-insp-btn" id="pb-insp-close">ZAMKNIJ</button>
      </div>
    </div>`;
    document.body.appendChild(bg);
    attachHoloTilt(bg.querySelector('#pb-holo-wrap'), bg.querySelector('#pb-holo-card'), card.rarity);
    bg.querySelector('#pb-pin-btn')?.addEventListener('click', () => {
      hapticChest(); pinPokemonCard(isPinned ? null : card.id);
      if (isCloudConfigured()) syncPetState().catch(() => {});
      onChanged?.(); bg.remove(); render();
    });
    bg.querySelector('#pb-insp-close')?.addEventListener('click', () => { hapticTap(); bg.remove(); });
  }

  function render() {
    const pet = loadPetState();
    const stats = getCardCollectionStats(pet);
    const owned = pet?.pokemonCards?.owned || {};
    const list = filter === 'all' ? POKEMON_CARDS_CATALOG : POKEMON_CARDS_CATALOG.filter((c) => c.rarity === filter);

    overlay.innerHTML = `
      <div class="pb-top">
        <button type="button" class="pb-navbtn" id="pb-back" aria-label="Wstecz">${brawlIcon('back', 20)}</button>
        <div class="pb-title">${brawlIcon('pokecard', 24)} KLASER <span>${stats.uniqueOwned}/${stats.totalCatalog}</span></div>
        <button type="button" class="pb-pack-btn" id="pb-open-pack" ${stats.unopenedPacks <= 0 ? 'disabled' : ''}>${brawlIcon('pack', 18)} PACZKA ×${stats.unopenedPacks}</button>
      </div>
      <div class="pb-tabs">
        ${RARITY_TABS.map((t) => {
          const tList = t.id === 'all' ? POKEMON_CARDS_CATALOG : POKEMON_CARDS_CATALOG.filter((x) => x.rarity === t.id);
          const tOwn = tList.filter((x) => (owned[x.id] || 0) > 0).length;
          return `<button type="button" class="pb-tab ${filter === t.id ? 'active' : ''}" data-pf="${t.id}">${t.label} (${tOwn}/${tList.length})</button>`;
        }).join('')}
      </div>
      <div class="pb-body">
        <div class="pb-grid">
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
        </div>
      </div>`;

    overlay.querySelector('#pb-back')?.addEventListener('click', () => { hapticTap(); finishClose(); });
    overlay.querySelector('#pb-open-pack')?.addEventListener('click', () => openPokemonPackModal({ consumeInventory: true, onDone: () => { onChanged?.(); render(); } }));
    overlay.querySelectorAll('[data-pf]').forEach((b) => b.addEventListener('click', () => { hapticTap(); filter = b.dataset.pf; render(); }));
    overlay.querySelectorAll('[data-card]').forEach((b) => b.addEventListener('click', () => {
      const card = POKEMON_CARDS_CATALOG.find((x) => x.id === b.dataset.card);
      if (card) openInspector(card, stats.pinnedCardId === card.id);
    }));
  }

  render();
}