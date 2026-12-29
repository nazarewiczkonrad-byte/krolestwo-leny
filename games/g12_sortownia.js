/**
 * Gra 12: Sortownia Skarbów (Wyspa 2: Sakkady i Wyszukiwanie)
 * Krok 13.8 (v7.2) | Skrzynie skarbów z wieczkiem, szlifowane klejnoty, płynny pop-in i mikro-pop
 *
 * Fuzja Obuoczna:
 * - Kosze boczne (lewy / prawy) pokazują wzór w kanale Oka Prawego (Czerwony)
 * - Aktywny skarb pośrodku jest w kanale Oka Lewego (Zielony) lub jako Skarb Fuzji (+3)
 */

import { clamp } from '../core/storage.js';
import {
  CW,
  CH,
  getTargetRadius,
  getLevelProfile,
  drawRoundedRect,
  drawCircle,
  drawShapeByName,
  drawFacetedCrystal,
  drawFusionTarget,
  drawMonoTimerRing,
  spawnPopBurst,
  updateDrawPopBursts
} from '../core/optics.js';

const SHAPE_PAIRS = Object.freeze([
  ['star', 'square'], ['heart', 'triangle'], ['diamond', 'circle'],
  ['star', 'triangle'], ['heart', 'square']
]);

const LEFT_BIN = Object.freeze({ x: 52, y: 162, w: 164, h: 204 });
const RIGHT_BIN = Object.freeze({ x: CW - 216, y: 162, w: 164, h: 204 });
const CENTER_X = CW / 2;
const CENTER_Y = 264;

let leftShape = 'star';
let rightShape = 'square';
let current = null;
let flying = null;
let pops = [];
let sortedCount = 0;
let swapEvery = 0;
let prevLeftKey = false;
let prevRightKey = false;
let dragStartX = null;
let dragTriggered = false;
let binPulseL = 0;
let binPulseR = 0;
let lastCol = null;
let lastDt = 0.016;

function getItemTtlMs(level) {
  const table = [4900, 4450, 4050, 3700, 3350, 3050, 2800, 2580, 2380, 2200];
  return table[Math.round(clamp(level, 1, 10, 1)) - 1];
}

function pickPair(level) {
  const p = SHAPE_PAIRS[Math.floor(Math.random() * SHAPE_PAIRS.length)];
  if (Math.random() < 0.5) { leftShape = p[0]; rightShape = p[1]; }
  else { leftShape = p[1]; rightShape = p[0]; }
  swapEvery = level <= 3 ? 0 : (level <= 6 ? 8 : 6);
}

function spawnTreasure(now, api) {
  const prof = getLevelProfile(api.level);
  const baseR = getTargetRadius(api.level, api.sizeMult);
  const isFusion = Math.random() < prof.fusionChance;
  const shape = Math.random() < 0.5 ? leftShape : rightShape;
  const ttlMs = getItemTtlMs(api.level) * (isFusion ? 1.1 : 1);
  const r = Math.round(clamp(Math.max(baseR, 34), 32, 46, 38));
  current = { shape, isFusion, spawnedAt: now, ttlMs, r };
}

function drawGlyph(ctx, shape, x, y, r, color, bgCol) {
  if (shape === 'diamond') drawFacetedCrystal(ctx, x, y, r, color, bgCol);
  else drawShapeByName(ctx, shape, x, y, r, color, null);
}

function submitSort(side, now, api) {
  if (!current) return;
  const it = current;
  current = null;

  const expected = it.shape === leftShape ? 'left' : 'right';
  const isCorrect = side === expected;
  const binX = side === 'left' ? (LEFT_BIN.x + LEFT_BIN.w / 2) : (RIGHT_BIN.x + RIGHT_BIN.w / 2);

  if (side === 'left') binPulseL = 0.22; else binPulseR = 0.22;

  flying = { shape: it.shape, isFusion: it.isFusion, x: CENTER_X, y: CENTER_Y, tx: binX, ty: CENTER_Y, r: it.r * 0.85, timer: 0.16 };

  if (isCorrect) {
    const rtMs = Math.round(now - it.spawnedAt);
    api.hit({ points: it.isFusion ? 3 : 1, x: binX, rtMs, isFusion: it.isFusion, isCrowded: true });
    api.flash(it.isFusion ? 'fusion' : 'hit');
    if (lastCol) spawnPopBurst(pops, binX, CENTER_Y - 12, lastCol.target, it.isFusion ? 5 : 4);
  } else {
    api.miss({ x: binX, isFusion: it.isFusion, isCrowded: true });
    api.flash('col');
    if (lastCol) spawnPopBurst(pops, binX, CENTER_Y - 12, lastCol.obstacle, 4);
  }

  sortedCount += 1;
  if (swapEvery > 0 && sortedCount % swapEvery === 0) {
    const tmp = leftShape; leftShape = rightShape; rightShape = tmp;
  }
  spawnTreasure(now, api);
}

