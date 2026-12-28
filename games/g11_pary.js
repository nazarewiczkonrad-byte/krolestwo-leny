/**
 * Gra 11: Szybkie Pary — Dobble (Wyspa 2: Sakkady i Wyszukiwanie)
 * Krok 5.4 | Prosta, czysta plansza dichoptyczna | 10 Poziomów (4–6 kształtów na karcie!)
 *
 * Fuzja Obuoczna:
 * - Lewa karta = symbole w kanale Oka Lewego (Zielony)
 * - Prawa karta = symbole w kanale Oka Prawego (Czerwony)
 * - Dokładnie 1 wspólny kształt łączy obie karty — kliknij go na dowolnej karcie (+3 pkt)!
 */

import { clamp } from '../core/storage.js';
import {
  CW,
  CH,
  drawRoundedRect,
  drawCircle,
  drawShapeByName,
  drawMonoTimerRing,
  drawCrosshair
} from '../core/optics.js';

const SHAPES_ALL = Object.freeze([
  'star', 'heart', 'square', 'triangle', 'diamond', 'circle',
  'plus', 'ring', 'moon', 'arrow', 'equals'
]);

const LEFT_CX = 225;
const RIGHT_CX = 595;
const CARD_CY = 272;
const CARD_R = 160;

let leftCard = [];
let rightCard = [];
let sharedShape = 'star';
let pairSpawnedAt = 0;
let pairTtlMs = 12000;
let wrongCooldownUntil = 0;
let symbolsPerCard = 4;

function getPairConfig(level) {
  const ttlTable = [14000, 12800, 11800, 10800, 9900, 9100, 8400, 7800, 7200, 6600];
  const ttlMs = ttlTable[Math.round(clamp(level, 1, 10, 1)) - 1];
  // Zgodnie z planem v3.1: max 4–6 dużych kształtów pod V=0,4!
  if (level <= 2) return { count: 4, ttlMs, glyphR: 32 };
  if (level <= 5) return { count: 5, ttlMs, glyphR: 28 };
  return { count: 6, ttlMs, glyphR: 25 };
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

function buildCardPositions(cx, cy, count, baseAngle) {
  const out = [];
  if (count === 4) {
    const dist = 76;
    for (let i = 0; i < 4; i += 1) {
      const a = baseAngle + i * (Math.PI / 2);
      out.push({ x: cx + Math.cos(a) * dist, y: cy + Math.sin(a) * dist });
    }
    return out;
  }
  if (count === 5) {
    const dist = 88;
    for (let i = 0; i < 5; i += 1) {
      const a = baseAngle + i * ((Math.PI * 2) / 5);
      out.push({ x: cx + Math.cos(a) * dist, y: cy + Math.sin(a) * dist });
    }
    return out;
  }
  // 6 symboli: 1 w środku + 5 w równym pierścieniu (zero nakładania!)
  out.push({ x: cx, y: cy });
  const dist = 96;
  for (let i = 0; i < 5; i += 1) {
    const a = baseAngle + i * ((Math.PI * 2) / 5);
    out.push({ x: cx + Math.cos(a) * dist, y: cy + Math.sin(a) * dist });
  }
  return out;
}

function drawSymbol(ctx, shape, x, y, r, color) {
  if (shape === 'plus') {
    const thick = Math.max(8, Math.round(r * 0.52));
    const len = Math.round(r * 1.7);
    drawRoundedRect(ctx, x - len / 2, y - thick / 2, len, thick, 4, color, null);
    drawRoundedRect(ctx, x - thick / 2, y - len / 2, thick, len, 4, color, null);
    return;
  }
  if (shape === 'ring') {
    drawCircle(ctx, x, y, r * 0.80, null, color, Math.max(7, Math.round(r * 0.36)));
    return;
  }
  if (shape === 'moon') {
    ctx.save();
    try {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, r * 0.88, 0.35 * Math.PI, 1.65 * Math.PI, false);
      ctx.arc(x + r * 0.42, y, r * 0.72, 1.55 * Math.PI, 0.45 * Math.PI, true);
      ctx.closePath();
      ctx.fill();
    } finally {
      ctx.restore();
    }
    return;
  }
  if (shape === 'arrow') {
    ctx.save();
    try {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(x, y - r * 0.95);
      ctx.lineTo(x + r * 0.88, y - r * 0.02);
      ctx.lineTo(x + r * 0.34, y - r * 0.02);
      ctx.lineTo(x + r * 0.34, y + r * 0.92);
      ctx.lineTo(x - r * 0.34, y + r * 0.92);
      ctx.lineTo(x - r * 0.34, y - r * 0.02);
      ctx.lineTo(x - r * 0.88, y - r * 0.02);
      ctx.closePath();
      ctx.fill();
    } finally {
      ctx.restore();
    }
    return;
  }
  if (shape === 'equals') {
    const bw = Math.round(r * 1.56);
    const bh = Math.max(7, Math.round(r * 0.42));
    drawRoundedRect(ctx, x - bw / 2, y - r * 0.48, bw, bh, 4, color, null);
    drawRoundedRect(ctx, x - bw / 2, y + r * 0.08, bw, bh, 4, color, null);
    return;
  }
  drawShapeByName(ctx, shape, x, y, r, color, null);
}

