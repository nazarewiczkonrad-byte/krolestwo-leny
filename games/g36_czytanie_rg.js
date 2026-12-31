/**
 * Gra 36: Czytanie Obuoczne (R/G) — Model McGill D.E.B.R.A. (2026)
 * v19.2 | Okulary R/G | Naprzemienne słowa/sylaby w kanale L (Zielony) i P (Czerwony)
 * Matematycznie wykluczone zgadywanie 1 okiem: każda połowa pasuje do 2 odpowiedzi, całość tylko do 1!
 */

import { clamp } from '../core/storage.js';
import {
  CW,
  CH,
  drawRoundedRect,
  drawCircle,
  drawMonoTimerRing,
  spawnPopBurst,
  updateDrawPopBursts
} from '../core/optics.js';

const ISI_MS = 240;
const MIN_RT_MS = 350;

// 20 zagadek dwukanałowych: bez połączenia wskazówki Zielonej (L) i Czerwonej (P) nie da się wykluczyć dystraktorów!
const CLUE_PUZZLES = Object.freeze([
  { left: 'Jest CZERWONE',       right: 'i rośnie w SADZIE',        ans: 'JABŁKO',    opts: ['JABŁKO', 'STRAŻ', 'GRUSZKA', 'CHMURA'] },
  { left: 'Jest ŻÓŁTE',          right: 'i świeci na NIEBIE',      ans: 'SŁOŃCE',    opts: ['SŁOŃCE', 'BANAN', 'KSIĘŻYC', 'TRAWA'] },
  { left: 'Jest BIAŁE',          right: 'i spada ZIMĄ',            ans: 'ŚNIEG',     opts: ['ŚNIEG', 'MLEKO', 'DESZCZ', 'LAS'] },
  { left: 'Ma CZTERY KOŁA',      right: 'i gasi POŻARY',           ans: 'STRAŻ',     opts: ['STRAŻ', 'AUTO', 'PIŁKA', 'SERCE'] },
  { left: 'Lata po NIEBIE',      right: 'i ma kolorowe SKRZYDŁA',  ans: 'MOTYL',     opts: ['MOTYL', 'SAMOLOT', 'BIEDRONKA', 'RYBA'] },
  { left: 'Mieszka w WODZIE',    right: 'i ma ostre SZCZYPCE',     ans: 'KRAB',      opts: ['KRAB', 'RYBKA', 'ŻÓŁW', 'PTAK'] },
  { left: 'Jest SŁODKIE',        right: 'i bardzo ZIMNE',          ans: 'LODY',      opts: ['LODY', 'CIASTO', 'ŚNIEG', 'ZUPA'] },
  { left: 'Ma DŁUGIE USZY',      right: 'i chrupie MARCHEWKĘ',     ans: 'ZAJĄC',     opts: ['ZAJĄC', 'OSIOŁ', 'CHOMIK', 'WILK'] },
  { left: 'Służy do PISANIA',    right: 'i ma miękką GUMKĘ',       ans: 'OŁÓWEK',    opts: ['OŁÓWEK', 'DŁUGOPIS', 'ZESZYT', 'PLECAK'] },
  { left: 'Pływa po MORZU',      right: 'i ma białe ŻAGLE',        ans: 'STATEK',    opts: ['STATEK', 'REKIN', 'KACZKA', 'MOST'] },
  { left: 'Rośnie w LESIE',      right: 'i ma brązowy KAPELUSZ',   ans: 'GRZYB',     opts: ['GRZYB', 'SOSNA', 'DĄB', 'CZAPKA'] },
  { left: 'Jest OKRĄGŁA',        right: 'i odbija się na BOISKU',  ans: 'PIŁKA',     opts: ['PIŁKA', 'MONETA', 'BRAMKA', 'BUT'] },
  { left: 'Nosi się na GŁOWIE',  right: 'gdy na dworze jest MRÓZ', ans: 'CZAPKA',    opts: ['CZAPKA', 'KORONA', 'SZALIK', 'RĘKAW'] },
  { left: 'Świeci w NOCY',       right: 'i ma kształt ROGALIKA',    ans: 'KSIĘŻYC',   opts: ['KSIĘŻYC', 'LATARKA', 'GWIAZDA', 'KROPKA'] },
  { left: 'Jest ZIELONA',        right: 'i skacze po STAWIE',      ans: 'ŻABA',      opts: ['ŻABA', 'TRAWA', 'KANGUR', 'LIS'] },
  { left: 'Ma KÓŁKA i DZWONEK',  right: 'i napędzasz go NOGAMI',   ans: 'ROWER',     opts: ['ROWER', 'HULAJNOGA', 'AUTOBUS', 'POCIĄG'] },
  { left: 'Mieszka w ULU',       right: 'i robi słodki MIÓD',      ans: 'PSZCZOŁA',  opts: ['PSZCZOŁA', 'OSA', 'NIEDŹWIEDŹ', 'MRÓWKA'] },
  { left: 'Słychać go w BURZĘ',  right: 'zaraz po BŁYSKAWICY',     ans: 'GRZMOT',    opts: ['GRZMOT', 'WIATR', 'DESZCZ', 'GRAD'] },
  { left: 'Ma ostre KOLCE',      right: 'i mieszka pod LIŚĆMI',    ans: 'JEŻ',       opts: ['JEŻ', 'KAKTUS', 'SARNA', 'ŚLIMAK'] },
  { left: 'Otwiera ZAMEK',       right: 'w drzwiach do DOMU',      ans: 'KLUCZ',     opts: ['KLUCZ', 'OKNO', 'KLAMKA', 'DACH'] }
]);

