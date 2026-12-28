/**
 * Gra 32: Którędy Wieje Wiatr — Global Motion RDK (Wyspa 5: Tryb Matowej Taśmy!)
 * Krok 9.3 (v6.0) | BEZ okularów R/G | Badania Simmers / Giaschi / Meier (szlak grzbietowy MT)
 *
 * 130 kropek w polu kołowym: część (coherencePct 95% -> 10%) płynie spójnie w 1 kierunku,
 * a reszta porusza się losowo. Krótki czas życia kropki wyklucza śledzenie pojedynczego punktu!
 */

import { clamp } from '../core/storage.js';
import {
  CW,
  createPlStaircase,
  drawCircle,
  drawRoundedRect
} from '../core/optics.js';

const COHERENCE_STEPS = Object.freeze([95, 80, 68, 56, 46, 37, 30, 24, 19, 14, 10]);
const FIELD_CX = CW / 2;
const FIELD_CY = 224;
const FIELD_R = 152;
const DOT_COUNT = 130;
const ISI_MS = 240;
const MIN_RT_MS = 220;

const DIRS = Object.freeze([
  { id: 'left',  label: '⬅️ Lewo',  vx: -1, vy: 0,  x: 96,  keys: ['ArrowLeft', 'KeyA'] },
  { id: 'up',    label: '⬆️ Góra',  vx: 0,  vy: -1, x: 256, keys: ['ArrowUp', 'KeyW'] },
  { id: 'down',  label: '⬇️ Dół',   vx: 0,  vy: 1,  x: 416, keys: ['ArrowDown', 'KeyS'] },
  { id: 'right', label: '➡️ Prawo', vx: 1,  vy: 0,  x: 576, keys: ['ArrowRight', 'KeyD'] }
]);
const BTN_W = 146;
const BTN_Y = 402;
const BTN_H = 88;

let staircase = null;
let targetDir = DIRS[3];
let dots = [];        // { x, y, vx, vy, isSignal, life }
let dotSpeed = 128;
let isiUntilEff = 0;
let trialStartAt = 0;
let prevKeyState = {};

function randomPointInCircle() {
  const r = Math.sqrt(Math.random()) * (FIELD_R - 8);
  const a = Math.random() * Math.PI * 2;
  return { x: FIELD_CX + Math.cos(a) * r, y: FIELD_CY + Math.sin(a) * r };
}

function makeDot(isSignal) {
  const p = randomPointInCircle();
  const ang = Math.random() * Math.PI * 2;
  return {
    x: p.x,
    y: p.y,
    vx: isSignal ? targetDir.vx * dotSpeed : Math.cos(ang) * dotSpeed,
    vy: isSignal ? targetDir.vy * dotSpeed : Math.sin(ang) * dotSpeed,
    isSignal,
    life: 0.2 + Math.random() * 0.75
  };
}

function buildDots() {
  const coh = staircase ? staircase.getCurrent() : 80;
  const sigCount = Math.round((coh / 100) * DOT_COUNT);
  dots = [];
  for (let i = 0; i < DOT_COUNT; i += 1) {
    dots.push(makeDot(i < sigCount));
  }
}

function nextTrial(now, api, withIsi = true) {
  targetDir = DIRS[Math.floor(Math.random() * DIRS.length)];
  // Na wyższych poziomach mniejsza prędkość = mniejsze przesunięcie Δx (kluczowe wg Giaschi!)
  dotSpeed = api.level <= 5 ? (135 - (api.level - 1) * 6) : (105 - (api.level - 6) * 6);
  buildDots();
  isiUntilEff = withIsi ? now + ISI_MS : 0;
  trialStartAt = withIsi ? now + ISI_MS : now;
}

