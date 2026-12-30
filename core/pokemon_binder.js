/**
 * Królestwo Leny v14.0 — Klaser Kart Pokémon (3D Holo Tilt) + Otwieranie Paczek (Boosterów)
 * Prawdziwe karty HD offline z ./assets/cards/<id>.webp | Przypinanie ulubionej karty do Profilu
 */

import { loadPetState } from './petstate.js';
import {
  POKEMON_CARDS_CATALOG, TYPE_BADGE_MAP, getPokemonRarityMeta,
  getCardCollectionStats, openOnePokemonPack, pinPokemonCard
} from './pokemon_cards.js';
import { pauseAllThreeViewports, resumeAllThreeViewports } from './three_engine.js';
import { brawlIcon } from './brawl_icons.js';
import { isCloudConfigured, syncPetState } from './cloud.js';
import { hapticTap, hapticChest } from './haptics.js';

function escapeHtml(s) {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function ensureBinderStyles() {
  if (document.getElementById('kl-pb-styles')) return;
  const s = document.createElement('style'); s.id = 'kl-pb-styles';
  s.textContent = `
    .pb-ov { position:fixed; inset:0; z-index:10040; display:flex; flex-direction:column; color:#fff; background:radial-gradient(circle at 50% 18%, #2e1b6e 0%, #141740 58%, #090d24 100%); overflow:hidden; }
    .pb-top { flex:0 0 auto; display:flex; align-items:center; justify-content:space-between; gap:8px; padding:max(8px,env(safe-area-inset-top)) max(12px,env(safe-area-inset-right)) 8px max(12px,env(safe-area-inset-left)); background:rgba(10,14,38,.94); border-bottom:3px solid #090d1f; }
    .pb-navbtn { appearance:none; width:40px; height:36px; border-radius:10px; border:2px solid #090d1f; background:linear-gradient(180deg,#3b66d4,#1d3b91); box-shadow:0 3px 0 #090d1f; display:flex; align-items:center; justify-content:center; cursor:pointer; }
    .pb-title { font-family:var(--sc-font,system-ui); font-weight:800; font-size:1.05rem; text-transform:uppercase; color:#fff; text-shadow:0 2px 0 #090d1f; white-space:nowrap; }
    .pb-title span { color:#ffe84d; }
    .pb-pack-btn { appearance:none; display:inline-flex; align-items:center; gap:6px; height:34px; padding:0 12px; border-radius:10px; border:2px solid #090d1f; background:linear-gradient(180deg,#ffe84d,#e88d12); color:#1a1002; font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.78rem; box-shadow:0 3px 0 #7c3b04; cursor:pointer; white-space:nowrap; }
    .pb-pack-btn:disabled { opacity:.5; cursor:default; }
    .pb-tabs { flex:0 0 auto; display:flex; justify-content:center; gap:7px; padding:7px 10px 4px; flex-wrap:wrap; }
    .pb-tab { appearance:none; border:2px solid #090d1f; border-radius:9px; padding:5px 12px; background:#192154; color:#dce6ff; font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.75rem; cursor:pointer; box-shadow:0 2.5px 0 #090d1f; }
    .pb-tab.active { background:linear-gradient(180deg,#ffe84d,#f59e0b); color:#090d1f; }
    .pb-body { flex:1 1 0%; overflow-y:auto; -webkit-overflow-scrolling:touch; padding:10px max(12px,env(safe-area-inset-right)) max(18px,env(safe-area-inset-bottom)) max(12px,env(safe-area-inset-left)); }
    .pb-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(108px,1fr)); gap:10px; max-width:1000px; margin:0 auto; }
    .pb-slot { appearance:none; position:relative; aspect-ratio:63/88; border-radius:10px; border:2.5px solid #090d1f; background:#111633; padding:0; overflow:hidden; cursor:pointer; box-shadow:0 4px 0 rgba(9,13,31,.8); transition:transform .1s ease; }
    .pb-slot:active { transform:scale(0.96); }
    .pb-slot.owned { background:#1e293b; border-color:var(--rar-col,#ffe84d); }
    .pb-slot.pinned { box-shadow:0 0 0 2px #ffe84d, 0 0 16px rgba(255,232,77,.65), 0 4px 0 #090d1f; }
    .pb-slot img { width:100%; height:100%; object-fit:cover; display:block; }
    .pb-slot-miss { width:100%; height:100%; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:4px; color:#64748b; padding:6px; text-align:center; font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.64rem; }
    .pb-slot-cnt { position:absolute; top:4px; right:4px; background:rgba(9,13,31,.88); border:1.5px solid #ffe84d; color:#ffe84d; border-radius:6px; padding:1px 5px; font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.62rem; }
    .pb-slot-pin { position:absolute; top:4px; left:4px; background:rgba(9,13,31,.88); border-radius:6px; padding:1px 4px; font-size:0.64rem; }
    .pb-slot-lbl { position:absolute; left:0; right:0; bottom:0; background:linear-gradient(0deg,rgba(9,13,31,.94),rgba(9,13,31,0)); padding:10px 4px 3px; font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.6rem; color:#fff; text-align:center; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
    /* Inspekcja karty 3D Holo */
    .pb-insp-bg { position:fixed; inset:0; z-index:10050; background:rgba(6,9,24,.88); backdrop-filter:blur(7px); display:flex; align-items:center; justify-content:center; padding:14px; gap:20px; flex-wrap:wrap; }
    .pb-holo-wrap { perspective:900px; touch-action:none; }
    .pb-holo-card { position:relative; width:min(58vw, 240px); aspect-ratio:63/88; border-radius:14px; overflow:hidden; border:3px solid var(--rar-col,#ffe84d); box-shadow:0 16px 36px rgba(0,0,0,.65), 0 0 24px rgba(255,232,77,.28); transform-style:preserve-3d; transition:transform 120ms ease-out; background:#0f172a; }
    .pb-holo-card img { width:100%; height:100%; object-fit:cover; display:block; }
    .pb-holo-shine { position:absolute; inset:0; pointer-events:none; mix-blend-mode:color-dodge; opacity:0; transition:opacity .18s; background:radial-gradient(circle at var(--mx,50%) var(--my,50%), rgba(255,255,255,.72), rgba(255,140,240,.35) 28%, rgba(92,225,255,.28) 52%, transparent 72%); }
    .pb-insp-info { max-width:260px; display:flex; flex-direction:column; gap:8px; color:#fff; }
    .pb-insp-btn { appearance:none; border:2.5px solid #090d1f; border-radius:11px; padding:9px 14px; font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.84rem; cursor:pointer; background:linear-gradient(180deg,#3b66d4,#1d3b91); color:#fff; box-shadow:0 3.5px 0 #090d1f; }
    .pb-insp-btn.gold { background:linear-gradient(180deg,#ffe84d,#e88d12); color:#1a1002; }
    /* Booster reveal */
    .pb-pack-row { display:flex; align-items:center; justify-content:center; gap:14px; flex-wrap:wrap; max-width:780px; }
    .pb-pull { display:flex; flex-direction:column; align-items:center; gap:6px; animation:scVicPop .42s cubic-bezier(.18,1.35,.35,1) both; }
    .pb-pull-card { width:min(26vw, 170px); aspect-ratio:63/88; border-radius:12px; overflow:hidden; border:3px solid var(--rar-col,#ffe84d); box-shadow:0 10px 24px rgba(0,0,0,.55); background:#1e293b; }
    .pb-pull-card img { width:100%; height:100%; object-fit:cover; display:block; }
    .pb-pull-tag { font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.7rem; padding:2px 8px; border-radius:999px; border:2px solid #090d1f; background:#15803d; color:#fff; }
    .pb-pull-tag.dup { background:#334155; color:#fde047; }
    @media (max-height: 430px) { .pb-grid { grid-template-columns:repeat(auto-fill,minmax(88px,1fr)); gap:7px; } .pb-holo-card { width:175px; } .pb-pull-card { width:126px; } }
  `;
  document.head.appendChild(s);
}

function attachHoloTilt(wrap, card) {
  const shine = card.querySelector('.pb-holo-shine');
  const setTilt = (cx, cy) => {
    const r = card.getBoundingClientRect();
    const px = Math.max(0, Math.min(1, (cx - r.left) / Math.max(1, r.width)));
    const py = Math.max(0, Math.min(1, (cy - r.top) / Math.max(1, r.height)));
    const ry = (px - 0.5) * 28;
    const rx = (0.5 - py) * 24;
    card.style.transform = `rotateX(${rx.toFixed(1)}deg) rotateY(${ry.toFixed(1)}deg) scale(1.03)`;
    card.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
    card.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);
    if (shine) shine.style.opacity = '0.9';
  };
  const resetTilt = () => {
    card.style.transform = 'rotateX(0deg) rotateY(0deg) scale(1)';
    if (shine) shine.style.opacity = '0';
  };
  wrap.addEventListener('pointermove', (e) => setTilt(e.clientX, e.clientY));
  wrap.addEventListener('pointerdown', (e) => setTilt(e.clientX, e.clientY));
  wrap.addEventListener('pointerup', resetTilt);
  wrap.addEventListener('pointerleave', resetTilt);
}

