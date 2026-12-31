/**
 * Królestwo Leny v18.1 — Kinowy Gwiezdny Drop (styl Brawl Stars 2026!)
 * - ZAWSZE prawdziwy starr_drop.png od 0. klatki (ZERO brzydkiego trójkąta przed 1. kliknięciem!)
 * - Prawdziwe pęknięcia kryształu z rozbłyskującymi promieniami światła + odlatujące odłamki!
 * - Prawdziwe grafiki HD (pack_booster / starr_drop / chaos_drop) zamiast Jokera i kartonu!
 */

import {
  loadPetState, savePetState,
  consumePendingDrop, calcLevelFromXp, DROP_SHARDS_NEEDED
} from './storage.js';
import { addPokemonPack } from './petstate.js';
import { STAR_DROP_ODDS, rollWeighted } from './economy.js';
import { rollOnePokemonCard, grantRolledPokemonCard } from './pokemon_cards.js';
import { openPokemonPackModal } from './pokemon_binder.js';
import { loadTintedStarDrop, loadCleanUiSprite, UI_SPRITES } from './ui_sprites.js';
import { pauseAllThreeViewports, resumeAllThreeViewports } from './three_engine.js';
import { hapticDropStep, hapticDropUpgrade, hapticChest, hapticTap } from './haptics.js';
import { isCloudConfigured, syncPetState } from './cloud.js';

export const DROP_TIERS = Object.freeze([
  { id: 'rare',       idx: 0, name: 'RZADKI',        stars: '★',     color: '#34d399', bg: '#065f46', glow: 'rgba(52,211,153,.52)' },
  { id: 'super_rare', idx: 1, name: 'BARDZO RZADKI', stars: '★★',    color: '#38bdf8', bg: '#075985', glow: 'rgba(56,189,248,.56)' },
  { id: 'epic',       idx: 2, name: 'EPICKI',        stars: '★★★',   color: '#c084fc', bg: '#581c87', glow: 'rgba(192,132,252,.62)' },
  { id: 'mythic',     idx: 3, name: 'MITYCZNY',      stars: '★★★★',  color: '#fb7185', bg: '#881337', glow: 'rgba(251,113,133,.66)' },
  { id: 'legendary',  idx: 4, name: 'LEGENDARNY',    stars: '★★★★★', color: '#ffe84d', bg: '#854d0e', glow: 'rgba(255,232,77,.78)' }
]);

// Zachowane dla kompatybilności importów w starszych plikach (np. playercard.js)
export const COLLECTIBLE_CARDS = Object.freeze([
  { id: 'c_cat_hero',   ico: '🐶', name: 'Piorun',      rarity: 'common' },
  { id: 'c_star_fruit', ico: '⭐', name: 'Gwiazdka',    rarity: 'common' },
  { id: 'c_moon_lamp',  ico: '🌙', name: 'Księżyc',     rarity: 'common' },
  { id: 'c_rocket_rg',  ico: '🚀', name: 'Rakieta',     rarity: 'rare' },
  { id: 'c_crown',      ico: '👑', name: 'Korona Leny', rarity: 'legendary', holo: true }
]);

