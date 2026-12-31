/**
 * Królestwo Leny v19.1 — Silnik optyki R/G + Paleta „Matowa Taśma” + Psychofizyka Subpikselowa
 * Gamma 2.2 + Dithering TPDF ±0.5 LSB + Subpikselowe bary Verniera + Landolt C Dithered + Zero Crosstalk
 */

import { clamp, STORAGE_LIMITS } from './storage.js';

export const CW = 820;
export const CH = 520;
export const CARD_WIDTH_MM = 85.6;

export const LEVEL_BASE_DIAMETERS = Object.freeze([64, 56, 49, 42, 36, 36, 36, 36, 36, 36]);
export const LEVEL_TARGET_CONTRAST = Object.freeze([100, 95, 90, 85, 80, 80, 80, 80, 80, 80]);

// Modyfikatory Mistrzowskie (Poziomy 6–10) dla 24 gier akcji R/G (wyłączone w 9 sterylnych grach PL!)
export const MASTER_MODIFIERS = Object.freeze({
  6:  { id: 'fusion_wave', name: 'Fala Fuzji',       badge: '👑 Fala Fuzji',       intervalSec: 9.5, count: 1, bonusPts: 15, wobbleAmp: 0,  speed: 98 },
  7:  { id: 'pulse_orb',   name: 'Skoczna Gwiazda',  badge: '👑 Skoczna Fuzja',    intervalSec: 9.0, count: 1, bonusPts: 18, wobbleAmp: 34, speed: 112 },
  8:  { id: 'twin_stars',  name: 'Bliźniacza Fuzja', badge: '👑 Bliźniacze Gwiazdy', intervalSec: 10.5, count: 2, bonusPts: 15, wobbleAmp: 18, speed: 106 },
  9:  { id: 'drift_gate',  name: 'Szybki Przelot',   badge: '👑 Szybka Fuzja',     intervalSec: 8.2, count: 1, bonusPts: 20, wobbleAmp: 42, speed: 132 },
  10: { id: 'royal_crown', name: 'Królewska Fuzja',  badge: '👑 Królewska Fuzja',  intervalSec: 7.8, count: 2, bonusPts: 25, wobbleAmp: 38, speed: 138 }
});

export function getMasterModifier(level) {
  const lvl = Math.round(clamp(level, STORAGE_LIMITS.MIN_LEVEL, STORAGE_LIMITS.MAX_LEVEL, 1));
  return MASTER_MODIFIERS[lvl] || null;
}

export function rgbToCss(rgb) {
  return `rgb(${Math.round(clamp(rgb?.r, 0, 255, 0))}, ${Math.round(clamp(rgb?.g, 0, 255, 0))}, ${Math.round(clamp(rgb?.b, 0, 255, 0))})`;
}

export function linearToSrgbByte(lin, gamma = 2.2, dither = 0) {
  const g = clamp(gamma, STORAGE_LIMITS.MIN_GAMMA, STORAGE_LIMITS.MAX_GAMMA, 2.2);
  return Math.round(clamp(Math.pow(clamp(lin, 0, 1, 0.3), 1 / g) * 255 + dither, 0, 255, 148));
}

export function getLinearGrayByte(linearLum = 0.30, gamma = 2.2) { return linearToSrgbByte(linearLum, gamma, 0); }

export function mixChannel(bgRgb, channel, contrastPct = 100) {
  const f = (clamp(channel?.luminance, 10, 100, 100) / 100) * (clamp(contrastPct, 0, 100, 100) / 100);
  return {
    r: Math.round(clamp(bgRgb.r + (channel.r - bgRgb.r) * f, 0, 255, bgRgb.r)),
    g: Math.round(clamp(bgRgb.g + (channel.g - bgRgb.g) * f, 0, 255, bgRgb.g)),
    b: Math.round(clamp(bgRgb.b + (channel.b - bgRgb.b) * f, 0, 255, bgRgb.b))
  };
}

export function getTargetContrastPct(level, scaleTargetContrast = true) {
  if (!scaleTargetContrast) return 100;
  return LEVEL_TARGET_CONTRAST[Math.round(clamp(level, STORAGE_LIMITS.MIN_LEVEL, STORAGE_LIMITS.MAX_LEVEL, 1)) - 1];
}

export function getLevelProfile(level) {
  const lvl = Math.round(clamp(level, STORAGE_LIMITS.MIN_LEVEL, STORAGE_LIMITS.MAX_LEVEL, 1));
  const idx = lvl - 1;
  return {
    level: lvl,
    tier: lvl <= 5 ? 'basic' : 'master',
    baseDiameter: LEVEL_BASE_DIAMETERS[idx],
    targetContrastPct: LEVEL_TARGET_CONTRAST[idx],
    speedMult: Number((0.76 + idx * 0.10).toFixed(2)),
    densityMult: Number((0.72 + idx * 0.115).toFixed(2)),
    fusionChance: Number(clamp(0.10 + idx * 0.022, 0.10, 0.30, 0.15).toFixed(3)),
    modifier: getMasterModifier(lvl)
  };
}

export function computePxPerMmFromCard(cardWidthCssPx) {
  const w = Number(cardWidthCssPx);
  if (!Number.isFinite(w) || w <= 0) return 3.78;
  return Number(clamp(w / CARD_WIDTH_MM, STORAGE_LIMITS.MIN_PX_PER_MM, STORAGE_LIMITS.MAX_PX_PER_MM, 3.78).toFixed(3));
}

/**
 * Przelicza kalibrację karty (px CSS / mm) na gęstość logicznych pikseli matrycy CW (820×520) na mm.
 * Zapewnia identyczne fizyczne mm oraz CPD niezależnie od przekątnej ekranu (Xiaomi 17 vs monitor PC)!
 */
