/**
 * Królestwo Leny — Kreator Kalibracji R/G, 4 Tryby Podglądu i Karta 8,5 cm
 * Krok 1.3 | Czysty ES Module | Styl „Królestwo Leny MAX” + Czysty Canvas Optyczny
 *
 * Ważne: Cała kalibracja kolorów oraz gęstości ekranu (pxPerMm) jest zapisywana
 * WYŁĄCZNIE LOKALNIE na bieżącym urządzeniu i nigdy nie nadpisuje innych ekranów.
 */

import {
  clamp,
  DEFAULT_PROFILES,
  loadDeviceCalibration,
  saveDeviceCalibration,
  getActiveProfile,
  upsertColorProfile,
  deleteColorProfile,
  resetDeviceCalibration,
  loadParentConfig
} from './storage.js';

import {
  CW,
  CH,
  CARD_WIDTH_MM,
  computePalette,
  computePxPerMmFromCard,
  computeSizeMult,
  getTargetDiameter,
  getRecommendedDistanceCm,
  clearBoard,
  drawFusionAnchors,
  drawStar,
  drawDiamond,
  drawFusionTarget,
  drawPaddle,
  drawObstacleBlock,
  drawTriangle
} from './optics.js';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function isTouchDevice() {
  return (typeof window !== 'undefined') && (
    'ontouchstart' in window || (navigator.maxTouchPoints || 0) > 0
  );
}