function drawTreasureChestBin(ctx, bin, shape, col, arrowText, pulse = 0) {
  const cx = bin.x + bin.w / 2;
  const cy = bin.y + bin.h / 2;
  ctx.save();
  try {
    ctx.translate(cx, cy);
    ctx.scale(1 + pulse * 0.3, 1 - pulse * 0.2);
    // Korpus skrzyni + wieczko (neutralna kotwica obuoczna)
    drawRoundedRect(ctx, -bin.w / 2, -bin.h / 2, bin.w, bin.h, 18, col.bg, col.anchorStrong, 3);
    ctx.strokeStyle = col.anchorSoft; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-bin.w / 2 + 8, -bin.h / 2 + 34); ctx.lineTo(bin.w / 2 - 8, -bin.h / 2 + 34); ctx.stroke();
    drawRoundedRect(ctx, -12, -bin.h / 2 + 26, 24, 16, 4, col.bg, col.anchorStrong, 2);

    // Wzór w kanale Oka Prawego (Czerwony)
    drawGlyph(ctx, shape, 0, 2, 34, col.obstacle, col.bg);

    ctx.fillStyle = col.anchor; ctx.font = '800 26px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(arrowText, 0, bin.h / 2 - 26);
  } finally { ctx.restore(); }
}

export default {
  id: 'sorter',
  island: 2,
  paceGroup: 'saccade',
  name: 'Sortownia Skarbów',
  tag: 'Sakkady • Kierunek',
  icon: '📦',
  desc: 'Przesuwaj zielony skarb do lewego lub prawego kosza według czerwonego wzoru (+3 za Fuzję)!',
  controls: 'x',

  init(api) {
    sortedCount = 0; current = null; flying = null; pops = [];
    prevLeftKey = false; prevRightKey = false; dragStartX = null; dragTriggered = false;
    binPulseL = 0; binPulseR = 0; lastCol = null; lastDt = 0.016;
    pickPair(api.level);
  },

  onRoundStart(now, api) {
    spawnTreasure(now, api);
  },

  onPointerDown(x, _y, now, api) {
    dragStartX = x; dragTriggered = false;
    if (x < CENTER_X - 75) { dragTriggered = true; submitSort('left', now, api); }
    else if (x > CENTER_X + 75) { dragTriggered = true; submitSort('right', now, api); }
  },

  update(dt, now, api) {
    lastDt = dt;
    if (binPulseL > 0) binPulseL = Math.max(0, binPulseL - dt * 1.4);
    if (binPulseR > 0) binPulseR = Math.max(0, binPulseR - dt * 1.4);

    const lk = Boolean(api.input.k.left); const rk = Boolean(api.input.k.right);
    if (lk && !prevLeftKey) submitSort('left', now, api);
    if (rk && !prevRightKey) submitSort('right', now, api);
    prevLeftKey = lk; prevRightKey = rk;

    if (api.input.down && dragStartX !== null && !dragTriggered) {
      const dx = api.input.px - dragStartX;
      if (dx <= -48) { dragTriggered = true; submitSort('left', now, api); }
      else if (dx >= 48) { dragTriggered = true; submitSort('right', now, api); }
    } else if (!api.input.down) { dragStartX = null; dragTriggered = false; }

    if (flying) {
      flying.timer -= dt;
      flying.x += (flying.tx - flying.x) * Math.min(1, dt * 16);
      flying.y += (flying.ty - flying.y) * Math.min(1, dt * 16);
      if (flying.timer <= 0) flying = null;
    }

    if (current && (now - current.spawnedAt >= current.ttlMs)) {
      api.miss({ x: CENTER_X, isFusion: current.isFusion, isCrowded: true });
      api.flash('col');
      spawnTreasure(now, api);
    }
  },

  draw(ctx, col, api) {
    lastCol = col;
    drawTreasureChestBin(ctx, LEFT_BIN, leftShape, col, '←', binPulseL);
    drawTreasureChestBin(ctx, RIGHT_BIN, rightShape, col, '→', binPulseR);

    drawCircle(ctx, CENTER_X, CENTER_Y, 64, col.bg, col.anchorSoft, 2.5);
    drawCircle(ctx, CENTER_X, CENTER_Y, 56, null, col.anchorSoft, 1);

    if (flying) {
      if (flying.isFusion) drawFusionTarget(ctx, flying.x, flying.y, flying.r, col, flying.shape);
      else drawGlyph(ctx, flying.shape, flying.x, flying.y, flying.r, col.target, col.bg);
    }

    if (current) {
      const age = Math.max(0, api.now - current.spawnedAt);
      const popIn = age < 130 ? 0.72 + 0.28 * (age / 130) : 1;
      const frac = clamp(1 - age / current.ttlMs, 0, 1, 0);
      if (current.isFusion) drawFusionTarget(ctx, CENTER_X, CENTER_Y, current.r * popIn, col, current.shape);
      else drawGlyph(ctx, current.shape, CENTER_X, CENTER_Y, current.r * popIn, col.target, col.bg);
      drawMonoTimerRing(ctx, CENTER_X, CENTER_Y, 72, frac, col.target, 4);
    }

    updateDrawPopBursts(ctx, pops, lastDt);
  },

  drawCountdown(ctx, col) {
    drawTreasureChestBin(ctx, LEFT_BIN, leftShape, col, '←', 0);
    drawTreasureChestBin(ctx, RIGHT_BIN, rightShape, col, '→', 0);
    drawCircle(ctx, CENTER_X, CENTER_Y, 64, col.bg, col.anchorSoft, 2.5);
  },

  drawPreview(ctx, col) {
    drawTreasureChestBin(ctx, LEFT_BIN, 'star', col, '←', 0);
    drawTreasureChestBin(ctx, RIGHT_BIN, 'square', col, '→', 0);
    drawGlyph(ctx, 'star', CENTER_X, CENTER_Y, 36, col.target, col.bg);
    drawMonoTimerRing(ctx, CENTER_X, CENTER_Y, 68, 0.72, col.target, 4);
  }
};