export function computeLogicPxPerMm(pxPerMmCss, canvasDisplayWidthPx) {
  const ppm = clamp(pxPerMmCss, STORAGE_LIMITS.MIN_PX_PER_MM, STORAGE_LIMITS.MAX_PX_PER_MM, 3.78);
  const dispW = Number(canvasDisplayWidthPx);
  if (!Number.isFinite(dispW) || dispW <= 0) return ppm;
  return Number(clamp((ppm * CW) / dispW, 1.0, 40.0, ppm).toFixed(3));
}

export function computeSizeMult(pxPerMm, canvasDisplayWidthPx) {
  const ppm = clamp(pxPerMm, STORAGE_LIMITS.MIN_PX_PER_MM, STORAGE_LIMITS.MAX_PX_PER_MM, 3.78);
  const dispW = Number(canvasDisplayWidthPx);
  if (!Number.isFinite(dispW) || dispW <= 0) return 1;
  const mmPerLogicPx = (dispW / ppm) / CW;
  if (!Number.isFinite(mmPerLogicPx) || mmPerLogicPx <= 0) return 1;
  const actualMasterMm = 36 * mmPerLogicPx;
  let mult = 1;
  if (actualMasterMm < 7.5) mult = 7.5 / actualMasterMm;
  else if (actualMasterMm > 14) mult = Math.max(0.85, 14 / actualMasterMm);
  return Number(clamp(mult, STORAGE_LIMITS.MIN_SIZE_MULT, STORAGE_LIMITS.MAX_SIZE_MULT, 1).toFixed(3));
}

export function getTargetDiameter(level, sizeMult = 1) {
  const idx = Math.round(clamp(level, STORAGE_LIMITS.MIN_LEVEL, STORAGE_LIMITS.MAX_LEVEL, 1)) - 1;
  return Math.round(LEVEL_BASE_DIAMETERS[idx] * clamp(sizeMult, STORAGE_LIMITS.MIN_SIZE_MULT, STORAGE_LIMITS.MAX_SIZE_MULT, 1));
}
export function getTargetRadius(level, sizeMult = 1) { return Math.round(getTargetDiameter(level, sizeMult) / 2); }
export function getRecommendedDistanceCm(isTouchDevice = false) { return isTouchDevice ? '35–40 cm' : '~55 cm'; }
export function getEstimatedDistanceCm(isTouchDevice = false) { return isTouchDevice ? 38 : 55; }

export function cpdToWavelengthPx(cpd, pxPerMm = 3.78, distCm = 55) {
  const cleanCpd = clamp(cpd, 0.5, 14, 2.0);
  const ppm = clamp(pxPerMm, 1.0, 40.0, 3.78);
  const mmPerDeg = 10 * clamp(distCm, 25, 100, 55) * Math.tan(Math.PI / 180);
  const rawWavelengthPx = (mmPerDeg / cleanCpd) * ppm;
  const minSafePx = 5.2;
  if (rawWavelengthPx < minSafePx) return { wavelengthPx: minSafePx, effectiveCpd: Number(((mmPerDeg * ppm) / minSafePx).toFixed(2)), clampedByNyquist: true };
  return { wavelengthPx: Number(rawWavelengthPx.toFixed(2)), effectiveCpd: Number(cleanCpd.toFixed(2)), clampedByNyquist: false };
}

export function createGaborCanvas({ sizePx = 180, wavelengthPx = 28, sigmaPx = null, angleRad = 0, contrastPct = 50, bgLinearLum = 0.30, gamma = 2.2, phase = 0 } = {}) {
  const size = Math.round(clamp(sizePx, 48, 320, 180));
  const wl = clamp(wavelengthPx, 5, 120, 28);
  const sigma = sigmaPx !== null ? clamp(sigmaPx, 6, size * 0.45, wl) : wl * 0.92;
  const c = clamp(contrastPct, 0.5, 100, 50) / 100;
  const bgLin = clamp(bgLinearLum, 0.12, 0.55, 0.30);

  const off = document.createElement('canvas'); off.width = size; off.height = size;
  const octx = off.getContext('2d'); if (!octx) return off;
  const img = octx.createImageData(size, size); const data = img.data;
  const half = size / 2; const cosA = Math.cos(angleRad); const sinA = Math.sin(angleRad);
  const invTwoSigmaSq = 1 / (2 * sigma * sigma); const twoPiOverWl = (Math.PI * 2) / wl; const maxRSq = (half - 1) * (half - 1);

  for (let y = 0; y < size; y += 1) {
    const dy = y - half + 0.5;
    for (let x = 0; x < size; x += 1) {
      const dx = x - half + 0.5; const distSq = dx * dx + dy * dy; const idx = (y * size + x) * 4;
      if (distSq > maxRSq) { data[idx + 3] = 0; continue; }
      const env = Math.exp(-distSq * invTwoSigmaSq);
      const wave = Math.cos(twoPiOverWl * (dx * cosA + dy * sinA) + phase);
      const lin = clamp(bgLin * (1 + c * env * wave), 0, 1, bgLin);
      const byte = linearToSrgbByte(lin, gamma, (Math.random() - Math.random()) * 0.5);
      data[idx] = byte; data[idx + 1] = byte; data[idx + 2] = byte; data[idx + 3] = 255;
    }
  }
  octx.putImageData(img, 0, 0);
  return off;
}

/**
 * Rasteryzuje pierścień Landolta C (lub pełny pierścień) w dziedzinie liniowej luminancji
 * z ditheringiem TPDF ±0.5 LSB oraz miękkim antyaliasingiem krawędzi — eliminuje pasmowanie poniżej 12%!
 */
