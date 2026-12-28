/**
 * Królestwo Leny — Rejestr 4 Wysp i 24 Minigier z bezpiecznym ładowaniem dynamicznym
 * Faza 5 UKOŃCZONA | Aktywne 24/24 gier (4 Wyspy × 6 gier × 10 poziomów = 720 gwiazdek!)
 */

export const ISLANDS = Object.freeze([
  { id: 1, name: 'Wyspa 1: Śledzenie i Refleks',     shortName: 'Śledzenie', icon: '🌟', paceGroup: 'reflex',   desc: 'Płynne podążanie wzrokiem, łapanie celów Oka Lewego i omijanie przeszkód Oka Prawego.' },
  { id: 2, name: 'Wyspa 2: Sakkady i Wyszukiwanie',  shortName: 'Sakkady',   icon: '💎', paceGroup: 'saccade',  desc: 'Szybkie skoki wzroku, wyszukiwanie kształtów i trening odporności na crowding.' },
  { id: 3, name: 'Wyspa 3: Precyzja Oko–Ręka',       shortName: 'Precyzja',  icon: '🎯', paceGroup: 'reflex',   desc: 'Odbijanie piłeczki, celowanie i płynna koordynacja wzrokowo-ruchowa.' },
  { id: 4, name: 'Wyspa 4: Fuzja Obuoczna i Logika', shortName: 'Fuzja',     icon: '🧩', paceGroup: 'tactical', desc: 'Zadania wymagające jednoczesnej współpracy obojga oczu w spokojniejszym tempie.' }
]);

