/**
 * Królestwo Leny — Progres, Telemetria, Porównywarka (Lokalne/Chmura/CSV), Auto-Balans i PDF A4
 * Poprawka responsywności mobilnej (zero rozciągania kart na smartfonie!)
 */

import {
  clamp,
  getTodayKey,
  loadSessions,
  getUnsyncedSessions,
  loadParentConfig,
  saveParentConfig,
  getActiveProfile,
  loadDeviceCalibration
} from './storage.js';
import { isParentUnlocked, openPinModal } from './settings.js';
import {
  isCloudConfigured,
  isParentCloudSignedIn,
  fetchCloudSessions,
  pushRemoteParentConfig,
  syncAll
} from './cloud.js';
import { GAMES_CATALOG } from '../games/registry.js';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function safeAvg(nums) {
  const clean = nums.filter((v) => Number.isFinite(v));
  if (!clean.length) return null;
  return Math.round(clean.reduce((a, b) => a + b, 0) / clean.length);
}

function safeAvgFloat(nums, digits = 1) {
  const clean = nums.filter((v) => Number.isFinite(v));
  if (!clean.length) return null;
  return Number((clean.reduce((a, b) => a + b, 0) / clean.length).toFixed(digits));
}

function formatTotalTime(sec) {
  const s = Math.max(0, Math.floor(Number(sec) || 0));
  return `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, '0')} s`;
}

function fatigueFace(f) {
  const n = Number(f) || 1;
  if (n <= 1) return '😄 1';
  if (n === 2) return '🙂 2';
  if (n === 3) return '😐 3';
  if (n === 4) return '🥱 4';
  return '😵 5';
}

function paceLabel(p) { return p === 'saccade' ? 'Sakkady' : (p === 'tactical' ? 'Taktyczne' : 'Refleks'); }
function timeOfDayLabel(t) { return t === 'rano' ? 'Rano (05–11)' : (t === 'popoludnie' ? 'Popołudnie (12–17)' : 'Wieczór (18–04)'); }

function ensureCompareStyles() {
  let style = document.getElementById('kl-cmp-styles');
  if (!style) {
    style = document.createElement('style');
    style.id = 'kl-cmp-styles';
    document.head.appendChild(style);
  }
  style.textContent = `
    .kl-cmp-wrap { display:flex; flex-direction:column; gap:14px; width:100%; max-width:1020px; min-width:0; margin:0 auto; padding:4px 0 28px; color:#f8f5ec; box-sizing:border-box; overflow-x:clip; touch-action:manipulation; }
    .kl-cmp-card { width:100%; max-width:100%; min-width:0; box-sizing:border-box; overflow:hidden; background:linear-gradient(155deg,rgba(22,31,58,.88),rgba(13,19,38,.92)); border:1.5px solid rgba(246,206,114,.36); border-radius:20px; padding:16px; box-shadow:0 14px 34px rgba(5,8,22,.42); backdrop-filter:blur(10px); }
    .kl-cmp-head { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:10px; margin-bottom:12px; min-width:0; }
    .kl-cmp-title { margin:0; font-size:1.12rem; font-weight:800; color:#ffe39d; }
    .kl-cmp-sub { margin:3px 0 0; font-size:0.86rem; color:#c5d1ec; line-height:1.42; }
    .kl-cmp-kpis { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,132px),1fr)); gap:9px; min-width:0; }
    .kl-cmp-kpi { min-width:0; background:rgba(10,16,34,.78); border:1px solid rgba(246,206,114,.24); border-radius:14px; padding:11px 10px; box-sizing:border-box; }
    .kl-cmp-kpi-k { font-size:0.75rem; color:#aebce0; }
    .kl-cmp-kpi-v { font-size:1.14rem; font-weight:900; color:#ffe5a3; margin-top:3px; }
    .kl-cmp-kpi-s { font-size:0.74rem; color:#b7c8eb; margin-top:2px; word-break:break-word; }
    .kl-cmp-row { display:flex; flex-wrap:wrap; gap:7px; align-items:center; max-width:100%; min-width:0; }
    .kl-cmp-pill { appearance:none; padding:6px 11px; border-radius:999px; border:1.5px solid rgba(255,255,255,.18); background:rgba(12,18,36,.78); color:#d5def5; font-size:0.8rem; font-weight:700; cursor:pointer; touch-action:manipulation; }
    .kl-cmp-pill.active { background:linear-gradient(180deg,#f6cc6d,#d3992e); color:#1b1204; border-color:#fff0bd; }
    .kl-cmp-select, .kl-cmp-textarea { max-width:100%; min-width:0; box-sizing:border-box; background:rgba(9,14,30,.86); color:#fff; border:1.5px solid rgba(246,206,114,.35); border-radius:12px; padding:8px 10px; font-size:0.86rem; }
    .kl-cmp-select { flex:1 1 140px; }
    .kl-cmp-textarea { width:100%; min-height:82px; resize:vertical; font-family:ui-monospace,Menlo,monospace; font-size:0.8rem; }
    .kl-cmp-btn { appearance:none; border:1.5px solid rgba(246,206,114,.45); background:linear-gradient(180deg,rgba(54,74,128,.9),rgba(30,44,82,.94)); color:#fff9ea; font-weight:700; font-size:0.84rem; padding:8px 12px; border-radius:12px; cursor:pointer; touch-action:manipulation; }
    .kl-cmp-btn:disabled { opacity:.5; cursor:not-allowed; }
    .kl-cmp-btn-gold { background:linear-gradient(180deg,#f3c45f,#cc9129); color:#1c1304; border-color:#ffeaad; }
    .kl-cmp-charts { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr)); gap:12px; min-width:0; }
    .kl-cmp-chart-box { min-width:0; max-width:100%; box-sizing:border-box; overflow:hidden; background:rgba(9,14,30,.74); border:1px solid rgba(255,255,255,.12); border-radius:16px; padding:11px; }
    .kl-cmp-chart-box h4 { margin:0 0 8px; font-size:0.9rem; color:#ffe39d; }
    .kl-cmp-svg { display:block; width:100%; max-width:100%; height:auto; }
    .kl-cmp-zones { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:8px; margin-top:8px; }
    .kl-cmp-zone { min-width:0; background:rgba(10,16,34,.76); border:1px solid rgba(255,255,255,.12); border-radius:12px; padding:9px 6px; text-align:center; }
    .kl-cmp-bar { width:100%; height:8px; border-radius:999px; background:rgba(255,255,255,.1); overflow:hidden; margin-top:6px; }
    .kl-cmp-bar-fill { height:100%; border-radius:999px; background:linear-gradient(90deg,#62d49a,#f5c65b); }
    .kl-cmp-table-wrap { display:block; width:100%; max-width:100%; overflow-x:auto; -webkit-overflow-scrolling:touch; border-radius:12px; border:1px solid rgba(255,255,255,.12); box-sizing:border-box; }
    .kl-cmp-table { width:100%; border-collapse:collapse; font-size:0.8rem; min-width:640px; }
    .kl-cmp-table th, .kl-cmp-table td { padding:7px 8px; text-align:left; border-bottom:1px solid rgba(255,255,255,.08); white-space:nowrap; }
    .kl-cmp-table th { background:rgba(10,15,32,.9); color:#ffe39d; font-weight:800; }
    .kl-cmp-advisor { border-radius:16px; padding:13px 14px; background:rgba(14,22,46,.82); border:1.5px solid rgba(246,206,114,.44); display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:10px; min-width:0; }
    .kl-delta-pos { color:#8cf2ad; font-weight:800; }
    .kl-delta-neg { color:#ff9ea8; font-weight:800; }
    .kl-delta-neu { color:#c7d4f0; font-weight:800; }
    @media (max-width: 600px) {
      .kl-cmp-card { padding:13px; border-radius:16px; }
      .kl-cmp-title { font-size:1.02rem; }
      .kl-cmp-kpi-v { font-size:1.05rem; }
    }
    #kl-print-report { display:none; }
    @media print {
      body > *:not(#kl-print-report) { display:none !important; }
      #kl-print-report { display:block !important; background:#fff !important; color:#111 !important; font-family:system-ui,Arial,sans-serif; padding:10mm; font-size:11pt; line-height:1.4; }
      #kl-print-report h1 { font-size:16pt; margin:0 0 4pt; }
      #kl-print-report h2 { font-size:12pt; margin:14pt 0 6pt; border-bottom:1px solid #bbb; padding-bottom:2pt; }
      #kl-print-report table { width:100%; border-collapse:collapse; font-size:9pt; margin-top:6pt; }
      #kl-print-report th, #kl-print-report td { border:1px solid #ccc; padding:4pt 5pt; text-align:left; }
      #kl-print-report th { background:#f2f2f2; }
      #kl-print-report .pr-grid { display:grid; grid-template-columns:repeat(3,1fr); gap:8pt; margin-top:6pt; }
      #kl-print-report .pr-box { border:1px solid #ccc; border-radius:4pt; padding:6pt; }
      #kl-print-report .pr-med { margin-top:14pt; font-size:8.5pt; color:#444; border-top:1px solid #ccc; padding-top:6pt; }
    }
  `;
}