export function createLandoltCCanvas({
  sizePx = 96, outerR = 32, gapAngleRad = 0, contrastPct = 50,
  bgLinearLum = 0.30, gamma = 2.2, isTarget = true
} = {}) {
  const size = Math.round(clamp(sizePx, 36, 180, 96));
  const rad = clamp(outerR, 10, size * 0.48, 30);
  const strokeW = rad * 0.4;
  const innerR = Math.max(2, rad - strokeW);
  const c = clamp(contrastPct, 1, 98, 50) / 100;
  const bgLin = clamp(bgLinearLum, 0.12, 0.55, 0.30);
  const fgLin = clamp(bgLin * (1 - c * 0.92), 0.005, bgLin - 0.003, 0.10);
  const gapHalfAngle = Math.asin(clamp(0.2, 0.05, 0.45, 0.2));

  const off = document.createElement('canvas'); off.width = size; off.height = size;
  const octx = off.getContext('2d'); if (!octx) return off;
  const img = octx.createImageData(size, size); const data = img.data;
  const half = size / 2;

  for (let y = 0; y < size; y += 1) {
    const dy = y - half + 0.5;
    for (let x = 0; x < size; x += 1) {
      const dx = x - half + 0.5;
      const dist = Math.hypot(dx, dy);
      const idx = (y * size + x) * 4;
      const covOut = clamp(rad + 0.6 - dist, 0, 1, 0);
      const covIn = clamp(dist - (innerR - 0.6), 0, 1, 0);
      let cov = Math.min(covOut, covIn);
      if (cov <= 0.01) { data[idx + 3] = 0; continue; }

      if (isTarget) {
        let angDiff = Math.atan2(dy, dx) - gapAngleRad;
        while (angDiff > Math.PI) angDiff -= Math.PI * 2;
        while (angDiff < -Math.PI) angDiff += Math.PI * 2;
        if (Math.abs(angDiff) < gapHalfAngle) { data[idx + 3] = 0; continue; }
      }

      const lin = bgLin + cov * (fgLin - bgLin);
      const byte = linearToSrgbByte(lin, gamma, (Math.random() - Math.random()) * 0.5);
      data[idx] = byte; data[idx + 1] = byte; data[idx + 2] = byte; data[idx + 3] = Math.round(cov * 255);
    }
  }
  octx.putImageData(img, 0, 0);
  return off;
}

/**
 * Rysuje prostokątny prążek Verniera z analitycznym pokryciem subpikselowym w przestrzeni liniowej γ.
 * Zapobiega zaokrąglaniu do siatki pikseli i zniekształceniom jasności sRGB aż do przesunięć ~0.05 mm!
 */
export function drawSubpixelBar(ctx, x, y, w, h, fgRgb, bgRgb, gamma = 2.2) {
  const g = clamp(gamma, STORAGE_LIMITS.MIN_GAMMA, STORAGE_LIMITS.MAX_GAMMA, 2.2);
  const fg = fgRgb || { r: 235, g: 230, b: 214 };
  const bg = bgRgb || { r: 20, g: 28, b: 46 };
  const xStart = Number(x) || 0;
  const yStart = Number(y) || 0;
  const xEnd = xStart + Math.max(1, Number(w) || 1);
  const yEnd = yStart + Math.max(1, Number(h) || 1);

  const ix0 = Math.floor(xStart); const ix1 = Math.ceil(xStart);
  const fx0 = Math.floor(xEnd);   const fx1 = Math.ceil(xEnd);
  const iy0 = Math.floor(yStart); const iy1 = Math.ceil(yStart);
  const fy0 = Math.floor(yEnd);   const fy1 = Math.ceil(yEnd);

  const fgLinR = Math.pow(clamp(fg.r / 255, 0, 1, 0.9), g);
  const fgLinG = Math.pow(clamp(fg.g / 255, 0, 1, 0.9), g);
  const fgLinB = Math.pow(clamp(fg.b / 255, 0, 1, 0.8), g);
  const bgLinR = Math.pow(clamp(bg.r / 255, 0, 1, 0.05), g);
  const bgLinG = Math.pow(clamp(bg.g / 255, 0, 1, 0.05), g);
  const bgLinB = Math.pow(clamp(bg.b / 255, 0, 1, 0.10), g);

  const covCss = (cov) => {
    const c = clamp(cov, 0, 1, 0);
    const r = linearToSrgbByte(bgLinR + c * (fgLinR - bgLinR), g, 0);
    const gr = linearToSrgbByte(bgLinG + c * (fgLinG - bgLinG), g, 0);
    const b = linearToSrgbByte(bgLinB + c * (fgLinB - bgLinB), g, 0);
    return `rgb(${r},${gr},${b})`;
  };

  ctx.save();
  try {
    // Wnętrze 100% pokryte
    const innerW = fx0 - ix1;
    const innerH = fy0 - iy1;
    if (innerW > 0 && innerH > 0) {
      ctx.fillStyle = rgbToCss(fg);
      ctx.fillRect(ix1, iy1, innerW, innerH);
    }

    const covLeft = ix1 > ix0 ? (ix1 - xStart) : 0;
    const covRight = fx1 > fx0 ? (xEnd - fx0) : 0;
    const covTop = iy1 > iy0 ? (iy1 - yStart) : 0;
    const covBot = fy1 > fy0 ? (yEnd - fy0) : 0;

    if (covLeft > 0.01 && innerH > 0) { ctx.fillStyle = covCss(covLeft); ctx.fillRect(ix0, iy1, 1, innerH); }
    if (covRight > 0.01 && innerH > 0) { ctx.fillStyle = covCss(covRight); ctx.fillRect(fx0, iy1, 1, innerH); }
    if (covTop > 0.01 && innerW > 0) { ctx.fillStyle = covCss(covTop); ctx.fillRect(ix1, iy0, innerW, 1); }
    if (covBot > 0.01 && innerW > 0) { ctx.fillStyle = covCss(covBot); ctx.fillRect(ix1, fy0, innerW, 1); }

    if (covLeft > 0.01 && covTop > 0.01) { ctx.fillStyle = covCss(covLeft * covTop); ctx.fillRect(ix0, iy0, 1, 1); }
    if (covRight > 0.01 && covTop > 0.01) { ctx.fillStyle = covCss(covRight * covTop); ctx.fillRect(fx0, iy0, 1, 1); }
    if (covLeft > 0.01 && covBot > 0.01) { ctx.fillStyle = covCss(covLeft * covBot); ctx.fillRect(ix0, fy0, 1, 1); }
    if (covRight > 0.01 && covBot > 0.01) { ctx.fillStyle = covCss(covRight * covBot); ctx.fillRect(fx0, fy0, 1, 1); }
  } finally {
    ctx.restore();
  }
}

