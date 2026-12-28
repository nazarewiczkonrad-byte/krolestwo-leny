/**
 * Królestwo Leny v6.0 — 1-klikowy Diagnostyk Ekranu, Optyki, Cache i Chmury
 * Krok 9.5 | Czysty ES Module | Zero zależności
 */

import {
  loadDeviceCalibration,
  loadParentConfig,
  loadSessions,
  getUnsyncedSessions,
  loadCloudConfig
} from './storage.js';
import { isCloudConfigured, isParentCloudSignedIn } from './cloud.js';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function ensureDiagStyles() {
  if (document.getElementById('kl-diag-styles')) return;
  const style = document.createElement('style');
  style.id = 'kl-diag-styles';
  style.textContent = `
    .kl-diag-bg { position:fixed; inset:0; z-index:9992; background:rgba(6,10,24,.88); backdrop-filter:blur(8px); display:flex; align-items:center; justify-content:center; padding:14px; touch-action:manipulation; }
    .kl-diag-card { width:100%; max-width:540px; max-height:92vh; overflow-y:auto; box-sizing:border-box; background:linear-gradient(155deg,rgba(22,31,58,.96),rgba(12,18,36,.98)); border:1.5px solid rgba(246,206,114,.48); border-radius:22px; padding:18px; color:#f8f5ec; box-shadow:0 22px 54px rgba(0,0,0,.62); }
    .kl-diag-grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,150px),1fr)); gap:8px; margin:12px 0; }
    .kl-diag-box { background:rgba(10,16,34,.82); border:1px solid rgba(246,206,114,.24); border-radius:12px; padding:9px 10px; }
    .kl-diag-k { font-size:0.73rem; color:#aebce0; }
    .kl-diag-v { font-size:0.96rem; font-weight:800; color:#ffe5a3; margin-top:2px; word-break:break-word; }
    .kl-diag-btn { appearance:none; border:1.5px solid rgba(246,206,114,.45); background:linear-gradient(180deg,rgba(54,74,128,.9),rgba(30,44,82,.94)); color:#fff9ea; font-weight:800; font-size:0.86rem; padding:9px 13px; border-radius:12px; cursor:pointer; touch-action:manipulation; }
    .kl-diag-btn-gold { background:linear-gradient(180deg,#f3c45f,#cc9129); color:#1c1304; border-color:#ffeaad; }
  `;
  document.head.appendChild(style);
}

async function getCacheInfo() {
  try {
    if (!('caches' in window)) return 'brak API';
    const keys = await caches.keys();
    return keys.length ? keys.join(', ') : 'pusta';
  } catch { return 'nieznany'; }
}

function measureFps(durationMs = 1000) {
  return new Promise((resolve) => {
    let frames = 0;
    const t0 = performance.now();
    function step(now) {
      frames += 1;
      if (now - t0 >= durationMs) {
        resolve(Math.round((frames * 1000) / Math.max(1, now - t0)));
        return;
      }
      window.requestAnimationFrame(step);
    }
    window.requestAnimationFrame(step);
  });
}

export async function openDiagnosticsModal() {
  ensureDiagStyles();
  const overlay = document.createElement('div');
  overlay.className = 'kl-diag-bg';
  document.body.appendChild(overlay);

  let destroyed = false;
  const close = () => { destroyed = true; overlay.parentNode?.removeChild(overlay); };

  const cal = loadDeviceCalibration();
  const cfg = loadParentConfig();
  const cld = loadCloudConfig();
  const sessions = loadSessions();
  const unsynced = getUnsyncedSessions();
  const vv = window.visualViewport;
  const hasTouch = 'ontouchstart' in window || (navigator.maxTouchPoints || 0) > 0;
  const cacheStr = await getCacheInfo();

  if (destroyed) return;

  overlay.innerHTML = `
    <div class="kl-diag-card" role="dialog" aria-modal="true" aria-label="Diagnostyk Ekranu">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
        <h3 style="margin:0;color:#ffe39d;font-size:1.15rem;">🔬 Diagnostyk Ekranu i Aplikacji</h3>
        <button type="button" class="kl-diag-btn" id="kl-dg-close" style="padding:5px 11px;">✕</button>
      </div>
      <div class="kl-diag-grid">
        <div class="kl-diag-box"><div class="kl-diag-k">Okno (innerWidth × Height)</div><div class="kl-diag-v">${window.innerWidth} × ${window.innerHeight} px</div></div>
        <div class="kl-diag-box"><div class="kl-diag-k">VisualViewport</div><div class="kl-diag-v">${vv ? `${Math.round(vv.width)} × ${Math.round(vv.height)} px` : 'brak'}</div></div>
        <div class="kl-diag-box"><div class="kl-diag-k">DPR / Dotyk</div><div class="kl-diag-v">${(window.devicePixelRatio || 1).toFixed(2)}× • ${hasTouch ? 'Tak' : 'PC'}</div></div>
        <div class="kl-diag-box"><div class="kl-diag-k">Karta 8,5 cm / Gamma</div><div class="kl-diag-v">${cal.pxPerMm.toFixed(2)} px/mm (${Math.round(cal.pxPerMm * 25.4)} PPI) • γ=${cal.gamma.toFixed(2)}</div></div>
        <div class="kl-diag-box"><div class="kl-diag-k">Płynność (FPS)</div><div class="kl-diag-v" id="kl-dg-fps">⏳ Mierzenie...</div></div>
        <div class="kl-diag-box"><div class="kl-diag-k">Sesje / Kolejka</div><div class="kl-diag-v">${sessions.length} lok. / ${unsynced.length} do wysł.</div></div>
        <div class="kl-diag-box"><div class="kl-diag-k">Chmura Supabase</div><div class="kl-diag-v">${isCloudConfigured() ? (isParentCloudSignedIn() ? '🟢 Połączona (Rodzic)' : '🟢 Połączona') : '⚪ Lokalna'}</div></div>
        <div class="kl-diag-box"><div class="kl-diag-k">Limity R/G • Taśma</div><div class="kl-diag-v">${cfg.dailyLimitMin}m • ${cfg.patchDailyLimitMin}m</div></div>
      </div>
      <div class="kl-diag-box" style="margin-bottom:12px;">
        <div class="kl-diag-k">Service Worker Cache / Ostatni Sync</div>
        <div class="kl-diag-v" style="font-size:0.8rem;">${escapeHtml(cacheStr)} • ${escapeHtml(cld.lastSyncAt || 'brak')}</div>
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:8px;justify-content:center;">
        <button type="button" class="kl-diag-btn kl-diag-btn-gold" id="kl-dg-purge">🔄 Wyczyść stary cache i przeładuj</button>
        <button type="button" class="kl-diag-btn" id="kl-dg-ok">Zamknij</button>
      </div>
    </div>`;

  overlay.querySelector('#kl-dg-close')?.addEventListener('click', close);
  overlay.querySelector('#kl-dg-ok')?.addEventListener('click', close);
  overlay.querySelector('#kl-dg-purge')?.addEventListener('click', async () => {
    try {
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.update().catch(() => {})));
      }
    } catch { /* ok */ }
    window.location.reload();
  });

  const fps = await measureFps(950);
  if (!destroyed) {
    const el = overlay.querySelector('#kl-dg-fps');
    if (el) el.textContent = `${fps} kl./s ${fps >= 50 ? '🟢' : '🟡'}`;
  }
}
