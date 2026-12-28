/**
 * Królestwo Leny — Główny router aplikacji + Centrum 4 Wysp i 24 Minigier
 * Krok 1.6 | Pełna grywalność (Łapacz Gwiazdek + Gwiezdny Lot na 10 poziomach!)
 */

import {
  clamp,
  getActiveProfile,
  loadParentConfig,
  loadPetState,
  getDailyLimitStatus,
  getXpProgress,
  getTotalStars,
  getGameStars,
  getMaxUnlockedLevel,
  loadUiState,
  saveUiState
} from './core/storage.js';
import { renderCalibrationView } from './core/calibration.js';
import { renderSettingsView } from './core/settings.js';
import { launchGameSession } from './core/engine.js';
import {
  ISLANDS,
  GAMES_CATALOG,
  getGamesByIsland,
  loadGameModule
} from './games/registry.js';

export const APP_VERSION = 'v1.06';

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

function ensureHubStyles() {
  if (document.getElementById('kl-hub-styles')) return;
  const style = document.createElement('style');
  style.id = 'kl-hub-styles';
  style.textContent = `
    .kl-hub-wrap {
      display: flex;
      flex-direction: column;
      gap: 16px;
      max-width: 1020px;
      margin: 0 auto;
      padding: 4px 2px 28px;
      touch-action: manipulation;
    }
    .kl-hub-banner {
      background: linear-gradient(150deg, rgba(25, 36, 68, 0.88), rgba(13, 19, 39, 0.92));
      border: 1.5px solid rgba(246, 206, 114, 0.38);
      border-radius: 20px;
      padding: 16px 18px;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }
    .kl-hub-islands {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
      gap: 10px;
    }
    .kl-isl-btn {
      appearance: none;
      text-align: left;
      background: rgba(15, 22, 44, 0.84);
      border: 1.5px solid rgba(255, 255, 255, 0.16);
      border-radius: 16px;
      padding: 12px 14px;
      color: #dfe7fb;
      cursor: pointer;
      touch-action: manipulation;
      transition: transform 0.12s ease, border-color 0.15s ease;
    }
    .kl-isl-btn:hover { transform: translateY(-1px); border-color: rgba(246, 206, 114, 0.55); }
    .kl-isl-btn.active {
      background: linear-gradient(155deg, rgba(64, 52, 22, 0.82), rgba(28, 35, 66, 0.92));
      border-color: #ffd978;
      box-shadow: 0 8px 22px rgba(0, 0, 0, 0.35);
    }
    .kl-isl-name { font-weight: 800; font-size: 0.96rem; color: #ffe6a6; }
    .kl-isl-meta { font-size: 0.8rem; color: #b9c7e8; margin-top: 4px; }
    .kl-games-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
      gap: 14px;
    }
    .kl-gcard {
      background: linear-gradient(155deg, rgba(22, 31, 58, 0.88), rgba(13, 19, 38, 0.93));
      border: 1.5px solid rgba(246, 206, 114, 0.36);
      border-radius: 20px;
      padding: 16px;
      display: flex;
      flex-direction: column;
      gap: 10px;
      box-shadow: 0 12px 28px rgba(4, 7, 18, 0.4);
    }
    .kl-gcard.soon {
      opacity: 0.66;
      border-color: rgba(255, 255, 255, 0.14);
    }
    .kl-gcard-head {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 10px;
    }
    .kl-gcard-title {
      margin: 0;
      font-size: 1.12rem;
      font-weight: 800;
      color: #ffe5a3;
    }
    .kl-gcard-tag {
      font-size: 0.78rem;
      color: #aebde2;
      margin-top: 2px;
    }
    .kl-gcard-desc {
      margin: 0;
      font-size: 0.87rem;
      color: #d2dcf4;
      line-height: 1.42;
    }
    .kl-lvl-grid {
      display: grid;
      grid-template-columns: repeat(5, 1fr);
      gap: 6px;
    }
    .kl-lvl-btn {
      appearance: none;
      border: 1px solid rgba(255, 255, 255, 0.18);
      background: rgba(10, 16, 34, 0.82);
      color: #e4ecff;
      border-radius: 10px;
      padding: 6px 2px;
      font-size: 0.78rem;
      font-weight: 800;
      cursor: pointer;
      touch-action: manipulation;
      display: flex;
      flex-direction: column;
      align-items: center;
      line-height: 1.15;
    }
    .kl-lvl-btn.active {
      background: linear-gradient(180deg, #f3c45f, #cc9129);
      color: #1c1304;
      border-color: #ffeaad;
    }
    .kl-lvl-btn.locked {
      opacity: 0.42;
      cursor: not-allowed;
    }
    .kl-lvl-stars {
      font-size: 0.68rem;
      letter-spacing: -1px;
      margin-top: 2px;
    }
    .kl-play-btn {
      appearance: none;
      width: 100%;
      border: 1.5px solid #ffeaad;
      background: linear-gradient(180deg, #f5c965, #cd9228);
      color: #1b1204;
      font-weight: 900;
      font-size: 0.98rem;
      padding: 11px 16px;
      border-radius: 14px;
      cursor: pointer;
      touch-action: manipulation;
      margin-top: auto;
    }
    .kl-play-btn:disabled {
      opacity: 0.55;
      cursor: not-allowed;
    }
    .kl-soon-pill {
      display: inline-block;
      padding: 6px 12px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.08);
      border: 1px solid rgba(255, 255, 255, 0.16);
      color: #b7c4e4;
      font-size: 0.8rem;
      font-weight: 700;
      text-align: center;
      margin-top: auto;
    }
    .kl-hub-err {
      background: rgba(164, 44, 58, 0.24);
      border: 1px solid rgba(255, 148, 158, 0.5);
      color: #ffd5da;
      padding: 10px 14px;
      border-radius: 12px;
      font-size: 0.88rem;
      font-weight: 700;
    }
  `;
  document.head.appendChild(style);
}

