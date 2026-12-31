/**
 * Gra 31: Ukryty Pierścień — Contour Integration (Wyspa 5: Tryb Matowej Taśmy!)
 * v19.1 | BEZ okularów R/G | Field / Hess / Kovacs: integracja konturów w V1/V2
 * Naprawione: fizyczne CPD wg logicPxPerMm, krótsze ISI/Reveal (więcej zwrotów schodkowych!), schodki aż do 8%
 */

import { clamp } from '../core/storage.js';
import {
  CW,
  CH,
  cpdToWavelengthPx,
  createGaborCanvas,
  createPlStaircase,
  drawCircle
} from '../core/optics.js';

const CONTRAST_STEPS = Object.freeze([90, 76, 64, 54, 45, 37, 30, 24, 19, 15, 11, 8]);
const PATCH_SIZE = 44;
const ISI_MS = 200;
const REVEAL_MS = 260;
const MIN_RT_MS = 220;

const gaborCache = new Map();
let staircase = null;
let bgPatches = [];
let ringPatches = [];
let ringCenter = { x: 220, y: 270, r: 74 };
let targetZone = 0;
let zoneCount = 2;
let wlPx = 12;
let effCpd = 2.5;
let trialStartAt = 0;
let isiUntilEff = 0;
let revealUntilEff = 0;
let prevKeys = { left: false, right: false, up: false, down: false };

function syncSpatialCalibration(api) {
  const ppm = api.logicPxPerMm || api.pxPerMm || 3.78;
  const dist = api.distCm || 55;
  const wlInfo = cpdToWavelengthPx(2.5, ppm, dist);
  wlPx = clamp(wlInfo.wavelengthPx, 7, 18, 12);
  const mmPerDeg = 10 * clamp(dist, 25, 100, 55) * Math.tan(Math.PI / 180);
  effCpd = Number(((mmPerDeg * ppm) / wlPx).toFixed(2));
}

function getCachedGabor(contrastPct, gamma) {
  if (gaborCache.size > 48) gaborCache.clear();
  const key = `${contrastPct}_${wlPx.toFixed(1)}_${Number(gamma).toFixed(2)}`;
  if (!gaborCache.has(key)) {
    gaborCache.set(key, createGaborCanvas({
      sizePx: PATCH_SIZE,
      wavelengthPx: wlPx,
      sigmaPx: clamp(wlPx * 0.62, 5.5, 10.5, 7.4),
      angleRad: 0,
      contrastPct,
      bgLinearLum: 0.30,
      gamma: gamma || 2.2,
      phase: 0
    }));
  }
  return gaborCache.get(key);
}

function buildTrial(now, api, withIsi = true) {
  const lvl = api.level;
  zoneCount = lvl <= 4 ? 2 : 4;
  targetZone = Math.floor(Math.random() * zoneCount);

  const ringR = lvl <= 4 ? 76 : 64;
  const ringNodes = lvl <= 4 ? 10 : 9;
  const jitterRad = lvl >= 6 ? ((lvl - 5) * 2.2 * Math.PI) / 180 : 0;

  let rcx = CW / 2; let rcy = CH / 2;
  if (zoneCount === 2) {
    rcx = targetZone === 0 ? CW * 0.27 : CW * 0.73;
    rcy = CH * 0.53;
  } else {
    rcx = (targetZone % 2 === 0) ? CW * 0.27 : CW * 0.73;
    rcy = (targetZone < 2) ? CH * 0.33 : CH * 0.72;
  }
  ringCenter = { x: rcx, y: rcy, r: ringR };

  ringPatches = [];
  const baseAng = Math.random() * Math.PI * 2;
  for (let i = 0; i < ringNodes; i += 1) {
    const theta = baseAng + (i / ringNodes) * Math.PI * 2;
    const px = rcx + Math.cos(theta) * ringR;
    const py = rcy + Math.sin(theta) * ringR;
    const j = jitterRad > 0 ? (Math.random() - 0.5) * 2 * jitterRad : 0;
    ringPatches.push({ x: px, y: py, angle: theta + j });
  }

  bgPatches = [];
  const cols = lvl <= 4 ? 9 : 10;
  const rows = lvl <= 4 ? 5 : 6;
  const leftX = 64; const rightX = CW - 64;
  const topY = 74; const botY = CH - 34;
  const stepX = (rightX - leftX) / (cols - 1);
  const stepY = (botY - topY) / (rows - 1);

  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const gx = leftX + c * stepX + (Math.random() - 0.5) * stepX * 0.42;
      const gy = topY + r * stepY + (Math.random() - 0.5) * stepY * 0.42;
      if (ringPatches.some((rp) => Math.hypot(rp.x - gx, rp.y - gy) < 38)) continue;
      if (Math.abs(Math.hypot(gx - rcx, gy - rcy) - ringR) < 22) continue;
      bgPatches.push({ x: gx, y: gy, angle: Math.random() * Math.PI });
    }
  }

  isiUntilEff = withIsi ? now + ISI_MS : 0;
  trialStartAt = withIsi ? now + ISI_MS : now;
}

