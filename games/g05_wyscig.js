/**
 * Gra 05: Wyścig po 3 Torach (Wyspa 1: Śledzenie i Refleks)
 * Krok 13.6 (v7.2) | Bolid rakietowy z przechyłem, płomykiem, szlifowanymi kryształami i mikro-pop
 *
 * Oko Lewe (Zielony): nadwozie i płomień bolidu, gwiazdki (+1) i kryształy (+2) na pasach
 * Oko Prawe (Czerwony): blokady drogowe (do ominięcia!)
 * Fuzja Obuoczna: Gwiazdy Fuzji (+3) + neutralne linie 3 torów i obrys z kołami
 */

import { clamp } from '../core/storage.js';
import {
  CW,
  CH,
  getTargetRadius,
  getLevelProfile,
  drawRoundedRect,
  drawStar,
  drawFacetedCrystal,
  drawFusionTarget,
  drawStripedObstacle,
  spawnPopBurst,
  updateDrawPopBursts
} from '../core/optics.js';

const ROAD_LEFT = 140;
const ROAD_RIGHT = 680;
const LANE_W = (ROAD_RIGHT - ROAD_LEFT) / 3;
const LANE_X = [ROAD_LEFT + LANE_W * 0.5, ROAD_LEFT + LANE_W * 1.5, ROAD_LEFT + LANE_W * 2.5];
const CAR_Y = CH - 78;
const CAR_W = 54;
const CAR_H = 74;

let lane = 1;
let carX = LANE_X[1];
let carTilt = 0;
let prevLeft = false;
let prevRight = false;
let dashOffset = 0;
let items = [];
let pops = [];
let spawnTimer = 0;
let invulnUntil = 0;
let lastCol = null;
let lastDt = 0.016;

function laneFromX(px) {
  if (px < ROAD_LEFT + LANE_W) return 0;
  if (px > ROAD_LEFT + LANE_W * 2) return 2;
  return 1;
}

function drawRaceCar(ctx, x, y, col, tilt = 0, nowMs = 0) {
  ctx.save();
  try {
    ctx.translate(x, y);
    ctx.rotate(clamp(tilt, -0.24, 0.24, 0));

    // Płomień wydechu w kanale Oka Lewego
    const flame = 12 + Math.sin(nowMs * 0.025) * 4;
    ctx.fillStyle = col.target;
    ctx.beginPath(); ctx.moveTo(-10, CAR_H / 2); ctx.lineTo(0, CAR_H / 2 + flame); ctx.lineTo(10, CAR_H / 2); ctx.closePath(); ctx.fill();

    // Neutralne koła (kotwica fuzji)
    ctx.fillStyle = col.anchorStrong;
    [[-CAR_W / 2 - 4, -22], [CAR_W / 2 - 3, -22], [-CAR_W / 2 - 4, 10], [CAR_W / 2 - 3, 10]].forEach(([wx, wy]) => {
      ctx.fillRect(wx, wy, 7, 16);
    });

    // Neutralny obrys bolidu + zielone nadwozie Oka Lewego
    drawRoundedRect(ctx, -CAR_W / 2, -CAR_H / 2, CAR_W, CAR_H, 13, col.bg, col.anchorStrong, 3);
    drawRoundedRect(ctx, -CAR_W / 2 + 7, -CAR_H / 2 + 8, CAR_W - 14, CAR_H - 16, 8, col.target, null);
    drawRoundedRect(ctx, -13, -15, 26, 14, 4, col.anchorStrong, null);
    // Tylny spoiler w kanale L
    drawRoundedRect(ctx, -CAR_W / 2 + 2, CAR_H / 2 - 8, CAR_W - 4, 6, 3, col.target, col.anchorStrong, 1.5);
  } finally { ctx.restore(); }
}