export function createPlStaircase({ values, seedValue = null, downCount = 2, seedEaseMult = 1.55 } = {}) {
  const list = Array.isArray(values) && values.length >= 2 ? [...values] : [80, 60, 45, 34, 26, 20, 15, 11];
  let idx = 0;
  if (Number.isFinite(Number(seedValue)) && Number(seedValue) > 0) {
    const targetStart = Number(seedValue) * seedEaseMult; let bestI = 0; let bestDiff = Infinity;
    for (let i = 0; i < list.length; i += 1) { const d = Math.abs(list[i] - targetStart); if (d < bestDiff) { bestDiff = d; bestI = i; } }
    idx = bestI;
  }
  let correctStreak = 0; let lastDir = 0; const reversals = [];
  function step(isCorrect) {
    const stepSize = reversals.length === 0 ? 2 : 1;
    if (isCorrect) {
      correctStreak += 1;
      if (correctStreak >= downCount) { correctStreak = 0; if (lastDir === -1) reversals.push(list[idx]); lastDir = 1; idx = Math.min(list.length - 1, idx + stepSize); }
    } else {
      correctStreak = 0; if (lastDir === 1) reversals.push(list[idx]); lastDir = -1; idx = Math.max(0, idx - 1);
    }
    return list[idx];
  }
  function getThreshold() {
    if (reversals.length >= 2) {
      const slice = reversals.slice(-4);
      const logSum = slice.reduce((acc, v) => acc + Math.log(Math.max(0.01, v)), 0);
      return Number(Math.exp(logSum / slice.length).toFixed(2));
    }
    return Number(Number(list[idx]).toFixed(2));
  }
  return { getCurrent: () => list[idx], getIndex: () => idx, getReversalsCount: () => reversals.length, getThreshold, step };
}

export function computePalette(profile, options = {}) {
  const therapyMode = (options.therapyMode === 'patch' || options.previewMode === 'patch') ? 'patch' : 'dichoptic';
  if (therapyMode === 'patch') {
    const gamma = clamp(options.gamma, STORAGE_LIMITS.MIN_GAMMA, STORAGE_LIMITS.MAX_GAMMA, 2.2);
    const patchBg = options.patchBg || 'dark';
    if (patchBg === 'gray') {
      const gByte = getLinearGrayByte(0.30, gamma); const bgRgb = { r: gByte, g: gByte, b: gByte };
      return { therapyMode: 'patch', bg: rgbToCss(bgRgb), bgRgb, bgMode: 'gray', left: '#f5d26b', leftRgb: { r: 245, g: 210, b: 107 }, right: '#1e2433', rightRgb: { r: 30, g: 36, b: 51 }, target: '#f5d26b', targetRgb: { r: 245, g: 210, b: 107 }, targetSoft: '#d1c290', obstacle: '#232938', obstacleRgb: { r: 35, g: 41, b: 56 }, obstacleSoft: '#49505e', anchor: '#4d525c', anchorSoft: '#6d727c', anchorStrong: '#2c313b', targetContrastPct: 100, rightEyeContrastPct: 100, rolesSwapped: false, previewMode: 'patch', gamma };
    }
    if (patchBg === 'paper') {
      const bgRgb = { r: 207, g: 207, b: 200 };
      return { therapyMode: 'patch', bg: rgbToCss(bgRgb), bgRgb, bgMode: 'paper', left: '#181b24', leftRgb: { r: 24, g: 27, b: 36 }, right: '#4c5261', rightRgb: { r: 76, g: 82, b: 97 }, target: '#181b24', targetRgb: { r: 24, g: 27, b: 36 }, targetSoft: '#4a505e', obstacle: '#4c5261', obstacleRgb: { r: 76, g: 82, b: 97 }, obstacleSoft: '#8a8e94', anchor: '#6e7278', anchorSoft: '#a7a9a3', anchorStrong: '#343842', targetContrastPct: 100, rightEyeContrastPct: 100, rolesSwapped: false, previewMode: 'patch', gamma };
    }
    const bgRgb = { r: 20, g: 28, b: 46 };
    return { therapyMode: 'patch', bg: rgbToCss(bgRgb), bgRgb, bgMode: 'dark', left: '#f6cf65', leftRgb: { r: 246, g: 207, b: 101 }, right: '#ef7a5c', rightRgb: { r: 239, g: 122, b: 92 }, target: '#f6cf65', targetRgb: { r: 246, g: 207, b: 101 }, targetSoft: '#b39954', obstacle: '#ef7a5c', obstacleRgb: { r: 239, g: 122, b: 92 }, obstacleSoft: '#a65e4c', anchor: '#9fb1cf', anchorSoft: '#4a5975', anchorStrong: '#cbd7ee', targetContrastPct: 100, rightEyeContrastPct: 100, rolesSwapped: false, previewMode: 'patch', gamma };
  }

  const bgMode = profile?.bgMode === 'light' ? 'light' : 'dark';
  const lift = Math.round(clamp(profile?.bgAntiCrosstalk, 0, 40, 6));
  const bgRgb = bgMode === 'dark' ? { r: lift, g: lift, b: lift } : (() => { const v = Math.round(clamp(250 - lift * 0.4, 210, 255, 246)); return { r: v, g: v, b: v }; })();
  const level = Math.round(clamp(options.level, STORAGE_LIMITS.MIN_LEVEL, STORAGE_LIMITS.MAX_LEVEL, 1));
  const targetContrastPct = getTargetContrastPct(level, options.scaleTargetContrast !== false);
  const rightEyeContrastPct = Math.round(clamp(options.rightEyeContrast, STORAGE_LIMITS.MIN_CONTRAST, STORAGE_LIMITS.MAX_CONTRAST, 60));
  const rolesSwapped = Boolean(options.allowRoleRotation) && Boolean(options.rolesSwapped);
  const leftCh = profile?.leftGreen || { r: 0, g: 28, b: 10, luminance: 100 };
  const rightCh = profile?.rightRed || { r: 89, g: 0, b: 0, luminance: 95 };

  let leftRgb = mixChannel(bgRgb, leftCh, targetContrastPct);
  let rightRgb = mixChannel(bgRgb, rightCh, rightEyeContrastPct);
  let anchorRgb = bgMode === 'dark' ? { r: 146, g: 146, b: 146 } : { r: 96, g: 96, b: 96 };
  let anchorSoftRgb = bgMode === 'dark' ? { r: 84, g: 84, b: 84 } : { r: 158, g: 158, b: 158 };
  let anchorStrongRgb = bgMode === 'dark' ? { r: 186, g: 186, b: 186 } : { r: 54, g: 54, b: 54 };
  const previewMode = ['anaglyph', 'sim-left', 'sim-right', 'contrast-mask'].includes(options.previewMode) ? options.previewMode : 'anaglyph';

  let outBgRgb = bgRgb;
  if (previewMode === 'sim-left') rightRgb = mixChannel(bgRgb, rightCh, 10);
  else if (previewMode === 'sim-right') leftRgb = mixChannel(bgRgb, leftCh, 10);
  else if (previewMode === 'contrast-mask') {
    outBgRgb = bgMode === 'dark' ? { r: 22, g: 22, b: 22 } : { r: 235, g: 235, b: 235 };
    const lvL = bgMode === 'dark' ? Math.round(45 + targetContrastPct * 1.85) : Math.round(215 - targetContrastPct * 1.75);
    const lvR = bgMode === 'dark' ? Math.round(45 + rightEyeContrastPct * 1.85) : Math.round(215 - rightEyeContrastPct * 1.75);
    leftRgb = { r: lvL, g: lvL, b: lvL }; rightRgb = { r: lvR, g: lvR, b: lvR };
    anchorRgb = { r: 128, g: 128, b: 128 }; anchorSoftRgb = { r: 92, g: 92, b: 92 }; anchorStrongRgb = { r: 170, g: 170, b: 170 };
  }
  const targetRgb = rolesSwapped ? rightRgb : leftRgb;
  const obstacleRgb = rolesSwapped ? leftRgb : rightRgb;
  return {
    therapyMode: 'dichoptic', bg: rgbToCss(outBgRgb), bgRgb: outBgRgb, bgMode,
    left: rgbToCss(leftRgb), leftRgb, right: rgbToCss(rightRgb), rightRgb,
    target: rgbToCss(targetRgb), targetRgb, targetSoft: rgbToCss(mixChannel(outBgRgb, { ...targetRgb, luminance: 100 }, 55)),
    obstacle: rgbToCss(obstacleRgb), obstacleRgb, obstacleSoft: rgbToCss(mixChannel(outBgRgb, { ...obstacleRgb, luminance: 100 }, 55)),
    anchor: rgbToCss(anchorRgb), anchorSoft: rgbToCss(anchorSoftRgb), anchorStrong: rgbToCss(anchorStrongRgb),
    targetContrastPct, rightEyeContrastPct, rolesSwapped, previewMode
  };
}

