/**
 * Gra 16: Łucznik / Rzut do Kosza (Wyspa 3: Precyzja Oko–Ręka)
 * Krok 13.9 (v7.2) | Piłka ze szwami i śladem lotu, sprężysta siatka kosza, przesłony i mikro-pop
 *
 * Oko Lewe (Zielony): piłka ze śladem lotu, strefa trafienia kosza
 * Oko Prawe (Czerwony): ruchoma przesłona przed koszem (do ominięcia łukiem!)
 * Fuzja Obuoczna: bonusowa Gwiazda Fuzji (+3) na torze lotu + neutralny kosz i łuk celowania
 */

import { clamp } from '../core/storage.js';
import {
  CW,
  CH,
  getLevelProfile,
  drawCircle,
  drawStripedObstacle,
  drawFusionTarget,
  drawChannelTrail,
  spawnPopBurst,
  updateDrawPopBursts
} from '../core/optics.js';

const FLOOR_Y = CH - 48;
const SHOOT_X = 128;
const SHOOT_Y = FLOOR_Y - 102;
const GRAVITY = 600;
const MIN_SPEED = 320;
const MAX_SPEED = 810;

let ball = null;
let ballR = 16;
let hoop = { x: 645, y: 235, baseY: 235, w: 94, amp: 0, freq: 0, phase: 0 };
let blockers = [];
let pops = [];
let bonusStar = null;
let aimVx = 490;
let aimVy = -380;
let kbAngle = 0.72;
let kbPower = 0.72;
let prevSpace = false;
let reloadTimer = 0;
let netPulse = 0;
let lastCol = null;
let lastDt = 0.016;

function setupHoopAndBlockers(api, randomMove = false) {
  const lvl = api.level;
  const prof = getLevelProfile(lvl);

  const hoopW = Math.round(clamp(104 - (lvl - 1) * 3.2, 70, 108, 92));
  const hx = randomMove ? Math.round(545 + Math.random() * 145) : Math.round(620 + Math.min(40, lvl * 4));
  const hy = randomMove ? Math.round(170 + Math.random() * 155) : 245;

  hoop = {
    x: hx, y: hy, baseY: hy, w: hoopW,
    amp: lvl >= 4 ? (24 + Math.min(44, (lvl - 3) * 8)) : 0,
    freq: 1.05 + lvl * 0.14, phase: Math.random() * Math.PI * 2
  };

  blockers = [];
  const b1H = Math.round(clamp(56 + lvl * 6, 56, 114, 74));
  blockers.push({
    x: Math.round((SHOOT_X + hx) * 0.56), y: hy + 20, baseY: Math.round(FLOOR_Y - 175),
    w: 20, h: b1H, amp: Math.round(clamp(48 + lvl * 6, 48, 98, 68)),
    freq: (0.95 + lvl * 0.14) * prof.speedMult * 0.88, phase: Math.random() * Math.PI * 2
  });

  if (lvl >= 7) {
    blockers.push({
      x: hx - 86, y: hy - 60, baseY: Math.round(FLOOR_Y - 210),
      w: 18, h: 64, amp: 68, freq: 1.25 + (lvl - 7) * 0.2, phase: Math.random() * Math.PI * 2
    });
  }

  if (Math.random() < clamp(prof.fusionChance * 2.2, 0.35, 0.72, 0.5)) {
    bonusStar = {
      x: Math.round((SHOOT_X + hx) * 0.52),
      y: Math.round(clamp(hy - 95 - Math.random() * 55, 86, 220, 140)),
      r: Math.round(clamp(23 * clamp(api.sizeMult, 0.85, 1.35, 1), 19, 29, 23))
    };
  } else bonusStar = null;
}

