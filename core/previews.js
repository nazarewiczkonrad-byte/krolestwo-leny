/**
 * Królestwo Leny v7.1 — Żywe Animowane Miniatury Canvas 2D dla 33 Gier + Krótkie Etykiety
 * Krok 12.3a | IntersectionObserver + ~20 fps (oszczędność baterii na telefonie)
 */

import { clamp, getActiveProfile, loadParentConfig } from './storage.js';
import {
  computePalette,
  drawStar,
  drawCircle,
  drawRoundedRect,
  drawSquare,
  drawTriangle,
  drawFusionTarget,
  drawMonoTimerRing,
  drawLandoltC,
  drawFacetedCrystal,
  drawStripedObstacle,
  drawCatPaddle,
  drawRocket,
  drawCuteFish,
  drawCuteMole
} from './optics.js';

export const PREV_W = 300;
export const PREV_H = 136;

const SHORT_HINTS = Object.freeze({
  catcher: '⭐ Łap • 🧱 Omijaj • ↔️',
  starflight: '🚀 Przelatuj • ⭐ Zbieraj • ↕️',
  snake: '🐍 Zbieraj • 🧱 Bez ścian • 🕹️',
  jumper: '🦘 Wskakuj na półki • 👆',
  racer: '🏎️ 3 Tory • 🧱 Omijaj • ↔️',
  hockey: '🏒 Strzelaj do bramki • 👆',
  crystals: '💎 Klikaj szybko • ❌ Omijaj',
  mole: '🐹 Łap z norki • ⚠️ Pułapki',
  memory: '🃏 Znajdź 2 pasujące karty',
  intruder: '🔍 Wskaż inny kształt • 👆',
  pairs: '🎴 Znajdź wspólny znak • 👆',
  sorter: '📦 Dopasuj do wzoru • ↔️',
  breaker: '🧱 Rozbij mur • 🛹 Odbijaj',
  slingshot: '🏹 Naciągnij i zburz wieżę',
  bubbles: '🫧 Celuj w pasujące bańki',
  archer: '🏀 Rzuć do kosza ponad murem',
  fishing: '🐟 Łów rybki • 🧱 Omijaj • ↕️',
  juggling: '🤹 Podbijaj gwiazdki • ↔️',
  maze: '🌀 Prowadź kulkę do mety',
  tetris: '🟪 Układaj pełne rzędy • ↔️',
  bridge: '🌉 Przytrzymaj i zbuduj most',
  keylock: '🗝️ Przenieś klucz do zamka',
  constellations: '✨ Połącz gwiazdy po kolei',
  tictactoe: '⭕ Ułóż linię kółek • 👆',
  gabor: '🌊 Wskaż kierunek prążków',
  flankers: '🔍 Gdzie jest ukryty prążek?',
  crowding: '🧱 Kierunek środkowego E',
  vernier: '📏 Czy linie są równe?',
  hunt: '🔎 Znajdź otwarte kółko C',
  mot: '✨ Śledź złote świetliki',
  contour: '🌀 Znajdź ukryty pierścień',
  motion: '🌬️ Którędy wieje wiatr?',
  reading: '📖 Znajdź ukrytą literę'
});

export function getShortGameHint(gameId) {
  return SHORT_HINTS[gameId] || '⭐ Zagraj rundę!';
}

