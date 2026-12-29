/**
 * Królestwo Leny v9.0 — 5 Rang Mistrzostwa dla każdej z 33 Gier (Brąz -> Srebro -> Złoto -> Kryształ -> Mistrzyni)
 * Krok 6 | Czyste wektorowe tarcze SVG (zero ciężkich grafik, zero wpływu na wnętrze 33 gier)
 */

export const MASTERY_TIERS = Object.freeze([
  { id: 'none',    min: 0,  name: 'Start',     col: '#94a3b8', bg: '#1e293b', bd: '#475569', ico: '⭐' },
  { id: 'bronze',  min: 6,  name: 'Brąz',      col: '#f59e0b', bg: '#451a03', bd: '#d97706', ico: '🥉' },
  { id: 'silver',  min: 12, name: 'Srebro',    col: '#e2e8f0', bg: '#1e293b', bd: '#94a3b8', ico: '🥈' },
  { id: 'gold',    min: 18, name: 'Złoto',     col: '#fde047', bg: '#422006', bd: '#facc15', ico: '🥇' },
  { id: 'crystal', min: 24, name: 'Kryształ',  col: '#67e8f9', bg: '#083344', bd: '#38bdf8', ico: '💎' },
  { id: 'master',  min: 30, name: 'Mistrzyni', col: '#f0abfc', bg: '#3b0764', bd: '#ffe047', ico: '👑' }
]);

export function getGameMastery(totalStars = 0) {
  const st = Math.max(0, Math.min(30, Math.floor(Number(totalStars) || 0)));
  let idx = 0;
  for (let i = 0; i < MASTERY_TIERS.length; i += 1) {
    if (st >= MASTERY_TIERS[i].min) idx = i;
  }
  const tier = MASTERY_TIERS[idx];
  const next = MASTERY_TIERS[idx + 1] || null;
  const starsToNext = next ? Math.max(0, next.min - st) : 0;
  return { ...tier, totalStars: st, next, starsToNext };
}

function buildShieldSvg(color, stroke = '#0e1224') {
  return `<svg width="16" height="18" viewBox="0 0 24 26" aria-hidden="true" style="display:block;flex-shrink:0;">
    <path d="M12 1.5 L21.5 5.2 V12.8 C21.5 18.6 17.3 22.8 12 24.6 C6.7 22.8 2.5 18.6 2.5 12.8 V5.2 Z" fill="${color}" stroke="${stroke}" stroke-width="2.4" stroke-linejoin="round"/>
    <path d="M12 6.5 L13.8 10.2 L17.8 10.8 L14.9 13.6 L15.6 17.5 L12 15.6 L8.4 17.5 L9.1 13.6 L6.2 10.8 L10.2 10.2 Z" fill="#ffffff" opacity="0.9"/>
  </svg>`;
}

export function buildMasteryBadgeHtml(totalStars = 0) {
  const m = getGameMastery(totalStars);
  if (m.id === 'none') {
    return `<span style="display:inline-flex;align-items:center;gap:4px;padding:3px 9px;border-radius:999px;background:#101734;border:1.5px solid #475569;color:#dbe7ff;font-size:0.74rem;font-weight:900;white-space:nowrap;">⭐ ${m.totalStars}/30</span>`;
  }
  return `
    <span title="${m.next ? `Do rangi ${m.next.name}: jeszcze ${m.starsToNext}⭐` : 'Maksymalna ranga Mistrzyni!'}"
      style="display:inline-flex;align-items:center;gap:4px;padding:3px 9px 3px 6px;border-radius:999px;background:${m.bg};border:2px solid ${m.bd};color:${m.col};font-size:0.74rem;font-weight:900;white-space:nowrap;box-shadow:0 2px 0 #0d1226;">
      ${buildShieldSvg(m.col)}
      <span>${m.name} ${m.totalStars}/30</span>
    </span>`;
}

export function countMasteredGames(pet) {
  let goldPlus = 0; let maxMaster = 0;
  if (!pet?.stars || typeof pet.stars !== 'object') return { goldPlus, maxMaster };
  for (const lvlMap of Object.values(pet.stars)) {
    if (!lvlMap || typeof lvlMap !== 'object') continue;
    let sum = 0;
    for (let l = 1; l <= 10; l += 1) sum += Math.max(0, Math.min(3, Number(lvlMap[String(l)]) || 0));
    if (sum >= 18) goldPlus += 1;
    if (sum >= 30) maxMaster += 1;
  }
  return { goldPlus, maxMaster };
}