export function clearBoard(ctx, col, w = CW, h = CH) { ctx.fillStyle = col.bg; ctx.fillRect(0, 0, w, h); }

export function drawFusionAnchors(ctx, col, opts = {}) {
  const w = opts.w || CW; const h = opts.h || CH; const pad = 10; const corner = 26;
  ctx.save();
  try {
    ctx.strokeStyle = col.anchorSoft; ctx.lineWidth = 2; ctx.strokeRect(pad, pad, w - pad * 2, h - pad * 2);
    ctx.strokeStyle = col.anchorStrong; ctx.lineWidth = 3; ctx.beginPath();
    ctx.moveTo(pad, pad + corner); ctx.lineTo(pad, pad); ctx.lineTo(pad + corner, pad);
    ctx.moveTo(w - pad - corner, pad); ctx.lineTo(w - pad, pad); ctx.lineTo(w - pad, pad + corner);
    ctx.moveTo(pad, h - pad - corner); ctx.lineTo(pad, h - pad); ctx.lineTo(pad + corner, h - pad);
    ctx.moveTo(w - pad - corner, h - pad); ctx.lineTo(w - pad, h - pad); ctx.lineTo(w - pad, h - pad - corner);
    ctx.stroke();
    if (opts.showFloorLine) { const fy = Number.isFinite(opts.floorY) ? opts.floorY : h - 42; ctx.strokeStyle = col.anchorSoft; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(pad + 6, fy); ctx.lineTo(w - pad - 6, fy); ctx.stroke(); }
    if (opts.showCenterCross) { const cx = w / 2; const cy = h / 2; ctx.strokeStyle = col.anchorSoft; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(cx - 8, cy); ctx.lineTo(cx + 8, cy); ctx.moveTo(cx, cy - 8); ctx.lineTo(cx, cy + 8); ctx.stroke(); }
  } finally { ctx.restore(); }
}

export function drawTimeBar(ctx, col, fraction, w = CW) {
  const f = clamp(fraction, 0, 1, 0); const pad = 18; const barW = w - pad * 2;
  ctx.save();
  try { ctx.fillStyle = col.anchorSoft; ctx.fillRect(pad, 16, barW, 5); ctx.fillStyle = col.anchorStrong; ctx.fillRect(pad, 16, Math.round(barW * f), 5); }
  finally { ctx.restore(); }
}

