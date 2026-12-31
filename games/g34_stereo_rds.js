/**
 * Gra 34: Tajemnica 3D — Dynamiczny Stereogram Losowych Kropek (DRDS, Okulary R/G)
 * v19.2 | Prawdziwa stereopsja dwuoczna w sekundach łuku (1200" -> 60")!
 * ZERO wskazówek jednoocznych: niezależna kompozycja kanału R i G + odświeżanie dynamiczne ~8 Hz.
 */

import { clamp } from '../core/storage.js';
import {
  CW,
  createPlStaircase,
  drawCircle,
  drawRoundedRect,
  drawShapeByName
} from '../core/optics.js';

const DISPARITY_ARCSEC_STEPS = Object.freeze([1200, 900, 680, 500, 360, 260, 180, 130, 90, 60]);
const RDS_W = 380;
const RDS_H = 248;
const RDS_CX = CW / 2;
const RDS_CY = 208;
const REFRESH_MS = 125; // ~8 Hz dynamiczne odświeżanie przeciwko śladom jednoocznym
const ISI_MS = 250;
const MIN_RT_MS = 250;

const SHAPES = Object.freeze([
  { id: 'star',     label: 'Gwiazdka', x: 96,  w: 146, keys: ['ArrowUp', 'KeyW'] },
  { id: 'square',   label: 'Kwadrat',  x: 256, w: 146, keys: ['ArrowLeft', 'KeyA'] },
  { id: 'triangle', label: 'Trójkąt',  x: 416, w: 146, keys: ['ArrowDown', 'KeyS'] },
  { id: 'heart',    label: 'Serce',    x: 576, w: 146, keys: ['ArrowRight', 'KeyD'] }
]);
const BTN_Y = 398;
const BTN_H = 92;

let staircase = null;
let targetShape = SHAPES[0];
let offCanvas = null;
let offCtx = null;
let imgData = null;
let shapeMask = null;
let noiseRow = null;
let lastRdsRefreshAt = -999;
let isiUntilEff = 0;
let trialStartAt = 0;
let prevKeyState = {};

function ensureBuffers() {
  if (!offCanvas) {
    offCanvas = document.createElement('canvas');
    offCanvas.width = RDS_W;
    offCanvas.height = RDS_H;
    offCtx = offCanvas.getContext('2d');
    imgData = offCtx ? offCtx.createImageData(RDS_W, RDS_H) : null;
  }
  if (!shapeMask) shapeMask = new Uint8Array(RDS_W * RDS_H);
  if (!noiseRow) noiseRow = new Float32Array(RDS_W + 96);
}

function pointInTargetShape(id, dx, dy, r) {
  if (id === 'square') {
    const h = r * 0.82;
    return Math.abs(dx) <= h && Math.abs(dy) <= h;
  }
  if (id === 'triangle') {
    if (dy < -r * 0.92 || dy > r * 0.80) return false;
    const t = (dy + r * 0.92) / (r * 1.72);
    return Math.abs(dx) <= t * r * 0.96;
  }
  if (id === 'heart') {
    const nx = dx / (r * 0.95);
    const ny = -dy / (r * 0.95) + 0.14;
    const v = nx * nx + ny * ny - 1;
    return (v * v * v - nx * nx * ny * ny * ny) <= 0;
  }
  // 5-ramienna gwiazdka
  const ang = Math.atan2(dy, dx) + Math.PI / 2;
  const dist = Math.hypot(dx, dy);
  const sector = (Math.PI * 2) / 5;
  const rel = ((ang % sector) + sector) % sector;
  const halfSec = sector / 2;
  const t = Math.abs(rel - halfSec) / halfSec; // 0 w dolinie, 1 na ramieniu
  const edgeR = r * (0.48 + 0.52 * t);
  return dist <= edgeR;
}

function rebuildShapeMask(level) {
  ensureBuffers();
  const r = Math.round(clamp(76 - (level - 1) * 2.2, 54, 78, 68));
  const cx = RDS_W / 2;
  const cy = RDS_H / 2;
  for (let y = 0; y < RDS_H; y += 1) {
    const dy = y - cy;
    const rowOff = y * RDS_W;
    for (let x = 0; x < RDS_W; x += 1) {
      shapeMask[rowOff + x] = pointInTargetShape(targetShape.id, x - cx, dy, r) ? 1 : 0;
    }
  }
}

