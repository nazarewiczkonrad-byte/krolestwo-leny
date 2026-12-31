/**
 * Królestwo Leny v18.2 — Kreator Karty „LENA & PIORUN GX” + Fotobudka HD (100% offline!)
 * - Prawdziwa karta TAG TEAM GX (630×880) z aktywną parą z areny (zero starego „Mruczka”!)
 * - Podgląd w akrylowej gablotce na 4 śruby z żywym 3D Holo & ziarnistym brokatem!
 * - Przypięcie w Profilu Gracza + eksport PNG HD na urządzenie.
 */

import { loadPetState } from './storage.js';
import { getTotalTrophies } from './petstate.js';
import { getActiveHeroAndHelper } from './roster.js';
import { hapticTap, hapticChest } from './haptics.js';
import { showFloatingBanner } from './ui_juice.js';

const CUSTOM_GX_KEY = 'kl_custom_gx_card_v1';
const CUSTOM_GX_PIN_KEY = 'kl_custom_gx_pinned_v1';

const GX_THEMES = Object.freeze([
  { id: 'gold',    name: 'Złota GX',   c1: '#ffe84d', c2: '#d97706', bg: '#261404', txt: '#fff7cc', accent: '#ffe84d', badge: '⚡', elem: 'Elektryczny' },
  { id: 'sakura',  name: 'Sakura GX',  c1: '#ff7ac6', c2: '#9333ea', bg: '#2a083d', txt: '#ffe4f4', accent: '#ff9ed4', badge: '🌸', elem: 'Baśniowy' },
  { id: 'cosmic',  name: 'Kosmos GX',  c1: '#5ce1ff', c2: '#1d4ed8', bg: '#09143d', txt: '#e0f2fe', accent: '#7dd3fc', badge: '💎', elem: 'Kosmiczny' },
  { id: 'rainbow', name: 'Tęcza GX',   c1: '#4ade80', c2: '#f43f5e', bg: '#160d38', txt: '#ffffff', accent: '#a7f3d0', badge: '🌟', elem: 'Legendarny' }
]);

const GX_MOVES = Object.freeze([
  { id: 'smile',  name: 'Błyskawiczny Uśmiech', dmg: '140',  desc: 'Rozświetla całe Królestwo i dodaje +30 do odwagi!' },
  { id: 'piorun', name: 'Tęczowy Skok Pioruna', dmg: '180',  desc: 'Najlepszy duet rusza razem do zwycięstwa!' },
  { id: 'fusion', name: 'Super Moc Fuzji GX',   dmg: '240+', desc: 'Nieskończona energia fuzji wzroku i przyjaźni!' },
  { id: 'portal', name: 'Złoty Portal Królestwa',dmg: '260', desc: 'Atak Mistrzyni prosto ze startowego portalu!' }
]);

const STICKER_SETS = Object.freeze([
  { id: 'stars',  name: 'Gwiazdy',  items: ['⭐', '✨', '🌟', '💎'] },
  { id: 'hearts', name: 'Serca',    items: ['💖', '💕', '🌸', '🎀'] },
  { id: 'trophy', name: 'Mistrz',   items: ['🏆', '👑', '⚡', '🔥'] }
]);

export function loadCustomGxCardUrl() {
  try { return window.localStorage.getItem(CUSTOM_GX_KEY) || null; }
  catch { return null; }
}

export function isCustomGxCardPinned() {
  try { return window.localStorage.getItem(CUSTOM_GX_PIN_KEY) === '1' && Boolean(loadCustomGxCardUrl()); }
  catch { return false; }
}

export function setCustomGxCardPinned(on) {
  try { window.localStorage.setItem(CUSTOM_GX_PIN_KEY, on ? '1' : '0'); }
  catch { /* ignore */ }
}

