/**
 * Królestwo Leny — Panel Ustawień Rodzica z PIN-em, Limitami R/G + Taśma i Cichymi Alertami
 * Krok 6.4 (v4.0 PRO) | Czysty ES Module | Zero błędów SQL (limit Taśmy działa lokalnie!)
 */

import {
  clamp,
  getTodayKey,
  loadParentConfig,
  saveParentConfig,
  loadPetState,
  loadSessions,
  getDailyLimitStatus,
  addBonusDailyMinutes,
  exportFullBackup,
  loadCloudConfig,
  saveCloudConfig,
  getUnsyncedSessions
} from './storage.js';
import {
  normalizeSupabaseUrl,
  isCloudConfigured,
  isParentCloudSignedIn,
  testCloudConnection,
  signInParent,
  signOutParent,
  pushRemoteParentConfig,
  syncAll
} from './cloud.js';

let parentUnlocked = false;
export function isParentUnlocked() { return parentUnlocked; }
export function lockParentPanel() { parentUnlocked = false; }

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function formatMinSec(totalSec) {
  const s = Math.max(0, Math.floor(Number(totalSec) || 0));
  return `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, '0')} s`;
}

function formatSyncTime(iso) {
  if (!iso) return 'jeszcze nie synchronizowano';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const p = (n) => String(n).padStart(2, '0');
  return `${p(d.getDate())}.${p(d.getMonth() + 1)}, ${p(d.getHours())}:${p(d.getMinutes())}`;
}

/**
 * Wspólny analizator Cichych Alertów Rodzica (używany w Panelu Rodzica i Porównywarce!).
 */
export function computeParentAlerts(sessionsList = loadSessions()) {
  const list = Array.isArray(sessionsList) ? sessionsList : [];
  const alerts = [];
  if (!list.length) return alerts;

  const nowMs = Date.now();
  const d3 = 3 * 24 * 60 * 60 * 1000;
  const d4 = 4 * 24 * 60 * 60 * 1000;
  const d7 = 7 * 24 * 60 * 60 * 1000;
  const tsOf = (s) => Date.parse(s?.timestamp || '') || 0;

  const last3d = list.filter((s) => tsOf(s) && (nowMs - tsOf(s)) <= d3);
  const last7d = list.filter((s) => tsOf(s) && (nowMs - tsOf(s)) <= d7);

  // 1. Zmęczenie lub podwójne widzenie
  const tiredCount = last3d.filter((s) => (Number(s.fatigue) || 1) >= 4).length;
  if (tiredCount >= 2) {
    alerts.push({ level: 'warn', text: `⚠️ W ostatnich 3 dniach ${tiredCount}× zaznaczono „Zmęczone / Podwójne oczy”. Rozważ krótsze sesje lub niższy kontrast Oka Prawego.` });
  }

  // 2. Zbyt szybkie / losowe klikanie bez nadzoru
  const lowAttCount = last3d.filter((s) => s.dataQuality === 'low_attention').length;
  if (lowAttCount >= 2) {
    alerts.push({ level: 'info', text: `ℹ️ W ostatnich 3 dniach wykryto ${lowAttCount} rund w pośpiechu/niskiej uwagi (nie nadpisały rekordów progów PL).` });
  }

  // 3. Późne sesje wieczorne (po 20:00)
  const lateCount = last7d.filter((s) => {
    const h = Number(s.hourLocal);
    return Number.isFinite(h) && (h >= 20 || h < 5);
  }).length;
  if (lateCount >= 2) {
    alerts.push({ level: 'info', text: `🌙 W ostatnim tygodniu ${lateCount} sesji było po 20:00 — sprawdź oświetlenie pokoju i zmęczenie Leny wieczorem.` });
  }

  // 4. Duża różnica skuteczności PC vs Dotyk w tym samym trybie
  const avgOf = (arr) => arr.length ? Math.round(arr.reduce((a, b) => a + (Number(b.accuracyPct) || 0), 0) / arr.length) : null;
  for (const m of [{ id: 'dichoptic', lbl: 'Okulary R/G' }, { id: 'patch', lbl: 'Taśma Matowa' }]) {
    const pc = last7d.filter((s) => (s.therapyMode || 'dichoptic') === m.id && (s.deviceType || 'PC') === 'PC');
    const tch = last7d.filter((s) => (s.therapyMode || 'dichoptic') === m.id && s.deviceType === 'Dotyk');
    if (pc.length >= 2 && tch.length >= 2) {
      const aPc = avgOf(pc); const aTch = avgOf(tch);
      if (aPc !== null && aTch !== null && Math.abs(aPc - aTch) > 20) {
        alerts.push({ level: 'warn', text: `📱 Duża różnica PC (${aPc}%) vs Smartfon (${aTch}%) w trybie „${m.lbl}”. Sprawdź dystans (~40 cm), jasność i wyłączenie żółtego filtra.` });
      }
    }
  }

  // 5. Dłuższa przerwa w jednym z trybów (>4 dni)
  const lastRg = list.filter((s) => (s.therapyMode || 'dichoptic') === 'dichoptic').reduce((mx, s) => Math.max(mx, tsOf(s)), 0);
  const lastPatch = list.filter((s) => s.therapyMode === 'patch').reduce((mx, s) => Math.max(mx, tsOf(s)), 0);
  if (lastRg > 0 && (nowMs - lastRg) > d4) {
    alerts.push({ level: 'info', text: '👓 Minęły ponad 4 dni od ostatniej rundy w Okularach Czerwono-Zielonych.' });
  }
  if (lastPatch > 0 && (nowMs - lastPatch) > d4) {
    alerts.push({ level: 'info', text: '🩹 Minęły ponad 4 dni od ostatniego ćwiczenia w Trybie Matowej Taśmy.' });
  }

  return alerts;
}

