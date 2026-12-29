/**
 * Gra 03: Snake Dichoptyczny (Wyspa 1: Śledzenie i Refleks)
 * Krok 13.6 (v7.2) | Smoczek-wąż z oczkami, płynny swipe + dotykowy D-Pad ◀▲▼▶, mikro-pop
 *
 * Oko Lewe (Zielony): smoczek-wąż, gwiazdki-owoce (+1), monochromatyczny pierścień czasu
 * Oko Prawe (Czerwony): czerwone ściany/blokady na arenie (do ominięcia!)
 * Fuzja Obuoczna: dwukolorowe Owoce Fuzji (+3), ramka areny oraz neutralny D-Pad na dotyku
 */

import { clamp } from '../core/storage.js';
import {
  CW,
  CH,
  getLevelProfile,
  drawRoundedRect,
  drawCircle,
  drawStar,
  drawFusionTarget,
  drawStripedObstacle,
  drawMonoTimerRing,
  spawnPopBurst,
  updateDrawPopBursts
} from '../core/optics.js';

const CELL = 32;
const COLS = 24;
const ROWS = 14;
const OFF_X = Math.floor((CW - COLS * CELL) / 2);
const OFF_Y = Math.floor((CH - ROWS * CELL) / 2) + 4;

const DPAD_BTNS = Object.freeze([
  { dx: 0,  dy: -1, x: CW - 84, y: CH - 122, lbl: '▲' },
  { dx: 0,  dy: 1,  x: CW - 84, y: CH - 46,  lbl: '▼' },
  { dx: -1, dy: 0,  x: CW - 122, y: CH - 84, lbl: '◀' },
  { dx: 1,  dy: 0,  x: CW - 46,  y: CH - 84, lbl: '▶' }
]);

let snake = [];
let dir = { x: 1, y: 0 };
let nextDir = { x: 1, y: 0 };
let walls = [];
let fruit = null;
let pops = [];
let stepAccum = 0;
let stepInterval = 0.2;
let invulnUntil = 0;
let swipeStart = null;
let lastCol = null;
let lastDt = 0.016;

function cellCenter(c, r) {
  return { x: OFF_X + c * CELL + CELL / 2, y: OFF_Y + r * CELL + CELL / 2 };
}

function isOccupied(c, r) {
  return walls.some((w) => w.c === c && w.r === r) || snake.some((s) => s.c === c && s.r === r);
}

function buildWalls(level) {
  walls = [];
  const addLine = (c, r, len, horiz) => {
    for (let i = 0; i < len; i += 1) {
      const nc = horiz ? c + i : c;
      const nr = horiz ? r : r + i;
      if (Math.abs(nc - 12) <= 3 && Math.abs(nr - 7) <= 1) continue;
      if (!walls.some((w) => w.c === nc && w.r === nr)) walls.push({ c: nc, r: nr });
    }
  };
  if (level >= 1) { addLine(4, 3, 3, true); addLine(17, 10, 3, true); }
  if (level >= 3) { addLine(17, 3, 3, true); addLine(4, 10, 3, true); }
  if (level >= 5) { addLine(11, 2, 2, false); addLine(12, 10, 2, false); }
  if (level >= 7) { addLine(7, 6, 3, false); addLine(16, 5, 3, false); }
  if (level >= 9) { addLine(2, 6, 2, true); addLine(20, 7, 2, true); }
}

function resetSnake() {
  snake = [{ c: 12, r: 7 }, { c: 11, r: 7 }, { c: 10, r: 7 }];
  dir = { x: 1, y: 0 };
  nextDir = { x: 1, y: 0 };
}

function spawnFruit(now, api) {
  const prof = getLevelProfile(api.level);
  const isFusion = Math.random() < prof.fusionChance;
  const ttlMs = Math.max(6500, 11500 - (api.level - 1) * 520);

  for (let tries = 0; tries < 40; tries += 1) {
    const c = Math.floor(Math.random() * COLS);
    const r = Math.floor(Math.random() * ROWS);
    if (!isOccupied(c, r)) { fruit = { c, r, isFusion, spawnedAt: now, ttlMs }; return; }
  }
  fruit = { c: 1, r: 1, isFusion, spawnedAt: now, ttlMs };
}

function tryTurn(dx, dy) {
  if (dx === -dir.x && dy === -dir.y) return;
  if (dx === 0 && dy === 0) return;
  nextDir = { x: dx, y: dy };
}

function showTouchPad(api) {
  return api?.input?.mode === 'touch' || (typeof window !== 'undefined' && ('ontouchstart' in window || (navigator.maxTouchPoints || 0) > 0));
}

