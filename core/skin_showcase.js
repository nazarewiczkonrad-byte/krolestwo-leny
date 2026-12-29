/**
 * Królestwo Leny v10.0 — Pełnoekranowa „PRZYMIERZALNIA 3D” 1:1 jak „LOADED RICO” (Screen 3)
 * Krok 5 | Lewy tytuł i opis, 3D podgląd 360° z już założonym strojem, segmentowe paski mocy & strzałki ◀ ▶
 */

import { clamp, loadPetState, savePetState, loadParentConfig } from './storage.js';
import { SHOP_ITEMS, isItemEquipped, applyEquip } from './wardrobe_grid.js';
import { createThreeViewport } from './three_engine.js';
import { createThreeStage } from './three_stage.js';
import { createThreePet } from './three_pet.js';
import { createThreeWardrobe } from './three_wardrobe.js';
import { createThreeFx } from './three_fx.js';
import { brawlIcon } from './brawl_icons.js';
import { isCloudConfigured, syncPetState } from './cloud.js';
import { hapticTap, hapticChest, hapticCloset } from './haptics.js';
import { showFloatingBanner } from './ui_juice.js';

const RARITY_META = Object.freeze({
  common:    { label: 'ZWYKŁY',     col: '#4ade80', bg: '#14532d', stylePts: 2 },
  rare:      { label: 'RZADKI',     col: '#38bdf8', bg: '#0c4a6e', stylePts: 3 },
  epic:      { label: 'EPICKI',     col: '#c084fc', bg: '#4c1d95', stylePts: 4 },
  mythic:    { label: 'MITYCZNY',   col: '#fb7185', bg: '#881337', stylePts: 5 },
  legendary: { label: 'LEGENDARNY', col: '#ffe84d', bg: '#78350f', stylePts: 5 }
});

const CAT_DESC = Object.freeze({
  hat: 'Stylowa ozdoba głowy — błyszczy na podeście i w 3D Fotobudce!',
  wings: 'Magiczne skrzydełka, które delikatnie trzepoczą podczas zabawy!',
  hand: 'Wyjątkowy skarb trzymany w dużej prawej rękawicy bohatera!',
  aura: 'Rozświetlona aura krążąca wokół Mruczka na środku areny!',
  fur: 'Kompletny strój Brawlera z nowym kolorem futerka, kurtki i butów!',
  species: 'Odmień swojego dzielnego towarzysza w nowy gatunek 3D!',
  companion: 'Uroczy pomocnik krążący przy Mruczku na głównej scenie!',
  wallpaper: 'Zmień neonowy blask pierścienia wokół 3D sceny!',
  house: 'Rozbuduj tło i prestiż swojego Królestwa!',
  garden: 'Dodaj magiczną ozdobę do ogrodu za sceną!'
});

