/**
 * Gra 13: Blokowy Zbijak (Wyspa 3: Precyzja Oko–Ręka)
 * Krok 1.7 | Prosta, czysta plansza dichoptyczna | 10 Poziomów + Sub-stepping piłeczki
 *
 * Oko Lewe (Zielony): piłeczka, część bloków, górna strefa paletki, czas Szerokiej Paletki
 * Oko Prawe (Czerwony): część bloków w murze (wymusza współpracę obu oczu!)
 * Fuzja Obuoczna: bloki Fuzji (+3) upuszczające Power-upy (Szeroka Paletka + Multiball)
 */

import { clamp } from '../core/storage.js';
import {
  CW,
  CH,
  getLevelProfile,
  drawPaddle,
  drawCircle,
  drawRoundedRect,
  drawFusionTarget,
  drawMonoTimerRing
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

let balls = [];
let bricks = [];
let powerups = [];
let respawnTimer = 0;
let ballSpeed = 310;
let ballR = 11;

function createBall(x, y, angleDeg = null) {
  const deg = angleDeg !== null ? angleDeg : (-65 - Math.random() * 50);
  const rad = (deg * Math.PI) / 180;
  return {
    x,
    y,
    vx: Math.cos(rad) * ballSpeed,
    vy: Math.sin(rad) * ballSpeed,
    r: ballR,
    rtStartMs: null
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

      // Mieszany mur L + P + bloki Fuzji (+3 + Power-up)
      let channel = (r + c) % 2 === 0 ? 'left' : 'right';
      let isFusion = false;
      if (Math.random() < prof.fusionChance * 0.85) {
        channel = 'fusion';
        isFusion = true;
      }

      // Na poziomach mistrzowskich (Poz. 6–10) górny rząd ma twardsze bloki (hp = 2)
      const hp = (lvl >= 6 && r === 0 && !isFusion) || (lvl >= 9 && r === 1 && !isFusion) ? 2 : 1;

      bricks.push({
        x: bx,
        y: by,
        w: brickW,
        h: brickH,
        channel,
        isFusion,
        hp
      });
    }
  }
}

function currentPaddleWidth(now) {
  const mult = now < wideUntilEff ? 1.44 : 1;
  return Math.round(clamp(basePaddleW * mult, 92, 235, 130));
}

