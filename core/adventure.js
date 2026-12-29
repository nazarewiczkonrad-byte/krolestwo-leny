/**
 * Królestwo Leny v9.0 — Mądry Plan Dnia: Dzienna Wyprawa 3 Kroków (Zero-Decision Play)
 * Krok 6 | 1 wielki przycisk START + podpowiedź Odłamków 7/7 + animowany odbiór bonusu Wyprawy!
 */

import {
  getTodayKey, loadPetState, loadParentConfig, getMaxUnlockedLevel,
  claimAdventureBonus, DROP_SHARDS_NEEDED
} from './storage.js';
import { openRewardRevealModal } from './drops.js';
import { getGamesByIsland, getPlGames, getPatchActionGames } from '../games/registry.js';
import { isCloudConfigured, syncPetState } from './cloud.js';
import { hapticTap } from './haptics.js';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function hashSeed(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return Math.abs(h >>> 0);
}

function pickFrom(pool, seedOffset) {
  if (!Array.isArray(pool) || pool.length === 0) return null;
  return pool[seedOffset % pool.length];
}

function recommendedLevel(pet, gameId, therapyMode, unlockAll) {
  const plIds = ['gabor', 'flankers', 'crowding', 'vernier', 'hunt', 'mot', 'contour', 'motion', 'reading'];
  const starKey = (therapyMode === 'patch' && !plIds.includes(gameId)) ? `${gameId}__patch` : gameId;
  const maxUnlocked = getMaxUnlockedLevel(pet, starKey, unlockAll);
  const starsMap = pet.stars?.[starKey] || {};
  for (let lvl = 1; lvl <= maxUnlocked; lvl += 1) if ((starsMap[String(lvl)] || 0) < 2) return lvl;
  return maxUnlocked;
}

export function getDailyAdventure(therapyMode = 'dichoptic', pet = loadPetState(), cfg = loadParentConfig()) {
  const mode = therapyMode === 'patch' ? 'patch' : 'dichoptic';
  const today = getTodayKey();
  const seed = hashSeed(`${today}:${mode}`);

  let rawSteps = [];
  if (mode === 'patch') {
    const plAll = getPlGames().filter((g) => g.available);
    const acAll = getPatchActionGames().filter((g) => g.available);
    const sharpPool = plAll.filter((g) => ['gabor', 'flankers', 'crowding', 'vernier', 'hunt'].includes(g.id));
    const advPool = plAll.filter((g) => ['mot', 'contour', 'motion', 'reading'].includes(g.id));
    const step1 = pickFrom(sharpPool.length ? sharpPool : plAll, seed);
    const step2Pool = (advPool.length ? advPool : plAll).filter((g) => g.id !== step1?.id);
    const step2 = pickFrom(step2Pool.length ? step2Pool : plAll, seed + 7);
    const step3 = pickFrom(acAll, seed + 13);
    rawSteps = [
      step1 ? { role: 'Ostrość', game: step1 } : null,
      step2 ? { role: 'Uwaga / Ruch', game: step2 } : null,
      step3 ? { role: 'Akcja', game: step3 } : null
    ].filter(Boolean);
  } else {
    const isl1 = getGamesByIsland(1).filter((g) => g.available);
    const isl2 = getGamesByIsland(2).filter((g) => g.available);
    const isl34 = [...getGamesByIsland(3), ...getGamesByIsland(4)].filter((g) => g.available);
    const step1 = pickFrom(isl1, seed);
    const step2 = pickFrom(isl2, seed + 5);
    const step3 = pickFrom(isl34, seed + 11);
    rawSteps = [
      step1 ? { role: 'Refleks', game: step1 } : null,
      step2 ? { role: 'Sakkady', game: step2 } : null,
      step3 ? { role: 'Fuzja', game: step3 } : null
    ].filter(Boolean);
  }

  const advProgress = pet.daily?.adventures?.[mode] || { completed: [], bonusClaimed: false };
  const completedSet = new Set(advProgress.completed || []);
  const steps = rawSteps.map((st, idx) => ({
    index: idx + 1, role: st.role, gameId: st.game.id, name: st.game.name, icon: st.game.icon,
    level: recommendedLevel(pet, st.game.id, mode, cfg.unlockAllLevels),
    done: completedSet.has(st.game.id)
  }));

  const doneCount = steps.filter((s) => s.done).length;
  const allDone = steps.length > 0 && doneCount >= steps.length;
  return { mode, date: today, steps, doneCount, totalCount: steps.length, allDone, bonusClaimed: Boolean(advProgress.bonusClaimed), nextStep: steps.find((s) => !s.done) || null };
}

