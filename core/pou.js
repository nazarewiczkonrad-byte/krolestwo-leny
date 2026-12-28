/**
 * Królestwo Leny MAX — Prosty ekran Pupila jak w Pou (v5.0)
 * Krok 7.3 | 4 okrągłe mierniki + 4 Pokoje (Kuchnia / Łazienka / Sypialnia / Zabawa & Szafa)
 */

import {
  clamp,
  loadPetState,
  savePetState,
  getXpProgress
} from './storage.js';
import {
  FOOD_CATALOG,
  getFoodEffectivePrice,
  getBodyShapeInfo,
  applyLazyNeedsDecay,
  feedPet,
  finishPetBath,
  togglePetSleep,
  tickActiveSleepBoost,
  recordBallBounce,
  getNeedHintLine
} from './needs.js';
import { mountWorldScene } from './world.js';
import { isCloudConfigured, syncPetState } from './cloud.js';
import { openModeChoiceModal } from './modegate.js';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

export const SHOP_CATEGORIES = Object.freeze([
  { id: 'species', label: '🐾 Pupil' }, { id: 'fur', label: '🎨 Futerko' },
  { id: 'hat', label: '👑 Głowa' }, { id: 'wings', label: '🧚 Skrzydła' },
  { id: 'hand', label: '🪄 Łapka' }, { id: 'aura', label: '✨ Aura' },
  { id: 'companion', label: '🐶 Przyjaciel' }, { id: 'house', label: '🏰 Pałac' },
  { id: 'garden', label: '🌸 Ogród' }
]);

