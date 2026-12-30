/**
 * Królestwo Leny v12.6 — Panel Ustawień Rodzica (PIN 2-kolumnowy poziomy, OTA, Limity, Chmura)
 * ZERO zmian SQL Supabase | 100% wsteczna kompatybilność
 */

import {
  getTodayKey, loadParentConfig, saveParentConfig, loadPetState, loadSessions,
  getDailyLimitStatus, addBonusDailyMinutes, exportFullBackup,
  loadCloudConfig, saveCloudConfig, getUnsyncedSessions
} from './storage.js';
import {
  normalizeSupabaseUrl, isCloudConfigured, isParentCloudSignedIn,
  testCloudConnection, signInParent, signOutParent, pushRemoteParentConfig, syncAll
} from './cloud.js';
import { openDiagnosticsModal } from './diagnostics.js';
import {
  isNativeOtaAvailable, getInstalledOtaVersion, openOtaUpdateModal, resetOtaToBuiltin
} from './ota_updater.js';

let parentUnlocked = false;
export function isParentUnlocked() { return parentUnlocked; }
export function lockParentPanel() { parentUnlocked = false; }

const QUALITY_OPTIONS = Object.freeze([
  { id: 'auto', label: '✨ Auto 3D' },
  { id: 'high', label: '🚀 Wysoka 3D' },
  { id: '2d',   label: '🎨 Klasyczny 2D' }
]);

