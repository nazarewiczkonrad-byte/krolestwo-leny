/**
 * Królestwo Leny — Rejestr 5 Wysp i 36 Minigier (v19.2: 27 R/G + 9 PL + 8 Akcji bez R/G!)
 * Nowe moduły kliniczne: g34 Stereopsja 3D (DRDS), g35 Wergencja Fuzyjna (Δ), g36 Czytanie Obuoczne (D.E.B.R.A.)
 * Wszystkie nazwy plików wyłącznie małymi literami.
 */

export const ISLANDS = Object.freeze([
  { id: 1, mode: 'dichoptic', name: 'Wyspa 1: Śledzenie i Refleks',      shortName: 'Śledzenie',   icon: '🌟', paceGroup: 'reflex',   desc: 'Płynne podążanie wzrokiem, łapanie celów Oka Lewego i omijanie przeszkód Oka Prawego.' },
  { id: 2, mode: 'dichoptic', name: 'Wyspa 2: Sakkady i Wyszukiwanie',   shortName: 'Sakkady',     icon: '💎', paceGroup: 'saccade',  desc: 'Szybkie skoki wzroku, wyszukiwanie kształtów i trening odporności na crowding.' },
  { id: 3, mode: 'dichoptic', name: 'Wyspa 3: Precyzja Oko–Ręka',        shortName: 'Precyzja',    icon: '🎯', paceGroup: 'reflex',   desc: 'Odbijanie piłeczki, celowanie i płynna koordynacja wzrokowo-ruchowa.' },
  { id: 4, mode: 'dichoptic', name: 'Wyspa 4: Fuzja Obuoczna, Stereo i Czytanie', shortName: 'Fuzja & 3D', icon: '🧩', paceGroup: 'tactical', desc: 'Wymuszona współpraca obojga oczu, stereopsja 3D (DRDS), wergencja fuzyjna Δ i czytanie R/G.' },
  { id: 5, mode: 'patch',     name: 'Wyspa 5: Tryb w Taśmie Matowej',    shortName: 'Taśma PL',    icon: '🩹', paceGroup: 'tactical', desc: '9 ćwiczeń ostrości, uwagi, ruchu i czytania BEZ okularów R/G!' }
]);

