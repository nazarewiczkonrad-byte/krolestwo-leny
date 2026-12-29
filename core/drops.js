/**
 * Królestwo Leny v7.2 — Gwiezdne Dropy (Brawl Style: 4 kliknięcia, 5 klas rzadkości, skalowanie Poz. 1–10)
 * Krok 13.1 | Czysty ES Module | Tryby R/G Fuzja (zero białych błysków!), Taśma V=0,4 oraz Pełen Kolor
 */

import {
  clamp,
  getTodayKey,
  getActiveProfile,
  loadParentConfig,
  loadPetState,
  savePetState,
  loadUiState,
  consumePendingDrop,
  calcLevelFromXp,
  TRICK_IDS,
  ROOM_DECOR_IDS
} from './storage.js';
import { computePalette, drawStar, drawCircle, drawFusionTarget, drawFacetedCrystal } from './optics.js';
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
  spin: '🌀 Obrót 360°',
  flip: '🤸 Super Fikołek',
  dance: '💃 Taniec Gwiazd',
  wink_heart: '😉 Mrugnięcie z Serduszkiem',
  juggle: '🤹 Żonglowanie Piłką'
});

const DECOR_NAMES = Object.freeze({
  decor_pillow: '🛋️ Kolorowa Poduszka',
  decor_bear: '🧸 Pluszowy Miś',
  decor_lamp: '🏮 Magiczna Lampka',
  decor_shelf: '📚 Półka ze Skarbami',
  decor_poster: '🖼️ Plakat Królestwa',
  decor_plant: '🪴 Kwiatek w Doniczce'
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
    if (locks >= 5) return 8;
    if (locks >= 3) return 6;
    return 4;
  }
  return Math.round(clamp(drop?.level, 1, 10, 1));
}

