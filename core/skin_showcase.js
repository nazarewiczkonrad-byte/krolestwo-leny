/**
 * Królestwo Leny v12.2 — Ekran Bohatera / Pomocnika 1:1 jak „LEON” (Brawl Stars)
 * Poziom Mocy 1-11 za Monety | Całościowe Skiny i Odblokowanie za Emeraldy | Segmentowe paski mocy
 */

import { clamp, loadPetState, savePetState } from './storage.js';
import { getUpgradeCostForPower } from './economy.js';
import {
  RARITY_INFO, getCharMeta, getCharState, selectActiveCharacter,
  unlockCharacter, upgradeCharacterPower, unlockOrEquipSkin
} from './roster.js';
import { getCleanSpriteUrl } from './stage_25d.js';
import { SHOP_ITEMS, isItemEquipped, applyEquip } from './wardrobe_grid.js';
import { brawlIcon } from './brawl_icons.js';
import { isCloudConfigured, syncPetState } from './cloud.js';
import { hapticTap, hapticChest, hapticCloset } from './haptics.js';
import { showFloatingBanner } from './ui_juice.js';

function escapeHtml(s) {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function buildSegBar(label, count, colorCls) {
  const filled = Math.round(clamp(count, 1, 5, 1));
  const segs = Array.from({ length: 5 }, (_, i) => `<span class="sc-stat-seg ${i < filled ? `on ${colorCls}` : ''}"></span>`).join('');
  return `<div class="sc-stat-row"><span class="sc-stat-lbl">${label}</span><div class="sc-stat-segs">${segs}</div></div>`;
}

function ensureShowcaseStyles() {
  if (document.getElementById('kl-sks-styles')) return;
  const s = document.createElement('style');
  s.id = 'kl-sks-styles';
  s.textContent = `
    .sc-sks-ov { position:fixed; inset:0; z-index:10038; display:flex; flex-direction:column; color:#fff; background-color:#0753e0; background-image:var(--sc-pattern),radial-gradient(circle at 50% 42%,#36a8ff 0%,#0b5ce8 54%,#062c8a 100%); background-size:120px 120px,100% 100%; animation:scPatternDrift 18s linear infinite; overflow:hidden; box-sizing:border-box; }
    .sc-sks-top { flex:0 0 auto; display:flex; align-items:center; justify-content:space-between; gap:8px; padding:max(8px,env(safe-area-inset-top)) max(12px,env(safe-area-inset-right)) 6px max(12px,env(safe-area-inset-left)); z-index:5; }
    .sc-sks-main { position:relative; flex:1 1 0%; min-height:0; display:grid; grid-template-columns:minmax(180px,28%) 1fr minmax(210px,30%); align-items:center; gap:10px; padding:0 max(14px,env(safe-area-inset-right)) max(12px,env(safe-area-inset-bottom)) max(14px,env(safe-area-inset-left)); box-sizing:border-box; }
    .sc-sks-left { display:flex; flex-direction:column; align-items:flex-start; gap:8px; z-index:4; min-width:0; }
    .sc-sks-banner { background:linear-gradient(180deg,#ffe84d,#f59e0b); border:3.5px solid #090d1f; border-radius:8px; padding:5px 14px; transform:skewX(-10deg); box-shadow:0 4px 0 #090d1f; }
    .sc-sks-hero-name { font-family:var(--sc-font,system-ui); font-size:clamp(1.3rem,3.1vw,2rem); line-height:0.95; text-transform:uppercase; color:#fff; text-shadow:-2.5px -2.5px 0 #090d1f,2.5px -2.5px 0 #090d1f,-2.5px 2.5px 0 #090d1f,2.5px 2.5px 0 #090d1f,0 4px 0 #090d1f; margin:0; transform:skewX(10deg); }
    .sc-sks-role { font-family:var(--sc-font,system-ui); font-size:0.74rem; color:#090d1f; text-transform:uppercase; transform:skewX(10deg); }
    .sc-sks-rar { display:inline-block; padding:3px 12px; border:2.5px solid #090d1f; border-radius:6px; transform:skewX(-10deg); font-family:var(--sc-font,system-ui); font-size:0.74rem; box-shadow:0 3px 0 #090d1f; }
    .sc-sks-center { position:relative; width:100%; height:100%; min-height:200px; display:flex; flex-direction:column; align-items:center; justify-content:center; }
    .sc-sks-halo { position:absolute; width:min(52vh,320px); height:min(52vh,320px); border-radius:50%; background:radial-gradient(circle,rgba(165,243,255,.55) 0%,rgba(56,189,248,.18) 46%,rgba(255,255,255,0) 72%); pointer-events:none; }
    .sc-sks-sprite { position:relative; z-index:2; height:min(54vh,280px); width:auto; max-width:90%; object-fit:contain; filter:drop-shadow(0 8px 0 rgba(9,13,31,.4)); animation:scSksFloat 2.8s ease-in-out infinite; }
    .sc-sks-fallback { position:relative; z-index:2; font-size:clamp(4.6rem,14vh,6.6rem); line-height:1; filter:drop-shadow(0 8px 0 rgba(9,13,31,.5)); animation:scSksFloat 2.8s ease-in-out infinite; }
    @keyframes scSksFloat { 0%,100% { transform:translateY(0) scale(1); } 50% { transform:translateY(-7px) scale(1.02); } }
    .sc-sks-skinbar { position:relative; z-index:4; margin-top:6px; display:flex; align-items:center; gap:8px; }
    .sc-sks-skinlbl { padding:3px 11px; border-radius:8px; border:2.5px solid #090d1f; background:rgba(9,13,31,.82); font-family:var(--sc-font,system-ui); font-size:0.74rem; color:#ffe866; white-space:nowrap; }
    .sc-sks-arrow { appearance:none; position:absolute; top:48%; transform:translateY(-50%); z-index:6; width:38px; height:48px; border-radius:10px; border:3px solid #090d1f; background:linear-gradient(180deg,#2b54b8,#172f75); box-shadow:0 4px 0 #090d1f; display:flex; align-items:center; justify-content:center; cursor:pointer; }
    .sc-sks-arrow.l { left:0; }
    .sc-sks-arrow.r { right:0; }
    .sc-sks-arrow.r > svg { transform:rotate(180deg); }
    .sc-sks-right { display:flex; flex-direction:column; gap:8px; z-index:4; min-width:0; }
    .sc-sks-phead { background:#090d1f; color:#fff; border-radius:8px; padding:4px 10px; text-align:center; font-family:var(--sc-font,system-ui); font-size:0.86rem; letter-spacing:0.6px; }
    .sc-sks-phead span { color:#ffe84d; }
    .sc-sks-panel { background:linear-gradient(180deg,#152a68,#0d1b47); border:3.5px solid #090d1f; border-radius:14px; padding:9px 11px; box-shadow:0 5px 0 #090d1f,inset 0 2.5px 0 rgba(255,255,255,.22); display:flex; flex-direction:column; gap:6px; }
    .sc-sks-slots { display:flex; justify-content:center; gap:14px; }
    .sc-sks-slot { display:flex; flex-direction:column; align-items:center; gap:2px; font-family:var(--sc-font,system-ui); font-size:0.58rem; color:#cbd5e1; }
    .sc-sks-slot-circ { width:44px; height:44px; border-radius:50%; background:#0a1333; border:3px solid #090d1f; box-shadow:0 3px 0 #090d1f; display:flex; align-items:center; justify-content:center; }
    .sc-sks-slot.on .sc-sks-slot-circ { background:linear-gradient(180deg,#4ade80,#15803d); }
    .sc-sks-slot.on.star .sc-sks-slot-circ { background:linear-gradient(180deg,#ffe84d,#e88d12); }
    .sc-sks-super { background:#0c1536; border:2.5px solid #090d1f; border-radius:9px; padding:5px 8px; display:flex; align-items:center; gap:7px; }
    .sc-sks-cta { appearance:none; width:100%; height:44px; border-radius:11px; font-family:var(--sc-font,system-ui); font-size:0.94rem; text-transform:uppercase; cursor:pointer; display:inline-flex; align-items:center; justify-content:center; gap:6px; }
    .sc-sks-cta:disabled { opacity:.52; cursor:not-allowed; }
    @media (max-height: 430px) {
      .sc-sks-main { grid-template-columns:minmax(155px,27%) 1fr minmax(195px,30%); gap:6px; }
      .sc-sks-panel { padding:6px 9px; gap:4px; }
      .sc-sks-slot-circ { width:34px; height:34px; }
      .sc-sks-cta { height:38px; font-size:0.84rem; }
    }
    @media (max-width: 560px) { .sc-sks-main { grid-template-columns:1fr; overflow-y:auto; } }
  `;
  document.head.appendChild(s);
}

/**
 * Ekran Bohatera / Pomocnika 1:1 jak „LEON” (Poziom Mocy 1-11 + Skiny Całościowe)
 */
export function openCharacterShowcase({ group = 'heroes', charId = 'lena', onChanged = null, onBackToGrid = null, onGoHome = null } = {}) {
  const meta = getCharMeta(group, charId);
  if (!meta) return;
  ensureShowcaseStyles();

  let skinIdx = Math.max(0, meta.skins.findIndex((s) => s.id === getCharState(loadPetState(), group, charId).skin));
  let closed = false;

  const overlay = document.createElement('div');
  overlay.className = 'sc-sks-ov';
  overlay.innerHTML = `
    <div class="sc-sks-top">
      <button type="button" class="sc-wg-navbtn" id="sc-sks-back" aria-label="Wstecz">${brawlIcon('back', 22)}</button>
      <div class="sc-wg-currow">
        <div class="sc-wg-gem" id="sc-sks-coins"></div>
        <div class="sc-wg-gem" style="color:#6ee7b7;" id="sc-sks-gems"></div>
      </div>
      <button type="button" class="sc-wg-navbtn" id="sc-sks-home" aria-label="Lobby">${brawlIcon('home', 22)}</button>
    </div>
    <div class="sc-sks-main">
      <div class="sc-sks-left" id="sc-sks-left"></div>
      <div class="sc-sks-center">
        <div class="sc-sks-halo"></div>
        <div id="sc-sks-art" style="display:flex;align-items:center;justify-content:center;"></div>
        <div class="sc-sks-skinbar" id="sc-sks-skinbar"></div>
        ${meta.skins.length > 1 ? `<button type="button" class="sc-sks-arrow l" id="sc-sks-prev">${brawlIcon('back', 18)}</button><button type="button" class="sc-sks-arrow r" id="sc-sks-next">${brawlIcon('back', 18)}</button>` : ''}
      </div>
      <div class="sc-sks-right" id="sc-sks-right"></div>
    </div>`;
  document.body.appendChild(overlay);

  const leave = (goHome = false) => {
    if (closed) return;
    closed = true;
    overlay.remove();
    if (goHome) onGoHome?.();
    else onBackToGrid?.();
  };

  function hydrateCenterArt(skin) {
    const box = overlay.querySelector('#sc-sks-art');
    if (!box) return;
    box.innerHTML = `<div class="sc-sks-fallback">${skin.ico || meta.ico}</div>`;
    const candidates = [skin.img, skin.fallbackImg].filter(Boolean);
    const tryNext = (idx) => {
      if (closed || idx >= candidates.length) return;
      getCleanSpriteUrl(candidates[idx]).then((url) => {
        if (closed) return;
        if (url && box.isConnected) box.innerHTML = `<img class="sc-sks-sprite" src="${url}" alt="${escapeHtml(skin.name)}" draggable="false" />`;
        else tryNext(idx + 1);
      });
    };
    tryNext(0);
  }

  function render() {
    const pet = loadPetState();
    const st = getCharState(pet, group, charId);
    const rar = RARITY_INFO[meta.rarity] || RARITY_INFO.starter;
    const activeId = group === 'helpers' ? pet.roster?.activeHelper : pet.roster?.activeHero;
    const isActive = st.unlocked && activeId === charId;
    const curSkin = meta.skins[skinIdx] || meta.skins[0];
    const skinOwned = curSkin.price === 0 || st.ownedSkins.includes(curSkin.id);
    const skinEq = st.unlocked && st.skin === curSkin.id;
    const upCost = st.unlocked ? getUpgradeCostForPower(st.power) : null;
    const canUp = upCost !== null && (pet.coins || 0) >= upCost;
    const powerBonus = Math.floor((st.power - 1) / 3);

    overlay.querySelector('#sc-sks-coins').innerHTML = `${brawlIcon('coin', 17)} ${pet.coins || 0}`;
    overlay.querySelector('#sc-sks-gems').innerHTML = `${brawlIcon('gem', 17)} ${pet.emeralds}`;

    // Lewa kolumna (jak LEON: nazwa w żółtej wstędze, rola, rzadkość, WYBIERZ / ODBLOKUJ)
    const leftBtn = st.unlocked
      ? `<button type="button" class="sc-sks-cta ${isActive ? 'sc-btn-blue' : 'sc-btn-yellow'}" id="sc-sks-select">${isActive ? '✓ WYBRANY W LOBBY' : 'WYBIERZ DO LOBBY!'}</button>`
      : `<button type="button" class="sc-sks-cta ${pet.emeralds >= meta.unlockEmeralds ? 'sc-btn-green' : 'sc-btn-blue'}" id="sc-sks-unlock" ${pet.emeralds >= meta.unlockEmeralds ? '' : 'disabled'}>${brawlIcon('gem', 18)} ODBLOKUJ • ${meta.unlockEmeralds}</button>`;

    overlay.querySelector('#sc-sks-left').innerHTML = `
      <div class="sc-sks-banner">
        <h2 class="sc-sks-hero-name">${escapeHtml(meta.name)}</h2>
        <div class="sc-sks-role">${escapeHtml(meta.role)}</div>
      </div>
      <span class="sc-sks-rar" style="background:${rar.bg};color:${rar.col};">${rar.label}</span>
      <div style="font-size:0.78rem;color:#e0ecff;font-weight:800;">Skin: <strong style="color:#ffe84d;">${escapeHtml(curSkin.name)}</strong> (${skinIdx + 1}/${meta.skins.length})</div>
      ${leftBtn}`;

    // Pod postacią: akcja dla całościowego Skina (jeśli oglądamy inny niż założony)
    const skinBar = overlay.querySelector('#sc-sks-skinbar');
    if (st.unlocked && !skinEq) {
      skinBar.innerHTML = skinOwned
        ? `<button type="button" class="sc-sks-cta sc-btn-yellow" style="height:34px;width:auto;padding:0 14px;font-size:0.76rem;" id="sc-sks-skinact">ZAŁÓŻ SKIN</button>`
        : `<button type="button" class="sc-sks-cta ${pet.emeralds >= curSkin.price ? 'sc-btn-green' : 'sc-btn-blue'}" style="height:34px;width:auto;padding:0 14px;font-size:0.76rem;" id="sc-sks-skinact" ${pet.emeralds >= curSkin.price ? '' : 'disabled'}>${brawlIcon('gem', 15)} KUP SKIN • ${curSkin.price}</button>`;
    } else {
      skinBar.innerHTML = `<span class="sc-sks-skinlbl">${skinEq ? '✓ AKTYWNY SKIN' : `${brawlIcon('lock', 12)} NAJPIERW ODBLOKUJ POSTAĆ`}</span>`;
    }

    // Prawa kolumna (1:1 jak LEON: POWER LEVEL, GADGET/STAR POWER, 3 paski, SUPER, ULEPSZ za Monety!)
    const hasGadget = st.unlocked && st.power >= 5;
    const hasStarPow = st.unlocked && st.power >= 9;
    const upBtn = !st.unlocked
      ? ''
      : (upCost === null
        ? `<div style="text-align:center;font-family:var(--sc-font,system-ui);color:#ffe84d;font-size:0.86rem;">★ MAKSYMALNA MOC (11/11)!</div>`
        : `<button type="button" class="sc-sks-cta ${canUp ? 'sc-btn-green' : 'sc-btn-blue'}" id="sc-sks-upgrade" ${canUp ? '' : 'disabled'}>${brawlIcon('coin', 19)} ULEPSZ MOC • ${upCost}</button>`);

    overlay.querySelector('#sc-sks-right').innerHTML = `
      <div class="sc-sks-phead">POZIOM MOCY <span>${st.power}</span> / 11</div>
      <div class="sc-sks-slots">
        <div class="sc-sks-slot ${hasGadget ? 'on' : ''}">
          <div class="sc-sks-slot-circ">${brawlIcon(hasGadget ? 'bolt' : 'lock', 20)}</div>
          <span>GADŻET ${hasGadget ? '✓' : 'MOC 5'}</span>
        </div>
        <div class="sc-sks-slot star ${hasStarPow ? 'on' : ''}">
          <div class="sc-sks-slot-circ">${brawlIcon(hasStarPow ? 'star' : 'lock', 20)}</div>
          <span>MOC ★ ${hasStarPow ? '✓' : 'MOC 9'}</span>
        </div>
      </div>
      <div class="sc-sks-panel">
        ${buildSegBar('ZWINNOŚĆ',  Math.min(5, meta.baseStats.agility + powerBonus), 'red')}
        ${buildSegBar('SKUPIENIE', Math.min(5, meta.baseStats.focus + powerBonus), 'green')}
        ${buildSegBar('SERCE',     Math.min(5, meta.baseStats.heart + powerBonus), 'blue')}
        <div class="sc-sks-super">
          ${brawlIcon('star', 20)}
          <div><div style="font-size:0.56rem;color:#ffe84d;font-family:var(--sc-font,system-ui);">SUPER MOC</div><div style="font-size:0.74rem;font-family:var(--sc-font,system-ui);">${escapeHtml(meta.superName)}</div></div>
        </div>
      </div>
      ${upBtn}`;

    hydrateCenterArt(curSkin);

    overlay.querySelector('#sc-sks-select')?.addEventListener('click', () => {
      const res = selectActiveCharacter(group, charId);
      if (!res.ok) return;
      hapticCloset(); if (isCloudConfigured()) syncPetState().catch(() => {});
      showFloatingBanner(`Wybrano: ${meta.name}!`, { icon: meta.ico });
      onChanged?.(); render();
    });
    overlay.querySelector('#sc-sks-unlock')?.addEventListener('click', () => {
      const res = unlockCharacter(group, charId);
      if (!res.ok) return;
      hapticChest(); if (isCloudConfigured()) syncPetState().catch(() => {});
      showFloatingBanner(`Odblokowano: ${meta.name}!`, { icon: meta.ico });
      onChanged?.(); render();
    });
    overlay.querySelector('#sc-sks-upgrade')?.addEventListener('click', () => {
      const res = upgradeCharacterPower(group, charId);
      if (!res.ok) return;
      hapticChest(); if (isCloudConfigured()) syncPetState().catch(() => {});
      showFloatingBanner(`${meta.name} → MOC ${res.newPower}!`, { icon: '⚡' });
      onChanged?.(); render();
    });
    overlay.querySelector('#sc-sks-skinact')?.addEventListener('click', () => {
      const res = unlockOrEquipSkin(group, charId, curSkin.id);
      if (!res.ok) return;
      if (res.bought) hapticChest(); else hapticCloset();
      if (isCloudConfigured()) syncPetState().catch(() => {});
      showFloatingBanner(`${res.bought ? 'Kupiono' : 'Założono'}: ${curSkin.name}!`, { icon: curSkin.ico || meta.ico });
      onChanged?.(); render();
    });
  }

  overlay.querySelector('#sc-sks-back')?.addEventListener('click', () => { hapticTap(); leave(false); });
  overlay.querySelector('#sc-sks-home')?.addEventListener('click', () => { hapticTap(); leave(true); });
  overlay.querySelector('#sc-sks-prev')?.addEventListener('click', () => { hapticTap(); skinIdx = (skinIdx - 1 + meta.skins.length) % meta.skins.length; render(); });
  overlay.querySelector('#sc-sks-next')?.addEventListener('click', () => { hapticTap(); skinIdx = (skinIdx + 1) % meta.skins.length; render(); });

  render();
}

/**
 * Zachowana lekka przymierzalnia dla przedmiotów pokoju / areny / zamku (kompatybilność wsteczna)
 */
export function openSkinShowcase({ item, onChanged = null, onBackToGrid = null, onGoHome = null } = {}) {
  if (!item) return;
  ensureShowcaseStyles();
  const siblings = SHOP_ITEMS.filter((x) => x.cat === item.cat);
  let curIdx = Math.max(0, siblings.findIndex((x) => x.id === item.id));
  const overlay = document.createElement('div');
  overlay.className = 'sc-sks-ov';
  document.body.appendChild(overlay);

  const leave = (home) => { overlay.remove(); if (home) onGoHome?.(); else onBackToGrid?.(); };
  const render = () => {
    const pet = loadPetState(); const cur = siblings[curIdx] || item;
    const owned = cur.price === 0 || pet.ownedItems.includes(cur.id);
    const eq = isItemEquipped(pet, cur);
    const canBuy = !owned && pet.level >= cur.reqLvl && pet.emeralds >= cur.price;
    overlay.innerHTML = `
      <div class="sc-sks-top">
        <button type="button" class="sc-wg-navbtn" id="sc-old-back">${brawlIcon('back', 22)}</button>
        <div class="sc-wg-gem" style="color:#6ee7b7;">${brawlIcon('gem', 17)} ${pet.emeralds}</div>
        <button type="button" class="sc-wg-navbtn" id="sc-old-home">${brawlIcon('home', 22)}</button>
      </div>
      <div style="flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:16px;">
        <div style="font-size:5.4rem;">${cur.ico}</div>
        <h2 class="sc-txt" style="margin:0;font-size:1.5rem;">${escapeHtml(cur.name)}</h2>
        <div style="display:flex;gap:10px;">
          ${siblings.length > 1 ? `<button type="button" class="sc-wg-navbtn" id="sc-old-prev">${brawlIcon('back', 18)}</button>` : ''}
          ${owned
            ? `<button type="button" class="sc-sks-cta ${eq ? 'sc-btn-blue' : 'sc-btn-yellow'}" style="width:190px;" id="sc-old-eq">${eq ? '✓ AKTYWNE' : 'WYBIERZ!'}</button>`
            : `<button type="button" class="sc-sks-cta ${canBuy ? 'sc-btn-green' : 'sc-btn-blue'}" style="width:190px;" id="sc-old-buy" ${canBuy ? '' : 'disabled'}>${brawlIcon('gem', 17)} KUP • ${cur.price}</button>`}
          ${siblings.length > 1 ? `<button type="button" class="sc-wg-navbtn" id="sc-old-next" style="transform:rotate(180deg);">${brawlIcon('back', 18)}</button>` : ''}
        </div>
      </div>`;
    overlay.querySelector('#sc-old-back')?.addEventListener('click', () => { hapticTap(); leave(false); });
    overlay.querySelector('#sc-old-home')?.addEventListener('click', () => { hapticTap(); leave(true); });
    overlay.querySelector('#sc-old-prev')?.addEventListener('click', () => { hapticTap(); curIdx = (curIdx - 1 + siblings.length) % siblings.length; render(); });
    overlay.querySelector('#sc-old-next')?.addEventListener('click', () => { hapticTap(); curIdx = (curIdx + 1) % siblings.length; render(); });
    overlay.querySelector('#sc-old-eq')?.addEventListener('click', () => {
      const p = loadPetState(); applyEquip(p, cur, true); savePetState(p, true); hapticCloset();
      if (isCloudConfigured()) syncPetState().catch(() => {}); onChanged?.(); render();
    });
    overlay.querySelector('#sc-old-buy')?.addEventListener('click', () => {
      const p = loadPetState(); if (p.emeralds < cur.price || p.level < cur.reqLvl) return;
      p.emeralds -= cur.price; p.ownedItems.push(cur.id); applyEquip(p, cur, false); savePetState(p, true); hapticChest();
      if (isCloudConfigured()) syncPetState().catch(() => {}); onChanged?.(); render();
    });
  };
  render();
}
