/**
 * Gra 21: Zbuduj Most (Wyspa 4: Fuzja Obuoczna i Logika)
 * Krok 13.10 (v7.2) | Deskowany most z poręczą, skaczący bohater-kotek, prążkowany klif, mikro-pop
 *
 * Fuzja Obuoczna:
 * - Lewa półka startowa jest neutralną kotwicą obuoczną
 * - Prawa krawędź przepaści (cel!) jest w kanale Oka Prawego (Czerwony)
 * - Rosnący most i bohater-kotek są w kanale Oka Lewego (Zielony)
 */

import { clamp } from '../core/storage.js';
import {
  CW,
  CH,
  getLevelProfile,
  drawRoundedRect,
  drawCircle,
  drawFusionTarget,
  drawStripedObstacle,
  spawnPopBurst,
  updateDrawPopBursts
} from '../core/optics.js';

const GROUND_Y = 368;
const GROUND_H = CH - GROUND_Y - 12;
const LEFT_EDGE_X = 188;
const LEFT_CLIFF_X = 48;
const BRIDGE_THICK = 12;
const HERO_R = 16;
const MAX_BRIDGE = 540;

let phase = 'ready';
let bridgeLen = 0;
let bridgeAngle = 0;
let growSpeed = 205;
let growStartAt = 0;
let heroX = LEFT_EDGE_X - 24;
let heroY = GROUND_Y - HERO_R;
let heroTargetX = LEFT_EDGE_X - 24;
let lastOutcome = 'ok';
let nextTimer = 0;
let targetCliff = { x: 420, w: 120 };
let bonusStarX = 480;
let holdSeen = false;
let pops = [];
let lastCol = null;
let lastDt = 0.016;

function buildGap(api) {
  const lvl = api.level;
  const prof = getLevelProfile(lvl);

  const w = Math.round(clamp(136 - (lvl - 1) * 7.2, 66, 140, 108));
  const minGap = 95 + lvl * 4;
  const maxGap = Math.min(CW - LEFT_EDGE_X - w - 58, 255 + lvl * 18);
  const gap = Math.round(minGap + Math.random() * Math.max(40, maxGap - minGap));

  targetCliff = { x: LEFT_EDGE_X + gap, w };
  bonusStarX = targetCliff.x + targetCliff.w / 2;
  growSpeed = Math.round((185 + lvl * 11) * prof.speedMult * 0.9);

  phase = 'ready'; bridgeLen = 0; bridgeAngle = 0;
  heroX = LEFT_EDGE_X - 24; heroY = GROUND_Y - HERO_R; heroTargetX = heroX;
  lastOutcome = 'ok'; nextTimer = 0; holdSeen = false;
}

function isHoldActive(api) {
  return Boolean(api.input.down || api.input.k.space || api.input.k.up);
}

function drawBridge(ctx, col) {
  if (bridgeLen <= 1) return;
  ctx.save();
  try {
    ctx.translate(LEFT_EDGE_X, GROUND_Y);
    ctx.rotate(bridgeAngle);
    ctx.fillStyle = col.target;
    ctx.fillRect(-BRIDGE_THICK / 2, -bridgeLen, BRIDGE_THICK, bridgeLen);
    // Wycięcia desek mostu kolorem tła + neutralna poręcz
    ctx.strokeStyle = col.bg; ctx.lineWidth = 2;
    for (let d = 18; d < bridgeLen - 6; d += 22) {
      ctx.beginPath(); ctx.moveTo(-BRIDGE_THICK / 2, -d); ctx.lineTo(BRIDGE_THICK / 2, -d); ctx.stroke();
    }
    ctx.strokeStyle = col.anchorStrong; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-BRIDGE_THICK / 2 - 2, 0); ctx.lineTo(-BRIDGE_THICK / 2 - 2, -bridgeLen); ctx.stroke();
  } finally { ctx.restore(); }
}

function drawHero(ctx, x, y, col, bounceBob = 0) {
  const hy = y - bounceBob;
  ctx.save();
  try {
    ctx.translate(x, hy);
    // Uszka kotka w kanale L + neutralna ramka
    ctx.fillStyle = col.target; ctx.strokeStyle = col.anchorStrong; ctx.lineWidth = 2.2;
    [-6, 6].forEach((ex) => {
      ctx.beginPath(); ctx.moveTo(ex - 4, -HERO_R + 4); ctx.lineTo(ex, -HERO_R - 7); ctx.lineTo(ex + 4, -HERO_R + 4); ctx.closePath(); ctx.fill(); ctx.stroke();
    });
    drawCircle(ctx, 0, 0, HERO_R, col.bg, col.anchorStrong, 3);
    drawCircle(ctx, 0, 0, HERO_R * 0.66, col.target, null);
    drawCircle(ctx, 4, -2, 2, col.bg, null);
  } finally { ctx.restore(); }
}

