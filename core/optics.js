/**
 * Królestwo Leny — Silnik optyki dichoptycznej R/G i czystych kształtów gier
 * Krok 1.2 | Czysty ES Module
 *
 * Zasady optyczne (Sekcje 1.2 i 2 planu v3.1):
 * - Oko Lewe (V=0,4, +6,0/+4,0 D) = filtr ZIELONY (cele, piłeczka, gracz, obrys łapania).
 * - Oko Prawe (V=1,0, +1,0/+1,0 D) = filtr CZERWONY (przeszkody, strażnicy; kontrast 20..100%).
 * - Plansze gier pozostają PROSTE I CZYSTE: zero białych błysków, zero shadowBlur, zero 3D.
 * - Poziomy 6–10: twardy próg bezpieczeństwa rozmiaru (~36 px / >=7 mm) i jasności (80%).
 */

import { clamp, STORAGE_LIMITS } from './storage.js';

export const CW = 820;
export const CH = 520;
export const CARD_WIDTH_MM = 85.6;

// Bazowe średnice celów na płótnie 820×520 (Poz. 5–10 mają twardy próg 36 px!)
export const LEVEL_BASE_DIAMETERS = Object.freeze([64, 56, 49, 42, 36, 36, 36, 36, 36, 36]);

// Bazowe skalowanie jasności celów Oka L (Poz. 5–10 mają twardy próg 80%!)
export const LEVEL_TARGET_CONTRAST = Object.freeze([100, 95, 90, 85, 80, 80, 80, 80, 80, 80]);

export function rgbToCss(rgb) {
  const r = Math.round(clamp(rgb?.r, 0, 255, 0));
  const g = Math.round(clamp(rgb?.g, 0, 255, 0));
  const b = Math.round(clamp(rgb?.b, 0, 255, 0));
  return `rgb(${r}, ${g}, ${b})`;
}

/**
 * Interpolacja kontrastu kanału względem tła (Sekcja 2.3):
 * out = bg + (channel - bg) * (luminance / 100) * (contrastPct / 100)
 */
export function mixChannel(bgRgb, channel, contrastPct = 100) {
  const lum = clamp(channel?.luminance, 10, 100, 100) / 100;
  const con = clamp(contrastPct, 0, 100, 100) / 100;
  const factor = lum * con;

  return {
    r: Math.round(clamp(bgRgb.r + (channel.r - bgRgb.r) * factor, 0, 255, bgRgb.r)),
    g: Math.round(clamp(bgRgb.g + (channel.g - bgRgb.g) * factor, 0, 255, bgRgb.g)),
    b: Math.round(clamp(bgRgb.b + (channel.b - bgRgb.b) * factor, 0, 255, bgRgb.b))
  };
}

/**
 * Zwraca jasność celów Oka L dla poziomu 1..10 (twardy próg 80% dla Poz. 5–10).
 */
export function getTargetContrastPct(level, scaleTargetContrast = true) {
  if (!scaleTargetContrast) return 100;
  const idx = Math.round(clamp(level, STORAGE_LIMITS.MIN_LEVEL, STORAGE_LIMITS.MAX_LEVEL, 1)) - 1;
  return LEVEL_TARGET_CONTRAST[idx];
}

/**
 * Zwraca spójny profil trudności dla wszystkich 24 gier (Poziomy 1–5 podstawowe, 6–10 mistrzowskie).
 */
export function getLevelProfile(level) {
  const lvl = Math.round(clamp(level, STORAGE_LIMITS.MIN_LEVEL, STORAGE_LIMITS.MAX_LEVEL, 1));
  const idx = lvl - 1;
  return {
    level: lvl,
    tier: lvl <= 5 ? 'basic' : 'master',
    baseDiameter: LEVEL_BASE_DIAMETERS[idx],
    targetContrastPct: LEVEL_TARGET_CONTRAST[idx],
    // Poz. 6–10 podnoszą wyzwanie mechanikami zamiast zmniejszać cele poniżej 36 px / 80%
    speedMult: Number((0.76 + idx * 0.10).toFixed(2)),
    densityMult: Number((0.72 + idx * 0.115).toFixed(2)),
    fusionChance: Number(clamp(0.10 + idx * 0.022, 0.10, 0.30, 0.15).toFixed(3))
  };
}