// 18 wyrazów dzielonych na sylaby L (Zielony) + P (Czerwony) — od Poz. 4!
const SPLIT_WORDS = Object.freeze([
  { left: 'KO',   right: 'TEK',   ans: 'KOTEK',   opts: ['KOTEK', 'KOCYK', 'MŁOTEK', 'DOMEK'] },
  { left: 'MO',   right: 'TYL',   ans: 'MOTYL',   opts: ['MOTYL', 'MOTOR', 'FOTEL', 'ZAMEK'] },
  { left: 'PA',   right: 'JĄK',   ans: 'PAJĄK',   opts: ['PAJĄK', 'PALEC', 'ZAJĄC', 'PTAK'] },
  { left: 'RO',   right: 'WER',   ans: 'ROWER',   opts: ['ROWER', 'ROBAK', 'SERWER', 'KWIAT'] },
  { left: 'BA',   right: 'LON',   ans: 'BALON',   opts: ['BALON', 'BANAN', 'SALON', 'KARTON'] },
  { left: 'ŚLI',  right: 'MAK',   ans: 'ŚLIMAK',  opts: ['ŚLIMAK', 'ŚLIWKA', 'ZNAK', 'SMOK'] },
  { left: 'ZE',   right: 'GAR',   ans: 'ZEGAR',   opts: ['ZEGAR', 'ZEBRA', 'OGAR', 'LAS'] },
  { left: 'MA',   right: 'LINA',  ans: 'MALINA',  opts: ['MALINA', 'MAPA', 'DOLINA', 'OKNO'] },
  { left: 'KA',   right: 'CZKA',  ans: 'KACZKA',  opts: ['KACZKA', 'KARTA', 'BECZKA', 'WODA'] },
  { left: 'CHMU', right: 'RKA',   ans: 'CHMURKA', opts: ['CHMURKA', 'CHMURA', 'MIARKA', 'GWIAZDA'] },
  { left: 'SŁO',  right: 'NIE',   ans: 'SŁONIE',  opts: ['SŁONIE', 'SŁOŃCE', 'KONIE', 'GÓRY'] },
  { left: 'DRZE', right: 'WO',    ans: 'DRZEWO',  opts: ['DRZEWO', 'DRZWI', 'PRAWO', 'TRAWA'] },
  { left: 'KWI',  right: 'ATEK',  ans: 'KWIATEK', opts: ['KWIATEK', 'KWICZOŁ', 'STATEK', 'RAMEK'] },
  { left: 'PLA',  right: 'ŻA',    ans: 'PLAŻA',   opts: ['PLAŻA', 'PLAMA', 'STRAŻ', 'MORZE'] },
  { left: 'RA',   right: 'KIETA', ans: 'RAKIETA', opts: ['RAKIETA', 'RAMA', 'ANKIETA', 'PLANETA'] },
  { left: 'TĘ',   right: 'CZA',   ans: 'TĘCZA',   opts: ['TĘCZA', 'TĘTNO', 'KUCZA', 'NIEBO'] },
  { left: 'GRUSZ',right: 'KA',    ans: 'GRUSZKA', opts: ['GRUSZKA', 'GRUDKA', 'MUSZKA', 'DRZEWO'] },
  { left: 'ZABAW',right: 'KA',    ans: 'ZABAWKA', opts: ['ZABAWKA', 'ZAPALKA', 'ŁAWKA', 'SZKOŁA'] }
]);