function spawnRow(api) {
  const lvl = api.level;
  const prof = getLevelProfile(lvl);
  const speed = (185 + lvl * 20) * prof.speedMult * 0.88;
  const r = getTargetRadius(lvl, api.sizeMult);

  const targetLane = Math.floor(Math.random() * 3);
  const otherLanes = [0, 1, 2].filter((l) => l !== targetLane);

  const roll = Math.random();
  const isFusion = roll < prof.fusionChance;
  const isBonus = !isFusion && lvl >= 3 && roll < prof.fusionChance + 0.2;

  items.push({
    kind: isFusion ? 'fusion' : (isBonus ? 'mini' : 'star'),
    points: isFusion ? 3 : (isBonus ? 2 : 1),
    lane: targetLane, x: LANE_X[targetLane], y: -40, rot: 0,
    r: isFusion ? Math.max(r, Math.round(24 * clamp(api.sizeMult, 0.85, 1.4, 1))) : r,
    vy: speed, enterZoneAt: null
  });

  const twoBlocks = lvl >= 5 && Math.random() < clamp(0.28 + (lvl - 5) * 0.11, 0.25, 0.72, 0.4);
  const blockLanes = twoBlocks ? otherLanes : [otherLanes[Math.floor(Math.random() * otherLanes.length)]];

  for (const bl of blockLanes) {
    items.push({
      kind: 'obstacle', lane: bl, x: LANE_X[bl], y: -44,
      w: Math.round(clamp(96 * clamp(api.sizeMult, 0.85, 1.2, 1), 78, 118, 96)),
      h: 34, vy: speed, hitLogged: false
    });
  }
}

