/**
 * Gra 20: Mini-Tetris 45s (Wyspa 4: Fuzja Obuoczna i Logika)
 * Krok 5.8 | Prosta, czysta plansza dichoptyczna | 10 Poziomów (szeroka studnia 6×10!)
 *
 * Fuzja Obuoczna:
 * - Klocki spadają naprzemiennie w kanale Oka Lewego (Zielony), Oka Prawego (Czerwony)
 *   oraz jako Klocki Fuzji (ramka P + rdzeń L)!
 * - Czyszczenie pełnego 6-kolumnowego rzędu wymaga widzenia całego stosu obojgiem oczu!
 */

import { clamp } from '../core/storage.js';
import {
  CW,
  CH,
  drawRoundedRect
} from '../core/optics.js';

const COLS = 6;
const ROWS = 10;
const CELL = 44;
const WELL_W = COLS * CELL; // 264 px
const WELL_H = ROWS * CELL; // 440 px
const WELL_X = Math.floor((CW - WELL_W) / 2);
const WELL_Y = 48;

// Proste, przyjazne kształty dla 8-latki na szerokiej 6-kolumnowej studni
const SHAPES = Object.freeze([
  [[1]],                       // 1x1
  [[1, 1]],                    // 2x1
  [[1, 1, 1]],                 // 3x1
  [[1, 0], [1, 1]],            // małe L
  [[1, 1], [1, 1]],            // kwadrat 2x2
  [[1, 1, 1], [0, 1, 0]]       // małe T (Poz. 4+)
]);

let board = [];          // [row][col] = null | 'left' | 'right' | 'fusion'
let current = null;      // { mat, c, r, channel }
let nextPiece = null;    // { mat, channel }
let pieceSeq = 0;
let dropAccum = 0;
let dropInterval = 0.85;
let prevLeft = false;
let prevRight = false;
let prevRot = false;
let prevDown = false;
let lineStartAt = 0;

function rotateMatrix(mat) {
  const rows = mat.length;
  const cols = mat[0].length;
  const out = Array.from({ length: cols }, () => Array(rows).fill(0));
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      out[c][rows - 1 - r] = mat[r][c];
    }
  }
  return out;
}

function makePiece(level) {
  pieceSeq += 1;
  const maxShapes = level <= 3 ? 5 : SHAPES.length;
  const baseMat = SHAPES[Math.floor(Math.random() * maxShapes)];
  const mat = baseMat.map((row) => [...row]);
  // Naprzemiennie L / P oraz co 4. klocek dwukolorowy Fuzji!
  const channel = pieceSeq % 4 === 0 ? 'fusion' : (pieceSeq % 2 === 1 ? 'left' : 'right');
  return { mat, channel };
}

function fits(mat, offC, offR) {
  for (let r = 0; r < mat.length; r += 1) {
    for (let c = 0; c < mat[r].length; c += 1) {
      if (!mat[r][c]) continue;
      const nc = offC + c;
      const nr = offR + r;
      if (nc < 0 || nc >= COLS || nr >= ROWS) return false;
      if (nr >= 0 && board[nr][nc] !== null) return false;
    }
  }
  return true;
}

function spawnPiece(api) {
  if (!nextPiece) nextPiece = makePiece(api.level);
  const p = nextPiece;
  nextPiece = makePiece(api.level);
  const startC = Math.floor((COLS - p.mat[0].length) / 2);
  current = { mat: p.mat, c: startC, r: 0, channel: p.channel };

  // Bezpiecznik przepełnienia studni: usuń górne rzędy i kontynuuj rundę
  if (!fits(current.mat, current.c, current.r)) {
    api.col({ x: CW / 2 });
    api.miss({ x: CW / 2, isCrowded: true });
    api.flash('col');
    for (let r = 0; r < 5; r += 1) {
      board[r].fill(null);
    }
  }
}

