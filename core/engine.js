/**
 * Królestwo Leny — Główny Silnik Gier Dichoptycznych 60fps
 * Krok 1.5 | Czysty ES Module | Dependency Injection (bez sztywnych importów z games/)
 *
 * Kluczowe zabezpieczenia (Sekcje 4.2, 5, 6, 12 planu v3.1):
 * - Bramka bezpieczeństwa przed startem: Limit 30 min -> Przerwa 20-20-20 -> Test 4 Kształtów
 * - Fullscreen API (najpierw render, potem synchronicznie requestFullscreen) + CSS pseudo-fullscreen
 * - Blokada gestów mobilnych (overscroll-behavior: none, touch-action: none, brak contextmenu)
 * - Dotyk na całym #game-stage + automatyczny offset palca + podpowiedź obrotu na telefonie w pionie
 * - Pętla 60fps z twardym dt <= 0.04 s, pauza przy visibilitychange/blur, ZERO innerHTML w pętli
 * - 5-sekundowe odliczanie z Gwiazdką Fuzji, ZERO dźwięku i ZERO białych błysków
 * - roundFinishedLock, walidacja AFK (15s/22s), auto-zapis lokalny + XP/gwiazdki + 4 buźki zmęczenia
 */

import {
  clamp,
  getActiveProfile,
  loadDeviceCalibration,
  loadParentConfig,
  saveSession,
  updateSession,
  recordCompletedRoundProgress
} from './storage.js';

import {
  CW,
  CH,
  computePalette,
  computeSizeMult,
  getLevelProfile,
  clearBoard,
  drawFusionAnchors,
  drawTimeBar,
  drawFusionTarget
} from './optics.js';

import { createRoundTelemetry } from './telemetry.js';

import {
  checkPreRoundSafety,
  openFourShapeTestModal,
  openBreak202020Modal,
  openDailyLimitModal,
  createVisibilityGuard,
  isPortraitSmallScreen
} from './safety.js';

