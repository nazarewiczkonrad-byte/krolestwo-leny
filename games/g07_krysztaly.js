/**
 * Gra 07: Łowca Kryształów (Wyspa 2: Sakkady i Wyszukiwanie)
 * Krok 1.7 | Prosta, czysta plansza dichoptyczna | 10 Poziomów (po rebalansie pod V=0,4)
 *
 * Oko Lewe (Zielony): kryształy (+1) + monochromatyczny pierścień odliczania czasu
 * Oko Prawe (Czerwony): ruchomi strażnicy (crowding — nie klikać!)
 * Fuzja Obuoczna: dwukolorowe Kryształy Fuzji (+3) + neutralny celownik na PC
 */

import { clamp } from '../core/storage.js';
import {
  CW,
  CH,
  getTargetRadius,
  getLevelProfile,
  drawDiamond,
  drawFusionTarget,
  drawMonoTimerRing,
  drawCircle,
  drawCrosshair
} from '../core/optics.js';

const PAD_X = 64;
const PAD_TOP = 64;
const PAD_BOT = 52;

let crystals = [];
let guards = [];
let spawnTimer = 0;

function getCrystalTtlMs(level) {
  // Zbalansowane pod realny czas reakcji dziecka (~1200–1450 ms): od 4.4 s (Poz.1) do 1.95 s (Poz.10)
  const table = [4400, 3950, 3500, 3100, 2800, 2600, 2400, 2250, 2100, 1950];
  return table[Math.round(clamp(level, 1, 10, 1)) - 1];
}

function getMaxActiveCrystals(level) {
  if (level <= 2) return 1;
  if (level <= 5) return 2;
  return 3;
}

function getGuardCount(level) {
  if (level <= 2) return 1;
  if (level <= 4) return 2;
  if (level <= 7) return 3;
  if (level <= 9) return 4;
  return 5;
}

function pickClearPos(minDist = 90) {
  for (let tries = 0; tries < 14; tries += 1) {
    const x = PAD_X + Math.random() * (CW - PAD_X * 2);
    const y = PAD_TOP + Math.random() * (CH - PAD_TOP - PAD_BOT);
    const okC = crystals.every((c) => Math.hypot(c.x - x, c.y - y) >= minDist);
    const okG = guards.every((g) => Math.hypot(g.x - x, g.y - y) >= minDist * 0.85);
    if (okC && okG) return { x, y };
  }
  return {
    x: PAD_X + Math.random() * (CW - PAD_X * 2),
    y: PAD_TOP + Math.random() * (CH - PAD_TOP - PAD_BOT)
  };
}

function spawnCrystal(now, api) {
  const lvl = api.level;
  const prof = getLevelProfile(lvl);
  const baseR = getTargetRadius(lvl, api.sizeMult);
  const isFusion = Math.random() < prof.fusionChance;
  const r = isFusion
    ? Math.max(baseR, Math.round(24 * clamp(api.sizeMult, 0.85, 1.45, 1)))
    : baseR;

  const pos = pickClearPos(Math.max(88, r * 3));
  const moveSpeed = lvl <= 2 ? 0 : (28 + (lvl - 2) * 14) * prof.speedMult * 0.72;
  const angle = Math.random() * Math.PI * 2;
  const ttlMs = getCrystalTtlMs(lvl) * (isFusion ? 1.08 : 1);

  crystals.push({
    x: pos.x,
    y: pos.y,
    r,
    vx: Math.cos(angle) * moveSpeed,
    vy: Math.sin(angle) * moveSpeed,
    isFusion,
    spawnedAt: now,
    ttlMs
  });
}

function initGuards(api) {
  guards = [];
  const lvl = api.level;
  const count = getGuardCount(lvl);
  const r = Math.round(clamp(20 * clamp(api.sizeMult, 0.85, 1.35, 1), 16, 28, 20));
  const speed = (52 + lvl * 11) * (lvl >= 6 ? 1.1 : 0.9);

  for (let i = 0; i < count; i += 1) {
    const pos = pickClearPos(110);
    const angle = Math.random() * Math.PI * 2;
    guards.push({
      x: pos.x,
      y: pos.y,
      r,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed
    });
  }
}

