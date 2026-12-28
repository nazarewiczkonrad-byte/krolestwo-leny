/**
 * Królestwo Leny — Główny router aplikacji (v4.0 PRO: Okulary R/G + Matowa Biała Taśma!)
 * Krok 6.8 | 24 gry dichoptyczne + 5 ćwiczeń PL + 8 gier akcji bez R/G = 29 gier!
 */

import {
  clamp,
  getActiveProfile,
  loadParentConfig,
  saveParentConfig,
  loadSessions,
  getUnsyncedSessions,
  loadPetState,
  getDailyLimitStatus,
  getGameStars,
  getMaxUnlockedLevel,
  getPlBestThreshold,
  loadUiState,
  saveUiState,
  setSelectedTherapyMode,
  isModePromptNeeded
} from './core/storage.js';
import { renderKingdomView } from './core/pou.js';
import { renderCalibrationView } from './core/calibration.js';
import { renderSettingsView } from './core/settings.js';
import { launchGameSession } from './core/engine.js';
import { renderProgressView, renderCompareView, evaluateAutoBalance } from './core/compare.js';
import {
  buildModeSwitchBarHtml,
  bindModeSwitchBar,
  openModeChoiceModal
} from './core/modegate.js';
import {
  isCloudConfigured,
  isParentCloudSignedIn,
  syncAll,
  pushUnsyncedSessions,
  syncPetState,
  pullRemoteParentConfig,
  pushRemoteParentConfig
} from './core/cloud.js';
import {
  ISLANDS,
  getGamesByIsland,
  getPlGames,
  getPatchActionGames,
  loadGameModule
} from './games/registry.js';

export const APP_VERSION = 'v4.00';
const $ = (id) => document.getElementById(id);

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function formatMinSec(sec) {
  const s = Math.max(0, Math.floor(Number(sec) || 0));
  return `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, '0')} s`;
}

function formatPlBest(gameId, val) {
  if (!Number.isFinite(Number(val)) || Number(val) <= 0) return '—';
  const v = Number(val);
  if (gameId === 'vernier') return `${v.toFixed(1)} mm`;
  if (gameId === 'crowding') return `${v.toFixed(2)}×`;
  return `${Math.round(v)}%`;
}

