/**
 * Gra 24: Kółko i Krzyżyk Fuzji 4×4 (Wyspa 4: Fuzja Obuoczna i Logika)
 * Krok 5.10 | Prosta, czysta plansza dichoptyczna | 10 Poziomów (60 s!)
 *
 * Fuzja Obuoczna:
 * - Twoje znaki (grube kółka O) są w kanale Oka Lewego (Zielony)
 * - Znaki komputera (grube krzyżyki X) są w kanale Oka Prawego (Czerwony)
 * - Neutralna siatka 4×4 jest kotwicą widoczną dla OBU oczu!
 * - Poz. 1–4: wygrywa 3 w linii • Poz. 5–10: wygrywa 4 w linii!
 */

import { clamp } from '../core/storage.js';
import {
  CW,
  CH,
  drawCircle,
  drawCrosshair
} from '../core/optics.js';

const GRID = 4;
const CELL = 96;
const BOARD_SIZE = GRID * CELL; // 384 px
const BOARD_X = Math.floor((CW - BOARD_SIZE) / 2);
const BOARD_Y = Math.floor((CH - BOARD_SIZE) / 2) + 12;

let board = [];          // 16 pól: null | 'P' (gracz L) | 'C' (komputer P)
let winLen = 3;
let turn = 'P';          // 'P' | 'C' | 'OVER'
let aiTimer = 0;
let resetTimer = 0;
let winLine = null;      // tablica indeksów zwycięskiej linii
let turnStartAt = 0;
let linesCache = [];

