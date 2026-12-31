/**
 * Królestwo Leny v19.4 — Kliniczne Centrum Postępów Terapii Oka Lewego
 * - R/G: C_P/C_L (Hess/Levi Balance Point) + ESI + 14 Gier Wymuszonej Fuzji (w tym Stereo 3D DRDS, Wergencja Δ, Czytanie R/G)
 * - Taśma PL: 9 progów (w tym subpikselowy Vernier do 0.10 mm i Gabor do 1.5%) w 3 ścieżkach + Radar świeżości
 * - Eksport samodzielnego pliku Karta Wizyty HTML/A4 (Share API na Android .apk + druk PDF na PC)
 */

import {
  clamp,
  getTodayKey,
  loadSessions,
  getUnsyncedSessions,
  loadParentConfig,
  saveParentConfig,
  getActiveProfile,
  loadDeviceCalibration,
  loadPetState,
  addClinicalEvent,
  deleteClinicalEvent
} from './storage.js';
import { isParentUnlocked, openPinModal, computeParentAlerts } from './settings.js';
import {
  isCloudConfigured,
  isParentCloudSignedIn,
  fetchCloudSessions,
  pushRemoteParentConfig,
  syncPetState,
  syncAll
} from './cloud.js';
import { ISLANDS, GAMES_CATALOG, getPatchActionGames } from '../games/registry.js';

// 14 gier R/G wymuszających jednoczesną współpracę Oka Lewego i Prawego
const FORCED_FUSION_IDS = new Set([
  'jumper', 'hockey', 'memory', 'pairs', 'sorter',
  'maze', 'tetris', 'bridge', 'keylock', 'constellations', 'tictactoe',
  'stereo_rds', 'vergence', 'reading_rg'
]);

const GAME_META_MAP = new Map(GAMES_CATALOG.map((g) => [g.id, g]));

const PL_DEFS = Object.freeze([
  { key: 'gabor',    pathway: 'v1',       label: '🌊 Gabor',       unit: '%',   digits: 1, title: 'Łatki Gabora (kontrast)' },
  { key: 'flankers', pathway: 'v1',       label: '🔍 Flankery',    unit: '%',   digits: 1, title: 'Ukryty Prążek (kontrast)' },
  { key: 'hunt',     pathway: 'v1',       label: '🔎 Landolt C',   unit: '%',   digits: 1, title: 'Tropienie Kontrastu' },
  { key: 'vernier',  pathway: 'v1',       label: '📏 Vernier',     unit: ' mm', digits: 2, title: 'Równe Linie (mm)' },
  { key: 'crowding', pathway: 'crowding', label: '🧱 Crowding E',  unit: '×',   digits: 2, title: 'E w Ścisku (odstęp)' },
  { key: 'reading',  pathway: 'crowding', label: '📖 Wykreślanka', unit: '×',   digits: 2, title: 'Czytanie w Ścisku (odstęp)' },
  { key: 'contour',  pathway: 'crowding', label: '🌀 Pierścień',   unit: '%',   digits: 0, title: 'Integracja Konturów' },
  { key: 'mot',      pathway: 'motion',   label: '✨ Świetliki',   unit: ' mm', digits: 1, title: 'Uwaga MOT (dystans mm)' },
  { key: 'motion',   pathway: 'motion',   label: '🌬️ Wiatr RDK',   unit: '%',   digits: 0, title: 'Ruch Globalny (spójność)' }
]);

const BINOC_THRESHOLD_DEFS = Object.freeze([
  { key: 'stereo_rds', label: '🧊 Stereopsja 3D (DRDS)', unit: '"',  digits: 0, lowerBetter: true,  title: 'Stereopsja 3D DRDS (sek. łuku)' },
  { key: 'vergence',   label: '🔭 Zakres Wergencji (Δ)', unit: ' Δ', digits: 0, lowerBetter: false, title: 'Wergencja Fuzyjna (dioptrie pryzm. Δ)' }
]);

const ALL_THRESHOLD_DEFS = Object.freeze([...PL_DEFS, ...BINOC_THRESHOLD_DEFS]);

const PL_PATHWAYS = Object.freeze([
  { id: 'v1',       label: 'V1 • Kontrast i fiksacja' },
  { id: 'crowding', label: 'V2/V4 • Anty-Crowding i czytanie' },
  { id: 'motion',   label: 'MT • Uwaga i ruch globalny' }
]);

const EVENT_KIND_ICONS = Object.freeze({ glasses: '👓', tape: '🩹', visit: '👩‍⚕️', other: '📌' });
const modeOf = (s) => (s?.therapyMode === 'patch' ? 'patch' : 'dichoptic');
const isCleanSession = (s) => Boolean(s && s.dataQuality !== 'low_attention' && Number.isFinite(Number(s.accuracyPct)));
const validForPl = (s) => Boolean(s && s.isPlGame && s.dataQuality !== 'low_attention' && Number.isFinite(Number(s.plThresholdValue)) && Number(s.plThresholdValue) > 0);

