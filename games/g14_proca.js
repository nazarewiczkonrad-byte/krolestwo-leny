/**
 * Gra 14: Proca / Katapulta (Wyspa 3: Precyzja Oko–Ręka)
 * Krok 13.8 (v7.2) | Proca z napinającą się gumką, cegiełki z wycięciem, ogonek pocisku i mikro-pop
 *
 * Oko Lewe (Zielony): pocisk-kulka ze śladem lotu, cele rdzenia wieży
 * Oko Prawe (Czerwony): bloki wieży oraz ruchoma przesłona (Poz. 6–10)
 * Fuzja Obuoczna: bloki Fuzji (+3), neutralna proca z gumką, linia podłoża i celowania
 */

import { clamp } from '../core/storage.js';
import {
  CW,
  CH,
  getLevelProfile,
  drawCircle,
  drawRoundedRect,
  drawStripedObstacle,
  drawChannelTrail,
  spawnPopBurst,
  updateDrawPopBursts
} from '../core/optics.js';

const FLOOR_Y = CH - 52;
const SLING_X = 148;
const SLING_Y = FLOOR_Y - 82;
const GRAVITY = 560;
const MIN_SPEED = 290;
const MAX_SPEED = 780;

let ball = null;
let ballR = 16;
let blocks = [];
let pops = [];
let shield = null;
let reloadTimer = 0;

let aiming = false;
let aimVx = 460;
let aimVy = -300;
let kbAngle = 0.56;
let kbPower = 0.72;
let prevSpace = false;
let lastCol = null;
let lastDt = 0.016;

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
      if (r === rows - 1 && c === Math.floor(cols / 2)) { channel = 'fusion'; isFusion = true; }
      else if (Math.random() < prof.fusionChance * 0.75) { channel = 'fusion'; isFusion = true; }
      else if (r === 1 && c === 0 && lvl >= 2) channel = 'left';

      const hp = (lvl >= 8 && r === 0 && channel === 'right') ? 2 : 1;
      blocks.push({ x: bx, y: by, w: bw, h: bh, channel, isFusion, hp });
    }
  }

  if (lvl >= 6) {
    shield = {
      x: baseStartX - 78, y: FLOOR_Y - 170, baseY: FLOOR_Y - 170, w: 18,
      h: Math.round(clamp(74 + (lvl - 6) * 8, 70, 110, 86)),
      amp: 58, freq: 1.2 + (lvl - 6) * 0.25, phase: 0
    };
  } else shield = null;
}

function computeLaunchVelocity(px, py) {
  let dx = px < SLING_X + 24 ? (SLING_X - px) * 5.2 : (px - SLING_X) * 1.35;
  let dy = px < SLING_X + 24 ? (SLING_Y - py) * 5.2 : (py - SLING_Y) * 1.35 - 170;
  if (dx < 140) dx = 140;
  const mag = Math.hypot(dx, dy);
  if (!Number.isFinite(mag) || mag < 1) return { vx: 460, vy: -300 };
  const clamped = clamp(mag, MIN_SPEED, MAX_SPEED, 520);
  return { vx: (dx / mag) * clamped, vy: (dy / mag) * clamped };
}

function syncKeyboardAim() {
  const speed = MIN_SPEED + kbPower * (MAX_SPEED - MIN_SPEED);
  aimVx = Math.cos(kbAngle) * speed;
  aimVy = -Math.sin(kbAngle) * speed;
}

function fireBall() {
  if (ball || reloadTimer > 0) return;
  ball = { x: SLING_X, y: SLING_Y, vx: aimVx, vy: aimVy, r: ballR, hitsInShot: 0, life: 0, trail: [] };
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
      ctx.beginPath(); ctx.arc(px, py, Math.max(2.5, 4.5 - i * 0.2), 0, Math.PI * 2); ctx.fill();
    }
  } finally { ctx.restore(); }
}

