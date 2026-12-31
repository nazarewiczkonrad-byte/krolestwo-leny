/**
 * Królestwo Leny v19.3 — Moduł Bezpieczeństwa Oczu, Higieny Terapii i Detekcji Filtra Żółtego
 * Obsługuje oba tryby: Okulary R/G ('dichoptic') oraz Matowa Biała Taśma ('patch')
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
  recordPatchSelfCheck,
  addBonusDailyMinutes,
  setSelectedTherapyMode
} from './storage.js';
import {
  computePalette,
  clearBoard,
  drawFusionAnchors,
  drawCircle,
  drawShapeByName
} from './optics.js';
import { openPinModal } from './settings.js';
import { getGlassesSvg } from './modegate.js';

const SHAPES = Object.freeze([
  { id: 'star', label: '★ Gwiazdka' },
  { id: 'square', label: '■ Kwadrat' },
  { id: 'triangle', label: '▲ Trójkąt' },
  { id: 'heart', label: '♥ Serce' }
]);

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

export function hasPassedPatchCheckInSession() {
  const pet = loadPetState();
  const ts = Number(pet.daily?.patchCheckPassedAt) || 0;
  return Boolean(ts && (Date.now() - ts) < 25 * 60 * 1000);
}

export function isEveningHours() {
  return (new Date()).getHours() >= 20;
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function isTouchDevice() {
  return (typeof window !== 'undefined') && ('ontouchstart' in window || (navigator.maxTouchPoints || 0) > 0);
}

function ensureSafetyStyles() {
  if (document.getElementById('kl-safe-styles')) return;
  const style = document.createElement('style');
  style.id = 'kl-safe-styles';
  style.textContent = `
    .kl-safe-overlay { position:fixed; inset:0; z-index:9988; background:rgba(6,10,24,.88); backdrop-filter:blur(8px); display:flex; align-items:center; justify-content:center; padding:16px; touch-action:manipulation; }
    .kl-safe-card { width:100%; max-width:540px; max-height:94vh; overflow-y:auto; box-sizing:border-box; background:linear-gradient(155deg,rgba(22,31,58,.96),rgba(12,18,36,.98)); border:1.5px solid rgba(246,206,114,.44); border-radius:22px; padding:20px; color:#f8f5ec; box-shadow:0 20px 50px rgba(0,0,0,.55); text-align:center; }
    .kl-safe-title { margin:0 0 6px; font-size:1.22rem; font-weight:800; color:#ffe39d; }
    .kl-safe-text { margin:0 0 12px; font-size:0.91rem; color:#ced9f2; line-height:1.48; }
    .kl-safe-canvas-wrap { width:100%; max-width:380px; margin:0 auto 10px; border-radius:16px; overflow:hidden; border:2px solid rgba(246,206,114,.36); background:#060606; }
    .kl-safe-canvas { display:block; width:100%; height:auto; aspect-ratio:380 / 230; }
    .kl-safe-grid { display:grid; grid-template-columns:repeat(2,1fr); gap:10px; margin-bottom:10px; }
    .kl-safe-btn { appearance:none; border:1.5px solid rgba(246,206,114,.42); background:linear-gradient(180deg,rgba(48,66,116,.92),rgba(27,40,76,.96)); color:#fff8e7; font-weight:800; font-size:0.96rem; padding:11px 14px; border-radius:14px; cursor:pointer; touch-action:manipulation; }
    .kl-safe-btn:disabled { opacity:.48; cursor:not-allowed; }
    .kl-safe-btn-gold { background:linear-gradient(180deg,#f3c45f,#cc9129); color:#1c1304; border-color:#ffeaad; }
    .kl-safe-btn-soft { background:rgba(15,22,44,.85); border-color:rgba(255,255,255,.22); color:#d6dff5; font-size:0.86rem; }
    .kl-safe-msg { min-height:20px; margin:8px 0; font-size:0.86rem; font-weight:700; color:#ffd996; line-height:1.4; }
    .kl-safe-note { background:rgba(246,206,114,.12); border:1px solid rgba(246,206,114,.34); border-radius:13px; padding:9px 12px; font-size:0.82rem; color:#ffe6aa; margin:8px 0 10px; line-height:1.4; }
    .kl-safe-swatch { display:flex; align-items:center; justify-content:center; gap:10px; margin:0 auto 10px; max-width:380px; background:rgba(10,16,34,.82); border:1px solid rgba(255,255,255,.16); border-radius:12px; padding:6px 10px; font-size:0.78rem; color:#dbeafe; }
    .kl-safe-white { width:34px; height:18px; border-radius:5px; background:#f8fafc; border:1px solid #0f172a; flex-shrink:0; }
    .kl-safe-timer-ring { width:126px; height:126px; margin:12px auto 14px; border-radius:50%; border:5px solid rgba(246,206,114,.35); background:radial-gradient(circle at 35% 30%,rgba(56,94,152,.45),rgba(14,22,46,.9)); display:flex; flex-direction:column; align-items:center; justify-content:center; }
    .kl-safe-timer-num { font-size:2.3rem; font-weight:900; color:#ffe39d; font-variant-numeric:tabular-nums; line-height:1; }
    .kl-safe-timer-unit { font-size:0.78rem; color:#b7c8ec; margin-top:4px; }
    .kl-safe-foot { display:flex; justify-content:center; gap:10px; flex-wrap:wrap; margin-top:12px; }
  `;
  document.head.appendChild(style);
}

function pickRandomShape(excludeId = null) {
  const pool = excludeId ? SHAPES.filter((s) => s.id !== excludeId) : SHAPES;
  return pool[Math.floor(Math.random() * pool.length)];
}

export function checkPreRoundSafety(therapyMode = 'dichoptic') {
  const mode = therapyMode === 'patch' ? 'patch' : 'dichoptic';
  const cfg = loadParentConfig();
  if (cfg.testMode) return { status: 'ok', testMode: true, therapyMode: mode };
  const pet = loadPetState();
  const daily = getDailyLimitStatus(pet, cfg, mode);
  if (daily.reached) return { status: 'daily_limit', daily, therapyMode: mode };
  if (daily.needsBreak202020) return { status: 'break_202020', daily, therapyMode: mode };
  if (mode === 'patch') {
    return hasPassedPatchCheckInSession()
      ? { status: 'ok', daily, therapyMode: mode }
      : { status: 'patch_check', daily, therapyMode: mode };
  }
  if (cfg.requireFourShapeTest && !hasPassedFourShapeInSession()) {
    return { status: 'four_shape_test', daily, therapyMode: mode };
  }
  return { status: 'ok', daily, therapyMode: mode };
}

export function openPatchSelfCheckModal({ onPass, onSwitchToDichoptic, onCancel } = {}) {
  ensureSafetyStyles();
  const touch = isTouchDevice();
  const late = isEveningHours();
  const overlay = document.createElement('div');
  overlay.className = 'kl-safe-overlay';
  document.body.appendChild(overlay);
  const close = () => overlay.parentNode?.removeChild(overlay);

  overlay.innerHTML = `
    <div class="kl-safe-card" role="dialog" aria-modal="true" aria-label="Sprawdzenie taśmy matowej">
      <h3 class="kl-safe-title">🩹 Gotowa do treningu w taśmie?</h3>
      <div style="display:flex;justify-content:center;margin:8px 0 10px;">${getGlassesSvg('patch', 190)}</div>
      <p class="kl-safe-text">
        • Czy biała matowa taśma jest na <strong>PRAWYM oku</strong>? (nie podglądamy!)<br/>
        • 📏 ${touch ? 'Trzymaj telefon na wyprostowaną rękę (<strong>~38–40 cm</strong>).' : 'Usiądź wygodnie (<strong>~55 cm</strong> od monitora).'}<br/>
        ${touch ? '• ☀️ Ustaw <strong>jasność ekranu na ok. 75–85%</strong> i wyłącz <em>Tryb czytania</em> (żółty filtr).' : ''}
      </p>
      ${late ? '<div class="kl-safe-note">🌙 <strong>Wieczór:</strong> włącz lampkę w pokoju, żeby kontrast na ekranie nie raził oczu!</div>' : ''}
      <div class="kl-safe-foot" style="flex-direction:column;">
        <button type="button" class="kl-safe-btn kl-safe-btn-gold" id="kl-pc-ok">✅ Tak, taśma na prawym oku i ekran gotowy — gram!</button>
        <button type="button" class="kl-safe-btn kl-safe-btn-soft" id="kl-pc-switch">👓 Mam teraz okulary czerwono-zielone</button>
        <button type="button" class="kl-safe-btn kl-safe-btn-soft" id="kl-pc-cancel">Wróć</button>
      </div>
    </div>`;

  overlay.querySelector('#kl-pc-ok')?.addEventListener('click', () => { recordPatchSelfCheck(); close(); onPass?.(); });
  overlay.querySelector('#kl-pc-switch')?.addEventListener('click', () => { setSelectedTherapyMode('dichoptic'); close(); onSwitchToDichoptic?.(); });
  overlay.querySelector('#kl-pc-cancel')?.addEventListener('click', () => { close(); onCancel?.(); });
}

export function openFourShapeTestModal({ onPass, onCancel, onContrastLowered, onSwitchToPatch } = {}) {
  ensureSafetyStyles();
  const overlay = document.createElement('div');
  overlay.className = 'kl-safe-overlay';
  document.body.appendChild(overlay);
  let currentShape = pickRandomShape(null);
  let feedback = ''; let suggestLower = false; let mistakes = 0; let showFilterHelp = false;
  const close = () => overlay.parentNode?.removeChild(overlay);

  function drawTestCanvas(canvas) {
    if (!canvas) return;
    const ctx = canvas.getContext('2d'); if (!ctx) return;
    const cfg = loadParentConfig();
    const col = computePalette(getActiveProfile(), {
      level: 1, rightEyeContrast: cfg.rightEyeContrast, scaleTargetContrast: false,
      allowRoleRotation: cfg.allowRoleRotation, rolesSwapped: cfg.rolesSwapped,
      previewMode: 'anaglyph', therapyMode: 'dichoptic'
    });
    clearBoard(ctx, col, 380, 230);
    drawFusionAnchors(ctx, col, { w: 380, h: 230 });
    drawCircle(ctx, 190, 115, 74, null, col.obstacle, 10);
    drawShapeByName(ctx, currentShape.id, 190, 115, 42, col.target, null);
  }

  function render() {
    const cfg = loadParentConfig();
    const touch = isTouchDevice();
    const late = isEveningHours();
    const lowerTarget = Math.max(20, cfg.rightEyeContrast - 10);
    overlay.innerHTML = `
      <div class="kl-safe-card" role="dialog" aria-modal="true" aria-label="Test 4 Kształtów">
        <h3 class="kl-safe-title">👓 Szybki Test Okularów R/G</h3>
        <p class="kl-safe-text">
          Załóż okulary <strong>L-Zielony / P-Czerwony</strong>. Jaki kształt widzisz <strong>w środku kółka</strong>?
        </p>
        <div class="kl-safe-canvas-wrap"><canvas id="kl-safe-4shape-cv" class="kl-safe-canvas" width="380" height="230"></canvas></div>
        ${touch ? `
          <div class="kl-safe-swatch">
            <span class="kl-safe-white" aria-hidden="true"></span>
            <span style="text-align:left;flex:1;">Pasek kontrolny bieli: powinien być śnieżnobiały (<strong>bez żółtego filtra</strong>), jasność ~80%.</span>
            <button type="button" class="kl-safe-btn kl-safe-btn-soft" id="kl-safe-filter-help" style="padding:5px 8px;font-size:0.74rem;">🟡 Żółty?</button>
          </div>
          ${showFilterHelp ? `<div class="kl-safe-note" style="text-align:left;"><strong>Jak wyłączyć żółty filtr przed grą R/G:</strong><br/>• <b>Xiaomi 17 (HyperOS):</b> Zsuń pasek z prawego górnego rogu → wyłącz <em>Tryb czytania</em> i ustaw jasność ok. 80%.<br/>• <b>Motorola Edge 30 Neo:</b> Zsuń pasek powiadomień → wyłącz <em>Podświetlenie nocne</em>.</div>` : ''}
        ` : ''}
        <div class="kl-safe-grid">${SHAPES.map((s) => `<button type="button" class="kl-safe-btn" data-shape="${s.id}">${s.label}</button>`).join('')}</div>
        <button type="button" class="kl-safe-btn kl-safe-btn-soft" id="kl-safe-empty" style="width:100%;">○ Widzę puste kółko</button>
        <div class="kl-safe-msg">${escapeHtml(feedback)}</div>
        ${suggestLower && cfg.rightEyeContrast > 20 ? `<div style="margin-bottom:8px;"><button type="button" class="kl-safe-btn kl-safe-btn-gold" id="kl-safe-lower">📉 Obniż kontrast Oka P o 10% (${cfg.rightEyeContrast}% → ${lowerTarget}%)</button></div>` : ''}
        ${mistakes >= 2 ? `<div style="margin-bottom:8px;"><button type="button" class="kl-safe-btn kl-safe-btn-soft" id="kl-safe-to-patch">🩹 Może masz zaklejone prawe oko? Przełącz na Taśmę!</button></div>` : ''}
        ${late ? '<div class="kl-safe-note">🌙 Wieczór — włącz lampkę w pokoju!</div>' : ''}
        <div class="kl-safe-foot"><button type="button" class="kl-safe-btn kl-safe-btn-soft" id="kl-safe-cancel">Wróć</button></div>
      </div>`;
    drawTestCanvas(overlay.querySelector('#kl-safe-4shape-cv'));
    overlay.querySelector('#kl-safe-filter-help')?.addEventListener('click', () => { showFilterHelp = !showFilterHelp; render(); });
    overlay.querySelectorAll('[data-shape]').forEach((b) => b.addEventListener('click', () => {
      if (b.dataset.shape === currentShape.id) { lastFourShapePassTs = Date.now(); lastFourShapePassContrast = loadParentConfig().rightEyeContrast; close(); onPass?.(); return; }
      mistakes += 1; currentShape = pickRandomShape(currentShape.id); suggestLower = true;
      feedback = 'Spróbuj jeszcze raz — kształt został zmieniony.'; render();
    }));
    overlay.querySelector('#kl-safe-empty')?.addEventListener('click', () => { mistakes += 1; currentShape = pickRandomShape(currentShape.id); suggestLower = true; feedback = 'Oko Lewe odpoczywa! Sprawdź okulary lub obniż kontrast Oka P.'; render(); });
    overlay.querySelector('#kl-safe-lower')?.addEventListener('click', () => { const nv = Math.round(clamp(loadParentConfig().rightEyeContrast - 10, 20, 100, 50)); saveParentConfig({ rightEyeContrast: nv }); resetFourShapeSessionPass(); currentShape = pickRandomShape(currentShape.id); feedback = `Obniżono kontrast Oka P do ${nv}%.`; onContrastLowered?.(nv); render(); });
    overlay.querySelector('#kl-safe-to-patch')?.addEventListener('click', () => { setSelectedTherapyMode('patch'); close(); onSwitchToPatch?.(); });
    overlay.querySelector('#kl-safe-cancel')?.addEventListener('click', () => { close(); onCancel?.(); });
  }

  render();
}

export function openBreak202020Modal({ onComplete, onSkipByParent } = {}) {
  ensureSafetyStyles();
  const daily = getDailyLimitStatus(loadPetState(), loadParentConfig(), 'dichoptic');
  const overlay = document.createElement('div');
  overlay.className = 'kl-safe-overlay';
  document.body.appendChild(overlay);
  let remaining = 20; let completed = false; let timerId = null;

  const cleanup = () => { if (timerId !== null) { window.clearInterval(timerId); timerId = null; } overlay.parentNode?.removeChild(overlay); };

  function render() {
    overlay.innerHTML = `
      <div class="kl-safe-card" role="dialog" aria-modal="true" aria-label="Przerwa 20-20-20">
        <h3 class="kl-safe-title">🌿 Przerwa dla Oczu 20-20-20</h3>
        <p class="kl-safe-text">
          Popatrz przez <strong>20 sekund daleko przez okno</strong>, zamrugaj i <strong>odsuń ekran</strong>.<br/>
          Twoje oczy odpoczną, a Ty zdobędziesz bonus!
        </p>
        ${daily.totalScreenWarnReached ? '<div class="kl-safe-note">⚠️ Dziś oczy pracowały już długo przy ekranie — po tej rundzie zrób dłuższą przerwę bez ekranu!</div>' : ''}
        <div class="kl-safe-timer-ring">
          <div class="kl-safe-timer-num" id="kl-b20-num">${remaining}</div>
          <div class="kl-safe-timer-unit">${completed ? 'GOTOWE!' : 'sekund'}</div>
        </div>
        <div class="kl-safe-msg">${completed ? '✨ Brawo! +15 Monet, +5 Mocy i +2 Emeraldy!' : 'Odpoczynek wzmacnia super-wzrok!'}</div>
        <div class="kl-safe-foot">
          <button type="button" class="kl-safe-btn kl-safe-btn-gold" id="kl-b20-done" ${completed ? '' : 'disabled'}>✨ Oczy wypoczęte — gram dalej!</button>
          ${!completed ? '<button type="button" class="kl-safe-btn kl-safe-btn-soft" id="kl-b20-skip">🔒 Pomiń (PIN)</button>' : ''}
        </div>
      </div>`;
    overlay.querySelector('#kl-b20-done')?.addEventListener('click', () => { if (!completed) return; cleanup(); onComplete?.(); });
    overlay.querySelector('#kl-b20-skip')?.addEventListener('click', () => {
      openPinModal({
        title: 'Pominięcie przerwy 20-20-20', subtitle: 'Wpisz PIN Rodzica, aby pominąć przerwę.',
        onSuccess: () => { recordBreak202020(); cleanup(); (onSkipByParent || onComplete)?.(); }
      });
    });
  }

  render();
  timerId = window.setInterval(() => {
    remaining = Math.max(0, remaining - 1);
    const numEl = overlay.querySelector('#kl-b20-num'); if (numEl) numEl.textContent = String(remaining);
    if (remaining <= 0 && !completed) { completed = true; window.clearInterval(timerId); timerId = null; recordBreak202020(); render(); }
  }, 1000);
}

export function openDailyLimitModal({ therapyMode = 'dichoptic', onBonusAdded, onSwitchMode, onClose } = {}) {
  ensureSafetyStyles();
  const isPatch = therapyMode === 'patch';
  const daily = getDailyLimitStatus(loadPetState(), loadParentConfig(), therapyMode);
  const overlay = document.createElement('div');
  overlay.className = 'kl-safe-overlay';
  document.body.appendChild(overlay);
  const close = () => overlay.parentNode?.removeChild(overlay);

  overlay.innerHTML = `
    <div class="kl-safe-card" role="dialog" aria-modal="true" aria-label="Dzienny limit czasu gry">
      <h3 class="kl-safe-title">
        ${isPatch ? `🩹 Trening ekranowy w taśmie (${daily.totalLimitMin} min) gotowy!` : `🌙 Trening w okularach R/G (${daily.totalLimitMin} min) gotowy!`}
      </h3>
      <p class="kl-safe-text">
        ${isPatch
          ? 'Piękna praca Oka Lewego! Resztę czasu w taśmie pobaw się klockami, porysuj albo wyjdź na dwór! 🌳'
          : 'Wspaniała robota dzisiaj! Oczy zasłużyły na odpoczynek — wróć do Królestwa po swoje karty i skarby.'}
      </p>
      <div class="kl-safe-foot" style="flex-direction:column;">
        <button type="button" class="kl-safe-btn kl-safe-btn-gold" id="kl-lim-close">🏠 Wróć do Królestwa</button>
        ${typeof onSwitchMode === 'function' ? `<button type="button" class="kl-safe-btn kl-safe-btn-soft" id="kl-lim-switch">${isPatch ? '👓 Przełącz na Okulary R/G' : '🩹 Przełącz na Taśmę Matową'}</button>` : ''}
        <button type="button" class="kl-safe-btn kl-safe-btn-soft" id="kl-lim-more">🔒 Rodzic: +10 min dziś</button>
      </div>
    </div>`;

  overlay.querySelector('#kl-lim-close')?.addEventListener('click', () => { close(); onClose?.(); });
  overlay.querySelector('#kl-lim-switch')?.addEventListener('click', () => { close(); onSwitchMode?.(isPatch ? 'dichoptic' : 'patch'); });
  overlay.querySelector('#kl-lim-more')?.addEventListener('click', () => {
    openPinModal({
      title: 'Dodatkowy czas na dziś', subtitle: `Dodaj +10 min wyłącznie na dziś (${isPatch ? 'Tryb Taśmy' : 'Tryb R/G'}).`,
      onSuccess: () => { addBonusDailyMinutes(10, therapyMode); close(); onBonusAdded?.(); }
    });
  });
}

export function createVisibilityGuard({ onPause, onResumeHint } = {}) {
  const handleVisibility = () => { if (document.hidden) onPause?.('visibilitychange'); else onResumeHint?.(); };
  const handleBlur = () => onPause?.('blur');
  const handlePageHide = () => onPause?.('pagehide');
  document.addEventListener('visibilitychange', handleVisibility);
  window.addEventListener('blur', handleBlur);
  window.addEventListener('pagehide', handlePageHide);
  return function destroy() {
    document.removeEventListener('visibilitychange', handleVisibility);
    window.removeEventListener('blur', handleBlur);
    window.removeEventListener('pagehide', handlePageHide);
  };
}

export function isPortraitSmallScreen() {
  return typeof window !== 'undefined' && window.innerWidth < window.innerHeight && window.innerWidth < 760;
}

export function getSafetyCalibrationSnapshot() {
  const cal = loadDeviceCalibration(); const cfg = loadParentConfig();
  return { pxPerMm: cal.pxPerMm, gamma: cal.gamma, rightEyeContrast: cfg.rightEyeContrast, testMode: cfg.testMode };
}