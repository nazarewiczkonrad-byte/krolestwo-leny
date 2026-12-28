/**
 * Gra 02: Gwiezdny Lot (Wyspa 1: Śledzenie i Refleks)
 * Krok 1.6 | Prosta, czysta plansza dichoptyczna | 10 Poziomów (Poz. 6–10 mistrzowskie)
 *
 * Oko Lewe (Zielony): dziób statku, gwiazdki do zebrania (+1), monochromatyczny pierścień Tarczy
 * Oko Prawe (Czerwony): pionowe bramy z luką do przelotu (omijać ściany!)
 * Fuzja Obuoczna: Gwiazdy Fuzji (+3 + Tarcza ochronna 4 s) oraz neutralna obudowa statku
 */

import { clamp } from '../core/storage.js';
import {
  CW,
  CH,
  getTargetRadius,
  getLevelProfile,
  drawStar,
  drawFusionTarget,
  drawObstacleBlock,
  drawMonoTimerRing
} from '../core/optics.js';

const SHIP_X = 116;
const TOP_BOUND = 46;
const BOT_BOUND = CH - 38;
const SHIELD_DURATION_MS = 4000;

let shipY = CH / 2;
let gates = [];
let stars = [];
let spawnTimer = 0;
let shieldUntilEff = 0;
let invulnUntilEff = 0;
let gateCount = 0;