export const GAMES_CATALOG = Object.freeze([
  // --- WYSPA 1: Śledzenie i Refleks (6/6 KOMPLET!) ---
  { id: 'catcher',        island: 1, paceGroup: 'reflex',   name: 'Łapacz Gwiazdek',       tag: 'Śledzenie • Poziom',    icon: '⭐', controls: 'x',   controlsLabel: 'Mysz / Palec / ← →',   desc: 'Łap zielone gwiazdki, kryształy (+2) i Gwiazdy Fuzji (+3). Omijaj czerwone bloki!', available: true, modulePath: './g01_lapacz.js' },
  { id: 'starflight',     island: 1, paceGroup: 'reflex',   name: 'Gwiezdny Lot',          tag: 'Śledzenie • Pion',      icon: '🚀', controls: 'y',   controlsLabel: 'Mysz / Palec / ↑ ↓',   desc: 'Przelatuj przez czerwone bramy, zbieraj zielone gwiazdki i zdobywaj Tarczę Fuzji 4 s!', available: true, modulePath: './g02_lot.js' },
  { id: 'snake',          island: 1, paceGroup: 'reflex',   name: 'Snake Dichoptyczny',    tag: 'Śledzenie • Siatka',    icon: '🐍', controls: 'xy',  controlsLabel: 'Klawisze / Klik',      desc: 'Zbieraj zielone owoce i Gwiazdy Fuzji (+3), omijając czerwone ściany i swój ogon!', available: true, modulePath: './g03_snake.js' },
  { id: 'jumper',         island: 1, paceGroup: 'reflex',   name: 'Skoczek Platformowy',   tag: 'Śledzenie • Skoki',     icon: '🦘', controls: 'tap', controlsLabel: 'Klik / Spacja / ↑',    desc: 'Wskakuj na platformy widoczne raz dla Oka Lewego, raz dla Prawego i zbieraj gwiazdki!', available: true, modulePath: './g04_skoczek.js' },
  { id: 'racer',          island: 1, paceGroup: 'reflex',   name: 'Wyścig po 3 Torach',    tag: 'Refleks • 3 Tory',      icon: '🏎️', controls: 'x',   controlsLabel: 'Mysz / Palec / ← →',   desc: 'Zmieniaj tory, zbierając zielone cele (+1/+2) i Gwiazdy Fuzji (+3), omijając blokady!', available: true, modulePath: './g05_wyscig.js' },
  { id: 'hockey',         island: 1, paceGroup: 'reflex',   name: 'Air Hockey L/P',        tag: 'Refleks • 2D',          icon: '🏒', controls: 'xy',  controlsLabel: 'Mysz / Palec',         desc: 'Odbijaj zielony krążek do bramki obok czerwonych obrońców i zbieraj punkty Fuzji (+3)!', available: true, modulePath: './g06_hockey.js' },

  // --- WYSPA 2: Sakkady i Wyszukiwanie (6/6 KOMPLET!) ---
  { id: 'crystals',       island: 2, paceGroup: 'saccade',  name: 'Łowca Kryształów',      tag: 'Sakkady • Celowanie',   icon: '💎', controls: 'tap', controlsLabel: 'Klik / Dotyk',         desc: 'Klikaj ruchome zielone kryształy przed końcem pierścienia czasu, omijając strażników.', available: true, modulePath: './g07_krysztaly.js' },
  { id: 'mole',           island: 2, paceGroup: 'saccade',  name: 'Krecik z Norki',        tag: 'Sakkady • Siatka',      icon: '🐹', controls: 'tap', controlsLabel: 'Klik / Dotyk',         desc: 'Łap zielone kreciki (+1) i Gwiazdy Fuzji (+3) z siatki 3×3 / 4×3. Omijaj pułapki!', available: true, modulePath: './g08_krecik.js' },
  { id: 'memory',         island: 2, paceGroup: 'saccade',  name: 'Memory Dichoptyczne',   tag: 'Pamięć • Fuzja',        icon: '🃏', controls: 'tap', controlsLabel: 'Klik / Dotyk',         desc: 'Łącz w pary duże symbole — jedną kartę widzi Oko Lewe, a drugą Oko Prawe (+2 pkt)!', available: true, modulePath: './g09_memory.js' },
  { id: 'intruder',       island: 2, paceGroup: 'saccade',  name: 'Znajdź Intruza',        tag: 'Crowding • Wzrok',      icon: '🔍', controls: 'tap', controlsLabel: 'Klik / Dotyk',         desc: 'Wypatrz 1 odmienny gruby kształt wśród gęstych dystraktorów Oka Lewego i Prawego!', available: true, modulePath: './g10_intruz.js' },
  { id: 'pairs',          island: 2, paceGroup: 'saccade',  name: 'Szybkie Pary (Dobble)', tag: 'Fuzja • 2 Karty',       icon: '🎴', controls: 'tap', controlsLabel: 'Klik / Dotyk',         desc: 'Znajdź 1 wspólny kształt na karcie Oka Lewego i Oka Prawego (+3 pkt)!', available: true, modulePath: './g11_pary.js' },
  { id: 'sorter',         island: 2, paceGroup: 'saccade',  name: 'Sortownia Skarbów',     tag: 'Sakkady • Kierunek',    icon: '📦', controls: 'x',   controlsLabel: 'Klik / Przesuń / ← →', desc: 'Przesuwaj zielony skarb do kosza według czerwonego wzoru (+3 za Fuzję)!', available: true, modulePath: './g12_sortownia.js' },

  // --- WYSPA 3: Precyzja Oko–Ręka (6/6 KOMPLET!) ---
  { id: 'breaker',        island: 3, paceGroup: 'reflex',   name: 'Blokowy Zbijak',        tag: 'Precyzja • Arkanoid',   icon: '🧱', controls: 'x',   controlsLabel: 'Mysz / Palec / ← →',   desc: 'Odbijaj zieloną piłeczkę i rozbijaj bloki L/P. Zbieraj Szeroką Paletkę i Multiball!', available: true, modulePath: './g13_zbijak.js' },
  { id: 'slingshot',      island: 3, paceGroup: 'tactical', name: 'Proca / Katapulta',     tag: 'Precyzja • Balistyka',  icon: '🏹', controls: 'xy',  controlsLabel: 'Naciągnij i puść',     desc: 'Celuj zieloną kulką w czerwone wieże i bloki Fuzji (+3). 60 s spokojnej precyzji!', available: true, modulePath: './g14_proca.js' },
  { id: 'bubbles',        island: 3, paceGroup: 'tactical', name: 'Strzelanka Baniek',     tag: 'Precyzja • Kąt',        icon: '🫧', controls: 'xy',  controlsLabel: 'Celuj i kliknij',      desc: 'Celuj działkiem w pasujące kształty (L + P) i trafiaj w Bańki Fuzji (+3)!', available: true, modulePath: './g15_banki.js' },
  { id: 'archer',         island: 3, paceGroup: 'tactical', name: 'Łucznik / Kosz',        tag: 'Precyzja • Rzut',       icon: '🏀', controls: 'xy',  controlsLabel: 'Celuj i kliknij',      desc: 'Trafiaj zieloną piłką do kosza ponad czerwoną przesłoną i zbieraj Gwiazdy Fuzji (+3)!', available: true, modulePath: './g16_lucznik.js' },
  { id: 'fishing',        island: 3, paceGroup: 'reflex',   name: 'Łowienie Rybek',        tag: 'Precyzja • Pion',       icon: '🐟', controls: 'y',   controlsLabel: 'Mysz / Palec / ↑ ↓',   desc: 'Przesuwaj haczyk pionowo, łowiąc zielone rybki (+1) i Fuzję (+3). Omijaj przeszkody!', available: true, modulePath: './g17_rybki.js' },
  { id: 'juggling',       island: 3, paceGroup: 'reflex',   name: 'Żonglerka Gwiazdkami',  tag: 'Refleks • Wielozad.',   icon: '🤹', controls: 'x',   controlsLabel: 'Mysz / Palec / ← →',   desc: 'Podbijaj paletką 2–3 zielone gwiazdy i Gwiazdy Fuzji (+3) między odbijaczami!', available: true, modulePath: './g18_zonglerka.js' },

  // --- WYSPA 4: Fuzja Obuoczna i Logika (6/6 KOMPLET!) ---
  { id: 'maze',           island: 4, paceGroup: 'tactical', name: 'Labirynt Ścian L/P',    tag: 'Fuzja • Labirynt',      icon: '🌀', controls: 'xy',  controlsLabel: 'Mysz / Palec / Klaw.', desc: 'Prowadź zieloną kulkę do gwiazdki mety między czerwonymi ścianami i zbieraj Fuzję (+3)!', available: true, modulePath: './g19_labirynt.js' },
  { id: 'tetris',         island: 4, paceGroup: 'tactical', name: 'Mini-Tetris 45s',       tag: 'Fuzja • Klocki',        icon: '🟪', controls: 'x',   controlsLabel: 'Klawisze / Dotyk',     desc: 'Układaj pełne rzędy w szerokiej 6-kolumnowej studni z klocków Oka L, P i Fuzji!', available: true, modulePath: './g20_tetris.js' },
  { id: 'bridge',         island: 4, paceGroup: 'tactical', name: 'Zbuduj Most',           tag: 'Fuzja • Ocena',         icon: '🌉', controls: 'tap', controlsLabel: 'Przytrzymaj i puść',   desc: 'Przytrzymaj przycisk lub Spację, aby wydłużyć zielony most dokładnie do czerwonej krawędzi!', available: true, modulePath: './g21_most.js' },
  { id: 'keylock',        island: 4, paceGroup: 'tactical', name: 'Klucz i Zamek',         tag: 'Fuzja • Dopasuj',       icon: '🗝️', controls: 'xy',  controlsLabel: 'Przeciągnij',          desc: 'Przenieś zielony klucz prosto do pasującego czerwonego zamka (+2 pkt za fuzję)!', available: true, modulePath: './g22_klucz.js' },
  { id: 'constellations', island: 4, paceGroup: 'tactical', name: 'Połącz Konstelacje',    tag: 'Fuzja • Kolejność',     icon: '✨', controls: 'tap', controlsLabel: 'Klik / Dotyk',         desc: 'Łącz kolejno duże gwiazdy (1, 2, 3...) naprzemiennie widoczne dla Oka Lewego i Prawego!', available: true, modulePath: './g23_konstelacje.js' },
  { id: 'tictactoe',      island: 4, paceGroup: 'tactical', name: 'Kółko i Krzyżyk 4×4',   tag: 'Fuzja • Logika',        icon: '⭕', controls: 'tap', controlsLabel: 'Klik / Dotyk',         desc: 'Ułóż 3 lub 4 zielone kółka w linii, obserwując czerwone krzyżyki komputera!', available: true, modulePath: './g24_kolko.js' }
]);

const loadedCache = new Map();

export function getGamesByIsland(islandId) {
  return GAMES_CATALOG.filter((g) => g.island === Number(islandId));
}

export function getGameMeta(gameId) {
  return GAMES_CATALOG.find((g) => g.id === gameId) || null;
}

export async function loadGameModule(gameId) {
  const meta = getGameMeta(gameId);
  if (!meta) throw new Error('Nie znaleziono wybranej gry w katalogu.');
  if (!meta.available || !meta.modulePath) {
    throw new Error(`Gra „${meta.name}” będzie dostępna w kolejnym kroku aktualizacji.`);
  }
  if (loadedCache.has(gameId)) return loadedCache.get(gameId);
  try {
    const mod = await import(meta.modulePath);
    const game = mod?.default;
    if (!game || typeof game !== 'object') throw new Error('Nieprawidłowa struktura modułu gry.');
    loadedCache.set(gameId, game);
    return game;
  } catch (err) {
    throw new Error(`Nie udało się wczytać gry „${meta.name}” (${err?.message || 'błąd pobierania'}).`);
  }
}