function zoneFromPointer(x, y) {
  if (zoneCount === 2) return x < CW / 2 ? 0 : 1;
  const col = x < CW / 2 ? 0 : 1;
  const row = y < CH / 2 ? 0 : 1;
  return row * 2 + col;
}

function submitZone(pickedZone, now, api) {
  if (now < isiUntilEff || now < revealUntilEff) return;
  const rtMs = Math.round(now - trialStartAt);
  if (rtMs < MIN_RT_MS) return;

  const ok = pickedZone === targetZone;
  if (ok) {
    api.hit({ points: 1, x: ringCenter.x, rtMs, isCrowded: true });
    api.flash('hit');
  } else {
    api.miss({ x: ringCenter.x, rtMs, isCrowded: true });
    api.flash('col');
  }
  staircase.step(ok);
  revealUntilEff = now + REVEAL_MS;
}

export default {
  id: 'contour',
  island: 5,
  mode: 'patch',
  isPlGame: true,
  scoringMode: 'staircase',
  preferredBg: 'gray',
  plKey: 'contour',
  plChoicesCount: 2,
  paceGroup: 'tactical',
  name: 'Ukryty Pierścień (Kontur)',
  tag: 'Taśma • Integracja V1/V2',
  icon: '🌀',
  desc: 'Wskaż część ekranu, w której paski łączą się w ukryty magiczny pierścień!',
  controls: 'tap',
  defaultDurationSec: 60,

  init(api) {
    gaborCache.clear();
    syncSpatialCalibration(api);
    staircase = createPlStaircase({
      values: CONTRAST_STEPS,
      seedValue: api.plSeedThreshold,
      downCount: 2,
      seedEaseMult: 1.45
    });
    prevKeys = { left: false, right: false, up: false, down: false };
    revealUntilEff = 0;
    buildTrial(0, api, false);
  },

  onRoundStart(now, api) {
    syncSpatialCalibration(api);
    buildTrial(now, api, false);
  },

  getPlMetrics() {
    return {
      metricName: 'contrastPct',
      value: staircase ? staircase.getThreshold() : null,
      cpd: effCpd
    };
  },

  getPlHudLabel() {
    return `Kontr.: ${staircase ? staircase.getCurrent() : '—'}%`;
  },

  onPointerDown(x, y, now, api) {
    submitZone(zoneFromPointer(x, y), now, api);
  },

  update(_dt, now, api) {
    if (revealUntilEff > 0 && now >= revealUntilEff) {
      revealUntilEff = 0;
      buildTrial(now, api, true);
      return;
    }
    const lk = Boolean(api.input.k.left);
    const rk = Boolean(api.input.k.right);
    if (zoneCount === 2) {
      if (lk && !prevKeys.left) { api.markActive('keyboard'); submitZone(0, now, api); }
      if (rk && !prevKeys.right) { api.markActive('keyboard'); submitZone(1, now, api); }
    }
    prevKeys.left = lk;
    prevKeys.right = rk;
  },

  draw(ctx, col, api) {
    ctx.save();
    try {
      ctx.strokeStyle = col.anchorSoft;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([8, 12]);
      ctx.beginPath();
      ctx.moveTo(CW / 2, 42); ctx.lineTo(CW / 2, CH - 20);
      if (zoneCount === 4) { ctx.moveTo(28, CH / 2); ctx.lineTo(CW - 28, CH / 2); }
      ctx.stroke();

      ctx.fillStyle = '#2d323d';
      ctx.font = '700 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(zoneCount === 2 ? 'Po której stronie (Lewo / Prawo) ukryty jest pierścień?' : 'Kliknij ćwiartkę, w której ukryty jest pierścień!', CW / 2, 44);
    } finally { ctx.restore(); }

    if (api.now < isiUntilEff) {
      drawCircle(ctx, CW / 2, CH / 2, 3.5, col.anchorStrong, null);
      return;
    }

    const patchCv = getCachedGabor(staircase ? staircase.getCurrent() : 76, api.gamma);
    const half = PATCH_SIZE / 2;

    const stamp = (p) => {
      ctx.save();
      try {
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        ctx.drawImage(patchCv, -half, -half);
      } finally { ctx.restore(); }
    };

    for (let i = 0; i < bgPatches.length; i += 1) stamp(bgPatches[i]);
    for (let i = 0; i < ringPatches.length; i += 1) stamp(ringPatches[i]);

    if (revealUntilEff > api.now) {
      drawCircle(ctx, ringCenter.x, ringCenter.y, ringCenter.r, null, '#f5d26b', 3);
    }
  },

  drawCountdown(ctx, col) {
    drawCircle(ctx, CW / 2, CH / 2, 40, null, col.anchorSoft, 2);
  },

  drawPreview(ctx) {
    const cv = getCachedGabor(82, 2.2);
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      ctx.save();
      try { ctx.translate(CW / 2 + Math.cos(a) * 68, 260 + Math.sin(a) * 68); ctx.rotate(a); ctx.drawImage(cv, -22, -22); }
      finally { ctx.restore(); }
    }
  }
};