function buildLines(len) {
  const out = [];
  // Poziomo
  for (let r = 0; r < GRID; r += 1) {
    for (let c = 0; c <= GRID - len; c += 1) {
      const ln = [];
      for (let k = 0; k < len; k += 1) ln.push(r * GRID + (c + k));
      out.push(ln);
    }
  }
  // Pionowo
  for (let c = 0; c < GRID; c += 1) {
    for (let r = 0; r <= GRID - len; r += 1) {
      const ln = [];
      for (let k = 0; k < len; k += 1) ln.push((r + k) * GRID + c);
      out.push(ln);
    }
  }
  // Ukośnie \
  for (let r = 0; r <= GRID - len; r += 1) {
    for (let c = 0; c <= GRID - len; c += 1) {
      const ln = [];
      for (let k = 0; k < len; k += 1) ln.push((r + k) * GRID + (c + k));
      out.push(ln);
    }
  }
  // Ukośnie /
  for (let r = 0; r <= GRID - len; r += 1) {
    for (let c = len - 1; c < GRID; c += 1) {
      const ln = [];
      for (let k = 0; k < len; k += 1) ln.push((r + k) * GRID + (c - k));
      out.push(ln);
    }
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
  for (let i = 0; i < board.length; i += 1) {
    if (board[i] === null) free.push(i);
  }
  if (free.length === 0) return -1;

  // 1) Natychmiastowa wygrana komputera (od Poz. 3+)
  if (level >= 3) {
    const winIdx = findWinningMove(board, 'C');
    if (winIdx >= 0 && Math.random() < clamp(0.45 + level * 0.06, 0.45, 0.96, 0.7)) {
      return winIdx;
    }
  }

  // 2) Blokowanie ruchu gracza (stopniowane łagodnie Poz. 1–10)
  const blockChance = clamp(0.18 + (level - 1) * 0.09, 0.18, 0.95, 0.5);
  const blockIdx = findWinningMove(board, 'P');
  if (blockIdx >= 0 && Math.random() < blockChance) {
    return blockIdx;
  }

  // 3) Lekka preferencja środkowych pól na wyższych poziomach
  if (level >= 5) {
    const centers = [5, 6, 9, 10].filter((idx) => board[idx] === null);
    if (centers.length > 0 && Math.random() < 0.65) {
      return centers[Math.floor(Math.random() * centers.length)];
    }
  }

  return free[Math.floor(Math.random() * free.length)];
}

function cellCenter(idx) {
  const c = idx % GRID;
  const r = Math.floor(idx / GRID);
  return {
    x: BOARD_X + c * CELL + CELL / 2,
    y: BOARD_Y + r * CELL + CELL / 2
  };
}

function resetBoard(now, api) {
  winLen = api.level <= 4 ? 3 : 4;
  linesCache = buildLines(winLen);
  board = Array(GRID * GRID).fill(null);
  turn = 'P';
  aiTimer = 0;
  resetTimer = 0;
  winLine = null;
  turnStartAt = now;
}

function isGoodTacticalMove(idx) {
  // Czy ruch gracza wydłuża własną linię albo blokuje linię komputera?
  for (let i = 0; i < linesCache.length; i += 1) {
    const ln = linesCache[i];
    if (!ln.includes(idx)) continue;
    let pCnt = 0;
    let cCnt = 0;
    for (let k = 0; k < ln.length; k += 1) {
      if (board[ln[k]] === 'P') pCnt += 1;
      if (board[ln[k]] === 'C') cCnt += 1;
    }
    if ((pCnt >= 2 && cCnt === 0) || cCnt >= winLen - 1) return true;
  }
  return false;
}

function drawO(ctx, cx, cy, col) {
  drawCircle(ctx, cx, cy, 28, null, col.target, 9);
}

function drawX(ctx, cx, cy, col) {
  const d = 24;
  ctx.save();
  try {
    ctx.strokeStyle = col.obstacle;
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - d, cy - d); ctx.lineTo(cx + d, cy + d);
    ctx.moveTo(cx + d, cy - d); ctx.lineTo(cx - d, cy + d);
    ctx.stroke();
  } finally {
    ctx.restore();
  }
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
    resetBoard(0, api);
  },

  onRoundStart(now, api) {
    resetBoard(now, api);
  },

  update(dt, now, api) {
    if (turn === 'OVER') {
      resetTimer -= dt;
      if (resetTimer <= 0) {
        resetBoard(now, api);
      }
      return;
    }

    if (turn === 'C') {
      aiTimer -= dt;
      if (aiTimer <= 0) {
        const move = pickComputerMove(api.level);
        if (move >= 0) {
          board[move] = 'C';
          const cWin = findWinningLine(board, 'C');
          if (cWin) {
            winLine = cWin;
            turn = 'OVER';
            resetTimer = 0.85;
            api.miss({ x: cellCenter(move).x, isCrowded: true });
            api.flash('col');
            return;
          }
          if (board.every((v) => v !== null)) {
            turn = 'OVER';
            resetTimer = 0.7;
            api.hit({ points: 1, x: CW / 2, isFusion: true, isCrowded: true });
            api.flash('hit');
            return;
          }
        }
        turn = 'P';
        turnStartAt = now;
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

    board[idx] = 'P';
    const pos = cellCenter(idx);
    const rtMs = turnStartAt > 0 ? Math.round(now - turnStartAt) : null;

    const pWin = findWinningLine(board, 'P');
    if (pWin) {
      winLine = pWin;
      turn = 'OVER';
      resetTimer = 0.85;
      api.hit({ points: 3, x: pos.x, rtMs, isFusion: true, isCrowded: true });
      api.flash('fusion');
      return;
    }

    if (board.every((v) => v !== null)) {
      turn = 'OVER';
      resetTimer = 0.7;
      api.hit({ points: 1, x: CW / 2, rtMs, isFusion: true, isCrowded: true });
      api.flash('hit');
      return;
    }

    if (isGoodTacticalMove(idx)) {
      api.hit({ points: 1, x: pos.x, rtMs, isCrowded: true });
      api.flash('hit');
    } else if (rtMs !== null) {
      api.rt(rtMs);
    }

    turn = 'C';
    aiTimer = 0.32;
  },

  draw(ctx, col, api) {
    // Neutralna siatka 4×4 (silna kotwica fuzji obuocznej)
    ctx.save();
    try {
      ctx.strokeStyle = col.anchorStrong;
      ctx.lineWidth = 3;
      ctx.strokeRect(BOARD_X, BOARD_Y, BOARD_SIZE, BOARD_SIZE);
      for (let i = 1; i < GRID; i += 1) {
        const vx = BOARD_X + i * CELL;
        const hy = BOARD_Y + i * CELL;
        ctx.beginPath();
        ctx.moveTo(vx, BOARD_Y); ctx.lineTo(vx, BOARD_Y + BOARD_SIZE);
        ctx.moveTo(BOARD_X, hy); ctx.lineTo(BOARD_X + BOARD_SIZE, hy);
        ctx.stroke();
      }
    } finally {
      ctx.restore();
    }

    // Dyskretny neutralny wskaźnik celu linii (3 lub 4)
    ctx.save();
    try {
      ctx.fillStyle = col.anchor;
      ctx.font = '700 15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`Ułóż ${winLen} w linii`, CW / 2, BOARD_Y - 14);
    } finally {
      ctx.restore();
    }

    // Znaki: Twoje kółka (Oko Lewe), komputera krzyżyki (Oko Prawe)
    for (let i = 0; i < board.length; i += 1) {
      if (!board[i]) continue;
      const pos = cellCenter(i);
      if (board[i] === 'P') drawO(ctx, pos.x, pos.y, col);
      else drawX(ctx, pos.x, pos.y, col);
    }

    // Zwycięska linia (neutralna kotwica obuoczna)
    if (winLine && winLine.length >= 2) {
      const a = cellCenter(winLine[0]);
      const b = cellCenter(winLine[winLine.length - 1]);
      ctx.save();
      try {
        ctx.strokeStyle = col.anchorStrong;
        ctx.lineWidth = 6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      } finally {
        ctx.restore();
      }
    }

    if (api.input.mode !== 'touch') {
      drawCrosshair(ctx, api.input.px, api.input.py, 14, col);
    }
  },

  drawCountdown(ctx, col, api) {
    ctx.save();
    try {
      ctx.strokeStyle = col.anchorStrong;
      ctx.lineWidth = 3;
      ctx.strokeRect(BOARD_X, BOARD_Y, BOARD_SIZE, BOARD_SIZE);
    } finally {
      ctx.restore();
    }
    if (api.input.mode !== 'touch') {
      drawCrosshair(ctx, api.input.px, api.input.py, 14, col);
    }
  },

  drawPreview(ctx, col) {
    ctx.save();
    try {
      ctx.strokeStyle = col.anchorStrong;
      ctx.lineWidth = 3;
      ctx.strokeRect(BOARD_X, BOARD_Y, BOARD_SIZE, BOARD_SIZE);
    } finally {
      ctx.restore();
    }
    const p1 = cellCenter(5); const p2 = cellCenter(10); const p3 = cellCenter(6);
    drawO(ctx, p1.x, p1.y, col);
    drawO(ctx, p2.x, p2.y, col);
    drawX(ctx, p3.x, p3.y, col);
  }
};