function stepBall(ball, subDt, now, api, curPadW) {
  ball.x += ball.vx * subDt;
  ball.y += ball.vy * subDt;

  // Odbicia od lewej, prawej i górnej ściany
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

  // Zapis momentu wejścia piłeczki lecącej w dół w strefę reakcji RT
  if (ball.vy > 0 && ball.rtStartMs === null && ball.y >= CH * 0.56) {
    ball.rtStartMs = now;
  }

  // Odbicie od paletki gracza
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
    const rel = clamp((ball.x - paddleX) / Math.max(1, halfW), -1, 1, 0);
    const bounceAngle = rel * (Math.PI * 0.36); // max ~65 deg od pionu
    const speed = Math.hypot(ball.vx, ball.vy);
    ball.vx = Math.sin(bounceAngle) * speed;
    ball.vy = -Math.abs(Math.cos(bounceAngle) * speed);
    ball.y = pTop - ball.r - 0.5;
  }

  // Ochrona przed niemal poziomym utknięciem piłeczki
  const minVy = ballSpeed * 0.28;
  if (Math.abs(ball.vy) < minVy) {
    ball.vy = ball.vy >= 0 ? minVy : -minVy;
    const norm = ballSpeed / Math.max(1, Math.hypot(ball.vx, ball.vy));
    ball.vx *= norm;
    ball.vy *= norm;
  }

  // Kolizja z blokami (najbliższy punkt prostokąta do środka piłeczki)
  for (let i = bricks.length - 1; i >= 0; i -= 1) {
    const b = bricks[i];
    const cx = clamp(ball.x, b.x, b.x + b.w, b.x);
    const cy = clamp(ball.y, b.y, b.y + b.h, b.y);
    const dx = ball.x - cx;
    const dy = ball.y - cy;

    if (dx * dx + dy * dy <= ball.r * ball.r) {
      // Ustal kierunek odbicia
      if (Math.abs(dx) > Math.abs(dy)) {
        ball.vx = dx >= 0 ? Math.abs(ball.vx) : -Math.abs(ball.vx);
      } else {
        ball.vy = dy >= 0 ? Math.abs(ball.vy) : -Math.abs(ball.vy);
      }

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

        // Power-up z bloku Fuzji (Szeroka Paletka lub Multiball)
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
        // Zbicie pancerza twardego bloku (Poz. 6–10)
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
    powerups = [];
    respawnTimer = 0;
    buildWall(api);
    balls = [createBall(CW / 2, PADDLE_Y - 26, -75)];
  },

  onRoundStart() {
    respawnTimer = 0;
  },

  update(dt, now, api) {
    const curPadW = currentPaddleWidth(now);
    const halfW = curPadW / 2;

    // Sterowanie paletką
    const kbSpeed = 620;
    if (api.input.k.left) {
      paddleX -= kbSpeed * dt;
    } else if (api.input.k.right) {
      paddleX += kbSpeed * dt;
    } else if (api.input.mode === 'mouse' || api.input.mode === 'touch') {
      paddleX = api.input.px;
    }
    paddleX = clamp(paddleX, WALL_LEFT + halfW + 4, WALL_RIGHT - halfW - 4, CW / 2);

    // Jeśli mur wyczyszczony — natychmiast podaj nową falę bloków
    if (bricks.length === 0) {
      buildWall(api);
    }

    // Odrodzenie piłeczki po chwilowym opóźnieniu
    if (balls.length === 0) {
      respawnTimer -= dt;
      if (respawnTimer <= 0) {
        balls.push(createBall(paddleX, PADDLE_Y - 26));
      }
    }

    // Sub-stepping fizyki piłeczek (Sekcja 12.1 — zero tunnelingu!)
    for (let i = balls.length - 1; i >= 0; i -= 1) {
      const ball = balls[i];
      const moveDist = Math.hypot(ball.vx, ball.vy) * dt;
      const steps = Math.max(1, Math.min(12, Math.ceil(moveDist / 6)));
      const subDt = dt / steps;

      for (let s = 0; s < steps; s += 1) {
        stepBall(ball, subDt, now, api, curPadW);
      }

      // Piłeczka spadła poniżej paletki
      if (ball.y - ball.r > CH + 6) {
        balls.splice(i, 1);
        if (balls.length === 0) {
          api.miss({ x: ball.x });
          api.flash('col');
          respawnTimer = 0.55;
        }
      }
    }

    // Spadające Power-upy Fuzji (Szeroka Paletka / Multiball)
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

      if (p.y - p.r > CH + 12) {
        powerups.splice(i, 1);
      }
    }
  },

  draw(ctx, col, api) {
    // Mur bloków L, P oraz Fuzji
    for (let i = 0; i < bricks.length; i += 1) {
      const b = bricks[i];
      if (b.channel === 'fusion') {
        // Dwukolorowy blok Fuzji: ramka P + środek L
        drawRoundedRect(ctx, b.x, b.y, b.w, b.h, 6, col.bg, col.obstacle, 3.5);
        drawRoundedRect(ctx, b.x + 6, b.y + 5, b.w - 12, b.h - 10, 3, col.target, null);
      } else {
        const fill = b.channel === 'left' ? col.target : col.obstacle;
        // Twardszy blok (hp=2 na Poz. 6–10) ma neutralny obrys (kotwicę fuzji)
        const stroke = b.hp > 1 ? col.anchorStrong : null;
        drawRoundedRect(ctx, b.x, b.y, b.w, b.h, 6, fill, stroke, 2.5);
      }
    }

    // Power-upy Fuzji (Szeroka Paletka = kwadrat, Multiball = koło)
    for (let i = 0; i < powerups.length; i += 1) {
      const p = powerups[i];
      drawFusionTarget(ctx, p.x, p.y, p.r, col, p.type === 'wide' ? 'square' : 'circle');
    }

    // Zielone piłeczki Oka Lewego
    for (let i = 0; i < balls.length; i += 1) {
      const ball = balls[i];
      drawCircle(ctx, ball.x, ball.y, ball.r, col.target, null);
    }

    // Paletka + monochromatyczny wskaźnik czasu Szerokiej Paletki w kanale L
    const curPadW = currentPaddleWidth(api.now);
    drawPaddle(ctx, paddleX, PADDLE_Y, curPadW, PADDLE_H, col);

    if (wideUntilEff > api.now) {
      const frac = clamp((wideUntilEff - api.now) / WIDE_DURATION_MS, 0, 1, 0);
      drawMonoTimerRing(ctx, paddleX, PADDLE_Y, 16, frac, col.target, 3);
    }
  },

  drawCountdown(ctx, col) {
    // Pokazujemy układ muru, paletkę i piłeczkę gotową do startu
    for (let i = 0; i < bricks.length; i += 1) {
      const b = bricks[i];
      if (b.channel === 'fusion') {
        drawRoundedRect(ctx, b.x, b.y, b.w, b.h, 6, col.bg, col.obstacle, 3.5);
        drawRoundedRect(ctx, b.x + 6, b.y + 5, b.w - 12, b.h - 10, 3, col.target, null);
      } else {
        const fill = b.channel === 'left' ? col.target : col.obstacle;
        drawRoundedRect(ctx, b.x, b.y, b.w, b.h, 6, fill, b.hp > 1 ? col.anchorStrong : null, 2.5);
      }
    }
    drawPaddle(ctx, paddleX, PADDLE_Y, basePaddleW, PADDLE_H, col);
    drawCircle(ctx, CW / 2, PADDLE_Y - 26, ballR, col.target, null);
  },

  drawPreview(ctx, col) {
    drawRoundedRect(ctx, 180, 90, 90, 26, 6, col.target, null);
    drawRoundedRect(ctx, 285, 90, 90, 26, 6, col.obstacle, null);
    drawRoundedRect(ctx, 390, 90, 90, 26, 6, col.bg, col.obstacle, 3.5);
    drawRoundedRect(ctx, 396, 95, 78, 16, 3, col.target, null);
    drawCircle(ctx, 410, 310, 11, col.target, null);
    drawPaddle(ctx, CW / 2, PADDLE_Y, 130, PADDLE_H, col);
  }
};
