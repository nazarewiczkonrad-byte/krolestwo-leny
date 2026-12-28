/**
 * Królestwo Leny — Moduł Bezpieczeństwa Oczu i Higieny Terapii
 * Krok 1.4 | Czysty ES Module
 *
 * Obejmuje (Sekcje 4.2, 6, 12 planu v3.1):
 * - Test Wyboru 4 Kształtów (Anti-Cheating) z propozycją obniżenia kontrastu Oka P o 10%
 * - Przerwa 20-20-20 (20 s patrzenia w dal co 5 min gry między rundami)
 * - Kontrola dziennego limitu 30 min (1800 s) + dodawanie czasu po PIN-ie Rodzica
 * - Strażnik pauzy w tle (visibilitychange / blur / pagehide)
 * - Detekcja orientacji pionowej na smartfonie wyłącznie dla ekranu gry
 */

import {
  clamp,
  getActiveProfile,
  loadDeviceCalibration,
  loadParentConfig,
  saveParentConfig,
  loadPetState,
  getDailyLimitStatus,
  recordBreak202020,
  addBonusDailyMinutes
} from './storage.js';

import {
  computePalette,
  clearBoard,
  drawFusionAnchors,
  drawCircle,
  drawShapeByName
} from './optics.js';

import { openPinModal } from './settings.js';

const SHAPES = Object.freeze([
  { id: 'star', label: '★ Gwiazdka' },
  { id: 'square', label: '■ Kwadrat' },
  { id: 'triangle', label: '▲ Trójkąt' },
  { id: 'heart', label: '♥ Serce' }
]);

// Pamiętamy zdany Test 4 Kształtów w bieżącej sesji (wygasa po 25 min lub po zmianie kontrastu)
let lastFourShapePassTs = 0;
let lastFourShapePassContrast = null;

export function resetFourShapeSessionPass() {
  lastFourShapePassTs = 0;
  lastFourShapePassContrast = null;
}

