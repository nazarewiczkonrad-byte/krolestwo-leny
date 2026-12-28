/**
 * Gra 01: Łapacz Gwiazdek (Wyspa 1: Śledzenie i Refleks)
 * Krok 1.6 | Prosta, czysta plansza dichoptyczna | 10 Poziomów (Poz. 6–10 mistrzowskie)
 *
 * Oko Lewe (Zielony): gwiazdki (+1), mini-kryształy (+2), górna strefa paletki
 * Oko Prawe (Czerwony): spadające bloki-przeszkody (do ominięcia!)
 * Fuzja Obuoczna: dwukolorowe Gwiazdy Fuzji (+3) + neutralna ramka paletki i linia podłogi
 */

import { clamp } from '../core/storage.js';
import {
  CW,
  CH,
  getTargetRadius,
  getLevelProfile,
  drawStar,
  drawDiamond,
  drawFusionTarget,
  drawPaddle,
  drawObstacleBlock
} from '../core/optics.js';

let paddleX = CW / 2;
let paddleY = CH - 48;
let paddleW = 124;
const paddleH = 18;

let items = [];
let spawnTimer = 0;
let waveIndex = 0;

function pickSafeX(margin, avoidXs = []) {
  for (let tries = 0; tries < 10; tries += 1) {
    const cand = margin + Math.random() * (CW - margin * 2);
    const ok = avoidXs.every((ax) => Math.abs(cand - ax) >= 95);
    if (ok) return cand;
  }
  return margin + Math.random() * (CW - margin * 2);
}

function spawnWave(api) {
  const lvl = api.level;
  const prof = getLevelProfile(lvl);
  const baseR = getTargetRadius(lvl, api.sizeMult);
  const baseSpeed = (145 + lvl * 18) * prof.speedMult * 0.88;
  const margin = Math.max(54, baseR + 28);

  waveIndex += 1;
  const usedXs = [];

  // 1) Główny cel Oka Lewego (Gwiazdka +1, Mini-Kryształ +2 lub Gwiazda Fuzji +3)
  const roll = Math.random();
  let kind = 'star';
  let points = 1;
  let r = baseR;
  let speed = baseSpeed * (0.94 + Math.random() * 0.14);

  if (roll < prof.fusionChance) {
    kind = 'fusion';
    points = 3;
    r = Math.max(baseR, Math.round(24 * clamp(api.sizeMult, 0.85, 1.5, 1)));
    speed = baseSpeed * 0.92;
  } else if (lvl >= 2 && roll < prof.fusionChance + 0.22) {
    kind = 'mini';
    points = 2;
    // Twardy próg bezpieczeństwa: nie mniejsze niż 16 px promienia na Poz. 5–10
    r = Math.max(16, Math.round(baseR * 0.84));
    speed = baseSpeed * 1.12;
  }

  const x1 = pickSafeX(margin, usedXs);
  usedXs.push(x1);

  const swayAmp = lvl >= 7 ? (18 + (lvl - 6) * 8) : 0;
  items.push({
    kind,
    points,
    x: x1,
    baseX: x1,
    y: -r - 8,
    r,
    vy: speed,
    swayAmp,
    swayFreq: 2.2 + Math.random() * 1.2,
    swayPhase: Math.random() * Math.PI * 2,
    enterZoneAt: null
  });

  // 2) Opcjonalna czerwona przeszkoda Oka Prawego (do ominięcia!)
  const obsChance = clamp(0.28 + lvl * 0.055, 0.30, 0.78, 0.45);
  if (Math.random() < obsChance) {
    const ox = pickSafeX(margin, usedXs);
    usedXs.push(ox);
    const ow = Math.round((44 + (lvl >= 6 ? 6 : 0)) * clamp(api.sizeMult, 0.85, 1.35, 1));
    const oh = Math.round(26 * clamp(api.sizeMult, 0.85, 1.35, 1));
    items.push({
      kind: 'obstacle',
      x: ox,
      baseX: ox,
      y: -oh - 26 - Math.random() * 40,
      w: ow,
      h: oh,
      r: ow / 2,
      vy: baseSpeed * (0.95 + Math.random() * 0.16),
      swayAmp: 0,
      swayFreq: 0,
      swayPhase: 0,
      enterZoneAt: null
    });
  }

  // 3) Na poziomach mistrzowskich (Poz. 6–10) co 3. fala ma drugi cel z bezpiecznym odstępem
  if (lvl >= 6 && waveIndex % 3 === 0) {
    const x2 = pickSafeX(margin, usedXs);
    items.push({
      kind: 'star',
      points: 1,
      x: x2,
      baseX: x2,
      y: -baseR - 72,
      r: baseR,
      vy: baseSpeed * 0.98,
      swayAmp: 0,
      swayFreq: 0,
      swayPhase: 0,
      enterZoneAt: null
    });
  }
}

