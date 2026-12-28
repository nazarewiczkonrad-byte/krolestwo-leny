/**
 * Królestwo Leny v6.0 — Osobna „Dzisiejsza Przygoda” (3 kroki) dla KAŻDEGO typu okularów!
 * Krok 9.1 | Zero-Decision Play:
 * - 👓 Okulary R/G:  1× Śledzenie/Refleks + 1× Sakkady + 1× Precyzja/Fuzja
 * - 🩹 Matowa Taśma: 1× Ostrość/Kontrast PL + 1× Kontur/Ruch/Czytanie PL + 1× Gra Akcji bez R/G
 */

import {
  getTodayKey,
  loadPetState,
  loadParentConfig,
  getMaxUnlockedLevel,
  claimAdventureBonus
} from './storage.js';
import { getGamesByIsland, getPlGames, getPatchActionGames } from '../games/registry.js';
import { isCloudConfigured, syncPetState } from './cloud.js';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function hashSeed(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h >>> 0);
}

function pickFrom(pool, seedOffset) {
  if (!Array.isArray(pool) || pool.length === 0) return null;
  return pool[seedOffset % pool.length];
}

function recommendedLevel(pet, gameId, therapyMode, unlockAll) {
  const starKey = (therapyMode === 'patch' && !['gabor', 'flankers', 'crowding', 'vernier', 'hunt', 'mot', 'contour', 'motion', 'reading'].includes(gameId))
    ? `${gameId}__patch`
    : gameId;
  const maxUnlocked = getMaxUnlockedLevel(pet, starKey, unlockAll);
  const starsMap = pet.stars?.[starKey] || {};
  // Wybierz najniższy odblokowany poziom bez 3 gwiazdek (albo najwyższy otwarty!)
  for (let lvl = 1; lvl <= maxUnlocked; lvl += 1) {
    if ((starsMap[String(lvl)] || 0) < 2) return lvl;
  }
  return maxUnlocked;
}

/**
 * Zwraca deterministyczny na dziś 3-krokowy plan OSOBNY dla 'dichoptic' i 'patch'.
 */
export function getDailyAdventure(therapyMode = 'dichoptic', pet = loadPetState(), cfg = loadParentConfig()) {
  const mode = therapyMode === 'patch' ? 'patch' : 'dichoptic';
  const today = getTodayKey();
  const seed = hashSeed(`${today}:${mode}`);

  let rawSteps = [];
  if (mode === 'patch') {
    const plAll = getPlGames().filter((g) => g.available);
    const acAll = getPatchActionGames().filter((g) => g.available);

    // Grupa 1: Ostrość / Kontrast V1
    const sharpPool = plAll.filter((g) => ['gabor', 'flankers', 'crowding', 'vernier', 'hunt'].includes(g.id));
    // Grupa 2: Nowe gry badawcze v6.0 (MOT / Kontur / Ruch / Czytanie) — bezpieczny fallback gdy jeszcze ich nie ma!
    const advPool = plAll.filter((g) => ['mot', 'contour', 'motion', 'reading'].includes(g.id));
    const step1 = pickFrom(sharpPool.length ? sharpPool : plAll, seed);
    const step2Candidates = (advPool.length ? advPool : plAll).filter((g) => g.id !== step1?.id);
    const step2 = pickFrom(step2Candidates.length ? step2Candidates : plAll, seed + 7);
    const step3 = pickFrom(acAll, seed + 13);

    rawSteps = [
      step1 ? { role: 'Ostrość', game: step1 } : null,
      step2 ? { role: advPool.length ? 'Uwaga / Ruch' : 'Kontrast', game: step2 } : null,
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
    index: idx + 1,
    role: st.role,
    gameId: st.game.id,
    name: st.game.name,
    icon: st.game.icon,
    level: recommendedLevel(pet, st.game.id, mode, cfg.unlockAllLevels),
    done: completedSet.has(st.game.id)
  }));

  const doneCount = steps.filter((s) => s.done).length;
  const allDone = steps.length > 0 && doneCount >= steps.length;
  const nextStep = steps.find((s) => !s.done) || null;

  return {
    mode,
    date: today,
    steps,
    doneCount,
    totalCount: steps.length,
    allDone,
    bonusClaimed: Boolean(advProgress.bonusClaimed),
    nextStep
  };
}

