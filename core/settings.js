/**
 * Królestwo Leny — Panel Ustawień Rodzica z PIN-em i Chmurą Supabase
 * Krok 2.2a | Czysty ES Module | Styl „Królestwo Leny MAX”
 */

import {
  clamp,
  getTodayKey,
  loadParentConfig,
  saveParentConfig,
  loadPetState,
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

function ensureSettingsStyles() {
  if (document.getElementById('kl-set-styles')) return;
  const style = document.createElement('style');
  style.id = 'kl-set-styles';
  style.textContent = `
    .kl-set-wrap { display:flex; flex-direction:column; gap:16px; max-width:920px; margin:0 auto; padding:6px 4px 28px; color:#f8f5ec; touch-action:manipulation; }
    .kl-set-card { background:linear-gradient(155deg,rgba(22,31,58,.88),rgba(13,19,38,.92)); border:1.5px solid rgba(246,206,114,.36); border-radius:20px; padding:18px; box-shadow:0 14px 34px rgba(5,8,22,.42); backdrop-filter:blur(10px); }
    .kl-set-head { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:10px; margin-bottom:12px; }
    .kl-set-title { margin:0; font-size:1.18rem; font-weight:800; color:#ffe39d; }
    .kl-set-sub { margin:4px 0 0; font-size:0.89rem; color:#c5d1ec; line-height:1.45; }
    .kl-set-row { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:12px; padding:12px 0; border-top:1px solid rgba(255,255,255,.08); }
    .kl-set-row:first-of-type { border-top:none; padding-top:4px; }
    .kl-set-label { flex:1 1 250px; }
    .kl-set-label strong { display:block; font-size:0.96rem; color:#fff6df; }
    .kl-set-label span { display:block; font-size:0.83rem; color:#b7c4e4; margin-top:2px; line-height:1.38; }
    .kl-set-ctrl { display:flex; align-items:center; gap:10px; flex-wrap:wrap; }
    .kl-set-range { width:170px; accent-color:#f4c45c; cursor:pointer; }
    .kl-set-num { min-width:58px; text-align:right; font-weight:800; color:#ffe39d; font-variant-numeric:tabular-nums; }
    .kl-set-switch { position:relative; display:inline-flex; align-items:center; width:54px; height:30px; cursor:pointer; touch-action:manipulation; }
    .kl-set-switch input { opacity:0; width:0; height:0; }
    .kl-set-track { position:absolute; inset:0; border-radius:999px; background:rgba(105,118,150,.45); border:1.5px solid rgba(255,255,255,.2); transition:background .18s; }
    .kl-set-track::after { content:''; position:absolute; top:3px; left:3px; width:21px; height:21px; border-radius:50%; background:#fff9eb; transition:transform .18s; }
    .kl-set-switch input:checked + .kl-set-track { background:linear-gradient(180deg,#f3c45f,#ce932a); border-color:#fff0be; }
    .kl-set-switch input:checked + .kl-set-track::after { transform:translateX(24px); }
    .kl-set-btn { appearance:none; border:1.5px solid rgba(246,206,114,.45); background:linear-gradient(180deg,rgba(58,78,132,.9),rgba(33,47,88,.92)); color:#fff9ea; font-weight:700; font-size:0.88rem; padding:9px 14px; border-radius:12px; cursor:pointer; touch-action:manipulation; }
    .kl-set-btn:disabled { opacity:.5; cursor:not-allowed; }
    .kl-set-btn-gold { background:linear-gradient(180deg,#f3c45f,#cc9129); color:#1c1304; border-color:#ffeaad; }
    .kl-set-pill { padding:7px 13px; border-radius:999px; border:1.5px solid rgba(255,255,255,.18); background:rgba(12,18,36,.72); color:#d5def5; font-size:0.84rem; font-weight:700; cursor:pointer; touch-action:manipulation; }
    .kl-set-pill.active { background:linear-gradient(180deg,#f6cc6d,#d3992e); color:#1b1204; border-color:#fff0bd; }
    .kl-set-bar { width:100%; height:11px; border-radius:999px; background:rgba(255,255,255,.1); overflow:hidden; margin:8px 0; }
    .kl-set-bar-fill { height:100%; background:linear-gradient(90deg,#62d49a,#f5c65b); border-radius:999px; }
    .kl-set-warn { background:rgba(212,112,46,.16); border:1px solid rgba(255,179,97,.48); border-radius:14px; padding:11px 14px; font-size:0.86rem; color:#ffdfb8; line-height:1.45; }
    .kl-set-med { background:rgba(12,18,38,.72); border:1px solid rgba(255,255,255,.14); border-radius:14px; padding:12px 14px; font-size:0.82rem; color:#b7c4e4; line-height:1.45; }
    .kl-set-input { width:100%; box-sizing:border-box; background:rgba(9,14,30,.88); border:1.5px solid rgba(246,206,114,.35); border-radius:11px; color:#fff; padding:9px 11px; font-size:0.9rem; }
    .kl-set-cloud-grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(240px,1fr)); gap:10px; margin:8px 0 10px; }
    .kl-set-cloud-msg { min-height:20px; margin-top:8px; font-size:0.86rem; font-weight:700; color:#9bf3b4; line-height:1.4; }
    .kl-set-cloud-msg.err { color:#ff9fa8; }
    .kl-pin-box { max-width:360px; margin:12px auto; text-align:center; }
    .kl-pin-dots { display:flex; justify-content:center; gap:14px; margin:16px 0; }
    .kl-pin-dot { width:18px; height:18px; border-radius:50%; border:2px solid rgba(246,206,114,.65); background:rgba(10,16,34,.7); }
    .kl-pin-dot.filled { background:#f5c65b; box-shadow:0 0 12px rgba(245,198,91,.55); }
    .kl-pin-pad { display:grid; grid-template-columns:repeat(3,1fr); gap:10px; margin-top:10px; }
    .kl-pin-key { height:52px; border-radius:14px; border:1.5px solid rgba(246,206,114,.35); background:rgba(25,36,68,.88); color:#fff6df; font-size:1.2rem; font-weight:800; cursor:pointer; touch-action:manipulation; }
    .kl-pin-key:active { transform:scale(.96); }
    .kl-pin-err { min-height:20px; color:#ff9fa8; font-size:0.86rem; font-weight:700; margin-top:8px; }
    .kl-pin-modal-bg { position:fixed; inset:0; z-index:9990; background:rgba(6,10,24,.78); backdrop-filter:blur(6px); display:flex; align-items:center; justify-content:center; padding:16px; }
    .kl-set-input-pin { width:110px; background:rgba(9,14,30,.88); border:1.5px solid rgba(246,206,114,.4); border-radius:10px; color:#fff; padding:8px 10px; font-size:1rem; text-align:center; letter-spacing:4px; }
  `;
  document.head.appendChild(style);
}

function mountPinPad(targetEl, { title, subtitle, showCancel = false, onSuccess, onCancel }) {
  const cfg = loadParentConfig();
  let entered = '';
  let errText = '';

  function renderPad() {
    const dots = [0, 1, 2, 3].map((i) => `<span class="kl-pin-dot ${i < entered.length ? 'filled' : ''}"></span>`).join('');
    targetEl.innerHTML = `
      <div class="kl-pin-box">
        <h3 class="kl-set-title">🔒 ${escapeHtml(title || 'Strefa Rodzica')}</h3>
        <p class="kl-set-sub">${escapeHtml(subtitle || 'Wpisz 4-cyfrowy PIN Rodzica (domyślny na start: 1234).')}</p>
        <div class="kl-pin-dots">${dots}</div>
        <div class="kl-pin-pad">
          ${['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', '⌫'].map((k) => `<button type="button" class="kl-pin-key" data-key="${k}">${k}</button>`).join('')}
        </div>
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
        if (entered === cfg.parentPin) {
          parentUnlocked = true;
          cleanup();
          onSuccess?.();
          return;
        }
        errText = 'Nieprawidłowy PIN. Spróbuj ponownie.';
        entered = '';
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
  overlay.appendChild(card);
  document.body.appendChild(overlay);
  const close = () => { if (overlay.parentNode) overlay.parentNode.removeChild(overlay); };

  mountPinPad(card, {
    title,
    subtitle: subtitle || 'Wpisz 4-cyfrowy PIN Rodzica.',
    showCancel: true,
    onSuccess: () => { close(); onSuccess?.(); },
    onCancel: () => { close(); onCancel?.(); }
  });
}

export function renderSettingsView(container, callbacks = {}) {
  if (!container) return () => {};
  ensureSettingsStyles();

  let cleanupPin = null;
  let feedbackMsg = '';
  let cloudMsg = '';
  let cloudIsErr = false;
  let cloudBusy = false;
  let autoPushTimer = null;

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
      } catch {
        // Zapis lokalny nadal obowiązuje
      }
    }, 850);
  }

  function downloadBackupJson() {
    const blob = new Blob([JSON.stringify(exportFullBackup(), null, 2)], { type: 'application/json' });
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
    if (cleanupPin) { cleanupPin(); cleanupPin = null; }

    if (!parentUnlocked) {
      container.innerHTML = `<div class="kl-set-wrap"><section class="kl-set-card" id="kl-pin-host"></section></div>`;
      cleanupPin = mountPinPad(container.querySelector('#kl-pin-host'), {
        title: 'Panel Ustawień Rodzica',
        subtitle: 'Wpisz 4-cyfrowy PIN, aby dostosować terapię, chmurę Supabase i limit czasu (domyślny PIN: 1234).',
        onSuccess: () => render()
      });
      return;
    }

    const cfg = loadParentConfig();
    const pet = loadPetState();
    const daily = getDailyLimitStatus(pet, cfg);
    const cld = loadCloudConfig();
    const configured = isCloudConfigured();
    const signedIn = isParentCloudSignedIn();
    const pendingCount = getUnsyncedSessions().length;

    container.innerHTML = `
      <div class="kl-set-wrap">
        ${cfg.testMode ? '<div class="kl-set-warn">🧪 <strong>TRYB TESTOWY RODZICA AKTYWNY!</strong> Wyniki nie zapisują się w historii Leny i nie zużywają limitu 30 min.</div>' : ''}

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
              <span>Zakres 20%–100% (domyślnie 60%). Niższy kontrast ułatwia aktywację Oka Lewego.</span>
            </div>
            <div class="kl-set-ctrl">
              <input id="kl-cfg-contrast" class="kl-set-range" type="range" min="20" max="100" value="${cfg.rightEyeContrast}" />
              <span id="kl-cfg-contrast-v" class="kl-set-num">${cfg.rightEyeContrast}%</span>
            </div>
          </div>

          <div class="kl-set-row">
            <div class="kl-set-label">
              <strong>Łagodne skalowanie jasności celów Oka Lewego (Poz. 1–10)</strong>
              <span>WŁ: Poz.1 = 100% → Poz.5–10 = twardy próg 80%. WYŁ: stałe 100%.</span>
            </div>
            <label class="kl-set-switch"><input id="kl-cfg-scale-l" type="checkbox" ${cfg.scaleTargetContrast ? 'checked' : ''} /><span class="kl-set-track"></span></label>
          </div>

          <div class="kl-set-row">
            <div class="kl-set-label">
              <strong>Auto-Balans (Staircase)</strong>
              <span>3 rundy ≥85% (≤1 kol.) → +4%; runda &lt;55% → -5% kontrastu Oka Prawego.</span>
            </div>
            <label class="kl-set-switch"><input id="kl-cfg-autobal" type="checkbox" ${cfg.autoBalance ? 'checked' : ''} /><span class="kl-set-track"></span></label>
          </div>

          <div class="kl-set-row">
            <div class="kl-set-label"><strong>Standardowy czas rundy</strong><span>Domyślnie 45 sekund.</span></div>
            <div class="kl-set-ctrl">
              ${[30, 45, 60].map((sec) => `<button type="button" class="kl-set-pill ${cfg.roundDurationSec === sec ? 'active' : ''}" data-round-sec="${sec}">${sec} s</button>`).join('')}
            </div>
          </div>
        </section>

        <section class="kl-set-card">
          <div class="kl-set-head">
            <div>
              <h3 class="kl-set-title">☁️ Chmura Supabase & Zdalna Kontrola Rodzica</h3>
              <p class="kl-set-sub">
                Status: <strong>${configured ? '🟢 Skonfigurowana' : '⚪ Tryb lokalny'}</strong> •
                Ostatnia synchr.: <strong>${escapeHtml(formatSyncTime(cld.lastSyncAt))}</strong> •
                Kolejka offline: <strong>${pendingCount}</strong>.<br/>
                <em>Kalibracja kolorów R/G i Karta 8,5 cm zawsze pozostają wyłącznie lokalne na tym urządzeniu.</em>
              </p>
            </div>
          </div>

          <div class="kl-set-cloud-grid">
            <div>
              <label for="kl-cld-url" style="display:block;font-size:0.8rem;color:#c5d2ef;margin-bottom:4px;">Project URL (z Data API)</label>
              <input id="kl-cld-url" class="kl-set-input" type="url" placeholder="https://xxxx.supabase.co" value="${escapeHtml(cld.url)}" />
            </div>
            <div>
              <label for="kl-cld-key" style="display:block;font-size:0.8rem;color:#c5d2ef;margin-bottom:4px;">Publishable key (sb_publishable_...)</label>
              <input id="kl-cld-key" class="kl-set-input" type="password" placeholder="sb_publishable_..." value="${escapeHtml(cld.anonKey)}" />
            </div>
          </div>

          <div class="kl-set-ctrl" style="margin-bottom:12px;">
            <button type="button" id="kl-cld-save" class="kl-set-btn" ${cloudBusy ? 'disabled' : ''}>💾 Zapisz adres i klucz</button>
            <button type="button" id="kl-cld-sync" class="kl-set-btn kl-set-btn-gold" ${cloudBusy ? 'disabled' : ''}>${cloudBusy ? '⏳ Łączenie...' : '🔄 Testuj i Synchronizuj teraz'}</button>
          </div>

          <div class="kl-set-row" style="padding-bottom:4px;">
            <div class="kl-set-label">
              <strong>🔐 Konto Rodzica (tylko do zdalnej zmiany ustawień terapii)</strong>
              <span>${signedIn
                ? `🟢 Zalogowano jako: <strong>${escapeHtml(cld.email || 'Rodzic')}</strong>. Zmiany kontrastu i limitu wysyłają się same do chmury!`
                : 'Na urządzeniu Leny nie musisz się logować — sesje wysyłają się same. Zaloguj się tutaj na swoim telefonie lub PC, gdy chcesz zdalnie zmieniać ustawienia.'}</span>
            </div>
          </div>

          ${signedIn ? `
            <div class="kl-set-ctrl" style="margin-top:8px;">
              <button type="button" id="kl-cld-pushcfg" class="kl-set-btn kl-set-btn-gold" ${cloudBusy ? 'disabled' : ''}>📤 Wyślij ustawienia do chmury</button>
              <button type="button" id="kl-cld-logout" class="kl-set-btn" ${cloudBusy ? 'disabled' : ''}>Wyloguj Rodzica</button>
            </div>
          ` : `
            <div class="kl-set-cloud-grid" style="margin-top:8px;">
              <input id="kl-cld-email" class="kl-set-input" type="email" placeholder="E-mail Rodzica z Supabase" value="${escapeHtml(cld.email)}" />
              <input id="kl-cld-pass" class="kl-set-input" type="password" placeholder="Hasło Rodzica (nie jest zapisywane)" />
            </div>
            <button type="button" id="kl-cld-login" class="kl-set-btn" ${cloudBusy ? 'disabled' : ''}>🔐 Zaloguj Rodzica</button>
          `}

          <div class="kl-set-cloud-msg ${cloudIsErr ? 'err' : ''}">${escapeHtml(cloudMsg)}</div>
        </section>

        <section class="kl-set-card">
          <div class="kl-set-head">
            <div>
              <h3 class="kl-set-title">⏱️ Higiena Wzroku: Limit 30 min i Przerwa 20-20-20</h3>
              <p class="kl-set-sub">Dzisiaj zagrano: <strong>${formatMinSec(daily.playedSec)}</strong> z <strong>${daily.totalLimitMin} min</strong> (przerwy 20-20-20 dziś: <strong>${pet.daily.breaksCompleted}</strong>).</p>
            </div>
            <button type="button" id="kl-cfg-add10" class="kl-set-btn kl-set-btn-gold">+10 min tylko na dziś</button>
          </div>
          <div class="kl-set-bar"><div class="kl-set-bar-fill" style="width:${daily.pct}%;"></div></div>

          <div class="kl-set-row">
            <div class="kl-set-label"><strong>Stały dzienny limit realnej gry</strong><span>Zalecany: 30 minut (1800 s).</span></div>
            <div class="kl-set-ctrl">
              <input id="kl-cfg-limit" class="kl-set-range" type="range" min="5" max="90" step="5" value="${cfg.dailyLimitMin}" />
              <span id="kl-cfg-limit-v" class="kl-set-num">${cfg.dailyLimitMin} min</span>
            </div>
          </div>

          <div class="kl-set-row">
            <div class="kl-set-label"><strong>Przerwa 20-20-20 (patrzenie w dal 20 s)</strong><span>Wyłącznie między rundami.</span></div>
            <div class="kl-set-ctrl">
              ${[180, 300, 600].map((sec) => `<button type="button" class="kl-set-pill ${cfg.breakIntervalSec === sec ? 'active' : ''}" data-break-sec="${sec}">Co ${sec / 60} min</button>`).join('')}
            </div>
          </div>

          <div class="kl-set-row">
            <div class="kl-set-label"><strong>Test 4 Kształtów przed sesją (Anti-Cheating)</strong><span>Sprawdza widzenie Oka Lewego w okularach.</span></div>
            <label class="kl-set-switch"><input id="kl-cfg-4shape" type="checkbox" ${cfg.requireFourShapeTest ? 'checked' : ''} /><span class="kl-set-track"></span></label>
          </div>
        </section>

        <section class="kl-set-card">
          <h3 class="kl-set-title" style="margin-bottom:8px;">🛡️ Zabezpieczenia Optyczne i Tryb Rodzica</h3>

          <div class="kl-set-row">
            <div class="kl-set-label"><strong>Zezwól na rotację ról L/P</strong><span>Domyślnie ZABLOKOWANA. Wyłączenie resetuje Oko Lewe = Zielony.</span></div>
            <label class="kl-set-switch"><input id="kl-cfg-allow-rot" type="checkbox" ${cfg.allowRoleRotation ? 'checked' : ''} /><span class="kl-set-track"></span></label>
          </div>

          ${cfg.allowRoleRotation ? `
            <div class="kl-set-row">
              <div class="kl-set-label"><strong>⚠️ Zamień role L ↔ P (tylko za zgodą specjalisty)</strong><span>Zamienia kanał celu i przeszkody.</span></div>
              <label class="kl-set-switch"><input id="kl-cfg-swapped" type="checkbox" ${cfg.rolesSwapped ? 'checked' : ''} /><span class="kl-set-track"></span></label>
            </div>
          ` : ''}

          <div class="kl-set-row">
            <div class="kl-set-label"><strong>Tryb Testowy Rodzica</strong><span>Testy bez zapisywania sesji Leny i bez zużywania limitu 30 min.</span></div>
            <label class="kl-set-switch"><input id="kl-cfg-testmode" type="checkbox" ${cfg.testMode ? 'checked' : ''} /><span class="kl-set-track"></span></label>
          </div>

          <div class="kl-set-row">
            <div class="kl-set-label"><strong>Odblokuj wszystkie 10 poziomów w każdej grze</strong><span>Otwiera poziomy 1–10 od razu.</span></div>
            <label class="kl-set-switch"><input id="kl-cfg-unlock-lvl" type="checkbox" ${cfg.unlockAllLevels ? 'checked' : ''} /><span class="kl-set-track"></span></label>
          </div>
        </section>

        <section class="kl-set-card">
          <h3 class="kl-set-title" style="margin-bottom:8px;">🔑 PIN Rodzica i Kopia Zapasowa</h3>
          <div class="kl-set-row">
            <div class="kl-set-label"><strong>Zmiana 4-cyfrowego PIN-u (lokalnie)</strong><span>Wpisz 4 cyfry i kliknij „Zmień PIN”.</span></div>
            <div class="kl-set-ctrl">
              <input id="kl-cfg-newpin" class="kl-set-input-pin" type="password" inputmode="numeric" maxlength="4" placeholder="••••" />
              <button type="button" id="kl-cfg-savepin" class="kl-set-btn">Zmień PIN</button>
            </div>
          </div>
          <div class="kl-set-row">
            <div class="kl-set-label"><strong>Kopia zapasowa danych (JSON)</strong><span>Pobiera kalibrację, sesje i stan Królestwa (bez PIN-u i haseł).</span></div>
            <button type="button" id="kl-cfg-export" class="kl-set-btn kl-set-btn-gold">💾 Pobierz kopię JSON</button>
          </div>
          <div id="kl-set-feedback" style="min-height:20px;color:#9bf3b4;font-weight:700;font-size:0.86rem;margin-bottom:10px;">${escapeHtml(feedbackMsg)}</div>
          <div class="kl-set-med"><strong>Informacja medyczna:</strong> Aplikacja „Królestwo Leny” jest narzędziem wspomagająco-edukacyjnym do treningu domowego i logowania sesji — nie stanowi wyrobu medycznego ani porady lekarskiej.</div>
        </section>
      </div>`;

    bindEvents();
  }

  function saveCloudInputsFromDom() {
    const url = normalizeSupabaseUrl(container.querySelector('#kl-cld-url')?.value || '');
    const anonKey = String(container.querySelector('#kl-cld-key')?.value || '').trim();
    saveCloudConfig({ url, anonKey });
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

    const cSlider = container.querySelector('#kl-cfg-contrast');
    cSlider?.addEventListener('input', () => {
      const val = Math.round(clamp(cSlider.value, 20, 100, 60));
      const lbl = container.querySelector('#kl-cfg-contrast-v');
      if (lbl) lbl.textContent = `${val}%`;
      saveAndNotify({ rightEyeContrast: val }, '', false, true);
    });

    container.querySelector('#kl-cfg-scale-l')?.addEventListener('change', (e) => saveAndNotify({ scaleTargetContrast: e.target.checked }, 'Zaktualizowano skalowanie Oka Lewego.', false, true));
    container.querySelector('#kl-cfg-autobal')?.addEventListener('change', (e) => saveAndNotify({ autoBalance: e.target.checked }, 'Zaktualizowano Auto-Balans.', false, true));
    container.querySelectorAll('[data-round-sec]').forEach((b) => b.addEventListener('click', () => saveAndNotify({ roundDurationSec: Number(b.dataset.roundSec) }, 'Zmieniono czas rundy.', true)));

    container.querySelector('#kl-cld-save')?.addEventListener('click', () => {
      saveCloudInputsFromDom();
      cloudIsErr = false;
      cloudMsg = 'Zapisano adres i klucz lokalnie na tym urządzeniu.';
      notifyChanged();
      render();
    });

    container.querySelector('#kl-cld-sync')?.addEventListener('click', async () => {
      saveCloudInputsFromDom();
      cloudBusy = true; cloudIsErr = false; cloudMsg = 'Łączenie z Supabase...'; render();
      try {
        await testCloudConnection();
        const res = await syncAll({ pullSessions: true, forceConfig: !isParentCloudSignedIn() });
        if (!res.ok) throw new Error(res.error);
        cloudMsg = `✅ Połączono! Wysłano: ${res.pushedSessions}, pobrano: ${res.pulledSessions}, Królestwo zsynchronizowane.`;
        notifyChanged();
      } catch (err) {
        cloudIsErr = true;
        cloudMsg = `⚠️ ${err?.message || 'Błąd połączenia z chmurą.'}`;
      } finally {
        cloudBusy = false;
        render();
      }
    });

    container.querySelector('#kl-cld-login')?.addEventListener('click', async () => {
      saveCloudInputsFromDom();
      const email = container.querySelector('#kl-cld-email')?.value || '';
      const pass = container.querySelector('#kl-cld-pass')?.value || '';
      cloudBusy = true; cloudIsErr = false; cloudMsg = 'Logowanie Rodzica...'; render();
      try {
        const info = await signInParent(email, pass);
        cloudMsg = `✅ Zalogowano Rodzica (${info.email}). Możesz zdalnie zapisywać ustawienia terapii!`;
        notifyChanged();
      } catch (err) {
        cloudIsErr = true;
        cloudMsg = `⚠️ ${err?.message || 'Błąd logowania.'}`;
      } finally {
        cloudBusy = false;
        render();
      }
    });

    container.querySelector('#kl-cld-pushcfg')?.addEventListener('click', async () => {
      cloudBusy = true; cloudIsErr = false; cloudMsg = 'Wysyłanie ustawień...'; render();
      try {
        await pushRemoteParentConfig();
        cloudMsg = '✅ Ustawienia terapii wysłane do chmury!';
      } catch (err) {
        cloudIsErr = true;
        cloudMsg = `⚠️ ${err?.message || 'Błąd zapisu.'}`;
      } finally {
        cloudBusy = false;
        render();
      }
    });

    container.querySelector('#kl-cld-logout')?.addEventListener('click', async () => {
      cloudBusy = true; render();
      await signOutParent();
      cloudBusy = false; cloudIsErr = false; cloudMsg = 'Wylogowano konto Rodzica.'; render();
    });

    const limSlider = container.querySelector('#kl-cfg-limit');
    limSlider?.addEventListener('input', () => {
      const val = Math.round(clamp(limSlider.value, 5, 90, 30));
      const lbl = container.querySelector('#kl-cfg-limit-v');
      if (lbl) lbl.textContent = `${val} min`;
      saveAndNotify({ dailyLimitMin: val }, '', false, true);
    });

    container.querySelector('#kl-cfg-add10')?.addEventListener('click', () => {
      addBonusDailyMinutes(10);
      feedbackMsg = 'Dodano +10 min na dzisiejszy dzień.';
      notifyChanged();
      render();
    });

    container.querySelectorAll('[data-break-sec]').forEach((b) => b.addEventListener('click', () => saveAndNotify({ breakIntervalSec: Number(b.dataset.breakSec) }, 'Zmieniono przerwę 20-20-20.', true)));
    container.querySelector('#kl-cfg-4shape')?.addEventListener('change', (e) => saveAndNotify({ requireFourShapeTest: e.target.checked }, 'Zaktualizowano Test 4 Kształtów.'));
    container.querySelector('#kl-cfg-allow-rot')?.addEventListener('change', (e) => {
      const allow = e.target.checked;
      saveAndNotify({ allowRoleRotation: allow, rolesSwapped: allow ? loadParentConfig().rolesSwapped : false }, allow ? 'Odblokowano rotację L/P.' : 'Zablokowano rotację L/P.', true, true);
    });
    container.querySelector('#kl-cfg-swapped')?.addEventListener('change', (e) => saveAndNotify({ rolesSwapped: e.target.checked }, 'Zmieniono kanały L/P.'));
    container.querySelector('#kl-cfg-testmode')?.addEventListener('change', (e) => saveAndNotify({ testMode: e.target.checked }, e.target.checked ? 'Tryb Testowy WŁ.' : 'Tryb Testowy WYŁ.', true));
    container.querySelector('#kl-cfg-unlock-lvl')?.addEventListener('change', (e) => saveAndNotify({ unlockAllLevels: e.target.checked }, 'Zaktualizowano poziomy 1–10.'));

    container.querySelector('#kl-cfg-savepin')?.addEventListener('click', () => {
      const inp = container.querySelector('#kl-cfg-newpin');
      const pin = String(inp?.value || '').replace(/\D/g, '');
      const fb = container.querySelector('#kl-set-feedback');
      if (pin.length !== 4) { if (fb) fb.textContent = 'PIN musi mieć dokładnie 4 cyfry.'; return; }
      saveParentConfig({ parentPin: pin });
      if (inp) inp.value = '';
      feedbackMsg = 'Zapisano nowy 4-cyfrowy PIN Rodzica.';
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
    if (cleanupPin) { cleanupPin(); cleanupPin = null; }
    if (autoPushTimer !== null) { window.clearTimeout(autoPushTimer); autoPushTimer = null; }
  };
}
