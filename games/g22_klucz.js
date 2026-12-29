/**
 * Gra 22: Klucz i Zamek (Wyspa 4: Fuzja Obuoczna i Logika)
 * Krok 13.10 (v7.2) | Zdobiony klucz ze śladem ruchu, szlifowane kryształy, kłódki i mikro-pop
 *
 * Fuzja Obuoczna:
 * - Zielony klucz (Oko Lewe) ma określony kształt główki (gwiazdka, serce, kwadrat itd.)
 * - Czerwone zamki (Oko Prawe) mają otwory w różnych kształtach — dopasuj właściwy (+2 pkt)!
 */

import { clamp } from '../core/storage.js';
import {
  CW,
  CH,
  drawRoundedRect,
  drawCircle,
  drawShapeByName,
  drawFacetedCrystal,
  drawMonoTimerRing,
  drawStripedObstacle,
  drawChannelTrail,
  spawnPopBurst,
  updateDrawPopBursts
} from '../core/optics.js';

const SHAPES = Object.freeze(['star', 'heart', 'square', 'triangle', 'diamond', 'circle']);
const KEY_START_X = 148;
const KEY_START_Y = CH / 2;

let key = { x: KEY_START_X, y: KEY_START_Y, r: 30, shape: 'star', trail: [] };
let locks = [];
let pops = [];
let barrier = null;
let dragging = false;
let roundSpawnedAt = 0;
let roundTtlMs = 10000;
let invulnUntil = 0;
let lastCol = null;
let lastDt = 0.016;

function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp;
  }
  return arr;
}

function getRoundTtlMs(level) {
  const table = [11500, 10600, 9800, 9100, 8500, 7900, 7400, 6900, 6400, 6000];
  return table[Math.round(clamp(level, 1, 10, 1)) - 1];
}

function buildPuzzle(now, api) {
  const lvl = api.level;
  const lockCount = lvl <= 3 ? 3 : 4;
  const chosenShapes = shuffle([...SHAPES]).slice(0, lockCount);
  const targetShape = chosenShapes[Math.floor(Math.random() * chosenShapes.length)];

  key = {
    x: KEY_START_X, y: KEY_START_Y,
    r: Math.round(clamp(30 * clamp(api.sizeMult, 0.85, 1.25, 1), 24, 36, 30)),
    shape: targetShape, trail: []
  };

  const lockSize = lockCount === 3 ? 96 : 86;
  const gap = lockCount === 3 ? 36 : 20;
  const startY = Math.floor((CH - (lockCount * lockSize + (lockCount - 1) * gap)) / 2 + 12);
  const lockX = CW - 196;

  locks = chosenShapes.map((shape, idx) => ({
    x: lockX, y: startY + idx * (lockSize + gap), size: lockSize, shape, isMatch: shape === targetShape
  }));

  if (lvl >= 5) {
    barrier = {
      x: 405, y: 160, baseY: CH / 2 - 48, w: 20,
      h: Math.round(clamp(82 + (lvl - 5) * 9, 80, 128, 96)),
      amp: 112, freq: 0.95 + (lvl - 5) * 0.16, phase: Math.random() * Math.PI * 2
    };
  } else barrier = null;

  dragging = false; roundSpawnedAt = now; roundTtlMs = getRoundTtlMs(lvl);
}

function drawGlyph(ctx, shape, x, y, r, fillCol, bgCol) {
  if (shape === 'diamond') drawFacetedCrystal(ctx, x, y, r, fillCol, bgCol);
  else drawShapeByName(ctx, shape, x, y, r, fillCol, null);
}

function drawKey(ctx, k, col) {
  drawRoundedRect(ctx, k.x + k.r * 0.55, k.y - 6, 40, 12, 5, col.target, null);
  drawRoundedRect(ctx, k.x + k.r * 0.55 + 18, k.y + 4, 8, 12, 2, col.target, null);
  drawRoundedRect(ctx, k.x + k.r * 0.55 + 30, k.y + 4, 8, 10, 2, col.target, null);
  drawCircle(ctx, k.x, k.y, k.r + 4, col.bg, col.anchorStrong, 3);
  drawGlyph(ctx, k.shape, k.x, k.y, k.r * 0.72, col.target, col.bg);
}

function drawLock(ctx, lk, col) {
  const cx = lk.x + lk.size / 2;
  const cy = lk.y + lk.size / 2;
  ctx.save();
  try {
    ctx.strokeStyle = col.anchorStrong; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(cx, lk.y + 6, lk.size * 0.28, Math.PI, 0); ctx.stroke();
  } finally { ctx.restore(); }

  drawRoundedRect(ctx, lk.x, lk.y, lk.size, lk.size, 14, col.obstacle, null);
  drawGlyph(ctx, lk.shape, cx, cy - 2, lk.size * 0.30, col.bg, col.obstacle);
}

function checkKeyAgainstLocks(now, api) {
  for (let i = 0; i < locks.length; i += 1) {
    const lk = locks[i];
    const cx = lk.x + lk.size / 2; const cy = lk.y + lk.size / 2;
    if (Math.hypot(key.x - cx, key.y - cy) <= lk.size * 0.62) {
      if (lk.isMatch) {
        const rtMs = Math.round(now - roundSpawnedAt);
        api.hit({ points: 2, x: cx, rtMs, isFusion: true, isCrowded: true });
        api.flash('fusion');
        if (lastCol) spawnPopBurst(pops, cx, cy, lastCol.target, 5);
        buildPuzzle(now, api);
      } else {
        api.miss({ x: cx, isCrowded: true }); api.flash('col');
        if (lastCol) spawnPopBurst(pops, cx, cy, lastCol.obstacle, 4);
        key.x = KEY_START_X; key.y = KEY_START_Y; key.trail = []; dragging = false;
      }
      return true;
    }
  }
  return false;
}

