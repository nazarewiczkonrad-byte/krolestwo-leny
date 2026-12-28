/**
 * Gra 33: Wykreślanka Liter — Crowding → Czytanie (Wyspa 5: Tryb Matowej Taśmy!)
 * Krok 9.3 (v6.0) | BEZ okularów R/G | Badania Birch / Kelly / Greenwood (2024–2026)
 *
 * Miękkie papierowe tło #cfcfc8 + ciemny tusz #181b24 (jak książka i tablica!).
 * Trening rozróżniania mylonych liter (b/d/p/q, m/n/w) i polskich słów w zacieśnianym ścisku.
 */

import { clamp } from '../core/storage.js';
import {
  CW,
  createPlStaircase,
  drawCircle,
  drawRoundedRect
} from '../core/optics.js';

const SPACING_STEPS = Object.freeze([2.4, 2.1, 1.85, 1.6, 1.4, 1.22, 1.08, 0.96]);
const ISI_MS = 240;
const MIN_RT_MS = 220;

const LETTER_SETS = Object.freeze([
  ['b', 'd', 'p', 'q'],
  ['m', 'n', 'w', 'u'],
  ['c', 'e', 'o', 'a'],
  ['t', 'l', 'i', 'f'],
  ['s', 'z', 'c', 'x']
]);

const WORD_SETS = Object.freeze([
  ['KOT', 'KOC', 'KOS', 'KOK'],
  ['LAS', 'LOS', 'LIS', 'LUK'],
  ['DOM', 'DYM', 'DAM', 'DÓŁ'],
  ['NOS', 'NOC', 'NÓG', 'NIĆ'],
  ['RAK', 'ROK', 'RÓW', 'RÓG'],
  ['MAMA', 'MAPA', 'MASA', 'MATA']
]);

let staircase = null;
let targetText = 'b';
let cells = [];        // [{ text, x, y, w, h, isTarget }]
let isWordMode = false;
let trialCount = 0;
let isiUntilEff = 0;
let trialStartAt = 0;

function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp;
  }
  return arr;
}

function buildTrial(now, api, withIsi = true) {
  trialCount += 1;
  const lvl = api.level;
  const ratio = staircase ? staircase.getCurrent() : 2.0;

  isWordMode = lvl >= 3 && (trialCount % 3 === 0);
  cells = [];

  if (isWordMode) {
    const set = shuffle([...WORD_SETS[Math.floor(Math.random() * WORD_SETS.length)]]);
    targetText = set[0];
    const items = shuffle([...set]);
    const cellW = Math.round(clamp(74 * ratio, 92, 168, 130));
    const cellH = 68;
    const gapX = Math.round(clamp(18 * (ratio - 0.7), 6, 36, 18));
    const gapY = Math.round(clamp(18 * (ratio - 0.7), 8, 34, 18));
    const totalW = 2 * cellW + gapX;
    const totalH = 2 * cellH + gapY;
    const sx = Math.floor((CW - totalW) / 2);
    const sy = Math.floor(296 - totalH / 2);

    items.forEach((txt, idx) => {
      const c = idx % 2;
      const r = Math.floor(idx / 2);
      cells.push({
        text: txt,
        x: sx + c * (cellW + gapX),
        y: sy + r * (cellH + gapY),
        w: cellW,
        h: cellH,
        isTarget: txt === targetText
      });
    });
  } else {
    const set = LETTER_SETS[Math.floor(Math.random() * LETTER_SETS.length)];
    targetText = set[Math.floor(Math.random() * set.length)];
    const distractors = set.filter((ch) => ch !== targetText);

    const cols = lvl <= 3 ? 3 : 4;
    const rows = lvl <= 5 ? 2 : 3;
    const total = cols * rows;
    const targetIdx = Math.floor(Math.random() * total);

    const baseCell = 46;
    const step = clamp(baseCell * ratio, 48, 108, 76);
    const totalW = (cols - 1) * step + baseCell;
    const totalH = (rows - 1) * step + baseCell;
    const sx = Math.floor((CW - totalW) / 2);
    const sy = Math.floor(306 - totalH / 2);

    for (let i = 0; i < total; i += 1) {
      const c = i % cols;
      const r = Math.floor(i / cols);
      const isT = i === targetIdx;
      const ch = isT ? targetText : distractors[Math.floor(Math.random() * distractors.length)];
      cells.push({
        text: ch,
        x: sx + c * step,
        y: sy + r * step,
        w: baseCell,
        h: baseCell,
        isTarget: isT
      });
    }
  }

  isiUntilEff = withIsi ? now + ISI_MS : 0;
  trialStartAt = withIsi ? now + ISI_MS : now;
}

