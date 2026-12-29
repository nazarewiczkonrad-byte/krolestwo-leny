/**
 * Królestwo Leny v9.0 — Personalizowana Karta Bohaterki (Battle Card: Avatar, Ramka, Tytuł & Tarcza Serii)
 * Krok 4 | Avatary odblokowywane z 24 Kart Kolekcjonerskich + poziomy edytor w stylu Brawl Stars
 */

import { loadPetState, savePetState, getTotalStars, buyStreakFreeze } from './storage.js';
import { COLLECTIBLE_CARDS } from './drops.js';
import { isCloudConfigured, syncPetState } from './cloud.js';
import { hapticTap, hapticChest, hapticCloset } from './haptics.js';
import { showFloatingBanner, popElement } from './ui_juice.js';

const BASE_AVATARS = Object.freeze(['🐾', '🐱', '⭐', '🌈']);

export const CARD_FRAMES = Object.freeze([
  { id: 'frame_blue',    name: 'Błękit',    bg: 'linear-gradient(155deg,#25408f,#142152)', bd: '#54d4ff', reqTxt: 'Startowa',       check: () => true },
  { id: 'frame_gold',    name: 'Złoto',     bg: 'linear-gradient(155deg,#664714,#1f234d)', bd: '#ffe047', reqTxt: 'Startowa',       check: () => true },
  { id: 'frame_sakura',  name: 'Sakura',    bg: 'linear-gradient(155deg,#7a2661,#1f1c4d)', bd: '#ff85bc', reqTxt: 'Poz. 4+',        check: (p) => (p.level || 1) >= 4 },
  { id: 'frame_emerald', name: 'Szmaragd',  bg: 'linear-gradient(155deg,#155e43,#132245)', bd: '#5ef09b', reqTxt: '15⭐ lub 5d',    check: (p, st) => st >= 15 || (p.streakDays || 0) >= 5 },
  { id: 'frame_cosmic',  name: 'Kosmos',    bg: 'linear-gradient(155deg,#4c1d95,#0f172a)', bd: '#c084fc', reqTxt: 'Poz. 10 / 5 Kart',check: (p) => (p.level || 1) >= 10 || (p.cardsOwned?.length || 0) >= 5 },
  { id: 'frame_holo',    name: '✨ HOLO',   bg: 'linear-gradient(135deg,#993cb0,#296bb8,#ebaa28)', bd: '#ffe454', holo: true, reqTxt: 'Karta HOLO / Poz.20', check: (p) => (p.level || 1) >= 20 || COLLECTIBLE_CARDS.some((c) => c.holo && (p.cardsOwned || []).includes(c.id)) }
]);

export const CARD_TITLES = Object.freeze([
  { id: 'Odkrywczyni',          reqTxt: 'Startowy',       check: () => true },
  { id: 'Przyjaciółka Mruczka', reqTxt: 'Poz. 3+',        check: (p) => (p.level || 1) >= 3 },
  { id: 'Łowczyni Gwiazd',      reqTxt: '15⭐+',          check: (_p, st) => st >= 15 },
  { id: 'Mistrzyni Piłki',      reqTxt: 'Seria piłki 5+', check: (p) => (p.bestBallStreak || 0) >= 5 },
  { id: 'Pogromczyni Rodzica',  reqTxt: 'Wygrana 1v1',    check: (p) => (p.familyCup?.lenaWins || 0) >= 1 },
  { id: 'Alchemiczka',          reqTxt: '1 rozkwit 🌸',   check: (p) => (p.gardenPlant?.blooms?.length || 0) >= 1 },
  { id: 'Kolekcjonerka Kart',   reqTxt: '5+ Kart',        check: (p) => (p.cardsOwned?.length || 0) >= 5 },
  { id: 'Królowa HOLO',         reqTxt: 'Karta HOLO ✨',  check: (p) => COLLECTIBLE_CARDS.some((c) => c.holo && (p.cardsOwned || []).includes(c.id)) },
  { id: 'Mistrzyni Fuzji',      reqTxt: 'Poz. 15+',       check: (p) => (p.level || 1) >= 15 }
]);

function escapeHtml(s) { return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }

export function getActivePlayerCard(pet = loadPetState()) {
  const pc = pet?.playerCard || {};
  const frameObj = CARD_FRAMES.find((f) => f.id === pc.frame) || CARD_FRAMES[1];
  return {
    avatar: pc.avatar || '🐾',
    frameObj,
    title: pc.title || 'Odkrywczyni',
    level: pet?.level || 1,
    totalStars: getTotalStars(pet),
    streakDays: pet?.streakDays || 0,
    freezes: pet?.streakFreezes || 0,
    petName: pet?.petName || 'Mruczek'
  };
}

function ensurePlayerCardStyles() {
  if (document.getElementById('kl-pcard-styles')) return;
  const s = document.createElement('style'); s.id = 'kl-pcard-styles';
  s.textContent = `
    .kl-bcard { position:relative; overflow:hidden; border-radius:16px; border:3px solid #ffe047; padding:10px 12px; display:flex; align-items:center; gap:10px; box-shadow:0 5px 0 #0d1226; color:#fff; text-align:left; }
    .kl-bcard.holo::after { content:''; position:absolute; inset:0; background:linear-gradient(115deg,transparent 25%,rgba(255,255,255,.32) 50%,transparent 75%); background-size:220% 100%; animation:klPcHolo 2.6s linear infinite; pointer-events:none; }
    @keyframes klPcHolo { 0% { background-position:200% 0; } 100% { background-position:-200% 0; } }
    .kl-bcard-av { width:52px; height:52px; border-radius:13px; background:rgba(12,17,40,.85); border:2.5px solid #0e1224; display:flex; align-items:center; justify-content:center; font-size:2rem; flex-shrink:0; box-shadow:0 3px 0 #0e1224; }
    .kl-bcard-meta { min-width:0; flex:1; }
    .kl-bcard-name { font-size:1rem; font-weight:900; letter-spacing:0.4px; color:#fff; text-shadow:0 2px 0 #0e1224; }
    .kl-bcard-title { font-size:0.74rem; font-weight:900; color:#ffe680; margin-top:1px; }
    .kl-bcard-stats { font-size:0.7rem; font-weight:800; color:#dbe7ff; margin-top:3px; display:flex; gap:8px; flex-wrap:wrap; }
    .kl-pce-bg { position:fixed; inset:0; z-index:10045; background:rgba(8,12,32,.93); backdrop-filter:blur(8px); display:flex; align-items:center; justify-content:center; padding:12px; box-sizing:border-box; }
    .kl-pce-modal { width:min(96vw, 760px); max-height:92dvh; overflow-y:auto; background:linear-gradient(155deg,#253573,#141d42); border:3px solid #12172c; border-radius:22px; padding:14px 16px; color:#fff; display:flex; flex-direction:row; gap:16px; box-shadow:0 8px 0 #0c1024; box-sizing:border-box; }
    .kl-pce-left { flex:0.95 1 0%; min-width:225px; display:flex; flex-direction:column; gap:10px; justify-content:center; }
    .kl-pce-right { flex:1.25 1 0%; min-width:240px; display:flex; flex-direction:column; gap:8px; max-height:76dvh; }
    .kl-pce-tabs { display:flex; gap:6px; flex-wrap:wrap; }
    .kl-pce-tab { appearance:none; border:2px solid #12172c; background:#192452; color:#e4ecff; border-radius:10px; padding:6px 11px; font-size:0.78rem; font-weight:900; cursor:pointer; }
    .kl-pce-tab.active { background:linear-gradient(180deg,#ffe047,#e89012); color:#1b1002; }
    .kl-pce-grid { flex:1; overflow-y:auto; display:grid; grid-template-columns:repeat(auto-fill,minmax(88px,1fr)); gap:7px; align-content:start; padding-right:2px; }
    .kl-pce-opt { appearance:none; background:#121b3d; border:2px solid #2a3970; border-radius:12px; padding:8px 5px; color:#fff; display:flex; flex-direction:column; align-items:center; gap:2px; cursor:pointer; text-align:center; }
    .kl-pce-opt.active { border-color:#4ade80; background:#174738; box-shadow:0 0 10px rgba(74,222,128,.4); }
    .kl-pce-opt:disabled { opacity:.42; cursor:not-allowed; }
    .kl-pce-freeze { background:#111938; border:2px solid #54d4ff; border-radius:14px; padding:9px 11px; display:flex; align-items:center; justify-content:space-between; gap:8px; }
    .kl-pce-btn { appearance:none; border:2px solid #12172c; border-radius:10px; padding:6px 11px; font-size:0.78rem; font-weight:900; cursor:pointer; background:linear-gradient(180deg,#ffe047,#e89012); color:#1b1002; box-shadow:0 3px 0 #874104; }
    .kl-pce-btn:disabled { opacity:.45; cursor:not-allowed; }
    @media (max-width: 560px) { .kl-pce-modal { flex-direction:column; } }
  `;
  document.head.appendChild(s);
}