function renderCardImgOrFb(card) {
  const tp = TYPE_BADGE_MAP[card.type] || TYPE_BADGE_MAP.normal;
  return `<img src="${escapeHtml(card.img)}" alt="${escapeHtml(card.name)}" loading="lazy" onerror="this.style.display='none';this.nextElementSibling.style.display='flex';" /><div class="pb-slot-miss" style="display:none;color:${tp.col};"><span style="font-size:1.8rem;">${tp.ico}</span><span>${escapeHtml(card.name)}</span></div>`;
}

export function openPokemonPackModal({ consumeInventory = true, onDone = null } = {}) {
  ensureBinderStyles();
  const res = openOnePokemonPack({ consumeInventory });
  if (!res.ok) return false;
  hapticChest();
  if (isCloudConfigured()) syncPetState().catch(() => {});

  const bg = document.createElement('div');
  bg.className = 'pb-insp-bg';
  bg.innerHTML = `
    <div style="display:flex;flex-direction:column;align-items:center;gap:14px;">
      <div class="pb-title" style="font-size:1.25rem;">🃏 PACZKA KART <span>POKÉMON!</span></div>
      <div class="pb-pack-row">
        ${res.pulled.map((p, i) => `
          <div class="pb-pull" style="animation-delay:${i * 180}ms;--rar-col:${p.rarityMeta.col};">
            <div class="pb-pull-card">${renderCardImgOrFb(p.card)}</div>
            <div style="font-family:var(--sc-font,system-ui);font-weight:800;font-size:0.74rem;color:${p.rarityMeta.col};">${escapeHtml(p.card.name)}</div>
            ${p.isNew
              ? `<span class="pb-pull-tag">✨ NOWA!</span>`
              : `<span class="pb-pull-tag dup">×${p.count} → +${p.dupCoins}🪙 +${p.dupPp}⚡</span>`}
          </div>`).join('')}
      </div>
      <button type="button" class="pb-insp-btn gold" id="pb-pack-ok">SUPER! DALEJ</button>
    </div>`;
  document.body.appendChild(bg);
  bg.querySelector('#pb-pack-ok')?.addEventListener('click', () => { hapticTap(); bg.remove(); onDone?.(); });
  return true;
}

