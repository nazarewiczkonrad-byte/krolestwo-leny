/**
 * Gra 23: Połącz Konstelacje (Wyspa 4: Fuzja Obuoczna i Logika)
 * Krok 13.11a (v7.2) | Sprężyste podświetlanie gwiazd, podwójna linia konstelacji i mikro-pop L/P
 *
 * Fuzja Obuoczna:
 * - Kolejne gwiazdy (1, 2, 3...) pojawiają się naprzemiennie dla Oka Lewego (Zielony) i Prawego (Czerwony)
 * - Ostatnia gwiazda jest dwukolorową Gwiazdą Fuzji (+3 pkt)
 * - Połączone odcinki są neutralną kotwicą widoczną dla OBU oczu!
 */

import { clamp } from '../core/storage.js';
import {
  CW,
  CH,
  drawCircle,
  drawStar,
  drawFusionTarget,
  drawMonoTimerRing,
  drawCrosshair,
  spawnPopBurst,
  updateDrawPopBursts
} from '../core/optics.js';

const PAD_X = 88;
const PAD_TOP = 68;
const PAD_BOT = 52;

let nodes = [];
let pops = [];
let nextIdx = 0;
let stepStartedAt = 0;
let stepTtlMs = 5500;
let holdCompleteUntil = 0;
let lastCol = null;
let lastDt = 0.016;

function getStarCount(level) {
  if (level <= 2) return 5;
  if (level <= 5) return 6;
  if (level <= 8) return 7;
  return 8;
}

function getStepTtlMs(level) {
  const table = [7000, 6400, 5900, 5400, 5000, 4600, 4300, 4000, 3750, 3500];
  return table[Math.round(clamp(level, 1, 10, 1)) - 1];
}

function buildConstellation(now, api) {
  const count = getStarCount(api.level);
  stepTtlMs = getStepTtlMs(api.level);
  const r = Math.round(clamp(28 * clamp(api.sizeMult, 0.85, 1.25, 1), 24, 34, 28));
  const minDist = Math.max(98, r * 3.6);

  nodes = [];
  for (let i = 0; i < count; i += 1) {
    let px = CW / 2; let py = CH / 2;
    for (let tries = 0; tries < 40; tries += 1) {
      const cx = PAD_X + Math.random() * (CW - PAD_X * 2);
      const cy = PAD_TOP + Math.random() * (CH - PAD_TOP - PAD_BOT);
      if (nodes.every((n) => Math.hypot(n.x - cx, n.y - cy) >= minDist)) { px = cx; py = cy; break; }
      px = cx; py = cy;
    }

    const isLast = i === count - 1;
    const channel = isLast ? 'fusion' : (i % 2 === 0 ? 'left' : 'right');
    nodes.push({ num: i + 1, x: px, y: py, r: isLast ? r + 3 : r, channel, done: false, doneAt: -999 });
  }

  nextIdx = 0; stepStartedAt = now; holdCompleteUntil = 0;
}

