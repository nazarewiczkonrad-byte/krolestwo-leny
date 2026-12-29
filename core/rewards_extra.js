/**
 * Królestwo Leny v8.0 — Tajemnicza Pocztówka z 9 Puzzli & Królewski Dyplom Leny
 * Krok 9 | Pomocniczy moduł dla core/rewards.js (czysty SVG + czysty wydruk A4 Dyplomu)
 */

import { getTodayKey, POSTCARD_IDS } from './storage.js';

export const POSTCARD_INFO = Object.freeze({
  space_rocket: {
    title: 'Mruczek w Kosmosie 🚀',
    bg: 'linear-gradient(150deg,#18194a,#4a2878)',
    svg: `<svg viewBox="0 0 360 210" width="100%" height="100%" style="display:block;">
      <defs><linearGradient id="pcSp" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#14184a"/><stop offset="100%" stop-color="#582c82"/></linearGradient></defs>
      <rect width="360" height="210" fill="url(#pcSp)"/>
      <circle cx="62" cy="48" r="24" fill="#ffb86c"/><ellipse cx="62" cy="48" rx="42" ry="9" fill="none" stroke="#ffe599" stroke-width="3" transform="rotate(-18 62 48)"/>
      <circle cx="295" cy="52" r="18" fill="#fff2b2"/><circle cx="303" cy="47" r="15" fill="#462472"/>
      <polygon points="180,32 212,102 180,92 148,102" fill="#ff7aa8"/><rect x="158" y="68" width="44" height="72" rx="18" fill="#f7f4eb"/>
      <circle cx="180" cy="96" r="14" fill="#78c8ff" stroke="#f5c65b" stroke-width="3"/>
      <circle cx="180" cy="96" r="8" fill="#ffe7b3"/><polygon points="168,140 192,140 180,178" fill="#ffd15c"/>
      <text x="34" y="168" font-size="22">⭐</text><text x="292" y="162" font-size="24">🌟</text><text x="115" y="42" font-size="18">✨</text>
    </svg>`
  },
  coral_reef: {
    title: 'Podwodna Rafa Koralowa 🐠',
    bg: 'linear-gradient(150deg,#0c3859,#1a7a8a)',
    svg: `<svg viewBox="0 0 360 210" width="100%" height="100%" style="display:block;">
      <rect width="360" height="210" fill="#114b73"/><rect y="162" width="360" height="48" fill="#e6c47e"/>
      <circle cx="88" cy="96" r="24" fill="#ff9e66"/><polygon points="62,96 42,80 42,112" fill="#ff784f"/>
      <circle cx="96" cy="90" r="4" fill="#1b1829"/><ellipse cx="242" cy="112" rx="28" ry="18" fill="#75e8b2"/>
      <polygon points="270,112 292,98 292,126" fill="#4ec792"/><circle cx="232" cy="106" r="3.8" fill="#1b1829"/>
      <text x="148" y="64" font-size="24">🫧</text><text x="172" y="40" font-size="18">🫧</text><text x="260" y="185" font-size="26">🐚</text><text x="58" y="186" font-size="24">🪸</text>
    </svg>`
  },
  royal_ball: {
    title: 'Zaczarowany Zamek 🏰',
    bg: 'linear-gradient(150deg,#481c58,#9c4170)',
    svg: `<svg viewBox="0 0 360 210" width="100%" height="100%" style="display:block;">
      <rect width="360" height="210" fill="#3a1c54"/><rect y="162" width="360" height="48" fill="#3a7d58"/>
      <rect x="115" y="76" width="130" height="88" fill="#efe4ff"/><rect x="92" y="54" width="34" height="110" fill="#d8c6f7"/><rect x="234" y="54" width="34" height="110" fill="#d8c6f7"/>
      <polygon points="92,54 109,22 126,54" fill="#ff78a8"/><polygon points="234,54 251,22 268,54" fill="#ff78a8"/><polygon points="150,76 180,32 210,76" fill="#f5c65b"/>
      <path d="M160 164 L160 124 A20 20 0 0 1 200 124 L200 164 Z" fill="#825036"/>
      <text x="38" y="62" font-size="22">✨</text><text x="298" y="68" font-size="24">👑</text><text x="48" y="188" font-size="22">🌷</text><text x="294" y="188" font-size="22">🌷</text>
    </svg>`
  },
  star_meadow: {
    title: 'Tęczowa Łąka Przygód 🌈',
    bg: 'linear-gradient(150deg,#1a4f40,#3f8f62)',
    svg: `<svg viewBox="0 0 360 210" width="100%" height="100%" style="display:block;">
      <rect width="360" height="210" fill="#28608a"/><path d="M40 164 A140 120 0 0 1 320 164" fill="none" stroke="#ff7a98" stroke-width="10"/>
      <path d="M52 164 A128 108 0 0 1 308 164" fill="none" stroke="#ffd866" stroke-width="10"/>
      <path d="M64 164 A116 96 0 0 1 296 164" fill="none" stroke="#72e8a8" stroke-width="10"/>
      <rect y="152" width="360" height="58" fill="#4aa65c"/>
      <text x="58" y="186" font-size="24">🌸</text><text x="166" y="184" font-size="26">🐾</text><text x="276" y="186" font-size="24">🦋</text><text x="168" y="54" font-size="24">☀️</text>
    </svg>`
  }
});

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