export function evaluateAutoBalance(sessionsList, currentContrast = 60) {
  const curr = Math.round(clamp(currentContrast, 20, 100, 60));
  const sorted = [...(Array.isArray(sessionsList) ? sessionsList : [])]
    .filter((s) => s && Number.isFinite(Number(s.accuracyPct)))
    .sort((a, b) => String(b.timestamp || '').localeCompare(String(a.timestamp || '')));

  if (!sorted.length) {
    return { action: 'hold', delta: 0, recommendedContrast: curr, reason: 'Brak zapisanych sesji. Zagraj co najmniej 1 pełną rundę, aby Doradca ocenił kontrast Oka Prawego.' };
  }

  const latest = sorted[0];
  const latestAcc = Number(latest.accuracyPct);
  const latestFat = Number(latest.fatigue) || 1;

  if (latestAcc < 55 || (latestFat >= 4 && latestAcc < 65)) {
    const nextVal = Math.round(clamp(curr - 5, 20, 100, curr));
    const delta = nextVal - curr;
    return {
      action: delta < 0 ? 'down' : 'hold',
      delta,
      recommendedContrast: nextVal,
      reason: delta < 0
        ? `Ostatnia runda miała niższą skuteczność (${latestAcc}%). Zalecane obniżenie kontrastu Oka Prawego o 5% (do ${nextVal}%).`
        : `Ostatnia runda miała ${latestAcc}%, ale kontrast Oka Prawego jest już na minimum (20%).`
    };
  }

  if (sorted.length >= 3) {
    const last3 = sorted.slice(0, 3);
    const sameContrast = last3.every((s) => (Number(s.rightEyeContrast) || curr) >= curr - 1);
    const strong3 = last3.every((s) => Number(s.accuracyPct) >= 85 && (Number(s.collisions) || 0) <= 1 && (Number(s.fatigue) || 1) <= 3);
    if (strong3 && sameContrast) {
      const nextVal = Math.round(clamp(curr + 4, 20, 100, curr));
      const delta = nextVal - curr;
      return {
        action: delta > 0 ? 'up' : 'hold',
        delta,
        recommendedContrast: nextVal,
        reason: delta > 0
          ? `3 kolejne rundy ≥85% i ≤1 kolizja! Można podnieść kontrast Oka Prawego o +4% (do ${nextVal}%).`
          : '3 świetne rundy na maksymalnym kontraście 100%!'
      };
    }
  }

  return { action: 'hold', delta: 0, recommendedContrast: curr, reason: `Stabilna strefa treningu (${latestAcc}% w ostatniej rundzie). Utrzymaj kontrast ${curr}%.` };
}

