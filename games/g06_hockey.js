/**
 * Gra 06: Air Hockey L/P (Wyspa 1: Śledzenie i Refleks)
 * Krok 11.3 (v7.0) | Krążek z ogonkiem ruchu w kanale L, squash odbijaka, wektorowi obrońcy
 *
 * Oko Lewe (Zielony): krążek, ślad ruchu i rdzeń odbijaka gracza
 * Oko Prawe (Czerwony): ruchomi obrońcy / zderzaki w górnej połowie stołu
 * Fuzja Obuoczna: bonusowe kręgi Fuzji (+3) na stole + neutralne linie boiska i bramek
 */

import { clamp } from '../core/storage.js';
import {
  CW,
  CH,
  getLevelProfile,
  drawCircle,
  drawRoundedRect,
  drawStripedObstacle,
  drawFusionTarget,
  drawChannelTrail,
  spawnPopBurst,
  updateDrawPopBursts
} from '../core/optics.js';

const TABLE_L = 44;
const TABLE_R = CW - 44;
const TABLE_T = 30;
const TABLE_B = CH - 26;
const MID_Y = (TABLE_T + TABLE_B) / 2;

let goalW = 210;
let mallet = { x: CW / 2, y: CH - 92, prevX: CW / 2, prevY: CH - 92, r: 27, pulse: 0 };
let puck = null;
let puckTrail = [];
let defenders = [];
let pops = [];
let fusionSpot = null;
let respawnTimer = 0;
let baseSpeed = 300;
let maxSpeed = 540;
let puckR = 16;
let lastCol = null;

function spawnPuck(towardPlayer = true) {
  const angle = towardPlayer ? (Math.PI * 0.35 + Math.random() * Math.PI * 0.3) : (-Math.PI * 0.65 + Math.random() * Math.PI * 0.3);
  puckTrail = [];
  puck = {
    x: CW / 2 + (Math.random() - 0.5) * 90,
    y: MID_Y,
    vx: Math.cos(angle) * baseSpeed * 0.85,
    vy: Math.sin(angle) * baseSpeed * 0.85,
    r: puckR,
    rtStartMs: null,
    upperStall: 0
  };
}

function spawnFusionSpot(api) {
  const r = Math.round(clamp(22 * clamp(api.sizeMult, 0.85, 1.35, 1), 18, 28, 22));
  fusionSpot = {
    x: TABLE_L + 110 + Math.random() * (TABLE_R - TABLE_L - 220),
    y: TABLE_T + 70 + Math.random() * (MID_Y - TABLE_T - 95),
    r
  };
}

function initDefenders(api) {
  defenders = [];
  const lvl = api.level;
  const prof = getLevelProfile(lvl);
  const count = lvl <= 3 ? 1 : (lvl <= 7 ? 2 : 3);
  const w = Math.round(clamp(74 + (lvl >= 6 ? 10 : 0), 68, 92, 78));
  const h = 22;

  for (let i = 0; i < count; i += 1) {
    const laneY = TABLE_T + 66 + i * 54;
    const speed = (105 + lvl * 14 + i * 24) * prof.speedMult * 0.85;
    defenders.push({
      x: CW / 2 + (i % 2 === 0 ? -100 : 100),
      y: laneY,
      w,
      h,
      vx: i % 2 === 0 ? speed : -speed
    });
  }
}

