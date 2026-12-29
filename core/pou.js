/**
 * Królestwo Leny v10.0 — Lobby 3D „Melodie Stadium” 1:1 (Ikony SVG, Starr Drop nad GRAJ, Kociołek, Fotobudka & Szafa)
 * Krok 2 | Zero emoji w głównych przyciskach, czysta góra bez dubli, płynny Count-Up & Skin Showcase
 */

import {
  loadPetState, savePetState, openDailyMysteryBox, loadUiState,
  waterGardenPlant, saveRoomDecorPos, ROOM_DECOR_IDS, DROP_SHARDS_NEEDED
} from './storage.js';
import {
  FOOD_CATALOG, MAGIC_TREATS, getMagicTreatById, getFoodEffectivePrice,
  applyLazyNeedsDecay, feedPet, finishPetBath, cleanOnePoop,
  togglePetSleep, tickActiveSleepBoost, recordBallBounce
} from './needs.js';
import { mountWorld3D } from './three_world.js';
import { openStarDropModal } from './drops.js';
import { openAlchemyModal } from './alchemy.js';
import { openPhotoBoothModal } from './photobooth.js';
import { getActivePlayerCard, openPlayerCardEditor } from './playercard.js';
import { getCurrentSeasonInfo, getSeasonProgress } from './season.js';
import { brawlIcon } from './brawl_icons.js';
import { isCloudConfigured, syncPetState } from './cloud.js';
import { openModeChoiceModal } from './modegate.js';
import { hapticTap, hapticPou, hapticPurr, hapticChest } from './haptics.js';
import { animateCountUp, flyTokensToTarget } from './ui_juice.js';