function lockPiece(now, api) {
  if (!current) return;
  for (let r = 0; r < current.mat.length; r += 1) {
    for (let c = 0; c < current.mat[r].length; c += 1) {
      if (!current.mat[r][c]) continue;
      const br = current.r + r;
      const bc = current.c + c;
      if (br >= 0 && br < ROWS && bc >= 0 && bc < COLS) {
        board[br][bc] = current.channel;
      }
    }
  }

  const placedFusion = current.channel === 'fusion';
  const placedX = WELL_X + (current.c + current.mat[0].length / 2) * CELL;

  // Sprawdź pełne 6-kolumnowe rzędy
  let cleared = 0;
  let mixedEyesRow = false;
  for (let r = ROWS - 1; r >= 0; r -= 1) {
    if (board[r].every((cell) => cell !== null)) {
      const hasL = board[r].some((cell) => cell === 'left' || cell === 'fusion');
      const hasR = board[r].some((cell) => cell === 'right' || cell === 'fusion');
      if (hasL && hasR) mixedEyesRow = true;
      board.splice(r, 1);
      board.unshift(Array(COLS).fill(null));
      cleared += 1;
      r += 1;
    }
  }

  if (cleared > 0) {
    const rtMs = lineStartAt > 0 ? Math.round(now - lineStartAt) : null;
    lineStartAt = now;
    api.hit({
      points: cleared * 3,
      x: CW / 2,
      rtMs,
      isFusion: mixedEyesRow || placedFusion,
      isCrowded: true
    });
    api.flash('fusion');
  } else if (placedFusion) {
    api.hit({ points: 2, x: placedX, isFusion: true });
    api.flash('hit');
  }

  spawnPiece(api);
}

function tryMove(dc, dr, now, api) {
  if (!current) return false;
  if (fits(current.mat, current.c + dc, current.r + dr)) {
    current.c += dc;
    current.r += dr;
    return true;
  }
  if (dr > 0) {
    lockPiece(now, api);
  }
  return false;
}

function tryRotate() {
  if (!current) return;
  const rot = rotateMatrix(current.mat);
  if (fits(rot, current.c, current.r)) {
    current.mat = rot;
  } else if (fits(rot, current.c - 1, current.r)) {
    current.c -= 1;
    current.mat = rot;
  } else if (fits(rot, current.c + 1, current.r)) {
    current.c += 1;
    current.mat = rot;
  }
}

function drawCell(ctx, x, y, size, channel, col) {
  const pad = 2;
  if (channel === 'fusion') {
    drawRoundedRect(ctx, x + pad, y + pad, size - pad * 2, size - pad * 2, 7, col.bg, col.obstacle, 3.5);
    drawRoundedRect(ctx, x + pad + 7, y + pad + 7, size - (pad + 7) * 2, size - (pad + 7) * 2, 4, col.target, null);
  } else {
    drawRoundedRect(ctx, x + pad, y + pad, size - pad * 2, size - pad * 2, 7, channel === 'left' ? col.target : col.obstacle, null);
  }
}

