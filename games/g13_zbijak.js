/**
 * Gra 13: Blokowy Zbijak (Wyspa 3: Precyzja Oko–Ręka)
 * Krok 11.4 (v7.0) | Paletka-deskorolka ze squash & stretch, klocki z wycięciem, ogonek piłeczki
 *
 * Oko Lewe (Zielony): piłeczka ze śladem ruchu, część bloków, strefa odbicia paletki, pasek Szerokiej Paletki
 * Oko Prawe (Czerwony): część bloków w murze (wymusza współpracę obu oczu!)
 * Fuzja Obuoczna: bloki Fuzji (+3) upuszczające Power-upy (Szeroka Paletka + Multiball)
 */

import { clamp } from '../core/storage.js';
import {
  CW,
  CH,
  getLevelProfile,
  drawCircle,
  drawRoundedRect,
  drawFusionTarget,
  drawMonoTimerRing,
  drawChannelTrail,
  spawnPopBurst,
  updateDrawPopBursts
} from '../core/optics.js';

const WALL_LEFT = 16;
const WALL_RIGHT = CW - 16;
const WALL_TOP = 30;
const PADDLE_Y = CH - 44;
const PADDLE_H = 17;
const WIDE_DURATION_MS = 8000;

let paddleX = CW / 2;
let basePaddleW = 132;
let wideUntilEff = 0;
let paddleSquash = 0;

let balls = [];
let bricks = [];
let powerups = [];
let pops = [];
let respawnTimer = 0;
let ballSpeed = 310;
let ballR = 11;
let lastCol = null;
let lastDt = 0.016;

function createBall(x, y, angleDeg = null) {
  const deg = angleDeg !== null ? angleDeg : (-65 - Math.random() * 50);
  const rad = (deg * Math.PI) / 180;
  return {
    x,
    y,
    vx: Math.cos(rad) * ballSpeed,
    vy: Math.sin(rad) * ballSpeed,
    r: ballR,
    rtStartMs: null,
    trail: []
  };
}

function buildWall(api) {
  bricks = [];
  const lvl = api.level;
  const prof = getLevelProfile(lvl);

  const cols = lvl <= 3 ? 7 : (lvl <= 6 ? 8 : 9);
  const rows = lvl <= 2 ? 3 : (lvl <= 6 ? 4 : 5);
  const gap = 8;
  const marginX = 34;
  const topY = 56;
  const brickW = Math.floor((CW - marginX * 2 - gap * (cols - 1)) / cols);
  const brickH = lvl <= 4 ? 28 : 24;

  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const bx = marginX + c * (brickW + gap);
      const by = topY + r * (brickH + gap);

      let channel = (r + c) % 2 === 0 ? 'left' : 'right';
      let isFusion = false;
      if (Math.random() < prof.fusionChance * 0.85) {
        channel = 'fusion';
        isFusion = true;
      }

      const hp = (lvl >= 6 && r === 0 && !isFusion) || (lvl >= 9 && r === 1 && !isFusion) ? 2 : 1;

      bricks.push({ x: bx, y: by, w: brickW, h: brickH, channel, isFusion, hp });
    }
  }
}

function currentPaddleWidth(now) {
  const mult = now < wideUntilEff ? 1.44 : 1;
  return Math.round(clamp(basePaddleW * mult, 92, 235, 130));
}

function drawSkatePaddle(ctx, x, y, w, h, col, squash = 0) {
  const sx = 1 + squash * 0.35;
  const sy = 1 - squash * 0.35;
  ctx.save();
  try {
    ctx.translate(x, y);
    ctx.scale(sx, sy);

    // Kółka deskorolki (neutralna kotwica fuzji widoczna dla OBU oczu)
    [-w * 0.32, w * 0.32].forEach((wx) => {
      drawCircle(ctx, wx, h / 2 + 3.5, 4.5, col.bg, col.anchorStrong, 2);
    });

    // Główna deska
    drawRoundedRect(ctx, -w / 2, -h / 2, w, h, 8, col.bg, col.anchorStrong, 2.5);
    // Zielony blat odbijający (kanał Oka Lewego)
    drawRoundedRect(ctx, -w / 2 + 3, -h / 2 + 2, w - 6, Math.max(6, Math.round(h * 0.52)), 4, col.target, null);
  } finally { ctx.restore(); }
}

