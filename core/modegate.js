/**
 * Królestwo Leny — Obrazkowy Wybór 3 Trybów Okularów (SVG: R/G vs Matowa Taśma vs Zwykłe korekcyjne)
 * Krok 12.1 (v7.1) | Czysty ES Module | Ochrona przed udawaną terapią w zwykłych okularach
 *
 * Tryb 1 ('dichoptic'): Okulary korekcyjne + anaglifowe (L-Zielony / P-Czerwony)
 * Tryb 2 ('patch'):     Prawa szybka zaklejona białą matową taśmą (9 PL + 8 Akcji)
 * Tryb 3 ('normal'):    Zwykłe okulary korekcyjne — WYŁĄCZNIE kolorowy Pou i Nagrody (gry zablokowane!)
 */

import {
  loadParentConfig,
  loadPetState,
  getDailyLimitStatus,
  loadUiState,
  setSelectedGlassesMode
} from './storage.js';
import { openPinModal, isParentUnlocked } from './settings.js';
import { hapticTap } from './haptics.js';

function formatMinSec(sec) {
  const s = Math.max(0, Math.floor(Number(sec) || 0));
  return `${Math.floor(s / 60)} min`;
}

function isTouchDevice() {
  return (typeof window !== 'undefined') && ('ontouchstart' in window || (navigator.maxTouchPoints || 0) > 0);
}

/**
 * Czytelna wektorowa ilustracja okularów:
 * - 'dichoptic': lewa szybka ZIELONA, prawa szybka CZERWONA
 * - 'patch':     lewa szybka PRZEZROCZYSTA, prawa zaklejona BIAŁĄ MATOWĄ TAŚMĄ
 * - 'normal':    obie szybki czyste, przejrzyste (zwykłe korekcyjne — tylko Pou!)
 */
export function getGlassesSvg(mode = 'dichoptic', widthPx = 156) {
  const h = Math.round(widthPx * 0.42);
  if (mode === 'patch') {
    return `
      <svg width="${widthPx}" height="${h}" viewBox="0 0 220 92" aria-hidden="true" style="display:block;max-width:100%;height:auto;">
        <path d="M10 38 L24 30 M210 38 L196 30" stroke="#9fb1cf" stroke-width="5" stroke-linecap="round"/>
        <rect x="22" y="18" width="76" height="56" rx="22" fill="rgba(130,195,255,0.22)" stroke="#e8ecf5" stroke-width="5"/>
        <path d="M36 30 L52 30 M36 38 L44 38" stroke="rgba(255,255,255,0.68)" stroke-width="3.5" stroke-linecap="round"/>
        <circle cx="60" cy="46" r="10" fill="rgba(246,207,101,0.85)"/>
        <path d="M98 42 Q110 30 122 42" fill="none" stroke="#e8ecf5" stroke-width="5" stroke-linecap="round"/>
        <rect x="122" y="18" width="76" height="56" rx="22" fill="#e9eef5" fill-opacity="0.90" stroke="#cbd5e6" stroke-width="5"/>
        <path d="M134 26 L186 64 M148 22 L194 56 M128 40 L170 70 M166 22 L194 42" stroke="#ffffff" fill-opacity="0.72" stroke-opacity="0.72" stroke-width="4" stroke-linecap="round"/>
        <rect x="118" y="29" width="84" height="34" rx="8" fill="#f7f9fc" fill-opacity="0.72" stroke="#b9c6da" stroke-width="1.8" stroke-dasharray="5 3"/>
        <circle cx="160" cy="46" r="11" fill="rgba(255,244,196,0.65)"/>
        <text x="60" y="88" text-anchor="middle" fill="#a8d8ff" font-size="12" font-weight="800" font-family="system-ui,sans-serif">L (ćwiczy!)</text>
        <text x="160" y="88" text-anchor="middle" fill="#dce5f2" font-size="12" font-weight="800" font-family="system-ui,sans-serif">P (taśma)</text>
      </svg>`;
  }

  if (mode === 'normal') {
    return `
      <svg width="${widthPx}" height="${h}" viewBox="0 0 220 92" aria-hidden="true" style="display:block;max-width:100%;height:auto;">
        <path d="M10 38 L24 30 M210 38 L196 30" stroke="#f5ca64" stroke-width="5" stroke-linecap="round"/>
        <rect x="22" y="18" width="76" height="56" rx="22" fill="rgba(148,215,255,0.28)" stroke="#ffe59d" stroke-width="5"/>
        <path d="M36 30 L56 30 M36 39 L46 39" stroke="rgba(255,255,255,0.75)" stroke-width="3.5" stroke-linecap="round"/>
        <path d="M98 42 Q110 30 122 42" fill="none" stroke="#ffe59d" stroke-width="5" stroke-linecap="round"/>
        <rect x="122" y="18" width="76" height="56" rx="22" fill="rgba(148,215,255,0.28)" stroke="#ffe59d" stroke-width="5"/>
        <path d="M136 30 L156 30 M136 39 L146 39" stroke="rgba(255,255,255,0.75)" stroke-width="3.5" stroke-linecap="round"/>
        <text x="110" y="88" text-anchor="middle" fill="#ffe5a3" font-size="12" font-weight="800" font-family="system-ui,sans-serif">Zwykłe (tylko Pou)</text>
      </svg>`;
  }

  return `
    <svg width="${widthPx}" height="${h}" viewBox="0 0 220 92" aria-hidden="true" style="display:block;max-width:100%;height:auto;">
      <path d="M10 38 L24 30 M210 38 L196 30" stroke="#d9c698" stroke-width="5" stroke-linecap="round"/>
      <rect x="22" y="18" width="76" height="56" rx="22" fill="#21c46d" fill-opacity="0.86" stroke="#f5f1e6" stroke-width="5"/>
      <path d="M36 30 L56 30 M36 39 L46 39" stroke="rgba(255,255,255,0.58)" stroke-width="3.5" stroke-linecap="round"/>
      <path d="M98 42 Q110 30 122 42" fill="none" stroke="#f5f1e6" stroke-width="5" stroke-linecap="round"/>
      <rect x="122" y="18" width="76" height="56" rx="22" fill="#e5484d" fill-opacity="0.86" stroke="#f5f1e6" stroke-width="5"/>
      <path d="M136 30 L156 30 M136 39 L146 39" stroke="rgba(255,255,255,0.58)" stroke-width="3.5" stroke-linecap="round"/>
      <text x="60" y="88" text-anchor="middle" fill="#7be8a8" font-size="12" font-weight="800" font-family="system-ui,sans-serif">L (zielony)</text>
      <text x="160" y="88" text-anchor="middle" fill="#ff989b" font-size="12" font-weight="800" font-family="system-ui,sans-serif">P (czerwony)</text>
    </svg>`;
}