function roundRectPath(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function saveCompactGxCard(fullCanvas) {
  try {
    const sm = document.createElement('canvas');
    sm.width = 315; sm.height = 440;
    const sctx = sm.getContext('2d');
    sctx.imageSmoothingEnabled = true;
    sctx.imageSmoothingQuality = 'high';
    sctx.drawImage(fullCanvas, 0, 0, sm.width, sm.height);
    const dataUrl = sm.toDataURL('image/jpeg', 0.86);
    window.localStorage.setItem(CUSTOM_GX_KEY, dataUrl);
    window.localStorage.setItem(CUSTOM_GX_PIN_KEY, '1');
    return dataUrl;
  } catch {
    return null;
  }
}

function composeGxCard(canvas, img, { theme, move, pet }) {
  const ctx = canvas.getContext('2d'); if (!ctx) return;
  const W = canvas.width; const H = canvas.height; // 630 x 880
  const { heroMeta, helperMeta } = getActiveHeroAndHelper(pet);
  const pairTitle = `${(heroMeta?.name || 'LENA').toUpperCase()} & ${(helperMeta?.name || 'PIORUN').toUpperCase()}`;
  const trophies = getTotalTrophies(pet);
  const hp = 220 + Math.min(140, (pet?.level || 1) * 8);

  ctx.clearRect(0, 0, W, H);

  // Zewnętrzna metaliczna ramka GX
  const borderGrd = ctx.createLinearGradient(0, 0, W, H);
  borderGrd.addColorStop(0, theme.c1);
  borderGrd.addColorStop(0.5, '#ffffff');
  borderGrd.addColorStop(1, theme.c2);
  roundRectPath(ctx, 0, 0, W, H, 34);
  ctx.fillStyle = borderGrd;
  ctx.fill();

  // Wewnętrzne tło karty
  const bgGrd = ctx.createLinearGradient(0, 0, W, H);
  bgGrd.addColorStop(0, theme.bg);
  bgGrd.addColorStop(0.55, '#131d4a');
  bgGrd.addColorStop(1, theme.bg);
  roundRectPath(ctx, 18, 18, W - 36, H - 36, 24);
  ctx.fillStyle = bgGrd;
  ctx.fill();

  // Delikatny ukośny blask folii GX na tle
  ctx.save();
  roundRectPath(ctx, 18, 18, W - 36, H - 36, 24);
  ctx.clip();
  const foil = ctx.createLinearGradient(0, 0, W, H);
  foil.addColorStop(0.15, 'rgba(255,255,255,0)');
  foil.addColorStop(0.45, 'rgba(255,255,255,0.12)');
  foil.addColorStop(0.60, 'rgba(125,211,252,0.14)');
  foil.addColorStop(0.85, 'rgba(255,255,255,0)');
  ctx.fillStyle = foil;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();

  // Górna plakietka: TAG TEAM + Nazwa + HP
  ctx.fillStyle = theme.c1;
  roundRectPath(ctx, 34, 34, 132, 30, 15);
  ctx.fill();
  ctx.fillStyle = '#090d1f';
  ctx.font = '800 16px "Baloo 2", system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('TAG TEAM', 100, 50);

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 29px "Baloo 2", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`${pairTitle} GX`, 36, 94);

  ctx.fillStyle = theme.accent;
  ctx.font = '800 27px "Baloo 2", system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`HP ${hp} ${theme.badge}`, W - 36, 94);

  // Okienko ilustracji 2.5D
  const artX = 36; const artY = 122; const artW = W - 72; const artH = 408;
  ctx.save();
  roundRectPath(ctx, artX, artY, artW, artH, 18);
  ctx.clip();
  ctx.fillStyle = '#0c1642';
  ctx.fillRect(artX, artY, artW, artH);
  if (img) {
    const sc = Math.max(artW / img.width, artH / img.height);
    const dw = img.width * sc; const dh = img.height * sc;
    ctx.drawImage(img, artX + (artW - dw) * 0.5, artY + (artH - dh) * 0.44, dw, dh);
  } else {
    ctx.fillStyle = '#7dd3fc';
    ctx.font = '800 24px "Baloo 2", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Kliknij „Nowa poza”, aby zrobić ujęcie!', W * 0.5, artY + artH * 0.5);
  }
  ctx.restore();

  roundRectPath(ctx, artX, artY, artW, artH, 18);
  ctx.lineWidth = 6; ctx.strokeStyle = borderGrd; ctx.stroke();

  // Sekcja ataku GX
  const boxX = 36; const boxY = 552; const boxW = W - 72; const boxH = 210;
  roundRectPath(ctx, boxX, boxY, boxW, boxH, 18);
  ctx.fillStyle = 'rgba(9, 13, 31, 0.72)';
  ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = theme.c1; ctx.stroke();

  ctx.fillStyle = theme.accent;
  ctx.font = '800 28px "Baloo 2", system-ui, sans-serif';
  ctx.textAlign = 'left'; ctx.textBaseline = 'top';
  ctx.fillText(`${theme.badge} ${move.name}`, boxX + 20, boxY + 22);

  ctx.fillStyle = '#ffe84d';
  ctx.font = '800 34px "Baloo 2", system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(move.dmg, boxX + boxW - 20, boxY + 18);

  // Opis łamany do 2 linii
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '700 21px "Baloo 2", system-ui, sans-serif';
  ctx.textAlign = 'left';
  const words = move.desc.split(' ');
  let line1 = ''; let line2 = '';
  for (const w of words) {
    if ((line1 + ' ' + w).trim().length <= 34) line1 = (line1 + ' ' + w).trim();
    else line2 = (line2 + ' ' + w).trim();
  }
  ctx.fillText(line1, boxX + 20, boxY + 74);
  if (line2) ctx.fillText(line2, boxX + 20, boxY + 104);

  // Pasek GX Rule
  roundRectPath(ctx, boxX + 16, boxY + 148, boxW - 32, 44, 12);
  ctx.fillStyle = 'rgba(255, 232, 77, 0.14)';
  ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255, 232, 77, 0.55)'; ctx.stroke();
  ctx.fillStyle = '#fde68a';
  ctx.font = '800 17px "Baloo 2", system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(`KARTA KOLEKCJONERSKA KRÓLESTWA • ${theme.elem.toUpperCase()}`, W * 0.5, boxY + 170);

  // Stopka karty
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '800 18px "Baloo 2", system-ui, sans-serif';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(`★ Poziom ${pet?.level || 1}`, 42, H - 56);

  ctx.fillStyle = '#ffe84d';
  ctx.textAlign = 'right';
  ctx.fillText(`🏆 ${trophies} Pucharków • 001/GX`, W - 42, H - 56);
}