export default {
  id: 'racer',
  island: 1,
  paceGroup: 'reflex',
  name: 'Wyścig po 3 Torach',
  tag: 'Refleks • 3 Tory',
  icon: '🏎️',
  desc: 'Zmieniaj tory, zbierając zielone cele (+1/+2) i Gwiazdy Fuzji (+3), omijając czerwone blokady!',
  controls: 'x',

  init() {
    lane = 1; carX = LANE_X[1]; carTilt = 0; prevLeft = false; prevRight = false;
    dashOffset = 0; items = []; pops = []; spawnTimer = 0.25; invulnUntil = 0;
    lastCol = null; lastDt = 0.016;
  },

  onRoundStart(now, api) {
    spawnRow(api);
    spawnTimer = Math.max(0.85, 1.48 - api.level * 0.06);
  },

  onPointerDown(x) {
    lane = laneFromX(x);
  },

  update(dt, now, api) {
    lastDt = dt;
    const kLeft = Boolean(api.input.k.left);
    const kRight = Boolean(api.input.k.right);
    if (kLeft && !prevLeft) lane = Math.max(0, lane - 1);
    if (kRight && !prevRight) lane = Math.min(2, lane + 1);
    prevLeft = kLeft; prevRight = kRight;

    if (api.input.mode === 'mouse' || api.input.mode === 'touch') lane = laneFromX(api.input.px);

    const targetX = LANE_X[lane];
    const prevX = carX;
    carX += (targetX - carX) * Math.min(1, dt * 18);
    carTilt = clamp((carX - prevX) / Math.max(0.01, dt) * 0.00035, -0.2, 0.2, 0);

    const prof = getLevelProfile(api.level);
    const roadSpeed = (185 + api.level * 20) * prof.speedMult * 0.88;
    dashOffset = (dashOffset + roadSpeed * dt) % 52;

    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      spawnRow(api);
      spawnTimer = clamp(1.48 / prof.densityMult, 0.72, 1.55, 1.1);
    }

    for (let i = items.length - 1; i >= 0; i -= 1) {
      const it = items[i];
      it.y += it.vy * dt;
      if (it.rot !== undefined) it.rot += 1.6 * dt;

      if (it.kind !== 'obstacle' && it.enterZoneAt === null && it.y >= CH * 0.45) it.enterZoneAt = now;

      if (it.kind === 'obstacle') {
        const hitX = Math.abs(it.x - carX) < (CAR_W * 0.42 + it.w * 0.44);
        const hitY = Math.abs(it.y - CAR_Y) < (CAR_H * 0.42 + it.h * 0.42);
        if (hitX && hitY && !it.hitLogged && now >= invulnUntil) {
          it.hitLogged = true; invulnUntil = now + 750;
          api.col({ x: it.x }); api.flash('col');
          if (lastCol) spawnPopBurst(pops, it.x, it.y, lastCol.obstacle, 4);
          items.splice(i, 1); continue;
        }
        if (it.y - it.h > CH + 12) items.splice(i, 1);
        continue;
      }

      const isCrowded = items.some((o) => o.kind === 'obstacle' && Math.abs(o.y - it.y) < 85);
      const catchX = Math.abs(it.x - carX) < (CAR_W * 0.52 + it.r * 0.82);
      const catchY = Math.abs(it.y - CAR_Y) < (CAR_H * 0.52 + it.r * 0.82);

      if (catchX && catchY) {
        const rtMs = it.enterZoneAt !== null ? Math.round(now - it.enterZoneAt) : null;
        api.hit({ points: it.points, x: it.x, rtMs, isFusion: it.kind === 'fusion', isCrowded });
        api.flash(it.kind === 'fusion' ? 'fusion' : 'hit');
        if (lastCol) spawnPopBurst(pops, it.x, it.y, lastCol.target, it.kind === 'fusion' ? 5 : 4);
        items.splice(i, 1); continue;
      }

      if (it.y - it.r > CH - 8) {
        api.miss({ x: it.x, isFusion: it.kind === 'fusion', isCrowded });
        items.splice(i, 1);
      }
    }
  },

  draw(ctx, col, api) {
    lastCol = col;
    ctx.save();
    try {
      ctx.strokeStyle = col.anchorStrong; ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(ROAD_LEFT, 24); ctx.lineTo(ROAD_LEFT, CH - 18);
      ctx.moveTo(ROAD_RIGHT, 24); ctx.lineTo(ROAD_RIGHT, CH - 18);
      ctx.stroke();

      ctx.strokeStyle = col.anchorSoft; ctx.lineWidth = 2;
      ctx.setLineDash([24, 28]); ctx.lineDashOffset = -dashOffset;
      ctx.beginPath();
      ctx.moveTo(ROAD_LEFT + LANE_W, 24); ctx.lineTo(ROAD_LEFT + LANE_W, CH - 18);
      ctx.moveTo(ROAD_LEFT + LANE_W * 2, 24); ctx.lineTo(ROAD_LEFT + LANE_W * 2, CH - 18);
      ctx.stroke();
    } finally { ctx.restore(); }

    const pulse = 1 + Math.sin((api?.now || 0) * 0.008) * 0.05;
    for (let i = 0; i < items.length; i += 1) {
      const it = items[i];
      if (it.kind === 'obstacle') drawStripedObstacle(ctx, it.x - it.w / 2, it.y - it.h / 2, it.w, it.h, col, 7);
      else if (it.kind === 'fusion') drawFusionTarget(ctx, it.x, it.y, it.r * pulse, col, 'star');
      else if (it.kind === 'mini') drawFacetedCrystal(ctx, it.x, it.y, it.r, col.target, col.bg);
      else drawStar(ctx, it.x, it.y, it.r, col.target, null, 5, 2, it.rot);
    }

    updateDrawPopBursts(ctx, pops, lastDt);
    drawRaceCar(ctx, carX, CAR_Y, col, carTilt, api?.now || 0);
  },

  drawCountdown(ctx, col) {
    ctx.save();
    try {
      ctx.strokeStyle = col.anchorStrong; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(ROAD_LEFT, 24); ctx.lineTo(ROAD_LEFT, CH - 18); ctx.moveTo(ROAD_RIGHT, 24); ctx.lineTo(ROAD_RIGHT, CH - 18); ctx.stroke();
    } finally { ctx.restore(); }
    drawRaceCar(ctx, LANE_X[1], CAR_Y, col, 0, 0);
  },

  drawPreview(ctx, col, level) {
    const r = getTargetRadius(level, 1);
    drawStar(ctx, LANE_X[0], 170, r, col.target, null);
    drawStripedObstacle(ctx, LANE_X[2] - 46, 155, 92, 32, col, 7);
    drawRaceCar(ctx, LANE_X[1], CAR_Y, col, 0, 0);
  }
};