function ensureSettingsStyles() {
  if (document.getElementById('kl-set-styles')) return;
  const style = document.createElement('style');
  style.id = 'kl-set-styles';
  style.textContent = `
    .kl-set-wrap { display:flex; flex-direction:column; gap:16px; max-width:920px; width:100%; min-width:0; margin:0 auto; padding:6px 0 28px; box-sizing:border-box; color:#f8f5ec; touch-action:manipulation; }
    .kl-set-card { width:100%; max-width:100%; min-width:0; box-sizing:border-box; background:linear-gradient(155deg,rgba(22,31,58,.88),rgba(13,19,38,.92)); border:1.5px solid rgba(246,206,114,.36); border-radius:20px; padding:18px; box-shadow:0 14px 34px rgba(5,8,22,.42); backdrop-filter:blur(10px); }
    .kl-set-head { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:10px; margin-bottom:12px; }
    .kl-set-title { margin:0; font-size:1.16rem; font-weight:800; color:#ffe39d; }
    .kl-set-sub { margin:4px 0 0; font-size:0.88rem; color:#c5d1ec; line-height:1.45; }
    .kl-set-row { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:12px; padding:11px 0; border-top:1px solid rgba(255,255,255,.08); }
    .kl-set-row:first-of-type { border-top:none; padding-top:4px; }
    .kl-set-label { flex:1 1 240px; min-width:0; }
    .kl-set-label strong { display:block; font-size:0.95rem; color:#fff6df; }
    .kl-set-label span { display:block; font-size:0.82rem; color:#b7c4e4; margin-top:2px; line-height:1.38; }
    .kl-set-ctrl { display:flex; align-items:center; gap:9px; flex-wrap:wrap; }
    .kl-set-range { width:160px; accent-color:#f4c45c; cursor:pointer; }
    .kl-set-num { min-width:58px; text-align:right; font-weight:800; color:#ffe39d; font-variant-numeric:tabular-nums; }
    .kl-set-switch { position:relative; display:inline-flex; align-items:center; width:54px; height:30px; cursor:pointer; touch-action:manipulation; }
    .kl-set-switch input { opacity:0; width:0; height:0; }
    .kl-set-track { position:absolute; inset:0; border-radius:999px; background:rgba(105,118,150,.45); border:1.5px solid rgba(255,255,255,.2); transition:background .18s; }
    .kl-set-track::after { content:''; position:absolute; top:3px; left:3px; width:21px; height:21px; border-radius:50%; background:#fff9eb; transition:transform .18s; }
    .kl-set-switch input:checked + .kl-set-track { background:linear-gradient(180deg,#f3c45f,#ce932a); border-color:#fff0be; }
    .kl-set-switch input:checked + .kl-set-track::after { transform:translateX(24px); }
    .kl-set-btn { appearance:none; border:1.5px solid rgba(246,206,114,.45); background:linear-gradient(180deg,rgba(58,78,132,.9),rgba(33,47,88,.92)); color:#fff9ea; font-weight:700; font-size:0.86rem; padding:8px 13px; border-radius:12px; cursor:pointer; touch-action:manipulation; }
    .kl-set-btn:disabled { opacity:.5; cursor:not-allowed; }
    .kl-set-btn-gold { background:linear-gradient(180deg,#f3c45f,#cc9129); color:#1c1304; border-color:#ffeaad; }
    .kl-set-pill { padding:7px 12px; border-radius:999px; border:1.5px solid rgba(255,255,255,.18); background:rgba(12,18,36,.72); color:#d5def5; font-size:0.83rem; font-weight:700; cursor:pointer; touch-action:manipulation; }
    .kl-set-pill.active { background:linear-gradient(180deg,#f6cc6d,#d3992e); color:#1b1204; border-color:#fff0bd; }
    .kl-set-bar { width:100%; height:10px; border-radius:999px; background:rgba(255,255,255,.1); overflow:hidden; margin:6px 0 8px; }
    .kl-set-bar-fill { height:100%; background:linear-gradient(90deg,#62d49a,#f5c65b); border-radius:999px; }
    .kl-set-bar-fill-patch { height:100%; background:linear-gradient(90deg,#6dbbff,#f5d26b); border-radius:999px; }
    .kl-set-warn { background:rgba(212,112,46,.16); border:1px solid rgba(255,179,97,.48); border-radius:14px; padding:10px 13px; font-size:0.85rem; color:#ffdfb8; line-height:1.42; margin-bottom:8px; }
    .kl-set-info { background:rgba(82,145,220,.14); border:1px solid rgba(130,195,255,.38); border-radius:14px; padding:10px 13px; font-size:0.85rem; color:#d8eaff; line-height:1.42; margin-bottom:8px; }
    .kl-set-med { background:rgba(12,18,38,.72); border:1px solid rgba(255,255,255,.14); border-radius:14px; padding:12px 14px; font-size:0.82rem; color:#b7c4e4; line-height:1.45; }
    .kl-set-input { width:100%; box-sizing:border-box; background:rgba(9,14,30,.88); border:1.5px solid rgba(246,206,114,.35); border-radius:11px; color:#fff; padding:9px 11px; font-size:0.9rem; }
    .kl-set-cloud-grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,230px),1fr)); gap:10px; margin:8px 0 10px; }
    .kl-set-cloud-msg { min-height:20px; margin-top:8px; font-size:0.86rem; font-weight:700; color:#9bf3b4; line-height:1.4; }
    .kl-set-cloud-msg.err { color:#ff9fa8; }
    .kl-pin-box { max-width:360px; margin:12px auto; text-align:center; }
    .kl-pin-dots { display:flex; justify-content:center; gap:14px; margin:16px 0; }
    .kl-pin-dot { width:18px; height:18px; border-radius:50%; border:2px solid rgba(246,206,114,.65); background:rgba(10,16,34,.7); }
    .kl-pin-dot.filled { background:#f5c65b; box-shadow:0 0 12px rgba(245,198,91,.55); }
    .kl-pin-pad { display:grid; grid-template-columns:repeat(3,1fr); gap:10px; margin-top:10px; }
    .kl-pin-key { height:52px; border-radius:14px; border:1.5px solid rgba(246,206,114,.35); background:rgba(25,36,68,.88); color:#fff6df; font-size:1.2rem; font-weight:800; cursor:pointer; touch-action:manipulation; }
    .kl-pin-err { min-height:20px; color:#ff9fa8; font-size:0.86rem; font-weight:700; margin-top:8px; }
    .kl-pin-modal-bg { position:fixed; inset:0; z-index:9990; background:rgba(6,10,24,.78); backdrop-filter:blur(6px); display:flex; align-items:center; justify-content:center; padding:16px; }
    .kl-set-input-pin { width:110px; background:rgba(9,14,30,.88); border:1.5px solid rgba(246,206,114,.4); border-radius:10px; color:#fff; padding:8px 10px; font-size:1rem; text-align:center; letter-spacing:4px; }
  `;
  document.head.appendChild(style);
}