export default {
  id: 'reading',
  island: 5,
  mode: 'patch',
  isPlGame: true,
  scoringMode: 'staircase',
  preferredBg: 'paper',
  plKey: 'reading',
  plChoicesCount: 4,
  paceGroup: 'tactical',
  name: 'Wykreślanka Liter',
  tag: 'Taśma • Czytanie PL',
  icon: '📖',
  desc: 'Znajdź szukaną literę lub słowo w coraz ciaśniejszym tłumie sąsiadów — super na płynność czytania!',
  controls: 'tap',
  defaultDurationSec: 60,

  init(api) {
    trialCount = 0;
    staircase = createPlStaircase({
      values: SPACING_STEPS,
      seedValue: api.plSeedThreshold,
      downCount: 2,
      seedEaseMult: 1.35
    });
    buildTrial(0, api, false);
  },

  onRoundStart(now, api) {
    buildTrial(now, api, false);
  },

  getPlMetrics() {
    return {
      metricName: 'spacingRatio',
      value: staircase ? staircase.getThreshold() : null,
      cpd: null
    };
  },

  getPlHudLabel() {
    return `Odstęp: ${staircase ? staircase.getCurrent().toFixed(2) : '—'}×`;
  },

  onPointerDown(x, y, now, api) {
    if (now < isiUntilEff) return;
    const rtMs = Math.round(now - trialStartAt);
    if (rtMs < MIN_RT_MS) return;

    let hitIdx = -1;
    let bestDist = Infinity;
    for (let i = 0; i < cells.length; i += 1) {
      const c = cells[i];
      const cx = c.x + c.w / 2;
      const cy = c.y + c.h / 2;
      const pad = c.isTarget ? 10 : 4;
      if (x >= c.x - pad && x <= c.x + c.w + pad && y >= c.y - pad && y <= c.y + c.h + pad) {
        const d = Math.hypot(x - cx, y - cy);
        if (d < bestDist) { bestDist = d; hitIdx = i; }
      }
    }
    if (hitIdx < 0) return;

    const picked = cells[hitIdx];
    if (picked.isTarget) {
      api.hit({ points: isWordMode ? 2 : 1, x: picked.x + picked.w / 2, rtMs, isCrowded: true });
      api.flash('hit');
    } else {
      api.miss({ x: picked.x + picked.w / 2, rtMs, isCrowded: true });
      api.flash('col');
    }
    staircase.step(picked.isTarget);
    buildTrial(now, api, true);
  },

  draw(ctx, col, api) {
    // Szukany wzór na górze (czysta tabliczka!)
    const badgeW = isWordMode ? 170 : 94;
    drawRoundedRect(ctx, CW / 2 - badgeW / 2, 56, badgeW, 74, 18, '#232834', '#4e5563', 2.5);
    ctx.save();
    try {
      ctx.fillStyle = '#f5f1e6';
      ctx.font = `900 ${isWordMode ? 32 : 44}px system-ui, -apple-system, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(targetText, CW / 2, 95);

      ctx.fillStyle = '#3a404e';
      ctx.font = '700 13px system-ui, sans-serif';
      ctx.fillText(`Znajdź dokładnie taki sam znak poniżej! (odstęp ${staircase ? staircase.getCurrent().toFixed(2) : '2.00'}×)`, CW / 2, 148);
    } finally { ctx.restore(); }

    if (api.now < isiUntilEff) {
      drawCircle(ctx, CW / 2, 306, 4, col.target, null);
      return;
    }

    ctx.save();
    try {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let i = 0; i < cells.length; i += 1) {
        const c = cells[i];
        // Delikatna ramka pola kliknięcia
        drawRoundedRect(ctx, c.x, c.y, c.w, c.h, 10, 'rgba(255,255,255,0.22)', col.anchorSoft, 1.5);
        ctx.fillStyle = col.target;
        ctx.font = `900 ${isWordMode ? 28 : 34}px system-ui, -apple-system, sans-serif`;
        ctx.fillText(c.text, c.x + c.w / 2, c.y + c.h / 2 + 2);
      }
    } finally { ctx.restore(); }
  },

  drawCountdown(ctx, col) {
    drawCircle(ctx, CW / 2, 290, 44, null, col.anchorSoft, 2);
  },

  drawPreview(ctx, col) {
    drawRoundedRect(ctx, CW / 2 - 48, 80, 96, 68, 16, '#232834', '#4e5563', 2);
    ctx.save();
    try {
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = '#f5f1e6'; ctx.font = '900 40px system-ui, sans-serif'; ctx.fillText('b', CW / 2, 116);
      ctx.fillStyle = col.target; ctx.font = '900 34px system-ui, sans-serif';
      ['d', 'b', 'p', 'q'].forEach((ch, idx) => ctx.fillText(ch, 275 + idx * 90, 290));
    } finally { ctx.restore(); }
  }
};
