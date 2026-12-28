export const APP_VERSION = 'v1.00';

const $ = (id) => document.getElementById(id);

const TAB_PLACEHOLDERS = {
  kingdom: {
    title: '🏰 Królestwo Leny MAX — Witaj na nowej platformie!',
    lead: 'Szkielet PWA pod GitHub Pages działa poprawnie bez błędów. Tutaj w Fazie 4 pojawi się żywa wyspa Leny, postać, 40+ sprzętów, XP (1–50) i 10 Misji Dziennych.',
    next: 'Krok 1.2: Pamięć (localStorage + schemat XP/gwiazdek) oraz silnik optyki R/G.'
  },
  games: {
    title: '🎮 4 Wyspy • 24 Proste i Czyste Minigry R/G',
    lead: 'Tutaj w Krokach 1.5–1.7 uruchomimy silnik 60fps i pierwsze 4 gry (Łapacz Gwiazdek, Gwiezdny Lot, Łowca Kryształów, Blokowy Zbijak) na 10 poziomach.',
    next: 'Krok 1.6 włączy pełną grywalność pierwszych 2 gier, a Krok 1.7 dołoży kolejne 2.'
  },
  calibration: {
    title: '🎯 Kalibracja Anaglifowa (L-Zielony / P-Czerwony) i Karta 8,5 cm',
    lead: 'Twój zapisany profil PC (G=28, B=10 / R=89, Anti-Crosstalk=6) oraz kalibracja fizyczna kartą płatniczą pod tablet i smartfon pojawią się już w Kroku 1.3.',
    next: 'Krok 1.3: core/calibration.js + core/settings.js.'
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
  },
  settings: {
    title: '🔒 Panel Rodzica i Bezpieczeństwo Protokołu',
    lead: 'Zarządzanie kontrastem oka prawego (20–100%), limitem 30 min dziennie, Trybem Testowym Rodzica oraz zablokowaną domyślnie rotacją L/P.',
    next: 'Krok 1.3: core/settings.js.'
  }
};

let activeTab = 'kingdom';

function renderTab() {
  const info = TAB_PLACEHOLDERS[activeTab] || TAB_PLACEHOLDERS.kingdom;
  const main = $('main');
  if (!main) return;

  document.querySelectorAll('.ntab').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tab === activeTab);
  });

  main.innerHTML = `
    <section class="card">
      <div class="row" style="margin-bottom:10px">
        <h2 style="margin:0">${info.title}</h2>
        <span class="pill pill-g">✓ Krok 1.1 aktywny (${APP_VERSION})</span>
      </div>
      <p style="margin:0 0 12px;line-height:1.5">${info.lead}</p>
      <div class="info-box">
        <strong>Następny zaplanowany krok:</strong> ${info.next}
      </div>
      <div class="step-grid">
        <div class="step-item done"><b>✓ Krok 1.1 — Szkielet WWW & PWA</b><span class="sub">index.html, styles.css, app.js, manifest.json, sw.js</span></div>
        <div class="step-item"><b>⏳ Krok 1.2 — Pamięć & Optyka R/G</b><span class="sub">core/storage.js, core/optics.js</span></div>
        <div class="step-item"><b>⏳ Krok 1.3 — Kalibracja & Rodzic</b><span class="sub">core/calibration.js, core/settings.js</span></div>
        <div class="step-item"><b>⏳ Krok 1.4–1.6 — Silnik & Gry 1–2</b><span class="sub">Pełna grywalność na GitHub Pages</span></div>
      </div>
    </section>
  `;
}

document.querySelectorAll('.ntab').forEach((btn) => {
  btn.addEventListener('click', () => {
    activeTab = btn.dataset.tab;
    renderTab();
  });
});

if ($('app-ver')) $('app-ver').textContent = APP_VERSION;
renderTab();
