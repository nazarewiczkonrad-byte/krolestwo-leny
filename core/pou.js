/**
 * Królestwo Leny v8.1 — Pełnoekranowe 3D Lobby 1:1 w stylu Brawl Stars
 * Overhaul Krok C | Edge-to-Edge 3D Arena, boczne kafelki, karta trybu, wielki przycisk GRAJ & 3D Szafa
 */

import {
  loadPetState, savePetState, openDailyMysteryBox, loadUiState, loadParentConfig,
  getDailyLimitStatus, getTotalStars, waterGardenPlant, saveRoomDecorPos, ROOM_DECOR_IDS
} from './storage.js';
import {
  FOOD_CATALOG, MAGIC_TREATS, getMagicTreatById, getFoodEffectivePrice,
  applyLazyNeedsDecay, feedPet, finishPetBath, cleanOnePoop,
  togglePetSleep, tickActiveSleepBoost, recordBallBounce
} from './needs.js';
import { mountWorld3D } from './three_world.js';
import { openStarDropModal } from './drops.js';
import { isCloudConfigured, syncPetState } from './cloud.js';
import { openModeChoiceModal } from './modegate.js';
import { hapticTap, hapticPou, hapticPurr, hapticChest } from './haptics.js';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

const DAY_CYCLE = Object.freeze(['sunset', 'day', 'night']);
const DAY_ICONS = Object.freeze({ sunset: '🌅', day: '☀️', night: '🌌' });

const TRICK_BTNS = Object.freeze([
  { id: 'spin', ico: '🌀', label: 'Obrót' }, { id: 'flip', ico: '🤸', label: 'Fikołek' },
  { id: 'dance', ico: '💃', label: 'Taniec' }, { id: 'wink_heart', ico: '😉', label: 'Serduszko' },
  { id: 'juggle', ico: '🤹', label: 'Żonglerka' }
]);

const DECOR_META = Object.freeze({
  decor_pillow: { ico: '🛋️', name: 'Poduszka', price: 0 }, decor_poster: { ico: '🖼️', name: 'Plakat', price: 40 },
  decor_bear: { ico: '🧸', name: 'Miś', price: 45 }, decor_plant: { ico: '🪴', name: 'Kwiatek', price: 50 },
  decor_lamp: { ico: '🏮', name: 'Lampka', price: 55 }, decor_shelf: { ico: '📚', name: 'Półka', price: 65 }
});

export const SHOP_CATEGORIES = Object.freeze([
  { id: 'hat', label: '👑 Głowa' }, { id: 'wings', label: '🧚 Skrzydła' },
  { id: 'hand', label: '🪄 Łapka' }, { id: 'aura', label: '✨ Aura' },
  { id: 'fur', label: '🌈 Futerko' }, { id: 'species', label: '🐾 Pupil' },
  { id: 'companion', label: '🐶 Przyjaciel' }, { id: 'wallpaper', label: '🎨 Arena' },
  { id: 'decor', label: '🛋️ Pokój' }, { id: 'house', label: '🏰 Zamek' },
  { id: 'garden', label: '🌸 Ogród' }
]);

