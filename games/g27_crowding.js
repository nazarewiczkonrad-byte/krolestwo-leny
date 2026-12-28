/**
 * Gra 27: E w Ścisku — Anty-Crowding (Wyspa 5: Tryb Matowej Taśmy!)
 * Krok 6.6 (v4.0 PRO) | BEZ okularów R/G | Papier #cfcfc8 + tusz #181b24 (jak tablica ETDRS!)
 *
 * Stały czytelny rozmiar optotypu E; trudność rośnie przez zacieśnianie odstępu
 * sąsiednich dystraktorów (`spacingRatio`: 2.8× -> 0.85× rozmiaru litery!).
 */

import { clamp } from '../core/storage.js';
import {
  CW,
  createPlStaircase,
  drawCircle,
  drawRoundedRect
} from '../core/optics.js';

const SPACING_STEPS = Object.freeze([2.8, 2.4, 2.0, 1.7, 1.45, 1.25, 1.1, 0.95, 0.85]);
const CENTER_X = CW / 2;
const CENTER_Y = 224;
const ISI_MS = 250;
const MIN_RT_MS = 220;

const DIRS = Object.freeze([
  { id: 'left',  label: '⬅️', angle: Math.PI,      x: 96,  keys: ['ArrowLeft', 'KeyA'] },
  { id: 'up',    label: '⬆️', angle: -Math.PI / 2, x: 256, keys: ['ArrowUp', 'KeyW'] },
  { id: 'down',  label: '⬇️', angle: Math.PI / 2,  x: 416, keys: ['ArrowDown', 'KeyS'] },
  { id: 'right', label: '➡️', angle: 0,            x: 576, keys: ['ArrowRight', 'KeyD'] }
]);
const BTN_W = 146;
const BTN_Y = 402;
const BTN_H = 88;

let staircase = null;
let targetDir = DIRS[3];
let letterSize = 48;
let distractorMode = 4; // 4 (krzyż) na Poz. 1–5, 8 (pełna ramka) na Poz. 6–10
let isiUntilEff = 0;
let trialStartAt = 0;
let prevKeyState = {};

/**
 * Standardowy optotyp Tumbling E (siatka 5×5) w wysokim kontraście na miękkim papierze.
 */
function drawSloanE(ctx, cx, cy, sizePx, angleRad, color) {
  const u = Math.max(2.5, sizePx / 5);
  ctx.save();
  try {
    ctx.translate(cx, cy);
    ctx.rotate(angleRad);
    ctx.fillStyle = color;
    ctx.fillRect(-2.5 * u, -2.5 * u, u, 5 * u);
    ctx.fillRect(-2.5 * u, -2.5 * u, 5 * u, u);
    ctx.fillRect(-2.5 * u, -0.5 * u, 4.4 * u, u);
    ctx.fillRect(-2.5 * u, 1.5 * u, 5 * u, u);
  } finally {
    ctx.restore();
  }
}

/**
 * Dystraktor optometryczny o identycznej gęstości kresek co E (ramka lub H).
 */
function drawDistractorBox(ctx, cx, cy, sizePx, isAlt, color) {
  const u = Math.max(2.5, sizePx / 5);
  ctx.save();
  try {
    ctx.fillStyle = color;
    if (isAlt) {
      // Kształt „H”
      ctx.fillRect(-2.5 * u, -2.5 * u, u, 5 * u);
      ctx.fillRect(1.5 * u, -2.5 * u, u, 5 * u);
      ctx.fillRect(-2.5 * u, -0.5 * u, 5 * u, u);
    } else {
      // Kształt pustej ramki „□”
      ctx.fillRect(-2.5 * u, -2.5 * u, 5 * u, u);
      ctx.fillRect(-2.5 * u, 1.5 * u, 5 * u, u);
      ctx.fillRect(-2.5 * u, -2.5 * u, u, 5 * u);
      ctx.fillRect(1.5 * u, -2.5 * u, u, 5 * u);
    }
  } finally {
    ctx.restore();
  }
}

function nextTrial(now, withIsi = true) {
  targetDir = DIRS[Math.floor(Math.random() * DIRS.length)];
  isiUntilEff = withIsi ? now + ISI_MS : 0;
  trialStartAt = withIsi ? now + ISI_MS : now;
}

function submitAnswer(dirId, now, api) {
  if (now < isiUntilEff) return;
  const rtMs = Math.round(now - trialStartAt);
  if (rtMs < MIN_RT_MS) return;

  const ok = dirId === targetDir.id;
  if (ok) {
    api.hit({ points: 1, x: CENTER_X, rtMs, isCrowded: true });
    api.flash('hit');
  } else {
    api.miss({ x: CENTER_X, rtMs, isCrowded: true });
    api.flash('col');
  }
  staircase.step(ok);
  nextTrial(now, true);
}