function escapeHtml(s) {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function buildSegBar(label, count, colorCls) {
  const filled = Math.round(clamp(count, 0, 5, 1));
  const segs = Array.from({ length: 5 }, (_, i) => `<span class="sc-stat-seg ${i < filled ? `on ${colorCls}` : ''}"></span>`).join('');
  return `<div class="sc-stat-row"><span class="sc-stat-lbl">${label}</span><div class="sc-stat-segs">${segs}</div></div>`;
}

function buildPreviewPet(basePet, item) {
  const clone = JSON.parse(JSON.stringify(basePet));
  clone.dayTimeTheme = 'night'; // Elektryczny błękit stadionu jak Screen 3!
  clone.isSleeping = false;
  clone.poopCount = 0;
  clone.dirtSpots = 0;
  applyEquip(clone, item, false);
  return clone;
}

function ensureShowcaseStyles() {
  if (document.getElementById('kl-sks-styles')) return;
  const s = document.createElement('style');
  s.id = 'kl-sks-styles';
  s.textContent = `
    .sc-sks-ov { position:fixed; inset:0; z-index:10038; display:flex; flex-direction:column; color:#fff; background-color:#0753e0; background-image:var(--sc-pattern),radial-gradient(circle at 50% 42%,#36a8ff 0%,#0b5ce8 54%,#062c8a 100%); background-size:120px 120px,100% 100%; animation:scPatternDrift 18s linear infinite; overflow:hidden; box-sizing:border-box; }
    .sc-sks-top { flex:0 0 auto; display:flex; align-items:center; justify-content:space-between; gap:8px; padding:max(8px,env(safe-area-inset-top)) max(12px,env(safe-area-inset-right)) 6px max(12px,env(safe-area-inset-left)); z-index:5; }
    .sc-sks-main { position:relative; flex:1 1 0%; min-height:0; display:grid; grid-template-columns:minmax(185px,27%) 1fr minmax(205px,29%); align-items:center; gap:8px; padding:0 max(14px,env(safe-area-inset-right)) max(12px,env(safe-area-inset-bottom)) max(14px,env(safe-area-inset-left)); box-sizing:border-box; }
    .sc-sks-left { display:flex; flex-direction:column; align-items:flex-start; gap:8px; z-index:4; min-width:0; }
    .sc-sks-hero-name { font-family:var(--sc-font,system-ui); font-size:clamp(1.3rem,3.1vw,2.05rem); line-height:0.98; font-weight:900; font-style:italic; text-transform:uppercase; color:#fff; text-shadow:-2.5px -2.5px 0 #090d1f,2.5px -2.5px 0 #090d1f,-2.5px 2.5px 0 #090d1f,2.5px 2.5px 0 #090d1f,0 5px 0 #090d1f; margin:0; }
    .sc-sks-rar { display:inline-block; padding:3px 12px; border:2.5px solid #090d1f; border-radius:6px; transform:skewX(-12deg); font-family:var(--sc-font,system-ui); font-size:0.74rem; font-weight:900; box-shadow:0 3px 0 #090d1f; }
    .sc-sks-lvlpill { display:inline-flex; align-items:center; gap:5px; padding:4px 10px; border-radius:8px; border:2.5px solid #090d1f; background:#0c1433; color:#ffe866; font-family:var(--sc-font,system-ui); font-size:0.76rem; box-shadow:0 3px 0 #090d1f; transform:skewX(-8deg); }
    .sc-sks-desc { margin:0; font-size:0.78rem; font-weight:800; color:#e6f2ff; line-height:1.32; text-shadow:0 1.5px 0 rgba(9,13,31,.8); }
    .sc-sks-center { position:relative; width:100%; height:100%; min-height:200px; display:flex; align-items:center; justify-content:center; }
    .sc-sks-stage { position:absolute; inset:-14px -10px -8px; touch-action:none; cursor:grab; }
    .sc-sks-stage:active { cursor:grabbing; }
    .sc-sks-arrow { appearance:none; position:absolute; top:50%; transform:translateY(-50%) skewX(-6deg); z-index:6; width:38px; height:52px; border-radius:11px; border:3px solid #090d1f; background:linear-gradient(180deg,#2b54b8,#172f75); box-shadow:0 4px 0 #090d1f; display:flex; align-items:center; justify-content:center; cursor:pointer; }
    .sc-sks-arrow.l { left:0; }
    .sc-sks-arrow.r { right:0; }
    .sc-sks-arrow.r > svg { transform:rotate(180deg); }
    .sc-sks-dots { position:absolute; bottom:4px; left:50%; transform:translateX(-50%); display:flex; gap:5px; z-index:5; pointer-events:none; }
    .sc-sks-dot { width:8px; height:8px; border-radius:50%; border:1.5px solid #090d1f; background:rgba(255,255,255,.35); }
    .sc-sks-dot.on { background:#ffe84d; transform:scale(1.25); }
    .sc-sks-right { display:flex; flex-direction:column; gap:8px; z-index:4; min-width:0; }
    .sc-sks-panel { background:linear-gradient(180deg,#152a68,#0d1b47); border:3.5px solid #090d1f; border-radius:14px; padding:9px 11px; box-shadow:0 5px 0 #090d1f,inset 0 2.5px 0 rgba(255,255,255,.22); display:flex; flex-direction:column; gap:6px; }
    .sc-sks-slots { display:flex; justify-content:center; gap:12px; }
    .sc-sks-slot { width:44px; height:44px; border-radius:50%; background:#0a1333; border:3px solid #090d1f; box-shadow:inset 0 2px 0 rgba(255,255,255,.18), 0 3px 0 #090d1f; display:flex; flex-direction:column; align-items:center; justify-content:center; font-size:1.25rem; }
    .sc-sks-cta { appearance:none; width:100%; height:48px; border-radius:12px; font-family:var(--sc-font,system-ui); font-size:1rem; font-weight:900; text-transform:uppercase; cursor:pointer; display:inline-flex; align-items:center; justify-content:center; gap:6px; transform:skewX(-7deg); }
    .sc-sks-cta > span { transform:skewX(7deg); display:inline-flex; align-items:center; gap:6px; }
    .sc-sks-cta:disabled { opacity:.52; cursor:not-allowed; }
    .sc-sks-fallback { width:100%; height:100%; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:8px; font-size:5rem; filter:drop-shadow(0 8px 0 rgba(9,13,31,.55)); }
    @media (max-height: 430px) {
      .sc-sks-main { grid-template-columns:minmax(150px,26%) 1fr minmax(185px,29%); gap:6px; }
      .sc-sks-panel { padding:7px 9px; gap:4px; }
      .sc-sks-slot { width:36px; height:36px; font-size:1rem; }
      .sc-sks-cta { height:42px; font-size:0.88rem; }
      .sc-sks-desc { font-size:0.72rem; }
    }
    @media (max-width: 560px) {
      .sc-sks-main { grid-template-columns:1fr; overflow-y:auto; }
      .sc-sks-center { min-height:220px; }
    }
  `;
  document.head.appendChild(s);
}

export function openSkinShowcase({ item, room = 'play', onChanged = null, onBackToGrid = null, onGoHome = null } = {}) {
  if (!item) return;
  ensureShowcaseStyles();

  const siblings = SHOP_ITEMS.filter((x) => x.cat === item.cat);
  let curIdx = Math.max(0, siblings.findIndex((x) => x.id === item.id));
  let viewport = null; let stage = null; let petRig = null; let wardrobe = null; let fx = null;
  let closed = false;

  const overlay = document.createElement('div');
  overlay.className = 'sc-sks-ov';
  overlay.innerHTML = `
    <div class="sc-sks-top">
      <button type="button" class="sc-wg-navbtn" id="sc-sks-back" aria-label="Wróć do Szatni">${brawlIcon('back', 22)}</button>
      <div class="sc-wg-gem"><span id="sc-sks-gems"></span></div>
      <button type="button" class="sc-wg-navbtn" id="sc-sks-home" aria-label="Wróć do Lobby">${brawlIcon('home', 22)}</button>
    </div>
    <div class="sc-sks-main">
      <div class="sc-sks-left" id="sc-sks-left"></div>
      <div class="sc-sks-center">
        <div class="sc-sks-stage" id="sc-sks-stage"></div>
        <button type="button" class="sc-sks-arrow l" id="sc-sks-prev" aria-label="Poprzedni">${brawlIcon('back', 18)}</button>
        <button type="button" class="sc-sks-arrow r" id="sc-sks-next" aria-label="Następny">${brawlIcon('back', 18)}</button>
        <div class="sc-sks-dots" id="sc-sks-dots"></div>
      </div>
      <div class="sc-sks-right" id="sc-sks-right"></div>
    </div>`;
  document.body.appendChild(overlay);

  const stageHost = overlay.querySelector('#sc-sks-stage');
  const getCurItem = () => siblings[curIdx] || item;

  const destroy3D = () => {
    if (viewport) { viewport.dispose(); viewport = null; }
    stage = null; petRig = null; wardrobe = null; fx = null;
  };

  const leave = (goHome = false) => {
    if (closed) return;
    closed = true;
    destroy3D();
    overlay.remove();
    if (goHome) onGoHome?.();
    else onBackToGrid?.();
  };

  const sync3DPreview = () => {
    const cur = getCurItem();
    const previewPet = buildPreviewPet(loadPetState(), cur);
    if (stage && petRig && wardrobe) {
      stage.syncState(previewPet, 'play');
      petRig.syncState(previewPet);
      wardrobe.syncState(previewPet, 'play');
    } else if (!viewport && stageHost) {
      stageHost.innerHTML = `<div class="sc-sks-fallback"><span>${cur.ico}</span></div>`;
    }
  };

  function renderPanels() {
    const pet = loadPetState();
    const cur = getCurItem();
    const rar = RARITY_META[cur.rarity] || RARITY_META.common;
    const owned = cur.price === 0 || pet.ownedItems.includes(cur.id);
    const equipped = isItemEquipped(pet, cur);
    const locked = !owned && pet.level < cur.reqLvl;
    const canBuy = !owned && !locked && pet.emeralds >= cur.price;

    overlay.querySelector('#sc-sks-gems').innerHTML = `${brawlIcon('gem', 17)} ${pet.emeralds}`;

    // Lewa strona (tytuł, rzadkość, opis, WYBIERZ / ZAŁÓŻ)
    const leftAction = owned
      ? `<button type="button" class="sc-sks-cta ${equipped ? 'sc-btn-blue' : 'sc-btn-yellow'}" id="sc-sks-equip"><span>${equipped ? '✓ ZAŁOŻONE' : 'WYBIERZ!'}</span></button>`
      : '';
    overlay.querySelector('#sc-sks-left').innerHTML = `
      <h2 class="sc-sks-hero-name">${escapeHtml(cur.name)}</h2>
      <span class="sc-sks-rar" style="background:${rar.bg};color:${rar.col};">${rar.label}</span>
      <span class="sc-sks-lvlpill">${brawlIcon('shield', 15)} WYMAGANY POZ. ${cur.reqLvl}</span>
      <p class="sc-sks-desc">${escapeHtml(CAT_DESC[cur.cat] || 'Wyjątkowy element stylu w Królestwie Leny!')}</p>
      ${leftAction}`;

    // Prawa strona (Poziom pupila, 2 sloty, 4 segmentowe paski mocy, KUP ZA 💎)
    const agScore = Math.max(1, 5 - Math.max(0, (pet.weightKg || 4) - 4));
    const trickCnt = pet.unlockedTricks?.length || 1;
    const rightAction = owned
      ? `<div style="text-align:center;font-family:var(--sc-font,system-ui);font-size:0.78rem;color:#6ff2a6;text-shadow:0 1.5px 0 #090d1f;">★ JUŻ W TWOJEJ SZATNI!</div>`
      : (locked
        ? `<button type="button" class="sc-sks-cta sc-btn-blue" disabled><span>${brawlIcon('lock', 18)} POZ. ${cur.reqLvl}</span></button>`
        : `<button type="button" class="sc-sks-cta ${canBuy ? 'sc-btn-green' : 'sc-btn-blue'}" id="sc-sks-buy" ${canBuy ? '' : 'disabled'}><span>${brawlIcon('gem', 18)} ${canBuy ? `KUP • ${cur.price}` : `${pet.emeralds}/${cur.price}`}</span></button>`);

    overlay.querySelector('#sc-sks-right').innerHTML = `
      <div class="sc-sks-panel">
        <div style="display:flex;justify-content:space-between;align-items:center;font-family:var(--sc-font,system-ui);font-size:0.78rem;color:#ffe84d;">
          <span>${escapeHtml(pet.petName.toUpperCase())}</span><span>POZ. ${pet.level}</span>
        </div>
        <div class="sc-sks-slots">
          <div class="sc-sks-slot" title="Odblokowane Sztuczki"><span>${brawlIcon('star', 22)}</span></div>
          <div class="sc-sks-slot" title="Sztuczki: ${trickCnt}/5"><span>${brawlIcon('potion', 22)}</span></div>
        </div>
      </div>
      <div class="sc-sks-panel">
        ${buildSegBar('RADOŚĆ',  Math.ceil((pet.mood || 80) / 20), 'red')}
        ${buildSegBar('ENERGIA', Math.ceil((pet.energy || 80) / 20), 'green')}
        ${buildSegBar('ZWINNY',  agScore, 'blue')}
        ${buildSegBar('STYL',    rar.stylePts, 'gold')}
      </div>
      ${rightAction}`;

    overlay.querySelector('#sc-sks-dots').innerHTML = siblings.slice(0, 8)
      .map((_, i) => `<span class="sc-sks-dot ${i === (curIdx % 8) ? 'on' : ''}"></span>`).join('');

    overlay.querySelector('#sc-sks-equip')?.addEventListener('click', () => {
      const p = loadPetState();
      applyEquip(p, cur, true);
      savePetState(p, true);
      if (isCloudConfigured()) syncPetState().catch(() => {});
      hapticCloset();
      viewport?.spinShowcase(10.5);
      fx?.triggerCelebration('levelup', cur.ico);
      showFloatingBanner(`${isItemEquipped(p, cur) ? 'Założono' : 'Zdjęto'}: ${cur.name}!`, { icon: cur.ico });
      onChanged?.();
      renderPanels();
    });

    overlay.querySelector('#sc-sks-buy')?.addEventListener('click', () => {
      const p = loadPetState();
      if (p.level < cur.reqLvl || p.emeralds < cur.price || p.ownedItems.includes(cur.id)) return;
      p.emeralds -= cur.price;
      p.ownedItems.push(cur.id);
      applyEquip(p, cur, false);
      savePetState(p, true);
      if (isCloudConfigured()) syncPetState().catch(() => {});
      hapticChest();
      viewport?.spinShowcase(13.0);
      fx?.triggerCelebration('levelup', cur.ico);
      showFloatingBanner(`Nowy skarb: ${cur.name}!`, { icon: cur.ico });
      onChanged?.();
      renderPanels();
    });

    sync3DPreview();
  }

  const shiftItem = (delta) => {
    if (siblings.length <= 1) return;
    hapticTap();
    curIdx = (curIdx + delta + siblings.length) % siblings.length;
    viewport?.spinShowcase(delta > 0 ? 7.5 : -7.5);
    renderPanels();
  };

  overlay.querySelector('#sc-sks-back')?.addEventListener('click', () => { hapticTap(); leave(false); });
  overlay.querySelector('#sc-sks-home')?.addEventListener('click', () => { hapticTap(); leave(true); });
  overlay.querySelector('#sc-sks-prev')?.addEventListener('click', () => shiftItem(-1));
  overlay.querySelector('#sc-sks-next')?.addEventListener('click', () => shiftItem(1));
  if (siblings.length <= 1) {
    overlay.querySelector('#sc-sks-prev').style.display = 'none';
    overlay.querySelector('#sc-sks-next').style.display = 'none';
  }

  renderPanels();

  const cfg = loadParentConfig();
  if (cfg.quality3d !== '2d') {
    createThreeViewport(stageHost, {
      quality: cfg.quality3d === 'high' ? 'high' : 'auto',
      fov: 31, cameraPos: [0, 1.38, 5.85], lookAt: [0, 1.0, 0],
      enableShadows: true, enableTurntable: true, mood: 'play'
    }).then((vp) => {
      if (closed) { vp?.dispose(); return; }
      if (!vp) return;
      viewport = vp;
      stage = createThreeStage(vp);
      petRig = createThreePet(vp);
      wardrobe = createThreeWardrobe(vp, petRig);
      fx = createThreeFx(vp, petRig);
      vp.spinShowcase(5.5);
      sync3DPreview();
      vp.addUpdateHook((dt, t) => {
        const previewPet = buildPreviewPet(loadPetState(), getCurItem());
        const pose = fx.update(dt, t, previewPet, 'play');
        stage.update(dt, t, 'play');
        petRig.update(dt, t, pose);
        wardrobe.update(dt, t, false);
      });
    }).catch(() => {});
  }
  void room;
}