export const SHOP_ITEMS = Object.freeze([
  { id: 'room_lavender', cat: 'wallpaper', val: 'lavender', name: 'Lawenda', ico: '💜', price: 0, reqLvl: 1 },
  { id: 'room_sakura', cat: 'wallpaper', val: 'sakura', name: 'Sakura', ico: '🌸', price: 30, reqLvl: 2 },
  { id: 'room_sky', cat: 'wallpaper', val: 'sky', name: 'Błękit', ico: '🩵', price: 35, reqLvl: 3 },
  { id: 'room_mint', cat: 'wallpaper', val: 'mint', name: 'Mięta', ico: '💚', price: 40, reqLvl: 4 },
  { id: 'room_royal', cat: 'wallpaper', val: 'royal', name: 'Złoto', ico: '👑', price: 75, reqLvl: 8 },
  { id: 'species_cat', cat: 'species', val: 'cat', name: 'Kotek', ico: '🐱', price: 0, reqLvl: 1 },
  { id: 'species_bunny', cat: 'species', val: 'bunny', name: 'Króliczek', ico: '🐰', price: 45, reqLvl: 2 },
  { id: 'species_fox', cat: 'species', val: 'fox', name: 'Lisek', ico: '🦊', price: 90, reqLvl: 5 },
  { id: 'species_dragon', cat: 'species', val: 'dragon', name: 'Smoczek', ico: '🐲', price: 180, reqLvl: 12 },
  { id: 'fur_cream', cat: 'fur', val: 'cream', name: 'Kremowe', ico: '🤍', price: 0, reqLvl: 1 },
  { id: 'fur_ginger', cat: 'fur', val: 'ginger', name: 'Rude', ico: '🧡', price: 25, reqLvl: 2 },
  { id: 'fur_lavender', cat: 'fur', val: 'lavender', name: 'Lawenda', ico: '💜', price: 35, reqLvl: 3 },
  { id: 'fur_sky', cat: 'fur', val: 'sky', name: 'Błękitne', ico: '🩵', price: 45, reqLvl: 4 },
  { id: 'fur_mint', cat: 'fur', val: 'mint', name: 'Miętowe', ico: '💚', price: 55, reqLvl: 6 },
  { id: 'fur_gold', cat: 'fur', val: 'gold', name: 'Złociste', ico: '💛', price: 160, reqLvl: 25 },
  { id: 'hat_sakura', cat: 'hat', val: 'hat_sakura', name: 'Wianek', ico: '🌸', price: 30, reqLvl: 2 },
  { id: 'hat_bow', cat: 'hat', val: 'hat_bow', name: 'Kokarda', ico: '🎀', price: 40, reqLvl: 4 },
  { id: 'hat_headphones', cat: 'hat', val: 'hat_headphones', name: 'Słuchawki', ico: '🎧', price: 65, reqLvl: 6 },
  { id: 'hat_wizard', cat: 'hat', val: 'hat_wizard', name: 'Kapelusz', ico: '🧙', price: 95, reqLvl: 10 },
  { id: 'hat_tiara', cat: 'hat', val: 'hat_tiara', name: 'Diadem', ico: '👸', price: 140, reqLvl: 18 },
  { id: 'hat_crown', cat: 'hat', val: 'hat_crown', name: 'Korona', ico: '👑', price: 220, reqLvl: 30 },
  { id: 'wings_butterfly', cat: 'wings', val: 'wings_butterfly', name: 'Motyl', ico: '🦋', price: 85, reqLvl: 9 },
  { id: 'wings_fairy', cat: 'wings', val: 'wings_fairy', name: 'Wróżka', ico: '🧚', price: 110, reqLvl: 15 },
  { id: 'wings_crystal', cat: 'wings', val: 'wings_crystal', name: 'Kryształ', ico: '💎', price: 165, reqLvl: 22 },
  { id: 'wings_angel', cat: 'wings', val: 'wings_angel', name: 'Anioł', ico: '🪽', price: 210, reqLvl: 28 },
  { id: 'hand_balloon', cat: 'hand', val: 'hand_balloon', name: 'Balonik', ico: '🎈', price: 35, reqLvl: 3 },
  { id: 'hand_lantern', cat: 'hand', val: 'hand_lantern', name: 'Latarenka', ico: '🏮', price: 55, reqLvl: 7 },
  { id: 'hand_wand', cat: 'hand', val: 'hand_wand', name: 'Różdżka', ico: '🪄', price: 90, reqLvl: 11 },
  { id: 'hand_sword', cat: 'hand', val: 'hand_sword', name: 'Mieczyk', ico: '🗡️', price: 130, reqLvl: 16 },
  { id: 'aura_stars', cat: 'aura', val: 'aura_stars', name: 'Gwiazdki', ico: '✨', price: 75, reqLvl: 8 },
  { id: 'aura_hearts', cat: 'aura', val: 'aura_hearts', name: 'Serduszka', ico: '💖', price: 105, reqLvl: 14 },
  { id: 'aura_rainbow', cat: 'aura', val: 'aura_rainbow', name: 'Tęcza', ico: '🌈', price: 175, reqLvl: 24 },
  { id: 'aura_legend', cat: 'aura', val: 'aura_legend', name: 'Legenda', ico: '🌟', price: 260, reqLvl: 40 },
  { id: 'comp_butterfly', cat: 'companion', val: 'comp_butterfly', name: 'Motylek', ico: '🦋', price: 60, reqLvl: 7 },
  { id: 'comp_puppy', cat: 'companion', val: 'comp_puppy', name: 'Piesek', ico: '🐶', price: 110, reqLvl: 10 },
  { id: 'comp_owl', cat: 'companion', val: 'comp_owl', name: 'Sówka', ico: '🦉', price: 170, reqLvl: 20 },
  { id: 'comp_dragon', cat: 'companion', val: 'comp_dragon', name: 'Smoczek', ico: '🐉', price: 240, reqLvl: 30 },
  { id: 'house_1', cat: 'house', val: 1, name: 'Domek', ico: '🏡', price: 0, reqLvl: 1 },
  { id: 'house_2', cat: 'house', val: 2, name: 'Willa', ico: '🏘️', price: 95, reqLvl: 8 },
  { id: 'house_3', cat: 'house', val: 3, name: 'Zamek', ico: '🏰', price: 190, reqLvl: 20 },
  { id: 'house_4', cat: 'house', val: 4, name: 'Pałac', ico: '👑', price: 320, reqLvl: 30 },
  { id: 'garden_flowers', cat: 'garden', val: 'garden_flowers', name: 'Kwiaty', ico: '🌷', price: 30, reqLvl: 2 },
  { id: 'garden_lanterns', cat: 'garden', val: 'garden_lanterns', name: 'Lampiony', ico: '🏮', price: 60, reqLvl: 6 },
  { id: 'garden_mushrooms', cat: 'garden', val: 'garden_mushrooms', name: 'Grzybki', ico: '🍄', price: 75, reqLvl: 9 },
  { id: 'garden_fountain', cat: 'garden', val: 'garden_fountain', name: 'Fontanna', ico: '⛲', price: 120, reqLvl: 15 },
  { id: 'garden_gazebo', cat: 'garden', val: 'garden_gazebo', name: 'Altanka', ico: '⛩️', price: 145, reqLvl: 18 },
  { id: 'garden_rainbow', cat: 'garden', val: 'garden_rainbow', name: 'Tęcza', ico: '🌈', price: 185, reqLvl: 22 }
]);

