/**
 * Gra 12: Sortownia Skarbów (Wyspa 2: Sakkady i Wyszukiwanie)
 * Krok 5.5 | Prosta, czysta plansza dichoptyczna | 10 Poziomów (komplet Wyspy 2!)
 *
 * Fuzja Obuoczna:
 * - Kosze boczne (lewy / prawy) pokazują wzór kształtu w kanale Oka Prawego (Czerwony)
 * - Aktywny skarb pośrodku jest w kanale Oka Lewego (Zielony) lub jako Skarb Fuzji (+3)
 * - Żeby posortować poprawnie, Oko Lewe i Prawe muszą współpracować jednocześnie!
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
  drawFusionTarget,
  drawMonoTimerRing
} from '../core/optics.js';

const SHAPE_PAIRS = Object.freeze([
  ['star', 'square'],
  ['heart', 'triangle'],
  ['diamond', 'circle'],
  ['star', 'triangle'],
  ['heart', 'square']
]);

const LEFT_BIN = Object.freeze({ x: 52, y: 162, w: 164, h: 204 });
const RIGHT_BIN = Object.freeze({ x: CW - 216, y: 162, w: 164, h: 204 });
const CENTER_X = CW / 2;
const CENTER_Y = 264;

let leftShape = 'star';
let rightShape = 'square';
let current = null;       // { shape, isFusion, spawnedAt, ttlMs, r }
let flying = null;        // { shape, isFusion, x, y, tx, ty, r, timer }
let sortedCount = 0;
let swapEvery = 0;
let prevLeftKey = false;
let prevRightKey = false;
let dragStartX = null;
let dragTriggered = false;

function getItemTtlMs(level) {
  const table = [4900, 4450, 4050, 3700, 3350, 3050, 2800, 2580, 2380, 2200];
  return table[Math.round(clamp(level, 1, 10, 1)) - 1];
}

function pickPair(level) {
  const p = SHAPE_PAIRS[Math.floor(Math.random() * SHAPE_PAIRS.length)];
  if (Math.random() < 0.5) {
    leftShape = p[0];
    rightShape = p[1];
  } else {
    leftShape = p[1];
    rightShape = p[0];
  }
  swapEvery = level <= 3 ? 0 : (level <= 6 ? 8 : 6);
}

function spawnTreasure(now, api) {
  const prof = getLevelProfile(api.level);
  const baseR = getTargetRadius(api.level, api.sizeMult);
  const isFusion = Math.random() < prof.fusionChance;
  const shape = Math.random() < 0.5 ? leftShape : rightShape;
  const ttlMs = getItemTtlMs(api.level) * (isFusion ? 1.1 : 1);
  // Duży, czytelny symbol pod V=0,4
  const r = Math.round(clamp(Math.max(baseR, 34), 32, 46, 38));

  current = { shape, isFusion, spawnedAt: now, ttlMs, r };
}

function submitSort(side, now, api) {
  if (!current) return;
  const it = current;
  current = null;

  const expected = it.shape === leftShape ? 'left' : 'right';
  const isCorrect = side === expected;
  const binX = side === 'left' ? (LEFT_BIN.x + LEFT_BIN.w / 2) : (RIGHT_BIN.x + RIGHT_BIN.w / 2);

  flying = {
    shape: it.shape,
    isFusion: it.isFusion,
    x: CENTER_X,
    y: CENTER_Y,
    tx: binX,
    ty: CENTER_Y,
    r: it.r * 0.85,
    timer: 0.16
  };

  if (isCorrect) {
    const rtMs = Math.round(now - it.spawnedAt);
    api.hit({
      points: it.isFusion ? 3 : 1,
      x: binX,
      rtMs,
      isFusion: it.isFusion,
      isCrowded: true
    });
    api.flash(it.isFusion ? 'fusion' : 'hit');
  } else {
    api.miss({
      x: binX,
      isFusion: it.isFusion,
      isCrowded: true
    });
    api.flash('col');
  }

  sortedCount += 1;
  if (swapEvery > 0 && sortedCount % swapEvery === 0) {
    // Zamiana koszy miejscami na wyższych poziomach wymusza stałą uwagę obu oczu!
    const tmp = leftShape;
    leftShape = rightShape;
    rightShape = tmp;
  }

  spawnTreasure(now, api);
}

function drawBin(ctx, bin, shape, col, arrowText) {
  drawRoundedRect(ctx, bin.x, bin.y, bin.w, bin.h, 18, col.bg, col.anchorStrong, 3);
  // Wzór kształtu w kanale Oka Prawego (Czerwony)
  drawShapeByName(ctx, shape, bin.x + bin.w / 2, bin.y + bin.h / 2 - 12, 34, col.obstacle, null);

  ctx.save();
  try {
    ctx.fillStyle = col.anchor;
    ctx.font = '800 26px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(arrowText, bin.x + bin.w / 2, bin.y + bin.h - 28);
  } finally {
    ctx.restore();
  }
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
    sortedCount = 0;
    current = null;
    flying = null;
    prevLeftKey = false;
    prevRightKey = false;
    dragStartX = null;
    dragTriggered = false;
    pickPair(api.level);
  },

  onRoundStart(now, api) {
    spawnTreasure(now, api);
  },

  onPointerDown(x, _y, now, api) {
    dragStartX = x;
    dragTriggered = false;
    // Kliknięcie/tapnięcie bezpośrednio po lewej lub prawej stronie natychmiast sortuje!
    if (x < CENTER_X - 75) {
      dragTriggered = true;
      submitSort('left', now, api);
    } else if (x > CENTER_X + 75) {
      dragTriggered = true;
      submitSort('right', now, api);
    }
  },

  update(dt, now, api) {
    // Klawisze ← / A lub → / D (zbocze narastające)
    const lk = Boolean(api.input.k.left);
    const rk = Boolean(api.input.k.right);
    if (lk && !prevLeftKey) submitSort('left', now, api);
    if (rk && !prevRightKey) submitSort('right', now, api);
    prevLeftKey = lk;
    prevRightKey = rk;

    // Obsługa szybkiego przeciągnięcia palcem / myszą ze środka w bok
    if (api.input.down && dragStartX !== null && !dragTriggered) {
      const dx = api.input.px - dragStartX;
      if (dx <= -48) {
        dragTriggered = true;
        submitSort('left', now, api);
      } else if (dx >= 48) {
        dragTriggered = true;
        submitSort('right', now, api);
      }
    } else if (!api.input.down) {
      dragStartX = null;
      dragTriggered = false;
    }

    // Animacja lotu posortowanego elementu
    if (flying) {
      flying.timer -= dt;
      flying.x += (flying.tx - flying.x) * Math.min(1, dt * 16);
      flying.y += (flying.ty - flying.y) * Math.min(1, dt * 16);
      if (flying.timer <= 0) flying = null;
    }

    // Upływ czasu na bieżący skarb
    if (current && (now - current.spawnedAt >= current.ttlMs)) {
      api.miss({ x: CENTER_X, isFusion: current.isFusion, isCrowded: true });
      api.flash('col');
      spawnTreasure(now, api);
    }
  },

  draw(ctx, col, api) {
    drawBin(ctx, LEFT_BIN, leftShape, col, '←');
    drawBin(ctx, RIGHT_BIN, rightShape, col, '→');

    // Neutralny okrąg stanowiska pośrodku (kotwica fuzji obuocznej)
    drawCircle(ctx, CENTER_X, CENTER_Y, 64, col.bg, col.anchorSoft, 2.5);

    if (flying) {
      if (flying.isFusion) {
        drawFusionTarget(ctx, flying.x, flying.y, flying.r, col, flying.shape);
      } else {
        drawShapeByName(ctx, flying.shape, flying.x, flying.y, flying.r, col.target, null);
      }
    }

    if (current) {
      const frac = clamp(1 - (api.now - current.spawnedAt) / current.ttlMs, 0, 1, 0);
      if (current.isFusion) {
        drawFusionTarget(ctx, CENTER_X, CENTER_Y, current.r, col, current.shape);
      } else {
        drawShapeByName(ctx, current.shape, CENTER_X, CENTER_Y, current.r, col.target, null);
      }
      // Monochromatyczny pierścień odliczania czasu w kanale Oka Lewego
      drawMonoTimerRing(ctx, CENTER_X, CENTER_Y, 72, frac, col.target, 4);
    }
  },

  drawCountdown(ctx, col) {
    drawBin(ctx, LEFT_BIN, leftShape, col, '←');
    drawBin(ctx, RIGHT_BIN, rightShape, col, '→');
    drawCircle(ctx, CENTER_X, CENTER_Y, 64, col.bg, col.anchorSoft, 2.5);
  },

  drawPreview(ctx, col) {
    drawBin(ctx, LEFT_BIN, 'star', col, '←');
    drawBin(ctx, RIGHT_BIN, 'square', col, '→');
    drawShapeByName(ctx, 'star', CENTER_X, CENTER_Y, 36, col.target, null);
    drawMonoTimerRing(ctx, CENTER_X, CENTER_Y, 68, 0.72, col.target, 4);
  }
};