// ============================================================================
// KALIBRACJA FIZYCZNA KARTY 8,5 CM I OCHRONA MAŁYCH EKRANÓW (sizeMult)
// ============================================================================

export function computePxPerMmFromCard(cardWidthCssPx) {
  const w = Number(cardWidthCssPx);
  if (!Number.isFinite(w) || w <= 0) return 3.78;
  return Number(clamp(w / CARD_WIDTH_MM, STORAGE_LIMITS.MIN_PX_PER_MM, STORAGE_LIMITS.MAX_PX_PER_MM, 3.78).toFixed(3));
}

/**
 * Wylicza mnożnik rozmiaru celów (`sizeMult`, twardy clamp 0.7..2.2),
 * gwarantując na telefonie/tablecie fizyczne minimum celów (~13 mm Poz.1, >=7 mm Poz.5-10).
 */
export function computeSizeMult(pxPerMm, canvasDisplayWidthPx) {
  const ppm = clamp(pxPerMm, STORAGE_LIMITS.MIN_PX_PER_MM, STORAGE_LIMITS.MAX_PX_PER_MM, 3.78);
  const dispW = Number(canvasDisplayWidthPx);
  if (!Number.isFinite(dispW) || dispW <= 0) return 1;

  const boardWidthMm = dispW / ppm;
  const mmPerLogicPx = boardWidthMm / CW;
  if (!Number.isFinite(mmPerLogicPx) || mmPerLogicPx <= 0) return 1;

  // Cel 36 logic px (Poz.5-10) musi mieć minimum ~7.5 mm fizycznie
  const minMasterMm = 7.5;
  const actualMasterMm = 36 * mmPerLogicPx;

  let mult = 1;
  if (actualMasterMm < minMasterMm) {
    mult = minMasterMm / actualMasterMm;
  } else if (actualMasterMm > 14) {
    // Delikatna korekta na bardzo dużych monitorach/TV, bez przesadnego zmniejszania
    mult = Math.max(0.85, 14 / actualMasterMm);
  }

  return Number(clamp(mult, STORAGE_LIMITS.MIN_SIZE_MULT, STORAGE_LIMITS.MAX_SIZE_MULT, 1).toFixed(3));
}

export function getTargetDiameter(level, sizeMult = 1) {
  const idx = Math.round(clamp(level, STORAGE_LIMITS.MIN_LEVEL, STORAGE_LIMITS.MAX_LEVEL, 1)) - 1;
  const mult = clamp(sizeMult, STORAGE_LIMITS.MIN_SIZE_MULT, STORAGE_LIMITS.MAX_SIZE_MULT, 1);
  return Math.round(LEVEL_BASE_DIAMETERS[idx] * mult);
}

export function getTargetRadius(level, sizeMult = 1) {
  return Math.round(getTargetDiameter(level, sizeMult) / 2);
}

export function getRecommendedDistanceCm(isTouchDevice = false) {
  return isTouchDevice ? '35–40 cm' : '~55 cm';
}

// ============================================================================
// PALETA DICHOPTYCZNA I 4 TRYBY PODGLĄDU DIAGNOSTYCZNEGO
// ============================================================================