const BTN_RECTS = Object.freeze([
  { x: 64,  y: 300, w: 332, h: 80 },
  { x: 424, y: 300, w: 332, h: 80 },
  { x: 64,  y: 396, w: 332, h: 80 },
  { x: 424, y: 396, w: 332, h: 80 }
]);

let currentPuzzle = null;
let shuffledOpts = [];
let puzzleIdx = 0;
let trialStartAt = 0;
let isiUntilEff = 0;
let trialTtlMs = 13500;
let pops = [];
let lastCol = null;
let lastDt = 0.016;

function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = copy[i]; copy[i] = copy[j]; copy[j] = tmp;
  }
  return copy;
}

function getTtlMs(level) {
  const table = [15000, 14200, 13400, 12600, 12000, 11400, 10800, 10200, 9600, 9000];
  return table[Math.round(clamp(level, 1, 10, 1)) - 1];
}

function buildTrial(now, api, withIsi = true) {
  puzzleIdx += 1;
  trialTtlMs = getTtlMs(api.level);
  const useSplitWord = api.level >= 4 && (puzzleIdx % 2 === 0);
  const pool = useSplitWord ? SPLIT_WORDS : CLUE_PUZZLES;
  const pick = pool[Math.floor(Math.random() * pool.length)];

  currentPuzzle = { ...pick, isWord: useSplitWord };
  shuffledOpts = shuffle(pick.opts);
  isiUntilEff = withIsi ? now + ISI_MS : 0;
  trialStartAt = withIsi ? now + ISI_MS : now;
}

function submitAnswer(optText, btnRect, now, api) {
  if (now < isiUntilEff) return;
  const rtMs = Math.round(now - trialStartAt);
  if (rtMs < MIN_RT_MS) return;

  const cx = btnRect.x + btnRect.w / 2;
  const cy = btnRect.y + btnRect.h / 2;
  const ok = optText === currentPuzzle.ans;

  if (ok) {
    api.hit({ points: currentPuzzle.isWord ? 3 : 2, x: cx, rtMs, isFusion: true, isCrowded: true });
    api.flash('fusion');
    if (lastCol) spawnPopBurst(pops, cx, cy, lastCol.target, 5);
  } else {
    api.miss({ x: cx, rtMs, isFusion: true, isCrowded: true });
    api.flash('col');
    if (lastCol) spawnPopBurst(pops, cx, cy, lastCol.obstacle, 4);
  }
  buildTrial(now, api, true);
}