function drawDragonSnake(ctx, col, now) {
  for (let i = snake.length - 1; i >= 0; i -= 1) {
    const s = snake[i];
    const ctr = cellCenter(s.c, s.r);
    if (i === 0) {
      // Głowa smoczka-węża z rożkami, oczkami w kolorze tła i migoczącym języczkiem
      const tx = ctr.x + dir.x * (CELL * 0.52 + Math.sin(now * 0.018) * 3);
      const ty = ctr.y + dir.y * (CELL * 0.52 + Math.sin(now * 0.018) * 3);
      ctx.save();
      ctx.strokeStyle = col.target; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(ctr.x, ctr.y); ctx.lineTo(tx, ty); ctx.stroke();
      ctx.restore();

      drawRoundedRect(ctx, OFF_X + s.c * CELL + 2, OFF_Y + s.r * CELL + 2, CELL - 4, CELL - 4, 9, col.target, col.anchorStrong, 2.5);
      // Oczka wycięte kolorem tła
      const ex1 = ctr.x + dir.x * 5 - dir.y * 5; const ey1 = ctr.y + dir.y * 5 + dir.x * 5;
      const ex2 = ctr.x + dir.x * 5 + dir.y * 5; const ey2 = ctr.y + dir.y * 5 - dir.x * 5;
      drawCircle(ctx, ex1, ey1, 2.6, col.bg, null);
      drawCircle(ctx, ex2, ey2, 2.6, col.bg, null);
    } else {
      const frac = 1 - (i / Math.max(4, snake.length + 2)) * 0.42;
      const sz = (CELL - 6) * frac;
      drawRoundedRect(ctx, ctr.x - sz / 2, ctr.y - sz / 2, sz, sz, 7, col.target, null);
    }
  }
}