export function hasPassedFourShapeInSession() {
  const cfg = loadParentConfig();
  if (!lastFourShapePassTs) return false;
  if (lastFourShapePassContrast !== cfg.rightEyeContrast) return false;
  return (Date.now() - lastFourShapePassTs) < 25 * 60 * 1000;
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function ensureSafetyStyles() {
  if (document.getElementById('kl-safe-styles')) return;
  const style = document.createElement('style');
  style.id = 'kl-safe-styles';
  style.textContent = `
    .kl-safe-overlay {
      position: fixed;
      inset: 0;
      z-index: 9980;
      background: rgba(6, 10, 24, 0.86);
      backdrop-filter: blur(8px);
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 16px;
      touch-action: manipulation;
    }
    .kl-safe-card {
      width: 100%;
      max-width: 540px;
      max-height: 94vh;
      overflow-y: auto;
      background: linear-gradient(155deg, rgba(22, 31, 58, 0.96), rgba(12, 18, 36, 0.98));
      border: 1.5px solid rgba(246, 206, 114, 0.44);
      border-radius: 22px;
      padding: 20px;
      color: #f8f5ec;
      box-shadow: 0 20px 50px rgba(0, 0, 0, 0.55);
      text-align: center;
    }
    .kl-safe-title {
      margin: 0 0 6px;
      font-size: 1.24rem;
      font-weight: 800;
      color: #ffe39d;
    }
    .kl-safe-text {
      margin: 0 0 14px;
      font-size: 0.92rem;
      color: #ced9f2;
      line-height: 1.48;
    }
    .kl-safe-canvas-wrap {
      width: 100%;
      max-width: 380px;
      margin: 0 auto 14px;
      border-radius: 16px;
      overflow: hidden;
      border: 2px solid rgba(246, 206, 114, 0.36);
      background: #060606;
    }
    .kl-safe-canvas {
      display: block;
      width: 100%;
      height: auto;
      aspect-ratio: 380 / 230;
    }
    .kl-safe-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 10px;
      margin-bottom: 10px;
    }
    .kl-safe-btn {
      appearance: none;
      border: 1.5px solid rgba(246, 206, 114, 0.42);
      background: linear-gradient(180deg, rgba(48, 66, 116, 0.92), rgba(27, 40, 76, 0.96));
      color: #fff8e7;
      font-weight: 800;
      font-size: 0.98rem;
      padding: 12px 14px;
      border-radius: 14px;
      cursor: pointer;
      touch-action: manipulation;
    }
    .kl-safe-btn:active { transform: scale(0.97); }
    .kl-safe-btn:disabled { opacity: 0.48; cursor: not-allowed; }
    .kl-safe-btn-gold {
      background: linear-gradient(180deg, #f3c45f, #cc9129);
      color: #1c1304;
      border-color: #ffeaad;
    }
    .kl-safe-btn-soft {
      background: rgba(15, 22, 44, 0.85);
      border-color: rgba(255, 255, 255, 0.22);
      color: #d6dff5;
      font-size: 0.9rem;
    }
    .kl-safe-msg {
      min-height: 22px;
      margin: 10px 0 8px;
      font-size: 0.9rem;
      font-weight: 700;
      color: #ffd996;
      line-height: 1.4;
    }
    .kl-safe-timer-ring {
      width: 128px;
      height: 128px;
      margin: 12px auto 14px;
      border-radius: 50%;
      border: 5px solid rgba(246, 206, 114, 0.35);
      background: radial-gradient(circle at 35% 30%, rgba(56, 94, 152, 0.45), rgba(14, 22, 46, 0.9));
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
    }
    .kl-safe-timer-num {
      font-size: 2.3rem;
      font-weight: 900;
      color: #ffe39d;
      font-variant-numeric: tabular-nums;
      line-height: 1;
    }
    .kl-safe-timer-unit {
      font-size: 0.78rem;
      color: #b7c8ec;
      margin-top: 4px;
    }
    .kl-safe-foot {
      display: flex;
      justify-content: center;
      gap: 10px;
      flex-wrap: wrap;
      margin-top: 12px;
    }
  `;
  document.head.appendChild(style);
}

function pickRandomShape(excludeId = null) {
  const pool = excludeId ? SHAPES.filter((s) => s.id !== excludeId) : SHAPES;
  return pool[Math.floor(Math.random() * pool.length)];
}

/**
 * Sprawdza kolejno wszystkie warunki bezpieczeństwa przed startem rundy:
 * 1) Tryb Testowy Rodzica -> przepuszcza bez blokad
 * 2) Dzienny limit 30 min (1800 s)
 * 3) Przerwa 20-20-20 (co 300 s realnej gry)
 * 4) Test 4 Kształtów (Anti-Cheating)
 */
export function checkPreRoundSafety() {
  const cfg = loadParentConfig();
  if (cfg.testMode) {
    return { status: 'ok', testMode: true };
  }
  const pet = loadPetState();
  const daily = getDailyLimitStatus(pet, cfg);

  if (daily.reached) {
    return { status: 'daily_limit', daily };
  }
  if (daily.needsBreak202020) {
    return { status: 'break_202020', daily };
  }
  if (cfg.requireFourShapeTest && !hasPassedFourShapeInSession()) {
    return { status: 'four_shape_test', daily };
  }
  return { status: 'ok', daily };
}

/**
 * Test Wyboru 4 Kształtów (Anti-Cheating, Sekcja 6.3):
 * Duży zielony kształt (Oko L) wewnątrz czerwonego pierścienia (Oko P).
 */
export function openFourShapeTestModal({ onPass, onCancel, onContrastLowered } = {}) {
  ensureSafetyStyles();
  const overlay = document.createElement('div');
  overlay.className = 'kl-safe-overlay';
  document.body.appendChild(overlay);

  let currentShape = pickRandomShape(null);
  let feedback = '';
  let suggestLower = false;

  const close = () => {
    if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
  };

  function drawTestCanvas(canvas) {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prof = getActiveProfile();
    const cfg = loadParentConfig();
    const col = computePalette(prof, {
      level: 1,
      rightEyeContrast: cfg.rightEyeContrast,
      scaleTargetContrast: false, // Pełna czytelność w teście startowym
      allowRoleRotation: cfg.allowRoleRotation,
      rolesSwapped: cfg.rolesSwapped,
      previewMode: 'anaglyph'
    });

    const W = 380;
    const H = 230;
    clearBoard(ctx, col, W, H);
    drawFusionAnchors(ctx, col, { w: W, h: H });

    // Zewnętrzny pierścień kanału Oka Prawego + duży (~42 px promień) kształt Oka Lewego
    drawCircle(ctx, W / 2, H / 2, 74, null, col.obstacle, 10);
    drawShapeByName(ctx, currentShape.id, W / 2, H / 2, 42, col.target, null);
  }

  function render() {
    const cfg = loadParentConfig();
    const lowerTarget = Math.max(20, cfg.rightEyeContrast - 10);
    const canLower = cfg.rightEyeContrast > 20;

    overlay.innerHTML = `
      <div class="kl-safe-card" role="dialog" aria-modal="true" aria-label="Test 4 Kształtów">
        <h3 class="kl-safe-title">👓 Szybki Test Okularów (Oboje Oczu)</h3>
        <p class="kl-safe-text">
          Załóż okulary korekcyjne i anaglifowe (L-Zielony, P-Czerwony).<br/>
          Jaki kształt widzisz <strong>w środku kółka</strong>?
        </p>

        <div class="kl-safe-canvas-wrap">
          <canvas id="kl-safe-4shape-cv" class="kl-safe-canvas" width="380" height="230"></canvas>
        </div>

        <div class="kl-safe-grid">
          ${SHAPES.map((s) => `
            <button type="button" class="kl-safe-btn" data-shape="${s.id}">${s.label}</button>
          `).join('')}
        </div>

        <button type="button" class="kl-safe-btn kl-safe-btn-soft" id="kl-safe-empty" style="width:100%;">
          ○ Widzę puste kółko
        </button>

        <div class="kl-safe-msg">${escapeHtml(feedback)}</div>

        ${suggestLower && canLower ? `
          <div style="margin-bottom:8px;">
            <button type="button" class="kl-safe-btn kl-safe-btn-gold" id="kl-safe-lower">
              📉 Obniż kontrast Oka Prawego o 10% (${cfg.rightEyeContrast}% → ${lowerTarget}%)
            </button>
          </div>
        ` : ''}

        <div class="kl-safe-foot">
          <button type="button" class="kl-safe-btn kl-safe-btn-soft" id="kl-safe-cancel">Wróć</button>
        </div>
      </div>
    `;

    drawTestCanvas(overlay.querySelector('#kl-safe-4shape-cv'));

    overlay.querySelectorAll('[data-shape]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.dataset.shape === currentShape.id) {
          lastFourShapePassTs = Date.now();
          lastFourShapePassContrast = loadParentConfig().rightEyeContrast;
          close();
          if (typeof onPass === 'function') onPass();
          return;
        }
        currentShape = pickRandomShape(currentShape.id);
        suggestLower = true;
        feedback = 'Spróbuj jeszcze raz — kształt został zmieniony. Jeśli trudno go dostrzec, obniż kontrast Oka Prawego o 10%.';
        render();
      });
    });

    overlay.querySelector('#kl-safe-empty')?.addEventListener('click', () => {
      currentShape = pickRandomShape(currentShape.id);
      suggestLower = true;
      feedback = 'Oko Lewe chwilowo odpoczywa! Sprawdź ułożenie okularów lub obniż kontrast Oka Prawego o 10%.';
      render();
    });

    overlay.querySelector('#kl-safe-lower')?.addEventListener('click', () => {
      const curr = loadParentConfig().rightEyeContrast;
      const nextVal = Math.round(clamp(curr - 10, 20, 100, 50));
      saveParentConfig({ rightEyeContrast: nextVal });
      resetFourShapeSessionPass();
      currentShape = pickRandomShape(currentShape.id);
      feedback = `Obniżono kontrast Oka Prawego do ${nextVal}%. Spróbuj teraz wskazać nowy kształt!`;
      if (typeof onContrastLowered === 'function') onContrastLowered(nextVal);
      render();
    });

    overlay.querySelector('#kl-safe-cancel')?.addEventListener('click', () => {
      close();
      if (typeof onCancel === 'function') onCancel();
    });
  }

  render();
}