export function computePalette(profile, options = {}) {
  const bgMode = profile?.bgMode === 'light' ? 'light' : 'dark';
  const lift = Math.round(clamp(profile?.bgAntiCrosstalk, 0, 40, 6));

  const bgRgb = bgMode === 'dark'
    ? { r: lift, g: lift, b: lift }
    : (() => {
        const v = Math.round(clamp(250 - lift * 0.4, 210, 255, 246));
        return { r: v, g: v, b: v };
      })();

  const level = Math.round(clamp(options.level, STORAGE_LIMITS.MIN_LEVEL, STORAGE_LIMITS.MAX_LEVEL, 1));
  const scaleTargetContrast = options.scaleTargetContrast !== false;
  const targetContrastPct = getTargetContrastPct(level, scaleTargetContrast);
  const rightEyeContrastPct = Math.round(clamp(
    options.rightEyeContrast,
    STORAGE_LIMITS.MIN_CONTRAST,
    STORAGE_LIMITS.MAX_CONTRAST,
    60
  ));

  // Rotacja ról L/P domyślnie ZABLOKOWANA
  const allowRoleRotation = Boolean(options.allowRoleRotation);
  const rolesSwapped = allowRoleRotation && Boolean(options.rolesSwapped);

  const leftCh = profile?.leftGreen || { r: 0, g: 28, b: 10, luminance: 100 };
  const rightCh = profile?.rightRed || { r: 89, g: 0, b: 0, luminance: 95 };

  let leftRgb = mixChannel(bgRgb, leftCh, targetContrastPct);
  let rightRgb = mixChannel(bgRgb, rightCh, rightEyeContrastPct);

  // Neutralne kotwice fuzji widoczne dla OBU oczu (bez białych błysków!)
  let anchorRgb = bgMode === 'dark' ? { r: 146, g: 146, b: 146 } : { r: 96, g: 96, b: 96 };
  let anchorSoftRgb = bgMode === 'dark' ? { r: 84, g: 84, b: 84 } : { r: 158, g: 158, b: 158 };
  let anchorStrongRgb = bgMode === 'dark' ? { r: 186, g: 186, b: 186 } : { r: 54, g: 54, b: 54 };

  const previewMode = ['anaglyph', 'sim-left', 'sim-right', 'contrast-mask'].includes(options.previewMode)
    ? options.previewMode
    : 'anaglyph';

  let outBgRgb = bgRgb;

  if (previewMode === 'sim-left') {
    // Symulacja filtra Oka Lewego (Zielonego): kanał L wyraźny, kanał P niemal zlany z tłem
    rightRgb = mixChannel(bgRgb, rightCh, 10);
  } else if (previewMode === 'sim-right') {
    // Symulacja filtra Oka Prawego (Czerwonego): kanał P wyraźny, kanał L niemal zlany z tłem
    leftRgb = mixChannel(bgRgb, leftCh, 10);
  } else if (previewMode === 'contrast-mask') {
    // Diagnostyczna maska kontrastu luminancji dla Rodzica
    outBgRgb = bgMode === 'dark' ? { r: 22, g: 22, b: 22 } : { r: 235, g: 235, b: 235 };
    const lvL = bgMode === 'dark'
      ? Math.round(45 + targetContrastPct * 1.85)
      : Math.round(215 - targetContrastPct * 1.75);
    const lvR = bgMode === 'dark'
      ? Math.round(45 + rightEyeContrastPct * 1.85)
      : Math.round(215 - rightEyeContrastPct * 1.75);
    leftRgb = { r: lvL, g: lvL, b: lvL };
    rightRgb = { r: lvR, g: lvR, b: lvR };
    anchorRgb = { r: 128, g: 128, b: 128 };
    anchorSoftRgb = { r: 92, g: 92, b: 92 };
    anchorStrongRgb = { r: 170, g: 170, b: 170 };
  }

  const targetRgb = rolesSwapped ? rightRgb : leftRgb;
  const obstacleRgb = rolesSwapped ? leftRgb : rightRgb;

  // Monochromatyczne półtony tego samego kanału (czyste RGB interpolowane ku tłu)
  const targetSoftRgb = mixChannel(outBgRgb, { ...targetRgb, luminance: 100 }, 55);
  const obstacleSoftRgb = mixChannel(outBgRgb, { ...obstacleRgb, luminance: 100 }, 55);

  return {
    bg: rgbToCss(outBgRgb),
    bgRgb: outBgRgb,
    bgMode,
    left: rgbToCss(leftRgb),
    leftRgb,
    right: rgbToCss(rightRgb),
    rightRgb,
    target: rgbToCss(targetRgb),
    targetRgb,
    targetSoft: rgbToCss(targetSoftRgb),
    obstacle: rgbToCss(obstacleRgb),
    obstacleRgb,
    obstacleSoft: rgbToCss(obstacleSoftRgb),
    anchor: rgbToCss(anchorRgb),
    anchorSoft: rgbToCss(anchorSoftRgb),
    anchorStrong: rgbToCss(anchorStrongRgb),
    targetContrastPct,
    rightEyeContrastPct,
    rolesSwapped,
    previewMode
  };
}

