/**
 * Królestwo Leny v8.01 — 3D Gwiezdny Drop w stylu Brawl Stars (Starr Drop 3D + Fullscreen Fix + Stały Poziom)
 * Poprawka: natychmiastowe otwieranie nad Fullscreenem gry + zawsze poziomy układ 2-kolumnowy
 */

import {
  clamp,
  getTodayKey,
  loadParentConfig,
  loadPetState,
  savePetState,
  consumePendingDrop,
  calcLevelFromXp,
  TRICK_IDS,
  ROOM_DECOR_IDS
} from './storage.js';
import { drawStar, drawCircle } from './optics.js';
import { pauseAllThreeViewports, resumeAllThreeViewports } from './three_engine.js';
import { createThreeDropStage } from './three_drop.js';
import { hapticDropStep, hapticDropUpgrade, hapticChest } from './haptics.js';
import { isCloudConfigured, syncPetState } from './cloud.js';

export const DROP_TIERS = Object.freeze([
  { id: 'common',    idx: 0, name: 'ZWYKŁY',     stars: '★',     color: '#4ade80', bg: 'rgba(22,72,48,.92)',  glow: 'rgba(74,222,128,.36)' },
  { id: 'rare',      idx: 1, name: 'NIEZWYKŁY',  stars: '★★',    color: '#60a5fa', bg: 'rgba(24,52,96,.92)',  glow: 'rgba(96,165,250,.44)' },
  { id: 'epic',      idx: 2, name: 'EPICKI',     stars: '★★★',   color: '#c084fc', bg: 'rgba(58,28,88,.92)',  glow: 'rgba(192,132,252,.52)' },
  { id: 'mythic',    idx: 3, name: 'MITYCZNY',   stars: '★★★★',  color: '#fb7185', bg: 'rgba(84,22,44,.94)',  glow: 'rgba(251,113,133,.58)' },
  { id: 'legendary', idx: 4, name: 'LEGENDARNY', stars: '★★★★★', color: '#facc15', bg: 'rgba(78,56,14,.95)',  glow: 'rgba(250,204,21,.68)' }
]);

const TRICK_NAMES = Object.freeze({
  spin: '🌀 Obrót 360°', flip: '🤸 Super Fikołek', dance: '💃 Taniec Gwiazd',
  wink_heart: '😉 Mrugnięcie z Serduszkiem', juggle: '🤹 Żonglowanie Gwiazdkami'
});

const DECOR_NAMES = Object.freeze({
  decor_pillow: '🛋️ Kolorowa Poduszka', decor_bear: '🧸 Pluszowy Miś',
  decor_lamp: '🏮 Magiczna Lampka', decor_shelf: '📚 Półka ze Skarbami',
  decor_poster: '🖼️ Plakat Królestwa', decor_plant: '🪴 Kwiatek w Doniczce'
});

const SHOP_REWARDS_POOL = Object.freeze([
  { id: 'hat_sakura', name: '🌸 Wianek Sakury', minTier: 3 },
  { id: 'hat_bow', name: '🎀 Kokarda', minTier: 3 },
  { id: 'hand_balloon', name: '🎈 Balonik', minTier: 3 },
  { id: 'aura_stars', name: '✨ Aura Gwiazdek', minTier: 3 },
  { id: 'hat_headphones', name: '🎧 Słuchawki LED', minTier: 3 },
  { id: 'wings_butterfly', name: '🦋 Skrzydła Motyla', minTier: 4 },
  { id: 'wings_fairy', name: '🧚 Skrzydła Wróżki', minTier: 4 },
  { id: 'hat_crown', name: '👑 Złota Korona', minTier: 4 },
  { id: 'comp_puppy', name: '🐶 Złoty Piesek', minTier: 4 },
  { id: 'comp_owl', name: '🦉 Śnieżna Sówka', minTier: 4 },
  { id: 'aura_rainbow', name: '🌈 Tęczowa Aura', minTier: 4 }
]);

function getEffectiveDropLevel(drop) {
  if (drop?.isPlGame) {
    const locks = Number(drop.plLocks) || 0;
    return locks >= 5 ? 8 : (locks >= 3 ? 6 : 4);
  }
  return Math.round(clamp(drop?.level, 1, 10, 1));
}

