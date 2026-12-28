/**
 * Gra 21: Zbuduj Most (Wyspa 4: Fuzja Obuoczna i Logika)
 * Krok 5.9 | Prosta, czysta plansza dichoptyczna | 10 Poziomów (60 s!)
 *
 * Fuzja Obuoczna:
 * - Lewa półka startowa jest neutralną kotwicą obuoczną
 * - Prawa krawędź przepaści (cel!) jest w kanale Oka Prawego (Czerwony)
 * - Rosnący most i rdzeń postaci są w kanale Oka Lewego (Zielony)
 * - Precyzyjne trafienie w środek prawej krawędzi daje bonus Fuzji (+3 pkt)!
 */

import { clamp } from '../core/storage.js';
import {
  CW,
  CH,
  getLevelProfile,
  drawRoundedRect,
  drawCircle,
  drawFusionTarget,
  drawObstacleBlock
} from '../core/optics.js';

const GROUND_Y = 368;
const GROUND_H = CH - GROUND_Y - 12;
const LEFT_EDGE_X = 188;
const LEFT_CLIFF_X = 48;
const BRIDGE_THICK = 10;
const HERO_R = 16;
const MAX_BRIDGE = 540;

let phase = 'ready';     // 'ready' | 'growing' | 'falling' | 'walking' | 'falling_hero' | 'next'
let bridgeLen = 0;
let bridgeAngle = 0;     // 0 = pionowo w górę, Math.PI/2 = poziomo w prawo
let growSpeed = 205;
let growStartAt = 0;
let heroX = LEFT_EDGE_X - 24;
let heroY = GROUND_Y - HERO_R;
let heroTargetX = LEFT_EDGE_X - 24;
let lastOutcome = 'ok';  // 'ok' | 'bonus' | 'miss'
let nextTimer = 0;
let targetCliff = { x: 420, w: 120 };
let bonusStarX = 480;
let holdSeen = false;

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

  phase = 'ready';
  bridgeLen = 0;
  bridgeAngle = 0;
  heroX = LEFT_EDGE_X - 24;
  heroY = GROUND_Y - HERO_R;
  heroTargetX = heroX;
  lastOutcome = 'ok';
  nextTimer = 0;
  holdSeen = false;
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
  } finally {
    ctx.restore();
  }
}