/**
 * Obowiązkowa przerwa 20-20-20 (co 5 min gry między rundami — Sekcja 6.7).
 */
export function openBreak202020Modal({ onComplete, onSkipByParent } = {}) {
  ensureSafetyStyles();
  const overlay = document.createElement('div');
  overlay.className = 'kl-safe-overlay';
  document.body.appendChild(overlay);

  const TOTAL_SEC = 20;
  let remaining = TOTAL_SEC;
  let completed = false;
  let timerId = null;

  const cleanup = () => {
    if (timerId !== null) {
      window.clearInterval(timerId);
      timerId = null;
    }
    if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
  };

  function render() {
    overlay.innerHTML = `
      <div class="kl-safe-card" role="dialog" aria-modal="true" aria-label="Przerwa 20-20-20">
        <h3 class="kl-safe-title">🌿 Przerwa dla Oczu 20-20-20</h3>
        <p class="kl-safe-text">
          Świetna seria! Popatrz teraz przez <strong>20 sekund daleko przez okno</strong>
          (na odległe drzewo, chmurkę lub dach) i kilka razy spokojnie zamrugaj.
        </p>

        <div class="kl-safe-timer-ring">
          <div class="kl-safe-timer-num" id="kl-b20-num">${remaining}</div>
          <div class="kl-safe-timer-unit">${completed ? 'GOTOWE!' : 'sekund'}</div>
        </div>

        <div class="kl-safe-msg" id="kl-b20-msg">
          ${completed ? '✨ Brawo! Otrzymujesz +10 XP i +5 💎 za dbanie o oczy!' : 'Nie spiesz się — odpoczynek wzmacnia super-wzrok!'}
        </div>

        <div class="kl-safe-foot">
          <button type="button" class="kl-safe-btn kl-safe-btn-gold" id="kl-b20-done" ${completed ? '' : 'disabled'}>
            ✨ Oczy wypoczęte — gram dalej!
          </button>
          ${!completed ? `
            <button type="button" class="kl-safe-btn kl-safe-btn-soft" id="kl-b20-skip">
              🔒 Pomiń (PIN Rodzica)
            </button>
          ` : ''}
        </div>
      </div>
    `;

    overlay.querySelector('#kl-b20-done')?.addEventListener('click', () => {
      if (!completed) return;
      cleanup();
      if (typeof onComplete === 'function') onComplete();
    });

    overlay.querySelector('#kl-b20-skip')?.addEventListener('click', () => {
      openPinModal({
        title: 'Pominięcie przerwy 20-20-20',
        subtitle: 'Wpisz PIN Rodzica, aby pominąć przerwę między rundami.',
        onSuccess: () => {
          recordBreak202020();
          cleanup();
          if (typeof onSkipByParent === 'function') onSkipByParent();
          else if (typeof onComplete === 'function') onComplete();
        }
      });
    });
  }

  render();
  timerId = window.setInterval(() => {
    remaining = Math.max(0, remaining - 1);
    const numEl = overlay.querySelector('#kl-b20-num');
    if (numEl) numEl.textContent = String(remaining);
    if (remaining <= 0 && !completed) {
      completed = true;
      window.clearInterval(timerId);
      timerId = null;
      recordBreak202020();
      render();
    }
  }, 1000);
}

