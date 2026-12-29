/**
 * Gra 09: Memory Dichoptyczne (Wyspa 2: Sakkady i Wyszukiwanie)
 * Krok 13.7 (v7.2) | Animacja obrotu kart, zdobione rewersy, szlifowane kryształy, mikro-pop L+P
 *
 * Oko Lewe (Zielony): 1 karta każdej pary
 * Oko Prawe (Czerwony): 2. karta każdej pary
 * Fuzja Obuoczna: neutralne ramki/rewersy kart + dopasowanie L+P (+2 pkt)
 */

import {
  CW,
  CH,
  drawRoundedRect,
  drawShapeByName,
  drawCircle,
  drawStar,
  drawFacetedCrystal,
  drawCrosshair,
  spawnPopBurst,
  updateDrawPopBursts
} from '../core/optics.js';

const SHAPES_POOL = Object.freeze(['star', 'heart', 'square', 'triangle', 'diamond', 'circle', 'plus', 'ring']);

let cards = [];
let pops = [];
let firstPick = -1;
let secondPick = -1;
let mismatchUntil = 0;
let peekUntil = 0;
let refillAt = 0;
let firstFlipAt = 0;
let boardCols = 3;
let boardRows = 2;
let lastCol = null;
let lastDt = 0.016;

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
    const tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp;
  }
  return arr;
}

function drawSymbol(ctx, shape, x, y, r, color, bgCol) {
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
  if (shape === 'diamond') {
    drawFacetedCrystal(ctx, x, y, r, color, bgCol);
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
      x: startX + c * (finalW + gap), y: startY + r * (finalH + gap),
      w: finalW, h: finalH, shape: d.shape, channel: d.channel,
      flipped: false, matched: false, flipAt: -999
    };
  });

  firstPick = -1; secondPick = -1; mismatchUntil = 0; refillAt = 0; firstFlipAt = 0;
  peekUntil = now > 0 ? now + cfg.peekMs : cfg.peekMs;
}

function closeMismatchedPair(now) {
  if (firstPick >= 0 && cards[firstPick]) { cards[firstPick].flipped = false; cards[firstPick].flipAt = now; }
  if (secondPick >= 0 && cards[secondPick]) { cards[secondPick].flipped = false; cards[secondPick].flipAt = now; }
  firstPick = -1; secondPick = -1; mismatchUntil = 0;
}

function drawCard(ctx, card, col, showFace, now = 999) {
  const cx = card.x + card.w / 2;
  const cy = card.y + card.h / 2;

  if (card.matched) {
    drawRoundedRect(ctx, card.x + 4, card.y + 4, card.w - 8, card.h - 8, 12, null, col.anchorSoft, 1.5);
    return;
  }

  const flipAge = Math.max(0, now - (card.flipAt || -999));
  const scaleX = flipAge < 140 ? Math.max(0.18, Math.abs(Math.cos((flipAge / 140) * Math.PI))) : 1;

  ctx.save();
  try {
    ctx.translate(cx, cy);
    ctx.scale(scaleX, 1);
    ctx.translate(-cx, -cy);

    if (!showFace) {
      drawRoundedRect(ctx, card.x, card.y, card.w, card.h, 12, col.bg, col.anchorStrong, 2.5);
      drawRoundedRect(ctx, card.x + 6, card.y + 6, card.w - 12, card.h - 12, 8, null, col.anchorSoft, 1.5);
      drawStar(ctx, cx, cy, Math.max(10, Math.min(card.w, card.h) * 0.18), col.anchorSoft, null);
      return;
    }

    const symColor = card.channel === 'left' ? col.target : col.obstacle;
    const symR = Math.max(18, Math.round(Math.min(card.w, card.h) * 0.31));
    drawRoundedRect(ctx, card.x, card.y, card.w, card.h, 12, col.bg, col.anchorStrong, 3);
    drawSymbol(ctx, card.shape, cx, cy, symR, symColor, col.bg);
  } finally { ctx.restore(); }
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
    pops = []; lastCol = null; lastDt = 0.016;
    dealBoard(0, api);
  },

  onRoundStart(now, api) {
    dealBoard(now, api);
  },

  update(dt, now, api) {
    lastDt = dt;
    if (mismatchUntil > 0 && now >= mismatchUntil) closeMismatchedPair(now);
    if (refillAt > 0 && now >= refillAt) dealBoard(now, api);
  },

  onPointerDown(x, y, now, api) {
    if (refillAt > 0) return;
    if (peekUntil > now) peekUntil = 0;
    if (mismatchUntil > 0) closeMismatchedPair(now);

    let picked = -1;
    for (let i = 0; i < cards.length; i += 1) {
      const c = cards[i];
      if (c.matched || c.flipped) continue;
      if (x >= c.x && x <= c.x + c.w && y >= c.y && y <= c.y + c.h) { picked = i; break; }
    }
    if (picked < 0) return;

    cards[picked].flipped = true;
    cards[picked].flipAt = now;

    if (firstPick < 0) { firstPick = picked; firstFlipAt = now; return; }

    secondPick = picked;
    const c1 = cards[firstPick];
    const c2 = cards[secondPick];

    if (c1.shape === c2.shape) {
      c1.matched = true; c2.matched = true;
      const rtMs = firstFlipAt > 0 ? Math.round(now - firstFlipAt) : null;
      api.hit({ points: 2, x: c2.x + c2.w / 2, rtMs, isFusion: true, isCrowded: boardRows >= 3 });
      api.flash('fusion');
      if (lastCol) {
        spawnPopBurst(pops, c1.x + c1.w / 2, c1.y + c1.h / 2, c1.channel === 'left' ? lastCol.target : lastCol.obstacle, 4);
        spawnPopBurst(pops, c2.x + c2.w / 2, c2.y + c2.h / 2, c2.channel === 'left' ? lastCol.target : lastCol.obstacle, 4);
      }
      firstPick = -1; secondPick = -1;
      if (cards.every((c) => c.matched)) refillAt = now + 450;
    } else {
      api.miss({ x: c2.x + c2.w / 2, isCrowded: boardRows >= 3 });
      api.flash('col');
      mismatchUntil = now + 780;
    }
  },

  draw(ctx, col, api) {
    lastCol = col;
    const isPeeking = api.now < peekUntil;
    for (let i = 0; i < cards.length; i += 1) {
      const c = cards[i];
      drawCard(ctx, c, col, isPeeking || c.flipped, api.now);
    }
    updateDrawPopBursts(ctx, pops, lastDt);
    if (api.input.mode !== 'touch') drawCrosshair(ctx, api.input.px, api.input.py, 15, col);
  },

  drawCountdown(ctx, col, api) {
    for (let i = 0; i < cards.length; i += 1) drawCard(ctx, cards[i], col, false, 999);
    if (api.input.mode !== 'touch') drawCrosshair(ctx, api.input.px, api.input.py, 15, col);
  },

  drawPreview(ctx, col) {
    drawCard(ctx, { x: 250, y: 190, w: 120, h: 140, shape: 'heart', channel: 'left', matched: false }, col, true, 999);
    drawCard(ctx, { x: 450, y: 190, w: 120, h: 140, shape: 'heart', channel: 'right', matched: false }, col, true, 999);
  }
};
