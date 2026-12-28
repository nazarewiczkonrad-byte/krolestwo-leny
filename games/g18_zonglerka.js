/**
 * Gra 18: Żonglerka Gwiazdkami (Wyspa 3: Precyzja Oko–Ręka)
 * Krok 5.7 | Prosta, czysta plansza dichoptyczna | 10 Poziomów (2–3 gwiazdy + odbijacze P!)
 *
 * Oko Lewe (Zielony): 2–3 odbijające się gwiazdy, górna strefa łapania paletki
 * Oko Prawe (Czerwony): unoszące się belki-odbijacze zmieniające tor lotu gwiazd
 * Fuzja Obuoczna: dwukolorowe Gwiazdy Fuzji (+3) + neutralna ramka paletki i podłogi
 */

import { clamp } from '../core/storage.js';
import {
  CW,
  CH,
  getTargetRadius,
  getLevelProfile,
  drawPaddle,
  drawStar,
  drawFusionTarget,
  drawObstacleBlock
} from '../core/optics.js';

const WALL_L = 18;
const WALL_R = CW - 18;
const WALL_T = 34;
const PADDLE_Y = CH - 46;
const PADDLE_H = 17;

let paddleX = CW / 2;
let paddleW = 148;
let gravity = 460;
let bounceVy = -495;
let stars = [];      // { x, y, vx, vy, r, isFusion, rtStartMs }
let bumpers = [];    // { x, y, baseX, w, h, amp, freq, phase }
let pendingRespawns = [];

function createStar(api, xOverride = null) {
  const lvl = api.level;
  const prof = getLevelProfile(lvl);
  const baseR = getTargetRadius(lvl, api.sizeMult);
  const isFusion = Math.random() < prof.fusionChance;
  const r = isFusion
    ? Math.max(baseR, Math.round(23 * clamp(api.sizeMult, 0.85, 1.4, 1)))
    : Math.max(18, baseR);

  const x = xOverride !== null
    ? clamp(xOverride, 90, CW - 90, CW / 2)
    : (130 + Math.random() * (CW - 260));
  const vx = (Math.random() < 0.5 ? -1 : 1) * (105 + Math.random() * 75 + lvl * 8);

  return {
    x,
    y: 72 + Math.random() * 44,
    vx,
    vy: 60 + Math.random() * 55,
    r,
    isFusion,
    rtStartMs: null
  };
}

function buildBumpers(api) {
  bumpers = [];
  const lvl = api.level;
  const bw = Math.round(clamp(74 + (lvl >= 6 ? 10 : 0), 66, 92, 76));
  const bh = 20;

  if (lvl <= 2) {
    bumpers.push({ x: CW / 2, y: 185, baseX: CW / 2, w: bw, h: bh, amp: 0, freq: 0, phase: 0 });
  } else if (lvl <= 5) {
    bumpers.push({ x: 250, y: 195, baseX: 250, w: bw, h: bh, amp: lvl >= 5 ? 36 : 0, freq: 1.1, phase: 0 });
    bumpers.push({ x: CW - 250, y: 195, baseX: CW - 250, w: bw, h: bh, amp: lvl >= 5 ? 36 : 0, freq: 1.1, phase: Math.PI });
  } else {
    bumpers.push({ x: 230, y: 175, baseX: 230, w: bw, h: bh, amp: 48, freq: 1.25 + (lvl - 6) * 0.14, phase: 0 });
    bumpers.push({ x: CW - 230, y: 175, baseX: CW - 230, w: bw, h: bh, amp: 48, freq: 1.25 + (lvl - 6) * 0.14, phase: Math.PI });
    if (lvl >= 8) {
      bumpers.push({ x: CW / 2, y: 260, baseX: CW / 2, w: bw - 8, h: bh, amp: 70, freq: 1.35, phase: Math.PI / 2 });
    }
  }
}