function arcsecToLogicPx(arcsec, api) {
  const ppm = clamp(api.logicPxPerMm || api.pxPerMm, 1.0, 40.0, 3.78);
  const distCm = clamp(api.distCm, 25, 100, 38);
  const mm = (arcsec / 206264.8) * (distCm * 10);
  return clamp(mm * ppm, 0.7, 36, 4.0);
}

function sampleNoise(buf, pos) {
  const len = buf.length;
  const p = clamp(pos, 0, len - 2, 0);
  const i0 = Math.floor(p);
  const frac = p - i0;
  return buf[i0] * (1 - frac) + buf[i0 + 1] * frac;
}

function renderDynamicRdsFrame(col, api) {
  ensureBuffers();
  if (!offCtx || !imgData) return;

  const dispArcsec = staircase ? staircase.getCurrent() : 680;
  const dispPx = arcsecToLogicPx(dispArcsec, api);
  const halfD = dispPx * 0.5;
  const pad = 44;

  const bg = col.bgRgb || { r: 6, g: 6, b: 6 };
  const lCh = col.leftRgb || { r: 0, g: 28, b: 10 };
  const rCh = col.rightRgb || { r: 89, g: 0, b: 0 };
  const d = imgData.data;

  // Makro-piksele 2x2 w pionie z niezależną interpolacją poziomą subpikselową!
  for (let y = 0; y < RDS_H; y += 1) {
    if ((y & 1) === 0) {
      for (let i = 0; i < noiseRow.length; i += 2) {
        const bit = Math.random() < 0.5 ? 1 : 0;
        noiseRow[i] = bit;
        if (i + 1 < noiseRow.length) noiseRow[i + 1] = bit;
      }
    }

    const rowOff = y * RDS_W;
    for (let x = 0; x < RDS_W; x += 1) {
      const lxSrc = Math.round(clamp(x - halfD, 0, RDS_W - 1, x));
      const rxSrc = Math.round(clamp(x + halfD, 0, RDS_W - 1, x));

      const inLeftFg = shapeMask[rowOff + lxSrc] === 1;
      const inRightFg = shapeMask[rowOff + rxSrc] === 1;

      const lVal = inLeftFg ? sampleNoise(noiseRow, pad + x - dispPx) : noiseRow[pad + x];
      const rVal = inRightFg ? sampleNoise(noiseRow, pad + x) : noiseRow[pad + x];

      const o = (rowOff + x) * 4;
      d[o]     = Math.round(bg.r + rVal * (rCh.r - bg.r));
      d[o + 1] = Math.round(bg.g + lVal * (lCh.g - bg.g));
      d[o + 2] = Math.round(bg.b + lVal * (lCh.b - bg.b));
      d[o + 3] = 255;
    }
  }
  offCtx.putImageData(imgData, 0, 0);
}

function nextTrial(now, api, withIsi = true) {
  targetShape = SHAPES[Math.floor(Math.random() * SHAPES.length)];
  rebuildShapeMask(api.level);
  lastRdsRefreshAt = -999;
  isiUntilEff = withIsi ? now + ISI_MS : 0;
  trialStartAt = withIsi ? now + ISI_MS : now;
}

function submitChoice(shapeId, now, api) {
  if (now < isiUntilEff) return;
  const rtMs = Math.round(now - trialStartAt);
  if (rtMs < MIN_RT_MS) return;

  const ok = shapeId === targetShape.id;
  if (ok) {
    api.hit({ points: 2, x: RDS_CX, rtMs, isFusion: true });
    api.flash('hit');
  } else {
    api.miss({ x: RDS_CX, rtMs, isFusion: true });
    api.flash('col');
  }
  staircase.step(ok);
  nextTrial(now, api, true);
}

