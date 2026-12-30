/**
 * Królestwo Leny v14.0 — Ultra-czyste Lobby „Brawl Stars 2026 × Karty Pokémon”
 * Bez ELIKSIR i bez ARENA (klimat zmienia się sam z porą roku!)
 * Lewy bok: POSTACIE | KARTY | NAGRODY • Prawy bok: FOTKA • 6 Codziennych Wygranych • Karnet 50 progów
 */

import {
  loadPetState, savePetState, openDailyMysteryBox, loadUiState,
  saveRoomDecorPos, claimDailyWinReward, DROP_SHARDS_NEEDED
} from './storage.js';
import { getTotalTrophies } from './petstate.js';
import { DAILY_WIN_REWARDS } from './economy.js';
import {
  getActiveHeroAndHelper, PAIR_TRICKS_CATALOG, RARITY_INFO,
  getPairTricksState, getPairTrickDisplayName, unlockPairTrick, recordPairTrickPlayed
} from './roster.js';
import { getCardCollectionStats } from './pokemon_cards.js';
import { openPokemonBinder } from './pokemon_binder.js';
import { getMagicTreatById } from './needs.js';
import { mountStage25D } from './stage_25d.js';
import { mountWorld3D } from './three_world.js';
import { resumeAllThreeViewports } from './three_engine.js';
import { openStarDropModal, openRewardRevealModal } from './drops.js';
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

export const LEVEL_MILESTONES = Object.freeze([
  { level: 2, title: '⭐ +3 Odłamki + 25 💎 + 120 🪙', emeralds: 25, coins: 120, shards: 3, grantDrop: false },
  { level: 5, title: '🌟 Gwiezdny Drop + 40 💎 + 180 🪙', emeralds: 40, coins: 180, shards: 0, grantDrop: true },
  { level: 10, title: '🌟 Gwiezdny Drop + 80 💎 + 300 🪙', emeralds: 80, coins: 300, shards: 0, grantDrop: true },
  { level: 20, title: '🌟 Epicki Drop + 150 💎 + 500 🪙', emeralds: 150, coins: 500, shards: 0, grantDrop: true },
  { level: 30, title: '👑 Korona + Drop + 220 💎!', emeralds: 220, coins: 800, shards: 0, grantDrop: true, unlockItem: 'hat_crown' },
  { level: 50, title: '🏆 Legenda Królestwa + 500 💎!', emeralds: 500, coins: 1500, shards: 0, grantDrop: true }
]);

export function getMasterTitle(level) {
  if (level >= 50) return '👑 Legenda Królestwa';
  if (level >= 30) return '💎 Strażniczka Emeraldów';
  if (level >= 20) return '🏰 Księżniczka Fuzji';
  if (level >= 10) return '✨ Odkrywczyni Wysp';
  if (level >= 5) return '⭐ Młoda Bohaterka';
  return '🌱 Mała Odkrywczyni';
}

// Automatyczny klimat areny według kalendarzowej pory roku!
function getAutoSeasonalArenaTheme() {
  const m = new Date().getMonth(); // 0=sty .. 11=gru
  if (m >= 2 && m <= 7) return 'day';     // wiosna i lato
  if (m >= 8 && m <= 10) return 'sunset'; // jesień
  return 'night';                         // zima
}

function syncCloudQuiet() { if (isCloudConfigured()) syncPetState().catch(() => {}); }

function ensureDailyWinsStyles() {
  if (document.getElementById('kl-dw-styles')) return;
  const s = document.createElement('style'); s.id = 'kl-dw-styles';
  s.textContent = `
    .sc-dw-strip { display:inline-flex; align-items:center; gap:3px; margin-bottom:-5px; margin-right:3px; z-index:8; padding:3px 5px; border-radius:9px; border:2px solid #090d1f; background:linear-gradient(180deg,#1d56d8,#0c2978); box-shadow:0 3px 0 #090d1f; }
    .sc-dw-slot { appearance:none; width:22px; height:22px; border-radius:6px; border:1.5px solid #090d1f; background:#0d1738; display:flex; align-items:center; justify-content:center; cursor:pointer; padding:0; }
    .sc-dw-slot.ready { background:linear-gradient(180deg,#63f56e,#16a335); animation:bsBobDrop 1.2s ease-in-out infinite; }
    .sc-dw-slot.done { background:#1e293b; opacity:0.65; }
    .sc-dw-drop { appearance:none; display:inline-flex; align-items:center; gap:2px; height:22px; padding:0 6px; border-radius:6px; border:1.5px solid #090d1f; background:#141e42; color:#ffe866; font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.64rem; cursor:pointer; }
    .sc-dw-drop.ready { background:linear-gradient(180deg,#ff6ad5,#a818c7); color:#fff; animation:bsBobDrop 1.2s ease-in-out infinite; }
  `;
  document.head.appendChild(s);
}

