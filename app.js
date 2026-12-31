/**
 * Królestwo Leny — Główny router aplikacji (v19.4: 36 Modułów Klinicznych + Multi-Device Sync)
 * 27 gier dichoptycznych R/G (w tym Stereo 3D DRDS, Wergencja Δ, Czytanie R/G) + 9 sterylnych badań PL
 */

import {
  clamp, loadParentConfig, saveParentConfig, loadSessions, loadPetState,
  getMaxUnlockedLevel, grantSurpriseBonus, applyGymWeightLoss, loadUiState, saveUiState,
  setSelectedTherapyMode, isGlassesPromptNeeded
} from './core/storage.js';
import { renderKingdomView } from './core/pou.js';
import { renderGamesHubView } from './core/games_hub.js';
import { pauseAllThreeViewports, resumeAllThreeViewports } from './core/three_engine.js';
import { openSeasonPassOverlay } from './core/season.js';
import { renderCalibrationView } from './core/calibration.js';
import { renderSettingsView, isParentUnlocked, lockParentPanel } from './core/settings.js';
import { launchGameSession } from './core/engine.js';
import { renderProgressView, renderCompareView, evaluateAutoBalance } from './core/compare.js';
import { openModeChoiceModal } from './core/modegate.js';
import { checkDailyReminderBanner } from './core/family_club.js';
import { brawlIcon } from './core/brawl_icons.js';
import { shouldShowDailyWelcome, openDailyWelcomeModal } from './core/welcome.js';
import { hapticTap } from './core/haptics.js';
import {
  initOtaUpdater, checkForOtaUpdate, showOtaBannerIfAvailable, hideOtaBanner
} from './core/ota_updater.js';
import {
  isCloudConfigured, isParentCloudSignedIn, syncAll, pushUnsyncedSessions,
  syncPetState, pullRemoteParentConfig, pushRemoteParentConfig
} from './core/cloud.js';
import { GAMES_CATALOG, loadGameModule } from './games/registry.js';

export const APP_VERSION = 'v19.4';
const GYM_GAME_IDS = new Set(['catcher', 'starflight', 'hockey', 'breaker', 'fishing', 'racer', 'juggling', 'mole']);
const FORCED_FUSION_IDS = new Set([
  'jumper', 'hockey', 'memory', 'pairs', 'sorter',
  'maze', 'tetris', 'bridge', 'keylock', 'constellations', 'tictactoe',
  'stereo_rds', 'vergence', 'reading_rg'
]);
const $ = (id) => document.getElementById(id);

initOtaUpdater().catch(() => {});

