/**
 * Królestwo Leny v12.5 — System Aktualizacji OTA „jak w Brawl Stars” (@capgo/capacitor-updater v8)
 * Działa 100% offline w natywnym .apk | Weryfikacja SHA-256 | Bezpiecznik rollback 10s
 */

import { hapticTap, hapticChest } from './haptics.js';

export const OTA_MANIFEST_URL = 'https://gra.przystanlogopedy.pl/ota/version.json';
const LS_OTA_VER_KEY = 'kl_ota_installed_ver_v1';

function getUpdaterPlugin() {
  return window.Capacitor?.Plugins?.CapacitorUpdater || null;
}

export function isNativeOtaAvailable() {
  try {
    return Boolean(window.Capacitor?.isNativePlatform?.() && getUpdaterPlugin());
  } catch {
    return false;
  }
}

export function getInstalledOtaVersion() {
  try {
    return localStorage.getItem(LS_OTA_VER_KEY) || 'builtin';
  } catch {
    return 'builtin';
  }
}

function setInstalledOtaVersion(ver) {
  try {
    if (ver) localStorage.setItem(LS_OTA_VER_KEY, String(ver));
  } catch { /* ignore */ }
}

export async function initOtaUpdater() {
  const updater = getUpdaterPlugin();
  if (!updater) return { native: false };
  try {
    await updater.notifyAppReady();
    const cur = await updater.current?.();
    const ver = cur?.bundle?.version && cur.bundle.version !== 'builtin'
      ? cur.bundle.version
      : getInstalledOtaVersion();
    if (ver && ver !== 'builtin') setInstalledOtaVersion(ver);
    return { native: true, version: ver };
  } catch {
    return { native: true, version: getInstalledOtaVersion() };
  }
}

export async function checkForOtaUpdate() {
  const isNative = isNativeOtaAvailable();
  const currentVersion = getInstalledOtaVersion();
  try {
    const res = await fetch(`${OTA_MANIFEST_URL}?t=${Date.now()}`, {
      method: 'GET',
      cache: 'no-store'
    });
    if (!res.ok) {
      return { ok: false, isNative, currentVersion, error: `Serwer aktualizacji niedostępny (${res.status}).` };
    }
    const data = await res.json();
    const remoteVersion = String(data?.version || '').trim();
    const url = String(data?.url || '').trim();
    const checksum = String(data?.checksum || '').trim();
    const notes = String(data?.notes || '').trim();
    const updatedAt = String(data?.updatedAt || '').trim();
    if (!remoteVersion || !url) {
      return { ok: false, isNative, currentVersion, error: 'Brak paczki aktualizacji na serwerze.' };
    }
    const hasUpdate = remoteVersion !== currentVersion;
    return { ok: true, isNative, hasUpdate, currentVersion, remoteVersion, url, checksum, notes, updatedAt };
  } catch {
    return { ok: false, isNative, currentVersion, error: 'Brak połączenia z internetem.' };
  }
}

export async function resetOtaToBuiltin() {
  const updater = getUpdaterPlugin();
  if (!updater) return false;
  try {
    localStorage.removeItem(LS_OTA_VER_KEY);
    await updater.reset();
    return true;
  } catch {
    return false;
  }
}