function rollDropOutcome(drop, pet) {
  const effLvl = getEffectiveDropLevel(drop);
  const stars = Math.round(clamp(drop?.stars, 0, 3, 1));

  let weights;
  if (effLvl <= 4) weights = [78, 18, 3.4, 0.5, 0.1];
  else if (effLvl <= 7) weights = [46, 31, 16, 5.5, 1.5];
  else weights = [24, 30, 25, 14, 7];

  if (stars >= 3) {
    weights = [weights[0] * 0.7, weights[1], weights[2] * 1.35, weights[3] * 1.35, weights[4] * 1.4];
  }

  let finalTier = 0;
  if (effLvl >= 5 && (pet.dropLegendPity || 0) >= 19) finalTier = 4;
  else if (effLvl >= 5 && (pet.dropPityCount || 0) >= 7) finalTier = Math.random() < 0.25 ? 3 : 2;
  else {
    const total = weights.reduce((a, b) => a + b, 0);
    let r = Math.random() * total;
    for (let i = 0; i < weights.length; i += 1) { r -= weights[i]; if (r <= 0) { finalTier = i; break; } }
    if (effLvl >= 5 && stars >= 3 && finalTier < 1) finalTier = 1;
  }

  const startTier = (effLvl >= 5 && stars >= 3 && finalTier >= 1) ? 1 : 0;
  const path = [startTier];
  for (let s = 1; s <= 3; s += 1) {
    if (s === 3) { path.push(finalTier); continue; }
    const prev = path[s - 1];
    if (prev < finalTier && Math.random() < (s === 2 ? 0.65 : 0.45)) path.push(prev + 1);
    else path.push(prev);
  }
  return { effLvl, finalTier, path };
}

