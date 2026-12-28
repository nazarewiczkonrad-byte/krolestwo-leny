/**
 * Królestwo Leny — Ukryta telemetria wzrokowa, gwiazdki R/G + Staircase PL i filtr jakości
 * Krok 6.3 (v4.0 PRO) | Zero zmian SQL (wszystkie nowe pola trafiają do payload jsonb!)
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
  const p = (n) => String(n).padStart(2, '0');
  return `${p(date.getDate())}.${p(date.getMonth() + 1)}.${date.getFullYear()}, ${p(date.getHours())}:${p(date.getMinutes())}:${p(date.getSeconds())}`;
}

export function detectDeviceType(primaryInputMode = null) {
  if (primaryInputMode === 'touch') return 'Dotyk';
  if (primaryInputMode === 'mouse' || primaryInputMode === 'keyboard') return 'PC';
  if (typeof window === 'undefined') return 'PC';
  const hasTouch = 'ontouchstart' in window || (navigator.maxTouchPoints || 0) > 0;
  const coarse = Boolean(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
  return (hasTouch && coarse) ? 'Dotyk' : 'PC';
}

export function getAfkThresholdSec(paceGroup) {
  return paceGroup === 'tactical' ? 22 : 15;
}

/**
 * System 1–3 Gwiazdek (v4.0 PRO):
 * - 'standard' (R/G + gry akcji): 1⭐ >=50%, 2⭐ >=70% & <=3 kol., 3⭐ >=85% & <=1 kol.
 * - 'staircase' (gry PL 2-down/1-up zbieżne do ~70.7%):
 *     1⭐ >=48% (min 6 prób), 2⭐ >=62%, 3⭐ >=70% LUB nowy/wyrównany próg PB przy >=60%!
 */
export function computeStarsEarned({
  accuracyPct,
  collisions = 0,
  isValidActive = true,
  scoringMode = 'standard',
  trials = 0,
  improvedThreshold = false,
  dataQuality = 'ok'
}) {
  if (!isValidActive || dataQuality === 'low_attention') return 0;
  const acc = clamp(accuracyPct, 0, 100, 0);

  if (scoringMode === 'staircase') {
    if (trials < 6) return 0;
    if (acc >= 70 || (improvedThreshold && acc >= 60)) return 3;
    if (acc >= 62) return 2;
    if (acc >= 48) return 1;
    return 0;
  }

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
  if (!Array.isArray(values) || !values.length) return { avg: null, median: null, std: null };
  const n = values.length;
  const avgRaw = values.reduce((a, b) => a + b, 0) / n;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(n / 2);
  const medianRaw = n % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  const sqDiff = values.reduce((a, v) => a + (v - avgRaw) * (v - avgRaw), 0);
  return { avg: Math.round(avgRaw), median: Math.round(medianRaw), std: Math.round(Math.sqrt(Math.max(0, sqDiff / n))) };
}