function drawNode(ctx, node, col, isCurrent, timerFrac, now = 999) {
  const doneAge = node.done ? Math.max(0, now - (node.doneAt || -999)) : 999;
  const pop = doneAge < 160 ? 1 + 0.24 * Math.sin((doneAge / 160) * Math.PI) : 1;
  const pulse = node.channel === 'fusion' ? (1 + Math.sin(now * 0.008) * 0.05) : 1;
  const drawR = node.r * pop * pulse;

  if (node.channel === 'fusion') {
    drawFusionTarget(ctx, node.x, node.y, drawR, col, 'star');
  } else {
    const color = node.channel === 'left' ? col.target : col.obstacle;
    drawCircle(ctx, node.x, node.y, drawR, color, node.done ? col.anchorStrong : null, 3);
  }

  ctx.save();
  try {
    ctx.fillStyle = col.bg;
    ctx.font = `900 ${Math.max(18, Math.round(node.r * 0.85))}px system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(String(node.num), node.x, node.y + 1);
  } finally { ctx.restore(); }

  if (isCurrent && !node.done && timerFrac > 0) {
    const ringCol = node.channel === 'right' ? col.obstacle : col.target;
    drawMonoTimerRing(ctx, node.x, node.y, node.r + 8, timerFrac, ringCol, 3.5);
  }
}

export default {
  id: 'constellations',
  island: 4,
  paceGroup: 'tactical',
  name: 'Połącz Konstelacje',
  tag: 'Fuzja • Kolejność',
  icon: '✨',
  desc: 'Łącz kolejno duże gwiazdy (1, 2, 3...) naprzemiennie widoczne dla Oka Lewego i Prawego!',
  controls: 'tap',
  defaultDurationSec: 60,

  init(api) {
    pops = []; lastCol = null; lastDt = 0.016;
    buildConstellation(0, api);
  },

  onRoundStart(now, api) { buildConstellation(now, api); },

  update(dt, now, api) {
    lastDt = dt;
    if (holdCompleteUntil > 0) {
      if (now >= holdCompleteUntil) buildConstellation(now, api);
      return;
    }
    if (nextIdx < nodes.length && now - stepStartedAt >= stepTtlMs) {
      const cur = nodes[nextIdx];
      api.miss({ x: cur.x, isFusion: cur.channel === 'fusion', isCrowded: nodes.length >= 7 });
      api.flash('col');
      stepStartedAt = now;
    }
  },

  onPointerDown(x, y, now, api) {
    if (holdCompleteUntil > 0) return;

    let pickedIdx = -1; let bestDist = Infinity;
    for (let i = 0; i < nodes.length; i += 1) {
      const n = nodes[i]; if (n.done) continue;
      const d = Math.hypot(x - n.x, y - n.y);
      const hitR = i === nextIdx ? n.r + 16 : n.r + 6;
      if (d <= hitR && d < bestDist) { bestDist = d; pickedIdx = i; }
    }
    if (pickedIdx < 0) return;

    const picked = nodes[pickedIdx];
    if (pickedIdx === nextIdx) {
      picked.done = true; picked.doneAt = now;
      const rtMs = Math.round(now - stepStartedAt);
      const isFusion = picked.channel === 'fusion' || pickedIdx >= 1;
      api.hit({ points: picked.channel === 'fusion' ? 3 : 1, x: picked.x, rtMs, isFusion, isCrowded: nodes.length >= 7 });
      api.flash(picked.channel === 'fusion' ? 'fusion' : 'hit');
      if (lastCol) spawnPopBurst(pops, picked.x, picked.y, picked.channel === 'right' ? lastCol.obstacle : lastCol.target, picked.channel === 'fusion' ? 6 : 4);
      nextIdx += 1; stepStartedAt = now;
      if (nextIdx >= nodes.length) holdCompleteUntil = now + 550;
    } else {
      api.miss({ x: picked.x, isCrowded: nodes.length >= 7 });
      api.flash('col');
    }
  },

  draw(ctx, col, api) {
    lastCol = col;
    ctx.save();
    try {
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath();
      let started = false;
      for (let i = 0; i < nodes.length; i += 1) {
        if (!nodes[i].done) break;
        if (!started) { ctx.moveTo(nodes[i].x, nodes[i].y); started = true; }
        else ctx.lineTo(nodes[i].x, nodes[i].y);
      }
      if (started) {
        ctx.strokeStyle = col.anchorSoft; ctx.lineWidth = 7; ctx.stroke();
        ctx.strokeStyle = col.anchorStrong; ctx.lineWidth = 3; ctx.stroke();
      }
    } finally { ctx.restore(); }

    const timerFrac = holdCompleteUntil > 0 ? 0 : clamp(1 - (api.now - stepStartedAt) / stepTtlMs, 0, 1, 0);
    for (let i = 0; i < nodes.length; i += 1) drawNode(ctx, nodes[i], col, i === nextIdx, timerFrac, api.now);

    updateDrawPopBursts(ctx, pops, lastDt);
    if (api.input.mode !== 'touch') drawCrosshair(ctx, api.input.px, api.input.py, 15, col);
  },

  drawCountdown(ctx, col, api) {
    for (let i = 0; i < nodes.length; i += 1) drawNode(ctx, nodes[i], col, false, 0, 999);
    if (api.input.mode !== 'touch') drawCrosshair(ctx, api.input.px, api.input.py, 15, col);
  },

  drawPreview(ctx, col) {
    const sample = [
      { num: 1, x: 220, y: 260, r: 28, channel: 'left', done: true },
      { num: 2, x: 410, y: 170, r: 28, channel: 'right', done: true },
      { num: 3, x: 590, y: 290, r: 30, channel: 'fusion', done: false }
    ];
    ctx.save();
    try { ctx.strokeStyle = col.anchorStrong; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.moveTo(sample[0].x, sample[0].y); ctx.lineTo(sample[1].x, sample[1].y); ctx.stroke(); }
    finally { ctx.restore(); }
    sample.forEach((n, idx) => drawNode(ctx, n, col, idx === 2, 0.72, 999));
    drawStar(ctx, 130, 130, 10, col.anchorSoft, null);
  }
};
