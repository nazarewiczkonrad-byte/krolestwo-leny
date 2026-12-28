/**
 * Gra 19: Labirynt Ścian L/P (Wyspa 4: Fuzja Obuoczna i Logika)
 * Krok 5.8 | Prosta, czysta plansza dichoptyczna | 10 Poziomów (60 s, zawsze rozwiązywalny!)
 *
 * Oko Lewe (Zielony): kulka gracza, gwiazdka mety i bonusowe gwiazdki w korytarzach
 * Oko Prawe (Czerwony): wewnętrzne ściany labiryntu (do ominięcia!)
 * Fuzja Obuoczna: Klejnoty Fuzji (+3) na trasie + neutralna ramka areny, startu i mety
 */

import { clamp } from '../core/storage.js';
import {
  CW,
  CH,
  getLevelProfile,
  drawCircle,
  drawRoundedRect,
  drawStar,
  drawFusionTarget,
  drawObstacleBlock
} from '../core/optics.js';

const ARENA_L = 56;
const ARENA_R = CW - 56;
const ARENA_T = 46;
const ARENA_B = CH - 28;
const WALL_T = 10;

let cols = 5;
let rows = 3;
let cellW = 140;
let cellH = 140;
let walls = [];      // [{ x, y, w, h }]
let pickups = [];    // [{ x, y, r, isFusion }]
let goal = { x: 0, y: 0, r: 22 };
let player = { x: 0, y: 0, r: 14 };
let mazeStartAt = 0;
let invulnUntil = 0;
let activeGoalTarget = false;

function getGridSize(level) {
  if (level <= 2) return { cols: 5, rows: 3 };
  if (level <= 5) return { cols: 6, rows: 4 };
  if (level <= 8) return { cols: 7, rows: 4 };
  return { cols: 8, rows: 5 };
}

function cellCenter(c, r) {
  return {
    x: ARENA_L + c * cellW + cellW / 2,
    y: ARENA_T + r * cellH + cellH / 2
  };
}

/**
 * Generator labiryntu DFS — 100% gwarancja istnienia drogi ze startu do mety!
 */
function buildMaze(now, api) {
  const gs = getGridSize(api.level);
  const prof = getLevelProfile(api.level);
  cols = gs.cols;
  rows = gs.rows;
  cellW = (ARENA_R - ARENA_L) / cols;
  cellH = (ARENA_B - ARENA_T) / rows;

  const grid = Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => ({ visited: false, n: true, e: true, s: true, w: true }))
  );

  const stack = [{ c: 0, r: 0 }];
  grid[0][0].visited = true;

  const dirs = [
    { dc: 0, dr: -1, cur: 'n', opp: 's' },
    { dc: 1, dr: 0,  cur: 'e', opp: 'w' },
    { dc: 0, dr: 1,  cur: 's', opp: 'n' },
    { dc: -1, dr: 0, cur: 'w', opp: 'e' }
  ];

  while (stack.length > 0) {
    const top = stack[stack.length - 1];
    const neighbors = [];
    for (let i = 0; i < dirs.length; i += 1) {
      const d = dirs[i];
      const nc = top.c + d.dc;
      const nr = top.r + d.dr;
      if (nc >= 0 && nc < cols && nr >= 0 && nr < rows && !grid[nr][nc].visited) {
        neighbors.push({ nc, nr, d });
      }
    }
    if (neighbors.length === 0) {
      stack.pop();
      continue;
    }
    const pick = neighbors[Math.floor(Math.random() * neighbors.length)];
    grid[top.r][top.c][pick.d.cur] = false;
    grid[pick.nr][pick.nc][pick.d.opp] = false;
    grid[pick.nr][pick.nc].visited = true;
    stack.push({ c: pick.nc, r: pick.nr });
  }

  // Zbuduj wyłącznie wewnętrzne czerwone ściany (zewnętrzna ramka jest neutralną kotwicą!)
  walls = [];
  const halfT = WALL_T / 2;
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const cell = grid[r][c];
      const x0 = ARENA_L + c * cellW;
      const y0 = ARENA_T + r * cellH;
      if (c < cols - 1 && cell.e) {
        walls.push({ x: x0 + cellW - halfT, y: y0 - halfT, w: WALL_T, h: cellH + WALL_T });
      }
      if (r < rows - 1 && cell.s) {
        walls.push({ x: x0 - halfT, y: y0 + cellH - halfT, w: cellW + WALL_T, h: WALL_T });
      }
    }
  }

  const startPos = cellCenter(0, 0);
  const goalPos = cellCenter(cols - 1, rows - 1);
  const maxBallR = Math.floor(Math.min(cellW, cellH) * 0.19);
  player = {
    x: startPos.x,
    y: startPos.y,
    r: Math.round(clamp(14 * clamp(api.sizeMult, 0.85, 1.25, 1), 10, Math.max(12, maxBallR), 13))
  };
  goal = {
    x: goalPos.x,
    y: goalPos.y,
    r: Math.round(clamp(Math.min(cellW, cellH) * 0.28, 18, 28, 22))
  };

  // Bonusowe gwiazdki / Klejnoty Fuzji w losowych komórkach po drodze
  pickups = [];
  const pickupCount = api.level <= 3 ? 2 : 3;
  const used = new Set(['0,0', `${cols - 1},${rows - 1}`]);
  for (let tries = 0; tries < 30 && pickups.length < pickupCount; tries += 1) {
    const c = Math.floor(Math.random() * cols);
    const r = Math.floor(Math.random() * rows);
    const key = `${c},${r}`;
    if (used.has(key)) continue;
    used.add(key);
    const p = cellCenter(c, r);
    const isFusion = pickups.length === 0 || Math.random() < prof.fusionChance;
    pickups.push({
      x: p.x,
      y: p.y,
      r: isFusion ? Math.min(20, maxBallR + 4) : Math.min(18, maxBallR + 2),
      isFusion
    });
  }

  mazeStartAt = now;
  activeGoalTarget = false;
}