function ensureCalibrationStyles() {
  if (document.getElementById('kl-cal-styles')) return;
  const style = document.createElement('style');
  style.id = 'kl-cal-styles';
  style.textContent = `
    .kl-cal-wrap {
      display: flex;
      flex-direction: column;
      gap: 16px;
      max-width: 980px;
      margin: 0 auto;
      padding: 6px 4px 28px;
      color: #f8f5ec;
      touch-action: manipulation;
    }
    .kl-cal-card {
      background: linear-gradient(155deg, rgba(22, 31, 58, 0.86), rgba(13, 19, 38, 0.90));
      border: 1.5px solid rgba(246, 206, 114, 0.36);
      border-radius: 20px;
      padding: 18px;
      box-shadow: 0 14px 34px rgba(5, 8, 22, 0.42);
      backdrop-filter: blur(10px);
    }
    .kl-cal-head {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      margin-bottom: 12px;
    }
    .kl-cal-title {
      margin: 0;
      font-size: 1.2rem;
      font-weight: 800;
      color: #ffe39d;
      letter-spacing: 0.2px;
    }
    .kl-cal-sub {
      margin: 4px 0 0;
      font-size: 0.9rem;
      color: #c8d3ee;
      line-height: 1.45;
    }
    .kl-cal-badge {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 5px 12px;
      border-radius: 999px;
      background: rgba(246, 206, 114, 0.14);
      border: 1px solid rgba(246, 206, 114, 0.42);
      color: #ffe39d;
      font-size: 0.8rem;
      font-weight: 700;
    }
    .kl-cal-row {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
      align-items: center;
    }
    .kl-cal-select, .kl-cal-input {
      background: rgba(9, 14, 30, 0.85);
      color: #fff;
      border: 1.5px solid rgba(246, 206, 114, 0.35);
      border-radius: 12px;
      padding: 9px 12px;
      font-size: 0.95rem;
      min-height: 40px;
    }
    .kl-cal-select { flex: 1 1 230px; }
    .kl-cal-input { flex: 1 1 190px; }
    .kl-cal-btn {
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
      transition: transform 0.12s ease, border-color 0.15s ease;
    }
    .kl-cal-btn:hover { border-color: #ffd978; transform: translateY(-1px); }
    .kl-cal-btn:disabled { opacity: 0.45; cursor: not-allowed; transform: none; }
    .kl-cal-btn-gold {
      background: linear-gradient(180deg, #f3c45f, #cc9129);
      color: #1c1304;
      border-color: #ffeaad;
    }
    .kl-cal-btn-danger {
      background: linear-gradient(180deg, rgba(160, 44, 58, 0.9), rgba(110, 26, 38, 0.95));
      border-color: rgba(255, 145, 155, 0.5);
    }
    .kl-cal-pills {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin: 10px 0 12px;
    }
    .kl-cal-pill {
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
    .kl-cal-pill.active {
      background: linear-gradient(180deg, #f6cc6d, #d3992e);
      color: #1b1204;
      border-color: #fff0bd;
    }
    .kl-cal-canvas-box {
      width: 100%;
      border-radius: 16px;
      overflow: hidden;
      border: 2px solid rgba(246, 206, 114, 0.4);
      background: #060606;
    }
    .kl-cal-canvas {
      display: block;
      width: 100%;
      height: auto;
      aspect-ratio: 820 / 320;
    }
    .kl-cal-legend {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
      gap: 10px;
      margin-top: 12px;
      font-size: 0.85rem;
      color: #d2dcf4;
    }
    .kl-cal-tip {
      background: rgba(10, 15, 32, 0.65);
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 12px;
      padding: 10px 12px;
      line-height: 1.4;
    }
    .kl-cal-grid2 {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
      gap: 14px;
      margin-top: 12px;
    }
    .kl-cal-panel {
      background: rgba(9, 14, 30, 0.68);
      border: 1px solid rgba(255, 255, 255, 0.12);
      border-radius: 15px;
      padding: 14px;
    }
    .kl-cal-panel h4 {
      margin: 0 0 10px;
      font-size: 0.98rem;
      color: #ffe39d;
    }
    .kl-cal-slider-row {
      display: grid;
      grid-template-columns: 112px 1fr 48px;
      align-items: center;
      gap: 10px;
      margin-bottom: 9px;
      font-size: 0.88rem;
    }
    .kl-cal-slider-row input[type="range"] {
      width: 100%;
      accent-color: #f4c45c;
      cursor: pointer;
    }
    .kl-cal-val {
      text-align: right;
      font-variant-numeric: tabular-nums;
      font-weight: 800;
      color: #ffe7ac;
    }
    .kl-cal-card-stage {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 12px;
      padding: 16px 10px;
      background: rgba(8, 12, 26, 0.72);
      border-radius: 16px;
      border: 1px dashed rgba(246, 206, 114, 0.4);
      overflow-x: auto;
    }
    .kl-cal-card-box {
      position: relative;
      border-radius: 14px;
      border: 2.5px solid #ffd978;
      background: linear-gradient(135deg, rgba(64, 96, 168, 0.55), rgba(29, 44, 86, 0.72));
      box-shadow: 0 10px 26px rgba(0, 0, 0, 0.35);
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      text-align: center;
      color: #fff6de;
      user-select: none;
      flex-shrink: 0;
    }
    .kl-cal-stats {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
      gap: 10px;
      margin-top: 12px;
    }
    .kl-cal-stat {
      background: rgba(10, 16, 34, 0.72);
      border: 1px solid rgba(246, 206, 114, 0.22);
      border-radius: 12px;
      padding: 10px 12px;
    }
    .kl-cal-stat-k { font-size: 0.77rem; color: #aebce0; }
    .kl-cal-stat-v { font-size: 1.02rem; font-weight: 800; color: #ffe5a3; margin-top: 2px; }
    .kl-cal-toast {
      margin-top: 8px;
      font-size: 0.86rem;
      font-weight: 700;
      color: #9bf3b4;
      min-height: 20px;
    }
  `;
  document.head.appendChild(style);
}

/**
 * Renderuje pełny widok Kalibracji Kolorów i Karty 8,5 cm w przekazanym kontenerze.
 * Zwraca funkcję `destroy()` do czystego posprzątania listenerów.
 */
