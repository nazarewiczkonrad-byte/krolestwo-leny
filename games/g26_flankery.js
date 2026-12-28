/**
 * Gra 26: Ukryty Prążek — Maskowanie Boczne 2AFC (Wyspa 5: Tryb Matowej Taśmy!)
 * Krok 6.5 (v4.0 PRO) | Styl Polat (2004) / Barollo (2017) | Kolinearne flankery 2λ/3λ/4λ
 *
 * 2 okienka (Lewo vs Prawo): w obu po 2 wyraźne flankery (82% kontrastu),
 * a tylko w JEDNYM między nimi chowa się słabszy środkowy prążek Gabora!
 * Dzięki korekcji Gamma 2.2 nie ma fałszywej jasnej plamki — trzeba zobaczyć prążki!
 */

import { clamp } from '../core/storage.js';
import {
  CW,
  CH,
  cpdToWavelengthPx,
  createGaborCanvas,
  createPlStaircase,
  drawCircle,
  drawRoundedRect
} from '../core/optics.js';

const CONTRAST_STEPS = Object.freeze([85, 68, 54, 43, 34, 27, 21, 16, 12, 9, 7]);
const CPD_BY_LEVEL = Object.freeze([1.8, 1.8, 2.4, 2.4, 3.0, 3.2, 3.8, 4.0, 4.6, 5.0]);
const LEFT_CX = 226;
const RIGHT_CX = 594;
const MID_CY = 228;
const PATCH_SIZE = 104;
const ISI_MS = 250;
const MIN_RT_MS = 220;

let staircase = null;
let targetSide = 'left';    // 'left' | 'right'
let axisAngle = 0;          // 0 = pionowe prążki (kolinearne w pionie), PI/2 = poziome
let flankerMultLambda = 3;
let wavelengthPx = 22;
let effCpd = 2.0;
let flankerCanvas = null;
let targetCanvas = null;
let isiUntilEff = 0;
let trialStartAt = 0;
let prevLeft = false;
let prevRight = false;

function getFlankerMult(level) {
  if (level <= 4) return 3;
  if (level <= 7) return 4;
  return [2, 3, 4][Math.floor(Math.random() * 3)];
}

function buildTrialCanvases(api) {
  const gamma = api.gamma || 2.2;
  const sigmaPx = clamp(wavelengthPx * 0.68, 9, 26, 15);
  const targetContrast = staircase.getCurrent();
  const phase = Math.random() < 0.5 ? 0 : Math.PI;

  flankerCanvas = createGaborCanvas({
    sizePx: PATCH_SIZE,
    wavelengthPx,
    sigmaPx,
    angleRad: axisAngle,
    contrastPct: 82,
    bgLinearLum: 0.30,
    gamma,
    phase: 0
  });

  targetCanvas = createGaborCanvas({
    sizePx: PATCH_SIZE,
    wavelengthPx,
    sigmaPx,
    angleRad: axisAngle,
    contrastPct: targetContrast,
    bgLinearLum: 0.30,
    gamma,
    phase
  });
}

function nextTrial(now, api, withIsi = true) {
  targetSide = Math.random() < 0.5 ? 'left' : 'right';
  axisAngle = (api.level >= 6 && Math.random() < 0.5) ? Math.PI / 2 : 0;
  flankerMultLambda = getFlankerMult(api.level);
  buildTrialCanvases(api);
  isiUntilEff = withIsi ? now + ISI_MS : 0;
  trialStartAt = withIsi ? now + ISI_MS : now;
}

function submitChoice(side, now, api) {
  if (now < isiUntilEff) return;
  const rtMs = Math.round(now - trialStartAt);
  if (rtMs < MIN_RT_MS) return;

  const ok = side === targetSide;
  const tx = targetSide === 'left' ? LEFT_CX : RIGHT_CX;
  if (ok) {
    api.hit({ points: 1, x: tx, rtMs, isCrowded: true });
    api.flash('hit');
  } else {
    api.miss({ x: tx, rtMs, isCrowded: true });
    api.flash('col');
  }
  staircase.step(ok);
  nextTrial(now, api, true);
}

function drawTriplet(ctx, cx, cy, hasTarget) {
  // Kolinearność: gdy prążki są pionowe (angle=0), flankery leżą NAD i POD celem;
  // gdy prążki są poziome (angle=PI/2), flankery leżą po LEWEJ i PRAWEJ stronie celu!
  const sep = clamp(Math.round(flankerMultLambda * wavelengthPx), 54, 118, 76);
  const half = PATCH_SIZE / 2;

  if (axisAngle === 0) {
    if (flankerCanvas) {
      ctx.drawImage(flankerCanvas, cx - half, cy - sep - half);
      ctx.drawImage(flankerCanvas, cx - half, cy + sep - half);
    }
  } else if (flankerCanvas) {
    ctx.drawImage(flankerCanvas, cx - sep - half, cy - half);
    ctx.drawImage(flankerCanvas, cx + sep - half, cy - half);
  }

  if (hasTarget && targetCanvas) {
    ctx.drawImage(targetCanvas, cx - half, cy - half);
  }
}