let activeEngineDestroy = null;

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function ensureEngineStyles() {
  if (document.getElementById('kl-eng-styles')) return;
  const style = document.createElement('style');
  style.id = 'kl-eng-styles';
  style.textContent = `
    #game-stage {
      position: fixed;
      inset: 0;
      z-index: 9999;
      background: #060606;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      overscroll-behavior: none;
      touch-action: none;
      user-select: none;
      -webkit-user-select: none;
      -webkit-touch-callout: none;
      overflow: hidden;
      color: #f8f5ec;
      font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif;
    }
    #game-stage.kl-hide-cursor {
      cursor: none;
    }
    .kl-eng-hud {
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      height: 46px;
      padding: 6px 24px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      background: rgba(8, 10, 18, 0.78);
      border-bottom: 1px solid rgba(255, 255, 255, 0.12);
      z-index: 4;
      pointer-events: auto;
    }
    .kl-eng-hud-left, .kl-eng-hud-right {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: nowrap;
      min-width: 0;
    }
    .kl-eng-title {
      font-weight: 800;
      font-size: 0.92rem;
      color: #e6e6e6;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .kl-eng-stat {
      font-size: 0.86rem;
      font-weight: 700;
      color: #cfcfcf;
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }
    .kl-eng-hbtn {
      appearance: none;
      border: 1px solid rgba(255, 255, 255, 0.25);
      background: rgba(24, 30, 48, 0.9);
      color: #f0f0f0;
      border-radius: 10px;
      padding: 6px 12px;
      font-size: 0.84rem;
      font-weight: 700;
      cursor: pointer;
      touch-action: manipulation;
    }
    .kl-eng-canvas-shell {
      width: 100%;
      height: 100%;
      padding: 52px 24px 24px;
      box-sizing: border-box;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    #kl-game-canvas {
      display: block;
      max-width: 100%;
      max-height: 100%;
      width: auto;
      height: auto;
      aspect-ratio: 820 / 520;
      border-radius: 6px;
    }
    .kl-eng-overlay {
      position: absolute;
      inset: 0;
      z-index: 10;
      background: rgba(6, 10, 22, 0.88);
      backdrop-filter: blur(8px);
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
      touch-action: manipulation;
      cursor: default;
    }
    .kl-eng-overlay.hidden { display: none; }
    .kl-eng-card {
      width: 100%;
      max-width: 540px;
      max-height: 92vh;
      overflow-y: auto;
      background: linear-gradient(155deg, rgba(22, 31, 58, 0.96), rgba(12, 18, 36, 0.98));
      border: 1.5px solid rgba(246, 206, 114, 0.48);
      border-radius: 22px;
      padding: 22px;
      text-align: center;
      box-shadow: 0 22px 54px rgba(0, 0, 0, 0.6);
    }
    .kl-eng-card h2 {
      margin: 0 0 6px;
      font-size: 1.32rem;
      color: #ffe39d;
    }
    .kl-eng-card p {
      margin: 0 0 12px;
      font-size: 0.92rem;
      color: #ccd7f2;
      line-height: 1.45;
    }
    .kl-eng-stars {
      font-size: 2.1rem;
      letter-spacing: 6px;
      margin: 6px 0 10px;
      line-height: 1.1;
    }
    .kl-eng-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(110px, 1fr));
      gap: 8px;
      margin: 12px 0;
    }
    .kl-eng-kpi {
      background: rgba(10, 16, 34, 0.78);
      border: 1px solid rgba(246, 206, 114, 0.22);
      border-radius: 12px;
      padding: 9px 8px;
    }
    .kl-eng-kpi-k { font-size: 0.74rem; color: #aebce0; }
    .kl-eng-kpi-v { font-size: 1.02rem; font-weight: 800; color: #ffe5a3; margin-top: 2px; }
    .kl-eng-rewards {
      display: flex;
      justify-content: center;
      flex-wrap: wrap;
      gap: 8px;
      margin: 10px 0 14px;
    }
    .kl-eng-pill {
      padding: 5px 12px;
      border-radius: 999px;
      background: rgba(246, 206, 114, 0.16);
      border: 1px solid rgba(246, 206, 114, 0.45);
      color: #ffe7ac;
      font-size: 0.85rem;
      font-weight: 800;
    }
    .kl-eng-faces {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 8px;
      margin: 8px 0 14px;
    }
    .kl-eng-face {
      appearance: none;
      border: 1.5px solid rgba(255, 255, 255, 0.2);
      background: rgba(16, 24, 48, 0.88);
      color: #eef3ff;
      border-radius: 13px;
      padding: 10px 8px;
      font-size: 0.9rem;
      font-weight: 700;
      cursor: pointer;
      touch-action: manipulation;
    }
    .kl-eng-face.active {
      background: linear-gradient(180deg, rgba(243, 196, 95, 0.28), rgba(204, 145, 41, 0.34));
      border-color: #ffd978;
      color: #fff3cf;
    }
    .kl-eng-actions {
      display: flex;
      justify-content: center;
      flex-wrap: wrap;
      gap: 10px;
      margin-top: 12px;
    }
    .kl-eng-btn {
      appearance: none;
      border: 1.5px solid rgba(246, 206, 114, 0.45);
      background: linear-gradient(180deg, rgba(54, 74, 128, 0.92), rgba(30, 44, 82, 0.96));
      color: #fff8e7;
      font-weight: 800;
      font-size: 0.94rem;
      padding: 11px 16px;
      border-radius: 14px;
      cursor: pointer;
      touch-action: manipulation;
    }
    .kl-eng-btn-gold {
      background: linear-gradient(180deg, #f3c45f, #cc9129);
      color: #1c1304;
      border-color: #ffeaad;
    }
    .kl-eng-btn-danger {
      background: linear-gradient(180deg, rgba(164, 44, 58, 0.92), rgba(112, 26, 38, 0.96));
      border-color: rgba(255, 148, 158, 0.5);
    }
    .kl-eng-badge-test {
      display: inline-block;
      margin-bottom: 10px;
      padding: 5px 12px;
      border-radius: 999px;
      background: rgba(212, 112, 46, 0.24);
      border: 1px solid rgba(255, 179, 97, 0.6);
      color: #ffdfb8;
      font-size: 0.82rem;
      font-weight: 800;
    }
  `;
  document.head.appendChild(style);
}

/**
 * Zamyka ewentualną aktywną instancję silnika (gwarancja braku duplikatów).
 */
export function stopActiveGameSession() {
  if (typeof activeEngineDestroy === 'function') {
    const fn = activeEngineDestroy;
    activeEngineDestroy = null;
    fn();
  }
}

/**
 * Uruchamia sesję gry (z bramką bezpieczeństwa: limit 30 min -> przerwa 20-20-20 -> Test 4 Kształtów).
 */