export const GAMES_CATALOG = Object.freeze([
  // --- WYSPA 1: Śledzenie i Refleks (6/6) ---
  { id: 'catcher',        island: 1, mode: 'dichoptic', patchReady: true,  paceGroup: 'reflex',   name: 'Łapacz Gwiazdek',       tag: 'Śledzenie • Poziom',    icon: '⭐', controls: 'x',   controlsLabel: 'Mysz / Palec / ← →',   desc: 'Łap gwiazdki, kryształy (+2) i bonusy (+3). Omijaj przeszkody!', available: true, modulePath: './g01_lapacz.js' },
  { id: 'starflight',     island: 1, mode: 'dichoptic', patchReady: true,  paceGroup: 'reflex',   name: 'Gwiezdny Lot',          tag: 'Śledzenie • Pion',      icon: '🚀', controls: 'y',   controlsLabel: 'Mysz / Palec / ↑ ↓',   desc: 'Przelatuj przez bramy, zbieraj gwiazdki i zdobywaj Tarczę 4 s!', available: true, modulePath: './g02_lot.js' },
  { id: 'snake',          island: 1, mode: 'dichoptic', patchReady: true,  paceGroup: 'reflex',   name: 'Snake Dichoptyczny',    tag: 'Śledzenie • Siatka',    icon: '🐍', controls: 'xy',  controlsLabel: 'Klawisze / Klik',      desc: 'Zbieraj owoce i gwiazdy (+3), omijając ściany i swój ogon!', available: true, modulePath: './g03_snake.js' },
  { id: 'jumper',         island: 1, mode: 'dichoptic', patchReady: false, paceGroup: 'reflex',   name: 'Skoczek Platformowy',   tag: 'Śledzenie • Skoki',     icon: '🦘', controls: 'tap', controlsLabel: 'Klik / Spacja / ↑',    desc: 'Wskakuj na platformy widoczne raz dla Oka Lewego, raz dla Prawego!', available: true, modulePath: './g04_skoczek.js' },
  { id: 'racer',          island: 1, mode: 'dichoptic', patchReady: true,  paceGroup: 'reflex',   name: 'Wyścig po 3 Torach',    tag: 'Refleks • 3 Tory',      icon: '🏎️', controls: 'x',   controlsLabel: 'Mysz / Palec / ← →',   desc: 'Zmieniaj tory, zbierając cele (+1/+2/+3) i omijając blokady!', available: true, modulePath: './g05_wyscig.js' },
  { id: 'hockey',         island: 1, mode: 'dichoptic', patchReady: false, paceGroup: 'reflex',   name: 'Air Hockey L/P',        tag: 'Refleks • 2D',          icon: '🏒', controls: 'xy',  controlsLabel: 'Mysz / Palec',         desc: 'Odbijaj zielony krążek do bramki obok czerwonych obrońców!', available: true, modulePath: './g06_hockey.js' },

  // --- WYSPA 2: Sakkady i Wyszukiwanie (6/6) ---
  { id: 'crystals',       island: 2, mode: 'dichoptic', patchReady: true,  paceGroup: 'saccade',  name: 'Łowca Kryształów',      tag: 'Sakkady • Celowanie',   icon: '💎', controls: 'tap', controlsLabel: 'Klik / Dotyk',         desc: 'Klikaj ruchome kryształy przed końcem pierścienia czasu, omijając strażników.', available: true, modulePath: './g07_krysztaly.js' },
  { id: 'mole',           island: 2, mode: 'dichoptic', patchReady: true,  paceGroup: 'saccade',  name: 'Krecik z Norki',        tag: 'Sakkady • Siatka',      icon: '🐹', controls: 'tap', controlsLabel: 'Klik / Dotyk',         desc: 'Łap kreciki (+1) i gwiazdy (+3) z siatki 3×3 / 4×3. Omijaj pułapki!', available: true, modulePath: './g08_krecik.js' },
  { id: 'memory',         island: 2, mode: 'dichoptic', patchReady: false, paceGroup: 'saccade',  name: 'Memory Dichoptyczne',   tag: 'Pamięć • Fuzja',        icon: '🃏', controls: 'tap', controlsLabel: 'Klik / Dotyk',         desc: 'Łącz w pary duże symbole — jedną kartę widzi Oko Lewe, drugą Prawe (+2 pkt)!', available: true, modulePath: './g09_memory.js' },
  { id: 'intruder',       island: 2, mode: 'dichoptic', patchReady: true,  paceGroup: 'saccade',  name: 'Znajdź Intruza',        tag: 'Crowding • Wzrok',      icon: '🔍', controls: 'tap', controlsLabel: 'Klik / Dotyk',         desc: 'Wypatrz 1 odmienny gruby kształt wśród gęstych dystraktorów!', available: true, modulePath: './g10_intruz.js' },
  { id: 'pairs',          island: 2, mode: 'dichoptic', patchReady: false, paceGroup: 'saccade',  name: 'Szybkie Pary (Dobble)', tag: 'Fuzja • 2 Karty',       icon: '🎴', controls: 'tap', controlsLabel: 'Klik / Dotyk',         desc: 'Znajdź 1 wspólny kształt na karcie Oka Lewego i Oka Prawego (+3 pkt)!', available: true, modulePath: './g11_pary.js' },
  { id: 'sorter',         island: 2, mode: 'dichoptic', patchReady: false, paceGroup: 'saccade',  name: 'Sortownia Skarbów',     tag: 'Sakkady • Kierunek',    icon: '📦', controls: 'x',   controlsLabel: 'Klik / Przesuń / ← →', desc: 'Przesuwaj zielony skarb do kosza według czerwonego wzoru (+3 za Fuzję)!', available: true, modulePath: './g12_sortownia.js' },

  // --- WYSPA 3: Precyzja Oko–Ręka (6/6) ---
  { id: 'breaker',        island: 3, mode: 'dichoptic', patchReady: true,  paceGroup: 'reflex',   name: 'Blokowy Zbijak',        tag: 'Precyzja • Arkanoid',   icon: '🧱', controls: 'x',   controlsLabel: 'Mysz / Palec / ← →',   desc: 'Odbijaj piłeczkę i rozbijaj mur bloków. Zbieraj Szeroką Paletkę i Multiball!', available: true, modulePath: './g13_zbijak.js' },
  { id: 'slingshot',      island: 3, mode: 'dichoptic', patchReady: false, paceGroup: 'tactical', name: 'Proca / Katapulta',     tag: 'Precyzja • Balistyka',  icon: '🏹', controls: 'xy',  controlsLabel: 'Naciągnij i puść',     desc: 'Celuj zieloną kulką w czerwone wieże i bloki Fuzji (+3). 60 s!', available: true, modulePath: './g14_proca.js' },
  { id: 'bubbles',        island: 3, mode: 'dichoptic', patchReady: false, paceGroup: 'tactical', name: 'Strzelanka Baniek',     tag: 'Precyzja • Kąt',        icon: '🫧', controls: 'xy',  controlsLabel: 'Celuj i kliknij',      desc: 'Celuj działkiem w pasujące kształty (L + P) i Bańki Fuzji (+3)!', available: true, modulePath: './g15_banki.js' },
  { id: 'archer',         island: 3, mode: 'dichoptic', patchReady: false, paceGroup: 'tactical', name: 'Łucznik / Kosz',        tag: 'Precyzja • Rzut',       icon: '🏀', controls: 'xy',  controlsLabel: 'Celuj i kliknij',      desc: 'Trafiaj zieloną piłką do kosza ponad czerwoną przesłoną (+3)!', available: true, modulePath: './g16_lucznik.js' },
  { id: 'fishing',        island: 3, mode: 'dichoptic', patchReady: false, paceGroup: 'reflex',   name: 'Łowienie Rybek',        tag: 'Precyzja • Pion',       icon: '🐟', controls: 'y',   controlsLabel: 'Mysz / Palec / ↑ ↓',   desc: 'Przesuwaj haczyk pionowo, łowiąc zielone rybki (+1) i Fuzję (+3)!', available: true, modulePath: './g17_rybki.js' },
  { id: 'juggling',       island: 3, mode: 'dichoptic', patchReady: false, paceGroup: 'reflex',   name: 'Żonglerka Gwiazdkami',  tag: 'Refleks • Wielozad.',   icon: '🤹', controls: 'x',   controlsLabel: 'Mysz / Palec / ← →',   desc: 'Podbijaj paletką 2–3 zielone gwiazdy między czerwonymi odbijaczami!', available: true, modulePath: './g18_zonglerka.js' },

  // --- WYSPA 4: Fuzja Obuoczna, Stereopsja 3D i Czytanie (9/9) ---
  { id: 'maze',           island: 4, mode: 'dichoptic', patchReady: false, paceGroup: 'tactical', name: 'Labirynt Ścian L/P',    tag: 'Fuzja • Labirynt',      icon: '🌀', controls: 'xy',  controlsLabel: 'Mysz / Palec / Klaw.', desc: 'Prowadź zieloną kulkę do mety między czerwonymi ścianami labiryntu!', available: true, modulePath: './g19_labirynt.js' },
  { id: 'tetris',         island: 4, mode: 'dichoptic', patchReady: false, paceGroup: 'tactical', name: 'Mini-Tetris 45s',       tag: 'Fuzja • Klocki',        icon: '🟪', controls: 'x',   controlsLabel: 'Klawisze / Dotyk',     desc: 'Układaj pełne rzędy w szerokiej 6-kolumnowej studni z klocków L, P i Fuzji!', available: true, modulePath: './g20_tetris.js' },
  { id: 'bridge',         island: 4, mode: 'dichoptic', patchReady: false, paceGroup: 'tactical', name: 'Zbuduj Most',           tag: 'Fuzja • Ocena',         icon: '🌉', controls: 'tap', controlsLabel: 'Przytrzymaj i puść',   desc: 'Wydłuż zielony most dokładnie do czerwonej krawędzi przepaści!', available: true, modulePath: './g21_most.js' },
  { id: 'keylock',        island: 4, mode: 'dichoptic', patchReady: false, paceGroup: 'tactical', name: 'Klucz i Zamek',         tag: 'Fuzja • Dopasuj',       icon: '🗝️', controls: 'xy',  controlsLabel: 'Przeciągnij',          desc: 'Przenieś zielony klucz prosto do pasującego czerwonego zamka (+2 pkt)!', available: true, modulePath: './g22_klucz.js' },
  { id: 'constellations', island: 4, mode: 'dichoptic', patchReady: false, paceGroup: 'tactical', name: 'Połącz Konstelacje',    tag: 'Fuzja • Kolejność',     icon: '✨', controls: 'tap', controlsLabel: 'Klik / Dotyk',         desc: 'Łącz kolejno duże gwiazdy naprzemiennie dla Oka Lewego i Prawego!', available: true, modulePath: './g23_konstelacje.js' },
  { id: 'tictactoe',      island: 4, mode: 'dichoptic', patchReady: false, paceGroup: 'tactical', name: 'Kółko i Krzyżyk 4×4',   tag: 'Fuzja • Logika',        icon: '⭕', controls: 'tap', controlsLabel: 'Klik / Dotyk',         desc: 'Ułóż 3 lub 4 zielone kółka w linii, śledząc czerwone krzyżyki!', available: true, modulePath: './g24_kolko.js' },
  { id: 'stereo_rds',     island: 4, mode: 'dichoptic', isPlGame: true, scoringMode: 'staircase', plKey: 'stereo_rds', plChoicesCount: 4, paceGroup: 'tactical', name: 'Tajemnica 3D (Stereo)', tag: 'Fuzja • Stereopsja 3D', icon: '🧊', controls: 'tap', controlsLabel: 'Klik / Klawisze', defaultDurationSec: 60, desc: 'Patrz spokojnie na kropki w okularach R/G i rozpoznaj kształt wyskakujący w 3D!', available: true, modulePath: './g34_stereo_rds.js' },
  { id: 'vergence',       island: 4, mode: 'dichoptic', isPlGame: true, scoringMode: 'staircase', plKey: 'vergence',   plChoicesCount: 4, paceGroup: 'tactical', name: 'Złącz Kółka (Wergencja)', tag: 'Fuzja • Wergencja Δ', icon: '🔭', controls: 'tap', controlsLabel: 'Klik / Klawisze', defaultDurationSec: 60, desc: 'Połącz zielone i czerwone kółko w jedno! Czerwona ramka wskaże kształt do kliknięcia.', available: true, modulePath: './g35_wergencja.js' },
  { id: 'reading_rg',     island: 4, mode: 'dichoptic', patchReady: false, paceGroup: 'tactical', name: 'Czytanie Obuoczne (R/G)', tag: 'Fuzja • Czytanie L+P', icon: '📚', controls: 'tap', controlsLabel: 'Klik / Dotyk', defaultDurationSec: 60, desc: 'Przeczytaj zielony i czerwony fragment obiema oczami naraz i wybierz pasujące hasło!', available: true, modulePath: './g36_czytanie_rg.js' },

  // --- WYSPA 5: Tryb w Taśmie Matowej — 9 ćwiczeń badawczych PL (BEZ R/G!) ---
  { id: 'gabor',          island: 5, mode: 'patch',     isPlGame: true,    paceGroup: 'tactical', name: 'Łatki Gabora',          tag: 'Taśma • Kontrast PL',   icon: '🌊', controls: 'tap', controlsLabel: '4 przyciski / Strzałki', desc: 'Wskaż kierunek prążków (pion, poziom, skos). Adaptacyjny kontrast Gamma 2.2!', available: true, modulePath: './g25_gabor.js' },
  { id: 'flankers',       island: 5, mode: 'patch',     isPlGame: true,    paceGroup: 'tactical', name: 'Ukryty Prążek (Flank.)',tag: 'Taśma • Polat PL',      icon: '🔍', controls: 'tap', controlsLabel: 'Lewo / Prawo / ← →',    desc: 'Wskaż stronę z ukrytym środkowym prążkiem między dwoma mocnymi flankerami!', available: true, modulePath: './g26_flankery.js' },
  { id: 'crowding',       island: 5, mode: 'patch',     isPlGame: true,    paceGroup: 'tactical', name: 'E w Ścisku (Crowding)', tag: 'Taśma • Anty-Crowding', icon: '🧱', controls: 'tap', controlsLabel: '4 strzałki',            desc: 'Wskaż kierunek środkowego „E”, gdy sąsiedzi podchodzą coraz bliżej!', available: true, modulePath: './g27_crowding.js' },
  { id: 'vernier',        island: 5, mode: 'patch',     isPlGame: true,    paceGroup: 'tactical', name: 'Równe Linie (Vernier)', tag: 'Taśma • Fiksacja mm',   icon: '📏', controls: 'tap', controlsLabel: '2 przyciski / Strzałki', desc: 'Oceń przesunięcie dwóch kresek w prawdziwych milimetrach z Karty 8,5 cm!', available: true, modulePath: './g28_vernier.js' },
  { id: 'hunt',           island: 5, mode: 'patch',     isPlGame: true,    paceGroup: 'tactical', name: 'Tropienie Kontrastu',   tag: 'Taśma • Landolt C',     icon: '🔎', controls: 'tap', controlsLabel: 'Klik / Dotyk',          desc: 'Znajdź jedyne kółko z przerwą (literkę C) wśród zamkniętych pierścieni!', available: true, modulePath: './g29_kontrast_pary.js' },
  { id: 'mot',            island: 5, mode: 'patch',     isPlGame: true,    paceGroup: 'tactical', name: 'Zaczarowane Świetliki', tag: 'Taśma • Uwaga MOT',     icon: '✨', controls: 'tap', controlsLabel: 'Klik / Dotyk',          desc: 'Zapamiętaj złote świetliki, śledź je w locie i wskaż po zatrzymaniu!', available: true, modulePath: './g30_swietliki.js' },
  { id: 'contour',        island: 5, mode: 'patch',     isPlGame: true,    paceGroup: 'tactical', name: 'Ukryty Pierścień',      tag: 'Taśma • Kontur V1/V2',  icon: '🌀', controls: 'tap', controlsLabel: 'Klik / ← →',            desc: 'Wskaż część ekranu, gdzie paski łączą się w ukryty magiczny pierścień!', available: true, modulePath: './g31_kontur.js' },
  { id: 'motion',         island: 5, mode: 'patch',     isPlGame: true,    paceGroup: 'tactical', name: 'Którędy Wieje Wiatr',   tag: 'Taśma • Ruch RDK',      icon: '🌬️', controls: 'tap', controlsLabel: '4 strzałki',            desc: 'Wypatrz główny kierunek płynących kropek wśród wirującego śniegu!', available: true, modulePath: './g32_wiatr.js' },
  { id: 'reading',        island: 5, mode: 'patch',     isPlGame: true,    paceGroup: 'tactical', name: 'Wykreślanka Liter',     tag: 'Taśma • Czytanie PL',   icon: '📖', controls: 'tap', controlsLabel: 'Klik / Dotyk',          desc: 'Znajdź szukaną literę (b/d/p) lub polskie słowo w ciasnym tłumie!', available: true, modulePath: './g33_wykreslanka.js' }
]);

const loadedCache = new Map();

export function getGamesByIsland(islandId) {
  return GAMES_CATALOG.filter((g) => g.island === Number(islandId));
}

export function getPlGames() {
  return GAMES_CATALOG.filter((g) => g.mode === 'patch' && g.isPlGame);
}

export function getPatchActionGames() {
  return GAMES_CATALOG.filter((g) => g.patchReady === true);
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