export const SHOP_ITEMS = Object.freeze([
  { id: 'species_cat',    cat: 'species',   val: 'cat',      name: 'Kotek',             ico: '🐱', price: 0,   reqLvl: 1 },
  { id: 'species_bunny',  cat: 'species',   val: 'bunny',    name: 'Króliczek',         ico: '🐰', price: 45,  reqLvl: 2 },
  { id: 'species_fox',    cat: 'species',   val: 'fox',      name: 'Lisek',             ico: '🦊', price: 90,  reqLvl: 5 },
  { id: 'species_dragon', cat: 'species',   val: 'dragon',   name: 'Smoczek',           ico: '🐲', price: 180, reqLvl: 12 },
  { id: 'fur_cream',      cat: 'fur',       val: 'cream',    name: 'Kremowe',           ico: '🤍', price: 0,   reqLvl: 1 },
  { id: 'fur_ginger',     cat: 'fur',       val: 'ginger',   name: 'Rude Słoneczne',    ico: '🧡', price: 25,  reqLvl: 2 },
  { id: 'fur_lavender',   cat: 'fur',       val: 'lavender', name: 'Lawendowe',         ico: '💜', price: 35,  reqLvl: 3 },
  { id: 'fur_sky',        cat: 'fur',       val: 'sky',      name: 'Błękit Nieba',      ico: '🩵', price: 45,  reqLvl: 4 },
  { id: 'fur_mint',       cat: 'fur',       val: 'mint',     name: 'Miętowe',           ico: '💚', price: 55,  reqLvl: 6 },
  { id: 'fur_gold',       cat: 'fur',       val: 'gold',     name: 'Złociste Mistrza',  ico: '💛', price: 160, reqLvl: 25 },
  { id: 'hat_sakura',     cat: 'hat',       val: 'hat_sakura',     name: 'Wianek Sakury',      ico: '🌸', price: 30,  reqLvl: 2 },
  { id: 'hat_bow',        cat: 'hat',       val: 'hat_bow',        name: 'Królewska Kokarda',  ico: '🎀', price: 40,  reqLvl: 4 },
  { id: 'hat_headphones', cat: 'hat',       val: 'hat_headphones', name: 'Słuchawki LED',      ico: '🎧', price: 65,  reqLvl: 6 },
  { id: 'hat_wizard',     cat: 'hat',       val: 'hat_wizard',     name: 'Kapelusz Maga',      ico: '🧙', price: 95,  reqLvl: 10 },
  { id: 'hat_tiara',      cat: 'hat',       val: 'hat_tiara',      name: 'Diadem Gwiazd',      ico: '👸', price: 140, reqLvl: 18 },
  { id: 'hat_crown',      cat: 'hat',       val: 'hat_crown',      name: 'Korona Mistrza',     ico: '👑', price: 220, reqLvl: 30 },
  { id: 'wings_butterfly', cat: 'wings',    val: 'wings_butterfly', name: 'Skrzydła Motyla',   ico: '🦋', price: 85,  reqLvl: 9 },
  { id: 'wings_fairy',     cat: 'wings',    val: 'wings_fairy',     name: 'Skrzydła Wróżki',   ico: '🧚', price: 110, reqLvl: 15 },
  { id: 'wings_crystal',   cat: 'wings',    val: 'wings_crystal',   name: 'Skrzydła Kryształu',ico: '💎', price: 165, reqLvl: 22 },
  { id: 'wings_angel',     cat: 'wings',    val: 'wings_angel',     name: 'Skrzydła Anioła',   ico: '🪽', price: 210, reqLvl: 28 },
  { id: 'hand_balloon',   cat: 'hand',      val: 'hand_balloon',   name: 'Różowy Balonik',     ico: '🎈', price: 35,  reqLvl: 3 },
  { id: 'hand_lantern',   cat: 'hand',      val: 'hand_lantern',   name: 'Magiczna Latarenka', ico: '🏮', price: 55,  reqLvl: 7 },
  { id: 'hand_wand',      cat: 'hand',      val: 'hand_wand',      name: 'Magiczna Różdżka',   ico: '🪄', price: 90,  reqLvl: 11 },
  { id: 'hand_sword',     cat: 'hand',      val: 'hand_sword',     name: 'Kryształowy Mieczyk',ico: '🗡️', price: 130, reqLvl: 16 },
  { id: 'aura_stars',     cat: 'aura',      val: 'aura_stars',     name: 'Gwiezdny Pył',       ico: '✨', price: 75,  reqLvl: 8 },
  { id: 'aura_hearts',    cat: 'aura',      val: 'aura_hearts',    name: 'Aura Serduszek',     ico: '💖', price: 105, reqLvl: 14 },
  { id: 'aura_rainbow',   cat: 'aura',      val: 'aura_rainbow',   name: 'Tęczowa Poświata',   ico: '🌈', price: 175, reqLvl: 24 },
  { id: 'aura_legend',    cat: 'aura',      val: 'aura_legend',    name: 'Aura Królowej',      ico: '🌟', price: 260, reqLvl: 40 },
  { id: 'comp_butterfly', cat: 'companion', val: 'comp_butterfly', name: 'Błękitny Motyl',     ico: '🦋', price: 60,  reqLvl: 7 },
  { id: 'comp_puppy',     cat: 'companion', val: 'comp_puppy',     name: 'Złoty Piesek',       ico: '🐶', price: 110, reqLvl: 10 },
  { id: 'comp_owl',       cat: 'companion', val: 'comp_owl',       name: 'Śnieżna Sówka',      ico: '🦉', price: 170, reqLvl: 20 },
  { id: 'comp_dragon',    cat: 'companion', val: 'comp_dragon',    name: 'Baby Smoczek',       ico: '🐉', price: 240, reqLvl: 30 },
  { id: 'house_1',        cat: 'house',     val: 1,                name: 'Przytulny Domek',    ico: '🏡', price: 0,   reqLvl: 1 },
  { id: 'house_2',        cat: 'house',     val: 2,                name: 'Królewska Willa',    ico: '🏘️', price: 95,  reqLvl: 8 },
  { id: 'house_3',        cat: 'house',     val: 3,                name: 'Bajkowy Zamek',      ico: '🏰', price: 190, reqLvl: 20 },
  { id: 'house_4',        cat: 'house',     val: 4,                name: 'Kryształowy Pałac',  ico: '👑', price: 320, reqLvl: 30 },
  { id: 'garden_flowers',   cat: 'garden',  val: 'garden_flowers',   name: 'Kwiatowa Łąka',     ico: '🌷', price: 30,  reqLvl: 2 },
  { id: 'garden_lanterns',  cat: 'garden',  val: 'garden_lanterns',  name: 'Sznur Lampionów',   ico: '🏮', price: 60,  reqLvl: 6 },
  { id: 'garden_mushrooms', cat: 'garden',  val: 'garden_mushrooms', name: 'Świecące Grzybki',  ico: '🍄', price: 75,  reqLvl: 9 },
  { id: 'garden_fountain',  cat: 'garden',  val: 'garden_fountain',  name: 'Fontanna Kryształ.',ico: '⛲', price: 120, reqLvl: 15 },
  { id: 'garden_gazebo',    cat: 'garden',  val: 'garden_gazebo',    name: 'Złota Altanka',     ico: '⛩️', price: 145, reqLvl: 18 },
  { id: 'garden_rainbow',   cat: 'garden',  val: 'garden_rainbow',   name: 'Tęczowy Łuk',       ico: '🌈', price: 185, reqLvl: 22 }
]);