export default {
  id: 'reading_rg',
  island: 4,
  mode: 'dichoptic',
  isPlGame: false,
  paceGroup: 'tactical',
  name: 'Czytanie Obuoczne (R/G)',
  tag: 'Fuzja • Czytanie L+P',
  icon: '📚',
  desc: 'Przeczytaj zielony i czerwony fragment obiema oczami naraz i wybierz pasujące hasło!',
  controls: 'tap',
  defaultDurationSec: 60,

  init(api) {
    puzzleIdx = 0;
    pops = [];
    lastCol = null;
    lastDt = 0.016;
    buildTrial(0, api, false);
  },

  onRoundStart(now, api) {
    buildTrial(now, api, false);
  },

  onPointerDown(x, y, now, api) {
    for (let i = 0; i < BTN_RECTS.length; i += 1) {
      const b = BTN_RECTS[i];
      if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
        if (shuffledOpts[i]) submitAnswer(shuffledOpts[i], b, now, api);
        return;
      }
    }
  },

  update(dt, now, api) {
    lastDt = dt;
    if (now >= isiUntilEff && now - trialStartAt >= trialTtlMs) {
      api.miss({ x: CW / 2, isFusion: true, isCrowded: true });
      api.flash('col');
      buildTrial(now, api, true);
    }
  },

  draw(ctx, col, api) {
    lastCol = col;
    const frac = api.now < isiUntilEff ? 1 : clamp(1 - (api.now - trialStartAt) / trialTtlMs, 0, 1, 0);

    // Ramka czytelnicza obuoczna
    drawRoundedRect(ctx, 56, 60, CW - 112, 206, 18, col.bg, col.anchorStrong, 3);
    drawMonoTimerRing(ctx, CW / 2, 278, 9, frac, col.anchorStrong, 3);

    if (api.now < isiUntilEff || !currentPuzzle) {
      drawCircle(ctx, CW / 2, 162, 5, col.anchorStrong, null);
    } else {
      ctx.save();
      try {
        ctx.textBaseline = 'middle';
        if (currentPuzzle.isWord) {
          // Wyraz dzielony na dwie połowy (bez spacji!): Zielona L + Czerwona P tuż obok siebie!
          ctx.font = '900 44px system-ui, -apple-system, sans-serif';
          const wL = ctx.measureText(currentPuzzle.left).width;
          const wR = ctx.measureText(currentPuzzle.right).width;
          const totalW = wL + wR;
          const sx = CW / 2 - totalW / 2;

          ctx.textAlign = 'left';
          ctx.fillStyle = col.target;
          ctx.fillText(currentPuzzle.left, sx, 164);
          ctx.fillStyle = col.obstacle;
          ctx.fillText(currentPuzzle.right, sx + wL, 164);

          ctx.textAlign = 'center';
          ctx.fillStyle = col.anchor;
          ctx.font = '700 14px system-ui, sans-serif';
          ctx.fillText('Połącz zielone i czerwone litery w jedno słowo:', CW / 2, 92);
        } else {
          // Dwa wersy wskazówek: góra Zielony (Oko L), dół Czerwony (Oko P)
          ctx.textAlign = 'center';
          ctx.font = '800 30px system-ui, -apple-system, sans-serif';
          ctx.fillStyle = col.target;
          ctx.fillText(currentPuzzle.left, CW / 2, 134);
          ctx.fillStyle = col.obstacle;
          ctx.fillText(currentPuzzle.right, CW / 2, 198);

          ctx.fillStyle = col.anchor;
          ctx.font = '700 14px system-ui, sans-serif';
          ctx.fillText('Przeczytaj obie linijki (zieloną i czerwoną):', CW / 2, 86);
        }
      } finally { ctx.restore(); }
    }

    // 4 duże neutralne przyciski odpowiedzi (widoczne dla obu oczu)
    ctx.save();
    try {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '800 24px system-ui, -apple-system, sans-serif';
      for (let i = 0; i < BTN_RECTS.length; i += 1) {
        const b = BTN_RECTS[i];
        drawRoundedRect(ctx, b.x, b.y, b.w, b.h, 15, col.bg, col.anchorStrong, 2.5);
        ctx.fillStyle = col.anchorStrong;
        ctx.fillText(shuffledOpts[i] || '', b.x + b.w / 2, b.y + b.h / 2 + 1);
      }
    } finally { ctx.restore(); }

    updateDrawPopBursts(ctx, pops, lastDt);
  },

  drawCountdown(ctx, col) {
    drawRoundedRect(ctx, 56, 60, CW - 112, 206, 18, col.bg, col.anchorStrong, 3);
  },

  drawPreview(ctx, col) {
    drawRoundedRect(ctx, 130, 120, 560, 220, 18, col.bg, col.anchorStrong, 3);
    ctx.save();
    try {
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = '900 34px system-ui, sans-serif';
      ctx.fillStyle = col.target; ctx.fillText('Jest CZERWONE', CW / 2, 195);
      ctx.fillStyle = col.obstacle; ctx.fillText('i rośnie w SADZIE', CW / 2, 265);
    } finally { ctx.restore(); }
  }
};