/**
 * Gra 15: Strzelanka Baniek (Wyspa 3: Precyzja Oko–Ręka)
 * Krok 5.6 | Prosta, czysta plansza dichoptyczna | 10 Poziomów (60 s!)
 *
 * Fuzja Obuoczna:
 * - Bańki w suficie występują w kanale Oka Lewego (Zielony), Prawego (Czerwony) i jako Fuzja (+3)
 * - Działko strzela zieloną bańką z symbolem (koło / gwiazdka / romb) — dopasuj kształt!
 * - Trafienie w Bańkę Fuzji rozbija całą okolicę dookoła!
 */

import { clamp } from '../core/storage.js';
import {
  CW,
  CH,
  getLevelProfile,
  drawCircle,
  drawShapeByName,
  drawFusionTarget
} from '../core/optics.js';

const WALL_L = 78;
const WALL_R = CW - 78;
const TOP_Y = 48;
const DANGER_Y = CH - 118;
const CANNON_X = CW / 2;
const CANNON_Y = CH - 44;
const SHOT_SPEED = 560;
const SHAPES = Object.freeze(['circle', 'star', 'diamond']);

let bubbleR = 23;
let bubbles = [];         // { x, y, r, shape, channel: 'left'|'right'|'fusion' }
let shot = null;          // { x, y, vx, vy, r, shape, isFusion }
let nextShape = 'circle';
let nextIsFusion = false;
let aimAngle = -Math.PI / 2;
let prevSpace = false;

function rowSpacing() {
  return bubbleR * 1.88;
}

function colOffset(row) {
  return row % 2 === 1 ? bubbleR : 0;
}

function getRowCols(row) {
  const usable = (WALL_R - WALL_L) - bubbleR * 2 - (row % 2 === 1 ? bubbleR * 2 : 0);
  return Math.max(6, Math.floor(usable / (bubbleR * 2.12)) + 1);
}

function gridToPos(row, col) {
  const cols = getRowCols(row);
  const stepX = bubbleR * 2.12;
  const totalW = (cols - 1) * stepX;
  const startX = CW / 2 - totalW / 2 + (row % 2 === 1 ? 0 : 0);
  return {
    x: startX + col * stepX,
    y: TOP_Y + bubbleR + row * rowSpacing()
  };
}

function buildCluster(api) {
  bubbles = [];
  const lvl = api.level;
  const prof = getLevelProfile(lvl);
  const rows = lvl <= 2 ? 3 : (lvl <= 6 ? 4 : 5);

  for (let r = 0; r < rows; r += 1) {
    const cols = getRowCols(r);
    for (let c = 0; c < cols; c += 1) {
      const pos = gridToPos(r, c);
      if (pos.x - bubbleR < WALL_L + 4 || pos.x + bubbleR > WALL_R - 4) continue;
      const shape = SHAPES[Math.floor(Math.random() * SHAPES.length)];
      let channel = (r + c) % 2 === 0 ? 'left' : 'right';
      if (Math.random() < prof.fusionChance * 0.85) {
        channel = 'fusion';
      }
      bubbles.push({ x: pos.x, y: pos.y, r: bubbleR, shape, channel });
    }
  }
  rollNextShot(api);
}

function rollNextShot(api) {
  const prof = getLevelProfile(api.level);
  if (bubbles.length === 0) {
    nextShape = 'circle';
    nextIsFusion = false;
    return;
  }
  // Dobieraj kształt WYŁĄCZNIE spośród istniejących na planszy (zero frustracji!)
  const availableShapes = [...new Set(bubbles.map((b) => b.shape))];
  nextShape = availableShapes[Math.floor(Math.random() * availableShapes.length)] || 'circle';
  nextIsFusion = Math.random() < clamp(prof.fusionChance * 1.1, 0.12, 0.30, 0.18);
}

function fireShot(api) {
  if (shot) return;
  const ang = clamp(aimAngle, -Math.PI + 0.24, -0.24, -Math.PI / 2);
  shot = {
    x: CANNON_X + Math.cos(ang) * 28,
    y: CANNON_Y + Math.sin(ang) * 28,
    vx: Math.cos(ang) * SHOT_SPEED,
    vy: Math.sin(ang) * SHOT_SPEED,
    r: bubbleR,
    shape: nextShape,
    isFusion: nextIsFusion
  };
  rollNextShot(api);
}