function escapeHtml(str) {
  return String(str ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

const DAY_CYCLE = Object.freeze(['sunset', 'day', 'night']);
const TRICK_BTNS = Object.freeze([
  { id: 'spin', ico: '🌀', label: 'Obrót' }, { id: 'flip', ico: '🤸', label: 'Fikołek' },
  { id: 'dance', ico: '💃', label: 'Taniec' }, { id: 'wink_heart', ico: '😉', label: 'Serduszko' },
  { id: 'juggle', ico: '🤹', label: 'Żonglerka' }
]);

const DECOR_META = Object.freeze({
  decor_pillow: { ico: '🛋️', name: 'Poduszka', price: 0, rarity: 'common' },
  decor_poster: { ico: '🖼️', name: 'Plakat', price: 160, rarity: 'common' },
  decor_bear: { ico: '🧸', name: 'Miś', price: 220, rarity: 'rare' },
  decor_plant: { ico: '🪴', name: 'Kwiatek', price: 250, rarity: 'rare' },
  decor_lamp: { ico: '🏮', name: 'Lampka', price: 320, rarity: 'epic' },
  decor_shelf: { ico: '📚', name: 'Półka', price: 420, rarity: 'epic' }
});

export const SHOP_CATEGORIES = Object.freeze([
  { id: 'hat', ico: '👑', name: 'Głowa', label: '👑 Głowa' },
  { id: 'wings', ico: '🧚', name: 'Skrzydła', label: '🧚 Skrzydła' },
  { id: 'hand', ico: '🪄', name: 'Łapka', label: '🪄 Łapka' },
  { id: 'aura', ico: '✨', name: 'Aura', label: '✨ Aura' },
  { id: 'fur', ico: '🌈', name: 'Futerko', label: '🌈 Futerko' },
  { id: 'species', ico: '🐾', name: 'Pupil', label: '🐾 Pupil' },
  { id: 'companion', ico: '🐶', name: 'Przyjaciel', label: '🐶 Przyjaciel' },
  { id: 'wallpaper', ico: '🎨', name: 'Arena', label: '🎨 Arena' },
  { id: 'decor', ico: '🛋️', name: 'Pokój', label: '🛋️ Pokój' },
  { id: 'house', ico: '🏰', name: 'Zamek', label: '🏰 Zamek' },
  { id: 'garden', ico: '🌸', name: 'Ogród', label: '🌸 Ogród' }
]);

export const SHOP_ITEMS = Object.freeze([
  { id: 'room_lavender', cat: 'wallpaper', val: 'lavender', name: 'Lawenda', ico: '💜', price: 0, reqLvl: 1, rarity: 'common' },
  { id: 'room_sakura', cat: 'wallpaper', val: 'sakura', name: 'Sakura', ico: '🌸', price: 140, reqLvl: 2, rarity: 'common' },
  { id: 'room_sky', cat: 'wallpaper', val: 'sky', name: 'Błękit', ico: '🩵', price: 190, reqLvl: 4, rarity: 'rare' },
  { id: 'room_mint', cat: 'wallpaper', val: 'mint', name: 'Mięta', ico: '💚', price: 240, reqLvl: 6, rarity: 'rare' },
  { id: 'room_royal', cat: 'wallpaper', val: 'royal', name: 'Złoto', ico: '👑', price: 540, reqLvl: 10, rarity: 'epic' },
  { id: 'species_cat', cat: 'species', val: 'cat', name: 'Kotek', ico: '🐱', price: 0, reqLvl: 1, rarity: 'common' },
  { id: 'species_bunny', cat: 'species', val: 'bunny', name: 'Króliczek', ico: '🐰', price: 260, reqLvl: 3, rarity: 'rare' },
  { id: 'species_fox', cat: 'species', val: 'fox', name: 'Lisek', ico: '🦊', price: 520, reqLvl: 7, rarity: 'epic' },
  { id: 'species_dragon', cat: 'species', val: 'dragon', name: 'Smoczek', ico: '🐲', price: 1350, reqLvl: 15, rarity: 'legendary' },
  { id: 'fur_cream', cat: 'fur', val: 'cream', name: 'Kremowe', ico: '🤍', price: 0, reqLvl: 1, rarity: 'common' },
  { id: 'fur_ginger', cat: 'fur', val: 'ginger', name: 'Rude', ico: '🧡', price: 130, reqLvl: 2, rarity: 'common' },
  { id: 'fur_lavender', cat: 'fur', val: 'lavender', name: 'Lawenda', ico: '💜', price: 190, reqLvl: 4, rarity: 'rare' },
  { id: 'fur_sky', cat: 'fur', val: 'sky', name: 'Błękitne', ico: '🩵', price: 260, reqLvl: 6, rarity: 'rare' },
  { id: 'fur_mint', cat: 'fur', val: 'mint', name: 'Miętowe', ico: '💚', price: 360, reqLvl: 8, rarity: 'epic' },
  { id: 'fur_gold', cat: 'fur', val: 'gold', name: 'Złociste', ico: '💛', price: 1200, reqLvl: 25, rarity: 'legendary' },
  { id: 'hat_sakura', cat: 'hat', val: 'hat_sakura', name: 'Wianek', ico: '🌸', price: 150, reqLvl: 2, rarity: 'common' },
  { id: 'hat_bow', cat: 'hat', val: 'hat_bow', name: 'Kokarda', ico: '🎀', price: 240, reqLvl: 4, rarity: 'rare' },
  { id: 'hat_headphones', cat: 'hat', val: 'hat_headphones', name: 'Słuchawki', ico: '🎧', price: 380, reqLvl: 7, rarity: 'epic' },
  { id: 'hat_wizard', cat: 'hat', val: 'hat_wizard', name: 'Kapelusz', ico: '🧙', price: 540, reqLvl: 11, rarity: 'epic' },
  { id: 'hat_tiara', cat: 'hat', val: 'hat_tiara', name: 'Diadem', ico: '👸', price: 820, reqLvl: 18, rarity: 'epic' },
  { id: 'hat_crown', cat: 'hat', val: 'hat_crown', name: 'Korona', ico: '👑', price: 1650, reqLvl: 30, rarity: 'legendary' },
  { id: 'wings_butterfly', cat: 'wings', val: 'wings_butterfly', name: 'Motyl', ico: '🦋', price: 480, reqLvl: 9, rarity: 'epic' },
  { id: 'wings_fairy', cat: 'wings', val: 'wings_fairy', name: 'Wróżka', ico: '🧚', price: 680, reqLvl: 15, rarity: 'epic' },
  { id: 'wings_crystal', cat: 'wings', val: 'wings_crystal', name: 'Kryształ', ico: '💎', price: 1150, reqLvl: 22, rarity: 'legendary' },
  { id: 'wings_angel', cat: 'wings', val: 'wings_angel', name: 'Anioł', ico: '🪽', price: 1550, reqLvl: 28, rarity: 'legendary' },
  { id: 'hand_balloon', cat: 'hand', val: 'hand_balloon', name: 'Balonik', ico: '🎈', price: 220, reqLvl: 3, rarity: 'rare' },
  { id: 'hand_lantern', cat: 'hand', val: 'hand_lantern', name: 'Latarenka', ico: '🏮', price: 340, reqLvl: 7, rarity: 'rare' },
  { id: 'hand_wand', cat: 'hand', val: 'hand_wand', name: 'Różdżka', ico: '🪄', price: 560, reqLvl: 12, rarity: 'epic' },
  { id: 'hand_sword', cat: 'hand', val: 'hand_sword', name: 'Mieczyk', ico: '🗡️', price: 880, reqLvl: 16, rarity: 'legendary' },
  { id: 'aura_stars', cat: 'aura', val: 'aura_stars', name: 'Gwiazdki', ico: '✨', price: 460, reqLvl: 8, rarity: 'epic' },
  { id: 'aura_hearts', cat: 'aura', val: 'aura_hearts', name: 'Serduszka', ico: '💖', price: 680, reqLvl: 14, rarity: 'epic' },
  { id: 'aura_rainbow', cat: 'aura', val: 'aura_rainbow', name: 'Tęcza', ico: '🌈', price: 1250, reqLvl: 24, rarity: 'legendary' },
  { id: 'aura_legend', cat: 'aura', val: 'aura_legend', name: 'Legenda', ico: '🌟', price: 2400, reqLvl: 40, rarity: 'legendary' },
  { id: 'comp_butterfly', cat: 'companion', val: 'comp_butterfly', name: 'Motylek', ico: '🦋', price: 360, reqLvl: 7, rarity: 'rare' },
  { id: 'comp_puppy', cat: 'companion', val: 'comp_puppy', name: 'Piesek', ico: '🐶', price: 690, reqLvl: 11, rarity: 'epic' },
  { id: 'comp_owl', cat: 'companion', val: 'comp_owl', name: 'Sówka', ico: '🦉', price: 1150, reqLvl: 20, rarity: 'legendary' },
  { id: 'comp_dragon', cat: 'companion', val: 'comp_dragon', name: 'Smoczek', ico: '🐉', price: 1850, reqLvl: 30, rarity: 'legendary' },
  { id: 'house_1', cat: 'house', val: 1, name: 'Domek', ico: '🏡', price: 0, reqLvl: 1, rarity: 'common' },
  { id: 'house_2', cat: 'house', val: 2, name: 'Willa', ico: '🏘️', price: 540, reqLvl: 8, rarity: 'epic' },
  { id: 'house_3', cat: 'house', val: 3, name: 'Zamek', ico: '🏰', price: 1200, reqLvl: 20, rarity: 'legendary' },
  { id: 'house_4', cat: 'house', val: 4, name: 'Pałac', ico: '👑', price: 2200, reqLvl: 30, rarity: 'legendary' },
  { id: 'garden_flowers', cat: 'garden', val: 'garden_flowers', name: 'Kwiaty', ico: '🌷', price: 160, reqLvl: 2, rarity: 'common' },
  { id: 'garden_lanterns', cat: 'garden', val: 'garden_lanterns', name: 'Lampiony', ico: '🏮', price: 320, reqLvl: 6, rarity: 'rare' },
  { id: 'garden_mushrooms', cat: 'garden', val: 'garden_mushrooms', name: 'Grzybki', ico: '🍄', price: 420, reqLvl: 9, rarity: 'epic' },
  { id: 'garden_fountain', cat: 'garden', val: 'garden_fountain', name: 'Fontanna', ico: '⛲', price: 680, reqLvl: 15, rarity: 'epic' },
  { id: 'garden_gazebo', cat: 'garden', val: 'garden_gazebo', name: 'Altanka', ico: '⛩️', price: 860, reqLvl: 18, rarity: 'epic' },
  { id: 'garden_rainbow', cat: 'garden', val: 'garden_rainbow', name: 'Tęcza', ico: '🌈', price: 1200, reqLvl: 22, rarity: 'legendary' }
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
  if (level >= 30) return '💎 Strażniczka Kryształów';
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
function isItemEquipped(pet, item) {
  if (item.cat === 'wallpaper') return pet.roomTheme === item.val;
  if (item.cat === 'species') return pet.species === item.val;
  if (item.cat === 'fur') return pet.furColor === item.val;
  if (item.cat === 'house') return pet.houseLevel === item.val;
  if (item.cat === 'garden') return (pet.equipped?.garden || []).includes(item.val);
  return ['hat', 'wings', 'hand', 'aura', 'companion'].includes(item.cat) && pet.equipped?.[item.cat] === item.val;
}
function applyEquip(pet, item, allowOff) {
  if (item.cat === 'wallpaper') { pet.roomTheme = item.val; return; }
  if (item.cat === 'species') { pet.species = item.val; return; }
  if (item.cat === 'fur') { pet.furColor = item.val; return; }
  if (item.cat === 'house') { pet.houseLevel = item.val; return; }
  if (item.cat === 'garden') {
    const g = new Set(pet.equipped?.garden || []);
    if (allowOff && g.has(item.val)) g.delete(item.val); else g.add(item.val);
    pet.equipped.garden = [...g]; return;
  }
  if (['hat', 'wings', 'hand', 'aura', 'companion'].includes(item.cat)) {
    pet.equipped[item.cat] = (allowOff && pet.equipped[item.cat] === item.val) ? null : item.val;
  }
}
function countCatOwned(pet, catId) {
  if (catId === 'decor') return { own: pet.roomDecors?.unlocked?.length || 1, tot: ROOM_DECOR_IDS.length };
  const list = SHOP_ITEMS.filter((x) => x.cat === catId);
  return { own: list.filter((it) => it.price === 0 || pet.ownedItems.includes(it.id)).length, tot: list.length };
}
function syncCloudQuiet() { if (isCloudConfigured()) syncPetState().catch(() => {}); }

function ensureDropBadgeStyles() {
  if (document.getElementById('kl-drop-perch-styles')) return;
  const s = document.createElement('style'); s.id = 'kl-drop-perch-styles';
  s.textContent = `
    .sc-play-wrap { position:relative; display:inline-flex; flex-direction:column; align-items:flex-end; }
    .sc-drop-perch { appearance:none; position:relative; margin-bottom:-8px; margin-right:6px; z-index:8; display:inline-flex; align-items:center; gap:5px; padding:3px 10px 3px 6px; border-radius:999px; border:2.5px solid #090d1f; background:linear-gradient(180deg,#1a2654,#0e1433); box-shadow:0 3px 0 #090d1f; color:#ffe866; font-family:var(--sc-font,system-ui); font-size:0.66rem; font-weight:900; text-transform:uppercase; cursor:pointer; transform:skewX(-7deg); }
    .sc-drop-perch.ready { background:linear-gradient(180deg,#ff6ad5,#a818c7); color:#fff; animation:bsBobDrop 1.4s ease-in-out infinite; }
    .sc-svg-ic { display:inline-flex; align-items:center; justify-content:center; }
  `;
  document.head.appendChild(s);
}

export function renderKingdomView(container, callbacks = {}) {
  if (!container) return () => {};
  ensureDropBadgeStyles();
  let room = 'play'; let drawerOpen = false; let shopCat = null;
  let worldCtrl = null; let sleepInterval = null;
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

  function renderHud() {
    const pet = refreshPet(); const ui = loadUiState();
    const gMode = ui.glassesMode || 'dichoptic';
    const lobby = container.querySelector('.bs-lobby');
    if (lobby) { lobby.classList.toggle('drawer-open', drawerOpen); lobby.classList.toggle('is2d', !worldCtrl?.is3D?.()); }
    worldCtrl?.setDrawerOpen(drawerOpen);

    // 1. Góra: Karta Bohaterki + Potrzeby (ikony SVG) + Zasoby (ikony SVG, okulary bez napisu!)
    const card = getActivePlayerCard(pet);
    container.querySelector('#bs-profile').style.borderColor = card.frameObj.bd;
    container.querySelector('#bs-prof-av').textContent = card.avatar;
    container.querySelector('#bs-prof-name').textContent = `LENA • ${pet.petName}`;
    container.querySelector('#bs-prof-sub').innerHTML = `${brawlIcon('star', 13)} POZ. ${pet.level} &bull; ${brawlIcon('trophy', 13)} ${card.totalStars}`;

    const emNum = container.querySelector('#bs-em-num');
    if (pet.emeralds !== displayedEmeralds) {
      animateCountUp(emNum, displayedEmeralds, pet.emeralds);
      displayedEmeralds = pet.emeralds;
    } else emNum.textContent = String(pet.emeralds);

    const ag = getAgilityBadge(pet);
    const agBtn = container.querySelector('#bs-agility');
    agBtn.classList.toggle('chub', ag.chubby);
    agBtn.innerHTML = `<span style="display:inline-flex;align-items:center;gap:4px;">${brawlIcon(ag.ico, 17)} ${ag.text}</span>`;

    const glName = gMode === 'patch' ? 'patch' : (gMode === 'normal' ? 'glasses_normal' : 'glasses');
    container.querySelector('#bs-glasses span').innerHTML = brawlIcon(glName, 25);

    const needsEl = container.querySelector('#bs-needs');
    const needs = [
      { r: 'play', ico: 'heart', val: pet.mood },
      { r: 'kitchen', ico: 'apple', val: pet.hunger },
      { r: 'bath', ico: 'bubble', val: pet.hygiene, warn: (pet.poopCount || 0) > 0 },
      { r: 'sleep', ico: 'bolt', val: Math.round(pet.energy) }
    ];
    needsEl.innerHTML = needs.map((n) => `
      <button type="button" class="bs-need-btn ${room === n.r ? 'active' : ''}" data-room="${n.r}">
        ${n.warn ? '<span class="bs-tag-ribbon red" style="top:-3px;right:-3px;padding:0 3px;">!</span>' : ''}
        <span style="transform:skewX(6deg);">${brawlIcon(n.ico, 20)}</span>
        <div class="bs-need-bar"><div class="bs-need-fill" style="width:${n.val}%;background:${needColor(n.val)};"></div></div>
      </button>`).join('');
    needsEl.querySelectorAll('[data-room]').forEach((b) => b.addEventListener('click', () => { hapticTap(); room = b.dataset.room; drawerOpen = false; renderHud(); }));

    // 2. Lewa krawędź (100% autorskie ikony SVG Supercell!)
    const waterDrops = pet.gardenPlant?.waterDrops || 0;
    const canBuyAny = SHOP_ITEMS.some((it) => !pet.ownedItems.includes(it.id) && pet.level >= it.reqLvl && pet.emeralds >= it.price);
    const skyIcon = (pet.dayTimeTheme || 'sunset') === 'day' ? 'sun' : ((pet.dayTimeTheme || 'sunset') === 'night' ? 'star' : 'moon');
    const leftSide = container.querySelector('#bs-side-left');
    leftSide.innerHTML = `
      <button type="button" class="bs-tile purple" id="bs-btn-shop">${canBuyAny ? '<span class="sc-ribbon-new">NOWE</span>' : ''}<span class="bs-tile-ico">${brawlIcon('wardrobe', 28)}</span><span class="bs-tile-lbl bs-txt">SZAFA</span></button>
      <button type="button" class="bs-tile blue" id="bs-btn-rewards"><span class="bs-tile-ico">${brawlIcon('chest', 28)}</span><span class="bs-tile-lbl bs-txt">NAGRODY</span></button>
      <button type="button" class="bs-tile" id="bs-btn-alchemy"><span class="bs-tile-ico">${brawlIcon('potion', 28)}</span><span class="bs-tile-lbl bs-txt">ELIKSIR</span></button>
      ${room === 'play' && waterDrops > 0
        ? `<button type="button" class="bs-tile green" id="bs-btn-water"><span class="sc-ribbon-new sc-ribbon-hot">${waterDrops}</span><span class="bs-tile-ico">${brawlIcon('water', 28)}</span><span class="bs-tile-lbl bs-txt">PODLEJ</span></button>`
        : `<button type="button" class="bs-tile" id="bs-btn-day"><span class="bs-tile-ico">${brawlIcon(skyIcon, 28)}</span><span class="bs-tile-lbl bs-txt">ARENA</span></button>`}`;
    leftSide.querySelector('#bs-btn-shop')?.addEventListener('click', () => { hapticTap(); shopCat = null; drawerOpen = true; renderHud(); });
    leftSide.querySelector('#bs-btn-rewards')?.addEventListener('click', () => goRewards('tasks'));
    leftSide.querySelector('#bs-btn-alchemy')?.addEventListener('click', () => {
      hapticTap();
      openAlchemyModal({
        onDrink: (res) => { worldCtrl?.triggerTrick(res.recipe.trick || 'spin'); worldCtrl?.triggerCelebration('levelup', res.recipe.ico); renderHud(); },
        onStateChanged: () => { callbacks.onStateChanged?.(); renderHud(); }
      });
    });
    leftSide.querySelector('#bs-btn-water')?.addEventListener('click', handleWaterPlant);
    leftSide.querySelector('#bs-btn-day')?.addEventListener('click', () => {
      hapticTap(); const p = loadPetState(); p.dayTimeTheme = DAY_CYCLE[(DAY_CYCLE.indexOf(p.dayTimeTheme || 'sunset') + 1) % DAY_CYCLE.length];
      savePetState(p, true); syncCloudQuiet(); renderHud();
    });

    // 3. Prawa krawędź: Fotobudka, Ruch, Sztuczki 3D
    const nDrops = pet.pendingDrops?.length || 0;
    const shards = pet.dropShards || 0;
    const unlockedTricks = pet.unlockedTricks || ['spin'];
    const rightSide = container.querySelector('#bs-side-right');
    rightSide.innerHTML = `
      <button type="button" class="bs-tile blue" id="bs-btn-photo"><span class="bs-tile-ico">${brawlIcon('camera', 28)}</span><span class="bs-tile-lbl bs-txt">FOTKA</span></button>
      <button type="button" class="bs-tile green" id="bs-btn-gym">${ag.chubby ? '<span class="sc-ribbon-new sc-ribbon-hot">+⚡</span>' : ''}<span class="bs-tile-ico">${brawlIcon('gym', 28)}</span><span class="bs-tile-lbl bs-txt">RUCH</span></button>
      <div class="bs-tricks-col">${TRICK_BTNS.filter((t) => unlockedTricks.includes(t.id)).map((t) => `<button type="button" class="bs-trick-mini" data-trick="${t.id}" title="${t.label}">${t.ico}</button>`).join('')}</div>`;
    rightSide.querySelector('#bs-btn-photo')?.addEventListener('click', () => {
      hapticTap();
      openPhotoBoothModal({ captureFn: () => worldCtrl?.captureSnapshotDataUrl?.(), triggerPoseFn: () => worldCtrl?.triggerTrick('wink_heart') });
    });
    rightSide.querySelector('#bs-btn-gym')?.addEventListener('click', launchGym);
    rightSide.querySelectorAll('[data-trick]').forEach((b) => b.addEventListener('click', () => { hapticTap(); worldCtrl?.triggerTrick(b.dataset.trick); }));

    // 4. Dolna belka: Pasek Karnetu Sezonu + Ikonka Gwiezdnego Dropu siedząca nad wielkim przyciskiem GRAJ (Screen 4!)
    const botLeft = container.querySelector('#bs-bot-left');
    const prevFoodScroll = botLeft.querySelector('.bs-scroll-food')?.scrollLeft || 0;
    if (room === 'kitchen') {
      const mHtml = MAGIC_TREATS.filter((mt) => (pet.magicTreats?.[mt.id] || 0) > 0).map((mt) => `<button type="button" class="bs-food-btn magic" data-fid="magic_${mt.id}" data-fico="${mt.badge}"><span style="font-size:1.35rem;line-height:1;">${mt.badge}</span><span style="font-size:0.58rem;font-weight:900;color:#ffd2f5;">×${pet.magicTreats[mt.id]}</span></button>`).join('');
      const fHtml = FOOD_CATALOG.map((f) => { const pr = getFoodEffectivePrice(f, pet); return `<button type="button" class="bs-food-btn ${pr === 0 ? 'free' : ''}" data-fid="${f.id}" data-fico="${f.ico}" ${pet.emeralds < pr ? 'disabled' : ''}><span style="font-size:1.35rem;line-height:1;">${f.ico}</span><span style="font-size:0.58rem;font-weight:900;color:#ffe478;">${pr === 0 ? '★' : `${pr}`}</span></button>`; }).join('');
      botLeft.innerHTML = `<div class="bs-scroll-food">${mHtml}${fHtml}</div>`;
      const sf = botLeft.querySelector('.bs-scroll-food'); if (sf) sf.scrollLeft = prevFoodScroll;
      botLeft.querySelectorAll('[data-fid]').forEach((btn) => btn.addEventListener('click', () => {
        const res = feedPet(btn.dataset.fid);
        if (res.ok) { if (res.isMagic) hapticChest(); else hapticPou(); worldCtrl?.feedAnimated(btn.dataset.fid, btn.dataset.fico, false, Boolean(res.overfed)); syncCloudQuiet(); renderHud(); }
      }));
    } else if (room === 'bath') {
      botLeft.innerHTML = `<button type="button" class="bs-act-btn" id="bs-bath-soap">${brawlIcon('bubble', 22)}<span class="bs-txt" style="font-size:0.78rem;">NAMYDL</span></button><button type="button" class="bs-act-btn gold" id="bs-bath-shower">${brawlIcon('water', 22)}<span class="bs-txt" style="font-size:0.78rem;">PRYSZNIC</span></button>`;
      botLeft.querySelector('#bs-bath-soap')?.addEventListener('click', () => { hapticPou(); worldCtrl?.addSoapQuick(); });
      botLeft.querySelector('#bs-bath-shower')?.addEventListener('click', () => { hapticTap(); worldCtrl?.startShower(); });
    } else if (room === 'sleep') {
      botLeft.innerHTML = `<button type="button" class="bs-act-btn ${pet.isSleeping ? 'gold' : ''}" id="bs-sleep-lamp">${brawlIcon(pet.isSleeping ? 'sun' : 'moon', 22)}<span class="bs-txt" style="font-size:0.78rem;">${pet.isSleeping ? 'OBUDŹ' : 'DO SNU'}</span></button>`;
      botLeft.querySelector('#bs-sleep-lamp')?.addEventListener('click', () => { hapticTap(); togglePetSleep(); syncCloudQuiet(); renderHud(); });
    } else {
      const seaProg = getSeasonProgress(pet);
      botLeft.innerHTML = `<button type="button" class="bs-pass-card" id="bs-season-pass"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:0.68rem;font-weight:900;color:#ffe680;"><span style="display:inline-flex;align-items:center;gap:4px;">${brawlIcon('ticket', 18)} SEZON ${seaProg.tier}/20</span><span>${seaProg.unclaimedCount > 0 ? `×${seaProg.unclaimedCount}!` : `${seaProg.pct}%`}</span></div><div class="bs-pass-bar"><div class="bs-pass-fill" style="width:${seaProg.pct}%;"></div></div></button>`;
      botLeft.querySelector('#bs-season-pass')?.addEventListener('click', () => goRewards('season'));
    }

    const perchBtn = container.querySelector('#bs-drop-perch');
    if (perchBtn) {
      perchBtn.classList.toggle('ready', nDrops > 0);
      perchBtn.innerHTML = `${brawlIcon('drop', 20)}<span>${nDrops > 0 ? `DROP ×${nDrops}!` : `${shards}/${DROP_SHARDS_NEEDED}`}</span>`;
    }

    const playBtn = container.querySelector('#bs-play-btn');
    playBtn.classList.toggle('locked', gMode === 'normal');
    playBtn.innerHTML = `<span class="bs-txt" style="display:inline-flex;align-items:center;gap:6px;">${gMode === 'normal' ? brawlIcon('lock', 22) : ''} GRAJ</span>`;
    renderDrawer();
  }

  function renderDrawer() {
    const dr = container.querySelector('#bs-drawer'); if (!dr) return;
    dr.classList.toggle('hidden', !drawerOpen); if (!drawerOpen) { dr.innerHTML = ''; return; }
    const pet = refreshPet();

    if (!shopCat) {
      const catCardsHtml = SHOP_CATEGORIES.map((c) => {
        const cnt = countCatOwned(pet, c.id);
        return `<button type="button" class="bs-cat-card" data-open-cat="${c.id}"><span class="bs-cat-ico">${c.ico}</span><span class="bs-cat-lbl">${c.name}</span><span class="bs-cat-cnt">${cnt.own}/${cnt.tot}</span></button>`;
      }).join('');
      dr.innerHTML = `<div class="bs-dhead"><div style="display:flex;gap:5px;align-items:center;"><input id="bs-name-inp" class="bs-name-inp" maxlength="20" value="${escapeHtml(pet.petName)}"/><button type="button" class="bs-dback" id="bs-savename">✓</button></div><span style="display:inline-flex;align-items:center;gap:4px;font-size:0.8rem;font-weight:900;color:#ffe680;">${brawlIcon('gem', 16)} ${pet.emeralds}</span><button type="button" class="bs-ico-sq" id="bs-dclose" style="width:34px;height:32px;font-size:0.95rem;"><span>✕</span></button></div><div class="bs-cat-grid">${catCardsHtml}</div>`;
      dr.querySelector('#bs-dclose')?.addEventListener('click', () => { hapticTap(); drawerOpen = false; renderHud(); });
      dr.querySelector('#bs-savename')?.addEventListener('click', () => { const v = String(dr.querySelector('#bs-name-inp')?.value || '').trim(); if (!v) return; hapticTap(); const p = loadPetState(); p.petName = v.slice(0, 20); savePetState(p, true); syncCloudQuiet(); renderHud(); });
      dr.querySelectorAll('[data-open-cat]').forEach((b) => b.addEventListener('click', () => { hapticTap(); shopCat = b.dataset.openCat; renderDrawer(); }));
      return;
    }

    const catMeta = SHOP_CATEGORIES.find((c) => c.id === shopCat) || SHOP_CATEGORIES[0];
    const itemsHtml = shopCat === 'decor'
      ? ROOM_DECOR_IDS.map((id) => {
          const m = DECOR_META[id] || { ico: '🛋️', name: 'Mebel', price: 180, rarity: 'common' };
          const owned = pet.roomDecors.unlocked.includes(id); const placed = pet.roomDecors.placed.some((p) => p.id === id && p.room === room);
          return `<button type="button" class="bs-item rar-${m.rarity} ${placed ? 'eq' : ''}" data-decor="${id}" ${(!owned && pet.emeralds < m.price) ? 'disabled' : ''}><span style="font-size:1.65rem;">${m.ico}</span><span style="font-size:0.7rem;font-weight:900;color:#fff;">${escapeHtml(m.name)}</span><span style="font-size:0.66rem;font-weight:900;color:${placed ? '#4ade80' : '#ffe466'};">${owned ? (placed ? '✓ W pokoju' : 'Postaw') : `💎 ${m.price}`}</span></button>`;
        }).join('')
      : SHOP_ITEMS.filter((it) => it.cat === shopCat).map((it) => {
          const owned = it.price === 0 || pet.ownedItems.includes(it.id); const eq = isItemEquipped(pet, it);
          const locked = !owned && pet.level < it.reqLvl; const poor = !owned && !locked && pet.emeralds < it.price;
          const statusTxt = owned ? (eq ? '✓ Założone' : 'Załóż') : (locked ? `🔒 Poz.${it.reqLvl}` : `💎 ${it.price}`);
          return `<button type="button" class="bs-item rar-${it.rarity} ${eq ? 'eq' : ''}" data-item="${it.id}" ${(locked || poor) ? 'disabled' : ''}><span style="font-size:1.65rem;">${it.ico}</span><span style="font-size:0.7rem;font-weight:900;color:#fff;">${escapeHtml(it.name)}</span><span style="font-size:0.66rem;font-weight:900;color:${eq ? '#4ade80' : (locked ? '#9eb0d8' : '#ffe466')};">${statusTxt}</span></button>`;
        }).join('');

    dr.innerHTML = `<div class="bs-dhead"><button type="button" class="bs-dback" id="bs-cat-back">◀ Kategorie</button><strong style="font-size:0.86rem;color:#ffe680;">${catMeta.ico} ${catMeta.name}</strong><button type="button" class="bs-ico-sq" id="bs-dclose" style="width:34px;height:32px;font-size:0.95rem;"><span>✕</span></button></div><div class="bs-items">${itemsHtml}</div>`;
    dr.querySelector('#bs-cat-back')?.addEventListener('click', () => { hapticTap(); shopCat = null; renderDrawer(); });
    dr.querySelector('#bs-dclose')?.addEventListener('click', () => { hapticTap(); drawerOpen = false; shopCat = null; renderHud(); });
    dr.querySelectorAll('[data-decor]').forEach((b) => b.addEventListener('click', () => {
      const id = b.dataset.decor; const m = DECOR_META[id]; if (!m) return; const p = loadPetState();
      if (!p.roomDecors.unlocked.includes(id)) { if (p.emeralds < m.price) return; hapticChest(); p.emeralds -= m.price; p.roomDecors.unlocked.push(id); savePetState(p, true); saveRoomDecorPos(id, room, 24, 66); }
      else if (p.roomDecors.placed.some((x) => x.id === id && x.room === room)) { hapticTap(); p.roomDecors.placed = p.roomDecors.placed.filter((x) => !(x.id === id && x.room === room)); savePetState(p, true); }
      else { hapticTap(); saveRoomDecorPos(id, room, 24, 66); }
      syncCloudQuiet(); callbacks.onStateChanged?.(); renderHud();
    }));
    dr.querySelectorAll('[data-item]').forEach((b) => b.addEventListener('click', () => {
      const it = SHOP_ITEMS.find((x) => x.id === b.dataset.item); if (!it) return; const p = loadPetState();
      const owned = it.price === 0 || p.ownedItems.includes(it.id);
      if (owned) { hapticTap(); applyEquip(p, it, true); savePetState(p, true); worldCtrl?.triggerSkinShowcase(); syncCloudQuiet(); }
      else if (p.level >= it.reqLvl && p.emeralds >= it.price) { hapticChest(); p.emeralds -= it.price; if (!p.ownedItems.includes(it.id)) p.ownedItems.push(it.id); applyEquip(p, it, false); savePetState(p, true); worldCtrl?.triggerSkinShowcase(); syncCloudQuiet(); callbacks.onStateChanged?.(); }
      renderHud();
    }));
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
          <div class="bs-res" id="bs-emeralds"><span style="display:inline-flex;align-items:center;gap:5px;">${brawlIcon('gem', 18)} <span id="bs-em-num">0</span></span></div>
          <button type="button" class="bs-ico-sq gold" id="bs-glasses" aria-label="Okulary"><span>${brawlIcon('glasses', 24)}</span></button>
          <button type="button" class="bs-ico-sq" id="bs-parent-btn" aria-label="Rodzic"><span>${brawlIcon('lock', 22)}</span></button>
        </div>
      </div>
      <div class="bs-side left" id="bs-side-left"></div>
      <div class="bs-side right" id="bs-side-right"></div>
      <div class="bs-bottom">
        <div class="bs-bot-left" id="bs-bot-left"></div>
        <div class="bs-bot-right">
          <div class="sc-play-wrap">
            <button type="button" class="sc-drop-perch" id="bs-drop-perch" aria-label="Gwiezdny Drop"></button>
            <button type="button" class="bs-play-btn" id="bs-play-btn"><span class="bs-txt">GRAJ</span></button>
          </div>
        </div>
      </div>
      <div class="bs-drawer hidden" id="bs-drawer"></div>
    </div>`;

  worldCtrl = mountWorld3D(container.querySelector('#kl-world-host'), {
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
  });

  const openGlasses = () => { hapticTap(); openModeChoiceModal({ showCancel: true, onSelect: () => { callbacks.onStateChanged?.(); renderHud(); } }); };
  container.querySelector('#bs-profile')?.addEventListener('click', () => { hapticTap(); openPlayerCardEditor({ onSaved: () => { callbacks.onStateChanged?.(); renderHud(); } }); });
  container.querySelector('#bs-agility')?.addEventListener('click', launchGym);
  container.querySelector('#bs-glasses')?.addEventListener('click', openGlasses);
  container.querySelector('#bs-parent-btn')?.addEventListener('click', () => { hapticTap(); callbacks.onGoToParent?.(); });
  container.querySelector('#bs-play-btn')?.addEventListener('click', () => { hapticTap(); callbacks.onGoToGames?.(); });
  container.querySelector('#bs-drop-perch')?.addEventListener('click', () => {
    hapticTap();
    const p = loadPetState();
    if ((p.pendingDrops?.length || 0) > 0) openStarDropModal({ onComplete: () => { callbacks.onStateChanged?.(); renderHud(); } });
    else goRewards('tasks');
  });

  sleepInterval = window.setInterval(() => { if (!document.hidden && cachedPet.isSleeping) { cachedPet = tickActiveSleepBoost(1); renderHud(); } }, 1000);
  renderHud();
  return function destroy() { if (sleepInterval !== null) { window.clearInterval(sleepInterval); sleepInterval = null; } worldCtrl?.destroy(); worldCtrl = null; };
}
