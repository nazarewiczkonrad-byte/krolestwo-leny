/**
 * Królestwo Leny v9.0 — „Game Feel” dla Gier Akcji (Hit-Stop, Cyferki, Finał 10s ×2, Rekord NA ŻYWO)
 * Krok 7 | 100% klinicznie czyste dla R/G (zero białych błysków/glow) | WYŁĄCZONE w 9 grach badawczych PL
 */

import { clamp } from './storage.js';

const MAX_POPUPS = 14;
const MAX_RINGS = 8;
const HIT_STOP_COOLDOWN_MS = 180;

export function createGameFeel({
  isPlGame = false,
  isParentDuelTurn = false,
  versusParent = false,
  bestScore = 0,
  roundSec = 45,
  CW = 820,
  CH = 520,
  hudBadgeEl = null,
  onNewRecord = null,
  onRushStart = null
} = {}) {
  const active = !Boolean(isPlGame);
  const canRush = active && !versusParent && !isParentDuelTurn && roundSec >= 25;
  const canRecord = active && !isParentDuelTurn && Number(bestScore) > 0;
  const prevBest = Math.max(0, Math.floor(Number(bestScore) || 0));

  const popups = [];
  const rings = [];

  let combo = 0;
  let hitStopRemainingSec = 0;
  let lastHitStopAtMs = 0;
  let rushActive = false;
  let rushAnnounced = false;
  let recordBroken = false;

  function addPopup(x, y, text, isAccent = false, scale = 1) {
    if (!active) return;
    if (popups.length >= MAX_POPUPS) popups.shift();
    popups.push({
      x: clamp(x, 48, CW - 48, CW / 2),
      y: clamp(y, 64, CH - 42, CH / 2),
      vy: -56,
      life: 0.72,
      maxLife: 0.72,
      text: String(text || '').slice(0, 14),
      isAccent: Boolean(isAccent),
      scale: clamp(scale, 0.85, 1.45, 1)
    });
  }

  function addRing(x, y, isAccent = false) {
    if (!active) return;
    if (rings.length >= MAX_RINGS) rings.shift();
    rings.push({
      x: clamp(x, 28, CW - 28, CW / 2),
      y: clamp(y, 44, CH - 24, CH / 2),
      r: 10,
      maxR: isAccent ? 56 : 38,
      life: 0.24,
      maxLife: 0.24,
      isAccent: Boolean(isAccent)
    });
  }

  function triggerHitStop(ms = 24) {
    if (!active) return;
    const now = typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now();
    if (now - lastHitStopAtMs < HIT_STOP_COOLDOWN_MS) return;
    lastHitStopAtMs = now;
    hitStopRemainingSec = Math.max(hitStopRemainingSec, clamp(ms / 1000, 0.015, 0.036, 0.024));
  }

  function getPointMultiplier(remainingSec) {
    if (!canRush) return 1;
    return remainingSec <= 10 && remainingSec > 0 ? 2 : 1;
  }

  function onHit({ x = CW / 2, y = CH / 2, points = 1, isFusion = false, remainingSec = roundSec } = {}) {
    if (!active) return { combo: 0, multiplier: 1, boostedPoints: points };
    combo += 1;
    const mult = getPointMultiplier(remainingSec);
    const boostedPoints = Math.max(1, Math.round((Number(points) || 1) * mult));

    const label = isFusion
      ? `FUZJA +${boostedPoints}!`
      : (combo >= 4 && combo % 2 === 0 ? `×${combo} +${boostedPoints}` : `+${boostedPoints}`);
    const isAccent = isFusion || combo >= 5 || mult > 1;
    const scale = isFusion ? 1.28 : (combo >= 5 ? 1.15 : 1.0);

    addPopup(x, y - 14, label, isAccent, scale);
    addRing(x, y, isAccent);

    if (isFusion) triggerHitStop(30);
    else if (combo >= 3 && (combo === 3 || combo % 4 === 0)) triggerHitStop(22);

    return { combo, multiplier: mult, boostedPoints };
  }

  function onMiss() {
    combo = 0;
  }

  function consumeHitStop(dt) {
    if (!active || hitStopRemainingSec <= 0) return false;
    hitStopRemainingSec = Math.max(0, hitStopRemainingSec - Math.min(0.04, Math.max(0, dt)));
    return true;
  }

  function update(dt, remainingSec, liveScore = 0) {
    if (!active) return;
    const safeDt = Math.min(0.04, Math.max(0, dt));

    const nextRush = canRush && remainingSec <= 10 && remainingSec > 0;
    if (nextRush && !rushAnnounced) {
      rushAnnounced = true;
      rushActive = true;
      addPopup(CW / 2, CH * 0.34, 'FINAŁ ×2!', true, 1.38);
      onRushStart?.();
    } else if (!nextRush) {
      rushActive = false;
    }

    if (canRecord && !recordBroken && liveScore > prevBest) {
      recordBroken = true;
      addPopup(CW / 2, CH * 0.25, 'NOWY REKORD!', true, 1.32);
      onNewRecord?.(liveScore);
    }

    for (let i = popups.length - 1; i >= 0; i -= 1) {
      const p = popups[i];
      p.life -= safeDt;
      if (p.life <= 0) { popups.splice(i, 1); continue; }
      p.y += p.vy * safeDt;
      p.vy *= Math.exp(-2.8 * safeDt);
    }

    for (let i = rings.length - 1; i >= 0; i -= 1) {
      const r = rings[i];
      r.life -= safeDt;
      if (r.life <= 0) { rings.splice(i, 1); continue; }
      const prog = 1 - r.life / r.maxLife;
      r.r = 10 + (r.maxR - 10) * prog;
    }
  }

  function updateHud(liveScore = 0) {
    if (!hudBadgeEl || !active) return;
    if (recordBroken) {
      hudBadgeEl.className = 'kl-eng-gf kl-eng-gf-rec';
      hudBadgeEl.textContent = rushActive ? '🔥 REKORD • ×2' : '🔥 REKORD!';
      hudBadgeEl.classList.remove('hidden');
    } else if (rushActive) {
      hudBadgeEl.className = 'kl-eng-gf kl-eng-gf-rush';
      hudBadgeEl.textContent = '⚡ FINAŁ ×2';
      hudBadgeEl.classList.remove('hidden');
    } else if (canRecord && prevBest > 0) {
      hudBadgeEl.className = 'kl-eng-gf kl-eng-gf-best';
      hudBadgeEl.textContent = `🏆 ${prevBest}`;
      hudBadgeEl.classList.remove('hidden');
    } else if (combo >= 3) {
      hudBadgeEl.className = 'kl-eng-gf kl-eng-gf-best';
      hudBadgeEl.textContent = `×${combo}`;
      hudBadgeEl.classList.remove('hidden');
    } else {
      hudBadgeEl.classList.add('hidden');
      hudBadgeEl.textContent = '';
    }
    void liveScore;
  }

  function draw(ctx, palette) {
    if (!active || !ctx || !palette) return;
    if (!rings.length && !popups.length) return;

    ctx.save();
    try {
      // Czyste kanałowe pierścienie (ZERO blur/glow/białych błysków!)
      for (let i = 0; i < rings.length; i += 1) {
        const rg = rings[i];
        const alpha = clamp(rg.life / rg.maxLife, 0, 0.9, 0);
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = rg.isAccent ? palette.anchorStrong : palette.target;
        ctx.lineWidth = rg.isAccent ? 3.5 : 2.5;
        ctx.beginPath();
        ctx.arc(rg.x, rg.y, rg.r, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Czyste cyferki w kolorze kanału Oka Lewego (target) lub neutralnej kotwicy fuzji (anchorStrong)
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let i = 0; i < popups.length; i += 1) {
        const p = popups[i];
        const prog = 1 - p.life / p.maxLife;
        const popScale = p.scale * (prog < 0.18 ? 0.78 + (prog / 0.18) * 0.42 : 1.0);
        ctx.globalAlpha = clamp(p.life / (p.maxLife * 0.45), 0, 1, 1);
        ctx.fillStyle = p.isAccent ? palette.anchorStrong : palette.target;
        ctx.font = `900 ${Math.round(20 * popScale)}px system-ui, -apple-system, sans-serif`;
        ctx.fillText(p.text, p.x, p.y);
      }
    } finally {
      ctx.restore();
    }
  }

  return {
    isActive: () => active,
    isRush: () => rushActive,
    isRecordBroken: () => recordBroken,
    getCombo: () => combo,
    getPointMultiplier,
    onHit,
    onMiss,
    consumeHitStop,
    update,
    updateHud,
    draw
  };
}