function drawScene(ctx, gameId, col, t) {
  const W = PREV_W;
  const H = PREV_H;
  ctx.fillStyle = col.bg;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = col.anchorSoft;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(4, 4, W - 8, H - 8);

  const ph = (t % 3) / 3;
  switch (gameId) {
    case 'catcher': {
      const px = W * 0.5 + Math.sin(t * 2.1) * 76;
      const sy = ((t * 58) % (H - 36)) + 16;
      const oy = ((t * 48 + 52) % (H - 36)) + 16;
      drawStar(ctx, W * 0.34, sy, 12, col.target, null, 5, 2, t * 2);
      drawFusionTarget(ctx, W * 0.68, (sy + 42) % (H - 36) + 14, 13, col, 'star');
      drawStripedObstacle(ctx, W * 0.52, oy, 32, 14, col, 4);
      drawCatPaddle(ctx, px, H - 22, 68, 12, col);
      break;
    }
    case 'starflight': {
      const sy = H * 0.5 + Math.sin(t * 2.4) * 28;
      const gx = W - ((t * 85) % (W + 40));
      drawStripedObstacle(ctx, gx, 8, 18, 34, col, 4);
      drawStripedObstacle(ctx, gx, H - 42, 18, 34, col, 4);
      drawStar(ctx, gx + 9, H * 0.5, 11, col.target, null, 5, 2, t);
      ctx.save();
      ctx.translate(64, sy);
      ctx.scale(0.68, 0.68);
      drawRocket(ctx, 0, 0, col, t, 0, Math.cos(t * 2.4) * 0.14);
      ctx.restore();
      break;
    }
    case 'snake': {
      for (let i = 0; i < 6; i += 1) {
        const a = t * 2.4 - i * 0.32;
        drawCircle(ctx, W * 0.42 + Math.cos(a) * 52, H * 0.52 + Math.sin(a * 1.5) * 26, i === 0 ? 9 : 7, col.target, null);
      }
      drawFusionTarget(ctx, W * 0.78, H * 0.48, 12, col, 'circle');
      drawStripedObstacle(ctx, W * 0.18, H * 0.25, 26, 16, col, 4);
      break;
    }
    case 'jumper': {
      const jy = H - 36 - Math.abs(Math.sin(t * 3.4)) * 56;
      drawRoundedRect(ctx, 36, H - 26, 58, 10, 4, col.target, null);
      drawRoundedRect(ctx, 122, H - 52, 58, 10, 4, col.obstacle, null);
      drawRoundedRect(ctx, 208, H - 30, 58, 10, 4, col.target, null);
      drawCircle(ctx, 150 + Math.sin(t * 1.7) * 52, jy, 11, col.target, col.anchorStrong, 2);
      break;
    }
    case 'racer': {
      ctx.strokeStyle = col.anchorSoft;
      [W * 0.34, W * 0.66].forEach((lx) => { ctx.beginPath(); ctx.moveTo(lx, 10); ctx.lineTo(lx, H - 10); ctx.stroke(); });
      const laneX = [W * 0.2, W * 0.5, W * 0.8][Math.floor(t * 0.8) % 3];
      const oy = ((t * 72) % (H - 30)) + 12;
      drawStripedObstacle(ctx, W * 0.5 - 16, oy, 32, 14, col, 4);
      drawStar(ctx, W * 0.8, (oy + 45) % (H - 30) + 12, 11, col.target, null);
      drawRoundedRect(ctx, laneX - 13, H - 32, 26, 20, 6, col.target, col.anchorStrong, 2);
      break;
    }
    case 'hockey': {
      ctx.strokeStyle = col.anchorSoft;
      ctx.beginPath(); ctx.moveTo(10, H / 2); ctx.lineTo(W - 10, H / 2); ctx.stroke();
      const bx = W * 0.5 + Math.sin(t * 3.1) * 86;
      const by = H * 0.5 + Math.cos(t * 4.3) * 40;
      drawStripedObstacle(ctx, W * 0.5 + Math.cos(t * 2) * 50 - 22, 26, 44, 12, col, 4);
      drawCircle(ctx, bx, by, 9, col.target, null);
      drawCircle(ctx, W * 0.5 + Math.sin(t * 2) * 35, H - 26, 13, col.bg, col.anchorStrong, 2.5);
      drawCircle(ctx, W * 0.5 + Math.sin(t * 2) * 35, H - 26, 8, col.target, null);
      break;
    }
    case 'crystals': {
      const frac = 1 - ((t * 0.45) % 1);
      drawFacetedCrystal(ctx, 88, 66, 17, col.target, col.bg);
      drawMonoTimerRing(ctx, 88, 66, 23, frac, col.target, 2.5);
      drawFusionTarget(ctx, 212, 74, 16, col, 'diamond');
      drawCircle(ctx, 150 + Math.sin(t * 2.2) * 26, 52 + Math.cos(t * 2.2) * 18, 12, col.obstacle, null);
      break;
    }
    case 'mole': {
      const active = Math.floor(t * 1.4) % 3;
      [75, 150, 225].forEach((mx, idx) => {
        drawCircle(ctx, mx, 74, 24, col.bg, col.anchorSoft, 2);
        if (idx === active) {
          drawCuteMole(ctx, mx, 74, 14, col.target, col.bg, 1);
          drawMonoTimerRing(ctx, mx, 74, 27, 1 - ((t * 1.4) % 1), col.target, 2.5);
        } else if (idx === (active + 1) % 3) {
          drawTriangle(ctx, mx, 75, 13, col.obstacle, null);
        }
      });
      break;
    }
    case 'memory': {
      const flip = Math.floor(t * 1.2) % 2 === 0;
      [[90, 44, true], [150, 44, false], [210, 44, true], [150, 94, false]].forEach(([cx, cy, isL], i) => {
        drawRoundedRect(ctx, cx - 22, cy - 18, 44, 36, 7, col.bg, col.anchorStrong, 2);
        if (flip || i < 2) drawStar(ctx, cx, cy, 10, isL ? col.target : col.obstacle, null);
      });
      break;
    }
    case 'intruder': {
      for (let r = 0; r < 2; r += 1) {
        for (let c = 0; c < 4; c += 1) {
          const x = 60 + c * 60; const y = 46 + r * 44;
          if (r === 1 && c === 2) drawStar(ctx, x, y, 13 + Math.sin(t * 5) * 1.5, col.target, null);
          else drawCircle(ctx, x, y, 11, col.target, null);
        }
      }
      break;
    }
    case 'pairs': {
      drawRoundedRect(ctx, 24, 18, 114, 100, 12, col.bg, col.anchorStrong, 2);
      drawRoundedRect(ctx, 162, 18, 114, 100, 12, col.bg, col.anchorStrong, 2);
      drawStar(ctx, 64, 52, 12 + Math.sin(t * 4) * 1.5, col.target, null);
      drawSquare(ctx, 102, 82, 10, col.target, null);
      drawStar(ctx, 198, 78, 12 + Math.sin(t * 4) * 1.5, col.obstacle, null);
      drawTriangle(ctx, 240, 48, 10, col.obstacle, null);
      break;
    }
    case 'sorter': {
      drawRoundedRect(ctx, 18, 42, 46, 52, 8, col.bg, col.obstacle, 2.5);
      drawRoundedRect(ctx, W - 64, 42, 46, 52, 8, col.bg, col.obstacle, 2.5);
      drawDiamond(ctx, 41, 68, 11, col.obstacle, null);
      drawDiamond(ctx, W * 0.5 - Math.sin(t * 2) * 58, 68, 13, col.target, null);
      break;
    }
    case 'breaker': {
      for (let c = 0; c < 5; c += 1) {
        drawRoundedRect(ctx, 32 + c * 48, 18, 42, 14, 4, c % 2 === 0 ? col.target : col.obstacle, null);
        drawRoundedRect(ctx, 32 + c * 48, 36, 42, 14, 4, c % 2 === 1 ? col.target : col.obstacle, null);
      }
      const bx = W * 0.5 + Math.sin(t * 3) * 70;
      const by = 64 + Math.abs(Math.cos(t * 3.6)) * 36;
      drawCircle(ctx, bx, by, 7, col.target, null);
      drawRoundedRect(ctx, bx - 32, H - 22, 64, 10, 4, col.bg, col.anchorStrong, 2);
      drawRoundedRect(ctx, bx - 29, H - 20, 58, 5, 2, col.target, null);
      break;
    }
    case 'slingshot': {
      ctx.strokeStyle = col.anchorStrong; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(56, H - 20); ctx.lineTo(56, H - 56); ctx.stroke();
      const bx = 56 + ph * 185;
      const by = (H - 56) - Math.sin(ph * Math.PI) * 58;
      drawCircle(ctx, bx, by, 9, col.target, null);
      drawStripedObstacle(ctx, 224, H - 72, 26, 52, col, 4);
      break;
    }
    case 'bubbles': {
      [84, 118, 152, 186, 220].forEach((bx, i) => {
        drawCircle(ctx, bx, 34, 14, i % 2 === 0 ? col.target : col.obstacle, null);
      });
      const sy = H - 24 - ph * 68;
      drawCircle(ctx, 152, sy, 11, col.target, col.anchorStrong, 2);
      break;
    }
    case 'archer': {
      drawStripedObstacle(ctx, 142, 58, 16, 62, col, 4);
      drawRoundedRect(ctx, 224, 44, 42, 8, 3, col.anchorStrong, null);
      const bx = 46 + ph * 195;
      const by = 92 - Math.sin(ph * Math.PI) * 66;
      drawCircle(ctx, bx, by, 9, col.target, null);
      break;
    }
    case 'fishing': {
      ctx.strokeStyle = col.anchorSoft;
      ctx.beginPath(); ctx.moveTo(10, 34); ctx.lineTo(W - 10, 34); ctx.stroke();
      const hy = 72 + Math.sin(t * 2.2) * 26;
      ctx.strokeStyle = col.anchorStrong;
      ctx.beginPath(); ctx.moveTo(W * 0.5, 34); ctx.lineTo(W * 0.5, hy); ctx.stroke();
      drawCircle(ctx, W * 0.5, hy, 7, col.target, col.anchorStrong, 2);
      const fx = ((t * 58) % (W + 40)) - 20;
      drawCuteFish(ctx, fx, 94, 12, 1, col.target, col.bg, t * 12);
      drawStripedObstacle(ctx, W - fx, 60, 34, 14, col, 5);
      break;
    }
    case 'juggling': {
      const px = W * 0.5 + Math.sin(t * 2.8) * 58;
      drawStar(ctx, 102, 34 + Math.abs(Math.sin(t * 3.1)) * 62, 11, col.target, null);
      drawStar(ctx, 198, 34 + Math.abs(Math.cos(t * 2.7)) * 62, 11, col.target, null);
      drawStripedObstacle(ctx, 18, 48, 16, 44, col, 5);
      drawStripedObstacle(ctx, W - 34, 48, 16, 44, col, 5);
      drawRoundedRect(ctx, px - 34, H - 22, 68, 10, 4, col.target, col.anchorStrong, 2);
      break;
    }
    case 'maze': {
      drawStripedObstacle(ctx, 48, 22, 160, 14, col, 4);
      drawStripedObstacle(ctx, 92, 64, 160, 14, col, 4);
      drawStripedObstacle(ctx, 48, 104, 160, 14, col, 4);
      drawCircle(ctx, 44 + ph * 204, 48 + Math.sin(t * 3) * 8, 9, col.target, null);
      drawFusionTarget(ctx, W - 38, H - 30, 12, col, 'star');
      break;
    }
    case 'tetris': {
      ctx.strokeStyle = col.anchorSoft;
      ctx.strokeRect(86, 12, 128, H - 20);
      drawRoundedRect(ctx, 92, H - 30, 56, 18, 3, col.obstacle, null);
      drawRoundedRect(ctx, 152, H - 30, 56, 18, 3, col.target, null);
      const fy = 18 + ph * 64;
      drawRoundedRect(ctx, 126, fy, 46, 18, 3, col.target, null);
      break;
    }
    case 'bridge': {
      drawStripedObstacle(ctx, 18, H - 46, 74, 38, col, 4);
      drawStripedObstacle(ctx, W - 92, H - 46, 74, 38, col, 4);
      const len = 18 + Math.abs(Math.sin(t * 1.8)) * 96;
      drawRoundedRect(ctx, 92, H - 46, len, 10, 3, col.target, null);
      break;
    }
    case 'keylock': {
      const kx = 54 + Math.abs(Math.sin(t * 1.8)) * 165;
      drawCircle(ctx, kx, H / 2, 12, col.target, null);
      drawRoundedRect(ctx, kx + 8, H / 2 - 4, 24, 8, 3, col.target, null);
      drawRoundedRect(ctx, W - 64, H / 2 - 22, 38, 44, 8, col.bg, col.obstacle, 3);
      drawCircle(ctx, W - 45, H / 2, 7, col.obstacle, null);
      break;
    }
    case 'constellations': {
      const pts = [[54, 92], [116, 40], [186, 86], [244, 36]];
      ctx.strokeStyle = col.anchorStrong; ctx.lineWidth = 2;
      ctx.beginPath(); pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y))); ctx.stroke();
      pts.forEach(([x, y], i) => drawStar(ctx, x, y, 11, i % 2 === 0 ? col.target : col.obstacle, null));
      break;
    }
    case 'tictactoe': {
      ctx.strokeStyle = col.anchorSoft; ctx.lineWidth = 2;
      [112, 150, 188].forEach((x) => { ctx.beginPath(); ctx.moveTo(x, 18); ctx.lineTo(x, 118); ctx.stroke(); });
      [50, 84].forEach((y) => { ctx.beginPath(); ctx.moveTo(76, y); ctx.lineTo(224, y); ctx.stroke(); });
      drawCircle(ctx, 94, 34, 9, null, col.target, 3);
      drawCircle(ctx, 131, 67, 9, null, col.target, 3);
      drawCircle(ctx, 169, 101, 9, null, col.target, 3);
      drawSquare(ctx, 169, 34, 8, col.obstacle, null);
      drawSquare(ctx, 94, 101, 8, col.obstacle, null);
      break;
    }
    case 'gabor': {
      ctx.fillStyle = '#5f636b'; ctx.fillRect(6, 6, W - 12, H - 12);
      ctx.save(); ctx.translate(W / 2, H / 2); ctx.rotate(Math.sin(t * 0.9) * 0.6);
      for (let i = -3; i <= 3; i += 1) {
        const a = Math.exp(-(i * i) / 6) * 0.6;
        ctx.fillStyle = i % 2 === 0 ? `rgba(245,245,245,${a})` : `rgba(20,20,20,${a})`;
        ctx.fillRect(i * 9 - 4, -36, 8, 72);
      }
      ctx.restore();
      break;
    }
    case 'flankers': {
      ctx.fillStyle = '#5f636b'; ctx.fillRect(6, 6, W - 12, H - 12);
      const sideX = Math.floor(t) % 2 === 0 ? 86 : 214;
      [-28, 28].forEach((dx) => { ctx.fillStyle = '#1b1f29'; ctx.fillRect(sideX + dx - 5, 34, 10, 68); });
      ctx.fillStyle = 'rgba(245,210,107,0.65)'; ctx.fillRect(sideX - 4, 42, 8, 52);
      break;
    }
    case 'crowding': {
      ctx.fillStyle = '#5f636b'; ctx.fillRect(6, 6, W - 12, H - 12);
      ctx.fillStyle = '#181c26'; ctx.font = '900 28px monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const gap = 36 + Math.sin(t * 2) * 8;
      ctx.fillText('E', W / 2, H / 2);
      ctx.fillText('E', W / 2 - gap, H / 2); ctx.fillText('E', W / 2 + gap, H / 2);
      break;
    }
    case 'vernier': {
      ctx.fillStyle = '#5f636b'; ctx.fillRect(6, 6, W - 12, H - 12);
      const off = Math.sin(t * 2.1) * 14;
      ctx.fillStyle = '#f5d26b';
      ctx.fillRect(W / 2 - 4, 24, 8, 38);
      ctx.fillRect(W / 2 - 4 + off, 72, 8, 38);
      break;
    }
    case 'hunt': {
      ctx.fillStyle = '#5f636b'; ctx.fillRect(6, 6, W - 12, H - 12);
      [[75, 46], [150, 46], [225, 46], [112, 92], [188, 92]].forEach(([cx, cy], idx) => {
        if (idx === 3) drawLandoltC(ctx, cx, cy, 16, t * 1.4, '#f5d26b');
        else drawCircle(ctx, cx, cy, 13, null, '#1e2433', 6);
      });
      break;
    }
    case 'mot': {
      for (let i = 0; i < 5; i += 1) {
        const fx = W * 0.5 + Math.cos(t * 1.8 + i * 1.3) * 95;
        const fy = H * 0.5 + Math.sin(t * 2.3 + i * 1.7) * 38;
        drawCircle(ctx, fx, fy, 10, i < 2 ? col.target : col.anchorStrong, null);
      }
      break;
    }
    case 'contour': {
      ctx.fillStyle = '#5f636b'; ctx.fillRect(6, 6, W - 12, H - 12);
      ctx.strokeStyle = '#f5d26b'; ctx.lineWidth = 3;
      for (let i = 0; i < 10; i += 1) {
        const a = (Math.PI * 2 * i) / 10 + t * 0.3;
        const cx = W / 2 + Math.cos(a) * 36; const cy = H / 2 + Math.sin(a) * 36;
        ctx.beginPath();
        ctx.moveTo(cx - Math.sin(a) * 7, cy + Math.cos(a) * 7);
        ctx.lineTo(cx + Math.sin(a) * 7, cy - Math.cos(a) * 7);
        ctx.stroke();
      }
      break;
    }
    case 'motion': {
      for (let i = 0; i < 18; i += 1) {
        const x = ((i * 37 + t * 75) % (W - 24)) + 12;
        const y = ((i * 53) % (H - 24)) + 12;
        drawCircle(ctx, x, y, 3.2, col.target, null);
      }
      break;
    }
    case 'reading': {
      ctx.fillStyle = '#5f636b'; ctx.fillRect(6, 6, W - 12, H - 12);
      ctx.fillStyle = '#1b202c'; ctx.font = '800 22px system-ui,sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('b   d   p   b', W / 2, H * 0.38);
      ctx.fillText('p   b   d   q', W / 2, H * 0.68);
      drawCircle(ctx, W * 0.35 + Math.floor(t % 2) * 58, H * 0.38, 17, null, '#f5d26b', 2.5);
      break;
    }
    default: {
      drawStar(ctx, W / 2, H / 2, 24, col.target, null, 5, 2, t);
    }
  }
}