function ensureHubStyles() {
  if (document.getElementById('kl-hub-styles')) return;
  const style = document.createElement('style');
  style.id = 'kl-hub-styles';
  style.textContent = `
    .kl-hub-wrap { display:flex; flex-direction:column; gap:14px; max-width:1020px; width:100%; min-width:0; margin:0 auto; padding:4px 0 28px; box-sizing:border-box; touch-action:manipulation; }
    .kl-hub-banner { background:linear-gradient(150deg,rgba(25,36,68,.88),rgba(13,19,39,.92)); border:1.5px solid rgba(246,206,114,.38); border-radius:20px; padding:14px 16px; display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:10px; }
    .kl-hub-sec-title { margin:6px 2px 0; font-size:1.05rem; font-weight:900; color:#ffe5a3; }
    .kl-hub-islands { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,180px),1fr)); gap:10px; }
    .kl-isl-btn { appearance:none; text-align:left; background:rgba(15,22,44,.84); border:1.5px solid rgba(255,255,255,.16); border-radius:16px; padding:11px 13px; color:#dfe7fb; cursor:pointer; touch-action:manipulation; }
    .kl-isl-btn.active { background:linear-gradient(155deg,rgba(64,52,22,.82),rgba(28,35,66,.92)); border-color:#ffd978; }
    .kl-isl-name { font-weight:800; font-size:0.94rem; color:#ffe6a6; }
    .kl-isl-meta { font-size:0.79rem; color:#b9c7e8; margin-top:3px; }
    .kl-games-grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,290px),1fr)); gap:13px; }
    .kl-gcard { background:linear-gradient(155deg,rgba(22,31,58,.88),rgba(13,19,38,.93)); border:1.5px solid rgba(246,206,114,.36); border-radius:20px; padding:15px; display:flex; flex-direction:column; gap:10px; box-shadow:0 12px 28px rgba(4,7,18,.4); }
    .kl-gcard.patch-card { border-color:rgba(135,196,255,.42); background:linear-gradient(155deg,rgba(24,38,66,.90),rgba(13,20,38,.94)); }
    .kl-gcard-head { display:flex; align-items:flex-start; justify-content:space-between; gap:10px; }
    .kl-gcard-title { margin:0; font-size:1.1rem; font-weight:800; color:#ffe5a3; }
    .kl-gcard-tag { font-size:0.77rem; color:#aebde2; margin-top:2px; }
    .kl-gcard-desc { margin:0; font-size:0.86rem; color:#d2dcf4; line-height:1.42; }
    .kl-lvl-grid { display:grid; grid-template-columns:repeat(5,1fr); gap:6px; }
    .kl-lvl-btn { appearance:none; border:1px solid rgba(255,255,255,.18); background:rgba(10,16,34,.82); color:#e4ecff; border-radius:10px; padding:6px 2px; font-size:0.78rem; font-weight:800; cursor:pointer; touch-action:manipulation; display:flex; flex-direction:column; align-items:center; line-height:1.15; }
    .kl-lvl-btn.active { background:linear-gradient(180deg,#f3c45f,#cc9129); color:#1c1304; border-color:#ffeaad; }
    .kl-lvl-btn.locked { opacity:.42; cursor:not-allowed; }
    .kl-lvl-stars { font-size:0.68rem; letter-spacing:-1px; margin-top:2px; }
    .kl-play-btn { appearance:none; width:100%; border:1.5px solid #ffeaad; background:linear-gradient(180deg,#f5c965,#cd9228); color:#1b1204; font-weight:900; font-size:0.96rem; padding:11px 15px; border-radius:14px; cursor:pointer; touch-action:manipulation; margin-top:auto; }
    .kl-play-btn.patch-btn { background:linear-gradient(180deg,#8ec8ff,#4f91e0); border-color:#dceeff; color:#0b182c; }
    .kl-play-btn:disabled { opacity:.55; cursor:not-allowed; }
    .kl-hub-err { background:rgba(164,44,58,.24); border:1px solid rgba(255,148,158,.5); color:#ffd5da; padding:10px 14px; border-radius:12px; font-size:0.88rem; font-weight:700; }
  `;
  document.head.appendChild(style);
}

let activeTab = 'kingdom';
let activeCleanup = null;
let hubErrorMsg = '';
let lastBgSyncTs = 0;

function updateHeaderStatus() {
  const prof = getActiveProfile();
  const cfg = loadParentConfig();
  const ui = loadUiState();
  if ($('app-ver')) $('app-ver').textContent = APP_VERSION;
  const hsub = $('hsub');
  if (!hsub) return;

  const isPatch = ui.lastTherapyMode === 'patch';
  const modeStr = isPatch
    ? '🩹 Tryb Taśmy Matowej (bez R/G)'
    : `${cfg.rolesSwapped ? '⚠️ Role zamienione (L↔P)' : '👓 Okulary L-Zielony / P-Czerwony'} • Kontr. P: ${cfg.rightEyeContrast}%`;
  const testLabel = cfg.testMode ? ' • 🧪 TEST' : '';
  const pending = getUnsyncedSessions().length;
  const cloudBadge = isCloudConfigured() ? (pending > 0 ? ` • ☁️⏳(${pending})` : ' • ☁️') : '';
  hsub.textContent = `${modeStr} • ${prof.name}${testLabel}${cloudBadge} • ${APP_VERSION}`;
}

function getIslandStars(petState, islandId) {
  return getGamesByIsland(islandId).reduce((sum, g) => sum + getGameStars(petState, g.id).total, 0);
}

function handleAfterSessionSaved() {
  const cfg = loadParentConfig();
  if (cfg.autoBalance) {
    // Auto-Balans wyłącznie dla sesji dichoptycznych R/G (nigdy nie miesza Taśmy Matowej!)
    const rgSessions = loadSessions().filter((s) => (s?.therapyMode || 'dichoptic') === 'dichoptic');
    const rec = evaluateAutoBalance(rgSessions, cfg.rightEyeContrast);
    if (rec.action === 'up' || rec.action === 'down') {
      saveParentConfig({ rightEyeContrast: rec.recommendedContrast });
      if (isCloudConfigured() && isParentCloudSignedIn()) pushRemoteParentConfig().catch(() => {});
    }
  }
  updateHeaderStatus();
}