function ensureOtaStyles() {
  if (document.getElementById('kl-ota-styles')) return;
  const s = document.createElement('style');
  s.id = 'kl-ota-styles';
  s.textContent = `
    .kl-ota-pill {
      position: fixed;
      top: calc(max(8px, env(safe-area-inset-top)) + 48px);
      left: 50%;
      transform: translateX(-50%);
      z-index: 9500;
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 6px 10px 6px 13px;
      border-radius: 12px;
      border: 3px solid #090d1f;
      background: linear-gradient(180deg, #43e97b, #15803d);
      box-shadow: 0 4px 0 #090d1f;
      color: #fff;
      font-family: var(--sc-font, system-ui);
      font-size: 0.82rem;
    }
    .kl-ota-pill-go {
      appearance: none;
      border: 2px solid #090d1f;
      background: linear-gradient(180deg, #ffe84d, #e88408);
      box-shadow: 0 2.5px 0 #090d1f;
      color: #1c1102;
      font-family: var(--sc-font, system-ui);
      font-weight: 900;
      font-size: 0.78rem;
      padding: 4px 10px;
      border-radius: 8px;
      cursor: pointer;
    }
    .kl-ota-pill-x {
      appearance: none;
      border: none;
      background: rgba(9, 13, 31, 0.35);
      color: #fff;
      width: 24px;
      height: 24px;
      border-radius: 7px;
      font-weight: 900;
      cursor: pointer;
    }
    .kl-ota-bg {
      position: fixed;
      inset: 0;
      z-index: 9995;
      background: rgba(6, 10, 26, 0.84);
      backdrop-filter: blur(5px);
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 14px;
    }
    .kl-ota-card {
      width: min(92vw, 430px);
      background: linear-gradient(180deg, #243878, #121c45);
      border: 3.5px solid #090d1f;
      border-radius: 18px;
      box-shadow: 0 7px 0 #090d1f;
      padding: 16px 18px;
      color: #fff;
      text-align: center;
    }
    .kl-ota-title {
      margin: 0 0 6px;
      font-family: var(--sc-font, system-ui);
      font-size: 1.2rem;
      color: #ffe84d;
      text-shadow: 0 2px 0 #090d1f;
    }
    .kl-ota-sub {
      margin: 0 0 12px;
      font-size: 0.86rem;
      color: #dbe7ff;
      line-height: 1.4;
    }
    .kl-ota-bar {
      width: 100%;
      height: 16px;
      border-radius: 9px;
      background: #0a1026;
      border: 2.5px solid #090d1f;
      overflow: hidden;
      margin: 10px 0 6px;
    }
    .kl-ota-fill {
      height: 100%;
      width: 0%;
      background: linear-gradient(90deg, #5ce1ff, #ffe84d, #4ade80);
      transition: width 160ms linear;
    }
    .kl-ota-pct {
      font-family: var(--sc-font, system-ui);
      font-size: 0.86rem;
      color: #ffe866;
      margin-bottom: 10px;
    }
    .kl-ota-btns {
      display: flex;
      justify-content: center;
      gap: 10px;
      flex-wrap: wrap;
      margin-top: 8px;
    }
    .kl-ota-btn {
      appearance: none;
      border: 2.5px solid #090d1f;
      border-radius: 11px;
      padding: 9px 16px;
      font-family: var(--sc-font, system-ui);
      font-size: 0.9rem;
      font-weight: 900;
      cursor: pointer;
      box-shadow: 0 4px 0 #090d1f;
      background: linear-gradient(180deg, #324a94, #1c2a5e);
      color: #fff;
    }
    .kl-ota-btn.gold {
      background: linear-gradient(180deg, #ffe84d, #e88408);
      color: #1c1102;
    }
    .kl-ota-btn:disabled { opacity: 0.55; cursor: not-allowed; }
  `;
  document.head.appendChild(s);
}

export function showOtaBannerIfAvailable(info) {
  if (!info?.ok || !info?.hasUpdate || !info?.isNative) return;
  if (document.getElementById('kl-ota-pill')) return;
  ensureOtaStyles();
  const pill = document.createElement('div');
  pill.id = 'kl-ota-pill';
  pill.className = 'kl-ota-pill';
  pill.innerHTML = `
    <span class="bs-txt">✨ NOWA WERSJA GRY!</span>
    <button type="button" class="kl-ota-pill-go" id="kl-ota-pill-go">🔄 AKTUALIZUJ</button>
    <button type="button" class="kl-ota-pill-x" id="kl-ota-pill-x" aria-label="Zamknij">✕</button>`;
  document.body.appendChild(pill);
  pill.querySelector('#kl-ota-pill-x')?.addEventListener('click', () => {
    hapticTap();
    pill.remove();
  });
  pill.querySelector('#kl-ota-pill-go')?.addEventListener('click', () => {
    hapticTap();
    pill.remove();
    openOtaUpdateModal({ prefetched: info, autoStart: true });
  });
}

export function hideOtaBanner() {
  document.getElementById('kl-ota-pill')?.remove();
}