function rollDropOutcome(drop, pet) {
  const effLvl = getEffectiveDropLevel(drop);
  const stars = Math.round(clamp(drop?.stars, 0, 3, 1));

  // Twarde skalowanie szans wg poziomu gry (Poz. 1-4 malutka -> Poz. 8-10 wysoka!)
  let weights;
  if (effLvl <= 4) weights = [78, 18, 3.4, 0.5, 0.1];
  else if (effLvl <= 7) weights = [46, 31, 16, 5.5, 1.5];
  else weights = [24, 30, 25, 14, 7];

  if (stars >= 3) {
    weights = [weights[0] * 0.7, weights[1], weights[2] * 1.35, weights[3] * 1.35, weights[4] * 1.4];
  }

  let finalTier = 0;
  if (effLvl >= 5 && (pet.dropLegendPity || 0) >= 19) {
    finalTier = 4;
  } else if (effLvl >= 5 && (pet.dropPityCount || 0) >= 7) {
    finalTier = Math.random() < 0.25 ? 3 : 2;
  } else {
    const total = weights.reduce((a, b) => a + b, 0);
    let r = Math.random() * total;
    for (let i = 0; i < weights.length; i += 1) {
      r -= weights[i];
      if (r <= 0) { finalTier = i; break; }
    }
    if (effLvl >= 5 && stars >= 3 && finalTier < 1) finalTier = 1;
  }

  // Budujemy 4-etapową ścieżkę kliknięć (klik 1..4) prowadzącą do finalTier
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
  let emeralds = 0;
  let xp = 0;

  if (tierIdx === 0) {
    emeralds = 10; xp = 15;
    lines.push('💎 +10 Szmaragdów', '⭐ +15 XP dla Mruczka');
  } else if (tierIdx === 1) {
    emeralds = 20; xp = 20;
    const mt = pickTreat();
    pet.magicTreats[mt] = (pet.magicTreats[mt] || 0) + 1;
    if ((pet.puzzlePostcard.tiles || 0) < 9) pet.puzzlePostcard.tiles += 1;
    lines.push('💎 +20 Szmaragdów', '🧁 +1 Magiczny Przysmak', '🧩 +1 Puzzel Pocztówki');
  } else if (tierIdx === 2) {
    emeralds = 35; xp = 30;
    const mt1 = pickTreat(); const mt2 = pickTreat();
    pet.magicTreats[mt1] = (pet.magicTreats[mt1] || 0) + 1;
    pet.magicTreats[mt2] = (pet.magicTreats[mt2] || 0) + 1;
    pet.gardenPlant.waterDrops = Math.min(30, (pet.gardenPlant.waterDrops || 0) + 1);
    const today = getTodayKey();
    const stk = pet.stickerAlbum.find((s) => s.date === today);
    if (stk) stk.holo = true;
    lines.push('💎 +35 Szmaragdów', '🧁 +2 Magiczne Przysmaki', '💧 +1 Kropelka Światła', '✨ Dzisiejsza naklejka HOLO!');
  } else if (tierIdx === 3) {
    emeralds = 55; xp = 45;
    if ((pet.puzzlePostcard.tiles || 0) < 9) pet.puzzlePostcard.tiles = Math.min(9, pet.puzzlePostcard.tiles + 2);
    const lockedTricks = TRICK_IDS.filter((t) => !pet.unlockedTricks.includes(t));
    const lockedDecors = ROOM_DECOR_IDS.filter((d) => !pet.roomDecors.unlocked.includes(d));
    if (lockedTricks.length > 0) {
      const tr = lockedTricks[Math.floor(Math.random() * lockedTricks.length)];
      pet.unlockedTricks.push(tr);
      lines.push(`🐾 Nowa Sztuczka: ${TRICK_NAMES[tr] || tr}!`);
    } else if (lockedDecors.length > 0) {
      const dc = lockedDecors[Math.floor(Math.random() * lockedDecors.length)];
      pet.roomDecors.unlocked.push(dc);
      lines.push(`🛋️ Nowy Mebel: ${DECOR_NAMES[dc] || dc}!`);
    } else {
      emeralds += 30;
    }
    lines.push(`💎 +${emeralds} Szmaragdów`, '🧩 +2 Puzzle Pocztówki');
  } else {
    emeralds = 100; xp = 70;
    const lockedItems = SHOP_REWARDS_POOL.filter((x) => !pet.ownedItems.includes(x.id));
    const lockedTricks = TRICK_IDS.filter((t) => !pet.unlockedTricks.includes(t));
    if (lockedItems.length > 0) {
      const pick = lockedItems[Math.floor(Math.random() * lockedItems.length)];
      pet.ownedItems.push(pick.id);
      lines.push(`👑 Skarb z Szafy: ${pick.name}!`);
    } else if (lockedTricks.length > 0) {
      const tr = lockedTricks[Math.floor(Math.random() * lockedTricks.length)];
      pet.unlockedTricks.push(tr);
      lines.push(`🐾 Nowa Sztuczka: ${TRICK_NAMES[tr] || tr}!`);
    } else {
      emeralds += 50;
    }
    pet.gardenPlant.waterDrops = Math.min(30, (pet.gardenPlant.waterDrops || 0) + 2);
    const today = getTodayKey();
    const stk = pet.stickerAlbum.find((s) => s.date === today);
    if (stk) stk.holo = true;
    lines.push(`💎 +${emeralds} Szmaragdów`, '💧 +2 Kropelki Światła', '✨ Złota Naklejka HOLO!');
  }

  pet.emeralds += emeralds;
  pet.xp += xp;
  pet.level = calcLevelFromXp(pet.xp);
  pet.totalDropsOpened = (pet.totalDropsOpened || 0) + 1;
  pet.dropPityCount = tierIdx >= 2 ? 0 : (pet.dropPityCount || 0) + 1;
  pet.dropLegendPity = tierIdx >= 4 ? 0 : (pet.dropLegendPity || 0) + 1;

  const saved = savePetState(pet, true);
  if (isCloudConfigured()) syncPetState().catch(() => {});
  return { pet: saved, tier: DROP_TIERS[tierIdx], lines };
}

