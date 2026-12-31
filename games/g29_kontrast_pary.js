/**
 * Gra 29: Tropienie Kontrastu — Landolt C (Wyspa 5: Tryb Matowej Taśmy!)
 * v19.1 | BEZ okularów R/G | Gamma 2.2 + Dithering TPDF ±0.5 LSB + PEST 2-down/1-up
 * Naprawione: pełny dithering pierścieni aż do 3.5% kontrastu + spokojniejszy czas wyszukiwania (bez fałszywych pudłów!)
 */

import { clamp } from '../core/storage.js';
import {
  CW,
  CH,
  createLandoltCCanvas,
  createPlStaircase,
  drawCircle,
  drawLandoltC,
  drawMonoTimerRing
} from '../core/optics.js';

const CONTRAST_STEPS = Object.freeze([85, 68, 54, 43, 34, 27, 21, 16, 12, 9, 7, 5, 3.5]);
const ISI_MS = 250;
const MIN_RT_MS = 220;

let staircase = null;
let rings = [];
let trialStartAt = 0;
let isiUntilEff = 0;
let trialTtlMs = 8500;
let ringCount = 4;
let cachedKey = '';
let cachedClosedCv = null;
const cachedTargetByAngle = new Map();

function getBoardConfig(level) {
  const ttlTable = [10500, 10000, 9500, 9000, 8500, 8000, 7500, 7000, 6600, 6200];
  const ttlMs = ttlTable[Math.round(clamp(level, 1, 10, 1)) - 1];
  const count = level <= 4 ? 4 : (level <= 7 ? 5 : 6);
  const moveSpeed = level <= 6 ? 0 : (20 + (level - 6) * 7);
  const baseR = level <= 3 ? 34 : (level <= 6 ? 30 : 26);
  return { ttlMs, count, moveSpeed, baseR };
}

function ensureRingSprites(r, contrastPct, gamma) {
  const key = `${r}_${contrastPct}_${Number(gamma || 2.2).toFixed(2)}`;
  if (cachedKey === key && cachedClosedCv) return;
  cachedKey = key;
  cachedTargetByAngle.clear();
  const sizePx = Math.round(r * 2 + 12);
  cachedClosedCv = createLandoltCCanvas({
    sizePx, outerR: r, gapAngleRad: 0, contrastPct, bgLinearLum: 0.30, gamma: gamma || 2.2, isTarget: false
  });
}

function getTargetSprite(r, gapAngle, contrastPct, gamma) {
  ensureRingSprites(r, contrastPct, gamma);
  const aKey = gapAngle.toFixed(2);
  if (!cachedTargetByAngle.has(aKey)) {
    const sizePx = Math.round(r * 2 + 12);
    cachedTargetByAngle.set(aKey, createLandoltCCanvas({
      sizePx, outerR: r, gapAngleRad: gapAngle, contrastPct, bgLinearLum: 0.30, gamma: gamma || 2.2, isTarget: true
    }));
  }
  return cachedTargetByAngle.get(aKey);
}

function nextTrial(now, api, withIsi = true) {
  const cfg = getBoardConfig(api.level);
  ringCount = cfg.count;
  trialTtlMs = cfg.ttlMs;
  const r = Math.round(clamp(cfg.baseR * clamp(api.sizeMult, 0.88, 1.25, 1), 22, 40, cfg.baseR));
  const minDist = Math.max(122, r * 3.6);
  const targetIdx = Math.floor(Math.random() * cfg.count);
  const gapAngles = [0, Math.PI / 2, Math.PI, -Math.PI / 2];

  rings = [];
  for (let i = 0; i < cfg.count; i += 1) {
    let x = CW / 2;
    let y = CH / 2;
    for (let tries = 0; tries < 40; tries += 1) {
      const cx = 110 + Math.random() * (CW - 220);
      const cy = 96 + Math.random() * (CH - 180);
      if (rings.every((o) => Math.hypot(o.x - cx, o.y - cy) >= minDist)) {
        x = cx; y = cy; break;
      }
      x = cx; y = cy;
    }
    const ang = Math.random() * Math.PI * 2;
    rings.push({
      x, y,
      vx: Math.cos(ang) * cfg.moveSpeed,
      vy: Math.sin(ang) * cfg.moveSpeed,
      r,
      isTarget: i === targetIdx,
      gapAngle: gapAngles[Math.floor(Math.random() * gapAngles.length)]
    });
  }

  isiUntilEff = withIsi ? now + ISI_MS : 0;
  trialStartAt = withIsi ? now + ISI_MS : now;
}

