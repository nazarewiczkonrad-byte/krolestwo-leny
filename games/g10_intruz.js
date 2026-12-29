/**
 * Gra 10: Znajdź Intruza — Crowding (Wyspa 2: Sakkady i Wyszukiwanie)
 * Krok 13.7 (v7.2) | Płynne pojawianie kształtów, szlifowane klejnoty, mikro-pop po trafieniu
 *
 * Oko Lewe (Zielony): 1 odmienny kształt-intruz (+1) oraz część dystraktorów
 * Oko Prawe (Czerwony): gęste dystraktory crowdingu (nie klikać!)
 * Fuzja Obuoczna: dwukolorowy Intruz Fuzji (+3) + neutralny celownik na PC
 */

import { clamp } from '../core/storage.js';
import {
  CW,
  CH,
  getTargetRadius,
  getLevelProfile,
  drawRoundedRect,
  drawShapeByName,
  drawCircle,
  drawFacetedCrystal,
  drawFusionTarget,
  drawMonoTimerRing,
  drawCrosshair,
  spawnPopBurst,
  updateDrawPopBursts
} from '../core/optics.js';

const SHAPE_PAIRS = Object.freeze([
  ['star', 'circle'], ['heart', 'square'], ['triangle', 'circle'], ['diamond', 'square'],
  ['plus', 'ring'], ['star', 'square'], ['triangle', 'diamond'], ['heart', 'circle']
]);

let items = [];
let pops = [];
let cols = 3;
let rows = 2;
let boardSpawnedAt = 0;
let boardTtlMs = 8000;
let boardCount = 0;
let lastCol = null;
let lastDt = 0.016;

function getBoardConfig(level) {
  const tableTtl = [9500, 8600, 7800, 7100, 6500, 5900, 5400, 4950, 4550, 4200];
  const ttlMs = tableTtl[Math.round(clamp(level, 1, 10, 1)) - 1];
  if (level <= 2) return { cols: 3, rows: 2, ttlMs, redRatio: 0.35 };
  if (level <= 4) return { cols: 3, rows: 3, ttlMs, redRatio: 0.42 };
  if (level <= 6) return { cols: 4, rows: 3, ttlMs, redRatio: 0.48 };
  if (level <= 8) return { cols: 4, rows: 3, ttlMs, redRatio: 0.56 };
  return { cols: 5, rows: 3, ttlMs, redRatio: 0.62 };
}

function drawGlyph(ctx, name, x, y, r, color, bgCol) {
  if (name === 'plus') {
    const thick = Math.max(8, Math.round(r * 0.54));
    const len = Math.round(r * 1.72);
    drawRoundedRect(ctx, x - len / 2, y - thick / 2, len, thick, 4, color, null);
    drawRoundedRect(ctx, x - thick / 2, y - len / 2, thick, len, 4, color, null);
    return;
  }
  if (name === 'ring') {
    drawCircle(ctx, x, y, r * 0.80, null, color, Math.max(7, Math.round(r * 0.36)));
    return;
  }
  if (name === 'diamond') {
    drawFacetedCrystal(ctx, x, y, r, color, bgCol);
    return;
  }
  drawShapeByName(ctx, name, x, y, r, color, null);
  if (bgCol && r >= 20 && (name === 'circle' || name === 'square')) {
    drawCircle(ctx, x, y, r * 0.28, null, bgCol, 1.8);
  }
}

function buildBoard(now, api) {
  const cfg = getBoardConfig(api.level);
  const prof = getLevelProfile(api.level);
  cols = cfg.cols; rows = cfg.rows;
  boardTtlMs = cfg.ttlMs; boardSpawnedAt = now; boardCount += 1;

  const pair = SHAPE_PAIRS[Math.floor(Math.random() * SHAPE_PAIRS.length)];
  const intruderShape = Math.random() < 0.5 ? pair[0] : pair[1];
  const distractorShape = intruderShape === pair[0] ? pair[1] : pair[0];
  const total = cols * rows;
  const intruderIdx = Math.floor(Math.random() * total);
  const isFusion = boardCount > 1 && Math.random() < prof.fusionChance;

  const padX = cols === 3 ? 115 : (cols === 4 ? 76 : 52);
  const topY = 58; const botY = CH - 34;
  const cellW = (CW - padX * 2) / cols;
  const cellH = (botY - topY) / rows;
  const baseR = getTargetRadius(api.level, api.sizeMult);
  const glyphR = Math.round(clamp(Math.max(baseR, 26), 24, Math.min(cellW, cellH) * 0.36, 30));

  items = [];
  for (let i = 0; i < total; i += 1) {
    const c = i % cols; const r = Math.floor(i / cols);
    const jitterX = (api.level >= 6 ? (Math.random() - 0.5) * 14 : 0);
    const jitterY = (api.level >= 6 ? (Math.random() - 0.5) * 10 : 0);
    const cx = padX + c * cellW + cellW / 2 + jitterX;
    const cy = topY + r * cellH + cellH / 2 + jitterY;

    if (i === intruderIdx) {
      items.push({ x: cx, y: cy, r: glyphR, shape: intruderShape, isIntruder: true, isFusion, channel: isFusion ? 'fusion' : 'left' });
    } else {
      const isRight = Math.random() < cfg.redRatio;
      items.push({ x: cx, y: cy, r: glyphR, shape: distractorShape, isIntruder: false, isFusion: false, channel: isRight ? 'right' : 'left' });
    }
  }
}