function ensureDropsStyles() {
  if (document.getElementById('kl-drp-styles')) return;
  const style = document.createElement('style');
  style.id = 'kl-drp-styles';
  style.textContent = `
    .kl-drp-overlay { position:fixed; inset:0; z-index:10010; background:rgba(6,8,18,.94); backdrop-filter:blur(8px); display:flex; align-items:center; justify-content:center; padding:16px; touch-action:manipulation; user-select:none; -webkit-user-select:none; }
    .kl-drp-overlay.rg-mode { background:#060606; backdrop-filter:none; }
    .kl-drp-card { width:100%; max-width:460px; border-radius:24px; padding:20px 18px; text-align:center; border:2px solid rgba(246,206,114,.55); background:linear-gradient(155deg,rgba(22,31,58,.96),rgba(11,16,32,.98)); color:#f8f5ec; display:flex; flex-direction:column; align-items:center; gap:10px; box-shadow:0 22px 54px rgba(0,0,0,.65); }
    .kl-drp-overlay.rg-mode .kl-drp-card { background:#080808; border-color:#787878; box-shadow:none; }
    .kl-drp-cv { display:block; width:270px; max-width:100%; height:auto; aspect-ratio:270 / 210; cursor:pointer; touch-action:manipulation; }
    .kl-drp-tier { font-size:1.32rem; font-weight:900; letter-spacing:0.6px; }
    .kl-drp-dots { display:flex; gap:10px; justify-content:center; }
    .kl-drp-dot { width:14px; height:14px; border-radius:50%; border:2px solid rgba(255,255,255,.36); background:rgba(255,255,255,.08); }
    .kl-drp-dot.on { background:#ffd978; border-color:#fff; }
    .kl-drp-rewards { width:100%; display:flex; flex-direction:column; gap:6px; margin:4px 0; }
    .kl-drp-item { background:rgba(255,255,255,.08); border:1px solid rgba(246,206,114,.34); border-radius:12px; padding:8px 10px; font-size:0.9rem; font-weight:800; color:#ffe7ad; }
    .kl-drp-btn { appearance:none; border:1.5px solid #ffeaad; background:linear-gradient(180deg,#f5c965,#cd9228); color:#1b1204; font-weight:900; font-size:0.96rem; padding:11px 22px; border-radius:14px; cursor:pointer; touch-action:manipulation; }
    .kl-drp-overlay.rg-mode .kl-drp-btn { background:#1c2230; color:#e6e6e6; border-color:#9e9e9e; }
  `;
  document.head.appendChild(style);
}

/**
 * Pełnoekranowy modal otwierania Gwiezdnego Dropu (4 kliknięcia, dopasowany do okularów!).
 */