function dealPair(now, api) {
  const cfg = getPairConfig(api.level);
  symbolsPerCard = cfg.count;
  pairTtlMs = cfg.ttlMs;
  pairSpawnedAt = now;
  wrongCooldownUntil = 0;

  const pool = shuffle([...SHAPES_ALL]);
  sharedShape = pool[0];
  const leftExtras = pool.slice(1, cfg.count);
  const rightExtras = pool.slice(cfg.count, cfg.count * 2 - 1);

  const leftShapes = shuffle([sharedShape, ...leftExtras]);
  const rightShapes = shuffle([sharedShape, ...rightExtras]);

  const baseAngleL = api.level >= 7 ? Math.random() * Math.PI * 2 : -Math.PI / 4;
  const baseAngleR = api.level >= 7 ? Math.random() * Math.PI * 2 : -Math.PI / 6;
  const posL = buildCardPositions(LEFT_CX, CARD_CY, cfg.count, baseAngleL);
  const posR = buildCardPositions(RIGHT_CX, CARD_CY, cfg.count, baseAngleR);

  const rScaled = Math.round(clamp(cfg.glyphR * clamp(api.sizeMult, 0.88, 1.18, 1), 22, 36, cfg.glyphR));

  leftCard = leftShapes.map((shape, idx) => ({
    shape,
    x: posL[idx].x,
    y: posL[idx].y,
    r: api.level >= 8 ? Math.max(20, rScaled + (idx % 2 === 0 ? 2 : -2)) : rScaled
  }));

  rightCard = rightShapes.map((shape, idx) => ({
    shape,
    x: posR[idx].x,
    y: posR[idx].y,
    r: api.level >= 8 ? Math.max(20, rScaled + (idx % 2 === 0 ? -2 : 2)) : rScaled
  }));
}

export default {
  id: 'pairs',
  island: 2,
  paceGroup: 'saccade',
  name: 'Szybkie Pary (Dobble)',
  tag: 'Fuzja • 2 Karty',
  icon: '🎴',
  desc: 'Znajdź 1 wspólny kształt na karcie Oka Lewego (Zielona) i Oka Prawego (Czerwona) — +3 pkt!',
  controls: 'tap',
  defaultDurationSec: 60,

  init(api) {
    dealPair(0, api);
  },

  onRoundStart(now, api) {
    dealPair(now, api);
  },

  update(_dt, now, api) {
    if (now - pairSpawnedAt >= pairTtlMs) {
      api.miss({ x: CW / 2, isFusion: true, isCrowded: symbolsPerCard >= 5 });
      api.flash('col');
      dealPair(now, api);
    }
  },

  onPointerDown(x, y, now, api) {
    if (now < wrongCooldownUntil) return;

    const allItems = [
      ...leftCard.map((it) => ({ ...it, side: 'left' })),
      ...rightCard.map((it) => ({ ...it, side: 'right' }))
    ];

    let picked = null;
    let bestDist = Infinity;
    for (let i = 0; i < allItems.length; i += 1) {
      const it = allItems[i];
      const d = Math.hypot(x - it.x, y - it.y);
      if (d <= it.r + 14 && d < bestDist) {
        bestDist = d;
        picked = it;
      }
    }
    if (!picked) return;

    if (picked.shape === sharedShape) {
      const rtMs = Math.round(now - pairSpawnedAt);
      api.hit({
        points: 3,
        x: picked.x,
        rtMs,
        isFusion: true,
        isCrowded: symbolsPerCard >= 5
      });
      api.flash('fusion');
      dealPair(now, api);
    } else {
      wrongCooldownUntil = now + 260;
      api.miss({ x: picked.x, isCrowded: symbolsPerCard >= 5 });
      api.flash('col');
    }
  },

  draw(ctx, col, api) {
    const frac = clamp(1 - (api.now - pairSpawnedAt) / pairTtlMs, 0, 1, 0);

    // Dwie neutralne okrągłe karty jako silna kotwica fuzji obuocznej
    drawCircle(ctx, LEFT_CX, CARD_CY, CARD_R, col.bg, col.anchorStrong, 3.5);
    drawCircle(ctx, RIGHT_CX, CARD_CY, CARD_R, col.bg, col.anchorStrong, 3.5);

    // Mostek / znacznik fuzji pośrodku z monochromatycznym pierścieniem czasu Oka L
    drawCircle(ctx, CW / 2, CARD_CY, 16, col.bg, col.anchorSoft, 2);
    drawMonoTimerRing(ctx, CW / 2, CARD_CY, 22, frac, col.target, 3.5);

    // Lewa karta = Oko Lewe (Zielony)
    for (let i = 0; i < leftCard.length; i += 1) {
      const it = leftCard[i];
      drawSymbol(ctx, it.shape, it.x, it.y, it.r, col.target);
    }

    // Prawa karta = Oko Prawe (Czerwony)
    for (let i = 0; i < rightCard.length; i += 1) {
      const it = rightCard[i];
      drawSymbol(ctx, it.shape, it.x, it.y, it.r, col.obstacle);
    }

    if (api.input.mode !== 'touch') {
      drawCrosshair(ctx, api.input.px, api.input.py, 15, col);
    }
  },

  drawCountdown(ctx, col, api) {
    drawCircle(ctx, LEFT_CX, CARD_CY, CARD_R, col.bg, col.anchorStrong, 3.5);
    drawCircle(ctx, RIGHT_CX, CARD_CY, CARD_R, col.bg, col.anchorStrong, 3.5);
    if (api.input.mode !== 'touch') {
      drawCrosshair(ctx, api.input.px, api.input.py, 15, col);
    }
  },

  drawPreview(ctx, col) {
    drawCircle(ctx, 250, 265, 130, col.bg, col.anchorStrong, 3);
    drawCircle(ctx, 570, 265, 130, col.bg, col.anchorStrong, 3);
    drawSymbol(ctx, 'star', 210, 225, 28, col.target);
    drawSymbol(ctx, 'heart', 290, 305, 28, col.target);
    drawSymbol(ctx, 'star', 530, 305, 28, col.obstacle);
    drawSymbol(ctx, 'triangle', 610, 225, 28, col.obstacle);
  }
};
