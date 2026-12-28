/**
 * Królestwo Leny — Główny router aplikacji + Chmura Supabase Offline-First
 * Krok 2.2b | Cichy sync przy starcie, po powrocie z tła (visibilitychange) i po każdej rundzie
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
  getXpProgress,
  getTotalStars,
  getGameStars,
  getMaxUnlockedLevel,
  loadUiState,
  saveUiState
} from './core/storage.js';
import { renderCalibrationView } from './core/calibration.js';
import { renderSettingsView } from './core/settings.js';
import { launchGameSession } from './core/engine.js';
import { renderProgressView, renderCompareView, evaluateAutoBalance } from './core/compare.js';
import {
  isCloudConfigured,
  isParentCloudSignedIn,
  syncAll,
  pushUnsyncedSessions,
  syncPetState,
  pullRemoteParentConfig,
  pushRemoteParentConfig
} from './core/cloud.js';
import { ISLANDS, GAMES_CATALOG, getGamesByIsland, loadGameModule } from './games/registry.js';

export const APP_VERSION = 'v1.22';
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

function ensureHubStyles() {
  if (document.getElementById('kl-hub-styles')) return;
  const style = document.createElement('style');
  style.id = 'kl-hub-styles';
  style.textContent = `
    .kl-hub-wrap { display:flex; flex-direction:column; gap:16px; max-width:1020px; margin:0 auto; padding:4px 2px 28px; touch-action:manipulation; }
    .kl-hub-banner { background:linear-gradient(150deg,rgba(25,36,68,.88),rgba(13,19,39,.92)); border:1.5px solid rgba(246,206,114,.38); border-radius:20px; padding:16px 18px; display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:12px; }
    .kl-hub-islands { display:grid; grid-template-columns:repeat(auto-fit,minmax(190px,1fr)); gap:10px; }
    .kl-isl-btn { appearance:none; text-align:left; background:rgba(15,22,44,.84); border:1.5px solid rgba(255,255,255,.16); border-radius:16px; padding:12px 14px; color:#dfe7fb; cursor:pointer; touch-action:manipulation; }
    .kl-isl-btn.active { background:linear-gradient(155deg,rgba(64,52,22,.82),rgba(28,35,66,.92)); border-color:#ffd978; }
    .kl-isl-name { font-weight:800; font-size:0.96rem; color:#ffe6a6; }
    .kl-isl-meta { font-size:0.8rem; color:#b9c7e8; margin-top:4px; }
    .kl-games-grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(300px,1fr)); gap:14px; }
    .kl-gcard { background:linear-gradient(155deg,rgba(22,31,58,.88),rgba(13,19,38,.93)); border:1.5px solid rgba(246,206,114,.36); border-radius:20px; padding:16px; display:flex; flex-direction:column; gap:10px; box-shadow:0 12px 28px rgba(4,7,18,.4); }
    .kl-gcard.soon { opacity:.66; border-color:rgba(255,255,255,.14); }
    .kl-gcard-head { display:flex; align-items:flex-start; justify-content:space-between; gap:10px; }
    .kl-gcard-title { margin:0; font-size:1.12rem; font-weight:800; color:#ffe5a3; }
    .kl-gcard-tag { font-size:0.78rem; color:#aebde2; margin-top:2px; }
    .kl-gcard-desc { margin:0; font-size:0.87rem; color:#d2dcf4; line-height:1.42; }
    .kl-lvl-grid { display:grid; grid-template-columns:repeat(5,1fr); gap:6px; }
    .kl-lvl-btn { appearance:none; border:1px solid rgba(255,255,255,.18); background:rgba(10,16,34,.82); color:#e4ecff; border-radius:10px; padding:6px 2px; font-size:0.78rem; font-weight:800; cursor:pointer; touch-action:manipulation; display:flex; flex-direction:column; align-items:center; line-height:1.15; }
    .kl-lvl-btn.active { background:linear-gradient(180deg,#f3c45f,#cc9129); color:#1c1304; border-color:#ffeaad; }
    .kl-lvl-btn.locked { opacity:.42; cursor:not-allowed; }
    .kl-lvl-stars { font-size:0.68rem; letter-spacing:-1px; margin-top:2px; }
    .kl-play-btn { appearance:none; width:100%; border:1.5px solid #ffeaad; background:linear-gradient(180deg,#f5c965,#cd9228); color:#1b1204; font-weight:900; font-size:0.98rem; padding:11px 16px; border-radius:14px; cursor:pointer; touch-action:manipulation; margin-top:auto; }
    .kl-play-btn:disabled { opacity:.55; cursor:not-allowed; }
    .kl-soon-pill { display:inline-block; padding:6px 12px; border-radius:999px; background:rgba(255,255,255,.08); border:1px solid rgba(255,255,255,.16); color:#b7c4e4; font-size:0.8rem; font-weight:700; text-align:center; margin-top:auto; }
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
  if ($('app-ver')) $('app-ver').textContent = APP_VERSION;
  const hsub = $('hsub');
  if (!hsub) return;
  const roleLabel = cfg.rolesSwapped ? '⚠️ Role zamienione (L↔P)' : 'Protokół L-Zielony / P-Czerwony';
  const testLabel = cfg.testMode ? ' • 🧪 TRYB TESTOWY' : '';
  const pending = getUnsyncedSessions().length;
  const cloudBadge = isCloudConfigured() ? (pending > 0 ? ` • ☁️⏳(${pending})` : ' • ☁️') : '';
  hsub.textContent = `${roleLabel} • Kontrast P: ${cfg.rightEyeContrast}% • ${prof.name}${testLabel}${cloudBadge} • ${APP_VERSION}`;
}

function getIslandStars(petState, islandId) {
  return getGamesByIsland(islandId).reduce((sum, g) => sum + getGameStars(petState, g.id).total, 0);
}

function handleAfterSessionSaved() {
  const cfg = loadParentConfig();
  if (cfg.autoBalance) {
    const rec = evaluateAutoBalance(loadSessions(), cfg.rightEyeContrast);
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
  Promise.resolve(task).then(() => {
    updateHeaderStatus();
    if (!document.getElementById('game-stage') && activeTab === 'kingdom') renderTab();
  }).catch(() => {});
}

function renderKingdomOverview(main) {
  const prof = getActiveProfile();
  const cfg = loadParentConfig();
  const pet = loadPetState();
  const xpInfo = getXpProgress(pet.xp);
  const totalStars = getTotalStars(pet);
  const daily = getDailyLimitStatus(pet, cfg);
  const readyCount = GAMES_CATALOG.filter((g) => g.available).length;
  const cloudOn = isCloudConfigured();

  main.innerHTML = `
    <section class="card">
      <div class="row" style="margin-bottom:10px">
        <h2 style="margin:0">🏰 Królestwo Leny MAX — Stan Platformy</h2>
        <span class="pill pill-g">${cloudOn ? '☁️ Chmura aktywna' : '💻 Tryb lokalny'} (${APP_VERSION})</span>
      </div>
      <p style="margin:0 0 12px;line-height:1.5">
        Faza 1 i Faza 2 (Chmura Supabase + Zdalna Kontrola Rodzica) są gotowe!
        ${cloudOn ? 'Wyniki, gwiazdki i ustawienia terapii synchronizują się automatycznie.' : 'Połącz bazę Supabase w zakładce 🔒 Rodzic (PIN: 1234), aby zsynchronizować wszystkie urządzenia.'}
      </p>
      <div class="info-box" style="margin-bottom:14px">
        <strong>Pupil:</strong> ${escapeHtml(pet.petName)} (Poz. ${xpInfo.level}/50 • ${pet.xp} XP) | <strong>💎</strong> ${pet.emeralds} | <strong>⭐</strong> ${totalStars}/720 | <strong>📊 Sesje:</strong> ${loadSessions().length}<br/>
        <strong>⏱️ Dziś:</strong> ${formatMinSec(daily.playedSec)} / ${daily.totalLimitMin} min | <strong>🎯 Ekran:</strong> ${escapeHtml(prof.name)} (Kontrast P: ${cfg.rightEyeContrast}%)
        ${cfg.testMode ? '<br/><strong style="color:#ffd27d">🧪 Aktywny Tryb Testowy Rodzica (sesje nie zapisują się).</strong>' : ''}
      </div>
      <div style="margin-bottom:16px">
        <button type="button" id="kl-quick-play" class="kl-play-btn" style="max-width:300px">🎮 Przejdź do Gier (${readyCount}/24 gotowe)</button>
      </div>
      <div class="step-grid">
        <div class="step-item done"><b>✓ Faza 1 (Kroki 1.1–1.8)</b><span class="sub">Silnik 60fps, 4 gry, Kalibracja, Progres, Porównywarka, PDF</span></div>
        <div class="step-item done"><b>✓ Faza 2 (Kroki 2.1–2.2)</b><span class="sub">Chmura Supabase RPC, Offline-First, Auth Rodzica</span></div>
        <div class="step-item"><b>⏳ Faza 3 (Kroki 3.1–3.2)</b><span class="sub">Plik .apk na Androida (PWABuilder + assetlinks)</span></div>
        <div class="step-item"><b>⏳ Faza 4–5</b><span class="sub">Żywy świat Królestwa MAX (40+ sprzętów, 10 Misji) + 20 gier</span></div>
      </div>
    </section>`;

  ensureHubStyles();
  main.querySelector('#kl-quick-play')?.addEventListener('click', () => { activeTab = 'games'; renderTab(); });
}

function renderGamesHub(main) {
  ensureHubStyles();
  const pet = loadPetState();
  const cfg = loadParentConfig();
  const daily = getDailyLimitStatus(pet, cfg);
  const ui = loadUiState();
  const activeIslandId = Math.round(clamp(ui.lastIsland, 1, 4, 1));
  const activeIsland = ISLANDS.find((i) => i.id === activeIslandId) || ISLANDS[0];
  const islandGames = getGamesByIsland(activeIslandId);

  const islandsHtml = ISLANDS.map((isl) => {
    const ready = getGamesByIsland(isl.id).filter((g) => g.available).length;
    return `<button type="button" class="kl-isl-btn ${isl.id === activeIslandId ? 'active' : ''}" data-island="${isl.id}"><div class="kl-isl-name">${isl.icon} ${escapeHtml(isl.shortName)} (${ready}/6)</div><div class="kl-isl-meta">⭐ ${getIslandStars(pet, isl.id)} / 180</div></button>`;
  }).join('');

  const cardsHtml = islandGames.map((g) => {
    if (!g.available) {
      return `<article class="kl-gcard soon"><div class="kl-gcard-head"><div><h3 class="kl-gcard-title">${g.icon} ${escapeHtml(g.name)}</h3><div class="kl-gcard-tag">${escapeHtml(g.tag)} • ${escapeHtml(g.controlsLabel)}</div></div></div><p class="kl-gcard-desc">${escapeHtml(g.desc)}</p><span class="kl-soon-pill">⏳ W przygotowaniu (Faza 5)</span></article>`;
    }
    const gStars = getGameStars(pet, g.id);
    const maxUnlocked = getMaxUnlockedLevel(pet, g.id, cfg.unlockAllLevels);
    const selectedLvl = Math.round(clamp(Number(ui.lastLevelByGame?.[g.id]) || 1, 1, maxUnlocked, 1));
    const best = pet.bestScores?.[g.id];
    const lvlButtons = [];
    for (let lvl = 1; lvl <= 10; lvl += 1) {
      const unlocked = lvl <= maxUnlocked;
      const st = gStars.levels[String(lvl)] || 0;
      const icons = unlocked ? (st > 0 ? '★'.repeat(st) + '☆'.repeat(3 - st) : '☆☆☆') : '🔒';
      lvlButtons.push(`<button type="button" class="kl-lvl-btn ${lvl === selectedLvl ? 'active' : ''} ${unlocked ? '' : 'locked'}" data-pick-game="${g.id}" data-pick-lvl="${lvl}" ${unlocked ? '' : 'disabled'}><span>${lvl}${lvl >= 6 ? '👑' : ''}</span><span class="kl-lvl-stars">${icons}</span></button>`);
    }
    return `
      <article class="kl-gcard">
        <div class="kl-gcard-head"><div><h3 class="kl-gcard-title">${g.icon} ${escapeHtml(g.name)}</h3><div class="kl-gcard-tag">${escapeHtml(g.tag)} • ${escapeHtml(g.controlsLabel)}</div></div><span class="pill pill-g">⭐ ${gStars.total}/30</span></div>
        <p class="kl-gcard-desc">${escapeHtml(g.desc)}</p>
        ${best ? `<div style="font-size:0.78rem;color:#b8c8ec;">🏆 Rekord: <strong>${best.score || 0} pkt</strong> • Celność: <strong>${best.accuracyPct || 0}%</strong>${best.bestRtMs ? ` • RT: <strong>${best.bestRtMs} ms</strong>` : ''}</div>` : ''}
        <div><div style="font-size:0.78rem;color:#c7d4f2;margin-bottom:5px;font-weight:700;">Poziom (1–5 podstawowe, 6–10 👑 mistrzowskie):</div><div class="kl-lvl-grid">${lvlButtons.join('')}</div></div>
        <button type="button" class="kl-play-btn" data-launch-game="${g.id}" data-launch-lvl="${selectedLvl}">▶ GRAJ — Poziom ${selectedLvl}</button>
      </article>`;
  }).join('');

  main.innerHTML = `
    <div class="kl-hub-wrap">
      <section class="kl-hub-banner">
        <div><strong style="color:#ffe39d;font-size:1.05rem;">${activeIsland.icon} ${escapeHtml(activeIsland.name)}</strong><div style="font-size:0.86rem;color:#c6d3f0;margin-top:3px;">${escapeHtml(activeIsland.desc)}</div></div>
        <div style="text-align:right;font-size:0.84rem;color:#d6e0f8;">⏱️ Dziś: <strong>${formatMinSec(daily.playedSec)} / ${daily.totalLimitMin} min</strong><br/>🎯 Kontrast P: <strong>${cfg.rightEyeContrast}%</strong>${cfg.testMode ? ' • <strong style="color:#ffd27d">🧪 TEST</strong>' : ''}</div>
      </section>
      ${hubErrorMsg ? `<div class="kl-hub-err">⚠️ ${escapeHtml(hubErrorMsg)}</div>` : ''}
      <div class="kl-hub-islands">${islandsHtml}</div>
      <section class="kl-games-grid">${cardsHtml}</section>
    </div>`;

  main.querySelectorAll('[data-island]').forEach((b) => b.addEventListener('click', () => { hubErrorMsg = ''; saveUiState({ lastIsland: Number(b.dataset.island) }); renderTab(); }));
  main.querySelectorAll('[data-pick-game]').forEach((b) => b.addEventListener('click', () => {
    const curr = loadUiState();
    saveUiState({ lastGameId: b.dataset.pickGame, lastLevelByGame: { ...(curr.lastLevelByGame || {}), [b.dataset.pickGame]: Number(b.dataset.pickLvl) } });
    renderTab();
  }));
  main.querySelectorAll('[data-launch-game]').forEach((b) => b.addEventListener('click', async () => {
    b.disabled = true; b.textContent = '⏳ Wczytywanie gry...'; hubErrorMsg = '';
    try {
      const game = await loadGameModule(b.dataset.launchGame);
      launchGameSession({
        game,
        level: Number(b.dataset.launchLvl) || 1,
        onConfigChanged: () => updateHeaderStatus(),
        onSessionSaved: () => handleAfterSessionSaved(),
        onCloudSyncNeeded: () => triggerPostRoundCloudSync(),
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
    if (activeTab === 'kingdom') renderKingdomOverview(main);
    else if (activeTab === 'games') renderGamesHub(main);
    else if (activeTab === 'calibration') activeCleanup = renderCalibrationView(main, { onChange: updateHeaderStatus });
    else if (activeTab === 'progress') activeCleanup = renderProgressView(main, { onConfigChanged: updateHeaderStatus });
    else if (activeTab === 'compare') activeCleanup = renderCompareView(main, { onConfigChanged: updateHeaderStatus });
    else if (activeTab === 'settings') activeCleanup = renderSettingsView(main, { onChange: updateHeaderStatus });
  } catch (err) {
    main.innerHTML = `<section class="card"><h2 style="margin:0 0 8px">⚠️ Problem z wczytaniem zakładki</h2><p class="sub">${escapeHtml(err?.message || 'Nieznany błąd.')}</p></section>`;
  }
}

document.querySelectorAll('.ntab').forEach((b) => b.addEventListener('click', () => {
  if (!b.dataset.tab) return;
  hubErrorMsg = '';
  activeTab = b.dataset.tab;
  renderTab();
}));

document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') runQuietBackgroundSync(false); });
window.addEventListener('online', () => runQuietBackgroundSync(false));

updateHeaderStatus();
renderTab();
runQuietBackgroundSync(true);
