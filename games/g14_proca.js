/**
 * Gra 14: Proca / Katapulta (Wyspa 3: Precyzja Oko–Ręka)
 * Krok 5.5 | Prosta, czysta plansza dichoptyczna | 10 Poziomów (60 s spokojnej balistyki!)
 *
 * Oko Lewe (Zielony): pocisk-kulka, cele rdzenia wieży
 * Oko Prawe (Czerwony): bloki wieży oraz ruchoma przesłona (Poz. 6–10)
 * Fuzja Obuoczna: bloki Fuzji (+3), neutralna proca, linia podłoża i linia celowania
 */

import { clamp } from '../core/storage.js';
import {
  CW,
  CH,
  getLevelProfile,
  drawCircle,
  drawRoundedRect,
  drawObstacleBlock
} from '../core/optics.js';

const FLOOR_Y = CH - 52;
const SLING_X = 148;
const SLING_Y = FLOOR_Y - 82;
const GRAVITY = 560;
const MIN_SPEED = 290;
const MAX_SPEED = 780;

let ball = null;          // { x, y, vx, vy, r, hitsInShot, life }
let ballR = 16;
let blocks = [];
let shield = null;        // { x, y, baseY, w, h, amp, freq, phase }
let reloadTimer = 0;

let aiming = false;
let aimVx = 460;
let aimVy = -300;
let kbAngle = 0.56;       // radiany od poziomu (~32°)
let kbPower = 0.72;       // 0.25..1.0
let prevSpace = false;

function buildTower(api) {
  blocks = [];
  const lvl = api.level;
  const prof = getLevelProfile(lvl);

  const cols = lvl <= 3 ? 2 : 3;
  const rows = lvl <= 2 ? 3 : (lvl <= 6 ? 4 : 5);
  const bw = Math.round(clamp(46 - (cols - 2) * 4, 38, 48, 44));
  const bh = Math.round(clamp(44 - (rows - 3) * 3, 34, 46, 40));
  const gapX = 10;
  const baseStartX = lvl <= 4 ? 545 : (lvl <= 7 ? 565 : 585);

  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const bx = baseStartX + c * (bw + gapX);
      const by = FLOOR_Y - (r + 1) * bh;

      let channel = 'right';
      let isFusion = false;
      if (r === rows - 1 && c === Math.floor(cols / 2)) {
        channel = 'fusion';
        isFusion = true;
      } else if (Math.random() < prof.fusionChance * 0.75) {
        channel = 'fusion';
        isFusion = true;
      } else if (r === 1 && c === 0 && lvl >= 2) {
        channel = 'left';
      }

      const hp = (lvl >= 8 && r === 0 && channel === 'right') ? 2 : 1;
      blocks.push({ x: bx, y: by, w: bw, h: bh, channel, isFusion, hp });
    }
  }

  // Na poziomach mistrzowskich (Poz. 6–10) ruchoma czerwona przesłona przed wieżą
  if (lvl >= 6) {
    shield = {
      x: baseStartX - 78,
      y: FLOOR_Y - 170,
      baseY: FLOOR_Y - 170,
      w: 18,
      h: Math.round(clamp(74 + (lvl - 6) * 8, 70, 110, 86)),
      amp: 58,
      freq: 1.2 + (lvl - 6) * 0.25,
      phase: 0
    };
  } else {
    shield = null;
  }
}

function computeLaunchVelocity(px, py) {
  let dx = 0;
  let dy = 0;

  if (px < SLING_X + 24) {
    // Klasyczne naciągnięcie procy w lewo/dół
    dx = (SLING_X - px) * 5.2;
    dy = (SLING_Y - py) * 5.2;
  } else {
    // Intuicyjne celowanie bezpośrednio w stronę wieży (dla łatwego sterowania klik/dotyk!)
    dx = (px - SLING_X) * 1.35;
    dy = (py - SLING_Y) * 1.35 - 170;
  }

  // Zawsze strzelaj do przodu (w prawo)
  if (dx < 140) dx = 140;
  let mag = Math.hypot(dx, dy);
  if (!Number.isFinite(mag) || mag < 1) {
    return { vx: 460, vy: -300 };
  }
  const clamped = clamp(mag, MIN_SPEED, MAX_SPEED, 520);
  return {
    vx: (dx / mag) * clamped,
    vy: (dy / mag) * clamped
  };
}

function syncKeyboardAim() {
  const speed = MIN_SPEED + kbPower * (MAX_SPEED - MIN_SPEED);
  aimVx = Math.cos(kbAngle) * speed;
  aimVy = -Math.sin(kbAngle) * speed;
}

function fireBall() {
  if (ball || reloadTimer > 0) return;
  ball = {
    x: SLING_X,
    y: SLING_Y,
    vx: aimVx,
    vy: aimVy,
    r: ballR,
    hitsInShot: 0,
    life: 0
  };
  aiming = false;
}