function stepStar(st, subDt, now, api) {
  st.vy += gravity * subDt;
  st.x += st.vx * subDt;
  st.y += st.vy * subDt;

  // Odbicia od ścian bocznych i sufitu
  if (st.x - st.r < WALL_L) { st.x = WALL_L + st.r; st.vx = Math.abs(st.vx); }
  if (st.x + st.r > WALL_R) { st.x = WALL_R - st.r; st.vx = -Math.abs(st.vx); }
  if (st.y - st.r < WALL_T) { st.y = WALL_T + st.r; st.vy = Math.abs(st.vy) * 0.8; }

  // Czas reakcji od chwili opadania przez środek ekranu
  if (st.vy > 0 && st.rtStartMs === null && st.y >= CH * 0.52) {
    st.rtStartMs = now;
  }

  // Odbicie od czerwonych belek Oka Prawego (zmieniają tor bez niesprawiedliwej kary!)
  for (let i = 0; i < bumpers.length; i += 1) {
    const b = bumpers[i];
    const cx = clamp(st.x, b.x - b.w / 2, b.x + b.w / 2, b.x);
    const cy = clamp(st.y, b.y - b.h / 2, b.y + b.h / 2, b.y);
    const dx = st.x - cx;
    const dy = st.y - cy;
    if (dx * dx + dy * dy <= st.r * st.r) {
      if (Math.abs(dx) > Math.abs(dy)) {
        st.vx = dx >= 0 ? Math.abs(st.vx) : -Math.abs(st.vx);
      } else {
        st.vy = dy >= 0 ? Math.abs(st.vy) : -Math.abs(st.vy) * 0.9;
      }
      st.x += Math.sign(dx || 1) * 2;
      st.y += Math.sign(dy || 1) * 2;
    }
  }

  // Odbicie od paletki gracza = PUNKT!
  const halfW = paddleW / 2;
  const pTop = PADDLE_Y - PADDLE_H / 2;
  const pBot = PADDLE_Y + PADDLE_H / 2;
  if (
    st.vy > 0 &&
    st.y + st.r >= pTop &&
    st.y - st.r <= pBot + 6 &&
    st.x >= paddleX - halfW - st.r * 0.72 &&
    st.x <= paddleX + halfW + st.r * 0.72
  ) {
    const rtMs = st.rtStartMs !== null ? Math.round(now - st.rtStartMs) : null;
    st.rtStartMs = null;

    const rel = clamp((st.x - paddleX) / Math.max(1, halfW), -1, 1, 0);
    st.vx = clamp(rel * 290 + st.vx * 0.25, -310, 310, 120);
    if (Math.abs(st.vx) < 75) st.vx = (rel >= 0 ? 1 : -1) * 95;
    st.vy = bounceVy * (0.94 + Math.random() * 0.12);
    st.y = pTop - st.r - 1;

    const isCrowded = bumpers.length >= 2;
    api.hit({
      points: st.isFusion ? 3 : 1,
      x: st.x,
      rtMs,
      isFusion: st.isFusion,
      isCrowded
    });
    api.flash(st.isFusion ? 'fusion' : 'hit');
  }
}

