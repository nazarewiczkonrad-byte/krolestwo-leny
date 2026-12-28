/**
 * Królestwo Leny — Główny router aplikacji (v7.0: Klaser Naklejek, Gra Niespodzianka, Cel 10 min)
 * Krok 11.5 | 33 gry (24 R/G + 9 badawczych PL + 8 Akcji bez R/G) + pełnoekranowy True Pou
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
  grantSurpriseBonus,
  loadUiState,
  saveUiState,
  setSelectedTherapyMode,
  isModePromptNeeded
} from './core/storage.js';
import { renderKingdomView } from './core/pou.js';
import {
  renderRewardsView,
  buildWeeklyCalendarCardHtml,
  bindWeeklyCalendarCard
} from './core/rewards.js';
import { renderCalibrationView } from './core/calibration.js';
import { renderSettingsView, isParentUnlocked, lockParentPanel } from './core/settings.js';
import { launchGameSession } from './core/engine.js';
import { renderProgressView, renderCompareView, evaluateAutoBalance } from './core/compare.js';
import { buildModeSwitchBarHtml, bindModeSwitchBar, openModeChoiceModal } from './core/modegate.js';
import { buildAdventureCardHtml, bindAdventureCard } from './core/adventure.js';
import { hapticTap } from './core/haptics.js';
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
  GAMES_CATALOG,
  getGamesByIsland,
  getPlGames,
  getPatchActionGames,
  loadGameModule
} from './games/registry.js';

export const APP_VERSION = 'v6.10';
const DUEL_GAME_IDS = new Set(['catcher', 'hockey', 'breaker', 'tictactoe']);
const $ = (id) => document.getElementById(id);

function syncViewportHeight() {
  const vv = window.visualViewport;
  const raw = Math.min(window.innerHeight || 9999, vv?.height || window.innerHeight || 700);
  const h = Math.max(260, Math.floor(raw));
  document.documentElement.style.setProperty('--kl-vh', `${h}px`);
}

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
  if (gameId === 'vernier' || gameId === 'mot') return `${v.toFixed(1)} mm`;
  if (gameId === 'crowding' || gameId === 'reading') return `${v.toFixed(2)}×`;
  return `${Math.round(v)}%`;
}

function pickSurpriseGame(activeMode, pet, ui, cfg) {
  const pool = GAMES_CATALOG.filter((g) => g.available && (activeMode === 'patch' ? (g.mode === 'patch' || g.patchReady) : g.mode === 'dichoptic'));
  if (!pool.length) return null;

  const sessions = loadSessions();
  const playedToday = new Set(pet.daily?.gamesPlayedToday || []);
  const notToday = pool.filter((g) => !playedToday.has(g.id));
  const candidates = notToday.length > 0 ? notToday : pool;

  const scored = candidates.map((g) => {
    const idx = sessions.findIndex((s) => s && s.gameId === g.id && (s.therapyMode || 'dichoptic') === activeMode);
    return { g, staleness: idx < 0 ? 9999 : idx };
  }).sort((a, b) => b.staleness - a.staleness);

  const topBucket = scored.slice(0, Math.min(4, scored.length));
  const chosen = topBucket[Math.floor(Math.random() * topBucket.length)].g;
  const starKey = (activeMode === 'patch' && !chosen.isPlGame) ? `${chosen.id}__patch` : chosen.id;
  const maxUnlocked = getMaxUnlockedLevel(pet, starKey, cfg.unlockAllLevels);
  const level = Math.round(clamp(Number(ui.lastLevelByGame?.[starKey]) || 1, 1, maxUnlocked, 1));
  return { gameId: chosen.id, level, therapyMode: activeMode };
}

function ensureHubStyles() {
  let style = document.getElementById('kl-hub-styles');
  if (!style) { style = document.createElement('style'); style.id = 'kl-hub-styles'; document.head.appendChild(style); }
  style.textContent = `
    html.kl-lock-scroll, html.kl-lock-scroll body {
      height: var(--kl-vh, 100vh) !important; max-height: var(--kl-vh, 100vh) !important;
      overflow: hidden !important; margin: 0 !important; padding: 0 !important; overscroll-behavior: none !important;
    }
    .app-shell.kl-room-active {
      position: fixed !important; top: 0 !important; left: 0 !important; right: 0 !important; width: 100% !important;
      height: var(--kl-vh, 100vh) !important; max-height: var(--kl-vh, 100vh) !important; min-height: 0 !important;
      overflow: hidden !important; display: flex !important; flex-direction: column !important;
      margin: 0 !important; padding: 0 !important; box-sizing: border-box !important;
    }
    .app-shell.kl-room-active .topbar { flex: 0 0 auto !important; margin: 0 !important; border-radius: 0 !important; }
    .app-shell.kl-room-active .main-wrap {
      flex: 1 1 0% !important; min-height: 0 !important; height: 0 !important; overflow: hidden !important;
      display: flex !important; flex-direction: column !important;
      padding: 6px 6px max(10px, env(safe-area-inset-bottom)) !important;
      max-width: 1020px !important; width: 100% !important; margin: 0 auto !important; box-sizing: border-box !important;
    }
    .app-shell.kl-room-active .footer { display: none !important; }
    @media (max-width: 640px) {
      .topbar { padding: 7px 10px !important; gap: 6px !important; }
      .brand-ico { width: 32px !important; height: 32px !important; }
      .brand h1 { font-size: 1.02rem !important; line-height: 1.15 !important; margin: 0 !important; }
      .brand .sub { font-size: 0.67rem !important; white-space: nowrap !important; overflow: hidden !important; text-overflow: ellipsis !important; max-width: calc(100vw - 70px) !important; }
      .nav-tabs { display: grid !important; grid-template-columns: repeat(4, minmax(0, 1fr)) !important; gap: 4px !important; width: 100% !important; }
      .ntab { padding: 7px 2px !important; font-size: 0.74rem !important; white-space: nowrap !important; text-align: center !important; justify-content: center !important; overflow: hidden !important; text-overflow: ellipsis !important; margin: 0 !important; }
    }
    .kl-hub-wrap { display:flex; flex-direction:column; gap:14px; max-width:1020px; width:100%; min-width:0; margin:0 auto; padding:4px 0 28px; box-sizing:border-box; touch-action:manipulation; }
    .kl-hub-banner { background:linear-gradient(150deg,rgba(25,36,68,.88),rgba(13,19,39,.92)); border:1.5px solid rgba(246,206,114,.38); border-radius:20px; padding:14px 16px; display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:10px; }
    .kl-goal-card { background:linear-gradient(150deg,rgba(26,42,74,.90),rgba(13,20,40,.94)); border:1.5px solid rgba(104,224,158,.44); border-radius:18px; padding:12px 15px; display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:12px; }
    .kl-goal-left { flex:1 1 220px; min-width:0; display:flex; flex-direction:column; gap:5px; }
    .kl-goal-bar { width:100%; height:9px; border-radius:999px; background:rgba(255,255,255,.12); overflow:hidden; }
    .kl-goal-fill { height:100%; border-radius:999px; background:linear-gradient(90deg,#5ee098,#f7cf6a); transition:width .25s ease; }
    .kl-surprise-btn { appearance:none; flex:0 1 auto; border:1.5px solid #ffd4f2; background:linear-gradient(135deg,#9f46c9,#e8589a); color:#fff; font-weight:900; font-size:0.88rem; padding:10px 15px; border-radius:14px; cursor:pointer; touch-action:manipulation; box-shadow:0 6px 18px rgba(176,72,168,.35); white-space:nowrap; }
    .kl-surprise-btn:disabled { opacity:.55; cursor:not-allowed; }
    .kl-hub-sec-title { margin:4px 2px 0; font-size:1.02rem; font-weight:900; color:#ffe5a3; }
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
    .kl-play-stack { margin-top:auto; display:flex; flex-direction:column; gap:7px; }
    .kl-play-btn { appearance:none; width:100%; border:1.5px solid #ffeaad; background:linear-gradient(180deg,#f5c965,#cd9228); color:#1b1204; font-weight:900; font-size:0.96rem; padding:11px 15px; border-radius:14px; cursor:pointer; touch-action:manipulation; }
    .kl-play-btn.patch-btn { background:linear-gradient(180deg,#8ec8ff,#4f91e0); border-color:#dceeff; color:#0b182c; }
    .kl-play-btn:disabled { opacity:.55; cursor:not-allowed; }
    .kl-duel-btn { appearance:none; width:100%; border:1.5px solid rgba(255,186,232,.52); background:linear-gradient(135deg,rgba(128,50,145,.92),rgba(66,44,128,.95)); color:#fff3fc; font-weight:800; font-size:0.86rem; padding:9px 12px; border-radius:12px; cursor:pointer; touch-action:manipulation; }
    .kl-duel-btn:hover:not(:disabled) { filter:brightness(1.1); }
    .kl-duel-btn:disabled { opacity:.55; cursor:not-allowed; }
    .kl-hub-err { background:rgba(164,44,58,.24); border:1px solid rgba(255,148,158,.5); color:#ffd5da; padding:10px 14px; border-radius:12px; font-size:0.88rem; font-weight:700; }
    .kl-hub-ok { background:rgba(46,138,94,.26); border:1px solid rgba(116,242,174,.52); color:#c5ffe0; padding:10px 14px; border-radius:12px; font-size:0.88rem; font-weight:800; }
    .kl-par-bar { background:linear-gradient(150deg,rgba(22,31,58,.90),rgba(13,19,38,.94)); border:1.5px solid rgba(246,206,114,.38); border-radius:18px; padding:12px; display:flex; flex-direction:column; gap:10px; }
    .kl-par-tabs { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,118px),1fr)); gap:7px; }
    .kl-par-tab { appearance:none; border:1.5px solid rgba(255,255,255,.16); background:rgba(11,17,36,.84); color:#d8e3fb; border-radius:12px; padding:9px 8px; font-size:0.83rem; font-weight:800; cursor:pointer; touch-action:manipulation; }
    .kl-par-tab.active { background:linear-gradient(180deg,#f5c965,#cd9228); color:#1b1204; border-color:#ffeaad; }
    .kl-par-opt { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:8px; font-size:0.8rem; color:#c4d3f2; padding-top:4px; border-top:1px solid rgba(255,255,255,.08); }
  `;
}

let activeTab = 'kingdom';
let parentSubTab = 'progress';
let activeCleanup = null;
let parentSubCleanup = null;
let hubErrorMsg = '';
let hubNoticeMsg = '';
let lastBgSyncTs = 0;

function updateHeaderStatus() {
  const prof = getActiveProfile(); const cfg = loadParentConfig(); const ui = loadUiState();
  if ($('app-ver')) $('app-ver').textContent = APP_VERSION;
  const hsub = $('hsub');
  if (!hsub) return;
  const isPatch = ui.lastTherapyMode === 'patch';
  const modeStr = isPatch ? '🩹 Taśma (bez R/G)' : `👓 R/G • P: ${cfg.rightEyeContrast}%`;
  const testLabel = cfg.testMode ? ' • 🧪' : '';
  const pending = getUnsyncedSessions().length;
  const cloudBadge = isCloudConfigured() ? (pending > 0 ? ` • ☁️⏳${pending}` : ' • ☁️') : '';
  hsub.textContent = `${modeStr} • ${prof.name}${testLabel}${cloudBadge} • ${APP_VERSION}`;
}

function getIslandStars(petState, islandId) {
  return getGamesByIsland(islandId).reduce((sum, g) => sum + getGameStars(petState, g.id).total, 0);
}

function handleAfterSessionSaved() {
  const cfg = loadParentConfig();
  if (cfg.autoBalance) {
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
    openModeChoiceModal({ showCancel: true, onSelect: () => { activeTab = 'games'; renderTab(); } });
    return;
  }
  activeTab = 'games';
  renderTab();
}

async function startSingleGame({ gameId, level, therapyMode, versusParent = false, isSurprise = false }) {
  hubErrorMsg = '';
  hubNoticeMsg = '';
  try {
    const game = await loadGameModule(gameId);
    launchGameSession({
      game,
      level: Number(level) || 1,
      therapyMode: therapyMode === 'patch' ? 'patch' : 'dichoptic',
      versusParent: Boolean(versusParent),
      duelRole: 'lena',
      onConfigChanged: updateHeaderStatus,
      onSessionSaved: handleAfterSessionSaved,
      onCloudSyncNeeded: triggerPostRoundCloudSync,
      onSwitchMode: (otherMode) => { setSelectedTherapyMode(otherMode); renderTab(); },
      onExit: (res) => {
        if (isSurprise && res?.saved) {
          grantSurpriseBonus();
          hubNoticeMsg = '🎲 Brawo! Bonus za Grę Niespodziankę: +5 💎!';
          triggerPostRoundCloudSync();
        }
        renderTab();
      }
    });
  } catch (err) {
    hubErrorMsg = err?.message || 'Nie udało się uruchomić gry.';
    renderTab();
  }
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
  const hasDuel = DUEL_GAME_IDS.has(g.id);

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
        <div><h3 class="kl-gcard-title">${g.icon} ${escapeHtml(g.name)}</h3><div class="kl-gcard-tag">${escapeHtml(g.tag)} • ${escapeHtml(g.controlsLabel)}</div></div>
        <span class="pill pill-g">⭐ ${gStars.total}/30</span>
      </div>
      <p class="kl-gcard-desc">${escapeHtml(g.desc)}</p>
      ${isPl ? `<div style="font-size:0.79rem;color:#b8dbff;">🎯 Najlepszy próg: <strong>${escapeHtml(formatPlBest(g.id, plBest))}</strong> (niżej = ostrzej!)</div>`
        : (best ? `<div style="font-size:0.78rem;color:#b8c8ec;">🏆 Rekord: <strong>${best.score || 0} pkt</strong> • Celność: <strong>${best.accuracyPct || 0}%</strong></div>` : '')}
      <div class="kl-lvl-grid">${lvlButtons.join('')}</div>
      <div class="kl-play-stack">
        <button type="button" class="kl-play-btn ${isPatchLaunch ? 'patch-btn' : ''}" data-launch-game="${g.id}" data-launch-mode="${launchMode}" data-launch-lvl="${selectedLvl}">
          ${isPatchLaunch ? '🩹' : '▶'} GRAJ — Poziom ${selectedLvl}
        </button>
        ${hasDuel ? `
          <button type="button" class="kl-duel-btn" data-launch-duel="${g.id}" data-launch-mode="${launchMode}" data-launch-lvl="${selectedLvl}" title="Pojedynek na 1 ekranie: najpierw Lena, potem Rodzic (tura Rodzica nie psuje statystyk)">
            👨‍👧 Rodzic vs Lena (30s)
          </button>` : ''}
      </div>
    </article>`;
}

function renderGamesHub(main) {
  ensureHubStyles();
  const pet = loadPetState(); const cfg = loadParentConfig(); const ui = loadUiState();
  const activeMode = ui.lastTherapyMode === 'patch' ? 'patch' : 'dichoptic';
  const daily = getDailyLimitStatus(pet, cfg, activeMode);

  const goalTargetSec = 600;
  const goalPct = Math.min(100, Math.round((daily.totalPlayedSec / goalTargetSec) * 100));
  const goalMinDone = (daily.totalPlayedSec / 60).toFixed(1).replace('.0', '');
  const goalDone = daily.totalPlayedSec >= goalTargetSec;

  let contentHtml = '';
  if (activeMode === 'patch') {
    const plGames = getPlGames(); const actionGames = getPatchActionGames();
    const plStars = plGames.reduce((sum, g) => sum + getGameStars(pet, g.id).total, 0);
    contentHtml = `
      <section class="kl-hub-banner" style="border-color:rgba(135,196,255,.48);">
        <div><strong style="color:#a8d8ff;font-size:1.02rem;">🩹 Tryb w Matowej Taśmie (Oko Prawe zaklejone)</strong><div style="font-size:0.83rem;color:#c8d8f5;margin-top:2px;">Bez okularów R/G! 9 ćwiczeń badawczych PL + 8 gier akcji.</div></div>
        <div style="text-align:right;font-size:0.83rem;color:#d6e6ff;">⏱️ Dziś: <strong>${formatMinSec(daily.patchPlayedSec)} / ${daily.patchLimitMin} min</strong><br/>⭐ PL: <strong>${plStars} / ${plGames.length * 30}</strong></div>
      </section>
      <div class="kl-hub-sec-title">🧠 Ćwiczenia Ostrości, Uwagi i Czytania (9)</div>
      <section class="kl-games-grid">${plGames.map((g) => buildGameCardHtml(g, { pet, cfg, ui, launchMode: 'patch' })).join('')}</section>
      <div class="kl-hub-sec-title">⚡ Gry Akcji bez Okularów R/G (8)</div>
      <section class="kl-games-grid">${actionGames.map((g) => buildGameCardHtml(g, { pet, cfg, ui, launchMode: 'patch' })).join('')}</section>`;
  } else {
    const rgIslands = ISLANDS.filter((i) => i.mode === 'dichoptic');
    const activeIsland = rgIslands.find((i) => i.id === Math.round(clamp(ui.lastIsland, 1, 4, 1))) || rgIslands[0];
    const totalRgStars = rgIslands.reduce((s, isl) => s + getIslandStars(pet, isl.id), 0);
    const islandsHtml = rgIslands.map((isl) => `<button type="button" class="kl-isl-btn ${isl.id === activeIsland.id ? 'active' : ''}" data-island="${isl.id}"><div class="kl-isl-name">${isl.icon} ${escapeHtml(isl.shortName)} (6/6)</div><div class="kl-isl-meta">⭐ ${getIslandStars(pet, isl.id)} / 180</div></button>`).join('');
    contentHtml = `
      <section class="kl-hub-banner">
        <div><strong style="color:#ffe39d;font-size:1.02rem;">${activeIsland.icon} ${escapeHtml(activeIsland.name)}</strong><div style="font-size:0.83rem;color:#c6d3f0;margin-top:2px;">${escapeHtml(activeIsland.desc)}</div></div>
        <div style="text-align:right;font-size:0.83rem;color:#d6e0f8;">⏱️ Dziś: <strong>${formatMinSec(daily.dichopticPlayedSec)} / ${daily.dichopticLimitMin} min</strong><br/>⭐ R/G: <strong>${totalRgStars}/720</strong> • P: <strong>${cfg.rightEyeContrast}%</strong></div>
      </section>
      <div class="kl-hub-islands">${islandsHtml}</div>
      <section class="kl-games-grid">${getGamesByIsland(activeIsland.id).map((g) => buildGameCardHtml(g, { pet, cfg, ui, launchMode: 'dichoptic' })).join('')}</section>`;
  }

  main.innerHTML = `
    <div class="kl-hub-wrap">
      ${buildModeSwitchBarHtml(activeMode)}
      <section class="kl-goal-card">
        <div class="kl-goal-left">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:0.86rem;">
            <strong style="color:${goalDone ? '#9bf3b4' : '#ffe5a3'};">${goalDone ? '🎉 Dzisiejsza Super Moc: Cel 10 min zdobyty!' : '⚡ Dzisiejsza Super Moc Oczu'}</strong>
            <span style="font-weight:800;color:#d6e6ff;">${goalMinDone} / 10 min</span>
          </div>
          <div class="kl-goal-bar"><div class="kl-goal-fill" style="width:${goalPct}%;"></div></div>
          <div style="font-size:0.75rem;color:#b8c8ec;">Krótkie codzienne treningi działają najlepiej — nie wiesz co wybrać? Wylosuj grę!</div>
        </div>
        <button type="button" class="kl-surprise-btn" id="kl-surprise-btn">🎲 Zaskocz mnie! (+5 💎)</button>
      </section>
      ${buildAdventureCardHtml(activeMode)}
      ${buildWeeklyCalendarCardHtml(pet, { compact: true })}
      ${hubNoticeMsg ? `<div class="kl-hub-ok">${escapeHtml(hubNoticeMsg)}</div>` : ''}
      ${hubErrorMsg ? `<div class="kl-hub-err">⚠️ ${escapeHtml(hubErrorMsg)}</div>` : ''}
      ${contentHtml}
    </div>`;

  bindModeSwitchBar(main, () => { hapticTap(); hubErrorMsg = ''; hubNoticeMsg = ''; renderTab(); });
  bindAdventureCard(main, {
    onLaunch: (opts) => startSingleGame(opts),
    onClaimed: () => { updateHeaderStatus(); renderTab(); }
  });
  bindWeeklyCalendarCard(main, {
    onClaimed: () => {
      hubNoticeMsg = '👑 Odebrano Królewską Nagrodę Tygodnia! (+80 💎, +60 XP i 2 Magiczne Przysmaki!)';
      updateHeaderStatus();
      renderTab();
    }
  });
  main.querySelector('#kl-surprise-btn')?.addEventListener('click', (e) => {
    const btn = e.currentTarget;
    const pick = pickSurpriseGame(activeMode, pet, ui, cfg);
    if (!pick) return;
    hapticTap();
    btn.disabled = true; btn.textContent = '🎲 Losuję...';
    startSingleGame({ ...pick, isSurprise: true });
  });
  main.querySelectorAll('[data-island]').forEach((b) => b.addEventListener('click', () => { hapticTap(); hubErrorMsg = ''; hubNoticeMsg = ''; saveUiState({ lastIsland: Number(b.dataset.island) }); renderTab(); }));
  main.querySelectorAll('[data-pick-key]').forEach((b) => b.addEventListener('click', () => { hapticTap(); const c = loadUiState(); saveUiState({ lastLevelByGame: { ...(c.lastLevelByGame || {}), [b.dataset.pickKey]: Number(b.dataset.pickLvl) } }); renderTab(); }));
  main.querySelectorAll('[data-launch-game]').forEach((b) => b.addEventListener('click', () => {
    hapticTap();
    b.disabled = true; b.textContent = '⏳ Wczytywanie...';
    startSingleGame({ gameId: b.dataset.launchGame, level: Number(b.dataset.launchLvl) || 1, therapyMode: b.dataset.launchMode, versusParent: false });
  }));
  main.querySelectorAll('[data-launch-duel]').forEach((b) => b.addEventListener('click', () => {
    hapticTap();
    b.disabled = true; b.textContent = '⏳ Start pojedynku...';
    startSingleGame({ gameId: b.dataset.launchDuel, level: Number(b.dataset.launchLvl) || 1, therapyMode: b.dataset.launchMode, versusParent: true });
  }));
}

function renderParentHub(main) {
  ensureHubStyles();
  const ui = loadUiState();
  const unlocked = isParentUnlocked();
  const canViewAnalytics = unlocked || ui.analyticsNoPin;

  if (!canViewAnalytics) {
    return renderSettingsView(main, {
      onChange: () => { updateHeaderStatus(); if (isParentUnlocked()) renderTab(); }
    });
  }

  main.innerHTML = `
    <div class="kl-hub-wrap">
      <div class="kl-par-bar">
        <div class="kl-par-tabs">
          <button type="button" class="kl-par-tab ${parentSubTab === 'progress' ? 'active' : ''}" data-psub="progress">📈 Progres</button>
          <button type="button" class="kl-par-tab ${parentSubTab === 'compare' ? 'active' : ''}" data-psub="compare">🔎 Porównywarka</button>
          <button type="button" class="kl-par-tab ${parentSubTab === 'settings' ? 'active' : ''}" data-psub="settings">${unlocked ? '⚙️' : '🔒'} Ustawienia</button>
          <button type="button" class="kl-par-tab ${parentSubTab === 'calibration' ? 'active' : ''}" data-psub="calibration">${unlocked ? '🎨' : '🔒'} Kalibracja</button>
        </div>
        <div class="kl-par-opt">
          <label style="display:inline-flex;align-items:center;gap:7px;cursor:pointer;">
            <input type="checkbox" id="kl-par-nopin" ${ui.analyticsNoPin ? 'checked' : ''} />
            <span>📱 Nie pytaj o PIN dla wykresów na <strong>tym urządzeniu</strong> (wygodne na telefonie Rodzica)</span>
          </label>
          ${unlocked ? '<button type="button" id="kl-par-lockall" class="kl-par-tab" style="padding:5px 11px;">🔒 Zablokuj</button>' : ''}
        </div>
      </div>
      <div id="kl-parent-subhost" style="width:100%;min-width:0;"></div>
    </div>`;

  main.querySelectorAll('[data-psub]').forEach((b) => b.addEventListener('click', () => { parentSubTab = b.dataset.psub; renderTab(); }));
  main.querySelector('#kl-par-nopin')?.addEventListener('change', (e) => saveUiState({ analyticsNoPin: e.target.checked }));
  main.querySelector('#kl-par-lockall')?.addEventListener('click', () => { lockParentPanel(); parentSubTab = 'progress'; renderTab(); });

  const subHost = main.querySelector('#kl-parent-subhost');
  if (typeof parentSubCleanup === 'function') { try { parentSubCleanup(); } catch { /* ok */ } parentSubCleanup = null; }

  if (parentSubTab === 'progress') parentSubCleanup = renderProgressView(subHost, { onConfigChanged: updateHeaderStatus });
  else if (parentSubTab === 'compare') parentSubCleanup = renderCompareView(subHost, { onConfigChanged: updateHeaderStatus });
  else if (parentSubTab === 'calibration') {
    parentSubCleanup = unlocked
      ? renderCalibrationView(subHost, { onChange: updateHeaderStatus })
      : renderSettingsView(subHost, { onChange: () => { updateHeaderStatus(); if (isParentUnlocked()) renderTab(); } });
  } else {
    parentSubCleanup = renderSettingsView(subHost, { onChange: () => { updateHeaderStatus(); if (isParentUnlocked() !== unlocked) renderTab(); } });
  }

  return () => {
    if (typeof parentSubCleanup === 'function') { try { parentSubCleanup(); } catch { /* ok */ } parentSubCleanup = null; }
  };
}