function drawAimArc(ctx, col) {
  ctx.save();
  try {
    ctx.fillStyle = col.anchorStrong;
    for (let i = 1; i <= 11; i += 1) {
      const t = i * 0.068;
      const px = SLING_X + aimVx * t;
      const py = SLING_Y + aimVy * t + 0.5 * GRAVITY * t * t;
      if (px > CW - 24 || py > FLOOR_Y - 4 || py < 26) break;
      ctx.beginPath();
      ctx.arc(px, py, Math.max(2.5, 4.5 - i * 0.2), 0, Math.PI * 2);
      ctx.fill();
    }
  } finally {
    ctx.restore();
  }
}

function drawSlingshot(ctx, col) {
  ctx.save();
  try {
    ctx.strokeStyle = col.anchorStrong;
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(SLING_X, FLOOR_Y);
    ctx.lineTo(SLING_X, SLING_Y + 26);
    ctx.lineTo(SLING_X - 16, SLING_Y);
    ctx.moveTo(SLING_X, SLING_Y + 26);
    ctx.lineTo(SLING_X + 16, SLING_Y);
    ctx.stroke();

    // Neutralna linia podłogi (kotwica fuzji)
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(16, FLOOR_Y);
    ctx.lineTo(CW - 16, FLOOR_Y);
    ctx.stroke();
  } finally {
    ctx.restore();
  }
}

function stepProjectile(subDt, api) {
  if (!ball) return;
  ball.vy += GRAVITY * subDt;
  ball.x += ball.vx * subDt;
  ball.y += ball.vy * subDt;

  // Odbicie od podłogi
  if (ball.y + ball.r >= FLOOR_Y) {
    ball.y = FLOOR_Y - ball.r;
    ball.vy = -Math.abs(ball.vy) * 0.45;
    ball.vx *= 0.78;
    if (Math.abs(ball.vy) < 40) ball.vy = 0;
  }

  // Odbicie od ruchomej czerwonej przesłony (Poz. 6–10)
  if (shield) {
    const cx = clamp(ball.x, shield.x, shield.x + shield.w, shield.x);
    const cy = clamp(ball.y, shield.y, shield.y + shield.h, shield.y);
    const dx = ball.x - cx;
    const dy = ball.y - cy;
    if (dx * dx + dy * dy <= ball.r * ball.r) {
      ball.vx = -Math.abs(ball.vx) * 0.55;
      ball.x = shield.x - ball.r - 1;
      api.col({ x: shield.x });
      api.flash('col');
    }
  }

  // Kolizja z blokami wieży
  for (let i = blocks.length - 1; i >= 0; i -= 1) {
    const b = blocks[i];
    const cx = clamp(ball.x, b.x, b.x + b.w, b.x);
    const cy = clamp(ball.y, b.y, b.y + b.h, b.y);
    const dx = ball.x - cx;
    const dy = ball.y - cy;
    if (dx * dx + dy * dy <= ball.r * ball.r) {
      b.hp -= 1;
      ball.hitsInShot += 1;
      // Lekkie wyhamowanie, aby kula mogła przebić 2–3 bloki jednym świetnym strzałem!
      ball.vx *= 0.74;
      ball.vy *= 0.78;

      if (b.hp <= 0) {
        api.hit({
          points: b.isFusion ? 3 : 1,
          x: b.x + b.w / 2,
          isFusion: b.isFusion,
          isCrowded: true
        });
        api.flash(b.isFusion ? 'fusion' : 'hit');
        blocks.splice(i, 1);
      } else {
        api.flash('hit');
      }

      if (ball.hitsInShot >= 3) {
        ball = null;
        reloadTimer = 0.25;
        return;
      }
      break;
    }
  }
}