const TAB_PLACEHOLDERS = {
  progress: {
    title: '📈 Progres i Ukryta Telemetria Wzrokowa',
    lead: 'Twoje wyniki z Łapacza Gwiazdek i Gwiezdnego Lotu już się zapisują lokalnie! Wykresy skuteczności, mediany/SD czasu reakcji, stref L/Ś/P i eksport CSV/JSON pojawią się w Kroku 1.8.',
    next: 'Krok 1.7: Gry 3 i 4 (Łowca Kryształów + Blokowy Zbijak), a potem Krok 1.8: core/compare.js.'
  },
  compare: {
    title: '🔎 Porównywarka Postępów i Doradca Ustawień',
    lead: 'Porównywarka z filtrem PC / Dotyk, grupami tempa, Auto-Balansem kontrastu oka prawego oraz wydrukiem Raportu A4 PDF dla specjalisty.',
    next: 'Krok 1.8 (lokalnie) + Krok 2.2 (chmura Supabase + PDF).'
  }
};

let activeTab = 'kingdom';
let activeCleanup = null;
let hubErrorMsg = '';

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

function getIslandStars(petState, islandId) {
  const list = getGamesByIsland(islandId);
  let sum = 0;
  for (const g of list) {
    sum += getGameStars(petState, g.id).total;
  }
  return sum;
}

function renderKingdomOverview(main) {
  const prof = getActiveProfile();
  const cfg = loadParentConfig();
  const pet = loadPetState();
  const xpInfo = getXpProgress(pet.xp);
  const totalStars = getTotalStars(pet);
  const daily = getDailyLimitStatus(pet, cfg);
  const readyCount = GAMES_CATALOG.filter((g) => g.available).length;

  main.innerHTML = `
    <section class="card">
      <div class="row" style="margin-bottom:10px">
        <h2 style="margin:0">🏰 Królestwo Leny MAX — Stan Platformy</h2>
        <span class="pill pill-g">✓ Grywalne! (${APP_VERSION})</span>
      </div>
      <p style="margin:0 0 12px;line-height:1.5">
        Silnik 60fps i pierwsze <strong>${readyCount} gry</strong> (Łapacz Gwiazdek oraz Gwiezdny Lot na 10 poziomach) już działają!
        Założ okulary L-Zielony / P-Czerwony i przetestuj trening z zapisem gwiazdek i XP.
      </p>

      <div class="info-box" style="margin-bottom:14px">
        <strong>Pupil:</strong> ${escapeHtml(pet.petName)} (Poz. ${xpInfo.level}/50 • ${pet.xp} XP) &nbsp;|&nbsp;
        <strong>💎 Szmaragdy:</strong> ${pet.emeralds} &nbsp;|&nbsp;
        <strong>⭐ Gwiazdki:</strong> ${totalStars} / 720<br/>
        <strong>⏱️ Czas gry dziś:</strong> ${formatMinSec(daily.playedSec)} / ${daily.totalLimitMin} min &nbsp;|&nbsp;
        <strong>🎯 Profil ekranu:</strong> ${escapeHtml(prof.name)} (Kontrast P: ${cfg.rightEyeContrast}%)
        ${cfg.testMode ? '<br/><strong style="color:#ffd27d">🧪 Uwaga: aktywny Tryb Testowy Rodzica (sesje nie zapisują się).</strong>' : ''}
      </div>

      <div style="margin-bottom:16px">
        <button type="button" id="kl-quick-play" class="kl-play-btn" style="max-width:300px">
          🎮 Przejdź do Gier (${readyCount}/24 gotowe)
        </button>
      </div>

      <div class="step-grid">
        <div class="step-item done"><b>✓ Krok 1.1–1.3 — Szkielet, Pamięć & Kalibracja</b><span class="sub">Optyka R/G, Karta 8,5 cm, PIN Rodzica</span></div>
        <div class="step-item done"><b>✓ Krok 1.4 — Telemetria & Bezpieczeństwo</b><span class="sub">Test 4 Kształtów, 20-20-20, AFK 15s/22s</span></div>
        <div class="step-item done"><b>✓ Krok 1.5–1.6 — Silnik 60fps & Gry 1–2</b><span class="sub">Łapacz Gwiazdek + Gwiezdny Lot (Poz. 1–10)</span></div>
        <div class="step-item"><b>⏳ Krok 1.7 — Gry 3 i 4</b><span class="sub">Łowca Kryształów + Blokowy Zbijak</span></div>
      </div>
    </section>
  `;

  ensureHubStyles();
  main.querySelector('#kl-quick-play')?.addEventListener('click', () => {
    activeTab = 'games';
    renderTab();
  });
}