function ensureModeGateStyles() {
  if (document.getElementById('kl-mg-styles')) return;
  const style = document.createElement('style');
  style.id = 'kl-mg-styles';
  style.textContent = `
    .kl-mg-overlay { position:fixed; inset:0; z-index:9986; background:rgba(6,10,24,.90); backdrop-filter:blur(8px); display:flex; align-items:center; justify-content:center; padding:14px; touch-action:manipulation; }
    .kl-mg-card { width:100%; max-width:740px; max-height:94vh; overflow-y:auto; box-sizing:border-box; background:linear-gradient(155deg,rgba(22,31,58,.96),rgba(12,18,36,.98)); border:1.5px solid rgba(246,206,114,.48); border-radius:24px; padding:20px; color:#f8f5ec; text-align:center; box-shadow:0 22px 54px rgba(0,0,0,.6); }
    .kl-mg-title { margin:0 0 6px; font-size:1.28rem; font-weight:900; color:#ffe39d; }
    .kl-mg-sub { margin:0 0 14px; font-size:0.9rem; color:#c8d5f2; line-height:1.45; }
    .kl-mg-grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,205px),1fr)); gap:11px; }
    .kl-mg-opt { appearance:none; width:100%; box-sizing:border-box; text-align:center; background:rgba(13,20,42,.88); border:2px solid rgba(255,255,255,.18); border-radius:20px; padding:15px 11px; color:#f8f5ec; cursor:pointer; touch-action:manipulation; display:flex; flex-direction:column; align-items:center; gap:8px; transition:transform .12s, border-color .15s; }
    .kl-mg-opt:hover { transform:translateY(-2px); border-color:#ffd978; }
    .kl-mg-opt.active-rg { border-color:#68e09e; background:linear-gradient(160deg,rgba(22,58,48,.68),rgba(15,22,46,.92)); }
    .kl-mg-opt.active-patch { border-color:#98c8ff; background:linear-gradient(160deg,rgba(28,48,82,.72),rgba(15,22,46,.92)); }
    .kl-mg-opt.active-norm { border-color:#ffd978; background:linear-gradient(160deg,rgba(68,52,24,.68),rgba(15,22,46,.92)); }
    .kl-mg-opt strong { font-size:1.02rem; color:#ffe6a6; }
    .kl-mg-opt span { font-size:0.81rem; color:#cbd8f4; line-height:1.38; }
    .kl-mg-pill { display:inline-block; padding:4px 10px; border-radius:999px; font-size:0.75rem; font-weight:800; background:rgba(255,255,255,.1); color:#e7eeff; }
    .kl-mg-hint { margin-top:12px; padding:9px 12px; border-radius:12px; background:rgba(246,206,114,.12); border:1px solid rgba(246,206,114,.34); font-size:0.82rem; color:#ffe6aa; line-height:1.4; }
    .kl-mg-strip { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,195px),1fr)); gap:9px; width:100%; box-sizing:border-box; }
    .kl-mg-mini { appearance:none; width:100%; box-sizing:border-box; display:flex; align-items:center; gap:9px; text-align:left; background:rgba(13,20,42,.85); border:1.5px solid rgba(255,255,255,.16); border-radius:16px; padding:9px 11px; color:#f8f5ec; cursor:pointer; touch-action:manipulation; }
    .kl-mg-mini.selected-rg { border-color:#68e09e; background:linear-gradient(155deg,rgba(22,58,48,.7),rgba(15,22,46,.92)); }
    .kl-mg-mini.selected-patch { border-color:#98c8ff; background:linear-gradient(155deg,rgba(28,48,82,.72),rgba(15,22,46,.92)); }
    .kl-mg-mini.selected-norm { border-color:#ffd978; background:linear-gradient(155deg,rgba(68,52,24,.7),rgba(15,22,46,.92)); }
    .kl-mg-mini-txt strong { display:block; font-size:0.88rem; color:#ffe5a3; }
    .kl-mg-mini-txt span { display:block; font-size:0.75rem; color:#c0cef0; }
    .kl-mg-cancel { margin-top:12px; appearance:none; border:1px solid rgba(255,255,255,.22); background:rgba(18,26,52,.86); color:#dbe5ff; padding:8px 16px; border-radius:12px; font-weight:700; cursor:pointer; }
  `;
  document.head.appendChild(style);
}