export default {
  id: 'juggling',
  island: 3,
  paceGroup: 'reflex',
  name: 'Żonglerka Gwiazdkami',
  tag: 'Refleks • Wielozad.',
  icon: '🤹',
  desc: 'Podbijaj paletką 2–3 zielone gwiazdy i Gwiazdy Fuzji (+3) między czerwonymi odbijaczami!',
  controls: 'x',

  init(api) {
    const lvl = api.level;
    const rawW = lvl <= 5 ? (164 - (lvl - 1) * 8) : (126 - (lvl - 6) * 2.5);
    paddleW = Math.round(clamp(rawW * clamp(api.sizeMult, 0.88, 1.32, 1), 104, 190, 144));
    paddleX = CW / 2;

    // Łagodna grawitacja, aby 2–3 gwiazdy utrzymywały płynne i czytelne łuki
    gravity = Math.round(390 + lvl * 20);
    bounceVy = -Math.round(Math.sqrt(2 * gravity * 315)); // lot ~315 px w górę

    stars = [];
    pendingRespawns = [];
    buildBumpers(api);

    const starCount = lvl <= 4 ? 2 : 3;
    stars.push(createStar(api, 230));
    pendingRespawns.push({ delay: 1.05, x: CW - 230 });
    if (starCount === 3) {
      pendingRespawns.push({ delay: 2.2, x: CW / 2 });
    }
  },

  onRoundStart() {
    // Wszystko gotowe z init
  },

  update(dt, now, api) {
    const halfW = paddleW / 2;
    const kbSpeed = 620;
    if (api.input.k.left) paddleX -= kbSpeed * dt;
    else if (api.input.k.right) paddleX += kbSpeed * dt;
    else if (api.input.mode === 'mouse' || api.input.mode === 'touch') {
      paddleX = api.input.px;
    }
    paddleX = clamp(paddleX, WALL_L + halfW + 4, WALL_R - halfW - 4, CW / 2);

    // Ruch czerwonych odbijaczy Oka Prawego
    for (let i = 0; i < bumpers.length; i += 1) {
      const b = bumpers[i];
      if (b.amp > 0) {
        b.phase += b.freq * dt;
        b.x = clamp(b.baseX + Math.sin(b.phase) * b.amp, WALL_L + b.w / 2 + 12, WALL_R - b.w / 2 - 12, b.baseX);
      }
    }

    // Opóźnione wprowadzanie 2. i 3. gwiazdy (przyjazny start!)
    for (let i = pendingRespawns.length - 1; i >= 0; i -= 1) {
      pendingRespawns[i].delay -= dt;
      if (pendingRespawns[i].delay <= 0) {
        stars.push(createStar(api, pendingRespawns[i].x));
        pendingRespawns.splice(i, 1);
      }
    }

    // Sub-stepping fizyki odbić gwiazd
    const steps = 3;
    const subDt = dt / steps;
    for (let i = stars.length - 1; i >= 0; i -= 1) {
      const st = stars[i];
      for (let s = 0; s < steps; s += 1) {
        stepStar(st, subDt, now, api);
      }
      if (st.y - st.r > CH + 10) {
        api.miss({ x: st.x, isFusion: st.isFusion, isCrowded: bumpers.length >= 2 });
        api.flash('col');
        stars.splice(i, 1);
        pendingRespawns.push({ delay: 0.65, x: null });
      }
    }
  },

  draw(ctx, col) {
    // Linia podłogi jako neutralna kotwica fuzji
    ctx.save();
    try {
      ctx.strokeStyle = col.anchorSoft;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(WALL_L, CH - 22);
      ctx.lineTo(WALL_R, CH - 22);
      ctx.stroke();
    } finally {
      ctx.restore();
    }

    // Czerwone belki-odbijacze Oka Prawego
    for (let i = 0; i < bumpers.length; i += 1) {
      const b = bumpers[i];
      drawObstacleBlock(ctx, b.x - b.w / 2, b.y - b.h / 2, b.w, b.h, col, 7);
    }

    // Odbijające się gwiazdy Oka Lewego i Fuzji
    for (let i = 0; i < stars.length; i += 1) {
      const st = stars[i];
      if (st.isFusion) drawFusionTarget(ctx, st.x, st.y, st.r, col, 'star');
      else drawStar(ctx, st.x, st.y, st.r, col.target, null);
    }

    drawPaddle(ctx, paddleX, PADDLE_Y, paddleW, PADDLE_H, col);
  },

  drawCountdown(ctx, col) {
    for (let i = 0; i < bumpers.length; i += 1) {
      const b = bumpers[i];
      drawObstacleBlock(ctx, b.x - b.w / 2, b.y - b.h / 2, b.w, b.h, col, 7);
    }
    drawPaddle(ctx, paddleX, PADDLE_Y, paddleW, PADDLE_H, col);
  },

  drawPreview(ctx, col, level) {
    const r = getTargetRadius(level, 1);
    drawObstacleBlock(ctx, CW / 2 - 38, 175, 76, 20, col, 7);
    drawStar(ctx, 270, 260, Math.max(18, r), col.target, null);
    drawFusionTarget(ctx, 540, 220, 22, col, 'star');
    drawPaddle(ctx, CW / 2, PADDLE_Y, 144, PADDLE_H, col);
  }
};