export default {
  id: 'slingshot',
  island: 3,
  paceGroup: 'tactical',
  name: 'Proca / Katapulta',
  tag: 'Precyzja • Balistyka',
  icon: '🏹',
  desc: 'Celuj zieloną kulką w czerwone wieże i bloki Fuzji (+3). 60 s spokojnej precyzji!',
  controls: 'xy',
  defaultDurationSec: 60,

  init(api) {
    ballR = Math.round(clamp(16 * clamp(api.sizeMult, 0.85, 1.3, 1), 14, 22, 16));
    ball = null;
    reloadTimer = 0;
    aiming = false;
    prevSpace = false;
    kbAngle = 0.56;
    kbPower = 0.72;
    syncKeyboardAim();
    buildTower(api);
  },

  onRoundStart() {
    ball = null;
    reloadTimer = 0;
    aiming = false;
  },

  onPointerDown(x, y) {
    if (ball || reloadTimer > 0) return;
    aiming = true;
    const v = computeLaunchVelocity(x, y);
    aimVx = v.vx;
    aimVy = v.vy;
  },

  update(dt, _now, api) {
    // Ruch czerwonej przesłony (Poz. 6–10)
    if (shield) {
      shield.phase += shield.freq * dt;
      shield.y = clamp(
        shield.baseY + Math.sin(shield.phase) * shield.amp,
        74,
        FLOOR_Y - shield.h - 14,
        shield.baseY
      );
    }

    // Nowa wieża gdy stara została rozbita!
    if (blocks.length === 0) {
      buildTower(api);
    }

    if (reloadTimer > 0) {
      reloadTimer = Math.max(0, reloadTimer - dt);
    }

    // Sterowanie klawiaturą (↑/↓ kąt, ←/→ siła, Spacja strzał)
    if (!ball && reloadTimer <= 0) {
      let kbChanged = false;
      if (api.input.k.up) { kbAngle = clamp(kbAngle + dt * 1.15, 0.16, 1.25, kbAngle); kbChanged = true; }
      if (api.input.k.down) { kbAngle = clamp(kbAngle - dt * 1.15, 0.16, 1.25, kbAngle); kbChanged = true; }
      if (api.input.k.right) { kbPower = clamp(kbPower + dt * 0.9, 0.15, 1, kbPower); kbChanged = true; }
      if (api.input.k.left) { kbPower = clamp(kbPower - dt * 0.9, 0.15, 1, kbPower); kbChanged = true; }
      if (kbChanged) syncKeyboardAim();

      const sp = Boolean(api.input.k.space);
      if (sp && !prevSpace) fireBall();
      prevSpace = sp;

      // Sterowanie myszą / dotykiem (naciągnięcie -> puszczenie strzela!)
      if (aiming) {
        if (api.input.down) {
          const v = computeLaunchVelocity(api.input.px, api.input.py);
          aimVx = v.vx;
          aimVy = v.vy;
        } else {
          fireBall();
        }
      }
      return;
    }

    if (!ball) return;
    ball.life += dt;

    // Sub-stepping fizyki lotu pocisku
    const moveDist = Math.hypot(ball.vx, ball.vy) * dt;
    const steps = Math.max(1, Math.min(12, Math.ceil(moveDist / 6)));
    const subDt = dt / steps;
    for (let s = 0; s < steps; s += 1) {
      stepProjectile(subDt, api);
      if (!ball) break;
    }

    if (ball && (ball.x > CW + 30 || ball.x < -30 || ball.life >= 3.2 || (Math.abs(ball.vx) < 28 && ball.y + ball.r >= FLOOR_Y - 2))) {
      if (ball.hitsInShot === 0) {
        api.miss({ x: SLING_X });
      }
      ball = null;
      reloadTimer = 0.24;
    }
  },

  draw(ctx, col) {
    drawSlingshot(ctx, col);

    // Wieża bloków L / P / Fuzji
    for (let i = 0; i < blocks.length; i += 1) {
      const b = blocks[i];
      if (b.channel === 'fusion') {
        drawRoundedRect(ctx, b.x, b.y, b.w, b.h, 6, col.bg, col.obstacle, 3.5);
        drawRoundedRect(ctx, b.x + 7, b.y + 7, b.w - 14, b.h - 14, 3, col.target, null);
      } else {
        const fill = b.channel === 'left' ? col.target : col.obstacle;
        drawRoundedRect(ctx, b.x, b.y, b.w, b.h, 6, fill, b.hp > 1 ? col.anchorStrong : null, 2.5);
      }
    }

    // Ruchoma czerwona przesłona (Poz. 6–10)
    if (shield) {
      drawObstacleBlock(ctx, shield.x, shield.y, shield.w, shield.h, col, 6);
    }

    // Linia celowania (neutralna kotwica fuzji)
    if (!ball && reloadTimer <= 0) {
      drawAimArc(ctx, col);
      drawCircle(ctx, SLING_X, SLING_Y, ballR, col.target, null);
    }

    // Lecący zielony pocisk Oka Lewego
    if (ball) {
      drawCircle(ctx, ball.x, ball.y, ball.r, col.target, null);
    }
  },

  drawCountdown(ctx, col) {
    drawSlingshot(ctx, col);
    for (let i = 0; i < blocks.length; i += 1) {
      const b = blocks[i];
      const fill = b.channel === 'left' ? col.target : col.obstacle;
      drawRoundedRect(ctx, b.x, b.y, b.w, b.h, 6, b.channel === 'fusion' ? col.bg : fill, b.channel === 'fusion' ? col.obstacle : null, 3);
    }
    drawCircle(ctx, SLING_X, SLING_Y, ballR, col.target, null);
  },

  drawPreview(ctx, col) {
    drawSlingshot(ctx, col);
    drawObstacleBlock(ctx, 570, FLOOR_Y - 40, 44, 40, col, 6);
    drawObstacleBlock(ctx, 624, FLOOR_Y - 40, 44, 40, col, 6);
    drawRoundedRect(ctx, 597, FLOOR_Y - 82, 44, 40, 6, col.bg, col.obstacle, 3.5);
    drawRoundedRect(ctx, 604, FLOOR_Y - 75, 30, 26, 3, col.target, null);
    drawCircle(ctx, SLING_X, SLING_Y, 16, col.target, null);
  }
};