function drawBrick(ctx, b, col) {
  if (b.channel === 'fusion') {
    drawRoundedRect(ctx, b.x, b.y, b.w, b.h, 6, col.bg, col.obstacle, 3.5);
    drawRoundedRect(ctx, b.x + 6, b.y + 5, b.w - 12, b.h - 10, 3, col.target, null);
    return;
  }

  const fill = b.channel === 'left' ? col.target : col.obstacle;
  const stroke = b.hp > 1 ? col.anchorStrong : null;
  drawRoundedRect(ctx, b.x, b.y, b.w, b.h, 6, fill, stroke, 2.5);

  // Subtelne wycięcie kolorem tła dla efektu kafelka/kryształu (zero obcego kanału!)
  if (b.w >= 26 && b.h >= 16) {
    ctx.save();
    try {
      ctx.strokeStyle = col.bg;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(b.x + 5, b.y + 4, b.w - 10, b.h - 8, 3);
      ctx.stroke();
    } finally { ctx.restore(); }
  }
}

function stepBall(ball, subDt, now, api, curPadW) {
  ball.x += ball.vx * subDt;
  ball.y += ball.vy * subDt;

  if (ball.x - ball.r < WALL_LEFT) {
    ball.x = WALL_LEFT + ball.r;
    ball.vx = Math.abs(ball.vx);
  } else if (ball.x + ball.r > WALL_RIGHT) {
    ball.x = WALL_RIGHT - ball.r;
    ball.vx = -Math.abs(ball.vx);
  }
  if (ball.y - ball.r < WALL_TOP) {
    ball.y = WALL_TOP + ball.r;
    ball.vy = Math.abs(ball.vy);
  }

  if (ball.vy > 0 && ball.rtStartMs === null && ball.y >= CH * 0.56) {
    ball.rtStartMs = now;
  }

  const halfW = curPadW / 2;
  const pTop = PADDLE_Y - PADDLE_H / 2;
  const pBot = PADDLE_Y + PADDLE_H / 2;
  if (
    ball.vy > 0 &&
    ball.y + ball.r >= pTop &&
    ball.y - ball.r <= pBot &&
    ball.x >= paddleX - halfW - ball.r * 0.7 &&
    ball.x <= paddleX + halfW + ball.r * 0.7
  ) {
    if (ball.rtStartMs !== null) {
      api.rt(Math.round(now - ball.rtStartMs));
      ball.rtStartMs = null;
    }
    paddleSquash = 0.22;
    const rel = clamp((ball.x - paddleX) / Math.max(1, halfW), -1, 1, 0);
    const bounceAngle = rel * (Math.PI * 0.36);
    const speed = Math.hypot(ball.vx, ball.vy);
    ball.vx = Math.sin(bounceAngle) * speed;
    ball.vy = -Math.abs(Math.cos(bounceAngle) * speed);
    ball.y = pTop - ball.r - 0.5;
  }

  const minVy = ballSpeed * 0.28;
  if (Math.abs(ball.vy) < minVy) {
    ball.vy = ball.vy >= 0 ? minVy : -minVy;
    const norm = ballSpeed / Math.max(1, Math.hypot(ball.vx, ball.vy));
    ball.vx *= norm;
    ball.vy *= norm;
  }

  for (let i = bricks.length - 1; i >= 0; i -= 1) {
    const b = bricks[i];
    const cx = clamp(ball.x, b.x, b.x + b.w, b.x);
    const cy = clamp(ball.y, b.y, b.y + b.h, b.y);
    const dx = ball.x - cx;
    const dy = ball.y - cy;

    if (dx * dx + dy * dy <= ball.r * ball.r) {
      if (Math.abs(dx) > Math.abs(dy)) ball.vx = dx >= 0 ? Math.abs(ball.vx) : -Math.abs(ball.vx);
      else ball.vy = dy >= 0 ? Math.abs(ball.vy) : -Math.abs(ball.vy);

      b.hp -= 1;
      if (b.hp <= 0) {
        const bx = b.x + b.w / 2;
        const by = b.y + b.h / 2;
        api.hit({
          points: b.isFusion ? 3 : 1,
          x: bx,
          isFusion: b.isFusion,
          isCrowded: b.channel === 'right'
        });
        api.flash(b.isFusion ? 'fusion' : 'hit');
        if (lastCol) {
          spawnPopBurst(pops, bx, by, b.channel === 'right' ? lastCol.obstacle : lastCol.target, b.isFusion ? 5 : 4);
        }

        if (b.isFusion) {
          const pType = (balls.length < 3 && Math.random() < 0.5) ? 'multi' : 'wide';
          powerups.push({
            x: bx,
            y: by,
            vy: 155,
            r: Math.round(clamp(19 * clamp(api.sizeMult, 0.85, 1.3, 1), 16, 25, 19)),
            type: pType
          });
        }
        bricks.splice(i, 1);
      } else {
        api.flash('hit');
      }
      break;
    }
  }
}