export function openPokemonBinder({ onChanged = null, onClose = null } = {}) {
  ensureBinderStyles();
  pauseAllThreeViewports();

  let filter = 'all'; // 'all' | 'horyzonty' | 'klasyk'
  const overlay = document.createElement('div');
  overlay.className = 'pb-ov';
  document.body.appendChild(overlay);

  const finishClose = () => { overlay.remove(); resumeAllThreeViewports(); onClose?.(); };

  function openInspector(card, count, isPinned) {
    hapticTap();
    const rar = getPokemonRarityMeta(card.rarity);
    const tp = TYPE_BADGE_MAP[card.type] || TYPE_BADGE_MAP.normal;
    const bg = document.createElement('div');
    bg.className = 'pb-insp-bg';
    bg.innerHTML = `
      <div class="pb-holo-wrap" id="pb-holo-wrap">
        <div class="pb-holo-card" id="pb-holo-card" style="--rar-col:${rar.col};">
          ${renderCardImgOrFb(card)}
          <div class="pb-holo-shine"></div>
        </div>
      </div>
      <div class="pb-insp-info">
        <div style="font-family:var(--sc-font,system-ui);font-weight:800;font-size:0.72rem;color:${rar.col};">${rar.label} • ${escapeHtml(card.seriesLabel)}</div>
        <div style="font-family:var(--sc-font,system-ui);font-weight:800;font-size:1.35rem;">${escapeHtml(card.name)}</div>
        <div style="font-size:0.84rem;color:#cbd5e1;">${tp.ico} Typ: ${tp.label} &bull; W klaserze: <b>×${count}</b></div>
        <div style="font-size:0.74rem;color:#93c5fd;">✨ Przesuwaj palcem po karcie, żeby zobaczyć efekt 3D Holo!</div>
        <button type="button" class="pb-insp-btn ${isPinned ? '' : 'gold'}" id="pb-pin-btn">${isPinned ? '✓ PRZYPIĘTA W PROFILU' : '📌 PRZYPNIJ W PROFILU'}</button>
        <button type="button" class="pb-insp-btn" id="pb-insp-close">ZAMKNIJ</button>
      </div>`;
    document.body.appendChild(bg);
    attachHoloTilt(bg.querySelector('#pb-holo-wrap'), bg.querySelector('#pb-holo-card'));
    bg.querySelector('#pb-pin-btn')?.addEventListener('click', () => {
      hapticChest();
      pinPokemonCard(isPinned ? null : card.id);
      if (isCloudConfigured()) syncPetState().catch(() => {});
      onChanged?.();
      bg.remove();
      render();
    });
    bg.querySelector('#pb-insp-close')?.addEventListener('click', () => { hapticTap(); bg.remove(); });
  }

  function render() {
    const pet = loadPetState();
    const stats = getCardCollectionStats(pet);
    const owned = pet?.pokemonCards?.owned || {};
    const list = filter === 'all' ? POKEMON_CARDS_CATALOG : POKEMON_CARDS_CATALOG.filter((c) => c.series === filter);

    overlay.innerHTML = `
      <div class="pb-top">
        <button type="button" class="pb-navbtn" id="pb-back" aria-label="Wstecz">${brawlIcon('back', 20)}</button>
        <div class="pb-title">🃏 KLASER <span>${stats.uniqueOwned}/${stats.totalCatalog}</span></div>
        <button type="button" class="pb-pack-btn" id="pb-open-pack" ${stats.unopenedPacks <= 0 ? 'disabled' : ''}>📦 PACZKA ×${stats.unopenedPacks}</button>
      </div>
      <div class="pb-tabs">
        <button type="button" class="pb-tab ${filter === 'all' ? 'active' : ''}" data-pf="all">WSZYSTKIE (${POKEMON_CARDS_CATALOG.length})</button>
        <button type="button" class="pb-tab ${filter === 'horyzonty' ? 'active' : ''}" data-pf="horyzonty">HORYZONTY</button>
        <button type="button" class="pb-tab ${filter === 'klasyk' ? 'active' : ''}" data-pf="klasyk">1. SERIA & MEWTWO</button>
      </div>
      <div class="pb-body">
        <div class="pb-grid">
          ${list.map((card) => {
            const cnt = owned[card.id] || 0;
            const rar = getPokemonRarityMeta(card.rarity);
            const isPin = stats.pinnedCardId === card.id;
            if (cnt <= 0) {
              return `<div class="pb-slot" style="--rar-col:${rar.col};"><div class="pb-slot-miss"><span style="font-size:1.4rem;">?</span><span>${escapeHtml(card.name)}</span></div></div>`;
            }
            return `<button type="button" class="pb-slot owned ${isPin ? 'pinned' : ''}" data-card="${card.id}" style="--rar-col:${rar.col};">
              ${isPin ? '<span class="pb-slot-pin">📌</span>' : ''}
              ${cnt > 1 ? `<span class="pb-slot-cnt">×${cnt}</span>` : ''}
              ${renderCardImgOrFb(card)}
              <span class="pb-slot-lbl">${escapeHtml(card.name)}</span>
            </button>`;
          }).join('')}
        </div>
      </div>`;

    overlay.querySelector('#pb-back')?.addEventListener('click', () => { hapticTap(); finishClose(); });
    overlay.querySelector('#pb-open-pack')?.addEventListener('click', () => {
      openPokemonPackModal({ consumeInventory: true, onDone: () => { onChanged?.(); render(); } });
    });
    overlay.querySelectorAll('[data-pf]').forEach((b) => b.addEventListener('click', () => { hapticTap(); filter = b.dataset.pf; render(); }));
    overlay.querySelectorAll('[data-card]').forEach((b) => b.addEventListener('click', () => {
      const card = POKEMON_CARDS_CATALOG.find((x) => x.id === b.dataset.card);
      if (card) openInspector(card, owned[card.id] || 1, stats.pinnedCardId === card.id);
    }));
  }

  render();
}
