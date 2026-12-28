/**
 * Gra 30: Zaczarowane Świetliki — MOT (Wyspa 5: Tryb Matowej Taśmy!)
 * Krok 9.2 (v6.0) | BEZ okularów R/G | Badania Ho/Giaschi (2006): uwaga przestrzenna i śledzenie
 *
 * Faza 1 (1.8 s): wybrane świetliki świecą na złoto
 * Faza 2 (3.4 s): wszystkie wyglądają tak samo i latają po łące
 * Faza 3: wskaż zaczarowane świetliki! Adaptacyjny dystans mijania `minSepMm` (niżej = trudniej!)
 */

import { clamp } from '../core/storage.js';
import {
  CW,
  CH,
  createPlStaircase,
  drawCircle,
  drawStar
} from '../core/optics.js';

const SEP_MM_STEPS = Object.freeze([28, 24, 21, 18, 15.5, 13.5, 11.5]);
const SHOW_SEC = 1.85;
const MOVE_SEC = 3.5;
const REVEAL_SEC = 0.75;
const PAD_X = 64;
const PAD_TOP = 64;
const PAD_BOT = 50;

let staircase = null;
let flies = [];         // { x, y, vx, vy, r, isTarget, picked, wrong }
let phase = 'show';     // 'show' | 'move' | 'pick' | 'reveal'
let phaseTimer = 0;
let pickCount = 0;
let targetCount = 2;
let totalCount = 6;
let roundErrors = 0;
let pickStartedAt = 0;

function getCounts(level) {
  if (level <= 2) return { targets: 2, total: 5, speed: 92 };
  if (level <= 4) return { targets: 2, total: 6, speed: 112 };
  if (level <= 6) return { targets: 3, total: 7, speed: 126 };
  if (level <= 8) return { targets: 3, total: 8, speed: 142 };
  return { targets: 4, total: 8, speed: 158 };
}

function startTrial(api) {
  const cfg = getCounts(api.level);
  targetCount = cfg.targets;
  totalCount = cfg.total;
  const r = Math.round(clamp(16 * clamp(api.sizeMult, 0.85, 1.25, 1), 14, 22, 16));
  const minSpawnDist = 86;

  flies = [];
  for (let i = 0; i < totalCount; i += 1) {
    let x = CW / 2; let y = CH / 2;
    for (let tries = 0; tries < 35; tries += 1) {
      const cx = PAD_X + Math.random() * (CW - PAD_X * 2);
      const cy = PAD_TOP + Math.random() * (CH - PAD_TOP - PAD_BOT);
      if (flies.every((f) => Math.hypot(f.x - cx, f.y - cy) >= minSpawnDist)) { x = cx; y = cy; break; }
      x = cx; y = cy;
    }
    const ang = Math.random() * Math.PI * 2;
    flies.push({
      x, y,
      vx: Math.cos(ang) * cfg.speed,
      vy: Math.sin(ang) * cfg.speed,
      r,
      isTarget: i < targetCount,
      picked: false,
      wrong: false
    });
  }

  phase = 'show';
  phaseTimer = SHOW_SEC;
  pickCount = 0;
  roundErrors = 0;
}