function escapeHtml(s) {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export function fmtEmeralds(n) {
  const v = Math.abs(Math.round(Number(n) || 0));
  if (v === 1) return 'Emerald';
  const mod10 = v % 10; const mod100 = v % 100;
  if (mod10 >= 2 && mod10 <= 4 && !(mod100 >= 12 && mod100 <= 14)) return 'Emeraldy';
  return 'Emeraldów';
}

function getEffectiveDropLevel(drop) {
  if (drop?.isPlGame) { const locks = Number(drop.plLocks) || 0; return locks >= 5 ? 8 : (locks >= 3 ? 6 : 4); }
  return Math.max(1, Math.min(10, Math.round(Number(drop?.level) || 5)));
}

function rollDropOutcome(drop, pet) {
  const effLvl = getEffectiveDropLevel(drop);
  let finalTier = 0;

  if (effLvl >= 5 && (pet.dropLegendPity || 0) >= 35) finalTier = 4;
  else if (effLvl >= 5 && (pet.dropPityCount || 0) >= 12) finalTier = Math.random() < 0.22 ? 3 : 2;
  else {
    const picked = rollWeighted(STAR_DROP_ODDS);
    finalTier = Math.max(0, DROP_TIERS.findIndex((t) => t.id === picked.id));
  }

  const path = [0];
  for (let s = 1; s <= 3; s += 1) {
    if (s === 3) { path.push(finalTier); continue; }
    const prev = path[s - 1];
    if (prev < finalTier && Math.random() < (s === 2 ? 0.62 : 0.42)) path.push(prev + 1);
    else path.push(prev);
  }
  return { effLvl, finalTier, path };
}

function describePulledCard(pulled, prefix = 'NOWA KARTA') {
  if (!pulled) return null;
  if (pulled.jackpot) return '👑 Pełny Klaser 120/120 → +250🪙 +120⚡!';
  if (pulled.isNew) return `★ ${prefix}: ${pulled.card.name}!`;
  return `★ ${pulled.card.name} → +${pulled.dupCoins || 0}🪙 +${pulled.dupPp || 0}⚡`;
}

function grantDropReward(tierIdx) {
  const pet = loadPetState();
  const lines = [];
  let coins = 0; let pp = 0; let emeralds = 0; let xp = 0;
  let featuredPokeCard = null;
  let wonPack = false;
  const r = Math.random();

  if (tierIdx === 0) {
    if (r < 0.60) { coins = 25; lines.push('🪙 +25 Monet'); }
    else { pp = 15; lines.push('⚡ +15 Punktów Mocy'); }
    xp = 8;
  } else if (tierIdx === 1) {
    if (r < 0.48) { coins = 45; lines.push('🪙 +45 Monet'); }
    else if (r < 0.85) { pp = 25; lines.push('⚡ +25 Punktów Mocy'); }
    else { emeralds = 3; lines.push(`💎 +3 ${fmtEmeralds(3)}`); }
    xp = 12;
  } else if (tierIdx === 2) {
    if (r < 0.34) { coins = 80; lines.push('🪙 +80 Monet'); }
    else if (r < 0.62) { pp = 45; lines.push('⚡ +45 Punktów Mocy'); }
    else if (r < 0.80) { emeralds = 6; lines.push(`💎 +6 ${fmtEmeralds(6)}`); }
    else {
      const pulled = grantRolledPokemonCard(rollOnePokemonCard('common'));
      if (pulled) {
        if (pulled.card) featuredPokeCard = pulled.card;
        const msg = describePulledCard(pulled, 'NOWA KARTA');
        if (msg) lines.push(msg);
      }
    }
    xp = 18;
  } else if (tierIdx === 3) {
    if (r < 0.28) { coins = 130; lines.push('🪙 +130 Monet'); }
    else if (r < 0.52) { pp = 75; lines.push('⚡ +75 Punktów Mocy'); }
    else if (r < 0.72) { emeralds = 12; lines.push(`💎 +12 ${fmtEmeralds(12)}`); }
    else {
      const pulled = grantRolledPokemonCard(rollOnePokemonCard('holo'));
      if (pulled) {
        if (pulled.card) featuredPokeCard = pulled.card;
        const msg = describePulledCard(pulled, 'MITYCZNA KARTA');
        if (msg) lines.push(msg);
      }
    }
    xp = 28;
  } else {
    if (r < 0.30) {
      emeralds = 20; coins = 120;
      lines.push(`💎 +20 ${fmtEmeralds(20)}`, '🪙 +120 Monet');
    } else if (r < 0.55) {
      addPokemonPack(1);
      wonPack = true;
      lines.push('PACZKA KART POKÉMON (2 NOWE!)');
    } else {
      const pulled = grantRolledPokemonCard(rollOnePokemonCard('ex_v'));
      if (pulled) {
        if (pulled.card) featuredPokeCard = pulled.card;
        const msg = describePulledCard(pulled, 'LEGENDARNY TRAF');
        if (msg) lines.push(msg);
      }
    }
    xp = 45;
  }

  const freshPet = loadPetState();
  freshPet.coins = (freshPet.coins || 0) + coins;
  freshPet.powerPoints = (freshPet.powerPoints || 0) + pp;
  freshPet.emeralds = (freshPet.emeralds || 0) + emeralds;
  freshPet.xp = (freshPet.xp || 0) + xp;
  freshPet.level = calcLevelFromXp(freshPet.xp);
  freshPet.totalDropsOpened = (freshPet.totalDropsOpened || 0) + 1;
  freshPet.dropPityCount = tierIdx >= 2 ? 0 : (freshPet.dropPityCount || 0) + 1;
  freshPet.dropLegendPity = tierIdx >= 4 ? 0 : (freshPet.dropLegendPity || 0) + 1;

  const saved = savePetState(freshPet, true);
  if (isCloudConfigured()) syncPetState().catch(() => {});
  return { pet: saved, tier: DROP_TIERS[tierIdx], lines, featuredPokeCard, wonPack };
}

/**
 * Wielowarstwowe pęknięcie światła w stylu Brawl Stars:
 * - promienie strzelające ze szczeliny na zewnątrz (light leak wedges),
 * - ostra ciemna rysa głębi + rozbłyskający biały rdzeń!
 */
function renderCracksLayer(step) {
  if (step <= 0) return '';
  const beam1 = '<polygon points="49,6 42,0 59,0 51,6" fill="url(#crkBeam)"/><polygon points="50,8 46,24 55,34 49,47 52,32 49,22" fill="url(#crkBeam)"/>';
  const beam2 = '<polygon points="10,36 0,24 0,48 12,40" fill="url(#crkBeam)"/><polygon points="88,36 100,26 100,48 86,42" fill="url(#crkBeam)"/>';
  const beam3 = '<polygon points="50,94 38,100 62,100 52,92" fill="url(#crkBeam)"/><polygon points="50,50 14,18 32,4 50,50" fill="url(#crkFlare)"/><polygon points="50,50 86,20 96,42 50,50" fill="url(#crkFlare)"/><polygon points="50,50 22,90 50,98 76,90 50,50" fill="url(#crkFlare)"/>';

  const crackPaths = [
    'M50 4 L46 19 L55 28 L49 41',
    'M50 4 L52 14 L60 22',
    'M13 38 L27 42 L34 52 L28 66',
    'M87 37 L73 44 L67 55 L76 68',
    'M50 96 L47 80 L57 70 L51 59',
    'M23 76 L37 68 L44 61'
  ];
  const activeCount = step === 1 ? 2 : (step === 2 ? 4 : 6);
  const paths = crackPaths.slice(0, activeCount);

  return `
    <div class="drp-crack-glow s${step}"></div>
    <svg class="drp-cracks" viewBox="0 0 100 100" aria-hidden="true">
      <defs>
        <linearGradient id="crkBeam" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#ffffff" stop-opacity="0.98"/>
          <stop offset="65%" stop-color="#fff4b0" stop-opacity="0.82"/>
          <stop offset="100%" stop-color="#ffffff" stop-opacity="0"/>
        </linearGradient>
        <radialGradient id="crkFlare" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#ffffff" stop-opacity="0.9"/>
          <stop offset="100%" stop-color="#ffffff" stop-opacity="0"/>
        </radialGradient>
        <filter id="crkGlow" x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="2.1" result="b"/>
          <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
        </filter>
      </defs>
      <g opacity="0.85">${step >= 1 ? beam1 : ''}${step >= 2 ? beam2 : ''}${step >= 3 ? beam3 : ''}</g>
      <g filter="url(#crkGlow)">
        ${paths.map((d) => `<path d="${d}" stroke="rgba(12,18,40,.65)" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="miter" fill="none"/>`).join('')}
        ${paths.map((d) => `<path d="${d}" stroke="var(--drp-col,#ffe84d)" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="miter" fill="none"/>`).join('')}
        ${paths.map((d) => `<path d="${d}" stroke="#ffffff" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="miter" fill="none"/>`).join('')}
      </g>
    </svg>`;
}

function detectSpriteKeyForModal(icon, title = '', lines = []) {
  const joined = `${icon || ''} ${title || ''} ${(lines || []).join(' ')}`.toLowerCase();
  if (icon === '☄️' || joined.includes('chaos drop')) return 'chaosDrop';
  if (icon === '📦' || icon === '🃏' || joined.includes('paczka kart') || joined.includes('paczki kart')) return 'packBooster';
  if (icon === '🌟' || icon === '⭐' || joined.includes('gwiezdny drop')) return 'starrDrop';
  return null;
}

function ensureDropsStyles() {
  const old = document.getElementById('kl-drp-styles');
  if (old) old.remove();
  const s = document.createElement('style'); s.id = 'kl-drp-styles';
  s.textContent = `
    .kl-drp-overlay { position:fixed; inset:0; z-index:10050; overflow:hidden; background:radial-gradient(circle at 50% 48%, var(--drp-bg,#1e3a8a) 0%, #0d1230 62%, #050714 100%); display:flex; align-items:center; justify-content:center; padding:12px; touch-action:manipulation; user-select:none; -webkit-user-select:none; box-sizing:border-box; transition:background .34s ease; }
    .kl-drp-overlay.shake { animation:drpShake .34s cubic-bezier(.36,.07,.19,.97); }
    @keyframes drpShake { 0%,100%{transform:translate3d(0,0,0)} 20%{transform:translate3d(-7px,4px,0) rotate(-.5deg)} 42%{transform:translate3d(7px,-5px,0) rotate(.5deg)} 66%{transform:translate3d(-4px,3px,0)} }
    .drp-rays { position:absolute; left:50%; top:50%; width:170vmax; height:170vmax; transform:translate(-50%,-50%); pointer-events:none; opacity:.28; background:repeating-conic-gradient(from 0deg, var(--drp-col,#ffe84d) 0deg 7deg, transparent 7deg 20deg); animation:drpSpin 24s linear infinite; -webkit-mask-image:radial-gradient(circle,#000 0%,transparent 56%); mask-image:radial-gradient(circle,#000 0%,transparent 56%); }
    @keyframes drpSpin { from{transform:translate(-50%,-50%) rotate(0deg)} to{transform:translate(-50%,-50%) rotate(360deg)} }
    .drp-fx { position:absolute; inset:0; width:100%; height:100%; pointer-events:none; z-index:2; }
    .drp-flash { position:absolute; inset:0; background:#fff; opacity:0; pointer-events:none; z-index:22; transition:opacity .32s ease-out; }
    .drp-flash.on { opacity:.95; transition:none; }
    .drp-shock { position:absolute; left:50%; top:50%; width:76px; height:76px; border-radius:50%; border:6px solid var(--drp-col,#ffe84d); transform:translate(-50%,-50%) scale(.2); opacity:0; pointer-events:none; z-index:16; }
    .drp-shock.go { animation:drpShock .56s cubic-bezier(.16,.88,.32,1) forwards; }
    @keyframes drpShock { 0%{opacity:1;transform:translate(-50%,-50%) scale(.25);border-width:8px} 100%{opacity:0;transform:translate(-50%,-50%) scale(8.2);border-width:1px} }

    .drp-scene { position:relative; z-index:5; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:9px; width:100%; max-width:640px; text-align:center; }
    .drp-banner { font-family:var(--sc-font,system-ui); font-weight:800; font-size:clamp(1.25rem,3.6vw,1.85rem); color:var(--drp-col,#ffe84d); letter-spacing:0.6px; text-transform:uppercase; text-shadow:0 3px 0 #090d1f; }
    .drp-banner.pop { animation:drpBannerPop .32s cubic-bezier(.2,1.45,.35,1); }
    @keyframes drpBannerPop { 0%{transform:scale(.68)} 100%{transform:scale(1)} }
    .drp-star-wrap { position:relative; width:min(48vh, 224px); height:min(48vh, 224px); min-width:155px; min-height:155px; display:flex; align-items:center; justify-content:center; cursor:pointer; touch-action:none; }
    .drp-floor-shadow { position:absolute; bottom:-6px; left:50%; width:58%; height:14%; border-radius:50%; transform:translateX(-50%); background:radial-gradient(ellipse, rgba(0,0,0,.62), transparent 72%); pointer-events:none; }
    .drp-aura { position:absolute; inset:-18%; border-radius:50%; background:radial-gradient(circle, var(--drp-glow,rgba(255,232,77,.6)), transparent 65%); filter:blur(12px); animation:drpAura 1.8s ease-in-out infinite; pointer-events:none; }
    @keyframes drpAura { 0%,100%{transform:scale(.92);opacity:.72} 50%{transform:scale(1.14);opacity:1} }
    .drp-sprite-box { position:relative; width:100%; height:100%; display:flex; align-items:center; justify-content:center; transform-origin:50% 82%; }
    .drp-sprite-box.falling { animation:drpDropIn .64s cubic-bezier(.22,1.25,.35,1) both; }
    .drp-sprite-box.idle { animation:drpFloat 2.1s ease-in-out infinite; }
    .drp-sprite-box.hit { animation:drpSquash .26s cubic-bezier(.2,1.5,.32,1); }
    @keyframes drpDropIn { 0%{transform:translateY(-68vh) scale(.72,1.28);opacity:0} 58%{transform:translateY(10px) scale(1.18,.80);opacity:1} 78%{transform:translateY(-8px) scale(.94,1.08)} 100%{transform:translateY(0) scale(1,1);opacity:1} }
    @keyframes drpFloat { 0%,100%{transform:translateY(0) rotate(-1.5deg)} 50%{transform:translateY(-9px) rotate(1.5deg)} }
    @keyframes drpSquash { 0%{transform:scale(1,1)} 30%{transform:scale(1.24,.76) rotate(-5deg)} 65%{transform:scale(.92,1.12) rotate(4deg)} 100%{transform:scale(1,1)} }
    .drp-img { width:100%; height:100%; object-fit:contain; filter:drop-shadow(0 12px 24px rgba(0,0,0,.55)); pointer-events:none; }
    .drp-crack-glow { position:absolute; inset:6%; border-radius:50%; pointer-events:none; mix-blend-mode:screen; background:repeating-conic-gradient(from 12deg, rgba(255,255,255,.78) 0deg 6deg, transparent 6deg 48deg); animation:drpCrackSpin 5s linear infinite; -webkit-mask-image:radial-gradient(circle, #000 0%, transparent 72%); mask-image:radial-gradient(circle, #000 0%, transparent 72%); }
    .drp-crack-glow.s1 { opacity:.32; }
    .drp-crack-glow.s2 { opacity:.58; animation-duration:3.4s; }
    .drp-crack-glow.s3 { opacity:.92; animation-duration:1.9s; filter:brightness(1.25); }
    @keyframes drpCrackSpin { from{transform:rotate(0deg) scale(1)} to{transform:rotate(360deg) scale(1.14)} }
    .drp-cracks { position:absolute; inset:-4%; width:108%; height:108%; pointer-events:none; mix-blend-mode:screen; animation:drpCrackPulse .52s ease-in-out infinite alternate; }
    @keyframes drpCrackPulse { from{opacity:.78;transform:scale(.99)} to{opacity:1;transform:scale(1.02)} }
    .drp-dots { display:flex; gap:10px; justify-content:center; }
    .drp-dot { width:16px; height:16px; border-radius:50%; border:2.5px solid #090d1f; background:rgba(255,255,255,.18); transition:transform .16s ease, background .16s ease; }
    .drp-dot.on { background:var(--drp-col,#ffe84d); transform:scale(1.2); box-shadow:0 0 12px var(--drp-col,#ffe84d); }
    .drp-sub { font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.86rem; color:#e2e8f0; text-shadow:0 2px 0 #090d1f; }
    .drp-rewards { width:min(92vw, 440px); display:flex; flex-direction:column; gap:6px; align-items:center; }
    .kl-drp-item { width:100%; background:rgba(12,18,40,.86); border:2.5px solid var(--drp-col,#ffd84d); border-radius:12px; padding:8px 12px; font-family:var(--sc-font,system-ui); font-size:0.9rem; font-weight:800; color:#fff5cf; box-shadow:0 4px 0 #090d1f; }
    .kl-drp-pokeprev { position:relative; width:126px; aspect-ratio:63/88; border-radius:11px; border:3.5px solid #ffe84d; overflow:hidden; box-shadow:0 0 28px rgba(255,232,77,.72), 0 8px 20px rgba(0,0,0,.6); margin:2px auto; animation:drpCardPop .42s cubic-bezier(.2,1.35,.35,1); }
    @keyframes drpCardPop { 0%{transform:scale(.45) rotate(-10deg);opacity:0} 100%{transform:scale(1) rotate(0);opacity:1} }
    .kl-drp-pokeprev::after { content:''; position:absolute; inset:0; pointer-events:none; mix-blend-mode:screen; background:linear-gradient(120deg,transparent 15%,rgba(255,255,255,.7) 45%,rgba(92,225,255,.5) 56%,transparent 82%); background-size:240% 240%; animation:drpSheen 2s linear infinite; }
    @keyframes drpSheen { 0%{background-position:200% 0} 100%{background-position:-200% 100%} }
    .kl-drp-pokeprev img { width:100%; height:100%; object-fit:cover; display:block; }

    /* Wspólny modal nagród z prawdziwymi grafikami HD zamiast emotek! */
    .kl-drp-card { width:min(96vw, 660px); max-height:92dvh; overflow-y:auto; border-radius:24px; padding:16px 20px; text-align:center; border:3px solid #12172c; background:linear-gradient(155deg,#253573,#141d42); color:#fff; display:flex; flex-direction:row; align-items:center; justify-content:space-between; gap:18px; box-shadow:0 8px 0 #0d1226, 0 24px 54px rgba(0,0,0,.68); box-sizing:border-box; position:relative; z-index:5; }
    .kl-drp-info { flex:1 1 0%; min-width:0; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:9px; }
    .kl-drp-tier { font-family:var(--sc-font,system-ui); font-size:1.3rem; font-weight:800; text-shadow:0 2.5px 0 #11162a; }
    .kl-drp-rewards { width:100%; display:flex; flex-direction:column; gap:5px; align-items:center; }
    .kl-drp-btn { appearance:none; border:3px solid #12172c; background:linear-gradient(180deg,#ffe047,#e89012); color:#1b1002; font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.96rem; padding:10px 24px; border-radius:14px; cursor:pointer; touch-action:manipulation; box-shadow:0 5px 0 #874104; transform:skewX(-6deg); }
    .kl-drp-btn.blue { background:linear-gradient(180deg,#54d4ff,#1f6ed9); color:#fff; box-shadow:0 5px 0 #0e387a; }
    .kl-drp-btn:active { transform:skewX(-6deg) translateY(3px); box-shadow:0 2px 0 #874104; }
    .kl-rev-ico { width:136px; height:136px; border-radius:22px; flex-shrink:0; display:flex; align-items:center; justify-content:center; font-size:4rem; padding:10px; background:radial-gradient(circle,#5638b8,#1a2252); border:3px solid #ffe047; box-shadow:0 0 28px rgba(255,224,71,.42); animation:klRevPop .35s cubic-bezier(.2,1.3,.4,1); box-sizing:border-box; }
    .kl-rev-ico img { width:100%; height:100%; object-fit:contain; filter:drop-shadow(0 6px 12px rgba(0,0,0,.45)); }
    .kl-rev-shards { display:flex; gap:5px; justify-content:center; align-items:center; }
    .kl-rev-sh { width:24px; height:24px; border-radius:7px; border:2px solid #12172c; background:#12193b; display:flex; align-items:center; justify-content:center; font-size:0.82rem; }
    .kl-rev-sh.on { background:linear-gradient(180deg,#ffe047,#e89012); color:#1b1002; }
    @keyframes klRevPop { 0%{transform:scale(.5) rotate(-8deg);opacity:0} 100%{transform:scale(1) rotate(0);opacity:1} }
    @media (max-width:480px) { .kl-drp-card { flex-direction:column; gap:10px; padding:14px; } }
    @media (prefers-reduced-motion:reduce) { .drp-rays, .drp-aura, .drp-sprite-box, .drp-cracks, .drp-crack-glow { animation:none !important; } }
  `;
  document.head.appendChild(s);
}

function createFxCanvas(parent) {
  const cv = document.createElement('canvas'); cv.className = 'drp-fx'; parent.appendChild(cv);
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
      if (p.shape === 'shard') {
        ctx.beginPath(); ctx.moveTo(0, -p.r * 1.4); ctx.lineTo(p.r * 0.9, p.r * 0.3); ctx.lineTo(-p.r * 0.7, p.r * 1.1); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 1; ctx.stroke();
      } else if (p.shape === 'star') {
        ctx.beginPath();
        for (let k = 0; k < 8; k += 1) {
          const rr = k % 2 === 0 ? p.r * 1.45 : p.r * 0.55;
          const a = (k * Math.PI) / 4;
          if (k === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
          else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
        }
        ctx.closePath(); ctx.fill();
      } else { ctx.fillRect(-p.r, -p.r * 0.5, p.r * 2, p.r); }
      ctx.restore();
    }
  };
  raf = requestAnimationFrame(loop);
  return {
    burst(count, cols, power = 340, cx = cv.width / 2, cy = cv.height / 2, withShards = false) {
      for (let i = 0; i < count; i += 1) {
        const a = Math.random() * Math.PI * 2;
        const sp = power * (0.3 + Math.random() * 0.9);
        const shape = (withShards && i % 2 === 0) ? 'shard' : (i % 3 === 0 ? 'star' : 'rect');
        parts.push({ x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 90, g: shape === 'shard' ? 460 : 340, r: 4.5 + Math.random() * 5.5, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 14, life: 0.75 + Math.random() * 0.6, max: 1.35, col: cols[i % cols.length], shape });
      }
    },
    destroy() { stopped = true; cancelAnimationFrame(raf); window.removeEventListener('resize', resize); }
  };
}