export function launchGameSession(options = {}) {
  const {
    game,
    level = 1,
    durationSec = null,
    onExit = null,
    onSessionSaved = null,
    onCloudSyncNeeded = null,
    onConfigChanged = null
  } = options;

  if (!game || typeof game !== 'object' || !game.id) {
    if (typeof onExit === 'function') onExit({ error: 'Brak obiektu gry.' });
    return;
  }

  // Najpierw sprawdź bramkę bezpieczeństwa przed startem rundy
  const gate = checkPreRoundSafety();

  if (gate.status === 'daily_limit') {
    openDailyLimitModal({
      onBonusAdded: () => {
        if (typeof onConfigChanged === 'function') onConfigChanged();
        launchGameSession(options);
      },
      onClose: () => {
        if (typeof onExit === 'function') onExit({ blockedBy: 'daily_limit' });
      }
    });
    return;
  }

  if (gate.status === 'break_202020') {
    openBreak202020Modal({
      onComplete: () => {
        if (typeof onConfigChanged === 'function') onConfigChanged();
        launchGameSession(options);
      },
      onSkipByParent: () => {
        if (typeof onConfigChanged === 'function') onConfigChanged();
        launchGameSession(options);
      }
    });
    return;
  }

  if (gate.status === 'four_shape_test') {
    openFourShapeTestModal({
      onPass: () => launchGameSession(options),
      onContrastLowered: () => {
        if (typeof onConfigChanged === 'function') onConfigChanged();
      },
      onCancel: () => {
        if (typeof onExit === 'function') onExit({ cancelledTest: true });
      }
    });
    return;
  }

  startStage({
    game,
    level: Math.round(clamp(level, 1, 10, 1)),
    durationSec,
    onExit,
    onSessionSaved,
    onCloudSyncNeeded,
    onConfigChanged
  });
}