export const LEVEL_MILESTONES = Object.freeze([
  { level: 2,  title: 'Wianek Sakury + 20 💎',          emeralds: 20,  unlockItem: 'hat_sakura' },
  { level: 4,  title: 'Błękitne Futerko + 25 💎',       emeralds: 25,  unlockItem: 'fur_sky' },
  { level: 6,  title: 'Słuchawki LED + 30 💎',          emeralds: 30,  unlockItem: 'hat_headphones' },
  { level: 8,  title: 'Sznur Lampionów + 40 💎',        emeralds: 40,  unlockItem: 'garden_lanterns' },
  { level: 10, title: 'Skrzynia Poz. 10: Złoty Piesek', emeralds: 50,  unlockItem: 'comp_puppy' },
  { level: 15, title: 'Skrzydła Wróżki + 60 💎',        emeralds: 60,  unlockItem: 'wings_fairy' },
  { level: 20, title: 'Śnieżna Sówka + 80 💎',          emeralds: 80,  unlockItem: 'comp_owl' },
  { level: 25, title: 'Złociste Futerko + 100 💎',      emeralds: 100, unlockItem: 'fur_gold' },
  { level: 30, title: 'Złota Korona + 150 💎',          emeralds: 150, unlockItem: 'hat_crown' },
  { level: 35, title: 'Tytuł: Mistrzyni Fuzji + 120 💎',emeralds: 120, unlockItem: null },
  { level: 40, title: 'Królowa Gwiazd + Leg. Aura',     emeralds: 180, unlockItem: 'aura_legend' },
  { level: 50, title: 'Legenda Królestwa + 300 💎',     emeralds: 300, unlockItem: null }
]);

export function getMasterTitle(level) {
  if (level >= 50) return '👑 Legenda Królestwa';
  if (level >= 40) return '🌟 Królowa Gwiazd';
  if (level >= 30) return '💎 Strażniczka Kryształów';
  if (level >= 20) return '🏰 Księżniczka Fuzji';
  if (level >= 10) return '✨ Odkrywczyni Wysp';
  if (level >= 5)  return '⭐ Młoda Bohaterka';
  return '🌱 Mała Odkrywczyni';
}

function needColor(val) {
  if (val >= 65) return '#58e096';
  if (val >= 40) return '#f6ca5e';
  return '#ff8a7a';
}