function triggerPostRoundCloudSync() {
  if (!isCloudConfigured()) return;
  Promise.allSettled([pushUnsyncedSessions(), syncPetState()]).then(() => updateHeaderStatus()).catch(() => {});
}

function runQuietBackgroundSync(fullPull = false) {
  if (!isCloudConfigured()) return;
  const now = Date.now();
  if (!fullPull && now - lastBgSyncTs < 20_000) return;
  lastBgSyncTs = now;
  const task = fullPull
    ? syncAll({ pullSessions: true, forceConfig: !isParentCloudSignedIn() })
    : Promise.allSettled([pullRemoteParentConfig(!isParentCloudSignedIn()), pushUnsyncedSessions(), syncPetState()]);
  Promise.resolve(task).then(() => updateHeaderStatus()).catch(() => {});
}

function goToGamesWithPrompt() {
  if (isModePromptNeeded()) {
    openModeChoiceModal({
      showCancel: true,
      onSelect: () => { activeTab = 'games'; renderTab(); }
    });
    return;
  }
  activeTab = 'games';
  renderTab();
}

function buildGameCardHtml(g, { pet, cfg, ui, launchMode }) {
  const isPatchLaunch = launchMode === 'patch';
  const isPl = Boolean(g.isPlGame);
  const starKey = (isPatchLaunch && !isPl) ? `${g.id}__patch` : g.id;
  const gStars = getGameStars(pet, starKey);
  const maxUnlocked = getMaxUnlockedLevel(pet, starKey, cfg.unlockAllLevels);
  const selectedLvl = Math.round(clamp(Number(ui.lastLevelByGame?.[starKey]) || 1, 1, maxUnlocked, 1));
  const best = pet.bestScores?.[starKey];
  const plBest = isPl ? getPlBestThreshold(pet, g.id) : null;

  const lvlButtons = [];
  for (let lvl = 1; lvl <= 10; lvl += 1) {
    const unlocked = lvl <= maxUnlocked;
    const st = gStars.levels[String(lvl)] || 0;
    const icons = unlocked ? (st > 0 ? '★'.repeat(st) + '☆'.repeat(3 - st) : '☆☆☆') : '🔒';
    lvlButtons.push(`<button type="button" class="kl-lvl-btn ${lvl === selectedLvl ? 'active' : ''} ${unlocked ? '' : 'locked'}" data-pick-key="${starKey}" data-pick-lvl="${lvl}" ${unlocked ? '' : 'disabled'}><span>${lvl}${lvl >= 6 ? '👑' : ''}</span><span class="kl-lvl-stars">${icons}</span></button>`);
  }

  return `
    <article class="kl-gcard ${isPatchLaunch ? 'patch-card' : ''}">
      <div class="kl-gcard-head">
        <div>
          <h3 class="kl-gcard-title">${g.icon} ${escapeHtml(g.name)}</h3>
          <div class="kl-gcard-tag">${escapeHtml(g.tag)} • ${escapeHtml(g.controlsLabel)}</div>
        </div>
        <span class="pill pill-g">⭐ ${gStars.total}/30</span>
      </div>
      <p class="kl-gcard-desc">${escapeHtml(g.desc)}</p>
      ${isPl ? `<div style="font-size:0.79rem;color:#b8dbff;">🎯 Najlepszy próg: <strong>${escapeHtml(formatPlBest(g.id, plBest))}</strong> (niżej = ostrzej!)</div>`
        : (best ? `<div style="font-size:0.78rem;color:#b8c8ec;">🏆 Rekord: <strong>${best.score || 0} pkt</strong> • Celność: <strong>${best.accuracyPct || 0}%</strong>${best.bestRtMs ? ` • RT: <strong>${best.bestRtMs} ms</strong>` : ''}</div>` : '')}
      <div>
        <div style="font-size:0.76rem;color:#c7d4f2;margin-bottom:5px;font-weight:700;">Poziom (1–5 podstawowe, 6–10 👑 mistrzowskie):</div>
        <div class="kl-lvl-grid">${lvlButtons.join('')}</div>
      </div>
      <button type="button" class="kl-play-btn ${isPatchLaunch ? 'patch-btn' : ''}" data-launch-game="${g.id}" data-launch-mode="${launchMode}" data-launch-lvl="${selectedLvl}">
        ${isPatchLaunch ? '🩹' : '▶'} GRAJ — Poziom ${selectedLvl}
      </button>
    </article>`;
}