export function renderCalibrationView(container, callbacks = {}) {
  if (!container) return () => {};
  ensureCalibrationStyles();

  let testLevel = 3; // Podglądowy poziom (1..10) do weryfikacji rozmiaru i jasności
  let statusMsg = '';

  const notifyChanged = () => {
    if (typeof callbacks.onChange === 'function') {
      callbacks.onChange(loadDeviceCalibration());
    }
  };

  function drawOpticsPreview(canvas) {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const cal = loadDeviceCalibration();
    const prof = getActiveProfile();
    const parent = loadParentConfig();

    const W = CW;
    const H = 320;
    const col = computePalette(prof, {
      level: testLevel,
      rightEyeContrast: parent.rightEyeContrast,
      scaleTargetContrast: parent.scaleTargetContrast,
      allowRoleRotation: parent.allowRoleRotation,
      rolesSwapped: parent.rolesSwapped,
      previewMode: cal.previewMode
    });

    const dispW = canvas.getBoundingClientRect().width || W;
    const sizeMult = computeSizeMult(cal.pxPerMm, dispW);
    const r = Math.max(14, Math.round(getTargetDiameter(testLevel, sizeMult) / 2));

    clearBoard(ctx, col, W, H);
    drawFusionAnchors(ctx, col, { w: W, h: H, showFloorLine: true, floorY: H - 36 });

    // Lewa strefa: Oko Lewe (Zielony — cele główne)
    drawStar(ctx, 165, 132, r * 1.15, col.target, null);
    drawDiamond(ctx, 255, 178, r * 0.92, col.target, null);

    // Środek: Dwukolorowy Obiekt Fuzji (+3) oraz Paletka z kotwicą obuoczną
    drawFusionTarget(ctx, W / 2, 126, Math.max(26, r * 1.15), col, 'star');
    drawPaddle(ctx, W / 2, H - 56, 126, 18, col);

    // Prawa strefa: Oko Prawe (Czerwony — przeszkody)
    drawObstacleBlock(ctx, W - 265, 96, 86, 56, col, 8);
    drawTriangle(ctx, W - 135, 174, r * 1.05, col.obstacle, null);
  }

  function render() {
    const cal = loadDeviceCalibration();
    const prof = getActiveProfile();
    const parent = loadParentConfig();
    const touch = isTouchDevice();
    const maxCardPx = Math.max(240, Math.min(720, Math.floor((window.innerWidth || 900) - 90)));
    const cardWidthPx = Math.round(clamp(cal.pxPerMm * CARD_WIDTH_MM, 170, maxCardPx, 324));
    const cardHeightPx = Math.round(cardWidthPx * 0.6306);

    const estCanvasW = Math.min(820, Math.max(320, (window.innerWidth || 900) - 48));
    const sizeMult = computeSizeMult(cal.pxPerMm, estCanvasW);
    const ppi = Math.round(cal.pxPerMm * 25.4);
    const boardWidthMm = estCanvasW / cal.pxPerMm;
    const mmPerLogicPx = boardWidthMm / CW;
    const targetL1Mm = (getTargetDiameter(1, sizeMult) * mmPerLogicPx).toFixed(1);
    const targetL5Mm = (getTargetDiameter(5, sizeMult) * mmPerLogicPx).toFixed(1);

    const colInfo = computePalette(prof, {
      level: testLevel,
      rightEyeContrast: parent.rightEyeContrast,
      scaleTargetContrast: parent.scaleTargetContrast,
      allowRoleRotation: parent.allowRoleRotation,
      rolesSwapped: parent.rolesSwapped,
      previewMode: cal.previewMode
    });

    const profileOptions = cal.profiles
      .map((p) => `<option value="${escapeHtml(p.id)}" ${p.id === prof.id ? 'selected' : ''}>${escapeHtml(p.name)}</option>`)
      .join('');

    const previewButtons = [
      { id: 'anaglyph', label: 'Anaglif (Normalny)' },
      { id: 'sim-left', label: 'Symulacja filtr L' },
      { id: 'sim-right', label: 'Symulacja filtr P' },
      { id: 'contrast-mask', label: 'Maska kontrastu' }
    ].map((m) => `
      <button type="button" class="kl-cal-pill ${cal.previewMode === m.id ? 'active' : ''}" data-preview="${m.id}">
        ${m.label}
      </button>
    `).join('');

    container.innerHTML = `
      <div class="kl-cal-wrap">
        <section class="kl-cal-card">
          <div class="kl-cal-head">
            <div>
              <h3 class="kl-cal-title">🎨 Kalibracja Okularów Anaglifowych (R/G)</h3>
              <p class="kl-cal-sub">
                Zapisywana <strong>wyłącznie lokalnie na tym urządzeniu</strong> — nie nadpisuje profili innych ekranów.
              </p>
            </div>
            <span class="kl-cal-badge">Kontrast Oka P: ${parent.rightEyeContrast}% • Cel L: ${colInfo.targetContrastPct}%</span>
          </div>

          <div class="kl-cal-row" style="margin-bottom: 10px;">
            <select id="kl-cal-profile-sel" class="kl-cal-select" aria-label="Wybierz profil kolorów">
              ${profileOptions}
            </select>
            <input id="kl-cal-profile-name" class="kl-cal-input" type="text" maxlength="60"
              value="${escapeHtml(prof.name)}" aria-label="Nazwa profilu" />
            <button type="button" id="kl-cal-add" class="kl-cal-btn">+ Kopiuj jako nowy</button>
            <button type="button" id="kl-cal-del" class="kl-cal-btn kl-cal-btn-danger"
              ${prof.id === 'main-calibrated' ? 'disabled' : ''}>Usuń</button>
            <button type="button" id="kl-cal-reset" class="kl-cal-btn">Przywróć domyślne</button>
          </div>

          <div class="kl-cal-pills" role="group" aria-label="Tryb podglądu diagnostycznego">
            ${previewButtons}
          </div>

          <div class="kl-cal-canvas-box">
            <canvas id="kl-cal-canvas" class="kl-cal-canvas" width="${CW}" height="320"></canvas>
          </div>

          <div class="kl-cal-row" style="margin-top: 10px; justify-content: space-between;">
            <div class="kl-cal-row">
              <span style="font-size:0.86rem;color:#c7d3f0;">Podgląd poziomu gry (1–10):</span>
              <input id="kl-cal-test-lvl" type="range" min="1" max="10" step="1" value="${testLevel}" style="width:130px;accent-color:#f4c45c;" />
              <strong id="kl-cal-test-lvl-v" style="color:#ffe39d;">Poz. ${testLevel} ${testLevel >= 6 ? '(Mistrz — próg 80%)' : ''}</strong>
            </div>
            <div class="kl-cal-row">
              <button type="button" id="kl-cal-bg-dark" class="kl-cal-pill ${prof.bgMode === 'dark' ? 'active' : ''}">Tło Ciemne</button>
              <button type="button" id="kl-cal-bg-light" class="kl-cal-pill ${prof.bgMode === 'light' ? 'active' : ''}">Tło Jasne</button>
            </div>
          </div>

          <div class="kl-cal-legend">
            <div class="kl-cal-tip">
              <strong>👁️ Test Oka Lewego (Filtr Zielony):</strong><br/>
              Zamknij prawe oko — gwiazdka i kryształ po lewej mają być wyraźne, a klocek po prawej zniknąć w tle.
            </div>
            <div class="kl-cal-tip">
              <strong>👁️ Test Oka Prawego (Filtr Czerwony):</strong><br/>
              Zamknij lewe oko — klocek i trójkąt po prawej mają być widoczne, a gwiazdka po lewej zniknąć w tle.
            </div>
            <div class="kl-cal-tip">
              <strong>🎯 Fuzja Obuoczna (Środek):</strong><br/>
              W obu oczach jednocześnie zobaczysz zieloną gwiazdkę w czerwonym pierścieniu oraz szarą ramkę i paletkę.
            </div>
          </div>

          <div class="kl-cal-panel" style="margin-top: 12px;">
            <div class="kl-cal-slider-row" style="margin-bottom:0;">
              <label for="kl-sl-bg">Anti-Crosstalk tła</label>
              <input id="kl-sl-bg" type="range" min="0" max="40" value="${prof.bgAntiCrosstalk}" />
              <span class="kl-cal-val" id="kl-v-bg">${prof.bgAntiCrosstalk}</span>
            </div>
          </div>

          <div class="kl-cal-grid2">
            <div class="kl-cal-panel">
              <h4>🟢 Oko Lewe — Filtr Zielony (Cele Leny)</h4>
              <div class="kl-cal-slider-row">
                <label for="kl-sl-lr">Czerwony (R)</label>
                <input id="kl-sl-lr" type="range" min="0" max="255" value="${prof.leftGreen.r}" />
                <span class="kl-cal-val" id="kl-v-lr">${prof.leftGreen.r}</span>
              </div>
              <div class="kl-cal-slider-row">
                <label for="kl-sl-lg">Zielony (G)</label>
                <input id="kl-sl-lg" type="range" min="0" max="255" value="${prof.leftGreen.g}" />
                <span class="kl-cal-val" id="kl-v-lg">${prof.leftGreen.g}</span>
              </div>
              <div class="kl-cal-slider-row">
                <label for="kl-sl-lb">Niebieski (B)</label>
                <input id="kl-sl-lb" type="range" min="0" max="255" value="${prof.leftGreen.b}" />
                <span class="kl-cal-val" id="kl-v-lb">${prof.leftGreen.b}</span>
              </div>
              <div class="kl-cal-slider-row" style="margin-bottom:0;">
                <label for="kl-sl-llum">Luminancja</label>
                <input id="kl-sl-llum" type="range" min="10" max="100" value="${prof.leftGreen.luminance}" />
                <span class="kl-cal-val" id="kl-v-llum">${prof.leftGreen.luminance}%</span>
              </div>
            </div>

            <div class="kl-cal-panel">
              <h4>🔴 Oko Prawe — Filtr Czerwony (Przeszkody)</h4>
              <div class="kl-cal-slider-row">
                <label for="kl-sl-rr">Czerwony (R)</label>
                <input id="kl-sl-rr" type="range" min="0" max="255" value="${prof.rightRed.r}" />
                <span class="kl-cal-val" id="kl-v-rr">${prof.rightRed.r}</span>
              </div>
              <div class="kl-cal-slider-row">
                <label for="kl-sl-rg">Zielony (G)</label>
                <input id="kl-sl-rg" type="range" min="0" max="255" value="${prof.rightRed.g}" />
                <span class="kl-cal-val" id="kl-v-rg">${prof.rightRed.g}</span>
              </div>
              <div class="kl-cal-slider-row">
                <label for="kl-sl-rb">Niebieski (B)</label>
                <input id="kl-sl-rb" type="range" min="0" max="255" value="${prof.rightRed.b}" />
                <span class="kl-cal-val" id="kl-v-rb">${prof.rightRed.b}</span>
              </div>
              <div class="kl-cal-slider-row" style="margin-bottom:0;">
                <label for="kl-sl-rlum">Luminancja</label>
                <input id="kl-sl-rlum" type="range" min="10" max="100" value="${prof.rightRed.luminance}" />
                <span class="kl-cal-val" id="kl-v-rlum">${prof.rightRed.luminance}%</span>
              </div>
            </div>
          </div>
          <div class="kl-cal-toast" id="kl-cal-toast">${escapeHtml(statusMsg)}</div>
        </section>

        <section class="kl-cal-card">
          <div class="kl-cal-head">
            <div>
              <h3 class="kl-cal-title">📏 Kalibracja Rozmiaru Fizycznego („Karta 8,5 cm”)</h3>
              <p class="kl-cal-sub">
                Przyłóż kartę płatniczą (85,6 mm) do ekranu i przesuń suwak, aby dopasować złotą ramkę.
                Chroni to cele przed zmniejszeniem poniżej 7 mm na mniejszych ekranach.
              </p>
            </div>
            <span class="kl-cal-badge">${cal.cardCalibrated ? '✅ Ekran skalibrowany' : 'ℹ️ Zalecana kalibracja'}</span>
          </div>

          <div class="kl-cal-card-stage">
            <div id="kl-cal-card-box" class="kl-cal-card-box" style="width:${cardWidthPx}px;height:${cardHeightPx}px;">
              <strong style="font-size:1rem;">💳 KARTA 8,56 cm</strong>
              <span id="kl-cal-card-px" style="font-size:0.82rem;color:#ffe39d;margin-top:4px;">${cardWidthPx} px</span>
            </div>

            <div class="kl-cal-row" style="width:100%;max-width:520px;">
              <input id="kl-sl-card" type="range" min="170" max="${maxCardPx}" step="1"
                value="${cardWidthPx}" style="flex:1;accent-color:#f4c45c;" aria-label="Szerokość karty w pikselach" />
              <button type="button" id="kl-cal-save-card" class="kl-cal-btn kl-cal-btn-gold">Zapisz ekran</button>
            </div>
          </div>

          <div class="kl-cal-stats">
            <div class="kl-cal-stat">
              <div class="kl-cal-stat-k">Gęstość ekranu</div>
              <div class="kl-cal-stat-v" id="kl-st-ppm">${cal.pxPerMm.toFixed(2)} px/mm (~${ppi} PPI)</div>
            </div>
            <div class="kl-cal-stat">
              <div class="kl-cal-stat-k">Mnożnik celów (sizeMult)</div>
              <div class="kl-cal-stat-v" id="kl-st-mult">×${sizeMult.toFixed(2)}</div>
            </div>
            <div class="kl-cal-stat">
              <div class="kl-cal-stat-k">Fizyczny cel Poz.1 / Poz.5–10</div>
              <div class="kl-cal-stat-v" id="kl-st-mm">${targetL1Mm} mm / ${targetL5Mm} mm</div>
            </div>
            <div class="kl-cal-stat">
              <div class="kl-cal-stat-k">Zalecany dystans oczu</div>
              <div class="kl-cal-stat-v">${getRecommendedDistanceCm(touch)}</div>
            </div>
          </div>
        </section>
      </div>
    `;

    bindEvents();
    drawOpticsPreview(container.querySelector('#kl-cal-canvas'));
  }

  function updateActiveProfile(mutator, toast = '') {
    const prof = getActiveProfile();
    const copy = JSON.parse(JSON.stringify(prof));
    mutator(copy);
    upsertColorProfile(copy);
    statusMsg = toast;
    const toastEl = container.querySelector('#kl-cal-toast');
    if (toastEl) toastEl.textContent = statusMsg;
    drawOpticsPreview(container.querySelector('#kl-cal-canvas'));
    notifyChanged();
  }

  function bindEvents() {
    const sel = container.querySelector('#kl-cal-profile-sel');
    sel?.addEventListener('change', () => {
      saveDeviceCalibration({ activeProfileId: sel.value });
      statusMsg = 'Przełączono profil kolorów.';
      render();
      notifyChanged();
    });

    const nameInput = container.querySelector('#kl-cal-profile-name');
    nameInput?.addEventListener('change', () => {
      const val = nameInput.value.trim();
      if (!val) return;
      updateActiveProfile((p) => { p.name = val; }, 'Zapisano nazwę profilu.');
      render();
    });

    container.querySelector('#kl-cal-add')?.addEventListener('click', () => {
      const curr = getActiveProfile();
      const custom = {
        ...JSON.parse(JSON.stringify(curr)),
        id: `custom-${Date.now()}`,
        name: `${curr.name.slice(0, 42)} (Kopia)`,
        builtin: false
      };
      upsertColorProfile(custom);
      statusMsg = 'Utworzono nowy lokalny profil kolorów.';
      render();
      notifyChanged();
    });

    container.querySelector('#kl-cal-del')?.addEventListener('click', () => {
      const curr = getActiveProfile();
      if (curr.id === 'main-calibrated') return;
      deleteColorProfile(curr.id);
      statusMsg = 'Usunięto profil.';
      render();
      notifyChanged();
    });

    container.querySelector('#kl-cal-reset')?.addEventListener('click', () => {
      resetDeviceCalibration();
      statusMsg = 'Przywrócono domyślny profil skalibrowany Leny (G=28, R=89, tło=6).';
      render();
      notifyChanged();
    });

    container.querySelectorAll('[data-preview]').forEach((btn) => {
      btn.addEventListener('click', () => {
        saveDeviceCalibration({ previewMode: btn.dataset.preview });
        render();
        notifyChanged();
      });
    });

    const lvlSlider = container.querySelector('#kl-cal-test-lvl');
    lvlSlider?.addEventListener('input', () => {
      testLevel = Math.round(clamp(lvlSlider.value, 1, 10, 3));
      const lbl = container.querySelector('#kl-cal-test-lvl-v');
      if (lbl) lbl.textContent = `Poz. ${testLevel} ${testLevel >= 6 ? '(Mistrz — próg 80%)' : ''}`;
      drawOpticsPreview(container.querySelector('#kl-cal-canvas'));
    });

    container.querySelector('#kl-cal-bg-dark')?.addEventListener('click', () => {
      updateActiveProfile((p) => {
        if (p.bgMode !== 'dark') {
          p.bgMode = 'dark';
          p.leftGreen = { ...DEFAULT_PROFILES[0].leftGreen };
          p.rightRed = { ...DEFAULT_PROFILES[0].rightRed };
          p.bgAntiCrosstalk = DEFAULT_PROFILES[0].bgAntiCrosstalk;
        }
      }, 'Przełączono na tryb Ciemny (addytywny).');
      render();
    });

    container.querySelector('#kl-cal-bg-light')?.addEventListener('click', () => {
      updateActiveProfile((p) => {
        if (p.bgMode !== 'light') {
          p.bgMode = 'light';
          p.leftGreen = { ...DEFAULT_PROFILES[1].leftGreen };
          p.rightRed = { ...DEFAULT_PROFILES[1].rightRed };
          p.bgAntiCrosstalk = DEFAULT_PROFILES[1].bgAntiCrosstalk;
        }
      }, 'Przełączono na tryb Jasny (subtraktywny).');
      render();
    });

    const bindSlider = (id, valId, suffix, setter) => {
      const el = container.querySelector(`#${id}`);
      const valEl = container.querySelector(`#${valId}`);
      el?.addEventListener('input', () => {
        const num = Number(el.value);
        if (valEl) valEl.textContent = `${num}${suffix}`;
        updateActiveProfile((p) => setter(p, num), '');
      });
    };

    bindSlider('kl-sl-bg', 'kl-v-bg', '', (p, v) => { p.bgAntiCrosstalk = v; });
    bindSlider('kl-sl-lr', 'kl-v-lr', '', (p, v) => { p.leftGreen.r = v; });
    bindSlider('kl-sl-lg', 'kl-v-lg', '', (p, v) => { p.leftGreen.g = v; });
    bindSlider('kl-sl-lb', 'kl-v-lb', '', (p, v) => { p.leftGreen.b = v; });
    bindSlider('kl-sl-llum', 'kl-v-llum', '%', (p, v) => { p.leftGreen.luminance = v; });
    bindSlider('kl-sl-rr', 'kl-v-rr', '', (p, v) => { p.rightRed.r = v; });
    bindSlider('kl-sl-rg', 'kl-v-rg', '', (p, v) => { p.rightRed.g = v; });
    bindSlider('kl-sl-rb', 'kl-v-rb', '', (p, v) => { p.rightRed.b = v; });
    bindSlider('kl-sl-rlum', 'kl-v-rlum', '%', (p, v) => { p.rightRed.luminance = v; });

    // Suwak Karty 8,5 cm (podgląd na żywo + zapis)
    const cardSlider = container.querySelector('#kl-sl-card');
    cardSlider?.addEventListener('input', () => {
      const wPx = Number(cardSlider.value);
      const hPx = Math.round(wPx * 0.6306);
      const box = container.querySelector('#kl-cal-card-box');
      const pxLbl = container.querySelector('#kl-cal-card-px');
      if (box) {
        box.style.width = `${wPx}px`;
        box.style.height = `${hPx}px`;
      }
      if (pxLbl) pxLbl.textContent = `${wPx} px`;

      const ppm = computePxPerMmFromCard(wPx);
      const estCanvasW = Math.min(820, Math.max(320, (window.innerWidth || 900) - 48));
      const mult = computeSizeMult(ppm, estCanvasW);
      const mmPerLogic = (estCanvasW / ppm) / CW;

      const stPpm = container.querySelector('#kl-st-ppm');
      const stMult = container.querySelector('#kl-st-mult');
      const stMm = container.querySelector('#kl-st-mm');
      if (stPpm) stPpm.textContent = `${ppm.toFixed(2)} px/mm (~${Math.round(ppm * 25.4)} PPI)`;
      if (stMult) stMult.textContent = `×${mult.toFixed(2)}`;
      if (stMm) {
        stMm.textContent = `${(getTargetDiameter(1, mult) * mmPerLogic).toFixed(1)} mm / ${(getTargetDiameter(5, mult) * mmPerLogic).toFixed(1)} mm`;
      }
    });

    container.querySelector('#kl-cal-save-card')?.addEventListener('click', () => {
      const wPx = Number(cardSlider?.value || 324);
      const ppm = computePxPerMmFromCard(wPx);
      saveDeviceCalibration({ pxPerMm: ppm, cardCalibrated: true });
      statusMsg = `Zapisano fizyczną kalibrację tego ekranu (${ppm.toFixed(2)} px/mm).`;
      render();
      notifyChanged();
    });
  }

  const onResize = () => drawOpticsPreview(container.querySelector('#kl-cal-canvas'));
  window.addEventListener('resize', onResize);
  render();

  return function destroy() {
    window.removeEventListener('resize', onResize);
  };
}
