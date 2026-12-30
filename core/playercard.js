/**
 * Królestwo Leny v14.0 — Karta Gracza 1:1 jak „kondzior” (Brawl Stars 2026)
 * Łączne 🏆 Pucharki • Przypięta Karta Pokémon 3D • Prestiż • Avatar / Ramka / Tytuł • Tarcza Serii
 */

import { loadPetState, savePetState, getTotalStars, buyStreakFreeze } from './storage.js';
import { getTotalTrophies } from './petstate.js';
import { getPokemonCardById, getCardCollectionStats, getPokemonRarityMeta } from './pokemon_cards.js';
import { COLLECTIBLE_CARDS } from './drops.js';
import { isCloudConfigured, syncPetState } from './cloud.js';
import { hapticTap, hapticChest, hapticCloset } from './haptics.js';
import { showFloatingBanner, popElement } from './ui_juice.js';

const BASE_AVATARS = Object.freeze(['🐾', '👧', '🐶', '⭐', '🌈']);

export const CARD_FRAMES = Object.freeze([
  { id: 'frame_blue',    name: 'Błękit',    bg: 'linear-gradient(155deg,#25408f,#142152)', bd: '#54d4ff', reqTxt: 'Startowa',           check: () => true },
  { id: 'frame_gold',    name: 'Złoto',     bg: 'linear-gradient(155deg,#664714,#1f234d)', bd: '#ffe047', reqTxt: 'Startowa',           check: () => true },
  { id: 'frame_sakura',  name: 'Sakura',    bg: 'linear-gradient(155deg,#7a2661,#1f1c4d)', bd: '#ff85bc', reqTxt: 'Poz. 4+',            check: (p) => (p.level || 1) >= 4 },
  { id: 'frame_emerald', name: 'Szmaragd',  bg: 'linear-gradient(155deg,#155e43,#132245)', bd: '#5ef09b', reqTxt: '300 🏆 lub 5d',      check: (p) => getTotalTrophies(p) >= 300 || (p.streakDays || 0) >= 5 },
  { id: 'frame_cosmic',  name: 'Kosmos',    bg: 'linear-gradient(155deg,#4c1d95,#0f172a)', bd: '#c084fc', reqTxt: '1000 🏆 / 10 Kart',  check: (p) => getTotalTrophies(p) >= 1000 || Object.keys(p.pokemonCards?.owned || {}).length >= 10 },
  { id: 'frame_holo',    name: '✨ HOLO',   bg: 'linear-gradient(135deg,#993cb0,#296bb8,#ebaa28)', bd: '#ffe454', holo: true, reqTxt: '3000 🏆 / 25 Kart', check: (p) => getTotalTrophies(p) >= 3000 || Object.keys(p.pokemonCards?.owned || {}).length >= 25 }
]);

export const CARD_TITLES = Object.freeze([
  { id: 'Odkrywczyni',          reqTxt: 'Startowy',       check: () => true },
  { id: 'Przyjaciółka Pioruna', reqTxt: 'Poz. 3+',        check: (p) => (p.level || 1) >= 3 },
  { id: 'Łowczyni Pucharów',    reqTxt: '500 🏆+',        check: (p) => getTotalTrophies(p) >= 500 },
  { id: 'Mistrzyni Kart',       reqTxt: '15+ Pokémonów',  check: (p) => Object.keys(p.pokemonCards?.owned || {}).length >= 15 },
  { id: 'Pogromczyni Rodzica',  reqTxt: 'Wygrana 1v1',    check: (p) => (p.familyCup?.lenaWins || 0) >= 1 },
  { id: 'Prestiżowa Gwiazda',   reqTxt: '1000 🏆 postaci', check: (p) => Object.values(p.roster?.heroes || {}).some((h) => h?.prestige > 0) || Object.values(p.roster?.helpers || {}).some((h) => h?.prestige > 0) },
  { id: 'Królowa HOLO',         reqTxt: 'Karta Full Art', check: (p) => Object.keys(p.pokemonCards?.owned || {}).some((id) => ['full_art', 'ultra'].includes(getPokemonCardById(id)?.rarity)) },
  { id: 'Legenda Królestwa',    reqTxt: '5000 🏆+',       check: (p) => getTotalTrophies(p) >= 5000 }
]);

