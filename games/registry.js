/**
 * Królestwo Leny — Rejestr 4 Wysp i 24 Minigier z bezpiecznym ładowaniem dynamicznym
 * Krok 1.7 | Aktywne 4 gry: Łapacz Gwiazdek, Gwiezdny Lot, Łowca Kryształów, Blokowy Zbijak
 */

export const ISLANDS = Object.freeze([
  {
    id: 1,
    name: 'Wyspa 1: Śledzenie i Refleks',
    shortName: 'Śledzenie',
    icon: '🌟',
    paceGroup: 'reflex',
    desc: 'Płynne podążanie wzrokiem, łapanie celów Oka Lewego i omijanie przeszkód Oka Prawego.'
  },
  {
    id: 2,
    name: 'Wyspa 2: Sakkady i Wyszukiwanie',
    shortName: 'Sakkady',
    icon: '💎',
    paceGroup: 'saccade',
    desc: 'Szybkie skoki wzroku, wyszukiwanie kształtów i trening odporności na crowding.'
  },
  {
    id: 3,
    name: 'Wyspa 3: Precyzja Oko–Ręka',
    shortName: 'Precyzja',
    icon: '🎯',
    paceGroup: 'reflex',
    desc: 'Odbijanie piłeczki, celowanie i płynna koordynacja wzrokowo-ruchowa.'
  },
  {
    id: 4,
    name: 'Wyspa 4: Fuzja Obuoczna i Logika',
    shortName: 'Fuzja',
    icon: '🧩',
    paceGroup: 'tactical',
    desc: 'Zadania wymagające jednoczesnej współpracy obojga oczu w spokojniejszym tempie.'
  }
]);

