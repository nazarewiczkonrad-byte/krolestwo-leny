/**
 * Gra 24: Kółko i Krzyżyk Fuzji 4×4 (Wyspa 4: Fuzja Obuoczna i Logika)
 * Krok 13.11a (v7.2) | Sprężyste pojawianie znaków O/X, animowana linia wygranej, mikro-pop
 *
 * Fuzja Obuoczna:
 * - Twoje znaki (grube kółka O) w kanale Oka Lewego (Zielony)
 * - Znaki komputera (grube krzyżyki X) w kanale Oka Prawego (Czerwony)
 * - Neutralna siatka 4×4 widoczna dla OBU oczu!
 */

import { clamp } from '../core/storage.js';
import {
  CW,
  CH,
  drawCircle,
  drawRoundedRect,
  drawCrosshair,
  spawnPopBurst,
  updateDrawPopBursts
} from '../core/optics.js';

const GRID = 4;
const CELL = 96;
const BOARD_SIZE = GRID * CELL;
const BOARD_X = Math.floor((CW - BOARD_SIZE) / 2);
const BOARD_Y = Math.floor((CH - BOARD_SIZE) / 2) + 12;

let board = [];
let boardPlacedAt = [];
let pops = [];
let winLen = 3;
let turn = 'P';
let aiTimer = 0;
let resetTimer = 0;
let winLine = null;
let winAt = 0;
let turnStartAt = 0;
let linesCache = [];
let lastCol = null;
let lastDt = 0.016;

function buildLines(len) {
  const out = [];
  for (let r = 0; r < GRID; r += 1) {
    for (let c = 0; c <= GRID - len; c += 1) { const ln = []; for (let k = 0; k < len; k += 1) ln.push(r * GRID + (c + k)); out.push(ln); }
  }
  for (let c = 0; c < GRID; c += 1) {
    for (let r = 0; r <= GRID - len; r += 1) { const ln = []; for (let k = 0; k < len; k += 1) ln.push((r + k) * GRID + c); out.push(ln); }
  }
  for (let r = 0; r <= GRID - len; r += 1) {
    for (let c = 0; c <= GRID - len; c += 1) { const ln = []; for (let k = 0; k < len; k += 1) ln.push((r + k) * GRID + (c + k)); out.push(ln); }
  }
  for (let r = 0; r <= GRID - len; r += 1) {
    for (let c = len - 1; c < GRID; c += 1) { const ln = []; for (let k = 0; k < len; k += 1) ln.push((r + k) * GRID + (c - k)); out.push(ln); }
  }
  return out;
}

function findWinningLine(arr, who) {
  for (let i = 0; i < linesCache.length; i += 1) {
    const ln = linesCache[i];
    if (ln.every((idx) => arr[idx] === who)) return ln;
  }
  return null;
}

function findWinningMove(arr, who) {
  for (let i = 0; i < arr.length; i += 1) {
    if (arr[i] !== null) continue;
    arr[i] = who;
    const ok = Boolean(findWinningLine(arr, who));
    arr[i] = null;
    if (ok) return i;
  }
  return -1;
}

function pickComputerMove(level) {
  const free = [];
  for (let i = 0; i < board.length; i += 1) if (board[i] === null) free.push(i);
  if (free.length === 0) return -1;

  if (level >= 3) {
    const winIdx = findWinningMove(board, 'C');
    if (winIdx >= 0 && Math.random() < clamp(0.45 + level * 0.06, 0.45, 0.96, 0.7)) return winIdx;
  }
  const blockChance = clamp(0.18 + (level - 1) * 0.09, 0.18, 0.95, 0.5);
  const blockIdx = findWinningMove(board, 'P');
  if (blockIdx >= 0 && Math.random() < blockChance) return blockIdx;

  if (level >= 5) {
    const centers = [5, 6, 9, 10].filter((idx) => board[idx] === null);
    if (centers.length > 0 && Math.random() < 0.65) return centers[Math.floor(Math.random() * centers.length)];
  }
  return free[Math.floor(Math.random() * free.length)];
}