export default {
  id: 'tetris',
  island: 4,
  paceGroup: 'tactical',
  name: 'Mini-Tetris 45s',
  tag: 'Fuzja • Klocki',
  icon: '🟪',
  desc: 'Układaj pełne rzędy w szerokiej 6-kolumnowej studni z klocków Oka Lewego, Prawego i Fuzji!',
  controls: 'x',
  defaultDurationSec: 45,

  init(api) {
    board = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
    pieceSeq = 0;
    dropAccum = 0;
    dropInterval = clamp(0.95 - (api.level - 1) * 0.068, 0.34, 0.95, 0.72);
    prevLeft = false;
    prevRight = false;
    prevRot = false;
    prevDown = false;
    lineStartAt = 0;

    // Od Poz. 3 zacznij od 1–2 mieszanych rzędów L/P z luką — szybka satysfakcja z czyszczenia!
    const preRows = api.level <= 2 ? 0 : (api.level <= 6 ? 1 : 2);
    for (let i = 0; i < preRows; i += 1) {
      const rr = ROWS - 1 - i;
      const gap = Math.floor(Math.random() * COLS);
      for (let c = 0; c < COLS; c += 1) {
        if (c === gap) continue;
        board[rr][c] = (c + i) % 2 === 0 ? 'left' : 'right';
      }
    }

    nextPiece = makePiece(api.level);
    spawnPiece(api);
  },

  onRoundStart(now) {
    lineStartAt = now;
  },

  onPointerDown(x, y, now, api) {
    // Proste strefy dotykowe wokół studni: Lewo / Prawo / Obrót / Opuszczanie
    if (x < WELL_X + 20) {
      tryMove(-1, 0, now, api);
    } else if (x > WELL_X + WELL_W - 20) {
      tryMove(1, 0, now, api);
    } else if (y > CH - 125) {
      tryMove(0, 1, now, api);
    } else {
      tryRotate();
    }
  },

  update(dt, now, api) {
    const lk = Boolean(api.input.k.left);
    const rk = Boolean(api.input.k.right);
    const uk = Boolean(api.input.k.up || api.input.k.space);
    const dk = Boolean(api.input.k.down);

    if (lk && !prevLeft) tryMove(-1, 0, now, api);
    if (rk && !prevRight) tryMove(1, 0, now, api);
    if (uk && !prevRot) tryRotate();
    prevLeft = lk;
    prevRight = rk;
    prevRot = uk;
    prevDown = dk;

    const effInterval = dk ? Math.min(0.085, dropInterval) : dropInterval;
    dropAccum += dt;
    if (dropAccum >= effInterval) {
      dropAccum -= effInterval;
      tryMove(0, 1, now, api);
    }
  },

  draw(ctx, col) {
    // Neutralna siatka studni 6×10 (silna kotwica fuzji obuocznej)
    ctx.save();
    try {
      ctx.strokeStyle = col.anchorSoft;
      ctx.lineWidth = 1;
      for (let c = 1; c < COLS; c += 1) {
        const lx = WELL_X + c * CELL;
        ctx.beginPath(); ctx.moveTo(lx, WELL_Y); ctx.lineTo(lx, WELL_Y + WELL_H); ctx.stroke();
      }
      for (let r = 1; r < ROWS; r += 1) {
        const ly = WELL_Y + r * CELL;
        ctx.beginPath(); ctx.moveTo(WELL_X, ly); ctx.lineTo(WELL_X + WELL_W, ly); ctx.stroke();
      }
    } finally {
      ctx.restore();
    }

    drawRoundedRect(ctx, WELL_X - 2, WELL_Y - 2, WELL_W + 4, WELL_H + 4, 8, null, col.anchorStrong, 3);

    // Ułożone klocki w studni
    for (let r = 0; r < ROWS; r += 1) {
      for (let c = 0; c < COLS; c += 1) {
        const ch = board[r][c];
        if (!ch) continue;
        drawCell(ctx, WELL_X + c * CELL, WELL_Y + r * CELL, CELL, ch, col);
      }
    }

    // Spadający klocek
    if (current) {
      for (let r = 0; r < current.mat.length; r += 1) {
        for (let c = 0; c < current.mat[r].length; c += 1) {
          if (!current.mat[r][c]) continue;
          drawCell(ctx, WELL_X + (current.c + c) * CELL, WELL_Y + (current.r + r) * CELL, CELL, current.channel, col);
        }
      }
    }

    // Neutralne podpowiedzi stref dotykowych (←, →) oraz okienko „Następny”
    ctx.save();
    try {
      ctx.fillStyle = col.anchorSoft;
      ctx.font = '700 32px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('←', WELL_X - 70, CH / 2);
      ctx.fillText('→', WELL_X + WELL_W + 70, CH / 2);

      // Okienko podglądu następnego klocka
      const bx = WELL_X + WELL_W + 36;
      const by = WELL_Y + 12;
      ctx.strokeStyle = col.anchorSoft;
      ctx.lineWidth = 2;
      ctx.strokeRect(bx, by, 118, 96);
    } finally {
      ctx.restore();
    }

    if (nextPiece) {
      const ps = 24;
      const pw = nextPiece.mat[0].length * ps;
      const ph = nextPiece.mat.length * ps;
      const ox = WELL_X + WELL_W + 36 + (118 - pw) / 2;
      const oy = WELL_Y + 12 + (96 - ph) / 2;
      for (let r = 0; r < nextPiece.mat.length; r += 1) {
        for (let c = 0; c < nextPiece.mat[r].length; c += 1) {
          if (!nextPiece.mat[r][c]) continue;
          drawCell(ctx, ox + c * ps, oy + r * ps, ps, nextPiece.channel, col);
        }
      }
    }
  },

  drawCountdown(ctx, col) {
    drawRoundedRect(ctx, WELL_X - 2, WELL_Y - 2, WELL_W + 4, WELL_H + 4, 8, null, col.anchorStrong, 3);
  },

  drawPreview(ctx, col) {
    drawRoundedRect(ctx, WELL_X - 2, WELL_Y - 2, WELL_W + 4, WELL_H + 4, 8, null, col.anchorStrong, 3);
    drawCell(ctx, WELL_X, WELL_Y + (ROWS - 1) * CELL, CELL, 'left', col);
    drawCell(ctx, WELL_X + CELL, WELL_Y + (ROWS - 1) * CELL, CELL, 'right', col);
    drawCell(ctx, WELL_X + CELL * 2, WELL_Y + (ROWS - 1) * CELL, CELL, 'fusion', col);
    drawCell(ctx, WELL_X + CELL * 3, WELL_Y + CELL * 3, CELL, 'left', col);
  }
};