function sessionDateKey(s) {
  if (typeof s?.timestamp === 'string' && s.timestamp.length >= 10) return s.timestamp.slice(0, 10);
  return '';
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function safeAvg(nums) {
  const clean = nums.filter((v) => Number.isFinite(v));
  return clean.length ? Math.round(clean.reduce((a, b) => a + b, 0) / clean.length) : null;
}

function safeAvgFloat(nums, digits = 2) {
  const clean = nums.filter((v) => Number.isFinite(v));
  return clean.length ? Number((clean.reduce((a, b) => a + b, 0) / clean.length).toFixed(digits)) : null;
}

function contrastRatioOf(s) {
  if (!s || modeOf(s) !== 'dichoptic') return null;
  const cR = clamp(Number(s.rightEyeContrast) || 60, 20, 100, 60);
  const cL = clamp(Number(s.targetContrastPct) || 100, 50, 100, 100);
  return Number((cR / cL).toFixed(2));
}

function esiOf(s) {
  if (!s || modeOf(s) !== 'dichoptic' || !Number.isFinite(Number(s.accuracyPct))) return null;
  const acc = clamp(Number(s.accuracyPct), 0, 100, 0);
  const ratio = Math.min(1, contrastRatioOf(s) || 0.6);
  const col = Math.max(0, Number(s.collisions) || 0);
  const colFactor = clamp(1 - col * 0.08, 0.4, 1, 1);
  return Math.round(clamp(acc * ratio * colFactor, 0, 100, 0));
}

function masteredContrastOf(list) {
  const ok = list.filter((s) =>
    modeOf(s) === 'dichoptic' && isCleanSession(s)
    && Number(s.accuracyPct) >= 80 && (Number(s.collisions) || 0) <= 2 && (Number(s.fatigue) || 1) <= 3
  );
  if (!ok.length) return null;
  return Math.max(...ok.map((s) => Math.round(clamp(Number(s.rightEyeContrast) || 0, 20, 100, 20))));
}

function splitEarlyLate(chronoList) {
  const n = chronoList.length;
  if (n < 2) return { early: [], late: chronoList, hasPair: false };
  const k = n <= 3 ? 1 : (n <= 5 ? 2 : Math.min(12, Math.floor(n / 3)));
  return { early: chronoList.slice(0, k), late: chronoList.slice(-k), hasPair: true };
}

function formatPlVal(val, plKey) {
  if (!Number.isFinite(Number(val)) || Number(val) <= 0) return '—';
  const n = Number(val);
  const def = ALL_THRESHOLD_DEFS.find((d) => d.key === plKey) || PL_DEFS[0];
  if (def.unit === '%' && n >= 5) return `${Math.round(n)}%`;
  return `${n.toFixed(def.digits)}${def.unit}`;
}

function formatTotalTime(sec) {
  const s = Math.max(0, Math.floor(Number(sec) || 0));
  return `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, '0')} s`;
}

function daysBetweenDateKeys(olderKey, newerKey) {
  if (!olderKey || !newerKey) return null;
  const a = Date.parse(`${olderKey}T12:00:00Z`);
  const b = Date.parse(`${newerKey}T12:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.max(0, Math.round((b - a) / 86400000));
}

function fatigueFace(f) {
  const n = Number(f) || 1;
  return n <= 1 ? '😄 1' : (n === 2 ? '🙂 2' : (n === 3 ? '😐 3' : (n === 4 ? '🥱 4' : '😵 5')));
}

function paceLabel(p) { return p === 'saccade' ? 'Sakkady' : (p === 'tactical' ? 'Taktyczne' : 'Refleks'); }
function timeOfDayLabel(t) { return t === 'rano' ? 'Rano (05–11)' : (t === 'popoludnie' ? 'Popołudnie (12–17)' : 'Wieczór (18–04)'); }

function deltaBadgeHtml(val, unit = '', invert = false, digits = 0) {
  if (val === null || !Number.isFinite(val)) return '<span class="kl-delta-neu">—</span>';
  const eps = digits > 0 ? 0.005 : 0.49;
  if (Math.abs(val) < eps) return `<span class="kl-delta-neu">0${unit}</span>`;
  const good = invert ? val < 0 : val > 0;
  const cls = good ? 'kl-delta-pos' : 'kl-delta-neg';
  return `<span class="${cls}">${val > 0 ? '+' : ''}${val.toFixed(digits)}${unit}</span>`;
}

function summarizeThresholdByDevice(allSessions, plKey, deviceType = null, lowerBetter = true) {
  const chrono = allSessions
    .filter((s) => validForPl(s) && s.plKey === plKey && (!deviceType || (s.deviceType || 'PC') === deviceType))
    .sort((a, b) => String(a.timestamp || '').localeCompare(String(b.timestamp || '')));
  if (!chrono.length) {
    return { count: 0, first: null, latest: null, best: null, delta: null, improvePct: null, lastDate: null };
  }
  const vals = chrono.map((s) => Number(s.plThresholdValue));
  const first = vals[0];
  const latest = vals[vals.length - 1];
  const improvePct = vals.length >= 2 && first > 0
    ? Math.round(((lowerBetter ? (first - latest) : (latest - first)) / first) * 100)
    : null;
  return {
    count: vals.length,
    first,
    latest,
    best: lowerBetter ? Math.min(...vals) : Math.max(...vals),
    delta: vals.length >= 2 ? Number((latest - first).toFixed(2)) : null,
    improvePct,
    lastDate: sessionDateKey(chrono[chrono.length - 1])
  };
}

function computePairedGameProgress(allSessions, mode = 'dichoptic') {
  const clean = allSessions
    .filter((s) => modeOf(s) === mode && isCleanSession(s))
    .sort((a, b) => String(a.timestamp || '').localeCompare(String(b.timestamp || '')));
  const byGame = new Map();
  for (const s of clean) {
    const gid = s.gameId || 'unknown';
    if (!byGame.has(gid)) byGame.set(gid, []);
    byGame.get(gid).push(s);
  }

  const rows = [];
  for (const [gameId, list] of byGame.entries()) {
    if (list.length < 2) continue;
    const k = list.length >= 4 ? 2 : 1;
    const firstSlice = list.slice(0, k);
    const lastSlice = list.slice(-k);
    const meta = GAME_META_MAP.get(gameId);

    const accFirst = safeAvg(firstSlice.map((s) => Number(s.accuracyPct)));
    const accLast = safeAvg(lastSlice.map((s) => Number(s.accuracyPct)));
    const rtFirst = safeAvg(firstSlice.map((s) => Number(s.medianReactionMs)));
    const rtLast = safeAvg(lastSlice.map((s) => Number(s.medianReactionMs)));
    const dropFirst = safeAvg(firstSlice.map((s) => Number(s.lateDropPct)));
    const dropLast = safeAvg(lastSlice.map((s) => Number(s.lateDropPct)));
    const lvlFirst = safeAvgFloat(firstSlice.map((s) => Number(s.level) || 1), 1);
    const lvlLast = safeAvgFloat(lastSlice.map((s) => Number(s.level) || 1), 1);
    const ratioFirst = mode === 'dichoptic' ? safeAvgFloat(firstSlice.map((s) => contrastRatioOf(s)), 2) : null;
    const ratioLast = mode === 'dichoptic' ? safeAvgFloat(lastSlice.map((s) => contrastRatioOf(s)), 2) : null;
    const esiFirst = mode === 'dichoptic' ? safeAvg(firstSlice.map((s) => esiOf(s))) : null;
    const esiLast = mode === 'dichoptic' ? safeAvg(lastSlice.map((s) => esiOf(s))) : null;

    rows.push({
      gameId,
      name: meta?.name || list[list.length - 1]?.gameName || gameId,
      icon: meta?.icon || '🎮',
      isForcedFusion: FORCED_FUSION_IDS.has(gameId),
      count: list.length,
      accFirst, accLast, dAcc: (accFirst !== null && accLast !== null) ? accLast - accFirst : null,
      rtFirst, rtLast, dRt: (rtFirst !== null && rtLast !== null) ? rtLast - rtFirst : null,
      dropFirst, dropLast, dDrop: (dropFirst !== null && dropLast !== null) ? dropLast - dropFirst : null,
      lvlFirst, lvlLast, dLvl: (lvlFirst !== null && lvlLast !== null) ? Number((lvlLast - lvlFirst).toFixed(1)) : null,
      ratioFirst, ratioLast, dRatio: (ratioFirst !== null && ratioLast !== null) ? Number((ratioLast - ratioFirst).toFixed(2)) : null,
      esiFirst, esiLast, dEsi: (esiFirst !== null && esiLast !== null) ? esiLast - esiFirst : null
    });
  }

  rows.sort((a, b) => b.count - a.count);
  return {
    rows,
    gamesCount: rows.length,
    avgDAcc: safeAvgFloat(rows.map((r) => r.dAcc), 1),
    avgDRt: safeAvg(rows.map((r) => r.dRt)),
    avgDRatio: safeAvgFloat(rows.map((r) => r.dRatio), 2),
    avgDEsi: safeAvgFloat(rows.map((r) => r.dEsi), 1),
    avgDLvl: safeAvgFloat(rows.map((r) => r.dLvl), 1),
    avgDDrop: safeAvgFloat(rows.map((r) => r.dDrop), 1)
  };
}

function computeClinicalSummary(allSessions) {
  const today = getTodayKey();
  const rgChrono = allSessions
    .filter((s) => modeOf(s) === 'dichoptic' && isCleanSession(s))
    .sort((a, b) => String(a.timestamp || '').localeCompare(String(b.timestamp || '')));
  const rgSplit = splitEarlyLate(rgChrono);

  const fusionChrono = rgChrono.filter((s) => FORCED_FUSION_IDS.has(s.gameId));
  const fusionSplit = splitEarlyLate(fusionChrono);

  const allCleanChrono = allSessions
    .filter(isCleanSession)
    .sort((a, b) => String(a.timestamp || '').localeCompare(String(b.timestamp || '')));
  const cleanSplit = splitEarlyLate(allCleanChrono);

  const bcpStart = masteredContrastOf(rgSplit.early);
  const bcpNow = masteredContrastOf(rgSplit.late);
  const ratioStart = safeAvgFloat(rgSplit.early.map(contrastRatioOf), 2);
  const ratioNow = safeAvgFloat(rgSplit.late.map(contrastRatioOf), 2);
  const esiStart = safeAvg(rgSplit.early.map(esiOf));
  const esiNow = safeAvg(rgSplit.late.map(esiOf));

  const fusAccStart = safeAvg(fusionSplit.early.map((s) => Number(s.accuracyPct)));
  const fusAccNow = safeAvg(fusionSplit.late.map((s) => Number(s.accuracyPct)));
  const fusRatioNow = safeAvgFloat(fusionSplit.late.map(contrastRatioOf), 2);
  const fusCatchNow = safeAvg(fusionSplit.late.map((s) => Number(s.fusionCatchPct)));

  const dropStart = safeAvg(cleanSplit.early.map((s) => Number(s.lateDropPct)));
  const dropNow = safeAvg(cleanSplit.late.map((s) => Number(s.lateDropPct)));
  const stdStart = safeAvg(cleanSplit.early.map((s) => Number(s.reactionStdMs)));
  const stdNow = safeAvg(cleanSplit.late.map((s) => Number(s.reactionStdMs)));
  const recent14Cutoff = getTodayKey(new Date(Date.now() - 13 * 86400000));
  const recent14 = allSessions.filter((s) => sessionDateKey(s) >= recent14Cutoff);
  const comfortablePct = recent14.length
    ? Math.round((recent14.filter((s) => (Number(s.fatigue) || 1) <= 2).length / recent14.length) * 100)
    : null;
  const diplopiaCount14 = recent14.filter((s) => (Number(s.fatigue) || 1) >= 5).length;

  const plItems = PL_DEFS.map((d) => {
    const pc = summarizeThresholdByDevice(allSessions, d.key, 'PC', true);
    const tch = summarizeThresholdByDevice(allSessions, d.key, 'Dotyk', true);
    const lastDate = [pc.lastDate, tch.lastDate].filter(Boolean).sort().pop() || null;
    const daysSince = lastDate ? daysBetweenDateKeys(lastDate, today) : null;
    const bestImprovePct = [pc.improvePct, tch.improvePct].filter((v) => v !== null);
    const improvePct = bestImprovePct.length ? Math.round(bestImprovePct.reduce((a, b) => a + b, 0) / bestImprovePct.length) : null;
    return { ...d, pc, tch, totalCount: pc.count + tch.count, lastDate, daysSince, improvePct };
  });
  const plImproveAll = [];
  for (const item of plItems) {
    if (item.pc.improvePct !== null) plImproveAll.push(item.pc.improvePct);
    if (item.tch.improvePct !== null) plImproveAll.push(item.tch.improvePct);
  }
  const avgPlImprovePct = safeAvg(plImproveAll);
  const plTestedCount = plItems.filter((i) => i.totalCount > 0).length;
  const plStaleItems = plItems.filter((i) => i.daysSince === null || i.daysSince >= 7);

  const binocThresholds = BINOC_THRESHOLD_DEFS.map((d) => {
    const pc = summarizeThresholdByDevice(allSessions, d.key, 'PC', d.lowerBetter);
    const tch = summarizeThresholdByDevice(allSessions, d.key, 'Dotyk', d.lowerBetter);
    const all = summarizeThresholdByDevice(allSessions, d.key, null, d.lowerBetter);
    return { ...d, pc, tch, all };
  });

  const rgPillars = ISLANDS.filter((isl) => isl.mode === 'dichoptic').map((isl) => {
    const list = rgChrono.filter((s) => GAME_META_MAP.get(s.gameId)?.island === isl.id);
    const sp = splitEarlyLate(list);
    const accStart = safeAvg(sp.early.map((s) => Number(s.accuracyPct)));
    const accNow = safeAvg(sp.late.map((s) => Number(s.accuracyPct)));
    const rtStart = safeAvg(sp.early.map((s) => Number(s.medianReactionMs)));
    const rtNow = safeAvg(sp.late.map((s) => Number(s.medianReactionMs)));
    const rStart = safeAvgFloat(sp.early.map(contrastRatioOf), 2);
    const rNow = safeAvgFloat(sp.late.map(contrastRatioOf), 2);
    const eStart = safeAvg(sp.early.map(esiOf));
    const eNow = safeAvg(sp.late.map(esiOf));
    return {
      id: isl.id, icon: isl.icon, shortName: isl.shortName, name: isl.name, count: list.length,
      accStart, accNow, dAcc: (accStart !== null && accNow !== null) ? accNow - accStart : null,
      rtStart, rtNow, dRt: (rtStart !== null && rtNow !== null) ? rtNow - rtStart : null,
      rStart, rNow, dRatio: (rStart !== null && rNow !== null) ? Number((rNow - rStart).toFixed(2)) : null,
      eStart, eNow, dEsi: (eStart !== null && eNow !== null) ? eNow - eStart : null
    };
  });

  const asymOf = (list) => {
    const l = safeAvg(list.map((s) => Number(s.leftFieldAcc)));
    const c = safeAvg(list.map((s) => Number(s.centerFieldAcc)));
    const r = safeAvg(list.map((s) => Number(s.rightFieldAcc)));
    const asym = (l !== null && r !== null) ? Math.abs(l - r) : null;
    return { l, c, r, asym };
  };
  const fieldStart = asymOf(cleanSplit.early);
  const fieldNow = asymOf(cleanSplit.late);

  const pairedRg = computePairedGameProgress(allSessions, 'dichoptic');
  const pairedPatch = computePairedGameProgress(allSessions, 'patch');

  return {
    rgCount: rgChrono.length,
    fusionCount: fusionChrono.length,
    bcpStart, bcpNow, dBcp: (bcpStart !== null && bcpNow !== null) ? bcpNow - bcpStart : null,
    ratioStart, ratioNow, dRatio: (ratioStart !== null && ratioNow !== null) ? Number((ratioNow - ratioStart).toFixed(2)) : null,
    esiStart, esiNow, dEsi: (esiStart !== null && esiNow !== null) ? esiNow - esiStart : null,
    fusAccStart, fusAccNow, dFusAcc: (fusAccStart !== null && fusAccNow !== null) ? fusAccNow - fusAccStart : null,
    fusRatioNow, fusCatchNow,
    dropStart, dropNow, dDrop: (dropStart !== null && dropNow !== null) ? dropNow - dropStart : null,
    stdStart, stdNow, dStd: (stdStart !== null && stdNow !== null) ? stdNow - stdStart : null,
    comfortablePct, diplopiaCount14,
    plItems, avgPlImprovePct, plTestedCount, plStaleItems,
    binocThresholds,
    rgPillars, fieldStart, fieldNow,
    pairedRg, pairedPatch
  };
}

function ensureCompareStyles() {
  let style = document.getElementById('kl-cmp-styles');
  if (!style) { style = document.createElement('style'); style.id = 'kl-cmp-styles'; document.head.appendChild(style); }
  style.textContent = `
    .kl-cmp-wrap { display:flex; flex-direction:column; gap:12px; width:100%; max-width:1040px; min-width:0; margin:0 auto; padding:4px 0 28px; color:#f8f5ec; box-sizing:border-box; overflow-x:clip; touch-action:manipulation; }
    .kl-cmp-card { width:100%; max-width:100%; min-width:0; box-sizing:border-box; overflow:hidden; background:linear-gradient(155deg,rgba(22,31,58,.90),rgba(13,19,38,.94)); border:1.5px solid rgba(246,206,114,.36); border-radius:18px; padding:14px 16px; box-shadow:0 12px 28px rgba(5,8,22,.42); }
    .kl-cmp-card.patch-accent { border-color:rgba(130,195,255,.44); }
    .kl-cmp-card.clin-accent { border-color:rgba(104,224,158,.52); background:linear-gradient(155deg,rgba(16,40,58,.92),rgba(11,18,38,.95)); }
    .kl-cmp-head { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:10px; margin-bottom:10px; min-width:0; }
    .kl-cmp-title { margin:0; font-size:1.06rem; font-weight:800; color:#ffe39d; }
    .kl-cmp-sub { margin:3px 0 0; font-size:0.82rem; color:#c5d1ec; line-height:1.4; }
    .kl-cmp-kpis { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,155px),1fr)); gap:8px; min-width:0; }
    .kl-cmp-kpis.four { grid-template-columns:repeat(auto-fit,minmax(min(100%,210px),1fr)); }
    .kl-cmp-kpi { min-width:0; background:rgba(10,16,34,.82); border:1px solid rgba(246,206,114,.24); border-radius:13px; padding:10px 11px; box-sizing:border-box; }
    .kl-cmp-kpi.clin { border-color:rgba(104,224,158,.34); }
    .kl-cmp-kpi-k { font-size:0.73rem; color:#aebce0; font-weight:700; }
    .kl-cmp-kpi-v { font-size:1.12rem; font-weight:900; color:#ffe5a3; margin-top:2px; line-height:1.2; }
    .kl-cmp-kpi-s { font-size:0.72rem; color:#b7c8eb; margin-top:3px; line-height:1.35; word-break:break-word; }
    .kl-cmp-row { display:flex; flex-wrap:wrap; gap:7px; align-items:center; max-width:100%; min-width:0; }
    .kl-cmp-pill { appearance:none; padding:5px 10px; border-radius:999px; border:1.5px solid rgba(255,255,255,.18); background:rgba(12,18,36,.8); color:#d5def5; font-size:0.76rem; font-weight:700; cursor:pointer; touch-action:manipulation; }
    .kl-cmp-pill.active { background:linear-gradient(180deg,#f6cc6d,#d3992e); color:#1b1204; border-color:#fff0bd; }
    .kl-cmp-pill.active-patch { background:linear-gradient(180deg,#8ec8ff,#4f91e0); color:#0b182c; border-color:#dceeff; }
    .kl-cmp-select, .kl-cmp-input, .kl-cmp-textarea { max-width:100%; min-width:0; box-sizing:border-box; background:rgba(9,14,30,.88); color:#fff; border:1.5px solid rgba(246,206,114,.35); border-radius:11px; padding:7px 9px; font-size:0.82rem; }
    .kl-cmp-select { flex:1 1 130px; }
    .kl-cmp-input { flex:1 1 145px; }
    .kl-cmp-textarea { width:100%; min-height:78px; resize:vertical; font-family:ui-monospace,Menlo,monospace; font-size:0.79rem; }
    .kl-cmp-btn { appearance:none; border:1.5px solid rgba(246,206,114,.45); background:linear-gradient(180deg,rgba(54,74,128,.9),rgba(30,44,82,.94)); color:#fff9ea; font-weight:700; font-size:0.8rem; padding:7px 11px; border-radius:11px; cursor:pointer; touch-action:manipulation; }
    .kl-cmp-btn:disabled { opacity:.5; cursor:not-allowed; }
    .kl-cmp-btn-gold { background:linear-gradient(180deg,#f3c45f,#cc9129); color:#1c1304; border-color:#ffeaad; }
    .kl-cmp-charts { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,280px),1fr)); gap:11px; min-width:0; }
    .kl-cmp-chart-box { min-width:0; max-width:100%; box-sizing:border-box; overflow:hidden; background:rgba(9,14,30,.76); border:1px solid rgba(255,255,255,.12); border-radius:14px; padding:10px 11px; }
    .kl-cmp-chart-box h4 { margin:0 0 6px; font-size:0.86rem; color:#ffe39d; }
    .kl-cmp-svg { display:block; width:100%; max-width:100%; height:auto; }
    .kl-cmp-zones { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:8px; margin-top:8px; }
    .kl-cmp-zone { min-width:0; background:rgba(10,16,34,.78); border:1px solid rgba(255,255,255,.12); border-radius:12px; padding:9px 7px; text-align:center; }
    .kl-cmp-bar { width:100%; height:8px; border-radius:999px; background:rgba(255,255,255,.1); overflow:hidden; margin-top:5px; }
    .kl-cmp-bar-fill { height:100%; border-radius:999px; background:linear-gradient(90deg,#62d49a,#f5c65b); }
    .kl-cmp-table-wrap { display:block; width:100%; max-width:100%; overflow-x:auto; -webkit-overflow-scrolling:touch; border-radius:11px; border:1px solid rgba(255,255,255,.12); box-sizing:border-box; }
    .kl-cmp-table { width:100%; border-collapse:collapse; font-size:0.77rem; min-width:580px; }
    .kl-cmp-table th, .kl-cmp-table td { padding:6px 8px; text-align:left; border-bottom:1px solid rgba(255,255,255,.08); white-space:nowrap; }
    .kl-cmp-table th { background:rgba(10,15,32,.92); color:#ffe39d; font-weight:800; }
    .kl-cmp-advisor { border-radius:14px; padding:11px 13px; background:rgba(14,22,46,.84); border:1.5px solid rgba(246,206,114,.44); display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:10px; }
    .kl-cmp-paired-banner { border-radius:13px; padding:10px 12px; background:rgba(20,56,42,.36); border:1.5px solid rgba(74,222,128,.45); margin-bottom:10px; font-size:0.82rem; color:#e6fff0; line-height:1.45; }
    .kl-cmp-alert-w { background:rgba(212,112,46,.16); border:1px solid rgba(255,179,97,.48); border-radius:11px; padding:8px 11px; font-size:0.82rem; color:#ffdfb8; margin-bottom:6px; line-height:1.38; }
    .kl-cmp-alert-i { background:rgba(82,145,220,.14); border:1px solid rgba(130,195,255,.38); border-radius:11px; padding:8px 11px; font-size:0.82rem; color:#d8eaff; margin-bottom:6px; line-height:1.38; }
    .kl-ev-chip { display:inline-flex; align-items:center; gap:6px; padding:4px 9px; border-radius:999px; background:rgba(246,206,114,.14); border:1px solid rgba(246,206,114,.38); font-size:0.77rem; color:#ffe7aa; }
    .kl-tag-ff { display:inline-block; padding:1px 6px; border-radius:999px; background:rgba(168,85,247,.26); border:1px solid rgba(192,132,252,.55); color:#f3e8ff; font-size:0.65rem; font-weight:800; margin-left:4px; }
    .kl-pl-path { font-size:0.74rem; font-weight:800; color:#93c5fd; margin:9px 0 6px; text-transform:uppercase; letter-spacing:0.4px; }
    .kl-pl-fresh { display:inline-block; padding:1px 6px; border-radius:999px; font-size:0.66rem; font-weight:800; }
    .kl-pl-fresh.ok { background:rgba(34,197,94,.22); color:#86efac; }
    .kl-pl-fresh.mid { background:rgba(250,204,21,.20); color:#fde047; }
    .kl-pl-fresh.old { background:rgba(251,146,60,.24); color:#fdba74; }
    .kl-pl-fresh.none { background:rgba(148,163,184,.18); color:#cbd5e1; }
    .kl-delta-pos { color:#8cf2ad; font-weight:800; }
    .kl-delta-neg { color:#ff9ea8; font-weight:800; }
    .kl-delta-neu { color:#c7d4f0; font-weight:800; }
    @media (max-width:600px) { .kl-cmp-card { padding:12px; border-radius:15px; } .kl-cmp-title { font-size:0.98rem; } }
    #kl-print-report { display:none; }
    @media print {
      body > *:not(#kl-print-report) { display:none !important; }
      #kl-print-report { display:block !important; background:#fff !important; color:#111 !important; font-family:system-ui,Arial,sans-serif; padding:9mm; font-size:9.8pt; line-height:1.34; }
      #kl-print-report h1 { font-size:14.5pt; margin:0 0 3pt; }
      #kl-print-report h2 { font-size:10.8pt; margin:9pt 0 4pt; border-bottom:1px solid #bbb; padding-bottom:2pt; }
      #kl-print-report table { width:100%; border-collapse:collapse; font-size:8pt; margin-top:4pt; }
      #kl-print-report th, #kl-print-report td { border:1px solid #ccc; padding:2.5pt 4pt; text-align:left; }
      #kl-print-report th { background:#f2f2f2; }
      #kl-print-report .pr-grid { display:grid; grid-template-columns:repeat(4,1fr); gap:6pt; margin-top:4pt; }
      #kl-print-report .pr-box { border:1px solid #ccc; border-radius:4pt; padding:4.5pt; font-size:8.6pt; }
      #kl-print-report .pr-med { margin-top:10pt; font-size:7.8pt; color:#444; border-top:1px solid #ccc; padding-top:4pt; }
    }
  `;
}

export function evaluateAutoBalance(sessionsList, currentContrast = 60) {
  const curr = Math.round(clamp(currentContrast, 20, 100, 60));
  const sorted = [...(Array.isArray(sessionsList) ? sessionsList : [])]
    .filter((s) => s && modeOf(s) === 'dichoptic' && s.dataQuality !== 'low_attention' && Number.isFinite(Number(s.accuracyPct)))
    .sort((a, b) => String(b.timestamp || '').localeCompare(String(a.timestamp || '')));

  if (!sorted.length) {
    return { action: 'hold', delta: 0, recommendedContrast: curr, reason: 'Brak sesji R/G. Tryb Taśmy nigdy nie zmienia kontrastu Oka Prawego.' };
  }

  const latest = sorted[0];
  const latestAcc = Number(latest.accuracyPct);
  const latestFat = Number(latest.fatigue) || 1;
  const prevSameGame = sorted.slice(1).some((s) => s.gameId === latest.gameId);
  const prevWeak = sorted.length >= 2 && Number(sorted[1].accuracyPct) < 58;

  if (latestFat >= 5 || (latestFat >= 4 && latestAcc < 72)) {
    const nextVal = Math.round(clamp(curr - 5, 20, 100, curr));
    const delta = nextVal - curr;
    return {
      action: delta < 0 ? 'down' : 'hold',
      delta,
      recommendedContrast: nextVal,
      reason: delta < 0
        ? `Zgłoszono ${latestFat >= 5 ? 'podwójne widzenie' : 'zmęczenie oczu'} (${latestAcc}%). Obniż kontrast Oka P o 5% (do ${nextVal}%).`
        : 'Zgłoszono zmęczenie oczu (kontrast na minimum 20% — zrób przerwę).'
    };
  }

  if ((latestAcc < 55 && (prevWeak || prevSameGame)) || latestAcc < 42) {
    const nextVal = Math.round(clamp(curr - 5, 20, 100, curr));
    const delta = nextVal - curr;
    return {
      action: delta < 0 ? 'down' : 'hold',
      delta,
      recommendedContrast: nextVal,
      reason: delta < 0
        ? `Wyraźny spadek celności R/G (${latestAcc}%). Obniż kontrast Oka P o 5% (do ${nextVal}%).`
        : `Niska celność (${latestAcc}%), kontrast jest już na minimum 20%.`
    };
  }
  if (latestAcc < 55 && !prevSameGame && !prevWeak) {
    return {
      action: 'hold',
      delta: 0,
      recommendedContrast: curr,
      reason: `Pierwsze zapoznanie z nową grą (${latestAcc}%). Utrzymaj ${curr}% i sprawdź kolejną rundę.`
    };
  }

  if (sorted.length >= 3) {
    const last3 = sorted.slice(0, 3);
    const strong3 = last3.every((s) =>
      (Number(s.rightEyeContrast) || curr) >= curr - 1
      && Number(s.accuracyPct) >= 85
      && (Number(s.collisions) || 0) <= 1
      && (Number(s.fatigue) || 1) <= 3
    );
    if (strong3) {
      const todayKey = getTodayKey();
      const steppedUpToday = sorted.some((s) =>
        sessionDateKey(s) === todayKey && Number.isFinite(Number(s.rightEyeContrast)) && Number(s.rightEyeContrast) <= curr - 3
      );
      if (steppedUpToday) {
        return {
          action: 'hold',
          delta: 0,
          recommendedContrast: curr,
          reason: `Świetna seria na ${curr}%! Kontrast już dziś wzrósł — utrwalmy postęp przez sen, a +4% zrobimy jutro.`
        };
      }
      const nextVal = Math.round(clamp(curr + 4, 20, 100, curr));
      const delta = nextVal - curr;
      return {
        action: delta > 0 ? 'up' : 'hold',
        delta,
        recommendedContrast: nextVal,
        reason: delta > 0
          ? `3 stabilne rundy R/G ≥85% bez zmęczenia! Podnieś kontrast Oka P o +4% (do ${nextVal}%).`
          : '3 świetne rundy R/G na pełnym kontraście 100%!'
      };
    }
  }

  return { action: 'hold', delta: 0, recommendedContrast: curr, reason: `Stabilna strefa terapeutyczna R/G (${latestAcc}%). Utrzymaj ${curr}%.` };
}

function buildLineChartSvg({ items, series, minY = null, maxY = null, unit = '%', height = 188, note = '', events = [], refZeroLine = false }) {
  const W = 440; const H = height; const padL = 48; const padR = 16; const padT = 20; const padB = 26;
  const plotW = W - padL - padR; const plotH = H - padT - padB;
  if (!Array.isArray(items) || !items.length) return '<div style="padding:24px 10px;text-align:center;color:#9eb0d8;font-size:0.82rem;">Brak sesji do wykresu.</div>';

  const allVals = [];
  for (const s of series) for (const it of items) { const v = Number(it[s.key]); if (Number.isFinite(v)) allVals.push(v); }
  if (!allVals.length) return '<div style="padding:24px 10px;text-align:center;color:#9eb0d8;font-size:0.82rem;">Brak pomiarów dla tej serii.</div>';

  const dMin = Math.min(...allVals);
  const dMax = Math.max(...allVals);
  const autoLo = dMin < 0 ? Math.floor(dMin * 1.15 - 2) : Math.floor(dMin * 0.85);
  const autoHi = dMax <= 0 ? 5 : Math.ceil(dMax * 1.15 + 1);
  const rawMin = minY !== null ? minY : autoLo;
  const rawMax = maxY !== null ? maxY : autoHi;
  const lo = Number.isFinite(rawMin) ? rawMin : 0;
  const hi = Number.isFinite(rawMax) && rawMax > lo ? rawMax : lo + 1;
  const spanY = Math.max(0.01, hi - lo);
  const xFor = (idx) => (items.length <= 1 ? padL + plotW / 2 : padL + (idx / (items.length - 1)) * plotW);
  const yFor = (val) => padT + plotH - ((clamp(val, lo, hi, lo) - lo) / spanY) * plotH;
  const fmtTick = (v) => (spanY <= 8 ? v.toFixed(1) : String(Math.round(v)));

  const gridSvg = [lo, (lo + hi) / 2, hi].map((tv) => {
    const y = yFor(tv).toFixed(1);
    return `<line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="rgba(148,163,184,0.28)" stroke-width="1"/><text x="${padL - 6}" y="${Number(y) + 4}" text-anchor="end" fill="#9fb0d8" font-size="9.5">${fmtTick(tv)}${escapeHtml(unit)}</text>`;
  }).join('');

  let zeroLineSvg = '';
  if (refZeroLine && lo < 0 && hi > 0) {
    const zy = yFor(0).toFixed(1);
    zeroLineSvg = `<line x1="${padL}" y1="${zy}" x2="${W - padR}" y2="${zy}" stroke="#62d49a" stroke-width="1.3" stroke-dasharray="4 3" opacity="0.85"/>`;
  }

  let eventsSvg = '';
  if (Array.isArray(events) && events.length > 0 && items.length >= 2) {
    const firstDate = items[0]?.tsDate || '';
    const lastDate = items[items.length - 1]?.tsDate || '';
    const usedX = [];
    for (const ev of events) {
      if (!ev?.date || (firstDate && ev.date < firstDate) || (lastDate && ev.date > lastDate)) continue;
      let idx = items.findIndex((it) => it.tsDate && it.tsDate >= ev.date);
      if (idx < 0) idx = items.length - 1;
      const vx = xFor(idx);
      if (usedX.some((ux) => Math.abs(ux - vx) < 28)) continue;
      usedX.push(vx);
      const ico = EVENT_KIND_ICONS[ev.kind] || '📌';
      eventsSvg += `<line x1="${vx.toFixed(1)}" y1="${padT}" x2="${vx.toFixed(1)}" y2="${padT + plotH}" stroke="#d97706" stroke-width="1.5" stroke-dasharray="3 3"/><text x="${vx.toFixed(1)}" y="${padT - 5}" text-anchor="middle" fill="#f59e0b" font-size="9">${ico} ${escapeHtml(ev.label.slice(0, 12))}</text>`;
    }
  }

  const seriesSvg = series.map((s) => {
    const pts = [];
    for (let i = 0; i < items.length; i += 1) {
      const v = Number(items[i][s.key]);
      if (Number.isFinite(v)) pts.push({ x: xFor(i), y: yFor(v) });
    }
    if (!pts.length) return '';
    const poly = pts.length >= 2 ? `<polyline fill="none" stroke="${s.color}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" points="${pts.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ')}"/>` : '';
    return poly + pts.map((c) => `<circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="3.4" fill="${s.color}"/>`).join('');
  }).join('');

  const legend = series.map((s) => `<span style="display:inline-flex;align-items:center;gap:5px;margin-right:10px;font-size:0.73rem;color:#94a3b8;"><span style="width:9px;height:9px;border-radius:50%;background:${s.color};display:inline-block;"></span>${escapeHtml(s.label)}</span>`).join('');
  return `<svg class="kl-cmp-svg" viewBox="0 0 ${W} ${H}">${gridSvg}${zeroLineSvg}${eventsSvg}${seriesSvg}<text x="${padL}" y="${H - 6}" fill="#8f9fc4" font-size="9">Starsze (${items.length})</text><text x="${W - padR}" y="${H - 6}" text-anchor="end" fill="#8f9fc4" font-size="9">${escapeHtml(note || 'Najnowsze')}</text></svg><div style="margin-top:4px;">${legend}</div>`;
}

function buildPlThresholdRows(allSessions, plKey) {
  return allSessions
    .filter((s) => validForPl(s) && s.plKey === plKey)
    .sort((a, b) => String(a.timestamp || '').localeCompare(String(b.timestamp || '')))
    .map((s) => ({
      tsDate: sessionDateKey(s),
      pcVal: (s.deviceType || 'PC') === 'PC' ? Number(s.plThresholdValue) : null,
      touchVal: s.deviceType === 'Dotyk' ? Number(s.plThresholdValue) : null,
      val: Number(s.plThresholdValue)
    }));
}

const CSV_COLS = Object.freeze([
  'id', 'patientTag', 'timestamp', 'dateTimeLocal', 'hourLocal', 'deviceType', 'timeOfDay', 'isWeekend',
  'pxPerMm', 'gamma', 'distCm', 'therapyMode', 'scoringMode', 'isPlGame', 'plKey', 'plMetricName',
  'plThresholdValue', 'plCpd', 'dataQuality', 'gameId', 'gameName', 'paceGroup', 'level', 'durationSec',
  'starsEarned', 'rightEyeContrast', 'targetContrastPct', 'profileName', 'bgMode', 'rolesSwapped',
  'hits', 'misses', 'collisions', 'maxCombo', 'score', 'accuracyPct', 'hitsPerMin', 'avgReactionMs',
  'medianReactionMs', 'reactionStdMs', 'leftFieldAcc', 'centerFieldAcc', 'rightFieldAcc', 'lateDropPct',
  'fusionCatchPct', 'crowdingAccPct', 'balanceIndex', 'fatigue', 'note', 'synced'
]);

function downloadBlob(content, mime, filename) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportSessionsCsv(sessions) {
  const esc = (v) => { const s = v == null ? '' : String(v); return /[",\n\r;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const rows = sessions.map((s) => CSV_COLS.map((k) => esc(s[k])).join(','));
  downloadBlob(`\uFEFF${CSV_COLS.join(',')}\n${rows.join('\n')}`, 'text/csv;charset=utf-8', `krolestwo-leny-sesje-${getTodayKey()}.csv`);
}

export function exportSessionsJson(sessions) {
  downloadBlob(JSON.stringify(sessions, null, 2), 'application/json', `krolestwo-leny-sesje-${getTodayKey()}.json`);
}

function parsePastedSessions(rawText) {
  const text = String(rawText || '').trim();
  if (!text) throw new Error('Wklej dane JSON lub CSV.');
  if (text.startsWith('[') || text.startsWith('{')) {
    const parsed = JSON.parse(text);
    const arr = Array.isArray(parsed) ? parsed : (Array.isArray(parsed?.sessions) ? parsed.sessions : null);
    if (!arr || !arr.length) throw new Error('JSON nie zawiera listy sesji.');
    return arr.filter((s) => s && typeof s === 'object' && (s.gameId || s.gameName));
  }
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.length < 2) throw new Error('CSV musi mieć nagłówek i min. 1 wiersz.');
  const sep = lines[0].includes(';') && !lines[0].includes(',') ? ';' : ',';
  const splitLine = (ln) => {
    const out = []; let cur = ''; let inQ = false;
    for (let i = 0; i < ln.length; i += 1) {
      const ch = ln[i];
      if (inQ) { if (ch === '"' && ln[i + 1] === '"') { cur += '"'; i += 1; } else if (ch === '"') inQ = false; else cur += ch; }
      else if (ch === '"') inQ = true;
      else if (ch === sep) { out.push(cur); cur = ''; } else cur += ch;
    }
    out.push(cur); return out;
  };
  const headers = splitLine(lines[0]).map((h) => h.replace(/^\uFEFF/, '').trim());
  const numSet = new Set(['hourLocal', 'pxPerMm', 'gamma', 'distCm', 'plThresholdValue', 'plCpd', 'level', 'durationSec', 'starsEarned', 'rightEyeContrast', 'targetContrastPct', 'hits', 'misses', 'collisions', 'maxCombo', 'score', 'accuracyPct', 'hitsPerMin', 'avgReactionMs', 'medianReactionMs', 'reactionStdMs', 'leftFieldAcc', 'centerFieldAcc', 'rightFieldAcc', 'lateDropPct', 'fusionCatchPct', 'crowdingAccPct', 'balanceIndex', 'fatigue']);
  const out = [];
  for (let i = 1; i < lines.length; i += 1) {
    const vals = splitLine(lines[i]); const obj = {};
    for (let c = 0; c < headers.length; c += 1) {
      const k = headers[c]; const v = vals[c] ?? '';
      if (numSet.has(k)) obj[k] = v === '' ? null : (Number.isFinite(Number(v)) ? Number(v) : null);
      else if (k === 'isWeekend' || k === 'rolesSwapped' || k === 'synced' || k === 'isPlGame') obj[k] = v === 'true' || v === '1';
      else obj[k] = v;
    }
    if (obj.gameId || obj.gameName) out.push(obj);
  }
  if (!out.length) throw new Error('Nie rozpoznano sesji w CSV.');
  return out;
}

function buildOptometristReportBodyHtml(sessions) {
  const cfg = loadParentConfig(); const cal = loadDeviceCalibration(); const prof = getActiveProfile(); const pet = loadPetState();
  const sorted = [...sessions].sort((a, b) => String(b.timestamp || '').localeCompare(String(a.timestamp || '')));
  const rgList = sorted.filter((s) => modeOf(s) === 'dichoptic');
  const patchList = sorted.filter((s) => modeOf(s) === 'patch');
  const advisor = evaluateAutoBalance(rgList, cfg.rightEyeContrast);
  const clin = computeClinicalSummary(sorted);
  const totalSec = sorted.reduce((acc, s) => acc + (Number(s.durationSec) || 0), 0);
  const events = pet.clinicalEvents || [];

  const binocRowsHtml = clin.binocThresholds.map((d) => {
    const fmtDev = (st) => st.count
      ? `${formatPlVal(st.first, d.key)} → ${formatPlVal(st.latest, d.key)} (najl. ${formatPlVal(st.best, d.key)}${st.improvePct !== null ? `, ${st.improvePct >= 0 ? '+' : ''}${st.improvePct}%` : ''})`
      : '—';
    return `<tr><td><strong>${escapeHtml(d.title)}</strong></td><td>${fmtDev(d.pc)}</td><td>${fmtDev(d.tch)}</td></tr>`;
  }).join('');

  const plRowsHtml = clin.plItems.map((d) => {
    const fmtDev = (st) => st.count
      ? `${formatPlVal(st.first, d.key)} → ${formatPlVal(st.latest, d.key)} (najl. ${formatPlVal(st.best, d.key)}${st.improvePct !== null ? `, ${st.improvePct >= 0 ? '+' : ''}${st.improvePct}%` : ''})`
      : '—';
    return `<tr><td>${escapeHtml(d.title)}</td><td>${fmtDev(d.pc)}</td><td>${fmtDev(d.tch)}</td></tr>`;
  }).join('');

  const pairedRowsHtml = clin.pairedRg.rows.slice(0, 12).map((r) =>
    `<tr><td>${escapeHtml(r.name)}${r.isForcedFusion ? ' [Fuzja]' : ''}</td><td>${r.count}</td><td>${r.accFirst ?? '—'}% → ${r.accLast ?? '—'}%</td><td>${r.rtFirst ?? '—'} → ${r.rtLast ?? '—'} ms</td><td>${r.ratioFirst ?? '—'} → ${r.ratioLast ?? '—'}</td><td>Poz. ${r.lvlFirst ?? 1} → ${r.lvlLast ?? 1}</td></tr>`
  ).join('');

  const stereoSvg = buildLineChartSvg({
    items: buildPlThresholdRows(sorted, 'stereo_rds'),
    minY: 0, maxY: null, unit: '"', height: 155, note: 'niżej = dokładniejsze 3D!', events,
    series: [{ key: 'touchVal', label: 'Dotyk (~38 cm)', color: '#0284c7' }, { key: 'pcVal', label: 'PC (~55 cm)', color: '#d97706' }]
  });
  const vergSvg = buildLineChartSvg({
    items: buildPlThresholdRows(sorted, 'vergence'),
    minY: 0, maxY: null, unit: ' Δ', height: 155, note: 'wyżej = szerszy zakres fuzji!', events,
    series: [{ key: 'touchVal', label: 'Dotyk (~38 cm)', color: '#059669' }, { key: 'pcVal', label: 'PC (~55 cm)', color: '#7c3aed' }]
  });

  return `
    <h1>Karta Wizyty Optometrycznej — Trening Widzenia (R/G + Stereo 3D + Taśma PL)</h1>
    <div>Data raportu: <strong>${escapeHtml(getTodayKey())}</strong> | Sesje: <strong>${sorted.length}</strong> (R/G: ${rgList.length}, Taśma: ${patchList.length}) • Łączny czas: <strong>${formatTotalTime(totalSec)}</strong></div>
    <div style="margin-top:2pt;font-size:8.6pt;">Kanały R/G: Oko Lewe = Zielony / Oko Prawe = Czerwony (${cfg.rightEyeContrast}%) • Urządzenie eksportu: ${escapeHtml(prof.name)} (${cal.pxPerMm.toFixed(2)} px/mm, γ=${cal.gamma})</div>
    ${events.length ? `<h2>Zdarzenia Kliniczne</h2><div>${events.map((e) => `${escapeHtml(e.date)}: <strong>${escapeHtml(e.label)}</strong>`).join(' &nbsp;|&nbsp; ')}</div>` : ''}
    <h2>1. Kluczowe Wskaźniki Terapii Oka Lewego (Start → Ostatnie sesje)</h2>
    <div class="pr-grid">
      <div class="pr-box"><strong>Przełamywanie tłumienia (C_P/C_L):</strong><br/>${clin.ratioStart ?? '—'} → <strong>${clin.ratioNow ?? '—'}</strong><br/>Opanow. Oko P (≥80%): ${clin.bcpStart ? `${clin.bcpStart}%` : '—'} → <strong>${clin.bcpNow ? `${clin.bcpNow}%` : '—'}</strong><br/>Siła ESI: ${clin.esiStart ?? '—'} → <strong>${clin.esiNow ?? '—'}</strong></div>
      <div class="pr-box"><strong>Wymuszona Fuzja (14 gier):</strong><br/>Sesje: ${clin.fusionCount}<br/>Celność: ${clin.fusAccStart ?? '—'}% → <strong>${clin.fusAccNow ?? '—'}%</strong><br/>C_P/C_L teraz: <strong>${clin.fusRatioNow ?? '—'}</strong></div>
      <div class="pr-box"><strong>Wytrzymałość &amp; Stabilność Oka L:</strong><br/>Spadek 2. poł. (lateDrop): ${clin.dropStart !== null ? `${clin.dropStart}%` : '—'} → <strong>${clin.dropNow !== null ? `${clin.dropNow}%` : '—'}</strong><br/>Rozrzut RT (SD): ${clin.stdStart ?? '—'} → <strong>${clin.stdNow ?? '—'} ms</strong><br/>Komfort (14d): ${clin.comfortablePct ?? '—'}% • Podw.: ${clin.diplopiaCount14}×</div>
      <div class="pr-box"><strong>Ostrość PL &amp; Symetria pola:</strong><br/>Śr. poprawa PL: <strong>${clin.avgPlImprovePct !== null ? `${clin.avgPlImprovePct >= 0 ? '+' : ''}${clin.avgPlImprovePct}%` : '—'}</strong><br/>Asymetria |L−P|: ${clin.fieldStart.asym !== null ? `${clin.fieldStart.asym}%` : '—'} → <strong>${clin.fieldNow.asym !== null ? `${clin.fieldNow.asym}%` : '—'}</strong><br/>Auto-Balans: <strong>${advisor.recommendedContrast}%</strong></div>
    </div>
    <h2>2. Stereopsja 3D (DRDS) i Wergencja Fuzyjna (Okulary R/G)</h2>
    <table><thead><tr><th>Badanie obuoczne</th><th>PC ~55 cm</th><th>Smartfon ~38 cm</th></tr></thead><tbody>${binocRowsHtml}</tbody></table>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:8pt;margin-top:5pt;">
      <div class="pr-box"><strong>Krzywa Stereopsji 3D ("):</strong>${stereoSvg}</div>
      <div class="pr-box"><strong>Krzywa Zakresu Wergencji (Δ):</strong>${vergSvg}</div>
    </div>
    ${pairedRowsHtml ? `<h2>3. Porównanie w TYCH SAMYCH grach R/G (bez szumu 36 gier)</h2><table><thead><tr><th>Gra</th><th>Sesje</th><th>Celność</th><th>RT med.</th><th>C_P/C_L</th><th>Poziom</th></tr></thead><tbody>${pairedRowsHtml}</tbody></table>` : ''}
    <h2>4. Progi Perceptual Learning — Matowa Taśma (niżej = ostrzej!)</h2>
    <table><thead><tr><th>Ćwiczenie PL</th><th>PC ~55 cm (pierwszy → ostatni)</th><th>Smartfon/Tablet ~38 cm (pierwszy → ostatni)</th></tr></thead><tbody>${plRowsHtml}</tbody></table>
    <h2>5. Ostatnie sesje (max 16)</h2>
    <table>
      <thead><tr><th>Data</th><th>Tryb</th><th>Gra</th><th>Poz.</th><th>Skut.</th><th>C_P/C_L / Próg</th><th>RT / SD</th><th>Drop</th><th>Oczy</th></tr></thead>
      <tbody>${sorted.slice(0, 16).map((s) => `<tr><td>${escapeHtml(s.dateTimeLocal || '')}</td><td>${modeOf(s) === 'patch' ? 'Taśma' : 'R/G'}</td><td>${escapeHtml(s.gameName || s.gameId)}</td><td>${s.level || 1}</td><td>${s.accuracyPct ?? 0}%</td><td>${s.isPlGame ? formatPlVal(s.plThresholdValue, s.plKey) : (contrastRatioOf(s) ?? '—')}</td><td>${s.medianReactionMs ? `${s.medianReactionMs}/${s.reactionStdMs ?? '—'} ms` : '—'}</td><td>${Number.isFinite(Number(s.lateDropPct)) ? `${s.lateDropPct}%` : '—'}</td><td>${s.fatigue ?? 1}/5</td></tr>`).join('') || '<tr><td colspan="9">Brak sesji.</td></tr>'}</tbody>
    </table>
    <div class="pr-med"><strong>Uwaga:</strong> Aplikacja stanowi domowe wsparcie terapii widzenia prowadzonej pod opieką optometrysty/okulisty i nie zastępuje pełnej korekcji okularowej ani badań klinicznych.</div>`;
}

export function printOptometristReport(sessions) {
  ensureCompareStyles();
  document.getElementById('kl-print-report')?.remove();
  const div = document.createElement('div');
  div.id = 'kl-print-report';
  div.innerHTML = buildOptometristReportBodyHtml(sessions);
  document.body.appendChild(div);
  const cleanupPrint = () => { div.remove(); window.removeEventListener('afterprint', cleanupPrint); };
  window.addEventListener('afterprint', cleanupPrint);
  window.print();
  setTimeout(cleanupPrint, 2500);
}

export async function exportOptometristReportHtml(sessions) {
  const filename = `karta-wizyty-${getTodayKey()}.html`;
  const htmlDoc = `<!DOCTYPE html>
<html lang="pl">
<head>
<meta charset="UTF-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1.0"/>
<title>Karta Wizyty Optometrycznej — ${escapeHtml(getTodayKey())}</title>
<style>
  body { font-family: system-ui, -apple-system, Arial, sans-serif; color: #0f172a; background: #f1f5f9; margin: 0; padding: 16px; font-size: 10pt; line-height: 1.38; }
  .bar { max-width: 210mm; margin: 0 auto 12px; display: flex; justify-content: flex-end; gap: 8px; }
  .btn { background: #0f4c81; color: #fff; border: none; border-radius: 7px; padding: 8px 14px; font-weight: 700; cursor: pointer; }
  .page { max-width: 210mm; margin: 0 auto; background: #fff; padding: 12mm; border-radius: 8px; box-shadow: 0 8px 28px rgba(0,0,0,.1); }
  h1 { font-size: 14.5pt; margin: 0 0 4pt; color: #0f4c81; }
  h2 { font-size: 10.8pt; margin: 11pt 0 5pt; border-bottom: 1.5px solid #cbd5e1; padding-bottom: 2pt; color: #0f4c81; }
  table { width: 100%; border-collapse: collapse; font-size: 8.2pt; margin-top: 4pt; }
  th, td { border: 1px solid #cbd5e1; padding: 3pt 4pt; text-align: left; }
  th { background: #f1f5f9; }
  .pr-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 6pt; margin-top: 5pt; }
  .pr-box { border: 1px solid #cbd5e1; border-radius: 5pt; padding: 5pt 6pt; font-size: 8.5pt; background: #fafcff; }
  .kl-cmp-svg { width: 100%; height: auto; display: block; }
  .pr-med { margin-top: 11pt; font-size: 7.8pt; color: #475569; border-top: 1px solid #cbd5e1; padding-top: 5pt; }
  @page { size: A4; margin: 11mm; }
  @media print { body { background: #fff; padding: 0; } .bar { display: none; } .page { box-shadow: none; padding: 0; max-width: none; } }
</style>
</head>
<body>
  <div class="bar"><button class="btn" onclick="window.print()">🖨️ Drukuj / Zapisz PDF (A4)</button></div>
  <div class="page">${buildOptometristReportBodyHtml(sessions)}</div>
</body>
</html>`;

  try {
    const file = new File([htmlDoc], filename, { type: 'text/html' });
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title: `Karta Wizyty ${getTodayKey()}` });
      return 'shared';
    }
  } catch { /* fallback do pobrania pliku */ }
  downloadBlob(htmlDoc, 'text/html;charset=utf-8', filename);
  return 'downloaded';
}

export function renderProgressView(container, callbacks = {}) {
  if (!container) return () => {};
  ensureCompareStyles();
  let windowSize = 30;
  let modeFilter = 'all';
  let activePlKey = 'gabor';
  let pairedTab = 'dichoptic';
  let syncMsg = '';
  let weekAdvMsg = '';
  let syncing = false;

  function render() {
    const cfg = loadParentConfig();
    const allSorted = [...loadSessions()].sort((a, b) => String(b.timestamp || '').localeCompare(String(a.timestamp || '')));
    const byMode = modeFilter === 'all' ? allSorted : allSorted.filter((s) => modeOf(s) === modeFilter);
    const sliced = windowSize >= 999 ? byMode : byMode.slice(0, windowSize);
    const chrono = [...sliced].reverse().map((s) => ({
      ...s,
      tsDate: sessionDateKey(s),
      ratioPct: modeOf(s) === 'dichoptic' ? Math.round((contrastRatioOf(s) || 0.6) * 100) : null,
      esiVal: esiOf(s)
    }));
    const pet = loadPetState();
    const events = pet.clinicalEvents || [];
    const pendingCount = getUnsyncedSessions().length;
    const hasCloud = isCloudConfigured();
    const clin = computeClinicalSummary(allSorted);

    const nowDate = new Date();
    const cutoff7 = getTodayKey(new Date(nowDate.getFullYear(), nowDate.getMonth(), nowDate.getDate() - 6, 12, 0, 0));
    const weekSessions = allSorted.filter((s) => sessionDateKey(s) >= cutoff7);
    const weekActiveDays = new Set(weekSessions.map(sessionDateKey).filter(Boolean)).size;
    const weekRgSec = weekSessions.filter((s) => modeOf(s) === 'dichoptic').reduce((a, s) => a + (Number(s.durationSec) || 0), 0);
    const weekPatchSec = weekSessions.filter((s) => modeOf(s) === 'patch').reduce((a, s) => a + (Number(s.durationSec) || 0), 0);
    const weekTotalSec = weekRgSec + weekPatchSec;
    const weekAvgAcc = safeAvg(weekSessions.map((s) => Number(s.accuracyPct)));
    const weekAdvisor = evaluateAutoBalance(allSorted, cfg.rightEyeContrast);

    const totalSec = sliced.reduce((a, s) => a + (Number(s.durationSec) || 0), 0);
    const avgAcc = safeAvg(sliced.map((s) => Number(s.accuracyPct)));
    const avgRt = safeAvg(sliced.map((s) => Number(s.medianReactionMs)));
    const avgStd = safeAvg(sliced.map((s) => Number(s.reactionStdMs)));
    const avgDrop = safeAvg(sliced.map((s) => Number(s.lateDropPct)));
    const leftAcc = safeAvg(sliced.map((s) => Number(s.leftFieldAcc)));
    const centerAcc = safeAvg(sliced.map((s) => Number(s.centerFieldAcc)));
    const rightAcc = safeAvg(sliced.map((s) => Number(s.rightFieldAcc)));

    const rgChronoSliced = chrono.filter((s) => modeOf(s) === 'dichoptic' && isCleanSession(s));
    const esiChart = buildLineChartSvg({
      items: rgChronoSliced, minY: 0, maxY: 110, unit: '', note: 'wyżej = silniejsze Oko L!', events,
      series: [
        { key: 'esiVal', label: 'Siła Dwuoczna ESI (0–100)', color: '#62d49a' },
        { key: 'ratioPct', label: 'Stosunek C_P/C_L (100 = równowaga)', color: '#c084fc' }
      ]
    });
    const accSeries = modeFilter === 'patch'
      ? [{ key: 'accuracyPct', label: 'Skuteczność w Taśmie (%)', color: '#78c6ff' }]
      : [{ key: 'accuracyPct', label: 'Skuteczność (%)', color: '#f5c965' }, { key: 'rightEyeContrast', label: 'Kontrast Oka P (%)', color: '#f07178' }];
    const accChart = buildLineChartSvg({ items: chrono, minY: 0, maxY: 100, unit: '%', series: accSeries, events });
    const rtChart = buildLineChartSvg({
      items: chrono, minY: 0, maxY: null, unit: ' ms', note: 'niżej = szybciej i równiej!', events,
      series: [
        { key: 'medianReactionMs', label: 'Mediana RT (ms)', color: '#7be0a6' },
        { key: 'reactionStdMs', label: 'Rozrzut SD (stabilność)', color: '#78c6ff' }
      ]
    });
    const dropChart = buildLineChartSvg({
      items: chrono.filter((s) => Number.isFinite(Number(s.lateDropPct))),
      minY: null, maxY: null, unit: '%', note: 'bliżej 0% = brak gaśnięcia!', events, refZeroLine: true,
      series: [{ key: 'lateDropPct', label: 'Spadek 2. połowy rundy (lateDrop%)', color: '#fb923c' }]
    });

    const stereoChart = buildLineChartSvg({
      items: buildPlThresholdRows(allSorted, 'stereo_rds'),
      minY: 0, maxY: null, unit: '"', note: 'niżej = dokładniejsze 3D!', events,
      series: [{ key: 'touchVal', label: 'Dotyk (~38 cm)', color: '#38bdf8' }, { key: 'pcVal', label: 'PC (~55 cm)', color: '#f5c965' }]
    });
    const vergenceChart = buildLineChartSvg({
      items: buildPlThresholdRows(allSorted, 'vergence'),
      minY: 0, maxY: null, unit: ' Δ', note: 'wyżej = szerszy zakres wergencji!', events,
      series: [{ key: 'touchVal', label: 'Dotyk (~38 cm)', color: '#4ade80' }, { key: 'pcVal', label: 'PC (~55 cm)', color: '#c084fc' }]
    });

    const plDef = PL_DEFS.find((d) => d.key === activePlKey) || PL_DEFS[0];
    const plItemsRows = buildPlThresholdRows(allSorted, activePlKey);
    const plChart = buildLineChartSvg({
      items: plItemsRows, minY: 0, maxY: null, unit: plDef.unit, note: 'niżej = ostrzej!', events,
      series: [{ key: 'pcVal', label: 'PC (~55 cm)', color: '#f5c965' }, { key: 'touchVal', label: 'Smartfon/Tablet (~38 cm)', color: '#78c6ff' }]
    });

    const plPathwaysHtml = PL_PATHWAYS.map((pw) => {
      const group = clin.plItems.filter((it) => it.pathway === pw.id);
      const cards = group.map((d) => {
        const freshCls = d.daysSince === null ? 'none' : (d.daysSince <= 5 ? 'ok' : (d.daysSince <= 10 ? 'mid' : 'old'));
        const freshTxt = d.daysSince === null ? '⚪ brak' : (d.daysSince === 0 ? '🟢 dziś' : (d.daysSince <= 5 ? `🟢 ${d.daysSince}d` : (d.daysSince <= 10 ? `🟡 ${d.daysSince}d` : `🟠 ${d.daysSince}d — powtórz`)));
        const mainBest = d.tch.best !== null ? formatPlVal(d.tch.best, d.key) : (d.pc.best !== null ? formatPlVal(d.pc.best, d.key) : '—');
        const impHtml = d.improvePct !== null ? deltaBadgeHtml(d.improvePct, '% ostrzej') : '<span class="kl-delta-neu">min. 2 pomiary</span>';
        return `<div class="kl-cmp-kpi">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:4px;"><span class="kl-cmp-kpi-k">${d.label}</span><span class="kl-pl-fresh ${freshCls}">${freshTxt}</span></div>
          <div class="kl-cmp-kpi-v">${mainBest} <span style="font-size:0.74rem;font-weight:800;">${impHtml}</span></div>
          <div class="kl-cmp-kpi-s">Dotyk: ${d.tch.count ? `${formatPlVal(d.tch.first, d.key)}→${formatPlVal(d.tch.latest, d.key)} (${d.tch.count})` : '—'}<br/>PC: ${d.pc.count ? `${formatPlVal(d.pc.first, d.key)}→${formatPlVal(d.pc.latest, d.key)} (${d.pc.count})` : '—'}</div>
        </div>`;
      }).join('');
      return `<div class="kl-pl-path">${escapeHtml(pw.label)}</div><div class="kl-cmp-kpis">${cards}</div>`;
    }).join('');

    const binocCardsHtml = clin.binocThresholds.map((b) => {
      const mainStat = b.tch.count ? b.tch : b.pc;
      const bestStr = mainStat.best !== null ? formatPlVal(mainStat.best, b.key) : '—';
      const impStr = mainStat.improvePct !== null ? deltaBadgeHtml(mainStat.improvePct, '% poprawy') : '<span class="kl-delta-neu">min. 2 sesje</span>';
      return `<div class="kl-cmp-kpi clin">
        <div class="kl-cmp-kpi-k">${b.label}</div>
        <div class="kl-cmp-kpi-v">${bestStr} <span style="font-size:0.74rem;">${impStr}</span></div>
        <div class="kl-cmp-kpi-s">Dotyk: ${b.tch.count ? `${formatPlVal(b.tch.first, b.key)} → ${formatPlVal(b.tch.latest, b.key)} (${b.tch.count})` : '—'} &bull; PC: ${b.pc.count ? `${formatPlVal(b.pc.first, b.key)} → ${formatPlVal(b.pc.latest, b.key)} (${b.pc.count})` : '—'}</div>
      </div>`;
    }).join('');

    const activePaired = pairedTab === 'patch' ? clin.pairedPatch : clin.pairedRg;
    const pairedSummaryText = activePaired.gamesCount > 0
      ? `Na bazie <strong>${activePaired.gamesCount} powtórzonych gier</strong> (${pairedTab === 'patch' ? 'Matowa Taśma' : 'Okulary R/G'}): średnia zmiana w obrębie tej samej gry to celność ${deltaBadgeHtml(activePaired.avgDAcc, '%', false, 1)}, reakcja ${deltaBadgeHtml(activePaired.avgDRt, ' ms', true, 0)}${pairedTab === 'dichoptic' ? `, stosunek kontrastu C_P/C_L ${deltaBadgeHtml(activePaired.avgDRatio, '', false, 2)}, Siła ESI ${deltaBadgeHtml(activePaired.avgDEsi, '', false, 1)}` : ''}, poziom ${deltaBadgeHtml(activePaired.avgDLvl, '', false, 1)}, spadek pod koniec rundy ${deltaBadgeHtml(activePaired.avgDDrop, '%', true, 1)}.`
      : 'Gdy Lena zagra w którąkolwiek z gier co najmniej 2 razy w tym trybie, pojawi się tu czyste porównanie Start → Teraz (bez szumu między różnymi grami).';

    const pairedTableRows = activePaired.rows.map((r) => `
      <tr>
        <td><strong>${r.icon} ${escapeHtml(r.name)}</strong>${r.isForcedFusion ? '<span class="kl-tag-ff">FUZJA</span>' : ''}</td>
        <td>${r.count}</td>
        <td>${r.accFirst ?? '—'}% → <strong>${r.accLast ?? '—'}%</strong> (${deltaBadgeHtml(r.dAcc, '%')})</td>
        <td>${r.rtFirst ?? '—'} → ${r.rtLast ?? '—'} ms (${deltaBadgeHtml(r.dRt, ' ms', true)})</td>
        ${pairedTab === 'dichoptic' ? `<td>${r.ratioFirst ?? '—'} → <strong>${r.ratioLast ?? '—'}</strong> (${deltaBadgeHtml(r.dRatio, '', false, 2)})</td>` : ''}
        <td>Poz. ${r.lvlFirst ?? 1} → ${r.lvlLast ?? 1}</td>
        <td>${r.dropFirst !== null ? `${r.dropFirst}%` : '—'} → ${r.dropLast !== null ? `${r.dropLast}%` : '—'} (${deltaBadgeHtml(r.dDrop, '%', true)})</td>
      </tr>`).join('');

    const pillarsHtml = clin.rgPillars.map((pl) => `
      <div class="kl-cmp-kpi">
        <div class="kl-cmp-kpi-k">${pl.icon} ${escapeHtml(pl.shortName)} (${pl.count} rund)</div>
        <div class="kl-cmp-kpi-v">${pl.accNow !== null ? `${pl.accNow}%` : '—'} <span style="font-size:0.75rem;">${deltaBadgeHtml(pl.dAcc, '%')}</span></div>
        <div class="kl-cmp-kpi-s">
          C_P/C_L: ${pl.rStart ?? '—'} → <strong>${pl.rNow ?? '—'}</strong> (${deltaBadgeHtml(pl.dRatio, '', false, 2)})<br/>
          RT: ${pl.rtStart ?? '—'} → ${pl.rtNow ?? '—'} ms (${deltaBadgeHtml(pl.dRt, ' ms', true)})<br/>
          ESI: ${pl.eStart ?? '—'} → <strong>${pl.eNow ?? '—'}</strong> (${deltaBadgeHtml(pl.dEsi, '')})
        </div>
      </div>`).join('');

    const eventsChipsHtml = events.map((ev) => `
      <span class="kl-ev-chip">${EVENT_KIND_ICONS[ev.kind] || '📌'} <strong>${escapeHtml(ev.date)}</strong> ${escapeHtml(ev.label)}
        <button type="button" data-del-ev="${escapeHtml(ev.id)}" style="background:none;border:none;color:#ff9fa8;cursor:pointer;font-weight:900;padding:0 2px;">✕</button>
      </span>`).join('');

    const rowsHtml = sliced.map((s) => `
      <tr>
        <td>${escapeHtml(s.dateTimeLocal || '—')}</td>
        <td>${modeOf(s) === 'patch' ? '🩹 Taśma' : '👓 R/G'}</td>
        <td><strong>${escapeHtml(s.gameName || s.gameId)}</strong>${FORCED_FUSION_IDS.has(s.gameId) && modeOf(s) === 'dichoptic' ? '<span class="kl-tag-ff">F</span>' : ''}${s.dataQuality === 'low_attention' ? ' ⚠️' : ''}</td>
        <td>${s.level || 1}</td>
        <td>${s.isPlGame ? formatPlVal(s.plThresholdValue, s.plKey) : `${s.rightEyeContrast ?? '—'}% (${contrastRatioOf(s) ?? '—'})`}</td>
        <td><strong>${s.accuracyPct ?? 0}%</strong></td>
        <td>${s.medianReactionMs ? `${s.medianReactionMs} / ${s.reactionStdMs ?? '—'} ms` : '—'}</td>
        <td>${Number.isFinite(Number(s.lateDropPct)) ? `${s.lateDropPct > 0 ? '+' : ''}${s.lateDropPct}%` : '—'}</td>
        <td>${fatigueFace(s.fatigue)}</td><td>${escapeHtml(s.deviceType || 'PC')} ${s.synced ? '☁️' : ''}</td>
      </tr>`).join('');

    container.innerHTML = `
      <div class="kl-cmp-wrap">
        <section class="kl-cmp-card clin-accent">
          <div class="kl-cmp-head">
            <div>
              <h3 class="kl-cmp-title" style="color:#9cf5be;">👁️ Kliniczny Bilans Terapii Oka Lewego (Start → Teraz)</h3>
              <p class="kl-cmp-sub">Niezależny od tego, w którą z 36 gier Lena dziś grała • 4 twarde markery rehabilitacji wzroku.</p>
            </div>
            <div class="kl-cmp-row">
              <span class="kl-cmp-pill active" style="cursor:default;">🔥 Seria: ${pet.streakDays} dni</span>
              <span class="kl-cmp-pill" style="cursor:default;">7d: ${weekActiveDays}/7 dni • ${formatTotalTime(weekTotalSec)}</span>
              <button type="button" class="kl-cmp-btn kl-cmp-btn-gold" id="kl-top-share">📤 Wyślij Kartę (Android / HTML)</button>
              <button type="button" class="kl-cmp-btn" id="kl-top-pdf">🖨️ Drukuj PDF</button>
            </div>
          </div>
          <div class="kl-cmp-kpis four" style="margin-bottom:10px;">
            <div class="kl-cmp-kpi clin">
              <div class="kl-cmp-kpi-k">1. Przełamywanie tłumienia (R/G)</div>
              <div class="kl-cmp-kpi-v">C_P/C_L: ${clin.ratioNow !== null ? clin.ratioNow.toFixed(2) : '—'} <span style="font-size:0.76rem;">${deltaBadgeHtml(clin.dRatio, '', false, 2)}</span></div>
              <div class="kl-cmp-kpi-s">
                Cel równowagi: <strong>1.00</strong> (Start: ${clin.ratioStart !== null ? clin.ratioStart.toFixed(2) : '—'})<br/>
                Opanowany kontrast Oka P (≥80%): ${clin.bcpStart ? `${clin.bcpStart}%` : '—'} → <strong>${clin.bcpNow ? `${clin.bcpNow}%` : '—'}</strong> (${deltaBadgeHtml(clin.dBcp, '%')})<br/>
                Siła Dwuoczna ESI: ${clin.esiStart ?? '—'} → <strong>${clin.esiNow ?? '—'}</strong> (${deltaBadgeHtml(clin.dEsi, '')})
              </div>
            </div>
            <div class="kl-cmp-kpi clin">
              <div class="kl-cmp-kpi-k">2. Wymuszona Fuzja (14 gier L+P)</div>
              <div class="kl-cmp-kpi-v">${clin.fusAccNow !== null ? `${clin.fusAccNow}%` : '—'} <span style="font-size:0.76rem;">${deltaBadgeHtml(clin.dFusAcc, '%')}</span></div>
              <div class="kl-cmp-kpi-s">
                Gry bez możliwości oszukania 1 okiem (${clin.fusionCount} sesji)<br/>
                Start: ${clin.fusAccStart !== null ? `${clin.fusAccStart}%` : '—'} • Teraz C_P/C_L: <strong>${clin.fusRatioNow ?? '—'}</strong><br/>
                Trafienia celów fuzji: <strong>${clin.fusCatchNow !== null ? `${clin.fusCatchNow}%` : '—'}</strong>
              </div>
            </div>
            <div class="kl-cmp-kpi clin">
              <div class="kl-cmp-kpi-k">3. Wytrzymałość &amp; Stabilność Oka L</div>
              <div class="kl-cmp-kpi-v">Spadek: ${clin.dropNow !== null ? `${clin.dropNow > 0 ? '+' : ''}${clin.dropNow}%` : '—'} <span style="font-size:0.76rem;">${deltaBadgeHtml(clin.dDrop, '%', true)}</span></div>
              <div class="kl-cmp-kpi-s">
                Gaśnięcie w 2. poł. rundy (bliżej 0% = lepiej; Start: ${clin.dropStart !== null ? `${clin.dropStart}%` : '—'})<br/>
                Rozrzut RT (SD): ${clin.stdStart ?? '—'} → <strong>${clin.stdNow ?? '—'} ms</strong> (${deltaBadgeHtml(clin.dStd, ' ms', true)})<br/>
                Komfort 14d: <strong>${clin.comfortablePct !== null ? `${clin.comfortablePct}%` : '—'}</strong> • Podw. widzenie: <strong>${clin.diplopiaCount14}×</strong>
              </div>
            </div>
            <div class="kl-cmp-kpi clin">
              <div class="kl-cmp-kpi-k">4. Ostrość Oka L (9 badań PL Taśma)</div>
              <div class="kl-cmp-kpi-v">${clin.avgPlImprovePct !== null ? `${clin.avgPlImprovePct >= 0 ? '+' : ''}${clin.avgPlImprovePct}% ostrzej` : '—'}</div>
              <div class="kl-cmp-kpi-s">
                Przebadanych ćwiczeń: <strong>${clin.plTestedCount} / 9</strong><br/>
                Do odświeżenia (&gt;7d): <strong>${clin.plStaleItems.length}</strong>${clin.plStaleItems.length ? ` (${clin.plStaleItems.slice(0, 2).map((x) => x.label.replace(/^[^\s]+\s/, '')).join(', ')})` : ''}<br/>
                Ost. 7d: 👓 ${Math.round(weekRgSec / 60)}m • 🩹 ${Math.round(weekPatchSec / 60)}m • Celność: ${weekAvgAcc ?? '—'}%
              </div>
            </div>
          </div>
          <div class="kl-cmp-advisor">
            <div style="flex:1 1 240px;min-width:0;">
              <div style="font-size:0.84rem;font-weight:800;color:#e8f7ff;">🧭 Auto-Balans Kontrastu Oka Prawego (obecnie ${cfg.rightEyeContrast}%): ${escapeHtml(weekAdvisor.reason)}</div>
              ${weekAdvMsg ? `<div style="margin-top:4px;font-size:0.8rem;color:#9bf3b4;font-weight:700;">${escapeHtml(weekAdvMsg)}</div>` : ''}
            </div>
            ${weekAdvisor.action !== 'hold' ? `<button type="button" class="kl-cmp-btn kl-cmp-btn-gold" id="kl-week-apply-adv">✅ Zastosuj ${weekAdvisor.recommendedContrast}%</button>` : ''}
          </div>
        </section>

        ${modeFilter !== 'patch' ? `
          <section class="kl-cmp-card">
            <div class="kl-cmp-head">
              <div>
                <h3 class="kl-cmp-title">🧊 Stereopsja 3D (DRDS) &amp; Zakres Wergencji Fuzyjnej (Okulary R/G)</h3>
                <p class="kl-cmp-sub">Prawdziwa głębia w sekundach łuku (<code>"</code>, niżej = dokładniej) oraz zakres konwergencji/dywergencji (<code>Δ</code>, wyżej = szerzej).</p>
              </div>
            </div>
            <div class="kl-cmp-kpis" style="margin-bottom:10px;">${binocCardsHtml}</div>
            <div class="kl-cmp-charts">
              <div class="kl-cmp-chart-box"><h4>🧊 Próg Stereopsji 3D (arcsec ")</h4>${stereoChart}</div>
              <div class="kl-cmp-chart-box"><h4>🔭 Zakres Wergencji Fuzyjnej (Δ)</h4>${vergenceChart}</div>
            </div>
          </section>` : ''}

        <section class="kl-cmp-card">
          <div class="kl-cmp-head">
            <div>
              <h3 class="kl-cmp-title">🎯 Postęp w TYCH SAMYCH Grach (Start → Teraz)</h3>
              <p class="kl-cmp-sub">Porównuje wyłącznie tę samą grę z jej własnym początkiem — usuwa w 100% szum z 36 różnych gier!</p>
            </div>
            <div class="kl-cmp-row">
              <button type="button" class="kl-cmp-pill ${pairedTab === 'dichoptic' ? 'active' : ''}" data-ptab="dichoptic">👓 Okulary R/G (${clin.pairedRg.gamesCount})</button>
              <button type="button" class="kl-cmp-pill ${pairedTab === 'patch' ? 'active-patch' : ''}" data-ptab="patch">🩹 Matowa Taśma (${clin.pairedPatch.gamesCount})</button>
            </div>
          </div>
          <div class="kl-cmp-paired-banner">${pairedSummaryText}</div>
          ${activePaired.rows.length ? `
            <div class="kl-cmp-table-wrap">
              <table class="kl-cmp-table">
                <thead><tr><th>Gra (min. 2 sesje)</th><th>Rundy</th><th>Celność (Start → Teraz)</th><th>RT med.</th>${pairedTab === 'dichoptic' ? '<th>Stosunek C_P/C_L</th>' : ''}<th>Poziom</th><th>Wytrzym. (Drop)</th></tr></thead>
                <tbody>${pairedTableRows}</tbody>
              </table>
            </div>` : ''}
        </section>

        <section class="kl-cmp-card">
          <div class="kl-cmp-head">
            <div>
              <h3 class="kl-cmp-title">🧩 4 Funkcje Wzroku R/G &amp; Symetria Pola Widzenia</h3>
              <p class="kl-cmp-sub">Osobny trend dla Śledzenia, Sakkad, Koordynacji Oko–Ręka oraz Fuzji 3D.</p>
            </div>
          </div>
          <div class="kl-cmp-kpis four" style="margin-bottom:10px;">${pillarsHtml}</div>
          <div style="font-size:0.8rem;font-weight:800;color:#ffe39d;margin-bottom:4px;">👁️ Pole widzenia L / Ś / P (Asymetria |L − P|: Start ${clin.fieldStart.asym !== null ? `${clin.fieldStart.asym}%` : '—'} → Teraz <strong>${clin.fieldNow.asym !== null ? `${clin.fieldNow.asym}%` : '—'}</strong> ${deltaBadgeHtml(clin.fieldStart.asym !== null && clin.fieldNow.asym !== null ? clin.fieldNow.asym - clin.fieldStart.asym : null, '%', true)})</div>
          <div class="kl-cmp-zones">
            ${[{ lbl: '⬅️ Lewa strona', val: leftAcc, sub: clin.fieldNow.l }, { lbl: '🎯 Środek (fiksacja)', val: centerAcc, sub: clin.fieldNow.c }, { lbl: '➡️ Prawa strona', val: rightAcc, sub: clin.fieldNow.r }].map((z) => `<div class="kl-cmp-zone"><div style="font-size:0.76rem;color:#c2d0ee;">${z.lbl}</div><div style="font-size:1.02rem;font-weight:900;color:#ffe4a0;margin-top:2px;">${z.val !== null ? `${z.val}%` : '—'}</div><div style="font-size:0.68rem;color:#9eb0d8;">Ostatnie: ${z.sub !== null ? `${z.sub}%` : '—'}</div><div class="kl-cmp-bar"><div class="kl-cmp-bar-fill" style="width:${z.val ?? 0}%;"></div></div></div>`).join('')}
          </div>
        </section>

        ${modeFilter !== 'dichoptic' ? `
          <section class="kl-cmp-card patch-accent">
            <div class="kl-cmp-head">
              <div>
                <h3 class="kl-cmp-title" style="color:#a8d8ff;">🧠 9 Badań Ostrości PL — Matowa Taśma (3 ścieżki korowe + Radar świeżości)</h3>
                <p class="kl-cmp-sub">Niższy próg = ostrzejsze widzenie Oka Lewego! Osobne serie dla Dotyku (~38 cm) i PC (~55 cm).</p>
              </div>
            </div>
            <div class="kl-cmp-row" style="margin-bottom:9px;">${PL_DEFS.map((d) => `<button type="button" class="kl-cmp-pill ${activePlKey === d.key ? 'active-patch' : ''}" data-plkey="${d.key}">${d.label}</button>`).join('')}</div>
            <div class="kl-cmp-chart-box" style="margin-bottom:10px;"><h4>${escapeHtml(plDef.title)} — PC vs Dotyk</h4>${plChart}</div>
            ${plPathwaysHtml}
          </section>` : ''}

        <section class="kl-cmp-card">
          <div class="kl-cmp-head">
            <div><h3 class="kl-cmp-title">📈 Wykresy Kliniczne w Czasie</h3><p class="kl-cmp-sub">Filtruj okres oraz tryb.${syncMsg ? ` <strong style="color:#9bf3b4;">${escapeHtml(syncMsg)}</strong>` : ''}</p></div>
            <div class="kl-cmp-row">
              ${hasCloud ? `<button type="button" class="kl-cmp-btn kl-cmp-btn-gold" id="kl-prog-sync" ${syncing ? 'disabled' : ''}>${syncing ? '⏳...' : `☁️ Synchr.${pendingCount > 0 ? ` (${pendingCount})` : ''}`}</button>` : ''}
              ${[15, 30, 60, 999].map((n) => `<button type="button" class="kl-cmp-pill ${windowSize === n ? 'active' : ''}" data-win="${n}">${n >= 999 ? 'Wszystkie' : `Ost. ${n}`}</button>`).join('')}
            </div>
          </div>
          <div class="kl-cmp-row" style="margin-bottom:10px;">
            <button type="button" class="kl-cmp-pill ${modeFilter === 'all' ? 'active' : ''}" data-mfilt="all">Wszystkie (${allSorted.length})</button>
            <button type="button" class="kl-cmp-pill ${modeFilter === 'dichoptic' ? 'active' : ''}" data-mfilt="dichoptic">👓 Okulary R/G</button>
            <button type="button" class="kl-cmp-pill ${modeFilter === 'patch' ? 'active-patch' : ''}" data-mfilt="patch">🩹 Matowa Taśma</button>
            <span style="font-size:0.76rem;color:#b7c8eb;margin-left:auto;">Czas: <b>${formatTotalTime(totalSec)}</b> • Celność: <b>${avgAcc ?? '—'}%</b> • RT: <b>${avgRt ?? '—'} ms</b> (SD ${avgStd ?? '—'}) • Drop: <b>${avgDrop !== null ? `${avgDrop}%` : '—'}</b></span>
          </div>
          <div class="kl-cmp-charts">
            ${modeFilter !== 'patch' ? `<div class="kl-cmp-chart-box"><h4>💪 Siła Dwuoczna ESI &amp; Stosunek C_P/C_L (R/G)</h4>${esiChart}</div>` : ''}
            <div class="kl-cmp-chart-box"><h4>📊 Skuteczność &amp; Kontrast Oka P</h4>${accChart}</div>
            <div class="kl-cmp-chart-box"><h4>⚡ Mediana RT &amp; Stabilność (SD ms)</h4>${rtChart}</div>
            <div class="kl-cmp-chart-box"><h4>🔋 Wytrzymałość Oka L (Spadek 2. połowy rundy)</h4>${dropChart}</div>
          </div>
        </section>

        <section class="kl-cmp-card">
          <h3 class="kl-cmp-title" style="margin-bottom:5px;">📌 Dziennik Wydarzeń Klinicznych (znaczniki na wykresach)</h3>
          <p class="kl-cmp-sub" style="margin-bottom:8px;">Zapisuj wizyty u optometrysty, zmiany mocy szkieł i taśmy — pojawiają się pionową linią na wykresach i w Karcie Wizyty A4.</p>
          <div class="kl-cmp-row" style="margin-bottom:9px;">
            <input type="date" id="kl-ev-date" class="kl-cmp-input" style="flex:0 1 140px;" value="${getTodayKey()}"/>
            <select id="kl-ev-kind" class="kl-cmp-select" style="flex:0 1 145px;">
              <option value="glasses">👓 Nowe szkła</option>
              <option value="tape">🩹 Zmiana taśmy</option>
              <option value="visit">👩‍⚕️ Wizyta</option>
              <option value="other">📌 Inne</option>
            </select>
            <input type="text" id="kl-ev-lbl" class="kl-cmp-input" maxlength="60" placeholder="np. Wizyta u p. Bartosza / Szkła +5,0 D"/>
            <button type="button" class="kl-cmp-btn kl-cmp-btn-gold" id="kl-ev-add">+ Dodaj</button>
          </div>
          <div class="kl-cmp-row">${eventsChipsHtml || '<span style="font-size:0.8rem;color:#9eb0d8;">Brak dodanych wydarzeń.</span>'}</div>
        </section>

        <section class="kl-cmp-card">
          <div class="kl-cmp-head">
            <h3 class="kl-cmp-title">📋 Dziennik Sesji (${sliced.length})</h3>
            <div class="kl-cmp-row">
              <button type="button" class="kl-cmp-btn" id="kl-exp-csv">📊 CSV</button>
              <button type="button" class="kl-cmp-btn" id="kl-exp-json">💾 JSON</button>
              <button type="button" class="kl-cmp-btn kl-cmp-btn-gold" id="kl-exp-share">📤 Karta (HTML / Android)</button>
              <button type="button" class="kl-cmp-btn" id="kl-exp-pdf">🖨️ Drukuj A4</button>
            </div>
          </div>
          <div class="kl-cmp-table-wrap">
            <table class="kl-cmp-table">
              <thead><tr><th>Data</th><th>Tryb</th><th>Gra</th><th>Poz.</th><th>Kontr. (C_P/C_L) / Próg</th><th>Skut.</th><th>RT / SD</th><th>Drop</th><th>Oczy</th><th>Urz.</th></tr></thead>
              <tbody>${rowsHtml || '<tr><td colspan="10" style="text-align:center;color:#9eb0d8;padding:16px;">Brak sesji w tym filtrze.</td></tr>'}</tbody>
            </table>
          </div>
        </section>
      </div>`;

    container.querySelector('#kl-week-apply-adv')?.addEventListener('click', () => {
      const applyNow = async () => {
        saveParentConfig({ rightEyeContrast: weekAdvisor.recommendedContrast });
        weekAdvMsg = `Zastosowano kontrast Oka P: ${weekAdvisor.recommendedContrast}%.`;
        if (isCloudConfigured() && isParentCloudSignedIn()) { try { await pushRemoteParentConfig(); weekAdvMsg += ' Wysłano do chmury ☁️.'; } catch { /* ok */ } }
        callbacks.onConfigChanged?.(); render();
      };
      if (isParentUnlocked()) applyNow();
      else openPinModal({ title: 'Zmiana kontrastu Oka Prawego', subtitle: `Potwierdź PIN-em zmianę na ${weekAdvisor.recommendedContrast}%.`, onSuccess: applyNow });
    });

    container.querySelector('#kl-prog-sync')?.addEventListener('click', async () => {
      syncing = true; syncMsg = 'Synchronizacja...'; render();
      const res = await syncAll({ pullSessions: true, forceConfig: !isParentCloudSignedIn() });
      syncing = false;
      syncMsg = res.ok ? `✅ Zsynchronizowano (wys.: ${res.pushedSessions}, pobr.: ${res.pulledSessions}).` : `⚠️ ${res.error || 'Błąd.'}`;
      callbacks.onConfigChanged?.(); render();
    });
    container.querySelectorAll('[data-ptab]').forEach((b) => b.addEventListener('click', () => { pairedTab = b.dataset.ptab; render(); }));
    container.querySelectorAll('[data-win]').forEach((b) => b.addEventListener('click', () => { windowSize = Number(b.dataset.win) || 30; render(); }));
    container.querySelectorAll('[data-mfilt]').forEach((b) => b.addEventListener('click', () => { modeFilter = b.dataset.mfilt; render(); }));
    container.querySelectorAll('[data-plkey]').forEach((b) => b.addEventListener('click', () => { activePlKey = b.dataset.plkey; render(); }));
    container.querySelector('#kl-ev-add')?.addEventListener('click', () => {
      const date = container.querySelector('#kl-ev-date')?.value || getTodayKey();
      const kind = container.querySelector('#kl-ev-kind')?.value || 'other';
      const label = container.querySelector('#kl-ev-lbl')?.value || '';
      if (!label.trim()) return;
      addClinicalEvent({ date, kind, label });
      if (isCloudConfigured()) syncPetState().catch(() => {});
      render();
    });
    container.querySelectorAll('[data-del-ev]').forEach((b) => b.addEventListener('click', () => {
      deleteClinicalEvent(b.dataset.delEv);
      if (isCloudConfigured()) syncPetState().catch(() => {});
      render();
    }));
    container.querySelector('#kl-exp-csv')?.addEventListener('click', () => exportSessionsCsv(sliced));
    container.querySelector('#kl-exp-json')?.addEventListener('click', () => exportSessionsJson(sliced));
    container.querySelector('#kl-exp-share')?.addEventListener('click', () => exportOptometristReportHtml(allSorted));
    container.querySelector('#kl-top-share')?.addEventListener('click', () => exportOptometristReportHtml(allSorted));
    container.querySelector('#kl-exp-pdf')?.addEventListener('click', () => printOptometristReport(sliced));
    container.querySelector('#kl-top-pdf')?.addEventListener('click', () => printOptometristReport(allSorted));
  }

  render();
  return () => {};
}

export function renderCompareView(container, callbacks = {}) {
  if (!container) return () => {};
  ensureCompareStyles();

  let sourceMode = 'local'; let cloudSessions = []; let cloudMsg = ''; let cloudLoading = false;
  let pastedSessions = []; let pasteMsg = '';
  let filterMode = 'all'; let filterDevice = 'all'; let filterTime = 'all'; let filterPace = 'all'; let filterGame = 'all';
  let windowSize = 100; let advisorMsg = '';

  const applyFilters = (list) => list.filter((s) => {
    if (!s) return false;
    if (filterMode === 'dichoptic' && modeOf(s) !== 'dichoptic') return false;
    if (filterMode === 'forced_fusion' && !(modeOf(s) === 'dichoptic' && FORCED_FUSION_IDS.has(s.gameId))) return false;
    if (filterMode === 'patch' && modeOf(s) !== 'patch') return false;
    if (filterMode === 'patch_pl' && !(modeOf(s) === 'patch' && s.isPlGame)) return false;
    if (filterMode === 'patch_action' && !(modeOf(s) === 'patch' && !s.isPlGame)) return false;
    if (filterDevice !== 'all' && (s.deviceType || 'PC') !== filterDevice) return false;
    if (filterPace !== 'all' && (s.paceGroup || 'reflex') !== filterPace) return false;
    if (filterGame !== 'all' && s.gameId !== filterGame) return false;
    if (filterTime === 'weekday' && s.isWeekend) return false;
    if (filterTime === 'weekend' && !s.isWeekend) return false;
    if (['rano', 'popoludnie', 'wieczor'].includes(filterTime) && s.timeOfDay !== filterTime) return false;
    return true;
  });

  const groupStat = (list, pred) => {
    const sub = list.filter(pred);
    return {
      count: sub.length,
      acc: safeAvg(sub.map((s) => Number(s.accuracyPct))),
      rt: safeAvg(sub.map((s) => Number(s.medianReactionMs))),
      std: safeAvg(sub.map((s) => Number(s.reactionStdMs))),
      drop: safeAvg(sub.map((s) => Number(s.lateDropPct))),
      col: safeAvgFloat(sub.map((s) => Number(s.collisions)), 1)
    };
  };

  async function loadFromCloud() {
    if (!isCloudConfigured()) { cloudMsg = 'Skonfiguruj Supabase w zakładce Ustawienia.'; render(); return; }
    cloudLoading = true; cloudMsg = 'Pobieranie z chmury...'; render();
    try { cloudSessions = await fetchCloudSessions(150); cloudMsg = `✅ Pobrano ${cloudSessions.length} sesji.`; }
    catch (err) { cloudMsg = `⚠️ ${err?.message || 'Błąd.'}`; }
    finally { cloudLoading = false; render(); }
  }

  function render() {
    const cfg = loadParentConfig();
    const baseList = sourceMode === 'cloud' ? cloudSessions : (sourceMode === 'pasted' ? pastedSessions : loadSessions());
    const sorted = [...baseList].sort((a, b) => String(b.timestamp || '').localeCompare(String(a.timestamp || '')));
    const windowed = windowSize >= 999 ? sorted : sorted.slice(0, windowSize);
    const filtered = applyFilters(windowed);
    const alerts = computeParentAlerts(windowed);
    const advisor = evaluateAutoBalance(windowed, cfg.rightEyeContrast);

    const rgAll = groupStat(windowed, (s) => modeOf(s) === 'dichoptic' && isCleanSession(s));
    const ffAll = groupStat(windowed, (s) => modeOf(s) === 'dichoptic' && FORCED_FUSION_IDS.has(s.gameId) && isCleanSession(s));
    const pActAll = groupStat(windowed, (s) => modeOf(s) === 'patch' && !s.isPlGame && isCleanSession(s));
    const pPlAll = groupStat(windowed, (s) => modeOf(s) === 'patch' && s.isPlGame && isCleanSession(s));

    const sharedGamesRows = getPatchActionGames().map((g) => {
      const rg = groupStat(windowed, (s) => s.gameId === g.id && modeOf(s) === 'dichoptic' && isCleanSession(s));
      const pt = groupStat(windowed, (s) => s.gameId === g.id && modeOf(s) === 'patch' && isCleanSession(s));
      if (!rg.count && !pt.count) return '';
      return `<tr><td><strong>${g.icon} ${escapeHtml(g.name)}</strong></td><td>${rg.count ? `${rg.acc}% / ${rg.rt ?? '—'} ms (${rg.count})` : '—'}</td><td>${pt.count ? `${pt.acc}% / ${pt.rt ?? '—'} ms (${pt.count})` : '—'}</td><td>${deltaBadgeHtml(rg.acc !== null && pt.acc !== null ? rg.acc - pt.acc : null, '%')}</td></tr>`;
    }).filter(Boolean).join('');

    const plCompRows = PL_DEFS.map((d) => {
      const pc = summarizeThresholdByDevice(windowed, d.key, 'PC', true);
      const tch = summarizeThresholdByDevice(windowed, d.key, 'Dotyk', true);
      return `<tr><td><strong>${escapeHtml(d.label)}</strong></td><td>${pc.count ? `${formatPlVal(pc.first, d.key)} → ${formatPlVal(pc.latest, d.key)} (${deltaBadgeHtml(pc.delta, d.unit, true, d.digits)})` : '—'}</td><td>${tch.count ? `${formatPlVal(tch.first, d.key)} → ${formatPlVal(tch.latest, d.key)} (${deltaBadgeHtml(tch.delta, d.unit, true, d.digits)})` : '—'}</td></tr>`;
    }).join('');

    const chrono = [...filtered].reverse(); const mid = Math.floor(chrono.length / 2);
    const pA = chrono.length >= 2 ? chrono.slice(0, mid) : []; const pB = chrono.length >= 2 ? chrono.slice(mid) : [];
    const accA = safeAvg(pA.map((s) => Number(s.accuracyPct))); const accB = safeAvg(pB.map((s) => Number(s.accuracyPct)));
    const rtA = safeAvg(pA.map((s) => Number(s.medianReactionMs))); const rtB = safeAvg(pB.map((s) => Number(s.medianReactionMs)));
    const stdA = safeAvg(pA.map((s) => Number(s.reactionStdMs))); const stdB = safeAvg(pB.map((s) => Number(s.reactionStdMs)));
    const dropA = safeAvg(pA.map((s) => Number(s.lateDropPct))); const dropB = safeAvg(pB.map((s) => Number(s.lateDropPct)));
    const pcStat = groupStat(filtered, (s) => (s.deviceType || 'PC') === 'PC');
    const touchStat = groupStat(filtered, (s) => s.deviceType === 'Dotyk');
    const paceStats = ['reflex', 'saccade', 'tactical'].map((pg) => ({ label: paceLabel(pg), ...groupStat(filtered, (s) => (s.paceGroup || 'reflex') === pg) }));
    const todStats = ['rano', 'popoludnie', 'wieczor'].map((td) => ({ label: timeOfDayLabel(td), ...groupStat(filtered, (s) => s.timeOfDay === td) }));

    container.innerHTML = `
      <div class="kl-cmp-wrap">
        ${alerts.length ? `<section class="kl-cmp-card"><h3 class="kl-cmp-title" style="margin-bottom:8px;">🔔 Ciche Alerty Rodzica (${alerts.length})</h3>${alerts.map((a) => `<div class="${a.level === 'warn' ? 'kl-cmp-alert-w' : 'kl-cmp-alert-i'}">${escapeHtml(a.text)}</div>`).join('')}</section>` : ''}
        <section class="kl-cmp-card">
          <div class="kl-cmp-head">
            <div><h3 class="kl-cmp-title">🔎 Porównywarka Kliniczna (R/G vs Fuzja vs Matowa Taśma)</h3><p class="kl-cmp-sub">Porównuj tryby, 14 gier wymuszonej fuzji, 8 wspólnych gier akcji i 9 progów PL.</p></div>
            <div class="kl-cmp-row">
              <button type="button" class="kl-cmp-pill ${sourceMode === 'local' ? 'active' : ''}" data-src="local">💻 Lokalne (${loadSessions().length})</button>
              <button type="button" class="kl-cmp-pill ${sourceMode === 'cloud' ? 'active' : ''}" data-src="cloud">☁️ Chmura (${cloudSessions.length})</button>
              <button type="button" class="kl-cmp-pill ${sourceMode === 'pasted' ? 'active' : ''}" data-src="pasted">📋 CSV/JSON</button>
              <button type="button" class="kl-cmp-btn kl-cmp-btn-gold" id="kl-cmp-share">📤 Wyślij (HTML)</button>
              <button type="button" class="kl-cmp-btn" id="kl-cmp-pdf">🖨️ A4</button>
            </div>
          </div>
          ${sourceMode === 'cloud' ? `<div class="kl-cmp-row" style="margin-bottom:10px;"><button type="button" class="kl-cmp-btn kl-cmp-btn-gold" id="kl-cmp-refresh-cloud" ${cloudLoading ? 'disabled' : ''}>${cloudLoading ? '⏳...' : '🔄 Odśwież'}</button><span style="font-size:0.82rem;color:#ffd996;">${escapeHtml(cloudMsg)}</span></div>` : ''}
          ${sourceMode === 'pasted' ? `<div style="margin-bottom:10px;"><textarea id="kl-cmp-paste" class="kl-cmp-textarea" placeholder="Wklej CSV lub JSON..."></textarea><div class="kl-cmp-row" style="margin-top:6px;"><button type="button" class="kl-cmp-btn kl-cmp-btn-gold" id="kl-cmp-parse">Wczytaj</button><span style="font-size:0.82rem;color:#ffd996;">${escapeHtml(pasteMsg)}</span></div></div>` : ''}
          <div class="kl-cmp-row">
            <select id="kl-f-mode" class="kl-cmp-select"><option value="all" ${filterMode === 'all' ? 'selected' : ''}>Tryb: Wszystkie</option><option value="dichoptic" ${filterMode === 'dichoptic' ? 'selected' : ''}>👓 Tylko Okulary R/G</option><option value="forced_fusion" ${filterMode === 'forced_fusion' ? 'selected' : ''}>🧩 Wymuszona Fuzja (14 gier)</option><option value="patch" ${filterMode === 'patch' ? 'selected' : ''}>🩹 Tylko Matowa Taśma</option><option value="patch_pl" ${filterMode === 'patch_pl' ? 'selected' : ''}>🧠 Tylko PL (Taśma)</option><option value="patch_action" ${filterMode === 'patch_action' ? 'selected' : ''}>⚡ Tylko Akcja (Taśma)</option></select>
            <select id="kl-f-dev" class="kl-cmp-select"><option value="all" ${filterDevice === 'all' ? 'selected' : ''}>Urz.: Wszystkie</option><option value="PC" ${filterDevice === 'PC' ? 'selected' : ''}>PC</option><option value="Dotyk" ${filterDevice === 'Dotyk' ? 'selected' : ''}>Dotyk</option></select>
            <select id="kl-f-time" class="kl-cmp-select"><option value="all" ${filterTime === 'all' ? 'selected' : ''}>Pora: Wszystkie</option><option value="rano" ${filterTime === 'rano' ? 'selected' : ''}>Rano</option><option value="popoludnie" ${filterTime === 'popoludnie' ? 'selected' : ''}>Popołudnie</option><option value="wieczor" ${filterTime === 'wieczor' ? 'selected' : ''}>Wieczór</option><option value="weekday" ${filterTime === 'weekday' ? 'selected' : ''}>Pon–Pt</option><option value="weekend" ${filterTime === 'weekend' ? 'selected' : ''}>Weekend</option></select>
            <select id="kl-f-pace" class="kl-cmp-select"><option value="all" ${filterPace === 'all' ? 'selected' : ''}>Tempo: Wszystkie</option><option value="reflex" ${filterPace === 'reflex' ? 'selected' : ''}>Refleks</option><option value="saccade" ${filterPace === 'saccade' ? 'selected' : ''}>Sakkady</option><option value="tactical" ${filterPace === 'tactical' ? 'selected' : ''}>Taktyczne</option></select>
            <select id="kl-f-game" class="kl-cmp-select"><option value="all" ${filterGame === 'all' ? 'selected' : ''}>Gra: Wszystkie</option>${GAMES_CATALOG.map((g) => `<option value="${g.id}" ${filterGame === g.id ? 'selected' : ''}>${g.icon} ${escapeHtml(g.name)}</option>`).join('')}</select>
            <select id="kl-f-win" class="kl-cmp-select">${[15, 30, 50, 100, 999].map((n) => `<option value="${n}" ${windowSize === n ? 'selected' : ''}>${n >= 999 ? 'Wszystkie' : `Ost. ${n}`}</option>`).join('')}</select>
          </div>
        </section>

        <section class="kl-cmp-card patch-accent">
          <h3 class="kl-cmp-title" style="margin-bottom:8px;color:#a8d8ff;">👓 Okulary R/G vs 🧩 Fuzja vs 🩹 Matowa Taśma</h3>
          <div class="kl-cmp-kpis" style="margin-bottom:10px;">
            <div class="kl-cmp-kpi"><div class="kl-cmp-kpi-k">👓 R/G wszystkie (${rgAll.count})</div><div class="kl-cmp-kpi-v">${rgAll.acc ?? '—'}%</div><div class="kl-cmp-kpi-s">RT: ${rgAll.rt ?? '—'} ms • Drop: ${rgAll.drop !== null ? `${rgAll.drop}%` : '—'}</div></div>
            <div class="kl-cmp-kpi"><div class="kl-cmp-kpi-k">🧩 Wymuszona Fuzja (${ffAll.count})</div><div class="kl-cmp-kpi-v">${ffAll.acc ?? '—'}%</div><div class="kl-cmp-kpi-s">RT: ${ffAll.rt ?? '—'} ms • SD: ${ffAll.std ?? '—'} ms</div></div>
            <div class="kl-cmp-kpi"><div class="kl-cmp-kpi-k">⚡ Taśma — Akcja (${pActAll.count})</div><div class="kl-cmp-kpi-v">${pActAll.acc ?? '—'}%</div><div class="kl-cmp-kpi-s">RT: ${pActAll.rt ?? '—'} ms • Drop: ${pActAll.drop !== null ? `${pActAll.drop}%` : '—'}</div></div>
            <div class="kl-cmp-kpi"><div class="kl-cmp-kpi-k">🧠 Taśma — PL (${pPlAll.count})</div><div class="kl-cmp-kpi-v">${pPlAll.acc ?? '—'}%</div><div class="kl-cmp-kpi-s">RT: ${pPlAll.rt ?? '—'} ms • SD: ${pPlAll.std ?? '—'} ms</div></div>
          </div>
          <div class="kl-cmp-table-wrap" style="margin-bottom:10px;"><table class="kl-cmp-table" style="min-width:500px;"><thead><tr><th>Gra akcji (ta sama w R/G i Taśmie!)</th><th>👓 W R/G (oba oczy)</th><th>🩹 W Taśmie (tylko Oko L)</th><th>Różnica (R/G − Taśma)</th></tr></thead><tbody>${sharedGamesRows || '<tr><td colspan="4" style="text-align:center;color:#9eb0d8;padding:12px;">Zagraj w grę akcji w obu trybach, aby porównać wpływ tłumienia.</td></tr>'}</tbody></table></div>
          <div class="kl-cmp-table-wrap"><table class="kl-cmp-table" style="min-width:520px;"><thead><tr><th>9 Ćwiczeń PL (niżej = ostrzej!)</th><th>💻 PC (pierwszy → ostatni)</th><th>📱 Dotyk (pierwszy → ostatni)</th></tr></thead><tbody>${plCompRows}</tbody></table></div>
        </section>

        <section class="kl-cmp-card">
          <h3 class="kl-cmp-title" style="margin-bottom:8px;">🧭 Doradca Kontrastu Oka P (tylko czyste sesje 👓 R/G)</h3>
          <div class="kl-cmp-advisor">
            <div style="flex:1 1 220px;min-width:0;"><div style="font-weight:800;color:#ffe5a3;">Obecny: ${cfg.rightEyeContrast}% → Zalecany: ${advisor.recommendedContrast}% ${cfg.autoBalance ? '(Auto WŁ)' : '(Auto WYŁ)'}</div><div style="font-size:0.83rem;color:#d2dcf4;">${escapeHtml(advisor.reason)}</div>${advisorMsg ? `<div style="margin-top:5px;font-size:0.81rem;color:#8cf2ad;font-weight:700;">${escapeHtml(advisorMsg)}</div>` : ''}</div>
            ${advisor.action !== 'hold' ? `<button type="button" class="kl-cmp-btn kl-cmp-btn-gold" id="kl-apply-adv">✅ Zastosuj ${advisor.recommendedContrast}%</button>` : ''}
          </div>
        </section>

        <section class="kl-cmp-card">
          <h3 class="kl-cmp-title" style="margin-bottom:8px;">⚖️ Trend filtra: Wcześniejsze (${pA.length}) vs Nowsze (${pB.length})</h3>
          <div class="kl-cmp-kpis" style="margin-bottom:10px;">
            <div class="kl-cmp-kpi"><div class="kl-cmp-kpi-k">Skuteczność</div><div class="kl-cmp-kpi-v">${accB ?? '—'}%</div><div class="kl-cmp-kpi-s">Wcześniej: ${accA ?? '—'}% (${deltaBadgeHtml(accA !== null && accB !== null ? accB - accA : null, '%')})</div></div>
            <div class="kl-cmp-kpi"><div class="kl-cmp-kpi-k">Reakcja (med.)</div><div class="kl-cmp-kpi-v">${rtB !== null ? `${rtB} ms` : '—'}</div><div class="kl-cmp-kpi-s">Wcześniej: ${rtA ?? '—'} ms (${deltaBadgeHtml(rtA !== null && rtB !== null ? rtB - rtA : null, ' ms', true)})</div></div>
            <div class="kl-cmp-kpi"><div class="kl-cmp-kpi-k">Stabilność RT (SD)</div><div class="kl-cmp-kpi-v">${stdB !== null ? `${stdB} ms` : '—'}</div><div class="kl-cmp-kpi-s">Wcześniej: ${stdA ?? '—'} ms (${deltaBadgeHtml(stdA !== null && stdB !== null ? stdB - stdA : null, ' ms', true)})</div></div>
            <div class="kl-cmp-kpi"><div class="kl-cmp-kpi-k">Wytrzym. (Drop)</div><div class="kl-cmp-kpi-v">${dropB !== null ? `${dropB}%` : '—'}</div><div class="kl-cmp-kpi-s">Wcześniej: ${dropA ?? '—'}% (${deltaBadgeHtml(dropA !== null && dropB !== null ? dropB - dropA : null, '%', true)})</div></div>
            <div class="kl-cmp-kpi"><div class="kl-cmp-kpi-k">💻 PC (${pcStat.count})</div><div class="kl-cmp-kpi-v">${pcStat.acc ?? '—'}%</div><div class="kl-cmp-kpi-s">RT: ${pcStat.rt ?? '—'} ms</div></div>
            <div class="kl-cmp-kpi"><div class="kl-cmp-kpi-k">📱 Dotyk (${touchStat.count})</div><div class="kl-cmp-kpi-v">${touchStat.acc ?? '—'}%</div><div class="kl-cmp-kpi-s">RT: ${touchStat.rt ?? '—'} ms</div></div>
          </div>
          <div class="kl-cmp-charts">
            <div class="kl-cmp-chart-box"><h4>⚡ Grupy Tempa</h4><div class="kl-cmp-kpis" style="grid-template-columns:repeat(3,minmax(0,1fr));">${paceStats.map((ps) => `<div class="kl-cmp-kpi"><div class="kl-cmp-kpi-k">${ps.label} (${ps.count})</div><div class="kl-cmp-kpi-v">${ps.acc ?? '—'}%</div></div>`).join('')}</div></div>
            <div class="kl-cmp-chart-box"><h4>☀️ Pory Dnia</h4><div class="kl-cmp-kpis" style="grid-template-columns:repeat(3,minmax(0,1fr));">${todStats.map((ts) => `<div class="kl-cmp-kpi"><div class="kl-cmp-kpi-k">${ts.label.split(' ')[0]} (${ts.count})</div><div class="kl-cmp-kpi-v">${ts.acc ?? '—'}%</div></div>`).join('')}</div></div>
          </div>
        </section>
      </div>`;

    container.querySelectorAll('[data-src]').forEach((b) => b.addEventListener('click', () => { sourceMode = b.dataset.src; if (sourceMode === 'cloud' && !cloudSessions.length) loadFromCloud(); else render(); }));
    container.querySelector('#kl-cmp-refresh-cloud')?.addEventListener('click', () => loadFromCloud());
    container.querySelector('#kl-cmp-parse')?.addEventListener('click', () => { try { pastedSessions = parsePastedSessions(container.querySelector('#kl-cmp-paste')?.value || ''); pasteMsg = `Wczytano ${pastedSessions.length} sesji.`; } catch (err) { pasteMsg = err?.message || 'Błąd.'; } render(); });
    container.querySelector('#kl-f-mode')?.addEventListener('change', (e) => { filterMode = e.target.value; render(); });
    container.querySelector('#kl-f-dev')?.addEventListener('change', (e) => { filterDevice = e.target.value; render(); });
    container.querySelector('#kl-f-time')?.addEventListener('change', (e) => { filterTime = e.target.value; render(); });
    container.querySelector('#kl-f-pace')?.addEventListener('change', (e) => { filterPace = e.target.value; render(); });
    container.querySelector('#kl-f-game')?.addEventListener('change', (e) => { filterGame = e.target.value; render(); });
    container.querySelector('#kl-f-win')?.addEventListener('change', (e) => { windowSize = Number(e.target.value) || 100; render(); });
    container.querySelector('#kl-cmp-share')?.addEventListener('click', () => exportOptometristReportHtml(filtered));
    container.querySelector('#kl-cmp-pdf')?.addEventListener('click', () => printOptometristReport(filtered));
    container.querySelector('#kl-apply-adv')?.addEventListener('click', () => {
      const applyNow = async () => {
        saveParentConfig({ rightEyeContrast: advisor.recommendedContrast });
        advisorMsg = `Zastosowano kontrast Oka P: ${advisor.recommendedContrast}%.`;
        if (isCloudConfigured() && isParentCloudSignedIn()) { try { await pushRemoteParentConfig(); advisorMsg += ' Wysłano do chmury ☁️.'; } catch { /* ok */ } }
        callbacks.onConfigChanged?.(); render();
      };
      if (isParentUnlocked()) applyNow();
      else openPinModal({ title: 'Zmiana kontrastu Oka Prawego', subtitle: `Potwierdź PIN-em zmianę na ${advisor.recommendedContrast}%.`, onSuccess: applyNow });
    });
  }

  render();
  return () => {};
}