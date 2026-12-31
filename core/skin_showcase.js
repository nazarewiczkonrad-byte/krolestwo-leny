/**
 * Królestwo Leny v18.2 — Ekran Bohatera / Pomocnika 1:1 jak „JACKY” (Brawl Stars 2026)
 * Ostre ikony 2.5D HD (brawlIcon) zamiast systemowych emoji + Ulepszanie Mocy 1-11 + 3 Sloty + Rekordy
 */

import { clamp, loadPetState, savePetState } from './storage.js';
import { getUpgradeRequirements, ABILITY_UNLOCK_COSTS, RECORD_MILESTONES } from './economy.js';
import {
  RARITY_INFO, getCharMeta, getCharState, getCharacterRankInfo,
  selectActiveCharacter, unlockCharacter, upgradeCharacterPower,
  unlockCharacterAbility, claimRecordMilestone, unlockOrEquipSkin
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
  const s = document.createElement('style'); s.id = 'kl-sks-styles';
  s.textContent = `
    .sc-sks-ov { position:fixed; inset:0; z-index:10038; display:flex; flex-direction:column; color:#fff; background-color:#0753e0; background-image:var(--sc-pattern),radial-gradient(circle at 50% 42%,#36a8ff 0%,#0b5ce8 54%,#062c8a 100%); background-size:120px 120px,100% 100%; animation:scPatternDrift 18s linear infinite; overflow:hidden; box-sizing:border-box; }
    .sc-sks-top { flex:0 0 auto; display:flex; align-items:center; justify-content:space-between; gap:8px; padding:max(8px,env(safe-area-inset-top)) max(12px,env(safe-area-inset-right)) 6px max(12px,env(safe-area-inset-left)); z-index:5; }
    .sc-sks-main { position:relative; flex:1 1 0%; min-height:0; display:grid; grid-template-columns:minmax(190px,29%) 1fr minmax(215px,31%); align-items:center; gap:10px; padding:0 max(14px,env(safe-area-inset-right)) max(12px,env(safe-area-inset-bottom)) max(14px,env(safe-area-inset-left)); box-sizing:border-box; }
    .sc-sks-left { display:flex; flex-direction:column; align-items:flex-start; gap:7px; z-index:4; min-width:0; }
    .sc-sks-banner { background:linear-gradient(180deg,#ffe84d,#f59e0b); border:3px solid #090d1f; border-radius:8px; padding:4px 13px; transform:skewX(-10deg); box-shadow:0 4px 0 #090d1f; }
    .sc-sks-hero-name { font-family:var(--sc-font,system-ui); font-weight:800; font-size:clamp(1.25rem,3vw,1.9rem); line-height:0.95; text-transform:uppercase; color:#fff; text-shadow:0 2px 0 #090d1f; margin:0; transform:skewX(10deg); }
    .sc-sks-role { font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.7rem; color:#090d1f; text-transform:uppercase; transform:skewX(10deg); }
    .sc-sks-rar { display:inline-block; padding:2px 10px; border:2px solid #090d1f; border-radius:6px; transform:skewX(-10deg); font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.68rem; box-shadow:0 3px 0 #090d1f; }
    .sc-sks-rankbox { width:100%; max-width:210px; background:rgba(9,13,31,.76); border:2.5px solid #090d1f; border-radius:10px; padding:6px 9px; }
    .sc-sks-rankbar { height:8px; border-radius:5px; background:#0b122b; border:1.5px solid #090d1f; overflow:hidden; margin-top:4px; }
    .sc-sks-rankfill { height:100%; background:linear-gradient(90deg,#ffe84d,#fb923c); }
    .sc-sks-recs { display:flex; flex-wrap:wrap; gap:4px; max-width:220px; }
    .sc-sks-rec { appearance:none; border:1.5px solid #090d1f; border-radius:7px; padding:2px 6px; font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.6rem; background:#142047; color:#94a3b8; cursor:default; }
    .sc-sks-rec.ready { background:linear-gradient(180deg,#63f56e,#16a335); color:#052e16; cursor:pointer; animation:bsBobDrop 1.2s ease-in-out infinite; }
    .sc-sks-rec.done { background:#1e293b; color:#4ade80; opacity:.72; }
    .sc-sks-center { position:relative; width:100%; height:100%; min-height:190px; display:flex; flex-direction:column; align-items:center; justify-content:center; }
    .sc-sks-halo { position:absolute; width:min(52vh,320px); height:min(52vh,320px); border-radius:50%; background:radial-gradient(circle,rgba(165,243,255,.55) 0%,rgba(56,189,248,.18) 46%,rgba(255,255,255,0) 72%); pointer-events:none; }
    .sc-sks-sprite { position:relative; z-index:2; height:min(56vh,285px); width:auto; max-width:90%; object-fit:contain; filter:drop-shadow(0 8px 0 rgba(9,13,31,.4)); animation:scSksFloat 2.8s ease-in-out infinite; }
    .sc-sks-fallback { position:relative; z-index:2; font-size:clamp(4.6rem,14vh,6.6rem); line-height:1; filter:drop-shadow(0 8px 0 rgba(9,13,31,.5)); animation:scSksFloat 2.8s ease-in-out infinite; }
    @keyframes scSksFloat { 0%,100% { transform:translateY(0) scale(1); } 50% { transform:translateY(-6px) scale(1.02); } }
    .sc-sks-skinbar { position:relative; z-index:4; margin-top:6px; display:flex; align-items:center; gap:8px; }
    .sc-sks-skinlbl { display:inline-flex; align-items:center; gap:5px; padding:3px 11px; border-radius:8px; border:2px solid #090d1f; background:rgba(9,13,31,.82); font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.72rem; color:#ffe866; white-space:nowrap; }
    .sc-sks-arrow { appearance:none; position:absolute; top:48%; transform:translateY(-50%); z-index:6; width:36px; height:46px; border-radius:10px; border:2.5px solid #090d1f; background:linear-gradient(180deg,#2b54b8,#172f75); box-shadow:0 3.5px 0 #090d1f; display:flex; align-items:center; justify-content:center; cursor:pointer; }
    .sc-sks-arrow.l { left:0; } .sc-sks-arrow.r { right:0; } .sc-sks-arrow.r > svg { transform:rotate(180deg); }
    .sc-sks-right { display:flex; flex-direction:column; gap:7px; z-index:4; min-width:0; }
    .sc-sks-phead { background:#090d1f; color:#fff; border-radius:8px; padding:4px 10px; text-align:center; font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.84rem; }
    .sc-sks-phead span { color:#ffe84d; }
    .sc-sks-panel { background:linear-gradient(180deg,#152a68,#0d1b47); border:3px solid #090d1f; border-radius:14px; padding:9px 11px; box-shadow:0 4.5px 0 #090d1f,inset 0 2px 0 rgba(255,255,255,.22); display:flex; flex-direction:column; gap:5px; }
    .sc-sks-slots { display:flex; justify-content:center; gap:10px; }
    .sc-sks-slot { appearance:none; background:none; border:none; padding:0; display:flex; flex-direction:column; align-items:center; gap:2px; font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.56rem; color:#cbd5e1; cursor:pointer; }
    .sc-sks-slot:disabled { cursor:default; }
    .sc-sks-slot-circ { width:42px; height:42px; border-radius:50%; background:#0a1333; border:2.5px solid #090d1f; box-shadow:0 3px 0 #090d1f; display:flex; align-items:center; justify-content:center; }
    .sc-sks-slot.ready .sc-sks-slot-circ { border-color:#ffe84d; background:#2b3d7a; }
    .sc-sks-slot.on .sc-sks-slot-circ { background:linear-gradient(180deg,#4ade80,#15803d); }
    .sc-sks-slot.on.star .sc-sks-slot-circ { background:linear-gradient(180deg,#ffe84d,#e88d12); }
    .sc-sks-slot.on.hyper .sc-sks-slot-circ { background:linear-gradient(180deg,#f472b6,#7e22ce); }
    .sc-sks-super { background:#0c1536; border:2px solid #090d1f; border-radius:9px; padding:5px 8px; display:flex; align-items:center; gap:7px; }
    .sc-sks-cta { appearance:none; width:100%; min-height:42px; padding:4px 10px; border-radius:11px; font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.86rem; text-transform:uppercase; cursor:pointer; display:inline-flex; align-items:center; justify-content:center; gap:7px; }
    .sc-sks-cta:disabled { opacity:.52; cursor:not-allowed; }
    @media (max-height: 430px) {
      .sc-sks-main { grid-template-columns:minmax(168px,28%) 1fr minmax(205px,30%); gap:6px; }
      .sc-sks-panel { padding:6px 9px; gap:4px; }
      .sc-sks-slot-circ { width:34px; height:34px; }
      .sc-sks-cta { min-height:36px; font-size:0.78rem; }
    }
    @media (max-width: 560px) { .sc-sks-main { grid-template-columns:1fr; overflow-y:auto; } }
  `;
  document.head.appendChild(s);
}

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
        <div class="sc-wg-gem pp" id="sc-sks-pp"></div>
        <div class="sc-wg-gem" id="sc-sks-coins"></div>
        <div class="sc-wg-gem em" id="sc-sks-gems"></div>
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

  const leave = (goHome = false) => { if (closed) return; closed = true; overlay.remove(); if (goHome) onGoHome?.(); else onBackToGrid?.(); };

  function hydrateCenterArt(skin) {
    const box = overlay.querySelector('#sc-sks-art'); if (!box) return;
    box.innerHTML = `<div class="sc-sks-fallback">${skin.ico || meta.ico}</div>`;
    if (!skin.img) return;
    getCleanSpriteUrl(skin.img).then((url) => {
      if (closed || !url || !box.isConnected) return;
      box.innerHTML = `<img class="sc-sks-sprite" src="${url}" alt="${escapeHtml(skin.name)}" draggable="false" />`;
    });
  }

  function render() {
    const pet = loadPetState();
    const st = getCharState(pet, group, charId);
    const rar = RARITY_INFO[meta.rarity] || RARITY_INFO.starter;
    const rk = getCharacterRankInfo(st.trophies || 0);
    const activeId = group === 'helpers' ? pet.roster?.activeHelper : pet.roster?.activeHero;
    const isActive = st.unlocked && activeId === charId;
    const curSkin = meta.skins[skinIdx] || meta.skins[0];
    const skinOwned = curSkin.price === 0 || st.ownedSkins.includes(curSkin.id);
    const skinEq = st.unlocked && st.skin === curSkin.id;
    const upReq = st.unlocked ? getUpgradeRequirements(st.power) : null;
    const canUp = upReq !== null && (pet.coins || 0) >= upReq.coins && (pet.powerPoints || 0) >= upReq.pp;
    const powerBonus = Math.floor((st.power - 1) / 3);
    const claimedRec = new Set(pet.recordsClaimed || []);

    overlay.querySelector('#sc-sks-pp').innerHTML = `${brawlIcon('power', 16)} <span>${pet.powerPoints || 0}</span>`;
    overlay.querySelector('#sc-sks-coins').innerHTML = `${brawlIcon('coin', 16)} <span>${pet.coins || 0}</span>`;
    overlay.querySelector('#sc-sks-gems').innerHTML = `${brawlIcon('gem', 16)} <span>${pet.emeralds}</span>`;

    const leftBtn = st.unlocked
      ? `<button type="button" class="sc-sks-cta ${isActive ? 'sc-btn-blue' : 'sc-btn-yellow'}" id="sc-sks-select">${isActive ? '✓ WYBRANY W LOBBY' : 'WYBIERZ!'}</button>`
      : `<button type="button" class="sc-sks-cta ${pet.emeralds >= meta.unlockEmeralds ? 'sc-btn-green' : 'sc-btn-blue'}" id="sc-sks-unlock" ${pet.emeralds >= meta.unlockEmeralds ? '' : 'disabled'}>${brawlIcon('gem', 17)} ODBLOKUJ • ${meta.unlockEmeralds}</button>`;

    const recPills = st.unlocked ? `
      <div style="font-size:0.62rem;font-weight:800;color:#cbd5e1;">REKORDY (${st.wins} wygr.):</div>
      <div class="sc-sks-recs">
        ${RECORD_MILESTONES.map((m) => {
          const done = claimedRec.has(`${charId}:${m.wins}`);
          const ready = !done && st.wins >= m.wins;
          return `<button type="button" class="sc-sks-rec ${done ? 'done' : (ready ? 'ready' : '')}" ${ready ? `data-rec="${m.wins}"` : 'disabled'}>${done ? '✓' : (ready ? '!' : '')} ${m.wins}</button>`;
        }).join('')}
      </div>` : '';

    overlay.querySelector('#sc-sks-left').innerHTML = `
      <div class="sc-sks-banner">
        <h2 class="sc-sks-hero-name">${escapeHtml(meta.name)}</h2>
        <div class="sc-sks-role">${escapeHtml(meta.role)}</div>
      </div>
      <span class="sc-sks-rar" style="background:${rar.bg};color:${rar.col};">${rar.label}</span>
      <div class="sc-sks-rankbox">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;font-family:var(--sc-font,system-ui);font-weight:800;font-size:0.72rem;">
          <span style="display:inline-flex;align-items:center;gap:3px;color:${rk.rank.col};">${st.prestige ? `${brawlIcon('crown', 14)}<span>PRESTIŻ</span>` : escapeHtml(rk.rank.label)}</span>
          <span style="display:inline-flex;align-items:center;gap:3px;color:#ffe84d;">${brawlIcon('trophy', 14)}<span>${st.trophies}/${rk.max}</span>${st.winStreak >= 2 ? `<span>&bull;</span>${brawlIcon('flame', 13)}<span>${st.winStreak}</span>` : ''}</span>
        </div>
        <div class="sc-sks-rankbar"><div class="sc-sks-rankfill" style="width:${rk.pct}%;"></div></div>
      </div>
      ${recPills}
      ${leftBtn}`;

    const skinBar = overlay.querySelector('#sc-sks-skinbar');
    if (st.unlocked && !skinEq) {
      skinBar.innerHTML = skinOwned
        ? `<button type="button" class="sc-sks-cta sc-btn-yellow" style="min-height:34px;width:auto;padding:0 14px;font-size:0.76rem;" id="sc-sks-skinact">ZAŁÓŻ: ${escapeHtml(curSkin.name)}</button>`
        : `<button type="button" class="sc-sks-cta ${pet.emeralds >= curSkin.price ? 'sc-btn-green' : 'sc-btn-blue'}" style="min-height:34px;width:auto;padding:0 14px;font-size:0.76rem;" id="sc-sks-skinact" ${pet.emeralds >= curSkin.price ? '' : 'disabled'}>${brawlIcon('gem', 14)} KUP SKIN • ${curSkin.price}</button>`;
    } else {
      skinBar.innerHTML = `<span class="sc-sks-skinlbl">${skinEq ? `✓ ${escapeHtml(curSkin.name)} (${skinIdx + 1}/${meta.skins.length})` : `${brawlIcon('lock', 12)}<span>ODBLOKUJ POSTAĆ</span>`}</span>`;
    }

    const slotBtn = (slot, icon, label, cls) => {
      const rule = ABILITY_UNLOCK_COSTS[slot];
      const unlocked = st.unlocked && st[slot];
      const canBuy = st.unlocked && !unlocked && st.power >= rule.minPower && (pet.coins || 0) >= rule.coins;
      const lbl = unlocked
        ? `<span>${label} ✓</span>`
        : (st.power >= rule.minPower
          ? `<span style="display:inline-flex;align-items:center;gap:2px;">${brawlIcon('coin', 12)}<span>${rule.coins}</span></span>`
          : `<span>MOC ${rule.minPower}</span>`);
      return `<button type="button" class="sc-sks-slot ${unlocked ? `on ${cls}` : (canBuy ? 'ready' : '')}" data-ab="${slot}" ${canBuy ? '' : 'disabled'}>
        <div class="sc-sks-slot-circ">${brawlIcon(unlocked ? icon : 'lock', 18)}</div>
        ${lbl}
      </button>`;
    };

    const upBtn = !st.unlocked ? '' : (upReq === null
      ? `<div style="display:flex;align-items:center;justify-content:center;gap:5px;font-family:var(--sc-font,system-ui);font-weight:800;color:#ffe84d;font-size:0.84rem;">${brawlIcon('star', 16)}<span>MAKSYMALNA MOC (11/11)!</span></div>`
      : `<button type="button" class="sc-sks-cta ${canUp ? 'sc-btn-green' : 'sc-btn-blue'}" id="sc-sks-upgrade" ${canUp ? '' : 'disabled'}>
          <span style="display:inline-flex;align-items:center;gap:3px;color:${(pet.powerPoints || 0) >= upReq.pp ? '#fff' : '#fda4af'};">${brawlIcon('power', 16)}<span>${upReq.pp}</span></span>
          <span>+</span>
          <span style="display:inline-flex;align-items:center;gap:3px;color:${(pet.coins || 0) >= upReq.coins ? '#ffe84d' : '#fda4af'};">${brawlIcon('coin', 16)}<span>${upReq.coins}</span></span>
        </button>`);

    overlay.querySelector('#sc-sks-right').innerHTML = `
      <div class="sc-sks-phead">POZIOM MOCY <span>${st.power}</span> / 11</div>
      <div class="sc-sks-slots">
        ${slotBtn('gadget', 'bolt', 'GADŻET', '')}
        ${slotBtn('starPower', 'star', 'MOC ★', 'star')}
        ${slotBtn('hyperAura', 'crown', 'HIPER', 'hyper')}
      </div>
      <div class="sc-sks-panel">
        ${buildSegBar('ZWINNOŚĆ',  Math.min(5, meta.baseStats.agility + powerBonus), 'red')}
        ${buildSegBar('SKUPIENIE', Math.min(5, meta.baseStats.focus + powerBonus), 'green')}
        ${buildSegBar('SERCE',     Math.min(5, meta.baseStats.heart + powerBonus), 'blue')}
        <div class="sc-sks-super">
          ${brawlIcon('star', 18)}
          <div><div style="font-size:0.54rem;color:#ffe84d;font-family:var(--sc-font,system-ui);font-weight:800;">SUPER MOC</div><div style="font-size:0.72rem;font-family:var(--sc-font,system-ui);font-weight:800;">${escapeHtml(meta.superName)}</div></div>
        </div>
      </div>
      ${upBtn}`;

    hydrateCenterArt(curSkin);

    overlay.querySelector('#sc-sks-select')?.addEventListener('click', () => {
      const res = selectActiveCharacter(group, charId); if (!res.ok) return;
      hapticCloset(); if (isCloudConfigured()) syncPetState().catch(() => {});
      showFloatingBanner(`Wybrano: ${meta.name}!`, { icon: meta.ico }); onChanged?.(); render();
    });
    overlay.querySelector('#sc-sks-unlock')?.addEventListener('click', () => {
      const res = unlockCharacter(group, charId); if (!res.ok) return;
      hapticChest(); if (isCloudConfigured()) syncPetState().catch(() => {});
      showFloatingBanner(`Odblokowano: ${meta.name}!`, { icon: meta.ico }); onChanged?.(); render();
    });
    overlay.querySelector('#sc-sks-upgrade')?.addEventListener('click', () => {
      const res = upgradeCharacterPower(group, charId); if (!res.ok) return;
      hapticChest(); if (isCloudConfigured()) syncPetState().catch(() => {});
      showFloatingBanner(`${meta.name} → MOC ${res.newPower}!`, { icon: '⚡' }); onChanged?.(); render();
    });
    overlay.querySelectorAll('[data-ab]').forEach((b) => b.addEventListener('click', () => {
      const res = unlockCharacterAbility(group, charId, b.dataset.ab); if (!res.ok) return;
      hapticChest(); if (isCloudConfigured()) syncPetState().catch(() => {});
      showFloatingBanner('Odblokowano ulepszenie!', { icon: '⭐' }); onChanged?.(); render();
    }));
    overlay.querySelectorAll('[data-rec]').forEach((b) => b.addEventListener('click', () => {
      const res = claimRecordMilestone(group, charId, Number(b.dataset.rec)); if (!res) return;
      hapticChest(); if (isCloudConfigured()) syncPetState().catch(() => {});
      showFloatingBanner(res.milestone.label, { icon: '🏅' }); onChanged?.(); render();
    }));
    overlay.querySelector('#sc-sks-skinact')?.addEventListener('click', () => {
      const res = unlockOrEquipSkin(group, charId, curSkin.id); if (!res.ok) return;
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

export function openSkinShowcase({ item, onChanged = null, onBackToGrid = null, onGoHome = null } = {}) {
  if (!item) return;
  ensureShowcaseStyles();
  const siblings = SHOP_ITEMS.filter((x) => x.cat === item.cat);
  let curIdx = Math.max(0, siblings.findIndex((x) => x.id === item.id));
  const overlay = document.createElement('div'); overlay.className = 'sc-sks-ov';
  document.body.appendChild(overlay);
  const leave = (home) => { overlay.remove(); if (home) onGoHome?.(); else onBackToGrid?.(); };
  const render = () => {
    const pet = loadPetState(); const cur = siblings[curIdx] || item;
    const owned = cur.price === 0 || pet.ownedItems.includes(cur.id);
    const eq = isItemEquipped(pet, cur);
    const canBuy = !owned && pet.level >= cur.reqLvl && pet.emeralds >= cur.price;
    overlay.innerHTML = `<div class="sc-sks-top"><button type="button" class="sc-wg-navbtn" id="sc-old-back">${brawlIcon('back', 22)}</button><div class="sc-wg-gem em">${brawlIcon('gem', 16)} ${pet.emeralds}</div><button type="button" class="sc-wg-navbtn" id="sc-old-home">${brawlIcon('home', 22)}</button></div><div style="flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:16px;"><div style="font-size:5rem;">${cur.ico}</div><h2 class="sc-txt" style="margin:0;font-size:1.4rem;">${escapeHtml(cur.name)}</h2><div style="display:flex;gap:10px;">${owned ? `<button type="button" class="sc-sks-cta ${eq ? 'sc-btn-blue' : 'sc-btn-yellow'}" style="width:180px;" id="sc-old-eq">${eq ? '✓ AKTYWNE' : 'WYBIERZ!'}</button>` : `<button type="button" class="sc-sks-cta ${canBuy ? 'sc-btn-green' : 'sc-btn-blue'}" style="width:180px;" id="sc-old-buy" ${canBuy ? '' : 'disabled'}>${brawlIcon('gem', 16)} KUP • ${cur.price}</button>`}</div></div>`;
    overlay.querySelector('#sc-old-back')?.addEventListener('click', () => { hapticTap(); leave(false); });
    overlay.querySelector('#sc-old-home')?.addEventListener('click', () => { hapticTap(); leave(true); });
    overlay.querySelector('#sc-old-eq')?.addEventListener('click', () => { const p = loadPetState(); applyEquip(p, cur, true); savePetState(p, true); hapticCloset(); if (isCloudConfigured()) syncPetState().catch(() => {}); onChanged?.(); render(); });
    overlay.querySelector('#sc-old-buy')?.addEventListener('click', () => { const p = loadPetState(); if (p.emeralds < cur.price || p.level < cur.reqLvl) return; p.emeralds -= cur.price; p.ownedItems.push(cur.id); applyEquip(p, cur, false); savePetState(p, true); hapticChest(); if (isCloudConfigured()) syncPetState().catch(() => {}); onChanged?.(); render(); });
  };
  render();
}