function createSessionId() {
  return `s_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function createRoundTelemetry(meta = {}) {
  const therapyMode = meta.therapyMode === 'patch' ? 'patch' : 'dichoptic';
  const scoringMode = meta.scoringMode === 'staircase' ? 'staircase' : 'standard';
  const isPlGame = Boolean(meta.isPlGame);
  const plChoicesCount = Math.max(2, Math.round(Number(meta.plChoicesCount) || 4));
  const paceGroup = ['reflex', 'saccade', 'tactical'].includes(meta.paceGroup) ? meta.paceGroup : 'reflex';
  const afkThresholdMs = getAfkThresholdSec(paceGroup) * 1000;

  let pausedAtMs = null;
  let totalPausedMs = 0;
  let aborted = false;
  let actionCount = 0;
  let lastActionMs = 0;
  let maxIdleMs = 0;
  let touchActions = 0;
  let pcActions = 0;

  let hits = 0; let misses = 0; let collisions = 0; let score = 0; let combo = 0; let maxCombo = 0;
  const reactionTimes = [];
  const zones = { left: { hits: 0, total: 0 }, center: { hits: 0, total: 0 }, right: { hits: 0, total: 0 } };
  const halves = { early: { hits: 0, total: 0 }, late: { hits: 0, total: 0 } };
  let fusionHits = 0; let fusionTotal = 0; let crowdingHits = 0; let crowdingTotal = 0;

  const effectiveNow = (nowMs = performance.now()) => Math.max(0, (pausedAtMs !== null ? pausedAtMs : nowMs) - totalPausedMs);
  const zoneKey = (x) => { const cx = Number.isFinite(x) ? x : CW / 2; return cx < CW / 3 ? 'left' : (cx <= (CW * 2) / 3 ? 'center' : 'right'); };

  function startRound(nowMs = performance.now()) {
    pausedAtMs = null; totalPausedMs = 0; aborted = false; actionCount = 0; lastActionMs = effectiveNow(nowMs); maxIdleMs = 0;
  }

  function pause(nowMs = performance.now()) {
    if (pausedAtMs === null) {
      const eff = effectiveNow(nowMs);
      if (lastActionMs > 0) maxIdleMs = Math.max(maxIdleMs, Math.max(0, eff - lastActionMs));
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

  function markAborted() { aborted = true; }

  function recordAction(nowMs = performance.now(), inputType = null) {
    const eff = effectiveNow(nowMs);
    if (lastActionMs > 0) maxIdleMs = Math.max(maxIdleMs, Math.max(0, eff - lastActionMs));
    lastActionMs = eff;
    actionCount += 1;
    if (inputType === 'touch') touchActions += 1;
    else if (inputType === 'mouse' || inputType === 'keyboard') pcActions += 1;
  }

  function recordReaction(rtMs) {
    const val = Number(rtMs);
    if (Number.isFinite(val) && val >= 40 && val <= 15000) reactionTimes.push(Math.round(val));
  }

  function recordHit(opts = {}) {
    const pts = Number.isFinite(opts.points) ? opts.points : 1;
    hits += 1; score += Math.max(0, pts); combo += 1;
    if (combo > maxCombo) maxCombo = combo;
    const zk = zoneKey(opts.x); zones[zk].hits += 1; zones[zk].total += 1;
    const half = (Number.isFinite(opts.elapsedRatio) && opts.elapsedRatio >= 0.5) ? 'late' : 'early';
    halves[half].hits += 1; halves[half].total += 1;
    if (opts.isFusion) { fusionHits += 1; fusionTotal += 1; }
    if (opts.isCrowded) { crowdingHits += 1; crowdingTotal += 1; }
    if (opts.rtMs !== undefined && opts.rtMs !== null) recordReaction(opts.rtMs);
  }

  function recordMiss(opts = {}) {
    misses += 1; combo = 0;
    const zk = zoneKey(opts.x); zones[zk].total += 1;
    const half = (Number.isFinite(opts.elapsedRatio) && opts.elapsedRatio >= 0.5) ? 'late' : 'early';
    halves[half].total += 1;
    if (opts.isFusion) fusionTotal += 1;
    if (opts.isCrowded) crowdingTotal += 1;
    if (opts.rtMs !== undefined && opts.rtMs !== null) recordReaction(opts.rtMs);
  }

  function recordCollision(opts = {}) {
    collisions += 1; combo = 0;
    const pen = Math.max(0, Number(opts.penaltyPoints) || 0);
    if (pen > 0) score = Math.max(0, score - pen);
  }

  function getAfkStatus(nowMs = performance.now()) {
    const eff = effectiveNow(nowMs);
    const currentIdleMs = lastActionMs > 0 ? Math.max(0, eff - lastActionMs) : 0;
    const worstIdleMs = Math.max(maxIdleMs, currentIdleMs);
    return { isAfk: currentIdleMs > afkThresholdMs, idleSec: Number((currentIdleMs / 1000).toFixed(1)), maxIdleSec: Number((worstIdleMs / 1000).toFixed(1)), thresholdSec: afkThresholdMs / 1000, actionCount };
  }

  function validateActiveRound(nowMs = performance.now()) {
    if (aborted) return { valid: false, reason: 'Runda została przerwana przed zakończeniem.' };
    const status = getAfkStatus(nowMs);
    if (status.actionCount < 3) return { valid: false, reason: 'Brak aktywności w rundzie (<3 ruchy/kliknięcia) — wynik nie został zapisany.' };
    if (status.maxIdleSec > status.thresholdSec) return { valid: false, reason: `Wykryto długą bezczynność (${status.maxIdleSec} s > ${status.thresholdSec} s) — wynik nie został zapisany.` };
    return { valid: true, reason: null };
  }

  function getLiveStats() {
    const attempts = hits + misses;
    return { hits, misses, collisions, score, combo, maxCombo, accuracyPct: attempts > 0 ? Math.round((hits / attempts) * 100) : 0, fusionHits, attempts };
  }

  function finalize(finalOpts = {}) {
    const nowDate = new Date();
    const validation = validateActiveRound(finalOpts.nowMs ?? performance.now());
    const plannedSec = Math.max(1, Math.round(Number(finalOpts.durationSec || meta.durationSec) || 45));
    const attempts = hits + misses;
    const accuracyPct = attempts > 0 ? Math.round((hits / attempts) * 100) : 0;
    const hitsPerMin = Number(((hits / plannedSec) * 60).toFixed(1));
    const rtStats = computeRtStats(reactionTimes);

    const earlyAcc = halves.early.total >= 2 ? safePct(halves.early.hits, halves.early.total) : null;
    const lateAcc = halves.late.total >= 2 ? safePct(halves.late.hits, halves.late.total) : null;
    const fusionCatchPct = safePct(fusionHits, fusionTotal);
    const colFree = clamp(100 - collisions * 12, 0, 100, 100);
    const balanceIndex = Math.round(clamp(
      fusionCatchPct !== null ? (0.55 * accuracyPct + 0.25 * fusionCatchPct + 0.20 * colFree) : (0.75 * accuracyPct + 0.25 * colFree),
      0, 100, 0
    ));

    // Cichy filtr jakości dla gier PL granych bez nadzoru rodzica!
    let dataQuality = 'ok';
    if (isPlGame && validation.valid) {
      const chancePct = 100 / plChoicesCount;
      if (attempts < 6) {
        dataQuality = 'low_attention';
      } else if (rtStats.avg !== null && rtStats.avg < 440 && accuracyPct <= chancePct + 8) {
        dataQuality = 'low_attention';
      }
    }

    const plM = finalOpts.plMetrics || null;
    const plVal = plM && Number.isFinite(Number(plM.value)) && Number(plM.value) > 0 ? Number(Number(plM.value).toFixed(2)) : null;
    const seedVal = Number(meta.plSeedThreshold);
    const improvedThreshold = Boolean(isPlGame && plVal !== null && dataQuality === 'ok' && (!Number.isFinite(seedVal) || seedVal <= 0 || plVal <= seedVal));

    const starsEarned = computeStarsEarned({
      accuracyPct,
      collisions,
      isValidActive: validation.valid,
      scoringMode,
      trials: attempts,
      improvedThreshold,
      dataQuality
    });

    const primaryInput = touchActions > pcActions ? 'touch' : (pcActions > 0 ? 'mouse' : null);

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
      gamma: Number(clamp(meta.gamma, STORAGE_LIMITS.MIN_GAMMA, STORAGE_LIMITS.MAX_GAMMA, 2.2).toFixed(2)),
      distCm: Math.round(clamp(meta.distCm, 25, 100, 55)),
      therapyMode,
      scoringMode,
      isPlGame,
      selfCheckPassed: Boolean(meta.selfCheckPassed),
      plKey: meta.plKey || null,
      plMetricName: plM?.metricName || null,
      plThresholdValue: plVal,
      plCpd: plM && Number.isFinite(Number(plM.cpd)) ? Number(Number(plM.cpd).toFixed(2)) : null,
      dataQuality,
      gameId: String(meta.gameId || 'unknown'),
      gameName: String(meta.gameName || 'Minigra'),
      paceGroup,
      level: Math.round(clamp(meta.level, STORAGE_LIMITS.MIN_LEVEL, STORAGE_LIMITS.MAX_LEVEL, 1)),
      durationSec: plannedSec,
      starsEarned,
      rightEyeContrast: therapyMode === 'patch' ? null : Math.round(clamp(meta.rightEyeContrast, STORAGE_LIMITS.MIN_CONTRAST, STORAGE_LIMITS.MAX_CONTRAST, 60)),
      targetContrastPct: therapyMode === 'patch' ? 100 : Math.round(clamp(meta.targetContrastPct, 50, 100, 100)),
      profileName: therapyMode === 'patch' ? 'Matowa Taśma (Bez R/G)' : String(meta.profileName || 'Mój główny profil (Skalibrowany)'),
      bgMode: meta.bgMode || 'dark',
      rolesSwapped: therapyMode === 'patch' ? false : Boolean(meta.rolesSwapped),
      hits, misses, collisions, maxCombo, score, accuracyPct, hitsPerMin,
      avgReactionMs: rtStats.avg, medianReactionMs: rtStats.median, reactionStdMs: rtStats.std,
      leftFieldAcc: safePct(zones.left.hits, zones.left.total),
      centerFieldAcc: safePct(zones.center.hits, zones.center.total),
      rightFieldAcc: safePct(zones.right.hits, zones.right.total),
      lateDropPct: (earlyAcc !== null && lateAcc !== null) ? (earlyAcc - lateAcc) : null,
      fusionCatchPct,
      crowdingAccPct: safePct(crowdingHits, crowdingTotal),
      balanceIndex,
      fatigue: Math.round(clamp(finalOpts.fatigue, 1, 5, 1)),
      note: String(finalOpts.note || '').trim().slice(0, 200),
      synced: false
    };

    return { valid: validation.valid, reason: validation.reason, fusionHits, actionCount, improvedThreshold, dataQuality, session: sessionRecord };
  }

  return { startRound, pause, resume, markAborted, recordAction, recordReaction, recordHit, recordMiss, recordCollision, getAfkStatus, validateActiveRound, getLiveStats, finalize };
}
