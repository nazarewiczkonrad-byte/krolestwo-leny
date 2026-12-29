/**
 * Gra 04: Skoczek Platformowy (Wyspa 1: Śledzenie i Refleks)
 * Krok 13.6 (v7.2) | Skoczek z uszkami i squash & stretch, ślad skoku, platformy-chmurki, mikro-pop
 *
 * Oko Lewe (Zielony): rdzeń skoczka, ślad skoku, część platform, gwiazdki (+1)
 * Oko Prawe (Czerwony): część platform oraz czerwone kolce na torze (do przeskoczenia!)
 * Fuzja Obuoczna: Gwiazdy Fuzji (+3), neutralna ramka skoczka i linia podłogi
 */

import { clamp } from '../core/storage.js';
import {
  CW,
  CH,
  getTargetRadius,
  getLevelProfile,
  drawRoundedRect,
  drawCircle,
  drawStar,
  drawFusionTarget,
  drawTriangle,
  drawChannelTrail,
  spawnPopBurst,
  updateDrawPopBursts
} from '../core/optics.js';

const PLAYER_X = 158;
const PLAYER_R = 17;
const FLOOR_Y = CH - 52;
const GRAVITY = 1320;
const JUMP_VEL = -545;

let py = FLOOR_Y - PLAYER_R;
let vy = 0;
let jumpsLeft = 2;
let prevJumpPressed = false;
let invulnUntil = 0;
let squash = 0;
let trail = [];

let platforms = [];
let stars = [];
let spikes = [];
let pops = [];
let spawnTimer = 0;
let segIndex = 0;
let lastCol = null;
let lastDt = 0.016;

function triggerJump() {
  if (jumpsLeft > 0) {
    vy = JUMP_VEL;
    jumpsLeft -= 1;
    squash = -0.22; // rozciągnięcie przy wyskoku
  }
}

function spawnSegment(api) {
  const lvl = api.level;
  const prof = getLevelProfile(lvl);
  const speed = (195 + lvl * 18) * prof.speedMult * 0.9;
  const starR = getTargetRadius(lvl, api.sizeMult);
  segIndex += 1;

  const tiers = [FLOOR_Y - 96, FLOOR_Y - 178, FLOOR_Y - 135];
  const platY = tiers[segIndex % tiers.length];
  const platW = Math.round(clamp(165 - lvl * 5, 112, 175, 140));
  const channel = segIndex % 3 === 0 ? 'fusion' : (segIndex % 2 === 0 ? 'right' : 'left');
  const startX = CW + 26;

  platforms.push({ x: startX, y: platY, w: platW, h: 16, vx: speed, channel });

  const isFusion = Math.random() < prof.fusionChance;
  const r = isFusion ? Math.max(starR, Math.round(23 * clamp(api.sizeMult, 0.85, 1.45, 1))) : starR;
  stars.push({
    x: startX + platW * 0.52, y: platY - r - 18, r, vx: speed, rot: 0,
    isFusion, nearObstacle: channel === 'right', enterZoneAt: null
  });

  const spikeChance = clamp(0.32 + lvl * 0.055, 0.32, 0.82, 0.5);
  if (Math.random() < spikeChance) {
    const onFloor = segIndex % 2 === 1;
    spikes.push({
      x: onFloor ? (startX + platW * 0.5) : (startX + platW + 64),
      y: FLOOR_Y - 15, r: 17, vx: speed, hitLogged: false
    });
  }
}

