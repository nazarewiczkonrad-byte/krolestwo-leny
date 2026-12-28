/**
 * Królestwo Leny — Ukryta telemetria wzrokowa, 1–3 gwiazdki i detektor AFK
 * Krok 1.4 | Czysty ES Module
 *
 * Zgodnie z planem v3.1 (Sekcje 6, 7.1, 8.2):
 * - Auto-wykrywanie: timeOfDay (rano/popoludnie/wieczor), isWeekend, deviceType (PC/Dotyk)
 * - 1–3 Gwiazdki: 1⭐ >=50%, 2⭐ >=70% & <=3 kol., 3⭐ >=85% & <=1 kol.
 * - Ochrona AFK: >=3 akcje oraz max bezczynność <=15 s (reflex/saccade) lub <=22 s (tactical)
 * - Ukryte metryki: avg/median/SD czasu reakcji, strefy L/Ś/P, lateDropPct, fuzja, crowding, balanceIndex
 */

import { clamp, STORAGE_LIMITS } from './storage.js';
import { CW } from './optics.js';

export function getTimeOfDay(date = new Date()) {
  const h = date.getHours();
  if (h >= 5 && h <= 11) return 'rano';
  if (h >= 12 && h <= 17) return 'popoludnie';
  return 'wieczor';
}

export function isWeekendDate(date = new Date()) {
  const d = date.getDay();
  return d === 0 || d === 6;
}

export function formatDateTimeLocalPL(date = new Date()) {
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yyyy = date.getFullYear();
  const hh = String(date.getHours()).padStart(2, '0');
  const mi = String(date.getMinutes()).padStart(2, '0');
  const ss = String(date.getSeconds()).padStart(2, '0');
  return `${dd}.${mm}.${yyyy}, ${hh}:${mi}:${ss}`;
}