export default {
  id: 'mot',
  island: 5,
  mode: 'patch',
  isPlGame: true,
  scoringMode: 'staircase',
  preferredBg: 'dark',
  plKey: 'mot',
  plChoicesCount: 4,
  paceGroup: 'tactical',
  name: 'Zaczarowane Świetliki',
  tag: 'Taśma • Uwaga MOT',
  icon: '✨',
  desc: 'Zapamiętaj złote świetliki, śledź je podczas lotu i wskaż na końcu — trenuje uwagę wzrokową!',
  controls: 'tap',
  defaultDurationSec: 60,

  init(api) {
    staircase = createPlStaircase({
      values: SEP_MM_STEPS,
      seedValue: api.plSeedThreshold,
      downCount: 1,
      seedEaseMult: 1.35
    });
    startTrial(api);
  },

  onRoundStart(_now, api) {
    startTrial(api);
  },

  getPlMetrics() {
    return {
      metricName: 'spacingRatio',
      value: staircase ? staircase.getThreshold() : null,
      cpd: null
    };
  },

  getPlHudLabel() {
    return `Dyst.: ${staircase ? staircase.getCurrent().toFixed(1) : '—'} mm`;
  },

  update(dt, now, api) {
    if (phase === 'show') {
      phaseTimer -= dt;
      if (phaseTimer <= 0) { phase = 'move'; phaseTimer = MOVE_SEC; }
      return;
    }

    if (phase === 'move') {
      const ppm = clamp(api.pxPerMm, 2, 25, 3.78);
      const sepMm = staircase ? staircase.getCurrent() : 20;
      const minSepPx = clamp(sepMm * ppm, 36, 112, 64);

      for (let i = 0; i < flies.length; i += 1) {
        const f = flies[i];
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        if (f.x - f.r < PAD_X) { f.x = PAD_X + f.r; f.vx = Math.abs(f.vx); }
        if (f.x + f.r > CW - PAD_X) { f.x = CW - PAD_X - f.r; f.vx = -Math.abs(f.vx); }
        if (f.y - f.r < PAD_TOP) { f.y = PAD_TOP + f.r; f.vy = Math.abs(f.vy); }
        if (f.y + f.r > CH - PAD_BOT) { f.y = CH - PAD_BOT - f.r; f.vy = -Math.abs(f.vy); }
      }

      // Miękkie odpychanie przy zbliżeniu na minSepPx (dynamiczny crowding!)
      for (let i = 0; i < flies.length; i += 1) {
        for (let j = i + 1; j < flies.length; j += 1) {
          const a = flies[i]; const b = flies[j];
          const dx = b.x - a.x; const dy = b.y - a.y;
          const d = Math.hypot(dx, dy);
          if (d > 0.01 && d < minSepPx) {
            const nx = dx / d; const ny = dy / d;
            const push = (minSepPx - d) * 0.5;
            a.x -= nx * push; a.y -= ny * push;
            b.x += nx * push; b.y += ny * push;
            // Odbij składową prędkości wzdłuż osi zderzenia
            const dv = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
            if (dv > 0) {
              a.vx -= dv * nx; a.vy -= dv * ny;
              b.vx += dv * nx; b.vy += dv * ny;
            }
          }
        }
      }

      phaseTimer -= dt;
      if (phaseTimer <= 0) {
        phase = 'pick';
        pickStartedAt = now;
      }
      return;
    }

    if (phase === 'reveal') {
      phaseTimer -= dt;
      if (phaseTimer <= 0) startTrial(api);
    }
  },

  onPointerDown(x, y, now, api) {
    if (phase !== 'pick') return;
    if (now - pickStartedAt < 200) return;

    let hitIdx = -1;
    let bestD = Infinity;
    for (let i = 0; i < flies.length; i += 1) {
      const f = flies[i];
      if (f.picked || f.wrong) continue;
      const d = Math.hypot(x - f.x, y - f.y);
      if (d <= f.r + 22 && d < bestD) { bestD = d; hitIdx = i; }
    }
    if (hitIdx < 0) return;

    const picked = flies[hitIdx];
    const rtMs = Math.round(now - pickStartedAt);
    pickCount += 1;

    if (picked.isTarget) {
      picked.picked = true;
      api.hit({ points: 1, x: picked.x, rtMs, isCrowded: true });
      api.flash('hit');
    } else {
      picked.wrong = true;
      roundErrors += 1;
      api.miss({ x: picked.x, rtMs, isCrowded: true });
      api.flash('col');
    }

    if (pickCount >= targetCount) {
      staircase.step(roundErrors === 0);
      phase = 'reveal';
      phaseTimer = REVEAL_SEC;
    }
  },

  draw(ctx, col) {
    ctx.save();
    try {
      ctx.fillStyle = col.anchor;
      ctx.font = '700 14px system-ui, sans-serif';
      ctx.textAlign = 'center';
      const prompt = phase === 'show'
        ? `Zapamiętaj ${targetCount} złote świetliki!`
        : (phase === 'move' ? 'Śledź je uważnie wzrokiem...'
          : (phase === 'pick' ? `Kliknij zaczarowane świetliki (${pickCount}/${targetCount})` : 'Gotowe!'));
      ctx.fillText(prompt, CW / 2, 48);
    } finally { ctx.restore(); }

    for (let i = 0; i < flies.length; i += 1) {
      const f = flies[i];
      const showGold = (phase === 'show' && f.isTarget) || f.picked || (phase === 'reveal' && f.isTarget);
      if (f.wrong) {
        drawCircle(ctx, f.x, f.y, f.r + 4, col.bg, col.obstacle, 3.5);
        drawCircle(ctx, f.x, f.y, f.r * 0.6, col.obstacle, null);
      } else if (showGold) {
        drawCircle(ctx, f.x, f.y, f.r + 5, col.bg, col.target, 3);
        drawStar(ctx, f.x, f.y, f.r * 0.86, col.target, null);
      } else {
        drawCircle(ctx, f.x, f.y, f.r, col.bg, col.anchorStrong, 2.5);
        drawCircle(ctx, f.x, f.y, f.r * 0.56, col.anchorSoft, null);
      }
    }
  },

  drawCountdown(ctx, col) {
    for (let i = 0; i < flies.length; i += 1) {
      drawCircle(ctx, flies[i].x, flies[i].y, flies[i].r, col.bg, col.anchorSoft, 2);
    }
  },

  drawPreview(ctx, col) {
    drawCircle(ctx, 280, 260, 20, col.bg, col.target, 3);
    drawStar(ctx, 280, 260, 14, col.target, null);
    drawCircle(ctx, 410, 220, 16, col.bg, col.anchorStrong, 2.5);
    drawCircle(ctx, 540, 280, 20, col.bg, col.target, 3);
    drawStar(ctx, 540, 280, 14, col.target, null);
  }
};