export default {
  id: 'breaker',
  island: 3,
  paceGroup: 'reflex',
  name: 'Blokowy Zbijak',
  tag: 'Precyzja • Arkanoid',
  icon: '🧱',
  desc: 'Odbijaj zieloną piłeczkę i rozbijaj bloki L/P. Zbieraj Szeroką Paletkę i Multiball!',
  controls: 'x',

  init(api) {
    const lvl = api.level;
    const prof = getLevelProfile(lvl);
    const rawW = lvl <= 5 ? (152 - (lvl - 1) * 9) : (114 - (lvl - 6) * 3);
    basePaddleW = Math.round(clamp(rawW * clamp(api.sizeMult, 0.88, 1.35, 1), 94, 180, 130));
    ballR = Math.round(clamp(11 * clamp(api.sizeMult, 0.85, 1.4, 1), 9, 16, 11));
    ballSpeed = Math.round((270 + lvl * 18) * prof.speedMult * 0.9);

    paddleX = CW / 2;
    wideUntilEff = 0;
    paddleSquash = 0;
    powerups = [];
    pops = [];
    respawnTimer = 0;
    lastCol = null;
    lastDt = 0.016;
    buildWall(api);
    balls = [createBall(CW / 2, PADDLE_Y - 26, -75)];
  },

  onRoundStart() {
    respawnTimer = 0;
  },

  update(dt, now, api) {
    lastDt = dt;
    if (paddleSquash > 0) paddleSquash = Math.max(0, paddleSquash - dt * 1.4);

    const curPadW = currentPaddleWidth(now);
    const halfW = curPadW / 2;

    const kbSpeed = 620;
    if (api.input.k.left) paddleX -= kbSpeed * dt;
    else if (api.input.k.right) paddleX += kbSpeed * dt;
    else if (api.input.mode === 'mouse' || api.input.mode === 'touch') paddleX = api.input.px;
    paddleX = clamp(paddleX, WALL_LEFT + halfW + 4, WALL_RIGHT - halfW - 4, CW / 2);

    if (bricks.length === 0) buildWall(api);

    if (balls.length === 0) {
      respawnTimer -= dt;
      if (respawnTimer <= 0) balls.push(createBall(paddleX, PADDLE_Y - 26));
    }

    for (let i = balls.length - 1; i >= 0; i -= 1) {
      const ball = balls[i];
      const moveDist = Math.hypot(ball.vx, ball.vy) * dt;
      const steps = Math.max(1, Math.min(12, Math.ceil(moveDist / 6)));
      const subDt = dt / steps;

      for (let s = 0; s < steps; s += 1) {
        stepBall(ball, subDt, now, api, curPadW);
      }

      ball.trail.push({ x: ball.x, y: ball.y });
      if (ball.trail.length > 4) ball.trail.shift();

      if (ball.y - ball.r > CH + 6) {
        balls.splice(i, 1);
        if (balls.length === 0) {
          api.miss({ x: ball.x });
          api.flash('col');
          respawnTimer = 0.55;
        }
      }
    }

    const pTop = PADDLE_Y - PADDLE_H / 2;
    const pBot = PADDLE_Y + PADDLE_H / 2;
    for (let i = powerups.length - 1; i >= 0; i -= 1) {
      const p = powerups[i];
      p.y += p.vy * dt;

      const caughtX = Math.abs(p.x - paddleX) <= (halfW + p.r + 6);
      const caughtY = (p.y + p.r) >= pTop && (p.y - p.r) <= pBot + 8;

      if (caughtX && caughtY) {
        api.hit({ points: 3, x: p.x, isFusion: true });
        api.flash('fusion');
        paddleSquash = 0.24;
        if (lastCol) spawnPopBurst(pops, p.x, pTop, lastCol.target, 5);

        if (p.type === 'wide') {
          wideUntilEff = now + WIDE_DURATION_MS;
        } else if (p.type === 'multi' && balls.length < 3) {
          const ref = balls[0];
          const sx = ref ? ref.x : paddleX;
          const sy = ref ? ref.y : (PADDLE_Y - 30);
          balls.push(createBall(sx, sy, -55));
        }
        powerups.splice(i, 1);
        continue;
      }

      if (p.y - p.r > CH + 12) powerups.splice(i, 1);
    }
  },

  draw(ctx, col, api) {
    lastCol = col;

    for (let i = 0; i < bricks.length; i += 1) {
      drawBrick(ctx, bricks[i], col);
    }

    for (let i = 0; i < powerups.length; i += 1) {
      const p = powerups[i];
      drawFusionTarget(ctx, p.x, p.y, p.r, col, p.type === 'wide' ? 'square' : 'circle');
    }

    for (let i = 0; i < balls.length; i += 1) {
      const ball = balls[i];
      drawChannelTrail(ctx, ball.trail, ball.r, col.target, 0.28);
      drawCircle(ctx, ball.x, ball.y, ball.r, col.target, null);
    }

    updateDrawPopBursts(ctx, pops, lastDt);

    const curPadW = currentPaddleWidth(api.now);
    drawSkatePaddle(ctx, paddleX, PADDLE_Y, curPadW, PADDLE_H, col, paddleSquash);

    if (wideUntilEff > api.now) {
      const frac = clamp((wideUntilEff - api.now) / WIDE_DURATION_MS, 0, 1, 0);
      drawMonoTimerRing(ctx, paddleX, PADDLE_Y, 16, frac, col.target, 3);
    }
  },

  drawCountdown(ctx, col) {
    for (let i = 0; i < bricks.length; i += 1) {
      drawBrick(ctx, bricks[i], col);
    }
    drawSkatePaddle(ctx, paddleX, PADDLE_Y, basePaddleW, PADDLE_H, col, 0);
    drawCircle(ctx, CW / 2, PADDLE_Y - 26, ballR, col.target, null);
  },

  drawPreview(ctx, col) {
    drawBrick(ctx, { x: 180, y: 90, w: 90, h: 26, channel: 'left', isFusion: false, hp: 1 }, col);
    drawBrick(ctx, { x: 285, y: 90, w: 90, h: 26, channel: 'right', isFusion: false, hp: 1 }, col);
    drawBrick(ctx, { x: 390, y: 90, w: 90, h: 26, channel: 'fusion', isFusion: true, hp: 1 }, col);
    drawCircle(ctx, 410, 310, 11, col.target, null);
    drawSkatePaddle(ctx, CW / 2, PADDLE_Y, 130, PADDLE_H, col, 0);
  }
};
