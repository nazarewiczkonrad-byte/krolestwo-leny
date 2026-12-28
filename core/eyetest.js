/**
 * Królestwo Leny — Cotygodniowy 20-sekundowy Mini-Test Ostrych Oczu (Tumbling E)
 * Krok 4.4a | Czysty ES Module | Optyka L-Zielony / P-Czerwony | Zero dźwięku i białych błysków
 *
 * Narzędzie edukacyjno-motywacyjne do obserwacji postępów w czasie (nie zastępuje badania u specjalisty).
 */

import {
  clamp,
  getTodayKey,
  getActiveProfile,
  loadDeviceCalibration,
  loadParentConfig,
  loadPetState,
  savePetState,
  calcLevelFromXp
} from './storage.js';
import {
  computePalette,
  clearBoard,
  drawFusionAnchors,
  drawTimeBar,
  drawCircle
} from './optics.js';
import { isCloudConfigured, syncPetState } from './cloud.js';

const DIRS = Object.freeze([
  { id: 'up',    label: '⬆️ Góra',  angle: -Math.PI / 2, keys: ['ArrowUp', 'KeyW'] },
  { id: 'right', label: '➡️ Prawo', angle: 0,            keys: ['ArrowRight', 'KeyD'] },
  { id: 'down',  label: '⬇️ Dół',   angle: Math.PI / 2,  keys: ['ArrowDown', 'KeyS'] },
  { id: 'left',  label: '⬅️ Lewo',  angle: Math.PI,      keys: ['ArrowLeft', 'KeyA'] }
]);

// 8 stopni rozmiaru w logicznych pikselach Canvas (od bardzo dużego do drobnego)
const SIZE_STEPS_PX = Object.freeze([68, 56, 46, 38, 31, 25, 20, 16]);
const TEST_DURATION_SEC = 20;
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

export function isWeeklyEyeTestDue(pet = loadPetState()) {
  const list = Array.isArray(pet?.weeklyEyeTests) ? pet.weeklyEyeTests : [];
  if (!list.length) return true;
  const last = list[list.length - 1];
  const ts = Date.parse(last?.timestamp || '') || 0;
  return (Date.now() - ts) >= WEEK_MS;
}

export function getLatestEyeTestSummary(pet = loadPetState()) {
  const list = Array.isArray(pet?.weeklyEyeTests) ? pet.weeklyEyeTests : [];
  return {
    count: list.length,
    due: isWeeklyEyeTestDue(pet),
    latest: list.length ? list[list.length - 1] : null,
    previous: list.length >= 2 ? list[list.length - 2] : null,
    history: list.slice(-6).reverse()
  };
}

function ensureEyeTestStyles() {
  if (document.getElementById('kl-et-styles')) return;
  const style = document.createElement('style');
  style.id = 'kl-et-styles';
  style.textContent = `
    .kl-et-bg { position:fixed; inset:0; z-index:9985; background:rgba(6,10,24,.9); backdrop-filter:blur(8px); display:flex; align-items:center; justify-content:center; padding:14px; touch-action:manipulation; }
    .kl-et-card { width:100%; max-width:520px; max-height:94vh; overflow-y:auto; background:linear-gradient(155deg,rgba(22,31,58,.96),rgba(12,18,36,.98)); border:1.5px solid rgba(246,206,114,.46); border-radius:22px; padding:18px; color:#f8f5ec; text-align:center; box-shadow:0 20px 50px rgba(0,0,0,.6); }
    .kl-et-title { margin:0 0 6px; font-size:1.2rem; font-weight:800; color:#ffe39d; }
    .kl-et-sub { margin:0 0 12px; font-size:0.88rem; color:#cbd7f2; line-height:1.45; }
    .kl-et-cvwrap { width:100%; max-width:380px; margin:0 auto 12px; border-radius:16px; overflow:hidden; border:2px solid rgba(246,206,114,.38); background:#060606; }
    .kl-et-cv { display:block; width:100%; height:auto; aspect-ratio:380 / 240; }
    .kl-et-pad { display:grid; grid-template-columns:repeat(3,1fr); gap:8px; max-width:320px; margin:0 auto 10px; }
    .kl-et-dir { appearance:none; border:1.5px solid rgba(246,206,114,.44); background:linear-gradient(180deg,rgba(48,66,116,.94),rgba(27,40,76,.96)); color:#fff8e7; font-weight:800; font-size:0.94rem; padding:12px 6px; border-radius:13px; cursor:pointer; touch-action:manipulation; }
    .kl-et-dir:active { transform:scale(.96); }
    .kl-et-btn { appearance:none; border:1.5px solid rgba(246,206,114,.45); background:rgba(34,48,88,.92); color:#fff9ea; font-weight:800; font-size:0.92rem; padding:10px 16px; border-radius:13px; cursor:pointer; touch-action:manipulation; }
    .kl-et-btn-gold { background:linear-gradient(180deg,#f5c965,#cd9228); color:#1b1204; border-color:#ffeaad; }
    .kl-et-kpis { display:grid; grid-template-columns:repeat(3,1fr); gap:8px; margin:12px 0; }
    .kl-et-kpi { background:rgba(10,16,34,.8); border:1px solid rgba(246,206,114,.24); border-radius:12px; padding:9px 6px; }
    .kl-et-kpi-k { font-size:0.72rem; color:#aebce0; }
    .kl-et-kpi-v { font-size:1.05rem; font-weight:900; color:#ffe5a3; margin-top:2px; }
    .kl-et-med { font-size:0.78rem; color:#a9b8dc; margin-top:10px; line-height:1.4; }
  `;
  document.head.appendChild(style);
}