function ensureAdventureStyles() {
  let style = document.getElementById('kl-adv-styles');
  if (!style) { style = document.createElement('style'); style.id = 'kl-adv-styles'; document.head.appendChild(style); }
  style.textContent = `
    .kl-adv-card { width:100%; box-sizing:border-box; border-radius:20px; padding:14px 16px; background:linear-gradient(145deg,#3d2e14,#1a2454); border:2.5px solid #12172c; box-shadow:0 7px 0 #0c1024, 0 14px 28px rgba(4,7,20,.45); display:flex; flex-direction:column; gap:10px; }
    .kl-adv-card.patch { background:linear-gradient(145deg,#183d6b,#131f47); }
    .kl-adv-head { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:8px; }
    .kl-adv-title { margin:0; font-size:1.06rem; font-weight:900; color:#ffe680; text-shadow:0 2px 0 #11162a; }
    .kl-adv-card.patch .kl-adv-title { color:#93e5ff; }
    .kl-adv-smart { font-size:0.78rem; font-weight:900; color:#d4ffe6; background:rgba(12,18,42,.7); border:1.5px solid #5ef09b; border-radius:999px; padding:3px 10px; }
    .kl-adv-steps { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:8px; }
    .kl-adv-step { appearance:none; text-align:left; background:#121b3d; border:2px solid #24336b; border-radius:14px; padding:9px 9px; color:#e6eeff; cursor:pointer; touch-action:manipulation; display:flex; flex-direction:column; gap:3px; min-width:0; }
    .kl-adv-step.next { border-color:#ffe047; background:linear-gradient(160deg,#594114,#1a234f); box-shadow:0 0 12px rgba(255,224,71,.28); }
    .kl-adv-card.patch .kl-adv-step.next { border-color:#54d4ff; background:linear-gradient(160deg,#18497a,#141f47); }
    .kl-adv-step.done { border-color:#4ade80; background:linear-gradient(160deg,#164a35,#132145); opacity:.86; }
    .kl-adv-s-top { display:flex; align-items:center; justify-content:space-between; font-size:0.72rem; color:#b8c8ec; font-weight:900; }
    .kl-adv-s-name { font-size:0.84rem; font-weight:900; color:#fff8e0; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
    .kl-adv-cta { appearance:none; width:100%; border:3px solid #12172c; background:linear-gradient(180deg,#ffe84d,#e88d12); color:#1b1002; font-weight:900; font-size:1.02rem; padding:12px 16px; border-radius:14px; cursor:pointer; touch-action:manipulation; box-shadow:0 5px 0 #874104; }
    .kl-adv-card.patch .kl-adv-cta { background:linear-gradient(180deg,#54d4ff,#1f6ed9); color:#fff; box-shadow:0 5px 0 #0e387a; }
    .kl-adv-cta:active { transform:translateY(3px); box-shadow:0 2px 0 #874104; }
    @media (max-width:480px) { .kl-adv-steps { grid-template-columns:1fr; } }
  `;
}