function tryLockLandscape() { try { window.screen?.orientation?.lock?.('landscape')?.catch?.(() => {}); } catch { /* ok */ } }
function syncViewportHeight() {
  const vv = window.visualViewport;
  const raw = Math.min(window.innerHeight || 9999, vv?.height || window.innerHeight || 700);
  document.documentElement.style.setProperty('--kl-vh', `${Math.max(260, Math.floor(raw))}px`);
}
function escapeHtml(str) { return String(str ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }

function pickSystemGame(activeMode, pet, ui, cfg, gymOnly = false) {
  let pool = GAMES_CATALOG.filter((g) => g.available && (activeMode === 'patch' ? (g.mode === 'patch' || g.patchReady) : g.mode === 'dichoptic'));
  if (gymOnly) { const gp = pool.filter((g) => GYM_GAME_IDS.has(g.id)); if (gp.length > 0) pool = gp; }
  if (!pool.length) return null;

  const sessions = [...loadSessions()].sort((a, b) => String(b?.timestamp || '').localeCompare(String(a?.timestamp || '')));
  const playedToday = new Set(pet.daily?.gamesPlayedToday || []);
  const notToday = pool.filter((g) => !playedToday.has(g.id));
  const candidates = notToday.length > 0 ? notToday : pool;
  const playedFusionToday = [...playedToday].some((id) => FORCED_FUSION_IDS.has(id));
  const nowMs = Date.now();

  const scored = candidates.map((g) => {
    const modeSessions = sessions.filter((s) => s && s.gameId === g.id && (s.therapyMode || 'dichoptic') === activeMode && s.dataQuality !== 'low_attention');
    const count = modeSessions.length;
    const lastTs = count > 0 ? (Date.parse(modeSessions[0].timestamp || '') || 0) : 0;
    const daysSince = lastTs > 0 ? Math.max(0, (nowMs - lastTs) / 86400000) : 999;

    let priority = Math.min(40, daysSince * 2);
    if (activeMode === 'patch' && !gymOnly) {
      if (g.isPlGame) priority += (count === 0 ? 90 : (daysSince >= 5 ? 65 : 25));
    } else if (activeMode === 'dichoptic' && !gymOnly) {
      if (!playedFusionToday && FORCED_FUSION_IDS.has(g.id)) priority += 48;
      if ((g.id === 'stereo_rds' || g.id === 'vergence' || g.id === 'reading_rg') && daysSince >= 3) priority += 24;
      if (count === 1 && daysSince >= 1) priority += 26;
      if (count === 0) priority += 12;
    }
    return { g, priority };
  }).sort((a, b) => b.priority - a.priority);

  const topN = Math.min(3, scored.length);
  const chosen = scored.slice(0, topN)[Math.floor(Math.random() * topN)].g;
  const starKey = (activeMode === 'patch' && !chosen.isPlGame) ? `${chosen.id}__patch` : chosen.id;
  const maxUnlocked = getMaxUnlockedLevel(pet, starKey, cfg.unlockAllLevels);
  return { gameId: chosen.id, level: Math.round(clamp(Number(ui.lastLevelByGame?.[starKey]) || 1, 1, maxUnlocked, 1)), therapyMode: activeMode };
}

function ensureHubStyles() {
  let style = document.getElementById('kl-hub-styles');
  if (!style) { style = document.createElement('style'); style.id = 'kl-hub-styles'; document.head.appendChild(style); }
  style.textContent = `
    html.kl-lock-scroll, html.kl-lock-scroll body { height:var(--kl-vh,100vh)!important; max-height:var(--kl-vh,100vh)!important; overflow:hidden!important; margin:0!important; padding:0!important; overscroll-behavior:none!important; }
    .topbar { padding:6px max(12px, env(safe-area-inset-right)) 6px max(12px, env(safe-area-inset-left))!important; gap:10px!important; flex-wrap:nowrap!important; justify-content:space-between!important; align-items:center!important; }
    .tb-left, .tb-right { display:flex; align-items:center; gap:9px; min-width:0; }
    .tb-back { padding:5px 12px!important; font-size:0.82rem!important; white-space:nowrap!important; display:inline-flex!important; align-items:center!important; gap:5px!important; background:linear-gradient(180deg,#3d7cf5,#1d4ed8)!important; color:#fff!important; }
    .tb-title { display:inline-flex; align-items:center; gap:6px; font-size:0.96rem; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
    .tb-wallet { display:inline-flex; align-items:center; gap:6px; }
    #top-glasses-btn { flex:0 0 auto!important; padding:5px 11px!important; font-size:0.8rem!important; display:inline-flex!important; align-items:center!important; gap:5px!important; white-space:nowrap!important; }
    .app-shell.kl-room-active { position:fixed!important; inset:0!important; width:100%!important; height:var(--kl-vh,100vh)!important; overflow:hidden!important; display:flex!important; flex-direction:column!important; }
    .app-shell.kl-room-active .main-wrap { flex:1 1 0%!important; min-height:0!important; overflow:hidden!important; display:flex!important; flex-direction:column!important; }
    .app-shell.kl-room-active .footer { display:none!important; }
    .kl-hub-wrap { display:flex; flex-direction:column; gap:8px; max-width:1020px; width:100%; min-width:0; margin:0 auto; padding:2px 0 10px; box-sizing:border-box; touch-action:manipulation; }
    .kl-lvl-grid { display:grid; grid-template-columns:repeat(5,1fr); gap:5px; }
    .kl-lvl-btn { appearance:none; background:#0d173b; color:#e4ecff; border:2px solid #090d1f; border-radius:8px; padding:5px 2px; font-family:var(--sc-font,system-ui); font-size:0.74rem; font-weight:800; cursor:pointer; display:flex; flex-direction:column; align-items:center; line-height:1.15; box-shadow:0 2.5px 0 #090d1f; }
    .kl-lvl-btn.active { background:linear-gradient(180deg,#fff05c,#e89012); color:#090d1f; }
    .kl-lvl-btn.locked { opacity:.42; cursor:not-allowed; }
    .kl-lvl-stars { font-size:0.62rem; letter-spacing:-1px; margin-top:1px; }
    .kl-play-btn { appearance:none; width:100%; font-size:0.96rem; padding:10px 14px; border-radius:12px; cursor:pointer; display:inline-flex; align-items:center; justify-content:center; gap:7px; }
    .kl-duel-btn { appearance:none; width:100%; font-size:0.8rem; padding:8px 12px; border-radius:11px; cursor:pointer; display:inline-flex; align-items:center; justify-content:center; gap:6px; }
    .kl-hub-err { background:#7f1d1d; border:2.5px solid #090d1f; color:#ffd5da; padding:10px 14px; border-radius:14px; font-size:0.88rem; font-weight:800; box-shadow:0 4px 0 #090d1f; }
    .kl-hub-ok { background:#14532d; border:2.5px solid #090d1f; color:#c5ffe0; padding:10px 14px; border-radius:14px; font-size:0.88rem; font-weight:800; box-shadow:0 4px 0 #090d1f; }
    .kl-lock-card { padding:20px 16px; text-align:center; display:flex; flex-direction:column; align-items:center; gap:10px; }
    .kl-par-bar { background:linear-gradient(180deg,#1a3378,#101f4d); border:2.5px solid #090d1f; border-radius:14px; padding:8px 10px; display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:8px; box-shadow:0 4px 0 #090d1f; }
    .kl-par-tabs { display:flex; flex-wrap:wrap; gap:6px; }
    .kl-par-tab { appearance:none; display:inline-flex; align-items:center; gap:5px; border:2px solid #090d1f; background:#1c2d66; color:#d8e3fb; border-radius:9px; padding:6px 11px; font-family:var(--sc-font,system-ui); font-size:0.74rem; font-weight:800; text-transform:uppercase; cursor:pointer; box-shadow:0 2px 0 #090d1f; }
    .kl-par-tab.active { background:linear-gradient(180deg,#ffe047,#e89617); color:#090d1f; }
    .kl-par-opt { display:flex; align-items:center; gap:10px; font-size:0.76rem; color:#dbe7ff; }
  `;
}

let activeTab = 'kingdom'; let parentSubTab = 'settings';
let activeCleanup = null; let parentSubCleanup = null;
let hubErrorMsg = ''; let hubNoticeMsg = ''; let lastBgSyncTs = 0; let lastFullPullTs = 0;
let lastAutoContrastUndo = null;

function isSafeToAutoRefreshUi() {
  if (document.getElementById('game-stage')) return false;
  if (document.querySelector('.kl-drp-overlay, .sc-gm-mod-ov, .sc-sks-ov, .qh-ov, .kl-pin-modal-bg, .kl-safe-overlay, .sc-sea-ov, .sc-tr-ov, .sc-wg-ov, .sc-pb-ov')) return false;
  if (activeTab === 'parent' && (parentSubTab === 'settings' || parentSubTab === 'calibration')) return false;
  return true;
}

function updateHeaderStatus() {
  const cfg = loadParentConfig();
  const ui = loadUiState();
  if ($('app-ver')) $('app-ver').textContent = APP_VERSION;
  $('htest-badge')?.classList.toggle('hidden', !cfg.testMode);

  const titleEl = $('tb-title');
  if (titleEl) {
    titleEl.innerHTML = activeTab === 'parent' ? `${brawlIcon('lock', 19)} PANEL RODZICA` : 'KRÓLESTWO LENY';
  }
  $('tb-wallet')?.classList.add('hidden');
  const glassesBtn = $('top-glasses-btn');
  if (glassesBtn) {
    glassesBtn.classList.remove('hidden');
    const gMode = ui.glassesMode || 'dichoptic';
    const glIco = gMode === 'normal' ? 'glasses_normal' : (gMode === 'patch' ? 'patch' : 'glasses');
    glassesBtn.innerHTML = `${brawlIcon(glIco, 19)} <span>${gMode === 'normal' ? 'Zwykłe' : (gMode === 'patch' ? 'Taśma' : 'R/G')}</span>`;
  }
}

function handleAfterSessionSaved({ session } = {}) {
  const cfg = loadParentConfig();
  lastAutoContrastUndo = null;
  if (cfg.autoBalance) {
    const prevContrast = cfg.rightEyeContrast;
    const rgSessions = loadSessions().filter((s) => (s?.therapyMode || 'dichoptic') === 'dichoptic');
    const rec = evaluateAutoBalance(rgSessions, prevContrast);
    if (rec.action === 'up' || rec.action === 'down') {
      saveParentConfig({ rightEyeContrast: rec.recommendedContrast });
      if (session?.id && rec.action === 'up') {
        lastAutoContrastUndo = { sessionId: session.id, prevContrast };
      }
      if (isCloudConfigured() && isParentCloudSignedIn()) pushRemoteParentConfig().catch(() => {});
    }
  }
  updateHeaderStatus();
}

function handleFatigueUpdated({ sessionId, fatigue, therapyMode } = {}) {
  const cfg = loadParentConfig();
  if (cfg.autoBalance && therapyMode === 'dichoptic' && Number(fatigue) >= 4) {
    const baseContrast = (lastAutoContrastUndo && lastAutoContrastUndo.sessionId === sessionId)
      ? lastAutoContrastUndo.prevContrast
      : cfg.rightEyeContrast;
    lastAutoContrastUndo = null;
    const rgSessions = loadSessions().filter((s) => (s?.therapyMode || 'dichoptic') === 'dichoptic');
    const rec = evaluateAutoBalance(rgSessions, baseContrast);
    const targetContrast = rec.action === 'down' ? rec.recommendedContrast : baseContrast;
    if (targetContrast !== cfg.rightEyeContrast) {
      saveParentConfig({ rightEyeContrast: targetContrast });
      if (isCloudConfigured() && isParentCloudSignedIn()) pushRemoteParentConfig().catch(() => {});
    }
  }
  updateHeaderStatus();
}

function triggerPostRoundCloudSync() { if (isCloudConfigured()) Promise.allSettled([pushUnsyncedSessions(), syncPetState()]).then(() => updateHeaderStatus()).catch(() => {}); }

function runQuietBackgroundSync(fullPull = false) {
  if (!isCloudConfigured()) return;
  const now = Date.now();
  const shouldFull = Boolean(fullPull) || (now - lastFullPullTs >= 45_000);
  if (!shouldFull && now - lastBgSyncTs < 15_000) return;
  lastBgSyncTs = now;
  if (shouldFull) lastFullPullTs = now;

  if (shouldFull) {
    syncAll({ pullSessions: true, forceConfig: !isParentCloudSignedIn() })
      .then((res) => {
        if (res?.ok && (res.petChanged || res.pulledSessions > 0 || res.configUpdated) && isSafeToAutoRefreshUi()) {
          renderTab();
        } else {
          updateHeaderStatus();
        }
      })
      .catch(() => {});
    return;
  }

  Promise.allSettled([
    pullRemoteParentConfig(!isParentCloudSignedIn()),
    pushUnsyncedSessions(),
    syncPetState()
  ]).then((results) => {
    const cfgChanged = results[0]?.status === 'fulfilled' && results[0].value?.updated;
    const petChanged = results[2]?.status === 'fulfilled' && results[2].value?.changedLocally;
    if ((cfgChanged || petChanged) && isSafeToAutoRefreshUi()) renderTab();
    else updateHeaderStatus();
  }).catch(() => {});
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
  hideOtaBanner(); pauseAllThreeViewports();
  try {
    const game = await loadGameModule(gameId);
    launchGameSession({
      game, level: Number(level) || 1, therapyMode: therapyMode === 'patch' ? 'patch' : 'dichoptic',
      versusParent: Boolean(versusParent), rivalName: String(rivalName || 'Rodzic'), duelRole: 'lena',
      onConfigChanged: updateHeaderStatus,
      onSessionSaved: handleAfterSessionSaved,
      onFatigueUpdated: handleFatigueUpdated,
      onCloudSyncNeeded: triggerPostRoundCloudSync,
      onSwitchMode: (otherMode) => { setSelectedTherapyMode(otherMode); resumeAllThreeViewports(); renderTab(); },
      onExit: (res) => {
        if (isSurprise && res?.saved) { grantSurpriseBonus(); hubNoticeMsg = 'Bonus losowania: +3 Emeraldy +20 Monet!'; triggerPostRoundCloudSync(); }
        if (isGym && res?.saved) { applyGymWeightLoss(1); triggerPostRoundCloudSync(); }
        resumeAllThreeViewports(); renderTab();
      }
    });
  } catch (err) { resumeAllThreeViewports(); hubErrorMsg = err?.message || 'Nie udało się uruchomić gry.'; renderTab(); }
}

function renderParentHub(main) {
  ensureHubStyles(); const ui = loadUiState(); const unlocked = isParentUnlocked();
  if (!(unlocked || ui.analyticsNoPin)) return renderSettingsView(main, { onChange: () => { updateHeaderStatus(); if (isParentUnlocked()) renderTab(); } });
  main.innerHTML = `<div class="kl-hub-wrap"><div class="kl-par-bar"><div class="kl-par-tabs"><button type="button" class="kl-par-tab ${parentSubTab === 'settings' ? 'active' : ''}" data-psub="settings">${brawlIcon(unlocked ? 'gear' : 'lock', 15)}<span>Ustawienia & Testy</span></button><button type="button" class="kl-par-tab ${parentSubTab === 'progress' ? 'active' : ''}" data-psub="progress">${brawlIcon('trophy', 15)}<span>Progres Oczu</span></button><button type="button" class="kl-par-tab ${parentSubTab === 'compare' ? 'active' : ''}" data-psub="compare">${brawlIcon('quests', 15)}<span>Porównywarka</span></button><button type="button" class="kl-par-tab ${parentSubTab === 'calibration' ? 'active' : ''}" data-psub="calibration">${brawlIcon(unlocked ? 'glasses' : 'lock', 15)}<span>Kalibracja</span></button></div><div class="kl-par-opt"><label style="display:inline-flex;align-items:center;gap:5px;cursor:pointer;"><input type="checkbox" id="kl-par-nopin" ${ui.analyticsNoPin ? 'checked' : ''} /><span>Wykresy bez PIN</span></label>${unlocked ? `<button type="button" id="kl-par-lockall" class="kl-par-tab" style="padding:4px 9px;" aria-label="Zablokuj">${brawlIcon('lock', 14)}</button>` : ''}</div></div><div id="kl-parent-subhost" style="width:100%;min-width:0;"></div></div>`;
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
  const isFullScreen = activeTab === 'kingdom' || activeTab === 'games';
  document.documentElement.classList.toggle('kl-lock-scroll', isFullScreen);
  document.querySelector('.app-shell')?.classList.toggle('kl-room-active', isFullScreen);
  if (isFullScreen) window.scrollTo(0, 0);
  updateHeaderStatus();
  try {
    if (activeTab === 'kingdom') {
      activeCleanup = renderKingdomView(main, {
        onGoToGames: goToGamesWithPrompt,
        onGoToRewards: () => openSeasonPassOverlay({ onChanged: updateHeaderStatus, onClose: () => renderTab() }),
        onGoToParent: () => { activeTab = 'parent'; renderTab(); },
        onStartGymWorkout: startGymWorkout,
        onStateChanged: updateHeaderStatus
      });
    } else if (activeTab === 'games') {
      hideOtaBanner();
      activeCleanup = renderGamesHubView(main, {
        hubErrorMsg, hubNoticeMsg,
        onRefresh: () => renderTab(),
        onLaunchGame: (opts) => startSingleGame(opts),
        onBackToKingdom: () => { activeTab = 'kingdom'; renderTab(); },
        onPickSurprise: (m, pet, ui, cfg) => { const pick = pickSystemGame(m, pet, ui, cfg, false); if (pick) startSingleGame({ ...pick, isSurprise: true }); },
        onStateChanged: updateHeaderStatus
      });
    } else if (activeTab === 'parent') {
      hideOtaBanner();
      activeCleanup = renderParentHub(main);
    }
  } catch (err) { main.innerHTML = `<section class="card"><h2 style="margin:0 0 8px">⚠️ Problem z wczytaniem zakładki</h2><p class="sub">${escapeHtml(err?.message || 'Nieznany błąd.')}</p></section>`; }
}

$('tb-back-btn')?.addEventListener('click', () => { hapticTap(); hubErrorMsg = ''; hubNoticeMsg = ''; activeTab = 'kingdom'; renderTab(); });
$('top-glasses-btn')?.addEventListener('click', () => { hapticTap(); openModeChoiceModal({ showCancel: true, onSelect: () => { hubErrorMsg = ''; hubNoticeMsg = ''; renderTab(); } }); });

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

window.setTimeout(() => {
  if (activeTab !== 'kingdom') return;
  checkForOtaUpdate().then((info) => { if (activeTab === 'kingdom') showOtaBannerIfAvailable(info); }).catch(() => {});
}, 3200);