function renderTab() {
  syncViewportHeight();
  ensureHubStyles();
  const main = $('main');
  if (!main) return;
  if (typeof activeCleanup === 'function') { try { activeCleanup(); } catch { /* ok */ } activeCleanup = null; }

  const isRoom = activeTab === 'kingdom';
  document.documentElement.classList.toggle('kl-lock-scroll', isRoom);
  document.querySelector('.app-shell')?.classList.toggle('kl-room-active', isRoom);
  if (isRoom) window.scrollTo(0, 0);

  document.querySelectorAll('.ntab').forEach((b) => b.classList.toggle('active', b.dataset.tab === activeTab));
  updateHeaderStatus();

  try {
    if (activeTab === 'kingdom') activeCleanup = renderKingdomView(main, { onGoToGames: goToGamesWithPrompt, onStateChanged: updateHeaderStatus });
    else if (activeTab === 'games') renderGamesHub(main);
    else if (activeTab === 'rewards') activeCleanup = renderRewardsView(main, { onStateChanged: updateHeaderStatus });
    else if (activeTab === 'parent') activeCleanup = renderParentHub(main);
  } catch (err) {
    main.innerHTML = `<section class="card"><h2 style="margin:0 0 8px">⚠️ Problem z wczytaniem zakładki</h2><p class="sub">${escapeHtml(err?.message || 'Nieznany błąd.')}</p></section>`;
  }
}

document.querySelectorAll('.ntab').forEach((b) => b.addEventListener('click', () => {
  if (!b.dataset.tab) return;
  hapticTap();
  hubErrorMsg = '';
  hubNoticeMsg = '';
  if (b.dataset.tab === 'games' && activeTab !== 'games') { goToGamesWithPrompt(); return; }
  activeTab = b.dataset.tab;
  renderTab();
}));

window.addEventListener('resize', syncViewportHeight);
window.addEventListener('orientationchange', syncViewportHeight);
window.visualViewport?.addEventListener('resize', syncViewportHeight);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { syncViewportHeight(); runQuietBackgroundSync(false); } });
window.addEventListener('online', () => runQuietBackgroundSync(false));

syncViewportHeight();
updateHeaderStatus();
renderTab();
runQuietBackgroundSync(true);
