/**
 * Królestwo Leny — Główny Silnik Gier 60fps (v19.2: Stereo 3D ", Wergencja Δ, logicPxPerMm, WakeLock)
 * ZERO dźwięku | ZERO banera Fullscreen | 9 gier PL sterylnych psychofizycznie + 27 gier R/G
 */

import {
  clamp, getActiveProfile, loadDeviceCalibration, loadParentConfig,
  loadPetState, savePetState, loadSessions, saveSession, updateSession,
  loadUiState, getPlBestThreshold, recordCompletedRoundProgress,
  recordFamilyCupResult, recordFamilyGoalPoints
} from './storage.js';
import {
  CW, CH, computePalette, computeSizeMult, computeLogicPxPerMm,
  getLevelProfile, getMasterModifier, getEstimatedDistanceCm,
  clearBoard, drawFusionAnchors, drawTimeBar, drawFusionTarget, drawCircle
} from './optics.js';
import { createRoundTelemetry, detectDeviceType } from './telemetry.js';
import {
  checkPreRoundSafety, openFourShapeTestModal, openPatchSelfCheckModal,
  openBreak202020Modal, openDailyLimitModal, createVisibilityGuard
} from './safety.js';
import {
  isHapticsEnabled, toggleHaptics, hapticTap, hapticHit,
  hapticCombo, hapticRecord, hapticFusion, hapticWin, stopHaptics
} from './haptics.js';
import { createGameFeel } from './game_feel.js';
import { mountTouchPad } from './touch_pad.js';
import { renderDuelVictoryScreen, renderRoundVictoryScreen } from './victory_ui.js';
import { openStarDropModal } from './drops.js';

let activeEngineDestroy = null;

const GAME_STORIES = Object.freeze({
  catcher: 'Pomóż Piorunowi złapać spadające gwiazdy!',
  starflight: 'Leć rakietą przez kosmiczne bramy prosto do gwiazdek!',
  snake: 'Poprowadź magicznego węża po zaczarowane owoce!',
  jumper: 'Wskakuj po chmurkach coraz wyżej razem z Piorunem!',
  racer: 'Pędź tęczowym torem i omijaj czerwone blokady!',
  hockey: 'Zdobądź jak najwięcej goli na lodowisku Królestwa!',
  crystals: 'Zbierz błyszczące kryształy, zanim zgaśnie ich blask!',
  mole: 'Złap wesołe kreciki wyglądające z magicznych norek!',
  memory: 'Odkryj pary magicznych kart obojgiem oczu naraz!',
  intruder: 'Wypatrz jednego ukrytego przybysza w tłumie znaków!',
  pairs: 'Znajdź wspólny skarb na dwóch czarodziejskich kartach!',
  sorter: 'Uporządkuj skrzynie ze skarbami według tajnego wzoru!',
  breaker: 'Rozbij kryształowy mur i złap magiczne bonusy!',
  slingshot: 'Wyceluj z procy i strąć wszystkie wieże z klocków!',
  bubbles: 'Przebijaj pasujące bańki mydlane w chmurach!',
  archer: 'Trafiaj do kosza ponad czerwoną przesłoną!',
  fishing: 'Złów dla Pioruna najsmaczniejsze zielone rybki!',
  juggling: 'Żongluj spadającymi gwiazdkami jak prawdziwa mistrzyni!',
  maze: 'Przeprowadź kulkę światła przez tajemniczy labirynt!',
  tetris: 'Układaj kolorowe klocki w równe rzędy!',
  bridge: 'Zbuduj idealnie długi most nad przepaścią!',
  keylock: 'Dopasuj każdy klucz do jego zaczarowanego zamka!',
  constellations: 'Połącz gwiazdy na niebie w błyszczące konstelacje!',
  tictactoe: 'Ułóż linię kółek i przechytrz strażnika planszy!',
  stereo_rds: 'Patrz w głąb magicznych kropek i odkryj ukryty kształt 3D!',
  vergence: 'Połącz oba kółka w jedno super-oko!',
  reading_rg: 'Połącz zieloną i czerwoną wskazówkę i odkryj hasło!',
  gabor: 'Dekoder Tajnych Znaków: odczytaj kierunek fal w mgle!',
  flankers: 'Wskaż ukryty znak schowany między strażnikami!',
  crowding: 'Odszyfruj środkową literkę E w ciasnym tłumie!',
  vernier: 'Sprawdź sokole oko — ustaw równe linie co do milimetra!',
  hunt: 'Znajdź jedyne otwarte kółeczko wśród pierścieni!',
  mot: 'Śledź zaczarowane świetliki, gdy ruszają w nocny taniec!',
  contour: 'Wypatrz ukryty magiczny pierścień wśród paseczków!',
  motion: 'Poczuj kierunek wiatru wśród wirujących płatków!',
  reading: 'Znajdź ukryte litery i słowa w czarodziejskiej księdze!'
});

