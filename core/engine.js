/**
 * Królestwo Leny — Główny Silnik Gier 60fps (v9.08: Tutoriale Gestów, Joystick & Modyfikatory Poz. 6–10)
 * Krok 8B | 100% klinicznie czyste Canvas 2D | ZERO dźwięku | ZERO banera Fullscreen | 9 gier PL sterylnych
 */

import {
  clamp, getActiveProfile, loadDeviceCalibration, loadParentConfig,
  loadPetState, savePetState, loadSessions, saveSession, updateSession,
  loadUiState, getPlBestThreshold, recordCompletedRoundProgress,
  recordFamilyCupResult, DROP_SHARDS_NEEDED
} from './storage.js';
import {
  CW, CH, computePalette, computeSizeMult, getLevelProfile, getMasterModifier,
  getEstimatedDistanceCm, clearBoard, drawFusionAnchors, drawTimeBar,
  drawFusionTarget, drawCircle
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
import { openStarDropModal } from './drops.js';

let activeEngineDestroy = null;

const GAME_STORIES = Object.freeze({
  catcher: 'Pomóż Mruczkowi złapać spadające gwiazdy na kolację!',
  starflight: 'Leć rakietą przez kosmiczne bramy prosto do gwiazdek!',
  snake: 'Poprowadź magicznego węża po zaczarowane owoce!',
  jumper: 'Wskakuj po chmurkach coraz wyżej razem z pupilem!',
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
  fishing: 'Złów dla Mruczka najsmaczniejsze zielone rybki!',
  juggling: 'Żongluj spadającymi gwiazdkami jak prawdziwa mistrzyni!',
  maze: 'Przeprowadź kulkę światła przez tajemniczy labirynt!',
  tetris: 'Układaj kolorowe klocki w równe rzędy!',
  bridge: 'Zbuduj idealnie długi most nad przepaścią!',
  keylock: 'Dopasuj każdy klucz do jego zaczarowanego zamka!',
  constellations: 'Połącz gwiazdy na niebie w błyszczące konstelacje!',
  tictactoe: 'Ułóż linię kółek i przechytrz strażnika planszy!',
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

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function formatPlMetric(metricName, value) {
  if (!Number.isFinite(Number(value))) return '—';
  const v = Number(value);
  if (metricName === 'vernierMm') return `${v.toFixed(1)} mm`;
  if (metricName === 'spacingRatio') return `${v.toFixed(2)}×`;
  return `${Math.round(v)}%`;
}

function plMetricTitle(metricName) {
  if (metricName === 'vernierMm') return 'Przesunięcie Vernier';
  if (metricName === 'spacingRatio') return 'Najciaśniejszy odstęp';
  if (metricName === 'flankerContrastPct') return 'Próg kontrastu (Flankery)';
  if (metricName === 'huntContrastPct') return 'Próg kontrastu (Landolt C)';
  if (metricName === 'coherencePct') return 'Próg spójności ruchu';
  return 'Próg kontrastu (Gabor)';
}

function renderLocksStr(attempts) {
  const open = Math.min(5, Math.floor(Math.max(0, attempts) / 4));
  return '🔓'.repeat(open) + '🔒'.repeat(5 - open);
}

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
    .kl-eng-gf { padding:2px 8px; border-radius:999px; font-size:0.7rem; font-weight:900; white-space:nowrap; letter-spacing:0.2px; }
    .kl-eng-gf-best { background:rgba(255,255,255,.1); border:1px solid rgba(255,224,71,.42); color:#ffe680; }
    .kl-eng-gf-rush { background:rgba(245,158,11,.24); border:1px solid #fbbf24; color:#fde68a; }
    .kl-eng-gf-rec { background:rgba(34,197,94,.26); border:1px solid #4ade80; color:#bbf7d2; }
    .kl-eng-hbtn { appearance:none; border:1px solid rgba(255,255,255,.25); background:rgba(24,30,48,.92); color:#f0f0f0; border-radius:10px; padding:6px 10px; font-size:0.8rem; font-weight:700; cursor:pointer; touch-action:manipulation; white-space:nowrap; }
    .kl-eng-hbtn-ico { padding:5px 8px; font-size:0.9rem; line-height:1.1; }
    .kl-eng-canvas-shell { width:100%; height:100%; padding:52px 18px 18px; box-sizing:border-box; display:flex; align-items:center; justify-content:center; }
    #kl-game-canvas { display:block; max-width:100%; max-height:100%; width:auto; height:auto; aspect-ratio:820 / 520; border-radius:8px; }
    .kl-eng-overlay { position:absolute; inset:0; z-index:10; background:rgba(6,10,22,.88); backdrop-filter:blur(8px); display:flex; align-items:center; justify-content:center; padding:12px; touch-action:manipulation; cursor:default; overflow:hidden; }
    .kl-eng-overlay.hidden { display:none; }
    .kl-eng-confetti { position:absolute; inset:0; width:100%; height:100%; pointer-events:none; z-index:0; }
    .kl-eng-card { position:relative; z-index:1; width:100%; max-width:580px; max-height:94vh; max-height:94dvh; overflow-y:auto; box-sizing:border-box; background:linear-gradient(155deg,rgba(22,31,58,.96),rgba(12,18,36,.98)); border:2px solid rgba(246,206,114,.52); border-radius:22px; padding:16px 18px; text-align:center; box-shadow:0 22px 54px rgba(0,0,0,.6); }
    .kl-eng-card h2 { margin:0 0 4px; font-size:1.22rem; color:#ffe39d; }
    .kl-eng-card p { margin:0 0 8px; font-size:0.88rem; color:#ccd7f2; line-height:1.4; }
    .kl-eng-stars { font-size:1.9rem; letter-spacing:6px; margin:4px 0 6px; line-height:1.1; }
    .kl-eng-grid { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:7px; margin:9px 0; }
    .kl-eng-kpi { background:rgba(10,16,34,.78); border:1px solid rgba(246,206,114,.22); border-radius:11px; padding:7px 5px; }
    .kl-eng-kpi-k { font-size:0.7rem; color:#aebce0; }
    .kl-eng-kpi-v { font-size:0.96rem; font-weight:800; color:#ffe5a3; margin-top:2px; }
    .kl-eng-rewards { display:flex; justify-content:center; flex-wrap:wrap; gap:7px; margin:8px 0; }
    .kl-eng-pill { padding:4px 10px; border-radius:999px; background:rgba(246,206,114,.16); border:1px solid rgba(246,206,114,.45); color:#ffe7ac; font-size:0.8rem; font-weight:800; }
    .kl-eng-pill-hot { background:rgba(34,197,94,.22); border-color:#4ade80; color:#bbf7d2; }
    .kl-eng-faces { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:6px; margin:6px 0 10px; }
    .kl-eng-face { appearance:none; border:1.5px solid rgba(255,255,255,.2); background:rgba(16,24,48,.88); color:#eef3ff; border-radius:11px; padding:7px 4px; font-size:0.78rem; font-weight:700; cursor:pointer; touch-action:manipulation; }
    .kl-eng-face.active { background:linear-gradient(180deg,rgba(243,196,95,.28),rgba(204,145,41,.34)); border-color:#ffd978; color:#fff3cf; }
    .kl-eng-actions { display:flex; justify-content:center; flex-wrap:wrap; gap:8px; margin-top:10px; }
    .kl-eng-btn { appearance:none; border:1.5px solid rgba(246,206,114,.45); background:linear-gradient(180deg,rgba(54,74,128,.92),rgba(30,44,82,.96)); color:#fff8e7; font-weight:800; font-size:0.88rem; padding:9px 14px; border-radius:13px; cursor:pointer; touch-action:manipulation; }
    .kl-eng-btn-gold { background:linear-gradient(180deg,#f3c45f,#cc9129); color:#1c1304; border-color:#ffeaad; }
    .kl-eng-btn-drop { width:100%; background:linear-gradient(135deg,#9f46c9,#f59e0b); color:#fff; border-color:#fff0bd; font-size:0.96rem; padding:10px 16px; box-shadow:0 8px 22px rgba(176,72,168,.38); }
    .kl-eng-btn-drop:disabled { opacity:.7; cursor:default; }
    .kl-eng-btn-danger { background:linear-gradient(180deg,rgba(164,44,58,.92),rgba(112,26,38,.96)); border-color:rgba(255,148,158,.5); }
    .kl-eng-badge-test { display:inline-block; margin-bottom:6px; padding:3px 10px; border-radius:999px; background:rgba(212,112,46,.24); border:1px solid rgba(255,179,97,.6); color:#ffdfb8; font-size:0.78rem; font-weight:800; }
    .kl-eng-note { background:rgba(130,195,255,.12); border:1px solid rgba(130,195,255,.34); border-radius:11px; padding:6px 10px; font-size:0.8rem; color:#d7e8ff; margin:6px 0; }
    .kl-eng-ease { background:rgba(104,224,158,.12); border:1px solid rgba(104,224,158,.38); border-radius:11px; padding:6px 10px; font-size:0.8rem; color:#caf9dc; margin:6px 0; font-weight:700; }
    .kl-eng-pou { background:rgba(98,212,154,.12); border:1px solid rgba(98,212,154,.36); border-radius:11px; padding:6px 10px; font-size:0.79rem; color:#baf5d0; margin:5px 0 8px; font-weight:700; }
    .kl-eng-duel { display:grid; grid-template-columns:1fr 1fr; gap:10px; margin:10px 0; }
    .kl-eng-duel-box { background:rgba(10,16,34,.82); border:1.5px solid rgba(246,206,114,.32); border-radius:14px; padding:10px 8px; }
    .kl-eng-duel-box.win { border-color:#68e09e; background:linear-gradient(160deg,rgba(24,62,48,.75),rgba(12,18,36,.94)); }
    @media (max-width: 520px) { .kl-eng-grid { grid-template-columns:repeat(2,1fr); } .kl-eng-faces { grid-template-columns:repeat(2,1fr); } }
  `;
}

export function stopActiveGameSession() {
  if (typeof activeEngineDestroy === 'function') { const fn = activeEngineDestroy; activeEngineDestroy = null; fn(); }
}

export function launchGameSession(options = {}) {
  const {
    game, level = 1, durationSec = null, therapyMode = 'dichoptic',
    versusParent = false, duelRole = 'lena', lenaDuelResult = null,
    onExit = null, onSessionSaved = null, onCloudSyncNeeded = null, onConfigChanged = null, onSwitchMode = null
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
  startStage({ game, level: Math.round(clamp(level, 1, 10, 1)), durationSec: versusParent ? 30 : durationSec, therapyMode: mode, versusParent, duelRole, lenaDuelResult, onExit, onSessionSaved, onCloudSyncNeeded, onConfigChanged, onSwitchMode });
}

function shouldOfferAutoEase(gameId, therapyMode, level, currentAcc) {
  if (level <= 1) return false;
  if (currentAcc < 55) return true;
  if (currentAcc < 60) {
    const prev = loadSessions().find((s) => s && s.gameId === gameId && (s.therapyMode || 'dichoptic') === therapyMode && Number(s.level) === level);
    return Boolean(prev && Number(prev.accuracyPct) < 60);
  }
  return false;
}

function startStage({ game, level, durationSec, therapyMode, versusParent, duelRole, lenaDuelResult, onExit, onSessionSaved, onCloudSyncNeeded, onConfigChanged, onSwitchMode }) {
  stopActiveGameSession(); ensureEngineStyles();
  const parentCfg = loadParentConfig(); const deviceCal = loadDeviceCalibration(); const profile = getActiveProfile();
  const isParentDuelTurn = versusParent && duelRole === 'parent';
  const visualMode = isParentDuelTurn ? 'patch' : therapyMode;
  const isPatchVisual = visualMode === 'patch'; const isPlGame = Boolean(game.isPlGame);
  const scoringMode = game.scoringMode === 'staircase' ? 'staircase' : 'standard';
  const deviceType = detectDeviceType(null); const distCm = getEstimatedDistanceCm(deviceType === 'Dotyk');
  const petBefore = loadPetState();
  const starKey = (therapyMode === 'patch' && !isPlGame) ? `${game.id}__patch` : game.id;
  const prevBestScore = Number(petBefore.bestScores?.[starKey]?.score) || 0;
  const plSeedThreshold = isPlGame && game.plKey ? getPlBestThreshold(petBefore, game.plKey, deviceType) : null;
  const roundSec = Math.round(clamp(durationSec || game.defaultDurationSec || parentCfg.roundDurationSec || 45, 15, 120, 45));
  const masterMod = (!isPlGame && !isParentDuelTurn && !versusParent) ? getMasterModifier(level) : null;

  const palette = computePalette(profile, {
    level, rightEyeContrast: parentCfg.rightEyeContrast, scaleTargetContrast: parentCfg.scaleTargetContrast,
    allowRoleRotation: parentCfg.allowRoleRotation, rolesSwapped: parentCfg.rolesSwapped,
    previewMode: isPatchVisual ? 'patch' : 'anaglyph', therapyMode: visualMode, patchBg: game.preferredBg || 'dark', gamma: deviceCal.gamma
  });

  const turnTag = versusParent ? (isParentDuelTurn ? '🧑 Tura Rodzica • ' : '👧 Tura Leny • ') : '';
  const hapticsOn = isHapticsEnabled();
  const storyHook = GAME_STORIES[game.id] || 'Powodzenia w kolejnej magicznej przygodzie!';

  const stage = document.createElement('div');
  stage.id = 'game-stage'; stage.style.background = palette.bg;
  stage.innerHTML = `
    <div class="kl-eng-hud">
      <div class="kl-eng-hud-left">
        <span class="kl-eng-title">${turnTag}${therapyMode === 'patch' && !versusParent ? '🩹 ' : ''}${escapeHtml(game.icon || '🎮')} ${escapeHtml(game.name || 'Gra')} • Poz. ${level}${masterMod ? '👑' : ''}</span>
        ${isPlGame ? `<span class="kl-eng-locks" id="kl-hud-locks">${renderLocksStr(0)}</span>` : '<span class="kl-eng-gf hidden" id="kl-hud-gf"></span>'}
        ${(parentCfg.testMode || isParentDuelTurn) ? '<span class="kl-eng-stat" style="color:#ffd27d;">[TEST]</span>' : ''}
      </div>
      <div class="kl-eng-hud-right">
        <span class="kl-eng-stat" id="kl-hud-time">${roundSec} s</span>
        <span class="kl-eng-stat" id="kl-hud-score">${isPlGame ? 'Próby: 0' : 'Pkt: 0'}</span>
        <span class="kl-eng-stat" id="kl-hud-acc">0%</span>
        <button type="button" class="kl-eng-hbtn kl-eng-hbtn-ico" id="kl-hud-haptics" aria-label="Wibracje" aria-pressed="${String(hapticsOn)}">${hapticsOn ? '📳' : '📴'}</button>
        <button type="button" class="kl-eng-hbtn" id="kl-hud-pause">⏸ Pauza</button>
      </div>
    </div>
    <div class="kl-eng-canvas-shell"><canvas id="kl-game-canvas" width="${CW}" height="${CH}"></canvas></div>
    <div class="kl-eng-overlay hidden" id="kl-eng-overlay"></div>`;
  document.body.appendChild(stage);
  try { window.screen?.orientation?.lock?.('landscape')?.catch?.(() => {}); } catch { /* ok */ }

  const canvas = stage.querySelector('#kl-game-canvas'); const ctx = canvas.getContext('2d');
  const overlay = stage.querySelector('#kl-eng-overlay');
  const hudTime = stage.querySelector('#kl-hud-time'); const hudScore = stage.querySelector('#kl-hud-score');
  const hudAcc = stage.querySelector('#kl-hud-acc'); const hudLocks = stage.querySelector('#kl-hud-locks');
  const hudGf = stage.querySelector('#kl-hud-gf'); const hudHaptics = stage.querySelector('#kl-hud-haptics');

  let sizeMult = 1;
  const telemetry = createRoundTelemetry({
    gameId: game.id, gameName: game.name, paceGroup: game.paceGroup || 'reflex', level, durationSec: roundSec,
    therapyMode, scoringMode, isPlGame, plKey: game.plKey || null, plChoicesCount: game.plChoicesCount || 4,
    plSeedThreshold, selfCheckPassed: true, pxPerMm: deviceCal.pxPerMm, gamma: deviceCal.gamma, distCm,
    rightEyeContrast: palette.rightEyeContrastPct, targetContrastPct: palette.targetContrastPct,
    profileName: profile.name, bgMode: palette.bgMode, rolesSwapped: palette.rolesSwapped
  });

  const gameFeel = createGameFeel({
    isPlGame, isParentDuelTurn, versusParent, bestScore: prevBestScore, roundSec, CW, CH, hudBadgeEl: hudGf,
    onNewRecord: () => hapticRecord(), onRushStart: () => hapticFusion()
  });

  // Bonusowe obiekty Fali Fuzji dla Poziomów 6–10 (wyłącznie w grach akcji!)
  const bonusOrbs = [];
  let nextOrbTimer = masterMod ? 4.5 : 9999;

  function updateBonusOrbs(dt, tSec) {
    if (!masterMod) return;
    nextOrbTimer -= dt;
    if (nextOrbTimer <= 0 && bonusOrbs.length < 3) {
      nextOrbTimer = masterMod.intervalSec;
      for (let i = 0; i < masterMod.count; i += 1) {
        const fromLeft = (i % 2 === 0) ? Math.random() < 0.5 : !bonusOrbs.length;
        const baseY = 120 + Math.random() * 240;
        bonusOrbs.push({
          x: fromLeft ? -36 - i * 48 : CW + 36 + i * 48, baseY, y: baseY,
          vx: (fromLeft ? 1 : -1) * masterMod.speed,
          r: Math.round(clamp(26 * sizeMult, 22, 34, 26)),
          phase: tSec + i * 1.9
        });
      }
    }
    for (let i = bonusOrbs.length - 1; i >= 0; i -= 1) {
      const o = bonusOrbs[i];
      o.x += o.vx * dt;
      o.y = clamp(o.baseY + Math.sin(tSec * 2.8 + o.phase) * masterMod.wobbleAmp, 74, CH - 54, o.baseY);
      if ((o.vx > 0 && o.x > CW + 60) || (o.vx < 0 && o.x < -60)) bonusOrbs.splice(i, 1);
    }
  }

  function drawBonusOrbs() {
    if (!masterMod || !bonusOrbs.length) return;
    for (let i = 0; i < bonusOrbs.length; i += 1) {
      const o = bonusOrbs[i];
      drawFusionTarget(ctx, o.x, o.y, o.r, palette, 'star');
    }
  }

  function tryHitBonusOrb(px, py) {
    if (!masterMod || !bonusOrbs.length) return false;
    for (let i = bonusOrbs.length - 1; i >= 0; i -= 1) {
      const o = bonusOrbs[i];
      if (Math.hypot(px - o.x, py - o.y) <= o.r + 16) {
        bonusOrbs.splice(i, 1);
        api.hit({ x: o.x, y: o.y, points: masterMod.bonusPts, isFusion: true });
        return true;
      }
    }
    return false;
  }

  let state = 'countdown'; let stateBeforeInterrupt = 'countdown';
  let countdownSec = (isPlGame || isParentDuelTurn) ? 3 : 5;
  let effNow = 0; let elapsedSec = 0; let lastFrameRaw = performance.now(); let lastHudUpdateRaw = 0;
  let rafId = null; let confettiRafId = null; let roundFinishedLock = false; let destroyed = false; let cloudSyncTimerId = null;
  let flashKind = null; let flashUntilEff = 0; let lastActX = CW / 2; let lastActY = CH / 2;

  const input = { mode: 'mouse', px: CW / 2, py: CH / 2, down: false, k: { left: false, right: false, up: false, down: false, space: false } };

  const touchPad = mountTouchPad(stage, {
    gameId: game.id, isPlGame, input,
    onActivity: (m) => { if (state === 'playing') telemetry.recordAction(performance.now(), m); }
  });

  const api = {
    CW, CH, level, levelProfile: getLevelProfile(level), sizeMult: 1,
    therapyMode: visualMode, pxPerMm: deviceCal.pxPerMm, gamma: deviceCal.gamma, distCm, deviceType, plSeedThreshold,
    now: 0, t0: 0, elapsed: 0, remaining: roundSec, durationSec: roundSec, progress: 0, input,
    hit(arg) {
      if (state !== 'playing') return;
      touchPad.dismissTutorial();
      const before = telemetry.getLiveStats();
      const opts = typeof arg === 'number' ? { points: arg } : (arg && typeof arg === 'object' ? { ...arg } : { points: 1 });
      const rem = Math.max(0, roundSec - elapsedSec);
      const gf = gameFeel.onHit({ x: opts.x ?? input.px ?? lastActX, y: opts.y ?? input.py ?? lastActY, points: opts.points ?? 1, isFusion: Boolean(opts.isFusion), remainingSec: rem });
      if (!isPlGame) opts.points = gf.boostedPoints;
      opts.elapsedRatio = roundSec > 0 ? clamp(elapsedSec / roundSec, 0, 1, 0) : 0;
      telemetry.recordHit(opts);
      const after = telemetry.getLiveStats();
      const unlockedLock = isPlGame && after.attempts <= 20 && Math.floor(after.attempts / 4) > Math.floor(before.attempts / 4);
      if (opts.isFusion || unlockedLock) hapticFusion();
      else if (gf.combo >= 5) hapticCombo(gf.combo);
      else hapticHit();
    },
    miss(arg) {
      if (state !== 'playing') return;
      gameFeel.onMiss();
      const before = telemetry.getLiveStats();
      const opts = arg && typeof arg === 'object' ? { ...arg } : {};
      opts.elapsedRatio = roundSec > 0 ? clamp(elapsedSec / roundSec, 0, 1, 0) : 0;
      telemetry.recordMiss(opts);
      if (isPlGame) {
        const after = telemetry.getLiveStats();
        if (after.attempts <= 20 && Math.floor(after.attempts / 4) > Math.floor(before.attempts / 4)) hapticFusion();
      }
    },
    col(arg) { if (state === 'playing') telemetry.recordCollision(arg && typeof arg === 'object' ? arg : {}); },
    rt(ms) { if (state === 'playing') telemetry.recordReaction(ms); },
    flash(kind = 'hit') { flashKind = kind; flashUntilEff = effNow + (isPlGame ? 180 : 140); },
    markActive(modeHint) { if (state === 'playing') telemetry.recordAction(performance.now(), modeHint || input.mode); }
  };

  function refreshSizeMult() { const rect = canvas.getBoundingClientRect(); sizeMult = computeSizeMult(deviceCal.pxPerMm, rect.width || CW); api.sizeMult = sizeMult; }
  refreshSizeMult();
  try { game.init?.(api); } catch (err) { cleanup(); onExit?.({ error: err?.message || 'Błąd inicjalizacji gry.' }); return; }

  const updateCursorVisibility = () => { stage.classList.toggle('kl-hide-cursor', (state === 'playing' || state === 'countdown') && input.mode !== 'touch' && !isPlGame); };
  function mapClientToCanvas(clientX, clientY, pType) {
    const rect = canvas.getBoundingClientRect(); if (!rect.width || !rect.height) return { x: CW / 2, y: CH / 2 };
    let x = ((clientX - rect.left) / rect.width) * CW; let y = ((clientY - rect.top) / rect.height) * CH;
    if (pType === 'touch' && game.controls === 'xy') y -= 34;
    return { x: clamp(x, 0, CW, CW / 2), y: clamp(y, 0, CH, CH / 2) };
  }

  function startSummaryConfetti(confettiCanvas) {
    if (!confettiCanvas) return;
    if (confettiRafId !== null) { window.cancelAnimationFrame(confettiRafId); confettiRafId = null; }
    const cctx = confettiCanvas.getContext('2d'); if (!cctx) return;
    const w = Math.max(300, Math.round(overlay.clientWidth || window.innerWidth || 640));
    const h = Math.max(240, Math.round(overlay.clientHeight || window.innerHeight || 480));
    confettiCanvas.width = w; confettiCanvas.height = h;
    const colors = ['#ffd978', '#68e09e', '#78c6ff', '#ff8cb8', '#c7a2ff'];
    const parts = Array.from({ length: 56 }, (_, idx) => ({
      x: (w * ((idx + 0.5) / 56)) + (Math.random() - 0.5) * 28, y: -15 - Math.random() * 140,
      vx: (Math.random() - 0.5) * 90, vy: 110 + Math.random() * 150, rot: Math.random() * Math.PI * 2, vrot: (Math.random() - 0.5) * 8,
      w: 6 + Math.random() * 6, h: 4 + Math.random() * 5, color: colors[idx % colors.length], life: 2.8 + Math.random() * 1.1
    }));
    let prev = performance.now();
    const step = (nowMs) => {
      if (destroyed || !confettiCanvas.isConnected) { confettiRafId = null; return; }
      const dt = Math.min(0.04, Math.max(0, (nowMs - prev) / 1000)); prev = nowMs;
      cctx.clearRect(0, 0, w, h); let alive = 0;
      for (let i = 0; i < parts.length; i += 1) {
        const p = parts[i]; p.life -= dt; if (p.life <= 0 || p.y > h + 20) continue; alive += 1;
        p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 85 * dt; p.rot += p.vrot * dt;
        cctx.save(); cctx.globalAlpha = clamp(p.life / 0.8, 0, 0.88, 0.88);
        cctx.translate(p.x, p.y); cctx.rotate(p.rot); cctx.fillStyle = p.color; cctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); cctx.restore();
      }
      if (alive > 0) confettiRafId = window.requestAnimationFrame(step); else confettiRafId = null;
    };
    confettiRafId = window.requestAnimationFrame(step);
  }

  function showPauseOverlay(reasonText = '') {
    touchPad.resetJoystick();
    overlay.classList.remove('hidden');
    overlay.innerHTML = `<div class="kl-eng-card"><h2>⏸️ Gra wstrzymana</h2><p>${escapeHtml(reasonText || 'Oczy mogą na chwilę odetchnąć.')}</p><div class="kl-eng-actions"><button type="button" class="kl-eng-btn kl-eng-btn-gold" id="kl-btn-resume">▶ Wznów grę</button><button type="button" class="kl-eng-btn kl-eng-btn-danger" id="kl-btn-abort">✖ Przerwij rundę</button></div></div>`;
    overlay.querySelector('#kl-btn-resume')?.addEventListener('click', resumeGame);
    overlay.querySelector('#kl-btn-abort')?.addEventListener('click', abortAndExit);
  }
  function pauseGame(reasonText = '') {
    if (state === 'finished' || state === 'paused') return;
    stopHaptics(); stateBeforeInterrupt = state; state = 'paused';
    telemetry.pause(performance.now()); updateCursorVisibility(); showPauseOverlay(reasonText);
  }
  function resumeGame() {
    if (state !== 'paused') return;
    overlay.classList.add('hidden'); overlay.innerHTML = '';
    state = stateBeforeInterrupt; lastFrameRaw = performance.now();
    telemetry.resume(lastFrameRaw); updateCursorVisibility();
  }
  function onStageResize() { refreshSizeMult(); try { window.screen?.orientation?.lock?.('landscape')?.catch?.(() => {}); } catch { /* ok */ } }
  function abortAndExit() { stopHaptics(); telemetry.markAborted(); cleanup(); onExit?.({ aborted: true }); }
  function triggerCloudSync(sessionId, immediate = false) {
    if (typeof onCloudSyncNeeded !== 'function') return;
    if (cloudSyncTimerId !== null) { window.clearTimeout(cloudSyncTimerId); cloudSyncTimerId = null; }
    if (immediate) onCloudSyncNeeded(sessionId);
    else cloudSyncTimerId = window.setTimeout(() => { cloudSyncTimerId = null; onCloudSyncNeeded(sessionId); }, 3500);
  }

  function finishRound() {
    if (roundFinishedLock) return;
    roundFinishedLock = true; state = 'finished'; touchPad.resetJoystick(); updateCursorVisibility();
    const plMetrics = (isPlGame && typeof game.getPlMetrics === 'function') ? game.getPlMetrics() : null;
    const result = telemetry.finalize({ durationSec: roundSec, nowMs: performance.now(), plMetrics });
    const session = result.session;
    const totalAttempts = session.hits + session.misses;
    const plLocks = isPlGame ? Math.min(5, Math.floor(Math.max(0, totalAttempts) / 4)) : 0;
    const unlockedAll5Locks = Boolean(isPlGame && result.valid && totalAttempts >= 20);
    if (result.valid || isParentDuelTurn) hapticWin();

    if (isParentDuelTurn && lenaDuelResult) {
      const lenaScore = lenaDuelResult.score || 0; const parentScore = session.score || 0;
      const lenaWon = lenaScore > parentScore; const tie = lenaScore === parentScore;
      const cupPet = recordFamilyCupResult(lenaWon ? 'lena' : (tie ? 'tie' : 'parent'));
      triggerCloudSync('duel', false);
      overlay.classList.remove('hidden');
      overlay.innerHTML = `
        <canvas class="kl-eng-confetti" id="kl-eng-confetti"></canvas>
        <div class="kl-eng-card">
          <h2>${lenaWon ? '🏆 Lena Wygrała Pojedynek!' : (tie ? '🤝 Niesamowity Remis!' : '👏 Rodzic Wygrał — Rewanż?')}</h2>
          <p>Wynik tury Rodzica nie zapisuje się w statystykach Leny.</p>
          <div class="kl-eng-duel">
            <div class="kl-eng-duel-box ${lenaWon || tie ? 'win' : ''}"><div style="font-size:1.4rem;">👧</div><strong>Lena</strong><div style="font-size:1.35rem;font-weight:900;color:#ffe39d;margin-top:4px;">${lenaScore} pkt</div><div style="font-size:0.8rem;color:#c2d2f0;">Celność: ${lenaDuelResult.accuracyPct}%</div></div>
            <div class="kl-eng-duel-box ${!lenaWon || tie ? 'win' : ''}"><div style="font-size:1.4rem;">🧑</div><strong>Rodzic</strong><div style="font-size:1.35rem;font-weight:900;color:#ffe39d;margin-top:4px;">${parentScore} pkt</div><div style="font-size:0.8rem;color:#c2d2f0;">Celność: ${session.accuracyPct}%</div></div>
          </div>
          <div class="kl-eng-note">🏆 Puchar Rodziny (ten tydzień): <strong>Lena ${cupPet.familyCup.lenaWins} : ${cupPet.familyCup.parentWins} Rodzic</strong></div>
          <div class="kl-eng-actions">
            <button type="button" class="kl-eng-btn kl-eng-btn-gold" id="kl-duel-rematch">🔄 Rewanż (Tura Leny)</button>
            <button type="button" class="kl-eng-btn" id="kl-duel-exit">🐾 Wróć</button>
          </div>
        </div>`;
      startSummaryConfetti(overlay.querySelector('#kl-eng-confetti'));
      overlay.querySelector('#kl-duel-rematch')?.addEventListener('click', () => { cleanup(); launchGameSession({ game, level, durationSec, therapyMode, versusParent: true, duelRole: 'lena', onExit, onSessionSaved, onCloudSyncNeeded, onConfigChanged, onSwitchMode }); });
      overlay.querySelector('#kl-duel-exit')?.addEventListener('click', () => { cleanup(); onExit?.({ duelFinished: true }); });
      return;
    }

    const offerEase = result.valid && !isPlGame && shouldOfferAutoEase(game.id, therapyMode, level, session.accuracyPct);
    const lowAccEncourage = result.valid && session.accuracyPct < 55 && result.dataQuality !== 'low_attention';
    let reward = null; let savedLocally = false;

    if (!parentCfg.testMode && result.valid) {
      saveSession(session); savedLocally = true;
      reward = recordCompletedRoundProgress({
        gameId: game.id, gameName: game.name, level, durationSec: roundSec, therapyMode, isPlGame, plKey: game.plKey || null,
        plThresholdValue: session.plThresholdValue, deviceType: session.deviceType, dataQuality: session.dataQuality,
        hits: session.hits, fusionHits: result.fusionHits, accuracyPct: session.accuracyPct,
        starsEarned: session.starsEarned, score: session.score, maxCombo: session.maxCombo,
        medianReactionMs: session.medianReactionMs, avgReactionMs: session.avgReactionMs, plLocks
      });
      if (unlockedAll5Locks) { const p = loadPetState(); p.emeralds += 5; savePetState(p, true); reward.emeraldGain += 5; }
      onSessionSaved?.({ session, reward }); triggerCloudSync(session.id, false);
    }

    const queuedDrop = reward?.queuedDrop || null;
    let pouStatusLine = '';
    if (reward?.petState) {
      const ps = reward.petState; const parts = [];
      if (!reward.lowAttention) parts.push('💧 +1 Kropelka • 🧩 +1 Puzzel');
      if (reward.boxJustUnlocked) parts.push('🎁 Tajemnicza Skrzynia u Pupila!');
      if (ps.totalRounds % 2 === 0 && ps.dirtSpots > 0) parts.push('🫧 ma błotko!');
      else if (ps.energy < 45) parts.push('😴 ziewa — przerwa 20-20-20 (+25%⚡)');
      pouStatusLine = parts.join(' • ');
    }

    let easeBannerHtml = '';
    if (lowAccEncourage) {
      if (isPlGame) easeBannerHtml = '<div class="kl-eng-ease">🌟 Świetnie, że ćwiczysz! W tych łamigłówkach im większe wyzwanie, tym szybciej oczy się uczą.</div>';
      else if (offerEase) easeBannerHtml = `<div class="kl-eng-ease">🌟 Oczy się rozgrzewają! Każda runda je wzmacnia — możesz spróbować spokojniejszego Poziomu ${level - 1}.</div>`;
      else easeBannerHtml = '<div class="kl-eng-ease">🌟 Oczy się rozgrzewają — brawo za wytrwałość! Kolejna runda pójdzie jeszcze sprawniej.</div>';
    }

    const starsStr = session.starsEarned > 0 ? '⭐'.repeat(session.starsEarned) + '☆'.repeat(3 - session.starsEarned) : '☆☆☆';
    const unlockedNext = savedLocally && session.starsEarned >= 1 && level < 10;
    const shardPill = reward && reward.shardsGain > 0 && !queuedDrop ? `<span class="kl-eng-pill">⭐ +${reward.shardsGain} Odłamek (${reward.shardsAfter}/${DROP_SHARDS_NEEDED})</span>` : '';
    const recordPill = reward?.newScoreRecord ? '<span class="kl-eng-pill kl-eng-pill-hot">🔥 NOWY REKORD PKT!</span>' : '';
    const freezePill = reward?.streakSavedByFreeze ? '<span class="kl-eng-pill">❄️ Tarcza uratowała serię!</span>' : '';

    overlay.classList.remove('hidden');
    overlay.innerHTML = `
      ${result.valid ? '<canvas class="kl-eng-confetti" id="kl-eng-confetti"></canvas>' : ''}
      <div class="kl-eng-card">
        ${parentCfg.testMode ? '<div class="kl-eng-badge-test">🧪 Tryb Testowy Rodzica — nie zapisano</div>' : ''}
        <h2>${versusParent ? '👧 Koniec Tury Leny!' : (result.valid ? (therapyMode === 'patch' ? '🩹 Koniec rundy w taśmie!' : '🏁 Koniec rundy!') : '⏸️ Runda nieaktywna')}</h2>
        ${result.valid ? `<div class="kl-eng-stars">${starsStr}</div>` : `<p style="color:#ffd996;">${escapeHtml(result.reason)}</p>`}
        ${result.dataQuality === 'low_attention' ? '<div class="kl-eng-note">Spróbuj patrzeć spokojnie i nie śpieszyć się z klikaniem!</div>' : ''}
        ${easeBannerHtml}
        ${isPlGame && session.plThresholdValue !== null ? `<div class="kl-eng-note">🎯 <strong>${escapeHtml(plMetricTitle(session.plMetricName))}: ${escapeHtml(formatPlMetric(session.plMetricName, session.plThresholdValue))}</strong>${reward?.improvedPlThreshold ? ' • 🏆 Nowy rekord!' : ''}${unlockedAll5Locks ? '<br/>🗝️ Otwarto wszystkie 5 kłódek (+5 💎)!' : ''}</div>` : ''}
        <div class="kl-eng-grid">
          <div class="kl-eng-kpi"><div class="kl-eng-kpi-k">Skuteczność</div><div class="kl-eng-kpi-v">${session.accuracyPct}%</div></div>
          <div class="kl-eng-kpi"><div class="kl-eng-kpi-k">Traf / Pudła</div><div class="kl-eng-kpi-v">${session.hits} / ${session.misses}</div></div>
          <div class="kl-eng-kpi"><div class="kl-eng-kpi-k">Reakcja (med.)</div><div class="kl-eng-kpi-v">${session.medianReactionMs ? `${session.medianReactionMs} ms` : '—'}</div></div>
          <div class="kl-eng-kpi"><div class="kl-eng-kpi-k">Punkty</div><div class="kl-eng-kpi-v">${session.score}</div></div>
        </div>
        ${reward ? `<div class="kl-eng-rewards">${recordPill}${freezePill}<span class="kl-eng-pill">+${reward.xpGain} XP</span><span class="kl-eng-pill">+${reward.emeraldGain} 💎</span>${shardPill}${reward.leveledUp ? `<span class="kl-eng-pill">🎉 Poz. ${reward.levelAfter}!</span>` : ''}${unlockedNext ? `<span class="kl-eng-pill">🔓 Poz. ${level + 1}!</span>` : ''}</div>` : ''}
        ${queuedDrop ? '<div style="margin:6px 0;"><button type="button" class="kl-eng-btn kl-eng-btn-drop" id="kl-fin-drop">🌟 7/7 Odłamków! Otwórz 3D Gwiezdny Drop!</button></div>' : ''}
        ${pouStatusLine ? `<div class="kl-eng-pou">${escapeHtml(pouStatusLine)}</div>` : ''}
        ${savedLocally ? `<div style="font-size:0.8rem;color:#c8d5f0;font-weight:700;margin-bottom:4px;">Jak się czują Twoje oczy?</div><div class="kl-eng-faces"><button type="button" class="kl-eng-face active" data-fat="1">😄 Świeże</button><button type="button" class="kl-eng-face" data-fat="2">🙂 OK</button><button type="button" class="kl-eng-face" data-fat="4">🥱 Zmęczone</button><button type="button" class="kl-eng-face" data-fat="5">😵 Podwójne</button></div>` : ''}
        <div class="kl-eng-actions">
          ${versusParent
            ? `<button type="button" class="kl-eng-btn kl-eng-btn-gold" id="kl-duel-next">🧑 Teraz kolej Rodzica! (Podaj ekran)</button>
               <button type="button" class="kl-eng-btn" id="kl-fin-exit">🐾 Wróć</button>`
            : `${offerEase ? `<button type="button" class="kl-eng-btn" id="kl-fin-ease">🌱 Spróbuj Poz. ${level - 1}</button>` : ''}
               ${unlockedNext ? `<button type="button" class="kl-eng-btn kl-eng-btn-gold" id="kl-fin-next">🚀 Poziom ${level + 1}</button>` : ''}
               <button type="button" class="kl-eng-btn ${unlockedNext ? '' : 'kl-eng-btn-gold'}" id="kl-fin-again">🔄 Jeszcze raz</button>
               <button type="button" class="kl-eng-btn" id="kl-fin-exit">🐾 Wróć</button>`}
        </div>
      </div>`;

    if (result.valid) startSummaryConfetti(overlay.querySelector('#kl-eng-confetti'));
    const dropBtn = overlay.querySelector('#kl-fin-drop');
    dropBtn?.addEventListener('click', () => {
      hapticTap(); dropBtn.disabled = true;
      openStarDropModal({ drop: queuedDrop, glassesMode: loadUiState().glassesMode || therapyMode, onComplete: () => { dropBtn.textContent = '✅ Gwiezdny Drop otwarty!'; onConfigChanged?.(); } });
    });
    overlay.querySelectorAll('[data-fat]').forEach((btn) => btn.addEventListener('click', () => {
      hapticTap(); const f = Number(btn.dataset.fat) || 1;
      overlay.querySelectorAll('[data-fat]').forEach((b) => b.classList.toggle('active', Number(b.dataset.fat) === f));
      if (savedLocally) { updateSession(session.id, { fatigue: f, synced: false }); triggerCloudSync(session.id, true); }
    }));
    overlay.querySelector('#kl-duel-next')?.addEventListener('click', () => {
      if (savedLocally) triggerCloudSync(session.id, true); cleanup();
      launchGameSession({ game, level, durationSec, therapyMode, versusParent: true, duelRole: 'parent', lenaDuelResult: { score: session.score, accuracyPct: session.accuracyPct }, onExit, onSessionSaved, onCloudSyncNeeded, onConfigChanged, onSwitchMode });
    });
    const relaunch = (nextLvl) => { if (savedLocally) triggerCloudSync(session.id, true); cleanup(); launchGameSession({ game, level: nextLvl, durationSec, therapyMode, onExit, onSessionSaved, onCloudSyncNeeded, onConfigChanged, onSwitchMode }); };
    overlay.querySelector('#kl-fin-ease')?.addEventListener('click', () => relaunch(level - 1));
    overlay.querySelector('#kl-fin-next')?.addEventListener('click', () => relaunch(level + 1));
    overlay.querySelector('#kl-fin-again')?.addEventListener('click', () => relaunch(level));
    overlay.querySelector('#kl-fin-exit')?.addEventListener('click', () => { if (savedLocally) triggerCloudSync(session.id, true); cleanup(); onExit?.({ saved: savedLocally, session, reward }); });
  }

  const onContextMenu = (e) => e.preventDefault();
  const onTouchBlock = (e) => { if (state !== 'finished' && !e.target?.closest?.('button, .kl-eng-overlay, .kl-drp-overlay, .kl-joy-zone')) e.preventDefault(); };
  const onMouseMove = (e) => {
    if (state !== 'playing' && state !== 'countdown') return;
    input.mode = 'mouse'; const pos = mapClientToCanvas(e.clientX, e.clientY, 'mouse');
    input.px = pos.x; input.py = pos.y; updateCursorVisibility();
    if (state === 'playing' && Math.hypot(pos.x - lastActX, pos.y - lastActY) > 8) { lastActX = pos.x; lastActY = pos.y; telemetry.recordAction(performance.now(), 'mouse'); }
  };
  const onPointerDown = (e) => {
    if (state === 'finished' || e.target?.closest?.('button, .kl-eng-overlay, .kl-drp-overlay, .kl-joy-zone')) return;
    touchPad.dismissTutorial();
    const pType = e.pointerType === 'touch' ? 'touch' : 'mouse';
    input.mode = pType; input.down = true; const pos = mapClientToCanvas(e.clientX, e.clientY, pType);
    input.px = pos.x; input.py = pos.y; lastActX = pos.x; lastActY = pos.y; updateCursorVisibility();
    if (state === 'playing') {
      telemetry.recordAction(performance.now(), pType);
      if (tryHitBonusOrb(pos.x, pos.y)) return;
      game.onPointerDown?.(pos.x, pos.y, effNow, api);
    }
  };
  const onPointerMove = (e) => {
    if (e.pointerType !== 'touch' || (state !== 'playing' && state !== 'countdown')) return;
    input.mode = 'touch'; const pos = mapClientToCanvas(e.clientX, e.clientY, 'touch'); input.px = pos.x; input.py = pos.y;
    if (state === 'playing' && Math.hypot(pos.x - lastActX, pos.y - lastActY) > 8) { lastActX = pos.x; lastActY = pos.y; telemetry.recordAction(performance.now(), 'touch'); }
  };
  const onPointerUp = () => { input.down = false; };
  const onKeyDown = (e) => {
    if (e.code === 'Escape' || e.code === 'KeyP') { e.preventDefault(); if (state === 'playing' || state === 'countdown') pauseGame(); else if (state === 'paused') resumeGame(); return; }
    let mapped = false;
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') { input.k.left = true; mapped = true; }
    if (e.code === 'ArrowRight' || e.code === 'KeyD') { input.k.right = true; mapped = true; }
    if (e.code === 'ArrowUp' || e.code === 'KeyW') { input.k.up = true; mapped = true; }
    if (e.code === 'ArrowDown' || e.code === 'KeyS') { input.k.down = true; mapped = true; }
    if (e.code === 'Space') { input.k.space = true; mapped = true; }
    if (mapped) { e.preventDefault(); touchPad.dismissTutorial(); input.mode = 'keyboard'; if (state === 'playing') telemetry.recordAction(performance.now(), 'keyboard'); }
  };
  const onKeyUp = (e) => {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') input.k.left = false;
    if (e.code === 'ArrowRight' || e.code === 'KeyD') input.k.right = false;
    if (e.code === 'ArrowUp' || e.code === 'KeyW') input.k.up = false;
    if (e.code === 'ArrowDown' || e.code === 'KeyS') input.k.down = false;
    if (e.code === 'Space') input.k.space = false;
  };

  hudHaptics?.addEventListener('click', () => { const nextOn = toggleHaptics(); hudHaptics.textContent = nextOn ? '📳' : '📴'; hudHaptics.setAttribute('aria-pressed', String(nextOn)); if (nextOn) hapticTap(); });
  stage.querySelector('#kl-hud-pause')?.addEventListener('click', () => { if (state === 'playing' || state === 'countdown') pauseGame(); });
  stage.addEventListener('contextmenu', onContextMenu);
  stage.addEventListener('touchstart', onTouchBlock, { passive: false }); stage.addEventListener('touchmove', onTouchBlock, { passive: false });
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
      ctx.fillText(isParentDuelTurn ? 'Tura Rodzica — Powodzenia!' : (isPatchVisual ? 'Skup LEWE oko na punkcie pośrodku...' : 'Skup oboje oczu na gwiazdce w środku...'), CW / 2, CH / 2 + 96);
      if (!isParentDuelTurn) { ctx.fillStyle = palette.anchorStrong; ctx.font = '600 14.5px system-ui, sans-serif'; ctx.fillText(storyHook, CW / 2, CH / 2 + 126); }
      if (masterMod) { ctx.fillStyle = palette.anchorStrong; ctx.font = '800 14px system-ui, sans-serif'; ctx.fillText(`${masterMod.badge} (+${masterMod.bonusPts} pkt za gwiazdkę Fuzji!)`, CW / 2, CH / 2 + 154); }
    } finally { ctx.restore(); }
  }

  function drawFeedback() {
    if (effNow >= flashUntilEff || !flashKind) return;
    if (isPlGame) { drawCircle(ctx, CW - 34, 44, 9, flashKind === 'col' ? '#d46b5e' : '#3eb87d', null); return; }
    ctx.save();
    try { ctx.strokeStyle = flashKind === 'col' ? palette.obstacle : palette.target; ctx.lineWidth = 5; ctx.strokeRect(14, 14, CW - 28, CH - 28); }
    finally { ctx.restore(); }
  }

  function tick(rawNow) {
    if (destroyed) return;
    rafId = window.requestAnimationFrame(tick);
    const dt = Math.min(0.04, Math.max(0, (rawNow - lastFrameRaw) / 1000));
    lastFrameRaw = rawNow;
    if (state === 'paused' || state === 'finished') return;

    if (state === 'countdown') {
      countdownSec -= dt; api.now = effNow; drawCountdownScene();
      if (countdownSec <= 0) { state = 'playing'; api.t0 = effNow; api.now = effNow; telemetry.startRound(performance.now()); game.onRoundStart?.(effNow, api); updateCursorVisibility(); }
      return;
    }

    effNow += dt * 1000; elapsedSec += dt;
    const remaining = Math.max(0, roundSec - elapsedSec);
    api.now = effNow; api.elapsed = elapsedSec; api.remaining = remaining; api.progress = clamp(elapsedSec / roundSec, 0, 1, 0);

    const frozen = gameFeel.consumeHitStop(dt);
    if (!frozen) {
      game.update?.(dt, effNow, api);
      updateBonusOrbs(dt, elapsedSec);
    }

    const live = telemetry.getLiveStats();
    gameFeel.update(dt, remaining, live.score);

    clearBoard(ctx, palette, CW, CH); drawFusionAnchors(ctx, palette);
    game.draw?.(ctx, palette, api);
    drawBonusOrbs();
    gameFeel.draw(ctx, palette);
    drawTimeBar(ctx, palette, remaining / roundSec, CW); drawFeedback();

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
    if (destroyed) return;
    destroyed = true; stopHaptics(); touchPad.destroy();
    if (rafId !== null) window.cancelAnimationFrame(rafId);
    if (confettiRafId !== null) window.cancelAnimationFrame(confettiRafId);
    destroyVisGuard();
    stage.removeEventListener('contextmenu', onContextMenu);
    stage.removeEventListener('touchstart', onTouchBlock); stage.removeEventListener('touchmove', onTouchBlock);
    stage.removeEventListener('pointerdown', onPointerDown); stage.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', onPointerUp); window.removeEventListener('pointercancel', onPointerUp);
    window.removeEventListener('mousemove', onMouseMove); window.removeEventListener('keydown', onKeyDown); window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('resize', onStageResize); window.removeEventListener('orientationchange', onStageResize);
    try { if (document.fullscreenElement === stage && document.exitFullscreen) document.exitFullscreen().catch(() => {}); window.screen?.orientation?.lock?.('landscape')?.catch?.(() => {}); } catch { /* ok */ }
    stage.parentNode?.removeChild(stage);
    if (activeEngineDestroy === cleanup) activeEngineDestroy = null;
  }

  activeEngineDestroy = cleanup;
  updateCursorVisibility(); onStageResize();
  rafId = window.requestAnimationFrame(tick);
}
