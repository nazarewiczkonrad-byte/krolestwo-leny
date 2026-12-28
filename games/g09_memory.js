/**
 * Gra 09: Memory Dichoptyczne (Wyspa 2: Sakkady i Wyszukiwanie)
 * Krok 5.3a | Prosta, czysta plansza dichoptyczna | 10 Poziomów (pary L + P!)
 *
 * Jak działa fuzja w Memory:
 * - Każda para składa się z 1 karty z symbolem Oka Lewego (Zielony)
 *   oraz 1 karty z tym samym symbolem Oka Prawego (Czerwony)!
 * - Ramki zakrytych i odkrytych kart są neutralną kotwicą obuoczną.
 */

import { clamp } from '../core/storage.js';
import {
  CW,
  CH,
  drawRoundedRect,
  drawShapeByName,
  drawCircle,
  drawCrosshair
} from '../core/optics.js';

const SHAPES_POOL = Object.freeze(['star', 'heart', 'square', 'triangle', 'diamond', 'circle', 'plus', 'ring']);

let cards = [];
let firstPick = -1;
let secondPick = -1;
let mismatchUntil = 0;
let peekUntil = 0;
let refillAt = 0;
let firstFlipAt = 0;
let boardCols = 3;
let boardRows = 2;

function getBoardConfig(level) {
  if (level <= 2) return { cols: 3, rows: 2, peekMs: 1800 };
  if (level <= 4) return { cols: 4, rows: 2, peekMs: 1500 };
  if (level <= 6) return { cols: 4, rows: 3, peekMs: 1200 };
  if (level <= 8) return { cols: 4, rows: 3, peekMs: 750 };
  return { cols: 4, rows: 4, peekMs: 850 };
}

function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

function drawSymbol(ctx, shape, x, y, r, color) {
  if (shape === 'plus') {
    const thick = Math.max(8, Math.round(r * 0.54));
    const len = Math.round(r * 1.72);
    drawRoundedRect(ctx, x - len / 2, y - thick / 2, len, thick, 4, color, null);
    drawRoundedRect(ctx, x - thick / 2, y - len / 2, thick, len, 4, color, null);
    return;
  }
  if (shape === 'ring') {
    drawCircle(ctx, x, y, r * 0.82, null, color, Math.max(7, Math.round(r * 0.36)));
    return;
  }
  drawShapeByName(ctx, shape, x, y, r, color, null);
}

function dealBoard(now, api) {
  const cfg = getBoardConfig(api.level);
  boardCols = cfg.cols;
  boardRows = cfg.rows;
  const pairCount = (boardCols * boardRows) / 2;

  const pickedShapes = shuffle([...SHAPES_POOL]).slice(0, pairCount);
  const deck = [];
  for (let i = 0; i < pickedShapes.length; i += 1) {
    // Jedna karta pary w kanale Oka Lewego, druga w kanale Oka Prawego!
    deck.push({ shape: pickedShapes[i], channel: 'left' });
    deck.push({ shape: pickedShapes[i], channel: 'right' });
  }
  shuffle(deck);

  const padX = boardCols === 3 ? 110 : 72;
  const topY = 50;
  const botY = CH - 24;
  const gap = boardRows === 4 ? 12 : 16;

  const cardW = Math.floor((CW - padX * 2 - gap * (boardCols - 1)) / boardCols);
  const cardH = Math.floor((botY - topY - gap * (boardRows - 1)) / boardRows);
  const side = Math.min(cardW, Math.round(cardH * 1.15));
  const finalW = Math.min(side, cardW);
  const finalH = Math.min(cardH, Math.round(side * 0.96));

  const totalW = boardCols * finalW + (boardCols - 1) * gap;
  const totalH = boardRows * finalH + (boardRows - 1) * gap;
  const startX = Math.floor((CW - totalW) / 2);
  const startY = Math.floor(topY + ((botY - topY) - totalH) / 2);

  cards = deck.map((d, idx) => {
    const c = idx % boardCols;
    const r = Math.floor(idx / boardCols);
    return {
      x: startX + c * (finalW + gap),
      y: startY + r * (finalH + gap),
      w: finalW,
      h: finalH,
      shape: d.shape,
      channel: d.channel,
      flipped: false,
      matched: false
    };
  });

  firstPick = -1;
  secondPick = -1;
  mismatchUntil = 0;
  refillAt = 0;
  firstFlipAt = 0;
  peekUntil = now > 0 ? now + cfg.peekMs : cfg.peekMs;
}

function closeMismatchedPair() {
  if (firstPick >= 0 && cards[firstPick]) cards[firstPick].flipped = false;
  if (secondPick >= 0 && cards[secondPick]) cards[secondPick].flipped = false;
  firstPick = -1;
  secondPick = -1;
  mismatchUntil = 0;
}