function guardModeChange(nextMode, onAllowed) {
  hapticTap();
  if (nextMode === 'normal') {
    setSelectedGlassesMode('normal');
    onAllowed?.('normal');
    return;
  }
  const cfg = loadParentConfig();
  const curr = loadUiState().lastTherapyMode;
  if (nextMode === curr || cfg.allowSelfModeSwitch || isParentUnlocked()) {
    setSelectedGlassesMode(nextMode);
    onAllowed?.(nextMode);
    return;
  }
  openPinModal({
    title: 'Zmiana trybu okularów',
    subtitle: 'Rodzic zablokował samodzielną zmianę trybu. Wpisz PIN, aby przełączyć.',
    onSuccess: () => {
      setSelectedGlassesMode(nextMode);
      onAllowed?.(nextMode);
    }
  });
}

/**
 * Pełnoekranowy obrazkowy modal: „Jakie okulary masz teraz na nosie?”
 */
export function openModeChoiceModal({ onSelect, onCancel, showCancel = false, requireTherapyMode = false } = {}) {
  ensureModeGateStyles();
  const pet = loadPetState();
  const cfg = loadParentConfig();
  const daily = getDailyLimitStatus(pet, cfg, 'dichoptic');
  const current = loadUiState().glassesMode || 'dichoptic';
  const touch = isTouchDevice();
  const isLate = (new Date()).getHours() >= 20;

  const overlay = document.createElement('div');
  overlay.className = 'kl-mg-overlay';
  document.body.appendChild(overlay);

  const close = () => { if (overlay.parentNode) overlay.parentNode.removeChild(overlay); };

  overlay.innerHTML = `
    <div class="kl-mg-card" role="dialog" aria-modal="true" aria-label="Wybierz okulary">
      <h2 class="kl-mg-title">${requireTherapyMode ? '👓 Załóż okulary do ćwiczeń!' : '👀 Jakie okulary masz teraz na nosie?'}</h2>
      <p class="kl-mg-sub">${requireTherapyMode
        ? 'Gry i Siłownia działają wyłącznie w Okularach R/G albo w Matowej Taśmie.'
        : 'Dopasujemy Królestwo Mruczka oraz gry do tego, w czym teraz patrzysz!'}</p>

      <div class="kl-mg-grid">
        <button type="button" class="kl-mg-opt ${current === 'dichoptic' ? 'active-rg' : ''}" data-pick-mode="dichoptic">
          ${getGlassesSvg('dichoptic', 164)}
          <strong>Okulary R/G (Anaglifowe)</strong>
          <span>24 gry współpracy obu oczu<br/>(bez taśmy na oku)</span>
          <span class="kl-mg-pill">⏱️ Dziś: ${formatMinSec(daily.dichopticPlayedSec)} / ${daily.dichopticLimitMin} min</span>
        </button>

        <button type="button" class="kl-mg-opt ${current === 'patch' ? 'active-patch' : ''}" data-pick-mode="patch">
          ${getGlassesSvg('patch', 164)}
          <strong>Zaklejone Prawe Oko (Taśma)</strong>
          <span>9 ćwiczeń ostrości PL + 8 gier akcji<br/>(biała matowa taśma, bez R/G)</span>
          <span class="kl-mg-pill">⏱️ Dziś: ${formatMinSec(daily.patchPlayedSec)} / ${daily.patchLimitMin} min</span>
        </button>

        ${requireTherapyMode ? '' : `
          <button type="button" class="kl-mg-opt ${current === 'normal' ? 'active-norm' : ''}" data-pick-mode="normal">
            ${getGlassesSvg('normal', 164)}
            <strong>Zwykłe okulary korekcyjne</strong>
            <span>Kolorowe Królestwo Mruczka i Nagrody<br/>(🔒 Gry i Siłownia zablokowane)</span>
            <span class="kl-mg-pill">🐾 Tylko opieka nad Pupilem</span>
          </button>`}
      </div>

      ${(touch || isLate) ? `
        <div class="kl-mg-hint">
          ${touch ? '📱 <strong>Smartfon / tablet:</strong> trzymaj ekran na wyprostowaną rękę (~40 cm). W trybie R/G wyłącz żółty filtr oczu!<br/>' : ''}
          ${isLate ? '🌙 <strong>Wieczór:</strong> włącz lampkę w pokoju, żeby oczy się nie męczyły!' : ''}
        </div>
      ` : ''}

      ${showCancel ? '<button type="button" class="kl-mg-cancel" id="kl-mg-close">Anuluj</button>' : ''}
    </div>`;

  overlay.querySelectorAll('[data-pick-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const raw = btn.dataset.pickMode;
      const chosen = raw === 'patch' ? 'patch' : (raw === 'normal' ? 'normal' : 'dichoptic');
      guardModeChange(chosen, (mode) => {
        close();
        onSelect?.(mode);
      });
    });
  });

  overlay.querySelector('#kl-mg-close')?.addEventListener('click', () => {
    hapticTap();
    close();
    onCancel?.();
  });
}