export function buildAdventureCardHtml(therapyMode = 'dichoptic') {
  ensureAdventureStyles();
  const pet = loadPetState();
  const adv = getDailyAdventure(therapyMode, pet);
  const isPatch = adv.mode === 'patch';
  const leftShards = Math.max(1, DROP_SHARDS_NEEDED - (pet.dropShards || 0));

  const stepsHtml = adv.steps.map((s) => {
    const isNext = adv.nextStep && adv.nextStep.gameId === s.gameId;
    return `
      <button type="button" class="kl-adv-step ${s.done ? 'done' : (isNext ? 'next' : '')}"
        data-adv-launch="${s.gameId}" data-adv-mode="${adv.mode}" data-adv-lvl="${s.level}">
        <div class="kl-adv-s-top"><span>${s.done ? '✅' : `Krok ${s.index}`} &bull; ${escapeHtml(s.role)}</span><span>Poz.${s.level}</span></div>
        <div class="kl-adv-s-name">${s.icon} ${escapeHtml(s.name)}</div>
      </button>`;
  }).join('');

  let ctaHtml = '';
  if (adv.allDone && !adv.bonusClaimed) {
    ctaHtml = `<button type="button" class="kl-adv-cta" data-adv-claim="${adv.mode}">🎁 ODBIERZ SKARB WYPRAWY! (⭐ +2 Odłamki • +20 💎 • +40 XP Sezonu)</button>`;
  } else if (adv.allDone && adv.bonusClaimed) {
    ctaHtml = `<div style="text-align:center;font-size:0.88rem;font-weight:900;color:#6ff2a6;">🏆 Dzisiejsza Wyprawa ${isPatch ? 'w Taśmie' : 'R/G'} zaliczona! Możesz zagrać w dowolną grę poniżej!</div>`;
  } else if (adv.nextStep) {
    ctaHtml = `<button type="button" class="kl-adv-cta" data-adv-launch="${adv.nextStep.gameId}" data-adv-mode="${adv.mode}" data-adv-lvl="${adv.nextStep.level}">
      ▶ START WYPRAWY (Krok ${adv.doneCount + 1}/${adv.totalCount}): ${adv.nextStep.icon} ${escapeHtml(adv.nextStep.name)}
    </button>`;
  }

  return `
    <section class="kl-adv-card ${isPatch ? 'patch' : ''}">
      <div class="kl-adv-head">
        <h3 class="kl-adv-title">${isPatch ? '🗺️ Mądry Plan Dnia — Matowa Taśma' : '🗺️ Mądry Plan Dnia — Okulary R/G'}</h3>
        <span class="kl-adv-smart">⭐ ${leftShards === 1 ? '1 Odłamek do 3D Dropu!' : `Do 3D Dropu: ${leftShards}⭐`} &bull; ${adv.doneCount}/${adv.totalCount}</span>
      </div>
      <div class="kl-adv-steps">${stepsHtml}</div>
      ${ctaHtml}
    </section>`;
}

export function bindAdventureCard(rootEl, { onLaunch, onClaimed } = {}) {
  if (!rootEl) return;
  rootEl.querySelectorAll('[data-adv-launch]').forEach((btn) => {
    btn.addEventListener('click', () => {
      hapticTap();
      onLaunch?.({ gameId: btn.dataset.advLaunch, therapyMode: btn.dataset.advMode === 'patch' ? 'patch' : 'dichoptic', level: Number(btn.dataset.advLvl) || 1 });
    });
  });
  rootEl.querySelectorAll('[data-adv-claim]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = btn.dataset.advClaim === 'patch' ? 'patch' : 'dichoptic';
      const beforeDrops = loadPetState().pendingDrops?.length || 0;
      const updated = claimAdventureBonus(mode);
      if (!updated) return;
      if (isCloudConfigured()) syncPetState().catch(() => {});
      const forged = (updated.pendingDrops?.length || 0) > beforeDrops;
      openRewardRevealModal({
        title: 'WYPRAWA DNIA UKOŃCZONA!', icon: '🗺️',
        lines: ['⭐ +2 Odłamki do 3D Dropu!', '💎 +20 Szmaragdów', '🎟️ +40 XP Karnetu Sezonu!'],
        shardsAfter: updated.dropShards, dropReady: forged,
        onClose: () => onClaimed?.(mode)
      });
    });
  });
}