export function drawCircle(ctx, x, y, r, fillColor, strokeColor = null, lineWidth = 2) {
  ctx.save();
  try { ctx.beginPath(); ctx.arc(x, y, Math.max(1, Number(r) || 1), 0, Math.PI * 2); if (fillColor) { ctx.fillStyle = fillColor; ctx.fill(); } if (strokeColor) { ctx.strokeStyle = strokeColor; ctx.lineWidth = lineWidth; ctx.stroke(); } }
  finally { ctx.restore(); }
}

export function drawRoundedRect(ctx, x, y, w, h, radius, fillColor, strokeColor = null, lineWidth = 2) {
  const rw = Math.max(1, Number(w) || 1); const rh = Math.max(1, Number(h) || 1); const rad = clamp(radius, 0, Math.min(rw, rh) / 2, 0);
  ctx.save();
  try {
    ctx.beginPath(); ctx.moveTo(x + rad, y);
    ctx.lineTo(x + rw - rad, y); ctx.quadraticCurveTo(x + rw, y, x + rw, y + rad);
    ctx.lineTo(x + rw, y + rh - rad); ctx.quadraticCurveTo(x + rw, y + rh, x + rw - rad, y + rh);
    ctx.lineTo(x + rad, y + rh); ctx.quadraticCurveTo(x, y + rh, x, y + rh - rad);
    ctx.lineTo(x, y + rad); ctx.quadraticCurveTo(x, y, x + rad, y); ctx.closePath();
    if (fillColor) { ctx.fillStyle = fillColor; ctx.fill(); }
    if (strokeColor) { ctx.strokeStyle = strokeColor; ctx.lineWidth = lineWidth; ctx.stroke(); }
  } finally { ctx.restore(); }
}

export function drawSquare(ctx, x, y, r, fillColor, strokeColor = null, lineWidth = 2) {
  const half = Math.max(2, (Number(r) || 10) * 0.84);
  drawRoundedRect(ctx, x - half, y - half, half * 2, half * 2, half * 0.22, fillColor, strokeColor, lineWidth);
}

export function drawTriangle(ctx, x, y, r, fillColor, strokeColor = null, lineWidth = 2) {
  const rad = Math.max(2, Number(r) || 10);
  ctx.save();
  try { ctx.beginPath(); ctx.moveTo(x, y - rad); ctx.lineTo(x + rad * 0.94, y + rad * 0.78); ctx.lineTo(x - rad * 0.94, y + rad * 0.78); ctx.closePath(); if (fillColor) { ctx.fillStyle = fillColor; ctx.fill(); } if (strokeColor) { ctx.strokeStyle = strokeColor; ctx.lineWidth = lineWidth; ctx.stroke(); } }
  finally { ctx.restore(); }
}

export function drawStar(ctx, x, y, r, fillColor, strokeColor = null, points = 5, lineWidth = 2, rotation = 0) {
  const outerR = Math.max(2, Number(r) || 10); const innerR = outerR * 0.48; const step = Math.PI / points;
  ctx.save();
  try {
    ctx.beginPath();
    for (let i = 0; i < points * 2; i += 1) {
      const currR = i % 2 === 0 ? outerR : innerR; const angle = -Math.PI / 2 + rotation + i * step;
      if (i === 0) ctx.moveTo(x + Math.cos(angle) * currR, y + Math.sin(angle) * currR); else ctx.lineTo(x + Math.cos(angle) * currR, y + Math.sin(angle) * currR);
    }
    ctx.closePath();
    if (fillColor) { ctx.fillStyle = fillColor; ctx.fill(); }
    if (strokeColor) { ctx.strokeStyle = strokeColor; ctx.lineWidth = lineWidth; ctx.stroke(); }
  } finally { ctx.restore(); }
}

export function drawDiamond(ctx, x, y, r, fillColor, strokeColor = null, lineWidth = 2) {
  const rad = Math.max(2, Number(r) || 10);
  ctx.save();
  try { ctx.beginPath(); ctx.moveTo(x, y - rad); ctx.lineTo(x + rad * 0.78, y); ctx.lineTo(x, y + rad); ctx.lineTo(x - rad * 0.78, y); ctx.closePath(); if (fillColor) { ctx.fillStyle = fillColor; ctx.fill(); } if (strokeColor) { ctx.strokeStyle = strokeColor; ctx.lineWidth = lineWidth; ctx.stroke(); } }
  finally { ctx.restore(); }
}

export function drawHeart(ctx, x, y, r, fillColor, strokeColor = null, lineWidth = 2) {
  const rad = Math.max(2, Number(r) || 10);
  ctx.save();
  try {
    ctx.beginPath(); ctx.moveTo(x, y + rad * 0.92);
    ctx.bezierCurveTo(x - rad * 1.25, y + rad * 0.10, x - rad * 0.95, y - rad * 0.98, x, y - rad * 0.30);
    ctx.bezierCurveTo(x + rad * 0.95, y - rad * 0.98, x + rad * 1.25, y + rad * 0.10, x, y + rad * 0.92); ctx.closePath();
    if (fillColor) { ctx.fillStyle = fillColor; ctx.fill(); }
    if (strokeColor) { ctx.strokeStyle = strokeColor; ctx.lineWidth = lineWidth; ctx.stroke(); }
  } finally { ctx.restore(); }
}

export function drawShapeByName(ctx, name, x, y, r, fillColor, strokeColor = null, lineWidth = 2) {
  switch (name) {
    case 'star': drawStar(ctx, x, y, r, fillColor, strokeColor, 5, lineWidth); break;
    case 'square': drawSquare(ctx, x, y, r, fillColor, strokeColor, lineWidth); break;
    case 'triangle': drawTriangle(ctx, x, y, r, fillColor, strokeColor, lineWidth); break;
    case 'heart': drawHeart(ctx, x, y, r, fillColor, strokeColor, lineWidth); break;
    case 'diamond': drawDiamond(ctx, x, y, r, fillColor, strokeColor, lineWidth); break;
    default: drawCircle(ctx, x, y, r, fillColor, strokeColor, lineWidth); break;
  }
}