function mountPinPad(targetEl, { title, subtitle, showCancel = false, onSuccess, onCancel }) {
  const cfg = loadParentConfig();
  let entered = ''; let errText = '';

  function renderPad() {
    const dots = [0, 1, 2, 3].map((i) => `<span class="kl-pin-dot ${i < entered.length ? 'filled' : ''}"></span>`).join('');
    targetEl.innerHTML = `
      <div class="kl-pin-box">
        <h3 class="kl-set-title">🔒 ${escapeHtml(title || 'Strefa Rodzica')}</h3>
        <p class="kl-set-sub">${escapeHtml(subtitle || 'Wpisz 4-cyfrowy PIN Rodzica (domyślny: 1234).')}</p>
        <div class="kl-pin-dots">${dots}</div>
        <div class="kl-pin-pad">${['1','2','3','4','5','6','7','8','9','C','0','⌫'].map((k) => `<button type="button" class="kl-pin-key" data-key="${k}">${k}</button>`).join('')}</div>
        <div class="kl-pin-err">${escapeHtml(errText)}</div>
        ${showCancel ? '<div style="margin-top:10px;"><button type="button" class="kl-set-btn" id="kl-pin-cancel">Anuluj</button></div>' : ''}
      </div>`;
    targetEl.querySelectorAll('[data-key]').forEach((b) => b.addEventListener('click', () => handleKey(b.dataset.key)));
    targetEl.querySelector('#kl-pin-cancel')?.addEventListener('click', () => { cleanup(); onCancel?.(); });
  }

  function handleKey(key) {
    errText = '';
    if (key === 'C') { entered = ''; renderPad(); return; }
    if (key === '⌫') { entered = entered.slice(0, -1); renderPad(); return; }
    if (/^\d$/.test(key) && entered.length < 4) {
      entered += key;
      if (entered.length === 4) {
        if (entered === cfg.parentPin) { parentUnlocked = true; cleanup(); onSuccess?.(); return; }
        errText = 'Nieprawidłowy PIN. Spróbuj ponownie.'; entered = '';
      }
      renderPad();
    }
  }

  function onKeyDown(e) {
    if (e.key >= '0' && e.key <= '9') { e.preventDefault(); handleKey(e.key); }
    else if (e.key === 'Backspace') { e.preventDefault(); handleKey('⌫'); }
    else if (e.key === 'Escape' && showCancel) { e.preventDefault(); cleanup(); onCancel?.(); }
  }
  function cleanup() { window.removeEventListener('keydown', onKeyDown); }
  window.addEventListener('keydown', onKeyDown);
  renderPad();
  return cleanup;
}