export function openStarDropModal({ drop = null, glassesMode = null, onComplete = null } = {}) {
  ensureDropsStyles();
  const petBefore = loadPetState();
  const targetDrop = drop ? (consumePendingDrop(drop.id) || drop) : (consumePendingDrop() || { level: 1, stars: 1, therapyMode: 'dichoptic' });

  const cfg = loadParentConfig();
  const rawMode = glassesMode || loadUiState().glassesMode || targetDrop.therapyMode || 'dichoptic';
  const visualMode = cfg.adaptivePouOptics === false ? 'normal' : rawMode;
  const isRg = visualMode === 'dichoptic';

  const rgPal = isRg
    ? computePalette(getActiveProfile(), { level: 1, rightEyeContrast: cfg.rightEyeContrast, scaleTargetContrast: false, allowRoleRotation: cfg.allowRoleRotation, rolesSwapped: cfg.rolesSwapped, previewMode: 'anaglyph', therapyMode: 'dichoptic' })
    : null;

  const outcome = rollDropOutcome(targetDrop, petBefore);
  let clicks = 0; // 0..4 (4 = otwarte!)
  let pulse = 0;
  let upgradeBanner = '';
  let rewardData = null;
  let particles = [];
  let destroyed = false;
  let rafId = null;

  const overlay = document.createElement('div');
  overlay.className = `kl-drp-overlay ${isRg ? 'rg-mode' : ''}`;
  document.body.appendChild(overlay);

  const curTier = () => DROP_TIERS[outcome.path[Math.min(3, clicks)]] || DROP_TIERS[0];

  function spawnParticles(tier) {
    for (let i = 0; i < 22; i += 1) {
      const ang = (Math.PI * 2 * i) / 22 + Math.random() * 0.3;
      const sp = 90 + Math.random() * 140;
      const col = isRg ? (i % 2 === 0 ? rgPal.target : rgPal.obstacle) : tier.color;
      particles.push({ x: 135, y: 105, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, life: 0.75, r: 4 + Math.random() * 3, color: col });
    }
  }

  function renderHtml() {
    const tier = curTier();
    const isOpened = clicks >= 4;
    const tierColor = isRg ? '#d8d8d8' : tier.color;
    const dots = [0, 1, 2, 3].map((i) => `<span class="kl-drp-dot ${i < clicks ? 'on' : ''}"></span>`).join('');

    overlay.innerHTML = `
      <div class="kl-drp-card" role="dialog" aria-modal="true" aria-label="Gwiezdny Drop">
        <div style="font-size:0.84rem;color:${isRg ? '#bcbcbc' : '#b8c8ec'};font-weight:800;">
          ${isOpened ? '🎉 NAGRODA Z GWIEZDNEGO DROPU!' : (upgradeBanner || '👇 Stuknij 4 razy w Gwiazdę, żeby ją otworzyć!')}
        </div>
        <div class="kl-drp-tier" style="color:${tierColor};">${tier.stars} ${tier.name}</div>
        <canvas class="kl-drp-cv" id="kl-drp-cv" width="270" height="210"></canvas>
        ${isOpened && rewardData ? `
          <div class="kl-drp-rewards">
            ${rewardData.lines.map((ln) => `<div class="kl-drp-item">${ln}</div>`).join('')}
          </div>
          <button type="button" class="kl-drp-btn" id="kl-drp-done">✨ Zbieram!</button>
        ` : `
          <div class="kl-drp-dots">${dots}</div>
          <div style="font-size:0.8rem;color:#aab8dc;">Poz. ${outcome.effLvl} • Kliknięcia: ${clicks}/4</div>
        `}
      </div>`;

    const cv = overlay.querySelector('#kl-drp-cv');
    if (cv) {
      cv.addEventListener('click', handleTap);
    }
    overlay.querySelector('#kl-drp-done')?.addEventListener('click', () => {
      destroyed = true;
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      overlay.remove();
      onComplete?.(rewardData);
    });
  }

  function handleTap() {
    if (clicks >= 4) return;
    const prevTier = curTier().idx;
    clicks += 1;
    pulse = 1;
    const nextTier = curTier();

    if (clicks >= 4) {
      hapticChest();
      rewardData = grantDropReward(outcome.finalTier);
      spawnParticles(nextTier);
      upgradeBanner = '';
    } else if (nextTier.idx > prevTier) {
      hapticDropUpgrade();
      upgradeBanner = `✨ AWANS! ${nextTier.name}!`;
    } else {
      hapticDropStep();
      upgradeBanner = '';
    }
    renderHtml();
  }

  let lastRaw = performance.now();
  function tick(now) {
    if (destroyed) return;
    rafId = window.requestAnimationFrame(tick);
    const dt = Math.min(0.04, Math.max(0, (now - lastRaw) / 1000));
    lastRaw = now;
    if (pulse > 0) pulse = Math.max(0, pulse - dt * 3.2);

    const cv = overlay.querySelector('#kl-drp-cv');
    const ctx = cv?.getContext('2d');
    if (!ctx) return;

    const W = 270; const H = 210;
    ctx.fillStyle = isRg ? rgPal.bg : (visualMode === 'patch' ? '#121a30' : '#141936');
    ctx.fillRect(0, 0, W, H);

    const tier = curTier();
    const sc = 1 + pulse * 0.24 + (clicks * 0.05) + Math.sin(now * 0.006) * 0.04;
    const cx = W / 2; const cy = H / 2;

    if (!isRg && clicks < 4) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(now * 0.0012);
      ctx.fillStyle = tier.glow;
      for (let i = 0; i < 6; i += 1) {
        ctx.rotate(Math.PI / 3);
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-14, -85); ctx.lineTo(14, -85); ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    }

    if (clicks < 4) {
      const r = 42 * sc;
      if (isRg) {
        const pts = tier.idx === 0 ? 4 : (tier.idx >= 4 ? 8 : 5);
        if (tier.idx >= 3) drawCircle(ctx, cx, cy, r + 10, null, rgPal.anchorStrong, 3);
        if (tier.idx === 2) drawFacetedCrystal(ctx, cx, cy, r, rgPal.target, rgPal.bg);
        else {
          drawFusionTarget(ctx, cx, cy, r, rgPal, 'star');
          if (pts !== 5) drawStar(ctx, cx, cy, r * 0.56, rgPal.target, null, pts, 2, now * 0.0015);
        }
      } else {
        const pts = tier.idx === 0 ? 4 : (tier.idx >= 4 ? 8 : 5);
        drawCircle(ctx, cx, cy, r + 12, tier.glow, null);
        drawStar(ctx, cx, cy, r, tier.color, '#ffffff', pts, visualMode === 'patch' ? 4 : 2.5, Math.sin(now * 0.003) * 0.1);
      }
    } else {
      const r = 46 * (1 + Math.sin(now * 0.007) * 0.05);
      if (isRg) drawFusionTarget(ctx, cx, cy, r, rgPal, 'star');
      else drawStar(ctx, cx, cy, r, tier.color, '#ffffff', 6, 3, now * 0.0015);
    }

    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) { particles.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      ctx.save();
      ctx.globalAlpha = clamp(p.life / 0.75, 0, 1, 0);
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }

  renderHtml();
  rafId = window.requestAnimationFrame(tick);
}
