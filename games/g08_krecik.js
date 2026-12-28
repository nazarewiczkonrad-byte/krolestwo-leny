/**
 * Gra 08: Krecik z Norki (Wyspa 2: Sakkady i Wyszukiwanie)
 * Krok 5.3a | Prosta, czysta plansza dichoptyczna | 10 Poziomów (siatka 3×3 / 4×3)
 *
 * Oko Lewe (Zielony): kreciki (+1) + monochromatyczny pierścień odliczania czasu
 * Oko Prawe (Czerwony): pułapki / kolce (nie klikać!) + własny pierścień czasu
 * Fuzja Obuoczna: dwukolorowe Gwiazdy Fuzji (+3), neutralne norki i celownik na PC
 */

import { clamp } from '../core/storage.js';
import {
  CW,
  CH,
  getTargetRadius,
  getLevelProfile,
  drawCircle,
  drawTriangle,
  drawFusionTarget,
  drawMonoTimerRing,
  drawCrosshair
} from '../core/optics.js';

let cols = 3;
let rows = 3;
let holes = [];
let spawnTimer = 0;

function getMoleTtlMs(level) {
  const table = [3600, 3250, 2950, 2680, 2420, 2220, 2060, 1920, 1780, 1650];
  return table[Math.round(clamp(level, 1, 10, 1)) - 1];
}

function getMaxActiveTargets(level) {
  if (level <= 2) return 1;
  if (level <= 6) return 2;
  return 3;
}

function getMaxActiveTraps(level) {
  if (level <= 3) return 1;
  if (level <= 7) return 2;
  return 3;
}

function buildGrid(api) {
  const lvl = api.level;
  cols = lvl <= 4 ? 3 : 4;
  rows = 3;
  holes = [];

  const areaTop = 58;
  const areaBot = CH - 34;
  const areaLeft = lvl <= 4 ? 135 : 88;
  const areaRight = CW - areaLeft;

  const cellW = (areaRight - areaLeft) / cols;
  const cellH = (areaBot - areaTop) / rows;
  const baseR = getTargetRadius(lvl, api.sizeMult);
  const holeR = Math.round(clamp(Math.min(cellW, cellH) * 0.34, 34, 54, 46));
  const entityR = Math.round(clamp(Math.max(baseR, 20), 18, holeR - 8, 28));

  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      holes.push({
        x: areaLeft + c * cellW + cellW / 2,
        y: areaTop + r * cellH + cellH / 2,
        holeR,
        entityR,
        item: null // { kind: 'mole' | 'fusion' | 'trap', spawnedAt, ttlMs }
      });
    }
  }
}

function countByKind(predicate) {
  let n = 0;
  for (let i = 0; i < holes.length; i += 1) {
    if (holes[i].item && predicate(holes[i].item)) n += 1;
  }
  return n;
}

function isNearTrap(holeIdx) {
  const h = holes[holeIdx];
  if (!h) return false;
  return holes.some((other, idx) => (
    idx !== holeIdx &&
    other.item &&
    other.item.kind === 'trap' &&
    Math.hypot(other.x - h.x, other.y - h.y) <= h.holeR * 3.8
  ));
}

function spawnEntity(kind, now, api) {
  const free = [];
  for (let i = 0; i < holes.length; i += 1) {
    if (!holes[i].item) free.push(i);
  }
  if (free.length === 0) return false;

  const idx = free[Math.floor(Math.random() * free.length)];
  const baseTtl = getMoleTtlMs(api.level);
  const ttlMs = kind === 'trap'
    ? Math.round(baseTtl * 0.92)
    : Math.round(baseTtl * (kind === 'fusion' ? 1.1 : 1));

  holes[idx].item = { kind, spawnedAt: now, ttlMs };
  return true;
}

function drawMoleHead(ctx, x, y, r, color) {
  // Czysta, wyraźna sylwetka krecika w jednym kanale Oka Lewego (V=0,4 friendly)
  drawCircle(ctx, x - r * 0.62, y - r * 0.62, r * 0.34, color, null);
  drawCircle(ctx, x + r * 0.62, y - r * 0.62, r * 0.34, color, null);
  drawCircle(ctx, x, y + r * 0.04, r * 0.92, color, null);
}