function drawDiamond(ctx, x, y, r, color) {
  ctx.save();
  try {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, y - r); ctx.lineTo(x + r * 0.78, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r * 0.78, y);
    ctx.closePath(); ctx.fill();
  } finally { ctx.restore(); }
}

/**
 * Podpina żywe animowane miniatury do wszystkich canvasów `[data-prev-game]` wewnątrz `container`.
 * Zwraca funkcję `destroy()` zatrzymującą pętle i observery.
 */
export function mountGamePreviews(container) {
  if (!container) return () => {};
  const canvases = [...container.querySelectorAll('canvas[data-prev-game]')];
  if (!canvases.length) return () => {};

  const cfg = loadParentConfig();
  const prof = getActiveProfile();
  const palRg = computePalette(prof, {
    level: 1, rightEyeContrast: cfg.rightEyeContrast, scaleTargetContrast: false,
    allowRoleRotation: cfg.allowRoleRotation, rolesSwapped: cfg.rolesSwapped,
    previewMode: 'anaglyph', therapyMode: 'dichoptic'
  });
  const palPatch = computePalette(prof, { level: 1, therapyMode: 'patch', previewMode: 'patch' });

  const entries = canvases.map((cv) => ({
    cv,
    ctx: cv.getContext('2d'),
    gameId: cv.dataset.prevGame,
    col: cv.dataset.prevMode === 'patch' ? palPatch : palRg,
    visible: typeof IntersectionObserver === 'undefined'
  }));

  // Natychmiastowy rysunek pierwszej klatki dla wszystkich widocznych lub oczekujących miniatur
  entries.forEach((e) => { if (e.ctx) drawScene(e.ctx, e.gameId, e.col, 0.4); });

  let io = null;
  if (typeof IntersectionObserver !== 'undefined') {
    io = new IntersectionObserver((items) => {
      for (const it of items) {
        const match = entries.find((e) => e.cv === it.target);
        if (match) match.visible = it.isIntersecting;
      }
    }, { threshold: 0.05 });
    entries.forEach((e) => io.observe(e.cv));
  }

  let destroyed = false;
  let rafId = null;
  let lastDrawMs = 0;

  function tick(nowMs) {
    if (destroyed) return;
    rafId = window.requestAnimationFrame(tick);
    if (document.hidden || (nowMs - lastDrawMs) < 50) return; // ~20 fps
    lastDrawMs = nowMs;
    const t = nowMs / 1000;
    for (let i = 0; i < entries.length; i += 1) {
      const e = entries[i];
      if (e.visible && e.ctx) drawScene(e.ctx, e.gameId, e.col, t);
    }
  }

  rafId = window.requestAnimationFrame(tick);

  return function destroy() {
    destroyed = true;
    if (rafId !== null) window.cancelAnimationFrame(rafId);
    io?.disconnect();
  };
}