// ============================================================================
// PROSTE, CZYSTE KSZTAŁTY PLANSZY GIER (ZERO EFEKTÓW, ZERO BIAŁYCH BŁYSKÓW)
// ============================================================================

export function clearBoard(ctx, col, w = CW, h = CH) {
  ctx.fillStyle = col.bg;
  ctx.fillRect(0, 0, w, h);
}

/**
 * Stałe Kotwice Fuzji (Binocular Fusion Locks) widoczne dla obu oczu.
 */
export function drawFusionAnchors(ctx, col, opts = {}) {
  const w = opts.w || CW;
  const h = opts.h || CH;
  const pad = 10;
  const corner = 26;

  ctx.save();
  try {
    // Czysta ramka zewnętrzna
    ctx.strokeStyle = col.anchorSoft;
    ctx.lineWidth = 2;
    ctx.strokeRect(pad, pad, w - pad * 2, h - pad * 2);

    // 4 mocniejsze narożniki celownicze (kluczowa kotwica fuzji!)
    ctx.strokeStyle = col.anchorStrong;
    ctx.lineWidth = 3;
    ctx.beginPath();
    // Lewy górny
    ctx.moveTo(pad, pad + corner);
    ctx.lineTo(pad, pad);
    ctx.lineTo(pad + corner, pad);
    // Prawy górny
    ctx.moveTo(w - pad - corner, pad);
    ctx.lineTo(w - pad, pad);
    ctx.lineTo(w - pad, pad + corner);
    // Lewy dolny
    ctx.moveTo(pad, h - pad - corner);
    ctx.lineTo(pad, h - pad);
    ctx.lineTo(pad + corner, h - pad);
    // Prawy dolny
    ctx.moveTo(w - pad - corner, h - pad);
    ctx.lineTo(w - pad, h - pad);
    ctx.lineTo(w - pad, h - pad - corner);
    ctx.stroke();

    // Opcjonalna linia podłogi / horyzontu
    if (opts.showFloorLine) {
      const fy = Number.isFinite(opts.floorY) ? opts.floorY : h - 42;
      ctx.strokeStyle = col.anchorSoft;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(pad + 6, fy);
      ctx.lineTo(w - pad - 6, fy);
      ctx.stroke();
    }

    // Opcjonalny neutralny punkcik fuzji w centrum
    if (opts.showCenterCross) {
      const cx = w / 2;
      const cy = h / 2;
      ctx.strokeStyle = col.anchorSoft;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx - 8, cy);
      ctx.lineTo(cx + 8, cy);
      ctx.moveTo(cx, cy - 8);
      ctx.lineTo(cx, cy + 8);
      ctx.stroke();
    }
  } finally {
    ctx.restore();
  }
}

/**
 * Neutralny, obuoczny pasek pozostałego czasu u góry planszy.
 */
export function drawTimeBar(ctx, col, fraction, w = CW) {
  const f = clamp(fraction, 0, 1, 0);
  const pad = 18;
  const barW = w - pad * 2;
  const barH = 5;
  const y = 16;

  ctx.save();
  try {
    ctx.fillStyle = col.anchorSoft;
    ctx.fillRect(pad, y, barW, barH);
    ctx.fillStyle = col.anchorStrong;
    ctx.fillRect(pad, y, Math.round(barW * f), barH);
  } finally {
    ctx.restore();
  }
}

export function drawCircle(ctx, x, y, r, fillColor, strokeColor = null, lineWidth = 2) {
  const rad = Math.max(1, Number(r) || 1);
  ctx.save();
  try {
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    if (fillColor) {
      ctx.fillStyle = fillColor;
      ctx.fill();
    }
    if (strokeColor) {
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = lineWidth;
      ctx.stroke();
    }
  } finally {
    ctx.restore();
  }
}

