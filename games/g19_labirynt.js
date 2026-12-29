/**
 * Gra 19: Labirynt Ścian L/P (Wyspa 4: Fuzja Obuoczna i Logika)
 * Krok 13.9 (v7.2) | Świecący szlak kulki w kanale L, obracająca się gwiazda mety, mikro-pop
 *
 * Oko Lewe (Zielony): kulka gracza ze szlakiem, gwiazdka mety i bonusowe gwiazdki w korytarzach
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
  drawObstacleBlock,
  drawChannelTrail,
  spawnPopBurst,
  updateDrawPopBursts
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
let walls = [];
let pickups = [];
let pops = [];
let goal = { x: 0, y: 0, r: 22 };
let player = { x: 0, y: 0, r: 14, trail: [] };
let mazeStartAt = 0;
let invulnUntil = 0;
let activeGoalTarget = false;
let lastCol = null;
let lastDt = 0.016;

function getGridSize(level) {
  if (level <= 2) return { cols: 5, rows: 3 };
  if (level <= 5) return { cols: 6, rows: 4 };
  if (level <= 8) return { cols: 7, rows: 4 };
  return { cols: 8, rows: 5 };
}

function cellCenter(c, r) {
  return { x: ARENA_L + c * cellW + cellW / 2, y: ARENA_T + r * cellH + cellH / 2 };
}

function buildMaze(now, api) {
  const gs = getGridSize(api.level);
  const prof = getLevelProfile(api.level);
  cols = gs.cols; rows = gs.rows;
  cellW = (ARENA_R - ARENA_L) / cols;
  cellH = (ARENA_B - ARENA_T) / rows;

  const grid = Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => ({ visited: false, n: true, e: true, s: true, w: true }))
  );

  const stack = [{ c: 0, r: 0 }];
  grid[0][0].visited = true;
  const dirs = [
    { dc: 0, dr: -1, cur: 'n', opp: 's' }, { dc: 1, dr: 0, cur: 'e', opp: 'w' },
    { dc: 0, dr: 1, cur: 's', opp: 'n' },  { dc: -1, dr: 0, cur: 'w', opp: 'e' }
  ];

  while (stack.length > 0) {
    const top = stack[stack.length - 1];
    const neighbors = [];
    for (let i = 0; i < dirs.length; i += 1) {
      const d = dirs[i]; const nc = top.c + d.dc; const nr = top.r + d.dr;
      if (nc >= 0 && nc < cols && nr >= 0 && nr < rows && !grid[nr][nc].visited) neighbors.push({ nc, nr, d });
    }
    if (neighbors.length === 0) { stack.pop(); continue; }
    const pick = neighbors[Math.floor(Math.random() * neighbors.length)];
    grid[top.r][top.c][pick.d.cur] = false;
    grid[pick.nr][pick.nc][pick.d.opp] = false;
    grid[pick.nr][pick.nc].visited = true;
    stack.push({ c: pick.nc, r: pick.nr });
  }

  walls = [];
  const halfT = WALL_T / 2;
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const cell = grid[r][c];
      const x0 = ARENA_L + c * cellW; const y0 = ARENA_T + r * cellH;
      if (c < cols - 1 && cell.e) walls.push({ x: x0 + cellW - halfT, y: y0 - halfT, w: WALL_T, h: cellH + WALL_T });
      if (r < rows - 1 && cell.s) walls.push({ x: x0 - halfT, y: y0 + cellH - halfT, w: cellW + WALL_T, h: WALL_T });
    }
  }

  const startPos = cellCenter(0, 0);
  const goalPos = cellCenter(cols - 1, rows - 1);
  const maxBallR = Math.floor(Math.min(cellW, cellH) * 0.19);
  player = {
    x: startPos.x, y: startPos.y,
    r: Math.round(clamp(14 * clamp(api.sizeMult, 0.85, 1.25, 1), 10, Math.max(12, maxBallR), 13)),
    trail: []
  };
  goal = { x: goalPos.x, y: goalPos.y, r: Math.round(clamp(Math.min(cellW, cellH) * 0.28, 18, 28, 22)) };

  pickups = [];
  const pickupCount = api.level <= 3 ? 2 : 3;
  const used = new Set(['0,0', `${cols - 1},${rows - 1}`]);
  for (let tries = 0; tries < 30 && pickups.length < pickupCount; tries += 1) {
    const c = Math.floor(Math.random() * cols); const r = Math.floor(Math.random() * rows);
    const key = `${c},${r}`; if (used.has(key)) continue;
    used.add(key);
    const p = cellCenter(c, r);
    const isFusion = pickups.length === 0 || Math.random() < prof.fusionChance;
    pickups.push({ x: p.x, y: p.y, r: isFusion ? Math.min(20, maxBallR + 4) : Math.min(18, maxBallR + 2), isFusion });
  }

  mazeStartAt = now; activeGoalTarget = false;
}

function resolveWallCollision(api, now) {
  let collided = false;
  if (player.x - player.r < ARENA_L) player.x = ARENA_L + player.r;
  if (player.x + player.r > ARENA_R) player.x = ARENA_R - player.r;
  if (player.y - player.r < ARENA_T) player.y = ARENA_T + player.r;
  if (player.y + player.r > ARENA_B) player.y = ARENA_B - player.r;

  for (let i = 0; i < walls.length; i += 1) {
    const w = walls[i];
    const cx = clamp(player.x, w.x, w.x + w.w, w.x);
    const cy = clamp(player.y, w.y, w.y + w.h, w.y);
    const dx = player.x - cx; const dy = player.y - cy;
    const distSq = dx * dx + dy * dy;

    if (distSq < player.r * player.r) {
      collided = true;
      if (distSq > 0.0001) {
        const dist = Math.sqrt(distSq); const push = player.r - dist;
        player.x += (dx / dist) * push; player.y += (dy / dist) * push;
      } else {
        const oL = Math.abs(player.x - w.x); const oR = Math.abs((w.x + w.w) - player.x);
        const oT = Math.abs(player.y - w.y); const oB = Math.abs((w.y + w.h) - player.y);
        const minO = Math.min(oL, oR, oT, oB);
        if (minO === oL) player.x = w.x - player.r;
        else if (minO === oR) player.x = w.x + w.w + player.r;
        else if (minO === oT) player.y = w.y - player.r;
        else player.y = w.y + w.h + player.r;
      }
    }
  }

  if (collided && now >= invulnUntil) {
    invulnUntil = now + 750; api.col({ x: player.x }); api.flash('col');
    if (lastCol) spawnPopBurst(pops, player.x, player.y, lastCol.obstacle, 3);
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
    invulnUntil = 0; pops = []; lastCol = null; lastDt = 0.016;
    buildMaze(0, api);
  },

  onRoundStart(now) { mazeStartAt = now; activeGoalTarget = false; },

  onPointerDown() { activeGoalTarget = true; },

  update(dt, now, api) {
    lastDt = dt;
    const moveSpeed = 275;
    let vx = 0; let vy = 0;

    if (api.input.k.left) vx -= 1;
    if (api.input.k.right) vx += 1;
    if (api.input.k.up) vy -= 1;
    if (api.input.k.down) vy += 1;

    if (vx !== 0 || vy !== 0) {
      const m = Math.hypot(vx, vy); vx = (vx / m) * moveSpeed; vy = (vy / m) * moveSpeed;
    } else if (api.input.mode === 'mouse' || (api.input.mode === 'touch' && (api.input.down || activeGoalTarget))) {
      const dx = api.input.px - player.x; const dy = api.input.py - player.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 6) { const sp = Math.min(moveSpeed, dist * 9); vx = (dx / dist) * sp; vy = (dy / dist) * sp; }
    }

    const totalMove = Math.hypot(vx, vy) * dt;
    const steps = Math.max(1, Math.min(10, Math.ceil(totalMove / 5)));
    const subDt = dt / steps;
    for (let s = 0; s < steps; s += 1) { player.x += vx * subDt; player.y += vy * subDt; resolveWallCollision(api, now); }

    if (totalMove > 1.5) {
      player.trail.push({ x: player.x, y: player.y });
      if (player.trail.length > 6) player.trail.shift();
    }

    for (let i = pickups.length - 1; i >= 0; i -= 1) {
      const p = pickups[i];
      if (Math.hypot(player.x - p.x, player.y - p.y) <= player.r + p.r + 4) {
        api.hit({ points: p.isFusion ? 3 : 1, x: p.x, isFusion: p.isFusion, isCrowded: true });
        api.flash(p.isFusion ? 'fusion' : 'hit');
        if (lastCol) spawnPopBurst(pops, p.x, p.y, lastCol.target, p.isFusion ? 5 : 4);
        pickups.splice(i, 1);
      }
    }

    if (Math.hypot(player.x - goal.x, player.y - goal.y) <= player.r + goal.r) {
      const rtMs = mazeStartAt > 0 ? Math.round(now - mazeStartAt) : null;
      api.hit({ points: 3, x: goal.x, rtMs, isFusion: true, isCrowded: true });
      api.flash('fusion');
      if (lastCol) spawnPopBurst(pops, goal.x, goal.y, lastCol.target, 5);
      buildMaze(now, api);
    }
  },

  draw(ctx, col, api) {
    lastCol = col;
    drawRoundedRect(ctx, ARENA_L, ARENA_T, ARENA_R - ARENA_L, ARENA_B - ARENA_T, 8, null, col.anchorStrong, 3);

    for (let i = 0; i < walls.length; i += 1) drawObstacleBlock(ctx, walls[i].x, walls[i].y, walls[i].w, walls[i].h, col, 4);

    drawCircle(ctx, goal.x, goal.y, goal.r + 5, col.bg, col.anchorStrong, 2.5);
    drawStar(ctx, goal.x, goal.y, goal.r, col.target, null, 5, 2, (api?.now || 0) * 0.002);

    const pulse = 1 + Math.sin((api?.now || 0) * 0.008) * 0.05;
    for (let i = 0; i < pickups.length; i += 1) {
      const p = pickups[i];
      if (p.isFusion) drawFusionTarget(ctx, p.x, p.y, p.r * pulse, col, 'star');
      else drawStar(ctx, p.x, p.y, p.r, col.target, null);
    }

    drawChannelTrail(ctx, player.trail, player.r * 0.72, col.target, 0.28);
    drawCircle(ctx, player.x, player.y, player.r, col.bg, col.anchorStrong, 2.5);
    drawCircle(ctx, player.x, player.y, Math.max(5, player.r * 0.66), col.target, null);
    updateDrawPopBursts(ctx, pops, lastDt);
  },

  drawCountdown(ctx, col) {
    drawRoundedRect(ctx, ARENA_L, ARENA_T, ARENA_R - ARENA_L, ARENA_B - ARENA_T, 8, null, col.anchorStrong, 3);
    for (let i = 0; i < walls.length; i += 1) drawObstacleBlock(ctx, walls[i].x, walls[i].y, walls[i].w, walls[i].h, col, 4);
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
