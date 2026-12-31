/**
 * Gra 25: Łatki Gabora — Orientacja i Kontrast Progowy (Wyspa 5: Tryb Matowej Taśmy!)
 * v19.1 | BEZ okularów R/G | Gamma 2.2 + Dithering TPDF ±0.5 LSB + PEST 2-down/1-up
 * Naprawione: prawdziwe CPD (logicPxPerMm, brak zaniżania fali do 10 px!) + próg kontrastu aż do 1.5%!
 */

import { clamp } from '../core/storage.js';
import {
  CW,
  cpdToWavelengthPx,
  createGaborCanvas,
  createPlStaircase,
  drawCircle,
  drawRoundedRect
} from '../core/optics.js';

const CONTRAST_STEPS = Object.freeze([90, 72, 58, 46, 36, 28, 22, 17, 13, 10, 8, 6, 4, 2.5, 1.5]);
const CPD_BY_LEVEL = Object.freeze([1.5, 1.5, 2.2, 2.2, 3.0, 3.0, 4.0, 4.0, 5.2, 5.2]);
const PATCH_CX = CW / 2;
const PATCH_CY = 222;
const PATCH_SIZE = 216;
const ISI_MS = 250;
const MIN_RT_MS = 220;

const OPTIONS = Object.freeze([
  { id: 'diag_l', label: 'Lewo',   angleRad: -Math.PI / 4, x: 96,  w: 146, keys: ['ArrowLeft', 'KeyA'] },
  { id: 'vert',   label: 'Pion',   angleRad: 0,            x: 256, w: 146, keys: ['ArrowUp', 'KeyW'] },
  { id: 'horiz',  label: 'Poziom', angleRad: Math.PI / 2,  x: 416, w: 146, keys: ['ArrowDown', 'KeyS'] },
  { id: 'diag_r', label: 'Prawo',  angleRad: Math.PI / 4,  x: 576, w: 146, keys: ['ArrowRight', 'KeyD'] }
]);
const BTN_Y = 398;
const BTN_H = 92;

let staircase = null;
let targetOption = OPTIONS[1];
let patchCanvas = null;
let effCpd = 1.5;
let wavelengthPx = 28;
let isiUntilEff = 0;
let trialStartAt = 0;
let prevKeyState = {};

function syncSpatialCalibration(api) {
  const targetCpd = CPD_BY_LEVEL[Math.round(clamp(api.level, 1, 10, 1)) - 1];
  const ppm = api.logicPxPerMm || api.pxPerMm || 3.78;
  const dist = api.distCm || 55;
  const wlInfo = cpdToWavelengthPx(targetCpd, ppm, dist);
  wavelengthPx = clamp(wlInfo.wavelengthPx, 5.2, 56, 26);
  if (wavelengthPx !== wlInfo.wavelengthPx) {
    const mmPerDeg = 10 * clamp(dist, 25, 100, 55) * Math.tan(Math.PI / 180);
    effCpd = Number(((mmPerDeg * ppm) / wavelengthPx).toFixed(2));
  } else {
    effCpd = wlInfo.effectiveCpd;
  }
}

function buildPatch(api) {
  const contrastPct = staircase.getCurrent();
  const phase = Math.random() < 0.5 ? 0 : Math.PI;
  patchCanvas = createGaborCanvas({
    sizePx: PATCH_SIZE,
    wavelengthPx,
    sigmaPx: clamp(wavelengthPx * 0.95, 8, 52, 24),
    angleRad: targetOption.angleRad,
    contrastPct,
    bgLinearLum: 0.30,
    gamma: api.gamma || 2.2,
    phase
  });
}

function nextTrial(now, api, withIsi = true) {
  targetOption = OPTIONS[Math.floor(Math.random() * OPTIONS.length)];
  buildPatch(api);
  isiUntilEff = withIsi ? now + ISI_MS : 0;
  trialStartAt = withIsi ? now + ISI_MS : now;
}

function submitAnswer(optId, now, api) {
  if (now < isiUntilEff) return;
  const rtMs = Math.round(now - trialStartAt);
  if (rtMs < MIN_RT_MS) return;

  const ok = optId === targetOption.id;
  if (ok) {
    api.hit({ points: 1, x: PATCH_CX, rtMs });
    api.flash('hit');
  } else {
    api.miss({ x: PATCH_CX, rtMs });
    api.flash('col');
  }
  staircase.step(ok);
  nextTrial(now, api, true);
}

function drawOrientationGlyph(ctx, optId, cx, cy, r, color) {
  ctx.save();
  try {
    ctx.strokeStyle = color;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    const d = r * 0.72;
    const drawPair = (dx, dy) => {
      [-9, 0, 9].forEach((off) => {
        const len = Math.hypot(dx, dy) || 1;
        const nx = (-dy / len) * off;
        const ny = (dx / len) * off;
        ctx.beginPath();
        ctx.moveTo(cx - dx + nx, cy - dy + ny);
        ctx.lineTo(cx + dx + nx, cy + dy + ny);
        ctx.stroke();
      });
    };
    if (optId === 'vert') drawPair(0, d);
    else if (optId === 'horiz') drawPair(d, 0);
    else if (optId === 'diag_r') drawPair(d * 0.72, -d * 0.72);
    else drawPair(d * 0.72, d * 0.72);
  } finally {
    ctx.restore();
  }
}

