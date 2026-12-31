/**
 * Królestwo Leny v19.3 — Kreator Kalibracji R/G, 3-Krokowe Zerowanie Przesłuchu,
 * Test Punktu Równowagi Tłumienia (Balance Point), Karta 8,5 cm i Gamma 2.2
 * Wszystko zapisywane WYŁĄCZNIE lokalnie per urządzenie (Xiaomi 17 / Motorola Edge / PC)!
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
  loadParentConfig,
  saveParentConfig
} from './storage.js';
import {
  CW,
  CARD_WIDTH_MM,
  computePalette,
  computePxPerMmFromCard,
  computeSizeMult,
  getTargetDiameter,
  getRecommendedDistanceCm,
  linearToSrgbByte,
  clearBoard,
  drawFusionAnchors,
  drawCircle,
  drawStar,
  drawSquare,
  drawDiamond,
  drawFusionTarget,
  drawPaddle,
  drawObstacleBlock,
  drawTriangle
} from './optics.js';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function isTouchDevice() {
  return (typeof window !== 'undefined') && ('ontouchstart' in window || (navigator.maxTouchPoints || 0) > 0);
}

function ensureCalibrationStyles() {
  if (document.getElementById('kl-cal-styles')) return;
  const style = document.createElement('style');
  style.id = 'kl-cal-styles';
  style.textContent = `
    .kl-cal-wrap { display:flex; flex-direction:column; gap:16px; max-width:980px; width:100%; min-width:0; margin:0 auto; padding:6px 0 28px; box-sizing:border-box; color:#f8f5ec; touch-action:manipulation; }
    .kl-cal-card { width:100%; max-width:100%; min-width:0; box-sizing:border-box; background:linear-gradient(155deg,rgba(22,31,58,.88),rgba(13,19,38,.92)); border:1.5px solid rgba(246,206,114,.36); border-radius:20px; padding:18px; box-shadow:0 14px 34px rgba(5,8,22,.42); backdrop-filter:blur(10px); }
    .kl-cal-card.wiz { border-color:rgba(104,224,158,.52); background:linear-gradient(155deg,rgba(16,42,58,.92),rgba(11,18,38,.95)); }
    .kl-cal-head { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:10px; margin-bottom:12px; }
    .kl-cal-title { margin:0; font-size:1.14rem; font-weight:800; color:#ffe39d; }
    .kl-cal-sub { margin:4px 0 0; font-size:0.86rem; color:#c8d3ee; line-height:1.45; }
    .kl-cal-badge { display:inline-flex; align-items:center; gap:6px; padding:5px 11px; border-radius:999px; background:rgba(246,206,114,.14); border:1px solid rgba(246,206,114,.42); color:#ffe39d; font-size:0.78rem; font-weight:700; }
    .kl-cal-row { display:flex; flex-wrap:wrap; gap:9px; align-items:center; }
    .kl-cal-select, .kl-cal-input { background:rgba(9,14,30,.85); color:#fff; border:1.5px solid rgba(246,206,114,.35); border-radius:12px; padding:9px 11px; font-size:0.9rem; min-height:38px; box-sizing:border-box; }
    .kl-cal-select { flex:1 1 210px; max-width:100%; }
    .kl-cal-input { flex:1 1 180px; max-width:100%; }
    .kl-cal-btn { appearance:none; border:1.5px solid rgba(246,206,114,.45); background:linear-gradient(180deg,rgba(58,78,132,.9),rgba(33,47,88,.92)); color:#fff9ea; font-weight:700; font-size:0.85rem; padding:9px 13px; border-radius:12px; cursor:pointer; touch-action:manipulation; }
    .kl-cal-btn:disabled { opacity:.45; cursor:not-allowed; }
    .kl-cal-btn-gold { background:linear-gradient(180deg,#f3c45f,#cc9129); color:#1c1304; border-color:#ffeaad; }
    .kl-cal-btn-green { background:linear-gradient(180deg,#4ade80,#15803d); color:#052e16; border-color:#86efac; }
    .kl-cal-btn-danger { background:linear-gradient(180deg,rgba(160,44,58,.9),rgba(110,26,38,.95)); border-color:rgba(255,145,155,.5); }
    .kl-cal-pills { display:flex; flex-wrap:wrap; gap:7px; margin:10px 0 12px; }
    .kl-cal-pill { padding:7px 12px; border-radius:999px; border:1.5px solid rgba(255,255,255,.18); background:rgba(12,18,36,.72); color:#d5def5; font-size:0.82rem; font-weight:700; cursor:pointer; touch-action:manipulation; }
    .kl-cal-pill.active { background:linear-gradient(180deg,#f6cc6d,#d3992e); color:#1b1204; border-color:#fff0bd; }
    .kl-cal-canvas-box { width:100%; border-radius:16px; overflow:hidden; border:2px solid rgba(246,206,114,.4); background:#060606; }
    .kl-cal-canvas { display:block; width:100%; height:auto; aspect-ratio:820 / 320; }
    .kl-cal-wiz-cv { display:block; width:100%; max-width:460px; margin:0 auto; height:auto; aspect-ratio:460 / 210; border-radius:14px; border:2px solid rgba(246,206,114,.45); background:#060606; }
    .kl-cal-legend { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,210px),1fr)); gap:10px; margin-top:12px; font-size:0.84rem; color:#d2dcf4; }
    .kl-cal-tip { background:rgba(10,15,32,.65); border:1px solid rgba(255,255,255,.1); border-radius:12px; padding:10px 12px; line-height:1.4; }
    .kl-cal-grid2 { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr)); gap:12px; margin-top:12px; }
    .kl-cal-panel { background:rgba(9,14,30,.68); border:1px solid rgba(255,255,255,.12); border-radius:15px; padding:13px; }
    .kl-cal-panel h4 { margin:0 0 10px; font-size:0.95rem; color:#ffe39d; }
    .kl-cal-slider-row { display:grid; grid-template-columns:108px 1fr 48px; align-items:center; gap:9px; margin-bottom:8px; font-size:0.86rem; }
    .kl-cal-slider-row input[type="range"] { width:100%; accent-color:#f4c45c; cursor:pointer; }
    .kl-cal-val { text-align:right; font-variant-numeric:tabular-nums; font-weight:800; color:#ffe7ac; }
    .kl-cal-card-stage { display:flex; flex-direction:column; align-items:center; gap:12px; padding:16px 10px; background:rgba(8,12,26,.72); border-radius:16px; border:1px dashed rgba(246,206,114,.4); overflow-x:auto; }
    .kl-cal-card-box { position:relative; border-radius:14px; border:2.5px solid #ffd978; background:linear-gradient(135deg,rgba(64,96,168,.55),rgba(29,44,86,.72)); display:flex; flex-direction:column; align-items:center; justify-content:center; color:#fff6de; user-select:none; flex-shrink:0; }
    .kl-cal-gamma-cv { display:block; width:240px; height:104px; border-radius:12px; border:2px solid rgba(246,206,114,.48); image-rendering:pixelated; }
    .kl-cal-stats { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,145px),1fr)); gap:9px; margin-top:12px; }
    .kl-cal-stat { background:rgba(10,16,34,.72); border:1px solid rgba(246,206,114,.22); border-radius:12px; padding:10px 11px; }
    .kl-cal-stat-k { font-size:0.75rem; color:#aebce0; }
    .kl-cal-stat-v { font-size:0.98rem; font-weight:800; color:#ffe5a3; margin-top:2px; }
    .kl-cal-toast { margin-top:8px; font-size:0.86rem; font-weight:700; color:#9bf3b4; min-height:20px; }
    .kl-cal-wiz-ov { position:fixed; inset:0; z-index:9995; background:rgba(5,9,22,.9); backdrop-filter:blur(8px); display:flex; align-items:center; justify-content:center; padding:14px; touch-action:manipulation; }
    .kl-cal-wiz-mod { width:min(580px,100%); max-height:94vh; overflow-y:auto; background:linear-gradient(155deg,#172554,#0d142b); border:2px solid #ffd978; border-radius:20px; padding:18px; color:#f8f5ec; text-align:center; box-shadow:0 20px 60px rgba(0,0,0,.65); }
  `;
  document.head.appendChild(style);
}

function drawGammaPatch(canvas, gammaValue) {
  if (!canvas) return;
  const dpr = Math.max(1, Math.min(3, Math.round(window.devicePixelRatio || 1)));
  const cssW = 240; const cssH = 104;
  canvas.width = cssW * dpr;
  canvas.height = cssH * dpr;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const halfX = Math.floor(canvas.width / 2);
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, halfX, canvas.height);
  ctx.fillStyle = '#ffffff';
  for (let y = 0; y < canvas.height; y += 2) {
    ctx.fillRect(0, y, halfX, 1);
  }

  const byte = linearToSrgbByte(0.50, gammaValue, 0);
  ctx.fillStyle = `rgb(${byte},${byte},${byte})`;
  ctx.fillRect(halfX, 0, canvas.width - halfX, canvas.height);
}

export function renderCalibrationView(container, callbacks = {}) {
  if (!container) return () => {};
  ensureCalibrationStyles();

  let testLevel = 3;
  let statusMsg = '';
  let gammaMsg = '';

  const notifyChanged = () => callbacks.onChange?.(loadDeviceCalibration());

  function drawOpticsPreview(canvas) {
    if (!canvas) return;
    const ctx = canvas.getContext('2d'); if (!ctx) return;
    const cal = loadDeviceCalibration(); const prof = getActiveProfile(); const parent = loadParentConfig();
    const W = CW; const H = 320;
    const col = computePalette(prof, {
      level: testLevel, rightEyeContrast: parent.rightEyeContrast,
      scaleTargetContrast: parent.scaleTargetContrast, allowRoleRotation: parent.allowRoleRotation,
      rolesSwapped: parent.rolesSwapped, previewMode: cal.previewMode,
      therapyMode: cal.previewMode === 'patch' ? 'patch' : 'dichoptic', gamma: cal.gamma
    });
    const dispW = canvas.getBoundingClientRect().width || W;
    const r = Math.max(14, Math.round(getTargetDiameter(testLevel, computeSizeMult(cal.pxPerMm, dispW)) / 2));

    clearBoard(ctx, col, W, H);
    drawFusionAnchors(ctx, col, { w: W, h: H, showFloorLine: true, floorY: H - 36 });
    drawStar(ctx, 165, 132, r * 1.15, col.target, null);
    drawDiamond(ctx, 255, 178, r * 0.92, col.target, null);
    drawFusionTarget(ctx, W / 2, 126, Math.max(26, r * 1.15), col, 'star');
    drawPaddle(ctx, W / 2, H - 56, 126, 18, col);
    drawObstacleBlock(ctx, W - 265, 96, 86, 56, col, 8);
    drawTriangle(ctx, W - 135, 174, r * 1.05, col.obstacle, null);
  }

  /**
   * 3-Krokowy Kreator Zerowania Przesłuchu R/G + Test Punktu Równowagi Tłumienia (Balance Point)
   */
  function openClinicalNullingWizard() {
    const ov = document.createElement('div');
    ov.className = 'kl-cal-wiz-ov';
    document.body.appendChild(ov);

    let step = 1; // 1: zero Zielony dla oka P | 2: zero Czerwony dla oka L | 3: Balance Point (8 prób) | 4: wynik
    let balTrial = 1;
    let balMaxTrials = 8;
    let testRedC = clamp(loadParentConfig().rightEyeContrast, 20, 100, 60);
    let balStep = 10;
    let greenOnLeftSide = Math.random() < 0.5;
    let eqHits = 0;
    let wizMsg = '';

    const close = () => { ov.remove(); render(); };

    const updateProf = (mutator) => {
      const copy = JSON.parse(JSON.stringify(getActiveProfile()));
      mutator(copy);
      upsertColorProfile(copy);
      notifyChanged();
    };

    const drawWizCanvas = (cv) => {
      if (!cv) return;
      const ctx = cv.getContext('2d'); if (!ctx) return;
      const prof = getActiveProfile();
      const col = computePalette(prof, {
        level: 1,
        rightEyeContrast: step === 2 ? 100 : testRedC,
        scaleTargetContrast: false,
        allowRoleRotation: false,
        rolesSwapped: false,
        previewMode: 'anaglyph',
        therapyMode: 'dichoptic'
      });
      clearBoard(ctx, col, 460, 210);
      drawFusionAnchors(ctx, col, { w: 460, h: 210 });

      if (step === 1) {
        // Test przecieku Zielonego dla Oka Prawego (Czerwony filtr)
        drawStar(ctx, 230, 105, 50, col.left, null);
      } else if (step === 2) {
        // Test przecieku Czerwonego dla Oka Lewego (Zielony filtr) przy 100% kontrastu
        drawSquare(ctx, 230, 105, 50, col.right, null);
      } else if (step === 3) {
        // Test Punktu Równowagi: dwa duże kółka (Zielone L vs Czerwone P)
        const gx = greenOnLeftSide ? 142 : 318;
        const rx = greenOnLeftSide ? 318 : 142;
        drawCircle(ctx, gx, 105, 44, col.left, null);
        drawCircle(ctx, rx, 105, 44, col.right, null);
      }
    };

    const renderWiz = () => {
      const prof = getActiveProfile();
      let html = '';

      if (step === 1) {
        html = `
          <h3 class="kl-cal-title">Krok 1/3 • Zerowanie Zielonego (patrz PRAWYM okiem)</h3>
          <p class="kl-cal-sub">Załóż okulary R/G i <strong>ZASŁOŃ LEWE OKO (zielone)</strong>. Patrz wyłącznie PRAWYM okiem (przez filtr czerwony).<br/>Pamiętaj o wyłączeniu żółtego Trybu Czytania w telefonie!</p>
          <canvas id="kl-wiz-cv" class="kl-cal-wiz-cv" width="460" height="210" style="margin:10px auto;"></canvas>
          <div style="font-size:0.8rem;color:#bae6fd;margin-bottom:8px;">Tło Anti-Crosstalk: <b>${prof.bgAntiCrosstalk}</b> • Zielony G: <b>${prof.leftGreen.g}</b> (Lum ${prof.leftGreen.luminance}%)</div>
          <div class="kl-cal-row" style="justify-content:center;">
            <button type="button" class="kl-cal-btn" id="wiz-s1-ghost">👁️ Widzę słaby zarys — wygaś prześwit</button>
            <button type="button" class="kl-cal-btn kl-cal-btn-green" id="wiz-s1-ok">✅ Tło jest czyste — nic nie widać!</button>
          </div>`;
      } else if (step === 2) {
        html = `
          <h3 class="kl-cal-title">Krok 2/3 • Zerowanie Czerwonego (patrz LEWYM okiem)</h3>
          <p class="kl-cal-sub">Teraz <strong>ZASŁOŃ PRAWE OKO (czerwone)</strong>. Patrz wyłącznie LEWYM okiem (przez filtr zielony) na ten ekran.</p>
          <canvas id="kl-wiz-cv" class="kl-cal-wiz-cv" width="460" height="210" style="margin:10px auto;"></canvas>
          <div style="font-size:0.8rem;color:#bae6fd;margin-bottom:8px;">Tło Anti-Crosstalk: <b>${prof.bgAntiCrosstalk}</b> • Czerwony R: <b>${prof.rightRed.r}</b></div>
          <div class="kl-cal-row" style="justify-content:center;">
            <button type="button" class="kl-cal-btn" id="wiz-s2-ghost">👁️ Widzę słaby czerwony kwadrat — wygaś</button>
            <button type="button" class="kl-cal-btn kl-cal-btn-green" id="wiz-s2-ok">✅ Zniknął całkowicie!</button>
          </div>`;
      } else if (step === 3) {
        html = `
          <h3 class="kl-cal-title">Krok 3/3 • Test Punktu Równowagi (${balTrial}/${balMaxTrials})</h3>
          <p class="kl-cal-sub">Odsłoń <strong>OBOJE OCZU</strong> w okularach R/G. Które z dwóch kółek wydaje się <strong>MOCNIEJSZE / WYRAŹNIEJSZE</strong>?</p>
          <canvas id="kl-wiz-cv" class="kl-cal-wiz-cv" width="460" height="210" style="margin:10px auto;"></canvas>
          <div style="font-size:0.8rem;color:#ffe39d;margin-bottom:8px;">Aktualny kontrast testowy Oka P: <b>${testRedC}%</b></div>
          <div class="kl-cal-row" style="justify-content:center;">
            <button type="button" class="kl-cal-btn kl-cal-btn-green" id="wiz-b-green">🟢 Zielone wyraźniejsze</button>
            <button type="button" class="kl-cal-btn kl-cal-btn-gold" id="wiz-b-eq">🟡 Takie same!</button>
            <button type="button" class="kl-cal-btn kl-cal-btn-danger" id="wiz-b-red">🔴 Czerwone wyraźniejsze</button>
          </div>`;
      } else {
        const curC = loadParentConfig().rightEyeContrast;
        html = `
          <h3 class="kl-cal-title">✅ Kalibracja i Pomiar Równowagi Gotowe!</h3>
          <p class="kl-cal-sub">Przesłuch został wyzerowany lokalnie dla tego ekranu, a zmierzony <strong>Punkt Równowagi Oka Prawego</strong> (granica tłumienia) wynosi:</p>
          <div style="font-size:2.2rem;font-weight:900;color:#4ade80;margin:10px 0;">${testRedC}%</div>
          <p class="kl-cal-sub" style="margin-bottom:12px;">Obecny kontrast w ustawieniach to <b>${curC}%</b>. Zalecane ustawienie startowe na podstawie pomiaru to <b>${testRedC}%</b>.</p>
          <div class="kl-cal-row" style="justify-content:center;">
            <button type="button" class="kl-cal-btn kl-cal-btn-gold" id="wiz-apply">✅ Ustaw kontrast Oka P na ${testRedC}%</button>
            <button type="button" class="kl-cal-btn" id="wiz-done">Zamknij bez zmiany (${curC}%)</button>
          </div>`;
      }

      ov.innerHTML = `
        <div class="kl-cal-wiz-mod" role="dialog" aria-modal="true" aria-label="Kreator Kalibracji R/G">
          ${html}
          <div class="kl-cal-toast" style="margin-top:8px;">${escapeHtml(wizMsg)}</div>
          <div style="margin-top:10px;"><button type="button" class="kl-cal-btn" id="wiz-close">Anuluj / Zamknij</button></div>
        </div>`;

      drawWizCanvas(ov.querySelector('#kl-wiz-cv'));

      ov.querySelector('#wiz-close')?.addEventListener('click', close);
      ov.querySelector('#wiz-s1-ghost')?.addEventListener('click', () => {
        updateProf((p) => {
          if (p.bgAntiCrosstalk < 18) p.bgAntiCrosstalk += 2;
          else if (p.leftGreen.g > 16) p.leftGreen.g -= 2;
          else if (p.leftGreen.luminance > 70) p.leftGreen.luminance -= 5;
        });
        wizMsg = 'Dostosowano kanał Zielony i piedestał tła — sprawdź ponownie.';
        renderWiz();
      });
      ov.querySelector('#wiz-s1-ok')?.addEventListener('click', () => { wizMsg = ''; step = 2; renderWiz(); });

      ov.querySelector('#wiz-s2-ghost')?.addEventListener('click', () => {
        updateProf((p) => {
          if (p.bgAntiCrosstalk < 20) p.bgAntiCrosstalk += 2;
          if (p.rightRed.r > 48) p.rightRed.r -= 6;
          else if (p.rightRed.luminance > 65) p.rightRed.luminance -= 5;
        });
        wizMsg = 'Obniżono prześwit kanału Czerwonego — sprawdź ponownie.';
        renderWiz();
      });
      ov.querySelector('#wiz-s2-ok')?.addEventListener('click', () => { wizMsg = ''; step = 3; renderWiz(); });

      const stepBalance = (choice) => {
        if (choice === 'green') {
          testRedC = Math.round(clamp(testRedC + balStep, 20, 100, testRedC));
        } else if (choice === 'red') {
          testRedC = Math.round(clamp(testRedC - balStep, 20, 100, testRedC));
        } else {
          eqHits += 1;
        }
        balStep = Math.max(4, Math.round(balStep * 0.72));
        if (eqHits >= 2 || balTrial >= balMaxTrials) {
          wizMsg = '';
          step = 4;
        } else {
          balTrial += 1;
          greenOnLeftSide = Math.random() < 0.5;
        }
        renderWiz();
      };

      ov.querySelector('#wiz-b-green')?.addEventListener('click', () => stepBalance('green'));
      ov.querySelector('#wiz-b-red')?.addEventListener('click', () => stepBalance('red'));
      ov.querySelector('#wiz-b-eq')?.addEventListener('click', () => stepBalance('eq'));

      ov.querySelector('#wiz-apply')?.addEventListener('click', () => {
        saveParentConfig({ rightEyeContrast: testRedC });
        statusMsg = `Ustawiono Punkt Równowagi Oka P na ${testRedC}% (wyzerowano przesłuch!).`;
        notifyChanged();
        close();
      });
      ov.querySelector('#wiz-done')?.addEventListener('click', close);
    };

    renderWiz();
  }

  function render() {
    const cal = loadDeviceCalibration(); const prof = getActiveProfile(); const parent = loadParentConfig();
    const touch = isTouchDevice();
    const maxCardPx = Math.max(240, Math.min(720, Math.floor((window.innerWidth || 900) - 90)));
    const cardWidthPx = Math.round(clamp(cal.pxPerMm * CARD_WIDTH_MM, 170, maxCardPx, 324));
    const cardHeightPx = Math.round(cardWidthPx * 0.6306);
    const estCanvasW = Math.min(820, Math.max(320, (window.innerWidth || 900) - 48));
    const sizeMult = computeSizeMult(cal.pxPerMm, estCanvasW);
    const mmPerLogicPx = (estCanvasW / cal.pxPerMm) / CW;
    const targetL1Mm = (getTargetDiameter(1, sizeMult) * mmPerLogicPx).toFixed(1);
    const targetL5Mm = (getTargetDiameter(5, sizeMult) * mmPerLogicPx).toFixed(1);

    const previewButtons = [
      { id: 'anaglyph', label: 'Anaglif R/G' },
      { id: 'sim-left', label: 'Sym. filtr L' },
      { id: 'sim-right', label: 'Sym. filtr P' },
      { id: 'contrast-mask', label: 'Maska kontr.' },
      { id: 'patch', label: '🩹 Taśma (bez R/G)' }
    ].map((m) => `<button type="button" class="kl-cal-pill ${cal.previewMode === m.id ? 'active' : ''}" data-preview="${m.id}">${m.label}</button>`).join('');

    container.innerHTML = `
      <div class="kl-cal-wrap">
        <section class="kl-cal-card wiz">
          <div class="kl-cal-head" style="margin-bottom:6px;">
            <div>
              <h3 class="kl-cal-title" style="color:#86efac;">🧭 Kreator Zerowania Przesłuchu &amp; Punkt Równowagi (60 s)</h3>
              <p class="kl-cal-sub">Zrób ten prosty test na każdym telefonie (<strong>Xiaomi 17</strong> oraz <strong>Motorola Edge 30 Neo</strong>), aby idealnie wyzerować przenikanie filtrów R/G i zmierzyć granicę tłumienia.</p>
            </div>
            <button type="button" id="kl-cal-wiz-btn" class="kl-cal-btn kl-cal-btn-green">▶ Uruchom Kreator 3 Kroków</button>
          </div>
        </section>

        <section class="kl-cal-card">
          <div class="kl-cal-head">
            <div><h3 class="kl-cal-title">🎨 Kalibracja Okularów (R/G) i Podgląd Taśmy</h3><p class="kl-cal-sub">Zapisywana <strong>wyłącznie lokalnie na tym urządzeniu</strong>.</p></div>
            <span class="kl-cal-badge">Kontrast Oka P: ${parent.rightEyeContrast}% • γ=${cal.gamma.toFixed(2)}</span>
          </div>
          <div class="kl-cal-row" style="margin-bottom:10px;">
            <select id="kl-cal-profile-sel" class="kl-cal-select">${cal.profiles.map((p) => `<option value="${escapeHtml(p.id)}" ${p.id === prof.id ? 'selected' : ''}>${escapeHtml(p.name)}</option>`).join('')}</select>
            <input id="kl-cal-profile-name" class="kl-cal-input" type="text" maxlength="60" value="${escapeHtml(prof.name)}"/>
            <button type="button" id="kl-cal-add" class="kl-cal-btn">+ Kopiuj</button>
            <button type="button" id="kl-cal-del" class="kl-cal-btn kl-cal-btn-danger" ${prof.id === 'main-calibrated' ? 'disabled' : ''}>Usuń</button>
            <button type="button" id="kl-cal-reset" class="kl-cal-btn">Domyślne</button>
          </div>
          <div class="kl-cal-pills">${previewButtons}</div>
          <div class="kl-cal-canvas-box"><canvas id="kl-cal-canvas" class="kl-cal-canvas" width="${CW}" height="320"></canvas></div>
          <div class="kl-cal-row" style="margin-top:10px;justify-content:space-between;">
            <div class="kl-cal-row"><span style="font-size:0.84rem;color:#c7d3f0;">Podgląd poziomu:</span><input id="kl-cal-test-lvl" type="range" min="1" max="10" value="${testLevel}" style="width:120px;accent-color:#f4c45c;"/><strong id="kl-cal-test-lvl-v" style="color:#ffe39d;">Poz. ${testLevel}</strong></div>
            <div class="kl-cal-row"><button type="button" id="kl-cal-bg-dark" class="kl-cal-pill ${prof.bgMode === 'dark' ? 'active' : ''}">Tło Ciemne</button><button type="button" id="kl-cal-bg-light" class="kl-cal-pill ${prof.bgMode === 'light' ? 'active' : ''}">Tło Jasne</button></div>
          </div>
          <div class="kl-cal-legend">
            <div class="kl-cal-tip"><strong>🟢 Filtr Zielony (L):</strong> gwiazdka i kryształ wyraźne, klocek znika.</div>
            <div class="kl-cal-tip"><strong>🔴 Filtr Czerwony (P):</strong> klocek i trójkąt wyraźne, gwiazdka znika.</div>
            <div class="kl-cal-tip"><strong>🩹 Taśma (bez R/G):</strong> paleta złoto + koral + granat do gier akcji!</div>
          </div>
          <div class="kl-cal-panel" style="margin-top:12px;"><div class="kl-cal-slider-row" style="margin-bottom:0;"><label for="kl-sl-bg">Anti-Crosstalk</label><input id="kl-sl-bg" type="range" min="0" max="40" value="${prof.bgAntiCrosstalk}"/><span class="kl-cal-val" id="kl-v-bg">${prof.bgAntiCrosstalk}</span></div></div>
          <div class="kl-cal-grid2">
            <div class="kl-cal-panel">
              <h4>🟢 Oko Lewe — Zielony</h4>
              <div class="kl-cal-slider-row"><label>R</label><input id="kl-sl-lr" type="range" min="0" max="255" value="${prof.leftGreen.r}"/><span class="kl-cal-val" id="kl-v-lr">${prof.leftGreen.r}</span></div>
              <div class="kl-cal-slider-row"><label>G</label><input id="kl-sl-lg" type="range" min="0" max="255" value="${prof.leftGreen.g}"/><span class="kl-cal-val" id="kl-v-lg">${prof.leftGreen.g}</span></div>
              <div class="kl-cal-slider-row"><label>B</label><input id="kl-sl-lb" type="range" min="0" max="255" value="${prof.leftGreen.b}"/><span class="kl-cal-val" id="kl-v-lb">${prof.leftGreen.b}</span></div>
              <div class="kl-cal-slider-row" style="margin-bottom:0;"><label>Luminancja</label><input id="kl-sl-llum" type="range" min="10" max="100" value="${prof.leftGreen.luminance}"/><span class="kl-cal-val" id="kl-v-llum">${prof.leftGreen.luminance}%</span></div>
            </div>
            <div class="kl-cal-panel">
              <h4>🔴 Oko Prawe — Czerwony</h4>
              <div class="kl-cal-slider-row"><label>R</label><input id="kl-sl-rr" type="range" min="0" max="255" value="${prof.rightRed.r}"/><span class="kl-cal-val" id="kl-v-rr">${prof.rightRed.r}</span></div>
              <div class="kl-cal-slider-row"><label>G</label><input id="kl-sl-rg" type="range" min="0" max="255" value="${prof.rightRed.g}"/><span class="kl-cal-val" id="kl-v-rg">${prof.rightRed.g}</span></div>
              <div class="kl-cal-slider-row"><label>B</label><input id="kl-sl-rb" type="range" min="0" max="255" value="${prof.rightRed.b}"/><span class="kl-cal-val" id="kl-v-rb">${prof.rightRed.b}</span></div>
              <div class="kl-cal-slider-row" style="margin-bottom:0;"><label>Luminancja</label><input id="kl-sl-rlum" type="range" min="10" max="100" value="${prof.rightRed.luminance}"/><span class="kl-cal-val" id="kl-v-rlum">${prof.rightRed.luminance}%</span></div>
            </div>
          </div>
          <div class="kl-cal-toast" id="kl-cal-toast">${escapeHtml(statusMsg)}</div>
        </section>

        <section class="kl-cal-card">
          <div class="kl-cal-head">
            <div><h3 class="kl-cal-title">📏 Karta 8,5 cm (Rozmiar Fizyczny w mm)</h3><p class="kl-cal-sub">Przyłóż kartę płatniczą (85,6 mm) i dopasuj złotą ramkę — kluczowe dla <strong>Vernier mm</strong>, <strong>Stereopsji 3D</strong> i <strong>CPD Gabora</strong>!</p></div>
            <span class="kl-cal-badge">${cal.cardCalibrated ? '✅ Skalibrowano' : 'ℹ️ Zalecane'}</span>
          </div>
          <div class="kl-cal-card-stage">
            <div id="kl-cal-card-box" class="kl-cal-card-box" style="width:${cardWidthPx}px;height:${cardHeightPx}px;"><strong>💳 KARTA 8,56 cm</strong><span id="kl-cal-card-px" style="font-size:0.82rem;color:#ffe39d;margin-top:4px;">${cardWidthPx} px</span></div>
            <div class="kl-cal-row" style="width:100%;max-width:520px;"><input id="kl-sl-card" type="range" min="170" max="${maxCardPx}" value="${cardWidthPx}" style="flex:1;accent-color:#f4c45c;"/><button type="button" id="kl-cal-save-card" class="kl-cal-btn kl-cal-btn-gold">Zapisz ekran</button></div>
          </div>
          <div class="kl-cal-stats">
            <div class="kl-cal-stat"><div class="kl-cal-stat-k">Gęstość</div><div class="kl-cal-stat-v" id="kl-st-ppm">${cal.pxPerMm.toFixed(2)} px/mm (~${Math.round(cal.pxPerMm * 25.4)} PPI)</div></div>
            <div class="kl-cal-stat"><div class="kl-cal-stat-k">Mnożnik celów</div><div class="kl-cal-stat-v" id="kl-st-mult">×${sizeMult.toFixed(2)}</div></div>
            <div class="kl-cal-stat"><div class="kl-cal-stat-k">Cel Poz.1 / Poz.5–10</div><div class="kl-cal-stat-v" id="kl-st-mm">${targetL1Mm} / ${targetL5Mm} mm</div></div>
            <div class="kl-cal-stat"><div class="kl-cal-stat-k">Dystans oczu</div><div class="kl-cal-stat-v">${getRecommendedDistanceCm(touch)}</div></div>
          </div>
        </section>

        <section class="kl-cal-card">
          <div class="kl-cal-head">
            <div><h3 class="kl-cal-title">⚖️ Opcjonalna Kalibracja Gamma (dla Łatek Gabora w Taśmie!)</h3><p class="kl-cal-sub">Zmruż oczy lub cofnij się lekko od ekranu i przesuń suwak, aż <strong>lewa połowa (paski)</strong> i <strong>prawa połowa (szary)</strong> będą miały jednakową jasność. Domyślne <code>2.20</code> pasuje do większości ekranów.</p></div>
            <span class="kl-cal-badge">${cal.gammaCalibrated ? '✅ Ustawiono' : 'γ = 2.20 (domyślna)'}</span>
          </div>
          <div class="kl-cal-card-stage">
            <canvas id="kl-gamma-cv" class="kl-cal-gamma-cv"></canvas>
            <div class="kl-cal-row" style="width:100%;max-width:460px;">
              <span style="font-size:0.84rem;">γ</span>
              <input id="kl-sl-gamma" type="range" min="1.6" max="2.6" step="0.05" value="${cal.gamma.toFixed(2)}" style="flex:1;accent-color:#f4c45c;"/>
              <strong id="kl-v-gamma" style="color:#ffe39d;min-width:44px;text-align:right;">${cal.gamma.toFixed(2)}</strong>
              <button type="button" id="kl-save-gamma" class="kl-cal-btn kl-cal-btn-gold">Zapisz γ</button>
            </div>
            <div class="kl-cal-toast" id="kl-gamma-toast" style="margin-top:0;">${escapeHtml(gammaMsg)}</div>
          </div>
        </section>
      </div>`;

    bindEvents();
    drawOpticsPreview(container.querySelector('#kl-cal-canvas'));
    drawGammaPatch(container.querySelector('#kl-gamma-cv'), cal.gamma);
  }

  function updateActiveProfile(mutator, toast = '') {
    const copy = JSON.parse(JSON.stringify(getActiveProfile()));
    mutator(copy); upsertColorProfile(copy); statusMsg = toast;
    const t = container.querySelector('#kl-cal-toast'); if (t) t.textContent = statusMsg;
    drawOpticsPreview(container.querySelector('#kl-cal-canvas'));
    notifyChanged();
  }

  function bindEvents() {
    container.querySelector('#kl-cal-wiz-btn')?.addEventListener('click', openClinicalNullingWizard);
    container.querySelector('#kl-cal-profile-sel')?.addEventListener('change', (e) => { saveDeviceCalibration({ activeProfileId: e.target.value }); render(); notifyChanged(); });
    container.querySelector('#kl-cal-profile-name')?.addEventListener('change', (e) => { const v = e.target.value.trim(); if (v) { updateActiveProfile((p) => { p.name = v; }, 'Zapisano nazwę.'); render(); } });
    container.querySelector('#kl-cal-add')?.addEventListener('click', () => {
      const curr = getActiveProfile();
      upsertColorProfile({ ...JSON.parse(JSON.stringify(curr)), id: `custom-${Date.now()}`, name: `${curr.name.slice(0, 42)} (Kopia)`, builtin: false });
      statusMsg = 'Utworzono nowy profil.'; render(); notifyChanged();
    });
    container.querySelector('#kl-cal-del')?.addEventListener('click', () => { const c = getActiveProfile(); if (c.id === 'main-calibrated') return; deleteColorProfile(c.id); render(); notifyChanged(); });
    container.querySelector('#kl-cal-reset')?.addEventListener('click', () => { resetDeviceCalibration(); statusMsg = 'Przywrócono domyślne ustawienia.'; render(); notifyChanged(); });
    container.querySelectorAll('[data-preview]').forEach((b) => b.addEventListener('click', () => { saveDeviceCalibration({ previewMode: b.dataset.preview }); render(); notifyChanged(); }));

    container.querySelector('#kl-cal-test-lvl')?.addEventListener('input', (e) => {
      testLevel = Math.round(clamp(e.target.value, 1, 10, 3));
      const l = container.querySelector('#kl-cal-test-lvl-v'); if (l) l.textContent = `Poz. ${testLevel}`;
      drawOpticsPreview(container.querySelector('#kl-cal-canvas'));
    });

    container.querySelector('#kl-cal-bg-dark')?.addEventListener('click', () => { updateActiveProfile((p) => { if (p.bgMode !== 'dark') { p.bgMode = 'dark'; p.leftGreen = { ...DEFAULT_PROFILES[0].leftGreen }; p.rightRed = { ...DEFAULT_PROFILES[0].rightRed }; p.bgAntiCrosstalk = DEFAULT_PROFILES[0].bgAntiCrosstalk; } }); render(); });
    container.querySelector('#kl-cal-bg-light')?.addEventListener('click', () => { updateActiveProfile((p) => { if (p.bgMode !== 'light') { p.bgMode = 'light'; p.leftGreen = { ...DEFAULT_PROFILES[1].leftGreen }; p.rightRed = { ...DEFAULT_PROFILES[1].rightRed }; p.bgAntiCrosstalk = DEFAULT_PROFILES[1].bgAntiCrosstalk; } }); render(); });

    const bindSl = (id, vid, suf, fn) => {
      const el = container.querySelector(`#${id}`); const vl = container.querySelector(`#${vid}`);
      el?.addEventListener('input', () => { const n = Number(el.value); if (vl) vl.textContent = `${n}${suf}`; updateActiveProfile((p) => fn(p, n)); });
    };
    bindSl('kl-sl-bg', 'kl-v-bg', '', (p, v) => { p.bgAntiCrosstalk = v; });
    bindSl('kl-sl-lr', 'kl-v-lr', '', (p, v) => { p.leftGreen.r = v; });
    bindSl('kl-sl-lg', 'kl-v-lg', '', (p, v) => { p.leftGreen.g = v; });
    bindSl('kl-sl-lb', 'kl-v-lb', '', (p, v) => { p.leftGreen.b = v; });
    bindSl('kl-sl-llum', 'kl-v-llum', '%', (p, v) => { p.leftGreen.luminance = v; });
    bindSl('kl-sl-rr', 'kl-v-rr', '', (p, v) => { p.rightRed.r = v; });
    bindSl('kl-sl-rg', 'kl-v-rg', '', (p, v) => { p.rightRed.g = v; });
    bindSl('kl-sl-rb', 'kl-v-rb', '', (p, v) => { p.rightRed.b = v; });
    bindSl('kl-sl-rlum', 'kl-v-rlum', '%', (p, v) => { p.rightRed.luminance = v; });

    const cardSl = container.querySelector('#kl-sl-card');
    cardSl?.addEventListener('input', () => {
      const wPx = Number(cardSl.value);
      const box = container.querySelector('#kl-cal-card-box'); const pxLbl = container.querySelector('#kl-cal-card-px');
      if (box) { box.style.width = `${wPx}px`; box.style.height = `${Math.round(wPx * 0.6306)}px`; }
      if (pxLbl) pxLbl.textContent = `${wPx} px`;
      const ppm = computePxPerMmFromCard(wPx);
      const estW = Math.min(820, Math.max(320, (window.innerWidth || 900) - 48));
      const mult = computeSizeMult(ppm, estW);
      const mmP = (estW / ppm) / CW;
      const stPpm = container.querySelector('#kl-st-ppm'); if (stPpm) stPpm.textContent = `${ppm.toFixed(2)} px/mm (~${Math.round(ppm * 25.4)} PPI)`;
      const stMult = container.querySelector('#kl-st-mult'); if (stMult) stMult.textContent = `×${mult.toFixed(2)}`;
      const stMm = container.querySelector('#kl-st-mm'); if (stMm) stMm.textContent = `${(getTargetDiameter(1, mult) * mmP).toFixed(1)} / ${(getTargetDiameter(5, mult) * mmP).toFixed(1)} mm`;
    });
    container.querySelector('#kl-cal-save-card')?.addEventListener('click', () => {
      const ppm = computePxPerMmFromCard(Number(cardSl?.value || 324));
      saveDeviceCalibration({ pxPerMm: ppm, cardCalibrated: true });
      statusMsg = `Zapisano kartę (${ppm.toFixed(2)} px/mm).`; render(); notifyChanged();
    });

    const gSl = container.querySelector('#kl-sl-gamma');
    gSl?.addEventListener('input', () => {
      const g = Number(gSl.value);
      const lbl = container.querySelector('#kl-v-gamma'); if (lbl) lbl.textContent = g.toFixed(2);
      drawGammaPatch(container.querySelector('#kl-gamma-cv'), g);
    });
    container.querySelector('#kl-save-gamma')?.addEventListener('click', () => {
      const g = Number(clamp(gSl?.value, 1.6, 2.6, 2.2).toFixed(2));
      saveDeviceCalibration({ gamma: g, gammaCalibrated: true });
      gammaMsg = `Zapisano lokalną Gammę γ = ${g.toFixed(2)}.`;
      render(); notifyChanged();
    });
  }

  const onResize = () => {
    drawOpticsPreview(container.querySelector('#kl-cal-canvas'));
    drawGammaPatch(container.querySelector('#kl-gamma-cv'), loadDeviceCalibration().gamma);
  };
  window.addEventListener('resize', onResize);
  render();
  return function destroy() { window.removeEventListener('resize', onResize); };
}