/**
 * Modal osiągniętego dziennego limitu gry (domyślnie 30 min = 1800 s).
 * Królestwo, Sklep i Kalibracja pozostają w pełni otwarte!
 */
export function openDailyLimitModal({ onBonusAdded, onClose } = {}) {
  ensureSafetyStyles();
  const daily = getDailyLimitStatus(loadPetState(), loadParentConfig());
  const overlay = document.createElement('div');
  overlay.className = 'kl-safe-overlay';
  document.body.appendChild(overlay);

  const close = () => {
    if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
  };

  overlay.innerHTML = `
    <div class="kl-safe-card" role="dialog" aria-modal="true" aria-label="Dzienny limit czasu gry">
      <h3 class="kl-safe-title">🌙 Dzienny trening (${daily.totalLimitMin} min) ukończony!</h3>
      <p class="kl-safe-text">
        Wspaniała robota dzisiaj! Twoje oczy wykonały pełny plan treningowy i zasługują na odpoczynek.<br/>
        Nadal możesz odwiedzać <strong>Królestwo Leny</strong>, przebierać pupila i oglądać zdobyte odznaki!
      </p>
      <div class="kl-safe-foot">
        <button type="button" class="kl-safe-btn kl-safe-btn-gold" id="kl-lim-close">🏰 Wróć do Królestwa</button>
        <button type="button" class="kl-safe-btn kl-safe-btn-soft" id="kl-lim-more">🔒 Rodzic: +10 min dziś</button>
      </div>
    </div>
  `;

  overlay.querySelector('#kl-lim-close')?.addEventListener('click', () => {
    close();
    if (typeof onClose === 'function') onClose();
  });

  overlay.querySelector('#kl-lim-more')?.addEventListener('click', () => {
    openPinModal({
      title: 'Dodatkowy czas na dziś',
      subtitle: 'Wpisz PIN Rodzica, aby dodać +10 minut treningu wyłącznie na dzisiejszy dzień.',
      onSuccess: () => {
        addBonusDailyMinutes(10);
        close();
        if (typeof onBonusAdded === 'function') onBonusAdded();
      }
    });
  });
}