function popConnectedSameShape(startIdx, api) {
  const target = bubbles[startIdx];
  if (!target) return 0;

  const shape = target.shape;
  const visited = new Set([startIdx]);
  const queue = [startIdx];
  const neighborDist = bubbleR * 2.55;

  while (queue.length > 0) {
    const idx = queue.shift();
    const cur = bubbles[idx];
    for (let i = 0; i < bubbles.length; i += 1) {
      if (visited.has(i)) continue;
      const other = bubbles[i];
      if (other.shape !== shape && other.channel !== 'fusion') continue;
      if (Math.hypot(other.x - cur.x, other.y - cur.y) <= neighborDist) {
        if (other.shape === shape) {
          visited.add(i);
          queue.push(i);
        }
      }
    }
  }

  const hitFusion = target.channel === 'fusion';
  if (hitFusion) {
    // Wybuch Fuzji czyści okoliczne bańki obojga oczu!
    for (let i = 0; i < bubbles.length; i += 1) {
      if (Math.hypot(bubbles[i].x - target.x, bubbles[i].y - target.y) <= bubbleR * 2.9) {
        visited.add(i);
      }
    }
  }

  const toRemove = [...visited].sort((a, b) => b - a);
  let totalRemoved = 0;
  for (let i = 0; i < toRemove.length; i += 1) {
    bubbles.splice(toRemove[i], 1);
    totalRemoved += 1;
  }

  api.hit({
    points: hitFusion ? 3 : Math.min(5, totalRemoved),
    x: target.x,
    isFusion: hitFusion,
    isCrowded: target.channel === 'right'
  });
  api.flash(hitFusion ? 'fusion' : 'hit');
  return totalRemoved;
}

function popFusionSplash(cx, cy, api) {
  const blastR = bubbleR * 3.0;
  let removed = 0;
  for (let i = bubbles.length - 1; i >= 0; i -= 1) {
    if (Math.hypot(bubbles[i].x - cx, bubbles[i].y - cy) <= blastR) {
      bubbles.splice(i, 1);
      removed += 1;
    }
  }
  api.hit({ points: 3, x: cx, isFusion: true, isCrowded: true });
  api.flash('fusion');
  return removed;
}

function snapShotToCluster(s) {
  // Przymocuj nietrafioną bańkę do najbliższej wolnej pozycji nad strefą zagrożenia
  bubbles.push({
    x: clamp(s.x, WALL_L + bubbleR + 4, WALL_R - bubbleR - 4, CW / 2),
    y: clamp(s.y, TOP_Y + bubbleR, DANGER_Y - bubbleR, TOP_Y + bubbleR * 3),
    r: bubbleR,
    shape: s.shape,
    channel: Math.random() < 0.5 ? 'left' : 'right'
  });

  // Bezpiecznik przeciw zablokowaniu planszy: jeśli jakaś bańka zeszła za nisko, usuń najniższą
  if (bubbles.some((b) => b.y + b.r >= DANGER_Y)) {
    bubbles.sort((a, b) => a.y - b.y);
    while (bubbles.length > 0 && bubbles[bubbles.length - 1].y + bubbles[bubbles.length - 1].r >= DANGER_Y) {
      bubbles.pop();
    }
  }
}