export default {
  id: 'crystals',
  island: 2,
  paceGroup: 'saccade',
  name: 'Łowca Kryształów',
  tag: 'Sakkady • Celowanie',
  icon: '💎',
  desc: 'Klikaj ruchome zielone kryształy przed końcem pierścienia czasu, omijając czerwonych strażników.',
  controls: 'tap',

  init(api) {
    crystals = [];
    guards = [];
    spawnTimer = 0.2;
    initGuards(api);
  },

  onRoundStart(now, api) {
    spawnCrystal(now, api);
    spawnTimer = 0.95;
  },

  update(dt, now, api) {
    // Ruch czerwonych strażników Oka Prawego
    for (let i = 0; i < guards.length; i += 1) {
      const g = guards[i];
      g.x += g.vx * dt;
      g.y += g.vy * dt;
      if (g.x - g.r < 24) { g.x = 24 + g.r; g.vx = Math.abs(g.vx); }
      if (g.x + g.r > CW - 24) { g.x = CW - 24 - g.r; g.vx = -Math.abs(g.vx); }
      if (g.y - g.r < 34) { g.y = 34 + g.r; g.vy = Math.abs(g.vy); }
      if (g.y + g.r > CH - 24) { g.y = CH - 24 - g.r; g.vy = -Math.abs(g.vy); }
    }

    // Ruch kryształów i sprawdzanie upływu ich pierścienia czasu
    for (let i = crystals.length - 1; i >= 0; i -= 1) {
      const c = crystals[i];
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      if (c.x - c.r < 28) { c.x = 28 + c.r; c.vx = Math.abs(c.vx); }
      if (c.x + c.r > CW - 28) { c.x = CW - 28 - c.r; c.vx = -Math.abs(c.vx); }
      if (c.y - c.r < 38) { c.y = 38 + c.r; c.vy = Math.abs(c.vy); }
      if (c.y + c.r > CH - 28) { c.y = CH - 28 - c.r; c.vy = -Math.abs(c.vy); }

      if (now - c.spawnedAt >= c.ttlMs) {
        const isCrowded = guards.some((g) => Math.hypot(g.x - c.x, g.y - c.y) < 115);
        api.miss({ x: c.x, isFusion: c.isFusion, isCrowded });
        crystals.splice(i, 1);
      }
    }

    // Spawnowanie nowych kryształów (zawsze min. 1 na planszy)
    const maxActive = getMaxActiveCrystals(api.level);
    if (crystals.length === 0) {
      spawnCrystal(now, api);
      spawnTimer = Math.max(0.45, 1.05 - api.level * 0.05);
    } else if (crystals.length < maxActive) {
      spawnTimer -= dt;
      if (spawnTimer <= 0) {
        spawnCrystal(now, api);
        spawnTimer = Math.max(0.55, 1.35 - api.level * 0.075);
      }
    }
  },

  onPointerDown(x, y, now, api) {
    // 1) Najpierw sprawdź trafienie w kryształ (priorytet celu Oka L + hojny promień +12 px)
    let hitIdx = -1;
    let bestDist = Infinity;
    for (let i = 0; i < crystals.length; i += 1) {
      const c = crystals[i];
      const d = Math.hypot(x - c.x, y - c.y);
      if (d <= c.r + 12 && d < bestDist) {
        bestDist = d;
        hitIdx = i;
      }
    }

    if (hitIdx >= 0) {
      const c = crystals[hitIdx];
      const rtMs = Math.round(now - c.spawnedAt);
      const isCrowded = guards.some((g) => Math.hypot(g.x - c.x, g.y - c.y) < 115);
      api.hit({
        points: c.isFusion ? 3 : 1,
        x: c.x,
        rtMs,
        isFusion: c.isFusion,
        isCrowded
      });
      api.flash(c.isFusion ? 'fusion' : 'hit');
      crystals.splice(hitIdx, 1);
      // Natychmiast podaj nowy cel, jeśli plansza została pusta
      if (crystals.length === 0) {
        spawnCrystal(now, api);
      }
      return;
    }

    // 2) Sprawdź kliknięcie w czerwonego strażnika Oka Prawego (kolizja!)
    for (let i = 0; i < guards.length; i += 1) {
      const g = guards[i];
      if (Math.hypot(x - g.x, y - g.y) <= g.r + 4) {
        api.col({ x: g.x });
        api.flash('col');
        return;
      }
    }
  },

  draw(ctx, col, api) {
    // Czerwoni strażnicy Oka Prawego (wyraźne koła ze znakiem X w tym samym kolorze)
    for (let i = 0; i < guards.length; i += 1) {
      const g = guards[i];
      drawCircle(ctx, g.x, g.y, g.r, col.obstacle, null);
    }

    // Kryształy Oka Lewego i Fuzji + monochromatyczny pierścień czasu w kolorze kanału L
    for (let i = 0; i < crystals.length; i += 1) {
      const c = crystals[i];
      const frac = clamp(1 - (api.now - c.spawnedAt) / c.ttlMs, 0, 1, 0);
      if (c.isFusion) {
        drawFusionTarget(ctx, c.x, c.y, c.r, col, 'diamond');
      } else {
        drawDiamond(ctx, c.x, c.y, c.r, col.target, null);
      }
      // Monochromatyczny wskaźnik czasu dokładnie w kolorze kanału Oka L (Sekcja 1.2)
      drawMonoTimerRing(ctx, c.x, c.y, c.r + 7, frac, col.target, 3.5);
    }

    // Na PC (mysz) pokazujemy neutralny celownik fuzji, bo kursor systemowy jest ukryty
    if (api.input.mode !== 'touch') {
      drawCrosshair(ctx, api.input.px, api.input.py, 15, col);
    }
  },

  drawCountdown(ctx, col, api) {
    if (api.input.mode !== 'touch') {
      drawCrosshair(ctx, api.input.px, api.input.py, 15, col);
    }
  },

  drawPreview(ctx, col, level) {
    const r = getTargetRadius(level, 1);
    drawDiamond(ctx, 250, 220, r, col.target, null);
    drawMonoTimerRing(ctx, 250, 220, r + 7, 0.72, col.target, 3.5);
    drawFusionTarget(ctx, 560, 290, Math.max(22, r), col, 'diamond');
    drawCircle(ctx, 410, 175, 22, col.obstacle, null);
  }
};