function drawCard(ctx, card, col, showFace) {
  const cx = card.x + card.w / 2;
  const cy = card.y + card.h / 2;

  if (card.matched) {
    // Subtelny pusty kontur dopasowanego pola (niskie zagęszczenie dla V=0,4)
    drawRoundedRect(ctx, card.x + 4, card.y + 4, card.w - 8, card.h - 8, 12, null, col.anchorSoft, 1.5);
    return;
  }

  if (!showFace) {
    // Neutralny rewers karty (kotwica fuzji widoczna dla OBU oczu)
    drawRoundedRect(ctx, card.x, card.y, card.w, card.h, 12, col.bg, col.anchorStrong, 2.5);
    drawCircle(ctx, cx, cy, Math.max(8, Math.min(card.w, card.h) * 0.14), col.anchorSoft, null);
    return;
  }

  // Odkryta karta: neutralna ramka + duży symbol przypisany do Oka L lub Oka P!
  const symColor = card.channel === 'left' ? col.target : col.obstacle;
  const symR = Math.max(18, Math.round(Math.min(card.w, card.h) * 0.31));
  drawRoundedRect(ctx, card.x, card.y, card.w, card.h, 12, col.bg, col.anchorStrong, 3);
  drawSymbol(ctx, card.shape, cx, cy, symR, symColor);
}

export default {
  id: 'memory',
  island: 2,
  paceGroup: 'saccade',
  name: 'Memory Dichoptyczne',
  tag: 'Pamięć • Fuzja',
  icon: '🃏',
  desc: 'Łącz w pary duże symbole — jedną kartę widzi Oko Lewe, a drugą Oko Prawe (+2 pkt)!',
  controls: 'tap',
  defaultDurationSec: 60,

  init(api) {
    dealBoard(0, api);
  },

  onRoundStart(now, api) {
    dealBoard(now, api);
  },

  update(_dt, now, api) {
    if (mismatchUntil > 0 && now >= mismatchUntil) {
      closeMismatchedPair();
    }
    if (refillAt > 0 && now >= refillAt) {
      dealBoard(now, api);
    }
  },

  onPointerDown(x, y, now, api) {
    if (refillAt > 0) return;

    // Jeśli trwa podgląd startowy, kliknięcie od razu go kończy i odkrywa wybraną kartę
    if (peekUntil > now) {
      peekUntil = 0;
    }

    // Jeśli poprzednia para się nie zgadzała, zamknij ją od razu przy następnym ruchu
    if (mismatchUntil > 0) {
      closeMismatchedPair();
    }

    let picked = -1;
    for (let i = 0; i < cards.length; i += 1) {
      const c = cards[i];
      if (c.matched || c.flipped) continue;
      if (x >= c.x && x <= c.x + c.w && y >= c.y && y <= c.y + c.h) {
        picked = i;
        break;
      }
    }
    if (picked < 0) return;

    cards[picked].flipped = true;

    if (firstPick < 0) {
      firstPick = picked;
      firstFlipAt = now;
      return;
    }

    secondPick = picked;
    const c1 = cards[firstPick];
    const c2 = cards[secondPick];

    if (c1.shape === c2.shape) {
      c1.matched = true;
      c2.matched = true;
      const rtMs = firstFlipAt > 0 ? Math.round(now - firstFlipAt) : null;
      // Każde dopasowanie pary L+P bezpośrednio trenuje fuzję obuoczną!
      api.hit({
        points: 2,
        x: c2.x + c2.w / 2,
        rtMs,
        isFusion: true,
        isCrowded: boardRows >= 3
      });
      api.flash('fusion');
      firstPick = -1;
      secondPick = -1;

      if (cards.every((c) => c.matched)) {
        refillAt = now + 450;
      }
    } else {
      api.miss({ x: c2.x + c2.w / 2, isCrowded: boardRows >= 3 });
      api.flash('col');
      mismatchUntil = now + 780;
    }
  },

  draw(ctx, col, api) {
    const isPeeking = api.now < peekUntil;
    for (let i = 0; i < cards.length; i += 1) {
      const c = cards[i];
      drawCard(ctx, c, col, isPeeking || c.flipped);
    }

    if (api.input.mode !== 'touch') {
      drawCrosshair(ctx, api.input.px, api.input.py, 15, col);
    }
  },

  drawCountdown(ctx, col, api) {
    for (let i = 0; i < cards.length; i += 1) {
      drawCard(ctx, cards[i], col, false);
    }
    if (api.input.mode !== 'touch') {
      drawCrosshair(ctx, api.input.px, api.input.py, 15, col);
    }
  },

  drawPreview(ctx, col) {
    const c1 = { x: 250, y: 190, w: 120, h: 140, shape: 'heart', channel: 'left', matched: false };
    const c2 = { x: 450, y: 190, w: 120, h: 140, shape: 'heart', channel: 'right', matched: false };
    drawCard(ctx, c1, col, true);
    drawCard(ctx, c2, col, true);
  }
};