function renderGamesHub(main) {
  ensureHubStyles();
  const pet = loadPetState();
  const cfg = loadParentConfig();
  const ui = loadUiState();
  const activeMode = ui.lastTherapyMode === 'patch' ? 'patch' : 'dichoptic';
  const daily = getDailyLimitStatus(pet, cfg, activeMode);

  let contentHtml = '';
  if (activeMode === 'patch') {
    const plGames = getPlGames();
    const actionGames = getPatchActionGames();
    const plStars = plGames.reduce((sum, g) => sum + getGameStars(pet, g.id).total, 0);

    contentHtml = `
      <section class="kl-hub-banner" style="border-color:rgba(135,196,255,.48);">
        <div>
          <strong style="color:#a8d8ff;font-size:1.05rem;">🩹 Tryb w Białej Matowej Taśmie (Oko Prawe zaklejone)</strong>
          <div style="font-size:0.84rem;color:#c8d8f5;margin-top:3px;">Pełna jasność bez okularów R/G! Najpierw 1–2 krótkie ćwiczenia ostrości PL, potem dla zabawy gra akcji.</div>
        </div>
        <div style="text-align:right;font-size:0.84rem;color:#d6e6ff;">
          ⏱️ Dziś (ekran): <strong>${formatMinSec(daily.patchPlayedSec)} / ${daily.patchLimitMin} min</strong><br/>
          ⭐ Gwiazdki PL: <strong>${plStars} / 150</strong>${cfg.testMode ? ' • <strong style="color:#ffd27d">🧪 TEST</strong>' : ''}
        </div>
      </section>
      <div class="kl-hub-sec-title">🧠 Ćwiczenia Ostrości i Kontrastu (Perceptual Learning • 5 gier)</div>
      <section class="kl-games-grid">${plGames.map((g) => buildGameCardHtml(g, { pet, cfg, ui, launchMode: 'patch' })).join('')}</section>
      <div class="kl-hub-sec-title">⚡ Gry Akcji bez Okularów R/G (badanie RCT 2025 • 8 gier)</div>
      <section class="kl-games-grid">${actionGames.map((g) => buildGameCardHtml(g, { pet, cfg, ui, launchMode: 'patch' })).join('')}</section>`;
  } else {
    const activeIslandId = Math.round(clamp(ui.lastIsland, 1, 4, 1));
    const rgIslands = ISLANDS.filter((i) => i.mode === 'dichoptic');
    const activeIsland = rgIslands.find((i) => i.id === activeIslandId) || rgIslands[0];
    const islandGames = getGamesByIsland(activeIsland.id);
    const totalRgStars = rgIslands.reduce((s, isl) => s + getIslandStars(pet, isl.id), 0);

    const islandsHtml = rgIslands.map((isl) => {
      const ready = getGamesByIsland(isl.id).filter((g) => g.available).length;
      return `<button type="button" class="kl-isl-btn ${isl.id === activeIsland.id ? 'active' : ''}" data-island="${isl.id}"><div class="kl-isl-name">${isl.icon} ${escapeHtml(isl.shortName)} (${ready}/6)</div><div class="kl-isl-meta">⭐ ${getIslandStars(pet, isl.id)} / 180</div></button>`;
    }).join('');

    contentHtml = `
      <section class="kl-hub-banner">
        <div>
          <strong style="color:#ffe39d;font-size:1.05rem;">${activeIsland.icon} ${escapeHtml(activeIsland.name)}</strong>
          <div style="font-size:0.84rem;color:#c6d3f0;margin-top:3px;">${escapeHtml(activeIsland.desc)}</div>
        </div>
        <div style="text-align:right;font-size:0.84rem;color:#d6e0f8;">
          ⏱️ Dziś (R/G): <strong>${formatMinSec(daily.dichopticPlayedSec)} / ${daily.dichopticLimitMin} min</strong><br/>
          ⭐ R/G: <strong>${totalRgStars}/720</strong> • Kontrast P: <strong>${cfg.rightEyeContrast}%</strong>${cfg.testMode ? ' • <strong style="color:#ffd27d">🧪 TEST</strong>' : ''}
        </div>
      </section>
      <div class="kl-hub-islands">${islandsHtml}</div>
      <section class="kl-games-grid">${islandGames.map((g) => buildGameCardHtml(g, { pet, cfg, ui, launchMode: 'dichoptic' })).join('')}</section>`;
  }

  main.innerHTML = `
    <div class="kl-hub-wrap">
      ${buildModeSwitchBarHtml(activeMode)}
      ${hubErrorMsg ? `<div class="kl-hub-err">⚠️ ${escapeHtml(hubErrorMsg)}</div>` : ''}
      ${contentHtml}
    </div>`;

  bindModeSwitchBar(main, () => { hubErrorMsg = ''; renderTab(); });

  main.querySelectorAll('[data-island]').forEach((b) => b.addEventListener('click', () => {
    hubErrorMsg = '';
    saveUiState({ lastIsland: Number(b.dataset.island) });
    renderTab();
  }));

  main.querySelectorAll('[data-pick-key]').forEach((b) => b.addEventListener('click', () => {
    const curr = loadUiState();
    saveUiState({ lastLevelByGame: { ...(curr.lastLevelByGame || {}), [b.dataset.pickKey]: Number(b.dataset.pickLvl) } });
    renderTab();
  }));

  main.querySelectorAll('[data-launch-game]').forEach((b) => b.addEventListener('click', async () => {
    b.disabled = true; b.textContent = '⏳ Wczytywanie...'; hubErrorMsg = '';
    const launchMode = b.dataset.launchMode === 'patch' ? 'patch' : 'dichoptic';
    try {
      const game = await loadGameModule(b.dataset.launchGame);
      launchGameSession({
        game,
        level: Number(b.dataset.launchLvl) || 1,
        therapyMode: launchMode,
        onConfigChanged: () => updateHeaderStatus(),
        onSessionSaved: () => handleAfterSessionSaved(),
        onCloudSyncNeeded: () => triggerPostRoundCloudSync(),
        onSwitchMode: (otherMode) => { setSelectedTherapyMode(otherMode); renderTab(); },
        onExit: () => renderTab()
      });
    } catch (err) {
      hubErrorMsg = err?.message || 'Nie udało się uruchomić gry.';
      renderTab();
    }
  }));
}