function resolveWallCollision(api, now) {
  let collided = false;

  // Zewnętrzna neutralna ramka areny
  if (player.x - player.r < ARENA_L) player.x = ARENA_L + player.r;
  if (player.x + player.r > ARENA_R) player.x = ARENA_R - player.r;
  if (player.y - player.r < ARENA_T) player.y = ARENA_T + player.r;
  if (player.y + player.r > ARENA_B) player.y = ARENA_B - player.r;

  // Wewnętrzne czerwone ściany Oka Prawego
  for (let i = 0; i < walls.length; i += 1) {
    const w = walls[i];
    const cx = clamp(player.x, w.x, w.x + w.w, w.x);
    const cy = clamp(player.y, w.y, w.y + w.h, w.y);
    const dx = player.x - cx;
    const dy = player.y - cy;
    const distSq = dx * dx + dy * dy;

    if (distSq < player.r * player.r) {
      collided = true;
      if (distSq > 0.0001) {
        const dist = Math.sqrt(distSq);
        const push = player.r - dist;
        player.x += (dx / dist) * push;
        player.y += (dy / dist) * push;
      } else {
        const overlapL = Math.abs(player.x - w.x);
        const overlapR = Math.abs((w.x + w.w) - player.x);
        const overlapT = Math.abs(player.y - w.y);
        const overlapB = Math.abs((w.y + w.h) - player.y);
        const minO = Math.min(overlapL, overlapR, overlapT, overlapB);
        if (minO === overlapL) player.x = w.x - player.r;
        else if (minO === overlapR) player.x = w.x + w.w + player.r;
        else if (minO === overlapT) player.y = w.y - player.r;
        else player.y = w.y + w.h + player.r;
      }
    }
  }

  if (collided && now >= invulnUntil) {
    invulnUntil = now + 750;
    api.col({ x: player.x });
    api.flash('col');
  }
}