function composePostcard(canvas, img, { theme, stickers, pet }) {
  const ctx = canvas.getContext('2d'); if (!ctx) return;
  const W = canvas.width; const H = canvas.height;
  const { heroMeta, helperMeta } = getActiveHeroAndHelper(pet);
  const pairTitle = `${(heroMeta?.name || 'LENA').toUpperCase()} & ${(helperMeta?.name || 'PIORUN').toUpperCase()}`;

  ctx.fillStyle = '#141740'; ctx.fillRect(0, 0, W, H);
  if (img) {
    const scale = Math.max((W - 36) / img.width, (H - 36) / img.height);
    const dw = img.width * scale; const dh = img.height * scale;
    ctx.drawImage(img, (W - dw) * 0.5, (H - dh) * 0.5, dw, dh);
  }

  const grd = ctx.createLinearGradient(0, 0, W, H);
  grd.addColorStop(0, theme.c1); grd.addColorStop(1, theme.c2);
  ctx.lineWidth = 24; ctx.strokeStyle = grd; ctx.strokeRect(12, 12, W - 24, H - 24);
  ctx.lineWidth = 5; ctx.strokeStyle = '#0e1224'; ctx.strokeRect(24, 24, W - 48, H - 48);

  const tagW = 540; const tagH = 54; const tx = (W - tagW) * 0.5; const ty = H - 76;
  ctx.fillStyle = '#0c122e'; roundRectPath(ctx, tx, ty, tagW, tagH, 16); ctx.fill();
  ctx.lineWidth = 4; ctx.strokeStyle = theme.c1; ctx.stroke();
  ctx.fillStyle = theme.txt; ctx.font = '800 24px "Baloo 2", system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(`🐾 ${pairTitle} • POZ. ${pet?.level || 1} 👑`, W * 0.5, ty + tagH * 0.5 + 1);

  const st = stickers.items;
  ctx.font = '50px system-ui, sans-serif';
  [[66, 72], [W - 66, 72], [66, H - 68], [W - 66, H - 68]].forEach(([x, y], i) => ctx.fillText(st[i % st.length], x, y));
}