export function buildPostcardTabHtml(pet) {
  const pc = pet?.puzzlePostcard || { index: 0, tiles: 0, completed: [] };
  const id = POSTCARD_IDS[pc.index % POSTCARD_IDS.length];
  const info = POSTCARD_INFO[id] || POSTCARD_INFO.space_rocket;
  const tiles = Math.min(9, Math.max(0, Number(pc.tiles) || 0));

  const gridHtml = Array.from({ length: 9 }, (_, idx) => {
    const open = idx < tiles;
    return `<div class="kl-pc-tile ${open ? 'open' : ''}">${open ? '' : '🧩'}</div>`;
  }).join('');

  const doneBadges = (pc.completed || []).map((cid) => {
    const cinfo = POSTCARD_INFO[cid];
    return cinfo ? `<span class="kl-pc-done-pill">🖼️ ${escapeHtml(cinfo.title)}</span>` : '';
  }).join('');

  return `
    <p style="margin:4px 0 10px;font-size:0.86rem;color:#c7d4f2;">
      Każda ukończona runda dla oczu (i Gwiezdne Dropy 3D!) odsłania 1 puzzel tajemniczego obrazka!
    </p>
    <div class="kl-pc-wrap">
      <div class="kl-pc-head">
        <strong style="color:#ffe680;">${escapeHtml(info.title)}</strong>
        <span style="font-size:0.82rem;font-weight:900;color:#9bf3b4;">${tiles} / 9 puzzli</span>
      </div>
      <div class="kl-pc-stage">
        ${info.svg}
        <div class="kl-pc-grid">${gridHtml}</div>
      </div>
      ${tiles >= 9
        ? '<button type="button" class="kl-rw-btn kl-rw-btn-gold" style="width:100%;margin-top:10px;" id="kl-rw-claim-pc">🎁 Odbierz Nagrodę Pocztówki! (+35 💎, +25 XP)</button>'
        : `<div style="font-size:0.8rem;color:#b8c8ec;margin-top:8px;">Jeszcze <strong>${9 - tiles}</strong> ${9 - tiles === 1 ? 'puzzel' : 'puzzli'} do pełnego obrazka i nagrody 💎!</div>`}
    </div>
    ${doneBadges ? `<div style="margin-top:12px;"><strong style="font-size:0.84rem;color:#ffe680;">📚 Odkryte Pocztówki:</strong><div class="kl-rw-row" style="margin-top:6px;">${doneBadges}</div></div>` : ''}`;
}

export function openRoyalDiplomaModal(pet, { rgStars = 0, plStars = 0, masterTitle = '' } = {}) {
  document.getElementById('kl-diploma-overlay')?.remove();
  const cup = pet?.familyCup || { lenaWins: 0, parentWins: 0 };
  const totalStars = rgStars + plStars;
  const albumCnt = Array.isArray(pet?.stickerAlbum) ? pet.stickerAlbum.length : 0;

  const overlay = document.createElement('div');
  overlay.id = 'kl-diploma-overlay';
  overlay.className = 'kl-dip-bg';
  overlay.innerHTML = `
    <div id="kl-diploma-card" class="kl-dip-card" role="dialog" aria-modal="true" aria-label="Królewski Dyplom Leny">
      <div style="font-size:2.4rem;line-height:1;">👑</div>
      <h2>Królewski Dyplom Mistrzyni Oczu</h2>
      <p style="margin:4px 0 10px;font-size:0.95rem;color:#ffe9b8;">
        Uroczyście przyznany dla <strong>Leny</strong> oraz jej dzielnego 3D Pupila <strong>${escapeHtml(pet?.petName || 'Mruczek')}</strong>!
      </p>
      <div class="kl-dip-grid">
        <div class="kl-dip-box"><span>Tytuł</span><strong>${escapeHtml(masterTitle)}</strong></div>
        <div class="kl-dip-box"><span>Poziom Królestwa</span><strong>Poz. ${pet?.level || 1} / 50</strong></div>
        <div class="kl-dip-box"><span>Zdobyte Gwiazdki</span><strong>⭐ ${totalStars}</strong></div>
        <div class="kl-dip-box"><span>Seria & Naklejki</span><strong>🔥 ${pet?.streakDays || 0} dni • 📒 ${albumCnt}</strong></div>
        <div class="kl-dip-box"><span>Roślinki w Ogródku</span><strong>🌸 ${pet?.gardenPlant?.blooms?.length || 0} rozkwitów</strong></div>
        <div class="kl-dip-box"><span>Puchar Rodziny</span><strong>Lena ${cup.lenaWins} : ${cup.parentWins} Rodzic</strong></div>
      </div>
      <div style="font-size:0.78rem;color:#b8c8ec;margin-top:10px;">Data wystawienia: <strong>${escapeHtml(getTodayKey())}</strong> • Królestwo Leny v8.0</div>
      <div class="kl-dip-actions">
        <button type="button" class="kl-rw-btn kl-rw-btn-gold" id="kl-dip-print">🖨️ Drukuj / Zapisz PDF</button>
        <button type="button" class="kl-rw-btn" id="kl-dip-close">✖ Zamknij</button>
      </div>
    </div>`;
  document.body.appendChild(overlay);

  const close = () => {
    document.body.classList.remove('kl-print-diploma');
    overlay.remove();
  };

  overlay.querySelector('#kl-dip-close')?.addEventListener('click', close);
  overlay.querySelector('#kl-dip-print')?.addEventListener('click', () => {
    document.body.classList.add('kl-print-diploma');
    const cleanupPrint = () => { document.body.classList.remove('kl-print-diploma'); window.removeEventListener('afterprint', cleanupPrint); };
    window.addEventListener('afterprint', cleanupPrint);
    window.print();
    setTimeout(cleanupPrint, 2500);
  });
}