function grantDropReward(tierIdx) {
  const pet = loadPetState();
  const treats = ['rainbow_cupcake', 'star_cocktail', 'golden_berry'];
  const pickTreat = () => treats[Math.floor(Math.random() * treats.length)];
  const lines = [];
  let emeralds = 0; let xp = 0;

  if (tierIdx === 0) {
    emeralds = 10; xp = 15;
    lines.push('💎 +10 Szmaragdów', '⭐ +15 XP dla Mruczka');
  } else if (tierIdx === 1) {
    emeralds = 20; xp = 20;
    const mt = pickTreat(); pet.magicTreats[mt] = (pet.magicTreats[mt] || 0) + 1;
    if ((pet.puzzlePostcard.tiles || 0) < 9) pet.puzzlePostcard.tiles += 1;
    lines.push('💎 +20 Szmaragdów', '🧁 +1 Magiczny Przysmak', '🧩 +1 Puzzel Pocztówki');
  } else if (tierIdx === 2) {
    emeralds = 35; xp = 30;
    const mt1 = pickTreat(); const mt2 = pickTreat();
    pet.magicTreats[mt1] = (pet.magicTreats[mt1] || 0) + 1;
    pet.magicTreats[mt2] = (pet.magicTreats[mt2] || 0) + 1;
    pet.gardenPlant.waterDrops = Math.min(30, (pet.gardenPlant.waterDrops || 0) + 1);
    const stk = pet.stickerAlbum.find((s) => s.date === getTodayKey()); if (stk) stk.holo = true;
    lines.push('💎 +35 Szmaragdów', '🧁 +2 Magiczne Przysmaki', '💧 +1 Kropelka Światła', '✨ Dzisiejsza naklejka HOLO!');
  } else if (tierIdx === 3) {
    emeralds = 55; xp = 45;
    if ((pet.puzzlePostcard.tiles || 0) < 9) pet.puzzlePostcard.tiles = Math.min(9, pet.puzzlePostcard.tiles + 2);
    const lockedTricks = TRICK_IDS.filter((t) => !pet.unlockedTricks.includes(t));
    const lockedDecors = ROOM_DECOR_IDS.filter((d) => !pet.roomDecors.unlocked.includes(d));
    if (lockedTricks.length > 0) {
      const tr = lockedTricks[Math.floor(Math.random() * lockedTricks.length)];
      pet.unlockedTricks.push(tr); lines.push(`🐾 Nowa Sztuczka: ${TRICK_NAMES[tr] || tr}!`);
    } else if (lockedDecors.length > 0) {
      const dc = lockedDecors[Math.floor(Math.random() * lockedDecors.length)];
      pet.roomDecors.unlocked.push(dc); lines.push(`🛋️ Nowy Mebel: ${DECOR_NAMES[dc] || dc}!`);
    } else emeralds += 30;
    lines.push(`💎 +${emeralds} Szmaragdów`, '🧩 +2 Puzzle Pocztówki');
  } else {
    emeralds = 100; xp = 70;
    const lockedItems = SHOP_REWARDS_POOL.filter((x) => !pet.ownedItems.includes(x.id));
    const lockedTricks = TRICK_IDS.filter((t) => !pet.unlockedTricks.includes(t));
    if (lockedItems.length > 0) {
      const pick = lockedItems[Math.floor(Math.random() * lockedItems.length)];
      pet.ownedItems.push(pick.id); lines.push(`👑 Skarb z Szafy: ${pick.name}!`);
    } else if (lockedTricks.length > 0) {
      const tr = lockedTricks[Math.floor(Math.random() * lockedTricks.length)];
      pet.unlockedTricks.push(tr); lines.push(`🐾 Nowa Sztuczka: ${TRICK_NAMES[tr] || tr}!`);
    } else emeralds += 50;
    pet.gardenPlant.waterDrops = Math.min(30, (pet.gardenPlant.waterDrops || 0) + 2);
    const stk = pet.stickerAlbum.find((s) => s.date === getTodayKey()); if (stk) stk.holo = true;
    lines.push(`💎 +${emeralds} Szmaragdów`, '💧 +2 Kropelki Światła', '✨ Złota Naklejka HOLO!');
  }

  pet.emeralds += emeralds; pet.xp += xp; pet.level = calcLevelFromXp(pet.xp);
  pet.totalDropsOpened = (pet.totalDropsOpened || 0) + 1;
  pet.dropPityCount = tierIdx >= 2 ? 0 : (pet.dropPityCount || 0) + 1;
  pet.dropLegendPity = tierIdx >= 4 ? 0 : (pet.dropLegendPity || 0) + 1;

  const saved = savePetState(pet, true);
  if (isCloudConfigured()) syncPetState().catch(() => {});
  return { pet: saved, tier: DROP_TIERS[tierIdx], lines };
}

function ensureDropsStyles() {
  let style = document.getElementById('kl-drp-styles');
  if (!style) { style = document.createElement('style'); style.id = 'kl-drp-styles'; document.head.appendChild(style); }
  style.textContent = `
    .kl-drp-overlay { position:fixed; inset:0; z-index:10050; background:radial-gradient(circle at 50% 45%,rgba(38,52,130,.97),rgba(9,13,34,.99)); display:flex; align-items:center; justify-content:center; padding:12px; touch-action:manipulation; user-select:none; -webkit-user-select:none; box-sizing:border-box; }
    .kl-drp-card { width:min(96vw, 680px); max-height:92vh; max-height:92dvh; overflow-y:auto; border-radius:24px; padding:16px 20px; text-align:center; border:3px solid #12172c; background:linear-gradient(155deg,#253573,#141d42); color:#fff; display:flex; flex-direction:row; align-items:center; justify-content:space-between; gap:18px; box-shadow:0 8px 0 #0d1226, 0 24px 54px rgba(0,0,0,.68); box-sizing:border-box; }
    .kl-drp-stage { width:min(44%, 275px); min-width:210px; height:min(76vh, 240px); min-height:190px; flex-shrink:0; border-radius:18px; overflow:hidden; cursor:pointer; touch-action:none; background:radial-gradient(circle,rgba(255,255,255,.10),rgba(10,14,34,.48)); border:2.5px solid #12172c; }
    .kl-drp-info { flex:1 1 0%; min-width:0; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:9px; }
    .kl-drp-sub { font-size:0.9rem; color:#d7e5ff; font-weight:900; }
    .kl-drp-tier { font-size:1.48rem; font-weight:900; letter-spacing:0.6px; text-shadow:0 2.5px 0 #11162a; }
    .kl-drp-dots { display:flex; gap:10px; justify-content:center; }
    .kl-drp-dot { width:16px; height:16px; border-radius:50%; border:2.5px solid #12172c; background:rgba(255,255,255,.16); transition:transform .15s ease, background .15s ease; }
    .kl-drp-dot.on { background:#ffe047; transform:scale(1.18); box-shadow:0 0 10px rgba(255,224,71,.7); }
    .kl-drp-rewards { width:100%; display:flex; flex-direction:column; gap:5px; margin:2px 0; }
    .kl-drp-item { background:rgba(12,18,40,.78); border:2px solid #ffd84d; border-radius:11px; padding:6px 10px; font-size:0.86rem; font-weight:900; color:#fff0b5; }
    .kl-drp-btn { appearance:none; border:3px solid #12172c; background:linear-gradient(180deg,#ffe047,#e89012); color:#1b1002; font-weight:900; font-size:1rem; padding:10px 24px; border-radius:14px; cursor:pointer; touch-action:manipulation; box-shadow:0 5px 0 #874104; transform:skewX(-6deg); }
    .kl-drp-btn:active { transform:skewX(-6deg) translateY(3px); box-shadow:0 2px 0 #874104; }
    @media (max-width: 480px) {
      .kl-drp-card { flex-direction:column; gap:10px; padding:14px; }
      .kl-drp-stage { width:100%; max-width:250px; height:190px; min-height:170px; }
    }
  `;
}