export default {
  id: 'flankers',
  island: 5,
  mode: 'patch',
  isPlGame: true,
  scoringMode: 'staircase',
  preferredBg: 'gray',
  plKey: 'flankers',
  plChoicesCount: 2,
  paceGroup: 'tactical',
  name: 'Ukryty Prążek (Flankery)',
  tag: 'Taśma • Polat PL',
  icon: '🔍',
  desc: 'Wskaż, po której stronie (Lewo czy Prawo) między dwoma mocnymi prążkami chowa się środkowy!',
  controls: 'tap',
  defaultDurationSec: 60,

  init(api) {
    const targetCpd = CPD_BY_LEVEL[Math.round(clamp(api.level, 1, 10, 1)) - 1];
    const wlInfo = cpdToWavelengthPx(targetCpd, api.pxPerMm || 3.78, api.distCm || 55);
    effCpd = wlInfo.effectiveCpd;
    wavelengthPx = clamp(wlInfo.wavelengthPx, 12, 34, 22);

    staircase = createPlStaircase({
      values: CONTRAST_STEPS,
      seedValue: api.plSeedThreshold,
      downCount: 2,
      seedEaseMult: 1.55
    });
    prevLeft = false;
    prevRight = false;
    nextTrial(0, api, false);
  },

  onRoundStart(now, api) {
    nextTrial(now, api, false);
  },

  getPlMetrics() {
    return {
      metricName: 'flankerContrastPct',
      value: staircase ? staircase.getThreshold() : null,
      cpd: effCpd
    };
  },

  getPlHudLabel() {
    return `Środek: ${staircase ? staircase.getCurrent() : '—'}% (${flankerMultLambda}λ)`;
  },

  onPointerDown(x, _y, now, api) {
    submitChoice(x < CW / 2 ? 'left' : 'right', now, api);
  },

  update(_dt, now, api) {
    const lk = Boolean(api.input.k.left);
    const rk = Boolean(api.input.k.right);
    if (lk && !prevLeft) { api.markActive('keyboard'); submitChoice('left', now, api); }
    if (rk && !prevRight) { api.markActive('keyboard'); submitChoice('right', now, api); }
    prevLeft = lk;
    prevRight = rk;
  },

  draw(ctx, col, api) {
    // Subtelne neutralne ramki obu okienek 2AFC
    drawRoundedRect(ctx, 56, 78, 340, 300, 20, null, col.anchorSoft, 1.5);
    drawRoundedRect(ctx, 424, 78, 340, 300, 20, null, col.anchorSoft, 1.5);

    if (api.now < isiUntilEff) {
      drawCircle(ctx, LEFT_CX, MID_CY, 3.5, col.anchorStrong, null);
      drawCircle(ctx, RIGHT_CX, MID_CY, 3.5, col.anchorStrong, null);
    } else {
      drawTriplet(ctx, LEFT_CX, MID_CY, targetSide === 'left');
      drawTriplet(ctx, RIGHT_CX, MID_CY, targetSide === 'right');
    }

    // Duże przyciski dotykowe na dole
    drawRoundedRect(ctx, 88, 404, 276, 82, 16, 'rgba(32,37,48,0.82)', '#cbd5e6', 2);
    drawRoundedRect(ctx, 456, 404, 276, 82, 16, 'rgba(32,37,48,0.82)', '#cbd5e6', 2);

    ctx.save();
    try {
      ctx.fillStyle = '#f2eee4';
      ctx.font = '800 24px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('← PO LEWEJ', LEFT_CX, 445);
      ctx.fillText('PO PRAWEJ →', RIGHT_CX, 445);

      ctx.fillStyle = '#2d323d';
      ctx.font = '700 13px system-ui, sans-serif';
      ctx.fillText(`Gdzie ukryty jest środkowy prążek? (${flankerMultLambda}λ • ${effCpd.toFixed(1)} CPD)`, CW / 2, 56);
    } finally {
      ctx.restore();
    }
  },

  drawCountdown(ctx, col) {
    drawRoundedRect(ctx, 56, 78, 340, 300, 20, null, col.anchorSoft, 1.5);
    drawRoundedRect(ctx, 424, 78, 340, 300, 20, null, col.anchorSoft, 1.5);
  },

  drawPreview(ctx) {
    const fl = createGaborCanvas({ sizePx: 96, wavelengthPx: 20, sigmaPx: 14, angleRad: 0, contrastPct: 82, bgLinearLum: 0.30, gamma: 2.2 });
    const tg = createGaborCanvas({ sizePx: 96, wavelengthPx: 20, sigmaPx: 14, angleRad: 0, contrastPct: 48, bgLinearLum: 0.30, gamma: 2.2 });
    ctx.drawImage(fl, LEFT_CX - 48, MID_CY - 70 - 48);
    ctx.drawImage(tg, LEFT_CX - 48, MID_CY - 48);
    ctx.drawImage(fl, LEFT_CX - 48, MID_CY + 70 - 48);
    ctx.drawImage(fl, RIGHT_CX - 48, MID_CY - 70 - 48);
    ctx.drawImage(fl, RIGHT_CX - 48, MID_CY + 70 - 48);
  }
};