function stepShot(subDt, api) {
  if (!shot) return;
  shot.x += shot.vx * subDt;
  shot.y += shot.vy * subDt;

  // Odbicia od lewej i prawej bandy
  if (shot.x - shot.r < WALL_L) {
    shot.x = WALL_L + shot.r;
    shot.vx = Math.abs(shot.vx);
  } else if (shot.x + shot.r > WALL_R) {
    shot.x = WALL_R - shot.r;
    shot.vx = -Math.abs(shot.vx);
  }

  // Trafienie w sufit
  if (shot.y - shot.r <= TOP_Y) {
    if (shot.isFusion) {
      popFusionSplash(shot.x, TOP_Y + shot.r, api);
    } else {
      snapShotToCluster(shot);
      api.miss({ x: shot.x });
    }
    shot = null;
    return;
  }

  // Kolizja z bańką w suficie
  let hitIdx = -1;
  let bestDist = Infinity;
  for (let i = 0; i < bubbles.length; i += 1) {
    const b = bubbles[i];
    const d = Math.hypot(shot.x - b.x, shot.y - b.y);
    if (d <= shot.r + b.r - 2 && d < bestDist) {
      bestDist = d;
      hitIdx = i;
    }
  }

  if (hitIdx >= 0) {
    const b = bubbles[hitIdx];
    if (shot.isFusion) {
      popFusionSplash(b.x, b.y, api);
    } else if (b.shape === shot.shape || b.channel === 'fusion') {
      popConnectedSameShape(hitIdx, api);
    } else {
      snapShotToCluster(shot);
      api.miss({ x: shot.x, isCrowded: b.channel === 'right' });
      api.flash('col');
    }
    shot = null;
  }
}

function drawBubble(ctx, x, y, r, shape, channel, col) {
  if (channel === 'fusion') {
    drawFusionTarget(ctx, x, y, r, col, shape === 'circle' ? 'star' : shape);
    return;
  }
  const color = channel === 'right' ? col.obstacle : col.target;
  // Czysta bańka z wyraźnym symbolem w środku (maksymalna czytelność dla V=0,4)
  drawCircle(ctx, x, y, r - 1, col.bg, color, 3);
  if (shape === 'circle') {
    drawCircle(ctx, x, y, r * 0.42, color, null);
  } else {
    drawShapeByName(ctx, shape, x, y, r * 0.56, color, null);
  }
}