function buildLineChartSvg({ items, series, minY = null, maxY = null, unit = '%', height = 184 }) {
  const W = 440; const H = height; const padL = 42; const padR = 16; const padT = 16; const padB = 26;
  const plotW = W - padL - padR; const plotH = H - padT - padB;
  if (!Array.isArray(items) || !items.length) {
    return '<div style="padding:30px 10px;text-align:center;color:#9eb0d8;font-size:0.84rem;">Brak sesji do narysowania wykresu.</div>';
  }
  const allVals = [];
  for (const s of series) for (const it of items) { const v = Number(it[s.key]); if (Number.isFinite(v)) allVals.push(v); }
  if (!allVals.length) {
    return '<div style="padding:30px 10px;text-align:center;color:#9eb0d8;font-size:0.84rem;">Brak pomiarów dla tej metryki.</div>';
  }

  const rawMin = minY !== null ? minY : Math.floor(Math.min(...allVals) * 0.85);
  const rawMax = maxY !== null ? maxY : Math.ceil(Math.max(...allVals) * 1.12);
  const lo = Number.isFinite(rawMin) ? rawMin : 0;
  const hi = Number.isFinite(rawMax) && rawMax > lo ? rawMax : lo + 10;
  const spanY = Math.max(1, hi - lo);

  const xFor = (idx) => (items.length <= 1 ? padL + plotW / 2 : padL + (idx / (items.length - 1)) * plotW);
  const yFor = (val) => padT + plotH - ((clamp(val, lo, hi, lo) - lo) / spanY) * plotH;

  const gridSvg = [lo, Math.round((lo + hi) / 2), hi].map((tv) => {
    const y = yFor(tv).toFixed(1);
    return `<line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="rgba(255,255,255,0.12)" stroke-width="1"/><text x="${padL - 6}" y="${Number(y) + 4}" text-anchor="end" fill="#9fb0d8" font-size="10">${tv}${escapeHtml(unit)}</text>`;
  }).join('');

  const seriesSvg = series.map((s) => {
    const pts = [];
    for (let i = 0; i < items.length; i += 1) {
      const v = Number(items[i][s.key]);
      if (Number.isFinite(v)) pts.push({ x: xFor(i), y: yFor(v) });
    }
    if (!pts.length) return '';
    const poly = pts.length >= 2 ? `<polyline fill="none" stroke="${s.color}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" points="${pts.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ')}"/>` : '';
    const dots = pts.map((c) => `<circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="3.5" fill="${s.color}"/>`).join('');
    return poly + dots;
  }).join('');

  const legend = series.map((s) => `<span style="display:inline-flex;align-items:center;gap:5px;margin-right:10px;font-size:0.75rem;color:#ccd8f2;"><span style="width:9px;height:9px;border-radius:50%;background:${s.color};display:inline-block;"></span>${escapeHtml(s.label)}</span>`).join('');
  return `<svg class="kl-cmp-svg" viewBox="0 0 ${W} ${H}">${gridSvg}${seriesSvg}<text x="${padL}" y="${H - 6}" fill="#8f9fc4" font-size="9.5">Starsze (${items.length})</text><text x="${W - padR}" y="${H - 6}" text-anchor="end" fill="#8f9fc4" font-size="9.5">Najnowsze</text></svg><div style="margin-top:4px;">${legend}</div>`;
}

const CSV_COLS = Object.freeze([
  'id', 'patientTag', 'timestamp', 'dateTimeLocal', 'hourLocal', 'deviceType', 'timeOfDay', 'isWeekend',
  'pxPerMm', 'gameId', 'gameName', 'paceGroup', 'level', 'durationSec', 'starsEarned', 'rightEyeContrast',
  'targetContrastPct', 'profileName', 'bgMode', 'rolesSwapped', 'hits', 'misses', 'collisions', 'maxCombo',
  'score', 'accuracyPct', 'hitsPerMin', 'avgReactionMs', 'medianReactionMs', 'reactionStdMs',
  'leftFieldAcc', 'centerFieldAcc', 'rightFieldAcc', 'lateDropPct', 'fusionCatchPct', 'crowdingAccPct',
  'balanceIndex', 'fatigue', 'note', 'synced'
]);

function downloadBlob(content, mime, filename) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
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
      else if (ch === sep) { out.push(cur); cur = ''; }
      else cur += ch;
    }
    out.push(cur); return out;
  };
  const headers = splitLine(lines[0]).map((h) => h.replace(/^\uFEFF/, '').trim());
  const numSet = new Set(['hourLocal', 'pxPerMm', 'level', 'durationSec', 'starsEarned', 'rightEyeContrast', 'targetContrastPct', 'hits', 'misses', 'collisions', 'maxCombo', 'score', 'accuracyPct', 'hitsPerMin', 'avgReactionMs', 'medianReactionMs', 'reactionStdMs', 'leftFieldAcc', 'centerFieldAcc', 'rightFieldAcc', 'lateDropPct', 'fusionCatchPct', 'crowdingAccPct', 'balanceIndex', 'fatigue']);
  const out = [];
  for (let i = 1; i < lines.length; i += 1) {
    const vals = splitLine(lines[i]);
    const obj = {};
    for (let c = 0; c < headers.length; c += 1) {
      const k = headers[c]; const v = vals[c] ?? '';
      if (numSet.has(k)) obj[k] = v === '' ? null : (Number.isFinite(Number(v)) ? Number(v) : null);
      else if (k === 'isWeekend' || k === 'rolesSwapped' || k === 'synced') obj[k] = v === 'true' || v === '1';
      else obj[k] = v;
    }
    if (obj.gameId || obj.gameName) out.push(obj);
  }
  if (!out.length) throw new Error('Nie rozpoznano sesji w CSV.');
  return out;
}

