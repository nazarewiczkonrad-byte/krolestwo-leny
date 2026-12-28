/**
 * Gra 28: Równe Linie — Ostrość Pozycyjna Vernier (Wyspa 5: Tryb Matowej Taśmy!)
 * Krok 6.6 (v4.0 PRO) | BEZ okularów R/G | Przesunięcie w prawdziwych mm (Karta 8,5 cm!)
 *
 * Poz. 1–5: dwie pionowe kreski — „Czy GÓRNA kreska jest na LEWO czy na PRAWO?”
 * Poz. 6–10: naprzemiennie pionowe i poziome („Czy PRAWA kreska jest WYŻEJ czy NIŻEJ?”)
 */

import { clamp } from '../core/storage.js';
import {
  CW,
  CH,
  createPlStaircase,
  drawCircle,
  drawRoundedRect
} from '../core/optics.js';

const OFFSET_MM_STEPS = Object.freeze([4.5, 3.6, 2.9, 2.3, 1.8, 1.4, 1.1, 0.85, 0.65, 0.50]);
const BASE_CX = CW / 2;
const BASE_CY = 224;
const BAR_LEN = 88;
const BAR_THICK = 7;
const BAR_GAP = 10;
const ISI_MS = 250;
const MIN_RT_MS = 220;

let staircase = null;
let orientation = 'vertical'; // 'vertical' | 'horizontal'
let shiftSign = -1;           // vertical: -1 lewo / +1 prawo | horizontal: -1 wyżej / +1 niżej
let jitterX = 0;
let jitterY = 0;
let isiUntilEff = 0;
let trialStartAt = 0;
let prevKeys = { left: false, right: false, up: false, down: false };

function nextTrial(now, api, withIsi = true) {
  orientation = (api.level >= 6 && Math.random() < 0.5) ? 'horizontal' : 'vertical';
  shiftSign = Math.random() < 0.5 ? -1 : 1;
  // Lekkie losowe przesunięcie całej pary zapobiega porównywaniu względem ramki ekranu!
  jitterX = Math.round((Math.random() - 0.5) * 64);
  jitterY = Math.round((Math.random() - 0.5) * 34);
  isiUntilEff = withIsi ? now + ISI_MS : 0;
  trialStartAt = withIsi ? now + ISI_MS : now;
}

function submitAnswer(answerSign, now, api) {
  if (now < isiUntilEff) return;
  const rtMs = Math.round(now - trialStartAt);
  if (rtMs < MIN_RT_MS) return;

  const ok = answerSign === shiftSign;
  if (ok) {
    api.hit({ points: 1, x: BASE_CX + jitterX, rtMs });
    api.flash('hit');
  } else {
    api.miss({ x: BASE_CX + jitterX, rtMs });
    api.flash('col');
  }
  staircase.step(ok);
  nextTrial(now, api, true);
}

function drawVernierPair(ctx, cx, cy, offsetPx, orient, sign, color) {
  ctx.save();
  try {
    ctx.fillStyle = color;
    if (orient === 'vertical') {
      // Dolna kreska bazowa (nieruchoma) + górna przesunięta o sign * offsetPx w poziomie
      ctx.fillRect(cx - BAR_THICK / 2, cy + BAR_GAP / 2, BAR_THICK, BAR_LEN);
      ctx.fillRect(cx + sign * offsetPx - BAR_THICK / 2, cy - BAR_GAP / 2 - BAR_LEN, BAR_THICK, BAR_LEN);
    } else {
      // Lewa kreska bazowa + prawa przesunięta o sign * offsetPx w pionie (-1 góra, +1 dół)
      ctx.fillRect(cx - BAR_GAP / 2 - BAR_LEN, cy - BAR_THICK / 2, BAR_LEN, BAR_THICK);
      ctx.fillRect(cx + BAR_GAP / 2, cy + sign * offsetPx - BAR_THICK / 2, BAR_LEN, BAR_THICK);
    }
  } finally {
    ctx.restore();
  }
}