function renderGamesHub(main) {
  ensureHubStyles();
  const pet = loadPetState();
  const cfg = loadParentConfig();
  const daily = getDailyLimitStatus(pet, cfg);
  const ui = loadUiState();
  const activeIslandId = Math.round(clamp(ui.lastIsland, 1, 4, 1));
  const activeIsland = ISLANDS.find((i) => i.id === activeIslandId) || ISLANDS[0];
  const islandGames = getGamesByIsland(activeIslandId);

  const islandsHtml = ISLANDS.map((isl) => {
    const list = getGamesByIsland(isl.id);
    const ready = list.filter((g) => g.available).length;
    const stars = getIslandStars(pet, isl.id);
    return `
      <button type="button" class="kl-isl-btn ${isl.id === activeIslandId ? 'active' : ''}" data-island="${isl.id}">
        <div class="kl-isl-name">${isl.icon} ${escapeHtml(isl.shortName)} (${ready}/6)</div>
        <div class="kl-isl-meta">⭐ ${stars} / 180 gwiazdek</div>
      </button>
    `;
  }).join('');

  const cardsHtml = islandGames.map((g) => {
    if (!g.available) {
      return `
        <article class="kl-gcard soon">
          <div class="kl-gcard-head">
            <div>
              <h3 class="kl-gcard-title">${g.icon} ${escapeHtml(g.name)}</h3>
              <div class="kl-gcard-tag">${escapeHtml(g.tag)} • ${escapeHtml(g.controlsLabel)}</div>
            </div>
          </div>
          <p class="kl-gcard-desc">${escapeHtml(g.desc)}</p>
          <span class="kl-soon-pill">⏳ W przygotowaniu (kolejny krok)</span>
        </article>
      `;
    }

    const gStars = getGameStars(pet, g.id);
    const maxUnlocked = getMaxUnlockedLevel(pet, g.id, cfg.unlockAllLevels);
    const savedLvl = Number(ui.lastLevelByGame?.[g.id]) || 1;
    const selectedLvl = Math.round(clamp(savedLvl, 1, maxUnlocked, 1));
    const best = pet.bestScores?.[g.id];

    const lvlButtons = [];
    for (let lvl = 1; lvl <= 10; lvl += 1) {
      const unlocked = lvl <= maxUnlocked;
      const st = gStars.levels[String(lvl)] || 0;
      const starIcons = unlocked
        ? (st > 0 ? '★'.repeat(st) + '☆'.repeat(3 - st) : '☆☆☆')
        : '🔒';
      const crown = lvl >= 6 ? '👑' : '';
      lvlButtons.push(`
        <button type="button"
          class="kl-lvl-btn ${lvl === selectedLvl ? 'active' : ''} ${unlocked ? '' : 'locked'}"
          data-pick-game="${g.id}" data-pick-lvl="${lvl}" ${unlocked ? '' : 'disabled'}>
          <span>${lvl}${crown}</span>
          <span class="kl-lvl-stars">${starIcons}</span>
        </button>
      `);
    }

    return `
      <article class="kl-gcard">
        <div class="kl-gcard-head">
          <div>
            <h3 class="kl-gcard-title">${g.icon} ${escapeHtml(g.name)}</h3>
            <div class="kl-gcard-tag">${escapeHtml(g.tag)} • ${escapeHtml(g.controlsLabel)}</div>
          </div>
          <span class="pill pill-g">⭐ ${gStars.total}/30</span>
        </div>

        <p class="kl-gcard-desc">${escapeHtml(g.desc)}</p>

        ${best ? `
          <div style="font-size:0.78rem;color:#b8c8ec;">
            🏆 Rekord: <strong>${best.score || 0} pkt</strong> • Najlepsza celność: <strong>${best.accuracyPct || 0}%</strong>
            ${best.bestRtMs ? ` • Reakcja: <strong>${best.bestRtMs} ms</strong>` : ''}
          </div>
        ` : ''}

        <div>
          <div style="font-size:0.78rem;color:#c7d4f2;margin-bottom:5px;font-weight:700;">
            Wybierz poziom (1–5 podstawowe, 6–10 👑 mistrzowskie):
          </div>
          <div class="kl-lvl-grid">${lvlButtons.join('')}</div>
        </div>

        <button type="button" class="kl-play-btn" data-launch-game="${g.id}" data-launch-lvl="${selectedLvl}">
          ▶ GRAJ — Poziom ${selectedLvl}
        </button>
      </article>
    `;
  }).join('');

  main.innerHTML = `
    <div class="kl-hub-wrap">
      <section class="kl-hub-banner">
        <div>
          <strong style="color:#ffe39d;font-size:1.05rem;">${activeIsland.icon} ${escapeHtml(activeIsland.name)}</strong>
          <div style="font-size:0.86rem;color:#c6d3f0;margin-top:3px;">${escapeHtml(activeIsland.desc)}</div>
        </div>
        <div style="text-align:right;font-size:0.84rem;color:#d6e0f8;">
          ⏱️ Dziś: <strong>${formatMinSec(daily.playedSec)} / ${daily.totalLimitMin} min</strong><br/>
          🎯 Kontrast Oka P: <strong>${cfg.rightEyeContrast}%</strong>
          ${cfg.testMode ? ' • <strong style="color:#ffd27d">🧪 TEST</strong>' : ''}
        </div>
      </section>

      ${hubErrorMsg ? `<div class="kl-hub-err">⚠️ ${escapeHtml(hubErrorMsg)}</div>` : ''}

      <div class="kl-hub-islands">${islandsHtml}</div>

      <section class="kl-games-grid">${cardsHtml}</section>
    </div>
  `;

  // Przełączanie wyspy
  main.querySelectorAll('[data-island]').forEach((btn) => {
    btn.addEventListener('click', () => {
      hubErrorMsg = '';
      saveUiState({ lastIsland: Number(btn.dataset.island) });
      renderTab();
    });
  });

  // Wybór poziomu 1..10
  main.querySelectorAll('[data-pick-game]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const gId = btn.dataset.pickGame;
      const lvl = Number(btn.dataset.pickLvl);
      const curr = loadUiState();
      saveUiState({
        lastGameId: gId,
        lastLevelByGame: { ...(curr.lastLevelByGame || {}), [gId]: lvl }
      });
      renderTab();
    });
  });

  // Start wybranej gry
  main.querySelectorAll('[data-launch-game]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const gId = btn.dataset.launchGame;
      const lvl = Number(btn.dataset.launchLvl) || 1;
      btn.disabled = true;
      btn.textContent = '⏳ Wczytywanie gry...';
      hubErrorMsg = '';

      try {
        const game = await loadGameModule(gId);
        launchGameSession({
          game,
          level: lvl,
          onConfigChanged: () => updateHeaderStatus(),
          onSessionSaved: () => updateHeaderStatus(),
          onExit: () => {
            renderTab();
          }
        });
      } catch (err) {
        hubErrorMsg = err?.message || 'Nie udało się uruchomić gry.';
        renderTab();
      }
    });
  });
}

function renderPlaceholderTab(main, tabKey) {
  const info = TAB_PLACEHOLDERS[tabKey] || TAB_PLACEHOLDERS.progress;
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
    } else if (activeTab === 'games') {
      renderGamesHub(main);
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
    hubErrorMsg = '';
    activeTab = nextTab;
    renderTab();
  });
});

updateHeaderStatus();
renderTab();