function aimToward(px, py) {
  let dx = px - SHOOT_X;
  const dy = py - SHOOT_Y;
  if (dx < 120) dx = 120;
  const dist = Math.hypot(dx, dy);
  const arcLift = clamp(dist * 0.48 + 130, 175, 420, 260);
  const rawVx = dx * 1.18;
  const rawVy = dy * 1.08 - arcLift;
  const mag = Math.hypot(rawVx, rawVy);
  if (!Number.isFinite(mag) || mag < 1) { aimVx = 490; aimVy = -380; return; }
  const speed = clamp(mag, MIN_SPEED, MAX_SPEED, 560);
  aimVx = (rawVx / mag) * speed; aimVy = (rawVy / mag) * speed;
}

function syncKeyboardAim() {
  const speed = MIN_SPEED + kbPower * (MAX_SPEED - MIN_SPEED);
  aimVx = Math.cos(kbAngle) * speed; aimVy = -Math.sin(kbAngle) * speed;
}

function fireBall() {
  if (ball || reloadTimer > 0) return;
  ball = { x: SHOOT_X, y: SHOOT_Y, vx: aimVx, vy: aimVy, r: ballR, prevY: SHOOT_Y, scored: false, hitBlocker: false, life: 0, trail: [] };
}

function drawBasketBall(ctx, x, y, r, col, rot = 0) {
  drawCircle(ctx, x, y, r, col.target, null);
  ctx.save();
  try {
    ctx.translate(x, y); ctx.rotate(rot);
    ctx.strokeStyle = col.bg; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(-r + 2, 0); ctx.lineTo(r - 2, 0); ctx.moveTo(0, -r + 2); ctx.lineTo(0, r - 2); ctx.stroke();
  } finally { ctx.restore(); }
}

function drawHoop(ctx, col, pulse = 0) {
  const left = hoop.x - hoop.w / 2;
  const right = hoop.x + hoop.w / 2;
  const netDrop = 42 + pulse * 26;

  ctx.save();
  try {
    ctx.strokeStyle = col.target; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(left + 6, hoop.y + 4); ctx.lineTo(right - 6, hoop.y + 4); ctx.stroke();

    ctx.strokeStyle = col.anchorStrong; ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(left, hoop.y); ctx.lineTo(right, hoop.y);
    ctx.moveTo(right + 4, hoop.y - 52); ctx.lineTo(right + 4, hoop.y + 22);
    ctx.stroke();

    ctx.strokeStyle = col.anchorSoft; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(left + 2, hoop.y + 2); ctx.lineTo(left + 12, hoop.y + netDrop);
    ctx.moveTo(right - 2, hoop.y + 2); ctx.lineTo(right - 12, hoop.y + netDrop);
    ctx.moveTo(left + 12, hoop.y + netDrop); ctx.lineTo(right - 12, hoop.y + netDrop);
    ctx.moveTo(hoop.x, hoop.y + 2); ctx.lineTo(hoop.x, hoop.y + netDrop);
    ctx.stroke();
  } finally { ctx.restore(); }
}

function drawAimArc(ctx, col) {
  ctx.save();
  try {
    ctx.fillStyle = col.anchorStrong;
    for (let i = 1; i <= 11; i += 1) {
      const t = i * 0.068;
      const px = SHOOT_X + aimVx * t;
      const py = SHOOT_Y + aimVy * t + 0.5 * GRAVITY * t * t;
      if (px > CW - 24 || py > FLOOR_Y - 4 || py < 26) break;
      ctx.beginPath(); ctx.arc(px, py, Math.max(2.5, 4.5 - i * 0.2), 0, Math.PI * 2); ctx.fill();
    }
  } finally { ctx.restore(); }
}