function drawSlingshot(ctx, col, pouchX = SLING_X, pouchY = SLING_Y) {
  ctx.save();
  try {
    // Elastyczna gumka procy (neutralna kotwica fuzji!)
    ctx.strokeStyle = col.anchorSoft; ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(SLING_X - 16, SLING_Y); ctx.lineTo(pouchX, pouchY);
    ctx.moveTo(SLING_X + 16, SLING_Y); ctx.lineTo(pouchX, pouchY);
    ctx.stroke();

    ctx.strokeStyle = col.anchorStrong; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(SLING_X, FLOOR_Y); ctx.lineTo(SLING_X, SLING_Y + 26);
    ctx.lineTo(SLING_X - 16, SLING_Y);
    ctx.moveTo(SLING_X, SLING_Y + 26); ctx.lineTo(SLING_X + 16, SLING_Y);
    ctx.stroke();

    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(16, FLOOR_Y); ctx.lineTo(CW - 16, FLOOR_Y); ctx.stroke();
  } finally { ctx.restore(); }
}

function drawTowerBlock(ctx, b, col) {
  if (b.channel === 'fusion') {
    drawRoundedRect(ctx, b.x, b.y, b.w, b.h, 6, col.bg, col.obstacle, 3.5);
    drawRoundedRect(ctx, b.x + 7, b.y + 7, b.w - 14, b.h - 14, 3, col.target, null);
    return;
  }
  const fill = b.channel === 'left' ? col.target : col.obstacle;
  drawRoundedRect(ctx, b.x, b.y, b.w, b.h, 6, fill, b.hp > 1 ? col.anchorStrong : null, 2.5);
  ctx.save();
  ctx.strokeStyle = col.bg; ctx.lineWidth = 1.6;
  ctx.strokeRect(b.x + 5, b.y + 5, b.w - 10, b.h - 10);
  ctx.restore();
}