export default {
  id: 'mole',
  island: 2,
  paceGroup: 'saccade',
  name: 'Krecik z Norki',
  tag: 'Sakkady • Siatka',
  icon: '🐹',
  desc: 'Łap zielone kreciki (+1) i Gwiazdy Fuzji (+3) z siatki 3×3 / 4×3. Nie dotykaj czerwonych pułapek!',
  controls: 'tap',

  init(api) {
    buildGrid(api);
    spawnTimer = 0.25;
  },

  onRoundStart(now, api) {
    spawnEntity('mole', now, api);
    if (api.level >= 2) spawnEntity('trap', now, api);
    spawnTimer = clamp(1.05 - api.level * 0.055, 0.42, 1.1, 0.78);
  },

  update(dt, now, api) {
    // Wygaśnięcie starych obiektów w norkach
    for (let i = 0; i < holes.length; i += 1) {
      const h = holes[i];
      if (!h.item) continue;
      if (now - h.item.spawnedAt >= h.item.ttlMs) {
        if (h.item.kind !== 'trap') {
          api.miss({
            x: h.x,
            isFusion: h.item.kind === 'fusion',
            isCrowded: isNearTrap(i)
          });
        }
        h.item = null;
      }
    }

    const activeTargets = countByKind((it) => it.kind !== 'trap');
    const activeTraps = countByKind((it) => it.kind === 'trap');
    const maxTargets = getMaxActiveTargets(api.level);
    const maxTraps = getMaxActiveTraps(api.level);
    const prof = getLevelProfile(api.level);

    // Zawsze utrzymuj co najmniej 1 aktywny cel Oka Lewego
    if (activeTargets === 0) {
      const isFusion = Math.random() < prof.fusionChance;
      spawnEntity(isFusion ? 'fusion' : 'mole', now, api);
    }

    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      const trapChance = clamp(0.28 + api.level * 0.036, 0.28, 0.62, 0.42);
      if (activeTraps < maxTraps && Math.random() < trapChance) {
        spawnEntity('trap', now, api);
      } else if (activeTargets < maxTargets) {
        const isFusion = Math.random() < prof.fusionChance;
        spawnEntity(isFusion ? 'fusion' : 'mole', now, api);
      }
      spawnTimer = clamp(1.12 / prof.densityMult, 0.44, 1.25, 0.8);
    }
  },

  onPointerDown(x, y, now, api) {
    let hitIdx = -1;
    let bestDist = Infinity;

    for (let i = 0; i < holes.length; i += 1) {
      const h = holes[i];
      if (!h.item) continue;
      const d = Math.hypot(x - h.x, y - h.y);
      const hitRadius = h.item.kind === 'trap' ? h.holeR - 2 : h.holeR + 12;
      if (d <= hitRadius && d < bestDist) {
        bestDist = d;
        hitIdx = i;
      }
    }

    if (hitIdx < 0) return;

    const h = holes[hitIdx];
    const it = h.item;
    h.item = null;

    if (it.kind === 'trap') {
      api.col({ x: h.x });
      api.flash('col');
      return;
    }

    const rtMs = Math.round(now - it.spawnedAt);
    api.hit({
      points: it.kind === 'fusion' ? 3 : 1,
      x: h.x,
      rtMs,
      isFusion: it.kind === 'fusion',
      isCrowded: isNearTrap(hitIdx)
    });
    api.flash(it.kind === 'fusion' ? 'fusion' : 'hit');
  },

  draw(ctx, col, api) {
    for (let i = 0; i < holes.length; i += 1) {
      const h = holes[i];
      // Neutralna obręcz norki (kotwica fuzji widoczna dla OBU oczu)
      drawCircle(ctx, h.x, h.y, h.holeR, col.bg, col.anchorSoft, 3);

      const it = h.item;
      if (!it) continue;

      const frac = clamp(1 - (api.now - it.spawnedAt) / it.ttlMs, 0, 1, 0);
      if (it.kind === 'trap') {
        drawTriangle(ctx, h.x, h.y + 2, h.entityR * 0.96, col.obstacle, null);
        // Monochromatyczny pierścień czasu w kanale Oka Prawego
        drawMonoTimerRing(ctx, h.x, h.y, h.holeR + 5, frac, col.obstacle, 3);
      } else if (it.kind === 'fusion') {
        drawFusionTarget(ctx, h.x, h.y, Math.max(22, h.entityR), col, 'star');
        drawMonoTimerRing(ctx, h.x, h.y, h.holeR + 5, frac, col.target, 3.5);
      } else {
        drawMoleHead(ctx, h.x, h.y, h.entityR, col.target);
        drawMonoTimerRing(ctx, h.x, h.y, h.holeR + 5, frac, col.target, 3.5);
      }
    }

    if (api.input.mode !== 'touch') {
      drawCrosshair(ctx, api.input.px, api.input.py, 15, col);
    }
  },

  drawCountdown(ctx, col, api) {
    for (let i = 0; i < holes.length; i += 1) {
      drawCircle(ctx, holes[i].x, holes[i].y, holes[i].holeR, col.bg, col.anchorSoft, 3);
    }
    if (api.input.mode !== 'touch') {
      drawCrosshair(ctx, api.input.px, api.input.py, 15, col);
    }
  },

  drawPreview(ctx, col) {
    const spots = [[260, 260], [410, 260], [560, 260]];
    spots.forEach(([sx, sy]) => drawCircle(ctx, sx, sy, 44, col.bg, col.anchorSoft, 3));
    drawMoleHead(ctx, 260, 260, 26, col.target);
    drawMonoTimerRing(ctx, 260, 260, 49, 0.72, col.target, 3.5);
    drawFusionTarget(ctx, 410, 260, 26, col, 'star');
    drawTriangle(ctx, 560, 262, 24, col.obstacle, null);
  }
};