function mountDropFallback2D(stageHost, { getState, onTap }) {
  stageHost.innerHTML = '';
  const cv = document.createElement('canvas');
  cv.width = 280; cv.height = 220;
  cv.style.cssText = 'width:100%;height:100%;display:block;cursor:pointer;';
  stageHost.appendChild(cv);
  cv.addEventListener('click', onTap);

  const ctx = cv.getContext('2d');
  const particles = [];
  let pulse = 0; let rafId = 0; let stopped = false; let last = performance.now();

  const tick = (now) => {
    if (stopped) return;
    rafId = requestAnimationFrame(tick);
    const dt = Math.min(0.04, Math.max(0.001, (now - last) / 1000));
    last = now;
    if (pulse > 0) pulse = Math.max(0, pulse - dt * 3.4);

    const { clicks, tier } = getState();
    ctx.fillStyle = '#141c40'; ctx.fillRect(0, 0, 280, 220);
    const cx = 140; const cy = 110;
    const sc = 1 + pulse * 0.25 + clicks * 0.05 + Math.sin(now * 0.006) * 0.04;

    ctx.save(); ctx.translate(cx, cy); ctx.rotate(now * 0.0012); ctx.fillStyle = tier.glow;
    for (let i = 0; i < 6; i += 1) {
      ctx.rotate(Math.PI / 3); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-16, -95); ctx.lineTo(16, -95); ctx.closePath(); ctx.fill();
    }
    ctx.restore();

    drawCircle(ctx, cx, cy, 46 * sc + 12, tier.glow, null);
    drawStar(ctx, cx, cy, 46 * sc, tier.color, '#12172c', clicks >= 4 ? 6 : 5, 3, Math.sin(now * 0.003) * 0.12);

    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const p = particles[i]; p.life -= dt;
      if (p.life <= 0) { particles.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      ctx.globalAlpha = clamp(p.life / 0.75, 0, 1, 0);
      ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    }
  };
  rafId = requestAnimationFrame(tick);

  return {
    setStep() { pulse = 1; },
    explode(tierIdx) {
      pulse = 1;
      const col = DROP_TIERS[tierIdx]?.color || '#facc15';
      for (let i = 0; i < 24; i += 1) {
        const a = (Math.PI * 2 * i) / 24; const sp = 90 + Math.random() * 140;
        particles.push({ x: 140, y: 110, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.75, r: 4.5, color: i % 2 === 0 ? col : '#fff' });
      }
    },
    dispose() { stopped = true; cancelAnimationFrame(rafId); cv.removeEventListener('click', onTap); }
  };
}