export default {
  id: 'bridge',
  island: 4,
  paceGroup: 'tactical',
  name: 'Zbuduj Most',
  tag: 'Fuzja • Ocena',
  icon: '🌉',
  desc: 'Przytrzymaj przycisk lub Spację, aby wydłużyć zielony most dokładnie do czerwonej krawędzi!',
  controls: 'tap',
  defaultDurationSec: 60,

  init(api) {
    pops = []; lastCol = null; lastDt = 0.016;
    buildGap(api);
  },

  onRoundStart() { phase = 'ready'; holdSeen = false; },

  onPointerDown(_x, _y, now) {
    if (phase === 'ready') { phase = 'growing'; growStartAt = now; holdSeen = true; }
  },

  update(dt, now, api) {
    lastDt = dt;
    const holding = isHoldActive(api);

    if (phase === 'ready') {
      if (holding) { phase = 'growing'; growStartAt = now; holdSeen = true; }
      return;
    }

    if (phase === 'growing') {
      bridgeLen = Math.min(MAX_BRIDGE, bridgeLen + growSpeed * dt);
      if (!holding && holdSeen) phase = 'falling';
      else if (holding) holdSeen = true;
      else phase = 'falling';
      return;
    }

    if (phase === 'falling') {
      bridgeAngle = Math.min(Math.PI / 2, bridgeAngle + dt * 5.8);
      if (bridgeAngle >= Math.PI / 2) {
        const tipX = LEFT_EDGE_X + bridgeLen;
        const hitStart = targetCliff.x - 5; const hitEnd = targetCliff.x + targetCliff.w + 5;
        const sweetDist = Math.abs(tipX - bonusStarX);

        if (tipX >= hitStart && tipX <= hitEnd) {
          lastOutcome = sweetDist <= Math.max(18, targetCliff.w * 0.24) ? 'bonus' : 'ok';
          heroTargetX = Math.min(targetCliff.x + targetCliff.w - 22, tipX);
          phase = 'walking';
        } else {
          lastOutcome = 'miss'; heroTargetX = tipX; phase = 'walking';
        }
      }
      return;
    }

    if (phase === 'walking') {
      heroX = Math.min(heroTargetX, heroX + 360 * dt);
      if (heroX >= heroTargetX) {
        if (lastOutcome === 'miss') {
          api.miss({ x: targetCliff.x, isCrowded: true }); api.flash('col');
          phase = 'falling_hero'; nextTimer = 0.42;
        } else {
          const isBonus = lastOutcome === 'bonus';
          const rtMs = growStartAt > 0 ? Math.round(now - growStartAt) : null;
          api.hit({ points: isBonus ? 3 : 1, x: bonusStarX, rtMs, isFusion: isBonus, isCrowded: true });
          api.flash(isBonus ? 'fusion' : 'hit');
          if (lastCol) spawnPopBurst(pops, bonusStarX, GROUND_Y - 14, lastCol.target, isBonus ? 5 : 4);
          phase = 'next'; nextTimer = 0.36;
        }
      }
      return;
    }

    if (phase === 'falling_hero') { heroY += 460 * dt; nextTimer -= dt; if (nextTimer <= 0) buildGap(api); return; }
    if (phase === 'next') { nextTimer -= dt; if (nextTimer <= 0) buildGap(api); }
  },

  draw(ctx, col, api) {
    lastCol = col;
    ctx.save();
    try {
      ctx.strokeStyle = col.anchorSoft; ctx.lineWidth = 1.5; ctx.setLineDash([8, 12]);
      ctx.beginPath(); ctx.moveTo(20, GROUND_Y); ctx.lineTo(CW - 20, GROUND_Y); ctx.stroke();
    } finally { ctx.restore(); }

    drawRoundedRect(ctx, LEFT_CLIFF_X, GROUND_Y, LEFT_EDGE_X - LEFT_CLIFF_X, GROUND_H, 6, col.bg, col.anchorStrong, 3);
    drawStripedObstacle(ctx, targetCliff.x, GROUND_Y, targetCliff.w, GROUND_H, col, 6);

    if (phase === 'ready' || phase === 'growing' || phase === 'falling' || phase === 'walking') {
      const pulse = 1 + Math.sin((api?.now || 0) * 0.008) * 0.05;
      drawFusionTarget(ctx, bonusStarX, GROUND_Y - 14, 15 * pulse, col, 'star');
    }

    drawBridge(ctx, col);
    const bob = phase === 'walking' ? Math.abs(Math.sin(heroX * 0.14)) * 5 : 0;
    drawHero(ctx, heroX, heroY, col, bob);
    updateDrawPopBursts(ctx, pops, lastDt);
  },

  drawCountdown(ctx, col) {
    drawRoundedRect(ctx, LEFT_CLIFF_X, GROUND_Y, LEFT_EDGE_X - LEFT_CLIFF_X, GROUND_H, 6, col.bg, col.anchorStrong, 3);
    drawStripedObstacle(ctx, targetCliff.x, GROUND_Y, targetCliff.w, GROUND_H, col, 6);
    drawHero(ctx, heroX, heroY, col, 0);
  },

  drawPreview(ctx, col) {
    drawRoundedRect(ctx, LEFT_CLIFF_X, GROUND_Y, LEFT_EDGE_X - LEFT_CLIFF_X, GROUND_H, 6, col.bg, col.anchorStrong, 3);
    drawStripedObstacle(ctx, 450, GROUND_Y, 120, GROUND_H, col, 6);
    drawFusionTarget(ctx, 510, GROUND_Y - 14, 15, col, 'star');
    ctx.fillStyle = col.target; ctx.fillRect(LEFT_EDGE_X, GROUND_Y - 8, 290, 12);
    drawHero(ctx, LEFT_EDGE_X - 24, GROUND_Y - HERO_R, col, 0);
  }
};