export function printOptometristReport(sessions) {
  ensureCompareStyles();
  const cfg = loadParentConfig();
  const cal = loadDeviceCalibration();
  const prof = getActiveProfile();
  const sorted = [...sessions].sort((a, b) => String(b.timestamp || '').localeCompare(String(a.timestamp || '')));
  const advisor = evaluateAutoBalance(sorted, cfg.rightEyeContrast);
  const avgAcc = safeAvg(sorted.map((s) => Number(s.accuracyPct)));
  const avgRt = safeAvg(sorted.map((s) => Number(s.medianReactionMs)));
  const avgSd = safeAvg(sorted.map((s) => Number(s.reactionStdMs)));
  const avgBal = safeAvg(sorted.map((s) => Number(s.balanceIndex)));
  const avgFus = safeAvg(sorted.map((s) => Number(s.fusionCatchPct)));
  const avgCrowd = safeAvg(sorted.map((s) => Number(s.crowdingAccPct)));
  const leftAcc = safeAvg(sorted.map((s) => Number(s.leftFieldAcc)));
  const centerAcc = safeAvg(sorted.map((s) => Number(s.centerFieldAcc)));
  const rightAcc = safeAvg(sorted.map((s) => Number(s.rightFieldAcc)));
  const totalSec = sorted.reduce((acc, s) => acc + (Number(s.durationSec) || 0), 0);

  document.getElementById('kl-print-report')?.remove();
  const div = document.createElement('div');
  div.id = 'kl-print-report';
  div.innerHTML = `
    <h1>Raport Treningu Dichoptycznego — Królestwo Leny</h1>
    <div>Profil: <strong>corka_8</strong> | Data: <strong>${escapeHtml(getTodayKey())}</strong> | Sesje: <strong>${sorted.length}</strong> (${formatTotalTime(totalSec)})</div>
    <div style="margin-top:4pt;font-size:9.5pt;">Oko Lewe = Zielony, Oko Prawe = Czerwony (Kontrast P: ${cfg.rightEyeContrast}%) • Ekran: ${escapeHtml(prof.name)} (${cal.pxPerMm.toFixed(2)} px/mm)</div>
    <h2>1. Podsumowanie Metryk Głównych i Ukrytej Telemetrii</h2>
    <div class="pr-grid">
      <div class="pr-box"><strong>Średnia skuteczność:</strong><br/>${avgAcc ?? '—'}%</div>
      <div class="pr-box"><strong>Reakcja (med. / SD):</strong><br/>${avgRt ?? '—'} ms / ${avgSd ?? '—'} ms</div>
      <div class="pr-box"><strong>Balans / Fuzja:</strong><br/>${avgBal ?? '—'}/100 | ${avgFus ?? '—'}%</div>
      <div class="pr-box"><strong>Strefy L / Ś / P:</strong><br/>${leftAcc ?? '—'}% / ${centerAcc ?? '—'}% / ${rightAcc ?? '—'}%</div>
      <div class="pr-box"><strong>Crowding:</strong><br/>${avgCrowd ?? '—'}%</div>
      <div class="pr-box"><strong>Sugestia Auto-Balansu:</strong><br/>${advisor.recommendedContrast}% (teraz ${cfg.rightEyeContrast}%)</div>
    </div>
    <h2>2. Ostatnie sesje (max 20)</h2>
    <table>
      <thead><tr><th>Data</th><th>Gra</th><th>Poz.</th><th>Kontr. P</th><th>Traf/Pud</th><th>Skut.</th><th>Kol.</th><th>RT med.</th><th>Zmęcz.</th><th>Urz.</th></tr></thead>
      <tbody>${sorted.slice(0, 20).map((s) => `<tr><td>${escapeHtml(s.dateTimeLocal || '')}</td><td>${escapeHtml(s.gameName || s.gameId)}</td><td>Poz.${s.level || 1}</td><td>${s.rightEyeContrast ?? '—'}%</td><td>${s.hits ?? 0}/${s.misses ?? 0}</td><td>${s.accuracyPct ?? 0}%</td><td>${s.collisions ?? 0}</td><td>${s.medianReactionMs ? `${s.medianReactionMs} ms` : '—'}</td><td>${s.fatigue ?? 1}/5</td><td>${escapeHtml(s.deviceType || 'PC')}</td></tr>`).join('') || '<tr><td colspan="10">Brak sesji.</td></tr>'}</tbody>
    </table>
    <div class="pr-med"><strong>Zastrzeżenie:</strong> Aplikacja edukacyjno-treningowa — nie stanowi wyrobu medycznego ani porady lekarskiej.</div>`;
  document.body.appendChild(div);

  const cleanupPrint = () => { div.remove(); window.removeEventListener('afterprint', cleanupPrint); };
  window.addEventListener('afterprint', cleanupPrint);
  window.print();
  setTimeout(cleanupPrint, 2500);
}

