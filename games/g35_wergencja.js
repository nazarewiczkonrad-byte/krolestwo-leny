/**
 * Gra 35: Cyfrowe Tranaglify — Trening Wergencji Fuzyjnej (Okulary R/G)
 * v19.2 | Prawdziwe dioptrie pryzmatyczne (Δ): Konwergencja Base-Out (BO) i Dywergencja Base-In (BI)!
 * Kontrola tłumienia: Oko Lewe widzi 4 kształty, Oko Prawe widzi ramkę wyboru — trzeba złączyć oba kręgi!
 */

import { clamp } from '../core/storage.js';
import {
  CW,
  createPlStaircase,
  drawCircle,
  drawRoundedRect,
  drawShapeByName,
  drawStar,
  drawSquare,
  drawTriangle,
  drawHeart
} from '../core/optics.js';

const VERGENCE_PD_STEPS = Object.freeze([2, 4, 6, 8, 10, 12, 14, 16, 18, 20]);
const RING_CX = CW / 2;
const RING_CY = 216;
const RING_R = 92;
const ISI_MS = 260;
const MIN_RT_MS = 250;

const SLOTS = Object.freeze([
  { id: 'star',     dx: 0,   dy: -50, x: 96,  w: 146, keys: ['ArrowUp', 'KeyW'] },
  { id: 'square',   dx: -50, dy: 0,   x: 256, w: 146, keys: ['ArrowLeft', 'KeyA'] },
  { id: 'triangle', dx: 0,   dy: 50,  x: 416, w: 146, keys: ['ArrowDown', 'KeyS'] },
  { id: 'heart',    dx: 50,  dy: 0,   x: 576, w: 146, keys: ['ArrowRight', 'KeyD'] }
]);
const BTN_Y = 398;
const BTN_H = 92;

let staircase = null;
let targetSlot = SLOTS[0];
let vergenceDir = 'BO'; // 'BO' = Konwergencja (skrzyżowana), 'BI' = Dywergencja (nieskrzyżowana)
let isiUntilEff = 0;
let trialStartAt = 0;
let prevKeyState = {};

function nextTrial(now, api, withIsi = true) {
  targetSlot = SLOTS[Math.floor(Math.random() * SLOTS.length)];
  // Fizjologiczna proporcja BO vs BI: więcej konwergencji (BO), łagodna dywergencja (BI)
  const biChance = api.level >= 5 ? 0.35 : 0.22;
  vergenceDir = Math.random() < biChance ? 'BI' : 'BO';
  isiUntilEff = withIsi ? now + ISI_MS : 0;
  trialStartAt = withIsi ? now + ISI_MS : now;
}

function getEffectivePd(rawPd, dir) {
  return dir === 'BI' ? Math.min(12, Math.max(2, Math.round(rawPd * 0.6))) : rawPd;
}

function pdToHalfShiftPx(pd, api) {
  const ppm = clamp(api.logicPxPerMm || api.pxPerMm, 1.0, 40.0, 3.78);
  const distCm = clamp(api.distCm, 25, 100, 38);
  // 1 Δ = 0.1 * distCm mm separacji między okiem L i P
  const sepMm = pd * 0.1 * distCm;
  const maxHalfPx = CW * 0.5 - RING_R - 38;
  return clamp((sepMm * ppm) * 0.5, 4, maxHalfPx, 24);
}

function submitChoice(shapeId, now, api) {
  if (now < isiUntilEff) return;
  const rtMs = Math.round(now - trialStartAt);
  if (rtMs < MIN_RT_MS) return;

  const ok = shapeId === targetSlot.id;
  if (ok) {
    api.hit({ points: 2, x: RING_CX, rtMs, isFusion: true });
    api.flash('hit');
  } else {
    api.miss({ x: RING_CX, rtMs, isFusion: true });
    api.flash('col');
  }
  staircase.step(ok);
  nextTrial(now, api, true);
}

function drawSelectorFrame(ctx, cx, cy, r, color) {
  ctx.save();
  try {
    ctx.strokeStyle = color;
    ctx.lineWidth = 4;
    ctx.strokeRect(cx - r, cy - r, r * 2, r * 2);
  } finally { ctx.restore(); }
}