function ensureAdventureStyles() {
  if (document.getElementById('kl-adv-styles')) return;
  const style = document.createElement('style');
  style.id = 'kl-adv-styles';
  style.textContent = `
    .kl-adv-card { width:100%; box-sizing:border-box; border-radius:20px; padding:14px 15px; background:linear-gradient(145deg,rgba(44,36,20,.78),rgba(18,26,52,.94)); border:1.5px solid rgba(246,206,114,.55); box-shadow:0 10px 26px rgba(4,7,20,.42); display:flex; flex-direction:column; gap:10px; }
    .kl-adv-card.patch { background:linear-gradient(145deg,rgba(24,44,74,.86),rgba(14,22,42,.95)); border-color:rgba(135,196,255,.55); }
    .kl-adv-head { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:8px; }
    .kl-adv-title { margin:0; font-size:1.03rem; font-weight:900; color:#ffe5a3; }
    .kl-adv-card.patch .kl-adv-title { color:#b2dcff; }
    .kl-adv-steps { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:8px; }
    .kl-adv-step { appearance:none; text-align:left; background:rgba(10,16,34,.82); border:1.5px solid rgba(255,255,255,.16); border-radius:14px; padding:9px 8px; color:#e6eeff; cursor:pointer; touch-action:manipulation; display:flex; flex-direction:column; gap:2px; min-width:0; }
    .kl-adv-step.next { border-color:#ffd978; background:linear-gradient(160deg,rgba(68,54,22,.72),rgba(16,24,48,.92)); }
    .kl-adv-card.patch .kl-adv-step.next { border-color:#8ec8ff; background:linear-gradient(160deg,rgba(28,54,90,.78),rgba(14,22,44,.94)); }
    .kl-adv-step.done { border-color:rgba(98,212,154,.55); opacity:.82; }
    .kl-adv-s-top { display:flex; align-items:center; justify-content:space-between; font-size:0.72rem; color:#b8c8ec; font-weight:800; }
    .kl-adv-s-name { font-size:0.82rem; font-weight:800; color:#fff6df; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
    .kl-adv-cta { appearance:none; width:100%; border:1.5px solid #ffeaad; background:linear-gradient(180deg,#f5c965,#cd9228); color:#1b1204; font-weight:900; font-size:0.98rem; padding:11px 14px; border-radius:14px; cursor:pointer; touch-action:manipulation; }
    .kl-adv-card.patch .kl-adv-cta { background:linear-gradient(180deg,#8ec8ff,#4f91e0); border-color:#dceeff; color:#0b182c; }
    @media (max-width:480px) { .kl-adv-steps { grid-template-columns:1fr; } }
  `;
  document.head.appendChild(style);
}

/**
 * Zwraca HTML karty Dzisiejszej Przygody dla wybranego trybu ('dichoptic' | 'patch').
 */
export function buildAdventureCardHtml(therapyMode = 'dichoptic') {
  ensureAdventureStyles();
  const adv = getDailyAdventure(therapyMode);
  const isPatch = adv.mode === 'patch';

  const stepsHtml = adv.steps.map((s) => {
    const isNext = adv.nextStep && adv.nextStep.gameId === s.gameId;
    return `
      <button type="button" class="kl-adv-step ${s.done ? 'done' : (isNext ? 'next' : '')}"
        data-adv-launch="${s.gameId}" data-adv-mode="${adv.mode}" data-adv-lvl="${s.level}">
        <div class="kl-adv-s-top"><span>${s.done ? '✅' : `${s.index}.`} ${escapeHtml(s.role)}</span><span>Poz.${s.level}</span></div>
        <div class="kl-adv-s-name">${s.icon} ${escapeHtml(s.name)}</div>
      </button>`;
  }).join('');

  let ctaHtml = '';
  if (adv.allDone && !adv.bonusClaimed) {
    ctaHtml = `<button type="button" class="kl-adv-cta" data-adv-claim="${adv.mode}">🎁 Odbierz bonus Przygody (+40 XP • +25 💎)!</button>`;
  } else if (adv.allDone && adv.bonusClaimed) {
    ctaHtml = `<div style="text-align:center;font-size:0.86rem;font-weight:800;color:#9bf3b4;">🏆 Przygoda ${isPatch ? 'w Taśmie' : 'w Okularach R/G'} na dziś ukończona!</div>`;
  } else if (adv.nextStep) {
    ctaHtml = `<button type="button" class="kl-adv-cta" data-adv-launch="${adv.nextStep.gameId}" data-adv-mode="${adv.mode}" data-adv-lvl="${adv.nextStep.level}">
      ✨ Start Przygody (${adv.doneCount + 1}/${adv.totalCount}): ${adv.nextStep.icon} ${escapeHtml(adv.nextStep.name)}
    </button>`;
  }

  return `
    <section class="kl-adv-card ${isPatch ? 'patch' : ''}">
      <div class="kl-adv-head">
        <h3 class="kl-adv-title">${isPatch ? '🩹 Przygoda Dnia — Matowa Taśma' : '👓 Przygoda Dnia — Okulary R/G'}</h3>
        <span style="font-size:0.8rem;font-weight:800;color:#ffe7aa;">${adv.doneCount} / ${adv.totalCount}</span>
      </div>
      <div class="kl-adv-steps">${stepsHtml}</div>
      ${ctaHtml}
    </section>`;
}

/**
 * Podpina kliknięcia karty z buildAdventureCardHtml().
 */
export function bindAdventureCard(rootEl, { onLaunch, onClaimed } = {}) {
  if (!rootEl) return;
  rootEl.querySelectorAll('[data-adv-launch]').forEach((btn) => {
    btn.addEventListener('click', () => {
      onLaunch?.({
        gameId: btn.dataset.advLaunch,
        therapyMode: btn.dataset.advMode === 'patch' ? 'patch' : 'dichoptic',
        level: Number(btn.dataset.advLvl) || 1
      });
    });
  });
  rootEl.querySelectorAll('[data-adv-claim]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = btn.dataset.advClaim === 'patch' ? 'patch' : 'dichoptic';
      const updated = claimAdventureBonus(mode);
      if (updated) {
        if (isCloudConfigured()) syncPetState().catch(() => {});
        onClaimed?.(mode);
      }
    });
  });
}