function cellCenter(idx) {
  const c = idx % GRID; const r = Math.floor(idx / GRID);
  return { x: BOARD_X + c * CELL + CELL / 2, y: BOARD_Y + r * CELL + CELL / 2 };
}

function resetBoard(now, api) {
  winLen = api.level <= 4 ? 3 : 4;
  linesCache = buildLines(winLen);
  board = Array(GRID * GRID).fill(null);
  boardPlacedAt = Array(GRID * GRID).fill(-999);
  turn = 'P'; aiTimer = 0; resetTimer = 0; winLine = null; winAt = 0; turnStartAt = now;
}

function isGoodTacticalMove(idx) {
  for (let i = 0; i < linesCache.length; i += 1) {
    const ln = linesCache[i]; if (!ln.includes(idx)) continue;
    let pCnt = 0; let cCnt = 0;
    for (let k = 0; k < ln.length; k += 1) { if (board[ln[k]] === 'P') pCnt += 1; if (board[ln[k]] === 'C') cCnt += 1; }
    if ((pCnt >= 2 && cCnt === 0) || cCnt >= winLen - 1) return true;
  }
  return false;
}

function drawO(ctx, cx, cy, col, sc = 1) {
  drawCircle(ctx, cx, cy, 28 * sc, null, col.target, 9 * sc);
}

function drawX(ctx, cx, cy, col, sc = 1) {
  const d = 24 * sc;
  ctx.save();
  try {
    ctx.strokeStyle = col.obstacle; ctx.lineWidth = 9 * sc; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(cx - d, cy - d); ctx.lineTo(cx + d, cy + d); ctx.moveTo(cx + d, cy - d); ctx.lineTo(cx - d, cy + d); ctx.stroke();
  } finally { ctx.restore(); }
}