function submitAnswer(dirId, now, api) {
  if (now < isiUntilEff) return;
  const rtMs = Math.round(now - trialStartAt);
  if (rtMs < MIN_RT_MS) return;

  const ok = dirId === targetDir.id;
  if (ok) {
    api.hit({ points: 1, x: FIELD_CX, rtMs });
    api.flash('hit');
  } else {
    api.miss({ x: FIELD_CX, rtMs });
    api.flash('col');
  }
  staircase.step(ok);
  nextTrial(now, api, true);
}

export default {
  id: 'motion',
  island: 5,
  mode: 'patch',
  isPlGame: true,
  scoringMode: 'staircase',
  preferredBg: 'dark',
  plKey: 'motion',
  plChoicesCount: 4,
  paceGroup: 'tactical',
  name: 'Którędy Wieje Wiatr',
  tag: 'Taśma • Ruch Globalny',
  icon: '🌬️',
  desc: 'Wypatrz główny kierunek płynących kropek wśród wirującego śniegu!',
  controls: 'tap',
  defaultDurationSec: 60,

  init(api) {
    staircase = createPlStaircase({
      values: COHERENCE_STEPS,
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
      metricName: 'coherencePct',
      value: staircase ? staircase.getThreshold() : null,
      cpd: null
    };
  },

  getPlHudLabel() {
    return `Spójn.: ${staircase ? staircase.getCurrent() : '—'}%`;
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

  update(dt, now, api) {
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

    if (now < isiUntilEff) return;

    for (let i = 0; i < dots.length; i += 1) {
      const dot = dots[i];
      dot.x += dot.vx * dt;
      dot.y += dot.vy * dt;
      dot.life -= dt;
      if (dot.life <= 0 || Math.hypot(dot.x - FIELD_CX, dot.y - FIELD_CY) > FIELD_R - 6) {
        dots[i] = makeDot(dot.isSignal);
      }
    }
  },

  draw(ctx, col, api) {
    drawCircle(ctx, FIELD_CX, FIELD_CY, FIELD_R, 'rgba(10,16,32,0.72)', col.anchorStrong, 2.5);

    if (api.now < isiUntilEff) {
      drawCircle(ctx, FIELD_CX, FIELD_CY, 4, col.anchorStrong, null);
    } else {
      ctx.save();
      try {
        ctx.fillStyle = '#ebe6d6';
        for (let i = 0; i < dots.length; i += 1) {
          const d = dots[i];
          ctx.beginPath();
          ctx.arc(d.x, d.y, 3.2, 0, Math.PI * 2);
          ctx.fill();
        }
      } finally { ctx.restore(); }
    }

    // 4 duże przyciski kierunków na dole
    for (let i = 0; i < DIRS.length; i += 1) {
      const d = DIRS[i];
      drawRoundedRect(ctx, d.x, BTN_Y, BTN_W, BTN_H, 16, 'rgba(32,42,66,0.9)', '#cbd5e6', 2);
      ctx.save();
      try {
        ctx.fillStyle = '#f5f1e6';
        ctx.font = '800 21px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(d.label, d.x + BTN_W / 2, BTN_Y + BTN_H / 2 + 1);
      } finally { ctx.restore(); }
    }

    ctx.save();
    try {
      ctx.fillStyle = col.anchor;
      ctx.font = '700 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`W którą stronę płynie większość kropek? (${staircase ? staircase.getCurrent() : 80}%)`, FIELD_CX, 52);
    } finally { ctx.restore(); }
  },

  drawCountdown(ctx, col) {
    drawCircle(ctx, FIELD_CX, FIELD_CY, FIELD_R, null, col.anchorSoft, 2);
  },

  drawPreview(ctx, col) {
    drawCircle(ctx, CW / 2, 260, 128, 'rgba(10,16,32,0.72)', col.anchorStrong, 2.5);
    ctx.fillStyle = '#ebe6d6';
    for (let i = 0; i < 24; i += 1) {
      const x = CW / 2 - 80 + (i % 6) * 32;
      const y = 200 + Math.floor(i / 6) * 36;
      ctx.beginPath(); ctx.arc(x, y, 3.5, 0, Math.PI * 2); ctx.fill();
    }
  }
};