export function drawRoundedRect(ctx, x, y, w, h, radius, fillColor, strokeColor = null, lineWidth = 2) {
  const rw = Math.max(1, Number(w) || 1);
  const rh = Math.max(1, Number(h) || 1);
  const rad = clamp(radius, 0, Math.min(rw, rh) / 2, 0);

  ctx.save();
  try {
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + rw - rad, y);
    ctx.quadraticCurveTo(x + rw, y, x + rw, y + rad);
    ctx.lineTo(x + rw, y + rh - rad);
    ctx.quadraticCurveTo(x + rw, y + rh, x + rw - rad, y + rh);
    ctx.lineTo(x + rad, y + rh);
    ctx.quadraticCurveTo(x, y + rh, x, y + rh - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();

    if (fillColor) {
      ctx.fillStyle = fillColor;
      ctx.fill();
    }
    if (strokeColor) {
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = lineWidth;
      ctx.stroke();
    }
  } finally {
    ctx.restore();
  }
}

export function drawSquare(ctx, x, y, r, fillColor, strokeColor = null, lineWidth = 2) {
  const half = Math.max(2, (Number(r) || 10) * 0.84);
  drawRoundedRect(ctx, x - half, y - half, half * 2, half * 2, half * 0.22, fillColor, strokeColor, lineWidth);
}

export function drawTriangle(ctx, x, y, r, fillColor, strokeColor = null, lineWidth = 2) {
  const rad = Math.max(2, Number(r) || 10);
  ctx.save();
  try {
    ctx.beginPath();
    ctx.moveTo(x, y - rad);
    ctx.lineTo(x + rad * 0.94, y + rad * 0.78);
    ctx.lineTo(x - rad * 0.94, y + rad * 0.78);
    ctx.closePath();
    if (fillColor) {
      ctx.fillStyle = fillColor;
      ctx.fill();
    }
    if (strokeColor) {
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = lineWidth;
      ctx.stroke();
    }
  } finally {
    ctx.restore();
  }
}