export default {
  id: 'maze',
  island: 4,
  paceGroup: 'tactical',
  name: 'Labirynt Ścian L/P',
  tag: 'Fuzja • Labirynt',
  icon: '🌀',
  desc: 'Prowadź zieloną kulkę do gwiazdki mety między czerwonymi ścianami i zbieraj Fuzję (+3)!',
  controls: 'xy',
  defaultDurationSec: 60,

  init(api) {
    invulnUntil = 0;
    buildMaze(0, api);
  },

  onRoundStart(now, api) {
    mazeStartAt = now;
    activeGoalTarget = false;
  },

  onPointerDown() {
    activeGoalTarget = true;
  },

  update(dt, now, api) {
    const moveSpeed = 275;
    let vx = 0;
    let vy = 0;

    if (api.input.k.left) vx -= 1;
    if (api.input.k.right) vx += 1;
    if (api.input.k.up) vy -= 1;
    if (api.input.k.down) vy += 1;

    if (vx !== 0 || vy !== 0) {
      const m = Math.hypot(vx, vy);
      vx = (vx / m) * moveSpeed;
      vy = (vy / m) * moveSpeed;
    } else if (api.input.mode === 'mouse' || (api.input.mode === 'touch' && (api.input.down || activeGoalTarget))) {
      const dx = api.input.px - player.x;
      const dy = api.input.py - player.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 6) {
        const sp = Math.min(moveSpeed, dist * 9);
        vx = (dx / dist) * sp;
        vy = (dy / dist) * sp;
      }
    }

    // Sub-stepping ruchu zapobiega przenikaniu przez czerwone ściany
    const totalMove = Math.hypot(vx, vy) * dt;
    const steps = Math.max(1, Math.min(10, Math.ceil(totalMove / 5)));
    const subDt = dt / steps;
    for (let s = 0; s < steps; s += 1) {
      player.x += vx * subDt;
      player.y += vy * subDt;
      resolveWallCollision(api, now);
    }

    // Zbieranie bonusowych gwiazdek i Klejnotów Fuzji po drodze
    for (let i = pickups.length - 1; i >= 0; i -= 1) {
      const p = pickups[i];
      if (Math.hypot(player.x - p.x, player.y - p.y) <= player.r + p.r + 4) {
        api.hit({
          points: p.isFusion ? 3 : 1,
          x: p.x,
          isFusion: p.isFusion,
          isCrowded: true
        });
        api.flash(p.isFusion ? 'fusion' : 'hit');
        pickups.splice(i, 1);
      }
    }

    // Dotarcie do mety!
    if (Math.hypot(player.x - goal.x, player.y - goal.y) <= player.r + goal.r) {
      const rtMs = mazeStartAt > 0 ? Math.round(now - mazeStartAt) : null;
      api.hit({
        points: 3,
        x: goal.x,
        rtMs,
        isFusion: true,
        isCrowded: true
      });
      api.flash('fusion');
      buildMaze(now, api);
    }
  },

  draw(ctx, col) {
    // Neutralna ramka zewnętrzna areny (kotwica fuzji obuocznej)
    drawRoundedRect(ctx, ARENA_L, ARENA_T, ARENA_R - ARENA_L, ARENA_B - ARENA_T, 8, null, col.anchorStrong, 3);

    // Wewnętrzne czerwone ściany labiryntu Oka Prawego
    for (let i = 0; i < walls.length; i += 1) {
      const w = walls[i];
      drawObstacleBlock(ctx, w.x, w.y, w.w, w.h, col, 4);
    }

    // Neutralna otoczka mety + zielona gwiazdka mety Oka Lewego
    drawCircle(ctx, goal.x, goal.y, goal.r + 5, col.bg, col.anchorStrong, 2.5);
    drawStar(ctx, goal.x, goal.y, goal.r, col.target, null);

    // Bonusy po drodze
    for (let i = 0; i < pickups.length; i += 1) {
      const p = pickups[i];
      if (p.isFusion) drawFusionTarget(ctx, p.x, p.y, p.r, col, 'star');
      else drawStar(ctx, p.x, p.y, p.r, col.target, null);
    }

    // Kulka gracza: neutralny obrys (kotwica fuzji) + zielony środek Oka Lewego
    drawCircle(ctx, player.x, player.y, player.r, col.bg, col.anchorStrong, 2.5);
    drawCircle(ctx, player.x, player.y, Math.max(5, player.r * 0.66), col.target, null);
  },

  drawCountdown(ctx, col) {
    drawRoundedRect(ctx, ARENA_L, ARENA_T, ARENA_R - ARENA_L, ARENA_B - ARENA_T, 8, null, col.anchorStrong, 3);
    for (let i = 0; i < walls.length; i += 1) {
      drawObstacleBlock(ctx, walls[i].x, walls[i].y, walls[i].w, walls[i].h, col, 4);
    }
    drawStar(ctx, goal.x, goal.y, goal.r, col.target, null);
    drawCircle(ctx, player.x, player.y, player.r, col.bg, col.anchorStrong, 2.5);
  },

  drawPreview(ctx, col) {
    drawRoundedRect(ctx, ARENA_L, ARENA_T, ARENA_R - ARENA_L, ARENA_B - ARENA_T, 8, null, col.anchorStrong, 3);
    drawObstacleBlock(ctx, 290, ARENA_T, 12, 260, col, 4);
    drawObstacleBlock(ctx, 510, 190, 12, ARENA_B - 190, col, 4);
    drawCircle(ctx, 170, 150, 15, col.bg, col.anchorStrong, 2.5);
    drawCircle(ctx, 170, 150, 10, col.target, null);
    drawStar(ctx, 640, 380, 22, col.target, null);
  }
};