/**
 * Strażnik pauzy w tle (Sekcja 12.1): natychmiast wstrzymuje rundę przy minimalizacji / zmianie okna.
 */
export function createVisibilityGuard({ onPause, onResumeHint } = {}) {
  const handleVisibility = () => {
    if (document.hidden) {
      if (typeof onPause === 'function') onPause('visibilitychange');
    } else if (typeof onResumeHint === 'function') {
      onResumeHint();
    }
  };

  const handleBlur = () => {
    if (typeof onPause === 'function') onPause('blur');
  };

  const handlePageHide = () => {
    if (typeof onPause === 'function') onPause('pagehide');
  };

  document.addEventListener('visibilitychange', handleVisibility);
  window.addEventListener('blur', handleBlur);
  window.addEventListener('pagehide', handlePageHide);

  return function destroy() {
    document.removeEventListener('visibilitychange', handleVisibility);
    window.removeEventListener('blur', handleBlur);
    window.removeEventListener('pagehide', handlePageHide);
  };
}

/**
 * Wykrywa mały ekran trzymany pionowo (używane wyłącznie w #game-stage na telefonie).
 */
export function isPortraitSmallScreen() {
  if (typeof window === 'undefined') return false;
  return window.innerWidth < window.innerHeight && window.innerWidth < 760;
}

/**
 * Zwraca informację o bieżącej kalibracji ekranu (pomocnicze dla silnika gier).
 */
export function getSafetyCalibrationSnapshot() {
  const cal = loadDeviceCalibration();
  const cfg = loadParentConfig();
  return {
    pxPerMm: cal.pxPerMm,
    rightEyeContrast: cfg.rightEyeContrast,
    testMode: cfg.testMode
  };
}