export function openRewardRevealModal({
  title = '🎁 ODEBRANO NAGRODĘ!', icon = '🎁', lines = [],
  shardsAfter = null, dropReady = false, packReady = false,
  onOpenDrop = null, onOpenPack = null, onClose = null
} = {}) {
  ensureDropsStyles();
  hapticChest();
  const spriteKey = detectSpriteKeyForModal(icon, title, lines);
  const overlay = document.createElement('div');
  overlay.className = 'kl-drp-overlay';
  const hasAction = Boolean(dropReady || packReady);
  const shBarHtml = shardsAfter !== null
    ? `<div style="font-size:0.78rem;color:#c7d8ff;font-weight:800;">Postęp do Dropu: ${dropReady ? '7 / 7 GOTOWY!' : `${shardsAfter} / ${DROP_SHARDS_NEEDED}`}</div>
       <div class="kl-rev-shards">${Array.from({ length: DROP_SHARDS_NEEDED }, (_, i) => `<span class="kl-rev-sh ${(dropReady || i < shardsAfter) ? 'on' : ''}">★</span>`).join('')}</div>`
    : '';
  // Czyścimy brzydkie emotki kartonu/jokera/komety z linii tekstu
  const cleanLines = lines.map((ln) => String(ln).replace(/[📦🃏]/g, '★').replace(/☄️/g, '✦'));

  overlay.innerHTML = `
    <div class="drp-rays"></div>
    <div class="kl-drp-card" role="dialog" aria-modal="true" aria-label="Odebrano nagrodę">
      <div class="kl-rev-ico" id="kl-rev-ico">${spriteKey ? '' : icon}</div>
      <div class="kl-drp-info">
        <div class="kl-drp-tier" style="color:#ffe454;">${escapeHtml(title)}</div>
        <div class="kl-drp-rewards">${cleanLines.map((ln) => `<div class="kl-drp-item">${escapeHtml(ln)}</div>`).join('')}</div>
        ${shBarHtml}
        <div style="display:flex;gap:10px;flex-wrap:wrap;justify-content:center;margin-top:4px;">
          ${packReady ? '<button type="button" class="kl-drp-btn" id="kl-rev-pack">OTWÓRZ PACZKĘ!</button>' : ''}
          ${dropReady ? '<button type="button" class="kl-drp-btn" id="kl-rev-drop">OTWÓRZ DROP!</button>' : ''}
          <button type="button" class="kl-drp-btn ${hasAction ? 'blue' : ''}" id="kl-rev-ok">SUPER!</button>
        </div>
      </div>
    </div>`;
  const mountHost = document.fullscreenElement || document.webkitFullscreenElement || document.body;
  mountHost.appendChild(overlay);

  if (spriteKey) {
    const host = overlay.querySelector('#kl-rev-ico');
    loadCleanUiSprite(spriteKey, 360).then((sp) => {
      if (!overlay.isConnected || !host) return;
      if (sp?.url) host.innerHTML = `<img src="${sp.url}" alt="" />`;
      else host.textContent = icon;
    });
  }

  const close = () => { overlay.remove(); onClose?.(); };
  overlay.querySelector('#kl-rev-ok')?.addEventListener('click', () => { hapticTap(); close(); });
  overlay.querySelector('#kl-rev-pack')?.addEventListener('click', () => {
    hapticTap(); overlay.remove();
    if (typeof onOpenPack === 'function') onOpenPack();
    else { const opened = openPokemonPackModal({ consumeInventory: true, onDone: () => onClose?.() }); if (!opened) onClose?.(); }
  });
  overlay.querySelector('#kl-rev-drop')?.addEventListener('click', () => {
    hapticTap(); overlay.remove();
    if (typeof onOpenDrop === 'function') onOpenDrop();
    else openStarDropModal({ onComplete: () => onClose?.() });
  });
}