function stepBall(subDt, api) {
  if (!ball) return;
  ball.prevY = ball.y;
  ball.vy += GRAVITY * subDt;
  ball.x += ball.vx * subDt;
  ball.y += ball.vy * subDt;

  if (ball.y + ball.r >= FLOOR_Y) {
    ball.y = FLOOR_Y - ball.r; ball.vy = -Math.abs(ball.vy) * 0.42; ball.vx *= 0.78;
    if (Math.abs(ball.vy) < 40) ball.vy = 0;
  }

  const boardX = hoop.x + hoop.w / 2 + 4;
  if (ball.y >= hoop.y - 52 && ball.y <= hoop.y + 22 && ball.x + ball.r >= boardX && ball.x - ball.r <= boardX + 6) {
    ball.x = boardX - ball.r - 1; ball.vx = -Math.abs(ball.vx) * 0.55;
  }

  for (let i = 0; i < blockers.length; i += 1) {
    const bl = blockers[i];
    const cx = clamp(ball.x, bl.x, bl.x + bl.w, bl.x);
    const cy = clamp(ball.y, bl.y, bl.y + bl.h, bl.y);
    const dx = ball.x - cx; const dy = ball.y - cy;
    if (dx * dx + dy * dy <= ball.r * ball.r) {
      ball.vx = -Math.abs(ball.vx) * 0.55; ball.x = bl.x - ball.r - 1;
      if (!ball.hitBlocker) {
        ball.hitBlocker = true; api.col({ x: bl.x }); api.flash('col');
        if (lastCol) spawnPopBurst(pops, bl.x, cy, lastCol.obstacle, 4);
      }
    }
  }

  if (bonusStar && Math.hypot(ball.x - bonusStar.x, ball.y - bonusStar.y) <= ball.r + bonusStar.r) {
    api.hit({ points: 3, x: bonusStar.x, isFusion: true, isCrowded: true });
    api.flash('fusion');
    if (lastCol) spawnPopBurst(pops, bonusStar.x, bonusStar.y, lastCol.target, 5);
    bonusStar = null;
  }

  const leftRim = hoop.x - hoop.w / 2 + 2;
  const rightRim = hoop.x + hoop.w / 2 - 2;
  if (!ball.scored && ball.vy > 0 && ball.prevY <= hoop.y + 2 && ball.y >= hoop.y + 2 && ball.x >= leftRim && ball.x <= rightRim) {
    ball.scored = true;
    netPulse = 0.35;
    api.hit({ points: 2, x: hoop.x, isCrowded: true });
    api.flash('hit');
    if (lastCol) spawnPopBurst(pops, hoop.x, hoop.y + 10, lastCol.target, 5);
    setupHoopAndBlockers(api, true);
  }
}

