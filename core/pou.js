/**
 * Królestwo Leny v12.0 — Lobby Brawl Stars 1:1 (Ciemne kafelki, Złoty Karnet, Brak kolizji!)
 * Automatyczny fallback 2.5D -> 3D | Pełnoekranowa Szatnia + Przymierzalnia
 */

import {
  loadPetState, savePetState, openDailyMysteryBox, loadUiState,
  waterGardenPlant, saveRoomDecorPos, DROP_SHARDS_NEEDED
} from './storage.js';
import {
  FOOD_CATALOG, MAGIC_TREATS, getMagicTreatById, getFoodEffectivePrice,
  applyLazyNeedsDecay, feedPet, finishPetBath, cleanOnePoop,
  togglePetSleep, tickActiveSleepBoost, recordBallBounce
} from './needs.js';
import { mountStage25D } from './stage_25d.js';
import { mountWorld3D } from './three_world.js';
import { resumeAllThreeViewports } from './three_engine.js';
import { openStarDropModal } from './drops.js';
import { openAlchemyModal } from './alchemy.js';
import { openPhotoBoothModal } from './photobooth.js';
import { getActivePlayerCard, openPlayerCardEditor } from './playercard.js';
import { getSeasonProgress } from './season.js';
import { openWardrobeGrid, SHOP_CATEGORIES, SHOP_ITEMS } from './wardrobe_grid.js';
import { openSkinShowcase } from './skin_showcase.js';
import { brawlIcon } from './brawl_icons.js';
import { isCloudConfigured, syncPetState } from './cloud.js';
import { openModeChoiceModal } from './modegate.js';
import { hapticTap, hapticPou, hapticPurr, hapticChest } from './haptics.js';
import { animateCountUp, flyTokensToTarget } from './ui_juice.js';

export { SHOP_CATEGORIES, SHOP_ITEMS };

const DAY_CYCLE = Object.freeze(['sunset', 'day', 'night']);
const TRICK_BTNS = Object.freeze([
  { id: 'spin', ico: '🌀', label: 'Obrót' }, { id: 'flip', ico: '🤸', label: 'Fikołek' },
  { id: 'dance', ico: '💃', label: 'Taniec' }, { id: 'wink_heart', ico: '😉', label: 'Serduszko' },
  { id: 'juggle', ico: '🤹', label: 'Żonglerka' }
]);

export const LEVEL_MILESTONES = Object.freeze([
  { level: 2, title: '⭐ +3 Odłamki Dropu + 25 💎', emeralds: 25, shards: 3, grantDrop: false },
  { level: 5, title: '🌟 Gwiezdny Drop 3D + 40 💎', emeralds: 40, shards: 0, grantDrop: true },
  { level: 8, title: '⭐ +4 Odłamki Dropu + 50 💎', emeralds: 50, shards: 4, grantDrop: false },
  { level: 10, title: '🌟 Gwiezdny Drop 3D + 80 💎', emeralds: 80, shards: 0, grantDrop: true },
  { level: 15, title: '🌟 Gwiezdny Drop 3D + 110 💎', emeralds: 110, shards: 0, grantDrop: true },
  { level: 20, title: '🌟 Epicki Drop 3D + 150 💎', emeralds: 150, shards: 0, grantDrop: true },
  { level: 25, title: '🌟 Mityczny Drop 3D + 200 💎', emeralds: 200, shards: 0, grantDrop: true },
  { level: 30, title: '👑 Złota Korona + Drop 3D!', emeralds: 220, shards: 0, grantDrop: true, unlockItem: 'hat_crown' },
  { level: 40, title: '🌟 Aura Legendy + Drop 3D!', emeralds: 300, shards: 0, grantDrop: true, unlockItem: 'aura_legend' },
  { level: 50, title: '🏆 Legenda Królestwa + 500 💎!', emeralds: 500, shards: 0, grantDrop: true }
]);

export function getMasterTitle(level) {
  if (level >= 50) return '👑 Legenda Królestwa';
  if (level >= 40) return '🌟 Królowa Gwiazd';
  if (level >= 30) return '💎 Strażniczka Emeraldów';
  if (level >= 20) return '🏰 Księżniczka Fuzji';
  if (level >= 10) return '✨ Odkrywczyni Wysp';
  if (level >= 5) return '⭐ Młoda Bohaterka';
  return '🌱 Mała Odkrywczyni';
}