function drawJumperHero(ctx, x, y, col, sq) {
  const sx = 1 + sq * 0.55;
  const sy = 1 - sq * 0.55;
  ctx.save();
  try {
    ctx.translate(x, y);
    ctx.scale(sx, sy);
    // Uszka skoczka w kanale Oka Lewego + neutralna ramka
    ctx.fillStyle = col.target; ctx.strokeStyle = col.anchorStrong; ctx.lineWidth = 2.5;
    [-6, 6].forEach((ex) => {
      ctx.beginPath(); ctx.ellipse(ex, -PLAYER_R - 4, 4.2, 8.5, ex < 0 ? -0.2 : 0.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    });
    drawCircle(ctx, 0, 0, PLAYER_R, col.bg, col.anchorStrong, 3);
    drawCircle(ctx, 0, 0, PLAYER_R * 0.68, col.target, null);
    drawCircle(ctx, 4, -3, 2.2, col.bg, null);
    drawCircle(ctx, -3, -3, 2.2, col.bg, null);
  } finally { ctx.restore(); }
}

function drawCloudPlatform(ctx, p, col) {
  if (p.channel === 'fusion') {
    drawRoundedRect(ctx, p.x, p.y, p.w, p.h, 8, col.bg, col.obstacle, 3);
    drawRoundedRect(ctx, p.x + 6, p.y + 4, p.w - 12, p.h - 8, 4, col.target, null);
    return;
  }
  const fill = p.channel === 'left' ? col.target : col.obstacle;
  drawRoundedRect(ctx, p.x, p.y, p.w, p.h, 8, fill, null);
  if (p.w >= 48) {
    ctx.save();
    ctx.strokeStyle = col.bg; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(p.x + 14, p.y + p.h / 2); ctx.lineTo(p.x + p.w - 14, p.y + p.h / 2); ctx.stroke();
    ctx.restore();
  }
}

export default {
  id: 'jumper',
  island: 1,
  paceGroup: 'reflex',
  name: 'Skoczek Platformowy',
  tag: 'Śledzenie • Skoki',
  icon: '🦘',
  desc: 'Wskakuj na platformy widoczne raz dla Oka Lewego, raz dla Prawego i zbieraj gwiazdki!',
  controls: 'tap',

  init() {
    py = FLOOR_Y - PLAYER_R; vy = 0; jumpsLeft = 2; prevJumpPressed = false; invulnUntil = 0;
    squash = 0; trail = []; platforms = []; stars = []; spikes = []; pops = [];
    spawnTimer = 0.2; segIndex = 0; lastCol = null; lastDt = 0.016;
  },

  onRoundStart(now, api) {
    spawnSegment(api);
    spawnTimer = 1.25;
  },

  onPointerDown() {
    triggerJump();
  },

  update(dt, now, api) {
    lastDt = dt;
    squash += (0 - squash) * Math.min(1, dt * 11);

    const jumpPressed = Boolean(api.input.k.space || api.input.k.up);
    if (jumpPressed && !prevJumpPressed) triggerJump();
    prevJumpPressed = jumpPressed;

    const prevBottom = py + PLAYER_R;
    vy += GRAVITY * dt;
    py += vy * dt;

    if (py < 36 + PLAYER_R) { py = 36 + PLAYER_R; vy = Math.max(0, vy); }

    if (vy >= 0) {
      const curBottom = py + PLAYER_R;
      for (let i = 0; i < platforms.length; i += 1) {
        const p = platforms[i];
        if (PLAYER_X + PLAYER_R * 0.65 >= p.x && PLAYER_X - PLAYER_R * 0.65 <= p.x + p.w) {
          if (prevBottom <= p.y + 8 && curBottom >= p.y) {
            if (vy > 180) squash = 0.24;
            py = p.y - PLAYER_R; vy = 0; jumpsLeft = 2; break;
          }
        }
      }
    }

    if (py + PLAYER_R >= FLOOR_Y) {
      if (vy > 180) squash = 0.24;
      py = FLOOR_Y - PLAYER_R; vy = 0; jumpsLeft = 2;
    }

    for (let i = 0; i < trail.length; i += 1) trail[i].x -= 180 * dt;
    trail.push({ x: PLAYER_X - 6, y: py });
    if (trail.length > 4) trail.shift();

    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      spawnSegment(api);
      const prof = getLevelProfile(api.level);
      spawnTimer = clamp(1.68 / prof.densityMult, 0.92, 1.85, 1.3);
    }

    for (let i = platforms.length - 1; i >= 0; i -= 1) {
      platforms[i].x -= platforms[i].vx * dt;
      if (platforms[i].x + platforms[i].w < -20) platforms.splice(i, 1);
    }

    for (let i = stars.length - 1; i >= 0; i -= 1) {
      const s = stars[i];
      s.x -= s.vx * dt; s.rot += 1.8 * dt;
      if (s.enterZoneAt === null && s.x <= CW * 0.56) s.enterZoneAt = now;

      if (Math.hypot(s.x - PLAYER_X, s.y - py) <= s.r + PLAYER_R + 8) {
        const rtMs = s.enterZoneAt !== null ? Math.round(now - s.enterZoneAt) : null;
        api.hit({ points: s.isFusion ? 3 : 1, x: s.x, rtMs, isFusion: s.isFusion, isCrowded: s.nearObstacle });
        api.flash(s.isFusion ? 'fusion' : 'hit');
        if (lastCol) spawnPopBurst(pops, s.x, s.y, lastCol.target, s.isFusion ? 5 : 4);
        stars.splice(i, 1); continue;
      }
      if (s.x + s.r < 24) { api.miss({ x: s.x, isFusion: s.isFusion, isCrowded: s.nearObstacle }); stars.splice(i, 1); }
    }

    for (let i = spikes.length - 1; i >= 0; i -= 1) {
      const sp = spikes[i];
      sp.x -= sp.vx * dt;
      if (!sp.hitLogged && now >= invulnUntil && Math.hypot(sp.x - PLAYER_X, sp.y - py) <= sp.r + PLAYER_R - 5) {
        sp.hitLogged = true; invulnUntil = now + 850;
        api.col({ x: PLAYER_X }); api.flash('col');
        if (lastCol) spawnPopBurst(pops, sp.x, sp.y, lastCol.obstacle, 4);
      }
      if (sp.x + sp.r < -20) spikes.splice(i, 1);
    }
  },

  draw(ctx, col, api) {
    lastCol = col;
    ctx.save();
    try {
      ctx.strokeStyle = col.anchorStrong; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(16, FLOOR_Y); ctx.lineTo(CW - 16, FLOOR_Y); ctx.stroke();
    } finally { ctx.restore(); }

    for (let i = 0; i < platforms.length; i += 1) drawCloudPlatform(ctx, platforms[i], col);
    for (let i = 0; i < spikes.length; i += 1) drawTriangle(ctx, spikes[i].x, spikes[i].y, spikes[i].r, col.obstacle, null);

    const pulse = 1 + Math.sin((api?.now || 0) * 0.008) * 0.05;
    for (let i = 0; i < stars.length; i += 1) {
      const s = stars[i];
      if (s.isFusion) drawFusionTarget(ctx, s.x, s.y, s.r * pulse, col, 'star');
      else drawStar(ctx, s.x, s.y, s.r, col.target, null, 5, 2, s.rot);
    }

    drawChannelTrail(ctx, trail, 8, col.target, 0.25);
    updateDrawPopBursts(ctx, pops, lastDt);
    drawJumperHero(ctx, PLAYER_X, py, col, squash);
  },

  drawCountdown(ctx, col) {
    ctx.save();
    try { ctx.strokeStyle = col.anchorStrong; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(16, FLOOR_Y); ctx.lineTo(CW - 16, FLOOR_Y); ctx.stroke(); }
    finally { ctx.restore(); }
    drawJumperHero(ctx, PLAYER_X, py, col, 0);
  },

  drawPreview(ctx, col, level) {
    const r = getTargetRadius(level, 1);
    drawCloudPlatform(ctx, { x: 250, y: 310, w: 140, h: 16, channel: 'right' }, col);
    drawCloudPlatform(ctx, { x: 460, y: 230, w: 140, h: 16, channel: 'left' }, col);
    drawStar(ctx, 530, 185, r, col.target, null);
    drawJumperHero(ctx, 160, 380, col, 0);
  }
};