function ensurePouStyles() {
  let style = document.getElementById('kl-pou-styles');
  if (!style) { style = document.createElement('style'); style.id = 'kl-pou-styles'; document.head.appendChild(style); }
  style.textContent = `
    .kl-pou-wrap { display:flex; flex-direction:column; gap:12px; width:100%; max-width:980px; min-width:0; margin:0 auto; padding:2px 0 26px; color:#f8f5ec; box-sizing:border-box; touch-action:manipulation; }
    .kl-pou-gauges { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:8px; width:100%; box-sizing:border-box; }
    .kl-pou-gauge-btn { appearance:none; background:rgba(13,20,42,.88); border:1.5px solid rgba(246,206,114,.28); border-radius:16px; padding:8px 4px; color:#eef3ff; cursor:pointer; display:flex; flex-direction:column; align-items:center; gap:3px; touch-action:manipulation; }
    .kl-pou-ring { width:44px; height:44px; border-radius:50%; display:flex; align-items:center; justify-content:center; padding:4px; box-sizing:border-box; }
    .kl-pou-ring-in { width:100%; height:100%; border-radius:50%; background:#111830; display:flex; align-items:center; justify-content:center; font-size:1.2rem; }
    .kl-pou-g-lbl { font-size:0.72rem; font-weight:800; color:#d7e2fa; }
    .kl-pou-stage-card { position:relative; width:100%; max-width:100%; min-width:0; box-sizing:border-box; overflow:hidden; border-radius:22px; border:1.5px solid rgba(246,206,114,.46); background:rgba(13,19,38,.94); box-shadow:0 16px 38px rgba(4,7,20,.5); }
    .kl-pou-top-hud { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:8px; padding:9px 13px; background:rgba(13,19,38,.92); border-bottom:1px solid rgba(246,206,114,.22); font-size:0.82rem; }
    .kl-pou-bubble { background:rgba(255,250,235,.94); color:#231b30; padding:5px 12px; border-radius:999px; font-weight:800; font-size:0.79rem; box-shadow:0 4px 12px rgba(0,0,0,.22); }
    .kl-pou-canvas { display:block; width:100%; height:auto; aspect-ratio:900 / 440; cursor:pointer; touch-action:none; }
    .kl-pou-rooms { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:7px; padding:10px; background:linear-gradient(180deg,rgba(20,28,54,.96),rgba(13,19,38,.98)); border-top:1px solid rgba(246,206,114,.24); }
    .kl-pou-room { appearance:none; border:1.5px solid rgba(255,255,255,.16); background:rgba(11,17,36,.85); color:#d8e3fb; border-radius:14px; padding:9px 4px; font-size:0.8rem; font-weight:800; cursor:pointer; display:flex; flex-direction:column; align-items:center; gap:2px; touch-action:manipulation; }
    .kl-pou-room.active { background:linear-gradient(180deg,#f5c965,#cd9228); color:#1b1204; border-color:#ffeaad; }
    .kl-pou-room-ico { font-size:1.35rem; line-height:1; }
    .kl-pou-card { width:100%; max-width:100%; min-width:0; box-sizing:border-box; background:linear-gradient(155deg,rgba(22,31,58,.88),rgba(13,19,38,.92)); border:1.5px solid rgba(246,206,114,.36); border-radius:20px; padding:14px; box-shadow:0 12px 30px rgba(5,8,22,.4); }
    .kl-pou-row { display:flex; flex-wrap:wrap; align-items:center; gap:8px; min-width:0; }
    .kl-pou-btn { appearance:none; border:1.5px solid rgba(246,206,114,.44); background:linear-gradient(180deg,rgba(54,74,128,.9),rgba(30,44,82,.94)); color:#fff9ea; font-weight:800; font-size:0.84rem; padding:9px 13px; border-radius:12px; cursor:pointer; touch-action:manipulation; }
    .kl-pou-btn-gold { background:linear-gradient(180deg,#f5c965,#cd9228); color:#1b1204; border-color:#ffeaad; }
    .kl-pou-btn-big { width:100%; padding:13px 16px; font-size:1rem; border-radius:15px; }
    .kl-pou-btn:disabled { opacity:.46; cursor:not-allowed; }
    .kl-pou-pill { appearance:none; padding:6px 11px; border-radius:999px; border:1.5px solid rgba(255,255,255,.18); background:rgba(12,18,36,.8); color:#d5def5; font-size:0.8rem; font-weight:700; cursor:pointer; touch-action:manipulation; }
    .kl-pou-pill.active { background:linear-gradient(180deg,#f6cc6d,#d3992e); color:#1b1204; border-color:#fff0bd; }
    .kl-pou-food-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(min(100%,102px),1fr)); gap:8px; margin-top:8px; }
    .kl-pou-food { appearance:none; background:rgba(10,16,34,.86); border:1.5px solid rgba(255,255,255,.15); border-radius:14px; padding:9px 6px; color:#fff5db; display:flex; flex-direction:column; align-items:center; gap:3px; cursor:pointer; touch-action:manipulation; }
    .kl-pou-food.healthy { border-color:rgba(98,212,154,.38); }
    .kl-pou-food.treat { border-color:rgba(255,168,196,.38); }
    .kl-pou-food:disabled { opacity:.44; cursor:not-allowed; }
    .kl-pou-food-ico { font-size:1.75rem; line-height:1; }
    .kl-pou-food-n { font-size:0.78rem; font-weight:800; }
    .kl-pou-food-p { font-size:0.72rem; color:#ffe39d; font-weight:700; }
    .kl-pou-shop { display:grid; grid-template-columns:repeat(auto-fill,minmax(min(100%,142px),1fr)); gap:9px; margin-top:10px; }
    .kl-pou-item { background:rgba(10,16,34,.82); border:1.5px solid rgba(255,255,255,.14); border-radius:15px; padding:10px 8px; display:flex; flex-direction:column; align-items:center; text-align:center; gap:5px; }
    .kl-pou-item.equipped { border-color:#ffd978; background:linear-gradient(160deg,rgba(62,50,20,.68),rgba(18,24,48,.92)); }
    .kl-pou-msg { min-height:20px; font-size:0.86rem; font-weight:700; color:#9bf3b4; text-align:center; margin-bottom:6px; }
    .kl-pou-name-inp { background:rgba(9,14,30,.88); border:1.5px solid rgba(246,206,114,.36); border-radius:10px; color:#fff; padding:6px 10px; font-size:0.86rem; width:130px; }
  `;
}

