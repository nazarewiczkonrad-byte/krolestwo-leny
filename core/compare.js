/**
 * Królestwo Leny — Progres, Ukryta Telemetria, Porównywarka, Auto-Balans i Raport PDF A4
 * Krok 1.8 | Czysty ES Module | Styl „Królestwo Leny MAX” + Czysty Druk A4
 *
 * Gwarancje bezpieczeństwa (Sekcje 7.3 i 12.6 planu v3.1):
 * - ZERO NaN i ZERO dzielenia przez zero w wykresach SVG (bezpieczne dla 0, 1 i N sesji)
 * - Filtry: Urządzenie (PC/Dotyk), Pora dnia / Weekend, Grupa tempa (Refleks/Sakkady/Taktyczne)
 * - Wklejanie zewnętrznego CSV / JSON (try/catch) bez nadpisywania lokalnej historii
 * - Auto-Balans (Staircase): 3 rundy >=85% i <=1 kol -> +4%; runda <55% -> -5%
 * - Eksport CSV (UTF-8 BOM dla Excela), JSON oraz biały Raport A4 PDF dla specjalisty
 */

import {
  clamp,
  getTodayKey,
  loadSessions,
  loadParentConfig,
  saveParentConfig,
  getActiveProfile,
  loadDeviceCalibration
} from './storage.js';

import { isParentUnlocked, openPinModal } from './settings.js';
import { GAMES_CATALOG } from '../games/registry.js';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeAvg(nums) {
  const clean = nums.filter((v) => Number.isFinite(v));
  if (clean.length === 0) return null;
  let sum = 0;
  for (let i = 0; i < clean.length; i += 1) sum += clean[i];
  return Math.round(sum / clean.length);
}

function safeAvgFloat(nums, digits = 1) {
  const clean = nums.filter((v) => Number.isFinite(v));
  if (clean.length === 0) return null;
  let sum = 0;
  for (let i = 0; i < clean.length; i += 1) sum += clean[i];
  return Number((sum / clean.length).toFixed(digits));
}