function startStage({ game, level, durationSec, onExit, onSessionSaved, onCloudSyncNeeded, onConfigChanged }) {
  stopActiveGameSession();
  ensureEngineStyles();

  const parentCfg = loadParentConfig();
  const deviceCal = loadDeviceCalibration();
  const profile = getActiveProfile();

  const roundSec = Math.round(clamp(
    durationSec || game.defaultDurationSec || parentCfg.roundDurationSec || 45,
    15,
    120,
    45
  ));

  // W trakcie samej rundy zawsze wymuszamy czysty tryb anaglifowy (nigdy maski diagnostyczne)
  const palette = computePalette(profile, {
    level,
    rightEyeContrast: parentCfg.rightEyeContrast,
    scaleTargetContrast: parentCfg.scaleTargetContrast,
    allowRoleRotation: parentCfg.allowRoleRotation,
    rolesSwapped: parentCfg.rolesSwapped,
    previewMode: 'anaglyph'
  });

  const levelProfile = getLevelProfile(level);

  // 1) NAJPIERW render #game-stage do DOM (Fullscreen Fix — Sekcja 6.4!)
  const stage = document.createElement('div');
  stage.id = 'game-stage';
  stage.style.background = palette.bg;
  stage.innerHTML = `
    <div class="kl-eng-hud">
      <div class="kl-eng-hud-left">
        <span class="kl-eng-title">${escapeHtml(game.icon || '🎮')} ${escapeHtml(game.name || 'Gra')} • Poz. ${level}</span>
        ${parentCfg.testMode ? '<span class="kl-eng-stat" style="color:#ffd27d;">[TEST]</span>' : ''}
      </div>
      <div class="kl-eng-hud-right">
        <span class="kl-eng-stat" id="kl-hud-time">${roundSec} s</span>
        <span class="kl-eng-stat" id="kl-hud-score">Pkt: 0</span>
        <span class="kl-eng-stat" id="kl-hud-acc">0%</span>
        <button type="button" class="kl-eng-hbtn" id="kl-hud-pause">⏸ Pauza</button>
      </div>
    </div>

    <div class="kl-eng-canvas-shell">
      <canvas id="kl-game-canvas" width="${CW}" height="${CH}"></canvas>
    </div>

    <div class="kl-eng-overlay hidden" id="kl-eng-overlay"></div>
  `;
  document.body.appendChild(stage);

  // 2) POTEM synchronicznie Fullscreen API z bezpiecznym fallbackiem pseudo-fullscreen CSS
  try {
    const fsReq = stage.requestFullscreen || stage.webkitRequestFullscreen;
    if (typeof fsReq === 'function') {
      const p = fsReq.call(stage);
      if (p && typeof p.catch === 'function') p.catch(() => {});
    }
    if (window.screen?.orientation?.lock) {
      window.screen.orientation.lock('landscape').catch(() => {});
    }
  } catch {
    // Pseudo-fullscreen CSS już zapewnia pełny ekran
  }

  const canvas = stage.querySelector('#kl-game-canvas');
  const ctx = canvas.getContext('2d');
  const overlay = stage.querySelector('#kl-eng-overlay');
  const hudTime = stage.querySelector('#kl-hud-time');
  const hudScore = stage.querySelector('#kl-hud-score');
  const hudAcc = stage.querySelector('#kl-hud-acc');
  const hudPauseBtn = stage.querySelector('#kl-hud-pause');

  // Wylicz bezpieczny sizeMult na podstawie realnego rozmiaru płótna i kalibracji Karty 8,5 cm
  let sizeMult = 1;
  function refreshSizeMult() {
    const rect = canvas.getBoundingClientRect();
    sizeMult = computeSizeMult(deviceCal.pxPerMm, rect.width || CW);
    api.sizeMult = sizeMult;
  }

  const telemetry = createRoundTelemetry({
    gameId: game.id,
    gameName: game.name,
    paceGroup: game.paceGroup || 'reflex',
    level,
    durationSec: roundSec,
    pxPerMm: deviceCal.pxPerMm,
    rightEyeContrast: palette.rightEyeContrastPct,
    targetContrastPct: palette.targetContrastPct,
    profileName: profile.name,
    bgMode: palette.bgMode,
    rolesSwapped: palette.rolesSwapped
  });

  // Stan pętli i wejścia
  let state = 'countdown'; // 'countdown' | 'playing' | 'paused' | 'portrait' | 'finished'
  let stateBeforeInterrupt = 'countdown';
  let countdownSec = 5;
  let effNow = 0;
  let roundStartEff = 0;
  let elapsedSec = 0;
  let lastFrameRaw = performance.now();
  let lastHudUpdateRaw = 0;
  let rafId = null;
  let roundFinishedLock = false;
  let destroyed = false;
  let cloudSyncTimerId = null;

  // Delikatny, nie-biały sygnał trafienia/kolizji (ramka w czystym kolorze kanału)
  let flashKind = null;
  let flashUntilEff = 0;

  const input = {
    mode: 'mouse',
    px: CW / 2,
    py: CH / 2,
    down: false,
    k: { left: false, right: false, up: false, down: false, space: false }
  };

  let lastActX = CW / 2;
  let lastActY = CH / 2;

  const api = {
    CW,
    CH,
    level,
    levelProfile,
    sizeMult: 1,
    now: 0,
    t0: 0,
    elapsed: 0,
    remaining: roundSec,
    durationSec: roundSec,
    progress: 0,
    input,
    hit(arg) {
      if (state !== 'playing') return;
      const opts = typeof arg === 'number'
        ? { points: arg }
        : (arg && typeof arg === 'object' ? { ...arg } : { points: 1 });
      opts.elapsedRatio = roundSec > 0 ? clamp(elapsedSec / roundSec, 0, 1, 0) : 0;
      telemetry.recordHit(opts);
    },
    miss(arg) {
      if (state !== 'playing') return;
      const opts = arg && typeof arg === 'object' ? { ...arg } : {};
      opts.elapsedRatio = roundSec > 0 ? clamp(elapsedSec / roundSec, 0, 1, 0) : 0;
      telemetry.recordMiss(opts);
    },
    col(arg) {
      if (state !== 'playing') return;
      const opts = arg && typeof arg === 'object' ? { ...arg } : {};
      telemetry.recordCollision(opts);
    },
    rt(ms) {
      if (state !== 'playing') return;
      telemetry.recordReaction(ms);
    },
    flash(kind = 'hit') {
      flashKind = kind;
      flashUntilEff = effNow + 140;
    },
    markActive(modeHint) {
      if (state === 'playing') {
        telemetry.recordAction(performance.now(), modeHint || input.mode);
      }
    }
  };

  refreshSizeMult();

  try {
    if (typeof game.init === 'function') game.init(api);
  } catch (err) {
    cleanup();
    if (typeof onExit === 'function') onExit({ error: err?.message || 'Błąd inicjalizacji gry.' });
    return;
  }

  function updateCursorVisibility() {
    const hide = (state === 'playing' || state === 'countdown') && input.mode !== 'touch';
    stage.classList.toggle('kl-hide-cursor', hide);
  }

  function mapClientToCanvas(clientX, clientY, pointerType) {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return { x: CW / 2, y: CH / 2 };
    let x = ((clientX - rect.left) / rect.width) * CW;
    let y = ((clientY - rect.top) / rect.height) * CH;
    // Offset ponad palec w trybie 'xy' na dotyku, żeby palec nie zasłaniał zielonego obiektu
    if (pointerType === 'touch' && game.controls === 'xy') {
      y -= 34;
    }
    return {
      x: clamp(x, 0, CW, CW / 2),
      y: clamp(y, 0, CH, CH / 2)
    };
  }

  function showPauseOverlay(reasonText = '') {
    overlay.classList.remove('hidden');
    overlay.innerHTML = `
      <div class="kl-eng-card">
        <h2>⏸️ Gra wstrzymana</h2>
        <p>${escapeHtml(reasonText || 'Oczy mogą na chwilę odetchnąć. Wznów, gdy będziesz gotowa.')}</p>
        <div class="kl-eng-actions">
          <button type="button" class="kl-eng-btn kl-eng-btn-gold" id="kl-btn-resume">▶ Wznów grę</button>
          <button type="button" class="kl-eng-btn kl-eng-btn-danger" id="kl-btn-abort">✖ Przerwij rundę</button>
        </div>
        <p style="margin-top:10px;font-size:0.8rem;color:#9eb0d8;">
          Przerwana runda nie zapisuje się w statystykach ani w dziennym limicie czasu.
        </p>
      </div>
    `;

    overlay.querySelector('#kl-btn-resume')?.addEventListener('click', () => resumeGame());
    overlay.querySelector('#kl-btn-abort')?.addEventListener('click', () => abortAndExit());
  }

  function showPortraitOverlay() {
    overlay.classList.remove('hidden');
    overlay.innerHTML = `
      <div class="kl-eng-card">
        <h2>📱 Obróć telefon bokiem!</h2>
        <p>Dla lepszej widoczności i szerszego pola fuzji gry działają w układzie poziomym.</p>
        <div class="kl-eng-actions">
          <button type="button" class="kl-eng-btn kl-eng-btn-danger" id="kl-btn-abort-p">✖ Wróć do menu</button>
        </div>
      </div>
    `;
    overlay.querySelector('#kl-btn-abort-p')?.addEventListener('click', () => abortAndExit());
  }

  function pauseGame(reasonText = '') {
    if (state === 'finished' || state === 'paused' || state === 'portrait') return;
    stateBeforeInterrupt = state;
    state = 'paused';
    telemetry.pause(performance.now());
    updateCursorVisibility();
    showPauseOverlay(reasonText);
  }

  function resumeGame() {
    if (state !== 'paused') return;
    if (isPortraitSmallScreen()) {
      state = 'portrait';
      showPortraitOverlay();
      return;
    }
    overlay.classList.add('hidden');
    overlay.innerHTML = '';
    state = stateBeforeInterrupt;
    lastFrameRaw = performance.now();
    telemetry.resume(lastFrameRaw);
    updateCursorVisibility();
  }

  function checkOrientation() {
    refreshSizeMult();
    if (state === 'finished') return;
    if (isPortraitSmallScreen()) {
      if (state !== 'portrait') {
        if (state !== 'paused') {
          stateBeforeInterrupt = state;
          telemetry.pause(performance.now());
        }
        state = 'portrait';
        updateCursorVisibility();
        showPortraitOverlay();
      }
    } else if (state === 'portrait') {
      state = 'paused';
      showPauseOverlay('Ekran obrócony poprawnie! Kliknij „Wznów grę”, gdy będziesz gotowa.');
    }
  }

  function abortAndExit() {
    telemetry.markAborted();
    cleanup();
    if (typeof onExit === 'function') onExit({ aborted: true });
  }

  function triggerCloudSync(sessionId, immediate = false) {
    if (typeof onCloudSyncNeeded !== 'function') return;
    if (cloudSyncTimerId !== null) {
      window.clearTimeout(cloudSyncTimerId);
      cloudSyncTimerId = null;
    }
    if (immediate) {
      onCloudSyncNeeded(sessionId);
    } else {
      cloudSyncTimerId = window.setTimeout(() => {
        cloudSyncTimerId = null;
        onCloudSyncNeeded(sessionId);
      }, 3500);
    }
  }

  function finishRound() {
    if (roundFinishedLock) return;
    roundFinishedLock = true;
    state = 'finished';
    updateCursorVisibility();

    const result = telemetry.finalize({ durationSec: roundSec, nowMs: performance.now() });
    const session = result.session;
    let selectedFatigue = 1;
    let reward = null;
    let savedLocally = false;

    if (!parentCfg.testMode && result.valid) {
      saveSession(session);
      savedLocally = true;
      reward = recordCompletedRoundProgress({
        gameId: game.id,
        level,
        durationSec: roundSec,
        hits: session.hits,
        fusionHits: result.fusionHits,
        accuracyPct: session.accuracyPct,
        starsEarned: session.starsEarned,
        score: session.score,
        maxCombo: session.maxCombo,
        medianReactionMs: session.medianReactionMs,
        avgReactionMs: session.avgReactionMs
      });

      if (typeof onSessionSaved === 'function') {
        onSessionSaved({ session, reward });
      }
      // Opóźnienie 3,5 s na ewentualne kliknięcie buźki zmęczenia przed wysyłką do chmury
      triggerCloudSync(session.id, false);
    }

    const starsStr = session.starsEarned > 0
      ? '⭐'.repeat(session.starsEarned) + '☆'.repeat(3 - session.starsEarned)
      : '☆☆☆';

    const rtLabel = session.medianReactionMs ? `${session.medianReactionMs} ms` : '—';
    const unlockedNext = savedLocally && session.starsEarned >= 1 && level < 10;

    overlay.classList.remove('hidden');
    overlay.innerHTML = `
      <div class="kl-eng-card">
        ${parentCfg.testMode ? '<div class="kl-eng-badge-test">🧪 Tryb Testowy Rodzica — wynik nie został zapisany</div>' : ''}
        <h2>${result.valid ? '🏁 Koniec rundy!' : '⏸️ Runda nieaktywna'}</h2>

        ${result.valid ? `
          <div class="kl-eng-stars" aria-label="Zdobyte gwiazdki: ${session.starsEarned} z 3">${starsStr}</div>
          <p>
            ${session.starsEarned === 3 ? 'Niesamowita celność! Mistrzowska runda!' :
              session.starsEarned === 2 ? 'Świetna robota! Oczy pięknie współpracują!' :
              session.starsEarned === 1 ? 'Brawo! Poziom zaliczony — możesz iść dalej!' :
              'Świetny wysiłek! Każda ukończona runda wzmacnia Oko Lewe (+30 XP)!'}
          </p>
        ` : `
          <p style="color:#ffd996;">${escapeHtml(result.reason)}</p>
        `}

        <div class="kl-eng-grid">
          <div class="kl-eng-kpi">
            <div class="kl-eng-kpi-k">Skuteczność</div>
            <div class="kl-eng-kpi-v">${session.accuracyPct}%</div>
          </div>
          <div class="kl-eng-kpi">
            <div class="kl-eng-kpi-k">Trafienia / Pudła</div>
            <div class="kl-eng-kpi-v">${session.hits} / ${session.misses}</div>
          </div>
          <div class="kl-eng-kpi">
            <div class="kl-eng-kpi-k">Kolizje</div>
            <div class="kl-eng-kpi-v">${session.collisions}</div>
          </div>
          <div class="kl-eng-kpi">
            <div class="kl-eng-kpi-k">Max Combo</div>
            <div class="kl-eng-kpi-v">${session.maxCombo}</div>
          </div>
          <div class="kl-eng-kpi">
            <div class="kl-eng-kpi-k">Reakcja (med.)</div>
            <div class="kl-eng-kpi-v">${rtLabel}</div>
          </div>
          <div class="kl-eng-kpi">
            <div class="kl-eng-kpi-k">Punkty</div>
            <div class="kl-eng-kpi-v">${session.score}</div>
          </div>
        </div>

        ${reward ? `
          <div class="kl-eng-rewards">
            <span class="kl-eng-pill">+${reward.xpGain} XP</span>
            <span class="kl-eng-pill">+${reward.emeraldGain} 💎</span>
            ${reward.leveledUp ? `<span class="kl-eng-pill">🎉 Awans: Poz. ${reward.levelAfter}!</span>` : ''}
            ${unlockedNext ? `<span class="kl-eng-pill">🔓 Otwarto Poz. ${level + 1}!</span>` : ''}
          </div>
        ` : ''}

        ${savedLocally ? `
          <div style="margin-top:8px;">
            <div style="font-size:0.86rem;color:#c8d5f0;font-weight:700;margin-bottom:6px;">
              Jak się teraz czują Twoje oczy? (1 kliknięcie)
            </div>
            <div class="kl-eng-faces">
              <button type="button" class="kl-eng-face active" data-fat="1">😄 Świeże</button>
              <button type="button" class="kl-eng-face" data-fat="2">🙂 OK</button>
              <button type="button" class="kl-eng-face" data-fat="4">🥱 Zmęczone</button>
              <button type="button" class="kl-eng-face" data-fat="5">😵 Podwójne</button>
            </div>
          </div>
        ` : ''}

        <div class="kl-eng-actions">
          ${unlockedNext ? `<button type="button" class="kl-eng-btn kl-eng-btn-gold" id="kl-fin-next">🚀 Poziom ${level + 1}</button>` : ''}
          <button type="button" class="kl-eng-btn ${unlockedNext ? '' : 'kl-eng-btn-gold'}" id="kl-fin-again">🔄 Graj ponownie</button>
          <button type="button" class="kl-eng-btn" id="kl-fin-exit">🏰 Wróć do menu</button>
        </div>
      </div>
    `;

    overlay.querySelectorAll('[data-fat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedFatigue = Number(btn.dataset.fat) || 1;
        overlay.querySelectorAll('[data-fat]').forEach((b) => {
          b.classList.toggle('active', Number(b.dataset.fat) === selectedFatigue);
        });
        if (savedLocally) {
          updateSession(session.id, { fatigue: selectedFatigue, synced: false });
          triggerCloudSync(session.id, true);
        }
      });
    });

    const relaunch = (nextLvl) => {
      if (savedLocally) triggerCloudSync(session.id, true);
      cleanup();
      launchGameSession({
        game,
        level: nextLvl,
        durationSec,
        onExit,
        onSessionSaved,
        onCloudSyncNeeded,
        onConfigChanged
      });
    };

    overlay.querySelector('#kl-fin-next')?.addEventListener('click', () => relaunch(level + 1));
    overlay.querySelector('#kl-fin-again')?.addEventListener('click', () => relaunch(level));
    overlay.querySelector('#kl-fin-exit')?.addEventListener('click', () => {
      if (savedLocally) triggerCloudSync(session.id, true);
      cleanup();
      if (typeof onExit === 'function') onExit({ saved: savedLocally, session, reward });
    });
  }

  // --- Obsługa zdarzeń sterowania (PC + Dotyk + Klawiatura) ---

  const onContextMenu = (e) => e.preventDefault();

  const onTouchBlock = (e) => {
    if (e.target && e.target.closest && e.target.closest('button, .kl-eng-overlay')) return;
    e.preventDefault();
  };

  const onMouseMove = (e) => {
    if (state !== 'playing' && state !== 'countdown') return;
    input.mode = 'mouse';
    const pos = mapClientToCanvas(e.clientX, e.clientY, 'mouse');
    input.px = pos.x;
    input.py = pos.y;
    updateCursorVisibility();

    if (state === 'playing' && Math.hypot(pos.x - lastActX, pos.y - lastActY) > 8) {
      lastActX = pos.x;
      lastActY = pos.y;
      telemetry.recordAction(performance.now(), 'mouse');
    }
  };

  const onPointerDown = (e) => {
    if (e.target && e.target.closest && e.target.closest('button, .kl-eng-overlay')) return;
    const pType = e.pointerType === 'touch' ? 'touch' : 'mouse';
    input.mode = pType;
    input.down = true;
    const pos = mapClientToCanvas(e.clientX, e.clientY, pType);
    input.px = pos.x;
    input.py = pos.y;
    lastActX = pos.x;
    lastActY = pos.y;
    updateCursorVisibility();

    if (state === 'playing') {
      telemetry.recordAction(performance.now(), pType);
      if (typeof game.onPointerDown === 'function') {
        game.onPointerDown(pos.x, pos.y, effNow, api);
      }
    }
  };

  const onPointerMove = (e) => {
    if (e.pointerType !== 'touch') return;
    if (state !== 'playing' && state !== 'countdown') return;
    input.mode = 'touch';
    const pos = mapClientToCanvas(e.clientX, e.clientY, 'touch');
    input.px = pos.x;
    input.py = pos.y;

    if (state === 'playing' && Math.hypot(pos.x - lastActX, pos.y - lastActY) > 8) {
      lastActX = pos.x;
      lastActY = pos.y;
      telemetry.recordAction(performance.now(), 'touch');
    }
  };

  const onPointerUp = () => {
    input.down = false;
  };

  const onKeyDown = (e) => {
    if (e.code === 'Escape' || e.code === 'KeyP') {
      e.preventDefault();
      if (state === 'playing' || state === 'countdown') pauseGame();
      else if (state === 'paused') resumeGame();
      return;
    }

    let mapped = false;
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') { input.k.left = true; mapped = true; }
    if (e.code === 'ArrowRight' || e.code === 'KeyD') { input.k.right = true; mapped = true; }
    if (e.code === 'ArrowUp' || e.code === 'KeyW') { input.k.up = true; mapped = true; }
    if (e.code === 'ArrowDown' || e.code === 'KeyS') { input.k.down = true; mapped = true; }
    if (e.code === 'Space') { input.k.space = true; mapped = true; }

    if (mapped) {
      e.preventDefault();
      input.mode = 'keyboard';
      if (state === 'playing') {
        telemetry.recordAction(performance.now(), 'keyboard');
      }
    }
  };

  const onKeyUp = (e) => {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') input.k.left = false;
    if (e.code === 'ArrowRight' || e.code === 'KeyD') input.k.right = false;
    if (e.code === 'ArrowUp' || e.code === 'KeyW') input.k.up = false;
    if (e.code === 'ArrowDown' || e.code === 'KeyS') input.k.down = false;
    if (e.code === 'Space') input.k.space = false;
  };

  hudPauseBtn?.addEventListener('click', () => {
    if (state === 'playing' || state === 'countdown') pauseGame();
  });

  stage.addEventListener('contextmenu', onContextMenu);
  stage.addEventListener('touchstart', onTouchBlock, { passive: false });
  stage.addEventListener('touchmove', onTouchBlock, { passive: false });
  stage.addEventListener('pointerdown', onPointerDown);
  stage.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);
  window.addEventListener('mousemove', onMouseMove);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('resize', checkOrientation);
  window.addEventListener('orientationchange', checkOrientation);

  const destroyVisGuard = createVisibilityGuard({
    onPause: () => {
      if (state === 'playing' || state === 'countdown') {
        pauseGame('Aplikacja została zminimalizowana lub przełączona — runda została bezpiecznie wstrzymana.');
      }
    }
  });

  function drawCountdownScene() {
    clearBoard(ctx, palette, CW, CH);
    drawFusionAnchors(ctx, palette);

    if (typeof game.drawCountdown === 'function') {
      game.drawCountdown(ctx, palette, api);
    }

    // Centralna Gwiazdka Fuzji + spokojny, neutralny licznik 5..1 (ZERO białych błysków!)
    drawFusionTarget(ctx, CW / 2, CH / 2 - 22, Math.round(44 * clamp(sizeMult, 0.85, 1.4, 1)), palette, 'star');

    const num = Math.max(1, Math.ceil(countdownSec));
    ctx.save();
    try {
      ctx.fillStyle = palette.anchorStrong;
      ctx.font = '800 44px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(num), CW / 2, CH / 2 + 64);

      ctx.fillStyle = palette.anchor;
      ctx.font = '600 17px system-ui, -apple-system, sans-serif';
      ctx.fillText('Skup oboje oczu na gwiazdce w środku...', CW / 2, CH / 2 + 112);
    } finally {
      ctx.restore();
    }
  }

  function drawChannelFeedbackFlash() {
    if (effNow >= flashUntilEff || !flashKind) return;
    const stroke = flashKind === 'col' ? palette.obstacle : palette.target;
    ctx.save();
    try {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 5;
      ctx.strokeRect(14, 14, CW - 28, CH - 28);
    } finally {
      ctx.restore();
    }
  }

  function tick(rawNow) {
    if (destroyed) return;
    rafId = window.requestAnimationFrame(tick);

    // Twardy limit kroku fizyki dt <= 0.04 s (Sekcja 12.1)
    const dt = Math.min(0.04, Math.max(0, (rawNow - lastFrameRaw) / 1000));
    lastFrameRaw = rawNow;

    if (state === 'paused' || state === 'portrait' || state === 'finished') {
      return;
    }

    if (state === 'countdown') {
      countdownSec -= dt;
      api.now = effNow;
      drawCountdownScene();

      if (countdownSec <= 0) {
        state = 'playing';
        roundStartEff = effNow;
        api.t0 = roundStartEff;
        api.now = effNow;
        telemetry.startRound(performance.now());
        if (typeof game.onRoundStart === 'function') {
          game.onRoundStart(effNow, api);
        }
        updateCursorVisibility();
      }
      return;
    }

    // Stan 'playing'
    effNow += dt * 1000;
    elapsedSec += dt;
    const remaining = Math.max(0, roundSec - elapsedSec);

    api.now = effNow;
    api.elapsed = elapsedSec;
    api.remaining = remaining;
    api.progress = clamp(elapsedSec / roundSec, 0, 1, 0);

    if (typeof game.update === 'function') {
      game.update(dt, effNow, api);
    }

    clearBoard(ctx, palette, CW, CH);
    drawFusionAnchors(ctx, palette);
    if (typeof game.draw === 'function') {
      game.draw(ctx, palette, api);
    }
    drawTimeBar(ctx, palette, remaining / roundSec, CW);
    drawChannelFeedbackFlash();

    // Lekka aktualizacja tekstowego HUD bez innerHTML (max co ~150 ms)
    if (rawNow - lastHudUpdateRaw >= 150) {
      lastHudUpdateRaw = rawNow;
      const live = telemetry.getLiveStats();
      if (hudTime) hudTime.textContent = `${Math.ceil(remaining)} s`;
      if (hudScore) hudScore.textContent = `Pkt: ${live.score}`;
      if (hudAcc) hudAcc.textContent = `${live.accuracyPct}%`;
    }

    if (remaining <= 0) {
      finishRound();
    }
  }

  function cleanup() {
    if (destroyed) return;
    destroyed = true;

    if (rafId !== null) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
    destroyVisGuard();

    stage.removeEventListener('contextmenu', onContextMenu);
    stage.removeEventListener('touchstart', onTouchBlock);
    stage.removeEventListener('touchmove', onTouchBlock);
    stage.removeEventListener('pointerdown', onPointerDown);
    stage.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', onPointerUp);
    window.removeEventListener('pointercancel', onPointerUp);
    window.removeEventListener('mousemove', onMouseMove);
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('resize', checkOrientation);
    window.removeEventListener('orientationchange', checkOrientation);

    try {
      if (document.fullscreenElement === stage && document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }
      if (window.screen?.orientation?.unlock) {
        window.screen.orientation.unlock();
      }
    } catch {
      // Ignoruj ewentualny brak wsparcia API
    }

    if (stage.parentNode) stage.parentNode.removeChild(stage);
    if (activeEngineDestroy === cleanup) activeEngineDestroy = null;
  }

  activeEngineDestroy = cleanup;
  updateCursorVisibility();
  checkOrientation();
  rafId = window.requestAnimationFrame(tick);
}
