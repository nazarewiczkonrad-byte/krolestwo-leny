/**
 * Gra 03: Snake Dichoptyczny (Wyspa 1: Śledzenie i Refleks)
 * Krok 5.1a | Prosta, czysta plansza dichoptyczna | 10 Poziomów (Poz. 6–10 mistrzowskie)
 *
 * Oko Lewe (Zielony): wąż, gwiazdki-owoce (+1), monochromatyczny pierścień czasu owocu
 * Oko Prawe (Czerwony): czerwone ściany/blokady na arenie (do ominięcia!)
 * Fuzja Obuoczna: dwukolorowe Owoce Fuzji (+3) + neutralna ramka areny i obrys głowy
 */

import { clamp } from '../core/storage.js';
import {
  CW,
  CH,
  getLevelProfile,
  drawRoundedRect,
  drawStar,
  drawFusionTarget,
  drawObstacleBlock,
  drawMonoTimerRing
} from '../core/optics.js';

const CELL = 32;
const COLS = 24;
const ROWS = 14;
const OFF_X = Math.floor((CW - COLS * CELL) / 2);
const OFF_Y = Math.floor((CH - ROWS * CELL) / 2) + 4;

let snake = [];
let dir = { x: 1, y: 0 };
let nextDir = { x: 1, y: 0 };
let walls = [];
let fruit = null;
let stepAccum = 0;
let stepInterval = 0.2;
let invulnUntil = 0;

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
      if (Math.abs(nc - 12) <= 3 && Math.abs(nr - 7) <= 1) continue; // wolny środek startu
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
    if (!isOccupied(c, r)) {
      fruit = { c, r, isFusion, spawnedAt: now, ttlMs };
      return;
    }
  }
  fruit = { c: 1, r: 1, isFusion, spawnedAt: now, ttlMs };
}

function tryTurn(dx, dy) {
  if (dx === -dir.x && dy === -dir.y) return; // zakaz zawrotu o 180 stopni
  if (dx === 0 && dy === 0) return;
  nextDir = { x: dx, y: dy };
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
    stepAccum = 0;
    invulnUntil = 0;
    // Poz. 1 spokojne (0.24 s/krok), Poz. 10 dynamiczne (0.115 s/krok)
    stepInterval = clamp(0.245 - (api.level - 1) * 0.014, 0.115, 0.25, 0.18);
    fruit = null;
  },

  onRoundStart(now, api) {
    spawnFruit(now, api);
  },

  onPointerDown(x, y) {
    const head = snake[0];
    if (!head) return;
    const hc = cellCenter(head.c, head.r);
    // Kliknięcie/tapnięcie steruje skrętem prostopadle do obecnego kierunku (proste jedną ręką!)
    if (dir.x !== 0) {
      tryTurn(0, y < hc.y ? -1 : 1);
    } else {
      tryTurn(x < hc.x ? -1 : 1, 0);
    }
  },

  update(dt, now, api) {
    if (api.input.k.left) tryTurn(-1, 0);
    else if (api.input.k.right) tryTurn(1, 0);
    else if (api.input.k.up) tryTurn(0, -1);
    else if (api.input.k.down) tryTurn(0, 1);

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
      const nc = (head.c + dir.x + COLS) % COLS; // płynne przejście przez krawędź areny
      const nr = (head.r + dir.y + ROWS) % ROWS;

      const hitWall = walls.some((w) => w.c === nc && w.r === nr);
      const hitSelf = snake.slice(0, -1).some((s) => s.c === nc && s.r === nr);

      if ((hitWall || hitSelf) && now >= invulnUntil) {
        const pos = cellCenter(nc, nr);
        api.col({ x: pos.x });
        api.flash('col');
        invulnUntil = now + 900;
        resetSnake();
        continue;
      }

      snake.unshift({ c: nc, r: nr });

      if (fruit && nc === fruit.c && nr === fruit.r) {
        const fc = cellCenter(fruit.c, fruit.r);
        const rtMs = Math.round(now - fruit.spawnedAt);
        const crowded = walls.some((w) => Math.abs(w.c - fruit.c) <= 1 && Math.abs(w.r - fruit.r) <= 1);
        api.hit({
          points: fruit.isFusion ? 3 : 1,
          x: fc.x,
          rtMs,
          isFusion: fruit.isFusion,
          isCrowded: crowded
        });
        api.flash(fruit.isFusion ? 'fusion' : 'hit');
        if (snake.length > 18) snake.pop(); // utrzymaj czytelność planszy dla V=0,4
        spawnFruit(now, api);
      } else {
        snake.pop();
      }
    }
  },

  draw(ctx, col, api) {
    // Neutralna ramka areny siatki (kotwica fuzji)
    drawRoundedRect(ctx, OFF_X - 2, OFF_Y - 2, COLS * CELL + 4, ROWS * CELL + 4, 6, null, col.anchorSoft, 2);

    // Czerwone ściany Oka Prawego
    for (let i = 0; i < walls.length; i += 1) {
      const w = walls[i];
      drawObstacleBlock(ctx, OFF_X + w.c * CELL + 2, OFF_Y + w.r * CELL + 2, CELL - 4, CELL - 4, col, 6);
    }

    // Owoc Oka Lewego / Fuzji + monochromatyczny pierścień czasu
    if (fruit) {
      const fc = cellCenter(fruit.c, fruit.r);
      const frac = clamp(1 - (api.now - fruit.spawnedAt) / fruit.ttlMs, 0, 1, 0);
      if (fruit.isFusion) {
        drawFusionTarget(ctx, fc.x, fc.y, CELL * 0.48, col, 'star');
      } else {
        drawStar(ctx, fc.x, fc.y, CELL * 0.46, col.target, null);
      }
      drawMonoTimerRing(ctx, fc.x, fc.y, CELL * 0.56, frac, col.target, 2.5);
    }

    // Zielony wąż Oka Lewego (głowa z neutralną kotwicą fuzji)
    for (let i = snake.length - 1; i >= 0; i -= 1) {
      const s = snake[i];
      const pad = i === 0 ? 2 : 4;
      const stroke = i === 0 ? col.anchorStrong : null;
      drawRoundedRect(ctx, OFF_X + s.c * CELL + pad, OFF_Y + s.r * CELL + pad, CELL - pad * 2, CELL - pad * 2, 7, col.target, stroke, 2.5);
    }
  },

  drawCountdown(ctx, col) {
    drawRoundedRect(ctx, OFF_X - 2, OFF_Y - 2, COLS * CELL + 4, ROWS * CELL + 4, 6, null, col.anchorSoft, 2);
    for (let i = 0; i < walls.length; i += 1) {
      const w = walls[i];
      drawObstacleBlock(ctx, OFF_X + w.c * CELL + 2, OFF_Y + w.r * CELL + 2, CELL - 4, CELL - 4, col, 6);
    }
    for (let i = snake.length - 1; i >= 0; i -= 1) {
      const s = snake[i];
      drawRoundedRect(ctx, OFF_X + s.c * CELL + 3, OFF_Y + s.r * CELL + 3, CELL - 6, CELL - 6, 7, col.target, i === 0 ? col.anchorStrong : null, 2.5);
    }
  },

  drawPreview(ctx, col) {
    drawObstacleBlock(ctx, 220, 180, 96, 30, col, 6);
    drawStar(ctx, 560, 260, 18, col.target, null);
    drawRoundedRect(ctx, 360, 245, 28, 28, 7, col.target, col.anchorStrong, 2.5);
  }
};