function formatTotalTime(sec) {
  const s = Math.max(0, Math.floor(Number(sec) || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m} min ${String(r).padStart(2, '0')} s`;
}

function fatigueFace(f) {
  const n = Number(f) || 1;
  if (n <= 1) return '😄 1';
  if (n === 2) return '🙂 2';
  if (n === 3) return '😐 3';
  if (n === 4) return '🥱 4';
  return '😵 5';
}

function paceLabel(p) {
  if (p === 'saccade') return 'Sakkady';
  if (p === 'tactical') return 'Taktyczne';
  return 'Refleks';
}

function timeOfDayLabel(t) {
  if (t === 'rano') return 'Rano (05–11)';
  if (t === 'popoludnie') return 'Popołudnie (12–17)';
  return 'Wieczór (18–04)';
}

function ensureCompareStyles() {
  if (document.getElementById('kl-cmp-styles')) return;
  const style = document.createElement('style');
  style.id = 'kl-cmp-styles';
  style.textContent = `
    .kl-cmp-wrap {
      display: flex;
      flex-direction: column;
      gap: 16px;
      max-width: 1020px;
      margin: 0 auto;
      padding: 4px 2px 28px;
      color: #f8f5ec;
      touch-action: manipulation;
    }
    .kl-cmp-card {
      background: linear-gradient(155deg, rgba(22, 31, 58, 0.88), rgba(13, 19, 38, 0.92));
      border: 1.5px solid rgba(246, 206, 114, 0.36);
      border-radius: 20px;
      padding: 18px;
      box-shadow: 0 14px 34px rgba(5, 8, 22, 0.42);
      backdrop-filter: blur(10px);
    }
    .kl-cmp-head {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      margin-bottom: 12px;
    }
    .kl-cmp-title {
      margin: 0;
      font-size: 1.16rem;
      font-weight: 800;
      color: #ffe39d;
    }
    .kl-cmp-sub {
      margin: 3px 0 0;
      font-size: 0.87rem;
      color: #c5d1ec;
      line-height: 1.42;
    }
    .kl-cmp-kpis {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
      gap: 10px;
    }
    .kl-cmp-kpi {
      background: rgba(10, 16, 34, 0.78);
      border: 1px solid rgba(246, 206, 114, 0.24);
      border-radius: 14px;
      padding: 12px;
    }
    .kl-cmp-kpi-k { font-size: 0.77rem; color: #aebce0; }
    .kl-cmp-kpi-v { font-size: 1.2rem; font-weight: 900; color: #ffe5a3; margin-top: 3px; }
    .kl-cmp-kpi-s { font-size: 0.76rem; color: #b7c8eb; margin-top: 2px; }
    .kl-cmp-row {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      align-items: center;
    }
    .kl-cmp-pill {
      appearance: none;
      padding: 7px 12px;
      border-radius: 999px;
      border: 1.5px solid rgba(255, 255, 255, 0.18);
      background: rgba(12, 18, 36, 0.78);
      color: #d5def5;
      font-size: 0.82rem;
      font-weight: 700;
      cursor: pointer;
      touch-action: manipulation;
    }
    .kl-cmp-pill.active {
      background: linear-gradient(180deg, #f6cc6d, #d3992e);
      color: #1b1204;
      border-color: #fff0bd;
    }
    .kl-cmp-select, .kl-cmp-textarea {
      background: rgba(9, 14, 30, 0.86);
      color: #fff;
      border: 1.5px solid rgba(246, 206, 114, 0.35);
      border-radius: 12px;
      padding: 8px 11px;
      font-size: 0.88rem;
    }
    .kl-cmp-textarea {
      width: 100%;
      min-height: 84px;
      resize: vertical;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 0.8rem;
      box-sizing: border-box;
    }
    .kl-cmp-btn {
      appearance: none;
      border: 1.5px solid rgba(246, 206, 114, 0.45);
      background: linear-gradient(180deg, rgba(54, 74, 128, 0.9), rgba(30, 44, 82, 0.94));
      color: #fff9ea;
      font-weight: 700;
      font-size: 0.86rem;
      padding: 9px 14px;
      border-radius: 12px;
      cursor: pointer;
      touch-action: manipulation;
    }
    .kl-cmp-btn-gold {
      background: linear-gradient(180deg, #f3c45f, #cc9129);
      color: #1c1304;
      border-color: #ffeaad;
    }
    .kl-cmp-charts {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(290px, 1fr));
      gap: 14px;
    }
    .kl-cmp-chart-box {
      background: rgba(9, 14, 30, 0.74);
      border: 1px solid rgba(255, 255, 255, 0.12);
      border-radius: 16px;
      padding: 12px;
    }
    .kl-cmp-chart-box h4 {
      margin: 0 0 8px;
      font-size: 0.92rem;
      color: #ffe39d;
    }
    .kl-cmp-svg {
      display: block;
      width: 100%;
      height: auto;
    }
    .kl-cmp-zones {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 10px;
      margin-top: 8px;
    }
    .kl-cmp-zone {
      background: rgba(10, 16, 34, 0.76);
      border: 1px solid rgba(255, 255, 255, 0.12);
      border-radius: 12px;
      padding: 10px;
      text-align: center;
    }
    .kl-cmp-bar {
      width: 100%;
      height: 8px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.1);
      overflow: hidden;
      margin-top: 6px;
    }
    .kl-cmp-bar-fill {
      height: 100%;
      border-radius: 999px;
      background: linear-gradient(90deg, #62d49a, #f5c65b);
    }
    .kl-cmp-table-wrap {
      width: 100%;
      overflow-x: auto;
      border-radius: 12px;
      border: 1px solid rgba(255, 255, 255, 0.12);
    }
    .kl-cmp-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 0.82rem;
      min-width: 720px;
    }
    .kl-cmp-table th, .kl-cmp-table td {
      padding: 8px 9px;
      text-align: left;
      border-bottom: 1px solid rgba(255, 255, 255, 0.08);
      white-space: nowrap;
    }
    .kl-cmp-table th {
      background: rgba(10, 15, 32, 0.9);
      color: #ffe39d;
      font-weight: 800;
    }
    .kl-cmp-table tr:hover td {
      background: rgba(255, 255, 255, 0.04);
    }
    .kl-cmp-advisor {
      border-radius: 16px;
      padding: 14px 16px;
      background: rgba(14, 22, 46, 0.82);
      border: 1.5px solid rgba(246, 206, 114, 0.44);
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }
    .kl-delta-pos { color: #8cf2ad; font-weight: 800; }
    .kl-delta-neg { color: #ff9ea8; font-weight: 800; }
    .kl-delta-neu { color: #c7d4f0; font-weight: 800; }

    /* Czysty wydruk Raportu A4 PDF dla optometrysty */
    #kl-print-report { display: none; }
    @media print {
      body > *:not(#kl-print-report) { display: none !important; }
      #kl-print-report {
        display: block !important;
        background: #ffffff !important;
        color: #111111 !important;
        font-family: system-ui, -apple-system, Segoe UI, Arial, sans-serif;
        padding: 10mm;
        font-size: 11pt;
        line-height: 1.4;
      }
      #kl-print-report h1 { font-size: 16pt; margin: 0 0 4pt; }
      #kl-print-report h2 { font-size: 12.5pt; margin: 14pt 0 6pt; border-bottom: 1px solid #bbb; padding-bottom: 2pt; }
      #kl-print-report table { width: 100%; border-collapse: collapse; font-size: 9pt; margin-top: 6pt; }
      #kl-print-report th, #kl-print-report td { border: 1px solid #ccc; padding: 4pt 5pt; text-align: left; }
      #kl-print-report th { background: #f2f2f2; }
      #kl-print-report .pr-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8pt; margin-top: 6pt; }
      #kl-print-report .pr-box { border: 1px solid #ccc; border-radius: 4pt; padding: 6pt; }
      #kl-print-report .pr-med { margin-top: 14pt; font-size: 8.5pt; color: #444; border-top: 1px solid #ccc; padding-top: 6pt; }
    }
  `;
  document.head.appendChild(style);
}

// ============================================================================
// 1. AUTO-BALANS (STAIRCASE — Sekcja 7.3)
// ============================================================================

/**
 * Ocenia zalecany kontrast Oka Prawego (20..100%) na podstawie ostatnich zaliczonych sesji.
 * Reguła Staircase:
 * - 3 ostatnie rundy >=85% i <=1 kolizja (oraz zmęczenie <=3) -> +4% kontrastu oka P
 * - Ostatnia runda <55% (lub zmęczenie >=4 przy <65%) -> -5% kontrastu oka P
 */
export function evaluateAutoBalance(sessionsList, currentContrast = 60) {
  const curr = Math.round(clamp(currentContrast, 20, 100, 60));
  const sorted = [...(Array.isArray(sessionsList) ? sessionsList : [])]
    .filter((s) => s && Number.isFinite(Number(s.accuracyPct)))
    .sort((a, b) => String(b.timestamp || '').localeCompare(String(a.timestamp || '')));

  if (sorted.length === 0) {
    return {
      action: 'hold',
      delta: 0,
      recommendedContrast: curr,
      reason: 'Brak zapisanych sesji. Zagraj co najmniej 1 pełną rundę, aby Doradca ocenił kontrast Oka Prawego.'
    };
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
        ? `Ostatnia runda miała niższą skuteczność (${latestAcc}%${latestFat >= 4 ? `, zmęczenie ${latestFat}/5` : ''}). Zalecane obniżenie kontrastu Oka Prawego o 5% (do ${nextVal}%), aby ułatwić pracę Oku Lewemu.`
        : `Ostatnia runda miała ${latestAcc}%, ale kontrast Oka Prawego jest już na bezpiecznym minimum (20%).`
    };
  }

  if (sorted.length >= 3) {
    const last3 = sorted.slice(0, 3);
    const sameOrHigherContrast = last3.every((s) => (Number(s.rightEyeContrast) || curr) >= curr - 1);
    const strong3 = last3.every((s) =>
      Number(s.accuracyPct) >= 85 &&
      (Number(s.collisions) || 0) <= 1 &&
      (Number(s.fatigue) || 1) <= 3
    );

    if (strong3 && sameOrHigherContrast) {
      const nextVal = Math.round(clamp(curr + 4, 20, 100, curr));
      const delta = nextVal - curr;
      return {
        action: delta > 0 ? 'up' : 'hold',
        delta,
        recommendedContrast: nextVal,
        reason: delta > 0
          ? `Świetna seria! 3 ostatnie rundy osiągnęły ≥85% skuteczności i ≤1 kolizję. Oko Lewe radzi sobie stabilnie — można podnieść kontrast Oka Prawego o +4% (do ${nextVal}%).`
          : '3 świetne rundy z rzędu na maksymalnym kontraście 100% — pełna fuzja obuoczna!'
      };
    }
  }

  return {
    action: 'hold',
    delta: 0,
    recommendedContrast: curr,
    reason: `Stabilna strefa treningowa (${latestAcc}% w ostatniej rundzie). Utrzymaj obecny kontrast Oka Prawego (${curr}%).`
  };
}

// ============================================================================
// 2. BEZPIECZNE WYKRESY SVG (ZERO NaN, ZERO DZIELENIA PRZEZ ZERO)
// ============================================================================

function buildLineChartSvg({ items, series, minY = null, maxY = null, unit = '%', height = 186 }) {
  const W = 440;
  const H = height;
  const padL = 42;
  const padR = 16;
  const padT = 16;
  const padB = 26;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  if (!Array.isArray(items) || items.length === 0) {
    return `<div style="padding:36px 12px;text-align:center;color:#9eb0d8;font-size:0.86rem;">Brak sesji do narysowania wykresu.</div>`;
  }

  // Zbierz wszystkie poprawne wartości Y dla automatycznej skali
  const allVals = [];
  for (const s of series) {
    for (const it of items) {
      const v = Number(it[s.key]);
      if (Number.isFinite(v)) allVals.push(v);
    }
  }
  if (allVals.length === 0) {
    return `<div style="padding:36px 12px;text-align:center;color:#9eb0d8;font-size:0.86rem;">Brak zarejestrowanych pomiarów dla tej metryki.</div>`;
  }

  const rawMin = minY !== null ? minY : Math.floor(Math.min(...allVals) * 0.85);
  const rawMax = maxY !== null ? maxY : Math.ceil(Math.max(...allVals) * 1.12);
  const lo = Number.isFinite(rawMin) ? rawMin : 0;
  const hi = Number.isFinite(rawMax) && rawMax > lo ? rawMax : lo + 10;
  const spanY = Math.max(1, hi - lo);

  const xFor = (idx) => {
    if (items.length <= 1) return padL + plotW / 2;
    return padL + (idx / (items.length - 1)) * plotW;
  };
  const yFor = (val) => {
    const clean = clamp(val, lo, hi, lo);
    return padT + plotH - ((clean - lo) / spanY) * plotH;
  };

  // Poziome linie siatki (3 poziomy)
  const ticks = [lo, Math.round((lo + hi) / 2), hi];
  const gridSvg = ticks.map((tv) => {
    const y = yFor(tv).toFixed(1);
    return `
      <line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="rgba(255,255,255,0.12)" stroke-width="1" />
      <text x="${padL - 6}" y="${Number(y) + 4}" text-anchor="end" fill="#9fb0d8" font-size="10">${tv}${escapeHtml(unit)}</text>
    `;
  }).join('');

  // Linie i punkty dla każdej serii
  const seriesSvg = series.map((s) => {
    const coords = [];
    for (let i = 0; i < items.length; i += 1) {
      const v = Number(items[i][s.key]);
      if (!Number.isFinite(v)) continue;
      coords.push({ x: xFor(i), y: yFor(v), v });
    }
    if (coords.length === 0) return '';

    const poly = coords.length >= 2
      ? `<polyline fill="none" stroke="${s.color}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" points="${coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ')}" />`
      : '';

    const dots = coords.map((c) =>
      `<circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="3.6" fill="${s.color}" />`
    ).join('');

    return poly + dots;
  }).join('');

  const legend = series.map((s) => `
    <span style="display:inline-flex;align-items:center;gap:5px;margin-right:12px;font-size:0.77rem;color:#ccd8f2;">
      <span style="width:10px;height:10px;border-radius:50%;background:${s.color};display:inline-block;"></span>
      ${escapeHtml(s.label)}
    </span>
  `).join('');

  return `
    <svg class="kl-cmp-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Wykres postępów">
      ${gridSvg}
      ${seriesSvg}
      <text x="${padL}" y="${H - 6}" fill="#8f9fc4" font-size="9.5">Starsze (${items.length} sesji)</text>
      <text x="${W - padR}" y="${H - 6}" text-anchor="end" fill="#8f9fc4" font-size="9.5">Najnowsze</text>
    </svg>
    <div style="margin-top:4px;">${legend}</div>
  `;
}

// ============================================================================
// 3. EKSPORT CSV / JSON, PARSER WKLEJONYCH DANYCH I DRUK RAPORTU A4 PDF
// ============================================================================

const CSV_COLS = Object.freeze([
  'id', 'patientTag', 'timestamp', 'dateTimeLocal', 'hourLocal', 'deviceType',
  'timeOfDay', 'isWeekend', 'pxPerMm', 'gameId', 'gameName', 'paceGroup',
  'level', 'durationSec', 'starsEarned', 'rightEyeContrast', 'targetContrastPct',
  'profileName', 'bgMode', 'rolesSwapped', 'hits', 'misses', 'collisions',
  'maxCombo', 'score', 'accuracyPct', 'hitsPerMin', 'avgReactionMs',
  'medianReactionMs', 'reactionStdMs', 'leftFieldAcc', 'centerFieldAcc',
  'rightFieldAcc', 'lateDropPct', 'fusionCatchPct', 'crowdingAccPct',
  'balanceIndex', 'fatigue', 'note', 'synced'
]);

function csvEscape(val) {
  const s = val === null || val === undefined ? '' : String(val);
  if (/[",\n\r;]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

function downloadBlob(content, mime, filename) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportSessionsCsv(sessions) {
  const header = CSV_COLS.join(',');
  const rows = sessions.map((s) => CSV_COLS.map((k) => csvEscape(s[k])).join(','));
  // BOM UTF-8 dla poprawnego otwierania polskich znaków w Excelu
  downloadBlob(`\uFEFF${header}\n${rows.join('\n')}`, 'text/csv;charset=utf-8', `krolestwo-leny-sesje-${getTodayKey()}.csv`);
}

export function exportSessionsJson(sessions) {
  downloadBlob(JSON.stringify(sessions, null, 2), 'application/json', `krolestwo-leny-sesje-${getTodayKey()}.json`);
}

function parseCsvLine(line, sep) {
  const out = [];
  let cur = '';
  let inQ = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (inQ) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i += 1;
      } else if (ch === '"') {
        inQ = false;
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      inQ = true;
    } else if (ch === sep) {
      out.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out;
}

function parsePastedSessions(rawText) {
  const text = String(rawText || '').trim();
  if (!text) throw new Error('Wklej dane JSON lub CSV przed kliknięciem „Wczytaj”.');

  // 1) Próba JSON (tablica sesji lub pełna kopia zapasowa z polem .sessions)
  if (text.startsWith('[') || text.startsWith('{')) {
    const parsed = JSON.parse(text);
    const arr = Array.isArray(parsed) ? parsed : (Array.isArray(parsed?.sessions) ? parsed.sessions : null);
    if (!arr || arr.length === 0) {
      throw new Error('Wklejony JSON nie zawiera listy sesji.');
    }
    return arr.filter((s) => s && typeof s === 'object' && s.gameId);
  }

  // 2) Próba CSV (przecinek lub średnik)
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.length < 2) {
    throw new Error('CSV musi mieć nagłówek oraz co najmniej 1 wiersz sesji.');
  }
  const sep = lines[0].includes(';') && !lines[0].includes(',') ? ';' : ',';
  const headers = parseCsvLine(lines[0], sep).map((h) => h.replace(/^\uFEFF/, '').trim());
  const numFields = new Set([
    'hourLocal', 'pxPerMm', 'level', 'durationSec', 'starsEarned', 'rightEyeContrast',
    'targetContrastPct', 'hits', 'misses', 'collisions', 'maxCombo', 'score',
    'accuracyPct', 'hitsPerMin', 'avgReactionMs', 'medianReactionMs', 'reactionStdMs',
    'leftFieldAcc', 'centerFieldAcc', 'rightFieldAcc', 'lateDropPct', 'fusionCatchPct',
    'crowdingAccPct', 'balanceIndex', 'fatigue'
  ]);

  const out = [];
  for (let i = 1; i < lines.length; i += 1) {
    const vals = parseCsvLine(lines[i], sep);
    const obj = {};
    for (let c = 0; c < headers.length; c += 1) {
      const k = headers[c];
      const v = vals[c] ?? '';
      if (numFields.has(k)) {
        obj[k] = v === '' ? null : (Number.isFinite(Number(v)) ? Number(v) : null);
      } else if (k === 'isWeekend' || k === 'rolesSwapped' || k === 'synced') {
        obj[k] = v === 'true' || v === '1';
      } else {
        obj[k] = v;
      }
    }
    if (obj.gameId || obj.gameName) out.push(obj);
  }
  if (out.length === 0) throw new Error('Nie rozpoznano poprawnych wierszy sesji w CSV.');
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

  const rowsHtml = sorted.slice(0, 20).map((s) => `
    <tr>
      <td>${escapeHtml(s.dateTimeLocal || s.timestamp || '')}</td>
      <td>${escapeHtml(s.gameName || s.gameId)}</td>
      <td>Poz.${s.level || 1}</td>
      <td>${s.rightEyeContrast ?? '—'}%</td>
      <td>${s.hits ?? 0}/${s.misses ?? 0}</td>
      <td>${s.accuracyPct ?? 0}%</td>
      <td>${s.collisions ?? 0}</td>
      <td>${s.medianReactionMs ? `${s.medianReactionMs} ms` : '—'}</td>
      <td>${s.fatigue ?? 1}/5</td>
      <td>${escapeHtml(s.deviceType || 'PC')}</td>
    </tr>
  `).join('');

  const existing = document.getElementById('kl-print-report');
  if (existing) existing.remove();

  const div = document.createElement('div');
  div.id = 'kl-print-report';
  div.innerHTML = `
    <h1>Raport Treningu Dichoptycznego — Królestwo Leny</h1>
    <div>
      Profil anonimowy: <strong>corka_8</strong> &nbsp;|&nbsp;
      Data raportu: <strong>${escapeHtml(getTodayKey())}</strong> &nbsp;|&nbsp;
      Liczba sesji w raporcie: <strong>${sorted.length}</strong> (${formatTotalTime(totalSec)})
    </div>
    <div style="margin-top:4pt;font-size:9.5pt;">
      Protokół: Oko Lewe = filtr Zielony, Oko Prawe = filtr Czerwony (Kontrast P: ${cfg.rightEyeContrast}%) •
      Profil ekranu: ${escapeHtml(prof.name)} • Kalibracja: ${cal.pxPerMm.toFixed(2)} px/mm
    </div>

    <h2>1. Podsumowanie Metryk Głównych i Ukrytej Telemetrii</h2>
    <div class="pr-grid">
      <div class="pr-box"><strong>Średnia skuteczność:</strong><br/>${avgAcc !== null ? `${avgAcc}%` : '—'}</div>
      <div class="pr-box"><strong>Reakcja (mediana / SD):</strong><br/>${avgRt !== null ? `${avgRt} ms` : '—'} / ${avgSd !== null ? `${avgSd} ms` : '—'}</div>
      <div class="pr-box"><strong>Indeks Balansu / Fuzja:</strong><br/>${avgBal !== null ? `${avgBal}/100` : '—'} / ${avgFus !== null ? `${avgFus}%` : '—'}</div>
      <div class="pr-box"><strong>Strefa Lewa / Środek / Prawa:</strong><br/>${leftAcc ?? '—'}% / ${centerAcc ?? '—'}% / ${rightAcc ?? '—'}%</div>
      <div class="pr-box"><strong>Odporność na Crowding:</strong><br/>${avgCrowd !== null ? `${avgCrowd}%` : '—'}</div>
      <div class="pr-box"><strong>Sugestia Auto-Balansu:</strong><br/>${advisor.recommendedContrast}% (obecnie ${cfg.rightEyeContrast}%)</div>
    </div>

    <h2>2. Ostatnie sesje treningowe (max 20)</h2>
    <table>
      <thead>
        <tr>
          <th>Data</th><th>Gra</th><th>Poz.</th><th>Kontr. P</th><th>Traf/Pud</th>
          <th>Skut.</th><th>Kol.</th><th>RT med.</th><th>Zmęcz.</th><th>Urz.</th>
        </tr>
      </thead>
      <tbody>${rowsHtml || '<tr><td colspan="10">Brak sesji w wybranym zakresie.</td></tr>'}</tbody>
    </table>

    <div class="pr-med">
      <strong>Zastrzeżenie:</strong> Raport wygenerowany przez domową aplikację edukacyjno-treningową „Królestwo Leny”.
      Dane mają charakter wspomagający i nie stanowią diagnozy ani wyrobu medycznego — interpretacja należy do optometrysty/okulisty.
    </div>
  `;
  document.body.appendChild(div);

  const cleanupPrint = () => {
    if (div.parentNode) div.parentNode.removeChild(div);
    window.removeEventListener('afterprint', cleanupPrint);
  };
  window.addEventListener('afterprint', cleanupPrint);
  window.print();
  setTimeout(cleanupPrint, 2500);
}

// ============================================================================
// 4. WIDOK ZAKŁADKI „📈 PROGRES”
// ============================================================================

export function renderProgressView(container, callbacks = {}) {
  if (!container) return () => {};
  ensureCompareStyles();

  let windowSize = 20; // 5 | 10 | 15 | 20 | 50 | 999

  function render() {
    const allSessions = loadSessions();
    const sortedDesc = [...allSessions].sort((a, b) => String(b.timestamp || '').localeCompare(String(a.timestamp || '')));
    const slicedDesc = windowSize >= 999 ? sortedDesc : sortedDesc.slice(0, windowSize);
    const chrono = [...slicedDesc].reverse(); // Starsze -> Nowsze na wykresach

    const totalSec = slicedDesc.reduce((acc, s) => acc + (Number(s.durationSec) || 0), 0);
    const avgAcc = safeAvg(slicedDesc.map((s) => Number(s.accuracyPct)));
    const avgRt = safeAvg(slicedDesc.map((s) => Number(s.medianReactionMs)));
    const avgSd = safeAvg(slicedDesc.map((s) => Number(s.reactionStdMs)));
    const avgBal = safeAvg(slicedDesc.map((s) => Number(s.balanceIndex)));
    const avgFus = safeAvg(slicedDesc.map((s) => Number(s.fusionCatchPct)));
    const avgCrowd = safeAvg(slicedDesc.map((s) => Number(s.crowdingAccPct)));
    const avgLateDrop = safeAvgFloat(slicedDesc.map((s) => Number(s.lateDropPct)), 1);

    const leftAcc = safeAvg(slicedDesc.map((s) => Number(s.leftFieldAcc)));
    const centerAcc = safeAvg(slicedDesc.map((s) => Number(s.centerFieldAcc)));
    const rightAcc = safeAvg(slicedDesc.map((s) => Number(s.rightFieldAcc)));

    const accChart = buildLineChartSvg({
      items: chrono,
      minY: 0,
      maxY: 100,
      unit: '%',
      series: [
        { key: 'accuracyPct', label: 'Skuteczność Oka L (%)', color: '#f5c965' },
        { key: 'rightEyeContrast', label: 'Kontrast Oka P (%)', color: '#f07178' }
      ]
    });

    const rtChart = buildLineChartSvg({
      items: chrono,
      minY: 0,
      maxY: null,
      unit: ' ms',
      series: [
        { key: 'medianReactionMs', label: 'Mediana czasu reakcji (ms)', color: '#7be0a6' }
      ]
    });

    const rowsHtml = slicedDesc.map((s) => `
      <tr>
        <td>${escapeHtml(s.dateTimeLocal || '—')}</td>
        <td><strong>${escapeHtml(s.gameName || s.gameId)}</strong></td>
        <td>Poz. ${s.level || 1}</td>
        <td>${'⭐'.repeat(clamp(s.starsEarned, 0, 3, 0)) || '—'}</td>
        <td>${s.rightEyeContrast ?? '—'}%</td>
        <td>${s.hits ?? 0} / ${s.misses ?? 0}</td>
        <td><strong>${s.accuracyPct ?? 0}%</strong></td>
        <td>${s.collisions ?? 0}</td>
        <td>${s.maxCombo ?? 0}</td>
        <td>${s.medianReactionMs ? `${s.medianReactionMs} ms` : '—'}</td>
        <td>${fatigueFace(s.fatigue)}</td>
        <td>${escapeHtml(s.deviceType || 'PC')}</td>
      </tr>
    `).join('');

    container.innerHTML = `
      <div class="kl-cmp-wrap">
        <section class="kl-cmp-card">
          <div class="kl-cmp-head">
            <div>
              <h3 class="kl-cmp-title">📈 Progres i Ukryta Telemetria Wzrokowa</h3>
              <p class="kl-cmp-sub">
                Zapisywane są wyłącznie ukończone, aktywne rundy (bez przerwanych i AFK).
              </p>
            </div>
            <div class="kl-cmp-row">
              ${[5, 10, 15, 20, 50, 999].map((n) => `
                <button type="button" class="kl-cmp-pill ${windowSize === n ? 'active' : ''}" data-win="${n}">
                  ${n >= 999 ? 'Wszystkie' : `Ost. ${n}`}
                </button>
              `).join('')}
            </div>
          </div>

          <div class="kl-cmp-kpis">
            <div class="kl-cmp-kpi">
              <div class="kl-cmp-kpi-k">Ukończone rundy</div>
              <div class="kl-cmp-kpi-v">${slicedDesc.length}</div>
              <div class="kl-cmp-kpi-s">Łącznie: ${formatTotalTime(totalSec)}</div>
            </div>
            <div class="kl-cmp-kpi">
              <div class="kl-cmp-kpi-k">Średnia skuteczność</div>
              <div class="kl-cmp-kpi-v">${avgAcc !== null ? `${avgAcc}%` : '—'}</div>
              <div class="kl-cmp-kpi-s">Balans: ${avgBal !== null ? `${avgBal}/100` : '—'}</div>
            </div>
            <div class="kl-cmp-kpi">
              <div class="kl-cmp-kpi-k">Reakcja (mediana)</div>
              <div class="kl-cmp-kpi-v">${avgRt !== null ? `${avgRt} ms` : '—'}</div>
              <div class="kl-cmp-kpi-s">Stabilność SD: ${avgSd !== null ? `${avgSd} ms` : '—'}</div>
            </div>
            <div class="kl-cmp-kpi">
              <div class="kl-cmp-kpi-k">Fuzja / Crowding</div>
              <div class="kl-cmp-kpi-v">${avgFus !== null ? `${avgFus}%` : '—'}</div>
              <div class="kl-cmp-kpi-s">Crowding: ${avgCrowd !== null ? `${avgCrowd}%` : '—'}</div>
            </div>
          </div>
        </section>

        <section class="kl-cmp-card">
          <div class="kl-cmp-charts">
            <div class="kl-cmp-chart-box">
              <h4>📊 Skuteczność Oka L vs Kontrast Oka P</h4>
              ${accChart}
            </div>
            <div class="kl-cmp-chart-box">
              <h4>⚡ Czas reakcji (Mediana ms — niżej = szybciej)</h4>
              ${rtChart}
            </div>
          </div>
        </section>

        <section class="kl-cmp-card">
          <h3 class="kl-cmp-title" style="margin-bottom:6px;">👁️ Mapa Stref Pola Widzenia (L / Ś / P) i Zmęczenie w Rundzie</h3>
          <p class="kl-cmp-sub">
            Sprawdza, czy Oko Lewe widzi równie pewnie po lewej, na środku i po prawej stronie ekranu.
            Spadek pod koniec rundy (<em>Late Drop</em>):
            <strong>${avgLateDrop !== null ? `${avgLateDrop > 0 ? '+' : ''}${avgLateDrop}%` : '—'}</strong>
            ${avgLateDrop !== null ? (avgLateDrop <= 5 ? '(stabilna uwaga!)' : '(widać lekkie męczenie pod koniec rundy)') : ''}.
          </p>

          <div class="kl-cmp-zones">
            ${[
              { lbl: '⬅️ Strefa Lewa', val: leftAcc },
              { lbl: '🎯 Środek', val: centerAcc },
              { lbl: '➡️ Strefa Prawa', val: rightAcc }
            ].map((z) => `
              <div class="kl-cmp-zone">
                <div style="font-size:0.82rem;color:#c2d0ee;">${z.lbl}</div>
                <div style="font-size:1.15rem;font-weight:900;color:#ffe4a0;margin-top:3px;">${z.val !== null ? `${z.val}%` : '—'}</div>
                <div class="kl-cmp-bar"><div class="kl-cmp-bar-fill" style="width:${z.val ?? 0}%;"></div></div>
              </div>
            `).join('')}
          </div>
        </section>

        <section class="kl-cmp-card">
          <div class="kl-cmp-head">
            <h3 class="kl-cmp-title">📋 Dziennik Sesji (${slicedDesc.length})</h3>
            <div class="kl-cmp-row">
              <button type="button" class="kl-cmp-btn" id="kl-exp-csv">📊 Eksport CSV</button>
              <button type="button" class="kl-cmp-btn" id="kl-exp-json">💾 Eksport JSON</button>
              <button type="button" class="kl-cmp-btn kl-cmp-btn-gold" id="kl-exp-pdf">🖨️ Raport PDF (A4)</button>
            </div>
          </div>

          <div class="kl-cmp-table-wrap">
            <table class="kl-cmp-table">
              <thead>
                <tr>
                  <th>Data</th><th>Gra</th><th>Poziom</th><th>⭐</th><th>Kontr. P</th>
                  <th>Traf/Pud</th><th>Skut.</th><th>Kol.</th><th>Combo</th>
                  <th>RT med.</th><th>Oczy</th><th>Urz.</th>
                </tr>
              </thead>
              <tbody>
                ${rowsHtml || '<tr><td colspan="12" style="text-align:center;color:#9eb0d8;padding:18px;">Brak zapisanych sesji. Zagraj pierwszą pełną rundę w zakładce Gry!</td></tr>'}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    `;

    container.querySelectorAll('[data-win]').forEach((btn) => {
      btn.addEventListener('click', () => {
        windowSize = Number(btn.dataset.win) || 20;
        render();
      });
    });

    container.querySelector('#kl-exp-csv')?.addEventListener('click', () => exportSessionsCsv(slicedDesc));
    container.querySelector('#kl-exp-json')?.addEventListener('click', () => exportSessionsJson(slicedDesc));
    container.querySelector('#kl-exp-pdf')?.addEventListener('click', () => printOptometristReport(slicedDesc));
  }

  render();
  return () => {};
}

// ============================================================================
// 5. WIDOK ZAKŁADKI „🔎 PORÓWNYWARKA I DORADCA”
// ============================================================================

export function renderCompareView(container, callbacks = {}) {
  if (!container) return () => {};
  ensureCompareStyles();

  let sourceMode = 'local'; // 'local' | 'pasted'
  let pastedSessions = [];
  let pasteMsg = '';
  let filterDevice = 'all';     // 'all' | 'PC' | 'Dotyk'
  let filterTime = 'all';       // 'all' | 'rano' | 'popoludnie' | 'wieczor' | 'weekday' | 'weekend'
  let filterPace = 'all';       // 'all' | 'reflex' | 'saccade' | 'tactical'
  let filterGame = 'all';
  let windowSize = 50;
  let advisorMsg = '';

  function applyFilters(list) {
    return list.filter((s) => {
      if (!s) return false;
      if (filterDevice !== 'all' && (s.deviceType || 'PC') !== filterDevice) return false;
      if (filterPace !== 'all' && (s.paceGroup || 'reflex') !== filterPace) return false;
      if (filterGame !== 'all' && s.gameId !== filterGame) return false;
      if (filterTime === 'weekday' && s.isWeekend) return false;
      if (filterTime === 'weekend' && !s.isWeekend) return false;
      if (['rano', 'popoludnie', 'wieczor'].includes(filterTime) && s.timeOfDay !== filterTime) return false;
      return true;
    });
  }

  function deltaBadge(val, unit = '', invertBetter = false) {
    if (val === null || !Number.isFinite(val)) return '<span class="kl-delta-neu">—</span>';
    if (val === 0) return `<span class="kl-delta-neu">0${unit}</span>`;
    const better = invertBetter ? val < 0 : val > 0;
    const cls = better ? 'kl-delta-pos' : 'kl-delta-neg';
    const sign = val > 0 ? '+' : '';
    return `<span class="${cls}">${sign}${val}${unit}</span>`;
  }

  function groupSummary(list, predicate) {
    const sub = list.filter(predicate);
    return {
      count: sub.length,
      acc: safeAvg(sub.map((s) => Number(s.accuracyPct))),
      rt: safeAvg(sub.map((s) => Number(s.medianReactionMs))),
      col: safeAvgFloat(sub.map((s) => Number(s.collisions)), 1)
    };
  }

  function render() {
    const cfg = loadParentConfig();
    const baseList = sourceMode === 'pasted' ? pastedSessions : loadSessions();
    const sortedDesc = [...baseList].sort((a, b) => String(b.timestamp || '').localeCompare(String(a.timestamp || '')));
    const windowed = windowSize >= 999 ? sortedDesc : sortedDesc.slice(0, windowSize);
    const filtered = applyFilters(windowed);

    const advisor = evaluateAutoBalance(filtered, cfg.rightEyeContrast);

    // Porównanie Okres A (starsza połowa) vs Okres B (nowsza połowa)
    const chrono = [...filtered].reverse();
    const mid = Math.floor(chrono.length / 2);
    const periodA = chrono.length >= 2 ? chrono.slice(0, mid) : [];
    const periodB = chrono.length >= 2 ? chrono.slice(mid) : [];

    const accA = safeAvg(periodA.map((s) => Number(s.accuracyPct)));
    const accB = safeAvg(periodB.map((s) => Number(s.accuracyPct)));
    const rtA = safeAvg(periodA.map((s) => Number(s.medianReactionMs)));
    const rtB = safeAvg(periodB.map((s) => Number(s.medianReactionMs)));
    const balA = safeAvg(periodA.map((s) => Number(s.balanceIndex)));
    const balB = safeAvg(periodB.map((s) => Number(s.balanceIndex)));
    const conA = safeAvg(periodA.map((s) => Number(s.rightEyeContrast)));
    const conB = safeAvg(periodB.map((s) => Number(s.rightEyeContrast)));

    const pcStat = groupSummary(windowed, (s) => (s.deviceType || 'PC') === 'PC');
    const touchStat = groupSummary(windowed, (s) => s.deviceType === 'Dotyk');

    const paceStats = ['reflex', 'saccade', 'tactical'].map((pg) => ({
      label: paceLabel(pg),
      ...groupSummary(windowed, (s) => (s.paceGroup || 'reflex') === pg)
    }));

    const todStats = ['rano', 'popoludnie', 'wieczor'].map((td) => ({
      label: timeOfDayLabel(td),
      ...groupSummary(windowed, (s) => s.timeOfDay === td)
    }));

    const gameOptions = GAMES_CATALOG.map((g) =>
      `<option value="${g.id}" ${filterGame === g.id ? 'selected' : ''}>${g.icon} ${escapeHtml(g.name)}</option>`
    ).join('');

    container.innerHTML = `
      <div class="kl-cmp-wrap">
        <section class="kl-cmp-card">
          <div class="kl-cmp-head">
            <div>
              <h3 class="kl-cmp-title">🔎 Porównywarka Postępów i Doradca Terapii</h3>
              <p class="kl-cmp-sub">
                Porównuj wyniki między urządzeniami (PC vs Dotyk), porami dnia oraz grupami tempa gier.
              </p>
            </div>
            <div class="kl-cmp-row">
              <button type="button" class="kl-cmp-pill ${sourceMode === 'local' ? 'active' : ''}" data-src="local">💻 Lokalne (${loadSessions().length})</button>
              <button type="button" class="kl-cmp-pill ${sourceMode === 'pasted' ? 'active' : ''}" data-src="pasted">📋 Wklej CSV/JSON (${pastedSessions.length})</button>
              <button type="button" class="kl-cmp-btn kl-cmp-btn-gold" id="kl-cmp-pdf">🖨️ Raport PDF (A4)</button>
            </div>
          </div>

          ${sourceMode === 'pasted' ? `
            <div style="margin-bottom:12px;">
              <textarea id="kl-cmp-paste" class="kl-cmp-textarea" placeholder="Wklej tutaj zawartość pliku CSV lub JSON wyeksportowanego z innego urządzenia..."></textarea>
              <div class="kl-cmp-row" style="margin-top:8px;">
                <button type="button" class="kl-cmp-btn kl-cmp-btn-gold" id="kl-cmp-parse">Wczytaj dane do analizy</button>
                <span style="font-size:0.84rem;color:#ffd996;">${escapeHtml(pasteMsg)}</span>
              </div>
            </div>
          ` : ''}

          <div class="kl-cmp-row" style="gap:10px;">
            <select id="kl-f-dev" class="kl-cmp-select" aria-label="Filtr urządzenia">
              <option value="all" ${filterDevice === 'all' ? 'selected' : ''}>Urządzenie: Wszystkie</option>
              <option value="PC" ${filterDevice === 'PC' ? 'selected' : ''}>Tylko PC / Mysz</option>
              <option value="Dotyk" ${filterDevice === 'Dotyk' ? 'selected' : ''}>Tylko Dotyk (Tablet/Telefon)</option>
            </select>

            <select id="kl-f-time" class="kl-cmp-select" aria-label="Filtr pory dnia">
              <option value="all" ${filterTime === 'all' ? 'selected' : ''}>Pora: Wszystkie</option>
              <option value="rano" ${filterTime === 'rano' ? 'selected' : ''}>Rano (05–11)</option>
              <option value="popoludnie" ${filterTime === 'popoludnie' ? 'selected' : ''}>Popołudnie (12–17)</option>
              <option value="wieczor" ${filterTime === 'wieczor' ? 'selected' : ''}>Wieczór (18–04)</option>
              <option value="weekday" ${filterTime === 'weekday' ? 'selected' : ''}>Dni robocze (Pon–Pt)</option>
              <option value="weekend" ${filterTime === 'weekend' ? 'selected' : ''}>Weekend (Sob–Nd)</option>
            </select>

            <select id="kl-f-pace" class="kl-cmp-select" aria-label="Filtr grupy tempa">
              <option value="all" ${filterPace === 'all' ? 'selected' : ''}>Tempo: Wszystkie</option>
              <option value="reflex" ${filterPace === 'reflex' ? 'selected' : ''}>Refleks</option>
              <option value="saccade" ${filterPace === 'saccade' ? 'selected' : ''}>Sakkady</option>
              <option value="tactical" ${filterPace === 'tactical' ? 'selected' : ''}>Taktyczne</option>
            </select>

            <select id="kl-f-game" class="kl-cmp-select" aria-label="Filtr gry">
              <option value="all" ${filterGame === 'all' ? 'selected' : ''}>Gra: Wszystkie</option>
              ${gameOptions}
            </select>

            <select id="kl-f-win" class="kl-cmp-select" aria-label="Okno liczby sesji">
              ${[5, 10, 15, 20, 50, 999].map((n) => `<option value="${n}" ${windowSize === n ? 'selected' : ''}>${n >= 999 ? 'Wszystkie sesje' : `Ostatnie ${n}`}</option>`).join('')}
            </select>
          </div>
        </section>

        <section class="kl-cmp-card">
          <h3 class="kl-cmp-title" style="margin-bottom:10px;">🧭 Doradca Kontrastu Oka Prawego (Auto-Balans Staircase)</h3>
          <div class="kl-cmp-advisor">
            <div style="flex:1 1 280px;">
              <div style="font-weight:800;color:#ffe5a3;margin-bottom:4px;">
                Obecny kontrast Oka P: ${cfg.rightEyeContrast}% &nbsp;→&nbsp;
                Zalecany: ${advisor.recommendedContrast}%
                ${cfg.autoBalance ? '<span style="color:#8cf2ad;">(Auto-Balans WŁ)</span>' : '<span style="color:#aebce0;">(Auto-Balans WYŁ)</span>'}
              </div>
              <div style="font-size:0.86rem;color:#d2dcf4;line-height:1.42;">${escapeHtml(advisor.reason)}</div>
              ${advisorMsg ? `<div style="margin-top:6px;font-size:0.84rem;color:#8cf2ad;font-weight:700;">${escapeHtml(advisorMsg)}</div>` : ''}
            </div>
            ${advisor.action !== 'hold' ? `
              <button type="button" class="kl-cmp-btn kl-cmp-btn-gold" id="kl-apply-adv">
                ✅ Zastosuj ${advisor.recommendedContrast}% (PIN)
              </button>
            ` : ''}
          </div>
        </section>

        <section class="kl-cmp-card">
          <h3 class="kl-cmp-title" style="margin-bottom:4px;">⚖️ Trend: Wcześniejsze (${periodA.length}) vs Nowsze (${periodB.length})</h3>
          <p class="kl-cmp-sub" style="margin-bottom:12px;">
            Wybrane sesje po filtrach: <strong>${filtered.length}</strong>.
            ${filtered.length < 2 ? 'Potrzebne są co najmniej 2 sesje w wybranym filtrze, aby policzyć zmianę.' : ''}
          </p>

          <div class="kl-cmp-kpis">
            <div class="kl-cmp-kpi">
              <div class="kl-cmp-kpi-k">Skuteczność</div>
              <div class="kl-cmp-kpi-v">${accB !== null ? `${accB}%` : '—'}</div>
              <div class="kl-cmp-kpi-s">Wcześniej: ${accA !== null ? `${accA}%` : '—'} (${deltaBadge(accA !== null && accB !== null ? accB - accA : null, '%')})</div>
            </div>
            <div class="kl-cmp-kpi">
              <div class="kl-cmp-kpi-k">Czas reakcji (mediana)</div>
              <div class="kl-cmp-kpi-v">${rtB !== null ? `${rtB} ms` : '—'}</div>
              <div class="kl-cmp-kpi-s">Wcześniej: ${rtA !== null ? `${rtA} ms` : '—'} (${deltaBadge(rtA !== null && rtB !== null ? rtB - rtA : null, ' ms', true)})</div>
            </div>
            <div class="kl-cmp-kpi">
              <div class="kl-cmp-kpi-k">Indeks Balansu</div>
              <div class="kl-cmp-kpi-v">${balB !== null ? `${balB}/100` : '—'}</div>
              <div class="kl-cmp-kpi-s">Wcześniej: ${balA !== null ? `${balA}` : '—'} (${deltaBadge(balA !== null && balB !== null ? balB - balA : null, '')})</div>
            </div>
            <div class="kl-cmp-kpi">
              <div class="kl-cmp-kpi-k">Śr. Kontrast Oka P</div>
              <div class="kl-cmp-kpi-v">${conB !== null ? `${conB}%` : '—'}</div>
              <div class="kl-cmp-kpi-s">Wcześniej: ${conA !== null ? `${conA}%` : '—'} (${deltaBadge(conA !== null && conB !== null ? conB - conA : null, '%')})</div>
            </div>
          </div>
        </section>

        <section class="kl-cmp-card">
          <div class="kl-cmp-charts">
            <div class="kl-cmp-chart-box">
              <h4>💻 PC vs 📱 Dotyk</h4>
              <div class="kl-cmp-kpis" style="grid-template-columns: repeat(2, 1fr);">
                <div class="kl-cmp-kpi">
                  <div class="kl-cmp-kpi-k">PC (${pcStat.count} sesji)</div>
                  <div class="kl-cmp-kpi-v">${pcStat.acc !== null ? `${pcStat.acc}%` : '—'}</div>
                  <div class="kl-cmp-kpi-s">RT: ${pcStat.rt !== null ? `${pcStat.rt} ms` : '—'}</div>
                </div>
                <div class="kl-cmp-kpi">
                  <div class="kl-cmp-kpi-k">Dotyk (${touchStat.count} sesji)</div>
                  <div class="kl-cmp-kpi-v">${touchStat.acc !== null ? `${touchStat.acc}%` : '—'}</div>
                  <div class="kl-cmp-kpi-s">RT: ${touchStat.rt !== null ? `${touchStat.rt} ms` : '—'}</div>
                </div>
              </div>
            </div>

            <div class="kl-cmp-chart-box">
              <h4>⚡ Grupy Tempa Gier</h4>
              <div class="kl-cmp-kpis" style="grid-template-columns: repeat(3, 1fr);">
                ${paceStats.map((ps) => `
                  <div class="kl-cmp-kpi">
                    <div class="kl-cmp-kpi-k">${ps.label} (${ps.count})</div>
                    <div class="kl-cmp-kpi-v">${ps.acc !== null ? `${ps.acc}%` : '—'}</div>
                    <div class="kl-cmp-kpi-s">RT: ${ps.rt !== null ? `${ps.rt} ms` : '—'}</div>
                  </div>
                `).join('')}
              </div>
            </div>
          </div>

          <div class="kl-cmp-chart-box" style="margin-top:14px;">
            <h4>☀️ Pory Dnia (Kiedy Oko Lewe pracuje najlepiej?)</h4>
            <div class="kl-cmp-kpis" style="grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));">
              ${todStats.map((ts) => `
                <div class="kl-cmp-kpi">
                  <div class="kl-cmp-kpi-k">${ts.label} (${ts.count})</div>
                  <div class="kl-cmp-kpi-v">${ts.acc !== null ? `${ts.acc}%` : '—'}</div>
                  <div class="kl-cmp-kpi-s">RT: ${ts.rt !== null ? `${ts.rt} ms` : '—'} • Kol: ${ts.col ?? '—'}</div>
                </div>
              `).join('')}
            </div>
          </div>
        </section>
      </div>
    `;

    container.querySelectorAll('[data-src]').forEach((btn) => {
      btn.addEventListener('click', () => {
        sourceMode = btn.dataset.src;
        render();
      });
    });

    container.querySelector('#kl-cmp-parse')?.addEventListener('click', () => {
      const ta = container.querySelector('#kl-cmp-paste');
      try {
        pastedSessions = parsePastedSessions(ta?.value || '');
        pasteMsg = `Wczytano ${pastedSessions.length} sesji do porównania.`;
      } catch (err) {
        pasteMsg = err?.message || 'Błąd odczytu danych.';
      }
      render();
    });

    container.querySelector('#kl-f-dev')?.addEventListener('change', (e) => { filterDevice = e.target.value; render(); });
    container.querySelector('#kl-f-time')?.addEventListener('change', (e) => { filterTime = e.target.value; render(); });
    container.querySelector('#kl-f-pace')?.addEventListener('change', (e) => { filterPace = e.target.value; render(); });
    container.querySelector('#kl-f-game')?.addEventListener('change', (e) => { filterGame = e.target.value; render(); });
    container.querySelector('#kl-f-win')?.addEventListener('change', (e) => { windowSize = Number(e.target.value) || 50; render(); });

    container.querySelector('#kl-cmp-pdf')?.addEventListener('click', () => printOptometristReport(filtered));

    container.querySelector('#kl-apply-adv')?.addEventListener('click', () => {
      const applyNow = () => {
        saveParentConfig({ rightEyeContrast: advisor.recommendedContrast });
        advisorMsg = `Zastosowano nowy kontrast Oka Prawego: ${advisor.recommendedContrast}%.`;
        if (typeof callbacks.onConfigChanged === 'function') callbacks.onConfigChanged();
        render();
      };
      if (isParentUnlocked()) {
        applyNow();
      } else {
        openPinModal({
          title: 'Zmiana kontrastu Oka Prawego',
          subtitle: `Potwierdź PIN-em Rodzica zmianę kontrastu na ${advisor.recommendedContrast}%.`,
          onSuccess: applyNow
        });
      }
    });
  }

  render();
  return () => {};
}