export default {
  id: 'keylock',
  island: 4,
  paceGroup: 'tactical',
  name: 'Klucz i Zamek',
  tag: 'Fuzja • Dopasuj',
  icon: '🗝️',
  desc: 'Przenieś zielony klucz prosto do pasującego czerwonego zamka (+2 pkt za fuzję)!',
  controls: 'xy',
  defaultDurationSec: 60,

  init(api) {
    invulnUntil = 0; pops = []; lastCol = null; lastDt = 0.016;
    buildPuzzle(0, api);
  },

  onRoundStart(now, api) { buildPuzzle(now, api); },

  onPointerDown(x, y, now, api) {
    if (Math.hypot(x - key.x, y - key.y) <= key.r + 44) { dragging = true; return; }
    for (let i = 0; i < locks.length; i += 1) {
      const lk = locks[i];
      if (x >= lk.x && x <= lk.x + lk.size && y >= lk.y && y <= lk.y + lk.size) {
        key.x = lk.x + lk.size / 2; key.y = lk.y + lk.size / 2;
        checkKeyAgainstLocks(now, api);
        return;
      }
    }
  },

  update(dt, now, api) {
    lastDt = dt;
    if (barrier) {
      barrier.phase += barrier.freq * dt;
      barrier.y = clamp(barrier.baseY + Math.sin(barrier.phase) * barrier.amp, 52, CH - barrier.h - 24, barrier.baseY);
    }

    const prevX = key.x; const prevY = key.y;
    const kbSpeed = 360;
    if (api.input.k.left) key.x -= kbSpeed * dt;
    if (api.input.k.right) key.x += kbSpeed * dt;
    if (api.input.k.up) key.y -= kbSpeed * dt;
    if (api.input.k.down) key.y += kbSpeed * dt;

    if (dragging) {
      if (api.input.down) {
        key.x += (api.input.px - key.x) * Math.min(1, dt * 20);
        key.y += (api.input.py - key.y) * Math.min(1, dt * 20);
      } else {
        dragging = false;
        if (checkKeyAgainstLocks(now, api)) return;
      }
    }

    key.x = clamp(key.x, 48, CW - 48, KEY_START_X);
    key.y = clamp(key.y, 48, CH - 36, KEY_START_Y);

    if (Math.hypot(key.x - prevX, key.y - prevY) > 1.5) {
      key.trail.push({ x: key.x, y: key.y });
      if (key.trail.length > 5) key.trail.shift();
    }

    if (barrier) {
      const cx = clamp(key.x, barrier.x, barrier.x + barrier.w, barrier.x);
      const cy = clamp(key.y, barrier.y, barrier.y + barrier.h, barrier.y);
      const dx = key.x - cx; const dy = key.y - cy;
      if (dx * dx + dy * dy <= key.r * key.r) {
        key.x = barrier.x - key.r - 4;
        if (now >= invulnUntil) {
          invulnUntil = now + 750; api.col({ x: barrier.x }); api.flash('col');
          if (lastCol) spawnPopBurst(pops, barrier.x, cy, lastCol.obstacle, 3);
        }
      }
    }

    if (checkKeyAgainstLocks(now, api)) return;

    if (now - roundSpawnedAt >= roundTtlMs) {
      api.miss({ x: key.x, isFusion: true, isCrowded: true }); api.flash('col');
      buildPuzzle(now, api);
    }
  },

  draw(ctx, col, api) {
    lastCol = col;
    const frac = clamp(1 - (api.now - roundSpawnedAt) / roundTtlMs, 0, 1, 0);

    drawCircle(ctx, KEY_START_X, KEY_START_Y, 44, null, col.anchorSoft, 2);
    drawMonoTimerRing(ctx, KEY_START_X, KEY_START_Y, 50, frac, col.target, 3.5);

    if (barrier) drawStripedObstacle(ctx, barrier.x, barrier.y, barrier.w, barrier.h, col, 6);
    for (let i = 0; i < locks.length; i += 1) drawLock(ctx, locks[i], col);

    drawChannelTrail(ctx, key.trail, key.r * 0.65, col.target, 0.24);
    drawKey(ctx, key, col);
    updateDrawPopBursts(ctx, pops, lastDt);
  },

  drawCountdown(ctx, col) {
    drawCircle(ctx, KEY_START_X, KEY_START_Y, 44, null, col.anchorSoft, 2);
    for (let i = 0; i < locks.length; i += 1) drawLock(ctx, locks[i], col);
    drawKey(ctx, key, col);
  },

  drawPreview(ctx, col) {
    drawKey(ctx, { x: 200, y: 260, r: 30, shape: 'heart' }, col);
    drawLock(ctx, { x: 540, y: 120, size: 88, shape: 'square' }, col);
    drawLock(ctx, { x: 540, y: 230, size: 88, shape: 'heart' }, col);
    drawLock(ctx, { x: 540, y: 340, size: 88, shape: 'star' }, col);
  }
};