function drawAimLine(ctx, col) {
  const ang = clamp(aimAngle, -Math.PI + 0.24, -0.24, -Math.PI / 2);
  let px = CANNON_X + Math.cos(ang) * 28;
  let py = CANNON_Y + Math.sin(ang) * 28;
  let vx = Math.cos(ang) * 24;
  let vy = Math.sin(ang) * 24;

  ctx.save();
  try {
    ctx.fillStyle = col.anchor;
    for (let i = 0; i < 16; i += 1) {
      px += vx;
      py += vy;
      if (px - bubbleR < WALL_L) { px = WALL_L + bubbleR; vx = Math.abs(vx); }
      if (px + bubbleR > WALL_R) { px = WALL_R - bubbleR; vx = -Math.abs(vx); }
      if (py < TOP_Y + 12) break;
      if (bubbles.some((b) => Math.hypot(b.x - px, b.y - py) <= bubbleR * 1.9)) break;
      ctx.beginPath();
      ctx.arc(px, py, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } finally {
    ctx.restore();
  }
}

export default {
  id: 'bubbles',
  island: 3,
  paceGroup: 'tactical',
  name: 'Strzelanka Baniek',
  tag: 'Precyzja • Kąt',
  icon: '🫧',
  desc: 'Celuj działkiem w pasujące kształty (L + P) i trafiaj w Bańki Fuzji (+3), aby oczyścić sufit!',
  controls: 'xy',
  defaultDurationSec: 60,

  init(api) {
    bubbleR = Math.round(clamp(23 * clamp(api.sizeMult, 0.85, 1.18, 1), 20, 27, 23));
    shot = null;
    aimAngle = -Math.PI / 2;
    prevSpace = false;
    buildCluster(api);
  },

  onRoundStart() {
    shot = null;
  },

  onPointerDown(x, y, _now, api) {
    aimAngle = clamp(Math.atan2(y - CANNON_Y, x - CANNON_X), -Math.PI + 0.24, -0.24, -Math.PI / 2);
    fireShot(api);
  },

  update(dt, _now, api) {
    // Sterowanie kątem myszą/dotykiem lub klawiaturą
    if (api.input.k.left) aimAngle = clamp(aimAngle - dt * 1.8, -Math.PI + 0.24, -0.24, aimAngle);
    if (api.input.k.right) aimAngle = clamp(aimAngle + dt * 1.8, -Math.PI + 0.24, -0.24, aimAngle);
    if (api.input.mode === 'mouse' || (api.input.mode === 'touch' && api.input.down)) {
      aimAngle = clamp(Math.atan2(api.input.py - CANNON_Y, api.input.px - CANNON_X), -Math.PI + 0.24, -0.24, -Math.PI / 2);
    }

    const sp = Boolean(api.input.k.space);
    if (sp && !prevSpace) fireShot(api);
    prevSpace = sp;

    if (bubbles.length <= 2) {
      buildCluster(api);
    }

    if (!shot) return;
    const moveDist = Math.hypot(shot.vx, shot.vy) * dt;
    const steps = Math.max(1, Math.min(12, Math.ceil(moveDist / 6)));
    const subDt = dt / steps;
    for (let s = 0; s < steps; s += 1) {
      stepShot(subDt, api);
      if (!shot) break;
    }
  },

  draw(ctx, col) {
    // Neutralne ściany boczne i linia sufitu/zagrożenia (kotwice fuzji obuocznej)
    ctx.save();
    try {
      ctx.strokeStyle = col.anchorStrong;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(WALL_L, TOP_Y); ctx.lineTo(WALL_L, CH - 20);
      ctx.moveTo(WALL_R, TOP_Y); ctx.lineTo(WALL_R, CH - 20);
      ctx.moveTo(WALL_L, TOP_Y); ctx.lineTo(WALL_R, TOP_Y);
      ctx.stroke();

      ctx.strokeStyle = col.anchorSoft;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([8, 10]);
      ctx.beginPath();
      ctx.moveTo(WALL_L + 4, DANGER_Y); ctx.lineTo(WALL_R - 4, DANGER_Y);
      ctx.stroke();
    } finally {
      ctx.restore();
    }

    // Bańki na suficie
    for (let i = 0; i < bubbles.length; i += 1) {
      const b = bubbles[i];
      drawBubble(ctx, b.x, b.y, b.r, b.shape, b.channel, col);
    }

    // Linia celowania
    if (!shot) {
      drawAimLine(ctx, col);
    }

    // Lecący pocisk
    if (shot) {
      drawBubble(ctx, shot.x, shot.y, shot.r, shot.shape, shot.isFusion ? 'fusion' : 'left', col);
    }

    // Neutralna podstawa działka + następna bańka w środku
    drawCircle(ctx, CANNON_X, CANNON_Y, 31, col.bg, col.anchorStrong, 3);
    drawBubble(ctx, CANNON_X, CANNON_Y, bubbleR - 2, nextShape, nextIsFusion ? 'fusion' : 'left', col);
  },

  drawCountdown(ctx, col) {
    ctx.save();
    try {
      ctx.strokeStyle = col.anchorStrong; ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(WALL_L, TOP_Y); ctx.lineTo(WALL_L, CH - 20);
      ctx.moveTo(WALL_R, TOP_Y); ctx.lineTo(WALL_R, CH - 20);
      ctx.stroke();
    } finally { ctx.restore(); }
    for (let i = 0; i < bubbles.length; i += 1) {
      const b = bubbles[i];
      drawBubble(ctx, b.x, b.y, b.r, b.shape, b.channel, col);
    }
    drawCircle(ctx, CANNON_X, CANNON_Y, 31, col.bg, col.anchorStrong, 3);
  },

  drawPreview(ctx, col) {
    drawBubble(ctx, 290, 150, 24, 'star', 'left', col);
    drawBubble(ctx, 350, 150, 24, 'star', 'right', col);
    drawBubble(ctx, 410, 150, 24, 'diamond', 'fusion', col);
    drawBubble(ctx, 470, 150, 24, 'circle', 'left', col);
    drawBubble(ctx, 530, 150, 24, 'circle', 'right', col);
    drawCircle(ctx, CANNON_X, CANNON_Y, 30, col.bg, col.anchorStrong, 3);
    drawBubble(ctx, CANNON_X, CANNON_Y, 21, 'star', 'left', col);
  }
};