export const GAMES_CATALOG = Object.freeze([
  // --- WYSPA 1: Śledzenie i Refleks ---
  {
    id: 'catcher',
    island: 1,
    paceGroup: 'reflex',
    name: 'Łapacz Gwiazdek',
    tag: 'Śledzenie • Poziom',
    icon: '⭐',
    controls: 'x',
    controlsLabel: 'Mysz / Palec / ← →',
    desc: 'Łap zielone gwiazdki, kryształy (+2) i dwukolorowe Gwiazdy Fuzji (+3). Omijaj czerwone bloki!',
    available: true,
    modulePath: './g01_lapacz.js'
  },
  {
    id: 'starflight',
    island: 1,
    paceGroup: 'reflex',
    name: 'Gwiezdny Lot',
    tag: 'Śledzenie • Pion',
    icon: '🚀',
    controls: 'y',
    controlsLabel: 'Mysz / Palec / ↑ ↓',
    desc: 'Przelatuj przez czerwone bramy, zbieraj zielone gwiazdki i zdobywaj Tarczę Fuzji na 4 s!',
    available: true,
    modulePath: './g02_lot.js'
  },
  {
    id: 'snake',
    island: 1,
    paceGroup: 'reflex',
    name: 'Snake Dichoptyczny',
    tag: 'Śledzenie • Siatka',
    icon: '🐍',
    controls: 'xy',
    controlsLabel: 'Klawisze / Dotyk',
    desc: 'Zbieraj zielone owoce i omijaj czerwone ściany oraz własny ogon.',
    available: false,
    modulePath: null
  },
  {
    id: 'jumper',
    island: 1,
    paceGroup: 'reflex',
    name: 'Skoczek Platformowy',
    tag: 'Śledzenie • Skoki',
    icon: '🦘',
    controls: 'tap',
    controlsLabel: 'Klik / Spacja / ← →',
    desc: 'Wskakuj na platformy widoczne raz dla Oka Lewego, raz dla Prawego.',
    available: false,
    modulePath: null
  },
  {
    id: 'racer',
    island: 1,
    paceGroup: 'reflex',
    name: 'Wyścig po 3 Torach',
    tag: 'Refleks • 3 Tory',
    icon: '🏎️',
    controls: 'x',
    controlsLabel: 'Mysz / Palec / ← →',
    desc: 'Zmieniaj tory, zbierając zielone cele i omijając czerwone blokady.',
    available: false,
    modulePath: null
  },
  {
    id: 'hockey',
    island: 1,
    paceGroup: 'reflex',
    name: 'Air Hockey L/P',
    tag: 'Refleks • 2D',
    icon: '🏒',
    controls: 'xy',
    controlsLabel: 'Mysz / Palec',
    desc: 'Odbijaj zielony krążek wokół czerwonych przeszkód na stole.',
    available: false,
    modulePath: null
  },

  // --- WYSPA 2: Sakkady i Wyszukiwanie ---
  {
    id: 'crystals',
    island: 2,
    paceGroup: 'saccade',
    name: 'Łowca Kryształów',
    tag: 'Sakkady • Celowanie',
    icon: '💎',
    controls: 'tap',
    controlsLabel: 'Klik / Dotyk',
    desc: 'Klikaj ruchome zielone kryształy przed końcem pierścienia czasu, omijając czerwonych strażników.',
    available: true,
    modulePath: './g07_krysztaly.js'
  },
  {
    id: 'mole',
    island: 2,
    paceGroup: 'saccade',
    name: 'Krecik z Norki',
    tag: 'Sakkady • Siatka',
    icon: '🐹',
    controls: 'tap',
    controlsLabel: 'Klik / Dotyk',
    desc: 'Łap zielone kreciki z siatki 3×3 / 4×3 i nie dotykaj czerwonych pułapek.',
    available: false,
    modulePath: null
  },
  {
    id: 'memory',
    island: 2,
    paceGroup: 'saccade',
    name: 'Memory Dichoptyczne',
    tag: 'Pamięć • Fuzja',
    icon: '🃏',
    controls: 'tap',
    controlsLabel: 'Klik / Dotyk',
    desc: 'Łącz w pary duże symbole rozdzielone między Oko Lewe i Prawe.',
    available: false,
    modulePath: null
  },
  {
    id: 'intruder',
    island: 2,
    paceGroup: 'saccade',
    name: 'Znajdź Intruza',
    tag: 'Crowding • Wzrok',
    icon: '🔍',
    controls: 'tap',
    controlsLabel: 'Klik / Dotyk',
    desc: 'Wypatrz 1 odmienny gruby kształt wśród gęstych dystraktorów.',
    available: false,
    modulePath: null
  },
  {
    id: 'pairs',
    island: 2,
    paceGroup: 'saccade',
    name: 'Szybkie Pary (Dobble)',
    tag: 'Fuzja • 2 Karty',
    icon: '🎴',
    controls: 'tap',
    controlsLabel: 'Klik / Dotyk',
    desc: 'Znajdź wspólny kształt na karcie Oka Lewego i Oka Prawego.',
    available: false,
    modulePath: null
  },
  {
    id: 'sorter',
    island: 2,
    paceGroup: 'saccade',
    name: 'Sortownia Skarbów',
    tag: 'Sakkady • Kierunek',
    icon: '📦',
    controls: 'x',
    controlsLabel: 'Przesuń L / P',
    desc: 'Rozdzielaj pojawiające się skarby w lewo lub w prawo na czas.',
    available: false,
    modulePath: null
  },

  // --- WYSPA 3: Precyzja Oko–Ręka ---
  {
    id: 'breaker',
    island: 3,
    paceGroup: 'reflex',
    name: 'Blokowy Zbijak',
    tag: 'Precyzja • Arkanoid',
    icon: '🧱',
    controls: 'x',
    controlsLabel: 'Mysz / Palec / ← →',
    desc: 'Odbijaj zieloną piłeczkę i rozbijaj bloki L/P. Zbieraj Szeroką Paletkę i Multiball!',
    available: true,
    modulePath: './g13_zbijak.js'
  },
  {
    id: 'slingshot',
    island: 3,
    paceGroup: 'tactical',
    name: 'Proca / Katapulta',
    tag: 'Precyzja • Balistyka',
    icon: '🏹',
    controls: 'xy',
    controlsLabel: 'Naciągnij i puść',
    desc: 'Strzelaj zieloną kulką w czerwone wieże (60 s spokojnej precyzji).',
    available: false,
    modulePath: null
  },
  {
    id: 'bubbles',
    island: 3,
    paceGroup: 'tactical',
    name: 'Strzelanka Baniek',
    tag: 'Precyzja • Kąt',
    icon: '🫧',
    controls: 'xy',
    controlsLabel: 'Celuj i kliknij',
    desc: 'Celuj działkiem i zbijaj dwuoczne grupy baniek.',
    available: false,
    modulePath: null
  },
  {
    id: 'archer',
    island: 3,
    paceGroup: 'tactical',
    name: 'Łucznik / Kosz',
    tag: 'Precyzja • Rzut',
    icon: '🏀',
    controls: 'xy',
    controlsLabel: 'Celuj i kliknij',
    desc: 'Trafiaj do zielonego kosza, omijając ruchomą czerwoną przesłonę.',
    available: false,
    modulePath: null
  },
  {
    id: 'fishing',
    island: 3,
    paceGroup: 'reflex',
    name: 'Łowienie Rybek',
    tag: 'Precyzja • Pion',
    icon: '🐟',
    controls: 'y',
    controlsLabel: 'Mysz / Dotyk',
    desc: 'Zarzucaj zielony haczyk między czerwonymi przeszkodami po rybki.',
    available: false,
    modulePath: null
  },
  {
    id: 'juggling',
    island: 3,
    paceGroup: 'reflex',
    name: 'Żonglerka Gwiazdkami',
    tag: 'Refleks • Wielozad.',
    icon: '🤹',
    controls: 'x',
    controlsLabel: 'Mysz / Palec / ← →',
    desc: 'Utrzymuj 2–3 odbijające się zielone gwiazdy nad paletką.',
    available: false,
    modulePath: null
  },

  // --- WYSPA 4: Fuzja Obuoczna i Logika ---
  {
    id: 'maze',
    island: 4,
    paceGroup: 'tactical',
    name: 'Labirynt Ścian L/P',
    tag: 'Fuzja • Labirynt',
    icon: '🌀',
    controls: 'xy',
    controlsLabel: 'Mysz / Palec / Klawisze',
    desc: 'Prowadź zieloną kulkę do mety między czerwonymi ścianami labiryntu.',
    available: false,
    modulePath: null
  },
  {
    id: 'tetris',
    island: 4,
    paceGroup: 'tactical',
    name: 'Mini-Tetris 45s',
    tag: 'Fuzja • Klocki',
    icon: '🟪',
    controls: 'x',
    controlsLabel: 'Klawisze / Dotyk',
    desc: 'Układaj rzędy w szerokiej 6-kolumnowej studni z klocków L i P.',
    available: false,
    modulePath: null
  },
  {
    id: 'bridge',
    island: 4,
    paceGroup: 'tactical',
    name: 'Zbuduj Most',
    tag: 'Fuzja • Ocena',
    icon: '🌉',
    controls: 'tap',
    controlsLabel: 'Przytrzymaj i puść',
    desc: 'Rozciągnij zielony most dokładnie do czerwonej krawędzi przepaści.',
    available: false,
    modulePath: null
  },
  {
    id: 'keylock',
    island: 4,
    paceGroup: 'tactical',
    name: 'Klucz i Zamek',
    tag: 'Fuzja • Dopasuj',
    icon: '🗝️',
    controls: 'xy',
    controlsLabel: 'Przeciągnij',
    desc: 'Przenieś zielony klucz prosto do pasującego czerwonego zamka.',
    available: false,
    modulePath: null
  },
  {
    id: 'constellations',
    island: 4,
    paceGroup: 'tactical',
    name: 'Połącz Konstelacje',
    tag: 'Fuzja • Kolejność',
    icon: '✨',
    controls: 'tap',
    controlsLabel: 'Klik / Dotyk',
    desc: 'Łącz kolejno duże gwiazdy naprzemiennie widoczne dla Oka L i P.',
    available: false,
    modulePath: null
  },
  {
    id: 'tictactoe',
    island: 4,
    paceGroup: 'tactical',
    name: 'Kółko i Krzyżyk 4×4',
    tag: 'Fuzja • Logika',
    icon: '⭕',
    controls: 'tap',
    controlsLabel: 'Klik / Dotyk',
    desc: 'Ułóż linię z zielonych znaków, śledząc czerwone ruchy komputera.',
    available: false,
    modulePath: null
  }
]);

const loadedCache = new Map();

export function getGamesByIsland(islandId) {
  return GAMES_CATALOG.filter((g) => g.island === Number(islandId));
}

export function getGameMeta(gameId) {
  return GAMES_CATALOG.find((g) => g.id === gameId) || null;
}

/**
 * Bezpiecznie ładuje moduł gry ES Module (w try/catch z cache).
 */
export async function loadGameModule(gameId) {
  const meta = getGameMeta(gameId);
  if (!meta) {
    throw new Error('Nie znaleziono wybranej gry w katalogu.');
  }
  if (!meta.available || !meta.modulePath) {
    throw new Error(`Gra „${meta.name}” będzie dostępna w kolejnym kroku aktualizacji.`);
  }
  if (loadedCache.has(gameId)) {
    return loadedCache.get(gameId);
  }
  try {
    const mod = await import(meta.modulePath);
    const game = mod?.default;
    if (!game || typeof game !== 'object') {
      throw new Error('Nieprawidłowa struktura modułu gry.');
    }
    loadedCache.set(gameId, game);
    return game;
  } catch (err) {
    throw new Error(`Nie udało się wczytać gry „${meta.name}” (${err?.message || 'błąd pobierania'}).`);
  }
}