export default {
  id: 'archer',
  island: 3,
  paceGroup: 'tactical',
  name: 'Łucznik / Kosz',
  tag: 'Precyzja • Rzut',
  icon: '🏀',
  desc: 'Trafiaj zieloną piłką do kosza ponad czerwoną przesłoną i zbieraj Gwiazdy Fuzji (+3)!',
  controls: 'xy',
  defaultDurationSec: 60,

  init(api) {
    ballR = Math.round(clamp(16 * clamp(api.sizeMult, 0.85, 1.3, 1), 14, 22, 16));
    ball = null; pops = []; reloadTimer = 0; netPulse = 0; prevSpace = false;
    kbAngle = 0.72; kbPower = 0.72; lastCol = null; lastDt = 0.016;
    syncKeyboardAim(); setupHoopAndBlockers(api, false);
  },

  onRoundStart() { ball = null; reloadTimer = 0; },

  onPointerDown(x, y) { aimToward(x, y); fireBall(); },

  update(dt, _now, api) {
    lastDt = dt;
    if (netPulse > 0) netPulse = Math.max(0, netPulse - dt * 1.4);
    if (hoop.amp > 0) { hoop.phase += hoop.freq * dt; hoop.y = clamp(hoop.baseY + Math.sin(hoop.phase) * hoop.amp, 125, 345, hoop.baseY); }
    for (let i = 0; i < blockers.length; i += 1) {
      const bl = blockers[i]; bl.phase += bl.freq * dt;
      bl.y = clamp(bl.baseY + Math.sin(bl.phase) * bl.amp, 76, FLOOR_Y - bl.h - 14, bl.baseY);
    }
    if (reloadTimer > 0) reloadTimer = Math.max(0, reloadTimer - dt);

    if (!ball && reloadTimer <= 0) {
      let kbChanged = false;
      if (api.input.k.up) { kbAngle = clamp(kbAngle + dt * 1.15, 0.22, 1.28, kbAngle); kbChanged = true; }
      if (api.input.k.down) { kbAngle = clamp(kbAngle - dt * 1.15, 0.22, 1.28, kbAngle); kbChanged = true; }
      if (api.input.k.right) { kbPower = clamp(kbPower + dt * 0.9, 0.2, 1, kbPower); kbChanged = true; }
      if (api.input.k.left) { kbPower = clamp(kbPower - dt * 0.9, 0.2, 1, kbPower); kbChanged = true; }
      if (kbChanged) syncKeyboardAim();
      if (api.input.mode === 'mouse' || (api.input.mode === 'touch' && api.input.down)) aimToward(api.input.px, api.input.py);
      const sp = Boolean(api.input.k.space);
      if (sp && !prevSpace) fireBall();
      prevSpace = sp;
      return;
    }

    if (!ball) return;
    ball.life += dt;
    const moveDist = Math.hypot(ball.vx, ball.vy) * dt;
    const steps = Math.max(1, Math.min(12, Math.ceil(moveDist / 6)));
    const subDt = dt / steps;
    for (let s = 0; s < steps; s += 1) stepBall(subDt, api);

    ball.trail.push({ x: ball.x, y: ball.y });
    if (ball.trail.length > 5) ball.trail.shift();

    if (ball.x > CW + 30 || ball.x < -30 || ball.life >= 3.0 || (Math.abs(ball.vx) < 28 && ball.y + ball.r >= FLOOR_Y - 2)) {
      if (!ball.scored) api.miss({ x: SHOOT_X, isCrowded: true });
      ball = null; reloadTimer = 0.22;
    }
  },

  draw(ctx, col, api) {
    lastCol = col;
    ctx.save();
    try {
      ctx.strokeStyle = col.anchorStrong; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(16, FLOOR_Y); ctx.lineTo(CW - 16, FLOOR_Y); ctx.stroke();
      ctx.strokeStyle = col.anchorSoft; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(SHOOT_X, FLOOR_Y); ctx.lineTo(SHOOT_X, SHOOT_Y + 22); ctx.stroke();
    } finally { ctx.restore(); }

    for (let i = 0; i < blockers.length; i += 1) drawStripedObstacle(ctx, blockers[i].x, blockers[i].y, blockers[i].w, blockers[i].h, col, 6);

    if (bonusStar) {
      const pulse = 1 + Math.sin((api?.now || 0) * 0.008) * 0.05;
      drawFusionTarget(ctx, bonusStar.x, bonusStar.y, bonusStar.r * pulse, col, 'star');
    }

    drawHoop(ctx, col, netPulse);

    if (!ball && reloadTimer <= 0) {
      drawAimArc(ctx, col);
      drawBasketBall(ctx, SHOOT_X, SHOOT_Y, ballR, col, 0);
    }

    if (ball) {
      drawChannelTrail(ctx, ball.trail, ball.r, col.target, 0.28);
      drawBasketBall(ctx, ball.x, ball.y, ball.r, col, ball.life * 6);
    }
    updateDrawPopBursts(ctx, pops, lastDt);
  },

  drawCountdown(ctx, col) {
    ctx.save();
    try { ctx.strokeStyle = col.anchorStrong; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(16, FLOOR_Y); ctx.lineTo(CW - 16, FLOOR_Y); ctx.stroke(); }
    finally { ctx.restore(); }
    drawHoop(ctx, col, 0);
    drawBasketBall(ctx, SHOOT_X, SHOOT_Y, ballR, col, 0);
  },

  drawPreview(ctx, col) {
    drawHoop(ctx, col, 0);
    drawStripedObstacle(ctx, 415, 220, 20, 82, col, 6);
    drawFusionTarget(ctx, 390, 145, 22, col, 'star');
    drawBasketBall(ctx, SHOOT_X, SHOOT_Y, 16, col, 0.4);
  }
};
