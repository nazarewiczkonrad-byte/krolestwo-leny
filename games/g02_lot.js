/**
 * Gra 02: Gwiezdny Lot (Wyspa 1: Śledzenie i Refleks)
 * Krok 11.3 (v7.0) | Rakieta z animowanym płomieniem i śladem ruchu w jednym kanale + bramy wektorowe
 *
 * Oko Lewe (Zielony): dziób i płomień rakiety, ślad lotu, gwiazdki (+1), pierścień Tarczy
 * Oko Prawe (Czerwony): pionowe bramy z luką do przelotu (omijać ściany!)
 * Fuzja Obuoczna: Gwiazdy Fuzji (+3 + Tarcza ochronna 4 s) oraz neutralny kadłub rakiety
 */

import { clamp } from '../core/storage.js';
import {
  CW,
  CH,
  getTargetRadius,
  getLevelProfile,
  drawStar,
  drawRocket,
  drawFusionTarget,
  drawStripedObstacle,
  drawChannelTrail,
  spawnPopBurst,
  updateDrawPopBursts
} from '../core/optics.js';

const SHIP_X = 116;
const TOP_BOUND = 46;
const BOT_BOUND = CH - 38;
const SHIELD_DURATION_MS = 4000;

let shipY = CH / 2;
let prevShipY = CH / 2;
let shipTilt = 0;
let shipTrail = [];
let gates = [];
let stars = [];
let pops = [];
let spawnTimer = 0;
let shieldUntilEff = 0;
let invulnUntilEff = 0;
let gateCount = 0;
let lastCol = null;

function spawnGateAndStar(api) {
  const lvl = api.level;
  const prof = getLevelProfile(lvl);
  const r = getTargetRadius(lvl, api.sizeMult);
  gateCount += 1;

  const gapH = Math.round(clamp((210 - (lvl - 1) * 9) * clamp(api.sizeMult, 0.9, 1.2, 1), 124, 230, 165));
  const minCenter = TOP_BOUND + gapH / 2 + 24;
  const maxCenter = BOT_BOUND - gapH / 2 - 24;
  const gapY = minCenter + Math.random() * Math.max(10, maxCenter - minCenter);

  const gateW = Math.round(clamp(32 + (lvl >= 6 ? 4 : 0), 30, 42, 34));
  const speed = (170 + lvl * 16) * prof.speedMult * 0.88;
  const moveAmp = lvl >= 7 ? (22 + (lvl - 6) * 8) : 0;

  gates.push({
    x: CW + gateW + 10, w: gateW, gapY, baseGapY: gapY, gapH, vx: speed,
    moveAmp, moveFreq: 1.4 + Math.random() * 0.7, movePhase: Math.random() * Math.PI * 2, hitLogged: false
  });

  const isFusion = Math.random() < prof.fusionChance;
  const starOffsetX = (gateCount % 2 === 0) ? 0 : 95;
  const starY = starOffsetX === 0
    ? gapY
    : clamp(gapY + (Math.random() - 0.5) * 140, TOP_BOUND + r + 16, BOT_BOUND - r - 16, gapY);

  stars.push({
    x: CW + gateW + 10 + starOffsetX, y: starY,
    r: isFusion ? Math.max(r, Math.round(24 * clamp(api.sizeMult, 0.85, 1.45, 1))) : r,
    vx: speed, isFusion, inGate: starOffsetX === 0, rot: 0, enterZoneAt: null
  });
}

