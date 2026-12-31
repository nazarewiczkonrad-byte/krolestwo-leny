/**
 * Królestwo Leny v18.2 — Kolekcja „BOHATEROWIE & POMOCNICY” 1:1 jak „BRAWLERS”
 * Zero emoji na belkach i kafelkach — 100% ikon HD / wektorów SVG!
 */

import { loadPetState, ROOM_DECOR_IDS } from './storage.js';
import { getUpgradeRequirements } from './economy.js';
import {
  HEROES_CATALOG, HELPERS_CATALOG, RARITY_INFO,
  getCharState, getCharacterRankInfo, countGroupOwned, getUnclaimedRecordsForChar
} from './roster.js';
import { getCleanSpriteUrl } from './stage_25d.js';
import { pauseAllThreeViewports, resumeAllThreeViewports } from './three_engine.js';
import { brawlIcon } from './brawl_icons.js';
import { hapticTap } from './haptics.js';
import { staggerCards } from './ui_juice.js';

export const DECOR_META = Object.freeze({
  decor_pillow: { ico: '🛋️', name: 'Poduszka', price: 0, reqLvl: 1, rarity: 'common', desc: '' }
});
export const SHOP_CATEGORIES = Object.freeze([]);
export const SHOP_ITEMS = Object.freeze([]);
export function isItemEquipped() { return false; }
export function applyEquip() {}
export function countCatOwned() { return { own: 0, tot: ROOM_DECOR_IDS.length }; }
export function countAllOwned(pet) {
  const h = countGroupOwned(pet, 'heroes');
  const p = countGroupOwned(pet, 'helpers');
  return { own: h.own + p.own, tot: h.tot + p.tot };
}