/**
 * Rysuje czysty, optometryczny symbol „E” (siatka 5×5) w kanale Oka Lewego.
 */
function drawTumblingE(ctx, cx, cy, sizePx, angleRad, fillColor) {
  const u = Math.max(2.5, sizePx / 5);
  ctx.save();
  try {
    ctx.translate(cx, cy);
    ctx.rotate(angleRad);
    ctx.fillStyle = fillColor;
    // Pionowy grzbiet po lewej
    ctx.fillRect(-2.5 * u, -2.5 * u, u, 5 * u);
    // 3 ząbki w prawo
    ctx.fillRect(-2.5 * u, -2.5 * u, 5 * u, u);
    ctx.fillRect(-2.5 * u, -0.5 * u, 4.3 * u, u);
    ctx.fillRect(-2.5 * u, 1.5 * u, 5 * u, u);
  } finally {
    ctx.restore();
  }
}

/**
 * Otwiera 20-sekundowy Mini-Test Ostrych Oczu w okularach L-Zielony / P-Czerwony.
 */
export function openWeeklyEyeTestModal({ onComplete, onClose } = {}) {
  ensureEyeTestStyles();
  const overlay = document.createElement('div');
  overlay.className = 'kl-et-bg';
  document.body.appendChild(overlay);

  const prof = getActiveProfile();
  const cal = loadDeviceCalibration();
  const cfg = loadParentConfig();
  const palette = computePalette(prof, {
    level: 1,
    rightEyeContrast: cfg.rightEyeContrast,
    scaleTargetContrast: false,
    allowRoleRotation: cfg.allowRoleRotation,
    rolesSwapped: cfg.rolesSwapped,
    previewMode: 'anaglyph'
  });

  let phase = 'intro'; // 'intro' | 'running' | 'done'
  let stepIdx = 0;     // 0..7 (im wyższy indeks, tym mniejsze E)
  let bestStepReached = 0;
  let currentDir = DIRS[0];
  let trialStartMs = 0;
  let correct = 0;
  let total = 0;
  const rts = [];
  let startRawMs = 0;
  let rafId = null;
  let destroyed = false;

  const pickNextDir = (prevId) => {
    const pool = DIRS.filter((d) => d.id !== prevId);
    return pool[Math.floor(Math.random() * pool.length)];
  };

  function cleanup() {
    if (destroyed) return;
    destroyed = true;
    if (rafId !== null) window.cancelAnimationFrame(rafId);
    window.removeEventListener('keydown', onKeyDown);
    if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
  }

  function renderIntro() {
    overlay.innerHTML = `
      <div class="kl-et-card" role="dialog" aria-modal="true" aria-label="Mini-Test Ostrych Oczu">
        <h3 class="kl-et-title">👁️ 20-sekundowy Mini-Test Ostrych Oczu</h3>
        <p class="kl-et-sub">
          Załóż okulary korekcyjne i anaglifowe (<strong>L-Zielony / P-Czerwony</strong>).<br/>
          W środku kółka zobaczysz zielony „widelec” (literkę <strong>E</strong>).
          Wskaż jak najszybciej, <strong>w którą stronę patrzą jego 3 ząbki</strong> (Góra, Dół, Lewo lub Prawo)!
        </p>
        ${cfg.testMode ? '<p style="color:#ffd27d;font-weight:700;font-size:0.84rem;">🧪 Aktywny Tryb Testowy — wynik nie zapisze się w profilu Leny.</p>' : ''}
        <div style="display:flex;justify-content:center;gap:10px;flex-wrap:wrap;margin-top:14px;">
          <button type="button" class="kl-et-btn kl-et-btn-gold" id="kl-et-start">▶ Start (20 sekund)</button>
          <button type="button" class="kl-et-btn" id="kl-et-cancel">Wróć</button>
        </div>
        <div class="kl-et-med">
          Domowy wskaźnik postępów treningu — nie zastępuje badania ostrości wzroku u optometrysty ani okulisty.
        </div>
      </div>`;
    overlay.querySelector('#kl-et-start')?.addEventListener('click', startTest);
    overlay.querySelector('#kl-et-cancel')?.addEventListener('click', () => { cleanup(); onClose?.(); });
  }

  function startTest() {
    phase = 'running';
    stepIdx = 0;
    bestStepReached = 0;
    correct = 0;
    total = 0;
    rts.length = 0;
    currentDir = pickNextDir(null);
    startRawMs = performance.now();
    trialStartMs = startRawMs;

    overlay.innerHTML = `
      <div class="kl-et-card" role="dialog" aria-modal="true">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
          <strong style="color:#ffe39d;">👁️ Którędy patrzą ząbki?</strong>
          <strong id="kl-et-timer" style="color:#9bf3b4;font-variant-numeric:tabular-nums;">20 s</strong>
        </div>
        <div class="kl-et-cvwrap">
          <canvas id="kl-et-cv" class="kl-et-cv" width="380" height="240"></canvas>
        </div>
        <div class="kl-et-pad">
          <div></div>
          <button type="button" class="kl-et-dir" data-dir="up">⬆️ Góra</button>
          <div></div>
          <button type="button" class="kl-et-dir" data-dir="left">⬅️ Lewo</button>
          <button type="button" class="kl-et-dir" data-dir="down">⬇️ Dół</button>
          <button type="button" class="kl-et-dir" data-dir="right">➡️ Prawo</button>
        </div>
        <div style="font-size:0.78rem;color:#aebce0;" id="kl-et-stat">Trafienia: 0 • Strzałki lub przyciski</div>
        <div style="margin-top:8px;">
          <button type="button" class="kl-et-btn" id="kl-et-abort" style="padding:6px 12px;font-size:0.82rem;">Przerwij</button>
        </div>
      </div>`;

    overlay.querySelectorAll('[data-dir]').forEach((b) => b.addEventListener('click', () => handleAnswer(b.dataset.dir)));
    overlay.querySelector('#kl-et-abort')?.addEventListener('click', () => { cleanup(); onClose?.(); });
    rafId = window.requestAnimationFrame(loop);
  }

  function handleAnswer(dirId) {
    if (phase !== 'running') return;
    const now = performance.now();
    total += 1;
    if (dirId === currentDir.id) {
      correct += 1;
      const rt = Math.round(now - trialStartMs);
      if (rt >= 120 && rt <= 10000) rts.push(rt);
      bestStepReached = Math.max(bestStepReached, stepIdx);
      stepIdx = Math.min(SIZE_STEPS_PX.length - 1, stepIdx + 1);
    } else {
      stepIdx = Math.max(0, stepIdx - 1);
    }
    currentDir = pickNextDir(currentDir.id);
    trialStartMs = now;
    const stEl = overlay.querySelector('#kl-et-stat');
    if (stEl) stEl.textContent = `Trafienia: ${correct} / ${total} • Poziom ostrości: ${stepIdx + 1}/8`;
  }

  function onKeyDown(e) {
    if (phase !== 'running') return;
    const found = DIRS.find((d) => d.keys.includes(e.code));
    if (found) {
      e.preventDefault();
      handleAnswer(found.id);
    }
  }
  window.addEventListener('keydown', onKeyDown);

  function loop(now) {
    if (destroyed || phase !== 'running') return;
    const elapsed = (now - startRawMs) / 1000;
    const remaining = Math.max(0, TEST_DURATION_SEC - elapsed);

    const timerEl = overlay.querySelector('#kl-et-timer');
    if (timerEl) timerEl.textContent = `${Math.ceil(remaining)} s`;

    const cv = overlay.querySelector('#kl-et-cv');
    const ctx = cv?.getContext('2d');
    if (ctx) {
      clearBoard(ctx, palette, 380, 240);
      drawFusionAnchors(ctx, palette, { w: 380, h: 240 });
      drawTimeBar(ctx, palette, remaining / TEST_DURATION_SEC, 380);
      drawCircle(ctx, 190, 126, 74, null, palette.obstacle, 7);
      drawTumblingE(ctx, 190, 126, SIZE_STEPS_PX[stepIdx], currentDir.angle, palette.target);
    }

    if (remaining <= 0) {
      finishTest();
      return;
    }
    rafId = window.requestAnimationFrame(loop);
  }

  function finishTest() {
    phase = 'done';
    const cv = overlay.querySelector('#kl-et-cv');
    const dispW = cv?.getBoundingClientRect().width || 380;
    const pxScale = dispW / 380;
    const smallestPxCss = SIZE_STEPS_PX[bestStepReached] * pxScale;
    const minMm = Number(clamp(smallestPxCss / Math.max(2, cal.pxPerMm), 1.5, 40, 8).toFixed(1));
    const avgRtMs = rts.length ? Math.round(rts.reduce((a, b) => a + b, 0) / rts.length) : null;
    const acc = total > 0 ? Math.round((correct / total) * 100) : 0;
    const score = Math.round(clamp((bestStepReached + 1) * 10 + Math.min(20, Math.round(acc * 0.2)), 10, 100, 10));

    let rewardText = '';
    const petBefore = loadPetState();
    const prevList = Array.isArray(petBefore.weeklyEyeTests) ? petBefore.weeklyEyeTests : [];
    const prevEntry = prevList.length ? prevList[prevList.length - 1] : null;

    if (!cfg.testMode && total >= 3) {
      const wasDue = isWeeklyEyeTestDue(petBefore);
      const xpGain = wasDue ? 40 : 10;
      const gemGain = wasDue ? 30 : 5;
      petBefore.weeklyEyeTests.push({
        date: getTodayKey(),
        timestamp: new Date().toISOString(),
        score,
        minMm,
        correct,
        total,
        avgRtMs,
        rightEyeContrast: cfg.rightEyeContrast,
        pxPerMm: cal.pxPerMm
      });
      petBefore.xp += xpGain;
      petBefore.level = calcLevelFromXp(petBefore.xp);
      petBefore.emeralds += gemGain;
      savePetState(petBefore, true);
      if (isCloudConfigured()) syncPetState().catch(() => {});
      rewardText = wasDue
        ? `🎉 Cotygodniowy bonus: +${xpGain} XP i +${gemGain} 💎!`
        : `✨ Świetny trening dodatkowy: +${xpGain} XP i +${gemGain} 💎!`;
    } else if (cfg.testMode) {
      rewardText = '🧪 Tryb Testowy — wynik nie został zapisany.';
    } else {
      rewardText = 'Za mało odpowiedzi (<3) — wynik nie został zapisany.';
    }

    const compareNote = prevEntry
      ? `Poprzedni test (${prevEntry.date}): najmniejszy symbol <strong>${prevEntry.minMm} mm</strong> → dziś: <strong>${minMm} mm</strong>.`
      : 'To Twój pierwszy zapisany punkt odniesienia! Za tydzień sprawdzimy postęp.';

    overlay.innerHTML = `
      <div class="kl-et-card" role="dialog" aria-modal="true">
        <h3 class="kl-et-title">✨ Wynik Mini-Testu Ostrych Oczu</h3>
        <p class="kl-et-sub">${compareNote}</p>
        <div class="kl-et-kpis">
          <div class="kl-et-kpi"><div class="kl-et-kpi-k">Najmniejszy cel</div><div class="kl-et-kpi-v">${minMm} mm</div></div>
          <div class="kl-et-kpi"><div class="kl-et-kpi-k">Trafienia</div><div class="kl-et-kpi-v">${correct} / ${total}</div></div>
          <div class="kl-et-kpi"><div class="kl-et-kpi-k">Wskaźnik</div><div class="kl-et-kpi-v">${score} / 100</div></div>
        </div>
        <div style="font-size:0.9rem;font-weight:800;color:#9bf3b4;margin-bottom:12px;">${escapeHtml(rewardText)}</div>
        <div style="display:flex;justify-content:center;gap:10px;flex-wrap:wrap;">
          <button type="button" class="kl-et-btn kl-et-btn-gold" id="kl-et-finish">🏰 Wróć do Królestwa</button>
        </div>
        <div class="kl-et-med">Pamiętaj: domowy test ma charakter edukacyjno-zabawowy i nie zastępuje badania wzroku u specjalisty.</div>
      </div>`;

    overlay.querySelector('#kl-et-finish')?.addEventListener('click', () => {
      cleanup();
      onComplete?.({ score, minMm, correct, total });
    });
  }

  renderIntro();
}