export default {
  id: 'starflight',
  island: 1,
  paceGroup: 'reflex',
  name: 'Gwiezdny Lot',
  tag: 'Śledzenie • Pion',
  icon: '🚀',
  desc: 'Przelatuj przez czerwone bramy, zbieraj zielone gwiazdki i zdobywaj Tarczę Fuzji na 4 s!',
  controls: 'y',

  init() {
    shipY = CH / 2;
    prevShipY = CH / 2;
    shipTilt = 0;
    shipTrail = [];
    gates = [];
    stars = [];
    pops = [];
    spawnTimer = 0.2;
    shieldUntilEff = 0;
    invulnUntilEff = 0;
    gateCount = 0;
    lastCol = null;
  },

  onRoundStart(now, api) {
    spawnGateAndStar(api);
    spawnTimer = Math.max(1.15, 2.05 - api.level * 0.085);
  },

  update(dt, now, api) {
    prevShipY = shipY;
    const kbSpeed = 460;
    if (api.input.k.up) shipY -= kbSpeed * dt;
    else if (api.input.k.down) shipY += kbSpeed * dt;
    else if (api.input.mode === 'mouse' || api.input.mode === 'touch') shipY = api.input.py;
    shipY = clamp(shipY, TOP_BOUND + 18, BOT_BOUND - 18, CH / 2);

    const vy = (shipY - prevShipY) / Math.max(0.01, dt);
    const targetTilt = clamp(vy * 0.0008, -0.26, 0.26, 0);
    shipTilt += (targetTilt - shipTilt) * Math.min(1, dt * 12);

    // Przesuwanie lekkiego śladu lotu w kanale Oka Lewego
    for (let i = 0; i < shipTrail.length; i += 1) shipTrail[i].x -= 170 * dt;
    shipTrail.push({ x: SHIP_X - 20, y: shipY });
    if (shipTrail.length > 5) shipTrail.shift();

    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      spawnGateAndStar(api);
      const prof = getLevelProfile(api.level);
      const gapSec = 2.15 / prof.densityMult;
      spawnTimer = clamp(gapSec, 1.05, 2.25, 1.6);
    }

    const shieldActive = now < shieldUntilEff;

    for (let i = gates.length - 1; i >= 0; i -= 1) {
      const g = gates[i];
      g.x -= g.vx * dt;

      if (g.moveAmp > 0) {
        g.movePhase += g.moveFreq * dt;
        const minC = TOP_BOUND + g.gapH / 2 + 18;
        const maxC = BOT_BOUND - g.gapH / 2 - 18;
        g.gapY = clamp(g.baseGapY + Math.sin(g.movePhase) * g.moveAmp, minC, maxC, g.baseGapY);
      }

      const overlapX = (SHIP_X + 18 > g.x - g.w / 2) && (SHIP_X - 14 < g.x + g.w / 2);
      if (overlapX && !g.hitLogged && !shieldActive && now >= invulnUntilEff) {
        const topWallBottom = g.gapY - g.gapH / 2;
        const botWallTop = g.gapY + g.gapH / 2;
        if (shipY - 11 < topWallBottom || shipY + 11 > botWallTop) {
          g.hitLogged = true;
          invulnUntilEff = now + 850;
          api.col({ x: SHIP_X });
          api.flash('col');
          if (lastCol) spawnPopBurst(pops, SHIP_X + 12, shipY, lastCol.obstacle, 4);
        }
      }

      if (g.x + g.w < -20) gates.splice(i, 1);
    }

    for (let i = stars.length - 1; i >= 0; i -= 1) {
      const s = stars[i];
      s.x -= s.vx * dt;
      s.rot += 1.6 * dt;

      if (s.enterZoneAt === null && s.x <= CW * 0.56) s.enterZoneAt = now;

      const dist = Math.hypot(s.x - SHIP_X, s.y - shipY);
      if (dist <= s.r + 22) {
        const rtMs = s.enterZoneAt !== null ? Math.round(now - s.enterZoneAt) : null;
        api.hit({ points: s.isFusion ? 3 : 1, x: s.x, rtMs, isFusion: s.isFusion, isCrowded: s.inGate });
        if (s.isFusion) { shieldUntilEff = now + SHIELD_DURATION_MS; api.flash('fusion'); }
        else api.flash('hit');
        if (lastCol) spawnPopBurst(pops, s.x, s.y, lastCol.target, s.isFusion ? 5 : 4);
        stars.splice(i, 1);
        continue;
      }

      if (s.x + s.r < 24) {
        api.miss({ x: s.x, isFusion: s.isFusion, isCrowded: s.inGate });
        stars.splice(i, 1);
      }
    }
  },

  draw(ctx, col, api) {
    lastCol = col;
    ctx.save();
    try {
      ctx.strokeStyle = col.anchorSoft;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(16, TOP_BOUND); ctx.lineTo(CW - 16, TOP_BOUND);
      ctx.moveTo(16, BOT_BOUND); ctx.lineTo(CW - 16, BOT_BOUND);
      ctx.stroke();
    } finally { ctx.restore(); }

    for (let i = 0; i < gates.length; i += 1) {
      const g = gates[i];
      const left = g.x - g.w / 2;
      const topH = Math.max(0, (g.gapY - g.gapH / 2) - TOP_BOUND);
      const botY = g.gapY + g.gapH / 2;
      const botH = Math.max(0, BOT_BOUND - botY);

      if (topH > 4) {
        drawStripedObstacle(ctx, left, TOP_BOUND + 2, g.w, topH - 2, col, 6);
        drawStripedObstacle(ctx, left - 4, botY - g.gapH - 12, g.w + 8, 12, col, 4);
      }
      if (botH > 4) {
        drawStripedObstacle(ctx, left, botY, g.w, botH - 2, col, 6);
        drawStripedObstacle(ctx, left - 4, botY, g.w + 8, 12, col, 4);
      }
    }

    const pulse = 1 + Math.sin((api?.now || 0) * 0.008) * 0.05;
    for (let i = 0; i < stars.length; i += 1) {
      const s = stars[i];
      if (s.isFusion) drawFusionTarget(ctx, s.x, s.y, s.r * pulse, col, 'star');
      else drawStar(ctx, s.x, s.y, s.r, col.target, null, 5, 2, s.rot);
    }

    drawChannelTrail(ctx, shipTrail, 7, col.target, 0.28);
    updateDrawPopBursts(ctx, pops, 0.016);

    const shieldRatio = shieldUntilEff > api.now
      ? clamp((shieldUntilEff - api.now) / SHIELD_DURATION_MS, 0, 1, 0)
      : 0;
    drawRocket(ctx, SHIP_X, shipY, col, (api?.now || 0) / 1000, shieldRatio, shipTilt);
  },

  drawCountdown(ctx, col, api) {
    drawRocket(ctx, SHIP_X, shipY, col, (api?.now || 0) / 1000, 0, 0);
  },

  drawPreview(ctx, col, level) {
    const r = getTargetRadius(level, 1);
    drawRocket(ctx, 130, CH / 2, col, 0.4, 0.75, 0);
    drawStripedObstacle(ctx, 430, 50, 34, 145, col, 6);
    drawStripedObstacle(ctx, 430, 330, 34, 150, col, 6);
    drawStar(ctx, 447, 260, r, col.target, null, 5, 2, 0.2);
    drawFusionTarget(ctx, 640, 220, Math.max(22, r), col, 'star');
  }
};