export function renderKingdomView(container, callbacks = {}) {
  if (!container) return () => {};
  ensureDailyWinsStyles();
  const room = 'play';
  let worldCtrl = null;
  let tricksOpen = false;
  let toastTimer = null;
  let cachedPet = loadPetState();
  if (cachedPet.isSleeping) { cachedPet.isSleeping = false; cachedPet = savePetState(cachedPet, false); }
  let displayedEmeralds = cachedPet.emeralds || 0;
  let displayedCoins = cachedPet.coins || 0;
  let displayedPp = cachedPet.powerPoints || 0;

  const refreshPet = () => { cachedPet = loadPetState(); return cachedPet; };
  const goRewards = (tab = 'tasks') => { hapticTap(); callbacks.onGoToRewards?.(tab); };

  function showPairToast(text, tone = 'gold') {
    const el = container.querySelector('#bs-pair-toast');
    if (!el) return;
    window.clearTimeout(toastTimer);
    el.className = `bs-pair-toast show ${tone}`;
    el.textContent = text;
    toastTimer = window.setTimeout(() => { el.classList.remove('show'); }, 2200);
  }

  function handlePairTrickClick(trickId) {
    const pet = refreshPet();
    const { helperMeta } = getActiveHeroAndHelper(pet);
    const st = getPairTricksState(pet);
    const trick = PAIR_TRICKS_CATALOG.find((t) => t.id === trickId);
    if (!trick) return;
    const dispName = getPairTrickDisplayName(trick, helperMeta);

    if (st.unlocked.includes(trickId)) {
      hapticPou();
      recordPairTrickPlayed(trickId);
      tricksOpen = false;
      syncCloudQuiet(); callbacks.onStateChanged?.(); renderHud();
      if (worldCtrl?.playPairTrick) worldCtrl.playPairTrick(trickId);
      else worldCtrl?.triggerTrick?.(trickId);
      return;
    }

    const res = unlockPairTrick(trickId);
    if (!res.ok) {
      hapticTap();
      showPairToast(`🪙 Potrzeba ${trick.priceCoins} Monet!`, 'warn');
      return;
    }
    hapticChest();
    recordPairTrickPlayed(trickId);
    tricksOpen = false;
    syncCloudQuiet(); callbacks.onStateChanged?.(); renderHud();
    showPairToast(`${trick.ico} ODBLOKOWANO: ${dispName.toUpperCase()}!`, 'gold');
    if (worldCtrl?.playPairTrick) worldCtrl.playPairTrick(trickId);
    else worldCtrl?.triggerTrick?.(trickId);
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
          onGoHome: () => { resumeAllThreeViewports(); renderHud(); worldCtrl?.refreshRoster?.(); if (wardrobeMutated) worldCtrl?.triggerSkinShowcase(); }
        });
      },
      onClose: ({ mutated }) => {
        renderHud();
        worldCtrl?.refreshRoster?.();
        if (mutated || wardrobeMutated) worldCtrl?.triggerSkinShowcase();
      }
    });
  }

  function openCardsBinder() {
    hapticTap();
    openPokemonBinder({
      onChanged: () => { callbacks.onStateChanged?.(); renderHud(); },
      onClose: () => { renderHud(); }
    });
  }

  function renderHud() {
    const pet = refreshPet();
    const ui = loadUiState();
    const gMode = ui.glassesMode || 'dichoptic';
    const card = getActivePlayerCard(pet);
    const { heroMeta, heroState, helperMeta } = getActiveHeroAndHelper(pet);
    const totalTrophies = getTotalTrophies(pet);
    const cardStats = getCardCollectionStats(pet);

    container.querySelector('#bs-profile').style.borderColor = card.frameObj.bd;
    container.querySelector('#bs-prof-av').textContent = heroMeta.ico || card.avatar;
    container.querySelector('#bs-prof-name').textContent = `${heroMeta.name.toUpperCase()} • ${helperMeta.name.toUpperCase()}`;
    container.querySelector('#bs-prof-sub').innerHTML = `${brawlIcon('star', 12)} POZ. ${pet.level} &bull; ${brawlIcon('bolt', 12)} MOC ${heroState.power}`;

    const trpEl = container.querySelector('#bs-trophies');
    if (trpEl) trpEl.innerHTML = `<span style="display:inline-flex;align-items:center;gap:4px;">🏆 <span>${totalTrophies}</span></span>`;

    const streakEl = container.querySelector('#bs-streak');
    if (streakEl) {
      const days = pet.streakDays || 0;
      streakEl.innerHTML = `<span style="display:inline-flex;align-items:center;gap:3px;">🔥 ${days}</span>`;
    }

    const ppNum = container.querySelector('#bs-pp-num');
    if ((pet.powerPoints || 0) !== displayedPp) { animateCountUp(ppNum, displayedPp, pet.powerPoints || 0); displayedPp = pet.powerPoints || 0; }
    else if (ppNum) ppNum.textContent = String(pet.powerPoints || 0);

    const coinNum = container.querySelector('#bs-coin-num');
    if ((pet.coins || 0) !== displayedCoins) { animateCountUp(coinNum, displayedCoins, pet.coins || 0); displayedCoins = pet.coins || 0; }
    else if (coinNum) coinNum.textContent = String(pet.coins || 0);

    const emNum = container.querySelector('#bs-em-num');
    if (pet.emeralds !== displayedEmeralds) { animateCountUp(emNum, displayedEmeralds, pet.emeralds); displayedEmeralds = pet.emeralds; }
    else if (emNum) emNum.textContent = String(pet.emeralds);

    const glName = gMode === 'patch' ? 'patch' : (gMode === 'normal' ? 'glasses_normal' : 'glasses');
    container.querySelector('#bs-glasses span').innerHTML = brawlIcon(glName, 24);

    // Lewy bok (czysto 3 kafelki): POSTACIE | KARTY | NAGRODY
    const leftSide = container.querySelector('#bs-side-left');
    leftSide.innerHTML = `
      <button type="button" class="bs-tile accent-gold" id="bs-btn-shop"><span class="bs-tile-ico">${brawlIcon('card', 26)}</span><span class="bs-tile-lbl bs-txt">POSTACIE</span></button>
      <button type="button" class="bs-tile" id="bs-btn-cards">${cardStats.unopenedPacks > 0 ? `<span class="sc-ribbon-new">${cardStats.unopenedPacks}</span>` : ''}<span class="bs-tile-ico" style="font-size:1.35rem;line-height:1;">🃏</span><span class="bs-tile-lbl bs-txt">KARTY</span></button>
      <button type="button" class="bs-tile" id="bs-btn-rewards"><span class="bs-tile-ico">${brawlIcon('quests', 26)}</span><span class="bs-tile-lbl bs-txt">NAGRODY</span></button>`;
    leftSide.querySelector('#bs-btn-shop')?.addEventListener('click', openFullWardrobe);
    leftSide.querySelector('#bs-btn-cards')?.addEventListener('click', openCardsBinder);
    leftSide.querySelector('#bs-btn-rewards')?.addEventListener('click', () => goRewards('tasks'));

    // Prawy bok (ultra-czysto, bez ARENA!): tylko FOTKA
    const rightSide = container.querySelector('#bs-side-right');
    rightSide.innerHTML = `
      <button type="button" class="bs-tile" id="bs-btn-photo"><span class="bs-tile-ico">${brawlIcon('camera', 26)}</span><span class="bs-tile-lbl bs-txt">FOTKA</span></button>`;
    rightSide.querySelector('#bs-btn-photo')?.addEventListener('click', () => {
      hapticTap();
      const pt = getPairTricksState(loadPetState());
      openPhotoBoothModal({
        captureFn: () => worldCtrl?.captureSnapshotDataUrl?.(),
        triggerPoseFn: () => {
          if (worldCtrl?.playPairTrick) worldCtrl.playPairTrick(pt.active || 'duo_wave');
          else worldCtrl?.triggerTrick?.('wink_heart');
        }
      });
    });

    // Wspólne Sztuczki Bohatera + Pomocnika pod guzikiem ✨
    const pairState = getPairTricksState(pet);
    const canBuyNewTrick = PAIR_TRICKS_CATALOG.some(
      (t) => !pairState.unlocked.includes(t.id) && (pet.coins || 0) >= t.priceCoins
    );
    const tricksFab = container.querySelector('#bs-tricks-fab');
    if (tricksFab) {
      const prevTrickScroll = tricksFab.querySelector('.bs-tricks-fan')?.scrollLeft || 0;
      const cardsHtml = PAIR_TRICKS_CATALOG.map((t) => {
        const owned = pairState.unlocked.includes(t.id);
        const isActive = owned && pairState.active === t.id;
        const canAfford = !owned && (pet.coins || 0) >= t.priceCoins;
        const rar = RARITY_INFO[t.rarity] || RARITY_INFO.starter;
        const title = getPairTrickDisplayName(t, helperMeta);
        return `
          <button type="button" class="bs-ptrick-btn ${owned ? 'owned' : 'locked'} ${isActive ? 'active' : ''} ${canAfford ? 'afford' : ''}" data-pair-trick="${t.id}" style="--pt-col:${rar.col};" title="${title}">
            ${!owned ? '<span class="bs-ptrick-lock">🔒</span>' : (isActive ? '<span class="bs-ptrick-dot">★</span>' : '')}
            <span class="bs-ptrick-ico">${t.ico}</span>
            ${owned
              ? `<span class="bs-ptrick-lbl bs-txt">${t.useHelperAcc ? helperMeta.accName : t.shortName}</span>`
              : `<span class="bs-ptrick-price">${brawlIcon('coin', 12)}<span>${t.priceCoins}</span></span>`}
          </button>`;
      }).join('');

      tricksFab.innerHTML = `
        <button type="button" class="bs-trick-toggle ${tricksOpen ? 'open' : ''}" id="bs-trick-toggle" aria-label="Wspólne Sztuczki">
          ${canBuyNewTrick && !tricksOpen ? '<span class="bs-trick-badge">+🪙</span>' : ''}
          ${brawlIcon('trick', 22)}
        </button>
        <div class="bs-tricks-fan ${tricksOpen ? 'open' : ''}" id="bs-tricks-fan">${cardsHtml}</div>`;

      const fanEl = tricksFab.querySelector('#bs-tricks-fan');
      if (fanEl) fanEl.scrollLeft = prevTrickScroll;
      tricksFab.querySelector('#bs-trick-toggle')?.addEventListener('click', () => { hapticTap(); tricksOpen = !tricksOpen; renderHud(); });
      tricksFab.querySelectorAll('[data-pair-trick]').forEach((b) => b.addEventListener('click', () => handlePairTrickClick(b.dataset.pairTrick)));
    }

    // Dół lewo: Złoty Karnet Sezonowy (50 progów)
    const botLeft = container.querySelector('#bs-bot-left');
    const seaProg = getSeasonProgress(pet);
    const maxT = seaProg.maxTier || 50;
    botLeft.innerHTML = `
      <button type="button" class="bs-pass-card" id="bs-season-pass">
        <span class="bs-pass-ico">${brawlIcon('ticket', 34)}</span>
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
          <span class="bs-txt" style="font-size:0.78rem;">KARNET ${seaProg.tier}/${maxT}</span>
          <span class="bs-txt" style="font-size:0.74rem;color:${seaProg.unclaimedCount > 0 ? '#63f56e' : '#ffe84d'};">${seaProg.unclaimedCount > 0 ? `×${seaProg.unclaimedCount}!` : `${seaProg.pct}%`}</span>
        </div>
        <div class="bs-pass-bar"><div class="bs-pass-fill" style="width:${seaProg.pct}%;"></div></div>
      </button>`;
    botLeft.querySelector('#bs-season-pass')?.addEventListener('click', () => goRewards('season'));

    // 6 Codziennych Wygranych nad przyciskiem GRAJ + Drop
    const nDrops = (pet.pendingDrops?.length || 0) + (pet.pendingChaosDrops?.length || 0);
    const shards = pet.dropShards || 0;
    const winsToday = pet.daily?.winsToday || 0;
    const claimedWins = pet.daily?.winRewardsClaimed || [];
    const dwStrip = container.querySelector('#bs-dw-strip');
    if (dwStrip) {
      const slotsHtml = DAILY_WIN_REWARDS.map((rw) => {
        const done = claimedWins.includes(rw.win);
        const ready = !done && winsToday >= rw.win;
        const ico = done ? '✓' : brawlIcon(rw.drop ? 'drop' : (rw.powerPoints && !rw.shards ? 'bolt' : 'coin'), 13);
        return `<button type="button" class="sc-dw-slot ${done ? 'done' : (ready ? 'ready' : '')}" data-claim-dw="${rw.win}" title="Wygrana ${rw.win}/6: ${rw.label}">${done ? '<span style="color:#63f56e;font-weight:900;font-size:0.72rem;">✓</span>' : ico}</button>`;
      }).join('');
      dwStrip.innerHTML = `${slotsHtml}<button type="button" class="sc-dw-drop ${nDrops > 0 ? 'ready' : ''}" id="bs-drop-perch" aria-label="Gwiezdny Drop">${brawlIcon('drop', 13)}<span>${nDrops > 0 ? `×${nDrops}` : `${shards}/${DROP_SHARDS_NEEDED}`}</span></button>`;
      dwStrip.querySelectorAll('[data-claim-dw]').forEach((btn) => btn.addEventListener('click', () => {
        const wNum = Number(btn.dataset.claimDw);
        const res = claimDailyWinReward(wNum);
        if (!res) { hapticTap(); goRewards('tasks'); return; }
        hapticChest(); syncCloudQuiet(); callbacks.onStateChanged?.();
        const lines = [];
        if (res.reward.coins) lines.push(`🪙 +${res.reward.coins} Monet`);
        if (res.reward.powerPoints) lines.push(`⚡ +${res.reward.powerPoints} Punktów Mocy`);
        if (res.reward.seasonXp) lines.push(`🎟️ +${res.reward.seasonXp} XP Karnetu`);
        if (res.dropReady) lines.unshift('🌟 WYKUTO GWIEZDNY DROP!');
        else if (res.reward.shards) lines.push(`⭐ +${res.reward.shards} Odłamek Dropu`);
        openRewardRevealModal({
          title: `WYGRANA DNIA ${wNum}/6!`,
          icon: res.reward.drop ? '🌟' : '🪙',
          lines, shardsAfter: res.shardsAfter, dropReady: res.dropReady,
          onClose: () => renderHud()
        });
      }));
      dwStrip.querySelector('#bs-drop-perch')?.addEventListener('click', () => {
        hapticTap(); const p = loadPetState();
        if ((p.pendingDrops?.length || 0) > 0) openStarDropModal({ onComplete: () => { callbacks.onStateChanged?.(); renderHud(); } });
        else goRewards('tasks');
      });
    }

    const playBtn = container.querySelector('#bs-play-btn');
    playBtn.classList.toggle('locked', gMode === 'normal');
    playBtn.innerHTML = `<span class="bs-txt" style="display:inline-flex;align-items:center;gap:6px;">${gMode === 'normal' ? brawlIcon('lock', 22) : ''} GRAJ</span>`;
  }

  container.innerHTML = `
    <div class="bs-lobby">
      <div id="kl-world-host" class="bs-canvas-host"></div>
      <div class="bs-pair-toast bs-txt" id="bs-pair-toast" aria-live="polite"></div>
      <div class="bs-top">
        <div class="bs-top-l">
          <button type="button" class="bs-profile" id="bs-profile"><div class="bs-prof-av" id="bs-prof-av">👧</div><div class="bs-prof-meta"><span class="bs-prof-name bs-txt" id="bs-prof-name">LENA • PIORUN</span><span class="bs-prof-sub" id="bs-prof-sub" style="display:inline-flex;align-items:center;gap:4px;"></span></div></button>
          <button type="button" class="bs-res" id="bs-trophies" title="Łączne pucharki" style="color:#ffe84d;">🏆 0</button>
          <button type="button" class="bs-res" id="bs-streak" title="Seria dni">🔥 0</button>
        </div>
        <div class="bs-top-r">
          <div class="bs-res" id="bs-pp" title="Punkty Mocy" style="color:#f0abfc;"><span style="display:inline-flex;align-items:center;gap:3px;">⚡ <span id="bs-pp-num">0</span></span></div>
          <div class="bs-res" id="bs-coins" title="Monety"><span style="display:inline-flex;align-items:center;gap:4px;">${brawlIcon('coin', 17)} <span id="bs-coin-num">0</span></span></div>
          <div class="bs-res" id="bs-emeralds" title="Emeraldy"><span style="display:inline-flex;align-items:center;gap:4px;">${brawlIcon('gem', 17)} <span id="bs-em-num">0</span></span></div>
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
            <div class="sc-dw-strip" id="bs-dw-strip" aria-label="Codzienne Wygrane"></div>
            <button type="button" class="bs-play-btn" id="bs-play-btn"><span class="bs-txt">GRAJ</span></button>
          </div>
        </div>
      </div>
    </div>`;

  const hostEl = container.querySelector('#kl-world-host');
  const stageCallbacks = {
    getPetState: () => ({ ...cachedPet, dayTimeTheme: getAutoSeasonalArenaTheme() }),
    getRoom: () => room,
    onPetTap: () => {
      hapticPou(); const p = loadPetState(); p.isSleeping = false;
      p.mood = Math.min(100, (p.mood || 80) + 5); p.daily.petInteractionsToday = (p.daily.petInteractionsToday || 0) + 1;
      savePetState(p, true); syncCloudQuiet(); renderHud();
    },
    onPetPurr: () => hapticPurr(),
    onWakeByAction: () => { const p = loadPetState(); if (p.isSleeping) { p.isSleeping = false; savePetState(p, true); syncCloudQuiet(); } },
    onMysteryBoxTap: () => {
      const res = openDailyMysteryBox(); if (!res) return;
      hapticChest(); worldCtrl?.triggerBoxOpen(getMagicTreatById(res.treatId)?.badge || '🧁');
      flyTokensToTarget({ toEl: container.querySelector('#bs-emeralds'), icon: '💎', count: 5 });
      syncCloudQuiet(); callbacks.onStateChanged?.(); renderHud();
    },
    onOpenCollection: () => openCardsBinder(),
    onStarCatch: () => { const p = loadPetState(); p.emeralds += 3; savePetState(p, true); hapticChest(); syncCloudQuiet(); callbacks.onStateChanged?.(); renderHud(); },
    onDecorMoved: (id, rm, xPct, yPct) => { saveRoomDecorPos(id, rm, xPct, yPct); hapticTap(); syncCloudQuiet(); }
  };

  let fallbackUsed = false;
  worldCtrl = mountStage25D(hostEl, {
    ...stageCallbacks,
    onFallbackTo3D: () => {
      if (fallbackUsed || !hostEl.isConnected) return;
      fallbackUsed = true; worldCtrl?.destroy(); worldCtrl = mountWorld3D(hostEl, stageCallbacks);
    }
  });

  const openGlasses = () => { hapticTap(); openModeChoiceModal({ showCancel: true, onSelect: () => { callbacks.onStateChanged?.(); renderHud(); } }); };
  container.querySelector('#bs-profile')?.addEventListener('click', () => { hapticTap(); openPlayerCardEditor({ onSaved: () => { callbacks.onStateChanged?.(); renderHud(); } }); });
  container.querySelector('#bs-trophies')?.addEventListener('click', () => goRewards('tasks'));
  container.querySelector('#bs-streak')?.addEventListener('click', () => goRewards('tasks'));
  container.querySelector('#bs-glasses')?.addEventListener('click', openGlasses);
  container.querySelector('#bs-parent-btn')?.addEventListener('click', () => { hapticTap(); callbacks.onGoToParent?.(); });
  container.querySelector('#bs-play-btn')?.addEventListener('click', () => { hapticTap(); callbacks.onGoToGames?.(); });

  renderHud();
  return function destroy() { window.clearTimeout(toastTimer); worldCtrl?.destroy(); worldCtrl = null; };
}