export function detectDeviceType(primaryInputMode = null) {
  if (primaryInputMode === 'touch') return 'Dotyk';
  if (primaryInputMode === 'mouse' || primaryInputMode === 'keyboard') return 'PC';
  if (typeof window === 'undefined') return 'PC';
  const hasTouch = 'ontouchstart' in window || (navigator.maxTouchPoints || 0) > 0;
  const coarse = Boolean(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
  return (hasTouch && coarse) ? 'Dotyk' : 'PC';
}

/**
 * Próg AFK zależny od grupy tempa gry (Sekcja 6.6).
 */
export function getAfkThresholdSec(paceGroup) {
  return paceGroup === 'tactical' ? 22 : 15;
}

/**
 * System 1–3 Gwiazdek (Sekcja 8.2):
 * 1⭐: >=50% (otwiera kolejny poziom)
 * 2⭐: >=70% i <=3 kolizje
 * 3⭐: >=85% i <=1 kolizja
 */
export function computeStarsEarned({ accuracyPct, collisions, isValidActive = true }) {
  if (!isValidActive) return 0;
  const acc = clamp(accuracyPct, 0, 100, 0);
  const col = Math.max(0, Math.floor(Number(collisions) || 0));
  if (acc >= 85 && col <= 1) return 3;
  if (acc >= 70 && col <= 3) return 2;
  if (acc >= 50) return 1;
  return 0;
}

function safePct(hits, total) {
  if (!total || total <= 0) return null;
  return Math.round(clamp((hits / total) * 100, 0, 100, 0));
}

function computeRtStats(values) {
  if (!Array.isArray(values) || values.length === 0) {
    return { avg: null, median: null, std: null };
  }
  const n = values.length;
  let sum = 0;
  for (let i = 0; i < n; i += 1) sum += values[i];
  const avgRaw = sum / n;

  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(n / 2);
  const medianRaw = n % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;

  let sqDiffSum = 0;
  for (let i = 0; i < n; i += 1) {
    const diff = values[i] - avgRaw;
    sqDiffSum += diff * diff;
  }
  const stdRaw = Math.sqrt(Math.max(0, sqDiffSum / n));

  return {
    avg: Math.round(avgRaw),
    median: Math.round(medianRaw),
    std: Math.round(stdRaw)
  };
}

function createSessionId() {
  const rand = Math.random().toString(36).slice(2, 8);
  return `s_${Date.now()}_${rand}`;
}

/**
 * Tworzy lekki rejestrator telemetrii dla pojedynczej rundy gry.
 */
export function createRoundTelemetry(meta = {}) {
  const paceGroup = ['reflex', 'saccade', 'tactical'].includes(meta.paceGroup)
    ? meta.paceGroup
    : 'reflex';
  const afkThresholdMs = getAfkThresholdSec(paceGroup) * 1000;

  let roundStartMs = 0;
  let pausedAtMs = null;
  let totalPausedMs = 0;
  let aborted = false;

  // Śledzenie aktywności (AFK) i typu wejścia
  let actionCount = 0;
  let lastActionMs = 0;
  let maxIdleMs = 0;
  let touchActions = 0;
  let pcActions = 0;

  // Wyniki główne
  let hits = 0;
  let misses = 0;
  let collisions = 0;
  let score = 0;
  let combo = 0;
  let maxCombo = 0;

  // Ukryte metryki
  const reactionTimes = [];
  const zones = {
    left: { hits: 0, total: 0 },
    center: { hits: 0, total: 0 },
    right: { hits: 0, total: 0 }
  };
  const halves = {
    early: { hits: 0, total: 0 },
    late: { hits: 0, total: 0 }
  };
  let fusionHits = 0;
  let fusionTotal = 0;
  let crowdingHits = 0;
  let crowdingTotal = 0;

  function effectiveNow(nowMs = performance.now()) {
    const base = pausedAtMs !== null ? pausedAtMs : nowMs;
    return Math.max(0, base - totalPausedMs);
  }

  function zoneKeyForX(x) {
    const cx = Number.isFinite(x) ? x : CW / 2;
    if (cx < CW / 3) return 'left';
    if (cx <= (CW * 2) / 3) return 'center';
    return 'right';
  }

  function startRound(nowMs = performance.now()) {
    roundStartMs = nowMs;
    pausedAtMs = null;
    totalPausedMs = 0;
    aborted = false;
    actionCount = 0;
    lastActionMs = effectiveNow(nowMs);
    maxIdleMs = 0;
  }

  function pause(nowMs = performance.now()) {
    if (pausedAtMs === null) {
      const eff = effectiveNow(nowMs);
      if (lastActionMs > 0) {
        maxIdleMs = Math.max(maxIdleMs, Math.max(0, eff - lastActionMs));
      }
      pausedAtMs = nowMs;
    }
  }

  function resume(nowMs = performance.now()) {
    if (pausedAtMs !== null) {
      totalPausedMs += Math.max(0, nowMs - pausedAtMs);
      pausedAtMs = null;
      lastActionMs = effectiveNow(nowMs);
    }
  }

  function markAborted() {
    aborted = true;
  }

  function recordAction(nowMs = performance.now(), inputType = null) {
    const eff = effectiveNow(nowMs);
    if (lastActionMs > 0) {
      maxIdleMs = Math.max(maxIdleMs, Math.max(0, eff - lastActionMs));
    }
    lastActionMs = eff;
    actionCount += 1;

    if (inputType === 'touch') touchActions += 1;
    else if (inputType === 'mouse' || inputType === 'keyboard') pcActions += 1;
  }

  function recordReaction(rtMs) {
    const val = Number(rtMs);
    if (Number.isFinite(val) && val >= 40 && val <= 15000) {
      reactionTimes.push(Math.round(val));
    }
  }

  function recordHit(opts = {}) {
    const pts = Number.isFinite(opts.points) ? opts.points : 1;
    hits += 1;
    score += Math.max(0, pts);
    combo += 1;
    if (combo > maxCombo) maxCombo = combo;

    const zk = zoneKeyForX(opts.x);
    zones[zk].hits += 1;
    zones[zk].total += 1;

    const half = (Number.isFinite(opts.elapsedRatio) && opts.elapsedRatio >= 0.5) ? 'late' : 'early';
    halves[half].hits += 1;
    halves[half].total += 1;

    if (opts.isFusion) {
      fusionHits += 1;
      fusionTotal += 1;
    }
    if (opts.isCrowded) {
      crowdingHits += 1;
      crowdingTotal += 1;
    }
    if (opts.rtMs !== undefined && opts.rtMs !== null) {
      recordReaction(opts.rtMs);
    }
  }

  function recordMiss(opts = {}) {
    misses += 1;
    combo = 0;

    const zk = zoneKeyForX(opts.x);
    zones[zk].total += 1;

    const half = (Number.isFinite(opts.elapsedRatio) && opts.elapsedRatio >= 0.5) ? 'late' : 'early';
    halves[half].total += 1;

    if (opts.isFusion) fusionTotal += 1;
    if (opts.isCrowded) crowdingTotal += 1;
  }

  function recordCollision(opts = {}) {
    collisions += 1;
    combo = 0;
    const pen = Math.max(0, Number(opts.penaltyPoints) || 0);
    if (pen > 0) score = Math.max(0, score - pen);
  }

  function getAfkStatus(nowMs = performance.now()) {
    const eff = effectiveNow(nowMs);
    const currentIdleMs = lastActionMs > 0 ? Math.max(0, eff - lastActionMs) : 0;
    const worstIdleMs = Math.max(maxIdleMs, currentIdleMs);
    return {
      isAfk: currentIdleMs > afkThresholdMs,
      idleSec: Number((currentIdleMs / 1000).toFixed(1)),
      maxIdleSec: Number((worstIdleMs / 1000).toFixed(1)),
      thresholdSec: afkThresholdMs / 1000,
      actionCount
    };
  }

  function validateActiveRound(nowMs = performance.now()) {
    if (aborted) {
      return { valid: false, reason: 'Runda została przerwana przed zakończeniem.' };
    }
    const status = getAfkStatus(nowMs);
    if (status.actionCount < 3) {
      return {
        valid: false,
        reason: 'Brak aktywności w rundzie (wykryto mniej niż 3 ruchy/kliknięcia) — wynik nie został zapisany.'
      };
    }
    if (status.maxIdleSec > status.thresholdSec) {
      return {
        valid: false,
        reason: `Wykryto długą bezczynność (${status.maxIdleSec} s > ${status.thresholdSec} s) — wynik nie został zapisany.`
      };
    }
    return { valid: true, reason: null };
  }

  function getLiveStats() {
    const attempts = hits + misses;
    const accuracyPct = attempts > 0 ? Math.round((hits / attempts) * 100) : 0;
    return { hits, misses, collisions, score, combo, maxCombo, accuracyPct, fusionHits };
  }

  /**
   * Buduje kompletny 33-polowy rekord sesji (Sekcja 7.1 planu v3.1).
   */
  function finalize(finalOpts = {}) {
    const nowDate = new Date();
    const nowMs = finalOpts.nowMs ?? performance.now();
    const validation = validateActiveRound(nowMs);

    const plannedSec = Math.max(1, Math.round(Number(finalOpts.durationSec || meta.durationSec) || 45));
    const attempts = hits + misses;
    const accuracyPct = attempts > 0 ? Math.round((hits / attempts) * 100) : 0;
    const hitsPerMin = Number(((hits / plannedSec) * 60).toFixed(1));
    const rtStats = computeRtStats(reactionTimes);

    const leftFieldAcc = safePct(zones.left.hits, zones.left.total);
    const centerFieldAcc = safePct(zones.center.hits, zones.center.total);
    const rightFieldAcc = safePct(zones.right.hits, zones.right.total);

    const earlyAcc = halves.early.total >= 2 ? safePct(halves.early.hits, halves.early.total) : null;
    const lateAcc = halves.late.total >= 2 ? safePct(halves.late.hits, halves.late.total) : null;
    const lateDropPct = (earlyAcc !== null && lateAcc !== null) ? (earlyAcc - lateAcc) : null;

    const fusionCatchPct = safePct(fusionHits, fusionTotal);
    const crowdingAccPct = safePct(crowdingHits, crowdingTotal);

    const collisionFreeScore = clamp(100 - collisions * 12, 0, 100, 100);
    const balanceRaw = fusionCatchPct !== null
      ? (0.55 * accuracyPct + 0.25 * fusionCatchPct + 0.20 * collisionFreeScore)
      : (0.75 * accuracyPct + 0.25 * collisionFreeScore);
    const balanceIndex = Math.round(clamp(balanceRaw, 0, 100, 0));

    const starsEarned = computeStarsEarned({
      accuracyPct,
      collisions,
      isValidActive: validation.valid
    });

    const primaryInput = touchActions > pcActions
      ? 'touch'
      : (pcActions > 0 ? 'mouse' : null);

    const sessionRecord = {
      id: createSessionId(),
      patientTag: 'corka_8',
      timestamp: nowDate.toISOString(),
      dateTimeLocal: formatDateTimeLocalPL(nowDate),
      hourLocal: nowDate.getHours(),
      deviceType: detectDeviceType(primaryInput),
      timeOfDay: getTimeOfDay(nowDate),
      isWeekend: isWeekendDate(nowDate),
      pxPerMm: Number(clamp(meta.pxPerMm, STORAGE_LIMITS.MIN_PX_PER_MM, STORAGE_LIMITS.MAX_PX_PER_MM, 3.78).toFixed(2)),
      gameId: String(meta.gameId || 'unknown'),
      gameName: String(meta.gameName || 'Minigra'),
      paceGroup,
      level: Math.round(clamp(meta.level, STORAGE_LIMITS.MIN_LEVEL, STORAGE_LIMITS.MAX_LEVEL, 1)),
      durationSec: plannedSec,
      starsEarned,
      rightEyeContrast: Math.round(clamp(meta.rightEyeContrast, STORAGE_LIMITS.MIN_CONTRAST, STORAGE_LIMITS.MAX_CONTRAST, 60)),
      targetContrastPct: Math.round(clamp(meta.targetContrastPct, 50, 100, 100)),
      profileName: String(meta.profileName || 'Mój główny profil (Skalibrowany)'),
      bgMode: meta.bgMode === 'light' ? 'light' : 'dark',
      rolesSwapped: Boolean(meta.rolesSwapped),
      hits,
      misses,
      collisions,
      maxCombo,
      score,
      accuracyPct,
      hitsPerMin,
      avgReactionMs: rtStats.avg,
      medianReactionMs: rtStats.median,
      reactionStdMs: rtStats.std,
      leftFieldAcc,
      centerFieldAcc,
      rightFieldAcc,
      lateDropPct,
      fusionCatchPct,
      crowdingAccPct,
      balanceIndex,
      fatigue: Math.round(clamp(finalOpts.fatigue, 1, 5, 1)),
      note: String(finalOpts.note || '').trim().slice(0, 200),
      synced: false
    };

    return {
      valid: validation.valid,
      reason: validation.reason,
      fusionHits,
      actionCount,
      session: sessionRecord
    };
  }

  return {
    startRound,
    pause,
    resume,
    markAborted,
    recordAction,
    recordReaction,
    recordHit,
    recordMiss,
    recordCollision,
    getAfkStatus,
    validateActiveRound,
    getLiveStats,
    finalize
  };
}
