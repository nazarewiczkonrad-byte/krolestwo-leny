/**
 * Królestwo Leny v7.2 — Bajkowa Mapa Skarbów 4 Wysp (dla zakładki 🎮 Graj)
 * Krok 13.5 | Interaktywna mapa SVG + płynąca łódka ⛵ wskazująca aktywną wyspę
 */

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

const NODE_POS = Object.freeze([
  { left: '13%', top: '62%' },
  { left: '38%', top: '30%' },
  { left: '63%', top: '64%' },
  { left: '87%', top: '32%' }
]);

export function ensureMapStyles() {
  if (document.getElementById('kl-map-styles')) return;
  const style = document.createElement('style');
  style.id = 'kl-map-styles';
  style.textContent = `
    .kl-map-box { position:relative; width:100%; height:166px; border-radius:20px; overflow:hidden; border:1.5px solid rgba(246,206,114,.46); background:linear-gradient(180deg,#12295c 0%,#0b1c40 60%,#0a1634 100%); box-shadow:0 12px 28px rgba(4,7,18,.42); }
    .kl-map-svg { position:absolute; inset:0; width:100%; height:100%; pointer-events:none; }
    .kl-map-node { position:absolute; transform:translate(-50%,-50%); appearance:none; border:2px solid rgba(255,255,255,.32); background:linear-gradient(160deg,rgba(32,58,86,.92),rgba(16,28,54,.96)); color:#eef4ff; border-radius:16px; padding:6px 9px; min-width:84px; text-align:center; cursor:pointer; touch-action:manipulation; transition:transform .14s, border-color .15s; box-shadow:0 6px 16px rgba(0,0,0,.4); z-index:2; }
    .kl-map-node:hover { transform:translate(-50%,-54%); border-color:#ffe39d; }
    .kl-map-node.active { border-color:#ffd978; background:linear-gradient(160deg,rgba(92,68,24,.94),rgba(34,42,78,.96)); box-shadow:0 0 18px rgba(255,217,120,.45); }
    .kl-map-boat { position:absolute; top:-16px; right:-8px; font-size:1.15rem; filter:drop-shadow(0 2px 4px rgba(0,0,0,.6)); animation:klBoatBob 2.2s ease-in-out infinite; }
    @keyframes klBoatBob { 0%,100% { transform:translateY(0) rotate(-4deg); } 50% { transform:translateY(-3px) rotate(4deg); } }
    .kl-map-nname { font-size:0.78rem; font-weight:900; color:#ffe6a6; white-space:nowrap; }
    .kl-map-nmeta { font-size:0.69rem; font-weight:700; color:#bfd0f2; white-space:nowrap; margin-top:1px; }
    @media (max-width: 480px) {
      .kl-map-box { height:152px; }
      .kl-map-node { min-width:70px; padding:5px 6px; border-radius:13px; }
      .kl-map-nname { font-size:0.71rem; }
      .kl-map-nmeta { font-size:0.64rem; }
    }
  `;
  document.head.appendChild(style);
}

export function buildIslandMapHtml(rgIslands, activeIslandId, getStarsFn) {
  ensureMapStyles();
  const nodesHtml = rgIslands.map((isl, idx) => {
    const pos = NODE_POS[idx] || NODE_POS[0];
    const isAct = isl.id === activeIslandId;
    const stars = getStarsFn ? getStarsFn(isl.id) : 0;
    return `
      <button type="button" class="kl-map-node ${isAct ? 'active' : ''}" style="left:${pos.left};top:${pos.top};" data-island="${isl.id}">
        ${isAct ? '<span class="kl-map-boat">⛵</span>' : ''}
        <div class="kl-map-nname">${isl.icon} ${escapeHtml(isl.shortName)}</div>
        <div class="kl-map-nmeta">⭐ ${stars}/180</div>
      </button>`;
  }).join('');

  return `
    <div class="kl-map-box" role="navigation" aria-label="Mapa 4 Wysp">
      <svg class="kl-map-svg" viewBox="0 0 640 166" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <radialGradient id="klSeaGlow" cx="50%" cy="50%" r="60%">
            <stop offset="0%" stop-color="rgba(82,165,255,0.18)"/>
            <stop offset="100%" stop-color="rgba(10,20,48,0)"/>
          </radialGradient>
        </defs>
        <rect width="640" height="166" fill="url(#klSeaGlow)"/>
        <!-- Fale oceanu -->
        <path d="M24 34 Q44 26 64 34 T104 34" fill="none" stroke="rgba(140,205,255,0.18)" stroke-width="2" stroke-linecap="round"/>
        <path d="M460 138 Q485 130 510 138 T560 138" fill="none" stroke="rgba(140,205,255,0.18)" stroke-width="2" stroke-linecap="round"/>
        <path d="M260 144 Q282 136 304 144" fill="none" stroke="rgba(140,205,255,0.16)" stroke-width="2" stroke-linecap="round"/>
        <!-- Podwodne wysepki pod przyciskami -->
        <ellipse cx="83" cy="108" rx="46" ry="18" fill="rgba(52,148,108,0.28)"/>
        <ellipse cx="243" cy="54" rx="46" ry="18" fill="rgba(116,92,196,0.28)"/>
        <ellipse cx="403" cy="112" rx="46" ry="18" fill="rgba(215,112,96,0.26)"/>
        <ellipse cx="556" cy="58" rx="46" ry="18" fill="rgba(235,186,78,0.28)"/>
        <!-- Przerywana ścieżka skarbów łącząca wyspy -->
        <path d="M83 103 Q162 66 243 50 T403 106 T556 54" fill="none" stroke="#ffd978" stroke-opacity="0.72" stroke-width="3.5" stroke-dasharray="8 7" stroke-linecap="round"/>
      </svg>
      ${nodesHtml}
    </div>`;
}
