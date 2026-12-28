/**
 * Królestwo Leny — Główny router aplikacji
 * Krok 1.3 | Podpięte: core/storage.js, core/optics.js, core/calibration.js, core/settings.js
 */

import {
  getActiveProfile,
  loadParentConfig,
  loadPetState,
  getDailyLimitStatus,
  getXpProgress,
  getTotalStars
} from './core/storage.js';
import { renderCalibrationView } from './core/calibration.js';
import { renderSettingsView } from './core/settings.js';

export const APP_VERSION = 'v1.03';

const $ = (id) => document.getElementById(id);

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatMinSec(sec) {
  const s = Math.max(0, Math.floor(Number(sec) || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m} min ${String(r).padStart(2, '0')} s`;
}

const TAB_PLACEHOLDERS = {
  games: {
    title: '🎮 4 Wyspy • 24 Proste i Czyste Minigry R/G',
    lead: 'Tutaj w Krokach 1.5–1.7 uruchomimy silnik 60fps i pierwsze 4 gry (Łapacz Gwiazdek, Gwiezdny Lot, Łowca Kryształów, Blokowy Zbijak) na 10 poziomach.',
    next: 'Krok 1.4: Telemetria ukryta, 1–3 gwiazdki, Test 4 Kształtów i Przerwa 20-20-20.'
  },
  progress: {
    title: '📈 Progres i Ukryta Telemetria Wzrokowa',
    lead: 'Tutaj będą wykresy skuteczności, czasu reakcji (mediana/SD), stref L/Ś/P, fuzji i eksport CSV/JSON.',
    next: 'Krok 1.8: core/compare.js.'
  },
  compare: {
    title: '🔎 Porównywarka Postępów i Doradca Ustawień',
    lead: 'Porównywarka z filtrem PC / Dotyk, grupami tempa, Auto-Balansem kontrastu oka prawego oraz wydrukiem Raportu A4 PDF dla specjalisty.',
    next: 'Krok 1.8 (lokalnie) + Krok 2.2 (chmura Supabase + PDF).'
  }
};

let activeTab = 'kingdom';
let activeCleanup = null;

function updateHeaderStatus() {
  const prof = getActiveProfile();
  const cfg = loadParentConfig();
  const hsub = $('hsub');
  const ver = $('app-ver');

  if (ver) ver.textContent = APP_VERSION;
  if (!hsub) return;

  const roleLabel = cfg.rolesSwapped ? '⚠️ Role zamienione (L↔P)' : 'Protokół L-Zielony / P-Czerwony';
  const testLabel = cfg.testMode ? ' • 🧪 TRYB TESTOWY' : '';
  hsub.textContent = `${roleLabel} • Kontrast P: ${cfg.rightEyeContrast}% • ${prof.name}${testLabel} • ${APP_VERSION}`;
}

function renderKingdomOverview(main) {
  const prof = getActiveProfile();
  const cfg = loadParentConfig();
  const pet = loadPetState();
  const xpInfo = getXpProgress(pet.xp);
  const totalStars = getTotalStars(pet);
  const daily = getDailyLimitStatus(pet, cfg);

  main.innerHTML = `
    <section class="card">
      <div class="row" style="margin-bottom:10px">
        <h2 style="margin:0">🏰 Królestwo Leny MAX — Stan Platformy</h2>
        <span class="pill pill-g">✓ Krok 1.3 aktywny (${APP_VERSION})</span>
      </div>
      <p style="margin:0 0 12px;line-height:1.5">
        Fundament pamięci, optyki R/G, Kalibracji ekranu i Panelu Rodzica już działa!
        W Fazie 4 rozbudujemy ten ekran o organiczną wyspę 3D, pupila, Studio 40+ sprzętów i 10 Misji Dziennych.
      </p>

      <div class="info-box" style="margin-bottom:12px">
        <strong>Pupil:</strong> ${escapeHtml(pet.petName)} (Poz. ${xpInfo.level}/50 • ${pet.xp} XP) &nbsp;|&nbsp;
        <strong>💎 Szmaragdy:</strong> ${pet.emeralds} &nbsp;|&nbsp;
        <strong>⭐ Gwiazdki:</strong> ${totalStars} / 720<br/>
        <strong>⏱️ Czas gry dziś:</strong> ${formatMinSec(daily.playedSec)} / ${daily.totalLimitMin} min &nbsp;|&nbsp;
        <strong>🎯 Profil ekranu:</strong> ${escapeHtml(prof.name)} (Kontrast P: ${cfg.rightEyeContrast}%)
        ${cfg.testMode ? '<br/><strong style="color:#ffd27d">🧪 Uwaga: aktywny Tryb Testowy Rodzica (sesje nie zapisują się).</strong>' : ''}
      </div>

      <div class="step-grid">
        <div class="step-item done"><b>✓ Krok 1.1 — Szkielet WWW & PWA</b><span class="sub">index.html, styles.css, app.js, manifest.json, sw.js</span></div>
        <div class="step-item done"><b>✓ Krok 1.2 — Pamięć & Optyka R/G</b><span class="sub">core/storage.js, core/optics.js</span></div>
        <div class="step-item done"><b>✓ Krok 1.3 — Kalibracja & Rodzic</b><span class="sub">core/calibration.js, core/settings.js (PIN: 1234)</span></div>
        <div class="step-item"><b>⏳ Krok 1.4 — Telemetria & Bezpieczeństwo</b><span class="sub">core/telemetry.js, core/safety.js</span></div>
      </div>
    </section>
  `;
}

function renderPlaceholderTab(main, tabKey) {
  const info = TAB_PLACEHOLDERS[tabKey] || TAB_PLACEHOLDERS.games;
  main.innerHTML = `
    <section class="card">
      <div class="row" style="margin-bottom:10px">
        <h2 style="margin:0">${info.title}</h2>
        <span class="pill pill-g">W przygotowaniu (${APP_VERSION})</span>
      </div>
      <p style="margin:0 0 12px;line-height:1.5">${info.lead}</p>
      <div class="info-box">
        <strong>Następny zaplanowany krok:</strong> ${info.next}
      </div>
    </section>
  `;
}

function renderTab() {
  const main = $('main');
  if (!main) return;

  if (typeof activeCleanup === 'function') {
    try {
      activeCleanup();
    } catch {
      // Ignoruj ewentualny błąd sprzątania poprzedniego widoku
    }
    activeCleanup = null;
  }

  document.querySelectorAll('.ntab').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tab === activeTab);
  });

  updateHeaderStatus();

  try {
    if (activeTab === 'kingdom') {
      renderKingdomOverview(main);
    } else if (activeTab === 'calibration') {
      activeCleanup = renderCalibrationView(main, {
        onChange: () => updateHeaderStatus()
      });
    } else if (activeTab === 'settings') {
      activeCleanup = renderSettingsView(main, {
        onChange: () => updateHeaderStatus()
      });
    } else {
      renderPlaceholderTab(main, activeTab);
    }
  } catch (err) {
    main.innerHTML = `
      <section class="card">
        <h2 style="margin:0 0 8px">⚠️ Problem z wczytaniem zakładki</h2>
        <p class="sub">${escapeHtml(err?.message || 'Nieznany błąd modułu.')}</p>
      </section>
    `;
  }
}

document.querySelectorAll('.ntab').forEach((btn) => {
  btn.addEventListener('click', () => {
    const nextTab = btn.dataset.tab;
    if (!nextTab) return;
    activeTab = nextTab;
    renderTab();
  });
});

updateHeaderStatus();
renderTab();
