/**
 * Królestwo Leny — Główny router aplikacji (v10.06: Supercell Catalog „BRAWLERS 4/41” + Ikony SVG)
 * Krok 6 v10 | 33 czyste gry Canvas 2D (60 fps) + 3D Lobby & Szatnia + Klub Rodzinny
 */

import {
  clamp, loadParentConfig, saveParentConfig, loadSessions, loadPetState,
  getDailyLimitStatus, getGameStars, getMaxUnlockedLevel, getPlBestThreshold,
  grantSurpriseBonus, applyGymWeightLoss, loadUiState, saveUiState,
  setSelectedTherapyMode, setSelectedGlassesMode, isGlassesPromptNeeded
} from './core/storage.js';
import { renderKingdomView } from './core/pou.js';
import { pauseAllThreeViewports, resumeAllThreeViewports } from './core/three_engine.js';
import { renderRewardsView, buildWeeklyCalendarCardHtml, bindWeeklyCalendarCard } from './core/rewards.js';
import { renderCalibrationView } from './core/calibration.js';
import { renderSettingsView, isParentUnlocked, lockParentPanel } from './core/settings.js';
import { launchGameSession } from './core/engine.js';
import { renderProgressView, renderCompareView, evaluateAutoBalance } from './core/compare.js';
import { buildModeSwitchBarHtml, bindModeSwitchBar, openModeChoiceModal, getGlassesSvg } from './core/modegate.js';
import { getDailyAdventure, buildAdventureCardHtml, bindAdventureCard } from './core/adventure.js';
import {
  openFamilyDuelModal, buildFamilyCoopCardHtml, bindFamilyCoopCard, checkDailyReminderBanner
} from './core/family_club.js';
import { buildMasteryBadgeHtml } from './core/mastery.js';
import { brawlIcon } from './core/brawl_icons.js';
import { shouldShowDailyWelcome, openDailyWelcomeModal } from './core/welcome.js';
import { staggerCards } from './core/ui_juice.js';
import { buildIslandMapHtml } from './core/map.js';
import { PREV_W, PREV_H, getShortGameHint, mountGamePreviews } from './core/previews.js';
import { hapticTap } from './core/haptics.js';
import {
  isCloudConfigured, isParentCloudSignedIn, syncAll, pushUnsyncedSessions,
  syncPetState, pullRemoteParentConfig, pushRemoteParentConfig
} from './core/cloud.js';
import {
  ISLANDS, GAMES_CATALOG, getGamesByIsland, getPlGames, getPatchActionGames, loadGameModule
} from './games/registry.js';

export const APP_VERSION = 'v10.06';
const DUEL_GAME_IDS = new Set(['catcher', 'hockey', 'breaker', 'tictactoe']);
const GYM_GAME_IDS = new Set(['catcher', 'starflight', 'hockey', 'breaker', 'fishing', 'racer', 'juggling', 'mole']);
const $ = (id) => document.getElementById(id);