export function openStarDropModal({ drop = null, onComplete = null } = {}) {
  ensureDropsStyles();
  try { window.screen?.orientation?.lock?.('landscape')?.catch?.(() => {}); } catch { /* ok */ }

  const petBefore = loadPetState();
  const targetDrop = drop ? (consumePendingDrop(drop.id) || drop) : (consumePendingDrop() || { level: 5, stars: 2, therapyMode: 'dichoptic' });
  const outcome = rollDropOutcome(targetDrop, petBefore);
  const openedInsideGame = Boolean(document.getElementById('game-stage'));
  if (!openedInsideGame) pauseAllThreeViewports();

  let clicks = 0; let rewardData = null; let closed = false; let upgradeMsg = '';
  const curTier = () => DROP_TIERS[outcome.path[Math.min(3, clicks)]] || DROP_TIERS[0];

  const overlay = document.createElement('div');
  overlay.className = 'kl-drp-overlay';
  overlay.innerHTML = `
    <div class="drp-rays"></div>
    <div class="drp-shock" id="drp-shock"></div>
    <div class="drp-flash" id="drp-flash"></div>
    <div class="drp-scene" id="drp-scene" role="dialog" aria-modal="true" aria-label="Gwiezdny Drop"></div>`;
  const mountHost = document.fullscreenElement || document.webkitFullscreenElement || document.getElementById('game-stage') || document.body;
  mountHost.appendChild(overlay);

  const fx = createFxCanvas(overlay);
  const sceneEl = overlay.querySelector('#drp-scene');
  const flashEl = overlay.querySelector('#drp-flash');
  const shockEl = overlay.querySelector('#drp-shock');

  const applyTheme = (tier) => {
    overlay.style.setProperty('--drp-col', tier.color);
    overlay.style.setProperty('--drp-bg', tier.bg);
    overlay.style.setProperty('--drp-glow', tier.glow);
  };
  const doFlash = () => { flashEl.classList.add('on'); window.setTimeout(() => flashEl.classList.remove('on'), 60); };
  const doShock = () => { shockEl.classList.remove('go'); void shockEl.offsetWidth; shockEl.classList.add('go'); };
  const doShake = () => { overlay.classList.remove('shake'); void overlay.offsetWidth; overlay.classList.add('shake'); };

  const tierUrls = {};
  const uniqueIds = [...new Set(outcome.path.map((i) => DROP_TIERS[i]?.id).filter(Boolean))];
  let started = false;

  const startFirstFrame = () => {
    if (started || closed) return;
    started = true;
    renderTapState('falling');
  };

  // Najpierw błyskawicznie ładujemy kolor początkowy (zero brzydkiego trójkąta na 0. klatce!)
  applyTheme(curTier());
  const firstId = curTier().id;
  Promise.race([
    loadTintedStarDrop(firstId, 640),
    new Promise((res) => window.setTimeout(() => res(null), 900))
  ]).then((url) => {
    if (url) tierUrls[firstId] = url;
    startFirstFrame();
    // Resztę kolorów tego dropu dogrywamy cicho w tle
    uniqueIds.forEach((tid) => {
      if (tierUrls[tid]) return;
      loadTintedStarDrop(tid, 640).then((u) => {
        if (!closed && u) {
          tierUrls[tid] = u;
          const img = sceneEl.querySelector('#drp-img');
          if (img && curTier().id === tid) img.src = u;
        }
      });
    });
  });

  function renderTapState(mode = 'idle') {
    const tier = curTier();
    applyTheme(tier);
    const src = tierUrls[tier.id] || UI_SPRITES.starrDrop;

    sceneEl.innerHTML = `
      <div class="drp-banner ${mode === 'hit' ? 'pop' : ''}">${tier.stars} ${escapeHtml(tier.name)}</div>
      <div class="drp-star-wrap" id="drp-tap">
        <div class="drp-aura"></div>
        <div class="drp-floor-shadow"></div>
        <div class="drp-sprite-box ${mode}" id="drp-box">
          <img id="drp-img" class="drp-img" src="${src}" alt="Gwiezdny Drop" draggable="false" />
          ${renderCracksLayer(clicks)}
        </div>
      </div>
      <div class="drp-dots">${[0, 1, 2, 3].map((i) => `<span class="drp-dot ${i < clicks ? 'on' : ''}"></span>`).join('')}</div>
      <div class="drp-sub">${escapeHtml(upgradeMsg || `STUKNIJ ${4 - clicks}×, ABY OTWORZYĆ!`)}</div>`;

    const tapArea = sceneEl.querySelector('#drp-tap');
    const box = sceneEl.querySelector('#drp-box');
    if (mode === 'falling') {
      window.setTimeout(() => { if (!closed && box.isConnected) { box.classList.remove('falling'); box.classList.add('idle'); } }, 650);
    } else if (mode === 'hit') {
      window.setTimeout(() => { if (!closed && box.isConnected) { box.classList.remove('hit'); box.classList.add('idle'); } }, 280);
    }

    tapArea?.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      handleTap(e.clientX, e.clientY);
    });
  }

  function renderRevealState() {
    const tier = DROP_TIERS[outcome.finalTier];
    applyTheme(tier);
    const cardPrev = rewardData.featuredPokeCard
      ? `<div class="kl-drp-pokeprev"><img src="${escapeHtml(rewardData.featuredPokeCard.img)}" alt="${escapeHtml(rewardData.featuredPokeCard.name)}" onerror="this.parentElement.style.display='none';" /></div>`
      : '';
    sceneEl.innerHTML = `
      <div class="drp-banner pop">${tier.stars} ${escapeHtml(tier.name)}!</div>
      ${cardPrev}
      <div class="drp-rewards">${rewardData.lines.map((ln) => `<div class="kl-drp-item">${escapeHtml(ln)}</div>`).join('')}</div>
      <button type="button" class="kl-drp-btn" id="kl-drp-done">${rewardData.wonPack ? 'OTWÓRZ PACZKĘ!' : 'ZBIERAM!'}</button>`;

    sceneEl.querySelector('#kl-drp-done')?.addEventListener('click', () => {
      if (closed) return;
      closed = true; fx.destroy(); overlay.remove();
      if (rewardData?.wonPack) {
        const opened = openPokemonPackModal({
          consumeInventory: true,
          onDone: () => {
            if (!document.getElementById('game-stage')) resumeAllThreeViewports();
            onComplete?.(rewardData);
          }
        });
        if (opened) return;
      }
      if (!document.getElementById('game-stage')) resumeAllThreeViewports();
      onComplete?.(rewardData);
    });
  }

  function handleTap(cx = window.innerWidth / 2, cy = window.innerHeight / 2) {
    if (closed || clicks >= 4) return;
    const prevIdx = curTier().idx;
    clicks += 1;
    const nextTier = curTier();

    if (clicks >= 4) {
      hapticChest();
      rewardData = grantDropReward(outcome.finalTier);
      doFlash(); doShock(); doShake();
      fx.burst(outcome.finalTier >= 3 ? 120 : 85, [nextTier.color, '#ffffff', '#ffe84d', '#5ce1ff'], 480, cx, cy, true);
      renderRevealState();
      return;
    }

    if (nextTier.idx > prevIdx) {
      hapticDropUpgrade();
      upgradeMsg = `AWANS! ${nextTier.name}!`;
      doFlash(); doShock(); doShake();
      fx.burst(55, [nextTier.color, '#ffffff', '#ffe84d'], 380, cx, cy, true);
    } else {
      hapticDropStep();
      upgradeMsg = '';
      doShake();
      fx.burst(28, [nextTier.color, '#ffffff'], 290, cx, cy, true);
    }
    renderTapState('hit');
  }
}