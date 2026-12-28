/**
 * Królestwo Leny — Raport Tygodnia, Progres (9 PL + Zdarzenia Kliniczne 📌), Porównywarka i PDF A4
 * Krok 11.6 (v7.00) | Zero NaN w SVG | Pełna responsywność mobilna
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
import { GAMES_CATALOG, getPatchActionGames } from '../games/registry.js';

const PL_DEFS = Object.freeze([
  { key: 'gabor',    label: '🌊 Gabor',      unit: '%',   digits: 0, title: 'Łatki Gabora (kontrast)' },
  { key: 'flankers', label: '🔍 Flankery',   unit: '%',   digits: 0, title: 'Ukryty Prążek (kontrast)' },
  { key: 'crowding', label: '🧱 Crowding E', unit: '×',   digits: 2, title: 'E w Ścisku (odstęp)' },
  { key: 'vernier',  label: '📏 Vernier',    unit: ' mm', digits: 1, title: 'Równe Linie (mm)' },
  { key: 'hunt',     label: '🔎 Landolt C',  unit: '%',   digits: 0, title: 'Tropienie Kontrastu' },
  { key: 'mot',      label: '✨ Świetliki',  unit: ' mm', digits: 1, title: 'Uwaga MOT (dystans mm)' },
  { key: 'contour',  label: '🌀 Pierścień',  unit: '%',   digits: 0, title: 'Integracja Konturów' },
  { key: 'motion',   label: '🌬️ Wiatr RDK',  unit: '%',   digits: 0, title: 'Ruch Globalny (spójność)' },
  { key: 'reading',  label: '📖 Wykreślanka',unit: '×',   digits: 2, title: 'Czytanie w Ścisku (odstęp)' }
]);

const EVENT_KIND_ICONS = Object.freeze({ glasses: '👓', tape: '🩹', visit: '👩‍⚕️', other: '📌' });
const modeOf = (s) => (s?.therapyMode === 'patch' ? 'patch' : 'dichoptic');
const validForPl = (s) => s && s.isPlGame && s.dataQuality !== 'low_attention' && Number.isFinite(Number(s.plThresholdValue)) && Number(s.plThresholdValue) > 0;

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

function safeAvgFloat(nums, digits = 1) {
  const clean = nums.filter((v) => Number.isFinite(v));
  return clean.length ? Number((clean.reduce((a, b) => a + b, 0) / clean.length).toFixed(digits)) : null;
}

function formatPlVal(val, plKey) {
  if (!Number.isFinite(Number(val)) || Number(val) <= 0) return '—';
  const def = PL_DEFS.find((d) => d.key === plKey) || PL_DEFS[0];
  return `${Number(val).toFixed(def.digits)}${def.unit}`;
}

function formatTotalTime(sec) {
  const s = Math.max(0, Math.floor(Number(sec) || 0));
  return `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, '0')} s`;
}

function fatigueFace(f) {
  const n = Number(f) || 1;
  return n <= 1 ? '😄 1' : (n === 2 ? '🙂 2' : (n === 3 ? '😐 3' : (n === 4 ? '🥱 4' : '😵 5')));
}

function paceLabel(p) { return p === 'saccade' ? 'Sakkady' : (p === 'tactical' ? 'Taktyczne' : 'Refleks'); }
function timeOfDayLabel(t) { return t === 'rano' ? 'Rano (05–11)' : (t === 'popoludnie' ? 'Popołudnie (12–17)' : 'Wieczór (18–04)'); }

function ensureCompareStyles() {
  let style = document.getElementById('kl-cmp-styles');
  if (!style) { style = document.createElement('style'); style.id = 'kl-cmp-styles'; document.head.appendChild(style); }
  style.textContent = `
    .kl-cmp-wrap { display:flex; flex-direction:column; gap:14px; width:100%; max-width:1020px; min-width:0; margin:0 auto; padding:4px 0 28px; color:#f8f5ec; box-sizing:border-box; overflow-x:clip; touch-action:manipulation; }
    .kl-cmp-card { width:100%; max-width:100%; min-width:0; box-sizing:border-box; overflow:hidden; background:linear-gradient(155deg,rgba(22,31,58,.88),rgba(13,19,38,.92)); border:1.5px solid rgba(246,206,114,.36); border-radius:20px; padding:16px; box-shadow:0 14px 34px rgba(5,8,22,.42); backdrop-filter:blur(10px); }
    .kl-cmp-card.patch-accent { border-color:rgba(130,195,255,.42); }
    .kl-cmp-card.week-accent { border-color:rgba(104,224,158,.48); background:linear-gradient(155deg,rgba(20,42,58,.90),rgba(12,19,38,.94)); }
    .kl-cmp-head { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:10px; margin-bottom:10px; min-width:0; }
    .kl-cmp-title { margin:0; font-size:1.1rem; font-weight:800; color:#ffe39d; }
    .kl-cmp-sub { margin:3px 0 0; font-size:0.85rem; color:#c5d1ec; line-height:1.42; }
    .kl-cmp-kpis { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,132px),1fr)); gap:9px; min-width:0; }
    .kl-cmp-kpi { min-width:0; background:rgba(10,16,34,.78); border:1px solid rgba(246,206,114,.24); border-radius:14px; padding:10px; box-sizing:border-box; }
    .kl-cmp-kpi-k { font-size:0.74rem; color:#aebce0; }
    .kl-cmp-kpi-v { font-size:1.12rem; font-weight:900; color:#ffe5a3; margin-top:2px; }
    .kl-cmp-kpi-s { font-size:0.73rem; color:#b7c8eb; margin-top:2px; word-break:break-word; }
    .kl-cmp-row { display:flex; flex-wrap:wrap; gap:7px; align-items:center; max-width:100%; min-width:0; }
    .kl-cmp-pill { appearance:none; padding:6px 11px; border-radius:999px; border:1.5px solid rgba(255,255,255,.18); background:rgba(12,18,36,.78); color:#d5def5; font-size:0.79rem; font-weight:700; cursor:pointer; touch-action:manipulation; }
    .kl-cmp-pill.active { background:linear-gradient(180deg,#f6cc6d,#d3992e); color:#1b1204; border-color:#fff0bd; }
    .kl-cmp-pill.active-patch { background:linear-gradient(180deg,#8ec8ff,#4f91e0); color:#0b182c; border-color:#dceeff; }
    .kl-cmp-select, .kl-cmp-input, .kl-cmp-textarea { max-width:100%; min-width:0; box-sizing:border-box; background:rgba(9,14,30,.86); color:#fff; border:1.5px solid rgba(246,206,114,.35); border-radius:12px; padding:8px 10px; font-size:0.84rem; }
    .kl-cmp-select { flex:1 1 135px; }
    .kl-cmp-input { flex:1 1 150px; }
    .kl-cmp-textarea { width:100%; min-height:80px; resize:vertical; font-family:ui-monospace,Menlo,monospace; font-size:0.8rem; }
    .kl-cmp-btn { appearance:none; border:1.5px solid rgba(246,206,114,.45); background:linear-gradient(180deg,rgba(54,74,128,.9),rgba(30,44,82,.94)); color:#fff9ea; font-weight:700; font-size:0.83rem; padding:8px 12px; border-radius:12px; cursor:pointer; touch-action:manipulation; }
    .kl-cmp-btn:disabled { opacity:.5; cursor:not-allowed; }
    .kl-cmp-btn-gold { background:linear-gradient(180deg,#f3c45f,#cc9129); color:#1c1304; border-color:#ffeaad; }
    .kl-cmp-charts { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr)); gap:12px; min-width:0; }
    .kl-cmp-chart-box { min-width:0; max-width:100%; box-sizing:border-box; overflow:hidden; background:rgba(9,14,30,.74); border:1px solid rgba(255,255,255,.12); border-radius:16px; padding:11px; }
    .kl-cmp-chart-box h4 { margin:0 0 8px; font-size:0.89rem; color:#ffe39d; }
    .kl-cmp-svg { display:block; width:100%; max-width:100%; height:auto; }
    .kl-cmp-zones { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:8px; margin-top:8px; }
    .kl-cmp-zone { min-width:0; background:rgba(10,16,34,.76); border:1px solid rgba(255,255,255,.12); border-radius:12px; padding:9px 6px; text-align:center; }
    .kl-cmp-bar { width:100%; height:8px; border-radius:999px; background:rgba(255,255,255,.1); overflow:hidden; margin-top:6px; }
    .kl-cmp-bar-fill { height:100%; border-radius:999px; background:linear-gradient(90deg,#62d49a,#f5c65b); }
    .kl-cmp-table-wrap { display:block; width:100%; max-width:100%; overflow-x:auto; -webkit-overflow-scrolling:touch; border-radius:12px; border:1px solid rgba(255,255,255,.12); box-sizing:border-box; }
    .kl-cmp-table { width:100%; border-collapse:collapse; font-size:0.79rem; min-width:620px; }
    .kl-cmp-table th, .kl-cmp-table td { padding:7px 8px; text-align:left; border-bottom:1px solid rgba(255,255,255,.08); white-space:nowrap; }
    .kl-cmp-table th { background:rgba(10,15,32,.9); color:#ffe39d; font-weight:800; }
    .kl-cmp-advisor { border-radius:16px; padding:12px 14px; background:rgba(14,22,46,.82); border:1.5px solid rgba(246,206,114,.44); display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:10px; }
    .kl-cmp-alert-w { background:rgba(212,112,46,.16); border:1px solid rgba(255,179,97,.48); border-radius:12px; padding:9px 12px; font-size:0.84rem; color:#ffdfb8; margin-bottom:7px; line-height:1.4; }
    .kl-cmp-alert-i { background:rgba(82,145,220,.14); border:1px solid rgba(130,195,255,.38); border-radius:12px; padding:9px 12px; font-size:0.84rem; color:#d8eaff; margin-bottom:7px; line-height:1.4; }
    .kl-ev-chip { display:inline-flex; align-items:center; gap:6px; padding:5px 10px; border-radius:999px; background:rgba(246,206,114,.14); border:1px solid rgba(246,206,114,.38); font-size:0.79rem; color:#ffe7aa; }
    .kl-delta-pos { color:#8cf2ad; font-weight:800; }
    .kl-delta-neg { color:#ff9ea8; font-weight:800; }
    .kl-delta-neu { color:#c7d4f0; font-weight:800; }
    @media (max-width:600px) { .kl-cmp-card { padding:13px; border-radius:16px; } .kl-cmp-title { font-size:1rem; } }
    #kl-print-report { display:none; }
    @media print {
      body > *:not(#kl-print-report) { display:none !important; }
      #kl-print-report { display:block !important; background:#fff !important; color:#111 !important; font-family:system-ui,Arial,sans-serif; padding:10mm; font-size:10.5pt; line-height:1.38; }
      #kl-print-report h1 { font-size:15.5pt; margin:0 0 4pt; }
      #kl-print-report h2 { font-size:11.5pt; margin:11pt 0 5pt; border-bottom:1px solid #bbb; padding-bottom:2pt; }
      #kl-print-report table { width:100%; border-collapse:collapse; font-size:8.4pt; margin-top:5pt; }
      #kl-print-report th, #kl-print-report td { border:1px solid #ccc; padding:3pt 4pt; text-align:left; }
      #kl-print-report th { background:#f2f2f2; }
      #kl-print-report .pr-grid { display:grid; grid-template-columns:repeat(3,1fr); gap:7pt; margin-top:5pt; }
      #kl-print-report .pr-box { border:1px solid #ccc; border-radius:4pt; padding:5pt; }
      #kl-print-report .pr-med { margin-top:11pt; font-size:8pt; color:#444; border-top:1px solid #ccc; padding-top:5pt; }
    }
  `;
}

export function evaluateAutoBalance(sessionsList, currentContrast = 60) {
  const curr = Math.round(clamp(currentContrast, 20, 100, 60));
  const sorted = [...(Array.isArray(sessionsList) ? sessionsList : [])]
    .filter((s) => s && modeOf(s) === 'dichoptic' && Number.isFinite(Number(s.accuracyPct)))
    .sort((a, b) => String(b.timestamp || '').localeCompare(String(a.timestamp || '')));

  if (!sorted.length) return { action: 'hold', delta: 0, recommendedContrast: curr, reason: 'Brak sesji R/G. Tryb Taśmy nigdy nie zmienia kontrastu Oka P.' };
  const latest = sorted[0]; const latestAcc = Number(latest.accuracyPct); const latestFat = Number(latest.fatigue) || 1;
  if (latestAcc < 55 || (latestFat >= 4 && latestAcc < 65)) {
    const nextVal = Math.round(clamp(curr - 5, 20, 100, curr)); const delta = nextVal - curr;
    return { action: delta < 0 ? 'down' : 'hold', delta, recommendedContrast: nextVal, reason: delta < 0 ? `Ostatnia runda R/G miała ${latestAcc}%. Obniż kontrast Oka P o 5% (do ${nextVal}%).` : `Ostatnia runda miała ${latestAcc}% (minimum 20%).` };
  }
  if (sorted.length >= 3) {
    const last3 = sorted.slice(0, 3);
    if (last3.every((s) => (Number(s.rightEyeContrast) || curr) >= curr - 1 && Number(s.accuracyPct) >= 85 && (Number(s.collisions) || 0) <= 1 && (Number(s.fatigue) || 1) <= 3)) {
      const nextVal = Math.round(clamp(curr + 4, 20, 100, curr)); const delta = nextVal - curr;
      return { action: delta > 0 ? 'up' : 'hold', delta, recommendedContrast: nextVal, reason: delta > 0 ? `3 rundy R/G ≥85%! Podnieś kontrast Oka P o +4% (do ${nextVal}%).` : '3 świetne rundy R/G na 100%!' };
    }
  }
  return { action: 'hold', delta: 0, recommendedContrast: curr, reason: `Stabilna strefa R/G (${latestAcc}%). Utrzymaj ${curr}%.` };
}

function buildLineChartSvg({ items, series, minY = null, maxY = null, unit = '%', height = 188, note = '', events = [] }) {
  const W = 440; const H = height; const padL = 46; const padR = 16; const padT = 20; const padB = 26;
  const plotW = W - padL - padR; const plotH = H - padT - padB;
  if (!Array.isArray(items) || !items.length) return '<div style="padding:26px 10px;text-align:center;color:#9eb0d8;font-size:0.83rem;">Brak sesji do wykresu.</div>';

  const allVals = [];
  for (const s of series) for (const it of items) { const v = Number(it[s.key]); if (Number.isFinite(v)) allVals.push(v); }
  if (!allVals.length) return '<div style="padding:26px 10px;text-align:center;color:#9eb0d8;font-size:0.83rem;">Brak pomiarów dla tej serii.</div>';

  const rawMin = minY !== null ? minY : Math.floor(Math.min(...allVals) * 0.85);
  const rawMax = maxY !== null ? maxY : Math.ceil(Math.max(...allVals) * 1.15);
  const lo = Number.isFinite(rawMin) ? rawMin : 0;
  const hi = Number.isFinite(rawMax) && rawMax > lo ? rawMax : lo + 1;
  const spanY = Math.max(0.01, hi - lo);
  const xFor = (idx) => (items.length <= 1 ? padL + plotW / 2 : padL + (idx / (items.length - 1)) * plotW);
  const yFor = (val) => padT + plotH - ((clamp(val, lo, hi, lo) - lo) / spanY) * plotH;
  const fmtTick = (v) => (spanY <= 8 ? v.toFixed(1) : String(Math.round(v)));

  const gridSvg = [lo, (lo + hi) / 2, hi].map((tv) => {
    const y = yFor(tv).toFixed(1);
    return `<line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="rgba(255,255,255,0.12)" stroke-width="1"/><text x="${padL - 6}" y="${Number(y) + 4}" text-anchor="end" fill="#9fb0d8" font-size="9.5">${fmtTick(tv)}${escapeHtml(unit)}</text>`;
  }).join('');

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
      eventsSvg += `<line x1="${vx.toFixed(1)}" y1="${padT}" x2="${vx.toFixed(1)}" y2="${padT + plotH}" stroke="#ffd978" stroke-width="1.5" stroke-dasharray="3 3"/><text x="${vx.toFixed(1)}" y="${padT - 5}" text-anchor="middle" fill="#ffe599" font-size="9">${ico} ${escapeHtml(ev.label.slice(0, 12))}</text>`;
    }
  }

  const seriesSvg = series.map((s) => {
    const pts = [];
    for (let i = 0; i < items.length; i += 1) {
      const v = Number(items[i][s.key]);
      if (Number.isFinite(v)) pts.push({ x: xFor(i), y: yFor(v) });
    }
    if (!pts.length) return '';
    const poly = pts.length >= 2 ? `<polyline fill="none" stroke="${s.color}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" points="${pts.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ')}"/>` : '';
    return poly + pts.map((c) => `<circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="3.6" fill="${s.color}"/>`).join('');
  }).join('');

  const legend = series.map((s) => `<span style="display:inline-flex;align-items:center;gap:5px;margin-right:10px;font-size:0.74rem;color:#ccd8f2;"><span style="width:9px;height:9px;border-radius:50%;background:${s.color};display:inline-block;"></span>${escapeHtml(s.label)}</span>`).join('');
  return `<svg class="kl-cmp-svg" viewBox="0 0 ${W} ${H}">${gridSvg}${eventsSvg}${seriesSvg}<text x="${padL}" y="${H - 6}" fill="#8f9fc4" font-size="9">Starsze (${items.length})</text><text x="${W - padR}" y="${H - 6}" text-anchor="end" fill="#8f9fc4" font-size="9">${escapeHtml(note || 'Najnowsze')}</text></svg><div style="margin-top:4px;">${legend}</div>`;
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

function summarizePlByDevice(allSessions, plKey, deviceType = null) {
  const chrono = allSessions
    .filter((s) => validForPl(s) && s.plKey === plKey && (!deviceType || (s.deviceType || 'PC') === deviceType))
    .sort((a, b) => String(a.timestamp || '').localeCompare(String(b.timestamp || '')));
  if (!chrono.length) return { count: 0, first: null, latest: null, best: null, delta: null };
  const vals = chrono.map((s) => Number(s.plThresholdValue));
  return { count: vals.length, first: vals[0], latest: vals[vals.length - 1], best: Math.min(...vals), delta: vals.length >= 2 ? Number((vals[vals.length - 1] - vals[0]).toFixed(2)) : null };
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

export function printOptometristReport(sessions) {
  ensureCompareStyles();
  const cfg = loadParentConfig(); const cal = loadDeviceCalibration(); const prof = getActiveProfile(); const pet = loadPetState();
  const sorted = [...sessions].sort((a, b) => String(b.timestamp || '').localeCompare(String(a.timestamp || '')));
  const rgList = sorted.filter((s) => modeOf(s) === 'dichoptic');
  const patchList = sorted.filter((s) => modeOf(s) === 'patch');
  const advisor = evaluateAutoBalance(rgList, cfg.rightEyeContrast);
  const totalSec = sorted.reduce((acc, s) => acc + (Number(s.durationSec) || 0), 0);
  const events = pet.clinicalEvents || [];

  const plRowsHtml = PL_DEFS.map((d) => {
    const pc = summarizePlByDevice(sorted, d.key, 'PC');
    const tch = summarizePlByDevice(sorted, d.key, 'Dotyk');
    return `<tr><td>${escapeHtml(d.title)}</td><td>${pc.count ? `${formatPlVal(pc.first, d.key)} → ${formatPlVal(pc.latest, d.key)} (najl. ${formatPlVal(pc.best, d.key)})` : '—'}</td><td>${tch.count ? `${formatPlVal(tch.first, d.key)} → ${formatPlVal(tch.latest, d.key)} (najl. ${formatPlVal(tch.best, d.key)})` : '—'}</td></tr>`;
  }).join('');

  document.getElementById('kl-print-report')?.remove();
  const div = document.createElement('div');
  div.id = 'kl-print-report';
  div.innerHTML = `
    <h1>Karta Wizyty — Trening Wzroku (R/G + Matowa Taśma)</h1>
    <div>Profil: <strong>corka_8</strong> | Data: <strong>${escapeHtml(getTodayKey())}</strong> | Sesje: <strong>${sorted.length}</strong> (R/G: ${rgList.length}, Taśma: ${patchList.length}) • Czas: ${formatTotalTime(totalSec)}</div>
    <div style="margin-top:3pt;font-size:9pt;">R/G: L-Zielony / P-Czerwony (${cfg.rightEyeContrast}%) • Ekran: ${escapeHtml(prof.name)} (${cal.pxPerMm.toFixed(2)} px/mm, γ=${cal.gamma})</div>
    ${events.length ? `<h2>1. Zdarzenia Kliniczne</h2><div>${events.map((e) => `${escapeHtml(e.date)}: <strong>${escapeHtml(e.label)}</strong>`).join(' &nbsp;|&nbsp; ')}</div>` : ''}
    <h2>${events.length ? '2' : '1'}. Tryb Dichoptyczny (Okulary R/G)</h2>
    <div class="pr-grid">
      <div class="pr-box"><strong>Skuteczność R/G:</strong><br/>${safeAvg(rgList.map((s) => Number(s.accuracyPct))) ?? '—'}%</div>
      <div class="pr-box"><strong>Reakcja (med. / SD):</strong><br/>${safeAvg(rgList.map((s) => Number(s.medianReactionMs))) ?? '—'} / ${safeAvg(rgList.map((s) => Number(s.reactionStdMs))) ?? '—'} ms</div>
      <div class="pr-box"><strong>Auto-Balans R/G:</strong><br/>${advisor.recommendedContrast}% (teraz ${cfg.rightEyeContrast}%)</div>
    </div>
    <h2>${events.length ? '3' : '2'}. Progi Perceptual Learning — Matowa Taśma (niżej = ostrzej!)</h2>
    <table><thead><tr><th>Ćwiczenie PL</th><th>PC (pierwszy → ostatni)</th><th>Smartfon/Tablet (pierwszy → ostatni)</th></tr></thead><tbody>${plRowsHtml}</tbody></table>
    <h2>${events.length ? '4' : '3'}. Ostatnie sesje (max 22)</h2>
    <table>
      <thead><tr><th>Data</th><th>Tryb</th><th>Gra</th><th>Poz.</th><th>Skut.</th><th>Próg PL</th><th>RT med.</th><th>Oczy</th><th>Urz.</th></tr></thead>
      <tbody>${sorted.slice(0, 22).map((s) => `<tr><td>${escapeHtml(s.dateTimeLocal || '')}</td><td>${modeOf(s) === 'patch' ? 'Taśma' : 'R/G'}</td><td>${escapeHtml(s.gameName || s.gameId)}</td><td>${s.level || 1}</td><td>${s.accuracyPct ?? 0}%</td><td>${s.isPlGame ? formatPlVal(s.plThresholdValue, s.plKey) : '—'}</td><td>${s.medianReactionMs ? `${s.medianReactionMs} ms` : '—'}</td><td>${s.fatigue ?? 1}/5</td><td>${escapeHtml(s.deviceType || 'PC')}</td></tr>`).join('') || '<tr><td colspan="9">Brak sesji.</td></tr>'}</tbody>
    </table>
    <div class="pr-med"><strong>Zastrzeżenie:</strong> Aplikacja edukacyjno-wspomagająca — nie stanowi wyrobu medycznego ani diagnozy.</div>`;
  document.body.appendChild(div);
  const cleanupPrint = () => { div.remove(); window.removeEventListener('afterprint', cleanupPrint); };
  window.addEventListener('afterprint', cleanupPrint);
  window.print();
  setTimeout(cleanupPrint, 2500);
}

export function renderProgressView(container, callbacks = {}) {
  if (!container) return () => {};
  ensureCompareStyles();
  let windowSize = 30;
  let modeFilter = 'all';
  let activePlKey = 'gabor';
  let syncMsg = '';
  let weekAdvMsg = '';
  let syncing = false;

  function render() {
    const cfg = loadParentConfig();
    const allSorted = [...loadSessions()].sort((a, b) => String(b.timestamp || '').localeCompare(String(a.timestamp || '')));
    const byMode = modeFilter === 'all' ? allSorted : allSorted.filter((s) => modeOf(s) === modeFilter);
    const sliced = windowSize >= 999 ? byMode : byMode.slice(0, windowSize);
    const chrono = [...sliced].reverse().map((s) => ({ ...s, tsDate: sessionDateKey(s) }));
    const pet = loadPetState();
    const events = pet.clinicalEvents || [];
    const pendingCount = getUnsyncedSessions().length;
    const hasCloud = isCloudConfigured();

    // Raport Tygodnia (ostatnie 7 dni kalendarzowych)
    const nowDate = new Date();
    const cutoff7 = getTodayKey(new Date(nowDate.getFullYear(), nowDate.getMonth(), nowDate.getDate() - 6, 12, 0, 0));
    const weekSessions = allSorted.filter((s) => sessionDateKey(s) >= cutoff7);
    const weekActiveDays = new Set(weekSessions.map(sessionDateKey).filter(Boolean)).size;
    const weekRgSec = weekSessions.filter((s) => modeOf(s) === 'dichoptic').reduce((a, s) => a + (Number(s.durationSec) || 0), 0);
    const weekPatchSec = weekSessions.filter((s) => modeOf(s) === 'patch').reduce((a, s) => a + (Number(s.durationSec) || 0), 0);
    const weekTotalSec = weekRgSec + weekPatchSec;
    const weekAvgAcc = safeAvg(weekSessions.map((s) => Number(s.accuracyPct)));
    const weekAdvisor = evaluateAutoBalance(allSorted, cfg.rightEyeContrast);
    const weekAdvHint = weekAdvisor.action === 'up'
      ? `📈 R/G idzie świetnie — można podnieść kontrast Oka P z ${cfg.rightEyeContrast}% na ${weekAdvisor.recommendedContrast}%.`
      : (weekAdvisor.action === 'down'
          ? `📉 Warto obniżyć kontrast Oka P z ${cfg.rightEyeContrast}% na ${weekAdvisor.recommendedContrast}% (łatwiej dla L).`
          : `✅ Kontrast Oka P (${cfg.rightEyeContrast}%) jest w stabilnej, dobrej strefie.`);

    const totalSec = sliced.reduce((a, s) => a + (Number(s.durationSec) || 0), 0);
    const avgAcc = safeAvg(sliced.map((s) => Number(s.accuracyPct)));
    const avgRt = safeAvg(sliced.map((s) => Number(s.medianReactionMs)));
    const avgBal = safeAvg(sliced.map((s) => Number(s.balanceIndex)));
    const avgFus = safeAvg(sliced.map((s) => Number(s.fusionCatchPct)));
    const leftAcc = safeAvg(sliced.map((s) => Number(s.leftFieldAcc)));
    const centerAcc = safeAvg(sliced.map((s) => Number(s.centerFieldAcc)));
    const rightAcc = safeAvg(sliced.map((s) => Number(s.rightFieldAcc)));

    const accSeries = modeFilter === 'patch'
      ? [{ key: 'accuracyPct', label: 'Skuteczność w Taśmie (%)', color: '#78c6ff' }]
      : [{ key: 'accuracyPct', label: 'Skuteczność (%)', color: '#f5c965' }, { key: 'rightEyeContrast', label: 'Kontrast Oka P (%)', color: '#f07178' }];
    const accChart = buildLineChartSvg({ items: chrono, minY: 0, maxY: 100, unit: '%', series: accSeries, events });
    const rtChart = buildLineChartSvg({ items: chrono, minY: 0, maxY: null, unit: ' ms', series: [{ key: 'medianReactionMs', label: 'Mediana czasu reakcji (ms)', color: '#7be0a6' }], events });

    const plDef = PL_DEFS.find((d) => d.key === activePlKey) || PL_DEFS[0];
    const plItems = buildPlThresholdRows(allSorted, activePlKey);
    const plChart = buildLineChartSvg({
      items: plItems, minY: 0, maxY: null, unit: plDef.unit, note: 'niżej = ostrzej!', events,
      series: [{ key: 'pcVal', label: 'PC (~55 cm)', color: '#f5c965' }, { key: 'touchVal', label: 'Smartfon/Tablet (~38 cm)', color: '#78c6ff' }]
    });

    const plCardsHtml = PL_DEFS.map((d) => {
      const pc = summarizePlByDevice(allSorted, d.key, 'PC');
      const tch = summarizePlByDevice(allSorted, d.key, 'Dotyk');
      return `<div class="kl-cmp-kpi"><div class="kl-cmp-kpi-k">${d.label}</div><div class="kl-cmp-kpi-v">${pc.best !== null ? formatPlVal(pc.best, d.key) : (tch.best !== null ? formatPlVal(tch.best, d.key) : '—')}</div><div class="kl-cmp-kpi-s">PC: ${formatPlVal(pc.best, d.key)} (${pc.count}) • Dotyk: ${formatPlVal(tch.best, d.key)} (${tch.count})</div></div>`;
    }).join('');

    const eventsChipsHtml = events.map((ev) => `
      <span class="kl-ev-chip">${EVENT_KIND_ICONS[ev.kind] || '📌'} <strong>${escapeHtml(ev.date)}</strong> ${escapeHtml(ev.label)}
        <button type="button" data-del-ev="${escapeHtml(ev.id)}" style="background:none;border:none;color:#ff9fa8;cursor:pointer;font-weight:900;padding:0 2px;">✕</button>
      </span>`).join('');

    const rowsHtml = sliced.map((s) => `
      <tr>
        <td>${escapeHtml(s.dateTimeLocal || '—')}</td>
        <td>${modeOf(s) === 'patch' ? '🩹 Taśma' : '👓 R/G'}</td>
        <td><strong>${escapeHtml(s.gameName || s.gameId)}</strong>${s.dataQuality === 'low_attention' ? ' ⚠️' : ''}</td>
        <td>${s.level || 1}</td><td>${'⭐'.repeat(clamp(s.starsEarned, 0, 3, 0)) || '—'}</td>
        <td>${s.isPlGame ? formatPlVal(s.plThresholdValue, s.plKey) : `${s.rightEyeContrast ?? '—'}%`}</td>
        <td>${s.hits ?? 0}/${s.misses ?? 0}</td><td><strong>${s.accuracyPct ?? 0}%</strong></td>
        <td>${s.medianReactionMs ? `${s.medianReactionMs} ms` : '—'}</td>
        <td>${fatigueFace(s.fatigue)}</td><td>${escapeHtml(s.deviceType || 'PC')} ${s.synced ? '☁️' : ''}</td>
      </tr>`).join('');

    container.innerHTML = `
      <div class="kl-cmp-wrap">
        <section class="kl-cmp-card week-accent">
          <div class="kl-cmp-head">
            <div>
              <h3 class="kl-cmp-title" style="color:#9cf5be;">📊 Raport Tygodnia Rodzica (ostatnie 7 dni)</h3>
              <p class="kl-cmp-sub">Szybkie podsumowanie regularności Leny oraz sugestia kontrastu jednym rzutem oka.</p>
            </div>
            <span class="kl-cmp-pill active" style="cursor:default;">🔥 Seria: ${pet.streakDays} dni</span>
          </div>
          <div class="kl-cmp-kpis" style="margin-bottom:10px;">
            <div class="kl-cmp-kpi">
              <div class="kl-cmp-kpi-k">Dni z ćwiczeniami</div>
              <div class="kl-cmp-kpi-v">${weekActiveDays} / 7 dni</div>
              <div class="kl-cmp-kpi-s">Ten tydz. Pon–Nd: ${(pet.weeklyCalendar?.days || []).length}/7</div>
            </div>
            <div class="kl-cmp-kpi">
              <div class="kl-cmp-kpi-k">Czas (ost. 7 dni)</div>
              <div class="kl-cmp-kpi-v">${formatTotalTime(weekTotalSec)}</div>
              <div class="kl-cmp-kpi-s">👓 ${Math.round(weekRgSec / 60)} min • 🩹 ${Math.round(weekPatchSec / 60)} min</div>
            </div>
            <div class="kl-cmp-kpi">
              <div class="kl-cmp-kpi-k">Średnia celność</div>
              <div class="kl-cmp-kpi-v">${weekAvgAcc !== null ? `${weekAvgAcc}%` : '—'}</div>
              <div class="kl-cmp-kpi-s">${weekSessions.length} ukończonych rund</div>
            </div>
          </div>
          <div class="kl-cmp-advisor">
            <div style="flex:1 1 220px;min-width:0;">
              <div style="font-size:0.86rem;font-weight:800;color:#e8f7ff;">${escapeHtml(weekAdvHint)}</div>
              ${weekAdvMsg ? `<div style="margin-top:4px;font-size:0.81rem;color:#9bf3b4;font-weight:700;">${escapeHtml(weekAdvMsg)}</div>` : ''}
            </div>
            ${weekAdvisor.action !== 'hold' ? `<button type="button" class="kl-cmp-btn kl-cmp-btn-gold" id="kl-week-apply-adv">✅ Zastosuj ${weekAdvisor.recommendedContrast}%</button>` : ''}
          </div>
        </section>

        <section class="kl-cmp-card">
          <div class="kl-cmp-head">
            <div><h3 class="kl-cmp-title">📈 Progres i Ukryta Telemetria</h3><p class="kl-cmp-sub">Filtruj osobno Okulary R/G oraz Matową Taśmę.${syncMsg ? `<br/><strong style="color:#9bf3b4;">${escapeHtml(syncMsg)}</strong>` : ''}</p></div>
            <div class="kl-cmp-row">
              ${hasCloud ? `<button type="button" class="kl-cmp-btn kl-cmp-btn-gold" id="kl-prog-sync" ${syncing ? 'disabled' : ''}>${syncing ? '⏳...' : `☁️ Synchr.${pendingCount > 0 ? ` (${pendingCount})` : ''}`}</button>` : ''}
              ${[10, 30, 50, 999].map((n) => `<button type="button" class="kl-cmp-pill ${windowSize === n ? 'active' : ''}" data-win="${n}">${n >= 999 ? 'Wszystkie' : `Ost. ${n}`}</button>`).join('')}
            </div>
          </div>
          <div class="kl-cmp-row" style="margin-bottom:10px;">
            <button type="button" class="kl-cmp-pill ${modeFilter === 'all' ? 'active' : ''}" data-mfilt="all">Wszystkie</button>
            <button type="button" class="kl-cmp-pill ${modeFilter === 'dichoptic' ? 'active' : ''}" data-mfilt="dichoptic">👓 Okulary R/G</button>
            <button type="button" class="kl-cmp-pill ${modeFilter === 'patch' ? 'active-patch' : ''}" data-mfilt="patch">🩹 Matowa Taśma</button>
          </div>
          <div class="kl-cmp-kpis">
            <div class="kl-cmp-kpi"><div class="kl-cmp-kpi-k">Ukończone rundy</div><div class="kl-cmp-kpi-v">${sliced.length}</div><div class="kl-cmp-kpi-s">Czas: ${formatTotalTime(totalSec)}</div></div>
            <div class="kl-cmp-kpi"><div class="kl-cmp-kpi-k">Skuteczność</div><div class="kl-cmp-kpi-v">${avgAcc !== null ? `${avgAcc}%` : '—'}</div><div class="kl-cmp-kpi-s">Balans: ${avgBal !== null ? `${avgBal}/100` : '—'}</div></div>
            <div class="kl-cmp-kpi"><div class="kl-cmp-kpi-k">Reakcja (med.)</div><div class="kl-cmp-kpi-v">${avgRt !== null ? `${avgRt} ms` : '—'}</div><div class="kl-cmp-kpi-s">Fuzja (R/G): ${avgFus !== null ? `${avgFus}%` : '—'}</div></div>
          </div>
        </section>

        ${modeFilter !== 'dichoptic' ? `
          <section class="kl-cmp-card patch-accent">
            <div class="kl-cmp-head"><div><h3 class="kl-cmp-title" style="color:#a8d8ff;">🧠 Progi Ostrości — 9 Gier PL (niżej = ostrzej!)</h3><p class="kl-cmp-sub">Osobne serie dla PC (~55 cm) i Smartfona (~38 cm).</p></div></div>
            <div class="kl-cmp-row" style="margin-bottom:10px;">${PL_DEFS.map((d) => `<button type="button" class="kl-cmp-pill ${activePlKey === d.key ? 'active-patch' : ''}" data-plkey="${d.key}">${d.label}</button>`).join('')}</div>
            <div class="kl-cmp-chart-box" style="margin-bottom:10px;"><h4>${escapeHtml(plDef.title)} — PC vs Dotyk</h4>${plChart}</div>
            <div class="kl-cmp-kpis">${plCardsHtml}</div>
          </section>` : ''}

        <section class="kl-cmp-card">
          <div class="kl-cmp-charts">
            <div class="kl-cmp-chart-box"><h4>📊 Skuteczność</h4>${accChart}</div>
            <div class="kl-cmp-chart-box"><h4>⚡ Czas reakcji (Mediana ms)</h4>${rtChart}</div>
          </div>
        </section>

        <section class="kl-cmp-card">
          <h3 class="kl-cmp-title" style="margin-bottom:6px;">📌 Dziennik Wydarzeń Klinicznych (znaczniki na wykresach)</h3>
          <p class="kl-cmp-sub" style="margin-bottom:8px;">Zapisuj zmiany szkieł, taśmy lub wizyty u optometrysty — pojawią się na wykresach i w Karcie Wizyty PDF.</p>
          <div class="kl-cmp-row" style="margin-bottom:10px;">
            <input type="date" id="kl-ev-date" class="kl-cmp-input" style="flex:0 1 140px;" value="${getTodayKey()}"/>
            <select id="kl-ev-kind" class="kl-cmp-select" style="flex:0 1 145px;">
              <option value="glasses">👓 Nowe szkła</option>
              <option value="tape">🩹 Zmiana taśmy</option>
              <option value="visit">👩‍⚕️ Wizyta</option>
              <option value="other">📌 Inne</option>
            </select>
            <input type="text" id="kl-ev-lbl" class="kl-cmp-input" maxlength="60" placeholder="np. Szkła +5,0 D"/>
            <button type="button" class="kl-cmp-btn kl-cmp-btn-gold" id="kl-ev-add">+ Dodaj</button>
          </div>
          <div class="kl-cmp-row">${eventsChipsHtml || '<span style="font-size:0.8rem;color:#9eb0d8;">Brak dodanych wydarzeń.</span>'}</div>
        </section>

        <section class="kl-cmp-card">
          <h3 class="kl-cmp-title" style="margin-bottom:6px;">👁️ Strefy Pola Widzenia (L / Ś / P)</h3>
          <div class="kl-cmp-zones">
            ${[{ lbl: '⬅️ Lewa', val: leftAcc }, { lbl: '🎯 Środek', val: centerAcc }, { lbl: '➡️ Prawa', val: rightAcc }].map((z) => `<div class="kl-cmp-zone"><div style="font-size:0.78rem;color:#c2d0ee;">${z.lbl}</div><div style="font-size:1.05rem;font-weight:900;color:#ffe4a0;margin-top:3px;">${z.val !== null ? `${z.val}%` : '—'}</div><div class="kl-cmp-bar"><div class="kl-cmp-bar-fill" style="width:${z.val ?? 0}%;"></div></div></div>`).join('')}
          </div>
        </section>

        <section class="kl-cmp-card">
          <div class="kl-cmp-head">
            <h3 class="kl-cmp-title">📋 Dziennik Sesji (${sliced.length})</h3>
            <div class="kl-cmp-row">
              <button type="button" class="kl-cmp-btn" id="kl-exp-csv">📊 CSV</button>
              <button type="button" class="kl-cmp-btn" id="kl-exp-json">💾 JSON</button>
              <button type="button" class="kl-cmp-btn kl-cmp-btn-gold" id="kl-exp-pdf">🖨️ Karta Wizyty PDF (A4)</button>
            </div>
          </div>
          <div class="kl-cmp-table-wrap">
            <table class="kl-cmp-table">
              <thead><tr><th>Data</th><th>Tryb</th><th>Gra</th><th>Poz.</th><th>⭐</th><th>Kontr./Próg</th><th>T/P</th><th>Skut.</th><th>RT</th><th>Oczy</th><th>Urz.</th></tr></thead>
              <tbody>${rowsHtml || '<tr><td colspan="11" style="text-align:center;color:#9eb0d8;padding:16px;">Brak sesji w tym filtrze.</td></tr>'}</tbody>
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
    container.querySelector('#kl-exp-pdf')?.addEventListener('click', () => printOptometristReport(sliced));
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

  const deltaBadge = (val, unit = '', invert = false, digits = 0) => {
    if (val === null || !Number.isFinite(val)) return '<span class="kl-delta-neu">—</span>';
    if (Math.abs(val) < 0.001) return `<span class="kl-delta-neu">0${unit}</span>`;
    const cls = (invert ? val < 0 : val > 0) ? 'kl-delta-pos' : 'kl-delta-neg';
    return `<span class="${cls}">${val > 0 ? '+' : ''}${val.toFixed(digits)}${unit}</span>`;
  };

  const groupStat = (list, pred) => {
    const sub = list.filter(pred);
    return { count: sub.length, acc: safeAvg(sub.map((s) => Number(s.accuracyPct))), rt: safeAvg(sub.map((s) => Number(s.medianReactionMs))), col: safeAvgFloat(sub.map((s) => Number(s.collisions)), 1) };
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

    const rgAll = groupStat(windowed, (s) => modeOf(s) === 'dichoptic');
    const pActAll = groupStat(windowed, (s) => modeOf(s) === 'patch' && !s.isPlGame);
    const pPlAll = groupStat(windowed, (s) => modeOf(s) === 'patch' && s.isPlGame);

    const sharedGamesRows = getPatchActionGames().map((g) => {
      const rg = groupStat(windowed, (s) => s.gameId === g.id && modeOf(s) === 'dichoptic');
      const pt = groupStat(windowed, (s) => s.gameId === g.id && modeOf(s) === 'patch');
      if (!rg.count && !pt.count) return '';
      return `<tr><td><strong>${g.icon} ${escapeHtml(g.name)}</strong></td><td>${rg.count ? `${rg.acc}% / ${rg.rt ?? '—'} ms (${rg.count})` : '—'}</td><td>${pt.count ? `${pt.acc}% / ${pt.rt ?? '—'} ms (${pt.count})` : '—'}</td><td>${deltaBadge(rg.acc !== null && pt.acc !== null ? pt.acc - rg.acc : null, '%')}</td></tr>`;
    }).filter(Boolean).join('');

    const plCompRows = PL_DEFS.map((d) => {
      const pc = summarizePlByDevice(windowed, d.key, 'PC');
      const tch = summarizePlByDevice(windowed, d.key, 'Dotyk');
      return `<tr><td><strong>${escapeHtml(d.label)}</strong></td><td>${pc.count ? `${formatPlVal(pc.first, d.key)} → ${formatPlVal(pc.latest, d.key)} (${deltaBadge(pc.delta, d.unit, true, d.digits)})` : '—'}</td><td>${tch.count ? `${formatPlVal(tch.first, d.key)} → ${formatPlVal(tch.latest, d.key)} (${deltaBadge(tch.delta, d.unit, true, d.digits)})` : '—'}</td></tr>`;
    }).join('');

    const chrono = [...filtered].reverse(); const mid = Math.floor(chrono.length / 2);
    const pA = chrono.length >= 2 ? chrono.slice(0, mid) : []; const pB = chrono.length >= 2 ? chrono.slice(mid) : [];
    const accA = safeAvg(pA.map((s) => Number(s.accuracyPct))); const accB = safeAvg(pB.map((s) => Number(s.accuracyPct)));
    const rtA = safeAvg(pA.map((s) => Number(s.medianReactionMs))); const rtB = safeAvg(pB.map((s) => Number(s.medianReactionMs)));
    const pcStat = groupStat(filtered, (s) => (s.deviceType || 'PC') === 'PC');
    const touchStat = groupStat(filtered, (s) => s.deviceType === 'Dotyk');
    const paceStats = ['reflex', 'saccade', 'tactical'].map((pg) => ({ label: paceLabel(pg), ...groupStat(filtered, (s) => (s.paceGroup || 'reflex') === pg) }));
    const todStats = ['rano', 'popoludnie', 'wieczor'].map((td) => ({ label: timeOfDayLabel(td), ...groupStat(filtered, (s) => s.timeOfDay === td) }));

    container.innerHTML = `
      <div class="kl-cmp-wrap">
        ${alerts.length ? `<section class="kl-cmp-card"><h3 class="kl-cmp-title" style="margin-bottom:8px;">🔔 Ciche Alerty Rodzica (${alerts.length})</h3>${alerts.map((a) => `<div class="${a.level === 'warn' ? 'kl-cmp-alert-w' : 'kl-cmp-alert-i'}">${escapeHtml(a.text)}</div>`).join('')}</section>` : ''}
        <section class="kl-cmp-card">
          <div class="kl-cmp-head">
            <div><h3 class="kl-cmp-title">🔎 Porównywarka (R/G vs Matowa Taśma)</h3><p class="kl-cmp-sub">Porównuj tryby, 8 gier akcji i 9 progów PL.</p></div>
            <div class="kl-cmp-row">
              <button type="button" class="kl-cmp-pill ${sourceMode === 'local' ? 'active' : ''}" data-src="local">💻 Lokalne (${loadSessions().length})</button>
              <button type="button" class="kl-cmp-pill ${sourceMode === 'cloud' ? 'active' : ''}" data-src="cloud">☁️ Chmura (${cloudSessions.length})</button>
              <button type="button" class="kl-cmp-pill ${sourceMode === 'pasted' ? 'active' : ''}" data-src="pasted">📋 CSV/JSON</button>
              <button type="button" class="kl-cmp-btn kl-cmp-btn-gold" id="kl-cmp-pdf">🖨️ Karta PDF (A4)</button>
            </div>
          </div>
          ${sourceMode === 'cloud' ? `<div class="kl-cmp-row" style="margin-bottom:10px;"><button type="button" class="kl-cmp-btn kl-cmp-btn-gold" id="kl-cmp-refresh-cloud" ${cloudLoading ? 'disabled' : ''}>${cloudLoading ? '⏳...' : '🔄 Odśwież'}</button><span style="font-size:0.82rem;color:#ffd996;">${escapeHtml(cloudMsg)}</span></div>` : ''}
          ${sourceMode === 'pasted' ? `<div style="margin-bottom:10px;"><textarea id="kl-cmp-paste" class="kl-cmp-textarea" placeholder="Wklej CSV lub JSON..."></textarea><div class="kl-cmp-row" style="margin-top:6px;"><button type="button" class="kl-cmp-btn kl-cmp-btn-gold" id="kl-cmp-parse">Wczytaj</button><span style="font-size:0.82rem;color:#ffd996;">${escapeHtml(pasteMsg)}</span></div></div>` : ''}
          <div class="kl-cmp-row">
            <select id="kl-f-mode" class="kl-cmp-select"><option value="all" ${filterMode === 'all' ? 'selected' : ''}>Tryb: Wszystkie</option><option value="dichoptic" ${filterMode === 'dichoptic' ? 'selected' : ''}>👓 Tylko Okulary R/G</option><option value="patch" ${filterMode === 'patch' ? 'selected' : ''}>🩹 Tylko Matowa Taśma</option><option value="patch_pl" ${filterMode === 'patch_pl' ? 'selected' : ''}>🧠 Tylko PL (Taśma)</option><option value="patch_action" ${filterMode === 'patch_action' ? 'selected' : ''}>⚡ Tylko Akcja (Taśma)</option></select>
            <select id="kl-f-dev" class="kl-cmp-select"><option value="all" ${filterDevice === 'all' ? 'selected' : ''}>Urz.: Wszystkie</option><option value="PC" ${filterDevice === 'PC' ? 'selected' : ''}>PC</option><option value="Dotyk" ${filterDevice === 'Dotyk' ? 'selected' : ''}>Dotyk</option></select>
            <select id="kl-f-time" class="kl-cmp-select"><option value="all" ${filterTime === 'all' ? 'selected' : ''}>Pora: Wszystkie</option><option value="rano" ${filterTime === 'rano' ? 'selected' : ''}>Rano</option><option value="popoludnie" ${filterTime === 'popoludnie' ? 'selected' : ''}>Popołudnie</option><option value="wieczor" ${filterTime === 'wieczor' ? 'selected' : ''}>Wieczór</option><option value="weekday" ${filterTime === 'weekday' ? 'selected' : ''}>Pon–Pt</option><option value="weekend" ${filterTime === 'weekend' ? 'selected' : ''}>Weekend</option></select>
            <select id="kl-f-pace" class="kl-cmp-select"><option value="all" ${filterPace === 'all' ? 'selected' : ''}>Tempo: Wszystkie</option><option value="reflex" ${filterPace === 'reflex' ? 'selected' : ''}>Refleks</option><option value="saccade" ${filterPace === 'saccade' ? 'selected' : ''}>Sakkady</option><option value="tactical" ${filterPace === 'tactical' ? 'selected' : ''}>Taktyczne</option></select>
            <select id="kl-f-game" class="kl-cmp-select"><option value="all" ${filterGame === 'all' ? 'selected' : ''}>Gra: Wszystkie</option>${GAMES_CATALOG.map((g) => `<option value="${g.id}" ${filterGame === g.id ? 'selected' : ''}>${g.icon} ${escapeHtml(g.name)}</option>`).join('')}</select>
            <select id="kl-f-win" class="kl-cmp-select">${[15, 30, 50, 100, 999].map((n) => `<option value="${n}" ${windowSize === n ? 'selected' : ''}>${n >= 999 ? 'Wszystkie' : `Ost. ${n}`}</option>`).join('')}</select>
          </div>
        </section>

        <section class="kl-cmp-card patch-accent">
          <h3 class="kl-cmp-title" style="margin-bottom:8px;color:#a8d8ff;">👓 Okulary R/G vs 🩹 Matowa Taśma (Oko Prawe zaklejone)</h3>
          <div class="kl-cmp-kpis" style="margin-bottom:10px;">
            <div class="kl-cmp-kpi"><div class="kl-cmp-kpi-k">👓 Okulary R/G (${rgAll.count})</div><div class="kl-cmp-kpi-v">${rgAll.acc ?? '—'}%</div><div class="kl-cmp-kpi-s">RT: ${rgAll.rt ?? '—'} ms</div></div>
            <div class="kl-cmp-kpi"><div class="kl-cmp-kpi-k">⚡ Taśma — Akcja (${pActAll.count})</div><div class="kl-cmp-kpi-v">${pActAll.acc ?? '—'}%</div><div class="kl-cmp-kpi-s">RT: ${pActAll.rt ?? '—'} ms</div></div>
            <div class="kl-cmp-kpi"><div class="kl-cmp-kpi-k">🧠 Taśma — PL (${pPlAll.count})</div><div class="kl-cmp-kpi-v">${pPlAll.acc ?? '—'}%</div><div class="kl-cmp-kpi-s">RT: ${pPlAll.rt ?? '—'} ms</div></div>
          </div>
          <div class="kl-cmp-table-wrap" style="margin-bottom:10px;"><table class="kl-cmp-table" style="min-width:500px;"><thead><tr><th>Gra akcji (ta sama!)</th><th>👓 W R/G</th><th>🩹 W Taśmie</th><th>Różnica</th></tr></thead><tbody>${sharedGamesRows || '<tr><td colspan="4" style="text-align:center;color:#9eb0d8;padding:12px;">Zagraj w grę akcji w obu trybach, aby porównać.</td></tr>'}</tbody></table></div>
          <div class="kl-cmp-table-wrap"><table class="kl-cmp-table" style="min-width:520px;"><thead><tr><th>9 Ćwiczeń PL (niżej = ostrzej!)</th><th>💻 PC (pierwszy → ostatni)</th><th>📱 Dotyk (pierwszy → ostatni)</th></tr></thead><tbody>${plCompRows}</tbody></table></div>
        </section>

        <section class="kl-cmp-card">
          <h3 class="kl-cmp-title" style="margin-bottom:8px;">🧭 Doradca Kontrastu Oka P (tylko sesje 👓 R/G!)</h3>
          <div class="kl-cmp-advisor">
            <div style="flex:1 1 220px;min-width:0;"><div style="font-weight:800;color:#ffe5a3;">Obecny: ${cfg.rightEyeContrast}% → Zalecany: ${advisor.recommendedContrast}% ${cfg.autoBalance ? '(Auto WŁ)' : '(Auto WYŁ)'}</div><div style="font-size:0.84rem;color:#d2dcf4;">${escapeHtml(advisor.reason)}</div>${advisorMsg ? `<div style="margin-top:5px;font-size:0.82rem;color:#8cf2ad;font-weight:700;">${escapeHtml(advisorMsg)}</div>` : ''}</div>
            ${advisor.action !== 'hold' ? `<button type="button" class="kl-cmp-btn kl-cmp-btn-gold" id="kl-apply-adv">✅ Zastosuj ${advisor.recommendedContrast}%</button>` : ''}
          </div>
        </section>

        <section class="kl-cmp-card">
          <h3 class="kl-cmp-title" style="margin-bottom:8px;">⚖️ Trend filtra: Wcześniejsze (${pA.length}) vs Nowsze (${pB.length})</h3>
          <div class="kl-cmp-kpis" style="margin-bottom:10px;">
            <div class="kl-cmp-kpi"><div class="kl-cmp-kpi-k">Skuteczność</div><div class="kl-cmp-kpi-v">${accB ?? '—'}%</div><div class="kl-cmp-kpi-s">Wcześniej: ${accA ?? '—'}% (${deltaBadge(accA !== null && accB !== null ? accB - accA : null, '%')})</div></div>
            <div class="kl-cmp-kpi"><div class="kl-cmp-kpi-k">Reakcja (med.)</div><div class="kl-cmp-kpi-v">${rtB !== null ? `${rtB} ms` : '—'}</div><div class="kl-cmp-kpi-s">Wcześniej: ${rtA ?? '—'} ms (${deltaBadge(rtA !== null && rtB !== null ? rtB - rtA : null, ' ms', true)})</div></div>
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