function escapeHtml(s) { return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }

export function getActivePlayerCard(pet = loadPetState()) {
  const pc = pet?.playerCard || {};
  const frameObj = CARD_FRAMES.find((f) => f.id === pc.frame) || CARD_FRAMES[1];
  const prestigeCount = [...Object.values(pet?.roster?.heroes || {}), ...Object.values(pet?.roster?.helpers || {})]
    .reduce((acc, c) => acc + (c?.prestige || 0), 0);
  return {
    avatar: pc.avatar || '🐾',
    frameObj,
    title: pc.title || 'Odkrywczyni',
    level: pet?.level || 1,
    totalStars: getTotalStars(pet),
    totalTrophies: getTotalTrophies(pet),
    prestigeCount,
    streakDays: pet?.streakDays || 0,
    freezes: pet?.streakFreezes || 0,
    petName: pet?.petName || 'Piorun',
    pinnedCardId: pet?.pokemonCards?.pinnedCardId || null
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
    .kl-bcard-name { font-family:var(--sc-font,system-ui); font-size:0.98rem; font-weight:800; letter-spacing:0.3px; color:#fff; text-shadow:0 2px 0 #0e1224; }
    .kl-bcard-title { font-size:0.74rem; font-weight:800; color:#ffe680; margin-top:1px; }
    .kl-bcard-stats { font-size:0.7rem; font-weight:800; color:#dbe7ff; margin-top:3px; display:flex; gap:8px; flex-wrap:wrap; }
    .kl-bcard-pin { width:42px; aspect-ratio:63/88; border-radius:6px; border:2px solid #ffe84d; overflow:hidden; flex-shrink:0; background:#0f172a; box-shadow:0 3px 0 #090d1f; }
    .kl-bcard-pin img { width:100%; height:100%; object-fit:cover; display:block; }
    .kl-pce-bg { position:fixed; inset:0; z-index:10045; background:rgba(8,12,32,.93); backdrop-filter:blur(8px); display:flex; align-items:center; justify-content:center; padding:10px; box-sizing:border-box; }
    .kl-pce-modal { width:min(96vw, 780px); max-height:92dvh; overflow-y:auto; background:linear-gradient(155deg,#253573,#141d42); border:3px solid #090d1f; border-radius:20px; padding:12px 14px; color:#fff; display:grid; grid-template-columns:minmax(240px,0.95fr) minmax(240px,1.25fr); gap:14px; box-shadow:0 8px 0 #0c1024; box-sizing:border-box; }
    .kl-pce-left { display:flex; flex-direction:column; gap:8px; justify-content:center; }
    .kl-pce-right { display:flex; flex-direction:column; gap:7px; max-height:76dvh; min-height:0; }
    .kl-pce-kpis { display:grid; grid-template-columns:repeat(3,1fr); gap:6px; }
    .kl-pce-kpi { background:#0e1638; border:2px solid #090d1f; border-radius:10px; padding:5px 4px; text-align:center; }
    .kl-pce-kpi strong { display:block; font-family:var(--sc-font,system-ui); font-size:0.9rem; color:#ffe84d; }
    .kl-pce-kpi span { font-size:0.62rem; color:#cbd5e1; font-weight:800; }
    .kl-pce-tabs { display:flex; gap:6px; flex-wrap:wrap; }
    .kl-pce-tab { appearance:none; border:2px solid #090d1f; background:#192452; color:#e4ecff; border-radius:9px; padding:5px 10px; font-family:var(--sc-font,system-ui); font-size:0.74rem; font-weight:800; cursor:pointer; }
    .kl-pce-tab.active { background:linear-gradient(180deg,#ffe047,#e89012); color:#1b1002; }
    .kl-pce-grid { flex:1; overflow-y:auto; display:grid; grid-template-columns:repeat(auto-fill,minmax(84px,1fr)); gap:6px; align-content:start; padding-right:2px; }
    .kl-pce-opt { appearance:none; background:#121b3d; border:2px solid #2a3970; border-radius:11px; padding:7px 4px; color:#fff; display:flex; flex-direction:column; align-items:center; gap:2px; cursor:pointer; text-align:center; }
    .kl-pce-opt.active { border-color:#4ade80; background:#174738; }
    .kl-pce-opt:disabled { opacity:.42; cursor:not-allowed; }
    .kl-pce-freeze { background:#111938; border:2px solid #54d4ff; border-radius:12px; padding:7px 10px; display:flex; align-items:center; justify-content:space-between; gap:8px; }
    .kl-pce-btn { appearance:none; border:2px solid #090d1f; border-radius:10px; padding:7px 11px; font-family:var(--sc-font,system-ui); font-size:0.78rem; font-weight:800; cursor:pointer; background:linear-gradient(180deg,#ffe047,#e89012); color:#1b1002; box-shadow:0 3px 0 #874104; }
    .kl-pce-btn.blue { background:linear-gradient(180deg,#38bdf8,#0284c7); color:#fff; box-shadow:0 3px 0 #0c4a6e; }
    .kl-pce-btn:disabled { opacity:.45; cursor:not-allowed; }
    @media (max-width: 600px) { .kl-pce-modal { grid-template-columns:1fr; } }
  `;
  document.head.appendChild(s);
}

export function buildPlayerCardHtml(pet = loadPetState(), { compact = false } = {}) {
  ensurePlayerCardStyles();
  const c = getActivePlayerCard(pet);
  const pinned = c.pinnedCardId ? getPokemonCardById(c.pinnedCardId) : null;
  const rar = pinned ? getPokemonRarityMeta(pinned.rarity) : null;
  return `
    <div class="kl-bcard ${c.frameObj.holo ? 'holo' : ''}" style="background:${c.frameObj.bg};border-color:${c.frameObj.bd};${compact ? 'padding:7px 10px;' : ''}">
      <div class="kl-bcard-av" style="${compact ? 'width:40px;height:40px;font-size:1.5rem;' : ''}">${escapeHtml(c.avatar)}</div>
      <div class="kl-bcard-meta">
        <div class="kl-bcard-name">LENA &bull; ${escapeHtml(c.petName)}</div>
        <div class="kl-bcard-title">🏷️ ${escapeHtml(c.title)}</div>
        <div class="kl-bcard-stats"><span>🏆 ${c.totalTrophies}</span><span>⭐ Poz. ${c.level}</span><span>🔥 ${c.streakDays}d</span>${c.prestigeCount > 0 ? `<span style="color:#ff85ec;">👑 ${c.prestigeCount}</span>` : ''}</div>
      </div>
      ${pinned ? `<div class="kl-bcard-pin" style="border-color:${rar.col};" title="${escapeHtml(pinned.name)}"><img src="${escapeHtml(pinned.img)}" alt="${escapeHtml(pinned.name)}" /></div>` : ''}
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
    const totalTrophies = getTotalTrophies(pet);
    const cardStats = getCardCollectionStats(pet);
    const pc = pet.playerCard || {};
    const unlockedAvatars = [...BASE_AVATARS, ...COLLECTIBLE_CARDS.filter((c) => (pet.cardsOwned || []).includes(c.id)).map((c) => c.ico)];
    const uniqueAv = [...new Set(unlockedAvatars)];

    let gridHtml = '';
    if (sub === 'avatar') {
      gridHtml = uniqueAv.map((ico) => `<button type="button" class="kl-pce-opt ${pc.avatar === ico ? 'active' : ''}" data-set-av="${ico}"><span style="font-size:1.75rem;">${ico}</span><span style="font-size:0.62rem;color:#c7d8f7;">${pc.avatar === ico ? '✓ Aktywny' : 'Wybierz'}</span></button>`).join('');
    } else if (sub === 'frame') {
      gridHtml = CARD_FRAMES.map((f) => {
        const ok = f.check(pet, totalStars) || (pc.unlockedFrames || []).includes(f.id);
        return `<button type="button" class="kl-pce-opt ${pc.frame === f.id ? 'active' : ''}" data-set-fr="${f.id}" ${ok ? '' : 'disabled'} style="border-color:${ok ? f.bd : '#2a3970'};"><span style="width:28px;height:18px;border-radius:6px;background:${f.bg};border:2px solid ${f.bd};"></span><strong style="font-size:0.7rem;">${f.name}</strong><span style="font-size:0.58rem;color:#c5d6f5;">${ok ? (pc.frame === f.id ? '✓ Wybrana' : 'Załóż') : `🔒 ${f.reqTxt}`}</span></button>`;
      }).join('');
    } else {
      gridHtml = CARD_TITLES.map((t) => {
        const ok = t.check(pet, totalStars) || (pc.unlockedTitles || []).includes(t.id);
        return `<button type="button" class="kl-pce-opt ${pc.title === t.id ? 'active' : ''}" data-set-ti="${escapeHtml(t.id)}" ${ok ? '' : 'disabled'} style="grid-column:span 2;"><strong style="font-size:0.74rem;color:#ffe680;">${escapeHtml(t.id)}</strong><span style="font-size:0.58rem;color:#c5d6f5;">${ok ? (pc.title === t.id ? '✓ Aktywny' : 'Wybierz') : `🔒 ${t.reqTxt}`}</span></button>`;
      }).join('');
    }

    overlay.innerHTML = `
      <div class="kl-pce-modal" role="dialog" aria-modal="true" aria-label="Profil Gracza">
        <div class="kl-pce-left">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <strong style="font-family:var(--sc-font,system-ui);font-size:1.05rem;color:#ffe680;">🪪 PROFIL GRACZA</strong>
            <span style="font-size:0.8rem;font-weight:800;color:#6ee7b7;">💎 ${pet.emeralds}</span>
          </div>
          <div id="kl-pce-preview">${buildPlayerCardHtml(pet)}</div>
          <div class="kl-pce-kpis">
            <div class="kl-pce-kpi"><strong>🏆 ${totalTrophies}</strong><span>PUCHARKI</span></div>
            <div class="kl-pce-kpi"><strong>🃏 ${cardStats.uniqueOwned}/${cardStats.totalCatalog}</strong><span>POKÉMONY</span></div>
            <div class="kl-pce-kpi"><strong>⭐ ${totalStars}</strong><span>GWIAZDKI</span></div>
          </div>
          <div class="kl-pce-freeze">
            <div><strong style="font-size:0.76rem;color:#93e5ff;">❄️ Tarcza Serii: ×${pet.streakFreezes || 0}/3</strong><div style="font-size:0.62rem;color:#b8c9ed;">Ratuje serię dni przy przerwie!</div></div>
            <button type="button" class="kl-pce-btn" id="kl-buy-freeze" ${(pet.streakFreezes >= 3 || pet.emeralds < 180) ? 'disabled' : ''}>+1 (💎180)</button>
          </div>
          <div style="display:flex;gap:7px;">
            <button type="button" class="kl-pce-btn blue" id="kl-pce-cards" style="flex:1;">🃏 Klaser Kart</button>
            <button type="button" class="kl-pce-btn" id="kl-pce-done" style="flex:1;">✓ Gotowe!</button>
          </div>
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
    overlay.querySelector('#kl-pce-cards')?.addEventListener('click', () => {
      hapticTap();
      import('./pokemon_binder.js').then(({ openPokemonBinder }) => {
        openPokemonBinder({ onChanged: () => render(), onClose: () => render() });
      });
    });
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