export default {
  id: 'stereo_rds',
  island: 4,
  mode: 'dichoptic',
  isPlGame: true,
  scoringMode: 'staircase',
  plKey: 'stereo_rds',
  plChoicesCount: 4,
  paceGroup: 'tactical',
  name: 'Tajemnica 3D (Stereo)',
  tag: 'Fuzja • Stereopsja 3D',
  icon: '🧊',
  desc: 'Patrz spokojnie na kropki w okularach R/G i rozpoznaj kształt wyskakujący w 3D!',
  controls: 'tap',
  defaultDurationSec: 60,

  init(api) {
    staircase = createPlStaircase({
      values: DISPARITY_ARCSEC_STEPS,
      seedValue: api.plSeedThreshold,
      downCount: 2,
      seedEaseMult: 1.45
    });
    prevKeyState = {};
    nextTrial(0, api, false);
  },

  onRoundStart(now, api) {
    nextTrial(now, api, false);
  },

  getPlMetrics() {
    return {
      metricName: 'stereoArcsec',
      value: staircase ? staircase.getThreshold() : null,
      cpd: null
    };
  },

  getPlHudLabel() {
    return `3D: ${staircase ? Math.round(staircase.getCurrent()) : '—'}"`;
  },

  onPointerDown(x, y, now, api) {
    if (y >= BTN_Y - 12 && y <= BTN_Y + BTN_H + 16) {
      for (let i = 0; i < SHAPES.length; i += 1) {
        const opt = SHAPES[i];
        if (x >= opt.x - 6 && x <= opt.x + opt.w + 6) {
          submitChoice(opt.id, now, api);
          return;
        }
      }
    }
  },

  update(_dt, now, api) {
    for (let i = 0; i < SHAPES.length; i += 1) {
      const opt = SHAPES[i];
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
    const x0 = RDS_CX - RDS_W / 2;
    const y0 = RDS_CY - RDS_H / 2;

    // Silna neutralna ramka fuzji obuocznej stabilizująca wergencję
    drawRoundedRect(ctx, x0 - 6, y0 - 6, RDS_W + 12, RDS_H + 12, 10, col.bg, col.anchorStrong, 3);

    if (api.now < isiUntilEff) {
      drawCircle(ctx, RDS_CX, RDS_CY, 5, col.anchorStrong, null);
    } else {
      if (api.now - lastRdsRefreshAt >= REFRESH_MS || lastRdsRefreshAt < 0) {
        lastRdsRefreshAt = api.now;
        renderDynamicRdsFrame(col, api);
      }
      if (offCanvas) ctx.drawImage(offCanvas, x0, y0);
      // Centralny neutralny punkcik fiksacji 2px (nie zdradza kształtu)
      drawCircle(ctx, RDS_CX, RDS_CY, 2.5, col.anchorStrong, null);
    }

    for (let i = 0; i < SHAPES.length; i += 1) {
      const opt = SHAPES[i];
      drawRoundedRect(ctx, opt.x, BTN_Y, opt.w, BTN_H, 16, col.bg, col.anchorStrong, 2.5);
      drawShapeByName(ctx, opt.id, opt.x + opt.w / 2, BTN_Y + BTN_H / 2 - 4, 24, col.anchorStrong, null);
    }

    ctx.save();
    try {
      ctx.fillStyle = col.anchorStrong;
      ctx.font = '700 13.5px system-ui, sans-serif';
      ctx.textAlign = 'center';
      const arc = staircase ? Math.round(staircase.getCurrent()) : 680;
      ctx.fillText(`Jaki kształt wyskakuje w 3D przed ekran? (głębia ${arc}")`, RDS_CX, 54);
    } finally { ctx.restore(); }
  },

  drawCountdown(ctx, col) {
    drawRoundedRect(ctx, RDS_CX - RDS_W / 2 - 6, RDS_CY - RDS_H / 2 - 6, RDS_W + 12, RDS_H + 12, 10, col.bg, col.anchorStrong, 3);
  },

  drawPreview(ctx, col) {
    drawRoundedRect(ctx, CW / 2 - 140, 140, 280, 180, 12, col.bg, col.anchorStrong, 3);
    for (let i = 0; i < 65; i += 1) {
      const x = CW / 2 - 124 + ((i * 37) % 248);
      const y = 156 + ((i * 53) % 148);
      drawCircle(ctx, x, y, 3, i % 2 === 0 ? col.left : col.right, null);
    }
    drawShapeByName(ctx, 'star', CW / 2, 230, 36, col.anchorStrong, null);
  }
};