export const LEVEL_MILESTONES = Object.freeze([
  { level: 2, title: 'Wianek Sakury + 20 💎', emeralds: 20, unlockItem: 'hat_sakura' },
  { level: 4, title: 'Błękitne Futerko + 25 💎', emeralds: 25, unlockItem: 'fur_sky' },
  { level: 6, title: 'Słuchawki LED + 30 💎', emeralds: 30, unlockItem: 'hat_headphones' },
  { level: 8, title: 'Sznur Lampionów + 40 💎', emeralds: 40, unlockItem: 'garden_lanterns' },
  { level: 10, title: 'Skrzynia Poz. 10: Złoty Piesek', emeralds: 50, unlockItem: 'comp_puppy' },
  { level: 15, title: 'Skrzydła Wróżki + 60 💎', emeralds: 60, unlockItem: 'wings_fairy' },
  { level: 20, title: 'Śnieżna Sówka + 80 💎', emeralds: 80, unlockItem: 'comp_owl' },
  { level: 25, title: 'Złociste Futerko + 100 💎', emeralds: 100, unlockItem: 'fur_gold' },
  { level: 30, title: 'Złota Korona + 150 💎', emeralds: 150, unlockItem: 'hat_crown' },
  { level: 35, title: 'Tytuł: Mistrzyni Fuzji + 120 💎', emeralds: 120, unlockItem: null },
  { level: 40, title: 'Królowa Gwiazd + Leg. Aura', emeralds: 180, unlockItem: 'aura_legend' },
  { level: 50, title: 'Legenda Królestwa + 300 💎', emeralds: 300, unlockItem: null }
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
  return p === 0 ? { text: '⚡ Zwinny', chubby: false } : { text: `🎈 Pączuś ×${p}`, chubby: true };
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
function syncCloudQuiet() { if (isCloudConfigured()) syncPetState().catch(() => {}); }

export function renderKingdomView(container, callbacks = {}) {
  if (!container) return () => {};
  let room = 'play'; let drawerOpen = false; let shopCat = 'hat';
  let worldCtrl = null; let sleepInterval = null;
  let cachedPet = applyLazyNeedsDecay(loadPetState());

  const refreshPet = () => { cachedPet = loadPetState(); return cachedPet; };
  const launchGym = () => { hapticTap(); if (callbacks.onStartGymWorkout) callbacks.onStartGymWorkout(); else callbacks.onGoToGames?.(); };

  function handleWaterPlant() {
    const res = waterGardenPlant(); if (!res) return;
    if (res.bloomedSpecies) { hapticChest(); worldCtrl?.triggerPlantBloom(); }
    else { hapticPou(); worldCtrl?.triggerCelebration('clean', '💧'); }
    syncCloudQuiet(); callbacks.onStateChanged?.(); renderHud();
  }

  function renderHud() {
    const pet = refreshPet(); const ui = loadUiState(); const cfg = loadParentConfig();
    const gMode = ui.glassesMode || 'dichoptic';
    const lobby = container.querySelector('.bs-lobby');
    if (lobby) { lobby.classList.toggle('drawer-open', drawerOpen); lobby.classList.toggle('is2d', !worldCtrl?.is3D?.()); }
    worldCtrl?.setDrawerOpen(drawerOpen);

    // 1. Góra: Profil + Potrzeby + Zasoby
    const totalStars = getTotalStars(pet);
    container.querySelector('#bs-prof-sub').textContent = `⭐ POZ. ${pet.level} • 🏆 ${totalStars}`;
    container.querySelector('#bs-hero-name').textContent = `🐾 ${pet.petName}`;
    container.querySelector('#bs-hero-lvl').textContent = `POZ. ${pet.level}`;
    container.querySelector('#bs-emeralds').textContent = `💎 ${pet.emeralds}`;

    const ag = getAgilityBadge(pet);
    const agBtn = container.querySelector('#bs-agility');
    agBtn.classList.toggle('chub', ag.chubby);
    agBtn.querySelector('span').textContent = ag.text;

    const glBtn = container.querySelector('#bs-glasses');
    glBtn.querySelector('span').textContent = gMode === 'patch' ? '🩹 TAŚMA' : (gMode === 'normal' ? '🤓 ZWYKŁE' : '👓 R/G');

    const needsEl = container.querySelector('#bs-needs');
    const needs = [
      { r: 'play', ico: '💛', val: pet.mood },
      { r: 'kitchen', ico: '🍎', val: pet.hunger },
      { r: 'bath', ico: (pet.poopCount || 0) > 0 ? '💩' : '🫧', val: pet.hygiene },
      { r: 'sleep', ico: '⚡', val: Math.round(pet.energy) }
    ];
    needsEl.innerHTML = needs.map((n) => `
      <button type="button" class="bs-need-btn ${room === n.r ? 'active' : ''}" data-room="${n.r}">
        <span>${n.ico}</span><div class="bs-need-bar"><div class="bs-need-fill" style="width:${n.val}%;background:${needColor(n.val)};"></div></div>
      </button>`).join('');
    needsEl.querySelectorAll('[data-room]').forEach((b) => b.addEventListener('click', () => { hapticTap(); room = b.dataset.room; drawerOpen = false; renderHud(); }));

    // 2. Lewa kolumna kafelków Brawl Stars
    const waterDrops = pet.gardenPlant?.waterDrops || 0;
    const canBuyAny = SHOP_ITEMS.some((it) => !pet.ownedItems.includes(it.id) && pet.level >= it.reqLvl && pet.emeralds >= it.price);
    const leftSide = container.querySelector('#bs-side-left');
    leftSide.innerHTML = `
      <button type="button" class="bs-tile purple" id="bs-btn-shop">
        ${canBuyAny ? '<span class="bs-tag-ribbon">NOWE</span>' : ''}
        <span class="bs-tile-ico">👗</span><span class="bs-tile-lbl bs-txt">SZAFA</span>
      </button>
      <button type="button" class="bs-tile blue" id="bs-btn-rewards">
        <span class="bs-tile-ico">🎁</span><span class="bs-tile-lbl bs-txt">NAGRODY</span>
      </button>
      ${room === 'play' && waterDrops > 0
        ? `<button type="button" class="bs-tile green" id="bs-btn-water"><span class="bs-tag-ribbon red">${waterDrops}</span><span class="bs-tile-ico">💧</span><span class="bs-tile-lbl bs-txt">PODLEJ</span></button>`
        : `<button type="button" class="bs-tile" id="bs-btn-day"><span class="bs-tile-ico">${DAY_ICONS[pet.dayTimeTheme || 'sunset'] || '🌅'}</span><span class="bs-tile-lbl bs-txt">NIEBO</span></button>`}`;
    leftSide.querySelector('#bs-btn-shop')?.addEventListener('click', () => { hapticTap(); drawerOpen = true; renderHud(); });
    leftSide.querySelector('#bs-btn-rewards')?.addEventListener('click', () => { hapticTap(); callbacks.onGoToRewards?.(); });
    leftSide.querySelector('#bs-btn-water')?.addEventListener('click', handleWaterPlant);
    leftSide.querySelector('#bs-btn-day')?.addEventListener('click', () => {
      hapticTap(); const p = loadPetState();
      p.dayTimeTheme = DAY_CYCLE[(DAY_CYCLE.indexOf(p.dayTimeTheme || 'sunset') + 1) % DAY_CYCLE.length];
      savePetState(p, true); syncCloudQuiet(); renderHud();
    });

    // 3. Prawa kolumna kafelków (Dropy 3D, Gimnastyka, Sztuczki 3D)
    const nDrops = pet.pendingDrops?.length || 0;
    const unlockedTricks = pet.unlockedTricks || ['spin'];
    const rightSide = container.querySelector('#bs-side-right');
    rightSide.innerHTML = `
      ${nDrops > 0 ? `<button type="button" class="bs-tile drop" id="bs-btn-drop"><span class="bs-tag-ribbon red">×${nDrops}</span><span class="bs-tile-ico">🌟</span><span class="bs-tile-lbl bs-txt">DROP 3D</span></button>` : ''}
      <button type="button" class="bs-tile green" id="bs-btn-gym">${ag.chubby ? '<span class="bs-tag-ribbon red">+⚡</span>' : ''}<span class="bs-tile-ico">🤸</span><span class="bs-tile-lbl bs-txt">RUCH</span></button>
      <div class="bs-tricks-col">${TRICK_BTNS.filter((t) => unlockedTricks.includes(t.id)).map((t) => `<button type="button" class="bs-trick-mini" data-trick="${t.id}" title="${t.label}">${t.ico}</button>`).join('')}</div>`;
    rightSide.querySelector('#bs-btn-drop')?.addEventListener('click', () => { hapticTap(); openStarDropModal({ onComplete: () => { callbacks.onStateChanged?.(); renderHud(); } }); });
    rightSide.querySelector('#bs-btn-gym')?.addEventListener('click', launchGym);
    rightSide.querySelectorAll('[data-trick]').forEach((b) => b.addEventListener('click', () => { hapticTap(); worldCtrl?.triggerTrick(b.dataset.trick); }));

    // 4. Dolna belka 1:1 Brawl Stars
    const daily = getDailyLimitStatus(pet, cfg, ui.lastTherapyMode || 'dichoptic');
    const goalMin = Math.min(10, Math.round((daily.totalPlayedSec / 60) * 10) / 10);
    const goalPct = Math.min(100, Math.round((daily.totalPlayedSec / 600) * 100));
    const botLeft = container.querySelector('#bs-bot-left');

    if (room === 'kitchen') {
      const mHtml = MAGIC_TREATS.filter((mt) => (pet.magicTreats?.[mt.id] || 0) > 0).map((mt) => `<button type="button" class="bs-food-btn magic" data-fid="magic_${mt.id}" data-fico="${mt.badge}"><span style="font-size:1.35rem;line-height:1;">${mt.badge}</span><span style="font-size:0.58rem;font-weight:900;color:#ffd2f5;">×${pet.magicTreats[mt.id]}</span></button>`).join('');
      const fHtml = FOOD_CATALOG.map((f) => { const pr = getFoodEffectivePrice(f, pet); return `<button type="button" class="bs-food-btn ${pr === 0 ? 'free' : ''}" data-fid="${f.id}" data-fico="${f.ico}" ${pet.emeralds < pr ? 'disabled' : ''}><span style="font-size:1.35rem;line-height:1;">${f.ico}</span><span style="font-size:0.58rem;font-weight:900;color:#ffe478;">${pr === 0 ? '★' : `💎${pr}`}</span></button>`; }).join('');
      botLeft.innerHTML = `<div class="bs-scroll-food">${mHtml}${fHtml}</div>`;
      botLeft.querySelectorAll('[data-fid]').forEach((btn) => btn.addEventListener('click', () => {
        const res = feedPet(btn.dataset.fid);
        if (res.ok) { if (res.isMagic) hapticChest(); else hapticPou(); worldCtrl?.feedAnimated(btn.dataset.fid, btn.dataset.fico, false, Boolean(res.overfed)); syncCloudQuiet(); renderHud(); }
      }));
    } else if (room === 'bath') {
      botLeft.innerHTML = `<button type="button" class="bs-act-btn" id="bs-bath-soap"><span style="font-size:1.3rem;">🧽</span><span class="bs-txt" style="font-size:0.78rem;">NAMYDL</span></button><button type="button" class="bs-act-btn gold" id="bs-bath-shower"><span style="font-size:1.3rem;">🚿</span><span class="bs-txt" style="font-size:0.78rem;">PRYSZNIC</span></button>`;
      botLeft.querySelector('#bs-bath-soap')?.addEventListener('click', () => { hapticPou(); worldCtrl?.addSoapQuick(); });
      botLeft.querySelector('#bs-bath-shower')?.addEventListener('click', () => { hapticTap(); worldCtrl?.startShower(); });
    } else if (room === 'sleep') {
      botLeft.innerHTML = `<button type="button" class="bs-act-btn ${pet.isSleeping ? 'gold' : ''}" id="bs-sleep-lamp"><span style="font-size:1.3rem;">${pet.isSleeping ? '☀️' : '🌙'}</span><span class="bs-txt" style="font-size:0.78rem;">${pet.isSleeping ? 'OBUDŹ' : 'DO SNU'}</span></button>`;
      botLeft.querySelector('#bs-sleep-lamp')?.addEventListener('click', () => { hapticTap(); togglePetSleep(); syncCloudQuiet(); renderHud(); });
    } else {
      botLeft.innerHTML = `<button type="button" class="bs-pass-card" id="bs-goal-pass"><div style="display:flex;justify-content:space-between;gap:8px;font-size:0.68rem;font-weight:900;color:#ffe680;"><span>🎯 CEL DNIA</span><span>${goalMin}/10m</span></div><div class="bs-pass-bar"><div class="bs-pass-fill" style="width:${goalPct}%;"></div></div></button>`;
      botLeft.querySelector('#bs-goal-pass')?.addEventListener('click', () => { hapticTap(); callbacks.onGoToRewards?.(); });
    }

    const modeCard = container.querySelector('#bs-mode-card');
    const mIco = gMode === 'patch' ? '🩹' : (gMode === 'normal' ? '🤓' : '👓');
    const mTitle = gMode === 'patch' ? 'MATOWA TAŚMA' : (gMode === 'normal' ? 'TYLKO PUPIL' : 'WYSPY R/G');
    const mSub = gMode === 'patch' ? '9 PL + 8 AKCJI' : (gMode === 'normal' ? 'ZAŁÓŻ OKULARY' : '24 GRY • 4 WYSPY');
    modeCard.innerHTML = `<span class="bs-mode-ico">${mIco}</span><div class="bs-mode-txt"><span class="bs-txt" style="font-size:0.78rem;">${mTitle}</span><span style="font-size:0.64rem;font-weight:800;color:#9cc4ff;">${mSub}</span></div><span class="bs-mode-tag">ZMIEŃ</span>`;

    const playBtn = container.querySelector('#bs-play-btn');
    playBtn.classList.toggle('locked', gMode === 'normal');
    playBtn.innerHTML = `<span class="bs-txt">${gMode === 'normal' ? '🔒 GRAJ' : 'GRAJ'}</span>`;

    renderDrawer();
  }

  function renderDrawer() {
    const dr = container.querySelector('#bs-drawer'); if (!dr) return;
    dr.classList.toggle('hidden', !drawerOpen);
    if (!drawerOpen) { dr.innerHTML = ''; return; }
    const pet = refreshPet();
    const itemsHtml = shopCat === 'decor'
      ? ROOM_DECOR_IDS.map((id) => {
          const m = DECOR_META[id] || { ico: '🛋️', name: 'Mebel', price: 50 };
          const owned = pet.roomDecors.unlocked.includes(id);
          const placed = pet.roomDecors.placed.some((p) => p.id === id && p.room === room);
          return `<button type="button" class="bs-item ${placed ? 'eq' : ''}" data-decor="${id}" ${(!owned && pet.emeralds < m.price) ? 'disabled' : ''}><span style="font-size:1.5rem;">${m.ico}</span><span style="font-size:0.66rem;font-weight:900;color:${placed ? '#ffe466' : '#dbe5ff'};">${owned ? (placed ? '✓ W pokoju' : `+ ${escapeHtml(m.name)}`) : `💎${m.price}`}</span></button>`;
        }).join('')
      : SHOP_ITEMS.filter((it) => it.cat === shopCat).map((it) => {
          const owned = it.price === 0 || pet.ownedItems.includes(it.id);
          const eq = isItemEquipped(pet, it);
          const locked = !owned && pet.level < it.reqLvl;
          const poor = !owned && !locked && pet.emeralds < it.price;
          return `<button type="button" class="bs-item ${eq ? 'eq' : ''}" data-item="${it.id}" ${(locked || poor) ? 'disabled' : ''}><span style="font-size:1.5rem;">${it.ico}</span><span style="font-size:0.66rem;font-weight:900;color:${eq ? '#ffe466' : '#dbe5ff'};">${owned ? (eq ? '✓' : escapeHtml(it.name)) : (locked ? `🔒${it.reqLvl}` : `💎${it.price}`)}</span></button>`;
        }).join('');

    dr.innerHTML = `
      <div class="bs-dhead">
        <div style="display:flex;gap:5px;align-items:center;"><input id="bs-name-inp" class="bs-name-inp" maxlength="20" value="${escapeHtml(pet.petName)}"/><button type="button" class="bs-cat active" id="bs-savename">✓</button></div>
        <button type="button" class="bs-menu-btn" id="bs-dclose" style="width:32px;height:32px;">✕</button>
      </div>
      <div class="bs-cats">${SHOP_CATEGORIES.map((c) => `<button type="button" class="bs-cat ${shopCat === c.id ? 'active' : ''}" data-cat="${c.id}">${c.label}</button>`).join('')}</div>
      <div class="bs-items">${itemsHtml}</div>`;

    dr.querySelector('#bs-dclose')?.addEventListener('click', () => { hapticTap(); drawerOpen = false; renderHud(); });
    dr.querySelector('#bs-savename')?.addEventListener('click', () => {
      const v = String(dr.querySelector('#bs-name-inp')?.value || '').trim(); if (!v) return;
      hapticTap(); const p = loadPetState(); p.petName = v.slice(0, 20); savePetState(p, true); syncCloudQuiet(); renderHud();
    });
    dr.querySelectorAll('[data-cat]').forEach((b) => b.addEventListener('click', () => { hapticTap(); shopCat = b.dataset.cat; renderDrawer(); }));
    dr.querySelectorAll('[data-decor]').forEach((b) => b.addEventListener('click', () => {
      const id = b.dataset.decor; const m = DECOR_META[id]; if (!m) return;
      const p = loadPetState();
      if (!p.roomDecors.unlocked.includes(id)) {
        if (p.emeralds < m.price) return;
        hapticChest(); p.emeralds -= m.price; p.roomDecors.unlocked.push(id); savePetState(p, true); saveRoomDecorPos(id, room, 24, 66);
      } else if (p.roomDecors.placed.some((x) => x.id === id && x.room === room)) {
        hapticTap(); p.roomDecors.placed = p.roomDecors.placed.filter((x) => !(x.id === id && x.room === room)); savePetState(p, true);
      } else { hapticTap(); saveRoomDecorPos(id, room, 24, 66); }
      syncCloudQuiet(); callbacks.onStateChanged?.(); renderHud();
    }));
    dr.querySelectorAll('[data-item]').forEach((b) => b.addEventListener('click', () => {
      const it = SHOP_ITEMS.find((x) => x.id === b.dataset.item); if (!it) return;
      const p = loadPetState(); const owned = it.price === 0 || p.ownedItems.includes(it.id);
      if (owned) { hapticTap(); applyEquip(p, it, true); savePetState(p, true); worldCtrl?.triggerSkinShowcase(); syncCloudQuiet(); }
      else if (p.level >= it.reqLvl && p.emeralds >= it.price) {
        hapticChest(); p.emeralds -= it.price; if (!p.ownedItems.includes(it.id)) p.ownedItems.push(it.id);
        applyEquip(p, it, false); savePetState(p, true); worldCtrl?.triggerSkinShowcase(); syncCloudQuiet(); callbacks.onStateChanged?.();
      }
      renderHud();
    }));
  }

  container.innerHTML = `
    <div class="bs-lobby">
      <div id="kl-world-host" class="bs-canvas-host"></div>
      <div class="bs-top">
        <div class="bs-top-l">
          <button type="button" class="bs-profile" id="bs-profile"><div class="bs-prof-av">🐾</div><div class="bs-prof-meta"><span class="bs-prof-name bs-txt">LENA</span><span class="bs-prof-sub" id="bs-prof-sub">⭐ POZ. 1</span></div></button>
          <div class="bs-needs" id="bs-needs"></div>
        </div>
        <div class="bs-top-r">
          <button type="button" class="bs-res" id="bs-agility"><span>⚡ Zwinny</span></button>
          <div class="bs-res"><span id="bs-emeralds">💎 0</span></div>
          <button type="button" class="bs-res gold" id="bs-glasses"><span>👓 R/G</span></button>
          <button type="button" class="bs-menu-btn" id="bs-parent-btn" aria-label="Rodzic">🔒</button>
        </div>
      </div>
      <div class="bs-hero-tag"><span class="bs-txt" id="bs-hero-name" style="font-size:0.78rem;">🐾 MRUCZEK</span><span class="bs-hero-lvl" id="bs-hero-lvl">POZ. 1</span></div>
      <button type="button" class="bs-hanger-btn" id="bs-hanger-btn" aria-label="Szafa 3D">👗</button>
      <div class="bs-side left" id="bs-side-left"></div>
      <div class="bs-side right" id="bs-side-right"></div>
      <div class="bs-bottom">
        <div class="bs-bot-left" id="bs-bot-left"></div>
        <div class="bs-bot-right">
          <button type="button" class="bs-mode-card" id="bs-mode-card"></button>
          <button type="button" class="bs-play-btn" id="bs-play-btn"><span class="bs-txt">GRAJ</span></button>
        </div>
      </div>
      <div class="bs-drawer hidden" id="bs-drawer"></div>
    </div>`;

  worldCtrl = mountWorld3D(container.querySelector('#kl-world-host'), {
    getPetState: () => cachedPet, getRoom: () => room,
    onPetTap: () => {
      hapticPou(); const p = loadPetState();
      if (p.isSleeping) { p.isSleeping = false; savePetState(p, true); syncCloudQuiet(); renderHud(); return; }
      p.mood = Math.min(100, p.mood + 5); p.daily.petInteractionsToday = (p.daily.petInteractionsToday || 0) + 1;
      savePetState(p, true); syncCloudQuiet(); renderHud();
    },
    onPetPurr: () => hapticPurr(),
    onWakeByAction: () => { const p = loadPetState(); if (p.isSleeping) { p.isSleeping = false; savePetState(p, true); syncCloudQuiet(); renderHud(); } },
    onMysteryBoxTap: () => {
      const res = openDailyMysteryBox(); if (!res) return;
      hapticChest(); worldCtrl?.triggerBoxOpen(getMagicTreatById(res.treatId)?.badge || '🧁');
      syncCloudQuiet(); callbacks.onStateChanged?.(); renderHud();
    },
    onPoopTap: () => { const res = cleanOnePoop(); if (res.ok) { hapticPou(); syncCloudQuiet(); callbacks.onStateChanged?.(); renderHud(); } },
    onPlantTap: handleWaterPlant,
    onStarCatch: () => { const p = loadPetState(); p.emeralds += 3; savePetState(p, true); hapticChest(); syncCloudQuiet(); callbacks.onStateChanged?.(); renderHud(); },
    onDecorMoved: (id, rm, xPct, yPct) => { saveRoomDecorPos(id, rm, xPct, yPct); hapticTap(); syncCloudQuiet(); },
    onFoodDropped: (foodId) => { const res = feedPet(foodId); if (res.ok) { if (res.isMagic) hapticChest(); else hapticPou(); syncCloudQuiet(); renderHud(); } return res; },
    onBallBounce: () => { hapticPou(); recordBallBounce(); renderHud(); },
    onSoapAdd: () => hapticPou(),
    onBathClean: () => { hapticPou(); finishPetBath(); syncCloudQuiet(); renderHud(); },
    onLampToggle: () => { hapticTap(); togglePetSleep(); syncCloudQuiet(); renderHud(); }
  });

  const openGlasses = () => { hapticTap(); openModeChoiceModal({ showCancel: true, onSelect: () => { callbacks.onStateChanged?.(); renderHud(); } }); };
  container.querySelector('#bs-profile')?.addEventListener('click', () => { hapticTap(); callbacks.onGoToRewards?.(); });
  container.querySelector('#bs-agility')?.addEventListener('click', launchGym);
  container.querySelector('#bs-glasses')?.addEventListener('click', openGlasses);
  container.querySelector('#bs-mode-card')?.addEventListener('click', openGlasses);
  container.querySelector('#bs-parent-btn')?.addEventListener('click', () => { hapticTap(); callbacks.onGoToParent?.(); });
  container.querySelector('#bs-hanger-btn')?.addEventListener('click', () => { hapticTap(); drawerOpen = true; renderHud(); });
  container.querySelector('#bs-play-btn')?.addEventListener('click', () => { hapticTap(); callbacks.onGoToGames?.(); });

  sleepInterval = window.setInterval(() => {
    if (document.hidden) return;
    if (cachedPet.isSleeping) { cachedPet = tickActiveSleepBoost(1); renderHud(); }
  }, 1000);

  renderHud();
  return function destroy() { if (sleepInterval !== null) { window.clearInterval(sleepInterval); sleepInterval = null; } worldCtrl?.destroy(); worldCtrl = null; };
}