function escapeHtml(str) { return String(str ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }

function formatPlMetric(metricName, value) {
  if (!Number.isFinite(Number(value))) return '—';
  const v = Number(value);
  if (metricName === 'vernierMm') return `${v.toFixed(2)} mm`;
  if (metricName === 'spacingRatio') return `${v.toFixed(2)}×`;
  if (metricName === 'stereoArcsec') return `${Math.round(v)}"`;
  if (metricName === 'vergencePd') return `${Math.round(v)} Δ`;
  return `${v < 5 ? v.toFixed(1) : Math.round(v)}%`;
}

function plMetricTitle(metricName) {
  if (metricName === 'vernierMm') return 'Przesunięcie Vernier';
  if (metricName === 'spacingRatio') return 'Najciaśniejszy odstęp';
  if (metricName === 'stereoArcsec') return 'Próg stereopsji 3D (DRDS)';
  if (metricName === 'vergencePd') return 'Zakres wergencji fuzyjnej';
  if (metricName === 'flankerContrastPct') return 'Próg kontrastu (Flankery)';
  if (metricName === 'huntContrastPct') return 'Próg kontrastu (Landolt C)';
  if (metricName === 'coherencePct') return 'Próg spójności ruchu';
  return 'Próg kontrastu (Gabor)';
}

function renderLocksStr(attempts) { const open = Math.min(5, Math.floor(Math.max(0, attempts) / 4)); return '🔓'.repeat(open) + '🔒'.repeat(5 - open); }

function ensureEngineStyles() {
  let style = document.getElementById('kl-eng-styles');
  if (!style) { style = document.createElement('style'); style.id = 'kl-eng-styles'; document.head.appendChild(style); }
  style.textContent = `
    #game-stage { position:fixed; inset:0; z-index:9999; background:#060606; display:flex; flex-direction:column; align-items:center; justify-content:center; overscroll-behavior:none; touch-action:none; user-select:none; -webkit-user-select:none; -webkit-touch-callout:none; overflow:hidden; color:#f8f5ec; font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif; }
    #game-stage.kl-hide-cursor { cursor:none; }
    .kl-eng-hud { position:absolute; top:0; left:0; right:0; height:46px; padding:6px 12px; display:flex; align-items:center; justify-content:space-between; gap:7px; background:rgba(8,10,18,.86); border-bottom:1px solid rgba(255,255,255,.12); z-index:6; }
    .kl-eng-hud-left { display:flex; align-items:center; gap:7px; flex:1 1 auto; min-width:0; }
    .kl-eng-hud-right { display:flex; align-items:center; gap:6px; flex:0 0 auto; flex-wrap:nowrap; }
    .kl-eng-title { font-weight:800; font-size:0.84rem; color:#e6e6e6; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
    .kl-eng-stat { font-size:0.79rem; font-weight:700; color:#cfcfcf; font-variant-numeric:tabular-nums; white-space:nowrap; }
    .kl-eng-locks { font-size:0.82rem; letter-spacing:1px; white-space:nowrap; }
    .kl-eng-gf { padding:2px 8px; border-radius:999px; font-size:0.7rem; font-weight:900; white-space:nowrap; }
    .kl-eng-gf-best { background:rgba(255,255,255,.1); border:1px solid rgba(255,224,71,.42); color:#ffe680; }
    .kl-eng-gf-rush { background:rgba(245,158,11,.24); border:1px solid #fbbf24; color:#fde68a; }
    .kl-eng-gf-rec { background:rgba(34,197,94,.26); border:1px solid #4ade80; color:#bbf7d2; }
    .kl-eng-hbtn { appearance:none; border:1px solid rgba(255,255,255,.25); background:rgba(24,30,48,.92); color:#f0f0f0; border-radius:10px; padding:6px 10px; font-size:0.8rem; font-weight:700; cursor:pointer; touch-action:manipulation; white-space:nowrap; }
    .kl-eng-hbtn-ico { padding:5px 8px; font-size:0.9rem; line-height:1.1; }
    .kl-eng-canvas-shell { width:100%; height:100%; padding:52px 18px 18px; box-sizing:border-box; display:flex; align-items:center; justify-content:center; }
    #kl-game-canvas { display:block; max-width:100%; max-height:100%; width:auto; height:auto; aspect-ratio:820 / 520; border-radius:8px; }
    .kl-eng-overlay { position:absolute; inset:0; z-index:10; background:rgba(6,10,22,.88); backdrop-filter:blur(8px); display:flex; align-items:center; justify-content:center; padding:12px; touch-action:manipulation; cursor:default; overflow:hidden; }
    .kl-eng-overlay.hidden { display:none; }
    .kl-eng-card { position:relative; z-index:1; width:100%; max-width:460px; box-sizing:border-box; background:linear-gradient(180deg,#1a3378,#101f4d); border:3.5px solid #090d1f; border-radius:20px; padding:18px; text-align:center; box-shadow:0 7px 0 #090d1f; }
    .kl-eng-card h2 { margin:0 0 6px; font-family:var(--sc-font,system-ui); font-size:1.25rem; font-weight:800; color:#ffe84d; text-transform:uppercase; }
    .kl-eng-card p { margin:0 0 12px; font-size:0.9rem; color:#e6f2ff; font-weight:800; }
    .kl-eng-actions { display:flex; justify-content:center; flex-wrap:wrap; gap:10px; }
    .kl-eng-btn { appearance:none; border:3px solid #090d1f; background:linear-gradient(180deg,#3b66d4,#1d3b91); color:#fff; font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.9rem; text-transform:uppercase; padding:10px 16px; border-radius:12px; cursor:pointer; box-shadow:0 4px 0 #090d1f; }
    .kl-eng-btn-gold { background:linear-gradient(180deg,#fff05c,#e89012); color:#090d1f; box-shadow:0 4px 0 #873e03; }
    .kl-eng-btn-danger { background:linear-gradient(180deg,#ff6b81,#be123c); color:#fff; }
  `;
}

export function stopActiveGameSession() { if (typeof activeEngineDestroy === 'function') { const fn = activeEngineDestroy; activeEngineDestroy = null; fn(); } }

export function launchGameSession(options = {}) {
  const {
    game, level = 1, durationSec = null, therapyMode = 'dichoptic',
    versusParent = false, rivalName = 'Rodzic', duelRole = 'lena', lenaDuelResult = null,
    onExit = null, onSessionSaved = null, onFatigueUpdated = null,
    onCloudSyncNeeded = null, onConfigChanged = null, onSwitchMode = null
  } = options;
  if (!game || typeof game !== 'object' || !game.id) { onExit?.({ error: 'Brak obiektu gry.' }); return; }
  const isParentDuelTurn = versusParent && duelRole === 'parent';
  const mode = (game.mode === 'patch' || therapyMode === 'patch') ? 'patch' : 'dichoptic';
  if (!isParentDuelTurn) {
    const gate = checkPreRoundSafety(mode);
    if (gate.status === 'daily_limit') { openDailyLimitModal({ therapyMode: mode, onBonusAdded: () => { onConfigChanged?.(); launchGameSession(options); }, onSwitchMode: (m) => { onSwitchMode?.(m); onExit?.({ switchedMode: m }); }, onClose: () => onExit?.({ blockedBy: 'daily_limit' }) }); return; }
    if (gate.status === 'break_202020') { openBreak202020Modal({ onComplete: () => { onConfigChanged?.(); launchGameSession(options); }, onSkipByParent: () => { onConfigChanged?.(); launchGameSession(options); } }); return; }
    if (gate.status === 'patch_check') { openPatchSelfCheckModal({ onPass: () => launchGameSession(options), onSwitchToDichoptic: () => { onSwitchMode?.('dichoptic'); onExit?.({ switchedMode: 'dichoptic' }); }, onCancel: () => onExit?.({ cancelledTest: true }) }); return; }
    if (gate.status === 'four_shape_test') { openFourShapeTestModal({ onPass: () => launchGameSession(options), onContrastLowered: () => onConfigChanged?.(), onSwitchToPatch: () => { onSwitchMode?.('patch'); onExit?.({ switchedMode: 'patch' }); }, onCancel: () => onExit?.({ cancelledTest: true }) }); return; }
  }
  startStage({
    game, level: Math.round(clamp(level, 1, 10, 1)), durationSec: versusParent ? 30 : durationSec,
    therapyMode: mode, versusParent, rivalName: String(rivalName || 'Rodzic').slice(0, 18),
    duelRole, lenaDuelResult, onExit, onSessionSaved, onFatigueUpdated,
    onCloudSyncNeeded, onConfigChanged, onSwitchMode
  });
}

function shouldOfferAutoEase(gameId, therapyMode, level, currentAcc) {
  if (level <= 1) return false; if (currentAcc < 55) return true;
  if (currentAcc < 60) { const prev = loadSessions().find((s) => s && s.gameId === gameId && (s.therapyMode || 'dichoptic') === therapyMode && Number(s.level) === level); return Boolean(prev && Number(prev.accuracyPct) < 60); }
  return false;
}

function startStage({
  game, level, durationSec, therapyMode, versusParent, rivalName, duelRole, lenaDuelResult,
  onExit, onSessionSaved, onFatigueUpdated, onCloudSyncNeeded, onConfigChanged, onSwitchMode
}) {
  stopActiveGameSession(); ensureEngineStyles();
  const parentCfg = loadParentConfig(); const deviceCal = loadDeviceCalibration(); const profile = getActiveProfile();
  const isParentDuelTurn = versusParent && duelRole === 'parent';
  const visualMode = isParentDuelTurn ? 'patch' : therapyMode;
  const isPatchVisual = visualMode === 'patch'; const isPlGame = Boolean(game.isPlGame);
  const scoringMode = game.scoringMode === 'staircase' ? 'staircase' : 'standard';
  const deviceType = detectDeviceType(null); const distCm = getEstimatedDistanceCm(deviceType === 'Dotyk');
  const petBefore = loadPetState(); const starKey = (therapyMode === 'patch' && !isPlGame) ? `${game.id}__patch` : game.id;
  const prevBestScore = Number(petBefore.bestScores?.[starKey]?.score) || 0;
  const plSeedThreshold = isPlGame && game.plKey ? getPlBestThreshold(petBefore, game.plKey, deviceType) : null;
  const roundSec = Math.round(clamp(durationSec || game.defaultDurationSec || parentCfg.roundDurationSec || 45, 15, 120, 45));
  const masterMod = (!isPlGame && !isParentDuelTurn && !versusParent) ? getMasterModifier(level) : null;

  const palette = computePalette(profile, { level, rightEyeContrast: parentCfg.rightEyeContrast, scaleTargetContrast: parentCfg.scaleTargetContrast, allowRoleRotation: parentCfg.allowRoleRotation, rolesSwapped: parentCfg.rolesSwapped, previewMode: isPatchVisual ? 'patch' : 'anaglyph', therapyMode: visualMode, patchBg: game.preferredBg || 'dark', gamma: deviceCal.gamma });
  const turnTag = versusParent ? (isParentDuelTurn ? `🧑 ${escapeHtml(rivalName)} • ` : '👧 Tura Leny • ') : '';
  const hapticsOn = isHapticsEnabled(); const storyHook = GAME_STORIES[game.id] || 'Powodzenia w kolejnej magicznej przygodzie!';

  const stage = document.createElement('div'); stage.id = 'game-stage'; stage.style.background = palette.bg;
  stage.innerHTML = `<div class="kl-eng-hud"><div class="kl-eng-hud-left"><span class="kl-eng-title">${turnTag}${therapyMode === 'patch' && !versusParent ? '🩹 ' : ''}${escapeHtml(game.icon || '🎮')} ${escapeHtml(game.name || 'Gra')} • Poz. ${level}${masterMod ? '👑' : ''}</span>${isPlGame ? `<span class="kl-eng-locks" id="kl-hud-locks">${renderLocksStr(0)}</span>` : '<span class="kl-eng-gf hidden" id="kl-hud-gf"></span>'}${(parentCfg.testMode || isParentDuelTurn) ? '<span class="kl-eng-stat" style="color:#ffd27d;">[TEST]</span>' : ''}</div><div class="kl-eng-hud-right"><span class="kl-eng-stat" id="kl-hud-time">${roundSec} s</span><span class="kl-eng-stat" id="kl-hud-score">${isPlGame ? 'Próby: 0' : 'Pkt: 0'}</span><span class="kl-eng-stat" id="kl-hud-acc">0%</span><button type="button" class="kl-eng-hbtn kl-eng-hbtn-ico" id="kl-hud-haptics" aria-label="Wibracje" aria-pressed="${String(hapticsOn)}">${hapticsOn ? '📳' : '📴'}</button><button type="button" class="kl-eng-hbtn" id="kl-hud-pause">⏸ Pauza</button></div></div><div class="kl-eng-canvas-shell"><canvas id="kl-game-canvas" width="${CW}" height="${CH}"></canvas></div><div class="kl-eng-overlay hidden" id="kl-eng-overlay"></div>`;
  document.body.appendChild(stage);
  try { window.screen?.orientation?.lock?.('landscape')?.catch?.(() => {}); } catch { /* ok */ }

  let wakeLockSentinel = null;
  const acquireWakeAndBrightness = () => {
    try {
      if (navigator.wakeLock?.request && !wakeLockSentinel && !destroyed) {
        navigator.wakeLock.request('screen').then((s) => {
          if (destroyed) s?.release?.().catch(() => {});
          else wakeLockSentinel = s;
        }).catch(() => {});
      }
    } catch { /* ok */ }
    try { window.KlNativeScreen?.lockBrightness?.(0.85); } catch { /* ok */ }
  };
  const releaseWakeAndBrightness = () => {
    try { wakeLockSentinel?.release?.().catch?.(() => {}); } catch { /* ok */ }
    wakeLockSentinel = null;
    try { window.KlNativeScreen?.restoreBrightness?.(); } catch { /* ok */ }
  };

  const canvas = stage.querySelector('#kl-game-canvas'); const ctx = canvas.getContext('2d');
  const overlay = stage.querySelector('#kl-eng-overlay');
  const hudTime = stage.querySelector('#kl-hud-time'); const hudScore = stage.querySelector('#kl-hud-score');
  const hudAcc = stage.querySelector('#kl-hud-acc'); const hudLocks = stage.querySelector('#kl-hud-locks');
  const hudGf = stage.querySelector('#kl-hud-gf'); const hudHaptics = stage.querySelector('#kl-hud-haptics');

  let sizeMult = 1;
  const telemetry = createRoundTelemetry({ gameId: game.id, gameName: game.name, paceGroup: game.paceGroup || 'reflex', level, durationSec: roundSec, therapyMode, scoringMode, isPlGame, plKey: game.plKey || null, plChoicesCount: game.plChoicesCount || 4, plSeedThreshold, selfCheckPassed: true, pxPerMm: deviceCal.pxPerMm, gamma: deviceCal.gamma, distCm, rightEyeContrast: palette.rightEyeContrastPct, targetContrastPct: palette.targetContrastPct, profileName: profile.name, bgMode: palette.bgMode, rolesSwapped: palette.rolesSwapped });
  const gameFeel = createGameFeel({ isPlGame, isParentDuelTurn, versusParent, bestScore: prevBestScore, roundSec, CW, CH, hudBadgeEl: hudGf, onNewRecord: () => hapticRecord(), onRushStart: () => hapticFusion() });

  const bonusOrbs = []; let nextOrbTimer = masterMod ? 4.5 : 9999;
  function updateBonusOrbs(dt, tSec) {
    if (!masterMod) return; nextOrbTimer -= dt;
    if (nextOrbTimer <= 0 && bonusOrbs.length < 3) {
      nextOrbTimer = masterMod.intervalSec;
      for (let i = 0; i < masterMod.count; i += 1) { const fl = (i % 2 === 0) ? Math.random() < 0.5 : !bonusOrbs.length; const by = 120 + Math.random() * 240; bonusOrbs.push({ x: fl ? -36 - i * 48 : CW + 36 + i * 48, baseY: by, y: by, vx: (fl ? 1 : -1) * masterMod.speed, r: Math.round(clamp(26 * sizeMult, 22, 34, 26)), phase: tSec + i * 1.9 }); }
    }
    for (let i = bonusOrbs.length - 1; i >= 0; i -= 1) { const o = bonusOrbs[i]; o.x += o.vx * dt; o.y = clamp(o.baseY + Math.sin(tSec * 2.8 + o.phase) * masterMod.wobbleAmp, 74, CH - 54, o.baseY); if ((o.vx > 0 && o.x > CW + 60) || (o.vx < 0 && o.x < -60)) bonusOrbs.splice(i, 1); }
  }
  function drawBonusOrbs() { if (masterMod) bonusOrbs.forEach((o) => drawFusionTarget(ctx, o.x, o.y, o.r, palette, 'star')); }
  function tryHitBonusOrb(px, py) { if (!masterMod || !bonusOrbs.length) return false; for (let i = bonusOrbs.length - 1; i >= 0; i -= 1) { const o = bonusOrbs[i]; if (Math.hypot(px - o.x, py - o.y) <= o.r + 16) { bonusOrbs.splice(i, 1); api.hit({ x: o.x, y: o.y, points: masterMod.bonusPts, isFusion: true }); return true; } } return false; }

  let state = 'countdown'; let stateBeforeInterrupt = 'countdown'; let countdownSec = (isPlGame || isParentDuelTurn) ? 3 : 5;
  let effNow = 0; let elapsedSec = 0; let lastFrameRaw = performance.now(); let lastHudUpdateRaw = 0;
  let rafId = null; let stopVictoryConfetti = null; let roundFinishedLock = false; let destroyed = false; let cloudSyncTimerId = null;
  let flashKind = null; let flashUntilEff = 0; let lastActX = CW / 2; let lastActY = CH / 2;

  const input = { mode: 'mouse', px: CW / 2, py: CH / 2, down: false, k: { left: false, right: false, up: false, down: false, space: false } };
  const touchPad = mountTouchPad(stage, { gameId: game.id, isPlGame, input, onActivity: (m) => { if (state === 'playing') telemetry.recordAction(performance.now(), m); } });

  const initialDispW = canvas.getBoundingClientRect().width || CW;
  const initialLogicPpm = computeLogicPxPerMm(deviceCal.pxPerMm, initialDispW);

  const api = {
    CW, CH, level, levelProfile: getLevelProfile(level), sizeMult: 1, therapyMode: visualMode,
    pxPerMmCss: deviceCal.pxPerMm, logicPxPerMm: initialLogicPpm, pxPerMm: initialLogicPpm,
    gamma: deviceCal.gamma, distCm, deviceType, plSeedThreshold,
    now: 0, t0: 0, elapsed: 0, remaining: roundSec, durationSec: roundSec, progress: 0, input,
    hit(arg) {
      if (state !== 'playing') return; touchPad.dismissTutorial(); const before = telemetry.getLiveStats();
      const opts = typeof arg === 'number' ? { points: arg } : (arg && typeof arg === 'object' ? { ...arg } : { points: 1 });
      const gf = gameFeel.onHit({ x: opts.x ?? input.px ?? lastActX, y: opts.y ?? input.py ?? lastActY, points: opts.points ?? 1, isFusion: Boolean(opts.isFusion), remainingSec: Math.max(0, roundSec - elapsedSec) });
      if (!isPlGame) opts.points = gf.boostedPoints; opts.elapsedRatio = roundSec > 0 ? clamp(elapsedSec / roundSec, 0, 1, 0) : 0;
      telemetry.recordHit(opts); const after = telemetry.getLiveStats();
      const unlockedLock = isPlGame && after.attempts <= 20 && Math.floor(after.attempts / 4) > Math.floor(before.attempts / 4);
      if (opts.isFusion || unlockedLock) hapticFusion(); else if (gf.combo >= 5) hapticCombo(gf.combo); else hapticHit();
    },
    miss(arg) {
      if (state !== 'playing') return; gameFeel.onMiss(); const before = telemetry.getLiveStats();
      const opts = arg && typeof arg === 'object' ? { ...arg } : {}; opts.elapsedRatio = roundSec > 0 ? clamp(elapsedSec / roundSec, 0, 1, 0) : 0;
      telemetry.recordMiss(opts); if (isPlGame) { const after = telemetry.getLiveStats(); if (after.attempts <= 20 && Math.floor(after.attempts / 4) > Math.floor(before.attempts / 4)) hapticFusion(); }
    },
    col(arg) { if (state === 'playing') telemetry.recordCollision(arg && typeof arg === 'object' ? arg : {}); },
    rt(ms) { if (state === 'playing') telemetry.recordReaction(ms); },
    flash(kind = 'hit') { flashKind = kind; flashUntilEff = effNow + (isPlGame ? 180 : 140); },
    markActive(modeHint) { if (state === 'playing') telemetry.recordAction(performance.now(), modeHint || input.mode); }
  };

  function refreshSizeMult() {
    const rect = canvas.getBoundingClientRect();
    const dispW = rect.width || CW;
    sizeMult = computeSizeMult(deviceCal.pxPerMm, dispW);
    api.sizeMult = sizeMult;
    api.logicPxPerMm = computeLogicPxPerMm(deviceCal.pxPerMm, dispW);
    api.pxPerMm = api.logicPxPerMm;
  }
  refreshSizeMult();
  acquireWakeAndBrightness();
  try { game.init?.(api); } catch (err) { cleanup(); onExit?.({ error: err?.message || 'Błąd inicjalizacji gry.' }); return; }

  const updateCursorVisibility = () => { stage.classList.toggle('kl-hide-cursor', (state === 'playing' || state === 'countdown') && input.mode !== 'touch' && !isPlGame); };
  function mapClientToCanvas(clientX, clientY, pType) { const r = canvas.getBoundingClientRect(); if (!r.width || !r.height) return { x: CW / 2, y: CH / 2 }; return { x: clamp(((clientX - r.left) / r.width) * CW, 0, CW, CW / 2), y: clamp(((clientY - r.top) / r.height) * CH - (pType === 'touch' && game.controls === 'xy' ? 34 : 0), 0, CH, CH / 2) }; }

  function showPauseOverlay(reasonText = '') {
    touchPad.resetJoystick(); overlay.className = 'kl-eng-overlay';
    overlay.innerHTML = `<div class="kl-eng-card"><h2>⏸️ Gra wstrzymana</h2><p>${escapeHtml(reasonText || 'Oczy mogą na chwilę odetchnąć.')}</p><div class="kl-eng-actions"><button type="button" class="kl-eng-btn kl-eng-btn-gold" id="kl-btn-resume">▶ Wznów grę</button><button type="button" class="kl-eng-btn kl-eng-btn-danger" id="kl-btn-abort">✖ Przerwij</button></div></div>`;
    overlay.querySelector('#kl-btn-resume')?.addEventListener('click', resumeGame); overlay.querySelector('#kl-btn-abort')?.addEventListener('click', abortAndExit);
  }
  function pauseGame(reasonText = '') { if (state === 'finished' || state === 'paused') return; stopHaptics(); releaseWakeAndBrightness(); stateBeforeInterrupt = state; state = 'paused'; telemetry.pause(performance.now()); updateCursorVisibility(); showPauseOverlay(reasonText); }
  function resumeGame() { if (state !== 'paused') return; overlay.className = 'kl-eng-overlay hidden'; overlay.innerHTML = ''; state = stateBeforeInterrupt; lastFrameRaw = performance.now(); acquireWakeAndBrightness(); refreshSizeMult(); telemetry.resume(lastFrameRaw); updateCursorVisibility(); }
  function onStageResize() { refreshSizeMult(); try { window.screen?.orientation?.lock?.('landscape')?.catch?.(() => {}); } catch { /* ok */ } }
  function abortAndExit() { stopHaptics(); telemetry.markAborted(); cleanup(); onExit?.({ aborted: true }); }
  function triggerCloudSync(sessionId, immediate = false) { if (typeof onCloudSyncNeeded !== 'function') return; if (cloudSyncTimerId !== null) { window.clearTimeout(cloudSyncTimerId); cloudSyncTimerId = null; } if (immediate) onCloudSyncNeeded(sessionId); else cloudSyncTimerId = window.setTimeout(() => { cloudSyncTimerId = null; onCloudSyncNeeded(sessionId); }, 3500); }

  function finishRound() {
    if (roundFinishedLock) return;
    roundFinishedLock = true; state = 'finished'; touchPad.resetJoystick(); releaseWakeAndBrightness(); updateCursorVisibility();
    const plMetrics = (isPlGame && typeof game.getPlMetrics === 'function') ? game.getPlMetrics() : null;
    const result = telemetry.finalize({ durationSec: roundSec, nowMs: performance.now(), plMetrics });
    const session = result.session; const totalAttempts = session.hits + session.misses;
    const plLocks = isPlGame ? Math.min(5, Math.floor(Math.max(0, totalAttempts) / 4)) : 0;
    const unlockedAll5Locks = Boolean(isPlGame && result.valid && totalAttempts >= 20);
    if (result.valid || isParentDuelTurn) hapticWin();

    if (isParentDuelTurn && lenaDuelResult) {
      const lenaScore = lenaDuelResult.score || 0; const rivalScore = session.score || 0;
      const coopGain = Math.max(0, lenaScore + rivalScore);
      const cupPet = recordFamilyCupResult(lenaScore > rivalScore ? 'lena' : (lenaScore === rivalScore ? 'tie' : 'parent'), rivalName);
      const goalPet = recordFamilyGoalPoints(coopGain);
      triggerCloudSync('duel', false);
      stopVictoryConfetti = renderDuelVictoryScreen(overlay, {
        pet: cupPet, rivalName, lenaScore, lenaAcc: lenaDuelResult.accuracyPct, rivalScore, rivalAcc: session.accuracyPct,
        coopGain, goalScore: goalPet.familyGoal.score, goalTarget: goalPet.familyGoal.target,
        h2h: cupPet.familyRivals?.[rivalName] || { lena: 0, rival: 0 },
        onRematch: () => { cleanup(); launchGameSession({ game, level, durationSec, therapyMode, versusParent: true, rivalName, duelRole: 'lena', onExit, onSessionSaved, onFatigueUpdated, onCloudSyncNeeded, onConfigChanged, onSwitchMode }); },
        onExit: () => { cleanup(); onExit?.({ duelFinished: true }); }
      });
      return;
    }

    let reward = null; let savedLocally = false;
    if (!parentCfg.testMode && result.valid) {
      saveSession(session); savedLocally = true;
      reward = recordCompletedRoundProgress({ gameId: game.id, gameName: game.name, level, durationSec: roundSec, therapyMode, isPlGame, plKey: game.plKey || null, plThresholdValue: session.plThresholdValue, deviceType: session.deviceType, dataQuality: session.dataQuality, hits: session.hits, fusionHits: result.fusionHits, accuracyPct: session.accuracyPct, starsEarned: session.starsEarned, score: session.score, maxCombo: session.maxCombo, medianReactionMs: session.medianReactionMs, avgReactionMs: session.avgReactionMs, plLocks });
      if (unlockedAll5Locks && reward && !reward.dailyCapReached) {
        const p = loadPetState(); p.emeralds += 5; savePetState(p, true); reward.emeraldGain += 5;
      }
      onSessionSaved?.({ session, reward }); triggerCloudSync(session.id, false);
    }

    const relaunch = (nextLvl) => { if (savedLocally) triggerCloudSync(session.id, true); cleanup(); launchGameSession({ game, level: nextLvl, durationSec, therapyMode, onExit, onSessionSaved, onFatigueUpdated, onCloudSyncNeeded, onConfigChanged, onSwitchMode }); };
    stopVictoryConfetti = renderRoundVictoryScreen(overlay, {
      isTest: parentCfg.testMode, valid: result.valid, invalidReason: result.reason, therapyMode, versusParent, rivalName, level,
      session, reward, queuedDrop: reward?.queuedDrop || null,
      offerEase: result.valid && !isPlGame && shouldOfferAutoEase(game.id, therapyMode, level, session.accuracyPct),
      lowAccEncourage: result.valid && session.accuracyPct < 55 && result.dataQuality !== 'low_attention',
      isPlGame, plLabel: plMetricTitle(session.plMetricName), plValFormatted: formatPlMetric(session.plMetricName, session.plThresholdValue),
      unlockedAll5Locks, unlockedNext: savedLocally && session.starsEarned >= 1 && level < 10, savedLocally,
      onFatigue: (f) => {
        if (!savedLocally) return;
        const cleanF = Math.round(clamp(f, 1, 5, 1));
        session.fatigue = cleanF;
        updateSession(session.id, { fatigue: cleanF, synced: false });
        onFatigueUpdated?.({ sessionId: session.id, fatigue: cleanF, therapyMode });
        triggerCloudSync(session.id, true);
      },
      onOpenDrop: (markOpened) => openStarDropModal({ drop: reward?.queuedDrop, glassesMode: loadUiState().glassesMode || therapyMode, onComplete: () => { markOpened?.(); onConfigChanged?.(); } }),
      onDuelNext: () => { if (savedLocally) triggerCloudSync(session.id, true); cleanup(); launchGameSession({ game, level, durationSec, therapyMode, versusParent: true, rivalName, duelRole: 'parent', lenaDuelResult: { score: session.score, accuracyPct: session.accuracyPct }, onExit, onSessionSaved, onFatigueUpdated, onCloudSyncNeeded, onConfigChanged, onSwitchMode }); },
      onEase: () => relaunch(level - 1), onNextLevel: () => relaunch(level + 1), onAgain: () => relaunch(level),
      onExit: () => { if (savedLocally) triggerCloudSync(session.id, true); cleanup(); onExit?.({ saved: savedLocally, session, reward }); }
    });
  }

  const onContextMenu = (e) => e.preventDefault();
  const onTouchBlock = (e) => { if (state !== 'finished' && !e.target?.closest?.('button, .kl-eng-overlay, .kl-drp-overlay, .kl-joy-zone')) e.preventDefault(); };
  const onMouseMove = (e) => { if (state !== 'playing' && state !== 'countdown') return; input.mode = 'mouse'; const pos = mapClientToCanvas(e.clientX, e.clientY, 'mouse'); input.px = pos.x; input.py = pos.y; updateCursorVisibility(); if (state === 'playing' && Math.hypot(pos.x - lastActX, pos.y - lastActY) > 8) { lastActX = pos.x; lastActY = pos.y; telemetry.recordAction(performance.now(), 'mouse'); } };
  const onPointerDown = (e) => { if (state === 'finished' || e.target?.closest?.('button, .kl-eng-overlay, .kl-drp-overlay, .kl-joy-zone')) return; touchPad.dismissTutorial(); const pType = e.pointerType === 'touch' ? 'touch' : 'mouse'; input.mode = pType; input.down = true; const pos = mapClientToCanvas(e.clientX, e.clientY, pType); input.px = pos.x; input.py = pos.y; lastActX = pos.x; lastActY = pos.y; updateCursorVisibility(); if (state === 'playing') { telemetry.recordAction(performance.now(), pType); if (tryHitBonusOrb(pos.x, pos.y)) return; game.onPointerDown?.(pos.x, pos.y, effNow, api); } };
  const onPointerMove = (e) => { if (e.pointerType !== 'touch' || (state !== 'playing' && state !== 'countdown')) return; input.mode = 'touch'; const pos = mapClientToCanvas(e.clientX, e.clientY, 'touch'); input.px = pos.x; input.py = pos.y; if (state === 'playing' && Math.hypot(pos.x - lastActX, pos.y - lastActY) > 8) { lastActX = pos.x; lastActY = pos.y; telemetry.recordAction(performance.now(), 'touch'); } };
  const onPointerUp = () => { input.down = false; };
  const onKeyDown = (e) => {
    if (e.code === 'Escape' || e.code === 'KeyP') { e.preventDefault(); if (state === 'playing' || state === 'countdown') pauseGame(); else if (state === 'paused') resumeGame(); return; }
    let m = false; if (e.code === 'ArrowLeft' || e.code === 'KeyA') { input.k.left = true; m = true; } if (e.code === 'ArrowRight' || e.code === 'KeyD') { input.k.right = true; m = true; } if (e.code === 'ArrowUp' || e.code === 'KeyW') { input.k.up = true; m = true; } if (e.code === 'ArrowDown' || e.code === 'KeyS') { input.k.down = true; m = true; } if (e.code === 'Space') { input.k.space = true; m = true; }
    if (m) { e.preventDefault(); touchPad.dismissTutorial(); input.mode = 'keyboard'; if (state === 'playing') telemetry.recordAction(performance.now(), 'keyboard'); }
  };
  const onKeyUp = (e) => { if (e.code === 'ArrowLeft' || e.code === 'KeyA') input.k.left = false; if (e.code === 'ArrowRight' || e.code === 'KeyD') input.k.right = false; if (e.code === 'ArrowUp' || e.code === 'KeyW') input.k.up = false; if (e.code === 'ArrowDown' || e.code === 'KeyS') input.k.down = false; if (e.code === 'Space') input.k.space = false; };

  hudHaptics?.addEventListener('click', () => { const on = toggleHaptics(); hudHaptics.textContent = on ? '📳' : '📴'; hudHaptics.setAttribute('aria-pressed', String(on)); if (on) hapticTap(); });
  stage.querySelector('#kl-hud-pause')?.addEventListener('click', () => { if (state === 'playing' || state === 'countdown') pauseGame(); });
  stage.addEventListener('contextmenu', onContextMenu); stage.addEventListener('touchstart', onTouchBlock, { passive: false }); stage.addEventListener('touchmove', onTouchBlock, { passive: false });
  stage.addEventListener('pointerdown', onPointerDown); stage.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp); window.addEventListener('pointercancel', onPointerUp);
  window.addEventListener('mousemove', onMouseMove); window.addEventListener('keydown', onKeyDown); window.addEventListener('keyup', onKeyUp);
  window.addEventListener('resize', onStageResize); window.addEventListener('orientationchange', onStageResize);
  const destroyVisGuard = createVisibilityGuard({ onPause: () => { if (state === 'playing' || state === 'countdown') pauseGame('Aplikacja została zminimalizowana — runda wstrzymana.'); } });

  function drawCountdownScene() {
    clearBoard(ctx, palette, CW, CH); drawFusionAnchors(ctx, palette);
    if (isPatchVisual) { drawCircle(ctx, CW / 2, CH / 2 - 26, 34, null, palette.anchorStrong, 3); drawCircle(ctx, CW / 2, CH / 2 - 26, 8, palette.target, null); }
    else { game.drawCountdown?.(ctx, palette, api); drawFusionTarget(ctx, CW / 2, CH / 2 - 26, Math.round(44 * clamp(sizeMult, 0.85, 1.4, 1)), palette, 'star'); }
    ctx.save();
    try {
      ctx.fillStyle = palette.anchorStrong; ctx.font = '800 44px system-ui, -apple-system, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(String(Math.max(1, Math.ceil(countdownSec))), CW / 2, CH / 2 + 54);
      ctx.fillStyle = palette.anchor; ctx.font = '600 17px system-ui, sans-serif';
      ctx.fillText(isParentDuelTurn ? `Tura: ${rivalName} — Powodzenia!` : (isPatchVisual ? 'Skup LEWE oko na punkcie pośrodku...' : 'Skup oboje oczu na gwiazdce w środku...'), CW / 2, CH / 2 + 96);
      if (!isParentDuelTurn) { ctx.fillStyle = palette.anchorStrong; ctx.font = '600 14.5px system-ui, sans-serif'; ctx.fillText(storyHook, CW / 2, CH / 2 + 126); }
      if (masterMod) { ctx.fillStyle = palette.anchorStrong; ctx.font = '800 14px system-ui, sans-serif'; ctx.fillText(`${masterMod.badge} (+${masterMod.bonusPts} pkt za gwiazdkę Fuzji!)`, CW / 2, CH / 2 + 154); }
    } finally { ctx.restore(); }
  }
  function drawFeedback() {
    if (effNow >= flashUntilEff || !flashKind) return;
    if (isPlGame) { drawCircle(ctx, CW - 34, 44, 9, flashKind === 'col' ? '#d46b5e' : '#3eb87d', null); return; }
    ctx.save(); try { ctx.strokeStyle = flashKind === 'col' ? palette.obstacle : palette.target; ctx.lineWidth = 5; ctx.strokeRect(14, 14, CW - 28, CH - 28); } finally { ctx.restore(); }
  }

  function tick(rawNow) {
    if (destroyed) return; rafId = window.requestAnimationFrame(tick);
    const dt = Math.min(0.04, Math.max(0, (rawNow - lastFrameRaw) / 1000)); lastFrameRaw = rawNow;
    if (state === 'paused' || state === 'finished') return;
    if (state === 'countdown') {
      countdownSec -= dt; api.now = effNow; drawCountdownScene();
      if (countdownSec <= 0) {
        refreshSizeMult();
        state = 'playing'; api.t0 = effNow; api.now = effNow;
        telemetry.startRound(performance.now()); game.onRoundStart?.(effNow, api); updateCursorVisibility();
      }
      return;
    }
    effNow += dt * 1000; elapsedSec += dt; const remaining = Math.max(0, roundSec - elapsedSec);
    api.now = effNow; api.elapsed = elapsedSec; api.remaining = remaining; api.progress = clamp(elapsedSec / roundSec, 0, 1, 0);
    if (!gameFeel.consumeHitStop(dt)) { game.update?.(dt, effNow, api); updateBonusOrbs(dt, elapsedSec); }
    const live = telemetry.getLiveStats(); gameFeel.update(dt, remaining, live.score);
    clearBoard(ctx, palette, CW, CH); drawFusionAnchors(ctx, palette); game.draw?.(ctx, palette, api); drawBonusOrbs(); gameFeel.draw(ctx, palette); drawTimeBar(ctx, palette, remaining / roundSec, CW); drawFeedback();
    if (rawNow - lastHudUpdateRaw >= 150) {
      lastHudUpdateRaw = rawNow;
      if (hudTime) hudTime.textContent = `${Math.ceil(remaining)} s`;
      if (hudScore) hudScore.textContent = isPlGame && typeof game.getPlHudLabel === 'function' ? game.getPlHudLabel() : (isPlGame ? `Próby: ${live.attempts}` : `Pkt: ${live.score}`);
      if (hudAcc) hudAcc.textContent = `${live.accuracyPct}%`;
      if (hudLocks) hudLocks.textContent = renderLocksStr(live.attempts);
      gameFeel.updateHud(live.score);
    }
    if (remaining <= 0) finishRound();
  }

  function cleanup() {
    if (destroyed) return; destroyed = true; stopHaptics(); releaseWakeAndBrightness(); touchPad.destroy();
    if (stopVictoryConfetti) { stopVictoryConfetti(); stopVictoryConfetti = null; }
    if (rafId !== null) window.cancelAnimationFrame(rafId); destroyVisGuard();
    stage.removeEventListener('contextmenu', onContextMenu); stage.removeEventListener('touchstart', onTouchBlock); stage.removeEventListener('touchmove', onTouchBlock);
    stage.removeEventListener('pointerdown', onPointerDown); stage.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', onPointerUp); window.removeEventListener('pointercancel', onPointerUp);
    window.removeEventListener('mousemove', onMouseMove); window.removeEventListener('keydown', onKeyDown); window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('resize', onStageResize); window.removeEventListener('orientationchange', onStageResize);
    try { if (document.fullscreenElement === stage && document.exitFullscreen) document.exitFullscreen().catch(() => {}); window.screen?.orientation?.lock?.('landscape')?.catch?.(() => {}); } catch { /* ok */ }
    stage.parentNode?.removeChild(stage); if (activeEngineDestroy === cleanup) activeEngineDestroy = null;
  }

  activeEngineDestroy = cleanup; updateCursorVisibility(); onStageResize(); rafId = window.requestAnimationFrame(tick);
}