function needColor(v) { return v >= 65 ? '#4ade80' : (v >= 40 ? '#facc15' : '#fb7185'); }
function getAgilityBadge(pet) {
  const p = Math.max(0, (pet?.weightKg || 4) - 4);
  return p === 0 ? { text: 'ZWINNY', ico: 'bolt', chubby: false } : { text: `PĄCZUŚ ×${p}`, ico: 'heart', chubby: true };
}
function syncCloudQuiet() { if (isCloudConfigured()) syncPetState().catch(() => {}); }

export function renderKingdomView(container, callbacks = {}) {
  if (!container) return () => {};
  let room = 'play'; let worldCtrl = null; let sleepInterval = null;
  let tricksOpen = false;
  let cachedPet = applyLazyNeedsDecay(loadPetState());
  let displayedEmeralds = cachedPet.emeralds || 0;

  const refreshPet = () => { cachedPet = loadPetState(); return cachedPet; };
  const launchGym = () => { hapticTap(); if (callbacks.onStartGymWorkout) callbacks.onStartGymWorkout(); else callbacks.onGoToGames?.(); };
  const goRewards = (tab = 'tasks') => { hapticTap(); callbacks.onGoToRewards?.(tab); };

  function handleWaterPlant() {
    const res = waterGardenPlant(); if (!res) return;
    if (res.bloomedSpecies) { hapticChest(); worldCtrl?.triggerPlantBloom(); flyTokensToTarget({ toEl: container.querySelector('#bs-emeralds'), icon: '💎', count: 6 }); }
    else { hapticPou(); worldCtrl?.triggerCelebration('clean', '💧'); }
    syncCloudQuiet(); callbacks.onStateChanged?.(); renderHud();
  }

  function openFullWardrobe() {
    hapticTap();
    let wardrobeMutated = false;
    openWardrobeGrid({
      room,
      onChanged: () => { wardrobeMutated = true; callbacks.onStateChanged?.(); },
      onOpenShowcase: (item, { returnToGrid, onChanged }) => {
        openSkinShowcase({
          item, room,
          onChanged: () => { wardrobeMutated = true; onChanged?.(); },
          onBackToGrid: returnToGrid,
          onGoHome: () => { resumeAllThreeViewports(); renderHud(); if (wardrobeMutated) worldCtrl?.triggerSkinShowcase(); }
        });
      },
      onClose: ({ mutated }) => {
        renderHud();
        if (mutated || wardrobeMutated) worldCtrl?.triggerSkinShowcase();
      }
    });
  }

  function renderHud() {
    const pet = refreshPet(); const ui = loadUiState(); const gMode = ui.glassesMode || 'dichoptic';
    const card = getActivePlayerCard(pet);
    container.querySelector('#bs-profile').style.borderColor = card.frameObj.bd;
    container.querySelector('#bs-prof-av').textContent = card.avatar;
    container.querySelector('#bs-prof-name').textContent = `LENA • ${pet.petName}`;
    container.querySelector('#bs-prof-sub').innerHTML = `${brawlIcon('star', 13)} POZ. ${pet.level} &bull; ${brawlIcon('trophy', 13)} ${card.totalStars}`;

    const emNum = container.querySelector('#bs-em-num');
    if (pet.emeralds !== displayedEmeralds) { animateCountUp(emNum, displayedEmeralds, pet.emeralds); displayedEmeralds = pet.emeralds; }
    else emNum.textContent = String(pet.emeralds);

    const ag = getAgilityBadge(pet); const agBtn = container.querySelector('#bs-agility');
    agBtn.classList.toggle('chub', ag.chubby);
    agBtn.innerHTML = `<span style="display:inline-flex;align-items:center;gap:4px;">${brawlIcon(ag.ico, 17)} ${ag.text}</span>`;

    const glName = gMode === 'patch' ? 'patch' : (gMode === 'normal' ? 'glasses_normal' : 'glasses');
    container.querySelector('#bs-glasses span').innerHTML = brawlIcon(glName, 24);

    const needsEl = container.querySelector('#bs-needs');
    const needs = [
      { r: 'play', ico: 'heart', val: pet.mood }, { r: 'kitchen', ico: 'apple', val: pet.hunger },
      { r: 'bath', ico: 'bubble', val: pet.hygiene, warn: (pet.poopCount || 0) > 0 }, { r: 'sleep', ico: 'bolt', val: Math.round(pet.energy) }
    ];
    needsEl.innerHTML = needs.map((n) => `
      <button type="button" class="bs-need-btn ${room === n.r ? 'active' : ''}" data-room="${n.r}">
        ${n.warn ? '<span class="bs-tag-ribbon red" style="top:-3px;right:-3px;padding:0 3px;">!</span>' : ''}
        <span>${brawlIcon(n.ico, 19)}</span>
        <div class="bs-need-bar"><div class="bs-need-fill" style="width:${n.val}%;background:${needColor(n.val)};"></div></div>
      </button>`).join('');
    needsEl.querySelectorAll('[data-room]').forEach((b) => b.addEventListener('click', () => { hapticTap(); room = b.dataset.room; renderHud(); }));

    // Lewa kolumna: 3 czyste ciemne kafelki Brawl Stars (SZATNIA, NAGRODY, ELIKSIR)
    const canBuyAny = SHOP_ITEMS.some((it) => !pet.ownedItems.includes(it.id) && pet.level >= it.reqLvl && pet.emeralds >= it.price);
    const leftSide = container.querySelector('#bs-side-left');
    leftSide.innerHTML = `
      <button type="button" class="bs-tile ${canBuyAny ? 'accent-gold' : ''}" id="bs-btn-shop">${canBuyAny ? '<span class="sc-ribbon-new">NOWE</span>' : ''}<span class="bs-tile-ico">${brawlIcon('wardrobe', 31)}</span><span class="bs-tile-lbl bs-txt">SZATNIA</span></button>
      <button type="button" class="bs-tile" id="bs-btn-rewards"><span class="bs-tile-ico">${brawlIcon('card', 31)}</span><span class="bs-tile-lbl bs-txt">NAGRODY</span></button>
      <button type="button" class="bs-tile" id="bs-btn-alchemy"><span class="bs-tile-ico">${brawlIcon('potion', 31)}</span><span class="bs-tile-lbl bs-txt">ELIKSIR</span></button>`;
    leftSide.querySelector('#bs-btn-shop')?.addEventListener('click', openFullWardrobe);
    leftSide.querySelector('#bs-btn-rewards')?.addEventListener('click', () => goRewards('tasks'));
    leftSide.querySelector('#bs-btn-alchemy')?.addEventListener('click', () => {
      hapticTap();
      openAlchemyModal({ onDrink: (res) => { worldCtrl?.triggerTrick(res.recipe.trick || 'spin'); worldCtrl?.triggerCelebration('levelup', res.recipe.ico); renderHud(); }, onStateChanged: () => { callbacks.onStateChanged?.(); renderHud(); } });
    });

    // Prawa kolumna: 3 czyste ciemne kafelki (FOTKA, RUCH, PODLEJ/ARENA) — ZERO uciętego 🌀!
    const waterDrops = pet.gardenPlant?.waterDrops || 0;
    const skyIcon = (pet.dayTimeTheme || 'sunset') === 'day' ? 'sun' : ((pet.dayTimeTheme || 'sunset') === 'night' ? 'star' : 'moon');
    const rightSide = container.querySelector('#bs-side-right');
    rightSide.innerHTML = `
      <button type="button" class="bs-tile" id="bs-btn-photo"><span class="bs-tile-ico">${brawlIcon('camera', 31)}</span><span class="bs-tile-lbl bs-txt">FOTKA</span></button>
      <button type="button" class="bs-tile ${ag.chubby ? 'accent-green' : ''}" id="bs-btn-gym">${ag.chubby ? '<span class="sc-ribbon-new sc-ribbon-hot">+⚡</span>' : ''}<span class="bs-tile-ico">${brawlIcon('gym', 31)}</span><span class="bs-tile-lbl bs-txt">RUCH</span></button>
      ${room === 'play' && waterDrops > 0
        ? `<button type="button" class="bs-tile accent-green" id="bs-btn-water"><span class="sc-ribbon-new sc-ribbon-hot">${waterDrops}</span><span class="bs-tile-ico">${brawlIcon('water', 31)}</span><span class="bs-tile-lbl bs-txt">PODLEJ</span></button>`
        : `<button type="button" class="bs-tile" id="bs-btn-day"><span class="bs-tile-ico">${brawlIcon(skyIcon, 31)}</span><span class="bs-tile-lbl bs-txt">ARENA</span></button>`}`;
    rightSide.querySelector('#bs-btn-photo')?.addEventListener('click', () => { hapticTap(); openPhotoBoothModal({ captureFn: () => worldCtrl?.captureSnapshotDataUrl?.(), triggerPoseFn: () => worldCtrl?.triggerTrick('wink_heart') }); });
    rightSide.querySelector('#bs-btn-gym')?.addEventListener('click', launchGym);
    rightSide.querySelector('#bs-btn-water')?.addEventListener('click', handleWaterPlant);
    rightSide.querySelector('#bs-btn-day')?.addEventListener('click', () => {
      hapticTap(); const p = loadPetState(); p.dayTimeTheme = DAY_CYCLE[(DAY_CYCLE.indexOf(p.dayTimeTheme || 'sunset') + 1) % DAY_CYCLE.length];
      savePetState(p, true); syncCloudQuiet(); renderHud();
    });

    // Dyskretny wachlarz sztuczek przy postaci (1:1 jak przycisk poz/wieszaka!)
    const unlockedTricks = pet.unlockedTricks || ['spin'];
    const tricksFab = container.querySelector('#bs-tricks-fab');
    if (tricksFab) {
      tricksFab.innerHTML = `
        <div class="bs-tricks-fan ${tricksOpen ? 'open' : ''}">
          ${TRICK_BTNS.filter((t) => unlockedTricks.includes(t.id)).map((t) => `<button type="button" class="bs-trick-mini" data-trick="${t.id}" title="${t.label}">${t.ico}</button>`).join('')}
        </div>
        <button type="button" class="bs-trick-toggle" id="bs-trick-toggle" aria-label="Sztuczki">${brawlIcon('trick', 22)}</button>`;
      tricksFab.querySelector('#bs-trick-toggle')?.addEventListener('click', () => { hapticTap(); tricksOpen = !tricksOpen; renderHud(); });
      tricksFab.querySelectorAll('[data-trick]').forEach((b) => b.addEventListener('click', () => { hapticTap(); worldCtrl?.triggerTrick(b.dataset.trick); }));
    }

    // Dolna lewa: Złoty Karnet Sezonowy lub Akcje pokoju
    const botLeft = container.querySelector('#bs-bot-left');
    const prevFoodScroll = botLeft.querySelector('.bs-scroll-food')?.scrollLeft || 0;
    if (room === 'kitchen') {
      const mHtml = MAGIC_TREATS.filter((mt) => (pet.magicTreats?.[mt.id] || 0) > 0).map((mt) => `<button type="button" class="bs-food-btn magic" data-fid="magic_${mt.id}" data-fico="${mt.badge}"><span style="font-size:1.3rem;line-height:1;">${mt.badge}</span><span style="font-size:0.58rem;font-weight:900;color:#ffd2f5;">×${pet.magicTreats[mt.id]}</span></button>`).join('');
      const fHtml = FOOD_CATALOG.map((f) => { const pr = getFoodEffectivePrice(f, pet); return `<button type="button" class="bs-food-btn ${pr === 0 ? 'free' : ''}" data-fid="${f.id}" data-fico="${f.ico}" ${pet.emeralds < pr ? 'disabled' : ''}><span style="font-size:1.3rem;line-height:1;">${f.ico}</span><span style="font-size:0.58rem;font-weight:900;color:#ffe478;">${pr === 0 ? '★' : `${pr}`}</span></button>`; }).join('');
      botLeft.innerHTML = `<div class="bs-scroll-food">${mHtml}${fHtml}</div>`;
      const sf = botLeft.querySelector('.bs-scroll-food'); if (sf) sf.scrollLeft = prevFoodScroll;
      botLeft.querySelectorAll('[data-fid]').forEach((btn) => btn.addEventListener('click', () => {
        const res = feedPet(btn.dataset.fid);
        if (res.ok) { if (res.isMagic) hapticChest(); else hapticPou(); worldCtrl?.feedAnimated(btn.dataset.fid, btn.dataset.fico, false, Boolean(res.overfed)); syncCloudQuiet(); renderHud(); }
      }));
    } else if (room === 'bath') {
      botLeft.innerHTML = `<button type="button" class="bs-act-btn" id="bs-bath-soap">${brawlIcon('bubble', 22)}<span class="bs-txt" style="font-size:0.82rem;">NAMYDL</span></button><button type="button" class="bs-act-btn gold" id="bs-bath-shower">${brawlIcon('water', 22)}<span class="bs-txt" style="font-size:0.82rem;">PRYSZNIC</span></button>`;
      botLeft.querySelector('#bs-bath-soap')?.addEventListener('click', () => { hapticPou(); worldCtrl?.addSoapQuick(); });
      botLeft.querySelector('#bs-bath-shower')?.addEventListener('click', () => { hapticTap(); worldCtrl?.startShower(); });
    } else if (room === 'sleep') {
      botLeft.innerHTML = `<button type="button" class="bs-act-btn ${pet.isSleeping ? 'gold' : ''}" id="bs-sleep-lamp">${brawlIcon(pet.isSleeping ? 'sun' : 'moon', 22)}<span class="bs-txt" style="font-size:0.82rem;">${pet.isSleeping ? 'OBUDŹ' : 'DO SNU'}</span></button>`;
      botLeft.querySelector('#bs-sleep-lamp')?.addEventListener('click', () => { hapticTap(); togglePetSleep(); syncCloudQuiet(); renderHud(); });
    } else {
      const seaProg = getSeasonProgress(pet);
      botLeft.innerHTML = `
        <button type="button" class="bs-pass-card" id="bs-season-pass">
          <span class="bs-pass-ico">${brawlIcon('ticket', 44)}</span>
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
            <span class="bs-txt" style="font-size:0.78rem;">KARNET ${seaProg.tier}/20</span>
            <span class="bs-txt" style="font-size:0.74rem;color:${seaProg.unclaimedCount > 0 ? '#63f56e' : '#ffe84d'};">${seaProg.unclaimedCount > 0 ? `×${seaProg.unclaimedCount}!` : `${seaProg.pct}%`}</span>
          </div>
          <div class="bs-pass-bar"><div class="bs-pass-fill" style="width:${seaProg.pct}%;"></div></div>
        </button>`;
      botLeft.querySelector('#bs-season-pass')?.addEventListener('click', () => goRewards('season'));
    }

    const nDrops = pet.pendingDrops?.length || 0; const shards = pet.dropShards || 0;
    const perchBtn = container.querySelector('#bs-drop-perch');
    if (perchBtn) { perchBtn.classList.toggle('ready', nDrops > 0); perchBtn.innerHTML = `${brawlIcon('drop', 18)}<span>${nDrops > 0 ? `DROP ×${nDrops}!` : `${shards}/${DROP_SHARDS_NEEDED}`}</span>`; }

    const playBtn = container.querySelector('#bs-play-btn');
    playBtn.classList.toggle('locked', gMode === 'normal');
    playBtn.innerHTML = `<span class="bs-txt" style="display:inline-flex;align-items:center;gap:6px;">${gMode === 'normal' ? brawlIcon('lock', 22) : ''} GRAJ</span>`;
  }

  container.innerHTML = `
    <div class="bs-lobby">
      <div id="kl-world-host" class="bs-canvas-host"></div>
      <div class="bs-top">
        <div class="bs-top-l">
          <button type="button" class="bs-profile" id="bs-profile"><div class="bs-prof-av" id="bs-prof-av">🐾</div><div class="bs-prof-meta"><span class="bs-prof-name bs-txt" id="bs-prof-name">LENA</span><span class="bs-prof-sub" id="bs-prof-sub" style="display:inline-flex;align-items:center;gap:4px;"></span></div></button>
          <div class="bs-needs" id="bs-needs"></div>
        </div>
        <div class="bs-top-r">
          <button type="button" class="bs-res" id="bs-agility"><span>ZWINNY</span></button>
          <div class="bs-res" id="bs-emeralds" title="Emeraldy"><span style="display:inline-flex;align-items:center;gap:5px;">${brawlIcon('gem', 19)} <span id="bs-em-num">0</span></span></div>
          <button type="button" class="bs-ico-sq gold" id="bs-glasses" aria-label="Okulary"><span>${brawlIcon('glasses', 24)}</span></button>
          <button type="button" class="bs-ico-sq" id="bs-parent-btn" aria-label="Rodzic"><span>${brawlIcon('lock', 22)}</span></button>
        </div>
      </div>
      <div class="bs-side left" id="bs-side-left"></div>
      <div class="bs-side right" id="bs-side-right"></div>
      <div class="bs-tricks-fab" id="bs-tricks-fab"></div>
      <div class="bs-bottom">
        <div class="bs-bot-left" id="bs-bot-left"></div>
        <div class="bs-bot-right">
          <div class="sc-play-wrap">
            <button type="button" class="sc-drop-perch" id="bs-drop-perch" aria-label="Gwiezdny Drop"></button>
            <button type="button" class="bs-play-btn" id="bs-play-btn"><span class="bs-txt">GRAJ</span></button>
          </div>
        </div>
      </div>
    </div>`;

  const hostEl = container.querySelector('#kl-world-host');
  const stageCallbacks = {
    getPetState: () => cachedPet, getRoom: () => room,
    onPetTap: () => {
      hapticPou(); const p = loadPetState(); if (p.isSleeping) { p.isSleeping = false; savePetState(p, true); syncCloudQuiet(); renderHud(); return; }
      p.mood = Math.min(100, p.mood + 5); p.daily.petInteractionsToday = (p.daily.petInteractionsToday || 0) + 1; savePetState(p, true); syncCloudQuiet(); renderHud();
    },
    onPetPurr: () => hapticPurr(),
    onWakeByAction: () => { const p = loadPetState(); if (p.isSleeping) { p.isSleeping = false; savePetState(p, true); syncCloudQuiet(); renderHud(); } },
    onMysteryBoxTap: () => { const res = openDailyMysteryBox(); if (!res) return; hapticChest(); worldCtrl?.triggerBoxOpen(getMagicTreatById(res.treatId)?.badge || '🧁'); flyTokensToTarget({ toEl: container.querySelector('#bs-emeralds'), icon: '💎', count: 5 }); syncCloudQuiet(); callbacks.onStateChanged?.(); renderHud(); },
    onGardenBonus: () => { const p = loadPetState(); p.emeralds += 5; savePetState(p, true); syncCloudQuiet(); callbacks.onStateChanged?.(); renderHud(); },
    onOpenCollection: () => goRewards('collection'),
    onPoopTap: () => { const res = cleanOnePoop(); if (res.ok) { hapticPou(); syncCloudQuiet(); callbacks.onStateChanged?.(); renderHud(); } },
    onPlantTap: handleWaterPlant,
    onStarCatch: () => { const p = loadPetState(); p.emeralds += 3; savePetState(p, true); hapticChest(); syncCloudQuiet(); callbacks.onStateChanged?.(); renderHud(); },
    onDecorMoved: (id, rm, xPct, yPct) => { saveRoomDecorPos(id, rm, xPct, yPct); hapticTap(); syncCloudQuiet(); },
    onFoodDropped: (foodId) => { const res = feedPet(foodId); if (res.ok) { if (res.isMagic) hapticChest(); else hapticPou(); syncCloudQuiet(); renderHud(); } return res; },
    onBallBounce: () => { recordBallBounce(); renderHud(); },
    onSoapAdd: () => hapticPou(),
    onBathClean: () => { hapticPou(); finishPetBath(); syncCloudQuiet(); renderHud(); },
    onLampToggle: () => { hapticTap(); togglePetSleep(); syncCloudQuiet(); renderHud(); }
  };

  let fallbackUsed = false;
  worldCtrl = mountStage25D(hostEl, {
    ...stageCallbacks,
    onFallbackTo3D: () => {
      if (fallbackUsed || !hostEl.isConnected) return;
      fallbackUsed = true;
      worldCtrl?.destroy();
      worldCtrl = mountWorld3D(hostEl, stageCallbacks);
    }
  });

  const openGlasses = () => { hapticTap(); openModeChoiceModal({ showCancel: true, onSelect: () => { callbacks.onStateChanged?.(); renderHud(); } }); };
  container.querySelector('#bs-profile')?.addEventListener('click', () => { hapticTap(); openPlayerCardEditor({ onSaved: () => { callbacks.onStateChanged?.(); renderHud(); } }); });
  container.querySelector('#bs-agility')?.addEventListener('click', launchGym);
  container.querySelector('#bs-glasses')?.addEventListener('click', openGlasses);
  container.querySelector('#bs-parent-btn')?.addEventListener('click', () => { hapticTap(); callbacks.onGoToParent?.(); });
  container.querySelector('#bs-play-btn')?.addEventListener('click', () => { hapticTap(); callbacks.onGoToGames?.(); });
  container.querySelector('#bs-drop-perch')?.addEventListener('click', () => {
    hapticTap(); const p = loadPetState();
    if ((p.pendingDrops?.length || 0) > 0) openStarDropModal({ onComplete: () => { callbacks.onStateChanged?.(); renderHud(); } });
    else goRewards('tasks');
  });

  sleepInterval = window.setInterval(() => { if (!document.hidden && cachedPet.isSleeping) { cachedPet = tickActiveSleepBoost(1); renderHud(); } }, 1000);
  renderHud();
  return function destroy() { if (sleepInterval !== null) { window.clearInterval(sleepInterval); sleepInterval = null; } worldCtrl?.destroy(); worldCtrl = null; };
}
