/**
 * Gra 17: Łowienie Rybek (Wyspa 3: Precyzja Oko–Ręka)
 * Krok 5.7 | Prosta, czysta plansza dichoptyczna | 10 Poziomów (sterowanie pionowe Y)
 *
 * Oko Lewe (Zielony): rybki do złowienia (+1), przynęta na haczyku
 * Oko Prawe (Czerwony): przeszkody / belki przepływające między łódką a rybkami
 * Fuzja Obuoczna: Złote Rybki Fuzji (+3) + neutralna tafla wody, łódka i żyłka
 */

import { clamp } from '../core/storage.js';
import {
  CW,
  CH,
  getTargetRadius,
  getLevelProfile,
  drawCircle,
  drawRoundedRect,
  drawFusionTarget,
  drawObstacleBlock
} from '../core/optics.js';

const WATER_Y = 98;
const HOOK_X = CW / 2;
const LANE_YS = Object.freeze([156, 224, 292, 360, 428]);

let hookY = 260;
let entities = [];   // { kind: 'fish'|'fusion'|'obstacle', x, y, vx, r, w, h, dir, enterZoneAt, hitLogged }
let spawnTimer = 0;
let invulnUntil = 0;
let lastLane = -1;

function drawFish(ctx, x, y, r, dir, color) {
  ctx.save();
  try {
    ctx.fillStyle = color;
    // Tułów rybki (czysty owal dla maksymalnej czytelności V=0,4)
    ctx.beginPath();
    ctx.ellipse(x, y, r * 1.15, r * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();
    // Płetwa ogonowa po przeciwnej stronie do kierunku płynięcia
    const tailX = x - dir * r * 1.05;
    ctx.beginPath();
    ctx.moveTo(tailX, y);
    ctx.lineTo(tailX - dir * r * 0.65, y - r * 0.58);
    ctx.lineTo(tailX - dir * r * 0.65, y + r * 0.58);
    ctx.closePath();
    ctx.fill();
  } finally {
    ctx.restore();
  }
}

function drawBoatAndHook(ctx, hy, col) {
  // Neutralna łódka na powierzchni (kotwica fuzji obuocznej)
  ctx.save();
  try {
    ctx.strokeStyle = col.anchorSoft;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(16, WATER_Y);
    ctx.lineTo(CW - 16, WATER_Y);
    ctx.stroke();

    // Kadłub łódki
    ctx.strokeStyle = col.anchorStrong;
    ctx.fillStyle = col.bg;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(HOOK_X - 54, WATER_Y - 12);
    ctx.lineTo(HOOK_X + 54, WATER_Y - 12);
    ctx.lineTo(HOOK_X + 38, WATER_Y + 6);
    ctx.lineTo(HOOK_X - 38, WATER_Y + 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Neutralna żyłka
    ctx.strokeStyle = col.anchorSoft;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(HOOK_X, WATER_Y + 6);
    ctx.lineTo(HOOK_X, hy - 14);
    ctx.stroke();

    // Wyraźny haczyk: neutralna ramka + zielona przynęta Oka Lewego
    ctx.strokeStyle = col.anchorStrong;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(HOOK_X, hy, 18, 0, Math.PI * 2);
    ctx.stroke();
  } finally {
    ctx.restore();
  }
  drawCircle(ctx, HOOK_X, hy, 11, col.target, null);
}

function pickLane(allowCount) {
  const pool = [];
  for (let i = 0; i < allowCount; i += 1) {
    if (i !== lastLane) pool.push(i);
  }
  const chosen = pool.length > 0 ? pool[Math.floor(Math.random() * pool.length)] : 0;
  lastLane = chosen;
  return chosen;
}

function spawnWave(api) {
  const lvl = api.level;
  const prof = getLevelProfile(lvl);
  const baseR = getTargetRadius(lvl, api.sizeMult);
  const laneCount = lvl <= 2 ? 3 : (lvl <= 5 ? 4 : 5);
  const speedBase = (135 + lvl * 17) * prof.speedMult * 0.86;

  // 1) Główna rybka (cel Oka Lewego lub Rybka Fuzji +3)
  const dir = Math.random() < 0.5 ? 1 : -1;
  const laneIdx = pickLane(laneCount);
  const laneY = LANE_YS[laneIdx];
  const isFusion = Math.random() < prof.fusionChance;
  const r = isFusion
    ? Math.max(baseR, Math.round(24 * clamp(api.sizeMult, 0.85, 1.4, 1)))
    : Math.max(18, baseR);

  entities.push({
    kind: isFusion ? 'fusion' : 'fish',
    x: dir === 1 ? -r * 2 : CW + r * 2,
    y: laneY,
    vx: dir * speedBase * (0.92 + Math.random() * 0.16),
    r,
    dir,
    enterZoneAt: null,
    hitLogged: false
  });

  // 2) Opcjonalna czerwona przeszkoda Oka Prawego na innym pasie
  const obsChance = clamp(0.32 + lvl * 0.055, 0.32, 0.82, 0.5);
  if (Math.random() < obsChance) {
    const oDir = -dir;
    let oLane = Math.floor(Math.random() * laneCount);
    if (oLane === laneIdx) oLane = (oLane + 1) % laneCount;
    const ow = Math.round(clamp(54 + (lvl >= 6 ? 8 : 0), 48, 72, 58));
    const oh = Math.round(24 * clamp(api.sizeMult, 0.85, 1.25, 1));
    entities.push({
      kind: 'obstacle',
      x: oDir === 1 ? -ow : CW + ow,
      y: LANE_YS[oLane],
      vx: oDir * speedBase * (0.96 + Math.random() * 0.18),
      w: ow,
      h: oh,
      r: ow / 2,
      dir: oDir,
      enterZoneAt: null,
      hitLogged: false
    });
  }
}

export default {
  id: 'fishing',
  island: 3,
  paceGroup: 'reflex',
  name: 'Łowienie Rybek',
  tag: 'Precyzja • Pion',
  icon: '🐟',
  desc: 'Przesuwaj haczyk w górę i w dół, łowiąc zielone rybki (+1) i Fuzję (+3). Omijaj czerwone przeszkody!',
  controls: 'y',

  init() {
    hookY = 260;
    entities = [];
    spawnTimer = 0.2;
    invulnUntil = 0;
    lastLane = -1;
  },

  onRoundStart(now, api) {
    spawnWave(api);
    spawnTimer = Math.max(0.75, 1.4 - api.level * 0.06);
  },

  update(dt, now, api) {
    const kbSpeed = 460;
    if (api.input.k.up) hookY -= kbSpeed * dt;
    else if (api.input.k.down) hookY += kbSpeed * dt;
    else if (api.input.mode === 'mouse' || api.input.mode === 'touch') {
      hookY = api.input.py;
    }
    hookY = clamp(hookY, WATER_Y + 34, CH - 38, 260);

    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      spawnWave(api);
      const prof = getLevelProfile(api.level);
      spawnTimer = clamp(1.38 / prof.densityMult, 0.62, 1.5, 1.0);
    }

    for (let i = entities.length - 1; i >= 0; i -= 1) {
      const e = entities[i];
      e.x += e.vx * dt;

      if (e.kind !== 'obstacle' && e.enterZoneAt === null) {
        if ((e.dir === 1 && e.x >= HOOK_X - 210) || (e.dir === -1 && e.x <= HOOK_X + 210)) {
          e.enterZoneAt = now;
        }
      }

      if (e.kind === 'obstacle') {
        const hitX = Math.abs(e.x - HOOK_X) <= e.w / 2 + 12;
        const hitY = Math.abs(e.y - hookY) <= e.h / 2 + 12;
        if (hitX && hitY && !e.hitLogged && now >= invulnUntil) {
          e.hitLogged = true;
          invulnUntil = now + 750;
          api.col({ x: HOOK_X });
          api.flash('col');
        }
        if ((e.dir === 1 && e.x > CW + 80) || (e.dir === -1 && e.x < -80)) {
          entities.splice(i, 1);
        }
        continue;
      }

      const isCrowded = entities.some((o) => o.kind === 'obstacle' && Math.hypot(o.x - e.x, o.y - e.y) < 120);
      const catchDist = Math.hypot(e.x - HOOK_X, e.y - hookY);
      if (catchDist <= e.r + 22) {
        const rtMs = e.enterZoneAt !== null ? Math.round(now - e.enterZoneAt) : null;
        api.hit({
          points: e.kind === 'fusion' ? 3 : 1,
          x: HOOK_X,
          rtMs,
          isFusion: e.kind === 'fusion',
          isCrowded
        });
        api.flash(e.kind === 'fusion' ? 'fusion' : 'hit');
        entities.splice(i, 1);
        continue;
      }

      // Pudło po wypłynięciu rybki za przeciwną krawędź ekranu
      if ((e.dir === 1 && e.x - e.r > CW + 20) || (e.dir === -1 && e.x + e.r < -20)) {
        api.miss({ x: HOOK_X, isFusion: e.kind === 'fusion', isCrowded });
        entities.splice(i, 1);
      }
    }
  },

  draw(ctx, col) {
    // Delikatne linie torów wód jako subtelna kotwica
    ctx.save();
    try {
      ctx.strokeStyle = col.anchorSoft;
      ctx.lineWidth = 1;
      ctx.setLineDash([6, 14]);
      for (let i = 0; i < LANE_YS.length; i += 1) {
        ctx.beginPath();
        ctx.moveTo(20, LANE_YS[i]);
        ctx.lineTo(CW - 20, LANE_YS[i]);
        ctx.stroke();
      }
    } finally {
      ctx.restore();
    }

    for (let i = 0; i < entities.length; i += 1) {
      const e = entities[i];
      if (e.kind === 'obstacle') {
        drawObstacleBlock(ctx, e.x - e.w / 2, e.y - e.h / 2, e.w, e.h, col, 8);
      } else if (e.kind === 'fusion') {
        drawFusionTarget(ctx, e.x, e.y, e.r, col, 'star');
      } else {
        drawFish(ctx, e.x, e.y, e.r, e.dir, col.target);
      }
    }

    drawBoatAndHook(ctx, hookY, col);
  },

  drawCountdown(ctx, col) {
    drawBoatAndHook(ctx, hookY, col);
  },

  drawPreview(ctx, col, level) {
    const r = getTargetRadius(level, 1);
    drawBoatAndHook(ctx, 260, col);
    drawFish(ctx, 210, 224, Math.max(18, r), 1, col.target);
    drawObstacleBlock(ctx, 560, 280, 56, 24, col, 8);
    drawFusionTarget(ctx, 540, 360, 22, col, 'star');
  }
};