function isItemEquipped(pet, item) {
  if (item.cat === 'species') return pet.species === item.val;
  if (item.cat === 'fur') return pet.furColor === item.val;
  if (item.cat === 'house') return pet.houseLevel === item.val;
  if (item.cat === 'garden') return (pet.equipped?.garden || []).includes(item.val);
  if (['hat', 'wings', 'hand', 'aura', 'companion'].includes(item.cat)) return pet.equipped?.[item.cat] === item.val;
  return false;
}

function syncCloudQuiet() { if (isCloudConfigured()) syncPetState().catch(() => {}); }

export function renderKingdomView(container, callbacks = {}) {
  if (!container) return () => {};
  ensurePouStyles();

  let room = 'kitchen';       // 'kitchen' | 'bath' | 'sleep' | 'play'
  let bathTool = 'sponge';    // 'sponge' | 'shower'
  let showCloset = false;
  let shopCat = 'hat';
  let toastMsg = '';
  let worldCtrl = null;
  let sleepInterval = null;
  let roomOpenedAt = Date.now();
  let cachedPet = applyLazyNeedsDecay(loadPetState());

  const refreshPet = () => { cachedPet = loadPetState(); return cachedPet; };

  function updateGaugesAndHud() {
    const pet = refreshPet();
    const gHost = container.querySelector('#kl-pou-gauges');
    const hHost = container.querySelector('#kl-pou-tophud');
    if (gHost) {
      const items = [
        { room: 'kitchen', ico: '🍎', val: pet.hunger,  lbl: `Głód ${pet.hunger}%` },
        { room: 'bath',    ico: '🫧', val: pet.hygiene, lbl: `Czyst. ${pet.hygiene}%` },
        { room: 'sleep',   ico: '⚡', val: Math.round(pet.energy), lbl: `Energ. ${Math.round(pet.energy)}%` },
        { room: 'play',    ico: '💛', val: pet.mood,    lbl: `Humor ${pet.mood}%` }
      ];
      gHost.innerHTML = items.map((it) => `
        <button type="button" class="kl-pou-gauge-btn" data-jump-room="${it.room}">
          <div class="kl-pou-ring" style="background:conic-gradient(${needColor(it.val)} ${it.val * 3.6}deg, rgba(255,255,255,0.12) 0deg);">
            <div class="kl-pou-ring-in">${it.ico}</div>
          </div>
          <span class="kl-pou-g-lbl">${it.lbl}</span>
        </button>`).join('');
      gHost.querySelectorAll('[data-jump-room]').forEach((b) => b.addEventListener('click', () => { room = b.dataset.jumpRoom; showCloset = false; renderRoomPanel(); }));
    }
    if (hHost) {
      const shape = getBodyShapeInfo(pet.chubbiness);
      const xp = getXpProgress(pet.xp);
      const longStay = (Date.now() - roomOpenedAt) > 10 * 60 * 1000;
      const hint = longStay ? '🎮 Pobawiłaś się super! Może rundka dla oczek?' : getNeedHintLine(pet);
      hHost.innerHTML = `
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
          <strong style="color:#ffe39d;">${escapeHtml(pet.petName)} • Poz. ${xp.level}</strong>
          <span class="kl-pou-pill" style="cursor:default;">${shape.ico} ${shape.label}</span>
          <span class="kl-pou-pill" style="cursor:default;">💎 ${pet.emeralds}</span>
        </div>
        <span class="kl-pou-bubble">${escapeHtml(hint)}</span>`;
    }
  }

  function renderRoomPanel() {
    updateGaugesAndHud();
    container.querySelectorAll('[data-room]').forEach((b) => b.classList.toggle('active', b.dataset.room === room));

    const host = container.querySelector('#kl-pou-room-panel');
    if (!host) return;
    const pet = refreshPet();

    let inner = '';
    if (room === 'kitchen') {
      const healthy = FOOD_CATALOG.filter((f) => f.group === 'healthy');
      const treats = FOOD_CATALOG.filter((f) => f.group === 'treat');
      const btnFood = (f) => {
        const price = getFoodEffectivePrice(f, pet);
        const canBuy = pet.emeralds >= price;
        return `<button type="button" class="kl-pou-food ${f.group}" data-feed="${f.id}" ${canBuy ? '' : 'disabled'}>
          <span class="kl-pou-food-ico">${f.ico}</span>
          <span class="kl-pou-food-n">${escapeHtml(f.name)}</span>
          <span class="kl-pou-food-p">${price === 0 ? 'GRATIS!' : `${price} 💎`}</span>
        </button>`;
      };
      inner = `
        <div style="font-size:0.8rem;color:#9bf3b4;font-weight:800;">🥗 Zdrowe (energia + zwinna sylwetka!):</div>
        <div class="kl-pou-food-grid">${healthy.map(btnFood).join('')}</div>
        <div style="font-size:0.8rem;color:#ffb8cf;font-weight:800;margin-top:10px;">🧁 Smakołyki (radość + okrąglutki Pączuś!):</div>
        <div class="kl-pou-food-grid">${treats.map(btnFood).join('')}</div>`;
    } else if (room === 'bath') {
      const foamCnt = worldCtrl?.getFoamCount?.() || 0;
      inner = `
        <div class="kl-pou-row" style="justify-content:center;gap:10px;">
          <button type="button" class="kl-pou-btn ${bathTool === 'sponge' ? 'kl-pou-btn-gold' : ''}" id="kl-bath-sponge">🧽 Gąbka (piana: ${foamCnt})</button>
          <button type="button" class="kl-pou-btn ${bathTool === 'shower' ? 'kl-pou-btn-gold' : ''}" id="kl-bath-shower">🚿 Prysznic (spłucz!)</button>
        </div>
        <div style="text-align:center;font-size:0.82rem;color:#c9d8f5;margin-top:8px;">
          1. Przeciągaj <strong>gąbką</strong> po pupilu, aż powstanie piana &nbsp;→&nbsp; 2. Kliknij <strong>Prysznic</strong>, aby go spłukać!
        </div>`;
    } else if (room === 'sleep') {
      inner = `
        <button type="button" class="kl-pou-btn kl-pou-btn-big ${pet.isSleeping ? 'kl-pou-btn-gold' : ''}" id="kl-sleep-toggle">
          ${pet.isSleeping ? '☀️ Zapal lampkę (Obudź pupila)' : '🌙 Zgaś lampkę (Drzemka + Zzz)'}
        </button>
        <div style="text-align:center;font-size:0.82rem;color:#c9d8f5;margin-top:8px;">
          ${pet.isSleeping ? 'Pupil śpi i szybko ładuje Energię! (Przerwa 20-20-20 daje od razu +25% ⚡)' : 'Również w nocy, gdy apka jest zamknięta, pupil sam się wysypia!'}
        </div>`;
    } else {
      const closetHtml = showCloset ? `
        <div class="kl-pou-row" style="margin-top:10px;">${SHOP_CATEGORIES.map((c) => `<button type="button" class="kl-pou-pill ${shopCat === c.id ? 'active' : ''}" data-cat="${c.id}">${c.label}</button>`).join('')}</div>
        <div class="kl-pou-shop">${SHOP_ITEMS.filter((it) => it.cat === shopCat).map((it) => {
          const owned = it.price === 0 || pet.ownedItems.includes(it.id);
          const eq = isItemEquipped(pet, it);
          const okLvl = pet.level >= it.reqLvl;
          const can = pet.emeralds >= it.price;
          const b = owned
            ? `<button type="button" class="kl-pou-btn ${eq ? '' : 'kl-pou-btn-gold'}" data-equip="${it.id}">${(['hat','wings','hand','aura','companion','garden'].includes(it.cat) && eq) ? 'Zdejmij' : (eq ? '✓ Ma' : 'Załóż')}</button>`
            : (!okLvl ? `<button type="button" class="kl-pou-btn" disabled>🔒 Poz. ${it.reqLvl}</button>` : `<button type="button" class="kl-pou-btn kl-pou-btn-gold" data-buy="${it.id}" ${can ? '' : 'disabled'}>Kup ${it.price} 💎</button>`);
          return `<div class="kl-pou-item ${eq ? 'equipped' : ''}"><div style="font-size:1.55rem;">${it.ico}</div><div style="font-size:0.8rem;font-weight:800;color:#fff5db;">${escapeHtml(it.name)}</div><div style="font-size:0.72rem;color:#aebde2;">${owned ? 'Posiadasz ✓' : `Poz.${it.reqLvl} • ${it.price}💎`}</div>${b}</div>`;
        }).join('')}</div>` : '';

      inner = `
        <div class="kl-pou-row" style="justify-content:space-between;">
          <div class="kl-pou-row">
            <button type="button" class="kl-pou-btn ${showCloset ? 'kl-pou-btn-gold' : ''}" id="kl-toggle-closet">👗 Szafa (${SHOP_ITEMS.length})</button>
            <button type="button" class="kl-pou-btn" id="kl-btn-mode">👓/🩹 Tryb</button>
            <button type="button" class="kl-pou-btn kl-pou-btn-gold" id="kl-btn-play-now">🎮 Graj</button>
          </div>
          <div class="kl-pou-row">
            ${[['sunset','🌅'],['day','☀️'],['night','🌌']].map(([k, ico]) => `<button type="button" class="kl-pou-pill ${(pet.dayTimeTheme || 'sunset') === k ? 'active' : ''}" data-theme="${k}">${ico}</button>`).join('')}
          </div>
        </div>
        <div class="kl-pou-row" style="margin-top:8px;">
          <input id="kl-pou-name" class="kl-pou-name-inp" type="text" maxlength="20" value="${escapeHtml(pet.petName)}" aria-label="Imię pupila"/>
          <button type="button" id="kl-pou-savename" class="kl-pou-btn">✏️ Zmień imię</button>
          <span style="font-size:0.78rem;color:#c5d4f4;">⚽ Kliknij piłeczkę na łące, aby poruszać pupila!</span>
        </div>
        ${closetHtml}`;
    }

    host.innerHTML = `<div class="kl-pou-msg">${escapeHtml(toastMsg)}</div>${inner}`;
    bindPanelEvents(host);
  }

  function applyEquip(pet, item, allowToggleOff) {
    if (item.cat === 'species') { pet.species = item.val; return; }
    if (item.cat === 'fur') { pet.furColor = item.val; return; }
    if (item.cat === 'house') { pet.houseLevel = item.val; return; }
    if (item.cat === 'garden') {
      const g = new Set(pet.equipped?.garden || []);
      if (allowToggleOff && g.has(item.val)) g.delete(item.val); else g.add(item.val);
      pet.equipped.garden = [...g]; return;
    }
    if (['hat', 'wings', 'hand', 'aura', 'companion'].includes(item.cat)) {
      pet.equipped[item.cat] = (allowToggleOff && pet.equipped[item.cat] === item.val) ? null : item.val;
    }
  }

  function bindPanelEvents(host) {
    host.querySelectorAll('[data-feed]').forEach((b) => b.addEventListener('click', () => {
      const res = feedPet(b.dataset.feed);
      toastMsg = res.msg;
      if (res.ok) { worldCtrl?.triggerCelebration('feed', res.foodIco); syncCloudQuiet(); callbacks.onStateChanged?.(); }
      renderRoomPanel();
    }));
    host.querySelector('#kl-bath-sponge')?.addEventListener('click', () => { bathTool = 'sponge'; toastMsg = '🧽 Przeciągnij palcem/myszą po pupilu!'; renderRoomPanel(); });
    host.querySelector('#kl-bath-shower')?.addEventListener('click', () => { bathTool = 'shower'; worldCtrl?.startShower(); toastMsg = '🚿 Spłukiwanie piany...'; renderRoomPanel(); });
    host.querySelector('#kl-sleep-toggle')?.addEventListener('click', () => {
      const res = togglePetSleep(); toastMsg = res.msg; syncCloudQuiet(); renderRoomPanel();
    });
    host.querySelector('#kl-toggle-closet')?.addEventListener('click', () => { showCloset = !showCloset; renderRoomPanel(); });
    host.querySelector('#kl-btn-mode')?.addEventListener('click', () => openModeChoiceModal({ showCancel: true, onSelect: () => { callbacks.onStateChanged?.(); callbacks.onGoToGames?.(); } }));
    host.querySelector('#kl-btn-play-now')?.addEventListener('click', () => callbacks.onGoToGames?.());
    host.querySelectorAll('[data-theme]').forEach((b) => b.addEventListener('click', () => {
      const p = loadPetState(); p.dayTimeTheme = b.dataset.theme; savePetState(p, true); syncCloudQuiet(); renderRoomPanel();
    }));
    host.querySelectorAll('[data-cat]').forEach((b) => b.addEventListener('click', () => { shopCat = b.dataset.cat; renderRoomPanel(); }));
    host.querySelector('#kl-pou-savename')?.addEventListener('click', () => {
      const v = String(host.querySelector('#kl-pou-name')?.value || '').trim(); if (!v) return;
      const p = loadPetState(); p.petName = v.slice(0, 20); savePetState(p, true); syncCloudQuiet(); toastMsg = `Nowe imię: ${p.petName} ✨`; renderRoomPanel();
    });
    host.querySelectorAll('[data-buy]').forEach((b) => b.addEventListener('click', () => {
      const item = SHOP_ITEMS.find((x) => x.id === b.dataset.buy); if (!item) return;
      const p = loadPetState(); if (p.emeralds < item.price || p.level < item.reqLvl) return;
      p.emeralds -= item.price; if (!p.ownedItems.includes(item.id)) p.ownedItems.push(item.id);
      applyEquip(p, item, false); savePetState(p, true); worldCtrl?.triggerCelebration('levelup'); syncCloudQuiet();
      toastMsg = `Kupiono: ${item.name}! 🎉`; callbacks.onStateChanged?.(); renderRoomPanel();
    }));
    host.querySelectorAll('[data-equip]').forEach((b) => b.addEventListener('click', () => {
      const item = SHOP_ITEMS.find((x) => x.id === b.dataset.equip); if (!item) return;
      const p = loadPetState(); applyEquip(p, item, true); savePetState(p, true); syncCloudQuiet();
      toastMsg = `Założono: ${item.name} ✨`; renderRoomPanel();
    }));
  }

  container.innerHTML = `
    <div class="kl-pou-wrap">
      <div class="kl-pou-gauges" id="kl-pou-gauges"></div>
      <section class="kl-pou-stage-card">
        <div class="kl-pou-top-hud" id="kl-pou-tophud"></div>
        <canvas id="kl-world-canvas" class="kl-pou-canvas"></canvas>
        <div class="kl-pou-rooms">
          <button type="button" class="kl-pou-room ${room === 'kitchen' ? 'active' : ''}" data-room="kitchen"><span class="kl-pou-room-ico">🍽️</span><span>Kuchnia</span></button>
          <button type="button" class="kl-pou-room ${room === 'bath' ? 'active' : ''}" data-room="bath"><span class="kl-pou-room-ico">🛁</span><span>Łazienka</span></button>
          <button type="button" class="kl-pou-room ${room === 'sleep' ? 'active' : ''}" data-room="sleep"><span class="kl-pou-room-ico">😴</span><span>Sypialnia</span></button>
          <button type="button" class="kl-pou-room ${room === 'play' ? 'active' : ''}" data-room="play"><span class="kl-pou-room-ico">⚽</span><span>Zabawa</span></button>
        </div>
      </section>
      <section class="kl-pou-card" id="kl-pou-room-panel"></section>
    </div>`;

  worldCtrl = mountWorldScene(container.querySelector('#kl-world-canvas'), {
    getPetState: () => cachedPet,
    getRoom: () => room,
    getBathTool: () => bathTool,
    onPetTap: () => {
      const p = loadPetState();
      if (p.isSleeping) { toastMsg = '🌙 Ciii... pupil słodko śpi!'; renderRoomPanel(); return; }
      p.mood = Math.round(clamp(p.mood + 5, 40, 100, 100));
      p.daily.petInteractionsToday = (p.daily.petInteractionsToday || 0) + 1;
      savePetState(p, true); syncCloudQuiet();
      toastMsg = `💛 ${p.petName} mruczy ze szczęścia!`; renderRoomPanel();
    },
    onBallBounce: () => {
      recordBallBounce();
      toastMsg = '⚽ Hop! Super ruch dla pupila (-4% pulchności)!';
      updateGaugesAndHud();
      const msgEl = container.querySelector('.kl-pou-msg'); if (msgEl) msgEl.textContent = toastMsg;
    },
    onSoapAdd: (cnt) => {
      if (cnt % 4 === 0) {
        const sp = container.querySelector('#kl-bath-sponge');
        if (sp) sp.textContent = `🧽 Gąbka (piana: ${cnt})`;
      }
    },
    onBathClean: () => {
      const res = finishPetBath();
      toastMsg = res.msg;
      syncCloudQuiet();
      renderRoomPanel();
    }
  });

  container.querySelectorAll('[data-room]').forEach((b) => b.addEventListener('click', () => {
    room = b.dataset.room;
    if (room === 'bath') toastMsg = '🧽 Przeciągaj gąbką po pupilu, potem kliknij Prysznic!';
    else if (room === 'play') toastMsg = '⚽ Kliknij piłeczkę albo otwórz Szafę!';
    else toastMsg = '';
    renderRoomPanel();
  }));

  sleepInterval = window.setInterval(() => {
    if (document.hidden) return;
    if (cachedPet.isSleeping) {
      cachedPet = tickActiveSleepBoost(1);
      updateGaugesAndHud();
      if (!cachedPet.isSleeping) {
        toastMsg = `☀️ ${cachedPet.petName} wyspał się na 100%!`;
        renderRoomPanel();
      }
    }
  }, 1000);

  renderRoomPanel();

  return function destroy() {
    if (sleepInterval !== null) { window.clearInterval(sleepInterval); sleepInterval = null; }
    worldCtrl?.destroy();
    worldCtrl = null;
  };
}
