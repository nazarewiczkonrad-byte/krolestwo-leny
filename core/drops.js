/**
 * Królestwo Leny v17.1 — 3D Gwiezdny Drop w ekonomii Brawl Stars 2026 × Karty Pokémon!
 * Zero duplikatów | Poprawna odmiana Emeraldów | Płynne przejście prosto do otwierania Paczki!
 * Prawdziwe szanse STAR_DROP_ODDS (50% / 28% / 15% / 5% / 2%) | Pity chroniące przed pechem.
 */

import {
  clamp, loadParentConfig, loadPetState, savePetState,
  consumePendingDrop, calcLevelFromXp, DROP_SHARDS_NEEDED
} from './storage.js';
import { addPokemonPack } from './petstate.js';
import { STAR_DROP_ODDS, rollWeighted } from './economy.js';
import { rollOnePokemonCard, grantRolledPokemonCard } from './pokemon_cards.js';
import { openPokemonPackModal } from './pokemon_binder.js';
import { drawStar, drawCircle } from './optics.js';
import { pauseAllThreeViewports, resumeAllThreeViewports } from './three_engine.js';
import { createThreeDropStage } from './three_drop.js';
import { hapticDropStep, hapticDropUpgrade, hapticChest, hapticTap } from './haptics.js';
import { isCloudConfigured, syncPetState } from './cloud.js';

export const DROP_TIERS = Object.freeze([
  { id: 'rare',       idx: 0, name: 'RZADKI',        stars: '★',     color: '#4ade80', glow: 'rgba(74,222,128,.36)' },
  { id: 'super_rare', idx: 1, name: 'BARDZO RZADKI', stars: '★★',    color: '#38bdf8', glow: 'rgba(56,189,248,.44)' },
  { id: 'epic',       idx: 2, name: 'EPICKI',        stars: '★★★',   color: '#c084fc', glow: 'rgba(192,132,252,.52)' },
  { id: 'mythic',     idx: 3, name: 'MITYCZNY',      stars: '★★★★',  color: '#fb7185', glow: 'rgba(251,113,133,.58)' },
  { id: 'legendary',  idx: 4, name: 'LEGENDARNY',    stars: '★★★★★', color: '#ffe84d', glow: 'rgba(255,232,77,.68)' }
]);

// Zachowane dla kompatybilności importów w starszych plikach (np. playercard.js)
export const COLLECTIBLE_CARDS = Object.freeze([
  { id: 'c_cat_hero',   ico: '🐶', name: 'Piorun',          rarity: 'common' },
  { id: 'c_star_fruit', ico: '⭐', name: 'Gwiazdka',        rarity: 'common' },
  { id: 'c_moon_lamp',  ico: '🌙', name: 'Księżyc',         rarity: 'common' },
  { id: 'c_rocket_rg',  ico: '🚀', name: 'Rakieta',         rarity: 'rare' },
  { id: 'c_crown',      ico: '👑', name: 'Korona Leny',     rarity: 'legendary', holo: true }
]);

function escapeHtml(s) { return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }

export function fmtEmeralds(n) {
  const v = Math.abs(Math.round(Number(n) || 0));
  if (v === 1) return 'Emerald';
  const mod10 = v % 10; const mod100 = v % 100;
  if (mod10 >= 2 && mod10 <= 4 && !(mod100 >= 12 && mod100 <= 14)) return 'Emeraldy';
  return 'Emeraldów';
}

function getEffectiveDropLevel(drop) {
  if (drop?.isPlGame) { const locks = Number(drop.plLocks) || 0; return locks >= 5 ? 8 : (locks >= 3 ? 6 : 4); }
  return Math.round(clamp(drop?.level, 1, 10, 5));
}

function rollDropOutcome(drop, pet) {
  const effLvl = getEffectiveDropLevel(drop);
  let finalTier = 0;

  if (effLvl >= 5 && (pet.dropLegendPity || 0) >= 35) {
    finalTier = 4; // Legendarny pity po długim pechu (35 dropów)
  } else if (effLvl >= 5 && (pet.dropPityCount || 0) >= 12) {
    finalTier = Math.random() < 0.22 ? 3 : 2;
  } else {
    const picked = rollWeighted(STAR_DROP_ODDS);
    finalTier = Math.max(0, DROP_TIERS.findIndex((t) => t.id === picked.id));
  }

  const startTier = 0;
  const path = [startTier];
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
  if (pulled.isNew) return `🃏 ${prefix}: ${pulled.card.name}!`;
  return `🃏 ${pulled.card.name} → +${pulled.dupCoins || 0}🪙 +${pulled.dupPp || 0}⚡`;
}

