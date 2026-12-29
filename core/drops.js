/**
 * Królestwo Leny v8.2 — 3D Gwiezdny Drop, 24 Rzadkie Karty Kolekcjonerskie HOLO & Animowany Ekran Odbioru Prezentów
 * Stały układ poziomy + Fullscreen Fix + zbalansowana rzadkość kolekcjonerska
 */

import {
  clamp, getTodayKey, loadParentConfig, loadPetState, savePetState,
  consumePendingDrop, calcLevelFromXp, TRICK_IDS, ROOM_DECOR_IDS, DROP_SHARDS_NEEDED
} from './storage.js';
import { drawStar, drawCircle } from './optics.js';
import { pauseAllThreeViewports, resumeAllThreeViewports } from './three_engine.js';
import { createThreeDropStage } from './three_drop.js';
import { hapticDropStep, hapticDropUpgrade, hapticChest, hapticTap } from './haptics.js';
import { isCloudConfigured, syncPetState } from './cloud.js';

export const DROP_TIERS = Object.freeze([
  { id: 'common',    idx: 0, name: 'ZWYKŁY',     stars: '★',     color: '#4ade80', glow: 'rgba(74,222,128,.36)' },
  { id: 'rare',      idx: 1, name: 'NIEZWYKŁY',  stars: '★★',    color: '#60a5fa', glow: 'rgba(96,165,250,.44)' },
  { id: 'epic',      idx: 2, name: 'EPICKI',     stars: '★★★',   color: '#c084fc', glow: 'rgba(192,132,252,.52)' },
  { id: 'mythic',    idx: 3, name: 'MITYCZNY',   stars: '★★★★',  color: '#fb7185', glow: 'rgba(251,113,133,.58)' },
  { id: 'legendary', idx: 4, name: 'LEGENDARNY', stars: '★★★★★', color: '#facc15', glow: 'rgba(250,204,21,.68)' }
]);