export default {
  id: 'tictactoe',
  island: 4,
  paceGroup: 'tactical',
  name: 'Kółko i Krzyżyk 4×4',
  tag: 'Fuzja • Logika',
  icon: '⭕',
  desc: 'Ułóż 3 lub 4 zielone kółka w linii, obserwując czerwone krzyżyki komputera!',
  controls: 'tap',
  defaultDurationSec: 60,

  init(api) {
    pops = []; lastCol = null; lastDt = 0.016;
    resetBoard(0, api);
  },

  onRoundStart(now, api) { resetBoard(now, api); },

  update(dt, now, api) {
    lastDt = dt;
    if (turn === 'OVER') {
      resetTimer -= dt;
      if (resetTimer <= 0) resetBoard(now, api);
      return;
    }

    if (turn === 'C') {
      aiTimer -= dt;
      if (aiTimer <= 0) {
        const move = pickComputerMove(api.level);
        if (move >= 0) {
          board[move] = 'C'; boardPlacedAt[move] = now;
          const pos = cellCenter(move);
          if (lastCol) spawnPopBurst(pops, pos.x, pos.y, lastCol.obstacle, 3);
          const cWin = findWinningLine(board, 'C');
          if (cWin) {
            winLine = cWin; winAt = now; turn = 'OVER'; resetTimer = 0.85;
            api.miss({ x: pos.x, isCrowded: true }); api.flash('col');
            return;
          }
          if (board.every((v) => v !== null)) {
            turn = 'OVER'; resetTimer = 0.7;
            api.hit({ points: 1, x: CW / 2, isFusion: true, isCrowded: true }); api.flash('hit');
            return;
          }
        }
        turn = 'P'; turnStartAt = now;
      }
    }
  },

  onPointerDown(x, y, now, api) {
    if (turn !== 'P') return;
    if (x < BOARD_X || x >= BOARD_X + BOARD_SIZE || y < BOARD_Y || y >= BOARD_Y + BOARD_SIZE) return;

    const c = Math.floor((x - BOARD_X) / CELL);
    const r = Math.floor((y - BOARD_Y) / CELL);
    const idx = r * GRID + c;
    if (idx < 0 || idx >= board.length || board[idx] !== null) return;

    board[idx] = 'P'; boardPlacedAt[idx] = now;
    const pos = cellCenter(idx);
    const rtMs = turnStartAt > 0 ? Math.round(now - turnStartAt) : null;
    if (lastCol) spawnPopBurst(pops, pos.x, pos.y, lastCol.target, 4);

    const pWin = findWinningLine(board, 'P');
    if (pWin) {
      winLine = pWin; winAt = now; turn = 'OVER'; resetTimer = 0.85;
      api.hit({ points: 3, x: pos.x, rtMs, isFusion: true, isCrowded: true });
      api.flash('fusion');
      return;
    }

    if (board.every((v) => v !== null)) {
      turn = 'OVER'; resetTimer = 0.7;
      api.hit({ points: 1, x: CW / 2, rtMs, isFusion: true, isCrowded: true }); api.flash('hit');
      return;
    }

    if (isGoodTacticalMove(idx)) { api.hit({ points: 1, x: pos.x, rtMs, isCrowded: true }); api.flash('hit'); }
    else if (rtMs !== null) api.rt(rtMs);

    turn = 'C'; aiTimer = 0.32;
  },

  draw(ctx, col, api) {
    lastCol = col;
    drawRoundedRect(ctx, BOARD_X, BOARD_Y, BOARD_SIZE, BOARD_SIZE, 10, null, col.anchorStrong, 3);
    ctx.save();
    try {
      ctx.strokeStyle = col.anchorSoft; ctx.lineWidth = 2.5;
      for (let i = 1; i < GRID; i += 1) {
        const vx = BOARD_X + i * CELL; const hy = BOARD_Y + i * CELL;
        ctx.beginPath(); ctx.moveTo(vx, BOARD_Y); ctx.lineTo(vx, BOARD_Y + BOARD_SIZE); ctx.moveTo(BOARD_X, hy); ctx.lineTo(BOARD_X + BOARD_SIZE, hy); ctx.stroke();
      }
      ctx.fillStyle = col.anchor; ctx.font = '700 15px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(`Ułóż ${winLen} w linii`, CW / 2, BOARD_Y - 14);
    } finally { ctx.restore(); }

    for (let i = 0; i < board.length; i += 1) {
      if (!board[i]) continue;
      const pos = cellCenter(i);
      const age = Math.max(0, api.now - (boardPlacedAt[i] || -999));
      const sc = age < 130 ? 0.58 + 0.42 * (age / 130) : 1;
      if (board[i] === 'P') drawO(ctx, pos.x, pos.y, col, sc);
      else drawX(ctx, pos.x, pos.y, col, sc);
    }

    if (winLine && winLine.length >= 2) {
      const a = cellCenter(winLine[0]);
      const b = cellCenter(winLine[winLine.length - 1]);
      const prog = clamp((api.now - winAt) / 180, 0, 1, 1);
      ctx.save();
      try {
        ctx.strokeStyle = col.anchorStrong; ctx.lineWidth = 6; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(a.x + (b.x - a.x) * prog, a.y + (b.y - a.y) * prog); ctx.stroke();
      } finally { ctx.restore(); }
    }

    updateDrawPopBursts(ctx, pops, lastDt);
    if (api.input.mode !== 'touch') drawCrosshair(ctx, api.input.px, api.input.py, 14, col);
  },

  drawCountdown(ctx, col, api) {
    drawRoundedRect(ctx, BOARD_X, BOARD_Y, BOARD_SIZE, BOARD_SIZE, 10, null, col.anchorStrong, 3);
    if (api.input.mode !== 'touch') drawCrosshair(ctx, api.input.px, api.input.py, 14, col);
  },

  drawPreview(ctx, col) {
    drawRoundedRect(ctx, BOARD_X, BOARD_Y, BOARD_SIZE, BOARD_SIZE, 10, null, col.anchorStrong, 3);
    const p1 = cellCenter(5); const p2 = cellCenter(10); const p3 = cellCenter(6);
    drawO(ctx, p1.x, p1.y, col, 1); drawO(ctx, p2.x, p2.y, col, 1); drawX(ctx, p3.x, p3.y, col, 1);
  }
};