function grantDropReward(tierIdx) {
  const pet = loadPetState();
  const lines = [];
  let coins = 0; let pp = 0; let emeralds = 0; let xp = 0;
  let featuredPokeCard = null;
  let wonPack = false;
  const r = Math.random();

  if (tierIdx === 0) {
    // RZADKI (50%)
    if (r < 0.60) { coins = 25; lines.push('🪙 +25 Monet'); }
    else { pp = 15; lines.push('⚡ +15 Punktów Mocy'); }
    xp = 8;
  } else if (tierIdx === 1) {
    // BARDZO RZADKI (28%)
    if (r < 0.48) { coins = 45; lines.push('🪙 +45 Monet'); }
    else if (r < 0.85) { pp = 25; lines.push('⚡ +25 Punktów Mocy'); }
    else { emeralds = 3; lines.push(`💎 +3 ${fmtEmeralds(3)}`); }
    xp = 12;
  } else if (tierIdx === 2) {
    // EPICKI (15%)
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
    // MITYCZNY (5%)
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
    // LEGENDARNY (2%) — Paczka Kart wypada jako czysta, główna nagroda!
    if (r < 0.30) {
      emeralds = 20; coins = 120;
      lines.push(`💎 +20 ${fmtEmeralds(20)}`, '🪙 +120 Monet');
    } else if (r < 0.55) {
      addPokemonPack(1);
      wonPack = true;
      lines.push('📦 PACZKA KART POKÉMON (2 NOWE!)');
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

function ensureDropsStyles() {
  let style = document.getElementById('kl-drp-styles');
  if (!style) { style = document.createElement('style'); style.id = 'kl-drp-styles'; document.head.appendChild(style); }
  style.textContent = `
    .kl-drp-overlay { position:fixed; inset:0; z-index:10050; background:radial-gradient(circle at 50% 45%,rgba(38,52,130,.97),rgba(9,13,34,.99)); display:flex; align-items:center; justify-content:center; padding:12px; touch-action:manipulation; user-select:none; -webkit-user-select:none; box-sizing:border-box; }
    .kl-drp-card { width:min(96vw, 680px); max-height:92dvh; overflow-y:auto; border-radius:24px; padding:16px 20px; text-align:center; border:3px solid #12172c; background:linear-gradient(155deg,#253573,#141d42); color:#fff; display:flex; flex-direction:row; align-items:center; justify-content:space-between; gap:18px; box-shadow:0 8px 0 #0d1226, 0 24px 54px rgba(0,0,0,.68); box-sizing:border-box; }
    .kl-drp-stage { width:min(44%, 275px); min-width:210px; height:min(76vh, 240px); min-height:190px; flex-shrink:0; border-radius:18px; overflow:hidden; cursor:pointer; touch-action:none; background:radial-gradient(circle,rgba(255,255,255,.10),rgba(10,14,34,.48)); border:2.5px solid #12172c; }
    .kl-drp-info { flex:1 1 0%; min-width:0; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:9px; }
    .kl-drp-sub { font-size:0.9rem; color:#d7e5ff; font-weight:800; }
    .kl-drp-tier { font-family:var(--sc-font,system-ui); font-size:1.45rem; font-weight:800; letter-spacing:0.6px; text-shadow:0 2.5px 0 #11162a; }
    .kl-drp-dots { display:flex; gap:10px; justify-content:center; }
    .kl-drp-dot { width:16px; height:16px; border-radius:50%; border:2.5px solid #12172c; background:rgba(255,255,255,.16); transition:transform .15s ease, background .15s ease; }
    .kl-drp-dot.on { background:#ffe047; transform:scale(1.18); box-shadow:0 0 10px rgba(255,224,71,.7); }
    .kl-drp-rewards { width:100%; display:flex; flex-direction:column; gap:5px; margin:2px 0; align-items:center; }
    .kl-drp-item { width:100%; background:rgba(12,18,40,.78); border:2px solid #ffd84d; border-radius:11px; padding:6px 10px; font-size:0.86rem; font-weight:800; color:#fff0b5; }
    .kl-drp-pokeprev { position:relative; width:96px; aspect-ratio:63/88; border-radius:9px; border:3px solid #ffe84d; overflow:hidden; box-shadow:0 0 20px rgba(255,232,77,.65), 0 6px 18px rgba(0,0,0,.55); margin:2px auto; }
    .kl-drp-pokeprev::after { content:''; position:absolute; inset:0; pointer-events:none; mix-blend-mode:screen; background:linear-gradient(120deg, transparent 15%, rgba(255,255,255,.65) 45%, rgba(92,225,255,.45) 55%, transparent 80%); background-size:240% 240%; animation:klDrpSheen 2.1s linear infinite; }
    @keyframes klDrpSheen { 0% { background-position:200% 0; } 100% { background-position:-200% 100%; } }
    .kl-drp-pokeprev img { width:100%; height:100%; object-fit:cover; display:block; }
    .kl-drp-btn { appearance:none; border:3px solid #12172c; background:linear-gradient(180deg,#ffe047,#e89012); color:#1b1002; font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.96rem; padding:10px 22px; border-radius:14px; cursor:pointer; touch-action:manipulation; box-shadow:0 5px 0 #874104; transform:skewX(-6deg); }
    .kl-drp-btn.blue { background:linear-gradient(180deg,#54d4ff,#1f6ed9); color:#fff; box-shadow:0 5px 0 #0e387a; }
    .kl-drp-btn:active { transform:skewX(-6deg) translateY(3px); box-shadow:0 2px 0 #874104; }
    .kl-rev-ico { width:136px; height:136px; border-radius:22px; flex-shrink:0; display:flex; align-items:center; justify-content:center; font-size:4rem; background:radial-gradient(circle,#5638b8,#1a2252); border:3px solid #ffe047; box-shadow:0 0 28px rgba(255,224,71,.42); animation:klRevPop .35s cubic-bezier(.2,1.3,.4,1); }
    .kl-rev-shards { display:flex; gap:5px; justify-content:center; align-items:center; margin:2px 0; }
    .kl-rev-sh { width:24px; height:24px; border-radius:7px; border:2px solid #12172c; background:#12193b; display:flex; align-items:center; justify-content:center; font-size:0.82rem; }
    .kl-rev-sh.on { background:linear-gradient(180deg,#ffe047,#e89012); color:#1b1002; }
    @keyframes klRevPop { 0% { transform:scale(.5) rotate(-8deg); opacity:0; } 100% { transform:scale(1) rotate(0); opacity:1; } }
    @media (max-width: 480px) { .kl-drp-card { flex-direction:column; gap:10px; padding:14px; } .kl-drp-stage { width:100%; max-width:250px; height:190px; } }
  `;
}

export function openRewardRevealModal({
  title = '🎁 ODEBRANO NAGRODĘ!', icon = '🎁', lines = [],
  shardsAfter = null, dropReady = false, packReady = false,
  onOpenDrop = null, onOpenPack = null, onClose = null
} = {}) {
  ensureDropsStyles();
  hapticChest();
  const overlay = document.createElement('div');
  overlay.className = 'kl-drp-overlay';
  const hasAction = Boolean(dropReady || packReady);
  const shBarHtml = shardsAfter !== null
    ? `<div style="font-size:0.78rem;color:#c7d8ff;font-weight:800;">Postęp do Dropu: ${dropReady ? '7 / 7 GOTOWY!' : `${shardsAfter} / ${DROP_SHARDS_NEEDED}`}</div>
       <div class="kl-rev-shards">${Array.from({ length: DROP_SHARDS_NEEDED }, (_, i) => `<span class="kl-rev-sh ${(dropReady || i < shardsAfter) ? 'on' : ''}">★</span>`).join('')}</div>`
    : '';
  overlay.innerHTML = `
    <div class="kl-drp-card" role="dialog" aria-modal="true" aria-label="Odebrano nagrodę">
      <div class="kl-rev-ico">${icon}</div>
      <div class="kl-drp-info">
        <div class="kl-drp-tier" style="color:#ffe454;font-size:1.22rem;">${escapeHtml(title)}</div>
        <div class="kl-drp-rewards">${lines.map((ln) => `<div class="kl-drp-item">${escapeHtml(ln)}</div>`).join('')}</div>
        ${shBarHtml}
        <div style="display:flex;gap:10px;flex-wrap:wrap;justify-content:center;margin-top:4px;">
          ${packReady ? '<button type="button" class="kl-drp-btn" id="kl-rev-pack">📦 OTWÓRZ PACZKĘ!</button>' : ''}
          ${dropReady ? '<button type="button" class="kl-drp-btn" id="kl-rev-drop">🌟 OTWÓRZ DROP!</button>' : ''}
          <button type="button" class="kl-drp-btn ${hasAction ? 'blue' : ''}" id="kl-rev-ok">✨ SUPER!</button>
        </div>
      </div>
    </div>`;
  const mountHost = document.fullscreenElement || document.webkitFullscreenElement || document.body;
  mountHost.appendChild(overlay);
  const close = () => { overlay.remove(); onClose?.(); };
  overlay.querySelector('#kl-rev-ok')?.addEventListener('click', () => { hapticTap(); close(); });
  overlay.querySelector('#kl-rev-pack')?.addEventListener('click', () => {
    hapticTap(); overlay.remove();
    if (typeof onOpenPack === 'function') onOpenPack();
    else {
      const opened = openPokemonPackModal({ consumeInventory: true, onDone: () => onClose?.() });
      if (!opened) onClose?.();
    }
  });
  overlay.querySelector('#kl-rev-drop')?.addEventListener('click', () => {
    hapticTap(); overlay.remove();
    if (typeof onOpenDrop === 'function') onOpenDrop();
    else openStarDropModal({ onComplete: () => onClose?.() });
  });
}

function mountDropFallback2D(stageHost, { getState, onTap }) {
  stageHost.innerHTML = '';
  const cv = document.createElement('canvas'); cv.width = 280; cv.height = 220;
  cv.style.cssText = 'width:100%;height:100%;display:block;cursor:pointer;';
  stageHost.appendChild(cv); cv.addEventListener('click', onTap);
  const ctx = cv.getContext('2d'); const particles = [];
  let pulse = 0; let rafId = 0; let stopped = false; let last = performance.now();
  const tick = (now) => {
    if (stopped) return; rafId = requestAnimationFrame(tick);
    const dt = Math.min(0.04, Math.max(0.001, (now - last) / 1000)); last = now;
    if (pulse > 0) pulse = Math.max(0, pulse - dt * 3.4);
    const { clicks, tier } = getState();
    ctx.fillStyle = '#141c40'; ctx.fillRect(0, 0, 280, 220);
    const cx = 140; const cy = 110; const sc = 1 + pulse * 0.25 + clicks * 0.05 + Math.sin(now * 0.006) * 0.04;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(now * 0.0012); ctx.fillStyle = tier.glow;
    for (let i = 0; i < 6; i += 1) { ctx.rotate(Math.PI / 3); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-16, -95); ctx.lineTo(16, -95); ctx.closePath(); ctx.fill(); }
    ctx.restore();
    drawCircle(ctx, cx, cy, 46 * sc + 12, tier.glow, null);
    drawStar(ctx, cx, cy, 46 * sc, tier.color, '#12172c', clicks >= 4 ? 6 : 5, 3, Math.sin(now * 0.003) * 0.12);
    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const p = particles[i]; p.life -= dt; if (p.life <= 0) { particles.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt; ctx.globalAlpha = clamp(p.life / 0.75, 0, 1, 0);
      ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
    }
  };
  rafId = requestAnimationFrame(tick);
  return {
    setStep() { pulse = 1; },
    explode(tierIdx) {
      pulse = 1; const col = DROP_TIERS[tierIdx]?.color || '#ffe84d';
      for (let i = 0; i < 24; i += 1) { const a = (Math.PI * 2 * i) / 24; const sp = 90 + Math.random() * 140; particles.push({ x: 140, y: 110, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.75, r: 4.5, color: i % 2 === 0 ? col : '#fff' }); }
    },
    dispose() { stopped = true; cancelAnimationFrame(rafId); cv.removeEventListener('click', onTap); }
  };
}

export function openStarDropModal({ drop = null, onComplete = null } = {}) {
  ensureDropsStyles();
  try { window.screen?.orientation?.lock?.('landscape')?.catch?.(() => {}); } catch { /* ok */ }

  const petBefore = loadPetState();
  const targetDrop = drop ? (consumePendingDrop(drop.id) || drop) : (consumePendingDrop() || { level: 5, stars: 2, therapyMode: 'dichoptic' });
  const outcome = rollDropOutcome(targetDrop, petBefore);
  const openedInsideGame = Boolean(document.getElementById('game-stage'));
  if (!openedInsideGame) pauseAllThreeViewports();

  let clicks = 0; let upgradeBanner = ''; let rewardData = null; let closed = false; let stageCtrl = null;
  const curTier = () => DROP_TIERS[outcome.path[Math.min(3, clicks)]] || DROP_TIERS[0];

  const overlay = document.createElement('div');
  overlay.className = 'kl-drp-overlay';
  overlay.innerHTML = `
    <div class="kl-drp-card" role="dialog" aria-modal="true" aria-label="Gwiezdny Drop">
      <div class="kl-drp-stage" id="kl-drp-stage"></div>
      <div class="kl-drp-info">
        <div class="kl-drp-sub" id="kl-drp-sub"></div>
        <div class="kl-drp-tier" id="kl-drp-tier"></div>
        <div class="kl-drp-dots" id="kl-drp-dots"></div>
        <div id="kl-drp-meta" style="font-size:0.82rem;color:#b8c8ec;font-weight:800;"></div>
        <div class="kl-drp-rewards hidden" id="kl-drp-rewards"></div>
        <button type="button" class="kl-drp-btn hidden" id="kl-drp-done">✨ ZBIERAM!</button>
      </div>
    </div>`;

  const mountHost = document.fullscreenElement || document.webkitFullscreenElement || document.getElementById('game-stage') || document.body;
  mountHost.appendChild(overlay);

  const stageHost = overlay.querySelector('#kl-drp-stage');
  const subEl = overlay.querySelector('#kl-drp-sub');
  const tierEl = overlay.querySelector('#kl-drp-tier');
  const dotsEl = overlay.querySelector('#kl-drp-dots');
  const metaEl = overlay.querySelector('#kl-drp-meta');
  const rewEl = overlay.querySelector('#kl-drp-rewards');
  const doneBtn = overlay.querySelector('#kl-drp-done');

  function updateInfoUi() {
    const tier = curTier(); const isOpened = clicks >= 4;
    subEl.textContent = isOpened ? '🎉 NAGRODA Z GWIEZDNEGO DROPU!' : (upgradeBanner || '👈 Stuknij 4 razy w Gwiazdę!');
    tierEl.textContent = `${tier.stars} ${tier.name}`; tierEl.style.color = tier.color;
    dotsEl.classList.toggle('hidden', isOpened); metaEl.classList.toggle('hidden', isOpened);
    if (!isOpened) {
      dotsEl.innerHTML = [0, 1, 2, 3].map((i) => `<span class="kl-drp-dot ${i < clicks ? 'on' : ''}"></span>`).join('');
      metaEl.textContent = `Stuknięcia: ${clicks}/4`;
    } else if (rewardData) {
      const cardPrev = rewardData.featuredPokeCard
        ? `<div class="kl-drp-pokeprev"><img src="${escapeHtml(rewardData.featuredPokeCard.img)}" alt="${escapeHtml(rewardData.featuredPokeCard.name)}" onerror="this.parentElement.style.display='none';" /></div>`
        : '';
      rewEl.innerHTML = cardPrev + rewardData.lines.map((ln) => `<div class="kl-drp-item">${escapeHtml(ln)}</div>`).join('');
      rewEl.classList.remove('hidden');
      doneBtn.textContent = rewardData.wonPack ? '📦 OTWÓRZ PACZKĘ!' : '✨ ZBIERAM!';
      doneBtn.classList.remove('hidden');
    }
  }

  function handleTap() {
    if (closed || clicks >= 4) return;
    const prevIdx = curTier().idx; clicks += 1; const nextTier = curTier();
    if (clicks >= 4) { hapticChest(); rewardData = grantDropReward(outcome.finalTier); upgradeBanner = ''; stageCtrl?.explode(outcome.finalTier); }
    else if (nextTier.idx > prevIdx) { hapticDropUpgrade(); upgradeBanner = `✨ AWANS! ${nextTier.name}!`; stageCtrl?.setStep(clicks, nextTier.idx, true); }
    else { hapticDropStep(); upgradeBanner = ''; stageCtrl?.setStep(clicks, nextTier.idx, false); }
    updateInfoUi();
  }

  doneBtn.addEventListener('click', () => {
    if (closed) return;
    closed = true; stageCtrl?.dispose(); stageCtrl = null; overlay.remove();
    // Jeśli z Dropu wypadła Paczka Kart — od razu przechodzimy do jej otwierania!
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

  updateInfoUi();
  const cfg = loadParentConfig();
  if (cfg.quality3d === '2d') {
    stageCtrl = mountDropFallback2D(stageHost, { getState: () => ({ clicks, tier: curTier() }), onTap: handleTap });
  } else {
    createThreeDropStage(stageHost, { quality: cfg.quality3d === 'high' ? 'high' : 'auto', initialTierIdx: curTier().idx, onTap: handleTap })
      .then((ctrl) => { if (closed) { ctrl?.dispose(); return; } stageCtrl = ctrl || mountDropFallback2D(stageHost, { getState: () => ({ clicks, tier: curTier() }), onTap: handleTap }); })
      .catch(() => { if (!closed) stageCtrl = mountDropFallback2D(stageHost, { getState: () => ({ clicks, tier: curTier() }), onTap: handleTap }); });
  }
}