export function drawLandoltC(ctx, x, y, outerR, gapAngleRad, color) {
  const rad = Math.max(8, Number(outerR) || 20); const strokeW = rad * 0.4; const midR = rad - strokeW / 2;
  const gapHalfAngle = Math.asin(clamp(0.2, 0.05, 0.45, 0.2));
  ctx.save();
  try { ctx.strokeStyle = color; ctx.lineWidth = strokeW; ctx.lineCap = 'butt'; ctx.beginPath(); ctx.arc(x, y, midR, gapAngleRad + gapHalfAngle, gapAngleRad + Math.PI * 2 - gapHalfAngle); ctx.stroke(); }
  finally { ctx.restore(); }
}

export function drawFusionTarget(ctx, x, y, r, col, shape = 'star') {
  const rad = Math.max(10, Number(r) || 20);
  drawCircle(ctx, x, y, rad, null, col.obstacle, Math.max(4, Math.round(rad * 0.22)));
  drawShapeByName(ctx, shape, x, y, rad * 0.62, col.target, null);
}

export function drawMonoTimerRing(ctx, x, y, r, fraction, color, lineWidth = 4) {
  const f = clamp(fraction, 0, 1, 0); if (f <= 0) return;
  ctx.save();
  try { ctx.strokeStyle = color; ctx.lineWidth = lineWidth; ctx.lineCap = 'butt'; ctx.beginPath(); ctx.arc(x, y, Math.max(4, Number(r) || 12), -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * f); ctx.stroke(); }
  finally { ctx.restore(); }
}

export function drawPaddle(ctx, x, y, w, h, col) {
  const rw = Math.max(20, Number(w) || 96); const rh = Math.max(10, Number(h) || 16);
  drawRoundedRect(ctx, x - rw / 2, y - rh / 2, rw, rh, 6, col.bg, col.anchorStrong, 2.5);
  drawRoundedRect(ctx, x - rw / 2 + 3, y - rh / 2 + 2, rw - 6, Math.max(5, Math.round(rh * 0.45)), 3, col.target, null);
}

export function drawCrosshair(ctx, x, y, r, col) {
  const rad = Math.max(8, Number(r) || 16);
  ctx.save();
  try {
    ctx.strokeStyle = col.anchorStrong; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.moveTo(x - rad - 5, y); ctx.lineTo(x - rad * 0.45, y); ctx.moveTo(x + rad * 0.45, y); ctx.lineTo(x + rad + 5, y);
    ctx.moveTo(x, y - rad - 5); ctx.lineTo(x, y - rad * 0.45); ctx.moveTo(x, y + rad * 0.45); ctx.lineTo(x, y + rad + 5); ctx.stroke();
    ctx.fillStyle = col.target; ctx.beginPath(); ctx.arc(x, y, 3, 0, Math.PI * 2); ctx.fill();
  } finally { ctx.restore(); }
}

export function drawObstacleBlock(ctx, x, y, w, h, col, radius = 6) { drawRoundedRect(ctx, x, y, w, h, radius, col.obstacle, null); }

export function drawFacetedCrystal(ctx, x, y, r, fillColor, bgColor = null) {
  const rad = Math.max(6, Number(r) || 14); drawDiamond(ctx, x, y, rad, fillColor, null); if (!bgColor) return;
  ctx.save();
  try {
    ctx.strokeStyle = bgColor; ctx.lineWidth = 1.6; ctx.beginPath();
    ctx.moveTo(x, y - rad * 0.56); ctx.lineTo(x + rad * 0.42, y); ctx.lineTo(x, y + rad * 0.56); ctx.lineTo(x - rad * 0.42, y); ctx.closePath();
    ctx.moveTo(x - rad * 0.72, y); ctx.lineTo(x - rad * 0.42, y); ctx.moveTo(x + rad * 0.42, y); ctx.lineTo(x + rad * 0.72, y); ctx.stroke();
  } finally { ctx.restore(); }
}

export function drawStripedObstacle(ctx, x, y, w, h, col, radius = 6) {
  drawRoundedRect(ctx, x, y, w, h, radius, col.obstacle, null); if (w < 24 || h < 14) return;
  ctx.save();
  try {
    ctx.strokeStyle = col.bg; ctx.lineWidth = 2; ctx.lineCap = 'round';
    const cy = y + h / 2; const step = Math.max(14, Math.min(26, w / 3));
    for (let sx = x + step * 0.65; sx < x + w - 8; sx += step) { ctx.beginPath(); ctx.moveTo(sx - 3, cy - h * 0.24); ctx.lineTo(sx + 3, cy + h * 0.24); ctx.stroke(); }
  } finally { ctx.restore(); }
}

export function drawCatPaddle(ctx, x, y, w, h, col, squashX = 1, squashY = 1) {
  const rw = Math.max(24, Number(w) || 100); const rh = Math.max(12, Number(h) || 18);
  ctx.save();
  try {
    ctx.translate(x, y); ctx.scale(squashX, squashY);
    ctx.fillStyle = col.bg; ctx.strokeStyle = col.anchorStrong; ctx.lineWidth = 2.5;
    [-1, 1].forEach((dir) => { const ex = dir * (rw / 2 - 14); ctx.beginPath(); ctx.moveTo(ex - 7, -rh / 2 + 2); ctx.lineTo(ex, -rh / 2 - 9); ctx.lineTo(ex + 7, -rh / 2 + 2); ctx.closePath(); ctx.fill(); ctx.stroke(); });
    drawRoundedRect(ctx, -rw / 2, -rh / 2, rw, rh, 7, col.bg, col.anchorStrong, 2.5);
    drawRoundedRect(ctx, -rw / 2 + 3, -rh / 2 + 2, rw - 6, Math.max(6, Math.round(rh * 0.56)), 4, col.target, null);
    ctx.fillStyle = col.bg; ctx.beginPath(); ctx.arc(-8, -rh * 0.14, 1.8, 0, Math.PI * 2); ctx.arc(8, -rh * 0.14, 1.8, 0, Math.PI * 2); ctx.fill();
  } finally { ctx.restore(); }
}