export function openStarDropModal({ drop = null, onComplete = null } = {}) {
  ensureDropsStyles();
  try { window.screen?.orientation?.lock?.('landscape')?.catch?.(() => {}); } catch { /* ok */ }

  const petBefore = loadPetState();
  const targetDrop = drop ? (consumePendingDrop(drop.id) || drop) : (consumePendingDrop() || { level: 1, stars: 1, therapyMode: 'dichoptic' });
  const outcome = rollDropOutcome(targetDrop, petBefore);

  // Jeśli nie jesteśmy na ekranie gry, pauzujemy WebGL Lobby na czas 3D Dropu
  const openedInsideGame = Boolean(document.getElementById('game-stage'));
  if (!openedInsideGame) pauseAllThreeViewports();

  let clicks = 0;
  let upgradeBanner = '';
  let rewardData = null;
  let closed = false;
  let stageCtrl = null;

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

  // KRYTYCZNE: montuj w aktywnym Fullscreenie (np. #game-stage), żeby modal ZAWSZE był na wierzchu!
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
    const tier = curTier();
    const isOpened = clicks >= 4;
    subEl.textContent = isOpened ? '🎉 NAGRODA Z GWIEZDNEGO DROPU!' : (upgradeBanner || '👈 Stuknij 4 razy w Gwiazdę!');
    tierEl.textContent = `${tier.stars} ${tier.name}`;
    tierEl.style.color = tier.color;
    dotsEl.classList.toggle('hidden', isOpened);
    metaEl.classList.toggle('hidden', isOpened);
    if (!isOpened) {
      dotsEl.innerHTML = [0, 1, 2, 3].map((i) => `<span class="kl-drp-dot ${i < clicks ? 'on' : ''}"></span>`).join('');
      metaEl.textContent = `Poz. ${outcome.effLvl} • Stuknięcia: ${clicks}/4`;
    } else if (rewardData) {
      rewEl.innerHTML = rewardData.lines.map((ln) => `<div class="kl-drp-item">${ln}</div>`).join('');
      rewEl.classList.remove('hidden');
      doneBtn.classList.remove('hidden');
    }
  }

  function handleTap() {
    if (closed || clicks >= 4) return;
    const prevIdx = curTier().idx;
    clicks += 1;
    const nextTier = curTier();

    if (clicks >= 4) {
      hapticChest();
      rewardData = grantDropReward(outcome.finalTier);
      upgradeBanner = '';
      stageCtrl?.explode(outcome.finalTier);
    } else if (nextTier.idx > prevIdx) {
      hapticDropUpgrade();
      upgradeBanner = `✨ AWANS! ${nextTier.name}!`;
      stageCtrl?.setStep(clicks, nextTier.idx, true);
    } else {
      hapticDropStep();
      upgradeBanner = '';
      stageCtrl?.setStep(clicks, nextTier.idx, false);
    }
    updateInfoUi();
  }

  doneBtn.addEventListener('click', () => {
    if (closed) return;
    closed = true;
    stageCtrl?.dispose();
    stageCtrl = null;
    overlay.remove();
    if (!document.getElementById('game-stage')) resumeAllThreeViewports();
    onComplete?.(rewardData);
  });

  updateInfoUi();

  const cfg = loadParentConfig();
  if (cfg.quality3d === '2d') {
    stageCtrl = mountDropFallback2D(stageHost, { getState: () => ({ clicks, tier: curTier() }), onTap: handleTap });
  } else {
    createThreeDropStage(stageHost, {
      quality: cfg.quality3d === 'high' ? 'high' : 'auto',
      initialTierIdx: curTier().idx,
      onTap: handleTap
    }).then((ctrl) => {
      if (closed) { ctrl?.dispose(); return; }
      if (ctrl) stageCtrl = ctrl;
      else stageCtrl = mountDropFallback2D(stageHost, { getState: () => ({ clicks, tier: curTier() }), onTap: handleTap });
    }).catch(() => {
      if (!closed) stageCtrl = mountDropFallback2D(stageHost, { getState: () => ({ clicks, tier: curTier() }), onTap: handleTap });
    });
  }
}
