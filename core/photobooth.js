/**
 * Królestwo Leny v9.0 — 3D Fotobudka Królestwa 📸 (Ramki, Naklejki, Pozy 3D & Zapis HD PNG offline!)
 * Krok 3 | 100% prywatne, lokalne przetwarzanie na telefonie (ZERO wysyłania zdjęć w sieć)
 */

import { loadPetState } from './storage.js';
import { hapticTap, hapticChest } from './haptics.js';
import { showFloatingBanner } from './ui_juice.js';

const PHOTO_FRAMES = Object.freeze([
  { id: 'royal',   name: '👑 Złota',     c1: '#ffe047', c2: '#d97706', tagBg: '#1b1002', tagTxt: '#ffe45e' },
  { id: 'sakura',  name: '🌸 Sakura',    c1: '#ff85bc', c2: '#9333ea', tagBg: '#3b0764', tagTxt: '#ffd4eb' },
  { id: 'cosmic',  name: '🚀 Kosmos',    c1: '#54d4ff', c2: '#2563eb', tagBg: '#0f172a', tagTxt: '#93e5ff' },
  { id: 'rainbow', name: '🌈 Tęcza',     c1: '#4ade80', c2: '#f43f5e', tagBg: '#141b3d', tagTxt: '#ffffff' }
]);

const STICKER_SETS = Object.freeze([
  { id: 'stars',   name: '⭐ Gwiazdki',  items: ['⭐', '✨', '🌟', '💎'] },
  { id: 'hearts',  name: '💖 Serduszka', items: ['💖', '💕', '🌸', '🎀'] },
  { id: 'nature',  name: '🦋 Bajka',     items: ['🦋', '🌈', '🌷', '🐾'] },
  { id: 'trophy',  name: '🏆 Mistrz',    items: ['🏆', '👑', '⚡', '🔥'] }
]);

function ensurePhotoStyles() {
  if (document.getElementById('kl-ph-styles')) return;
  const s = document.createElement('style'); s.id = 'kl-ph-styles';
  s.textContent = `
    .kl-ph-bg { position:fixed; inset:0; z-index:10045; background:rgba(8,12,32,.94); backdrop-filter:blur(8px); display:flex; align-items:center; justify-content:center; padding:12px; box-sizing:border-box; }
    .kl-ph-card { width:min(96vw, 760px); max-height:92dvh; overflow-y:auto; background:linear-gradient(155deg,#253573,#141d42); border:3px solid #12172c; border-radius:22px; padding:14px 16px; color:#fff; display:flex; flex-direction:row; align-items:center; gap:16px; box-shadow:0 8px 0 #0c1024; box-sizing:border-box; }
    .kl-ph-prev { flex:1.25 1 0%; min-width:240px; border-radius:16px; overflow:hidden; border:3px solid #ffe047; background:#0c1024; }
    .kl-ph-prev canvas { display:block; width:100%; height:auto; aspect-ratio:16 / 9; }
    .kl-ph-ctrl { flex:1 1 0%; min-width:210px; display:flex; flex-direction:column; gap:8px; }
    .kl-ph-row { display:flex; flex-wrap:wrap; gap:5px; }
    .kl-ph-pill { appearance:none; border:2px solid #12172c; background:#192452; color:#e6eeff; border-radius:9px; padding:5px 9px; font-size:0.74rem; font-weight:900; cursor:pointer; }
    .kl-ph-pill.active { background:linear-gradient(180deg,#ffe047,#e89012); color:#1b1002; }
    .kl-ph-btn { appearance:none; border:2.5px solid #12172c; border-radius:12px; padding:9px 14px; font-size:0.86rem; font-weight:900; cursor:pointer; background:linear-gradient(180deg,#ffe047,#e89012); color:#1b1002; box-shadow:0 4px 0 #874104; }
    .kl-ph-btn.sec { background:linear-gradient(180deg,#3b519e,#22316b); color:#fff; box-shadow:0 4px 0 #0e1326; }
    @media (max-width: 540px) { .kl-ph-card { flex-direction:column; } }
  `;
  document.head.appendChild(s);
}