function stepPuck(subDt, now, api, mVx, mVy) {
  if (!puck) return;
  puck.x += puck.vx * subDt;
  puck.y += puck.vy * subDt;

  const gLeft = CW / 2 - goalW / 2;
  const gRight = CW / 2 + goalW / 2;

  if (puck.x - puck.r < TABLE_L) { puck.x = TABLE_L + puck.r; puck.vx = Math.abs(puck.vx); }
  if (puck.x + puck.r > TABLE_R) { puck.x = TABLE_R - puck.r; puck.vx = -Math.abs(puck.vx); }

  if (puck.y - puck.r < TABLE_T) {
    if (puck.x > gLeft + 4 && puck.x < gRight - 4) {
      api.hit({ points: 2, x: puck.x, isCrowded: true });
      api.flash('hit');
      if (lastCol) spawnPopBurst(pops, puck.x, TABLE_T + 8, lastCol.target, 5);
      puck = null;
      puckTrail = [];
      respawnTimer = 0.4;
      return;
    }
    puck.y = TABLE_T + puck.r;
    puck.vy = Math.abs(puck.vy);
  }

  if (puck.y + puck.r > TABLE_B) {
    if (puck.x > gLeft + 4 && puck.x < gRight - 4) {
      api.miss({ x: puck.x });
      api.flash('col');
      puck = null;
      puckTrail = [];
      respawnTimer = 0.5;
      return;
    }
    puck.y = TABLE_B - puck.r;
    puck.vy = -Math.abs(puck.vy);
  }

  if (puck.vy > 0 && puck.rtStartMs === null && puck.y >= MID_Y) {
    puck.rtStartMs = now;
  }

  const dx = puck.x - mallet.x;
  const dy = puck.y - mallet.y;
  const dist = Math.hypot(dx, dy);
  const minDist = puck.r + mallet.r;
  if (dist < minDist && dist > 0.001) {
    if (puck.rtStartMs !== null) {
      api.rt(Math.round(now - puck.rtStartMs));
      puck.rtStartMs = null;
    }
    mallet.pulse = 0.16;
    const nx = dx / dist;
    const ny = dy / dist;
    puck.x = mallet.x + nx * (minDist + 1);
    puck.y = mallet.y + ny * (minDist + 1);

    const hitSpeed = Math.max(baseSpeed, Math.hypot(puck.vx, puck.vy));
    puck.vx = nx * hitSpeed + mVx * 0.35;
    puck.vy = ny * hitSpeed + mVy * 0.35;
    if (ny < 0 && puck.vy > -baseSpeed * 0.55) puck.vy = -baseSpeed * 0.78;
    const sp = Math.hypot(puck.vx, puck.vy);
    const clamped = clamp(sp, baseSpeed * 0.85, maxSpeed, baseSpeed);
    puck.vx = (puck.vx / Math.max(1, sp)) * clamped;
    puck.vy = (puck.vy / Math.max(1, sp)) * clamped;
  }

  for (let i = 0; i < defenders.length; i += 1) {
    const d = defenders[i];
    const cx = clamp(puck.x, d.x - d.w / 2, d.x + d.w / 2, d.x);
    const cy = clamp(puck.y, d.y - d.h / 2, d.y + d.h / 2, d.y);
    const rx = puck.x - cx;
    const ry = puck.y - cy;
    if (rx * rx + ry * ry <= puck.r * puck.r) {
      if (Math.abs(rx) > Math.abs(ry)) puck.vx = rx >= 0 ? Math.abs(puck.vx) : -Math.abs(puck.vx);
      else puck.vy = ry >= 0 ? Math.abs(puck.vy) : -Math.abs(puck.vy);
      puck.x += Math.sign(rx || 1) * 2;
      puck.y += Math.sign(ry || 1) * 2;
    }
  }

  if (fusionSpot && Math.hypot(puck.x - fusionSpot.x, puck.y - fusionSpot.y) <= puck.r + fusionSpot.r) {
    api.hit({ points: 3, x: fusionSpot.x, isFusion: true, isCrowded: true });
    api.flash('fusion');
    if (lastCol) spawnPopBurst(pops, fusionSpot.x, fusionSpot.y, lastCol.target, 5);
    spawnFusionSpot(api);
  }
}

function drawMallet(ctx, x, y, r, pulse, col) {
  const rad = r * (1 + pulse * 0.65);
  drawCircle(ctx, x, y, rad, col.bg, col.anchorStrong, 3.5);
  drawCircle(ctx, x, y, rad * 0.62, col.target, null);
  drawCircle(ctx, x, y, rad * 0.28, col.target, col.bg, 2);
}