function stepProjectile(subDt, api) {
  if (!ball) return;
  ball.vy += GRAVITY * subDt;
  ball.x += ball.vx * subDt;
  ball.y += ball.vy * subDt;

  if (ball.y + ball.r >= FLOOR_Y) {
    ball.y = FLOOR_Y - ball.r; ball.vy = -Math.abs(ball.vy) * 0.45; ball.vx *= 0.78;
    if (Math.abs(ball.vy) < 40) ball.vy = 0;
  }

  if (shield) {
    const cx = clamp(ball.x, shield.x, shield.x + shield.w, shield.x);
    const cy = clamp(ball.y, shield.y, shield.y + shield.h, shield.y);
    const dx = ball.x - cx; const dy = ball.y - cy;
    if (dx * dx + dy * dy <= ball.r * ball.r) {
      ball.vx = -Math.abs(ball.vx) * 0.55; ball.x = shield.x - ball.r - 1;
      api.col({ x: shield.x }); api.flash('col');
      if (lastCol) spawnPopBurst(pops, shield.x, cy, lastCol.obstacle, 4);
    }
  }

  for (let i = blocks.length - 1; i >= 0; i -= 1) {
    const b = blocks[i];
    const cx = clamp(ball.x, b.x, b.x + b.w, b.x);
    const cy = clamp(ball.y, b.y, b.y + b.h, b.y);
    const dx = ball.x - cx; const dy = ball.y - cy;
    if (dx * dx + dy * dy <= ball.r * ball.r) {
      b.hp -= 1; ball.hitsInShot += 1; ball.vx *= 0.74; ball.vy *= 0.78;
      if (b.hp <= 0) {
        api.hit({ points: b.isFusion ? 3 : 1, x: b.x + b.w / 2, isFusion: b.isFusion, isCrowded: true });
        api.flash(b.isFusion ? 'fusion' : 'hit');
        if (lastCol) spawnPopBurst(pops, b.x + b.w / 2, b.y + b.h / 2, b.channel === 'right' ? lastCol.obstacle : lastCol.target, b.isFusion ? 5 : 4);
        blocks.splice(i, 1);
      } else api.flash('hit');

      if (ball.hitsInShot >= 3) { ball = null; reloadTimer = 0.25; return; }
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
    ball = null; reloadTimer = 0; aiming = false; prevSpace = false;
    kbAngle = 0.56; kbPower = 0.72; pops = []; lastCol = null; lastDt = 0.016;
    syncKeyboardAim(); buildTower(api);
  },

  onRoundStart() {
    ball = null; reloadTimer = 0; aiming = false;
  },

  onPointerDown(x, y) {
    if (ball || reloadTimer > 0) return;
    aiming = true;
    const v = computeLaunchVelocity(x, y);
    aimVx = v.vx; aimVy = v.vy;
  },

  update(dt, _now, api) {
    lastDt = dt;
    if (shield) {
      shield.phase += shield.freq * dt;
      shield.y = clamp(shield.baseY + Math.sin(shield.phase) * shield.amp, 74, FLOOR_Y - shield.h - 14, shield.baseY);
    }
    if (blocks.length === 0) buildTower(api);
    if (reloadTimer > 0) reloadTimer = Math.max(0, reloadTimer - dt);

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

      if (aiming) {
        if (api.input.down) { const v = computeLaunchVelocity(api.input.px, api.input.py); aimVx = v.vx; aimVy = v.vy; }
        else fireBall();
      }
      return;
    }

    if (!ball) return;
    ball.life += dt;
    const moveDist = Math.hypot(ball.vx, ball.vy) * dt;
    const steps = Math.max(1, Math.min(12, Math.ceil(moveDist / 6)));
    const subDt = dt / steps;
    for (let s = 0; s < steps; s += 1) { stepProjectile(subDt, api); if (!ball) break; }

    if (ball) {
      ball.trail.push({ x: ball.x, y: ball.y });
      if (ball.trail.length > 5) ball.trail.shift();
      if (ball.x > CW + 30 || ball.x < -30 || ball.life >= 3.2 || (Math.abs(ball.vx) < 28 && ball.y + ball.r >= FLOOR_Y - 2)) {
        if (ball.hitsInShot === 0) api.miss({ x: SLING_X });
        ball = null; reloadTimer = 0.24;
      }
    }
  },

  draw(ctx, col) {
    lastCol = col;
    const mag = Math.max(1, Math.hypot(aimVx, aimVy));
    const pullDist = aiming ? clamp((mag / MAX_SPEED) * 30, 10, 30, 18) : 0;
    const pouchX = SLING_X - (aimVx / mag) * pullDist;
    const pouchY = SLING_Y - (aimVy / mag) * pullDist;

    drawSlingshot(ctx, col, pouchX, pouchY);
    for (let i = 0; i < blocks.length; i += 1) drawTowerBlock(ctx, blocks[i], col);
    if (shield) drawStripedObstacle(ctx, shield.x, shield.y, shield.w, shield.h, col, 6);

    if (!ball && reloadTimer <= 0) {
      drawAimArc(ctx, col);
      drawCircle(ctx, pouchX, pouchY, ballR, col.target, null);
    }

    if (ball) {
      drawChannelTrail(ctx, ball.trail, ball.r, col.target, 0.28);
      drawCircle(ctx, ball.x, ball.y, ball.r, col.target, null);
    }
    updateDrawPopBursts(ctx, pops, lastDt);
  },

  drawCountdown(ctx, col) {
    drawSlingshot(ctx, col);
    for (let i = 0; i < blocks.length; i += 1) drawTowerBlock(ctx, blocks[i], col);
    drawCircle(ctx, SLING_X, SLING_Y, ballR, col.target, null);
  },

  drawPreview(ctx, col) {
    drawSlingshot(ctx, col, SLING_X - 16, SLING_Y + 8);
    drawTowerBlock(ctx, { x: 570, y: FLOOR_Y - 40, w: 44, h: 40, channel: 'right', hp: 1 }, col);
    drawTowerBlock(ctx, { x: 624, y: FLOOR_Y - 40, w: 44, h: 40, channel: 'right', hp: 1 }, col);
    drawTowerBlock(ctx, { x: 597, y: FLOOR_Y - 82, w: 44, h: 40, channel: 'fusion', hp: 1 }, col);
    drawCircle(ctx, SLING_X - 16, SLING_Y + 8, 16, col.target, null);
  }
};