export default {
  id: 'crowding',
  island: 5,
  mode: 'patch',
  isPlGame: true,
  scoringMode: 'staircase',
  preferredBg: 'paper',
  plKey: 'crowding',
  plChoicesCount: 4,
  paceGroup: 'tactical',
  name: 'E w Ścisku (Crowding)',
  tag: 'Taśma • Anty-Crowding',
  icon: '🧱',
  desc: 'Wskaż, w którą stronę patrzą ząbki środkowego „E”, gdy sąsiedzi podchodzą coraz bliżej!',
  controls: 'tap',
  defaultDurationSec: 60,

  init(api) {
    const lvl = api.level;
    const baseSize = lvl <= 3 ? 52 : (lvl <= 6 ? 46 : 40);
    // Twardy próg bezpieczeństwa rozmiaru litery pod V=0,4
    letterSize = Math.round(clamp(baseSize * clamp(api.sizeMult, 0.9, 1.3, 1), 36, 62, 46));
    distractorMode = lvl <= 5 ? 4 : 8;

    staircase = createPlStaircase({
      values: SPACING_STEPS,
      seedValue: api.plSeedThreshold,
      downCount: 2,
      seedEaseMult: 1.35
    });
    prevKeyState = {};
    nextTrial(0, false);
  },

  onRoundStart(now) {
    nextTrial(now, false);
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
    if (y >= BTN_Y - 12 && y <= BTN_Y + BTN_H + 16) {
      for (let i = 0; i < DIRS.length; i += 1) {
        const d = DIRS[i];
        if (x >= d.x - 6 && x <= d.x + BTN_W + 6) {
          submitAnswer(d.id, now, api);
          return;
        }
      }
    }
  },

  update(_dt, now, api) {
    for (let i = 0; i < DIRS.length; i += 1) {
      const d = DIRS[i];
      const pressed = d.keys.some((k) => {
        if (k === 'ArrowLeft' || k === 'KeyA') return api.input.k.left;
        if (k === 'ArrowUp' || k === 'KeyW') return api.input.k.up;
        if (k === 'ArrowDown' || k === 'KeyS') return api.input.k.down;
        if (k === 'ArrowRight' || k === 'KeyD') return api.input.k.right;
        return false;
      });
      if (pressed && !prevKeyState[d.id]) {
        api.markActive('keyboard');
        submitAnswer(d.id, now, api);
      }
      prevKeyState[d.id] = pressed;
    }
  },

  draw(ctx, col, api) {
    const ratio = staircase ? staircase.getCurrent() : 2.0;
    // Odległość środek-do-środka = rozmiar litery × (1 + odstęp krawędź-krawędź)
    const step = letterSize * ratio;

    if (api.now < isiUntilEff) {
      drawCircle(ctx, CENTER_X, CENTER_Y, 4, col.target, null);
    } else {
      // Sąsiedzi (dystraktory crowdingu)
      const offsets = distractorMode === 8
        ? [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]]
        : [[-1, 0], [1, 0], [0, -1], [0, 1]];

      offsets.forEach(([ox, oy], idx) => {
        drawDistractorBox(ctx, CENTER_X + ox * step, CENTER_Y + oy * step, letterSize, idx % 2 === 1, col.obstacle);
      });

      // Środkowy optotyp „E” (cel Oka Lewego!)
      drawSloanE(ctx, CENTER_X, CENTER_Y, letterSize, targetDir.angle, col.target);
    }

    // Duże przyciski kierunków na dole
    for (let i = 0; i < DIRS.length; i += 1) {
      const d = DIRS[i];
      drawRoundedRect(ctx, d.x, BTN_Y, BTN_W, BTN_H, 16, '#232834', '#4e5563', 2);
      ctx.save();
      try {
        ctx.fillStyle = '#f5f1e6';
        ctx.font = '800 34px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(d.label, d.x + BTN_W / 2, BTN_Y + BTN_H / 2 + 1);
      } finally {
        ctx.restore();
      }
    }

    ctx.save();
    try {
      ctx.fillStyle = '#333844';
      ctx.font = '700 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`Którędy patrzą ząbki środkowego E? (odstęp ${ratio.toFixed(2)}×)`, CENTER_X, 60);
    } finally {
      ctx.restore();
    }
  },

  drawCountdown(ctx, col) {
    drawCircle(ctx, CENTER_X, CENTER_Y, 44, null, col.anchorSoft, 2);
  },

  drawPreview(ctx, col) {
    const s = 44;
    const gap = 64;
    drawDistractorBox(ctx, CW / 2 - gap, 260, s, false, col.obstacle);
    drawDistractorBox(ctx, CW / 2 + gap, 260, s, true, col.obstacle);
    drawDistractorBox(ctx, CW / 2, 260 - gap, s, true, col.obstacle);
    drawDistractorBox(ctx, CW / 2, 260 + gap, s, false, col.obstacle);
    drawSloanE(ctx, CW / 2, 260, s, 0, col.target);
  }
};