export default {
  id: 'hockey',
  island: 1,
  paceGroup: 'reflex',
  name: 'Air Hockey L/P',
  tag: 'Refleks • 2D',
  icon: '🏒',
  desc: 'Odbijaj zielony krążek do górnej bramki obok czerwonych obrońców i zbieraj punkty Fuzji (+3)!',
  controls: 'xy',

  init(api) {
    const lvl = api.level;
    const prof = getLevelProfile(lvl);
    goalW = Math.round(clamp(235 - (lvl - 1) * 8, 160, 240, 200));
    puckR = Math.round(clamp(16 * clamp(api.sizeMult, 0.85, 1.35, 1), 14, 22, 16));
    mallet = {
      x: CW / 2, y: CH - 92, prevX: CW / 2, prevY: CH - 92,
      r: Math.round(clamp(28 * clamp(api.sizeMult, 0.85, 1.25, 1), 24, 34, 28)),
      pulse: 0
    };
    baseSpeed = Math.round((270 + lvl * 16) * prof.speedMult * 0.9);
    maxSpeed = Math.round(baseSpeed * 1.65);
    respawnTimer = 0;
    pops = [];
    puckTrail = [];
    lastCol = null;
    initDefenders(api);
    spawnPuck(true);
    spawnFusionSpot(api);
  },

  onRoundStart() {
    respawnTimer = 0;
  },

  update(dt, now, api) {
    if (mallet.pulse > 0) mallet.pulse = Math.max(0, mallet.pulse - dt * 1.2);
    mallet.prevX = mallet.x;
    mallet.prevY = mallet.y;

    const kbSpeed = 540;
    if (api.input.k.left) mallet.x -= kbSpeed * dt;
    if (api.input.k.right) mallet.x += kbSpeed * dt;
    if (api.input.k.up) mallet.y -= kbSpeed * dt;
    if (api.input.k.down) mallet.y += kbSpeed * dt;
    if (api.input.mode === 'mouse' || api.input.mode === 'touch') {
      mallet.x = api.input.px;
      mallet.y = api.input.py;
    }

    mallet.x = clamp(mallet.x, TABLE_L + mallet.r + 4, TABLE_R - mallet.r - 4, CW / 2);
    mallet.y = clamp(mallet.y, MID_Y + mallet.r + 4, TABLE_B - mallet.r - 4, CH - 90);
    const mVx = (mallet.x - mallet.prevX) / Math.max(0.008, dt);
    const mVy = (mallet.y - mallet.prevY) / Math.max(0.008, dt);

    for (let i = 0; i < defenders.length; i += 1) {
      const d = defenders[i];
      d.x += d.vx * dt;
      if (d.x - d.w / 2 < TABLE_L + 16) { d.x = TABLE_L + 16 + d.w / 2; d.vx = Math.abs(d.vx); }
      if (d.x + d.w / 2 > TABLE_R - 16) { d.x = TABLE_R - 16 - d.w / 2; d.vx = -Math.abs(d.vx); }
    }

    if (!puck) {
      respawnTimer -= dt;
      if (respawnTimer <= 0) spawnPuck(true);
      return;
    }

    if (puck.y < MID_Y && Math.abs(puck.vy) < 90) puck.vy = baseSpeed * 0.65;

    const moveDist = Math.hypot(puck.vx, puck.vy) * dt;
    const steps = Math.max(1, Math.min(12, Math.ceil(moveDist / 6)));
    const subDt = dt / steps;
    for (let s = 0; s < steps; s += 1) {
      stepPuck(subDt, now, api, mVx, mVy);
      if (!puck) break;
    }

    if (puck) {
      puckTrail.push({ x: puck.x, y: puck.y });
      if (puckTrail.length > 5) puckTrail.shift();
    }
  },

  draw(ctx, col, api) {
    lastCol = col;
    const gLeft = CW / 2 - goalW / 2;
    const gRight = CW / 2 + goalW / 2;

    ctx.save();
    try {
      ctx.strokeStyle = col.anchorSoft;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(TABLE_L, MID_Y); ctx.lineTo(TABLE_R, MID_Y);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(CW / 2, MID_Y, 46, 0, Math.PI * 2);
      ctx.stroke();
      // Łuki pól bramkowych
      ctx.beginPath();
      ctx.arc(CW / 2, TABLE_T, goalW * 0.44, 0, Math.PI);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(CW / 2, TABLE_B, goalW * 0.44, Math.PI, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = col.anchorStrong;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(gLeft, TABLE_T); ctx.lineTo(TABLE_L, TABLE_T); ctx.lineTo(TABLE_L, TABLE_B); ctx.lineTo(gLeft, TABLE_B);
      ctx.moveTo(gRight, TABLE_T); ctx.lineTo(TABLE_R, TABLE_T); ctx.lineTo(TABLE_R, TABLE_B); ctx.lineTo(gRight, TABLE_B);
      ctx.stroke();
    } finally { ctx.restore(); }

    if (fusionSpot) {
      const pulse = 1 + Math.sin((api?.now || 0) * 0.008) * 0.05;
      drawFusionTarget(ctx, fusionSpot.x, fusionSpot.y, fusionSpot.r * pulse, col, 'star');
    }

    for (let i = 0; i < defenders.length; i += 1) {
      const d = defenders[i];
      drawStripedObstacle(ctx, d.x - d.w / 2, d.y - d.h / 2, d.w, d.h, col, 8);
    }

    if (puck) {
      drawChannelTrail(ctx, puckTrail, puck.r, col.target, 0.30);
      drawCircle(ctx, puck.x, puck.y, puck.r, col.target, null);
      drawCircle(ctx, puck.x, puck.y, puck.r * 0.48, col.target, col.bg, 2);
    }

    updateDrawPopBursts(ctx, pops, 0.016);
    drawMallet(ctx, mallet.x, mallet.y, mallet.r, mallet.pulse, col);
  },

  drawCountdown(ctx, col) {
    drawRoundedRect(ctx, TABLE_L, TABLE_T, TABLE_R - TABLE_L, TABLE_B - TABLE_T, 8, null, col.anchorSoft, 2);
    drawMallet(ctx, mallet.x, mallet.y, mallet.r, 0, col);
  },

  drawPreview(ctx, col) {
    drawStripedObstacle(ctx, 370, 110, 80, 22, col, 8);
    drawCircle(ctx, 410, 250, 16, col.target, null);
    drawCircle(ctx, 410, 250, 8, col.target, col.bg, 2);
    drawMallet(ctx, 410, 410, 26, 0, col);
  }
};