export function drawRocket(ctx, x, y, col, timeSec = 0, shieldRatio = 0, tiltRad = 0) {
  ctx.save();
  try {
    ctx.translate(x, y); ctx.rotate(clamp(tiltRad, -0.35, 0.35, 0));
    const flameLen = 13 + Math.sin(timeSec * 24) * 5;
    ctx.fillStyle = col.target;
    ctx.beginPath(); ctx.moveTo(-16, -6); ctx.lineTo(-16 - flameLen, 0); ctx.lineTo(-16, 6); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-8, -10); ctx.lineTo(-19, -18); ctx.lineTo(-15, -7); ctx.closePath(); ctx.moveTo(-8, 10); ctx.lineTo(-19, 18); ctx.lineTo(-15, 7); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = col.anchorStrong; ctx.fillStyle = col.bg; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(27, 0); ctx.quadraticCurveTo(10, -14, -15, -11); ctx.lineTo(-17, 11); ctx.quadraticCurveTo(10, 14, 27, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = col.target; ctx.beginPath(); ctx.moveTo(25, 0); ctx.quadraticCurveTo(14, -8, 6, -8); ctx.lineTo(6, 8); ctx.quadraticCurveTo(14, 8, 25, 0); ctx.closePath(); ctx.fill();
    drawCircle(ctx, -3, 0, 4.5, col.target, null);
  } finally { ctx.restore(); }
  if (shieldRatio > 0) drawMonoTimerRing(ctx, x + 2, y, 34, shieldRatio, col.target, 3.5);
}

export function drawCuteFish(ctx, x, y, r, dir, fillColor, bgColor, tailPhase = 0) {
  const rad = Math.max(8, Number(r) || 18); const wag = Math.sin(tailPhase) * rad * 0.18;
  ctx.save();
  try {
    ctx.fillStyle = fillColor;
    ctx.beginPath(); ctx.moveTo(x - dir * rad * 0.25, y - rad * 0.65); ctx.lineTo(x + dir * rad * 0.15, y - rad * 0.98); ctx.lineTo(x + dir * rad * 0.32, y - rad * 0.58); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x, y, rad * 1.15, rad * 0.72, 0, 0, Math.PI * 2); ctx.fill();
    const tailX = x - dir * rad * 1.02;
    ctx.beginPath(); ctx.moveTo(tailX, y); ctx.lineTo(tailX - dir * rad * 0.68, y - rad * 0.56 + wag); ctx.lineTo(tailX - dir * rad * 0.68, y + rad * 0.56 + wag); ctx.closePath(); ctx.fill();
    if (bgColor) { ctx.fillStyle = bgColor; ctx.beginPath(); ctx.arc(x + dir * rad * 0.52, y - rad * 0.18, Math.max(2, rad * 0.15), 0, Math.PI * 2); ctx.fill(); }
  } finally { ctx.restore(); }
}

export function drawCuteMole(ctx, x, y, r, fillColor, bgColor, popScale = 1) {
  const rad = Math.max(8, Number(r) || 20) * popScale;
  ctx.save();
  try {
    drawCircle(ctx, x - rad * 0.62, y - rad * 0.62, rad * 0.34, fillColor, null);
    drawCircle(ctx, x + rad * 0.62, y - rad * 0.62, rad * 0.34, fillColor, null);
    drawCircle(ctx, x, y + rad * 0.04, rad * 0.92, fillColor, null);
    if (bgColor) {
      ctx.fillStyle = bgColor;
      ctx.beginPath(); ctx.arc(x - rad * 0.30, y - rad * 0.10, Math.max(1.8, rad * 0.12), 0, Math.PI * 2); ctx.arc(x + rad * 0.30, y - rad * 0.10, Math.max(1.8, rad * 0.12), 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(x, y + rad * 0.18, Math.max(2.5, rad * 0.18), Math.max(1.8, rad * 0.12), 0, 0, Math.PI * 2); ctx.fill();
    }
  } finally { ctx.restore(); }
}

export function drawChannelTrail(ctx, points, r, color, maxAlpha = 0.32) {
  if (!Array.isArray(points) || points.length === 0) return;
  ctx.save();
  try {
    ctx.fillStyle = color; const len = points.length;
    for (let i = 0; i < len; i += 1) { const frac = (i + 1) / len; ctx.globalAlpha = frac * maxAlpha; ctx.beginPath(); ctx.arc(points[i].x, points[i].y, Math.max(2, r * frac * 0.78), 0, Math.PI * 2); ctx.fill(); }
  } finally { ctx.restore(); }
}

export function spawnPopBurst(list, x, y, color, count = 4) {
  if (!Array.isArray(list)) return; const n = Math.min(6, Math.max(2, count));
  for (let i = 0; i < n; i += 1) {
    const a = (Math.PI * 2 * i) / n + Math.random() * 0.5; const sp = 95 + Math.random() * 65;
    list.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.16, maxLife: 0.16, r: 3.4, color });
  }
}

export function updateDrawPopBursts(ctx, list, dt) {
  if (!Array.isArray(list) || list.length === 0) return;
  ctx.save();
  try {
    for (let i = list.length - 1; i >= 0; i -= 1) {
      const p = list[i]; p.life -= dt; if (p.life <= 0) { list.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt; ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1, 0);
      ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1.2, p.r * (p.life / p.maxLife)), 0, Math.PI * 2); ctx.fill();
    }
  } finally { ctx.restore(); }
}