export default {
  id: 'catcher',
  island: 1,
  paceGroup: 'reflex',
  name: 'Łapacz Gwiazdek',
  tag: 'Śledzenie • Poziom',
  icon: '⭐',
  desc: 'Łap zielone gwiazdki, kryształy (+2) i dwukolorowe Gwiazdy Fuzji (+3). Omijaj czerwone bloki!',
  controls: 'x',

  init(api) {
    const lvl = api.level;
    const baseW = lvl <= 5 ? (142 - (lvl - 1) * 8) : (108 - (lvl - 6) * 2);
    paddleW = Math.round(clamp(baseW * clamp(api.sizeMult, 0.85, 1.35, 1), 88, 175, 120));
    paddleX = CW / 2;
    paddleY = CH - 48;
    items = [];
    spawnTimer = 0.25;
    waveIndex = 0;
  },

  onRoundStart(now, api) {
    spawnWave(api);
    spawnTimer = Math.max(0.58, 1.18 - api.level * 0.06);
  },

  update(dt, now, api) {
    const halfW = paddleW / 2;
    const minX = halfW + 16;
    const maxX = CW - halfW - 16;

    // Sterowanie klawiaturą lub myszą/dotykiem
    const kbSpeed = 580;
    if (api.input.k.left) {
      paddleX -= kbSpeed * dt;
    } else if (api.input.k.right) {
      paddleX += kbSpeed * dt;
    } else if (api.input.mode === 'mouse' || api.input.mode === 'touch') {
      paddleX = api.input.px;
    }
    paddleX = clamp(paddleX, minX, maxX, CW / 2);

    // Kolejne fale
    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      spawnWave(api);
      const prof = getLevelProfile(api.level);
      const baseGap = 1.24 / prof.densityMult;
      spawnTimer = clamp(baseGap * (0.88 + Math.random() * 0.24), 0.52, 1.35, 0.9);
    }

    const pTop = paddleY - paddleH / 2;
    const pBot = paddleY + paddleH / 2;

    for (let i = items.length - 1; i >= 0; i -= 1) {
      const it = items[i];
      it.y += it.vy * dt;
      if (it.swayAmp > 0) {
        it.swayPhase += it.swayFreq * dt;
        it.x = clamp(it.baseX + Math.sin(it.swayPhase) * it.swayAmp, 42, CW - 42, it.baseX);
      }

      // Strefa pomiaru czasu reakcji RT (dolna połowa planszy)
      if (it.kind !== 'obstacle' && it.enterZoneAt === null && it.y >= CH * 0.52) {
        it.enterZoneAt = now;
      }

      if (it.kind === 'obstacle') {
        // Lekko wybaczający hitbox przeszkody (brak niesprawiedliwych muśnięć)
        const hitX = Math.abs(it.x - paddleX) < (halfW + it.w / 2 - 5);
        const hitY = (it.y + it.h / 2) >= pTop + 2 && (it.y - it.h / 2) <= pBot - 2;
        if (hitX && hitY) {
          api.col({ x: it.x });
          api.flash('col');
          items.splice(i, 1);
          continue;
        }
        if (it.y - it.h / 2 > CH + 12) {
          items.splice(i, 1);
        }
        continue;
      }

      // Sprawdź czy w pobliżu celu jest czerwona przeszkoda (metryka crowdingu)
      const isCrowded = items.some((o) => o.kind === 'obstacle' && Math.hypot(o.x - it.x, o.y - it.y) < 115);

      // Hojny hitbox łapania dla celów Oka Lewego
      const catchX = Math.abs(it.x - paddleX) <= (halfW + it.r * 0.72 + 6);
      const catchY = (it.y + it.r * 0.75) >= pTop && (it.y - it.r * 0.5) <= pBot + 8;

      if (catchX && catchY) {
        const rtMs = it.enterZoneAt !== null ? Math.round(now - it.enterZoneAt) : null;
        api.hit({
          points: it.points,
          x: it.x,
          rtMs,
          isFusion: it.kind === 'fusion',
          isCrowded
        });
        api.flash(it.kind === 'fusion' ? 'fusion' : 'hit');
        items.splice(i, 1);
        continue;
      }

      // Pudło po przekroczeniu dolnej krawędzi
      if (it.y - it.r > CH - 12) {
        api.miss({
          x: it.x,
          isFusion: it.kind === 'fusion',
          isCrowded
        });
        items.splice(i, 1);
      }
    }
  },

  draw(ctx, col) {
    // Subtelna linia podłogi jako kotwica fuzji obuocznej
    ctx.save();
    try {
      ctx.strokeStyle = col.anchorSoft;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(16, CH - 24);
      ctx.lineTo(CW - 16, CH - 24);
      ctx.stroke();
    } finally {
      ctx.restore();
    }

    for (let i = 0; i < items.length; i += 1) {
      const it = items[i];
      if (it.kind === 'obstacle') {
        drawObstacleBlock(ctx, it.x - it.w / 2, it.y - it.h / 2, it.w, it.h, col, 6);
      } else if (it.kind === 'fusion') {
        drawFusionTarget(ctx, it.x, it.y, it.r, col, 'star');
      } else if (it.kind === 'mini') {
        drawDiamond(ctx, it.x, it.y, it.r, col.target, null);
      } else {
        drawStar(ctx, it.x, it.y, it.r, col.target, null);
      }
    }

    drawPaddle(ctx, paddleX, paddleY, paddleW, paddleH, col);
  },

  drawCountdown(ctx, col) {
    drawPaddle(ctx, paddleX, paddleY, paddleW, paddleH, col);
  },

  drawPreview(ctx, col, level) {
    const r = getTargetRadius(level, 1);
    drawStar(ctx, 210, 160, r, col.target, null);
    drawFusionTarget(ctx, 410, 140, Math.max(22, r), col, 'star');
    drawObstacleBlock(ctx, 560, 180, 56, 28, col, 6);
    drawPaddle(ctx, CW / 2, CH - 48, 120, 18, col);
  }
};