function tryLockLandscape() { try { window.screen?.orientation?.lock?.('landscape')?.catch?.(() => {}); } catch { /* ok */ } }
function syncViewportHeight() {
  const vv = window.visualViewport;
  const raw = Math.min(window.innerHeight || 9999, vv?.height || window.innerHeight || 700);
  document.documentElement.style.setProperty('--kl-vh', `${Math.max(260, Math.floor(raw))}px`);
}
function escapeHtml(str) { return String(str ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
function formatMinSec(sec) { const s = Math.max(0, Math.floor(Number(sec) || 0)); return `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, '0')} s`; }
function formatPlBest(gameId, val) {
  if (!Number.isFinite(Number(val)) || Number(val) <= 0) return '—';
  const v = Number(val);
  if (gameId === 'vernier' || gameId === 'mot') return `${v.toFixed(1)} mm`;
  if (gameId === 'crowding' || gameId === 'reading') return `${v.toFixed(2)}×`;
  return `${Math.round(v)}%`;
}
function isWeekendNow() { const d = new Date().getDay(); return d === 0 || d === 6; }

function pickSystemGame(activeMode, pet, ui, cfg, gymOnly = false) {
  let pool = GAMES_CATALOG.filter((g) => g.available && (activeMode === 'patch' ? (g.mode === 'patch' || g.patchReady) : g.mode === 'dichoptic'));
  if (gymOnly) { const gp = pool.filter((g) => GYM_GAME_IDS.has(g.id)); if (gp.length > 0) pool = gp; }
  if (!pool.length) return null;
  const sessions = loadSessions(); const playedToday = new Set(pet.daily?.gamesPlayedToday || []);
  const notToday = pool.filter((g) => !playedToday.has(g.id)); const candidates = notToday.length > 0 ? notToday : pool;
  const scored = candidates.map((g) => {
    const idx = sessions.findIndex((s) => s && s.gameId === g.id && (s.therapyMode || 'dichoptic') === activeMode);
    return { g, staleness: idx < 0 ? 9999 : idx };
  }).sort((a, b) => b.staleness - a.staleness);
  const chosen = scored.slice(0, Math.min(4, scored.length))[Math.floor(Math.random() * Math.min(4, scored.length))].g;
  const starKey = (activeMode === 'patch' && !chosen.isPlGame) ? `${chosen.id}__patch` : chosen.id;
  const maxUnlocked = getMaxUnlockedLevel(pet, starKey, cfg.unlockAllLevels);
  return { gameId: chosen.id, level: Math.round(clamp(Number(ui.lastLevelByGame?.[starKey]) || 1, 1, maxUnlocked, 1)), therapyMode: activeMode };
}

function ensureHubStyles() {
  let style = document.getElementById('kl-hub-styles');
  if (!style) { style = document.createElement('style'); style.id = 'kl-hub-styles'; document.head.appendChild(style); }
  style.textContent = `
    html.kl-lock-scroll, html.kl-lock-scroll body { height:var(--kl-vh,100vh)!important; max-height:var(--kl-vh,100vh)!important; overflow:hidden!important; margin:0!important; padding:0!important; overscroll-behavior:none!important; }
    .topbar { padding:6px 14px!important; gap:8px!important; flex-wrap:nowrap!important; }
    .brand { flex:0 1 auto!important; min-width:0!important; }
    .brand-ico { width:28px!important; height:28px!important; border-radius:8px!important; }
    .brand h1 { font-size:0.98rem!important; line-height:1.1!important; margin:0!important; white-space:nowrap!important; }
    .nav-tabs { display:flex!important; align-items:center!important; gap:6px!important; flex-wrap:nowrap!important; }
    .ntab { padding:6px 10px!important; font-size:0.78rem!important; white-space:nowrap!important; display:inline-flex!important; align-items:center!important; gap:5px!important; }
    #top-glasses-btn { flex:0 0 auto!important; padding:5px 10px!important; font-size:0.78rem!important; }
    .app-shell.kl-room-active { position:fixed!important; inset:0!important; width:100%!important; height:var(--kl-vh,100vh)!important; overflow:hidden!important; display:flex!important; flex-direction:column!important; }
    .app-shell.kl-room-active .main-wrap { flex:1 1 0%!important; min-height:0!important; overflow:hidden!important; display:flex!important; flex-direction:column!important; }
    .app-shell.kl-room-active .footer { display:none!important; }
    @media (max-width: 640px) {
      .topbar { flex-wrap:wrap!important; padding:6px 10px!important; gap:6px!important; }
      .brand { flex:1 1 0%!important; }
      .nav-tabs { order:3; display:grid!important; grid-template-columns:repeat(4,minmax(0,1fr))!important; gap:4px!important; width:100%!important; }
      .ntab { padding:6px 2px!important; font-size:0.72rem!important; text-align:center!important; justify-content:center!important; overflow:hidden!important; text-overflow:ellipsis!important; }
    }
    .kl-hub-wrap { display:flex; flex-direction:column; gap:12px; max-width:1020px; width:100%; min-width:0; margin:0 auto; padding:2px 0 24px; box-sizing:border-box; touch-action:manipulation; }
    .kl-hub-banner { padding:12px 15px; display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:10px; }
    .kl-weekend-banner { background:linear-gradient(135deg,#e65c00,#b81d6f); border:3.5px solid #090d1f; box-shadow:0 6px 0 #090d1f; border-radius:16px; padding:10px 14px; display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:8px; }
    .kl-goal-card { padding:11px 14px; display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:12px; }
    .kl-goal-left { flex:1 1 220px; min-width:0; display:flex; flex-direction:column; gap:5px; }
    .kl-goal-bar { width:100%; height:11px; border-radius:999px; background:#090d1f; border:2px solid #090d1f; overflow:hidden; }
    .kl-goal-fill { height:100%; border-radius:999px; background:linear-gradient(90deg,#63f56e,#ffe047); transition:width .25s ease; }
    .kl-surprise-btn { appearance:none; flex:0 1 auto; font-size:0.86rem; padding:9px 14px; border-radius:12px; cursor:pointer; touch-action:manipulation; white-space:nowrap; }
    .kl-hub-sec-title { margin:4px 2px 0; font-family:var(--sc-font,system-ui); font-size:1.06rem; font-weight:900; text-transform:uppercase; color:#ffe84d; text-shadow:-2px -2px 0 #090d1f,2px -2px 0 #090d1f,-2px 2px 0 #090d1f,2px 2px 0 #090d1f,0 3px 0 #090d1f; }
    .kl-games-grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,280px),1fr)); gap:14px; }
    /* Karta gry 1:1 w stylu BRAWLERS 4/41 (Screen 2!) */
    .kl-gcard { position:relative; padding:0!important; overflow:hidden!important; display:flex; flex-direction:column; gap:0!important; }
    .kl-gcard-top { background:#1b0b2e; border-bottom:3.5px solid #090d1f; padding:6px 10px; display:flex; align-items:center; justify-content:space-between; gap:8px; }
    .kl-gcard-body { padding:10px 12px 12px; display:flex; flex-direction:column; gap:8px; flex:1; }
    .kl-gcard-title { margin:0; font-size:0.96rem; font-weight:900; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; color:#fff; }
    .sc-gcard-rib { position:absolute; top:38px; right:-22px; z-index:4; width:96px; text-align:center; background:#ffe84d; color:#090d1f; border-top:2.5px solid #090d1f; border-bottom:2.5px solid #090d1f; font-family:var(--sc-font,system-ui); font-size:0.62rem; font-weight:900; text-transform:uppercase; padding:2px 0; transform:rotate(34deg); box-shadow:0 3px 0 rgba(9,13,31,.45); pointer-events:none; }
    .sc-gcard-rib.hot { background:linear-gradient(180deg,#ff6b81,#e11d48); color:#fff; }
    .kl-prev-box { width:100%; border-radius:12px; overflow:hidden; background:#070a14; }
    .kl-prev-cv { display:block; width:100%; height:auto; aspect-ratio:300 / 136; }
    .kl-gcard-hint { font-size:0.78rem; font-weight:900; color:#e6f2ff; background:#0b1433; border:2px solid #090d1f; border-radius:9px; padding:5px 8px; text-align:center; }
    .kl-lvl-grid { display:grid; grid-template-columns:repeat(5,1fr); gap:5px; }
    .kl-lvl-btn { appearance:none; background:#0d173b; color:#e4ecff; border:2.5px solid #090d1f; border-radius:8px; padding:5px 2px; font-family:var(--sc-font,system-ui); font-size:0.74rem; font-weight:900; cursor:pointer; display:flex; flex-direction:column; align-items:center; line-height:1.15; box-shadow:0 3px 0 #090d1f; }
    .kl-lvl-btn.active { background:linear-gradient(180deg,#fff05c,#e89012); color:#090d1f; }
    .kl-lvl-btn.locked { opacity:.42; cursor:not-allowed; }
    .kl-lvl-stars { font-size:0.62rem; letter-spacing:-1px; margin-top:1px; }
    .kl-play-stack { margin-top:auto; display:flex; flex-direction:column; gap:6px; padding-top:2px; }
    .kl-play-btn { appearance:none; width:100%; font-size:0.96rem; padding:10px 14px; border-radius:12px; cursor:pointer; display:inline-flex; align-items:center; justify-content:center; gap:7px; }
    .kl-duel-btn { appearance:none; width:100%; font-size:0.8rem; padding:8px 12px; border-radius:11px; cursor:pointer; display:inline-flex; align-items:center; justify-content:center; gap:6px; }
    .kl-hub-err { background:#7f1d1d; border:3px solid #090d1f; color:#ffd5da; padding:10px 14px; border-radius:14px; font-size:0.88rem; font-weight:900; box-shadow:0 4px 0 #090d1f; }
    .kl-hub-ok { background:#14532d; border:3px solid #090d1f; color:#c5ffe0; padding:10px 14px; border-radius:14px; font-size:0.88rem; font-weight:900; box-shadow:0 4px 0 #090d1f; }
    .kl-lock-card { padding:20px 16px; text-align:center; display:flex; flex-direction:column; align-items:center; gap:10px; }
    .kl-gym-toast { position:absolute; top:56px; left:50%; transform:translateX(-50%); z-index:9; background:linear-gradient(135deg,#27a367,#155c3c); border:3px solid #090d1f; color:#ecfff2; padding:7px 14px; border-radius:999px; font-size:0.82rem; font-weight:900; box-shadow:0 5px 0 #090d1f; white-space:nowrap; max-width:92%; overflow:hidden; text-overflow:ellipsis; pointer-events:none; }
    .kl-par-bar { background:linear-gradient(180deg,#1a3378,#101f4d); border:3.5px solid #090d1f; border-radius:16px; padding:11px; display:flex; flex-direction:column; gap:8px; box-shadow:0 6px 0 #090d1f; }
    .kl-par-tabs { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,118px),1fr)); gap:7px; }
    .kl-par-tab { appearance:none; border:2.5px solid #090d1f; background:#1c2d66; color:#d8e3fb; border-radius:10px; padding:8px; font-family:var(--sc-font,system-ui); font-size:0.78rem; font-weight:900; text-transform:uppercase; cursor:pointer; box-shadow:0 3px 0 #090d1f; }
    .kl-par-tab.active { background:linear-gradient(180deg,#ffe047,#e89617); color:#090d1f; }
    .kl-par-opt { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:8px; font-size:0.8rem; color:#dbe7ff; padding-top:4px; border-top:1px solid rgba(255,255,255,.12); }
  `;
}

let activeTab = 'kingdom'; let rewardsInitialTab = 'tasks'; let parentSubTab = 'progress';
let activeCleanup = null; let parentSubCleanup = null;
let hubErrorMsg = ''; let hubNoticeMsg = ''; let gymNoticeMsg = ''; let lastBgSyncTs = 0;

function updateHeaderStatus() {
  const cfg = loadParentConfig(); const ui = loadUiState(); const pet = loadPetState();
  if ($('app-ver')) $('app-ver').textContent = APP_VERSION;
  if ($('htop-lvl')) $('htop-lvl').innerHTML = `${brawlIcon('star', 13)} POZ. ${pet.level || 1}`;
  $('htest-badge')?.classList.toggle('hidden', !cfg.testMode);
  const gMode = ui.glassesMode || 'dichoptic';
  const glIco = gMode === 'normal' ? 'glasses_normal' : (gMode === 'patch' ? 'patch' : 'glasses');
  if ($('top-glasses-btn')) $('top-glasses-btn').innerHTML = `${brawlIcon(glIco, 20)} <span>${gMode === 'normal' ? 'Zwykłe' : (gMode === 'patch' ? 'Taśma' : 'R/G')}</span>`;

  // Ikony SVG na górnych zakładkach
  const tabIcons = { kingdom: 'heart', games: 'play', rewards: 'chest', parent: 'lock' };
  const tabNames = { kingdom: 'Pupil', games: 'Graj', rewards: 'Nagrody', parent: 'Rodzic' };
  document.querySelectorAll('.ntab[data-tab]').forEach((b) => {
    const k = b.dataset.tab;
    if (tabIcons[k]) b.innerHTML = `${brawlIcon(tabIcons[k], 17)} <span>${tabNames[k]}</span>`;
  });
}

function getIslandStars(petState, islandId) { return getGamesByIsland(islandId).reduce((sum, g) => sum + getGameStars(petState, g.id).total, 0); }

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

function triggerPostRoundCloudSync() { if (isCloudConfigured()) Promise.allSettled([pushUnsyncedSessions(), syncPetState()]).then(() => updateHeaderStatus()).catch(() => {}); }
function runQuietBackgroundSync(fullPull = false) {
  if (!isCloudConfigured()) return;
  const now = Date.now(); if (!fullPull && now - lastBgSyncTs < 20_000) return; lastBgSyncTs = now;
  const task = fullPull ? syncAll({ pullSessions: true, forceConfig: !isParentCloudSignedIn() }) : Promise.allSettled([pullRemoteParentConfig(!isParentCloudSignedIn()), pushUnsyncedSessions(), syncPetState()]);
  Promise.resolve(task).then(() => updateHeaderStatus()).catch(() => {});
}

function goToGamesWithPrompt() {
  const ui = loadUiState();
  if (ui.glassesMode === 'normal') { openModeChoiceModal({ showCancel: true, requireTherapyMode: true, onSelect: () => { activeTab = 'games'; renderTab(); } }); return; }
  if (isGlassesPromptNeeded()) { openModeChoiceModal({ showCancel: true, onSelect: () => { activeTab = 'games'; renderTab(); } }); return; }
  activeTab = 'games'; renderTab();
}

function startGymWorkout() {
  const ui = loadUiState();
  const runForMode = (m) => { const pick = pickSystemGame(m, loadPetState(), loadUiState(), loadParentConfig(), true); if (pick) startSingleGame({ ...pick, isGym: true }); };
  if (ui.glassesMode === 'normal' || isGlassesPromptNeeded()) {
    openModeChoiceModal({ showCancel: true, requireTherapyMode: true, onSelect: (m) => { if (m === 'dichoptic' || m === 'patch') runForMode(m); else renderTab(); } });
    return;
  }
  runForMode(ui.lastTherapyMode === 'patch' ? 'patch' : 'dichoptic');
}

async function startSingleGame({ gameId, level, therapyMode, versusParent = false, rivalName = 'Rodzic', isSurprise = false, isGym = false }) {
  hubErrorMsg = ''; hubNoticeMsg = '';
  if (loadUiState().glassesMode === 'normal') { openModeChoiceModal({ showCancel: true, requireTherapyMode: true, onSelect: () => renderTab() }); return; }
  pauseAllThreeViewports();
  try {
    const game = await loadGameModule(gameId);
    launchGameSession({
      game, level: Number(level) || 1, therapyMode: therapyMode === 'patch' ? 'patch' : 'dichoptic',
      versusParent: Boolean(versusParent), rivalName: String(rivalName || 'Rodzic'), duelRole: 'lena',
      onConfigChanged: updateHeaderStatus, onSessionSaved: handleAfterSessionSaved, onCloudSyncNeeded: triggerPostRoundCloudSync,
      onSwitchMode: (otherMode) => { setSelectedTherapyMode(otherMode); resumeAllThreeViewports(); renderTab(); },
      onExit: (res) => {
        if (isSurprise && res?.saved) { grantSurpriseBonus(); hubNoticeMsg = '🎲 Bonus za Grę Niespodziankę: +5 💎!'; triggerPostRoundCloudSync(); }
        if (isGym && res?.saved) {
          const gymRes = applyGymWeightLoss(1); triggerPostRoundCloudSync();
          const left = Math.max(0, (gymRes.afterKg || 4) - 4);
          gymNoticeMsg = left > 0 ? `🤸 Gimnastyka zaliczona! (🎈×${left})` : '🤸 Gimnastyka zaliczona! Mruczek znowu zwinny ⚡!';
        }
        resumeAllThreeViewports(); renderTab();
      }
    });
  } catch (err) { resumeAllThreeViewports(); hubErrorMsg = err?.message || 'Nie udało się uruchomić gry.'; renderTab(); }
}

function buildGameCardHtml(g, { pet, cfg, ui, launchMode, weekend, advIds }) {
  const isPatchLaunch = launchMode === 'patch'; const isPl = Boolean(g.isPlGame);
  const starKey = (isPatchLaunch && !isPl) ? `${g.id}__patch` : g.id;
  const gStars = getGameStars(pet, starKey);
  const maxUnlocked = getMaxUnlockedLevel(pet, starKey, cfg.unlockAllLevels);
  const selectedLvl = Math.round(clamp(Number(ui.lastLevelByGame?.[starKey]) || 1, 1, maxUnlocked, 1));
  const best = pet.bestScores?.[starKey]; const plBest = isPl ? getPlBestThreshold(pet, g.id) : null;
  const cup = pet.familyCup || { lenaWins: 0, parentWins: 0 };
  const isDuel = DUEL_GAME_IDS.has(g.id);
  const ribbonHtml = (weekend && isDuel) ? '<span class="sc-gcard-rib hot">TURNIEJ</span>' : (advIds.has(g.id) ? '<span class="sc-gcard-rib">DZISIAJ</span>' : '');
  const lvlButtons = [];
  for (let lvl = 1; lvl <= 10; lvl += 1) {
    const unlocked = lvl <= maxUnlocked; const st = gStars.levels[String(lvl)] || 0;
    const icons = unlocked ? (st > 0 ? '★'.repeat(st) + '☆'.repeat(3 - st) : '☆☆☆') : '🔒';
    lvlButtons.push(`<button type="button" class="kl-lvl-btn ${lvl === selectedLvl ? 'active' : ''} ${unlocked ? '' : 'locked'}" data-pick-key="${starKey}" data-pick-lvl="${lvl}" ${unlocked ? '' : 'disabled'}><span>${lvl}${lvl >= 6 ? '👑' : ''}</span><span class="kl-lvl-stars">${icons}</span></button>`);
  }
  return `
    <article class="kl-gcard ${isPatchLaunch ? 'patch-card' : ''}">
      ${ribbonHtml}
      <div class="kl-gcard-top">
        ${buildMasteryBadgeHtml(gStars.total)}
        <h3 class="kl-gcard-title">${escapeHtml(g.name)}</h3>
      </div>
      <div class="kl-gcard-body">
        <div class="kl-prev-box"><canvas class="kl-prev-cv" width="${PREV_W}" height="${PREV_H}" data-prev-game="${g.id}" data-prev-mode="${launchMode}"></canvas></div>
        <div class="kl-gcard-hint">${escapeHtml(getShortGameHint(g.id))}</div>
        ${isPl ? `<div style="font-size:0.76rem;color:#bae6fd;text-align:center;font-weight:800;">🎯 Najlepszy próg: <strong>${escapeHtml(formatPlBest(g.id, plBest))}</strong></div>`
          : (best ? `<div style="font-size:0.75rem;color:#dbeafe;text-align:center;font-weight:800;">🏆 Rekord: <strong>${best.score || 0} pkt</strong> • Celność: <strong>${best.accuracyPct || 0}%</strong></div>` : '')}
        <div class="kl-lvl-grid">${lvlButtons.join('')}</div>
        <div class="kl-play-stack">
          <button type="button" class="kl-play-btn ${isPatchLaunch ? 'patch-btn' : ''}" data-launch-game="${g.id}" data-launch-mode="${launchMode}" data-launch-lvl="${selectedLvl}">${brawlIcon('play', 18)} <span>GRAJ — POZ. ${selectedLvl}</span></button>
          ${isDuel ? `<button type="button" class="kl-duel-btn ${weekend ? 'weekend' : ''}" data-launch-duel="${g.id}" data-launch-mode="${launchMode}" data-launch-lvl="${selectedLvl}">${brawlIcon('friends', 17)} <span>${weekend ? 'TURNIEJ' : 'POJEDYNEK'} (${cup.lenaWins}:${cup.parentWins})</span></button>` : ''}
        </div>
      </div>
    </article>`;
}

function renderGamesHub(main) {
  ensureHubStyles();
  const pet = loadPetState(); const cfg = loadParentConfig(); const ui = loadUiState();
  const glassesMode = ui.glassesMode || 'dichoptic'; const activeMode = ui.lastTherapyMode === 'patch' ? 'patch' : 'dichoptic';
  const weekend = isWeekendNow(); const cup = pet.familyCup || { lenaWins: 0, parentWins: 0 };
  const advIds = new Set(getDailyAdventure(activeMode, pet, cfg).steps.map((s) => s.gameId));

  if (glassesMode === 'normal') {
    main.innerHTML = `<div class="kl-hub-wrap">${buildModeSwitchBarHtml(activeMode, 'normal')}<section class="kl-lock-card">${getGlassesSvg('normal', 150)}<h2 class="sc-txt" style="margin:0;color:#ffe84d;font-size:1.22rem;">Gry wyłączone w zwykłych okularach</h2><p style="margin:0;max-width:460px;font-size:0.88rem;color:#e0ecff;font-weight:800;">Załóż <strong>Okulary R/G</strong> lub <strong>Matową Taśmę</strong> i wybierz tryb!</p><div style="display:flex;flex-wrap:wrap;justify-content:center;gap:10px;"><button type="button" class="kl-play-btn" style="width:auto;" id="kl-unlock-rg">${brawlIcon('glasses', 20)} Mam Okulary R/G</button><button type="button" class="kl-play-btn patch-btn" style="width:auto;" id="kl-unlock-patch">${brawlIcon('patch', 20)} Mam Taśmę</button><button type="button" class="kl-duel-btn" style="width:auto;padding:10px 15px;" id="kl-back-pou">${brawlIcon('home', 18)} Wróć do Mruczka</button></div></section></div>`;
    bindModeSwitchBar(main, () => { hapticTap(); renderTab(); });
    main.querySelector('#kl-unlock-rg')?.addEventListener('click', () => { hapticTap(); setSelectedGlassesMode('dichoptic'); renderTab(); });
    main.querySelector('#kl-unlock-patch')?.addEventListener('click', () => { hapticTap(); setSelectedGlassesMode('patch'); renderTab(); });
    main.querySelector('#kl-back-pou')?.addEventListener('click', () => { hapticTap(); activeTab = 'kingdom'; renderTab(); });
    return () => {};
  }

  const daily = getDailyLimitStatus(pet, cfg, activeMode);
  const goalPct = Math.min(100, Math.round((daily.totalPlayedSec / 600) * 100));
  const goalMinDone = (daily.totalPlayedSec / 60).toFixed(1).replace('.0', '');
  const goalDone = daily.totalPlayedSec >= 600;

  let contentHtml = '';
  if (activeMode === 'patch') {
    const plGames = getPlGames(); const actionGames = getPatchActionGames();
    const plStars = plGames.reduce((sum, g) => sum + getGameStars(pet, g.id).total, 0);
    contentHtml = `
      <section class="kl-hub-banner"><div><strong style="color:#93e5ff;font-size:1rem;">${brawlIcon('patch', 18)} Matowa Taśma (Oko Prawe zaklejone)</strong><div style="font-size:0.8rem;color:#dceeff;font-weight:700;">9 ćwiczeń badawczych PL + 8 gier akcji.</div></div><div style="text-align:right;font-size:0.8rem;color:#e0f2fe;font-weight:800;">Dziś: <strong>${formatMinSec(daily.patchPlayedSec)} / ${daily.patchLimitMin} min</strong><br/>PL: <strong>${plStars} / ${plGames.length * 30} ⭐</strong></div></section>
      <div class="kl-hub-sec-title">Ćwiczenia Ostrości, Uwagi i Czytania (9)</div>
      <section class="kl-games-grid">${plGames.map((g) => buildGameCardHtml(g, { pet, cfg, ui, launchMode: 'patch', weekend, advIds })).join('')}</section>
      <div class="kl-hub-sec-title">Gry Akcji bez Okularów R/G (8)</div>
      <section class="kl-games-grid">${actionGames.map((g) => buildGameCardHtml(g, { pet, cfg, ui, launchMode: 'patch', weekend, advIds })).join('')}</section>`;
  } else {
    const rgIslands = ISLANDS.filter((i) => i.mode === 'dichoptic');
    const activeIsland = rgIslands.find((i) => i.id === Math.round(clamp(ui.lastIsland, 1, 4, 1))) || rgIslands[0];
    const totalRgStars = rgIslands.reduce((s, isl) => s + getIslandStars(pet, isl.id), 0);
    contentHtml = `
      ${buildIslandMapHtml(rgIslands, activeIsland.id, (id) => getIslandStars(pet, id))}
      <section class="kl-hub-banner"><div><strong style="color:#ffe84d;font-size:1rem;">${activeIsland.icon} ${escapeHtml(activeIsland.name)}</strong><div style="font-size:0.8rem;color:#e0ecff;font-weight:700;">${escapeHtml(activeIsland.desc)}</div></div><div style="text-align:right;font-size:0.8rem;color:#e0ecff;font-weight:800;">Dziś: <strong>${formatMinSec(daily.dichopticPlayedSec)} / ${daily.dichopticLimitMin} min</strong><br/>R/G: <strong>${totalRgStars}/720 ⭐</strong> • P: <strong>${cfg.rightEyeContrast}%</strong></div></section>
      <section class="kl-games-grid">${getGamesByIsland(activeIsland.id).map((g) => buildGameCardHtml(g, { pet, cfg, ui, launchMode: 'dichoptic', weekend, advIds })).join('')}</section>`;
  }

  main.innerHTML = `
    <div class="kl-hub-wrap">
      ${buildModeSwitchBarHtml(activeMode, glassesMode)}
      ${buildAdventureCardHtml(activeMode)}
      ${weekend ? `<section class="kl-weekend-banner"><div><strong class="sc-txt" style="font-size:0.96rem;">Turniej Weekendowy: Rodzina vs Lena!</strong></div><span class="pill pill-g" style="border:2px solid #090d1f;background:#0f172a;color:#ffe84d;">Lena ${cup.lenaWins} : ${cup.parentWins} Rodzina</span></section>` : ''}
      ${buildFamilyCoopCardHtml(pet)}
      <section class="kl-goal-card">
        <div class="kl-goal-left"><div style="display:flex;justify-content:space-between;gap:8px;font-size:0.84rem;"><strong style="color:${goalDone ? '#6ff2a6' : '#ffe84d'};">${goalDone ? 'CEL 10 MIN ZDOBYTY!' : 'Dzisiejsza Super Moc Oczu'}</strong><span style="font-weight:900;">${goalMinDone} / 10 min</span></div><div class="kl-goal-bar"><div class="kl-goal-fill" style="width:${goalPct}%;"></div></div></div>
        <button type="button" class="kl-surprise-btn sc-btn-yellow" id="kl-surprise-btn">${brawlIcon('drop', 18)} ZASKOCZ MNIE (+5)</button>
      </section>
      ${buildWeeklyCalendarCardHtml(pet, { compact: true })}
      ${hubNoticeMsg ? `<div class="kl-hub-ok">${escapeHtml(hubNoticeMsg)}</div>` : ''}
      ${hubErrorMsg ? `<div class="kl-hub-err">⚠️ ${escapeHtml(hubErrorMsg)}</div>` : ''}
      ${contentHtml}
    </div>`;

  bindModeSwitchBar(main, () => { hapticTap(); hubErrorMsg = ''; hubNoticeMsg = ''; renderTab(); });
  bindAdventureCard(main, { onLaunch: (opts) => startSingleGame(opts), onClaimed: () => { updateHeaderStatus(); renderTab(); } });
  bindFamilyCoopCard(main, { onClaimed: () => { updateHeaderStatus(); renderTab(); } });
  bindWeeklyCalendarCard(main, { onClaimed: () => { updateHeaderStatus(); renderTab(); } });
  main.querySelector('#kl-surprise-btn')?.addEventListener('click', (e) => {
    const pick = pickSystemGame(activeMode, pet, ui, cfg, false); if (!pick) return;
    hapticTap(); e.currentTarget.disabled = true; startSingleGame({ ...pick, isSurprise: true });
  });
  main.querySelectorAll('[data-island]').forEach((b) => b.addEventListener('click', () => { hapticTap(); saveUiState({ lastIsland: Number(b.dataset.island) }); renderTab(); }));
  main.querySelectorAll('[data-pick-key]').forEach((b) => b.addEventListener('click', () => { hapticTap(); const c = loadUiState(); saveUiState({ lastLevelByGame: { ...(c.lastLevelByGame || {}), [b.dataset.pickKey]: Number(b.dataset.pickLvl) } }); renderTab(); }));
  main.querySelectorAll('[data-launch-game]').forEach((b) => b.addEventListener('click', () => { hapticTap(); b.disabled = true; startSingleGame({ gameId: b.dataset.launchGame, level: Number(b.dataset.launchLvl) || 1, therapyMode: b.dataset.launchMode }); }));
  main.querySelectorAll('[data-launch-duel]').forEach((b) => b.addEventListener('click', () => {
    hapticTap(); const gObj = GAMES_CATALOG.find((x) => x.id === b.dataset.launchDuel);
    openFamilyDuelModal({ gameName: gObj?.name || 'Pojedynek', gameIcon: gObj?.icon || '⚔️', onStart: (rivalName) => { b.disabled = true; startSingleGame({ gameId: b.dataset.launchDuel, level: Number(b.dataset.launchLvl) || 1, therapyMode: b.dataset.launchMode, versusParent: true, rivalName }); } });
  }));
  staggerCards(main, '.kl-gcard');
  return mountGamePreviews(main);
}

function renderParentHub(main) {
  ensureHubStyles(); const ui = loadUiState(); const unlocked = isParentUnlocked();
  if (!(unlocked || ui.analyticsNoPin)) return renderSettingsView(main, { onChange: () => { updateHeaderStatus(); if (isParentUnlocked()) renderTab(); } });
  main.innerHTML = `<div class="kl-hub-wrap"><div class="kl-par-bar"><div class="kl-par-tabs"><button type="button" class="kl-par-tab ${parentSubTab === 'progress' ? 'active' : ''}" data-psub="progress">📈 Progres</button><button type="button" class="kl-par-tab ${parentSubTab === 'compare' ? 'active' : ''}" data-psub="compare">🔎 Porównywarka</button><button type="button" class="kl-par-tab ${parentSubTab === 'settings' ? 'active' : ''}" data-psub="settings">${unlocked ? '⚙️' : '🔒'} Ustawienia</button><button type="button" class="kl-par-tab ${parentSubTab === 'calibration' ? 'active' : ''}" data-psub="calibration">${unlocked ? '🎨' : '🔒'} Kalibracja</button></div><div class="kl-par-opt"><label style="display:inline-flex;align-items:center;gap:7px;cursor:pointer;"><input type="checkbox" id="kl-par-nopin" ${ui.analyticsNoPin ? 'checked' : ''} /><span>📱 Nie pytaj o PIN dla wykresów</span></label>${unlocked ? '<button type="button" id="kl-par-lockall" class="kl-par-tab" style="padding:5px 11px;">🔒 Zablokuj</button>' : ''}</div></div><div id="kl-parent-subhost" style="width:100%;min-width:0;"></div></div>`;
  main.querySelectorAll('[data-psub]').forEach((b) => b.addEventListener('click', () => { parentSubTab = b.dataset.psub; renderTab(); }));
  main.querySelector('#kl-par-nopin')?.addEventListener('change', (e) => saveUiState({ analyticsNoPin: e.target.checked }));
  main.querySelector('#kl-par-lockall')?.addEventListener('click', () => { lockParentPanel(); parentSubTab = 'progress'; renderTab(); });
  const subHost = main.querySelector('#kl-parent-subhost');
  if (typeof parentSubCleanup === 'function') { try { parentSubCleanup(); } catch { /* ok */ } parentSubCleanup = null; }
  if (parentSubTab === 'progress') parentSubCleanup = renderProgressView(subHost, { onConfigChanged: updateHeaderStatus });
  else if (parentSubTab === 'compare') parentSubCleanup = renderCompareView(subHost, { onConfigChanged: updateHeaderStatus });
  else if (parentSubTab === 'calibration') parentSubCleanup = unlocked ? renderCalibrationView(subHost, { onChange: updateHeaderStatus }) : renderSettingsView(subHost, { onChange: () => { updateHeaderStatus(); if (isParentUnlocked()) renderTab(); } });
  else parentSubCleanup = renderSettingsView(subHost, { onChange: () => { updateHeaderStatus(); if (isParentUnlocked() !== unlocked) renderTab(); } });
  return () => { if (typeof parentSubCleanup === 'function') { try { parentSubCleanup(); } catch { /* ok */ } parentSubCleanup = null; } };
}

function renderTab() {
  syncViewportHeight(); ensureHubStyles(); const main = $('main'); if (!main) return;
  if (typeof activeCleanup === 'function') { try { activeCleanup(); } catch { /* ok */ } activeCleanup = null; }
  const isRoom = activeTab === 'kingdom';
  document.documentElement.classList.toggle('kl-lock-scroll', isRoom);
  document.querySelector('.app-shell')?.classList.toggle('kl-room-active', isRoom);
  if (isRoom) window.scrollTo(0, 0);
  document.querySelectorAll('.ntab[data-tab]').forEach((b) => b.classList.toggle('active', b.dataset.tab === activeTab));
  updateHeaderStatus();
  try {
    if (activeTab === 'kingdom') {
      activeCleanup = renderKingdomView(main, { onGoToGames: goToGamesWithPrompt, onGoToRewards: (tab = 'tasks') => { rewardsInitialTab = tab || 'tasks'; activeTab = 'rewards'; renderTab(); }, onGoToParent: () => { activeTab = 'parent'; renderTab(); }, onStartGymWorkout: startGymWorkout, onStateChanged: updateHeaderStatus });
      if (gymNoticeMsg) { const msg = gymNoticeMsg; gymNoticeMsg = ''; const toast = document.createElement('div'); toast.className = 'kl-gym-toast'; toast.textContent = msg; main.querySelector('.bs-lobby')?.appendChild(toast); window.setTimeout(() => toast.remove(), 4200); }
    } else if (activeTab === 'games') activeCleanup = renderGamesHub(main);
    else if (activeTab === 'rewards') activeCleanup = renderRewardsView(main, { initialTab: rewardsInitialTab, onStateChanged: updateHeaderStatus });
    else if (activeTab === 'parent') activeCleanup = renderParentHub(main);
  } catch (err) { main.innerHTML = `<section class="card"><h2 style="margin:0 0 8px">⚠️ Problem z wczytaniem zakładki</h2><p class="sub">${escapeHtml(err?.message || 'Nieznany błąd.')}</p></section>`; }
}

$('top-glasses-btn')?.addEventListener('click', () => { hapticTap(); openModeChoiceModal({ showCancel: true, onSelect: () => { hubErrorMsg = ''; hubNoticeMsg = ''; renderTab(); } }); });
document.querySelectorAll('.ntab[data-tab]').forEach((b) => b.addEventListener('click', () => {
  if (!b.dataset.tab) return; hapticTap(); hubErrorMsg = ''; hubNoticeMsg = '';
  if (b.dataset.tab === 'games' && activeTab !== 'games') { goToGamesWithPrompt(); return; }
  if (b.dataset.tab === 'rewards') rewardsInitialTab = 'tasks';
  activeTab = b.dataset.tab; renderTab();
}));

window.addEventListener('contextmenu', (e) => { if (!e.target?.closest?.('input, textarea, select')) e.preventDefault(); });
window.addEventListener('pointerdown', tryLockLandscape, { passive: true });
window.addEventListener('resize', syncViewportHeight);
window.addEventListener('orientationchange', () => { tryLockLandscape(); syncViewportHeight(); });
window.visualViewport?.addEventListener('resize', syncViewportHeight);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { tryLockLandscape(); syncViewportHeight(); runQuietBackgroundSync(false); checkDailyReminderBanner(); } });
window.addEventListener('online', () => runQuietBackgroundSync(false));

tryLockLandscape(); syncViewportHeight(); updateHeaderStatus(); renderTab(); runQuietBackgroundSync(true);
const maybeWelcome = () => { if (shouldShowDailyWelcome()) openDailyWelcomeModal({ onClaimed: () => renderTab() }); else checkDailyReminderBanner(); };
if (isGlassesPromptNeeded()) openModeChoiceModal({ showCancel: true, onSelect: () => { renderTab(); maybeWelcome(); } });
else maybeWelcome();