export function renderProgressView(container, callbacks = {}) {
  if (!container) return () => {};
  ensureCompareStyles();
  let windowSize = 20;
  let syncMsg = '';
  let syncing = false;

  function render() {
    const sortedDesc = [...loadSessions()].sort((a, b) => String(b.timestamp || '').localeCompare(String(a.timestamp || '')));
    const sliced = windowSize >= 999 ? sortedDesc : sortedDesc.slice(0, windowSize);
    const chrono = [...sliced].reverse();
    const pendingCount = getUnsyncedSessions().length;
    const hasCloud = isCloudConfigured();

    const totalSec = sliced.reduce((a, s) => a + (Number(s.durationSec) || 0), 0);
    const avgAcc = safeAvg(sliced.map((s) => Number(s.accuracyPct)));
    const avgRt = safeAvg(sliced.map((s) => Number(s.medianReactionMs)));
    const avgSd = safeAvg(sliced.map((s) => Number(s.reactionStdMs)));
    const avgBal = safeAvg(sliced.map((s) => Number(s.balanceIndex)));
    const avgFus = safeAvg(sliced.map((s) => Number(s.fusionCatchPct)));
    const avgCrowd = safeAvg(sliced.map((s) => Number(s.crowdingAccPct)));
    const avgLateDrop = safeAvgFloat(sliced.map((s) => Number(s.lateDropPct)), 1);
    const leftAcc = safeAvg(sliced.map((s) => Number(s.leftFieldAcc)));
    const centerAcc = safeAvg(sliced.map((s) => Number(s.centerFieldAcc)));
    const rightAcc = safeAvg(sliced.map((s) => Number(s.rightFieldAcc)));

    const accChart = buildLineChartSvg({ items: chrono, minY: 0, maxY: 100, unit: '%', series: [{ key: 'accuracyPct', label: 'Skuteczność Oka L (%)', color: '#f5c965' }, { key: 'rightEyeContrast', label: 'Kontrast Oka P (%)', color: '#f07178' }] });
    const rtChart = buildLineChartSvg({ items: chrono, minY: 0, maxY: null, unit: ' ms', series: [{ key: 'medianReactionMs', label: 'Mediana czasu reakcji (ms)', color: '#7be0a6' }] });

    const rowsHtml = sliced.map((s) => `
      <tr>
        <td>${escapeHtml(s.dateTimeLocal || '—')}</td><td><strong>${escapeHtml(s.gameName || s.gameId)}</strong></td>
        <td>Poz. ${s.level || 1}</td><td>${'⭐'.repeat(clamp(s.starsEarned, 0, 3, 0)) || '—'}</td>
        <td>${s.rightEyeContrast ?? '—'}%</td><td>${s.hits ?? 0} / ${s.misses ?? 0}</td><td><strong>${s.accuracyPct ?? 0}%</strong></td>
        <td>${s.collisions ?? 0}</td><td>${s.maxCombo ?? 0}</td><td>${s.medianReactionMs ? `${s.medianReactionMs} ms` : '—'}</td>
        <td>${fatigueFace(s.fatigue)}</td><td>${escapeHtml(s.deviceType || 'PC')} ${s.synced ? '☁️' : ''}</td>
      </tr>`).join('');

    container.innerHTML = `
      <div class="kl-cmp-wrap">
        <section class="kl-cmp-card">
          <div class="kl-cmp-head">
            <div>
              <h3 class="kl-cmp-title">📈 Progres i Ukryta Telemetria</h3>
              <p class="kl-cmp-sub">Wyłącznie ukończone, aktywne rundy.${syncMsg ? `<br/><strong style="color:#9bf3b4;">${escapeHtml(syncMsg)}</strong>` : ''}</p>
            </div>
            <div class="kl-cmp-row">
              ${hasCloud ? `<button type="button" class="kl-cmp-btn kl-cmp-btn-gold" id="kl-prog-sync" ${syncing ? 'disabled' : ''}>${syncing ? '⏳ Synchr...' : `☁️ Synchronizuj${pendingCount > 0 ? ` (${pendingCount})` : ''}`}</button>` : ''}
              ${[5, 10, 15, 20, 50, 999].map((n) => `<button type="button" class="kl-cmp-pill ${windowSize === n ? 'active' : ''}" data-win="${n}">${n >= 999 ? 'Wszystkie' : `Ost. ${n}`}</button>`).join('')}
            </div>
          </div>
          <div class="kl-cmp-kpis">
            <div class="kl-cmp-kpi"><div class="kl-cmp-kpi-k">Ukończone rundy</div><div class="kl-cmp-kpi-v">${sliced.length}</div><div class="kl-cmp-kpi-s">Łącznie: ${formatTotalTime(totalSec)}</div></div>
            <div class="kl-cmp-kpi"><div class="kl-cmp-kpi-k">Średnia skuteczność</div><div class="kl-cmp-kpi-v">${avgAcc !== null ? `${avgAcc}%` : '—'}</div><div class="kl-cmp-kpi-s">Balans: ${avgBal !== null ? `${avgBal}/100` : '—'}</div></div>
            <div class="kl-cmp-kpi"><div class="kl-cmp-kpi-k">Reakcja (mediana)</div><div class="kl-cmp-kpi-v">${avgRt !== null ? `${avgRt} ms` : '—'}</div><div class="kl-cmp-kpi-s">SD: ${avgSd !== null ? `${avgSd} ms` : '—'}</div></div>
            <div class="kl-cmp-kpi"><div class="kl-cmp-kpi-k">Fuzja / Crowding</div><div class="kl-cmp-kpi-v">${avgFus !== null ? `${avgFus}%` : '—'}</div><div class="kl-cmp-kpi-s">Crowding: ${avgCrowd !== null ? `${avgCrowd}%` : '—'}</div></div>
          </div>
        </section>

        <section class="kl-cmp-card">
          <div class="kl-cmp-charts">
            <div class="kl-cmp-chart-box"><h4>📊 Skuteczność Oka L vs Kontrast Oka P</h4>${accChart}</div>
            <div class="kl-cmp-chart-box"><h4>⚡ Czas reakcji (Mediana ms)</h4>${rtChart}</div>
          </div>
        </section>

        <section class="kl-cmp-card">
          <h3 class="kl-cmp-title" style="margin-bottom:6px;">👁️ Strefy Pola Widzenia (L / Ś / P)</h3>
          <p class="kl-cmp-sub">Spadek pod koniec rundy (Late Drop): <strong>${avgLateDrop !== null ? `${avgLateDrop > 0 ? '+' : ''}${avgLateDrop}%` : '—'}</strong>.</p>
          <div class="kl-cmp-zones">
            ${[{ lbl: '⬅️ Lewa', val: leftAcc }, { lbl: '🎯 Środek', val: centerAcc }, { lbl: '➡️ Prawa', val: rightAcc }].map((z) => `
              <div class="kl-cmp-zone"><div style="font-size:0.78rem;color:#c2d0ee;">${z.lbl}</div><div style="font-size:1.08rem;font-weight:900;color:#ffe4a0;margin-top:3px;">${z.val !== null ? `${z.val}%` : '—'}</div><div class="kl-cmp-bar"><div class="kl-cmp-bar-fill" style="width:${z.val ?? 0}%;"></div></div></div>`).join('')}
          </div>
        </section>

        <section class="kl-cmp-card">
          <div class="kl-cmp-head">
            <h3 class="kl-cmp-title">📋 Dziennik Sesji (${sliced.length})</h3>
            <div class="kl-cmp-row">
              <button type="button" class="kl-cmp-btn" id="kl-exp-csv">📊 CSV</button>
              <button type="button" class="kl-cmp-btn" id="kl-exp-json">💾 JSON</button>
              <button type="button" class="kl-cmp-btn kl-cmp-btn-gold" id="kl-exp-pdf">🖨️ PDF (A4)</button>
            </div>
          </div>
          <div class="kl-cmp-table-wrap">
            <table class="kl-cmp-table">
              <thead><tr><th>Data</th><th>Gra</th><th>Poz.</th><th>⭐</th><th>Kontr. P</th><th>Traf/Pud</th><th>Skut.</th><th>Kol.</th><th>Combo</th><th>RT med.</th><th>Oczy</th><th>Urz.</th></tr></thead>
              <tbody>${rowsHtml || '<tr><td colspan="12" style="text-align:center;color:#9eb0d8;padding:16px;">Brak zapisanych sesji.</td></tr>'}</tbody>
            </table>
          </div>
        </section>
      </div>`;

    container.querySelector('#kl-prog-sync')?.addEventListener('click', async () => {
      syncing = true; syncMsg = 'Synchronizacja z Supabase...'; render();
      const res = await syncAll({ pullSessions: true, forceConfig: !isParentCloudSignedIn() });
      syncing = false;
      syncMsg = res.ok ? `✅ Zsynchronizowano (wysłano: ${res.pushedSessions}, pobrano: ${res.pulledSessions}).` : `⚠️ ${res.error || 'Błąd połączenia.'}`;
      callbacks.onConfigChanged?.();
      render();
    });
    container.querySelectorAll('[data-win]').forEach((b) => b.addEventListener('click', () => { windowSize = Number(b.dataset.win) || 20; render(); }));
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

  let sourceMode = 'local';
  let cloudSessions = [];
  let cloudMsg = '';
  let cloudLoading = false;
  let pastedSessions = [];
  let pasteMsg = '';
  let filterDevice = 'all';
  let filterTime = 'all';
  let filterPace = 'all';
  let filterGame = 'all';
  let windowSize = 50;
  let advisorMsg = '';

  const applyFilters = (list) => list.filter((s) => {
    if (!s) return false;
    if (filterDevice !== 'all' && (s.deviceType || 'PC') !== filterDevice) return false;
    if (filterPace !== 'all' && (s.paceGroup || 'reflex') !== filterPace) return false;
    if (filterGame !== 'all' && s.gameId !== filterGame) return false;
    if (filterTime === 'weekday' && s.isWeekend) return false;
    if (filterTime === 'weekend' && !s.isWeekend) return false;
    if (['rano', 'popoludnie', 'wieczor'].includes(filterTime) && s.timeOfDay !== filterTime) return false;
    return true;
  });

  const deltaBadge = (val, unit = '', invert = false) => {
    if (val === null || !Number.isFinite(val)) return '<span class="kl-delta-neu">—</span>';
    if (val === 0) return `<span class="kl-delta-neu">0${unit}</span>`;
    const cls = (invert ? val < 0 : val > 0) ? 'kl-delta-pos' : 'kl-delta-neg';
    return `<span class="${cls}">${val > 0 ? '+' : ''}${val}${unit}</span>`;
  };

  const groupStat = (list, pred) => {
    const sub = list.filter(pred);
    return { count: sub.length, acc: safeAvg(sub.map((s) => Number(s.accuracyPct))), rt: safeAvg(sub.map((s) => Number(s.medianReactionMs))), col: safeAvgFloat(sub.map((s) => Number(s.collisions)), 1) };
  };

  async function loadFromCloud() {
    if (!isCloudConfigured()) { cloudMsg = 'Skonfiguruj Supabase w zakładce 🔒 Rodzic.'; render(); return; }
    cloudLoading = true; cloudMsg = 'Pobieranie sesji z chmury...'; render();
    try {
      cloudSessions = await fetchCloudSessions(150);
      cloudMsg = `✅ Pobrano ${cloudSessions.length} sesji ze wszystkich urządzeń.`;
    } catch (err) {
      cloudMsg = `⚠️ ${err?.message || 'Błąd pobierania.'}`;
    } finally {
      cloudLoading = false; render();
    }
  }

  function render() {
    const cfg = loadParentConfig();
    const baseList = sourceMode === 'cloud' ? cloudSessions : (sourceMode === 'pasted' ? pastedSessions : loadSessions());
    const sorted = [...baseList].sort((a, b) => String(b.timestamp || '').localeCompare(String(a.timestamp || '')));
    const windowed = windowSize >= 999 ? sorted : sorted.slice(0, windowSize);
    const filtered = applyFilters(windowed);
    const advisor = evaluateAutoBalance(filtered, cfg.rightEyeContrast);

    const chrono = [...filtered].reverse();
    const mid = Math.floor(chrono.length / 2);
    const pA = chrono.length >= 2 ? chrono.slice(0, mid) : [];
    const pB = chrono.length >= 2 ? chrono.slice(mid) : [];
    const accA = safeAvg(pA.map((s) => Number(s.accuracyPct))); const accB = safeAvg(pB.map((s) => Number(s.accuracyPct)));
    const rtA = safeAvg(pA.map((s) => Number(s.medianReactionMs))); const rtB = safeAvg(pB.map((s) => Number(s.medianReactionMs)));
    const balA = safeAvg(pA.map((s) => Number(s.balanceIndex))); const balB = safeAvg(pB.map((s) => Number(s.balanceIndex)));
    const conA = safeAvg(pA.map((s) => Number(s.rightEyeContrast))); const conB = safeAvg(pB.map((s) => Number(s.rightEyeContrast)));

    const pcStat = groupStat(windowed, (s) => (s.deviceType || 'PC') === 'PC');
    const touchStat = groupStat(windowed, (s) => s.deviceType === 'Dotyk');
    const paceStats = ['reflex', 'saccade', 'tactical'].map((pg) => ({ label: paceLabel(pg), ...groupStat(windowed, (s) => (s.paceGroup || 'reflex') === pg) }));
    const todStats = ['rano', 'popoludnie', 'wieczor'].map((td) => ({ label: timeOfDayLabel(td), ...groupStat(windowed, (s) => s.timeOfDay === td) }));

    container.innerHTML = `
      <div class="kl-cmp-wrap">
        <section class="kl-cmp-card">
          <div class="kl-cmp-head">
            <div><h3 class="kl-cmp-title">🔎 Porównywarka i Doradca</h3><p class="kl-cmp-sub">PC vs Dotyk, pory dnia i grupy tempa.</p></div>
            <div class="kl-cmp-row">
              <button type="button" class="kl-cmp-pill ${sourceMode === 'local' ? 'active' : ''}" data-src="local">💻 Lokalne (${loadSessions().length})</button>
              <button type="button" class="kl-cmp-pill ${sourceMode === 'cloud' ? 'active' : ''}" data-src="cloud">☁️ Chmura (${cloudSessions.length})</button>
              <button type="button" class="kl-cmp-pill ${sourceMode === 'pasted' ? 'active' : ''}" data-src="pasted">📋 CSV/JSON (${pastedSessions.length})</button>
              <button type="button" class="kl-cmp-btn kl-cmp-btn-gold" id="kl-cmp-pdf">🖨️ PDF (A4)</button>
            </div>
          </div>

          ${sourceMode === 'cloud' ? `<div class="kl-cmp-row" style="margin-bottom:12px;"><button type="button" class="kl-cmp-btn kl-cmp-btn-gold" id="kl-cmp-refresh-cloud" ${cloudLoading ? 'disabled' : ''}>${cloudLoading ? '⏳ Pobieranie...' : '🔄 Odśwież z chmury'}</button><span style="font-size:0.84rem;color:#ffd996;">${escapeHtml(cloudMsg)}</span></div>` : ''}
          ${sourceMode === 'pasted' ? `<div style="margin-bottom:12px;"><textarea id="kl-cmp-paste" class="kl-cmp-textarea" placeholder="Wklej CSV lub JSON..."></textarea><div class="kl-cmp-row" style="margin-top:8px;"><button type="button" class="kl-cmp-btn kl-cmp-btn-gold" id="kl-cmp-parse">Wczytaj dane</button><span style="font-size:0.84rem;color:#ffd996;">${escapeHtml(pasteMsg)}</span></div></div>` : ''}

          <div class="kl-cmp-row">
            <select id="kl-f-dev" class="kl-cmp-select"><option value="all" ${filterDevice === 'all' ? 'selected' : ''}>Urz.: Wszystkie</option><option value="PC" ${filterDevice === 'PC' ? 'selected' : ''}>PC</option><option value="Dotyk" ${filterDevice === 'Dotyk' ? 'selected' : ''}>Dotyk</option></select>
            <select id="kl-f-time" class="kl-cmp-select"><option value="all" ${filterTime === 'all' ? 'selected' : ''}>Pora: Wszystkie</option><option value="rano" ${filterTime === 'rano' ? 'selected' : ''}>Rano</option><option value="popoludnie" ${filterTime === 'popoludnie' ? 'selected' : ''}>Popołudnie</option><option value="wieczor" ${filterTime === 'wieczor' ? 'selected' : ''}>Wieczór</option><option value="weekday" ${filterTime === 'weekday' ? 'selected' : ''}>Pon–Pt</option><option value="weekend" ${filterTime === 'weekend' ? 'selected' : ''}>Weekend</option></select>
            <select id="kl-f-pace" class="kl-cmp-select"><option value="all" ${filterPace === 'all' ? 'selected' : ''}>Tempo: Wszystkie</option><option value="reflex" ${filterPace === 'reflex' ? 'selected' : ''}>Refleks</option><option value="saccade" ${filterPace === 'saccade' ? 'selected' : ''}>Sakkady</option><option value="tactical" ${filterPace === 'tactical' ? 'selected' : ''}>Taktyczne</option></select>
            <select id="kl-f-game" class="kl-cmp-select"><option value="all" ${filterGame === 'all' ? 'selected' : ''}>Gra: Wszystkie</option>${GAMES_CATALOG.map((g) => `<option value="${g.id}" ${filterGame === g.id ? 'selected' : ''}>${g.icon} ${escapeHtml(g.name)}</option>`).join('')}</select>
            <select id="kl-f-win" class="kl-cmp-select">${[5, 10, 15, 20, 50, 999].map((n) => `<option value="${n}" ${windowSize === n ? 'selected' : ''}>${n >= 999 ? 'Wszystkie' : `Ost. ${n}`}</option>`).join('')}</select>
          </div>
        </section>

        <section class="kl-cmp-card">
          <h3 class="kl-cmp-title" style="margin-bottom:10px;">🧭 Doradca Kontrastu Oka P (Auto-Balans)</h3>
          <div class="kl-cmp-advisor">
            <div style="flex:1 1 220px;min-width:0;">
              <div style="font-weight:800;color:#ffe5a3;margin-bottom:4px;">Obecny: ${cfg.rightEyeContrast}% → Zalecany: ${advisor.recommendedContrast}% ${cfg.autoBalance ? '<span style="color:#8cf2ad;">(Auto WŁ)</span>' : '(Auto WYŁ)'}</div>
              <div style="font-size:0.85rem;color:#d2dcf4;">${escapeHtml(advisor.reason)}</div>
              ${advisorMsg ? `<div style="margin-top:6px;font-size:0.83rem;color:#8cf2ad;font-weight:700;">${escapeHtml(advisorMsg)}</div>` : ''}
            </div>
            ${advisor.action !== 'hold' ? `<button type="button" class="kl-cmp-btn kl-cmp-btn-gold" id="kl-apply-adv">✅ Zastosuj ${advisor.recommendedContrast}%</button>` : ''}
          </div>
        </section>

        <section class="kl-cmp-card">
          <h3 class="kl-cmp-title" style="margin-bottom:8px;">⚖️ Trend: Wcześniejsze (${pA.length}) vs Nowsze (${pB.length})</h3>
          <div class="kl-cmp-kpis">
            <div class="kl-cmp-kpi"><div class="kl-cmp-kpi-k">Skuteczność</div><div class="kl-cmp-kpi-v">${accB ?? '—'}%</div><div class="kl-cmp-kpi-s">Wcześniej: ${accA ?? '—'}% (${deltaBadge(accA !== null && accB !== null ? accB - accA : null, '%')})</div></div>
            <div class="kl-cmp-kpi"><div class="kl-cmp-kpi-k">Reakcja (med.)</div><div class="kl-cmp-kpi-v">${rtB !== null ? `${rtB} ms` : '—'}</div><div class="kl-cmp-kpi-s">Wcześniej: ${rtA ?? '—'} ms (${deltaBadge(rtA !== null && rtB !== null ? rtB - rtA : null, ' ms', true)})</div></div>
            <div class="kl-cmp-kpi"><div class="kl-cmp-kpi-k">Balans</div><div class="kl-cmp-kpi-v">${balB ?? '—'}/100</div><div class="kl-cmp-kpi-s">Wcześniej: ${balA ?? '—'} (${deltaBadge(balA !== null && balB !== null ? balB - balA : null, '')})</div></div>
            <div class="kl-cmp-kpi"><div class="kl-cmp-kpi-k">Kontrast Oka P</div><div class="kl-cmp-kpi-v">${conB ?? '—'}%</div><div class="kl-cmp-kpi-s">Wcześniej: ${conA ?? '—'}% (${deltaBadge(conA !== null && conB !== null ? conB - conA : null, '%')})</div></div>
          </div>
        </section>

        <section class="kl-cmp-card">
          <div class="kl-cmp-charts">
            <div class="kl-cmp-chart-box">
              <h4>💻 PC vs 📱 Dotyk</h4>
              <div class="kl-cmp-kpis" style="grid-template-columns:repeat(auto-fit,minmax(105px,1fr));">
                <div class="kl-cmp-kpi"><div class="kl-cmp-kpi-k">PC (${pcStat.count})</div><div class="kl-cmp-kpi-v">${pcStat.acc ?? '—'}%</div><div class="kl-cmp-kpi-s">RT: ${pcStat.rt ?? '—'} ms</div></div>
                <div class="kl-cmp-kpi"><div class="kl-cmp-kpi-k">Dotyk (${touchStat.count})</div><div class="kl-cmp-kpi-v">${touchStat.acc ?? '—'}%</div><div class="kl-cmp-kpi-s">RT: ${touchStat.rt ?? '—'} ms</div></div>
              </div>
            </div>
            <div class="kl-cmp-chart-box">
              <h4>⚡ Grupy Tempa</h4>
              <div class="kl-cmp-kpis" style="grid-template-columns:repeat(auto-fit,minmax(92px,1fr));">
                ${paceStats.map((ps) => `<div class="kl-cmp-kpi"><div class="kl-cmp-kpi-k">${ps.label} (${ps.count})</div><div class="kl-cmp-kpi-v">${ps.acc ?? '—'}%</div><div class="kl-cmp-kpi-s">RT: ${ps.rt ?? '—'} ms</div></div>`).join('')}
              </div>
            </div>
          </div>
          <div class="kl-cmp-chart-box" style="margin-top:12px;">
            <h4>☀️ Pory Dnia</h4>
            <div class="kl-cmp-kpis">
              ${todStats.map((ts) => `<div class="kl-cmp-kpi"><div class="kl-cmp-kpi-k">${ts.label} (${ts.count})</div><div class="kl-cmp-kpi-v">${ts.acc ?? '—'}%</div><div class="kl-cmp-kpi-s">RT: ${ts.rt ?? '—'} ms • Kol: ${ts.col ?? '—'}</div></div>`).join('')}
            </div>
          </div>
        </section>
      </div>`;

    container.querySelectorAll('[data-src]').forEach((b) => b.addEventListener('click', () => {
      sourceMode = b.dataset.src;
      if (sourceMode === 'cloud' && !cloudSessions.length) loadFromCloud();
      else render();
    }));
    container.querySelector('#kl-cmp-refresh-cloud')?.addEventListener('click', () => loadFromCloud());
    container.querySelector('#kl-cmp-parse')?.addEventListener('click', () => {
      try { pastedSessions = parsePastedSessions(container.querySelector('#kl-cmp-paste')?.value || ''); pasteMsg = `Wczytano ${pastedSessions.length} sesji.`; }
      catch (err) { pasteMsg = err?.message || 'Błąd odczytu.'; }
      render();
    });
    container.querySelector('#kl-f-dev')?.addEventListener('change', (e) => { filterDevice = e.target.value; render(); });
    container.querySelector('#kl-f-time')?.addEventListener('change', (e) => { filterTime = e.target.value; render(); });
    container.querySelector('#kl-f-pace')?.addEventListener('change', (e) => { filterPace = e.target.value; render(); });
    container.querySelector('#kl-f-game')?.addEventListener('change', (e) => { filterGame = e.target.value; render(); });
    container.querySelector('#kl-f-win')?.addEventListener('change', (e) => { windowSize = Number(e.target.value) || 50; render(); });
    container.querySelector('#kl-cmp-pdf')?.addEventListener('click', () => printOptometristReport(filtered));
    container.querySelector('#kl-apply-adv')?.addEventListener('click', () => {
      const applyNow = async () => {
        saveParentConfig({ rightEyeContrast: advisor.recommendedContrast });
        advisorMsg = `Zastosowano kontrast Oka P: ${advisor.recommendedContrast}%.`;
        if (isCloudConfigured() && isParentCloudSignedIn()) {
          try { await pushRemoteParentConfig(); advisorMsg += ' Wysłano do chmury ☁️.'; } catch { /* lokalnie zapisane */ }
        }
        callbacks.onConfigChanged?.();
        render();
      };
      if (isParentUnlocked()) applyNow();
      else openPinModal({ title: 'Zmiana kontrastu Oka Prawego', subtitle: `Potwierdź PIN-em zmianę na ${advisor.recommendedContrast}%.`, onSuccess: applyNow });
    });
  }

  render();
  return () => {};
}