export function openOtaUpdateModal({ prefetched = null, autoStart = false } = {}) {
  ensureOtaStyles();
  hideOtaBanner();
  const overlay = document.createElement('div');
  overlay.className = 'kl-ota-bg';
  overlay.innerHTML = `
    <div class="kl-ota-card">
      <h3 class="kl-ota-title bs-txt">🔄 AKTUALIZACJA KRÓLESTWA</h3>
      <p class="kl-ota-sub" id="kl-ota-msg">Sprawdzam najnowszą wersję na serwerze…</p>
      <div class="kl-ota-bar" id="kl-ota-bar" style="display:none;"><div class="kl-ota-fill" id="kl-ota-fill"></div></div>
      <div class="kl-ota-pct" id="kl-ota-pct" style="display:none;">0%</div>
      <div class="kl-ota-btns" id="kl-ota-btns">
        <button type="button" class="kl-ota-btn" id="kl-ota-close">Zamknij</button>
      </div>
    </div>`;
  document.body.appendChild(overlay);

  const msgEl = overlay.querySelector('#kl-ota-msg');
  const barEl = overlay.querySelector('#kl-ota-bar');
  const fillEl = overlay.querySelector('#kl-ota-fill');
  const pctEl = overlay.querySelector('#kl-ota-pct');
  const btnsEl = overlay.querySelector('#kl-ota-btns');
  let listenerHandle = null;
  let busy = false;

  const close = () => {
    if (busy) return;
    listenerHandle?.remove?.();
    overlay.remove();
  };
  overlay.querySelector('#kl-ota-close')?.addEventListener('click', () => { hapticTap(); close(); });

  async function startDownload(info) {
    const updater = getUpdaterPlugin();
    if (!updater) {
      msgEl.textContent = 'Jesteś w przeglądarce WWW — odśwież stronę, aby pobrać najnowszą wersję.';
      return;
    }
    if (!info.checksum) {
      msgEl.textContent = '⚠️ Paczka na serwerze jeszcze się buduje (brak sumy SHA-256). Spróbuj za minutę.';
      return;
    }
    busy = true;
    barEl.style.display = 'block';
    pctEl.style.display = 'block';
    fillEl.style.width = '4%';
    pctEl.textContent = 'Pobieranie… 0%';
    msgEl.textContent = `Pobieram wersję ${info.remoteVersion}… Nie zamykaj aplikacji.`;
    btnsEl.innerHTML = '';

    try {
      if (updater.addListener) {
        listenerHandle = await updater.addListener('download', (ev) => {
          const p = Math.max(0, Math.min(100, Math.round(Number(ev?.percent) || 0)));
          fillEl.style.width = `${Math.max(5, p)}%`;
          pctEl.textContent = `Pobieranie… ${p}%`;
        });
      }
      const bundle = await updater.download({
        url: info.url,
        version: info.remoteVersion,
        checksum: info.checksum
      });
      fillEl.style.width = '100%';
      pctEl.textContent = 'Instalowanie… 100%';
      hapticChest();
      setInstalledOtaVersion(info.remoteVersion);
      msgEl.textContent = '✅ Gotowe! Uruchamiam nową wersję…';
      await new Promise((r) => window.setTimeout(r, 450));
      await updater.set({ id: bundle.id });
    } catch (err) {
      busy = false;
      listenerHandle?.remove?.();
      msgEl.textContent = `⚠️ Nie udało się pobrać aktualizacji (${err?.message || 'sprawdź internet'}).`;
      btnsEl.innerHTML = `<button type="button" class="kl-ota-btn" id="kl-ota-err-close">Zamknij</button>`;
      btnsEl.querySelector('#kl-ota-err-close')?.addEventListener('click', close);
    }
  }

  (async () => {
    const info = prefetched || await checkForOtaUpdate();
    if (!info.ok) {
      msgEl.textContent = `⚠️ ${info.error || 'Nie udało się sprawdzić aktualizacji.'}`;
      return;
    }
    if (!info.isNative) {
      msgEl.textContent = `Najnowsza wersja na serwerze: ${info.remoteVersion}. W przeglądarce wystarczy odświeżyć stronę!`;
      return;
    }
    if (!info.hasUpdate) {
      msgEl.textContent = `✅ Masz już najnowszą wersję (${info.currentVersion})!`;
      btnsEl.innerHTML = `
        <button type="button" class="kl-ota-btn" id="kl-ota-force">Pobierz ponownie</button>
        <button type="button" class="kl-ota-btn gold" id="kl-ota-ok">Super!</button>`;
      btnsEl.querySelector('#kl-ota-ok')?.addEventListener('click', () => { hapticTap(); close(); });
      btnsEl.querySelector('#kl-ota-force')?.addEventListener('click', () => { hapticTap(); startDownload(info); });
      return;
    }
    if (autoStart) {
      startDownload(info);
      return;
    }
    const noteLine = info.notes ? ` (${info.notes})` : '';
    msgEl.textContent = `Dostępna nowa wersja: ${info.remoteVersion}${noteLine}! Kliknij poniżej, aby zaktualizować grę bez wychodzenia z aplikacji.`;
    btnsEl.innerHTML = `
      <button type="button" class="kl-ota-btn" id="kl-ota-later">Później</button>
      <button type="button" class="kl-ota-btn gold" id="kl-ota-go">🔄 POBIERZ I ZAINSTALUJ</button>`;
    btnsEl.querySelector('#kl-ota-later')?.addEventListener('click', () => { hapticTap(); close(); });
    btnsEl.querySelector('#kl-ota-go')?.addEventListener('click', () => { hapticTap(); startDownload(info); });
  })();
}