export default {
  id: 'gabor',
  island: 5,
  mode: 'patch',
  isPlGame: true,
  scoringMode: 'staircase',
  preferredBg: 'gray',
  plKey: 'gabor',
  plChoicesCount: 4,
  paceGroup: 'tactical',
  name: 'Łatki Gabora',
  tag: 'Taśma • Kontrast PL',
  icon: '🌊',
  desc: 'Wskaż kierunek miękkich prążków (pion, poziom lub skos). Kontrast dopasowuje się do Twojego oka!',
  controls: 'tap',
  defaultDurationSec: 60,

  init(api) {
    syncSpatialCalibration(api);
    staircase = createPlStaircase({
      values: CONTRAST_STEPS,
      seedValue: api.plSeedThreshold,
      downCount: 2,
      seedEaseMult: 1.55
    });
    prevKeyState = {};
    nextTrial(0, api, false);
  },

  onRoundStart(now, api) {
    syncSpatialCalibration(api);
    nextTrial(now, api, false);
  },

  getPlMetrics() {
    return {
      metricName: 'contrastPct',
      value: staircase ? staircase.getThreshold() : null,
      cpd: effCpd
    };
  },

  getPlHudLabel() {
    if (!staircase) return 'Kontr.: —%';
    const v = staircase.getCurrent();
    return `Kontr.: ${v < 5 ? v.toFixed(1) : Math.round(v)}%`;
  },

  onPointerDown(x, y, now, api) {
    if (y >= BTN_Y - 12 && y <= BTN_Y + BTN_H + 16) {
      for (let i = 0; i < OPTIONS.length; i += 1) {
        const opt = OPTIONS[i];
        if (x >= opt.x - 6 && x <= opt.x + opt.w + 6) {
          submitAnswer(opt.id, now, api);
          return;
        }
      }
    }
  },

  update(_dt, now, api) {
    for (let i = 0; i < OPTIONS.length; i += 1) {
      const opt = OPTIONS[i];
      const pressed = opt.keys.some((k) => {
        if (k === 'ArrowLeft' || k === 'KeyA') return api.input.k.left;
        if (k === 'ArrowUp' || k === 'KeyW') return api.input.k.up;
        if (k === 'ArrowDown' || k === 'KeyS') return api.input.k.down;
        if (k === 'ArrowRight' || k === 'KeyD') return api.input.k.right;
        return false;
      });
      if (pressed && !prevKeyState[opt.id]) {
        api.markActive('keyboard');
        submitAnswer(opt.id, now, api);
      }
      prevKeyState[opt.id] = pressed;
    }
  },

  draw(ctx, col, api) {
    drawCircle(ctx, PATCH_CX, PATCH_CY, PATCH_SIZE * 0.5 + 8, null, col.anchorSoft, 1.5);

    if (api.now < isiUntilEff) {
      drawCircle(ctx, PATCH_CX, PATCH_CY, 3.5, col.anchorStrong, null);
    } else if (patchCanvas) {
      ctx.drawImage(patchCanvas, PATCH_CX - PATCH_SIZE / 2, PATCH_CY - PATCH_SIZE / 2);
    }

    for (let i = 0; i < OPTIONS.length; i += 1) {
      const opt = OPTIONS[i];
      drawRoundedRect(ctx, opt.x, BTN_Y, opt.w, BTN_H, 16, 'rgba(32,37,48,0.82)', '#cbd5e6', 2);
      drawOrientationGlyph(ctx, opt.id, opt.x + opt.w / 2, BTN_Y + BTN_H / 2, 26, '#f2eee4');
    }

    ctx.save();
    try {
      ctx.fillStyle = '#2d323d';
      ctx.font = '700 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`Jaki kierunek mają prążki? (${effCpd.toFixed(1)} CPD)`, PATCH_CX, 64);
    } finally {
      ctx.restore();
    }
  },

  drawCountdown(ctx, col) {
    drawCircle(ctx, PATCH_CX, PATCH_CY, PATCH_SIZE * 0.5 + 8, null, col.anchorSoft, 1.5);
  },

  drawPreview(ctx, col) {
    const sample = createGaborCanvas({
      sizePx: 180, wavelengthPx: 26, sigmaPx: 24, angleRad: Math.PI / 4, contrastPct: 78, bgLinearLum: 0.30, gamma: 2.2
    });
    ctx.drawImage(sample, CW / 2 - 90, 170);
    drawCircle(ctx, CW / 2, 260, 96, null, col.anchorSoft, 2);
  }
};