function composePostcard(canvas, img, { frame, stickers, pet }) {
  const ctx = canvas.getContext('2d'); if (!ctx) return;
  const W = canvas.width; const H = canvas.height;
  ctx.fillStyle = '#141740'; ctx.fillRect(0, 0, W, H);

  if (img) {
    const scale = Math.max((W - 36) / img.width, (H - 36) / img.height);
    const dw = img.width * scale; const dh = img.height * scale;
    ctx.drawImage(img, (W - dw) * 0.5, (H - dh) * 0.5, dw, dh);
  }

  // Ozdobna ramka Królestwa
  const grd = ctx.createLinearGradient(0, 0, W, H);
  grd.addColorStop(0, frame.c1); grd.addColorStop(1, frame.c2);
  ctx.lineWidth = 24; ctx.strokeStyle = grd; ctx.strokeRect(12, 12, W - 24, H - 24);
  ctx.lineWidth = 5; ctx.strokeStyle = '#0e1224'; ctx.strokeRect(24, 24, W - 48, H - 48);

  // Dolna plakietka z podpisem Leny i Mruczka
  const tagW = 500; const tagH = 54; const tx = (W - tagW) * 0.5; const ty = H - 76;
  ctx.fillStyle = frame.tagBg; ctx.beginPath(); ctx.roundRect(tx, ty, tagW, tagH, 16); ctx.fill();
  ctx.lineWidth = 4; ctx.strokeStyle = frame.c1; ctx.stroke();
  ctx.fillStyle = frame.tagTxt; ctx.font = '900 24px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(`🐾 LENA & ${(pet?.petName || 'MRUCZEK').toUpperCase()} • POZ. ${pet?.level || 1} 👑`, W * 0.5, ty + tagH * 0.5 + 1);

  // Naklejki w 4 narożnikach
  const st = stickers.items;
  ctx.font = '50px system-ui, sans-serif';
  [[66, 72], [W - 66, 72], [66, H - 68], [W - 66, H - 68]].forEach(([x, y], i) => ctx.fillText(st[i % st.length], x, y));
}

export function openPhotoBoothModal({ captureFn, triggerPoseFn = null } = {}) {
  ensurePhotoStyles();
  const pet = loadPetState();
  let frameIdx = 0; let stickerIdx = 0; let snapImg = null;

  const overlay = document.createElement('div');
  overlay.className = 'kl-ph-bg';
  overlay.innerHTML = `
    <div class="kl-ph-card" role="dialog" aria-modal="true" aria-label="3D Fotobudka Królestwa">
      <div class="kl-ph-prev"><canvas id="kl-ph-cv" width="960" height="540"></canvas></div>
      <div class="kl-ph-ctrl">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <strong style="font-size:1.05rem;color:#ffe680;">📸 3D Fotobudka</strong>
          <button type="button" class="kl-ph-pill" id="kl-ph-close">✕</button>
        </div>
        <div style="font-size:0.74rem;color:#b8c9ed;font-weight:800;">Ramka:</div>
        <div class="kl-ph-row" id="kl-ph-frames"></div>
        <div style="font-size:0.74rem;color:#b8c9ed;font-weight:800;">Naklejki:</div>
        <div class="kl-ph-row" id="kl-ph-stickers"></div>
        <div class="kl-ph-row" style="margin-top:4px;">
          <button type="button" class="kl-ph-btn sec" id="kl-ph-retake" style="flex:1;">🔄 Nowa poza</button>
          <button type="button" class="kl-ph-btn" id="kl-ph-save" style="flex:1.4;">💾 Zapisz PNG</button>
        </div>
      </div>
    </div>`;
  document.body.appendChild(overlay);

  const cv = overlay.querySelector('#kl-ph-cv');
  const redraw = () => composePostcard(cv, snapImg, { frame: PHOTO_FRAMES[frameIdx], stickers: STICKER_SETS[stickerIdx], pet });

  const takePhoto = () => {
    const dataUrl = typeof captureFn === 'function' ? captureFn() : null;
    if (!dataUrl) { redraw(); return; }
    const img = new Image();
    img.onload = () => { snapImg = img; redraw(); };
    img.src = dataUrl;
  };

  function renderPills() {
    const fHost = overlay.querySelector('#kl-ph-frames');
    const sHost = overlay.querySelector('#kl-ph-stickers');
    fHost.innerHTML = PHOTO_FRAMES.map((f, i) => `<button type="button" class="kl-ph-pill ${i === frameIdx ? 'active' : ''}" data-fi="${i}">${f.name}</button>`).join('');
    sHost.innerHTML = STICKER_SETS.map((s, i) => `<button type="button" class="kl-ph-pill ${i === stickerIdx ? 'active' : ''}" data-si="${i}">${s.name}</button>`).join('');
    fHost.querySelectorAll('[data-fi]').forEach((b) => b.addEventListener('click', () => { hapticTap(); frameIdx = Number(b.dataset.fi); renderPills(); redraw(); }));
    sHost.querySelectorAll('[data-si]').forEach((b) => b.addEventListener('click', () => { hapticTap(); stickerIdx = Number(b.dataset.si); renderPills(); redraw(); }));
  }

  overlay.querySelector('#kl-ph-close')?.addEventListener('click', () => { hapticTap(); overlay.remove(); });
  overlay.querySelector('#kl-ph-retake')?.addEventListener('click', () => {
    hapticTap(); triggerPoseFn?.();
    window.setTimeout(takePhoto, 260);
  });
  overlay.querySelector('#kl-ph-save')?.addEventListener('click', () => {
    hapticChest();
    try {
      const a = document.createElement('a');
      a.download = `krolestwo-leny-${(pet.petName || 'mruczek').toLowerCase()}.png`;
      a.href = cv.toDataURL('image/png');
      document.body.appendChild(a); a.click(); a.remove();
      showFloatingBanner('Zapisano pocztówkę 3D na urządzeniu!', { icon: '📸' });
    } catch { showFloatingBanner('Nie udało się zapisać pliku PNG.', { icon: '⚠️' }); }
  });

  renderPills();
  takePhoto();
}