export default {
  id: 'snake',
  island: 1,
  paceGroup: 'reflex',
  name: 'Snake Dichoptyczny',
  tag: 'Śledzenie • Siatka',
  icon: '🐍',
  desc: 'Zbieraj zielone owoce i Gwiazdy Fuzji (+3), omijając czerwone ściany i własny ogon!',
  controls: 'xy',

  init(api) {
    buildWalls(api.level);
    resetSnake();
    pops = [];
    stepAccum = 0;
    invulnUntil = 0;
    swipeStart = null;
    lastCol = null;
    lastDt = 0.016;
    stepInterval = clamp(0.245 - (api.level - 1) * 0.014, 0.115, 0.25, 0.18);
    fruit = null;
  },

  onRoundStart(now, api) {
    spawnFruit(now, api);
  },

  onPointerDown(x, y, now, api) {
    swipeStart = { x, y };
    if (showTouchPad(api)) {
      for (let i = 0; i < DPAD_BTNS.length; i += 1) {
        const b = DPAD_BTNS[i];
        if (Math.hypot(x - b.x, y - b.y) <= 24) {
          tryTurn(b.dx, b.dy);
          return;
        }
      }
    }
    const head = snake[0];
    if (!head) return;
    const hc = cellCenter(head.c, head.r);
    if (dir.x !== 0) tryTurn(0, y < hc.y ? -1 : 1);
    else tryTurn(x < hc.x ? -1 : 1, 0);
  },

  update(dt, now, api) {
    lastDt = dt;
    if (api.input.k.left) tryTurn(-1, 0);
    else if (api.input.k.right) tryTurn(1, 0);
    else if (api.input.k.up) tryTurn(0, -1);
    else if (api.input.k.down) tryTurn(0, 1);

    // Płynne wykrywanie przeciągnięcia (swipe) z łańcuchowaniem skrętów
    if (api.input.down) {
      if (!swipeStart) swipeStart = { x: api.input.px, y: api.input.py };
      const dx = api.input.px - swipeStart.x;
      const dy = api.input.py - swipeStart.y;
      if (Math.hypot(dx, dy) >= 22) {
        if (Math.abs(dx) > Math.abs(dy)) tryTurn(dx > 0 ? 1 : -1, 0);
        else tryTurn(0, dy > 0 ? 1 : -1);
        swipeStart = { x: api.input.px, y: api.input.py };
      }
    } else {
      swipeStart = null;
    }

    if (fruit && (now - fruit.spawnedAt >= fruit.ttlMs)) {
      const fc = cellCenter(fruit.c, fruit.r);
      const crowded = walls.some((w) => Math.abs(w.c - fruit.c) <= 1 && Math.abs(w.r - fruit.r) <= 1);
      api.miss({ x: fc.x, isFusion: fruit.isFusion, isCrowded: crowded });
      spawnFruit(now, api);
    }

    stepAccum += dt;
    while (stepAccum >= stepInterval) {
      stepAccum -= stepInterval;
      dir = nextDir;

      const head = snake[0];
      const nc = (head.c + dir.x + COLS) % COLS;
      const nr = (head.r + dir.y + ROWS) % ROWS;

      const hitWall = walls.some((w) => w.c === nc && w.r === nr);
      const hitSelf = snake.slice(0, -1).some((s) => s.c === nc && s.r === nr);

      if ((hitWall || hitSelf) && now >= invulnUntil) {
        const pos = cellCenter(nc, nr);
        api.col({ x: pos.x });
        api.flash('col');
        if (lastCol) spawnPopBurst(pops, pos.x, pos.y, lastCol.obstacle, 5);
        invulnUntil = now + 900;
        resetSnake();
        continue;
      }

      snake.unshift({ c: nc, r: nr });

      if (fruit && nc === fruit.c && nr === fruit.r) {
        const fc = cellCenter(fruit.c, fruit.r);
        const rtMs = Math.round(now - fruit.spawnedAt);
        const crowded = walls.some((w) => Math.abs(w.c - fruit.c) <= 1 && Math.abs(w.r - fruit.r) <= 1);
        api.hit({ points: fruit.isFusion ? 3 : 1, x: fc.x, rtMs, isFusion: fruit.isFusion, isCrowded: crowded });
        api.flash(fruit.isFusion ? 'fusion' : 'hit');
        if (lastCol) spawnPopBurst(pops, fc.x, fc.y, lastCol.target, fruit.isFusion ? 5 : 4);
        if (snake.length > 18) snake.pop();
        spawnFruit(now, api);
      } else {
        snake.pop();
      }
    }
  },

  draw(ctx, col, api) {
    lastCol = col;
    drawRoundedRect(ctx, OFF_X - 2, OFF_Y - 2, COLS * CELL + 4, ROWS * CELL + 4, 6, null, col.anchorSoft, 2);

    for (let i = 0; i < walls.length; i += 1) {
      const w = walls[i];
      drawStripedObstacle(ctx, OFF_X + w.c * CELL + 2, OFF_Y + w.r * CELL + 2, CELL - 4, CELL - 4, col, 6);
    }

    if (fruit) {
      const fc = cellCenter(fruit.c, fruit.r);
      const frac = clamp(1 - (api.now - fruit.spawnedAt) / fruit.ttlMs, 0, 1, 0);
      const pulse = 1 + Math.sin(api.now * 0.008) * 0.05;
      if (fruit.isFusion) drawFusionTarget(ctx, fc.x, fc.y, CELL * 0.48 * pulse, col, 'star');
      else drawStar(ctx, fc.x, fc.y, CELL * 0.46, col.target, null, 5, 2, api.now * 0.002);
      drawMonoTimerRing(ctx, fc.x, fc.y, CELL * 0.56, frac, col.target, 2.5);
    }

    drawDragonSnake(ctx, col, api.now);
    updateDrawPopBursts(ctx, pops, lastDt);

    // Przejrzysty neutralny D-Pad na urządzeniach dotykowych
    if (showTouchPad(api)) {
      ctx.save();
      ctx.globalAlpha = 0.65;
      ctx.font = '900 18px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let i = 0; i < DPAD_BTNS.length; i += 1) {
        const b = DPAD_BTNS[i];
        drawCircle(ctx, b.x, b.y, 19, col.bg, col.anchorStrong, 2);
        ctx.fillStyle = col.anchorStrong;
        ctx.fillText(b.lbl, b.x, b.y + 1);
      }
      ctx.restore();
    }
  },

  drawCountdown(ctx, col) {
    drawRoundedRect(ctx, OFF_X - 2, OFF_Y - 2, COLS * CELL + 4, ROWS * CELL + 4, 6, null, col.anchorSoft, 2);
    for (let i = 0; i < walls.length; i += 1) {
      drawStripedObstacle(ctx, OFF_X + walls[i].c * CELL + 2, OFF_Y + walls[i].r * CELL + 2, CELL - 4, CELL - 4, col, 6);
    }
    drawDragonSnake(ctx, col, 0);
  },

  drawPreview(ctx, col) {
    drawStripedObstacle(ctx, 220, 180, 96, 30, col, 6);
    drawStar(ctx, 560, 260, 18, col.target, null);
    drawRoundedRect(ctx, 360, 245, 28, 28, 9, col.target, col.anchorStrong, 2.5);
  }
};