function escapeHtml(s) {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function ensureWardrobeGridStyles() {
  if (document.getElementById('kl-wg-styles')) return;
  const s = document.createElement('style'); s.id = 'kl-wg-styles';
  s.textContent = `
    .sc-wg-ov { position:fixed; inset:0; z-index:10035; display:flex; flex-direction:column; color:#fff; background-color:#0753e0; background-image:var(--sc-pattern), radial-gradient(circle at 50% 24%,#2ca0ff 0%,#0d63f5 52%,#0738a8 100%); background-size:120px 120px,100% 100%; animation:scPatternDrift 18s linear infinite; overflow:hidden; box-sizing:border-box; }
    .sc-wg-top { flex:0 0 auto; display:flex; align-items:center; justify-content:space-between; gap:8px; padding:max(8px,env(safe-area-inset-top)) max(12px,env(safe-area-inset-right)) 8px max(12px,env(safe-area-inset-left)); background:linear-gradient(180deg,#102561,#0a1740); border-bottom:3px solid #090d1f; box-shadow:0 4px 0 rgba(9,13,31,.45); }
    .sc-wg-navbtn { appearance:none; width:42px; height:36px; border-radius:10px; border:2px solid #090d1f; background:linear-gradient(180deg,#3b66d4,#1d3b91); box-shadow:0 3px 0 #090d1f,inset 0 1.5px 0 rgba(255,255,255,.3); display:flex; align-items:center; justify-content:center; cursor:pointer; flex-shrink:0; }
    .sc-wg-navbtn:active { transform:translateY(2px); box-shadow:0 1px 0 #090d1f; }
    .sc-wg-title { font-family:var(--sc-font,system-ui); font-weight:800; font-size:1.06rem; text-transform:uppercase; letter-spacing:0.5px; color:#fff; text-shadow:0 2px 0 #090d1f; white-space:nowrap; }
    .sc-wg-title span { color:#ffe84d; }
    .sc-wg-currow { display:flex; align-items:center; gap:5px; }
    .sc-wg-gem { display:inline-flex; align-items:center; gap:4px; height:32px; padding:0 9px; border-radius:9px; border:2px solid #090d1f; background:#0c1433; box-shadow:0 2.5px 0 #090d1f; font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.82rem; color:#ffe866; white-space:nowrap; }
    .sc-wg-gem.pp { color:#f0abfc; }
    .sc-wg-gem.em { color:#6ee7b7; }
    .sc-wg-tabs { flex:0 0 auto; display:flex; align-items:center; justify-content:center; gap:8px; padding:8px 12px 4px; }
    .sc-wg-tab { appearance:none; border:2.5px solid #090d1f; border-radius:10px; padding:6px 16px; background:#12245c; color:#dce8ff; font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.8rem; text-transform:uppercase; cursor:pointer; box-shadow:0 3px 0 #090d1f; display:inline-flex; align-items:center; gap:6px; }
    .sc-wg-tab.active { background:linear-gradient(180deg,#fff05c,#f59e0b); color:#090d1f; box-shadow:0 3px 0 #873e03; }
    .sc-wg-body { flex:1 1 0%; overflow-y:auto; -webkit-overflow-scrolling:touch; padding:8px max(14px,env(safe-area-inset-right)) max(18px,env(safe-area-inset-bottom)) max(14px,env(safe-area-inset-left)); }
    .sc-wg-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(160px,1fr)); gap:12px; max-width:980px; margin:0 auto; }
    .sc-bcard { appearance:none; position:relative; padding:0; border:3px solid #090d1f; border-radius:13px; background:#0f172a; box-shadow:0 5px 0 #090d1f; overflow:hidden; cursor:pointer; display:flex; flex-direction:column; color:#fff; text-align:left; transition:transform .08s ease; }
    .sc-bcard:active { transform:translateY(2px); box-shadow:0 2px 0 #090d1f; }
    .sc-bcard.eq { border-color:#ffe84d; box-shadow:0 0 0 2px #090d1f, 0 5px 0 #090d1f, 0 0 16px rgba(255,232,77,.6); }
    .sc-bcard.locked { opacity:0.86; }
    .sc-bcard-top { height:24px; background:#141634; border-bottom:2px solid #090d1f; display:flex; align-items:center; justify-content:space-between; padding:0 7px; font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.64rem; color:#ffe866; text-transform:uppercase; }
    .sc-bcard-top span { display:inline-flex; align-items:center; gap:3px; }
    .sc-bcard-art { position:relative; height:102px; display:flex; flex-direction:column; align-items:center; justify-content:center; overflow:hidden; }
    .sc-bcard-art::after { content:''; position:absolute; top:0; left:0; right:0; height:32%; background:rgba(255,255,255,.18); pointer-events:none; }
    .sc-bcard-ico { font-size:3rem; line-height:1; filter:drop-shadow(0 3px 0 rgba(9,13,31,.5)); z-index:1; }
    .sc-bcard-img { display:none; position:relative; z-index:1; height:94px; width:94px; object-fit:contain; filter:drop-shadow(0 3px 0 rgba(9,13,31,.42)); }
    .sc-bcard-img.ready { display:block; }
    .sc-bcard-name { position:absolute; bottom:3px; left:6px; right:6px; z-index:2; font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.8rem; text-transform:uppercase; color:#fff; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; text-shadow:0 1.5px 0 #090d1f, 0 0 4px #090d1f; }
    .sc-bcard-trp { position:absolute; top:4px; left:6px; z-index:3; display:inline-flex; align-items:center; gap:3px; padding:1px 6px; border-radius:999px; background:rgba(9,13,31,.82); border:1.5px solid #090d1f; font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.64rem; color:#ffe84d; }
    .sc-bcard-foot { position:relative; height:29px; background:#1c1638; border-top:2px solid #090d1f; display:flex; align-items:center; justify-content:center; gap:4px; overflow:hidden; font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.7rem; text-transform:uppercase; color:#fff; }
    .sc-bcard-foot.green { background:linear-gradient(180deg,#5df25a,#159e33); text-shadow:0 1.5px 0 #090d1f; }
    .sc-bcard-foot.blue  { background:linear-gradient(180deg,#38bdf8,#0284c7); text-shadow:0 1.5px 0 #090d1f; }
    .sc-bcard-foot.gold  { background:linear-gradient(180deg,#ffe84d,#e88d12); color:#090d1f; }
    .sc-bcard-pfill { position:absolute; left:0; top:0; bottom:0; background:linear-gradient(90deg,#c026d3,#ec4899); }
    .sc-bcard-ptxt { position:relative; z-index:1; display:inline-flex; align-items:center; gap:4px; text-shadow:0 1px 0 #090d1f; }
    .sc-bcard-new { position:absolute; top:26px; right:-18px; z-index:3; width:68px; text-align:center; background:#63f56e; color:#090d1f; border-top:2px solid #090d1f; border-bottom:2px solid #090d1f; font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.56rem; transform:rotate(36deg); box-shadow:0 2px 0 rgba(9,13,31,.4); }
    @media (max-height: 440px) { .sc-wg-grid { grid-template-columns:repeat(auto-fill,minmax(142px,1fr)); gap:9px; } .sc-bcard-art { height:82px; } .sc-bcard-img { height:76px; width:76px; } .sc-bcard-ico { font-size:2.4rem; } }
  `;
  document.head.appendChild(s);
}

export function openWardrobeGrid({ room = 'play', initialTab = 'heroes', onChanged = null, onOpenShowcase = null, onClose = null } = {}) {
  ensureWardrobeGridStyles();
  pauseAllThreeViewports();

  let mainTab = initialTab === 'helpers' ? 'helpers' : 'heroes';
  let mutated = false;

  const overlay = document.createElement('div');
  overlay.className = 'sc-wg-ov';
  document.body.appendChild(overlay);

  const finishClose = () => {
    overlay.remove();
    resumeAllThreeViewports();
    onClose?.({ mutated });
  };

  function openCharacterDetail(group, charId) {
    hapticTap();
    overlay.remove();
    import('./skin_showcase.js').then(({ openCharacterShowcase }) => {
      openCharacterShowcase({
        group,
        charId,
        onChanged: () => { mutated = true; onChanged?.(); },
        onBackToGrid: () => openWardrobeGrid({ room, initialTab: group, onChanged, onOpenShowcase, onClose }),
        onGoHome: () => { resumeAllThreeViewports(); onClose?.({ mutated: true }); }
      });
    });
  }

  function hydratePortraits() {
    overlay.querySelectorAll('img[data-src-img]').forEach((img) => {
      const src = img.getAttribute('data-src-img');
      if (!src) return;
      getCleanSpriteUrl(src).then((url) => {
        if (!url || !img.isConnected) return;
        img.src = url;
        img.classList.add('ready');
        const ico = img.parentElement?.querySelector('.sc-bcard-ico');
        if (ico) ico.style.display = 'none';
      });
    });
  }

  function renderCharacterCards(pet, group) {
    const list = group === 'helpers' ? HELPERS_CATALOG : HEROES_CATALOG;
    const activeId = group === 'helpers' ? (pet.roster?.activeHelper || 'piorun') : (pet.roster?.activeHero || 'lena');
    return `<div class="sc-wg-grid">${list.map((c) => {
      const st = getCharState(pet, group, c.id);
      const isAct = st.unlocked && activeId === c.id;
      const rar = RARITY_INFO[c.rarity] || RARITY_INFO.starter;
      const rk = getCharacterRankInfo(st.trophies || 0);
      const req = st.unlocked ? getUpgradeRequirements(st.power) : null;
      const canUp = req !== null && (pet.coins || 0) >= req.coins && (pet.powerPoints || 0) >= req.pp;
      const hasRec = st.unlocked && getUnclaimedRecordsForChar(pet, group, c.id).length > 0;
      const canUnlock = !st.unlocked && pet.emeralds >= c.unlockEmeralds;
      const pct = !st.unlocked ? Math.min(100, Math.round((pet.emeralds / Math.max(1, c.unlockEmeralds)) * 100)) : 100;
      const activeSkin = c.skins.find((s) => s.id === st.skin) || c.skins[0];
      const ribbonTxt = canUnlock ? 'NOWY' : (hasRec ? 'REKORD' : (canUp ? 'ULEPSZ' : ''));

      const footHtml = isAct
        ? `<div class="sc-bcard-foot blue">✓ AKTYWNY &bull; MOC ${st.power}</div>`
        : (st.unlocked
          ? (canUp ? `<div class="sc-bcard-foot gold">▲ ULEPSZ &bull; MOC ${st.power}</div>` : `<div class="sc-bcard-foot green">WYBIERZ &bull; MOC ${st.power}</div>`)
          : (canUnlock
            ? `<div class="sc-bcard-foot green"><span class="sc-bcard-ptxt">${brawlIcon('gem', 14)} ODBLOKUJ ${c.unlockEmeralds}</span></div>`
            : `<div class="sc-bcard-foot"><div class="sc-bcard-pfill" style="width:${pct}%;"></div><span class="sc-bcard-ptxt">${brawlIcon('gem', 13)} ${pet.emeralds}/${c.unlockEmeralds}</span></div>`));

      return `<button type="button" class="sc-bcard ${isAct ? 'eq' : ''} ${st.unlocked ? '' : 'locked'}" data-char-group="${group}" data-char-id="${c.id}">
        <div class="sc-bcard-top"><span style="color:${rk.rank.col};">${st.prestige ? `${brawlIcon('crown', 12)} PRESTIŻ` : rk.rank.label}</span><span style="color:${rar.col};">${rar.label}</span></div>
        <div class="sc-bcard-art ${rar.cls}">
          <span class="sc-bcard-trp">${brawlIcon('trophy', 13)} ${st.trophies || 0}</span>
          ${ribbonTxt ? `<span class="sc-bcard-new">${ribbonTxt}</span>` : ''}
          ${activeSkin?.img ? `<img class="sc-bcard-img" data-src-img="${escapeHtml(activeSkin.img)}" alt="${escapeHtml(c.name)}" draggable="false" />` : ''}
          <span class="sc-bcard-ico">${activeSkin?.ico || c.ico}</span>
          <span class="sc-bcard-name">${escapeHtml(c.name)}</span>
        </div>
        ${footHtml}
      </button>`;
    }).join('')}</div>`;
  }

  function render() {
    const pet = loadPetState();
    const hCnt = countGroupOwned(pet, 'heroes');
    const pCnt = countGroupOwned(pet, 'helpers');
    const titleCount = mainTab === 'heroes' ? `${hCnt.own}/${hCnt.tot}` : `${pCnt.own}/${pCnt.tot}`;

    overlay.innerHTML = `
      <div class="sc-wg-top">
        <button type="button" class="sc-wg-navbtn" id="sc-wg-back" aria-label="Wstecz">${brawlIcon('back', 22)}</button>
        <div class="sc-wg-title">POSTACIE <span>${titleCount}</span></div>
        <div class="sc-wg-currow">
          <div class="sc-wg-gem pp">${brawlIcon('power', 16)} ${pet.powerPoints || 0}</div>
          <div class="sc-wg-gem">${brawlIcon('coin', 16)} ${pet.coins || 0}</div>
          <div class="sc-wg-gem em">${brawlIcon('gem', 16)} ${pet.emeralds}</div>
          <button type="button" class="sc-wg-navbtn" id="sc-wg-home" aria-label="Wróć do Lobby">${brawlIcon('home', 20)}</button>
        </div>
      </div>
      <div class="sc-wg-tabs">
        <button type="button" class="sc-wg-tab ${mainTab === 'heroes' ? 'active' : ''}" data-mtab="heroes">${brawlIcon('card', 16)} BOHATEROWIE (${hCnt.own}/${hCnt.tot})</button>
        <button type="button" class="sc-wg-tab ${mainTab === 'helpers' ? 'active' : ''}" data-mtab="helpers">${brawlIcon('heart', 16)} POMOCNICY (${pCnt.own}/${pCnt.tot})</button>
      </div>
      <div class="sc-wg-body">${renderCharacterCards(pet, mainTab)}</div>`;

    overlay.querySelector('#sc-wg-back')?.addEventListener('click', () => { hapticTap(); finishClose(); });
    overlay.querySelector('#sc-wg-home')?.addEventListener('click', () => { hapticTap(); finishClose(); });
    overlay.querySelectorAll('[data-mtab]').forEach((b) => b.addEventListener('click', () => { hapticTap(); mainTab = b.dataset.mtab; render(); }));
    overlay.querySelectorAll('[data-char-id]').forEach((b) => b.addEventListener('click', () => openCharacterDetail(b.dataset.charGroup, b.dataset.charId)));
    hydratePortraits();
    staggerCards(overlay, '.sc-bcard');
  }

  render();
}