/**
 * Kompaktowy pasek wyboru okularów w zakładce „🎮 Graj”.
 */
export function buildModeSwitchBarHtml(activeMode = 'dichoptic', glassesMode = null) {
  ensureModeGateStyles();
  const pet = loadPetState();
  const cfg = loadParentConfig();
  const daily = getDailyLimitStatus(pet, cfg, activeMode);
  const gMode = glassesMode || loadUiState().glassesMode || activeMode;

  return `
    <div class="kl-mg-strip" role="group" aria-label="Tryb okularów">
      <button type="button" class="kl-mg-mini ${gMode === 'dichoptic' ? 'selected-rg' : ''}" data-mode-switch="dichoptic">
        <div style="flex-shrink:0;">${getGlassesSvg('dichoptic', 74)}</div>
        <div class="kl-mg-mini-txt">
          <strong>Okulary R/G</strong>
          <span>24 gry • ${formatMinSec(daily.dichopticPlayedSec)} / ${daily.dichopticLimitMin} min</span>
        </div>
      </button>

      <button type="button" class="kl-mg-mini ${gMode === 'patch' ? 'selected-patch' : ''}" data-mode-switch="patch">
        <div style="flex-shrink:0;">${getGlassesSvg('patch', 74)}</div>
        <div class="kl-mg-mini-txt">
          <strong>Taśma Matowa (1 oko)</strong>
          <span>9 PL + 8 akcji • ${formatMinSec(daily.patchPlayedSec)} / ${daily.patchLimitMin} min</span>
        </div>
      </button>

      <button type="button" class="kl-mg-mini ${gMode === 'normal' ? 'selected-norm' : ''}" data-mode-switch="normal">
        <div style="flex-shrink:0;">${getGlassesSvg('normal', 74)}</div>
        <div class="kl-mg-mini-txt">
          <strong>Zwykłe okulary</strong>
          <span>🔒 Tylko kolorowy Pou</span>
        </div>
      </button>
    </div>`;
}

export function bindModeSwitchBar(rootEl, onChange) {
  if (!rootEl) return;
  rootEl.querySelectorAll('[data-mode-switch]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const raw = btn.dataset.modeSwitch;
      const next = raw === 'patch' ? 'patch' : (raw === 'normal' ? 'normal' : 'dichoptic');
      guardModeChange(next, (mode) => onChange?.(mode));
    });
  });
}