function renderTab() {
  const main = $('main');
  if (!main) return;
  if (typeof activeCleanup === 'function') { try { activeCleanup(); } catch { /* ok */ } activeCleanup = null; }
  document.querySelectorAll('.ntab').forEach((b) => b.classList.toggle('active', b.dataset.tab === activeTab));
  updateHeaderStatus();

  try {
    if (activeTab === 'kingdom') {
      activeCleanup = renderKingdomView(main, {
        onGoToGames: () => goToGamesWithPrompt(),
        onStateChanged: () => updateHeaderStatus()
      });
    } else if (activeTab === 'games') {
      renderGamesHub(main);
    } else if (activeTab === 'calibration') {
      activeCleanup = renderCalibrationView(main, { onChange: updateHeaderStatus });
    } else if (activeTab === 'progress') {
      activeCleanup = renderProgressView(main, { onConfigChanged: updateHeaderStatus });
    } else if (activeTab === 'compare') {
      activeCleanup = renderCompareView(main, { onConfigChanged: updateHeaderStatus });
    } else if (activeTab === 'settings') {
      activeCleanup = renderSettingsView(main, { onChange: updateHeaderStatus });
    }
  } catch (err) {
    main.innerHTML = `<section class="card"><h2 style="margin:0 0 8px">⚠️ Problem z wczytaniem zakładki</h2><p class="sub">${escapeHtml(err?.message || 'Nieznany błąd.')}</p></section>`;
  }
}

document.querySelectorAll('.ntab').forEach((b) => b.addEventListener('click', () => {
  if (!b.dataset.tab) return;
  hubErrorMsg = '';
  if (b.dataset.tab === 'games' && activeTab !== 'games') {
    goToGamesWithPrompt();
    return;
  }
  activeTab = b.dataset.tab;
  renderTab();
}));

document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') runQuietBackgroundSync(false); });
window.addEventListener('online', () => runQuietBackgroundSync(false));

updateHeaderStatus();
renderTab();
runQuietBackgroundSync(true);