export function buildPlayerCardHtml(pet = loadPetState(), { compact = false } = {}) {
  ensurePlayerCardStyles();
  const c = getActivePlayerCard(pet);
  return `
    <div class="kl-bcard ${c.frameObj.holo ? 'holo' : ''}" style="background:${c.frameObj.bg};border-color:${c.frameObj.bd};${compact ? 'padding:7px 10px;' : ''}">
      <div class="kl-bcard-av" style="${compact ? 'width:40px;height:40px;font-size:1.5rem;' : ''}">${escapeHtml(c.avatar)}</div>
      <div class="kl-bcard-meta">
        <div class="kl-bcard-name">LENA &bull; ${escapeHtml(c.petName)}</div>
        <div class="kl-bcard-title">🏷️ ${escapeHtml(c.title)}</div>
        <div class="kl-bcard-stats"><span>⭐ Poz. ${c.level}</span><span>🏆 ${c.totalStars}</span><span>🔥 ${c.streakDays}d</span><span>❄️ ×${c.freezes}</span></div>
      </div>
    </div>`;
}

export function openPlayerCardEditor({ onSaved = null } = {}) {
  ensurePlayerCardStyles();
  let sub = 'avatar';
  const overlay = document.createElement('div');
  overlay.className = 'kl-pce-bg';
  document.body.appendChild(overlay);
  const close = () => { overlay.remove(); onSaved?.(); };

  function render() {
    const pet = loadPetState();
    const totalStars = getTotalStars(pet);
    const pc = pet.playerCard || {};
    const unlockedAvatars = [...BASE_AVATARS, ...COLLECTIBLE_CARDS.filter((c) => (pet.cardsOwned || []).includes(c.id)).map((c) => c.ico)];
    const uniqueAv = [...new Set(unlockedAvatars)];

    let gridHtml = '';
    if (sub === 'avatar') {
      gridHtml = uniqueAv.map((ico) => `<button type="button" class="kl-pce-opt ${pc.avatar === ico ? 'active' : ''}" data-set-av="${ico}"><span style="font-size:1.8rem;">${ico}</span><span style="font-size:0.64rem;color:#c7d8f7;">${pc.avatar === ico ? '✓ Aktywny' : 'Wybierz'}</span></button>`).join('')
        + (uniqueAv.length < 10 ? `<div class="kl-pce-opt" style="opacity:.6;cursor:default;"><span style="font-size:1.4rem;">🃏</span><span style="font-size:0.62rem;color:#ffe680;">Odkryj więcej Kart w Dropach!</span></div>` : '');
    } else if (sub === 'frame') {
      gridHtml = CARD_FRAMES.map((f) => {
        const ok = f.check(pet, totalStars) || (pc.unlockedFrames || []).includes(f.id);
        return `<button type="button" class="kl-pce-opt ${pc.frame === f.id ? 'active' : ''}" data-set-fr="${f.id}" ${ok ? '' : 'disabled'} style="border-color:${ok ? f.bd : '#2a3970'};"><span style="width:28px;height:18px;border-radius:6px;background:${f.bg};border:2px solid ${f.bd};"></span><strong style="font-size:0.72rem;">${f.name}</strong><span style="font-size:0.6rem;color:#c5d6f5;">${ok ? (pc.frame === f.id ? '✓ Wybrana' : 'Załóż') : `🔒 ${f.reqTxt}`}</span></button>`;
      }).join('');
    } else {
      gridHtml = CARD_TITLES.map((t) => {
        const ok = t.check(pet, totalStars) || (pc.unlockedTitles || []).includes(t.id);
        return `<button type="button" class="kl-pce-opt ${pc.title === t.id ? 'active' : ''}" data-set-ti="${escapeHtml(t.id)}" ${ok ? '' : 'disabled'} style="grid-column:span 2;"><strong style="font-size:0.76rem;color:#ffe680;">${escapeHtml(t.id)}</strong><span style="font-size:0.62rem;color:#c5d6f5;">${ok ? (pc.title === t.id ? '✓ Aktywny' : 'Wybierz') : `🔒 ${t.reqTxt}`}</span></button>`;
      }).join('');
    }

    overlay.innerHTML = `
      <div class="kl-pce-modal" role="dialog" aria-modal="true" aria-label="Karta Bohaterki">
        <div class="kl-pce-left">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <strong style="font-size:1.05rem;color:#ffe680;">🪪 Karta Bohaterki</strong>
            <span style="font-size:0.8rem;font-weight:900;color:#ffe680;">💎 ${pet.emeralds}</span>
          </div>
          <div id="kl-pce-preview">${buildPlayerCardHtml(pet)}</div>
          <div class="kl-pce-freeze">
            <div><strong style="font-size:0.8rem;color:#93e5ff;">❄️ Tarcza Serii: ×${pet.streakFreezes || 0}/3</strong><div style="font-size:0.66rem;color:#b8c9ed;">Ratuje serię dni przy chorobie lub wyjeździe!</div></div>
            <button type="button" class="kl-pce-btn" id="kl-buy-freeze" ${(pet.streakFreezes >= 3 || pet.emeralds < 180) ? 'disabled' : ''}>❄️ +1 (💎180)</button>
          </div>
          <button type="button" class="kl-pce-btn" id="kl-pce-done" style="padding:9px;">✓ Gotowe!</button>
        </div>
        <div class="kl-pce-right">
          <div class="kl-pce-tabs">
            <button type="button" class="kl-pce-tab ${sub === 'avatar' ? 'active' : ''}" data-psub="avatar">😀 Avatar</button>
            <button type="button" class="kl-pce-tab ${sub === 'frame' ? 'active' : ''}" data-psub="frame">🖼️ Ramka</button>
            <button type="button" class="kl-pce-tab ${sub === 'title' ? 'active' : ''}" data-psub="title">🏷️ Tytuł</button>
          </div>
          <div class="kl-pce-grid">${gridHtml}</div>
        </div>
      </div>`;

    overlay.querySelector('#kl-pce-done')?.addEventListener('click', () => { hapticTap(); close(); });
    overlay.querySelectorAll('[data-psub]').forEach((b) => b.addEventListener('click', () => { hapticTap(); sub = b.dataset.psub; render(); }));
    overlay.querySelector('#kl-buy-freeze')?.addEventListener('click', () => {
      const res = buyStreakFreeze(180); if (!res.ok) return;
      hapticChest(); if (isCloudConfigured()) syncPetState().catch(() => {});
      showFloatingBanner('Kupiono ❄️ Tarczę Serii!', { icon: '❄️' }); render();
    });
    const savePc = (patch) => {
      const p = loadPetState(); p.playerCard = { ...(p.playerCard || {}), ...patch };
      savePetState(p, true); if (isCloudConfigured()) syncPetState().catch(() => {});
      hapticCloset(); render(); popElement(overlay.querySelector('#kl-pce-preview'));
    };
    overlay.querySelectorAll('[data-set-av]').forEach((b) => b.addEventListener('click', () => savePc({ avatar: b.dataset.setAv })));
    overlay.querySelectorAll('[data-set-fr]').forEach((b) => b.addEventListener('click', () => savePc({ frame: b.dataset.setFr })));
    overlay.querySelectorAll('[data-set-ti]').forEach((b) => b.addEventListener('click', () => savePc({ title: b.dataset.setTi })));
  }
  render();
}