function escapeHtml(str) {
  return String(str ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
function formatMinSec(totalSec) {
  const s = Math.max(0, Math.floor(Number(totalSec) || 0));
  return `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, '0')} s`;
}
function formatSyncTime(iso) {
  if (!iso) return 'jeszcze nie synchronizowano';
  const d = new Date(iso); if (Number.isNaN(d.getTime())) return '—';
  const p = (n) => String(n).padStart(2, '0');
  return `${p(d.getDate())}.${p(d.getMonth() + 1)}, ${p(d.getHours())}:${p(d.getMinutes())}`;
}

export function computeParentAlerts(sessionsList = loadSessions()) {
  const list = Array.isArray(sessionsList) ? sessionsList : [];
  const alerts = []; if (!list.length) return alerts;
  const nowMs = Date.now(); const d3 = 3 * 86400000; const d4 = 4 * 86400000; const d7 = 7 * 86400000;
  const tsOf = (s) => Date.parse(s?.timestamp || '') || 0;
  const last3d = list.filter((s) => tsOf(s) && (nowMs - tsOf(s)) <= d3);
  const last7d = list.filter((s) => tsOf(s) && (nowMs - tsOf(s)) <= d7);

  const tiredCount = last3d.filter((s) => (Number(s.fatigue) || 1) >= 4).length;
  if (tiredCount >= 2) alerts.push({ level: 'warn', text: `⚠️ W ostatnich 3 dniach ${tiredCount}× zaznaczono „Zmęczone / Podwójne oczy”. Rozważ krótsze sesje lub niższy kontrast Oka P.` });
  const lowAttCount = last3d.filter((s) => s.dataQuality === 'low_attention').length;
  if (lowAttCount >= 2) alerts.push({ level: 'info', text: `ℹ️ W ostatnich 3 dniach wykryto ${lowAttCount} rund w pośpiechu/niskiej uwagi (nie nadpisały rekordów PL).` });
  const lateCount = last7d.filter((s) => { const h = Number(s.hourLocal); return Number.isFinite(h) && (h >= 20 || h < 5); }).length;
  if (lateCount >= 2) alerts.push({ level: 'info', text: `🌙 W ostatnim tygodniu ${lateCount} sesji było po 20:00 — sprawdź oświetlenie pokoju.` });

  const avgOf = (arr) => arr.length ? Math.round(arr.reduce((a, b) => a + (Number(b.accuracyPct) || 0), 0) / arr.length) : null;
  for (const m of [{ id: 'dichoptic', lbl: 'Okulary R/G' }, { id: 'patch', lbl: 'Taśma Matowa' }]) {
    const pc = last7d.filter((s) => (s.therapyMode || 'dichoptic') === m.id && (s.deviceType || 'PC') === 'PC');
    const tch = last7d.filter((s) => (s.therapyMode || 'dichoptic') === m.id && s.deviceType === 'Dotyk');
    if (pc.length >= 2 && tch.length >= 2) {
      const aPc = avgOf(pc); const aTch = avgOf(tch);
      if (aPc !== null && aTch !== null && Math.abs(aPc - aTch) > 20) alerts.push({ level: 'warn', text: `📱 Różnica PC (${aPc}%) vs Smartfon (${aTch}%) w trybie „${m.lbl}”. Sprawdź dystans (~40 cm) i żółty filtr.` });
    }
  }
  const lastRg = list.filter((s) => (s.therapyMode || 'dichoptic') === 'dichoptic').reduce((mx, s) => Math.max(mx, tsOf(s)), 0);
  const lastPatch = list.filter((s) => s.therapyMode === 'patch').reduce((mx, s) => Math.max(mx, tsOf(s)), 0);
  if (lastRg > 0 && (nowMs - lastRg) > d4) alerts.push({ level: 'info', text: '👓 Minęły ponad 4 dni od ostatniej rundy w Okularach R/G.' });
  if (lastPatch > 0 && (nowMs - lastPatch) > d4) alerts.push({ level: 'info', text: '🩹 Minęły ponad 4 dni od ostatniego ćwiczenia w Taśmie Matowej.' });
  return alerts;
}

function ensureSettingsStyles() {
  const existing = document.getElementById('kl-set-styles');
  if (existing) existing.remove();
  const style = document.createElement('style'); style.id = 'kl-set-styles';
  style.textContent = `
    .kl-set-wrap { display:flex; flex-direction:column; gap:14px; max-width:920px; width:100%; min-width:0; margin:0 auto; padding:4px 0 28px; box-sizing:border-box; color:#f8f5ec; touch-action:manipulation; }
    .kl-set-card { width:100%; max-width:100%; min-width:0; box-sizing:border-box; background:linear-gradient(155deg,rgba(28,39,82,.94),rgba(15,22,48,.96)); border:2.5px solid #12172c; border-radius:20px; padding:17px; box-shadow:0 6px 0 #0d1226, 0 14px 30px rgba(5,8,22,.42); }
    .kl-set-head { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:10px; margin-bottom:12px; }
    .kl-set-title { margin:0; font-size:1.12rem; font-weight:800; color:#ffe680; text-shadow:0 1.5px 0 #11162a; }
    .kl-set-sub { margin:4px 0 0; font-size:0.86rem; color:#c8d5f2; line-height:1.45; }
    .kl-set-row { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:12px; padding:11px 0; border-top:1px solid rgba(255,255,255,.1); }
    .kl-set-row:first-of-type { border-top:none; padding-top:4px; }
    .kl-set-label { flex:1 1 240px; min-width:0; }
    .kl-set-label strong { display:block; font-size:0.94rem; color:#fff7e2; }
    .kl-set-label span { display:block; font-size:0.81rem; color:#bcc9eb; margin-top:2px; line-height:1.38; }
    .kl-set-ctrl { display:flex; align-items:center; gap:8px; flex-wrap:wrap; }
    .kl-set-range { width:155px; accent-color:#ffd84d; cursor:pointer; }
    .kl-set-num { min-width:56px; text-align:right; font-weight:800; color:#ffe680; font-variant-numeric:tabular-nums; }
    .kl-set-switch { position:relative; display:inline-flex; align-items:center; width:54px; height:30px; cursor:pointer; touch-action:manipulation; }
    .kl-set-switch input { opacity:0; width:0; height:0; }
    .kl-set-track { position:absolute; inset:0; border-radius:999px; background:rgba(95,112,152,.5); border:2px solid #12172c; transition:background .18s; }
    .kl-set-track::after { content:''; position:absolute; top:2px; left:2px; width:22px; height:22px; border-radius:50%; background:#fff9eb; transition:transform .18s; }
    .kl-set-switch input:checked + .kl-set-track { background:linear-gradient(180deg,#ffe047,#e89012); }
    .kl-set-switch input:checked + .kl-set-track::after { transform:translateX(24px); }
    .kl-set-btn { appearance:none; border:2px solid #12172c; background:linear-gradient(180deg,#394f99,#213066); color:#fff9ea; font-weight:800; font-size:0.84rem; padding:8px 13px; border-radius:12px; cursor:pointer; touch-action:manipulation; box-shadow:0 3px 0 #101528; }
    .kl-set-btn:disabled { opacity:.5; cursor:not-allowed; }
    .kl-set-btn-gold { background:linear-gradient(180deg,#ffe047,#e89012); color:#1c1102; box-shadow:0 3px 0 #874104; }
    .kl-set-pill { padding:7px 12px; border-radius:11px; border:2px solid #12172c; background:#19234a; color:#dbe5ff; font-size:0.82rem; font-weight:800; cursor:pointer; touch-action:manipulation; box-shadow:0 3px 0 #0e1326; }
    .kl-set-pill.active { background:linear-gradient(180deg,#ffe047,#e89012); color:#1b1002; box-shadow:0 3px 0 #874104; }
    .kl-set-bar { width:100%; height:10px; border-radius:999px; background:rgba(0,0,0,.35); border:1.5px solid #11162a; overflow:hidden; margin:6px 0 8px; }
    .kl-set-bar-fill { height:100%; background:linear-gradient(90deg,#62e09a,#ffe047); border-radius:999px; }
    .kl-set-bar-fill-patch { height:100%; background:linear-gradient(90deg,#52d2ff,#ffe047); border-radius:999px; }
    .kl-set-warn { background:rgba(212,112,46,.2); border:2px solid #ffaa4c; border-radius:14px; padding:10px 13px; font-size:0.85rem; color:#ffe3bf; line-height:1.42; margin-bottom:8px; }
    .kl-set-info { background:rgba(66,142,235,.18); border:2px solid #6ec2ff; border-radius:14px; padding:10px 13px; font-size:0.85rem; color:#dcedff; line-height:1.42; margin-bottom:8px; }
    .kl-set-med { background:rgba(12,18,38,.78); border:1.5px solid rgba(255,255,255,.14); border-radius:14px; padding:12px 14px; font-size:0.82rem; color:#b7c4e4; line-height:1.45; }
    .kl-set-input { width:100%; box-sizing:border-box; background:rgba(9,14,30,.9); border:2px solid rgba(246,206,114,.4); border-radius:11px; color:#fff; padding:9px 11px; font-size:0.9rem; }
    .kl-set-time { background:rgba(9,14,30,.9); border:2px solid rgba(246,206,114,.45); border-radius:11px; color:#ffe680; padding:7px 10px; font-size:0.92rem; font-weight:800; }
    .kl-set-cloud-grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,230px),1fr)); gap:10px; margin:8px 0 10px; }
    .kl-set-cloud-msg { min-height:20px; margin-top:8px; font-size:0.86rem; font-weight:800; color:#9bf3b4; line-height:1.4; }
    .kl-set-cloud-msg.err { color:#ff9fa8; }
    .kl-pin-box { max-width:360px; margin:8px auto; text-align:center; display:flex; flex-direction:column; gap:10px; }
    .kl-pin-info { display:flex; flex-direction:column; align-items:center; }
    .kl-pin-dots { display:flex; justify-content:center; gap:14px; margin:12px 0 6px; }
    .kl-pin-dot { width:16px; height:16px; border-radius:50%; border:2px solid rgba(246,206,114,.75); background:rgba(10,16,34,.75); }
    .kl-pin-dot.filled { background:#ffe047; box-shadow:0 0 10px rgba(255,224,71,.65); }
    .kl-pin-pad { display:grid; grid-template-columns:repeat(3,1fr); gap:8px; }
    .kl-pin-key { height:48px; border-radius:12px; border:2px solid #12172c; background:linear-gradient(180deg,#2c3c75,#1a254d); box-shadow:0 3px 0 #0e1326; color:#fff6df; font-size:1.15rem; font-weight:800; cursor:pointer; touch-action:manipulation; }
    .kl-pin-key:active { transform:translateY(2px); box-shadow:0 1px 0 #0e1326; }
    .kl-pin-err { min-height:18px; color:#ff9fa8; font-size:0.84rem; font-weight:800; margin-top:4px; }
    .kl-pin-modal-bg { position:fixed; inset:0; z-index:9990; background:rgba(6,10,24,.82); backdrop-filter:blur(6px); display:flex; align-items:center; justify-content:center; padding:12px; }
    .kl-pin-modal-card { width:100%; max-width:420px; }
    .kl-set-input-pin { width:110px; background:rgba(9,14,30,.9); border:2px solid rgba(246,206,114,.45); border-radius:10px; color:#fff; padding:8px 10px; font-size:1rem; text-align:center; letter-spacing:4px; }
    /* Układ 2-kolumnowy na ekranach poziomych (ZERO przewijania na telefonie!) */
    @media (max-height: 540px) and (orientation: landscape) {
      .kl-pin-modal-card { max-width: min(92vw, 580px); padding: 12px 16px !important; }
      .kl-set-card.kl-pin-host-card { padding: 12px 16px !important; }
      .kl-pin-box {
        max-width: 560px;
        margin: 0 auto;
        display: grid;
        grid-template-columns: minmax(180px, 1fr) 236px;
        align-items: center;
        gap: 16px;
        text-align: left;
      }
      .kl-pin-info { align-items: flex-start; }
      .kl-pin-info .kl-set-title { font-size: 1.02rem; }
      .kl-pin-info .kl-set-sub { font-size: 0.78rem; line-height: 1.32; }
      .kl-pin-dots { justify-content: flex-start; gap: 12px; margin: 10px 0 4px; }
      .kl-pin-pad { gap: 6px; }
      .kl-pin-key { height: 40px; font-size: 1.05rem; border-radius: 10px; }
    }
  `;
  document.head.appendChild(style);
}

function mountPinPad(targetEl, { title, subtitle, showCancel = false, onSuccess, onCancel }) {
  const cfg = loadParentConfig(); let entered = ''; let errText = '';
  function renderPad() {
    const dots = [0, 1, 2, 3].map((i) => `<span class="kl-pin-dot ${i < entered.length ? 'filled' : ''}"></span>`).join('');
    targetEl.innerHTML = `
      <div class="kl-pin-box">
        <div class="kl-pin-info">
          <h3 class="kl-set-title">🔒 ${escapeHtml(title || 'Strefa Rodzica')}</h3>
          <p class="kl-set-sub">${escapeHtml(subtitle || 'Wpisz 4-cyfrowy PIN Rodzica (domyślny: 1234).')}</p>
          <div class="kl-pin-dots">${dots}</div>
          <div class="kl-pin-err">${escapeHtml(errText)}</div>
          ${showCancel ? '<div style="margin-top:6px;"><button type="button" class="kl-set-btn" id="kl-pin-cancel">Anuluj</button></div>' : ''}
        </div>
        <div class="kl-pin-pad">
          ${['1','2','3','4','5','6','7','8','9','C','0','⌫'].map((k) => `<button type="button" class="kl-pin-key" data-key="${k}">${k}</button>`).join('')}
        </div>
      </div>`;
    targetEl.querySelectorAll('[data-key]').forEach((b) => b.addEventListener('click', () => handleKey(b.dataset.key)));
    targetEl.querySelector('#kl-pin-cancel')?.addEventListener('click', () => { cleanup(); onCancel?.(); });
  }
  function handleKey(key) {
    errText = ''; if (key === 'C') { entered = ''; renderPad(); return; }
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
  window.addEventListener('keydown', onKeyDown); renderPad(); return cleanup;
}

export function openPinModal({ title = 'Potwierdzenie Rodzica', subtitle = '', onSuccess, onCancel } = {}) {
  ensureSettingsStyles();
  const overlay = document.createElement('div'); overlay.className = 'kl-pin-modal-bg';
  const card = document.createElement('div'); card.className = 'kl-set-card kl-pin-modal-card';
  overlay.appendChild(card); document.body.appendChild(overlay);
  const close = () => overlay.parentNode?.removeChild(overlay);
  mountPinPad(card, { title, subtitle: subtitle || 'Wpisz 4-cyfrowy PIN Rodzica.', showCancel: true, onSuccess: () => { close(); onSuccess?.(); }, onCancel: () => { close(); onCancel?.(); } });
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
      try { await pushRemoteParentConfig(); const fb = container.querySelector('#kl-set-feedback'); if (fb) fb.textContent = 'Zapisano lokalnie i wysłano do chmury ☁️.'; } catch { /* ok */ }
    }, 850);
  }

  function downloadBackupJson() {
    const blob = new Blob([JSON.stringify(exportFullBackup(), null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob); const a = document.createElement('a');
    a.href = url; a.download = `krolestwo-leny-kopia-${getTodayKey()}.json`;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function render() {
    if (cleanupPin) { cleanupPin(); cleanupPin = null; }
    if (!parentUnlocked) {
      container.innerHTML = `<div class="kl-set-wrap"><section class="kl-set-card kl-pin-host-card" id="kl-pin-host"></section></div>`;
      cleanupPin = mountPinPad(container.querySelector('#kl-pin-host'), {
        title: 'Panel Ustawień Rodzica',
        subtitle: 'Wpisz 4-cyfrowy PIN (domyślny: 1234), aby zarządzać limitami R/G, Taśmą, Chmurą i aktualizacjami.',
        onSuccess: () => render()
      });
      return;
    }

    const cfg = loadParentConfig(); const pet = loadPetState();
    const daily = getDailyLimitStatus(pet, cfg, 'dichoptic');
    const alerts = computeParentAlerts(loadSessions());
    const cld = loadCloudConfig(); const configured = isCloudConfigured(); const signedIn = isParentCloudSignedIn();
    const isNativeOta = isNativeOtaAvailable();
    const otaVer = getInstalledOtaVersion();

    container.innerHTML = `
      <div class="kl-set-wrap">
        ${cfg.testMode ? '<div class="kl-set-warn">🧪 <strong>TRYB TESTOWY RODZICA AKTYWNY!</strong> Wyniki nie zapisują się w historii Leny i nie zużywają limitów.</div>' : ''}

        <section class="kl-set-card">
          <div class="kl-set-head">
            <h3 class="kl-set-title">🔔 Ciche Alerty Rodzica (${alerts.length})</h3>
            <button type="button" id="kl-set-lock" class="kl-set-btn">🔒 Zablokuj panel</button>
          </div>
          ${alerts.length ? alerts.map((a) => `<div class="${a.level === 'warn' ? 'kl-set-warn' : 'kl-set-info'}">${escapeHtml(a.text)}</div>`).join('')
            : '<div class="kl-set-info" style="margin-bottom:0;">✅ Brak alertów — wszystkie sesje wyglądają stabilnie i higienicznie!</div>'}
          <div class="kl-set-info" style="margin-top:8px;margin-bottom:0;">
            ❄️ <strong>Seria & Tarcza Serii:</strong> ${pet.streakDays || 0} dni z rzędu &bull; Zapasowe Tarcze: <strong>×${pet.streakFreezes || 0}/3</strong> (1 darmowa co poniedziałek — automatycznie chroni serię przy 1–2 dniach przerwy!).
          </div>
        </section>

        <section class="kl-set-card">
          <h3 class="kl-set-title" style="margin-bottom:4px;">🔄 Aktualizacje Aplikacji (jak w Brawl Stars)</h3>
          <p class="kl-set-sub">Tryb: <strong>${isNativeOta ? '📱 Natywna aplikacja Android (.apk)' : '🌐 Przeglądarka WWW'}</strong> &bull; Zainstalowana paczka: <strong>${escapeHtml(otaVer === 'builtin' ? 'Wersja bazowa (.apk)' : otaVer)}</strong></p>
          <div class="kl-set-row">
            <div class="kl-set-label"><strong>Pobierz nowości bezpośrednio na telefon</strong><span>Nowe Skiny, gry i poprawki z gra.przystanlogopedy.pl bez instalowania nowego .apk!</span></div>
            <div class="kl-set-ctrl">
              <button type="button" id="kl-ota-check" class="kl-set-btn kl-set-btn-gold">🔄 Sprawdź i Zaktualizuj</button>
              ${isNativeOta && otaVer !== 'builtin' ? '<button type="button" id="kl-ota-reset" class="kl-set-btn">↩️ Wersja bazowa</button>' : ''}
            </div>
          </div>
        </section>

        <section class="kl-set-card">
          <h3 class="kl-set-title" style="margin-bottom:6px;">⏱️ Higiena Wzroku, Joystick & Grafika 3D</h3>
          <div class="kl-set-row">
            <div class="kl-set-label"><strong>👓 Okulary R/G dziś: ${formatMinSec(daily.dichopticPlayedSec)} / ${daily.dichopticLimitMin} min</strong><span>Wspólny limit wysyłany do chmury.</span><div class="kl-set-bar"><div class="kl-set-bar-fill" style="width:${daily.dichopticPct}%;"></div></div></div>
            <div class="kl-set-ctrl"><input id="kl-cfg-limit" class="kl-set-range" type="range" min="5" max="90" step="5" value="${cfg.dailyLimitMin}"/><span id="kl-cfg-limit-v" class="kl-set-num">${cfg.dailyLimitMin} min</span><button type="button" id="kl-cfg-add10" class="kl-set-btn">+10m dziś</button></div>
          </div>
          <div class="kl-set-row">
            <div class="kl-set-label"><strong>🩹 Matowa Biała Taśma dziś: ${formatMinSec(daily.patchPlayedSec)} / ${daily.patchLimitMin} min</strong><span>Lokalnie na tym urządzeniu.</span><div class="kl-set-bar"><div class="kl-set-bar-fill-patch" style="width:${daily.patchPct}%;"></div></div></div>
            <div class="kl-set-ctrl"><input id="kl-cfg-patchlim" class="kl-set-range" type="range" min="5" max="45" step="5" value="${cfg.patchDailyLimitMin}"/><span id="kl-cfg-patchlim-v" class="kl-set-num">${cfg.patchDailyLimitMin} min</span><button type="button" id="kl-cfg-add10p" class="kl-set-btn">+10m dziś</button></div>
          </div>
          <div class="kl-set-row">
            <div class="kl-set-label"><strong>Łagodne ostrzeżenie łącznego czasu</strong><span>Przypomina w przerwie 20-20-20 o odpoczynku bez ekranu.</span></div>
            <div class="kl-set-ctrl"><input id="kl-cfg-warnmin" class="kl-set-range" type="range" min="20" max="90" step="5" value="${cfg.totalScreenWarnMin}"/><span id="kl-cfg-warnmin-v" class="kl-set-num">${cfg.totalScreenWarnMin} min</span></div>
          </div>
          <div class="kl-set-row">
            <div class="kl-set-label"><strong>Przerwa 20-20-20</strong><span>Wyłącznie między rundami.</span></div>
            <div class="kl-set-ctrl">${[180, 300, 600].map((sec) => `<button type="button" class="kl-set-pill ${cfg.breakIntervalSec === sec ? 'active' : ''}" data-break-sec="${sec}">Co ${sec / 60} min</button>`).join('')}</div>
          </div>
          <div class="kl-set-row">
            <div class="kl-set-label"><strong>⏰ Cicha Przypominajka Dnia (wewnątrz apki)</strong><span>Jeden bezdźwięczny baner po wybranej godzinie, jeśli dziś nie było jeszcze rundy.</span></div>
            <div class="kl-set-ctrl"><input id="kl-cfg-remtime" class="kl-set-time" type="time" value="${escapeHtml(cfg.reminderTime || '17:30')}"/><label class="kl-set-switch"><input id="kl-cfg-remon" type="checkbox" ${cfg.reminderEnabled ? 'checked' : ''}/><span class="kl-set-track"></span></label></div>
          </div>
          <div class="kl-set-row">
            <div class="kl-set-label"><strong>🕹️ Pływający Joystick Mobilny</strong><span>Ułatwia sterowanie w grach ruchu (wąż, wyścigi, rakieta, labirynt, hokej) na telefonie.</span></div>
            <label class="kl-set-switch"><input id="kl-cfg-joy" type="checkbox" ${cfg.joystickEnabled !== false ? 'checked' : ''}/><span class="kl-set-track"></span></label>
          </div>
          <div class="kl-set-row">
            <div class="kl-set-label"><strong>Pozwól Lenie przełączać Okulary R/G ↔ Taśma</strong><span>Gdy wyłączysz, zmiana wymaga PIN-u Rodzica.</span></div>
            <label class="kl-set-switch"><input id="kl-cfg-selfmode" type="checkbox" ${cfg.allowSelfModeSwitch ? 'checked' : ''}/><span class="kl-set-track"></span></label>
          </div>
          <div class="kl-set-row">
            <div class="kl-set-label"><strong>🎮 Jakość 3D Świata (Lobby i Dropy)</strong><span>Wszystkie 33 gry zawsze działają w czystym Canvas 2D (60 fps)!</span></div>
            <div class="kl-set-ctrl">${QUALITY_OPTIONS.map((q) => `<button type="button" class="kl-set-pill ${(cfg.quality3d || 'auto') === q.id ? 'active' : ''}" data-q3d="${q.id}">${q.label}</button>`).join('')}</div>
          </div>
        </section>

        <section class="kl-set-card">
          <h3 class="kl-set-title" style="margin-bottom:6px;">⚙️ Parametry Terapii Dichoptycznej (Okulary R/G)</h3>
          <div class="kl-set-row">
            <div class="kl-set-label"><strong>Kontrast Oka Prawego (filtr Czerwony)</strong><span>20–100% (domyślnie 60%).</span></div>
            <div class="kl-set-ctrl"><input id="kl-cfg-contrast" class="kl-set-range" type="range" min="20" max="100" value="${cfg.rightEyeContrast}"/><span id="kl-cfg-contrast-v" class="kl-set-num">${cfg.rightEyeContrast}%</span></div>
          </div>
          <div class="kl-set-row"><div class="kl-set-label"><strong>Skalowanie jasności celów Oka Lewego (Poz. 1–10)</strong></div><label class="kl-set-switch"><input id="kl-cfg-scale-l" type="checkbox" ${cfg.scaleTargetContrast ? 'checked' : ''}/><span class="kl-set-track"></span></label></div>
          <div class="kl-set-row"><div class="kl-set-label"><strong>Auto-Balans (tylko R/G)</strong></div><label class="kl-set-switch"><input id="kl-cfg-autobal" type="checkbox" ${cfg.autoBalance ? 'checked' : ''}/><span class="kl-set-track"></span></label></div>
          <div class="kl-set-row"><div class="kl-set-label"><strong>Standardowy czas rundy</strong></div><div class="kl-set-ctrl">${[30, 45, 60].map((sec) => `<button type="button" class="kl-set-pill ${cfg.roundDurationSec === sec ? 'active' : ''}" data-round-sec="${sec}">${sec} s</button>`).join('')}</div></div>
          <div class="kl-set-row"><div class="kl-set-label"><strong>Test 4 Kształtów przed rundą R/G</strong></div><label class="kl-set-switch"><input id="kl-cfg-4shape" type="checkbox" ${cfg.requireFourShapeTest ? 'checked' : ''}/><span class="kl-set-track"></span></label></div>
        </section>

        <section class="kl-set-card">
          <h3 class="kl-set-title" style="margin-bottom:4px;">☁️ Chmura Supabase & Zdalna Kontrola Rodzica</h3>
          <p class="kl-set-sub">Status: <strong>${configured ? '🟢 Skonfigurowana' : '⚪ Lokalna'}</strong> • Ostatni sync: <strong>${escapeHtml(formatSyncTime(cld.lastSyncAt))}</strong> • Kolejka: <strong>${getUnsyncedSessions().length}</strong></p>
          <div class="kl-set-cloud-grid">
            <div><label for="kl-cld-url" style="display:block;font-size:0.8rem;color:#c5d2ef;margin-bottom:4px;">Project URL</label><input id="kl-cld-url" class="kl-set-input" type="url" placeholder="https://xxxx.supabase.co" value="${escapeHtml(cld.url)}"/></div>
            <div><label for="kl-cld-key" style="display:block;font-size:0.8rem;color:#c5d2ef;margin-bottom:4px;">Publishable key</label><input id="kl-cld-key" class="kl-set-input" type="password" placeholder="sb_publishable_..." value="${escapeHtml(cld.anonKey)}"/></div>
          </div>
          <div class="kl-set-ctrl" style="margin-bottom:10px;">
            <button type="button" id="kl-cld-save" class="kl-set-btn" ${cloudBusy ? 'disabled' : ''}>💾 Zapisz adres i klucz</button>
            <button type="button" id="kl-cld-sync" class="kl-set-btn kl-set-btn-gold" ${cloudBusy ? 'disabled' : ''}>${cloudBusy ? '⏳ Łączenie...' : '🔄 Testuj i Synchronizuj'}</button>
          </div>
          ${signedIn ? `<div class="kl-set-ctrl"><span style="font-size:0.84rem;color:#9bf3b4;">🟢 ${escapeHtml(cld.email || 'Rodzic')}</span><button type="button" id="kl-cld-pushcfg" class="kl-set-btn kl-set-btn-gold" ${cloudBusy ? 'disabled' : ''}>📤 Wyślij ustawienia R/G</button><button type="button" id="kl-cld-logout" class="kl-set-btn" ${cloudBusy ? 'disabled' : ''}>Wyloguj</button></div>`
            : `<div class="kl-set-cloud-grid"><input id="kl-cld-email" class="kl-set-input" type="email" placeholder="E-mail Rodzica" value="${escapeHtml(cld.email)}"/><input id="kl-cld-pass" class="kl-set-input" type="password" placeholder="Hasło Rodzica"/></div><button type="button" id="kl-cld-login" class="kl-set-btn" ${cloudBusy ? 'disabled' : ''}>🔐 Zaloguj Rodzica</button>`}
          <div class="kl-set-cloud-msg ${cloudIsErr ? 'err' : ''}">${escapeHtml(cloudMsg)}</div>
        </section>

        <section class="kl-set-card">
          <h3 class="kl-set-title" style="margin-bottom:8px;">🛡️ Zabezpieczenia, Diagnostyk i Kopia</h3>
          <div class="kl-set-row"><div class="kl-set-label"><strong>🔬 Diagnostyk Ekranu, FPS i Cache</strong></div><button type="button" id="kl-cfg-diag" class="kl-set-btn kl-set-btn-gold">🔬 Otwórz Diagnostyk</button></div>
          <div class="kl-set-row"><div class="kl-set-label"><strong>Zezwól na rotację ról L/P</strong><span>Domyślnie ZABLOKOWANA.</span></div><label class="kl-set-switch"><input id="kl-cfg-allow-rot" type="checkbox" ${cfg.allowRoleRotation ? 'checked' : ''}/><span class="kl-set-track"></span></label></div>
          ${cfg.allowRoleRotation ? `<div class="kl-set-row"><div class="kl-set-label"><strong>⚠️ Zamień role L ↔ P</strong></div><label class="kl-set-switch"><input id="kl-cfg-swapped" type="checkbox" ${cfg.rolesSwapped ? 'checked' : ''}/><span class="kl-set-track"></span></label></div>` : ''}
          <div class="kl-set-row"><div class="kl-set-label"><strong>Tryb Testowy Rodzica</strong><span>Testy bez zapisywania statystyk Leny.</span></div><label class="kl-set-switch"><input id="kl-cfg-testmode" type="checkbox" ${cfg.testMode ? 'checked' : ''}/><span class="kl-set-track"></span></label></div>
          <div class="kl-set-row"><div class="kl-set-label"><strong>Odblokuj wszystkie 10 poziomów</strong></div><label class="kl-set-switch"><input id="kl-cfg-unlock-lvl" type="checkbox" ${cfg.unlockAllLevels ? 'checked' : ''}/><span class="kl-set-track"></span></label></div>
          <div class="kl-set-row"><div class="kl-set-label"><strong>Zmiana PIN-u Rodzica</strong></div><div class="kl-set-ctrl"><input id="kl-cfg-newpin" class="kl-set-input-pin" type="password" inputmode="numeric" maxlength="4" placeholder="••••"/><button type="button" id="kl-cfg-savepin" class="kl-set-btn">Zmień PIN</button></div></div>
          <div class="kl-set-row"><div class="kl-set-label"><strong>Kopia zapasowa JSON</strong></div><button type="button" id="kl-cfg-export" class="kl-set-btn">💾 Pobierz JSON</button></div>
          <div id="kl-set-feedback" style="min-height:20px;color:#9bf3b4;font-weight:800;font-size:0.86rem;margin-bottom:8px;">${escapeHtml(feedbackMsg)}</div>
          <div class="kl-set-med"><strong>Informacja medyczna:</strong> Aplikacja edukacyjno-wspomagająca — nie stanowi wyrobu medycznego.</div>
        </section>
      </div>`;
    bindEvents();
  }

  function saveCloudInputsFromDom() {
    saveCloudConfig({ url: normalizeSupabaseUrl(container.querySelector('#kl-cld-url')?.value || ''), anonKey: String(container.querySelector('#kl-cld-key')?.value || '').trim() });
  }

  function bindEvents() {
    const saveAndNotify = (patch, msg = '', rerender = false, syncCloud = false) => {
      saveParentConfig(patch); feedbackMsg = msg;
      const fb = container.querySelector('#kl-set-feedback'); if (fb) fb.textContent = feedbackMsg;
      notifyChanged(); if (syncCloud) scheduleCloudConfigPush(); if (rerender) render();
    };
    container.querySelector('#kl-set-lock')?.addEventListener('click', () => { lockParentPanel(); render(); });
    container.querySelector('#kl-cfg-diag')?.addEventListener('click', () => openDiagnosticsModal());
    container.querySelector('#kl-ota-check')?.addEventListener('click', () => openOtaUpdateModal());
    container.querySelector('#kl-ota-reset')?.addEventListener('click', async () => {
      const ok = await resetOtaToBuiltin();
      if (!ok) { feedbackMsg = 'Nie udało się przywrócić wersji bazowej.'; render(); }
    });

    const bindRange = (id, vid, suffix, key, syncCloud) => {
      const el = container.querySelector(`#${id}`); const lbl = container.querySelector(`#${vid}`);
      el?.addEventListener('input', () => { const val = Number(el.value); if (lbl) lbl.textContent = `${val}${suffix}`; saveAndNotify({ [key]: val }, '', false, syncCloud); });
    };
    bindRange('kl-cfg-limit', 'kl-cfg-limit-v', ' min', 'dailyLimitMin', true);
    bindRange('kl-cfg-patchlim', 'kl-cfg-patchlim-v', ' min', 'patchDailyLimitMin', false);
    bindRange('kl-cfg-warnmin', 'kl-cfg-warnmin-v', ' min', 'totalScreenWarnMin', false);
    bindRange('kl-cfg-contrast', 'kl-cfg-contrast-v', '%', 'rightEyeContrast', true);

    container.querySelector('#kl-cfg-add10')?.addEventListener('click', () => { addBonusDailyMinutes(10, 'dichoptic'); feedbackMsg = 'Dodano +10 min (R/G).'; notifyChanged(); render(); });
    container.querySelector('#kl-cfg-add10p')?.addEventListener('click', () => { addBonusDailyMinutes(10, 'patch'); feedbackMsg = 'Dodano +10 min (Taśma).'; notifyChanged(); render(); });
    container.querySelectorAll('[data-break-sec]').forEach((b) => b.addEventListener('click', () => saveAndNotify({ breakIntervalSec: Number(b.dataset.breakSec) }, 'Zmieniono interwał 20-20-20.', true)));
    container.querySelectorAll('[data-round-sec]').forEach((b) => b.addEventListener('click', () => saveAndNotify({ roundDurationSec: Number(b.dataset.roundSec) }, 'Zmieniono czas rundy.', true)));
    container.querySelectorAll('[data-q3d]').forEach((b) => b.addEventListener('click', () => { const q = b.dataset.q3d; saveAndNotify({ quality3d: q }, `Zmieniono grafikę 3D na: ${QUALITY_OPTIONS.find((x) => x.id === q)?.label || q}.`, true); }));
    container.querySelector('#kl-cfg-remon')?.addEventListener('change', (e) => saveAndNotify({ reminderEnabled: e.target.checked }, e.target.checked ? 'Włączono cichą przypominajkę dnia.' : 'Wyłączono przypominajkę.'));
    container.querySelector('#kl-cfg-remtime')?.addEventListener('change', (e) => saveAndNotify({ reminderTime: e.target.value || '17:30' }, 'Zapisano godzinę przypominajki.'));
    container.querySelector('#kl-cfg-joy')?.addEventListener('change', (e) => saveAndNotify({ joystickEnabled: e.target.checked }, e.target.checked ? 'Joystick mobilny WŁ.' : 'Joystick mobilny WYŁ.'));
    container.querySelector('#kl-cfg-selfmode')?.addEventListener('change', (e) => saveAndNotify({ allowSelfModeSwitch: e.target.checked }, 'Zaktualizowano przełączanie trybów.'));
    container.querySelector('#kl-cfg-scale-l')?.addEventListener('change', (e) => saveAndNotify({ scaleTargetContrast: e.target.checked }, 'Zaktualizowano skalowanie Oka L.', false, true));
    container.querySelector('#kl-cfg-autobal')?.addEventListener('change', (e) => saveAndNotify({ autoBalance: e.target.checked }, 'Zaktualizowano Auto-Balans R/G.', false, true));
    container.querySelector('#kl-cfg-4shape')?.addEventListener('change', (e) => saveAndNotify({ requireFourShapeTest: e.target.checked }, 'Zaktualizowano Test 4 Kształtów.'));
    container.querySelector('#kl-cfg-allow-rot')?.addEventListener('change', (e) => { const allow = e.target.checked; saveAndNotify({ allowRoleRotation: allow, rolesSwapped: allow ? loadParentConfig().rolesSwapped : false }, allow ? 'Odblokowano rotację.' : 'Zablokowano rotację.', true, true); });
    container.querySelector('#kl-cfg-swapped')?.addEventListener('change', (e) => saveAndNotify({ rolesSwapped: e.target.checked }, 'Zmieniono kanały L/P.'));
    container.querySelector('#kl-cfg-testmode')?.addEventListener('change', (e) => saveAndNotify({ testMode: e.target.checked }, e.target.checked ? 'Tryb Testowy WŁ.' : 'Tryb Testowy WYŁ.', true));
    container.querySelector('#kl-cfg-unlock-lvl')?.addEventListener('change', (e) => saveAndNotify({ unlockAllLevels: e.target.checked }, 'Zaktualizowano poziomy.'));

    container.querySelector('#kl-cld-save')?.addEventListener('click', () => { saveCloudInputsFromDom(); cloudIsErr = false; cloudMsg = 'Zapisano adres i klucz.'; notifyChanged(); render(); });
    container.querySelector('#kl-cld-sync')?.addEventListener('click', async () => {
      saveCloudInputsFromDom(); cloudBusy = true; cloudIsErr = false; cloudMsg = 'Łączenie...'; render();
      try { await testCloudConnection(); const res = await syncAll({ pullSessions: true, forceConfig: !isParentCloudSignedIn() }); if (!res.ok) throw new Error(res.error); cloudMsg = `✅ Wysłano: ${res.pushedSessions}, pobrano: ${res.pulledSessions}.`; notifyChanged(); }
      catch (err) { cloudIsErr = true; cloudMsg = `⚠️ ${err?.message || 'Błąd.'}`; } finally { cloudBusy = false; render(); }
    });
    container.querySelector('#kl-cld-login')?.addEventListener('click', async () => {
      saveCloudInputsFromDom(); cloudBusy = true; cloudIsErr = false; cloudMsg = 'Logowanie...'; render();
      try { const info = await signInParent(container.querySelector('#kl-cld-email')?.value || '', container.querySelector('#kl-cld-pass')?.value || ''); cloudMsg = `✅ Zalogowano (${info.email}).`; notifyChanged(); }
      catch (err) { cloudIsErr = true; cloudMsg = `⚠️ ${err?.message || 'Błąd.'}`; } finally { cloudBusy = false; render(); }
    });
    container.querySelector('#kl-cld-pushcfg')?.addEventListener('click', async () => {
      cloudBusy = true; cloudIsErr = false; cloudMsg = 'Wysyłanie...'; render();
      try { await pushRemoteParentConfig(); cloudMsg = '✅ Wysłano ustawienia R/G!'; } catch (err) { cloudIsErr = true; cloudMsg = `⚠️ ${err?.message || 'Błąd.'}`; } finally { cloudBusy = false; render(); }
    });
    container.querySelector('#kl-cld-logout')?.addEventListener('click', async () => { cloudBusy = true; render(); await signOutParent(); cloudBusy = false; cloudIsErr = false; cloudMsg = 'Wylogowano.'; render(); });
    container.querySelector('#kl-cfg-savepin')?.addEventListener('click', () => {
      const inp = container.querySelector('#kl-cfg-newpin'); const pin = String(inp?.value || '').replace(/\D/g, '');
      const fb = container.querySelector('#kl-set-feedback'); if (pin.length !== 4) { if (fb) fb.textContent = 'PIN musi mieć 4 cyfry.'; return; }
      saveParentConfig({ parentPin: pin }); if (inp) inp.value = ''; feedbackMsg = 'Zapisano nowy PIN.'; if (fb) fb.textContent = feedbackMsg;
    });
    container.querySelector('#kl-cfg-export')?.addEventListener('click', () => { downloadBackupJson(); feedbackMsg = 'Pobieranie kopii JSON…'; const fb = container.querySelector('#kl-set-feedback'); if (fb) fb.textContent = feedbackMsg; });
  }

  render();
  return function destroy() { if (cleanupPin) { cleanupPin(); cleanupPin = null; } if (autoPushTimer !== null) { window.clearTimeout(autoPushTimer); autoPushTimer = null; } };
}