// 24 Rzadkie Karty Kolekcjonerskie wypadające WYŁĄCZNIE z 3D Gwiezdnych Dropów!
export const COLLECTIBLE_CARDS = Object.freeze([
  { id: 'c_cat_hero',    ico: '🐱', name: 'Kotek Mruczek',    rarity: 'common' },
  { id: 'c_star_fruit',  ico: '🍏', name: 'Złote Jabłuszko',  rarity: 'common' },
  { id: 'c_cloud_hop',   ico: '☁️', name: 'Skoczna Chmurka',  rarity: 'common' },
  { id: 'c_bubble_spa',  ico: '🫧', name: 'Tęczowa Bańka',    rarity: 'common' },
  { id: 'c_moon_lamp',   ico: '🌙', name: 'Księżycowy Sen',   rarity: 'common' },
  { id: 'c_beach_ball',  ico: '⚽', name: 'Piłka Wyspy',      rarity: 'common' },
  { id: 'c_sakura_pet',  ico: '🌸', name: 'Płatek Sakury',    rarity: 'common' },
  { id: 'c_green_fish',  ico: '🐟', name: 'Zielona Rybka',    rarity: 'common' },
  { id: 'c_bunny_jump',  ico: '🐰', name: 'Króliczek Skoczek',rarity: 'rare' },
  { id: 'c_rocket_rg',   ico: '🚀', name: 'Rakieta Gwiazd',   rarity: 'rare' },
  { id: 'c_crystal_gem', ico: '💎', name: 'Serce Kryształu',  rarity: 'rare' },
  { id: 'c_butterfly',   ico: '🦋', name: 'Błękitny Motyl',   rarity: 'rare' },
  { id: 'c_magic_cup',   ico: '🧁', name: 'Tęczowa Babeczka', rarity: 'rare' },
  { id: 'c_firefly',     ico: '✨', name: 'Nocny Świetlik',   rarity: 'rare' },
  { id: 'c_rainbow_arc', ico: '🌈', name: 'Most Tęczowy',     rarity: 'rare' },
  { id: 'c_fox_scout',   ico: '🦊', name: 'Lisek Zwiadowca',  rarity: 'epic' },
  { id: 'c_wizard_hat',  ico: '🧙', name: 'Kapelusz Maga',    rarity: 'epic' },
  { id: 'c_fairy_wing',  ico: '🧚', name: 'Skrzydła Wróżki',  rarity: 'epic' },
  { id: 'c_snow_owl',    ico: '🦉', name: 'Śnieżna Sówka',    rarity: 'epic' },
  { id: 'c_royal_wand',  ico: '🪄', name: 'Różdżka Fuzji',    rarity: 'epic' },
  { id: 'c_gold_dragon', ico: '🐲', name: 'Złoty Smok HOLO',  rarity: 'legendary', holo: true },
  { id: 'c_queen_crown', ico: '👑', name: 'Korona Leny HOLO', rarity: 'legendary', holo: true },
  { id: 'c_angel_mrucz', ico: '🪽', name: 'Anielski Mruczek', rarity: 'legendary', holo: true },
  { id: 'c_star_queen',  ico: '🌟', name: 'Królowa Gwiazd',   rarity: 'legendary', holo: true }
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
const RARE_SHOP_POOL = Object.freeze([
  { id: 'hat_bow', name: '🎀 Kokarda', minTier: 3 },
  { id: 'hand_balloon', name: '🎈 Balonik', minTier: 3 },
  { id: 'hat_headphones', name: '🎧 Słuchawki LED', minTier: 3 },
  { id: 'wings_butterfly', name: '🦋 Skrzydła Motyla', minTier: 4 },
  { id: 'wings_fairy', name: '🧚 Skrzydła Wróżki', minTier: 4 },
  { id: 'hat_crown', name: '👑 Złota Korona', minTier: 4 },
  { id: 'comp_puppy', name: '🐶 Złoty Piesek', minTier: 4 },
  { id: 'comp_owl', name: '🦉 Śnieżna Sówka', minTier: 4 },
  { id: 'aura_rainbow', name: '🌈 Tęczowa Aura', minTier: 4 }
]);

function escapeHtml(s) { return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }

function getEffectiveDropLevel(drop) {
  if (drop?.isPlGame) { const locks = Number(drop.plLocks) || 0; return locks >= 5 ? 8 : (locks >= 3 ? 6 : 4); }
  return Math.round(clamp(drop?.level, 1, 10, 5));
}

function rollDropOutcome(drop, pet) {
  const effLvl = getEffectiveDropLevel(drop);
  const stars = Math.round(clamp(drop?.stars, 0, 3, 2));
  // Rzadsze, bardziej ekscytujące szanse na Mityczny/Legendarny!
  let weights = effLvl <= 4 ? [76, 19, 4.2, 0.7, 0.1] : (effLvl <= 7 ? [50, 31, 14, 4.0, 1.0] : [30, 32, 23, 11, 4.0]);
  if (stars >= 3) weights = [weights[0] * 0.78, weights[1], weights[2] * 1.25, weights[3] * 1.25, weights[4] * 1.3];

  let finalTier = 0;
  if (effLvl >= 5 && (pet.dropLegendPity || 0) >= 22) finalTier = 4;
  else if (effLvl >= 5 && (pet.dropPityCount || 0) >= 8) finalTier = Math.random() < 0.25 ? 3 : 2;
  else {
    const total = weights.reduce((a, b) => a + b, 0);
    let r = Math.random() * total;
    for (let i = 0; i < weights.length; i += 1) { r -= weights[i]; if (r <= 0) { finalTier = i; break; } }
  }
  const startTier = (effLvl >= 6 && stars >= 3 && finalTier >= 1) ? 1 : 0;
  const path = [startTier];
  for (let s = 1; s <= 3; s += 1) {
    if (s === 3) { path.push(finalTier); continue; }
    const prev = path[s - 1];
    if (prev < finalTier && Math.random() < (s === 2 ? 0.62 : 0.42)) path.push(prev + 1);
    else path.push(prev);
  }
  return { effLvl, finalTier, path };
}

function rollCardForTier(pet, allowedRarities) {
  const pool = COLLECTIBLE_CARDS.filter((c) => allowedRarities.includes(c.rarity));
  if (!pool.length) return null;
  const pick = pool[Math.floor(Math.random() * pool.length)];
  const isNew = !pet.cardsOwned.includes(pick.id);
  if (isNew) pet.cardsOwned.push(pick.id);
  return { card: pick, isNew };
}

function grantDropReward(tierIdx) {
  const pet = loadPetState();
  const treats = ['rainbow_cupcake', 'star_cocktail', 'golden_berry'];
  const pickTreat = () => treats[Math.floor(Math.random() * treats.length)];
  const lines = []; let emeralds = 0; let xp = 0; let featuredCard = null;

  if (tierIdx === 0) {
    emeralds = 18; xp = 15;
    lines.push('💎 +18 Szmaragdów', '⭐ +15 XP dla Mruczka');
    if (Math.random() < 0.20) {
      const r = rollCardForTier(pet, ['common']);
      if (r) { featuredCard = r.card; if (r.isNew) lines.unshift(`🃏 NOWA KARTA: ${r.card.ico} ${r.card.name}!`); else { emeralds += 12; lines.push(`🃏 Powtórka (${r.card.name}) → +12 💎`); } }
    }
  } else if (tierIdx === 1) {
    emeralds = 32; xp = 20;
    const mt = pickTreat(); pet.magicTreats[mt] = (pet.magicTreats[mt] || 0) + 1;
    lines.push('💎 +32 Szmaragdów', '🧁 +1 Magiczny Przysmak');
    if (Math.random() < 0.35) {
      const r = rollCardForTier(pet, ['common', 'rare']);
      if (r) { featuredCard = r.card; if (r.isNew) lines.unshift(`🃏 NOWA KARTA: ${r.card.ico} ${r.card.name}!`); else { emeralds += 18; lines.push(`🃏 Powtórka (${r.card.name}) → +18 💎`); } }
    } else if ((pet.puzzlePostcard.tiles || 0) < 9) {
      pet.puzzlePostcard.tiles += 1; lines.push('🧩 +1 Puzzel Pocztówki');
    }
  } else if (tierIdx === 2) {
    emeralds = 55; xp = 30;
    pet.gardenPlant.waterDrops = Math.min(30, (pet.gardenPlant.waterDrops || 0) + 1);
    lines.push('💎 +55 Szmaragdów', '💧 +1 Kropelka Światła');
    if (Math.random() < 0.65) {
      const r = rollCardForTier(pet, ['rare', 'epic']);
      if (r) { featuredCard = r.card; if (r.isNew) lines.unshift(`✨ NOWA KARTA: ${r.card.ico} ${r.card.name}!`); else { emeralds += 28; lines.push(`🃏 Powtórka (${r.card.name}) → +28 💎`); } }
    } else {
      const mt = pickTreat(); pet.magicTreats[mt] = (pet.magicTreats[mt] || 0) + 1;
      lines.push('🧁 +1 Magiczny Przysmak');
    }
  } else if (tierIdx === 3) {
    emeralds = 95; xp = 45;
    const lockedTricks = TRICK_IDS.filter((t) => !pet.unlockedTricks.includes(t));
    const lockedDecors = ROOM_DECOR_IDS.filter((d) => !pet.roomDecors.unlocked.includes(d));
    const lockedShop = RARE_SHOP_POOL.filter((x) => x.minTier <= 3 && !pet.ownedItems.includes(x.id));
    const roll = Math.random();
    if (roll < 0.32 && lockedTricks.length > 0) {
      const tr = lockedTricks[Math.floor(Math.random() * lockedTricks.length)];
      pet.unlockedTricks.push(tr); lines.push(`🐾 Nowa Sztuczka 3D: ${TRICK_NAMES[tr] || tr}!`);
    } else if (roll < 0.50 && lockedShop.length > 0) {
      const pick = lockedShop[Math.floor(Math.random() * lockedShop.length)];
      pet.ownedItems.push(pick.id); lines.push(`👗 Rzadki Skarb z Szafy: ${pick.name}!`);
    } else if (roll < 0.66 && lockedDecors.length > 0) {
      const dc = lockedDecors[Math.floor(Math.random() * lockedDecors.length)];
      pet.roomDecors.unlocked.push(dc); lines.push(`🛋️ Nowy Mebel 3D: ${DECOR_NAMES[dc] || dc}!`);
    } else {
      const r = rollCardForTier(pet, ['rare', 'epic']);
      if (r) { featuredCard = r.card; if (r.isNew) lines.push(`🌟 EPICKA KARTA: ${r.card.ico} ${r.card.name}!`); else { emeralds += 45; lines.push(`🃏 Powtórka (${r.card.name}) → +45 💎`); } }
    }
    lines.push(`💎 +${emeralds} Szmaragdów`);
  } else {
    emeralds = 160; xp = 75;
    const lockedShop = RARE_SHOP_POOL.filter((x) => !pet.ownedItems.includes(x.id));
    if (Math.random() < 0.38 && lockedShop.length > 0) {
      const pick = lockedShop[Math.floor(Math.random() * lockedShop.length)];
      pet.ownedItems.push(pick.id); lines.push(`👑 LEGENDARNY SKARB Z SZAFY: ${pick.name}!`);
    } else {
      const r = rollCardForTier(pet, ['legendary']);
      if (r) { featuredCard = r.card; if (r.isNew) lines.push(`🌈 KARTA HOLO: ${r.card.ico} ${r.card.name}!`); else { emeralds += 90; lines.push(`🌈 Powtórka HOLO → +90 💎`); } }
    }
    const stk = pet.stickerAlbum.find((s) => s.date === getTodayKey()); if (stk) stk.holo = true;
    lines.push(`💎 +${emeralds} Szmaragdów`, '✨ Złota Naklejka HOLO!');
  }

  pet.emeralds += emeralds; pet.xp += xp; pet.level = calcLevelFromXp(pet.xp);
  pet.totalDropsOpened = (pet.totalDropsOpened || 0) + 1;
  pet.dropPityCount = tierIdx >= 2 ? 0 : (pet.dropPityCount || 0) + 1;
  pet.dropLegendPity = tierIdx >= 4 ? 0 : (pet.dropLegendPity || 0) + 1;

  const saved = savePetState(pet, true);
  if (isCloudConfigured()) syncPetState().catch(() => {});
  return { pet: saved, tier: DROP_TIERS[tierIdx], lines, featuredCard };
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
    .kl-drp-btn { appearance:none; border:3px solid #12172c; background:linear-gradient(180deg,#ffe047,#e89012); color:#1b1002; font-weight:900; font-size:1rem; padding:10px 22px; border-radius:14px; cursor:pointer; touch-action:manipulation; box-shadow:0 5px 0 #874104; transform:skewX(-6deg); }
    .kl-drp-btn.blue { background:linear-gradient(180deg,#54d4ff,#1f6ed9); color:#fff; box-shadow:0 5px 0 #0e387a; }
    .kl-drp-btn:active { transform:skewX(-6deg) translateY(3px); box-shadow:0 2px 0 #874104; }
    .kl-rev-ico { width:146px; height:146px; border-radius:22px; flex-shrink:0; display:flex; flex-direction:column; align-items:center; justify-content:center; font-size:4.2rem; background:radial-gradient(circle,#5638b8,#1a2252); border:3px solid #ffe047; box-shadow:0 0 28px rgba(255,224,71,.42); animation:klRevPop .35s cubic-bezier(.2,1.3,.4,1); }
    .kl-rev-shards { display:flex; gap:5px; justify-content:center; align-items:center; margin:2px 0; }
    .kl-rev-sh { width:24px; height:24px; border-radius:7px; border:2px solid #12172c; background:#12193b; display:flex; align-items:center; justify-content:center; font-size:0.82rem; }
    .kl-rev-sh.on { background:linear-gradient(180deg,#ffe047,#e89012); color:#1b1002; }
    @keyframes klRevPop { 0% { transform:scale(.5) rotate(-8deg); opacity:0; } 100% { transform:scale(1) rotate(0); opacity:1; } }
    @media (max-width: 480px) { .kl-drp-card { flex-direction:column; gap:10px; padding:14px; } .kl-drp-stage { width:100%; max-width:250px; height:190px; } }
  `;
}

/**
 * Animowany, poziomy Ekran Odbioru Nagrody (Misje / Kalendarz / Poziom / Pocztówka) — koniec cichego dodawania!
 */
export function openRewardRevealModal({
  title = '🎁 ODEBRANO NAGRODĘ!',
  icon = '🎁',
  lines = [],
  shardsAfter = null,
  dropReady = false,
  onOpenDrop = null,
  onClose = null
} = {}) {
  ensureDropsStyles();
  hapticChest();
  const overlay = document.createElement('div');
  overlay.className = 'kl-drp-overlay';
  const shBarHtml = shardsAfter !== null
    ? `<div style="font-size:0.78rem;color:#c7d8ff;font-weight:900;">Postęp do 3D Dropu: ${dropReady ? '7 / 7 GOTOWY!' : `${shardsAfter} / ${DROP_SHARDS_NEEDED}`}</div>
       <div class="kl-rev-shards">${Array.from({ length: DROP_SHARDS_NEEDED }, (_, i) => `<span class="kl-rev-sh ${(dropReady || i < shardsAfter) ? 'on' : ''}">★</span>`).join('')}</div>`
    : '';
  overlay.innerHTML = `
    <div class="kl-drp-card" role="dialog" aria-modal="true" aria-label="Odebrano nagrodę">
      <div class="kl-rev-ico">${icon}</div>
      <div class="kl-drp-info">
        <div class="kl-drp-tier" style="color:#ffe454;font-size:1.28rem;">${escapeHtml(title)}</div>
        <div class="kl-drp-rewards">${lines.map((ln) => `<div class="kl-drp-item">${escapeHtml(ln)}</div>`).join('')}</div>
        ${shBarHtml}
        <div style="display:flex;gap:10px;flex-wrap:wrap;justify-content:center;margin-top:4px;">
          ${dropReady ? '<button type="button" class="kl-drp-btn" id="kl-rev-drop">🌟 OTWÓRZ 3D DROP!</button>' : ''}
          <button type="button" class="kl-drp-btn ${dropReady ? 'blue' : ''}" id="kl-rev-ok">✨ SUPER!</button>
        </div>
      </div>
    </div>`;
  const mountHost = document.fullscreenElement || document.webkitFullscreenElement || document.body;
  mountHost.appendChild(overlay);

  const close = () => { overlay.remove(); onClose?.(); };
  overlay.querySelector('#kl-rev-ok')?.addEventListener('click', () => { hapticTap(); close(); });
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
      pulse = 1; const col = DROP_TIERS[tierIdx]?.color || '#facc15';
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
      metaEl.textContent = `Poz. ${outcome.effLvl} • Stuknięcia: ${clicks}/4`;
    } else if (rewardData) {
      rewEl.innerHTML = rewardData.lines.map((ln) => `<div class="kl-drp-item">${escapeHtml(ln)}</div>`).join('');
      rewEl.classList.remove('hidden'); doneBtn.classList.remove('hidden');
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
    if (closed) return; closed = true; stageCtrl?.dispose(); stageCtrl = null; overlay.remove();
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