function ensurePhotoStyles() {
  const old = document.getElementById('kl-ph-styles');
  if (old) old.remove();
  const s = document.createElement('style'); s.id = 'kl-ph-styles';
  s.textContent = `
    .kl-ph-bg { position:fixed; inset:0; z-index:10050; background:radial-gradient(circle at 50% 35%, #2e1b6e 0%, #101638 62%, #060918 100%); display:flex; align-items:center; justify-content:center; padding:10px; box-sizing:border-box; }
    .kl-ph-card { width:min(96vw, 820px); max-height:94dvh; overflow-y:auto; background:linear-gradient(155deg,#253573,#141d42); border:3px solid #090d1f; border-radius:22px; padding:12px 16px; color:#fff; display:flex; flex-direction:row; align-items:center; gap:18px; box-shadow:0 8px 0 #0c1024; box-sizing:border-box; }
    .kl-ph-stage { flex:1 1 0%; min-width:210px; display:flex; align-items:center; justify-content:center; perspective:960px; touch-action:none; }
    .kl-ph-acrylic { position:relative; padding:14px; border-radius:18px; background:linear-gradient(145deg,rgba(255,255,255,.28),rgba(186,230,253,.10) 45%,rgba(255,255,255,.18)); border:2.5px solid rgba(255,255,255,.52); box-shadow:0 16px 34px rgba(0,0,0,.62), inset 0 1px 0 rgba(255,255,255,.8); transform-style:preserve-3d; transition:transform 100ms ease-out; }
    .kl-ph-acrylic.post { padding:8px; border-radius:14px; }
    .kl-ph-scr { position:absolute; width:11px; height:11px; border-radius:50%; background:radial-gradient(circle at 32% 30%,#f8fafc,#94a3b8 60%,#334155); border:1.5px solid #1e293b; z-index:4; pointer-events:none; }
    .kl-ph-scr.tl{top:5px;left:5px} .kl-ph-scr.tr{top:5px;right:5px} .kl-ph-scr.bl{bottom:5px;left:5px} .kl-ph-scr.br{bottom:5px;right:5px}
    .kl-ph-cvwrap { position:relative; border-radius:11px; overflow:hidden; background:#0c1024; border:2px solid #090d1f; }
    .kl-ph-cvwrap canvas { display:block; max-height:min(66vh, 278px); width:auto; max-width:100%; }
    .kl-ph-cvwrap.post canvas { max-height:min(54vh, 220px); width:100%; height:auto; }
    .kl-ph-foil { position:absolute; inset:0; pointer-events:none; mix-blend-mode:screen; opacity:.45; background:linear-gradient(120deg, transparent 15%, rgba(255,255,255,.58) 45%, rgba(92,225,255,.45) 56%, transparent 82%); background-size:240% 240%; animation:klPhSheen 3s linear infinite; }
    @keyframes klPhSheen { 0%{background-position:200% 0} 100%{background-position:-200% 100%} }
    .kl-ph-ctrl { flex:1.15 1 0%; min-width:230px; display:flex; flex-direction:column; gap:7px; }
    .kl-ph-row { display:flex; flex-wrap:wrap; gap:5px; }
    .kl-ph-pill { appearance:none; border:2px solid #090d1f; background:#192452; color:#e6eeff; border-radius:9px; padding:5px 9px; font-family:var(--sc-font,system-ui); font-size:0.72rem; font-weight:800; cursor:pointer; }
    .kl-ph-pill.active { background:linear-gradient(180deg,#ffe84d,#e88d12); color:#1b1002; }
    .kl-ph-btn { appearance:none; border:2.5px solid #090d1f; border-radius:11px; padding:8px 12px; font-family:var(--sc-font,system-ui); font-size:0.78rem; font-weight:800; cursor:pointer; background:linear-gradient(180deg,#ffe84d,#e88d12); color:#1b1002; box-shadow:0 3.5px 0 #874104; }
    .kl-ph-btn.sec { background:linear-gradient(180deg,#3b66d4,#1d3b91); color:#fff; box-shadow:0 3.5px 0 #0e1326; }
    .kl-ph-btn.green { background:linear-gradient(180deg,#5ef27c,#16a335); color:#052e16; box-shadow:0 3.5px 0 #052e16; }
    @media (max-width: 580px) { .kl-ph-card { flex-direction:column; } }
    @media (max-height: 410px) { .kl-ph-cvwrap canvas { max-height:232px; } }
  `;
  document.head.appendChild(s);
}

