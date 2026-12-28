/**
 * Gra 31: Ukryty Pierścień — Contour Integration (Wyspa 5: Tryb Matowej Taśmy!)
 * Krok 9.2 (v6.0) | BEZ okularów R/G | Field / Hess / Kovacs: integracja konturów w V1/V2
 *
 * Pole losowo obróconych łatek Gabora (Gamma 2.2), w którym ukrywa się krąg z prążków
 * ułożonych stycznie wzdłuż okręgu! Poz. 1–4: Lewo vs Prawo • Poz. 5–10: 4 ćwiartki.
 */

import { clamp } from '../core/storage.js';
import {
  CW,
  CH,
  createGaborCanvas,
  createPlStaircase,
  drawCircle
} from '../core/optics.js';

const CONTRAST_STEPS = Object.freeze([90, 76, 64, 54, 45, 37, 30, 24, 19, 15]);
const PATCH_SIZE = 44;
const WL_PX = 12;
const SIGMA_PX = 7.4;
const ISI_MS = 240;
const REVEAL_MS = 450;
const MIN_RT_MS = 220;

const gaborCache = new Map();
let staircase = null;
let bgPatches = [];     // [{ x, y, angle }]
let ringPatches = [];   // [{ x, y, angle }]
let ringCenter = { x: 220, y: 270, r: 74 };
let targetZone = 0;     // 0..1 (2AFC) lub 0..3 (4AFC)
let zoneCount = 2;
let trialStartAt = 0;
let isiUntilEff = 0;
let revealUntilEff = 0;
let prevKeys = { left: false, right: false, up: false, down: false };

function getCachedGabor(contrastPct, gamma) {
  const key = `${contrastPct}_${Number(gamma).toFixed(2)}`;
  if (!gaborCache.has(key)) {
    gaborCache.set(key, createGaborCanvas({
      sizePx: PATCH_SIZE,
      wavelengthPx: WL_PX,
      sigmaPx: SIGMA_PX,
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
    // W createGaborCanvas angleRad=0 daje pionowe paski -> dodajemy theta aby paski leżały stycznie po obwodzie!
    const j = jitterRad > 0 ? (Math.random() - 0.5) * 2 * jitterRad : 0;
    ringPatches.push({ x: px, y: py, angle: theta + j });
  }

  // Siatka tła z losowymi kątami (bez kolizji z elementami pierścienia!)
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
    buildTrial(now, api, false);
  },

  getPlMetrics() {
    return {
      metricName: 'contrastPct',
      value: staircase ? staircase.getThreshold() : null,
      cpd: 2.5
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
    // Subtelne podziały stref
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

    // Chwilowe odsłonięcie pierścienia po odpowiedzi ("Aha!")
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