function drawShip(ctx, x, y, col, shieldRatio) {
  ctx.save();
  try {
    // Neutralna sylwetka (kotwica fuzji widoczna dla OBU oczu)
    ctx.strokeStyle = col.anchorStrong;
    ctx.fillStyle = col.bg;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(x + 26, y);
    ctx.lineTo(x - 18, y - 16);
    ctx.lineTo(x - 11, y);
    ctx.lineTo(x - 18, y + 16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Wyraźny rdzeń / dziób statku w kanale Oka Lewego
    ctx.fillStyle = col.target;
    ctx.beginPath();
    ctx.moveTo(x + 20, y);
    ctx.lineTo(x - 6, y - 9);
    ctx.lineTo(x - 2, y);
    ctx.lineTo(x - 6, y + 9);
    ctx.closePath();
    ctx.fill();
  } finally {
    ctx.restore();
  }

  // Monochromatyczny pierścień odliczania Tarczy Fuzji (4 s) w kolorze Oka L
  if (shieldRatio > 0) {
    drawMonoTimerRing(ctx, x + 2, y, 32, shieldRatio, col.target, 3.5);
  }
}

function spawnGateAndStar(api) {
  const lvl = api.level;
  const prof = getLevelProfile(lvl);
  const r = getTargetRadius(lvl, api.sizeMult);
  gateCount += 1;

  // Luka w bramie: bardzo komfortowa na Poz. 1, ciaśniejsza na Poz. 6–10 (zawsze bezpieczna!)
  const gapH = Math.round(clamp((210 - (lvl - 1) * 9) * clamp(api.sizeMult, 0.9, 1.2, 1), 124, 230, 165));
  const minCenter = TOP_BOUND + gapH / 2 + 24;
  const maxCenter = BOT_BOUND - gapH / 2 - 24;
  const gapY = minCenter + Math.random() * Math.max(10, maxCenter - minCenter);

  const gateW = Math.round(clamp(32 + (lvl >= 6 ? 4 : 0), 30, 42, 34));
  const speed = (170 + lvl * 16) * prof.speedMult * 0.88;
  const moveAmp = lvl >= 7 ? (22 + (lvl - 6) * 8) : 0;

  gates.push({
    x: CW + gateW + 10,
    w: gateW,
    gapY,
    baseGapY: gapY,
    gapH,
    vx: speed,
    moveAmp,
    moveFreq: 1.4 + Math.random() * 0.7,
    movePhase: Math.random() * Math.PI * 2,
    hitLogged: false
  });

  // Gwiazdka w świetle bramy albo tuż za nią
  const isFusion = Math.random() < prof.fusionChance;
  const starOffsetX = (gateCount % 2 === 0) ? 0 : 95;
  const starY = starOffsetX === 0
    ? gapY
    : clamp(gapY + (Math.random() - 0.5) * 140, TOP_BOUND + r + 16, BOT_BOUND - r - 16, gapY);

  stars.push({
    x: CW + gateW + 10 + starOffsetX,
    y: starY,
    r: isFusion ? Math.max(r, Math.round(24 * clamp(api.sizeMult, 0.85, 1.45, 1))) : r,
    vx: speed,
    isFusion,
    inGate: starOffsetX === 0,
    enterZoneAt: null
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
    gates = [];
    stars = [];
    spawnTimer = 0.2;
    shieldUntilEff = 0;
    invulnUntilEff = 0;
    gateCount = 0;
  },

  onRoundStart(now, api) {
    spawnGateAndStar(api);
    spawnTimer = Math.max(1.15, 2.05 - api.level * 0.085);
  },

  update(dt, now, api) {
    // Sterowanie pionowe: klawiatura ↑/↓ lub płynnie mysz/palec
    const kbSpeed = 460;
    if (api.input.k.up) {
      shipY -= kbSpeed * dt;
    } else if (api.input.k.down) {
      shipY += kbSpeed * dt;
    } else if (api.input.mode === 'mouse' || api.input.mode === 'touch') {
      shipY = api.input.py;
    }
    shipY = clamp(shipY, TOP_BOUND + 18, BOT_BOUND - 18, CH / 2);

    // Kolejne bramy i gwiazdki
    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      spawnGateAndStar(api);
      const prof = getLevelProfile(api.level);
      const gapSec = 2.15 / prof.densityMult;
      spawnTimer = clamp(gapSec, 1.05, 2.25, 1.6);
    }

    const shieldActive = now < shieldUntilEff;

    // Aktualizacja bram Oka Prawego
    for (let i = gates.length - 1; i >= 0; i -= 1) {
      const g = gates[i];
      g.x -= g.vx * dt;

      if (g.moveAmp > 0) {
        g.movePhase += g.moveFreq * dt;
        const minC = TOP_BOUND + g.gapH / 2 + 18;
        const maxC = BOT_BOUND - g.gapH / 2 - 18;
        g.gapY = clamp(g.baseGapY + Math.sin(g.movePhase) * g.moveAmp, minC, maxC, g.baseGapY);
      }

      // Sprawdzenie kolizji statku ze ścianą bramy (wybaczający hitbox)
      const overlapX = (SHIP_X + 18 > g.x - g.w / 2) && (SHIP_X - 14 < g.x + g.w / 2);
      if (overlapX && !g.hitLogged && !shieldActive && now >= invulnUntilEff) {
        const topWallBottom = g.gapY - g.gapH / 2;
        const botWallTop = g.gapY + g.gapH / 2;
        if (shipY - 11 < topWallBottom || shipY + 11 > botWallTop) {
          g.hitLogged = true;
          invulnUntilEff = now + 850;
          api.col({ x: SHIP_X });
          api.flash('col');
        }
      }

      if (g.x + g.w < -20) {
        gates.splice(i, 1);
      }
    }

    // Aktualizacja gwiazdek Oka Lewego i Fuzji
    for (let i = stars.length - 1; i >= 0; i -= 1) {
      const s = stars[i];
      s.x -= s.vx * dt;

      if (s.enterZoneAt === null && s.x <= CW * 0.56) {
        s.enterZoneAt = now;
      }

      const dist = Math.hypot(s.x - SHIP_X, s.y - shipY);
      if (dist <= s.r + 22) {
        const rtMs = s.enterZoneAt !== null ? Math.round(now - s.enterZoneAt) : null;
        api.hit({
          points: s.isFusion ? 3 : 1,
          x: s.x,
          rtMs,
          isFusion: s.isFusion,
          isCrowded: s.inGate
        });
        if (s.isFusion) {
          shieldUntilEff = now + SHIELD_DURATION_MS;
          api.flash('fusion');
        } else {
          api.flash('hit');
        }
        stars.splice(i, 1);
        continue;
      }

      // Pudło po minięciu statku za lewą krawędź
      if (s.x + s.r < 24) {
        api.miss({
          x: s.x,
          isFusion: s.isFusion,
          isCrowded: s.inGate
        });
        stars.splice(i, 1);
      }
    }
  },

  draw(ctx, col, api) {
    // Górna i dolna granica toru lotu jako kotwice fuzji obuocznej
    ctx.save();
    try {
      ctx.strokeStyle = col.anchorSoft;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(16, TOP_BOUND);
      ctx.lineTo(CW - 16, TOP_BOUND);
      ctx.moveTo(16, BOT_BOUND);
      ctx.lineTo(CW - 16, BOT_BOUND);
      ctx.stroke();
    } finally {
      ctx.restore();
    }

    // Bramy Oka Prawego (Czerwone)
    for (let i = 0; i < gates.length; i += 1) {
      const g = gates[i];
      const left = g.x - g.w / 2;
      const topH = Math.max(0, (g.gapY - g.gapH / 2) - TOP_BOUND);
      const botY = g.gapY + g.gapH / 2;
      const botH = Math.max(0, BOT_BOUND - botY);

      if (topH > 4) drawObstacleBlock(ctx, left, TOP_BOUND + 2, g.w, topH - 2, col, 6);
      if (botH > 4) drawObstacleBlock(ctx, left, botY, g.w, botH - 2, col, 6);
    }

    // Gwiazdki Oka Lewego i Fuzji
    for (let i = 0; i < stars.length; i += 1) {
      const s = stars[i];
      if (s.isFusion) {
        drawFusionTarget(ctx, s.x, s.y, s.r, col, 'star');
      } else {
        drawStar(ctx, s.x, s.y, s.r, col.target, null);
      }
    }

    const shieldRatio = shieldUntilEff > api.now
      ? clamp((shieldUntilEff - api.now) / SHIELD_DURATION_MS, 0, 1, 0)
      : 0;
    drawShip(ctx, SHIP_X, shipY, col, shieldRatio);
  },

  drawCountdown(ctx, col) {
    drawShip(ctx, SHIP_X, shipY, col, 0);
  },

  drawPreview(ctx, col, level) {
    const r = getTargetRadius(level, 1);
    drawShip(ctx, 130, CH / 2, col, 0.75);
    drawObstacleBlock(ctx, 430, 50, 34, 145, col, 6);
    drawObstacleBlock(ctx, 430, 330, 34, 150, col, 6);
    drawStar(ctx, 447, 260, r, col.target, null);
    drawFusionTarget(ctx, 640, 220, Math.max(22, r), col, 'star');
  }
};