export function openPhotoBoothModal({ captureFn, triggerPoseFn = null, onSaved = null, initialMode = 'card' } = {}) {
  ensurePhotoStyles();
  const pet = loadPetState();
  let mode = initialMode === 'postcard' ? 'postcard' : 'card';
  let themeIdx = 0; let moveIdx = 0; let stickerIdx = 0; let snapImg = null;

  const overlay = document.createElement('div');
  overlay.className = 'kl-ph-bg';
  document.body.appendChild(overlay);

  function render() {
    const isCard = mode === 'card';
    overlay.innerHTML = `
      <div class="kl-ph-card" role="dialog" aria-modal="true" aria-label="Kreator Karty GX i Fotobudka">
        <div class="kl-ph-stage" id="kl-ph-stage">
          <div class="kl-ph-acrylic ${isCard ? '' : 'post'}" id="kl-ph-acr">
            ${isCard ? '<span class="kl-ph-scr tl"></span><span class="kl-ph-scr tr"></span><span class="kl-ph-scr bl"></span><span class="kl-ph-scr br"></span>' : ''}
            <div class="kl-ph-cvwrap ${isCard ? '' : 'post'}">
              <canvas id="kl-ph-cv" width="${isCard ? 630 : 960}" height="${isCard ? 880 : 540}"></canvas>
              ${isCard ? '<div class="kl-ph-foil"></div>' : ''}
            </div>
          </div>
        </div>
        <div class="kl-ph-ctrl">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
            <div class="kl-ph-row">
              <button type="button" class="kl-ph-pill ${isCard ? 'active' : ''}" id="kl-ph-mcard">KARTA GX</button>
              <button type="button" class="kl-ph-pill ${!isCard ? 'active' : ''}" id="kl-ph-mpost">POCZTÓWKA</button>
            </div>
            <button type="button" class="kl-ph-pill" id="kl-ph-close">✕</button>
          </div>
          <div style="font-size:0.72rem;color:#b8c9ed;font-weight:800;">Styl folii:</div>
          <div class="kl-ph-row" id="kl-ph-themes">
            ${GX_THEMES.map((t, i) => `<button type="button" class="kl-ph-pill ${i === themeIdx ? 'active' : ''}" data-ti="${i}">${t.name}</button>`).join('')}
          </div>
          ${isCard
            ? `<div style="font-size:0.72rem;color:#b8c9ed;font-weight:800;">Super Atak GX:</div>
               <div class="kl-ph-row" id="kl-ph-moves">
                 ${GX_MOVES.map((m, i) => `<button type="button" class="kl-ph-pill ${i === moveIdx ? 'active' : ''}" data-mi="${i}">${m.name}</button>`).join('')}
               </div>`
            : `<div style="font-size:0.72rem;color:#b8c9ed;font-weight:800;">Naklejki:</div>
               <div class="kl-ph-row" id="kl-ph-stickers">
                 ${STICKER_SETS.map((s, i) => `<button type="button" class="kl-ph-pill ${i === stickerIdx ? 'active' : ''}" data-si="${i}">${s.name}</button>`).join('')}
               </div>`}
          <div class="kl-ph-row" style="margin-top:4px;">
            <button type="button" class="kl-ph-btn sec" id="kl-ph-retake" style="flex:1;">🔄 Nowa poza</button>
            ${isCard ? '<button type="button" class="kl-ph-btn green" id="kl-ph-pin" style="flex:1.2;">📌 Przypnij w Profilu</button>' : ''}
            <button type="button" class="kl-ph-btn" id="kl-ph-save" style="flex:1;">💾 Zapisz PNG</button>
          </div>
        </div>
      </div>`;

    const cv = overlay.querySelector('#kl-ph-cv');
    const redraw = () => {
      if (isCard) composeGxCard(cv, snapImg, { theme: GX_THEMES[themeIdx], move: GX_MOVES[moveIdx], pet });
      else composePostcard(cv, snapImg, { theme: GX_THEMES[themeIdx], stickers: STICKER_SETS[stickerIdx], pet });
    };
    redraw();

    // Delikatny obrót 3D gablotki pod palcem
    const stage = overlay.querySelector('#kl-ph-stage');
    const acr = overlay.querySelector('#kl-ph-acr');
    if (stage && acr && isCard) {
      const tilt = (cx, cy) => {
        const r = acr.getBoundingClientRect();
        const px = Math.max(0, Math.min(1, (cx - r.left) / Math.max(1, r.width)));
        const py = Math.max(0, Math.min(1, (cy - r.top) / Math.max(1, r.height)));
        acr.style.transform = `rotateX(${((0.5 - py) * 24).toFixed(1)}deg) rotateY(${((px - 0.5) * 28).toFixed(1)}deg) scale(1.03)`;
      };
      const untilt = () => { acr.style.transform = ''; };
      stage.addEventListener('pointermove', (e) => tilt(e.clientX, e.clientY));
      stage.addEventListener('pointerdown', (e) => tilt(e.clientX, e.clientY));
      stage.addEventListener('pointerup', untilt);
      stage.addEventListener('pointerleave', untilt);
    }

    overlay.querySelector('#kl-ph-mcard')?.addEventListener('click', () => { hapticTap(); mode = 'card'; render(); });
    overlay.querySelector('#kl-ph-mpost')?.addEventListener('click', () => { hapticTap(); mode = 'postcard'; render(); });
    overlay.querySelector('#kl-ph-close')?.addEventListener('click', () => { hapticTap(); overlay.remove(); });
    overlay.querySelectorAll('[data-ti]').forEach((b) => b.addEventListener('click', () => { hapticTap(); themeIdx = Number(b.dataset.ti); render(); }));
    overlay.querySelectorAll('[data-mi]').forEach((b) => b.addEventListener('click', () => { hapticTap(); moveIdx = Number(b.dataset.mi); render(); }));
    overlay.querySelectorAll('[data-si]').forEach((b) => b.addEventListener('click', () => { hapticTap(); stickerIdx = Number(b.dataset.si); render(); }));

    overlay.querySelector('#kl-ph-retake')?.addEventListener('click', () => {
      hapticTap(); triggerPoseFn?.();
      window.setTimeout(() => {
        const dataUrl = typeof captureFn === 'function' ? captureFn() : null;
        if (!dataUrl) return;
        const img = new Image();
        img.onload = () => { snapImg = img; redraw(); };
        img.src = dataUrl;
      }, 260);
    });

    overlay.querySelector('#kl-ph-pin')?.addEventListener('click', () => {
      hapticChest();
      const saved = saveCompactGxCard(cv);
      if (saved) {
        showFloatingBanner('Przypięto Twoją Kartę GX w Profilu!', { icon: '👑' });
        onSaved?.();
      } else {
        showFloatingBanner('Nie udało się zapisać karty.', { icon: '⚠️' });
      }
    });

    overlay.querySelector('#kl-ph-save')?.addEventListener('click', () => {
      hapticChest();
      try {
        const { helperMeta } = getActiveHeroAndHelper(pet);
        const slug = (helperMeta?.id || 'piorun').toLowerCase();
        const a = document.createElement('a');
        a.download = isCard ? `karta-lena-${slug}-gx.png` : `pocztowka-lena-${slug}.png`;
        a.href = cv.toDataURL('image/png');
        document.body.appendChild(a); a.click(); a.remove();
        showFloatingBanner(isCard ? 'Zapisano Kartę GX na urządzeniu!' : 'Zapisano pocztówkę na urządzeniu!', { icon: '📸' });
      } catch { showFloatingBanner('Nie udało się zapisać pliku PNG.', { icon: '⚠️' }); }
    });
  }

  const initSnap = typeof captureFn === 'function' ? captureFn() : null;
  if (initSnap) {
    const img = new Image();
    img.onload = () => { snapImg = img; render(); };
    img.onerror = () => render();
    img.src = initSnap;
  } else {
    render();
  }
}