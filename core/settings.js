/**
 * Królestwo Leny — Panel Ustawień Rodzica z lokalnym 4-cyfrowym PIN-em
 * Krok 1.3 | Czysty ES Module | Styl „Królestwo Leny MAX”
 *
 * Obejmuje:
 * - Blokadę 4-cyfrowym PIN-em (domyślny 1234, zmiana PIN-u, ponowne użycie jako modal)
 * - Kontrast Oka P (20..100%), skalowanie jasności L, Auto-Balans, czas rundy
 * - Dzienny limit 30 min (1800 s) + dodawanie bonusowych minut na dziś + przerwa 20-20-20
 * - Blokadę rotacji ról L/P (domyślnie WYŁ -> resetuje rolesSwapped = false)
 * - Tryb Testowy Rodzica oraz odblokowanie poziomów 1–10
 * - Eksport pełnej kopii zapasowej JSON i zastrzeżenie medyczne
 */

import {
  clamp,
  getTodayKey,
  loadParentConfig,
  saveParentConfig,
  loadPetState,
  getDailyLimitStatus,
  addBonusDailyMinutes,
  exportFullBackup
} from './storage.js';

let parentUnlocked = false;

export function isParentUnlocked() {
  return parentUnlocked;
}

export function lockParentPanel() {
  parentUnlocked = false;
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatMinSec(totalSec) {
  const s = Math.max(0, Math.floor(Number(totalSec) || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m} min ${String(r).padStart(2, '0')} s`;
}

function ensureSettingsStyles() {
  if (document.getElementById('kl-set-styles')) return;
  const style = document.createElement('style');
  style.id = 'kl-set-styles';
  style.textContent = `
    .kl-set-wrap {
      display: flex;
      flex-direction: column;
      gap: 16px;
      max-width: 920px;
      margin: 0 auto;
      padding: 6px 4px 28px;
      color: #f8f5ec;
      touch-action: manipulation;
    }
    .kl-set-card {
      background: linear-gradient(155deg, rgba(22, 31, 58, 0.88), rgba(13, 19, 38, 0.92));
      border: 1.5px solid rgba(246, 206, 114, 0.36);
      border-radius: 20px;
      padding: 18px;
      box-shadow: 0 14px 34px rgba(5, 8, 22, 0.42);
      backdrop-filter: blur(10px);
    }
    .kl-set-head {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      margin-bottom: 12px;
    }
    .kl-set-title {
      margin: 0;
      font-size: 1.18rem;
      font-weight: 800;
      color: #ffe39d;
    }
    .kl-set-sub {
      margin: 4px 0 0;
      font-size: 0.89rem;
      color: #c5d1ec;
      line-height: 1.45;
    }
    .kl-set-row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 12px 0;
      border-top: 1px solid rgba(255, 255, 255, 0.08);
    }
    .kl-set-row:first-of-type { border-top: none; padding-top: 4px; }
    .kl-set-label {
      flex: 1 1 250px;
    }
    .kl-set-label strong {
      display: block;
      font-size: 0.96rem;
      color: #fff6df;
    }
    .kl-set-label span {
      display: block;
      font-size: 0.83rem;
      color: #b7c4e4;
      margin-top: 2px;
      line-height: 1.38;
    }
    .kl-set-ctrl {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
    }
    .kl-set-range {
      width: 170px;
      accent-color: #f4c45c;
      cursor: pointer;
    }
    .kl-set-num {
      min-width: 58px;
      text-align: right;
      font-weight: 800;
      color: #ffe39d;
      font-variant-numeric: tabular-nums;
    }
    .kl-set-switch {
      position: relative;
      display: inline-flex;
      align-items: center;
      width: 54px;
      height: 30px;
      cursor: pointer;
      touch-action: manipulation;
    }
    .kl-set-switch input { opacity: 0; width: 0; height: 0; }
    .kl-set-track {
      position: absolute;
      inset: 0;
      border-radius: 999px;
      background: rgba(105, 118, 150, 0.45);
      border: 1.5px solid rgba(255, 255, 255, 0.2);
      transition: background 0.18s ease;
    }
    .kl-set-track::after {
      content: '';
      position: absolute;
      top: 3px;
      left: 3px;
      width: 21px;
      height: 21px;
      border-radius: 50%;
      background: #fff9eb;
      transition: transform 0.18s ease;
    }
    .kl-set-switch input:checked + .kl-set-track {
      background: linear-gradient(180deg, #f3c45f, #ce932a);
      border-color: #fff0be;
    }
    .kl-set-switch input:checked + .kl-set-track::after {
      transform: translateX(24px);
    }
    .kl-set-btn {
      appearance: none;
      border: 1.5px solid rgba(246, 206, 114, 0.45);
      background: linear-gradient(180deg, rgba(58, 78, 132, 0.9), rgba(33, 47, 88, 0.92));
      color: #fff9ea;
      font-weight: 700;
      font-size: 0.88rem;
      padding: 9px 14px;
      border-radius: 12px;
      cursor: pointer;
      touch-action: manipulation;
    }
    .kl-set-btn-gold {
      background: linear-gradient(180deg, #f3c45f, #cc9129);
      color: #1c1304;
      border-color: #ffeaad;
    }
    .kl-set-pill {
      padding: 7px 13px;
      border-radius: 999px;
      border: 1.5px solid rgba(255, 255, 255, 0.18);
      background: rgba(12, 18, 36, 0.72);
      color: #d5def5;
      font-size: 0.84rem;
      font-weight: 700;
      cursor: pointer;
      touch-action: manipulation;
    }
    .kl-set-pill.active {
      background: linear-gradient(180deg, #f6cc6d, #d3992e);
      color: #1b1204;
      border-color: #fff0bd;
    }
    .kl-set-bar {
      width: 100%;
      height: 11px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.1);
      overflow: hidden;
      margin: 8px 0;
    }
    .kl-set-bar-fill {
      height: 100%;
      background: linear-gradient(90deg, #62d49a, #f5c65b);
      border-radius: 999px;
    }
    .kl-set-warn {
      background: rgba(212, 112, 46, 0.16);
      border: 1px solid rgba(255, 179, 97, 0.48);
      border-radius: 14px;
      padding: 11px 14px;
      font-size: 0.86rem;
      color: #ffdfb8;
      line-height: 1.45;
    }
    .kl-set-med {
      background: rgba(12, 18, 38, 0.72);
      border: 1px solid rgba(255, 255, 255, 0.14);
      border-radius: 14px;
      padding: 12px 14px;
      font-size: 0.82rem;
      color: #b7c4e4;
      line-height: 1.45;
    }
    .kl-pin-box {
      max-width: 360px;
      margin: 12px auto;
      text-align: center;
    }
    .kl-pin-dots {
      display: flex;
      justify-content: center;
      gap: 14px;
      margin: 16px 0;
    }
    .kl-pin-dot {
      width: 18px;
      height: 18px;
      border-radius: 50%;
      border: 2px solid rgba(246, 206, 114, 0.65);
      background: rgba(10, 16, 34, 0.7);
    }
    .kl-pin-dot.filled {
      background: #f5c65b;
      box-shadow: 0 0 12px rgba(245, 198, 91, 0.55);
    }
    .kl-pin-pad {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 10px;
      margin-top: 10px;
    }
    .kl-pin-key {
      height: 52px;
      border-radius: 14px;
      border: 1.5px solid rgba(246, 206, 114, 0.35);
      background: rgba(25, 36, 68, 0.88);
      color: #fff6df;
      font-size: 1.2rem;
      font-weight: 800;
      cursor: pointer;
      touch-action: manipulation;
    }
    .kl-pin-key:active { transform: scale(0.96); }
    .kl-pin-err {
      min-height: 20px;
      color: #ff9fa8;
      font-size: 0.86rem;
      font-weight: 700;
      margin-top: 8px;
    }
    .kl-pin-modal-bg {
      position: fixed;
      inset: 0;
      z-index: 9990;
      background: rgba(6, 10, 24, 0.78);
      backdrop-filter: blur(6px);
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 16px;
    }
    .kl-set-input-pin {
      width: 110px;
      background: rgba(9, 14, 30, 0.88);
      border: 1.5px solid rgba(246, 206, 114, 0.4);
      border-radius: 10px;
      color: #fff;
      padding: 8px 10px;
      font-size: 1rem;
      text-align: center;
      letter-spacing: 4px;
    }
  `;
  document.head.appendChild(style);
}

/**
 * Pomocniczy komponent klawiatury PIN (używany zarówno w zakładce Ustawień, jak i w modalu).
 */
function mountPinPad(targetEl, { title, subtitle, showCancel = false, onSuccess, onCancel }) {
  const cfg = loadParentConfig();
  let entered = '';
  let errText = '';

  function renderPad() {
    const dots = [0, 1, 2, 3]
      .map((i) => `<span class="kl-pin-dot ${i < entered.length ? 'filled' : ''}"></span>`)
      .join('');

    targetEl.innerHTML = `
      <div class="kl-pin-box">
        <h3 class="kl-set-title">🔒 ${escapeHtml(title || 'Strefa Rodzica')}</h3>
        <p class="kl-set-sub">${escapeHtml(subtitle || 'Wpisz 4-cyfrowy PIN Rodzica (domyślny na start: 1234).')}</p>
        <div class="kl-pin-dots">${dots}</div>
        <div class="kl-pin-pad">
          ${['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', '⌫'].map((k) => `
            <button type="button" class="kl-pin-key" data-key="${k}">${k}</button>
          `).join('')}
        </div>
        <div class="kl-pin-err">${escapeHtml(errText)}</div>
        ${showCancel ? '<div style="margin-top:10px;"><button type="button" class="kl-set-btn" id="kl-pin-cancel">Anuluj</button></div>' : ''}
      </div>
    `;

    targetEl.querySelectorAll('[data-key]').forEach((btn) => {
      btn.addEventListener('click', () => handleKey(btn.dataset.key));
    });
    targetEl.querySelector('#kl-pin-cancel')?.addEventListener('click', () => {
      cleanup();
      if (typeof onCancel === 'function') onCancel();
    });
  }

  function handleKey(key) {
    errText = '';
    if (key === 'C') {
      entered = '';
      renderPad();
      return;
    }
    if (key === '⌫') {
      entered = entered.slice(0, -1);
      renderPad();
      return;
    }
    if (/^\d$/.test(key) && entered.length < 4) {
      entered += key;
      if (entered.length === 4) {
        if (entered === cfg.parentPin) {
          parentUnlocked = true;
          cleanup();
          if (typeof onSuccess === 'function') onSuccess();
          return;
        }
        errText = 'Nieprawidłowy PIN. Spróbuj ponownie.';
        entered = '';
      }
      renderPad();
    }
  }

  function onKeyDown(e) {
    if (e.key >= '0' && e.key <= '9') {
      e.preventDefault();
      handleKey(e.key);
    } else if (e.key === 'Backspace') {
      e.preventDefault();
      handleKey('⌫');
    } else if (e.key === 'Escape' && showCancel) {
      e.preventDefault();
      cleanup();
      if (typeof onCancel === 'function') onCancel();
    }
  }

  function cleanup() {
    window.removeEventListener('keydown', onKeyDown);
  }

  window.addEventListener('keydown', onKeyDown);
  renderPad();
  return cleanup;
}

/**
 * Otwiera modal proszący o 4-cyfrowy PIN Rodzica (np. do dodania czasu ponad limit 30 min).
 */
export function openPinModal({ title = 'Potwierdzenie Rodzica', subtitle = '', onSuccess, onCancel } = {}) {
  ensureSettingsStyles();
  const overlay = document.createElement('div');
  overlay.className = 'kl-pin-modal-bg';
  const card = document.createElement('div');
  card.className = 'kl-set-card';
  card.style.width = '100%';
  card.style.maxWidth = '400px';
  overlay.appendChild(card);
  document.body.appendChild(overlay);

  const close = () => {
    if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
  };

  mountPinPad(card, {
    title,
    subtitle: subtitle || 'Wpisz 4-cyfrowy PIN Rodzica.',
    showCancel: true,
    onSuccess: () => {
      close();
      if (typeof onSuccess === 'function') onSuccess();
    },
    onCancel: () => {
      close();
      if (typeof onCancel === 'function') onCancel();
    }
  });
}

/**
 * Renderuje pełny widok Ustawień Rodzica w przekazanym kontenerze.
 */
export function renderSettingsView(container, callbacks = {}) {
  if (!container) return () => {};
  ensureSettingsStyles();

  let cleanupPin = null;
  let feedbackMsg = '';

  const notifyChanged = () => {
    if (typeof callbacks.onChange === 'function') {
      callbacks.onChange(loadParentConfig());
    }
  };

  function downloadBackupJson() {
    const data = exportFullBackup();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `krolestwo-leny-kopia-${getTodayKey()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function render() {
    if (cleanupPin) {
      cleanupPin();
      cleanupPin = null;
    }

    if (!parentUnlocked) {
      container.innerHTML = `<div class="kl-set-wrap"><section class="kl-set-card" id="kl-pin-host"></section></div>`;
      const host = container.querySelector('#kl-pin-host');
      cleanupPin = mountPinPad(host, {
        title: 'Panel Ustawień Rodzica',
        subtitle: 'Wpisz 4-cyfrowy PIN, aby dostosować terapię, limit czasu i opcje bezpieczeństwa (domyślny PIN: 1234).',
        showCancel: false,
        onSuccess: () => render()
      });
      return;
    }

    const cfg = loadParentConfig();
    const pet = loadPetState();
    const daily = getDailyLimitStatus(pet, cfg);

    container.innerHTML = `
      <div class="kl-set-wrap">
        ${cfg.testMode ? `
          <div class="kl-set-warn">
            🧪 <strong>TRYB TESTOWY RODZICA JEST AKTYWNY!</strong> Wyniki rund NIE zapisują się w historii Leny,
            nie przyznają XP/gwiazdek i nie zużywają dziennego limitu 30 minut.
          </div>
        ` : ''}

        <section class="kl-set-card">
          <div class="kl-set-head">
            <div>
              <h3 class="kl-set-title">⚙️ Parametry Terapii Dichoptycznej</h3>
              <p class="kl-set-sub">Ustawienia wspólne dla profilu Leny (Oko Lewe = Zielony, Oko Prawe = Czerwony).</p>
            </div>
            <button type="button" id="kl-set-lock" class="kl-set-btn">🔒 Zablokuj panel</button>
          </div>

          <div class="kl-set-row">
            <div class="kl-set-label">
              <strong>Kontrast Oka Prawego (dominującego, filtr Czerwony)</strong>
              <span>Zakres 20%–100% (domyślnie 60%). Niższy kontrast osłabia oko dominujące i ułatwia aktywację Oka Lewego.</span>
            </div>
            <div class="kl-set-ctrl">
              <input id="kl-cfg-contrast" class="kl-set-range" type="range" min="20" max="100" step="1" value="${cfg.rightEyeContrast}" />
              <span id="kl-cfg-contrast-v" class="kl-set-num">${cfg.rightEyeContrast}%</span>
            </div>
          </div>

          <div class="kl-set-row">
            <div class="kl-set-label">
              <strong>Łagodne skalowanie jasności celów Oka Lewego (Poz. 1–10)</strong>
              <span>WŁ: Poz.1 = 100%, Poz.2 = 95%, Poz.3 = 90%, Poz.4 = 85%, Poz.5–10 = twardy próg 80%. WYŁ: stałe 100%.</span>
            </div>
            <label class="kl-set-switch">
              <input id="kl-cfg-scale-l" type="checkbox" ${cfg.scaleTargetContrast ? 'checked' : ''} />
              <span class="kl-set-track"></span>
            </label>
          </div>

          <div class="kl-set-row">
            <div class="kl-set-label">
              <strong>Auto-Balans (Staircase)</strong>
              <span>Po 3 zaliczonych rundach ≥85% (≤1 kolizja) sugeruje podniesienie kontrastu P o +3%..+5%; przy &lt;55% obniża o -5%.</span>
            </div>
            <label class="kl-set-switch">
              <input id="kl-cfg-autobal" type="checkbox" ${cfg.autoBalance ? 'checked' : ''} />
              <span class="kl-set-track"></span>
            </label>
          </div>

          <div class="kl-set-row">
            <div class="kl-set-label">
              <strong>Standardowy czas rundy</strong>
              <span>Domyślnie 45 sekund (wybrane gry logiczne mogą używać 60 s).</span>
            </div>
            <div class="kl-set-ctrl">
              ${[30, 45, 60].map((sec) => `
                <button type="button" class="kl-set-pill ${cfg.roundDurationSec === sec ? 'active' : ''}" data-round-sec="${sec}">
                  ${sec} s
                </button>
              `).join('')}
            </div>
          </div>
        </section>

        <section class="kl-set-card">
          <div class="kl-set-head">
            <div>
              <h3 class="kl-set-title">⏱️ Higiena Wzroku: Limit 30 min i Przerwa 20-20-20</h3>
              <p class="kl-set-sub">
                Dzisiaj zagrano: <strong>${formatMinSec(daily.playedSec)}</strong> z <strong>${daily.totalLimitMin} min</strong>
                (wykonane przerwy 20-20-20 dzisiaj: <strong>${pet.daily.breaksCompleted}</strong>).
              </p>
            </div>
            <button type="button" id="kl-cfg-add10" class="kl-set-btn kl-set-btn-gold">+10 min tylko na dziś</button>
          </div>

          <div class="kl-set-bar">
            <div class="kl-set-bar-fill" style="width:${daily.pct}%;"></div>
          </div>

          <div class="kl-set-row">
            <div class="kl-set-label">
              <strong>Stały dzienny limit realnej gry</strong>
              <span>Zalecany: 30 minut dziennie (1800 s). Po limicie blokują się tylko nowe rundy — Królestwo i Sklep działają dalej.</span>
            </div>
            <div class="kl-set-ctrl">
              <input id="kl-cfg-limit" class="kl-set-range" type="range" min="5" max="90" step="5" value="${cfg.dailyLimitMin}" />
              <span id="kl-cfg-limit-v" class="kl-set-num">${cfg.dailyLimitMin} min</span>
            </div>
          </div>

          <div class="kl-set-row">
            <div class="kl-set-label">
              <strong>Przerwa 20-20-20 (patrzenie w dal przez 20 s)</strong>
              <span>Pojawia się wyłącznie MIĘDZY rundami po osiągnięciu zadanego czasu gry.</span>
            </div>
            <div class="kl-set-ctrl">
              ${[180, 300, 600].map((sec) => `
                <button type="button" class="kl-set-pill ${cfg.breakIntervalSec === sec ? 'active' : ''}" data-break-sec="${sec}">
                  Co ${sec / 60} min
                </button>
              `).join('')}
            </div>
          </div>

          <div class="kl-set-row">
            <div class="kl-set-label">
              <strong>Test 4 Kształtów przed sesją (Anti-Cheating)</strong>
              <span>Sprawdza przed grą, czy Oko Lewe widzi zielony kształt wewnątrz czerwonego pierścienia.</span>
            </div>
            <label class="kl-set-switch">
              <input id="kl-cfg-4shape" type="checkbox" ${cfg.requireFourShapeTest ? 'checked' : ''} />
              <span class="kl-set-track"></span>
            </label>
          </div>
        </section>

        <section class="kl-set-card">
          <div class="kl-set-head">
            <div>
              <h3 class="kl-set-title">🛡️ Zabezpieczenia Optyczne i Tryb Rodzica</h3>
            </div>
          </div>

          <div class="kl-set-row">
            <div class="kl-set-label">
              <strong>Zezwól na rotację ról Oka Lewego / Prawego</strong>
              <span>Domyślnie ZABLOKOWANA. Wyłączenie automatycznie przywraca stały protokół (Oko Lewe = Zielony cel).</span>
            </div>
            <label class="kl-set-switch">
              <input id="kl-cfg-allow-rot" type="checkbox" ${cfg.allowRoleRotation ? 'checked' : ''} />
              <span class="kl-set-track"></span>
            </label>
          </div>

          ${cfg.allowRoleRotation ? `
            <div class="kl-set-row">
              <div class="kl-set-label">
                <strong>⚠️ Zamień role L ↔ P (aktywne tylko za zgodą optometrysty)</strong>
                <span>Zamienia kanały celu i przeszkody.</span>
              </div>
              <label class="kl-set-switch">
                <input id="kl-cfg-swapped" type="checkbox" ${cfg.rolesSwapped ? 'checked' : ''} />
                <span class="kl-set-track"></span>
              </label>
            </div>
          ` : ''}

          <div class="kl-set-row">
            <div class="kl-set-label">
              <strong>Tryb Testowy Rodzica</strong>
              <span>Pozwala testować gry bez zapisywania statystyk Leny, bez XP i bez odejmowania czasu z limitu 30 min.</span>
            </div>
            <label class="kl-set-switch">
              <input id="kl-cfg-testmode" type="checkbox" ${cfg.testMode ? 'checked' : ''} />
              <span class="kl-set-track"></span>
            </label>
          </div>

          <div class="kl-set-row">
            <div class="kl-set-label">
              <strong>Odblokuj wszystkie 10 poziomów w każdej grze</strong>
              <span>Normalnie otwarte są poziomy 1–3, a zdobycie 1⭐ otwiera kolejny poziom. Ta opcja otwiera od razu 1–10.</span>
            </div>
            <label class="kl-set-switch">
              <input id="kl-cfg-unlock-lvl" type="checkbox" ${cfg.unlockAllLevels ? 'checked' : ''} />
              <span class="kl-set-track"></span>
            </label>
          </div>
        </section>

        <section class="kl-set-card">
          <div class="kl-set-head">
            <div>
              <h3 class="kl-set-title">🔑 PIN Rodzica i Kopia Zapasowa</h3>
            </div>
          </div>

          <div class="kl-set-row">
            <div class="kl-set-label">
              <strong>Zmiana 4-cyfrowego PIN-u (lokalnie na tym urządzeniu)</strong>
              <span>Wpisz dokładnie 4 cyfry i kliknij „Zmień PIN”.</span>
            </div>
            <div class="kl-set-ctrl">
              <input id="kl-cfg-newpin" class="kl-set-input-pin" type="password" inputmode="numeric" maxlength="4" placeholder="••••" />
              <button type="button" id="kl-cfg-savepin" class="kl-set-btn">Zmień PIN</button>
            </div>
          </div>

          <div class="kl-set-row">
            <div class="kl-set-label">
              <strong>Kopia zapasowa danych (JSON)</strong>
              <span>Pobiera kalibrację, historię sesji i stan Królestwa Leny na dysk (bez PIN-u i haseł).</span>
            </div>
            <button type="button" id="kl-cfg-export" class="kl-set-btn kl-set-btn-gold">💾 Pobierz kopię JSON</button>
          </div>

          <div id="kl-set-feedback" style="min-height:20px;color:#9bf3b4;font-weight:700;font-size:0.86rem;margin-bottom:10px;">
            ${escapeHtml(feedbackMsg)}
          </div>

          <div class="kl-set-med">
            <strong>Informacja medyczna:</strong> Aplikacja „Królestwo Leny” jest narzędziem wspomagająco-edukacyjnym
            do domowego treningu wzroku i prowadzenia dziennika sesji. NIE stanowi wyrobu medycznego ani porady lekarskiej.
            Wszelkie decyzje dotyczące parametrów terapii i korekcji okularowej należy konsultować z optometrystą lub okulistą.
          </div>
        </section>
      </div>
    `;

    bindEvents();
  }

  function bindEvents() {
    const saveAndNotify = (patch, msg = '', rerender = false) => {
      saveParentConfig(patch);
      feedbackMsg = msg;
      const fb = container.querySelector('#kl-set-feedback');
      if (fb) fb.textContent = feedbackMsg;
      notifyChanged();
      if (rerender) render();
    };

    container.querySelector('#kl-set-lock')?.addEventListener('click', () => {
      lockParentPanel();
      render();
    });

    const cSlider = container.querySelector('#kl-cfg-contrast');
    cSlider?.addEventListener('input', () => {
      const val = Math.round(clamp(cSlider.value, 20, 100, 60));
      const lbl = container.querySelector('#kl-cfg-contrast-v');
      if (lbl) lbl.textContent = `${val}%`;
      saveAndNotify({ rightEyeContrast: val });
    });

    container.querySelector('#kl-cfg-scale-l')?.addEventListener('change', (e) => {
      saveAndNotify({ scaleTargetContrast: e.target.checked }, 'Zaktualizowano skalowanie jasności Oka Lewego.');
    });

    container.querySelector('#kl-cfg-autobal')?.addEventListener('change', (e) => {
      saveAndNotify({ autoBalance: e.target.checked }, 'Zaktualizowano tryb Auto-Balansu.');
    });

    container.querySelectorAll('[data-round-sec]').forEach((btn) => {
      btn.addEventListener('click', () => {
        saveAndNotify({ roundDurationSec: Number(btn.dataset.roundSec) }, 'Zmieniono domyślny czas rundy.', true);
      });
    });

    const limSlider = container.querySelector('#kl-cfg-limit');
    limSlider?.addEventListener('input', () => {
      const val = Math.round(clamp(limSlider.value, 5, 90, 30));
      const lbl = container.querySelector('#kl-cfg-limit-v');
      if (lbl) lbl.textContent = `${val} min`;
      saveAndNotify({ dailyLimitMin: val });
    });

    container.querySelector('#kl-cfg-add10')?.addEventListener('click', () => {
      addBonusDailyMinutes(10);
      feedbackMsg = 'Dodano +10 minut czasu gry wyłącznie na dzisiejszy dzień.';
      notifyChanged();
      render();
    });

    container.querySelectorAll('[data-break-sec]').forEach((btn) => {
      btn.addEventListener('click', () => {
        saveAndNotify({ breakIntervalSec: Number(btn.dataset.breakSec) }, 'Zaktualizowano interwał przerwy 20-20-20.', true);
      });
    });

    container.querySelector('#kl-cfg-4shape')?.addEventListener('change', (e) => {
      saveAndNotify({ requireFourShapeTest: e.target.checked }, 'Zaktualizowano ustawienie Testu 4 Kształtów.');
    });

    container.querySelector('#kl-cfg-allow-rot')?.addEventListener('change', (e) => {
      const allow = e.target.checked;
      saveAndNotify(
        { allowRoleRotation: allow, rolesSwapped: allow ? loadParentConfig().rolesSwapped : false },
        allow ? 'Odblokowano rotację ról L/P.' : 'Zablokowano rotację i przywrócono Oko Lewe = Zielony.',
        true
      );
    });

    container.querySelector('#kl-cfg-swapped')?.addEventListener('change', (e) => {
      saveAndNotify({ rolesSwapped: e.target.checked }, 'Zmieniono przypisanie kanałów L/P.');
    });

    container.querySelector('#kl-cfg-testmode')?.addEventListener('change', (e) => {
      saveAndNotify({ testMode: e.target.checked }, e.target.checked ? 'Włączono Tryb Testowy Rodzica.' : 'Wyłączono Tryb Testowy.', true);
    });

    container.querySelector('#kl-cfg-unlock-lvl')?.addEventListener('change', (e) => {
      saveAndNotify({ unlockAllLevels: e.target.checked }, 'Zaktualizowano odblokowanie poziomów 1–10.');
    });

    container.querySelector('#kl-cfg-savepin')?.addEventListener('click', () => {
      const inp = container.querySelector('#kl-cfg-newpin');
      const pin = String(inp?.value || '').replace(/\D/g, '');
      if (pin.length !== 4) {
        feedbackMsg = 'PIN musi składać się dokładnie z 4 cyfr.';
        const fb = container.querySelector('#kl-set-feedback');
        if (fb) fb.textContent = feedbackMsg;
        return;
      }
      saveParentConfig({ parentPin: pin });
      if (inp) inp.value = '';
      feedbackMsg = 'Zapisano nowy 4-cyfrowy PIN Rodzica.';
      const fb = container.querySelector('#kl-set-feedback');
      if (fb) fb.textContent = feedbackMsg;
    });

    container.querySelector('#kl-cfg-export')?.addEventListener('click', () => {
      downloadBackupJson();
      feedbackMsg = 'Pobrano plik kopii zapasowej JSON.';
      const fb = container.querySelector('#kl-set-feedback');
      if (fb) fb.textContent = feedbackMsg;
    });
  }

  render();

  return function destroy() {
    if (cleanupPin) {
      cleanupPin();
      cleanupPin = null;
    }
  };
}