export default {
  id: 'intruder',
  island: 2,
  paceGroup: 'saccade',
  name: 'Znajdź Intruza',
  tag: 'Crowding • Wzrok',
  icon: '🔍',
  desc: 'Wypatrz 1 odmienny gruby kształt wśród gęstych dystraktorów Oka Lewego i Prawego!',
  controls: 'tap',

  init(api) {
    boardCount = 0; pops = []; lastCol = null; lastDt = 0.016;
    buildBoard(0, api);
  },

  onRoundStart(now, api) {
    buildBoard(now, api);
  },

  update(dt, now, api) {
    lastDt = dt;
    if (now - boardSpawnedAt >= boardTtlMs) {
      const target = items.find((it) => it.isIntruder);
      api.miss({ x: target ? target.x : CW / 2, isFusion: Boolean(target?.isFusion), isCrowded: true });
      api.flash('col');
      buildBoard(now, api);
    }
  },

  onPointerDown(x, y, now, api) {
    let hitIdx = -1; let bestDist = Infinity;
    for (let i = 0; i < items.length; i += 1) {
      const it = items[i];
      const d = Math.hypot(x - it.x, y - it.y);
      const hitR = it.isIntruder ? it.r + 14 : it.r + 6;
      if (d <= hitR && d < bestDist) { bestDist = d; hitIdx = i; }
    }
    if (hitIdx < 0) return;

    const picked = items[hitIdx];
    if (picked.isIntruder) {
      const rtMs = Math.round(now - boardSpawnedAt);
      api.hit({ points: picked.isFusion ? 3 : 1, x: picked.x, rtMs, isFusion: picked.isFusion, isCrowded: true });
      api.flash(picked.isFusion ? 'fusion' : 'hit');
      if (lastCol) spawnPopBurst(pops, picked.x, picked.y, lastCol.target, picked.isFusion ? 5 : 4);
      buildBoard(now, api);
      return;
    }

    if (picked.channel === 'right') api.col({ x: picked.x });
    else api.miss({ x: picked.x, isCrowded: true });
    if (lastCol) spawnPopBurst(pops, picked.x, picked.y, picked.channel === 'right' ? lastCol.obstacle : lastCol.target, 3);
    api.flash('col');
  },

  draw(ctx, col, api) {
    lastCol = col;
    const age = Math.max(0, api.now - boardSpawnedAt);
    const popIn = age < 140 ? 0.7 + 0.3 * (age / 140) : 1;
    const frac = clamp(1 - age / boardTtlMs, 0, 1, 0);
    const pulse = 1 + Math.sin(api.now * 0.008) * 0.04;

    drawRoundedRect(ctx, 28, 36, CW - 56, CH - 54, 12, null, col.anchorSoft, 2);
    drawMonoTimerRing(ctx, CW / 2, CH - 18, 8, frac, col.target, 3);

    for (let i = 0; i < items.length; i += 1) {
      const it = items[i];
      if (it.isFusion) {
        const fShape = (it.shape === 'plus' || it.shape === 'ring') ? 'star' : it.shape;
        drawFusionTarget(ctx, it.x, it.y, Math.max(24, it.r) * popIn * pulse, col, fShape);
      } else {
        const fill = it.channel === 'right' ? col.obstacle : col.target;
        drawGlyph(ctx, it.shape, it.x, it.y, it.r * popIn, fill, col.bg);
      }
    }

    updateDrawPopBursts(ctx, pops, lastDt);
    if (api.input.mode !== 'touch') drawCrosshair(ctx, api.input.px, api.input.py, 15, col);
  },

  drawCountdown(ctx, col, api) {
    drawRoundedRect(ctx, 28, 36, CW - 56, CH - 54, 12, null, col.anchorSoft, 2);
    if (api.input.mode !== 'touch') drawCrosshair(ctx, api.input.px, api.input.py, 15, col);
  },

  drawPreview(ctx, col) {
    const pts = [
      [250, 200, 'circle', 'right'], [410, 200, 'circle', 'left'], [570, 200, 'circle', 'right'],
      [250, 320, 'circle', 'left'],  [410, 320, 'star', 'left'],   [570, 320, 'circle', 'left']
    ];
    for (const [x, y, sh, ch] of pts) drawGlyph(ctx, sh, x, y, 28, ch === 'right' ? col.obstacle : col.target, col.bg);
  }
};