function drawHero(ctx, x, y, col) {
  // Neutralny pierścień (kotwica fuzji obuocznej) + zielony rdzeń Oka Lewego
  drawCircle(ctx, x, y, HERO_R, col.bg, col.anchorStrong, 3);
  drawCircle(ctx, x, y, HERO_R * 0.64, col.target, null);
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
    buildGap(api);
  },

  onRoundStart() {
    phase = 'ready';
    holdSeen = false;
  },

  onPointerDown(_x, _y, now) {
    if (phase === 'ready') {
      phase = 'growing';
      growStartAt = now;
      holdSeen = true;
    }
  },

  update(dt, now, api) {
    const holding = isHoldActive(api);

    if (phase === 'ready') {
      if (holding) {
        phase = 'growing';
        growStartAt = now;
        holdSeen = true;
      }
      return;
    }

    if (phase === 'growing') {
      bridgeLen = Math.min(MAX_BRIDGE, bridgeLen + growSpeed * dt);
      if (!holding && holdSeen) {
        phase = 'falling';
      } else if (holding) {
        holdSeen = true;
      } else if (!holding) {
        phase = 'falling';
      }
      return;
    }

    if (phase === 'falling') {
      bridgeAngle = Math.min(Math.PI / 2, bridgeAngle + dt * 5.8);
      if (bridgeAngle >= Math.PI / 2) {
        const tipX = LEFT_EDGE_X + bridgeLen;
        const hitStart = targetCliff.x - 5;
        const hitEnd = targetCliff.x + targetCliff.w + 5;
        const sweetDist = Math.abs(tipX - bonusStarX);

        if (tipX >= hitStart && tipX <= hitEnd) {
          lastOutcome = sweetDist <= Math.max(18, targetCliff.w * 0.24) ? 'bonus' : 'ok';
          heroTargetX = Math.min(targetCliff.x + targetCliff.w - 22, tipX);
          phase = 'walking';
        } else {
          lastOutcome = 'miss';
          heroTargetX = tipX;
          phase = 'walking';
        }
      }
      return;
    }

    if (phase === 'walking') {
      heroX = Math.min(heroTargetX, heroX + 360 * dt);
      if (heroX >= heroTargetX) {
        if (lastOutcome === 'miss') {
          api.miss({ x: targetCliff.x, isCrowded: true });
          api.flash('col');
          phase = 'falling_hero';
          nextTimer = 0.42;
        } else {
          const isBonus = lastOutcome === 'bonus';
          const rtMs = growStartAt > 0 ? Math.round(now - growStartAt) : null;
          api.hit({
            points: isBonus ? 3 : 1,
            x: bonusStarX,
            rtMs,
            isFusion: isBonus,
            isCrowded: true
          });
          api.flash(isBonus ? 'fusion' : 'hit');
          phase = 'next';
          nextTimer = 0.36;
        }
      }
      return;
    }

    if (phase === 'falling_hero') {
      heroY += 460 * dt;
      nextTimer -= dt;
      if (nextTimer <= 0) buildGap(api);
      return;
    }

    if (phase === 'next') {
      nextTimer -= dt;
      if (nextTimer <= 0) buildGap(api);
    }
  },

  draw(ctx, col) {
    // Subtelna neutralna linia horyzontu jako kotwica fuzji obuocznej
    ctx.save();
    try {
      ctx.strokeStyle = col.anchorSoft;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([8, 12]);
      ctx.beginPath();
      ctx.moveTo(20, GROUND_Y);
      ctx.lineTo(CW - 20, GROUND_Y);
      ctx.stroke();
    } finally {
      ctx.restore();
    }

    // Lewa półka startowa (neutralna kotwica fuzji)
    drawRoundedRect(ctx, LEFT_CLIFF_X, GROUND_Y, LEFT_EDGE_X - LEFT_CLIFF_X, GROUND_H, 6, col.bg, col.anchorStrong, 3);

    // Prawa krawędź przepaści w kanale Oka Prawego (Czerwony)
    drawObstacleBlock(ctx, targetCliff.x, GROUND_Y, targetCliff.w, GROUND_H, col, 6);

    // Cel Fuzji (+3) na środku prawej krawędzi
    if (phase === 'ready' || phase === 'growing' || phase === 'falling' || phase === 'walking') {
      drawFusionTarget(ctx, bonusStarX, GROUND_Y - 14, 15, col, 'star');
    }

    drawBridge(ctx, col);
    drawHero(ctx, heroX, heroY, col);
  },

  drawCountdown(ctx, col) {
    drawRoundedRect(ctx, LEFT_CLIFF_X, GROUND_Y, LEFT_EDGE_X - LEFT_CLIFF_X, GROUND_H, 6, col.bg, col.anchorStrong, 3);
    drawObstacleBlock(ctx, targetCliff.x, GROUND_Y, targetCliff.w, GROUND_H, col, 6);
    drawHero(ctx, heroX, heroY, col);
  },

  drawPreview(ctx, col) {
    drawRoundedRect(ctx, LEFT_CLIFF_X, GROUND_Y, LEFT_EDGE_X - LEFT_CLIFF_X, GROUND_H, 6, col.bg, col.anchorStrong, 3);
    drawObstacleBlock(ctx, 450, GROUND_Y, 120, GROUND_H, col, 6);
    drawFusionTarget(ctx, 510, GROUND_Y - 14, 15, col, 'star');
    ctx.fillStyle = col.target;
    ctx.fillRect(LEFT_EDGE_X, GROUND_Y - 8, 290, 10);
    drawHero(ctx, LEFT_EDGE_X - 24, GROUND_Y - HERO_R, col);
  }
};