export default {
  id: 'vernier',
  island: 5,
  mode: 'patch',
  isPlGame: true,
  scoringMode: 'staircase',
  preferredBg: 'dark',
  plKey: 'vernier',
  plChoicesCount: 2,
  paceGroup: 'tactical',
  name: 'Równe Linie (Vernier)',
  tag: 'Taśma • Fiksacja mm',
  icon: '📏',
  desc: 'Oceń, w którą stronę przesunięta jest druga kreska — trenuje ultra-precyzję centrum wzroku!',
  controls: 'tap',
  defaultDurationSec: 60,

  init(api) {
    staircase = createPlStaircase({
      values: OFFSET_MM_STEPS,
      seedValue: api.plSeedThreshold,
      downCount: 2,
      seedEaseMult: 1.45
    });
    prevKeys = { left: false, right: false, up: false, down: false };
    nextTrial(0, api, false);
  },

  onRoundStart(now, api) {
    nextTrial(now, api, false);
  },

  getPlMetrics() {
    return {
      metricName: 'vernierMm',
      value: staircase ? staircase.getThreshold() : null,
      cpd: null
    };
  },

  getPlHudLabel() {
    return `Krok: ${staircase ? staircase.getCurrent().toFixed(2) : '—'} mm`;
  },

  onPointerDown(x, _y, now, api) {
    // Lewy przycisk = -1 (LEWO lub WYŻEJ), Prawy przycisk = +1 (PRAWO lub NIŻEJ)
    submitAnswer(x < CW / 2 ? -1 : 1, now, api);
  },

  update(_dt, now, api) {
    const lk = Boolean(api.input.k.left);
    const rk = Boolean(api.input.k.right);
    const uk = Boolean(api.input.k.up);
    const dk = Boolean(api.input.k.down);

    if (orientation === 'vertical') {
      if (lk && !prevKeys.left) { api.markActive('keyboard'); submitAnswer(-1, now, api); }
      if (rk && !prevKeys.right) { api.markActive('keyboard'); submitAnswer(1, now, api); }
    } else {
      if (uk && !prevKeys.up) { api.markActive('keyboard'); submitAnswer(-1, now, api); }
      if (dk && !prevKeys.down) { api.markActive('keyboard'); submitAnswer(1, now, api); }
    }
    prevKeys = { left: lk, right: rk, up: uk, down: dk };
  },

  draw(ctx, col, api) {
    const ppm = clamp(api.pxPerMm, 2, 25, 3.78);
    const offsetMm = staircase ? staircase.getCurrent() : 3.6;
    const offsetPx = Math.max(1.2, offsetMm * ppm);

    // Spokojne okrągłe pole obserwacji (zero krawędzi równoległych do kresek!)
    drawCircle(ctx, BASE_CX, BASE_CY, 148, null, col.anchorSoft, 1.5);

    if (api.now < isiUntilEff) {
      drawCircle(ctx, BASE_CX, BASE_CY, 3.5, col.anchorStrong, null);
    } else {
      drawVernierPair(ctx, BASE_CX + jitterX, BASE_CY + jitterY, offsetPx, orientation, shiftSign, '#ebe6d6');
    }

    // Dwa duże przyciski dotykowe dopasowane do orientacji zadania
    drawRoundedRect(ctx, 88, 404, 276, 82, 16, 'rgba(34,44,68,0.9)', '#cbd5e6', 2);
    drawRoundedRect(ctx, 456, 404, 276, 82, 16, 'rgba(34,44,68,0.9)', '#cbd5e6', 2);

    ctx.save();
    try {
      ctx.fillStyle = '#f5f1e6';
      ctx.font = '800 24px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      if (orientation === 'vertical') {
        ctx.fillText('← NA LEWO', 226, 445);
        ctx.fillText('NA PRAWO →', 594, 445);
      } else {
        ctx.fillText('↑ WYŻEJ', 226, 445);
        ctx.fillText('NIŻEJ ↓', 594, 445);
      }

      ctx.fillStyle = col.anchor;
      ctx.font = '700 13px system-ui, sans-serif';
      const prompt = orientation === 'vertical'
        ? `Górna kreska jest na lewo czy na prawo od dolnej? (${offsetMm.toFixed(2)} mm)`
        : `Prawa kreska jest wyżej czy niżej od lewej? (${offsetMm.toFixed(2)} mm)`;
      ctx.fillText(prompt, BASE_CX, 56);
    } finally {
      ctx.restore();
    }
  },

  drawCountdown(ctx, col) {
    drawCircle(ctx, BASE_CX, BASE_CY, 148, null, col.anchorSoft, 1.5);
  },

  drawPreview(ctx, col) {
    drawCircle(ctx, CW / 2, 260, 128, null, col.anchorSoft, 2);
    drawVernierPair(ctx, CW / 2, 260, 14, 'vertical', 1, '#ebe6d6');
  }
};