export function drawStar(ctx, x, y, r, fillColor, strokeColor = null, points = 5, lineWidth = 2) {
  const outerR = Math.max(2, Number(r) || 10);
  const innerR = outerR * 0.48; // Wyraźna, pełna sylwetka dla oka V=0,4
  const step = Math.PI / points;

  ctx.save();
  try {
    ctx.beginPath();
    for (let i = 0; i < points * 2; i += 1) {
      const currR = i % 2 === 0 ? outerR : innerR;
      const angle = -Math.PI / 2 + i * step;
      const px = x + Math.cos(angle) * currR;
      const py = y + Math.sin(angle) * currR;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();

    if (fillColor) {
      ctx.fillStyle = fillColor;
      ctx.fill();
    }
    if (strokeColor) {
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = lineWidth;
      ctx.stroke();
    }
  } finally {
    ctx.restore();
  }
}

export function drawDiamond(ctx, x, y, r, fillColor, strokeColor = null, lineWidth = 2) {
  const rad = Math.max(2, Number(r) || 10);
  ctx.save();
  try {
    ctx.beginPath();
    ctx.moveTo(x, y - rad);
    ctx.lineTo(x + rad * 0.78, y);
    ctx.lineTo(x, y + rad);
    ctx.lineTo(x - rad * 0.78, y);
    ctx.closePath();

    if (fillColor) {
      ctx.fillStyle = fillColor;
      ctx.fill();
    }
    if (strokeColor) {
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = lineWidth;
      ctx.stroke();
    }
  } finally {
    ctx.restore();
  }
}

export function drawHeart(ctx, x, y, r, fillColor, strokeColor = null, lineWidth = 2) {
  const rad = Math.max(2, Number(r) || 10);
  ctx.save();
  try {
    ctx.beginPath();
    ctx.moveTo(x, y + rad * 0.92);
    ctx.bezierCurveTo(x - rad * 1.25, y + rad * 0.10, x - rad * 0.95, y - rad * 0.98, x, y - rad * 0.30);
    ctx.bezierCurveTo(x + rad * 0.95, y - rad * 0.98, x + rad * 1.25, y + rad * 0.10, x, y + rad * 0.92);
    ctx.closePath();

    if (fillColor) {
      ctx.fillStyle = fillColor;
      ctx.fill();
    }
    if (strokeColor) {
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = lineWidth;
      ctx.stroke();
    }
  } finally {
    ctx.restore();
  }
}

export function drawShapeByName(ctx, name, x, y, r, fillColor, strokeColor = null, lineWidth = 2) {
  switch (name) {
    case 'star':
      drawStar(ctx, x, y, r, fillColor, strokeColor, 5, lineWidth);
      break;
    case 'square':
      drawSquare(ctx, x, y, r, fillColor, strokeColor, lineWidth);
      break;
    case 'triangle':
      drawTriangle(ctx, x, y, r, fillColor, strokeColor, lineWidth);
      break;
    case 'heart':
      drawHeart(ctx, x, y, r, fillColor, strokeColor, lineWidth);
      break;
    case 'diamond':
      drawDiamond(ctx, x, y, r, fillColor, strokeColor, lineWidth);
      break;
    default:
      drawCircle(ctx, x, y, r, fillColor, strokeColor, lineWidth);
      break;
  }
}

/**
 * Dwukolorowy Obiekt Fuzji (+3 pkt / Power-up):
 * zewnętrzny pierścień w kanale Oka P + wyraźny rdzeń w kanale Oka L.
 */
export function drawFusionTarget(ctx, x, y, r, col, shape = 'star') {
  const rad = Math.max(10, Number(r) || 20);
  const ringWidth = Math.max(4, Math.round(rad * 0.22));
  drawCircle(ctx, x, y, rad, null, col.obstacle, ringWidth);
  drawShapeByName(ctx, shape, x, y, rad * 0.62, col.target, null);
}

/**
 * Monochromatyczny pierścień odliczania czasu (dokładnie w kolorze kanału tego samego oka!).
 */
export function drawMonoTimerRing(ctx, x, y, r, fraction, color, lineWidth = 4) {
  const f = clamp(fraction, 0, 1, 0);
  if (f <= 0) return;
  const rad = Math.max(4, Number(r) || 12);

  ctx.save();
  try {
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.lineCap = 'butt';
    ctx.beginPath();
    ctx.arc(x, y, rad, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * f);
    ctx.stroke();
  } finally {
    ctx.restore();
  }
}

/**
 * Paletka gracza: neutralna ramka (kotwica fuzji) + górny obrys łapania w kanale Oka L.
 */
export function drawPaddle(ctx, x, y, w, h, col) {
  const rw = Math.max(20, Number(w) || 96);
  const rh = Math.max(10, Number(h) || 16);
  const left = x - rw / 2;
  const top = y - rh / 2;

  drawRoundedRect(ctx, left, top, rw, rh, 6, col.bg, col.anchorStrong, 2.5);
  // Wyraźna strefa łapania na górze w kolorze Oka Lewego
  drawRoundedRect(ctx, left + 3, top + 2, rw - 6, Math.max(5, Math.round(rh * 0.45)), 3, col.target, null);
}

/**
 * Prosty celownik (kotwica fuzji obuoczna + punkcik środka w kanale Oka L).
 */
export function drawCrosshair(ctx, x, y, r, col) {
  const rad = Math.max(8, Number(r) || 16);
  ctx.save();
  try {
    ctx.strokeStyle = col.anchorStrong;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.moveTo(x - rad - 5, y);
    ctx.lineTo(x - rad * 0.45, y);
    ctx.moveTo(x + rad * 0.45, y);
    ctx.lineTo(x + rad + 5, y);
    ctx.moveTo(x, y - rad - 5);
    ctx.lineTo(x, y - rad * 0.45);
    ctx.moveTo(x, y + rad * 0.45);
    ctx.lineTo(x, y + rad + 5);
    ctx.stroke();

    ctx.fillStyle = col.target;
    ctx.beginPath();
    ctx.arc(x, y, 3, 0, Math.PI * 2);
    ctx.fill();
  } finally {
    ctx.restore();
  }
}

/**
 * Czysta przeszkoda / blok w kanale Oka Prawego (dominującego).
 */
export function drawObstacleBlock(ctx, x, y, w, h, col, radius = 6) {
  drawRoundedRect(ctx, x, y, w, h, radius, col.obstacle, null);
}