export function openPinModal({ title = 'Potwierdzenie Rodzica', subtitle = '', onSuccess, onCancel } = {}) {
  ensureSettingsStyles();
  const overlay = document.createElement('div');
  overlay.className = 'kl-pin-modal-bg';
  const card = document.createElement('div');
  card.className = 'kl-set-card';
  card.style.cssText = 'width:100%;max-width:400px;';
  overlay.appendChild(card); document.body.appendChild(overlay);
  const close = () => overlay.parentNode?.removeChild(overlay);
  mountPinPad(card, {
    title, subtitle: subtitle || 'Wpisz 4-cyfrowy PIN Rodzica.', showCancel: true,
    onSuccess: () => { close(); onSuccess?.(); },
    onCancel: () => { close(); onCancel?.(); }
  });
}

export function renderSettingsView(container, callbacks = {}) {
  if (!container) return () => {};
  ensureSettingsStyles();

  let cleanupPin = null; let feedbackMsg = ''; let cloudMsg = ''; let cloudIsErr = false; let cloudBusy = false; let autoPushTimer = null;
  const notifyChanged = () => callbacks.onChange?.(loadParentConfig());

  function scheduleCloudConfigPush() {
    if (!isCloudConfigured() || !isParentCloudSignedIn()) return;
    if (autoPushTimer !== null) window.clearTimeout(autoPushTimer);
    autoPushTimer = window.setTimeout(async () => {
      autoPushTimer = null;
      try {
        await pushRemoteParentConfig();
        const fb = container.querySelector('#kl-set-feedback');
        if (fb) fb.textContent = 'Zapisano lokalnie i wysłano ustawienia terapii do chmury ☁️.';
      } catch { /* lokalnie już zapisane */ }
    }, 850);
  }

  function downloadBackupJson() {
    const blob = new Blob([JSON.stringify(exportFullBackup(), null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `krolestwo-leny-kopia-${getTodayKey()}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function render() {
    if (cleanupPin) { cleanupPin(); cleanupPin = null; }
    if (!parentUnlocked) {
      container.innerHTML = `<div class="kl-set-wrap"><section class="kl-set-card" id="kl-pin-host"></section></div>`;
      cleanupPin = mountPinPad(container.querySelector('#kl-pin-host'), {
        title: 'Panel Ustawień Rodzica',
        subtitle: 'Wpisz 4-cyfrowy PIN, aby zarządzać limitami R/G + Taśmy, Alertami i Chmurą (domyślny PIN: 1234).',
        onSuccess: () => render()
      });
      return;
    }

    const cfg = loadParentConfig();
    const pet = loadPetState();
    const daily = getDailyLimitStatus(pet, cfg, 'dichoptic');
    const alerts = computeParentAlerts(loadSessions());
    const cld = loadCloudConfig();
    const configured = isCloudConfigured();
    const signedIn = isParentCloudSignedIn();

    container.innerHTML = `
      <div class="kl-set-wrap">
        ${cfg.testMode ? '<div class="kl-set-warn">🧪 <strong>TRYB TESTOWY RODZICA AKTYWNY!</strong> Wyniki nie zapisują się w historii Leny i nie zużywają limitów.</div>' : ''}

        <section class="kl-set-card">
          <div class="kl-set-head">
            <h3 class="kl-set-title">🔔 Ciche Alerty Rodzica (${alerts.length})</h3>
            <button type="button" id="kl-set-lock" class="kl-set-btn">🔒 Zablokuj panel</button>
          </div>
          ${alerts.length
            ? alerts.map((a) => `<div class="${a.level === 'warn' ? 'kl-set-warn' : 'kl-set-info'}">${escapeHtml(a.text)}</div>`).join('')
            : '<div class="kl-set-info" style="margin-bottom:0;">✅ Brak alertów — wszystkie sesje wyglądają stabilnie i higienicznie!</div>'}
        </section>

        <section class="kl-set-card">
          <h3 class="kl-set-title" style="margin-bottom:6px;">⏱️ Higiena Wzroku: Osobne Limity (R/G + Matowa Taśma)</h3>
          <div class="kl-set-row">
            <div class="kl-set-label">
              <strong>👓 Okulary R/G dziś: ${formatMinSec(daily.dichopticPlayedSec)} / ${daily.dichopticLimitMin} min</strong>
              <span>Wspólny limit wysyłany do chmury (zalecany: 30 min/dzień).</span>
              <div class="kl-set-bar"><div class="kl-set-bar-fill" style="width:${daily.dichopticPct}%;"></div></div>
            </div>
            <div class="kl-set-ctrl">
              <input id="kl-cfg-limit" class="kl-set-range" type="range" min="5" max="90" step="5" value="${cfg.dailyLimitMin}" />
              <span id="kl-cfg-limit-v" class="kl-set-num">${cfg.dailyLimitMin} min</span>
              <button type="button" id="kl-cfg-add10" class="kl-set-btn">+10m dziś</button>
            </div>
          </div>

          <div class="kl-set-row">
            <div class="kl-set-label">
              <strong>🩹 Matowa Biała Taśma (ekran) dziś: ${formatMinSec(daily.patchPlayedSec)} / ${daily.patchLimitMin} min</strong>
              <span>Lokalnie na tym urządzeniu (bezpieczny dodatek ekranowy w ramach 2 h noszenia taśmy!).</span>
              <div class="kl-set-bar"><div class="kl-set-bar-fill-patch" style="width:${daily.patchPct}%;"></div></div>
            </div>
            <div class="kl-set-ctrl">
              <input id="kl-cfg-patchlim" class="kl-set-range" type="range" min="5" max="45" step="5" value="${cfg.patchDailyLimitMin}" />
              <span id="kl-cfg-patchlim-v" class="kl-set-num">${cfg.patchDailyLimitMin} min</span>
              <button type="button" id="kl-cfg-add10p" class="kl-set-btn">+10m dziś</button>
            </div>
          </div>

          <div class="kl-set-row">
            <div class="kl-set-label">
              <strong>Łagodne ostrzeżenie łącznego czasu (R/G + Taśma)</strong>
              <span>Po przekroczeniu tego progu przerwa 20-20-20 przypomina o odpoczynku bez ekranu.</span>
            </div>
            <div class="kl-set-ctrl">
              <input id="kl-cfg-warnmin" class="kl-set-range" type="range" min="20" max="90" step="5" value="${cfg.totalScreenWarnMin}" />
              <span id="kl-cfg-warnmin-v" class="kl-set-num">${cfg.totalScreenWarnMin} min</span>
            </div>
          </div>

          <div class="kl-set-row">
            <div class="kl-set-label"><strong>Przerwa 20-20-20 (wspólna dla obu trybów)</strong><span>Wyłącznie między rundami.</span></div>
            <div class="kl-set-ctrl">
              ${[180, 300, 600].map((sec) => `<button type="button" class="kl-set-pill ${cfg.breakIntervalSec === sec ? 'active' : ''}" data-break-sec="${sec}">Co ${sec / 60} min</button>`).join('')}
            </div>
          </div>

          <div class="kl-set-row">
            <div class="kl-set-label"><strong>Pozwól Lenie samodzielnie przełączać Okulary R/G ↔ Taśma</strong><span>Gdy wyłączysz, zmiana trybu wymaga PIN-u Rodzica.</span></div>
            <label class="kl-set-switch"><input id="kl-cfg-selfmode" type="checkbox" ${cfg.allowSelfModeSwitch ? 'checked' : ''} /><span class="kl-set-track"></span></label>
          </div>
        </section>

        <section class="kl-set-card">
          <h3 class="kl-set-title" style="margin-bottom:6px;">⚙️ Parametry Terapii Dichoptycznej (Okulary R/G)</h3>
          <div class="kl-set-row">
            <div class="kl-set-label"><strong>Kontrast Oka Prawego (filtr Czerwony)</strong><span>20–100% (domyślnie 60%). NIE wpływa na tryb Taśmy Matowej.</span></div>
            <div class="kl-set-ctrl">
              <input id="kl-cfg-contrast" class="kl-set-range" type="range" min="20" max="100" value="${cfg.rightEyeContrast}" />
              <span id="kl-cfg-contrast-v" class="kl-set-num">${cfg.rightEyeContrast}%</span>
            </div>
          </div>
          <div class="kl-set-row">
            <div class="kl-set-label"><strong>Skalowanie jasności celów Oka Lewego (Poz. 1–10)</strong><span>WŁ: Poz.1=100% → Poz.5–10=80%.</span></div>
            <label class="kl-set-switch"><input id="kl-cfg-scale-l" type="checkbox" ${cfg.scaleTargetContrast ? 'checked' : ''} /><span class="kl-set-track"></span></label>
          </div>
          <div class="kl-set-row">
            <div class="kl-set-label"><strong>Auto-Balans (Staircase — tylko R/G)</strong><span>3 rundy ≥85% (≤1 kol.) → +4%; &lt;55% → -5%.</span></div>
            <label class="kl-set-switch"><input id="kl-cfg-autobal" type="checkbox" ${cfg.autoBalance ? 'checked' : ''} /><span class="kl-set-track"></span></label>
          </div>
          <div class="kl-set-row">
            <div class="kl-set-label"><strong>Standardowy czas rundy</strong><span>Domyślnie 45 sekund.</span></div>
            <div class="kl-set-ctrl">${[30, 45, 60].map((sec) => `<button type="button" class="kl-set-pill ${cfg.roundDurationSec === sec ? 'active' : ''}" data-round-sec="${sec}">${sec} s</button>`).join('')}</div>
          </div>
          <div class="kl-set-row">
            <div class="kl-set-label"><strong>Test 4 Kształtów przed rundą R/G</strong><span>W trybie Taśmy Matowej automatycznie zastępuje go 3s check taśmy.</span></div>
            <label class="kl-set-switch"><input id="kl-cfg-4shape" type="checkbox" ${cfg.requireFourShapeTest ? 'checked' : ''} /><span class="kl-set-track"></span></label>
          </div>
        </section>

        <section class="kl-set-card">
          <h3 class="kl-set-title" style="margin-bottom:4px;">☁️ Chmura Supabase & Zdalna Kontrola Rodzica</h3>
          <p class="kl-set-sub">Status: <strong>${configured ? '🟢 Skonfigurowana' : '⚪ Lokalna'}</strong> • Ostatnia synchr.: <strong>${escapeHtml(formatSyncTime(cld.lastSyncAt))}</strong> • Kolejka: <strong>${getUnsyncedSessions().length}</strong></p>
          <div class="kl-set-cloud-grid">
            <div><label for="kl-cld-url" style="display:block;font-size:0.8rem;color:#c5d2ef;margin-bottom:4px;">Project URL</label><input id="kl-cld-url" class="kl-set-input" type="url" placeholder="https://xxxx.supabase.co" value="${escapeHtml(cld.url)}" /></div>
            <div><label for="kl-cld-key" style="display:block;font-size:0.8rem;color:#c5d2ef;margin-bottom:4px;">Publishable key</label><input id="kl-cld-key" class="kl-set-input" type="password" placeholder="sb_publishable_..." value="${escapeHtml(cld.anonKey)}" /></div>
          </div>
          <div class="kl-set-ctrl" style="margin-bottom:10px;">
            <button type="button" id="kl-cld-save" class="kl-set-btn" ${cloudBusy ? 'disabled' : ''}>💾 Zapisz adres i klucz</button>
            <button type="button" id="kl-cld-sync" class="kl-set-btn kl-set-btn-gold" ${cloudBusy ? 'disabled' : ''}>${cloudBusy ? '⏳ Łączenie...' : '🔄 Testuj i Synchronizuj'}</button>
          </div>
          ${signedIn ? `
            <div class="kl-set-ctrl">
              <span style="font-size:0.84rem;color:#9bf3b4;">🟢 ${escapeHtml(cld.email || 'Rodzic')}</span>
              <button type="button" id="kl-cld-pushcfg" class="kl-set-btn kl-set-btn-gold" ${cloudBusy ? 'disabled' : ''}>📤 Wyślij ustawienia R/G</button>
              <button type="button" id="kl-cld-logout" class="kl-set-btn" ${cloudBusy ? 'disabled' : ''}>Wyloguj</button>
            </div>` : `
            <div class="kl-set-cloud-grid">
              <input id="kl-cld-email" class="kl-set-input" type="email" placeholder="E-mail Rodzica" value="${escapeHtml(cld.email)}" />
              <input id="kl-cld-pass" class="kl-set-input" type="password" placeholder="Hasło Rodzica" />
            </div>
            <button type="button" id="kl-cld-login" class="kl-set-btn" ${cloudBusy ? 'disabled' : ''}>🔐 Zaloguj Rodzica</button>`}
          <div class="kl-set-cloud-msg ${cloudIsErr ? 'err' : ''}">${escapeHtml(cloudMsg)}</div>
        </section>

        <section class="kl-set-card">
          <h3 class="kl-set-title" style="margin-bottom:8px;">🛡️ Zabezpieczenia, PIN i Kopia Zapasowa</h3>
          <div class="kl-set-row">
            <div class="kl-set-label"><strong>Zezwól na rotację ról L/P</strong><span>Domyślnie ZABLOKOWANA.</span></div>
            <label class="kl-set-switch"><input id="kl-cfg-allow-rot" type="checkbox" ${cfg.allowRoleRotation ? 'checked' : ''} /><span class="kl-set-track"></span></label>
          </div>
          ${cfg.allowRoleRotation ? `<div class="kl-set-row"><div class="kl-set-label"><strong>⚠️ Zamień role L ↔ P</strong><span>Tylko za zgodą optometrysty.</span></div><label class="kl-set-switch"><input id="kl-cfg-swapped" type="checkbox" ${cfg.rolesSwapped ? 'checked' : ''} /><span class="kl-set-track"></span></label></div>` : ''}
          <div class="kl-set-row">
            <div class="kl-set-label"><strong>Tryb Testowy Rodzica</strong><span>Testy bez zapisywania statystyk Leny.</span></div>
            <label class="kl-set-switch"><input id="kl-cfg-testmode" type="checkbox" ${cfg.testMode ? 'checked' : ''} /><span class="kl-set-track"></span></label>
          </div>
          <div class="kl-set-row">
            <div class="kl-set-label"><strong>Odblokuj wszystkie 10 poziomów w każdej grze</strong><span>Otwiera Poz. 1–10 od razu.</span></div>
            <label class="kl-set-switch"><input id="kl-cfg-unlock-lvl" type="checkbox" ${cfg.unlockAllLevels ? 'checked' : ''} /><span class="kl-set-track"></span></label>
          </div>
          <div class="kl-set-row">
            <div class="kl-set-label"><strong>Zmiana PIN-u Rodzica</strong><span>4 cyfry (lokalnie).</span></div>
            <div class="kl-set-ctrl"><input id="kl-cfg-newpin" class="kl-set-input-pin" type="password" inputmode="numeric" maxlength="4" placeholder="••••" /><button type="button" id="kl-cfg-savepin" class="kl-set-btn">Zmień PIN</button></div>
          </div>
          <div class="kl-set-row">
            <div class="kl-set-label"><strong>Kopia zapasowa JSON</strong><span>Kalibracja, sesje (R/G + Taśma) i Królestwo.</span></div>
            <button type="button" id="kl-cfg-export" class="kl-set-btn kl-set-btn-gold">💾 Pobierz JSON</button>
          </div>
          <div id="kl-set-feedback" style="min-height:20px;color:#9bf3b4;font-weight:700;font-size:0.86rem;margin-bottom:8px;">${escapeHtml(feedbackMsg)}</div>
          <div class="kl-set-med"><strong>Informacja medyczna:</strong> Aplikacja edukacyjno-wspomagająca — nie stanowi wyrobu medycznego. Przy wizycie u optometrysty warto potwierdzić, że biała matowa taśma wystarczająco rozmywa obraz w prawym oku przy dystansie 40–55 cm oraz że korekcja +4,0 D w oku lewym jest optymalna do ekranu.</div>
        </section>
      </div>`;

    bindEvents();
  }

  function saveCloudInputsFromDom() {
    saveCloudConfig({
      url: normalizeSupabaseUrl(container.querySelector('#kl-cld-url')?.value || ''),
      anonKey: String(container.querySelector('#kl-cld-key')?.value || '').trim()
    });
  }

  function bindEvents() {
    const saveAndNotify = (patch, msg = '', rerender = false, syncCloud = false) => {
      saveParentConfig(patch);
      feedbackMsg = msg;
      const fb = container.querySelector('#kl-set-feedback');
      if (fb) fb.textContent = feedbackMsg;
      notifyChanged();
      if (syncCloud) scheduleCloudConfigPush();
      if (rerender) render();
    };

    container.querySelector('#kl-set-lock')?.addEventListener('click', () => { lockParentPanel(); render(); });

    const bindRange = (id, vid, suffix, key, syncCloud) => {
      const el = container.querySelector(`#${id}`);
      const lbl = container.querySelector(`#${vid}`);
      el?.addEventListener('input', () => {
        const val = Number(el.value);
        if (lbl) lbl.textContent = `${val}${suffix}`;
        saveAndNotify({ [key]: val }, '', false, syncCloud);
      });
    };

    bindRange('kl-cfg-limit', 'kl-cfg-limit-v', ' min', 'dailyLimitMin', true);
    bindRange('kl-cfg-patchlim', 'kl-cfg-patchlim-v', ' min', 'patchDailyLimitMin', false);
    bindRange('kl-cfg-warnmin', 'kl-cfg-warnmin-v', ' min', 'totalScreenWarnMin', false);
    bindRange('kl-cfg-contrast', 'kl-cfg-contrast-v', '%', 'rightEyeContrast', true);

    container.querySelector('#kl-cfg-add10')?.addEventListener('click', () => { addBonusDailyMinutes(10, 'dichoptic'); feedbackMsg = 'Dodano +10 min na dziś (Okulary R/G).'; notifyChanged(); render(); });
    container.querySelector('#kl-cfg-add10p')?.addEventListener('click', () => { addBonusDailyMinutes(10, 'patch'); feedbackMsg = 'Dodano +10 min na dziś (Matowa Taśma).'; notifyChanged(); render(); });

    container.querySelectorAll('[data-break-sec]').forEach((b) => b.addEventListener('click', () => saveAndNotify({ breakIntervalSec: Number(b.dataset.breakSec) }, 'Zmieniono interwał 20-20-20.', true)));
    container.querySelectorAll('[data-round-sec]').forEach((b) => b.addEventListener('click', () => saveAndNotify({ roundDurationSec: Number(b.dataset.roundSec) }, 'Zmieniono czas rundy.', true)));
    container.querySelector('#kl-cfg-selfmode')?.addEventListener('change', (e) => saveAndNotify({ allowSelfModeSwitch: e.target.checked }, 'Zaktualizowano przełączanie trybów.'));
    container.querySelector('#kl-cfg-scale-l')?.addEventListener('change', (e) => saveAndNotify({ scaleTargetContrast: e.target.checked }, 'Zaktualizowano skalowanie Oka L.', false, true));
    container.querySelector('#kl-cfg-autobal')?.addEventListener('change', (e) => saveAndNotify({ autoBalance: e.target.checked }, 'Zaktualizowano Auto-Balans R/G.', false, true));
    container.querySelector('#kl-cfg-4shape')?.addEventListener('change', (e) => saveAndNotify({ requireFourShapeTest: e.target.checked }, 'Zaktualizowano Test 4 Kształtów.'));
    container.querySelector('#kl-cfg-allow-rot')?.addEventListener('change', (e) => {
      const allow = e.target.checked;
      saveAndNotify({ allowRoleRotation: allow, rolesSwapped: allow ? loadParentConfig().rolesSwapped : false }, allow ? 'Odblokowano rotację L/P.' : 'Zablokowano rotację L/P.', true, true);
    });
    container.querySelector('#kl-cfg-swapped')?.addEventListener('change', (e) => saveAndNotify({ rolesSwapped: e.target.checked }, 'Zmieniono kanały L/P.'));
    container.querySelector('#kl-cfg-testmode')?.addEventListener('change', (e) => saveAndNotify({ testMode: e.target.checked }, e.target.checked ? 'Tryb Testowy WŁ.' : 'Tryb Testowy WYŁ.', true));
    container.querySelector('#kl-cfg-unlock-lvl')?.addEventListener('change', (e) => saveAndNotify({ unlockAllLevels: e.target.checked }, 'Zaktualizowano odblokowanie poziomów.'));

    container.querySelector('#kl-cld-save')?.addEventListener('click', () => { saveCloudInputsFromDom(); cloudIsErr = false; cloudMsg = 'Zapisano adres i klucz.'; notifyChanged(); render(); });
    container.querySelector('#kl-cld-sync')?.addEventListener('click', async () => {
      saveCloudInputsFromDom(); cloudBusy = true; cloudIsErr = false; cloudMsg = 'Łączenie z Supabase...'; render();
      try {
        await testCloudConnection();
        const res = await syncAll({ pullSessions: true, forceConfig: !isParentCloudSignedIn() });
        if (!res.ok) throw new Error(res.error);
        cloudMsg = `✅ Połączono! Wysłano: ${res.pushedSessions}, pobrano: ${res.pulledSessions}.`;
        notifyChanged();
      } catch (err) { cloudIsErr = true; cloudMsg = `⚠️ ${err?.message || 'Błąd połączenia.'}`; }
      finally { cloudBusy = false; render(); }
    });
    container.querySelector('#kl-cld-login')?.addEventListener('click', async () => {
      saveCloudInputsFromDom();
      const email = container.querySelector('#kl-cld-email')?.value || '';
      const pass = container.querySelector('#kl-cld-pass')?.value || '';
      cloudBusy = true; cloudIsErr = false; cloudMsg = 'Logowanie Rodzica...'; render();
      try { const info = await signInParent(email, pass); cloudMsg = `✅ Zalogowano (${info.email}).`; notifyChanged(); }
      catch (err) { cloudIsErr = true; cloudMsg = `⚠️ ${err?.message || 'Błąd logowania.'}`; }
      finally { cloudBusy = false; render(); }
    });
    container.querySelector('#kl-cld-pushcfg')?.addEventListener('click', async () => {
      cloudBusy = true; cloudIsErr = false; cloudMsg = 'Wysyłanie ustawień...'; render();
      try { await pushRemoteParentConfig(); cloudMsg = '✅ Wysłano ustawienia R/G do chmury!'; }
      catch (err) { cloudIsErr = true; cloudMsg = `⚠️ ${err?.message || 'Błąd zapisu.'}`; }
      finally { cloudBusy = false; render(); }
    });
    container.querySelector('#kl-cld-logout')?.addEventListener('click', async () => { cloudBusy = true; render(); await signOutParent(); cloudBusy = false; cloudIsErr = false; cloudMsg = 'Wylogowano.'; render(); });

    container.querySelector('#kl-cfg-savepin')?.addEventListener('click', () => {
      const inp = container.querySelector('#kl-cfg-newpin');
      const pin = String(inp?.value || '').replace(/\D/g, '');
      const fb = container.querySelector('#kl-set-feedback');
      if (pin.length !== 4) { if (fb) fb.textContent = 'PIN musi mieć 4 cyfry.'; return; }
      saveParentConfig({ parentPin: pin }); if (inp) inp.value = '';
      feedbackMsg = 'Zapisano nowy PIN.'; if (fb) fb.textContent = feedbackMsg;
    });
    container.querySelector('#kl-cfg-export')?.addEventListener('click', () => {
      downloadBackupJson(); feedbackMsg = 'Pobrano kopię zapasową JSON.';
      const fb = container.querySelector('#kl-set-feedback'); if (fb) fb.textContent = feedbackMsg;
    });
  }

  render();
  return function destroy() {
    if (cleanupPin) { cleanupPin(); cleanupPin = null; }
    if (autoPushTimer !== null) { window.clearTimeout(autoPushTimer); autoPushTimer = null; }
  };
}