export default {
  id: 'hunt',
  island: 5,
  mode: 'patch',
  isPlGame: true,
  scoringMode: 'staircase',
  preferredBg: 'gray',
  plKey: 'hunt',
  plChoicesCount: 4,
  paceGroup: 'tactical',
  name: 'Tropienie Kontrastu (C)',
  tag: 'Taśma • Landolt C',
  icon: '🔎',
  desc: 'Znajdź i kliknij jedyne kółko z przerwą (literkę C) wśród zamkniętych pierścieni o tym samym kontraście!',
  controls: 'tap',
  defaultDurationSec: 60,

  init(api) {
    cachedKey = '';
    cachedClosedCv = null;
    cachedTargetByAngle.clear();
    staircase = createPlStaircase({
      values: CONTRAST_STEPS,
      seedValue: api.plSeedThreshold,
      downCount: 2,
      seedEaseMult: 1.5
    });
    nextTrial(0, api, false);
  },

  onRoundStart(now, api) {
    nextTrial(now, api, false);
  },

  getPlMetrics() {
    return {
      metricName: 'huntContrastPct',
      value: staircase ? staircase.getThreshold() : null,
      cpd: null
    };
  },

  getPlHudLabel() {
    if (!staircase) return 'Kontr.: —%';
    const v = staircase.getCurrent();
    return `Kontr.: ${v < 5 ? v.toFixed(1) : Math.round(v)}%`;
  },

  update(dt, now, api) {
    if (now < isiUntilEff) return;

    for (let i = 0; i < rings.length; i += 1) {
      const rg = rings[i];
      if (!rg.vx && !rg.vy) continue;
      rg.x += rg.vx * dt;
      rg.y += rg.vy * dt;
      if (rg.x - rg.r < 54) { rg.x = 54 + rg.r; rg.vx = Math.abs(rg.vx); }
      if (rg.x + rg.r > CW - 54) { rg.x = CW - 54 - rg.r; rg.vx = -Math.abs(rg.vx); }
      if (rg.y - rg.r < 68) { rg.y = 68 + rg.r; rg.vy = Math.abs(rg.vy); }
      if (rg.y + rg.r > CH - 52) { rg.y = CH - 52 - rg.r; rg.vy = -Math.abs(rg.vy); }
    }

    if (now - trialStartAt >= trialTtlMs) {
      const target = rings.find((rg) => rg.isTarget);
      api.miss({ x: target ? target.x : CW / 2, isCrowded: ringCount >= 5 });
      api.flash('col');
      staircase.step(false);
      nextTrial(now, api, true);
    }
  },

  onPointerDown(x, y, now, api) {
    if (now < isiUntilEff) return;
    const rtMs = Math.round(now - trialStartAt);
    if (rtMs < MIN_RT_MS) return;

    let hitIdx = -1;
    let bestDist = Infinity;
    for (let i = 0; i < rings.length; i += 1) {
      const rg = rings[i];
      const d = Math.hypot(x - rg.x, y - rg.y);
      if (d <= rg.r + 18 && d < bestDist) {
        bestDist = d;
        hitIdx = i;
      }
    }
    if (hitIdx < 0) return;

    const picked = rings[hitIdx];
    const ok = picked.isTarget;
    if (ok) {
      api.hit({ points: 1, x: picked.x, rtMs, isCrowded: ringCount >= 5 });
      api.flash('hit');
    } else {
      api.miss({ x: picked.x, rtMs, isCrowded: ringCount >= 5 });
      api.flash('col');
    }
    staircase.step(ok);
    nextTrial(now, api, true);
  },

  draw(ctx, col, api) {
    const contrastPct = staircase ? staircase.getCurrent() : 68;
    const frac = api.now < isiUntilEff
      ? 1
      : clamp(1 - (api.now - trialStartAt) / trialTtlMs, 0, 1, 0);

    ctx.save();
    try {
      ctx.fillStyle = '#2d323d';
      ctx.font = '700 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      const cLbl = contrastPct < 5 ? contrastPct.toFixed(1) : Math.round(contrastPct);
      ctx.fillText(`Znajdź pierścień z przerwą (literkę C) • kontrast ${cLbl}%`, CW / 2, 54);
    } finally {
      ctx.restore();
    }
    drawMonoTimerRing(ctx, CW / 2, CH - 24, 9, frac, col.anchorStrong, 3);

    if (api.now < isiUntilEff) {
      drawCircle(ctx, CW / 2, CH / 2, 3.5, col.anchorStrong, null);
      return;
    }

    for (let i = 0; i < rings.length; i += 1) {
      const rg = rings[i];
      drawCircle(ctx, rg.x, rg.y, rg.r + 12, null, col.anchorSoft, 1.2);
      const sprite = rg.isTarget
        ? getTargetSprite(rg.r, rg.gapAngle, contrastPct, api.gamma)
        : (ensureRingSprites(rg.r, contrastPct, api.gamma), cachedClosedCv);
      if (sprite) {
        ctx.drawImage(sprite, rg.x - sprite.width / 2, rg.y - sprite.height / 2);
      }
    }
  },

  drawCountdown(ctx, col) {
    drawCircle(ctx, CW / 2, CH / 2, 42, null, col.anchorSoft, 2);
  },

  drawPreview(ctx, col) {
    const strokeW = 12;
    drawCircle(ctx, 250, 260, 30 - strokeW / 2, null, '#2e3440', strokeW);
    drawLandoltC(ctx, 410, 260, 30, 0, '#2e3440', col.bg);
    drawCircle(ctx, 570, 260, 30 - strokeW / 2, null, '#2e3440', strokeW);
  }
};