export default {
  id: 'vergence',
  island: 4,
  mode: 'dichoptic',
  isPlGame: true,
  scoringMode: 'staircase',
  plKey: 'vergence',
  plChoicesCount: 4,
  paceGroup: 'tactical',
  name: 'Złącz Kółka (Wergencja)',
  tag: 'Fuzja • Wergencja Δ',
  icon: '🔭',
  desc: 'Połącz zielone i czerwone kółko w jedno! Czerwona ramka wskaże kształt do kliknięcia.',
  controls: 'tap',
  defaultDurationSec: 60,

  init(api) {
    staircase = createPlStaircase({
      values: VERGENCE_PD_STEPS,
      seedValue: api.plSeedThreshold,
      downCount: 2,
      seedEaseMult: 0.70
    });
    prevKeyState = {};
    nextTrial(0, api, false);
  },

  onRoundStart(now, api) {
    nextTrial(now, api, false);
  },

  getPlMetrics() {
    return {
      metricName: 'vergencePd',
      value: staircase ? staircase.getThreshold() : null,
      cpd: null
    };
  },

  getPlHudLabel() {
    if (!staircase) return 'Zakres: —Δ';
    const eff = getEffectivePd(staircase.getCurrent(), vergenceDir);
    return `${vergenceDir}: ${eff} Δ`;
  },

  onPointerDown(x, y, now, api) {
    if (y >= BTN_Y - 12 && y <= BTN_Y + BTN_H + 16) {
      for (let i = 0; i < SLOTS.length; i += 1) {
        const opt = SLOTS[i];
        if (x >= opt.x - 6 && x <= opt.x + opt.w + 6) {
          submitChoice(opt.id, now, api);
          return;
        }
      }
    }
  },

  update(_dt, now, api) {
    for (let i = 0; i < SLOTS.length; i += 1) {
      const opt = SLOTS[i];
      const pressed = opt.keys.some((k) => {
        if (k === 'ArrowLeft' || k === 'KeyA') return api.input.k.left;
        if (k === 'ArrowUp' || k === 'KeyW') return api.input.k.up;
        if (k === 'ArrowDown' || k === 'KeyS') return api.input.k.down;
        if (k === 'ArrowRight' || k === 'KeyD') return api.input.k.right;
        return false;
      });
      if (pressed && !prevKeyState[opt.id]) {
        api.markActive('keyboard');
        submitChoice(opt.id, now, api);
      }
      prevKeyState[opt.id] = pressed;
    }
  },

  draw(ctx, col, api) {
    const rawPd = staircase ? staircase.getCurrent() : 4;
    const effPd = getEffectivePd(rawPd, vergenceDir);
    const halfPx = pdToHalfShiftPx(effPd, api);

    // BO (Konwergencja): Zielony (Oko L) po prawej, Czerwony (Oko P) po lewej (skrzyżowane)
    // BI (Dywergencja): Zielony (Oko L) po lewej, Czerwony (Oko P) po prawej (nieskrzyżowane)
    const sign = vergenceDir === 'BO' ? 1 : -1;
    const leftEyeX = RING_CX + sign * halfPx;
    const rightEyeX = RING_CX - sign * halfPx;

    if (api.now < isiUntilEff) {
      drawCircle(ctx, RING_CX, RING_CY, 5, col.anchorStrong, null);
    } else {
      // Kółko Oka Lewego (Zielony) + 4 kształty kontrolne
      drawCircle(ctx, leftEyeX, RING_CY, RING_R, null, col.left, 5);
      drawCircle(ctx, leftEyeX, RING_CY, 4, col.left, null);
      drawStar(ctx, leftEyeX + SLOTS[0].dx, RING_CY + SLOTS[0].dy, 15, col.left, null);
      drawSquare(ctx, leftEyeX + SLOTS[1].dx, RING_CY + SLOTS[1].dy, 14, col.left, null);
      drawTriangle(ctx, leftEyeX + SLOTS[2].dx, RING_CY + SLOTS[2].dy, 15, col.left, null);
      drawHeart(ctx, leftEyeX + SLOTS[3].dx, RING_CY + SLOTS[3].dy, 14, col.left, null);

      // Kółko Oka Prawego (Czerwony) + czerwona ramka wskazująca cel!
      drawCircle(ctx, rightEyeX, RING_CY, RING_R, null, col.right, 5);
      drawCircle(ctx, rightEyeX, RING_CY, 4, col.right, null);
      drawSelectorFrame(ctx, rightEyeX + targetSlot.dx, RING_CY + targetSlot.dy, 23, col.right);
    }

    for (let i = 0; i < SLOTS.length; i += 1) {
      const opt = SLOTS[i];
      drawRoundedRect(ctx, opt.x, BTN_Y, opt.w, BTN_H, 16, col.bg, col.anchorStrong, 2.5);
      drawShapeByName(ctx, opt.id, opt.x + opt.w / 2, BTN_Y + BTN_H / 2 - 4, 24, col.anchorStrong, null);
    }

    ctx.save();
    try {
      ctx.fillStyle = col.anchorStrong;
      ctx.font = '700 13.5px system-ui, sans-serif';
      ctx.textAlign = 'center';
      const dirTxt = vergenceDir === 'BO' ? 'Zbieżność (BO)' : 'Rozbieżność (BI)';
      ctx.fillText(`Połącz oba kółka w jedno! Który kształt zaznacza czerwona ramka? (${dirTxt} ${effPd} Δ)`, RING_CX, 54);
    } finally { ctx.restore(); }
  },

  drawCountdown(ctx, col) {
    drawCircle(ctx, RING_CX, RING_CY, RING_R, null, col.anchorSoft, 3);
  },

  drawPreview(ctx, col) {
    drawCircle(ctx, CW / 2 + 26, 230, 74, null, col.left, 5);
    drawStar(ctx, CW / 2 + 26, 190, 14, col.left, null);
    drawCircle(ctx, CW / 2 - 26, 230, 74, null, col.right, 5);
    drawSelectorFrame(ctx, CW / 2 - 26, 190, 20, col.right);
  }
};